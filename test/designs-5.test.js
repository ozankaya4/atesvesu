// Ozan's fifth design, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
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
  // Fire steps onto the chain, Water follows as her basket comes up. Whoever sinks towards the pool
  // hops and so turns it round.
  go(0, 1012)
  go(1, 172)
  const { travel } = level.pulleys[0]
  assert.equal(chain.travel, travel)
  const shaft = level.gems.reduce(
    (sum, gem, index) => ([96, 1104].includes(gem.left) ? sum | (1 << index) : sum),
    0,
  )
  // Level with the doors they jump off together, each to the gem above their own.
  const leaves = () => {
    if (!state.players.every((actor) => actor.grounded && actor.top <= 408)) return false
    const copy = structuredClone(state)
    for (let time = 0; time < 140 && copy.dead < 0; time++)
      advance(
        level,
        copy,
        [time ? 1 : 5, time ? 2 : 6].map((keys) => (time < 120 ? keys : 0)),
      )
    return copy.dead < 0 && copy.players.every((actor) => actor.grounded && actor.top === 300)
  }
  let prior = [fire.top, water.top]
  let hops = 0
  for (let time = 0; time < 900 && !((state.found & shaft) === shaft && leaves()); time++) {
    const keys = state.players.map((actor, role) => {
      if (role && time < 60) return 0
      const distance = [1104, 96][role] - actor.left
      const walk = Math.abs(distance) < 4 ? 0 : distance > 0 ? 2 : 1
      if (!actor.grounded || actor.top < 600 || actor.top <= prior[role]) return walk
      hops++
      return walk | 4
    })
    prior = [fire.top, water.top]
    tick(keys)
  }
  assert.ok(hops > 0 && leaves())
  for (let time = 0; time < 140; time++)
    tick([time ? 1 : 5, time ? 2 : 6].map((keys) => (time < 120 ? keys : 0)))
  assert.equal(water.top, 300)
  assert.equal(fire.top, 300)
  // Down to the doors around the end of the ledge.
  until(0, 2, (actor) => !actor.grounded)
  until(0, 1, (actor) => actor.grounded)
  assert.equal(fire.top, 412)
  go(0, level.exits[0].left)
  until(1, 1, (actor) => !actor.grounded)
  until(1, 2, (actor) => actor.grounded)
  assert.equal(water.top, 412)
  go(1, level.exits[1].left)
  finish()
})

test('the baskets of design 5 carry whoever rides alone down into the pool', () => {
  for (const role of [0, 1])
    for (const jump of [0, 4]) {
      const level = design(5)
      const state = begin(level)
      const [chain] = level.pulleys
      const rider = state.players[role]
      state.pulleys[0].travel = role ? -chain.travel : chain.travel
      Object.assign(rider, { left: chain.centers[1 - role], top: chain.top - chain.travel, grounded: true })
      let time = 0
      // Hopping on the spot only puts it off.
      for (; time < 1500 && state.dead < 0; time++) {
        const keys = time % 130 < 5 ? jump : 0
        advance(level, state, role ? [0, keys] : [keys, 0])
      }
      assert.equal(state.dead, role)
      assert.ok(time > 120, 'too sudden, after ' + time)
      assert.ok(rider.top > 634)
    }
})

test('a basket of design 5 comes to rest on the ground of the pool and takes nobody into the stone', () => {
  const level = design(5)
  const [chain] = level.pulleys
  assert.equal(chain.top + chain.travel, 638)
  // Each on the other side, over the pool that is harmless to them, from every height.
  for (const role of [0, 1])
    for (let from = 0; from < 60; from += 1.3) {
      const { state, press } = player(level)
      const rider = state.players[role]
      const centre = chain.centers[role]
      state.pulleys[0].travel = (role ? -1 : 1) * from
      Object.assign(rider, { left: centre, top: chain.top + from, grounded: true })
      for (let time = 0; time < 300; time++) press(role, time > 200 ? (time % 60 < 30 ? 1 : 2) : 0)
      assert.equal(rider.top, 638)
    }
})

test('nobody gets back up from the doors of design 5, nor into a basket at the top', () => {
  const level = design(5)
  const [chain] = level.pulleys
  const ledges = level.floors.filter((floor) => [300, 412].includes(floor.top))
  assert.deepEqual(
    ledges.map(({ left, width }) => [left, width]),
    [
      [180, 131],
      [180, 131],
      [872, 136],
      [872, 136],
    ],
  )
  for (const role of [0, 1]) {
    const [inward, outward] = role ? [2, 1] : [1, 2]
    const mirrored = (left) => (role ? left : 1188 - left)
    const reaches = (from, start, out, idle, goal) => {
      const state = begin(level)
      const actor = state.players[role]
      state.pulleys[0].travel = role ? -chain.travel : chain.travel
      Object.assign(actor, { left: mirrored(start), top: from, grounded: true })
      for (let time = 0; time < 140 && state.dead < 0; time++) {
        const steer = time < out ? outward : time < out + idle ? 0 : inward
        const keys = steer | (time < 2 ? 4 : 0)
        advance(level, state, role ? [0, keys] : [keys, 0])
        if (state.dead < 0 && actor.grounded && goal(actor)) return true
      }
      return false
    }
    for (let start = 170; start <= 200; start += 6)
      for (let out = 0; out <= 60; out += 6)
        for (const idle of [0, 12, 24, 40])
          assert.ok(!reaches(412, start, out, idle, (actor) => actor.top <= 300))
    for (let start = 170; start <= 290; start += 10)
      assert.ok(!reaches(300, start, 140, 0, (actor) => actor.top < 299))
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
      state.pulleys[0].travel = role ? -256 : 256
      Object.assign(actor, { left: role ? 172 : 1010, top: 78 })
      press(role, outward | jump)
      until(role, outward, () => actor.top > 78 && actor.grounded)
      assert.ok(actor.top >= 126)
      for (let time = 0; time < 120; time++) press(role, outward)
      assert.ok(actor.grounded)
    }
})

test('stepping down to the door in design 5 forgives a late release', () => {
  for (const role of [0, 1])
    for (const [late, after] of [
      [6, role ? 2 : 1],
      [10, role ? 2 : 1],
    ]) {
      const { state, press, until } = player(design(5))
      const actor = state.players[role]
      Object.assign(actor, { left: role ? 234 : 946, top: 300 })
      until(role, role ? 1 : 2, () => !actor.grounded)
      for (let time = 0; time < late; time++) press(role, role ? 1 : 2)
      until(role, after, () => actor.grounded)
      assert.equal(actor.top, 412)
    }
})

test('the slab on top of design 5 is open and only Fire has a lever for the last platform', () => {
  const level = design(5)
  assert.deepEqual(level.gates, [])
  const last = level.pads.filter((pad) => pad.channel === 2)
  assert.deepEqual(
    last.map(({ left, top }) => [left, top]),
    [[395, 229]],
  )
  const { state, press } = player(level)
  const [fire] = state.players
  Object.assign(fire, { left: 540, top: 153 })
  for (let time = 0; time < 200 && fire.left < 650; time++) press(0, 2)
  assert.ok(fire.left >= 650 && fire.top === 153)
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
    if (index === 2) {
      // Water has no lever of her own up there. She crosses the slab to the one Fire has thrown.
      leap(1, -1, [520, 696, 153], true)
      go(1, 530)
      leap(1, -1, [410, 486, 229, 11], true)
      until(1, 1, () => !state.latches)
    } else {
      until(partner, partner ? 2 : 1, (actor) => (actor.left - back.left) * (partner ? 1 : -1) > 27)
      until(partner, partner ? 1 : 2, () => !state.latches)
    }
    wait(120)
    assert.equal(state.platforms[index].offset, 0)
    // Now it carries the one below again.
    leap(role, role ? -1 : 1, role ? [610, 710, top] : [474, 580, top], true)
    go(role, mirror(role, 540))
    leap(role, role ? 1 : -1, role ? [700, 830, ledge, 26] : [354, 486, ledge, 26], true)
    until(role, role ? 2 : 1, (actor) => actor.top === ledge)
  }
})
