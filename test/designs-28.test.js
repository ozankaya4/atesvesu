// The twenty-eighth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const purple = 1 << 1
const white = 1 << 5
const purpleHatch = 0
const upperLift = 1
const lowerLift = 2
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
// Until a hatch or a lift has come to rest at one of its two ends.
const settled = ({ level, state, until }, role, index, away) =>
  until(role, 0, () => state.platforms[index].offset === (away ? level.platforms[index].travel : 0))

// Down the slope while purple is off, then up on the other side while it is on.
function pastPurpleHatch(game, role) {
  const { go, leap, until } = game
  settled(game, role, purpleHatch, false)
  until(role, 2, (actor) => actor.left > 200)
  go(role, 250)
  toPurple(game, 1 - role)
  settled(game, role, purpleHatch, true)
  go(role, 350)
  leap(role, 1, [380, 490, 102])
}
// With the lift one storey down, off it, and with its lower block the next one.
function downByLift(game, role) {
  const { go } = game
  go(role, 1150)
  toWhite(game, 1 - role)
  settled(game, role, upperLift, true)
  go(role, 1050)
  go(1 - role, 860)
  settled(game, role, lowerLift, false)
  go(role, 1150)
  toWhite(game, 1 - role)
  settled(game, role, lowerLift, true)
}
// From the upper left room to the closed gate on the right. The partner runs to the buttons.
function downToGate(game, role) {
  const { go, leap, until } = game
  pastPurpleHatch(game, role)
  downByLift(game, role)
  leap(role, -1, [1000, 1107, 202], true)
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
  settled(game, role, lowerHatch, true)
  until(role, 2, (actor) => actor.top > 620)
}
// With the wind through the lowest hatch, through the gate and up to the lower block of the lift.
function upToLift(game, role) {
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
  // The gate lets nobody past above it before purple goes off again.
  toWhite(game, 1 - role)
  leap(role, -1, [1040, 1130, 300])
  until(role, 1, (actor) => actor.left < 655)
  leap(role, -1, [580, 645, 202, 30], true)
  until(role, 2, (actor) => actor.left > 655)
  leap(role, 1, [797, 911, 130], true)
  go(role, 1150)
}
function upByLift(game, role) {
  const { go } = game
  go(1 - role, 860)
  settled(game, role, lowerLift, false)
  go(role, 1050)
  toWhite(game, 1 - role)
  settled(game, role, upperLift, true)
  go(role, 1150)
  go(1 - role, 860)
  settled(game, role, upperLift, false)
}
// Down through the purple hatch while it is on, up to the door while it is off.
function toUpperDoor(game, role, leave) {
  const { go, leap, until } = game
  go(role, 430)
  toPurple(game, 1 - role)
  until(role, 0, (actor) => actor.grounded && actor.top > 170)
  leave()
  settled(game, role, purpleHatch, false)
  until(role, 1, (actor) => actor.left < 200)
  leap(role, -1, [16, 137, 102], true)
  go(role, 54)
}

test('design 28 can be finished with every gem', () => {
  const level = design(28)
  assert.deepEqual(validate(level), [])
  const game = { level, ...player(level) }
  const { state, go, until, finish } = game
  downToGate(game, 0)
  downFromGate(game, 0)
  upToLift(game, 1)
  upByLift(game, 1)
  toUpperDoor(game, 1, () => {
    until(0, 2, (actor) => actor.left > 205)
    go(0, 64)
  })
  assert.ok(state.players.every((actor) => actor.ready))
  finish()
})

test('both players of design 28 get up and down the whole way with the help of the other', () => {
  const level = design(28)
  const game = { level, ...player(level) }
  const { state, go, until } = game
  downToGate(game, 0)
  downFromGate(game, 0)
  for (const role of [1, 0]) {
    upToLift(game, role)
    upByLift(game, role)
    toUpperDoor(game, role, () => go(1 - role, 120))
    assert.ok(state.players[role].top === 102, 'not at the top')
    downToGate(game, role)
    downFromGate(game, role)
    until(role, 0, grounded)
  }
})

test('the white blocks of design 28 are a lift, the upper one stops where the lower one was', () => {
  const { platforms } = design(28)
  const [upper, lower] = [platforms[upperLift], platforms[lowerLift]]
  assert.ok(!upper.sideways && !lower.sideways)
  assert.equal(upper.left, lower.left)
  assert.equal(upper.top + upper.travel, lower.top)
  assert.equal(lower.travel, upper.travel)
})

test('both sliding hatches of design 28 rest flush against the stone at either end', () => {
  const { platforms } = design(28)
  const [purpleOne, whiteOne] = [platforms[purpleHatch], platforms[lowerHatch]]
  assert.equal(purpleOne.left + purpleOne.width, 454)
  assert.equal(purpleOne.left + purpleOne.travel, 137)
  assert.equal(whiteOne.left + whiteOne.travel, 996)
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
    // Up through the opening that the purple hatch has left on the right.
    [[340, 175], [344, 440], 1, [442, 526, 102], [0, 10, 25], purple],
    // Off the lowered lift, out of its pit, and over the island.
    [[1180, 202], [1020, 1140], -1, [966, 1107, 202], [0], white],
    [[1184, 224], [1110, 1154], -1, [966, 1106, 202], [0]],
    [[1080, 202], [946, 990], -1, [797, 928, 146], [0, 8]],
    // Round the tip on the right and up from the third room.
    [[1184, 353], [1156, 1178], -1, [1062, 1142, 300], [0]],
    [[1184, 353], [1152, 1172], -1, [1062, 1142, 300], [6]],
    [[1000, 480], [884, 920], 1, [936, 1001, 404], [0, 12, 20]],
    // Onto the island from the left.
    [[650, 202], [682, 714], 1, [737, 911, 173], [0]],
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

test('the purple parts of design 28 close one way while they open the other', () => {
  const level = design(28)
  // Buttons, where from, which way, and how far it goes. Every try is made with and without jumping.
  for (const [active, start, direction, reached] of [
    // The way down from the door and the way up to the right, both in the first room.
    [0, [118, 102], 1, (actor) => actor.top > 175],
    [purple, [118, 102], 1, (actor) => actor.top > 175],
    [0, [345, 175], 1, (actor) => actor.left > 470],
    [purple, [345, 175], 1, (actor) => actor.left > 470],
    // Through the gate, and past it above.
    [0, [1130, 380], -1, (actor) => actor.left < 990],
    [purple, [1130, 380], -1, (actor) => actor.left < 990],
    [0, [900, 277], 1, (actor) => actor.left > 1050],
    [purple, [900, 277], 1, (actor) => actor.left > 1050],
    [0, [1080, 300], -1, (actor) => actor.left < 990],
    [purple, [1080, 300], -1, (actor) => actor.left < 990],
  ]) {
    const open = (active === purple) === (start[1] === 175 || start[1] === 380)
    let passed = false
    for (const pause of [0, 20, 35, 50])
      for (const role of [0, 1]) {
        const state = stage(level, role, start, active)
        for (let time = 0; time < 400; time++) {
          press(level, state, role, keysFor(direction) | (pause && time % pause < 10 ? 4 : 0))
          passed ||= reached(state.players[role])
        }
      }
    assert.equal(passed, open, 'from ' + start + ' with ' + active)
  }
})

test('the lift of design 28 takes everybody one storey up or down, wherever they stand on it', () => {
  const level = design(28)
  for (const role of [0, 1])
    for (const [index, deck] of level.platforms.entries())
      if (index === upperLift || index === lowerLift)
        for (const down of [true, false])
          for (let left = 1112; left <= 1186; left += 6) {
            const [start, goal] = down ? [0, deck.travel] : [deck.travel, 0]
            const state = stage(level, role, [left, deck.top + start], down ? 0 : white)
            state.latches = 0
            const actor = state.players[role]
            Object.assign(
              state.players[1 - role],
              still,
              down ? { left: 934, top: 656 } : { left: 640, top: 481 },
            )
            for (let time = 0; time < 200; time++) {
              const before = actor.left
              press(level, state, role, 0)
              assert.ok(
                actor.grounded && Math.abs(actor.top - deck.top - state.platforms[index].offset) < 0.1,
                'off the lift at ' + actor.left + ',' + actor.top,
              )
              assert.ok(Math.abs(actor.left - before) < 2, 'thrown from ' + before + ' to ' + actor.left)
            }
            assert.equal(state.platforms[index].offset, goal)
          }
})

test('the lift of design 28 waits for whoever stands in its pit and goes on when they leave', () => {
  const level = design(28)
  for (const role of [0, 1])
    for (let left = 1112; left <= 1184; left += 8) {
      const state = stage(level, role, [left, 224])
      const actor = state.players[role]
      Object.assign(state.players[1 - role], still, { left: 934, top: 656 })
      for (let time = 0; time < 200; time++) press(level, state, role, 0)
      const { offset } = state.platforms[lowerLift]
      assert.ok(actor.top === 224 && 128 + offset + 22 <= 224 - 45 + 0.1, 'pressed at ' + actor.left)
      // The partner lets go, the lift rises, and there is room to jump out.
      Object.assign(state.players[1 - role], still, { left: 640, top: 481 })
      for (let time = 0; time < 120; time++) press(level, state, role, 0)
      for (let time = 0; time < 300 && actor.left > 1080; time++)
        press(level, state, role, 1 | (time % 40 < 12 ? 4 : 0))
      assert.ok(actor.left <= 1080, 'caught at ' + actor.left + ',' + actor.top)
      Object.assign(state.players[1 - role], still, { left: 934, top: 656 })
      for (let time = 0; time < 200; time++) press(level, state, role, 0)
      assert.equal(state.platforms[lowerLift].offset, level.platforms[lowerLift].travel)
    }
})

test('the lift of design 28 pushes whoever waits too close to its shaft back onto the ledge', () => {
  const level = design(28)
  for (const role of [0, 1])
    for (const [ledge, index] of [
      [128, upperLift],
      [202, lowerLift],
    ])
      for (const keys of [0, 1, 2])
        // The lower ledge ends at 1095, and the edge of the foot still holds.
        for (let left = 1084; left <= (ledge === 202 ? 1106 : 1108); left += 2) {
          const state = stage(level, role, [left, ledge])
          const actor = state.players[role]
          Object.assign(state.players[1 - role], still, { left: 934, top: 656 })
          for (let time = 0; time < 200; time++) press(level, state, role, time < 40 ? 0 : keys)
          const where = 'from ' + left + ',' + ledge + ' with ' + keys + ' at ' + actor.left + ',' + actor.top
          assert.equal(state.platforms[index].offset, level.platforms[index].travel, where)
          assert.ok(actor.left < 1110 || keys === 2, where)
        }
})

test('a closing hatch or gate of design 28 shuts nobody in', () => {
  const level = design(28)
  const closed = (state) =>
    state.platforms.every(({ offset }) => !offset) && state.gates.every((amount) => !amount)
  const spots = [
    // On the way through each hatch, and under the gate.
    ...[345, 380, 415, 440].flatMap((left) => [90, 110, 140].map((top) => [left, top, purple])),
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
