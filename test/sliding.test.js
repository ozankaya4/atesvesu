// Platforms that slide sideways.
import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, advance, actorHeight, actorRadius, speed } from '../public/physics.js'
import { deckAt, platformDepth } from '../public/machines.js'

const ground = { left: 0, top: 640, width: 1200, depth: 40 }
const scene = (parts = {}) => ({
  id: 1,
  kind: 'duo',
  par: 60,
  floors: [ground],
  pools: [],
  gems: [],
  pads: [{ left: 120, top: 640, channel: 1, lever: false, rest: 0 }],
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
const deck = { left: 400, top: 540, width: 130, travel: 200, channel: 1, sideways: true }
const post = { left: 560, top: 400, width: 36, depth: 240 }
const run = (level, state, ticks, keys = [0, 0], check = () => {}) => {
  for (let tick = 0; tick < ticks; tick++) {
    advance(level, state, keys)
    check(tick)
  }
}
const start = (level, rider = {}) => {
  const state = begin(level)
  Object.assign(state.players[0], rider)
  return state
}

test('a sliding platform carries its rider across smoothly and comes back', () => {
  for (const travel of [200, -200]) {
    const level = scene({ platforms: [{ ...deck, travel }] })
    // The edge of the foot is enough to ride along.
    for (const left of [391, 460, 539]) {
      const state = start(level, { left, top: 540 })
      const [rider, partner] = state.players
      const [drive] = state.platforms
      let before = 0
      let pace = 0
      const track = () => {
        const step = drive.offset - before
        assert.ok(Math.abs(step) < 1.71 && Math.abs(step - pace) < 0.6, 'jerk ' + pace + ' ' + step)
        before = drive.offset
        pace = step
        assert.ok(rider.grounded && rider.top === 540)
        assert.ok(Math.abs(rider.left - left - drive.offset) < 0.001)
        assert.ok(rider.distance < 0.001)
      }
      run(level, state, 240, [0, 0], track)
      assert.equal(drive.offset, travel)
      partner.left = 250
      run(level, state, 240, [0, 0], track)
      assert.equal(drive.offset, 0)
    }
  }
})
test('walking adds to the speed of the platform and a jump keeps it', () => {
  const level = scene({ platforms: [{ ...deck, width: 400, travel: 300 }] })
  const state = start(level, { left: 420, top: 540 })
  const [rider] = state.players
  run(level, state, 90)
  const { left } = rider
  const from = state.platforms[0].offset
  run(level, state, 50, [2, 0])
  assert.ok(rider.left - left > state.platforms[0].offset - from + 60)
  assert.equal(rider.horizontal, speed)
  const other = start(level, { left: 500, top: 540 })
  const [jumper] = other.players
  run(level, other, 90)
  advance(level, other, [4, 0])
  assert.ok(!jumper.grounded)
  assert.ok(jumper.horizontal > 1.4 && jumper.horizontal < 1.71)
})
test('a platform slides through a post while riders and crates stop at the stone', () => {
  const level = scene({ floors: [ground, post], platforms: [deck], crates: [{ left: 430, top: 540 }] })
  const state = start(level, { left: 480, top: 540 })
  const [rider] = state.players
  const [crate] = state.crates
  const check = () => {
    assert.ok(rider.left <= post.left - actorRadius + 0.01)
    assert.ok(crate.left <= post.left - 23 + 0.01)
  }
  run(level, state, 80, [0, 0], check)
  assert.ok(rider.top === 540 && rider.left === post.left - actorRadius)
  run(level, state, 200, [0, 0], check)
  assert.equal(state.platforms[0].offset, 200)
  // The deck has left them behind, so they came down in front of the post.
  assert.equal(rider.top, crate.left < rider.left - 30 ? 640 : 594)
  assert.equal(crate.top, 640)
})
test('part of the platform left on this side of the post still holds the rider', () => {
  const level = scene({ floors: [ground, post], platforms: [{ ...deck, travel: 141 }] })
  const state = start(level, { left: 480, top: 540 })
  run(level, state, 300, [0, 0], () => assert.equal(state.players[0].top, 540))
  assert.equal(state.platforms[0].offset, 141)
  assert.equal(state.players[0].left, post.left - actorRadius)
})
test('the platform waits for anyone in front of it and never shoves them', () => {
  for (const top of [640, 580])
    for (const crates of [[], [{ left: 600, top }]]) {
      const step = { left: 560, top, width: 100, depth: 660 - top }
      const level = scene({ floors: [ground, step], platforms: [{ ...deck, top: top - 40 }], crates })
      const state = start(level, crates.length ? {} : { left: 600, top })
      const [player] = state.players
      const body = crates.length ? state.crates[0] : player
      run(level, state, 200, [0, 0], () => assert.equal(body.left, 600))
      const reach = crates.length ? 23 : actorRadius
      const { left } = deckAt(level.platforms[0], state.platforms[0].offset)
      assert.ok(left + deck.width <= 600 - reach + 0.01 && left + deck.width > 600 - reach - 2)
      body.left = 900
      run(level, state, 200)
      assert.equal(state.platforms[0].offset, 200)
    }
})
test('a sliding platform does not drag anyone standing on stone at its own height', () => {
  const ledge = { left: 500, top: 540, width: 300, depth: 22 }
  const level = scene({ floors: [ground, ledge], platforms: [deck], crates: [{ left: 700, top: 540 }] })
  const state = start(level, { left: 520, top: 540 })
  run(level, state, 240)
  assert.equal(state.platforms[0].offset, 200)
  assert.equal(state.players[0].left, 520)
  assert.equal(state.crates[0].left, 700)
})
test('nobody ends up inside a sliding platform or the stone it passes through', () => {
  let seed = 7
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
  const level = scene({
    floors: [ground, post, { left: 640, top: 590, width: 120, depth: 50 }],
    pads: [0, 1].map((channel) => ({
      left: 440 + 280 * channel,
      top: channel ? 590 : 640,
      channel,
      lever: false,
    })),
    platforms: [
      { ...deck, top: 540, channel: 0, travel: 150 },
      { ...deck, left: 620, top: 480, channel: 1, travel: -190 },
      { ...deck, left: 300, top: 540, width: 90, channel: 1, travel: -80, sideways: false },
    ],
    crates: [
      { left: 680, top: 590 },
      { left: 500, top: 540 },
    ],
  })
  for (let round = 0; round < 60; round++) {
    const state = start(level, { left: 410 + random() * 130, top: random() < 0.5 ? 540 : 640 })
    Object.assign(state.players[1], { left: 660 + random() * 80, top: random() < 0.5 ? 480 : 590 })
    if (state.players[0].top === 640) state.crates[1].left = 480
    const keys = [0, 0]
    for (let tick = 0; tick < 700; tick++) {
      for (const role of [0, 1]) if (random() < 0.05) keys[role] = Math.floor(random() * 8)
      advance(level, state, keys)
      const decks = level.platforms.map((shaft, index) => ({
        ...deckAt(shaft, state.platforms[index].offset),
        width: shaft.width,
        depth: platformDepth,
      }))
      for (const { left, top } of state.players)
        for (const block of [...level.floors, ...decks]) {
          const inside =
            left + actorRadius > block.left + 0.02 &&
            left - actorRadius < block.left + block.width - 0.02 &&
            top > block.top + 0.02 &&
            top - actorHeight < block.top + block.depth - 0.02
          assert.ok(!inside, `${round} ${tick} ${left} ${top} ${JSON.stringify(block)}`)
        }
    }
  }
})
test('a crate on a sliding platform stops at a rider who leans against a wall', () => {
  const level = scene({
    floors: [ground, { left: 600, top: 300, width: 40, depth: 340 }],
    platforms: [{ left: 380, top: 500, width: 180, travel: 240, channel: 1, sideways: true }],
    crates: [{ left: 420, top: 500 }],
  })
  const state = start(level, { left: 500, top: 500 })
  run(level, state, 260, [2, 0], () =>
    assert.ok(state.players[0].left - state.crates[0].left >= 34.9, String(state.crates[0].left)),
  )
  assert.equal(state.players[0].left, 588)
})
test('a slope that leads up under a closed platform ends for the head at its underside', () => {
  for (const mirrored of [false, true]) {
    const place = (left, width) => (mirrored ? 1200 - left - width : left)
    const level = scene({
      floors: [ground, { left: place(100, 200), top: 540, width: 200, depth: 100 }],
      ramps: [{ left: place(300, 200), top: mirrored ? 640 : 540, width: 200, end: mirrored ? 540 : 640 }],
      platforms: [{ ...deck, left: place(290, 130), top: 500, travel: mirrored ? -200 : 200 }],
      pads: [{ left: 1000, top: 640, channel: 1, lever: true, rest: -1 }],
    })
    const uphill = mirrored ? 2 : 1
    const underside = 500 + platformDepth
    const [hatch] = level.platforms
    const beneath = ({ left }) =>
      left + actorRadius > hatch.left + 0.01 && left - actorRadius < hatch.left + hatch.width - 0.01
    for (let press = 0; press < 150; press += 3) {
      const state = start(level, { left: place(480, 0), top: 630, grounded: true })
      const [walker] = state.players
      run(level, state, press, [uphill, 0])
      for (const keys of [uphill, 3 - uphill])
        run(level, state, 60, [keys | 4, 0], () =>
          assert.ok(
            !beneath(walker) || walker.top - actorHeight >= underside - 0.01,
            press + ' ' + walker.left + ' ' + walker.top,
          ),
        )
    }
    // Whoever leans there can go on once the platform is gone, but slides back down without a key.
    const state = start(level, { left: place(480, 0), top: 630, grounded: true })
    const [walker] = state.players
    run(level, state, 150, [uphill, 0])
    assert.ok(walker.top - actorHeight < underside + 3)
    state.latches = 2
    run(level, state, 160)
    assert.equal(state.platforms[0].offset, hatch.travel)
    assert.equal(walker.top, 640)
    run(level, state, 200, [uphill, 0])
    assert.equal(walker.top, 540)
  }
})
