// The seventh drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

test('design 7 can be finished with every gem', () => {
  const level = design(7)
  assert.deepEqual(validate(level), [])
  const { state, go, wait, leap, until, finish } = player(level)
  const [firstBall, secondBall, thirdBall] = state.balls
  // Fire sends the middle ball onto the red button. The red gate turns and covers the pit.
  // Whoever keeps steering lands on the slope across the gap, so they let go on the way down.
  until(0, 1, (actor) => actor.left < 742 && !actor.grounded)
  until(0, 0, (actor) => actor.grounded)
  until(0, 1, () => secondBall.top > 190)
  until(0, 0, () => state.gates[0] === 1)
  // Water drops past the tip of the slab, jumps to the ledge and rolls the first ball into the green pit.
  until(1, 1, (actor) => actor.top > 100.5 && actor.grounded)
  go(1, 88)
  until(1, 2, (actor) => actor.left > 108)
  until(1, 0, (actor) => actor.top === 225)
  go(1, 121)
  leap(1, 1, [170, 230, 154])
  until(1, 2, () => firstBall.top > 170)
  until(1, 0, () => state.gates[1] === 1)
  // The right ball rolls across both covered pits onto the purple button.
  go(0, 740)
  leap(0, 1, [757, 850, 90, 12], true)
  go(0, 800)
  leap(0, 1, [944, 975, 85, 14], true)
  until(0, 2, () => thirdBall.top > 90)
  // Down past the arm, over the poison and up to the button that opens the gem room.
  until(0, 1, (actor) => actor.top > 100 && actor.left < 910 && actor.grounded)
  until(0, 2, (actor) => actor.top > 300 && actor.grounded)
  go(0, 1020)
  leap(0, -1, [820, 880, 349], true)
  go(0, 785)
  leap(0, -1, [738, 770, 276])
  leap(0, 1, [790, 890, 218, 9])
  go(0, 857)
  until(0, 0, () => state.gates[2] === 1 && state.gates[4] === 1)
  // Water goes down the slalom on the left and climbs into the lever room.
  until(1, 1, (actor) => actor.left < 170 && actor.top > 200 && actor.grounded)
  until(1, 2, (actor) => actor.top > 280 && actor.grounded)
  until(1, 1, (actor) => actor.top > 390 && actor.grounded)
  until(1, 2, (actor) => actor.top > 450 && actor.grounded)
  until(1, 1, (actor) => actor.top > 600 && actor.grounded)
  go(1, 600)
  leap(1, -1, [540, 582, 592], true)
  // The lever stands in a dead end. Whoever turns round behind it pulls it on the way out.
  go(1, 440)
  until(1, 2, (actor) => actor.top === 666)
  assert.equal(state.latches, 32)
  go(1, 620)
  // Under the hanging stone, below the white gate and up to the gem while Fire holds the blue gate.
  go(1, 1150)
  leap(1, -1, [1066, 1126, 580, 28])
  go(1, 960)
  leap(1, -1, [886, 938, 506])
  go(1, 790)
  assert.equal(state.found, 1)
  go(1, 870)
  leap(1, 1, [886, 938, 506])
  until(1, 2, (actor) => actor.left > 1150 && actor.top === 666)
  go(1, 882)
  // Fire crosses the poison again, wades through the lava and follows down the same way.
  until(0, 1, (actor) => actor.top === 276)
  go(0, 850)
  leap(0, 1, [997, 1100, 335, 15], true)
  go(0, 1118)
  leap(0, -1, [1057, 1086, 235, 14])
  leap(0, -1, [1024, 1056, 190, 14])
  go(0, 890)
  leap(0, -1, [845, 880, 90, 14])
  go(0, 830)
  leap(0, -1, [600, 706, 88, 12], true)
  go(0, 480)
  until(0, 1, (actor) => actor.top > 100.5 && actor.grounded)
  until(0, 2, (actor) => actor.top > 280 && actor.grounded)
  until(0, 1, (actor) => actor.top > 390 && actor.grounded)
  until(0, 2, (actor) => actor.top > 450 && actor.grounded)
  until(0, 1, (actor) => actor.top > 600 && actor.grounded)
  go(0, 762)
  finish()
})

// Rolls the balls in this order. Each spot is a share of the room there is to push from.
const tasks = [
  { role: 1, left: 209, span: 25, top: 154, keys: 2 },
  { role: 0, left: 625, span: 40, top: 178, keys: 1 },
  { role: 0, left: 995, span: 25, top: 74, keys: 2 },
]
function rolled(level, order, share, pause) {
  const state = begin(level)
  for (const index of order) {
    const { role, left, span, top, keys } = tasks[index]
    Object.assign(state.players[role], { left: left + share * span, top, horizontal: 0, velocity: 0 })
    const ball = state.balls[index]
    for (let time = 0; time < pause; time++) {
      const pressed = Math.abs(ball.top - top) < 12 ? keys : 0
      advance(level, state, role ? [0, pressed] : [pressed, 0])
    }
  }
  for (let time = 0; time < 700; time++) advance(level, state, [0, 0])
  return state
}

test('the balls of design 7 fill every pit when the right one comes last', () => {
  const level = design(7)
  for (const order of [
    [0, 1, 2],
    [1, 0, 2],
  ])
    for (const share of [0.1, 0.5, 0.9])
      for (const pause of [330, 520]) {
        const { gates, balls } = rolled(level, order, share, pause)
        const name = 'order ' + order + ' from ' + share + ' after ' + pause
        assert.deepEqual(gates.slice(0, 3), [1, 1, 1], name)
        assert.ok(balls[1].left > 640 && balls[1].top > 510, name)
        assert.ok(balls[0].left > 300 && balls[0].left < 340 && balls[0].top > 575, name)
        assert.ok(balls[2].left < 268 && balls[2].top > 575, name)
      }
})

test('the left ball of design 7 is too late once the right one lies in the green pit', () => {
  const level = design(7)
  const [, lid] = level.gates
  for (const share of [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1])
    for (const pause of [450, 520, 700]) {
      const { gates, balls } = rolled(level, [1, 2, 0], share, pause)
      const name = 'from ' + share + ' after ' + pause
      // The right ball cannot hop over the upright green gate. The left one stays on it when it lies flat.
      assert.ok(balls[2].left > 300 && balls[2].left < 340 && balls[2].top > 575, name)
      assert.ok(Math.abs(balls[0].top - lid.top + lid.length) < 0.5 && balls[0].left > 288, name)
      assert.ok(balls[1].left > 640 && balls[1].top > 510, name)
      assert.deepEqual(gates.slice(0, 3), [1, 1, 0], name)
    }
})

test('the right ball of design 7 falls onto the red button when it comes first', () => {
  const level = design(7)
  for (const order of [
    [2, 0, 1],
    [2, 1, 0],
    [0, 2, 1],
  ])
    for (const share of [0.1, 0.9]) {
      const { gates, balls } = rolled(level, order, share, 520)
      const name = 'order ' + order + ' from ' + share
      assert.ok(balls[2].left > 640 && balls[2].top > 510, name)
      // The middle ball stays on the red gate, so the purple one keeps the lever room shut.
      assert.ok(Math.abs(balls[1].top - 425) < 0.5 && balls[1].left > 616 && balls[1].left < 700, name)
      assert.deepEqual(gates.slice(0, 3), [1, 1, 0], name)
    }
})

test('the lever of design 7 stays pulled however far the player walks in', () => {
  const level = design(7)
  for (const turn of [470, 455, 440, 425, 412]) {
    const state = begin(level)
    state.balls = []
    state.gates = state.gates.map(() => 1)
    const water = state.players[1]
    Object.assign(water, { left: 535, top: 592, horizontal: 0, velocity: 0, grounded: true })
    for (let time = 0; time < 300 && water.left > turn; time++) advance(level, state, [0, 1])
    for (let time = 0; time < 300 && water.top < 660; time++) advance(level, state, [0, 2])
    assert.equal(state.latches, 32, 'turned at ' + turn)
  }
})

test('the handle in design 7 is climbed both ways and never shuts anyone in', () => {
  const level = design(7)
  const pad = level.pads[4]
  // The pits have opened the door for good. The last two turn round before the tip of the handle.
  const opened = 1 << level.gates[2].channel
  for (const [turn, thrown] of [
    [412, 32],
    [440, 32],
    [478, 32],
    [486, 0],
    [500, 0],
  ]) {
    const state = begin(level)
    state.balls = []
    state.latches = opened
    state.gates[2] = 1
    const water = state.players[1]
    Object.assign(water, { left: 535, top: 592, horizontal: 0, velocity: 0, grounded: true })
    let highest = 0
    const walk = (keys, done) => {
      for (let time = 0; time < 400 && !done(); time++) {
        advance(level, state, [0, keys])
        highest = Math.max(highest, pad.top - water.top)
      }
      assert.ok(done(), 'held at ' + water.left + ',' + water.top + ' turned at ' + turn)
    }
    walk(1, () => water.left < turn)
    assert.ok(highest > (thrown ? 30 : 8), 'in at ' + highest)
    highest = 0
    walk(2, () => water.top > 660)
    if (thrown) assert.ok(highest > 30, 'out at ' + highest)
    assert.equal(state.latches, opened | thrown, 'turned at ' + turn)
  }
})

test('Fire climbs out of the chamber of design 7 by leaning against the wall on the steep slope', () => {
  const level = design(7)
  let starts = 0
  for (let left = 1090; left <= 1118; left++) {
    const state = begin(level)
    const fire = state.players[0]
    Object.assign(fire, { left, top: 325, horizontal: 0, velocity: 0, grounded: true })
    const jump = () => {
      for (let time = 0; time < 200 && !(time > 10 && fire.grounded); time++)
        advance(level, state, [time < 6 ? 5 : 1, 0])
    }
    jump()
    if (Math.abs(fire.top - 235) > 17) continue
    // With the key held the player stays there, however long the next jump takes.
    for (let time = 0; time < 150; time++) advance(level, state, [1, 0])
    assert.ok(fire.top < 252, 'slid off to ' + fire.left + ',' + fire.top)
    jump()
    assert.ok(fire.top < 205, 'only reached ' + fire.left + ',' + fire.top)
    starts++
  }
  assert.ok(starts >= 14, starts + ' starting points')
})

test('Fire has time to press jump on both sides of the poison of design 7', () => {
  const level = design(7)
  for (const [start, keys, beyond] of [
    [800, 2, (left) => left > 990],
    [1040, 1, (left) => left < 904],
  ]) {
    let moments = 0
    for (let press = 0; press < 90; press++) {
      const state = begin(level)
      const fire = state.players[0]
      Object.assign(fire, { left: start, top: 349, horizontal: 0, velocity: 0, grounded: true })
      let airborne = false
      for (let time = 0; time < 260 && state.dead < 0; time++) {
        advance(level, state, [keys | (time >= press && time < press + 6 ? 4 : 0), 0])
        airborne ||= time >= press && !fire.grounded
        if (airborne && fire.grounded) break
      }
      if (state.dead < 0 && airborne && beyond(fire.left)) moments++
    }
    assert.ok(moments >= 18, moments + ' moments from ' + start)
  }
})

test('the right ball of design 7 needs the green gate however fast it rolls', () => {
  const level = design(7)
  for (let speed = 1.8; speed < 4.2; speed += 0.1)
    for (const covered of [false, true]) {
      const state = begin(level)
      const [left, middle, right] = state.balls
      state.gates[0] = 1
      Object.assign(middle, { left: 677, top: 525 })
      if (covered) {
        state.gates[1] = 1
        Object.assign(left, { left: 331, top: 588 })
      }
      Object.assign(right, { left: 425, top: 485.5, horizontal: -speed })
      for (let time = 0; time < 500; time++) advance(level, state, [0, 0])
      const name = 'at ' + speed.toFixed(1) + (covered ? ' over the gate' : ' against the gate')
      assert.ok(right.top > 575 && (covered ? right.left < 268 : right.left > 300), name)
    }
})

test('the outer balls of design 7 never share a pit when they arrive together', () => {
  const level = design(7)
  for (let delay = 0; delay <= 200; delay += 4) {
    const state = begin(level)
    Object.assign(state.players[0], { left: 640, top: 178 })
    for (let time = 0; time < 400; time++) advance(level, state, [state.balls[1].top < 190 ? 1 : 0, 0])
    Object.assign(state.players[1], { left: 209 + (delay % 13), top: 154, horizontal: 0 })
    Object.assign(state.players[0], { left: 999 + (delay % 7), top: 74, horizontal: 0 })
    for (let time = 0; time < 1100; time++) {
      const first = time >= delay && state.balls[0].top < 156 ? 2 : 0
      const third = state.balls[2].top < 76 ? 2 : 0
      advance(level, state, [third, first])
    }
    const name = 'left ball ' + delay + ' ticks later'
    const { gates, balls } = state
    const deep = [balls[0], balls[2]].filter(({ left, top }) => top > 575 && left > 300)
    assert.equal(deep.length, 1, name)
    assert.equal(gates[1], 1, name)
    // Two seconds ahead of the right ball, the left one turns the gate in time.
    if (delay < 10) assert.equal(gates[2], 1, name)
  }
})
