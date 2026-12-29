// The twenty-third drawn level, played from start to finish with ordinary key presses.
import test from 'node:test'
import assert from 'node:assert/strict'
import { validate } from '../admin/model.js'
import { begin, advance } from '../public/physics.js'
import { design, player } from './play.js'

// Over the stones in the poison to the ledge at the right wall.
function crossPoison({ leap, until }, role) {
  leap(role, 1, [215, 318, 608], true)
  until(role, 2, (actor) => actor.left > 240)
  leap(role, 1, [405, 500, 592], true)
  leap(role, 1, [596, 745, 612], true)
  leap(role, 1, [796, 880, 562], true)
  leap(role, 1, [996, 1106, 608], true)
  leap(role, 1, [1130, 1190, 534], true)
}
// Back to the left over the middle way, with a jump for the own gem in each hollow, and onto the fan.
function runBack({ leap, until }, role) {
  leap(role, -1, [960, 1080, 454], true)
  if (role) {
    until(1, 1, (actor) => actor.left < 745)
    leap(1, -1, [600, 745, 454], true)
    until(1, 1, (actor) => actor.left < 190)
    leap(1, -1, [100, 190, 460, 30], true)
  } else {
    until(0, 1, (actor) => actor.left < 640)
    leap(0, -1, [540, 600, 425, 20], true)
  }
  until(role, 1, (actor) => actor.left < 52)
}
// From the wind over the hill and through the hollow to the seesaw.
function toSeesaw({ leap, until }, role) {
  until(role, 0, (actor) => actor.top < 268)
  until(role, 2, (actor) => actor.top === 324)
  if (role) until(role, 2, (actor) => actor.left > 440)
  leap(role, 1, [500, 625, 295, 20], true)
}
const plank = design(23).seesaws[0]
const { limit } = plank

test('design 23 can be finished with every gem', () => {
  const level = design(23)
  assert.deepEqual(validate(level), [])
  const game = player(level)
  const { state, leap, until, finish } = game
  const [fire, water] = state.players
  const [box] = state.crates
  const [beam] = state.seesaws
  for (const role of [0, 1]) crossPoison(game, role)
  for (const role of [0, 1]) runBack(game, role)
  // Fire goes ahead over the plank and climbs to the crate.
  toSeesaw(game, 0)
  assert.equal(beam.angle, -limit)
  until(0, 2, (actor) => actor.left > 1080)
  leap(0, 1, [1129, 1190, 224, 13], true)
  until(0, 2, (actor) => actor.left > 1175)
  // The left end is the heavier one and has come down again. Water waits on it.
  until(0, 0, () => beam.angle === -limit)
  toSeesaw(game, 1)
  until(1, 2, (actor) => actor.left > 575)
  assert.equal(beam.angle, -limit)
  // The crate comes down on the right arm and lifts Water up to the ledge.
  leap(0, -1, [1101, 1138, 126])
  until(0, 1, () => box.top > 130)
  until(1, 0, () => beam.angle === limit)
  assert.ok(water.top < 180)
  leap(1, -1, [290, 560, 120], true)
  until(1, 1, (actor) => actor.left < 166)
  // Its weight keeps the plank up for Fire as well.
  until(0, 1, (actor) => actor.left < 600)
  assert.equal(beam.angle, limit)
  leap(0, -1, [290, 560, 120], true)
  until(0, 1, () => fire.left < 66 || state.finishedAt)
  finish()
})

const still = { horizontal: 0, velocity: 0, grounded: true }
const doors = [
  { left: 66, top: 174 },
  { left: 166, top: 174 },
]
const press = (level, state, role, keys) => advance(level, state, role ? [0, keys] : [keys, 0])
const plankAt = (state, left) => plank.top + (left - plank.center) * Math.tan(state.seesaws[0].angle)
const rides = (state, { left, top }) =>
  Math.abs(left - plank.center) <= plank.width / 2 && Math.abs(top - plankAt(state, left)) < 1
const settled = ({ seesaws, crates }) =>
  seesaws[0].angle === limit && crates[0].left > 900 && crates[0].top > 240
// Everyone starts at a door unless told otherwise. The box may already lie somewhere on the plank.
function stage(level, spots, box, angle = -limit) {
  const state = begin(level)
  state.seesaws[0].angle = angle
  for (const role of [0, 1]) Object.assign(state.players[role], still, doors[role], spots[role])
  if (box) Object.assign(state.crates[0], { left: box, top: plankAt(state, box) })
  return state
}
const starts = [
  { left: 240, top: 274 },
  { left: 440, top: 324 },
  { left: 900, top: 302 },
  { left: 1180, top: 212 },
]

// Below the raised right arm of the plank, or on the steps beside it, with the way under the middle too low.
const behindPlank = (state, actor) =>
  state.seesaws[0].angle < 0 &&
  !rides(state, actor) &&
  ((actor.left > 565 && actor.top > 200) || (actor.left > 1050 && actor.top > 126))
// Up the steps at the right and with a jump onto the stone of the box.
function climbSteps(state, actor) {
  if (actor.top !== 212 && actor.grounded) return walk(state, actor, 1180)
  if (actor.grounded) return actor.left < 1172 ? 2 : actor.held ? 0 : 4
  return actor.left > 1150 ? (actor.top < 135 ? 1 : actor.velocity < 0 ? 0 : 2) : actor.top < 135 ? 1 : 2
}
// What somebody presses who wants to walk to a place on the upper way: over the box and the steps. From behind
// the plank the way back leads over the stone of the box.
function walk(state, actor, goal) {
  if (goal < plank.center && behindPlank(state, actor)) return climbSteps(state, actor)
  const direction = Math.sign(goal - actor.left)
  if (Math.abs(goal - actor.left) < 3) return 0
  const { left, top } = actor
  const [box] = state.crates
  const gap = (box.left - left) * direction
  const boxed =
    gap > 0 && gap < 62 && top > box.top - 46 && top - 45 < box.top && (goal - box.left) * direction > -30
  const stopped = direction > 0 && left > 1040 && left < 1130 && top > 236
  return (direction > 0 ? 2 : 1) | ((boxed || stopped) && !actor.held ? 4 : 0)
}
// Brings the box to the right end of the plank, wherever it is, without any help.
function sendBox(state, role) {
  const actor = state.players[role]
  const [box] = state.crates
  if (box.top < 127) {
    if (actor.top === 126) return 1
    return climbSteps(state, actor)
  }
  // Past the middle it still has to outweigh the heavy left end.
  if (box.left > plank.center + 160) return 0
  if (!rides(state, actor) && actor.top > 300 && actor.left > 565) return walk(state, actor, 530)
  return actor.left < box.left - 36 ? 2 : walk(state, actor, box.left - 45)
}
const onLedge = ({ left, top }) => top <= 174 && left < 562
// Where the partner waits: on the low end as soon as the box is out of the way, or on the steps at the right.
function wait(state, actor) {
  const [box] = state.crates
  const ahead = state.players.some(({ left, top }) => left > 1085 && top < 215)
  if (actor.left > plank.center && actor.top > 200) return walk(state, actor, 1180)
  return walk(state, actor, box.top < 127 ? (ahead ? 575 : 535) : box.left > 720 ? 575 : 535)
}
// Up the plank and over to the ledge, with the box as the counterweight.
function climb(state, role) {
  const actor = state.players[role]
  if (onLedge(actor)) return actor.left < doors[role].left + 5 ? 0 : 1
  if (!actor.grounded && actor.top > 250) return actor.left < 830 ? 2 : 1
  if (rides(state, actor) || !actor.grounded)
    return actor.left < 600 && actor.left > 540
      ? 1 | (actor.held ? 0 : 4)
      : actor.left < 540
        ? 2
        : walk(state, actor, 540)
  return walk(state, actor, 540)
}

test('either player of design 23 alone brings the box to the right end, wherever it lies', () => {
  const level = design(23)
  for (const role of [0, 1])
    for (const spot of starts)
      for (const [box, angle] of [
        [0, -limit],
        [0, limit],
        [575, -limit],
        [640, -limit],
        [740, -limit],
        [812, -limit],
        [830, limit],
        [960, limit],
      ]) {
        // Nobody fits below the arm that is down.
        if (angle === limit && spot.left === 900) continue
        const state = stage(level, role ? [{}, spot] : [spot, {}], box, angle)
        for (let time = 0; time < 2400 && !settled(state); time++)
          press(level, state, role, sendBox(state, role))
        const where = JSON.stringify([role, spot, box, state.players[role].left, state.players[role].top])
        assert.ok(settled(state) && state.dead < 0, where + ' ' + state.crates[0].left)
      }
})

test('one player of design 23 brings the box back even from the hollow left of the plank', () => {
  const level = design(23)
  for (const role of [0, 1])
    for (const [left, top, ...beside] of [
      [400, 324, 340, 500],
      [440, 324, 370, 500],
      [470, 324, 380, 530],
      [545, 290, 440],
    ])
      for (const from of beside) {
        const spot = { left: from, top: from > 520 ? 290 : 300 }
        const state = stage(level, role ? [{}, spot] : [spot, {}])
        const actor = state.players[role]
        actor.grounded = false
        const [box] = state.crates
        Object.assign(box, { left, top })
        let behind = false
        let jumped = -30
        for (let time = 0; time < 3000 && !settled(state); time++) {
          const gap = box.left - actor.left
          behind = gap > 56 || (behind && gap >= 30)
          // A hop over the box to get behind it,
          const near = Math.abs(gap) < (behind ? 36 : 62) && actor.top > box.top - 40
          if (actor.grounded && near && time - jumped > (behind ? 90 : 30)) jumped = time
          press(level, state, role, (behind ? 2 : 1) | (time - jumped < 10 ? 4 : 0))
        }
        const where = JSON.stringify([role, left, from, box.left, box.top, actor.left, actor.top])
        assert.ok(settled(state), where)
      }
})

test('from any place on the upper way of design 23 both reach their doors', () => {
  const level = design(23)
  // One sees to the box while the other steps aside. Then both run for the ledge, also at the same moment.
  const carryOn = (state, role) => {
    if (settled(state) || onLedge(state.players[role])) return climb(state, role)
    if (role !== Number(onLedge(state.players[0]))) return wait(state, state.players[role])
    // The box does not go down before the partner has a place to be lifted from.
    const [actor, partner] = [state.players[role], state.players[1 - role]]
    const left = partner.left < 560 && !onLedge(partner)
    return left && state.crates[0].top < 127 && actor.top < 127 ? 0 : sendBox(state, role)
  }
  for (const first of starts)
    for (const second of starts)
      for (const [box, angle] of [
        [0, -limit],
        [0, limit],
        [575, -limit],
        [700, -limit],
        [900, limit],
        [1075, limit],
      ])
        for (const delay of [0, 60]) {
          if (angle === limit && [first, second].some(({ left }) => left === 900)) continue
          // With the box at the right end already, the raised left end is out of reach from the left.
          if (box >= 900 && [first, second].some(({ left }) => left < 560)) continue
          const state = stage(level, [first, second], box, angle)
          for (let time = 0; time < 4800 && !state.finishedAt && state.dead < 0; time++)
            advance(level, state, [carryOn(state, 0), time < delay ? 0 : carryOn(state, 1)])
          const where = state.players
            .map(({ left, top }) => Math.round(left) + ',' + Math.round(top))
            .join(' ')
          assert.ok(state.finishedAt, JSON.stringify([first, second, box, delay]) + ' ' + where)
        }
})

test('nobody of design 23 gets up to the doors alone without the box', () => {
  const level = design(23)
  // The plank is down on the right. Run back to the left over it and jump, also with a hop before.
  for (const from of [900, 1000, 1070])
    for (const hop of [0, 980, 940, 900, 860, 820, 780, 740, 700, 660])
      for (let leap = 760; leap >= 545; leap -= 10) {
        if (hop && leap > hop - 40) continue
        const state = stage(level, [{ left: from, top: 0 }], 0, limit)
        const [actor] = state.players
        actor.top = plankAt(state, from)
        const pending = hop ? [hop, leap] : [leap]
        let pressed = 0
        for (let time = 0; time < 300 && actor.left > 530; time++) {
          if (actor.grounded && actor.left <= pending[0]) pressed = time + (pending.shift() && 12)
          advance(level, state, [1 | (time < pressed ? 4 : 0), 0])
          assert.ok(!onLedge(actor), JSON.stringify([from, hop, leap]))
        }
      }
})

test('in design 23 one can climb to the box although the partner already waits on the low end', () => {
  const level = design(23)
  for (const role of [0, 1])
    for (const spot of [562, 575, 600, 650, 700])
      for (const pause of [0, 1, 30]) {
        const state = stage(level, [])
        const [actor, partner] = [state.players[role], state.players[1 - role]]
        Object.assign(partner, { left: spot, top: plankAt(state, spot) })
        Object.assign(actor, { left: 760, top: plankAt(state, 760) })
        // Up the plank until the stone stops the way, a jump onto the box, over it and back against it.
        for (let time = 0; time < 400 && actor.left < 1027.9; time++) press(level, state, role, 2)
        for (let time = 0; time < pause; time++) press(level, state, role, 0)
        for (let time = 0; time < 200 && actor.left < 1108; time++)
          press(level, state, role, 2 | (time < 12 ? 4 : 0))
        const where = JSON.stringify([role, spot, pause, actor.left, actor.top])
        assert.ok(actor.left >= 1108 && actor.top <= 126, where)
        for (let time = 0; time < 400 && state.seesaws[0].angle < limit; time++)
          press(level, state, role, state.crates[0].top < 127 ? 1 : 0)
        assert.ok(state.seesaws[0].angle === limit && partner.top < 206, where)
      }
})

test('a partner of design 23 who steps on the low end too early presses nobody into the stone', () => {
  const level = design(23)
  for (const role of [0, 1])
    for (let left = 1000; left <= 1075; left += 5)
      for (const keys of [0, 4]) {
        const state = stage(level, [], 0, limit)
        const [actor, partner] = [state.players[role], state.players[1 - role]]
        Object.assign(actor, { left, top: plankAt(state, left) })
        Object.assign(partner, { left: 600, top: plankAt(state, 600) })
        for (let time = 0; time < 400; time++) {
          press(level, state, role, keys)
          const inside = Math.abs(actor.left - 1083) < 55 && actor.top > 126.02 && actor.top < 194.98
          assert.ok(!inside || actor.left < 1028.1, [role, left, keys, actor.left, actor.top] + '')
        }
        // The plank waits for whoever stands below the stone. From in front of it a jump leads onto the box.
        for (let time = 0; time < 200 && actor.left > 1020 && rides(state, actor); time++)
          press(level, state, role, 1)
        for (let time = 0; time < 1200 && state.crates[0].top < 127; time++) {
          const ahead = actor.left > 1020 && actor.left < 1100 && actor.top < 190 && actor.top !== 126
          press(level, state, role, ahead ? 2 | (time % 60 < 12 ? 4 : 0) : sendBox(state, role))
        }
        assert.ok(state.crates[0].top >= 127, [role, left, keys, actor.left, actor.top] + '')
      }
})

test('the falling box of design 23 lifts the partner wherever they wait and however it is pushed', () => {
  const level = design(23)
  for (const role of [0, 1])
    for (const spot of [562, 575, 600, 640, 690])
      for (const follow of ['stays', 'walks after it', 'jumps after it', 'pushes in bits']) {
        const top = plankAt({ seesaws: [{ angle: -limit }] }, spot)
        const waiting = { left: spot, top }
        const pushing = { left: 1115, top: 126 }
        const state = stage(level, role ? [waiting, pushing] : [pushing, waiting])
        const [partner, actor] = [state.players[1 - role], state.players[role]]
        const [box] = state.crates
        let landed = 0
        let lifted = 0
        for (let time = 0; time < 1200 && !lifted; time++) {
          const pause = follow === 'pushes in bits' && time % 40 > 12
          const jump = follow === 'jumps after it' && actor.top === 126 && actor.left < 1060 ? 4 : 0
          const goes =
            box.top < 126.01 || (follow.endsWith('after it') && (actor.top < 127 || !actor.grounded))
          press(level, state, role, goes && !pause ? 1 | jump : 0)
          if (box.grounded && box.top > 180) landed ||= time
          if (state.seesaws[0].angle === limit) lifted = time
        }
        const where = [role, spot, follow, partner.top].join(' ')
        assert.ok(lifted && lifted - landed < 110 && partner.top < 206, where + ' ' + (lifted - landed))
        // From up there the ledge is one jump away.
        for (let time = 0; time < 300 && !onLedge(partner); time++)
          advance(level, state, role ? [climb(state, 0), 0] : [0, climb(state, 1)])
        assert.ok(onLedge(partner), where)
      }
})

test('nobody finds a foothold on the far side of the box of design 23', () => {
  const level = design(23)
  for (const role of [0, 1])
    for (const angle of [-limit, 0, limit])
      for (let left = 900; left <= 1030; left += 10)
        for (const ahead of [0, 12, 200]) {
          const state = stage(level, [], 0, angle)
          const actor = state.players[role]
          Object.assign(actor, { left, top: plankAt(state, left) })
          for (let time = 0; time < 200; time++) {
            press(level, state, role, (time < 6 ? 4 : 0) | (time >= ahead ? 2 : 0))
            assert.ok(state.crates[0].left < 1063.01, 'pushed to ' + state.crates[0].left)
          }
        }
})

test('the box of design 23 never falls off the right end of the plank through all kinds of play', () => {
  const level = design(23)
  level.exits = level.exits.map((exit) => ({ ...exit, left: -500 }))
  let seed = 23
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
  const spots = [...starts, { left: 1115, top: 126 }, { left: 600, top: 302 }]
  for (let game = 0; game < 60; game++) {
    const pick = () => spots[Math.floor(random() * spots.length)]
    const state = stage(level, [game % 2 ? spots[4] : pick(), pick()])
    const [box] = state.crates
    const keys = [0, 0]
    const until = [0, 0]
    for (let time = 0; time < 2400; time++) {
      for (const role of [0, 1])
        if (time >= until[role]) {
          const chance = random()
          keys[role] = (chance < 0.45 ? 2 : chance < 0.9 ? 1 : 0) | (random() < 0.35 ? 4 : 0)
          until[role] = time + 3 + Math.floor(random() * 70)
        }
      if (time < 90 && game % 2) keys[0] = 1
      advance(level, state, keys)
      for (const actor of state.players)
        if (actor.top > 420 || onLedge(actor)) Object.assign(actor, still, pick())
      const off = box.top > 130 && box.left > 1075.1
      // Only where the head of the partner keeps the plank from sinking is it pushed on over the end.
      if (off && state.seesaws[0].angle < limit - 0.1) break
      assert.ok(!off, 'game ' + game + ' box at ' + box.left + ',' + box.top)
    }
  }
})

test('every jump that design 23 asks for leaves room for the thumb', () => {
  const level = design(23)
  // How many ticks in a row a jump may start in, with the direction held, let go early or pressed late.
  const chances = (role, spot, direction, [from, to, top, slack = 1]) => {
    const course = stage(level, role ? [{}, spot] : [spot, {}])
    const steer = direction > 0 ? 2 : 1
    let good = 0
    for (let time = 0; time < 100 && course.dead < 0; time += 2) {
      const lands = [
        [0, 200],
        [0, 60],
        [0, 40],
        [14, 200],
      ].some(([late, hold]) => {
        if (!course.players[role].grounded) return false
        const state = structuredClone(course)
        for (let tick = 0; tick < 200 && state.dead < 0; tick++) {
          press(level, state, role, (tick >= late && tick < hold ? steer : 0) | (tick < 6 ? 4 : 0))
          const { left, top: feet, grounded } = state.players[role]
          if (tick > 8 && grounded) return left > from && left < to && Math.abs(feet - top) <= slack
        }
        return false
      })
      if (lands) good += 2
      for (let tick = 0; tick < 2; tick++) press(level, course, role, steer)
    }
    return good
  }
  const at = (left, top) => ({ left, top })
  for (const role of [0, 1])
    for (const jump of [
      [at(100, 656), 1, [215, 319, 608]],
      [at(235, 608), 1, [400, 506, 592]],
      [at(425, 592), 1, [588, 749, 612]],
      [at(620, 612), 1, [791, 885, 562]],
      [at(812, 562), 1, [991, 1112, 608]],
      [at(1015, 608), 1, [1126, 1190, 534]],
      [at(1184, 534), -1, [959, 1083, 454]],
      [at(460, 324), 1, [500, 700, 295, 12]],
      [at(1030, 302), 1, [1129, 1190, 224, 13]],
    ]) {
      const good = chances(role, ...jump)
      assert.ok(good >= 20, good + ' ticks for ' + JSON.stringify([role, ...jump]))
    }
  // The step below the box is short: a jump from anywhere on it reaches the stone.
  for (const role of [0, 1])
    for (let left = 1162; left <= 1184; left += 2)
      assert.ok(chances(role, at(left, 212), -1, [1100, 1138, 126]) >= 2, 'from ' + left)
})

test('the fan of design 23 carries both players at once up to the hill', () => {
  const level = design(23)
  for (const apart of [0, 30, 60]) {
    const state = stage(level, [
      { left: 20, top: 484 },
      { left: 20 + apart, top: 484 },
    ])
    for (let time = 0; time < 300; time++) advance(level, state, [0, 0])
    for (const { top } of state.players) assert.ok(top < 274, 'hovers at ' + top)
    for (let time = 0; time < 180; time++) advance(level, state, [2, 2])
    for (const { left, top } of state.players) assert.ok(left > 200 && top >= 274, left + ',' + top)
  }
})
