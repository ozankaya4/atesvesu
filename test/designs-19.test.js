// The nineteenth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const yellow = 1 << 0
const red = 1 << 3
const blue = 1 << 4
const white = 1 << 5

// Water runs over the top, down the right shaft and past the yellow lever, then pushes it from the wall side.
function stopYellowFan({ state, leap, until }) {
  leap(1, 1, [452, 562, 92], true)
  leap(1, 1, [587, 645, 172], true)
  until(1, 2, (actor) => actor.left > 712)
  leap(1, 1, [869, 931, 172], true)
  leap(1, 1, [978, 1100, 92], true)
  until(1, 2, (actor) => actor.top === 394 && actor.grounded)
  until(1, 1, (actor) => actor.top === 518 && actor.grounded)
  leap(1, 1, [1009, 1080, 538], true)
  until(1, 2, (actor) => actor.left > 1160)
  until(1, 1, () => state.latches & yellow)
}
// Fire takes the gem behind the blue lever. That puts the lever back, so it is pushed once more.
function openHatch({ state, leap, until }) {
  until(0, 1, (actor) => actor.left < 940)
  leap(0, -1, [600, 778, 298], true)
  leap(0, -1, [500, 557, 278], true)
  until(0, 1, () => state.latches & blue)
  until(0, 1, (actor) => actor.left < 455)
  until(0, 2, (actor) => actor.left > 535)
  if (!(state.latches & blue)) until(0, 1, () => state.latches & blue)
  until(0, 2, (actor) => actor.left > 545)
}
// Down through the gap, over the lava and the open hatch to the ledge at the left wall.
function openFireGate({ state, go, leap, until }) {
  until(0, 2, (actor) => actor.top >= 370 && actor.grounded)
  until(0, 1, (actor) => actor.top === 442)
  leap(0, -1, [500, 580, 420], true)
  leap(0, -1, [368, 432, 442], true)
  leap(0, -1, [228, 344, 432], true)
  leap(0, -1, [136, 172, 374], true)
  until(0, 1, () => state.latches & white)
  until(0, 1, (actor) => actor.left < 55)
  until(0, 2, (actor) => actor.left > 138)
  if (!(state.latches & white)) until(0, 1, () => state.latches & white)
  until(0, 2, (actor) => actor.left > 138)
}
// Water jumps the lava, climbs over the red lever and pushes it from the far side.
function stopRedFan({ state, go, leap, until }) {
  until(1, 1, (actor) => actor.top === 658 && actor.grounded)
  go(1, 940)
  leap(1, -1, [650, 770, 658], true)
  leap(1, -1, [446, 614, 606], true)
  until(1, 1, (actor) => actor.left < 350)
  until(1, 2, () => state.latches & red)
}
function waterHome({ go, leap, until }) {
  until(1, 1, (actor) => actor.left < 110)
  leap(1, -1, [16, 64, 572], true)
  leap(1, 1, [114, 180, 514], true)
  until(1, 2, (actor) => actor.left > 320)
  leap(1, 1, [368, 432, 442], true)
  go(1, 476)
}
function fireHome({ state, go, leap, until }) {
  until(0, 2, (actor) => !actor.grounded)
  until(0, 1, (actor) => actor.top >= 572 && actor.grounded)
  until(0, 2, (actor) => actor.left > 420)
  leap(0, 1, [446, 614, 606], true)
  go(0, 1122)
  assert.ok(state.players[0].ready)
}

test('design 19 can be finished with every gem', () => {
  const level = design(19)
  assert.deepEqual(validate(level), [])
  const game = player(level)
  const { state, leap, until, finish } = game
  // Fire stays on the upper stone and in the own pool.
  leap(0, 1, [190, 306, 92], true)
  leap(0, 1, [331, 397, 172], true)
  until(0, 2, (actor) => actor.left > 610)
  leap(0, 1, [738, 860, 172], true)
  stopYellowFan(game)
  until(0, 2, (actor) => actor.top >= 252 && actor.grounded)
  openHatch(game)
  openFireGate(game)
  stopRedFan(game)
  waterHome(game)
  fireHome(game)
  assert.equal(state.latches, yellow | red | blue | white)
  finish()
})

const still = { horizontal: 0, velocity: 0, grounded: true }
// One player starts anywhere, with levers, gate, hatch and fans already in the wanted position.
function stage(level, role, [left, top], latches = 0) {
  const state = begin(level)
  state.latches = state.active = latches
  for (const [index, gate] of level.gates.entries()) state.gates[index] = (latches >> gate.channel) & 1
  for (const [index, fan] of level.fans.entries())
    state.fans[index].power = 1 - ((latches >> fan.channel) & 1)
  for (const [index, pad] of level.pads.entries())
    if (latches & (1 << pad.channel)) state.levers[index] = state.switches[index] = -pad.rest
  if (latches & blue) state.platforms[0].offset = level.platforms[0].travel
  Object.assign(state.players[role], still, { left, top })
  return state
}
const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
// Run, take off at a point and steer on for some ticks. Tells where the feet come down.
function jump(level, role, latches, start, direction, takeoff, hold) {
  const state = stage(level, role, start, latches)
  const actor = state.players[role]
  const steer = direction > 0 ? 2 : 1
  let since = 0
  for (let time = 0; time < 500; time++) {
    if (since || (actor.grounded && (actor.left - takeoff) * direction >= 0)) since++
    press(level, state, role, (since <= hold ? steer : 0) | (since && since < 10 ? 4 : 0))
    if (state.dead >= 0) return null
    if (since > 4 && actor.grounded) return actor
  }
  return null
}

test('every jump that design 19 asks for forgives an early or a late take-off', () => {
  const level = design(19)
  // Player, start, direction, first and last take-off, landing from, to and lowest feet, ticks of steering, levers.
  for (const [role, start, direction, [first, last], [left, right, lowest], holds, latches = 0] of [
    // Over the top.
    [0, [40, 172], 1, [90, 142], [180, 310, 92], [40, 70]],
    [0, [215, 92], 1, [240, 300], [331, 600, 172], [60, 200]],
    [0, [600, 172], 1, [612, 640], [737, 868, 172], [70, 200]],
    [1, [345, 172], 1, [364, 392], [440, 565, 92], [40, 200]],
    [1, [470, 92], 1, [504, 558], [595, 742, 172], [40, 200]],
    [1, [644, 172], 1, [700, 728], [867, 932, 172], [70, 200]],
    [1, [870, 172], 1, [890, 910], [970, 1104, 92], [40, 200]],
    // To the yellow lever.
    [1, [905, 518], 1, [942, 988], [1008, 1160, 538], [40, 70]],
    // To the blue lever and back up from below.
    [0, [930, 298], -1, [854, 876], [540, 778, 298], [40, 200], yellow],
    [0, [640, 298], -1, [560, 598], [440, 558, 278], [40, 200], yellow],
    [0, [740, 442], 1, [762, 810], [824, 862, 370], [40, 200]],
    [1, [795, 442], 1, [797, 814], [824, 862, 370], [40, 200]],
    [0, [855, 370], -1, [828, 848], [600, 778, 298], [40, 200]],
    [1, [830, 370], 1, [830, 848], [850, 1026, 298], [40, 200]],
    [0, [1046, 252], -1, [1018, 1028], [840, 932, 172], [40, 70]],
    // To the white lever and back.
    // Over the open hatch: a short hop reaches the wall, holding the key all the way reaches the stone.
    [0, [560, 420], -1, [484, 518], [368, 432, 442], [36, 44], blue],
    [0, [560, 420], -1, [464, 508], [228, 344, 432], [76, 200], blue],
    [0, [428, 442], -1, [382, 406], [228, 344, 432], [24, 40, 60], blue],
    [0, [470, 420], -1, [380, 402], [228, 344, 432], [40, 50]],
    [0, [338, 432], -1, [232, 324], [16, 172, 374], [84, 200]],
    [0, [120, 374], 1, [140, 168], [228, 344, 432], [40, 60]],
    [0, [232, 432], 1, [310, 340], [368, 480, 518], [40, 50], blue],
    [0, [120, 514], 1, [136, 172], [228, 344, 432], [40, 72]],
    // Along the lower floor and up to the house.
    [1, [1000, 658], -1, [886, 918], [600, 772, 658], [80, 200]],
    [1, [640, 658], 1, [732, 764], [878, 1008, 658], [80, 200]],
    [1, [720, 658], -1, [616, 680], [446, 614, 606], [40, 200]],
    [0, [420, 658], 1, [424, 446], [446, 614, 606], [40, 200]],
    [1, [160, 658], -1, [66, 118], [16, 64, 572], [40, 200], red],
    [0, [20, 572], 1, [30, 60], [114, 189, 514], [40]],
    [1, [250, 514], 1, [334, 366], [368, 480, 518], [40, 60], blue],
    // Water crosses the lava in the middle, both ways.
    [1, [500, 420], 1, [534, 576], [648, 736, 442], [52, 200]],
    [1, [662, 442], 1, [686, 720], [784, 862, 442], [48, 200]],
    [1, [850, 442], -1, [796, 830], [648, 736, 442], [44, 48]],
    [1, [720, 442], -1, [662, 704], [470, 580, 420], [60, 200]],
  ])
    for (const hold of holds)
      for (let takeoff = first; takeoff <= last; takeoff += 2) {
        const landed = jump(level, role, latches, start, direction, takeoff, hold)
        const spot = landed && landed.left.toFixed(0) + ',' + landed.top.toFixed(0)
        assert.ok(
          landed && landed.left >= left && landed.left <= right && landed.top <= lowest + 0.01,
          'from ' + takeoff + ',' + start[1] + ' for ' + hold + ' to ' + spot,
        )
      }
})

test('the yellow fan of design 19 keeps everybody away from the blue lever until it stops', () => {
  const level = design(19)
  const patterns = [[1], [5], [4, 1], [1, 5], [1, 1, 5, 1], [2, 5, 1], [5, 0, 1], [1, 0]]
  for (const role of [0, 1])
    for (const [left, top] of [
      [570, 298],
      [600, 298],
      [660, 298],
      [760, 298],
      [870, 298],
    ])
      for (const pattern of patterns)
        for (const beat of [5, 13, 29, 47]) {
          const state = stage(level, role, [left, top])
          for (let time = 0; time < 900; time++) {
            press(level, state, role, pattern[Math.floor(time / beat) % pattern.length])
            if (state.dead >= 0) break
            const { left: place, top: feet } = state.players[role]
            assert.ok(feet > 300 || place < 366 || place > 556, 'at the lever ' + place)
          }
          assert.equal(state.latches & (blue | yellow), 0)
        }
})

test('only Water gets to the yellow lever of design 19', () => {
  const level = design(19)
  // Whatever Fire does behind the tree, the pool in the shaft is as wide as the shaft.
  for (let left = 1104; left <= 1184; left += 8)
    for (const turn of [0, 20, 40, 60, 80, 100, 120])
      for (const keys of [0, 1, 2]) {
        const state = stage(level, 0, [left, 92])
        state.players[0].grounded = false
        for (let time = 0; time < 400 && state.dead < 0; time++)
          press(level, state, 0, time < turn ? 2 : keys)
        if (state.dead < 0)
          assert.ok(state.players[0].top <= 196, 'past the pool at ' + state.players[0].left)
      }
  // The way up from the lower floor is too high, for both.
  for (const role of [0, 1])
    for (let left = 924; left <= 1008; left += 4)
      for (const keys of [4, 5, 6]) {
        const state = stage(level, role, [left, 658])
        for (let time = 0; time < 300; time++) {
          press(level, state, role, time % 100 < 50 ? keys : keys & 3)
          assert.ok(state.players[role].top > 542, 'up at ' + state.players[role].left)
          if (state.dead >= 0) break
        }
      }
})

test('Water comes down beside the roof of design 19 when she walks off the ledge, not on the lower floor', () => {
  const level = design(19)
  for (const keys of [0, 1])
    for (let delay = 0; delay <= 20; delay++) {
      const state = stage(level, 1, [1040, 394])
      const [, water] = state.players
      let falling = 0
      for (let time = 0; time < 300; time++) {
        if (!water.grounded) falling++
        press(level, state, 1, falling <= delay ? 1 : keys)
        if (falling && water.grounded) break
      }
      assert.equal(water.top, 518, 'down to ' + water.left + ',' + water.top)
    }
})

test('Fire can step off the white ledge of design 19 without falling into the water', () => {
  const level = design(19)
  for (let delay = 0; delay <= 60; delay += 2) {
    const state = stage(level, 0, [120, 374], white)
    const [fire] = state.players
    let falling = 0
    for (let time = 0; time < 300; time++) {
      if (!fire.grounded) falling++
      press(level, state, 0, !falling ? 2 : falling <= delay ? 0 : 1)
      if (falling && fire.grounded) break
    }
    assert.ok(state.dead < 0 && fire.top === 514, 'fell to ' + fire.left + ',' + fire.top)
  }
})

test('whoever drops down too early in design 19 finds the way back up', () => {
  const level = design(19)
  for (const role of [0, 1]) {
    const game = player(level)
    const { state, go, leap, until } = game
    const actor = state.players[role]
    // Nothing has been opened yet and the player stands in front of the closed gate.
    Object.assign(actor, still, { left: 960, top: 658 })
    if (role) {
      go(role, 940)
      leap(role, -1, [650, 770, 658], true)
    }
    leap(role, -1, [446, 614, 606], true)
    until(role, 1, (body) => body.left < 350)
    until(role, 2, () => state.latches & red)
    until(role, 1, (body) => body.left < 110)
    leap(role, -1, [16, 64, 572], true)
    leap(role, 1, [114, 182, 514], true)
    go(role, 150)
    leap(role, 1, [228, 344, 432], true)
    leap(role, 1, [370, 480, 420], true)
    until(role, 2, (body) => body.left > 500)
    if (role) {
      leap(role, 1, [648, 736, 442], true)
      leap(role, 1, [789, 824, 442], true)
    } else until(role, 2, (body) => body.left > 770)
    leap(role, 1, [824, 862, 370])
    leap(role, 1, [850, 1020, 298])
    until(role, 2, (body) => body.left > 1005)
    leap(role, 1, [1014, 1058, 252])
    until(role, 2, (body) => body.left > 1042)
    leap(role, -1, [872, 932, 172], true)
    // Back on the top floor, with only the red fan at rest.
    assert.equal(state.latches, red)
  }
})

test('nobody is locked in below the open hatch of design 19', () => {
  const level = design(19)
  for (const role of [0, 1]) {
    const game = player(level)
    const { state, leap, until } = game
    state.latches = blue
    state.levers[0] = state.switches[0] = -level.pads[0].rest
    state.platforms[0].offset = level.platforms[0].travel
    Object.assign(state.players[role], still, { left: 444, top: 420, grounded: false })
    until(role, 0, (actor) => actor.top === 518)
    leap(role, -1, [368, 432, 442])
  }
})

test('the hatch of design 19 carries, holds and never crushes', () => {
  // On top, in the opening and below, while the hatch opens or comes back.
  for (const [left, top] of [
    [390, 420],
    [440, 420],
    [474, 420],
    [400, 442],
    [426, 480],
    [450, 442],
    [462, 470],
    [440, 518],
    [500, 518],
  ])
    for (const opening of [true, false])
      for (const delay of [0, 12, 24, 36])
        for (const beat of [11, 37]) {
          if (opening && top > 420 && top < 518) continue
          const game = player(design(19))
          const { state } = game
          state.latches = blue
          state.platforms[0].offset = opening ? 0 : 88
          Object.assign(state.players[1], still, { left, top, grounded: top === 420 || top === 518 })
          // The player checks at every tick that nobody is inside the stone.
          for (let time = 0; time < 260; time++) {
            if (!opening && time === delay) state.latches = 0
            game.press(1, [5, 2, 6, 1, 0][Math.floor(time / beat) % 5])
          }
        }
})

test('every lever of design 19 can be put right after pushing too far', () => {
  const level = design(19)
  for (const [role, start, direction, channel, away, latches] of [
    [0, [530, 278], -1, blue, 530, yellow],
    [0, [150, 374], -1, white, 138, 0],
    [1, [1165, 538], -1, yellow, 1160, 0],
    [1, [340, 658], 1, red, 350, 0],
  ])
    for (let extra = 0; extra <= 120; extra += 10) {
      const state = stage(level, role, start, latches)
      const actor = state.players[role]
      const [push, back] = direction > 0 ? [2, 1] : [1, 2]
      const hold = (keys, done, patience = 400) => {
        for (let time = 0; time < patience && !done(); time++) press(level, state, role, keys)
        assert.ok(done() || patience < 400, 'stuck at ' + actor.left + ',' + actor.top)
      }
      const isBack = () => (away - actor.left) * direction > 0
      hold(push, () => state.latches & channel)
      hold(push, () => false, Math.min(extra, channel === yellow ? 30 : 120))
      hold(back, isBack)
      // Whoever ran past the lever has thrown it back on the way and pushes it once more.
      if (state.latches & channel) continue
      hold(push, () => state.latches & channel)
      hold(back, isBack)
      assert.ok(state.latches & channel)
    }
})
