// The seventeenth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance, actorHeight } from '../public/physics.js'
import { platformDepth } from '../public/machines.js'
import { design, player } from './play.js'

const blue = 1 << 4
const upperFloor = 370
const ground = 660
const [ring, finale] = design(17).seesaws
const [button] = design(17).pads
const [scales] = design(17).pulleys
const redLedge = design(17).exits[0].top
// Both pans go down to just above the ground and up to the same height.
const lowPan = scales.top + scales.travel
const highPan = scales.top - scales.travel
const leftPan = (state) => scales.top + state.pulleys[0].travel
const rightPan = (state) => scales.top - state.pulleys[0].travel
const surface = (state, index, left) => {
  const { center, top } = design(17).seesaws[index]
  return top + (left - center) * Math.tan(state.seesaws[index].angle)
}

// From the floor at the left up the shaft, in zigzag, and onto the roof.
function climbLeft({ go, leap, until, press }, role) {
  until(role, 1, (actor) => actor.left < 170)
  press(role, 5)
  until(role, 1, (actor) => actor.left < 100 && actor.grounded)
  go(role, 82)
  leap(role, -1, [16, 58, 296, 11], true)
  go(role, 24)
  leap(role, 1, [70, 128, 227, 12], true)
  until(role, 2, (actor) => actor.top === 216)
  go(role, 108)
  leap(role, -1, [16, 64, 158, 11], true)
  until(role, 1, (actor) => actor.top === 148)
  go(role, 38)
  leap(role, 1, [70, 160, 87, 12], true)
  until(role, 2, (actor) => actor.top === 58)
}
function descendRight({ go, leap, until }, role) {
  until(role, 2, (actor) => actor.left > 1040)
  leap(role, 1, [1136, 1186, 158, 11], true)
  until(role, 2, (actor) => actor.top === 148)
  go(role, 1162)
  leap(role, -1, [1044, 1130, 227, 12], true)
  until(role, 1, (actor) => actor.top === 216)
  go(role, 1092)
  leap(role, 1, [1142, 1186, 296, 11], true)
  until(role, 2, (actor) => actor.top === 286)
  until(role, 1, (actor) => actor.top === upperFloor && actor.grounded)
}
// The same way back.
function climbRight({ go, leap, until }, role) {
  go(role, 1118)
  leap(role, 1, [1142, 1186, 296, 11], true)
  go(role, 1176)
  leap(role, -1, [1072, 1130, 227, 12], true)
  until(role, 1, (actor) => actor.top === 216)
  go(role, 1092)
  leap(role, 1, [1136, 1184, 158, 11], true)
  until(role, 2, (actor) => actor.top === 148)
  go(role, 1162)
  leap(role, -1, [1040, 1130, 87, 12], true)
  until(role, 1, (actor) => actor.top === 58)
}
function descendLeft({ go, leap, until }, role) {
  until(role, 1, (actor) => actor.left < 160)
  leap(role, -1, [14, 64, 158, 11], true)
  until(role, 1, (actor) => actor.top === 148)
  go(role, 38)
  leap(role, 1, [70, 156, 227, 12], true)
  until(role, 2, (actor) => actor.top === 216)
  go(role, 108)
  leap(role, -1, [14, 58, 296, 11], true)
  until(role, 1, (actor) => actor.top === 286)
  until(role, 2, (actor) => actor.top === upperFloor && actor.grounded)
}
// Over the kerb and through the open hatch.
function dropDown({ until, press }, role) {
  until(role, 1, (actor) => actor.left < 170)
  press(role, 5)
  until(role, 1, (actor) => actor.top === ground)
}
function hop({ until, press }, role) {
  press(role, 4)
  until(role, 0, (actor) => actor.grounded)
}
// From the ground over the bay and the angled ledge down to the left pan.
function boardLeftPan({ go, leap, until }, role) {
  go(role, 200)
  leap(role, -1, [90, 177, 578], true)
  until(role, 1, (actor) => actor.left < 150)
  leap(role, 1, [214, 280, 518], true)
  go(role, 262)
  leap(role, 1, [276, 330, 452], true)
  until(role, 2, (actor) => actor.left > 345)
  until(role, 0, (actor) => actor.grounded)
}
function boardRightPan({ go, leap }, role) {
  leap(role, 1, [452, 544, lowPan], true)
  go(role, 498)
}
// Water weighs the left end down, Fire boards the right end from below and jumps to the ledge.
function finale17({ state, go, until, leap, press }) {
  until(1, 1, (actor) => actor.left < 612)
  until(1, 0, () => state.seesaws[1].angle < -0.2)
  // Over the pan as well.
  if (state.players[0].left < 550) leap(0, 1, [452, 544, lowPan], true)
  until(0, 2, (actor) => actor.left > 950)
  hop({ until, press }, 0)
  hop({ until, press }, 0)
  until(0, 2, (actor) => actor.left > 1010)
  leap(0, 1, [1074, 1184, redLedge], true)
  go(0, 1140)
  // The last gem of Water hangs above the plank.
  until(1, 2, (actor) => actor.left > 950)
  hop({ until, press }, 1)
  until(1, 2, (actor) => actor.left > 1138 || state.finishedAt)
}

test('design 17 can be finished with every gem', () => {
  const level = design(17)
  assert.deepEqual(validate(level), [])
  const game = player(level)
  const { state, tick, go, wait, leap, until, finish } = game
  const [fire, water] = state.players
  const [box] = state.crates
  // Fire goes over the roof and weighs down the left end of the plank from the other side.
  climbLeft(game, 0)
  descendRight(game, 0)
  until(0, 1, (actor) => actor.left < 440)
  until(0, 0, () => state.seesaws[0].angle < -0.25)
  // Water pushes the crate up and over, with Fire walking ahead.
  for (let time = 0; time < 900 && box.left < 700; time++) tick([fire.left < box.left + 90 ? 2 : 0, 2])
  assert.ok(box.left >= 700)
  until(0, 2, (actor) => actor.left > 1108)
  leap(0, 1, [1142, 1186, 296, 11], true)
  until(0, 2, (actor) => actor.top === 286)
  until(1, 2, () => state.active)
  assert.equal(state.active, blue)
  until(0, 1, (actor) => actor.top === upperFloor && actor.grounded)
  // Fire jumps from stone to stone inside the ring.
  until(0, 1, (actor) => actor.left < 745)
  leap(0, 1, [840, 960, 266], true)
  go(0, 945)
  leap(0, 1, [972, 1040, 190], true)
  until(0, 1, (actor) => actor.left < 992)
  leap(0, -1, [754, 900, 162], true)
  go(0, 828)
  leap(0, -1, [522, 678, 194], true)
  go(0, 600)
  leap(0, -1, [300, 446, 162], true)
  go(0, 372)
  until(0, 1, (actor) => actor.top === 266)
  until(0, 2, (actor) => actor.top > 300 && actor.grounded)
  // Water fetches the two gems in the right shaft and comes back, while Fire already drops through the hatch.
  climbRight(game, 1)
  descendRight(game, 1)
  for (let time = 0; time < 900 && water.left > 440; time++)
    tick([fire.left > 160 && fire.left < 170 ? 5 : 1, 1])
  assert.equal(fire.top, ground)
  // From the lowered end of the plank Water gets into the ring for the gem at its left.
  until(1, 0, () => state.seesaws[0].angle < -0.25)
  leap(1, -1, [158, 364, 266])
  go(1, 254)
  until(1, 2, (actor) => actor.top > 300 && actor.grounded)
  boardRightPan(game, 0)
  dropDown(game, 1)
  // Equal loads hold still, until Fire jumps: the pans change places and lift Fire to the gem.
  boardLeftPan(game, 1)
  wait(40)
  assert.equal(state.pulleys[0].travel, -scales.travel)
  hop(game, 0)
  until(0, 0, () => state.pulleys[0].travel === scales.travel)
  assert.equal(fire.top, highPan)
  assert.equal(water.top, lowPan)
  // Water runs on below the right pan, which brings Fire down again.
  until(1, 2, (actor) => actor.left > 660)
  until(0, 0, () => state.pulleys[0].travel === -scales.travel)
  hop(game, 1)
  hop(game, 1)
  finale17(game)
  assert.equal(fire.top, redLedge)
  assert.equal(water.top, ground)
  finish()
  assert.equal(state.rank, 'A')
})

test('design 17 can still be finished when Fire goes down first and Water has to bring the crate alone', () => {
  const level = design(17)
  level.gems = []
  const game = player(level)
  const { state, go, leap, until, finish } = game
  const [fire] = state.players
  const [box] = state.crates
  climbLeft(game, 1)
  descendRight(game, 1)
  until(1, 2, () => state.active)
  dropDown(game, 0)
  assert.equal(fire.top, ground)
  // Water turns the plank, leaves it over the stones inside the ring and goes round to the crate.
  until(1, 1, (actor) => actor.left < 440)
  assert.ok(!state.active)
  until(1, 0, () => state.seesaws[0].angle < -0.25)
  leap(1, -1, [158, 364, 266])
  go(1, 254)
  leap(1, -1, [146, 232, 190], true)
  until(1, 2, (actor) => actor.left > 208)
  leap(1, 1, [300, 446, 162], true)
  until(1, 2, (actor) => actor.left > 420)
  leap(1, 1, [522, 678, 194], true)
  until(1, 2, (actor) => actor.left > 650)
  leap(1, 1, [754, 900, 162], true)
  until(1, 2, (actor) => actor.top === 266)
  until(1, 1, (actor) => actor.left < 838)
  until(1, 0, (actor) => actor.grounded)
  assert.ok(state.seesaws[0].angle < -0.25)
  climbRight(game, 1)
  descendLeft(game, 1)
  until(1, 2, () => state.active)
  assert.ok(Math.abs(box.left - button.left) <= 18)
  until(1, 1, (actor) => actor.left < 180)
  dropDown(game, 1)
  // Nobody gets past the pan in her way but over it.
  leap(1, 1, [452, 544, lowPan], true)
  until(1, 2, (actor) => actor.left > 650)
  hop(game, 1)
  finale17(game)
  finish()
})

// Tests from here on set the scene themselves instead of playing up to it.
const still = { velocity: 0, horizontal: 0, grounded: true }
function stage({ players = [], crate, angles = [], travel, gems = false }) {
  const level = design(17)
  if (!gems) level.gems = []
  const state = begin(level)
  const away = [
    { left: 20, top: ground },
    { left: 560, top: 58 },
  ]
  for (const [role, actor] of state.players.entries())
    Object.assign(actor, still, players[role] || away[role])
  if (crate) Object.assign(state.crates[0], crate)
  for (const [index, angle] of angles.entries()) if (angle !== undefined) state.seesaws[index].angle = angle
  if (travel !== undefined) state.pulleys[0].travel = travel
  return { level, state }
}
function run({ level, state }, ticks, keys) {
  for (let time = 0; time < ticks; time++)
    advance(level, state, typeof keys === 'function' ? keys(time) : keys || [0, 0])
}

test('a crate below the raised plank of design 17 slides out again by itself, whoever climbs onto the plank', () => {
  for (const side of [-1, 1])
    for (const boards of [false, true])
      for (let pushing = 40; pushing <= 400; pushing += 30) {
        const start = ring.center + side * 270
        const scene = stage({
          players: [undefined, { left: start + side * 40, top: upperFloor }],
          crate: { left: start, top: upperFloor },
          angles: [-side * ring.limit],
        })
        const { state } = scene
        const [box] = state.crates
        const toward = side < 0 ? 2 : 1
        run(scene, pushing, [0, toward])
        // Never deeper than the plank leaves room for it.
        assert.ok(surface(state, 0, box.left - side * 23) + 22 <= box.top - 46 + 0.05)
        run(scene, 5, [0, boards ? 4 : 0])
        run(scene, 900, (time) => [0, !boards && time < 200 ? 3 - toward : 0])
        const out = (box.left - ring.center) * side - ring.width / 2
        // Clear of the end of the plank, unless somebody still stands in the way.
        const behind = Math.abs(state.players[1].left - box.left) < 38.1
        assert.ok(out > 23 || behind, [side, boards, pushing, box.left].join(' '))
      }
})

test('one player alone pushes the crate of design 17 over the plank from every speed and start', () => {
  for (const role of [0, 1])
    for (let start = 200; start <= 340; start += 10)
      for (const pause of [0, 30, 60]) {
        const players = []
        players[role] = { left: start - 40, top: upperFloor }
        const scene = stage({ players, crate: { left: start, top: upperFloor }, angles: [-ring.limit] })
        const { state } = scene
        // Letting go on the way up only costs time.
        run(scene, 2400, (time) => {
          const keys = time % 150 < 150 - pause ? 2 : 0
          return role ? [0, keys] : [keys, 0]
        })
        assert.equal(state.active, blue, start + ' ' + pause + ' ' + state.crates[0].left)
        assert.ok(Math.abs(state.crates[0].left - button.left) <= 18)
      }
})

test('the crate of design 17 never gets onto the hatch and can be pushed off its kerb', () => {
  const scene = stage({ players: [undefined, { left: 366, top: upperFloor }] })
  const { state } = scene
  const [box] = state.crates
  run(scene, 600, [0, 1])
  assert.ok(box.left > 178 && box.left < 180)
  // Whoever is caught between the two is not pushed into the stone either.
  Object.assign(box, { left: 230, horizontal: 0 })
  Object.assign(state.players[0], still, { left: 268, top: upperFloor })
  Object.assign(state.players[1], still, { left: 190, top: upperFloor })
  run(scene, 200, [1, 1])
  assert.ok(state.players[1].left > 167.9 && box.left > 190)
  Object.assign(box, { left: 179, horizontal: 0 })
  Object.assign(state.players[0], still, { left: 560, top: 58 })
  Object.assign(state.players[1], still, { left: 80, top: upperFloor })
  run(scene, 200, [0, 2])
  assert.ok(box.left > 250)
})

test('a crate anywhere against the right wall of design 17 keeps the hatch open', () => {
  for (let left = 1144; left <= 1177; left += 3) {
    const scene = stage({ crate: { left, top: upperFloor } })
    run(scene, 200)
    assert.equal(scene.state.active, blue, String(left))
    assert.equal(scene.state.platforms[0].offset, scene.level.platforms[0].travel)
  }
})

test('both players get round the ring of design 17 in both directions', () => {
  for (const role of [0, 1]) {
    const level = design(17)
    level.crates = []
    const game = player(level)
    climbLeft(game, role)
    descendRight(game, role)
    climbRight(game, role)
    descendLeft(game, role)
  }
})

test('the gem beside the chain of design 17 needs the scales', () => {
  const [gem] = design(17).gems.filter(({ left }) => left === scales.centers[1])
  for (let left = 440; left <= 560; left += 5)
    for (const top of [ground, lowPan])
      for (let delay = 0; delay < 60; delay += 10)
        for (const direction of [0, 1, 2]) {
          if (top === lowPan && Math.abs(left - scales.centers[1]) > scales.width / 2) continue
          const scene = stage({ players: [{ left, top }], gems: true })
          run(scene, 170, (time) => [(time ? 0 : 4) | (time < delay ? 0 : direction), 0])
          const [fire] = scene.state.players
          assert.equal(gem.role, 0)
          assert.ok(!scene.state.found, 'taken from ' + left + ',' + top)
          assert.ok(fire.top > gem.top)
        }
})

// Every height the pans can hang at, both ends included.
const heights = Array.from({ length: 11 }, (_, step) => scales.travel * (step / 5 - 1))
const keysOf = (role, keys) => (role ? [0, keys] : [keys, 0])
// Stands both players somewhere in a level without crate, with the pans at a height.
function descent(travel, spots) {
  const level = design(17)
  level.gems = []
  const game = player(level)
  for (const [role, spot] of spots.entries()) Object.assign(game.state.players[role], still, spot)
  game.state.pulleys[0].travel = travel
  return game
}
// A pan never comes down into a head, wherever the feet stand.
function assertRoom({ players, pulleys }, where) {
  for (const actor of players)
    for (const [side, pan] of [leftPan({ pulleys }), rightPan({ pulleys })].entries()) {
      const below = Math.abs(actor.left - scales.centers[side]) < scales.width / 2 && actor.top === ground
      if (below && pan < ground - actorHeight)
        assert.ok(pan + platformDepth <= ground - actorHeight + 0.02, 'squeezed ' + where)
    }
}

test('whoever sinks on the left pan of design 17 reaches the ground and gets off to both sides', () => {
  for (const role of [0, 1])
    for (const travel of heights)
      for (const [steer, arrived] of [
        [1, (actor) => actor.left < 300],
        [2, (actor) => actor.left > 590],
      ])
        for (const left of [330, 368, 406]) {
          const spots = [{ left: 20, top: ground }]
          spots[role] = { left, top: scales.top + travel }
          spots[1 - role] = { left: 20, top: ground }
          const game = descent(travel, spots)
          const { state, wait, until } = game
          wait(200)
          assert.equal(state.players[role].top, lowPan)
          assert.ok(ground - lowPan < 16)
          until(role, steer, (actor) => actor.top === ground && arrived(actor))
        }
})

test('nobody is locked in on the left of the scales of design 17, wherever the pans hang', () => {
  for (const travel of heights)
    for (const first of [0, 1]) {
      const game = descent(travel, [
        { left: 210, top: ground },
        { left: 130, top: ground },
      ])
      const { state, press, until } = game
      for (const role of [first, 1 - first]) {
        const pan = rightPan(state)
        // Too low to pass below, too high for a hop beneath the stone beside it: the other pan sets it going.
        if (pan > ground - actorHeight - platformDepth && pan < ground - 31) boardLeftPan(game, role)
        // Otherwise it is enough to hold the key and hop now and then.
        const actor = state.players[role]
        for (let time = 0; time < 900 && actor.left < 590; time++) {
          press(role, time % 40 < 5 ? 6 : 2)
          assertRoom(state, travel + ' ' + role)
        }
        assert.ok(actor.left >= 590, [travel, first, role, actor.left, actor.top].join(' '))
        until(role, 0, () => actor.grounded)
      }
      // Fire keeps clear of the end of the plank until Water has it down.
      until(0, 1, (actor) => actor.left < 578)
      until(1, 2, (actor) => actor.left > 650)
      hop(game, 1)
      hop(game, 1)
      finale17(game)
      game.finish()
    }
})

test('a pan of design 17 rests on the head of whoever stands below and lets them out to both sides', () => {
  for (const [side, center] of scales.centers.entries())
    for (const role of [0, 1])
      for (let shift = -56; shift <= 56; shift += 8)
        for (const steer of [1, 2]) {
          // The partner rides down on the pan from the top.
          const spots = []
          spots[role] = { left: center + shift, top: ground }
          spots[1 - role] = { left: center, top: highPan }
          const { state, tick } = descent(side ? scales.travel : -scales.travel, spots)
          const where = [side, role, shift, steer].join(' ')
          const actor = state.players[role]
          for (let time = 0; time < 200; time++) {
            tick([0, 0])
            assertRoom(state, where)
          }
          assert.equal(actor.left, center + shift)
          assert.equal(actor.top, ground)
          if (Math.abs(shift) < scales.width / 2)
            assert.equal(state.players[1 - role].top, ground - actorHeight - platformDepth)
          for (let time = 0; time < 100; time++) tick(keysOf(role, steer))
          const out = (actor.left - center) * (steer === 2 ? 1 : -1)
          assert.ok(out > scales.width / 2, where + ' ' + actor.left)
          for (let time = 0; time < 100; time++) tick([0, 0])
          assert.equal(state.players[1 - role].top, lowPan)
        }
})

test('the right pan of design 17 brings its rider down again and leads nobody over the walls', () => {
  const walls = design(17).floors.filter(({ left, top }) => (left === 418 || left === 550) && top < 440)
  assert.equal(walls.length, 2)
  const crest = Math.min(...walls.map(({ top }) => top))
  for (const role of [0, 1])
    for (const steer of [1, 2]) {
      const spots = []
      spots[role] = { left: scales.centers[1], top: highPan }
      spots[1 - role] = { left: scales.centers[0], top: lowPan }
      const { state, tick, until } = descent(scales.travel, spots)
      const rider = state.players[role]
      // Jumps from everywhere on the pan, in every direction, end between the two walls.
      for (let time = 0; time < 2400; time++) {
        const direction = [1, 2, 0, 2, 1][Math.floor(time / 170) % 5]
        tick(keysOf(role, direction | (time % 113 < 5 ? 4 : 0)))
        assert.ok(rider.top > crest && rider.left > 446 && rider.left < 550)
      }
      // It stays up only for as long as the partner stays on the other pan.
      until(role, 0, () => state.pulleys[0].travel === scales.travel && rider.grounded)
      assert.equal(rider.top, highPan)
      until(1 - role, steer, (actor) => actor.left < 300 || actor.left > 590)
      until(role, 0, () => state.pulleys[0].travel === -scales.travel)
      assert.equal(rider.top, lowPan)
      until(role, steer, (actor) => actor.top === ground && (actor.left < 300 || actor.left > 590))
    }
  // Nor does the left pan or the ledge beside it.
  for (const role of [0, 1])
    for (const travel of heights)
      for (let left = 330; left <= 406; left += 19)
        for (let delay = 0; delay < 40; delay += 8) {
          const players = []
          players[role] = { left, top: scales.top + travel }
          const scene = stage({ players, travel })
          for (let time = 0; time < 170; time++) {
            run(scene, 1, keysOf(role, (time < 5 ? 4 : 0) | (time < delay ? 0 : 2)))
            assert.ok(scene.state.players[role].top > crest)
          }
        }
})

test('Fire takes the gem beside the chain of design 17 whenever Fire is on the right pan before it rises', () => {
  for (const spot of [456, 477, 498, 519, 540])
    for (const [boards, landing] of [
      [330, 452],
      [368, highPan],
    ]) {
      const scene = stage({
        players: [
          { left: spot, top: lowPan },
          { left: boards, top: landing },
        ],
        travel: -scales.travel,
        gems: true,
      })
      const { state } = scene
      const [fire, water] = state.players
      const gem = 1 << scene.level.gems.findIndex(({ left }) => left === scales.centers[1])
      run(scene, 150, (time) => [0, boards === 330 && time < 20 ? 2 : 0])
      assert.equal(water.top, highPan)
      run(scene, 5, [4, 0])
      run(scene, 300)
      assert.equal(fire.top, highPan)
      assert.equal(water.top, lowPan)
      run(scene, 60, () => [Math.abs(fire.left - 498) < 3 ? 0 : fire.left < 498 ? 2 : 1, 0])
      assert.ok(state.found & gem, String(spot))
    }
  // Once the empty right pan hangs at the top, no jump from the ground reaches it any more.
  for (let left = 452; left <= 544; left += 4)
    for (const steer of [0, 1, 2]) {
      const scene = stage({ players: [{ left, top: ground }], travel: scales.travel, gems: true })
      run(scene, 170, (time) => [(time < 5 ? 4 : 0) | (time > 30 ? steer : 0), 0])
      assert.equal(scene.state.found, 0)
      assert.equal(scene.state.pulleys[0].travel, scales.travel)
    }
})

test('Fire reaches the own door of design 17 comfortably while Water stands at the far end', () => {
  for (const post of [600, 610, 620, 630])
    for (let entry = 920; entry <= 1000; entry += 20)
      for (let takeOff = 1005; takeOff <= 1053; takeOff += 8) {
        const scene = stage({ angles: [undefined, -finale.limit] })
        const { state } = scene
        const [fire, water] = state.players
        Object.assign(fire, { left: entry, top: ground })
        Object.assign(water, { left: post, top: surface(state, 1, post) })
        run(scene, 5, [4, 0])
        run(scene, 115)
        assert.ok(fire.grounded && fire.top < 640)
        let jumped = 0
        for (let time = 0; time < 400 && fire.top !== redLedge; time++) {
          if (!jumped && fire.left >= takeOff) jumped = 1
          run(scene, 1, [2 | (jumped && jumped++ < 7 ? 4 : 0), 0])
        }
        assert.ok(fire.grounded && fire.top === redLedge, [post, entry, takeOff].join(' '))
      }
})

test('Fire alone does not reach the own door of design 17 with a run over the plank and one jump', () => {
  for (const start of [606, 640, 700, 760, 820])
    for (let takeOff = 840; takeOff <= 1064; takeOff += 4) {
      const scene = stage({ angles: [undefined, -finale.limit] })
      const { state } = scene
      const [fire] = state.players
      Object.assign(fire, { left: start, top: surface(state, 1, start) })
      let jumped = 0
      for (let time = 0; time < 360; time++) {
        if (!jumped && fire.left >= takeOff) jumped = 1
        run(scene, 1, [2 | (jumped && jumped++ < 7 ? 4 : 0), 0])
        assert.ok(!fire.grounded || fire.top > redLedge + 0.5, start + ' ' + takeOff)
      }
    }
})

test('the jumps of design 17 leave room for the thumb', () => {
  // Feet, take-off spots in front of an edge, direction, the ledge to land on and the least run-up.
  for (const [top, from, to, direction, landing, slowest = 0] of [
    [upperFloor, 78, 100, -1, [14, 58, 286, 305]],
    [286, 18, 40, 1, [70, 130, 216, 239]],
    [216, 92, 114, -1, [14, 64, 148, 169]],
    [148, 18, 40, 1, [70, 160, 76, 99]],
    [266, 246, 264, -1, [146, 232, 190, 191]],
    [190, 208, 230, 1, [300, 446, 162, 163], 1.8],
    [162, 422, 444, 1, [522, 678, 194, 195], 1.8],
    [194, 654, 676, 1, [754, 900, 162, 163], 1.8],
    [ground, 184, 206, -1, [90, 176, 578, 579]],
    [578, 154, 176, 1, [214, 290, 518, 519]],
    [518, 252, 274, 1, [276, 330, 452, 453]],
  ])
    for (let left = from; left <= to; left += 2)
      for (const pace of [slowest, 1.8]) {
        const lands = [0, 8, 16].some((delay) =>
          [30, 45, 60, 80, 110].some((hold) => {
            const scene = stage({ players: [{ left, top, horizontal: pace * direction }] })
            const [fire] = scene.state.players
            const steer = direction > 0 ? 2 : 1
            for (let time = 0; time < 170; time++) {
              run(scene, 1, [(time >= delay && time < delay + hold ? steer : 0) | (time < 6 ? 4 : 0), 0])
              if (time > 15 && fire.grounded) break
            }
            const [first, last, upper, lower] = landing
            return (
              fire.grounded &&
              fire.left >= first &&
              fire.left <= last &&
              fire.top >= upper - 0.5 &&
              fire.top <= lower
            )
          }),
        )
        assert.ok(lands, 'no way from ' + left + ',' + top + ' at ' + pace)
      }
})
