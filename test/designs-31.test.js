// The thirty-first drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { gateEdges } from '../public/machines.js'
import { design, player } from './play.js'

const green = 4
const level = design(31)
const [gate] = level.gates
const press = (state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
const still = { horizontal: 0, velocity: 0, grounded: true }
const onPurple = { left: 1127, top: 666 }
// The players stand at the start unless told otherwise. The lifts and the hatch get the time to move.
function stage(spots = [], ball) {
  const state = begin(level)
  if (ball) Object.assign(state.balls[0], ball)
  for (let time = 0; time < 140; time++) {
    for (const role of [0, 1]) if (spots[role]) Object.assign(state.players[role], still, spots[role])
    advance(level, state, [0, 0])
  }
  for (const role of [0, 1]) if (spots[role]) Object.assign(state.players[role], still, spots[role])
  return state
}
const random = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
// The four lifts rest at one of their two ends.
const settled = (state, away) =>
  level.platforms.every(
    (shaft, index) => shaft.channel !== 1 || state.platforms[index].offset === (away ? shaft.travel : 0),
  )
const waiting = { left: 18, top: 561 }
const dropped = { left: 34, top: 600, grounded: false }

test('design 31 can be finished with every gem', () => {
  assert.deepEqual(validate(level), [])
  const { state, go, leap, until, finish } = player(level)
  const [ball] = state.balls
  const lifts = (away) => until(0, 0, () => settled(state, away))
  const hold = () => {
    go(1, onPurple.left)
    lifts(true)
  }
  const release = () => {
    go(1, 1080)
    lifts(false)
  }
  // Fire jumps over the poison to the upper purple button and lifts the way free for Water.
  leap(0, -1, [700, 833, 147], true)
  go(0, 550)
  // Water rides both swings, wades through the pools and drops into the shaft below the risen lift.
  until(1, 2, (actor) => actor.left > 280)
  leap(1, 1, [322, 430, 163, 45], true)
  leap(1, 1, [455, 650, 248, 50])
  until(1, 2, (actor) => actor.left > 640)
  leap(1, 1, [708, 816, 265, 45], true)
  until(1, 2, () => state.found & (1 << 9))
  until(1, 2, (actor) => actor.top > 530 && actor.grounded)
  until(1, 1, (actor) => actor.left < 640)
  // Behind the island she drops into the passage above the doors, which is still open.
  until(1, 1, (actor) => actor.top > 540 && actor.grounded)
  // Fire goes back and rides down, one storey with each time that Water lets go of the lower button.
  leap(0, 1, [964, 1010, 98], true)
  lifts(false)
  go(0, 1150)
  assert.equal(state.players[0].top, 222)
  go(0, 1050)
  hold()
  go(0, 1150)
  release()
  assert.equal(state.players[0].top, 324)
  go(0, 1050)
  hold()
  until(0, 2, (actor) => actor.top > 530 && actor.grounded)
  // Over the ledges to the lift on the left, which has filled the gap beside the red button.
  until(0, 1, (actor) => actor.left < 720)
  leap(0, -1, [570, 690, 412], true)
  until(0, 1, (actor) => actor.left < 575)
  leap(0, -1, [330, 392, 402, 11], true)
  go(0, 235)
  assert.equal(state.players[0].top, 412)
  release()
  assert.equal(state.players[0].top, 326)
  go(0, 180)
  hold()
  go(0, 225)
  release()
  assert.equal(state.players[0].top, 240)
  go(0, 83)
  go(0, 225)
  hold()
  // Back on the storey of the ball Fire pushes it into the shaft and rides down to the red button.
  until(0, 1, () => ball.top > 335)
  go(0, 185)
  release()
  go(0, 235)
  hold()
  go(0, 185)
  // Water comes back the same way before anybody touches the red button.
  assert.equal(state.gates[0], 0)
  until(1, 1, (actor) => actor.left < 790)
  leap(1, -1, [600, 740, 590, 24], true)
  until(1, 1, (actor) => actor.left < 505)
  leap(1, 1, [528, 640, 492, 14])
  until(1, 2, (actor) => actor.left > 722)
  leap(1, -1, [570, 690, 412], true)
  until(1, 1, (actor) => actor.left < 575)
  leap(1, -1, [330, 392, 402, 11], true)
  // The red button lets the ball fall onto the green one, and the gate moves up into the passage.
  go(0, 133)
  until(0, 0, () => state.gates[0] === 1)
  assert.ok(state.active & green)
  until(1, 1, (actor) => actor.top > 500 && actor.grounded)
  until(0, 2, (actor) => actor.top > 500 && actor.grounded)
  for (const role of [1, 0]) {
    until(role, 1, (actor) => actor.top > 660 && actor.grounded)
    leap(role, 1, [135, 360, 645, 26], true)
    until(role, 2, (actor) => actor.left > 185 && actor.grounded)
    leap(role, 1, [355, 488, 645, 26], true)
    until(role, 2, (actor) => actor.left > level.exits[role].left - 3 || state.finishedAt)
  }
  finish()
})

test('the purple lifts of design 31 go up on the right and down on the left, one storey each', () => {
  const [upperLeft, lowerLeft, upperRight, lowerRight] = level.platforms
  assert.equal(upperLeft.top + upperLeft.travel, lowerLeft.top)
  assert.equal(lowerLeft.travel, upperLeft.travel)
  assert.equal(lowerRight.top + lowerRight.travel, upperRight.top)
  assert.equal(upperRight.travel, lowerRight.travel)
  // Down, the left one lies level between the red button and the ledge beside it.
  assert.equal(lowerLeft.top + lowerLeft.travel, level.pads[2].top)
  // Either of them rides from one end to the other, and the lifts come back when the button is let go.
  for (const [index, shaft] of [upperLeft, lowerLeft, upperRight, lowerRight].entries())
    for (const role of [0, 1])
      for (const inset of [16, shaft.width / 2, shaft.width - 16]) {
        const state = begin(level)
        const place = (offset) => ({ left: shaft.left + inset, top: shaft.top + offset })
        const rider = state.players[role]
        const partner = state.players[1 - role]
        // The slope of the ceiling leaves no room to stand at the right end of the highest storey.
        if (index === 0 && inset > 40) continue
        Object.assign(rider, still, place(0))
        for (const held of [true, false, true]) {
          for (let time = 0; time < 200; time++) {
            Object.assign(partner, still, held ? onPurple : { left: 900, top: 670 })
            advance(level, state, [0, 0])
          }
          assert.ok(settled(state, held), index + ' stopped')
          const { left, top } = place(held ? shaft.travel : 0)
          assert.deepEqual([rider.left, rider.top, rider.grounded], [left, top, true])
        }
      }
})

test('whoever waits for the lower left lift of design 31 beside the shaft does not hold it up', () => {
  const [, lift] = level.platforms
  for (const role of [0, 1])
    for (const from of [160, 330])
      for (let stop = 184; stop <= 310; stop += 2) {
        const state = begin(level)
        const [waiter, partner] = [state.players[role], state.players[1 - role]]
        Object.assign(waiter, still, { left: from, top: 412 })
        // Walks up to the edge and stops there, or falls into the shaft.
        for (let time = 0; time < 90; time++) {
          const distance = stop - waiter.left
          press(
            state,
            role,
            Math.abs(distance) < 3 || Math.sign(distance) !== Math.sign(245 - from)
              ? 0
              : distance > 0
                ? 2
                : 1,
          )
        }
        if (waiter.top !== 412) continue
        for (let time = 0; time < 200; time++) {
          Object.assign(partner, still, onPurple)
          advance(level, state, [0, 0])
        }
        assert.equal(state.platforms[1].offset, lift.travel, role + ' waits at ' + waiter.left)
        assert.equal(waiter.top, 412)
      }
})

// The slope of the ceiling is lower than a head at the right end. The lift waits there.
test('whoever rides the upper left lift of design 31 against the ceiling gets off with a step to the left', () => {
  const [lift] = level.platforms
  for (const role of [0, 1])
    for (let left = 206; left <= 282; left += 4)
      for (const pause of [130, 200]) {
        const state = begin(level)
        const partner = state.players[1 - role]
        const rider = state.players[role]
        for (let time = 0; time < 140; time++) {
          Object.assign(partner, still, onPurple)
          advance(level, state, [0, 0])
        }
        Object.assign(rider, still, { left, top: 326 })
        Object.assign(partner, still, { left: 900, top: 670 })
        for (let time = 0; time < pause; time++) advance(level, state, [0, 0])
        for (let time = 0; time < 240 && rider.left > 180; time++) press(state, role, 1)
        assert.deepEqual([rider.top, rider.left < 181], [240, true], role + ' from ' + left)
        for (let time = 0; time < 120; time++) advance(level, state, [0, 0])
        assert.equal(state.platforms[0].offset, 0, 'stopped by ' + left)
        assert.equal(lift.top, 240)
      }
})

test('the red hatch of design 31 fills the way down beside it for as long as somebody holds the button', () => {
  const hatch = level.platforms[4]
  assert.equal(hatch.left + hatch.travel, 99)
  assert.equal(hatch.left + hatch.travel + hatch.width, 176)
  for (const role of [0, 1])
    for (const keys of [0, 1, 2, 5, 6]) {
      const state = stage(
        [
          { left: 230, top: 540 },
          { left: 340, top: 540 },
        ],
        waiting,
      )
      const [actor, partner] = [state.players[role], state.players[1 - role]]
      const walk = (time) => (keys & 4 ? (keys & 3) | (time % 45 < 10 ? 4 : 0) : keys)
      Object.assign(partner, still, { left: 133, top: 408 })
      for (let time = 0; time < 90; time++) advance(level, state, [0, 0])
      Object.assign(actor, still, { left: 140, top: 520, grounded: false })
      for (let time = 0; time < 300; time++) {
        press(state, role, walk(time))
        assert.ok(actor.top <= 561.01, 'past the hatch with ' + keys)
      }
      Object.assign(partner, still, { left: 340, top: 540 })
      Object.assign(actor, still, { left: 140, top: 561 })
      for (let time = 0; time < 200; time++) advance(level, state, [0, 0])
      assert.equal(state.platforms[4].offset, 0)
      assert.equal(actor.top, 670, 'held up by nothing')
    }
})

test('whoever is in the way of the red hatch of design 31 gets out and lets it close', () => {
  for (const role of [0, 1])
    for (let top = 540; top <= 670; top += 10)
      for (const left of [112, 125, 138, 151, 163]) {
        const state = stage(
          [
            { left: 230, top: 540 },
            { left: 340, top: 540 },
          ],
          waiting,
        )
        const [actor, partner] = [state.players[role], state.players[1 - role]]
        Object.assign(partner, still, { left: 133, top: 408 })
        for (let time = 0; time < 20; time++) advance(level, state, [0, 0])
        Object.assign(actor, still, { left, top, grounded: false })
        for (let time = 0; time < 200; time++) advance(level, state, [0, 0])
        assert.ok(actor.grounded, 'hanging from ' + left + ',' + top)
        // Whoever stands on the post below is taller than the space there. One step to the right is enough.
        if (actor.top < 641 && actor.top > 561.01)
          for (let time = 0; time < 200; time++) press(state, role, 2)
        assert.equal(state.platforms[4].offset, 99, 'stopped by ' + left + ',' + top)
      }
})

test('Water stays below in design 31 once the ball has raised the gate', () => {
  let west = 0
  for (const open of [false, true])
    for (let run = 0; run < 30; run++) {
      const chance = random(run * 7907 + 3)
      const state = stage([undefined, { left: 480 + chance() * 700, top: 520 }], open ? dropped : waiting)
      const [, water] = state.players
      if (open) {
        for (let time = 0; time < 200; time++) advance(level, state, [0, 0])
        assert.equal(state.gates[0], 1)
        Object.assign(water, still, { left: 760 + chance() * 380, top: 670 })
      } else Object.assign(water, still, { left: 620, top: 568 })
      let keys = 0
      let until = 0
      for (let time = 0; time < 2400; time++) {
        if (time >= until) {
          keys = (chance() < 0.7 ? 1 : 2) | (chance() < 0.5 ? 4 : 0)
          until = time + 6 + chance() * 50
        }
        press(state, 1, keys)
        const out = water.left < 484 || (water.top <= 493 && water.left < 760)
        if (open) assert.ok(!out, 'out at ' + water.left + ',' + water.top)
        else if (out) {
          west++
          break
        }
      }
    }
  assert.ok(west > 15, 'the open way was found only ' + west + ' times')
})

test('the gate of design 31 opens the doors and closes the way above them', () => {
  assert.deepEqual(gateEdges(gate, 0), [588, 670])
  assert.deepEqual(gateEdges(gate, 1), [506, 588])
  // Risen, it touches the tip of the island beside it, so nothing shines through.
  const tip = level.ramps.find((ramp) => ramp.left === gate.left + 16 && ramp.end === 492)
  assert.ok(tip && tip.top > 506)
  for (const role of [0, 1])
    for (const open of [false, true])
      for (const jumps of [false, true])
        for (const [top, from, direction] of [
          [670, 440, 1],
          [568, 620, -1],
        ]) {
          const spots = role ? [undefined, { left: from, top }] : [{ left: from, top }]
          const state = stage(spots, open ? dropped : waiting)
          const actor = state.players[role]
          for (let time = 0; time < 200; time++) {
            Object.assign(actor, still, { left: from, top })
            advance(level, state, [0, 0])
          }
          assert.equal(state.gates[0], open ? 1 : 0)
          let passed = false
          for (let time = 0; time < 200; time++) {
            press(state, role, (direction > 0 ? 2 : 1) | (jumps && time % 40 < 20 ? 4 : 0))
            passed ||= (actor.left - gate.left) * direction > 0
          }
          const where = JSON.stringify([role, open, jumps, top, actor.left, actor.top])
          assert.equal(passed, top === 670 ? open : !open, where)
        }
})

test('whoever stands where the gate of design 31 comes up is pushed aside and can walk on', () => {
  for (const role of [0, 1])
    for (let left = 462; left <= 540; left += 6) {
      const top = left < 478 ? 548 + (20 * (left - 455)) / 23 : 568
      const state = stage([], waiting)
      Object.assign(state.balls[0], dropped)
      const actor = state.players[role]
      Object.assign(actor, still, { left, top })
      for (let time = 0; time < 260; time++) {
        const before = actor.left
        advance(level, state, [0, 0])
        const [upper, lower] = gateEdges(gate, state.gates[0])
        const clear = Math.abs(actor.left - gate.left) > 27.9 || actor.top <= upper + 0.01
        assert.ok(clear || actor.top - 45 >= lower - 0.01, 'in the gate from ' + left)
        assert.ok(Math.abs(actor.left - before) < 4, 'thrown aside from ' + left)
      }
      assert.equal(state.gates[0], 1, 'stopped by ' + left)
      // The corner left of the gate has a way out over its upper edge. Only Water ever gets there.
      if (!role || actor.left > gate.left) continue
      let out = false
      for (let time = 0; time < 300 && !out; time++) {
        press(state, role, time % 80 < 60 ? 6 : 2)
        out = actor.grounded && actor.top <= 492 && actor.left > 547
      }
      assert.ok(out, 'locked in from ' + left)
    }
})

test('the ball of design 31 waits for the red button, and one press is enough', () => {
  for (let left = 16; left <= 52; left += 4) {
    const state = stage([{ left: 230, top: 540 }], { left, top: 561 })
    for (let time = 0; time < 200; time++) advance(level, state, [0, 0])
    assert.equal(state.balls[0].top, 561)
    Object.assign(state.players[0], still, { left: 133, top: 408 })
    for (let time = 0; time < 200; time++) advance(level, state, [0, 0])
    assert.ok(state.active & green, 'no green from ' + left)
    Object.assign(state.players[0], still, { left: 230, top: 540 })
    for (let time = 0; time < 300; time++) advance(level, state, [0, 0])
    assert.equal(state.gates[0], 1, 'closed again from ' + left)
  }
})

test('nobody lets the ball of design 31 fall by just walking over the red button', () => {
  for (const role of [0, 1])
    for (const direction of [-1, 1])
      for (const left of [16, 34, 52]) {
        const start = { left: direction > 0 ? 99 : 190, top: 412 }
        const state = stage(role ? [undefined, start] : [start], { left, top: 561 })
        const actor = state.players[role]
        for (let time = 0; time < 200; time++) {
          const walking = actor.left > 98 && actor.left < 195
          press(state, role, walking ? (direction > 0 ? 2 : 1) : 0)
        }
        assert.ok(direction > 0 ? actor.left > 170 : actor.left < 98, 'stood still')
        assert.equal(state.balls[0].top, 561)
        assert.equal(state.gates[0], 0)
      }
})

test('however Fire pushes the ball of design 31, it lands on the red hatch', () => {
  for (let run = 0; run < 60; run++) {
    const chance = random(run * 77 + 5)
    const state = stage([{ left: 160 + chance() * 40, top: 326 }, onPurple])
    const [ball] = state.balls
    let keys = 1
    let until = 30
    for (let time = 0; time < 1500 && ball.top < 560; time++) {
      if (time >= until) {
        keys = (chance() < 0.7 ? 1 : chance() < 0.6 ? 2 : 0) | (chance() < 0.25 ? 4 : 0)
        until = time + 5 + chance() * 50
      }
      const [fire] = state.players
      // Whoever has left the shelf walks back onto it.
      if (fire.top > 330 || fire.top < 250) Object.assign(fire, still, { left: 190, top: 326 })
      press(state, 0, keys)
    }
    assert.ok(Math.abs(ball.top - 561) < 1 && ball.left < 68, run + ' at ' + ball.left + ',' + ball.top)
  }
})

test('nobody falls through the shaft of design 31 or stays in it', () => {
  for (const role of [0, 1])
    for (const ball of [undefined, { left: 34, top: 561 }])
      for (let left = 13; left <= 85; left += 6) {
        const drop = { left, top: 400, grounded: false }
        const state = begin(level)
        if (ball) Object.assign(state.balls[0], ball)
        const actor = state.players[role]
        Object.assign(actor, drop)
        for (let time = 0; time < 120; time++) advance(level, state, [0, 0])
        assert.ok(actor.top < 505, 'too deep at ' + actor.left)
        let out = false
        for (let time = 0; time < 300 && !out; time++) {
          press(state, role, 2 | (actor.grounded && !actor.held ? 4 : 0))
          out = actor.grounded && actor.left > 100 && actor.top <= 412
        }
        assert.ok(out, 'stuck from ' + left)
      }
  for (let run = 0; run < 40; run++) {
    const chance = random(run * 7919 + 1)
    const state = stage([undefined, { left: 16 + chance() * 50, top: 430 }], waiting)
    let keys = 0
    let until = 0
    for (let time = 0; time < 600; time++) {
      if (time >= until) {
        keys = (chance() < 0.5 ? 1 : 2) | (chance() < 0.5 ? 4 : 0)
        until = time + 4 + chance() * 40
      }
      press(state, 1, keys)
      const [, water] = state.players
      assert.ok(water.left > 68 || water.top < 515, 'below the teeth')
    }
  }
})

// Only Fire can reach the upper button, so the first thing a curious Fire does must not end the game.
test('a Fire who drops into the right-hand room of design 31 first climbs back to the start', () => {
  for (let edge = 1180; edge >= 1138; edge -= 6)
    for (const pause of [2, 20, 80]) {
      const state = begin(level)
      const [fire] = state.players
      for (let time = 0; time < 160; time++) press(state, 0, 2)
      assert.ok(fire.grounded && fire.top === 222 && fire.left > 1180, 'not in the room')
      // One jump onto the end of the slope, and another one from there whenever Fire likes.
      let jumped = -1
      let landed = -1
      let back = false
      for (let time = 0; time < 400 && !back; time++) {
        if (jumped < 0 && fire.left <= edge) jumped = time
        if (jumped >= 0 && landed < 0 && time > jumped + 20 && fire.grounded) landed = time
        const first = jumped >= 0 && landed < 0 && time - jumped < 25
        const second = landed >= 0 && time - landed > pause && time - landed < pause + 30
        press(state, 0, 1 | (first || second ? 4 : 0))
        back = fire.grounded && fire.top === 98 && fire.left < 1067
      }
      assert.ok(back, 'kept in the room from ' + edge + ' after ' + pause)
    }
})

test('Fire cannot get past the lower pool of design 31 on foot, only over the ledge', () => {
  for (let edge = 748; edge >= 676; edge -= 4)
    for (const hold of [4, 12, 30]) {
      const state = stage([{ left: 745, top: 492 }])
      const [fire] = state.players
      let jumped = -1
      for (let time = 0; time < 300 && state.dead < 0; time++) {
        if (jumped < 0 && fire.left <= edge) jumped = time
        press(state, 0, 1 | (jumped >= 0 && time - jumped < hold ? 4 : 0))
        assert.ok(fire.left > 552 || fire.top < 480, 'across the pool')
      }
    }
})

// Runs in one direction, jumps at a point and keeps both keys down.
function jumpFrom(edge, [role, start, direction, landing, other]) {
  const spots = role ? [other, start] : [start, other]
  const state = stage(spots)
  const actor = state.players[role]
  let jumped = -1
  for (let time = 0; time < 260 && state.dead < 0; time++) {
    if (jumped < 0 && (actor.left - edge) * direction >= 0) jumped = time
    press(state, role, (direction > 0 ? 2 : 1) | (jumped >= 0 && time - jumped < 30 ? 4 : 0))
    const { left, top } = actor
    const [first, last, height] = landing
    if (jumped >= 0 && actor.grounded && left > first && left < last && Math.abs(top - height) < 12)
      return true
  }
  return false
}

test('every jump that design 31 asks for forgives an early or a late take-off', () => {
  for (const role of [0, 1])
    for (const [name, take, ...jump] of [
      ['plateau to ledge', 718, { left: 745, top: 492 }, -1, [558, 690, 412]],
      ['ledge over the poison', 544, { left: 640, top: 412 }, -1, [276, 392, 402]],
      ['back over the poison', 369, { left: 310, top: 412 }, 1, [522, 676, 402]],
    ])
      for (const early of [-12, -6, 0, 6, 12])
        assert.ok(jumpFrom(take + early, [role, ...jump]), role + ' ' + name + ' at ' + (take + early))
  for (const [name, take, ...jump] of [
    ['over the upper poison', 974, { left: 1040, top: 98 }, -1, [640, 833, 135]],
    ['back over it', 812, { left: 760, top: 122 }, 1, [952, 1067, 98]],
  ])
    for (const early of [-12, -6, 0, 6, 12])
      assert.ok(jumpFrom(take + early, [0, ...jump]), name + ' at ' + (take + early))
})

test('the boards of design 31 turn right over under a weight at their end and stay as they stop', () => {
  for (const [index, { center, top, drop, limit }] of level.swings.entries()) {
    assert.equal(limit, undefined)
    for (const side of [-1, 1]) {
      const state = stage([undefined, { left: center + side * 45, top: top + drop }])
      const [, water] = state.players
      const drive = state.swings[index]
      let turned = 0
      let lying = 0
      for (let time = 0; time < 1500; time++) {
        const before = drive.tilt
        advance(level, state, [0, 0])
        // Whoever has slid into the poison is out of the way.
        if (state.dead >= 0) {
          state.dead = -1
          Object.assign(water, still, { left: 71, top: 97 })
        }
        const step = drive.tilt - before
        turned += Math.abs(step) > 1.6 ? step - Math.sign(step) * Math.PI : step
        if (time === 1200) lying = drive.tilt
      }
      assert.ok(turned * side > 2, index + ' turned only ' + turned.toFixed(2))
      assert.equal(drive.tilt, lying)
    }
  }
})

// Water needs the swings only once, but from any position they may hang in. The plans change keys at random.
test('Water gets over both swings of design 31 however they hang', () => {
  for (const [index, from, top, goal] of [
    [0, 262, 163, 456],
    [1, 640, 248, 842],
  ])
    for (let degrees = -90; degrees < 90; degrees += 15) {
      const chance = random(degrees + 100 * index + 7)
      let crossed = 0
      let plans = 0
      while (crossed < 3 && plans < 200) {
        plans++
        const state = begin(level)
        const [, water] = state.players
        state.swings[index].tilt = (degrees * Math.PI) / 180
        Object.assign(water, still, { left: from, top })
        const edge = from + chance() * 42
        let keys = 6
        let until = 20
        let since = 0
        for (let time = 0; time < 420 && state.dead < 0; time++) {
          if (since || water.left >= edge) since++
          if (since >= until) {
            keys = (chance() < 0.65 ? 2 : chance() < 0.5 ? 0 : 1) | (chance() < 0.55 ? 4 : 0)
            until = since + 8 + chance() * 35
          }
          press(state, 1, since ? keys : 2)
          if (!water.grounded || water.left < goal) continue
          crossed++
          break
        }
      }
      assert.equal(crossed, 3, 'swing ' + index + ' at ' + degrees + ' only ' + crossed + ' times')
    }
})
