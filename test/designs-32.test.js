// The last drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize, validate } from '../admin/model.js'
import { levels } from '../public/levels.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

// The channels of the level, by what they are for.
const [yellow, purple, green, red, blue, white, orange, teal] = [0, 1, 2, 3, 4, 5, 6, 7].map(
  (channel) => 1 << channel,
)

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
  hop(play, role, back, 86)
}

test('design 32 can be finished with every gem', () => {
  const level = design(32)
  assert.deepEqual(validate(level), [])
  const play = player(level)
  const { state, go, wait, leap, until, finish } = play
  const [firstBall, secondBall, thirdBall] = state.balls
  // Fire drops into the hall, Water runs down the right side and opens the shaft.
  until(0, 1, (actor) => actor.top > 87)
  until(0, 0, (actor) => actor.grounded)
  until(0, 2, (actor) => actor.top === 288 && actor.left > 300)
  go(0, 540)
  descend(play, 1, toRight, toLeft)
  go(1, 988)
  wait(30)
  assert.ok(state.active & yellow)
  // Through the shaft to the purple button, which lets Water reach the green lever.
  until(0, 2, (actor) => actor.top === 358)
  go(0, 640)
  leap(0, 1, [663, 760, 288])
  go(0, 908)
  wait(30)
  assert.ok(state.active & purple)
  climb(play, 1, toRight, toLeft)
  go(1, 400)
  leap(1, -1, [80, 212, 86], true)
  descend(play, 1, toLeft, toRight)
  go(1, 440)
  until(1, 2, () => state.latches & green)
  // Back to the yellow button. Now the wind carries Fire up to the gem.
  climb(play, 1, toLeft, toRight)
  go(1, 110)
  leap(1, 1, [287, 420, 86], true)
  descend(play, 1, toRight, toLeft)
  go(1, 988)
  until(0, toLeft, (actor) => actor.left < 652)
  until(0, 0, () => state.found === 1)
  // Fire floats over the left shelf and waits on the blue hatch, which only Water can open from below.
  until(0, toLeft, (actor) => actor.top === 288 && actor.left < 275)
  climb(play, 1, toRight, toLeft)
  go(1, 400)
  leap(1, -1, [80, 212, 86], true)
  descend(play, 1, toLeft, toRight)
  go(1, 245)
  until(0, toLeft, (actor) => actor.top === 386)
  // Both go over the roof to the white lever, throw it from its far side and drop through the slab.
  for (const role of [1, 0]) {
    climb(play, role, toLeft, toRight)
    go(role, 110)
    leap(role, 1, [287, 420, 86], true)
    descend(play, role, toRight, toLeft)
    if (role) {
      go(1, 845)
      until(1, toRight, () => state.latches & white)
    } else {
      // A jump over the white lever leaves it thrown.
      until(0, toLeft, (actor) => actor.left < 948)
      until(0, toLeft | jump, (actor) => !actor.grounded)
    }
    until(role, toLeft, (actor) => actor.top === 468)
    assert.ok(state.latches & white)
    if (role) {
      go(1, 610)
      hop(play, 1, toLeft, 468)
      until(1, toLeft, (actor) => actor.top === 526)
    }
  }
  // The table: the second ball rolls into the red pit, the third one over its hatch into the orange pit.
  until(1, toLeft, () => secondBall.top > 540)
  go(1, 400)
  until(1, toRight, () => thirdBall.top > 540)
  // Then the first one over both hatches to the last button.
  go(1, 380)
  hop(play, 1, toLeft, 468)
  go(1, 110)
  until(1, 0, () => state.active & orange)
  until(1, toLeft, () => firstBall.left < 34)
  until(1, 0, () => state.active & teal)
  assert.equal(state.active & (orange | red | teal), orange | red | teal)
  // Water comes back over the table. Down the right shaft and up to the two doors.
  until(1, toRight, (actor) => actor.top === 526)
  go(1, 400)
  hop(play, 1, toRight, 468)
  until(1, toRight, (actor) => actor.top === 526)
  go(1, 600)
  for (const role of [1, 0]) {
    if (role) until(1, toRight, (actor) => actor.top === 468)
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
    const [left, top] = places[role] || [900, 86]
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
    { from: 18, top: 164, key: toRight, to: 86 },
    { from: 1112, top: 360, key: toRight, to: 310 },
    { from: 1152, top: 310, key: toLeft, to: 240 },
    { from: 1058, top: 240, key: toRight, to: 164 },
    { from: 1158, top: 164, key: toLeft, to: 86 },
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
      const state = scene(level, [[start, 86]])
      const [fire] = state.players
      let airborne = false
      for (let time = 0; time < 300; time++) {
        advance(level, state, [key | (time >= press && time < press + 8 ? jump : 0), 0])
        airborne ||= time >= press && !fire.grounded
        if (airborne && fire.grounded) break
      }
      if (fire.top === 86 && beyond(fire.left)) moments++
    }
    assert.ok(moments >= 16, moments + ' moments from ' + start)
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
          both.map((index) => (index === role ? [left, 288] : [1050, 86])),
          yellow | green,
        )
        const actor = state.players[role]
        const run = (keys, done, patience) => {
          for (let time = 0; time < patience && !done(); time++) advance(level, state, pressedBy(role, keys))
          assert.ok(done(), 'held at ' + actor.left + ',' + actor.top)
        }
        run(key, () => Math.abs(actor.left - 631) < 20, 200)
        run(0, () => state.found === 1, 300)
        // The gates may shut meanwhile, the way over the shelves stays open.
        state.latches = green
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
      assert.ok(highest > 158, 'reached ' + highest + ' from ' + left)
    }
})

test('without the wind no jump reaches the gem of design 32', () => {
  const level = design(32)
  level.balls = []
  const found = (start, key, press, latches, again = 1000) => {
    const state = scene(level, [start], latches)
    for (let time = 0; time < 260; time++) {
      state.latches = latches
      const pressed = time >= press && (time - press) % again < 8
      advance(level, state, [key | (pressed ? jump : 0), 0])
    }
    return state.found
  }
  // Over the open shaft from either side, and from the purple button towards the right shelf.
  for (const [left, key] of [
    [520, toRight],
    [742, toLeft],
    [908, toLeft],
    [940, toLeft],
  ])
    for (let press = 0; press < 100; press += 2)
      for (const again of [1000, 60])
        assert.equal(found([left, 288], key, press, yellow, again), 0, 'from ' + left + ' at ' + press)
  // Nobody finds a foothold on the risen purple gate, which stands right under the pillar.
  for (let left = 376; left <= 440; left += 8)
    for (let press = 0; press < 30; press += 3) {
      const state = scene(level, [[left, 288]], purple)
      const [fire] = state.players
      for (let time = 0; time < 200; time++) {
        state.latches = purple
        advance(level, state, [toLeft | (time >= press && time < press + 8 ? jump : 0), 0])
        assert.ok(!fire.grounded || fire.top > 287.9, 'on the gate at ' + fire.left + ',' + fire.top)
      }
    }
})

test('the green lever of design 32 starts the wind and leaves the hatch of the doors shut', () => {
  const level = design(32)
  const state = scene(level, [[440, 386]])
  for (let time = 0; time < 200; time++) advance(level, state, [toRight, 0])
  assert.equal(state.latches, green)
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

// Pushes the balls off their stones in this order. Each wait counts from the moment the ball drops.
function pushes(level, order, waits) {
  const state = scene(level, [])
  const [fire] = state.players
  const rest = (left, top) => Object.assign(fire, { left, top, horizontal: 0, velocity: 0, grounded: true })
  for (const [turn, { ball, key }] of order.entries()) {
    const stone = state.balls[ball]
    rest(stone.left + (key === toLeft ? 29 : -29), stone.top)
    for (let time = 0; time < 600 && stone.top < level.balls[ball].top + 6; time++)
      advance(level, state, [key, 0])
    assert.ok(stone.top > level.balls[ball].top + 5, 'ball ' + (ball + 1) + ' stays at ' + stone.left)
    rest(900, 86)
    for (let time = 0; time < waits[turn]; time++) advance(level, state, [0, 0])
  }
  return state
}
const [shaft, leftward, rightward] = [
  { ball: 0, key: toLeft },
  { ball: 1, key: toLeft },
  { ball: 2, key: toRight },
]

test('only the order 2, 3, 1 brings a ball of design 32 to the last button', () => {
  const level = design(32)
  for (const order of [
    [leftward, rightward, shaft],
    [leftward, shaft, rightward],
    [shaft, leftward, rightward],
    [shaft, rightward, leftward],
    [rightward, shaft, leftward],
    [rightward, leftward, shaft],
  ])
    for (const pause of [360, 700]) {
      const state = pushes(level, order, [pause, pause, 1000])
      const name = order.map((job) => job.ball + 1).join('-')
      assert.equal(!!(state.active & teal), name === '2-3-1', name + ' every ' + pause)
    }
})

test('one player sends the second and the third ball of design 32 down without waiting in between', () => {
  const level = design(32)
  for (const pause of [0, 60, 150, 400]) {
    const state = pushes(level, [leftward, rightward, shaft], [pause, 360, 1000])
    assert.equal(state.active, red | orange | teal, 'after ' + pause)
  }
})

// Deterministic random keys for two players who do whatever they like.
function dice(seed) {
  let value = seed
  return () => (value = (value * 1664525 + 1013904223) >>> 0) / 4294967296
}
function romp(level, state, random, ticks, check) {
  let keys = [0, 0]
  for (let time = 0; time < ticks; time++) {
    if (time % 20 === 0) keys = keys.map(() => Math.floor(random() * 3) | (random() < 0.4 ? jump : 0))
    advance(level, state, keys)
    check()
  }
}

test('nobody gets into the ways of the balls in design 32', () => {
  const level = design(32)
  const random = dice(32)
  for (const [left, top] of [
    [90, 468],
    [290, 468],
    [390, 526],
    [503, 468],
    [600, 526],
    [763, 588],
    [924, 642],
  ])
    for (const latches of [0, orange | red | teal])
      for (const balls of [true, false]) {
        const state = scene(
          level,
          both.map((role) => [left + role * 20, top]),
          latches,
        )
        if (!balls) state.balls = []
        romp(level, state, random, 1500, () => {
          for (const actor of state.players) {
            const beyondShaft = actor.left < 36 && actor.top > 434
            const belowTable = actor.left < 676 && actor.top > 532
            const inLastPit = actor.left < 784 && actor.top > 612
            assert.ok(!beyondShaft && !belowTable && !inLastPit, 'at ' + actor.left + ',' + actor.top)
          }
        })
      }
  // Whoever keeps running and jumping at a slot stays outside as well.
  for (const [left, top, key] of [
    [400, 526, toLeft],
    [400, 526, toRight],
    [120, 468, toLeft],
  ])
    for (const every of [1000, 45, 70]) {
      const state = scene(level, [[left, top]])
      state.balls = []
      for (let time = 0; time < 500; time++) {
        const hopping = every < 100 && time % every < 8
        // Without jumps nobody leaves the table, with them the ledges above it are within reach.
        advance(level, state, [key | (hopping ? jump : 0), 0])
        const [fire] = state.players
        assert.ok(fire.top < 526.1 && fire.left > 35, 'at ' + fire.left + ',' + fire.top)
      }
    }
})

test('the balls on the table of design 32 leave it only on their own side', () => {
  const level = design(32)
  const random = dice(7)
  for (let turn = 0; turn < 24; turn++) {
    const state = scene(
      level,
      both.map(() => [340 + random() * 110, 440]),
    )
    for (const actor of state.players) actor.grounded = false
    romp(level, state, random, 700, () => {
      const [, second, third] = state.balls
      if (second.top > 534 && second.top < 545) assert.ok(second.left < 330, 'second at ' + second.left)
      if (third.top > 534 && third.top < 545) assert.ok(third.left > 460, 'third at ' + third.left)
    })
  }
})

test('the table and the hollow beside it in design 32 let everyone out again', () => {
  climbs(design(32), [
    { from: 340, top: 526, key: toLeft, to: 468 },
    { from: 420, top: 526, key: toRight, to: 468 },
    { from: 565, top: 526, key: toLeft, to: 468 },
    { from: 610, top: 526, key: toRight, to: 468 },
  ])
})

test('the purple gate of design 32 closes the hall while it opens the way below', () => {
  const level = design(32)
  const walk = (latches, places, keys, ticks = 300) => {
    const state = scene(level, places, latches)
    for (let time = 0; time < ticks; time++) {
      state.latches = latches
      const pressed = time % 50 < 8 ? jump : 0
      advance(level, state, [keys[0] | pressed, keys[1] | pressed])
    }
    return state.players
  }
  // One walks through the hall above, the other one along the floor below.
  const ways = [
    [
      [290, 288],
      [290, 386],
    ],
    [
      [430, 288],
      [430, 386],
    ],
  ]
  for (const [index, places] of ways.entries()) {
    const key = index ? toLeft : toRight
    const passed = (actor) => (index ? actor.left < 330 : actor.left > 362)
    const [above, below] = walk(0, places, [key, key])
    assert.ok(passed(above) && !passed(below), 'shut ' + above.left + ' ' + below.left)
    const [stopped, free] = walk(purple, places, [key, key])
    assert.ok(!passed(stopped) && passed(free), 'open ' + stopped.left + ' ' + free.left)
  }
  // It pushes whoever stands over it to the nearer side.
  for (const [left, side] of [
    [336, -1],
    [356, 1],
  ]) {
    const state = scene(level, [[left, 288]])
    for (let time = 0; time < 240; time++) {
      state.latches = purple
      advance(level, state, [0, 0])
    }
    const [fire] = state.players
    assert.equal(state.gates[2], 1)
    assert.ok((fire.left - 346) * side >= 27.9 && fire.top === 288, 'at ' + fire.left + ',' + fire.top)
  }
})

test('the two hatches on the left of design 32 have a button each', () => {
  const level = design(32)
  const offsets = (state) => state.platforms.map((slab) => slab.offset)
  const standing = scene(level, [[245, 386]])
  for (let time = 0; time < 200; time++) advance(level, standing, [0, 0])
  assert.equal(standing.active, blue)
  assert.deepEqual(offsets(standing), [99, 0, 0, 0, 0])
  const resting = scene(level, [])
  Object.assign(resting.balls[2], { left: 160, top: 660, grounded: false })
  for (let time = 0; time < 200; time++) advance(level, resting, [0, 0])
  assert.equal(resting.active, orange)
  assert.deepEqual(offsets(resting), [0, 0, 0, 66, 0])
})

test('the editor keeps the polished stone of design 32 and gives it to no other level', () => {
  const level = design(32)
  assert.deepEqual(normalize(level, level), level)
  assert.ok(level.smooth)
  assert.deepEqual(
    levels.filter((other) => other.smooth).map((other) => other.id),
    [32],
  )
  assert.ok(!('smooth' in normalize({ ...level, smooth: undefined }, level)))
})
