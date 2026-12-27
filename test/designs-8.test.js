// The eighth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const place = (body, left, top) =>
  Object.assign(body, { left, top, horizontal: 0, velocity: 0, grounded: true })
// Fire and its crate have come down, Water's crate hangs beside the ledge with the buttons.
function lowered(level) {
  const state = begin(level)
  const [shaft] = level.pulleys
  state.pulleys[0].travel = -shaft.travel
  place(state.crates[0], 300, shaft.top - shaft.travel)
  place(state.crates[1], 667, shaft.top + shaft.offset + shaft.travel)
  place(state.players[0], 710, shaft.top + shaft.offset + shaft.travel)
  place(state.players[1], 245, 265)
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
  until(1, 2, () => water.left > 235 && water.grounded)
  go(1, 245)
  leap(1, 1, [360, 440, 330, 17])
  go(1, 476)
  tick([0, 4])
  wait(140)
  assert.equal(state.active, 1)
  until(0, 2, () => fire.top > 200 && fire.grounded)
  until(0, 1, () => fire.top > 430 && fire.grounded)
  // Water holds the yellow gate open while Fire climbs behind its crate and pushes it down.
  go(0, 1165, [985])
  leap(0, -1, [1075, 1131, 320, 22])
  until(0, 1, () => fireCrate.top > 330)
  wait(80)
  until(0, 1, () => fire.top > 322)
  until(0, 2, () => fire.grounded)
  until(1, 1, () => water.left < 440)
  leap(1, -1, [230, 266, 265, 1], true)
  // The crate alone only balances the other one. Fire on top of that sinks the basket.
  until(0, 1, () => fireCrate.left < 706)
  leap(0, -1, [672, 740, 388], true)
  wait(200)
  assert.equal(state.pulleys[0].travel, -50)
  assert.equal(waterCrate.top, 304)
  until(1, 2, () => state.active & 4)
  assert.equal(waterCrate.top, 374)
  wait(60)
  // The crate keeps the floor open behind Water, who drops through and wades to the lever.
  leap(1, -1, [470, 532, 330, 17], true)
  until(1, 1, () => water.top > 560 && water.grounded)
  until(1, 2, () => water.top > 600 && water.grounded)
  go(1, 530)
  leap(1, 1, [548, 604, 535, 45], true)
  until(1, 2, () => water.left > 630)
  leap(1, 1, [684, 742, 488], true)
  until(1, 2, () => water.left > 1170)
  until(1, 1, () => water.left < 1085)
  assert.equal(state.latches, 2)
  // Fire leaves its crate behind and pushes the third one through the last gate as a step.
  leap(0, -1, [600, 656, 488], true)
  go(0, 534)
  until(0, 1, () => step.left < 160)
  leap(0, -1, [130, 190, 619], true)
  leap(0, -1, [60, 134, 540, 14], true)
  go(0, 50)
  leap(1, -1, [1030, 1069, 509])
  until(1, 1, () => water.left < 750)
  leap(1, -1, [600, 656, 488], true)
  until(1, 1, () => water.top > 660 && water.left < 230 && water.grounded)
  leap(1, -1, [130, 192, 619], true)
  leap(1, -1, [60, 134, 540, 14], true)
  go(1, 70)
  leap(1, 1, [112, 200, 466], true)
  go(1, 168)
  finish()
})

// Try every moment to press jump while one direction is held. True when the goal is reached.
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
    [0, 520, 115, 1, 224],
    [1, 700, 115, 2, 1031],
    [0, 744, 509, 2, 985],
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
  const up = (now) => now.players[0].grounded && now.players[0].top < 343
  place(state.players[0], 800, 434)
  assert.equal(jumps(level, state, 0, 2, up), 0)
  place(state.players[0], 1165, 424)
  assert.ok(jumps(level, state, 0, 1, up, 60) >= 15)
})

test('Fire can follow its crate onto the sinking basket of design 8', () => {
  const level = design(8)
  for (const rest of [0, 40, 200]) {
    const state = begin(level)
    const [fire] = state.players
    const [shaft] = level.pulleys
    const crate = state.crates[1]
    place(state.players[1], 245, 265)
    place(crate, 800, 434)
    place(fire, 840, 434)
    for (let time = 0; time < 900; time++) {
      // Some let go as soon as the basket gives way.
      const pausing = rest && state.pulleys[0].travel < shaft.travel && time % (rest + 20) < rest
      advance(level, state, [pausing ? 0 : 1, 0])
      assert.ok(crate.left > 660 && Math.abs(fire.left - crate.left) > 37.9, 'tick ' + time)
    }
    assert.equal(crate.top, 534)
    assert.equal(state.crates[0].top, 304)
  }
})

test('Water needs one push for its crate in design 8 while Fire weighs the other basket down', () => {
  const level = design(8)
  for (let left = 277; left <= 329; left += 4) {
    const state = lowered(level)
    const [crate] = state.crates
    crate.left = left
    place(state.players[1], Math.min(250, left - 38.1), 265)
    for (let time = 0; time < 420; time++) advance(level, state, [0, 2])
    assert.equal(crate.top, 374, 'crate from ' + left)
    assert.ok(state.active & 4)
  }
})

test('Water gets out of the shaft of design 8 when Fire leaves too early', () => {
  const level = design(8)
  for (const left of [277, 290, 303, 316, 329]) {
    const state = lowered(level)
    const [crate] = state.crates
    crate.left = left
    place(state.players[0], 760, 509)
    place(state.players[1], Math.min(250, left - 38.1), 265)
    for (let time = 0; time < 420; time++) advance(level, state, [0, 2])
    // Both sank, which brings the basket of Fire back up. The crate is a step on the way out.
    assert.equal(crate.top, 404, 'crate from ' + left)
    assert.equal(state.pulleys[0].travel, 50)
    place(state.players[1], crate.left, 358)
    const out = (now) => now.players[1].grounded && [304, 330].includes(now.players[1].top)
    assert.ok(jumps(level, state, 1, 2, out, 40) >= 5, 'crate at ' + crate.left)
  }
})

test('nothing gets under the raised basket of design 8', () => {
  const level = design(8)
  // Water walks back over the wall beside the ledge.
  const state = lowered(level)
  place(state.players[1], 372, 304)
  place(state.crates[0], 577, 374)
  for (let time = 0; time < 200; time++) {
    advance(level, state, [0, 1])
    assert.ok(state.players[1].top <= 304)
  }
  // From the ledge Water cannot push the crate back over the wall. From the wall it lands on the basket again.
  for (const [crateAt, left, top, returns] of [
    [368, 408, 330, false],
    [356, 394.5, 304, true],
  ]) {
    const back = lowered(level)
    const [crate] = back.crates
    place(crate, crateAt, 304)
    place(back.players[1], left, top)
    for (let time = 0; time < 400; time++) {
      advance(level, back, [0, 1])
      const deck = level.pulleys[0].top + back.pulleys[0].travel
      if (crate.left < 352) assert.ok(crate.top <= deck + 0.01, 'tick ' + time)
    }
    assert.equal(crate.left < 352, returns, 'crate at ' + crate.left)
  }
})

test('the green button of design 8 holds a crate wherever it lies in the pit', () => {
  const level = design(8)
  for (const left of [555, 565, 577, 589]) {
    const state = lowered(level)
    place(state.crates[0], left, 374)
    for (let time = 0; time < 60; time++) advance(level, state, [0, 0])
    assert.ok(state.active & 4, 'crate at ' + left)
  }
})

test('Water alone never slips through the sliding floor of design 8', () => {
  const level = design(8)
  const state = lowered(level)
  const [, water] = state.players
  place(water, 572, 370)
  for (let time = 0; time < 120; time++) advance(level, state, [0, 0])
  assert.equal(state.platforms[0].offset, 48)
  const through = (now) => now.players[1].top > 440
  assert.equal(jumps(level, state, 1, 1, through), 0)
})

test('the crate in its bed lets both players of design 8 cross', () => {
  const level = design(8)
  for (const left of [667, 680, 693, 706, 719])
    for (const role of [0, 1])
      for (const [from, top, direction, goal] of [
        [620, 488, 2, (actor) => actor.top === 509 && actor.left > 730],
        [775, 509, 1, (actor) => actor.top === 488 && actor.left < 640],
      ]) {
        const state = lowered(level)
        const name = [left, role, direction].join(' ')
        place(state.crates[1], left, 534)
        place(state.crates[0], 577, 374)
        place(state.players[1 - role], 60, 527)
        place(state.players[role], from, top)
        // The green button needs a moment to open the gates on both sides of the bed.
        for (let time = 0; time < 60; time++) advance(level, state, [0, 0])
        assert.equal(state.gates[3] + state.gates[4], 2)
        const actor = state.players[role]
        // Hold the direction and jump when something has stopped the feet for a moment.
        let crossed = false
        let still = 0
        for (let time = 0; time < 900 && !crossed && state.dead < 0; time++) {
          still = actor.grounded && time > 5 && Math.abs(actor.horizontal) < 0.7 ? still + 1 : 0
          // Coming from the left, a hop ends on the crate. A longer jump would end on the floor above.
          const over = direction === 2 && !actor.grounded && actor.top < 488 && actor.left > left - 15
          const keys = (over ? 0 : direction) | (still > 15 ? 4 : 0)
          advance(level, state, role ? [0, keys] : [keys, 0])
          crossed = actor.grounded && goal(actor)
        }
        assert.ok(crossed, name + ' ended at ' + actor.left + ',' + actor.top)
      }
})

test('the crate of Fire comes back from the open gate of design 8', () => {
  const level = design(8)
  const state = begin(level)
  const [fire, water] = state.players
  const crate = state.crates[1]
  place(water, 476, 326)
  place(crate, 900, 434)
  place(fire, 860, 434)
  for (let time = 0; time < 300; time++) advance(level, state, [2, 0])
  // The small step behind the gate stops it before the wall can.
  assert.ok(crate.left > 960 && crate.left <= 994, 'crate at ' + crate.left)
  place(fire, 1060, 424)
  for (let time = 0; time < 300; time++) advance(level, state, [1, 0])
  assert.ok(crate.left < 800, 'crate at ' + crate.left)
})

test('the last crate of design 8 is needed as a step and never jams', () => {
  const level = design(8)
  const state = begin(level)
  state.latches = 2
  state.gates[2] = 1
  const [fire, water] = state.players
  const step = state.crates[2]
  place(water, 60, 527)
  place(fire, 280, 665)
  const home = (now) => now.players[0].grounded && now.players[0].top < 560
  assert.equal(jumps(level, state, 0, 1, home), 0)
  // Pushed against the stairs, it is still within reach from the first stair.
  place(fire, 420, 665)
  for (let time = 0; time < 200; time++) advance(level, state, [2, 0])
  assert.equal(step.left, 497)
  place(fire, 540, 626)
  for (let time = 0; time < 500; time++) advance(level, state, [1, 0])
  assert.equal(step.left, 157)
  place(fire, 280, 665)
  assert.ok(jumps(level, state, 0, 1, (now) => now.players[0].grounded && now.players[0].top < 620) >= 15)
  place(fire, 170, 619)
  assert.ok(jumps(level, state, 0, 1, home, 30) >= 10)
})

test('no crate leaves the shaft of design 8 before the green button is down', () => {
  const level = design(8)
  const start = begin(level)
  place(start.players[1], 245, 265)
  place(start.crates[1], 800, 434)
  place(start.players[0], 840, 434)
  for (let time = 0; time < 450; time++) advance(level, start, [1, 0])
  // Water boards the other basket while Fire hops once. The baskets then creep past the openings.
  for (let hop = 0; hop <= 160; hop++) {
    const state = structuredClone(start)
    const crate = state.crates[1]
    for (let time = 0; time < 900; time++) {
      const jumping = time >= hop && time < hop + 8 ? 4 : 0
      advance(level, state, [jumping | (time > hop + 170 ? 1 : 0), time >= 60 ? 2 : 0])
      assert.ok(crate.left >= 666.9 && crate.left <= 719.1, 'hop at ' + hop + ' crate at ' + crate.left)
    }
  }
  // Fire leans on it from both sides with the basket at every height.
  for (const direction of [1, 2])
    for (let travel = -50; travel <= 50; travel += 2) {
      const state = begin(level)
      const crate = state.crates[1]
      const deck = level.pulleys[0].top + level.pulleys[0].offset - travel
      state.pulleys[0].travel = travel
      place(state.players[1], 245, 265)
      place(crate, 693, deck)
      place(state.players[0], direction === 1 ? 731 : 655, deck)
      for (let time = 0; time < 240; time++) advance(level, state, [direction, 0])
      if (deck > 435) assert.ok(crate.left >= 666.9 && crate.left <= 719.1, 'deck at ' + deck)
    }
})

test('Fire gets out of the closed shaft of design 8 and back onto the basket', () => {
  const level = design(8)
  for (const left of [667, 680, 693, 706, 719]) {
    // Over its crate, back up to its own floor.
    const state = lowered(level)
    place(state.crates[1], left, 534)
    place(state.players[0], left, 488)
    const up = (now) => now.players[0].grounded && now.players[0].top === 434 && now.players[0].left > 742
    assert.ok(jumps(level, state, 0, 2, up, 60) >= 20, 'crate at ' + left)
    // Under the raised basket one jump straight up is enough, on whichever side has room beside the crate.
    const below = begin(level)
    place(below.players[1], 245, 265)
    place(below.crates[1], left, 434)
    place(below.players[0], left > 693 ? 656 : 730, 534)
    const aboard = (now) =>
      now.pulleys[0].loads[1] === 2 || (now.players[0].grounded && now.players[0].top === 434)
    assert.equal(jumps(level, below, 0, left > 693 ? 1 : 2, aboard, 60), 60, 'crate at ' + left)
  }
})

test('Water lets Fire back into the shaft of design 8 when it stood on the green button too early', () => {
  const level = design(8)
  for (const [from, direction] of [
    [620, 2],
    [775, 1],
  ])
    for (const left of [667, 680, 693, 706, 719]) {
      const state = begin(level)
      place(state.players[1], 572, 362)
      place(state.crates[1], left, 434)
      place(state.players[0], from, from === 620 ? 488 : 509)
      for (let time = 0; time < 60; time++) advance(level, state, [0, 0])
      for (let time = 0; time < 400 && state.players[0].top !== 534; time++)
        advance(level, state, [direction, 0])
      // Lean on the wall beside the crate, let go and jump.
      const wall = left > 693 ? 1 : 2
      for (let time = 0; time < 60; time++) advance(level, state, [wall, 0])
      for (let time = 0; time < 20; time++) advance(level, state, [0, 0])
      for (let time = 0; time < 200; time++) advance(level, state, [time < 8 ? 4 : 0, 0])
      assert.equal(state.pulleys[0].loads[1], 2, 'from ' + from + ' crate at ' + left)
    }
})
