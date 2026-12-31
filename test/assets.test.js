import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createGame } from '../server.js'

const preloaded = / *<link rel="modulepreload" href="([^"]+)" \/>\n/g
test('files are compressed once and revalidated without a second download', async (context) => {
  const app = createGame()
  context.after(() => app.close())
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const request = (path, headers = {}, method = 'GET') =>
    fetch('http://127.0.0.1:' + app.http.address().port + path, { method, headers })
  for (const path of ['/app.js', '/style.css', '/art/icons.svg', '/art/rakkas-latin-400-normal.woff2']) {
    const source = readFileSync(new URL('../public' + path, import.meta.url))
    const dense = path.endsWith('.woff2')
    const first = await request(path, { 'Accept-Encoding': 'gzip' })
    assert.equal(first.headers.get('content-encoding'), dense ? null : 'gzip')
    if (!dense) assert.ok(Number(first.headers.get('content-length')) < source.length * 0.6)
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

test('the page names every module it needs, so none has to wait for another', async (context) => {
  const app = createGame()
  context.after(() => app.close())
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const origin = 'http://127.0.0.1:' + app.http.address().port
  const read = async (path) => {
    const answer = await fetch(origin + path)
    assert.equal(answer.status, 200, path)
    return answer.text()
  }
  const page = await read('/')
  const source = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')
  const [, version, start] = page.match(/<script type="module" src="(\/v-[^/]+)(\/app\.js)">/)
  assert.equal(page.replaceAll(preloaded, '').replaceAll(version, ''), source)
  const named = [...page.matchAll(preloaded)].map(([, path]) => path)
  const needed = new Set([version + start])
  for (const path of needed)
    for (const [, name] of (await read(path)).matchAll(/^(?:import|export|\}).*?'(\.{1,2}\/[^']+)'$/gm))
      needed.add(new URL(name, origin + path).pathname)
  assert.ok(needed.size > 20)
  assert.deepEqual(named.toSorted(), [...needed].toSorted())
})

test('the files of one version are kept by the browser, everything else is asked for again', async (context) => {
  const app = createGame()
  context.after(() => app.close())
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const request = (path) => fetch('http://127.0.0.1:' + app.http.address().port + path)
  const keeping = async (path) => (await request(path)).headers.get('cache-control')
  const [, version] = (await (await request('/')).text()).match(/href="(\/v-[^/]+)\/style\.css"/)
  for (const path of ['/app.js', '/style.css', '/art/rakkas-latin-400-normal.woff2']) {
    assert.match(await keeping(version + path), /max-age=31536000, immutable/)
    assert.equal(await keeping(path), 'no-cache')
    // A page that was opened before the last release.
    assert.equal(await keeping('/v-000000000000' + path), 'no-cache')
    assert.equal(await (await request(version + path)).text(), await (await request(path)).text())
  }
  assert.equal(await keeping('/'), 'no-cache')
  for (const path of ['/healthz', '/campaign.json', '/missing.js', '/admin'])
    for (const place of [path, version + path]) assert.equal(await keeping(place), 'no-cache', place)
  assert.equal((await request(version + '/healthz')).status, 404)
})
