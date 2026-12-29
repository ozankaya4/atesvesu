// The twentieth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const purple = 1 << 1
const green = 1 << 2
const white = 1 << 5

// Fire crosses both pools and throws the lever on the rock.
function throwLever({ state, leap, until }) {
  leap(0, -1, [90, 228, 166, 60], true)
  until(0, 1, (actor) => actor.top === 280)
  until(0, 2, (actor) => actor.left > 70)
  leap(0, 1, [209, 290, 280], true)
  leap(0, 1, [387, 480, 330, 30], true)
  until(0, 2, () => state.latches & green)
}
// From the start of Water up along the right wall and over the sunken gate to the ball.
function pushBall({ state, leap, until }) {
  until(1, 2, (actor) => actor.left > 925)
  leap(1, 1, [1034, 1100, 270, 26], true)
  until(1, 2, (actor) => actor.left > 1072)
  leap(1, 1, [1098, 1190, 190, 20], true)
  until(1, 2, (actor) => actor.left > 1150)
  leap(1, -1, [1000, 1140, 118, 26])
  until(1, 1, () => state.balls[0].left < 713)
}
// Back over the right wall, down over the stones to the gem, and on to the sill of the lower gate.
function fetchGem({ state, leap, until }) {
  until(1, 2, (actor) => actor.left > 920)
  leap(1, 1, [940, 1000, 108], true)
  until(1, 2, (actor) => actor.left > 1110)
  until(1, 1, (actor) => actor.top >= 300 && actor.grounded)
  until(1, 2, (actor) => actor.left > 1110)
  until(1, 2, (actor) => !actor.grounded)
  until(1, 0, (actor) => actor.grounded)
  leap(1, -1, [1052, 1110, 552, 3], true)
  leap(1, -1, [992, 1048, 506, 3], true)
  leap(1, -1, [900, 952, 478], true)
  until(1, 1, () => state.found)
  until(1, 2, (actor) => !actor.grounded)
  until(1, 1, (actor) => actor.grounded)
}
// Through the lower gate, over the small lava and up to the edge of the shaft.
function reachShaft({ leap, until }) {
  until(1, 1, (actor) => actor.left < 890)
  leap(1, -1, [690, 758, 648, 20], true)
  until(1, 1, (actor) => actor.left < 690)
  leap(1, -1, [618, 662, 600], true)
  leap(1, -1, [588, 632, 524], true)
}
// Fire pushes the crate off the pan in short steps.
function dropCrate({ state, press, wait }) {
  for (let step = 0; step < 60 && state.crates[0].top < 430; step++) {
    for (let time = 0; time < 6; time++) press(0, 1)
    wait(12)
  }
  wait(120)
}

test('design 20 can be finished with every gem', () => {
  const level = design(20)
  assert.deepEqual(validate(level), [])
  const game = player(level)
  const { state, go, leap, until, wait } = game
  const [scales] = state.pulleys
  throwLever(game)
  pushBall(game)
  fetchGem(game)
  // The ball has fallen down its shaft and lies on the right pan, with the crate as the counterweight.
  const [ball] = state.balls
  assert.ok(ball.top > 520 && ball.left > 480 && ball.left < 590, 'ball at ' + ball.left + ',' + ball.top)
  reachShaft(game)
  // Fire on the crate makes up for Water on the other pan.
  until(0, 1, (actor) => actor.top > 330)
  until(1, 1, () => ball.left < 480)
  until(1, 1, (actor) => actor.left < 478)
  assert.ok(scales.travel > 58)
  wait(130)
  assert.ok(state.active & white)
  // By way of the rock he gets behind the crate.
  leap(0, 1, [380, 480, 316, 26], true)
  until(0, 1, (actor) => actor.top > 330)
  until(0, 2, (actor) => actor.top > 400 && actor.grounded)
  leap(0, -1, [370, 402, 422, 8], true)
  dropCrate(game)
  assert.ok(state.active & purple)
  // Water climbs through the open hatch.
  until(1, 2, (actor) => actor.left > 471)
  leap(1, -1, [396, 424, 478, 34], true)
  leap(1, -1, [330, 402, 422, 40], true)
  for (const role of [0, 1]) {
    leap(role, -1, [100, 150, 462, 12], true)
    until(role, 1, (actor) => actor.top === 672)
  }
  go(1, 192)
  go(0, 74)
  game.finish()
})

const still = { horizontal: 0, velocity: 0, grounded: true }
// Players stand anywhere, with the crate on its button if asked.
function stage(level, spots, { latches = 0, open = false, balls = true } = {}) {
  const state = begin(level)
  const place = () => {
    for (const [role, [left, top]] of Object.entries(spots))
      Object.assign(state.players[role], still, { left, top })
  }
  state.latches = latches
  for (const [index, gate] of level.gates.entries()) state.gates[index] = (latches >> gate.channel) & 1
  if (latches & green) state.levers[0] = state.switches[0] = 1
  if (!balls) state.balls = []
  if (open) Object.assign(state.crates[0], { left: 298, top: 546 })
  for (let time = 0; time < (open ? 150 : 0); time++) {
    place()
    // The scales stand still meanwhile.
    Object.assign(state.pulleys[0], { travel: 62, velocity: 0 })
    advance(level, state, [0, 0])
  }
  place()
  return state
}
const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
const fireOnRock = [430, 306]
const waterAtStart = [834, 358]

test('the left pan of design 20 never rises through a rider under the corner of the rock', () => {
  const level = design(20)
  for (const role of [0, 1])
    for (let left = 306; left <= 404; left += 2)
      for (const leap of [false, true]) {
        const state = stage(level, { [role]: [left, 422], [1 - role]: [545, 524] }, { latches: green })
        Object.assign(state.crates[0], { left: 298, top: 546 })
        Object.assign(state.balls[0], { left: 520, top: 524 })
        const rider = state.players[role]
        for (let time = 0; time < 300 && state.dead < 0; time++) {
          press(level, state, role, leap && time === 40 ? 4 : 0)
          const pan = 360 + state.pulleys[0].travel
          const beside = rider.left <= 294 || rider.left >= 414
          assert.ok(beside || rider.top <= pan + 1 || rider.top - 45 >= pan + 21, 'from ' + left)
        }
        // Whoever stands at the edge slides out from under the corner and rides on.
        if (left < 390) assert.equal(rider.top, 298, 'from ' + left)
      }
})

test('the lower gate of design 20 goes down into its slope, and comes up again past whoever stands there', () => {
  const level = design(20)
  const index = level.gates.findIndex((gate) => gate.left > 900 && gate.left < 940)
  for (const role of [0, 1]) {
    const other = role ? fireOnRock : waterAtStart
    // Open, it leaves nothing that stops a walker in either direction.
    for (const [start, keys, reached] of [
      [[955, 574], 1, (left) => left < 860],
      [[890, 606], 2, (left) => left > 940],
    ]) {
      const state = stage(level, { [role]: start, [1 - role]: other }, { latches: green })
      let done = false
      for (let time = 0; time < 200 && !done; time++) {
        press(level, state, role, keys)
        done = reached(state.players[role].left)
      }
      assert.ok(done, 'stuck at ' + state.players[role].left)
    }
    for (let left = 898; left <= 946; left += 3) {
      const height = left < 938 ? 645 - ((left - 844) * 76) / 94 : 572
      const state = stage(level, { [role]: [left, height], [1 - role]: other }, { latches: green })
      state.players[role].grounded = false
      for (let time = 0; time < 6; time++) advance(level, state, [0, 0])
      state.latches = 0
      for (let time = 0; time < 120 && state.gates[index]; time++) advance(level, state, [0, 0])
      assert.equal(state.gates[index], 0, 'held open from ' + left)
    }
  }
})

test('nothing stands under the pans of design 20: without its counterweight the right one sinks to the ground', () => {
  const level = design(20)
  const state = stage(level, { 0: fireOnRock, 1: [537, 524] }, { latches: green })
  state.crates[0].left = 298
  state.crates[0].top = 546
  for (let time = 0; time < 600; time++) advance(level, state, [0, 0])
  assert.equal(state.pulleys[0].travel, -62)
  assert.equal(state.players[1].top, 648)
  // Nobody jumps out of there.
  for (let time = 0; time < 400; time++)
    press(level, state, 1, (time % 80 < 40 ? 1 : 2) | (time % 60 < 6 ? 4 : 0))
  assert.ok(state.players[1].top > 540, 'Water at ' + state.players[1].top)
})

test('the crate of design 20 falls on the button below when it is pushed with care, and past it in a rush', () => {
  const level = design(20)
  const push = (on, off) => {
    const state = stage(level, { 0: [383, 422] }, { latches: green })
    for (let time = 0; time < 1500; time++)
      press(level, state, 0, state.crates[0].top < 430 && time % (on + off) < on ? 1 : 0)
    return state
  }
  for (const on of [4, 6, 8, 10, 14, 20])
    for (const off of [4, 8]) {
      const state = push(on, off)
      assert.ok(state.active & purple, on + ' on, ' + off + ' off: ' + state.crates[0].left)
    }
  assert.ok(!(push(1, 0).active & purple))
})

test('the closed hatch of design 20 keeps everyone below, and the open one lets them up', () => {
  const level = design(20)
  for (const open of [false, true])
    for (const role of [0, 1]) {
      let passed = false
      for (let beat = 24; beat < 80; beat += 8)
        for (const start of [490, 420]) {
          const spots = {
            [role]: start === 490 ? [490, 524] : [420, 574],
            [1 - role]: role ? fireOnRock : waterAtStart,
          }
          const state = stage(level, spots, { open, balls: false })
          for (let time = 0; time < 500 && state.dead < 0; time++) {
            press(level, state, role, (time % 160 < 80 ? 2 : 1) | (time % beat < 6 ? 4 : 0))
            const { top, grounded } = state.players[role]
            passed ||= grounded && top <= 456
          }
        }
      assert.equal(passed, open, 'role ' + role + (open ? ' stays below' : ' gets up'))
    }
})

// How many ticks in a row a jump may start in, with the direction held or let go in the air.
function chances(level, role, spot, direction, [from, to, lowest], options) {
  const walk = stage(level, { [role]: spot, [1 - role]: role ? fireOnRock : waterAtStart }, options)
  if (!options?.open) walk.balls = []
  const steer = direction > 0 ? 2 : 1
  let good = 0
  // Every second tick is tried.
  for (let time = 0; time < 100 && walk.dead < 0; time += 2) {
    const lands = [200, 60, 40, 25].some((hold) => {
      if (!walk.players[role].grounded) return false
      const state = structuredClone(walk)
      for (let tick = 0; tick < 200 && state.dead < 0; tick++) {
        press(level, state, role, (tick < hold ? steer : 0) | (tick < 6 ? 4 : 0))
        const actor = state.players[role]
        if (tick > 8 && actor.grounded)
          return actor.left > from && actor.left < to && actor.top <= lowest + 0.01
      }
      return false
    })
    if (lands) good += 2
    press(level, walk, role, steer)
    press(level, walk, role, steer)
  }
  return good
}

test('every jump that design 20 asks for leaves room for the thumb', () => {
  const level = design(20)
  const asked = [
    // Fire over both pools, onto the rock, and back up to it from the crate.
    [0, [440, 110], -1, [72, 232, 160]],
    [0, [40, 280], 1, [206, 296, 280]],
    [0, [230, 280], 1, [376, 520, 332]],
    [0, [345, 376], 1, [376, 520, 332]],
    // Off the hatch to the crate.
    [0, [470, 456], -1, [366, 402, 422]],
    // Water up to the ball and back over the gate.
    [1, [942, 305], 1, [1026, 1108, 286]],
    [1, [1066, 254], 1, [1096, 1190, 208]],
    [1, [1178, 184], -1, [1000, 1142, 134]],
    [1, [860, 182], 1, [928, 1106, 108], { latches: green }],
    // Down over the stones to the gem.
    [1, [1161, 478], -1, [1052, 1110, 552]],
    [1, [1098, 552], -1, [992, 1048, 506]],
    [1, [1040, 506], -1, [780, 952, 478]],
    // The small lava and the steps behind it.
    [1, [930, 574], -1, [680, 766, 660], { latches: green }],
    [1, [735, 646], -1, [608, 662, 600]],
    [1, [648, 600], -1, [578, 632, 524]],
  ]
  for (const role of [0, 1])
    asked.push(
      // From the hatch onto the pan and over the poison.
      [role, [418, 478], -1, [306, 402, 422], { open: true, balls: false }],
      [role, [395, 422], -1, [97, 154, 464], { latches: green | white, open: true, balls: false }],
    )
  const short = asked.map((jump) => [chances(level, ...jump), jump]).filter(([good]) => good < 12)
  assert.deepEqual(short, [])
})

test('the lever of design 20 can be thrown back and over again', () => {
  const { state, go } = player(design(20))
  Object.assign(state.players[0], still, { left: 415, top: 306 })
  for (const [turn, end] of [505, 415, 505].entries()) {
    go(0, end)
    assert.equal(state.active & green, turn % 2 ? 0 : green)
  }
})
