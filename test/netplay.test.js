import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Netplay } from '../public/netplay.js'
import { begin, advance, stepMs } from '../public/physics.js'

const spot = (left) => ({ left, top: 600 })
const level = {
  id: 99,
  name: '',
  par: 100,
  kind: '',
  floors: [{ left: 0, top: 600, width: 1200, depth: 40 }],
  ramps: [],
  pools: [],
  pads: [],
  gates: [],
  lifts: [],
  platforms: [],
  crates: [],
  spawns: [100, 160].map((left) => ({ ...spot(left), face: 1 })),
  exits: [spot(1100), spot(1150)],
  gems: [],
}
// A server, a line with these delays in milliseconds and the page of the first player, all on one clock.
function play({
  way,
  jitter = () => 0,
  stall = [0, 0],
  hiccup = 0,
  seconds = 6,
  keysOf = () => [2, 0],
  level: hall = level,
}) {
  const net = new Netplay()
  const server = { state: begin(hall), keys: 0, number: 0, heard: 0 }
  const [toServer, toPage] = [[], []]
  const arrival = (queue, now) => {
    const held = now >= stall[0] && now < stall[1] ? stall[1] - now : 0
    return Math.max(queue.at(-1)?.at ?? 0, now + held + way + jitter(now))
  }
  let start = 800
  net.begin(hall, 0, structuredClone(server.state), { wait: start, paused: false, now: way })
  const drawn = []
  // By how many ticks the keys came too late for the tick in which this page used them.
  const late = []
  let [number, keys, ticks, nextFrame, repeated] = [0, 0, 0, 20, 0]
  for (let now = way; now < seconds * 1000; now++) {
    while (toServer[0]?.at <= now) {
      const packet = toServer.shift()
      Object.assign(server, { keys: packet.keys, number: packet.number, heard: server.state.ticks })
      late.push(server.state.ticks + 1 - packet.tick)
    }
    // The server stands still for a while and does not make up for it.
    if (now === 3000) start += hiccup
    while (now >= start + ticks * stepMs) {
      ticks++
      advance(hall, server.state, [server.keys, keysOf(ticks)[1]])
      if (ticks % 3) continue
      const { number: ack, heard } = server
      toPage.push({ at: arrival(toPage, now), game: structuredClone(server.state), ack, heard })
    }
    while (toPage[0]?.at <= now) {
      const { game, ack, heard } = toPage.shift()
      net.receive(game, ack, heard, now)
    }
    const wanted = keysOf((now - start) / stepMs)[0]
    if (wanted !== keys || now - repeated >= 200) {
      keys = wanted
      repeated = now
      net.press(++number, keys, now)
      toServer.push({ at: arrival(toServer, now), keys, number, tick: net.sent.at(-1).tick })
    }
    if (now < nextFrame) continue
    net.advance(nextFrame)
    const [own, partner] = net.pose(nextFrame).players
    drawn.push({ now, own, partner })
    nextFrame += 1000 / 60
  }
  return { drawn, late }
}
const steps = (drawn, who, from) =>
  drawn.slice(1).flatMap((frame, index) => {
    return frame.now < from ? [] : [frame[who].left - drawn[index][who].left]
  })
// Uneven, but the same in every run.
const uneven = (most) => (now) => ((Math.floor(now / 50) * 7919) % 97) * (most / 97)

test('over a slow and uneven line nobody who walks on ever stops or moves back', () => {
  for (const way of [20, 60, 110]) {
    const { drawn } = play({ way, jitter: uneven(way * 0.7), keysOf: () => [2, 2] })
    for (const who of ['own', 'partner']) {
      const moves = steps(drawn, who, 3000)
      const top = 2.26
      assert.ok(Math.min(...moves) > top * 0.6, `${way} ${who} ${Math.min(...moves)}`)
      // Now and then the page has to catch up by a single tick.
      assert.ok(Math.max(...moves) < top * 2.1, `${way} ${who} ${Math.max(...moves)}`)
      assert.ok(moves.filter((move) => move > top * 1.5).length <= 2, way + ' ' + who)
    }
  }
})
test('the own character answers a key at once, however slow the line is', () => {
  for (const way of [20, 60, 110]) {
    const { drawn } = play({ way, jitter: uneven(30), keysOf: (tick) => [tick > 180 ? 2 : 0, 0] })
    const pressed = 800 + 180 * stepMs
    const moved = drawn.find(({ own }) => own.left > 100.05)
    assert.ok(moved.now - pressed < 2.5 * stepMs, way + ': ' + (moved.now - pressed))
  }
})
test('the page runs just far enough ahead that keys reach the server in the tick they were meant for', () => {
  for (const way of [20, 60, 110]) {
    const { late } = play({ way })
    const settled = late.slice(-10)
    assert.ok(Math.max(...settled.map(Math.abs)) <= 2, `${way}: ${settled}`)
  }
})
test('after a line that stood still the own character is eased back instead of leaping', () => {
  const { drawn } = play({ way: 50, stall: [3000, 3350], keysOf: () => [2, 0] })
  const moves = steps(drawn, 'own', 2500)
  assert.ok(
    Math.min(...moves) > -0.01 && Math.max(...moves) < 12,
    `${Math.min(...moves)} ${Math.max(...moves)}`,
  )
})
test('after the server or the line has fallen back for good, the game runs smoothly again within three seconds', () => {
  for (const hiccup of [400, 800]) {
    const { drawn } = play({
      way: 50,
      hiccup,
      seconds: 8,
      keysOf: (tick) => (tick % 120 < 60 ? [2, 2] : [1, 1]),
    })
    for (const who of ['own', 'partner']) {
      const longest = Math.max(...steps(drawn, who, 6000).map(Math.abs))
      assert.ok(longest < 5, hiccup + ' ' + who + ' ' + longest)
    }
  }
})
test('a tap shorter than a frame still jumps on this page', () => {
  const net = new Netplay()
  net.begin(level, 0, begin(level), { wait: 0, paused: false, now: 0 })
  for (let now = 0; now < 200; now += 16) net.advance(now)
  net.press(1, 4, 205)
  net.press(2, 0, 209)
  net.advance(240)
  assert.ok(net.frame.players[0].top < 600)
})
test('the prediction neither runs without news for long nor decides who has fallen', () => {
  const deadly = { ...level, pools: [{ left: 140, top: 600, width: 120, role: 1 }] }
  const net = new Netplay()
  net.begin(deadly, 0, begin(deadly), { wait: 0, paused: false, now: 0 })
  net.press(1, 2, 0)
  for (let now = 0; now < 5000; now += 16) net.advance(now)
  assert.ok(net.frame.ticks <= 24)
  // The partner walks into the pool. Whether they jump in time is not known here, and the own way goes on.
  const near = begin(deadly)
  near.players[1].left = 130
  near.players[1].keys = 2
  near.players[0].left = 400
  deadly.pools[0].role = 0
  net.begin(deadly, 0, near, { wait: 0, paused: false, now: 0 })
  net.press(1, 2, 0)
  for (let now = 0; now < 400; now += 16) net.advance(now)
  assert.equal(net.frame.dead, -1)
  assert.ok(net.frame.ticks > 20 && net.frame.players[1].left > 140 && net.frame.players[0].left > 405)
})
test('after a visit to a machine the partner is never shown walking backwards', () => {
  const lifts = { ...level, platforms: [{ left: 420, top: 600, width: 80, travel: 0, channel: 0 }] }
  const { drawn } = play({ way: 100, seconds: 7, keysOf: () => [0, 2], level: lifts })
  assert.ok(Math.min(...steps(drawn, 'partner', 2000)) > -0.05)
})
test('a server of the previous release, without the new numbers, is still followed', () => {
  const net = new Netplay()
  const state = begin(level)
  net.begin(level, 0, structuredClone(state), { paused: false, now: 0 })
  net.press(1, 2, 700)
  for (let tick = 1; tick < 120; tick++) {
    advance(level, state, [tick > 5 ? 2 : 0, 0])
    const now = 850 + tick * stepMs
    if (tick % 3 === 0) net.receive(structuredClone(state), tick > 5 ? 1 : 0, undefined, now)
    net.advance(now)
  }
  assert.ok(net.frame.ticks >= state.ticks && net.pose(2850).players[0].left > 200)
})
