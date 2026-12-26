import test from 'node:test'
import assert from 'node:assert/strict'
import { levels } from '../public/levels.js'
import { advance, begin, finishDuration, speed, actorHeight, elapsed } from '../public/physics.js'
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
    Object.assign(state.players[0], spot)
    advance(level, state, [0, 0])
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
  for (let tick = 0; tick < 24; tick++) {
    const before = runner.horizontal
    advance(level, state, [2, 0])
    if (tick < 18) assert.ok(runner.horizontal > before)
    if (!tick) assert.ok(runner.horizontal < speed / 2)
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
  assert.ok(hero.shove > 0 && state.switches[0] < 0 && state.switches[0] > -1)
  assert.ok(state.gates[0] > 0 && state.gates[0] < 1)
  run(35)
  assert.equal(state.gates[0], 1)
  assert.equal(state.switches[0], -1)
  assert.equal(hero.shove, 0)
  run(25, [1, 0])
  Object.assign(partner, { top: lever.top, left: lever.left + 70 })
  run(36, [0, 1])
  assert.equal(state.active, 1)
  run(21, [2, 0])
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
  Object.assign(partner, level.pads[0])
  for (let tick = 0; tick < 8; tick++) advance(level, state, [2, 0])
  assert.equal(runner.left, gate.left - 28)
  advance(level, state, [2, 0])
  assert.ok(runner.left > gate.left - 28)
  Object.assign(partner, level.spawns[1])
  advance(level, state, [0, 0])
  Object.assign(partner, { left: level.pads[0].left + 25, top: gate.top })
  for (let tick = 0; tick < 30; tick++) advance(level, state, [0, 0])
  assert.equal(state.active, 0)
  assert.equal(state.gates[0], 1)
  for (let tick = 0; tick < 60; tick++) advance(level, state, [2, 0])
  assert.ok(runner.left > gate.left + 28)
  assert.equal(state.gates[0], 0)
})
