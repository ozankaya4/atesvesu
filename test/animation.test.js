import { test } from 'node:test'
import assert from 'node:assert/strict'
import { footPose } from '../public/puppet/stride.js'
import { begin, advance, speed } from '../public/physics.js'
import { levels } from './first-levels.js'

test('paws plant on a fixed world point and lift on opposite strides in either direction', () => {
  for (const face of [-1, 1]) {
    const level = levels[0],
      state = begin(level),
      runner = state.players[0]
    Object.assign(runner, { face, left: 330, horizontal: speed * face })
    const paw = () => runner.left + face * footPose(runner, true, true).x
    const start = paw()
    for (let i = 0; i < 6; i++) {
      advance(level, state, [face > 0 ? 2 : 1, 0])
      assert.equal(footPose(runner, true, true).lift, 0)
      assert.ok(Math.abs(paw() - start) < 0.001)
      assert.ok(footPose(runner, false, true).lift > 0)
    }
    for (let i = 0; i < 6; i++) advance(level, state, [face > 0 ? 2 : 1, 0])
    assert.ok(footPose(runner, true, true).lift > 0)
    assert.equal(footPose(runner, false, true).lift, 0)
  }
})

test('jumping freezes the stride and changes the pose from tuck to landing', () => {
  const level = levels[0],
    state = begin(level),
    runner = state.players[0]
  advance(level, state, [6, 0])
  const up = footPose(runner, true, true)
  for (let i = 0; i < 77; i++) advance(level, state, [2, 0])
  const down = footPose(runner, true, true)
  assert.equal(runner.distance, 0)
  assert.ok(up.lift > down.lift && up.x < down.x)
})
