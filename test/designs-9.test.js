// The ninth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { insideStone, validate } from '../admin/model.js'
import { begin, advance, actorHeight } from '../public/physics.js'
import { platformDepth } from '../public/machines.js'
import { design, player } from './play.js'

// The level with some levers thrown and the hatches where they belong then.
function opened(level, latches) {
  const state = begin(level)
  state.latches = latches
  for (const [index, pad] of level.pads.entries())
    if (pad.lever && latches & (1 << pad.channel)) state.levers[index] = state.switches[index] = -pad.rest
  for (const [index, hatch] of level.platforms.entries())
    state.platforms[index].offset = latches & (1 << hatch.channel) ? hatch.travel : 0
  return state
}
const put = (actor, left, top) =>
  Object.assign(actor, { left, top, horizontal: 0, velocity: 0, grounded: true })
// Walk with a key held and press jump at every possible moment. Returns how many moments in a row work, up to enough.
const enough = 13
function moments(level, { role, left, top, keys, lands }) {
  let row = 0
  let best = 0
  for (let press = 0; press < 130 && best < enough; press++) {
    const state = opened(level, 3)
    const actor = state.players[role]
    put(actor, left, top)
    let airborne = false
    for (let time = 0; time < 330 && state.dead < 0; time++) {
      const pressed = keys | (time >= press && time < press + 6 ? 4 : 0)
      advance(level, state, role ? [0, pressed] : [pressed, 0])
      airborne ||= time >= press && !actor.grounded
      if (airborne && actor.grounded && time > press + 6) break
    }
    row = state.dead < 0 && airborne && lands(actor) ? row + 1 : 0
    best = Math.max(best, row)
  }
  return best
}

test('design 9 can be finished with every gem', () => {
  const level = design(9)
  assert.deepEqual(validate(level), [])
  const { state, go, wait, leap, until, finish } = player(level)
  const [fire, water] = state.players
  const [upper, lower] = state.platforms
  // Fire takes the gem on the hill, drops through the gap and wades through the lava.
  leap(0, 1, [160, 260, 100, 34], true)
  go(0, 288)
  until(0, 1, (actor) => actor.top > 180 && actor.grounded)
  go(0, 85)
  until(0, 2, (actor) => actor.left > 480 && actor.grounded)
  go(0, 505)
  // Over both water pools, up along the handle, off its tip and out again.
  until(0, 1, (actor) => actor.top > 349)
  leap(0, -1, [282, 334, 350], true)
  leap(0, -1, [154, 195, 339, 12], true)
  until(0, 1, (actor) => actor.left < 30)
  assert.equal(state.latches, 0)
  until(0, 2, () => state.latches & 1)
  // Over the handle that has come down in front, then up to the thorn.
  until(0, 2, (actor) => actor.left > 100 && actor.grounded)
  go(0, 135)
  leap(0, 1, [154, 192, 339, 12], true)
  leap(0, 1, [282, 334, 350], true)
  leap(0, 1, [390, 480, 340, 11], true)
  until(0, 2, () => fire.left > 460)
  leap(0, 1, [480, 580, 295, 14], true)
  assert.equal(upper.offset, -95)
  // Back up through the lava and over the hill to the shaft.
  go(0, 560)
  until(0, 1, (actor) => actor.left < 530)
  leap(0, -1, [389, 456, 209, 24], true)
  until(0, 1, (actor) => actor.left < 135)
  leap(0, -1, [40, 98, 186])
  leap(0, 1, [168, 254, 104, 30], true)
  until(0, 2, (actor) => actor.left > 640)
  // Water walks round the slab and down both gaps to the other lever.
  until(1, 2, (actor) => actor.top > 200 && actor.grounded)
  until(1, 1, (actor) => actor.left < 1125)
  leap(1, -1, [960, 1042, 213, 10], true)
  until(1, 1, (actor) => actor.left < 890)
  until(1, 2, (actor) => actor.top > 283 && actor.grounded)
  until(1, 1, (actor) => actor.top > 380 && actor.grounded)
  until(1, 2, (actor) => actor.top > 455 && actor.grounded)
  leap(1, 1, [874, 938, 433], true)
  until(1, 2, (actor) => actor.top > 480 && actor.grounded)
  until(1, 1, (actor) => actor.left < 985)
  until(1, 0, (actor) => actor.top === 560 && actor.grounded)
  until(1, 1, (actor) => actor.left < 928)
  until(1, 2, () => state.latches & 2)
  // The jump back up starts from the handle on the way over it.
  leap(1, 1, [1002, 1107, 494, 9], true)
  go(1, 1060)
  wait(30)
  assert.equal(lower.offset, 95)
  leap(1, -1, [968, 1031, 410])
  until(1, 1, (actor) => actor.left < 910)
  leap(1, -1, [742, 830, 456], true)
  go(1, 765)
  leap(1, 1, [790, 842, 351, 12])
  go(1, 1068)
  leap(1, -1, [960, 1042, 213, 10])
  leap(1, -1, [805, 836, 179], true)
  // Both go down the shaft and through the two hatches.
  until(1, 1, (actor) => actor.top > 386 && actor.grounded)
  until(1, 2, (actor) => actor.top > 550 && actor.grounded)
  go(1, 625)
  until(0, 2, (actor) => actor.top > 240 && actor.grounded)
  until(0, 1, (actor) => actor.top > 386 && actor.grounded)
  until(0, 2, (actor) => actor.top > 550 && actor.grounded)
  // Each wades through the own pool, hops for the gem in it and jumps over the other one.
  const hop = (role) => {
    until(role, 4, (actor) => !actor.grounded)
    until(role, 0, (actor) => actor.grounded)
  }
  go(1, 444)
  hop(1)
  until(1, 1, (actor) => actor.left < 335)
  leap(1, -1, [112, 212, 502, 13], true)
  until(0, 1, (actor) => actor.left < 525)
  leap(0, -1, [317, 394, 513], true)
  go(0, 264)
  hop(0)
  // Around the end of the hall and back over the poison.
  for (const role of [1, 0]) {
    until(role, 1, (actor) => actor.top > 580 && actor.grounded)
    until(role, 2, (actor) => actor.left > 215)
    leap(role, 1, [309, 383, 640], true)
    until(role, 2, (actor) => actor.left > 350)
    leap(role, 1, [441, 536, 650, 11], true)
  }
  // Water holds the first button for Fire, Fire the second one for Water.
  go(1, 599)
  go(0, 780)
  assert.equal(state.active & 4, 4)
  go(0, 1151)
  wait(40)
  go(1, 1057)
  go(0, 963)
  finish()
})

test('ordinary timing is enough for every jump on the way through design 9', () => {
  const level = design(9)
  const jumps = {
    'small water': { role: 0, left: 445, top: 350, keys: 1, lands: ({ left }) => left < 334 && left > 282 },
    'wide water': { role: 0, left: 326, top: 350, keys: 1, lands: ({ left }) => left < 195 },
    'small water back': { role: 0, left: 288, top: 350, keys: 2, lands: ({ left }) => left > 390 },
    'wide water back': {
      role: 0,
      left: 158,
      top: 328,
      keys: 2,
      lands: ({ left }) => left > 282 && left < 334,
    },
    'up to the lava slab': {
      role: 0,
      left: 575,
      top: 282,
      keys: 1,
      lands: ({ left, top }) => left < 456 && top < 233,
    },
    'up to the hill': {
      role: 0,
      left: 45,
      top: 186,
      keys: 2,
      lands: ({ left, top }) => left > 160 && top < 133,
    },
    lava: { role: 1, left: 755, top: 456, keys: 2, lands: ({ left }) => left > 874 },
    'lava back': { role: 1, left: 930, top: 433, keys: 1, lands: ({ left }) => left < 830 },
    'lava in the hall': { role: 1, left: 385, top: 513, keys: 1, lands: ({ left }) => left < 212 },
    'water in the hall': {
      role: 0,
      left: 620,
      top: 572,
      keys: 1,
      lands: ({ left }) => left < 394 && left > 317,
    },
    'first poison': { role: 0, left: 200, top: 640, keys: 2, lands: ({ left }) => left > 309 && left < 383 },
    'second poison': { role: 1, left: 312, top: 640, keys: 2, lands: ({ left }) => left > 441 },
  }
  for (const [name, jump] of Object.entries(jumps)) {
    const ticks = moments(level, jump)
    assert.ok(ticks >= enough, name + ' works for ' + ticks + ' ticks')
  }
})

test('each lever of design 9 belongs to one player', () => {
  const level = design(9)
  // Water cannot jump over the lava under the hill, nor Fire over the water on the other side.
  for (const left of [104, 128])
    assert.equal(moments(level, { role: 1, left, top: 208, keys: 2, lands: (actor) => actor.left > 288 }), 0)
  for (const left of [1140, 1170])
    assert.equal(moments(level, { role: 0, left, top: 284, keys: 1, lands: (actor) => actor.left < 1013 }), 0)
  // Fire cannot reach the dry floor beside that pool from the gap above it either.
  for (const [left, keys] of [
    [1000, 2],
    [1130, 1],
  ])
    for (let turn = 0; turn < 100; turn += 3)
      for (const after of [0, 1, 2]) {
        const state = opened(level, 3)
        const [fire] = state.players
        put(fire, left, 204)
        for (let time = 0; time < 260 && state.dead < 0; time++)
          advance(level, state, [time < turn ? keys : after, 0])
        assert.ok(state.dead === 0 || fire.top < 223, 'Fire at ' + fire.left + ',' + fire.top)
      }
})

test('whoever gets past the handle of a lever in design 9 throws it on the way out', () => {
  const level = design(9)
  for (const [role, index] of [
    [0, 0],
    [1, 1],
  ]) {
    const pad = level.pads[index]
    const tip = pad.left - 26
    // Turning round on the handle only leads back down to its foot. Beyond the tip the way out throws it.
    for (const [turn, thrown] of [
      [tip + 30, 0],
      [tip + 16, 0],
      [tip + 4, 0],
      [tip - 1, 1],
      [tip - 6, 1],
      [tip - 12, 1],
      [tip - 19, 1],
    ]) {
      const { state, until } = player(level)
      put(state.players[role], pad.left + 70, pad.top)
      until(role, 1, (actor) => actor.left < turn)
      until(role, 2, (actor) => actor.left > pad.left + 75, 300)
      assert.equal(state.latches, thrown << pad.channel, 'turned at ' + turn)
    }
  }
})

test('whoever falls into the shaft of design 9 too early climbs out again', () => {
  const level = design(9)
  for (const role of [0, 1]) {
    const { state, until, leap } = player(level)
    put(state.players[role], 640, 179)
    until(role, 2, (actor) => actor.top > 240 && actor.grounded)
    until(role, 1, (actor) => actor.left < 600)
    assert.equal(state.players[role].top, 364)
    until(role, 2, (actor) => actor.left > 775)
    leap(role, 1, [805, 836, 179])
    // Fire still has to go back over the hill.
    if (role) continue
    leap(role, -1, [530, 680, 179], true)
    until(role, 1, (actor) => actor.left < 590)
    leap(role, -1, [440, 518, 89, 15], true)
    until(role, 1, (actor) => actor.left < 122 && actor.grounded)
  }
  // Water has not pulled the own lever yet when the upper hatch lets her through.
  const { state, until, leap } = player(level)
  const water = state.players[1]
  state.latches = 1
  state.platforms[0].offset = level.platforms[0].travel
  put(water, 700, 311)
  until(1, 1, (actor) => actor.top > 386 && actor.grounded)
  until(1, 2, (actor) => actor.top === 476)
  until(1, 1, (actor) => actor.left < 580)
  leap(1, 1, [613, 680, 343, 22])
  until(1, 2, (actor) => actor.left > 775)
  leap(1, 1, [805, 836, 179])
})

test('a hatch of design 9 that closes never catches anyone', () => {
  const level = design(9)
  const stone = { ...level, platforms: [] }
  for (const [index, hatch] of level.platforms.entries())
    for (let left = hatch.left + 12; left <= hatch.left + hatch.width - 12; left += 6)
      for (const rise of [-20, 0, 20, 40, 60])
        for (const keys of [0, 1, 2]) {
          if (insideStone(stone, left, hatch.top + rise)) continue
          const state = opened(level, 3)
          state.latches = 3 & ~(1 << hatch.channel)
          const [actor] = state.players
          Object.assign(actor, { left, top: hatch.top + rise, grounded: false })
          for (let time = 0; time < 240; time++) advance(level, state, [time < 40 ? keys : 0, 0])
          // Its front edge may touch them.
          const closing = {
            ...hatch,
            left: hatch.left + state.platforms[index].offset + 0.02,
            width: hatch.width - 0.04,
          }
          assert.ok(
            !insideStone({ floors: [], platforms: [closing] }, actor.left, actor.top),
            'caught at ' + actor.left + ',' + actor.top,
          )
        }
})

test('nobody walks or jumps up through a closed hatch of design 9, nor keeps it from opening', () => {
  const level = design(9)
  const [hatch] = level.platforms
  for (const role of [0, 1])
    for (let press = 0; press < 90; press += 2) {
      const state = begin(level)
      const actor = state.players[role]
      const hold = (keys, ticks) => {
        for (let time = 0; time < ticks; time++) {
          advance(level, state, role ? [0, keys] : [keys, 0])
          assert.ok(actor.top - actorHeight > hatch.top + platformDepth - 0.02, 'through at ' + press)
        }
      }
      put(actor, 600, 447)
      hold(1, press)
      hold(6, 60)
      hold(1, 120)
      // The partner throws the lever again while somebody waits right under the hatch.
      state.latches = 1
      hold(0, 120)
      assert.equal(state.platforms[0].offset, hatch.travel)
    }
})

// The take-off points of a run, one pixel apart, from which a jump with the key held for some ticks lands well.
function takeoffs(level, { role, left, top, keys, from, to, hold, lands }) {
  let count = 0
  for (let takeoff = from; takeoff <= to; takeoff++) {
    const state = opened(level, 3)
    const actor = state.players[role]
    const press = (pressed) => advance(level, state, role ? [0, pressed] : [pressed, 0])
    put(actor, left, top)
    const ahead = () => (takeoff - actor.left) * (keys === 2 ? 1 : -1) > 0
    for (let time = 0; time < 200 && ahead() && state.dead < 0; time++) press(keys)
    if (ahead()) continue
    for (let time = 0; time < 200 && state.dead < 0; time++) {
      press((time < hold ? keys : 0) | (time < 5 ? 4 : 0))
      if (time > 8 && actor.grounded) break
    }
    if (state.dead < 0 && actor.grounded && lands(actor)) count++
  }
  return count
}

test('the jumps on the way back up in design 9 leave room for the take-off', () => {
  const level = design(9)
  // From Fire's ledge onto the hill, past the end of the first slab.
  const hill = { role: 0, left: 20, top: 176, keys: 2, from: 60, to: 109, hold: 200 }
  const up = takeoffs(level, { ...hill, lands: ({ left, top }) => left > 160 && top < 134 })
  assert.ok(up >= 30, 'hill ' + up)
  // From beside the lava onto the tip of Water's slab, straight from a stand.
  let tip = 0
  for (let left = 754; left < 790; left++) {
    const state = opened(level, 3)
    const water = state.players[1]
    put(water, left, 456)
    for (let time = 0; time < 120 && state.dead < 0; time++) {
      advance(level, state, [0, 2 | (time < 5 ? 4 : 0)])
      if (time > 8 && water.grounded) break
    }
    if (state.dead < 0 && water.top < 363) tip++
  }
  assert.ok(tip >= 24, 'tip ' + tip)
})

test('Fire comes over the lever and the thorn of design 9 and has time for both pools', () => {
  const level = design(9)
  const { state, until } = player(level)
  const [fire] = state.players
  put(fire, 44, 350)
  state.latches = 1
  state.levers[0] = 1
  until(0, 2, (actor) => actor.left > 166)
  assert.ok(fire.grounded && fire.top < 331)
  const [, wide, small] = level.pools
  const island = ({ left }) => left > wide.left + wide.width && left < small.left
  const thorn = { role: 0, left: 44, top: 350, keys: 2, from: 164, to: 181, lands: island }
  for (const hold of [60, 200]) assert.equal(takeoffs(level, { ...thorn, hold }), 18)
  const run = { role: 0, left: 505, top: 282, keys: 1, from: 393, to: 418, lands: island }
  for (const hold of [44, 48]) assert.ok(takeoffs(level, { ...run, hold }) >= 24)
})

test('either player may go first through the last gate of design 9', () => {
  const level = design(9)
  for (const first of [0, 1]) {
    const { state, go, wait } = player(level)
    const [before, beyond] = level.pads.filter((pad) => !pad.lever).map((pad) => pad.left)
    put(state.players[first], 640, 668)
    put(state.players[1 - first], 560, 668)
    go(1 - first, before)
    wait(30)
    go(first, beyond)
    wait(30)
    go(1 - first, level.exits[1 - first].left)
    go(first, level.exits[first].left)
    wait(120)
    assert.ok(state.rank)
  }
})

test('Fire can let go anywhere on the small hill of design 9 without sliding into the water', () => {
  const level = design(9)
  for (let stop = 142; stop <= 192; stop++) {
    const state = begin(level)
    const [fire] = state.players
    Object.assign(fire, { left: 110, top: 350, grounded: true })
    state.levers[0] *= -1
    for (let time = 0; time < 400; time++) advance(level, state, [fire.left < stop && time < 200 ? 2 : 0, 0])
    assert.equal(state.dead, -1, 'slid in after letting go at ' + stop)
  }
})
