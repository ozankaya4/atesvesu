import assert from 'node:assert/strict'
import { levels } from './first-levels.js'

// Complete a simple first course on a single keyboard using browser key events.
// Advance the browser clock in short steps to avoid relying on machine speed.
export async function playTogether(browser, origin) {
  const page = await browser.newPage({ locale: 'tr-TR' })
  const faults = []
  page.on('pageerror', (error) => faults.push(error.message))
  page.on('websocket', () => faults.push('Unexpected online connection'))
  const click = (action) => page.locator('[data-action="' + action + '"]:visible').click({ timeout: 4000 })
  const bindings = async () => page.locator('dialog .keyboard-pair .keyset').allTextContents()
  const advance = async (duration) => {
    while (duration > 0) {
      const step = Math.min(duration, 50)
      await page.clock.fastForward(step)
      duration -= step
    }
  }
  const down = async (...codes) => {
    for (const code of codes) await page.keyboard.down(code)
  }
  const up = async (...codes) => {
    for (const code of codes) await page.keyboard.up(code)
  }
  const jump = async (...codes) => {
    await down(...codes)
    await up(...codes)
  }
  const pause = async () => {
    await page.keyboard.press('Escape')
    await page.locator('dialog[open]').waitFor({ timeout: 2500 })
  }
  try {
    const base = new Date('2026-12-26T10:00:00Z')
    await page.clock.install({ time: base })
    await page.route('**/campaign.json', async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response, json: [levels[0]] })
    })
    await page.goto(origin)
    await click('options')
    assert.deepEqual(await bindings(), ['←↑→', 'AWD'])
    await click('close')
    await click('map')
    await click('stone1')
    await click('local1')
    await page.clock.pauseAt(new Date(base.valueOf() + 30000))
    await down('ArrowRight', 'KeyD')
    await advance(1050)
    await jump('KeyW')
    await advance(2650)
    await jump('ArrowUp')
    await advance(1450)
    await jump('KeyW')
    await advance(550)
    await jump('ArrowUp')
    await advance(2300)
    assert.equal(await page.locator('#found').innerText(), '2/6')
    // Jump against the step and release before turning onto the next floor.
    const step = async (...codes) => {
      await jump('ArrowUp', 'KeyW')
      await advance(1100)
      await up(...codes)
      await advance(600)
    }
    await step('ArrowRight', 'KeyD')
    await down('ArrowLeft', 'KeyA')
    await jump('ArrowUp', 'KeyW')
    await advance(8150)
    assert.equal(await page.locator('#found').innerText(), '4/6')
    await step('ArrowLeft', 'KeyA')
    await down('ArrowRight', 'KeyD')
    await jump('ArrowUp', 'KeyW')
    await advance(2300)
    await jump('ArrowUp')
    await advance(2300)
    await jump('KeyW')
    await advance(2650)
    await up('ArrowRight')
    await advance(700)
    await up('KeyD')
    await advance(1300)
    assert.match(await page.locator('#main').innerText(), /Bölüm tamamlandı!/)
    await page.clock.resume()
    await click('select2')
    await pause()
    await click('options')
    await click('swap')
    assert.deepEqual(await bindings(), ['AWD', '←↑→'])
    await click('close')
    await click('continue')
    await click('restart')
    await page.reload()
    await click('options')
    assert.deepEqual(await bindings(), ['AWD', '←↑→'])
    assert.equal(await page.locator('[data-action=wasd].on').count(), 1)
    await click('close')
    await click('map')
    assert.equal(await page.locator('.stone:enabled').count(), 2)
    await click('stone1')
    await click('local1')
    await down('ArrowRight')
    await page.locator('#notice .banner').filter({ hasText: 'Su düştü' }).waitFor({ timeout: 3000 })
    await up('ArrowRight')
    assert.deepEqual(faults, [])
    console.log(
      'Passed: same keyboard clear, next level, key swap, reload, independent online preference and no socket',
    )
  } finally {
    await page.close()
  }
}
