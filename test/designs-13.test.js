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
  // They pass each other on the slab, each on the way to the door on the other side.
  crossToTheLeft(play)
  crossToTheRight(play)
  play.finish()
})

test('both players of design 13 can be on their way at the same time and stay below par', () => {
  const level = design(13)
  const water = player(level)
  for (const part of [openShaft, sinkThroughShaft, crossToTheLeft]) part(water)
  const fire = player(level)
  for (const part of [openGate, sinkAtTheWall, fetchFromMiddle, crossToTheRight]) part(fire)
  const state = begin(level)
  const longest = Math.max(fire.inputs.length, water.inputs.length)
  for (let time = 0; time < longest + finishDuration + 60 && !state.rank; time++)
    advance(level, state, [fire.inputs[time]?.[0] || 0, water.inputs[time]?.[1] || 0])
  assert.equal(state.rank, 'A', 'after ' + state.finishedAt / 60 + ' seconds')
  if (process.env.TALK) console.log(state.finishedAt / 60, water.inputs.length / 60, fire.inputs.length / 60)
})
