// The sixth drawn level: two mirrored courses, Fire on top and Water below.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance, finishDuration } from '../public/physics.js'
import { design, player } from './play.js'

function runFire({ go, leap }) {
  // Three pools with a tooth of stone between them, then a jump for the gem on the hill.
  leap(0, -1, [800, 854, 139, 12], true)
  leap(0, -1, [602, 656, 139, 12], true)
  leap(0, -1, [380, 458, 130, 21], true)
  go(0, 30, [330])
  // Back to the right below the band and down behind the tongue.
  leap(0, 1, [566, 620, 270, 17], true)
  go(0, 1160)
  go(0, 1026)
}
function runWater({ go, leap }) {
  leap(1, 1, [347, 405, 433, 12], true)
  leap(1, 1, [553, 611, 433, 12], true)
  leap(1, 1, [759, 826, 424, 21], true)
  go(1, 1170, [855])
  leap(1, -1, [570, 646, 564, 17], true)
  go(1, 30)
  go(1, 145)
}

test('design 6 can be finished with every gem', () => {
  const level = design(6)
  assert.equal(level.kind, 'race')
  assert.deepEqual(validate(level), [])
  const run = player(level)
  runFire(run)
  const fireTicks = run.state.ticks
  runWater(run)
  const waterTicks = run.state.ticks - fireTicks
  run.finish()
  assert.ok(Math.abs(fireTicks - waterTicks) < 90, 'uneven race ' + fireTicks + ' ' + waterTicks)
})

test('both run design 6 at the same time and reach the doors within the target time', () => {
  const level = design(6)
  const courses = [runFire, runWater].map((course, role) => {
    const run = player(level)
    course(run)
    return run.inputs.map((keys) => keys[role])
  })
  const state = begin(level)
  const longest = Math.max(...courses.map((course) => course.length))
  for (let time = 0; time < longest + finishDuration + 60 && !state.rank; time++) {
    advance(
      level,
      state,
      courses.map((course) => course[time] || 0),
    )
    assert.equal(state.dead, -1)
  }
  assert.equal(state.rank, 'A')
  assert.equal(state.found, (1 << level.gems.length) - 1)
  // A tidy run leaves about a quarter of the target time to spare.
  assert.ok(state.finishedAt < level.par * 60 * 0.8, 'finished after ' + state.finishedAt / 60)
  assert.ok(state.finishedAt > level.par * 60 * 0.65, 'finished after ' + state.finishedAt / 60)
})
