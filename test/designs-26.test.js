// The twenty-sixth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance, actorRadius } from '../public/physics.js'
import { design, player } from './play.js'

const [purple, green, red, blue, white] = [1, 2, 3, 4, 5].map((channel) => 1 << channel)
const levers = { [purple]: 582, [green]: 712, [white]: 873 }

// Water throws one of her levers, from whichever side its handle leans to.
function throwLever({ state, until, wait }, channel, pause = 100) {
  const [, water] = state.players
  const before = state.latches & channel
  const [away, towards, side] = before ? [1, 2, -1] : [2, 1, 1]
  const spot = levers[channel] + side * 44
  if ((water.left - spot) * side < 0) until(1, away, (actor) => (actor.left - spot) * side >= 0)
  until(1, towards, () => (state.latches & channel) !== before)
  wait(pause)
}
function climbHill({ leap, until }) {
  until(0, 2, (actor) => actor.left > 260)
  leap(0, 1, [357, 480, 568, 26], true)
}
// While white is on, the hill leads up on the right.
function fetchRed({ state, leap, until }) {
  until(0, 2, (actor) => actor.left > 640)
  leap(0, 1, [778, 900, 470, 24], true)
  until(0, 2, () => state.latches & red)
  until(0, 1, (actor) => actor.top > 560)
  until(0, 0, (actor) => actor.grounded)
}
// While white is off, it leads up on the left, and on through the two white hatches when they rise.
function climbToLongRoom(game) {
  const { leap, until } = game
  until(0, 1, (actor) => actor.left < 690)
  leap(0, -1, [490, 548, 470, 24], true)
  throwLever(game, green)
  throwLever(game, white)
  until(0, 1, (actor) => actor.left < 470)
  leap(0, -1, [200, 356, 373, 24], true)
}
// Up through the hole on the left. Then the green hatch comes down and is the step to the gem.
function fetchGem(game) {
  const { state, leap, until, wait } = game
  throwLever(game, green)
  until(0, 1, (actor) => actor.left < 215)
  leap(0, -1, [12, 98, 275, 24], true)
  throwLever(game, green)
  until(0, 2, (actor) => actor.left > 125)
  leap(0, -1, [12, 98, 178, 24], true)
  until(0, 1, () => state.found)
  until(0, 2, (actor) => actor.top > 190)
  until(0, 0, (actor) => actor.grounded)
  until(0, 1, (actor) => actor.top === 275 && actor.left < 45)
  wait(10)
  throwLever(game, green)
  until(0, 2, (actor) => actor.top > 300)
}
function fetchBlue({ state, leap, until }) {
  until(0, 2, (actor) => actor.left > 700)
  leap(0, -1, [456, 680, 275, 24], true)
  until(0, 1, (actor) => actor.left < 470)
  leap(0, -1, [300, 356, 178, 24], true)
  until(0, 1, () => state.latches & blue)
}
// From the long room to the levers, by way of the right room and the red hatch.
function climbToLevers(role, { leap, until }) {
  until(role, 2, (actor) => actor.left > 790)
  leap(role, 1, [908, 1000, 275, 24], true)
  until(role, 2, (actor) => actor.left > 1150)
  leap(role, -1, [1096, 1134, 165, 20], true)
  leap(role, -1, [990, 1097, 90, 16], true)
}
function walkToDoor(role, { go, leap, until }) {
  until(role, 1, (actor) => actor.left < 515)
  leap(role, -1, [380, 490, 80], true)
  go(role, role ? 170 : 69)
}

test('design 26 can be finished with every gem', () => {
  const level = design(26)
  assert.deepEqual(validate(level), [])
  const game = player(level)
  const { state, until, finish } = game
  throwLever(game, white)
  climbHill(game)
  fetchRed(game)
  throwLever(game, white)
  climbToLongRoom(game)
  fetchGem(game)
  // The way to the blue lever is only there while white is off, the way to the red hatch while it is on.
  throwLever(game, white)
  fetchBlue(game)
  until(0, 2, (actor) => actor.top === 373)
  throwLever(game, white)
  climbToLevers(0, game)
  walkToDoor(0, game)
  walkToDoor(1, game)
  finish()
  assert.equal(state.rank, 'A')
})

test('every part of design 26 moves as far as its arrow in the drawing', () => {
  const level = design(26)
  const names = { 1: 'purple', 2: 'green', 3: 'red', 4: 'blue', 5: 'white' }
  const before = stage(level, 0, {})
  const after = stage(level, purple | green | red | blue | white, {})
  const decks = level.platforms.map((deck, index) => {
    const moved = after.platforms[index].offset - before.platforms[index].offset
    const middle = Math.round(deck.left + deck.width / 2)
    return [names[deck.channel], ...(deck.sideways ? [middle + moved, deck.top] : [middle, deck.top + moved])]
  })
  // Where each hatch comes to rest: its middle and its upper edge.
  assert.deepEqual(decks, [
    ['green', 138, 275],
    ['red', 1046, 178],
    ['white', 406, 178],
    ['white', 406, 275],
    ['white', 722, 275],
    ['white', 587, 470],
    ['green', 985, 373],
    ['purple', 319, 568],
  ])
  const gates = level.gates.map(({ channel, left, top, length, slides = 0, sinks }) => [
    names[channel],
    left + slides,
    sinks ? top + length : top,
  ])
  assert.deepEqual(gates, [
    ['blue', 474, 155],
    ['purple', 692, 373],
    ['green', 371, 470],
  ])
})

const still = { horizontal: 0, velocity: 0, grounded: true }
// Fire and Water stand anywhere, with these levers thrown and everything they move at rest.
function stage(level, latches, spots) {
  const state = begin(level)
  state.latches = latches
  const thrown = (channel) => (latches >> channel) & 1
  level.gates.forEach((gate, index) => (state.gates[index] = thrown(gate.channel)))
  level.platforms.forEach((deck, index) => {
    state.platforms[index].offset = thrown(deck.channel) * deck.travel
  })
  level.pads.forEach((pad, index) => {
    if (thrown(pad.channel)) state.levers[index] = state.switches[index] = -pad.rest
  })
  for (const [role, [left, top]] of Object.entries(spots))
    Object.assign(state.players[role], still, { left, top })
  return state
}
const restingWater = [1005, 80]

// Everything Fire can reach by trying all keys at every step, inside a part of the level.
function reaches(latches, spot, within, goal) {
  const level = { ...design(26), pads: [], gems: [] }
  const state = stage(level, latches, { 0: spot, 1: restingWater })
  const [pilot] = state.players
  const rest = { ...pilot }
  const seen = new Set()
  let queue = [{ ...pilot }]
  while (queue.length) {
    const next = []
    for (const node of queue)
      for (const keys of node.grounded || node.grace ? [0, 1, 2, 4, 5, 6] : [0, 1, 2]) {
        Object.assign(pilot, rest, node, { held: false })
        for (let tick = 0; tick < 5; tick++) advance(level, state, [tick ? keys & 3 : keys, 0])
        if (goal(pilot)) return true
        const [grain, pace] = pilot.grounded ? [2.5, 0.45] : [5, 1.1]
        const key = [pilot.left / grain, pilot.top / grain, pilot.horizontal / pace, pilot.velocity / 0.7]
          .map(Math.round)
          .join()
        if (seen.has(key) || !within(pilot)) continue
        seen.add(key)
        next.push({ ...pilot })
      }
    queue = next
  }
  return false
}
const middleRoom = ({ grounded, left, top }) => grounded && top === 275 && left > 293 && left < 650
const rightRoom = ({ grounded, left, top }) => grounded && top === 275 && left > 930

test('the white lever of design 26 opens the way to the right room and closes the one to the blue lever', () => {
  const belowHatches = (left, right) => (actor) => actor.top < 420 && actor.left > left && actor.left < right
  // Up through the hole in the middle from either side of the hole below, and beside the right hatch.
  assert.ok(!reaches(white, [300, 373], belowHatches(280, 540), middleRoom))
  assert.ok(!reaches(white, [520, 373], belowHatches(280, 540), middleRoom))
  assert.ok(!reaches(white, [760, 373], belowHatches(620, 940), middleRoom))
  assert.ok(reaches(white, [760, 373], belowHatches(620, 1000), rightRoom))
  assert.ok(reaches(0, [760, 373], belowHatches(620, 940), middleRoom))
  assert.ok(!reaches(0, [760, 373], belowHatches(620, 1000), rightRoom))
})

test('while white is on in design 26, only the purple hatch leads up on the left', () => {
  const inside = (left, right) => (actor) => actor.top > 410 && actor.left > left && actor.left < right
  const upstairs = ({ grounded, left, top }) => grounded && top === 470 && left < 530
  assert.ok(!reaches(white | green, [600, 568], inside(380, 680), upstairs))
  assert.ok(reaches(green, [600, 568], inside(380, 680), upstairs))
  assert.ok(reaches(white | purple, [200, 665], inside(0, 300), upstairs))
})

const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])

test('nobody stumbles over a hatch of design 26 at rest, in either direction', () => {
  const level = design(26)
  for (const [latches, from, to, top] of [
    [0, 40, 180, 178],
    [0, 310, 560, 275],
    [0, 820, 1000, 275],
    [0, 280, 560, 373],
    [0, 700, 1080, 470],
    [0, 30, 215, 568],
    // Where they come to rest once their lever is thrown.
    [green, 40, 182, 275],
    [white, 310, 560, 275],
    [white, 600, 760, 275],
    [white, 500, 630, 470],
    [purple, 275, 440, 568],
    [purple | green, 800, 1080, 373],
  ])
    for (const [start, goal] of [
      [from, to],
      [to, from],
    ]) {
      const state = stage(level, latches, { 0: [start, top], 1: restingWater })
      const [fire] = state.players
      for (let time = 0; time < 300 && Math.abs(fire.left - goal) > 3; time++) {
        press(level, state, 0, goal > start ? 2 : 1)
        assert.equal(fire.top, top, 'sinks at ' + fire.left)
      }
      assert.ok(Math.abs(fire.left - goal) <= 3, 'stuck at ' + fire.left + ',' + top)
    }
})

test('every jump design 26 asks for works from a wide stretch with the key held', () => {
  const level = design(26)
  // Levers thrown, start, direction, the middle of the take-off stretch and the floor to reach.
  const jumps = {
    'start to hill': [0, [120, 665], 1, 300, [388, 777, 568]],
    'right floor to hill': [0, [1100, 665], -1, 862, [388, 777, 568]],
    'right floor to ledge': [0, [1180, 665], -1, 1134, [900, 1037, 568]],
    'hill to the right': [white, [600, 568], 1, 716, [800, 906, 470]],
    'hill to the green gate': [0, [760, 568], -1, 634, [495, 518, 470]],
    'through the purple hatch': [purple, [300, 665], -1, 206, [0, 100, 568]],
    'up through the white hatches': [white | green, [510, 470], -1, 428, [0, 328, 373]],
    'and to the right': [white, [340, 470], 1, 385, [483, 934, 373]],
    'long room to the left ledge': [0, [280, 373], -1, 172, [0, 69, 275]],
    'green hatch to the gem': [green, [180, 275], -1, 148, [0, 69, 178]],
    'long room to the middle': [0, [880, 373], -1, 756, [483, 653, 275]],
    'middle to the blue lever': [0, [600, 275], -1, 432, [236, 337, 178]],
    'long room to the right room': [white, [700, 373], 1, 842, [934, 1099, 275]],
    'levers to doors': [blue, [542, 132], -1, 524, [0, 450, 80]],
  }
  for (const [name, [latches, spot, direction, middle, [left, right, top]]] of Object.entries(jumps))
    for (let offset = -15; offset <= 15; offset += 3) {
      const state = stage(level, latches, { 0: spot, 1: restingWater })
      const [fire] = state.players
      const steer = direction > 0 ? 2 : 1
      let jumped = 0
      const landed = () => fire.grounded && fire.top === top && fire.left > left && fire.left < right
      for (let time = 0; time < 500 && !(jumped && landed()); time++) {
        const leaves = !jumped && (fire.left - middle - offset) * direction >= 0
        if (leaves) jumped = time
        press(level, state, 0, steer | (leaves ? 4 : 0))
      }
      assert.ok(jumped && landed(), name + ' at ' + offset + ' ends at ' + fire.left + ',' + fire.top)
    }
})

test('the gap at the left wall of design 26 can be climbed from the wall on', () => {
  const level = design(26)
  for (let start = 16; start <= 32; start += 2) {
    const state = stage(level, 0, { 0: [start, 568], 1: restingWater })
    const [fire] = state.players
    for (let time = 0; time < 200 && !(fire.grounded && fire.top === 470); time++)
      press(level, state, 0, time ? 2 : 6)
    assert.equal(fire.top, 470, 'from ' + start)
  }
})

test('the blue lever of design 26 stays on for Fire who turns round soon or jumps over it', () => {
  const level = design(26)
  const leave = (state, keysAt) => {
    const [fire] = state.players
    for (let time = 0; time < 300 && fire.top < 200; time++) press(level, state, 0, keysAt(time))
    assert.ok(fire.top >= 200, 'still in the room at ' + fire.left)
    assert.ok(state.latches & blue, 'thrown back')
  }
  for (let start = 299; start <= 330; start += 4)
    for (const longer of [0, 10, 20]) {
      const state = stage(level, green | red, { 0: [start, 178], 1: restingWater })
      for (let time = 0; time < 200 && !(state.latches & blue); time++) press(level, state, 0, 1)
      assert.ok(state.latches & blue, 'not thrown from ' + start)
      for (let time = 0; time < longer; time++) press(level, state, 0, 1)
      leave(state, () => 2)
    }
  // From the corner behind the lever.
  for (let start = 241; start <= 275; start += 4)
    leave(stage(level, green | red | blue, { 0: [start, 178], 1: restingWater }), (time) => (time ? 2 : 6))
})

test('the white hatch beside the blue lever of design 26 takes Fire down again when white goes off', () => {
  const level = design(26)
  for (let left = 345; left <= 440; left += 5) {
    const game = player(level)
    Object.assign(game.state, stage(level, green | red | blue | white, { 0: [left, 178], 1: [820, 132] }))
    throwLever(game, white)
    const [fire] = game.state.players
    assert.deepEqual([fire.top, fire.grounded], [275, true], 'from ' + left)
  }
})

test('Fire who throws the blue lever of design 26 back can come and throw it again', () => {
  const level = design(26)
  const game = player(level)
  Object.assign(game.state, stage(level, green | red | blue, { 0: [240, 178], 1: [820, 132] }))
  const { state, until } = game
  until(0, 2, (actor) => actor.top > 200)
  assert.ok(!(state.latches & blue))
  until(0, 2, (actor) => actor.top === 373)
  fetchBlue(game)
  assert.ok(state.latches & blue)
})

test('Water of design 26 can switch every lever on and off again, or jump over it', () => {
  const level = design(26)
  for (const [channel, left] of Object.entries(levers)) {
    const { top } = level.pads.find((pad) => pad.left === left)
    const game = player(level)
    Object.assign(game.state, stage(level, 0, { 0: [91, 665], 1: [left + 44, top] }))
    for (const latches of [channel, 0, channel, 0]) {
      throwLever(game, +channel)
      assert.equal(game.state.latches, +latches)
    }
  }
  // Past the green lever in both directions without touching it.
  for (const latches of [green, 0])
    for (const direction of [1, -1]) {
      const start = latches ? 712 - 90 * direction : 712 + 90 * -direction
      const state = stage(level, latches, { 0: [91, 665], 1: [start, 132] })
      const [, water] = state.players
      const passed = () => (water.left - 712) * direction > 60
      for (let time = 0; time < 400 && !passed(); time++) {
        const near = (712 - water.left) * direction
        press(level, state, 1, (direction > 0 ? 2 : 1) | (near < 62 && time % 2 ? 4 : 0))
      }
      assert.ok(passed(), 'Water at ' + water.left)
      assert.equal(state.latches, latches)
    }
})

test('either player of design 26 gets back up to the levers after both have come down', () => {
  const place = (role, spot, others) => {
    const game = player(design(26))
    const spots = { [role]: spot, [1 - role]: [600, 568] }
    Object.assign(game.state, stage(design(26), white | red | others, spots))
    return game
  }
  for (const role of [0, 1]) {
    for (const others of [0, purple, green, purple | green]) {
      const game = place(role, [1010, 80], others)
      game.until(role, 2, (actor) => actor.top > 200)
      game.until(role, 1, (actor) => actor.top === 373)
      climbToLevers(role, game)
      assert.ok(game.state.players[role].top <= 90)
    }
    // From the storey below, through the shaft of the white hatches. Purple would bar the long room.
    for (const others of [0, green]) {
      const game = place(role, [others ? 430 : 340, 470], others)
      game.leap(role, 1, [459, 560, 373, 24], true)
      climbToLevers(role, game)
    }
    // With purple on, the hole on the right leads up instead.
    const game = place(role, [1020, 470], purple)
    game.leap(role, -1, [850, 934, 373], true)
    game.until(role, 1, (actor) => actor.left < 840)
    climbToLevers(role, game)
  }
})

test('the rising and sinking hatches of design 26 never throw a rider or take one through the stone', () => {
  const level = design(26)
  // How deep the middle of the foot is inside one of the slanted edges.
  const depth = ({ left, top }) =>
    Math.max(
      0,
      ...level.ramps
        .filter((ramp) => !ramp.ceiling && left > ramp.left && left < ramp.left + ramp.width)
        .map((ramp) => {
          const surface = ramp.top + ((ramp.end - ramp.top) * (left - ramp.left)) / ramp.width
          return Math.min(top - surface, Math.max(ramp.top, ramp.end) + 45 - top)
        }),
    )
  for (const [index, deck] of level.platforms.entries()) {
    if (deck.sideways) continue
    for (const latches of [0, 1 << deck.channel])
      for (let left = deck.left - 9; left <= deck.left + deck.width + 9; left += 13)
        for (const keys of [0, 1, 2, 5, 6])
          for (const moment of keys ? [6, 18, 30, 42] : [0]) {
            const top = deck.top + (latches && deck.travel)
            const state = stage(level, latches, { 0: [left, top], 1: restingWater })
            const [fire] = state.players
            for (let time = 0; time < 10; time++) press(level, state, 0, 0)
            state.latches ^= 1 << deck.channel
            for (let time = 0; time < 140; time++) {
              const before = fire.left
              const held = time >= moment && time < moment + 40
              press(level, state, 0, held ? keys & (time === moment ? 7 : 3) : 0)
              const where = `hatch ${index} from ${left} with ${keys} at ${moment}: ${fire.left},${fire.top}`
              assert.ok(Math.abs(fire.left - before) < 4, 'thrown, ' + where)
              assert.ok(depth(fire) < 3, 'inside the stone, ' + where)
            }
          }
  }
})

test('a jump off the edge of the rising white hatch of design 26 goes on beside it', () => {
  const level = design(26)
  for (const [left, moment] of [
    [432, 12],
    [432, 14],
    [432, 16],
    [434, 18],
  ]) {
    const state = stage(level, 0, { 0: [left, 275], 1: restingWater })
    const [fire] = state.players
    state.latches = white
    for (let time = 0; time < 170; time++) press(level, state, 0, 2 | (time >= moment && time < 32 ? 4 : 0))
    assert.equal(state.platforms[2].offset, -97, 'held up by Fire at ' + fire.left + ',' + fire.top)
    assert.ok(fire.left > 500, 'stopped at ' + fire.left)
  }
})

test('a hatch of design 26 that moves below someone lets them go on afterwards', () => {
  const level = design(26)
  for (const [index, deck] of level.platforms.entries())
    for (const latches of [0, 1 << deck.channel]) {
      const shifted = latches && deck.travel
      const from = deck.left + (deck.sideways ? shifted : 0)
      const top = deck.top + (deck.sideways ? 0 : shifted)
      for (let left = from + 4; left < from + deck.width; left += 9) {
        const buried = level.floors.some(
          (floor) =>
            left + actorRadius > floor.left &&
            left - actorRadius < floor.left + floor.width &&
            top > floor.top &&
            top - 45 < floor.top + floor.depth,
        )
        if (buried || left < 16 || left > 1184) continue
        const game = player(level)
        Object.assign(game.state, stage(level, latches, { 0: [left, top], 1: restingWater }))
        game.state.latches = latches ^ (1 << deck.channel)
        game.wait(200)
        const [fire] = game.state.players
        assert.ok(fire.grounded, 'hangs at ' + fire.left + ',' + fire.top)
        // Under the edge of the storey above it waits, and goes on once Fire has stepped to the middle.
        const goal = latches ? 0 : deck.travel
        const freed = [1, 2].some((keys) => {
          const copy = structuredClone(game.state)
          const [walker] = copy.players
          for (let time = 0; time < 160; time++) press(level, copy, 0, keys | (time % 40 ? 0 : 4))
          const roams = Math.hypot(walker.left - fire.left, walker.top - fire.top) > 30
          for (let time = 0; time < 200; time++) press(level, copy, 0, 0)
          return roams && copy.platforms[index].offset === goal
        })
        assert.ok(freed, 'caught at ' + fire.left + ',' + fire.top + ' from ' + left)
      }
    }
})
