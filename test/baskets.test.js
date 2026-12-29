// The baskets of a chain and the lifts are planks: nobody walks into them from the side or stays below one.
import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, advance, predict, liftTop } from '../public/physics.js'
import { basketTop, platformDepth } from '../public/machines.js'
import { normalize } from '../admin/model.js'
import { design, player } from './play.js'

const course = (details) =>
  normalize(
    {
      name: 'Deneme',
      par: 60,
      floors: [{ left: 0, top: 661, width: 1200, depth: 19 }],
      gems: [{ left: 60, top: 560, role: 2 }],
      exits: [
        { left: 40, top: 661 },
        { left: 100, top: 661 },
      ],
      spawns: [
        { left: 300, top: 661, face: 1 },
        { left: 800, top: 661, face: 1 },
      ],
      ...details,
    },
    { id: 7, kind: 'gem' },
  )
const chained = (travel, details) =>
  course({
    pulleys: [{ top: 480, centers: [300, 900], width: 100, travel: 160, start: travel, axle: 60, offset: 0 }],
    ...details,
  })
const play = (level, state, keys, ticks, check = () => {}) => {
  for (let tick = 0; tick < ticks; tick++) {
    advance(level, state, typeof keys === 'function' ? keys(tick) : keys)
    check()
  }
}
// Neither player may overlap a basket.
const apart = (level, state) => () => {
  for (const { left, top } of state.players)
    for (const side of [0, 1]) {
      const { centers, width } = level.pulleys[0]
      const upper = basketTop(level.pulleys[0], side, state.pulleys[0].travel)
      assert.ok(
        Math.abs(left - centers[side]) >= width / 2 + 12 - 0.01 ||
          top <= upper + 0.01 ||
          top - 45 >= upper + platformDepth - 0.01,
        `inside the basket at ${upper}: ${left},${top}`,
      )
    }
}

test('Fire cannot walk into the basket of design 4 and be left below it', () => {
  const level = design(4)
  const { state, press, leap } = player(level)
  const [fire] = state.players
  for (let time = 0; time < 200; time++) press(0, 1)
  assert.equal(fire.left, 118 + 12)
  assert.equal(fire.top, 661)
  leap(0, -1, [30, 113, 641])
})

test('nobody gets into a basket from the side, at whatever height it hangs', () => {
  for (const travel of [-40, 60, 100, 120, 140, 158, 160])
    for (const role of [0, 1])
      for (const direction of [1, 2]) {
        const level = chained(travel)
        const state = begin(level)
        const actor = state.players[role]
        state.players[1 - role].left = 600
        actor.left = direction === 2 ? 180 : 420
        play(level, state, role ? [0, direction] : [direction, 0], 150, apart(level, state))
        const under = 480 + travel + platformDepth <= 661 - 45
        if (under) assert.ok((actor.left - 300) * (direction === 2 ? 1 : -1) > 80, 'held at ' + travel)
        else assert.equal(Math.abs(actor.left - 300), 62)
      }
})

test('a jump from below ends at the underside of a basket', () => {
  for (let shift = -60; shift <= 60; shift += 10) {
    const level = chained(100)
    const state = begin(level)
    state.players[0].left = 300 + shift
    state.players[1].left = 600
    play(level, state, (tick) => [tick < 12 ? 4 : 0, 0], 240, apart(level, state))
    assert.equal(state.pulleys[0].loads[0], 0)
    assert.equal(state.players[0].top, 661)
  }
})

test('a basket that comes down rests on a head until its owner steps aside', () => {
  const level = chained(-100, { crates: [{ left: 300, top: 380 }] })
  const state = begin(level)
  const [below, other] = state.players
  other.left = 600
  play(level, state, [0, 0], 400, apart(level, state))
  assert.ok(Math.abs(480 + state.pulleys[0].travel + platformDepth - 616) < 0.01)
  assert.equal(below.top, 661)
  play(level, state, [2, 0], 200, apart(level, state))
  assert.ok(below.left > 362)
  assert.equal(state.pulleys[0].travel, 160)
})

test('whoever stands with the edge of the foot on a basket weighs it down like anyone else', () => {
  for (const offset of [-60, -51, 0, 51, 60]) {
    const level = chained(0)
    const state = begin(level)
    Object.assign(state.players[0], { left: 300 + offset, top: 480, grounded: true })
    state.players[1].left = 600
    play(level, state, [0, 0], 300, apart(level, state))
    assert.equal(state.pulleys[0].travel, 160, 'at ' + offset)
    assert.equal(state.players[0].top, 640)
  }
})

test('nobody walks into a lift from the side', () => {
  const level = course({ lifts: [{ left: 400, top: 600, width: 100 }] })
  let blocked = 0
  for (let start = 0; start < 240; start += 7) {
    const state = begin(level)
    state.ticks = start
    Object.assign(state.players[0], { left: 360 })
    state.players[1].left = 700
    for (let tick = 0; tick < 40; tick++) {
      const { left, top } = state.players[0]
      const upper = liftTop(600, state.ticks)
      advance(level, state, [2, 0])
      const inside = top > upper + 0.01 && top - 45 < upper + 18
      if (inside && left <= 388) {
        blocked++
        assert.ok(state.players[0].left <= 388.01)
      }
    }
  }
  assert.ok(blocked > 0)
})

test('the page predicts players at a basket as the server moves them', () => {
  const level = chained(100)
  const server = begin(level)
  server.players[0].left = 200
  server.players[1].left = 600
  for (let tick = 0; tick < 500; tick++) {
    const page = JSON.parse(JSON.stringify(server))
    const keys = [(tick % 120 < 70 ? 2 : 1) | (tick % 50 < 5 ? 4 : 0), 0]
    advance(level, server, keys)
    predict(level, page, 0, keys[0])
    assert.deepEqual(page.players[0], JSON.parse(JSON.stringify(server.players[0])))
  }
})
