import { chromium, webkit } from 'playwright'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { createGame } from '../server.js'
import { encode } from '../editor-server.js'
import { levels } from '../public/levels.js'
const temp = randomUUID(),
  password = randomUUID()
const app = createGame({ bootstrap: await encode(temp) })
app.http.listen(0, '127.0.0.1')
await once(app.http, 'listening')
const root = 'http://127.0.0.1:' + app.http.address().port
const browser = process.env.WEBKIT
  ? await webkit.launch({ executablePath: process.env.WEBKIT })
  : await chromium.launch()
const faults = []
const page = await browser.newPage({ locale: 'tr-TR', viewport: { width: 1440, height: 900 } })
page.setDefaultTimeout(4300)
page.on('pageerror', (err) => faults.push(err.message))
const action = (a, p = page) =>
  p
    .locator('[data-do="' + a + '"]:visible')
    .first()
    .click()
const input = async (k, v) => {
  const field = page.locator('[data-field="' + k + '"]')
  await field.fill(String(v))
  await field.press('Tab')
}
const sync = () => page.locator('#sync').filter({ hasText: 'Kaydedildi' }).waitFor()
const get = (path) => page.evaluate(async (path) => (await fetch(path)).json(), path)
const canvas = page.locator('#overlay')
const drag = async (index, x, y) => {
  const tile = page.locator('[data-item="' + index + '"]')
  await tile.scrollIntoViewIfNeeded()
  const rect = await canvas.boundingBox()
  await tile.dragTo(canvas, { targetPosition: { x: (rect.width * x) / 1200, y: (rect.height * y) / 680 } })
}
try {
  await page.goto(root)
  await page.getByRole('button', { name: 'Bölüm Editörü' }).click()
  await page.waitForURL(root + '/admin')
  await page.fill('[name=username]', 'ozan')
  await page.fill('[name=password]', temp)
  await page.click('button')
  await page.fill('[name=confirm]', password)
  await page.fill('[name=password]', password)
  await page.click('button')
  await page.waitForSelector('#overlay')
  await page.waitForSelector('[data-item="24"]')
  await action('file')
  await action('empty')
  await action('accept')
  for (let i = 0; i < 25; i++) {
    await drag(i, 200 + ((i * 130) % 800), i < 3 ? 200 : i === 10 ? 310 : i === 11 ? 430 : 640)
    await page.waitForSelector('#inspector [data-field]')
    await action('undo')
  }
  console.log('Owner login, password change, all 25 palette entries, undo passed')
  await drag(2, 440, 641)
  assert.equal(await page.inputValue('[data-field="top"]'), '640')
  await input('left', 451)
  await page.keyboard.press('Escape') // Leave the next field before nudging the selection.
  await page.keyboard.press('ArrowRight')
  await action('duplicate')
  await action('remove')
  await action('undo')
  await action('redo')
  await input('name', 'Yıldız Odası')
  await sync()
  await page.reload()
  await page.waitForSelector('[data-field=name]')
  const saved = await get('/admin/slot/1')
  assert.equal(saved.draft.name, 'Yıldız Odası')
  assert.equal(saved.draft.crates.length, 1)
  assert.equal(saved.draft.crates[0].left, 452)
  assert.deepEqual(await get('/campaign.json'), [])
  await action('play')
  await page.keyboard.down('ArrowRight')
  await page.keyboard.down('KeyD')
  await page.waitForTimeout(250)
  await page.keyboard.up('KeyD')
  await page.keyboard.up('ArrowRight')
  await action('pause')
  await action('step')
  await action('replay')
  await page.keyboard.press('Escape')
  await canvas.waitFor()
  await action('history')
  await action('checkpoint')
  await page.locator('button[data-do^=revision]').first().waitFor()
  await action('close')
  await action('publish')
  await action('accept')
  await page.waitForFunction(async () => (await (await fetch('/campaign.json')).json()).length === 1)
  const guest = await browser.newPage({ locale: 'tr-TR' })
  guest.on('pageerror', (err) => faults.push(err.message))
  guest.setDefaultTimeout(3800)
  await guest.goto(root)
  for (const step of ['map', 'stone1', 'local1']) await guest.click('[data-action=' + step + ']')
  await guest.locator('#hud').filter({ hasText: 'Yıldız Odası' }).waitFor()
  assert.equal((await guest.request.get(root + '/admin/slots')).status(), 401)
  await guest.close()
  console.log('Precise position, save and reload, play, publish and guest access passed')
  await action('file')
  await action('reset')
  await action('accept')
  await page.waitForFunction(async () => (await (await fetch('/campaign.json')).json()).length === 0)
  await action('open')
  await action('slot12')
  await page.locator('#chapter').filter({ hasText: levels[11].name }).waitFor()
  // An empty scene drops the polished stone of the last level together with its parts.
  await action('open')
  await action('slot32')
  await page.locator('#chapter').filter({ hasText: levels[31].name }).waitFor()
  await action('file')
  await action('empty')
  await action('accept')
  await sync()
  const emptied = (await get('/admin/slot/32')).draft
  assert.deepEqual([emptied.balls, emptied.smooth], [[], undefined])
  await action('account')
  await action('logout')
  await page.waitForSelector('[name=username]')
  assert.deepEqual(faults, [])
  console.log('Rollback, level switch and logout passed')
} catch (error) {
  console.log(faults)
  await page.screenshot({ path: '.cache/editor-failed.png' })
  throw error
} finally {
  await browser.close()
  app.close()
}
