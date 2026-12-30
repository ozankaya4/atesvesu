// Heavy stone balls. Each one is a solid sphere: gravity, the push of every surface it touches and
// the friction that makes it roll. A tick is cut into steps too short to pass through thin stone.
import {
  actorHeight,
  actorRadius,
  along,
  around,
  ballRadius,
  ceilings,
  crown,
  platformDepth,
  poolsAt,
  rampUnderside,
  updraft,
  sidewind,
} from './machines.js'

const topSpeed = 8
const longestStep = 4
const grip = 0.6
const wallGrip = 0.1
const iceGrip = 0.03
const rollingDrag = 0.004
// On the polished stone of a level with `smooth` they roll four times as far.
const smoothDrag = 0.001
// A pressed plate forms a shallow dish that holds a slow ball.
const plateDrag = 0.06
const bevelPull = 0.018
// Nobody can follow a ball into poison. A slow one floats on the way it was going, from rest to the nearer bank.
const currentSpeed = 0.5
const currentPull = 0.01
// It also frees a ball that stops on the very edge, where the bank slopes away.
const currentReach = 3
const restitution = 0.22
const hardLanding = 1.1
// A solid sphere resists turning with two fifths of its mass at the rim.
const slipShare = 2 / 7
const spinPerSlip = 5 / 2 / ballRadius
const headRadius = actorRadius
const reachOfPlayer = actorRadius + ballRadius
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export const placeBalls = (level) =>
  (level.balls || []).map(({ left, top }) => ({
    left,
    top,
    horizontal: 0,
    velocity: 0,
    angle: 0,
    spin: 0,
    grade: 0,
    impact: 0,
    // Which way poison carries it: -1, 1, not at all after a turn (2) or undecided (0).
    flow: 0,
    grounded: true,
  }))

// How far apart the middles of a ball and of an upright box have to stay at these heights.
export function clearance(ball, upper, lower, half) {
  const middle = ball.top - ballRadius
  const beyond = Math.max(upper - middle, middle - lower, 0)
  return beyond < ballRadius ? half + Math.sqrt(ballRadius ** 2 - beyond ** 2) : 0
}
// The same for a player, whose head is round so that a ball rolls off it.
export function playerClearance(ball, feet) {
  const middle = ball.top - ballRadius
  const neck = feet - actorHeight + headRadius
  if (middle >= neck) return clearance(ball, neck, feet, actorRadius)
  return neck - middle < reachOfPlayer ? Math.sqrt(reachOfPlayer ** 2 - (neck - middle) ** 2) : 0
}
// Whoever stands on a ball touches its crown at the end of the previous tick.
export const standsOn = (ball, actor, left = ball.left, top = ball.top) =>
  actor.grounded &&
  Math.abs(actor.left - left) < reachOfPlayer &&
  Math.abs(actor.top - crown(top, actor.left - left)) < 0.05

export function hasRoom(level, left, feet) {
  const here = around(level, left)
  const over = (item) => left + actorRadius > item.left && left - actorRadius < item.left + item.width
  const head = feet - actorHeight + 0.01
  // The top of the scene stops a head as well.
  return !(
    head < 0 ||
    here.floors.some((floor) => over(floor) && feet > floor.top + 0.01 && head < floor.top + floor.depth) ||
    ceilings(here).some(
      (ramp) =>
        over(ramp) &&
        feet > Math.min(ramp.top, ramp.end) + 0.01 &&
        head < rampUnderside(ramp, left, actorRadius),
    )
  )
}

// Corners in clockwise order, as seen on the screen.
function block(corners, details = {}) {
  const sides = corners.map(([left, top], index) => {
    const [nextLeft, nextTop] = corners[(index + 1) % corners.length]
    const length = Math.hypot(nextLeft - left, nextTop - top)
    return { left, top, length, across: (nextTop - top) / length, up: (left - nextLeft) / length }
  })
  return { sides, grip, shiftLeft: 0, shiftTop: 0, ...details }
}
const slab = (left, right, top, bottom, details) =>
  block(
    [
      [left, top],
      [right, top],
      [right, bottom],
      [left, bottom],
    ],
    details,
  )

// The normal (across, up) points from the stone to the middle of the ball.
function touchCorner(left, top, middleLeft, middleTop) {
  const distance = Math.hypot(middleLeft - left, middleTop - top)
  if (distance >= ballRadius || !distance) return null
  return {
    across: (middleLeft - left) / distance,
    up: (middleTop - top) / distance,
    depth: ballRadius - distance,
  }
}
function touchBlock({ sides, shiftLeft, shiftTop }, ball, share) {
  // Between two ticks a moving block is still on its way.
  const middleLeft = ball.left + shiftLeft * (1 - share)
  const middleTop = ball.top - ballRadius + shiftTop * (1 - share)
  let nearest
  let distance = -Infinity
  for (const side of sides) {
    const apart = (middleLeft - side.left) * side.across + (middleTop - side.top) * side.up
    if (apart >= ballRadius) return null
    if (apart > distance) {
      distance = apart
      nearest = side
    }
  }
  const { left, top, length, across, up } = nearest
  const reached = (middleTop - top) * across - (middleLeft - left) * up
  if (distance > 0 && reached < 0) return touchCorner(left, top, middleLeft, middleTop)
  if (distance > 0 && reached > length)
    return touchCorner(left - up * length, top + across * length, middleLeft, middleTop)
  return { across, up, depth: ballRadius - distance }
}
// Decks and planks carry a ball only from above, like everybody else.
function touchDeck({ track }, ball, share) {
  const before = track.before || track
  const mix = (from, to) => from + (to - from) * share
  const left = mix(before.left, track.left)
  const width = mix(before.width, track.width)
  const grade = mix(track.oldGrade, track.grade)
  const top = mix(track.previous, track.top)
  const length = Math.hypot(1, grade)
  const across = grade / length
  const up = -1 / length
  const middleTop = ball.top - ballRadius
  const distance = (ball.left - left) * across + (middleTop - top) * up
  if (distance <= 0 || distance >= ballRadius) return null
  const reached = (ball.left - left + (middleTop - top) * grade) / length
  if (reached < 0) return touchCorner(left, top, ball.left, middleTop)
  if (reached > width * length) return touchCorner(left + width, top + grade * width, ball.left, middleTop)
  return { across, up, depth: ballRadius - distance }
}
function touchPlayer({ actor, level }, ball) {
  const middleTop = ball.top - ballRadius
  const offset = ball.left - actor.left
  // A ball that rolls under the feet lifts them a little, if the head has room for it.
  if (middleTop > actor.top) {
    const lifted = crown(ball.top, offset)
    if (lifted >= actor.top || (actor.top - lifted <= 3 && hasRoom(level, actor.left, lifted))) return null
    return touchCorner(actor.left + clamp(offset, -actorRadius, actorRadius), actor.top, ball.left, middleTop)
  }
  const reach = playerClearance(ball, actor.top)
  if (Math.abs(offset) >= reach) return null
  const neck = actor.top - actorHeight + headRadius
  if (middleTop < neck) {
    const distance = Math.hypot(offset, middleTop - neck)
    if (!distance) return { across: 0, up: -1, depth: reachOfPlayer }
    return { across: offset / distance, up: (middleTop - neck) / distance, depth: reachOfPlayer - distance }
  }
  return { across: offset < 0 ? -1 : 1, up: 0, depth: reach - Math.abs(offset) }
}
// The plate of a button yields under the weight, so its bevel lifts a ball without throwing it.
function touchPlate({ plate }, ball) {
  const rise = plate.height(ball.left - plate.left)
  const depth = ball.top - plate.top + rise
  return rise && depth > 0 && depth < ballRadius ? { across: 0, up: -1, depth } : null
}
function touch(shape, ball, share) {
  if (shape.sides) return touchBlock(shape, ball, share)
  if (shape.track) return touchDeck(shape, ball, share)
  return shape.plate ? touchPlate(shape, ball) : touchPlayer(shape, ball)
}

// The stone of a level as blocks. Nothing changes a block, so the ticks can share them.
function blocksOf(level) {
  if (level.blocks) return level.blocks
  const blocks = level.floors.map(({ left, top, width, depth }) => ({
    left,
    right: left + width,
    upper: top,
    lower: top + depth,
    shape: slab(left, left + width, top, top + depth),
  }))
  for (const { left, top, width, end, ceiling } of level.ramps || []) {
    const right = left + width
    const upper = Math.min(top, end)
    const lower = Math.max(top, end)
    if (upper === lower) continue
    const third = ceiling ? [top > end ? left : right, lower] : [top > end ? right : left, lower]
    const slanted = ceiling
      ? [
          [left, upper],
          [right, upper],
        ]
      : [
          [left, top],
          [right, end],
        ]
    blocks.push({ left, right, upper, lower, shape: block([...slanted, third]) })
  }
  if (level.near) level.blocks = blocks
  return blocks
}
// Everything within reach of a ball during this tick.
function surroundings(level, state, { tracks, gates, plates }, ball) {
  const margin = ballRadius + topSpeed * 1.5 + 4
  const middleTop = ball.top - ballRadius
  const close = (left, right, top, bottom) =>
    ball.left + margin > left &&
    ball.left - margin < right &&
    middleTop + margin > top &&
    middleTop - margin < bottom
  const shapes = []
  for (const { left, right, upper, lower, shape } of blocksOf(around(level, ball.left)))
    if (close(left, right, upper, lower)) shapes.push(shape)
  for (const { left, half, top, bottom, turning } of gates)
    if (turning) shapes.push(block(turning))
    else if (bottom > top && close(left - half, left + half, top, bottom))
      shapes.push(slab(left - half, left + half, top, bottom))
  for (const plate of plates)
    if (close(plate.left - 38, plate.left + 38, plate.top - 16, plate.top)) shapes.push({ plate, grip })
  for (const track of tracks) {
    const reach = Math.abs(track.top - track.previous) + Math.abs(track.grade - track.oldGrade) * track.width
    const ends = [track.top, track.top + track.grade * track.width]
    const { left, width } = track
    const start = track.before || track
    if (!close(left - 6, left + width + 6, Math.min(...ends) - reach, Math.max(...ends) + reach + 22))
      continue
    const height = middleTop - along(track, clamp(ball.left, start.left, start.left + start.width), true)
    // From above a plank carries a ball like any deck. Its ends and its lower face are solid as well.
    if (track.solid || (track.pivot && height > 0)) {
      const depth = track.depth ?? platformDepth
      const details = {
        shiftLeft: track.left - start.left,
        shiftTop: along(track, ball.left) - along(track, ball.left, true),
      }
      const [top, end] = ends
      shapes.push(
        block(
          [
            [left, top],
            [left + width, end],
            [left + width, end + depth],
            [left, top + depth],
          ],
          details,
        ),
      )
      continue
    }
    if (track.stone && track.grade) continue
    const shape = { track, grip: track.ice ? iceGrip : grip }
    const contact = touchDeck(shape, ball, 0)
    // A deck that is already above the lower part of the ball passes by.
    if (height < 0 && (!contact || contact.depth < 3)) shapes.push(shape)
  }
  for (const crate of state.crates) {
    const top = crate.top - crate.rise
    if (!close(crate.left - 23, crate.left + 23, top - 46, top)) continue
    const details = { crate, shiftLeft: crate.left - crate.oldX, shiftTop: top - crate.oldY }
    shapes.push(slab(crate.left - 23, crate.left + 23, top - 46, top, details))
  }
  for (const actor of state.players)
    if (close(actor.left - 12, actor.left + 12, actor.top - actorHeight, actor.top))
      shapes.push({ actor, level })
  return shapes
}

// The speed of the surface where the ball touches it.
function drift(shape, ball) {
  const { track, actor } = shape
  if (actor) return [actor.horizontal, actor.grounded ? 0 : actor.velocity]
  if (!track) return [shape.shiftLeft || 0, shape.shiftTop || 0]
  return [track.shift?.(ball.left) || 0, along(track, ball.left) - along(track, ball.left, true)]
}
function press(ball, shape, contact, step) {
  const { across, up, depth } = contact
  ball.left += across * depth
  ball.top += up * depth
  const [flowLeft, flowTop] = drift(shape, ball)
  const approach = (ball.horizontal - flowLeft) * across + (ball.velocity - flowTop) * up
  if (approach < 0) {
    let push = -approach * (approach < -hardLanding ? 1 + restitution : 1)
    // Whoever is hit gives way and takes over part of the momentum.
    if ((shape.actor || shape.crate) && Math.abs(across) > 0.7) {
      push = -approach * 0.5
      ;(shape.actor || shape.crate).horizontal -= push * across
    }
    ball.horizontal += push * across
    ball.velocity += push * up
    if (up < -0.5) step.impact = Math.max(step.impact, -approach)
    if (!shape.actor) {
      // Friction turns sliding into rolling until the rim keeps up with the ground.
      const slip =
        (flowLeft - ball.horizontal) * up + (ball.velocity - flowTop) * across - ball.spin * ballRadius
      const limit = (Math.abs(up) < 0.3 ? wallGrip : shape.grip) * push
      const friction = clamp(-slip * slipShare, -limit, limit)
      ball.horizontal -= friction * up
      ball.velocity += friction * across
      ball.spin -= friction * spinPerSlip
    } else if (up < -0.9) ball.horizontal += across < 0 ? -0.04 : 0.04
  }
  if (Math.abs(up) < 0.3) {
    step.wall = true
    ball.beside = Math.sign(across)
  }
  if (up < -0.3 && !shape.actor) {
    if (!step.support || up < step.support.up) step.support = { shape, across, up, flowLeft, flowTop }
    if (Math.abs(across) > 0.05) step.sides |= across < 0 ? 1 : 2
  }
}
function settle(ball, shapes, share, step, stoneOnly) {
  for (let pass = 0; pass < 8; pass++) {
    let deepest
    let owner
    for (const shape of shapes) {
      if (stoneOnly && (!shape.sides || shape.crate || shape.shiftTop || shape.shiftLeft)) continue
      const contact = touch(shape, ball, share)
      // The deepest contact first: a seam between level floors then never catches the ball.
      if (contact && contact.depth > (deepest?.depth ?? 1e-7)) {
        deepest = contact
        owner = shape
      }
    }
    if (!deepest) return
    press(ball, owner, deepest, step)
  }
}
// Whether the stone of a level leaves room for a ball here.
export function ballHasRoom(level, left, top) {
  if (left < ballRadius || left > 1200 - ballRadius || top < 2 * ballRadius) return false
  const ball = { left, top, oldX: left, oldY: top, horizontal: 0, velocity: 0 }
  const scene = { tracks: [], gates: [], plates: [] }
  const shapes = surroundings(level, { crates: [], players: [] }, scene, ball)
  return shapes.every((shape) => (touch(shape, ball, 1)?.depth ?? 0) < 0.6)
}
function insideScene(ball, step, width) {
  const left = clamp(ball.left, ballRadius, width - ballRadius)
  if (left !== ball.left) {
    ball.horizontal *= -restitution
    step.wall = true
  }
  ball.left = left
  if (ball.top < 2 * ballRadius) {
    ball.top = 2 * ballRadius
    ball.velocity = Math.max(0, ball.velocity)
  }
}
// Equal stones exchange their speed along the line between them and lose a little of it.
function collide(balls) {
  let hit = false
  for (const [index, first] of balls.entries())
    for (const second of balls.slice(index + 1)) {
      const apartLeft = second.left - first.left
      const apartTop = second.top - first.top
      const distance = Math.hypot(apartLeft, apartTop)
      const depth = 2 * ballRadius - distance
      if (depth <= 0.005) continue
      const across = distance ? apartLeft / distance : 1
      const up = distance ? apartTop / distance : 0
      const approach =
        (second.horizontal - first.horizontal) * across + (second.velocity - first.velocity) * up
      const push = approach < 0 ? (-approach * (approach < -0.3 ? 1.8 : 1)) / 2 : 0
      for (const [ball, sign] of [
        [first, -1],
        [second, 1],
      ]) {
        ball.left += (sign * across * depth) / 2
        ball.top += (sign * up * depth) / 2
        ball.horizontal += sign * across * push
        ball.velocity += sign * up * push
      }
      // Nothing stays balanced on the very top of a ball. It falls to the side without a wall.
      if (Math.abs(across) < 0.001) {
        const upper = up < 0 ? second : first
        upper.horizontal += (upper.beside || 1) * 0.02
      }
      // One ball can rest on another only while something beside it holds it there.
      if (Math.abs(up) > 0.5) {
        const [upper, lower] = up > 0 ? [first, second] : [second, first]
        upper.propped = true
        lower.loaded = true
      }
      hit = true
    }
  return hit
}

function roll(ball, { support }, amount, rolling) {
  if (!support) return
  const { across, up, flowLeft, flowTop, shape } = support
  const speed = (flowLeft - ball.horizontal) * up + (ball.velocity - flowTop) * across
  const offset = shape.plate && !ball.urged ? ball.left - shape.plate.left : 0
  const dished = shape.plate && !ball.urged && Math.abs(offset) <= 16
  if (offset && !dished) ball.horizontal += Math.sign(offset) * bevelPull * amount
  // The weight of a second ball squeezes this one out, so two balls never form an arch across a gap.
  const drag = dished ? plateDrag : ball.loaded ? 0 : rolling
  const change = clamp(-speed, -drag * amount, drag * amount)
  ball.horizontal -= change * up
  ball.velocity += change * across
  ball.spin += change / ballRadius
}

// What players do to a ball before it moves: leaning into it on a slope, or standing on its crown.
function influence(ball, state, gravity) {
  ball.urged = false
  let riders = 0
  for (const actor of state.players) {
    const offset = actor.left - ball.left
    const side = offset < 0 ? 1 : -1
    const direction = Number(!!(actor.keys & 2)) - Number(!!(actor.keys & 1))
    if (standsOn(ball, actor)) {
      riders++
      const slope = Math.max(0, Math.abs(offset) - actorRadius) / ballRadius
      ball.horizontal += side * (Math.abs(offset) * 0.0012 + slope * 0.03) - direction * 0.012
      continue
    }
    if (!actor.grounded || direction !== side) continue
    const reach = playerClearance(ball, actor.top)
    if (!reach || Math.abs(offset) > reach + 1) continue
    ball.urged = true
    // Braced against the slope, a player can walk a ball up it slowly.
    if (ball.grounded && ball.grade * side < 0 && ball.horizontal * side < 0.9) {
      const weight = (gravity * ball.grade) / (1 + ball.grade ** 2)
      ball.horizontal -= weight
      ball.velocity -= weight * ball.grade
    }
  }
  for (const crate of state.crates) {
    const offset = ball.left - crate.left
    if (Math.abs(crate.top - crate.rise - crown(ball.top, offset, 23)) < 0.05 && Math.abs(offset) < 39)
      ball.horizontal += offset < 0 ? -0.03 : 0.03
  }
  return riders
}

function current(pools, ball) {
  const speed = Math.abs(ball.horizontal)
  // A push or a rest on dry stone starts a new crossing.
  if (speed > currentSpeed + 2 * currentPull) ball.flow = 0
  if (!ball.grounded || speed >= currentSpeed) return
  const pool = pools.find(
    ({ left, top, width, role }) =>
      role === 2 &&
      Math.abs(ball.top - top) < 0.3 &&
      ball.left > left - currentReach &&
      ball.left < left + width + currentReach,
  )
  if (!pool) {
    const over = ({ left, width }) =>
      ball.left > left - currentReach && ball.left < left + width + currentReach
    if (!speed && !ball.grade && !pools.some(over)) ball.flow = 0
    return
  }
  const way = Math.sign(ball.horizontal)
  ball.flow ||= way || (ball.left < pool.left + pool.width / 2 ? -1 : 1)
  // Something sent it back. The current lets go, or it would swing for ever.
  if (way === -ball.flow) ball.flow = 2
  if (ball.flow !== 2) ball.horizontal += ball.flow * currentPull
}

export function moveBalls(level, state, scene, gravity, width, height) {
  const { balls } = state
  const pools = poolsAt(level, state)
  let quickest = 0
  const plans = balls.map((ball) => {
    ball.oldX = ball.left
    ball.oldY = ball.top
    // A ball on a plate sinks and rises with it.
    for (const { left, top, before, height: rise } of scene.plates) {
      const offset = ball.left - left
      if (ball.grounded && before(offset) && Math.abs(ball.top - top + before(offset)) < 0.05)
        ball.top = top - rise(offset)
    }
    // A level deck that stops short does not throw its load into the air.
    for (const { left, width, top, previous, grade, oldGrade } of scene.tracks)
      if (
        ball.grounded &&
        !grade &&
        !oldGrade &&
        Math.abs(ball.top - previous) < 0.05 &&
        ball.left >= left &&
        ball.left <= left + width
      )
        ball.velocity = Math.max(ball.velocity, top - previous)
    const riders = influence(ball, state, gravity)
    current(pools, ball)
    const wind = sidewind(level, state, ball, ball.top, 2 * ballRadius)
    if (wind) {
      const flow = wind - ball.horizontal
      ball.horizontal += (0.0027 * flow * Math.abs(flow)) / (1 + riders)
    }
    // Stone catches less of the wind than a wooden crate.
    const lift = (updraft(level, state, ball, ballRadius, ball.top, gravity) * 0.5) / (1 + riders)
    quickest = Math.max(quickest, Math.abs(ball.horizontal), Math.abs(ball.velocity) + gravity)
    return {
      ball,
      pull: gravity - lift,
      shapes: surroundings(level, state, scene, ball),
      still: ball.grounded && Math.abs(ball.horizontal) + Math.abs(ball.velocity) < 0.08,
      step: { impact: 0, wall: false },
    }
  })
  const steps = Math.ceil((Math.min(quickest, topSpeed) * 1.42) / longestStep)
  for (let count = 1; count <= steps; count++) {
    const share = count / steps
    for (const { ball, pull, shapes, step } of plans) {
      ball.propped = false
      ball.loaded = false
      ball.beside = 0
      ball.velocity = clamp(ball.velocity + pull / steps, -topSpeed, topSpeed)
      ball.horizontal = clamp(ball.horizontal, -topSpeed, topSpeed)
      ball.left += ball.horizontal / steps
      ball.top += ball.velocity / steps
      step.support = null
      step.sides = 0
      settle(ball, shapes, share, step)
      insideScene(ball, step, width)
    }
    for (let pass = 0; pass < 10 && collide(balls); pass++)
      for (const { ball, shapes, step } of plans) {
        settle(ball, shapes, share, step)
        insideScene(ball, step, width)
      }
    for (const { ball, shapes, step } of plans) {
      // Pinched between a deck and a slab, the stone has the last word.
      settle(ball, shapes, share, step, true)
      roll(ball, step, 1 / steps, level.smooth ? smoothDrag : rollingDrag)
    }
  }
  for (const { ball, still, step } of plans) {
    const { support } = step
    const speed = Math.abs(ball.horizontal) + Math.abs(ball.velocity)
    const { track, crate, shiftLeft, shiftTop } = support?.shape || {}
    const fixed = support && !track && !crate && !shiftLeft && !shiftTop
    const moved = Math.abs(ball.left - ball.oldX) + Math.abs(ball.top - ball.oldY)
    // Resting stone lies still instead of creeping, also when it is wedged between two edges.
    const pinned = step.wall && moved < 0.02 && speed < 0.3
    const free = ball.loaded && !support?.shape.plate
    const calm = step.sides === 3 ? 0.08 : free ? 0 : 0.002
    if ((still && fixed && speed < calm) || (fixed && pinned)) {
      ball.horizontal = ball.velocity = ball.spin = 0
      if (moved < 0.05) {
        ball.left = ball.oldX
        ball.top = ball.oldY
      }
    }
    ball.impact = ball.grounded ? 0 : step.impact
    ball.grounded = !!support || ball.propped
    ball.grade = support ? -support.across / support.up : 0
    ball.angle = (ball.angle + ball.spin) % (2 * Math.PI)
    // Nothing brings back a ball that fell out of the scene.
    if (ball.top > height + 200) Object.assign(ball, { top: height + 200, velocity: 0, horizontal: 0 })
    delete ball.propped
    delete ball.loaded
    delete ball.beside
    delete ball.urged
  }
}
