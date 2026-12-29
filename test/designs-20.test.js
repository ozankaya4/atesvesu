// The twentieth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { basketTop, gateEdges, platformDepth } from '../public/machines.js'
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
// Back over the sunken gate. Then Fire turns the lever back, since the raised lower gate bars the way to the gem.
// Down over the stones to the gem, and on to the sill of the lower gate, which Fire raises again.
function fetchGem({ state, go, leap, until }) {
  until(1, 2, (actor) => actor.left > 920)
  leap(1, 1, [940, 1000, 108], true)
  until(1, 2, (actor) => actor.left > 1110)
  go(0, 505)
  assert.ok(state.latches & green)
  go(0, 415)
  assert.ok(!(state.latches & green))
  until(1, 1, (actor) => actor.top >= 300 && actor.grounded)
  until(1, 2, (actor) => actor.left > 1110)
  until(1, 2, (actor) => !actor.grounded)
  until(1, 0, (actor) => actor.grounded)
  leap(1, -1, [1052, 1110, 548, 3], true)
  leap(1, -1, [992, 1048, 500, 3], true)
  leap(1, -1, [900, 952, 478], true)
  until(1, 1, () => state.found)
  until(1, 2, (actor) => !actor.grounded)
  until(1, 1, (actor) => actor.grounded)
  until(0, 2, () => state.latches & green)
}
// Through the lower gate, over the small lava and up to the edge of the shaft.
function reachShaft({ leap, until }) {
  until(1, 1, (actor) => actor.left < 890)
  leap(1, -1, [690, 758, 648, 20], true)
  until(1, 1, (actor) => actor.left < 690)
  leap(1, -1, [618, 662, 598], true)
  leap(1, -1, [588, 632, 526], true)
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
  if (open) Object.assign(state.crates[0], { left: 296, top: 548 })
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
    for (let left = 296; left <= 394; left += 2)
      for (const leap of [false, true]) {
        const state = stage(level, { [role]: [left, 422], [1 - role]: [545, 526] }, { latches: green })
        Object.assign(state.crates[0], { left: 296, top: 548 })
        Object.assign(state.balls[0], { left: 520, top: 526 })
        const rider = state.players[role]
        for (let time = 0; time < 300 && state.dead < 0; time++) {
          press(level, state, role, leap && time === 40 ? 4 : 0)
          const pan = 360 + state.pulleys[0].travel
          const beside = rider.left <= 284 || rider.left >= 404
          assert.ok(beside || rider.top <= pan + 1 || rider.top - 45 >= pan + 21, 'from ' + left)
        }
        // The block below the other pan ends the ride.
        assert.equal(rider.top, 372, 'from ' + left)
      }
})

test('the lower gate of design 20 opens upwards, and comes down again past whoever stands there', () => {
  const level = design(20)
  const index = level.gates.findIndex((gate) => gate.left > 900 && gate.left < 940)
  for (const role of [0, 1]) {
    const other = role ? fireOnRock : waterAtStart
    // Open, it leaves nothing that stops a walker in either direction.
    for (const [start, keys, reached] of [
      [[955, 572], 1, (left) => left < 860],
      [[890, 600], 2, (left) => left > 940],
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
      const height = left < 938 ? 645 - ((left - 844) * 76) / 94 : 570
      const state = stage(level, { [role]: [left, height], [1 - role]: other }, { latches: green })
      state.players[role].grounded = false
      for (let time = 0; time < 6; time++) advance(level, state, [0, 0])
      state.latches = 0
      for (let time = 0; time < 120 && state.gates[index]; time++) advance(level, state, [0, 0])
      assert.equal(state.gates[index], 0, 'held open from ' + left)
    }
  }
})

test('the raised lower gate of design 20 bars the way to the white gem until the lever is turned back', () => {
  const level = design(20)
  const [gem] = level.gems
  const index = level.gates.findIndex((gate) => gate.rises)
  assert.equal(gem.role, 2)
  // Up to the stone above there is no gap left, and the doorway below is free.
  const [upper, lower] = gateEdges(level.gates[index], 1)
  assert.ok(upper < 396 && lower === 478)
  for (const role of [0, 1])
    for (const latches of [green, 0]) {
      let reached = false
      for (let beat = 24; beat < 80 && !reached; beat += 8) {
        const spots = { [role]: [1016, 500], [1 - role]: role ? fireOnRock : waterAtStart }
        const state = stage(level, spots, { latches })
        for (let time = 0; time < 300 && state.dead < 0; time++) {
          press(level, state, role, 1 | (time % beat < 6 ? 4 : 0))
          reached ||= state.players[role].left < 900 && state.players[role].top < 480
        }
      }
      assert.equal(reached, !latches, 'role ' + role + (latches ? ' gets past' : ' is held up'))
    }
  // It lifts nobody who stands on it, and whoever is shut in with the gem gets out once it is down.
  for (let left = 896; left <= 944; left += 4)
    for (const role of [0, 1]) {
      const spots = { [role]: [left, 478], [1 - role]: role ? fireOnRock : waterAtStart }
      const state = stage(level, spots)
      state.latches = green
      for (let time = 0; time < 150; time++) advance(level, state, [0, 0])
      if (!role && state.dead === 0) continue
      assert.equal(state.gates[index], 1, 'held down from ' + left)
      assert.ok(Math.abs(state.players[role].left - 920) > 27.9 && state.players[role].top > 470)
      // Fire does not survive in that pool anyway.
      if (!role && state.players[0].left < 904) continue
      state.latches = 0
      for (let time = 0; time < 200 && state.players[role].left < 940; time++) press(level, state, role, 2)
      assert.ok(state.players[role].left >= 940 && state.dead < 0, 'shut in from ' + left)
    }
})

test('the right pan of design 20 comes to rest on the block below it, and its rider gets out again', () => {
  const level = design(20)
  const state = stage(level, { 0: fireOnRock, 1: [537, 526] }, { latches: green, balls: false })
  Object.assign(state.crates[0], { left: 296, top: 548 })
  for (let time = 0; time < 600; time++) advance(level, state, [0, 0])
  assert.equal(state.players[1].top, 576)
  assert.equal(basketTop(level.pulleys[0], 1, state.pulleys[0].travel) + platformDepth, 598)
  let out = false
  for (let time = 0; time < 400 && !out; time++) {
    press(level, state, 1, 2 | (time % 60 < 6 ? 4 : 0))
    out = state.players[1].left > 595 && state.players[1].grounded
  }
  assert.ok(out, 'Water at ' + state.players[1].left + ',' + state.players[1].top)
})

test('the crate of design 20 opens the hatch however it is pushed: a fast one glances off the wedge', () => {
  const level = design(20)
  const [wedge] = level.ramps.filter((ramp) => ramp.top === 498 && ramp.end === 520)
  let glanced = 0
  for (const [on, off] of [
    [1, 0],
    [4, 4],
    [6, 8],
    [8, 4],
    [10, 8],
    [14, 4],
    [16, 3],
    [20, 8],
    [23, 2],
    [27, 5],
    [34, 3],
    [41, 1],
  ]) {
    const state = stage(level, { 0: [380, 422] }, { latches: green })
    let struck = false
    for (let time = 0, rest = 0; time < 1500 && rest < 40; time++) {
      const [crate] = state.crates
      press(level, state, 0, crate.top < 430 && time % (on + off) < on ? 1 : 0)
      const corner = crate.left - 23
      const face = wedge.top + ((wedge.end - wedge.top) * (corner - wedge.left)) / wedge.width
      if (corner < wedge.left + wedge.width - 0.01 && crate.top - 46 < wedge.end) {
        assert.ok(corner > wedge.left && crate.top <= face + 0.02, 'crate inside the wedge')
        struck = true
      }
      rest = crate.top > 535 && crate.grounded ? rest + 1 : 0
    }
    glanced += Number(struck)
    assert.ok(state.active & purple, on + ' on, ' + off + ' off: ' + state.crates[0].left)
  }
  assert.ok(glanced >= 3, 'only ' + glanced + ' struck the wedge')
})

test('the closed hatch of design 20 keeps everyone below, and the open one lets them up', () => {
  const level = design(20)
  for (const open of [false, true])
    for (const role of [0, 1]) {
      let passed = false
      for (let beat = 24; beat < 80; beat += 8)
        for (const start of [490, 420]) {
          const spots = {
            [role]: start === 490 ? [490, 526] : [420, 572],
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
    [0, [440, 108], -1, [72, 232, 160]],
    [0, [40, 280], 1, [206, 296, 280]],
    [0, [230, 280], 1, [376, 520, 332]],
    [0, [344, 376], 1, [376, 520, 332]],
    // Off the hatch to the crate.
    [0, [470, 456], -1, [356, 394, 422]],
    // Water up to the ball and back over the gate.
    [1, [942, 306], 1, [1026, 1108, 286]],
    [1, [1066, 256], 1, [1096, 1190, 208]],
    [1, [1178, 182], -1, [1000, 1142, 134]],
    [1, [860, 180], 1, [928, 1106, 108], { latches: green }],
    // Down over the stones to the gem.
    [1, [1159, 476], -1, [1052, 1110, 552]],
    [1, [1094, 548], -1, [992, 1048, 506]],
    [1, [1030, 500], -1, [780, 952, 478]],
    // The small lava and the steps behind it.
    [1, [930, 572], -1, [680, 766, 660], { latches: green }],
    [1, [735, 648], -1, [608, 662, 600]],
    [1, [648, 598], -1, [578, 632, 526]],
  ]
  for (const role of [0, 1])
    asked.push(
      // From the hatch onto the pan and over the poison.
      [role, [418, 476], -1, [296, 394, 422], { open: true, balls: false }],
      [role, [385, 422], -1, [97, 146, 464], { latches: green | white, open: true, balls: false }],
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
