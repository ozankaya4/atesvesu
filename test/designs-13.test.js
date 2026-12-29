// The thirteenth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance, finishDuration } from '../public/physics.js'
import { design, player } from './play.js'

const blue = 1 << 4
const yellow = 1 << 0

// Water wades to the tip of the tongue, slides into the cave and throws the blue lever.
function openShaft({ state, go, leap, until }) {
  until(1, 1, (water) => water.top > 240 && water.grounded)
  until(1, 2, () => state.active & blue)
  // Back over the step at the wall and the tongue to the hill.
  go(1, 180)
  leap(1, -1, [98, 145, 244])
  go(1, 118)
  leap(1, 1, [210, 420, 166], true)
  go(1, 440)
  leap(1, 1, [500, 607, 118])
}
// Over the two lava pools, through the shaft and down to the slab above the poison.
function sinkThroughShaft({ leap, until }) {
  until(1, 2, (water) => water.left > 640)
  leap(1, 1, [728, 780, 154], true)
  leap(1, 1, [830, 877, 154], true)
  until(1, 2, (water) => water.top === 364)
  leap(1, -1, [578, 760, 536], true)
}
// To the stone on the right for the gem there and back up to the slab.
function fetchFromRightStone({ state, leap, until }) {
  leap(1, 1, [858, 942, 632, 12], true)
  until(1, 2, () => state.found & (1 << 11))
  leap(1, -1, [560, 780, 545, 15], true)
  // Its end slopes down to the poison, so keep walking to where it is level.
  until(1, 1, (water) => water.top === 536 && water.grounded)
}
function crossToTheLeft({ go, leap }) {
  leap(1, -1, [376, 444, 582], true)
  leap(1, -1, [240, 282, 531], true)
  leap(1, -1, [14, 116, 604], true)
  go(1, 52)
}
// Fire wades through the lava, climbs over the yellow lever and throws it on the way back.
function openGate({ state, leap, until }) {
  until(0, 2, (fire) => fire.left > 940)
  leap(0, 1, [1050, 1190, 130, 8], true)
  until(0, 2, (fire) => fire.left > 1146 && fire.top === 130)
  until(0, 1, () => state.active & yellow)
  until(0, 1, (fire) => fire.top === 208 && fire.grounded)
  leap(0, -1, [700, 877, 154], true)
  until(0, 1, (fire) => fire.left < 650)
  leap(0, -1, [500, 607, 118], true)
}
// Through the upper room, down at the left wall and over the three pools of Water.
function sinkAtTheWall({ go, leap, until }) {
  leap(0, -1, [380, 429, 86], true)
  until(0, 1, (fire) => fire.top > 200)
  until(0, 2, (fire) => fire.top === 416)
  leap(0, 1, [226, 280, 416], true)
  leap(0, 1, [354, 420, 416], true)
  leap(0, 1, [492, 560, 416], true)
  go(0, 526)
}
function fetchFromMiddle({ state, leap, until }) {
  leap(0, 1, [545, 594, 337])
  leap(0, 1, [644, 760, 325, 15], true)
  until(0, 2, () => state.found & 16)
  until(0, 1, (fire) => fire.left < 672)
  leap(0, -1, [545, 594, 337], true)
  until(0, 1, (fire) => fire.left < 544)
  until(0, 2, (fire) => fire.top === 536)
}
// To the stone on the left for the gem there and back up to the slab.
function fetchFromLeftStone({ state, leap, until }) {
  leap(0, -1, [370, 451, 582, 9], true)
  until(0, 1, () => state.found & (1 << 10))
  leap(0, 1, [545, 760, 545, 15], true)
  until(0, 2, (fire) => fire.top === 536 && fire.grounded)
}
function crossToTheRight({ go, leap }) {
  leap(0, 1, [868, 932, 632], true)
  leap(0, 1, [1010, 1050, 555], true)
  leap(0, 1, [1075, 1190, 485], true)
  go(0, 1144)
}

test('design 13 can be finished with every gem', () => {
  const level = design(13)
  assert.deepEqual(validate(level), [])
  const play = player(level)
  openShaft(play)
  openGate(play)
  sinkThroughShaft(play)
  sinkAtTheWall(play)
  fetchFromMiddle(play)
  // Each has a gem on the stone in front of the door of the other and has to come back from there.
  fetchFromRightStone(play)
  fetchFromLeftStone(play)
  // They pass each other on the slab, each on the way to the door on the other side.
  crossToTheLeft(play)
  crossToTheRight(play)
  play.finish()
})

test('both players of design 13 can be on their way at the same time and stay below par', () => {
  const level = design(13)
  const water = player(level)
  for (const part of [openShaft, sinkThroughShaft, fetchFromRightStone, crossToTheLeft]) part(water)
  const fire = player(level)
  for (const part of [openGate, sinkAtTheWall, fetchFromMiddle, fetchFromLeftStone, crossToTheRight])
    part(fire)
  const state = begin(level)
  const longest = Math.max(fire.inputs.length, water.inputs.length)
  for (let time = 0; time < longest + finishDuration + 60 && !state.rank; time++)
    advance(level, state, [fire.inputs[time]?.[0] || 0, water.inputs[time]?.[1] || 0])
  assert.equal(state.rank, 'A', 'after ' + state.finishedAt / 60 + ' seconds')
  if (process.env.TALK) console.log(state.finishedAt / 60, water.inputs.length / 60, fire.inputs.length / 60)
})

const still = { horizontal: 0, velocity: 0, grounded: true }
const aside = [
  [571, 118],
  [535, 118],
]
// One player anywhere, the other on the hill, the given levers thrown and what they move where it belongs.
function stage(level, role, [left, top], thrown = blue | yellow) {
  const state = begin(level)
  state.latches = thrown
  const on = ({ channel }) => thrown & (1 << channel)
  for (const [index, pad] of level.pads.entries())
    if (on(pad)) state.levers[index] = state.switches[index] = -pad.rest
  for (const [index, deck] of level.platforms.entries())
    if (on(deck)) state.platforms[index].offset = deck.travel
  for (const [index, gate] of level.gates.entries()) state.gates[index] = on(gate) ? 1 : 0
  Object.assign(state.players[role], still, { left, top })
  const [wait, height] = aside[role]
  Object.assign(state.players[1 - role], still, { left: wait, top: height })
  return state
}
const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])

test('every jump that design 13 asks for leaves room for the thumb', () => {
  const level = design(13)
  const on = (from, to, height, slack = 1) => [from, to, height, slack]
  for (const [title, role, start, keys, [from, to, height, slack], room = 24] of [
    ['hill to threshold', 0, [560, 118], 1, on(380, 429, 86)],
    ['tongue to hill', 1, [400, 166], 2, on(500, 607, 118)],
    ['step to tongue', 1, [112, 244], 2, on(210, 420, 166)],
    ['cave to step', 1, [240, 287], 1, on(98, 145, 244)],
    ['first lava', 1, [610, 129.8], 2, on(728, 780, 154)],
    ['second lava', 1, [735, 154], 2, on(830, 1010, 181, 28), 36],
    ['floor to yellow lever', 0, [930, 208], 2, on(1050, 1190, 130, 8)],
    ['floor to lava slab', 0, [920, 208], 1, on(700, 877, 154)],
    ['first pool', 0, [104, 416], 2, on(226, 280, 416)],
    ['second pool', 0, [232, 416], 2, on(354, 420, 416)],
    ['third pool', 0, [360, 416], 2, on(492, 560, 416)],
    ['up to the middle ledge', 0, [500, 416], 2, on(545, 594, 337)],
    ['small pool there', 0, [560, 337], 2, on(640, 730, 325, 14)],
    ['small pool back', 0, [672, 337], 1, on(545, 602, 337)],
    ['right slope to slab', 1, [975, 364], 1, on(540, 780, 545, 15)],
    ['slab to left stone', 1, [640, 536], 1, on(370, 451, 582, 9)],
    ['left stone to left triangle', 1, [434, 582], 1, on(236, 286, 531, 9)],
    ['left triangle to door', 1, [272, 531], 1, on(15, 117, 604)],
    ['left stone back to slab', 0, [386, 582], 2, on(540, 780, 545, 15)],
    ['right stone back to slab', 1, [926, 632], 1, on(540, 780, 545, 15)],
    ['slab to right stone', 0, [710, 536], 2, on(858, 942, 632, 12)],
    ['right stone to right triangle', 0, [880, 632], 2, on(1005, 1055, 555, 9)],
    ['right triangle to door', 0, [1018, 555], 2, on(1075, 1190, 485)],
  ]) {
    // The distance between the first and the last of the take-off points in a row that work.
    let first = null
    let widest = 0
    for (let moment = 0; moment < 80; moment++) {
      let spot = null
      const works = [200, 65, 45, 30].some((hold) => {
        const state = stage(level, role, start)
        const actor = state.players[role]
        for (let time = 0; time < moment; time++) press(level, state, role, keys)
        if (state.dead >= 0 || !actor.grounded) return false
        spot = actor.left
        for (let time = 0; time < 200 && state.dead < 0; time++) {
          press(level, state, role, (time < hold ? keys : 0) | (time < 6 ? 4 : 0))
          if (time > 6 && actor.grounded) break
        }
        // Whoever lands has to be able to stay there.
        for (let time = 0; time < 12; time++) press(level, state, role, 0)
        return state.dead < 0 && actor.left > from && actor.left < to && Math.abs(actor.top - height) <= slack
      })
      if (!works) first = null
      else {
        first ??= spot
        widest = Math.max(widest, Math.abs(spot - first))
      }
    }
    if (process.env.TALK) console.log(title, widest)
    assert.ok(widest >= room, title + ' only over ' + widest)
  }
})

test('Water crosses the second lava of design 13 from anywhere on the stone between the two', () => {
  const level = design(13)
  // Standing still first, which leaves the shortest jump below the stone that hangs there.
  for (let left = 736; left <= 772; left += 0.25) {
    const state = stage(level, 1, [left, 154])
    const [, water] = state.players
    for (let time = 0; time < 140 && (time < 8 || !water.grounded); time++)
      press(level, state, 1, 2 | (time < 6 ? 4 : 0))
    assert.ok(state.dead < 0 && water.left > 830, 'from ' + left + ' to ' + water.left)
  }
})

test('Fire can jump back from the slab of design 13 to the ledge with the pools', () => {
  const level = design(13)
  let first = null
  let widest = 0
  for (let left = 700; left > 590; left -= 2) {
    const state = stage(level, 0, [left, 536])
    const [fire] = state.players
    for (let time = 0; time < 160 && fire.top > 416; time++) press(level, state, 0, 1 | (time < 6 ? 4 : 0))
    if (state.dead < 0 && fire.top <= 416 && fire.left > 496) {
      first ??= left
      widest = Math.max(widest, first - left)
    } else first = null
  }
  assert.ok(widest >= 24, 'only over ' + widest)
})

test('whoever slides off the hill of design 13 comes to rest before the pool of the other', () => {
  const level = design(13)
  for (const [role, keys, release] of [
    [0, 1, [446, 520]],
    [1, 2, [580, 654]],
  ])
    for (let stop = release[0]; stop <= release[1]; stop += 2) {
      const state = stage(level, role, aside[1 - role])
      const actor = state.players[role]
      let going = true
      for (let time = 0; time < 400; time++) {
        going &&= keys === 1 ? actor.left > stop : actor.left < stop
        press(level, state, role, going ? keys : 0)
      }
      assert.equal(state.dead, -1, 'let go at ' + stop)
    }
})

test('Fire never drops from the yellow lever of design 13 into the open shaft', () => {
  const level = design(13)
  // Walking or jumping to the left and letting go of the key anywhere.
  for (let stop = 900; stop <= 1090; stop += 5)
    for (const jump of [0, 1080, 1066, 1050]) {
      const state = stage(level, 0, [1096, 130])
      const [fire] = state.players
      let going = true
      for (let time = 0; time < 400; time++) {
        going &&= fire.left > stop
        const leap = jump && fire.left < jump && fire.left > jump - 14 ? 4 : 0
        press(level, state, 0, going ? 1 | leap : 0)
      }
      assert.equal(state.dead, -1, 'let go at ' + stop + ' after a jump at ' + jump)
    }
})

test('the blue platform of design 13 takes whoever stands on it to firm ground', () => {
  const level = design(13)
  for (const role of [0, 1])
    for (let left = 1000; left <= 1083; left += 3) {
      const state = stage(level, role, [left, 208], 0)
      state.latches = blue
      for (let time = 0; time < 300; time++) advance(level, state, [0, 0])
      assert.equal(state.platforms[0].offset, level.platforms[0].travel)
      assert.equal(state.players[role].top, 208, 'from ' + left)
    }
})

test('the blue lever of design 13 stays thrown for whoever turns back in time and can always be thrown again', () => {
  const level = design(13)
  for (let late = 0; late <= 120; late += 4) {
    const state = stage(level, 1, [200, 287], 0)
    const [, water] = state.players
    const until = (keys, done) => {
      for (let time = 0; time < 600 && !done(); time++) press(level, state, 1, keys)
      assert.ok(done(), 'after ' + late + ' ticks at ' + water.left)
    }
    until(2, () => state.active & blue)
    for (let time = 0; time < late; time++) press(level, state, 1, 2)
    until(1, () => water.left < 180)
    // Far beyond the handle the way back leads through it.
    if (late && late <= 24) assert.ok(state.active & blue, 'thrown back after ' + late)
    until(2, () => state.active & blue || water.left > 330)
    assert.ok(state.active & blue || late <= 24)
  }
})

test('neither player of design 13 gets over the wide pool of the other', () => {
  const level = design(13)
  for (const [role, start, keys, beyond] of [
    [0, [520, 118], 1, (actor) => actor.left < 236 && actor.top > 150],
    [0, [452, 166], 1, (actor) => actor.left < 236 && actor.top > 150],
    [1, [420, 86], 1, (actor) => actor.left < 151],
  ])
    for (let moment = 0; moment < 90; moment++) {
      const state = stage(level, role, start, role ? yellow : 0)
      const actor = state.players[role]
      for (let time = 0; time < 400 && state.dead < 0; time++) {
        press(level, state, role, keys | (time >= moment && (time - moment) % 50 < 6 ? 4 : 0))
        assert.ok(!beyond(actor), 'over it with a jump after ' + moment)
      }
    }
})
