// The twenty-ninth drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

const [left, right, jump] = [1, 2, 4]
const yellow = 1
const purple = 2
const green = 4
const lidTop = 583

test('design 29 can be finished with every gem', () => {
  const level = design(29)
  assert.deepEqual(validate(level), [])
  const { state, tick, finish } = player(level)
  const [fire, water] = state.players
  const [lid] = state.platforms
  // Both play at the same time. A step is the keys to hold and what has to come true before the next step.
  function together(...plans) {
    const reached = [0, 0]
    for (let time = 0; time < 2400; time++) {
      const keys = plans.map((plan, role) => {
        while (plan[reached[role]]?.[1](state.players[role])) reached[role]++
        return plan[reached[role]]?.[0] || 0
      })
      if (plans.every((plan, role) => reached[role] >= plan.length)) return
      tick(keys)
    }
    assert.fail('stuck at step ' + reached + ' ' + [fire, water].map(({ left, top }) => left + ',' + top))
  }
  const landed = (actor) => actor.grounded
  const past = (left) => (actor) => actor.left > left
  const before = (left) => (actor) => actor.left < left
  const below = (top) => (actor) => actor.grounded && actor.top > top
  // Runs to the take-off, jumps there and keeps the direction held until the feet are down again.
  function hop(direction, from) {
    const steer = direction > 0 ? right : left
    let held = 0
    return [
      [steer, (actor) => actor.grounded && (actor.left - from) * direction >= 0],
      [steer | jump, () => held++ >= 6],
      [steer, landed],
    ]
  }
  // From the water at the bottom over the shelf at the wall up to the purple button, and down again.
  const toPurple = () => [
    ...hop(-1, 150),
    ...hop(1, 16),
    ...hop(1, 68),
    [right, past(158)],
    [0, () => lid.offset === 56],
  ]
  const fromPurple = [
    [left, below(520)],
    [right, past(170)],
  ]
  const overTheTop = () => [...hop(1, 375), ...hop(1, 565), ...hop(1, 680)]
  // Past the end of the ledge on the right, and then steering back in the air.
  const besideTheLava = [
    [left, before(832)],
    [right, below(300)],
    [right, past(885)],
    [left, landed],
  ]
  // Over the wall, down behind it with the key let go, and with a run-up over the poison.
  const overThePoison = () => [...hop(1, 575), [right, past(656)], [0, landed], ...hop(1, 715)]

  // Water goes down on the left, through the pool that Fire cannot cross, and opens the lid for Fire.
  together(
    [
      ...overTheTop(),
      ...hop(1, 930),
      [right, past(1172)],
      [left, landed],
      ...hop(-1, 1148),
      ...hop(-1, 972),
      ...besideTheLava,
      [left, below(500)],
      ...hop(-1, 725),
      [left, below(650)],
    ],
    [
      [left, (actor) => actor.left < 18 || actor.top > 250],
      [right, past(300)],
      [left, below(600)],
      [right, past(170)],
      ...toPurple(),
    ],
  )
  // Fire stays on the green button while Water climbs back to the start and goes over the top to the lever.
  together(
    [
      [left, () => state.found],
      [right, past(524)],
    ],
    [
      ...fromPurple,
      ...hop(1, 175),
      ...hop(1, 216),
      ...hop(1, 335),
      [right, past(410)],
      ...hop(-1, 412),
      [left, (actor) => actor.grounded && actor.left < 20],
      ...hop(1, 14),
      ...hop(1, 80),
      ...overTheTop(),
      [right, past(1125)],
      [left, landed],
      ...besideTheLava,
      ...hop(-1, 812),
      [left, before(540)],
      ...hop(1, 540).slice(0, 2),
      [right, past(575)],
      [0, landed],
      [right, past(655)],
    ],
  )
  assert.ok(state.latches & yellow)
  assert.equal(lid.offset, 0)
  // Water jumps back over the lever and hurries to the purple button, so that Fire gets out again.
  together(
    [
      [0, () => water.top > 500],
      [left, before(500)],
    ],
    [
      ...hop(-1, 661),
      [left, (actor) => actor.top === 392],
      [right, past(725)],
      [left, landed],
      ...hop(-1, 725),
      ...hop(-1, 520),
      [left, before(210)],
      ...toPurple(),
    ],
  )
  together(hop(1, 490), [])
  assert.equal(fire.top, lidTop)
  together(
    [
      ...overThePoison(),
      ...hop(1, 1025),
      [right, (actor) => actor.top === 418],
      ...hop(-1, 1175),
      [left, before(1056)],
    ],
    [
      ...fromPurple,
      [right, past(470)],
      ...overThePoison(),
      [right, () => water.left > 1148 || state.finishedAt],
    ],
  )
  finish()
  assert.ok(state.finishedAt < level.par * 60, 'finished after ' + state.finishedAt)
})

const still = { horizontal: 0, velocity: 0, grounded: true }
const at = (left, top) => ({ left, top })
const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
// Everyone waits at a spot out of the way unless told otherwise. The doors must not end the test.
function stage(spots, latches = 0) {
  const level = design(29)
  level.exits = level.exits.map((exit) => ({ ...exit, left: -500 }))
  const state = begin(level)
  state.latches = state.active = latches
  level.gates.forEach((gate, index) => (state.gates[index] = Number(!!(latches & (1 << gate.channel)))))
  if (latches & purple) state.platforms[0].offset = level.platforms[0].travel
  for (const role of [0, 1])
    Object.assign(state.players[role], still, role ? at(160, 393) : at(200, 84), spots[role])
  return { level, state }
}
const only = (role, spot) => (role ? [at(200, 84), spot] : [spot, at(200, 84)])

test('every jump that design 29 asks for leaves room for the thumb', () => {
  // How many ticks in a row a jump may start in, with the direction held, let go early or pressed late.
  function chances(role, spot, direction, [from, to, highest, lowest], latches) {
    const { level, state: course } = stage(only(role, spot), latches)
    const steer = direction > 0 ? 2 : 1
    let held = 0
    let others = 0
    for (let time = 0; time < 100 && course.dead < 0; time += 2) {
      const lands = ([late, hold]) => {
        if (!course.players[role].grounded) return false
        const state = structuredClone(course)
        const actor = state.players[role]
        for (let tick = 0; tick < 240 && state.dead < 0; tick++) {
          press(level, state, role, (tick >= late && tick < hold ? steer : 0) | (tick < 6 ? 4 : 0))
          if (tick > 8 && actor.grounded)
            return actor.left > from && actor.left < to && actor.top >= highest && actor.top <= lowest
        }
        return false
      }
      if (lands([0, 240])) held += 2
      else if (lands([0, 60]) || lands([0, 40]) || lands([14, 240])) others += 2
      for (let tick = 0; tick < 2; tick++) press(level, course, role, steer)
    }
    return { good: held + others, held }
  }
  const both = [
    // over the poison and the pools, and back over the poison
    [at(290, 84), 1, [475, 680, 86, 141]],
    [at(565, 88), 1, [604, 722, 86, 141]],
    [at(655, 89), 1, [739, 945, 106, 190]],
    [at(900, 108), -1, [604, 722, 86, 141]],
    [at(640, 88), -1, [485, 605, 86, 141]],
    [at(580, 88), -1, [300, 449, 84, 190]],
    [at(870, 108), 1, [1047, 1119, 106, 131]],
    [at(1165, 254), -1, [970, 1033, 231, 255]],
    [at(1025, 254), -1, [823, 879, 231, 233]],
    // onto the wall, from its foot over the lower poison, and back over both
    [at(500, lidTop), 1, [596, 654, 544, 546]],
    [at(655, 600), 1, [899, 1000, 600, 641]],
    [at(940, 640), -1, [640, 734, 588, 641]],
    [at(715, 640), -1, [596, 654, 544, 546]],
    // to the chamber, out of the cellar, to Fire's door and out of the cellar of Water's door
    [at(840, 458), -1, [480, 712, 390, 486], green],
    [at(485, 668), 1, [479, 620, 582, 584], purple],
    [at(985, 608), 1, [1074, 1172, 417, 490], yellow],
    [at(1184, 418), -1, [990, 1118, 368, 370]],
    [at(1184, 647), -1, [1000, 1118, 561, 600], yellow],
  ]
  // from the water over the shelf to the purple button, onto the ledge of the lever, over the lava
  const waterOnly = [
    [at(200, 616), -1, [0, 94, 520, 564]],
    [at(18, 536), 1, [62, 110, 380, 466]],
    [at(72, 455), 1, [95, 217, 370, 394]],
    [at(460, 392), 1, [560, 673, 322, 324]],
    [at(712, 346), 1, [830, 960, 320, 416]],
    // from the bottom back up to the start: two ledges, the ramp below the hill, over the hill, off the spur
    [at(130, 616), 1, [205, 249, 520, 560]],
    [at(214, 552), 1, [250, 330, 420, 482]],
    [at(270, 466), 1, [366, 440, 298, 343]],
    [at(438, 298), -1, [100, 358, 243, 294]],
    [at(70, 168), 1, [92, 200, 83, 101]],
  ]
  for (const role of [0, 1])
    for (const jump of role ? [...both, ...waterOnly] : both) {
      const { good, held } = chances(role, ...jump)
      const where = JSON.stringify([role, ...jump])
      assert.ok(good >= 18 && held >= 14, good + ' ticks, ' + held + ' with the key held, for ' + where)
    }
})

// What somebody presses who wants to go back to the lid: left all the way, with a jump at every step.
function homeward({ left, top, grounded, held }) {
  const jump = grounded && !held ? 4 : 0
  const beyondLava = top > 234 && top <= 346 && left > 700 && left < 880
  if (beyondLava) return 2 | (left > 735 && left < 830 ? jump : 0)
  const onDoorLedge = top >= 369 && top < 390 && left > 880 && left < 1130
  const onNose = top > 390 && top < 560 && left > 960 && left < 1000
  if (onDoorLedge || onNose) return 2
  if (top > 562 && left > 1106) return 1 | jump
  if (top > 600 && left > 880) return 1 | (left <= 945 ? jump : 0)
  if (top > 560 && left < 713 && left > 610) return 1 | jump
  return 1
}
const places = [
  at(1053, 369),
  at(1184, 418),
  at(1120, 455),
  at(1153, 647),
  at(1184, 647),
  at(1060, 562),
  at(985, 524),
  at(925, 640),
  at(690, 630),
  at(910, 414),
  at(640, 440),
  at(750, 346),
]

test('from every place on the right of design 29 both players get back to the lid', () => {
  for (const role of [0, 1])
    for (const spot of places)
      for (const latches of [0, yellow]) {
        // Behind the shut gate nobody can be.
        if (!latches && spot.top === 647) continue
        const { level, state } = stage(only(role, spot), latches)
        const actor = state.players[role]
        const there = () => actor.grounded && actor.top === lidTop && actor.left < 600
        for (let time = 0; time < 900 && state.dead < 0 && !there(); time++)
          press(level, state, role, homeward(actor))
        assert.ok(there(), JSON.stringify([role, spot, latches, actor.left, actor.top]))
      }
})

test('whoever turns round in time behind the wall or chamber of design 29 lands before the poison', () => {
  for (const role of [0, 1])
    for (const [from, latches, places] of [
      [at(596, 545), 0, [655, 670, 685, 700, 715, 725]],
      [at(625, 545), 0, [655, 670, 685, 700, 715, 725]],
      [at(460, 392), yellow | green, [715, 725, 735, 745, 755]],
      [at(570, 392), yellow | green, [715, 725, 735, 745, 755]],
    ])
      for (const place of places) {
        const { level, state } = stage(only(role, from), latches)
        const actor = state.players[role]
        let turned = false
        for (let time = 0; time < 400 && state.dead < 0; time++) {
          turned ||= actor.left > place
          press(level, state, role, turned ? left : right)
        }
        const where = [role, from.left, place, actor.left, actor.top].join(' ')
        assert.ok(turned && state.dead < 0 && Math.abs(actor.left - 654) < 1, where)
      }
})

test('Water of design 29 climbs from the slope at the left wall onto the spur below the start', () => {
  // Pressed against the wall, with a jump and the way to the right at the same time or later.
  for (let late = 0; late <= 36; late += 4) {
    const { level, state } = stage(only(1, at(16, 232)))
    const water = state.players[1]
    for (let time = 0; time < 30; time++) press(level, state, 1, left)
    assert.ok(water.grounded && water.left < 20)
    for (let time = 0; time < 9 || !water.grounded; time++)
      press(level, state, 1, (time < late ? left : right) | (time < 6 ? jump : 0))
    assert.ok(
      water.left > 62 && water.left < 101 && water.top < 176,
      late + ' ' + water.left + ',' + water.top,
    )
  }
})

test('Water of design 29 throws the lever going right and gets out by jumping back over it', () => {
  // The key let go in the air, so that Water lands before the lever, or held, so that Water lands behind it.
  for (const from of [510, 530, 550, 560])
    for (const release of [575, 580, 585, 700]) {
      const { level, state } = stage(only(1, at(from, 392)), green)
      const water = state.players[1]
      const where = () => [from, release, water.left, water.top].join(' ')
      const run = (keys, done) => {
        for (let time = 0; time < 300 && !done(); time++) press(level, state, 1, keys(time))
        assert.ok(done() && state.dead < 0, where())
      }
      let released = false
      run(
        (time) => ((released ||= water.left > release) ? 0 : right) | (time < 6 ? jump : 0),
        () => water.grounded && water.top === 323,
      )
      // The old side of the lever cannot be pushed any further to the left.
      if (release === 700) {
        assert.ok(water.left > 655, where())
        run(
          () => left,
          () => water.left < 605,
        )
      }
      assert.equal(state.latches & yellow, 0)
      run(
        () => right,
        () => water.left > 655,
      )
      assert.ok(state.latches & yellow, where())
      const thrown = structuredClone(state)
      for (let time = 0; time < 200; time++) press(level, state, 1, left | (time < 6 ? jump : 0))
      assert.ok(state.latches & yellow && water.top === 392 && water.left < 500, where())
      // Whoever walks back instead of jumping turns the lever back.
      for (let time = 0; time < 200; time++) press(level, thrown, 1, left)
      assert.equal(thrown.latches & yellow, 0)
    }
})

test('Water of design 29 can come down on the right as well and get to the purple button', () => {
  const { level, state } = stage(only(1, at(750, 346)))
  const water = state.players[1]
  const run = (keys, done) => {
    for (let time = 0; time < 900 && !done(); time++) press(level, state, 1, keys())
    assert.ok(done() && state.dead < 0, water.left + ',' + water.top)
  }
  run(
    () => homeward(water),
    () => water.grounded && water.top === lidTop && water.left < 500,
  )
  run(
    () => 1 | (water.grounded && !water.held && water.top === lidTop ? 4 : 0),
    () => water.top === 616 && water.left < 150,
  )
  const hop = (steer) => {
    let time = 0
    run(
      () => steer | (time++ < 6 ? 4 : 0),
      () => time > 8 && water.grounded,
    )
  }
  hop(1)
  run(
    () => 1,
    () => water.left < 17,
  )
  hop(2)
  run(
    () => 2,
    () => water.left > 72,
  )
  hop(2)
  run(
    () => (water.left < 158 ? 2 : 0),
    () => state.platforms[0].offset > 50,
  )
})

test('Fire of design 29 cannot take the way of Water to the purple button', () => {
  // Down on the left: a jump at any moment, steering any way.
  for (let jump = 0; jump < 220; jump += 4)
    for (const [before, after] of [
      [2, 2],
      [1, 2],
      [0, 2],
      [2, 1],
    ]) {
      const { level, state } = stage([at(103, 98), {}])
      const [fire] = state.players
      for (let time = 0; time < 600 && state.dead < 0; time++) {
        const steer = fire.top < 160 && time < 60 ? 1 : time < jump ? before : after
        press(level, state, 0, steer | (time >= jump && time < jump + 6 ? 4 : 0))
      }
      // Whoever still stands is on the spur below the start or holds on to the wall above the water.
      assert.ok(
        state.dead === 0 || fire.left < 86 || fire.top < 172,
        [jump, before, after, fire.left, fire.top].join(' '),
      )
    }
  // At the bottom: no jump from the bank reaches the shelf over the water.
  for (let from = 249; from <= 320; from += 3)
    for (const hold of [30, 60, 200]) {
      const { level, state } = stage([at(from, from > 316 ? 612 : 616), {}])
      const [fire] = state.players
      for (let time = 0; time < 300 && state.dead < 0; time++) {
        press(level, state, 0, (time < hold ? 1 : 0) | (time < 6 ? 4 : 0))
        assert.ok(fire.left > 94 || !fire.grounded, from + ' ' + hold)
      }
    }
})

test('the lid of design 29 hurts nobody and shuts whenever Water leaves the button', () => {
  for (const steer of [1, 2])
    for (let from = 480; from <= 540; from += 12)
      for (let leave = 0; leave < 90; leave += 6) {
        const { level, state } = stage([at(from, 668), at(160, 393)], 0)
        const [fire] = state.players
        for (let time = 0; time < 120; time++) advance(level, state, [0, 0])
        for (let time = 0; time < 400; time++) {
          const climbing = time >= 10 && time < 200 ? steer | (time < 16 ? 4 : 0) : 0
          advance(level, state, [climbing, time >= leave ? 1 : 0])
          const inLid =
            fire.top > lidTop + 0.02 &&
            fire.top - 45 < lidTop + 21.98 &&
            fire.left + 12 > 479.02 + state.platforms[0].offset &&
            fire.left < 582
          assert.ok(!inLid, [steer, from, leave, fire.left, fire.top].join(' '))
        }
        assert.equal(state.platforms[0].offset, 0)
        // Out on the right over the lid, on the left over the stone, or still in the cellar.
        assert.ok(
          [lidTop, 545, 616].includes(fire.top) || fire.top > 650,
          [steer, from, leave, fire.top].join(' '),
        )
      }
  // Below the shut lid there is room to walk over the button.
  for (const [from, steer, goal] of [
    [420, 2, 602],
    [600, 1, 358],
  ]) {
    const { level, state } = stage([at(from, 668), {}])
    state.players[1].left = 217 - 12
    for (let time = 0; time < 260; time++) press(level, state, 0, steer)
    assert.ok(Math.abs(state.players[0].left - goal) < 1, 'stopped at ' + state.players[0].left)
  }
})

test('the green gate of design 29 pushes Water out when Fire steps off the button', () => {
  for (let left = 566; left <= 625; left += 6)
    for (const steer of [0, 1, 2]) {
      const top = left <= 577 ? 392 : left <= 609 ? 392 + (left - 577) * 0.75 : 416 + (left - 609) * 0.75
      const { level, state } = stage([at(527, 664), at(left, top)])
      const [fire, water] = state.players
      for (let time = 0; time < 60; time++) {
        advance(level, state, [0, 0])
        Object.assign(water, still, { left, top })
      }
      assert.ok(state.gates[0] === 1)
      for (let time = 0; time < 200; time++)
        advance(level, state, [fire.left > 450 ? 1 : 0, time < 40 ? steer : 0])
      const where = [left, steer, water.left, water.top].join(' ')
      assert.ok(state.gates[0] === 0 && state.dead < 0 && Math.abs(water.left - 593) >= 27.9, where)
      // Fire steps back onto the button, and the way is free again.
      for (let time = 0; time < 200; time++) advance(level, state, [fire.left < 524 ? 2 : 0, 0])
      assert.equal(state.gates[0], 1)
    }
})
