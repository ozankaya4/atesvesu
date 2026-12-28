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

// The ticks at which someone who simply keeps running can press jump and land beyond the pool.
function takeOffs(level, role, direction, start, pool) {
  const steer = direction > 0 ? 2 : 1
  const far = direction > 0 ? pool.left + pool.width : pool.left
  const send = (state, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
  const running = begin(level)
  Object.assign(running.players[role], start)
  for (let time = 0; time < 20; time++) send(running, 0)
  let ticks = 0
  for (let time = 0; time < 300 && running.dead < 0; time++) {
    const jumping = structuredClone(running)
    const actor = jumping.players[role]
    for (let air = 0; air < 200 && jumping.dead < 0; air++) {
      send(jumping, steer | (air < 8 ? 4 : 0))
      if (air > 14 && actor.grounded) break
    }
    if (jumping.dead < 0 && actor.grounded && (actor.left - far) * direction > -4) ticks++
    send(running, steer)
  }
  assert.equal(running.dead, role, 'the pool does not stop a runner')
  return ticks
}

test('a running player has time to jump the pools of design 6, and both have about as much', () => {
  const level = design(6)
  const poolAt = (role, top, order) =>
    level.pools.filter((pool) => pool.role !== role && pool.top === top).sort(order)[0]
  const fromLeft = (first, second) => first.left - second.left
  const fromRight = (first, second) => second.left - first.left
  const upper = [
    takeOffs(level, 0, -1, level.spawns[0], poolAt(0, 150, fromRight)),
    takeOffs(level, 1, 1, level.spawns[1], poolAt(1, 444, fromLeft)),
  ]
  // The ramp before the lower pools speeds a runner up. The lip at its foot has to give some time back,
  // wherever on the hill the run begins.
  const lower = [0, 9, 18, 27, 36].map((step) => [
    takeOffs(level, 0, 1, { left: 297 + step, top: 220 }, poolAt(0, 286, fromLeft)),
    takeOffs(level, 1, -1, { left: 906 - step, top: 512 }, poolAt(1, 580, fromLeft)),
  ])
  for (const [fire, water] of [upper, ...lower]) {
    assert.ok(Math.min(fire, water) >= 18, 'too little time ' + fire + ' ' + water)
    assert.ok(Math.abs(fire - water) <= 3, 'uneven race ' + fire + ' ' + water)
  }
})
