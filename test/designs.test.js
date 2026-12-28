// Ozan's own designs, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { advance, begin, finishDuration, jumpKey } from '../public/physics.js'
import { gateEdges } from '../public/machines.js'
import { design, player } from './play.js'

test('design 1 can be finished with every gem', () => {
  const level = design(1)
  assert.deepEqual(validate(level), [])
  const { state, go, wait } = player(level)
  const [fire, water] = state.players
  // Each crosses the pool of the other and climbs the right-hand block.
  go(0, 1075, [790])
  go(0, 1150, [1075])
  go(1, 1040, [545])
  go(0, 1000, [1125])
  go(1, 1150, [1075])
  go(0, 640, [885])
  go(1, 1000, [1125])
  go(1, 640, [885])
  // The lever brings the left platform down for both.
  go(0, 215)
  wait(90)
  assert.equal(state.platforms[0].offset, 84)
  go(0, 60, [150])
  go(0, 325, [100])
  go(1, 60, [150])
  go(1, 200, [100])
  // Fire holds the first button while Water rides up and holds the second.
  wait(70)
  assert.equal(state.platforms[1].offset, 76)
  go(1, 1130, [290, 1035])
  go(0, 420)
  wait(90)
  assert.equal(water.top, 275)
  go(1, 969, [1090])
  wait(70)
  go(0, 1130, [1035])
  go(1, 900)
  wait(90)
  assert.equal(fire.top, 275)
  go(0, 1030, [1090])
  // The crate becomes a step up to the left wall.
  go(1, 780)
  const [crate] = state.crates
  for (let time = 0; time < 900 && crate.left > 190; time++) advance(level, state, [0, 1])
  assert.ok(crate.left <= 190 && crate.top === 250, 'crate at ' + crate.left + ',' + crate.top)
  for (const role of [1, 0]) {
    go(role, 260)
    go(role, 189, [250])
    go(role, 44, [180])
  }
  for (const role of [1, 0]) go(role, 350, [160])
  go(0, 334, [350])
  go(1, 1144)
  go(0, 1030)
  for (let time = 0; time < finishDuration && !state.rank; time++) advance(level, state, [0, 0])
  assert.ok(state.rank)
  assert.equal(state.found, (1 << level.gems.length) - 1)
})

test('a crate that slid down either side of the hill in design 1 can be pushed over it again', () => {
  const level = design(1)
  for (const [from, side, foot] of [
    [600, 1, [527, 550]],
    [860, -1, [907, 1020]],
  ]) {
    const { state, wait, until } = player(level)
    const [fire] = state.players
    const [crate] = state.crates
    const ramp = level.ramps.find(({ left, width }) => from > left && from < left + width)
    const top = ramp.top + ((ramp.end - ramp.top) * (from - ramp.left)) / ramp.width
    Object.assign(crate, { left: from, top })
    wait(120)
    // It comes to rest well before the edge, with room for someone behind it.
    assert.ok(crate.top === 250 && crate.left > foot[0] && crate.left < foot[1], 'crate at ' + crate.left)
    Object.assign(fire, { left: crate.left - side * 60, top: 250 })
    until(0, side > 0 ? 2 : 1, () => crate.top === 204 && (crate.left - 728) * side >= 0, 1800)
  }
})

test('design 2 can be finished with every gem', () => {
  const level = design(2)
  assert.deepEqual(validate(level), [])
  const { state, go, wait, leap, finish } = player(level)
  const [fire, water] = state.players
  go(0, 560)
  leap(1, 1, [183, 260, 590])
  go(1, 440)
  go(1, 560)
  // Now they trade places: Fire goes over the top, Water wades below.
  go(0, 630)
  leap(0, 1, [676, 760, 590])
  go(0, 945)
  go(0, 1020)
  go(1, 1020)
  for (const role of [0, 1]) {
    leap(role, 1, [1070, 1190, 580, 21])
    go(role, 1150)
    leap(role, -1, [1000, 1080, 472, 14])
    go(role, role ? 740 : 1006)
    if (!role) wait(60)
  }
  go(1, 164)
  wait(60)
  go(0, 210)
  const climb = (role) => {
    go(role, 118)
    leap(role, -1, [20, 100, 398])
    go(role, 88)
    leap(role, 1, [160, 230, 345])
    go(role, 218)
    leap(role, 1, [285, 415, 290, 40])
    leap(role, 1, [497, 690, 322])
    go(role, 566)
    go(role, 634)
    go(role, 684)
    leap(role, 1, [765, 895, 290, 40])
    leap(role, 1, [966, 1040, 345])
    go(role, 1000)
    leap(role, 1, [1022, 1100, 275])
    go(role, 1080)
    leap(role, 1, [1094, 1180, 201])
    go(role, 1112)
    leap(role, -1, [960, 1052, 150])
    go(role, 1000)
    leap(role, -1, [936, 990, 124])
    leap(role, -1, [820, 955, 99, 20])
    go(role, 720)
    leap(role, -1, [400, 560, 99], true)
  }
  climb(0)
  climb(1)
  go(0, 303)
  go(1, 190)
  go(0, 76)
  assert.ok(fire.top === 99 && water.top === 99)
  finish()
})

test('design 3 can be finished with every gem', () => {
  const level = design(3)
  assert.deepEqual(validate(level), [])
  const { state, go, wait, leap, until, finish } = player(level)
  // Each walks through the matching pool, over the hill and up the far side.
  const cross = (role) => {
    const side = role ? -1 : 1
    const mirror = (left) => (role ? 1200 - left : left)
    const reach = (from, to, top, slack) =>
      role ? [1200 - to, 1200 - from, top, slack] : [from, to, top, slack]
    go(role, mirror(640))
    leap(role, side, reach(697, 775, 521))
    go(role, mirror(1100))
    leap(role, side, reach(1115, 1190, 476))
    go(role, mirror(1184))
    leap(role, -side, reach(940, 1060, 435, 15), true)
    go(role, mirror(985))
    // Up beside the fan, then into the jet.
    leap(role, side, reach(1010, 1076, 348))
    const steer = role ? 1 : 2
    until(role, steer, (actor) => actor.top < 340)
    go(role, mirror(1133), [], true)
    until(role, 0, (actor) => actor.top < 70)
    until(role, 3 - steer, (actor) => actor.grounded)
    assert.equal(state.players[role].top, 79)
    go(role, mirror(700))
    leap(role, -side, reach(400, 556, 79), true)
    go(role, mirror(438))
    wait(40)
  }
  cross(0)
  cross(1)
  for (const role of [0, 1]) {
    const side = role ? -1 : 1
    const mirror = (left) => (role ? 1200 - left : left)
    // Down onto the tower, across the last pool and through the door.
    const [ahead, back] = role ? [1, 2] : [2, 1]
    until(role, ahead, (actor) => actor.top > 100 && actor.grounded)
    // Over the top for the own gem on the slope of the partner, and back up before the feet slide off.
    until(role, ahead | jumpKey, (actor) => mirror(actor.left) > 600)
    until(role, ahead, (actor) => mirror(actor.left) > 682)
    until(role, back | jumpKey, (actor) => mirror(actor.left) < 590 && actor.grounded)
    assert.ok(state.found & (1 << (role ? 18 : 19)))
    go(role, mirror(496))
    leap(role, -side, role ? [780, 907, 299] : [293, 420, 299])
    go(role, mirror(355))
    until(role, role ? 1 : 2, (actor) => actor.grounded && actor.top > 370)
    go(role, level.exits[role].left)
  }
  finish()
  assert.ok(state)
})

test('the gem on the slope of the partner in design 3 leaves room to turn round', () => {
  const level = design(3)
  for (const role of [0, 1])
    for (let turn = 676; turn <= 700; turn += 4) {
      const { state, until } = player(level)
      const mirror = (left) => (role ? 1200 - left : left)
      const [ahead, back] = role ? [1, 2] : [2, 1]
      Object.assign(state.players[role], { left: 600, top: 178, grounded: true })
      until(role, ahead, (actor) => mirror(actor.left) > turn)
      until(role, back | jumpKey, (actor) => mirror(actor.left) < 590)
      assert.ok(state.found & (1 << (role ? 18 : 19)), 'turned at ' + turn)
    }
})

test('nobody lands or rides inside the walls beside the baskets of design 4', () => {
  const level = design(4)
  for (let left = 40; left <= 100; left += 6)
    for (let hold = 6; hold <= 80; hold += 4) {
      const state = begin(level)
      state.pulleys[0].travel = -160
      const [fire] = state.players
      Object.assign(fire, { left, top: 321 })
      for (let time = 0; time < 200; time++) {
        advance(level, state, [(time < hold ? 2 : 0) | (time ? 0 : 4), 0])
        if (fire.grounded && fire.top > 258) assert.ok(fire.left <= 106.5, 'in the wall at ' + fire.left)
      }
    }
  const state = begin(level)
  Object.assign(state.players[0], { left: 70, top: 641 })
  Object.assign(state.crates[0], { left: 929, top: 131 })
  Object.assign(state.players[1], { left: 929, top: 85 })
  let buried = 0
  for (let time = 0; time < 400; time++) {
    advance(level, state, [0, 0])
    const [crate] = state.crates
    if (crate.top > 140 && crate.top - 46 < 356 && crate.left + 23 > 934.5) buried++
  }
  assert.equal(state.crates[0].top, 451)
  assert.ok(buried < 15, 'crate in the wall for ' + buried + ' ticks')
})
// Where the players stand once the scales have done their work.
function besideLava(level, { left, top }, presses) {
  const state = begin(level)
  state.pulleys[0].travel = -160
  const [fire, water] = state.players
  Object.assign(state.crates[0], { left: 886, top: 451, grounded: true })
  const hold = () => Object.assign(water, { left: presses ? 1013 : 1040, top: 333, grounded: true })
  hold()
  for (let time = 0; time < 90; time++) {
    Object.assign(fire, { left: 420, top: 234, grounded: true })
    advance(level, state, [0, 0])
  }
  assert.equal(state.gates[0], presses ? 1 : 0)
  Object.assign(fire, { left, top, horizontal: 0, velocity: 0, grounded: true })
  return state
}
test('the button of design 4 opens the way to the lever and shuts the way over the lava', () => {
  const level = design(4)
  const reaches = (spot, keys, presses, done) => {
    const state = besideLava(level, spot, presses)
    for (let time = 0; time < 300; time++) {
      advance(level, state, [typeof keys === 'function' ? keys(time) : keys, 0])
      if (done(state.players[0], state)) return true
    }
    return false
  }
  for (const jumps of [0, 4]) {
    const over = (direction) => (time) => direction | (time % 40 < 20 ? jumps : 0)
    const right = (fire) => fire.top <= 234 && fire.left > 260
    const left = (fire) => fire.left < 160
    assert.ok(reaches({ left: 160, top: 234 }, over(2), false, right))
    assert.ok(!reaches({ left: 160, top: 234 }, over(2), true, right))
    assert.ok(!reaches({ left: 300, top: 234 }, over(1), true, left))
    assert.ok(!reaches({ left: 300, top: 112 }, over(1), false, left))
  }
  const hop = (time) => 1 | (time < 10 ? 4 : 0)
  assert.ok(reaches({ left: 300, top: 112 }, hop, true, (fire) => fire.left < 160 && fire.top <= 92))
})
test('the gate of design 4 pushes Fire out of the lava to the nearer side', () => {
  const level = design(4)
  for (const offset of [-20, -5, 5, 20]) {
    const state = besideLava(level, { left: 212 + offset, top: 234 }, false)
    const [fire, water] = state.players
    water.left = 1013
    for (let time = 0; time < 120; time++) advance(level, state, [0, 0])
    assert.equal(state.gates[0], 1)
    assert.ok((fire.left - 212) * Math.sign(offset) >= 27.9, offset + ' to ' + fire.left)
    assert.equal(state.dead, -1)
  }
})
test('the gate before the doors of design 4 comes up out of the stone and hangs nowhere', () => {
  const level = design(4)
  assert.equal(level.gates.length, 2)
  const [, gate] = level.gates
  assert.deepEqual(gateEdges(gate, 0), [409, 547])
  assert.deepEqual(gateEdges(gate, 1), [547, 685])
  for (const open of [false, true])
    for (const [from, keys] of [
      [360, 1],
      [300, 2],
    ]) {
      const state = begin(level)
      if (open) state.latches = 1
      for (let time = 0; time < 60; time++) advance(level, state, [0, 0])
      const [fire] = state.players
      Object.assign(fire, { left: from, top: 547, grounded: true })
      for (let time = 0; time < 60; time++) advance(level, state, [keys, 0])
      assert.equal((fire.left - 334) * (from - 334) < 0, open)
    }
})
test('nothing but stone is left on the upper way of design 4', () => {
  const level = design(4)
  const state = begin(level)
  const [fire] = state.players
  Object.assign(fire, { left: 640, top: 136 })
  for (let time = 0; time < 60; time++) advance(level, state, [2, 0])
  assert.ok(fire.left > 713)
})

test('Water cannot push the crate of design 4 off its basket and drop Fire', () => {
  const level = design(4)
  for (let left = 851; left <= 873; left += 2)
    for (const keys of [2, 6]) {
      const state = begin(level)
      state.pulleys[0].travel = -160
      const [fire, water] = state.players
      const [crate] = state.crates
      Object.assign(fire, { left: 70, top: 321, grounded: true })
      Object.assign(crate, { left: Math.max(left + 36, 886), top: 451, grounded: true })
      Object.assign(water, { left, top: 451, grounded: true })
      for (let time = 0; time < 400; time++) advance(level, state, [0, time % 90 < 45 ? 2 : keys])
      assert.equal(fire.top, 321, 'from ' + left + ' the crate went to ' + crate.left)
      assert.ok(crate.left < 934)
    }
})

test('design 4 can be finished with every gem', () => {
  const level = design(4)
  assert.deepEqual(validate(level), [])
  const { state, go, wait, leap, until, finish } = player(level)
  const [fire, water] = state.players
  go(0, 124)
  leap(0, -1, [30, 113, 641])
  go(0, 70)
  // The crate alone only balances Fire. Water's weight sets the chain moving.
  until(1, 1, (actor) => actor.left < 930 && actor.grounded)
  assert.ok(Math.abs(state.pulleys[0].travel - 160) < 6)
  // Below the overhang the crate gives way, and the gems in the shaft come within reach.
  until(1, 1, () => state.pulleys[0].travel === -160)
  assert.equal(state.pulleys[0].travel, -160)
  assert.equal(fire.top, 321)
  leap(0, 1, [116, 200, 245, 13])
  go(0, 420)
  leap(0, 1, [450, 550, 186])
  go(0, 530)
  leap(0, 1, [550, 700, 136])
  // Water climbs to the button. The gate goes down behind Fire and opens the way to the lever.
  // She hops over the stop that keeps the crate on the basket.
  leap(1, 1, [975, 1060, 471], true)
  until(1, 2, (actor) => actor.left > 1040)
  go(1, 985)
  leap(1, 1, [1078, 1186, 412, 14], true)
  go(1, 1131)
  leap(1, -1, [990, 1096, 333, 20])
  go(1, 1013)
  wait(80)
  assert.equal(state.gates[0], 1)
  go(0, 640)
  leap(0, -1, [225, 392, 125, 14], true)
  go(0, 262)
  leap(0, -1, [190, 238, 92])
  until(0, 1, (actor) => actor.left < 100)
  leap(0, -1, [10, 62, 90], true)
  go(0, 34)
  leap(0, 1, [78, 120, 92])
  // The lever is thrown on the way back, so passing it always leaves the doors open.
  // Fire waits before the ramp, where nobody can stand.
  go(0, 350)
  wait(60)
  assert.equal(state.gates[1], 1)
  assert.ok(water.top < 340)
  // Fire climbs back over the stairs and drops down the middle.
  until(0, 2, (actor) => actor.left > 470 && actor.grounded)
  go(0, 530)
  leap(0, 1, [550, 700, 136])
  go(0, 690)
  leap(0, 1, [728, 815, 285])
  leap(0, -1, [600, 724, 355])
  go(0, 630)
  leap(0, -1, [420, 560, 422], true)
  go(0, 486)
  leap(0, 1, [620, 765, 567], true)
  go(0, 660)
  // Water leaves the button, takes the outer steps and crosses the poison.
  until(1, 2, (actor) => actor.top === 401)
  until(1, 1, (actor) => actor.top > 440 && actor.grounded)
  until(1, 2, (actor) => actor.top > 520 && actor.grounded)
  until(1, 1, (actor) => actor.left < 1000)
  go(1, 961)
  leap(1, -1, [620, 768, 567], true)
  go(1, 728)
  const [fireDoor, waterDoor] = level.exits
  leap(0, -1, [410, 518, 589], true)
  go(0, 458)
  leap(0, -1, [345, 382, 547], true)
  go(0, fireDoor.left)
  leap(1, -1, [410, 518, 589], true)
  go(1, 500)
  leap(1, -1, [345, 382, 547], true)
  go(1, waterDoor.left)
  finish()
})
