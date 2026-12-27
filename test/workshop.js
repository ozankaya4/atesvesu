import { chromium } from 'playwright'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { createGame } from '../server.js'

const app = process.env.GAME_URL ? null : createGame()
if (app) {
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
}
const origin = process.env.GAME_URL || 'http://127.0.0.1:' + app.http.address().port
const browser = await chromium.launch()
const pages = [await browser.newPage(), await browser.newPage()]
const frames = [new Map(), new Map()],
  faults = []
const click = (page, action) =>
  page.locator('[data-action="' + action + '"]:visible').click({ timeout: 4000 })
const [fire, water] = pages
const until = async (tick) => {
  const end = Date.now() + 7500
  while (!frames.every((f) => f.has(tick))) {
    if (Date.now() > end) throw Error('Missing paired frame ' + tick + ' ' + faults.join(', '))
    await fire.waitForTimeout(15)
  }
}
try {
  for (const [i, p] of pages.entries()) {
    p.on('pageerror', (e) => faults.push(e.message))
    p.on('websocket', (ws) =>
      ws.on('framereceived', ({ payload }) => {
        const m = JSON.parse(payload)
        if (m.type === 'frame') frames[i].set(m.game.ticks, m.game)
      }),
    )
  }
  await fire.goto(origin + '/?atolye')
  await click(fire, 'stone35')
  await click(fire, 'select35')
  await click(fire, 'role0')
  await click(fire, 'create')
  await water.goto(await fire.locator('#link').inputValue())
  await Promise.all(pages.map((page) => page.waitForSelector('#game:visible', { timeout: 5000 })))
  await Promise.all([fire.keyboard.down('KeyD'), water.keyboard.down('KeyA')])
  await until(150)
  await Promise.all([fire.keyboard.up('KeyD'), water.keyboard.up('KeyA')])
  await until(204)
  await water.keyboard.press('KeyW')
  await until(264)
  for (let t = 3; t <= 264; t += 3) {
    assert.ok(frames[0].has(t))
    assert.deepEqual(frames[0].get(t), frames[1].get(t))
  }
  const last = frames[0].get(264).pulleys[0]
  assert.deepEqual(frames[0].get(204).pulleys[0].loads, [1, 2])
  assert.deepEqual(last.loads, [1, 1])
  assert.ok(last.velocity < 0)
  assert.equal(frames[0].get(237).pulleys[0].velocity, last.velocity)
  await click(fire, 'pause')
  await click(fire, 'map')
  await click(water, 'workshop')
  await click(water, 'stone34')
  await click(water, 'select34')
  await Promise.all(
    pages.map((p) =>
      p
        .getByText(/Tahterevalli/)
        .first()
        .waitFor({ timeout: 4500 }),
    ),
  )
  await click(fire, 'pause')
  await click(fire, 'askQuit')
  await click(fire, 'quit')
  assert.deepEqual(faults, [])
  console.log(
    'Two invited clients matched for 88 frames. The load changed from 1:2 to 1:1 at constant momentum. Shared area switch passed.',
  )
} finally {
  await browser.close()
  app?.close()
}
