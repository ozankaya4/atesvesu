import { ink } from '../scene/leather.js'
import { letGoOnReturn } from '../scene/renew.js'
import { plait } from './sweep.js'
import { dice } from '../scene/basics.js'
import { newCanvas } from './layers.js'

// The front of the theatre: black hide around the lit cloth.

// The arch from the left post to its tip: lobes that swell into the hide, then one long curve up to the
// point. Every place says how far it is from the post to the middle, and how far down from the tip to the
// springing.
const cusps = [
  [0, 1],
  [0.045, 0.66],
  [0.15, 0.4],
  [0.31, 0.215],
  [0.52, 0.125],
  [1, 0],
]
// The way straight out of a lobe: the middle of its chord, the direction, how far the hide reaches there, and
// the crown of the lobe, which is as round as the hide allows.
function outward([left, top], [right, high]) {
  const [wide, tall] = [right - left, high - top]
  const length = Math.hypot(wide, tall)
  const middle = [(left + right) / 2, (top + high) / 2]
  const way = [tall / length, -wide / length]
  const free = Math.min(middle[0] / -way[0], middle[1] / -way[1])
  return { middle, way, free, crown: Math.min(length * 0.27, free * 0.62) }
}
function archOf({ left, right, foot, tip, spring }) {
  const half = (right - left) / 2
  const places = cusps.map(([across, down]) => [left + half * across, tip + (spring - tip) * down])
  const curves = places.slice(1).map((place, index) => {
    const from = places[index]
    const [wide, high] = [place[0] - from[0], place[1] - from[1]]
    if (index === places.length - 2)
      return [
        [from[0] + wide * 0.3, from[1] + high * 0.62],
        [place[0] - wide * 0.2, place[1] - high * 0.7],
        place,
      ]
    const { way, crown } = outward(from, place)
    const swell = (crown * 4) / 3
    const bulge = ([across, down], share) => [
      across + wide * share + way[0] * swell,
      down + high * share + way[1] * swell,
    ]
    return [bulge(from, 0.06), bulge(place, -0.06), place]
  })
  return { left, right, foot, tip, start: places[0], curves }
}
function traceArch(path, { left, right, foot, start, curves }) {
  const mirror = ([across, top]) => [left + right - across, top]
  path.moveTo(left, foot)
  path.lineTo(...start)
  for (const curve of curves) path.bezierCurveTo(...curve.flat())
  for (let index = curves.length - 1; index >= 0; index--) {
    const [one, other] = curves[index]
    path.bezierCurveTo(...mirror(other), ...mirror(one), ...mirror(index ? curves[index - 1][2] : start))
  }
  path.lineTo(right, foot)
  path.closePath()
}

// The line in the middle of the free hide between the arch and the edge of the window, from the foot of the
// left post to the tip. The third number is the room to either side of it: wide in the corner, narrow at both
// ends.
function bandOf({ left, foot, tip, start, curves }, widest) {
  const gap = Math.min(10, left * 0.16)
  const post = left / 2
  const [across, spring] = start
  const band = [
    [post, foot - 6, 2],
    [post, foot * 0.55 + spring * 0.45, post * 0.36],
    [across / 2, spring, post * 0.52],
  ]
  const ends = [start, ...curves.map(([, , place]) => place)]
  ends.slice(0, -2).forEach((end, index) => {
    const { middle, way, free, crown } = outward(end, ends[index + 1])
    const room = Math.min(widest, (free - crown) / 2 - gap)
    const reach = crown + gap + room
    band.push([middle[0] + way[0] * reach, middle[1] + way[1] * reach, room])
  })
  const [[last, top], [middle]] = ends.slice(-2)
  for (const share of [0.3, 0.62, 0.93]) {
    const edge = top + (tip - top) * share ** 2.4
    band.push([last + (middle - last) * share, edge * 0.48, edge * 0.3 * (1 - share * 0.6)])
  }
  return band
}

const sideways = (brush, width, colors) => {
  const light = brush.createLinearGradient(0, 0, width, 0)
  colors.forEach((color, index) => light.addColorStop(index / (colors.length - 1), color))
  return light
}
// Leather is not equally thick everywhere: seen against the lamp it has thin places, scars and pores.
let leather
letGoOnReturn(() => (leather = null))
function grain(size) {
  const canvas = newCanvas()
  canvas.width = canvas.height = size
  const brush = canvas.getContext('2d')
  const random = dice(11)
  for (let spot = 0; spot < 150; spot++) {
    const [left, top, radius] = [random() * size, random() * size, 2 + random() ** 3 * 70]
    // A spot that runs over the edge comes in again on the other side, so the tiles fit.
    for (const across of [-size, 0, size])
      for (const down of [-size, 0, size]) {
        const [near, high] = [left + across, top + down]
        const thin = brush.createRadialGradient(near, high, 0, near, high, radius)
        thin.addColorStop(0, spot % 3 ? '#8a4a2212' : '#00000048')
        thin.addColorStop(1, spot % 3 ? '#8a4a2200' : '#00000000')
        brush.fillStyle = thin
        brush.fillRect(near - radius, high - radius, radius * 2, radius * 2)
      }
  }
  return canvas
}
// Light creeps a little way into the hide around an opening.
function hide(brush, { width, height }, opening, rim) {
  opening.rect(-60, -60, width + 120, height + 120)
  brush.fillStyle = ink
  brush.fill(opening, 'evenodd')
  brush.fillStyle = brush.createPattern((leather ||= grain(420)), 'repeat')
  brush.fill(opening, 'evenodd')
  brush.save()
  brush.clip(opening, 'evenodd')
  brush.strokeStyle = sideways(brush, width, rim)
  brush.globalAlpha = 0.02
  for (let thick = 30; thick > 4; thick -= 4) {
    brush.lineWidth = thick
    brush.stroke(opening)
  }
  brush.globalAlpha = 0.8
  brush.lineWidth = 2.6
  brush.stroke(opening)
  brush.restore()
}
function cut(brush, opening, { width, height }, cords, shine, strength, taken = []) {
  const holes = new Path2D()
  const free = (across, down, room) =>
    !taken.some(
      ({ left, right, top, bottom }) =>
        across > left - room && across < right + room && down > top - room && down < bottom + room,
    )
  plait(holes, cords[0], 'tongue', { free })
  // A breaker is long: each of its ends has to lie in the hide, away from the rim and the edge of the window.
  const grid = brush.getTransform()
  const inHide = (across, down, room) => {
    if (Math.min(across, width - across, down, height - down) < room) return false
    const { x, y } = grid.transformPoint({ x: across, y: down })
    brush.lineWidth = room * 2 + 4
    return brush.isPointInPath(opening, x, y, 'evenodd') && !brush.isPointInStroke(opening, x, y)
  }
  plait(holes, cords[1], 'curl', { free: (...spot) => free(...spot) && inHide(...spot), turn: -1 })
  brush.globalAlpha = strength
  brush.fillStyle = sideways(brush, width, shine)
  brush.fill(holes, 'evenodd')
  brush.globalAlpha = 1
}
const mirrored = (line, width) => line.map(([left, top, room]) => [width - left, top, room])

// Fire's side of the arch is cut with tongues, Water's side with breakers.
export function paintArch(brush, stage, { rim, shine }, taken) {
  const { width, height, side } = stage
  const arch = archOf({ ...stage, left: side, right: width - side })
  const opening = new Path2D()
  traceArch(opening, arch)
  hide(brush, stage, opening, rim)
  const band = bandOf(arch, Math.min(36, height * 0.05))
  cut(brush, opening, stage, [band, mirrored(band, width)], shine, 0.88, taken)
}
// While the game is played the hide closes in on the scene, and only a glimmer is left of the cuts beside it. On a
// phone they end above the buttons for the thumbs.
export function paintProscenium(brush, stage, { left, top, right, bottom }, taken) {
  const opening = new Path2D()
  opening.rect(left, top, right - left, bottom - top)
  hide(brush, stage, opening, ['#6d2f10', '#6d2f10'])
  if (Math.min(left, stage.width - right) < 60) return
  const cord = (from, to) => {
    const beside = taken.filter((spot) => spot.right > from && spot.left < to)
    const low = Math.min(bottom, ...beside.map((spot) => spot.top - 8))
    return [-1, 0, 1].map((way) => [
      (from + to) / 2,
      (top + low) / 2 + way * (low - top) * 0.46,
      way ? 0 : Math.min((to - from) * 0.16, 22),
    ])
  }
  const cords = [cord(0, left), cord(right, stage.width)]
  cut(brush, opening, stage, cords, ['#8a3a12', '#1f5f80'], 0.3)
}
