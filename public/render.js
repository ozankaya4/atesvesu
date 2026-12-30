import { dragon } from './dragon.js'
import {
  barriers,
  platformDepth,
  ballRadius,
  basketTop,
  deckAt,
  deckRuns,
  poolsAt,
  swingPin,
  boardHalf,
  gateEdges,
  gateLeft,
} from './machines.js'
import {
  liftTop,
  speed,
  gateSpan,
  leverStrike,
  leverDuration,
  actorHeight,
  plateEdge,
  plateFace,
  plateHeight,
  plateRise,
  plateDwell,
  plateTravel,
} from './physics.js'

const image = (path) => {
  const sprite = new Image()
  sprite.src = '/art/' + path
  return sprite
}
const hall = image('hall.webp')
const tone = ['#ff6030', '#20daff', '#91f147']
const glow = ['#ffd14b', '#adffff', '#efff56']
export const metal = ['#ffcf45', '#df80ff', '#5ef6c5', '#ff7493', '#6f9dff', '#f4f8ff', '#ff8421', '#19b9dc']
const context = document.querySelector('#game').getContext('2d')
let brush = context
const backdrop = document.createElement('canvas')
backdrop.width = 1200
backdrop.height = 680
let cached
export const backgroundReady = new Promise((resolve) => {
  hall.onload = () => {
    cached = null
    resolve()
  }
})
function box(left, top, width, height, fill, radius = 0, stroke = null, line = 2) {
  brush.beginPath()
  brush.roundRect(left, top, width, height, radius)
  brush.fillStyle = fill
  brush.fill()
  if (stroke) {
    brush.strokeStyle = stroke
    brush.lineWidth = line
    brush.stroke()
  }
}
function poly(points, fill, stroke, weight = 2) {
  brush.beginPath()
  for (const [left, top] of points) brush.lineTo(left, top)
  brush.closePath()
  brush.fillStyle = fill
  brush.fill()
  if (stroke) {
    brush.strokeStyle = stroke
    brush.lineWidth = weight
    brush.stroke()
  }
}
function fade(top, height, ...colors) {
  const gradient = brush.createLinearGradient(0, top, 0, top + height)
  colors.forEach((color, index) => gradient.addColorStop(index / (colors.length - 1), color))
  return gradient
}
// Paints a picture of the given size away from the scene. Its corner stands for the point (left, top).
function picture(canvas, left, top, width, height, paint) {
  const scene = brush
  canvas.width = width
  canvas.height = height
  brush = canvas.getContext('2d')
  brush.translate(-left, -top)
  paint()
  brush = scene
  return canvas
}
const blank = () => document.createElement('canvas')
let halos = new Map()
// The same few lights shine in every frame, so each is painted once and then copied.
function light(left, top, size, color) {
  const name = color + size
  let halo = halos.get(name)
  if (!halo) {
    const reach = Math.ceil(size)
    halo = picture(blank(), -reach, -reach, 2 * reach, 2 * reach, () => {
      const gradient = brush.createRadialGradient(0, 0, 0, 0, 0, size)
      gradient.addColorStop(0, color)
      gradient.addColorStop(1, 'transparent')
      brush.fillStyle = gradient
      brush.fillRect(-size, -size, 2 * size, 2 * size)
    })
    halos.set(name, halo)
  }
  brush.drawImage(halo, left - halo.width / 2, top - halo.height / 2)
}
// Most parts of a level stand still most of the time. One that has kept its pose for a few frames is painted
// into a picture of its own, which stands in for its many shapes until it moves again. The pose holds
// every number the look of the part depends on, apart from the level itself. The bounds may be generous.
let stills = {}
const settling = 6
// Only a few pictures are made in one frame, or the first moments of a level would stumble.
let allowance = 0
function still(kind, index, pose, left, top, right, bottom, paint) {
  const kinds = (stills[kind] ||= [])
  const kept = (kinds[index] ||= { pose, frames: 0, canvas: null, ready: false })
  // Compared with the pose in the picture and not with the last frame, so that slow drifting adds up.
  if (!pose.every((value, place) => Math.abs(value - kept.pose[place]) < 1e-4)) {
    kept.pose = pose
    kept.frames = 0
    kept.ready = false
  }
  if (!kept.ready) {
    const empty = right - left < 1 || bottom - top < 1
    if (++kept.frames < settling || !allowance || empty) return paint()
    allowance--
    kept.left = Math.floor(left)
    kept.top = Math.floor(top)
    const width = Math.ceil(right) - kept.left
    const height = Math.ceil(bottom) - kept.top
    kept.canvas = picture(kept.canvas || blank(), kept.left, kept.top, width, height, paint)
    kept.ready = true
  }
  brush.drawImage(kept.canvas, kept.left, kept.top)
}
// Everything kept belongs to one level. Older Safari holds on to the memory of canvases that are merely dropped.
function forget() {
  for (const kept of [...Object.values(stills).flat(), ...halos.values()]) {
    const canvas = kept?.canvas || kept
    if (canvas?.getContext) canvas.width = canvas.height = 0
  }
  stills = {}
  halos = new Map()
  jets = []
}
// A phone may empty the pictures of a page that is out of sight. Paint them again when it comes back.
// The picture of the hall has to be read again first, or Safari paints nothing in its place.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) return
  await hall.decode().catch(() => {})
  cached = null
  gemStrips.fill(null)
})
// Plain blocks with staggered joints, for the body of thick walls and ramps.
function courses(left, top, width, height) {
  const rows = Math.max(1, Math.round(height / 26))
  const tall = height / rows
  box(left, top, width, height, '#102420', 0)
  for (let row = 0; row < rows; row++) {
    const upper = top + row * tall
    const span = 54
    for (let edge = -((row % 2) * span) / 2; edge < width; edge += span) {
      const start = left + Math.max(0, edge)
      const wide = Math.min(left + width, left + edge + span) - start
      if (wide < 3) continue
      box(
        start + 1,
        upper + 1,
        wide - 2,
        tall - 2,
        fade(upper, tall, '#7f7d58', '#566049', '#33453c'),
        3,
        '#152d26',
        1.5,
      )
      if (wide > 12) box(start + 5, upper + 4, wide - 10, 2, '#b0a36a66', 1)
    }
  }
}
// Rows and blocks follow one grid over the whole scene, so neighbouring pieces share their joints.
function masonry(left, top, width, base) {
  const tall = 22
  const span = 54
  box(left, top, width, base - top, '#102420')
  for (let row = Math.ceil(base / tall); row * tall > top; row--) {
    const lower = row * tall
    const shift = row % 2 ? span / 2 : 0
    const first = Math.floor((left - shift) / span) * span + shift
    for (let start = first; start < left + width; start += span) {
      const upper = lower - tall
      const fill = fade(upper, tall, '#7f7d58', '#566049', '#33453c')
      box(start + 1, upper + 1, span - 2, tall - 2, fill, 3, '#152d26', 1.5)
      box(start + 5, upper + 4, span - 10, 2, '#b0a36a66', 1)
    }
  }
}
const heightOn = ({ left, top, width, end }, position) => top + ((end - top) * (position - left)) / width
function stoneAt(level, position, height, except) {
  const spans = (piece) => piece !== except && position > piece.left && position < piece.left + piece.width
  return (
    level.floors.some((floor) => spans(floor) && height > floor.top && height < floor.top + floor.depth) ||
    (level.ramps || []).some((ramp) => {
      if (!spans(ramp)) return false
      const face = heightOn(ramp, position)
      if (ramp.ceiling) return height > Math.min(ramp.top, ramp.end) && height < face
      return height > face && height < Math.max(ramp.top, ramp.end)
    })
  )
}
// Dark rims where plain stone meets the open air at its sides and underneath. The spots looked at lie a
// little off the whole pixels, where two pieces may meet and neither would count as stone.
const besideJoint = 0.1
function rims(level, piece, upper, lower) {
  const left = piece.left
  const right = left + piece.width
  for (let height = upper; height < lower; height += 2) {
    const tall = Math.min(2, lower - height)
    if (!stoneAt(level, left - 2 - besideJoint, height + 1 + besideJoint, piece))
      box(left, height, 3, tall, '#0a1c18')
    if (!stoneAt(level, right + 2 + besideJoint, height + 1 + besideJoint, piece))
      box(right - 3, height, 3, tall, '#0a1c18')
  }
  for (let position = left; position < right; position += 2)
    if (!stoneAt(level, position + 1 + besideJoint, lower + 2 + besideJoint, piece))
      box(position, lower - 3, Math.min(2, right - position), 3, '#0a1c18')
}
function rampStone(level, ramp) {
  const { left, top, width, end, ceiling } = ramp
  const upper = Math.min(top, end)
  const lower = Math.max(top, end)
  const base = ceiling ? upper : lower
  brush.save()
  brush.beginPath()
  brush.moveTo(left, top)
  brush.lineTo(left + width, end)
  brush.lineTo(left + width, base)
  brush.lineTo(left, base)
  brush.closePath()
  brush.clip()
  if (lower > upper) masonry(left, upper, width, lower)
  rims(level, ramp, upper, lower)
  brush.restore()
}
// Ramps that carry on in a straight line get one unbroken face.
function rampFaces(level) {
  const faces = []
  for (const ramp of [...(level.ramps || [])].sort((first, second) => first.left - second.left)) {
    const grade = (ramp.end - ramp.top) / ramp.width
    const before = faces.find(
      (face) =>
        face.ceiling === !!ramp.ceiling &&
        Math.abs(face.right - ramp.left) < 0.01 &&
        Math.abs(face.end - ramp.top) < 0.01 &&
        Math.abs(face.grade - grade) < 0.03,
    )
    if (before) Object.assign(before, { right: ramp.left + ramp.width, end: ramp.end })
    else faces.push({ ...ramp, ceiling: !!ramp.ceiling, right: ramp.left + ramp.width, grade })
  }
  return faces
}
// The face is sheared, not turned, so it ends flush with the ledges and walls beside it.
// A short slope is the cut end of a ledge: one stone without treads, which would hide all of it.
function bevel(left, top, width, end) {
  const right = left + width
  const upper = Math.min(top, end)
  const lower = Math.max(top, end)
  const corner = top < end ? left : right
  const middle = (left + right + corner) / 3
  const center = (upper + 2 * lower) / 3
  const shrink = (amount) =>
    [
      [left, top],
      [right, end],
      [corner, lower],
    ].map(([across, down]) => [across + (middle - across) * amount, down + (center - down) * amount])
  poly(shrink(0), '#102420', '#061716', 3)
  poly(shrink(0.16), fade(upper, lower - upper, '#b6a76a', '#6c7053', '#354640'), '#152d26', 1.5)
  brush.beginPath()
  brush.moveTo(left, top)
  brush.lineTo(right, end)
  brush.lineWidth = 3
  brush.lineCap = 'round'
  brush.strokeStyle = '#6e9c32'
  brush.stroke()
  brush.lineCap = 'butt'
}
function rampFace({ left, top, right, end, ceiling, grade }) {
  const length = right - left
  if (!ceiling && grade && length < 40) return bevel(left, top, length, end)
  brush.save()
  if (!ceiling) {
    brush.beginPath()
    brush.rect(left - 2, 0, length + 4, Math.max(top, end))
    brush.clip()
  }
  brush.transform(1, grade, 0, 1, left, top)
  if (ceiling) box(0, -4, length, 5, '#1c332b', 2, '#0a1c18', 1.5)
  else {
    // Worn treads and moss mark the walkable face, matching the ledges.
    const thick = 8 * Math.hypot(1, grade)
    box(0, -1, length, thick, fade(-1, thick, '#c4b475', '#7a7852'), 1, '#152d26', 1.5)
    for (let step = 13; step < length - 5; step += 13) box(step, 2, 2, thick - 4, '#39483c', 1)
    box(1, -3, length - 2, 5, '#6e9c32', 2)
    box(2, -3, length - 4, 2, '#d2e069', 1)
  }
  brush.restore()
}
// Rails and coloured stops show where a linked platform will travel.
function platformRails({ left, top, width, travel, channel }) {
  const upper = Math.min(top, top + travel)
  const height = Math.abs(travel) + platformDepth
  for (const side of [left + 14, left + width - 20]) {
    box(side, upper, 6, height, '#23312c', 2, '#0c1a18', 2)
    box(side + 1.5, upper + 2, 2, height - 4, '#a3834a', 1)
    for (let notch = 9; notch < height - 4; notch += 12) box(side - 1, upper + notch, 8, 2, '#54482d')
  }
  const goal = top + travel
  for (const side of [left + 17, left + width - 17])
    box(side - 7, goal + platformDepth - 5, 14, 5, metal[channel], 2, '#14201c', 1.5)
}
// A sliding platform runs in a groove, also across the stone it passes through.
function platformGroove({ left, top, width, travel, channel }) {
  const start = Math.min(left, left + travel)
  const span = Math.abs(travel) + width
  const middle = top + platformDepth / 2
  box(start, middle - 6, span, 12, '#0c1a18', 3, '#23312c', 2)
  box(start + 3, middle - 1, span - 6, 2, '#a3834a', 1)
  for (let notch = 12; notch < span - 8; notch += 12) box(start + notch, middle - 4, 2, 8, '#54482d')
  const goal = travel > 0 ? left + width + travel - 5 : left + travel
  box(goal, middle - 9, 5, 18, metal[channel], 2, '#14201c', 1.5)
}
// The stone on both sides of a basin wears the colour of its switch, so the opening shows it as well.
function basinPosts({ left, top, width, channel }) {
  for (const side of [left - 7, left + width + 1])
    box(side, top + 4, 6, platformDepth - 6, metal[channel], 2, '#14201c', 1.5)
}
function brick(left, top, width, base, buried = () => false, hanging = () => true) {
  if (base > 80) {
    courses(left, top + 38, width, base - 38)
    base = 42
  }
  const span = width / Math.max(1, Math.round(width / 57))
  box(left, top, width, base, '#102420', 4, '#061716', 3)
  for (let offset = 0; offset < width - 1; offset += span) {
    const start = left + offset
    const seed = Math.round(Math.abs(Math.sin(start * 41 + top)) * 17)
    box(
      start + 1,
      top + 3,
      span - 2,
      base - 6,
      fade(top, base, '#b6a76a', '#6c7053', '#354640'),
      4,
      '#152d26',
    )
    box(start + 4, top + 6, span - 9, 3, '#d2be79aa', 1)
    poly(
      [
        [start + 4, top + base - 7],
        [start + span * 0.4, top + base - 11],
        [start + span * 0.6, top + base - 9],
        [start + span - 5, top + base - 15],
        [start + span - 4, top + base - 6],
      ],
      '#243c375c',
    )
    // The carved stud needs a ledge thick enough to hold it.
    if (seed % 4 === 0 && base > 18) {
      const mid = start + span / 2
      poly(
        [
          [mid - 8, top + 16],
          [mid, top + 9],
          [mid + 8, top + 16],
          [mid, top + 22],
        ],
        '#485640',
        '#374937',
      )
      box(mid - 2, top + 14, 4, 4, '#867f50', 1)
    }
    const vine = start + span * 0.7
    if (seed % 3 === 1 && hanging(vine)) {
      box(vine, top + base - 3, 2, seed + 11, '#43662c')
      for (let count = 0; count < 3; count++) {
        const hang = top + base + count * 6
        poly(
          [
            [vine, hang],
            [vine + (count % 2 ? 8 : -8), hang - 2],
            [vine + 1, hang + 7],
          ],
          '#659632',
          '#264425',
          1,
        )
      }
    }
    if (buried(start + span / 2)) continue
    const length = span * 0.28 + seed
    box(start + 1, top - 2, length, 6, '#6e9c32', 3)
    box(start + 2, top - 2, length - 3, 2, '#c3d954', 1)
    if (seed % 2)
      poly(
        [
          [start + 8, top],
          [start + 4, top - 10],
          [start + 13, top - 4],
          [start + 17, top - 13],
          [start + 17, top],
        ],
        '#79ae34',
      )
  }
  for (let start = 1; start < width - 1; start += 2)
    if (!buried(left + start + 1)) box(left + start, top - 1, 2, 2, '#dae68fbb')
}
// Anchor the ice to nearby ledges behind the playable surfaces. Keep the span open.
function iceBrackets({ left, top, end, width }) {
  const reach = Math.min(55, width * 0.24)
  const grade = (end - top) / width
  for (const side of [1, -1]) {
    const edge = side === 1 ? left : left + width
    const height = side === 1 ? top : end
    const inner = edge + reach * side
    const joint = height + reach * grade * side
    const foot = Math.max(height, joint) + reach + 18
    poly(
      [
        [edge, height],
        [inner, joint],
        [edge, foot],
      ],
      fade(height, foot - height, '#245f70', '#164553', '#0e343b'),
      '#0a2025',
      3,
    )
    poly(
      [
        [edge, foot - 7],
        [inner - 6 * side, joint],
        [inner + 5 * side, joint],
        [edge, foot + 7],
      ],
      '#477d80',
      '#0c292a',
      2,
    )
    box(edge - 6, height + 4, 12, foot - height + 5, '#336064', 3, '#0d292b', 2)
    box(edge - 8, foot - 10, 16, 13, fade(foot - 10, 13, '#efcd7e', '#bd8842', '#816137'), 3, '#172829', 2)
  }
}
// Under a low ceiling the gate slides up into a slot in the stone.
function gateRoom(level, gate) {
  const rooms = level.floors
    .filter(
      (floor) => gate.left > floor.left && gate.left < floor.left + floor.width && floor.top < gate.top - 40,
    )
    .map((floor) => gate.top - floor.top - floor.depth)
    .filter((room) => room > 40)
  return Math.min(gateSpan(gate), ...rooms)
}
// The free spaces, from top to bottom, in which a sunken gate shows below the floor of its doorway.
function openingsBelow(level, gate) {
  const stones = level.floors
    .filter((floor) => gate.left > floor.left && gate.left < floor.left + floor.width)
    .sort((one, other) => one.top - other.top)
  const [, foot] = gateEdges(gate, 1)
  const openings = []
  let from = gate.top
  for (const { top, depth } of [...stones, { top: foot, depth: 0 }]) {
    if (top > from) openings.push([from, Math.min(top, foot)])
    from = Math.max(from, top + depth)
  }
  return openings.filter(([upper, lower]) => lower > upper)
}
// The free spaces, from top to bottom, in which a rising gate shows above its doorway.
function openingsAbove(level, gate, room, crest) {
  const stones = level.floors
    .filter((floor) => gate.left > floor.left && gate.left < floor.left + floor.width)
    .sort((one, other) => one.top - other.top)
  const openings = []
  let from = crest
  for (const { top, depth } of stones) {
    if (top > from) openings.push([from, Math.min(top, gate.top - room)])
    from = Math.max(from, top + depth)
  }
  if (from < gate.top - room) openings.push([from, gate.top - room])
  return openings.filter(([upper, lower]) => lower > upper)
}
// The face of the slope a gate stands on, which may consist of several ramps in a row.
// The foot of the gate reaches into the stone there. Undefined on level ground.
function slopeUnder(level, gate) {
  const ramps = (level.ramps || []).filter((ramp) => !ramp.ceiling)
  const over = (position) =>
    ramps.find(({ left, width }) => position >= left && position <= left + width && lies(left, width))
  const lies = (left, width) => left < gate.left + 20 && left + width > gate.left - 20
  const face = (position) => {
    const { left, top, width, end } = over(position) || over(gate.left)
    return top + ((end - top) * (Math.max(left, Math.min(left + width, position)) - left)) / width
  }
  if (!over(gate.left)) return
  const height = face(gate.left)
  if (height < gate.top && height > gate.top - gateSpan(gate)) return face
}
// Whether a gate that sinks goes into a slot in the floor, and not into an open pit beside its edge.
const slotted = (level, { left, top }) =>
  [left - 20, left + 20].every((spot) =>
    level.floors.some(
      (floor) => Math.abs(floor.top - top) < 1 && spot >= floor.left && spot <= floor.left + floor.width,
    ),
  )
// A gate without stone above it keeps its frame inside its own opening.
function gateFrame(level, gate) {
  // A gate that sinks comes out of a slot in the floor.
  if (gate.sinks) return { upper: gate.top, half: 23 }
  const upper = gate.top - gateRoom(level, gate)
  const held = level.floors.some(
    ({ left, top, width, depth }) =>
      gate.left > left && gate.left < left + width && upper - 8 > top && upper - 8 < top + depth,
  )
  return held || !gate.length ? { upper: upper - 13, half: 23 } : { upper, half: 16, loose: true }
}
// A sliding block runs on a rail in the floor. The coloured stops show where it stands before and after.
function gateRail({ left, top, slides, channel }) {
  const start = Math.min(left, left + slides) - 16
  const span = Math.abs(slides) + 32
  box(start, top - 1, span, 6, '#0c1a18', 2, '#23312c', 1.5)
  box(start + 3, top + 1, span - 6, 2, '#a3834a', 1)
  for (const stop of [start, start + span - 4]) box(stop, top - 3, 4, 8, metal[channel], 1, '#14201c', 1)
}
function gateLintel(gate, { upper, half }) {
  box(gate.left - half, upper, 2 * half, 16, '#665f3b', 4, '#221e19')
  box(gate.left - half + 3, upper + 2, 2 * half - 6, 4, metal[gate.channel], 2)
}
// Draws a fan as if it blew upwards from the origin. One in a wall is turned to its side.
function atFan({ left, top, width, facing }, paint) {
  brush.save()
  brush.translate(left, facing < 0 ? top + width : top)
  if (facing) brush.rotate((facing * Math.PI) / 2)
  paint({ left: 0, top: 0, width })
  brush.restore()
}
// The deep casing of a fan in a wall, with a bar behind the grille that holds the motor.
function casing({ width }, channel) {
  const color = metal[channel] || '#94794a'
  box(0, 2, width, 38, fade(2, 38, '#0b1a1c', '#13282a', '#1d2c2c'), 3, '#0c1a1a', 3)
  for (let wire = 9; wire < width - 4; wire += 9) box(wire, 4, 1.5, 24, '#55736f90', 0)
  for (let wire = 9; wire < 28; wire += 8) box(3, wire, width - 6, 1.5, '#55736f90', 0)
  poly(
    [
      [2, 24],
      [10, 31],
      [width - 10, 31],
      [width - 2, 24],
      [width - 2, 33],
      [width - 8, 39],
      [8, 39],
      [2, 33],
    ],
    color,
    '#1a1712',
    2,
  )
}
function fanHousing({ left, top, width }, hub, color) {
  const middle = left + width / 2
  box(
    left,
    top - 5,
    width,
    17,
    fade(top - 5, 17, '#6d8583', '#3b5150', '#1d2c2c'),
    [5, 5, 3, 3],
    '#0c1a1a',
    3,
  )
  box(left + 3, top - 5, width - 6, 3, '#d2e6da', 1)
  box(left + 8, top, width - 16, 8, '#0b1a1c', 3, '#94794a', 1.5)
  box(
    middle - 11,
    top - 7 + hub,
    22,
    22,
    fade(top - 7 + hub, 22, '#ffe0a0', '#b6813b', '#6b4522'),
    11,
    '#1a1712',
    3,
  )
  // The hub shows the colour of its switch, or one of its own.
  if (color) box(middle - 7, top - 3 + hub, 14, 14, color, 7, '#1a1712', 1.5)
}
function base(level) {
  forget()
  brush = backdrop.getContext('2d')
  brush.fillStyle = '#082b2a'
  brush.fillRect(0, 0, 1200, 680)
  if (hall.naturalWidth) brush.drawImage(hall, 0, 0, 1200, 680)
  box(0, 0, 1200, 680, '#001f25a8')
  for (const slope of level.slopes || []) iceBrackets(slope)
  for (const shaft of level.platforms || []) if (!shaft.sideways) platformRails(shaft)
  // Thick walls go first so the ledges that run into them keep their edges.
  for (const floor of [...level.floors].sort((first, second) => second.depth - first.depth)) {
    const { left, top, width, depth } = floor
    const buried = (position) => stoneAt(level, position, top - 1, floor)
    let covered = true
    for (let step = 4; step < width - 3; step += 4) covered &&= buried(left + step)
    if (covered) {
      // Filling under other stone has no ledge of its own.
      brush.save()
      brush.beginPath()
      brush.rect(left, top, width, depth)
      brush.clip()
      masonry(left, top, width, top + depth)
      rims(level, floor, top, top + depth)
      brush.restore()
    } else
      brick(left, top, width, depth, buried, (position) => !stoneAt(level, position, top + depth + 9, floor))
  }
  // The rail of a hatch runs behind the slopes at the edges of its opening.
  for (const shaft of level.platforms || [])
    if (shaft.sideways) shaft.pool === undefined ? platformGroove(shaft) : basinPosts(shaft)
  for (const ramp of level.ramps || []) rampStone(level, ramp)
  for (const face of rampFaces(level)) rampFace(face)
  for (const fan of level.fans || [])
    atFan(fan, (shape) => {
      if (fan.facing) casing(shape, fan.channel)
      fanHousing(shape, fan.facing ? 31 : 0, metal[fan.channel ?? fan.tint])
      if (fan.channel !== undefined) box(8, -5, shape.width - 16, 3, metal[fan.channel], 1)
    })
  for (const lift of level.lifts) {
    for (const offset of [15, lift.width - 15]) {
      const position = lift.left + offset
      box(position, lift.top - 151, 5, 170, '#a37d38', 2, '#172222')
      for (let step = 0; step < 14; step++) box(position - 1, lift.top - step * 11, 7, 4, '#4f482c')
    }
  }
  for (const pad of level.pads) {
    if (!pad.lever) continue
    brush.save()
    brush.translate(pad.left, pad.top - 7)
    brush.beginPath()
    brush.arc(0, 0, 32, -Math.PI / 2 - 0.89, -Math.PI / 2 + 0.89)
    brush.lineWidth = 3
    brush.strokeStyle = '#081a19bc'
    brush.stroke()
    for (const side of [-1, 1]) {
      box(side * 24 - 5, -24, 10, 10, '#43311e', 5, '#ba9761')
    }
    brush.restore()
  }
  for (const gate of level.gates) {
    if (gate.slides) gateRail(gate)
    if (gate.turns || gate.slides) continue
    if (gate.sinks && (slopeUnder(level, gate) || !slotted(level, gate))) continue
    const frame = gateFrame(level, gate)
    if (!frame.loose) gateLintel(gate, frame)
  }
  brush = context
}
const ease = (value) => value * value * (3 - 2 * value)
function door(spot, role, amount, time) {
  const { left, top } = spot
  if (amount) return openDoor(spot, role, amount, time)
  still('door', role, [0], left - 40, top - 90, left + 40, top + 6, () => openDoor(spot, role, 0, time))
}
function openDoor({ left, top }, role, amount, time) {
  const color = tone[role]
  const open = ease(amount)
  brush.save()
  brush.translate(left, top)
  if (open) {
    brush.globalAlpha = open
    light(0, -39, 92, color + 'ce')
    brush.globalAlpha = 1
  }
  box(-35, -83, 70, 84, fade(-83, 84, '#d5b469', '#79633f', '#4b3728'), [33, 33, 2, 2], '#101c19', 4)
  box(-31, -79, 62, 79, '#42362e', [31, 31, 1, 1], '#cfaf63')
  box(-25, -73, 50, 73, fade(-73, 73, color, glow[role], '#fffbd8'), [25, 25, 0, 0], color, 3)
  brush.save()
  brush.clip()
  if (open) {
    for (let i = 0; i < 9; i++) {
      const y = (time * 38 + i * 17) % 69
      box(((i * 13) % 44) - 22, -y, 2, 4, '#fffe', 1)
    }
  }
  for (const side of [-1, 1]) {
    brush.save()
    brush.scale(side, 1)
    brush.translate(26 * open, 0)
    box(0, -74, 27, 75, fade(-74, 75, '#214341', '#102320'), 0, '#051418', 2)
    for (const x of [3, 15]) box(x, -67, 9, 65, '#25423b', 2, '#122621')
    for (const y of [-40, -12]) {
      box(0, y, 27, 6, '#947342', 1, '#3c3020')
      box(1, y, 24, 1.5, '#d8b873')
      box(18, y + 1, 4, 4, '#614728', 2)
    }
    box(3, -28, 7, 7, '#ffd161', 4, '#55391b')
    brush.restore()
  }
  brush.restore()
  box(-29, -3, 58, 4, open > 0.5 ? glow[role] : '#b9985c', 1, '#50381c', 1)
  brush.translate(0, -58)
  box(-14, -14, 28, 28, '#142727', 14, '#d2b373')
  brush.fillStyle = open > 0.55 ? '#fff' : color
  brush.fill(
    new Path2D(
      role
        ? 'M0 -11 C-2 -5 -10 1 -8 6 Q0 16 8 6 C10 1 3 -4 0 -11'
        : 'M-2 -12 Q6 -6 5 0 L9 -3 Q12 11 0 11 Q-12 10 -8 -4 L-5 1 Q0 -5 -2 -12',
    ),
  )
  brush.restore()
}
// A gem at sixteen heights within one pixel, side by side. It bobs so slowly that no step between them shows.
const heights = 16
const gemHalf = 30
const gemStrips = []
function gemStrip(role) {
  const span = 2 * gemHalf
  return picture(blank(), -gemHalf, -gemHalf, span * heights, span, () => {
    for (let step = 0; step < heights; step++) {
      brush.save()
      brush.translate(step * span, (step + 0.5) / heights)
      cutGem(role)
      brush.restore()
    }
  })
}
function gem({ left, top, role }, time) {
  const strip = (gemStrips[role] ||= gemStrip(role))
  const steps = Math.floor((top + Math.sin(time * 3 + left) * 2.6) * heights)
  const row = Math.floor(steps / heights)
  const span = 2 * gemHalf
  brush.drawImage(
    strip,
    (steps - row * heights) * span,
    0,
    span,
    span,
    left - gemHalf,
    row - gemHalf,
    span,
    span,
  )
}
function cutGem(role) {
  const color = role === 2 ? '#f2ffff' : tone[role]
  const rim = role === 2 ? '#e6dbff' : glow[role]
  light(0, 0, 29, color + '94')
  poly(
    [
      [-14, -4],
      [-7, -11],
      [7, -11],
      [14, -4],
      [0, 12],
    ],
    color,
    '#191e2a',
    3,
  )
  poly(
    [
      [-14, -4],
      [-7, -11],
      [7, -11],
      [14, -4],
    ],
    rim,
  )
  poly(
    [
      [-6, -4],
      [0, 12],
      [-14, -4],
    ],
    '#fff8',
  )
  poly(
    [
      [6, -4],
      [14, -4],
      [0, 12],
    ],
    '#20204a80',
  )
  poly(
    [
      [-6, -4],
      [0, -11],
      [6, -4],
    ],
    '#fff',
  )
}
// A pool at the foot of the level that the board of a swing dips into while it turns has no bottom in sight.
const isDeep = (level, spot) =>
  spot.top > 640 &&
  !!level.swings?.some(
    ({ center, top, drop, width }) =>
      top + drop + width / 2 > spot.top && center > spot.left && center < spot.left + spot.width,
  )
// Where the board of a swing turns through a shallow pool, its lower end goes behind the stone around it.
function behindBasin(level, { center, top, drop, width }) {
  const basin = level.pools.find(
    (spot) =>
      spot.left < center &&
      center < spot.left + spot.width &&
      spot.top > top + drop &&
      !isDeep(level, spot) &&
      top + drop + 2 * boardHalf + width / 2 > spot.top + 17,
  )
  if (!basin) return
  const { left, width: across, top: surface } = basin
  brush.beginPath()
  brush.rect(0, 0, 1200, surface)
  brush.rect(left, surface, across, 17)
  brush.clip()
}
function pool(spot, time, deep) {
  poolBody(spot, deep)
  ripples(spot, time)
}
function poolBody({ left, top, width, role }, deep) {
  const color = tone[role]
  const dark = ['#ba2505', '#0063c0', '#358415'][role]
  if (deep) box(left, top - 3, width, 683 - top, fade(top, 680 - top, color, dark), 1, '#17251d', 3)
  else box(left, top - 3, width, 20, fade(top, 18, color, dark), [1, 1, 9, 9], '#17251d', 3)
  box(left, top - 18, width, 18, fade(top - 18, 18, color + '00', color + '55'))
}
// Whatever has sunk into a deep pool shows through it only faintly.
function veil({ left, top, width, role }) {
  const dark = ['#ba2505', '#0063c0', '#358415'][role]
  box(left + 1.5, top - 1, width - 3, 681 - top, fade(top, 20, tone[role] + 'b8', dark + 'f0'))
}
function ripples({ left, top, width, role }, time) {
  brush.beginPath()
  for (let offset = 0; offset <= width; offset += 2)
    brush.lineTo(left + offset, top - 3 + 2 * Math.sin(offset / 8 + time * 4))
  brush.strokeStyle = glow[role]
  brush.lineWidth = 4
  brush.stroke()
  // The glints never touch each other, so all of one kind are filled together.
  const glint = (paint, fill) => {
    brush.beginPath()
    for (let count = 1; count < width / 10; count++) {
      const column = left + count * 10
      paint(column, Math.sin(column * 15 + time * 2))
    }
    brush.fillStyle = fill
    brush.fill()
  }
  glint((column, wave) => brush.roundRect(column - 4, top + 5 + wave * 3, 7, 2, 1), glow[role] + 'ab')
  glint((column, wave) => {
    if (wave > 0.6) brush.roundRect(column, top - 8 - 16 * (wave - 0.6), 3, 4, 2)
  }, glow[role])
}
// The far bank is painted before the dragons. The translucent near bank
// crosses their shins, with a wake that travels out from the contact point.
function surface(pool, actor, time) {
  const { left, top, width, role } = pool
  const color = tone[role]
  const motion = Math.min(1, Math.abs(actor.horizontal) / speed)
  brush.save()
  brush.beginPath()
  brush.roundRect(left, top - 16, width, 33, [0, 0, 9, 9])
  brush.clip()
  const wave = new Path2D()
  for (let x = 0; x <= width; x += 2) {
    const dx = left + x - actor.left
    const distance = Math.abs(dx)
    const wake = (2 + motion * 2) * Math.sin(distance * 0.27 - time * 14) * Math.exp(-distance / 26)
    const y = top - 3 + 2 * Math.sin(x / 8 + time * 4) + wake
    if (!x) wave.moveTo(left, y)
    else wave.lineTo(left + x, y)
  }
  const water = new Path2D(wave)
  water.lineTo(left + width, top + 18)
  water.lineTo(left, top + 18)
  water.closePath()
  brush.fillStyle = fade(
    top - 5,
    22,
    color + '70',
    role ? '#008ce0ab' : '#f23912c4',
    role ? '#0063c0f2' : '#ba2505f2',
  )
  brush.fill(water)
  brush.strokeStyle = glow[role]
  brush.lineWidth = 3
  brush.stroke(wave)
  brush.strokeStyle = '#fffadab0'
  brush.lineWidth = 1.3
  for (let i = 0; i < 2; i++) {
    const progress = (time * 2.3 + i * 0.5) % 1
    brush.globalAlpha = 1 - progress
    brush.beginPath()
    brush.ellipse(
      actor.left - actor.horizontal * progress * 4,
      top,
      9 + progress * 25,
      2 + progress * 4,
      0,
      0,
      Math.PI,
    )
    brush.stroke()
  }
  brush.restore()
}

function splash({ left, top, role, born, out }, time) {
  const t = (time - born) / 0.43
  if (t >= 1 || t < 0) return
  brush.save()
  brush.translate(left, top - 2)
  brush.globalAlpha = 1 - t * t
  const amount = out ? 0.7 : 1
  for (const sign of [-1, 1]) {
    const h = Math.sin(Math.PI * Math.min(1, t * 1.7)) * 17 * amount
    const dx = sign * (3 + t * 27)
    if (h > 0) {
      brush.beginPath()
      brush.moveTo(0, 0)
      brush.quadraticCurveTo(dx, -3, dx * 1.4, -h)
      brush.quadraticCurveTo(dx + 3 * sign, 2, dx * 1.8, 2)
      brush.fillStyle = tone[role]
      brush.fill()
      brush.lineWidth = 1.6
      brush.strokeStyle = glow[role]
      brush.stroke()
    }
    for (let i = 0; i < 5; i++) {
      const x = sign * (5 + t * (14 + i * 8))
      const y = t * (t * 110 - amount * (78 + ((i * 17 + (sign + 1) * 7) % 47)))
      if (y > 5) continue
      const size = (2.2 + (i % 3)) * (1 - t)
      box(x - size, y - size, 2 * size, 2.8 * size, tone[role], size, glow[role], 1)
    }
  }
  brush.restore()
}

function lever(pad, index, angle, ticks, active) {
  const { left, top } = pad
  const pose = [angle, Math.min(ticks, leverDuration), active ? 1 : 0]
  still('lever', index, pose, left - 70, top - 80, left + 70, top + 6, () =>
    leverParts(pad, angle, ticks, active),
  )
}
function leverParts({ left, top, channel }, angle, ticks, active) {
  const moving = ticks < leverDuration
  const color = metal[channel]
  brush.save()
  brush.translate(left, top - 7)
  brush.save()
  brush.rotate(angle * 0.85)
  // The upper edge is the line the feet walk on.
  box(-4, -36, 8, 36, '#a58758', 2, '#101714', 3)
  for (let rung = -33; rung < -4; rung += 7) box(-4, rung, 8, 3, '#fbe5aa', 1)
  if (moving || active) light(0, -32, 30, color + 'bd')
  box(-6, -41, 12, 12, fade(-41, 12, '#fffbd2', color, '#70502f'), 6, '#0a1818', 3)
  box(-3, -39, 5, 3, '#ffffe7', 2)
  if (ticks >= leverStrike && moving) {
    const t = (ticks - leverStrike) / (leverDuration - leverStrike)
    brush.globalAlpha = 1 - t
    for (const sign of [-1, 1]) {
      const x = sign * (11 + 8 * t)
      box(x - 2, -37 - 11 * t, 4, 6, color, 2)
      box(5 * sign - 1, -47 - 9 * t, 3, 4, '#fff5bd', 1)
    }
  }
  brush.restore()
  box(-21, -4, 42, 11, '#795a33', [6, 6, 1, 1], '#19221e', 3)
  box(-18, -3, 36, 3, color, 2)
  box(-8, -10, 16, 16, active ? color : '#675c4b', 8, '#201b14')
  box(-3, -5, 6, 6, active ? '#fff' : '#271d11', 3)
  brush.restore()
}
// A button in a narrow pit ends at the walls beside it.
function padRoom(level, { left, top }) {
  const walls = level.floors.filter((floor) => floor.top < top - 5 && floor.top + floor.depth > top - 5)
  const before = walls.map((floor) => left - floor.left - floor.width).filter((room) => room >= 0)
  const after = walls.map((floor) => floor.left - left).filter((room) => room >= 0)
  return [Math.min(plateEdge + 2, ...before), Math.min(plateEdge + 2, ...after)]
}
function buttonPad({ left, top, channel }, stroke, load, [before, after]) {
  const color = metal[channel]
  const height = plateRise(0, stroke)
  const y = top - height
  brush.save()
  brush.translate(left, 0)
  brush.beginPath()
  brush.rect(-before, y - 4, before + after, height + 12)
  brush.clip()
  box(-plateEdge, top - 3, plateEdge * 2, 6, '#775a2e', 2, '#121b15')
  for (const sign of [-1, 1]) {
    box(sign * 12 - 3, y, 6, height, '#a8894d', 2, '#231e16')
    box(sign * 31 - 2, top - 2, 4, 3, '#fce493', 1)
  }
  const face = plateFace
  const rim = plateEdge
  poly(
    [
      [-rim, top],
      [-face, y],
      [face, y],
      [rim, top],
    ],
    fade(y, height, '#b5a877', '#493720', '#271d14'),
    '#101d18',
    2,
  )
  poly(
    [
      [-rim, top],
      [-face, y],
      [face, y],
      [rim, top],
      [rim - 8, top],
      [face - 1, Math.min(top, y + 5)],
      [1 - face, Math.min(top, y + 5)],
      [8 - rim, top],
    ],
    color,
  )
  box(-face, y - 1, 2 * face, 3, '#fff5c9', 1)
  if (height > 7) {
    box(-12, y + 6, 24, height - 6, '#1b201b', 2)
    box(-10, y + 7, 20, Math.min(height - 7, 2 + load * 5), color, 1)
  }
  brush.restore()
}

function exertion(actor, time, grip) {
  const force = actor.strain
  if (force < 0.12 || !actor.grounded) return
  brush.save()
  brush.translate(actor.left, actor.top)
  brush.scale(actor.face, 1)
  // Puffs kick back from the planted hind foot and fade as the latch gives.
  for (let i = 0; i < 5; i++) {
    const t = (time * 3.25 + i * 0.2) % 1
    const x = -17 - t * (15 + i * 3)
    const y = -2 - t * t * (4 + i * 2)
    const r = 1.6 + 3 * t
    brush.globalAlpha = force * (1 - t) * 0.92
    box(x - r, y - r, 2 * r, r * 1.7, '#e6cc8c', r)
  }
  if (grip) {
    brush.globalAlpha = force
    for (let i = 0; i < 2; i++) {
      const t = (time * 2.6 + i * 0.5) % 1
      const x = -7 - t * (i ? 16 : 11)
      const y = -38 - t * (i ? 8 : 19)
      brush.globalAlpha = force * (1 - t)
      poly(
        [
          [x - 2, y - 3],
          [x + 2, y],
          [x + 3, y + 5],
          [x - 2, y + 2],
        ],
        '#baf9ff',
        '#234652',
        1,
      )
    }
  }
  brush.restore()
}
function contactPose(level, state, actor, role) {
  if (!actor.grounded) return null
  for (const [index, pad] of level.pads.entries()) {
    if (
      !pad.lever &&
      Math.abs(actor.left - pad.left) < plateEdge + 20 &&
      Math.abs(actor.top - pad.top) <= plateHeight + 0.01
    )
      return { plate: pad, depression: state.switches[index] }
    if (!pad.lever || state.drivers[index] !== role || !actor.shove) continue
    const angle = state.switches[index] * 0.85
    const x = (pad.left - actor.left + 32 * Math.sin(angle)) * actor.face
    if (x >= 9 && x <= 38) return { grip: { x, y: -7 - 32 * Math.cos(angle) } }
  }
  return null
}
function spindle(x, y, r, angle = 0) {
  brush.save()
  brush.translate(x, y)
  brush.rotate(angle)
  const rim = '#201e1a'
  for (let i = 0; i < 12; i++) {
    brush.rotate(Math.PI / 6)
    box(-r * 0.14, -r - 3, r * 0.28, 8, '#c88c35', 2, rim)
  }
  box(-r, -r, r * 2, r * 2, fade(-r, r * 2, '#ffe79c', '#ba712c', '#75411b'), r, rim, 3)
  box(-r * 0.73, -r * 0.73, r * 1.46, r * 1.46, '#294440', r, '#693917')
  for (let i = 0; i < 6; i++) {
    brush.rotate(Math.PI / 3)
    box(-2, -r * 0.73, 4, r * 0.7, '#cb9647', 1)
  }
  box(-7, -7, 14, 14, '#ffe697', 7, rim)
  box(-3, -3, 6, 6, '#ae6c30', 3)
  brush.restore()
}

function chain(x, y, endX, endY, offset = 0) {
  const length = Math.hypot(endX - x, endY - y)
  brush.save()
  brush.translate(x, y)
  brush.rotate(Math.atan2(y - endY, x - endX) + Math.PI / 2)
  box(-2, 0, 4, length, '#11191b')
  for (let step = ((offset % 13) + 13) % 13; step < length; step += 13) {
    box(-4, step - 6, 8, 12, '#475860', 4, '#11191b', 2)
    box(-3, step - 5, 2, 7, '#cad9cf', 1)
    box(-1, step - 2, 3, 6, '#17201e', 1)
    box(-1, step + 2, 2, 7, '#c4b078', 1)
  }
  brush.restore()
}
// A level chain disappears behind the walls between its two wheels.
function chainBehindStone(level, left, right, height, offset) {
  brush.save()
  brush.beginPath()
  brush.rect(left - 8, height - 10, right - left + 16, 20)
  for (const floor of level.floors) {
    const from = Math.max(left, floor.left)
    const to = Math.min(right, floor.left + floor.width)
    const crossed = floor.top < height && floor.top + floor.depth > height
    if (crossed && from < to) brush.rect(from, height - 10, to - from, 20)
  }
  brush.clip('evenodd')
  chain(left, height, right, height, offset)
  brush.restore()
}
function deck(x, y, w) {
  box(x, y, w, 20, fade(y, 20, '#e4a449', '#734326', '#352420'), 4, '#151e18', 3)
  box(x + 1, y, w - 2, 5, '#ffe792', 2)
  for (let i = 12; i < w - 4; i += 28) box(x + i, y + 9, 6, 6, '#b7b18a', 3, '#382c19')
  for (const end of [x + 2, x + w - 18])
    box(end, y + 1, 16, 18, fade(y, 18, '#e6f5dd', '#799494', '#32484a'), 3, '#171e1f')
}

// The board of a swing or a seesaw looks the same from above and from below, because it keeps tilting over.
function board(width, rivets = [-15, 15]) {
  const half = width / 2
  box(-half, -10, width, 20, fade(-10, 20, '#6b3d22', '#9a5f30', '#6b3d22'), 4, '#151e18', 3)
  for (const edge of [-10, 6]) box(1 - half, edge, width - 2, 4, '#ffd768', 2)
  for (const rivet of rivets) box(rivet - 3, -3, 6, 6, '#b7b18a', 3, '#382c19')
  for (const end of [2 - half, half - 18])
    box(end, -9, 16, 18, fade(-9, 18, '#7f9a98', '#dcebd8', '#7f9a98'), 3, '#171e1f')
}

function machinery(level, state) {
  for (const [index, slope] of (level.slopes || []).entries()) {
    const { left, top, width, end } = slope
    const upper = Math.min(top, end) - 6
    const lower = Math.max(top, end) + 56
    still('slope', index, [0], left - 56, upper, left + width + 56, lower, () => iceSlope(slope))
  }
  state.seesaws.forEach(({ angle }, index) => {
    const spot = level.seesaws[index]
    const { center, top, width } = spot
    const half = Math.max(84, width / 2 + 20)
    const rise = Math.abs((width / 2) * Math.tan(angle)) + 40
    still('seesaw', index, [angle], center - half, top - rise, center + half, top + Math.max(218, rise), () =>
      seesaw(level, spot, angle),
    )
  })
  level.swings?.forEach((hanger, index) => {
    const { angle, tilt = 0 } = state.swings[index]
    const { center, top, width } = hanger
    const pin = swingPin(hanger, angle)
    const reach = width / 2 + 16
    still(
      'swing',
      index,
      [angle, tilt],
      Math.min(center - 22, pin.left - reach),
      Math.min(top - 22, pin.top - reach),
      Math.max(center + 22, pin.left + reach),
      Math.max(top + 22, pin.top + reach),
      () => swing(level, hanger, angle, tilt),
    )
  })
  state.pulleys.forEach(({ travel, loads }, index) => {
    const hoist = level.pulleys[index]
    const { centers, width, axle } = hoist
    const half = Math.max(68, width / 2 + 5)
    const lower = Math.max(basketTop(hoist, 0, travel), basketTop(hoist, 1, travel), axle)
    still(
      'pulley',
      index,
      [travel, ...loads],
      Math.min(...centers) - half,
      axle - 38,
      Math.max(...centers) + half,
      lower + 48,
      () => pulley(level, hoist, travel, loads),
    )
  })
}
function iceSlope({ left, top, width, end }) {
  const dx = Math.hypot(width, end - top)
  brush.save()
  brush.translate(left, top)
  brush.rotate(Math.atan2(end - top, width))
  box(0, 0, dx, 26, fade(0, 26, '#d9ffff', '#4ab3c7', '#256387'), 4, '#102a34', 3)
  for (let x = 4; x < dx - 31; x += 33) {
    poly(
      [
        [x, 3],
        [x + 28, 3],
        [x + 9, 23],
        [x - 3, 23],
      ],
      '#ccffff55',
    )
    poly(
      [
        [x + 9, 23],
        [x + 28, 3],
        [x + 31, 23],
      ],
      '#063c654d',
    )
    poly(
      [
        [x, 27],
        [x + 13, 26],
        [x + 6, 40 + (x % 9)],
      ],
      '#55b6bf',
    )
  }
  box(0, 0, dx, 4, '#edffff', 2)
  brush.restore()
}
function seesaw(level, { center, top, width }, angle) {
  // The trestle stands on the first floor below the pivot that has room for both of its feet.
  const base = level.floors
    .filter((floor) => floor.left <= center - 69 && floor.left + floor.width >= center + 69)
    .reduce((found, floor) => (floor.top > top + 30 ? Math.min(found, floor.top) : found), top + 211)
  const scale = (base - top) / 211
  poly(
    [
      [center - 69, base],
      [center - 13, top],
      [center + 13, top],
      [center + 69, base],
    ],
    fade(top, 212, '#c99644', '#6b4b30', '#302824'),
    '#101d19',
    4,
  )
  poly(
    [
      [center - 37, base],
      [center, top + 61 * scale],
      [center + 37, base],
    ],
    '#123537',
    '#e6ad57',
  )
  const sill = Math.max(8, 14 * scale)
  box(center - 79, base - sill, 158, sill + 1, '#93643b', 4, '#121d1b', 3)
  brush.save()
  brush.translate(center, top)
  brush.rotate(angle)
  const span = width / Math.cos(angle)
  brush.translate(0, 10)
  const rivets = []
  for (let spot = 40; spot < span / 2 - 24; spot += 30) rivets.push(-spot, spot)
  board(span, rivets)
  brush.restore()
  spindle(center, top + 8, Math.max(15, 23 * scale), angle)
}
function swing(level, hanger, angle, tilt) {
  const { center, top, width } = hanger
  const pin = swingPin(hanger, angle)
  chain(center, top, pin.left, pin.top)
  spindle(center, top, 13, -angle)
  brush.save()
  behindBasin(level, hanger)
  brush.translate(pin.left, pin.top)
  brush.rotate(tilt)
  board(width)
  box(-9, -9, 18, 18, fade(-9, 18, '#a8652a', '#ffdf90', '#a8652a'), 9, '#201e1a', 2.5)
  box(-3, -3, 6, 6, '#3a2a1a', 3)
  brush.restore()
}
function pulley(level, hoist, travel, loads) {
  const { centers, width, axle, ratchet } = hoist
  chainBehindStone(level, centers[0] + 23, centers[1] - 23, axle - 23, -travel)
  centers.forEach((x, side) => {
    const sign = side ? -1 : 1
    const y = basketTop(hoist, side, travel)
    const pivot = x + sign * 23
    // Close under the wheel the hanger folds down.
    const hook = y - Math.min(77, y - axle - 23)
    chain(x, axle, x, hook, sign * travel)
    spindle(pivot, axle, 23, -travel / 23)
    // The pawl that keeps the wheel from turning back.
    if (side && ratchet) {
      const claw = [
        [pivot - 15, axle + 21],
        [pivot - 32, axle + 40],
        [pivot - 39, axle + 33],
      ]
      poly(claw, '#e6ad57', '#201e1a')
      box(pivot - 42, axle + 30, 13, 13, '#ffe697', 7, '#201e1a', 2)
    }
    for (const dir of [-1, 1]) chain(x, hook + 10, x + dir * (width / 2 - 12), y - 2)
    box(x - 10, hook - 6, 20, 21, '#ba802f', 10, '#251a10', 3)
    box(x - 4, hook - 1, 8, 10, '#1f3531', 5)
    brush.beginPath()
    brush.arc(x, hook + 13, 8, -0.5, Math.PI * 1.6)
    brush.strokeStyle = '#f4d17a'
    brush.lineWidth = 4
    brush.stroke()
    deck(x - width / 2, y, width)
    // The brass inlays show the actual live load, including riders on a box.
    for (let n = 0; n < 3; n++) {
      const lit = loads[side] > n
      if (lit) light(x + 18 * n - 18, y + 12, 18, '#ffc63588')
      box(x + 18 * n - 23, y + 7, 10, 10, lit ? '#ffed83' : '#273532', 5, '#211b13', 2)
    }
  })
}

function gateSegment(left, row, channel) {
  box(left - 15, row, 30, 22, fade(row, 22, '#98835e', '#4c5146', '#202923'), 3, '#0a1715')
  box(left - 10, row + 4, 20, 3, metal[channel], 1)
}
// The space over a slope, up to the given height, as a path to clip to.
function aboveSlope(face, left, crest) {
  brush.moveTo(left - 20, crest)
  brush.lineTo(left + 20, crest)
  for (let position = left + 20; position >= left - 20; position -= 2)
    brush.lineTo(position, Math.max(crest, face(position)))
  brush.closePath()
}
// It stays whole on its way down. The stone it passes hides it.
function sinkingGate(level, gate, amount) {
  const { left, top, channel } = gate
  const [upper, lower] = gateEdges(gate, amount)
  brush.save()
  brush.beginPath()
  const face = slopeUnder(level, gate)
  if (face) aboveSlope(face, left, upper - 1)
  else brush.rect(left - 20, upper - 1, 40, Math.max(0, top - upper + 1))
  for (const [from, to] of openingsBelow(level, gate)) brush.rect(left - 20, from, 40, to - from)
  brush.clip()
  for (let row = lower - 23; row > upper - 23; row -= 23) gateSegment(left, row, channel)
  if (amount) light(left, lower, 30, metal[channel] + '90')
  // On level ground the cap comes to rest on the slot. On a slope it goes under with the rest.
  if (!face) brush.restore()
  if (amount < 1 || !slotted(level, gate)) {
    box(left - 16, upper, 32, 7, '#665f3b', 3, '#221e19')
    box(left - 13, upper + 2, 26, 3, metal[channel], 1)
  }
  if (face) brush.restore()
}

// A block that slides along the ground stays whole, with its cap on top.
function slidingGate(gate, amount) {
  const { top, channel } = gate
  const left = gateLeft(gate, amount)
  const upper = top - gateSpan(gate)
  brush.save()
  brush.beginPath()
  brush.rect(left - 17, upper, 34, top - upper)
  brush.clip()
  for (let row = top - 23; row > upper - 23; row -= 23) gateSegment(left, row, channel)
  box(left - 16, upper, 32, 7, '#665f3b', 3, '#221e19')
  box(left - 13, upper + 2, 26, 3, metal[channel], 1)
  brush.restore()
  if (amount % 1) light(left, top - 4, 26, metal[channel] + '70')
}
// A plank on a pin. It hangs down as a gate and turns up into a platform.
function turningGate(gate, amount) {
  const { left, top, channel } = gate
  const span = gateSpan(gate)
  const half = platformDepth / 2
  brush.save()
  brush.translate(left, top - span + half)
  brush.rotate(-amount * (Math.PI / 2 + Math.atan((gate.slant || 0) / span)))
  box(-half, -half, 2 * half, span, fade(-half, span, '#98835e', '#5d5a48', '#2b332b'), 5, '#0a1715')
  box(-half + 5, half, 2 * half - 10, span - 2 * half - 7, metal[channel], 2)
  for (let row = half + 12; row < span - half - 14; row += 23)
    box(-half + 2, row, 2 * half - 4, 3, '#26322c', 1)
  box(-half, span - half - 5, 2 * half, 5, '#665f3b', 2, '#221e19')
  brush.restore()
  light(left, top - span + half, 22, metal[channel] + '70')
  box(left - 8, top - span + half - 8, 16, 16, '#665f3b', 8, '#221e19')
  box(left - 4, top - span + half - 4, 8, 8, metal[channel], 4)
}

function gateBody(level, gate, amount) {
  if (gate.turns) return turningGate(gate, amount)
  if (gate.slides) return slidingGate(gate, amount)
  if (gate.sinks) return sinkingGate(level, gate, amount)
  const { left, top, channel } = gate
  const span = gateSpan(gate)
  const offset = span * amount
  brush.save()
  brush.beginPath()
  const room = gateRoom(level, gate)
  const face = gate.rises && slopeUnder(level, gate)
  if (face) aboveSlope(face, left, top - room)
  else brush.rect(left - 20, top - room, 40, room)
  // A gate that rises stays whole. Behind the stone it passes nobody sees it.
  if (gate.rises)
    for (const [upper, lower] of openingsAbove(level, gate, room, top - span - offset))
      brush.rect(left - 20, upper, 40, lower - upper)
  brush.clip()
  const frame = gateFrame(level, gate)
  // Nothing holds this frame up once the gate is open, so it goes together with it.
  if (frame.loose && offset < span) {
    brush.globalAlpha = 1 - amount
    gateLintel(gate, frame)
    brush.globalAlpha = 1
  }
  if (offset) {
    if (!frame.loose) light(left, top - room, 38, metal[channel] + '8a')
    box(left - 16, top - 2, 32, 3, metal[channel], 2)
  }
  for (let segment = 0; segment < span / 23; segment++) {
    const row = top - 23 - segment * 23 - offset
    if (!gate.rises && row + 23 < top - room) break
    gateSegment(left, row, channel)
  }
  if (gate.rises && offset) {
    box(left - 15, top - span - offset, 30, 4, '#fff5b5', 1)
    box(left - 15, top - span - offset + 4, 30, 2, metal[channel], 1)
  }
  if (offset > 0 && offset < room) {
    light(left, top - offset, 30, metal[channel] + '90')
    box(left - 15, top - offset - 3, 30, 3, '#fff5b5')
  }
  brush.restore()
}

function crateBody({ left, angle, channel, weight = 1 }, top, shown) {
  if (shown < 1) light(left, top - 23, 60, metal[channel] + 'a0')
  brush.save()
  brush.globalAlpha *= shown
  brush.translate(left, top)
  brush.rotate(angle)
  brush.translate(-left, -top)
  box(left - 23, top - 46, 46, 46, '#965628', 4, '#291d15', 3)
  box(left - 18, top - 41, 36, 36, '#563620', 2, '#e6ab5e')
  for (const dir of [-1, 1])
    poly(
      [
        [left - 17 * dir, top - 39],
        [left - 11 * dir, top - 39],
        [left + 17 * dir, top - 7],
        [left + 10 * dir, top - 7],
      ],
      '#d49d5b',
    )
  // Iron corners tell a heavy crate from an ordinary one.
  if (weight > 1)
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        poly(
          [
            [23, 23],
            [23, 6],
            [15, 6],
            [15, 15],
            [6, 15],
            [6, 23],
          ].map(([across, down]) => [left + x * across, top - 23 + y * down]),
          '#8fa3a6',
          '#1c2729',
          1.5,
        )
  for (const x of [-19, 15])
    for (const y of [-42, -8]) box(left + x, top + y, 5, 5, '#ffc66d', 2, '#422409', 1)
  brush.restore()
}

function mechanisms(level, state) {
  machinery(level, state)
  for (const [index, gate] of level.gates.entries()) {
    const amount = state.gates[index]
    const { left, top, slides = 0 } = gate
    const span = gateSpan(gate)
    // A plank swings around its pin, the others move by their own height at most.
    const reach = gate.turns ? span + 24 : 42
    still(
      'gate',
      index,
      [amount],
      left + Math.min(0, slides) - reach,
      top - 2 * span - 24,
      left + Math.max(0, slides) + reach,
      top + (gate.sinks || gate.turns ? span : 0) + 34,
      () => gateBody(level, gate, amount),
    )
  }
  for (const [index, pad] of level.pads.entries()) {
    const { left, top, channel } = pad
    const color = metal[channel]
    if (state.active & (1 << channel)) light(left, top - 10, 45, color + '70')
    if (pad.lever) continue
    const load = state.loads[index] / (plateDwell + plateTravel)
    const stroke = state.switches[index]
    still('button', index, [stroke, load], left - 44, top - 24, left + 44, top + 12, () =>
      buttonPad(pad, stroke, load, padRoom(level, pad)),
    )
  }
  for (const [index, crate] of state.crates.entries()) {
    const { left, angle, returned } = crate
    const top = crate.top - crate.rise
    // A crate that is back on its hatch fades in within a glow of the colour of the lever.
    const shown = returned ? Math.min(1, (state.ticks - returned) / 24) : 1
    still('crate', index, [left, top, angle, shown], left - 62, top - 86, left + 62, top + 56, () =>
      crateBody(crate, top, shown),
    )
  }
  for (const [index, shaft] of (level.platforms || []).entries())
    if (shaft.pool === undefined) {
      const { offset } = state.platforms[index]
      const active = deckRuns(shaft, state)
      const { left, top } = deckAt(shaft, offset)
      const { width } = shaft
      const over = active ? Math.max(4, width * 0.12 + 2) : 4
      const above = active ? width * 0.62 : 4
      const lower = top + 24 + above
      still(
        'platform',
        index,
        [offset, active ? 1 : 0],
        left - over,
        top - above,
        left + width + over,
        lower,
        () => platform(shaft, offset, active),
      )
    }
  for (const lift of level.lifts) {
    const top = liftTop(lift.top, state.ticks)
    box(lift.left, top, lift.width, 18, '#74471d', 3, '#161d16', 3)
    box(lift.left + 1, top, lift.width - 2, 6, '#ffe582', 3)
    for (let offset = 14; offset < lift.width - 5; offset += 21)
      box(lift.left + offset, top + 9, 6, 6, '#eca426', 2)
  }
}

// A round temple stone with a chiselled sun. The carving turns, the light on it stays above.
function stoneBall({ left, top, angle, grade = 0, grounded }) {
  const tilt = Math.atan(grade)
  brush.save()
  brush.translate(left, top - ballRadius)
  if (grounded) {
    brush.save()
    brush.rotate(tilt)
    brush.beginPath()
    brush.ellipse(0, ballRadius + 0.5, 14, 3, 0, 0, Math.PI * 2)
    brush.fillStyle = '#04110f80'
    brush.fill()
    brush.restore()
  }
  const disc = (radius, fill, stroke, weight) => {
    brush.beginPath()
    brush.arc(0, 0, radius, 0, Math.PI * 2)
    if (fill) {
      brush.fillStyle = fill
      brush.fill()
    }
    if (stroke) {
      brush.strokeStyle = stroke
      brush.lineWidth = weight
      brush.stroke()
    }
  }
  brush.save()
  brush.rotate(angle)
  disc(ballRadius - 1, '#97946a')
  disc(ballRadius - 3, null, '#c9bd84', 1)
  disc(ballRadius - 4.2, '#757650', '#2f3d31', 1.4)
  for (let ray = 0; ray < 8; ray++) {
    brush.rotate(Math.PI / 4)
    poly(
      [
        [-1.9, -5.2],
        [0, ray % 2 ? -9 : -10.8],
        [1.9, -5.2],
      ],
      '#dccb8b',
    )
  }
  disc(3.7, '#dccb8b', '#3a4636', 1.3)
  // Moss and a chipped edge tell one side of the stone from the other.
  brush.beginPath()
  brush.arc(0, 0, ballRadius - 2.6, -0.35, 0.75)
  brush.strokeStyle = '#7fa83a'
  brush.lineWidth = 3.4
  brush.stroke()
  poly(
    [
      [-15, 3],
      [-10.6, 5.2],
      [-12.8, 8.6],
    ],
    '#3d4a3a',
  )
  brush.restore()
  const shade = brush.createRadialGradient(-5, -7, 2, 0, 0, ballRadius)
  shade.addColorStop(0, '#fff6cf66')
  shade.addColorStop(0.45, '#fff6cf00')
  shade.addColorStop(0.62, '#0c211c00')
  shade.addColorStop(1, '#0c211c9c')
  disc(ballRadius - 1, shade, '#0f211c', 2)
  brush.restore()
}
// A few grains leap aside where a ball comes down hard.
function dustPuff({ left, top, born, force }, time) {
  const age = (time - born) / 0.5
  if (age < 0 || age >= 1) return
  brush.save()
  brush.globalAlpha = 0.75 * (1 - age) ** 1.5
  for (let grain = 0; grain < 10; grain++) {
    const side = grain % 2 ? 1 : -1
    const reach = (10 + ((grain * 7) % 13)) * (0.5 + force)
    const spread = side * (9 + reach * (1 - (1 - age) ** 2))
    const lift = (5 + ((grain * 5) % 9)) * force * Math.sin(Math.PI * Math.min(1, age * 1.15))
    const size = (2 + (grain % 3)) * (1 - age * 0.5)
    box(left + spread - size, top - lift - size * 1.6, size * 2, size * 1.6, '#cfc295', size)
  }
  brush.restore()
}

function platform(shaft, offset, active) {
  const { width, channel } = shaft
  const { left, top: upper } = deckAt(shaft, offset)
  const color = metal[channel]
  if (active) light(left + width / 2, upper + 11, width * 0.62, color + '55')
  box(
    left,
    upper,
    width,
    platformDepth,
    fade(upper, platformDepth, '#c9b27a', '#74664a', '#38352c'),
    3,
    '#101b18',
    3,
  )
  box(left + 2, upper, width - 4, 4, '#ffeab0', 2)
  box(left + 10, upper + 8, width - 20, 8, '#14231f', 3, '#2a2c22', 1.5)
  box(left + 12, upper + 10, width - 24, 4, active ? '#fffbe0' : color, 2, color, 1.5)
  for (const edge of [left + 2, left + width - 8])
    box(edge, upper + 5, 6, platformDepth - 8, '#8d7a50', 1, '#211d15', 1)
}

// A trough with a pool in it. Whatever has slid into the stone is out of sight.
function basin(shaft, offset, { left: from, width: shown }, time) {
  if (shown < 1) return
  const { width, channel, pool: role } = shaft
  const { left, top } = deckAt(shaft, offset)
  brush.save()
  brush.beginPath()
  brush.rect(from - 2, top - 34, shown + 4, platformDepth + 35)
  brush.clip()
  box(
    left,
    top - 1,
    width,
    platformDepth + 1,
    fade(top, platformDepth, '#8d7a50', '#38352c'),
    3,
    '#101b18',
    3,
  )
  pool({ left: left + 6, top, width: width - 12, role }, time)
  box(left + 6, top + platformDepth - 5, width - 12, 4, metal[channel], 2, '#14201c', 1)
  for (const edge of [left, left + width - 7])
    box(edge, top - 2, 7, platformDepth + 2, metal[channel], 2, '#14201c', 1.5)
  brush.restore()
}

// How far the jet of every fan reaches, for the thin slices of its haze and for its streaks.
const slices = 14
const streaksOf = (width) => Math.round(width / 9)
const streakColumn = (left, width, streak) => left + 10 + ((streak * 37) % (width - 20))
let jets = []
// Whatever stands in the way shelters only what is right behind it, as in the physics.
function jetHeights(level, state, fan, index, { left, top, width }) {
  const jet = (jets[index] ||= newJet(level, fan, { left, width }))
  const movers = (state.platforms || []).map(({ offset }) => offset)
  if (fan.facing) {
    movers.push(...state.gates)
    for (const crate of state.crates) movers.push(crate.left, crate.top)
  }
  if (jet.movers?.length === movers.length && movers.every((value, place) => value === jet.movers[place]))
    return jet
  jet.movers = movers
  const hatches = (level.platforms || []).map((shaft, place) => {
    const deck = deckAt(shaft, state.platforms?.[place]?.offset || 0)
    return [deck.left - fan.left, deck.left + shaft.width - fan.left, fan.top - deck.top - platformDepth]
  })
  const heightAt = (column, free) => {
    if (!fan.facing) {
      let height = free
      for (const [from, to, distance] of hatches)
        if (from <= column && to >= column && distance > 0) height = Math.min(height, distance)
      return height
    }
    const across = fan.top + (fan.facing > 0 ? column - left : left + width - column)
    let height = free
    for (const ends of barriers(jet.nearby, state, across)) {
      const [near, far] = ends.map((end) => (end - fan.left) * fan.facing).sort((one, other) => one - other)
      if (far > 0.01) height = Math.min(height, Math.max(0, near))
    }
    return height
  }
  jet.heights = jet.columns.map((column, place) => heightAt(column, jet.free[place]))
  return jet
}
// The stone around a fan never moves, so what it leaves free is worked out once for each column.
function newJet(level, fan, { left, width }) {
  const columns = []
  for (let slice = 0; slice < slices; slice++) columns.push(left + ((slice + 0.5) * width) / slices)
  for (let streak = 0; streak < streaksOf(width); streak++) columns.push(streakColumn(left, width, streak))
  const crosses = (upper, lower) => lower >= fan.top && upper <= fan.top + width
  const nearby = {
    ...level,
    floors: level.floors.filter((floor) => crosses(floor.top, floor.top + floor.depth)),
    ramps: (level.ramps || []).filter((ramp) =>
      crosses(Math.min(ramp.top, ramp.end), Math.max(ramp.top, ramp.end)),
    ),
  }
  const free = columns.map((column) => {
    let height = fan.reach * 1.12
    if (fan.facing) return height
    for (const floor of level.floors) {
      const distance = fan.top - floor.top - floor.depth
      const over = floor.left - fan.left <= column && floor.left + floor.width - fan.left >= column
      if (over && distance > 0) height = Math.min(height, distance)
    }
    return height
  })
  return { columns, nearby, free }
}
// Thin slices that fade towards both edges, so the jet has no visible border.
function haze({ left, top, width }, power, heights) {
  for (let slice = 0; slice < slices; slice++) {
    const strength = Math.sin((Math.PI * (slice + 0.5)) / slices)
    const height = heights[slice]
    const mist = brush.createLinearGradient(0, top, 0, top - height)
    mist.addColorStop(0, 'rgba(201,255,240,' + 0.2 * strength * power + ')')
    mist.addColorStop(0.7, 'rgba(201,255,240,' + 0.07 * strength * power + ')')
    mist.addColorStop(1, 'transparent')
    brush.fillStyle = mist
    brush.fillRect(left + (slice * width) / slices, top - height, width / slices, height)
  }
}
// The blades flicker in the grille while streaks climb the jet and slow down with it.
function breeze(level, state, fan, index, shape, time, { power, turn }) {
  const { left, top, width } = shape
  const middle = left + width / 2
  for (let blade = 0; blade < 5; blade++) {
    const angle = fan.channel === undefined ? time * 21 : turn
    const side = Math.sin(angle + (blade * Math.PI) / 2.5)
    box(middle + side * (width / 2 - 14) - 5, top + 2, 10, 4, side > 0 ? '#8fb3ad' : '#55736f', 2)
  }
  if (power < 0.02) return
  const { heights } = jetHeights(level, state, fan, index, shape)
  const reaches = heights.slice(0, slices)
  still('haze', index, [power, ...reaches], left, top - Math.max(1, ...reaches), left + width, top, () =>
    haze(shape, power, reaches),
  )
  brush.save()
  brush.lineCap = 'round'
  for (let streak = 0; streak < streaksOf(width); streak++) {
    const phase = (time * (0.42 + ((streak * 7) % 5) * 0.05) + streak * 0.383) % 1
    const climb = 1 - (1 - phase) ** 1.6
    const column = streakColumn(left, width, streak)
    const height = heights[slices + streak]
    const lower = top - 8 - climb * (height - 12)
    const long = 10 + 22 * (1 - phase)
    const sway = 3 * Math.sin(time * 5 + streak * 2 + phase * 7)
    brush.globalAlpha = 0.5 * power * Math.sin(Math.PI * Math.min(1, phase * 1.05))
    brush.strokeStyle = streak % 3 ? '#d8fff4' : '#ffffff'
    brush.lineWidth = 1.4 + (streak % 3) * 0.5
    brush.beginPath()
    brush.moveTo(column, lower)
    brush.quadraticCurveTo(
      column + sway,
      lower - long / 2,
      column + sway * 0.3,
      Math.max(top - height, lower - long),
    )
    brush.stroke()
  }
  brush.restore()
}

// Time keeps running for the short retry window after simulation has stopped.
function burst(actor, role, age) {
  const t = (age - 0.25) / 0.84
  if (t < 0 || t >= 1) return
  const color = tone[role]
  brush.save()
  brush.translate(actor.left - actor.face * 10, actor.top - 57)
  brush.globalAlpha = (1 - t) ** 2
  light(0, 0, 76, color + 'f0')
  brush.strokeStyle = glow[role]
  brush.lineWidth = 3 * (1 - t)
  brush.beginPath()
  brush.arc(0, 0, 9 + 55 * (1 - (1 - t) ** 3), 0, Math.PI * 2)
  brush.stroke()
  brush.globalAlpha = 1 - t * t
  for (let i = 0; i < 22; i++) {
    const angle = i * 2.4
    const radius = (24 + ((i * 17) % 59)) * (2 * t - t * t)
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius + t * (t * (role ? 84 : 42) - 40)
    const r = (2 + (i % 5)) * (1 - t * 0.8)
    brush.save()
    brush.translate(x, y)
    brush.rotate(angle + 4 * t)
    if (role) {
      box(-r, -r, 2 * r, 2 * r, color + 'cb', r, glow[role], 1.3)
      box(-0.6 * r, -0.6 * r, 0.7 * r, 0.5 * r, '#fff', 1)
    } else {
      poly(
        [
          [0, -r * 1.7],
          [r, 0],
          [0, r],
          [-r, 0],
        ],
        glow[role],
        color,
        1.4,
      )
    }
    brush.restore()
  }
  brush.restore()
}

function defeat(actor, role, age, time) {
  if (actor.top > 680) actor = { ...actor, top: 679 }
  const spring = Math.min(1, Math.max(0, (age - 0.075) / 0.32))
  const lift = Math.sin(spring * Math.PI * 0.68)
  const squish = Math.sin(Math.min(1, age / 0.15) * Math.PI)
  const fadeOut = ease(Math.max(0, Math.min(1, (age - 0.25) / 0.15)))
  if (fadeOut < 1) {
    brush.save()
    brush.translate(actor.left - actor.face * lift * 10, actor.top - 23 - 34 * lift + 5 * squish)
    brush.rotate(-actor.face * spring * 0.72)
    const shrink = 1 - fadeOut * 0.84
    brush.scale((1 + squish * 0.21) * shrink, (1 - squish * 0.28) * shrink)
    brush.translate(0, 23)
    brush.globalAlpha = 1 - fadeOut
    light(0, -21, 48, tone[role] + 'a0')
    dragon(
      brush,
      { ...actor, horizontal: 0, grounded: age < 0.08, velocity: -5 + spring * 7 },
      role,
      time,
      true,
    )
    brush.restore()
  }
  burst(actor, role, age)
}

// The body turns onto a slope and off it again within a few frames instead of in one.
const leans = [0, 1].map(() => ({ angle: 0, time: 0 }))
function lean(actor, role, time) {
  const last = leans[role]
  const goal = Math.atan(actor.grade || 0) * 0.75
  const passed = time - last.time
  last.angle = passed < 0 || passed > 0.25 ? goal : goal + (last.angle - goal) * Math.exp(-passed * 18)
  last.time = time
  return last.angle
}

// A restart online and every redraw of the editor bring a new object, which often holds the same level.
let drawn = ''
function follow(level) {
  const content = JSON.stringify(level)
  if (!cached || content !== drawn) base(level)
  cached = level
  drawn = content
}

export function render(level, state, me, time, effects) {
  if (!state) return
  if (cached !== level) follow(level)
  allowance = 2
  brush.drawImage(backdrop, 0, 0)
  brush.beginPath()
  for (let count = 0; count < 36; count++) {
    const left = (count * 361 + Math.cos(time + count) * 12) % 1200
    const top = 680 - ((time * 12 + count * 193) % 680)
    brush.roundRect(left, top, 2, 2, 1)
  }
  brush.fillStyle = '#ffea8b99'
  brush.fill()
  const pools = poolsAt(level, state)
  level.pools.forEach((spot, index) => {
    const { left, top, width } = spot
    const deep = isDeep(level, spot)
    const lower = deep ? 684 : top + 21
    still('pool', index, [0], left - 3, top - 19, left + width + 3, lower, () => poolBody(spot, deep))
    ripples(spot, time)
  })
  let next = level.pools.length
  for (const [index, shaft] of (level.platforms || []).entries())
    if (shaft.pool !== undefined) basin(shaft, state.platforms[index].offset, pools[next++], time)
  level.exits.forEach((spot, role) => door(spot, role, state.players[role].door, time))
  level.fans?.forEach((fan, index) =>
    atFan(fan, (shape) =>
      breeze(level, state, fan, index, shape, time, state.fans?.[index] || { power: 1, turn: 0 }),
    ),
  )
  mechanisms(level, state)
  for (const [index, spot] of level.pools.entries()) {
    if (!isDeep(level, spot)) continue
    const { left, top, width } = spot
    still('veil', index, [0], left, top - 2, left + width, 681, () => veil(spot))
    ripples(spot, time)
  }
  for (const [index, pad] of level.pads.entries()) {
    if (pad.lever)
      lever(pad, index, state.switches[index], state.leverTicks[index], state.latches & (1 << pad.channel))
  }
  level.gems.forEach((spot, index) => {
    if (!(state.found & (1 << index))) gem(spot, time)
  })
  for (const role of me === null ? [0, 1] : [1 - me, me]) {
    const actor = state.players[role]
    if (state.dead === role) continue
    const entering = state.finishedAt
      ? ease(Math.min(1, Math.max(0, (state.ticks - state.finishedAt - 10) / 26)))
      : 0
    const bump = actor.bump / 11
    const contact = contactPose(level, state, actor, role)
    exertion(actor, time, contact?.grip)
    brush.save()
    brush.translate(
      actor.left + (entering ? (level.exits[role].left - actor.left) * entering : 0),
      actor.top + actor.depth - 9 * entering,
    )
    brush.globalAlpha = 1 - entering * entering
    const scale = 1 - entering * 0.46
    brush.scale(scale, scale)
    brush.rotate(lean(actor, role, time))
    light(0, -21, 44, tone[role] + '60')
    if (role === me && !state.finishedAt && !bump)
      poly(
        [
          [-7, -67],
          [7, -67],
          [0, -59],
        ],
        '#fff0a6',
        '#30230e',
      )
    if (bump) {
      for (const x of [-1, 0, 1]) {
        const dx = x * (10 + 14 * (1 - bump))
        const dy = -actorHeight + 3 + (1 - bump) * 6
        poly(
          [
            [dx - 4, dy],
            [dx, dy - 5],
            [dx + 3, dy],
            [dx, dy + 4],
          ],
          '#fff8b1',
          '#aa7137',
          1,
        )
      }
    }
    dragon(brush, actor, role, time, false, contact)
    brush.restore()
  }
  // In front of the characters, or a pushing snout would cover the ball.
  for (const [index, ball] of (state.balls || []).entries()) {
    const { left, top, angle, grade = 0, grounded } = ball
    const pose = [left, top, angle, grade, grounded ? 1 : 0]
    still('ball', index, pose, left - 24, top - 36, left + 24, top + 14, () => stoneBall(ball))
  }
  if (state.dead >= 0) defeat(state.players[state.dead], state.dead, time - effects.deathAt, time)
  for (const actor of state.players) {
    if (actor.pool >= 0 && actor.depth > 0) surface(pools[actor.pool], actor, time)
  }
  for (const spray of effects.splashes) splash(spray, time)
  for (const puff of effects.dust || []) dustPuff(puff, time)
}

export function dust() {
  const canvas = document.querySelector('#motes')
  const effect = canvas.getContext('2d')
  const specks = Array.from({ length: 54 }, () => [Math.random(), Math.random(), Math.random() * 2 + 0.6])
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  function animate(stamp) {
    requestAnimationFrame(animate)
    if (!document.querySelector('#playfield').hidden || document.hidden) return
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
      canvas.width = innerWidth
      canvas.height = innerHeight
    }
    effect.clearRect(0, 0, innerWidth, innerHeight)
    for (const [column, row, size] of specks) {
      const left = column * innerWidth + Math.sin(row * 12 + stamp * 0.0009) * 12
      const top = innerHeight - ((row * innerHeight + stamp * 0.011 * size) % innerHeight)
      effect.globalAlpha = 0.42 + 0.37 * Math.sin(size * stamp * 0.001 + column * 17)
      effect.fillStyle = effect.shadowColor = column > 0.67 ? '#8bfdff' : '#ffda67'
      effect.shadowBlur = 6
      effect.beginPath()
      effect.arc(left, top, size, 0, Math.PI * 2)
      effect.fill()
    }
  }
  requestAnimationFrame(animate)
}
