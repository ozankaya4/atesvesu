import { jumpSpeed } from '../physics.js'

// How the two behave on the stage between the levels: the bow after a level, by its grade, and the life before and
// after it. Times are seconds, places are units of the scene, and everybody is seen as somebody who looks to the right.
const { sin, cos, PI, exp, max, abs, tanh, floor } = Math

// A line through places in time, each [when, value]. It is smooth, never leaves the room between two places and rests
// at every turn. What swings over its goal does so by its own weight, further down.
function line(places) {
  const slopes = places
    .slice(1)
    .map(([when, value], index) => (value - places[index][1]) / (when - places[index][0]))
  const heading = places.map((place, index) => {
    const [before, after] = [slopes[index - 1], slopes[index]]
    return before * after > 0 ? (2 * before * after) / (before + after) : 0
  })
  return (time) => {
    const next = places.findIndex(([when]) => when > time)
    if (next < 1) return places.at(next)[1]
    const [[from, start], [to, end]] = [places[next - 1], places[next]]
    const share = (time - from) / (to - from)
    const rest = 1 - share
    const bend = heading[next - 1] * rest - heading[next] * share
    return (
      start * rest * rest * (1 + 2 * share) +
      end * share * share * (3 - 2 * share) +
      (to - from) * share * rest * bend
    )
  }
}

// ---- Phrases ----
// Each names the parts that move and the places of their lines. Nothing in them starts or ends together.

// A bow. A breath lifts the chest, the trunk goes down while a paw slides ahead, the head follows late, and when the
// back is up again it still hangs. `stay` is the time below.
function bow(start, { depth = 1, pace = 1, stay = 0.5 } = {}) {
  const down = (time) => start + time * pace
  const up = (time) => down(0.8) + stay + time * pace
  return {
    lean: [
      [down(0), 0],
      [down(0.3), -0.15],
      [down(0.76), 0.49 * depth],
      [up(0), 0.53 * depth],
      [up(0.42), -0.05],
      [up(0.7), 0],
    ],
    sink: [
      [down(0.04), 0],
      [down(0.27), -0.7],
      [down(0.7), 4.2 * depth],
      [up(0.02), 4.7 * depth],
      [up(0.36), -0.5],
      [up(0.62), 0],
    ],
    head: [
      [down(0.06), 0],
      [down(0.38), -0.2],
      [down(0.92), 0.78 * depth],
      [up(0.14), 0.84 * depth],
      [up(0.62), -0.1],
      [up(0.92), 0],
    ],
    tail: [
      [down(0.1), 0],
      [down(0.36), -0.26],
      [down(0.84), 0.44 * depth],
      [up(0.08), 0.36 * depth],
      [up(0.56), -0.12],
      [up(0.86), 0],
    ],
    farAhead: [
      [down(0.34), 0],
      [down(0.66), 9 * depth],
      [up(0.16), 9 * depth],
      [up(0.44), 0],
    ],
    farUp: [
      [down(0.34), 0],
      [down(0.48), 2.6 * depth],
      [down(0.66), 0],
      [up(0.16), 0],
      [up(0.3), 2.2 * depth],
      [up(0.44), 0],
    ],
    nearAhead: [
      [down(0.42), 0],
      [down(0.74), -3 * depth],
      [up(0.24), -3 * depth],
      [up(0.52), 0],
    ],
    shut: [[down(0.62), up(0.34)]],
  }
}
// A leap: he gathers himself, stretches, and is thrown as high as the time in the air allows, for the pull of the
// ground is the same for everybody. `over` is a somersault, `round` a turn about the rod that holds a puppet.
const pull = 570
function leap(start, { air, gather = 0.4, over = 0, round = 0, soft = 1 }) {
  const [off, back] = [start + gather, start + gather + air]
  return {
    leaps: [{ off, back, height: (pull * air * air) / 8, over, round }],
    sink: [
      [start, 0],
      [off - 0.12, 6.4],
      [off, -1.6],
      [back, -0.6],
      [back + 0.09, 6.8 * soft],
      [back + 0.34 * soft, -0.6],
      [back + 0.52 * soft, 0],
    ],
    lean: [
      [start + 0.03, 0],
      [off - 0.14, 0.12],
      [off, -0.2],
      [off + air * 0.5, 0.16],
      [back, -0.06],
      [back + 0.12, 0.2],
      [back + 0.42 * soft, 0],
    ],
    head: [
      [start + 0.06, 0],
      [off - 0.1, 0.24],
      [off + 0.04, -0.24],
      [off + air * 0.5, 0.2],
      [back - 0.04, -0.1],
      [back + 0.15, 0.34],
      [back + 0.5 * soft, 0],
    ],
    tail: [
      [start + 0.08, 0],
      [off - 0.08, -0.36],
      [off + 0.12, 0.3],
      [back, 0.24],
      [back + 0.4, 0],
    ],
  }
}
const nod = (start, depth = 0.3, span = 0.5) => ({
  head: [
    [start, 0],
    [start + span * 0.22, -depth * 0.25],
    [start + span * 0.56, depth],
    [start + span, 0],
  ],
  lean: [
    [start + span * 0.1, 0],
    [start + span * 0.6, depth * 0.3],
    [start + span * 1.1, 0],
  ],
})
// The chest fills, and then everything lets go at once except for the mane, which comes last.
const sigh = (start, stay) => ({
  lean: [
    [start, 0],
    [start + 0.62, -0.14],
    [start + 1.12, 0.17],
    [start + 1.2 + stay, 0.15],
    [start + 1.75 + stay, 0],
  ],
  sink: [
    [start + 0.04, 0],
    [start + 0.58, -0.9],
    [start + 1.08, 3.4],
    [start + 1.24 + stay, 3],
    [start + 1.8 + stay, 0],
  ],
  head: [
    [start + 0.08, 0],
    [start + 0.68, -0.17],
    [start + 1.26, 0.5],
    [start + 1.36 + stay, 0.46],
    [start + 1.95 + stay, 0],
  ],
  tail: [
    [start + 0.1, 0],
    [start + 0.7, 0.16],
    [start + 1.34, -0.5],
    [start + 1.5 + stay, -0.46],
    [start + 2.2 + stay, 0],
  ],
  jaw: [
    [start + 0.3, 0],
    [start + 0.62, -0.06],
    [start + 0.84, 0.24],
    [start + 1.3, 0.05],
    [start + 1.5 + stay, 0],
  ],
  brow: [
    [start + 0.5, 0],
    [start + 1.1, 2],
    [start + 1.4 + stay, 1.6],
    [start + 1.9 + stay, 0],
  ],
  shut: [[start + 0.86, start + 1.3 + stay * 0.6]],
})
// Laughter shakes the jaw first and the body a moment later.
const laugh = (start, times = 3) => ({
  jaw: Array.from({ length: times * 2 + 1 }, (blank, index) => [start + index * 0.1, index % 2 ? 0.24 : 0]),
  sink: Array.from({ length: times * 2 + 1 }, (blank, index) => [
    start + 0.04 + index * 0.1,
    index % 2 ? 1 : 0,
  ]),
  head: [
    [start - 0.02, 0],
    [start + 0.16, -0.2],
    [start + times * 0.2, -0.14],
    [start + times * 0.2 + 0.36, 0],
  ],
})
// Phrases one after the other. A part that two of them move goes from the last place of the one to the first of the
// other.
function join(...phrases) {
  const whole = {}
  for (const phrase of phrases)
    for (const [part, places] of Object.entries(phrase)) whole[part] = [...(whole[part] || []), ...places]
  return whole
}

// ---- What they play ----
// Where the pupil can go: to the friend, to those who watch, up to the seal, down to the paws.
const [friend, us, seal, paws] = [
  [2.1, 0.1],
  [-2.3, 0.1],
  [1.7, -0.6],
  [0.6, 0.9],
]
const look = (...places) => ({ looks: places })
const brows = (...places) => ({ brow: places })
const plays = {
  // Both leap, he head over heels, and he cannot wait. Then they bow, she lower and longer, and he laughs.
  A: [
    join(
      look([0, friend], [0.3, seal], [1.5, us], [2.9, friend], [3.7, us]),
      leap(0.1, { air: 0.76, over: -1 }),
      bow(1.72, { stay: 0.42, pace: 0.92 }),
      laugh(3.42, 3),
      leap(4.3, { air: 0.32, gather: 0.2, soft: 0.7 }),
    ),
    join(
      look([0, friend], [0.7, us], [2.2, us], [4.6, friend]),
      leap(0.36, { air: 0.88, gather: 0.48, round: 1, soft: 1.25 }),
      bow(2.3, { stay: 0.7, pace: 1.12 }),
      nod(4.5, 0.16, 0.6),
    ),
  ],
  // A deep bow. He is up too early, sees that she is still down, and goes down once more.
  B: [
    join(
      look([0, friend], [0.5, us], [2.1, friend], [2.75, paws], [3.4, friend], [4.3, us]),
      brows([0, 0], [0.16, 1.5], [0.6, 0], [2.0, 0], [2.24, 2.4], [2.6, 0]),
      nod(0.1, 0.2, 0.4),
      bow(0.56, { stay: 0.3, pace: 0.9 }),
      bow(2.36, { depth: 0.6, stay: 0.32, pace: 0.62 }),
      laugh(3.7, 2),
    ),
    join(
      look([0, friend], [0.8, us], [3.5, friend], [4.8, us]),
      bow(0.82, { depth: 1.05, stay: 0.95, pace: 1.2 }),
      brows([3.5, 0], [3.7, 1.6], [4.6, 0]),
      nod(4, 0.14, 0.5),
    ),
  ],
  // He sighs. She gives a small bow, looks over, and nods: again.
  C: [
    join(look([0, seal], [1.5, paws], [2.3, friend], [3.8, us]), sigh(0.1, 0.5), nod(2.9, 0.28, 0.5)),
    join(
      look([0, us], [1.1, friend], [3.2, seal], [4, us]),
      nod(0.5, 0.42, 0.9),
      brows([1.5, 0], [1.8, 1.8], [2.9, 0]),
      nod(2.3, 0.22, 0.5),
    ),
  ],
}
// Small things that somebody does who stands and waits.
const habits = [
  [
    join(laugh(0.2, 2), look([0, us], [0.9, friend])),
    // He yawns.
    {
      head: [
        [0, 0],
        [0.7, -0.3],
        [1.5, -0.24],
        [2.1, 0],
      ],
      jaw: [
        [0.1, 0],
        [0.8, 0.34],
        [1.4, 0.3],
        [1.8, 0],
      ],
      lean: [
        [0, 0],
        [0.8, -0.1],
        [2, 0],
      ],
      shut: [[0.45, 1.7]],
    },
    join(leap(0, { air: 0.3, gather: 0.22, soft: 0.7 }), look([0, us], [1.2, friend])),
  ],
  [
    // She stretches.
    join(bow(0, { depth: 0.5, pace: 1.5, stay: 0.4 }), look([0, friend], [2.4, us])),
    join(nod(0.2, 0.16, 0.6), brows([0, 0], [0.3, 2], [1.4, 0]), look([0, us], [1.6, friend])),
    // One slow sweep of the tail.
    {
      tail: [
        [0, 0],
        [0.6, 0.34],
        [1.3, -0.2],
        [1.9, 0.12],
        [2.6, 0],
      ],
      head: [
        [0.3, 0],
        [1, -0.12],
        [2.2, 0],
      ],
      looks: [
        [0, us],
        [1.9, seal],
      ],
    },
  ],
]
const still = () => 0
const learned = new Map()
// The lines of a play, made once.
function learn(play) {
  if (!learned.has(play))
    learned.set(play, {
      ...play,
      ...Object.fromEntries(
        ['lean', 'sink', 'head', 'tail', 'jaw', 'brow', 'farAhead', 'farUp', 'nearAhead'].map((part) => [
          part,
          play[part] ? line(play[part]) : still,
        ]),
      ),
      length: max(
        ...Object.entries(play)
          .filter(([part]) => part !== 'leaps' && part !== 'shut')
          .map(([, places]) => places.at(-1)[0]),
        0,
      ),
    })
  return learned.get(play)
}

// ---- What follows by its own weight ----
// Each hangs from the head, the trunk or the piece before it: where it points at rest, how quickly it swings, how soon
// it calms down, how much a jolt moves it, and how much of the lean of what carries it its weight takes back.
const loose = [
  {
    front: { from: 'head', way: [-0.1, -1], haste: 13, calm: 0.24, jolt: 0.2 },
    back: { from: 'head', way: [-0.9, -0.4], haste: 11, calm: 0.26, jolt: 0.24 },
    beard: { from: 'head', way: [0.1, 1], haste: 12, calm: 0.3, jolt: 0.16, weight: 0.5 },
    tail: { from: 'lean', way: [-1, 0.1], haste: 10, calm: 0.3, jolt: 0.27 },
    bend: { from: 'tail', way: [-0.3, -1], haste: 11, calm: 0.2, jolt: 0.24 },
  },
  {
    front: { from: 'head', way: [0.4, -0.9], haste: 10, calm: 0.24, jolt: 0.2, weight: 0.12 },
    back: { from: 'lean', way: [-0.7, -0.7], haste: 9, calm: 0.24, jolt: 0.24 },
    tail: { from: 'lean', way: [-0.8, 0.6], haste: 9, calm: 0.34, jolt: 0.16 },
    bend: { from: 'tail', way: [-1, -0.1], haste: 9.5, calm: 0.28, jolt: 0.12 },
    rise: { from: 'bend', way: [-0.3, -0.95], haste: 10, calm: 0.24, jolt: 0.12 },
    fin: { from: 'rise', way: [0.6, -0.8], haste: 10, calm: 0.2, jolt: 0.2 },
  },
]
// How long such a piece is, and the most that it bends away from its pin. Nothing is torn off by a hard landing.
const [long, supple] = [22, 0.8]
const step = 1 / 120

export class Player {
  constructor(role) {
    this.role = role
    this.clock = -1
    this.start = 0
    this.play = learn({})
    this.pupil = friend
    // The two do nothing small at the same moment.
    this.next = 3 + role * 4
  }
  // From here on he plays what the grade asks for, or he only stands there. Without motion the picture shows the one
  // moment that tells the most.
  enter(now, delay, grade, still) {
    this.perform(grade ? plays[grade][this.role] : {}, still ? 0 : now + delay)
    if (still) for (let moment = 0; moment < 1.6; moment += 0.1) this.advance(moment)
    else this.advance(now)
  }
  perform(play, time) {
    this.play = learn(play)
    this.start = time
    this.next = time + this.play.length + 3 + this.role * 4
  }
  // One more moment of his life. Now and then he does something small.
  live(time, other) {
    if (time > this.next && other) this.next = time + 1.3
    if (time > this.next) {
      const turn = floor(time / 7) + this.role
      const list = habits[this.role]
      this.perform(list[turn % list.length], time)
      this.next += ((turn * 5) % 4) + 3 - this.role * 2.5
    }
    this.advance(time)
  }
  get busy() {
    return this.clock < this.start + this.play.length
  }
  // Where he looks when nothing calls: now here, now there, a different while each time.
  wander(time) {
    const slow = time * 0.37 + this.role * 5.3
    const mood = sin(slow) + sin(slow * 2.7 + 1) * 0.8 + sin(slow * 4.3 + this.role) * 0.6
    return mood > 0.7 ? us : mood > -0.6 ? friend : mood > -1.3 ? seal : paws
  }
  // How the body stands at a moment, before anything loose follows.
  body(time) {
    const { play, role, pupil } = this
    const now = time - this.start
    const drift = sin(time * 0.7 + role * 2) * 0.012 + sin(time * 0.43 + role) * 0.01
    const pose = {
      lean: play.lean(now) + drift,
      sink: play.sink(now),
      // The head follows the eye a little.
      head: play.head(now) + drift * 2 + (pupil[1] - 0.1) * 0.07,
      tail: play.tail(now) + sin(time * 0.9 + role * 3) * 0.05,
      jaw: play.jaw(now),
      brow: play.brow(now),
      paws: { farFront: [play.farAhead(now), play.farUp(now)], nearFront: [play.nearAhead(now), 0] },
      height: 0,
      spin: 0,
      whirl: 0,
      face: 1,
    }
    const jump = play.leaps?.find(({ off, back }) => now >= off && now < back)
    if (jump) {
      const share = (now - jump.off) / (jump.back - jump.off)
      pose.air = 2 * share - 1
      pose.height = 4 * jump.height * share * (1 - share)
      // Whoever draws in his legs turns faster.
      const turned = share - 0.11 * sin(2 * PI * share)
      pose.spin = 2 * PI * jump.over * turned
      pose.whirl = (2 * PI * jump.over * (1 - 0.22 * PI * cos(2 * PI * share))) / (jump.back - jump.off)
      pose.face = cos(2 * PI * jump.round * turned)
    }
    return pose
  }
  // Lets the loose pieces follow, always by the same small step, however many pictures there are in a second. After a
  // pause they hang still.
  advance(time) {
    if (abs(time - this.clock) > 0.4) {
      this.clock = time - step
      this.swings = this.before = null
    }
    while (this.clock < time) this.follow((this.clock += step))
  }
  follow(time) {
    const { play } = this
    const now = time - this.start
    const called = now < play.length && play.looks?.findLast(([when]) => when <= now)
    const goal = called ? called[1] : this.wander(time)
    this.pupil = this.pupil.map((value, axis) => value + (goal[axis] - value) * (1 - exp(-26 * step)))
    const pose = (this.pose = this.body(time))
    // Everything is seen from the body, also while it turns over in the air.
    const turns = { head: pose.head, lean: pose.lean }
    const [across, down] = [sin(pose.lean), pose.sink - pose.height]
    const places = { head: [12 * across, down + 9 * across], lean: [0, down - 13 * across] }
    const before = this.before || { places, speeds: null, whirl: 0 }
    const [along, aside] = [cos(pose.spin), sin(pose.spin)]
    const [speeds, jolts] = [{}, {}]
    for (const [name, place] of Object.entries(places)) {
      speeds[name] = place.map((value, axis) => (value - before.places[name][axis]) / step)
      const [right, under] = speeds[name].map((value, axis) => value - (before.speeds || speeds)[name][axis])
      jolts[name] = [right * along + under * aside, under * along - right * aside]
    }
    const swings = {}
    for (const [name, look] of Object.entries(loose[this.role])) {
      const { from, way, haste, calm, jolt, weight = 0 } = look
      const parent = turns[from]
      const base = jolts[from] ? from : 'lean'
      let [angle, rate] = this.swings?.[name] || [parent, 0]
      rate += (haste * haste * (parent - weight * turns[base] - angle) - 2 * calm * haste * rate) * step
      // It stays behind when that which carries it is moved.
      rate += (jolt * (way[1] * jolts[base][0] - way[0] * jolts[base][1])) / long
      rate -= jolt * (pose.whirl - before.whirl) + calm * haste * pose.whirl * step * 0.5
      angle += rate * step
      turns[name] = parent + supple * tanh((angle - parent) / supple)
      swings[name] = [turns[name], rate]
      this.angles[name] = turns[name] - parent
    }
    this.swings = swings
    this.before = { places, speeds, whirl: pose.whirl }
  }
  angles = {}
  // What the puppet has to know.
  get part() {
    const { pose, angles, play, pupil } = this
    const now = this.clock - this.start
    return {
      ...pose,
      ...{ front: angles.front, back: angles.back, beard: angles.beard },
      tail: [pose.tail + angles.tail, angles.bend, angles.rise, angles.fin],
      look: play.shut?.some(([from, to]) => now >= from && now < to) && 'lid',
      gaze: pupil,
    }
  }
  get actor() {
    const { air } = this.pose
    return air === undefined
      ? { grounded: true, velocity: 0 }
      : { grounded: false, velocity: air * jumpSpeed }
  }
}
