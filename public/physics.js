import {
  mechanisms,
  moveMachines,
  covers,
  covered,
  deckRuns,
  updraft,
  sidewind,
  along,
  ride,
  ceilings,
  handles,
  climbable,
  leverDuration,
  leverStrike,
  leverCatch,
  meetBoards,
  meetPlank,
  plankCorners,
  turnedDeck,
  passesOver,
  barriers,
  poolsAt,
  bodiesOf,
  gateEdges,
  gateHalf,
  gateLeft,
  gateLength,
  gateSides,
  gateSpan,
  gateStands,
  boards,
  staysWhole,
  crown,
  ballRadius,
  rampUnderside,
  plankUnderside,
  platformDepth,
  actorHeight,
  actorRadius,
} from './machines.js'
import { ballHasRoom, clearance, hasRoom, moveBalls, placeBalls, playerClearance, standsOn } from './balls.js'
import { width, height } from './levels.js'

export const leftKey = 1,
  rightKey = 2,
  jumpKey = 4
// Distances are in canvas pixels. Both modes advance at 60 Hz.
export const speed = 2.25
export const jumpSpeed = 3.93
export { actorHeight, actorRadius, gateLength, gateSpan, leverDuration, leverStrike, leverCatch }
export const closeAfter = 37
export const finishDuration = closeAfter + 17
const strollSpeed = 0.5
export const plateEdge = 38
export const plateFace = 16
export const plateHeight = 16
export const plateDwell = 6
export const plateTravel = 12
// A heavy ball already pushes the plate down from the bevel, and so does a crate, whose edge lies on the face.
const ballPress = 27
const plateBottom = plateDwell + plateTravel
const directionOf = (keys) => Number(!!(keys & rightKey)) - Number(!!(keys & leftKey))
export const poolDepth = 14
const gravity = 0.07
// The part of a player's extra speed that a pushed ball takes over in one tick.
const ballShare = 0.5
const edgeSlide = 24
// The same below a slanted edge: how far out, and how far for every pixel the platform rises.
const wedgeSlide = 36
const wedgePace = 1.35
// No platform moves its rider faster than this. It goes on while the last 3 px are missing, so one step
// has to be enough for those.
const easeStep = 3.1
const liftDepth = 18
// Feet this close to the foot of a handle, or lower, are lifted onto it instead of passing below.
const handleStep = 2
const handleLift = 14.1
// How high the end of a plank may hang above the feet that step onto it.
const plankStep = 8.1
const approach = (value, goal, amount) => value + clamp(goal - value, -amount, amount)
export const elapsed = (state) => state.finishedAt || state.ticks
export const stepMs = 1000 / 60
export const formatTime = (ticks) =>
  [Math.floor(ticks / 3600), Math.floor(ticks / 60) % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':')
const near = (body, spot, radius) =>
  Math.abs(body.left - spot.left) < radius && Math.abs(body.top - spot.top) < 3
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export function begin(level) {
  return {
    ticks: 0,
    dead: -1,
    rank: '',
    found: 0,
    finishedAt: 0,
    latches: 0,
    drivers: level.pads.map(() => -1),
    loads: level.pads.map(() => 0),
    levers: level.pads.map((pad) => pad.rest),
    switches: level.pads.map((pad) => pad.rest),
    leverTicks: level.pads.map(() => leverDuration),
    gates: level.gates.map(() => 0),
    // How long a gate that turns still swings back for somebody it has wedged in.
    yields: level.gates.map(() => 0),
    active: 0,
    pressed: 0,
    players: level.spawns.map((start) => ({
      ...start,
      velocity: 0,
      horizontal: 0,
      distance: 0,
      pool: -1,
      depth: 0,
      bump: 0,
      keys: 0,
      shove: 0,
      strain: 0,
      slope: 0,
      load: 0,
      landing: 0,
      door: 0,
      grounded: true,
      walk: 0,
      ready: false,
      held: false,
      grace: 6,
      buffer: 0,
    })),
    ...mechanisms(level),
    crates: level.crates.map((crate) => ({
      ...crate,
      rise: 0,
      horizontal: 0,
      velocity: 0,
      grounded: true,
      angle: 0,
      spin: 0,
    })),
    balls: placeBalls(level),
  }
}

export function liftTop(base, ticks) {
  const phase = ticks % 240
  return base - clamp(Math.min(phase - 30, 210 - phase), 0, 60) * 2.36
}

// The handle resists at first, falls across the catch, then recoils against the stop.
export function leverAngle(tick) {
  if (tick >= leverDuration) return 1
  if (tick >= leverStrike) {
    const recoil = (tick - leverStrike) / (leverDuration - leverStrike)
    return 1 - 0.085 * Math.sin(recoil * Math.PI) * (1 - recoil)
  }
  if (tick <= leverCatch) return -1 + (tick / leverCatch) ** 1.9
  const progress = (tick - leverCatch) / (leverStrike - leverCatch)
  return 0.82 * progress + 0.18 * progress * progress
}

// The player can back off until the handle crosses the catch. From there
// the counterweight takes over, so the handle always returns to an end stop.
function throwLever(level, state, pad, index) {
  let tick = state.leverTicks[index]
  const idle = tick === leverDuration
  if (tick < leverCatch || idle) {
    const push = idle ? -state.levers[index] : state.levers[index]
    // From the foot of the handle the way leads up over it, so only its far side can be pushed.
    const nearest = idle ? (climbable(level, pad, -push) ? handleStep : -6) : -40
    const driver = state.players.findIndex((body, role) => {
      const gap = (pad.left - body.left) * push
      return (
        (idle || role === state.drivers[index]) &&
        body.grounded &&
        Math.abs(body.top - pad.top) < 3 &&
        gap <= 60 &&
        gap >= nearest &&
        directionOf(body.keys) === push &&
        !(body.keys & jumpKey && !body.held)
      )
    })
    if (driver < 0) {
      if (idle) return
      tick = Math.max(0, tick - 2)
      if (!tick) {
        state.levers[index] *= -1
        state.drivers[index] = -1
        tick = leverDuration
      }
    } else {
      if (idle) {
        state.levers[index] = push
        state.drivers[index] = driver
        tick = 0
      }
      tick++
      if (tick === leverCatch) state.latches ^= 1 << pad.channel
    }
  } else tick++
  state.leverTicks[index] = tick
  state.switches[index] = state.levers[index] * leverAngle(tick)
  if (tick === leverDuration) state.drivers[index] = -1
}

const carries = (gate, amount) => (gate.turns ? !amount : staysWhole(gate) || (gate.length && amount < 1))
// Whether a player stands in the way of a closing gate.
const gateReach = 16 + actorRadius
const underGate = (gate, { left, top }) =>
  Math.abs(left - gate.left) < gateReach - 0.01 &&
  top > gate.top - gateSpan(gate) &&
  top - actorHeight < gate.top - 0.01
// How high the feet of somebody on a slope are once they have gone aside to this spot.
function footingAt(level, { left, top }, spot) {
  const slopes = (level.ramps || []).filter((ramp) => !ramp.ceiling)
  const heights = (position) =>
    slopes
      .filter((ramp) => position >= ramp.left && position <= ramp.left + ramp.width)
      .map((ramp) => ramp.top + ((ramp.end - ramp.top) * (position - ramp.left)) / ramp.width)
  if (!heights(left).some((height) => Math.abs(height - top) < 1)) return top
  const floors = level.floors.filter((floor) => spot >= floor.left && spot <= floor.left + floor.width)
  return [...heights(spot), ...floors.map((floor) => floor.top)]
    .filter((height) => Math.abs(height - top) <= gateReach)
    .sort((one, other) => one - other)[0]
}
// Whether a player pushed out to this spot finds a place there, and not in a pool that kills them.
function hasWayOut(level, state, player, role, side, spot, feet = player.top) {
  const inTheWay = (height) =>
    barriers(level, state, height, player).some(
      ([left, right]) => left < spot + actorRadius - 0.01 && right > spot - actorRadius + 0.01,
    )
  return (
    spot >= 16 &&
    spot <= width - 16 &&
    hasRoom(level, spot, feet) &&
    !inTheWay(feet - actorHeight / 2) &&
    !inTheWay(feet - actorHeight + 2) &&
    !poolsAt(level, state).some(
      (pool) =>
        pool.role !== role &&
        Math.abs(pool.top - feet) < 3 &&
        spot + side * 8 > pool.left &&
        spot + side * 8 < pool.left + pool.width,
    )
  )
}
// How far a gate can rise before it meets whoever or whatever is above it. It lifts nobody.
function roomAbove(state, gate, amount) {
  const [upper] = gateEdges(gate, amount)
  const feet = bodiesOf(state)
    .filter((body) => beside(gate, body) && body.feet - body.height / 2 < upper)
    .map((body) => (gateEdges(gate, 0)[0] - body.feet) / gateSpan(gate))
  return Math.max(amount, Math.min(1, ...feet))
}
const beside = (gate, body) => Math.abs(body.left - gate.left) < 16 + body.reach - 0.01
// How far a sinking gate opens before it meets a head, and how far it closes again before it meets feet.
function roomBelow(state, gate, amount) {
  const [, lower] = gateEdges(gate, amount)
  const heads = bodiesOf(state)
    .filter((body) => beside(gate, body) && body.feet - body.height / 2 > lower)
    .map((body) => (body.feet - body.height - gate.top) / gateSpan(gate))
  return Math.max(amount, Math.min(1, ...heads))
}
function roomToClose(state, gate, amount) {
  const [upper] = gateEdges(gate, amount)
  const feet = bodiesOf(state)
    .filter((body) => beside(gate, body) && body.feet - body.height / 2 < upper)
    .map((body) => (body.feet - gate.top) / gateSpan(gate) + 1)
  return Math.min(amount, Math.max(0, ...feet))
}
// Whether a sinking gate has reached this head and still has to go on.
const sinksOnto = (gate, amount, { left, top }) =>
  Math.abs(left - gate.left) < gateReach - 0.01 &&
  top - actorHeight / 2 > gateEdges(gate, amount)[1] &&
  top - actorHeight < gateEdges(gate, amount)[1] + 1 &&
  top - actorHeight < gateEdges(gate, 1)[1] - 0.01
// Whether a gate on its way up has reached these feet and still has to go on.
function liftsInto(gate, amount, { left, top }) {
  const [upper] = gateEdges(gate, amount)
  return (
    Math.abs(left - gate.left) < gateReach - 0.01 &&
    top - actorHeight / 2 < upper &&
    top > upper - 1 &&
    top > gateEdges(gate, gate.sinks ? 0 : 1)[0] + 0.01
  )
}
// The side to which a gate that comes down on a head or up to the feet pushes this player, or 0.
function gatePush(level, state, role) {
  const player = state.players[role]
  for (const [index, gate] of level.gates.entries()) {
    if (gate.turns || gate.slides) continue
    const amount = state.gates[index]
    const open = state.active & (1 << gate.channel)
    if (gate.sinks) {
      if (!(open ? sinksOnto : liftsInto)(gate, amount, player)) continue
    } else if (open) {
      if (!gate.rises || !liftsInto(gate, amount, player)) continue
    } else if (!amount || !underGate(gate, player)) continue
    else if (gateEdges(gate, amount)[1] < player.top - actorHeight - 1) continue
    const offset = player.left - gate.left
    // Right in the middle chance decides. The page and the server draw the same lot from the clock.
    const nearer = Math.abs(offset) > 0.5 ? Math.sign(offset) : (state.ticks * 40503) & 64 ? 1 : -1
    const free = (side) => {
      const spot = gate.left + side * gateReach
      // A gate that comes down on a head leaves no way up a slope. One that comes up from below does.
      const feet = (gate.sinks && footingAt(level, player, spot)) || undefined
      return hasWayOut(level, state, player, role, side, spot, feet)
    }
    return [nearer, -nearer].find(free) || 0
  }
  return 0
}
// Whether these feet can go aside to this spot on level stone. On a slope they slide by themselves.
function levelPath(level, { left, top }, spot) {
  const [from, to] = [Math.min(left, spot) - actorRadius, Math.max(left, spot) + actorRadius]
  return (
    level.floors.some(
      (floor) =>
        Math.abs(floor.top - top) < 0.01 && covers(floor, left, actorRadius - 0.01) && covers(floor, spot),
    ) &&
    !(level.ramps || []).some(
      (ramp) =>
        !ramp.ceiling &&
        ramp.left < to &&
        ramp.left + ramp.width > from &&
        Math.min(ramp.top, ramp.end) < top - 0.01 &&
        Math.max(ramp.top, ramp.end) > top - actorHeight,
    )
  )
}
// The side to which a platform on its way down pushes whoever stands with a shoulder below its edge, or 0.
// Farther in, on a slope or without firm ground beside them it waits.
function deckPush(level, state, role) {
  const player = state.players[role]
  if (!player.grounded) return 0
  for (const [index, shaft] of (level.platforms || []).entries()) {
    const goal = deckRuns(shaft, state) ? shaft.travel : 0
    const { offset } = state.platforms[index]
    const gap = player.top - actorHeight - shaft.top - offset - platformDepth
    if (shaft.sideways || goal <= offset || gap < -0.01 || gap >= Math.min(1, goal - offset)) continue
    const missing = {
      '-1': player.left + actorRadius - shaft.left,
      1: shaft.left + shaft.width - player.left + actorRadius,
    }
    const side = missing[-1] < missing[1] ? -1 : 1
    if (missing[side] <= 0.01 || missing[side] > 2 * actorRadius) continue
    const spot = player.left + side * missing[side]
    if (levelPath(level, player, spot) && hasWayOut(level, state, player, role, side, spot)) return side
  }
  return 0
}

export function plateRise(distance, depression) {
  const amount = clamp((plateEdge - Math.abs(distance)) / (plateEdge - plateFace), 0, 1)
  return (plateHeight - 12 * depression) * amount
}
// A second ball on top squeezes the lower one a hair off the plate.
const ballSlack = 0.5
const onPlate = (body, pad, slack = 0.01) =>
  body.top <= pad.top + 0.01 && body.top >= pad.top - plateHeight - slack
function switches(level, state) {
  let pressed = 0
  for (const [index, pad] of level.pads.entries()) {
    if (pad.lever) {
      throwLever(level, state, pad, index)
      continue
    }
    const loaded =
      state.players.some(
        (body) => body.grounded && onPlate(body, pad) && Math.abs(body.left - pad.left) <= plateFace,
      ) ||
      state.crates.some((crate) => crate.grounded && near(crate, pad, plateFace + 23.01)) ||
      state.balls.some(
        (ball) =>
          ball.grounded && onPlate(ball, pad, ballSlack) && Math.abs(ball.left - pad.left) <= ballPress,
      )
    // A short dwell at the top, then a sprung stroke. Only the last part
    // of the stroke closes the contact. Brushing the bevel never does.
    const load = (state.loads[index] = clamp(state.loads[index] + (loaded ? 1 : -2), 0, plateBottom))
    const fraction = clamp((load - plateDwell) / plateTravel, 0, 1)
    state.switches[index] = fraction * fraction * (3 - 2 * fraction)
    if (loaded && load >= plateBottom - 1) pressed |= 1 << pad.channel
  }
  state.pressed = pressed
  state.active = pressed | state.latches
  for (const [index, gate] of level.gates.entries()) {
    const open = state.active & (1 << gate.channel)
    if (gate.turns) {
      turnGate(level, state, gate, index, open)
      continue
    }
    if (gate.slides) {
      slideGate(level, state, gate, index, open)
      continue
    }
    // Goods hold a gate open. A player only stops it for the moment it takes to push them out.
    const blocked =
      state.gates[index] > 0 &&
      (state.crates.some(
        (crate) =>
          Math.abs(crate.left - gate.left) < 39 &&
          crate.top < gate.top + (gate.length ? 46 - 0.01 : 1.01) &&
          crate.top > gate.top - gateSpan(gate),
      ) ||
        state.balls.some(
          (ball) =>
            Math.abs(ball.left - gate.left) < ballRadius + 16 &&
            ball.top < gate.top + (gate.length ? 2 * ballRadius - 0.01 : 1.01) &&
            ball.top > gate.top - gateSpan(gate),
        ))
    const heads = state.players
      .filter((player) => state.gates[index] > 0 && underGate(gate, player))
      .map((player) => (gate.top - player.top + actorHeight) / gateSpan(gate))
    const amount = state.gates[index]
    const highest = gate.rises ? roomAbove(state, gate, amount) : 1
    let goal = open || blocked ? highest : clamp(Math.max(0, ...heads), 0, 1)
    if (gate.sinks) goal = (open ? roomBelow : roomToClose)(state, gate, amount)
    state.gates[index] = approach(state.gates[index], goal, 1 / 26)
  }
}

// Ticks for a quarter turn, and the farthest that the plank shoves a body within one of them.
const turnTicks = 40
const longestShove = 9
// Where a body can go that the plank meets: straight away from it, along the ground, or up or down a wall.
function shoved({ depth, across, up }, { left, top }, fits) {
  const ways = [[across * depth, up * depth]]
  if (Math.abs(across) > 0.2) ways.push([depth / across, 0])
  if (Math.abs(up) > 0.2) ways.push([0, depth / up])
  return ways.find(
    ([aside, down]) => Math.hypot(aside, down) <= longestShove && fits(left + aside, top + down),
  )
}
const stands = (level, left, top) =>
  left >= 16 &&
  left <= width - 16 &&
  hasRoom(level, left, top) &&
  !(level.ramps || []).some(
    (ramp) =>
      !ramp.ceiling &&
      covers(ramp, left) &&
      top > ramp.top + ((ramp.end - ramp.top) * (left - ramp.left)) / ramp.width + 0.01 &&
      top - actorHeight < Math.max(ramp.top, ramp.end),
  )
// Everybody a plank can meet, with the size of their body and the places where they fit.
const plankBodies = (level, state) => [
  ...state.players.map((body) => ({
    body,
    radius: actorRadius,
    tall: actorHeight,
    fits: (left, top) =>
      stands(level, left, top) &&
      [2, actorHeight / 2, actorHeight - 2].every((up) =>
        barriers(level, state, top - up, null).every(([from, to]) => {
          // The foot of whoever stands beside a slope reaches into it. They may still go away from there.
          const overlap = (spot) => Math.min(to - spot, spot - from) + actorRadius
          return overlap(left) <= Math.max(0.6, overlap(body.left))
        }),
      ),
  })),
  ...state.crates.map((body) => ({
    body,
    radius: 23,
    tall: 46,
    fits: (left, top) =>
      !level.floors.some(
        (floor) =>
          covers(floor, left, 22.9) && top > floor.top + 0.01 && top - 46 < floor.top + floor.depth - 0.01,
      ),
  })),
  ...state.balls.map((body) => ({
    body,
    radius: ballRadius,
    tall: 2 * ballRadius,
    fits: (left, top) => ballHasRoom(level, left, top),
  })),
]
function shove(body, contact, [aside, down]) {
  body.left += aside
  body.top += down
  const { across, up } = contact
  const pace = Math.min(contact.depth, 2.5) - body.horizontal * across - body.velocity * up
  if (pace <= 0) return
  body.horizontal += pace * across
  body.velocity += pace * up
}
// The plank takes along whoever is in its way. It waits for those who cannot give way,
// and never shuts anybody in who is standing on its own button. Where it has lifted a player
// against the stone above, it swings back for a moment, so that they drop out, and then tries again.
const yieldTicks = 24
function turnGate(level, state, gate, index, open) {
  const amount = state.gates[index]
  const yields = open && state.yields[index] > 0
  state.yields[index] = yields ? state.yields[index] - 1 : 0
  const next = approach(amount, open && !yields ? 1 : 0, 1 / turnTicks)
  if (next === amount) return
  const deck = turnedDeck(gate)
  const presses = (player) =>
    player.grounded &&
    covers(deck, player.left, actorRadius) &&
    level.pads.some(
      (pad) =>
        !pad.lever &&
        pad.channel === gate.channel &&
        onPlate(player, pad) &&
        Math.abs(player.left - pad.left) <= plateEdge,
    )
  if (open && state.players.some(presses)) return
  const moves = []
  for (const { body, radius, tall, fits } of plankBodies(level, state)) {
    const contact = meetPlank(gate, next, body, radius, tall)
    if (!contact) continue
    const way = shoved(contact, body, fits)
    if (!way) {
      if (open && !yields && state.players.includes(body)) state.yields[index] = yieldTicks
      return
    }
    moves.push([body, contact, way])
  }
  for (const move of moves) shove(...move)
  state.gates[index] = next
}
const feetOf = (body) => body.top - (body.rise || 0)
// How far apart the middles of two bodies that stand side by side have to stay, or 0 where they pass.
function apart(one, other) {
  const [ball, second] = one.radius === ballRadius ? [one, other] : [other, one]
  if (ball.radius === ballRadius) {
    const feet = feetOf(second.body)
    if (second.radius === actorRadius) return playerClearance(ball.body, feet)
    if (second.radius === 23) return clearance(ball.body, feet - 46, feet, 23)
    return Math.sqrt(Math.max(0, (2 * ballRadius) ** 2 - (ball.body.top - feet) ** 2))
  }
  if (one.radius === actorRadius && other.radius === actorRadius) return 0
  const [feet, others] = [feetOf(one.body), feetOf(other.body)]
  if (feet <= others - other.tall + 0.01 || others <= feet - one.tall + 0.01) return 0
  return one.radius === other.radius ? 46 : 38
}
// A sliding block picks up speed from where it stood and brakes in time for its stop.
const slidePace = 2
const slidePull = 0.05
// It pushes whatever is in front of it along, one behind the other, and takes along what stands on it. It
// waits for those who
// cannot give way, such as somebody whose head is still in an opening above.
function slideGate(level, state, gate, index, open) {
  const amount = state.gates[index]
  const goal = open ? 1 : 0
  if (amount === goal) return
  const length = Math.abs(gate.slides)
  const ends = Math.min(amount, 1 - amount) * length
  const next = approach(amount, goal, Math.min(slidePace, Math.sqrt(0.04 + 2 * slidePull * ends)) / length)
  const [upper, lower] = gateEdges(gate, amount)
  const [left, right] = gateSides(gate, next)
  const step = gateLeft(gate, next) - gateLeft(gate, amount)
  const ahead = Math.sign(step)
  const bodies = plankBodies(level, state)
  const stone = { ...state, crates: [] }
  const room = ({ body, radius, tall, fits }, spot) =>
    fits(spot, body.top) &&
    spot >= radius &&
    spot <= width - radius &&
    barriers(level, stone, feetOf(body) - tall / 2, body).every(
      ([from, to]) => from >= spot + radius - 0.6 || to <= spot - radius + 0.6,
    )
  const moves = new Map()
  function pushTo(entry, spot) {
    if (!room(entry, spot)) return false
    for (const other of bodies) {
      if (other === entry || (other.body.left - entry.body.left) * ahead <= 0) continue
      const place = moves.get(other.body) ?? other.body.left
      const lacking = apart(entry, other) - (place - spot) * ahead
      if (lacking > 0.01 && !pushTo(other, place + ahead * Math.min(lacking, longestShove))) return false
    }
    moves.set(entry.body, spot)
    return true
  }
  for (const entry of bodies) {
    const { body, radius, tall } = entry
    const feet = feetOf(body)
    if (feet <= upper + 0.01 || feet - tall >= lower - 0.01) continue
    if (body.left + radius <= left || body.left - radius >= right) continue
    if ((body.left - gateLeft(gate, amount)) * ahead <= 0) continue
    const spot = ahead > 0 ? right + radius : left - radius
    if (((moves.get(body) ?? body.left) - spot) * ahead < 0 && !pushTo(entry, spot)) return
  }
  const rides = ({ body, radius }) =>
    body.grounded &&
    ((Math.abs(feetOf(body) - upper) < 0.01 &&
      Math.abs(body.left - gateLeft(gate, amount)) <
        gateHalf(gate) + (radius === ballRadius ? 0 : radius - 0.01)) ||
      state.crates.some(
        (crate) =>
          moves.has(crate) &&
          Math.abs(body.left - crate.left) < 34 &&
          Math.abs(feetOf(body) - feetOf(crate) + 46) < 0.01,
      ))
  // Lower ones first, so that whoever stands on a crate goes along with it.
  for (const entry of bodies.sort((one, other) => other.body.top - one.body.top)) {
    const { body } = entry
    if (moves.has(body) || !rides(entry)) continue
    if (room(entry, body.left + step)) moves.set(body, body.left + step)
  }
  for (const [body, spot] of moves) {
    body.left = spot
    // Nobody runs on against the block, and it throws nobody ahead of it.
    if (body.horizontal * ahead < 0 && feetOf(body) > upper + 0.01) body.horizontal = 0
  }
  state.gates[index] = next
}
// Whoever runs or falls against a plank that is still turning stays outside it.
function meetPlanks(level, state, body, { radius, tall, fits }) {
  for (const [index, gate] of level.gates.entries()) {
    const amount = state.gates[index]
    if (!gate.turns || !amount || amount === 1) continue
    const contact = meetPlank(gate, amount, body, radius, tall)
    const way = contact && shoved(contact, body, fits)
    if (!way) continue
    body.left += way[0]
    body.top += way[1]
    const inward = Math.min(0, body.horizontal * contact.across + body.velocity * contact.up)
    body.horizontal -= inward * contact.across
    body.velocity -= inward * contact.up
    // Firm enough under the feet for a jump.
    if (contact.up < -0.5 && body.grace !== undefined && body.velocity > -1) body.grace = 6
  }
}

const handleReach = (tick) => 32 * Math.sin(0.85 * leverAngle(tick))
// Until the handle has come to lie in front of the feet, it bars the way on for everyone behind it.
function holdBehind(level, state, pad, index, body) {
  const lean = state.levers[index]
  if (state.leverTicks[index] >= leverStrike || Math.abs(body.top - pad.top) >= 3) return
  const room = Math.abs(pad.left - body.left)
  const ahead = Math.sign(pad.left - body.left) || Math.sign(body.horizontal)
  // From the other side the way leads over the old handle until the catch lets go.
  if (ahead !== lean && state.leverTicks[index] < leverCatch) return
  if (body.horizontal * ahead > room && climbable(level, pad, lean)) body.horizontal = room * ahead
}
function resistance(level, state, role, direction) {
  const body = state.players[role]
  body.strain = approach(body.strain, 0, 0.14)
  body.shove = Math.max(0, body.shove - 1)
  body.slope = 0
  body.load = 0
  if (!body.grounded) return
  for (const [index, pad] of level.pads.entries()) {
    if (pad.lever) {
      if (state.drivers[index] !== role) continue
      const t = state.leverTicks[index]
      if (direction !== state.levers[index]) {
        if (!direction && t < leverCatch) {
          const rollback = handleReach(Math.min(leverCatch, t + 2)) - handleReach(t)
          body.horizontal = -state.levers[index] * Math.min(rollback + 0.15, speed)
        }
        continue
      }
      if (t <= leverCatch) {
        // The shoulder can only advance as fast as the knob it is pushing.
        const step = handleReach(t) - handleReach(t - 1) + 0.12
        body.horizontal = direction * Math.min(speed, step, Math.max(0, body.horizontal * direction) + 0.38)
        body.strain = Math.min(1, t / 5) * (0.62 + (0.38 * t) / leverCatch)
        body.shove = leverCatch - t + 1
        body.face = direction
      } else if (t <= leverStrike) {
        body.horizontal = approach(body.horizontal, direction * speed, 0.38)
      }
      continue
    }
    if (!onPlate(body, pad)) continue
    const dx = body.left - pad.left
    const gap = Math.abs(dx)
    if (gap > plateEdge) continue
    const raised = 1 - state.switches[index]
    if (gap > plateFace) {
      body.slope = -Math.sign(dx) * body.face * (0.25 + 0.75 * raised)
      if (dx * body.horizontal < 0) {
        const cap = 0.86 + (1 - raised) * 1.1
        body.horizontal = clamp(body.horizontal, -cap, cap)
      }
    } else {
      const t = state.loads[index] / plateBottom
      body.load = Math.sin(t * Math.PI)
      if (state.loads[index] < plateBottom) body.horizontal = clamp(body.horizontal, -1.06, 1.06)
    }
  }
  for (const [index, pad] of level.pads.entries()) if (pad.lever) holdBehind(level, state, pad, index, body)
}

// Whether a floor meets either end of a ramp, also when it runs on underneath.
function joins(track, left, right, top) {
  const end = track.left + track.width
  return (
    (track.left >= left && track.left <= right && Math.abs(track.top - top) < 0.01) ||
    (end >= left && end <= right && Math.abs(along(track, end) - top) < 0.01)
  )
}
// Stepping off a ramp, the feet go onto the floor that meets the end they leave by.
function leadsTo(track, position, floor) {
  if (!covers(floor, position) || (position > track.left && position < track.left + track.width)) return false
  return Math.abs(along(track, position) - floor.top) < 0.01
}
// Whether another surface carries on at the height where a ramp ends.
function meets(track, next) {
  return [track.left, track.left + track.width].some(
    (end) =>
      next !== track && covers(next, end) && Math.abs(along(track, end) - along(next, end, true)) < 0.01,
  )
}
// The feet arrive a hair off the height of the next surface, so a joint hands them over.
function handover(track, next, position) {
  return track?.fixed && covers(next, position) && !covers(track, position) && meets(track, next)
}
// A basket can carry someone alongside a wall they already overlap. Ease them out of it.
const easing = (track) =>
  track && !track.fixed && !track.pivot && !track.shift && (!track.solid || track.basket) ? 1.5 : 0
// Where a basket leaves the middle of a rider that it carries down or up beside a ledge.
function easedOut(level, tracks, actor) {
  const ease =
    actor.grounded &&
    easing(
      tracks.find(
        (track) => covered(track, actor.left) && Math.abs(actor.top - along(track, actor.left, true)) < 0.01,
      ),
    )
  if (!ease) return actor.left
  for (const { left, top, width: span, depth } of level.floors) {
    if (actor.top <= top || actor.top - actorHeight >= top + depth) continue
    const right = left + span
    if (actor.left <= left && actor.left + actorRadius > left)
      return Math.max(actor.left - ease, left - actorRadius)
    if (actor.left >= right && actor.left - actorRadius < right)
      return Math.min(actor.left + ease, right + actorRadius)
  }
  return actor.left
}
const depthOf = (deck) => deck.depth ?? platformDepth
// The first underside a crate or its rider meets on the way up, anywhere across its width.
function crateCeiling(level, decks, start, target, head, nextHead, half = 23) {
  const undersides = [
    ...level.floors.map((floor) => [floor, floor.top + floor.depth]),
    ...(level.ramps || []).map((ramp) =>
      ramp.ceiling
        ? [ramp, rampUnderside(ramp, target, half), rampUnderside(ramp, start, half)]
        : [ramp, Math.max(ramp.top, ramp.end)],
    ),
    ...decks
      .filter((deck) => deck.solid)
      .map((deck) => [deck, deck.top + depthOf(deck), deck.previous + depthOf(deck)]),
    ...decks
      .filter((deck) => deck.pivot)
      .map((track) => [track, plankUnderside(track, target, half), plankUnderside(track, start, half, true)]),
  ]
  return Math.max(
    -Infinity,
    ...undersides
      .filter(
        ([{ left, width: span }, underside, previous = underside]) =>
          target + half > left &&
          target - half < left + span &&
          head >= previous - 0.01 &&
          nextHead < underside,
      )
      .map(([, underside]) => underside),
  )
}
// The upright side of a sloped ceiling, when it stands in the way of a head at this height.
function uprightSide({ left, top, width, end }, head) {
  if (head < Math.min(top, end) - 0.01 || head >= Math.max(top, end) - 0.01) return null
  return top > end ? left : left + width
}
// A sliding platform does not drag anyone who already stands on stone at the same height.
function drags(level, track, x, margin) {
  if (track.basket) return boards(level, track, x, margin)
  if (!track.shift || !track.solid) return covered(track, x)
  return (
    covers(track.before, x, margin) &&
    !level.floors.some((floor) => Math.abs(floor.top - track.top) < 0.01 && covers(floor, x))
  )
}
const standsOnStone = (level, x, feet) =>
  level.floors.some((floor) => Math.abs(floor.top - feet) < 0.01 && covers(floor, x))
// Of the crates that hold up this one, the one that carries most of it.
const supportOf = ({ crates }, { oldX, oldY }) =>
  crates
    .filter((other) => Math.abs(other.oldX - oldX) < 45.99 && Math.abs(other.oldY - 46 - oldY) < 0.01)
    .sort((one, other) => Math.abs(one.oldX - oldX) - Math.abs(other.oldX - oldX))[0]
// A crate with a channel belongs to the hatch of that colour. Once the hatch has shut again the crate lies
// on it as at the start, unless something stands on it. A pair stays together until both hatches are shut.
function returnCrates(level, state) {
  const shut = level.crates.map(
    ({ channel }) =>
      channel !== undefined &&
      !(state.active & (1 << channel)) &&
      !level.platforms.some((deck, order) => deck.channel === channel && state.platforms[order].offset),
  )
  for (const [index, { left, top }] of level.crates.entries()) {
    const box = state.crates[index]
    if (!shut[index] || !box.grounded) continue
    const feet = box.top - box.rise
    const stacked = (body, reach, gap) =>
      Math.abs(body.left - box.left) < reach && Math.abs(body.top - feet - gap) < 1
    const inShaft = (body, half, tall) =>
      Math.abs(body.left - left) < 23 + half && body.top > top - 46 && body.top - tall < top
    if (
      state.crates.some(
        (other, order) =>
          inShaft(other, 23, 46) ||
          stacked(other, 45.99, -46) ||
          (level.crates[order].channel !== undefined && !shut[order] && stacked(other, 45.99, 46)),
      ) ||
      state.players.some(
        (actor) => inShaft(actor, actorRadius, actorHeight) || (actor.grounded && stacked(actor, 34, -46)),
      )
    )
      continue
    const still = { rise: 0, horizontal: 0, velocity: 0, angle: 0, spin: 0 }
    Object.assign(box, still, { left, top, returned: state.ticks })
  }
}
// The part of their walking pace that is left to one who pushes a crate alone, and to two who push together.
const lonePace = 0.58
const jointPace = 0.85
// How hard the players push each crate. Crates that touch pass the push on, so a line of them moves as one,
// only slower. `line` counts the crates that move together.
function pushesOn({ crates, players }) {
  const own = crates.map(({ oldX, oldY }) =>
    players.reduce((sum, actor) => {
      const direction = directionOf(actor.keys)
      const gap = (oldX - actor.left) * direction
      const beside = gap >= 0 && gap <= 38.01 && actor.top > oldY - 45 && actor.top - actorHeight < oldY
      const jumps = actor.keys & jumpKey && !actor.held
      return direction && actor.grounded && beside && !jumps ? sum + direction : sum
    }, 0),
  )
  const next = (index, side) =>
    crates.findIndex((other, order) => {
      const gap = (other.oldX - crates[index].oldX) * side
      const level = Math.abs(other.oldY - crates[index].oldY) < 45
      return order !== index && level && other.grounded && gap > 45.9 && gap < 46.5
    })
  return new Map(
    crates.map((box, index) => {
      let total = own[index]
      if (box.grounded)
        for (const side of [-1, 1])
          for (let order = next(index, side); order >= 0; order = next(order, side))
            if (own[order] * side < 0) total += own[order]
      let line = 1
      if (total)
        for (const side of [-1, 1])
          for (let order = next(index, side); order >= 0; order = next(order, side)) line++
      return [box, { total, line }]
    }),
  )
}
// Slopes that hang in the air on their own. A crate can fall past their lower end.
function wedges({ ramps = [], floors }) {
  const spans = [
    ...floors.map((floor) => ({ ...floor, bottom: floor.top + floor.depth })),
    ...ramps.map((ramp) => ({
      ...ramp,
      top: Math.min(ramp.top, ramp.end),
      bottom: Math.max(ramp.top, ramp.end),
      ramp,
    })),
  ]
  return ramps.filter(
    (wedge) =>
      !wedge.ceiling &&
      wedge.top !== wedge.end &&
      !spans.some(
        ({ left, width, top, bottom, ramp }) =>
          ramp !== wedge &&
          left <= wedge.left + wedge.width + 1 &&
          left + width >= wedge.left - 1 &&
          top <= Math.max(wedge.top, wedge.end) + 1 &&
          bottom >= Math.min(wedge.top, wedge.end) - 1,
      ),
  )
}
// The corner of a falling crate strikes a wedge and glances off, down the slope. Returns how low the crate may get.
function glance(slopes, box, feet) {
  for (const wedge of slopes) {
    const { left, top, width, end } = wedge
    const downhill = Math.sign(end - top)
    const tip = downhill > 0 ? left + width : left
    const grade = (end - top) / width
    const cornerAt = (position) => clamp(position - downhill * 23, left, left + width)
    const faceAt = (position) => top + grade * (cornerAt(position) - left)
    const beyond = (position) => (position - tip) * downhill
    const low = Math.max(top, end)
    // The side of the crate catches on the tip, which tips the crate over and away.
    if (
      beyond(box.left) >= 23 &&
      beyond(box.left + box.horizontal) < 23 &&
      feet + box.velocity > low &&
      feet - 46 < low
    )
      box.horizontal = downhill * Math.max(tipKick, Math.abs(box.horizontal) * wedgeBounce)
    if (beyond(box.left) <= 0 || beyond(box.left) >= 23 || feet > faceAt(box.left) + 0.01) continue
    if (feet + box.velocity + gravity < faceAt(box.left + box.horizontal)) continue
    const length = Math.hypot(1, grade)
    const [across, up] = [grade / length, 1 / length]
    const speedInto = box.velocity * up - box.horizontal * across
    if (speedInto > 0) {
      box.horizontal += (1 + wedgeBounce) * speedInto * across
      box.velocity -= (1 + wedgeBounce) * speedInto * up
      box.spin = downhill * 0.05
    }
    return (position) => (beyond(position) < 23 ? Math.max(feet, faceAt(position)) : Infinity)
  }
}
const wedgeBounce = 0.3
const tipKick = 1
function moveCrates(level, state, tracks) {
  // Resolve simultaneous pushes before either player moves. Opposite inputs cancel.
  for (const box of state.crates) {
    box.oldX = box.left
    box.oldY = box.top - box.rise
  }
  const lifts = liftDecks(level, state.ticks)
  const decks = [...tracks, ...lifts]
  const eased = state.players.map((actor) => easedOut(level, tracks, actor))
  const pushes = pushesOn(state)
  const hanging = state.crates.length ? wedges(level) : []
  // Lower crates move first, and of those in one line the one in front.
  const lead = (box) => pushes.get(box).total * box.oldX
  for (const box of [...state.crates].sort((a, b) => b.oldY - a.oldY || lead(b) - lead(a))) {
    const { oldX: x, oldY: feet } = box
    const track = tracks.find((t) => drags(level, t, x, 0) && Math.abs(along(t, x, true) - feet) < 0.01)
    const grade = track?.oldGrade || 0
    const { total: push, line } = pushes.get(box)
    // Whoever still climbs a ramp falls a little behind. The crate waits for them instead of sticking.
    let followed = false
    for (const actor of state.players) {
      const dir = directionOf(actor.keys)
      const gap = (x - actor.left) * dir
      if (actor.grounded && dir * box.horizontal > 0 && gap > 0 && gap < 44)
        followed ||= tracks.some(
          (ramp) =>
            ramp.stone &&
            ramp.slick &&
            covers(ramp, actor.left) &&
            Math.abs(actor.top - along(ramp, actor.left, true)) < 0.01,
        )
    }
    const wind = sidewind(level, state, box, feet, 46)
    const drift = approach(wind, 0, crateGrip) * 0.5
    if (!box.grounded) box.horizontal = approach(box.horizontal, wind * 0.6, Math.abs(wind) * 0.008)
    if (box.grounded) {
      const slide = Number(track?.slick || (track?.pivot && Math.abs(grade) > 0.15) || 0)
      const slope = (slide * gravity * grade) / (1 + grade * grade)
      const loose = slide ? Math.min(0.007, Math.abs(slope) / 2) : 0.007
      const friction = push ? 0.042 : followed ? loose : 0.22 + (loose - 0.22) * slide
      box.horizontal = approach(
        box.horizontal,
        ((speed * (Math.abs(push) > 1 ? jointPace : lonePace)) / Math.sqrt(line)) * Math.sign(push) + drift,
        // No quicker than feet get going, or the crate runs away from the hands and stops again.
        friction,
      )
      if (slide) box.horizontal = clamp(box.horizontal + slope, -3, 3)
    }
    const held = !box.grounded && glance(hanging, box, feet)
    // A crate below has already moved during this tick and takes the one on top of it along.
    const support = box.grounded && !track && !standsOnStone(level, x, feet) && supportOf(state, box)
    const carry = support ? support.left - support.oldX : (box.grounded && track?.shift?.(x)) || 0
    let target = clamp(x + box.horizontal + carry, 23, width - 23)
    const block = (left, right, top, bottom, margin = 23) => {
      if (top >= bottom || feet <= top + 0.01 || feet - 46 >= bottom - 0.01) return
      const ease = easing(track)
      if (x <= left) target = Math.min(target, Math.max(x - ease, left - margin))
      if (x >= right) target = Math.max(target, Math.min(x + ease, right + margin))
    }
    const stones = () => {
      for (const floor of level.floors) {
        if (track?.fixed && joins(track, floor.left, floor.left + floor.width, floor.top)) continue
        block(floor.left, floor.left + floor.width, floor.top, floor.top + floor.depth)
      }
    }
    stones()
    for (const t of tracks)
      if (!t.fixed && !covers(t, x)) {
        const edge = x < t.left ? t.left : t.left + t.width
        const lip = along(t, edge)
        if (
          feet > lip + (t.pivot ? 0.01 : 2) &&
          feet < lip + 66 &&
          ((x < t.left && target >= edge) || (x > t.left + t.width && target <= edge))
        )
          target = x
      }
    // Below a tilted plank the room for a crate runs out little by little. Its way out stays free.
    const footAt = (position) => (track ? along(track, position) : feet)
    const inward = (t) => (target - x) * (t.left + t.width / 2 - x) > 0
    for (const t of tracks)
      if (t.pivot && t !== track && covers(t, target, 23) && inward(t) && along(t, target) < feet - 23)
        if (!passesOver(t, target, 23, footAt(target) - 46)) target = x
    for (const t of tracks) {
      if (!t.solid || t === track || (track?.fixed && joins(track, t.left, t.left + t.width, t.previous)))
        continue
      block(t.left, t.left + t.width, t.previous, t.previous + platformDepth)
    }
    for (const lift of lifts) {
      const carried = box.grounded && Math.abs(feet - lift.previous) < 0.01
      if (!carried) block(lift.left, lift.left + lift.width, lift.previous, lift.previous + liftDepth)
    }
    for (const ramp of tracks) {
      if (!ramp.stone || ramp === track || (track?.fixed && meets(track, ramp))) continue
      const { top, end } = ramp.stone
      if (top < end) block(ramp.left, Infinity, top, end)
      else block(-Infinity, ramp.left + ramp.width, end, top)
    }
    for (const { left, top, width, end } of hanging) {
      const [lower, upper] = [Math.max(top, end), Math.min(top, end)]
      const tip = end > top ? left + width : left
      if ((x - tip) * (end - top) > 0 && feet > lower) block(tip, tip, upper, lower)
    }
    level.gates.forEach((gate, i) =>
      block(...gateSides(gate, state.gates[i]), ...gateEdges(gate, state.gates[i])),
    )
    for (const other of state.crates)
      if (other !== box)
        block(other.left - 23, other.left + 23, other.top - other.rise - 46, other.top - other.rise)
    for (const ball of state.balls) {
      const side = Math.sign(ball.left - x)
      const reach = clearance(ball, feet - 46, feet, 23)
      if (!reach || (ball.left - target) * side >= reach) continue
      ball.horizontal += side * Math.max(0, (box.horizontal - ball.horizontal) * side) * 0.5
      const limit = ball.left - side * reach
      target = side > 0 ? Math.min(target, Math.max(x, limit)) : Math.max(target, Math.min(x, limit))
    }
    for (const actor of state.players) {
      const ahead = directionOf(actor.keys)
      const leaning = state.balls.some((ball) => {
        const reach = playerClearance(ball, actor.top)
        const gap = (ball.left - actor.left) * ahead
        return reach && gap > 0 && gap < reach + 1
      })
      // Someone walking ahead of the crate gives way, unless a wall or a ball already holds them.
      if (ahead !== Math.sign(target - x) || leaning || Math.abs(actor.horizontal) < 0.01)
        block(actor.left, actor.left, actor.top - actorHeight, actor.top, 38)
    }
    // Nobody pushes a crate they overlap into stone.
    stones()
    // A rider on the way out from beside a ledge takes the crate in front along, as far as stone allows.
    for (const [role, spot] of eased.entries()) {
      const { left, top } = state.players[role]
      if (spot === left) continue
      block(spot, spot, top - actorHeight, top, 38)
      stones()
    }
    for (const ramp of ceilings(level)) {
      if (target + 23 <= ramp.left || target - 23 >= ramp.left + ramp.width) continue
      const head = (track ? along(track, target) : feet) - 46
      if (head < rampUnderside(ramp, target, 23) - 0.01 && feet - 46 >= rampUnderside(ramp, x, 23) - 0.01)
        target = x
      const right = ramp.left + ramp.width
      const side = uprightSide(ramp, feet - 46)
      if (side === ramp.left && x <= side) target = Math.min(target, Math.max(x, side - 23))
      if (side === right && x >= side) target = Math.max(target, Math.min(x, side + 23))
    }
    // A crate does not climb while its rider would meet the stone above.
    if (track?.fixed && along(track, target) < feet)
      for (const actor of state.players) {
        if (!actor.grounded || Math.abs(actor.left - x) >= 34 || Math.abs(actor.top - feet + 46) > 0.01)
          continue
        const head = actor.top - actorHeight
        const raised = head + along(track, target) - feet
        const moved = actor.left + target - x
        if (crateCeiling(level, decks, actor.left, moved, head, raised, actorRadius) > -Infinity) target = x
      }
    box.horizontal = target - x - carry
    box.left = target
    // A crate weighs as much as a player but catches less of the wind. Riders weigh it down.
    const riders = state.players.filter(
      (actor) => actor.grounded && Math.abs(actor.left - x) < 34 && Math.abs(actor.top - feet + 46) < 0.01,
    ).length
    const lift = (updraft(level, state, box, 23, feet, gravity) * 0.6) / ((box.weight ?? 1) + riders)
    box.velocity = Math.min(8, box.velocity + gravity - lift)
    const settled = box.grounded && lift <= gravity
    let next = Math.min(feet + box.velocity, held ? held(target) : Infinity)
    const below = crateCeiling(level, decks, x, target, feet - 46, next - 46) + 46
    if (next < below) {
      next = below
      box.velocity = 0
    }
    // Stone beneath a tipping bar or plank takes the crate over.
    if (settled && (track?.drive || track?.pivot) && covers(track, target))
      next = Math.max(next, along(track, target))
    let surface = Infinity
    let rise = 0
    const land = (top, previous = top) => {
      if (feet <= previous + 0.01 && (next >= top || (settled && Math.abs(feet - previous) < 0.01)))
        surface = Math.min(surface, top)
    }
    for (const floor of level.floors) {
      if (target < floor.left || target > floor.left + floor.width) continue
      if (settled && track?.fixed && leadsTo(track, target, floor)) surface = Math.min(surface, floor.top)
      else land(floor.top)
    }
    for (const t of tracks) {
      let on = ride(t, x, target, feet, next, settled)
      if (on === null && settled && handover(track, t, target)) on = along(t, target)
      if (on !== null) surface = Math.min(surface, on)
    }
    for (const lift of level.lifts)
      if (covers(lift, target)) land(liftTop(lift.top, state.ticks), liftTop(lift.top, state.ticks - 1))
    for (const other of state.crates)
      if (other !== box && Math.abs(target - other.left) < 45.99)
        land(other.top - other.rise - 46, other.oldY - 46)
    for (const actor of state.players) if (Math.abs(actor.left - target) < 34) land(actor.top - actorHeight)
    for (const [index, gate] of level.gates.entries())
      if (
        carries(gate, state.gates[index]) &&
        Math.abs(target - gateLeft(gate, state.gates[index])) < 23 + gateHalf(gate)
      )
        land(gateEdges(gate, state.gates[index])[0])
    for (const ball of state.balls)
      if (Math.abs(target - ball.left) < 23 + ballRadius) {
        const top = crown(ball.top, target - ball.left, 23)
        if (top > feet - 3) land(top, Math.max(top, feet))
      }
    for (const [index, pad] of level.pads.entries()) {
      if (pad.lever || Math.abs(target - pad.left) > plateEdge) continue
      const amount = plateRise(target - pad.left, state.switches[index])
      if (
        (settled && Math.abs(box.top - pad.top) < 0.01) ||
        (feet <= pad.top - amount && next >= pad.top - amount)
      ) {
        if (pad.top - amount <= surface) {
          surface = pad.top - amount
          rise = amount
        }
      }
    }
    let landed = surface !== Infinity
    // A swing on its way up stops lifting the crate where stone is above it.
    if (surface < feet && track?.shift) {
      const room = crateCeiling(level, decks, x, target, feet - 46, surface - 46) + 46
      if (surface < room) {
        next = room
        landed = false
      }
    }
    box.impact = landed && !box.grounded ? Math.max(0, box.velocity) : 0
    if (track?.release && box.grounded && landed) {
      const launch = track.release * (x - track.left - track.width / 2)
      if (launch < -0.65) {
        box.velocity = launch
        next = surface + launch
        landed = false
      }
    }
    const tilt = tracks.find((t) => covers(t, target) && Math.abs(surface - along(t, target)) < 0.01)
    if (landed) {
      const impact = !box.grounded && box.velocity > 2
      box.velocity = 0
      next = surface
      box.spin = (box.spin + (Math.atan(tilt?.grade || 0) - box.angle) * 0.14) * 0.66
      if (impact) box.spin -= box.horizontal * 0.035
    } else if (box.grounded) box.spin = box.horizontal * 0.021
    else box.spin *= 0.93
    box.angle = clamp(box.angle + box.spin, -0.9, 0.9)
    box.grounded = landed
    box.top = next + rise
    box.rise = rise
  }
}

const liftDecks = (level, ticks) =>
  level.lifts.map(({ left, width, top }) => ({
    left,
    width,
    top: liftTop(top, ticks),
    previous: liftTop(top, ticks - 1),
    grade: 0,
    oldGrade: 0,
    solid: true,
    depth: liftDepth,
  }))
// The moving parts of a level as the balls meet them during this tick.
const surroundings = (level, state, tracks, before) => ({
  tracks: [...tracks, ...liftDecks(level, state.ticks)],
  gates: level.gates.map((gate, index) => ({
    left: gateLeft(gate, state.gates[index]),
    half: gateHalf(gate),
    turning: gate.turns && state.gates[index] % 1 ? plankCorners(gate, state.gates[index]) : null,
    top: gateEdges(gate, state.gates[index])[0],
    bottom: gateEdges(gate, state.gates[index])[1],
  })),
  plates: level.pads.flatMap(({ left, top, lever }, index) =>
    lever
      ? []
      : [
          {
            left,
            top,
            height: (offset) => plateRise(offset, state.switches[index]),
            before: (offset) => plateRise(offset, before[index]),
          },
        ],
  ),
})

// Level decks that move up during this tick.
function rising(level, state, tracks) {
  const baskets = tracks.filter((track) => !track.fixed && !track.pivot)
  return [...liftDecks(level, state.ticks), ...baskets].filter((deck) => deck.top < deck.previous)
}

// Where a slope ends in mid-air, as the edge of an opening does. Null if other stone goes on from its lower tip.
function looseTip(level, stone) {
  const tip = stone.end > stone.top ? stone.left + stone.width : stone.left
  const base = Math.max(stone.top, stone.end)
  const goesOn =
    level.floors.some(
      (floor) => covers(floor, tip) && base > floor.top - 0.01 && base < floor.top + floor.depth,
    ) ||
    level.ramps.some(
      (ramp) =>
        ramp !== stone &&
        !ramp.ceiling &&
        ((ramp.left === tip && Math.abs(ramp.top - base) < 0.01) ||
          (ramp.left + ramp.width === tip && Math.abs(ramp.end - base) < 0.01)),
    )
  return goesOn ? null : { tip, base, side: Math.sign(stone.end - stone.top) }
}
// Such a slope holds the edge of a foot at its lower tip, just as a ledge does.
function reachTip(level, track) {
  const { stone, grade } = track
  if (!stone || !grade || !looseTip(level, stone)) return track
  const width = track.width + actorRadius
  if (grade > 0) return { ...track, width }
  const top = track.top - grade * actorRadius
  return { ...track, left: track.left - actorRadius, width, top, previous: top }
}
// Whether feet that were not below a slope would be pressed into it.
const sinksInto = (slope, [from, feet], [left, top]) =>
  covers(slope, left) &&
  top > along(slope, left) + 0.01 &&
  feet <= along(slope, clamp(from, slope.left, slope.left + slope.width)) + 0.01
// Whether these feet stand so little below a handle that it lifts them.
function stepsOnto(handle, { top, grounded }, position) {
  const lift = top - along(handle, position)
  return grounded && covers(handle, position) && top <= handle.foot + 0.01 && lift > 0 && lift <= handleLift
}
const slipOff = (offset) =>
  (Math.sign(offset) * 1.4 * Math.max(0, Math.abs(offset) - actorRadius)) / ballRadius
// Farther out than this, a ball is too steep to stand on.
const foothold = 21
const steepSlip = 3
// How much of a side wind takes a body along. Feet on the ground and crates hold against a part of it.
const windGrip = 0.8
const standGrip = 1.5
const crateGrip = 4
function motion(level, state, role, keys, tracks) {
  const player = state.players[role]
  const direction = directionOf(keys)
  const jumping = !!(keys & jumpKey)
  for (const effect of ['bump', 'landing']) player[effect] = Math.max(0, player[effect] - 1)
  if (jumping && !player.held) player.buffer = 7
  player.held = jumping
  if (player.grounded) player.grace = 6
  const ground = player.grounded
  if (player.grace > 0 && player.buffer > 0) {
    player.velocity = -jumpSpeed
    player.grace = player.buffer = 0
    player.grounded = false
  }
  player.grace = Math.max(0, player.grace - 1)
  player.buffer = Math.max(0, player.buffer - 1)

  // The edge of the foot is enough to be carried along by a sliding platform.
  const foot = actorRadius - 0.01
  const riding =
    ground &&
    (tracks.find(
      (t) => drags(level, t, player.left, foot) && Math.abs(player.top - along(t, player.left, true)) < 0.01,
    ) ||
      tracks.find((t) => t.foot && stepsOnto(t, player, player.left)))
  const tilt = riding?.oldGrade || 0
  // From 0 on firm ground to 1 on a slide.
  const slippery = Number(riding?.slick || 0)
  // Feet slide along in front of a heavy ball instead of stopping it dead.
  const rolledOver = state.balls.some((ball) => {
    const offset = player.left - ball.left
    const reach = playerClearance(ball, player.top)
    return reach && Math.abs(offset) < reach + 1 && ball.horizontal * Math.sign(offset) > 0.3
  })
  const wind = sidewind(level, state, player, player.top, actorHeight) * windGrip
  const pace = player.horizontal
  function onFirmGround() {
    if (wind) {
      const held = ground && !direction ? approach(wind, 0, standGrip) : wind
      const goal = clamp(direction * speed + held, -speed * 1.6, speed * 1.6)
      return approach(pace, goal, ground ? 0.16 : 0.12)
    }
    const turning = direction * pace < 0
    let acceleration = ground ? 0.047 + (0.035 * Math.abs(pace)) / speed : 0.058
    if (!direction) acceleration = ground ? (rolledOver ? 0.1 : 0.38) : 0.21
    else if (turning) acceleration = ground ? 0.39 : 0.21
    return approach(ground && !pace ? direction * 0.135 : pace, direction * speed, acceleration)
  }
  function onSlide() {
    const downhill = (gravity * tilt) / (1 + tilt * tilt)
    const uphill = direction * tilt < 0
    const thrust = direction * (uphill ? 0.046 : 0.055)
    // The steeper it is, the more of a run-up is lost.
    const climb = speed * (1 - 0.6 * Math.min(1, Math.abs(tilt) / 0.7))
    const ascent = -Math.sign(tilt)
    const next = clamp(pace + downhill + thrust, -speed * 1.3, speed * 1.3)
    const slowed = next * ascent > climb ? approach(next, ascent * climb, 0.1) : next
    // Too little to hold anyone, but enough to end the swinging between two slopes.
    if (wind) return clamp(slowed + wind * 0.025, -speed * 1.6, speed * 1.6)
    return direction ? slowed : approach(slowed, 0, Math.min(0.004, Math.abs(downhill) / 2))
  }
  if (!slippery) player.horizontal = onFirmGround()
  else {
    const firm = slippery < 1 ? (1 - slippery) * onFirmGround() : 0
    player.horizontal = firm + slippery * onSlide()
  }
  // Jumping or stepping off a swing or a sliding platform keeps the speed it had.
  function leave() {
    player.horizontal = clamp(player.horizontal + riding.shift(player.left), -speed * 1.6, speed * 1.6)
  }
  if (ground && !player.grounded && riding) {
    // The spot under the feet counts. At a fixed place a steep bar would seem to rise far faster.
    const spot = player.left + (riding.shift?.(player.left) || 0)
    player.velocity += Math.min(0, along(riding, spot) - player.top)
    if (riding.shift) leave()
  }
  if (direction && direction * player.horizontal >= 0) player.face = direction
  resistance(level, state, role, direction)
  if (riding?.fixed) player.slope = -tilt * player.face * 0.38
  const pushed = gatePush(level, state, role) || deckPush(level, state, role)
  if (pushed) player.horizontal = pushed * Math.max(speed, player.horizontal * pushed)
  const start = player.left
  const carrier =
    player.grounded &&
    state.crates.find((c) => Math.abs(start - c.oldX) < 34 && Math.abs(player.top - c.oldY + 46) < 0.01)
  const perches = state.balls.filter((ball) => standsOn(ball, player, ball.oldX, ball.oldY))
  // Past the crown the feet slide down the side of a ball.
  const slide = perches.reduce((sum, ball) => sum + slipOff(start - ball.left), 0)
  const carry =
    slide + (carrier ? carrier.left - carrier.oldX : (player.grounded && riding?.shift?.(start)) || 0)
  let target = clamp(start + player.horizontal + carry, 16, width - 16)
  function wall(left, right, top, bottom) {
    if (riding?.fixed && joins(riding, left, right, top)) return
    if (top >= bottom || player.top <= top || player.top - actorHeight >= bottom) return
    // A lift can bring the body alongside a ledge already inside its outer margin.
    const ease = easing(riding)
    if (start <= left) target = Math.min(target, Math.max(start - ease, left - actorRadius))
    else if (start >= right) target = Math.max(target, Math.min(start + ease, right + actorRadius))
  }
  // A head that glides along a sloped ceiling goes on below the slab whose underside meets its lower end.
  function guides() {
    const head = player.top - actorHeight
    return ceilings(level).filter(
      (ramp) => covers(ramp, start, actorRadius) && head >= rampUnderside(ramp, start, actorRadius) - 0.01,
    )
  }
  const glidesUnder = (ramps, { left, top, width: span, depth }) =>
    ramps.some((ramp) => {
      const falling = ramp.end > ramp.top
      return (
        Math.abs(Math.max(ramp.top, ramp.end) - top - depth) < 0.01 &&
        (falling ? ramp.left + ramp.width === left : ramp.left === left + span)
      )
    })
  // The slope that these feet walk onto from level ground.
  const stepsUp = () =>
    tracks.find((track) => {
      if (!track.stone || !covers(track, target)) return false
      const rise = player.top - along(track, target)
      return rise > 0 && rise <= 3
    })
  function walls() {
    const above = player.grounded ? [] : guides()
    for (const floor of level.floors)
      if (!glidesUnder(above, floor))
        wall(floor.left, floor.left + floor.width, floor.top, floor.top + floor.depth)
    for (const track of tracks)
      if (track.solid && track !== riding)
        wall(track.left, track.left + track.width, track.previous, track.previous + platformDepth)
      else if (track.pivot && track !== riding) {
        // Either end of a plank is as solid as its faces, except for whoever steps up onto it.
        const lip = along(track, start, true)
        if (!player.grounded || player.top - lip > plankStep)
          wall(track.left, track.left + track.width, lip, lip + platformDepth)
      }
    for (const lift of level.lifts) {
      const height = liftTop(lift.top, state.ticks - 1)
      wall(lift.left, lift.left + lift.width, height, height + liftDepth)
    }
    // A slope can lift the head into a platform that has no side to run into.
    if (!player.grounded) return
    const slope = riding ? riding.fixed && riding : stepsUp()
    if (!slope) return
    const head = along(slope, target) - actorHeight
    for (const track of tracks) {
      const underside = track.top + platformDepth
      if (track.solid && covers(track, target, foot) && player.top > track.top)
        if (player.top - actorHeight >= underside - 0.01 && head < underside - 0.01) target = start
    }
    for (const [index, gate] of level.gates.entries()) {
      const [, underside] = gateEdges(gate, state.gates[index])
      if (
        gateStands(gate, state.gates[index]) &&
        Math.abs(target - gateLeft(gate, state.gates[index])) < gateHalf(gate) + foot &&
        player.top > underside
      )
        if (player.top - actorHeight >= underside - 0.01 && head < underside - 0.01) target = start
    }
  }
  walls()
  // Whether the ground under these feet leaves too little room below a sloped ceiling.
  function squeezed(position) {
    const grounds = [
      ...level.floors.filter((floor) => covers(floor, position, actorRadius)).map((floor) => floor.top),
      ...tracks
        .filter((track) => track.stone && covers(track, position))
        .map((track) => along(track, position)),
    ].filter((ground) => player.top <= ground + 3)
    const lowRoof = (track, roof) =>
      covers(track, position, actorRadius - 0.01) &&
      player.top - actorHeight >= roof - 3 &&
      grounds.some((ground) => ground - actorHeight < roof - 0.01)
    return (
      ceilings(level).some((ramp) => lowRoof(ramp, rampUnderside(ramp, position, actorRadius))) ||
      planks.some((plank) => lowRoof(plank, plankUnderside(plank, position, actorRadius)))
    )
  }
  // The planks that hang above the head, from which nobody rises into them.
  const planks = tracks.filter(
    (track) =>
      track.pivot &&
      track !== riding &&
      player.top - actorHeight >= plankUnderside(track, start, actorRadius, true) - 0.03,
  )
  // A walker stops where a slanting plank leaves too little room.
  if (player.grounded)
    for (const plank of planks) {
      const feet = riding ? along(riding, target) : player.top
      const closer =
        plankUnderside(plank, target, actorRadius) > plankUnderside(plank, start, actorRadius) + 0.000001
      if (
        closer &&
        covers(plank, target, foot) &&
        feet - actorHeight < plankUnderside(plank, target, actorRadius) - 0.01
      )
        target = start
    }
  if (!player.grounded && (level.ramps?.length || planks.length) && squeezed(target) && !squeezed(start))
    target = start
  const closing =
    !player.grounded &&
    tracks.find(
      (track) =>
        track.solid &&
        track.top < track.previous &&
        covers(track, start, foot) &&
        covers(track, target, foot) &&
        player.top <= track.previous + 0.01,
    )
  for (const ramp of level.ramps || []) {
    const { top, end } = ramp
    const right = ramp.left + ramp.width
    if (ramp.ceiling) {
      const { left } = ramp
      // A walker stops where the sloped ceiling gets too low. A jump glides along it instead.
      // Nor does a jump glide on where the platform that comes up below leaves too little room.
      const feet = closing ? closing.top : riding ? along(riding, target) : player.top
      if (
        (player.grounded || closing) &&
        target + actorRadius > left &&
        target - actorRadius < right &&
        feet - actorHeight < rampUnderside(ramp, target, actorRadius) - 0.01 &&
        player.top - actorHeight >= rampUnderside(ramp, start, actorRadius) - 0.01
      )
        target = start
      const side = uprightSide(ramp, player.top - actorHeight)
      if (side === left && start <= left) target = Math.min(target, Math.max(start, left - actorRadius))
      if (side === right && start >= right) target = Math.max(target, Math.min(start, right + actorRadius))
      continue
    }
    const base = Math.max(top, end)
    const surface = tracks.find((track) => track.stone === ramp)
    // Its lower tip reaches as far as the edge of the foot does.
    const [from, to] = [surface.left, surface.left + surface.width]
    if (player.grounded && riding?.fixed && meets(riding, surface)) continue
    if (player.top <= Math.min(top, end) + 0.01 || player.top - actorHeight >= base) continue
    if (top < end && start <= from) target = Math.min(target, Math.max(start, from - actorRadius))
    else if (top > end && start >= to) target = Math.max(target, Math.min(start, to + actorRadius))
    else if (target > from && target < to && !(player.grounded && Math.abs(player.top - base) < 0.01)) {
      const height = (position) => along(surface, clamp(position, from, to))
      // Beside the lower tip the edge of the foot is already within reach, but the stone is still ahead.
      const ahead = top < end ? target < start && start >= right : target > start && start <= ramp.left
      const outside = start <= from || start >= to || ahead || player.top <= height(start) + 0.01
      // Whoever jumps at the foot of the slope is already higher at the end of this tick,
      // and on a plank the feet rise with every step, so they get past a wedge below its end.
      const rise = player.grounded ? 0 : Math.min(0, player.velocity + gravity)
      const feet = Math.min(player.top + rise, riding?.pivot ? along(riding, target) : Infinity)
      if (outside && riding !== surface && feet > height(target) + 0.01) target = start
    }
  }
  // Ease a rider out from under a ledge while the lift closes in on it, before the head gets there.
  const supports = rising(level, state, tracks)
  const support =
    ground &&
    supports.find((deck) => covers(deck, start, actorRadius) && Math.abs(player.top - deck.previous) < 0.01)
  if (support) {
    // A platform waits for whoever comes too late to get out at a walk. A lift or basket goes on.
    const hurry = support.solid && !support.basket ? easeStep : Infinity
    const undersides = [
      ...level.floors,
      ...ceilings(level).map((ramp) => {
        const top = Math.min(ramp.top, ramp.end)
        return { ...ramp, top, depth: rampUnderside(ramp, start, actorRadius) - top }
      }),
    ]
    for (const floor of undersides) {
      const gap = support.top - actorHeight - floor.top - floor.depth
      const right = floor.left + floor.width
      if (support.top <= floor.top || gap >= edgeSlide) continue
      const margin = actorRadius - Math.max(0, gap)
      if (start > floor.left + floor.width / 2) {
        if (right + actorRadius - start <= edgeSlide && support.left + support.width > right + actorRadius)
          target = Math.max(target, Math.min(right + margin, start + hurry))
      } else if (start - floor.left + actorRadius <= edgeSlide && support.left < floor.left - actorRadius)
        target = Math.min(target, Math.max(floor.left - margin, start - hurry))
    }
    // The same below the slanted edge of an opening, which reaches farther out. Here the feet move on at an
    // even pace from the start. Whoever comes too late for that holds the platform up.
    for (const stone of level.ramps || []) {
      if (stone.ceiling || stone.end === stone.top) continue
      const edge = looseTip(level, stone)
      if (!edge) continue
      const { tip, base, side } = edge
      const gap = support.top - actorHeight - base
      const clear = tip + side * actorRadius
      const missing = (clear - start) * side
      const front = side > 0 ? support.left + support.width : support.left
      if (gap < 0 || missing <= 0 || missing > wedgeSlide || (front - clear) * side <= 0) continue
      const wanted = clear - side * Math.max(0, gap - 2) * wedgePace
      const step = clamp((wanted - target) * side, 0, Math.max(0, easeStep - (target - start) * side))
      target += side * step
    }
  }
  for (const [index, gate] of level.gates.entries())
    wall(...gateSides(gate, state.gates[index]), ...gateEdges(gate, state.gates[index]))
  for (const crate of state.crates) {
    if (
      carrier === crate ||
      player.top <= crate.oldY - 46 + 0.01 ||
      player.top - actorHeight >= crate.oldY - 0.01
    )
      continue
    const side = Math.sign(crate.oldX - start)
    if ((crate.left - target) * side >= 38 || Math.abs(start - crate.oldX) < 33) continue
    target = crate.left - side * 38
    if (player.grounded && direction === side) {
      player.strain = Math.min(0.78, Math.abs(player.horizontal) * 0.38 + 0.27)
      player.face = side
    }
  }
  const deck =
    player.grounded &&
    (riding ||
      (state.balls.length > 0 &&
        liftDecks(level, state.ticks).find(
          (lift) => covers(lift, start) && Math.abs(player.top - lift.previous) < 0.01,
        )))
  // From above, the feet settle on the crown. A low one can also be walked over.
  function mounts(ball, feet) {
    if (feet >= ball.top - ballRadius) return false
    const crest = crown(ball.top, target - ball.left)
    if (feet <= crest) return true
    const low = feet - ball.top + 2 * ballRadius <= 5
    return (
      feet - crest <= 3 &&
      (!player.grounded || perches.includes(ball) || low || (deck && !deck.fixed)) &&
      hasRoom(level, target, crest)
    )
  }
  for (const ball of state.balls) {
    const side = Math.sign(ball.left - start) || 1
    // One that comes down on the head rolls off by itself.
    if (ball.top < player.top - actorHeight) continue
    const wanted = target
    // On a ramp the feet move up or down on the way, which changes the room they need.
    for (let attempt = 0; attempt < 6; attempt++) {
      const feet = deck ? along(deck, target) : player.top
      const reach = playerClearance(ball, feet)
      if (!reach || (ball.left - target) * side >= reach - 0.001 || mounts(ball, feet)) break
      target = ball.left - side * reach
    }
    // A ball that arrives in mid-air shoves, it does not throw anyone aside at once.
    target =
      side > 0 ? Math.max(target, Math.min(wanted, start - 4)) : Math.min(target, Math.max(wanted, start + 4))
    if (target === wanted) continue
    ball.horizontal += side * Math.max(0, (player.horizontal - ball.horizontal) * side) * ballShare
    if (player.grounded && direction === side) {
      player.strain = clamp(0.75 - Math.abs(ball.horizontal) * 0.3, 0.1, 0.78)
      player.face = side
    }
  }
  // A crate or ball must not press anyone into the stone.
  walls()
  target = clamp(target, 16, width - 16)
  // Held by a wall while the platform slides on underneath.
  if (riding?.solid && riding.shift && target === start && Math.abs(player.horizontal + carry) > 0.01)
    player.horizontal = 0
  else if (Math.abs(target - start - carry) < Math.abs(player.horizontal) - 0.001)
    player.horizontal = target - start - carry
  player.left = target
  player.walk = Math.sign(player.horizontal)
  const lift = updraft(level, state, player, actorRadius, player.top, gravity)
  player.velocity = Math.min(8, player.velocity + gravity - lift)
  let next = player.top + player.velocity
  let landed = false
  if (player.velocity < 0) {
    // Sweep the head through this tick's vertical displacement so even a
    // fast jump stops at the first underside, not inside the platform.
    let ceiling = 0
    function underside(left, width, bottom, previous = bottom) {
      if (target + actorRadius <= left || target - actorRadius >= left + width) return
      if (player.top - actorHeight >= previous - 0.01 && next - actorHeight < bottom)
        ceiling = Math.max(ceiling, bottom)
    }
    for (const floor of level.floors) {
      underside(floor.left, floor.width, floor.top + floor.depth)
    }
    for (const lift of level.lifts)
      underside(
        lift.left,
        lift.width,
        liftTop(lift.top, state.ticks) + liftDepth,
        liftTop(lift.top, state.ticks - 1) + liftDepth,
      )
    for (const track of tracks)
      if (track.solid)
        underside(track.left, track.width, track.top + platformDepth, track.previous + platformDepth)
    for (const ramp of level.ramps || [])
      if (!ramp.ceiling) underside(ramp.left, ramp.width, Math.max(ramp.top, ramp.end))
    for (const [index, gate] of level.gates.entries())
      if (gateStands(gate, state.gates[index]))
        underside(
          gateSides(gate, state.gates[index])[0],
          2 * gateHalf(gate),
          gateEdges(gate, state.gates[index])[1],
        )
    for (const crate of state.crates) {
      if (Math.abs(target - crate.left) >= 34 || player.top - actorHeight < crate.oldY - 0.01) continue
      if (next - actorHeight < crate.top - crate.rise && crate.top - crate.rise >= ceiling) {
        ceiling = crate.top - crate.rise
        const weight = crate.weight ?? 1
        crate.velocity = Math.min(crate.velocity, (player.velocity * 0.72) / weight)
        crate.horizontal += (player.horizontal * 0.35) / weight
        crate.spin = (crate.left - target) * 0.0018
        crate.grounded = false
      }
    }
    for (const ball of state.balls) {
      const offset = target - ball.left
      const middle = ball.top - ballRadius
      const reach = actorRadius + ballRadius
      if (Math.abs(offset) >= reach || player.top - actorHeight + actorRadius <= middle) continue
      const bottom = middle + Math.sqrt(reach ** 2 - offset ** 2) - actorRadius
      if (next - actorHeight >= bottom) continue
      ceiling = Math.max(ceiling, Math.min(bottom, player.top - actorHeight))
      ball.velocity = Math.min(ball.velocity, player.velocity * 0.6)
      ball.horizontal += offset > 0 ? -0.15 : 0.15
      ball.grounded = false
    }
    if (next < ceiling + actorHeight) {
      next = ceiling + actorHeight
      player.velocity = 0
      player.bump = 11
    }
  }
  if (!player.grounded)
    for (const ramp of ceilings(level)) {
      if (target + actorRadius <= ramp.left || target - actorRadius >= ramp.left + ramp.width) continue
      const bottom = rampUnderside(ramp, target, actorRadius)
      // Whoever glides over from the piece before arrives a little above the edge of this one.
      const arrives = start + actorRadius <= ramp.left || start - actorRadius >= ramp.left + ramp.width
      const slack = arrives ? Math.abs((target - start) * (ramp.end - ramp.top)) / ramp.width : 0
      if (
        player.top - actorHeight < rampUnderside(ramp, start, actorRadius) - slack - 0.01 ||
        next - actorHeight >= bottom
      )
        continue
      next = bottom + actorHeight
      if (player.velocity < 0) {
        player.velocity = 0
        player.bump = 11
      }
    }
  // A lift on its way down takes along whoever is still in the air below it.
  if (!player.grounded)
    for (const lift of liftDecks(level, state.ticks)) {
      const roof = lift.top + liftDepth + actorHeight
      if (!covers(lift, target, foot) || next >= roof) continue
      if (player.top >= lift.previous + liftDepth + actorHeight - 0.01) next = roof
    }
  if (!player.grounded)
    for (const plank of planks) {
      const bottom = plankUnderside(plank, target, actorRadius)
      if (!covers(plank, target, foot) || next - actorHeight >= bottom) continue
      next = bottom + actorHeight
      if (player.velocity < 0) {
        player.velocity = 0
        player.bump = 11
      }
    }
  function catchOn(left, span, top, previous = top) {
    if (
      target <= left - actorRadius ||
      target >= left + span + actorRadius ||
      player.top > previous + 0.01 ||
      next < top
    )
      return
    next = top
    landed = true
  }
  // Follow the support first. A ledge on the way down can then catch the feet as it sinks past.
  if (carrier && Math.abs(target - carrier.left) < 34) next = carrier.top - carrier.rise - 46
  for (const lift of level.lifts)
    if (
      player.grounded &&
      Math.abs(player.top - liftTop(lift.top, state.ticks - 1)) < 0.01 &&
      covers(lift, target)
    )
      next = liftTop(lift.top, state.ticks)
  for (const ball of state.balls) {
    const offset = target - ball.left
    if (Math.abs(offset) >= actorRadius + ballRadius || player.top >= ball.top - ballRadius) continue
    const top = crown(ball.top, offset)
    const held = perches.includes(ball) && player.grounded
    if (landed && top >= next) continue
    const lowest = deck ? Math.max(next, along(deck, target)) : next
    if (!held && (lowest < top || player.top > top + 3.01)) continue
    if (player.velocity < 0) {
      // Brushing over a ball on the way up.
      if (hasRoom(level, target, top)) next = Math.min(next, top)
      continue
    }
    const side = offset < 0 ? -1 : 1
    ball.horizontal -= (side * player.velocity * Math.abs(offset)) / 160
    if (Math.abs(offset) > foothold && !deck) {
      const kept = target
      // A hair past the edge, so that a rounded sum never leaves the feet on the ball.
      const goal = ball.left + side * (playerClearance(ball, next) + 0.001)
      target = clamp(target + clamp(goal - target, -steepSlip, steepSlip), 16, width - 16)
      const moved = target
      const feet = Math.min(next, crown(ball.top, target - ball.left))
      walls()
      const free = state.balls.every(
        (other) => other === ball || Math.abs(target - other.left) >= playerClearance(other, feet),
      )
      const boxed = state.crates.some((crate) => {
        const bottom = crate.top - crate.rise
        return (
          Math.abs(target - crate.left) < 37.99 && feet > bottom - 45.99 && feet - actorHeight < bottom - 0.01
        )
      })
      if (target === moved && free && !boxed && hasRoom(level, target, feet)) {
        player.left = target
        next = feet
        continue
      }
      target = kept
    }
    if (top < player.top && !hasRoom(level, target, top)) {
      next = player.top
      landed = player.grounded
      continue
    }
    next = top
    landed = true
  }
  if (player.grounded && (riding?.drive || riding?.pivot) && covers(riding, target))
    next = Math.max(next, along(riding, target))
  // The feet follow a sinking basket or platform first, so that a ledge or slope it passes during this tick
  // still holds them.
  const sinking = riding?.basket
    ? riding
    : tracks.find(
        (track) =>
          track.solid &&
          track.top > track.previous &&
          covers(track, start, foot) &&
          Math.abs(player.top - track.previous) < 0.01,
      )
  if (ground && player.grounded && sinking && covers(sinking, target, actorRadius))
    next = Math.max(next, along(sinking, target))
  for (const floor of level.floors) {
    // At a join the centre of the foot transfers the weight, not the outer edge.
    if (
      (target < floor.left || target > floor.left + floor.width) &&
      tracks.some(
        (t) =>
          (!t.solid || t.basket) &&
          covers(t, target) &&
          (t.fixed || Math.abs(along(t, target) - floor.top) < 3) &&
          (t.left === floor.left + floor.width || t.left + t.width === floor.left),
      )
    )
      continue
    if (player.grounded && riding?.fixed && leadsTo(riding, target, floor)) {
      landed = true
      next = floor.top
    } else catchOn(floor.left, floor.width, floor.top)
  }
  for (const [index, pad] of level.pads.entries()) {
    if (pad.lever) continue
    const dx = target - pad.left
    const top = pad.top - plateRise(dx, state.switches[index])
    if (player.grounded && onPlate(player, pad) && Math.abs(start - pad.left) <= plateEdge + speed) {
      next = top
      // The plate does not press a head into the end of a hanging gate.
      for (const [index, gate] of level.gates.entries()) {
        const roof = gateEdges(gate, state.gates[index])[1] + actorHeight
        const away = Math.abs(target - gateLeft(gate, state.gates[index]))
        if (carries(gate, state.gates[index]) && away < gateHalf(gate) + actorRadius)
          if (player.top >= roof - 0.01 && next < roof) next = Math.min(roof, pad.top)
      }
      landed = true
    } else if (Math.abs(dx) <= plateEdge)
      catchOn(
        pad.left - plateEdge,
        plateEdge * 2,
        top,
        pad.top - plateRise(start - pad.left, state.switches[index]),
      )
  }
  for (const t of tracks) {
    let on = ride(t, start, target, player.top, next, player.grounded)
    if (on === null && player.grounded && handover(riding, t, target)) on = along(t, target)
    // The end of a plank may still hang a little above the floor when somebody walks onto it.
    if (on === null && t.pivot && player.grounded && covers(t, target, foot)) {
      const lift = next - along(t, target)
      if (lift > 0 && lift <= plankStep) on = along(t, target)
    }
    // The edge of the foot is enough to stand on a platform, just as on a ledge.
    if (on === null && (t.solid || t.pivot) && covers(t, target, foot)) {
      const [before, now] = [along(t, start, true), along(t, target)]
      const standing = player.grounded && Math.abs(player.top - before) < 0.01
      if (standing || (player.top <= before + 0.01 && next >= now)) on = now
    }
    if (on !== null && (!landed || on <= next)) {
      next = on
      landed = true
    }
  }
  for (const handle of tracks)
    if (
      handle.foot &&
      covers(handle, target) &&
      [start, target].some((spot) => stepsOnto(handle, player, spot))
    ) {
      next = Math.min(next, Math.max(along(handle, target), player.top - 2.4))
      landed = true
    }
  // The upper end of a short or rising gate carries players, as it does balls.
  for (const [index, gate] of level.gates.entries())
    if (carries(gate, state.gates[index]))
      catchOn(
        gateSides(gate, state.gates[index])[0],
        2 * gateHalf(gate),
        gateEdges(gate, state.gates[index])[0],
      )
  for (const crate of state.crates) {
    catchOn(crate.left - 22, 44, crate.top - crate.rise - 46, crate.oldY - 46)
  }
  for (const lift of level.lifts) {
    const previous = liftTop(lift.top, state.ticks - 1)
    const top = liftTop(lift.top, state.ticks)
    if (player.velocity >= 0) catchOn(lift.left, lift.width, top, previous)
  }
  const beneath = ({ left, width: span }) => target + actorRadius > left && target - actorRadius < left + span
  const lifted =
    supports.some((deck) => next === deck.top) ||
    tracks.some(
      (track) =>
        (track.shift || track.pivot) &&
        covers(track, target, track.pivot ? foot : 0) &&
        next === along(track, target),
    )
  if (landed && next < player.top && lifted) {
    const undersides = [
      ...level.floors.filter(beneath).map((floor) => floor.top + floor.depth),
      ...ceilings(level)
        .filter(beneath)
        .map((ramp) => rampUnderside(ramp, target, actorRadius)),
    ]
    for (const underside of undersides)
      if (player.top - actorHeight >= underside - 0.01 && next - actorHeight < underside) {
        const plank = tracks.find((track) => track.pivot && next === along(track, target))
        // On a plank that has come to rest below the stone, nobody walks on up into the gap.
        if (plank && along(plank, start) - actorHeight >= underside - 0.01) {
          player.left = target = start
          player.horizontal = 0
          next = along(plank, start)
          continue
        }
        next = underside + actorHeight
        landed = false
      }
  }
  // Landing where a sloped ceiling or a platform leaves no room to stand stops the jump short of it.
  if (landed && !player.grounded) {
    const roofs = [
      ...ceilings(level)
        .filter(beneath)
        .map((ramp) => (position) => rampUnderside(ramp, position, actorRadius)),
      ...tracks
        .filter((track) => track.solid && beneath(track))
        .map((track) => () => track.top + platformDepth),
      ...planks.filter(beneath).map((plank) => (position) => plankUnderside(plank, position, actorRadius)),
    ]
    const slope = tracks.find(
      (track) => (track.fixed || track.pivot) && covers(track, target) && next === along(track, target),
    )
    for (const underside of roofs) {
      if (
        next - actorHeight >= underside(target) - 0.01 ||
        player.top - actorHeight < underside(start) - 0.01
      )
        continue
      player.left = target = start
      player.horizontal = 0
      if (slope && covers(slope, start)) next = along(slope, start)
      const fall = player.top + Math.max(0, player.velocity)
      if (fall < next) {
        next = fall
        landed = false
      }
    }
  }
  const swing =
    landed &&
    !ground &&
    tracks.find((t) => {
      if (!t.shift || next !== along(t, target)) return false
      return t.solid ? drags(level, t, target - t.shift(target), foot) : covers(t, target)
    })
  // From here on the speed is measured against the bar or the deck.
  if (swing) player.horizontal -= swing.shift(target)
  if (!landed && player.grounded && riding?.shift) leave()
  player.impact = landed && !player.grounded ? Math.max(0, player.velocity) : 0
  if (landed) {
    if (!player.grounded && player.velocity > 1.6) player.landing = 7
    player.velocity = 0
  }
  player.grounded = landed
  player.top = next
  player.grade = landed
    ? tracks.find((t) => covers(t, target) && Math.abs(next - along(t, target)) < 0.01)?.grade || 0
    : 0
  // Holding the key against the slide does not make the legs run downhill either.
  player.sliding = slippery > 0.5 && landed && (!direction || direction * player.horizontal < 0)
  if (ground && landed && !player.sliding) player.distance += Math.abs(target - start - carry)
  // Contact stays on the surface plane. Depth follows the feet as they wade in and out.
  const pools = poolsAt(level, state)
  player.pool = landed
    ? pools.findIndex(
        (pool) =>
          Math.abs(next - pool.top) < 2 && target > pool.left + 3 && target < pool.left + pool.width - 3,
      )
    : -1
  const pool = pools[player.pool]
  const depth =
    pool?.role === role ? Math.min(poolDepth, target - pool.left, pool.left + pool.width - target) : 0
  player.depth = approach(player.depth, depth, landed ? 2.7 : 5)
}

// White gems are compulsory wherever they are placed.
export const missingCrystal = (level, state) =>
  level.gems.some((gem, index) => gem.role === 2 && !(state.found & (1 << index)))

// Authoritative simulation for the server and same-keyboard mode. A mere guess of the ticks to come moves
// everything on, but leaves it to the server who has fallen and whether the level is over.
export function advance(level, state, inputs, guess = false) {
  if (state.rank || state.dead !== -1) return
  // A server that is still running the previous release sends no balls.
  state.balls ||= []
  state.yields ||= level.gates.map(() => 0)
  state.ticks++
  if (state.finishedAt) {
    const passed = state.ticks - state.finishedAt
    for (const player of state.players)
      player.door = approach(player.door, passed < closeAfter ? 1 : 0, 1 / 16)
    if (passed >= finishDuration) {
      const fast = state.finishedAt <= level.par * 60
      const full = state.found === (1 << level.gems.length) - 1
      state.rank = fast && full ? 'A' : (level.kind === 'race' ? fast : full) ? 'B' : 'C'
    }
    return
  }
  for (const [role, player] of state.players.entries()) player.keys = inputs[role]
  const before = [...state.switches]
  switches(level, state)
  returnCrates(level, state)
  const tracks = moveMachines(level, state, gravity)
  moveCrates(level, state, tracks)
  if (state.balls.length)
    moveBalls(level, state, surroundings(level, state, tracks, before), gravity, width, height)
  const inside = (left, top, half, tall) =>
    level.floors.some(
      (floor) =>
        left + half > floor.left &&
        left - half < floor.left + floor.width &&
        top > floor.top + 0.01 &&
        top - tall < floor.top + floor.depth,
    )
  for (const [bodies, radius] of [
    [state.crates, 23],
    [state.balls, ballRadius],
  ])
    for (const body of bodies)
      meetBoards(level, state, body, {
        radius,
        tall: 2 * radius,
        fits: (left, top) => !inside(left, top, radius, 2 * radius),
      })
  if (level.gates.some((gate, index) => gate.turns && state.gates[index] % 1))
    for (const { body, ...size } of plankBodies(level, { ...state, players: [], balls: [] }))
      meetPlanks(level, state, body, size)
  const walkable = [...tracks.map((track) => reachTip(level, track)), ...handles(level, state)]
  for (const [role, player] of state.players.entries()) {
    motion(
      level,
      state,
      role,
      inputs[role],
      walkable.filter((track) => track.pusher !== role),
    )
    const [from, feet] = [player.left, player.top]
    meetBoards(level, state, player, {
      radius: actorRadius,
      tall: actorHeight,
      fits: (left, top) =>
        left >= 16 &&
        left <= width - 16 &&
        hasRoom(level, left, top) &&
        !tracks.some((track) => track.stone && sinksInto(track, [from, feet], [left, top])),
    })
    meetPlanks(level, state, player, {
      radius: actorRadius,
      tall: actorHeight,
      fits: (left, top) => stands(level, left, top),
    })
    const fallen = player.top > height + 45
    if (!guess && (fallen || (player.pool >= 0 && poolsAt(level, state)[player.pool].role !== role))) {
      state.dead = role
      return
    }
    for (const [index, gem] of level.gems.entries()) {
      if (gem.role !== role && gem.role !== 2) continue
      if (Math.abs(player.left - gem.left) < 26 && Math.abs(player.top - 23 - gem.top) < 33)
        state.found |= 1 << index
    }
    player.ready = near(player, level.exits[role], 30) && player.grounded
    player.door = approach(player.door, player.ready ? 1 : 0, 1 / 19)
  }
  // Whoever runs past the own door is on the way to somewhere else.
  const stays = (player) => player.ready && Math.abs(player.horizontal) < strollSpeed
  if (!guess && state.players.every(stays) && !missingCrystal(level, state)) {
    state.finishedAt = state.ticks
    for (const player of state.players) {
      player.horizontal = player.walk = 0
    }
  }
}

// Reuse local movement for short input prediction while waiting for server snapshots.
export function predict(level, state, role, keys) {
  // Coupled contacts need both players and the same integration order as the server.
  if (state.finishedAt) return
  advance(
    level,
    state,
    state.players.map((actor, i) => (i === role ? keys : actor.keys)),
    true,
  )
}
