// The last drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

// The channels of the level, by what they are for.
const [yellow, purple, green, red, blue, white, orange] = [0, 1, 2, 3, 4, 5, 6].map((channel) => 1 << channel)

const [toLeft, toRight, jump] = [1, 2, 4]
// Jumps once and keeps the arrow key held until the feet stand at this height.
function hop({ until }, role, key, top) {
  until(role, key | jump, (actor) => !actor.grounded)
  until(role, key, (actor) => actor.grounded && Math.abs(actor.top - top) < 0.01)
}
// The ways along the outer walls, from tooth to tooth. The right side mirrors the left one.
function descend(play, role, out, back) {
  play.until(role, out, (actor) => actor.top > 160 && actor.grounded)
  play.until(role, back, (actor) => actor.top > 235 && actor.grounded)
  play.until(role, out, (actor) => actor.top > 300 && actor.grounded)
  play.until(role, back, (actor) => actor.top === 386)
}
function climb(play, role, out, back) {
  play.until(role, out, (actor) => actor.top === 360)
  hop(play, role, out, 310)
  hop(play, role, back, 240)
  hop(play, role, out, 164)
  hop(play, role, back, 90)
}

test('design 32 can be finished with every gem', () => {
  const level = design(32)
  assert.deepEqual(validate(level), [])
  const play = player(level)
  const { state, go, wait, leap, until, finish } = play
  const [firstBall, secondBall, thirdBall] = state.balls
  // Fire drops into the hall, Water runs down the right side and opens the shaft.
  until(0, 1, (actor) => actor.top > 91)
  until(0, 0, (actor) => actor.grounded)
  until(0, 2, (actor) => actor.top === 288 && actor.left > 300)
  go(0, 540)
  descend(play, 1, toRight, toLeft)
  go(1, 988)
  wait(30)
  assert.ok(state.active & yellow)
  // Through the shaft to the purple button, which lets Water reach the orange lever.
  until(0, 2, (actor) => actor.top === 358)
  go(0, 640)
  leap(0, 1, [663, 760, 288])
  go(0, 908)
  wait(30)
  assert.ok(state.active & purple)
  climb(play, 1, toRight, toLeft)
  go(1, 400)
  leap(1, -1, [80, 212, 90], true)
  descend(play, 1, toLeft, toRight)
  go(1, 440)
  until(1, 2, () => state.latches & orange)
  // Back to the yellow button. Now the wind carries Fire up to the gem.
  climb(play, 1, toLeft, toRight)
  go(1, 110)
  leap(1, 1, [287, 420, 90], true)
  descend(play, 1, toRight, toLeft)
  go(1, 988)
  until(0, toLeft, (actor) => actor.left < 652)
  until(0, 0, () => state.found === 1)
  // Fire floats over the left shelf and waits on the blue hatch.
  until(0, toLeft, (actor) => actor.top === 288 && actor.left < 275)
  // Water throws the white lever from its far side and drops through the slab.
  go(1, 845)
  until(1, toRight, () => state.latches & white)
  until(1, toLeft, (actor) => actor.top === 468)
  go(1, 610)
  until(1, toLeft | jump, (actor) => !actor.grounded)
  until(1, toLeft, (actor) => actor.top === 526)
  // The table: the second ball rolls into the blue pit, the third one leaves on the right.
  until(1, toLeft, () => secondBall.left < 314)
  go(1, 400)
  until(1, toRight, () => thirdBall.left > 477)
  // The first ball goes down the shaft at the wall and over the bridged blue pit into the red one.
  go(1, 380)
  hop(play, 1, toLeft, 468)
  until(1, toLeft, () => firstBall.left < 34)
  // The ball in the blue pit holds the hatch open. Fire drops through it and takes the way over the roof.
  assert.ok(state.active & blue)
  until(0, toLeft, (actor) => actor.top === 386)
  climb(play, 0, toLeft, toRight)
  go(0, 110)
  leap(0, 1, [287, 420, 90], true)
  descend(play, 0, toRight, toLeft)
  // A jump over the white lever leaves it thrown.
  until(0, toLeft, (actor) => actor.left < 948)
  until(0, toLeft | jump, (actor) => !actor.grounded)
  until(0, toLeft, (actor) => actor.top === 468)
  assert.ok(state.latches & white)
  // Both pits are bridged. Water follows down the shaft and pushes the last ball to the green button.
  assert.equal(state.active & (blue | red), blue | red)
  until(1, toLeft, (actor) => actor.top > 580 && actor.grounded)
  until(1, toRight, () => state.active & green)
  // Out of the pit, up beside the table and along the arm.
  until(1, toLeft, (actor) => actor.left < 300)
  hop(play, 1, toRight, 526)
  go(1, 400)
  hop(play, 1, toRight, 468)
  until(1, toRight, (actor) => actor.left > 600 && actor.grounded)
  until(1, toRight | jump, (actor) => !actor.grounded)
  // Down the right shaft and up to the two doors.
  for (const role of [1, 0]) {
    until(role, toRight, (actor) => actor.top > 600 && actor.grounded)
    until(role, toLeft, (actor) => actor.top === 672)
  }
  go(0, 960)
  until(0, toLeft | jump, (actor) => !actor.grounded)
  until(0, toLeft, (actor) => actor.top === 588)
  go(1, 924)
  go(0, 763)
  finish()
  assert.ok(state.finishedAt < level.par * 60, 'finished after ' + state.finishedAt / 60)
})

const both = [0, 1]
// Puts players on their feet, with the levers of these channels already thrown and the gates and slabs where
// that leaves them. The other player waits on the roof.
function scene(level, places, latches = 0) {
  const state = begin(level)
  state.latches = state.active = latches
  const on = ({ channel }) => !!(latches & (1 << channel))
  level.gates.forEach((gate, index) => (state.gates[index] = Number(on(gate))))
  level.platforms.forEach((slab, index) => (state.platforms[index].offset = on(slab) ? slab.travel : 0))
  level.fans.forEach((fan, index) => (state.fans[index].power = Number(on(fan))))
  level.pads.forEach((pad, index) => {
    if (pad.lever && on(pad)) state.levers[index] = state.switches[index] = 1
  })
  for (const [role, actor] of state.players.entries()) {
    const [left, top] = places[role] || [900, 90]
    Object.assign(actor, { left, top, horizontal: 0, velocity: 0, grounded: true })
  }
  return state
}
const pressedBy = (role, keys) => (role ? [0, keys] : [keys, 0])
// Jumps from a standstill with the arrow key held all the way. A landing on the slope before a ledge counts
// once the held key has walked up to it.
function standingJump(level, state, role, key, goal) {
  const actor = state.players[role]
  for (let time = 0; time < 120; time++) {
    advance(level, state, pressedBy(role, key | (time < 8 ? jump : 0)))
    if (time > 12 && actor.grounded && Math.abs(actor.top - goal) < 1) break
  }
  return actor
}
// Every jump of a climb has to work from take-off points spread over 24 px, always with the key held.
function climbs(level, steps, latches, role = 0) {
  for (const { from, top, key, to } of steps)
    for (let left = from; left <= from + 24; left += 3) {
      const places = []
      places[role] = [left, top]
      const state = scene(level, places, latches)
      state.balls = []
      const actor = standingJump(level, state, role, key, to)
      assert.ok(
        Math.abs(actor.top - to) < 1,
        'from ' + left + ',' + top + ' to ' + actor.left + ',' + actor.top,
      )
    }
}

test('the teeth at both outer walls of design 32 lead back up to the roof', () => {
  const level = design(32)
  climbs(level, [
    { from: 64, top: 360, key: toLeft, to: 310 },
    { from: 24, top: 310, key: toRight, to: 240 },
    { from: 118, top: 240, key: toLeft, to: 164 },
    { from: 18, top: 164, key: toRight, to: 90 },
    { from: 1112, top: 360, key: toRight, to: 310 },
    { from: 1152, top: 310, key: toLeft, to: 240 },
    { from: 1058, top: 240, key: toRight, to: 164 },
    { from: 1158, top: 164, key: toLeft, to: 90 },
  ])
})

test('the arm of design 32 leads back up through the open slab', () => {
  climbs(design(32), [{ from: 730, top: 468, key: toRight, to: 386 }], white)
})

test('the gap in the roof of design 32 leaves time to press jump in both directions', () => {
  const level = design(32)
  for (const [start, key, beyond] of [
    [110, toRight, (left) => left > 287],
    [400, toLeft, (left) => left < 212],
  ]) {
    let moments = 0
    for (let press = 0; press < 120; press++) {
      const state = scene(level, [[start, 90]])
      const [fire] = state.players
      let airborne = false
      for (let time = 0; time < 300; time++) {
        advance(level, state, [key | (time >= press && time < press + 8 ? jump : 0), 0])
        airborne ||= time >= press && !fire.grounded
        if (airborne && fire.grounded) break
      }
      if (fire.top === 90 && beyond(fire.left)) moments++
    }
    assert.ok(moments >= 18, moments + ' moments from ' + start)
  }
})

test('the wind of design 32 carries both players to the gem and out over either shelf', () => {
  const level = design(32)
  for (const role of both)
    for (const [left, key] of [
      [540, toRight],
      [730, toLeft],
    ])
      for (const out of [toLeft, toRight]) {
        const state = scene(
          level,
          both.map((index) => (index === role ? [left, 288] : [1050, 90])),
          yellow | orange,
        )
        const actor = state.players[role]
        const run = (keys, done, patience) => {
          for (let time = 0; time < patience && !done(); time++) advance(level, state, pressedBy(role, keys))
          assert.ok(done(), 'held at ' + actor.left + ',' + actor.top)
        }
        run(key, () => Math.abs(actor.left - 631) < 20, 200)
        run(0, () => state.found === 1, 300)
        // The gates may shut meanwhile, the way over the shelves stays open.
        state.latches = orange
        run(out, () => actor.grounded && actor.top === 288, 900)
      }
  // Without the wind the shelves are out of reach from the hall.
  for (const [from, to, key] of [
    [380, 555, toRight],
    [710, 860, toLeft],
  ])
    for (let left = from; left <= to; left += 5) {
      const state = scene(level, [[left, 288]])
      let highest = 288
      for (let time = 0; time < 120; time++) {
        advance(level, state, [key | (time < 8 ? jump : 0), 0])
        highest = Math.min(highest, state.players[0].top)
      }
      assert.ok(highest > 172, 'reached ' + highest + ' from ' + left)
    }
})

test('the orange lever of design 32 starts the wind and leaves the hatch of the doors shut', () => {
  const level = design(32)
  const state = scene(level, [[440, 386]])
  for (let time = 0; time < 200; time++) advance(level, state, [toRight, 0])
  assert.equal(state.latches, orange)
  assert.equal(state.fans[0].power, 1)
  assert.ok(level.platforms.every((slab, index) => !state.platforms[index].offset))
})

test('a second player who drags the white lever of design 32 back can throw it again', () => {
  const level = design(32)
  const state = scene(
    level,
    [
      [940, 386],
      [900, 468],
    ],
    white,
  )
  const [fire] = state.players
  const walk = (key, done) => {
    for (let time = 0; time < 400 && !done(); time++) advance(level, state, [key, 0])
    assert.ok(done(), 'held at ' + fire.left + ',' + fire.top)
  }
  walk(toLeft, () => fire.left < 830)
  assert.equal(state.latches, 0)
  walk(toRight, () => state.latches === white)
  walk(toLeft, () => fire.top === 468)
})

test('a running jump over the thrown white lever of design 32 leaves the slab open', () => {
  const level = design(32)
  let moments = 0
  for (let press = 0; press < 90; press++) {
    const state = scene(level, [[1020, 386]], white)
    const [fire] = state.players
    for (let time = 0; time < 300 && state.latches && fire.top < 468; time++)
      advance(level, state, [toLeft | (time >= press && time < press + 8 ? jump : 0), 0])
    if (state.latches && fire.top >= 468) moments++
  }
  assert.ok(moments >= 20, moments + ' moments')
})

// Pushes balls off their stones one after the other, each with a player who then steps aside.
function pushes(level, plan) {
  const state = scene(level, [])
  const jobs = plan.map((job) => ({ ...job }))
  for (let time = 0; time < 1500; time++) {
    const keys = [0, 0]
    for (const job of jobs) {
      const ball = state.balls[job.ball]
      const actor = state.players[job.role]
      if (job.over || time < job.start) continue
      const side = job.key === toLeft ? 1 : -1
      if (time === job.start)
        Object.assign(actor, {
          left: ball.left + 29 * side,
          top: ball.top,
          horizontal: 0,
          velocity: 0,
          grounded: true,
        })
      if (ball.top > level.balls[job.ball].top + 3) {
        job.over = true
        Object.assign(actor, { left: 900, top: 90, horizontal: 0, velocity: 0, grounded: true })
      } else keys[job.role] = job.key
    }
    advance(level, state, keys)
  }
  const inPit = (from, to) =>
    state.balls.filter(({ left, top }) => top > 612 && left > from && left < to).length
  return {
    state,
    pits: [inPit(127, 193), inPit(316, 382)],
    loose: state.balls.filter(({ top }) => top <= 610.1),
  }
}
const [shaft, leftward, rightward] = [
  { ball: 0, key: toLeft },
  { ball: 1, key: toLeft },
  { ball: 2, key: toRight },
]

test('in whatever order the balls of design 32 go down, whoever follows them opens the last hatch', () => {
  const level = design(32)
  const orders = [
    [shaft, leftward, rightward],
    [shaft, rightward, leftward],
    [leftward, shaft, rightward],
    [leftward, rightward, shaft],
    [rightward, shaft, leftward],
    [rightward, leftward, shaft],
  ]
  for (const order of orders)
    for (const pause of [130, 300]) {
      const plan = order.map((job, index) => ({ ...job, role: index % 2, start: index * pause }))
      const { state } = pushes(level, plan)
      const name = order.map((job) => job.ball + 1) + ' every ' + pause
      const [fire] = state.players
      Object.assign(fire, { left: 18, top: 560, horizontal: 0, velocity: 0, grounded: false })
      // Down the shaft and to the right. Whoever lands in the red pit with a ball jumps out of it.
      for (let time = 0; time < 1500 && !(state.active & green); time++) {
        const sunk = fire.left > 316 && fire.left < 382 && fire.top > 612
        advance(level, state, [toRight | (sunk && time % 60 < 8 ? jump : 0), 0])
      }
      assert.equal(state.active, blue | red | green, name)
    }
})

test('two players who push the balls of the table in design 32 together never fill one pit twice', () => {
  const level = design(32)
  for (let delay = -200; delay <= 200; delay += 20) {
    const plan = [
      { ...leftward, role: 0, start: Math.max(0, -delay) },
      { ...rightward, role: 1, start: Math.max(0, delay) },
    ]
    const { pits, loose } = pushes(level, plan)
    assert.deepEqual([pits, loose.length], [[1, 0], 2], 'delay ' + delay)
  }
})

test('one push alone never opens the last hatch of design 32', () => {
  const level = design(32)
  for (const [ball, stone] of level.balls.entries())
    for (const [key, side] of [
      [toLeft, 1],
      [toRight, -1],
    ]) {
      const left = stone.left + 29 * side
      if (left < 48) continue
      for (const rhythm of [0, 45, 70]) {
        const state = scene(level, [[left, stone.top]])
        for (let time = 0; time < 700; time++) {
          const pressed = rhythm && time % rhythm > rhythm - 8 ? jump : 0
          // The player keeps on until the ball has left its stone and then stays behind.
          const falling = state.balls[ball].top > stone.top + 3
          if (falling) Object.assign(state.players[0], { left: 900, top: 90, grounded: true })
          advance(level, state, [falling ? 0 : key | pressed, 0])
        }
        assert.ok(!(state.active & green), 'ball ' + (ball + 1) + ' with ' + key)
      }
    }
})

test('the balls of the table in design 32 never roll past the pit they are meant for', () => {
  const level = design(32)
  for (const runUp of [29, 36, 50])
    for (const tap of [12, 25, 60]) {
      for (const [ball, key, side] of [
        [1, toLeft, 1],
        [2, toRight, -1],
      ]) {
        const { left, top } = level.balls[ball]
        const state = scene(level, [[left + runUp * side, top]])
        let time = 0
        for (; time < 1500 && state.balls[ball].top < top + 3; time++)
          advance(level, state, [time % 80 < tap ? key : 0, 0])
        assert.ok(time < 1500, 'ball ' + (ball + 1) + ' never left the table')
        Object.assign(state.players[0], { left: 900, top: 90, horizontal: 0, velocity: 0, grounded: true })
        for (time = 0; time < 900; time++) advance(level, state, [0, 0])
        const rest = state.balls[ball]
        // The second ball ends in the blue pit or right of it, the third one right of the red pit.
        if (ball === 1) assert.ok(rest.left > 127 && rest.left < 316, 'at ' + rest.left)
        else assert.ok(rest.left > 380 && rest.left < 640 && rest.top < 612, 'at ' + rest.left)
      }
    }
})

test('whoever drops onto the table of design 32 from the right never sends two balls into one pit', () => {
  const level = design(32)
  for (let left = 440; left <= 468; left += 4)
    for (const held of [15, 40, 400]) {
      const state = scene(level, [[left, 440]])
      state.players[0].grounded = false
      for (let time = 0; time < 700; time++) advance(level, state, [time < held ? toLeft : 0, 0])
      const sunk = state.balls.filter((ball) => ball.top > 612)
      assert.ok(sunk.length < 2 && !(state.active & green), 'from ' + left + ', held for ' + held)
    }
})

test('the lower floor of design 32 lets everyone out again, with open pits and with bridged ones', () => {
  const level = design(32)
  // Out of both pits on either side, wherever one stands and however the jumps are timed.
  for (const [from, to] of [
    [127, 193],
    [316, 382],
  ])
    for (let left = from + 12; left <= to - 12; left += 6)
      for (const key of [toLeft, toRight])
        for (const every of [45, 70]) {
          const state = scene(level, [[left, 672]])
          state.balls = []
          const [fire] = state.players
          const out = () => fire.grounded && (key === toLeft ? fire.left < from : fire.left > to + 24)
          let time = 0
          for (; time < 400 && !out(); time++) advance(level, state, [key | (time % every < 8 ? jump : 0), 0])
          assert.ok(out(), 'from ' + left + ' with ' + key + ' at ' + fire.left + ',' + fire.top)
        }
  // Up beside the table, over open pits and over bridged ones.
  for (const latches of [0, blue | red])
    climbs(
      level,
      [
        { from: 258, top: 610, key: toRight, to: 526 },
        { from: 282, top: 610, key: toRight, to: 526 },
      ],
      latches,
    )
  // From the table on, to the block of the first ball and to the arm that leads to the doors.
  climbs(level, [
    { from: 340, top: 526, key: toLeft, to: 468 },
    { from: 410, top: 526, key: toRight, to: 468 },
  ])
  // Out of the green pit on foot, past the ball that lies on the button.
  for (const ball of [false, true]) {
    const state = scene(level, [[ball ? 716 : 768, 672]])
    state.balls = ball ? [{ ...state.balls[0], left: 750, top: 668 }] : []
    const [fire] = state.players
    for (let time = 0; time < 400 && fire.left > 630; time++) advance(level, state, [toLeft, 0])
    assert.ok(fire.left <= 630, 'held at ' + fire.left + ',' + fire.top)
    for (let time = 0; time < 200; time++) advance(level, state, [0, 0])
    if (ball) assert.ok(state.active & green)
  }
})

test('a player shut in behind a ball in the green pit of design 32 gets out with the arrow key and jumps', () => {
  const level = design(32)
  for (const left of [755, 762, 770]) {
    const state = scene(level, [[left, 672]])
    state.balls = [{ ...state.balls[0], left: 660, top: 628, grounded: false }]
    const [fire] = state.players
    let time = 0
    for (; time < 900 && fire.left > 630; time++)
      advance(level, state, [time < 60 ? 0 : toLeft | (time % 60 < 8 ? jump : 0), 0])
    assert.ok(time < 900, 'held at ' + fire.left + ',' + fire.top)
  }
})

test('the last ball of design 32 can be pushed on from wherever it comes to rest', () => {
  const level = design(32)
  const closed = blue | red
  for (const left of [60, 120, 164, 220, 313, 380, 430, 490, 540, 600, 630]) {
    const state = scene(level, [[18, 560]], closed)
    state.balls = [{ ...state.balls[0], left, top: 610 }]
    state.players[0].grounded = false
    for (let time = 0; time < 1500 && !(state.active & green); time++) advance(level, state, [toRight, 0])
    assert.ok(state.active & green, 'from ' + left + ' it stopped at ' + state.balls[0].left)
  }
})

test('nobody pushes a head through the arm or the hanging triangle above the pits of design 32', () => {
  const level = design(32)
  // In the chute at the arm, between the slope and the underside of the arm.
  for (let left = 498; left <= 524; left += 2)
    for (const every of [25, 40]) {
      const state = scene(level, [[left, 531.9]])
      state.balls = []
      const [fire] = state.players
      fire.grounded = false
      for (let time = 0; time < 240; time++) {
        advance(level, state, [toRight | (time % every < 8 ? jump : 0), 0])
        const below = fire.left > 487 && fire.left < 543 && fire.top > 486
        if (below) assert.ok(fire.top - 45 > 485.5, 'from ' + left + ' at ' + fire.left + ',' + fire.top)
        assert.ok(fire.top > 486, 'from ' + left + ' through the arm at ' + fire.left)
      }
    }
  // Out of the blue pit and over the lip below the triangle.
  for (let left = 139; left <= 181; left += 3) {
    const state = scene(level, [[left, 672]])
    state.balls = []
    const [fire] = state.players
    for (let time = 0; time < 300; time++) {
      advance(level, state, [toRight | (time % 45 < 8 ? jump : 0), 0])
      const below = fire.left > 152 && fire.left < 216 && fire.top > 560
      if (below) assert.ok(fire.top - 45 > 543, 'from ' + left + ' at ' + fire.left + ',' + fire.top)
    }
  }
})

test('two balls in the red pit of design 32 still leave the first one a way over the held blue slab', () => {
  const level = design(32)
  const state = scene(level, [
    [80, 468],
    [245, 386],
  ])
  Object.assign(state.balls[1], { left: 332, top: 668 })
  Object.assign(state.balls[2], { left: 364, top: 668 })
  const [firstBall] = state.balls
  const [fire] = state.players
  const hold = (key, done, patience) => {
    for (let time = 0; time < patience && !done(); time++) advance(level, state, [key, 0])
    assert.ok(done(), 'held at ' + fire.left + ',' + fire.top + ', ball at ' + firstBall.left)
  }
  // Water stands on the upper blue button all the while.
  hold(0, () => state.platforms[3].offset === 66, 120)
  hold(toLeft, () => fire.top > 580 && fire.grounded, 600)
  hold(toRight, () => state.active & green, 1500)
})
