import { width, height } from './levels.js'

export const leftKey = 1,
  rightKey = 2,
  jumpKey = 4
export const speed = 4.65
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
    latches: 0,
    active: 0,
    players: level.spawns.map((start) => ({
      ...start,
      velocity: 0,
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

function switches(level, state) {
  let active = 0
  for (const pad of level.pads) {
    const bit = 1 << pad.channel
    if (state.players.some((player) => near(player, pad, 26))) {
      if (pad.lever) state.latches |= bit
      active |= bit
    }
    if (!pad.lever && state.crates.some((crate) => near(crate, pad, 18))) active |= bit
  }
  state.active = active | state.latches
}

function motion(level, state, player, keys) {
  const direction = Number(!!(keys & rightKey)) - Number(!!(keys & leftKey))
  const jumping = !!(keys & jumpKey)
  if (jumping && !player.held) player.buffer = 7
  player.held = jumping
  if (player.grounded) player.grace = 6
  if (player.grace > 0 && player.buffer > 0) {
    player.velocity = -10.7
    player.grace = player.buffer = 0
    player.grounded = false
  }
  player.grace = Math.max(0, player.grace - 1)
  player.buffer = Math.max(0, player.buffer - 1)
  if (direction) player.face = direction
  player.walk = direction
  let target = clamp(player.left + direction * speed, 16, width - 16)
  for (const gate of level.gates) {
    if (state.active & (1 << gate.channel) || player.top <= gate.top - 145 || player.top > gate.top + 1)
      continue
    if (Math.abs(target - gate.left) < 28) target = gate.left + (player.left < gate.left ? -28 : 28)
  }
  for (const crate of state.crates) {
    if (player.top <= crate.top - 46 || player.top > crate.top + 1 || Math.abs(target - crate.left) >= 38)
      continue
    const side = player.left < crate.left ? 1 : -1
    if (side === direction && Math.sign(crate.limit - crate.left) === direction && player.grounded) {
      crate.left += direction * Math.min(Math.abs(crate.limit - crate.left), speed * 0.58)
    }
    target = crate.left - side * 38
  }
  player.left = target
  player.velocity = Math.min(14, player.velocity + 0.48)
  let next = player.top + player.velocity
  if (next < 52) {
    next = 52
    player.velocity = 0
  }
  let landed = false
  function catchOn(left, span, top, previous = top) {
    if (target < left - 9 || target > left + span + 9 || player.top > previous + 0.01 || next < top) return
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
  if (landed) player.velocity = 0
  player.grounded = landed
  player.top = next
}

// Only the server awards gems, decides loss and records completions.
export function advance(level, state, inputs) {
  if (state.rank || state.dead !== -1) return
  state.ticks++
  switches(level, state)
  for (const [role, player] of state.players.entries()) {
    motion(level, state, player, inputs[role])
    if (
      player.top > height + 45 ||
      level.pools.some(
        (pool) =>
          pool.role !== role &&
          player.grounded &&
          Math.abs(player.top - pool.top) < 2 &&
          player.left > pool.left + 3 &&
          player.left < pool.left + pool.width - 3,
      )
    ) {
      state.dead = role
      return
    }
    for (const [index, gem] of level.gems.entries()) {
      if (gem.role !== role && gem.role !== 2) continue
      if (Math.abs(player.left - gem.left) < 26 && Math.abs(player.top - 23 - gem.top) < 33)
        state.found |= 1 << index
    }
    player.ready = near(player, level.exits[role], 30) && player.grounded
  }
  if (
    state.players.every((player) => player.ready) &&
    level.gems.every((gem, index) => gem.role !== 2 || state.found & (1 << index))
  ) {
    const fast = state.ticks <= level.par * 60
    const full = state.found === (1 << level.gems.length) - 1
    state.rank = fast && full ? 'A' : (level.kind === 'race' ? fast : full) ? 'B' : 'C'
  }
}

// Reuse local movement for short input prediction while waiting for server snapshots.
export function predict(level, state, role, keys) {
  state.ticks++
  motion(level, state, state.players[role], keys)
}
