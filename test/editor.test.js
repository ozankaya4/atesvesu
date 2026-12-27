import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { createGame } from '../server.js'
import { encode } from '../editor-server.js'
import { normalize, validate } from '../admin/model.js'
import { levels } from '../public/levels.js'

test('all original levels round trip and are valid for editing', () => {
  for (const level of levels) {
    const copy = normalize(JSON.parse(JSON.stringify(level)), level)
    assert.equal(copy.name, level.name)
    assert.deepEqual(validate(copy), [])
    assert.deepEqual(normalize(copy, level), copy)
  }
  const level = structuredClone(levels[0])
  assert.throws(() => normalize({ ...level, gems: Array(31).fill(level.gems[0]) }, level))
  assert.throws(() => normalize({ ...level, name: '<b>test</b>' }, level))
  assert.ok(validate({ ...level, pads: [] }).length)
})

test('only the owner can open drafts, first login rotates the session, publishing survives restarts', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'av-'))
  const temp = randomUUID(),
    pass = randomUUID()
  let app,
    root,
    cookie = ''
  t.after(() => {
    app?.close()
    rmSync(directory, { recursive: true, force: true })
  })
  async function start(bootstrap) {
    app = createGame({ directory, bootstrap })
    app.http.listen(0, '127.0.0.1')
    await once(app.http, 'listening')
    root = 'http://127.0.0.1:' + app.http.address().port
  }
  await start(await encode(temp))
  async function request(path, body, status = 200, origin = root) {
    const res = await fetch(root + path, {
      method: body ? 'POST' : 'GET',
      headers: { cookie, origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0]
    assert.equal(res.status, status, path)
    return res.headers.get('content-type')?.includes('json') ? res.json() : res.text()
  }
  await request('/admin/slot/1', undefined, 401)
  await request('/admin/studio.js', undefined, 401)
  await request('/admin/login', { username: 'other', password: temp }, 401)
  await request('/admin/login', { username: 'ozan', password: temp }, 403, 'https://example.org')
  assert.equal((await request('/admin/login', { username: 'ozan', password: temp })).first, true)
  const initial = cookie
  await request('/admin/slots', undefined, 401)
  await request('/admin/save', {}, 403)
  await request('/admin/password', { password: temp }, 400)
  await request('/admin/password', { password: pass })
  const valid = cookie
  assert.notEqual(valid, initial)
  cookie = initial
  await request('/admin/slots', undefined, 401)
  cookie = valid
  assert.equal((await request('/admin/slots')).length, 32)
  const level = { ...levels[0], name: 'Özel deneme' }
  const save = { id: 1, level, rev: 0 }
  await request('/admin/save', save, 403, 'https://example.org')
  await request('/admin/save', save)
  await request('/admin/save', save, 409)
  assert.deepEqual(await request('/campaign.json'), [])
  await request('/admin/publish', { ...save, rev: 1, level: { ...level, pads: [] } }, 422)
  const result = await request('/admin/publish', { ...save, rev: 1 })
  assert.equal((await request('/campaign.json'))[0].name, level.name)
  assert.equal(result.history.length, 2)
  app.close()
  await start()
  assert.equal((await request('/admin/slot/1')).draft.name, level.name)
  assert.equal((await request('/campaign.json'))[0].name, level.name)
  await request('/admin/reset', { ...save, rev: 2 })
  assert.deepEqual(await request('/campaign.json'), [])
  await request('/admin/logout', {})
  cookie = valid
  await request('/admin/slot/1', undefined, 401)
  await request('/admin/login', { username: 'ozan', password: temp }, 401)
  await request('/admin/login', { username: 'ozan', password: pass })
})
