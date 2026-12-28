// The bridge at the top of the second drawn level.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const top = 99
const put = (actor, left) => Object.assign(actor, { left, top, horizontal: 0, velocity: 0, grounded: true })

test('the upper buttons of design 2 only slide the bridge out, the lower ones only open the gate', () => {
  const level = design(2)
  assert.deepEqual(validate(level), [])
  const [bridge] = level.platforms
  assert.equal(level.pads.length, 4)
  for (const pad of level.pads) {
    const upper = pad.top === top
    assert.equal(pad.channel === bridge.channel, upper)
    assert.equal(pad.channel === level.gates[0].channel, !upper)
    const state = begin(level)
    Object.assign(state.players[0], { left: pad.left, top: pad.top })
    for (let time = 0; time < 140; time++) advance(level, state, [0, 0])
    assert.equal(state.gates[0], upper ? 0 : 1)
    assert.equal(state.platforms[0].offset, upper ? bridge.travel : 0)
  }
  // Drawn out, the bridge fills the gap between both ledges.
  const ledges = level.floors.filter((floor) => floor.top === top).sort((one, other) => one.left - other.left)
  assert.equal(bridge.left + bridge.travel, ledges[0].left + ledges[0].width)
  assert.equal(bridge.left + bridge.travel + bridge.width, ledges[1].left)
})

test('both walk over the bridge of design 2 while the partner holds a button', () => {
  for (const first of [0, 1]) {
    const { state, go, wait } = player(design(2))
    const second = 1 - first
    put(state.players[first], 800)
    put(state.players[second], 920)
    go(second, 887)
    wait(90)
    const cross = (role, target) => {
      go(role, target)
      assert.equal(state.players[role].top, top)
    }
    cross(first, 700)
    cross(first, 600)
    cross(first, 420)
    go(first, 303)
    wait(90)
    cross(second, 700)
    cross(second, 600)
    cross(second, 420)
  }
})

test('whoever stands on the bridge of design 2 when the button is released comes ashore', () => {
  for (const left of [545, 560, 600, 640, 655]) {
    const level = design(2)
    const state = begin(level)
    const [walker, holder] = state.players
    put(holder, 887)
    put(walker, 700)
    for (let time = 0; time < 140; time++) advance(level, state, [0, 0])
    put(walker, left)
    put(holder, 780)
    for (let time = 0; time < 240; time++) advance(level, state, [0, 0])
    assert.equal(state.platforms[0].offset, 0)
    assert.equal(walker.top, top, 'from ' + left)
  }
})

// Nobody straightens a swing that was left standing on end, so every angle must leave a way across.
test('both swings of design 2 can be crossed both ways, whatever angle the bar was left at', () => {
  const level = design(2)
  const ways = [
    { index: 0, from: 170, edge: 234, goal: 512, top: 345 },
    { index: 1, from: 560, edge: 695, goal: 970, top: 322 },
    { index: 0, from: 640, edge: 507, goal: 229, top: 322 },
    { index: 1, from: 1010, edge: 965, goal: 690, top: 345 },
  ]
  // Jump onto the bar at one spot, wait there for a moment and jump on.
  function crosses({ index, from, edge, goal, top }, tilt, aim, wait) {
    const state = begin(level)
    const [actor, partner] = state.players
    const way = Math.sign(goal - from)
    const ahead = way > 0 ? 2 : 1
    const middle = level.swings[index].center
    state.swings[index].tilt = tilt
    partner.left = 20
    put(actor, from)
    actor.top = top
    let leapt = false
    let touched = 0
    for (let tick = 0; tick < 500 && state.dead < 0; tick++) {
      const past = touched && tick - touched
      let keys = 0
      if (!leapt) {
        leapt = (actor.left - edge) * way >= -12
        keys = ahead | (leapt ? 4 : 0)
      } else if (!touched) {
        if ((middle + aim - actor.left) * way > actor.horizontal * way * 4) keys = ahead
        if (actor.velocity < -1) keys |= 4
        else if (actor.grace && Math.abs(actor.left - middle) < 90) touched = tick
      } else if (past > wait) keys = ahead | (past > wait + 1 && past < wait + 25 ? 4 : 0)
      if (actor.grounded && (actor.left - goal) * way >= 0) return true
      advance(level, state, [keys, 0])
    }
    return false
  }
  for (const [number, course] of ways.entries())
    for (let degrees = -90; degrees < 90; degrees += 10) {
      let found = 0
      for (let aim = -45; aim <= 45; aim += 10)
        for (const wait of [2, 10, 20, 32]) found += crosses(course, (degrees * Math.PI) / 180, aim, wait)
      assert.ok(found > 4, 'way ' + number + ' at ' + degrees + ' degrees: ' + found + ' of 40 plans')
    }
})
