import { test } from 'node:test'
import assert from 'node:assert/strict'
import { begin, advance } from '../public/physics.js'
import { designs } from '../public/designs.js'

// What advance() remembers of a level must never outlive a change to it. A copy has nothing remembered.
const change = [
  (level) => (level.floors[0].top += 6),
  (level) => level.floors.push({ left: 300, top: 300, width: 200, depth: 30 }),
  (level) => level.floors.reverse(),
  (level) => (level.floors = level.floors.slice(1)),
  (level) => level.ramps?.splice(0, 1),
  (level) => (level.ramps = [...(level.ramps || []), { left: 500, top: 420, end: 470, width: 90 }]),
  (level) => level.ramps && (level.ramps.at(-1).end -= 14),
]
test('a level that is changed during play is played as it is now', () => {
  let random = 5
  const next = (most) => (random = (random * 16807) % 2147483647) % most
  for (const id of [4, 7, 17, 22, 31, 32]) {
    const level = structuredClone(designs[id - 1])
    let state = begin(level)
    let keys = [2, 1]
    for (let tick = 0; tick < 1400; tick++) {
      if (tick % 200 === 199) change[(tick - 199) / 200](level)
      if (tick % 23 === 0) keys = [next(8), next(8)]
      const fresh = structuredClone(state)
      advance(structuredClone(level), fresh, keys)
      advance(level, state, keys)
      assert.deepEqual(state, fresh, `level ${id}, tick ${tick}`)
      if (state.dead >= 0 || state.rank) state = begin(level)
    }
  }
})
