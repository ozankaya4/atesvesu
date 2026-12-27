import { width, height } from './levels.js'

export const leftKey = 1,
  rightKey = 2,
  jumpKey = 4
// Distances are in canvas pixels. Both modes advance at 60 Hz.
export const speed = 1.125
export const jumpSpeed = 1.965
export const actorHeight = 45
export const actorRadius = 12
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
const gravity = 0.0175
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
    crates: level.crates.map((crate) => ({ ...crate, rise: 0 })),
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
      ) || state.crates.some((crate) => near(crate, pad, 18))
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
      state.players.some(
        (body) =>
          Math.abs(body.left - gate.left) < 28 &&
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
        const step = (handleReach(t) - handleReach(t - 1)) / 2 + 0.06
        body.horizontal = direction * Math.min(step, Math.max(0, body.horizontal * direction))
        body.strain = Math.min(1, t / 5) * (0.62 + (0.38 * t) / leverCatch)
        body.shove = leverCatch - t + 1
        body.face = direction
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
        const cap = 0.43 + (1 - raised) * 0.55
        body.horizontal = clamp(body.horizontal, -cap, cap)
      }
    } else {
      const t = state.loads[index] / plateBottom
      body.load = Math.sin(t * Math.PI)
      if (state.loads[index] < plateBottom) body.horizontal = clamp(body.horizontal, -0.53, 0.53)
    }
  }
}

function motion(level, state, role, keys) {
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

  const turning = direction * player.horizontal < 0
  // A standing start reaches the cap in 67 ticks. Keep ground braking short for ledges.
  const pace = Math.abs(player.horizontal) / speed
  let acceleration = ground ? 0.01175 + 0.00875 * pace : 0.0145
  if (!direction) acceleration = ground ? 0.19 : 0.0525
  else if (turning) acceleration = ground ? 0.195 : 0.0525
  if (ground && direction && !player.horizontal) player.horizontal = direction * 0.0675
  player.horizontal = approach(player.horizontal, direction * speed, acceleration)
  if (direction && direction * player.horizontal >= 0) player.face = direction
  resistance(level, state, role, direction)
  const start = player.left
  let target = clamp(start + player.horizontal, 16, width - 16)
  function wall(left, right, top, bottom) {
    if (top >= bottom || player.top <= top || player.top - actorHeight >= bottom) return
    if (start <= left - actorRadius && target > left - actorRadius) target = left - actorRadius
    else if (start >= right + actorRadius && target < right + actorRadius) target = right + actorRadius
  }
  for (const floor of level.floors) {
    wall(floor.left, floor.left + floor.width, floor.top, floor.top + floor.depth)
  }
  for (const [index, gate] of level.gates.entries()) {
    const bottom = gate.top - state.gates[index] * gateLength
    wall(gate.left - 16, gate.left + 16, gate.top - gateLength, bottom)
  }
  for (const crate of state.crates) {
    if (
      player.top <= crate.top - crate.rise - 46 ||
      player.top > crate.top + 1 ||
      Math.abs(target - crate.left) >= 38
    )
      continue
    const side = start < crate.left ? 1 : -1
    if (side === direction && Math.sign(crate.limit - crate.left) === direction && player.grounded) {
      crate.left +=
        direction * Math.min(Math.abs(crate.limit - crate.left), Math.abs(player.horizontal), speed * 0.58)
    }
    target = crate.left - side * 38
  }
  if (Math.abs(target - start) < Math.abs(player.horizontal) - 0.001) player.horizontal = target - start
  player.left = target
  player.walk = Math.sign(player.horizontal)
  player.velocity = Math.min(4, player.velocity + gravity)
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
    for (const [index, gate] of level.gates.entries())
      if (state.gates[index] < 1) underside(gate.left - 16, 32, gate.top - state.gates[index] * gateLength)
    if (next < ceiling + actorHeight) {
      next = ceiling + actorHeight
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
  for (const floor of level.floors) catchOn(floor.left, floor.width, floor.top)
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
  for (const crate of state.crates) {
    const previous = crate.top - crate.rise - 46
    for (const [index, pad] of level.pads.entries()) {
      if (!pad.lever && pad.top === crate.top && pad.left === crate.limit)
        crate.rise = plateRise(crate.left - pad.left, state.switches[index])
    }
    const surface = crate.top - crate.rise - 46
    if (player.grounded && Math.abs(player.top - previous) < 0.01 && Math.abs(target - crate.left) < 34)
      next = surface
    catchOn(crate.left - 22, 44, surface, previous)
  }
  for (const lift of level.lifts) {
    const previous = liftTop(lift.top, state.ticks - 1)
    const top = liftTop(lift.top, state.ticks)
    if (
      player.grounded &&
      Math.abs(player.top - previous) < 0.01 &&
      target >= lift.left &&
      target <= lift.left + lift.width
    ) {
      next = top
    }
    if (player.velocity >= 0) catchOn(lift.left, lift.width, top, previous)
  }
  if (landed) {
    if (!player.grounded && player.velocity > 0.8) player.landing = 7
    player.velocity = 0
  }
  player.grounded = landed
  player.top = next
  if (ground && landed) player.distance += Math.abs(target - start)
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
  for (const [role, player] of state.players.entries()) {
    motion(level, state, role, inputs[role])
    if (player.top > height + 45 || (player.pool >= 0 && level.pools[player.pool].role !== role)) {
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
  if (
    state.players.every((player) => player.ready) &&
    level.gems.every((gem, index) => gem.role !== 2 || state.found & (1 << index))
  ) {
    state.finishedAt = state.ticks
    for (const player of state.players) {
      player.horizontal = player.walk = 0
    }
  }
}

// Reuse local movement for short input prediction while waiting for server snapshots.
export function predict(level, state, role, keys) {
  if (state.finishedAt) return
  state.ticks++
  state.players[role].keys = keys
  switches(level, state)
  motion(level, state, role, keys)
}
