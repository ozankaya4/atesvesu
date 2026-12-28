// Gates of their own length, also hanging beside a wall, and the fifth signal colour.
import test from 'node:test'
import assert from 'node:assert/strict'
import { levels } from './first-levels.js'
import { begin, advance, gateLength as gameLength } from '../public/physics.js'
import { normalize, validate, gateLength, channels } from '../admin/model.js'
import { bounds, handles, resize } from '../admin/geometry.js'
import { design } from './play.js'

const floor = (left, top, width, depth) => ({ left, top, width, depth })
const course = (details) =>
  normalize(
    {
      name: 'Deneme',
      hint: '',
      par: 60,
      floors: [floor(0, 600, 1200, 80)],
      gems: [{ left: 60, top: 560, role: 2 }],
      exits: [
        { left: 40, top: 600 },
        { left: 100, top: 600 },
      ],
      spawns: [
        { left: 300, top: 600, face: 1 },
        { left: 900, top: 600, face: 1 },
      ],
      ...details,
    },
    { id: 7, kind: 'gem' },
  )
const play = (level, state, keys, ticks) => {
  for (let time = 0; time < ticks; time++) advance(level, state, keys)
}

test('a short gate closes a low doorway and leaves the space above it free', () => {
  assert.equal(gameLength, gateLength)
  const level = course({
    gates: [{ left: 500, top: 600, channel: 4, length: 58 }],
    pads: [{ left: 900, top: 600, channel: 4, lever: false }],
  })
  assert.deepEqual(validate(level), [])
  const state = begin(level)
  state.players[1].left = 1000
  play(level, state, [2, 0], 200)
  assert.equal(state.players[0].left, 500 - 16 - 12)
  // With a run-up it can be jumped.
  play(level, state, [1, 0], 30)
  play(level, state, [2, 0], 5)
  play(level, state, [6, 0], 45)
  assert.ok(state.players[0].left > 484 && state.players[0].top < 542)
  // The fifth colour opens it.
  const again = begin(level)
  play(level, again, [0, 0], 60)
  assert.equal(again.active, 1 << 4)
  assert.equal(again.gates[0], 1)
  play(level, again, [2, 0], 200)
  assert.ok(again.players[0].left > 560)
})

test('a hanging gate holds a ball in a throat until it opens', () => {
  const level = course({
    floors: [floor(0, 600, 1200, 80), floor(400, 500, 200, 100), floor(662, 500, 200, 100)],
    gates: [{ left: 616, top: 560, channel: 0, length: 60 }],
    pads: [{ left: 900, top: 600, channel: 0, lever: false }],
    balls: [{ left: 646, top: 496 }],
  })
  assert.deepEqual(validate(level), [])
  const state = begin(level)
  state.players[1].left = 1000
  play(level, state, [0, 0], 200)
  assert.ok(state.balls[0].top < 512, 'ball at ' + state.balls[0].top)
  state.players[1].left = 900
  play(level, state, [0, 0], 200)
  assert.equal(state.balls[0].top, 600)
  // Closing again it stops above the ball.
  state.players[1].left = 1000
  play(level, state, [0, 0], 60)
  assert.equal(state.gates[0], 0)
  assert.equal(state.balls[0].top, 600)
})

test('the editor keeps, limits and drags the length of a gate', () => {
  const gate = { left: 500, top: 600, channel: 0 }
  const pads = [{ left: 900, top: 600, channel: 0, lever: false }]
  assert.deepEqual(course({ gates: [{ ...gate, length: gateLength }], pads }).gates, [gate])
  for (const length of [39, 139, '60']) assert.throws(() => course({ gates: [{ ...gate, length }], pads }))
  assert.throws(() => course({ gates: [{ ...gate, channel: channels }], pads }))
  // Away from a floor only a short gate beside a wall stays up.
  assert.equal(validate(course({ gates: [{ ...gate, top: 500, length: 60 }], pads })).length, 1)
  // The editor still holds a full length that saving would leave out.
  const wall = floor(516, 300, 100, 300)
  const hanging = (length) => {
    const level = course({ gates: [{ ...gate, top: 500, length: 60 }], pads })
    level.floors.push(wall)
    level.gates[0].length = length
    return validate(level).length
  }
  assert.deepEqual([60, 137, 138].map(hanging), [0, 0, 1])
  const entry = { k: 'gates', i: 0, o: { ...gate } }
  assert.deepEqual(bounds(entry), [477, 449, 46, 151])
  assert.deepEqual(handles(entry), [[500, 462, 'length']])
  resize(entry, gate, 'length', 500, 540)
  assert.equal(entry.o.length, 60)
  assert.deepEqual(bounds(entry), [477, 527, 46, 73])
  resize(entry, gate, 'length', 500, 599)
  assert.equal(entry.o.length, 40)
  assert.ok(levels.every((level) => level.gates.every((item) => item.length === undefined)))
})

test('a hanging gate pushes out a head below it and holds whoever stands on it', () => {
  for (const gap of [20, 30, 44, 46]) {
    const level = course({
      floors: [floor(0, 600, 1200, 80), floor(500, 440, 84, 90)],
      gates: [{ left: 600, top: 600 - gap, channel: 0, length: 60 }],
      pads: [{ left: 200, top: 600, channel: 0, lever: false }],
    })
    assert.deepEqual(validate(level), [])
    const state = begin(level)
    const [holder, walker] = state.players
    holder.left = 200
    walker.left = 700
    play(level, state, [0, 0], 60)
    for (let tick = 0; tick < 200 && walker.left > 607; tick++) advance(level, state, [0, 1])
    play(level, state, [2, 0], 200)
    assert.equal(state.gates[0], 0, 'gap ' + gap)
    assert.equal(walker.left >= 627.9, gap < 45, 'gap ' + gap)
    play(level, state, [2, 4], 40)
    if (gap > 45) assert.ok(walker.top - 45 >= 600 - gap - 0.01)
  }
  const level = course({
    floors: [floor(0, 600, 1200, 80), floor(500, 440, 84, 90)],
    gates: [{ left: 600, top: 500, channel: 0, length: 60 }],
    pads: [{ left: 200, top: 600, channel: 0, lever: false }],
    crates: [{ left: 1000, top: 600 }],
  })
  const state = begin(level)
  Object.assign(state.players[0], { left: 604, top: 400, grounded: false })
  Object.assign(state.crates[0], { left: 610, top: 330, grounded: false })
  play(level, state, [0, 0], 200)
  assert.equal(state.players[0].top, 440)
  state.players[0].left = 900
  state.players[0].top = 600
  play(level, state, [0, 0], 200)
  assert.equal(state.crates[0].top, 440)
})
test('the button below the first gate of design 7 lifts nobody into it', () => {
  const level = design(7)
  const state = begin(level)
  const [fire] = state.players
  Object.assign(fire, { left: 700, top: 425 })
  for (let tick = 0; tick < 200 && !(fire.left <= 636 && fire.top > 500); tick++)
    advance(level, state, [1, 0])
  play(level, state, [0, 0], 60)
  for (let tick = 0; tick < 100 && fire.left > 617.5; tick++) advance(level, state, [1, 0])
  play(level, state, [0, 0], 30)
  const lower = () => level.gates[0].top - state.gates[0] * level.gates[0].length
  assert.ok(fire.top - 45 >= lower() - 0.02, String(fire.top))
  for (let tick = 0; tick < 60; tick++) {
    advance(level, state, [4, 0])
    assert.ok(fire.top - 45 >= lower() - 0.02, String(fire.top))
  }
})
