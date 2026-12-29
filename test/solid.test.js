// Every plank, basket and platform is solid all round: nothing gets into it from the side or through it from below.
import test from 'node:test'
import assert from 'node:assert/strict'
import { begin, advance, liftTop } from '../public/physics.js'
import { basketTop, platformDepth, turnedDeck } from '../public/machines.js'
import { normalize } from '../admin/model.js'

const ground = 661
const scene = (details) =>
  normalize(
    {
      name: 'Deneme',
      par: 60,
      floors: [{ left: 0, top: ground, width: 1200, depth: 19 }],
      gems: [{ left: 60, top: 60, role: 2 }],
      exits: [
        { left: 40, top: ground },
        { left: 100, top: ground },
      ],
      spawns: [
        { left: 560, top: ground, face: 1 },
        { left: 1150, top: ground, face: 1 },
      ],
      ...details,
    },
    { id: 7, kind: 'gem' },
  )
const between = (value, least, most) => Math.max(least, Math.min(most, value))
// Each part hangs around 600. "at" tells the upper edge at a place, "ends" where the part begins and stops.
const slabAt = (top, left, width, depth = platformDepth) => ({
  at: () => top,
  ends: [left, left + width],
  depth,
})
const parts = {
  seesaw: (height, slant) => {
    const limit = 0.25
    return {
      details: {
        seesaws: [{ top: height, center: 600, width: 300, limit, start: slant * limit, bias: slant * 600 }],
      },
      shape: (level, state) => ({
        at: (left) => height + (between(left, 450, 750) - 600) * Math.tan(state.seesaws[0].angle),
        ends: [450, 750],
        depth: platformDepth,
      }),
    }
  },
  basket: (height) => ({
    details: {
      pulleys: [{ top: height, centers: [600, 900], width: 140, travel: 20, start: 0, axle: 60, offset: 0 }],
    },
    shape: (level, state) => slabAt(basketTop(level.pulleys[0], 0, state.pulleys[0].travel), 530, 140),
  }),
  platform: (height) => ({
    details: { platforms: [{ left: 530, top: height, width: 140, channel: 0, travel: 40 }] },
    shape: () => slabAt(height, 530, 140),
  }),
  'sliding platform': (height) => ({
    details: { platforms: [{ left: 530, top: height, width: 140, channel: 0, travel: 90, sideways: true }] },
    shape: () => slabAt(height, 530, 140),
  }),
  lift: (height) => ({
    details: { lifts: [{ left: 530, top: height, width: 140 }] },
    shape: (level, state) => slabAt(liftTop(height, state.ticks), 530, 140, 18),
  }),
  'turned gate': (height) => ({
    details: {
      gates: [{ left: 541, top: height + 118, channel: 0, length: 118, turns: true }],
      pads: [{ left: 1100, top: ground, channel: 0, lever: true, rest: 1 }],
    },
    shape: (level) => {
      const { left, top, width } = turnedDeck(level.gates[0])
      return slabAt(top, left, width)
    },
  }),
}
const bodies = {
  player: { half: 12, tall: 45, of: (state) => state.players[0], feet: (body) => body.top },
  crate: { half: 23, tall: 46, of: (state) => state.crates[0], feet: (body) => body.top - body.rise },
  ball: { half: 16, tall: 32, of: (state) => state.balls[0], feet: (body) => body.top },
}
// How far a body reaches into a part, measured along its shortest way out.
function depthInside({ at, ends, depth }, { half, tall, feet }, body) {
  const [low, high] = [body.left - half, body.left + half]
  // A crate whose middle is past an edge tips over it, as it does at a ledge.
  const sideways = Math.min(high - ends[0], ends[1] - low) - (half === 23 ? half : 0)
  if (sideways <= 0) return 0
  const middle = between(body.left, ends[0], ends[1])
  const under = Math.max(at(between(low, ...ends)), at(between(high, ...ends))) + depth
  return Math.max(0, Math.min(sideways, feet(body) - at(middle), under - (feet(body) - tall)))
}
const extras = {
  player: {},
  crate: { crates: [{ left: 300, top: ground }] },
  ball: { balls: [{ left: 300, top: ground }] },
}
const kinds = Object.keys(parts).flatMap((part) =>
  Object.keys(bodies).flatMap((kind) =>
    (part === 'seesaw' ? [-1, 0, 1] : [0]).map((slant) => [part, kind, slant]),
  ),
)
function stage(part, kind, height, slant) {
  const { details, shape } = parts[part](height, slant)
  const level = scene({ ...details, ...extras[kind] })
  const state = begin(level)
  // Let a gate turn over first.
  if (level.gates.length) state.latches = 1
  state.players[0].left = 40
  for (let time = 0; time < 150; time++) advance(level, state, [0, 0])
  if (level.gates.length) assert.equal(state.gates[0], 1)
  const size = bodies[kind]
  return {
    level,
    state,
    size,
    body: size.of(state),
    inside: () => depthInside(shape(level, state), size, size.of(state)),
  }
}
// Standing on a slanted plank the outer edge of the foot dips into it a little.
const allowed = 5

for (const [part, kind, slant] of kinds) {
  const name = `${part}${slant ? (slant > 0 ? ' with its right end down' : ' with its left end down') : ''}`
  test(`a ${kind} does not get into a ${name} from the side`, () => {
    for (const height of part === 'turned gate' ? [440, 500, 560] : [470, 540, 600])
      for (const from of [-1, 1])
        for (const fall of [-140, -80, -45, -30, -10, 5, 20])
          for (const pace of [1, 2.2, 3.5]) {
            const { level, state, body, inside, size } = stage(part, kind, height, slant)
            const reach = part === 'seesaw' ? 150 : 70
            const top = Math.min(ground, height + size.tall + fall)
            Object.assign(body, { left: 600 + from * (reach + size.half + 6), top, velocity: 0 })
            Object.assign(body, { horizontal: -from * pace, grounded: top === ground })
            if (inside()) continue
            for (let time = 0; time < 90; time++) {
              advance(level, state, [kind === 'player' ? (from > 0 ? 1 : 2) : 0, 0])
              assert.ok(
                inside() <= allowed,
                [
                  height,
                  from,
                  fall,
                  pace,
                  'tick',
                  time,
                  'depth',
                  inside().toFixed(1),
                  body.left,
                  body.top,
                ].join(' '),
              )
            }
          }
  })
  test(`a ${kind} does not get up through a ${name} from below`, () => {
    for (const height of part === 'turned gate' ? [470, 540, 560] : [470, 540, 575])
      for (let left = part === 'seesaw' ? 445 : 525; left <= (part === 'seesaw' ? 755 : 675); left += 10)
        for (const pace of [-2, 0, 2]) {
          const { level, state, body, inside, size } = stage(part, kind, height, slant)
          Object.assign(body, { left, top: ground - 1, horizontal: pace, velocity: 0 })
          if (inside()) continue
          Object.assign(body, { velocity: -3.9, grounded: false })
          for (let time = 0; time < 120; time++) {
            advance(level, state, [kind === 'player' ? (pace < 0 ? 1 : pace > 0 ? 2 : 0) : 0, 0])
            assert.ok(
              inside() <= allowed,
              [height, left, pace, 'tick', time, 'depth', inside().toFixed(1), body.left, body.top].join(' '),
            )
          }
        }
  })
}

test('nobody jumps up through the bar of a swing or stands in it', () => {
  for (const height of [470, 540, 575])
    for (let left = 525; left <= 675; left += 10)
      for (const pace of [-2, 0, 2]) {
        const level = scene({ swings: [{ top: height - 100, center: 600, width: 140, drop: 100, start: 0 }] })
        const state = begin(level)
        const actor = state.players[0]
        Object.assign(actor, { left, top: ground - 1, horizontal: pace, velocity: -3.9, grounded: false })
        for (let time = 0; time < 120; time++) {
          advance(level, state, [pace < 0 ? 1 : pace > 0 ? 2 : 0, 0])
          assert.ok(
            !actor.grounded || actor.top > ground - 0.01,
            [height, left, pace, time, actor.left, actor.top].join(' '),
          )
        }
      }
})

test('whatever lifts somebody against stone stops there instead of passing through them', () => {
  // The bottom of the stone above, and what rises below it with a rider on top.
  const roof = 345
  const stone = { left: 660, top: roof - 30, width: 80, depth: 30 }
  const floors = [{ left: 0, top: ground, width: 1200, depth: 19 }, stone]
  const seesaw = { top: 400, center: 600, width: 300, limit: 0.25, start: 0.25, bias: -600 }
  const pulley = { top: 410, centers: [300, 700], width: 140, travel: 40, start: -40, axle: 60, offset: 0 }
  const lifts = [
    [
      { seesaws: [seesaw] },
      (state, left) => 400 + (between(left, 450, 750) - 600) * Math.tan(state.seesaws[0].angle),
    ],
    [
      { pulleys: [pulley], crates: [{ left: 300, top: 370, weight: 3 }] },
      (state) => basketTop(pulley, 1, state.pulleys[0].travel),
    ],
  ]
  for (const [details, surface] of lifts)
    for (const role of [0, 1])
      for (const [keys, place] of [0, 4].flatMap((held) =>
        [649, 650, 651, 652, 655, 660, 700, 740, 748, 751].map((left) => [held, left]),
      )) {
        const level = scene({ ...details, floors })
        const state = begin(level)
        const rider = state.players[role]
        Object.assign(state.players[1 - role], { left: 40 })
        Object.assign(rider, {
          left: place,
          top: surface(state, place),
          horizontal: 0,
          velocity: 0,
          grounded: true,
        })
        const lowest = surface(state, place)
        for (let time = 0; time < 300; time++) {
          advance(level, state, role ? [0, keys] : [keys, 0])
          const [feet, deck] = [rider.top, surface(state, rider.left)]
          assert.ok(
            feet <= deck + 0.6,
            `the surface at ${deck} passed the feet at ${rider.left},${feet} from ${place}`,
          )
          const under = rider.left > 648.01 && rider.left < 751.99
          assert.ok(!under || feet - 45 >= roof - 0.02, `head in the stone at ${rider.left},${feet - 45}`)
        }
        assert.ok(surface(state, place) < lowest - 5, 'nothing rose')
      }
})
