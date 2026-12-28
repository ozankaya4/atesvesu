import { begin, advance, elapsed, leftKey, rightKey, jumpKey, stepMs } from './physics.js'
import { course } from './levels.js'
import { combine, unlocked } from './tree.js'

const letters = { KeyA: leftKey, KeyD: rightKey, KeyW: jumpKey }
const arrows = { ArrowLeft: leftKey, ArrowRight: rightKey, ArrowUp: jumpKey }

export function direction(code, wasd) {
  return (wasd ? letters : arrows)[code] || 0
}

// Use separate held-key and jump-edge states so that a short tap between
// animation frames survives, independently for each player.
export class SharedKeyboard {
  constructor() {
    this.clear()
  }
  clear() {
    this.held = [0, 0]
    this.taps = [0, 0]
  }
  update(codes, fireWasd) {
    const next = [0, 0]
    for (const code of codes) {
      next[0] |= direction(code, fireWasd)
      next[1] |= direction(code, !fireWasd)
    }
    for (const role of [0, 1]) this.taps[role] |= next[role] & ~this.held[role] & jumpKey
    this.held = next
  }
  read() {
    const keys = this.held.map((mask, role) => mask | this.taps[role])
    this.taps.fill(0)
    return keys
  }
}

export function startLocal(id, scores, now) {
  if (!Number.isInteger(id) || (!course(id)?.practice && !unlocked(id, scores))) return null
  return {
    local: true,
    mode: 'game',
    level: id,
    scores,
    game: begin(course(id)),
    paused: false,
    clock: now,
    retryAt: 0,
  }
}

// The local game uses the same fixed step as an online room, independent
// of the monitor refresh rate. No prediction or network transport is needed.
// Someone who has looked away longer gives the time that may be made up for as patience.
export function advanceLocal(room, keyboard, now, patience = 100) {
  if (room.mode !== 'game' || room.paused) return room
  const { level, game } = room
  if (game.dead >= 0) return now >= room.retryAt ? startLocal(level, room.scores, now) : room
  room.clock = Math.max(room.clock, now - patience)
  while (room.clock + stepMs <= now) {
    room.clock += stepMs
    advance(course(level), game, keyboard.read())
    if (game.dead >= 0) {
      room.retryAt = now + 1150
      break
    }
    if (game.rank) {
      room.scores = combine(room.scores, { [level]: { ticks: elapsed(game), rank: game.rank } })
      room.mode = 'won'
      break
    }
  }
  return room
}
