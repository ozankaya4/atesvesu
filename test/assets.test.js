import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createGame } from '../server.js'

test('files are compressed once and revalidated without a second download', async (context) => {
  const app = createGame()
  context.after(() => app.close())
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const request = (path, headers = {}, method = 'GET') =>
    fetch('http://127.0.0.1:' + app.http.address().port + path, { method, headers })
  for (const path of ['/', '/app.js', '/style.css', '/art/logo.svg', '/art/orbit.webp']) {
    const source = readFileSync(new URL('../public' + (path === '/' ? '/index.html' : path), import.meta.url))
    const picture = path.endsWith('.webp')
    const first = await request(path, { 'Accept-Encoding': 'gzip' })
    assert.equal(first.headers.get('content-encoding'), picture ? null : 'gzip')
    if (!picture) assert.ok(Number(first.headers.get('content-length')) < source.length * 0.6)
    assert.ok(Buffer.from(await first.arrayBuffer()).equals(source))
    const plain = await request(path, { 'Accept-Encoding': 'identity' })
    assert.equal(plain.headers.get('content-encoding'), null)
    assert.ok(Buffer.from(await plain.arrayBuffer()).equals(source))
    const tag = first.headers.get('etag')
    const again = await request(path, { 'If-None-Match': tag })
    assert.equal(again.status, 304)
    assert.equal((await again.arrayBuffer()).byteLength, 0)
    assert.equal((await request(path, { 'If-None-Match': '"older"' })).status, 200)
    assert.equal((await request(path, {}, 'HEAD')).headers.get('etag'), tag)
  }
})
