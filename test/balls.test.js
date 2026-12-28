import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, advance, actorHeight, actorRadius, gateLength } from '../public/physics.js'
import { along, ballRadius, basketTop, swingBar } from '../public/machines.js'
import { design } from './play.js'

const ground = { left: 0, top: 640, width: 1200, depth: 40 }
const scene = (parts = {}) => ({
  id: 1,
  kind: 'duo',
  par: 60,
  floors: [ground],
  pools: [],
  gems: [],
  pads: [],
  gates: [],
  lifts: [],
  crates: [],
  balls: [],
  // Both wait on a shelf of their own, away from the balls.
  spawns: [
    { left: 30, top: 60, face: 1 },
    { left: 80, top: 60, face: 1 },
  ],
  exits: [
    { left: 1100, top: 640 },
    { left: 1160, top: 640 },
  ],
  ...parts,
  floors: [{ left: 0, top: 60, width: 110, depth: 16 }, ...(parts.floors || [ground])],
})
const run = (level, state, ticks, keys = [0, 0], check = () => {}) => {
  for (let tick = 0; tick < ticks; tick++) {
    advance(level, state, keys)
    check(tick)
  }
}
const start = (level, setup = {}) => {
  const state = begin(level)
  Object.assign(state.balls[0], setup)
  return { state, ball: state.balls[0], players: state.players }
}
const rolling = (speed) => ({ horizontal: speed, spin: speed / ballRadius })
const place = (actor, left, top = 640, more = {}) => Object.assign(actor, { left, top, ...more })
const near = (value, wanted, slack, name = '') =>
  assert.ok(Math.abs(value - wanted) <= slack, name + ' ' + value + ' instead of ' + wanted)

// How deep a circle reaches into a convex block with clockwise corners.
function overlap(corners, left, top) {
  let distance = -Infinity
  let side
  for (const [index, [fromLeft, fromTop]] of corners.entries()) {
    const [toLeft, toTop] = corners[(index + 1) % corners.length]
    const length = Math.hypot(toLeft - fromLeft, toTop - fromTop)
    const apart = ((left - fromLeft) * (toTop - fromTop) - (top - fromTop) * (toLeft - fromLeft)) / length
    if (apart > distance) {
      distance = apart
      side = [fromLeft, fromTop, toLeft - fromLeft, toTop - fromTop, length]
    }
  }
  if (distance <= 0) return ballRadius - distance
  const [fromLeft, fromTop, across, down, length] = side
  const share = Math.max(
    0,
    Math.min(1, ((left - fromLeft) * across + (top - fromTop) * down) / length / length),
  )
  return ballRadius - Math.hypot(left - fromLeft - share * across, top - fromTop - share * down)
}
const rectangle = (left, top, width, depth) => [
  [left, top],
  [left + width, top],
  [left + width, top + depth],
  [left, top + depth],
]
function stonesOf(level) {
  const wedges = (level.ramps || []).map(({ left, top, width, end, ceiling }) => {
    const right = left + width
    const upper = Math.min(top, end)
    if (ceiling)
      return [
        [left, upper],
        [right, upper],
        [top > end ? left : right, Math.max(top, end)],
      ]
    return [
      [left, top],
      [right, end],
      [top > end ? right : left, Math.max(top, end)],
    ]
  })
  return [
    ...level.floors.map((floor) => rectangle(floor.left, floor.top, floor.width, floor.depth)),
    ...wedges,
  ]
}
const deepest = (stones, { left, top }) =>
  Math.max(...stones.map((corners) => overlap(corners, left, top - ballRadius)))
function insidePlayer(actor, ball) {
  const middle = ball.top - ballRadius
  const neck = actor.top - actorHeight + actorRadius
  if (middle < neck) return ballRadius + actorRadius - Math.hypot(actor.left - ball.left, neck - middle)
  const across = Math.max(0, Math.abs(actor.left - ball.left) - actorRadius)
  return ballRadius - Math.hypot(across, Math.max(0, middle - actor.top))
}

test('a ball rolls down a slope with five sevenths of the pull along it', () => {
  for (const drop of [60, 150, 300]) {
    const ramp = { left: 200, top: 300, width: 300, end: 300 + drop, ceiling: false }
    const length = Math.hypot(1, drop / 300)
    const level = scene({
      floors: [ground],
      ramps: [ramp],
      balls: [{ left: 260, top: 300 + drop / 5 + ballRadius * (1 - length) }],
    })
    const { state, ball } = start(level)
    run(level, state, 10)
    const before = Math.hypot(ball.horizontal, ball.velocity)
    run(level, state, 60, [0, 0], () => assert.ok(ball.grounded))
    const gained = (Math.hypot(ball.horizontal, ball.velocity) - before) / 60
    // The small rolling resistance is all that is missing.
    near(gained, (0.07 * (drop / 300) * 5) / 7 / length - 0.004, 0.0005, 'slope ' + drop)
    near(ball.spin * ballRadius, Math.hypot(ball.horizontal, ball.velocity), 0.03, 'spin')
  }
})
test('a ball at rest stays exactly where it is, a rolling one goes far and stops', () => {
  const level = scene({ balls: [{ left: 300, top: 640 }] })
  const { state, ball } = start(level)
  run(level, state, 300)
  assert.deepEqual([ball.left, ball.top, ball.angle, ball.grounded], [300, 640, 0, true])
  Object.assign(ball, rolling(2))
  run(level, state, 700, [0, 0], () => assert.equal(ball.top, 640))
  near(ball.left, 800, 20)
  near(Math.cos(ball.angle), Math.cos((ball.left - 300) / ballRadius), 0.05, 'turned')
  assert.equal(ball.horizontal, 0)
  assert.equal(ball.spin, 0)
})
test('seams between level floors and pools do not disturb a rolling ball', () => {
  const pieces = Array.from({ length: 24 }, (item, index) => ({
    left: index * 50,
    top: 640,
    width: 50,
    depth: 16,
  }))
  const level = scene({ floors: pieces, pools: [{ left: 300, top: 640, width: 200, role: 0 }] })
  const smooth = scene()
  for (const speed of [0.7, 2.25, 7.9]) {
    const balls = [level, smooth].map((course) => {
      const { state, ball } = start({ ...course, balls: [{ left: 100, top: 640 }] }, rolling(speed))
      run(course, state, 130, [0, 0], () => assert.equal(ball.top, 640))
      return ball
    })
    assert.deepEqual(balls[0], balls[1])
  }
})
test('a ball rolls through the joints of floors and ramps both ways', () => {
  const parts = {
    floors: [
      { left: 0, top: 640, width: 400, depth: 40 },
      { left: 400, top: 640, width: 200, depth: 40 },
      { left: 600, top: 560, width: 600, depth: 120 },
    ],
    ramps: [{ left: 440, top: 640, width: 160, end: 560, ceiling: false }],
  }
  const level = scene(parts)
  const stones = stonesOf(level)
  const roll = (left, top, speed, ticks) => {
    const { state, ball } = start({ ...level, balls: [{ left, top }] }, rolling(speed))
    run(level, state, ticks, [0, 0], () => assert.ok(deepest(stones, ball) < 0.05))
    return ball
  }
  const up = roll(300, 640, 5, 160)
  assert.ok(up.left > 700 && up.top === 560, 'reached ' + up.left + ',' + up.top)
  const down = roll(700, 560, -1.5, 260)
  assert.ok(down.left < 330 && down.top === 640, 'reached ' + down.left + ',' + down.top)
  // Too slow for the climb: it turns round and comes back.
  const back = roll(300, 640, 2, 500)
  assert.ok(back.left < 300 && back.top === 640)
})
test('a funnel leads balls through its throat', () => {
  const level = scene({
    floors: [
      ground,
      { left: 300, top: 300, width: 80, depth: 200 },
      { left: 420, top: 300, width: 80, depth: 200 },
    ],
    ramps: [
      { left: 300, top: 200, width: 80, end: 300, ceiling: false },
      { left: 420, top: 300, width: 80, end: 200, ceiling: false },
    ],
    balls: [
      { left: 330, top: 190 },
      { left: 480, top: 190 },
      { left: 400, top: 120 },
    ],
  })
  const stones = stonesOf(level)
  const state = begin(level)
  for (const ball of state.balls) ball.grounded = false
  run(level, state, 1500, [0, 0], () => {
    for (const ball of state.balls) assert.ok(deepest(stones, ball) < 1)
  })
  for (const ball of state.balls) near(ball.top, 640, 0.01)
})
test('nothing thin is passed at top speed and a hard landing bounces only a little', () => {
  const level = scene({
    floors: [
      ground,
      { left: 200, top: 400, width: 400, depth: 16 },
      { left: 700, top: 500, width: 16, depth: 140 },
    ],
    balls: [{ left: 400, top: 100 }],
  })
  const { state, ball } = start(level, { velocity: 8, grounded: false })
  let height = 0
  run(level, state, 200, [0, 0], (tick) => {
    if (tick > 45) height = Math.max(height, 400 - ball.top)
    assert.ok(ball.top <= 400)
  })
  assert.ok(height > 4 && height < 30, 'bounced ' + height)
  assert.equal(ball.top, 400)
  Object.assign(ball, { left: 640, top: 600, horizontal: 8, velocity: 0 })
  run(level, state, 60, [0, 0], () => assert.ok(ball.left <= 700 - ballRadius + 0.01))
})
test('a sloped ceiling and the tall side of a ramp stop a ball', () => {
  const level = scene({
    ramps: [
      { left: 500, top: 560, width: 100, end: 640, ceiling: true },
      { left: 200, top: 540, width: 80, end: 640, ceiling: false },
    ],
    balls: [{ left: 420, top: 640 }],
  })
  const stones = stonesOf(level)
  const { state, ball } = start(level, rolling(6))
  let farthest = 0
  run(level, state, 300, [0, 0], () => {
    farthest = Math.max(farthest, ball.left)
    assert.ok(deepest(stones, ball) < 1)
  })
  assert.ok(farthest > 510 && farthest < 580, 'reached ' + farthest)
  Object.assign(ball, { left: 100, top: 640 }, rolling(4))
  run(level, state, 200, [0, 0], () => assert.ok(ball.left <= 200 - ballRadius + 0.01))
})
test('a closed gate holds a ball, an opening one lets it through and never shuts on it', () => {
  const pads = [{ left: 900, top: 640, channel: 0, lever: false, rest: 0 }]
  const gates = [{ left: 500, top: 640, channel: 0 }]
  const ramps = [{ left: 200, top: 580, width: 120, end: 640, ceiling: false }]
  const level = scene({
    floors: [ground, { left: 110, top: 580, width: 90, depth: 60 }],
    pads,
    gates,
    ramps,
    balls: [{ left: 150, top: 580 }],
  })
  const { state, ball, players } = start(level, rolling(1))
  run(level, state, 400)
  assert.ok(ball.left <= 484 - ballRadius + 0.01 && ball.left > 400, 'at ' + ball.left)
  place(ball, 380)
  Object.assign(ball, rolling(1.3))
  place(players[0], 900)
  const outside = () => {
    const height = gateLength * (1 - state.gates[0])
    if (height < 1) return
    const depth = overlap(rectangle(484, 640 - gateLength, 32, height), ball.left, ball.top - ballRadius)
    assert.ok(depth < 0.5, 'in the gate by ' + depth)
  }
  run(level, state, 90, [0, 0], outside)
  assert.ok(Math.abs(ball.left - 500) < 32, 'at ' + ball.left)
  // The button is let go while the ball is in the doorway.
  place(players[0], 1000)
  run(level, state, 200, [0, 0], outside)
  assert.ok(ball.left > 540, 'at ' + ball.left)
  assert.equal(state.gates[0], 0)
})
test('balls exchange momentum and lose a little of it', () => {
  const level = scene({
    balls: [
      { left: 300, top: 640 },
      { left: 400, top: 640 },
    ],
  })
  const { state, ball } = start(level, rolling(3))
  const [, other] = state.balls
  run(level, state, 26)
  const total = ball.horizontal + other.horizontal
  assert.ok(other.horizontal > 2 && other.horizontal < 3, 'struck ' + other.horizontal)
  assert.ok(ball.horizontal < other.horizontal && total <= 3)
  run(level, state, 600, [0, 0], () => assert.ok(other.left - ball.left > 2 * ballRadius - 0.5))
  // Two that meet head-on both roll back.
  Object.assign(ball, { left: 300 }, rolling(2))
  Object.assign(other, { left: 400 }, rolling(-2))
  run(level, state, 22)
  assert.ok(ball.horizontal < 0 && other.horizontal > 0)
  near(ball.horizontal, -other.horizontal, 1e-9)
})
test('a ball presses a button and holds it, on open ground and in a pit', () => {
  const pads = [{ left: 600, top: 640, channel: 0, lever: false, rest: 0 }]
  const gates = [{ left: 1000, top: 640, channel: 0 }]
  const open = scene({ pads, gates, balls: [{ left: 500, top: 640 }] })
  for (const speed of [1.4, 2.25]) {
    const { state, ball } = start(open, rolling(speed))
    run(open, state, 300)
    near(ball.left, 600, 16, 'rolling at ' + speed)
    assert.equal(ball.top, 636)
    assert.equal(state.gates[0], 1)
  }
  // A quick one rolls on.
  const passing = start(open, rolling(5))
  run(open, passing.state, 200, [0, 0], () => assert.ok(passing.ball.top > 600))
  assert.ok(passing.ball.left > 900)
  for (const width of [40, 52, 64, 80]) {
    const pit = scene({
      floors: [
        { left: 0, top: 560, width: 600 - width / 2, depth: 120 },
        { left: 600 - width / 2, top: 640, width, depth: 40 },
        { left: 600 + width / 2, top: 560, width: 600 - width / 2, depth: 120 },
      ],
      pads,
      gates: [{ left: 1000, top: 560, channel: 0 }],
      balls: [{ left: 500, top: 560 }],
    })
    const { state, ball } = start(pit, rolling(2))
    run(pit, state, 500)
    assert.equal(state.gates[0], 1, 'pit of ' + width + ' leaves the ball at ' + ball.left + ',' + ball.top)
    assert.ok(ball.grounded && ball.horizontal === 0)
    const { left, top } = ball
    run(pit, state, 300)
    assert.deepEqual([ball.left, ball.top], [left, top])
  }
})
test('a second ball does not settle on the first in a narrow pit, and the button stays pressed', () => {
  // The pit is hardly wider than a ball. The ledge to its right is lower than the ball on top would be.
  const level = scene({
    floors: [
      ground,
      { left: 300, top: 560, width: 200, depth: 80 },
      { left: 535, top: 608, width: 40, depth: 32 },
      { left: 700, top: 560, width: 200, depth: 80 },
    ],
    pads: [{ left: 517.5, top: 640, channel: 0, lever: false }],
    balls: [
      { left: 517.5, top: 640 },
      { left: 517.5, top: 580 },
    ],
  })
  const { state } = start(level)
  run(level, state, 400)
  assert.equal(state.active & 1, 1)
  const [lower, upper] = state.balls
  near(lower.top, 636, 0.6)
  assert.ok(upper.left > 540 && upper.top === 608, 'rests at ' + upper.left + ', ' + upper.top)
})
test('two balls never form an arch between a wall and a slope', () => {
  const slope = 17 / 27
  const level = scene({
    floors: [
      ground,
      { left: 200, top: 440, width: 100, depth: 200 },
      { left: 333, top: 556, width: 200, depth: 84 },
    ],
    ramps: [{ left: 333, top: 556, width: 200, end: 556 - 200 * slope, ceiling: false }],
    balls: [
      { left: 316, top: 500 },
      { left: 341, top: 540 },
    ],
  })
  for (let left = 339; left < 344; left += 0.1) {
    // The upper ball leans on the wall and on the lower one, which rests on the slope.
    const top = 556 - slope * (left - 333) - ballRadius * (Math.hypot(1, slope) - 1)
    const rise = Math.sqrt((2 * ballRadius) ** 2 - (left - 316) ** 2)
    const { state } = start(level, { top: top - rise })
    Object.assign(state.balls[1], { left, top })
    run(level, state, 900)
    assert.ok(Math.max(...state.balls.map((ball) => ball.top)) > 630, 'held at ' + left)
  }
})

test('a player starts a ball slowly, then runs behind it, in both directions', () => {
  for (const side of [1, -1]) {
    const level = scene({ balls: [{ left: 600, top: 640 }] })
    const { state, ball, players } = start(level)
    place(players[0], 600 - side * 60)
    const keys = [side > 0 ? 2 : 1, 0]
    const apart = () =>
      assert.ok((ball.left - players[0].left) * side >= ballRadius + actorRadius - 0.01, 'inside the ball')
    run(level, state, 45, keys, apart)
    const early = Math.abs(ball.horizontal)
    assert.ok(early > 0.3 && early < 1.4, 'early speed ' + early)
    assert.ok(players[0].strain > 0.2)
    run(level, state, 110, keys, apart)
    assert.ok(Math.abs(ball.horizontal) > 2.1)
    run(level, state, 300, [0, 0], apart)
    assert.ok((ball.left - 600) * side > 400, 'rolled ' + (ball.left - 600))
  }
})
test('a pushed ball climbs a ramp, and presses nobody into a wall', () => {
  // The feet slip on a slope. One as steep as those in the levels takes no run-up, 45 degrees do.
  for (const [from, rise] of [
    [500, 85],
    [400, 100],
  ]) {
    const crest = 640 - rise
    const level = scene({
      floors: [ground, { left: 700, top: crest, width: 500, depth: rise }],
      ramps: [{ left: 600, top: 640, width: 100, end: crest, ceiling: false }],
      balls: [{ left: 560, top: 640 }],
    })
    const { state, ball, players } = start(level)
    place(players[0], from)
    run(level, state, 420, [2, 0])
    assert.ok(ball.left > 800 && ball.top === crest, 'reached ' + ball.left + ',' + ball.top)
  }
  const corner = scene({ balls: [{ left: 80, top: 640 }] })
  const trapped = start(corner)
  place(trapped.players[0], 16)
  place(trapped.players[1], 140)
  run(corner, trapped.state, 300, [0, 1], () => {
    assert.ok(trapped.players[0].left >= 16)
    for (const actor of trapped.players) assert.ok(insidePlayer(actor, trapped.ball) < 0.5)
  })
  near(trapped.ball.left, 44, 0.5)
  near(trapped.ball.spin, 0, 1e-6)
})
test('a fast ball shoves a standing player along without hurting or passing', () => {
  const level = scene({ balls: [{ left: 300, top: 640 }] })
  for (const speed of [2, 4, 8]) {
    const { state, ball, players } = start(level, rolling(speed))
    place(players[0], 420)
    let quickest = 0
    run(level, state, 400, [0, 0], () => {
      quickest = Math.max(quickest, players[0].horizontal)
      assert.ok(insidePlayer(players[0], ball) < 0.5)
      assert.equal(players[0].top, 640)
    })
    assert.equal(state.dead, -1)
    assert.ok(players[0].left > 420 && players[0].left < 700, 'shoved to ' + players[0].left)
    assert.ok(quickest < speed * 0.75)
  }
  // Running against it stops the ball and turns it round.
  const { state, ball, players } = start(level, rolling(3))
  place(players[0], 460)
  run(level, state, 200, [1, 0])
  assert.ok(ball.horizontal < -1)
})
test('whoever lands beside the middle of a ball slips off, the ball rolls out the other way', () => {
  const level = scene({ balls: [{ left: 600, top: 640 }] })
  for (const offset of [-24, -16, -8, 8, 16, 24]) {
    const { state, ball, players } = start(level)
    place(players[0], 600 + offset, 560, { grounded: false })
    let quickest = 0
    let before = players[0].left
    run(level, state, 260, [0, 0], () => {
      quickest = Math.max(quickest, Math.abs(players[0].left - before))
      before = players[0].left
      assert.ok(insidePlayer(players[0], ball) < 0.5)
    })
    assert.equal(players[0].top, 640)
    assert.ok((players[0].left - 600) * offset > 0 && (ball.left - 600) * offset < 0)
    assert.ok(quickest < 3.1, 'jumped sideways by ' + quickest)
  }
  const walker = start(level)
  place(walker.players[0], 600, 608)
  run(level, walker.state, 90, [2, 0])
  assert.ok(walker.players[0].left > 640 && walker.players[0].top === 640)
  assert.ok(walker.ball.left < 600)
})
test('a ball in a pit is a firm step to jump from', () => {
  const level = scene({
    floors: [
      { left: 0, top: 560, width: 580, depth: 120 },
      { left: 580, top: 640, width: 44, depth: 40 },
      { left: 624, top: 560, width: 576, depth: 120 },
    ],
    balls: [{ left: 600, top: 640 }],
  })
  for (const offset of [-6, 0, 6]) {
    const { state, players } = start(level)
    const [jumper] = players
    place(jumper, 602 + offset, 600, { grounded: false })
    run(level, state, 200)
    assert.ok(jumper.grounded)
    near(jumper.top, 608, 0.5)
    run(level, state, 60, [0, 0], () => assert.ok(jumper.grounded))
    let highest = 640
    run(level, state, 60, [4, 0], () => (highest = Math.min(highest, jumper.top)))
    assert.ok(highest < 505, 'jumped to ' + highest)
    run(level, state, 160, [0, 0])
    run(level, state, 1, [4, 0])
    run(level, state, 130, [2, 0])
    assert.equal(jumper.top, 560)
  }
})
test('a ball counts as one load on baskets, seesaws and swings', () => {
  const pulley = { centers: [400, 700], top: 400, width: 120, travel: 100, start: 0, axle: 150, offset: 0 }
  const hanging = scene({ pulleys: [pulley], balls: [{ left: 400, top: 400 }] })
  const lifted = start(hanging)
  run(hanging, lifted.state, 300)
  assert.deepEqual(lifted.state.pulleys[0].loads, [1, 0])
  assert.equal(lifted.ball.top, basketTop(pulley, 0, 100))
  // Balanced by one player on the other side.
  const even = start(hanging)
  place(even.players[0], 700, 400)
  run(hanging, even.state, 200, [0, 0], () => assert.deepEqual(even.state.pulleys[0].loads, [1, 1]))
  assert.equal(even.ball.top, 400)

  const plank = { center: 600, top: 500, width: 400, limit: 0.25 }
  const tipping = scene({ seesaws: [plank], balls: [{ left: 700, top: 500 }] })
  const tipped = start(tipping)
  run(tipping, tipped.state, 30)
  assert.ok(tipped.state.seesaws[0].angle > 0.02 && tipped.state.seesaws[0].torque > 90)
  run(tipping, tipped.state, 600)
  assert.equal(tipped.ball.top, 640)

  const chain = { center: 600, top: 300, drop: 110, width: 120, start: 0 }
  const swinging = scene({ swings: [chain], balls: [{ left: 640, top: 410 }] })
  const swung = start(swinging)
  run(swinging, swung.state, 12)
  const { angle, tilt } = swung.state.swings[0]
  assert.ok(tilt > 0.02, 'the bar leaned by ' + tilt)
  assert.ok(swung.ball.grounded)
  // A ball rests on a slope beside its lowest point.
  near(swung.ball.top, along(swingBar(chain, angle, tilt), swung.ball.left), 1, 'on the bar')
  run(swinging, swung.state, 400)
  assert.equal(swung.ball.top, 640)
})
test('platforms and lifts carry a ball, and a platform waits above one', () => {
  const pads = [{ left: 60, top: 640, channel: 1, lever: false, rest: 0 }]
  const level = scene({
    pads,
    platforms: [
      { left: 400, top: 540, width: 130, travel: -78, channel: 1 },
      { left: 700, top: 540, width: 130, travel: 78, channel: 1 },
    ],
    lifts: [{ left: 900, top: 640, width: 100 }],
    balls: [
      { left: 460, top: 540 },
      { left: 760, top: 640 },
      { left: 950, top: 640 },
    ],
  })
  const { state, players } = start(level)
  place(players[0], 60)
  let highest = 640
  run(level, state, 240, [0, 0], () => {
    highest = Math.min(highest, state.balls[2].top)
    near(state.balls[0].top, 540 + state.platforms[0].offset, 0.1)
    assert.ok(540 + state.platforms[1].offset + 22 <= state.balls[1].top - 2 * ballRadius + 0.02)
  })
  assert.equal(state.balls[0].top, 462)
  assert.equal(state.balls[1].top, 640)
  near(highest, 498.4, 0.5)
})
test('a deck that slides away under a ball drags it along by its rim', () => {
  for (const travel of [260, -260]) {
    const level = scene({
      pads: [{ left: 60, top: 640, channel: 1, lever: false, rest: 0 }],
      platforms: [{ left: 500, top: 540, width: 330, travel, channel: 1, sideways: true }],
      balls: [{ left: 665, top: 540 }],
    })
    const { state, ball, players } = start(level)
    place(players[0], 60)
    const way = Math.sign(travel)
    // A rolling sphere takes over two sevenths of the speed below it, its drag adds a little.
    run(level, state, 50, [0, 0], (tick) => {
      const pace = state.platforms[0].velocity * way
      if (tick > 20) near(ball.horizontal * way, (pace * 2) / 7 + 0.004 * (tick - 10), 0.05)
    })
    assert.equal(state.platforms[0].velocity * way, 1.7)
    run(level, state, 100, [0, 0], () => near(ball.top, 540, 0.02))
    assert.ok((ball.left - 665) * way > 40)
    run(level, state, 500)
    assert.equal(ball.horizontal, 0)
    near(ball.top, 540, 0.02)
  }
})
test('a sliding deck waits for a ball in front of it and leaves one at a wall behind', () => {
  const stage = {
    pads: [{ left: 60, top: 640, channel: 1, lever: false, rest: 0 }],
    platforms: [{ left: 500, top: 540, width: 130, travel: 260, channel: 1, sideways: true }],
  }
  const ahead = scene({
    ...stage,
    floors: [ground, { left: 700, top: 556, width: 60, depth: 20 }],
    balls: [{ left: 730, top: 556 }],
  })
  const { state, ball, players } = start(ahead)
  place(players[0], 60)
  run(ahead, state, 300, [0, 0], () => {
    assert.ok(500 + state.platforms[0].offset + 130 <= ball.left - ballRadius + 0.02)
  })
  assert.equal(ball.left, 730)
  const walled = scene({
    ...stage,
    floors: [ground, { left: 640, top: 400, width: 30, depth: 240 }],
    balls: [{ left: 600, top: 540 }],
  })
  const other = start(walled)
  place(other.players[0], 60)
  run(walled, other.state, 300, [0, 0], () => assert.ok(other.ball.left <= 640 - ballRadius + 0.02))
  assert.equal(other.state.platforms[0].offset, 260)
})
test('a rising platform or basket cannot press a ball into the edge of a ledge', () => {
  // The ledge begins exactly where the deck ends, so its corner comes down on the crown of the ball.
  const ledge = { left: 450, top: 347, width: 128, depth: 24 }
  const stage = {
    floors: [ground, ledge],
    pads: [{ left: 800, top: 640, channel: 0, lever: false, rest: 0 }],
    platforms: [{ left: 317, top: 431, width: 133, travel: -84, channel: 0 }],
  }
  const pulley = { centers: [400, 700], top: 431, width: 100, travel: 100, start: 100, axle: 100, offset: 0 }
  const hoist = { floors: [ground, ledge], pulleys: [pulley] }
  for (const [parts, top] of [
    [stage, 431],
    [hoist, 531],
  ])
    for (const left of [440, 449, 450, 450.3, 450.6, 451]) {
      const level = scene({ ...parts, balls: [{ left, top }] })
      const stones = stonesOf(level)
      const { state, ball, players } = start(level)
      if (parts === stage) place(players[0], 800)
      else for (const [role, actor] of players.entries()) place(actor, 690 + role * 20, 331)
      // The deck is already under way when the ball lies on its edge.
      run(level, state, 45, [0, 0], () => Object.assign(ball, { left, horizontal: 0 }))
      run(level, state, 200, [0, 0], () => assert.ok(deepest(stones, ball) < 0.5, left + ' at ' + ball.left))
    }
})
test('the jet of a fan holds a ball lower than a crate', () => {
  const fan = { left: 400, top: 640, width: 104, reach: 240 }
  const level = scene({ fans: [fan], balls: [{ left: 452, top: 640 }] })
  const box = scene({ fans: [fan], crates: [{ left: 452, top: 640 }] })
  const { state, ball } = start(level)
  const other = begin(box)
  run(level, state, 1500)
  run(box, other, 1500)
  assert.ok(
    ball.top < 620 && ball.top > other.crates[0].top + 5,
    'ball ' + ball.top + ', crate ' + other.crates[0].top,
  )
})
test('a crate and a ball push each other without overlapping', () => {
  const level = scene({ crates: [{ left: 400, top: 640 }], balls: [{ left: 460, top: 640 }] })
  const { state, ball, players } = start(level)
  const [crate] = state.crates
  place(players[0], 340)
  const apart = () =>
    assert.ok(overlap(rectangle(crate.left - 23, crate.top - 46, 46, 46), ball.left, ball.top - 16) < 0.5)
  run(level, state, 900, [2, 0], apart)
  // The wall stops the ball, the ball stops the crate, the crate stops the player.
  near(ball.left, 1184, 0.5)
  near(crate.left, 1145, 1)
  Object.assign(ball, { left: 600 }, rolling(5))
  crate.left = 700
  place(players[0], 300)
  run(level, state, 200, [0, 0], apart)
  assert.ok(crate.left > 703 && crate.left < 760, 'crate at ' + crate.left)
})
test('a state sent as text goes on in exactly the same way, and older data has no balls', () => {
  const level = scene({
    ramps: [{ left: 300, top: 500, width: 200, end: 640, ceiling: false }],
    floors: [ground, { left: 200, top: 500, width: 100, depth: 140 }],
    balls: [
      { left: 280, top: 500 },
      { left: 700, top: 640 },
    ],
  })
  const { state, players } = start(level, rolling(1))
  place(players[0], 640)
  let copy = structuredClone(state)
  run(level, state, 400, [2, 0], () => {
    copy = JSON.parse(JSON.stringify(copy))
    advance(level, copy, [2, 0])
    assert.deepEqual(copy, state)
  })
  const { balls, ...older } = scene()
  const { balls: none, ...sent } = begin(older)
  assert.deepEqual([balls, none], [[], []])
  run(older, sent, 30, [2, 1])
  assert.equal(sent.ticks, 30)
})
test('random play never leaves a ball or a player inside stone or each other', () => {
  let seed = 4
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
  let cost = 0
  let ticks = 0
  for (let round = 0; round < 60; round++) {
    const course = { ...design(1 + (round % 4)), pools: [] }
    const stones = stonesOf(course)
    const doors = course.gates.map((gate) => rectangle(gate.left - 16, gate.top - gateLength, 32, gateLength))
    const balls = []
    while (balls.length < 4) {
      const ball = { left: 20 + random() * 1160, top: 40 + random() * 600 }
      const free = balls.every((other) => Math.hypot(ball.left - other.left, ball.top - other.top) > 33)
      if (free && deepest([...stones, ...doors], ball) < 0) balls.push(ball)
    }
    const level = { ...course, balls }
    const state = begin(level)
    let keys = [0, 0]
    for (let tick = 0; tick < 700; tick++) {
      if (tick % 12 === 0) keys = keys.map((held) => (random() < 0.4 ? Math.floor(random() * 8) : held))
      if (random() < 0.004) {
        const ball = state.balls[Math.floor(random() * 4)]
        Object.assign(ball, { horizontal: random() * 16 - 8, velocity: random() * 12 - 6 })
      }
      const clock = performance.now()
      advance(level, state, keys)
      cost += performance.now() - clock
      ticks++
      if (state.dead >= 0 || state.finishedAt) break
      const where = 'round ' + round + ', tick ' + tick
      for (const [index, ball] of state.balls.entries()) {
        assert.ok(Number.isFinite(ball.left + ball.top + ball.angle), where)
        const depth = deepest(stones, ball)
        assert.ok(depth < 1, where + ', in stone by ' + depth)
        for (const other of state.balls.slice(index + 1))
          assert.ok(Math.hypot(ball.left - other.left, ball.top - other.top) > 2 * ballRadius - 2, where)
        for (const actor of state.players) assert.ok(insidePlayer(actor, ball) < 3, where)
      }
      for (const actor of state.players) {
        const inside = course.floors.find(
          (floor) =>
            actor.left > floor.left + 1 &&
            actor.left < floor.left + floor.width - 1 &&
            actor.top > floor.top + 3 &&
            actor.top - actorHeight < floor.top + floor.depth - 3,
        )
        assert.ok(!inside, where + ', player in ' + JSON.stringify(inside))
      }
    }
  }
  // Four balls take a fraction of this. The bound only catches a real slip on a busy machine.
  assert.ok(cost / ticks < 0.4, 'one tick took ' + cost / ticks + ' ms')
})
test('nobody hangs in the air between a held ball and a held crate', () => {
  for (const gap of [59.1, 59.3, 59.5, 59.7])
    for (let hold = 20; hold < 130; hold += 5) {
      const level = scene({
        floors: [
          ground,
          { left: 200, top: 500, width: 100, depth: 140 },
          { left: 339 + gap, top: 500, width: 100, depth: 140 },
        ],
        balls: [{ left: 316, top: 640 }],
        crates: [{ left: 316 + gap, top: 640 }],
      })
      const { state, players } = start(level)
      const actor = place(players[0], 280, 500)
      run(level, state, hold, [2, 0])
      run(level, state, 200)
      assert.ok(actor.grounded, 'gap ' + gap + ', held ' + hold + ', at ' + actor.left + ' ' + actor.top)
    }
})
test('whoever steps off a shelf beside a ball at a wall comes down to the floor', () => {
  for (const wall of [0, 100, 470, 472])
    for (let height = 540; height <= 600; height += 4)
      for (let step = 0; step < 20; step++) {
        const stones = wall ? [{ left: wall - 40, top: 480, width: 40, depth: 160 }] : []
        const level = scene({
          floors: [ground, ...stones, { left: wall + 60, top: height, width: 120, depth: 10 }],
          balls: [{ left: wall + 16.5, top: 640 }],
        })
        level.floors.shift()
        const { state, players } = start(level)
        place(players[1], 900)
        const actor = place(players[0], wall + 90 + step * 1.7, height)
        for (let tick = 0; tick < 200 && !(!actor.grounded && actor.left < wall + 47); tick++)
          advance(level, state, [1, 0])
        run(level, state, 300)
        assert.ok(actor.grounded, 'wall ' + wall + ' at ' + actor.left + ' ' + actor.top)
      }
})
test('a crate stops behind someone who is slowed down by a ball', () => {
  const level = scene({ balls: [{ left: 360, top: 640 }], crates: [{ left: 290, top: 640 }] })
  const { state, players } = start(level)
  place(players[0], 330)
  place(players[1], 250)
  run(level, state, 200, [2, 2], () => {
    assert.ok(players[0].left - state.crates[0].left >= 34.9, String(players[0].left - state.crates[0].left))
  })
  assert.ok(state.crates[0].left > 330)
})
test('a ball that comes to rest in poison drifts to the nearer bank', () => {
  const pool = { left: 400, top: 640, width: 280, role: 2 }
  for (let left = 404; left < 680; left += 8) {
    const { state, ball } = start(scene({ pools: [pool], balls: [{ left, top: 640 }] }))
    run(scene({ pools: [pool] }), state, 900)
    assert.ok(left < 540 ? ball.left < 400 && ball.left > 350 : ball.left > 680 && ball.left < 730)
    assert.equal(ball.horizontal, 0)
  }
  // A quick one rolls on as over stone, and pools that somebody can wade through have no current.
  const quick = [2, 0, 1].map((role) => {
    const level = scene({ pools: [{ ...pool, role }] })
    const { state, ball } = start(scene({ balls: [{ left: 380, top: 640 }] }), rolling(2))
    run(level, state, 900)
    return ball.left
  })
  assert.ok(quick[0] > 680)
  near(quick[0], quick[1], 0.01)
  for (const role of [0, 1]) {
    const level = scene({ pools: [{ ...pool, role }], balls: [{ left: 500, top: 640 }] })
    const { state, ball } = start(level)
    run(level, state, 300)
    assert.equal(ball.left, 500)
  }
})
test('a slow ball crosses poison the way it was rolling', () => {
  const level = scene({ pools: [{ left: 400, top: 640, width: 280, role: 2 }] })
  for (const speed of [0.1, 0.3, 0.6, 0.9])
    for (const [left, direction] of [
      [405, 1],
      [675, -1],
    ]) {
      const { state, ball } = start(scene({ balls: [{ left, top: 640 }] }), rolling(speed * direction))
      run(level, state, 1200)
      assert.ok(direction > 0 ? ball.left > 680 : ball.left < 400, speed + ' ended at ' + ball.left)
      assert.equal(ball.horizontal, 0)
    }
})
test('the poison current never keeps a ball swinging between two things that send it back', () => {
  const pools = [{ left: 400, top: 640, width: 400, role: 2 }]
  const uphill = [
    { left: 300, top: 580, width: 100, end: 640, ceiling: false },
    { left: 800, top: 640, width: 100, end: 580, ceiling: false },
  ]
  const button = (left) => ({ left, top: 640, channel: 0 })
  for (const [name, parts, left, top] of [
    ['button and crate', { pads: [button(440)], crates: [{ left: 540, top: 640 }] }, 485, 640],
    ['two buttons', { pads: [button(440), button(560)] }, 500, 640],
    ['valley', { ramps: uphill }, 340, 604],
    ['bank and crate', { ramps: uphill.slice(0, 1), crates: [{ left: 620, top: 640 }] }, 500, 640],
  ]) {
    const level = scene({ pools, ...parts, balls: [{ left, top }] })
    const { state, ball } = start(level)
    run(level, state, 6000)
    const rest = ball.left
    run(level, state, 600, [0, 0], () => near(ball.left, rest, 0.01, name))
  }
})

test('a ball never rests on the edge between poison and a bank that slopes away', () => {
  for (let left = 398; left <= 404; left += 0.25) {
    const level = scene({
      floors: [
        { left: 0, top: 660, width: 400, depth: 20 },
        { left: 400, top: 640, width: 800, depth: 40 },
      ],
      ramps: [{ left: 260, top: 660, width: 140, end: 640, ceiling: false }],
      pools: [{ left: 400, top: 640, width: 280, role: 2 }],
      balls: [{ left, top: 640 }],
    })
    const { state, ball } = start(level)
    run(level, state, 900)
    assert.ok(ball.left < 270 && ball.top === 660, left + ' ended at ' + ball.left + ' ' + ball.top)
  }
})
