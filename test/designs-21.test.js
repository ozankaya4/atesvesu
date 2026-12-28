// The twenty-first drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const [fire, water] = [0, 1]
const [left, right, jump] = [1, 2, 4]
// The halves mirror each other. Everything below is written the way Water goes, and Fire goes it mirrored.
const across = (role, position) => (role === water ? position : 1200 - position)
const steer = (role, keys) => (role === water || !(keys & 3) ? keys : keys ^ 3)
const press = (level, state, role, keys) => {
  const both = [0, 0]
  both[role] = steer(role, keys)
  advance(level, state, both)
}
const put = (state, role, position, top) =>
  Object.assign(state.players[role], {
    left: across(role, position),
    top,
    horizontal: 0,
    velocity: 0,
    grounded: true,
  })
// Without the pools, for the parts of the way where they play no role.
const course = () => ({ ...design(21), gems: [] })

// Each step: the keys to hold, and what has to come true.
const route = [
  // Through the own pool, over the edge and down between the slanted stones.
  [left, ({ at }) => at < 62],
  [right, ({ top }) => top > 330],
  [left, ({ top }) => top > 404],
  [right, ({ at }) => at > 511],
  // Up on the fan, out of its wind and into the room.
  [left, ({ at, top, grounded }) => grounded && top > 500 && at < 266],
  [left | jump, ({ grounded }) => !grounded],
  [left, ({ at, top, grounded }) => grounded && top === 446 && at < 190],
  [right, ({ at }) => at > 203],
  [right | jump, ({ grounded }) => !grounded],
  [right, ({ at, top, grounded }) => grounded && top === 412 && at > 336],
  [right | jump, ({ grounded }) => !grounded],
  [right, ({ at, grounded }) => grounded && at > 452],
  [right | jump, ({ grounded }) => !grounded],
  // The big fan, and out on the far side.
  [right, ({ at, top, grounded }) => grounded && at > 950],
  [right | jump, ({ grounded }) => !grounded],
  [right, ({ at, top, grounded }) => grounded && top === 234 && at > 1030],
  [left, ({ at }) => at < 1022],
  [left | jump, ({ grounded }) => !grounded],
  [left, ({ at, top, grounded }) => grounded && top === 214 && at < 892],
]

test('design 21 can be finished with every gem', () => {
  const level = design(21)
  assert.deepEqual(validate(level), [])
  const { state, tick, finish } = player(level)
  const reached = [0, 0]
  const view = (role) => ({ ...state.players[role], at: across(role, state.players[role].left) })
  for (let time = 0; time < 2400 && reached.some((step) => step < route.length); time++) {
    for (const role of [fire, water])
      while (reached[role] < route.length && route[reached[role]][1](view(role))) reached[role]++
    tick([fire, water].map((role) => steer(role, route[reached[role]]?.[0] || 0)))
  }
  assert.deepEqual(reached, [route.length, route.length])
  finish()
  // A plain run without a slip stays below the target time. Only a sloppy one misses it.
  assert.ok(state.finishedAt < level.par * 60 * 0.9, 'finished after ' + state.finishedAt / 60)
  assert.ok(state.finishedAt > level.par * 60 * 0.75, 'finished after ' + state.finishedAt / 60)
})

// What someone without a plan would press at this place to get on: one simple rule for each part of the way.
function homeward(state, role) {
  const actor = state.players[role]
  const { top } = actor
  const near = actor.left < 600
  const depth = near ? actor.left : 1200 - actor.left
  const outward = near ? left : right
  const inward = near ? right : left
  const ownSide = near === (role === fire)
  const hop = actor.grounded && state.ticks % 16 < 8 ? jump : 0
  const between = (from, to) => (depth > from && depth < to ? hop : 0)
  if (depth < 128 && top < 110) return outward
  const tunnel = depth < 100 || (top > 250 && top < 412 - Math.max((depth - 106) * 0.86, 0))
  if (tunnel && depth < 192 && top > 110 && top < 560 && top - 250 > (depth - 100) * 0.8)
    return top > 330 && top < 440 && depth > 60 ? outward : inward
  if (depth < 100 && top < 560) return top > 330 && top < 440 && depth > 60 ? outward : inward
  if (top > 590 || (depth < 482 && top > 517 + Math.max(0, (depth - 392) * 0.8)))
    return depth > 510 ? outward : inward
  if (depth > 482 && top > 450) return outward
  if (top > 446 && depth >= 204) return outward | between(0, 270)
  if (top > 412) return depth < 240 ? inward | between(196, 240) : outward
  if (depth > 520 && top < 209) return role === fire ? left : right
  if (depth > 540) return depth < 596 ? inward : 0
  if (top > 346) return inward | between(330, 362) | between(450, 484)
  if (!ownSide && depth > 214 && depth < 388 && top < 238) return outward
  if (!ownSide) return inward | between(290, 326) | between(385, 420) | between(480, 524)
  if (top > 259) return outward | between(0, 258)
  if (top > 234.5) return outward
  if (depth < 246) return inward | between(165, 200)
  return depth < 306 ? inward : depth > 314 ? outward : 0
}

test('nobody gets stuck in design 21, wherever a careless player ends up', () => {
  const level = course()
  let seed = 21
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
  const places = [
    [50, 588], [120, 610], [185, 638], [300, 660], [530, 660], [440, 554], [330, 516], [240, 486], [190, 446],
    [300, 412], [440, 388], [530, 364], [600, 364], [538, 198], [505, 252], [470, 264], [390, 288], [290, 314],
    [220, 282], [160, 234], [300, 214], [370, 177],
  ] // prettier-ignore
  for (let round = 0; round < 90; round++) {
    const state = begin(level)
    for (const role of [fire, water]) {
      const [position, top] = places[Math.floor(random() * places.length)]
      put(state, role, random() < 0.5 ? position : 1200 - position, top)
    }
    const held = [0, 0]
    const release = [0, 0]
    for (let time = random() * 600; time > 0; time--) {
      for (const role of [fire, water])
        if (state.ticks >= release[role]) {
          held[role] = Math.floor(random() * 3) | (random() < 0.4 ? jump : 0)
          release[role] = state.ticks + 3 + random() * 60
        }
      advance(level, state, held)
    }
    const from = JSON.stringify(state.players.map((actor) => [actor.left, actor.top]))
    for (let time = 0; time < 1500 && !state.finishedAt; time++)
      advance(level, state, [homeward(state, fire), homeward(state, water)])
    const to = JSON.stringify(state.players.map((actor) => [actor.left, actor.top]))
    assert.ok(state.finishedAt, 'from ' + from + ' only to ' + to)
  }
})

test('neither of them can jump over the pool of the other in design 21', () => {
  const level = course()
  for (const role of [fire, water])
    for (let take = 1; take <= 60; take += 1)
      for (const hold of [1, 6, 30]) {
        const state = begin(level)
        const actor = state.players[role]
        for (let time = 0; time < 400 && state.dead < 0; time++) {
          const gap = 658 - across(role, actor.left)
          press(level, state, role, right | (gap < take && gap > take - 2.3 * hold ? jump : 0))
        }
        assert.equal(state.dead, role, 'over the pool with ' + take + ' px to go')
      }
  // There is room to stop between the pools.
  const state = begin(level)
  while (across(water, state.players[water].left) < 640) press(level, state, water, right)
  for (let time = 0; time < 60; time++) press(level, state, water, 0)
  assert.ok(state.dead < 0)
})

test('the lower fans of design 21 carry everybody into the room who keeps steering outwards', () => {
  const level = course()
  for (const role of [fire, water])
    for (let position = 500; position <= 572; position += 7)
      for (const wait of [25, 45, 90, 240]) {
        const state = begin(level)
        put(state, role, position, 660)
        const actor = state.players[role]
        for (let time = 0; time < wait; time++) press(level, state, role, 0)
        let time = 0
        for (; time < 420 && !(actor.grounded && actor.top === 516); time++) press(level, state, role, left)
        assert.ok(
          time < 420,
          'still at ' + actor.left + ',' + actor.top + ' from ' + position + ' after ' + wait,
        )
      }
})

test('the big fan of design 21 lets go to both sides, for one player and for two', () => {
  const level = course()
  for (const pair of [false, true])
    for (const direction of [left, right])
      for (const wait of [0, 15, 30, 45, 60, 90, 200])
        for (const start of [570, 600, 630]) {
          const state = begin(level)
          put(state, water, start, 364)
          put(state, fire, pair ? start : 300, pair ? 364 : 214)
          const turned = direction === left ? right : left
          const keys = (hold) => [pair && hold ? turned : 0, hold ? direction : 0]
          for (let time = 0; time < 70 + wait; time++) advance(level, state, keys(false))
          const away = (role, side) => {
            const { left: position, top, grounded } = state.players[role]
            return grounded && top < 320 && (side === left ? position < 524 : position > 676)
          }
          let time = 0
          while (time < 400 && !(away(water, direction) && (!pair || away(fire, turned)))) {
            advance(level, state, keys(true))
            time++
          }
          assert.ok(time < 400, 'still in the wind after ' + wait + ' from ' + start)
        }
})

// The longest row of take-off points, three pixels apart, from which a running jump lands where it should.
function takeOffs(level, role, { from, top, keys, points, hold, lands }) {
  let row = 0
  let best = 0
  const side = keys === right ? 1 : -1
  for (let point = points[0]; point <= points[1]; point += 3) {
    const state = begin(level)
    put(state, role, from, top)
    const actor = state.players[role]
    let since = 0
    for (let time = 0; time < 600 && !(since > 8 && actor.grounded); time++) {
      if (since || ((across(role, actor.left) - point) * side >= 0 && (actor.grounded || actor.grace)))
        since++
      press(level, state, role, (since <= hold ? keys : 0) | (since && since < 8 ? jump : 0))
    }
    const [first, last, upper, lower] = lands
    const at = across(role, actor.left)
    row = at >= first && at <= last && actor.top >= upper && actor.top <= lower ? row + 3 : 0
    best = Math.max(best, row)
  }
  return best
}

test('every jump of design 21 leaves room for an early or a late key press', () => {
  const level = course()
  for (const [name, jumping] of Object.entries({
    'room to step': { from: 380, top: 516, keys: left, points: [200, 330], lands: [154, 226, 446, 446] },
    'step to shelf': { from: 178, top: 446, keys: right, points: [178, 234], lands: [240, 392, 388, 412] },
    'up the shelf': { from: 280, top: 412, keys: right, points: [300, 372], lands: [362, 490, 388, 411] },
    'up to the fan': { from: 400, top: 388, keys: right, points: [420, 494], lands: [486, 530, 364, 387] },
    'chamber to step': { from: 320, top: 314, keys: left, points: [164, 310], lands: [122, 204, 234, 234] },
    'step to door': { from: 146, top: 234, keys: right, points: [146, 204], lands: [234, 360, 214, 214] },
  }))
    for (const role of [fire, water])
      for (const hold of [200, 40]) {
        const wide = takeOffs(level, role, { ...jumping, hold })
        assert.ok(wide >= 30, name + ' leaves only ' + wide + ' px with the key held for ' + hold)
      }
})

test('whoever drops down the outer shaft of design 21 takes its gems along, however the keys are held', () => {
  // Nobody can climb back up there, so a gem that is missed would be lost for good.
  const ways = {
    'key held outwards all the way': () => left,
    'key released at the edge': ({ at }) => (at > 88 ? left : 0),
    'key released later': ({ at }) => (at > 60 ? left : 0),
    'turned round in the air': ({ top }) => (top < 115 ? left : right),
    'jumped off the edge': ({ at }) => left | (at > 100 && at < 130 ? jump : 0),
    'steered back outwards below the slanted stone': ({ top }) => (top > 250 && top < 290 ? right : left),
    'jumped early': ({ at }) => left | (at > 180 && at < 200 ? jump : 0),
  }
  for (const [name, keys] of Object.entries(ways))
    for (const role of [fire, water]) {
      const level = design(21)
      const state = begin(level)
      const actor = state.players[role]
      for (let time = 0; time < 700 && actor.top < 500; time++) {
        const view = { ...actor, at: across(role, actor.left) }
        // Below the first slanted stone everybody has to turn inwards.
        press(level, state, role, view.at < 100 && view.top > 250 && view.top < 330 ? right : keys(view))
      }
      const missed = level.gems.filter(
        (gem, index) =>
          gem.role === role && across(role, gem.left) < 128 && gem.top < 400 && !(state.found & (1 << index)),
      )
      assert.deepEqual(missed, [], name + ' by ' + role)
    }
})
