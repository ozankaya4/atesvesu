// Slopes are slippery, and the handle of a lever is a short slope of its own.
import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, advance, predict, actorHeight, actorRadius, jumpSpeed, speed } from '../public/physics.js'
import {
  climbable,
  handleRise,
  handles,
  leverDuration,
  leverStrike,
  rampUnderside,
} from '../public/machines.js'

const ground = { left: 0, top: 640, width: 1200, depth: 40 }
const scene = (parts = {}) => ({
  id: 1,
  kind: 'duo',
  par: 60,
  floors: [ground],
  pools: [],
  gems: [],
  pads: [],
  gates: [],
  lifts: [],
  crates: [],
  spawns: [
    { left: 60, top: 640, face: 1 },
    { left: 1140, top: 640, face: -1 },
  ],
  exits: [
    { left: 20, top: 640 },
    { left: 1180, top: 640 },
  ],
  ...parts,
})
const run = (level, state, ticks, keys = [0, 0], check = () => {}) => {
  for (let tick = 0; tick < ticks; tick++) {
    advance(level, state, keys)
    check(tick)
  }
}
const right = 2
const left = 1
const jump = 4
const towards = (direction) => (direction > 0 ? right : left)

// Every slope starts at its foot in the middle of the level and leads up to a ledge.
const foot = 600
const steepness = [
  [200, 60],
  [58, 45],
  [200, 150],
  [25, 20],
  [58, 86],
]
const gentle = [73, 7]
function hill([width, height], uphill, ice, parts) {
  const crest = 640 - height
  const slope =
    uphill > 0 ? { left: foot, top: 640, end: crest } : { left: foot - width, top: crest, end: 640 }
  const ledge = {
    left: uphill > 0 ? foot + width : foot - width - 300,
    top: crest,
    width: 300,
    depth: height,
  }
  return scene({ floors: [ground, ledge], [ice ? 'slopes' : 'ramps']: [{ ...slope, width }], ...parts })
}
const hills = (sizes) =>
  sizes.flatMap((size) =>
    [1, -1].flatMap((uphill) =>
      [false, true].map((ice) => ({ size, uphill, ice, name: `${size} ${uphill} ${ice ? 'ice' : 'stone'}` })),
    ),
  )
const spotOn = ([width, height], uphill, share) => ({
  left: foot + uphill * share * width,
  top: 640 - share * height,
})

test('nobody rests on a slope, everyone slides to its bottom and stops on the floor there', () => {
  for (const { size, uphill, ice, name } of hills([...steepness, gentle]))
    for (const share of [0.1, 0.5, 0.9]) {
      const level = hill(size, uphill, ice)
      const state = begin(level)
      const [slider] = state.players
      Object.assign(slider, spotOn(size, uphill, share))
      let before = slider.left
      let ticks = 0
      while (slider.top < 640 && ticks++ < 400) {
        advance(level, state, [0, 0])
        assert.ok(slider.grounded && (slider.left - before) * uphill < 0, name + ' rests at ' + share)
        assert.ok(slider.top === 640 || slider.sliding)
        before = slider.left
      }
      assert.equal(slider.top, 640, name)
      run(level, state, 30)
      assert.equal(slider.horizontal, 0)
      assert.ok((slider.left - foot) * uphill <= 0 && Math.abs(slider.left - foot) < 40, name)
    }
})
const slideCrate = ({ size, uphill, ice, name }) => {
  for (const share of [0.1, 0.5, 0.9]) {
    const level = hill(size, uphill, ice, { crates: [spotOn(size, uphill, share)] })
    const state = begin(level)
    const [crate] = state.crates
    let before = crate.left
    let ticks = 0
    while (crate.top < 640 && ticks++ < 400) {
      advance(level, state, [0, 0])
      assert.ok(crate.grounded && (crate.left - before) * uphill < 0, name + ' crate rests at ' + share)
      before = crate.left
    }
    assert.equal(crate.top, 640, name + ' crate at ' + crate.left)
    run(level, state, 60)
    assert.equal(crate.horizontal, 0)
    assert.ok((crate.left - foot) * uphill <= 0 && Math.abs(crate.left - foot) < 60, name)
  }
}
test('no crate rests on a slope either', () => hills(steepness).forEach(slideCrate))
test('a crate slides down the gentlest ramp', () => hills([gentle]).forEach(slideCrate))
test('climbing always succeeds but takes clearly longer than the same way on the flat', () => {
  for (const { size, uphill, ice, name } of hills([...steepness, gentle])) {
    const [width, height] = size
    const crossing = (level, start, pace) => {
      const state = begin(level)
      const [walker] = state.players
      Object.assign(walker, { left: foot - uphill * start, horizontal: uphill * pace })
      const passed = []
      for (let tick = 0; tick < 900 && passed.length < 2; tick++) {
        advance(level, state, [towards(uphill), 0])
        assert.ok(walker.grounded && walker.horizontal * uphill > 0, name + ' stuck at ' + walker.left)
        if ((walker.left - foot) * uphill > passed.length * width) passed.push(tick)
      }
      assert.equal(passed.length, 2, name)
      return { ticks: passed[1] - passed[0], walker }
    }
    for (const [start, pace] of [
      [200, 0],
      [60, speed],
      [1, 0],
    ]) {
      const climb = crossing(hill(size, uphill, ice), start, pace)
      const flat = crossing(scene(), start, pace)
      assert.equal(climb.walker.top, 640 - height)
      const share = height / width
      const factor = share > 0.7 && width > 50 ? 1.6 : share > 0.2 && width > 50 ? 1.25 : 1
      assert.ok(climb.ticks > flat.ticks * factor, `${name} from ${start}: ${climb.ticks} to ${flat.ticks}`)
    }
  }
})
test('jumping from a slope works while sliding, climbing and walking down', () => {
  for (const { size, uphill, ice, name } of hills(steepness))
    for (const keys of [0, towards(uphill), towards(-uphill)])
      for (const share of [0.3, 0.6]) {
        const level = hill(size, uphill, ice)
        const state = begin(level)
        const [jumper] = state.players
        Object.assign(jumper, spotOn(size, uphill, share))
        run(level, state, 4, [keys, 0])
        const { top } = jumper
        advance(level, state, [keys | jump, 0])
        assert.ok(!jumper.grounded && jumper.velocity < 0.1 - jumpSpeed, name)
        let highest = top
        run(level, state, 150, [keys, 0], () => (highest = Math.min(highest, jumper.top)))
        assert.ok(top - highest > 100 && jumper.grounded, name + ' rose ' + (top - highest))
      }
})

const pivot = 600
const lever = (rest) => ({ left: pivot, top: 640, channel: 0, lever: true, rest })
const withLever = (rest, parts) => scene({ pads: [lever(rest)], ...parts })
// Holds a key and watches the way over a lever.
function cross(level, state, direction, name) {
  const [walker] = state.players
  const seen = { peak: 0, toggles: 0, jolt: 0, passed: false }
  for (let tick = 0; tick < 400 && !seen.passed; tick++) {
    const { top } = walker
    const { latches } = state
    advance(level, state, [towards(direction), 0])
    seen.peak = Math.max(seen.peak, 640 - walker.top)
    seen.jolt = Math.max(seen.jolt, Math.abs(walker.top - top))
    if (state.latches !== latches) seen.toggles++
    // Nobody gets beyond the tip without having been on top of the handle.
    if ((walker.left - pivot) * direction > 26) assert.ok(seen.peak > 30, 'passed below ' + name)
    seen.passed = walker.grounded && walker.top === 640 && (walker.left - pivot) * direction > 60
  }
  return seen
}
const paces = [0, 1, speed]

test('a handle is climbed from its foot without toggling the lever', () => {
  for (const lean of [1, -1])
    for (let start = 16; start < 160; start += 1.3)
      for (const pace of paces) {
        const level = withLever(lean)
        const state = begin(level)
        Object.assign(state.players[0], { left: pivot - lean * start, horizontal: lean * pace })
        const from = `from ${start} at ${pace}`
        const { passed, peak, toggles, jolt } = cross(level, state, lean, from)
        assert.ok(passed && toggles === 0 && state.leverTicks[0] === leverDuration, from)
        assert.ok(peak > 30 && peak <= handleRise && jolt < 3, `${from}: ${peak} ${jolt}`)
      }
})
test('pushing the tip toggles once and the same key then leads over the fallen handle', () => {
  for (const lean of [1, -1])
    for (let start = 2; start < 200; start += 0.3)
      for (const pace of paces) {
        const level = withLever(lean)
        const state = begin(level)
        Object.assign(state.players[0], { left: pivot + lean * start, horizontal: -lean * pace })
        const from = `from ${start} at ${pace}`
        const { passed, peak, toggles, jolt } = cross(level, state, -lean, from)
        assert.ok(passed && toggles === 1 && state.latches === 1 && state.levers[0] === -lean, from)
        assert.ok(peak > 30 && peak <= handleRise && jolt < 3, `${from}: ${peak} ${jolt}`)
      }
})
test('nobody rests on a handle, without a key they slide back to its foot', () => {
  for (const lean of [1, -1])
    for (const share of [0.1, 0.5, 0.95]) {
      const level = withLever(lean)
      const state = begin(level)
      const [climber] = state.players
      const start = { left: pivot + lean * (40 * share - 14), top: 640 - share * handleRise }
      Object.assign(climber, start)
      run(level, state, 90, [0, 0], () => assert.ok(climber.grounded))
      assert.equal(climber.top, 640)
      assert.ok((pivot - climber.left) * lean >= 14 && climber.horizontal === 0)
      assert.equal(state.latches, 0)
    }
})

// Whatever happened, everyone stands on the ground or a surface and can walk away in both directions.
function goesOn(level, state, role, name) {
  const { left: at, top, grounded } = state.players[role]
  assert.ok(grounded && top === 640, `${name}: ${at},${top}`)
  for (const direction of [1, -1]) {
    const copy = structuredClone(state)
    const walker = copy.players[role]
    const keys = role ? [0, towards(direction)] : [towards(direction), 0]
    for (let tick = 0; tick < 400 && (walker.left - pivot) * direction < 100; tick++)
      advance(level, copy, keys)
    assert.ok((walker.left - pivot) * direction >= 100, `${name}: stuck at ${walker.left} going ${direction}`)
  }
}
test('someone waiting under a falling handle stays unhurt and can go on both ways', () => {
  for (const lean of [1, -1])
    for (let offset = -60; offset <= 40; offset += 0.25) {
      const level = withLever(lean)
      const state = begin(level)
      const [driver, waiting] = state.players
      driver.left = pivot + lean * 70
      waiting.left = pivot + lean * offset
      run(level, state, 1)
      const name = `lean ${lean}, waiting at ${offset}`
      let { top, grounded: stood } = waiting
      run(level, state, 160, [towards(-lean), 0], () => {
        assert.ok(waiting.top <= 640 && waiting.top >= 640 - handleRise, name)
        // Once the handle lies, it lifts them gently and does not let them fall through again.
        const lies = state.latches && state.leverTicks[0] >= leverStrike
        assert.ok(!lies || !stood || waiting.grounded, name + ' falls')
        stood = waiting.grounded
        assert.ok(Math.abs(waiting.top - top) < 3, `${name}: jolt ${waiting.top - top}`)
        top = waiting.top
      })
      assert.equal(state.latches, 1, name)
      run(level, state, 90)
      goesOn(level, state, 1, name)
      goesOn(level, state, 0, name)
    }
})
test('someone climbing the handle while the partner pushes it comes down safely', () => {
  for (const lean of [1, -1])
    for (let head = 0; head < 110; head += 3)
      for (const holds of [true, false]) {
        const level = withLever(lean)
        const state = begin(level)
        const [driver, climber] = state.players
        driver.left = pivot + lean * 45
        climber.left = pivot - lean * 40
        const uphill = towards(lean)
        const name = `lean ${lean}, head start ${head}, ${holds ? 'holding on' : 'letting go'}`
        run(level, state, head, [0, uphill])
        let { top } = climber
        run(level, state, 200, [towards(-lean), holds ? uphill : 0], () => {
          assert.ok(climber.top <= 640 && climber.top >= 640 - handleRise - 0.01, name)
          assert.ok(Math.abs(climber.top - top) < 3, `${name}: jolt ${climber.top - top}`)
          top = climber.top
        })
        run(level, state, 90)
        goesOn(level, state, 1, name)
        goesOn(level, state, 0, name)
      }
})
test('landing on a handle from a jump leads to its foot or behind its tip', () => {
  for (const lean of [1, -1])
    for (const direction of [1, -1])
      for (let start = 20; start < 280; start += 7)
        for (const hold of [20, 60, 120]) {
          const level = withLever(lean)
          const state = begin(level)
          const [jumper] = state.players
          jumper.left = pivot - direction * start
          const keys = towards(direction)
          const name = `lean ${lean}, from ${-direction * start}, holding ${hold}`
          run(level, state, 1, [keys | jump, 0])
          run(level, state, hold, [keys, 0])
          run(level, state, 200)
          goesOn(level, state, 0, name)
        }
})

// One walker pushes the lever to and fro, from either side.
function throwsBothWays(level, name, room = 50) {
  const state = begin(level)
  const [walker] = state.players
  // Start beyond the tip, as far out as the stone allows.
  const [{ rest }] = level.pads
  walker.left = pivot + rest * room
  for (const direction of [-rest, rest, -rest, rest]) {
    const { latches } = state
    for (let tick = 0; tick < 400 && state.levers[0] !== direction; tick++)
      advance(level, state, [towards(direction), 0])
    run(level, state, leverDuration, [towards(direction), 0])
    assert.notEqual(state.latches, latches, `${name}: no throw to ${direction} from ${walker.left}`)
    // Walk on to the far side, where there is room over the handle, for the next push.
    run(level, state, 140, [towards(direction), 0])
    assert.ok(walker.grounded && walker.top === 640)
  }
}
test('under a low ceiling a lever can still be thrown from both sides', () => {
  for (const rest of [1, -1])
    for (let room = actorHeight + 1; room < 130; room += 3) {
      const roof = { left: 300, top: 640 - room - 40, width: 600, depth: 40 }
      const level = withLever(rest, { floors: [ground, roof] })
      const climbs = room >= actorHeight + handleRise
      for (const lean of [1, -1]) assert.equal(climbable(level, level.pads[0], lean), climbs, String(room))
      throwsBothWays(level, `rest ${rest}, room ${room}`)
    }
})
test('nobody slips past a lever while the partner is pushing it', () => {
  for (let wait = 0; wait < 60; wait += 4)
    for (const hold of [6, 14, 18, 26, 60]) {
      const level = withLever(1)
      const state = begin(level)
      const [driver, walker] = state.players
      Object.assign(driver, { left: pivot + 55 })
      Object.assign(walker, { left: pivot - 60 })
      let highest = 640
      for (let tick = 0; tick < 240 && walker.left < pivot + 26; tick++) {
        advance(level, state, [tick >= wait && tick < wait + hold ? left : 0, right])
        if (walker.left > pivot) highest = Math.min(highest, walker.top)
      }
      // Whoever got to the other side either climbed the handle or pushed it over.
      const thrown = state.latches !== begin(level).latches
      if (walker.left >= pivot + 26)
        assert.ok(highest < 625 || thrown, `${wait} ${hold}: passed at ${highest}`)
    }
})
test('a hanging gate stops the head of whoever climbs a handle beneath it', () => {
  const gate = { left: pivot, top: 580, channel: 1, length: 60 }
  const level = withLever(1, { gates: [gate] })
  const state = begin(level)
  const [walker] = state.players
  Object.assign(walker, { left: pivot - 100 })
  run(level, state, 300, [right, 0], () => {
    if (Math.abs(walker.left - pivot) < 16 + actorRadius)
      assert.ok(walker.top - actorHeight >= 579.9, 'head at ' + (walker.top - actorHeight))
  })
})
test('someone idle between two slopes comes to rest at the bottom', () => {
  const ramps = [
    { left: 400, top: 540, width: 100, end: 610 },
    { left: 500, top: 610, width: 100, end: 540 },
  ]
  const level = scene({ ramps })
  const state = begin(level)
  const [walker] = state.players
  Object.assign(walker, { left: 480, top: 596, grounded: true })
  run(level, state, 900)
  let from = walker.left
  let to = walker.left
  run(level, state, 120, [0, 0], () => {
    from = Math.min(from, walker.left)
    to = Math.max(to, walker.left)
  })
  assert.ok(to - from < 6, 'still swings over ' + (to - from))
})
test('beside a wall a lever can still be thrown from both sides', () => {
  for (const rest of [1, -1])
    for (const side of [1, -1])
      for (let gap = 14; gap < 110; gap += 1.5) {
        const wall = { left: side > 0 ? pivot + gap : pivot - gap - 40, top: 440, width: 40, depth: 200 }
        const level = withLever(rest, { floors: [ground, wall] })
        const room = side === rest ? Math.min(50, gap - actorRadius) : 50
        throwsBothWays(level, `rest ${rest}, wall ${side * gap}`, room)
      }
})

test('the page predicts slopes, crates and levers exactly as the server moves them', () => {
  let seed = 7
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
  const level = scene({
    pads: [lever(1), { ...lever(-1), left: 760, channel: 1 }],
    floors: [ground, { left: 200, top: 580, width: 150, depth: 60 }],
    ramps: [
      { left: 350, top: 580, width: 90, end: 640 },
      { left: 140, top: 640, width: 60, end: 580 },
    ],
    crates: [{ left: 390, top: 610 }],
  })
  const send = (state) => JSON.parse(JSON.stringify(state))
  let throws = 0
  let climbs = 0
  for (let round = 0; round < 24; round++) {
    const state = begin(level)
    state.players[0].left = 450 + random() * 400
    state.players[1].left = 450 + random() * 400
    const keys = [0, 0]
    let page = send(state)
    for (let tick = 0; tick < 600; tick++) {
      for (const role of [0, 1])
        if (random() < 0.03)
          keys[role] = [left, right, left | jump, right | jump, 0][Math.floor(random() * 5)]
      const { latches } = state
      // The partner's keys are known from the last snapshot.
      const own = round % 2
      page.players[1 - own].keys = keys[1 - own]
      predict(level, page, own, keys[own])
      advance(level, state, keys)
      assert.equal(JSON.stringify(page), JSON.stringify(state), `round ${round}, tick ${tick}`)
      if (tick % 9 === 0) page = send(state)
      if (state.latches !== latches) throws++
      const rests = handles(level, state)
      climbs += state.players.some(
        ({ left: at, grounded, grade }) =>
          grounded && grade && rests.some((handle) => at > handle.left && at < handle.left + handle.width),
      )
    }
  }
  assert.ok(throws > 10 && climbs > 200, `${throws} throws, ${climbs} ticks on a handle`)
})

test('a head that glides down a sloped ceiling stays below it where the next piece begins', () => {
  const ramps = [
    { left: 520, top: 440, width: 40, end: 470, ceiling: true },
    { left: 560, top: 470, width: 60, end: 520, ceiling: true },
  ]
  const mirrored = ({ left: start, top, width, end }) => ({
    left: 1200 - start - width,
    top: end,
    width,
    end: top,
    ceiling: true,
  })
  for (const side of [1, -1]) {
    const pieces = side > 0 ? ramps : ramps.map(mirrored)
    const level = scene({ ramps: pieces })
    for (let start = 521; start < 548; start++)
      for (let gap = 0; gap < 4; gap += 0.5) {
        const state = begin(level)
        const [actor] = state.players
        const position = side > 0 ? start : 1200 - start
        const roof = rampUnderside(pieces[0], position, actorRadius)
        Object.assign(actor, { left: position, top: roof + actorHeight + gap, grounded: false, grace: 0 })
        actor.horizontal = side * speed
        run(level, state, 40, [towards(side), 0], () => {
          for (const ramp of pieces) {
            const beside =
              actor.left + actorRadius <= ramp.left || actor.left - actorRadius >= ramp.left + ramp.width
            const depth = rampUnderside(ramp, actor.left, actorRadius) - actor.top + actorHeight
            assert.ok(beside || depth < 0.02, 'head ' + depth + ' inside the ceiling from ' + start)
          }
        })
      }
  }
})

// The box of the body and the triangle of stone at the end of a ledge must not pass through each other.
test('nobody falls or walks through the tip of a slope that ends in mid-air', () => {
  const stone = { left: 640, top: 500, width: 180, depth: 20 }
  const wedges = [
    [24, 1],
    [28, 1],
    [58, 1],
    [24, -1],
    [28, -1],
  ].map(([width, side]) =>
    side > 0
      ? { left: stone.left - width, top: 520, width, end: 500 }
      : { left: stone.left + stone.width, top: 500, width, end: 520 },
  )
  let landings = 0
  for (const ramp of wedges)
    for (const low of [570, 640]) {
      const side = ramp.top > ramp.end ? 1 : -1
      const tip = side > 0 ? ramp.left : ramp.left + ramp.width
      const slab = { left: tip - side * 60 - 100, top: low, width: 200, depth: 20 }
      const level = scene({ floors: [{ ...ground, top: 660, depth: 20 }, slab, stone], ramps: [ramp] })
      for (let start = 4; start < 90; start += 3)
        for (const hold of [8, 20, 40, 120]) {
          const state = begin(level)
          const [jumper] = state.players
          Object.assign(jumper, { left: tip - side * start, top: low })
          const name = `${ramp.width} ${side}, ${low}, from ${start}, holding ${hold}`
          for (let tick = 0; tick < 170; tick++) {
            advance(level, state, [(tick < hold ? towards(side) : 0) | (tick < 3 ? jump : 0), 0])
            const inward = (jumper.left - tip) * side
            const beside = inward > -actorRadius + 0.01 && inward < ramp.width
            const surface = 520 - (inward * 20) / ramp.width
            const through = beside && jumper.top > surface + 0.02 && jumper.top - actorHeight < 519.98
            assert.ok(!through, `${name}: ${jumper.left},${jumper.top}`)
            if (beside && jumper.grounded && jumper.top < 535) landings++
          }
        }
    }
  assert.ok(landings > 500)
})

test('a swinging plank that comes down on a head does not press anybody into the slope below', () => {
  const ramp = { left: 458, top: 199, width: 29, end: 221 }
  const level = scene({
    floors: [
      ground,
      { left: 294, top: 199, width: 164, depth: 48 },
      { left: 425, top: 221, width: 62, depth: 27 },
    ],
    ramps: [ramp],
    swings: [{ top: 36, center: 376, width: 107, drop: 127, start: 0, limit: 0.35 }],
  })
  const surface = (spot) => ramp.top + ((ramp.end - ramp.top) * (spot - ramp.left)) / ramp.width
  let touches = 0
  for (const keys of [0, left, right])
    for (let start = 460; start <= 486; start += 2)
      for (let angle = 0.3; angle <= 0.7; angle += 0.04)
        for (const tilt of [-0.35, 0, 0.35]) {
          const state = begin(level)
          const [player] = state.players
          Object.assign(player, { left: start, top: surface(start), grounded: true })
          Object.assign(state.swings[0], { angle, tilt, velocity: -0.005 })
          for (let tick = 0; tick < 60; tick++) {
            advance(level, state, [keys, 0])
            if (player.left <= ramp.left || player.left >= ramp.left + ramp.width) continue
            touches++
            const depth = player.top - surface(player.left)
            assert.ok(
              depth < 0.02 || player.top - actorHeight > 221,
              `${keys} ${start} ${angle} ${tilt}: ${depth}`,
            )
          }
        }
  assert.ok(touches > 5000)
})
