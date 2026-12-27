// Ozan's fifth design, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { design, player } from './play.js'

test('design 5 can be finished with every gem', () => {
  const level = design(5)
  assert.deepEqual(validate(level), [])
  const { state, tick, go, wait, leap, until, finish } = player(level)
  const [fire, water] = state.players
  const [chain] = state.pulleys
  const onLever = (index) => state.latches & (1 << level.pads[index].channel)
  // Fire climbs the first platform and sends it through the post to Water.
  go(0, 440)
  leap(0, 1, [478, 566, 589])
  go(0, 540)
  leap(0, -1, [360, 486, 526, 11], true)
  until(0, 1, () => onLever(0))
  wait(90)
  assert.equal(state.platforms[0].offset, 80)
  go(1, 740)
  leap(1, -1, [624, 700, 589])
  leap(1, 1, [704, 825, 526, 11], true)
  go(1, 799)
  // Water does the same with the second one.
  leap(1, -1, [624, 710, 450], true)
  go(1, 650)
  leap(1, 1, [700, 775, 388, 11], true)
  until(1, 2, () => onLever(1))
  wait(90)
  assert.equal(state.platforms[1].offset, -66)
  leap(0, 1, [500, 566, 450], true)
  leap(0, -1, [360, 473, 388, 11], true)
  go(0, 383)
  leap(0, 1, [474, 566, 305], true)
  go(0, 540)
  leap(0, -1, [360, 486, 239, 11], true)
  until(0, 1, () => onLever(2))
  wait(90)
  assert.equal(state.platforms[2].offset, 72)
  leap(0, 1, [500, 640, 153], true)
  leap(1, -1, [624, 696, 305], true)
  leap(1, 1, [704, 825, 239, 11], true)
  leap(1, -1, [560, 696, 153], true)
  // Each leaves over the pool that is harmless to them.
  go(1, 540)
  leap(1, -1, [412, 466, 78], true)
  go(0, 660)
  leap(0, 1, [732, 785, 78], true)
  // Fire's weight brings the right basket down and lifts the left one.
  until(0, 2, (actor) => actor.left > 1040)
  go(0, 1090, [], true)
  until(0, 0, () => chain.travel === -182)
  assert.equal(fire.top, 582)
  go(0, 1090)
  until(1, 1, (actor) => actor.left < 134)
  go(1, 103, [], true)
  until(1, 0, (actor) => actor.grounded)
  go(1, 103)
  // Balanced. A hop of Fire swaps the baskets, a hop of Water swaps them back.
  until(0, 4, () => !fire.grounded)
  until(0, 0, () => chain.travel === 182)
  assert.ok(fire.top === 218 && water.top === 582)
  until(1, 4, () => !water.grounded)
  // They pass each other level with the doors and jump off together, each to the gem above their own.
  until(1, 0, (actor) => actor.grounded && actor.top < 470)
  for (let time = 0; time < 170; time++) {
    const jump = time ? 0 : 4
    tick([jump | (fire.left > 978 ? 1 : 0), jump | (water.left < 216 ? 2 : 0)])
  }
  assert.equal(water.top, 306)
  assert.equal(fire.top, 306)
  // Down to the doors around the end of the ledge.
  until(0, 2, (actor) => !actor.grounded)
  until(0, 1, (actor) => actor.grounded)
  assert.equal(fire.top, 400)
  go(0, level.exits[0].left)
  until(1, 1, (actor) => !actor.grounded)
  until(1, 2, (actor) => actor.grounded)
  assert.equal(water.top, 400)
  go(1, level.exits[1].left)
  finish()
})

test('a partner left hanging at the bottom in design 5 can be brought up again', () => {
  for (const role of [0, 1]) {
    const { state, go, leap, until } = player(design(5))
    const [helper, stranded] = [state.players[role], state.players[1 - role]]
    // The helper is already at the door, the other one has ridden all the way down alone.
    const low = role ? -182 : 182
    state.pulleys[0].travel = low
    Object.assign(helper, { left: role ? 263 : 919, top: 400 })
    Object.assign(stranded, { left: role ? 1090 : 100, top: 582 })
    const outward = role ? -1 : 1
    const spots = (from, to, top) => (role ? [1200 - to, 1200 - from, top] : [from, to, top])
    // Up past the end of the ledge above, then back over to the high basket.
    go(role, role ? 184 : 1004)
    leap(role, -outward, spots(872, 996, 306))
    leap(role, outward, spots(1040, 1146, 218), true)
    assert.equal(helper.top, 218)
    // A hop of the stranded one brings the baskets level with the doors.
    until(1 - role, 4, () => !stranded.grounded)
    until(1 - role, 0, (actor) => actor.grounded && actor.top < 430)
    until(1 - role, role ? 1 : 2, (actor) => actor.grounded && actor.left > 190 && actor.left < 1000)
    assert.ok([306, 400].includes(stranded.top), 'at ' + stranded.top)
  }
})
