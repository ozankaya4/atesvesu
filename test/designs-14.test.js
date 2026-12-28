// The fourteenth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const purple = 1 << 1
const green = 1 << 2
const blue = 1 << 4
const hatchTravel = design(14).platforms[0].travel

// From the hill at the left start over the pool to the ledge in front of the gem.
function climbLeft({ leap, until }, role) {
  leap(role, 1, [606, 700, 598, 22], true)
  until(role, 2, (actor) => actor.top === 598)
  leap(role, -1, [466, 568, 550, 23], true)
  until(role, 1, (actor) => actor.left < 345)
  leap(role, -1, [270, 316, 504], true)
  leap(role, -1, [242, 283, 480], true)
  leap(role, -1, [148, 254, 410], true)
}
// On over the gate and the great rock to the deck in the middle.
function crossRock({ go, leap, until }, role) {
  leap(role, -1, [20, 160, 350, 14], true)
  go(role, 60)
  leap(role, 1, [116, 216, 240, 34], true)
  until(role, 2, (actor) => actor.left > 150)
  leap(role, 1, [196, 340, 162], true)
  until(role, 2, (actor) => actor.left > 390)
  leap(role, 1, [450, 539, 186], true)
  until(role, 2, (actor) => actor.top === 262)
}
// From the right start along the wall and over the mushroom to the same deck.
function climbRight({ go, leap, until }, role) {
  go(role, 980)
  leap(role, -1, [870, 946, 636, 24], true)
  go(role, 908)
  leap(role, 1, [1002, 1100, 566, 14], true)
  leap(role, 1, [1090, 1139, 468, 14], true)
  leap(role, 1, [1124, 1186, 422, 14], true)
  leap(role, -1, [1020, 1124, 350, 14], true)
  go(role, 1050)
  leap(role, 1, [1112, 1186, 242, 26], true)
  leap(role, 1, [1140, 1190, 218], true)
  go(role, 1170)
  leap(role, -1, [960, 1078, 146, 14], true)
  until(role, 1, (actor) => actor.left < 950)
  leap(role, -1, [750, 870, 110, 40], true)
  until(role, 1, (actor) => actor.top === 262)
}
function backOverMushroom({ state, go, leap, until }, role) {
  until(role, 1, (actor) => actor.left < 620)
  leap(role, -1, [500, 567, 212], true)
  leap(role, -1, [463, 539, 186], true)
  go(role, 480)
  leap(role, 1, [674, 760, 148, 14], true)
  leap(role, 1, [734, 780, 100, 13], true)
  until(role, 2, (actor) => actor.top === 218)
  until(role, 1, (actor) => actor.top >= 340 && actor.grounded)
  until(role, 2, (actor) => actor.top >= 410 && actor.grounded)
  if (state.players[role].top === 434) leap(role, -1, [1080, 1155, 440, 31])
  until(role, 1, (actor) => actor.top > 640 && actor.grounded)
}
function backOverRock({ state, leap, until }, role) {
  until(role, 1, (actor) => actor.left < 620)
  leap(role, -1, [500, 567, 212], true)
  leap(role, -1, [463, 539, 186], true)
  until(role, 1, (actor) => actor.left < 410)
  leap(role, -1, [330, 380, 196, 16], true)
  if (state.players[role].top > 162) leap(role, -1, [200, 348, 162], true)
  until(role, 1, (actor) => actor.top === 340 && actor.grounded)
}
function outOfNiche({ state, go, leap }, role) {
  go(role, 985)
  leap(role, -1, [862, 949, 275, 14], true)
  if (state.players[role].top === 288) leap(role, -1, [862, 917, 262], true)
}

test('design 14 can be finished with every gem', () => {
  const level = design(14)
  assert.deepEqual(validate(level), [])
  const game = player(level)
  const { state, go, wait, leap, until, finish } = game
  const [fire, water] = state.players
  // Fire climbs on the right and waits on the closed hatch.
  climbRight(game, 0)
  until(0, 2, (actor) => actor.top === 338)
  leap(0, 1, [862, 949, 275, 14], true)
  until(0, 2, (actor) => actor.top === 360)
  go(0, 940)
  // Water climbs on the left and opens the hatch under Fire.
  climbLeft(game, 1)
  crossRock(game, 1)
  until(1, 2, (actor) => actor.top === 338)
  until(1, 1, (actor) => actor.left < 500)
  until(1, 0, () => fire.top > 440)
  assert.equal(state.active, purple)
  until(0, 1, () => state.latches & blue)
  wait(20)
  // Out again while Water still stands on the button.
  until(0, 2, (actor) => actor.left > 885)
  leap(0, 1, [890, 950, 440, 24], true)
  until(0, 2, (actor) => actor.left > 918 || !actor.grounded)
  leap(0, 1, [925, 1002, 385, 26], true)
  if (fire.top === 410) leap(0, 1, [954, 1002, 360], true)
  outOfNiche(game, 0)
  assert.equal(state.latches, blue)
  until(0, 1, (actor) => !actor.grounded)
  until(0, 0, (actor) => actor.grounded)
  go(0, 850)
  leap(0, -1, [600, 759, 262], true)
  // Fire goes back over the mushroom, through the blue gate and past the own door to the green lever.
  backOverMushroom(game, 0)
  until(0, 1, () => state.latches & green)
  // Water climbs back over the rock and drops through the open gate to the gem.
  until(1, 2, (actor) => actor.left > 690)
  leap(1, 1, [702, 757, 386], true)
  leap(1, 1, [734, 787, 360], true)
  leap(1, 1, [764, 880, 338], true)
  go(1, 850)
  leap(1, -1, [600, 759, 262], true)
  backOverRock(game, 1)
  until(1, 2, (actor) => !actor.grounded)
  until(1, 0, (actor) => actor.grounded)
  until(1, 1, (actor) => actor.left < 70)
  until(1, 2, () => state.found)
  until(1, 1, (actor) => actor.left < 60)
  leap(1, 1, [104, 160, 418, 10], true)
  // Down over the pool and the hill, through the blue gate to the door on the far right.
  until(1, 2, (actor) => actor.left > 526)
  leap(1, 1, [610, 740, 610, 14], true)
  until(1, 2, (actor) => actor.left > 1135)
  until(0, 2, (actor) => actor.left > 425 || state.finishedAt)
  assert.equal(water.top, 672)
  finish()
})

test('both players can climb either side of design 14 and come back down', () => {
  for (const role of [0, 1]) {
    const level = design(14)
    // The pools are not the question here, only the way.
    level.pools = []
    const game = player(level)
    const { state, go, leap, until } = game
    state.players[role].left = level.spawns[0].left
    climbRight(game, role)
    backOverRock(game, role)
    until(role, 2, (actor) => actor.left > 526)
    leap(role, 1, [610, 740, 610, 14], true)
    // With the blue gate shut the way back leads up the left side again.
    until(role, 1, (actor) => actor.left < 540)
    go(role, 560)
    climbLeft(game, role)
    crossRock(game, role)
    backOverMushroom(game, role)
    assert.ok(state.players[role].left > 874)
  }
})
const still = { horizontal: 0, velocity: 0, grounded: true }
// One player starts anywhere, with levers and hatch already in the wanted position.
function stage(level, role, [left, top], latches = 0) {
  const state = begin(level)
  state.latches = latches
  for (const [index, gate] of level.gates.entries()) state.gates[index] = (latches >> gate.channel) & 1
  for (const [index, pad] of level.pads.entries())
    if (pad.lever && latches & (1 << pad.channel)) state.levers[index] = state.switches[index] = -1
  if (latches & purple) state.platforms[0].offset = hatchTravel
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

test('every jump that design 14 asks for forgives an early or a late take-off', () => {
  const level = design(14)
  // Player, start, direction, first and last take-off, landing from, to, and the lowest feet.
  for (const [role, start, direction, [first, last], [left, right, lowest], latches = 0] of [
    [1, [560, 672], 1, [574, 606], [607, 760, 646]],
    [1, [676, 598], -1, [640, 672], [466, 568, 572]],
    [1, [527, 572], 1, [530, 566], [607, 770, 620]],
    [1, [420, 528], -1, [318, 354], [200, 316, 504]],
    [1, [282, 480], -1, [254, 280], [140, 254, 410]],
    [1, [246, 410], -1, [164, 230], [16, 160, 350]],
    [1, [246, 410], -1, [164, 230], [16, 128, 340], green],
    [1, [34, 340], 1, [40, 86], [104, 400, 272]],
    [1, [146, 236], 1, [148, 194], [196, 400, 212]],
    [1, [650, 410], 1, [662, 700], [702, 900, 386]],
    [1, [860, 338], -1, [780, 850], [540, 760, 262]],
    [1, [700, 262], -1, [580, 640], [380, 567, 260]],
    [1, [430, 238], -1, [382, 420], [200, 380, 210]],
    [1, [40, 500], 1, [58, 82], [104, 200, 426], green],
    [0, [1000, 672], -1, [948, 990], [700, 946, 648]],
    [0, [890, 640], 1, [914, 942], [990, 1106, 578]],
    [0, [1034, 556], 1, [1036, 1080], [1082, 1186, 480]],
    [0, [1096, 479], 1, [1098, 1122], [1124, 1186, 434]],
    [0, [1168, 410], -1, [1138, 1164], [1018, 1124, 360]],
    [0, [1034, 340], 1, [1036, 1094], [1112, 1186, 266]],
    [0, [1184, 218], -1, [1156, 1182], [900, 1078, 158]],
    [0, [784, 338], 1, [786, 860], [862, 1002, 360]],
    [0, [996, 360], -1, [960, 984], [862, 950, 288], purple],
    [0, [830, 508], 1, [832, 890], [892, 1002, 456], purple],
    [0, [940, 410], 1, [942, 954], [954, 1002, 360], purple],
    [0, [466, 186], 1, [506, 538], [672, 800, 162]],
  ])
    for (const hold of [200, 70])
      for (let takeoff = first; takeoff <= last; takeoff += 4) {
        const landed = jump(level, role, latches, start, direction, takeoff, hold)
        const spot = landed && landed.left.toFixed(0) + ',' + landed.top.toFixed(0)
        assert.ok(
          landed && landed.left >= left && landed.left <= right && landed.top <= lowest + 0.01,
          'from ' + takeoff + ',' + start[1] + ' to ' + spot,
        )
      }
})

test('the pools of design 14 stop the wrong player at every take-off', () => {
  const level = design(14)
  // Start, direction and the far shore that must stay out of reach.
  for (const [role, start, direction, shore] of [
    [0, [250, 480], 1, 462],
    [0, [276, 504], 1, 462],
    [0, [340, 386], 1, 462],
    [0, [850, 338], -1, 548],
    [0, [770, 360], -1, 548],
    [0, [740, 386], -1, 548],
    [1, [396, 672], -1, 178],
    [1, [350, 657], -1, 178],
  ])
    for (let takeoff = 0; takeoff < 130; takeoff += 4)
      for (const hold of [500, 60]) {
        const landed = jump(level, role, 0, start, direction, start[0] + direction * takeoff, hold)
        const beyond = landed && (landed.left - shore) * direction > 0
        assert.ok(!beyond || landed.top < 340, 'over from ' + start + ' at ' + takeoff)
      }
})

test('Fire falls through the opening hatch of design 14 into the lava, not into the stone', () => {
  const level = design(14)
  for (let left = 918; left <= 990; left += 4) {
    const state = stage(level, 0, [left, 360])
    const [fire] = state.players
    state.latches = purple
    for (let time = 0; time < 200; time++) press(level, state, 0, 0)
    // On the ledge beside the hatch Fire stays where it is.
    assert.ok(fire.top === (left < 966 ? 456 : 360), 'from ' + left + ' to ' + fire.left)
    for (let time = 0; time < 400 && !(state.latches & blue); time++) press(level, state, 0, 1)
    assert.equal(state.latches, purple | blue)
  }
})

test('the hatch of design 14 never crushes Fire and opens again after Water left the button', () => {
  for (const place of [
    [850, 508],
    [925, 442],
    [946, 410],
    [954, 410],
  ])
    for (const delay of [0, 10, 20, 30, 40]) {
      const level = design(14)
      const game = player(level)
      const { state, leap, until } = game
      Object.assign(state, { latches: purple })
      state.platforms[0].offset = hatchTravel
      Object.assign(state.players[0], still, { left: place[0], top: place[1] })
      // Fire hops about in the opening while the hatch comes back.
      for (let time = 0; time < 300; time++) {
        if (time === delay) state.latches = 0
        game.press(0, time % 70 < 6 ? 6 : time % 90 < 60 ? 2 : 1)
      }
      if (state.players[0].top <= 360) continue
      state.latches = purple
      until(0, 1, (actor) => actor.left < 880 && actor.top === 508)
      until(0, 2, (actor) => actor.left > 885)
      leap(0, 1, [890, 950, 440, 24], true)
    }
})

test('Fire can always put a lever of design 14 right after pushing too far', () => {
  const level = design(14)
  for (const [start, channel, away] of [
    [[850, 508], blue, 880],
    [[150, 662], green, 200],
  ])
    for (let extra = 0; extra <= 120; extra += 10) {
      const state = stage(level, 0, start, purple)
      const [fire] = state.players
      const hold = (keys, done, patience = 400) => {
        for (let time = 0; time < patience && !done(); time++) press(level, state, 0, keys)
        assert.ok(done() || patience < 400, 'stuck at ' + fire.left + ',' + fire.top)
      }
      hold(1, () => state.latches & channel)
      hold(1, () => false, extra)
      hold(2, () => fire.left > away)
      // Whoever ran past the lever has thrown it back on the way out and pushes it once more.
      if (state.latches & channel) continue
      hold(1, () => state.latches & channel)
      hold(2, () => fire.left > away)
      assert.ok(state.latches & channel)
    }
})
