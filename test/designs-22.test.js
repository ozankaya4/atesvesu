// The twenty-second drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const yellow = 1 << 0
const blue = 1 << 4
const white = 1 << 5

// Out of the cave, round the hook and onto its peak.
function leaveCave({ go, leap, until }) {
  go(0, 866)
  leap(0, -1, [796, 836, 511, 14], true, 99)
  leap(0, -1, [600, 800, 451, 29], true, 99)
  until(0, 2, (actor) => actor.left > 772)
}
// From the peak of the hook over the island to the way Water came.
function climbToWater({ leap, until }, role) {
  leap(role, -1, [640, 752, 324, 28], false, 99)
  until(role, 1, (actor) => actor.left < 500)
}
function throwWhite({ state, go, leap, until }) {
  go(0, 420)
  leap(0, 1, [488, 600, 150, 27], true, 99)
  until(0, 2, (actor) => actor.left > 1180)
  until(0, 1, () => state.latches & white)
}
// Over the island and the tips of the diagonals to the yellow lever, and over its handle to the far side.
function throwYellow({ state, leap, until }, role) {
  until(role, 2, (actor) => actor.left > 580)
  leap(role, 1, [640, 702, 303, 8], true, 99)
  leap(role, 1, [720, 766, 250, 12], true, 99)
  leap(role, 1, [770, 900, 261, 30], true, 99)
  until(role, 2, (actor) => actor.left > 1076)
  until(role, 1, () => state.latches & yellow)
}

// Off the tip of the hill and the slab to the step beside the lava, and up to the floor of the lowest fan.
function downToFans({ go, leap, until }, role) {
  until(role, 1, (actor) => actor.left < 300)
  until(role, 2, (actor) => actor.left > 472)
  until(role, 1, (actor) => actor.left < 440)
  until(role, 0, (actor) => actor.grounded)
  leap(role, -1, [300, 394, 580], true, 99)
}
// From fan to fan up to the ledge of the ball.
function floatUp({ until }, role) {
  until(role, 1, (actor) => actor.left < 58)
  until(role, 0, (actor) => actor.top < 410)
  until(role, 2, (actor) => actor.left > 174)
  until(role, 0, (actor) => actor.top < 308)
  until(role, 1, (actor) => actor.left < 58)
  until(role, 0, (actor) => actor.top < 78)
}
// Back down along the walls, beside the wind.
function sinkDown({ until }, role) {
  until(role, 1, (actor) => actor.top === 314)
  until(role, 2, (actor) => actor.left > 200 && actor.top === 416)
  until(role, 1, (actor) => actor.left < 80 && actor.top === 560)
}

// Over the island, back under its tip into the pit, out of it on the left and along the hill.
function fromLedgeToHill({ leap, until }, role) {
  until(role, 2, (actor) => actor.left > 580)
  leap(role, 1, [640, 752, 324, 28], true, 99)
  until(role, 2, (actor) => actor.left > 751)
  until(role, 1, (actor) => actor.left < 640 && actor.grounded)
  leap(role, -1, [540, 612, 460, 20], false, 99)
}

// Water goes on from the yellow lever over the ledge on the right to the lowest floor and in at the far gate.
function roundTheRight({ state, until }) {
  until(1, 2, (actor) => actor.left > 1180 && actor.grounded)
  until(1, 1, (actor) => actor.left < 1000)
  until(1, 2, (actor) => actor.top >= 616)
  until(1, 1, (actor) => actor.left < 864 || state.finishedAt)
}

test('design 22 can be finished with every gem', () => {
  const level = design(22)
  assert.deepEqual(validate(level), [])
  const game = player(level)
  const { state, leap, until, wait, finish } = game
  // Water starts the fans, Fire opens the room of the doors.
  throwYellow(game, 1)
  leaveCave(game)
  climbToWater(game, 0)
  throwWhite(game)
  // Fire goes down on the left, rides the wind up to the ball and rolls it onto the blue button.
  until(0, 1, (actor) => actor.left < 480)
  fromLedgeToHill(game, 0)
  downToFans(game, 0)
  floatUp(game, 0)
  until(0, 2, () => state.balls[0].left > 134)
  sinkDown(game, 0)
  wait(120)
  assert.equal(state.active & blue, blue)
  // Through the lava to the white gem and out again.
  until(0, 2, (actor) => actor.top === 672)
  until(0, 1, () => state.found)
  until(0, 2, (actor) => actor.left > 398)
  leap(0, 1, [408, 452, 648], false, 99)
  // Water comes round on the right, Fire through the lava.
  roundTheRight(game)
  until(0, 2, (actor) => actor.left > 758 || state.finishedAt)
  finish()
})

const still = { horizontal: 0, velocity: 0, grounded: false }
// A game in which both players and the levers already are where a test wants them.
function stage(places, latches = 0) {
  const game = player(design(22))
  const { state } = game
  settle(design(22), state, latches)
  for (const [role, [left, top]] of places.entries())
    Object.assign(state.players[role], still, { left, top: top - 1 })
  game.wait(12)
  return game
}
function settle(level, state, latches) {
  state.latches = latches
  for (const [index, pad] of level.pads.entries())
    if (pad.lever && latches & (1 << pad.channel)) state.levers[index] = state.switches[index] = -1
  for (const [index, gate] of level.gates.entries()) state.gates[index] = (latches >> gate.channel) & 1
}

test('every jump that design 22 asks for forgives an early or a late take-off', () => {
  const level = design(22)
  // Player, start, direction of the walk and of the flight, first and last take-off, landing from, to and lowest.
  for (const [role, [left, top], walk, flight, [first, last], [from, to, lowest]] of [
    [0, [800, 582], 1, -1, [842, 876], [796, 836, 526]],
    [0, [832, 522], -1, -1, [810, 820], [600, 800, 480]],
    [0, [797, 447], -1, -1, [770, 794], [640, 752, 352]],
    [1, [560, 292], 1, 1, [592, 634], [640, 752, 324]],
    [0, [410, 246], 1, 1, [442, 466], [488, 600, 177]],
    [1, [650, 309], 1, 1, [664, 704], [720, 850, 312]],
    [1, [726, 253], 1, 1, [726, 754], [770, 900, 290]],
    [0, [800, 231], -1, -1, [772, 810], [640, 760, 352]],
    [1, [1100, 672], 1, 1, [1112, 1140], [1141, 1190, 643]],
    [1, [1184, 616], -1, -1, [1162, 1184], [1040, 1114, 557]],
    [1, [926, 452], 1, 1, [956, 980], [992, 1168, 433]],
    [1, [1090, 432], 1, -1, [1120, 1160], [1066, 1124, 354]],
    [0, [424, 648], 1, 1, [426, 450], [536, 582, 600]],
    [0, [440, 648], -1, -1, [410, 438], [300, 394, 582]],
    [0, [260, 444], 1, 1, [258, 292], [310, 400, 408]],
  ])
    for (let takeoff = first; takeoff <= last; takeoff += 4) {
      const lands = (hold, late) => {
        const state = begin(level)
        const actor = state.players[role]
        Object.assign(state.players[1 - role], still, role ? { left: 740, top: 581 } : { left: 200, top: 77 })
        Object.assign(actor, still, { left: walk ? left : takeoff, top: top - 5 })
        let since = -1
        for (let time = 0; time < 400; time++) {
          if (since >= 0 || (actor.grounded && (actor.left - takeoff) * walk >= 0)) since++
          const heading = since < 0 ? walk : since < late || since >= late + hold ? 0 : flight
          const keys = (heading > 0 ? 2 : heading < 0 ? 1 : 0) | (since >= 0 && since < 8 ? 4 : 0)
          advance(level, state, role ? [0, keys] : [keys, 0])
          if (since > 8 && actor.grounded)
            return actor.left >= from && actor.left <= to && actor.top <= lowest
        }
        return false
      }
      // Steering all the way, letting go early or turning round a little late: one of these has to do.
      assert.ok(
        [100, 40, 25].some((hold) => (walk === flight ? [0] : [6, 12, 18]).some((late) => lands(hold, late))),
        takeoff + ',' + top + ' to ' + from,
      )
    }
})

test('both players come back from the lowest corners of design 22', () => {
  for (const role of [0, 1]) {
    // From the step beside the left lava over the slab onto the hill.
    const low = stage(
      role
        ? [
            [740, 582],
            [430, 648],
          ]
        : [
            [430, 648],
            [200, 78],
          ],
    )
    low.leap(role, 1, [536, 582, 590, 10], true, 99)
    low.leap(role, -1, [400, 476, 514, 24], true, 99)
    low.until(role, 1, (actor) => actor.left < 266)
    low.leap(role, 1, [310, 400, 386, 24], true, 99)
    low.until(role, 2, (actor) => actor.left > 624)
    low.wait(90)
    assert.ok(low.state.active & blue)
    // From the floor on the right up to the yellow lever.
    const right = stage(
      role
        ? [
            [740, 582],
            [1080, 672],
          ]
        : [
            [1080, 672],
            [200, 78],
          ],
    )
    right.leap(role, 1, [1145, 1190, 624, 9], true, 99)
    right.leap(role, -1, [1040, 1114, 556], true, 99)
    right.until(role, 1, (actor) => actor.left < 946)
    right.leap(role, 1, [992, 1168, 420, 13], true, 99)
    right.until(role, 2, (actor) => actor.left > 1130)
    right.until(role, 0, (actor) => actor.grounded)
    right.leap(role, -1, [1040, 1124, 344, 11], true, 99)
    right.until(role, 1, () => right.state.latches & yellow)
  }
})

test('Water cannot cross the lava on the upper deck of design 22', () => {
  const level = design(22)
  for (const [start, shore] of [
    [612, 834],
    [850, 1072],
  ])
    for (let takeoff = start; takeoff < shore - 180 + 14; takeoff += 1)
      for (const length of [6, 20]) {
        const state = begin(level)
        const water = Object.assign(state.players[1], { left: start, top: 126 })
        let since = -1
        for (let time = 0; time < 220 && state.dead < 0; time++) {
          if (since >= 0 || water.left >= takeoff) since++
          advance(level, state, [0, 2 | (since >= 0 && since < length ? 4 : 0)])
        }
        assert.equal(state.dead, 1, takeoff + ' to ' + water.left)
      }
})

test('the ball of design 22 ends on the button however long somebody pushes it', () => {
  const level = design(22)
  let rolled = 0
  for (let push = 4; push < 120; push += 4) {
    const state = begin(level)
    settle(level, state, yellow)
    const [fire] = state.players
    Object.assign(fire, still, { left: 90, top: 95 })
    const [ball] = state.balls
    for (let time = 0; time < 900; time++) advance(level, state, [time < push ? 2 : 0, 0])
    // Either it still waits at the edge, where it can be pushed again, or it lies on the button.
    if (state.active & blue) rolled++
    else assert.ok(ball.left > 100 && ball.left < 134 && ball.top === 100, push + ' to ' + ball.left)
  }
  assert.ok(rolled > 20)
})

test('without the ball a player in the pit of design 22 still opens the blue gate', () => {
  // The ball has been pushed over the hook into the cave.
  const game = stage(
    [
      [430, 648],
      [560, 444],
    ],
    yellow | white,
  )
  const { state, until, leap } = game
  Object.assign(state.balls[0], { left: 870, top: 580 })
  until(1, 2, (actor) => actor.left > 628)
  until(0, 1, () => state.found)
  until(0, 2, (actor) => actor.left > 398)
  leap(0, 1, [408, 452, 648], false, 99)
  until(0, 2, (actor) => actor.left > 758)
  // Then Water climbs over the hook and goes round on the right as always.
  leap(1, 1, [660, 760, 460, 24], false, 200)
  until(1, 2, (actor) => actor.left > 764)
  climbToWater(game, 1)
  throwYellow(game, 1)
  roundTheRight(game)
  game.finish()
})

test('whoever floats up to the ball of design 22 and simply walks on pushes it into the channel', () => {
  const level = design(22)
  for (const from of [45, 60])
    for (let height = 78; height <= 106; height += 4) {
      const state = begin(level)
      settle(level, state, yellow)
      const [fire] = state.players
      Object.assign(fire, still, { left: from, top: 220 })
      let walks = false
      for (let time = 0; time < 1500 && !(state.active & blue); time++) {
        walks ||= fire.top <= height
        advance(level, state, [walks ? 2 : 0, 0])
      }
      // Nobody may end up on top of the ball or on its far side, from where it would roll back into the shaft.
      assert.ok(state.active & blue, `${from} at ${height}: ${state.balls[0].left}, ${fire.left}`)
    }
})

test('the two notches on the upper way of design 22 let go of a player on both sides', () => {
  const level = design(22)
  // Between the ledge and the island, and between the tips of the diagonals.
  for (const [left, top, before, behind] of [
    [636, 329, 600, 652],
    [756, 248, 722, 772],
  ])
    for (const role of [0, 1])
      for (const heading of [1, 2]) {
        const state = begin(level)
        const actor = Object.assign(state.players[role], still, { left, top })
        Object.assign(state.players[1 - role], still, role ? { left: 740, top: 581 } : { left: 200, top: 77 })
        const press = (keys) => advance(level, state, role ? [0, keys] : [keys, 0])
        for (let time = 0; time < 60; time++) press(0)
        assert.ok(Math.abs(actor.left - left) < 8 && Math.abs(actor.top - top) < 8, 'rests at ' + actor.left)
        const free = () => (heading === 1 ? actor.left < before : actor.left > behind) && actor.grounded
        for (let time = 0; time < 120 && !free(); time++) press(heading | (time < 8 ? 4 : 0))
        assert.ok(
          free() && (heading === 1 || actor.top < top),
          `${heading} from ${left}: ${actor.left}, ${actor.top}`,
        )
      }
})
