// Ozan's own designs, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { levels } from '../public/levels.js'
import { normalize, validate } from '../admin/model.js'
import { begin, advance, actorHeight, actorRadius, finishDuration } from '../public/physics.js'

const design = (id) =>
  normalize(JSON.parse(readFileSync(new URL('designs/' + id + '.json', import.meta.url))), levels[id - 1])

function player(level) {
  const state = begin(level)
  const place = (role) =>
    role + ' at ' + state.players[role].left.toFixed(1) + ',' + state.players[role].top.toFixed(1)
  function tick(keys) {
    advance(level, state, keys)
    for (const actor of state.players) {
      // The middle of the foot carries the weight on a ramp, so only the outline may touch its corners.
      const sloping = level.ramps.some(
        (ramp) => actor.left > ramp.left - actorRadius && actor.left < ramp.left + ramp.width + actorRadius,
      )
      const reach = sloping ? 0 : actorRadius
      const inside = level.floors.find(
        (floor) =>
          actor.left + reach > floor.left + 0.02 &&
          actor.left - reach < floor.left + floor.width - 0.02 &&
          actor.top > floor.top + 0.02 &&
          actor.top - actorHeight < floor.top + floor.depth - 0.02,
      )
      assert.ok(!inside, 'inside stone ' + place(0) + ' ' + place(1) + ' ' + JSON.stringify(inside))
    }
    assert.ok(state.dead < 0, 'lost ' + place(Math.max(0, state.dead)))
  }
  const press = (role, keys) => tick(role ? [0, keys] : [keys, 0])
  // Walk to a position. Jump at each of the given take-off points on the way.
  function go(role, target, jumps = []) {
    const actor = state.players[role]
    const pending = [...jumps]
    for (let time = 0; time < 900; time++) {
      if (state.finishedAt) return
      const distance = target - actor.left
      const direction = Math.sign(distance)
      if (!pending.length && actor.grounded && Math.abs(distance) < 4) return wait(12)
      let keys = Math.abs(distance) < 3 ? 0 : direction > 0 ? 2 : 1
      if (pending.length && actor.grounded && (actor.left - pending[0]) * direction >= -2) {
        keys |= 4
        pending.shift()
      }
      press(role, keys)
    }
    assert.fail('blocked ' + place(role) + ' on the way to ' + target)
  }
  function wait(ticks) {
    for (let time = 0; time < ticks; time++) tick([0, 0])
  }
  return { state, go, wait, press }
}

test('design 1 can be finished with every gem', () => {
  const level = design(1)
  assert.deepEqual(validate(level), [])
  const { state, go, wait } = player(level)
  const [fire, water] = state.players
  // Each crosses the pool of the other and climbs the right-hand block.
  go(0, 1075, [790])
  go(0, 1150, [1075])
  go(1, 1040, [545])
  go(0, 1000, [1125])
  go(1, 1150, [1075])
  go(0, 640, [885])
  go(1, 1000, [1125])
  go(1, 640, [885])
  // The lever brings the left platform down for both.
  go(0, 215)
  wait(90)
  assert.equal(state.platforms[0].offset, 84)
  go(0, 60, [150])
  go(0, 325, [100])
  go(1, 60, [150])
  go(1, 200, [100])
  // Fire holds the first button while Water rides up and holds the second.
  wait(70)
  assert.equal(state.platforms[1].offset, 76)
  go(1, 1130, [290, 1035])
  go(0, 420)
  wait(90)
  assert.equal(water.top, 275)
  go(1, 969, [1090])
  wait(70)
  go(0, 1130, [1035])
  go(1, 900)
  wait(90)
  assert.equal(fire.top, 275)
  go(0, 1030, [1090])
  // The crate becomes a step up to the left wall.
  go(1, 780)
  const [crate] = state.crates
  for (let time = 0; time < 900 && crate.left > 190; time++) advance(level, state, [0, 1])
  assert.ok(crate.left <= 190 && crate.top === 250, 'crate at ' + crate.left + ',' + crate.top)
  for (const role of [1, 0]) {
    go(role, 260)
    go(role, 189, [250])
    go(role, 44, [180])
  }
  for (const role of [1, 0]) go(role, 350, [160])
  go(0, 334, [350])
  go(1, 1144)
  go(0, 1030)
  for (let time = 0; time < finishDuration && !state.rank; time++) advance(level, state, [0, 0])
  assert.ok(state.rank)
  assert.equal(state.found, (1 << level.gems.length) - 1)
})
