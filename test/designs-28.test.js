// The twenty-eighth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const purple = 1 << 1
const white = 1 << 5
const purpleHatch = 0
const upperHatch = 1
const middleHatch = 2
const lowerHatch = 3

const grounded = (actor) => actor.grounded
// Left with the wind to the ledge of Fire's door, over its edge and back in below it to the purple button.
function toPurple({ state, go, until }, role) {
  if (state.players[role].top < 640 || state.players[role].left > 130) {
    until(role, 1, (actor) => actor.left < 100)
    if (state.players[role].top < 520) until(role, 2, (actor) => actor.left > 120)
    until(role, 1, (actor) => actor.top > 640 && actor.grounded)
  }
  go(role, 52)
  assert.ok(state.active & purple)
}
// The fans carry everybody over the middle who just holds the arrow key.
function toWhite({ state, go }, role) {
  go(role, 934)
  assert.ok(state.active & white)
}
const opened = ({ level, state, until }, role, index) =>
  until(role, 0, () => state.platforms[index].offset === level.platforms[index].travel)

// From the upper left room to the closed gate on the right. The partner runs to the buttons.
function downToGate(game, role) {
  const { go, leap, until } = game
  toPurple(game, 1 - role)
  opened(game, role, purpleHatch)
  go(role, 350)
  leap(role, 1, [380, 490, 102])
  go(role, 1150)
  toWhite(game, 1 - role)
  until(role, 2, (actor) => actor.top === 216 && actor.grounded)
  leap(role, -1, [1000, 1107, 200], true)
  leap(role, -1, [797, 911, 130], true)
  go(role, 585)
  until(role, 2, (actor) => actor.top > 340 && actor.grounded)
  go(role, 1060)
}
// Through the gate and the lowest hatch. Whoever holds the key crosses the wind and comes down beside the wall.
function downFromGate(game, role) {
  const { go, until } = game
  toPurple(game, 1 - role)
  until(role, 1, (actor) => actor.left < 915)
  go(role, 1140)
  toWhite(game, 1 - role)
  opened(game, role, lowerHatch)
  until(role, 2, (actor) => actor.top > 620)
}
// With the wind through the lowest hatch, through the gate and up to the place below the two others.
function upToHatches(game, role) {
  const { go, leap, until } = game
  until(role, 2, (actor) => actor.left > 1000)
  toWhite(game, 1 - role)
  until(role, 2, (actor) => actor.left > 1130)
  until(role, 0, (actor) => actor.top < 506)
  until(role, 1, (actor) => actor.left < 1010 && actor.grounded)
  go(role, 915)
  toPurple(game, 1 - role)
  leap(role, 1, [960, 1000, 380])
  go(role, 1155)
  leap(role, -1, [1040, 1130, 300])
  until(role, 1, (actor) => actor.left < 655)
  leap(role, -1, [580, 645, 202, 30], true)
  until(role, 2, (actor) => actor.left > 655)
  leap(role, 1, [797, 911, 130], true)
  go(role, 1160)
}
function upFromHatches(game, role) {
  const { go, leap, until } = game
  toWhite(game, 1 - role)
  opened(game, role, middleHatch)
  leap(role, -1, [1060, 1140, 128])
  go(role, 1125)
  leap(role, -1, [1040, 1110, 54])
  go(role, 420)
  toPurple(game, 1 - role)
  opened(game, role, purpleHatch)
  until(role, 1, (actor) => actor.left < 200)
  leap(role, -1, [16, 137, 103], true)
  go(role, 54)
}

test('design 28 can be finished with every gem', () => {
  const level = design(28)
  assert.deepEqual(validate(level), [])
  const game = { level, ...player(level) }
  const { state, go, until, finish } = game
  downToGate(game, 0)
  downFromGate(game, 0)
  upToHatches(game, 1)
  upFromHatches(game, 1)
  until(0, 2, (actor) => actor.left > 205)
  go(0, 64)
  assert.ok(state.players.every((actor) => actor.ready))
  finish()
})

test('both players of design 28 get up and down the whole way with the help of the other', () => {
  const level = design(28)
  const game = { level, ...player(level) }
  const { state, until } = game
  downToGate(game, 0)
  downFromGate(game, 0)
  for (const role of [1, 0]) {
    upToHatches(game, role)
    upFromHatches(game, role)
    assert.ok(state.players[role].top === 103, 'not at the top')
    downToGate(game, role)
    downFromGate(game, role)
    until(role, 0, grounded)
  }
})

const still = { horizontal: 0, velocity: 0, grounded: true }
// One player anywhere, the other out of the way, with the hatches and the gate of some buttons already open.
function stage(level, role, [left, top], active = 0) {
  const state = begin(level)
  state.latches = state.active = active
  for (const [index, deck] of level.platforms.entries())
    if (active & (1 << deck.channel)) state.platforms[index].offset = deck.travel
  for (const [index, gate] of level.gates.entries()) state.gates[index] = (active >> gate.channel) & 1
  Object.assign(state.players[role], still, { left, top })
  Object.assign(state.players[1 - role], still, top > 450 ? { left: 250, top: 224 } : { left: 640, top: 481 })
  return state
}
const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
const keysFor = (direction) => (direction > 0 ? 2 : direction < 0 ? 1 : 0)

// Run to a point, jump and steer from then on, or a little later. Tells where the feet come down.
function jump(level, role, active, start, takeoff, steer, late) {
  const state = stage(level, role, start, active)
  const actor = state.players[role]
  const run = Math.sign(takeoff - start[0])
  let since = 0
  for (let time = 0; time < 500; time++) {
    if (since || (actor.grounded && (actor.left - takeoff) * run >= 0)) since++
    const keys = since ? keysFor(since > late ? steer : 0) : keysFor(run)
    press(level, state, role, keys | (since && since < 12 ? 4 : 0))
    assert.ok(state.dead < 0)
    if (since > 4 && actor.grounded) return actor
  }
  return actor
}

test('every jump that design 28 asks for forgives an early or a late take-off', () => {
  const level = design(28)
  // Start, first and last take-off, direction, landing from, to and lowest feet, delays of steering, buttons.
  for (const [start, [first, last], steer, [left, right, lowest], delays, active = 0] of [
    // Through the purple hatch, from the slope or from the flat stone.
    [[230, 224], [306, 338], 1, [368, 500, 102], [0], purple],
    [[340, 175], [342, 362], 1, [368, 500, 102], [0, 25], purple],
    // From the right wall over the island.
    [[1180, 216], [1108, 1140], -1, [966, 1107, 200], [0]],
    [[1080, 200], [946, 990], -1, [797, 928, 146], [0, 8]],
    // Round the tip on the right and up from the third room.
    [[1184, 353], [1156, 1178], -1, [1062, 1142, 300], [0]],
    [[1184, 353], [1152, 1172], -1, [1062, 1142, 300], [6]],
    [[1000, 480], [884, 920], 1, [936, 1001, 404], [0, 12, 20]],
    // Onto the island from the left.
    [[650, 202], [682, 714], 1, [737, 911, 173], [0]],
    // Up through the two white hatches.
    [[1110, 216], [1152, 1180], -1, [1029, 1140, 128], [0, 10], white],
    [[1050, 128], [1112, 1136], -1, [1000, 1110, 54], [0], white],
    [[1050, 128], [1110, 1124], -1, [1000, 1110, 54], [0, 10], white],
    // Up to Water's door.
    [[260, 224], [152, 205], -1, [16, 149, 103], [0, 6]],
  ])
    for (const role of [0, 1])
      for (const late of delays)
        for (let takeoff = first; takeoff <= last; takeoff += 2) {
          const landed = jump(level, role, active, start, takeoff, steer, late)
          assert.ok(
            landed.grounded && landed.left >= left && landed.left <= right && landed.top <= lowest + 0.01,
            'from ' + takeoff + ',' + start[1] + ' after ' + late + ' to ' + landed.left + ',' + landed.top,
          )
        }
})

test('whoever leaves the ledge of the lower door of design 28 gets down to the purple button by turning back', () => {
  const level = design(28)
  for (const role of [0, 1])
    for (let turn = 121; turn <= 154; turn += 3) {
      const state = stage(level, role, [60, 504])
      const actor = state.players[role]
      let turned = false
      for (let time = 0; time < 700 && !(actor.grounded && actor.top > 640); time++) {
        turned ||= actor.left >= turn
        press(level, state, role, turned ? 1 : 2)
      }
      assert.ok(
        actor.grounded && actor.top > 640,
        'still at ' + actor.left + ',' + actor.top + ' from ' + turn,
      )
    }
})

test('the lowest hatch of design 28 lets everybody down who holds the key, with or without a jump', () => {
  const level = design(28)
  for (const role of [0, 1])
    for (const takeoff of [0, 1040, 1055, 1070, 1085]) {
      const state = stage(level, role, [1000, 480], white)
      const actor = state.players[role]
      let since = 0
      for (let time = 0; time < 300 && !(actor.grounded && actor.top > 640); time++) {
        if (since || (takeoff && actor.left >= takeoff)) since++
        press(level, state, role, 2 | (since && since < 12 ? 4 : 0))
      }
      assert.ok(actor.top > 640, 'still at ' + actor.left + ',' + actor.top + ' from ' + takeoff)
      // And away from the wall again, against the wind.
      for (let time = 0; time < 300 && actor.left > 950; time++) press(level, state, role, 1)
      assert.ok(actor.left <= 950 && actor.top > 640, 'caught at ' + actor.left + ',' + actor.top)
    }
})

test('the wind below the lowest hatch of design 28 lifts everybody up who lets go anywhere above the fan', () => {
  const level = design(28)
  for (const role of [0, 1])
    for (let release = 1107; release <= 1158; release += 3) {
      const state = stage(level, role, [948, 660], white)
      const actor = state.players[role]
      for (let time = 0; time < 300 && actor.left < release; time++) press(level, state, role, 2)
      for (let time = 0; time < 90; time++) press(level, state, role, 0)
      for (let time = 0; time < 200 && actor.left > 1000; time++) press(level, state, role, 1)
      assert.ok(
        actor.grounded && actor.top === 480,
        'at ' + actor.left + ',' + actor.top + ' from ' + release,
      )
    }
})

test('whoever holds the right arrow key flies from the purple to the white button of design 28 and past it', () => {
  const level = design(28)
  for (const role of [0, 1]) {
    const state = stage(level, role, [52, 660])
    const actor = state.players[role]
    let time = 0
    while (actor.left < 934 && time++ < 900) press(level, state, role, 2)
    assert.ok(actor.left >= 934, 'stuck at ' + actor.left + ',' + actor.top)
  }
})

test('nobody of design 28 slips through the lowest hatch alone after leaving the white button', () => {
  const level = design(28)
  // The partner stands above the hatch, or still floats in its opening.
  for (const partner of [
    { left: 940, top: 480 },
    { left: 1120, top: 560, grounded: false },
    { left: 1150, top: 540, grounded: false },
  ])
    for (let hop = 0; hop <= 90; hop += 10)
      for (const turn of [100, 130, 160, 400]) {
        const state = begin(level)
        Object.assign(state.players[0], still, { left: 948, top: 660 })
        Object.assign(state.players[1], still, partner)
        state.active = white
        state.platforms[lowerHatch].offset = level.platforms[lowerHatch].travel
        for (let time = 0; time < 300; time++) {
          const [actor] = state.players
          advance(level, state, [(time < turn ? 2 : 1) | (time >= hop && time < hop + 30 ? 4 : 0), 0])
          assert.ok(actor.left < 1000 || actor.top > 560, 'above at ' + actor.left + ',' + actor.top)
        }
      }
})

test('a closing hatch or gate of design 28 shuts nobody in', () => {
  const level = design(28)
  const closed = (state) =>
    state.platforms.every(({ offset }) => !offset) && state.gates.every((amount) => !amount)
  const spots = [
    // On the way through each hatch, and under the gate.
    ...[305, 330, 355].flatMap((left) => [90, 110, 140].map((top) => [left, top, purple])),
    ...[1112, 1150, 1184].flatMap((left) => [60, 100, 140, 170].map((top) => [left, top, white])),
    ...[1110, 1140, 1184].flatMap((left) => [520, 545, 570, 600].map((top) => [left, top, white])),
    ...[992, 1010, 1017, 1024, 1042].map((left) => [left, 380, purple]),
  ]
  for (const role of [0, 1])
    for (const [left, top, active] of spots)
      for (const keys of [0, 1, 2]) {
        const state = stage(level, role, [left, top], active)
        state.latches = 0
        Object.assign(state.players[role], { grounded: false, grace: 0 })
        for (let time = 0; time < 700; time++) press(level, state, role, time < 40 ? keys : 0)
        const actor = state.players[role]
        const where = left + ',' + top + ' with ' + keys + ' to ' + actor.left + ',' + actor.top
        // Idle at the edge of the wind below the lowest hatch somebody may keep it from closing.
        if (top < 500) assert.ok(closed(state), 'open: ' + where)
        // Below the lowest hatch, on firm stone, or on top of a hatch. Never between.
        const flying = actor.left > 1100 && actor.top > 520
        assert.ok(actor.grounded || flying || actor.sliding, 'hanging: ' + where)
      }
})
