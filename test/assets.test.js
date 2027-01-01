import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync, readdirSync } from 'node:fs'
import { assets, createGame } from '../server.js'
import { bundle } from '../bundle.js'

test('files are compressed once and revalidated without a second download', async (context) => {
  const app = createGame()
  context.after(() => app.close())
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const request = (path, headers = {}, method = 'GET') =>
    fetch('http://127.0.0.1:' + app.http.address().port + path, { method, headers })
  for (const [path, type, dense] of [
    ['/render.js', 'text/javascript'],
    ['/style.css', 'text/css'],
    ['/art/icons.svg', 'image/svg+xml'],
    ['/art/rakkas-latin-400-normal.woff2', 'font/woff2', true],
    ['/art/stage.webp', 'image/webp', true],
    ['/art/stage-en.webp', 'image/webp', true],
    ['/art/touch-icon.png', 'image/png', true],
    ['/art/card.jpg', 'image/jpeg', true],
  ]) {
    const source = readFileSync(new URL('../public' + path, import.meta.url))
    const first = await request(path, { 'Accept-Encoding': 'gzip' })
    assert.equal(first.headers.get('content-type'), type)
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

test('the page gets all its modules in one file, under the address of this version', async (context) => {
  const app = createGame()
  context.after(() => app.close())
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const read = async (path) => (await fetch('http://127.0.0.1:' + app.http.address().port + path)).text()
  const page = await read('/')
  const [, version, start] = page.match(/<script type="module" src="(\/v-[^/]+)(\/app\.js)">/)
  assert.equal(
    page.replaceAll(version, ''),
    readFileSync(new URL('../public/index.html', import.meta.url), 'utf8'),
  )
  const code = await read(version + start)
  assert.doesNotMatch(code, /^(?:import|export)\b/m)
  for (const name of ['class Netplay', 'function advance(', 'function render('])
    assert.ok(code.includes(name), name)
})

test('another way of joining the same modules gives another address', () => {
  const changed = assets((...parts) => bundle(...parts) + '\n// joined anew')
  assert.notEqual(changed.version, assets().version)
  assert.ok(changed.files.get('/index.html').body.includes(changed.version + '/app.js'))
})

test('the tab and the home screen of a phone find their icons', async (context) => {
  const app = createGame()
  context.after(() => app.close())
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const request = (path) => fetch('http://127.0.0.1:' + app.http.address().port + path)
  const page = await (await request('/')).text()
  const [icon, touch] = ['icon', 'apple-touch-icon'].map(
    (name) => page.match(new RegExp(`<link rel="${name}"[^>]* href="([^"]+)"`))[1],
  )
  // A browser keeps an icon by its address for weeks, long after the picture there has changed.
  const [, version] = page.match(/href="(\/v-[^/]+)\/style\.css"/)
  for (const address of [icon, touch]) assert.ok(address.startsWith(version + '/'), address)
  assert.match(await (await request(icon)).text(), /^<svg /)
  const picture = Buffer.from(await (await request(touch)).arrayBuffer())
  assert.deepEqual(
    [16, 20].map((place) => picture.readUInt32BE(place)),
    [180, 180],
  )
})

test('a messenger finds a card for an invitation', async (context) => {
  const app = createGame()
  context.after(() => app.close())
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const request = (path) => fetch('http://127.0.0.1:' + app.http.address().port + path)
  const page = await (await request('/')).text()
  const told = (name) =>
    page.match(new RegExp(`<meta\\s+(?:property|name)="${name}"\\s+content="([^"]+)"`))?.[1]
  const home = 'https://atesvesu.ozankaya.net/'
  // An address here would be opened instead of the invitation that was sent.
  assert.equal(told('og:url'), undefined)
  assert.equal(told('og:type'), 'website')
  assert.equal(told('og:title'), 'Ateş ve Su')
  assert.equal(told('twitter:card'), 'summary_large_image')
  assert.equal(told('robots'), 'noindex,nofollow')
  // More than this is cut off.
  assert.ok(told('og:description').length <= 110, told('og:description'))
  assert.ok(told('og:image').startsWith(home))
  const card = Buffer.from(await (await request(told('og:image').slice(home.length - 1))).arrayBuffer())
  assert.ok(card.length < 300000, card.length + ' bytes')
  // The size stands in the header of the frame. Every segment before it tells its own length.
  let segment = 2
  while (![0xc0, 0xc2].includes(card[segment + 1])) segment += 2 + card.readUInt16BE(segment + 2)
  const size = [segment + 7, segment + 5].map((place) => card.readUInt16BE(place))
  assert.deepEqual(size, [1200, 630])
  assert.deepEqual(
    ['width', 'height'].map((side) => Number(told('og:image:' + side))),
    size,
  )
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

test('sheets are measured by the height that is really seen', () => {
  // On an iPhone `vh` and `vmin` count the room behind the bars of the browser, and buttons fell below the edge.
  const folder = new URL('../public/', import.meta.url)
  for (const name of readdirSync(folder).filter((name) => name.endsWith('.css'))) {
    const rules = readFileSync(new URL(name, folder), 'utf8').replace(/\/\*[^]*?\*\//g, '')
    assert.doesNotMatch(rules, /[\d.](vh|vmin|vmax)\b/, name)
  }
})

test('no drawing has a mask, which an iPhone may leave closed', () => {
  const folder = new URL('../public/art/', import.meta.url)
  for (const name of readdirSync(folder).filter((name) => name.endsWith('.svg')))
    assert.doesNotMatch(readFileSync(new URL(name, folder), 'utf8'), /<mask|mask=/, name)
})

test('only stitches repeat along a board and a sheet', () => {
  // A graphics card leaves a thin line between opaque pieces that repeat.
  const style = readFileSync(new URL('../public/style.css', import.meta.url), 'utf8')
  const layers = style
    .replace(/\/\*[^]*?\*\//g, '')
    .match(/url\([^)]+\)[^,;{}]* (?:round|space|repeat)\b[^,;{}]*/g)
  assert.deepEqual(layers.map((layer) => layer.match(/(\w+)\.svg/)[1]).sort(), ['seam', 'stitches'])
})
