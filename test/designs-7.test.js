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
  // Water drops past the tip of the slab, jumps to the ledge and rolls the first ball into the shaft.
  until(1, 1, (actor) => actor.top > 100.5 && actor.grounded)
  go(1, 88)
  until(1, 2, (actor) => actor.left > 108)
  until(1, 0, (actor) => actor.top === 225)
  go(1, 121)
  leap(1, 1, [170, 230, 154])
  until(1, 2, () => firstBall.top > 170)
  // Fire sends the second ball into the channel. It waits beside the plug.
  until(0, 1, () => secondBall.top > 190)
  go(0, 740)
  leap(0, 1, [757, 850, 90, 12], true)
  go(0, 800)
  leap(0, 1, [944, 975, 85, 14], true)
  until(0, 2, () => thirdBall.top > 90)
  // Down past the arm, over the poison and up to the button that lifts the plug.
  until(0, 1, (actor) => actor.top > 100 && actor.left < 910 && actor.grounded)
  until(0, 2, (actor) => actor.top > 300 && actor.grounded)
  go(0, 1020)
  leap(0, -1, [820, 880, 349], true)
  go(0, 785)
  leap(0, -1, [738, 770, 276])
  leap(0, 1, [790, 890, 218, 9])
  go(0, 857)
  until(0, 0, () => secondBall.top > 510)
  wait(30)
  // Water goes down the slalom on the left and climbs into the lever room.
  until(1, 1, (actor) => actor.left < 170 && actor.top > 200 && actor.grounded)
  until(1, 2, (actor) => actor.top > 280 && actor.grounded)
  until(1, 1, (actor) => actor.top > 390 && actor.grounded)
  until(1, 2, (actor) => actor.top > 450 && actor.grounded)
  until(1, 1, (actor) => actor.top > 600 && actor.grounded)
  go(1, 600)
  leap(1, -1, [540, 582, 592], true)
  until(1, 1, () => state.latches)
  until(1, 2, (actor) => actor.top === 666)
  go(1, 620)
  // Under the hanging stone, through the lower door and up to the gem.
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

test('the balls of design 7 fill every pit in whatever order they are pushed', () => {
  const level = design(7)
  // Water has the first ball, Fire the other two and the inner button.
  const tasks = [
    { role: 1, left: 215, top: 154, keys: 2 },
    { role: 0, left: 640, top: 178, keys: 1 },
    { role: 0, left: 1005, top: 74, keys: 2 },
    { role: 0, left: 857, top: 226, keys: 0 },
  ]
  const orders = tasks.flatMap((task, first) =>
    tasks.flatMap((next, second) =>
      tasks.flatMap((other, third) =>
        new Set([first, second, third]).size === 3
          ? [[first, second, third, 6 - first - second - third]]
          : [],
      ),
    ),
  )
  assert.equal(orders.length, 24)
  for (const order of orders) {
    const state = begin(level)
    // Whoever pressed the inner button too early goes back to it.
    for (const index of [...order, 3]) {
      const { role, left, top, keys } = tasks[index]
      Object.assign(state.players[role], { left, top, horizontal: 0, velocity: 0, grounded: true })
      const ball = state.balls[index]
      for (let time = 0; time < 500; time++) {
        const pressed = ball && Math.abs(ball.top - top) < 12 ? keys : 0
        advance(level, state, role ? [0, pressed] : [pressed, 0])
      }
    }
    for (let time = 0; time < 1500; time++) advance(level, state, [0, 0])
    const [first, second, third] = state.balls
    const name = 'order ' + order.map((index) => index + 1).join(' ')
    // Buttons 1, 2 and 3 are the two pits and the slot.
    assert.equal(state.active & 14, 14, name)
    assert.ok(second.left > 610 && second.left < 670 && second.top > 510, name)
    const pits = [first.left, third.left].sort((one, other) => one - other)
    assert.ok(pits[0] < 268 && pits[1] > 300 && pits[1] < 340, name)
  }
})
