import assert from 'node:assert/strict'
import test from 'node:test'
import { advance, begin, predict, speed } from '../public/physics.js'
import { workshops } from '../public/levels.js'
import { levels } from './first-levels.js'
import { startLocal } from '../public/local.js'
import { normalize } from '../admin/model.js'

const [ice, balance, chain] = workshops
const step = (level, state, frames, ...keys) => {
  for (let i = 0; i < frames; i++) advance(level, state, keys.length ? keys : [0, 0])
}
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.001, a + ' vs ' + b)

test('practice leaves all 32 campaign entries and existing scores alone', () => {
  const scores = { 1: { ticks: 220, rank: 'B' } }
  for (const area of workshops) {
    const room = startLocal(area.id, scores, 0)
    step(area, room.game, 200)
    assert.equal(room.game.finishedAt, 0)
    assert.deepEqual(room.scores, { 1: { ticks: 220, rank: 'B' } })
  }
  assert.equal(levels.length, 32)
  assert.equal(startLocal(36, scores, 0), null)
})
test('opposing pushes balance, and both sides can push through the old stop', () => {
  const level = levels[3]
  for (const dir of [-1, 1]) {
    const s = begin(level),
      box = s.crates[0]
    box.left = box.limit
    const [a, b] = s.players
    a.left = box.left - 38
    b.left = box.left + 38
    step(level, s, 40, 2, 1)
    close(box.left, box.limit)
    if (dir > 0) b.left += 150
    else a.left -= 150
    step(level, s, 85, dir > 0 ? 2 : 0, dir < 0 ? 1 : 0)
    assert.ok((box.left - box.limit) * dir > 40)
    assert.ok(!s.active)
    const start = box.left
    step(level, s, 20)
    assert.ok((box.left - start) * dir > 0)
    close(box.horizontal, 0)
  }
})
test('a pushed crate tips off the edge, accelerates, and lands on the floor below', () => {
  const level = { ...balance, seesaws: [] },
    s = begin(level),
    box = s.crates[0]
  step(level, s, 150, 2, 0)
  assert.ok(!box.grounded && box.velocity > 0 && box.angle > 0)
  const initial = box.velocity
  step(level, s, 18)
  assert.ok(box.velocity > initial)
  step(level, s, 130)
  close(box.top, 620)
  close(box.angle, 0)
  assert.ok(box.grounded)
})
test('an upward hit launches a loose crate and gravity brings it back', () => {
  const level = { ...balance, floors: [{ left: 0, width: 1200, top: 620, depth: 60 }], seesaws: [] }
  const s = begin(level),
    box = s.crates[0],
    actor = s.players[0]
  Object.assign(actor, { left: 550, top: 620 })
  Object.assign(box, { left: 550, top: 550, grounded: false })
  step(level, s, 12, 4, 0)
  assert.ok(box.velocity < 0 && box.top < 550 && actor.bump)
  actor.left = 370
  step(level, s, 160)
  close(box.top, 620)
})
test('ice accelerates an idle player downhill, resists climbing and allows jumping both ways', () => {
  const level = { ...ice, crates: [] }
  for (const dir of [1, -1]) {
    const s = begin(level),
      p = s.players[0]
    Object.assign(p, { left: 600 - 245 * dir, top: 515 })
    step(level, s, 18)
    const drift = p.horizontal * dir
    assert.ok(drift > 0 && p.sliding && p.grounded)
    step(level, s, 12)
    assert.ok(p.horizontal * dir > drift && p.top > 515)
    const x = p.left,
      y = p.top
    step(level, s, 1, 4, 0)
    assert.ok(!p.grounded && p.top < y && (p.left - x) * dir > 0)
    const uphill = begin(level),
      q = uphill.players[0]
    Object.assign(q, { left: 600 - 245 * dir, top: 515 })
    step(level, uphill, 50, dir > 0 ? 1 : 2, 0)
    assert.ok(q.horizontal * dir < 0 && Math.abs(q.horizontal) < speed * 0.6 && q.top < 515)
    step(level, uphill, 1, dir > 0 ? 5 : 6, 0)
    assert.ok(q.velocity < 0 && !q.grounded)
  }
})
test('seesaw acceleration depends on lever arm and a crate balances one player', () => {
  const run = (x, y) => {
    const s = begin(balance)
    s.players[0].left = x
    s.crates[0].left = y
    step(balance, s, 22)
    return s
  }
  const equal = run(410, 790)
  close(equal.seesaws[0].angle, 0)
  const heavy = run(410, 660)
  assert.ok(heavy.seesaws[0].angle < 0)
  assert.ok(heavy.players[0].top > 408 && heavy.crates[0].top < 408)
  assert.ok(run(560, 815).seesaws[0].velocity > 0)
})
test('a seesaw can start with one end down and stays there until somebody tips it', () => {
  const [plank] = balance.seesaws
  const start = -plank.limit
  const level = { ...balance, crates: [], seesaws: [{ ...plank, start }] }
  level.spawns = [
    { left: 20, top: 40, face: 1 },
    { left: 60, top: 40, face: 1 },
  ]
  const state = begin(level)
  step(level, state, 60)
  assert.equal(state.seesaws[0].angle, start)
  Object.assign(state.players[0], { left: plank.center + 200, top: 100, velocity: 0, grounded: false })
  step(level, state, 200)
  assert.ok(state.seesaws[0].angle > 0.1)
  const saved = (beam) => normalize({ ...levels[0], seesaws: [beam] }, levels[0]).seesaws
  assert.deepEqual(saved({ ...plank, start }), [{ ...plank, start }])
  // Older drafts stay as they were.
  assert.deepEqual(saved({ ...plank, start: 0 }), [plank])
})
test('a seesaw with a heavy end returns to it, and whoever stands farther out on the other side lifts it', () => {
  const [plank] = balance.seesaws
  const rests = (across, bias) => {
    const level = { ...balance, crates: [], seesaws: [{ ...plank, bias }] }
    const state = begin(level)
    for (const actor of state.players) Object.assign(actor, { left: 20, top: 40 })
    if (across) Object.assign(state.players[0], { left: plank.center + across, top: plank.top })
    for (let time = 0; time < 400; time++) {
      // Hold the player in place, so that only the lever arm counts.
      if (across) state.players[0].left = plank.center + across
      step(level, state, 1)
    }
    return Math.sign(state.seesaws[0].angle)
  }
  assert.deepEqual([rests(0, undefined), rests(0, -120), rests(0, 120)], [0, -1, 1])
  assert.deepEqual([rests(60, -120), rests(200, -120)], [-1, 1])
  const saved = (beam) => normalize({ ...levels[0], seesaws: [beam] }, levels[0]).seesaws
  assert.deepEqual(saved({ ...plank, bias: -120 }), [{ ...plank, bias: -120 }])
  // Older drafts stay as they were.
  assert.deepEqual(saved({ ...plank, bias: 0 }), [plank])
  assert.throws(() => saved({ ...plank, bias: 700 }))
})
test('a rising seesaw does not press a head into the stone above it', () => {
  const [plank] = balance.seesaws
  const spot = plank.center + plank.width / 2 - 20
  const stone = { left: spot - 30, top: plank.top - 160, width: 60, depth: 100 }
  const level = { ...balance, crates: [], floors: [...balance.floors, stone] }
  level.seesaws = [{ ...plank, start: plank.limit, bias: -400 }]
  const state = begin(level)
  const [actor, other] = state.players
  Object.assign(other, { left: 20, top: 40 })
  Object.assign(actor, { left: spot, top: plank.top + (spot - plank.center) * Math.tan(plank.limit) })
  let highest = actor.top
  for (let time = 0; time < 300; time++) {
    step(level, state, 1)
    highest = Math.min(highest, actor.top)
  }
  // The head came up to the stone, then the plank went on without its rider.
  assert.ok(highest >= stone.top + stone.depth + 45 - 0.02 && highest < stone.top + stone.depth + 60, highest)
  assert.equal(state.seesaws[0].angle, -plank.limit)
  assert.ok(actor.grounded && actor.top > plank.top)
})
test('a heavy crate counts as often as its weight says', () => {
  const [plank] = balance.seesaws
  const tip = (weight, impact = 0) => {
    const level = { ...balance, crates: [{ ...balance.crates[0], left: plank.center + 100, weight }] }
    const state = begin(level)
    Object.assign(state.players[0], { left: plank.center - 200, top: plank.top })
    Object.assign(state.crates[0], { top: plank.top, impact })
    step(level, state, 1)
    return state.seesaws[0]
  }
  close(tip(2).torque, 0)
  close(tip(3).torque, 100)
  assert.ok(tip(undefined).torque < 0 && tip(2, 2).velocity > tip(1, 2).velocity)
  const hanging = { ...chain, crates: [{ left: 0, top: 0, weight: 3 }] }
  const state = begin(hanging)
  const [scales] = chain.pulleys
  Object.assign(state.crates[0], { left: scales.centers[0], top: scales.top + state.pulleys[0].travel })
  step(hanging, state, 1)
  assert.equal(state.pulleys[0].loads[0], 3)
  const saved = (weight) =>
    normalize({ ...levels[0], crates: [{ left: 60, top: 60, weight }] }, levels[0]).crates
  assert.deepEqual(saved(3), [{ left: 60, top: 60, weight: 3 }])
  // Older drafts stay as they were.
  assert.deepEqual(
    [...saved(1), ...saved(undefined)],
    [
      { left: 60, top: 60 },
      { left: 60, top: 60 },
    ],
  )
  assert.throws(() => saved(4))
})
test('a head from below throws a heavy crate less far than an ordinary one', () => {
  const rise = (weight) => {
    const level = { ...balance, seesaws: [], crates: [{ left: 0, top: 0, weight }] }
    const state = begin(level)
    const [box] = state.crates
    Object.assign(state.players[0], { left: 600, top: 560, velocity: -3, grounded: false })
    Object.assign(box, { left: 600, top: 512, velocity: 0, grounded: false })
    let top = box.top
    for (let time = 0; time < 60; time++) {
      step(level, state, 1)
      top = Math.min(top, box.top)
    }
    return 512 - top
  }
  assert.ok(rise(undefined) > 3 * rise(3) && rise(3) > 0, rise(undefined) + ' and ' + rise(3))
})
test('pulley counts stacks, keeps velocity under equal loads, reverses and stops at its limit', () => {
  const s = begin(chain),
    drive = s.pulleys[0],
    box = s.crates[0]
  const [a, b] = s.players
  Object.assign(a, { left: 350 })
  Object.assign(box, { left: 850 })
  Object.assign(b, { left: 850, top: 206 })
  step(chain, s, 55)
  assert.deepEqual(drive.loads, [1, 2])
  assert.ok(drive.travel < 166 && drive.velocity < 0)
  close(box.top - b.top, 46)
  close(a.top + box.top, 836)
  step(chain, s, 1, 0, 4)
  const v = drive.velocity,
    x = drive.travel
  step(chain, s, 32)
  assert.deepEqual(drive.loads, [1, 1])
  close(drive.velocity, v)
  close(drive.travel, x + 32 * v)
  box.left = 1140
  box.top = 252
  step(chain, s, 55)
  assert.ok(drive.velocity > 0)
  step(chain, s, 130)
  close(drive.travel, 166)
  close(drive.velocity, 0)
})
test('a chain with a ratchet only lifts the right basket, and only with somebody in it', () => {
  const ratchet = { ...chain, pulleys: [{ ...chain.pulleys[0], ratchet: true }] }
  const [{ centers, top, travel }] = ratchet.pulleys
  const state = begin(ratchet)
  const [drive] = state.pulleys
  const [first, second] = state.players
  const [box] = state.crates
  const still = { velocity: 0, horizontal: 0, grounded: true }
  drive.travel = -travel
  // The crate alone does not pull the empty basket away from whoever has not stepped in yet.
  Object.assign(box, still, { left: centers[0], top: top - travel })
  Object.assign(first, still, { left: 20, top: 40 })
  Object.assign(second, still, { left: 60, top: 40 })
  step(ratchet, state, 120)
  assert.equal(drive.travel, -travel)
  Object.assign(second, still, { left: centers[1], top: top + travel })
  Object.assign(first, still, { left: centers[0], top: box.top - 46 })
  step(ratchet, state, 60)
  assert.deepEqual(drive.loads, [2, 1])
  assert.ok(drive.travel > -travel && drive.velocity > 0)
  // A hop only holds the baskets up for as long as it lasts.
  step(ratchet, state, 2, 0, 4)
  const { travel: held, velocity } = drive
  step(ratchet, state, 40)
  assert.deepEqual([drive.travel, drive.velocity], [held, velocity])
  step(ratchet, state, 120)
  assert.ok(second.grounded && drive.travel > held)
  // Whatever leaves the left basket on the way, the rider reaches the top and stays there.
  Object.assign(first, still, { left: 20, top: 40 })
  Object.assign(box, still, { left: 60, top: 40 })
  step(ratchet, state, 400)
  assert.deepEqual([drive.travel, drive.velocity, drive.loads], [travel, 0, [0, 1]])
  const saved = (scales) => normalize({ ...levels[0], pulleys: [scales] }, levels[0]).pulleys[0]
  assert.equal(saved(ratchet.pulleys[0]).ratchet, true)
  // Older drafts stay as they were.
  for (const value of [undefined, false, 'yes'])
    assert.ok(!('ratchet' in saved({ ...chain.pulleys[0], ratchet: value })))
})
test('shared controls can load both baskets and prediction follows the server', () => {
  const s = begin(chain)
  for (let i = 0; i < 360; i++) {
    const keys = i < 150 ? [2, 1] : [0, 0]
    const copy = structuredClone(s)
    copy.players[1].keys = keys[1]
    advance(chain, s, keys)
    predict(chain, copy, 0, keys[0])
    assert.deepEqual(copy, s)
  }
  assert.deepEqual(s.pulleys[0].loads, [1, 2])
  close(s.players[0].top, 252)
  close(s.players[1].top, 584)
  close(s.crates[0].top, 584)
})

test('both icy crests transfer a climbing player to the flat ledge without falling inside it', () => {
  const level = { ...ice, crates: [] }
  for (const dir of [1, -1]) {
    const s = begin(level)
    const actor = s.players[0]
    Object.assign(actor, { left: 600 - 245 * dir, top: 515 })
    step(level, s, 175, dir > 0 ? 1 : 2, 0)
    assert.ok(actor.grounded && (600 - actor.left) * dir > 370)
    close(actor.top, 420)
  }
})

test('a hard landing transfers an impulse through the pivot and launches the opposite crate', () => {
  const s = begin(balance),
    box = s.crates[0],
    actor = s.players[0]
  box.left = 760
  Object.assign(actor, { left: 355, top: 405, grounded: false, velocity: 6 })
  step(balance, s, 2)
  assert.ok(s.seesaws[0].velocity < -0.009)
  for (let i = 0; i < 60 && box.grounded; i++) step(balance, s, 1)
  const beam = balance.seesaws[0]
  const surface = beam.top + (box.left - beam.center) * Math.tan(s.seesaws[0].angle)
  assert.ok(!box.grounded && box.velocity < 0 && box.top < surface)
  const launch = box.top
  step(balance, s, 8)
  assert.ok(box.top < launch - 5)
})

test('a rising deck beside a ledge cannot carry a crate or player through the wall', () => {
  for (const box of [true, false]) {
    const s = begin(chain),
      drive = s.pulleys[0]
    drive.travel = 40
    drive.velocity = -2
    const rider = box ? s.crates[0] : s.players[0]
    Object.assign(rider, { left: 255, top: 458, horizontal: -2 })
    step(chain, s, 12, 1, 0)
    assert.ok(rider.left >= 254)
    assert.ok(rider.top < 458)
  }
})

test('level 12 bottom crate moves right for Fire, left for Water and right again with space', () => {
  const level = levels[11],
    s = begin(level)
  s.players[0].left = 704
  s.players[1].left = 880
  const box = s.crates[0]
  step(level, s, 86, 2, 0)
  assert.ok(box.left > 827)
  step(level, s, 18, 1, 0)
  step(level, s, 36, 1, 1)
  step(level, s, 62, 0, 1)
  assert.ok(box.left < 790)
  const x = box.left
  step(level, s, 38, 0, 2)
  step(level, s, 86, 2, 0)
  assert.ok(box.left > x + 19)
})
test('a rider eased off a ledge takes the crate in front of it along', () => {
  // The shaft reaches from 600 to 698. Both side walls stand beside the basket on its way down.
  const level = {
    ...chain,
    floors: [
      { left: 500, top: 100, width: 100, depth: 480 },
      { left: 698, top: 300, width: 200, depth: 280 },
      { left: 200, top: 580, width: 700, depth: 40 },
    ],
    pulleys: [{ top: 367, centers: [300, 649], width: 98, travel: 67, start: 67, axle: 60, offset: 0 }],
    crates: [
      { left: 300, top: 434 },
      { left: 640, top: 300 },
    ],
  }
  for (const mirrored of [false, true])
    for (const gap of [38, 40, 45])
      for (const push of [0, 1, 2]) {
        const flip = (left, width = 0) => (mirrored ? 1200 - left - width : left)
        const scene = !mirrored
          ? level
          : {
              ...level,
              floors: level.floors.map((floor) => ({ ...floor, left: flip(floor.left, floor.width) })),
              pulleys: [{ ...level.pulleys[0], centers: [551, 900], start: -67 }],
              crates: level.crates.map((crate) => ({ ...crate, left: flip(crate.left) })),
            }
        const state = begin(scene)
        const rider = state.players[0]
        const crate = state.crates[1]
        Object.assign(state.players[1], { left: flip(850), top: 300 })
        Object.assign(rider, { left: flip(697), top: 300 })
        crate.left = flip(697 - gap)
        const keys = mirrored && push ? 3 - push : push
        for (let time = 0; time < 160; time++) {
          advance(scene, state, [time < 70 ? keys : 0, 0])
          const name = [mirrored, gap, push, time, rider.left, crate.left].join(' ')
          const room = mirrored ? 577 - crate.left : crate.left - 623
          assert.ok(room > -0.01, 'crate in the wall ' + name)
          if (rider.top > crate.top - 45.9) assert.ok(Math.abs(rider.left - crate.left) > 37.9, name)
        }
        assert.equal(crate.top, 434)
      }
})
test('a crate that comes down on someone in a shaft is not eased into the wall', () => {
  // The floor of the shaft lies just below the lowest place of the basket.
  const level = {
    ...chain,
    floors: [
      { left: 500, top: 300, width: 100, depth: 280 },
      { left: 698, top: 300, width: 200, depth: 280 },
      { left: 600, top: 442, width: 98, depth: 138 },
      { left: 200, top: 580, width: 700, depth: 40 },
    ],
    pulleys: [{ top: 367, centers: [300, 649], width: 98, travel: 67, start: 67, axle: 60, offset: 0 }],
    crates: [{ left: 649, top: 300 }],
  }
  for (const [crateAt, ...spots] of [
    [626, 646, 660],
    [640, 645, 686],
    [658, 653, 612],
    [672, 652, 638],
  ])
    for (const keys of [
      [0, 0],
      [1, 1],
      [2, 2],
      [1, 2],
    ]) {
      const state = begin(level)
      const [crate] = state.crates
      state.pulleys[0].travel = -67
      Object.assign(crate, { left: crateAt, top: 434 })
      for (const [role, player] of state.players.entries())
        Object.assign(player, { left: spots[role], top: 442 })
      for (let time = 0; time < 120; time++) {
        advance(level, state, keys)
        assert.ok(crate.left > 622.9 && crate.left < 675.1, [crateAt, keys, time, crate.left].join(' '))
      }
    }
})
// Two crates on top of each other on a floor with a low post at its right end.
function tower(offset = 0) {
  const level = structuredClone(levels[3])
  Object.assign(level, { floors: [{ left: 0, top: 600, width: 1200, depth: 40 }], ramps: [], slopes: [] })
  for (const key of ['lifts', 'platforms', 'seesaws', 'pulleys', 'gates', 'pads', 'pools', 'gems', 'balls'])
    level[key] = []
  level.crates = [
    { left: 400, top: 600 },
    { left: 400 + offset, top: 554 },
  ]
  return level
}
test('a crate on top of a pushed crate rides along with it, and so does whoever stands on both', () => {
  for (const direction of [1, -1])
    for (const offset of [-40, -10, 0, 25, 40]) {
      const level = tower(offset)
      const s = begin(level)
      const [lower, upper] = s.crates
      Object.assign(s.players[0], { left: 400 - direction * 60, top: 600 })
      Object.assign(s.players[1], { left: 400 + offset, top: 508 })
      step(level, s, 150, direction > 0 ? 2 : 1, 0)
      assert.ok((lower.left - 400) * direction > 80, 'pushed to ' + lower.left)
      close(upper.left - lower.left, offset)
      close(upper.top, 554)
      close(s.players[1].left - upper.left, 0)
      close(s.players[1].top, 508)
    }
})
test('the upper crate of a moving pair stops at stone and drops once its support has left', () => {
  const level = tower()
  level.floors.push({ left: 460, top: 500, width: 60, depth: 40 })
  const s = begin(level)
  const [lower, upper] = s.crates
  Object.assign(s.players[0], { left: 340, top: 600 })
  Object.assign(s.players[1], { left: 900, top: 600 })
  for (let tick = 0; tick < 400; tick++) {
    // Once the lower crate is out from under it, the player makes room.
    step(level, s, 1, lower.left < 484 ? 2 : 1, 0)
    assert.ok(upper.left <= 437.01, 'in the stone at ' + upper.left)
    if (lower.left < 480) close(upper.top, 554)
  }
  close(upper.top, 600)
})
// A crate on a hatch above a long floor. Its lever stands on the same floor, far to the right.
function dispenser(extra = {}) {
  const level = tower()
  level.floors.push(
    { left: 340, top: 200, width: 36, depth: 60 },
    { left: 424, top: 200, width: 36, depth: 60 },
  )
  level.platforms = [{ left: 360, top: 260, width: 80, travel: 80, channel: 2, sideways: true }]
  level.pads = [{ left: 1000, top: 600, channel: 2, lever: true, rest: 1 }]
  level.crates = [{ left: 400, top: 260, channel: 2 }]
  return Object.assign(level, extra)
}
test('a crate with a channel is back on its hatch once the lever is put back and the hatch has shut', () => {
  const level = dispenser()
  const s = begin(level)
  const [box] = s.crates
  Object.assign(s.players[0], { left: 340, top: 600 })
  Object.assign(s.players[1], { left: 700, top: 600 })
  s.latches = 1 << 2
  step(level, s, 200, 0, 0)
  assert.equal(box.top, 600)
  step(level, s, 60, 2, 0)
  assert.ok(box.left > 420 && box.top === 600, 'an open hatch leaves the crate where it is')
  const walker = s.players[0].left
  s.latches = 0
  while (s.platforms[0].offset) {
    step(level, s, 1, 0, 0)
    if (s.platforms[0].offset) assert.equal(box.top, 600)
  }
  step(level, s, 2, 0, 0)
  assert.deepEqual([box.left, box.top], [400, 260])
  assert.ok(Math.abs(s.players[0].left - walker) < 12, 'nobody goes along')
  // It lies there as at the start and falls once more, past the player who makes room for it.
  s.players[0].left = 300
  step(level, s, 200, 0, 0)
  assert.equal(box.top, 260)
  s.latches = 1 << 2
  step(level, s, 200, 0, 0)
  assert.equal(box.top, 600)
})
test('only what stands on a crate keeps it from its hatch, and one without a channel never goes back', () => {
  const rest = { left: 700, top: 600 }
  for (const [name, change, returns] of [
    ['someone on it', (s) => Object.assign(s.players[0], { left: 700, top: 554 })],
    ['a crate on it', (s) => Object.assign(s.crates[1], { left: 710, top: 554 })],
    ['no channel', () => {}],
    [
      'on a crate that never goes back',
      (s) => (Object.assign(s.crates[1], rest), Object.assign(s.crates[0], { top: 554 })),
      true,
    ],
    ['nothing on it', () => {}, true],
  ]) {
    const level = dispenser()
    level.crates.push({ left: 1100, top: 600 })
    if (name === 'no channel') delete level.crates[0].channel
    const s = begin(level)
    Object.assign(s.players[0], { left: 100, top: 600 })
    Object.assign(s.players[1], { left: 160, top: 600 })
    Object.assign(s.crates[0], rest)
    change(s)
    const { left, top } = s.crates[0]
    step(level, s, 100, 0, 0)
    assert.deepEqual([s.crates[0].left, s.crates[0].top], returns ? [400, 260] : [left, top], name)
  }
})
test('a pair of crates stays together until the hatches of both have shut', () => {
  const level = dispenser()
  level.platforms.push({ left: 760, top: 260, width: 80, travel: 80, channel: 3, sideways: true })
  level.crates.push({ left: 800, top: 260, channel: 3 })
  for (const first of [2, 3]) {
    const s = begin(level)
    Object.assign(s.players[0], { left: 100, top: 600 })
    Object.assign(s.players[1], { left: 160, top: 600 })
    s.latches = (1 << 2) | (1 << 3)
    step(level, s, 100, 0, 0)
    Object.assign(s.crates[1], { left: 600, top: 600 })
    Object.assign(s.crates[0], { left: 600, top: 554 })
    s.latches ^= 1 << first
    step(level, s, 200, 0, 0)
    assert.deepEqual([s.crates[0].top, s.crates[1].top], [554, 600])
    s.latches = 0
    step(level, s, 100, 0, 0)
    assert.deepEqual([s.crates[0].top, s.crates[1].top], [260, 260])
  }
})
