import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, advance, speed } from '../public/physics.js'
import { along, basketTop, swingBar } from '../public/machines.js'

const scene = (parts = {}) => ({
  id: 1,
  kind: 'duo',
  par: 60,
  floors: [{ left: 0, top: 640, width: 1200, depth: 40 }],
  pools: [],
  gems: [],
  pads: [],
  gates: [],
  lifts: [],
  crates: [],
  spawns: [
    { left: 60, top: 640, face: 1 },
    { left: 120, top: 640, face: 1 },
  ],
  exits: [
    { left: 1100, top: 640 },
    { left: 1160, top: 640 },
  ],
  ...parts,
})
const run = (level, state, ticks, keys = [0, 0], check = () => {}) => {
  for (let tick = 0; tick < ticks; tick++) {
    advance(level, state, keys)
    check(tick)
  }
}
const chain = { center: 600, top: 300, drop: 110, width: 120, start: 0 }
const onBar = (level, state, actor) =>
  Math.abs(actor.top - along(swingBar(level.swings[0], state.swings[0].angle), actor.left)) < 0.01

test('an empty swing settles from its starting angle and only stirs in the draught', () => {
  const level = scene({ swings: [{ ...chain, start: 0.4 }] })
  const state = begin(level)
  let lowest = 0
  run(level, state, 200, [0, 0], () => (lowest = Math.min(lowest, state.swings[0].angle)))
  assert.ok(lowest < -0.2 && lowest > -0.4)
  run(level, state, 2400)
  run(level, state, 400, [0, 0], () => assert.ok(Math.abs(state.swings[0].angle) < 0.07))
})
test('the period follows the length of the chain', () => {
  const period = (drop) => {
    const level = scene({ swings: [{ ...chain, drop, start: 0.4 }] })
    const state = begin(level)
    const crossings = []
    let before = 0.4
    run(level, state, 900, [0, 0], (tick) => {
      const { angle } = state.swings[0]
      if (before > 0 && angle <= 0) crossings.push(tick)
      before = angle
    })
    return crossings[1] - crossings[0]
  }
  assert.ok(Math.abs(period(200) / period(100) - Math.sqrt(41200 / 200 / (11200 / 100))) < 0.05)
})
test('a rider away from the middle tilts the bar and moves with it', () => {
  const level = scene({ swings: [chain] })
  const state = begin(level)
  const rider = Object.assign(state.players[0], { left: 645, top: 410 })
  run(level, state, 1200, [0, 0], () => assert.ok(rider.grounded && onBar(level, state, rider)))
  const { angle } = state.swings[0]
  assert.ok(angle < -0.04 && angle > -0.3)
  const heavy = begin(level)
  Object.assign(heavy.players[0], { left: 645, top: 410 })
  Object.assign(heavy.players[1], { left: 630, top: 410 })
  run(level, heavy, 1200)
  assert.ok(heavy.swings[0].angle < angle - 0.03)
})
test('setting off pushes the bar back and a jump keeps the speed of the swing', () => {
  const level = scene({ swings: [chain] })
  const state = begin(level)
  const runner = Object.assign(state.players[0], { left: 600, top: 410 })
  run(level, state, 14, [2, 0])
  assert.ok(runner.grounded && state.swings[0].velocity < -0.001)
  const flying = begin(scene({ swings: [{ ...chain, start: -0.5 }] }))
  const bar = swingBar(chain, -0.5)
  const jumper = Object.assign(flying.players[0], {
    left: bar.left + bar.width / 2,
    top: bar.top + (bar.grade * bar.width) / 2,
  })
  run(level, flying, 60)
  assert.ok(jumper.grounded)
  run(level, flying, 1, [4, 0])
  assert.ok(!jumper.grounded && jumper.horizontal > 0.6)
})
test('a crate rides a swing and does not slide off by itself', () => {
  const level = scene({ swings: [{ ...chain, start: 0.3 }], crates: [{ left: 0, top: 0 }] })
  const state = begin(level)
  const bar = swingBar(chain, 0.3)
  const [crate] = state.crates
  Object.assign(crate, { left: bar.left + bar.width / 2, top: bar.top + (bar.grade * bar.width) / 2 })
  run(level, state, 600, [0, 0], () => assert.ok(crate.grounded))
  assert.ok(Math.abs(crate.left - 600) < 40)
})

const fan = { left: 400, top: 640, width: 104, reach: 280 }
test('a fan lifts a player to a steady height and lets go outside the jet', () => {
  const level = scene({ fans: [fan] })
  const state = begin(level)
  const flyer = Object.assign(state.players[0], { left: 452 })
  let highest = 640
  let fastest = 0
  run(level, state, 420, [0, 0], () => {
    highest = Math.min(highest, flyer.top)
    fastest = Math.min(fastest, flyer.velocity)
  })
  assert.ok(highest > 640 - 280 * 1.2, String(highest))
  assert.ok(fastest < -1.6 && fastest > -3.2, String(fastest))
  run(level, state, 300, [0, 0], () => assert.ok(Math.abs(flyer.top - 360) < 16, String(flyer.top)))
  run(level, state, 160, [2, 0])
  assert.equal(flyer.top, 640)
  assert.ok(flyer.horizontal > speed - 0.1)
})
test('a faller is braked by the jet, a ledge shelters from it and a crate floats lower', () => {
  const level = scene({ fans: [fan], crates: [{ left: 452, top: 640 }] })
  const state = begin(level)
  const [crate] = state.crates
  run(level, state, 900)
  const height = 640 - crate.top
  assert.ok(height > 120 && height < 260, String(height))
  const covered = scene({
    fans: [fan],
    floors: [scene().floors[0], { left: 380, top: 560, width: 200, depth: 20 }],
  })
  const other = begin(covered)
  const sitter = Object.assign(other.players[0], { left: 452, top: 560 })
  run(covered, other, 120)
  assert.equal(sitter.top, 560)
  const open = scene({ fans: [fan] })
  const third = begin(open)
  const faller = Object.assign(third.players[0], { left: 452, top: 100, grounded: false, velocity: 5 })
  run(open, third, 400)
  assert.ok(Math.abs(faller.top - 360) < 20)
})
test('the right basket can hang at another height and both still move together', () => {
  const pulley = { centers: [300, 800], top: 480, width: 96, travel: 120, start: 120, axle: 40, offset: -170 }
  const level = scene({ pulleys: [pulley], crates: [{ left: 800, top: 190 }] })
  const state = begin(level)
  const [left, right] = state.players
  Object.assign(left, { left: 300, top: 600 })
  Object.assign(right, { left: 800, top: 144 })
  run(level, state, 500)
  assert.equal(state.pulleys[0].travel, -120)
  assert.equal(left.top, basketTop(pulley, 0, -120))
  assert.equal(state.crates[0].top, 430)
})

test('a crate in the jet stops below any stone above it', () => {
  const fans = [{ left: 348, top: 640, width: 104, reach: 280 }]
  const [ground] = scene().floors
  const rampAt = (ceiling) => ({ left: 360, top: 440, width: 120, end: 480, ceiling })
  const deck = { left: 340, top: 450, width: 130, travel: -20, channel: 0 }
  for (const [parts, limit] of [
    [{ floors: [ground, { left: 410, top: 440, width: 200, depth: 24 }] }, 510],
    [{ ramps: [rampAt(true)] }, 507],
    [{ ramps: [rampAt(false)] }, 526],
    [{ platforms: [deck] }, 518],
  ]) {
    const level = scene({ fans, crates: [{ left: 400, top: 640 }], ...parts })
    const state = begin(level)
    let highest = 640
    for (let tick = 0; tick < 700; tick++) {
      advance(level, state, [0, 0])
      highest = Math.min(highest, state.crates[0].top)
    }
    assert.ok(highest >= limit - 0.01 && highest < limit + 12, highest + ' under ' + limit)
  }
})
test('a swing does not lift its rider or crate into a slab', () => {
  const swings = [{ center: 600, top: 300, width: 120, drop: 220, start: -0.5 }]
  const slab = { left: 640, top: 440, width: 300, depth: 32 }
  const bar = swingBar(swings[0], -0.5)
  const middle = bar.left + bar.width / 2
  const surface = along(bar, middle)
  const level = scene({ swings, floors: [...scene().floors, slab] })
  const state = begin(level)
  Object.assign(state.players[0], { left: middle, top: surface })
  const cargo = { ...level, crates: [{ left: middle, top: surface }] }
  const loaded = begin(cargo)
  for (let tick = 0; tick < 600; tick++) {
    advance(level, state, [0, 0])
    advance(cargo, loaded, [0, 0])
    const [player] = state.players
    if (player.left + 12 > 640 && player.top > 472) assert.ok(player.top - 45 >= 471.9)
    const [crate] = loaded.crates
    if (crate.left + 23 > 640 && crate.top > 472) assert.ok(crate.top - 46 >= 471.9)
  }
})
test('landing on a bar at a run does not kick it back', () => {
  const level = scene({ swings: [{ center: 600, top: 200, width: 160, drop: 200, start: 0 }] })
  const state = begin(level)
  Object.assign(state.players[0], {
    left: 590,
    top: 396,
    horizontal: speed,
    velocity: 0,
    grounded: false,
    grace: 0,
  })
  for (let tick = 0; tick < 30 && !state.players[0].grounded; tick++) advance(level, state, [2, 0])
  assert.ok(state.players[0].grounded)
  advance(level, state, [2, 0])
  assert.ok(state.swings[0].velocity > -0.0015, 'bar moved at ' + state.swings[0].velocity)
})
