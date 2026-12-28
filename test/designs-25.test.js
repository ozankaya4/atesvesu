// The twenty-fifth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const [left, right, jump] = [1, 2, 4]
// The teeth of the two shafts from the bottom to the top, each with the span of places where somebody stands on it.
const outerShaft = [598, 551, 499, 447, 395, 343, 291, 239, 187, 136].map((top, index) =>
  index % 2 ? [15, 43, top] : [55, 98, top],
)
const innerShaft = [459, 406, 353, 300, 247, 194].map((top, index) =>
  index % 2 ? [185, 227, top] : [127, 169, top],
)
const toothAt = ([from, to, top], actor) =>
  actor.grounded && actor.top === top && actor.left > from && actor.left < to

function climb({ leap }, role, teeth) {
  for (const [index, tooth] of teeth.entries())
    if (index) leap(role, tooth[0] > teeth[index - 1][0] ? 1 : -1, tooth, true)
}
function descend({ until }, role, teeth) {
  const down = [...teeth].reverse()
  for (const [index, tooth] of down.entries())
    until(role, tooth[0] < (down[index + 1] || down[index - 1])[0] ? left : right, (actor) =>
      toothAt(tooth, actor),
    )
}

test('design 25 can be finished with every gem', () => {
  const level = design(25)
  assert.deepEqual(validate(level), [])
  const game = player(level)
  const { state, leap, until, press, finish } = game
  const [fire, water] = state.players
  // Fire wades through the lava, climbs the outer shaft and runs along the top.
  leap(0, -1, [904, 938, 606, 14], true)
  until(0, left, () => fire.top === 644 && fire.left < 302)
  leap(0, -1, [250, 300, 632, 14], true)
  until(0, left, () => fire.left < 62)
  leap(0, 1, outerShaft[0])
  climb(game, 0, outerShaft)
  leap(0, 1, [70, 100, 81, 15], true)
  until(0, right, () => fire.left > 1160 && fire.top > 204)
  until(0, left, () => fire.top > 240)
  until(0, right, () => fire.top === 468)
  until(0, left, () => fire.left < 810)
  // Water wades through the own pool, climbs the inner shaft and comes back from the other side.
  leap(1, -1, [970, 1002, 509, 13], true)
  until(1, left, () => water.top === 518 && water.left < 303)
  leap(1, -1, [250, 300, 506, 14], true)
  until(1, left, () => water.left < 235)
  leap(1, -1, innerShaft[0], true)
  climb(game, 1, innerShaft)
  leap(1, 1, [214, 360, 149], true)
  until(1, right, () => water.left > 992)
  until(1, left, () => water.left < 372)
  leap(1, -1, [270, 330, 393, 25], true)
  // The two levers lower the bridges.
  until(1, right, () => water.left > 560)
  assert.equal(state.latches, 1)
  until(1, right, () => water.left > 800)
  assert.equal(state.latches, 17)
  // Fire goes home the way Water came.
  until(0, left, () => fire.left < 300)
  assert.equal(state.latches, 17)
  leap(0, 1, [324, 420, 306, 31])
  until(0, right, () => fire.left > 950)
  leap(0, 1, [1003, 1037, 232, 13], true)
  leap(0, 1, [1037, 1070, 178, 11], true)
  leap(0, -1, [840, 988, 205, 36])
  until(0, left, () => fire.left < 212)
  descend(game, 0, innerShaft)
  until(0, right, () => fire.top === 518)
  until(0, right, () => fire.left > 1140)
  // Water goes home the way Fire came.
  until(1, right, () => water.left > 1178)
  leap(1, -1, [1132, 1165, 376, 14])
  leap(1, -1, [1102, 1134, 307, 14], true)
  leap(1, -1, [1070, 1104, 256, 14], true)
  until(1, left, () => water.left < 1083)
  leap(1, 1, [1154, 1190, 220, 16], true)
  until(1, right, () => water.left > 1183)
  for (let time = 0; time < 28; time++) press(1, right | jump)
  until(1, left, () => water.grounded && water.top < 147)
  until(1, left, () => water.left < 60)
  descend(game, 1, outerShaft)
  until(1, left, () => water.top > 600)
  until(1, right, () => water.left > 1140)
  finish()
})

const still = { horizontal: 0, velocity: 0, grounded: true }
const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
// One player somewhere in the level. The levers of these channels have been thrown and their bridges are down.
function stage(level, role, spot, latches = 0) {
  const state = begin(level)
  state.latches = latches
  for (const [index, { channel, travel }] of level.platforms.entries())
    if (latches & (1 << channel)) state.platforms[index].offset = travel
  for (const [index, { channel }] of level.pads.entries())
    if (latches & (1 << channel)) state.levers[index] = state.switches[index] = 1
  Object.assign(state.players[role], still, spot)
  return state
}
const both = 1 | (1 << 4)

test('whoever comes from the left throws both levers of design 25 and nobody throws them back', () => {
  const level = design(25)
  for (const role of [0, 1])
    for (const latches of [0, both])
      for (const start of [295, 299, 303]) {
        const state = stage(level, role, { left: start, top: 393 }, latches)
        for (let time = 0; time < 400; time++) press(level, state, role, right)
        assert.ok(state.players[role].left > 800, 'stopped at ' + state.players[role].left)
        assert.equal(state.latches, both)
      }
  // The way back leads past them, walking and with a jump anywhere.
  for (const latches of [0, both])
    for (let takeoff = 0; takeoff < 200; takeoff += 11) {
      const state = stage(level, 0, { left: 800, top: 420 }, latches)
      for (let time = 0; time < 420; time++)
        press(level, state, 0, left | (takeoff && time >= takeoff && time < takeoff + 9 ? jump : 0))
      assert.ok(state.players[0].left < 330, 'stopped at ' + state.players[0].left)
      assert.equal(state.latches, latches)
    }
})

test('Fire can throw the levers of design 25 alone and walk back to the own way home', () => {
  const { state, until } = player(design(25))
  const [fire] = state.players
  Object.assign(fire, still, { left: 800, top: 420 })
  until(0, left, () => fire.left < 440)
  assert.equal(state.latches, 0)
  until(0, right, () => state.latches === both)
  until(0, left, () => fire.left < 300)
  assert.equal(state.latches, both)
})

test('whoever jumps over one lever of design 25 can turn round and throw it without moving the other', () => {
  const level = design(25)
  for (const role of [0, 1])
    for (const [missed, beside] of [
      [0, 440],
      [4, 640],
    ]) {
      const state = stage(level, role, { left: 800, top: 420 }, both ^ (1 << missed))
      const actor = state.players[role]
      for (let time = 0; time < 400 && actor.left > beside; time++) press(level, state, role, left)
      assert.ok(actor.left <= beside, 'stopped at ' + actor.left)
      assert.equal(state.latches, both ^ (1 << missed))
      for (let time = 0; time < 400 && actor.left < 800; time++) press(level, state, role, right)
      assert.ok(actor.left >= 800, 'stopped at ' + actor.left)
      assert.equal(state.latches, both)
    }
})

// The pool, the feet on its floor and on its lips, and who may not touch it.
const crossings = [
  { pool: 0, stranger: 1, floor: 644, lip: 620, channel: 0 },
  { pool: 1, stranger: 0, floor: 518, lip: 494, channel: 4 },
]

test('the bridges of design 25 carry everyone over the pools, walking or jumping', () => {
  const level = design(25)
  for (const { pool, stranger, floor } of crossings) {
    const { left: edge, width } = level.pools[pool]
    for (const direction of [1, -1])
      for (let takeoff = 0; takeoff < 150; takeoff += 7) {
        const start = direction > 0 ? edge - 60 : edge + width + 60
        const state = stage(level, stranger, { left: start - (takeoff % 5) * 0.7, top: floor }, both)
        const actor = state.players[stranger]
        const keys = direction > 0 ? right : left
        for (let time = 0; time < 200; time++)
          press(level, state, stranger, keys | (takeoff && time >= takeoff && time < takeoff + 9 ? jump : 0))
        assert.ok(state.dead < 0, `fell into pool ${pool} after a jump at ${takeoff}`)
        assert.ok((actor.left - edge - width / 2) * direction > width / 2, 'stopped at ' + actor.left)
      }
  }
})

test('nobody crosses the other pool of design 25 before its bridge is down', () => {
  const level = design(25)
  for (const { pool, stranger, lip } of crossings) {
    const { left: edge, width } = level.pools[pool]
    for (const direction of [1, -1])
      for (let run = 0; run <= 30; run += 3)
        for (const hold of [2, 9, 40]) {
          const start = direction > 0 ? edge - 30 : edge + width + 30
          const state = stage(level, stranger, { left: start, top: lip })
          const keys = direction > 0 ? right : left
          for (let time = 0; time < 240 && state.dead < 0; time++)
            press(level, state, stranger, keys | (time >= run && time < run + hold ? jump : 0))
          assert.equal(state.dead, stranger, `pool ${pool} run ${run} hold ${hold}`)
        }
  }
})

test('a bridge of design 25 that comes down on somebody in the pool lets them out', () => {
  const level = design(25)
  for (const { pool, stranger, floor, channel } of crossings) {
    const { left: edge, width } = level.pools[pool]
    const wader = 1 - stranger
    for (let spot = edge + 12; spot <= edge + width - 12; spot += 9)
      for (const pause of [0, 90]) {
        const state = stage(level, wader, { left: spot, top: floor })
        const actor = state.players[wader]
        const side = spot > edge + width / 2 ? 1 : -1
        state.latches = 1 << channel
        for (let time = 0; time < pause; time++) press(level, state, wader, 0)
        const outside = () => (actor.left - edge - width / 2) * side > width / 2 + 12
        // Towards the nearer side, with a jump every now and then.
        for (let time = 0; time < 400 && !outside(); time++)
          press(level, state, wader, (side > 0 ? right : left) | (time % 40 < 9 ? jump : 0))
        assert.ok(outside(), `pool ${pool} from ${spot}, held at ${actor.left}`)
        for (let time = 0; time < 200; time++) press(level, state, wader, 0)
        assert.equal(state.platforms[pool].offset, level.platforms[pool].travel)
      }
  }
})

// For how many ticks in a row the jump may be pressed, by somebody who walks off from a wall and keeps the key held.
function patience(level, role, spot, direction, arrives) {
  let longest = 0
  let row = 0
  for (let moment = 0; moment < 45; moment++) {
    const state = stage(level, role, spot)
    const actor = state.players[role]
    const [away, back] = direction > 0 ? [right, left] : [left, right]
    for (let time = 0; time < 12; time++) press(level, state, role, back)
    let landed = false
    for (let time = 0; time < 160 && !landed; time++) {
      press(level, state, role, away | (time >= moment && time < moment + 9 ? jump : 0))
      landed = time > moment + 9 && actor.grounded
    }
    row = landed && arrives(actor) ? row + 1 : 0
    longest = Math.max(longest, row)
  }
  return longest
}

test('the jumps from tooth to tooth in design 25 leave time to press the key', () => {
  const level = design(25)
  for (const teeth of [outerShaft, innerShaft])
    for (const [index, [from, to, top]] of teeth.slice(0, -1).entries()) {
      const next = teeth[index + 1]
      const direction = Math.sign(next[0] - from)
      const spot = { left: direction > 0 ? from + 2 : to - 14, top }
      // Whoever jumps off the last but one tooth may fly on to the ledge above.
      const ticks = patience(level, 1, spot, direction, (actor) => actor.top <= next[2])
      assert.ok(ticks >= 14, `from ${top}: ${ticks} ticks`)
    }
})

test('the way up on the right of design 25 leaves room for every jump', () => {
  const level = design(25)
  // From the wall above each slope over to the stone at the right edge of the scene.
  assert.ok(patience(level, 1, { left: 1083, top: 254 }, 1, (actor) => actor.top < 238) >= 14)
  // From the floor and from the two slopes the key may point to the wall all the time.
  for (const [spots, floor, goal] of [
    [[1172, 1176, 1180, 1184], () => 468, 389],
    [[1146, 1150, 1155], (spot) => 365 + ((spot - 1132) * 23) / 26, 321],
    [[1115, 1120, 1126], (spot) => 295 + ((spot - 1102) * 25) / 30, 270],
  ])
    for (const spot of spots)
      for (const delay of [0, 8]) {
        const state = stage(level, 1, { left: spot, top: floor(spot) })
        const actor = state.players[1]
        for (let time = 0; time < 110; time++)
          press(level, state, 1, (time < 9 ? jump : 0) | (time >= delay ? left : 0))
        assert.ok(actor.top < goal, `from ${spot} to ${actor.left},${actor.top}`)
      }
  // At the edge of the scene, up past the tip of the slope and then over it.
  for (const delay of [0, 10, 20, 30]) {
    const state = stage(level, 1, { left: 1184, top: 205 })
    for (let time = 0; time < 12; time++) press(level, state, 1, right)
    for (let time = 0; time < 100; time++)
      press(level, state, 1, (time < 9 ? jump : 0) | (time >= delay ? left : right))
    assert.ok(state.players[1].top < 130, 'held at ' + state.players[1].top)
  }
})
