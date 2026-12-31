import { speed, jumpSpeed, plateRise } from '../physics.js'
import { footPose, stride } from './stride.js'
import { bake, inks, lamp } from './hide.js'
import { flow, mark, outline, trace } from './pen.js'
import { isEmptied, letGoOnReturn } from '../scene/renew.js'
import * as fire from './fire.js'
import * as water from './water.js'

// Two shadow figures of dyed hide. Every piece is rigid, is painted once and hangs from a pin. A frame only
// decides how far each of them turns. One unit is one unit of the scene, and (0, 0) is the ground below the hips.
// The drawings are in fire.js and water.js, the dye is in hide.js and the line in pen.js.
const { sin, cos, acos, atan2, hypot, floor, ceil, min, max, abs, PI } = Math
const cast = [
  { ...fire, dye: 'fire' },
  { ...water, dye: 'water' },
]
const ankleHeight = 3.7
// How far ahead of the near joint a leg hangs, and how far ahead of it the paw stands. No two stand alike.
const stance = {
  nearFront: { ahead: 0, stand: 0.6 },
  nearRear: { ahead: 0, stand: -2.6 },
  farFront: { ahead: 4.4, stand: 6.2 },
  farRear: { ahead: 3.4, stand: 5.2 },
}
const limbs = { Front: ['arm', 'forearm', 'paw'], Rear: ['thigh', 'shin', 'paw'] }
// What stands behind the trunk, and what lies under and over the jaw, from back to front.
const order = [
  { behind: ['tail', 'flame'], under: ['crestBack', 'beard'], over: ['crestFront'] },
  { behind: ['tail', 'bend', 'rise', 'fin', 'mane'], under: ['quiff'], over: [] },
]
// No pose reaches farther than this, except for a paw on the slant of a button. Buttons are always small.
// Whoever plays on the stage of the theatre needs more room.
const reaches = {
  still: { across: [-47, 37], down: [-66, 9] },
  playing: { across: [-60, 50], down: [-78, 14] },
}

// Below this many pixels for one unit the thin lines are left out, and the pieces are painted twice as large
// as they are shown.
const fineFrom = 4.5
// These lie over the piece that they are tied to, and there the light has to pass two hides.
const tied = new Set(['chest', 'thigh'])
let wardrobe = []
const stages = []
let returns = 0
letGoOnReturn(() => {
  returns++
  for (const entry of wardrobe) entry.doubtful = true
})
const release = ({ set }) => {
  for (const { sheet } of Object.values(set)) sheet.width = sheet.height = 0
}
// The pieces of a figure for one size, if they have been painted.
export function wornFor(role, scale) {
  const entry = wardrobe.find((other) => other.role === role && abs(other.scale / scale - 1) < 0.002)
  if (entry?.doubtful && Object.values(entry.set).some(({ sheet }) => isEmptied(sheet))) {
    wardrobe = wardrobe.filter((other) => other !== entry)
    return null
  }
  if (entry) entry.doubtful = false
  return entry?.set
}
// How many pixels a unit has in the pieces of a size.
const detail = (scale) => (scale < fineFrom ? scale * 2 : scale)
// A size in which both have been painted and that will do for the wanted one, because its pieces are large
// enough and not much too large. 0 when there is none.
export function sizeFor(wanted) {
  const near = (scale) => detail(scale) > wanted * 0.998 && detail(scale) < wanted * 2.4
  const sizes = wardrobe.map(({ scale }) => scale).filter(near)
  const off = (scale) => abs(detail(scale) - detail(wanted))
  return (
    sizes
      .sort((one, other) => off(one) - off(other))
      .find((scale) => wornFor(0, scale) && wornFor(1, scale)) || 0
  )
}
// It takes a moment to paint them, so whoever knows the size can have it done before the figure is needed, one piece
// after the other.
export function* dressing(role, scale) {
  const worn = wornFor(role, scale)
  if (worn) return worn
  const before = returns
  const fine = scale >= fineFrom
  const [density, { dye }] = [fine ? scale : scale * 2, cast[role]]
  const legs = Object.values(limbs).flat()
  const set = {}
  for (const [part, art] of Object.entries(cast[role])) {
    if (!art.steps) continue
    // In a small figure the hides do not darken each other. What lies on the trunk is dyed deeper instead.
    set[part] = bake(art, density, dye, fine, !fine && tied.has(part) ? 0.2 : 0)
    if (legs.includes(part)) set[part + 'Far'] = bake(art, density, dye, fine, 0.42)
    yield
  }
  if (wardrobe.length > 7) release(wardrobe.shift())
  wardrobe.push({ role, scale, set, doubtful: returns !== before })
  return set
}
// Has the pieces of both painted while the page goes on, a few at a time, and then calls everybody who waits for
// them. The answer takes one of them off the list, and without any the work ends.
const lists = new Map()
export function dressBoth(scale, ready) {
  if (!lists.has(scale)) {
    const steps = [0, 1].map((role) => dressing(role, scale))
    const waiting = new Set()
    const proceed = () => {
      const end = performance.now() + 8
      while (steps.length && waiting.size) {
        if (steps[0].next().done) steps.shift()
        if (performance.now() > end) return setTimeout(proceed)
      }
      lists.delete(scale)
      for (const call of waiting) call()
    }
    // First the page itself comes to the screen.
    requestAnimationFrame(() => setTimeout(proceed))
    lists.set(scale, waiting)
  }
  const waiting = lists.get(scale)
  waiting.add(ready)
  return () => waiting.delete(ready)
}
function dress(role, scale) {
  const work = dressing(role, scale)
  for (;;) {
    const { done, value } = work.next()
    if (done) return value
  }
}

// Where a piece hangs: the place of its pin and how far it has turned. It follows the piece it is tied to.
const carry = ({ pin, left, top, turn }, [across, down]) => {
  const [aside, along] = [across - pin[0], down - pin[1]]
  return [left + aside * cos(turn) - along * sin(turn), top + aside * sin(turn) + along * cos(turn)]
}
function hang(parent, pin, turn, across = 0, down = 0) {
  const [left, top] = parent ? carry(parent, pin) : pin
  return { pin, left: left + across, top: top + down, turn: (parent?.turn || 0) + turn }
}
// Two bones and a paw between a hip and an ankle. `bend` says to which side the knee goes.
export function limb([left, top], [foot, ankle], { upper, lower }, bend, tilt) {
  const [across, down] = [foot - left, ankle - top]
  const span = min(upper + lower - 0.02, max(2, hypot(across, down)))
  const inner = acos(min(1, (upper ** 2 + span ** 2 - lower ** 2) / (2 * upper * span)))
  const first = atan2(down, across) - bend * inner
  const knee = [left + cos(first) * upper, top + sin(first) * upper]
  const second = atan2(ankle - knee[1], foot - knee[0])
  const wrist = [knee[0] + cos(second) * lower, knee[1] + sin(second) * lower]
  const pin = [0, 0]
  // The bones are drawn hanging down, a quarter of a turn from here.
  return [
    { pin, left, top, turn: first - PI / 2 },
    { pin, left: knee[0], top: knee[1], turn: second - PI / 2 },
    { pin, left: wrist[0], top: wrist[1], turn: tilt },
  ]
}

// In a level only the game moves him. On the stage of the theatre he also plays: he leans on his waist and
// sinks, his paws step ahead or up, and whatever hangs from a pin can turn further than it would by itself.
const plain = {
  lean: 0,
  sink: 0,
  head: 0,
  jaw: 0,
  brow: 0,
  front: 0,
  back: 0,
  beard: 0,
  tail: [0, 0, 0, 0],
  paws: {},
}
// Everything that this moment decides: where each piece hangs, and which look he has.
function pose(actor, role, time, dying, contact, part) {
  const { pins, bones, jaw, brow, crestBack, crestFront, beard, quiff } = cast[role]
  const { load, slope } = actor
  const [bump, landing] = [actor.bump / 11, actor.landing / 7]
  const run = actor.sliding ? 0 : min(1, abs(actor.horizontal) / speed)
  const phase = (actor.distance / stride) * 2 * PI
  const breath = sin(time * 4 + role * 2)
  const push = actor.grounded && !dying ? actor.strain : 0
  const shake = push * sin(time * 64)
  const air = actor.grounded ? 0 : actor.velocity / jumpSpeed
  const hurt = dying || bump > 0.36
  const effort = max(push, load * 0.6)
  const grip = contact?.grip
  const reach = grip ? min(1, push * 1.8) : 0
  const compress = max(landing * 0.16, bump * 0.22, push * 0.21, load * 0.18)
  // How much lower than the origin the ground is below a foot. Only a button is not level.
  const drop = (foot) => {
    if (!contact?.plate) return 0
    const across = actor.left - contact.plate.left + actor.face * foot
    return contact.plate.top - actor.top - plateRise(across, contact.depression)
  }
  const under = (drop(pins.hip[0]) + drop(pins.shoulder[0])) / 2
  const bob = actor.grounded ? sin(phase * 2) * run * 2.2 + breath * (1 - run) * 0.8 + shake * 0.9 : 0
  const pitch = actor.grounded ? run * 0.08 + push * 0.23 - slope * 0.38 + load * 0.1 : air * 0.2

  // The trunk is two pieces. It folds at the waist when it lands and arches when it pushes.
  const swing = run * 0.06 * sin(phase * 2 + 0.8) + breath * 0.012
  const fold = landing * 0.2 + bump * 0.16 + load * 0.16 - push * 0.12 - abs(air) * 0.08 + swing
  const sink = under + bob + compress * 21
  const trunk = (bend) =>
    hang(null, pins.waist, pitch * 0.48 + bend + part.lean, push * 2.5, sink + part.sink)
  const at = { rump: trunk(fold * (role ? 1.3 : 1)), chest: trunk(-fold * (role ? 0.4 : 1)) }

  const leg = (side, end) => {
    const [front, near] = [end === 'Front', side === 'near']
    const step = footPose(actor, front, near)
    const brace = actor.grounded ? actor.strain : 0
    const [pin, size] = front ? [pins.shoulder, bones.front] : [pins.hip, bones.rear]
    const { ahead, stand } = stance[side + end]
    const [far, high] = part.paws[side + end] || [0, 0]
    let foot = pin[0] + stand + step.x * (1 - brace * 0.7) + brace * (front ? 3.1 : -7.4) + far
    let ankle = -ankleHeight - step.lift * (1 - brace * 0.88) + drop(foot) - high
    let { tilt } = step
    const joint = carry(front ? at.chest : at.rump, pin)
    joint[0] += ahead
    if (grip && front && near) {
      foot += (grip.x - 5 - foot) * reach
      ankle += (grip.y + 9 - ankle) * reach
      tilt = -0.62 * reach
    } else {
      // A long step rolls the paw over its claws or over its heel, and what touches the ground stays there.
      const missing = max(0, hypot(foot - joint[0], ankle - joint[1]) - size.upper - size.lower)
      const [touch, roll] = foot < joint[0] ? [8, min(0.7, missing * 0.24)] : [-2, -min(0.7, missing * 0.3)]
      foot += touch - touch * cos(roll) + ankleHeight * sin(roll)
      ankle += ankleHeight - touch * sin(roll) - ankleHeight * cos(roll)
      tilt += roll
    }
    return limb(joint, [foot, ankle], size, front ? -1 : 1, tilt)
  }
  at.legs = {}
  for (const side of ['near', 'far'])
    for (const end of ['Front', 'Rear']) at.legs[side + end] = leg(side, end)

  // The head keeps its own level, and it makes room for a paw that holds a lever. Whatever is soft in life
  // follows a little late.
  const nod = 0.02 * sin(time * 2.1 + role)
  const lift = 0.15 * breath + push * 0.46 + shake * 0.06 + run * (0.34 + 0.14 * sin(phase)) - air * 0.4
  const [drift, sway] = role ? [time * 2.3, run * 0.07] : [time * 3.1, run * 0.1]
  const late = (place) => 0.05 * sin(drift - place * 0.9) + sway * sin(phase - place * 1.1)
  if (role) {
    const [left, top] = carry(at.chest, pins.nape)
    const turn = pitch + nod - 0.08 - reach * 0.16 + part.head
    at.head = { pin: pins.neck, left: left - reach * 3, top: top + compress * 5, turn }
    at.quiff = hang(at.head, quiff.pin, air * 0.16 - run * 0.09 + late(1) * 0.7 + part.front)
    at.mane = hang(at.chest, pins.mane, air * 0.14 + run * 0.05 + late(2) * 0.6 + part.back)
    at.tail = hang(at.rump, pins.tail, late(0) - fold + part.tail[0])
    at.bend = hang(at.tail, pins.bend, lift * 0.1 + late(1) + part.tail[1])
    at.rise = hang(at.bend, pins.rise, lift * 0.1 + late(2) + part.tail[2])
    at.fin = hang(at.rise, pins.fin, late(3) * 1.2 - lift * 0.3 - fold + part.tail[3])
  } else {
    // His neck sits on the chest and goes where that leans.
    const [waist, height] = pins.waist
    const neck = carry({ pin: pins.waist, left: waist, top: height + part.sink, turn: part.lean }, pins.neck)
    const across = run * 1.2 + push * 1.9 + shake * 0.8 - reach * 4 - 0.8 + neck[0] - pins.neck[0]
    const down = 1 + under + bob * 0.68 + compress * 28 - slope * 1.9 + neck[1] - pins.neck[1]
    at.head = hang(null, pins.neck, pitch + nod - reach * 0.2 + part.head, across, down)
    at.crestBack = hang(at.head, crestBack.pin, air * 0.2 - run * 0.08 + late(2) + part.back)
    at.crestFront = hang(at.head, crestFront.pin, air * 0.1 - run * 0.12 + late(1) + part.front)
    at.beard = hang(at.head, beard.pin, air * 0.12 + run * 0.06 + late(3) * 0.6 + part.beard)
    at.tail = hang(at.rump, pins.tail, lift * 0.6 + late(0) + part.tail[0])
    at.flame = hang(at.tail, pins.flame, lift * 0.4 + late(1.4) * 1.5 + part.tail[1])
  }

  // Ateş never closes his mouth, except to grit his teeth. Su opens his only in a leap, for a heavy push or when it
  // hurts. Whoever pushes with all his strength squeezes his eyes shut.
  const clench = min(1, effort * 1.6)
  const calm = role ? max(0, -air) * 0.1 + 0.11 * clench : 0.04 * abs(air) + 0.02 * breath - 0.2 * clench
  at.jaw = hang(at.head, jaw.pin, (hurt ? (role ? 0.24 : 0.12) : calm) + part.jaw)
  at.brow = hang(at.head, brow.pin, hurt ? -0.16 : clench * 0.12, 0, (hurt ? -2.2 : clench * 1.6) - part.brow)
  const blink = (time + 0.61 * role) % 3.75 < 0.1
  const look =
    part.look || (hurt || effort > 0.5 ? 'wince' : blink ? 'lid' : effort > 0.25 ? 'squint' : 'eye')
  at[look] = at.gaze = at.head
  return { at, look, compress }
}

// The pupil of an open eye, away from the place where it is painted. The lids lie over it.
const eyes = []
function wander(pen, role, [across, down]) {
  const { gaze, dye } = cast[role]
  const eye = (eyes[role] ||= [
    ...[gaze.white, gaze.pupil].map((text) => trace(new Path2D(), outline(text).edge)),
    ...gaze.lids.map(([line, weight, look]) => trace(new Path2D(), mark(flow(line), weight, 0, look))),
  ])
  const [white, pupil, ...lids] = eye
  pen.fillStyle = lamp
  pen.fill(white)
  pen.fillStyle = inks[dye]
  pen.save()
  pen.clip(white)
  pen.translate(across, down)
  pen.fill(pupil)
  pen.restore()
  for (const lid of lids) pen.fill(lid)
}

// What stands behind the trunk and what lies in front of it, each from back to front.
function layers(at, look, role, grip, gaze) {
  const parts = (names) => names.map((name) => [name, at[name]])
  const leg = (side, end) =>
    at.legs[side + end].map((place, index) => [limbs[end][index] + (side === 'far' ? 'Far' : ''), place])
  const { behind, under, over } = order[role]
  const wandering = gaze && look === 'eye' ? ['gaze'] : []
  const [arm, face] = [leg('near', 'Front'), parts(['jaw', ...over, look, ...wandering, 'brow'])]
  const trunk = [...parts(['rump', 'chest']), ...leg('near', 'Rear')]
  // A paw that holds a lever passes in front of the face.
  const front = grip ? [...parts(under), ...face, ...arm] : [...arm, ...parts(under), ...face]
  return [
    [...leg('far', 'Front'), ...leg('far', 'Rear'), ...parts(behind)],
    [...trunk, ...front],
  ]
}

// Draws pieces one after the other. A view tells where one unit to the right and one down lead on the canvas.
function show(pen, set, pieces, { across, down, origin, eye }, blend) {
  for (const [part, { pin, left, top, turn }] of pieces) {
    const art = set[part]
    const [along, aside] = [cos(turn), sin(turn)]
    const [column, row] = [left - pin[0] * along + pin[1] * aside, top - pin[0] * aside - pin[1] * along]
    if (blend) pen.globalCompositeOperation = blend(part)
    pen.setTransform(
      across[0] * along + down[0] * aside,
      across[1] * along + down[1] * aside,
      down[0] * along - across[0] * aside,
      down[1] * along - across[1] * aside,
      across[0] * column + down[0] * row + origin[0],
      across[1] * column + down[1] * row + origin[1],
    )
    if (art) pen.drawImage(art.sheet, art.left, art.top, art.width, art.height)
    else eye(pen)
  }
}

// A figure that shrinks or comes closer says for which size its pieces are painted, or they would be painted
// anew for every frame. Outside of the levels `part` is what he plays, and `act` may hang the pieces differently and
// answers how far they reach then.
export function puppet(brush, actor, role, time, options = {}) {
  const { dying = false, contact = null, size, part = plain, act } = options
  const matrix = brush.getTransform()
  const scale = size || hypot(matrix.a, matrix.b)
  const set = dress(role, scale)
  const { at, look, compress } = pose(actor, role, time, dying, contact, part)
  const reach = act?.(at) || (part === plain ? reaches.still : reaches.playing)
  const [behind, front] = layers(at, look, role, contact?.grip, part.gaze)
  const [wide, tall] = [actor.face * (1 + compress * 0.2), 1 - compress * 0.3]
  const view = {
    across: [matrix.a * wide, matrix.b * wide],
    down: [matrix.c * tall, matrix.d * tall],
    origin: [matrix.e, matrix.f],
    eye: (pen) => wander(pen, role, part.gaze),
  }
  brush.save()
  if (scale < fineFrom) show(brush, set, [...behind, ...front], view)
  else {
    // A large figure is put together on a canvas of its own, where its hides can darken each other without
    // darkening the scene. It covers whole pixels of the scene, so nothing is resampled twice.
    const edge = (pick, axis) => {
      const far = (way) => pick(...reach[way].map((place) => place * view[way][axis]))
      return view.origin[axis] + far('across') + far('down')
    }
    const [left, top] = [floor(edge(min, 0)), floor(edge(min, 1))]
    const stage = (stages[role] ||= document.createElement('canvas'))
    stage.width = ceil(edge(max, 0)) - left
    stage.height = ceil(edge(max, 1)) - top
    const pen = stage.getContext('2d')
    const inside = { ...view, origin: [matrix.e - left, matrix.f - top] }
    show(pen, set, front, inside, (part) => (tied.has(part) ? 'multiply' : 'source-over'))
    show(pen, set, behind.reverse(), inside, () => 'destination-over')
    brush.setTransform(1, 0, 0, 1, left, top)
    brush.drawImage(stage, 0, 0)
  }
  brush.restore()
}
