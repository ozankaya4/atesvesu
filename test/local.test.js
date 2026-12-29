import test from 'node:test'
import assert from 'node:assert/strict'
import { SharedKeyboard, startLocal, advanceLocal } from '../public/local.js'
import { levels } from '../public/levels.js'
import { unlocked } from '../public/tree.js'

test('simultaneous independent movement and short jump taps on both layouts', () => {
  const keyboard = new SharedKeyboard()
  for (const swapped of [false, true]) {
    const room = startLocal(1, {}, 0)
    const initial = room.game.players.map((player) => ({ ...player }))
    keyboard.update(['KeyA', 'KeyW', 'ArrowRight', 'ArrowUp'], swapped)
    keyboard.update(['KeyA', 'ArrowRight'], swapped)
    advanceLocal(room, keyboard, 20)
    for (const [role, player] of room.game.players.entries()) {
      assert.equal(player.walk, role === Number(swapped) ? 1 : -1)
      assert.ok(player.top < initial[role].top)
    }
    keyboard.update(['KeyA'], swapped)
    assert.deepEqual(keyboard.read(), swapped ? [1, 0] : [0, 1])
    keyboard.clear()
    assert.deepEqual(keyboard.read(), [0, 0])
  }
})
test('a local death restarts both characters and pause freezes the game', () => {
  const keyboard = new SharedKeyboard()
  const room = startLocal(1, {}, 0)
  room.paused = true
  advanceLocal(room, keyboard, 100)
  assert.equal(room.game.ticks, 0)
  room.paused = false
  keyboard.update(['KeyD'], false)
  // Water leaves the ledge and walks into the first lava.
  for (let now = 200; now <= 9000 && room.game.dead < 0; now += 100) advanceLocal(room, keyboard, now)
  assert.equal(room.game.dead, 1)
  assert.equal(advanceLocal(room, keyboard, room.retryAt - 1), room)
  const retry = advanceLocal(room, keyboard, room.retryAt)
  assert.deepEqual(retry.game, startLocal(1, {}, 0).game)
})
test('a game nobody draws makes up for the time between two looks', () => {
  const keyboard = new SharedKeyboard()
  const drawn = startLocal(1, {}, 0)
  advanceLocal(drawn, keyboard, 1000)
  assert.ok(drawn.game.ticks <= 7)
  const hidden = startLocal(1, {}, 0)
  for (const now of [1000, 2000, 62000]) advanceLocal(hidden, keyboard, now, 65000)
  assert.ok(Math.abs(hidden.game.ticks - 62 * 60) <= 1, String(hidden.game.ticks))
})
test('local progress respects locked levels and advances the shared map', () => {
  assert.equal(startLocal(2, {}, 0), null)
  assert.equal(startLocal(33, {}, 0), null)
  const room = startLocal(1, {}, 0)
  for (const [role, exit] of levels[0].exits.entries()) Object.assign(room.game.players[role], exit)
  const keyboard = new SharedKeyboard()
  advanceLocal(room, keyboard, 20)
  assert.equal(room.mode, 'game')
  for (let now = 100; now <= 1150; now += 80) advanceLocal(room, keyboard, now)
  assert.equal(room.scores[1].ticks, 1)
  assert.equal(room.mode, 'won')
  assert.ok(unlocked(2, room.scores))
  assert.ok(!unlocked(3, room.scores))
})
