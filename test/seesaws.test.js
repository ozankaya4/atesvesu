// The plank of a seesaw against what stands below it, and planks that hang tilted from the start.
import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, begin } from '../public/physics.js'
import { along } from '../public/machines.js'
import { bounds } from '../admin/geometry.js'
import { normalize } from '../admin/model.js'
import { design } from './play.js'

const plankDepth = 22
const scene = (parts) => ({
  ...design(1),
  floors: [{ left: 0, top: 400, width: 1200, depth: 40 }],
  ...Object.fromEntries(
    ['ramps', 'pools', 'gems', 'platforms', 'gates', 'pads', 'crates', 'balls', 'fans'].map((key) => [
      key,
      [],
    ]),
  ),
  seesaws: [{ center: 600, top: 340, width: 440, limit: 0.26, start: 0.26 }],
  spawns: [
    { left: 60, top: 400, face: 1 },
    { left: 1140, top: 400, face: 1 },
  ],
  ...parts,
})
const surface = (level, state, left) => {
  const { center, top } = level.seesaws[0]
  return top + (left - center) * Math.tan(state.seesaws[0].angle)
}
const run = (level, state, ticks, keys = [0, 0]) => {
  for (let time = 0; time < ticks; time++) advance(level, state, keys)
}

test('a seesaw can start with one end down and stays there', () => {
  const level = scene({})
  const state = begin(level)
  run(level, state, 120)
  assert.equal(state.seesaws[0].angle, 0.26)
  const [plank] = normalize(level, level).seesaws
  assert.equal(plank.start, 0.26)
  // Older drafts stay as they were.
  assert.ok(!('start' in normalize({ ...level, seesaws: [{ ...plank, start: 0 }] }, level).seesaws[0]))
})

test('a plank comes to rest on a crate or a player below it, and sinks on once they are gone', () => {
  const [left, top] = [470, 400]
  for (const crate of [true, false]) {
    const level = scene({ crates: crate ? [{ left, top }] : [] })
    const state = begin(level)
    const [rider, other] = state.players
    if (!crate) Object.assign(other, { left, top })
    const [head, reach] = crate ? [top - 46, 23] : [top - 45, 12]
    Object.assign(rider, { left: 400, top: surface(level, state, 400) })
    run(level, state, 200)
    assert.ok(rider.grounded && rider.top < 400)
    for (const edge of [left - reach, left + reach])
      assert.ok(
        surface(level, state, edge) + plankDepth < head + 0.05,
        crate + ' ' + surface(level, state, edge),
      )
    assert.ok(state.seesaws[0].angle < 0.2)
    if (crate) state.crates[0].left = 200
    else other.left = 200
    run(level, state, 200)
    assert.ok(state.seesaws[0].angle < -0.2)
  }
})

test('nobody can push a crate into the narrowing gap below a plank', () => {
  const level = scene({ crates: [{ left: 330, top: 400 }] })
  const state = begin(level)
  state.players[0].left = 290
  run(level, state, 400, [2, 0])
  const [box] = state.crates
  assert.ok(box.left > 400 && box.left < 560, String(box.left))
  assert.ok(surface(level, state, box.left + 23) + plankDepth < box.top - 46 + 0.05)
  // It can be pushed out again from the other side.
  Object.assign(state.players[0], { left: box.left + 40, top: 400, grounded: true, horizontal: 0 })
  run(level, state, 200, [1, 0])
  assert.ok(box.left < 360)
})

test('a crate that rides the plank is not held up by the plank itself', () => {
  const level = scene({ crates: [{ left: 700, top: 340 + 100 * Math.tan(0.26) }] })
  const state = begin(level)
  run(level, state, 5)
  assert.ok(state.crates[0].grounded)
  const track = { left: 380, width: 440, top: 340 - 220 * Math.tan(0.26), grade: Math.tan(0.26) }
  assert.ok(Math.abs(state.crates[0].top - along(track, state.crates[0].left)) < 0.01)
})

test('a crate and a player that leave a sinking end step onto the wedge below it, never into it', () => {
  // The end of the plank hangs lower than the stone there, so that both can walk onto it.
  const grade = Math.tan(0.26)
  const low = 340 + 220 * grade
  const wedge = { left: 790, top: low - 6, width: 100, end: low + 4, ceiling: false }
  for (const speed of [0.4, 1, 1.7, 2.6]) {
    const level = scene({
      floors: [{ left: 0, top: low + 4, width: 1200, depth: 40 }],
      ramps: [wedge],
      crates: [{ left: 730, top: 340 + 130 * grade }],
    })
    const state = begin(level)
    const [box] = state.crates
    Object.assign(state.players[0], { left: 690, top: 340 + 90 * grade })
    box.horizontal = speed
    for (let time = 0; time < 260; time++) {
      advance(level, state, [2, 0])
      for (const body of [{ left: box.left, top: box.top }, state.players[0]])
        if (body.left > wedge.left && body.left < wedge.left + wedge.width) {
          const stone = wedge.top + ((body.left - wedge.left) * (wedge.end - wedge.top)) / wedge.width
          assert.ok(body.top <= stone + 0.02, speed + ': ' + body.left + ' ' + body.top + ' ' + stone)
        }
    }
    assert.ok(box.left > 900 && state.players[0].left > 850)
  }
})

test('walking from a wedge onto the lowered end of a plank costs no speed', () => {
  const grade = Math.tan(0.26)
  const low = 340 + 220 * grade
  const level = scene({
    floors: [{ left: 0, top: low + 2, width: 1200, depth: 40 }],
    ramps: [{ left: 790, top: low - 3, width: 70, end: low + 2, ceiling: false }],
  })
  for (let start = 900; start < 903; start += 0.2) {
    const state = begin(level)
    const [walker] = state.players
    Object.assign(walker, { left: start, top: low + 2 })
    while (walker.left > 780) {
      advance(level, state, [1, 0])
      assert.ok(walker.left > 860 || walker.horizontal < -1, walker.left + ' ' + walker.horizontal)
    }
    assert.ok(Math.abs(walker.top - surface(level, state, walker.left)) < 0.01)
  }
})

test('the editor frames a tilted plank from its upper to its lower end', () => {
  const plank = { center: 600, top: 340, width: 440, limit: 0.26 }
  assert.deepEqual(bounds({ k: 'seesaws', o: plank }), [380, 334, 440, 32])
  const [left, top, width, height] = bounds({ k: 'seesaws', o: { ...plank, start: 0.26 } })
  const drop = 220 * Math.tan(0.26)
  assert.deepEqual([left, width], [380, 440])
  assert.ok(Math.abs(top - (334 - drop)) < 0.01 && Math.abs(height - (32 + 2 * drop)) < 0.01)
})

test('nothing slips under the end of a plank that is still a little above the floor', () => {
  for (let gap = 0.4; gap < 8; gap += 0.6)
    for (const crate of [true, false]) {
      const top = 400 - gap - 220 * Math.tan(0.26)
      const level = scene({
        crates: crate ? [{ left: 330, top: 400 }] : [],
        seesaws: [{ center: 600, top, width: 440, limit: 0.26, start: -0.26 }],
      })
      const state = begin(level)
      const [actor] = state.players
      actor.left = 290
      run(level, state, 200, [2, 0])
      // A crate stops at the end, like at any other step. Feet step onto it.
      if (crate) assert.ok(state.crates[0].left < 380, gap + ' ' + state.crates[0].left)
      else assert.ok(actor.left > 390 && Math.abs(actor.top - surface(level, state, actor.left)) < 0.02)
    }
})

test('a crate goes under the raised end of a plank only where its whole depth leaves room', () => {
  for (let gap = 18; gap <= 26; gap += 0.5) {
    const top = 354 - gap + 220 * Math.tan(0.1)
    const level = scene({
      crates: [{ left: 330, top: 400 }],
      seesaws: [{ center: 600, top, width: 440, limit: 0.26, start: 0.1 }],
    })
    const state = begin(level)
    state.players[0].left = 290
    const [box] = state.crates
    for (let time = 0; time < 300; time++) {
      advance(level, state, [2, 0])
      const covered = box.left + 23 > 380
      assert.ok(!covered || surface(level, state, box.left + 23) + plankDepth < 354.05, gap + ' ' + box.left)
    }
  }
})
