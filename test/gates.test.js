// Gates of their own length, also hanging beside a wall, and the fifth signal colour.
import test from 'node:test'
import assert from 'node:assert/strict'
import { levels } from './first-levels.js'
import { begin, advance, predict, gateLength as gameLength } from '../public/physics.js'
import { gateEdges, gateLeft, meetPlank, sidewind } from '../public/machines.js'
import { normalize, validate, gateLength, channels } from '../admin/model.js'
import { bounds, handles, resize } from '../admin/geometry.js'

const floor = (left, top, width, depth) => ({ left, top, width, depth })
const course = (details) =>
  normalize(
    {
      name: 'Deneme',
      par: 60,
      floors: [floor(0, 600, 1200, 80)],
      gems: [{ left: 60, top: 560, role: 2 }],
      exits: [
        { left: 40, top: 600 },
        { left: 100, top: 600 },
      ],
      spawns: [
        { left: 300, top: 600, face: 1 },
        { left: 900, top: 600, face: 1 },
      ],
      ...details,
    },
    { id: 7, kind: 'gem' },
  )
const play = (level, state, keys, ticks) => {
  for (let time = 0; time < ticks; time++) advance(level, state, keys)
}

test('a short gate closes a low doorway and leaves the space above it free', () => {
  assert.equal(gameLength, gateLength)
  const level = course({
    gates: [{ left: 500, top: 600, channel: 4, length: 58 }],
    pads: [{ left: 900, top: 600, channel: 4, lever: false }],
  })
  assert.deepEqual(validate(level), [])
  const state = begin(level)
  state.players[1].left = 1000
  play(level, state, [2, 0], 200)
  assert.equal(state.players[0].left, 500 - 16 - 12)
  // With a run-up it can be jumped.
  play(level, state, [1, 0], 30)
  play(level, state, [2, 0], 5)
  play(level, state, [6, 0], 45)
  assert.ok(state.players[0].left > 484 && state.players[0].top < 542)
  // The fifth colour opens it.
  const again = begin(level)
  play(level, again, [0, 0], 60)
  assert.equal(again.active, 1 << 4)
  assert.equal(again.gates[0], 1)
  play(level, again, [2, 0], 200)
  assert.ok(again.players[0].left > 560)
})

test('a hanging gate holds a ball in a throat until it opens', () => {
  const level = course({
    floors: [floor(0, 600, 1200, 80), floor(400, 500, 200, 100), floor(662, 500, 200, 100)],
    gates: [{ left: 616, top: 560, channel: 0, length: 60 }],
    pads: [{ left: 900, top: 600, channel: 0, lever: false }],
    balls: [{ left: 646, top: 496 }],
  })
  assert.deepEqual(validate(level), [])
  const state = begin(level)
  state.players[1].left = 1000
  play(level, state, [0, 0], 200)
  assert.ok(state.balls[0].top < 512, 'ball at ' + state.balls[0].top)
  state.players[1].left = 900
  play(level, state, [0, 0], 200)
  assert.equal(state.balls[0].top, 600)
  // Closing again it stops above the ball.
  state.players[1].left = 1000
  play(level, state, [0, 0], 60)
  assert.equal(state.gates[0], 0)
  assert.equal(state.balls[0].top, 600)
})

test('the editor keeps, limits and drags the length of a gate', () => {
  const gate = { left: 500, top: 600, channel: 0 }
  const pads = [{ left: 900, top: 600, channel: 0, lever: false }]
  assert.deepEqual(course({ gates: [{ ...gate, length: gateLength }], pads }).gates, [gate])
  for (const length of [39, 139, '60']) assert.throws(() => course({ gates: [{ ...gate, length }], pads }))
  assert.throws(() => course({ gates: [{ ...gate, channel: channels }], pads }))
  // Away from a floor only a short gate beside a wall stays up.
  assert.equal(validate(course({ gates: [{ ...gate, top: 500, length: 60 }], pads })).length, 1)
  // The editor still holds a full length that saving would leave out.
  const wall = floor(516, 300, 100, 300)
  const hanging = (length) => {
    const level = course({ gates: [{ ...gate, top: 500, length: 60 }], pads })
    level.floors.push(wall)
    level.gates[0].length = length
    return validate(level).length
  }
  assert.deepEqual([60, 137, 138].map(hanging), [0, 0, 1])
  const entry = { k: 'gates', i: 0, o: { ...gate } }
  assert.deepEqual(bounds(entry), [477, 449, 46, 151])
  assert.deepEqual(handles(entry), [[500, 462, 'length']])
  resize(entry, gate, 'length', 500, 540)
  assert.equal(entry.o.length, 60)
  assert.deepEqual(bounds(entry), [477, 527, 46, 73])
  resize(entry, gate, 'length', 500, 599)
  assert.equal(entry.o.length, 40)
  assert.ok(levels.every((level) => level.gates.every((item) => item.length === undefined)))
})

test('a hanging gate pushes out a head below it and holds whoever stands on it', () => {
  for (const gap of [20, 30, 44, 46]) {
    const level = course({
      floors: [floor(0, 600, 1200, 80), floor(500, 440, 84, 90)],
      gates: [{ left: 600, top: 600 - gap, channel: 0, length: 60 }],
      pads: [{ left: 200, top: 600, channel: 0, lever: false }],
    })
    assert.deepEqual(validate(level), [])
    const state = begin(level)
    const [holder, walker] = state.players
    holder.left = 200
    walker.left = 700
    play(level, state, [0, 0], 60)
    for (let tick = 0; tick < 200 && walker.left > 607; tick++) advance(level, state, [0, 1])
    play(level, state, [2, 0], 200)
    assert.equal(state.gates[0], 0, 'gap ' + gap)
    assert.equal(walker.left >= 627.9, gap < 45, 'gap ' + gap)
    play(level, state, [2, 4], 40)
    if (gap > 45) assert.ok(walker.top - 45 >= 600 - gap - 0.01)
  }
  const level = course({
    floors: [floor(0, 600, 1200, 80), floor(500, 440, 84, 90)],
    gates: [{ left: 600, top: 500, channel: 0, length: 60 }],
    pads: [{ left: 200, top: 600, channel: 0, lever: false }],
    crates: [{ left: 1000, top: 600 }],
  })
  const state = begin(level)
  Object.assign(state.players[0], { left: 604, top: 400, grounded: false })
  Object.assign(state.crates[0], { left: 610, top: 330, grounded: false })
  play(level, state, [0, 0], 200)
  assert.equal(state.players[0].top, 440)
  state.players[0].left = 900
  state.players[0].top = 600
  play(level, state, [0, 0], 200)
  assert.equal(state.crates[0].top, 440)
})

// A corridor above a doorway: the gate stands in the doorway and, once open, in the corridor.
const twoStoreys = (details = {}) =>
  course({
    floors: [floor(0, 600, 1200, 80), floor(300, 500, 600, 20), floor(300, 420, 600, 20)],
    gates: [{ left: 600, top: 600, channel: 2, length: 80, rises: true }],
    pads: [{ left: 1100, top: 600, channel: 2, lever: false }],
    ...details,
  })
const apart = (level, state) => {
  const [upper, lower] = gateEdges(level.gates[0], state.gates[0])
  for (const { left, top } of state.players) {
    const beside = Math.abs(left - level.gates[0].left) >= 28 - 0.01
    assert.ok(
      beside || top <= upper + 0.01 || top - 45 >= lower - 0.01,
      'inside the gate at ' + left + ',' + top,
    )
  }
}

test('a gate that rises opens its doorway and closes the space above it', () => {
  const level = twoStoreys()
  assert.deepEqual(validate(level), [])
  const walks = (top, open) => {
    const state = begin(level)
    const [walker, holder] = state.players
    holder.left = open ? 1100 : 1000
    play(level, state, [0, 0], 60)
    assert.equal(state.gates[0], open ? 1 : 0)
    Object.assign(walker, { left: 400, top })
    play(level, state, [2, 0], 140)
    apart(level, state)
    return walker.left > 640
  }
  assert.deepEqual([walks(600, false), walks(500, false)], [false, true])
  assert.deepEqual([walks(600, true), walks(500, true)], [true, false])
  // Released, it comes back down and frees the corridor.
  const state = begin(level)
  state.players[1].left = 1100
  play(level, state, [0, 0], 60)
  state.players[1].left = 1000
  play(level, state, [0, 0], 60)
  assert.equal(state.gates[0], 0)
  Object.assign(state.players[0], { left: 400, top: 500 })
  play(level, state, [2, 0], 140)
  assert.ok(state.players[0].left > 640)
})

test('a rising gate pushes whoever stands above it to the nearer side and lifts nobody', () => {
  const push = (level, offset, keys = 0) => {
    const state = begin(level)
    const [walker, holder] = state.players
    holder.left = 1100
    Object.assign(walker, { left: 600 + offset, top: 500 })
    for (let tick = 0; tick < 120; tick++) {
      const { left } = walker
      advance(level, state, [keys, 0])
      apart(level, state)
      assert.ok(Math.abs(walker.left - left) < 4, 'thrown aside at once')
      if (!keys) assert.equal(walker.top, 500)
    }
    assert.equal(state.gates[0], 1, 'stopped at ' + offset)
    return walker.left - 600
  }
  for (const offset of [-26, -12, -3, 3, 12, 26]) {
    assert.ok(push(twoStoreys(), offset) * Math.sign(offset) >= 27.9, 'on the wrong side from ' + offset)
    for (const keys of [1, 2, 4, 5, 6]) push(twoStoreys(), offset, keys)
  }
  const walled = twoStoreys()
  walled.floors.push(floor(616, 440, 40, 60))
  assert.ok(push(walled, 0) <= -27.9)
})

test('whoever lands on a risen gate stands on it and sinks with it', () => {
  const level = twoStoreys({ floors: [floor(0, 600, 1200, 80), floor(300, 500, 600, 20)] })
  const state = begin(level)
  const [rider, holder] = state.players
  holder.left = 1100
  play(level, state, [0, 0], 60)
  Object.assign(rider, { left: 604, top: 380, grounded: false })
  play(level, state, [0, 0], 60)
  assert.equal(rider.top, 440)
  assert.equal(rider.left, 604)
  holder.left = 1000
  for (let tick = 0; tick < 90; tick++) {
    advance(level, state, [0, 0])
    apart(level, state)
  }
  assert.equal(rider.top, 500)
})

test('a crate or a ball above a rising gate holds it, one in the doorway keeps it open', () => {
  for (const goods of [{ crates: [{ left: 590, top: 500 }] }, { balls: [{ left: 600, top: 500 }] }]) {
    const level = twoStoreys(goods)
    const state = begin(level)
    state.players[1].left = 1100
    play(level, state, [0, 0], 120)
    assert.equal(gateEdges(level.gates[0], state.gates[0])[0], 500)
    const [body] = [...state.crates, ...state.balls]
    assert.equal(body.top, 500)
    Object.assign(body, { left: 700 })
    play(level, state, [0, 0], 60)
    assert.equal(state.gates[0], 1)
    // Now it is an upright wall for them.
    Object.assign(state.players[0], { left: 760, top: 500 })
    play(level, state, [1, 0], 200)
    assert.ok(body.left >= 631.9, 'at ' + body.left)
    Object.assign(body, { left: 600, top: 600 })
    state.players[1].left = 1000
    play(level, state, [0, 0], 120)
    assert.ok(state.gates[0] > 0.5, 'shut on the goods')
  }
})

test('a risen gate stops the wind above its doorway and lets it through below', () => {
  const level = twoStoreys({
    fans: [
      { left: 300, top: 440, width: 60, reach: 600, facing: 1 },
      { left: 300, top: 530, width: 70, reach: 600, facing: 1 },
    ],
  })
  const state = begin(level)
  const blows = (feet) => sidewind(level, state, { left: 700 }, feet, 45) > 0
  assert.deepEqual([blows(500), blows(600)], [true, false])
  state.players[1].left = 1100
  play(level, state, [0, 0], 60)
  assert.equal(state.gates[0], 1)
  assert.deepEqual([blows(500), blows(600)], [false, true])
})

test('the page predicts a rising gate as the server moves it', () => {
  const level = twoStoreys()
  const server = begin(level)
  Object.assign(server.players[0], { left: 590, top: 500 })
  server.players[1].left = 1100
  for (let tick = 0; tick < 200; tick++) {
    const page = JSON.parse(JSON.stringify(server))
    const keys = [tick % 50 < 25 ? 2 : 5, 0]
    advance(level, server, keys)
    predict(level, page, 0, keys[0])
    assert.deepEqual(page, JSON.parse(JSON.stringify(server)))
  }
  assert.equal(server.gates[0], 1)
})

// The same two storeys, but the gate stands on the upper one and goes down into the corridor below.
const cellar = (details = {}) =>
  course({
    floors: [floor(0, 600, 1200, 80), floor(300, 500, 600, 20)],
    gates: [{ left: 600, top: 500, channel: 2, length: 80, sinks: true }],
    pads: [{ left: 1100, top: 600, channel: 2, lever: false }],
    ...details,
  })

test('a gate that sinks opens its doorway and closes the space below it', () => {
  const level = cellar()
  assert.deepEqual(validate(level), [])
  const walks = (top, open) => {
    const state = begin(level)
    const [walker, holder] = state.players
    holder.left = open ? 1100 : 1000
    play(level, state, [0, 0], 60)
    assert.equal(state.gates[0], open ? 1 : 0)
    assert.deepEqual(gateEdges(level.gates[0], state.gates[0]), open ? [500, 580] : [420, 500])
    Object.assign(walker, { left: 400, top })
    play(level, state, [2, 0], 140)
    apart(level, state)
    return walker.left > 640
  }
  assert.deepEqual([walks(500, false), walks(600, false)], [false, true])
  assert.deepEqual([walks(500, true), walks(600, true)], [true, false])
})

test('a gate may sink into a pit beside the edge of its floor and then closes the pit like a lid', () => {
  // Doors on the left, a narrow pit, and the hill it was cut into on the right.
  const level = course({
    floors: [floor(0, 600, 1200, 80), floor(200, 420, 258, 100), floor(490, 460, 400, 60)],
    gates: [{ left: 474, top: 420, channel: 2, length: 80, sinks: true }],
    pads: [{ left: 1100, top: 600, channel: 2, lever: false }],
  })
  assert.deepEqual(validate(level), [])
  // Without any floor beside it, there is nothing it could stand at.
  const adrift = { ...level, floors: level.floors.toSpliced(1, 1) }
  assert.equal(validate(adrift).length, 1)
  const state = begin(level)
  const [walker, holder] = state.players
  Object.assign(walker, { left: 400, top: 420 })
  play(level, state, [2, 0], 60)
  assert.ok(walker.left < 460, 'through the closed gate')
  holder.left = 1100
  play(level, state, [0, 0], 60)
  play(level, state, [2, 0], 90)
  assert.ok(walker.left > 500 && walker.top === 460, 'at ' + walker.left + ',' + walker.top)
  // Whoever stands on the lid when it comes up again goes to the nearer side.
  for (const [left, side] of [
    [466, -1],
    [482, 1],
  ]) {
    holder.left = 1100
    play(level, state, [0, 0], 60)
    Object.assign(walker, { left, top: 420, horizontal: 0, velocity: 0, grounded: true })
    play(level, state, [0, 0], 10)
    assert.equal(walker.top, 420)
    holder.left = 1000
    play(level, state, [0, 0], 90)
    assert.equal(state.gates[0], 0)
    assert.ok((walker.left - 474) * side >= 28, 'from ' + left + ' to ' + walker.left)
  }
})

test('a gate that sinks into thick stone closes again from below', () => {
  const level = cellar({
    gates: [{ left: 600, top: 600, channel: 2, sinks: true }],
    floors: [floor(0, 600, 1200, 80)],
  })
  assert.deepEqual(validate(level), [])
  const state = begin(level)
  const [walker, holder] = state.players
  holder.left = 1100
  play(level, state, [0, 0], 60)
  play(level, state, [2, 0], 200)
  assert.ok(walker.left > 640 && walker.top === 600, 'held up at ' + walker.left)
  Object.assign(walker, { left: 400 })
  holder.left = 1000
  let previous = 600
  for (let tick = 0; tick < 60; tick++) {
    advance(level, state, [0, 0])
    const [upper] = gateEdges(level.gates[0], state.gates[0])
    assert.ok(upper <= previous)
    previous = upper
  }
  assert.equal(previous, 600 - gateLength)
  play(level, state, [2, 0], 200)
  assert.equal(walker.left, 600 - 28)
})

test('a sinking gate pushes to the nearer side on its way down and on its way up, and lifts nobody', () => {
  const push = (top, offset, keys = 0, details) => {
    const level = cellar(details)
    const state = begin(level)
    const [walker, holder] = state.players
    const opens = top === 600
    holder.left = opens ? 1000 : 1100
    play(level, state, [0, 0], 60)
    holder.left = opens ? 1100 : 1000
    Object.assign(walker, { left: 600 + offset, top, grounded: true, horizontal: 0, velocity: 0 })
    for (let tick = 0; tick < 160; tick++) {
      const { left } = walker
      advance(level, state, [keys, 0])
      apart(level, state)
      assert.ok(Math.abs(walker.left - left) < 4, 'thrown aside at once')
      if (!keys) assert.equal(walker.top, top)
    }
    assert.equal(state.gates[0], opens ? 1 : 0, 'stopped at ' + offset + ' with ' + keys)
    return walker.left - 600
  }
  for (const top of [600, 500]) {
    for (const offset of [-26, -12, -3, 3, 12, 26]) {
      assert.ok(push(top, offset) * Math.sign(offset) >= 27.9, 'on the wrong side from ' + offset)
      for (const keys of [1, 2]) push(top, offset, keys)
    }
    const floors = [floor(0, 600, 1200, 80), floor(300, 500, 600, 20), floor(616, top - 60, 40, 60)]
    assert.ok(push(top, 0, 0, { floors }) <= -27.9)
  }
})

test('a crate or a ball holds a sinking gate on both ways', () => {
  for (const kind of ['crates', 'balls'])
    for (const top of [600, 500]) {
      const level = cellar({ [kind]: [{ left: 600, top }] })
      const state = begin(level)
      const opens = top === 600
      // Closed at first, the gate would stand on the goods, so they come after it has opened.
      Object.assign(state[kind][0], { left: 760 })
      state.players[1].left = opens ? 1000 : 1100
      play(level, state, [0, 0], 60)
      Object.assign(state[kind][0], { left: 600, top })
      state.players[1].left = opens ? 1100 : 1000
      play(level, state, [0, 0], 120)
      const [upper, lower] = gateEdges(level.gates[0], state.gates[0])
      const size = kind === 'crates' ? 46 : 32
      assert.ok(Math.abs(opens ? lower - (600 - size) : upper - 500) < 0.02, kind + ' ' + top + ': ' + upper)
      assert.equal(state[kind][0].top, top)
    }
})

test('the page predicts a sinking gate as the server moves it', () => {
  const level = cellar()
  const server = begin(level)
  Object.assign(server.players[0], { left: 590, top: 600 })
  for (let tick = 0; tick < 300; tick++) {
    server.players[1].left = tick % 100 < 50 ? 1100 : 1000
    const page = JSON.parse(JSON.stringify(server))
    const keys = [tick % 50 < 25 ? 2 : 5, 0]
    advance(level, server, keys)
    predict(level, page, 0, keys[0])
    assert.deepEqual(page, JSON.parse(JSON.stringify(server)))
  }
})

test('the editor keeps the choice that a gate sinks', () => {
  const gate = { left: 500, top: 600, channel: 0 }
  const pads = [{ left: 900, top: 600, channel: 0, lever: false }]
  const cleaned = (details) => course({ gates: [{ ...gate, ...details }], pads }).gates[0]
  assert.deepEqual(cleaned({ sinks: true }), { ...gate, sinks: true })
  // A gate goes one way only.
  assert.deepEqual(cleaned({ sinks: true, rises: true }), { ...gate, rises: true })
  for (const sinks of [false, 1, 'yes']) assert.deepEqual(cleaned({ sinks }), gate)
})

test('the editor keeps the choice that a gate rises and checks its room', () => {
  const gate = { left: 500, top: 600, channel: 0 }
  const pads = [{ left: 900, top: 600, channel: 0, lever: false }]
  const cleaned = (details) => course({ gates: [{ ...gate, ...details }], pads }).gates[0]
  assert.deepEqual(cleaned({ rises: true }), { ...gate, rises: true })
  assert.deepEqual(cleaned({ rises: true, length: 60 }), { ...gate, length: 60, rises: true })
  for (const rises of [false, 1, 'yes']) assert.deepEqual(cleaned({ rises }), gate)
  const issues = (top) =>
    validate(
      course({
        floors: [floor(0, 600, 1200, 80), floor(400, top, 200, 20)],
        gates: [{ ...gate, top, rises: true }],
        pads,
      }),
    ).map((issue) => issue.message)
  assert.deepEqual(issues(276), [])
  assert.deepEqual(issues(275), ['Geçit yükselince alanın dışına çıkıyor.'])
})

// A doorway with a gate that hangs from the stone above it and turns up to the right.
const doorway = (details = {}) =>
  course({
    gates: [{ left: 600, top: 600, channel: 2, length: 70, turns: true }],
    pads: [{ left: 1100, top: 600, channel: 2, lever: false }],
    ...details,
  })
// A pit that the gate covers once it lies level.
const pit = (details = {}) =>
  course({
    floors: [floor(0, 600, 1200, 80), floor(300, 500, 289, 100), floor(688, 500, 312, 100)],
    gates: [{ left: 600, top: 595, channel: 2, length: 95, turns: true }],
    pads: [{ left: 1100, top: 600, channel: 2, lever: false }],
    ...details,
  })
const holding = { left: 1100, top: 600, face: 1 }

test('a gate that turns closes a doorway and becomes a platform above it', () => {
  const level = doorway({ spawns: [{ left: 500, top: 600, face: 1 }, holding] })
  const state = begin(level)
  const [fire] = state.players
  state.players[1].left = 1000
  play(level, state, [2, 0], 120)
  assert.ok(Math.abs(fire.left - 577) < 0.6, String(fire.left))
  state.players[1].left = 1100
  play(level, state, [0, 0], 120)
  assert.equal(state.gates[0], 1)
  play(level, state, [2, 0], 60)
  assert.ok(fire.left > 660 && fire.top === 600)
})

test('a ball rolls over a turned gate and falls past one that hangs', () => {
  for (const covered of [true, false]) {
    const level = pit({
      balls: [{ left: 780, top: 500 }],
      spawns: [{ left: 810, top: 500, face: -1 }, covered ? holding : { ...holding, left: 1000 }],
    })
    const state = begin(level)
    play(level, state, [0, 0], 120)
    assert.equal(state.gates[0], covered ? 1 : 0)
    play(level, state, [1, 0], 70)
    play(level, state, [0, 0], 250)
    const [ball] = state.balls
    if (covered) assert.ok(ball.top === 500 && ball.left < 620, ball.left + ',' + ball.top)
    else assert.ok(ball.top > 595 && ball.left > 611, ball.left + ',' + ball.top)
  }
})

test('a player, a crate and a ball stand on a turned gate until it falls away under them', () => {
  const level = pit({
    crates: [{ left: 650, top: 600 }],
    balls: [{ left: 800, top: 500 }],
    spawns: [{ left: 620, top: 600, face: 1 }, holding],
  })
  const state = begin(level)
  Object.assign(state.crates[0], { left: 850, top: 500 })
  Object.assign(state.players[0], { left: 950, top: 500 })
  play(level, state, [0, 0], 120)
  assert.equal(state.gates[0], 1)
  Object.assign(state.players[0], { left: 602, top: 500 })
  Object.assign(state.crates[0], { left: 637, top: 500 })
  Object.assign(state.balls[0], { left: 677, top: 500 })
  play(level, state, [0, 0], 120)
  assert.equal(state.players[0].top, 500)
  assert.equal(state.crates[0].top, 500)
  assert.ok(Math.abs(state.balls[0].top - 500) < 0.1)
  state.players[1].left = 1000
  play(level, state, [0, 0], 400)
  assert.ok(state.gates[0] < 1)
  for (const body of [state.crates[0], state.balls[0]]) assert.ok(body.top > 540, JSON.stringify(body))
})

test('a turning gate pushes whoever is in its way and never passes through them', () => {
  for (let left = 624; left <= 676; left += 4)
    for (const keys of [0, 1, 2, 4, 5, 6]) {
      const level = pit({ spawns: [{ left, top: 600, face: 1 }, holding] })
      const state = begin(level)
      const [fire] = state.players
      for (let tick = 0; tick < 260; tick++) {
        advance(level, state, [keys, 0])
        const contact = meetPlank(level.gates[0], state.gates[0], fire, 12, 45)
        assert.ok(!contact || contact.depth < 3, left + ' keys ' + keys + ' depth ' + contact?.depth)
        const inStone = level.floors.some(
          (stone) =>
            fire.left + 11.9 > stone.left &&
            fire.left - 11.9 < stone.left + stone.width &&
            fire.top > stone.top + 0.05 &&
            fire.top - 45 < stone.top + stone.depth,
        )
        assert.ok(!inStone, 'in the stone at ' + fire.left + ',' + fire.top)
      }
    }
})

test('a turning gate swings back for a player it lifts against the stone and then opens after all', () => {
  const level = course({
    floors: [floor(0, 600, 1200, 80), floor(400, 380, 400, 20), floor(691, 400, 40, 120)],
    gates: [{ left: 600, top: 502, channel: 2, length: 102, turns: true }],
    pads: [{ left: 1100, top: 600, channel: 2, lever: false }],
    spawns: [{ left: 676, top: 600, face: 1 }, holding],
  })
  const state = begin(level)
  const [fire] = state.players
  play(level, state, [0, 0], 12)
  Object.assign(fire, { left: 678, top: 452, grounded: false })
  let back = 0
  for (let tick = 0; tick < 200; tick++) {
    const before = state.gates[0]
    advance(level, state, [0, 0])
    if (state.gates[0] < before) back++
  }
  assert.ok(back > 10, 'swung back for ' + back + ' ticks')
  assert.equal(state.gates[0], 1)
  assert.equal(fire.top, 600)
})

test('a turning gate also moves on a snapshot from a server of the previous release', () => {
  const level = doorway({ spawns: [{ left: 500, top: 600, face: 1 }, holding] })
  const state = begin(level)
  delete state.yields
  play(level, state, [0, 0], 120)
  assert.equal(state.gates[0], 1)
})

test('a turning gate moves the same way in prediction and on the server', () => {
  const level = pit({ balls: [{ left: 660, top: 600 }], spawns: [{ left: 630, top: 600, face: 1 }, holding] })
  const [server, client] = [begin(level), begin(level)]
  for (let tick = 0; tick < 240; tick++) {
    const keys = [2, 6, 0, 1][Math.floor(tick / 60)]
    advance(level, server, [keys, 0])
    client.players[1].keys = 0
    predict(level, client, 0, keys)
    assert.deepEqual(client, server)
  }
})

test('a gate with a slant lets a ball roll back over its pin', () => {
  const level = pit({
    balls: [{ left: 780, top: 500 }],
    spawns: [{ left: 900, top: 500, face: -1 }, holding],
  })
  Object.assign(level.gates[0], { slant: 12 })
  const state = begin(level)
  play(level, state, [0, 0], 120)
  Object.assign(state.balls[0], { left: 660, top: 490 })
  play(level, state, [0, 0], 500)
  assert.ok(state.balls[0].left < 600, String(state.balls[0].left))
})

test('the editor keeps a gate that turns with its slant and checks its room', () => {
  const gate = { left: 500, top: 600, channel: 0 }
  const pads = [{ left: 900, top: 600, channel: 0, lever: false }]
  const level = (details) => course({ gates: [{ ...gate, ...details }], pads })
  const cleaned = (details) => level(details).gates[0]
  assert.deepEqual(cleaned({ turns: true }), { ...gate, turns: true })
  assert.deepEqual(cleaned({ turns: true, slant: 8 }), { ...gate, turns: true, slant: 8 })
  assert.deepEqual(cleaned({ turns: true, slant: 0 }), { ...gate, turns: true })
  assert.deepEqual(cleaned({ slant: 8 }), gate)
  assert.deepEqual(cleaned({ sinks: true, turns: true }), { ...gate, sinks: true })
  for (const turns of [false, 1, 'yes']) assert.deepEqual(cleaned({ turns }), gate)
  const messages = (left) => validate(level({ left, turns: true })).map(({ message }) => message)
  assert.ok(!messages(500).includes('Geçit dönünce alanın dışına çıkıyor.'))
  assert.ok(messages(1100).includes('Geçit dönünce alanın dışına çıkıyor.'))
})

// A block of stone that slides 150 pixels along the ground once the lever is thrown.
const sliding = (details = {}, slides = 150) =>
  course({
    gates: [{ left: 500, top: 600, channel: 2, length: 80, slides }],
    pads: [{ left: 1000, top: 600, channel: 2, lever: true, rest: 1 }],
    ...details,
  })
// Throws the lever without anybody walking there, and lets the block run for a while.
const send = (level, state, ticks = 120, keys = [0, 0]) => {
  state.latches ^= 1 << 2
  play(level, state, keys, ticks)
}

test('a gate that slides moves along the ground as one block and comes back', () => {
  for (const slides of [150, -150]) {
    const level = sliding({}, slides)
    assert.deepEqual(validate(level), [])
    const [gate] = level.gates
    const state = begin(level)
    let last = 500
    send(level, state, 0)
    for (let time = 0; time < 120; time++) {
      advance(level, state, [0, 0])
      const spot = gateLeft(gate, state.gates[0])
      assert.ok(Math.abs(spot - last) <= 2.001 && (spot - last) * slides >= 0)
      assert.deepEqual(gateEdges(gate, state.gates[0]), [520, 600])
      last = spot
    }
    assert.equal(last, 500 + slides)
    send(level, state)
    assert.equal(gateLeft(gate, state.gates[0]), 500)
  }
})

test('a sliding block pushes players, crates and balls along, and nobody gets through it', () => {
  for (const slides of [150, -150]) {
    const side = Math.sign(slides)
    for (const keys of [0, 1, 2, 4, 5, 6]) {
      // Too high to be jumped over.
      const level = sliding({ gates: [{ left: 500, top: 600, channel: 2, slides }] }, slides)
      const state = begin(level)
      const [actor] = state.players
      Object.assign(actor, { left: 500 + side * 60, grounded: true })
      send(level, state, 0)
      for (let time = 0; time < 150; time++) {
        advance(level, state, [keys, 0])
        const gap = (actor.left - gateLeft(level.gates[0], state.gates[0])) * side
        assert.ok(gap >= 28 - 0.01, [slides, keys, time, gap].join(' '))
      }
      assert.equal(state.gates[0], 1)
    }
    const goods = {
      crates: [{ left: 500 + side * 60, top: 600 }],
      balls: [{ left: 500 + side * 120, top: 600 }],
    }
    const level = sliding(goods, slides)
    const state = begin(level)
    play(level, state, [0, 0], 30)
    send(level, state, 200)
    assert.equal(state.gates[0], 1)
    assert.ok((state.crates[0].left - 500) * side >= 150 + 16 + 23 - 0.01)
    assert.ok((state.balls[0].left - state.crates[0].left) * side >= 23 + 16 - 0.7)
  }
})

test('a sliding block waits for whoever has no way out, and takes along whoever stands on it', () => {
  const walled = sliding({ floors: [floor(0, 600, 1200, 80), floor(620, 480, 30, 120)] })
  const state = begin(walled)
  Object.assign(state.players[0], { left: 560, grounded: true })
  send(walled, state, 200)
  assert.ok(state.gates[0] > 0.3 && state.gates[0] < 1)
  assert.ok(Math.abs(state.players[0].left - 608) < 2.7, String(state.players[0].left))
  // It goes on as soon as the way is free.
  Object.assign(state.players[0], { left: 300 })
  const open = sliding()
  play(open, state, [0, 0], 120)
  assert.equal(state.gates[0], 1)

  for (const slides of [150, -150]) {
    const level = sliding({ crates: [{ left: 500, top: 520 }] }, slides)
    const ride = begin(level)
    Object.assign(ride.players[0], { left: 505, top: 474, grounded: true })
    play(level, ride, [0, 0], 5)
    send(level, ride)
    assert.ok(Math.abs(ride.crates[0].left - 500 - slides) < 0.01, String(ride.crates[0].left))
    assert.ok(Math.abs(ride.players[0].left - 505 - slides) < 2.5, String(ride.players[0].left))
    assert.equal(ride.players[0].top, 474)
  }
})

test('a sliding block neither swallows a player behind goods nor stops for goods that can move on', () => {
  for (const slides of [150, -150])
    for (const keys of [0, 1, 2])
      for (const kind of ['crates', 'balls'])
        for (const pinned of [true, false]) {
          const side = Math.sign(slides)
          const spots = pinned ? [80] : [80, 135]
          const goods = { [kind]: spots.map((away) => ({ left: 500 + side * away, top: 600 })) }
          const wall = pinned ? [floor(side > 0 ? 610 : 370, 400, 20, 200)] : []
          const gates = [{ left: 500, top: 600, channel: 2, slides }]
          const level = sliding({ ...goods, gates, floors: [floor(0, 600, 1200, 80), ...wall] })
          const state = begin(level)
          const [actor] = state.players
          Object.assign(actor, { left: 500 + side * 30, grounded: true })
          send(level, state, 0)
          for (let time = 0; time < 300; time++) {
            advance(level, state, [keys, 0])
            const gap = (actor.left - gateLeft(level.gates[0], state.gates[0])) * side
            assert.ok(gap >= 28 - 1, [slides, keys, kind, pinned, time, gap].join(' '))
          }
          if (pinned) assert.ok(state.gates[0] < 1)
          else assert.equal(state.gates[0], 1, [slides, keys, kind].join(' '))
        }
})

test('the editor keeps how far a gate slides and checks its room', () => {
  const gate = { left: 500, top: 600, channel: 0 }
  const pads = [{ left: 900, top: 600, channel: 0, lever: false }]
  const level = (details) => course({ gates: [{ ...gate, ...details }], pads })
  const cleaned = (details) => level(details).gates[0]
  assert.deepEqual(cleaned({ slides: -90 }), { ...gate, slides: -90 })
  assert.deepEqual(cleaned({ slides: 0 }), gate)
  assert.deepEqual(cleaned({ turns: true, slides: 90 }), { ...gate, turns: true })
  const messages = (details) => validate(level(details)).map(({ message }) => message)
  assert.deepEqual(messages({ slides: 684 }), [])
  for (const slides of [685, -485, 3])
    assert.ok(messages({ slides }).includes('Geçit kayınca alanın içinde kalmalı.'))
})
