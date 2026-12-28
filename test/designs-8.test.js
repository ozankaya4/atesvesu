// The eighth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const place = (body, left, top) =>
  Object.assign(body, { left, top, horizontal: 0, velocity: 0, grounded: true })
const [red, blue] = [1 << 3, 1 << 4]
// Fire and its crate have come down, Water's crate hangs beside the ledge with the buttons.
function lowered(level) {
  const state = begin(level)
  const [shaft] = level.pulleys
  const deck = shaft.top + shaft.offset + shaft.travel
  state.pulleys[0].travel = -shaft.travel
  place(state.crates[0], 309.5, shaft.top - shaft.travel)
  place(state.crates[1], 690, deck)
  place(state.players[0], 730, deck)
  place(state.players[1], 245, 264)
  return state
}

test('design 8 can be finished with every gem', () => {
  const level = design(8)
  assert.deepEqual(validate(level), [])
  const { state, tick, go, wait, leap, until, finish } = player(level)
  const [fire, water] = state.players
  const [waterCrate, fireCrate, step] = state.crates
  // Each wades through the pool the other cannot cross and drops off the end of the slab.
  until(1, 1, () => water.top > 200 && water.grounded)
  until(1, 2, () => water.left > 230 && water.grounded)
  go(1, 245)
  leap(1, 1, [365, 440, 300, 17])
  go(1, 454)
  tick([0, 4])
  wait(200)
  assert.equal(state.gates[0], 1)
  until(0, 2, () => fire.top > 200 && fire.grounded)
  until(0, 1, () => fire.top > 400 && fire.grounded)
  // Water holds the white gate open while Fire climbs behind its crate, pushes it down and comes back.
  go(0, 1165, [1002])
  leap(0, -1, [1060, 1131, 311, 22], true)
  until(0, 1, () => fireCrate.top > 330)
  wait(80)
  until(0, 2, () => fire.top > 405 && fire.grounded)
  until(0, 1, () => fire.left < 985)
  until(1, 1, () => water.left < 410)
  leap(1, -1, [230, 268, 264, 1], true)
  // The crate alone only balances the other one. Fire on top of that sinks the basket.
  until(0, 1, () => fireCrate.left < 712)
  assert.equal(state.pulleys[0].travel, 65)
  leap(0, -1, [660, 738, 377], true)
  wait(150)
  assert.equal(state.pulleys[0].travel, -65)
  assert.equal(waterCrate.top, 300)
  // Water pushes its crate over the white button into the pit with the red one.
  until(1, 2, () => state.active & red)
  assert.equal(waterCrate.top, 349)
  wait(40)
  leap(1, -1, [400, 535, 300, 17], true)
  until(1, 1, () => water.left < 330)
  wait(20)
  // Fire empties its basket, so that Water rides down in the other one and hops over the low wall.
  assert.equal(state.pulleys[0].travel, -65)
  go(0, 775)
  until(0, 1, () => fireCrate.left < 649)
  until(0, 0, () => fire.grounded)
  until(0, 1, () => fire.top > 660)
  wait(60)
  assert.equal(water.top, 430)
  until(1, 2, () => water.left > 340)
  leap(1, 1, [380, 520, 407, 262], true)
  until(1, 2, () => water.top > 660)
  // The red gate stands open. Water wades to the lever and comes back.
  leap(1, 1, [546, 619, 634, 13], true)
  leap(1, 1, [619, 1000, 564, 37], true)
  until(1, 2, () => water.left > 1175)
  until(1, 1, () => water.left < 1085)
  until(1, 2, () => state.latches & blue)
  until(1, 1, () => water.left < 1085)
  assert.equal(state.latches, blue)
  // The third crate is the step up to the doors.
  until(0, 1, () => step.left < 160)
  leap(0, -1, [130, 184, 623], true)
  leap(0, -1, [60, 134, 540, 14], true)
  go(0, 50)
  leap(1, -1, [1036, 1066, 553])
  until(1, 1, () => water.top > 660 && water.left < 230)
  leap(1, -1, [130, 192, 623], true)
  leap(1, -1, [60, 134, 540, 14], true)
  go(1, 80)
  leap(1, 1, [132, 215, 467], true)
  go(1, 182)
  finish()
})

// Try every moment to press jump while one direction is held. Counts how often the goal is reached.
function jumps(level, start, role, direction, goal, moments = 110) {
  let reached = 0
  for (let press = 0; press < moments; press++) {
    const state = structuredClone(start)
    for (let time = 0; time < 330 && state.dead < 0; time++) {
      const keys = direction | (time >= press && time < press + 8 ? 4 : 0)
      advance(level, state, role ? [0, keys] : [keys, 0])
      if (goal(state)) {
        reached++
        break
      }
    }
  }
  return reached
}

test('nobody jumps over the pool of the other in design 8', () => {
  const level = design(8)
  // The two pools of the slab, the lava below it and the water on the way to the lever.
  for (const [role, left, top, direction, beyond] of [
    [0, 540, 115, 1, 233],
    [1, 700, 115, 2, 1026],
    [1, 880, 241, 2, 1135],
    [0, 752, 553, 2, 998],
  ]) {
    const state = begin(level)
    state.gates[1] = 1
    place(state.players[role], left, top)
    const crossed = (now) =>
      now.players[role].grounded && (now.players[role].left - beyond) * (direction === 1 ? -1 : 1) > 0
    assert.equal(jumps(level, state, role, direction, crossed), 0, role + ' over ' + beyond)
  }
})

test('the ledge with the crate of design 8 can only be climbed from behind the gate', () => {
  const level = design(8)
  const state = begin(level)
  const up = (now) => now.players[0].grounded && now.players[0].top < 334
  place(state.players[0], 860, 423)
  assert.equal(jumps(level, state, 0, 2, up), 0)
  place(state.players[0], 1165, 413)
  assert.ok(jumps(level, state, 0, 1, up, 60) >= 15)
})

test('Fire has time to let go of its crate on the sinking basket of design 8', () => {
  const level = design(8)
  for (const patience of [0, 20, 40, 60, 75]) {
    const state = begin(level)
    const [fire] = state.players
    const crate = state.crates[1]
    place(state.players[1], 245, 264)
    place(crate, 800, 423)
    place(fire, 840, 423)
    let aboard = 0
    for (let time = 0; time < 700; time++) {
      if (state.pulleys[0].loads[1] === 2) aboard++
      advance(level, state, [aboard > patience ? 0 : 1, 0])
    }
    assert.equal(crate.top, 553, 'let go after ' + patience)
    assert.equal(state.crates[0].top, 300)
    assert.equal(state.pulleys[0].loads[1], 2)
  }
})

test('Water needs one push for its crate in design 8 while Fire weighs the other basket down', () => {
  const level = design(8)
  for (let left = 284; left <= 334; left += 5) {
    const state = lowered(level)
    const [crate] = state.crates
    crate.left = left
    // From the shelf she drops behind it. With less room she first lands on top and leans over.
    place(state.players[1], 245, 264)
    if (left < 296) crate.left = 296
    for (let time = 0; time < 700; time++) advance(level, state, [0, 2])
    assert.equal(crate.top, 349, 'crate from ' + left)
    assert.ok(state.active & red)
  }
})

test('the red button of design 8 holds a crate wherever it lies in the pit', () => {
  const level = design(8)
  for (const left of [562, 570, 579, 588, 596]) {
    const state = lowered(level)
    place(state.crates[0], left, 349)
    for (let time = 0; time < 120; time++) advance(level, state, [0, 0])
    assert.ok(state.active & red, 'crate at ' + left)
    assert.equal(state.gates[1], 1)
  }
})

test('the last crate of design 8 is needed as a step and never jams', () => {
  const level = design(8)
  const state = begin(level)
  state.latches = blue
  state.gates[2] = 1
  const [fire, water] = state.players
  const step = state.crates[2]
  place(water, 60, 527)
  place(fire, 280, 669)
  const home = (now) => now.players[0].grounded && now.players[0].top < 560
  assert.equal(jumps(level, state, 0, 1, home), 0)
  // Pushed against the stairs, it is still within reach from the first stair.
  place(fire, 440, 669)
  for (let time = 0; time < 250; time++) advance(level, state, [2, 0])
  assert.equal(step.left, 571)
  place(fire, 610, 645)
  for (let time = 0; time < 700; time++) advance(level, state, [1, 0])
  assert.equal(step.left, 157)
  place(fire, 280, 669)
  assert.ok(jumps(level, state, 0, 1, (now) => now.players[0].grounded && now.players[0].top < 624) >= 15)
  place(fire, 170, 623)
  assert.ok(jumps(level, state, 0, 1, home, 30) >= 10)
})

test('two crates that touch in design 8 can still be pushed on to the doors', () => {
  const level = design(8)
  // Fire's crate beside the stairs with the last one against it, and both in front of the blue gate.
  for (const [near, far] of [
    [525, 571],
    [382, 428],
  ]) {
    const state = begin(level)
    state.latches = blue
    state.gates[2] = 1
    const [fire] = state.players
    const [, other, step] = state.crates
    place(step, near, 669)
    place(other, far, 669)
    place(fire, far === 571 ? 612 : 470, far === 571 ? 645 : 669)
    place(state.players[1], 60, 527)
    for (let time = 0; time < 900; time++) advance(level, state, [1, 0])
    assert.ok(Math.abs(step.left - 157) < 0.01, 'step at ' + step.left)
    const home = (now) => now.players[0].grounded && now.players[0].top < 560
    place(fire, 170, 623)
    assert.ok(jumps(level, state, 0, 1, home, 30) >= 10)
  }
})

test('the first crate of Fire in design 8 lands beside the stairs, not in them', () => {
  const level = design(8)
  for (let hold = 60; hold <= 200; hold += 4) {
    const state = lowered(level)
    const [fire] = state.players
    const crate = state.crates[1]
    for (let time = 0; time < 420; time++) advance(level, state, [time < hold ? 1 : 0, 0])
    if (crate.top < 660) continue
    for (const floor of level.floors)
      if (crate.top > floor.top + 1 && crate.top - 46 < floor.top + floor.depth - 1)
        assert.ok(
          crate.left + 23 <= floor.left + 0.5 || crate.left - 23 >= floor.left + floor.width - 0.5,
          'held ' +
            hold +
            ': crate at ' +
            crate.left +
            ' in the stone at ' +
            floor.left +
            ', Fire ' +
            fire.left,
        )
  }
})

test('Water stands on the low wall of design 8 or beside it, never in it', () => {
  const level = design(8)
  for (let walk = 40; walk <= 80; walk += 3)
    for (let pause = 0; pause <= 90; pause += 3) {
      const state = begin(level)
      state.pulleys[0].travel = -65
      place(state.crates[0], 579, 349)
      place(state.crates[1], 571, 669)
      place(state.players[0], 460, 669)
      place(state.players[1], 245, 264)
      const [, water] = state.players
      for (let time = 0; time < 330; time++) {
        advance(level, state, [0, time < walk || time >= walk + pause ? 2 : 0])
        // Her toes may brush the edge while the basket sinks past it. The engine then eases her back.
        const inside = water.top > 407.01 && water.left > 360 && water.left < 391
        assert.ok(!inside, walk + ' and ' + pause + ': ' + water.left + ',' + water.top)
      }
    }
})
