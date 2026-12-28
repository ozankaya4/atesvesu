// The twelfth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const put = (actor, left, top) =>
  Object.assign(actor, { left, top, horizontal: 0, velocity: 0, grounded: true })
const step = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
// The fan has already come to rest.
function calm(level) {
  const state = begin(level)
  state.latches = 1
  state.levers[0] = state.switches[0] = -level.pads[0].rest
  state.fans[0].power = 0
  return state
}
// The way of one player from the lower path to the own exit.
function home({ state, go, leap, until }, role) {
  until(role, 2, (actor) => actor.left > 1072)
  until(role, 2, (actor) => actor.grounded)
  until(role, 1, (actor) => actor.left < 725 && actor.grounded)
  leap(role, -1, [548, 624, 574, 13], true)
  leap(role, -1, [423, 489, 608], true)
  if (role) go(role, 455)
  leap(role, -1, [300, 377, 655, 10], true)
  go(role, role ? 66 : 164)
  assert.ok(state.players[role].ready)
}
// From the middle floor over the pools to the ledge above the lever.
function middle({ leap, until }) {
  leap(0, -1, [441, 533, 260], true)
  leap(0, -1, [348, 416, 304], true)
  leap(0, -1, [175, 245, 304], true)
  leap(0, -1, [14, 92, 354, 51], true)
  until(0, 1, (actor) => actor.top === 404)
}
// Over the handle, without holding the key all the way to the water.
function cross({ until }, role) {
  until(role, 2, (actor) => actor.left > 205)
  until(role, 0, (actor) => actor.grounded && !actor.horizontal)
}

test('design 12 can be finished with every gem', () => {
  const level = design(12)
  assert.deepEqual(validate(level), [])
  const run = player(level)
  const { state, go, wait, press, leap, until, finish } = run
  const [fire, water] = state.players
  // Water goes over the funnel and down the shaft into the wind.
  leap(1, 1, [299, 348, 128], true)
  leap(1, 1, [622, 680, 128], true)
  until(1, 2, (actor) => actor.left > 735)
  leap(1, 1, [900, 1030, 110], true)
  until(1, 2, (actor) => actor.top === 428)
  // Fire takes the gems over the lava, then drops into the gap in front of the funnel.
  go(0, 241)
  until(0, 4, (actor) => !actor.grounded)
  until(0, 0, (actor) => actor.grounded)
  leap(0, 1, [461, 509, 128], true)
  until(0, 2, (actor) => actor.top > 200 && actor.left > 920 && actor.grounded)
  middle(run)
  cross(run, 0)
  // Water has been held at the wall all the time.
  for (let time = 0; time < 120; time++) press(1, 1)
  assert.ok(water.left > 1150 && water.top === 428)
  until(0, 1, () => state.latches === 1)
  cross(run, 0)
  leap(0, 1, [381, 490, 500, 27], true)
  until(1, 1, (actor) => actor.top === 548)
  until(0, 2, (actor) => actor.left > 830 && actor.top === 548)
  assert.equal(state.latches, 1)
  wait(20)
  assert.ok(Math.abs(fire.left - water.left) < 120)
  for (const role of [1, 0]) home(run, role)
  finish()
})

test('the wind of design 12 holds Water on the ledge whatever she tries', () => {
  const level = design(12)
  const patterns = [[1], [5], [4], [0], [1, 5], [5, 0], [1, 1, 5, 1], [2, 5], [5, 1, 0]]
  for (const [left, top] of [
    [1143, 260],
    [1184, 260],
    [1160, 330],
    [1184, 428],
    [1060, 428],
    [990, 428],
  ])
    for (const pattern of patterns)
      for (const beat of [7, 19, 31, 53]) {
        const state = begin(level)
        const water = put(state.players[1], left, top)
        if (top < 428) Object.assign(water, { grounded: false, grace: 0 })
        for (let time = 0; time < 900; time++) {
          step(level, state, 1, pattern[Math.floor(time / beat) % pattern.length])
          assert.ok(water.top <= 428 && state.dead < 0, 'blown off at ' + water.left + ' with ' + pattern)
        }
        // Once the fan rests, she simply walks out.
        state.latches = 1
        for (let time = 0; time < 400 && water.top < 548; time++) step(level, state, 1, 1)
        assert.equal(water.top, 548, 'still up at ' + water.left)
      }
})

// Walk with a key held and press jump at every possible moment. Returns how many moments in a row work.
function moments(level, { role, left, top, keys, hold = 400, lands }) {
  let row = 0
  let best = 0
  for (let press = 0; press < 110; press++) {
    const state = calm(level)
    const actor = put(state.players[role], left, top)
    actor.horizontal = keys === 2 ? 2.25 : -2.25
    let good = false
    for (let time = 0; time < 330 && state.dead < 0; time++) {
      if (time === press && !actor.grounded) break
      const steer = time < press + hold ? keys : 0
      step(level, state, role, steer | (time >= press && time < press + 6 ? 4 : 0))
      if (time > press + 8 && actor.grounded) {
        good = state.dead < 0 && lands(actor)
        break
      }
    }
    row = good ? row + 1 : 0
    best = Math.max(best, row)
  }
  return best
}
const jumps = {
  'Water over the first lava': [1, 120, 128, 2, ({ left }) => left >= 298],
  'Water over the second lava': [1, 465, 128, 2, ({ left }) => left >= 621],
  'Fire over the upper water': [0, 302, 128, 2, ({ left }) => left >= 460],
  'Water to the funnel': [1, 725, 110, 2, ({ top }) => top === 110],
  'Fire to the block over the wide pool': [0, 640, 304, 1, ({ top }) => top === 260],
  'Fire off that block': [0, 517, 260, 1, ({ top, left }) => top === 304 && left < 417, 45],
  'Fire over the second pool': [0, 410, 304, 1, ({ top, left }) => top === 304 && left > 174 && left <= 246],
  'Fire over the last pool': [0, 243, 304, 1, ({ top, left }) => left <= 90 || top === 404],
  'Fire over the lower pool': [0, 222, 454, 2, ({ left }) => left >= 380],
  'Fire onto the stones': [0, 735, 646, 1, ({ top, left }) => top < 626 && left < 655],
  'Water from stone to stone': [1, 610, 562, 1, ({ top }) => top === 608],
  'Water to the exits': [1, 486, 608, 1, ({ left }) => left <= 377],
}
test('ordinary timing is enough for every jump on the way through design 12', () => {
  const level = design(12)
  for (const [name, [role, left, top, keys, lands, hold]] of Object.entries(jumps)) {
    const found = moments(level, { role, left, top, keys, hold, lands })
    assert.ok(found >= 18, name + ' leaves only ' + found + ' ticks')
  }
})

test('Fire can stop between the lever and the lower pool of design 12', () => {
  const level = design(12)
  let safe = 0
  for (let release = 0; release < 200; release++) {
    const state = begin(level)
    const fire = put(state.players[0], 40, 404)
    let crossed = false
    for (let time = 0; time < 420 && state.dead < 0; time++) {
      step(level, state, 0, time < release ? 2 : 0)
      crossed ||= fire.left > 206
    }
    if (crossed && state.dead < 0) safe++
  }
  assert.ok(safe >= 18, 'only ' + safe + ' ticks to let go')
})

test('the lever of design 12 can be thrown again when it was put back', () => {
  const level = design(12)
  const run = player(level)
  const { state, until, wait } = run
  const [fire, water] = state.players
  put(water, 1184, 428)
  put(fire, 40, 404)
  cross(run, 0)
  // Too far to the left, so the way back pushes the handle over once more.
  until(0, 1, (actor) => actor.left < 125 && actor.grounded)
  assert.equal(state.latches, 1)
  until(0, 2, () => state.latches === 0)
  cross(run, 0)
  for (let time = 0; time < 200; time++) run.press(1, 1)
  assert.ok(water.top === 428 && water.left > 1100, 'the wind is weak at ' + water.left)
  until(0, 1, () => state.latches === 1)
  until(1, 1, (actor) => actor.top === 548)
  wait(10)
  assert.equal(state.dead, -1)
})

test('Fire gets back to the lever of design 12 from every later part of the way', () => {
  const run = player(design(12))
  const { state, go, leap, until } = run
  const [fire] = state.players
  put(fire, 164, 646)
  // From the exits over the stones and up at the right end.
  until(0, 2, (actor) => actor.left > 300)
  leap(0, 1, [411, 489, 608], true)
  leap(0, 1, [548, 624, 574, 13], true)
  leap(0, 1, [682, 736, 646], true)
  until(0, 2, (actor) => actor.left > 1075)
  leap(0, -1, [1000, 1072, 539, 10])
  go(0, 830)
  leap(0, -1, [710, 785, 440, 15], true)
  until(0, 1, (actor) => actor.left < 540 && actor.grounded)
  until(0, 1, (actor) => actor.left < 401)
  leap(0, -1, [214, 274, 462, 9])
  until(0, 1, () => state.latches === 1)
})

test('whoever misses the funnel of design 12 climbs back over the small block', () => {
  for (const role of [0, 1]) {
    const { state, go, leap, until } = player(design(12))
    put(state.players[role], 760, 110)
    until(role, 2, (actor) => actor.top > 250 && actor.grounded)
    go(role, 922)
    const { left } = state.players[role]
    until(role, 4, (actor) => !actor.grounded)
    until(role, 0, (actor) => actor.velocity > -2.6)
    until(role, 1, (actor) => actor.grounded)
    assert.equal(state.players[role].top, 176, 'from ' + left)
    leap(role, -1, [700, 850, 131, 21])
    until(role, 1, (actor) => actor.left < 770)
    leap(role, 1, [900, 1030, 110], true)
  }
})

test('design 12 can still be finished when Water takes the middle way too', () => {
  const run = player(design(12))
  const { state, leap, until, wait } = run
  const [fire, water] = state.players
  put(water, 940, 252)
  put(fire, 900, 252)
  leap(1, -1, [441, 533, 260], true)
  until(1, 1, (actor) => actor.top === 404)
  middle(run)
  // Both stand behind the lever, and Water is the one to throw it.
  cross(run, 1)
  cross(run, 0)
  until(1, 1, () => state.latches === 1)
  for (const role of [0, 1]) {
    cross(run, role)
    if (!role) leap(role, 1, [381, 490, 500, 27], true)
    until(role, 2, (actor) => actor.left > 830 && actor.top === 548)
  }
  wait(10)
  // Fire goes home first and waits.
  for (const role of [0, 1]) home(run, role)
  wait(80)
  assert.ok(state.rank)
})

test('nobody crosses the poison of design 12 without the stones, or reaches the ledge from below', () => {
  const level = design(12)
  const bare = { ...level }
  bare.floors = level.floors.filter(({ left, top }) => !(left > 400 && left < 650 && top > 560 && top < 640))
  bare.ramps = level.ramps.filter(({ left, top }) => !(left > 400 && left < 650 && top > 550 && top < 640))
  assert.ok(level.floors.length - bare.floors.length === 3 && level.ramps.length - bare.ramps.length === 3)
  assert.equal(moments(bare, { role: 0, left: 735, top: 646, keys: 1, lands: ({ left }) => left < 377 }), 0)
  for (const left of [985, 960, 930, 900, 860])
    for (const keys of [1, 2])
      assert.equal(moments(level, { role: 1, left, top: 548, keys, lands: ({ top }) => top === 428 }), 0)
})

test('Fire cannot end up beside Water in the wind of design 12, where nobody could reach the lever', () => {
  const level = design(12)
  let arrived = 0
  // He keeps walking right from the hill, or from the funnel, and jumps once at any moment.
  for (const [left, top] of [
    [730, 110],
    [960, 110],
  ])
    for (let press = 0; press < 60; press++) {
      const state = begin(level)
      put(state.players[1], 1184, 428)
      const fire = put(state.players[0], left, top)
      for (let time = 0; time < 900 && state.dead < 0; time++)
        step(level, state, 0, 2 | (time >= press && time < press + 6 ? 4 : 0))
      assert.ok(state.dead === 0 || fire.top < 400, 'dry at ' + fire.left + ' after ' + press)
      if (state.dead === 0 && fire.top === 428) arrived++
    }
  assert.ok(arrived > 0, 'nobody came that far')
})

test('a late jump over the middle pools of design 12 is safe with the key held down', () => {
  const level = design(12)
  for (const [edge, first, last] of [
    [346, 175, 246],
    [174, 0, 90],
  ])
    // From the last moment on the stone back to 60 px before the pool.
    for (let left = edge + 3; left < edge + 60; left += 3) {
      const state = calm(level)
      const fire = put(state.players[0], left, 304)
      fire.horizontal = -2.25
      let time = 0
      do step(level, state, 0, 1 | (time < 6 ? 4 : 0))
      while (state.dead < 0 && ++time < 300 && (time < 9 || !fire.grounded))
      assert.ok(state.dead < 0 && fire.left > first && fire.left <= last, left + ' lands at ' + fire.left)
    }
})
