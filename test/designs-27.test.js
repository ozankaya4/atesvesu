// The twenty-seventh drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const yellow = 1 << 0
const red = 1 << 3
const blue = 1 << 4
const { travel, top: middle } = design(27).pulleys[0]
const highest = middle - travel
const lowest = middle + travel

// Water drops past the resting red fan to the yellow lever and pushes it over from behind.
function stopYellow({ state, until }) {
  until(1, 2, (actor) => actor.top === 351)
  until(1, 1, (actor) => actor.top === 476)
  until(1, 2, (actor) => actor.left > 390)
  until(1, 1, () => state.latches & yellow)
}
// Without the yellow wind Fire comes down on the right and starts the red fan.
function startRed({ state, leap, until }) {
  until(0, 1, (actor) => actor.left < 990)
  until(0, 2, (actor) => actor.left > 1130)
  until(0, 0, (actor) => actor.top === 436)
  until(0, 1, (actor) => actor.left < 1090)
  leap(0, -1, [932, 994, 445, 24], true)
  leap(0, -1, [932, 994, 466, 46])
  until(0, 2, (actor) => actor.top === 668)
  until(0, 1, () => state.latches & red)
}
function fetchLowGem({ leap, until, go }) {
  go(0, 800)
  leap(0, 1, [833, 880, 560, 25])
  until(0, 2, (actor) => actor.left > 890)
  until(0, 1, (actor) => actor.top === lowest && actor.grounded)
}
// Up from the pit, with the wind to the top left and over to the crate.
function rise({ leap, until, go }) {
  until(1, 1, (actor) => actor.top === 476 && actor.left < 30)
  leap(1, 1, [60, 98, 412, 14])
  until(1, 1, (actor) => actor.left < 84)
  leap(1, 1, [90, 160, 351])
  until(1, 2, (actor) => actor.left > 178)
  until(1, 0, (actor) => actor.top < 172)
  until(1, 1, (actor) => actor.top === 152)
  go(1, 75)
  leap(1, 1, [100, 200, 90, 15])
  // She lands on the slope below Fire's door, or beside it, and slides off when the key is let go.
  until(1, 2, (actor) => actor.grounded && actor.left > 300)
  until(1, 0, (actor) => actor.grounded && actor.top >= 228)
  until(1, 2, (actor) => actor.top === 304)
  until(1, 1, (actor) => actor.left < 392)
  leap(1, 1, [405, 432, 229])
}
const dropCrate = ({ until }) => until(1, 2, (actor) => actor.top >= 270 && actor.grounded)
// Down with the pan past two gems. The blue lever lies on the way to the door.
// Whoever walks off the crate to the right has to come back over the pan, for its side holds them.
function stopBlue({ state, leap, until }, stray = false) {
  until(1, stray ? 2 : 0, () => state.pulleys[0].travel === travel)
  if (stray) {
    until(1, 2, (actor) => actor.top === 670)
    leap(1, -1, [500, 610, 614, 60])
  }
  until(1, 1, (actor) => actor.left < 520)
  leap(1, -1, [400, 480, 670], true)
  until(1, 1, () => state.latches & blue)
}
function leave({ state, leap, until, wait, go, finish }) {
  wait(45)
  go(0, 784)
  until(0, 4, () => state.found & (1 << 6))
  until(0, 0, (actor) => actor.grounded)
  leap(0, 1, [840, 930, 254, 22])
  until(0, 2, (actor) => actor.left > 890)
  leap(0, -1, [790, 836, 165, 17], true)
  until(0, 1, (actor) => actor.left < 700)
  go(1, 101)
  go(0, 483)
  assert.ok(state.players.every((actor) => actor.ready))
  finish()
}

test('design 27 can be finished with every gem', () => {
  const level = design(27)
  assert.deepEqual(validate(level), [])
  const game = player(level)
  stopYellow(game)
  startRed(game)
  fetchLowGem(game)
  rise(game)
  dropCrate(game)
  stopBlue(game)
  leave(game)
})

test('design 27 can still be finished when Water drops the crate before Fire is in the basket', () => {
  const game = player(design(27))
  const { state, wait } = game
  stopYellow(game)
  startRed(game)
  rise(game)
  dropCrate(game)
  wait(240)
  // The baskets wait for him.
  assert.equal(state.pulleys[0].travel, -travel)
  const [crate] = state.crates
  assert.equal(crate.top, highest)
  // He steps in, and up they go. The gem beside the shaft is left behind.
  game.until(0, 1, () => state.pulleys[0].travel > -travel + 30)
  stopBlue(game, true)
  assert.equal(state.players[0].top, highest)
})

const still = { horizontal: 0, velocity: 0, grounded: true }
// Players stand anywhere, with these levers thrown and the baskets at this place of their way.
function stage(level, spots, { latches = 0, pans = -travel, crate } = {}) {
  const state = begin(level)
  state.latches = latches
  for (const [index, pad] of level.pads.entries())
    if (latches & (1 << pad.channel)) state.levers[index] = state.switches[index] = -pad.rest
  for (const [index, fan] of level.fans.entries())
    state.fans[index].power = Number(!(latches & (1 << fan.channel)) === fan.running)
  state.pulleys[0].travel = pans
  if (crate) Object.assign(state.crates[0], { left: crate, top: middle + pans })
  for (const [role, [left, top]] of Object.entries(spots))
    Object.assign(state.players[role], still, { left, top })
  return state
}
const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
function dice(seed) {
  let value = seed
  return () => (value = (value * 1664525 + 1013904223) >>> 0) / 4294967296
}
// Somebody runs and jumps about without a plan. True as soon as the goal is met.
function wanders(level, role, start, goal, seed) {
  const random = dice(seed)
  const state = start()
  for (let round = 0; round < 130; round++) {
    const roll = random()
    const keys = (roll < 0.45 ? 1 : roll < 0.9 ? 2 : 0) | (random() < 0.5 ? 4 : 0)
    for (let left = 3 + Math.floor(random() * 40); left > 0; left--) {
      press(level, state, role, keys)
      if (state.dead >= 0) return false
      if (goal(state.players[role], state)) return true
    }
  }
  return false
}

test('nobody gets past the winds of design 27 without the lever of the other', () => {
  const level = design(27)
  const cases = [
    // The yellow fan keeps Fire up.
    [0, {}, {}, (actor) => actor.top > 400],
    // Without the red fan Water does not get above her start.
    [1, { 1: [180, 351] }, { latches: yellow }, (actor) => actor.grounded && actor.top <= 200],
    // Against the blue fan Fire does not reach the ledge.
    [
      0,
      { 0: [785, highest], 1: [400, 670] },
      { latches: yellow | red, pans: travel, crate: 570 },
      (actor) => actor.grounded && actor.left > 820 && actor.top < 290,
    ],
    // The crate fills its stone, so that Water cannot drop into the hall without it.
    [
      1,
      { 1: [320, 228] },
      { latches: yellow | red },
      (actor, { crates: [crate] }) => actor.left > crate.left && crate.top === 229,
    ],
  ]
  for (const [role, spots, setting, goal] of cases)
    for (let seed = 1; seed <= 12; seed++)
      assert.ok(!wanders(level, role, () => stage(level, spots, setting), goal, seed), goal + ' ' + seed)
})

test('Fire may hop in the basket of design 27 while the blue fan blows, on the way up and at the top', () => {
  const level = design(27)
  // The gem hangs right above him, so he will jump for it before Water has reached her lever.
  for (const left of [755, 785, 815])
    for (const first of [20, 100, 180, 260]) {
      const state = stage(
        level,
        { 0: [left, lowest], 1: [549, highest] },
        { latches: yellow | red, crate: 587 },
      )
      for (let time = 0; time < 2400 && state.dead < 0; time++)
        advance(level, state, [time >= first && (time - first) % 90 < 8 ? 4 : 0, 0])
      const [fire] = state.players
      assert.equal(state.dead, -1, [left, first].join(' '))
      assert.ok(fire.left > 739 && fire.left < 840 && fire.top <= highest, [fire.left, fire.top].join(' '))
    }
})

// The tip is a slope: she slides off it after little more than half a second and has to try again.
test('Water climbs over the stone tip of design 27 from any take-off point and need not hurry', () => {
  const level = design(27)
  for (let left = 13; left <= 42; left += 3)
    for (const pause of [1, 8, 20, 32])
      for (const waiting of [0, 2]) {
        const state = stage(level, { 0: [1150, 436], 1: [left, 476] }, { latches: yellow | red })
        const water = state.players[1]
        const jump = () => {
          for (let time = 0; time < 200 && (time < 9 || !water.grounded); time++) {
            press(level, state, 1, time < 8 ? 6 : 2)
            if (water.top <= 351 && water.left > 98) return true
          }
          return false
        }
        assert.ok(!jump() && water.top < 424, 'not on the tip from ' + left)
        for (let time = 0; time < pause; time++) press(level, state, 1, waiting)
        assert.ok(jump(), [left, pause, waiting].join(' ') + ' ended at ' + water.left + ',' + water.top)
      }
})

test('once the chain of design 27 runs, Fire reaches the top whatever Water does', () => {
  const level = design(27)
  for (let seed = 1; seed <= 24; seed++) {
    const random = dice(seed)
    const state = stage(
      level,
      { 0: [785, lowest], 1: [522 + (seed % 5) * 6, highest] },
      { latches: yellow | red, crate: 587 },
    )
    // Long enough to be below the ledge, then she runs about and may push the crate off.
    for (let time = 0; time < 80; time++) advance(level, state, [0, 0])
    for (let round = 0; round < 40; round++) {
      const keys = (random() < 0.5 ? 1 : 2) | (random() < 0.4 ? 4 : 0)
      for (let left = 5 + Math.floor(random() * 50); left > 0; left--) advance(level, state, [0, keys])
    }
    // Whoever is below the pan stops it. With equal loads it then hangs still until she hops on again.
    const [fire, water] = state.players
    const pan = () => middle + state.pulleys[0].travel
    if (fire.top !== highest) {
      assert.equal(Math.round(pan() + 22), 670 - 45, 'seed ' + seed)
      const wait = (done, keys) => {
        for (let time = 0; time < 400 && !done(); time++) advance(level, state, [0, keys(time)])
        assert.ok(done(), 'seed ' + seed + ' at ' + water.left + ',' + water.top)
      }
      const side = water.left < 555 ? 1 : -1
      const [inward, outward] = side > 0 ? [2, 1] : [1, 2]
      const away = () => (555 - water.left) * side
      wait(
        () => away() > 70 && water.grounded,
        () => outward,
      )
      wait(
        () => state.pulleys[0].loads[0] === 2,
        (time) =>
          (away() > 70 ? inward : 0) |
          (away() < 90 && time % 40 < 30 ? 4 : 0) |
          (water.top < pan() ? inward : 0),
      )
      for (let time = 0; time < 300; time++) advance(level, state, [0, 0])
    }
    assert.equal(fire.top, highest, 'seed ' + seed)
  }
})

test('Fire can step out of the rising basket of design 27 and get in again', () => {
  const level = design(27)
  for (const pans of [-150, -110, -60, -30, 0]) {
    const start = () =>
      stage(
        level,
        { 0: [900, pans < -80 ? 660 : 549], 1: [400, 670] },
        { latches: yellow | red, pans, crate: 570 },
      )
    const aboard = (actor, state) =>
      actor.grounded && actor.left < 820 && Math.abs(actor.top - middle + state.pulleys[0].travel) < 0.1
    assert.ok(
      [1, 2, 3, 4, 5, 6].some((seed) => wanders(level, 0, start, aboard, seed)),
      'baskets at ' + pans,
    )
  }
})

test('the jumps of design 27 work from any take-off point nearby, with the key tapped or held', () => {
  const level = design(27)
  const jumps = [
    // from the basket to the low gem and to the ledge of the blue fan
    [0, 2, [750, 786], lowest, -travel, (actor) => actor.left > 832 && actor.top <= 576],
    [0, 2, [744, 816], highest, travel, (actor) => actor.left > 832 && actor.top <= 277],
    // to the door
    [0, 1, [878, 918], 254, travel, (actor) => actor.left < 840 && actor.top <= 177],
    // over the left tip, over to the crate, and up to it after a fall
    [1, 2, [50, 84], 152, -travel, (actor) => actor.left > 101 && actor.top <= 101],
    [1, 2, [342, 364], 228, -travel, (actor) => actor.top === 229],
    [1, 2, [370, 404], 304, -travel, (actor) => actor.top === 229],
  ]
  for (const [role, way, [from, to], top, pans, done] of jumps)
    for (let left = from; left <= to; left += 3)
      for (const held of [false, true]) {
        const spots = { [role]: [left, top], [1 - role]: role ? [1150, 436] : [180, 351] }
        const state = stage(level, spots, { latches: yellow | red | blue, pans })
        const actor = state.players[role]
        actor.horizontal = way === 2 ? 1 : -1
        let arrived = false
        for (let time = 0; time < 130 && !arrived; time++) {
          press(level, state, role, way | (held || time < 8 ? 4 : 0))
          arrived = time > 5 && actor.grounded && done(actor)
        }
        assert.ok(arrived, [role, left, top, held].join(' ') + ' ended at ' + actor.left + ',' + actor.top)
      }
})

test('Fire keeps his head below the stone on the nose of rock beside his door in design 27', () => {
  const level = design(27)
  const [ceiling] = level.floors.filter(({ top, width }) => top === 0 && width === 1200)
  let reached = 0
  for (let left = 740; left <= 806; left += 6) {
    const state = stage(
      level,
      { 0: [left, 149], 1: [101, 670] },
      { latches: yellow | red | blue, pans: travel },
    )
    const [fire] = state.players
    fire.horizontal = 2.25
    for (let time = 0; time < 400; time++) {
      press(level, state, 0, 2 | (time < 10 ? 4 : 0))
      if (!fire.grounded || fire.top > 77) continue
      reached++
      assert.ok(fire.top - 45 >= ceiling.depth, 'head at ' + (fire.top - 45))
    }
  }
  assert.ok(reached > 0)
})

test('the rising basket of design 27 carries Fire past the low shelf wherever he stands in it', () => {
  const level = design(27)
  const shelf = level.ramps.filter(
    ({ ceiling, left, top }) => !ceiling && left > 840 && left < 880 && top > 500,
  )
  assert.equal(shelf.length, 1)
  for (let left = 752; left <= 840; left += 4) {
    const state = stage(
      level,
      { 0: [left, lowest], 1: [549, highest] },
      { latches: yellow | red, crate: 587 },
    )
    const [fire] = state.players
    for (let time = 0; time < 400; time++) {
      advance(level, state, [0, 0])
      assert.ok(fire.left <= shelf[0].left || fire.top - 45 >= shelf[0].top, 'inside the tip from ' + left)
    }
    assert.equal(fire.top, highest)
  }
})
