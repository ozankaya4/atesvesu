import { playTogether } from './keyboard.js'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createGame } from '../server.js'
const app = process.env.GAME_URL ? null : createGame()
if (app) {
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
}
const origin = process.env.GAME_URL || 'http://127.0.0.1:' + app.http.address().port
const browser = await chromium.launch()
const faults = []
const host = await browser.newPage({
  locale: 'tr-TR',
  viewport: { width: 1440, height: 900 },
  permissions: ['clipboard-write', 'clipboard-read'],
})
const guest = await browser.newPage({ locale: 'tr-TR', viewport: { width: 1024, height: 768 } })
// A sheet on its way back to the lamp no longer counts.
const button = (page, action) => page.locator(`[data-action="${action}"]:visible:not(.leaving *)`)
const click = (page, action) => button(page, action).click()
const visible = (page, selector) => page.locator(selector).waitFor({ state: 'visible' })
const pause = async (page) => {
  await click(page, 'pause')
  await visible(page, '[data-action=continue]')
}
for (const page of [host, guest]) {
  page.setDefaultTimeout(9000)
  page.on('pageerror', (error) => faults.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') faults.push(message.text())
  })
}
try {
  await playTogether(browser, origin)
  await host.goto(origin)
  await visible(host, '.menu')
  if (app) assert.equal(await host.locator('[data-action=editor]').count(), 0)
  await click(host, 'options')
  await click(host, 'arrows')
  await click(host, 'close')
  await host.reload()
  await click(host, 'options')
  assert.ok(await host.locator('[data-action=arrows].on').count())
  await click(host, 'close')
  await click(host, 'map')
  assert.equal(await host.locator('.stone').count(), 32)
  assert.equal(await host.locator('.stone:disabled').count(), 31)
  await click(host, 'stone1')
  await click(host, 'invite1')
  await click(host, 'role1')
  await click(host, 'create')
  const invite = await host.locator('#link').inputValue()
  await click(host, 'copy')
  assert.equal(await host.evaluate(() => navigator.clipboard.readText()), invite)
  await guest.goto(invite)
  await visible(host, '#game')
  await visible(guest, '#game')
  assert.match(await host.locator('#hud').innerText(), /Su/)
  assert.match(await guest.locator('#hud').innerText(), /Ateş/)
  await host.waitForFunction(() => document.querySelector('#time')?.innerText === '00:01')
  await guest.keyboard.down('KeyD')
  await guest.waitForFunction(() => document.querySelector('#found')?.innerText === '1/7')
  await guest.keyboard.up('KeyD')
  await host.waitForFunction(() => document.querySelector('#found')?.innerText === '1/7')
  await pause(host)
  await visible(guest, '[data-action=continue]')
  await guest.reload()
  await visible(guest, '[data-action=continue]')
  await click(guest, 'continue')
  await visible(host, '#game')
  await host.waitForTimeout(1100)
  await host.keyboard.down('ArrowRight')
  await visible(guest, '#notice .banner')
  await host.keyboard.up('ArrowRight')
  assert.match(await guest.locator('#notice').innerText(), /Su düştü/)
  await host.waitForFunction(() => document.querySelector('#found')?.innerText === '0/7')
  await pause(host)
  await click(host, 'map')
  await visible(guest, '.tree')
  await click(guest, 'askQuit')
  await click(guest, 'quit')
  await visible(host, '.menu')
  console.log(
    'Passed: settings, progression, invite, both roles, motion, gem sync, pause, reload, loss, map, exit',
  )
  if (app) {
    await Promise.all(
      [host, guest].map(async (page) => {
        await click(page, 'map')
        await click(page, 'stone1')
        await click(page, 'match1')
      }),
    )
    await visible(host, '#game')
    await visible(guest, '#game')
    assert.notEqual(await host.locator('#hud b').innerText(), await guest.locator('#hud b').innerText())
    console.log('Passed: public pairing')
  }
  // A swing that turns over is drawn the same upside down, so nothing jumps at the vertical.
  const change = await host.evaluate(async () => {
    const { render } = await import('/render.js')
    const { begin } = await import('/physics.js')
    const { designs } = await import('/designs.js')
    const canvas = document.createElement('canvas')
    const game = document.querySelector('#game')
    canvas.width = 1200
    canvas.height = 680
    const [chain] = designs[1].swings
    const capture = (tilt) => {
      const state = begin(designs[1])
      state.swings[0].tilt = tilt
      render(designs[1], state, null, 0, { splashes: [] })
      const pen = canvas.getContext('2d')
      pen.drawImage(game, 0, 0, 1200, 680)
      return pen.getImageData(chain.center - 90, chain.top, 180, chain.drop + 90).data
    }
    const difference = (first, second) =>
      first.reduce((most, value, index) => Math.max(most, Math.abs(value - second[index])), 0)
    const [level, over, aside] = [0.6, 0.6 - Math.PI, 0.9].map(capture)
    return [difference(level, over), difference(level, aside)]
  })
  // Along the edges a turned picture is sampled a little differently, which nobody can see.
  assert.ok(change[0] < 20 && change[1] > 100, 'the board changes when it turns over: ' + change)
  console.log('Passed: a swing looks the same upside down')
  assert.deepEqual(faults, [])
} finally {
  await browser.close()
  app?.close()
}
