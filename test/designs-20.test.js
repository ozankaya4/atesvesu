// The twentieth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const purple = 1 << 1
const green = 1 << 2

// Fire crosses both pools and throws the lever.
function throwLever({ state, leap, until }) {
  leap(0, -1, [90, 228, 150, 50], true)
  until(0, 1, (actor) => actor.top === 280)
  until(0, 2, (actor) => actor.left > 70)
  leap(0, 1, [209, 280, 280], true)
  leap(0, 1, [374, 430, 330, 24], true)
  until(0, 2, () => state.latches & green)
}
// Fire drops onto the left pan and pushes the crate off it.
function dropCrate({ state, go, until, wait }) {
  go(0, 350)
  until(0, 1, () => state.crates[0].top > 480)
  wait(120)
  assert.ok(state.active & purple)
}
// From the start of Water up along the right wall and through the green gate to the ball.
function pushBall({ state, leap, until }) {
  until(1, 2, (actor) => actor.left > 935)
  leap(1, 1, [1034, 1098, 260, 26], true)
  until(1, 2, (actor) => actor.left > 1072)
  leap(1, 1, [1098, 1180, 190, 20], true)
  until(1, 2, (actor) => actor.left > 1155)
  leap(1, -1, [1000, 1140, 110, 24])
  until(1, 1, () => state.balls[0].left < 713)
}
// Down over the stones to the gem and on to the sill of the lower gate.
function fetchGem({ state, leap, until }) {
  until(1, 2, (actor) => actor.left > 1110)
  until(1, 2, (actor) => !actor.grounded)
  until(1, 0, (actor) => actor.grounded)
  leap(1, -1, [1052, 1110, 550], true)
  leap(1, -1, [992, 1048, 504], true)
  leap(1, -1, [900, 952, 478], true)
  until(1, 1, () => state.found)
  until(1, 2, (actor) => !actor.grounded)
  until(1, 1, (actor) => actor.grounded)
}
// Through the lower gate and over the lava. The ball on the pan goes down the slope to its button.
function passBelow({ state, leap, until }) {
  until(1, 1, (actor) => actor.left < 895)
  leap(1, -1, [700, 766, 640, 13], true)
  until(1, 1, (actor) => actor.left < 700)
  leap(1, -1, [618, 652, 592], true)
  leap(1, -1, [580, 622, 510], true)
  until(1, 1, () => state.balls[0].left < 470)
  until(1, 0, () => state.gates[2] === 1)
}
function leaveTogether({ go, leap, until, finish }) {
  for (const role of [1, 0]) {
    leap(role, -1, [100, 150, 462], true)
    until(role, 1, (actor) => actor.top === 672)
    go(role, role ? 192 : 74)
  }
  finish()
}
function climbToFire({ leap }) {
  leap(1, -1, [396, 466, 470], true)
  leap(1, -1, [300, 402, 423, 12], true)
}

test('design 20 can be finished with every gem', () => {
  const level = design(20)
  assert.deepEqual(validate(level), [])
  const game = player(level)
  const { state, leap, until, wait } = game
  throwLever(game)
  pushBall(game)
  until(1, 0, () => state.balls[0].top > 460)
  wait(60)
  // The ball waits on the purple platform until the crate lies on its button.
  assert.ok(Math.abs(state.balls[0].top - 470) < 0.1)
  dropCrate(game)
  until(1, 2, (actor) => actor.left > 925)
  leap(1, 1, [940, 1000, 108], true)
  until(1, 2, (actor) => actor.top === 184)
  until(1, 1, (actor) => actor.top >= 300 && actor.grounded)
  fetchGem(game)
  passBelow(game)
  climbToFire(game)
  leaveTogether(game)
})

test('Water can fetch the gem of design 20 first, climb back and follow the ball down its shaft', () => {
  const game = player(design(20))
  const { state, leap, until, wait, press } = game
  const [, water] = state.players
  fetchGem(game)
  // Over the stones back to the start.
  leap(1, 1, [992, 1048, 504], true)
  leap(1, 1, [1124, 1180, 446], true)
  until(1, 2, (actor) => actor.left > 1150)
  leap(1, -1, [1100, 1138, 360])
  leap(1, -1, [938, 982, 306], true)
  throwLever(game)
  pushBall(game)
  // Along with the ball onto the platform, which carries nobody away.
  until(1, 1, (actor) => actor.top > 200)
  until(1, 0, (actor) => actor.top >= 392 && actor.grounded)
  until(1, 1, (actor) => actor.left < 560, 400)
  wait(60)
  dropCrate(game)
  wait(120)
  assert.ok(water.top > 480, 'Water at ' + water.left + ',' + water.top)
  // From either side of the ball she gets behind it and pushes it down the slope.
  for (let time = 0; time < 300 && water.left < state.balls[0].left + 26; time++)
    press(1, 2 | (water.top > 520 && time % 60 > 53 ? 4 : 0))
  until(1, 1, () => state.balls[0].left < 470)
  until(1, 0, () => state.gates[2] === 1)
  climbToFire(game)
  leaveTogether(game)
})

const still = { horizontal: 0, velocity: 0, grounded: true }
// Players stand anywhere, with the lever thrown and the crate on its button if asked.
function stage(level, spots, { latches = 0, open = false, ball } = {}) {
  const state = begin(level)
  const place = () => {
    for (const [role, [left, top]] of Object.entries(spots))
      Object.assign(state.players[role], still, { left, top })
  }
  state.latches = latches
  for (const [index, gate] of level.gates.entries()) state.gates[index] = (latches >> gate.channel) & 1
  if (latches & green) state.levers[0] = state.switches[0] = 1
  if (open) Object.assign(state.crates[0], { left: 281, top: 540 })
  const home = { ...state.balls[0], ...(ball && { left: ball[0], top: ball[1] }) }
  for (let time = 0; open && time < 150; time++) {
    place()
    Object.assign(state.balls[0], home)
    advance(level, state, [0, 0])
  }
  Object.assign(state.balls[0], home)
  place()
  return state
}
const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
const fireOnRock = [430, 306]
const fireOnPan = [340, 423]

test('the crate of design 20 ends on its button however Fire walks against it', () => {
  const level = design(20)
  for (const start of [342, 352, 370])
    for (let on = 1; on < 30; on += 4)
      for (const off of [1, 5, 20]) {
        const state = stage(level, { 0: [start, 423] }, { latches: green })
        const [crate] = state.crates
        // Steps of any length with pauses of any length.
        for (let time = 0; time < 3000 && crate.top < 424; time++)
          press(level, state, 0, time % (on + off) < on ? 1 : 0)
        for (let time = 0; time < 120; time++) press(level, state, 0, 0)
        const pushed = crate.top > 424
        assert.ok(state.active & purple || (!pushed && on === 1), 'crate at ' + crate.left + ',' + crate.top)
      }
})

test('Fire can stand in for a crate that a jump has knocked past the button of design 20', () => {
  const game = player(design(20))
  const { state, go, leap, until, wait, press } = game
  const [fire] = state.players
  const [crate] = state.crates
  throwLever(game)
  pushBall(game)
  until(1, 0, () => state.balls[0].top > 460)
  go(0, 344)
  for (let time = 0; time < 170; time++) press(0, time < 20 ? 5 : 0)
  // Too far left for the button, and nobody can get behind it.
  assert.ok(crate.top === 540 && crate.left < 260, 'crate at ' + crate.left + ',' + crate.top)
  assert.ok(!(state.active & purple))
  // Fire steps down to the button and stands on it until Water has climbed up.
  until(0, 1, () => fire.top > 430)
  until(0, 0, () => fire.grounded)
  go(0, 281)
  wait(150)
  assert.ok(state.active & purple, 'Fire at ' + fire.left + ',' + fire.top)
  until(1, 2, (actor) => actor.left > 925)
  leap(1, 1, [940, 1000, 108], true)
  until(1, 2, (actor) => actor.top === 184)
  until(1, 1, (actor) => actor.top >= 300 && actor.grounded)
  fetchGem(game)
  passBelow(game)
  climbToFire(game)
  leap(0, 1, [300, 402, 423, 12], true)
  leaveTogether(game)
})

test('the ball of design 20 waits on the platform until the crate has fallen, however Water pushes it', () => {
  const level = design(20)
  for (let start = 752; start <= 800; start += 12)
    for (let stop = 0; stop < 60; stop += 15)
      for (const follow of [0, 1]) {
        const top = start <= 782 ? 182 - ((start - 752) * 26) / 30 : 156
        const state = stage(level, { 0: fireOnPan, 1: [start, top] }, { latches: green })
        const [ball] = state.balls
        const [, water] = state.players
        for (let time = 0; time < 700; time++) {
          const pause = time >= stop && time < stop + 15
          const pushing = ball.left > 712 ? 1 : follow ? Number(water.top < 300) : 2
          press(level, state, 1, pause ? 0 : pushing)
        }
        assert.ok(Math.abs(ball.top - 470) < 0.1 && ball.left > 538 && ball.left < 543)
        // Fire pushes the crate off, and the ball comes to rest on the pan below or right beside it.
        for (let time = 0; time < 500; time++) press(level, state, 0, state.crates[0].top < 424 ? 1 : 0)
        assert.ok(ball.left > 470 && ball.left < 592 && ball.top > 520, 'ball at ' + ball.left)
      }
})

test('nobody can wait under the closed platform of design 20, where the ball would fall on their head', () => {
  const level = design(20)
  for (const role of [0, 1])
    for (const start of [
      [604, 510],
      [700, 650],
    ])
      for (let beat = 24; beat < 80; beat += 5) {
        const spots = { [role]: start, [1 - role]: role ? fireOnRock : [844, 360] }
        const state = stage(level, spots, { latches: green, ball: [540, 470] })
        const actor = state.players[role]
        for (let time = 0; time < 500; time++) {
          press(level, state, role, 1 | (time % beat < 6 ? 4 : 0))
          assert.ok(actor.left > 569, 'at ' + actor.left + ',' + actor.top)
        }
      }
})

test('Fire may stand on the button of design 20 while the crate is still on the pan, and Water helps him out', () => {
  const game = player(design(20))
  const { state, go, leap, until, wait, press } = game
  const [fire, water] = state.players
  const [crate] = state.crates
  throwLever(game)
  pushBall(game)
  until(1, 0, () => state.balls[0].top > 460)
  // From the lever onto the crate, and over its left side down to the button, steering away from the poison.
  until(0, 1, () => fire.top >= 377)
  until(0, 0, () => fire.grounded)
  until(0, 1, () => fire.top > 380)
  until(0, 2, () => fire.top > 520 && fire.grounded)
  go(0, 281)
  assert.ok(state.active & purple)
  assert.equal(crate.top, 423)
  until(1, 2, (actor) => actor.left > 925)
  leap(1, 1, [940, 1000, 108], true)
  until(1, 2, (actor) => actor.top === 184)
  until(1, 1, (actor) => actor.top >= 300 && actor.grounded)
  fetchGem(game)
  passBelow(game)
  climbToFire(game)
  // He makes room, and she walks against the crate.
  go(0, 318)
  until(1, 1, () => crate.top > 424)
  wait(150)
  assert.ok(crate.top === 540 && water.top < 430, 'crate at ' + crate.left + ',' + crate.top)
  leap(0, -1, [crate.left - 34, crate.left + 34, 494], true)
  leap(0, 1, [300, 402, 423, 12], true)
  leaveTogether(game)
})

test('nobody can push the ball of design 20 over the kerb, and from there it still finds its button', () => {
  const level = design(20)
  for (const role of [0, 1])
    for (const partner of role ? [fireOnRock, fireOnPan] : [[844, 360]])
      for (const left of [500, 530, 560]) {
        // The slope begins left of the pan.
        const spots = { [role]: [left - 40, Math.max(536, 1054 - left)], [1 - role]: partner }
        const state = stage(level, spots, { latches: green, open: true, ball: [left, 536] })
        const [ball] = state.balls
        const actor = state.players[role]
        for (let time = 0; time < 400; time++) press(level, state, role, 2)
        assert.ok(ball.left < 577, 'ball at ' + ball.left)
        // Pressed against the ball, a jump leads over it.
        for (let time = 0; time < 300 && actor.left < ball.left + 26; time++)
          press(level, state, role, 2 | (actor.top > 515 && time % 60 < 6 ? 4 : 0))
        for (let time = 0; time < 700 && !(state.gates[2] === 1); time++)
          press(level, state, role, ball.left > 470 ? 1 : 0)
        assert.equal(state.gates[2], 1, 'ball at ' + ball.left + ',' + ball.top)
      }
})

test('only the ball of design 20 fits into the passage to its button', () => {
  const level = design(20)
  for (const role of [0, 1])
    for (let time = 0; time < 60; time += 3) {
      const spots = { [role]: [500, 536], [1 - role]: role ? fireOnRock : [844, 360] }
      const state = stage(level, spots, { open: true })
      state.balls = []
      for (let tick = 0; tick < 260; tick++) {
        press(level, state, role, 1 | (tick >= time && tick < time + 6 ? 4 : 0))
        const { left, top } = state.players[role]
        // A jump may lead up through the hatch.
        assert.ok(left > 440 || top < 541, 'in at ' + left + ',' + top)
      }
    }
})

// How many ticks in a row a jump may start in, with the direction held or let go in the air.
function chances(level, role, spot, direction, [from, to, lowest], options) {
  const walk = stage(level, { [role]: spot, [1 - role]: role ? fireOnRock : [844, 360] }, options)
  if (!options?.open) walk.balls = []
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
          return actor.left > from && actor.left < to && actor.top <= lowest + 0.01
      }
      return false
    })
    if (lands) good += 2
    press(level, walk, role, steer)
    press(level, walk, role, steer)
  }
  return good
}

test('every jump that design 20 asks for leaves room for the thumb', () => {
  const level = design(20)
  const asked = [
    // Fire over both pools, onto the rock, and back up to it from the pan.
    [0, [440, 108], -1, [72, 232, 156]],
    [0, [40, 280], 1, [206, 310, 280]],
    [0, [230, 280], 1, [374, 540, 344]],
    [0, [312, 423], 1, [374, 540, 344]],
    // Water up to the ball and back over the gate.
    [1, [930, 312], 1, [1030, 1108, 280]],
    [1, [1066, 254], 1, [1096, 1190, 206]],
    [1, [1178, 184], -1, [1000, 1142, 132]],
    [1, [860, 182], 1, [928, 1106, 108], { latches: green }],
    // Down over the stones to the gem, and up again.
    [1, [1177, 446], -1, [1052, 1110, 550]],
    [1, [1108, 550], -1, [992, 1048, 504]],
    [1, [1046, 504], -1, [780, 952, 478]],
    [1, [900, 478], 1, [992, 1048, 504]],
    [1, [994, 504], 1, [1124, 1180, 446]],
    [1, [1177, 446], -1, [1100, 1138, 360]],
    [1, [940, 582], 1, [992, 1048, 504], { latches: green }],
    // The small lava both ways and the steps behind it.
    [1, [930, 582], -1, [690, 766, 650], { latches: green }],
    [1, [700, 650], 1, [838, 908, 650], { latches: green }],
    [1, [735, 650], -1, [618, 662, 592]],
    [1, [648, 592], -1, [580, 632, 510]],
  ]
  for (const role of [0, 1])
    asked.push(
      // Through the hatch onto the pan, over the poison, and out of the corner with the button.
      [role, [540, 526], -1, [396, 466, 470], { open: true, ball: [329, 668] }],
      [role, [455, 470], -1, [300, 402, 423], { open: true, ball: [329, 668] }],
      [role, [395, 423], -1, [97, 154, 462], { latches: green | (1 << 5), open: true, ball: [329, 668] }],
      [role, [270, 490], 1, [300, 402, 450], { open: true, ball: [329, 668] }],
    )
  for (const jump of asked) {
    const good = chances(level, ...jump)
    assert.ok(good >= 14, good + ' ticks for ' + JSON.stringify(jump))
  }
})

test('the lever of design 20 can be thrown back and over again', () => {
  const { state, go } = player(design(20))
  Object.assign(state.players[0], still, { left: 415, top: 306 })
  for (const [turn, end] of [505, 415, 505].entries()) {
    go(0, end)
    assert.equal(state.active & green, turn % 2 ? 0 : green)
  }
})
