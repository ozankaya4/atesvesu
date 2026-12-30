import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { createGame } from '../server.js'
import { DatabaseSync } from 'node:sqlite'
import { encode, editorStore } from '../editor-server.js'
import { ballRadius, channels, collections, normalize, validate, platformDepth } from '../admin/model.js'
import { palette, create, magnet, move, placement, hits, handles, resize } from '../admin/geometry.js'
import { ballRadius as gameRadius, platformDepth as gameDepth } from '../public/machines.js'
import { levels } from '../public/levels.js'
import { levels as simple } from './first-levels.js'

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
  const crystal = { left: 600, top: 300, role: 2 }
  const [advice, ...others] = validate({ ...level, gems: [...level.gems, crystal] })
  assert.equal(advice.item, crystal)
  assert.equal(advice.severity, 'warning')
  assert.deepEqual(others, [])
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

test('discard removes only the draft and keeps the live level, revision and checkpoints', async (suite) => {
  const directory = mkdtempSync(join(tmpdir(), 'editor-discard-'))
  const temporary = randomUUID()
  suite.after(() => rmSync(directory, { recursive: true, force: true }))
  editorStore({ directory, bootstrap: await encode(temporary) }).close()
  const original = levels[12]
  const fixture = new DatabaseSync(join(directory, 'editor.sqlite'))
  const published = { ...original, name: 'Yayındaki sahne' }
  const draft = { ...original, name: 'Özel sahne' }
  fixture
    .prepare('INSERT INTO slots(id,rev,draft,live) VALUES (13,7,?,?)')
    .run(JSON.stringify(draft), JSON.stringify(published))
  fixture
    .prepare('INSERT INTO history(slot,stamp,label,design) VALUES (13,?,?,?)')
    .run(Date.now(), 'Önceki kayıt', JSON.stringify(original))
  fixture.close()
  const app = createGame({ directory })
  suite.after(() => app.close())
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const root = 'http://127.0.0.1:' + app.http.address().port
  let cookie = ''
  async function request(path, data, status = 200) {
    const response = await fetch(root + path, {
      method: data ? 'POST' : 'GET',
      headers: { origin: root, cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    assert.equal(response.status, status, path)
    if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0]
    return response.json()
  }
  const discard = { id: 13, rev: 7 }
  await request('/admin/discard', discard, 403)
  await request('/admin/login', { username: 'ozan', password: temporary })
  await request('/admin/discard', discard, 403)
  await request('/admin/password', { password: randomUUID() })
  await request('/admin/discard', { id: 13, rev: 6 }, 409)
  assert.equal((await request('/admin/slot/13')).draft.name, draft.name)
  const result = await request('/admin/discard', discard)
  assert.equal(result.rev, 8)
  assert.equal(result.draft, null)
  assert.deepEqual(result.published, published)
  assert.equal(result.history.length, 1)
  assert.deepEqual(await request('/admin/slot/13/' + result.history[0].id), original)
  await request('/admin/save', { ...discard, level: draft }, 409)
  await request('/admin/discard', discard, 409)
  const list = await request('/admin/slots')
  assert.deepEqual(list[12], { id: 13, name: published.name, published: true, saved: false })
  assert.deepEqual(await request('/campaign.json'), [published])
  const reopened = editorStore({ directory })
  assert.deepEqual(reopened.live.get(13), published)
  reopened.close()
})

test('wrong passwords from one visitor never lock the owner out', async (suite) => {
  const password = randomUUID()
  const origin = 'https://game.test'
  const app = createGame({ origin, bootstrap: await encode(password) })
  suite.after(() => app.close())
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const login = async (address, attempt) => {
    const response = await fetch('http://127.0.0.1:' + app.http.address().port + '/admin/login', {
      method: 'POST',
      headers: { origin, 'X-Real-IP': address, 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'ozan', password: attempt }),
    })
    return response.status
  }
  for (let count = 0; count < 10; count++) assert.equal(await login('192.0.2.7', 'wrong'), 401)
  assert.equal(await login('192.0.2.7', password), 429)
  assert.equal(await login('198.51.100.4', password), 200)
})

test('doors and starting points inside ramps and platforms are refused', () => {
  const buried = 'Karakter için boşluk bırak.'
  const count = (parts) => {
    const level = {
      ...structuredClone(levels[0]),
      ...Object.fromEntries(collections.map((key) => [key, []])),
      floors: [{ left: 0, top: 640, width: 1200, depth: 40 }],
      exits: [1040, 1130].map((left) => ({ left, top: 640 })),
      spawns: [80, 160].map((left) => ({ left, top: 640, face: 1 })),
      pads: [{ left: 600, top: 640, lever: true, channel: 0, rest: -1 }],
      ...parts,
    }
    return validate(level).filter((issue) => issue.message === buried).length
  }
  const ramp = (left, top, width, end, ceiling = false) => ({ ramps: [{ left, top, width, end, ceiling }] })
  assert.equal(count({}), 0)
  assert.equal(count(ramp(990, 540, 200, 640)), 2)
  assert.equal(count(ramp(60, 560, 140, 640)), 2)
  assert.equal(count(ramp(20, 590, 200, 630, true)), 2)
  assert.equal(count({ platforms: [{ left: 20, top: 600, width: 200, travel: -100, channel: 0 }] }), 2)
  // Beside the foot of a ramp and below a high ceiling there is room.
  assert.equal(count(ramp(172, 640, 100, 580)), 0)
  assert.equal(count(ramp(20, 500, 200, 560, true)), 0)
})
test('balls are cleaned, limited, checked against stone and rest on floors', () => {
  const messages = (balls, parts = {}) => {
    const level = normalize({ ...levels[0], ...parts, balls }, levels[0])
    return validate(level).map((issue) => issue.message)
  }
  const inside = 'Top alanın içinde kalmalı.'
  const buried = 'Top taşa gömülü. Bir zeminin üstüne yerleştir.'
  const [{ left, top, width }] = levels[0].floors
  const middle = left + width / 2
  assert.deepEqual(normalize({ ...levels[0], balls: [{ left: 5, top: 9, spin: 3 }] }, levels[0]).balls, [
    { left: 5, top: 9 },
  ])
  // Drafts from before the balls have no such collection.
  assert.deepEqual(normalize(levels[0], levels[0]).balls, [])
  assert.deepEqual(messages([{ left: middle, top }]), [])
  assert.deepEqual(messages([{ left: 8, top }]), [inside])
  assert.deepEqual(messages([{ left: middle, top: 20 }]), [inside])
  assert.deepEqual(messages([{ left: middle, top: top + 14 }]), [buried])
  const ramps = [{ left: middle - 50, top: top - 100, width: 100, end: top, ceiling: false }]
  assert.deepEqual(messages([{ left: middle, top: top - 50 }], { ramps }), [])
  assert.deepEqual(messages([{ left: middle, top: top - 20 }], { ramps }), [buried])
  const many = Array.from({ length: 13 }, (item, index) => ({ left: 40 + index * 40, top }))
  assert.throws(() => messages(many), /sınırı/)
  const ball = { left: middle, top: top - 7 }
  magnet(levels[0], [{ k: 'balls', o: ball }], 12)
  assert.equal(ball.top, top)
})
test('the magnet hangs sloped ceilings from the underside of a slab', () => {
  const level = { floors: [{ left: 300, top: 300, width: 300, depth: 22 }], lifts: [] }
  for (const top of [314, 318, 325, 331]) {
    const ceiling = { left: 350, top, width: 80, end: top + 60, ceiling: true }
    magnet(level, [{ k: 'ramps', o: ceiling }], 12)
    assert.equal(ceiling.top, 322)
    assert.equal(ceiling.end, 382)
  }
})
test('a tilted swing is picked, resized and checked where its bar is drawn', () => {
  const swing = { center: 600, top: 100, width: 115, drop: 300, start: 0.61 }
  const level = { ...Object.fromEntries(collections.map((key) => [key, []])), swings: [swing] }
  const picks = (left, top) => hits(level, left, top, 1).some((entry) => entry.o === swing)
  for (const [left, top, name] of handles({ k: 'swings', o: swing })) {
    assert.ok(picks(left, top), name + ' cannot be picked')
    const copy = structuredClone(swing)
    resize({ k: 'swings', o: copy }, swing, name, left, top)
    assert.ok(Math.abs(copy.drop - 300) < 1 && Math.abs(copy.width - 115) < 1)
  }
  assert.ok(!picks(600, 403))
  const complaints = (parts) =>
    validate({
      ...structuredClone(levels[0]),
      ...level,
      exits: [],
      spawns: [],
      swings: [{ ...swing, ...parts }],
    })
  assert.ok(
    complaints({ center: 200, width: 400, drop: 500, top: 60 }).some((issue) =>
      /Salıncağın/.test(issue.message),
    ),
  )
  assert.ok(!complaints({}).some((issue) => /Salıncağın/.test(issue.message)))
})
test('handles never reach values that the server refuses', () => {
  const pulley = { centers: [300, 700], top: 400, width: 130, travel: 100, start: 0, axle: 60, offset: -120 }
  const copy = structuredClone(pulley)
  resize({ k: 'pulleys', o: copy }, pulley, 'axle', 300, 300)
  assert.ok(copy.axle <= 140)
  const deck = { left: 300, top: 48, width: 130, travel: 100, channel: 0 }
  const lower = structuredClone(deck)
  resize({ k: 'platforms', o: lower }, deck, 'goal', 365, 679)
  assert.equal(lower.travel, 600)
})
test('sliding platforms are checked at both ends and dragged by their front edge', () => {
  const pad = { left: 300, top: 642, channel: 2, lever: false, rest: 0 }
  const slide = { left: 600, top: 300, width: 130, travel: 200, channel: 2, sideways: true }
  const check = (platform) => {
    const level = normalize(
      { ...simple[0], pads: [...simple[0].pads, pad], platforms: [platform] },
      simple[0],
    )
    return [level.platforms[0], validate(level).map((issue) => issue.message)]
  }
  assert.deepEqual(check(slide), [slide, []])
  assert.deepEqual(check({ ...slide, travel: 470 })[1], [])
  assert.deepEqual(check({ ...slide, travel: -600 })[1], [])
  for (const travel of [471, -601, 3])
    assert.deepEqual(check({ ...slide, travel })[1], ['Platformun hareketi alanın içinde kalmalı.'])
  // Only a hatch that lies against the edge of the scene may slide out of it.
  for (const [left, travel] of [
    [0, -130],
    [1070, 130],
  ]) {
    assert.deepEqual(check({ ...slide, top: 150, left, travel })[1], [])
    assert.deepEqual(check({ ...slide, top: 150, left, travel: travel + Math.sign(travel) })[1], [
      'Platformun hareketi alanın içinde kalmalı.',
    ])
  }
  // Drafts without the direction keep exactly the fields they had.
  const { sideways, ...upright } = { ...slide, travel: 78 }
  assert.deepEqual(check(upright), [upright, []])
  assert.deepEqual(check({ ...upright, sideways: 'yes' })[0], upright)
  assert.throws(() => check({ ...upright, travel: 700 }))
  const entry = { k: 'platforms', o: { ...slide } }
  const goal = () => handles(entry).find(([, , name]) => name === 'goal')
  assert.deepEqual(goal(), [930, 322, 'goal'])
  for (const [pointer, travel] of [
    [850, 120],
    [1400, 470],
    [500, -100],
    [-50, -600],
    [700, 5],
  ]) {
    resize(entry, { ...slide }, 'goal', pointer, 500)
    assert.equal(entry.o.travel, travel)
    assert.equal(entry.o.top, 300)
  }
})
test('only a sliding platform carries a pool, and one that is held open needs a button', () => {
  const base = structuredClone(levels[0])
  const deck = { left: 500, top: 400, width: 150, travel: 90, channel: 1 }
  const lever = { left: 300, top: base.floors[0].top, channel: 1, lever: true, rest: 1 }
  const clean = (extra, pads = [lever]) =>
    normalize({ ...base, pads, platforms: [{ ...deck, ...extra }] }, base)
  assert.deepEqual(clean({}).platforms[0], deck)
  assert.deepEqual(clean({ pool: 2, held: false }).platforms[0], deck)
  const basin = { ...deck, sideways: true, pool: 0, held: true }
  assert.deepEqual(clean(basin).platforms[0], basin)
  assert.throws(() => clean({ sideways: true, pool: 3 }))
  assert.throws(() => clean({ sideways: true, pool: '1' }))
  const complaints = (level) => validate(level).filter(({ message }) => message.includes('Yalnız düğmeyle'))
  assert.equal(complaints(clean(basin)).length, 1)
  assert.equal(complaints(clean({ ...basin, held: undefined })).length, 0)
  assert.equal(complaints(clean(basin, [lever, { ...lever, left: 380, lever: false }])).length, 0)
})
test('linked platforms and ramps are cleaned and checked', () => {
  assert.equal(platformDepth, gameDepth)
  assert.equal(ballRadius, gameRadius)
  const level = normalize(
    {
      ...simple[0],
      ramps: [{ left: 10, top: 100, width: 40, end: 170, extra: 1 }],
      platforms: [{ left: 600, top: 300, width: 130, travel: 78, channel: 2 }],
    },
    simple[0],
  )
  assert.deepEqual(level.ramps, [{ left: 10, top: 100, width: 40, end: 170, ceiling: false }])
  const found = () => validate(level).map((issue) => issue.message)
  assert.ok(found().some((message) => message.startsWith('Rampa çok dik')))
  assert.ok(found().some((message) => message.startsWith('Platforma aynı renkte')))
  level.pads.push({ left: 300, top: 642, channel: 2, lever: false, rest: 0 })
  level.ramps = []
  assert.deepEqual(found(), [])
  level.platforms[0].travel = 380
  assert.ok(found().some((message) => message.startsWith('Platformun hareketi')))
  // At rest it may lie at the ceiling when it comes down far enough, but it must not carry anyone up there.
  const moves = (top, travel) => {
    Object.assign(level.platforms[0], { top, travel })
    return !found().some((message) => message.startsWith('Platformun hareketi'))
  }
  assert.ok(moves(0, 68))
  assert.ok(!moves(0, 40))
  assert.ok(!moves(300, -280))
  assert.ok(!moves(30, -20))
  assert.throws(() =>
    normalize({ ...level, platforms: [{ ...level.platforms[0], channel: 0.5 }] }, simple[0]),
  )
})
test('a crate that returns to its hatch keeps its channel and needs a platform of that colour below it', () => {
  const hatch = { left: 300, top: 300, width: 80, travel: 80, channel: 3, sideways: true }
  const crate = { left: 340, top: 300, channel: 3 }
  const check = (item) => {
    const lever = { left: 700, top: 640, channel: 3, lever: true, rest: 1 }
    const level = normalize({ ...simple[0], platforms: [hatch], pads: [lever], crates: [item] }, simple[0])
    return [level.crates[0], validate(level).filter((issue) => issue.item === level.crates[0])]
  }
  assert.deepEqual(check(crate), [crate, []])
  const { channel, ...plain } = crate
  assert.deepEqual(check(plain), [plain, []])
  for (const change of [{ channel: 2 }, { top: 640 }, { left: 390 }])
    assert.match(check({ ...crate, ...change })[1][0].message, /aynı renkteki bir platformun/)
  for (const wrong of [-1, channels, 1.5, 'red']) assert.throws(() => check({ ...crate, channel: wrong }))
})

test('a side fan snaps its mouth to the face of any wall, however thin or close to the edge', () => {
  const index = palette.findIndex(([, name]) => name === 'Yan fan')
  for (const [left, width] of [
    [160, 80],
    [160, 31],
    [0, 20],
  ])
    for (const facing of [1, -1]) {
      const walls = [{ left: facing > 0 ? left : 1200 - left - width, top: 200, width, depth: 400 }]
      const face = facing > 0 ? left + width : 1200 - left - width
      const level = { floors: walls, lifts: [] }
      for (const beside of [-8, -4, 0, 4, 8]) {
        const pointer = face + beside
        if (facing > 0) assert.equal(placement(level, index, pointer, 420, 10, 16).o.left, face)
        const dragged = create(index, 600, 420)
        dragged.o.facing = facing
        move([dragged], pointer - 600, 0)
        magnet(level, [dragged], 10)
        assert.equal(dragged.o.left, face, [left, width, facing, beside].join(' '))
      }
    }
})
