// The twenty-sixth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance, actorRadius } from '../public/physics.js'
import { design, player } from './play.js'

const [purple, green, red, blue, white] = [1, 2, 3, 4, 5].map((channel) => 1 << channel)
const spareLedge = 566
const levers = { [purple]: 585, [green]: 714, [white]: 868 }

// Water throws one of her levers, from whichever side its handle leans to.
function throwLever({ state, until }, channel) {
  const [, water] = state.players
  const before = state.latches & channel
  const [away, towards, side] = before ? [1, 2, -1] : [2, 1, 1]
  const spot = levers[channel] + side * 44
  if ((water.left - spot) * side < 0) until(1, away, (actor) => (actor.left - spot) * side >= 0)
  until(1, towards, () => (state.latches & channel) !== before)
}
function fetchRed({ state, leap, until }) {
  until(0, 2, (actor) => actor.left > 280)
  leap(0, 1, [331, 480, 571, 30], true)
  until(0, 2, (actor) => actor.left > 1110)
  leap(0, -1, [1000, 1066, spareLedge, 24], true)
  until(0, 1, (actor) => actor.left < 1010 && actor.top === spareLedge)
  leap(0, 1, [1034, 1070, 466, 24], true)
  until(0, 2, () => state.latches & red)
}
function backToStart({ leap, until }) {
  until(0, 1, (actor) => actor.top === spareLedge)
  until(0, 2, (actor) => actor.top === 665)
  until(0, 1, (actor) => actor.left < 880)
  leap(0, -1, [660, 806, 571, 30], true)
  until(0, 1, (actor) => actor.left < 215 && actor.top === 665)
}
// Through the purple hatch and the gap at the left wall.
function climbLeft(role, { leap, until }) {
  leap(role, -1, [60, 142, 566, 24], true)
  until(role, 1, (actor) => actor.left < 40)
  leap(role, 1, [62, 120, 466, 24], true)
}
function fetchGem({ state, leap, until }) {
  until(0, 1, (actor) => actor.left < 190)
  leap(0, 1, [201, 260, 278, 24], true)
  until(0, 2, (actor) => actor.left > 236)
  leap(0, -1, [40, 125, 182, 24], true)
  until(0, 1, () => state.found)
}
function fetchBlue({ state, leap, until }) {
  until(0, 2, (actor) => actor.left > 720)
  leap(0, -1, [600, 676, 278, 24], true)
  until(0, 1, (actor) => actor.left < 440)
  leap(0, -1, [300, 363, 182, 24], true)
  until(0, 1, () => state.latches & blue)
}
// From below the open white hatch in the middle to the levers, by way of the right room and the red hatch.
function climbToLevers(role, { leap, until }) {
  until(role, 1, (actor) => actor.left < 380)
  leap(role, 1, [459, 520, 380, 24], true)
  until(role, 2, (actor) => actor.left > 820)
  leap(role, 1, [906, 1000, 278, 24], true)
  until(role, 2, (actor) => actor.left > 1140)
  leap(role, -1, [1096, 1130, 165, 16], true)
  leap(role, -1, [1000, 1100, 90, 13], true)
}
function walkToDoor(role, { go, leap, until }) {
  until(role, 1, (actor) => actor.left < 515)
  leap(role, -1, [400, 500, 80], true)
  go(role, role ? 170 : 69)
}

test('design 26 can be finished with every gem', () => {
  const level = design(26)
  assert.deepEqual(validate(level), [])
  const game = player(level)
  const { state, leap, until, finish } = game
  for (const channel of [white, green, purple]) throwLever(game, channel)
  fetchRed(game)
  backToStart(game)
  climbLeft(0, game)
  until(0, 2, (actor) => actor.left > 380)
  leap(0, -1, [300, 357, 380, 24], true)
  fetchGem(game)
  until(0, 2, (actor) => actor.top > 190)
  until(0, 0, (actor) => actor.top === 380)
  // The floor to the blue lever is only there while white is off, the way to the red hatch while it is on.
  throwLever(game, white)
  fetchBlue(game)
  throwLever(game, white)
  until(0, 2, (actor) => actor.left > 372)
  until(0, 0, (actor) => actor.top === 466)
  climbToLevers(0, game)
  walkToDoor(0, game)
  walkToDoor(1, game)
  finish()
  assert.equal(state.rank, 'A')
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
const middleRoom = ({ grounded, left, top }) => grounded && top === 278 && left > 293 && left < 650
const rightRoom = ({ grounded, left, top }) => grounded && top === 278 && left > 930

test('the white lever of design 26 opens the way to the right room and closes the one to the blue lever', () => {
  const belowHatches = (left, right) => (actor) => actor.top < 420 && actor.left > left && actor.left < right
  // Up through the hole in the middle from either side of the hole below, and beside the right hatch.
  assert.ok(!reaches(white, [300, 380], belowHatches(280, 540), middleRoom))
  assert.ok(!reaches(white, [520, 380], belowHatches(280, 540), middleRoom))
  assert.ok(!reaches(white, [760, 380], belowHatches(620, 940), middleRoom))
  assert.ok(reaches(white, [760, 380], belowHatches(620, 1000), rightRoom))
  assert.ok(reaches(0, [760, 380], belowHatches(620, 940), middleRoom))
  assert.ok(!reaches(0, [760, 380], belowHatches(620, 1000), rightRoom))
})

test('while white is on in design 26, only the purple hatch leads up on the left', () => {
  const inside = (left, right) => (actor) => actor.top > 410 && actor.left > left && actor.left < right
  const upstairs = ({ grounded, left, top }) => grounded && top === 466 && left < 530
  assert.ok(!reaches(white | green, [600, 571], inside(380, 680), upstairs))
  assert.ok(reaches(green, [600, 571], inside(380, 680), upstairs))
  assert.ok(reaches(white | purple, [200, 665], inside(0, 300), upstairs))
})

const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])

test('nobody stumbles over a closed hatch of design 26, in either direction', () => {
  const level = design(26)
  for (const [from, to, top] of [
    [40, 180, 182],
    [310, 560, 278],
    [820, 1000, 278],
    [280, 560, 380],
    [700, 1080, 466],
    [30, 215, 566],
  ])
    for (const [start, goal] of [
      [from, to],
      [to, from],
    ]) {
      const state = stage(level, 0, { 0: [start, top], 1: restingWater })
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
    'start to hill': [0, [120, 665], 1, 300, [393, 786, 571]],
    'right floor to hill': [0, [1100, 665], -1, 868, [393, 786, 571]],
    'right floor to ledge': [0, [1180, 665], -1, 1134, [935, 1040, 566]],
    'ledge to red lever': [green, [948, 566], 1, 974, [1057, 1200, 466]],
    'through the purple hatch': [purple, [300, 665], -1, 218, [0, 118, 566]],
    'hatch to the left of the long room': [white, [450, 466], -1, 416, [0, 333, 380]],
    'hatch to the right of the long room': [white, [300, 466], 1, 398, [483, 940, 380]],
    'long room to the stub': [0, [60, 380], 1, 128, [232, 260, 278]],
    'stub to the gem': [green, [248, 278], -1, 212, [0, 101, 182]],
    'long room to the middle': [0, [880, 380], -1, 756, [483, 650, 278]],
    'middle to the blue lever': [0, [600, 278], -1, 485, [296, 337, 182]],
    'long room to the right room': [white, [700, 380], 1, 842, [930, 1090, 278]],
    'purple gate from below': [purple, [1100, 466], -1, 996, [483, 940, 380]],
    'levers to doors': [blue, [542, 130], -1, 524, [0, 450, 80]],
    'hill to the green gate': [0, [760, 571], -1, 634, [498, 526, 466]],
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
    const state = stage(level, 0, { 0: [start, 566], 1: restingWater })
    const [fire] = state.players
    for (let time = 0; time < 200 && !(fire.grounded && fire.top === 466); time++)
      press(level, state, 0, time ? 2 : 6)
    assert.equal(fire.top, 466, 'from ' + start)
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
  for (const latches of [green | red, green | red | white]) {
    for (let start = 299; start <= 335; start += 4)
      for (const longer of [0, 10, 20]) {
        const state = stage(level, latches, { 0: [start, 182], 1: restingWater })
        for (let time = 0; time < 200 && !(state.latches & blue); time++) press(level, state, 0, 1)
        assert.ok(state.latches & blue, 'not thrown from ' + start)
        for (let time = 0; time < longer; time++) press(level, state, 0, 1)
        leave(state, () => 2)
      }
    // From the corner behind the lever.
    for (let start = 243; start <= 275; start += 4)
      leave(stage(level, latches | blue, { 0: [start, 182], 1: restingWater }), (time) => (time ? 2 : 6))
  }
})

test('Fire who throws the blue lever of design 26 back can come and throw it again', () => {
  const level = design(26)
  for (const latches of [green | red, green | red | white]) {
    const game = player(level)
    Object.assign(game.state, stage(level, latches | blue, { 0: [250, 182], 1: [824, 130] }))
    const { state, leap, until } = game
    until(0, 2, (actor) => actor.top > 200)
    assert.ok(!(state.latches & blue))
    if (latches & white) {
      // The floor below the lever is open, so Fire falls down to the green gate and climbs up again.
      until(0, 0, (actor) => actor.grounded && actor.top === 466)
      leap(0, -1, [0, 333, 380], true)
      throwLever(game, white)
    } else {
      until(0, 2, (actor) => actor.grounded && actor.top === 278 && actor.left > 500)
      until(0, 2, (actor) => actor.top === 380)
    }
    fetchBlue(game)
    assert.ok(state.latches & blue)
  }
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
      const start = latches ? 714 - 90 * direction : 714 + 90 * -direction
      const state = stage(level, latches, { 0: [91, 665], 1: [start, 130] })
      const [, water] = state.players
      const passed = () => (water.left - 714) * direction > 60
      for (let time = 0; time < 400 && !passed(); time++) {
        const near = (714 - water.left) * direction
        press(level, state, 1, (direction > 0 ? 2 : 1) | (near < 62 && time % 2 ? 4 : 0))
      }
      assert.ok(passed(), 'Water at ' + water.left)
      assert.equal(state.latches, latches)
    }
})

test('either player of design 26 gets back up to the levers after both have come down', () => {
  for (const role of [0, 1])
    for (const others of [0, purple, green, purple | green]) {
      const level = design(26)
      const game = player(level)
      Object.assign(
        game.state,
        stage(level, white | red | others, { [role]: [1010, 80], [1 - role]: [600, 571] }),
      )
      const { until } = game
      until(role, 2, (actor) => actor.top > 200)
      until(role, 1, (actor) => actor.top === 380)
      until(role, 1, (actor) => actor.top === 466)
      climbToLevers(role, game)
      assert.ok(game.state.players[role].top <= 90)
    }
  // From the very bottom purple is the way up.
  const level = design(26)
  const game = player(level)
  Object.assign(game.state, stage(level, white | red | purple, { 0: [1010, 80], 1: [215, 665] }))
  climbLeft(1, game)
  game.until(1, 2, (actor) => actor.left > 400)
  climbToLevers(1, game)
})

test('a hatch of design 26 that moves below someone lets them go on afterwards', () => {
  const level = design(26)
  for (const [index, deck] of level.platforms.entries())
    for (const latches of [0, 1 << deck.channel])
      for (
        let left = deck.left + (latches && deck.travel) + 4;
        left < deck.left + (latches && deck.travel) + deck.width;
        left += 9
      ) {
        const buried = level.floors.some(
          (floor) =>
            left + actorRadius > floor.left &&
            left - actorRadius < floor.left + floor.width &&
            deck.top > floor.top &&
            deck.top - 45 < floor.top + floor.depth,
        )
        if (buried || left < 16 || left > 1184) continue
        const game = player(level)
        Object.assign(game.state, stage(level, latches, { 0: [left, deck.top], 1: restingWater }))
        game.state.latches = latches ^ (1 << deck.channel)
        game.wait(200)
        const [fire] = game.state.players
        assert.equal(game.state.platforms[index].offset, latches ? 0 : deck.travel)
        assert.ok(fire.grounded, 'hangs at ' + fire.left + ',' + fire.top)
        const roams = [1, 2].some((keys) => {
          const copy = structuredClone(game.state)
          const [walker] = copy.players
          for (let time = 0; time < 120; time++) press(level, copy, 0, keys | (time % 40 ? 0 : 4))
          return Math.hypot(walker.left - fire.left, walker.top - fire.top) > 30
        })
        assert.ok(roams, 'caught at ' + fire.left + ',' + fire.top)
      }
})
