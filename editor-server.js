import { DatabaseSync } from 'node:sqlite'
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { readFileSync, existsSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { normalize, validate, blocksPublishing } from './admin/model.js'
import { levels } from './public/levels.js'

const derive = promisify(scrypt)
const token = () => randomBytes(32).toString('base64url')
const digest = (value) => createHash('sha256').update(value).digest('hex')
export async function encode(password, salt = token()) {
  const derived = await derive(password, salt, 64, { N: 65536, r: 8, p: 1, maxmem: 128 * 1024 * 1024 })
  return salt + ':' + derived.toString('hex')
}
const validHash = (value) => /^[\w-]{43}:[a-f0-9]{128}$/.test(value)
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status })
}
async function body(req) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) fail(415, 'JSON gerekli.')
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 65536) fail(413, 'Dosya çok büyük.')
    chunks.push(chunk)
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString())
    if (value && typeof value === 'object') return value
  } catch {}
  fail(400, 'İstek okunamadı.')
}
const assets = new Map(
  [
    'login.html',
    'login.js',
    'theme.css',
    'studio.html',
    'studio.js',
    'model.js',
    'geometry.js',
    'icons.svg',
  ].map((file) => [file, new URL('./admin/' + file, import.meta.url)]),
)
const iconVersion = createHash('sha256')
  .update(readFileSync(assets.get('icons.svg')))
  .digest('hex')
  .slice(0, 16)
export function editorStore({ directory, bootstrap, origin }) {
  const db = new DatabaseSync(directory ? join(directory, 'editor.sqlite') : ':memory:')
  db.exec(`PRAGMA busy_timeout=4000;
 CREATE TABLE IF NOT EXISTS owner (id INTEGER PRIMARY KEY CHECK(id=1), pass TEXT NOT NULL, first INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, until INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS slots (id INTEGER PRIMARY KEY, rev INTEGER NOT NULL, draft TEXT NOT NULL, live TEXT);
 CREATE TABLE IF NOT EXISTS history (id INTEGER PRIMARY KEY, slot INTEGER NOT NULL, stamp INTEGER NOT NULL, label TEXT NOT NULL, design TEXT NOT NULL);`)
  const get = (sql, ...values) => db.prepare(sql).get(...values)
  const run = (sql, ...values) => db.prepare(sql).run(...values)
  const owner = () => get('SELECT * FROM owner WHERE id=1')
  if (!owner()) {
    const path = directory && join(directory, 'bootstrap')
    const hash = bootstrap || (path && existsSync(path) && readFileSync(path, 'utf8').trim())
    if (!validHash(hash)) throw Error('Editor requires a provisioned owner')
    run('INSERT OR IGNORE INTO owner VALUES (1,?,1)', hash)
    if (path && existsSync(path)) unlinkSync(path)
  }
  const published = () =>
    db
      .prepare('SELECT live FROM slots WHERE live IS NOT NULL')
      .all()
      .map((row) => JSON.parse(row.live))
  const live = new Map(published().map((l) => [l.id, l]))
  const https = origin?.startsWith('https://')
  const name = https ? '__Host-av-owner' : 'av-local'
  let hashing = false
  const attempts = new Map()
  const cookie = (res, value, duration) =>
    res.setHeader(
      'Set-Cookie',
      name +
        '=' +
        value +
        '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
        duration +
        (https ? '; Secure' : ''),
    )
  function issue(res, first) {
    const key = token(),
      seconds = first ? 900 : 604800
    run('DELETE FROM sessions WHERE until<=?', Date.now())
    run('INSERT INTO sessions VALUES (?,?)', digest(key), Date.now() + 1000 * seconds)
    cookie(res, key, seconds)
  }
  const rowFor = (id) => get('SELECT * FROM slots WHERE id=?', id)
  const info = (id) => {
    const row = rowFor(id)
    return {
      rev: row?.rev ?? 0,
      draft: row ? JSON.parse(row.draft) : null,
      original: levels[id - 1],
      published: live.get(id) ?? null,
      history: db.prepare('SELECT id,stamp,label FROM history WHERE slot=? ORDER BY id DESC').all(id),
    }
  }
  function record(id, design, label) {
    run('INSERT INTO history(slot,stamp,label,design) VALUES(?,?,?,?)', id, Date.now(), label, design)
    run(
      'DELETE FROM history WHERE slot=? AND id NOT IN (SELECT id FROM history WHERE slot=? ORDER BY id DESC LIMIT 40)',
      id,
      id,
    )
  }
  async function handle(req, res, path) {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Frame-Options', 'DENY')
    const key = digest(
      (req.headers.cookie || '')
        .split(/;\s*/)
        .find((t) => t.startsWith(name + '='))
        ?.slice(name.length + 1) || '',
    )
    const session = () =>
      get(
        'SELECT first FROM owner WHERE EXISTS(SELECT 1 FROM sessions WHERE hash=? AND until>?)',
        key,
        Date.now(),
      )
    const send = (data) => {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(data))
    }
    const auth = session()
    if (req.method === 'GET') {
      const file =
        path === '/admin' || path === '/admin/'
          ? auth?.first === 0
            ? 'studio.html'
            : 'login.html'
          : path.slice(7)
      if (path === '/admin/session') return send({ signed: !!auth, first: !!auth?.first })
      if (!['login.html', 'login.js', 'theme.css'].includes(file) && auth?.first !== 0)
        fail(401, 'Giriş yapmalısın.')
      if (path === '/admin/slots')
        return send(
          levels.map(({ id, name }) => {
            const row = rowFor(id)
            const draft = row ? JSON.parse(row.draft) : null
            return {
              id,
              name: draft?.name ?? live.get(id)?.name ?? name,
              saved: !!draft,
              published: live.has(id),
            }
          }),
        )
      const match = path.match(/^\/admin\/slot\/(\d+)(?:\/(\d+))?$/)
      if (match && levels[Number(match[1]) - 1]) {
        const id = Number(match[1])
        if (!match[2]) return send(info(id))
        const version = get('SELECT design FROM history WHERE id=? AND slot=?', Number(match[2]), id)
        if (version) return send(JSON.parse(version.design))
      }
      if (!assets.has(file)) fail(404, 'Bulunamadı.')
      const type = { css: 'text/css', js: 'text/javascript', html: 'text/html', svg: 'image/svg+xml' }[
        file.split('.').at(-1)
      ]
      if (file === 'icons.svg' && new URL(req.url, 'http://localhost').searchParams.get('v') === iconVersion)
        res.setHeader('Cache-Control', 'private, max-age=31536000, immutable')
      const buffer =
        file === 'studio.html'
          ? readFileSync(assets.get(file), 'utf8').replace('__ICON_VERSION__', iconVersion)
          : readFileSync(assets.get(file))
      res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' })
      return res.end(buffer)
    }
    if (req.method !== 'POST' || req.headers.origin !== (origin || 'http://' + req.headers.host))
      fail(403, 'İstek kabul edilmedi.')
    const data = await body(req)
    if (path === '/admin/logout') {
      run('DELETE FROM sessions WHERE hash=?', key)
      cookie(res, '', 0)
      return send({ ok: true })
    }
    if (path === '/admin/login' || path === '/admin/password') {
      const login = path === '/admin/login'
      if (!login && !session()) fail(401, 'Giriş yapmalısın.')
      // Behind the proxy every connection comes from the same address. nginx overwrites this header.
      const ip = (https && req.headers['x-real-ip']) || req.socket.remoteAddress
      const now = Date.now()
      for (const [addr, a] of attempts) if (now >= a.end) attempts.delete(addr)
      const a = attempts.get(ip) || { count: 0, end: now + 60000 }
      if (hashing || a.count >= 10) fail(429, 'Biraz bekleyip tekrar dene.')
      a.count++
      attempts.set(ip, a)
      const { pass, first } = owner()
      const candidate = login ? data.password : first ? data.password : data.current
      if (typeof candidate !== 'string' || candidate.length > 256) fail(400, 'Şifre geçersiz.')
      hashing = true
      try {
        const actual = await encode(candidate, pass.split(':')[0])
        const same = timingSafeEqual(Buffer.from(actual), Buffer.from(pass))
        if (login) {
          if (!same || data.username !== 'ozan') fail(401, 'Kullanıcı adı veya şifre hatalı.')
          run('DELETE FROM sessions WHERE hash=?', key)
          issue(res, first)
          attempts.delete(ip)
          return send({ first: !!first })
        }
        if (!first && !same) fail(403, 'Mevcut şifre hatalı.')
        if (
          typeof data.password !== 'string' ||
          data.password.trim().length < 12 ||
          data.password.length > 256
        )
          fail(400, 'En az 12 karakter kullan.')
        if (first ? same : data.current === data.password) fail(400, 'Farklı bir şifre seç.')
        const updated = await encode(data.password)
        if (!session()) fail(401, 'Tekrar giriş yapmalısın.')
        db.exec('BEGIN IMMEDIATE')
        try {
          run('UPDATE owner SET pass=?,first=0 WHERE id=1', updated)
          run('DELETE FROM sessions')
          issue(res, false)
          db.exec('COMMIT')
        } catch (error) {
          db.exec('ROLLBACK')
          throw error
        }
        attempts.delete(ip)
        return send({ ok: true })
      } finally {
        hashing = false
      }
    }
    if (session()?.first !== 0) fail(403, 'Yönetici girişi gerekli.')
    const { id, rev } = data
    if (
      !Number.isInteger(id) ||
      !levels[id - 1] ||
      !['/admin/save', '/admin/publish', '/admin/reset', '/admin/checkpoint', '/admin/discard'].includes(path)
    )
      fail(400, 'Geçersiz bölüm.')
    const row = rowFor(id)
    if (rev !== (row?.rev ?? 0))
      fail(409, 'Başka bir sekme bu bölümü değiştirdi. Bölüm listesinden güncel taslağı açabilirsin.')
    if (path === '/admin/discard') {
      // Keep the revision even without a draft. An old tab must never recreate a discarded draft.
      // The existing draft column is NOT NULL and contains JSON, so encode absence as JSON null.
      if (row && row.draft !== 'null') {
        const removed = run("UPDATE slots SET draft='null', rev=rev+1 WHERE id=? AND rev=?", id, rev)
        if (!removed.changes) fail(409, 'Taslak başka bir sekmede değişti.')
      }
      return send(info(id))
    }
    let level
    try {
      level = normalize(data.level, levels[id - 1])
    } catch {
      fail(400, 'Bölüm verilerini kontrol et.')
    }
    if (path === '/admin/publish') {
      const error = validate(level).find(blocksPublishing)
      if (error) fail(422, error.message)
    }
    const draft = JSON.stringify(level)
    let active = row?.live ?? null
    db.exec('BEGIN IMMEDIATE')
    try {
      if (path === '/admin/publish' || path === '/admin/reset') {
        record(id, active || JSON.stringify(levels[id - 1]), 'Önceki yayın')
        active = path === '/admin/reset' ? null : draft
      }
      if (path === '/admin/checkpoint' || path === '/admin/publish')
        record(id, draft, path === '/admin/publish' ? 'Yayımlandı' : 'Kayıt noktası')
      run('INSERT OR REPLACE INTO slots(id,rev,draft,live) VALUES(?,?,?,?)', id, rev + 1, draft, active)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    if (active) live.set(id, JSON.parse(active))
    else live.delete(id)
    send(info(id))
  }
  return {
    live,
    close: () => db.close(),
    serve(req, res, path) {
      handle(req, res, path).catch((error) => {
        if (!res.headersSent)
          res.writeHead(error.status || 500, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ error: error.status ? error.message : 'İşlem tamamlanamadı.' }))
      })
    },
  }
}
