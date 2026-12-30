import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import WebSocket from 'ws'
import { createGame } from '../server.js'
import { levels } from '../public/levels.js'
import { designs } from '../public/designs.js'
import { setTimeout as wait } from 'node:timers/promises'

async function connect(context, options = { grace: 2000 }) {
  const app = createGame(options)
  context.after(() => app.close())
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const address = '127.0.0.1:' + app.http.address().port
  return async (packet) => {
    const socket = new WebSocket('ws://' + address + '/play', { origin: 'http://' + address })
    const received = []
    socket.on('message', (message) => received.push(JSON.parse(message)))
    await once(socket, 'open')
    const send = (data) => socket.send(JSON.stringify(data))
    send(packet)
    return {
      send,
      socket,
      received,
      async get(type, predicate = () => true) {
        const end = Date.now() + 4200
        while (Date.now() < end) {
          const index = received.findIndex((msg) => msg.type === type && predicate(msg))
          if (index >= 0) return received.splice(index, 1)[0]
          await wait(10)
        }
        throw Error('Missing ' + type)
      },
    }
  }
}

test('invite roles, queue isolation, closed seats, reconnect, synced pause, locked map', async (context) => {
  const player = await connect(context)
  const host = await player({ type: 'create', role: 1, level: 1 })
  const seat = await host.get('seat')
  assert.equal(seat.role, 1)
  const { invite } = await host.get('room')
  const queued = await player({ type: 'match' })
  await queued.get('queued')
  const guest = await player({ type: 'join', invite })
  assert.equal((await guest.get('seat')).role, 0)
  assert.equal((await host.get('room')).mode, 'game')
  assert.equal((await guest.get('room')).mode, 'game')
  const third = await player({ type: 'join', invite })
  assert.equal((await third.get('ended')).reason, 'invalid')
  host.socket.terminate()
  assert.ok((await guest.get('room')).missing)
  const back = await player({ type: 'resume', key: seat.key })
  assert.equal((await back.get('seat')).role, 1)
  assert.equal((await back.get('room')).missing, false)
  await guest.get('room')
  guest.send({ type: 'pause', value: true })
  assert.ok((await back.get('room')).paused)
  back.send({ type: 'pause', value: false })
  assert.equal((await back.get('room')).paused, false)
  back.send({ type: 'input', keys: 2, number: 1 })
  const frame = await guest.get('frame')
  assert.equal(frame.acks[1], 1)
  assert.ok(frame.game.players[1].left > levels[0].spawns[1].left)
  back.send({ type: 'map' })
  assert.equal((await back.get('room')).mode, 'map')
  back.send({ type: 'level', id: 32 })
  back.send({ type: 'level', id: 33 })
  back.send({ type: 'level', id: 1 })
  assert.equal((await back.get('room')).level, 1)
  guest.send({ type: 'leave' })
  assert.equal((await back.get('ended')).reason, 'left')
  const last = await player({ type: 'match' })
  assert.notEqual((await last.get('seat')).role, (await queued.get('seat')).role)
})
test('cancellation invalidates links and filters locked levels', async (context) => {
  const player = await connect(context)
  // A page from before the practice rooms were removed can still ask for number 33 and up.
  for (const level of [32, 33, 35]) {
    const invalid = await player({ type: 'create', role: 0, level })
    assert.equal((await invalid.get('ended')).reason, 'locked')
  }
  const guest = await player({ type: 'create', role: 0, level: 1 })
  const { invite } = await guest.get('room')
  guest.send({ type: 'leave' })
  await guest.get('ended')
  const late = await player({ type: 'join', invite })
  assert.equal((await late.get('ended')).reason, 'invalid')
})
test('an invite stays open while its host is away and the game waits for them', async (context) => {
  const player = await connect(context, { grace: 300, inviteGrace: 5000 })
  const host = await player({ type: 'create', role: 0, level: 1 })
  const { key } = await host.get('seat')
  const { invite } = await host.get('room')
  host.socket.terminate()
  // Outlive the shorter grace of a running game before the friend opens the link.
  await wait(600)
  const guest = await player({ type: 'join', invite })
  assert.equal((await guest.get('seat')).role, 1)
  const waiting = await guest.get('room')
  assert.equal(waiting.mode, 'game')
  assert.ok(waiting.missing)
  await wait(600)
  const back = await player({ type: 'resume', key })
  assert.equal((await back.get('seat')).role, 0)
  assert.equal((await back.get('room')).missing, false)
  assert.equal((await guest.get('room')).missing, false)
  const frame = await guest.get('frame')
  assert.ok(frame.game.ticks > 0)
  const late = await player({ type: 'join', invite })
  assert.equal((await late.get('ended')).reason, 'invalid')
})

test('old results of redrawn levels stay out of a room, whatever the page claims to know', async (context) => {
  const player = await connect(context)
  const scores = Object.fromEntries(
    levels.slice(0, designs.length + 1).map(({ id }) => [id, { ticks: 1000 + id, rank: 'A' }]),
  )
  const none = { ticks: 0, rank: '' }
  // Pages from before the eighth level was redrawn do not say what they know.
  for (const [drawn, kept] of [
    [undefined, 7],
    [-1e9, 7],
    ['8', 7],
    [8, 8],
    [1e9, designs.length],
  ]) {
    const host = await player({ type: 'create', role: 0, level: 8, scores, drawn })
    const room = await host.get('room')
    for (let id = 1; id <= designs.length + 1; id++)
      assert.deepEqual(
        room.scores[id],
        id <= kept || id > designs.length ? scores[id] : none,
        drawn + ' ' + id,
      )
    host.socket.close()
  }
  const [first, second] = [
    await player({ type: 'match', scores }),
    await player({ type: 'match', scores, drawn: designs.length }),
  ]
  assert.deepEqual((await first.get('room')).scores[9], none)
  assert.deepEqual((await second.get('room')).scores[1], scores[1])
})

test('strangers play the level they chose, as far as both have come', async (context) => {
  const player = await connect(context)
  const record = { ticks: 1000, rank: 'A' }
  const far = { 1: record, 2: record, 3: record }
  const queue = async (level, scores) => {
    const waiting = await player({ type: 'match', level, scores, drawn: designs.length })
    await waiting.get('queued')
    return waiting
  }
  const meet = async (level, scores) =>
    (await (await player({ type: 'match', level, scores, drawn: designs.length })).get('room')).level
  // The one who has waited chooses.
  const first = await queue(2, far)
  assert.equal(await meet(1, far), 2)
  assert.equal((await first.get('room')).level, 2)
  // A level that is still closed for one of them gives way to the other's choice.
  await queue(3, far)
  assert.equal(await meet(1, {}), 1)
  // So does one that is missing from the page of either.
  const further = { ...far, 4: record }
  await queue(11, further)
  const old = await player({ type: 'match', scores: further, drawn: 10 })
  assert.equal((await old.get('room')).level, 5)
  // Older pages and nonsense lead to the first level that both have not finished.
  for (const level of [undefined, null, '3', 1.5, 33, -1]) {
    await queue(level, far)
    assert.equal(await meet(level, far), 4)
  }
})

test('a page from before a level was drawn is sent home instead of into that level', async (context) => {
  const player = await connect(context)
  const last = designs.length
  const scores = Object.fromEntries(levels.map(({ id }) => [id, { ticks: 1000 + id, rank: 'A' }]))
  const enter = async (level, drawn, guestDrawn) => {
    const host = await player({ type: 'create', role: 0, level, scores, drawn })
    const { invite } = await host.get('room')
    return [host, await player({ type: 'join', invite, drawn: guestDrawn })]
  }
  // Pages of the last release before the count was sent know ten drawn levels.
  for (const pages of [
    [10, last],
    [last, 10],
    [last, undefined],
  ])
    for (const member of await enter(last, ...pages))
      assert.equal((await member.get('ended')).reason, 'expired')
  for (const [level, ...pages] of [
    [10, 10, undefined],
    [last, last, last],
  ])
    for (const member of await enter(level, ...pages)) {
      const { layout } = await member.get('room', ({ mode }) => mode === 'game')
      assert.equal(layout.id, level)
      // Pages of that time expect a text here, an empty one keeps them running.
      assert.equal(layout.hint, '')
    }
})

test('the server answers a ping, says when keys came, and lets go of keys that are no longer repeated', async (context) => {
  const player = await connect(context)
  const host = await player({ type: 'create', role: 0, level: 1 })
  host.send({ type: 'ping' })
  await host.get('pong')
  const { invite } = await host.get('room')
  const guest = await player({ type: 'join', invite })
  const { wait: held } = await guest.get('room')
  assert.ok(held > 500 && held <= 800)
  const { game } = await guest.get('frame')
  guest.send({ type: 'input', keys: 2, number: 1, steady: true })
  const frame = await guest.get('frame', ({ acks }) => acks[1] === 1)
  assert.ok(frame.heard[1] >= game.ticks && frame.heard[1] <= frame.game.ticks)
  // A page of the previous release sends its keys only when they change.
  host.send({ type: 'input', keys: 2, number: 1 })
  await wait(1300)
  guest.received.length = 0
  const later = await guest.get('frame')
  assert.deepEqual([later.game.players[0].keys, later.game.players[1].keys], [2, 0])
})

test('a page whose line died asks again with its ticket and is neither matched with itself nor turned away', async (context) => {
  const player = await connect(context)
  const [ticket, another] = ['first', 'second'].map((name) => name.padEnd(30, '-'))
  const lost = await player({ type: 'match', ticket })
  await lost.get('queued')
  const again = await player({ type: 'match', ticket })
  await again.get('queued')
  assert.equal(again.received.length, 0)
  const partner = await player({ type: 'match', ticket: another })
  assert.equal((await partner.get('room')).mode, 'game')
  assert.equal((await again.get('room')).mode, 'game')
  const host = await player({ type: 'create', role: 0, level: 1 })
  const { invite } = await host.get('room')
  const guest = await player({ type: 'join', invite, ticket: 'guest'.padEnd(30, '-') })
  await guest.get('room')
  const back = await player({ type: 'join', invite, ticket: 'guest'.padEnd(30, '-') })
  assert.equal((await back.get('seat')).role, 1)
  assert.equal((await back.get('room')).missing, false)
})
