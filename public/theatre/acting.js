import { jumpSpeed } from '../physics.js'
import { habits, nothing, places } from './plays.js'

// How the two come alive on the stage between the levels. plays.js says what they do; here they breathe and look about,
// and whatever is loose on them follows.
const { sin, cos, PI, exp, abs, tanh, floor } = Math
const { friend, us, seal, paws } = places

// ---- What follows by its own weight ----
// Each hangs from the head, the trunk or the piece before it: where it points at rest, how quickly it swings, how soon
// it calms down, how much a jolt moves it, and how much of the lean of what carries it its weight takes back.
const loose = [
  {
    front: { from: 'head', way: [-0.1, -1], haste: 13, calm: 0.22, jolt: 0.34 },
    back: { from: 'head', way: [-0.9, -0.4], haste: 11, calm: 0.24, jolt: 0.4 },
    beard: { from: 'head', way: [0.1, 1], haste: 12, calm: 0.28, jolt: 0.3, weight: 0.5 },
    tail: { from: 'lean', way: [-1, 0.1], haste: 10, calm: 0.28, jolt: 0.36 },
    bend: { from: 'tail', way: [-0.3, -1], haste: 11, calm: 0.2, jolt: 0.34 },
  },
  {
    front: { from: 'head', way: [0.4, -0.9], haste: 10, calm: 0.22, jolt: 0.34, weight: 0.12 },
    back: { from: 'lean', way: [-0.7, -0.7], haste: 9, calm: 0.22, jolt: 0.4 },
    tail: { from: 'lean', way: [-0.8, 0.6], haste: 9, calm: 0.32, jolt: 0.22 },
    bend: { from: 'tail', way: [-1, -0.1], haste: 9.5, calm: 0.28, jolt: 0.12 },
    rise: { from: 'bend', way: [-0.3, -0.95], haste: 10, calm: 0.24, jolt: 0.12 },
    fin: { from: 'rise', way: [0.6, -0.8], haste: 10, calm: 0.2, jolt: 0.3 },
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
    this.play = nothing
    this.pupil = this.goal = friend
    this.blink = 0
    // The two do nothing small at the same moment.
    this.next = 3 + role * 4
  }
  // From here on he plays a bow, or he only stands there. Without motion the picture shows one moment of it.
  enter(now, delay, bow, still) {
    this.perform(bow ? bow[this.role] : nothing, still ? 0 : now + delay)
    if (still) for (let moment = 0; moment < still; moment += 0.1) this.advance(moment)
    else this.advance(now)
  }
  perform(play, time) {
    this.play = play
    this.start = time
    this.next = time + play.length + 3 + this.role * 4
  }
  // One more moment of his life. Now and then he does something small, but never while the other one is at it.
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
      lean: play.read('lean', now) + drift,
      sink: play.read('sink', now),
      // The head follows the eye a little.
      head: play.read('head', now) + drift * 2 + (pupil[1] - 0.1) * 0.07,
      tail: play.read('tail', now) + sin(time * 0.9 + role * 3) * 0.05,
      jaw: play.read('jaw', now),
      brow: play.read('brow', now),
      paws: {
        farFront: [play.read('farAhead', now), play.read('farUp', now)],
        nearFront: [play.read('nearAhead', now), 0],
      },
      height: 0,
      spin: 0,
      whirl: 0,
      face: 1,
    }
    const jump = play.leaps.find(({ off, back }) => now >= off && now < back)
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
    const called = now < play.length && play.looks.findLast(([when]) => when <= now)
    const goal = called ? called[1] : this.wander(time)
    // Whoever looks from one side to the other blinks on the way.
    if (abs(goal[0] - this.goal[0]) > 3) this.blink = time + 0.1
    this.goal = goal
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
      look: (this.clock < this.blink || play.shut.some(([from, to]) => now >= from && now < to)) && 'lid',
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
