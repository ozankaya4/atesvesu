import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { AsyncLocalStorage } from 'node:async_hooks'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'
import { createGame } from '../server.js'
import { levels } from '../public/levels.js'
import { pieces } from '../public/pieces.js'
import { read } from '../public/synth.js'

const app = createGame()
app.http.listen(0, '127.0.0.1')
await once(app.http, 'listening')
const origin = 'http://127.0.0.1:' + app.http.address().port
const browser = await chromium.launch()
// Whatever a scenario opens is closed after it, or its pages would go on playing beside all the others.
const opened = new AsyncLocalStorage()
const newContext = browser.newContext.bind(browser)
browser.newContext = async (options) => {
  const context = await newContext({ locale: 'tr-TR', ...options })
  opened.getStore().push(context)
  return context
}
// A sheet on its way back to the lamp no longer counts.
const button = (page, action) => page.locator(`[data-action="${action}"]:visible:not(.leaving *)`)
const click = (page, action) => button(page, action).click()
const visible = (page, selector) => page.locator(selector).waitFor({ state: 'visible' })

function countTones() {
  window.tones = []
  const original = AudioContext.prototype.createOscillator
  AudioContext.prototype.createOscillator = function () {
    const wave = original.call(this)
    const start = wave.start
    wave.start = function (time) {
      window.tones.push(wave.frequency.value)
      return start.call(this, time)
    }
    return wave
  }
}
// Note every piece of music that starts, by its length in seconds, and when it is told to stop.
function noteMusic() {
  window.heard = []
  const original = AudioContext.prototype.createBufferSource
  AudioContext.prototype.createBufferSource = function () {
    const source = original.call(this)
    const { start, stop } = source
    let entry
    source.start = function (...when) {
      window.heard.push((entry = { seconds: source.buffer.duration, loop: source.loop, stopped: false }))
      return start.apply(this, when)
    }
    source.stop = function (...when) {
      entry.stopped = true
      return stop.apply(this, when)
    }
    return source
  }
}
const lengthOf = (piece) =>
  (Math.max(...piece.parts.map((part) => read(part.notes).beats)) * 60) / piece.tempo
// The looped pieces by name, each with whether it still plays.
async function playlist(page) {
  const heard = await page.evaluate(() => window.heard)
  return heard.map(({ seconds, loop, stopped }) => {
    const name = loop ? (Math.abs(seconds - lengthOf(pieces.level)) < 0.1 ? 'level' : 'rush') : 'finish'
    if (loop) assert.ok(Math.abs(seconds - lengthOf(pieces[name])) < 0.1)
    return name + (stopped ? ' stopped' : '')
  })
}
async function hears(page, expected) {
  for (let turn = 0; turn < 80; turn++) {
    if (String(await playlist(page)) === String(expected)) return
    await wait(100)
  }
  assert.deepEqual(await playlist(page), expected)
}
// A plain floor. Where the doors stand at the start, both finish by themselves.
function plainLevel(kind, doors) {
  const spot = (left) => ({ left, top: 640 })
  return {
    ...levels[0],
    kind,
    floors: [{ left: 0, top: 640, width: 1200, depth: 40 }],
    pools: [],
    pads: [],
    gates: [],
    lifts: [],
    crates: [],
    spawns: [80, 160].map((left) => ({ ...spot(left), face: 1 })),
    exits: doors.map(spot),
    gems: [{ left: 900, top: 600, role: 0 }],
  }
}
async function openWith(level, options) {
  const page = await open(options)
  await page.route('**/campaign.json', (route) => route.fulfill({ json: [level] }))
  await page.reload()
  return page
}
async function open({ delay = 0, script, watch, faults = [], ...options } = {}) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 760 }, ...options })
  if (script) await context.addInitScript(script)
  const page = await context.newPage()
  page.setDefaultTimeout(9000)
  page.on('pageerror', (error) => faults.push(error.message))
  if (delay)
    await page.routeWebSocket(/\/play$/, (client) => {
      const server = client.connectToServer()
      client.onMessage((message) => setTimeout(() => server.send(message), delay))
      server.onMessage((message) => setTimeout(() => client.send(message), delay))
    })
  // Note where every character is drawn in each frame.
  if (watch)
    await page.route('**/app.js', async (route) => {
      const response = await route.fetch()
      const body = (await response.text()).replace(
        /^function render\(level, state, .*\{/m,
        '$&;(window.drawn ||= []).push([performance.now(), ...state.players.map(({ left, top }) => ({ left, top })), [...state.gates]])',
      )
      await route.fulfill({ response, body })
    })
  await page.goto(origin)
  return page
}
const phone = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }
// Every mask of keys that the page sends.
function noteKeys() {
  window.keys = []
  const original = WebSocket.prototype.send
  WebSocket.prototype.send = function (text) {
    const packet = JSON.parse(text)
    if (packet.type === 'input') window.keys.push(packet.keys)
    return original.call(this, text)
  }
}
// Counts the large pictures that somebody begins to paint.
function countPictures() {
  window.pictures = 0
  const seen = new WeakSet()
  const original = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (...kind) {
    if (this.width >= 1200 && !seen.has(this)) {
      seen.add(this)
      window.pictures++
    }
    return original.apply(this, kind)
  }
}
// From the menu to the ways to play the first level.
async function choose(page) {
  await click(page, 'map')
  await click(page, 'stone1')
}
async function playHere(page) {
  await choose(page)
  await click(page, 'local1')
}
async function invite(host, role = 1) {
  await choose(host)
  await click(host, 'invite1')
  await click(host, 'role' + role)
  await click(host, 'create')
  return host.locator('#link').inputValue()
}
async function pair(options) {
  const [host, guest] = await Promise.all([open(options), open(options)])
  await guest.goto(await invite(host))
  await Promise.all([visible(host, '#game'), visible(guest, '#game')])
  return [host, guest]
}

// Everybody who looks for a player waits in the same queue, so only one scenario at a time may look for one.
let queue = Promise.resolve()
const oneByOne = (run) => () => (queue = queue.catch(() => {}).then(run))

const scenarios = {
  'an invite opens in a tab that already shows the game': async () => {
    const [host, guest] = await Promise.all([open(), open()])
    const link = await invite(host)
    await guest.goto(link)
    await visible(guest, '#game')
    assert.equal(new URL(guest.url()).hash, '')
  },
  'an invite never drops a running room without asking, own links are ignored': async () => {
    const [host, guest] = await pair()
    const other = await open()
    const link = await invite(other)
    await other.goto(link)
    await other.locator('#toast').filter({ hasText: 'senin' }).waitFor()
    await visible(other, '#link')
    await guest.goto(link)
    await visible(guest, '[data-action=acceptInvite]')
    assert.ok(await host.locator('#game').isVisible())
    await click(guest, 'acceptInvite')
    await visible(other, '#game')
    await visible(host, '.menu')
  },
  'a link still works after its host has gone offline': async () => {
    const host = await open()
    const link = await invite(host)
    await host.evaluate(() => sessionStorage.getItem('av-seat')).then(assert.ok)
    const storage = await host.evaluate(() => sessionStorage.getItem('av-seat'))
    await host.context().close()
    const guest = await open()
    await guest.goto(link)
    await guest.locator('#main').filter({ hasText: 'Arkadaşın geri dönünce' }).waitFor()
    const back = await open({ script: `sessionStorage.setItem('av-seat', ${JSON.stringify(storage)})` })
    await visible(back, '#game')
    await visible(guest, '#game')
  },
  'each collected gem sounds exactly once for both players': async () => {
    const heard = await Promise.all(
      [0, 0, 40, 40, 90, 90].map(async (delay) => {
        const [host, guest] = await pair({ delay, script: countTones })
        await host.mouse.click(600, 300)
        await guest.mouse.click(600, 300)
        await wait(2200)
        await guest.keyboard.down('KeyD')
        await guest.waitForFunction(() => document.querySelector('#found')?.innerText[0] === '1')
        await wait(150)
        await guest.keyboard.up('KeyD')
        await wait(500)
        const count = (page) => page.evaluate(() => window.tones.filter((pitch) => pitch === 880).length)
        return Promise.all([count(guest), count(host)])
      }),
    )
    assert.deepEqual(heard, Array(6).fill([1, 1]))
  },
  'the page that says it is connecting comes only over a slow line': async () => {
    for (const [delay, expected] of [
      [40, false],
      [450, true],
    ]) {
      const page = await open({ delay })
      await page.evaluate(() => {
        window.told = false
        const watch = () =>
          (window.told ||= document.querySelector('#main').innerText.includes('Bağlanılıyor'))
        new MutationObserver(watch).observe(document.querySelector('#main'), { childList: true })
      })
      await invite(page)
      assert.equal(await page.evaluate(() => window.told), expected)
      // Whatever was asleep during the wait can be pressed again.
      await click(page, 'cancel')
      await click(page, 'stone1')
      await visible(page, 'dialog [data-action=invite1]')
    }
  },
  'whoever comes with an invitation sees the stage at once, not a black page': async () => {
    const page = await (await browser.newContext()).newPage()
    // The answer never comes, and time passes only when it is told to.
    await page.routeWebSocket(/\/play$/, () => {})
    await page.clock.install({ time: 0 })
    await page.clock.pauseAt(1000)
    await page.goto(origin + '/#' + 'a'.repeat(32))
    await page.clock.runFor(60)
    await visible(page, '#main .spin')
  },
  'letters that do not arrive are no fault of the page': async () => {
    const faults = []
    const page = await open({ faults })
    await page.route('**/*.woff2', (route) => route.abort())
    await page.reload()
    await visible(page, '.menu')
    await wait(600)
    assert.deepEqual(faults, [])
  },
  'a sheet has its signs without a line, too': async () => {
    const page = await open()
    await page.waitForLoadState('networkidle')
    await page.context().setOffline(true)
    await choose(page)
    // A sign that could not be fetched has no size.
    const sign = page.locator('dialog [data-action=invite1] use')
    await page.waitForFunction((use) => use.getBBox().width > 0, await sign.elementHandle())
  },
  'the pieces of a board and of a sheet meet where nothing is half transparent': async () => {
    // An iPhone lets two pieces lie over each other there, and a soft shadow would be twice as dark.
    const page = await open()
    const soft = (name, columns, rows) =>
      page.evaluate(
        async ([address, across, down]) => {
          const picture = new Image()
          picture.src = address
          await picture.decode()
          const { width, height } = picture
          const pen = new OffscreenCanvas(width, height).getContext('2d')
          pen.drawImage(picture, 0, 0)
          const count = (...line) =>
            pen.getImageData(...line).data.filter((value, at) => at % 4 === 3 && value && value < 255).length
          return [
            ...across.map((left) => count(left, 0, 1, height)),
            ...down.map((top) => count(0, top, width, 1)),
          ]
        },
        [`/art/${name}.svg`, columns, rows],
      )
    // An edge is a pixel or two wide, a shadow has two dozen on each side.
    for (const [name, columns, rows] of [
      ['plaque', [228, 300], []],
      ['plaque-lit', [228, 300], []],
      ['tag', [228, 300], []],
      ['sheet', [324, 420], [244, 340]],
    ])
      for (const pixels of await soft(name, columns, rows)) assert.ok(pixels < 12, `${name}: ${pixels}`)
  },
  'a canvas has no size before its first picture': async () => {
    // An iPhone that finds one with a point for each of its pixels shows it that coarsely for good.
    const page = await open({ ...phone, deviceScaleFactor: 3 })
    await visible(page, '.menu')
    const coarse = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('#scenery canvas, #turn canvas')]
          .filter(({ width, offsetWidth }) => offsetWidth && width === offsetWidth)
          .map(({ className }) => className),
      )
    assert.deepEqual(await coarse(), [])
    await click(page, 'map')
    await visible(page, 'life-tree')
    assert.deepEqual(await coarse(), [])
  },
  'a page that is loaded again during a pause shows the level behind the sheet': async () => {
    const [host, guest] = await pair()
    await click(host, 'pause')
    await visible(guest, 'dialog [data-action=continue]')
    await guest.reload()
    await visible(guest, 'dialog [data-action=continue]')
    await wait(900)
    // On its way to the cloth the stone is a soft shadow and nowhere as dark as hide.
    const dark = (page) =>
      page.evaluate(() => {
        const { width, height } = document.querySelector('#game')
        const { data } = document.querySelector('#game').getContext('2d').getImageData(0, 0, width, height)
        let count = 0
        for (let place = 0; place < data.length; place += 4) count += data[place] < 24
        return (count * 4) / data.length
      })
    const [one, other] = await Promise.all([dark(host), dark(guest)])
    assert.ok(one > 0.05 && Math.abs(one - other) < 0.01, one + ' and ' + other)
  },
  'a key held through a restart keeps moving, on one keyboard': async () => {
    const page = await open()
    await playHere(page)
    await wait(200)
    await page.keyboard.down('KeyD')
    // The first fall and a second one without touching the key again.
    for (let fall = 0; fall < 2; fall++) {
      await visible(page, '.banner.defeat')
      await page.locator('.banner.defeat').waitFor({ state: 'hidden' })
    }
    await click(page, 'pause')
    await click(page, 'continue')
    await wait(3500)
    assert.equal(await page.locator('.banner.defeat').count(), 0)
  },
  'a key held through a restart keeps moving, online': async () => {
    const [host] = await pair()
    await wait(1800)
    await host.keyboard.down('KeyD')
    for (let fall = 0; fall < 2; fall++) {
      await visible(host, '.banner.defeat')
      await host.locator('.banner.defeat').waitFor({ state: 'hidden' })
    }
  },
  'old results do not count for redrawn levels, and a new one is kept': async () => {
    const page = await open({
      script: () => {
        if (localStorage.getItem('av-scores')) return
        const record = { ticks: 600, rank: 'A' }
        localStorage.setItem('av-scores', JSON.stringify({ 1: record, 2: record, 3: record, 4: record }))
      },
    })
    const stored = (name) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), 'av-' + name)
    assert.deepEqual((await stored('scores'))[1], { ticks: 0, rank: '' })
    await click(page, 'map')
    assert.equal(await page.locator('.stone.done').count(), 0)
    // The way stays open up to the junction and beyond.
    assert.equal(await page.locator('.stone:enabled').count(), 9)
    await click(page, 'stone1')
    assert.doesNotMatch(await page.locator('dialog').innerText(), /En iyi/)
    await page.evaluate(() => {
      const scores = JSON.parse(localStorage.getItem('av-scores'))
      localStorage.setItem('av-scores', JSON.stringify({ ...scores, 1: { ticks: 5000, rank: 'B' } }))
    })
    await page.reload()
    assert.deepEqual((await stored('scores'))[1], { ticks: 5000, rank: 'B' })
  },
  'no text covers the start of a level': async () => {
    // Notes everything that is ever written over the scene.
    const script = () =>
      addEventListener('DOMContentLoaded', () => {
        window.written = []
        const notice = document.querySelector('#notice')
        new MutationObserver(() => notice.innerText && window.written.push(notice.innerText)).observe(
          notice,
          {
            childList: true,
            subtree: true,
          },
        )
      })
    const started = (page) =>
      page.waitForFunction(() => document.querySelector('#time')?.innerText === '00:02')
    const page = await open({ script })
    await playHere(page)
    await started(page)
    assert.deepEqual(await page.evaluate(() => window.written), [])
    const [host, guest] = await pair({ script })
    for (const player of [host, guest]) {
      await started(player)
      assert.deepEqual(await player.evaluate(() => window.written), [])
    }
  },
  'the shared keyboard game goes on in another window or tab': async () => {
    const page = await open()
    await playHere(page)
    const clock = () => page.locator('#time').innerText()
    await page.waitForFunction(() => document.querySelector('#time')?.innerText === '00:01')
    await page.keyboard.down('KeyD')
    // Another window in front: the key is let go of unseen, the game stays.
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await page.waitForFunction(() => document.querySelector('#time').innerText === '00:02')
    assert.equal(await page.locator('#dialog').getAttribute('open'), null)
    // Another tab: the browser stops drawing.
    await page.evaluate(() => {
      window.requestAnimationFrame = (callback) => (window.waiting = callback) && 0
      Object.defineProperty(document, 'hidden', { get: () => window.away !== false, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    const before = await clock()
    await wait(2300)
    const after = await clock()
    assert.ok(Number(after.slice(3)) - Number(before.slice(3)) >= 2, before + ' to ' + after)
    assert.equal(await page.locator('#dialog').getAttribute('open'), null)
  },
  'a sheet that is closed goes back to the lamp while the game is already playing': async () => {
    const page = await openWith(plainLevel('duo', [1000, 1100]), { script: noteKeys })
    await playHere(page)
    await wait(900)
    // Slow enough to be watched.
    await page.addStyleTag({
      content: '.leaving, .leaving::backdrop { animation-duration: 900ms !important }',
    })
    await click(page, 'pause')
    await visible(page, 'dialog[open]')
    const scene = () => page.evaluate(() => document.querySelector('#game').toDataURL().length)
    await click(page, 'continue')
    assert.equal(await page.locator('dialog.leaving[open]').count(), 1)
    const before = await scene()
    await page.keyboard.down('KeyD')
    await wait(400)
    assert.equal(await page.locator('dialog.leaving[open]').count(), 1)
    assert.notEqual(await scene(), before)
    // Whoever asks for it again gets it back whole.
    await page.keyboard.press('Escape')
    await page.locator('dialog:not(.leaving)[open]').filter({ hasText: 'Devam Et' }).waitFor()
    await wait(700)
    assert.ok(await page.locator('[data-action=continue]').isVisible())
    await click(page, 'continue')
    await page.locator('dialog[open]').waitFor({ state: 'detached' })
    // With less motion it is gone at once.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await click(page, 'pause')
    await click(page, 'continue')
    assert.equal(await page.locator('dialog[open]').count(), 0)
  },
  'neither the map nor the pause menu tells how a level is solved': async () => {
    const page = await open()
    const dialog = page.locator('#dialog')
    const lines = async () =>
      (await dialog.innerText())
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    const [{ name }] = levels
    await click(page, 'map')
    await click(page, 'stone1')
    await dialog.waitFor()
    const [title, goal, ...buttons] = await lines()
    assert.equal(title, '1. ' + name)
    assert.match(goal, /^İşbirliği · Hedef \d\d:\d\d$/)
    assert.deepEqual(buttons, ['Arkadaşını Davet Et', 'Aynı Klavyede Oyna', 'Rastgele Eşleş', 'Geri'])
    assert.equal(await dialog.locator('p').count(), 0)
    await click(page, 'local1')
    await page.waitForFunction(() => document.querySelector('#time')?.innerText === '00:01')
    await page.keyboard.press('Escape')
    await dialog.filter({ hasText: 'Oyun duraklatıldı' }).waitFor()
    assert.ok((await lines()).includes('Devam Et'))
    assert.equal(await dialog.locator('p').count(), 0)
  },
  'the menu leads to the levels, and each level offers the three ways to play': oneByOne(async () => {
    const page = await open()
    assert.deepEqual(await page.locator('.actions button').allInnerTexts(), ['Bölümler', 'Ayarlar'])
    await choose(page)
    await click(page, 'invite1')
    assert.match(await page.locator('.panel').innerText(), new RegExp('1\\. ' + levels[0].name))
    // Every way back leads to the levels, and from there to the menu.
    await click(page, 'map')
    await click(page, 'stone1')
    await click(page, 'match1')
    await page.locator('#main').filter({ hasText: 'Oyuncu aranıyor' }).waitFor()
    await click(page, 'cancel')
    await click(page, 'stone1')
    await click(page, 'invite1')
    await click(page, 'create')
    await visible(page, '#link')
    await click(page, 'cancel')
    await visible(page, '.tree')
    await click(page, 'home')
    await visible(page, '.menu')
  }),
  'the level that is chosen opens in all three ways': oneByOne(async () => {
    const record = { ticks: 600, rank: 'A' }
    const past = await browser.newContext()
    const first = await past.newPage()
    await first.goto(origin)
    const drawn = await first.evaluate(() => localStorage.getItem('av-drawn'))
    await past.close()
    const script = `localStorage.setItem('av-drawn', '${drawn}'); localStorage.setItem('av-scores', '${JSON.stringify({ 1: record, 2: record, 3: record })}')`
    const at = (page) =>
      page.waitForFunction(() => /(^|\s)3\. /.test(document.querySelector('#hud').innerText))
    const third = async (page, action) => {
      await click(page, 'map')
      await click(page, 'stone3')
      await click(page, action + 3)
    }
    const [here, one, other, host, guest] = await Promise.all(
      Array.from({ length: 5 }, () => open({ script })),
    )
    await third(here, 'local')
    await third(one, 'match')
    await third(other, 'match')
    await third(host, 'invite')
    await click(host, 'role1')
    await click(host, 'create')
    await guest.goto(await host.locator('#link').inputValue())
    for (const page of [here, one, other, host, guest]) await at(page)
  }),
  'the ways to play a level fit on small phones': async () => {
    const page = await open()
    await click(page, 'map')
    for (const [width, height] of [
      [568, 320],
      [667, 375],
      [740, 340],
      [320, 568],
    ]) {
      await page.setViewportSize({ width, height })
      await click(page, 'stone1')
      // The longest title there is, with a best time.
      const spare = await page.evaluate(() => {
        const dialog = document.querySelector('dialog')
        dialog.querySelector('h2').textContent = '10. Sandık Sal, Top Anahtar'
        if (!dialog.querySelector('.meter'))
          dialog
            .querySelector('.facts')
            .insertAdjacentHTML('beforeend', '<span class="meter">En iyi süre 01:20 · A</span>')
        return dialog.clientHeight - dialog.scrollHeight
      })
      assert.ok(spare >= 0, width + ' by ' + height + ': ' + spare)
      await click(page, 'close')
    }
  },
  'a finger finds every button on a phone whose browser keeps its bars': async () => {
    const low = { ...phone, viewport: { width: 874, height: 292 } }
    const [[host], page] = await Promise.all([pair(low), open(low)])
    const measure = (place, selector, side) =>
      place
        .locator(selector)
        .evaluateAll((parts, side) => parts.map((part) => part.getBoundingClientRect()[side]), side)
    await choose(page)
    const heights = await measure(page, 'dialog .big', 'height')
    assert.ok(heights.length === 2 && Math.min(...heights) >= 43.9, String(heights))
    const [restart, pause] = await measure(host, '#hud button', 'left')
    assert.ok(pause - restart >= 45.9, pause - restart + ' points')
  },
  'a sheet in a very low window opens with its heading': async () => {
    const page = await open({ viewport: { width: 512, height: 320 } })
    await click(page, 'help')
    assert.ok(await page.locator('dialog h2').evaluate((heading) => heading.getBoundingClientRect().top >= 0))
    assert.ok(await page.locator('dialog').evaluate((sheet) => sheet.scrollHeight > sheet.clientHeight))
  },
  'a double click never presses what has just come up under the pointer': async () => {
    const page = await open()
    await click(page, 'map')
    const stone = await page.locator('[data-action=stone1]').boundingBox()
    // Lay a button of the window that opens over the stone.
    await page.addStyleTag({
      content: `[data-action=local1] { position: fixed !important; left: ${stone.x}px; top: ${stone.y}px }`,
    })
    await page.mouse.dblclick(stone.x + stone.width / 2, stone.y + stone.height / 2, { delay: 20 })
    await visible(page, 'dialog [data-action=invite1]')
    await wait(400)
    assert.equal(await page.locator('#game').isVisible(), false)
    // Pressing the same button twice still counts twice.
    await click(page, 'close')
    await click(page, 'home')
    await click(page, 'options')
    const { x, y, width, height } = await page.locator('[data-action=music]').boundingBox()
    await page.mouse.dblclick(x + width / 2, y + height / 2)
    assert.equal(await page.evaluate(() => localStorage.getItem('av-music')), 'true')
  },
  'two players who are together start a level at once': async () => {
    const page = await open()
    await playHere(page)
    await click(page, 'pause')
    await click(page, 'map')
    await click(page, 'stone1')
    await visible(page, '#game')
    const [host, guest] = await pair()
    await click(host, 'pause')
    await click(host, 'map')
    await visible(guest, '.tree')
    await click(guest, 'stone1')
    await Promise.all([visible(host, '#game'), visible(guest, '#game')])
    // The menu of the pause needs a moment to go. Nothing takes its place.
    for (const player of [page, host, guest])
      await player.locator('dialog[open]').waitFor({ state: 'detached' })
  },
  'nothing covers the scene on a phone held sideways': async () => {
    for (const [width, height] of [
      [740, 340],
      [844, 390],
      [932, 430],
    ]) {
      const [host] = await pair({ viewport: { width, height }, hasTouch: true, isMobile: true })
      const over = await host.evaluate(() => {
        const scene = document.querySelector('#game').getBoundingClientRect()
        const boxes = (selector) =>
          [...document.querySelectorAll(selector)].map((part) => part.getBoundingClientRect())
        const [, right, jump] = boxes('#pad button')
        return [
          Math.max(...boxes('#hud .meter, #hud button').map(({ bottom }) => bottom)) - scene.top,
          right.right - scene.left,
          scene.right - jump.left,
        ]
      })
      assert.ok(Math.max(...over) <= 1, width + ' by ' + height + ': ' + over)
      if (process.env.SHOTS) await host.screenshot({ path: process.env.SHOTS + '/phone' + width + '.png' })
      await host.close()
    }
  },
  'the walls stand beside the scene again when a phone has settled the size of the page': async () => {
    // An iPhone lays a new page out for other widths first, and its window does not tell when that is over.
    const [host] = await pair({
      ...phone,
      script: () =>
        document.addEventListener('DOMContentLoaded', () => {
          const wide = '.unsettled :is(#scenery, #playfield) { width: calc(100% + 124px) }'
          document.head.append(Object.assign(document.createElement('style'), { textContent: wide }))
          document.documentElement.className = 'unsettled'
        }),
    })
    await wait(600)
    await host.evaluate(() => document.documentElement.classList.remove('unsettled'))
    await host.waitForFunction(() => {
      const walls = document.querySelector('.frame.on')
      const { left, right, top, bottom } = document.querySelector('#game').getBoundingClientRect()
      const zoom = walls.width / innerWidth
      const solid = (across) => {
        const spot = [across * zoom, ((top + bottom) / 2) * zoom].map(Math.round)
        return walls.getContext('2d').getImageData(...spot, 1, 1).data[3]
      }
      return solid(left - 5) > 250 && solid(right + 5) > 250 && !solid((left + right) / 2)
    })
  },
  'the clock and buttons stay above the scene in every desktop window': async () => {
    const page = await open()
    await playHere(page)
    await visible(page, '#game')
    for (const [width, height] of [
      [700, 500],
      [1024, 768],
      [1280, 600],
      [1366, 650],
      [1440, 900],
      [1920, 950],
    ]) {
      await page.setViewportSize({ width, height })
      const low = await page.evaluate(() => {
        const scene = document.querySelector('#game').getBoundingClientRect()
        const parts = [...document.querySelectorAll('#hud .meter, #hud button')]
        const free = Math.min(scene.left, innerHeight - scene.bottom, innerWidth - scene.right)
        return [Math.max(...parts.map((part) => part.getBoundingClientRect().bottom)) - scene.top, -free]
      })
      assert.ok(Math.max(...low) <= 1, width + ' by ' + height + ': ' + low)
    }
  },
  'a jump over a slow line neither leaps ahead nor falls back': async () => {
    const [host] = await pair({ delay: 60, watch: true })
    await wait(2200)
    // Leave the low ceiling above the start.
    await host.keyboard.down('KeyD')
    await host.waitForFunction(() => window.drawn.at(-1)[2].left > 420)
    await host.keyboard.up('KeyD')
    await wait(900)
    await host.evaluate(() => (window.drawn = []))
    for (let hop = 0; hop < 5; hop++) {
      await host.keyboard.press('KeyW', { delay: 120 })
      await wait(1500)
    }
    const drawn = await host.evaluate(() => window.drawn)
    const top = (frame) => frame[2].top
    const leaps = drawn.slice(1).flatMap((frame, index) => {
      const ticks = ((frame[0] - drawn[index][0]) * 60) / 1000
      const step = Math.abs(top(frame) - top(drawn[index]))
      return step > 6 * (ticks + 0.5) + 6 ? [step] : []
    })
    assert.ok(Math.max(...drawn.map(top)) - Math.min(...drawn.map(top)) > 60)
    assert.deepEqual(leaps, [])
  },
  'a block that pushes a player over a slow line is drawn right beside them': async () => {
    const record = { ticks: 600, rank: 'A' }
    const scores = Object.fromEntries(levels.slice(0, 23).map(({ id }) => [id, record]))
    const script = `localStorage.setItem('av-drawn', '${levels.length}'); localStorage.setItem('av-scores', '${JSON.stringify(scores)}')`
    const [fire, water] = await Promise.all([0, 1].map(() => open({ delay: 50, watch: true, script })))
    await click(fire, 'map')
    await click(fire, 'stone24')
    await click(fire, 'invite24')
    await click(fire, 'role0')
    await click(fire, 'create')
    await water.goto(await fire.locator('#link').inputValue())
    await Promise.all([fire, water].map((page) => visible(page, '#game')))
    await wait(1500)
    const [, , left, right] = levels[23].gates
    // What this page draws: Fire, Water and how far the blocks are.
    const holds = (page, role, test) =>
      page.waitForFunction(
        ([index, body]) => {
          const last = window.drawn.at(-1)
          return last && new Function('actor', 'gates', 'return ' + body)(last[index], last[3])
        },
        [role + 1, test],
      )
    // Down to the lever and over it. The blocks go to the right.
    await fire.keyboard.down('KeyA')
    await holds(fire, 0, 'actor.top === 660')
    await fire.keyboard.up('KeyA')
    await fire.keyboard.down('KeyD')
    await holds(fire, 0, 'gates[2] === 1 && actor.left > 1175')
    await fire.keyboard.up('KeyD')
    // Water drops in between them.
    await water.keyboard.down('KeyA')
    await holds(water, 1, 'actor.top > 600')
    await water.keyboard.up('KeyA')
    await holds(water, 1, 'actor.top === 660')
    await water.evaluate(() => (window.drawn = []))
    await fire.keyboard.down('KeyA')
    await holds(water, 1, 'gates[2] === 0')
    await fire.keyboard.up('KeyA')
    const frames = await water.evaluate(() => window.drawn)
    const gaps = frames.map(([, , actor, gates]) => [
      actor.left - left.left - left.slides * gates[2],
      right.left + right.slides * gates[3] - actor.left,
    ])
    assert.ok(Math.min(...gaps.flat()) > 28 - 1, 'inside a block: ' + Math.min(...gaps.flat()))
    // From the moment it moves Water, the right block stays at the shoulder until the end.
    const rest = frames[0][2].left
    const pushed = gaps.filter((gap, index) => frames[index][2].left < rest - 1).map(([, behind]) => behind)
    assert.ok(pushed.length > 2 && frames.at(-1)[2].left < 573, pushed.length + ' frames')
    assert.ok(Math.max(...pushed) < 32, 'a gap of ' + Math.max(...pushed))
  },
  'a phone offers no shared keyboard until a key is pressed': async () => {
    const page = await open(phone)
    await choose(page)
    await visible(page, '[data-action=invite1]')
    await visible(page, '[data-action=match1]')
    assert.equal(await page.locator('[data-action=local1]').count(), 0)
    await click(page, 'close')
    await page.keyboard.press('KeyA')
    await click(page, 'stone1')
    await click(page, 'local1')
    await visible(page, '#game')
  },
  'a phone held upright asks to be turned, whatever is on the screen': async () => {
    const page = await open(phone)
    const turned = (width, height) => page.setViewportSize({ width, height })
    const notice = page.locator('#turn')
    assert.equal(await notice.isVisible(), false)
    await turned(390, 844)
    await visible(page, '#turn')
    await turned(844, 390)
    await choose(page)
    await turned(390, 844)
    await visible(page, '#turn')
    assert.equal(await page.locator('dialog').isVisible(), false)
    await turned(844, 390)
    await visible(page, '[data-action=invite1]')
    // Half of the screen of a tablet stays upright however it is turned.
    const half = await open({
      ...phone,
      viewport: { width: 500, height: 768 },
      screen: { width: 1024, height: 768 },
    })
    assert.equal(await half.locator('#turn').isVisible(), false)
    const desktop = await open({ viewport: { width: 600, height: 900 } })
    assert.equal(await desktop.locator('#turn').isVisible(), false)
  },
  'a thumb button lets the puppet behind it be seen': async () => {
    // On this phone the buttons lie over the lower corners of the scene, where both start.
    const players = await pair({ viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true })
    const [host] = players
    const thin = () =>
      host.evaluate(() =>
        [...document.querySelectorAll('#pad button')].map((button) => button.matches('.thin')),
      )
    await host.waitForFunction(() => document.querySelector('#pad .thin'))
    assert.deepEqual(await thin(), [true, false, false])
    for (const player of players) await player.keyboard.down('KeyD')
    await host.waitForFunction(() => !document.querySelector('#pad [data-key="1"].thin'))
    for (const player of players) await player.keyboard.up('KeyD')
    // Its neighbour of the bar can be missed by a few points.
    const size = await host.locator('[data-action=pause]').boundingBox()
    await host.mouse.click(size.x + size.width / 2, size.y + size.height + 2)
    await host.locator('dialog').filter({ hasText: 'Oyun duraklatıldı' }).waitFor()
  },
  'the keyboard stays on the switch that was pressed': async () => {
    const page = await open()
    await click(page, 'options')
    const focused = () => page.evaluate(() => document.activeElement.dataset.action)
    for (const action of ['sound', 'music', 'swap', 'arrows']) {
      await page.locator(`[data-action=${action}]`).focus()
      await page.keyboard.press('Enter')
      assert.equal(await focused(), action)
    }
  },
  'a sheet marks its first button for the keyboard only, not for a mouse or a finger': async () => {
    const chosen = (page) =>
      page.evaluate(() => {
        const { tagName, dataset } = document.activeElement
        return [tagName, dataset.action, getComputedStyle(document.activeElement).outlineStyle]
      })
    const page = await open()
    await click(page, 'options')
    assert.deepEqual(await chosen(page), ['DIALOG', undefined, 'none'])
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({ state: 'hidden' })
    await button(page, 'options').press('Enter')
    assert.equal((await chosen(page))[0], 'BUTTON')
    const small = await open(phone)
    await small.locator('[data-action=options]').tap()
    await visible(small, 'dialog[open]')
    assert.deepEqual(await chosen(small), ['DIALOG', undefined, 'none'])
  },
  'a long press on a phone selects nothing in the game': async () => {
    const [host] = await pair(phone)
    const ends = await host.evaluate(() =>
      ['#pad button', '#game', '#playfield'].map((selector) => {
        const target = document.querySelector(selector)
        const touch = new Touch({ identifier: 7, target, clientX: 5, clientY: 5 })
        const event = new TouchEvent('touchstart', { touches: [touch], bubbles: true, cancelable: true })
        return target.dispatchEvent(event)
      }),
    )
    assert.deepEqual(ends, [false, false, false])
    assert.equal(
      await host.evaluate(() => getComputedStyle(document.querySelector('#hud')).userSelect),
      'none',
    )
  },
  'a finger whose end is never reported holds a button only until the next touch': async () => {
    const [host] = await pair({ ...phone, script: noteKeys })
    await wait(1500)
    const keys = () => host.evaluate(() => window.keys.at(-1))
    // Only the fingers named here are down.
    const touch = (type, ...fingers) =>
      host.evaluate(
        ([name, list]) => {
          const buttons = document.querySelectorAll('#pad button')
          const touches = list.map(([identifier, index, over = index]) => {
            const { left, top, width } = buttons[over].getBoundingClientRect()
            return new Touch({
              identifier,
              target: buttons[index],
              clientX: left + width / 2,
              clientY: top + width / 2,
            })
          })
          const target = touches.at(-1)?.target || buttons[0]
          target.dispatchEvent(new TouchEvent(name, { touches, bubbles: true, cancelable: true }))
        },
        [type, fingers],
      )
    await touch('touchstart', [1, 0])
    assert.equal(await keys(), 1)
    // The first finger is gone without a word.
    await touch('touchstart', [2, 1])
    assert.equal(await keys(), 2)
    await touch('touchstart', [2, 1], [3, 2])
    assert.equal(await keys(), 6)
    await touch('touchend', [2, 1])
    assert.equal(await keys(), 2)
    // The thumb slides over to the other direction, and away from it onto the jump.
    await touch('touchmove', [2, 1, 0])
    assert.equal(await keys(), 1)
    await touch('touchmove', [2, 1, 2])
    assert.equal(await keys(), 2)
    await touch('touchcancel')
    assert.equal(await keys(), 0)
    assert.equal(await host.locator('#pad .pressed').count(), 0)
  },
  'the game can be paused while a finger holds a direction': async () => {
    const [host] = await pair(phone)
    await wait(1500)
    const session = await host.context().newCDPSession(host)
    const middle = async (selector) => {
      const { x, y, width, height } = await host.locator(selector).first().boundingBox()
      return { x: x + width / 2, y: y + height / 2 }
    }
    const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
    const thumb = { ...(await middle('#pad button')), id: 1 }
    const other = { ...(await middle('[data-action=pause]')), id: 2 }
    await touch('touchStart', thumb)
    await touch('touchStart', thumb, other)
    await touch('touchEnd', other)
    await visible(host, '[data-action=continue]')
  },
  'a mouse can hold the buttons of a narrow window': async () => {
    const [host] = await pair({ viewport: { width: 690, height: 420 }, script: noteKeys })
    await wait(1500)
    const box = await host.locator('#pad button').nth(1).boundingBox()
    await host.mouse.move(box.x + 20, box.y + 20)
    await host.mouse.down()
    assert.equal(await host.evaluate(() => window.keys.at(-1)), 2)
    await host.mouse.move(300, 100)
    await host.mouse.up()
    assert.equal(await host.evaluate(() => window.keys.at(-1)), 0)
  },
  'a line that dies without a word is dialled again, and the keys work': async () => {
    const lines = []
    const host = await open()
    // The first line of the guest goes silent on demand. Nobody is told that it is closed.
    const guest = await open()
    await guest.routeWebSocket(/\/play$/, (client) => {
      const line = { dead: false }
      lines.push(line)
      const server = client.connectToServer()
      client.onMessage((message) => line.dead || server.send(message))
      server.onMessage((message) => line.dead || client.send(message))
      client.onClose(() => {})
      server.onClose((code) => line.dead || client.close({ code }))
    })
    await guest.goto(await invite(host))
    await Promise.all([visible(host, '#game'), visible(guest, '#game')])
    await wait(1500)
    lines[0].dead = true
    for (let turn = 0; turn < 80 && lines.length < 2; turn++) await wait(100)
    assert.equal(lines.length, 2)
    await visible(guest, '#game')
    await wait(1500)
    await guest.keyboard.down('KeyD')
    await guest.waitForFunction(() => document.querySelector('#found')?.innerText[0] === '1')
  },
  'blocked site data leaves the game playable': async () => {
    const faults = []
    const page = await open({
      faults,
      script: () => {
        for (const name of ['localStorage', 'sessionStorage'])
          Object.defineProperty(window, name, {
            get() {
              throw new DOMException('Denied', 'SecurityError')
            },
          })
      },
    })
    await visible(page, '.menu')
    const guest = await open()
    await guest.goto(await invite(page))
    await visible(page, '#game')
    await visible(guest, '#game')
    assert.deepEqual(faults, [])
  },
  'a missing white gem is announced on every kind of level': async () => {
    const page = await open()
    const spot = (left) => ({ left, top: 640 })
    const level = {
      ...levels[0],
      floors: [{ left: 0, top: 640, width: 1200, depth: 40 }],
      pools: [],
      pads: [],
      gates: [],
      lifts: [],
      crates: [],
      spawns: [80, 160].map((left) => ({ ...spot(left), face: 1 })),
      exits: [spot(82), spot(162)],
      gems: [{ left: 900, top: 600, role: 2 }],
    }
    await page.route('**/campaign.json', (route) => route.fulfill({ json: [level] }))
    await page.reload()
    await playHere(page)
    await page.locator('#notice').filter({ hasText: 'Eksik beyaz elmas' }).waitFor()
  },
  'a level has its music, a restart does not interrupt it, and the finish has a tune': async () => {
    const faults = []
    const page = await openWith(plainLevel('duo', [1000, 1100]), { script: noteMusic, faults })
    await playHere(page)
    await hears(page, ['level'])
    await click(page, 'restart')
    await click(page, 'pause')
    await click(page, 'continue')
    await wait(900)
    await hears(page, ['level'])
    await click(page, 'pause')
    await click(page, 'map')
    await hears(page, ['level stopped'])
    const quick = await openWith(plainLevel('duo', [82, 162]), { script: noteMusic, faults })
    await playHere(quick)
    await visible(quick, '#main .panel')
    await wait(500)
    // The tune comes last. A finish within a second can be over before the piece of the level was ready.
    assert.equal((await playlist(quick)).at(-1), 'finish')
    assert.deepEqual(faults, [])
  },
  'the grade of a finished level covers neither the time nor the gems': async () => {
    for (const [width, height] of [
      [1200, 760],
      [844, 390],
      [667, 330],
      [600, 900],
      [568, 320],
      [390, 844],
    ]) {
      const page = await openWith(plainLevel('duo', [82, 162]), { viewport: { width, height } })
      await playHere(page)
      await visible(page, '.seal')
      const broken = await page.evaluate(() => {
        const { width, height } = document.querySelector('.seal').getBoundingClientRect()
        const lines = [...document.querySelectorAll('.score span')].map(
          (part) => part.offsetHeight / parseFloat(getComputedStyle(part).fontSize),
        )
        return Math.abs(width - height) > 0.5 || Math.max(...lines) > 1.7
      })
      assert.ok(!broken, `${width}x${height}: the seal is not round, or a sign has left its number`)
      const free = await page.evaluate(() => {
        const circle = document.querySelector('.seal').getBoundingClientRect()
        const middle = [circle.left + circle.width / 2, circle.top + circle.height / 2]
        return [...document.querySelectorAll('.score span')].map((part) => {
          const range = document.createRange()
          range.selectNodeContents(part)
          const { left, top, right, bottom } = range.getBoundingClientRect()
          const across = Math.max(left - middle[0], middle[0] - right, 0)
          const down = Math.max(top - middle[1], middle[1] - bottom, 0)
          return Math.round(Math.hypot(across, down) - circle.width / 2)
        })
      })
      assert.ok(Math.min(...free) >= 0, `${width}x${height}: ${free}`)
      await page.close()
    }
  },
  'a level against the clock has the fast music': async () => {
    const page = await openWith(plainLevel('race', [1000, 1100]), { script: noteMusic })
    await playHere(page)
    await hears(page, ['rush'])
  },
  'music and sounds are switched off separately, and the menu silences both': async () => {
    const page = await openWith(plainLevel('duo', [1000, 1100]), { script: noteMusic })
    await playHere(page)
    await hears(page, ['level'])
    await click(page, 'pause')
    await click(page, 'options')
    await click(page, 'music')
    await hears(page, ['level stopped'])
    const stored = () =>
      page.evaluate(() => [localStorage.getItem('av-sound'), localStorage.getItem('av-music')])
    assert.deepEqual(await stored(), ['true', 'false'])
    await click(page, 'music')
    await hears(page, ['level stopped', 'level'])
    await page.reload()
    await click(page, 'silence')
    assert.deepEqual(await stored(), ['false', 'false'])
    await playHere(page)
    await wait(2500)
    assert.deepEqual(await playlist(page), [])
    await page.reload()
    await click(page, 'silence')
    assert.deepEqual(await stored(), ['true', 'true'])
    await playHere(page)
    await hears(page, ['level'])
  },
  'the scene is as sharp as the window can show it and stays painted when that changes': async () => {
    const page = await open()
    await playHere(page)
    const scene = () =>
      page.evaluate(() => {
        const canvas = document.querySelector('#game')
        const spot = canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1)
        return [canvas.width, spot.data[3]]
      })
    // On a busy computer the first picture takes a while.
    for (let turn = 0; turn < 60 && !(await scene())[1]; turn++) await wait(100)
    assert.deepEqual(await scene(), [1200, 255])
    await page.setViewportSize({ width: 1900, height: 1100 })
    await page.waitForFunction(() => document.querySelector('#game').width === 2100)
    await wait(100)
    assert.deepEqual(await scene(), [2100, 255])
    // A bar of the browser that comes and goes is no reason to paint everything again.
    await page.setViewportSize({ width: 1700, height: 1060 })
    await wait(600)
    assert.deepEqual(await scene(), [2100, 255])
  },
  'the name and the dragons have every pixel of a phone, the large hide has fewer': async () => {
    const page = await open({ ...phone, deviceScaleFactor: 3 })
    await page.waitForFunction(() => document.querySelector('.dragon').width)
    const pixels = (selector) =>
      page
        .locator(selector)
        .first()
        .evaluate(({ width, offsetWidth }) => Math.round((width / offsetWidth) * 10) / 10)
    assert.deepEqual(await Promise.all(['.name', '.dragon', '.frame.on'].map(pixels)), [3, 3, 2])
  },
  'a level that is being played is not cut anew after a look into another tab': async () => {
    const page = await openWith(plainLevel('duo', [1000, 1100]), { script: countPictures })
    await playHere(page)
    const pictures = () => page.evaluate(() => window.pictures)
    // A busy computer takes longer to paint them all.
    let before
    for (let count = 0; before !== count || !count; await wait(900)) {
      before = count
      count = await pictures()
    }
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await wait(900)
    assert.equal(await pictures(), before)
    // A phone that has emptied the pictures gets them back.
    await page.evaluate(() => {
      const clean = CanvasRenderingContext2D.prototype.getImageData
      CanvasRenderingContext2D.prototype.getImageData = function (...area) {
        const picture = clean.apply(this, area)
        if (this.canvas.width === 16) picture.data.fill(0)
        return picture
      }
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.waitForFunction((count) => window.pictures > count, before)
  },
  'the pictures of the first window and of a pressed button are fetched before a click': async () => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const asked = []
    page.on('request', (request) => asked.push(request.url().split('/').at(-1)))
    await page.goto(origin, { waitUntil: 'networkidle' })
    for (const name of ['sheet.svg', 'thumb-lit.svg']) assert.ok(asked.includes(name), name)
    for (const [font, letters] of [
      ['1em Rakkas', 'İğ'],
      ['500 1em Alegreya Sans', 'ğ'],
    ])
      await page.waitForFunction((wanted) => document.fonts.check(...wanted), [font, letters], {
        timeout: 5000,
      })
  },
  'a second visit downloads almost nothing': async () => {
    const page = await open()
    // The first visit has to be over, fonts included, before anything can come from the cache.
    await page.waitForFunction(() => document.readyState === 'complete' && document.fonts.status === 'loaded')
    const session = await page.context().newCDPSession(page)
    await session.send('Network.enable')
    let bytes = 0
    session.on('Network.loadingFinished', (event) => (bytes += event.encodedDataLength))
    await page.reload({ waitUntil: 'networkidle' })
    assert.ok(bytes < 40000, bytes + ' bytes')
  },
}
let failed = 0
// The scenarios are independent. Three at a time keeps their timing honest.
const pending = Object.entries(scenarios).filter(([name]) => name.includes(process.env.ONLY || ''))
await Promise.all(
  Array.from({ length: 3 }, async () => {
    while (pending.length) {
      const [name, run] = pending.shift()
      const contexts = []
      try {
        await opened.run(contexts, run)
        console.log('✓ ' + name)
      } catch (error) {
        failed++
        console.log('✗ ' + name + '\n  ' + error.message.split('\n').slice(0, 14).join('\n  '))
      }
      await Promise.all(contexts.map((context) => context.close()))
    }
  }),
)
await browser.close()
app.close()
process.exitCode = failed ? 1 : 0
