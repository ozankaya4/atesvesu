// Playwright against a disposable local editor. Never use a remote URL or publish a level.
import { chromium, webkit } from 'playwright'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { createGame } from '../server.js'
import { encode } from '../editor-server.js'
import { levels as campaign } from '../public/levels.js'
import { levels } from './first-levels.js'
import { normalize, validate } from '../admin/model.js'

const temporary = randomUUID()
const app = createGame({ bootstrap: await encode(temporary) })
app.http.listen(0, '127.0.0.1')
await once(app.http, 'listening')
const root = 'http://127.0.0.1:' + app.http.address().port
const browser = process.env.WEBKIT
  ? await webkit.launch({ executablePath: process.env.WEBKIT })
  : await chromium.launch()
const context = await browser.newContext({ locale: 'tr-TR', viewport: { width: 1440, height: 900 } })
const api = context.request
const post = (path, data) => api.post(root + '/admin/' + path, { data, headers: { Origin: root } })
// The simple old layout keeps these checks apart from the drawings that change.
const original = levels[12]
const published = campaign[12]
let page, draft, saves, errors
const control = (name) => page.locator('[data-do="' + name + '"]:visible').first()
const action = (name) => control(name).click()
const field = (name) => page.locator('[data-field="' + name + '"]')
const set = async (name, value) => {
  await field(name).fill(String(value))
  await field(name).press('Tab')
}
const layer = async (name) => {
  if (await page.locator('#stack').isHidden()) await action('layers')
  await page.locator('[data-layer="' + name + '"]').click()
}
const point = async (left, top) => {
  const box = await page.locator('#overlay').boundingBox()
  return [box.x + (box.width * left) / 1200, box.y + (box.height * top) / 680]
}
const scene = async (left, top, options) => page.mouse.click(...(await point(left, top)), options)
const type = (key) => page.keyboard.press(key)
const activeField = () => page.evaluate(() => document.activeElement.dataset.field)
const saved = () => page.locator('#sync').filter({ hasText: 'Kaydedildi' }).waitFor()
const cases = []
function check(number, description, run, setup) {
  cases.push({ number, description, run, setup })
}
async function start(setup) {
  page = await context.newPage()
  page.setDefaultTimeout(2600)
  errors = []
  saves = []
  draft = normalize(original, original)
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => localStorage.setItem('av-editor-slot', '13'))
  await page.route('**/admin/slot/13', (route) =>
    route.fulfill({ json: { rev: saves.length, draft, original, history: [] } }),
  )
  await page.route('**/admin/save', (route) => {
    draft = route.request().postDataJSON().level
    saves.push(draft)
    return route.fulfill({ json: { rev: saves.length, draft, original, history: [] } })
  })
  if (setup) await setup(draft)
  await page.goto(root + '/admin', { waitUntil: 'domcontentloaded' })
  await page.locator('#chapter b').waitFor()
}
check(1, 'Sahne, katman ve Esc doğru hedefi korur', async () => {
  await field('name').fill('Düzenleme')
  await scene(150, 380)
  await field('left').fill('300')
  await scene(450, 607)
  assert.equal(await field('left').inputValue(), '450')
  await field('top').fill('567')
  await action('layers')
  await field('left').fill('456')
  await layer('crates:0')
  assert.equal(await field('left').inputValue(), '300')
  await field('top').fill('333')
  await type('Escape')
  await type('Control+s')
  await saved()
  assert.equal(draft.name, 'Düzenleme')
  assert.deepEqual(draft.crates[0], { left: 300, top: 333 })
  assert.deepEqual(draft.gems[2], { left: 456, top: 567, role: 1 })
})
check(2, 'Odak, sayı okları ve tek tıkla çoğaltma', async () => {
  await layer('crates:0')
  await set('left', 300)
  assert.equal(await activeField(), 'top')
  await type('Shift+Tab')
  assert.equal(await activeField(), 'left')
  for (let press = 0; press < 3; press++) await type('ArrowUp')
  assert.equal(await activeField(), 'left')
  assert.equal(await field('left').inputValue(), '303')
  assert.equal(await field('top').inputValue(), '405')
  await field('left').fill('333')
  await field('top').click()
  assert.equal(await activeField(), 'top')
  await field('top').fill('340')
  await page.locator('#inspector [data-do=duplicate]').click()
  assert.equal(await field('top').inputValue(), '360')
  assert.equal(await page.locator('[data-layer^="crates:"]').count(), 3)
})
check(5, 'Geçidin yönü tek bir ayarla seçilir', async () => {
  await layer('gates:0')
  for (const [value, name] of [
    ['2', 'sinks'],
    ['3', 'turns'],
    ['4', 'slides'],
    ['1', 'rises'],
    ['4', 'slides'],
    ['2', 'sinks'],
    ['3', 'turns'],
    ['0', undefined],
  ]) {
    await field('rises').selectOption(value)
    assert.equal(await field('rises').inputValue(), value)
    assert.equal(await field('slant').count(), Number(name === 'turns'))
    assert.equal(await field('slides').count(), Number(name === 'slides'))
    if (name === 'turns') await set('slant', '8')
    if (name === 'slides') await set('slides', '-90')
    await saved()
    const kept = ['rises', 'sinks', 'turns', 'slant', 'slides'].filter((key) => key in draft.gates[0])
    if (name === 'slides') assert.equal(draft.gates[0].slides, -90)
    assert.deepEqual(kept, name === 'turns' ? ['turns', 'slant'] : name ? [name] : [])
  }
})
check(5, 'İpucu alanı yok, geçersiz ad ve kesirli süre', async () => {
  assert.equal(await field('hint').count(), 0)
  for (const [name, value, pattern] of [
    ['name', 'Ateş <3 Su', /</],
    ['par', '42.5', /tam sayı/i],
  ]) {
    await set(name, value)
    assert.equal(await field(name).inputValue(), value)
    assert.match(await field(name).locator('..').innerText(), pattern)
    await scene(150, 380)
    assert.equal(await field(name).inputValue(), value)
    await set(name, name === 'par' ? 42 : 'Ateş ve Su')
  }
  await saved()
  assert.equal(draft.par, 42)
  assert.ok(!('hint' in draft))
})
check(17, 'Boş süre eski değeri bozmaz', async () => {
  await set('par', '')
  assert.notEqual(await field('par').inputValue(), '1')
  assert.ok(
    (await field('par').inputValue()) === '23' ||
      (await field('par').getAttribute('aria-invalid')) === 'true',
  )
  await page.waitForTimeout(1000)
  assert.equal(draft.par, 23)
})
check(
  18,
  'Terazi payı iki yönde başlangıcı sınırlar',
  async () => {
    await layer('pulleys:0')
    await set('travel', 50)
    assert.equal(await field('start').inputValue(), '50')
    await set('start', -49)
    await set('travel', 30)
    assert.equal(await field('start').inputValue(), '-30')
    await saved()
    assert.equal(draft.pulleys[0].start, -30)
  },
  (level) =>
    level.pulleys.push({ top: 360, centers: [340, 750], width: 130, travel: 100, start: 90, axle: 110 }),
)

check(0, 'Geri al, yinele, otomatik kayıt, yükleme ve deneme', async () => {
  await layer('crates:0')
  await set('left', 325)
  await action('undo')
  assert.equal(await field('left').inputValue(), '150')
  await action('redo')
  assert.equal(await field('left').inputValue(), '325')
  await saved()
  await page.reload()
  await layer('crates:0')
  assert.equal(await field('left').inputValue(), '325')
  await action('play')
  await action('pause')
  await action('step')
  await action('replay')
  await type('Escape')
  await field('left').waitFor()
})
async function dragTo(from, to) {
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move(...to, { steps: 5 })
  const preview = await page.evaluate(() => window.preview)
  await page.mouse.up()
  return preview
}
const tile = (index) => page.locator('[data-item="' + index + '"]')
check(3, 'Alt sürükleme lavı taşır, kısa tık alttakini seçer', async () => {
  await layer('pools:1')
  await page.keyboard.down('Alt')
  await dragTo(await point(1000, 646), await point(1000, 585))
  await page.keyboard.up('Alt')
  await saved()
  assert.equal(draft.floors[1].top, 642)
  assert.ok(Math.abs(draft.pools[1].top - 581) < 3)
  await action('undo')
  await page.keyboard.down('Alt')
  await scene(1000, 646)
  await page.keyboard.up('Alt')
  await field('depth').waitFor()
})
check(
  4,
  'Zehir üstünde tahterevalli ve güvensiz başlangıç',
  async () => {
    await scene(840, 289, { button: 'right' })
    await action('here0')
    await page.waitForTimeout(250)
    assert.ok(await page.locator('#report').isHidden())
    await type('Escape')
    await scene(840, 370, { button: 'right' })
    await action('here2')
    assert.ok(await page.locator('#testBar').isHidden())
    assert.match(await page.locator('dialog').innerText(), /güvenli/i)
  },
  (level) => level.seesaws.push({ center: 840, top: 300, width: 180, limit: 0.27 }),
)
check(10, 'Tam genişlikte zemin ve sağ kenardaki kutu', async () => {
  await layer('floors:1')
  await action('duplicate')
  assert.ok(Number(await field('top').inputValue()) < 642)
  await layer('crates:0')
  await set('left', 1177)
  await set('top', 680)
  await action('duplicate')
  assert.ok(Number(await field('left').inputValue()) < 1177)
  assert.ok(Number(await field('top').inputValue()) < 680)
})
check(12, 'Taşın alt kenarı yüzeye oturur', async () => {
  await tile(12).click()
  await scene(600, 402)
  assert.equal(await field('top').inputValue(), '389')
})
check(14, 'Ok tekrarı tek adım, bırakınca ayrı adım', async () => {
  await layer('crates:0')
  for (let press = 0; press < 5; press++) await page.keyboard.down('ArrowRight')
  await page.keyboard.up('ArrowRight')
  assert.equal(await field('left').inputValue(), '155')
  await type('ArrowRight')
  await action('undo')
  assert.equal(await field('left').inputValue(), '155')
  await action('undo')
  assert.equal(await field('left').inputValue(), '150')
  await action('redo')
  assert.equal(await field('left').inputValue(), '155')
})
check(31, 'Rampa, tavan rampası ve kola bağlı platform', async () => {
  await tile(19).click()
  await scene(600, 300)
  assert.equal(await field('end').inputValue(), String(Number(await field('top').inputValue()) + 60))
  await action('flip')
  await saved()
  assert.equal(draft.ramps[0].ceiling, false)
  assert.ok(draft.ramps[0].end < draft.ramps[0].top)
  await tile(20).click()
  await scene(300, 300)
  await saved()
  assert.equal(draft.ramps[1].ceiling, true)
  await tile(21).click()
  await scene(700, 200)
  await set('left', 640)
  await set('top', 200)
  await set('travel', -60)
  await saved()
  assert.equal(draft.platforms[0].travel, -60)
  await dragTo(await point(705, 151), await point(705, 321))
  await saved()
  assert.ok(Math.abs(draft.platforms[0].travel - 110) < 3)
  await action('ch2')
  await saved()
  assert.equal(draft.platforms[0].channel, 2)
  assert.ok(validate(draft).some((issue) => /Platforma aynı renkte/.test(issue.message)))
})
check(33, 'Platform hedefi ve tavan rampası zemine hizalanır, taşın içinden deneme başlamaz', async () => {
  await tile(0).click()
  await scene(600, 400)
  await set('left', 500)
  await set('top', 400)
  await set('width', 300)
  await set('depth', 22)
  await tile(21).click()
  await scene(700, 200)
  await set('left', 830)
  await set('top', 200)
  await set('travel', 40)
  await saved()
  await dragTo(await point(895, 251), await point(895, 413))
  await saved()
  assert.equal(draft.platforms[0].travel, 200)
  await tile(20).click()
  await scene(600, 455)
  await saved()
  assert.equal(draft.ramps[0].top, 422)
  await tile(19).click()
  await scene(300, 560)
  await set('left', 200)
  await set('width', 140)
  await set('top', 560)
  await set('end', 642)
  await saved()
  await page.mouse.click(...(await point(220, 625)), { button: 'right' })
  await action('here0')
  assert.match(await page.locator('dialog').innerText(), /güvenli bir başlangıç yok/)
  await action('close')
})
check(34, 'Yana kayan platformun yönü, hedefi ve alan sınırı', async () => {
  await tile(0).click()
  await scene(900, 400)
  await set('left', 850)
  await set('top', 400)
  await set('width', 200)
  await tile(21).click()
  await scene(500, 200)
  await set('left', 400)
  await set('top', 200)
  assert.equal(await field('sideways').inputValue(), '0')
  await saved()
  assert.ok(!('sideways' in draft.platforms[0]))
  await field('sideways').selectOption('1')
  await saved()
  assert.equal(draft.platforms[0].sideways, true)
  assert.equal(draft.platforms[0].travel, 78)
  // The front edge follows the pointer to either side and snaps to the edge of a ledge.
  await dragTo(await point(608, 222), await point(700, 300))
  await saved()
  assert.ok(Math.abs(draft.platforms[0].travel - 170) < 3)
  assert.equal(draft.platforms[0].top, 200)
  await dragTo(await point(530 + draft.platforms[0].travel, 222), await point(846, 222))
  await saved()
  assert.equal(draft.platforms[0].travel, 320)
  await dragTo(await point(850, 222), await point(250, 222))
  await saved()
  assert.ok(Math.abs(draft.platforms[0].travel + 150) < 3)
  await set('travel', -450)
  await saved()
  assert.ok(validate(draft).some((issue) => /Platformun hareketi/.test(issue.message)))
  // A pool and the choice of switch can be set and taken back. An upright platform has no pool.
  await field('pool').selectOption('2')
  await field('held').selectOption('1')
  await saved()
  assert.deepEqual([draft.platforms[0].pool, draft.platforms[0].held], [2, true])
  await field('held').selectOption('0')
  // Turning it upright again keeps the goal inside the scene.
  await field('sideways').selectOption('0')
  await saved()
  assert.equal(await field('pool').count(), 0)
  assert.ok(!('pool' in draft.platforms[0]) && !('held' in draft.platforms[0]))
  assert.ok(!('sideways' in draft.platforms[0]))
  assert.equal(draft.platforms[0].travel, -155)
  assert.equal(await field('travel').inputValue(), '-155')
  await action('undo')
  assert.equal(await field('sideways').inputValue(), '1')
})
check(35, 'Alt basılıyken platform hedefi hizalanmadan sürüklenir', async () => {
  await tile(21).click()
  await scene(365, 300)
  await set('left', 300)
  await set('top', 200)
  await set('travel', 100)
  await saved()
  await page.keyboard.down('Alt')
  await dragTo(await point(365, 311), await point(365, 334))
  await page.keyboard.up('Alt')
  await saved()
  assert.ok(Math.abs(draft.platforms[0].travel - 123) < 3, String(draft.platforms[0].travel))
})
check(32, 'Salıncak, fan ve sepet yüksekliği farkı', async () => {
  await tile(22).click()
  await scene(600, 300)
  await set('center', 600)
  await set('top', 150)
  await set('drop', 100)
  await set('start', 0)
  await saved()
  await dragTo(await point(600, 250), await point(600, 290))
  await saved()
  assert.ok(Math.abs(draft.swings[0].drop - 140) < 3)
  await set('start', 20)
  await saved()
  assert.ok(Math.abs(draft.swings[0].start - Math.PI / 9) < 0.001)
  await set('limit', 18)
  await saved()
  assert.ok(Math.abs(draft.swings[0].limit - Math.PI / 10) < 0.001)
  await set('limit', 0)
  await saved()
  assert.ok(!draft.swings[0].limit)
  await tile(23).click()
  await scene(300, 640)
  await set('left', 250)
  await set('top', 642)
  await set('reach', 200)
  await saved()
  await dragTo(await point(302, 442), await point(302, 342))
  await saved()
  assert.ok(Math.abs(draft.fans[0].reach - 300) < 3)
  // A fan in the face of a wall, first always on, then stopped by a white switch.
  const [{ left, width }] = draft.floors
  await tile(25).click()
  await scene(left + width - 60, 560)
  await set('top', 545)
  await saved()
  const side = () => draft.fans.at(-1)
  assert.deepEqual([side().facing, side().channel], [1, undefined])
  await page.locator('[data-field="power"]').selectOption('1')
  await saved()
  assert.deepEqual([side().channel, side().running], [0, true])
  await control('ch5').click()
  await saved()
  assert.equal(side().channel, 5)
  await control('ch6').click()
  await saved()
  assert.equal(side().channel, 6)
  await page.locator('[data-field="facing"]').selectOption('-1')
  await saved()
  assert.equal(side().facing, -1)
  await page.locator('[data-field="power"]').selectOption('0')
  await saved()
  assert.deepEqual([side().channel, side().running], [undefined, undefined])
  // Without a switch the hub may have a colour of its own, which a switch then takes over.
  await page.locator('[data-field="tint"]').selectOption('2')
  await saved()
  assert.equal(side().tint, 2)
  await page.locator('[data-field="power"]').selectOption('1')
  await saved()
  assert.deepEqual([side().tint, side().channel], [undefined, 2])
  await page.locator('[data-field="power"]').selectOption('0')
  await page.locator('[data-field="tint"]').selectOption('-1')
  await saved()
  assert.deepEqual([side().tint, side().channel], [undefined, undefined])
  // A crate that goes back to the hatch of its colour, and an ordinary one again.
  await tile(2).click()
  await scene(500, 560)
  await saved()
  const crate = () => draft.crates.at(-1)
  assert.equal(crate().channel, undefined)
  await page.locator('[data-field="returns"]').selectOption('1')
  await saved()
  assert.equal(crate().channel, 0)
  await control('ch3').click()
  await saved()
  assert.equal(crate().channel, 3)
  await page.locator('[data-field="returns"]').selectOption('0')
  await saved()
  assert.equal(crate().channel, undefined)
  await tile(11).click()
  await scene(600, 400)
  await set('offset', -60)
  await saved()
  assert.equal(draft.pulleys.at(-1).offset, -60)
})
check(34, 'Top zemine oturur, gömülünce uyarır ve denemede çizilir', async () => {
  await tile(24).click()
  await scene(600, 620)
  await saved()
  assert.equal(draft.balls[0].top, 642)
  await set('left', 640)
  await set('top', 655)
  await saved()
  assert.deepEqual(draft.balls, [{ left: 640, top: 655 }])
  const messages = () => validate(draft).map((issue) => issue.message)
  assert.ok(messages().includes('Top taşa gömülü. Bir zeminin üstüne yerleştir.'))
  await set('top', 642)
  await saved()
  assert.deepEqual(messages(), [])
  await page.locator('#inspector [data-do=duplicate]').click()
  await layer('balls:1')
  assert.equal(await page.locator('[data-layer^="balls:"]').count(), 2)
  await type('Control+z')
  await action('play')
  await page.waitForTimeout(300)
  await type('Escape')
  await page.locator('#overlay').waitFor()
})
check(19, 'Araç ikinci tıklamada bırakılır', async () => {
  await tile(0).click()
  await tile(0).click()
  assert.equal(await page.locator('.tile.active').count(), 0)
})
check(20, 'Önizleme ve yerleştirme aynı kenarlara hizalanır', async () => {
  await action('snap')
  await page.evaluate(() => {
    const overlay = document.querySelector('#overlay').getContext('2d')
    const start = overlay.moveTo.bind(overlay)
    overlay.moveTo = (...args) => {
      window.preview = args
      start(...args)
    }
    const stroke = overlay.strokeRect.bind(overlay)
    overlay.strokeRect = (...args) => {
      window.preview = args
      stroke(...args)
    }
  })
  for (const index of [9, 1]) {
    await tile(index).scrollIntoViewIfNeeded()
    const box = await tile(index).boundingBox()
    const [left, top] = await dragTo([box.x + 10, box.y + 10], await point(122, 454))
    const placedLeft = Number(await field('left').inputValue())
    const placedTop = Number(await field('top').inputValue())
    assert.equal(placedLeft % 10, 0)
    if (index === 9) {
      assert.equal(placedLeft, left)
      assert.equal(placedTop - 151, top)
    } else {
      assert.equal(placedTop % 10, 0)
      assert.deepEqual([placedLeft, placedTop], [left, top])
    }
  }
})
check(21, 'Kilitli karakter seçimi panoyu korur', async () => {
  await layer('gems:2')
  await type('Control+x')
  await layer('spawns:0')
  await type('Control+c')
  await type('Control+x')
  await type('Control+v')
  assert.equal(await page.locator('[data-layer^="gems:"]').count(), 3)
})
check(
  4,
  'Eğim, asansör ve iki kefe havuzdan önce seçilir',
  async () => {
    for (const [left, top] of [
      [830, 280],
      [210, 510],
      [270, 510],
      [860, 482],
    ]) {
      await scene(left, top, { button: 'right' })
      await action('here0')
      await page.waitForTimeout(100)
      assert.ok(await page.locator('#testBar').isVisible())
      assert.ok(await page.locator('#report').isHidden(), String(left))
      await type('Escape')
    }
  },
  (level) => {
    level.slopes = [{ left: 760, top: 280, width: 140, end: 360 }]
    level.lifts = [{ left: 155, top: 543, width: 71 }]
    level.pulleys = [{ centers: [270, 860], top: 535, width: 80, start: 30, travel: 50, axle: 260 }]
    level.pools.push({ left: 810, top: 642, width: 90, role: 2 })
  },
)
check(6, 'Yamaç altındaki havuz ve zemin görünür', async () => {
  const samples = await page.evaluate(async (scene) => {
    const { render } = await import('/render.js')
    const { begin } = await import('/physics.js')
    const canvas = document.querySelector('#game')
    const density = canvas.width / 1200
    const capture = (slopes) => {
      const level = { ...scene, slopes }
      render(level, begin(level), null, 0, { splashes: [] })
      const spot = [810, 390, 60, 37].map((value) => value * density)
      return [...canvas.getContext('2d').getImageData(...spot).data]
    }
    return [capture([]), capture([{ left: 650, top: 185, end: 320, width: 360 }])]
  }, original)
  assert.ok(samples[0].every((value, index) => value === samples[1][index]))
})
check(7, 'Duraklat ve kayıt ikonları sabit, sürümlü ve önbelleğe uygun', async () => {
  await action('play')
  const changes = await page.evaluate(async () => {
    const updates = []
    const observer = new MutationObserver((records) => updates.push(...records))
    for (const selector of ['[data-do=pause]', '#sync'])
      observer.observe(document.querySelector(selector), { childList: true, subtree: true })
    await new Promise((done) => setTimeout(done, 320))
    observer.disconnect()
    return updates.length
  })
  assert.equal(changes, 0)
  const href = await control('pause').locator('use').getAttribute('href')
  assert.match(href, /icons\.svg\?v=[a-z0-9]+#pause/)
  const response = await api.get(root + href.split('#')[0])
  assert.match(response.headers()['cache-control'], /private.*max-age=[1-9]/)
  await action('pause')
  assert.match(await control('pause').locator('use').getAttribute('href'), /#play$/)
})
check(8, 'Odaktaki Duraklat düğmesinde Boşluk tek işlem yapar', async () => {
  await action('play')
  await action('pause')
  await control('pause').focus()
  await type('Space')
  assert.equal(await control('pause').getAttribute('title'), 'Duraklat')
  await type('Space')
  assert.equal(await control('pause').getAttribute('title'), 'Devam et')
})
check(
  9,
  'Sürüklenen taş beklemeden çizilir, el durunca oyması tamamlanır',
  async () => {
    // How many pixels of the block let the light of the lamp through.
    const openings = (left) =>
      page.evaluate((left) => {
        const canvas = document.querySelector('#game')
        const spot = [left + 14, 134, 132, 62].map((value) => (value * canvas.width) / 1200)
        const { data } = canvas.getContext('2d').getImageData(...spot)
        return data.filter((value, place) => place % 4 === 0 && value > 140).length
      }, left)
    assert.ok((await openings(500)) > 200)
    await page.mouse.move(...(await point(580, 165)))
    await page.mouse.down()
    for (const step of [10, 20, 30, 40]) await page.mouse.move(...(await point(580 + step, 165)))
    const moving = await openings(540)
    await page.mouse.up()
    assert.equal(moving, 0)
    await page.waitForTimeout(500)
    assert.ok((await openings(540)) > 200)
  },
  (level) => level.floors.push({ left: 500, top: 120, width: 160, depth: 90 }),
)
check(11, 'Hata sonrası bekleme artar ve güncel sürüm kaydedilir', async () => {
  const attempts = []
  await page.route('**/admin/save', (route) => {
    attempts.push(Date.now())
    if (attempts.length < 3) return route.fulfill({ status: 503, json: { error: 'Geçici hata' } })
    return route.fallback()
  })
  await set('name', 'Tekrar kaydet')
  await action('save')
  await page.locator('#sync').filter({ hasText: 'Kaydedildi' }).waitFor({ timeout: 5500 })
  assert.equal(attempts.length, 3)
  assert.ok(attempts[2] - attempts[1] > (attempts[1] - attempts[0]) * 1.4)
  assert.equal(draft.name, 'Tekrar kaydet')
})
check(11, 'Bağlantı gelince hemen dene, çakışma ve oturum hatasını tekrarlama', async () => {
  const online = () => page.evaluate(() => window.dispatchEvent(new Event('online')))
  let attempts = 0
  await page.route('**/admin/save', (route) => (++attempts === 1 ? route.abort() : route.fallback()))
  await set('name', 'Bağlantı')
  await action('save')
  await page.locator('#sync').filter({ hasText: 'Kaydedilemedi' }).waitFor()
  await online()
  await page.locator('#sync').filter({ hasText: 'Kaydedildi' }).waitFor({ timeout: 750 })
  for (const status of [401, 403, 409]) {
    await page.reload()
    let calls = 0
    await page.route('**/admin/save', (route) => {
      calls++
      return route.fulfill({ status, json: { error: 'Erişim kesildi' } })
    })
    await set('name', 'Engel ' + status)
    await action('save')
    await page.locator('#sync.bad').waitFor()
    await online()
    await set('par', 123)
    await page.waitForTimeout(1250)
    assert.equal(calls, 1)
  }
})
check(13, 'Izgara listesi klavye ve kısayolları birlikte destekler', async () => {
  await layer('crates:0')
  const spacing = page.locator('#spacing')
  await spacing.focus()
  await spacing.selectOption('5')
  await spacing.selectOption('25')
  assert.equal(await activeField(), undefined)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'spacing')
  assert.equal(await field('top').inputValue(), '405')
  await type('g')
  assert.equal(await control('grid').evaluate((element) => element.classList.contains('active')), false)
  await type('Backspace')
  assert.equal(await page.locator('[data-layer^="crates:"]').count(), 1)
})
check(15, 'Bildirim modal pencere üstünde okunur', async () => {
  await action('history')
  await action('checkpoint')
  const toast = page.locator('#toast')
  await toast.waitFor()
  assert.ok(
    await toast.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      return element.contains(
        document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2),
      )
    }),
  )
  await action('close')
  await toast.waitFor()
})
check(16, 'Kopyalama hedef adı ve süreyi korur, kaynağın sahnesini taşır', async () => {
  await action('file')
  await action('from')
  await action('source7')
  await control('accept').waitFor()
  const message = await page.locator('dialog').innerText()
  assert.match(message, /süre/)
  assert.doesNotMatch(message, /ipucu/i)
  await action('accept')
  await saved()
  assert.equal(draft.name, original.name)
  assert.equal(draft.par, original.par)
  assert.deepEqual(draft.gems, normalize(campaign[6], campaign[6]).gems)
})
check(22, 'Bozuk nesne anlaşılır Türkçe hata verir', async () => {
  await action('file')
  await page.locator('#import').setInputFiles({
    name: 'bozuk.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ ...draft, gems: [null] })),
  })
  await page.locator('#toast').waitFor()
  assert.match(await page.locator('#toast').innerText(), /nesne|taş|dosya/i)
  assert.equal(saves.length, 0)
})
check(23, 'Klavye tercihi sayfa yenilendiğinde korunur', async () => {
  const preference = () => page.evaluate(() => JSON.parse(localStorage.getItem('av-fire-wasd')) === true)
  const before = await preference()
  await action('account')
  await action('swap')
  await page.reload()
  await action('play')
  assert.equal(await preference(), !before)
  assert.equal(await page.locator('#testBar kbd').first().textContent(), before ? '← ↑ →' : 'A W D')
})
check(24, 'İki eksende kaydırma ve imleç çevresinde yakınlaştırma', async () => {
  await action('more')
  await action('more')
  const paper = page.locator('#paper')
  const before = await paper.boundingBox()
  const wheel = (props) =>
    page.locator('#stage').dispatchEvent('wheel', { deltaMode: 0, clientX: 720, clientY: 450, ...props })
  await wheel({ deltaX: 20, deltaY: 15 })
  const moved = await paper.boundingBox()
  assert.equal(moved.x, before.x - 20)
  assert.equal(moved.y, before.y - 15)
  assert.equal(moved.width, before.width)
  for (const modifier of ['ctrlKey', 'metaKey']) {
    const width = (await paper.boundingBox()).width
    await wheel({ [modifier]: true, deltaY: -60 })
    assert.ok((await paper.boundingBox()).width > width)
  }
})
check(25, 'Daraltınca sahne, araçlar ve kayıt bilgisi erişilir kalır', async () => {
  await page.setViewportSize({ width: 597, height: 720 })
  await page.waitForFunction(() => document.body.classList.contains('hideRight'))
  for (const mode of ['left', 'right', 'left']) {
    assert.ok((await page.locator('#stage').boundingBox()).width >= 390)
    assert.ok(await page.locator('#sync').isVisible())
    assert.ok(await page.locator('#tools').evaluate((toolbar) => toolbar.scrollWidth <= toolbar.clientWidth))
    await action(mode)
  }
  await page.reload()
  await page.locator('#chapter b').waitFor()
  assert.ok((await page.locator('#stage').boundingBox()).width >= 390)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.locator('#props').waitFor()
  assert.ok(await page.locator('#props').isVisible())
  assert.ok(await page.locator('#assets').isVisible())
})
check(26, 'Arama sonuçsuz kalırsa bildirir, Enter ilk bölümü açar', async () => {
  await action('open')
  const search = page.locator('dialog input')
  await search.fill('olmayan bölüm')
  assert.match(await page.locator('dialog').innerText(), /bulunamadı|sonuç yok/i)
  await search.fill(campaign[11].name)
  await search.press('Enter')
  await page.locator('#chapter').filter({ hasText: campaign[11].name }).waitFor()
})
check(
  27,
  'Kopya ve gömülü taş yalnızca öneri verir',
  async () => {
    const warnings = validate(draft)
    assert.equal(warnings.length, 2)
    assert.ok(warnings.every((warning) => warning.severity === 'warning'))
    await action('issues')
    const message = await page.locator('dialog').innerText()
    assert.match(message, /gömülü/)
    assert.match(message, /kopya/)
    await action('close')
    await action('publish')
    await control('accept').waitFor()
    await action('close')
  },
  (level) => {
    level.gems[0].top = 405
    level.floors.push({ ...level.floors[0] })
  },
)
check(11, 'Yeniden deneme sürerken yapılan değişiklik de kaydedilir', async () => {
  let calls = 0,
    release
  const deferred = new Promise((resolve) => {
    release = resolve
  })
  let entered
  const started = new Promise((resolve) => {
    entered = resolve
  })
  await page.route('**/admin/save', async (route) => {
    calls++
    if (calls === 1) return route.abort()
    if (calls === 2) {
      entered()
      await deferred
    }
    return route.fallback()
  })
  await set('name', 'Deneme')
  await action('save')
  await page.locator('#sync.bad').waitFor()
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await Promise.race([started, page.waitForTimeout(1200)])
  await set('name', 'Güncel')
  release()
  await saved()
  assert.equal(draft.name, 'Güncel')
  assert.equal(calls, 3)
})
check(28, 'Mac Ctrl+tık sürükleme yapmadan deneme menüsünü açar', async () => {
  const overlay = page.locator('#overlay')
  async function ctrlClick() {
    if (await page.evaluate(() => navigator.platform.startsWith('Mac'))) {
      await overlay.click({ modifiers: ['Control'], position: { x: 170, y: 99 } })
    } else {
      const [clientX, clientY] = await point(260, 165)
      const options = { ctrlKey: true, button: 0, clientX, clientY }
      await overlay.dispatchEvent('pointerdown', options)
      await overlay.dispatchEvent('contextmenu', options)
    }
    await control('here0').waitFor()
  }
  await ctrlClick()
  await action('close')
  await tile(2).click()
  await ctrlClick()
  assert.equal(await page.locator('.tile.active').count(), 1)
  await action('close')
  await scene(260, 165, { button: 'right' })
  await control('here1').waitFor()
  assert.equal(saves.length, 0)
})
check(31, 'Eksi ve artı fiziksel konumdan bağımsız çalışır', async () => {
  for (const [key, code, expected] of [
    ['-', 'Equal', '80%'],
    ['-', 'Minus', '80%'],
    ['*', 'Minus', '100%'],
    ['+', 'Digit4', '125%'],
    ['=', 'Equal', '125%'],
    ['-', 'NumpadSubtract', '80%'],
  ]) {
    await action('fit')
    await page.locator('body').dispatchEvent('keydown', { key, code })
    assert.equal(await page.locator('#scale').innerText(), expected)
  }
})
async function realSlots() {
  await page.unroute('**/admin/slot/13')
  await page.unroute('**/admin/save')
}
const getSlot = async (id) => (await api.get(root + '/admin/slot/' + id)).json()
check(
  29,
  'Çakışmadan sonra yerel kopyayı koru, başka bölüme geç ve tekrar kaydet',
  async () => {
    const other = await context.newPage()
    try {
      await other.addInitScript(() => localStorage.setItem('av-editor-slot', '13'))
      await other.goto(root + '/admin')
      const otherName = other.locator('[data-field=name]')
      await otherName.fill('Sunucudaki kayıt')
      await otherName.press('Tab')
      await other.locator('#sync').filter({ hasText: 'Kaydedildi' }).waitFor()
      await set('name', 'Sekmedeki değişiklik')
      const request = page.waitForResponse((response) => response.url().endsWith('/admin/save'))
      await action('open')
      assert.equal((await request).status(), 409)
      await control('slot12').waitFor()
      await action('slot12')
      await control('accept').waitFor()
      assert.match(await page.locator('dialog').innerText(), /kaydedilmedi/)
      await action('close')
      assert.equal(await field('name').inputValue(), 'Sekmedeki değişiklik')
      await action('open')
      await action('slot12')
      const downloaded = page.waitForEvent('download')
      await action('backup')
      const file = await downloaded
      const stream = await file.createReadStream()
      const chunks = []
      for await (const chunk of stream) chunks.push(chunk)
      assert.equal(JSON.parse(Buffer.concat(chunks)).name, 'Sekmedeki değişiklik')
      await action('accept')
      await page.locator('#chapter').filter({ hasText: campaign[11].name }).waitFor()
      assert.equal((await getSlot(13)).draft.name, 'Sunucudaki kayıt')
      await set('name', 'Yeni kayıt')
      await saved()
      assert.equal((await getSlot(12)).draft.name, 'Yeni kayıt')
    } finally {
      await other.close()
    }
  },
  realSlots,
)
check(
  29,
  'Çakışan bölümün güncel taslağını sayfayı yenilemeden aç',
  async () => {
    const slot = await getSlot(13)
    assert.equal(
      (await post('save', { id: 13, rev: slot.rev, level: { ...original, name: 'Başka sürüm' } })).status(),
      200,
    )
    await set('name', 'Yerel')
    await action('save')
    await page.locator('#sync.bad').waitFor()
    await action('open')
    await action('slot13')
    await action('accept')
    await page.locator('#chapter').filter({ hasText: 'Başka sürüm' }).waitFor()
    assert.equal(await field('name').inputValue(), 'Başka sürüm')
  },
  realSlots,
)
check(
  30,
  'Taslağı silme onayı, vazgeçme ve yayındaki sürüme dönüş',
  async () => {
    await set('name', 'Silme denemesi')
    await action('save')
    await saved()
    const previous = await getSlot(13)
    await action('file')
    await action('discard')
    assert.match(await page.locator('dialog').innerText(), /silin/)
    await action('close')
    assert.equal((await getSlot(13)).rev, previous.rev)
    assert.equal(await field('name').inputValue(), 'Silme denemesi')
    await set('par', 512)
    await action('file')
    await action('discard')
    await action('accept')
    await page.locator('#sync').filter({ hasText: 'Yayındaki sürüm' }).waitFor()
    assert.equal(await field('name').inputValue(), published.name)
    assert.equal(await field('par').inputValue(), String(published.par))
    assert.ok(await control('undo').isDisabled())
    await page.waitForTimeout(1050)
    assert.equal((await getSlot(13)).draft, null)
    await action('open')
    assert.doesNotMatch(await control('slot13').innerText(), /Taslak/)
    await action('slot13')
    await page.locator('dialog').waitFor({ state: 'hidden' })
    await set('name', 'Silme sonrası yeni taslak')
    await saved()
    assert.equal((await getSlot(13)).draft.name, 'Silme sonrası yeni taslak')
  },
  realSlots,
)
check(
  30,
  'Eski sekme güncel taslağı silemez',
  async () => {
    await set('name', 'Eski sürüm')
    await action('save')
    await saved()
    await action('file')
    await action('discard')
    const current = await getSlot(13)
    const newer = { ...original, name: 'Yeni sürüm korunmalı' }
    assert.equal((await post('save', { id: 13, rev: current.rev, level: newer })).status(), 200)
    await action('accept')
    await page.locator('#sync.bad').waitFor()
    assert.equal((await getSlot(13)).draft.name, newer.name)
    assert.equal(await field('name').inputValue(), 'Eski sürüm')
  },
  realSlots,
)
try {
  for (const level of campaign) assert.deepEqual(validate(normalize(level, level)), [])
  assert.equal(campaign.length, 32)
  console.log('32/32 ilk tasarım geçerli')
  assert.equal((await post('login', { username: 'ozan', password: temporary })).status(), 200)
  assert.equal((await post('password', { password: randomUUID() })).status(), 200)
  await context.route(/\/admin\/(publish|reset)$/, (route) => route.abort())
  const selected = process.argv.slice(2).map(Number)
  for (const test of cases) {
    if (selected.length && !selected.includes(test.number)) continue
    try {
      await start(test.setup)
      await test.run()
      assert.deepEqual(errors, [])
      console.log('✓', test.number, test.description)
    } catch (error) {
      process.exitCode = 1
      console.error(
        '✗',
        test.number,
        test.description,
        error.message.slice(0, 260),
        error.stack.split('\n').find((line) => line.includes('regression.js')),
        errors,
      )
    } finally {
      await page?.close()
    }
  }
  assert.deepEqual(await (await api.get(root + '/campaign.json')).json(), [])
} finally {
  await browser.close()
  app.close()
}
