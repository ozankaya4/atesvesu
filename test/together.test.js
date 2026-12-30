import { test } from 'node:test'
import assert from 'node:assert/strict'
import { begin, advance } from '../public/physics.js'

const spot = (left) => ({ left, top: 600 })
function hall(crates, starts, ramps = []) {
  return {
    id: 99,
    name: '',
    par: 100,
    kind: '',
    floors: [{ left: 0, top: 600, width: 1200, depth: 40 }],
    ramps,
    pools: [],
    pads: [],
    gates: [],
    lifts: [],
    platforms: [],
    crates: crates.map(spot),
    spawns: starts.map((left) => ({ ...spot(left), face: 1 })),
    exits: [spot(1100), spot(1150)],
    gems: [],
  }
}
// How far the first crate has come after so many ticks.
function pushed(level, keys, ticks = 240) {
  const state = begin(level)
  const from = state.crates[0].left
  for (let tick = 0; tick < ticks; tick++) advance(level, state, keys)
  return Math.abs(state.crates[0].left - from)
}

test('two who push a crate together are clearly faster than one', () => {
  for (const [starts, keys] of [
    [[500, 530], 2],
    [[561, 562], 2],
    [[700, 640], 1],
  ]) {
    const level = hall([600], starts)
    const alone = Math.max(pushed(level, [keys, 0]), pushed(level, [0, keys]))
    const both = pushed(level, [keys, keys])
    assert.ok(both > alone * 1.3, both + ' against ' + alone)
  }
})
test('a crate that two push stays at their hands all the way', () => {
  const level = hall([300], [200, 230])
  const state = begin(level)
  for (let tick = 0; tick < 300; tick++) {
    advance(level, state, [2, 2])
    if (tick > 60)
      for (const { left } of state.players) assert.ok(state.crates[0].left - left < 38.01, 'tick ' + tick)
  }
})
test('two also push a row of crates faster than one, and against each other nothing moves', () => {
  const row = hall([300, 346], [200, 230])
  assert.ok(pushed(row, [2, 2]) > pushed(row, [2, 0]) * 1.25)
  assert.ok(pushed(hall([300], [262, 338]), [2, 1]) < 0.01)
})
