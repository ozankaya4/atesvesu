// The sixteenth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const yellow = 1 << 0
const purple = 1 << 1
const green = 1 << 2
const red = 1 << 3
const blue = 1 << 4
const white = 1 << 5
// The crates in the order of their shafts, from left to right.
const [blueCrate, redCrate, greenCrate, purpleCrate] = [0, 1, 2, 3]
const step = [1136, 550]

// Off the end of the middle floor, over the floating stone and onto the ledge at the right.
function toLedge({ until, leap }, role) {
  until(role, 2, (actor) => !actor.grounded)
  until(role, 0, (actor) => actor.grounded)
  leap(role, 1, [956, 1042, 588])
  leap(role, 1, [1066, 1100, 550], true)
}
// The crate from the purple hatch is the step up to the great room.
function toGreatRoom({ until, leap }, role) {
  leap(role, 1, [1100, 1170, 504], true)
  leap(role, 1, [1152, 1190, 428], true)
  leap(role, -1, [958, 1044, 374], true)
  leap(role, -1, [800, 982, 326, 26], true)
  until(role, 1, (actor) => actor.top === 350)
}
// From the great room back down to the doorstep of the yellow gate.
function toGate({ state, until, leap }, role) {
  const actor = state.players[role]
  until(role, 2, () => actor.left > 890)
  leap(role, 1, [924, 1044, 350, 26], true)
  until(role, 2, () => !actor.grounded && actor.top > 376)
  until(role, 0, () => actor.grounded)
  if (actor.top === 550) leap(role, -1, [956, 1042, 588], true)
  if (actor.top === 664) leap(role, 1, [956, 1042, 588])
  if (actor.top === 588) leap(role, -1, [870, 926, 574], true)
}
function toDoor({ until, leap, go }, role) {
  until(role, 1, (actor) => actor.left < 760)
  leap(role, -1, [560, 746, 562, 13], true)
  until(role, 1, (actor) => actor.left < 320)
  leap(role, -1, [170, 300, 562, 13], true)
  go(role, role ? 188 : 66)
}
// A game in which these crates have already come down and the players stand at the given places.
function stage({ crates = {}, latches = 0, fire = [600, 450], water = [700, 450] } = {}) {
  const level = design(16)
  const game = player(level)
  const { state } = game
  for (const [index, [left, top]] of Object.entries(crates)) {
    Object.assign(state.crates[index], { left, top })
    // Below a shut hatch the crate would go straight back.
    latches |= [blue, red, green, purple][index]
  }
  state.latches = latches
  for (const [index, deck] of level.platforms.entries())
    if (latches & (1 << deck.channel)) state.platforms[index].offset = deck.travel
  for (const [index, pad] of level.pads.entries())
    if (pad.lever && latches & (1 << pad.channel)) state.levers[index] = state.switches[index] = -1
  for (const [role, [left, top]] of [fire, water].entries()) Object.assign(state.players[role], { left, top })
  return { ...game, level }
}

// The whole way with Water at the levers and Fire at the crates, from any place on the bottom floor.
function playThrough(game) {
  const { state, go, wait, leap, until, finish } = game
  const [fire, water] = state.players
  // Water runs down to the purple lever. Its crate comes down on the ledge as a step for Fire.
  until(1, 2, (actor) => actor.left > 1176)
  until(1, 1, () => state.latches & purple)
  toLedge(game, 0)
  assert.equal(state.crates[purpleCrate].top, 550)
  toGreatRoom(game, 0)
  // The green crate goes below the red shaft before the red one is let go.
  go(0, 905)
  until(1, 1, () => state.latches & green)
  until(0, 0, () => state.crates[greenCrate].top === 350)
  until(0, 1, () => state.crates[greenCrate].left < 356)
  until(1, 1, () => state.latches & red)
  until(0, 0, () => state.crates[redCrate].grounded && state.crates[redCrate].top > 200)
  assert.equal(state.crates[redCrate].top, 304)
  assert.equal(state.crates[blueCrate].top, 58, 'the blue crate stays in reserve')
  // From the pair to the slab with the button, which lets Water in to the white lever.
  go(0, 410)
  leap(0, -1, [318, 392, 258])
  leap(0, 1, [436, 480, 186], true)
  go(0, 500)
  assert.ok(state.active & yellow)
  until(1, 2, (actor) => actor.left > 931)
  leap(1, -1, [870, 926, 574], true)
  until(1, 1, (actor) => actor.left < 760)
  leap(1, -1, [560, 746, 562, 13], true)
  until(1, 1, () => state.latches & white)
  wait(60)
  // Up through the open hatch, to the gem and down again.
  leap(0, 1, [528, 604, 102, 24], true)
  until(0, 2, () => state.found)
  until(0, 1, (actor) => actor.top > 160 && actor.grounded)
  // Water jumps back over the lever, so that it stays where it is, and holds the gate for Fire.
  leap(1, 1, [476, 640, 574], true)
  until(1, 2, (actor) => actor.left > 640)
  leap(1, 1, [692, 815, 562, 13], true)
  go(1, 776)
  assert.ok(state.active & yellow)
  toGate(game, 0)
  toDoor(game, 0)
  toDoor(game, 1)
  assert.ok(fire.top === 574 && water.top === 574)
  finish()
}

test('design 16 can be finished with every gem', () => {
  const level = design(16)
  assert.deepEqual(validate(level), [])
  playThrough(player(level))
})

test('design 16 can still be finished after someone ran past every lever and wasted all crates', () => {
  const game = player(design(16))
  const { state, until, wait } = game
  const { crates } = state
  const water = state.players[1]
  // Water drops to the bottom and simply keeps running left.
  until(1, 2, (actor) => !actor.grounded)
  until(1, 0, (actor) => actor.grounded)
  until(1, 1, (actor) => actor.left < 17)
  wait(120)
  for (const index of [blueCrate, redCrate, greenCrate]) assert.equal(crates[index].top, 350)
  // On the way back the levers go over again and the crates return to their shafts.
  until(1, 2, () => water.left > 1100)
  for (const index of [blueCrate, redCrate, greenCrate])
    assert.deepEqual([crates[index].left, crates[index].top], [design(16).crates[index].left, 58])
  playThrough(game)
})

test('the pair of design 16 survives a lever that Water runs back over, until the other one follows', () => {
  const crates = { [redCrate]: [354, 304], [greenCrate]: [354, 350], [purpleCrate]: step }
  const game = stage({ crates, latches: red | green, fire: [420, 350], water: [270, 664] })
  const { state, until, leap } = game
  until(1, 2, () => !(state.latches & red))
  until(1, 2, (actor) => actor.left > 700)
  assert.equal(state.crates[redCrate].top, 304)
  // Whoever stands on the pair keeps it, whatever happens to the levers.
  leap(0, -1, [318, 392, 258])
  until(1, 2, (actor) => actor.left > 1100)
  assert.ok(!(state.latches & (red | green)))
  assert.equal(state.crates[redCrate].top, 304)
  leap(0, 1, [436, 480, 186], true)
  game.wait(10)
  for (const index of [redCrate, greenCrate]) assert.equal(state.crates[index].top, 58)
})

test('wherever the crates of design 16 end up, putting the levers back brings them all home', () => {
  let seed = 16
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  for (let round = 0; round < 20; round++) {
    // Half of the time around the ledge at the right.
    const place = () => (round % 2 ? [120 + 700 * random(), 350] : [1078 + 74 * random(), 550])
    const { level, state } = stage({ fire: place(), water: place() })
    const keys = [0, 0]
    for (let tick = 0; tick < 1500; tick++) {
      for (const role of [0, 1])
        if (random() < 0.03) keys[role] = (random() < 0.5 ? 1 : 2) | (random() < 0.3 ? 4 : 0)
      if (tick % 60 === 0) state.latches ^= [red, green, blue, purple][Math.floor(random() * 4)]
      advance(level, state, keys)
    }
    state.latches = 0
    for (const [role, actor] of state.players.entries())
      Object.assign(actor, { left: 500 + 60 * role, top: 450, horizontal: 0, velocity: 0, grounded: true })
    for (let tick = 0; tick < 300; tick++) advance(level, state, [0, 0])
    for (const index of [blueCrate, redCrate, greenCrate, purpleCrate])
      assert.equal(state.crates[index].top, 58, 'round ' + round + ' crate ' + index)
  }
})

// Tries a jump at one place: with a run-up, or from a standstill with the direction pressed later.
function jump(role, { run = 0, late = 0, ...setting }, [left, top], direction, goal) {
  const spot = { [role ? 'water' : 'fire']: [left, top] }
  const { level, state } = stage({ ...setting, ...spot })
  const actor = state.players[role]
  Object.assign(actor, { horizontal: direction * run, grounded: true })
  const steer = direction > 0 ? 2 : 1
  for (let tick = 0; tick < 250; tick++) {
    const short = ((goal[0] + goal[1]) / 2 - actor.left) * direction > 0
    const keys = (tick >= late && short ? steer : 0) | (tick < 4 ? 4 : 0)
    advance(level, state, role ? [0, keys] : [keys, 0])
    if (tick > 5 && actor.grounded) break
  }
  return actor.left >= goal[0] && actor.left <= goal[1] && actor.top <= goal[2] && actor.top >= goal[3]
}
const pair = (left) => ({ [redCrate]: [left, 304], [greenCrate]: [left, 350], [purpleCrate]: step })

test('ordinary timing is enough for every jump on the way through design 16', () => {
  const stepOnly = { [purpleCrate]: step }
  const everyTiming = [{}, { late: 6 }, { late: 12 }, { run: 1 }, { run: 2.25 }]
  for (const [name, setting, start, direction, spread, goal, timings = everyTiming] of [
    // Below the stone there is no room for a run-up.
    ['bottom to stone', {}, [940, 664], 1, 12, [956, 1042, 588, 588], [{}, { late: 6 }, { late: 24 }]],
    ['stone to ledge', {}, [1005, 588], 1, 24, [1054, 1111, 550, 550]],
    ['stone to gate', {}, [995, 588], -1, 24, [872, 926, 574, 574]],
    ['ledge to crate', { crates: stepOnly }, [1083, 550], 1, 12, [1100, 1170, 504, 504]],
    ['crate to wall', { crates: stepOnly }, [1130, 504], 1, 18, [1152, 1184, 428, 428]],
    ['wall to shelf', { crates: stepOnly }, [1168, 428], -1, 12, [958, 1044, 374, 374]],
    ['shelf to great room', {}, [1005, 374], -1, 21, [700, 982, 350, 326]],
    ['floor to pair from the right', { crates: pair(354) }, [404, 350], -1, 12, [320, 388, 258, 258]],
    ['floor to pair from the left', { crates: pair(354) }, [304, 350], 1, 12, [320, 388, 258, 258]],
    ['pair to slab', { crates: pair(354) }, [354, 258], 1, 24, [436, 564, 186, 165]],
    ['pair on the right to slab', { crates: pair(594) }, [594, 258], -1, 15, [436, 564, 186, 165]],
    ['slab to chute', { latches: white }, [490, 186], 1, 24, [526, 604, 102, 80]],
  ])
    for (const role of [0, 1])
      for (let offset = -spread; offset <= spread; offset += 3)
        for (const timing of timings)
          assert.ok(
            jump(role, { ...setting, ...timing }, [start[0] + offset, start[1]], direction, goal),
            [name, role, offset, JSON.stringify(timing)].join(' '),
          )
})

test('one crate is never enough for the slab of design 16, nor is the ledge without its crate', () => {
  for (const [crates, height, from, to, goal] of [
    [{ [greenCrate]: [410, 350] }, 304, 377, 443, 186],
    [{ [greenCrate]: [590, 350] }, 304, 557, 623, 186],
    [{}, 550, 1056, 1152, 428],
  ])
    for (let left = from; left <= to; left += 3)
      for (const keys of [0, 1, 2])
        for (const run of [0, 2.25]) {
          const { level, state } = stage({ crates, fire: [left, height] })
          const [fire] = state.players
          fire.horizontal = run * (keys === 1 ? -1 : 1)
          let highest = height
          for (let tick = 0; tick < 140; tick++) {
            advance(level, state, [keys | (tick < 4 ? 4 : 0), 0])
            highest = Math.min(highest, fire.top)
          }
          assert.ok(highest > goal + 8, 'reached ' + highest + ' from ' + left)
        }
})

test('a red crate let go too early in design 16 still makes a pair below the blue shaft', () => {
  // The red crate lies on the floor. Water has only the blue lever left.
  const game = stage({
    crates: { [redCrate]: [356, 350], [purpleCrate]: step },
    latches: red | purple,
    fire: [420, 350],
    water: [140, 664],
  })
  const { state, until, leap, go } = game
  const [fire] = state.players
  until(0, 1, () => state.crates[redCrate].left < 74)
  until(1, 1, () => state.latches & blue)
  until(0, 0, () => state.crates[blueCrate].grounded && state.crates[blueCrate].top > 200)
  assert.equal(state.crates[blueCrate].top, 304)
  // Over the pair into the gap at the wall and from there both crates are pushed to the slab.
  go(0, 125)
  leap(0, -1, [34, 104, 258])
  until(0, 1, () => fire.top === 350)
  until(0, 2, () => state.crates[redCrate].left > 350)
  assert.equal(state.crates[blueCrate].top, 304)
  go(0, fire.left - 6)
  leap(0, 1, [318, 392, 258])
  leap(0, 1, [436, 480, 186], true)
  go(0, 500)
  assert.ok(state.active & yellow)
})

test('a pair built below the green shaft of design 16 reaches the slab from the right', () => {
  const game = stage({
    crates: { [redCrate]: [780, 350], [purpleCrate]: step },
    latches: red | purple,
    fire: [735, 350],
    water: [900, 664],
  })
  const { state, until, leap, go } = game
  until(0, 2, () => state.crates[redCrate].left > 840)
  until(1, 1, () => state.latches & green)
  until(0, 0, () => state.crates[greenCrate].grounded && state.crates[greenCrate].top > 200)
  assert.equal(state.crates[greenCrate].top, 304)
  leap(0, 1, [812, 880, 258])
  until(0, 2, (actor) => actor.left > 880)
  until(0, 0, (actor) => actor.top === 350)
  until(0, 1, () => state.crates[redCrate].left < 596)
  assert.equal(state.crates[greenCrate].top, 304)
  go(0, state.players[0].left + 6)
  leap(0, -1, [560, 632, 258])
  leap(0, -1, [520, 564, 186], true)
  go(0, 500)
  assert.ok(state.active & yellow)
})

test('crates of design 16 fall straight from their shafts, also past a hatch that turns back', () => {
  for (const [index, channel, floor] of [
    [blueCrate, blue, 350],
    [redCrate, red, 350],
    [greenCrate, green, 350],
    [purpleCrate, purple, 550],
  ])
    for (const back of [1, 8, 16, 24, 32, 40, 60, 80, 400]) {
      const { level, state } = stage()
      const crate = state.crates[index]
      const middle = level.crates[index].left
      state.latches = channel
      for (let tick = 0; tick < 500; tick++) {
        if (tick === back) state.latches = 0
        advance(level, state, [0, 0])
        assert.ok(Math.abs(crate.left - middle) <= 2.01, 'pushed aside to ' + crate.left)
      }
      assert.ok(crate.grounded)
      // Fallen or not, it lies in its shaft again when the hatch has shut.
      assert.equal(crate.top, 58, index + ' stays at ' + crate.top)
      // A second push of the lever brings it down once more.
      state.latches = channel
      for (let tick = 0; tick < 300; tick++) advance(level, state, [0, 0])
      assert.equal(crate.top, floor)
    }
})

test('nobody is caught by a crate that comes down in design 16', () => {
  // Between the blue crate and the wall the way leads to the right, below the purple one to the left.
  for (const [index, channel, floor, from, to, ways] of [
    [blueCrate, blue, 350, 16, 110, [2]],
    [redCrate, red, 350, 312, 400, [1, 2]],
    [greenCrate, green, 350, 804, 890, [1, 2]],
    [purpleCrate, purple, 550, 1056, 1152, [1]],
  ])
    for (let left = from; left <= to; left += 4)
      for (const keys of ways) {
        const { level, state } = stage({ fire: [left, floor] })
        const [fire] = state.players
        state.latches = channel
        for (let tick = 0; tick < 300; tick++) advance(level, state, [0, 0])
        const free = () => (keys === 1 ? fire.left < from : fire.left > to + 60)
        // In front of the crate a jump helps.
        for (let tick = 0; tick < 500 && !free(); tick++)
          advance(level, state, [keys | (tick % 90 < 4 ? 4 : 0), 0])
        assert.ok(free(), 'held at ' + fire.left)
        for (let tick = 0; tick < 120; tick++) advance(level, state, [0, 0])
        assert.equal(state.crates[index].top, floor)
      }
})

test('the step on the ledge of design 16 cannot be pushed away', () => {
  for (const [start, keys] of [
    [1070, 2],
    [1152, 1],
  ]) {
    const { level, state } = stage({ latches: purple, crates: { [purpleCrate]: step }, fire: [start, 550] })
    if (keys === 1) Object.assign(state.players[0], { left: 1170, top: 428 })
    for (let tick = 0; tick < 600; tick++) advance(level, state, [keys, 0])
    const crate = state.crates[purpleCrate]
    assert.ok(crate.top === 550 && crate.left > 1130, 'at ' + crate.left)
  }
})

test('a pair pushed against the left wall of design 16 goes back when both levers are put back', () => {
  const crates = { [blueCrate]: [68, 304], [redCrate]: [68, 350], [purpleCrate]: step }
  const { state, until } = stage({ crates, latches: red | blue, fire: [200, 350], water: [150, 664] })
  until(0, 1, () => state.crates[redCrate].left < 23.1)
  // Water still finds the room between the wall and the blue lever to push it back.
  until(1, 1, (actor) => actor.left < 17)
  until(1, 2, (actor) => actor.left > 450)
  until(1, 0, () => state.crates[redCrate].top === 58)
  assert.equal(state.crates[blueCrate].top, 58)
})

test('the purple crate of design 16 can be sent back from wherever it was carried', () => {
  // It lands on whoever stands on the ledge and may go over the edge with them.
  for (const [top, from, to] of [
    [550, 1090, 1141],
    [588, 968, 1030],
    [664, 880, 1177],
  ])
    for (let left = from; left <= to; left += 3) {
      const crates = { [purpleCrate]: [left, top] }
      const { state, until } = stage({ crates, latches: purple, water: [820, 664] })
      until(1, 2, () => !(state.latches & purple))
      until(1, 0, () => state.crates[purpleCrate].top === 58)
    }
})

test('a crate against the block of design 16 comes back when someone pushes from the block', () => {
  const { state, until } = stage({ crates: { [greenCrate]: [846, 350] }, latches: green, fire: [780, 350] })
  const [fire] = state.players
  const crate = state.crates[greenCrate]
  until(0, 2, () => crate.left > 912.9)
  Object.assign(fire, { left: 960, top: 326, horizontal: 0 })
  until(0, 1, () => crate.left < 860)
  assert.equal(crate.top, 350)
})

test('nobody leaves the corridor of design 16 alone, but a partner lets anyone in or out', () => {
  for (let start = 740; start <= 792; start += 4)
    for (const pause of [0, 20, 40])
      for (const hop of [-1, 0, 10, 20]) {
        const { level, state } = stage({ fire: [start, 574] })
        const [fire] = state.players
        fire.top = 520
        fire.grounded = false
        for (let tick = 0; tick < 400; tick++) {
          const waits = Math.abs(fire.left - 776) < 14 && tick < 60 + pause
          const keys = waits ? 0 : 2 | (hop >= 0 && tick % 40 >= hop && tick % 40 < hop + 4 ? 4 : 0)
          advance(level, state, [keys, 0])
        }
        assert.ok(fire.left < 832, 'slipped out to ' + fire.left)
      }
  // One on the button inside lets the other one in, and out again.
  const { state, until, go } = stage({ fire: [776, 574], water: [895, 574] })
  until(1, 0, () => state.gates[0] === 1)
  until(1, 1, (actor) => actor.left < 800)
  until(1, 2, (actor) => actor.left > 890)
  go(1, 895)
  // Now Water stands outside and Fire may let go of the button without losing the way back in.
  go(0, 820)
  until(0, 0, () => state.gates[0] === 0)
  go(0, 776)
  until(1, 0, () => state.gates[0] === 1)
  until(1, 1, (actor) => actor.left < 800)
})

test('whoever is in the chute of design 16 when its hatch closes gets out again', () => {
  for (const left of [437, 445, 470, 500, 530, 550, 580, 620, 690, 760]) {
    const { level, state } = stage({ latches: white, fire: [left, 0], water: [300, 574] })
    const [fire] = state.players
    Object.assign(fire, { top: 45, grounded: false })
    state.latches = 0
    for (let tick = 0; tick < 300; tick++) advance(level, state, [0, 0])
    assert.ok(state.platforms[4].offset < 0.01, 'the hatch stays open at ' + fire.left)
    state.latches = white
    for (let tick = 0; tick < 400; tick++) advance(level, state, [fire.left > 500 ? 1 : 2, 0])
    assert.ok(fire.top >= 160, 'left behind at ' + fire.left + ',' + fire.top)
  }
})

test('the white lever of design 16 can be jumped on the way back', () => {
  for (const role of [0, 1])
    for (let start = 380; start <= 422; start += 3) {
      const spot = { [role ? 'water' : 'fire']: [start, 574] }
      const { level, state } = stage({ latches: white, ...spot })
      const actor = state.players[role]
      actor.horizontal = 2.25
      for (let tick = 0; tick < 120; tick++) {
        const keys = 2 | (tick < 4 ? 4 : 0)
        advance(level, state, role ? [0, keys] : [keys, 0])
      }
      assert.ok(actor.left > 500 && state.latches === white, 'from ' + start)
    }
})
