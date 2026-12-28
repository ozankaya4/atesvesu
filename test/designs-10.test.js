// The tenth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

test('design 10 can be finished with every gem', () => {
  const level = design(10)
  assert.deepEqual(validate(level), [])
  const { state, go, wait, leap, until, finish } = player(level)
  const [fire, water] = state.players
  const [crate] = state.crates
  const [ball] = state.balls
  // Water holds the button down, Fire wades through the lava and takes the raised platform.
  go(1, 1132)
  go(0, 125)
  leap(0, -1, [20, 90, 574])
  leap(0, 1, [160, 246, 530])
  go(1, 760)
  // Over the crate, then push it off the end of the slab.
  go(0, 285)
  leap(0, 1, [300, 350, 457])
  until(0, 2, (actor) => actor.left > 375 && actor.grounded)
  until(0, 1, () => crate.top > 600)
  // From behind the crate to the other shore, round it again and back with Water on top.
  until(0, 1, (actor) => actor.top === 640)
  assert.equal(crate.top, 646)
  until(0, 2, () => crate.left > 650)
  leap(0, 1, [630, 680, 600])
  until(0, 2, (actor) => actor.left > 695 && actor.grounded)
  leap(1, -1, [625, 680, 600], true)
  until(0, 1, () => crate.left < 130)
  assert.equal(water.top, 600)
  // The crate is the step up to the slab.
  leap(1, 1, [160, 246, 530])
  go(1, 600)
  leap(0, -1, [80, 150, 600])
  leap(0, 1, [160, 246, 530])
  // Along the zigzag to the fourth floor.
  for (const role of [1, 0]) {
    go(role, 1108)
    leap(role, -1, [1000, 1049, 452])
    until(role, 1, (actor) => actor.top === 410)
    go(role, 80)
    leap(role, -1, [20, 72, 358])
    leap(role, 1, [88, 118, 286])
    if (role) {
      // Water climbs on to the ball while Fire wades to the island.
      go(1, 112)
      leap(1, -1, [40, 104, 212])
      leap(1, 1, [138, 260, 164], true)
      leap(1, 1, [318, 480, 164], true)
      until(1, 2, (actor) => actor.left > 1000)
      leap(1, 1, [1052, 1097, 74], true)
    }
  }
  leap(0, 1, [130, 160, 270])
  go(0, 660)
  until(1, 2, () => ball.top > 95)
  // The ball comes over the poison and Fire returns it.
  until(0, 0, () => ball.left < fire.left + 30)
  wait(20)
  until(0, 0, () => Math.abs(ball.horizontal) < 0.3)
  if (ball.left < fire.left) {
    leap(0, -1, [231, ball.left - 30, 286], true)
    until(0, 2, () => ball.left > 690)
  }
  until(0, 2, (actor) => actor.left > 712)
  until(0, 0, () => state.gates[0] === 1)
  // Water goes back over the pool to the doors, Fire fetches the gem behind the gate.
  leap(1, -1, [1052, 1097, 74])
  go(1, 800)
  leap(1, -1, [690, 770, 83], true)
  go(1, 671)
  go(0, 178)
  leap(0, -1, [118, 160, 270])
  until(0, 1, (actor) => actor.left < 118)
  go(0, 112)
  leap(0, -1, [40, 104, 212])
  leap(0, 1, [138, 260, 164], true)
  go(0, 210)
  leap(0, -1, [88, 142, 83], true)
  go(0, 50)
  assert.equal(state.found, 1)
  until(0, 2, (actor) => actor.top === 164 && actor.grounded)
  leap(0, 1, [318, 420, 164], true)
  go(0, 360)
  leap(0, 1, [437, 520, 83], true)
  go(0, 539)
  finish()
})

const still = { horizontal: 0, velocity: 0, grounded: true }
// The two start anywhere, and whatever is not needed for the question stays away.
function stage(level, fire, water, { crate, ball } = {}) {
  const state = begin(level)
  Object.assign(state.players[0], still, { left: fire[0], top: fire[1] })
  Object.assign(state.players[1], still, { left: water[0], top: water[1] })
  if (crate) Object.assign(state.crates[0], { left: crate[0], top: crate[1] })
  if (ball) Object.assign(state.balls[0], { left: ball[0], top: ball[1] })
  return state
}
const aside = [30, 358]

test('the crate of design 10 always comes down where Fire can get behind it', () => {
  const level = design(10)
  for (const raised of [false, true])
    for (let rest = 0; rest < 40; rest += 5)
      for (const pause of [0, 7, 30]) {
        const water = raised ? [1132, 666] : [900, 646]
        const state = stage(level, [340, 503], water, { crate: [300, 503] })
        const [crate] = state.crates
        for (let tick = 0; tick < 900 && crate.top < 640; tick++) {
          // Pushes with pauses, so that the crate leaves the slab at every speed.
          const idle = crate.left < 172 + rest && crate.left > 165 + rest && tick % 40 < pause
          advance(level, state, [idle ? 0 : 1, 0])
        }
        for (let tick = 0; tick < 200; tick++) advance(level, state, [0, 0])
        assert.ok(crate.top === 646 && crate.left >= 103 && crate.left < 200, 'at ' + crate.left)
      }
})

test('the crate of design 10 comes back from every wall it can be pushed to', () => {
  const level = design(10)
  // Pushed as far as it goes, then from the other side. The last number is where it has to get.
  for (const [spot, start, keys, behind, beyond] of [
    [[200, 646], [250, 646], 1, [20, 640], 640],
    [[960, 646], [915, 646], 2, [1180, 648], 640],
    [[1000, 560], [955, 560], 2, [1180, 524], 300],
  ]) {
    const state = stage(level, start, aside, { crate: spot })
    const [crate] = state.crates
    const press = (held, ticks) => {
      for (let tick = 0; tick < ticks; tick++) advance(level, state, [held, 0])
    }
    press(keys, 400)
    const held = crate.left
    // The kerb behind the lower button stops the crate right on it.
    if (spot[0] === 960) assert.equal(state.active & 1, 1)
    Object.assign(state.players[0], still, { left: behind[0], top: behind[1] })
    press(3 - keys, 900)
    assert.ok(keys === 1 ? crate.left > beyond : crate.left < beyond, held + ' to ' + crate.left)
  }
})

test('both players can get over the crate of design 10 at the ends where it stops', () => {
  for (const [role, crate, start, direction, landing] of [
    [0, [103, 646], [170, 646], -1, [80, 126, 600]],
    [0, [1143, 666], [1070, 666], 1, [1120, 1166, 620]],
    [1, [1143, 666], [1070, 666], 1, [1120, 1166, 620]],
    [0, [1132, 666], [1040, 666], 1, [1108, 1166, 616]],
    [1, [1120, 666], [1040, 666], 1, [1096, 1154, 616]],
    [0, [1142, 530], [1040, 560], 1, [1119, 1166, 484]],
    [0, [324, 503], [250, 512.5], 1, [300, 348, 457]],
    [0, [324, 503], [400, 503], -1, [300, 348, 457]],
  ]) {
    const level = design(10)
    const { state, leap, until, wait } = player(level)
    Object.assign(state.crates[0], { left: crate[0], top: crate[1] })
    Object.assign(state.players[1 - role], { left: aside[0], top: aside[1] })
    Object.assign(state.players[role], still, { left: start[0], top: start[1] - 0.5 })
    wait(40)
    leap(role, direction, [...landing, 16.1], true)
    until(role, direction > 0 ? 2 : 1, (actor) => (actor.left - crate[0]) * direction > 34)
  }
})

test('nobody gets up or across at the bottom of design 10 alone', () => {
  const level = design(10)
  level.crates = []
  const reached = (role, start, steer, press, high) => {
    const state = stage(level, role ? aside : start, role ? start : aside)
    const actor = state.players[role]
    let best = role ? 1200 : 700
    for (let time = 0; time < 260 && state.dead < 0; time++) {
      const keys = steer | (time >= press && time < press + 6 ? 4 : 0)
      advance(level, state, role ? [0, keys] : [keys, 0])
      if (actor.grounded && state.dead < 0) best = Math.min(best, high ? actor.top : actor.left)
    }
    return best
  }
  for (let press = 0; press < 80; press += 1) {
    // Fire without the platform, from the kerb and from the shore.
    for (const start of [
      [16, 640],
      [60, 640],
      [100, 646],
      [140, 646],
    ])
      assert.ok(reached(0, start, 2, press, true) >= 640)
    assert.ok(reached(1, [700, 646], 1, press, false) > 610)
  }
})

test('the raised platform of design 10 is a step for both once the crate holds the button', () => {
  const level = design(10)
  const { state, leap, wait } = player(level)
  Object.assign(state.crates[0], { left: 1132, top: 666 })
  Object.assign(state.players[0], still, { left: 130, top: 646 })
  Object.assign(state.players[1], still, { left: 160, top: 646 })
  wait(120)
  for (const role of [0, 1]) {
    leap(role, -1, [20, 90, 574])
    leap(role, 1, [160, 246, 530], true)
  }
})

test('the ball of design 10 comes over the poison however Water pushes it', () => {
  const level = design(10)
  for (let start = 1078; start <= 1094; start += 4)
    for (const stop of [12, 25, 40, 70, 400]) {
      const state = stage(level, aside, [start, 74])
      const [ball] = state.balls
      for (let time = 0; time < 1800; time++) {
        // A push that was too short is followed by another one.
        const push = ball.top < 91 && time % 150 < stop
        advance(level, state, [0, push ? 2 : 0])
      }
      // The lip at the left end stops it when nobody waits on the island.
      if (ball.top > 100)
        assert.ok(ball.top === 286 && ball.left >= 163.9 && ball.left < 700, 'at ' + ball.left)
      else assert.ok(stop < 40 && ball.left > 1100)
    }
})

test('Fire can bring the ball of design 10 back from the lip at the far end', () => {
  const { state, until, leap } = player(design(10))
  const [ball] = state.balls
  Object.assign(ball, { left: 164, top: 286 })
  Object.assign(state.players[1], { left: aside[0], top: aside[1] })
  Object.assign(state.players[0], still, { left: 104, top: 286 })
  leap(0, 1, [126, 150, 270])
  until(0, 2, (actor) => actor.left > 700)
  until(0, 0, () => ball.top > 360 && state.gates[0] === 1)
  assert.equal(state.active & 2, 2)
})

test('a feeble push never leaves the ball of design 10 in the poison', () => {
  const level = design(10)
  let returned = 0
  for (let left = 600; left <= 750; left += 10)
    for (const halt of [640, 670, 690, 705, 715]) {
      if (left - 40 > halt) continue
      const state = stage(level, [left - 40, 286], aside, { ball: [left, 286] })
      const [fire] = state.players
      const [ball] = state.balls
      let going = true
      for (let time = 0; time < 1500; time++) {
        going &&= fire.left < halt
        advance(level, state, [going ? 2 : fire.left > 640 && time < 700 ? 1 : 0, 0])
      }
      assert.ok(state.dead < 0)
      if (ball.top < 300) {
        returned++
        assert.ok(ball.left < 726, 'left at ' + ball.left)
      } else assert.equal(state.active & 2, 2)
    }
  assert.ok(returned > 0)
})

test('the ball of design 10 holds the upper button wherever it lies in the niche', () => {
  const level = design(10)
  // Through the opening at every speed, also bouncing off the wall to the far side of the niche.
  for (let left = 1175; left <= 1184; left += 3)
    for (let speed = -4; speed <= 4; speed += 0.25) {
      const state = stage(level, aside, [100, 410], { ball: [left, 348] })
      state.balls[0].horizontal = speed
      for (let time = 0; time < 500; time++) advance(level, state, [0, 0])
      assert.ok(state.active & 2 && state.balls[0].top > 350, 'from ' + left + ' with ' + speed)
      assert.equal(state.gates[0], 1)
    }
})

test('only the ball of design 10 fits below the triangle and over the poison', () => {
  const level = design(10)
  level.balls = []
  for (const role of [0, 1])
    for (let press = 0; press < 60; press++) {
      // Right of the poison nobody gets past the tip of the triangle.
      const state = stage(level, role ? aside : [1045, 289.6], role ? [1045, 289.6] : aside)
      for (let time = 0; time < 240; time++) {
        const keys = 2 | (time >= press && time < press + 6 ? 4 : 0)
        advance(level, state, role ? [0, keys] : [keys, 0])
        const actor = state.players[role]
        assert.ok(actor.left < 1072 || actor.top < 262, 'under it at ' + actor.left)
      }
    }
  for (let press = 0; press < 60; press++) {
    // A running jump from the island falls short by far.
    const state = stage(level, [640, 286], aside)
    for (let time = 0; time < 200 && state.dead < 0; time++)
      advance(level, state, [2 | (time >= press && time < press + 6 ? 4 : 0), 0])
    assert.equal(state.dead, 0)
    assert.ok(state.players[0].left < 900)
  }
})

test('whoever follows the ball of design 10 down the triangle can climb back', () => {
  for (const role of [0, 1]) {
    const { state, leap, until } = player(design(10))
    state.balls = []
    Object.assign(state.players[1 - role], { left: aside[0], top: aside[1] })
    Object.assign(state.players[role], still, { left: 1140, top: 90 })
    until(role, 2, (actor) => actor.top > 120)
    until(role, 1, (actor) => actor.left < 1062)
    until(role, 0, (actor) => actor.grounded)
    leap(role, 1, [1059, 1180, 206, 60], true)
    until(role, 2, (actor) => actor.left > 1178)
    leap(role, -1, [1097, 1166, 90])
    leap(role, -1, [1052, 1097, 74])
  }
})

test('the ball of design 10 stays on the fifth floor when it is headed back over the crest', () => {
  const level = design(10)
  let returned = 0
  // One pushes the ball off, the other jumps below the shelf and heads it back up.
  for (const role of [0, 1])
    for (let first = 66 + 2 * role; first < 100; first += 4)
      for (const rhythm of [43, 49, 55])
        for (const stop of [25, 30]) {
          const below = [1184, 162.2]
          const state = stage(level, role ? [1080, 74] : below, role ? below : [1080, 74])
          const [ball] = state.balls
          for (let time = 0; time < 1500; time++) {
            const jump = time >= first && time < 500 && (time - first) % rhythm < 6 ? 4 : 0
            const push = time < stop ? 2 : 0
            advance(level, state, role ? [push, jump] : [jump, push])
            assert.ok(ball.top < 200 || ball.left > 140, 'lost at ' + ball.left + ',' + ball.top)
          }
          if (ball.top !== 164) continue
          returned++
          assert.ok(ball.left >= 333.9, 'at ' + ball.left)
        }
  assert.ok(returned > 0)
})

test('Water can bring the ball of design 10 back from the lip of the fifth floor', () => {
  const { state, until, leap } = player(design(10))
  const [ball] = state.balls
  Object.assign(ball, { left: 334, top: 164 })
  Object.assign(state.players[0], { left: aside[0], top: aside[1] })
  Object.assign(state.players[1], still, { left: 200, top: 164 })
  leap(1, 1, [290, 325, 148])
  until(1, 2, () => ball.left > 1100, 1800)
  until(1, 0, () => ball.top === 286 && ball.left < 700, 1800)
})

test('a partner on the right shore of design 10 cannot send the ball straight into the niche', () => {
  const level = design(10)
  for (const role of [0, 1])
    for (const [left, top] of [
      [1042, 288.6],
      [1050, 291.2],
      [1058, 293.8],
    ])
      for (let delay = 60 + 12 * role; delay < 480; delay += 24) {
        const spot = [left, top]
        const state = stage(level, role ? [1080, 74] : spot, role ? spot : [1080, 74])
        for (let time = 0; time < 1400 && state.dead < 0; time++) {
          const push = state.balls[0].top < 91 ? 2 : 0
          const steer = time >= delay ? 2 : 0
          advance(level, state, role ? [push, steer] : [steer, push])
          assert.ok(state.gates[0] < 1, 'open from ' + left + ' after ' + delay)
        }
      }
})

test('the jump from the ledge of design 10 to the fifth floor leaves room for the thumb', () => {
  const level = design(10)
  level.balls = []
  for (const role of [0, 1])
    for (const left of [30, 50, 70]) {
      let good = 0
      for (let press = 0; press < 50; press++) {
        const state = stage(level, role ? aside : [left, 212], role ? [left, 212] : aside)
        const actor = state.players[role]
        let landed = 0
        for (let time = 0; time < 200 && !landed; time++) {
          const keys = 2 | (time >= press && time < press + 6 ? 4 : 0)
          advance(level, state, role ? [0, keys] : [keys, 0])
          if (time > press + 5 && actor.grounded) landed = actor.top
        }
        if (landed === 164 || landed === 148) good++
      }
      assert.ok(good >= 20, good + ' ticks from ' + left)
    }
})
