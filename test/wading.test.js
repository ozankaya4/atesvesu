// What the picture makes of crates in a pool. The game itself knows nothing of it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, advance, poolDepth } from '../public/physics.js'
import { crateIn, inPool, topAside, topOf, waders } from '../public/wading.js'
import { levels } from '../public/levels.js'
import { design, player } from './play.js'

const pool = { role: 0, left: 300, top: 600, width: 300 }
const ground = { left: 0, top: 600, width: 1200, depth: 80 }
const bare = {
  floors: [ground],
  pools: [pool],
  gates: [],
  pads: [],
  gems: [],
  platforms: [],
  pulleys: [],
}
const crateAt = (left, top = 600, more) => ({ left, top, rise: 0, angle: 0, grounded: true, ...more })
const actorAt = (left, top, more) => ({ left, top, depth: 0, grounded: true, ...more })
const far = [actorAt(30, 600), actorAt(60, 600)]
const scene = (crates, players = far, balls = []) => ({ crates, players, balls, platforms: [], pulleys: [] })
const once = (state, level = bare) => waders()(level, state, 1)
// The four corners of a crate as it is drawn, in the order rear foot, front foot, front head, rear head.
function corners(left, { fall, tilt }, feet = 600) {
  const turn = (across, up) => [
    left + across * Math.cos(tilt) + up * Math.sin(tilt),
    feet + fall + across * Math.sin(tilt) - up * Math.cos(tilt),
  ]
  return [turn(-23, 0), turn(23, 0), turn(23, 46), turn(-23, 46)]
}

test('a crate stands on the stone, sinks in a pool as deep as a player and stands on the stone behind it', () => {
  for (const left of [100, 270, 300, 600, 640, 900])
    assert.deepEqual(once(scene([crateAt(left)])).crates, [{ fall: 0, tilt: 0, shift: 0 }], 'at ' + left)
  for (const left of [340, 450, 560])
    assert.deepEqual(
      once(scene([crateAt(left)])).crates,
      [{ fall: poolDepth, tilt: 0, shift: 0 }],
      'at ' + left,
    )
  // It leans into the pool on both sides.
  assert.ok(once(scene([crateAt(310)])).crates[0].tilt > 0.2)
  assert.ok(once(scene([crateAt(590)])).crates[0].tilt < -0.2)
})

test('a crate goes over the rim without a leap and never through the stone', () => {
  for (const width of [69, 98, 300]) {
    const narrow = { ...pool, width }
    const level = { ...bare, pools: [narrow] }
    let last
    for (let left = 240; left < 360 + width; left += 0.5) {
      const pose = inPool(level, [narrow], narrow, left)
      for (const [across, down] of corners(left, pose)) {
        assert.ok(down <= 600 + poolDepth + 0.6, `through the bottom at ${left}: ${down}`)
        const inside = across > 300 && across < 300 + width
        // Its corner scrapes the rim for the moment in which it slips off.
        if (!inside) assert.ok(down <= 600 + 6.5, `in the stone at ${left}: ${across} ${down}`)
      }
      if (last) {
        assert.ok(Math.abs(pose.fall - last.fall) < 1.6, `leap at ${left}: ${last.fall} ${pose.fall}`)
        assert.ok(Math.abs(pose.tilt - last.tilt) < 0.05, `jerk at ${left}: ${last.tilt} ${pose.tilt}`)
      }
      last = pose
    }
  }
})

test('a crate lies flat against a wall at the end of a pool', () => {
  const wall = { left: 600, top: 500, width: 100, depth: 100 }
  const level = { ...bare, floors: [ground, wall] }
  assert.deepEqual(once(scene([crateAt(577)]), level).crates, [{ fall: poolDepth, tilt: 0, shift: 0 }])
  // Two pools side by side are one hollow.
  const next = { ...pool, left: 600, role: 1 }
  const both = { ...bare, pools: [pool, next] }
  for (const left of [577, 598, 602, 620])
    assert.equal(once(scene([crateAt(left)]), both).crates[0].fall, poolDepth)
})

test('a crate that falls into a pool sinks without stopping at the edge', () => {
  let last = -Infinity
  for (let feet = 500; feet <= 600; feet++) {
    const [{ fall }] = once(scene([crateAt(450, feet, { grounded: feet === 600 })])).crates
    assert.ok(feet + fall > last)
    if (last > 0) assert.ok(feet + fall - last < 1.5)
    last = feet + fall
  }
  assert.equal(last, 600 + poolDepth)
})

test('a basket that comes down to a pool keeps its crate dry', () => {
  const pulley = { ...design(17).pulleys[0], centers: [450, 900], width: 100, top: 600, offset: 0 }
  const state = scene([crateAt(450)])
  state.pulleys = [{ travel: 0 }]
  assert.equal(once(state, { ...bare, pulleys: [pulley] }).crates[0].fall, 0)
  // Once the basket has gone up without it, the crate lies in the pool.
  state.pulleys[0].travel = -60
  assert.equal(once(state, { ...bare, pulleys: [pulley] }).crates[0].fall, poolDepth)
})

test('the top of a leaning crate is between its two upper corners', () => {
  for (const tilt of [-0.4, -0.1, 0, 0.3]) {
    const pose = { fall: 5, tilt }
    const [, , front, rear] = corners(450, pose)
    for (const [across, [left, top]] of [
      [23, front],
      [40, front],
      [-23, rear],
      [-40, rear],
    ])
      assert.ok(Math.abs(554 + topOf(pose, across) - top) < 0.01, tilt + ' ' + across + ' ' + left)
    assert.ok(Math.abs(450 + topAside(pose) - (front[0] + rear[0]) / 2) < 0.01)
  }
})

test('players, crates and balls stand on the crate that has sunk', () => {
  for (const left of [305, 312, 320, 326, 450, 590]) {
    const [on, beside] = [left + 9, left - 20]
    const drawn = once(
      scene([crateAt(left), crateAt(left + 4, 554)], [actorAt(on, 508), actorAt(beside, 600)]),
    )
    const [low, high] = drawn.crates
    assert.ok(low.fall > 0)
    assert.ok(Math.abs(high.fall - topOf(low, 4)) < 0.01)
    assert.ok(Math.abs(high.shift - topAside(low)) < 0.01)
    assert.ok(Math.abs(drawn.players[0].shift - topAside(low) - topAside(high)) < 0.01)
    assert.ok(Math.abs(drawn.players[0].fall - topOf(high, 5)) < 0.01)
    assert.equal(drawn.players[1].fall, 0)
    const ball = once(scene([crateAt(left)], far, [actorAt(left + 2, 554)])).balls[0]
    assert.ok(Math.abs(ball.fall - topOf(once(scene([crateAt(left)])).crates[0], 2)) < 0.01)
  }
  // On the head of someone who wades himself.
  const wading = [actorAt(450, 600, { depth: poolDepth }), far[1]]
  assert.equal(once(scene([crateAt(450, 555)], wading)).crates[0].fall, poolDepth)
})

test('nobody sinks who stands on the stone beside a crate', () => {
  const ledge = { left: 480, top: 554, width: 200, depth: 46 }
  const level = { ...bare, floors: [ground, ledge] }
  const falls = (left) => once(scene([crateAt(450)], [actorAt(left, 554), far[1]]), level).players[0].fall
  assert.equal(falls(484), 0)
  assert.equal(falls(476), 0)
  assert.equal(falls(455), poolDepth)
})

test('whoever jumps on to a sunken crate or steps off it does not leap in the picture', () => {
  const level = { ...bare, floors: [ground, { left: 474, top: 554, width: 200, depth: 46 }] }
  const settle = waders()
  let last
  let time = 1
  const see = (left, top, grounded, most) => {
    const { players } = settle(level, scene([crateAt(450)], [actorAt(left, top, { grounded }), far[1]]), time)
    const spot = top + players[0].fall
    if (last !== undefined) assert.ok(Math.abs(spot - last) < most, `${last} to ${spot} at ${left} ${top}`)
    last = spot
    time += 1 / 60
  }
  for (let top = 470; top < 554; top += 3) see(440, top, false, 4)
  for (let left = 440; left < 520; left += 2) see(left, 554, true, 3.6)
  for (let tick = 0; tick < 60; tick++) see(520, 554, true, 3.6)
  assert.ok(Math.abs(last - 554) < 0.01)
})

test('in design 10 Water crosses the lava with his feet on the sunken crate', () => {
  const level = design(10)
  const { state, inputs, go, leap, until } = player(level)
  const settle = waders()
  const again = begin(level)
  let [rides, sunk, leaning, deepest] = [0, 0, 0, 0]
  let before
  function look() {
    const drawn = settle(level, again, again.ticks / 60)
    const [crate] = again.crates
    const [pose] = drawn.crates
    deepest = Math.max(deepest, pose.fall)
    const spot = crate.top - crate.rise + pose.fall
    // Never faster than it falls, and it sinks a little on top of that.
    if (before !== undefined) assert.ok(Math.abs(spot - before) < 11, `crate leaps ${before} to ${spot}`)
    before = spot
    if (crateIn(level.pools, crate) >= 0) sunk++
    for (const [role, actor] of again.players.entries()) {
      if (!actor.grounded || Math.abs(actor.left - crate.left) > 33.9) continue
      if (Math.abs(actor.top - crate.top + crate.rise + 46) > 0.01) continue
      const gap = drawn.players[role].fall - topOf(pose, actor.left - crate.left)
      if (Math.abs(gap) > 4) assert.fail(`off the crate by ${gap}`)
      if (pose.fall === poolDepth && Math.abs(gap) < 0.01) rides++
      if (pose.tilt) leaning++
      // His middle is above the crate as far as it is in the game.
      const aside = drawn.players[role].shift - topAside(pose)
      assert.ok(Math.abs(aside) < 6, `beside the crate by ${aside}`)
    }
  }
  const [crate] = state.crates
  go(1, 1132)
  go(0, 125)
  leap(0, -1, [20, 90, 574])
  leap(0, 1, [160, 246, 530])
  go(1, 760)
  go(0, 285)
  leap(0, 1, [300, 350, 457])
  until(0, 2, (actor) => actor.left > 375 && actor.grounded)
  until(0, 1, () => crate.top > 600)
  until(0, 1, (actor) => actor.top === 640)
  until(0, 2, () => crate.left > 650)
  leap(0, 1, [630, 680, 600])
  until(0, 2, (actor) => actor.left > 695 && actor.grounded)
  leap(1, -1, [625, 680, 600], true)
  until(0, 1, () => crate.left < 130)
  for (const keys of inputs) {
    advance(level, again, keys)
    look()
  }
  assert.equal(deepest, poolDepth)
  assert.ok(sunk > 300 && rides > 100 && leaning > 10, [sunk, rides, leaning].join())
})

test('nobody who jumps or falls beside a sunken crate stops or turns back in the air', () => {
  const level = design(10)
  const still = { horizontal: 0, velocity: 0, grounded: true }
  const lavaCrate = 420
  // Off the crate without a jump, up beside it, and over it with a run-up.
  for (const [from, top, press] of [
    [lavaCrate, 600, () => 2],
    [lavaCrate, 600, () => 1],
    [lavaCrate - 38.5, 646, (tick) => (tick === 12 ? 4 : 0)],
    [lavaCrate - 90, 646, (tick) => 2 | (tick === 12 ? 4 : 0)],
    [lavaCrate - 38.5, 646, (tick) => (tick < 12 ? 0 : tick === 12 ? 6 : 2)],
  ]) {
    const state = begin(level)
    Object.assign(state.crates[0], { left: lavaCrate, top: 646 })
    Object.assign(state.players[0], still, { left: from, top })
    Object.assign(state.players[1], still, { left: 760, top: 646 })
    const settle = waders()
    const [fire] = state.players
    let last
    for (let tick = 0; tick < 110; tick++) {
      const before = fire.grounded
      advance(level, state, [press(tick), 0])
      const drawn = fire.top + fire.depth + settle(level, state, 1 + tick / 60).players[0].fall
      if (last && !before && !fire.grounded) {
        const [moved, seen] = [fire.top - last.top, drawn - last.drawn]
        assert.ok(seen * Math.sign(moved) > -0.51, `turns back at tick ${tick}: ${moved} ${seen}`)
        if (Math.abs(moved) > 2) assert.ok(Math.abs(seen) > 0.9, `stops at tick ${tick}: ${moved} ${seen}`)
      }
      last = { top: fire.top, drawn }
    }
  }
})

test('whoever jumps beside a leaning crate or between two crates is not pushed aside in the air', () => {
  const still = { horizontal: 0, velocity: 0, grounded: true }
  for (const [id, crates, from, top, keys] of [
    [10, [[234, 646]], 272.5, 646, 4],
    [
      8,
      [
        [245, 115],
        [292, 115],
      ],
      292,
      69,
      5,
    ],
  ]) {
    const level = design(id)
    const state = begin(level)
    for (const [index, [left, feet]] of crates.entries())
      Object.assign(state.crates[index], still, { left, top: feet })
    const [rider, other] = id === 10 ? state.players : state.players.toReversed()
    Object.assign(rider, still, { left: from, top })
    Object.assign(other, still, { left: id === 10 ? 760 : 700, top: id === 10 ? 646 : 115 })
    const role = state.players.indexOf(rider)
    const settle = waders()
    let last
    let flown = 0
    for (let tick = 0; tick < 90; tick++) {
      const held = tick < 12 ? 0 : tick === 12 ? keys : keys & 3
      advance(level, state, role ? [0, held] : [held, 0])
      const { shift } = settle(level, state, 1 + tick / 60).players[role]
      if (id === 10) assert.equal(shift, 0, 'pushed aside at tick ' + tick)
      if (last !== undefined) assert.ok(Math.abs(shift - last) < 5, `flickers at ${tick}: ${last} ${shift}`)
      last = shift
      if (!rider.grounded) flown++
    }
    assert.ok(flown > 20)
  }
})

test('a rider who lands too high on a slow line comes down to the sunken crate without rising', () => {
  const settle = waders()
  let last = -Infinity
  let time = 1
  const gaps = [30, 26, 22, 18, 14, 11, 9, 7, 6, 5, 4, 3, 2, 1, 0]
  for (const [step, gap] of gaps.entries()) {
    const rider = actorAt(455, 554 - gap, { grounded: step > 3 })
    const [{ fall }] = settle(bare, scene([crateAt(450)], [rider, far[1]]), (time += 1 / 60)).players
    assert.ok(554 - gap + fall >= last - 0.01, `rises at a gap of ${gap}`)
    last = 554 - gap + fall
  }
  assert.ok(Math.abs(last - 554 - poolDepth) < 2.5)
})

test('the editor paints each picture on its own', () => {
  const settle = waders()
  settle(bare, scene([crateAt(450), crateAt(450, 554)]), 0)
  assert.equal(settle(bare, scene([crateAt(450), crateAt(480, 600)]), 0).crates[1].fall, poolDepth)
  settle(bare, scene([crateAt(320), crateAt(320, 554)]), 0)
  assert.equal(settle(bare, scene([crateAt(320), crateAt(285)]), 0).crates[1].fall, 0)
})

test('every crate of the game comes out of every pool it can be pushed into', () => {
  let tried = 0
  for (const level of levels) {
    if (!level.crates.length) continue
    for (const crossed of level.pools) {
      const { left, top, width, role } = crossed
      const end = left + width
      const free = (from, to) =>
        !level.floors.some(
          (floor) =>
            floor.left < to &&
            floor.left + floor.width > from &&
            floor.top < top &&
            floor.top + floor.depth > top - 46,
        )
      const lies = (from, to) =>
        level.floors.some(
          (floor) => floor.top === top && floor.left <= from && floor.left + floor.width >= to,
        )
      // Only where both shores are level and long enough for the crate and the one who pushes it.
      if (!free(left - 90, end + 90) || !lies(left - 90, end + 90)) continue
      const alone = {
        ...level,
        pools: [crossed],
        gates: [],
        pads: [],
        platforms: [],
        balls: [],
        slopes: [],
        lifts: [],
      }
      for (const way of [1, -1]) {
        const state = begin({ ...alone, crates: [{ left: way > 0 ? left - 30 : end + 30, top }] })
        const [crate] = state.crates
        const still = { horizontal: 0, velocity: 0, grounded: true, top }
        Object.assign(state.players[role % 2], still, { left: crate.left - way * 45 })
        Object.assign(state.players[1 - (role % 2)], { left: 30, top: 30, velocity: 0 })
        let deepest = 0
        const settle = waders()
        for (let tick = 0; tick < 900 && (way > 0 ? crate.left < end + 24 : crate.left > left - 24); tick++) {
          const keys = way > 0 ? 2 : 1
          advance(alone, state, role % 2 ? [0, keys] : [keys, 0])
          state.dead = -1
          deepest = Math.max(deepest, settle(alone, state, tick / 60).crates[0].fall)
        }
        assert.ok(
          way > 0 ? crate.left >= end + 24 : crate.left <= left - 24,
          `${level.id} stuck at ${crate.left}`,
        )
        assert.equal(deepest, poolDepth)
        assert.equal(settle(alone, state, 100).crates[0].fall, 0)
        tried++
      }
    }
  }
  assert.ok(tried > 3, tried + ' pools')
})
