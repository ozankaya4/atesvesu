import test from 'node:test'
import assert from 'node:assert/strict'
import { levels } from '../public/levels.js'
import { advance, begin } from '../public/physics.js'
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
  assert.equal(state.rank, 'A')
})
