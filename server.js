import { editorStore } from './editor-server.js'
import { createServer } from 'node:http'
import { randomBytes, createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { WebSocketServer, WebSocket } from 'ws'
import { levels, course } from './public/levels.js'
import { designs } from './public/designs.js'
import { cleanScores, combine, unlocked, finished, renew } from './public/tree.js'
import { advance, begin, stepMs, elapsed } from './public/physics.js'

const token = () => randomBytes(24).toString('base64url')
const mime = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}
const root = fileURLToPath(new URL('public/', import.meta.url))
// A page left open since before a level was redrawn still holds its old results.
// Pages that do not say how many drawn levels they know are from the time of the first seven.
function currentScores({ scores, drawn }) {
  const seen = Number.isInteger(drawn) && drawn >= 0 ? drawn : 7
  return renew(cleanScores(scores), seen, designs.length)
}
// Pages that follow an invitation or come back without a count are from the time of the first ten.
const pageKnows = ({ drawn }) => (Number.isInteger(drawn) ? drawn : 10)
function assets() {
  const files = new Map()
  const add = (path, body) => {
    const type = mime[extname(path)]
    files.set(path, {
      type,
      body,
      // Weak, because the compressed and plain bodies share it.
      tag: 'W/"' + createHash('sha256').update(body).digest('base64url').slice(0, 22) + '"',
      packed: /^text|svg/.test(type) ? gzipSync(body, { level: 9 }) : null,
    })
  }
  for (const item of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!item.isFile() || !mime[extname(item.name)]) continue
    const path = join(item.parentPath, item.name)
    add('/' + relative(root, path), readFileSync(path))
  }
  // The page asks for this version of its files. These addresses never change their content, so a browser that comes
  // back only has to ask for the page. What a module or a style names next to itself is found under the same address.
  const stamp = createHash('sha256')
  for (const { tag } of files.values()) stamp.update(tag)
  const version = '/v-' + stamp.digest('base64url').slice(0, 12)
  // The page names every module in advance. Without that the browser finds them step by step, one import at a time.
  const modules = new Set(['/app.js'])
  for (const path of modules) {
    const code = files.get(path).body.toString()
    for (const [, name] of code.matchAll(/\b(?:from|import) '(\.[^']+)'/g))
      modules.add(new URL(name, 'http://page' + path).pathname)
  }
  const links = [...modules].map((path) => `<link rel="modulepreload" href="${path}" />\n    `)
  let page = files.get('/index.html').body.toString()
  page = page.replace('<script type="module"', links.join('') + '$&')
  page = page.replaceAll(/(?:href|src)="(?=\/[^"]+\.(?:js|css)")/g, '$&' + version)
  add('/index.html', Buffer.from(page))
  return { files, version }
}
const send = (socket, data) => {
  if (socket?.readyState === WebSocket.OPEN && socket.bufferedAmount < 1048576)
    socket.send(JSON.stringify(data))
}
// Over a slow line old frames must not pile up. The next one replaces them.
const crowded = 4096
// Pages that repeat their keys have lost the line once they stop doing so.
const keysExpire = 1000

export function createGame({
  origin = process.env.ORIGIN,
  grace = 90000,
  inviteGrace = 600000,
  directory,
  bootstrap,
} = {}) {
  const editor = directory || bootstrap ? editorStore({ origin, directory, bootstrap }) : null
  const { files, version } = assets()
  const http = createServer((req, res) => {
    const path = req.url.split('?')[0]
    res.setHeader('X-Robots-Tag', 'noindex, nofollow')
    res.setHeader('Cache-Control', 'no-cache')
    if (path === '/admin' || path.startsWith('/admin/')) {
      if (!editor) return res.writeHead(404).end()
      return editor.serve(req, res, path)
    }
    if (path === '/campaign.json') {
      const content = JSON.stringify(editor ? [...editor.live.values()] : [])
      const stamp = createHash('sha256').update(content).digest('hex').slice(0, 16)
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Editor-Enabled': editor ? '1' : '0',
        'X-Game-Version': (process.env.REVISION || 'local') + '-' + stamp,
      })
      return res.end(req.method === 'HEAD' ? '' : content)
    }
    if (path === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      return res.end(JSON.stringify({ status: 'ok', revision: process.env.REVISION || 'local' }))
    }
    // A page of an older version that still asks for something gets what there is now, but may not keep it.
    const name = path.replace(/^\/v-[\w-]{12}(?=\/)/, '')
    const file = files.get(name === '/' ? '/index.html' : name)
    if (!file || !['GET', 'HEAD'].includes(req.method)) return res.writeHead(404).end()
    if (path === version + name) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    res.setHeader('ETag', file.tag)
    if (file.packed) res.setHeader('Vary', 'Accept-Encoding')
    if (req.headers['if-none-match']?.split(/,\s*/).includes(file.tag)) return res.writeHead(304).end()
    const packed = file.packed && /\bgzip\b/.test(req.headers['accept-encoding'])
    if (packed) res.setHeader('Content-Encoding', 'gzip')
    const body = packed ? file.packed : file.body
    res.writeHead(200, { 'Content-Type': file.type, 'Content-Length': body.length })
    res.end(req.method === 'HEAD' ? '' : body)
  })
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false })
  const rooms = new Set(),
    invites = new Map(),
    seats = new Map(),
    queue = new Set()
  http.on('upgrade', (req, socket, head) => {
    if (
      req.url !== '/play' ||
      req.headers.origin !== (origin || 'http://' + req.headers.host) ||
      sockets.clients.size >= 600
    )
      return socket.destroy()
    sockets.handleUpgrade(req, socket, head, (client) => sockets.emit('connection', client))
  })
  function tell(room, data) {
    for (const seat of room.players) send(seat?.client, data)
  }
  function tellFrame({ game, players }) {
    const acks = players.map((seat) => seat.number)
    const heard = players.map((seat) => seat.heard)
    const message = JSON.stringify({ type: 'frame', game, acks, heard })
    for (const { client } of players)
      if (client?.readyState === WebSocket.OPEN && client.bufferedAmount < crowded) client.send(message)
  }
  function attach(room, role, client) {
    const seat = room.players[role] ?? { role, room, key: token() }
    room.players[role] = seat
    seat.client = client
    seat.drawn = client.drawn
    seat.ticket ??= client.ticket
    seat.input = seat.number = seat.tap = seat.heard = 0
    seat.steady = false
    client.seat = seat
    seats.set(seat.key, seat)
    send(client, { type: 'seat', key: seat.key, role, host: room.host === role })
  }
  function snapshot(room) {
    const { mode, level, scores, invite, players, paused, until, game } = room
    tell(room, {
      type: 'room',
      // Pages opened before the hints were removed cannot show a level without one.
      layout: room.layout && { hint: '', ...room.layout },
      mode,
      level,
      scores,
      invite,
      paused,
      until,
      wait: Math.max(0, until - Date.now()),
      game,
      missing: players.some((seat) => seat && !seat.client),
      alone: players.includes(null),
    })
  }
  function end(room, reason) {
    rooms.delete(room)
    invites.delete(room.invite)
    for (const seat of room.players)
      if (seat) {
        seats.delete(seat.key)
        if (seat.client) seat.client.seat = null
        send(seat.client, { type: 'ended', reason })
      }
  }
  function start(room, id) {
    if (!Number.isInteger(id) || !unlocked(id, room.scores)) return
    // An older page may lack the parts of a level drawn since. It offers to reload once it is back home.
    if (id <= designs.length && room.players.some((seat) => seat.drawn < id)) return end(room, 'expired')
    // Pin the course for both clients, even if a new revision is published mid-run.
    if (room.mode !== 'game' || room.level !== id) room.layout = editor?.live.get(id) || course(id)
    room.level = id
    room.mode = 'game'
    room.game = begin(room.layout)
    room.paused = false
    room.until = Date.now() + 800
    for (const seat of room.players) seat.input = seat.tap = 0
    snapshot(room)
  }
  function make(client, role, scores, id) {
    const room = {
      mode: 'wait',
      players: [null, null],
      host: role,
      scores,
      level: id,
      invite: token(),
      until: 0,
      active: Date.now(),
      deadline: 0,
    }
    rooms.add(room)
    attach(room, role, client)
    return room
  }
  function pair(room, client) {
    invites.delete(room.invite)
    room.invite = null
    attach(room, 1 - room.host, client)
    // The host may still be in the app they shared the link from. Hold the game for them.
    if (room.deadline) room.deadline = Math.max(room.deadline, Date.now() + grace)
    start(room, room.level)
  }
  function decline(client, reason) {
    send(client, { type: 'ended', reason })
  }
  // A page whose line died before it had the key of its seat asks again with the same ticket.
  const seatOf = ({ type, key, ticket }) =>
    type === 'resume'
      ? seats.get(key)
      : typeof ticket === 'string' && ticket.length > 20
        ? [...seats.values()].find((seat) => seat.ticket === ticket)
        : null
  function receive(client, packet) {
    const { type } = packet
    if (type === 'ping') return send(client, { type: 'pong' })
    const seat = client.seat
    if (type === 'leave') {
      queue.delete(client)
      if (seat) end(seat.room, 'left')
      else decline(client, 'cancel')
      return
    }
    if (!seat) {
      if (queue.has(client)) return
      client.drawn = pageKnows(packet)
      client.ticket = packet.ticket
      const previous = seatOf(packet)
      if (previous || type === 'resume') {
        if (!previous) return decline(client, 'expired')
        const { room, role } = previous
        if (previous.client) {
          previous.client.seat = null
          previous.client.close(4001)
        }
        attach(room, role, client)
        if (!room.players.some((other) => other && !other.client)) {
          room.deadline = 0
          if (room.mode === 'game' && room.game.dead < 0)
            room.until = Date.now() + (room.game.ticks ? 1200 : 800)
        }
        snapshot(room)
      } else if (type === 'join') {
        const room = invites.get(packet.invite)
        if (!room) return decline(client, 'invalid')
        pair(room, client)
      } else if (type === 'create') {
        const scores = currentScores(packet)
        if (
          ![0, 1].includes(packet.role) ||
          !Number.isInteger(packet.level) ||
          !unlocked(packet.level, scores)
        )
          return decline(client, 'locked')
        const room = make(client, packet.role, scores, packet.level)
        invites.set(room.invite, room)
        snapshot(room)
      } else if (type === 'match') {
        client.scores = currentScores(packet)
        client.wish = packet.level
        for (const waiting of queue)
          if (packet.ticket && waiting.ticket === packet.ticket) {
            queue.delete(waiting)
            waiting.terminate()
          }
        const partner = queue.values().next().value
        if (!partner) {
          queue.add(client)
          send(client, { type: 'queued' })
        } else {
          queue.delete(partner)
          const shared = Object.fromEntries(
            Object.entries(partner.scores).filter(([id]) => client.scores[id]),
          )
          // The one who waited chose first. Older pages do not say what they chose, or do not know the level.
          const known = Math.min(partner.drawn, client.drawn)
          const next =
            [partner.wish, client.wish].find(
              (id) => Number.isInteger(id) && id <= known && unlocked(id, shared),
            ) ||
            levels.find((level) => !finished(shared[level.id]) && unlocked(level.id, shared))?.id ||
            1
          pair(make(partner, Math.random() < 0.5 ? 0 : 1, shared, next), client)
        }
      }
      return
    }
    const { room } = seat
    if (room.deadline || room.mode === 'wait' || (room.mode === 'game' && room.game.finishedAt)) return
    // Keys that are only repeated do not keep a forgotten room alive.
    if (type !== 'input' || packet.keys !== seat.input) room.active = Date.now()
    if (type === 'input' && room.mode === 'game' && !room.paused) {
      if (
        !Number.isInteger(packet.keys) ||
        packet.keys < 0 ||
        packet.keys > 7 ||
        !Number.isSafeInteger(packet.number)
      )
        return
      if (packet.keys & 4 && !(seat.input & 4)) seat.tap = 4
      seat.input = packet.keys
      seat.number = packet.number
      // How far the game was when these keys came. The page finds out from it how far ahead it has to run.
      seat.heard = room.game.ticks
      seat.steady = packet.steady === true
      seat.heardAt = Date.now()
    } else if (
      type === 'pause' &&
      room.mode === 'game' &&
      room.game.dead < 0 &&
      typeof packet.value === 'boolean'
    ) {
      room.paused = packet.value
      for (const member of room.players) member.input = member.tap = 0
      room.until = Date.now() + (room.paused ? 0 : 800)
      snapshot(room)
    } else if (type === 'restart' && room.mode === 'game' && Date.now() >= room.until) {
      start(room, room.level)
    } else if (type === 'map' && room.mode !== 'map') {
      room.mode = 'map'
      room.game = null
      room.layout = null
      room.paused = false
      snapshot(room)
    } else if (type === 'level' && ['map', 'won'].includes(room.mode)) {
      start(room, packet.id)
    }
  }

  sockets.on('connection', (client) => {
    client.alive = true
    client.allowance = 100
    client.since = Date.now()
    client.on('error', () => client.terminate())
    client.on('pong', () => {
      client.alive = true
    })
    client.on('message', (data, binary) => {
      if (binary || --client.allowance < 0) return client.close(1008)
      let packet
      try {
        packet = JSON.parse(data)
      } catch {
        return client.close(1007)
      }
      if (typeof packet?.type === 'string') receive(client, packet)
    })
    client.on('close', () => {
      queue.delete(client)
      const seat = client.seat
      if (!seat) return
      seat.client = null
      // A phone drops the connection as soon as the host leaves the tab to send the link.
      seat.room.deadline = Date.now() + (seat.room.mode === 'wait' ? inviteGrace : grace)
      for (const member of seat.room.players) if (member) member.input = member.tap = 0
      snapshot(seat.room)
    })
  })
  function tick(now) {
    for (const room of rooms) {
      if (room.deadline) {
        if (now > room.deadline) end(room, 'expired')
        continue
      }
      if (now - room.active > 1800000) {
        end(room, 'idle')
        continue
      }
      if (room.mode !== 'game' || room.paused || now < room.until) continue
      const { game, level, players } = room
      if (game.dead >= 0) {
        start(room, level)
        continue
      }
      for (const seat of players)
        if (seat.steady && now - seat.heardAt > keysExpire) seat.input = seat.tap = 0
      advance(
        room.layout,
        game,
        players.map((seat) => seat.input | seat.tap),
      )
      for (const seat of players) seat.tap = 0
      if (game.rank) {
        const record = { ticks: elapsed(game), rank: game.rank }
        room.scores = combine(room.scores, { [level]: record })
        room.mode = 'won'
        snapshot(room)
      } else if (game.dead >= 0) {
        room.until = now + 1150
        snapshot(room)
      } else if (game.ticks % 3 === 0) {
        tellFrame(room)
      }
    }
  }
  let next = performance.now()
  const timer = setInterval(() => {
    const now = performance.now()
    next = Math.max(next, now - 100)
    while (next <= now) {
      tick(Date.now())
      next += stepMs
    }
  }, 8)
  const limit = setInterval(() => {
    for (const client of sockets.clients) {
      client.allowance = 100
      if (!client.seat && !queue.has(client) && Date.now() - client.since > 60000) client.close(1000)
    }
  }, 1000)
  const ping = setInterval(() => {
    for (const client of sockets.clients) {
      if (!client.alive) {
        client.terminate()
        continue
      }
      client.alive = false
      client.ping()
    }
  }, 20000)
  return {
    http,
    close() {
      for (const timerId of [timer, limit, ping]) clearInterval(timerId)
      for (const client of sockets.clients) client.terminate()
      sockets.close()
      http.close()
      editor?.close()
    },
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3100)
  createGame({ directory: process.env.EDITOR_DATA }).http.listen(port, process.env.HOST || '127.0.0.1', () =>
    console.log('Listening on', port),
  )
}
