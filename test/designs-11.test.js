// The eleventh drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

test('design 11 can be finished with every gem', () => {
  const level = design(11)
  assert.deepEqual(validate(level), [])
  const { state, go, leap, until, finish } = player(level)
  const [upper, lower] = state.balls
  // Over the roof: Water jumps the lava, Fire jumps both waters.
  leap(1, 1, [245, 299, 138], true)
  until(1, 2, (actor) => actor.left > 440)
  leap(1, 1, [579, 622, 138], true)
  go(1, 780)
  go(1, 882)
  leap(0, 1, [245, 299, 138], true)
  leap(0, 1, [437, 480, 138], true)
  until(0, 2, (actor) => actor.left > 580)
  leap(0, 1, [761, 801, 138], true)
  // Water sends the lower ball down its shaft, Fire is at the upper one meanwhile.
  until(1, 2, () => lower.top > 300)
  leap(0, 1, [890, 935, 124], true)
  until(0, 2, () => upper.top > 160)
  assert.equal(state.gates[3], 1)
  // The gem above the shaft, then back over the roof and down on the left.
  leap(0, 1, [1118, 1166, 80])
  until(0, 1, (actor) => actor.left < 1000 && actor.grounded)
  leap(0, -1, [761, 801, 138], true)
  leap(0, -1, [579, 623, 138], true)
  until(0, 1, (actor) => actor.left < 490)
  leap(0, -1, [257, 299, 138], true)
  until(1, 1, (actor) => actor.left < 940)
  leap(1, -1, [866, 896, 252])
  leap(1, -1, [801, 866, 204])
  leap(1, -1, [740, 801, 138])
  until(1, 1, (actor) => actor.left < 630)
  leap(1, -1, [380, 480, 138], true)
  assert.equal(state.gates[2], 1)
  for (const role of [0, 1]) {
    until(role, 1, (actor) => actor.top === 270)
    until(role, 1, (actor) => actor.top >= 365 && actor.grounded)
  }
  go(0, 40)
  // Through the white gate.
  for (const role of [1, 0]) {
    until(role, 2, (actor) => actor.left > 335)
    leap(role, 1, [374, 451, 390], true)
    leap(role, 1, [451, 547, 340, 30], true)
    until(role, 2, (actor) => actor.left > 700)
    go(role, role ? 840 : 780)
  }
  // Down the stairs. Water goes left to the green lever, Fire wades to the red one.
  for (const role of [1, 0]) until(role, 2, (actor) => actor.top >= 434 && actor.grounded)
  until(1, 1, (actor) => actor.top === 482)
  leap(1, -1, [447, 670, 512], true)
  until(1, 1, (actor) => actor.top >= 610 && actor.grounded)
  until(1, 2, () => state.gates[0] === 1)
  until(0, 1, (actor) => actor.left < 720)
  until(0, 0, (actor) => actor.top === 562)
  until(0, 2, (actor) => actor.top >= 604 && actor.grounded)
  until(0, 1, () => state.gates[1] === 1)
  // Both climb back and jump from the hill to their doors.
  until(1, 1, (actor) => actor.left < 110)
  leap(1, -1, [16, 67, 610], true)
  leap(1, 1, [100, 200, 533])
  until(1, 2, (actor) => actor.left > 600)
  leap(1, 1, [735, 860, 482], true)
  until(0, 2, (actor) => actor.left > 830)
  leap(0, 1, [866, 933, 604])
  leap(0, -1, [700, 830, 562], true)
  until(0, 1, (actor) => actor.left < 700)
  leap(0, -1, [500, 670, 512])
  leap(0, 1, [735, 860, 482], true)
  for (const role of [1, 0]) {
    leap(role, 1, [866, 933, 458], true)
    leap(role, 1, [933, 996, 434], true)
    go(role, 975)
    leap(role, -1, [700, 866, 372], true)
    until(role, 1, (actor) => actor.left < 545)
    if (role) {
      leap(1, 1, [611, 700, 270])
      go(1, 708)
    } else {
      leap(0, -1, [360, 453, 270], true)
      go(0, 354)
    }
  }
  finish()
})

const still = { horizontal: 0, velocity: 0, grounded: true }
const aside = [40, 142]
// One player starts anywhere, the other one stays out of the way. Channels in the mask are held on.
function stage(level, role, spot, mask = 0) {
  const state = begin(level)
  Object.assign(state.players[role], still, { left: spot[0], top: spot[1] })
  Object.assign(state.players[1 - role], still, { left: aside[0], top: aside[1] })
  state.latches = mask
  for (let time = 0; time < (mask ? 120 : 1); time++) advance(level, state, [0, 0])
  return state
}
const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
const [green, red, white] = [4, 8, 32]

test('each ball of design 11 finds its own button however it is pushed', () => {
  const level = design(11)
  for (const role of [0, 1])
    for (let start = 872; start <= 908; start += 6)
      for (let stop = 0; stop < 90; stop += 9) {
        // First a push that breaks off somewhere, then another one.
        const state = stage(level, role, [start, start < 884 ? 252 : 270])
        const [upper, lower] = state.balls
        for (let time = 0; time < 900 && !state.active; time++)
          press(level, state, role, lower.top < 274 && (time < stop || time > stop + 60) ? 2 : 0)
        assert.equal(state.active, 2, 'lower ball at ' + lower.left + ',' + lower.top)
        // The upper one has waited in front of its gate or is still where it was.
        if (stop % 2) upper.left = 1110
        Object.assign(state.players[role], still, { left: 1000 + stop / 2, top: 142 })
        for (let time = 0; time < 1200 && !(state.active & white); time++)
          press(level, state, role, upper.left < 1140 && (time < stop || time > stop + 60) ? 2 : 0)
        assert.equal(state.active, 2 | white, 'upper ball at ' + upper.left + ',' + upper.top)
      }
})

test('the upper ball of design 11 waits for the lower one', () => {
  const level = design(11)
  for (const delay of [0, 20, 60, 100, 150, 200, 260, 400]) {
    // Both players push at once or one after the other. The bridge is always there in time.
    const state = stage(level, 0, [1015, 142])
    Object.assign(state.players[1], still, { left: 882, top: 252 })
    const [upper, lower] = state.balls
    for (let time = 0; time < 1500; time++) {
      if (!(state.active & 2)) assert.ok(upper.left <= 1110.01 && upper.top < 142.01)
      advance(level, state, [upper.left < 1140 ? 2 : 0, time > delay && lower.top < 274 ? 2 : 0])
    }
    assert.equal(state.active, 2 | white, 'after ' + delay)
    assert.equal(state.gates[2], 1)
  }
})

test('a ball of design 11 that was pushed to the left comes back', () => {
  for (const role of [0, 1])
    for (const [index, from, top, step, rest] of [
      [0, 1090, 142, [905, 933, 124], 951],
      [1, 985, 270, [868, 896, 252], 912],
    ]) {
      const { state, leap, until } = player(design(11))
      const ball = state.balls[index]
      Object.assign(state.players[1 - role], { left: aside[0], top: aside[1] })
      Object.assign(state.players[role], still, { left: from, top })
      for (let time = 0; time < 300; time++) press(design(11), state, role, 1)
      assert.ok(Math.abs(ball.left - rest) < 0.5 && Math.abs(ball.top - top) < 0.1, 'at ' + ball.left)
      // Over the ball onto the step behind it.
      leap(role, -1, step, true)
      until(role, 2, () => ball.left > (index ? 1000 : 1105))
    }
})

test('only the balls of design 11 fit into the two shafts', () => {
  const level = design(11)
  level.balls = []
  for (const role of [0, 1])
    for (const [spot, edge] of [
      [[1040, 142], 1118.1],
      [[930, 270], 987.1],
    ])
      for (let time = 0; time < 70; time += 2) {
        const state = stage(level, role, spot, 2)
        for (let tick = 0; tick < 200; tick++) {
          press(level, state, role, 2 | (tick >= time && tick < time + 6 ? 4 : 0))
          const { left, top } = state.players[role]
          assert.ok(left < edge || top <= (spot[1] === 142 ? 80 : 210), 'in at ' + left + ',' + top)
        }
      }
})

// How many ticks in a row a jump may start in, with the direction held or let go in the air.
function chances(level, role, spot, direction, [from, to, top, slack = 1], mask = 0) {
  const walk = stage(level, role, spot, mask)
  const steer = direction > 0 ? 2 : 1
  let good = 0
  // Every second tick is tried.
  for (let time = 0; time < 100 && walk.dead < 0; time += 2) {
    const lands = [200, 60, 40, 25].some((hold) => {
      if (!walk.players[role].grounded) return false
      const state = structuredClone(walk)
      for (let tick = 0; tick < 200 && state.dead < 0; tick++) {
        press(level, state, role, (tick < hold ? steer : 0) | (tick < 6 ? 4 : 0))
        const actor = state.players[role]
        if (tick > 8 && actor.grounded)
          return actor.left > from && actor.left < to && Math.abs(actor.top - top) <= slack
      }
      return false
    })
    if (lands) good += 2
    press(level, walk, role, steer)
    press(level, walk, role, steer)
  }
  return good
}

test('every jump that design 11 asks for leaves room for the thumb', () => {
  const level = design(11)
  level.balls = []
  const asked = [
    // Fire over both waters and back, Water over the lava and back.
    [0, [257, 138], 1, [437, 640, 138]],
    [0, [450, 138], 1, [761, 870, 138]],
    [0, [795, 138], -1, [480, 623, 138]],
    [0, [560, 138], -1, [245, 299, 138]],
    [1, [400, 138], 1, [579, 760, 138]],
    [1, [700, 138], -1, [300, 480, 138]],
    [0, [820, 657], 1, [866, 933, 604]],
    [0, [915, 604], -1, [700, 830, 562]],
    [0, [720, 562], -1, [447, 670, 512]],
    [1, [120, 657], -1, [16, 67, 610]],
    [1, [30, 610], 1, [100, 320, 533]],
  ]
  for (const role of [0, 1])
    asked.push(
      [role, [120, 142], 1, [245, 299, 138]],
      [role, [780, 138], 1, [890, 1100, 142, 18.1]],
      [role, [990, 142], -1, [761, 813, 138]],
      [role, [970, 270], -1, [854, 908, 252]],
      [role, [885, 252], -1, [789, 878, 204]],
      [role, [855, 204], -1, [761, 813, 138]],
      [role, [25, 365], 1, [104, 228, 281, 11.5]],
      [role, [150, 270], 1, [216, 257, 204]],
      [role, [235, 204], 1, [245, 299, 138]],
      [role, [340, 416], 1, [374, 451, 390]],
      [role, [395, 390], 1, [451, 560, 347, 25]],
      [role, [540, 322], -1, [400, 465, 270], green],
      [role, [518, 322], 1, [599, 680, 270], red | white],
      [role, [985, 434], -1, [800, 878, 372]],
      [role, [880, 458], 1, [921, 996, 434]],
      [role, [800, 482], 1, [854, 933, 458]],
      [role, [800, 482], -1, [447, 682, 512]],
      [role, [600, 512], 1, [723, 866, 482]],
    )
  for (const jump of asked) {
    const good = chances(level, ...jump)
    assert.ok(good >= 20, good + ' ticks for ' + JSON.stringify(jump))
  }
})

test('below the white gate of design 11 each player has a side of their own', () => {
  const level = design(11)
  level.balls = []
  for (let time = 0; time < 140; time += 2) {
    // Fire at both ends of the wide water, Water at both ends of both lavas.
    for (const [role, spot, keys] of [
      [0, [110, 533], 2],
      [0, [440, 517], 1],
      [1, [600, 512], 2],
      [1, [880, 604], 1],
      [1, [930, 604], 1],
      [1, [560, 657], 2],
    ]) {
      const state = stage(level, role, spot)
      const actor = state.players[role]
      for (let tick = 0; tick < 260 && state.dead < 0; tick++) {
        press(level, state, role, keys | (tick >= time && tick < time + 6 ? 4 : 0))
        if (state.dead >= 0) continue
        if (!role) assert.ok(actor.left > 180 && keys === 1 ? actor.left > 189 : actor.left < 386)
        else if (spot[1] === 657) assert.ok(actor.left < 802)
        else if (keys === 1) assert.ok(actor.left > 646 && actor.top > 512)
        else assert.ok(actor.top < 562 || actor.left < 675, 'past the lava at ' + actor.left)
      }
    }
    // Neither of them gets past the closed white gate.
    for (const role of [0, 1]) {
      const state = stage(level, role, [529, 322], red | green)
      for (let tick = 0; tick < 260; tick++) {
        press(level, state, role, 2 | (tick >= time && tick < time + 6 ? 4 : 0))
        const { left, top } = state.players[role]
        assert.ok(left < 580 || top <= 270, 'below the gate at ' + left + ',' + top)
      }
    }
  }
})

test('the levers of design 11 can be thrown back and over again', () => {
  const level = design(11)
  for (const [role, spot, channel, ends] of [
    [1, [100, 657], green, [240, 90]],
    [0, [560, 657], red, [337, 560]],
  ]) {
    const { state, go } = player(level)
    Object.assign(state.players[role], still, { left: spot[0], top: spot[1] })
    for (const [turn, end] of [ends[0], ends[1], ends[0]].entries()) {
      go(role, end)
      assert.equal(state.active & channel, turn % 2 ? 0 : channel)
    }
  }
})

test('a ball of design 11 that stops on the very edge of its ledge can still be pushed over it', () => {
  const level = design(11)
  for (const role of [0, 1])
    for (const [index, edge, top, own] of [
      [1, 996, 270, 2],
      [0, 1142, 142, white],
    ])
      for (let past = -2; past <= 3; past += 0.25) {
        const state = stage(level, role, [edge - 60, top], index ? 0 : 2)
        Object.assign(state.balls[index], { left: edge + past, top, horizontal: 0, velocity: 0, spin: 0 })
        for (let time = 0; time < 1200 && !(state.active & own); time++)
          press(level, state, role, state.balls[index].top < top + 20 ? 2 : 0)
        assert.ok(state.active & own, 'rests at ' + state.balls[index].left)
      }
})

test('whoever runs past a lever of design 11 can jump back over it', () => {
  const level = design(11)
  level.balls = []
  for (const [role, spot, away, channel, start] of [
    [1, [90, 657], 2, green, 164],
    [0, [560, 657], 1, red, 417],
  ]) {
    const far = stage(level, role, spot)
    const actor = far.players[role]
    const side = away === 2 ? 1 : -1
    for (let time = 0; time < 300 && (actor.left - start) * side < 60; time++) press(level, far, role, away)
    for (let time = 0; time < 30; time++) press(level, far, role, 0)
    assert.ok(far.active & channel)
    let good = 0
    for (let time = 0; time < 60 && far.active & channel; time++) {
      const state = structuredClone(far)
      for (let tick = 0; tick < 110; tick++) press(level, state, role, (3 - away) | (tick < 6 ? 4 : 0))
      if (state.active & channel && (state.players[role].left - start) * side < -30) good++
      press(level, far, role, 3 - away)
    }
    assert.ok(good >= 15, good + ' ticks to jump back over the lever at ' + start)
  }
})
