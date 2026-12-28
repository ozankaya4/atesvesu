import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, advance, speed } from '../public/physics.js'
import { along, basketTop, fanRuns, swingBar } from '../public/machines.js'
import { normalize, validate } from '../admin/model.js'

const scene = (parts = {}) => ({
  id: 1,
  kind: 'duo',
  par: 60,
  floors: [{ left: 0, top: 640, width: 1200, depth: 40 }],
  pools: [],
  gems: [],
  pads: [],
  gates: [],
  lifts: [],
  crates: [],
  spawns: [
    { left: 60, top: 640, face: 1 },
    { left: 120, top: 640, face: 1 },
  ],
  exits: [
    { left: 1100, top: 640 },
    { left: 1160, top: 640 },
  ],
  ...parts,
})
const run = (level, state, ticks, keys = [0, 0], check = () => {}) => {
  for (let tick = 0; tick < ticks; tick++) {
    advance(level, state, keys)
    check(tick)
  }
}
const chain = { center: 600, top: 300, drop: 110, width: 120, start: 0 }
const barOf = (level, state) => swingBar(level.swings[0], state.swings[0].angle, state.swings[0].tilt)
const onBar = (level, state, actor) => Math.abs(actor.top - along(barOf(level, state), actor.left)) < 0.01
const drop = (level, state, left, role = 0) =>
  Object.assign(state.players[role], { left, top: 395, grounded: false, velocity: 0, grace: 0 })
// The angle of the bar without the jump where it turns upside down.
const turning = (state) => {
  let total = 0
  let before = state.swings[0].tilt
  return () => {
    const { tilt } = state.swings[0]
    total += ((((tilt - before) / Math.PI + 1.5) % 1) - 0.5) * Math.PI
    before = tilt
    return total
  }
}

test('an empty swing hangs still, and one that starts aside swings out', () => {
  const still = scene({ swings: [chain] })
  const resting = begin(still)
  run(still, resting, 600)
  assert.deepEqual([resting.swings[0].angle, resting.swings[0].tilt], [0, 0])
  const level = scene({ swings: [{ ...chain, start: 0.4 }] })
  const state = begin(level)
  let lowest = 0
  run(level, state, 200, [0, 0], () => {
    lowest = Math.min(lowest, state.swings[0].angle)
    assert.equal(state.swings[0].tilt, 0, 'the bar turned without a rider')
  })
  assert.ok(lowest < -0.2 && lowest > -0.4)
  run(level, state, 2400, [0, 0])
  assert.ok(Math.abs(state.swings[0].angle) < 0.01)
})
test('the period follows the length of the chain', () => {
  const period = (length) => {
    const level = scene({ swings: [{ ...chain, drop: length, start: 0.3 }] })
    const state = begin(level)
    const crossings = []
    let before = 0.3
    run(level, state, 900, [0, 0], (tick) => {
      const { angle } = state.swings[0]
      if (before > 0 && angle <= 0) crossings.push(tick)
      before = angle
    })
    return crossings[1] - crossings[0]
  }
  assert.ok(Math.abs(period(200) / period(100) - Math.SQRT2) < 0.05)
})
test('a rider beside the middle tips the bar farther and farther until the feet slip off', () => {
  for (const side of [-1, 1]) {
    const level = scene({ swings: [chain] })
    const state = begin(level)
    const rider = drop(level, state, 600 + 6 * side)
    let steepest = 0
    let stood = 0
    for (let tick = 0; tick < 400; tick++) {
      advance(level, state, [0, 0])
      if (!rider.grounded) {
        if (stood) break
        continue
      }
      stood++
      assert.ok(onBar(level, state, rider))
      const lean = state.swings[0].tilt * side
      assert.ok(lean >= steepest - 1e-9, 'the bar came back by itself')
      steepest = lean
    }
    assert.ok(stood > 60 && stood < 200, 'stood for ' + stood)
    assert.ok(steepest > 0.7, 'tipped to ' + steepest)
    run(level, state, 200)
    assert.equal(rider.top, 640)
  }
})
test('the farther from the middle, the sooner the bar tips', () => {
  const stay = (across) => {
    const level = scene({ swings: [chain] })
    const state = begin(level)
    const rider = drop(level, state, 600 + across)
    let ticks = 0
    run(level, state, 400, [0, 0], () => (ticks += rider.grounded && rider.top < 600 ? 1 : 0))
    return ticks
  }
  const stays = [3, 10, 25].map(stay)
  assert.ok(stays[0] > stays[1] && stays[1] > stays[2], stays.join(' '))
})
test('an abandoned bar keeps turning over, and stays the way it comes to rest', () => {
  const level = scene({ swings: [chain] })
  const state = begin(level)
  const rider = drop(level, state, 620)
  const total = turning(state)
  let turned = 0
  let farthest = 0
  let left = 0
  run(level, state, 300, [0, 0], () => {
    turned = total()
    farthest = Math.max(farthest, turned)
    if (rider.grounded && rider.top < 600) left = turned
  })
  assert.ok(farthest > Math.PI / 2 && farthest > left + 0.5, 'turned to ' + farthest)
  assert.ok(Math.abs(state.swings[0].angle) > 0.001, 'the chain never moved')
  run(level, state, 2400)
  assert.equal(state.swings[0].spin, 0)
  const { tilt } = state.swings[0]
  run(level, state, 1200)
  assert.equal(state.swings[0].tilt, tilt)
  // It does not find its way back to where it began by itself, whatever the angle.
  for (const angle of [-1.5, -0.7, 0.1, 0.9, 1.57]) {
    const leaning = begin(level)
    leaning.swings[0].tilt = angle
    run(level, leaning, 1200)
    assert.equal(leaning.swings[0].tilt, angle)
  }
})
test('a swing with a limit tips no farther than that and still stays the way it was left', () => {
  const wide = { ...chain, width: 360, limit: 0.25 }
  const level = scene({ swings: [wide] })
  for (const side of [-1, 1]) {
    const state = begin(level)
    const rider = drop(level, state, 600 + side * 150)
    let steepest = 0
    run(level, state, 400, [0, 0], () => (steepest = Math.max(steepest, side * state.swings[0].tilt)))
    assert.equal(steepest, wide.limit)
    assert.ok(rider.top === 640, 'whoever does not walk still slides off')
    run(level, state, 1200)
    const { tilt, spin } = state.swings[0]
    assert.ok(Math.abs(tilt) <= wide.limit && !spin)
  }
  // A head against the underside does not push it past the stop either.
  const state = begin(level)
  state.swings[0].tilt = -wide.limit
  Object.assign(state.players[0], { left: 740, top: 460, velocity: -3.9, grounded: false, grace: 0 })
  run(level, state, 200, [0, 0], () => assert.ok(Math.abs(state.swings[0].tilt) <= wide.limit))
})
test('the editor keeps the limit of a swing and leaves free swings as they were', () => {
  const cleaned = (limit) =>
    normalize({ ...scene({ swings: [{ ...chain, limit }] }), name: 'a', hint: '' }, {}).swings[0]
  assert.equal(cleaned(0.25).limit, 0.25)
  for (const none of [undefined, 0]) assert.deepEqual(cleaned(none), chain)
  for (const wrong of [-0.1, 0.8, 'x']) assert.throws(() => cleaned(wrong))
})
test('setting off pushes the chain back and a jump keeps the speed of the swing', () => {
  const level = scene({ swings: [chain] })
  const state = begin(level)
  const runner = Object.assign(state.players[0], { left: 600, top: 410 })
  run(level, state, 14, [2, 0])
  assert.ok(runner.grounded && state.swings[0].velocity < -0.001)
  const flying = begin(scene({ swings: [{ ...chain, start: -0.5 }] }))
  const bar = swingBar(chain, -0.5)
  const jumper = Object.assign(flying.players[0], { left: bar.left + bar.width / 2, top: bar.top })
  const swinging = scene({ swings: [{ ...chain, start: -0.5 }] })
  run(swinging, flying, 50)
  assert.ok(jumper.grounded)
  run(swinging, flying, 1, [4, 0])
  assert.ok(!jumper.grounded && jumper.horizontal > 0.6, 'left at ' + jumper.horizontal)
})
test('a jump from the rising half of a bar is no catapult', () => {
  const level = scene({ swings: [{ ...chain, top: 250, drop: 150 }] })
  let highest = 640
  for (let tilt = -1.1; tilt < 1.11; tilt += 0.1)
    for (const spin of [-0.04, -0.02, 0.02, 0.04])
      for (const across of [-40, -20, 20, 40]) {
        const state = begin(level)
        Object.assign(state.swings[0], { tilt, spin })
        const bar = barOf(level, state)
        const left = 600 + across * Math.cos(tilt)
        const jumper = Object.assign(state.players[0], { left, top: along(bar, left), grounded: true })
        const from = jumper.top
        run(level, state, 1, [4, 0])
        run(level, state, 90, [0, 0], () => (highest = Math.min(highest, 640 + jumper.top - from)))
      }
  assert.ok(640 - highest < 230, 'rose ' + (640 - highest))
})
test('stone under a tipping bar catches its rider and its crate', () => {
  const swings = [{ center: 600, top: 250, width: 115, drop: 150, start: 0 }]
  for (const top of [402, 415, 430])
    for (const across of [-55, -45, -30]) {
      const slab = { left: 300, top, width: 250, depth: 20 }
      const level = scene({ swings, floors: [...scene().floors, slab] })
      const state = begin(level)
      const rider = drop(level, state, 600 + across)
      const cargo = { ...level, crates: [{ left: 600 + across, top: 340 }] }
      const loaded = begin(cargo)
      run(level, state, 200, [0, 0], () => {
        assert.ok(rider.left > 562 || rider.top <= top + 0.01, 'feet ' + rider.top)
      })
      run(cargo, loaded, 200, [0, 0], () => {
        const [crate] = loaded.crates
        assert.ok(crate.left > 550 || crate.top <= top + 0.01, 'crate ' + crate.top)
      })
    }
})
// How deep a body has got into the drawn board: positive once its middle line is crossed.
function inBoard(level, state, body, tall) {
  const { center, top, width, drop: length } = level.swings[0]
  const { angle, tilt } = state.swings[0]
  const across = body.left - center - (length + 10) * Math.sin(angle)
  const down = body.top - top - (length + 10) * Math.cos(angle)
  return [0.25, 0.5, 0.75].some((share) => {
    const along = across * Math.cos(tilt) + (down - share * tall) * Math.sin(tilt)
    const beside = -across * Math.sin(tilt) + (down - share * tall) * Math.cos(tilt)
    return Math.abs(along) < width / 2 - 6 && Math.abs(beside) < 6
  })
}
test('nobody falls through a bar, however steep it stands and wherever they come down', () => {
  const level = scene({ swings: [{ ...chain, top: 200, drop: 150 }] })
  for (let tilt = -1.55; tilt < 1.56; tilt += 0.155)
    for (const spin of [-0.02, 0, 0.02])
      for (let across = -60; across <= 60; across += 12)
        for (const key of [0, 1, 2]) {
          const state = begin(level)
          Object.assign(state.swings[0], { tilt, spin })
          const faller = Object.assign(state.players[0], { left: 600 + across, top: 250, grounded: false })
          Object.assign(faller, { grace: 0, velocity: 2 })
          let from = faller.top
          run(level, state, 420, [key, 0], () => {
            const name = [tilt, spin, across, key, faller.left, faller.top].map((n) => n.toFixed(2)).join(' ')
            assert.ok(!inBoard(level, state, faller, 45), 'inside the board: ' + name)
            assert.ok(from - faller.top < 6, 'thrown up: ' + name)
            from = faller.top
          })
          const balanced = faller.grounded && Math.abs(faller.left - 600) < 1 && faller.top < 360
          assert.ok(faller.top === 640 || balanced, 'stuck at ' + faller.left + ' ' + faller.top)
        }
})
test('a steep bar is pushed aside by whoever lands on it, and they can jump off again', () => {
  const level = scene({ swings: [{ ...chain, top: 200, drop: 150 }] })
  for (const side of [-1, 1]) {
    const state = begin(level)
    Object.assign(state.swings[0], { tilt: 1.25 * side })
    const jumper = Object.assign(state.players[0], { left: 600 + 14 * side, top: 250, grounded: false })
    Object.assign(jumper, { grace: 0, velocity: 2 })
    let touched = 0
    for (let tick = 0; tick < 200 && !touched; tick++) {
      advance(level, state, [0, 0])
      if (jumper.grace) touched = jumper.top
    }
    assert.ok(touched > 0 && touched < 420, 'touched at ' + touched)
    assert.ok(Math.abs(state.swings[0].spin) > 0.001 || Math.abs(state.swings[0].velocity) > 0.0005)
    run(level, state, 1, [4, 0])
    assert.ok(jumper.velocity < -3, 'jumped with ' + jumper.velocity)
  }
})
test('a bar that turns over does not jump to its other side', () => {
  const level = scene({ swings: [chain] })
  const state = begin(level)
  Object.assign(state.swings[0], { tilt: 1.5, spin: 0.02 })
  const pin = (bar) => [
    bar.left + bar.width / 2 - 10 * Math.sin(Math.atan(bar.grade)),
    along(bar, bar.left + bar.width / 2) + 10 * Math.cos(Math.atan(bar.grade)),
  ]
  run(level, state, 30, [0, 0], () => {
    const { angle } = state.swings[0]
    const [left, top] = pin(barOf(level, state))
    assert.ok(
      Math.abs(left - 600 - 120 * Math.sin(angle)) < 0.01 &&
        Math.abs(top - 300 - 120 * Math.cos(angle)) < 0.01,
    )
  })
  assert.ok(state.swings[0].tilt < 0, 'never turned over')
})
test('a ball and a crate do not fall through a steep bar either', () => {
  for (const tilt of [-1.5, -1.3, 1.2, 1.4])
    for (const across of [-20, 4, 25]) {
      const swings = [{ ...chain, top: 200, drop: 150 }]
      for (const load of [
        { balls: [{ left: 600 + across, top: 260 }] },
        { crates: [{ left: 600 + across, top: 260 }] },
      ]) {
        const level = scene({ swings, ...load })
        const state = begin(level)
        Object.assign(state.swings[0], { tilt })
        const [body] = load.balls ? state.balls : state.crates
        Object.assign(body, { left: 600 + across, top: 260, grounded: false })
        const tall = load.balls ? 32 : 46
        run(level, state, 300, [0, 0], () =>
          assert.ok(!inBoard(level, state, body, tall), Object.keys(load) + ' ' + tilt + ' ' + across),
        )
        assert.equal(body.top, 640)
      }
    }
})
test('a crate beside the middle of a swing tips it and slides off', () => {
  const level = scene({ swings: [chain], crates: [{ left: 612, top: 410 }] })
  const state = begin(level)
  const [crate] = state.crates
  run(level, state, 30)
  assert.ok(crate.grounded && crate.top < 430 && state.swings[0].tilt > 0.02)
  run(level, state, 500)
  assert.equal(crate.top, 640)
})
test('a swing plays the same from a snapshot that lacks its tilt', () => {
  const level = scene({ swings: [{ ...chain, start: 0.2 }] })
  const state = begin(level)
  const old = JSON.parse(JSON.stringify(state))
  for (const key of ['tilt', 'spin']) delete old.swings[0][key]
  run(level, state, 100)
  run(level, old, 100)
  assert.equal(old.swings[0].angle, state.swings[0].angle)
  assert.equal(old.swings[0].tilt, 0)
})

const fan = { left: 400, top: 640, width: 104, reach: 280 }
test('a fan lifts a player to a steady height and lets go outside the jet', () => {
  const level = scene({ fans: [fan] })
  const state = begin(level)
  const flyer = Object.assign(state.players[0], { left: 452 })
  let highest = 640
  let fastest = 0
  run(level, state, 420, [0, 0], () => {
    highest = Math.min(highest, flyer.top)
    fastest = Math.min(fastest, flyer.velocity)
  })
  assert.ok(highest > 640 - 280 * 1.2, String(highest))
  assert.ok(fastest < -1.6 && fastest > -3.2, String(fastest))
  run(level, state, 300, [0, 0], () => assert.ok(Math.abs(flyer.top - 360) < 16, String(flyer.top)))
  run(level, state, 160, [2, 0])
  assert.equal(flyer.top, 640)
  assert.ok(flyer.horizontal > speed - 0.1)
})
test('a faller is braked by the jet, a ledge shelters from it and a crate floats lower', () => {
  const level = scene({ fans: [fan], crates: [{ left: 452, top: 640 }] })
  const state = begin(level)
  const [crate] = state.crates
  run(level, state, 900)
  const height = 640 - crate.top
  assert.ok(height > 120 && height < 260, String(height))
  const covered = scene({
    fans: [fan],
    floors: [scene().floors[0], { left: 380, top: 560, width: 200, depth: 20 }],
  })
  const other = begin(covered)
  const sitter = Object.assign(other.players[0], { left: 452, top: 560 })
  run(covered, other, 120)
  assert.equal(sitter.top, 560)
  const open = scene({ fans: [fan] })
  const third = begin(open)
  const faller = Object.assign(third.players[0], { left: 452, top: 100, grounded: false, velocity: 5 })
  run(open, third, 400)
  assert.ok(Math.abs(faller.top - 360) < 20)
})
test('a closed hatch above a fan keeps the wind from whoever stands on it, and an open one lets it through', () => {
  const hatch = { left: 380, top: 500, width: 140, channel: 0, sideways: true, travel: 140 }
  const level = scene({
    fans: [fan],
    platforms: [hatch],
    pads: [{ left: 200, top: 640, channel: 0, lever: false, rest: 0 }],
  })
  const state = begin(level)
  const [sitter, partner] = state.players
  Object.assign(sitter, { left: 452, top: 500 })
  run(level, state, 300, [0, 0], () => assert.equal(sitter.top, 500))
  partner.left = 200
  run(level, state, 200)
  assert.equal(state.platforms[0].offset, 140)
  Object.assign(sitter, { left: 452, top: 480, grounded: false })
  run(level, state, 400)
  assert.ok(Math.abs(sitter.top - 360) < 20, String(sitter.top))
})
test('the right basket can hang at another height and both still move together', () => {
  const pulley = { centers: [300, 800], top: 480, width: 96, travel: 120, start: 120, axle: 40, offset: -170 }
  const level = scene({ pulleys: [pulley], crates: [{ left: 800, top: 190 }] })
  const state = begin(level)
  const [left, right] = state.players
  Object.assign(left, { left: 300, top: 600 })
  Object.assign(right, { left: 800, top: 144 })
  run(level, state, 500)
  assert.equal(state.pulleys[0].travel, -120)
  assert.equal(left.top, basketTop(pulley, 0, -120))
  assert.equal(state.crates[0].top, 430)
})

test('a crate in the jet stops below any stone above it', () => {
  const fans = [{ left: 348, top: 640, width: 104, reach: 280 }]
  const [ground] = scene().floors
  const rampAt = (ceiling) => ({ left: 360, top: 440, width: 120, end: 480, ceiling })
  const deck = { left: 340, top: 450, width: 130, travel: -20, channel: 0 }
  for (const [parts, limit] of [
    [{ floors: [ground, { left: 410, top: 440, width: 200, depth: 24 }] }, 510],
    [{ ramps: [rampAt(true)] }, 507],
    [{ ramps: [rampAt(false)] }, 526],
    [{ platforms: [deck] }, 518],
  ]) {
    const level = scene({ fans, crates: [{ left: 400, top: 640 }], ...parts })
    const state = begin(level)
    let highest = 640
    for (let tick = 0; tick < 700; tick++) {
      advance(level, state, [0, 0])
      highest = Math.min(highest, state.crates[0].top)
    }
    assert.ok(highest >= limit - 0.01 && highest < limit + 12, highest + ' under ' + limit)
  }
})
test('a swing does not lift its rider or crate into a slab', () => {
  const swings = [{ center: 600, top: 300, width: 120, drop: 220, start: -0.5 }]
  const slab = { left: 640, top: 440, width: 300, depth: 32 }
  const bar = swingBar(swings[0], -0.5)
  const middle = bar.left + bar.width / 2
  const surface = along(bar, middle)
  const level = scene({ swings, floors: [...scene().floors, slab] })
  const state = begin(level)
  Object.assign(state.players[0], { left: middle, top: surface })
  const cargo = { ...level, crates: [{ left: middle, top: surface }] }
  const loaded = begin(cargo)
  for (let tick = 0; tick < 600; tick++) {
    advance(level, state, [0, 0])
    advance(cargo, loaded, [0, 0])
    const [player] = state.players
    if (player.left + 12 > 640 && player.top > 472) assert.ok(player.top - 45 >= 471.9)
    const [crate] = loaded.crates
    if (crate.left + 23 > 640 && crate.top > 472) assert.ok(crate.top - 46 >= 471.9)
  }
})
test('landing on a bar at a run does not kick it back', () => {
  const level = scene({ swings: [{ center: 600, top: 200, width: 160, drop: 200, start: 0 }] })
  const state = begin(level)
  Object.assign(state.players[0], {
    left: 590,
    top: 396,
    horizontal: speed,
    velocity: 0,
    grounded: false,
    grace: 0,
  })
  for (let tick = 0; tick < 30 && !state.players[0].grounded; tick++) advance(level, state, [2, 0])
  assert.ok(state.players[0].grounded)
  advance(level, state, [2, 0])
  assert.ok(state.swings[0].velocity > -0.0015, 'bar moved at ' + state.swings[0].velocity)
})

// A fan in the face of a wall that blows to the right along the floor.
const wall = { left: 100, top: 400, width: 100, depth: 240 }
const wallFan = { left: 200, top: 540, width: 100, reach: 300, facing: 1 }
const windy = (parts = {}, fan = {}) =>
  scene({
    floors: [{ left: 0, top: 640, width: 1200, depth: 40 }, wall],
    fans: [{ ...wallFan, ...fan }],
    ...parts,
  })
const stand = (state, left, top = 640) => Object.assign(state.players[0], { left, top, grounded: true })

test('nobody walks or jumps against a side fan within its reach', () => {
  for (const left of [260, 380, 480])
    for (const keys of [1, 5]) {
      // Tall enough that a jump does not lead over the wind.
      const level = windy({}, { top: 460, width: 180 })
      const state = begin(level)
      const walker = stand(state, left)
      run(level, state, 400, [keys, 0], () => assert.ok(walker.left > left - 14, 'got to ' + walker.left))
      assert.ok(walker.left > 480, 'held at ' + walker.left)
      assert.ok(Math.abs(walker.horizontal) < 4)
    }
})
test('a side fan pushes whoever stands in front of it, and hurries on whoever walks along', () => {
  const level = windy()
  const travelled = [0, 2].map((keys) => {
    const state = begin(level)
    const walker = stand(state, 240)
    run(level, state, 90, [keys, 0])
    return walker.left - 240
  })
  assert.ok(travelled[0] > 60, 'pushed ' + travelled[0])
  assert.ok(travelled[1] > 220 && travelled[1] < 340, 'walked ' + travelled[1])
})
test('the wind of a side fan stays in front of its opening and behind no stone', () => {
  const still = (level, left, top = 640) => {
    const state = begin(level)
    const actor = stand(state, left, top)
    run(level, state, 120)
    return Math.abs(actor.left - left) < 0.01
  }
  const post = { left: 330, top: 560, width: 20, depth: 80 }
  const ledge = { left: 300, top: 530, width: 200, depth: 10 }
  const hill = [
    { left: 300, top: 640, width: 30, end: 560 },
    { left: 330, top: 560, width: 30, end: 640 },
  ]
  const overhang = { left: 300, top: 540, width: 60, end: 630, ceiling: true }
  const deck = { left: 300, top: 604, width: 60, travel: -100, channel: 0 }
  assert.ok(still(windy(), 60), 'behind the fan')
  assert.ok(still(windy({ floors: [...windy().floors, post] }), 400), 'behind a post')
  assert.ok(still(windy({ floors: [...windy().floors, ledge] }), 400, 530), 'above the opening')
  assert.ok(still(windy({ ramps: hill }), 400), 'behind a hill')
  assert.ok(still(windy({ ramps: [overhang] }), 400), 'behind a sloped ceiling')
  assert.ok(still(windy({ platforms: [deck] }), 400), 'behind a platform')
  assert.ok(!still(windy({ platforms: [{ ...deck, top: 560 }] }), 400), 'below a platform')
  assert.ok(!still(windy({ floors: [windy().floors[0], { ...wall, width: 100.005 }] }), 400), 'rounded wall')
  assert.ok(!still(windy(), 400))
  const far = windy()
  const state = begin(far)
  const walker = stand(state, 900)
  run(far, state, 200, [1, 0])
  assert.ok(walker.left < 660, 'the wind reaches too far')
})
test('a fan that blows to the left is the mirror image', () => {
  const path = (level, left, keys) => {
    const state = begin(level)
    const actor = stand(state, left)
    run(level, state, 200, [keys, 0])
    return actor.left
  }
  const mirrored = windy(
    {
      floors: [
        { left: 0, top: 640, width: 1200, depth: 40 },
        { ...wall, left: 1000 },
      ],
    },
    { left: 1000, facing: -1 },
  )
  assert.ok(Math.abs(path(windy(), 300, 5) - (1200 - path(mirrored, 900, 6))) < 0.001)
})
test('a switch stops one fan and starts another, and the wind takes a moment to follow', () => {
  const pads = [{ left: 700, top: 640, lever: true, channel: 0, rest: -1 }]
  for (const running of [true, false]) {
    const level = windy({ pads }, { channel: 0, running })
    const state = begin(level)
    assert.equal(state.fans[0].power, Number(running))
    state.latches = 1
    state.levers[0] = 1
    run(level, state, 10)
    assert.ok(state.fans[0].power > 0.1 && state.fans[0].power < 0.9)
    run(level, state, 60)
    assert.equal(state.fans[0].power, Number(!running))
    const walker = stand(state, 400)
    run(level, state, 200, [1, 0])
    assert.equal(walker.left < 230, running)
  }
  const lifted = scene({
    pads,
    fans: [{ left: 540, top: 640, width: 120, reach: 200, channel: 0, running: false }],
  })
  const state = begin(lifted)
  const rider = stand(state, 600)
  run(lifted, state, 60)
  assert.equal(rider.top, 640)
  state.latches = 1
  state.levers[0] = 1
  run(lifted, state, 300)
  assert.ok(rider.top < 500, 'floats at ' + rider.top)
})
test('a side fan rolls a ball away and slides a crate that stands close to it', () => {
  const level = windy({ balls: [{ left: 320, top: 640 }] })
  const state = begin(level)
  run(level, state, 200)
  assert.ok(state.balls[0].left > 500, 'ball at ' + state.balls[0].left)
  const crates = [240, 460].map((left) => {
    const boxed = windy({ crates: [{ left, top: 640 }] })
    const slid = begin(boxed)
    run(boxed, slid, 200)
    return slid.crates[0].left - left
  })
  assert.ok(crates[0] > 20, 'crate moved ' + crates[0])
  assert.ok(crates[1] < 8, 'crate moved ' + crates[1])
})
test('the editor keeps the fields of side fans and of switched fans, and checks their place', () => {
  const level = {
    ...windy({ pads: [{ left: 700, top: 640, lever: true, channel: 5, rest: -1 }] }),
    name: 'Fan',
    hint: '',
  }
  level.spawns = [30, 70].map((left) => ({ left, top: 640, face: 1 }))
  const messages = (fan) =>
    validate(normalize({ ...level, fans: [fan] }, level)).map((issue) => issue.message)
  const fan = { ...wallFan, channel: 5, running: true }
  assert.deepEqual(normalize({ ...level, fans: [fan] }, level).fans, [fan])
  assert.deepEqual(messages(fan), [])
  assert.deepEqual(messages({ ...fan, left: 230 }), ['Yan fanı bir duvarın yüzüne oturt.'])
  assert.deepEqual(messages({ ...fan, facing: -1 }), ['Yan fanı bir duvarın yüzüne oturt.'])
  assert.ok(messages({ ...fan, channel: 2 }).includes('Fana aynı renkte bir kol veya düğme bağla.'))
  assert.throws(() => normalize({ ...level, fans: [{ ...fan, facing: 2 }] }, level))
  assert.throws(() => normalize({ ...level, fans: [{ ...fan, channel: 7 }] }, level))
  // Orange, the seventh colour, has a bit of its own like the others.
  const orange = { ...level, pads: [{ ...level.pads[0], channel: 6 }] }
  const switched = normalize({ ...orange, fans: [{ ...fan, channel: 6, running: false }] }, level)
  assert.deepEqual(validate(switched), [])
  assert.deepEqual([fanRuns(switched.fans[0], 63), fanRuns(switched.fans[0], 64)], [false, true])
  const plain = { left: 540, top: 640, width: 120, reach: 200 }
  assert.deepEqual(normalize({ ...level, fans: [plain] }, level).fans, [plain])
  // A fan without a switch may still have a coloured hub. With one, its switch gives the colour.
  const tinted = { ...plain, tint: 1 }
  assert.deepEqual(normalize({ ...level, fans: [tinted] }, level).fans, [tinted])
  assert.equal(normalize({ ...level, fans: [{ ...fan, tint: 1 }] }, level).fans[0].tint, undefined)
  assert.throws(() => normalize({ ...level, fans: [{ ...plain, tint: 7 }] }, level))
})

// The bar held at one angle, to measure the feet alone.
function slideOn(tilt, keys, ticks) {
  const level = scene({ swings: [{ ...chain, width: 400 }] })
  const state = begin(level)
  const hold = () => Object.assign(state.swings[0], { angle: 0, velocity: 0, tilt, spin: 0 })
  const [actor] = state.players
  hold()
  const bar = barOf(level, state)
  Object.assign(actor, { left: 600, top: along(bar, 600), grounded: true })
  for (let tick = 0; tick < ticks; tick++) {
    advance(level, state, [keys, 0])
    hold()
  }
  return actor.left - 600
}
test('the steeper the bar of a swing stands, the faster whoever stands on it slips down', () => {
  assert.equal(slideOn(0, 0, 60), 0)
  const slides = [0.06, 0.1, 0.2, 0.3, 0.4, 0.5, 0.7].map((tilt) => slideOn(tilt, 0, 36))
  slides.forEach((slide, index) => {
    assert.ok(slide > (slides[index - 1] || 0.1), 'slides ' + slides.map((value) => value.toFixed(1)))
  })
  assert.ok(Math.abs(slideOn(-0.3, 0, 36) + slides[3]) < 0.5)
  // Uphill it gets slower with the angle, but never impossible.
  const climbs = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.7].map((tilt) => -slideOn(tilt, 1, 70))
  climbs.forEach((climb, index) => {
    assert.ok(climb > 5, 'climbs ' + climbs.map((value) => value.toFixed(1)))
    if (index) assert.ok(climb < climbs[index - 1], 'climbs ' + climbs.map((value) => value.toFixed(1)))
  })
})
test('a crate slips down the bar of a swing the faster, the steeper it stands', () => {
  const slides = [0, 0.1, 0.2, 0.3, 0.5].map((tilt) => {
    const level = scene({ swings: [{ ...chain, width: 400 }], crates: [{ left: 600, top: 410 }] })
    const state = begin(level)
    const hold = () => Object.assign(state.swings[0], { angle: 0, velocity: 0, tilt, spin: 0 })
    hold()
    state.crates[0].top = along(barOf(level, state), 600)
    run(level, state, 60, [0, 0], hold)
    return state.crates[0].left - 600
  })
  assert.ok(Math.abs(slides[0]) < 0.01)
  slides.slice(1).forEach((slide, index) => assert.ok(slide > slides[index] + 0.2, 'slides ' + slides))
})
