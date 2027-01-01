import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { once } from 'node:events'
import { createGame } from '../server.js'
import { begin } from '../public/physics.js'
import { designs } from '../public/designs.js'
import { languages } from '../public/words.js'

// Walks through every page and sheet of the game in both languages and on three screens. Nothing may be said in the
// other language, every word has to fit on its board, and every page has the button that changes the language. SHOTS names a folder for a picture of each of them.
const shots = process.env.SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const app = createGame()
app.http.listen(0, '127.0.0.1')
await once(app.http, 'listening')
const origin = 'http://127.0.0.1:' + app.http.address().port
const browser = await chromium.launch()
const screens = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: { viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true },
  keys: { viewport: { width: 740, height: 360 } },
}
const locales = { tr: 'tr-TR', en: 'en-GB' }
const record = { ticks: 4800, rank: 'A' }
const everything = Object.fromEntries(designs.map(({ id }) => [id, record]))
const some = { 1: record, 2: record, 3: record }

// Every sentence of a language, without the names that are put into it.
const sentences = (value) =>
  typeof value === 'string'
    ? [value]
    : typeof value === 'function'
      ? sentences(value('\n', '\n')).flatMap((text) => text.split('\n'))
      : Object.values(value).flatMap(sentences)
const spoken = (language) => new Set(sentences(languages[language]).map((text) => text.trim()))
const foreign = {
  en: [...spoken('tr')].filter((text) => !spoken('en').has(text) && /\p{L}/u.test(text)),
  tr: [...spoken('en')].filter((text) => !spoken('tr').has(text) && /\p{L}/u.test(text)),
}
// All that can be read, seen or heard from a screen reader, and every word that is wider than its board.
const readPage = () => {
  const shown = [...document.querySelectorAll('body *')].filter(
    (element) => element.checkVisibility() && !element.closest('.leaving'),
  )
  const told = [document.title, document.body.innerText]
  for (const element of shown)
    for (const name of ['title', 'aria-label', 'value']) told.push(element.getAttribute(name) || '')
  const wide = []
  for (const element of shown.filter((one) =>
    one.matches('button:not(.stone), h2, h3, p, .meter, .legend, #toast, .banner'),
  )) {
    const words = document.createRange()
    words.selectNodeContents(element)
    const [text, board] = [words.getBoundingClientRect(), element.getBoundingClientRect()]
    if (element.innerText && (text.left < board.left - 1 || text.right > board.right + 1))
      wide.push(element.innerText)
    // A button has one line.
    if (element.matches('.big, .tool, .pick, .minor, .wide') && !element.matches('.window'))
      if (
        new Set([...words.getClientRects()].map(({ top, height }) => Math.round((top + height / 2) / 12)))
          .size > 2
      )
        wide.push('two lines: ' + element.innerText)
    if (text.width && (text.left < -1 || text.right > innerWidth + 1))
      wide.push('outside: ' + element.innerText)
  }
  const sheet = document.querySelector('dialog[open]:not(.leaving), .panel')
  if (sheet && sheet.scrollHeight > sheet.clientHeight + 1)
    wide.push('has to be scrolled: ' + sheet.innerText)
  // A page that no sheet covers has both flags in its upper right corner, and nothing lies on them.
  const box = (element) => element.getBoundingClientRect()
  const flags = shown.filter((one) => one.matches('.flags'))
  const upright = document.querySelector('#turn').checkVisibility()
  if (!upright && !document.querySelector('dialog[open]')) {
    if (flags.length !== 1) wide.push(flags.length + ' buttons with flags')
    for (const button of flags) {
      const { left, right, top, bottom } = box(button)
      if (top < 0 || bottom > 80 || left < innerWidth / 2 || right > innerWidth) wide.push('flags are away')
      for (const other of shown.filter((one) =>
        one.matches('button:not(.flags), .panel, .meter, .banner, h2'),
      )) {
        const { left: start, right: end, top: head, bottom: foot } = box(other)
        if (start < right && end > left && head < bottom && foot > top)
          wide.push('on the flags: ' + (other.innerText || other.title))
      }
    }
  }
  return { told, wide }
}

// On these pages the language is changed there and back.
const turned = [
  ...[
    'menu',
    'map',
    'invite',
    'connecting',
    'waiting',
    'friend-away',
    'line-lost',
    'play',
    'lost-0',
    'lost-1',
  ],
  ...[
    'won',
    'won-junction',
    'won-all',
    'map-together',
    'searching',
    'reconnecting',
    'returning',
    'play-here',
  ],
]
async function walk(language, size) {
  const context = await browser.newContext({ ...screens[size], locale: locales[language] })
  const faults = []
  let server
  async function open(scores) {
    const page = await context.newPage()
    page.setDefaultTimeout(9000)
    page.on('pageerror', (error) => faults.push(error.message))
    await page.route('**/campaign.json', (route) =>
      route.fulfill({ json: [], headers: { 'X-Editor-Enabled': '1', 'X-Game-Version': 'one' } }),
    )
    // A server that only says what it is told to.
    await page.routeWebSocket(/\/play$/, (client) => (server = client))
    await page.addInitScript(
      ([known, drawn]) => {
        localStorage.setItem('av-scores', JSON.stringify(known))
        localStorage.setItem('av-drawn', drawn)
        navigator.share ||= () => {}
      },
      [scores, designs.length],
    )
    await page.goto(origin)
    await page.locator('.menu').waitFor()
    return page
  }
  let seen = 0
  const other = language === 'en' ? 'tr' : 'en'
  async function look(page, name, patience) {
    await read(page, name, language, patience)
    if (language !== 'en' || !turned.includes(name)) return
    // There and back, and everything is as it was.
    // A message that is still on the screen goes, and the clock runs on.
    const said = () =>
      page.evaluate(
        () =>
          document.querySelector('#main').innerText +
          document.querySelector('#hud').innerText.replace(/\d\d:\d\d/, '') +
          document.querySelector('#notice').innerText,
      )
    const before = await said()
    await click(page, 'language')
    await read(page, name + '-turned', other, 600)
    await click(page, 'language')
    await page.waitForTimeout(600)
    assert.equal(await said(), before, name)
  }
  async function read(page, name, language, patience = 450) {
    // The sheet has to hang before its words can be measured.
    await page.waitForTimeout(patience)
    if (shots)
      await page.screenshot({
        path: `${shots}/${language}-${size}-${String(++seen).padStart(2, 0)}-${name}.png`,
      })
    const { told, wide } = await page.evaluate(readPage)
    const where = `${language}, ${size}, ${name}: `
    // The button with the flags says the name of the other language in that language.
    const offer = languages[language].language
    const lines = told.flatMap((text) => text.split(/\n| · |: /)).map((text) => text.trim())
    for (const line of lines) {
      assert.doesNotMatch(line, /undefined|null|\[object/, where + line)
      if (offer.includes(line)) continue
      if (language === 'en') assert.doesNotMatch(line, /[çğıöşüÇĞİÖŞÜ]/, where + line)
      assert.ok(!foreign[language].includes(line), where + line)
      for (const sentence of foreign[language])
        if (sentence.length > 12) assert.ok(!line.includes(sentence), where + line)
    }
    assert.deepEqual(wide, [], where)
  }
  const click = (page, action) => page.locator(`[data-action="${action}"]:visible:not(.leaving *)`).click()
  const tell = async (message) => {
    for (let turn = 0; turn < 60 && !server; turn++) await new Promise((done) => setTimeout(done, 50))
    server.send(JSON.stringify(message))
  }

  const page = await open(some)
  // Whoever has never chosen hears the language of the device.
  assert.equal(await page.locator('html').getAttribute('lang'), language)
  assert.equal(await page.evaluate(() => localStorage.getItem('av-language')), null)
  await look(page, 'menu')
  await page.reload()
  await page.locator('.menu').waitFor()
  await look(page, 'menu-again')
  await click(page, 'silence')
  await look(page, 'silent')
  await click(page, 'silence')
  await click(page, 'help')
  await look(page, 'help')
  await click(page, 'close')
  await click(page, 'options')
  await look(page, 'settings')
  await click(page, 'sound')
  await look(page, 'settings-off')
  await click(page, 'sound')
  await click(page, 'close')
  await click(page, 'map')
  await look(page, 'map')
  for (const id of [1, 4]) {
    await click(page, 'stone' + id)
    await look(page, 'level-' + id)
    await click(page, 'close')
  }
  await click(page, 'stone1')
  await click(page, 'invite1')
  await look(page, 'invite')
  await click(page, 'create')
  await look(page, 'connecting', 1000)

  const game = begin(designs[0])
  const invite = 'a'.repeat(32)
  const room = { type: 'room', mode: 'game', level: 1, scores: some, invite, game, wait: 0, paused: false }
  const players = async (message) => tell({ ...room, ...message })
  await tell({ type: 'seat', role: 1, key: 'seat' })
  await players({ alone: true })
  await look(page, 'waiting')
  await page.evaluate((link) => (location.hash = link), invite)
  await look(page, 'own-link')
  await context.grantPermissions(['clipboard-write'])
  await click(page, 'copy')
  await look(page, 'copied')
  await players({ missing: true })
  await look(page, 'friend-away')
  await players({ missing: true, game: { ...game, ticks: 90 } })
  await look(page, 'line-lost')
  await players({})
  await look(page, 'play')
  // The longest name leaves room for the flags.
  for (const design of designs) {
    await players({ level: design.id, game: begin(design) })
    await page.locator('#hud .meter', { hasText: new RegExp(`\\b${design.id}\\.`) }).waitFor()
    await page.waitForTimeout(40)
    assert.deepEqual((await page.evaluate(readPage)).wide, [], `${language}, ${size}, playing ${design.id}`)
  }
  await players({})
  await page.evaluate(() => (location.hash = 'b'.repeat(32)))
  await look(page, 'accept-invite')
  await click(page, 'close')
  await players({ paused: true })
  await look(page, 'paused')
  await click(page, 'options')
  await look(page, 'settings-online')
  await click(page, 'close')
  await click(page, 'askQuit')
  await look(page, 'leave')
  for (const dead of [0, 1]) {
    await players({ game: { ...game, ticks: 90, dead } })
    await look(page, 'lost-' + dead)
  }
  await players({ mode: 'won', game: { ...game, ticks: 4200, rank: 'B' } })
  await look(page, 'won')
  await players({ mode: 'won', level: 2, game: { ...begin(designs[1]), ticks: 4200, rank: 'C' } })
  await look(page, 'won-2')
  await players({ mode: 'won', level: 4, game: { ...begin(designs[3]), ticks: 4200, rank: 'A' } })
  await look(page, 'won-junction')
  await players({
    mode: 'won',
    level: 32,
    scores: everything,
    game: { ...begin(designs[31]), ticks: 9000, rank: 'A' },
  })
  await look(page, 'won-all')
  await players({ mode: 'map', scores: everything })
  await look(page, 'map-together')
  for (const reason of Object.keys(languages.tr.ends)) {
    await tell({ type: 'ended', reason })
    await page.locator('.menu').waitFor()
    await look(page, 'ended-' + reason)
    await click(page, 'map')
    await click(page, 'stone1')
    server = null
    await click(page, 'match1')
    await tell({ type: 'queued' })
    if (reason === 'invalid') await look(page, 'searching')
  }
  await tell({ type: 'seat', role: 0, key: 'seat' })
  server.close()
  await look(page, 'reconnecting')
  await page.reload()
  await look(page, 'returning', 900)
  await page.evaluate(() => sessionStorage.clear())
  await page.close()

  // Two at one keyboard.
  const here = await open(everything)
  if (size !== 'phone') {
    await click(here, 'map')
    await click(here, 'stone7')
    await click(here, 'local7')
    await look(here, 'play-here')
    // An invitation ends this game, and until there is an answer the flags can still be pressed.
    const chosen = () => here.evaluate(() => localStorage.getItem('av-language'))
    const first = await chosen()
    await here.evaluate(() => {
      location.hash = 'c'.repeat(32)
      addEventListener('hashchange', () => document.querySelector('.flags').click(), { once: true })
    })
    await here.locator('.panel').waitFor()
    await read(here, 'invited-away', other)
    assert.notEqual(await chosen(), first)
    await click(here, 'language')
    await click(here, 'cancel')
    await click(here, 'stone7')
    await click(here, 'local7')
    await here.waitForTimeout(450)
    await here.keyboard.press('Escape')
    await look(here, 'paused-here')
    await click(here, 'options')
    await look(here, 'settings-here')
    await click(here, 'close')
    await click(here, 'askQuit')
    await look(here, 'leave-here')
    await click(here, 'quit')
  }
  // Every level says its name on its own sheet.
  await click(here, 'map')
  for (const { id } of designs) {
    await click(here, 'stone' + id)
    await here.waitForTimeout(60)
    const { told, wide } = await here.evaluate(readPage)
    assert.deepEqual(wide, [], `${language}, ${size}, level ${id}`)
    if (language === 'en')
      assert.doesNotMatch(
        told.filter((text) => text !== languages.en.language).join(' '),
        /[çğıöşüÇĞİÖŞÜ]/,
        'level ' + id,
      )
    await click(here, 'close')
    await here.locator('dialog:not([open])').waitFor({ state: 'attached' })
  }
  await click(here, 'home')
  // A new version is out.
  await here.route('**/campaign.json', (route) =>
    route.fulfill({ json: [], headers: { 'X-Game-Version': 'two' } }),
  )
  await here.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await here.locator('#update').waitFor()
  await look(here, 'new-version')
  // What was already there speaks the new language, too.
  const reload = () => here.locator('#update').textContent()
  assert.equal(await reload(), languages[language].reload)
  await click(here, 'language')
  assert.equal(await reload(), languages[language === 'en' ? 'tr' : 'en'].reload)
  assert.equal(await here.locator('#toast').textContent(), '')
  await here.waitForTimeout(600)
  await click(here, 'language')
  if (size === 'phone') {
    await here.setViewportSize({ width: 375, height: 667 })
    await here.locator('#turn').waitFor()
    await here.waitForTimeout(900)
    await look(here, 'upright')
  }
  assert.deepEqual(faults, [])
  await context.close()
}
// Switching there and back leaves everything as it was, and the keyboard stays on the button.
async function switching() {
  const page = await browser.newPage({ ...screens.desktop, locale: 'tr-TR' })
  await page.goto(origin)
  const seen = () =>
    page.evaluate(() => [
      document.documentElement.lang,
      document.title,
      document.querySelector('h1').textContent,
      document.querySelector('.flag.on use').getAttribute('href').split('#')[1],
      document.querySelector('#game').getAttribute('aria-label'),
      document.activeElement.dataset.action,
    ])
  const flags = page.locator('[data-action=language]')
  await flags.focus()
  await page.keyboard.press('Enter')
  const english = ['en', 'Fire & Water', 'Fire & Water', 'flag-en', 'Playing field', 'language']
  assert.deepEqual(await seen(), english)
  await page.waitForTimeout(700)
  await page.keyboard.press('Enter')
  assert.deepEqual(await seen(), ['tr', 'Ateş ve Su', 'Ateş ve Su', 'flag-tr', 'Oyun alanı', 'language'])
  // Somebody in a hurry.
  for (let turn = 0; turn < 7; turn++) await page.keyboard.press('Enter')
  assert.deepEqual(await seen(), english)
  await page.waitForTimeout(700)
  const painted = await page.evaluate(() => {
    const { width, height } = document.querySelector('canvas.name')
    const pen = document.querySelector('canvas.name').getContext('2d')
    return pen.getImageData(0, 0, width, height).data.some((value) => value)
  })
  assert.ok(painted)
  await page.close()
}
// The device decides until somebody chooses, and then the choice counts, also after the page is loaded again.
async function devices() {
  for (const [locale, heard] of [
    ['tr-TR', 'tr'],
    ['tr', 'tr'],
    ['en-TR', 'en'],
    ['de-DE', 'en'],
  ]) {
    const context = await browser.newContext({ ...screens.desktop, locale })
    const page = await context.newPage()
    const lang = () => page.locator('html').getAttribute('lang')
    await page.goto(origin)
    await page.locator('.menu').waitFor()
    assert.equal(await lang(), heard, locale)
    assert.equal(await page.locator('h1').textContent(), languages[heard].title)
    await page.locator('[data-action=language]').click()
    const chosen = heard === 'tr' ? 'en' : 'tr'
    for (let visit = 0; visit < 2; visit++) {
      assert.equal(await lang(), chosen, locale)
      await page.reload()
      await page.locator('.menu').waitFor()
    }
    // What an old or broken browser may have kept is no language.
    await page.evaluate(() => localStorage.setItem('av-language', '"constructor"'))
    await page.reload()
    await page.locator('.menu').waitFor()
    assert.equal(await lang(), heard, locale)
    await context.close()
  }
}
// A friend comes with the link right into the level and can change the language there, while both play on.
async function guest() {
  const [host, friend] = await Promise.all(
    ['tr-TR', 'en-GB'].map((locale) => browser.newPage({ ...screens.desktop, locale })),
  )
  const faults = []
  for (const page of [host, friend]) page.on('pageerror', (error) => faults.push(error.message))
  const press = (page, action) => page.locator(`[data-action="${action}"]:visible:not(.leaving *)`).click()
  await host.goto(origin)
  for (const action of ['map', 'stone1', 'invite1', 'create']) await press(host, action)
  const link = await host.locator('#link').inputValue()
  const sent = []
  friend.on('websocket', (line) => line.on('framesent', ({ payload }) => sent.push(JSON.parse(payload))))
  await friend.goto(link)
  const boards = [host, friend].map((page) => page.locator('#hud .meter').first())
  await boards[1].waitFor()
  await boards[0].waitFor()
  const read = () => Promise.all(boards.map((board) => board.innerText()))
  assert.deepEqual(await read(), ['Ateş · 1. İlk Adım', 'Water · 1. First Steps'])
  await friend.waitForTimeout(900)
  await friend.keyboard.down('KeyD')
  await friend.waitForTimeout(200)
  await press(friend, 'language')
  assert.deepEqual(await read(), ['Ateş · 1. İlk Adım', 'Su · 1. İlk Adım'])
  sent.length = 0
  const time = () => friend.locator('#time').innerText()
  const before = await time()
  await friend.waitForTimeout(1300)
  assert.notEqual(await time(), before)
  // The key that was held is still held.
  const inputs = sent.filter(({ type }) => type === 'input')
  assert.ok(inputs.length > 3 && inputs.every(({ keys }) => keys === 2), JSON.stringify(inputs))
  await friend.keyboard.up('KeyD')
  // The space bar jumps and does not press the button once more, for the focus is not on it any more.
  assert.equal(await friend.evaluate(() => document.activeElement.tagName), 'BODY')
  await friend.keyboard.press('Space')
  await friend.waitForTimeout(200)
  assert.ok(sent.some(({ keys }) => keys & 4))
  assert.deepEqual(await read(), ['Ateş · 1. İlk Adım', 'Su · 1. İlk Adım'])
  assert.equal(await host.locator('dialog[open]').count(), 0)
  // He stays in the room and in his language when he loads the page again.
  await friend.reload()
  await boards[1].waitFor()
  assert.deepEqual(await read(), ['Ateş · 1. İlk Adım', 'Su · 1. İlk Adım'])
  assert.deepEqual(faults, [])
  await Promise.all([host, friend].map((page) => page.close()))
}
let failed = 0
const pending = [
  ['switching', switching],
  ['devices', devices],
  ['guest', guest],
  ...Object.keys(screens).flatMap((size) =>
    Object.keys(languages).map((language) => [language + ' ' + size, () => walk(language, size)]),
  ),
].filter(([name]) => name.includes(process.env.ONLY || ''))
await Promise.all(
  Array.from({ length: 7 }, async () => {
    while (pending.length) {
      const [name, run] = pending.shift()
      try {
        await run()
        console.log('✓ ' + name)
      } catch (error) {
        failed++
        console.log('✗ ' + name + '\n  ' + error.stack.split('\n').slice(0, 14).join('\n  '))
      }
    }
  }),
)
await browser.close()
app.close()
process.exitCode = failed ? 1 : 0
