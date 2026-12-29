// The twenty-fourth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { gateLeft } from '../public/machines.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const [first, second, third, fourth, fifth, sixth, seventh] = [90, 185, 280, 375, 470, 565, 660]
const [yellow, purple, green, red, , white] = [0, 1, 2, 3, 4, 5].map((channel) => 1 << channel)
// The openings between the storeys: which way to run, where to jump and where it leads.
const openings = {
  start: [1, 657, sixth],
  shaft: [-1, 547, sixth],
  white: [-1, 1103, fifth],
  red: [1, 107, fourth],
  hatch: [-1, 547, third],
  rightGap: [1, 657, third],
  leftGap: [1, 95, second],
  purple: [-1, 1101, second],
  lastGap: [-1, 549, first],
  yellowHatch: [1, 657, first],
}

function moves(game) {
  const { state, until, press, go } = game
  // The key stays down from the run-up until the feet are on the next floor.
  function climb(role, name) {
    const [direction, takeoff, top] = openings[name]
    const steer = direction > 0 ? 2 : 1
    const actor = state.players[role]
    if ((takeoff - actor.left) * direction < 20) go(role, takeoff - 25 * direction)
    until(role, steer, () => (actor.left - takeoff) * direction >= 0)
    press(role, steer | 4)
    until(role, steer, () => actor.grounded && actor.top === top, 200)
  }
  // Over the edge and down to the floor below.
  const drop = (role, steer, top) => {
    until(role, steer, (actor) => actor.top > top - 60)
    until(role, 0, (actor) => actor.grounded && actor.top === top)
  }
  return { ...game, climb, drop }
}

// Fire works the purple lever. The two blocks slide with it, and the space between them takes Water from
// under the opening on one side of the column to the one on the other side.
function openTheBottom({ state, until, climb, drop, go }) {
  const [fire, water] = state.players
  // The lever is thrown from its left side and back from its right one.
  const slide = (right) => {
    if (right) until(0, 2, () => state.latches & purple)
    else {
      until(0, 2, () => fire.left > 1180)
      until(0, 1, () => !(state.latches & purple))
    }
    until(0, 0, () => state.gates[2] === Number(right) && state.gates[3] === Number(right))
  }
  drop(0, 1, seventh)
  slide(true)
  drop(1, 1, seventh)
  assert.ok(water.left > 616 && water.left < 713)
  slide(false)
  assert.ok(water.left > 487 && water.left < 584 && water.top === seventh)
  climb(1, 'shaft')
  until(1, 1, () => state.latches & white)
  // The way to the green lever is free once the blocks stand on the right again.
  go(0, 1080)
  slide(true)
  drop(1, 2, seventh)
  until(1, 1, () => state.latches & green)
  go(1, 540)
  climb(1, 'shaft')
  slide(false)
  drop(1, 2, seventh)
  assert.ok(water.left > 487)
  go(0, 1080)
  slide(true)
  assert.ok(water.left > 616 && water.left < 713)
  climb(1, 'start')
  climb(1, 'white')
  slide(false)
  climb(0, 'start')
  climb(0, 'white')
  go(0, 519)
}
// One holds the red button and then the blue one, the other gets through to the second red button.
function sendAhead({ state, go, climb, wait }, ahead, behind) {
  go(ahead, 560)
  go(behind, 519)
  wait(100)
  climb(ahead, 'red')
  go(behind, 67)
  go(ahead, 935)
  wait(100)
  assert.ok(state.active & red)
}
// Up the left side, past the yellow lever and over the top to the purple button.
function climbLeft({ state, go, climb, until }, role) {
  climb(role, 'red')
  climb(role, 'hatch')
  until(role, 1, () => state.latches & yellow)
  go(role, 60)
  climb(role, 'leftGap')
  climb(role, 'lastGap')
}
function climbRight({ climb }, role) {
  climb(role, 'rightGap')
  climb(role, 'purple')
  climb(role, 'yellowHatch')
}
// Over the column, with the gap on one side and the open yellow hatch on the other.
function overColumn({ state, go, until, press }, role, direction) {
  const steer = direction > 0 ? 2 : 1
  const actor = state.players[role]
  const jumpAt = (spot) => {
    until(role, steer, () => actor.grounded && (actor.left - spot) * direction >= 0)
    press(role, steer | 4)
    until(role, steer, () => actor.grounded, 200)
    assert.ok(actor.top <= first + 22, 'fell at ' + actor.left)
  }
  go(role, direction > 0 ? 400 : 800)
  jumpAt(direction > 0 ? 458 : 734)
  jumpAt(612)
  until(role, steer, () => actor.top === first && (actor.left - (direction > 0 ? 738 : 459)) * direction > 0)
}

// Back down on the right side, while the partner stands on the purple button.
function descend({ go, drop }, role, spot) {
  drop(role, 1, second)
  drop(role, 2, third)
  drop(role, 1, fourth)
  go(role, spot)
}
function leaveTogether({ go, finish }, level) {
  for (const role of [0, 1]) go(role, level.exits[role].left)
  finish()
}

test('design 24 can be finished with every gem', () => {
  const level = design(24)
  assert.deepEqual(validate(level), [])
  const game = moves(player(level))
  const { go } = game
  openTheBottom(game)
  sendAhead(game, 1, 0)
  climbLeft(game, 0)
  overColumn(game, 0, 1)
  go(0, 1039)
  go(0, 900)
  climbRight(game, 1)
  // Water holds the button now, and Fire fetches the last gem from below.
  go(1, 1122)
  go(1, 900)
  descend(game, 0, 1036)
  climbRight(game, 0)
  overColumn(game, 0, -1)
  overColumn(game, 1, -1)
  leaveTogether(game, level)
})

test('design 24 can also be finished with every gem when Water takes the left side', () => {
  const level = design(24)
  const game = moves(player(level))
  const { go, drop, climb, wait } = game
  openTheBottom(game)
  sendAhead(game, 0, 1)
  go(0, 1036)
  go(0, 935)
  wait(100)
  climbLeft(game, 1)
  overColumn(game, 1, 1)
  go(1, 1122)
  go(1, 900)
  climbRight(game, 0)
  go(0, 1039)
  go(0, 900)
  descend(game, 1, 839)
  climbRight(game, 1)
  overColumn(game, 1, -1)
  // Fire goes down on the left for the two gems there and up again through the gaps.
  overColumn(game, 0, -1)
  drop(0, 2, second)
  go(0, 329)
  drop(0, 1, third)
  go(0, 197)
  climb(0, 'leftGap')
  climb(0, 'lastGap')
  leaveTogether(game, level)
})

const still = { horizontal: 0, velocity: 0, grounded: true }
// Both players stand anywhere, with these levers thrown and the hatches of these colours open.
function stage(spots, latches = 0, open = 0) {
  const level = design(24)
  const state = begin(level)
  for (const [role, [left, top]] of Object.entries(spots))
    Object.assign(state.players[role], still, { left, top })
  state.latches = latches
  for (const [index, { channel, travel }] of level.platforms.entries())
    if ((latches | open) & (1 << channel)) state.platforms[index].offset = travel
  for (const [index, { channel }] of level.gates.entries()) state.gates[index] = (latches >> channel) & 1
  for (const [index, pad] of level.pads.entries()) {
    if (pad.lever && latches & (1 << pad.channel)) state.levers[index] = state.switches[index] = -pad.rest
    if (!pad.lever && open & (1 << pad.channel)) state.loads[index] = 18
  }
  const tick = (role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
  return { level, state, tick }
}
const buttons = {
  [red]: [
    [519, fifth],
    [935, fourth],
  ],
  [purple]: [[900, first]],
}
// The colour of each opening, and the floor from which it is climbed.
const ways = {
  start: [0, seventh],
  shaft: [0, seventh],
  white: [white, sixth],
  red: [red, fifth],
  hatch: [red, fourth],
  rightGap: [0, fourth],
  leftGap: [0, third],
  purple: [purple, third],
  lastGap: [0, second],
  yellowHatch: [yellow, second],
}
const holderFor = (color, top) =>
  (
    buttons[color] || [
      [1185, seventh],
      [300, first],
    ]
  ).find((spot) => spot[1] !== top)

test('every opening of design 24 can be climbed with the key held down and an early or late jump', () => {
  for (const [name, [direction, takeoff, goal]] of Object.entries(openings)) {
    const [color, floor] = ways[name]
    const steer = direction > 0 ? 2 : 1
    for (const role of [0, 1])
      for (let early = -14; early <= 14; early += 2)
        for (const runUp of [20, 90]) {
          // The run-up ends at the outer wall or at the column.
          const [from, to] = takeoff < 584 ? [16, 572] : [628, 1184]
          const start = Math.max(from, Math.min(to, takeoff - direction * runUp))
          const spots = { [role]: [start, floor], [1 - role]: holderFor(color, floor) }
          const { state, tick } = stage(spots, color & (white | yellow), color & (red | purple))
          const actor = state.players[role]
          let pressed = false
          for (let time = 0; time < 260 && !(actor.grounded && actor.top === goal); time++) {
            const jump = !pressed && (actor.left - takeoff - early) * direction >= 0
            pressed ||= jump
            tick(role, steer | (jump ? 4 : 0))
          }
          assert.equal(actor.top, goal, [name, role, early, runUp, state.dead].join(' '))
        }
  }
})

test('a hatch of design 24 that is let go never catches or traps the climber', () => {
  for (const name of ['red', 'hatch', 'purple', 'white']) {
    const [direction, takeoff, goal] = openings[name]
    const [color, from] = ways[name]
    const steer = direction > 0 ? 2 : 1
    const role = name === 'white' ? 0 : 1
    for (let release = 0; release < 170; release += 3) {
      const spots = { [role]: [takeoff - direction * 40, from], [1 - role]: holderFor(color, from) }
      const { state, tick } = stage(spots, color & white, color & (red | purple))
      const actor = state.players[role]
      let pressed = false
      for (let time = 0; time < 500; time++) {
        if (time === release) {
          Object.assign(state.players[1 - role], still, { left: 1185, top: seventh })
          state.latches = 0
        }
        const jump = !pressed && (actor.left - takeoff) * direction >= 0
        pressed ||= jump
        // The climber lets go of the key on the upper floor, or below when the way was shut already.
        const done = actor.grounded && (actor.top === goal || (pressed && !jump && actor.top === from))
        tick(role, done ? 0 : steer | (jump ? 4 : 0))
        assert.ok(state.dead < 0, name + ' caught the climber after ' + release)
      }
      assert.ok([goal, from].includes(actor.top), name + ' holds the climber at ' + actor.top)
      const shut = state.platforms.every(({ offset }) => offset === 0)
      assert.ok(shut, name + ' stays open after ' + release)
    }
  }
})

// Both in the upper left room would reach no button any more, and both in the rooms on the right neither.
test('whoever lets go of the red button of design 24 cannot slip through behind the climber', () => {
  for (const role of [0, 1])
    for (let leave = -60; leave <= 120; leave += 4)
      for (const early of [-10, 0, 10]) {
        const spots = { [role]: [30, fifth], [1 - role]: [519, fifth] }
        const { level, state } = stage(spots, purple | green | white, red)
        const climber = state.players[role]
        const holder = state.players[1 - role]
        let jumped = false
        let followed = false
        for (let time = 0; time < 640; time++) {
          let climb = 0
          if (time >= 70 && !(climber.grounded && climber.top === fourth)) {
            const jump = !jumped && climber.left >= 107 + early
            jumped ||= jump
            climb = 2 | (jump ? 4 : 0)
          }
          const follow = !followed && holder.left <= 120
          followed ||= follow
          const walk = time >= 105 + leave ? 1 | (follow ? 4 : 0) : 0
          advance(level, state, role ? [walk, climb] : [climb, walk])
          assert.equal(state.dead, -1, ['lost', role, leave, early].join(' '))
          assert.ok(Math.max(climber.top, holder.top) > fourth, ['both up', role, leave, early].join(' '))
        }
      }
})

test('a partner who keeps hopping below a hatch of design 24 does not hold it open for both', () => {
  // The red hatch with Fire and then Water on the button, and the purple one with the holder dropping down.
  for (const role of [0, 1])
    for (const spot of [75, 90, 122, 150])
      for (const period of [2, 9, 20]) {
        const spots = { [role]: [spot, fifth], [1 - role]: [519, fifth] }
        const { level, state } = stage(spots, purple | green | white, red)
        const holder = state.players[1 - role]
        for (let time = 0; time < 420 && state.dead < 0; time++) {
          const hop = time % period < period / 2 ? 4 : 0
          const walk = holder.left > 125 ? 1 : 1 | (time % 2 ? 4 : 0)
          advance(level, state, role ? [walk, hop] : [hop, walk])
          assert.ok(holder.top > fourth, ['slipped through', role, spot, period].join(' '))
        }
      }
  for (const role of [0, 1])
    for (const spot of [1050, 1082, 1115])
      for (const period of [2, 9, 20]) {
        const spots = { [role]: [spot, third], [1 - role]: [900, first] }
        const { level, state } = stage(spots, yellow | purple | green | white, purple)
        const holder = state.players[1 - role]
        for (let time = 0; time < 520 && state.dead < 0; time++) {
          const hop = time % period < period / 2 ? 4 : 0
          const walk = holder.top < 150 ? 1 : 2
          advance(level, state, role ? [walk, hop] : [hop, walk])
          assert.ok(holder.top <= second + 45, ['slipped through', role, spot, period].join(' '))
        }
      }
})

test('the closed hatches of design 24 carry both players, and nobody gets through one alone', () => {
  for (const { left, width, top } of design(24).platforms)
    for (const role of [0, 1])
      for (const direction of [1, -1])
        for (const jumps of [false, true]) {
          // The upper red hatch and the yellow one end at the column.
          const [from, to] =
            left < 600 ? [Math.max(14, left - 40), Math.min(570, left + width + 40)] : [630, 1186]
          const start = direction > 0 ? Math.max(from, left - 40) : Math.min(to, left + width + 40)
          const { state, tick } = stage({ [role]: [start, top], [1 - role]: [700, seventh] })
          const actor = state.players[role]
          const goal = direction > 0 ? Math.min(to, left + width + 30) : Math.max(from, left - 30)
          for (let time = 0; time < 300 && (goal - actor.left) * direction > 2; time++)
            tick(role, (direction > 0 ? 2 : 1) | (jumps && time % 50 < 8 ? 4 : 0))
          const where = [left, role, direction, jumps, actor.left, actor.top].join(' ')
          assert.ok(state.dead < 0 && Math.abs(goal - actor.left) < 6 && actor.top <= top + 0.01, where)
        }
  // From the red button to the open hatch, and from the purple one down to its hatch.
  for (const [from, turns, color, latches, limit] of [
    [[519, fifth], [[1, 105, 4]], red, 0, fourth],
    [
      [900, first],
      [
        [1, 690, 0],
        [2, 1190, 0],
      ],
      purple,
      yellow,
      second,
    ],
  ])
    for (let early = -30; early <= 30; early += 6) {
      const { state, tick } = stage({ 0: from, 1: [700, seventh] }, latches, color)
      const [actor] = state.players
      for (let time = 0; time < 30; time++) tick(0, 0)
      for (const [steer, spot, jump] of turns) {
        const way = steer === 2 ? 1 : -1
        let pressed = false
        for (let time = 0; time < 500 && state.dead < 0; time++) {
          const there = (actor.left - spot - early) * way >= 0
          if (there && !jump && actor.grounded && actor.top > from[1] + 60) break
          tick(0, steer | (there && jump && !pressed ? 4 : 0))
          pressed ||= there
        }
      }
      if (color === red) assert.ok(actor.top > limit, 'alone up to ' + actor.top)
      else assert.ok(state.dead === 0 || actor.top <= limit, 'alone down to ' + actor.top)
    }
})

test('the purple lever of design 24 opens its gates, but the purple hatch answers to the button alone', () => {
  const { state, tick } = stage({ 0: [640, seventh], 1: [880, first] }, purple)
  for (let time = 0; time < 200; time++) tick(1, 0)
  assert.deepEqual([state.gates[2], state.gates[3], state.platforms[1].offset], [1, 1, 0])
  for (let time = 0; time < 200; time++) tick(1, state.players[1].left < 900 ? 2 : 0)
  assert.equal(state.platforms[1].offset, design(24).platforms[1].travel)
})

test('whoever falls through the yellow hatch of design 24 hops back over the column from below', () => {
  for (const role of [0, 1])
    for (let spot = 632; spot < 690; spot += 6) {
      const { state, tick } = stage({ [role]: [spot, second], [1 - role]: [1100, first] }, yellow)
      const actor = state.players[role]
      for (let time = 0; time < 60; time++) tick(role, 1)
      assert.equal(actor.top, second)
      for (let time = 0; time < 200 && actor.left > 560; time++) tick(role, time ? 1 : 5)
      assert.ok(actor.left < 584, 'held at ' + actor.left)
    }
})

test('both ways over the column of design 24 leave time for the two jumps', () => {
  for (const direction of [1, -1])
    for (const early of [-6, 0, 6])
      for (const late of [-8, 0, 8]) {
        const start = direction > 0 ? 330 : 850
        const { state, tick } = stage({ 0: [start, first], 1: [1100, first] }, yellow)
        const [actor] = state.players
        const spots = [(direction > 0 ? 464 : 734) + early, (direction > 0 ? 617 : 609) + late]
        const steer = direction > 0 ? 2 : 1
        for (let time = 0; time < 400 && actor.top <= first + 22; time++) {
          const jump = spots.length && actor.grounded && (actor.left - spots[0]) * direction >= 0
          if (jump) spots.shift()
          tick(0, steer | (jump ? 4 : 0))
          if (!spots.length && actor.grounded && Math.abs(actor.left - 600) > 145) break
        }
        assert.equal(actor.top, first, [direction, early, late].join(' '))
      }
})

test('the two blocks of design 24 slide together, the left one to where the right one stood', () => {
  const { state, tick } = stage({ 0: [1000, seventh], 1: [860, sixth] })
  const { gates } = design(24)
  const places = () => [2, 3].map((index) => gateLeft(gates[index], state.gates[index]))
  assert.deepEqual(places(), [471, 600])
  while (!(state.latches & purple)) tick(0, 2)
  for (let time = 0; time < 120; time++) {
    tick(0, 0)
    const [left, right] = places()
    assert.ok(Math.abs(right - left - 129) < 0.001)
  }
  assert.deepEqual(places(), [600, 729])
})

test('nobody gets past the blocks of design 24 alone, and the chamber takes everyone along', () => {
  // From either room, whatever the keys and however the partner throws the lever, nobody changes sides
  // unless they stood between the blocks.
  for (const role of [0, 1])
    for (const [spot, thrown] of [
      [400, 0],
      [660, 0],
      [560, purple],
      [780, purple],
    ])
      for (let seed = 1; seed <= 12; seed++) {
        const { level, state } = stage({ [role]: [spot, seventh], [1 - role]: [1000, sixth] }, thrown)
        const actor = state.players[role]
        const between = thrown ? 0 : 1
        const side = Math.sign(spot - gateLeft(level.gates[2 + between], state.gates[2 + between]))
        let random = seed * 7919
        let keys = 0
        for (let time = 0; time < 500; time++) {
          random = (random * 16807) % 2147483647
          if (time % 12 === 0) keys = [1, 2, 5, 6, 0, side > 0 ? 1 : 2][random % 6]
          if (time % 90 === 20) state.latches ^= purple
          advance(level, state, role ? [0, keys] : [keys, 0])
          if (actor.top < 588) break
          const block = gateLeft(level.gates[2 + between], state.gates[2 + between])
          assert.ok((actor.left - block) * side >= 28 - 0.7, [role, spot, seed, time, actor.left].join(' '))
        }
      }
  for (const role of [0, 1])
    for (let spot = 499; spot <= 572; spot += 6)
      for (const keys of [0, 1, 2]) {
        const { level, state } = stage({ [role]: [spot, seventh], [1 - role]: [1000, sixth] })
        const actor = state.players[role]
        for (const [latches, from, to] of [
          [purple, 616, 713],
          [0, 487, 584],
        ]) {
          state.latches = latches
          for (let time = 0; time < 160; time++) advance(level, state, role ? [0, keys] : [keys, 0])
          assert.equal(actor.top, seventh)
          assert.ok(actor.left >= from + 11.9 && actor.left <= to - 11.9, [spot, keys, actor.left].join(' '))
        }
      }
})
