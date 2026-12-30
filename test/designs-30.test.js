// The thirtieth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance, actorHeight } from '../public/physics.js'
import { plankCorners, platformDepth, turnedDeck } from '../public/machines.js'
import { design, player } from './play.js'

const [purple, green, blue, white] = [1, 2, 4, 5]
const gate = 1 << green
const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])

const has = ({ state }, index) => state.found & (1 << index)

// Both players at the same time. Each part is rehearsed alone from the present moment on.
function together(level, play, fire, water) {
  const [fireInputs, waterInputs] = [fire, water].map((part) => {
    const rehearsal = player(level)
    Object.assign(rehearsal.state, structuredClone(play.state))
    part(rehearsal)
    return rehearsal.inputs
  })
  for (let time = 0; time < Math.max(fireInputs.length, waterInputs.length); time++)
    play.tick([fireInputs[time]?.[0] || 0, waterInputs[time]?.[1] || 0])
}

// Water walks over the own pool and climbs to the purple button. The slab comes down onto the poison.
function waterToPurpleButton({ state, until, leap }) {
  until(1, 1, (actor) => actor.left < 512)
  leap(1, -1, [330, 408, 232, 50], true)
  until(1, 1, (actor) => actor.left < 28)
  leap(1, 1, [62, 156, 134, 27])
  until(1, 2, (actor) => actor.left > 110)
  leap(1, -1, [0, 94, 60, 17], true)
  until(1, 1, (actor) => actor.left < 42)
  until(1, 0, () => state.platforms[0].offset === 68)
}
// Fire goes round over the right side up to the poison.
function fireToBridge({ until, leap }) {
  until(0, 2, (actor) => actor.left > 560)
  leap(0, 1, [624, 735, 200, 46], true)
  until(0, 2, (actor) => actor.left > 850)
  leap(0, -1, [692, 797, 68, 27], true)
}
// The green lever is pushed from the left, on the way back to the island.
function fireToGreenLever({ state, until, go }) {
  until(0, 1, (actor) => actor.left < 345)
  until(0, 2, () => state.active & gate)
  until(0, 2, (actor) => actor.top === 309)
  go(0, 580)
}
function waterToLeftGem(play) {
  const { until, leap } = play
  until(1, 2, (actor) => actor.left > 350)
  leap(1, 1, [469, 690, 309, 23], true)
  until(1, 1, (actor) => actor.left < 530)
  leap(1, -1, [300, 403, 383, 23], true)
  until(1, 1, (actor) => actor.left < 340)
  leap(1, -1, [180, 285, 335, 45], true)
  until(1, 1, () => has(play, 3))
}
function waterToBlueButton(play) {
  const { until, leap } = play
  until(1, 2, (actor) => actor.left > 384)
  leap(1, 1, [469, 690, 309, 23], true)
  until(1, 2, (actor) => actor.left > 650)
  leap(1, 1, [766, 860, 383, 24], true)
  until(1, 2, (actor) => actor.left > 912)
  leap(1, 1, [1038, 1110, 383, 8], true)
  until(1, 2, (actor) => actor.top === 484)
  until(1, 1, (actor) => actor.left < 900)
  assert.ok(has(play, 6))
}
function fireToRightGems(play) {
  const { until, leap } = play
  until(0, 2, (actor) => actor.left > 655)
  leap(0, 1, [766, 834, 232, 47], true)
  until(0, 2, (actor) => actor.left > 1150)
  leap(0, -1, [1061, 1132, 151, 21], true)
  until(0, 2, (actor) => actor.left > 1110)
  leap(0, -1, [1022, 1092, 56, 26])
  until(0, 1, () => has(play, 1))
  until(0, 2, (actor) => actor.top === 232)
  until(0, 1, (actor) => actor.left < 700 && actor.grounded)
  until(0, 2, () => has(play, 4))
}
// Down the shaft on the left to the ground and from there up to the lift.
function fireToLift(play) {
  const { until, leap } = play
  until(0, 1, (actor) => actor.left < 794)
  leap(0, -1, [469, 697, 309, 23], true)
  until(0, 1, (actor) => actor.left < 530)
  leap(0, -1, [300, 403, 383, 23], true)
  until(0, 1, (actor) => actor.left < 340)
  leap(0, -1, [180, 285, 335, 45], true)
  until(0, 1, () => has(play, 2))
  until(0, 1, (actor) => actor.top === 668)
  leap(0, 1, [51, 102, 605, 18], true)
  until(0, 2, (actor) => actor.left > 190)
}
function fireToWhiteLever({ state, until }) {
  until(0, 2, (actor) => actor.left > 375)
  until(0, 1, () => state.active & (1 << white))
  until(0, 2, (actor) => actor.top > 560 && actor.grounded)
}
// Water comes back over the lava and falls through the right gate.
function waterToRightGate({ until, leap }) {
  until(1, 2, (actor) => actor.left > 1183)
  leap(1, -1, [1040, 1127, 383, 23])
  until(1, 1, (actor) => actor.left < 1078)
  leap(1, -1, [880, 950, 383, 22], true)
  until(1, 1, (actor) => actor.left < 620)
}
function waterToDoor(play) {
  const { until, leap } = play
  until(1, 2, (actor) => actor.top === 668)
  until(1, 2, () => has(play, 8))
  until(1, 1, (actor) => actor.left < 812)
  leap(1, -1, [763, 800, 645, 23], true)
  leap(1, -1, [664, 762, 628, 25], true)
  until(1, 1, () => has(play, 7))
  until(1, 1, (actor) => actor.left < 590)
  leap(1, -1, [530, 567, 645, 23], true)
  leap(1, -1, [438, 531, 602, 25], true)
  until(1, 1, (actor) => actor.left < 343)
}
function fireToDoor({ state, until, leap }) {
  until(0, 2, (actor) => actor.left > 610)
  leap(0, 1, [632, 667, 645, 24], true)
  leap(0, 1, [664, 762, 628, 25], true)
  until(0, 2, (actor) => actor.left > 850)
  leap(0, 1, [888, 984, 645, 18], true)
  until(0, 2, (actor) => actor.left > 1086 || state.finishedAt)
}

test('design 30 can be finished with every gem', () => {
  const level = design(30)
  assert.deepEqual(validate(level), [])
  const play = player(level)
  const { state, until } = play
  together(level, play, fireToBridge, waterToPurpleButton)
  // Water keeps the slab down until Fire is on the other side.
  until(0, 1, (actor) => actor.left < 425)
  assert.ok(has(play, 0))
  together(level, play, fireToGreenLever, waterToLeftGem)
  assert.equal(state.active, gate)
  const fireParts = (part) => [fireToRightGems, fireToLift].forEach((step) => step(part))
  together(level, play, fireParts, waterToBlueButton)
  // Water presses the blue button once Fire stands on the lift. From up there Fire gets to the white lever.
  assert.equal(state.platforms[1].offset, 0)
  until(1, 1, (actor) => actor.left < 853)
  until(0, 0, (actor) => actor.top === 470)
  assert.ok(has(play, 5))
  until(0, 2, (actor) => actor.left > 260)
  together(level, play, fireToWhiteLever, waterToRightGate)
  together(level, play, fireToDoor, waterToDoor)
  play.finish()
  assert.equal(state.rank, 'A', 'after ' + state.finishedAt / 60 + ' seconds')
})

// Someone who simply holds the arrow key and jumps at one place. Returns where they come down, or nothing if they die.
function jump(level, role, direction, [left, top], from, { active = gate, ...later } = {}) {
  const state = begin(level)
  state.latches = active
  // What the levers have turned lies in its place already.
  state.gates = level.gates.map(({ channel }) => Number(!!(active & (1 << channel))))
  Object.assign(state.players[1 - role], { left: level.exits[1 - role].left, top: 668 })
  const actor = Object.assign(state.players[role], { left, top })
  const steer = direction > 0 ? 2 : 1
  const { hold = 999, then = 0 } = later
  let since = 0
  for (let time = 0; time < 700; time++) {
    const starts = !since && actor.grounded && (actor.left - from) * direction >= 0
    if (starts || since) since++
    press(level, state, role, (since > hold ? then : steer) | (starts ? 4 : 0))
    if (state.dead >= 0) return
    if (since > 4 && actor.grounded) return actor
  }
  assert.fail('no landing for ' + from)
}

test('every jump that the way through design 30 needs works from many places with the key held down', () => {
  const level = design(30)
  const right = [560, 309]
  const left = [600, 309]
  const jumps = [
    ['Water from the island to the left floor', 1, -1, left, 495, 12, [320, 411, 278]],
    ['Water to the step', 1, 1, [16, 232], 26, 8, [62, 156, 160]],
    ['Water to the purple button', 1, -1, [156, 134], 141, 12, [0, 94, 60]],
    ['Water back to the island', 1, 1, [330, 232], 374, 12, [469, 697, 331]],
    ['Fire to the slope on the right', 0, 1, right, 586, 12, [624, 735, 245]],
    ['Fire up to the poison', 0, -1, [950, 152], 846, 12, [692, 797, 94]],
    ['Fire to the right floor', 0, 1, right, 684, 12, [765, 1057, 278]],
    ['Fire to the foot of the gem room', 0, -1, [1184, 232], 1170, 12, [1025, 1132, 172]],
    ['Fire into the gem room', 0, -1, [1130, 170], 1121, 9, [1022, 1092, 82]],
    ['Water to the lower right', 1, 1, right, 654, 12, [766, 861, 406]],
    ['Water over the lava', 1, 1, [900, 383], 931, 12, [1038, 1127, 406]],
    ['Water up from the blue button', 1, -1, [1184, 484], 1173, 11, [1038, 1127, 406]],
    ['Water back over the lava', 1, -1, [1110, 383], 1060, 12, [840, 950, 383]],
    ['Water to the lower left', 1, -1, left, 479, 9, [240, 404, 406]],
    ['Water from the lower left to the island', 1, 1, [350, 383], 391, 9, [469, 697, 331]],
    ['Fire from the lower right to the island', 0, -1, [850, 383], 783, 12, [469, 697, 331]],
  ]
  for (const [name, role, direction, start, from, spread, [first, last, lowest]] of jumps)
    for (let offset = -spread; offset <= spread; offset += 3) {
      const actor = jump(level, role, direction, start, from + offset)
      assert.ok(actor, name + ' dies from ' + (from + offset))
      assert.ok(
        actor.left > first - 12 && actor.left < last + 12 && actor.top <= lowest + 0.01,
        name + ' from ' + (from + offset) + ' ends at ' + actor.left + ',' + actor.top,
      )
    }
})

// Jumps from everywhere on a stretch, to one side or with a turn in the air.
function* scatter(level, role, spots, options) {
  for (const [left, top] of spots)
    for (const direction of [-1, 1])
      for (const [hold, then] of [[999], [12, 0], [12, direction > 0 ? 1 : 2], [30, direction > 0 ? 1 : 2]]) {
        const actor = jump(level, role, direction, [left, top], left, { ...options, hold, then })
        if (actor) yield actor
      }
}
const stretch = (from, to, height, step = 12) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (item, index) => {
    const left = from + index * step
    return [left, typeof height === 'function' ? height(left) : height]
  })

test('nobody gets to the levers and buttons of design 30 without the partner', () => {
  const level = design(30)
  const slope = (left) => 245 - ((left - 624) * 93) / 111
  const checks = [
    // The green lever lies behind the poison.
    [
      0,
      [...stretch(642, 734, slope), ...stretch(500, 660, 309, 20)],
      ({ left, top }) => left < 560 && top < 200,
    ],
    [0, stretch(694, 764, 68), ({ left, top }) => left < 640 && top < 100],
    [
      1,
      [...stretch(642, 734, slope), ...stretch(500, 660, 309, 20)],
      ({ left, top }) => left < 560 && top < 200,
    ],
    // Fire comes neither over the pool on the left nor over the one in front of the blue button.
    [0, stretch(314, 356, 232, 6), ({ left, top }) => left < 200 && top < 240],
    [0, stretch(1164, 1184, 484, 4), ({ left, top }) => left < 992 && top > 420],
    // Without the lift the wall in front of the white lever is too high.
    [0, stretch(136, 231, 585), ({ left, top }) => left > 231 && top < 560],
    [1, stretch(136, 231, 585), ({ left, top }) => left > 231 && top < 560],
  ]
  for (const [role, spots, beyond] of checks) {
    let landings = 0
    for (const actor of scatter(level, role, spots, { active: 0 })) {
      landings++
      assert.ok(!beyond(actor), 'player ' + role + ' came to ' + actor.left + ',' + actor.top)
    }
    assert.ok(landings > 0)
  }
  // The green gate and the bump below it close the way for walkers and jumpers alike.
  for (const actor of scatter(level, 1, stretch(796, 850, 383), { active: 0 })) assert.ok(actor.left < 866)
})

test('the bridge of design 30 waits below the ceiling when Water lets go too early, and Fire gets off on both sides', () => {
  const level = design(30)
  for (const [keys, arrived] of [
    [1, ({ left }) => left < 425],
    [2, ({ left }) => left > 709],
  ]) {
    const { state, until, wait } = player(level)
    const [fire, water] = state.players
    Object.assign(fire, { left: 720, top: 68 })
    Object.assign(water, { left: 41, top: 60 })
    wait(160)
    assert.equal(state.platforms[0].offset, 68)
    until(0, 1, (actor) => actor.left < 560)
    until(1, 2, (actor) => actor.left > 100)
    wait(120)
    assert.ok(fire.top >= actorHeight && fire.grounded)
    until(0, keys, arrived)
    wait(120)
    assert.equal(state.platforms[0].offset, 0)
    assert.ok(fire.grounded && state.dead < 0)
  }
})

test('Fire may wait right at the edge of the poison in design 30 without holding up the bridge', () => {
  for (const [left, keys, far] of [
    [693, 1, ({ left }) => left < 430],
    [441, 2, ({ left }) => left > 704],
  ]) {
    const { state, until, wait } = player(design(30))
    Object.assign(state.players[0], { left, top: 68 })
    Object.assign(state.players[1], { left: 41, top: 60 })
    wait(160)
    assert.equal(state.platforms[0].offset, 68)
    until(0, keys, far)
    assert.equal(state.players[0].top, 68)
  }
})

test('nobody jumps from the low end of the right slope of design 30 over to the green lever', () => {
  const level = design(30)
  for (const role of [0, 1])
    for (let from = 700; from >= 598; from -= from > 650 ? 8 : 2)
      for (const [hold, rest, then] of [[999], [0, 15, 1], [8, 0, 2], [8, 24, 2], [14, 12, 1], [20, 0, 2]]) {
        const { state, press } = player(level)
        const actor = Object.assign(state.players[role], { left: 715, top: 169 })
        let since = 0
        for (let time = 0; time < 300 && !(since > 6 && actor.grounded); time++) {
          const starts = !since && actor.left <= from
          if (starts || since) since++
          press(role, (since <= hold ? 1 : since <= hold + rest ? 0 : then) | (starts ? 4 : 0))
          if (!since && actor.top > 300) break
        }
        const place = 'player ' + role + ' from ' + from + ' came to ' + actor.left + ',' + actor.top
        // Neither onto the ledge with the lever nor onto the hook, from where it is a short hop.
        assert.ok(actor.left > 620 || actor.top > 240, place)
        assert.ok(actor.left > 668 || actor.top > 153, place)
      }
})

test('whoever goes down the left shaft of design 30 gets out at the bottom on the right, not back up', () => {
  const level = design(30)
  for (const role of [0, 1]) {
    // From the ground up to the floor with the lift, over a stretch of ticks that ordinary people hit.
    let row = 0
    let longest = 0
    for (let start = 0; start < 56; start++) {
      const { state, press } = player(design(30))
      const actor = Object.assign(state.players[role], { left: 13, top: 668 })
      for (let time = 0; time < start + 120; time++)
        press(role, 2 | (time >= start && time < start + 12 ? 4 : 0))
      row = actor.grounded && actor.left > 77 && actor.top <= 605.01 ? row + 1 : 0
      longest = Math.max(longest, row)
    }
    assert.ok(longest >= 12, 'only ' + longest + ' ticks to get out of the shaft')
    // Nothing in the shaft is low enough to climb up again.
    let landings = 0
    for (const actor of scatter(level, role, [...stretch(13, 37, 668, 4), ...stretch(80, 130, 605)], {
      active: 0,
    })) {
      landings++
      assert.ok(actor.top > 560, 'player ' + role + ' came to ' + actor.left + ',' + actor.top)
    }
    assert.ok(landings > 0)
  }
})

test('the hollow in the middle of design 30 lets both players out again while the white gate is shut', () => {
  const start = { left: 640, top: 534 }
  const level = design(30)
  {
    const { state, until, leap } = player(level)
    Object.assign(state.players[0], start)
    until(0, 1, ({ left }) => left < 566)
    leap(0, -1, [496, 540, 436], true)
    until(0, 1, ({ left }) => left < 418)
    leap(0, -1, [340, 416, 383, 23], true)
  }
  {
    const { state, until, leap } = player(level)
    Object.assign(state.players[1], start)
    until(1, 1, ({ left }) => left < 560)
    leap(1, 1, [625, 760, 436, 21])
    until(1, 2, ({ left }) => left > 752)
    leap(1, 1, [766, 861, 383, 23], true)
  }
})

test('whoever jumps onto the hook below the poison of design 30 stops under the slab and gets down again', () => {
  const { state, tick, until } = player(design(30))
  const fire = Object.assign(state.players[0], { left: 611, top: 147 })
  for (let time = 0; time < 120; time++) tick([2, 0])
  assert.ok(fire.grounded && fire.top - actorHeight > 94 - 0.01)
  // One step to the left past the tip leads down onto the island.
  until(0, 1, ({ left }) => left < 594)
  until(0, 0, ({ top }) => top === 309)
})

test('the lift of design 30 does not crush whoever stands below it', () => {
  const level = design(30)
  const { state, until, wait } = player(level)
  const [fire, water] = state.players
  Object.assign(water, { left: 853, top: 534 })
  Object.assign(fire, { left: 80, top: 605 })
  wait(160)
  assert.equal(state.platforms[1].offset, -115)
  until(0, 2, ({ left }) => left > 195)
  until(1, 2, ({ left }) => left > 920)
  wait(120)
  assert.equal(fire.top, 585)
  assert.ok(state.platforms[1].offset < -60)
  until(0, 1, ({ left }) => left < 130)
  wait(120)
  assert.equal(state.platforms[1].offset, 0)
  until(0, 2, ({ left }) => left > 195)
  until(1, 1, ({ left }) => left < 853)
  until(0, 0, ({ top }) => top === 470)
  assert.equal(level.platforms[1].channel, blue)
  assert.equal(level.platforms[0].channel, purple)
})

test('the three gates of design 30 turn anticlockwise and fill the gap beside them', () => {
  const level = design(30)
  // The gap: from the outer edge of the hanging gate to the stone on the right, right below the stone above.
  const gaps = [
    [861, 960, 256],
    [405, 508, 455],
    [664, 766, 457],
  ]
  assert.deepEqual(
    level.gates.map(({ channel }) => channel),
    [green, white, white],
  )
  for (const [index, [from, to, ceiling]] of gaps.entries()) {
    const gate = level.gates[index]
    assert.ok(gate.turns && !gate.slant)
    const { left, top, width } = turnedDeck(gate)
    assert.deepEqual([left, left + width, top], [from, to, ceiling])
    const stoneAt = (across, down) =>
      level.floors.some(
        (floor) =>
          across > floor.left &&
          across < floor.left + floor.width &&
          down > floor.top &&
          down < floor.top + floor.depth,
      )
    for (let across = from + 1; across < to; across += 4) {
      assert.ok(stoneAt(across, ceiling - 1), 'no stone above ' + across)
      for (let down = ceiling + 1; down < ceiling + platformDepth; down += 4)
        assert.ok(!stoneAt(across, down), 'stone in the gap at ' + across + ',' + down)
    }
    assert.ok(stoneAt(to + 1, ceiling + platformDepth / 2))
    // The lower end comes out on the right and rises from there on.
    const ends = [0, 0.25, 0.5, 0.75, 1].map((amount) => plankCorners(gate, amount)[2])
    for (let step = 1; step < ends.length; step++)
      assert.ok(ends[step][0] > ends[step - 1][0] && ends[step][1] < ends[step - 1][1])
  }
})

test('the turning gates of design 30 wedge in nobody who jumps below them or leans against them', () => {
  const lever = 1 << white
  // From the tops of the two hills below, at any moment while the partner throws the white lever.
  for (const [index, spots, top] of [
    [1, [470, 486, 502], 578],
    [2, [700, 716, 732], 604],
  ])
    for (const left of spots)
      for (let delay = 0; delay <= 40; delay += 8)
        for (const keys of [4, 5, 6]) {
          const { state, tick } = player(design(30))
          Object.assign(state.players[0], { left: 1130, top: 232 })
          Object.assign(state.players[1], { left, top })
          for (let time = 0; time < 200; time++) {
            if (time === delay) state.latches ^= lever
            tick([0, time < 60 ? keys : 0])
          }
          assert.equal(state.gates[index], 1, 'from ' + left + ' after ' + delay + ' with ' + keys)
        }
  // Water comes back from the lava, and the green gate is shut. It pushes Water aside, but not into the lava.
  const { state, tick, wait } = player(design(30))
  const water = Object.assign(state.players[1], { left: 930, top: 383 })
  for (let time = 0; time < 60; time++) tick([0, 1])
  assert.ok(water.left < 900, String(water.left))
  state.latches |= gate
  wait(120)
  assert.equal(state.gates[0], 1)
  assert.ok(water.left < 940 && water.top === 383, water.left + ',' + water.top)
})
