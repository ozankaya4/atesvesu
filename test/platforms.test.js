import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, advance, actorHeight, actorRadius, speed } from '../public/physics.js'
import { platformDepth, poolsAt, rampUnderside } from '../public/machines.js'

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
const pad = { left: 120, top: 640, channel: 1, lever: false, rest: 0 }
const shaft = { left: 400, top: 540, width: 130, travel: 78, channel: 1 }

test('a platform follows its button down with a rider and returns when released', () => {
  const level = scene({ pads: [pad], platforms: [shaft] })
  const state = begin(level)
  const [rider, partner] = state.players
  Object.assign(rider, { left: 460, top: 540 })
  let fastest = 0
  let before = 0
  const track = () => {
    const { offset } = state.platforms[0]
    fastest = Math.max(fastest, Math.abs(offset - before))
    before = offset
    assert.ok(rider.grounded)
    assert.ok(Math.abs(rider.top - 540 - offset) < 0.01)
  }
  run(level, state, 160, [0, 0], track)
  assert.equal(state.platforms[0].offset, 78)
  assert.ok(fastest > 1 && fastest < 2.5)
  partner.left = 250
  run(level, state, 160, [0, 0], track)
  assert.equal(state.platforms[0].offset, 0)
  assert.equal(rider.top, 540)
})
test('a slab that comes down from the ceiling waits below it on the way back until its rider is off', () => {
  const slab = { left: 400, top: 0, width: 250, travel: 68, channel: 1 }
  const shore = { left: 650, top: 68, width: 200, depth: 20 }
  const level = scene({ pads: [pad], platforms: [slab] })
  level.floors.push(shore)
  const state = begin(level)
  const [rider, partner] = state.players
  Object.assign(rider, { left: 700, top: 68 })
  run(level, state, 160)
  assert.equal(state.platforms[0].offset, 68)
  Object.assign(rider, { left: 500, top: 68 })
  partner.left = 250
  run(level, state, 160, [0, 0], () =>
    assert.ok(rider.top >= actorHeight, 'head at ' + (rider.top - actorHeight)),
  )
  assert.ok(rider.grounded)
  // A jump up there does not let the slab slip away upwards either.
  run(level, state, 160, [4, 0], () => assert.ok(rider.top >= actorHeight))
  // The way off stays open.
  run(level, state, 160, [2, 0])
  assert.equal(rider.top, 68)
  assert.equal(state.platforms[0].offset, 0)
})
test('platforms on another channel stay, a negative travel rises and both run from a lever', () => {
  const level = scene({
    pads: [{ left: 300, top: 640, channel: 0, lever: true, rest: 1 }],
    platforms: [
      { ...shaft, channel: 0, travel: -90 },
      { ...shaft, left: 700, channel: 2 },
    ],
  })
  const state = begin(level)
  Object.assign(state.players[0], { left: 345 })
  run(level, state, 60, [1, 0])
  run(level, state, 160)
  assert.equal(state.platforms[0].offset, -90)
  assert.equal(state.platforms[1].offset, 0)
})
test('a platform never crushes a player or crate below or a rider under a ceiling', () => {
  const low = scene({
    pads: [pad],
    platforms: [
      { ...shaft, travel: 70 },
      { ...shaft, left: 700, travel: 70 },
    ],
    crates: [{ left: 760, top: 640 }],
  })
  const state = begin(low)
  Object.assign(state.players[0], { left: 460 })
  run(low, state, 200)
  assert.ok(state.platforms[0].offset > 20)
  assert.ok(540 + state.platforms[0].offset + platformDepth <= 640 - actorHeight + 0.01)
  assert.ok(540 + state.platforms[1].offset + platformDepth <= 640 - 46 + 0.01)
  run(low, state, 80, [2, 0])
  run(low, state, 80)
  assert.equal(state.platforms[0].offset, 70)
  const high = scene({
    floors: [
      { left: 0, top: 640, width: 1200, depth: 40 },
      { left: 380, top: 420, width: 300, depth: 30 },
    ],
    pads: [pad],
    platforms: [{ ...shaft, travel: -80 }],
  })
  const other = begin(high)
  const rider = Object.assign(other.players[0], { left: 460, top: 540 })
  run(high, other, 200, [0, 0], () => {
    assert.ok(rider.grounded)
    assert.ok(rider.top - actorHeight >= 450 - 0.01)
  })
})
test('a sinking platform pushes a shoulder out from below its edge unless stone is in the way', () => {
  const beside = (extra = {}) => scene({ pads: [pad], platforms: [{ ...shaft, travel: 70 }], ...extra })
  const settle = (level, left) => {
    const state = begin(level)
    Object.assign(state.players[0], { left })
    run(level, state, 200)
    return state
  }
  const { left, width: span } = shaft
  for (const inside of [2, 10, 20]) {
    for (const [side, edge] of [
      [-1, left],
      [1, left + span],
    ]) {
      const state = settle(beside(), edge - side * inside + side * actorRadius)
      assert.equal(state.platforms[0].offset, 70)
      assert.ok((state.players[0].left - edge) * side >= actorRadius - 0.01)
      assert.equal(state.players[0].top, 640)
    }
    // Between a wall and the platform there is no room, so the platform waits.
    const wall = { left: left - 40, top: 500, width: 17, depth: 140 }
    const walled = settle(beside({ floors: [...beside().floors, wall] }), left + inside - actorRadius)
    assert.ok(walled.platforms[0].offset < 70)
    assert.equal(walled.players[0].left, left + inside - actorRadius)
  }
})

test('a sinking platform never pushes anyone up a slope, off a ledge or off a button', () => {
  // The slope beside the edge leads down to the way below the platform, and the feet slide clear by themselves.
  const slope = scene({
    pads: [pad],
    platforms: [{ ...shaft, travel: 112 }],
    floors: [...scene().floors, { left: 200, top: 600, width: 150, depth: 40 }],
    ramps: [{ left: 350, top: 600, width: 100, end: 640 }],
  })
  for (let left = 352; left <= 412; left += 4)
    for (const keys of [0, 1, 2]) {
      const state = begin(slope)
      Object.assign(state.players[0], { left, top: 600 + (left - 350) * 0.4, grounded: true })
      Object.assign(state.players[1], { left: 120 })
      run(slope, state, 60, [0, 0])
      run(slope, state, 500, [keys, 0])
      assert.ok(state.platforms[0].offset === 112 || state.players[0].left > 412, left + ' with ' + keys)
    }
  const ledge = scene({
    pads: [pad],
    platforms: [{ ...shaft, travel: 70 }],
    floors: [...scene().floors, { left: 396, top: 600, width: 200, depth: 40 }],
  })
  const state = begin(ledge)
  Object.assign(state.players[0], { left: 402, top: 600 })
  run(ledge, state, 200)
  assert.equal(state.players[0].left, 402)
  const button = scene({ pads: [{ ...pad, left: 404 }], platforms: [{ ...shaft, travel: 70 }] })
  const other = begin(button)
  Object.assign(other.players[0], { left: 404 })
  Object.assign(other.players[1], { left: 900 })
  run(button, other, 300)
  assert.equal(other.players[0].left, 404)
})

test('platform sides and undersides are solid', () => {
  const level = scene({ platforms: [{ ...shaft, top: 590 }] })
  const state = begin(level)
  const runner = Object.assign(state.players[0], { left: 330 })
  run(level, state, 120, [2, 0])
  assert.equal(runner.left, 400 - actorRadius)
  const roof = scene({ platforms: [{ ...shaft, top: 540 }] })
  const second = begin(roof)
  const jumper = Object.assign(second.players[0], { left: 460 })
  run(roof, second, 60, [4, 0], () => assert.ok(jumper.top - actorHeight >= 540 + platformDepth - 0.01))
})

const steps = [
  { left: 0, top: 640, width: 1200, depth: 40 },
  { left: 0, top: 580, width: 300, depth: 60 },
]
const descent = { left: 300, top: 580, width: 70, end: 640, ceiling: false }
test('a stone ramp is walked both ways without hopping, climbing is slow and nobody rests on it', () => {
  const level = scene({ floors: steps, ramps: [descent] })
  const state = begin(level)
  const walker = Object.assign(state.players[0], { left: 230, top: 580 })
  run(level, state, 90, [2, 0], () => assert.ok(walker.grounded))
  assert.equal(walker.top, 640)
  assert.equal(walker.horizontal, speed)
  let climbing = 0
  run(level, state, 130, [1, 0], () => {
    assert.ok(walker.grounded)
    if (walker.top < 640 && walker.top > 580) climbing++
  })
  assert.equal(walker.top, 580)
  assert.ok(climbing > (1.4 * descent.width) / speed, 'climbed in ' + climbing)
  Object.assign(walker, { left: 335, top: 610, horizontal: 0 })
  run(level, state, 120, [0, 0], () => assert.ok(walker.grounded))
  assert.equal(walker.top, 640)
  assert.ok(walker.left >= 370 && walker.horizontal === 0)
})
test('a crate slides down a stone ramp by itself and can be pushed back up', () => {
  const level = scene({ floors: steps, ramps: [descent], crates: [{ left: 240, top: 580 }] })
  const state = begin(level)
  const [crate] = state.crates
  const pusher = Object.assign(state.players[0], { left: 190, top: 580 })
  for (let tick = 0; crate.left < 320 && tick < 200; tick++) advance(level, state, [2, 0])
  assert.ok(crate.top > 580 && crate.top < 640)
  run(level, state, 100)
  assert.equal(crate.top, 640)
  assert.ok(crate.left >= 370 && crate.horizontal === 0)
  Object.assign(pusher, { left: crate.left + 60, top: 640, horizontal: 0 })
  run(level, state, 420, [1, 0])
  assert.equal(crate.top, 580)
})
test('a sloped ceiling stops heads along its whole length', () => {
  const ramp = { left: 400, top: 540, width: 100, end: 600, ceiling: true }
  const level = scene({
    floors: [
      { left: 0, top: 700, width: 1200, depth: 40 },
      { left: 400, top: 500, width: 300, depth: 40 },
    ],
    ramps: [ramp],
  })
  for (let left = 380; left < 510; left += 6)
    for (const keys of [4, 5, 6]) {
      const state = begin(level)
      Object.assign(state.players[1], { left: 60, top: 700 })
      const jumper = Object.assign(state.players[0], { left, top: 700 })
      run(level, state, 110, [keys, 0], () => {
        const near = Math.min(500, Math.max(400, jumper.left))
        const surface = 540 + (near - 400) * 0.6
        if (jumper.left > 400 - actorRadius && jumper.left < 500 + actorRadius)
          assert.ok(
            jumper.top - actorHeight >= surface - 0.01,
            `${left} ${keys} ${jumper.left} ${jumper.top}`,
          )
      })
    }
})
test('a jump that glides along a sloped ceiling keeps its speed below the slab it leads to', () => {
  // The same stone twice, seen from either side.
  for (const [ramp, slab, way] of [
    [
      { left: 400, top: 530, width: 42, end: 558, ceiling: true },
      { left: 442, top: 500, width: 200, depth: 58 },
      1,
    ],
    [
      { left: 442, top: 558, width: 42, end: 530, ceiling: true },
      { left: 242, top: 500, width: 200, depth: 58 },
      -1,
    ],
  ]) {
    const level = scene({ floors: [...scene().floors, slab], ramps: [ramp] })
    for (let away = 0; away < 60; away += 0.25) {
      const state = begin(level)
      const jumper = Object.assign(state.players[0], { left: 442 - way * away })
      let before = 0
      for (let tick = 0; tick < 110 && (tick < 8 || !jumper.grounded); tick++) {
        advance(level, state, [(way > 0 ? 2 : 1) | (tick < 6 ? 4 : 0), 0])
        const pace = jumper.horizontal * way
        assert.ok(pace > before - 0.01, `${away} from the joint: ${before} to ${pace} at ${jumper.left}`)
        before = pace
        const beyond = (jumper.left - 442) * way
        if (beyond > actorRadius && beyond < 200) assert.ok(jumper.top - actorHeight >= 558 - 0.01)
      }
    }
  }
})
test('a jump glides on along a sloped ceiling that is cut into several pieces', () => {
  // The same slant in one piece and in three, falling to the right and to the left.
  const whole = { left: 400, top: 480, width: 120, end: 570, ceiling: true }
  const third = (part) => ({
    left: 400 + 40 * part,
    top: 480 + 30 * part,
    width: 40,
    end: 510 + 30 * part,
    ceiling: true,
  })
  const mirror = (ramp) => ({ ...ramp, left: 1200 - ramp.left - ramp.width, top: ramp.end, end: ramp.top })
  const scenes = [[whole], [0, 1, 2].map(third)]
  for (const direction of [1, -1])
    for (let start = 330; start <= 470; start += 4) {
      const [smooth, cut] = scenes.map((ramps) => {
        const level = scene({ ramps: direction > 0 ? ramps : ramps.map(mirror) })
        const state = begin(level)
        const [actor] = state.players
        actor.left = direction > 0 ? start : 1200 - start
        const track = []
        for (let time = 0; time < 120; time++) {
          advance(level, state, [(direction > 0 ? 2 : 1) | (time > 10 && time < 40 ? 4 : 0), 0])
          track.push([actor.left, actor.top].map((value) => value.toFixed(3)).join())
        }
        return track
      })
      assert.deepEqual(cut, smooth, 'from ' + start + ' towards ' + direction)
    }
})

test('a jump that sets off right at the foot of a slope keeps its run-up', () => {
  // Gentle and steep slopes, rising to both sides.
  for (const rise of [30, 76, 100, 130])
    for (const direction of [1, -1]) {
      const ramp =
        direction > 0
          ? { left: 500, top: 640, width: 100, end: 640 - rise, ceiling: false }
          : { left: 600, top: 640 - rise, width: 100, end: 640, ceiling: false }
      const foot = direction > 0 ? 500 : 700
      for (let ahead = -4; ahead <= 0; ahead += 0.25) {
        const level = scene({ ramps: [ramp] })
        const state = begin(level)
        const [actor] = state.players
        Object.assign(actor, { left: foot + ahead * direction, top: 640, horizontal: 2.25 * direction })
        const keys = direction > 0 ? 2 : 1
        for (let time = 0; time < 12; time++) {
          advance(level, state, [keys | 4, 0])
          const along = ((actor.left - foot) * direction) / ramp.width
          assert.ok(actor.top <= 640 - Math.max(0, along) * rise + 0.02, 'inside the slope')
        }
        const gone = (actor.left - foot) * direction - ahead
        assert.ok(gone > 24, 'stopped after ' + gone.toFixed(1) + ' px, slope ' + rise + ', from ' + ahead)
      }
    }
})

test('a jump glides along a sloped ceiling of several pieces without rising into the next one', () => {
  // A strip that comes down in both directions, each half cut into two ramps.
  for (const way of [1, -1]) {
    const pieces = [0, 40].map((from) => {
      const [high, low] = [500 + from * 0.8, 532 + from * 0.8]
      return way > 0
        ? { left: 500 + from, top: high, width: 40, end: low, ceiling: true }
        : { left: 460 - from, top: low, width: 40, end: high, ceiling: true }
    })
    const level = scene({ ramps: pieces })
    for (let away = -20; away < 12; away += 0.5)
      for (const feet of [600, 610, 620]) {
        const state = begin(level)
        const jumper = Object.assign(state.players[0], { left: 500 - way * away, top: feet, grounded: false })
        Object.assign(jumper, { velocity: -3.5, horizontal: way * speed })
        run(level, state, 60, [way > 0 ? 2 : 1, 0], () => {
          const along = (jumper.left - 500) * way + actorRadius
          if (along <= 0 || along >= 80) return
          const head = jumper.top - actorHeight
          assert.ok(head >= 500 + along * 0.8 - 0.02, `${way} ${away} ${feet}: ${head} at ${along}`)
        })
      }
  }
})
test('the thick side of a ramp is a wall and its slope cannot be entered from below', () => {
  const level = scene({ ramps: [{ left: 400, top: 580, width: 100, end: 640, ceiling: false }] })
  const state = begin(level)
  const walker = Object.assign(state.players[0], { left: 330 })
  run(level, state, 120, [2, 0])
  assert.equal(walker.left, 400 - actorRadius)
  const ledge = { left: 400, top: 500, width: 40, end: 460, ceiling: false }
  const high = scene({
    floors: [level.floors[0], { left: 440, top: 460, width: 200, depth: 40 }],
    ramps: [ledge],
  })
  for (let left = 280; left < 440; left += 4) {
    const other = begin(high)
    const jumper = Object.assign(other.players[0], { left, top: 560, grounded: false, velocity: -3.9 })
    run(high, other, 120, [2, 0], () => {
      if (jumper.left <= 400 || jumper.left >= 440 || jumper.top - actorHeight >= 500) return
      assert.ok(jumper.top <= 500 - (jumper.left - 400) + 0.02, `${left} ${jumper.left} ${jumper.top}`)
    })
  }
})
test('a walker stops where a sloped ceiling leaves too little room', () => {
  const level = scene({
    floors: [
      { left: 0, top: 640, width: 1200, depth: 40 },
      { left: 400, top: 500, width: 200, depth: 60 },
    ],
    ramps: [{ left: 400, top: 560, width: 100, end: 620, ceiling: true }],
  })
  const state = begin(level)
  const walker = Object.assign(state.players[0], { left: 330 })
  run(level, state, 200, [2, 0])
  assert.ok(walker.left > 400 && walker.left < 460)
  const underside = 560 + (walker.left + actorRadius - 400) * 0.6
  assert.ok(walker.top - actorHeight >= underside - 0.01)
})
test('a rider under the edge of a ledge is eased out and still carried to the top', () => {
  const level = scene({
    floors: [
      { left: 0, top: 640, width: 1200, depth: 40 },
      { left: 200, top: 440, width: 200, depth: 30 },
    ],
    pads: [pad],
    platforms: [{ ...shaft, travel: -120 }],
  })
  for (const left of [401, 405, 409, 411.9]) {
    const state = begin(level)
    const rider = Object.assign(state.players[0], { left, top: 540 })
    run(level, state, 260)
    assert.equal(state.platforms[0].offset, -120)
    assert.equal(rider.top, 420)
    assert.ok(rider.left >= 400 + actorRadius - 0.01)
  }
})
test('a rider under the slanted edge of an opening is eased out and still carried to the top', () => {
  const level = opening({ top: 500, travel: -100 })
  for (const left of [394, 400, 406, 450, 494, 500, 506]) {
    const state = begin(level)
    const [rider] = state.players
    Object.assign(rider, { left, top: 500 })
    run(level, state, 5)
    state.latches = 2
    let before = rider.left
    run(level, state, 120, [0, 0], () => {
      assert.ok(Math.abs(rider.left - before) < 4, 'thrown from ' + before + ' to ' + rider.left)
      before = rider.left
    })
    assert.equal(state.platforms[0].offset, -100, 'held up from ' + left)
    assert.equal(rider.top, 400, 'left behind from ' + left)
  }
})

// A storey with an opening between two wedges, and a hatch that lies on their tips.
const opening = (hatch) =>
  scene({
    floors: [
      { left: 0, top: 640, width: 1200, depth: 40 },
      { left: 200, top: 400, width: 170, depth: 22 },
      { left: 530, top: 400, width: 170, depth: 22 },
    ],
    ramps: [
      { left: 370, top: 400, width: 28, end: 422, ceiling: false },
      { left: 502, top: 422, width: 28, end: 400, ceiling: false },
    ],
    pads: [{ left: 900, top: 640, channel: 1, lever: true, rest: 1 }],
    platforms: [{ left: 381, top: 400, width: 138, channel: 1, travel: 100, ...hatch }],
  })

test('a sinking platform leaves its rider on the slanted edge it passes, and the slope leads down to it', () => {
  const level = opening()
  for (const left of [371, 376, 384, 392, 397, 503, 510, 520, 529]) {
    const state = begin(level)
    const [rider] = state.players
    Object.assign(rider, { left, top: 400 })
    run(level, state, 5)
    state.latches = 2
    run(level, state, 200, [0, 0], () => {
      const wedge = level.ramps.find((ramp) => rider.left > ramp.left && rider.left < ramp.left + ramp.width)
      if (!wedge || rider.top - actorHeight >= 422) return
      const surface = wedge.top + ((wedge.end - wedge.top) * (rider.left - wedge.left)) / wedge.width
      assert.ok(rider.top <= surface + 0.02, 'inside the edge at ' + rider.left + ',' + rider.top)
    })
    assert.equal(state.platforms[0].offset, 100)
    assert.ok([400, 500].includes(rider.top) && rider.grounded, 'at ' + rider.left + ',' + rider.top)
  }
})

test('nobody walks from a rising platform into the slanted edge above it', () => {
  const level = opening({ top: 500, travel: -100 })
  for (const keys of [1, 2])
    for (let moment = 0; moment < 60; moment += 4) {
      const state = begin(level)
      const [rider] = state.players
      Object.assign(rider, { left: 450, top: 500 })
      run(level, state, 5)
      state.latches = 2
      run(level, state, moment)
      run(level, state, 150, [keys, 0], () => {
        const wedge = level.ramps.find(
          (ramp) => rider.left > ramp.left && rider.left < ramp.left + ramp.width,
        )
        if (!wedge || rider.top - actorHeight >= 422) return
        const surface = wedge.top + ((wedge.end - wedge.top) * (rider.left - wedge.left)) / wedge.width
        assert.ok(rider.top <= surface + 3, 'inside the edge at ' + rider.left + ',' + rider.top)
      })
    }
})

test('a platform waits for a head below it, also when that head rises on a slope', () => {
  const level = opening({ top: 470, travel: -70 })
  level.floors.push({ left: 380, top: 600, width: 60, depth: 40 })
  level.ramps.push({ left: 340, top: 575, width: 40, end: 600, ceiling: false })
  const state = begin(level)
  const [walker] = state.players
  state.latches = 2
  run(level, state, 120)
  Object.assign(walker, { left: 388, top: 600, horizontal: 0, velocity: 0, grounded: true })
  // The platform comes down as far as the head of someone who stands lower than the slope beside.
  level.platforms[0].travel = -70
  level.platforms[0].top = 580
  state.latches = 0
  run(level, state, 160)
  const underside = () => 580 + state.platforms[0].offset + platformDepth
  assert.ok(underside() <= walker.top - actorHeight + 0.02)
  run(level, state, 80, [1, 0], () =>
    assert.ok(
      underside() <= walker.top - actorHeight + 0.02 || walker.left + actorRadius <= 381,
      'through the head at ' + walker.left + ',' + walker.top,
    ),
  )
})

test('a rising platform keeps the rider who comes out from under a ledge late', () => {
  const level = opening({ left: 517, top: 500, width: 135, travel: -100 })
  level.ramps = []
  level.floors.splice(1, 2, { left: 200, top: 400, width: 334, depth: 22 })
  for (let left = 506; left <= 540; left += 2)
    for (let moment = 0; moment <= 90; moment += 3) {
      const state = begin(level)
      const [rider] = state.players
      Object.assign(rider, { left, top: 500 })
      run(level, state, 5)
      state.latches = 2
      run(level, state, moment)
      run(level, state, 24, [2, 0])
      run(level, state, 120)
      const where = 'from ' + left + ' at ' + moment + ' to ' + rider.left + ',' + rider.top
      if (rider.left < 652) assert.equal(rider.top, 500 + state.platforms[0].offset, 'lost ' + where)
    }
})

test('a jump under a sloped ceiling never ends below the platform that rises towards it', () => {
  const level = scene({
    floors: [{ left: 0, top: 640, width: 1200, depth: 40 }],
    ramps: [{ left: 454, top: 320, width: 120, end: 423, ceiling: true }],
    pads: [{ left: 900, top: 640, channel: 1, lever: true, rest: 1 }],
    platforms: [{ left: 400, top: 500, width: 133, channel: 1, travel: -97 }],
  })
  for (const left of [420, 440, 460, 480])
    for (let moment = 20; moment <= 70; moment += 5)
      for (let pause = 1; pause <= 45; pause += 2) {
        const state = begin(level)
        const [rider] = state.players
        Object.assign(rider, { left, top: 500 })
        run(level, state, 5)
        state.latches = 2
        const deck = () => 500 + state.platforms[0].offset
        let above = true
        const check = () => {
          if (rider.left < 545)
            assert.ok(rider.top <= deck() + 0.02, [left, moment, pause] + ' at ' + rider.left)
          else above = false
        }
        run(level, state, moment, [0, 0], check)
        run(level, state, pause, [2, 0], check)
        run(level, state, 1, [6, 0], check)
        for (let tick = 0; tick < 60 && above; tick++) run(level, state, 1, [2, 0], check)
      }
})

test('the edge of the foot holds on a moving platform and beside it on the ledge', () => {
  const ledge = { left: 530, top: 540, width: 200, depth: 22 }
  const level = scene({ floors: [scene().floors[0], ledge], pads: [pad], platforms: [shaft] })
  const state = begin(level)
  const [rider] = state.players
  Object.assign(rider, { left: 391, top: 540 })
  run(level, state, 160, [0, 0], () => {
    assert.ok(rider.grounded)
    assert.ok(Math.abs(rider.top - 540 - state.platforms[0].offset) < 0.01)
  })
  const other = begin(level)
  const walker = Object.assign(other.players[0], { left: 524, top: 540 })
  run(level, other, 160)
  assert.equal(walker.top, 540)
  assert.equal(other.platforms[0].offset, 78)
})
test('a ramp leads onto the upper floor even when the lower floor runs on beneath it', () => {
  const level = scene({
    floors: [
      scene().floors[0],
      { left: 300, top: 580, width: 100, depth: 60 },
      { left: 380, top: 640, width: 300, depth: 40 },
    ],
    ramps: [{ left: 400, top: 580, width: 60, end: 640, ceiling: false }],
  })
  const state = begin(level)
  const walker = Object.assign(state.players[0], { left: 480 })
  run(level, state, 110, [1, 0], () => assert.ok(walker.grounded))
  assert.equal(walker.top, 580)
})
test('a jump under a ceiling does not end inside a rising platform', () => {
  const level = scene({
    floors: [scene().floors[0], { left: 380, top: 420, width: 300, depth: 30 }],
    pads: [pad],
    platforms: [{ ...shaft, travel: -80 }],
  })
  const state = begin(level)
  const jumper = Object.assign(state.players[0], { left: 460, top: 540 })
  for (let time = 0; time < 300; time++) {
    advance(level, state, [time % 14 < 7 ? 4 : 0, 0])
    assert.ok(jumper.top <= 540 + state.platforms[0].offset + 0.01)
    assert.ok(jumper.top - actorHeight >= 450 - 0.01)
  }
})
test('a jump cannot carry anyone through a sloped ceiling that stops a walker', () => {
  const wedge = { left: 400, top: 560, width: 100, end: 620, ceiling: true }
  const level = scene({
    floors: [...scene().floors, { left: 400, top: 500, width: 200, depth: 60 }],
    ramps: [wedge],
  })
  for (let left = 330; left <= 440; left += 5)
    for (let leap = 0; leap < 40; leap += 4) {
      const state = begin(level)
      const [player] = state.players
      player.left = left
      for (let tick = 0; tick < 260; tick++) {
        advance(level, state, [tick === leap || tick === leap + 1 ? 6 : 2, 0])
        if (player.left + actorRadius > 400 && player.left < 600)
          assert.ok(player.top - actorHeight >= rampUnderside(wedge, player.left, actorRadius) - 0.02)
      }
      assert.ok(player.left < 450)
    }
})
test('ramps lead onto platforms and onto each other, for players and crates', () => {
  const layouts = [
    {
      ramps: [{ left: 300, top: 640, width: 100, end: 580 }],
      platforms: [{ ...shaft, top: 580, travel: -80 }],
    },
    {
      ramps: [
        { left: 300, top: 640, width: 100, end: 600 },
        { left: 400, top: 600, width: 100, end: 560 },
      ],
    },
  ]
  for (const parts of layouts) {
    const level = scene(parts)
    for (let left = 200; left <= 280; left += 1.7) {
      const state = begin(level)
      state.players[0].left = left
      let highest = 640
      run(level, state, 200, [2, 0], () => (highest = Math.min(highest, state.players[0].top)))
      assert.ok(highest < 581, 'stuck from ' + left)
    }
    const state = begin({ ...level, crates: [{ left: 250, top: 640 }] })
    state.players[0].left = 205
    let highest = 640
    run(level, state, 400, [2, 0], () => (highest = Math.min(highest, state.crates[0].top)))
    assert.ok(highest < 581, 'crate reached ' + highest)
  }
})
test('crates stop at sloped ceilings and at the tall side of a ramp', () => {
  const push = (parts, left) => {
    const level = scene({ ...parts, crates: [{ left, top: 640 }] })
    const state = begin(level)
    state.players[0].left = left - 45
    run(level, state, 900, [2, 0])
    return state.crates[0].left
  }
  assert.equal(push({ ramps: [{ left: 500, top: 560, width: 100, end: 640 }] }, 400), 477)
  const ceiling = { left: 400, top: 560, width: 100, end: 620, ceiling: true }
  const under = push({ ramps: [ceiling] }, 380)
  assert.ok(640 - 46 >= rampUnderside(ceiling, under, 23) - 0.02, 'crate at ' + under)
})
test('a lift and a platform stop with their rider below ramps and other platforms', () => {
  const ceiling = { left: 380, top: 520, width: 200, end: 560, ceiling: true }
  const lifted = scene({ lifts: [{ left: 400, top: 640, width: 130 }], ramps: [ceiling] })
  const rising = begin(lifted)
  rising.players[0].left = 460
  run(lifted, rising, 400, [0, 0], () => {
    const [{ left, top }] = rising.players
    assert.ok(top - actorHeight >= rampUnderside(ceiling, left, actorRadius) - 0.02)
  })
  const deck = { ...shaft, travel: -120 }
  for (const [parts, underside] of [
    [{ ramps: [{ left: 380, top: 400, width: 200, end: 440 }], platforms: [deck] }, 440],
    [{ platforms: [deck, { ...shaft, top: 440, channel: 2 }] }, 462],
  ]) {
    const level = scene({ pads: [pad], ...parts })
    const state = begin(level)
    Object.assign(state.players[0], { left: 460, top: 540 })
    run(level, state, 240, [0, 0], () => assert.ok(state.players[0].top - actorHeight >= underside - 0.01))
    assert.ok(state.platforms[0].offset < -20)
  }
})
test('a pushed crate never presses the player ahead of it into a wall', () => {
  const level = scene({
    floors: [scene().floors[0], { left: 500, top: 560, width: 200, depth: 80 }],
    crates: [{ left: 380, top: 640 }],
  })
  for (const ahead of [420, 440, 470, 488]) {
    const state = begin(level)
    Object.assign(state.players[0], { left: 340 })
    const front = Object.assign(state.players[1], { left: ahead })
    run(level, state, 300, [2, 2], () =>
      assert.ok(front.left <= 500 - actorRadius + 0.01, String(front.left)),
    )
  }
})
test('the upright side of a sloped ceiling is a wall', () => {
  const wedges = [
    { left: 400, top: 620, width: 100, end: 560, ceiling: true },
    { left: 400, top: 560, width: 100, end: 620, ceiling: true },
  ]
  for (const [index, wedge] of wedges.entries()) {
    const roof = { left: 400, top: 440, width: 100, depth: 120 }
    const level = scene({ floors: [...scene().floors, roof], ramps: [wedge] })
    const inward = index ? 1 : 2
    const edge = index ? 500 + actorRadius : 400 - actorRadius
    for (const keys of [inward, inward | 4]) {
      const state = begin(level)
      const walker = Object.assign(state.players[0], { left: index ? 560 : 340 })
      run(level, state, 200, [keys, 0], () => assert.ok((walker.left - edge) * (index ? 1 : -1) >= -0.01))
      assert.ok(Math.abs(walker.left - edge) < 0.01, String(walker.left))
    }
    const state = begin({ ...level, crates: [{ left: index ? 560 : 340, top: 640 }] })
    state.players[0].left = index ? 605 : 295
    run({ ...level, crates: state.crates }, state, 400, [inward, 0])
    assert.ok(Math.abs(state.crates[0].left - (index ? 523 : 377)) < 0.01, String(state.crates[0].left))
  }
})
test('a slope and a ceiling that close in stop a jumper instead of pressing the feet into the stone', () => {
  // The room for the head shrinks from 80 to 20 px towards the closed end.
  for (const [ramp, wedge] of [
    [
      { left: 400, top: 600, width: 100, end: 640 },
      { left: 400, top: 580, width: 100, end: 560, ceiling: true },
    ],
    [
      { left: 400, top: 600, width: 100, end: 600 },
      { left: 400, top: 580, width: 100, end: 520, ceiling: true },
    ],
  ]) {
    const flat = ramp.top === ramp.end
    const level = scene({
      floors: [
        ...scene().floors,
        { left: 400, top: wedge.end - 60, width: 100, depth: 60 },
        ...(flat ? [{ left: 380, top: 600, width: 320, depth: 40 }] : []),
      ],
      ramps: flat ? [wedge] : [ramp, wedge],
    })
    let seed = 11
    const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
    for (let round = 0; round < 60; round++) {
      const state = begin(level)
      const jumper = Object.assign(state.players[0], { left: 560, top: flat ? 600 : 640 })
      let keys = 1
      run(level, state, 1, [0, 0])
      for (let tick = 0; tick < 300; tick++) {
        if (tick % 7 === 0) keys = (random() < 0.8 ? 1 : 2) | (random() < 0.5 ? 4 : 0)
        advance(level, state, [keys, 0])
        const { left, top } = jumper
        if (left < 400 || left > 500) continue
        const ground = flat ? 600 : ramp.top + ((ramp.end - ramp.top) * (left - ramp.left)) / ramp.width
        assert.ok(top <= ground + 0.02, 'feet ' + (top - ground) + ' px in the stone')
        const roof = rampUnderside(wedge, left, actorRadius)
        if (top > wedge.end) assert.ok(top - actorHeight >= roof - 0.02, 'head ' + (roof - top + actorHeight))
      }
    }
  }
})
test('a crate pushed up a slope stops before its rider meets the stone above', () => {
  const ramp = { left: 400, top: 640, width: 200, end: 540 }
  const roof = { left: 380, top: 480, width: 400, depth: 20 }
  const level = scene({
    floors: [...scene().floors, { left: 600, top: 540, width: 200, depth: 100 }, roof],
    ramps: [ramp],
    crates: [{ left: 360, top: 640 }],
  })
  const state = begin(level)
  Object.assign(state.players[0], { left: 310 })
  const rider = Object.assign(state.players[1], { left: 360, top: 594 })
  run(level, state, 400, [2, 0], () => {
    if (rider.left + actorRadius > roof.left) assert.ok(rider.top - actorHeight >= 499.98, String(rider.top))
  })
  // Once the rider has left, the crate goes on.
  const { left } = state.crates[0]
  assert.ok(left > 430 && left < 500, String(left))
  Object.assign(rider, { left: 60, top: 640 })
  run(level, state, 400, [2, 0])
  assert.ok(state.crates[0].left > left + 40)
})
test('a platform that waits below a slab never slips past the load it holds there', () => {
  const slab = { left: 460, top: 463, width: 300, depth: 16 }
  const button = { left: 200, top: 640, channel: 0, lever: true, rest: -1 }
  for (const load of ['ball', 'crate', 'player']) {
    let seed = 5
    const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
    for (let round = 0; round < 1500; round++) {
      const roof = { ...slab, top: 455 + Math.floor(random() * 20) }
      const travel = -(120 + Math.floor(random() * 60))
      const level = scene({
        floors: [...scene().floors, roof],
        pads: [button],
        platforms: [{ left: 540, top: 600, width: 120, travel, channel: 0 }],
        crates: load === 'crate' ? [{ left: 600, top: 600 }] : [],
        balls: load === 'ball' ? [{ left: 600, top: 600 }] : [],
      })
      const state = begin(level)
      if (load === 'player') Object.assign(state.players[1], { left: 600, top: 600 })
      const body = { ball: state.balls[0], crate: state.crates[0], player: state.players[1] }[load]
      let change = 20 + Math.floor(random() * 60)
      let raised = true
      for (let tick = 0; tick < 300; tick++) {
        if (tick === change && tick < 200) {
          raised = !raised
          change = tick + 3 + Math.floor(random() * 50)
        }
        state.latches = raised || tick > 200 ? 1 : 0
        advance(level, state, [0, 0])
        const deck = 600 + state.platforms[0].offset
        assert.ok(body.top <= deck + 1, load + ' at ' + body.top + ' with the deck at ' + deck)
      }
    }
  }
})

// A gap in an upper floor, closed by a basin that slides to the left into the stone.
const basin = { left: 500, top: 400, width: 150, travel: -150, channel: 1, sideways: true }
const upper = [
  { left: 0, top: 640, width: 1200, depth: 40 },
  { left: 100, top: 400, width: 400, depth: platformDepth },
  { left: 650, top: 400, width: 400, depth: platformDepth },
]
// Nobody stands on the button until a test puts someone there.
const overBasin = (role, extra = {}) =>
  scene({
    floors: upper,
    pads: [pad],
    platforms: [{ ...basin, pool: role, ...extra }],
    spawns: [
      { left: 800, top: 640, face: 1 },
      { left: 900, top: 640, face: 1 },
    ],
  })

test('a closed basin is a pool of its element and lets whoever may wade walk through it', () => {
  for (const pool of [0, 1, 2])
    for (const role of [0, 1]) {
      const level = overBasin(pool)
      const state = begin(level)
      const actor = state.players[role]
      Object.assign(actor, { left: 460, top: 400 })
      let waded = 0
      for (let tick = 0; tick < 160 && state.dead < 0; tick++) {
        advance(level, state, role ? [0, 2] : [2, 0])
        if (state.dead < 0) assert.equal(actor.top, 400)
        waded = Math.max(waded, actor.depth)
      }
      assert.equal(state.dead, pool === role ? -1 : role)
      if (pool === role) {
        assert.ok(actor.left > 700 && waded > 10)
        assert.equal(actor.pool, -1)
      } else assert.ok(actor.left > 500 && actor.left < 515)
    }
})
test('an open basin is gone: the way through is free and the stone above it is dry', () => {
  const level = overBasin(2)
  const state = begin(level)
  const [fire, water] = state.players
  Object.assign(fire, { left: 120, top: 640 })
  Object.assign(water, { left: 300, top: 400 })
  run(level, state, 200)
  assert.equal(state.platforms[0].offset, -150)
  assert.equal(poolsAt(level, state)[0].width, 0)
  // Water walks over the stone that hides the poison and drops through the opening.
  run(level, state, 200, [0, 2])
  assert.equal(state.dead, -1)
  assert.equal(water.top, 640)
})
test('a basin carries whoever wades in it and shows only what the stone does not cover', () => {
  const level = overBasin(0)
  const state = begin(level)
  const [fire, water] = state.players
  Object.assign(fire, { left: 600, top: 400 })
  Object.assign(water, { left: 120, top: 640 })
  run(level, state, 200, [0, 0], () => {
    const [{ left, width, role }] = poolsAt(level, state)
    assert.equal(role, 0)
    assert.equal(left, 500)
    assert.ok(Math.abs(width - 150 - state.platforms[0].offset) < 0.01)
    assert.equal(fire.top, 400)
  })
  assert.ok(fire.left < 500 && fire.pool === -1)
})
test('a closing basin kills a bystander who steps in, but draws back from a jumper', () => {
  const level = overBasin(1)
  const wait = (spot) => {
    const state = begin(level)
    Object.assign(state.players[0], spot)
    state.platforms[0].offset = -60
    return state
  }
  const walker = wait({ left: 470, top: 400 })
  run(level, walker, 60, [2, 0])
  assert.equal(walker.dead, 0)
  const jumper = wait({ left: 615, top: 440, grounded: false, velocity: -2 })
  run(level, jumper, 260, [2, 0])
  assert.equal(jumper.dead, -1)
  assert.equal(jumper.platforms[0].offset, 0)
  // Water does not mind this one, so it closes at once.
  const swimmer = begin(level)
  swimmer.platforms[0].offset = -100
  Object.assign(swimmer.players[1], { left: 580, top: 330, grounded: false })
  run(level, swimmer, 5)
  assert.ok(swimmer.platforms[0].offset > -100)
})
test('a closing basin spares one climber each time, but nobody holds it open by hopping', () => {
  const level = overBasin(1)
  // The floor below is one storey down, so every hop reaches into the opening.
  level.floors = [{ ...upper[0], top: 495 }, ...upper.slice(1)]
  const state = begin(level)
  const [fire, water] = state.players
  Object.assign(fire, { left: 560, top: 495 })
  Object.assign(water, { left: 1000, top: 495 })
  state.platforms[0].offset = -150
  let shut = 0
  for (let tick = 0; tick < 700 && !shut; tick++) {
    advance(level, state, [tick % 2 ? 4 : 0, 0])
    assert.equal(state.dead, -1)
    if (!state.platforms[0].offset) shut = tick
  }
  assert.ok(shut > 100 && shut < 600, 'shut after ' + shut)
})
test('a platform that has to be held open ignores the lever of its colour', () => {
  const lever = { left: 300, top: 640, channel: 1, lever: true, rest: 1 }
  const level = overBasin(2, { held: true })
  level.pads.push(lever)
  const state = begin(level)
  state.latches = 2
  Object.assign(state.players[1], { left: 700, top: 640 })
  run(level, state, 100)
  assert.equal(state.active, 2)
  assert.equal(state.platforms[0].offset, 0)
  state.players[1].left = 120
  run(level, state, 200)
  assert.equal(state.platforms[0].offset, -150)
})
test('crates and balls ride on a basin as on any sliding platform, and poison carries a slow ball ashore', () => {
  const level = overBasin(2)
  level.crates = [{ left: 575, top: 400 }]
  level.balls = [{ left: 625, top: 400 }]
  const state = begin(level)
  state.players[1].left = 700
  run(level, state, 1200)
  assert.equal(state.crates[0].left, 575)
  assert.ok(state.balls[0].left > 640, 'ball at ' + state.balls[0].left)
  state.players[1].left = 120
  run(level, state, 200)
  assert.equal(state.platforms[0].offset, -150)
  assert.ok(state.crates[0].left < 500 && state.crates[0].top === 400)
})
