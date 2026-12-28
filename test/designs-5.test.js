// Ozan's fifth design, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { design, player } from './play.js'

test('design 5 can be finished with every gem', () => {
  const level = design(5)
  assert.deepEqual(validate(level), [])
  const { state, tick, go, wait, leap, until, finish } = player(level)
  const [fire, water] = state.players
  const [chain] = state.pulleys
  const onLever = (index) => state.latches & (1 << level.pads[index].channel)
  // The handles lean to the wall. Up over the handle, off its tip, then the way out throws it.
  const pull = (role, index) => {
    const pad = level.pads[index]
    until(role, role ? 2 : 1, (actor) => (actor.left - pad.left) * (role ? 1 : -1) > 27)
    assert.ok(!onLever(index))
    until(role, role ? 1 : 2, () => onLever(index))
    wait(90)
  }
  // Fire climbs the first platform and sends it through the post to Water.
  go(0, 440)
  leap(0, 1, [480, 566, 596])
  go(0, 540)
  leap(0, -1, [360, 486, 526, 11], true)
  pull(0, 0)
  assert.equal(state.platforms[0].offset, 87)
  go(1, 740)
  leap(1, -1, [624, 710, 596])
  leap(1, 1, [704, 825, 526, 11], true)
  go(1, 799)
  // Water does the same with the second one.
  leap(1, -1, [624, 710, 450], true)
  go(1, 650)
  leap(1, 1, [700, 775, 388, 11], true)
  pull(1, 1)
  assert.equal(state.platforms[1].offset, -87)
  leap(0, 1, [479, 566, 450], true)
  leap(0, -1, [360, 473, 388, 11], true)
  go(0, 383)
  leap(0, 1, [474, 566, 305], true)
  go(0, 540)
  leap(0, -1, [360, 486, 239, 11], true)
  pull(0, 2)
  assert.equal(state.platforms[2].offset, 93)
  go(0, 440)
  leap(0, 1, [500, 640, 153], true)
  leap(1, -1, [624, 696, 305], true)
  leap(1, 1, [704, 825, 239, 11], true)
  leap(1, -1, [560, 696, 153], true)
  assert.equal(state.latches, 7)
  // Each leaves over the pool that is harmless to them.
  go(1, 540)
  leap(1, -1, [412, 466, 78], true)
  go(0, 660)
  leap(0, 1, [732, 785, 78], true)
  // Fire's weight brings the right basket down and lifts the left one.
  until(0, 2, (actor) => actor.left > 1040)
  go(0, 1104, [], true)
  until(0, 0, () => chain.travel === -182)
  assert.equal(fire.top, 582)
  go(0, 1104)
  until(1, 1, (actor) => actor.left < 134)
  go(1, 96, [], true)
  until(1, 0, (actor) => actor.grounded)
  go(1, 96)
  // Balanced. A hop of Fire swaps the baskets, a hop of Water swaps them back.
  until(0, 4, () => !fire.grounded)
  until(0, 0, () => chain.travel === 182)
  assert.ok(fire.top === 218 && water.top === 582)
  until(1, 4, () => !water.grounded)
  // They pass each other level with the doors and jump off together, each to the gem above their own.
  until(1, 0, (actor) => actor.grounded && actor.top < 470)
  for (let time = 0; time < 170; time++) {
    const jump = time ? 0 : 4
    tick([jump | (fire.left > 978 ? 1 : 0), jump | (water.left < 216 ? 2 : 0)])
  }
  assert.equal(water.top, 306)
  assert.equal(fire.top, 306)
  // Down to the doors around the end of the ledge.
  until(0, 2, (actor) => !actor.grounded)
  until(0, 1, (actor) => actor.grounded)
  assert.equal(fire.top, 400)
  go(0, level.exits[0].left)
  until(1, 1, (actor) => !actor.grounded)
  until(1, 2, (actor) => actor.grounded)
  assert.equal(water.top, 400)
  go(1, level.exits[1].left)
  finish()
})

test('a partner left hanging at the bottom in design 5 can be brought up again', () => {
  for (const role of [0, 1]) {
    const level = design(5)
    const { state, go, leap, until } = player(level)
    const [helper, stranded] = [state.players[role], state.players[1 - role]]
    // The helper is already at the door, the other one has ridden all the way down alone.
    const low = role ? -182 : 182
    state.pulleys[0].travel = low
    Object.assign(helper, { left: role ? 263 : 919, top: 400 })
    Object.assign(stranded, { left: level.pulleys[0].centers[role], top: 582 })
    const outward = role ? -1 : 1
    const spots = (from, to, top) => (role ? [1200 - to, 1200 - from, top] : [from, to, top])
    // Up past the end of the ledge above, then back over to the high basket.
    go(role, role ? 184 : 1004)
    leap(role, -outward, spots(872, 996, 306))
    leap(role, outward, spots(1040, 1146, 218), true)
    assert.equal(helper.top, 218)
    // A hop of the stranded one brings the baskets level with the doors.
    until(1 - role, 4, () => !stranded.grounded)
    until(1 - role, 0, (actor) => actor.grounded && actor.top < 430)
    until(1 - role, role ? 1 : 2, (actor) => actor.grounded && actor.left > 190 && actor.left < 1000)
    assert.ok([306, 400].includes(stranded.top), 'at ' + stranded.top)
  }
})

test('walking out of a dead end in design 5 leaves its lever thrown', () => {
  const level = design(5)
  for (const [index, role] of [
    [0, 0],
    [1, 1],
    [2, 0],
  ]) {
    const pad = level.pads[index]
    const inward = role ? 2 : 1
    const beyond = (actor) => (actor.left - pad.left) * (role ? 1 : -1)
    // Turning round anywhere from the foot of the handle to long after reaching the wall.
    // Only someone who drops off its tip gets behind the lever, everyone else slides back down.
    const outcomes = new Set()
    for (let ticks = 30; ticks <= 170; ticks += 4)
      for (const hop of [0, 4]) {
        const { state, press, wait, until } = player(level)
        const actor = state.players[role]
        Object.assign(actor, { left: role ? 730 : 455, top: pad.top })
        for (let time = 0; time < ticks; time++) press(role, inward | (time > 24 ? hop : 0))
        // Long enough to land, or to slide off the handle.
        wait(150)
        assert.ok(actor.grounded && actor.top === pad.top)
        const behind = beyond(actor) > 24
        assert.ok(behind || beyond(actor) < -13, 'left standing at ' + actor.left)
        until(role, 3 - inward, () => beyond(actor) < -58)
        const label = 'lever ' + index + ' after ' + ticks + (hop ? ' with a hop' : '')
        assert.equal(state.latches, behind ? 1 << pad.channel : 0, label)
        outcomes.add(behind)
      }
    assert.equal(outcomes.size, 2)
  }
})

test('a held key never carries a player past the basket in design 5', () => {
  for (const role of [0, 1])
    for (const jump of [0, 4]) {
      const { state, press, until } = player(design(5))
      const actor = state.players[role]
      const outward = role ? 1 : 2
      state.pulleys[0].travel = role ? -182 : 182
      Object.assign(actor, { left: role ? 172 : 1010, top: 78 })
      press(role, outward | jump)
      until(role, outward, () => actor.top > 78 && actor.grounded)
      assert.ok(actor.top >= 218)
      for (let time = 0; time < 120; time++) press(role, outward)
      assert.ok(actor.grounded)
    }
})

test('stepping down to the door in design 5 forgives a late release', () => {
  for (const role of [0, 1])
    for (const [late, after] of [
      [12, 0],
      [18, role ? 2 : 1],
    ]) {
      const { state, press, until } = player(design(5))
      const actor = state.players[role]
      Object.assign(actor, { left: role ? 234 : 946, top: 306 })
      until(role, role ? 1 : 2, () => !actor.grounded)
      for (let time = 0; time < late; time++) press(role, role ? 1 : 2)
      until(role, after, () => actor.grounded)
      assert.equal(actor.top, 400)
    }
})

test('Fire cannot cross to the side of Water in design 5 before the last platform is on the side of Water', () => {
  const level = design(5)
  const { state, press, until } = player(level)
  const [fire] = state.players
  // Neither from the slab nor with a run-up from the pool ledge above it.
  for (const start of [
    { left: 540, top: 153 },
    { left: 425, top: 78 },
  ]) {
    Object.assign(fire, start)
    for (let time = 0; time < 300; time++) press(0, time % 150 ? 2 : 6)
    assert.ok(fire.left < 580 && fire.grounded && state.dead < 0)
  }
  // The lever of the last platform opens the way.
  state.latches = 1 << level.pads[2].channel
  until(0, 2, () => fire.left > 640)
})

test('a platform in design 5 offers no foothold on the side it has left', () => {
  const level = design(5)
  const post = level.floors.find((floor) => floor.depth === 487)
  for (const { left, width, travel } of level.platforms)
    for (const at of [left, left + travel])
      assert.ok(at === post.left || at + width === post.left + post.width, `${at} to ${at + width}`)
  // Once the first platform is with Water, no jump takes Fire off the ground.
  for (let start = 360; start <= 560; start += 8)
    for (const steer of [0, 1, 2]) {
      const { state, press, wait } = player(level)
      state.latches = 1
      state.levers[0] = 1
      state.players[0].left = start
      wait(90)
      for (let time = 0; time < 130; time++) press(0, steer | (time % 60 < 8 ? 4 : 0))
      wait(140)
      assert.equal(state.players[0].top, 666, start + ' steering ' + steer)
    }
})

test('whoever falls down the tower of design 5 gets the platform back from the partner', () => {
  const level = design(5)
  const mirror = (role, left) => (role ? 1184 - left : left)
  // The platform, who has fallen below it, and the ledge from which the partner sends it back.
  for (const [index, role, from, ledge] of [
    [0, 0, 666, 516],
    [1, 1, 516, 378],
    [2, 0, 378, 229],
  ]) {
    const { state, go, wait, leap, until } = player(level)
    const partner = 1 - role
    const { channel, travel, top } = level.platforms[index]
    state.latches = 1 << channel
    state.levers[index] = -level.pads[index].rest
    Object.assign(state.players[role], { left: mirror(role, 440), top: from })
    Object.assign(state.players[partner], { left: mirror(partner, 446), top: ledge })
    wait(120)
    assert.equal(state.platforms[index].offset, travel)
    const back = level.pads.findLast((pad) => pad.channel === channel)
    until(partner, partner ? 2 : 1, (actor) => (actor.left - back.left) * (partner ? 1 : -1) > 27)
    until(partner, partner ? 1 : 2, () => !state.latches)
    wait(120)
    assert.equal(state.platforms[index].offset, 0)
    // Now it carries the one below again.
    leap(role, role ? -1 : 1, role ? [610, 710, top] : [474, 580, top], true)
    go(role, mirror(role, 540))
    leap(role, role ? 1 : -1, role ? [700, 830, ledge, 26] : [354, 486, ledge, 26], true)
    until(role, role ? 2 : 1, (actor) => actor.top === ledge)
  }
})
