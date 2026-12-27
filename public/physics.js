import { width, height } from './levels.js'

export const leftKey = 1,
  rightKey = 2,
  jumpKey = 4
export const speed = 4.95
export const actorHeight = 45
export const actorRadius = 12
export const closeAfter = 37
export const finishDuration = closeAfter + 17
export const gateLength = 138
export const leverDuration = 26
export const leverStrike = 19
export const leverCatch = 13
export const poolDepth = 14
const gravity = 0.315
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
    touching: 0,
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
      shove: 0,
      landing: 0,
      door: 0,
      grounded: true,
      walk: 0,
      ready: false,
      held: false,
      grace: 6,
      buffer: 0,
    })),
    crates: level.crates.map((crate) => ({ ...crate })),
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

function switches(level, state) {
  let pressed = 0,
    touching = 0
  for (const [index, pad] of level.pads.entries()) {
    const channel = 1 << pad.channel
    const contact = 1 << index
    const player = state.players.find((body) =>
      pad.lever
        ? Math.abs(body.left - pad.left) < 27 && body.top <= pad.top + 2 && body.top >= pad.top - 32
        : near(body, pad, 27),
    )
    if (pad.lever) {
      if (player) {
        touching |= contact
        // Pushing in the same direction twice leaves the handle in place.
        // This lets the second player follow without shutting the passage.
        if (!(state.touching & contact) && state.leverTicks[index] === leverDuration) {
          const push = Math.abs(pad.left - player.left) < 10 ? player.face : Math.sign(pad.left - player.left)
          if (state.levers[index] !== push) {
            state.levers[index] = push
            state.leverTicks[index] = 0
            player.shove = 16
          }
        }
      }
      if (state.leverTicks[index] < leverDuration) {
        const tick = ++state.leverTicks[index]
        if (tick === leverCatch) state.latches ^= channel
        state.switches[index] = state.levers[index] * leverAngle(tick)
      }
    } else {
      const held = player || state.crates.some((crate) => near(crate, pad, 18))
      if (held) pressed |= channel
      state.switches[index] = approach(state.switches[index], held ? 1 : 0, 0.16)
    }
  }
  state.touching = touching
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

function motion(level, state, role, keys) {
  const player = state.players[role]
  const direction = Number(!!(keys & rightKey)) - Number(!!(keys & leftKey))
  const jumping = !!(keys & jumpKey)
  for (const effect of ['bump', 'shove', 'landing']) player[effect] = Math.max(0, player[effect] - 1)
  if (jumping && !player.held) player.buffer = 7
  player.held = jumping
  if (player.grounded) player.grace = 6
  const ground = player.grounded
  if (player.grace > 0 && player.buffer > 0) {
    player.velocity = -8.45
    player.grace = player.buffer = 0
    player.grounded = false
  }
  player.grace = Math.max(0, player.grace - 1)
  player.buffer = Math.max(0, player.buffer - 1)

  const turning = direction * player.horizontal < 0
  let acceleration = ground ? 0.105 + (0.075 * Math.abs(player.horizontal)) / speed : 0.16
  if (!direction) acceleration = ground ? 0.87 : 0.56
  else if (turning) acceleration = ground ? 0.85 : 0.52
  if (ground && direction && !player.horizontal) player.horizontal = direction * 0.28
  player.horizontal = approach(player.horizontal, direction * speed, acceleration)
  if (direction && direction * player.horizontal >= 0) player.face = direction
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
    if (player.top <= crate.top - 46 || player.top > crate.top + 1 || Math.abs(target - crate.left) >= 38)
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
  player.velocity = Math.min(14, player.velocity + gravity)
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
  for (const crate of state.crates) catchOn(crate.left - 22, 44, crate.top - 46)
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
    if (!player.grounded && player.velocity > 3) player.landing = 7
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
  motion(level, state, role, keys)
}
