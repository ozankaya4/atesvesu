// The eighteenth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const yellow = 1 << 0
const blue = 1 << 4
const white = 1 << 5

// From the start over the ledge down to the gem of this player in front of the wind.
function descend({ go, until }, role) {
  until(role, 1, (actor) => actor.top === 180)
  go(role, role ? 890 : 834)
}
// Through the pool into the room of the yellow lever and out again.
function calmWind({ state, go, until, leap }) {
  until(1, 1, (actor) => actor.left < 430 && !actor.grounded)
  until(1, 0, (actor) => actor.grounded)
  until(1, 2, () => state.latches & yellow)
  until(1, 1, (actor) => actor.left < 420)
  leap(1, -1, [322, 380, 252, 27], true)
  until(1, 1, (actor) => actor.top === 252)
  leap(1, -1, [290, 322, 206], true)
  go(1, 312)
  leap(1, 1, [410, 470, 158, 12], true)
  until(1, 2, (actor) => actor.left > 750)
}
// Down the shaft to the ledge beside the swing.
function shaft({ until }, role) {
  // Holding the key all the way would lead onto the slope across the gap.
  until(role, 2, (actor) => actor.left > 1026 && !actor.grounded)
  until(role, 0, (actor) => actor.top > 215)
  until(role, 2, (actor) => actor.top > 290)
  until(role, 1, (actor) => actor.top > 420)
  until(role, 2, (actor) => actor.top > 540)
}
// Over the poison: onto the board, along it and off again near its other end.
function crossSwing({ state, until, press }, role, direction = -1, off = 942) {
  const steer = direction > 0 ? 2 : 1
  const past = (left) => (actor) => actor.grounded && (actor.left - left) * direction >= 0
  const jump = () => {
    for (let time = 0; time < 12; time++) press(role, steer | 4)
  }
  until(role, steer, past(off))
  jump()
  until(role, steer, past(direction > 0 ? 740 : 540))
  jump()
  until(role, steer, (actor) => actor.grounded)
  return state.players[role]
}

// From the hill over the hatch up to the white button.
function climb({ go, leap, until }, role) {
  go(role, 207)
  leap(role, -1, [60, 154, 452, 48], true)
  until(role, 1, (actor) => actor.left < 34)
  leap(role, 1, [146, 262, 326], true)
  go(role, 220)
  leap(role, -1, [20, 125, 244], true)
  leap(role, 1, [127, 262, 162], true)
  go(role, 220)
  leap(role, -1, [20, 116, 80, 16], true)
  go(role, 52)
}
// Back from the white button to the floor of the left shaft.
function comeDown({ until }, role) {
  for (const [keys, top] of [
    [2, 162],
    [1, 244],
    [2, 326],
    [1, 404],
  ])
    until(role, keys, (actor) => actor.top >= top && actor.grounded)
  until(role, 2, (actor) => actor.left > 140 && !actor.grounded)
}
// Through the open hatch and over the step between the doors to the own one.
function enter({ state, go, leap, until }, role) {
  const actor = state.players[role]
  until(role, actor.left > 112 ? 1 : 2, () => actor.grounded && actor.top > 630)
  const ahead = role ? 1 : -1
  if (actor.top === 672 && (actor.left - 117) * ahead < 0) leap(role, ahead, [88, 146, 638])
  go(role, role ? 174 : 60)
}

test('design 18 can be finished with every gem', () => {
  const level = design(18)
  assert.deepEqual(validate(level), [])
  const game = player(level)
  const { state, go, wait, leap, until, finish } = game
  const [fire, water] = state.players
  descend(game, 0)
  descend(game, 1)
  calmWind(game)
  wait(20)
  for (const role of [0, 1]) shaft(game, role)
  // Fire swings over the poison and climbs to the white button.
  crossSwing(game, 0)
  if (fire.top > 552) leap(0, -1, [130, 268, 552, 29])
  climb(game, 0)
  // Water goes through the open gate to the blue lever and comes back over the swing.
  until(1, 1, (actor) => !actor.grounded)
  until(1, 0, (actor) => actor.grounded)
  until(1, 2, () => state.latches & blue)
  until(1, 1, (actor) => actor.left < 890)
  leap(1, 1, [928, 1000, 572], true)
  go(1, 990)
  crossSwing(game, 1)
  comeDown(game, 0)
  enter(game, 0)
  if (water.top > 552) leap(1, -1, [130, 268, 552, 29])
  enter(game, 1)
  assert.ok(state.ticks < level.par * 60)
  finish()
})

const still = { horizontal: 0, velocity: 0, grounded: true }
// One player starts anywhere, with levers, gate and hatch already in the wanted position.
function stage(level, role, [left, top], active = 0) {
  const state = begin(level)
  state.latches = active & (yellow | blue)
  for (const [index, pad] of level.pads.entries())
    if (pad.lever && active & (1 << pad.channel)) state.levers[index] = state.switches[index] = -pad.rest
  if (active & yellow) state.fans[0].power = 0
  if (active & blue) state.platforms[0].offset = level.platforms[0].travel
  Object.assign(state.players[role], still, { left, top })
  return state
}
const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
// Run, take off at a point and steer on. Tells where the feet come down.
function jump(level, role, active, start, direction, takeoff, hold, delay = 0) {
  const state = stage(level, role, start, active)
  const actor = state.players[role]
  const steer = direction > 0 ? 2 : 1
  let since = 0
  for (let time = 0; time < 500; time++) {
    if (since || (actor.grounded && (actor.left - takeoff) * direction >= 0)) since++
    const steering = !since || (since > delay && since <= delay + hold)
    press(level, state, role, (steering ? steer : 0) | (since && since < 10 ? 4 : 0))
    if (state.dead >= 0) return null
    if (since > 4 && actor.grounded) return actor
  }
  return null
}

test('every jump that design 18 asks for forgives an early or a late take-off', () => {
  const level = design(18)
  const open = yellow | blue
  // Player, start, direction, first and last take-off, landing from, to, and the lowest feet.
  for (const [role, start, direction, [first, last], [left, right, lowest], active = yellow] of [
    [1, [440, 326], -1, [396, 436], [322, 390, 281]],
    [1, [348, 252], -1, [334, 346], [278, 334, 206]],
    [1, [302, 206], 1, [304, 320], [410, 694, 220]],
    [0, [222, 524], -1, [190, 220], [60, 158, 452]],
    [0, [150, 452], -1, [112, 148], [0, 134, 446]],
    [0, [16, 404], 1, [56, 76], [146, 261, 326]],
    [0, [240, 326], -1, [166, 206], [16, 125, 244]],
    [0, [20, 244], 1, [48, 88], [127, 261, 162]],
    [0, [250, 162], -1, [184, 206], [16, 128, 98]],
    [1, [874, 648], 1, [876, 904], [928, 1130, 572]],
    [1, [298, 580], -1, [268, 280], [100, 268, 552]],
    [0, [104, 638], 1, [106, 132], [148, 276, 552], open],
    [0, [130, 638], -1, [92, 116], [16, 76, 552], open],
  ])
    for (const [hold, delay] of [
      [200, 0],
      [60, 0],
      [54, 0],
      [200, 8],
    ])
      for (let takeoff = first; takeoff <= last; takeoff += 4) {
        const landed = jump(level, role, active, start, direction, takeoff, hold, delay)
        const spot = landed && landed.left.toFixed(0) + ',' + landed.top.toFixed(0)
        assert.ok(
          landed && landed.left >= left && landed.left <= right && landed.top <= lowest + 0.01,
          'from ' + takeoff + ',' + start[1] + ' with ' + hold + ',' + delay + ' to ' + spot,
        )
      }
})

test('Fire lands safely below the start of design 18, however the way off the ledge is taken', () => {
  const level = design(18)
  const edge = level.pools[0].left + level.pools[0].width
  for (const takeoff of [null, 960, 900, 860, 830, 815, 800, 794])
    for (const rest of [0, 10, 20]) {
      const state = stage(level, 0, [1060, 76])
      const [fire] = state.players
      let since = 0
      for (let time = 0; time < 500 && !(fire.top === 180 && fire.grounded); time++) {
        if (takeoff && fire.left <= takeoff) since++
        press(level, state, 0, 1 | (since && since < 20 ? 4 : 0))
      }
      assert.equal(fire.top, 180)
      // Nearly half a second is left to let go of the key.
      for (let time = 0; time < rest; time++) press(level, state, 0, 1)
      for (let time = 0; time < 300; time++) press(level, state, 0, 0)
      assert.ok(state.dead < 0 && fire.top === 180 && fire.left > edge + 40, 'at ' + fire.left)
    }
})

const patterns = [[1], [2], [5], [6], [0], [2, 6], [6, 0], [1, 6], [6, 6, 2, 0], [2, 5, 6], [4, 6, 2]]
test('nobody of design 18 gets past the running fan, and Fire never gets over the pool', () => {
  const level = design(18)
  for (const role of [0, 1])
    for (const left of [850, 940, 994])
      for (const pattern of patterns)
        for (const beat of [7, 25]) {
          const state = stage(level, role, [left, 180])
          const actor = state.players[role]
          for (let time = 0; time < 400 && state.dead < 0; time++) {
            press(level, state, role, pattern[Math.floor(time / beat) % pattern.length])
            assert.ok(actor.left < 1000 || actor.top < 80, 'through the wind at ' + actor.left)
            if (!role) assert.ok(actor.left > 534, 'over the pool from ' + left)
          }
        }
  // Fire does not make it with a run-up either, whether the fan blows or not.
  for (const active of [0, yellow])
    for (let takeoff = 700; takeoff < 990; takeoff += 5)
      for (const hold of [200, 40]) {
        const landed = jump(level, 0, active, [995, 180], -1, takeoff, hold)
        assert.ok(!landed || landed.left > 600, 'over the pool from ' + takeoff)
      }
})

// Runs with jumps at two places: off the shore onto the bar, and off the bar to the other shore.
function crosses(level, runs, { tilt = 0, velocity = 0 } = {}) {
  const state = stage(level, 0, runs[0].start, yellow)
  runs.forEach(({ start: [left, top] }, role) => Object.assign(state.players[role], still, { left, top }))
  Object.assign(state.swings[0], { tilt, velocity })
  const progress = runs.map(() => ({ leaps: 0, hold: 0 }))
  for (let time = 0; time < 700 && state.dead < 0; time++) {
    const keys = runs.map(({ direction, off, spot }, role) => {
      const actor = state.players[role]
      const step = progress[role]
      if (step.arrived) return 0
      if (actor.grounded && step.hold < -3) {
        if (step.leaps === 2) step.arrived = true
        else if ((actor.left - (step.leaps ? spot : off)) * direction >= 0) {
          step.leaps++
          step.hold = 8
        }
      }
      return step.arrived ? 0 : (direction > 0 ? 2 : 1) | (step.hold-- > 0 ? 4 : 0)
    })
    if (progress.every((step) => step.arrived)) return true
    advance(level, state, [keys[0], keys[1] || 0])
  }
  return false
}

test('the swing of design 18 can be crossed both ways, whatever angle the bar was left at', () => {
  const level = design(18)
  const { limit } = level.swings[0]
  assert.ok(limit)
  for (const [direction, start, offs, first, last] of [
    [-1, [1010, 572], [942, 974], 440, 660],
    [1, [284, 580], [300, 312], 620, 830],
  ])
    for (const off of offs)
      for (const share of [-1, 0, 1])
        // The chain may still be swinging after the partner has jumped off.
        for (const velocity of [-0.004, 0, 0.004]) {
          let row = 0
          let best = 0
          for (let spot = first; spot <= last && best < 5; spot += 15) {
            row = crosses(level, [{ start, direction, off, spot }], { tilt: share * limit, velocity })
              ? row + 1
              : 0
            best = Math.max(best, row)
          }
          const where = 'tilt ' + share + ' from ' + off + ' velocity ' + velocity
          assert.ok(best >= 5, 'only ' + best * 15 + ' px to jump off, ' + where)
        }
})

test('two players can cross the swing of design 18 right behind each other', () => {
  const level = design(18)
  for (const [direction, start, off, spots] of [
    [-1, [1010, 572], 950, [560, 530]],
    [1, [284, 580], 304, [740, 770]],
  ])
    for (const share of [-1, 0, 1])
      for (const spot of spots)
        for (let gap = 0; gap <= (direction < 0 ? 100 : 0); gap += 10) {
          const behind = [start[0] - direction * gap, start[1]]
          const runs = [start, behind].map((from) => ({ start: from, direction, off, spot }))
          const tilt = share * level.swings[0].limit
          assert.ok(crosses(level, runs, { tilt }), 'lost with ' + gap + ' px between them, tilt ' + tilt)
        }
})

test('the white gate of design 18 pushes everybody out to a side with room and shuts', () => {
  const level = design(18)
  const [gate] = level.gates
  for (const role of [0, 1])
    for (let left = 1000; left <= 1088; left += 4) {
      const state = stage(level, role, [left, 672], yellow)
      const actor = state.players[role]
      state.gates[0] = 1
      for (let time = 0; time < 200; time++) press(level, state, role, 0)
      assert.equal(state.gates[0], 0)
      assert.ok(actor.grounded && Math.abs(actor.left - gate.left) >= 28, left + ' ended at ' + actor.left)
    }
})

test('the wind of design 18 blows nobody into the water when the lever is thrown back', () => {
  const level = design(18)
  for (let left = 780; left <= 1150; left += 10) {
    if (left > 998 && left < 1096) continue
    const state = stage(level, 0, [left, 180])
    state.fans[0].power = 0
    for (let time = 0; time < 500; time++) press(level, state, 0, 0)
    const [fire] = state.players
    assert.ok(state.dead < 0 && fire.grounded && fire.left >= 780, left + ' ended at ' + fire.left)
  }
})

test('the poison of design 18 cannot be crossed without the swing', () => {
  const level = design(18)
  level.swings = []
  for (const role of [0, 1])
    for (const [start, direction, last] of [
      [[1000, 572], -1, 936],
      [[900, 648], -1, 820],
      [[268, 580], 1, 312],
      [[206, 524], 1, 250],
    ])
      for (let takeoff = start[0]; (last - takeoff) * direction >= 0; takeoff += direction * 6) {
        const landed = jump(level, role, yellow, start, direction, takeoff, 300)
        assert.ok(!landed || (landed.left - 550) * direction < 0, 'over from ' + takeoff)
      }
})

test('whoever falls into the door room of design 18 too early gets out and frees the partner', () => {
  for (const early of [0, 1]) {
    const level = design(18)
    level.gems = []
    const game = player(level)
    const { state, go, wait, leap, until } = game
    const trapped = 1 - early
    Object.assign(state.players[early], still, { left: 52, top: 80 })
    Object.assign(state.players[trapped], still, { left: 960, top: 648 })
    wait(60)
    until(trapped, 2, () => state.latches & blue)
    // The button is let go at once and the white gate shuts the partner in.
    comeDown(game, early)
    enter(game, early)
    assert.ok(state.players[trapped].left > 1060 && !state.gates[0])
    leap(early, early ? -1 : 1, [88, 146, 638])
    go(early, 117)
    leap(early, 1, [148, 276, 552, 29])
    climb(game, early)
    wait(60)
    until(trapped, 1, (actor) => actor.left < 890)
    leap(trapped, 1, [928, 1000, 572], true)
    crossSwing(game, trapped)
    if (state.players[trapped].top > 552) leap(trapped, -1, [130, 268, 552, 29])
    comeDown(game, early)
    enter(game, early)
    enter(game, trapped)
    assert.ok(state.finishedAt)
  }
})

test('two players on the wrong side of the poison of design 18 can go back to the blue lever', () => {
  for (const role of [0, 1]) {
    const level = design(18)
    const game = player(level)
    const { state, go, until } = game
    state.latches = yellow
    state.fans[0].power = 0
    Object.assign(state.players[0], still, { left: 1000, top: 572 })
    Object.assign(state.players[1], still, { left: 1060, top: 572 })
    for (const each of [0, 1]) crossSwing(game, each)
    go(role, 292)
    crossSwing(game, role, 1, 300)
    until(role, 1, (actor) => !actor.grounded)
    until(role, 0, (actor) => actor.grounded)
    assert.equal(state.players[role].top, 648)
  }
})

test('the hatch of design 18 lets everybody in and buries nobody', () => {
  const level = design(18)
  for (const role of [0, 1])
    for (let left = 40; left <= 158; left += 6) {
      const state = stage(level, role, [left, 552], yellow)
      const actor = state.players[role]
      state.latches |= blue
      for (let time = 0; time < 200; time++) press(level, state, role, 0)
      // It carries its rider to the hill. A step back leads through the opening.
      assert.ok(actor.top === 552 && actor.left <= 162, 'left at ' + actor.left + ',' + actor.top)
      const inside = () => actor.grounded && actor.top > 630
      for (let time = 0; time < 200 && !inside(); time++) press(level, state, role, actor.left > 112 ? 1 : 2)
      assert.ok(inside(), 'still up at ' + actor.left)
      // Shut again, it leaves alone whoever is hopping about below, or lets them out before.
      state.latches = yellow
      for (let time = 0; time < 300 && actor.top > 552; time++)
        press(level, state, role, time % 70 < 6 ? 6 : time % 90 < 60 ? 2 : 1)
      if (actor.top > 552) assert.equal(state.platforms[0].offset, 0)
    }
})

test('a lever of design 18 that was pushed too far can always be put right', () => {
  const level = design(18)
  for (const [role, start, channel, away] of [
    [1, [400, 326], yellow, 416],
    [0, [1080, 672], blue, 1082],
    [1, [1080, 672], blue, 1082],
  ])
    for (let extra = 0; extra <= 120; extra += 10) {
      const state = stage(level, role, start, channel === blue ? yellow : 0)
      const actor = state.players[role]
      const hold = (keys, done, patience = 400) => {
        for (let time = 0; time < patience && !done(); time++) press(level, state, role, keys)
        assert.ok(done() || patience < 400, 'stuck at ' + actor.left + ',' + actor.top)
      }
      hold(2, () => state.latches & channel)
      hold(2, () => false, extra)
      hold(1, () => actor.left < away)
      // Whoever ran past the lever has thrown it back on the way out and pushes it once more.
      if (state.latches & channel) continue
      hold(2, () => state.latches & channel)
      hold(1, () => actor.left < away)
      assert.ok(state.latches & channel)
    }
})
