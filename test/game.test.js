import test from 'node:test'
import assert from 'node:assert/strict'
import { levels } from './first-levels.js'
import {
  advance,
  begin,
  finishDuration,
  speed,
  actorHeight,
  elapsed,
  leverCatch,
  leverDuration,
  leverStrike,
  plateDwell,
  plateTravel,
  plateHeight,
  plateEdge,
  predict,
  poolDepth,
} from '../public/physics.js'
test('every path has a floor, two exits and working mechanisms', () => {
  assert.equal(levels.length, 32)
  for (const level of levels) {
    assert.equal(
      level.kind === 'gem',
      level.gems.some((gem) => gem.role === 2),
    )
    assert.equal(level.exits.length, 2)
    assert.equal(level.spawns.length, 2)
    for (const gate of level.gates) assert.ok(level.pads.some((pad) => pad.channel === gate.channel))
    for (const spot of [...level.pads, ...level.exits, ...level.spawns, ...level.gates, ...level.pools]) {
      assert.ok(
        level.floors.some(
          (floor) =>
            floor.top === spot.top &&
            floor.left <= spot.left &&
            floor.left + floor.width >= spot.left + (spot.width || 0),
        ),
        level.name,
      )
    }
  }
})
test('only your own element is safe, poison always ends a run', () => {
  const level = levels[0]
  for (const pool of level.pools)
    for (const role of [0, 1]) {
      const state = begin(level)
      Object.assign(state.players[role], { left: pool.left + 30, top: pool.top })
      advance(level, state, [0, 0])
      assert.equal(state.dead, pool.role === role ? -1 : role)
    }
})
test('pressure releases when you leave but the lever stays latched', () => {
  const level = levels[1],
    state = begin(level)
  for (const [spot, active] of [
    [level.pads[0], 1],
    [level.spawns[0], 0],
    // The handle leans to the left, so its tip is where it can be pushed.
    [{ ...level.pads[1], left: level.pads[1].left - 30 }, 1],
    [level.spawns[0], 1],
  ]) {
    Object.assign(state.players[0], spot, { face: 1 })
    for (let frame = 0; frame < (spot.lever ? leverCatch : plateDwell + plateTravel); frame++)
      advance(level, state, [spot.lever ? 2 : 0, 0])
    assert.equal(state.active, active)
  }
})
test('a white crystal is compulsory for both doors to finish', () => {
  const level = levels[6],
    state = begin(level)
  state.players.forEach((player, role) => Object.assign(player, level.exits[role]))
  advance(level, state, [0, 0])
  assert.equal(state.rank, '')
  state.found = 1
  advance(level, state, [0, 0])
  assert.equal(state.finishedAt, 2)
  assert.equal(state.rank, '')
  for (let tick = 0; tick < finishDuration; tick++) {
    if (tick === 24) assert.ok(state.players.every((player) => player.door === 1))
    advance(level, state, [2, 1])
    assert.equal(elapsed(state), 2)
  }
  assert.ok(state.players.every((player) => player.door === 0))
  assert.equal(state.rank, 'A')
})
test('running builds speed over several strides, coasts, stops and turns', () => {
  const level = levels[0],
    state = begin(level),
    runner = state.players[0]
  for (let tick = 0; tick < 40; tick++) {
    const before = runner.horizontal
    advance(level, state, [2, 0])
    if (tick < 30) assert.ok(runner.horizontal > before)
    if (!tick) assert.ok(runner.horizontal < speed / 10)
    if (tick === 19) assert.ok(runner.horizontal < speed * 0.6)
  }
  assert.equal(runner.horizontal, speed)
  advance(level, state, [0, 0])
  assert.ok(runner.horizontal < speed && runner.horizontal > 0)
  for (let tick = 0; tick < 6; tick++) advance(level, state, [0, 0])
  assert.equal(runner.horizontal, 0)
  for (let tick = 0; tick < 8; tick++) advance(level, state, [2, 1])
  advance(level, state, [1, 0])
  assert.ok(runner.horizontal > 0)
  for (let tick = 0; tick < 6; tick++) advance(level, state, [1, 0])
  assert.ok(runner.horizontal < 0)
})

test('a jump hits the underside, stops and falls earlier than a clear jump', () => {
  const level = levels[0],
    state = begin(level),
    [low, free] = state.players
  low.left = 230
  const ceiling = level.floors.find((floor) => floor.top < low.top && floor.left <= low.left)
  Object.assign(free, level.exits[1])
  const initial = free.top
  let hit = false,
    highest = initial
  for (let tick = 0; tick < 115; tick++) {
    advance(level, state, tick ? [0, 0] : [4, 4])
    highest = Math.min(highest, free.top)
    assert.ok(low.top - actorHeight >= ceiling.top + ceiling.depth)
    if (low.bump === 11) {
      hit = true
      assert.equal(low.top - actorHeight, ceiling.top + ceiling.depth)
      assert.equal(low.velocity, 0)
      assert.ok(free.velocity < 0)
    }
    assert.equal(free.bump, 0)
  }
  assert.ok(hit && low.grounded && free.grounded)
  assert.ok(initial - highest > 100)
})

test('lever reacts once per push, keeps the gate open for a partner and reverses on return', () => {
  const level = levels[0],
    state = begin(level),
    [hero, partner] = state.players,
    lever = level.pads[0]
  const run = (steps, keys = [0, 0]) => {
    for (let tick = 0; tick < steps; tick++) advance(level, state, keys)
  }
  Object.assign(hero, { top: lever.top, left: lever.left + 46 })
  run(1, [1, 0])
  assert.ok(hero.shove > 0 && state.switches[0] > 0.96 && state.switches[0] < 1)
  assert.equal(state.gates[0], 0)
  run(leverCatch - 1, [1, 0])
  assert.equal(state.active, 1)
  assert.ok(state.gates[0] > 0 && state.gates[0] < 1)
  run(35)
  assert.equal(state.gates[0], 1)
  assert.equal(state.switches[0], -1)
  assert.equal(hero.shove, 0)
  // The way on leads over the handle and down behind its tip.
  run(100, [1, 0])
  assert.ok(hero.grounded && hero.top === lever.top && hero.left < lever.left - 40)
  run(8)
  // From the foot the partner only climbs, the lever does not react.
  Object.assign(partner, { top: lever.top, left: lever.left + 70 })
  run(56, [0, 1])
  assert.equal(state.active, 1)
  assert.equal(state.leverTicks[0], leverDuration)
  assert.ok(partner.top < lever.top)
  for (let tick = 0; tick < 60 && state.drivers[0] < 0; tick++) run(1, [2, 0])
  assert.equal(state.drivers[0], 0)
  assert.equal(state.active, 1)
  run(leverCatch + 7, [2, 0])
  assert.equal(state.active, 0)
  assert.ok(state.gates[0] > 0 && state.gates[0] < 1)
  run(35)
  assert.equal(state.gates[0], 0)
  assert.equal(state.switches[0], 1)
})

test('an exit only opens for its own player and slides shut when they leave', () => {
  const level = levels[0],
    state = begin(level),
    [hero, partner] = state.players
  Object.assign(partner, level.exits[0])
  advance(level, state, [0, 0])
  assert.equal(hero.door, 0)
  assert.equal(partner.door, 0)
  Object.assign(hero, level.exits[0])
  advance(level, state, [0, 0])
  assert.ok(hero.door > 0 && hero.door < 1)
  for (let tick = 0; tick < 28; tick++) advance(level, state, [0, 0])
  assert.equal(hero.door, 1)
  for (let tick = 0; tick < 60; tick++) advance(level, state, [1, 0])
  assert.equal(hero.door, 0)
  assert.equal(state.finishedAt, 0)
})

test('the gate blocks a runner until there is headroom and closing pushes them back out', () => {
  const level = levels[0]
  const state = begin(level)
  const [runner, partner] = state.players
  const gate = level.gates[0]
  Object.assign(runner, { top: gate.top, left: gate.left - 28 })
  advance(level, state, [2, 0])
  assert.equal(runner.left, gate.left - 28)
  Object.assign(partner, level.pads[0], { face: -1, left: level.pads[0].left + 46 })
  for (let tick = 1; tick < leverCatch; tick++) advance(level, state, [2, 1])
  for (let tick = 0; tick < 8; tick++) advance(level, state, [2, 1])
  assert.equal(runner.left, gate.left - 28)
  advance(level, state, [2, 0])
  assert.ok(runner.left > gate.left - 28)
  Object.assign(partner, level.spawns[1])
  for (let tick = 0; tick < leverDuration; tick++) advance(level, state, [0, 0])
  advance(level, state, [0, 0])
  Object.assign(partner, { left: level.pads[0].left - 46, top: gate.top })
  for (let tick = 0; tick < 30; tick++) advance(level, state, [0, 2])
  assert.equal(state.active, 0)
  for (let tick = 0; tick < 30; tick++) advance(level, state, [0, 0])
  assert.equal(state.gates[0], 0)
  for (let tick = 0; tick < 85; tick++) advance(level, state, [2, 0])
  assert.equal(runner.left, gate.left - 28)
  assert.equal(state.gates[0], 0)
})

test('both lever stops are stable and the handle recoils after hitting its stop', () => {
  for (const level of levels) {
    const state = begin(level)
    for (const [index, pad] of level.pads.entries()) {
      if (!pad.lever) continue
      assert.equal(Math.abs(state.switches[index]), 1)
      assert.equal(state.levers[index], state.switches[index])
    }
  }
  const level = levels[0],
    state = begin(level)
  Object.assign(state.players[0], level.pads[0], { face: -1, left: level.pads[0].left + 30 })
  const angles = [state.switches[0]]
  for (let frame = 1; frame <= leverDuration + 10; frame++) {
    advance(level, state, [1, 0])
    angles.push(state.switches[0])
    assert.equal(state.active, frame < leverCatch ? 0 : 1)
  }
  assert.ok(angles[0] - angles[1] < angles[leverStrike - 1] - angles[leverStrike])
  assert.equal(angles[leverStrike], -1)
  assert.ok(angles[leverStrike + 2] > -1)
  assert.ok(angles.slice(leverDuration).every((a) => a === -1))
})

test('matching pools immerse the feet gradually and jumping clears the surface', () => {
  const level = levels[0]
  for (const role of [0, 1]) {
    const pool = level.pools.find((p) => p.role === role)
    const state = begin(level)
    const body = state.players[role]
    Object.assign(body, { left: pool.left + pool.width / 2, top: pool.top })
    advance(level, state, [0, 0])
    assert.ok(body.depth > 0 && body.depth < poolDepth)
    for (let tick = 0; tick < 12; tick++) advance(level, state, [0, 0])
    assert.equal(body.depth, poolDepth)
    assert.equal(level.pools[body.pool], pool)
    for (let tick = 0; tick < 4; tick++) advance(level, state, role ? [0, 4] : [4, 0])
    assert.equal(body.pool, -1)
    assert.equal(body.depth, 0)
    assert.ok(!body.grounded && state.dead === -1)
  }
})

test('the lever absorbs momentum, only restrains its driver and springs back on release', () => {
  const level = levels[0],
    pad = level.pads[0],
    state = begin(level)
  const [driver, other] = state.players
  Object.assign(driver, { left: pad.left + 46, top: pad.top, horizontal: -speed, face: -1 })
  Object.assign(other, { left: pad.left + 46, top: pad.top, horizontal: -speed, face: -1 })
  const start = driver.left
  for (let i = 0; i < 12; i++) advance(level, state, [1, 1])
  assert.ok(start - driver.left < 13 && driver.strain > 0.75)
  assert.ok(Math.abs(start - other.left - 12 * speed) < 0.001)
  assert.equal(other.strain, 0)
  assert.equal(state.active, 0)
  for (let i = 0; i < 16; i++) advance(level, state, [2, 0])
  assert.equal(state.switches[0], pad.rest)
  assert.equal(state.active, 0)
  assert.equal(driver.strain, 0)
  assert.equal(state.drivers[0], -1)
})

test('climbing the bevel slows a runner, then the switch waits for sustained weight', () => {
  for (const side of [-1, 1]) {
    const level = levels[1],
      pad = level.pads[0],
      state = begin(level),
      hero = state.players[0]
    Object.assign(hero, {
      left: pad.left + side * (plateEdge - 1),
      top: pad.top,
      horizontal: -side * speed,
      face: -side,
    })
    const input = side === 1 ? 1 : 2
    for (let i = 0; i < 10; i++) advance(level, state, [input, 0])
    assert.ok(Math.abs(hero.horizontal) < speed * 0.4)
    assert.ok(hero.top < pad.top && hero.top > pad.top - plateHeight && hero.slope > 0)
    assert.equal(state.loads[0], 0)
    for (let i = 0; i < 20 && Math.abs(hero.left - pad.left) > 16; i++) advance(level, state, [input, 0])
    assert.equal(hero.top, pad.top - plateHeight)
    for (let i = 0; i < plateDwell; i++) advance(level, state, [0, 0])
    assert.equal(state.switches[0], 0)
    for (let i = 0; i < plateTravel / 2; i++) advance(level, state, [0, 0])
    assert.ok(state.switches[0] > 0 && state.switches[0] < 1 && hero.load > 0)
    assert.equal(state.active, 0)
    for (let i = 0; i < plateTravel / 2; i++) advance(level, state, [0, 0])
    assert.equal(state.active, 1)
    assert.equal(hero.top, pad.top - 4)
    for (let i = 0; i < 14; i++) advance(level, state, [4, 0])
    assert.equal(state.active, 0)
    assert.equal(state.switches[0], 0)
  }
})

test('a glancing touch or a brief landing does not press the plate', () => {
  const level = levels[1],
    pad = level.pads[0],
    state = begin(level),
    hero = state.players[0]
  Object.assign(hero, { left: pad.left - 21, top: pad.top })
  for (let i = 0; i < 28; i++) advance(level, state, [0, 0])
  assert.equal(state.switches[0], 0)
  hero.left = pad.left
  for (let i = 0; i < 4; i++) advance(level, state, [0, 0])
  for (let i = 0; i < 10; i++) advance(level, state, [4, 0])
  assert.equal(state.loads[0], 0)
  assert.equal(state.gates[0], 0)
})

test('client prediction and authoritative resistance agree for levers and buttons', () => {
  for (const id of [0, 1]) {
    const level = levels[id],
      state = begin(level),
      pad = level.pads[0]
    Object.assign(state.players[0], { left: pad.left + 48, top: pad.top, face: -1, horizontal: -speed })
    const copy = structuredClone(state)
    for (let i = 0; i < 60; i++) {
      const input = id === 1 && i > 28 ? 0 : 1
      advance(level, state, [input, 0])
      predict(level, copy, 0, input)
      assert.equal(copy.players[0].left, state.players[0].left)
      assert.equal(copy.players[0].top, state.players[0].top)
      assert.equal(copy.switches[0], state.switches[0])
    }
  }
})

test('a released handle pushes its driver back before returning to rest', () => {
  const level = levels[0],
    pad = level.pads[0],
    state = begin(level)
  const driver = state.players[1]
  Object.assign(driver, { left: pad.left + 59, top: pad.top, horizontal: -speed, face: -1 })
  for (let i = 0; i < 15; i++) advance(level, state, [0, 1])
  const closest = driver.left
  for (let i = 0; i < 10; i++) advance(level, state, [0, 0])
  assert.ok(driver.left - closest > 6)
  assert.equal(state.switches[0], pad.rest)
  assert.equal(state.latches, 0)
})

test('a crate also settles on the raised face before opening the gate', () => {
  const level = levels[3],
    state = begin(level),
    crate = state.crates[0]
  crate.left = crate.limit
  for (let i = 0; i < plateDwell; i++) advance(level, state, [0, 0])
  assert.equal(crate.rise, plateHeight)
  assert.equal(state.active, 0)
  for (let i = 0; i < plateTravel; i++) advance(level, state, [0, 0])
  assert.equal(crate.rise, 4)
  assert.equal(state.active, 1)
})

test('both elements accelerate gradually to the same steady pace in either direction', () => {
  const level = { ...levels[0], pools: [], pads: [], gates: [], crates: [] }
  const state = begin(level)
  state.players[0].left = 300
  state.players[1].left = 700
  for (let i = 0; i < 60; i++) advance(level, state, [2, 1])
  const [fire, water] = state.players
  const runup = fire.left - 300
  assert.ok(runup > 93 && runup < 101)
  assert.ok(Math.abs(700 - water.left - runup) < 0.001)
  const start = fire.left
  for (let i = 0; i < 60; i++) advance(level, state, [2, 1])
  assert.ok(Math.abs(fire.left - start - 135) < 0.001)
  assert.equal(water.horizontal, -fire.horizontal)
})
const embedded = (level, body) =>
  level.floors.some(
    (floor) =>
      body.left > floor.left + 1 &&
      body.left < floor.left + floor.width - 1 &&
      body.top > floor.top + 3 &&
      body.top - actorHeight < floor.top + floor.depth - 3,
  )
test('a rising lift slides its rider clear of the ledge above instead of through it', () => {
  let rides = 0
  for (const level of levels) {
    for (const lift of level.lifts) {
      for (const offset of [-11, -6, 0, 6, lift.width / 2, lift.width - 6, lift.width, lift.width + 11]) {
        for (const keys of [0, 1, 2]) {
          const state = begin(level)
          const rider = state.players[0]
          Object.assign(state.players[1], level.exits[1])
          Object.assign(rider, { left: lift.left + offset, top: lift.top })
          if (rider.left < 16 || rider.left > 1184 || embedded(level, rider)) continue
          rides++
          for (let tick = 0; tick < 130 && state.dead < 0; tick++) {
            const before = rider.left
            // Settle first, then lean towards either side during the whole ascent.
            advance(level, state, [tick < 32 ? 0 : keys, 0])
            assert.ok(!embedded(level, rider), `level ${level.id}, offset ${offset}, keys ${keys}, tick ${tick}`)
            assert.ok(Math.abs(rider.left - before) < 6)
          }
        }
      }
    }
  }
  assert.ok(rides > 100)
})
test('a lift with a ceiling above it lets go of the rider', () => {
  const level = {
    ...levels[0],
    pads: [],
    gates: [],
    pools: [],
    crates: [],
    floors: [
      { left: 0, top: 640, width: 1200, depth: 40 },
      { left: 300, top: 480, width: 500, depth: 30 },
    ],
    lifts: [{ left: 450, width: 130, top: 638 }],
  }
  const state = begin(level)
  Object.assign(state.players[1], { left: 60, top: 640 })
  const rider = Object.assign(state.players[0], { left: 515, top: 638 })
  for (let tick = 0; tick < 240; tick++) {
    advance(level, state, [0, 0])
    assert.ok(rider.top - actorHeight >= 510 - 0.01)
  }
  assert.equal(state.dead, -1)
  assert.ok(rider.grounded)
})
test('a sinking crate leaves its rider on the ledge beside it', () => {
  const level = {
    ...levels[0],
    pads: [],
    gates: [],
    pools: [],
    lifts: [],
    floors: [
      { left: 0, top: 640, width: 1200, depth: 40 },
      { left: 646, top: 252, width: 300, depth: 30 },
    ],
    crates: [{ left: 620, top: 270 }],
  }
  const state = begin(level)
  Object.assign(state.players[1], { left: 60, top: 640 })
  const rider = Object.assign(state.players[0], { left: 648, top: 224 })
  for (let tick = 0; tick < 200; tick++) {
    advance(level, state, [0, 0])
    assert.ok(!embedded(level, rider))
  }
  assert.equal(rider.top, 252)
})
test('a sinking lift leaves its rider on a ledge that shares the footing', () => {
  const level = {
    ...levels[0],
    pads: [],
    gates: [],
    pools: [],
    crates: [],
    floors: [
      { left: 0, top: 640, width: 1200, depth: 40 },
      { left: 600, top: 560, width: 300, depth: 30 },
    ],
    lifts: [{ left: 460, width: 140, top: 638 }],
  }
  const state = begin(level)
  Object.assign(state.players[1], { left: 60, top: 640 })
  state.ticks = 120
  const rider = Object.assign(state.players[0], { left: 595, top: 638 - 60 * 2.36 })
  for (let tick = 0; tick < 100; tick++) advance(level, state, [0, 0])
  assert.equal(rider.top, 560)
})
