// The bridge at the top of the second drawn level.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const top = 99
const put = (actor, left) => Object.assign(actor, { left, top, horizontal: 0, velocity: 0, grounded: true })

test('the upper buttons of design 2 only slide the bridge out, the lower ones only open the gate', () => {
  const level = design(2)
  assert.deepEqual(validate(level), [])
  const [bridge] = level.platforms
  assert.equal(level.pads.length, 4)
  for (const pad of level.pads) {
    const upper = pad.top === top
    assert.equal(pad.channel === bridge.channel, upper)
    assert.equal(pad.channel === level.gates[0].channel, !upper)
    const state = begin(level)
    Object.assign(state.players[0], { left: pad.left, top: pad.top })
    for (let time = 0; time < 140; time++) advance(level, state, [0, 0])
    assert.equal(state.gates[0], upper ? 0 : 1)
    assert.equal(state.platforms[0].offset, upper ? bridge.travel : 0)
  }
  // Drawn out, the bridge fills the gap between both ledges.
  const ledges = level.floors.filter((floor) => floor.top === top).sort((one, other) => one.left - other.left)
  assert.equal(bridge.left + bridge.travel, ledges[0].left + ledges[0].width)
  assert.equal(bridge.left + bridge.travel + bridge.width, ledges[1].left)
})

test('both walk over the bridge of design 2 while the partner holds a button', () => {
  for (const first of [0, 1]) {
    const { state, go, wait } = player(design(2))
    const second = 1 - first
    put(state.players[first], 800)
    put(state.players[second], 920)
    go(second, 887)
    wait(90)
    const cross = (role, target) => {
      go(role, target)
      assert.equal(state.players[role].top, top)
    }
    cross(first, 700)
    cross(first, 600)
    cross(first, 420)
    go(first, 303)
    wait(90)
    cross(second, 700)
    cross(second, 600)
    cross(second, 420)
  }
})

test('whoever stands on the bridge of design 2 when the button is released comes ashore', () => {
  for (const left of [545, 560, 600, 640, 655]) {
    const level = design(2)
    const state = begin(level)
    const [walker, holder] = state.players
    put(holder, 887)
    put(walker, 700)
    for (let time = 0; time < 140; time++) advance(level, state, [0, 0])
    put(walker, left)
    put(holder, 780)
    for (let time = 0; time < 240; time++) advance(level, state, [0, 0])
    assert.equal(state.platforms[0].offset, 0)
    assert.equal(walker.top, top, 'from ' + left)
  }
})
