import { predict, stepMs, jumpKey } from './physics.js'
import { ballRadius, basketTop, deckAt, gateLeft } from './machines.js'

// The online game as one player sees it. The server decides everything. This page runs ahead of it by the time
// its keys need to get there, so that the own character answers at once, and shows the partner a little late,
// so that a snapshot that comes late does not make them stop and leap.
const furthest = 24
const remembered = 40
const longestSlip = 120
const slipFades = 80
const interpolated = ['top', 'left', 'distance', 'depth', 'horizontal', 'strain', 'slope', 'load']
const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
const sorted = (values) => values.toSorted((before, after) => before - after)
const between = (before, after, portion) => before + (after - before) * portion

function nearBody(state, actor) {
  const close = (body, reach) =>
    Math.abs(actor.left - body.left) < reach + 60 && Math.abs(actor.top - body.top) < 150
  return (
    state.crates.some((crate) => crate !== actor && close(crate, 30)) ||
    (state.balls || []).some(
      (ball) => ball !== actor && Math.abs(actor.top - ball.top) < 60 && close(ball, ballRadius),
    )
  )
}
function nearMachine(level, state, actor) {
  const close = (middle, width, top) =>
    Math.abs(actor.left - middle) < width / 2 + 60 && Math.abs(actor.top - top) < 150
  return (
    (level.platforms || []).some((deck, index) => {
      const { left, top } = deckAt(deck, state.platforms[index].offset)
      return close(left + deck.width / 2, deck.width, top)
    }) ||
    level.gates.some(
      (gate, index) => gate.slides && close(gateLeft(gate, state.gates[index]), 32, gate.top),
    ) ||
    (level.swings || []).some(({ center, top, width, drop }, index) => {
      const { angle } = state.swings[index]
      return close(center + drop * Math.sin(angle), width, top + drop * Math.cos(angle))
    }) ||
    (level.pulleys || []).some((pulley, index) =>
      pulley.centers.some((middle, side) =>
        close(middle, pulley.width, basketTop(pulley, side, state.pulleys[index].travel)),
      ),
    ) ||
    (level.seesaws || []).some(({ center, width, top }) => close(center, width, top))
  )
}

export class Netplay {
  // How far ahead of the earliest snapshots this page runs, in milliseconds. It outlives the levels.
  lead = 60
  leads = []
  delay = 100

  // `wait` is how long the server still holds the game, unknown from a server of the previous release.
  begin(level, role, game, { wait, paused, now }) {
    this.level = level
    this.role = role
    this.game = game
    this.frame = structuredClone(game)
    this.running = game.dead < 0 && !paused
    this.first = game.ticks
    this.shots = [game]
    this.offsets = []
    // When a snapshot of tick 0 would have arrived at the earliest.
    this.base = wait === undefined ? null : now + wait - game.ticks * stepMs
    this.playhead = game.ticks
    this.clock = null
    this.stepped = now
    this.drawnAt = now
    this.sent = []
    this.settled = 0
    this.coupled = 0
    this.beside = game.gates.map(() => 0)
    this.fresh = false
    this.still()
  }
  still() {
    this.slips = [this.frame.players, this.frame.crates, this.frame.balls || []].map((bodies) =>
      bodies.map(() => ({ left: 0, top: 0 })),
    )
  }
  tickAt(now) {
    return this.base === null ? this.first : (now - this.base + this.lead) / stepMs
  }
  // The estimate moves a little with every snapshot. The game itself runs on evenly, one tick for each frame of
  // a common screen, and follows only when they are more than a tick apart.
  tickNow(now) {
    const wanted = this.tickAt(now)
    const even = this.clock === null ? wanted : this.clock + (now - this.stepped) / stepMs
    this.stepped = now
    const off = Math.abs(wanted - even)
    if (off > 8 || this.clock === null) this.clock = Math.floor(wanted) + 0.5
    else this.clock = off > 1 ? even + (wanted - even) * 0.05 : even
    return Math.floor(this.clock)
  }
  // Keys count from the next tick on.
  press(number, keys, now) {
    const next = this.frame.ticks + 1
    // While the prediction waits for news, the keys still belong to the time at which they were pressed.
    const tick = this.clock - next > 2 ? Math.floor(this.tickAt(now)) : next
    this.sent.push({ number, keys, tick, pressed: now })
    if (this.sent.length > 64) this.sent.shift()
  }
  // `heard` is the last tick the server had finished when the confirmed keys reached it.
  receive(game, ack, heard, now) {
    this.game = game
    this.fresh = true
    this.shots.push(game)
    if (this.shots.length > remembered) this.shots.shift()
    this.offsets.push(now - game.ticks * stepMs)
    if (this.offsets.length > remembered) this.offsets.shift()
    const order = sorted(this.offsets)
    const [earliest] = order
    const recent = Math.min(...this.offsets.slice(-10))
    if (this.base !== null && this.offsets.length >= 10 && recent - this.base > 60) {
      // Half a second without a single snapshot as early as before: the server or the line has fallen back.
      this.base = recent
      this.offsets = this.offsets.slice(-10)
      this.leads = []
    } else this.base = this.base === null ? earliest : Math.min(earliest, this.base + 2)
    const lateness = order[Math.floor(order.length * 0.95)] - this.base
    const wanted = clamp(3 * stepMs + 8 + lateness, 80, 200)
    this.delay += (wanted - this.delay) * (wanted > this.delay ? 0.3 : 0.03)
    const confirmed = this.sent.find((item) => item.number === ack)
    if (!confirmed) return
    this.settled = confirmed.keys
    this.sent = this.sent.filter((item) => item.number > ack)
    // Keys that came before the start say nothing about the way there.
    if (heard === undefined || heard <= this.first) return
    // Had the page been this far ahead, it would have used the keys in the same tick as the server.
    this.leads.push(this.base + (heard + 1) * stepMs - confirmed.pressed)
    if (this.leads.length > 8) this.leads.shift()
    const typical = clamp(sorted(this.leads)[this.leads.length >> 1], 0, 350)
    this.lead += (typical - this.lead) * (this.leads.length < 4 ? 0.6 : 0.2)
  }
  keysAt(tick, first) {
    const last = this.sent.findLast((item) => item.tick <= tick)
    // A tap that was over before the tick began still makes the server jump.
    const tapped = this.sent.some(
      (item) => item.keys & jumpKey && (item.tick === tick || (first && item.tick < tick)),
    )
    return (last ? last.keys : this.settled) | (tapped ? jumpKey : 0)
  }
  run(state, until) {
    const first = this.game.ticks + 1
    while (state.ticks < until && state.dead < 0 && !state.finishedAt)
      predict(this.level, state, this.role, this.keysAt(state.ticks + 1, state.ticks + 1 === first))
  }
  // Bring the prediction up to now. A new snapshot replaces it, and the keys still on their way run again.
  advance(now) {
    if (!this.running) return
    const limit = this.game.ticks + furthest
    const usual = Math.round((now - this.stepped) / stepMs)
    let goal = Math.min(limit, this.tickNow(now))
    if (this.fresh) {
      this.fresh = false
      const before = this.frame
      const state = structuredClone(this.game)
      // Time never runs backwards for a small change in the estimate.
      if (before.ticks > goal && before.ticks - goal < 12) goal = Math.min(limit, before.ticks)
      // Compare one frame before the goal. After a pause of the line the way made up for is eased as well.
      this.run(state, goal - usual)
      this.frame = state
      this.ease(before, state)
    }
    this.run(this.frame, goal)
  }
  // What a snapshot corrected fades out instead of showing as a leap. Next to a machine both must fit.
  ease(before, after) {
    const groups = [before.players, before.crates, before.balls || []]
    for (const [kind, bodies] of [after.players, after.crates, after.balls || []].entries())
      for (const [index, body] of bodies.entries()) {
        const slip = this.slips[kind][index]
        const old = groups[kind][index]
        if (!slip || !old) continue
        const tied = nearMachine(this.level, after, body) && old.grounded !== false && body.grounded !== false
        if (!tied)
          for (const key of ['left', 'top']) {
            slip[key] += old[key] - body[key]
            if (Math.abs(slip[key]) > longestSlip) slip[key] = 0
          }
      }
  }
  // The two snapshots around the moment at which the partner is shown.
  around(now, passed) {
    const last = this.shots.at(-1)
    if (this.base === null) return [last, last, 1]
    const aim = (now - this.base - this.delay) / stepMs
    const step = passed / stepMs
    const off = aim - this.playhead - step
    this.playhead = Math.abs(off) > 20 ? aim : this.playhead + step * clamp(1 + off * 0.08, 0.8, 1.25)
    this.playhead = clamp(this.playhead, this.shots[0].ticks, last.ticks)
    const next = Math.max(
      1,
      this.shots.findIndex((shot) => shot.ticks >= this.playhead),
    )
    const [before, after] = [this.shots[next - 1], this.shots[next] || last]
    const span = after.ticks - before.ticks
    return [before, after, span ? clamp((this.playhead - before.ticks) / span, 0, 1) : 1]
  }
  pose(now) {
    const passed = clamp(now - this.drawnAt, 0, 100)
    this.drawnAt = now
    const { level, role, frame } = this
    const other = 1 - role
    const [before, after, portion] = this.around(now, passed)
    const [slips, crateSlips, ballSlips] = this.slips
    const fade = Math.exp(-passed / slipFades)
    for (const slip of this.slips.flat()) {
      slip.left *= fade
      slip.top *= fade
    }
    const shifted = (bodies, offsets) =>
      bodies.map((body, index) => ({
        ...body,
        left: body.left + (offsets[index]?.left || 0),
        top: body.top + (offsets[index]?.top || 0),
      }))
    // Render riders and their support at the same predicted instant.
    const partner = frame.players[other]
    const beside = nearMachine(level, frame, partner) || nearBody(frame, partner)
    // Change over gradually, before the feet reach the machine.
    // On the way back to the past they must not seem to walk backwards.
    const change = beside ? passed / 200 : -passed / Math.max(200, 2 * (this.lead + this.delay))
    this.coupled = clamp(this.coupled + change, 0, 1)
    const players = shifted(frame.players, slips)
    const near = players[other]
    if (this.coupled < 0.5) players[other] = { ...after.players[other] }
    for (const key of interpolated) {
      const past = between(before.players[other][key], after.players[other][key], portion)
      players[other][key] = between(past, near[key], this.coupled)
    }
    for (const index of [0, 1])
      players[index].door = between(before.players[index].door, after.players[index].door, portion)
    const own = players[role]
    const switches = after.switches.map((amount, index) => {
      const pad = level.pads[index]
      const local = pad.lever
        ? frame.drivers[index] === role
        : Math.abs(own.left - pad.left) < 54 && Math.abs(own.top - pad.top) < 22
      return local ? frame.switches[index] : between(before.switches[index], amount, portion)
    })
    // A block that touches the players belongs to the same instant as they do.
    const gates = after.gates.map((amount, index) => {
      const gate = level.gates[index]
      const close = Math.abs(gateLeft(gate, frame.gates[index]) - own.left) < 100
      this.beside[index] = clamp(this.beside[index] + ((close ? 1 : -1) * passed) / 200, 0, 1)
      const past = between(before.gates[index], amount, portion)
      return gate.slides ? frame.gates[index] : between(past, frame.gates[index], this.beside[index])
    })
    const crates = shifted(frame.crates, crateSlips)
    const balls = shifted(frame.balls || [], ballSlips)
    return { ...frame, players, crates, balls, switches, gates }
  }
}
