// The fifteenth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance, actorRadius } from '../public/physics.js'
import { swingPin } from '../public/machines.js'
import { design, player } from './play.js'

const width = 1200
const block = { middle: 413, top: 582 }
const boards = [
  { middle: 484, top: 526 },
  { middle: 600, top: 500 },
  { middle: 716, top: 526 },
]
const exitTop = 672
// The level is the same on both sides, so every place is given as Fire on the left meets it.
const seenFrom = (role, left) => (role ? width - left : left)
// 1 leads from the own wall towards the middle, -1 back.
const steer = (role, way) => ((role ? -way : way) > 0 ? 2 : 1)

// Over both slopes to the opening, then down the partner's side: over the pool, over the tip and down the shaft.
function descend({ until }, role) {
  const other = 1 - role
  const inward = steer(role, 1)
  // Below the opening everything is given as the partner meets it, whose wall lies straight ahead.
  const outward = steer(other, -1)
  const back = steer(other, 1)
  const beyond = (left) => (actor) => seenFrom(role, actor.left) >= left
  const before = (left) => (actor) => seenFrom(other, actor.left) <= left
  until(role, inward, beyond(276))
  until(role, inward | 4, beyond(300))
  until(role, inward, beyond(478))
  until(role, inward | 4, beyond(490))
  until(role, inward, (actor) => actor.top === 302 && actor.grounded)
  until(role, outward, before(470))
  until(role, outward | 4, before(395))
  until(role, outward, before(210))
  until(role, outward | 4, before(145))
  until(role, outward, (actor) => actor.grounded && actor.top > 380)
  until(role, back, (actor) => actor.top > 480)
  until(role, outward, (actor) => actor.top > 625)
  until(role, back, (actor) => seenFrom(other, actor.left) >= 290)
}
// From the block of the partner over all three boards to the own one, given as the own side meets it.
// Each own stone hangs over the half of its board that is nearer to the own door. The last number tells
// which one must be taken by the time the jump lands.
const passage = [
  [-1, { middle: width - block.middle, top: block.top }, 25, 1],
  [-1, { middle: 712, top: 526 }, 18, 24],
  [-1, { middle: 596, top: 500 }, 18, 24, 687],
  [-1, { middle: 480, top: 526 }, 18, 24, 571],
  [-1, block, 34, 1, 455],
]
// Over the passage to the own side and on to the own door.
function crossOver({ state, press, until }, level, role) {
  for (const keys of outing(level, state, role, 0, passage)) press(role, keys)
  until(role, steer(role, -1), (actor) => seenFrom(role, actor.left) < 110 || state.finishedAt)
}

test('design 15 can be finished with every gem', () => {
  const level = design(15)
  assert.deepEqual(validate(level), [])
  const game = player(level)
  const { state, finish } = game
  descend(game, 0)
  descend(game, 1)
  // Both are down now, but six stones hang over the poison, two above the steps and one beside each door.
  const missing = level.gems.filter((gem, index) => !(state.found & (1 << index)))
  assert.equal(missing.filter((gem) => gem.left > 442 && gem.left < 758 && gem.top > 400).length, 6)
  assert.equal(missing.length, 10)
  crossOver(game, level, 0)
  assert.ok(!state.finishedAt)
  crossOver(game, level, 1)
  finish()
})

const still = { horizontal: 0, velocity: 0, grounded: true }
function stage(level, role, [left, top], partner = [seenFrom(1 - role, 100), exitTop]) {
  const state = begin(level)
  Object.assign(state.players[role], still, { left, top })
  Object.assign(state.players[1 - role], still, { left: partner[0], top: partner[1] })
  return state
}
const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
// Run, take off at a point and steer on for some ticks. Tells where the feet come down.
function jump(level, role, start, direction, takeoff, hold) {
  const state = stage(level, role, start)
  const actor = state.players[role]
  const ahead = direction > 0 ? 2 : 1
  let since = 0
  for (let time = 0; time < 600; time++) {
    if (since || (actor.grounded && (actor.left - takeoff) * direction >= 0)) since++
    press(level, state, role, (since <= hold ? ahead : 0) | (since && since < 10 ? 4 : 0))
    if (state.dead >= 0) return null
    if (since > 4 && actor.grounded) return { left: actor.left, top: actor.top, found: state.found }
  }
  return null
}

test('every jump that design 15 asks for forgives an early or a late take-off', () => {
  const level = design(15)
  // Start, direction, first and last take-off, landing from, to, and the lowest feet.
  for (const [name, start, direction, [first, last], [left, right, lowest]] of [
    ['out of the valley', [250, 206], 1, [300, 390], [394, 660, 302]],
    ['over the tip', [250, 326], -1, [160, 200], [16, 112, 470]],
    ['onto the step or the block', [230, 672], 1, [270, 316], [328, 442, 626]],
    ['from the step onto the block', [332, 626], 1, [334, 340], [384, 530, 582]],
  ])
    for (const role of [0, 1])
      for (const hold of [200, 60])
        for (let takeoff = first; takeoff <= last; takeoff += 3) {
          const way = role ? -direction : direction
          const from = [seenFrom(role, start[0]), start[1]]
          const landed = jump(level, role, from, way, seenFrom(role, takeoff), hold)
          const spot = landed && seenFrom(role, landed.left)
          assert.ok(
            landed && spot >= left && spot <= right && landed.top <= lowest + 0.01,
            name + ' at ' + takeoff + ' to ' + spot + ',' + landed?.top,
          )
        }
})

test('every gem on the way down in design 15 can be taken from many take-off points', () => {
  const level = design(15)
  // Start, direction, first and last take-off, how long to steer on, and the gem.
  const above = [
    ['above the valley', [330, 206], -1, [210, 330], 200, [240, 142]],
    ['beside the opening', [430, 156], 1, [404, 540], 200, [556, 156]],
  ]
  // The pool here belongs to the partner, so only a jump over it counts.
  const below = [
    ['above the pool', [590, 302], -1, [431, 500], 200, [380, 278]],
    ['above the shaft, from the ledge', [250, 326], -1, [198, 222], 60, [84, 228]],
    ['above the shaft, from the slope', [250, 326], -1, [156, 192], 34, [84, 228]],
    ['in the shaft', [30, 420], 1, [36, 104], 200, [176, 446]],
    ['above the step', [230, 672], 1, [240, 312], 200, [330, 586]],
  ]
  for (const role of [0, 1])
    // Above the opening the stones lie on the own side, below it on the side of the partner.
    for (const [side, places] of [
      [role, above],
      [1 - role, below],
    ])
      for (const [name, start, direction, [first, last], hold, [left, top]] of places) {
        const index = level.gems.findIndex(
          (gem) => gem.left === seenFrom(side, left) && gem.top === top && gem.role === role,
        )
        assert.ok(index >= 0, 'no gem ' + name)
        for (let takeoff = first; takeoff <= last; takeoff += 3) {
          const way = side ? -direction : direction
          const from = [seenFrom(side, start[0]), start[1]]
          const landed = jump(level, role, from, way, seenFrom(side, takeoff), hold)
          assert.ok(landed && landed.found & (1 << index), name + ' missed from ' + takeoff)
        }
      }
})

test('whoever comes down the wrong side of design 15 can jump the pool there', () => {
  const level = design(15)
  // From the hill outwards and from the outer ledge back to the hill.
  for (const [start, direction, [first, last], beyond] of [
    [[590, 302], -1, [440, 500], 328],
    [[220, 326], 1, [284, 330], 432],
  ])
    for (const role of [0, 1])
      for (let takeoff = first; takeoff <= last; takeoff += 3) {
        const mirrored = (left) => seenFrom(1 - role, left)
        const landed = jump(
          level,
          role,
          [mirrored(start[0]), start[1]],
          role ? direction : -direction,
          mirrored(takeoff),
          200,
        )
        assert.ok(
          landed && (mirrored(landed.left) - beyond) * direction >= 0,
          'player ' + role + ' at ' + takeoff,
        )
      }
})

test('the poison of design 15 is too wide for a jump without the swings', () => {
  const level = design(15)
  level.swings = []
  for (const [left, top] of [
    [390, 582],
    [334, 626],
  ])
    for (let takeoff = left; takeoff <= 442 + actorRadius; takeoff += 2)
      for (const hold of [500, 60]) {
        const landed = jump(level, 0, [left, top], 1, takeoff, hold)
        assert.ok(!landed || landed.left < width - 442 - actorRadius, 'over from ' + takeoff)
      }
})

// One hop: wait, jump and steer to a spot beside the middle of the next board, or onto the far block.
function hop(level, state, role, direction, target, aim, wait) {
  const actor = state.players[role]
  const chain = level.swings[target]
  for (let time = 0; time < wait; time++) press(level, state, role, 0)
  if (state.dead >= 0 || !actor.grace) return false
  for (let time = 0; time < 170 && state.dead < 0; time++) {
    const pin = chain && swingPin(chain, state.swings[target].angle).left
    const spot = chain ? pin + aim : direction > 0 ? width - block.middle : block.middle
    const gap = spot - actor.left - actor.horizontal * 5
    const rising = !time || actor.velocity < -1
    press(level, state, role, (Math.abs(gap) < 3 ? 0 : gap > 0 ? 2 : 1) | (rising ? 4 : 0))
    if (time < 9 || state.dead >= 0) continue
    const ashore = actor.grounded && actor.top === block.top
    if (!chain) {
      if (ashore && (actor.left - 600) * direction > 0) return true
    } else if (!ashore && actor.grace + actor.grounded && Math.abs(actor.left - pin) < 68) return true
  }
  return false
}
// Nobody straightens a board that was left standing on end, so every angle must leave a way across.
test('the three swings of design 15 can be crossed both ways, whatever angle the boards were left at', () => {
  const level = design(15)
  const few = (list) => list.filter((item, index) => index % Math.ceil(list.length / 6) === 0)
  for (const direction of [1, -1])
    for (let degrees = -90; degrees < 90; degrees += 20) {
      const role = direction > 0 ? 0 : 1
      // Take-off points on the first block.
      let states = [388, 406, 424].map((left) => {
        const state = stage(level, role, [seenFrom(role, left), block.top])
        for (const swing of state.swings) swing.tilt = (degrees * Math.PI) / 180
        return state
      })
      for (const target of direction > 0 ? [0, 1, 2, 3] : [2, 1, 0, -1]) {
        const arrived = []
        let tried = 0
        for (const state of few(states))
          for (const aim of [-18, 0, 18])
            for (const wait of [1, 4, 8, 14]) {
              const copy = structuredClone(state)
              tried++
              if (hop(level, copy, role, direction, target, aim, wait)) arrived.push(copy)
            }
        const share = arrived.length + ' of ' + tried
        assert.ok(arrived.length * 5 > tried, 'to ' + target + ' at ' + degrees + ' degrees: ' + share)
        states = arrived
      }
    }
})

// Out to the middle board and back to the same block, given as the player's own side meets it.
const roundTrip = [
  [1, block, 25, 1],
  [1, boards[0], 26, 24],
  [1, { middle: 574, top: 500 }, 24, 24],
  [-1, boards[0], 26, 24],
  [-1, block, 34, 1],
]
// The keys of someone who hops along a route and stays on the middle board for a moment.
// Every jump is rehearsed with the swings as they are, whoever has moved them.
function* outing(level, state, role, stay, route = roundTrip) {
  const actor = state.players[role]
  for (const [way, { middle, top }, half, slack, stone] of route) {
    if (way > 0 && top === actor.top) continue
    const wanted = level.gems.findIndex((gem) => gem.role === role && gem.left === seenFrom(role, stone))
    const lands = (hold) => {
      const copy = structuredClone(state)
      const rehearsed = copy.players[role]
      for (let time = 0; time < 170; time++) {
        press(level, copy, role, (time < hold ? steer(role, way) : 0) | (time ? 0 : 4))
        if (copy.dead === role) return false
        copy.dead = -1
        if (time > 20 && rehearsed.grounded)
          return (
            Math.abs(seenFrom(role, rehearsed.left) - middle) < half &&
            Math.abs(rehearsed.top - top) < slack &&
            (wanted < 0 || !!(copy.found & (1 << wanted)))
          )
      }
      return false
    }
    let hold
    while (!(hold = [120, 100, 80, 70, 60, 50, 40, 30, 20].find(lands)))
      yield actor.top === exitTop ? steer(role, way) : 0
    for (let time = 0; time <= 20 || !actor.grounded; time++)
      yield (time < hold ? steer(role, way) : 0) | (time ? 0 : 4)
    if (top === boards[1].top) for (let time = 0; time < stay; time++) yield 0
  }
}
test('both can be out on the swings of design 15 at the same time', () => {
  const level = design(15)
  for (const [delay, stay] of [
    [0, 12],
    [20, 0],
    [35, 0],
    [60, 0],
  ]) {
    const state = begin(level)
    for (const role of [0, 1])
      Object.assign(state.players[role], still, { left: seenFrom(role, 412), top: block.top })
    const trips = [0, 1].map((role) => outing(level, state, role, stay))
    const back = [false, false]
    let shared = false
    for (let time = 0; time < 1200 && !(back[0] && back[1]); time++) {
      const keys = trips.map((trip, role) => {
        if (role && time < delay) return 0
        const step = trip.next()
        back[role] = !!step.done
        return step.value || 0
      })
      advance(level, state, keys)
      shared ||= state.players.every((actor) => actor.grounded && Math.abs(actor.left - 600) < 54)
      assert.equal(state.dead, -1, 'lost with a delay of ' + delay)
    }
    assert.deepEqual(back, [true, true], 'not back with a delay of ' + delay)
    for (const actor of state.players) assert.equal(actor.top, block.top)
    if (stay) assert.ok(shared, 'both stand on the middle board at once')
  }
})

// The way to the swings leads past the doors. The race ends when both stop there, not when both run by.
for (const gap of [0, 15, 30, 90])
  test('two who pass the doors of design 15 ' + gap + ' ticks apart race on and earn the best rank', () => {
    const level = design(15)
    const { state, tick, finish } = player(level)
    // Nobody is in the way of the other on the way down, so each is played alone first. One is a little behind.
    const ways = [0, 1].map((role) => {
      const alone = player(level)
      descend(alone, role)
      return alone.inputs.map((keys) => keys[role])
    })
    ways[1].unshift(...Array(gap).fill(0))
    const trips = [0, 1].map((role) => outing(level, state, role, 0, passage))
    for (let time = 0; time < level.par * 60 && !state.finishedAt; time++)
      tick(
        ways.map((way, role) => {
          if (time < way.length) return way[time]
          const step = trips[role].next()
          if (!step.done) return step.value
          return seenFrom(role, state.players[role].left) > 100 ? steer(role, -1) : 0
        }),
      )
    finish()
    assert.equal(state.rank, 'A')
  })

// The way down, wherever someone stands: in to the opening, out over the pool and the tip, in off the thorn.
function wayDown(left, top) {
  if (top < 236) return left < 575 && left > 28 && !(left < 140 && top > 170) ? 1 : 0
  if (left > 140 && top < 420) return -1
  if (top < 476) return 1
  return top < 620 || left > 100 ? -1 : 1
}
test('nobody gets stuck in design 15: from everywhere a way leads down to a door, with or without jumps', () => {
  const level = design(15)
  // The start ledge, the valley, the last ledge, the hill, the pool, the outer ledge, the thorn, the shaft, the bottom.
  for (const role of [0, 1])
    for (const [left, top] of [
      [60, 110],
      [92, 110],
      [240, 206],
      [320, 206],
      [430, 156],
      [520, 302],
      [600, 302],
      [380, 374],
      [240, 326],
      [80, 446],
      [180, 572],
      [300, 672],
      [420, 582],
    ])
      for (const rhythm of [Infinity, 60, 95]) {
        const state = stage(level, role, [seenFrom(role, left), top], [600, 302])
        const actor = state.players[role]
        for (let time = 0; time < 1500 && !actor.ready; time++) {
          const way = wayDown(seenFrom(role, actor.left), actor.top)
          const hop = time % rhythm > rhythm - 7 && actor.top < 600
          press(level, state, role, (way && steer(role, way)) | (hop ? 4 : 0))
          assert.notEqual(state.dead, role, 'lost from ' + left + ',' + top)
          Object.assign(state.players[1 - role], still, { left: 600, top: 302 })
        }
        assert.ok(actor.ready, 'from ' + left + ',' + top + ' only to ' + actor.left + ',' + actor.top)
      }
})
