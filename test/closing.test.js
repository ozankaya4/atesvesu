// A gate that closes on a player pushes them out to the nearer side.
import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize } from '../admin/model.js'
import { begin, advance, actorHeight, gateSpan } from '../public/physics.js'
import { design } from './play.js'

const ground = { left: 0, top: 600, width: 1200, depth: 80 }
const course = (details = {}) =>
  normalize(
    {
      name: 'Deneme',
      hint: '',
      par: 60,
      floors: [ground],
      gems: [],
      exits: [
        { left: 40, top: 600 },
        { left: 100, top: 600 },
      ],
      spawns: [
        { left: 300, top: 600, face: 1 },
        { left: 900, top: 600, face: 1 },
      ],
      gates: [{ left: 500, top: 600, channel: 0 }],
      pads: [{ left: 1100, top: 600, channel: 0, lever: false }],
      ...details,
    },
    { id: 7, kind: 'duo' },
  )
// Someone below the open gate at the moment the button comes up.
function caught(level, role, offset, details = {}) {
  const state = begin(level)
  const player = state.players[role]
  const [gate] = level.gates
  Object.assign(player, { left: gate.left + offset, top: gate.top }, details)
  state.gates[0] = 1
  return { state, player, gate }
}
function close(level, { state, player, gate }, role, keys, ticks = 70) {
  const inputs = [0, 0]
  for (let tick = 0; tick < ticks; tick++) {
    inputs[role] = typeof keys === 'function' ? keys(tick) : keys
    const before = player.left
    advance(level, state, inputs)
    const bottom = gate.top - state.gates[0] * gateSpan(gate)
    const beside = Math.abs(player.left - gate.left) >= 28 - 0.01
    assert.ok(beside || player.top - actorHeight >= bottom - 0.01, 'the gate is inside the player')
    assert.ok(Math.abs(player.left - before) < 4, 'thrown aside at once')
  }
}

test('a closing gate pushes whoever stands below it out to the nearer side', () => {
  const level = course()
  for (const role of [0, 1])
    for (const offset of [-26, -12, -3, -1, 1, 3, 12, 26]) {
      const scene = caught(level, role, offset)
      close(level, scene, role, 0)
      assert.equal(scene.state.gates[0], 0, 'still open at ' + offset)
      assert.ok((scene.player.left - 500) * Math.sign(offset) >= 27.9, 'on the wrong side from ' + offset)
      assert.ok(Math.abs(scene.player.left - 500) < 45, 'pushed too far from ' + offset)
    }
})

test('nobody holds a closing gate open by walking against it or jumping below it', () => {
  const level = course()
  for (const offset of [-20, -5, 5, 20])
    for (const keys of [1, 2, 4, 5, 6, (tick) => (tick % 20 < 10 ? 4 : 0)]) {
      const scene = caught(level, 0, offset)
      close(level, scene, 0, keys, 120)
      assert.equal(scene.state.gates[0], 0, 'open at ' + offset)
    }
})

test('right in the middle chance picks the side', () => {
  const level = course()
  const sides = []
  for (let start = 0; start < 400; start++) {
    const scene = caught(level, 0, 0)
    scene.state.ticks = start
    close(level, scene, 0, 0)
    sides.push(Math.sign(scene.player.left - 500))
  }
  const right = sides.filter((side) => side > 0).length
  assert.ok(right > 140 && right < 260, right + ' of 400 to the right')
})

test('where the nearer side is closed or deadly the gate pushes to the other one', () => {
  const wall = { left: 516, top: 400, width: 40, depth: 200 }
  const pool = { left: 520, top: 600, width: 100, role: 1 }
  for (const details of [
    { floors: [ground, wall] },
    { pools: [pool] },
    { crates: [{ left: 545, top: 600 }] },
  ]) {
    const level = course(details)
    const scene = caught(level, 0, 6)
    close(level, scene, 0, 0, 90)
    assert.equal(scene.state.dead, -1)
    assert.equal(scene.state.gates[0], 0)
    assert.ok(scene.player.left <= 472.01, 'at ' + scene.player.left)
  }
  // Water wades through its own pool.
  const level = course({ pools: [pool] })
  const scene = caught(level, 1, 6)
  close(level, scene, 1, 0)
  assert.ok(scene.player.left >= 528)
  // With no way out at all the gate rests on the head instead of crushing anyone.
  const niche = course({ floors: [ground, wall, { ...wall, left: 444 }] })
  const held = caught(niche, 0, 0)
  close(niche, held, 0, 0, 200)
  assert.ok(Math.abs(held.state.gates[0] - actorHeight / gateSpan(held.gate)) < 0.001)
})

test('a crate still holds a gate, and the button opens it again over whoever is below', () => {
  const level = course({ crates: [{ left: 700, top: 600 }] })
  const scene = caught(level, 0, 100)
  scene.state.crates[0].left = 510
  close(level, scene, 0, 0)
  assert.equal(scene.state.gates[0], 1)
  const open = caught(course(), 0, 4)
  open.state.players[1].left = 1100
  close(course(), open, 0, 0)
  assert.equal(open.state.gates[0], 1)
  assert.equal(open.player.left, 504)
})

test('the lower gate of design 2 closes behind both players once the buttons are free', () => {
  const level = design(2)
  const lower = level.gates.length - 1
  const gate = level.gates[lower]
  for (const role of [0, 1])
    for (const offset of [-10, 10]) {
      const state = begin(level)
      Object.assign(state.players[role], { left: gate.left + offset, top: gate.top })
      state.gates[lower] = 1
      for (let tick = 0; tick < 80; tick++) advance(level, state, [0, 0])
      assert.equal(state.gates[lower], 0)
      assert.ok((state.players[role].left - gate.left) * offset > 0)
    }
})
