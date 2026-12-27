import {
  mechanisms,
  moveMachines,
  covers,
  covered,
  updraft,
  along,
  ride,
  ceilings,
  rampUnderside,
  platformDepth,
  actorHeight,
  actorRadius,
} from './machines.js'
import { width, height } from './levels.js'

export const leftKey = 1,
  rightKey = 2,
  jumpKey = 4
// Distances are in canvas pixels. Both modes advance at 60 Hz.
export const speed = 2.25
export const jumpSpeed = 3.93
export { actorHeight, actorRadius }
export const closeAfter = 37
export const finishDuration = closeAfter + 17
export const gateLength = 138
export const leverDuration = 36
export const leverStrike = 28
export const leverCatch = 21
export const plateEdge = 38
export const plateFace = 16
export const plateHeight = 16
export const plateDwell = 6
export const plateTravel = 12
const plateBottom = plateDwell + plateTravel
const directionOf = (keys) => Number(!!(keys & rightKey)) - Number(!!(keys & leftKey))
export const poolDepth = 14
const gravity = 0.07
const edgeSlide = 24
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
    active: 0,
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
function throwLever(state, pad, index) {
  let tick = state.leverTicks[index]
  const idle = tick === leverDuration
  if (tick < leverCatch || idle) {
    const push = idle ? -state.levers[index] : state.levers[index]
    const driver = state.players.findIndex((body, role) => {
      const gap = (pad.left - body.left) * push
      return (
        (idle || role === state.drivers[index]) &&
        body.grounded &&
        Math.abs(body.top - pad.top) < 3 &&
        gap <= 60 &&
        gap >= (idle ? -6 : -40) &&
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

export function plateRise(distance, depression) {
  const amount = clamp((plateEdge - Math.abs(distance)) / (plateEdge - plateFace), 0, 1)
  return (plateHeight - 12 * depression) * amount
}
const onPlate = (body, pad) => body.top <= pad.top + 0.01 && body.top >= pad.top - plateHeight - 0.01
function switches(level, state) {
  let pressed = 0
  for (const [index, pad] of level.pads.entries()) {
    if (pad.lever) {
      throwLever(state, pad, index)
      continue
    }
    const loaded =
      state.players.some(
        (body) => body.grounded && onPlate(body, pad) && Math.abs(body.left - pad.left) <= plateFace,
      ) || state.crates.some((crate) => crate.grounded && near(crate, pad, 18))
    // A short dwell at the top, then a sprung stroke. Only the last part
    // of the stroke closes the contact. Brushing the bevel never does.
    const load = (state.loads[index] = clamp(state.loads[index] + (loaded ? 1 : -2), 0, plateBottom))
    const fraction = clamp((load - plateDwell) / plateTravel, 0, 1)
    state.switches[index] = fraction * fraction * (3 - 2 * fraction)
    if (loaded && load >= plateBottom - 1) pressed |= 1 << pad.channel
  }
  state.active = pressed | state.latches
  for (const [index, gate] of level.gates.entries()) {
    const open = state.active & (1 << gate.channel)
    const occupied =
      state.gates[index] > 0 &&
      [...state.players, ...state.crates].some(
        (body) =>
          Math.abs(body.left - gate.left) < (body.rise === undefined ? 28 : 39) &&
          body.top <= gate.top + 1 &&
          body.top > gate.top - gateLength,
      )
    state.gates[index] = approach(state.gates[index], open || occupied ? 1 : 0, 1 / 26)
  }
}

const handleReach = (tick) => 32 * Math.sin(0.85 * leverAngle(tick))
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
const easing = (track) => (track && !track.fixed && !track.pivot && !track.shift && !track.solid ? 1.5 : 0)
// The first underside a crate meets on its way up, anywhere across its width.
function crateCeiling(level, tracks, start, target, head, nextHead) {
  const undersides = [
    ...level.floors.map((floor) => [floor, floor.top + floor.depth]),
    ...(level.ramps || []).map((ramp) =>
      ramp.ceiling
        ? [ramp, rampUnderside(ramp, target, 23), rampUnderside(ramp, start, 23)]
        : [ramp, Math.max(ramp.top, ramp.end)],
    ),
    ...tracks
      .filter((track) => track.solid)
      .map((track) => [track, track.top + platformDepth, track.previous + platformDepth]),
  ]
  return Math.max(
    -Infinity,
    ...undersides
      .filter(
        ([{ left, width: span }, underside, previous = underside]) =>
          target + 23 > left && target - 23 < left + span && head >= previous - 0.01 && nextHead < underside,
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
  if (!track.shift || !track.solid) return covered(track, x)
  return (
    covers(track.before, x, margin) &&
    !level.floors.some((floor) => Math.abs(floor.top - track.top) < 0.01 && covers(floor, x))
  )
}
function moveCrates(level, state, tracks) {
  // Resolve simultaneous pushes before either player moves. Opposite inputs cancel.
  for (const box of state.crates) {
    box.oldX = box.left
    box.oldY = box.top - box.rise
  }
  for (const box of [...state.crates].sort((a, b) => b.oldY - a.oldY)) {
    const { oldX: x, oldY: feet } = box
    const track = tracks.find((t) => drags(level, t, x, 0) && Math.abs(along(t, x, true) - feet) < 0.01)
    const grade = track?.oldGrade || 0
    let push = 0
    for (const actor of state.players) {
      const dir = directionOf(actor.keys)
      const gap = (x - actor.left) * dir
      if (
        !dir ||
        !actor.grounded ||
        gap < 0 ||
        gap > 38.01 ||
        actor.top <= feet - 45 ||
        actor.top - actorHeight >= feet ||
        (actor.keys & jumpKey && !actor.held)
      )
        continue
      push += dir
    }
    if (box.grounded) {
      const slide = track?.ice || (track?.pivot && Math.abs(grade) > 0.15)
      const friction = push ? 0.042 : slide ? 0.007 : 0.22
      box.horizontal = approach(
        box.horizontal,
        speed * 0.58 * Math.sign(push),
        friction * Math.max(1, Math.abs(push)),
      )
      if (slide) box.horizontal = clamp(box.horizontal + (gravity * grade) / (1 + grade * grade), -3, 3)
    }
    const carry = (box.grounded && track?.shift?.(x)) || 0
    let target = clamp(x + box.horizontal + carry, 23, width - 23)
    const block = (left, right, top, bottom, margin = 23) => {
      if (top >= bottom || feet <= top + 0.01 || feet - 46 >= bottom - 0.01) return
      const ease = easing(track)
      if (x <= left) target = Math.min(target, Math.max(x - ease, left - margin))
      if (x >= right) target = Math.max(target, Math.min(x + ease, right + margin))
    }
    for (const floor of level.floors) {
      if (track?.fixed && joins(track, floor.left, floor.left + floor.width, floor.top)) continue
      block(floor.left, floor.left + floor.width, floor.top, floor.top + floor.depth)
    }
    for (const t of tracks)
      if (!t.fixed && !covers(t, x)) {
        const edge = x < t.left ? t.left : t.left + t.width
        const lip = along(t, edge)
        if (
          feet > lip + 2 &&
          feet < lip + 66 &&
          ((x < t.left && target >= edge) || (x > t.left + t.width && target <= edge))
        )
          target = x
      }
    for (const t of tracks) {
      if (!t.solid || t === track || (track?.fixed && joins(track, t.left, t.left + t.width, t.previous)))
        continue
      block(t.left, t.left + t.width, t.previous, t.previous + platformDepth)
    }
    for (const ramp of tracks) {
      if (!ramp.stone || ramp === track || (track?.fixed && meets(track, ramp))) continue
      const { top, end } = ramp.stone
      if (top < end) block(ramp.left, Infinity, top, end)
      else block(-Infinity, ramp.left + ramp.width, end, top)
    }
    level.gates.forEach((gate, i) =>
      block(gate.left - 16, gate.left + 16, gate.top - gateLength, gate.top - state.gates[i] * gateLength),
    )
    for (const other of state.crates)
      if (other !== box)
        block(other.left - 23, other.left + 23, other.top - other.rise - 46, other.top - other.rise)
    for (const actor of state.players)
      // Someone walking ahead of the crate gives way, unless a wall already holds them.
      if (directionOf(actor.keys) !== Math.sign(target - x) || Math.abs(actor.horizontal) < 0.01)
        block(actor.left, actor.left, actor.top - actorHeight, actor.top, 38)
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
    box.horizontal = target - x - carry
    box.left = target
    // A crate weighs as much as a player but catches less of the wind. Riders weigh it down.
    const riders = state.players.filter(
      (actor) => actor.grounded && Math.abs(actor.left - x) < 34 && Math.abs(actor.top - feet + 46) < 0.01,
    ).length
    const lift = (updraft(level, state, box, 23, feet, gravity) * 0.6) / (1 + riders)
    box.velocity = Math.min(8, box.velocity + gravity - lift)
    const settled = box.grounded && lift <= gravity
    let next = feet + box.velocity
    const below = crateCeiling(level, tracks, x, target, feet - 46, next - 46) + 46
    if (next < below) {
      next = below
      box.velocity = 0
    }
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
      const room = crateCeiling(level, tracks, x, target, feet - 46, surface - 46) + 46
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

// Level decks that move up during this tick.
function rising(level, state, tracks) {
  const lifts = level.lifts.map(({ left, width, top }) => ({
    left,
    width,
    top: liftTop(top, state.ticks),
    previous: liftTop(top, state.ticks - 1),
  }))
  const baskets = tracks.filter((track) => !track.fixed && !track.pivot)
  return [...lifts, ...baskets].filter((deck) => deck.top < deck.previous)
}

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
    tracks.find(
      (t) => drags(level, t, player.left, foot) && Math.abs(player.top - along(t, player.left, true)) < 0.01,
    )
  const tilt = riding?.oldGrade || 0
  const icy = riding?.ice
  if (icy) {
    const downhill = (gravity * tilt) / (1 + tilt * tilt)
    const uphill = direction * tilt < 0
    const thrust = direction * (uphill ? 0.046 : 0.055)
    player.horizontal = clamp(player.horizontal + downhill + thrust, -speed * 1.3, speed * 1.3)
    if (uphill && player.horizontal * direction > speed * 0.53)
      player.horizontal = approach(player.horizontal, direction * speed * 0.53, 0.07)
  } else {
    const turning = direction * player.horizontal < 0
    let acceleration = ground ? 0.047 + (0.035 * Math.abs(player.horizontal)) / speed : 0.058
    if (!direction) acceleration = ground ? 0.38 : 0.21
    else if (turning) acceleration = ground ? 0.39 : 0.21
    if (ground && direction && !player.horizontal) player.horizontal = direction * 0.135
    player.horizontal = approach(player.horizontal, direction * speed, acceleration)
  }
  // Jumping or stepping off a swing or a sliding platform keeps the speed it had.
  function leave() {
    player.horizontal = clamp(player.horizontal + riding.shift(player.left), -speed * 1.6, speed * 1.6)
  }
  if (ground && !player.grounded && riding) {
    player.velocity += Math.min(0, along(riding, player.left) - player.top)
    if (riding.shift) leave()
  }
  if (direction && direction * player.horizontal >= 0) player.face = direction
  resistance(level, state, role, direction)
  if (riding?.fixed) player.slope = -tilt * player.face * 0.38
  const start = player.left
  const carrier =
    player.grounded &&
    state.crates.find((c) => Math.abs(start - c.oldX) < 34 && Math.abs(player.top - c.oldY + 46) < 0.01)
  const carry = carrier ? carrier.left - carrier.oldX : (player.grounded && riding?.shift?.(start)) || 0
  let target = clamp(start + player.horizontal + carry, 16, width - 16)
  function wall(left, right, top, bottom) {
    if (riding?.fixed && joins(riding, left, right, top)) return
    if (top >= bottom || player.top <= top || player.top - actorHeight >= bottom) return
    // A lift can bring the body alongside a ledge already inside its outer margin.
    const ease = easing(riding)
    if (start <= left) target = Math.min(target, Math.max(start - ease, left - actorRadius))
    else if (start >= right) target = Math.max(target, Math.min(start + ease, right + actorRadius))
  }
  function walls() {
    for (const floor of level.floors)
      wall(floor.left, floor.left + floor.width, floor.top, floor.top + floor.depth)
    for (const track of tracks)
      if (track.solid && track !== riding)
        wall(track.left, track.left + track.width, track.previous, track.previous + platformDepth)
  }
  walls()
  for (const ramp of level.ramps || []) {
    const { left, top, end } = ramp
    const right = left + ramp.width
    if (ramp.ceiling) {
      // A walker stops where the sloped ceiling gets too low. A jump glides along it instead.
      const feet = riding ? along(riding, target) : player.top
      if (
        player.grounded &&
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
    if (player.grounded && riding?.fixed && meets(riding, surface)) continue
    if (player.top <= Math.min(top, end) + 0.01 || player.top - actorHeight >= base) continue
    if (top < end && start <= left) target = Math.min(target, Math.max(start, left - actorRadius))
    else if (top > end && start >= right) target = Math.max(target, Math.min(start, right + actorRadius))
    else if (target > left && target < right && !(player.grounded && Math.abs(player.top - base) < 0.01)) {
      const height = (position) => top + ((end - top) * clamp(position - left, 0, ramp.width)) / ramp.width
      const outside = start <= left || start >= right || player.top <= height(start) + 0.01
      if (outside && riding?.top !== top && player.top > height(target) + 0.01) target = start
    }
  }
  // Ease a rider out from under a ledge while the lift closes in on it, before the head gets there.
  const supports = rising(level, state, tracks)
  const support =
    ground &&
    supports.find((deck) => covers(deck, start, actorRadius) && Math.abs(player.top - deck.previous) < 0.01)
  if (support) {
    for (const floor of level.floors) {
      const gap = support.top - actorHeight - floor.top - floor.depth
      const right = floor.left + floor.width
      if (support.top <= floor.top || gap >= edgeSlide) continue
      const margin = actorRadius - Math.max(0, gap)
      if (start > floor.left + floor.width / 2) {
        if (right + actorRadius - start <= edgeSlide && support.left + support.width > right + actorRadius)
          target = Math.max(target, right + margin)
      } else if (start - floor.left + actorRadius <= edgeSlide && support.left < floor.left - actorRadius)
        target = Math.min(target, floor.left - margin)
    }
  }
  for (const [index, gate] of level.gates.entries()) {
    const bottom = gate.top - state.gates[index] * gateLength
    wall(gate.left - 16, gate.left + 16, gate.top - gateLength, bottom)
  }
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
  // A crate must not press anyone into the stone.
  walls()
  target = clamp(target, 16, width - 16)
  if (Math.abs(target - start - carry) < Math.abs(player.horizontal) - 0.001)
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
        liftTop(lift.top, state.ticks) + 18,
        liftTop(lift.top, state.ticks - 1) + 18,
      )
    for (const track of tracks)
      if (track.solid)
        underside(track.left, track.width, track.top + platformDepth, track.previous + platformDepth)
    for (const ramp of level.ramps || [])
      if (!ramp.ceiling) underside(ramp.left, ramp.width, Math.max(ramp.top, ramp.end))
    for (const [index, gate] of level.gates.entries())
      if (state.gates[index] < 1) underside(gate.left - 16, 32, gate.top - state.gates[index] * gateLength)
    for (const crate of state.crates) {
      if (Math.abs(target - crate.left) >= 34 || player.top - actorHeight < crate.oldY - 0.01) continue
      if (next - actorHeight < crate.top - crate.rise && crate.top - crate.rise >= ceiling) {
        ceiling = crate.top - crate.rise
        crate.velocity = Math.min(crate.velocity, player.velocity * 0.72)
        crate.horizontal += player.horizontal * 0.35
        crate.spin = (crate.left - target) * 0.0018
        crate.grounded = false
      }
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
      if (
        player.top - actorHeight < rampUnderside(ramp, start, actorRadius) - 0.01 ||
        next - actorHeight >= bottom
      )
        continue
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
  for (const floor of level.floors) {
    // At a join the centre of the foot transfers the weight, not the outer edge.
    if (
      (target < floor.left || target > floor.left + floor.width) &&
      tracks.some(
        (t) =>
          !t.solid &&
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
    // The edge of the foot is enough to stand on a platform, just as on a ledge.
    if (on === null && t.solid && target > t.left - actorRadius && target < t.left + t.width + actorRadius) {
      const standing = player.grounded && Math.abs(player.top - t.previous) < 0.01
      if (standing || (player.top <= t.previous + 0.01 && next >= t.top)) on = t.top
    }
    if (on !== null && (!landed || on <= next)) {
      next = on
      landed = true
    }
  }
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
    tracks.some((track) => track.shift && covers(track, target) && next === along(track, target))
  if (landed && next < player.top && lifted) {
    const undersides = [
      ...level.floors.filter(beneath).map((floor) => floor.top + floor.depth),
      ...ceilings(level)
        .filter(beneath)
        .map((ramp) => rampUnderside(ramp, target, actorRadius)),
    ]
    for (const underside of undersides)
      if (player.top - actorHeight >= underside - 0.01 && next - actorHeight < underside) {
        next = underside + actorHeight
        landed = false
      }
  }
  // Landing where a sloped ceiling leaves no room to stand stops the jump short of it.
  if (landed && !player.grounded)
    for (const ramp of ceilings(level).filter(beneath)) {
      if (
        next - actorHeight >= rampUnderside(ramp, target, actorRadius) - 0.01 ||
        player.top - actorHeight < rampUnderside(ramp, start, actorRadius) - 0.01
      )
        continue
      player.left = target = start
      player.horizontal = 0
      const fall = player.top + Math.max(0, player.velocity)
      if (fall < next) {
        next = fall
        landed = false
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
  player.sliding = !!icy && !direction && landed
  if (ground && landed && !player.sliding) player.distance += Math.abs(target - start - carry)
  // Contact stays on the surface plane. Depth follows the feet as they wade in and out.
  player.pool = landed
    ? level.pools.findIndex(
        (pool) =>
          Math.abs(next - pool.top) < 2 && target > pool.left + 3 && target < pool.left + pool.width - 3,
      )
    : -1
  const pool = level.pools[player.pool]
  const depth =
    pool?.role === role ? Math.min(poolDepth, target - pool.left, pool.left + pool.width - target) : 0
  player.depth = approach(player.depth, depth, landed ? 2.7 : 5)
}

// White gems are compulsory wherever they are placed.
export const missingCrystal = (level, state) =>
  level.gems.some((gem, index) => gem.role === 2 && !(state.found & (1 << index)))

// Authoritative simulation for the server and same-keyboard mode.
export function advance(level, state, inputs) {
  if (state.rank || state.dead !== -1) return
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
  switches(level, state)
  const tracks = moveMachines(level, state, gravity)
  moveCrates(level, state, tracks)
  for (const [role, player] of state.players.entries()) {
    motion(level, state, role, inputs[role], tracks)
    if (player.top > height + 45 || (player.pool >= 0 && level.pools[player.pool].role !== role)) {
      state.dead = role
      return
    }
    for (const [index, gem] of level.gems.entries()) {
      if (gem.role !== role && gem.role !== 2) continue
      if (Math.abs(player.left - gem.left) < 26 && Math.abs(player.top - 23 - gem.top) < 33)
        state.found |= 1 << index
    }
    player.ready = !level.practice && near(player, level.exits[role], 30) && player.grounded
    player.door = approach(player.door, player.ready ? 1 : 0, 1 / 19)
  }
  if (state.players.every((player) => player.ready) && !missingCrystal(level, state)) {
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
  )
}
