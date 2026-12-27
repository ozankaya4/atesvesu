// Plays a level with ordinary key presses. Shared by the tests of the drawn levels.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { levels } from '../public/levels.js'
import { normalize } from '../admin/model.js'
import { begin, advance, actorHeight, actorRadius, finishDuration } from '../public/physics.js'

export const design = (id) =>
  normalize(JSON.parse(readFileSync(new URL('designs/' + id + '.json', import.meta.url))), levels[id - 1])

export function player(level) {
  const state = begin(level)
  const inputs = []
  const place = (role) =>
    role + ' at ' + state.players[role].left.toFixed(1) + ',' + state.players[role].top.toFixed(1)
  function tick(keys) {
    inputs.push(keys)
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
  function go(role, target, jumps = [], airborne = false) {
    const actor = state.players[role]
    const pending = [...jumps]
    for (let time = 0; time < 900; time++) {
      if (state.finishedAt) return
      const distance = target - actor.left
      const direction = Math.sign(distance)
      if (!pending.length && airborne && Math.abs(distance) < 6) return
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
  // Rehearse a jump on a copy and set off at the first moment that lands on the spot.
  // With a run-up the player keeps walking while waiting for that moment.
  function leap(role, direction, landing, runUp = false, patience = 900) {
    const steer = direction > 0 ? 2 : 1
    const lands = (hold) => {
      const copy = structuredClone(state)
      for (let time = 0; time < 170; time++) {
        const keys = (time < hold ? steer : 0) | (time ? 0 : 4)
        advance(level, copy, role ? [0, keys] : [keys, 0])
        if (copy.dead >= 0) return false
        const actor = copy.players[role]
        if (time > 20 && actor.grounded)
          return (
            actor.left > landing[0] &&
            actor.left < landing[1] &&
            Math.abs(actor.top - landing[2]) < (landing[3] || 1)
          )
      }
      return false
    }
    for (let time = 0; time < patience; time++) {
      const hold = [120, 100, 80, 60, 45, 30].find(lands)
      if (hold) {
        for (let tick = 0; tick < 170; tick++) {
          press(role, (tick < hold ? steer : 0) | (tick ? 0 : 4))
          if (tick > 20 && state.players[role].grounded) return
        }
      }
      press(role, runUp ? steer : 0)
    }
    assert.fail('no jump for ' + place(role) + ' to ' + landing)
  }
  // Hold a direction until something is true.
  function until(role, keys, done, patience = 900) {
    for (let time = 0; time < patience; time++) {
      if (done(state.players[role])) return
      press(role, keys)
    }
    assert.fail('waited too long for ' + place(role))
  }
  function finish() {
    for (let time = 0; time < finishDuration + 60 && !state.rank; time++) advance(level, state, [0, 0])
    assert.ok(state.rank, 'unfinished ' + place(0) + ' ' + place(1))
    const left = level.gems.filter((gem, index) => !(state.found & (1 << index)))
    assert.deepEqual(left, [])
  }
  return { state, inputs, tick, go, wait, press, leap, until, finish }
}
