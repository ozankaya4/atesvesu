import test from 'node:test'
import assert from 'node:assert/strict'
import { levels } from '../public/levels.js'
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
    [level.pads[1], 1],
    [level.spawns[0], 1],
  ]) {
    Object.assign(state.players[0], spot, { face: 1 })
    for (let frame = 0; frame < (spot.lever ? leverCatch : 1); frame++) advance(level, state, [0, 0])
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
  for (let tick = 0; tick < 8; tick++) advance(level, state, [2, 0])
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
  for (let tick = 0; tick < 60; tick++) {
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
  Object.assign(hero, { top: lever.top, left: lever.left + 25 })
  run(1)
  assert.ok(hero.shove > 0 && state.switches[0] > 0.96 && state.switches[0] < 1)
  assert.equal(state.gates[0], 0)
  run(leverCatch - 1)
  assert.equal(state.active, 1)
  assert.ok(state.gates[0] > 0 && state.gates[0] < 1)
  run(35)
  assert.equal(state.gates[0], 1)
  assert.equal(state.switches[0], -1)
  assert.equal(hero.shove, 0)
  run(25, [1, 0])
  Object.assign(partner, { top: lever.top, left: lever.left + 70 })
  run(36, [0, 1])
  assert.equal(state.active, 1)
  run(36, [2, 0])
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
  for (let tick = 0; tick < 40; tick++) advance(level, state, [1, 0])
  assert.equal(hero.door, 0)
  assert.equal(state.finishedAt, 0)
})

test('the gate blocks a runner until there is headroom and cannot close on them', () => {
  const level = levels[0]
  const state = begin(level)
  const [runner, partner] = state.players
  const gate = level.gates[0]
  Object.assign(runner, { top: gate.top, left: gate.left - 28 })
  advance(level, state, [2, 0])
  assert.equal(runner.left, gate.left - 28)
  Object.assign(partner, level.pads[0], { face: -1 })
  for (let tick = 1; tick < leverCatch; tick++) advance(level, state, [2, 0])
  for (let tick = 0; tick < 8; tick++) advance(level, state, [2, 0])
  assert.equal(runner.left, gate.left - 28)
  advance(level, state, [2, 0])
  assert.ok(runner.left > gate.left - 28)
  Object.assign(partner, level.spawns[1])
  for (let tick = 0; tick < leverDuration; tick++) advance(level, state, [0, 0])
  advance(level, state, [0, 0])
  Object.assign(partner, { left: level.pads[0].left - 25, top: gate.top })
  for (let tick = 0; tick < 30; tick++) advance(level, state, [0, 0])
  assert.equal(state.active, 0)
  assert.equal(state.gates[0], 1)
  for (let tick = 0; tick < 60; tick++) advance(level, state, [2, 0])
  assert.ok(runner.left > gate.left + 28)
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
  Object.assign(state.players[0], level.pads[0], { face: -1 })
  const angles = [state.switches[0]]
  for (let frame = 1; frame <= leverDuration + 10; frame++) {
    advance(level, state, [0, 0])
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
