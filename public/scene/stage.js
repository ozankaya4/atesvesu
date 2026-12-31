import { sceneWidth, sceneHeight, survey, paintStone, insideOf } from './outline.js'
import { platformDepth } from '../machines.js'
import { stitches, arrange, carve } from '../ornament/ornament.js'
import { letGoOnReturn } from './renew.js'

// The stage of the shadow play: a lamp, the cloth in front of it, and the leather between the two.
export const ink = '#170b06'
export const rim = '#6d2f10'

const blank = (width, height) => {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(width))
  canvas.height = Math.max(1, Math.ceil(height))
  return canvas
}
// Threads of the cloth and pores of the leather, as tiles that repeat without a seam.
let seed = 7
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
function weave(size) {
  const canvas = blank(size, size)
  const pen = canvas.getContext('2d')
  const image = pen.createImageData(size, size)
  const warp = Array.from({ length: size }, () => random())
  const weft = Array.from({ length: size }, () => random())
  for (let row = 0; row < size; row++)
    for (let column = 0; column < size; column++) {
      const over = (row + column) % 2 ? warp[column] : weft[row]
      const strength = (over - 0.5) * 34 + (random() - 0.5) * 16
      const cell = (row * size + column) * 4
      const shade = strength > 0 ? 255 : 40
      image.data[cell] = shade
      image.data[cell + 1] = strength > 0 ? 236 : 12
      image.data[cell + 2] = strength > 0 ? 190 : 0
      image.data[cell + 3] = Math.abs(strength)
    }
  pen.putImageData(image, 0, 0)
  return canvas
}
function hide(size) {
  const canvas = blank(size, size)
  const pen = canvas.getContext('2d')
  // Hide is not equally thick everywhere: here and there a trace of light comes through.
  for (let spot = 0; spot < 34; spot++) {
    const [left, top, radius] = [random() * size, random() * size, 24 + random() * 60]
    for (const across of [-size, 0, size])
      for (const down of [-size, 0, size]) {
        const shade = pen.createRadialGradient(
          left + across,
          top + down,
          0,
          left + across,
          top + down,
          radius,
        )
        shade.addColorStop(0, spot % 2 ? '#7a34120e' : '#00000030')
        shade.addColorStop(1, spot % 2 ? '#7a341200' : '#0000')
        pen.fillStyle = shade
        pen.fillRect(left + across - radius, top + down - radius, radius * 2, radius * 2)
      }
  }
  for (let pore = 0; pore < 2600; pore++) {
    pen.fillStyle = random() > 0.6 ? '#c0662a1a' : '#00000030'
    pen.fillRect(random() * size, random() * size, 0.5 + random() * 0.7, 0.5 + random() * 0.7)
  }
  return canvas
}
let cloth, skin
letGoOnReturn(() => (cloth = skin = null))

// The colour of the lamp behind the cloth. Every branch of the tree has its own hour.
const lampAt = [sceneWidth / 2, sceneHeight * 0.52]
export const moods = [
  {
    name: 'lamp',
    lamp: lampAt,
    light: [
      [0, '#ffe3aa'],
      [0.3, '#f6c47a'],
      [0.62, '#d28746'],
      [1, '#5c261a'],
    ],
    far: '#a85a2c',
    shine: '#ffe6ae',
  },
  {
    name: 'moon',
    lamp: lampAt,
    light: [
      [0, '#e9f1e4'],
      [0.3, '#b3cccd'],
      [0.62, '#648aa6'],
      [1, '#1a2950'],
    ],
    far: '#3f6488',
    shine: '#f4ffee',
  },
  {
    name: 'dawn',
    lamp: lampAt,
    light: [
      [0, '#ffe5d0'],
      [0.3, '#f5b7a0'],
      [0.62, '#c56e7d'],
      [1, '#431b46'],
    ],
    far: '#9c4768',
    shine: '#ffe3cf',
  },
  {
    name: 'dusk',
    lamp: lampAt,
    light: [
      [0, '#fbdcca'],
      [0.3, '#d7a3b6'],
      [0.62, '#8361a0'],
      [1, '#221a45'],
    ],
    far: '#5b437f',
    shine: '#ffe4e0',
  },
  {
    name: 'ember',
    lamp: lampAt,
    light: [
      [0, '#ffe2a0'],
      [0.3, '#fba955'],
      [0.62, '#cc4e2c'],
      [1, '#3f0d15'],
    ],
    far: '#9a2f1e',
    shine: '#ffdf9c',
  },
].map((mood) => ({ carried: 0.8, penumbra: 0.5, ornament: mood.name, ...mood }))
// Every branch of the tree has its own hour, and every level belongs to a branch.
export const branches = [
  { from: 1, hour: 0 },
  { from: 5, hour: 1 },
  { from: 8, hour: 4 },
  { from: 11, hour: 2 },
  { from: 15, hour: 3 },
  { from: 17, hour: 1 },
  { from: 21, hour: 4 },
  { from: 23, hour: 0 },
  { from: 27, hour: 3 },
  { from: 30, hour: 2 },
]
export const branchOf = (id) =>
  Math.max(
    0,
    branches.findLastIndex(({ from }) => from <= id),
  )
export const hourOf = (id) => moods[branches[branchOf(id)].hour]
// A shadow takes away a share of the light, however much there is. So the scenery is multiplied into the cloth.
export function layScenery(pen, picture, width = sceneWidth, height = sceneHeight) {
  // It fills the place, whatever the shape of that is.
  const scale = Math.max(width / sceneWidth, height / sceneHeight)
  pen.save()
  pen.globalAlpha = 0.42
  pen.globalCompositeOperation = 'multiply'
  pen.imageSmoothingQuality = 'high'
  pen.translate(width / 2, height / 2)
  pen.scale(scale, scale)
  pen.drawImage(picture, -sceneWidth / 2, -sceneHeight / 2, sceneWidth, sceneHeight)
  pen.restore()
}
export function paintScreen(pen, density, set, width = sceneWidth, height = sceneHeight) {
  const [left, top] = width === sceneWidth ? set.lamp : [width / 2, height * 0.5]
  const glow = pen.createRadialGradient(left, top, 0, left, top, Math.hypot(width, height) * 0.59)
  for (const [place, color] of set.light) glow.addColorStop(place, color)
  pen.fillStyle = glow
  pen.fillRect(0, 0, width, height)
  cloth ||= weave(256)
  pen.save()
  pen.scale(1 / density, 1 / density)
  pen.fillStyle = pen.createPattern(cloth, 'repeat')
  pen.globalAlpha = 0.55
  pen.fillRect(0, 0, width * density, height * density)
  pen.restore()
}
// A shadow far from the cloth has no sharp edge. Shrinking and stretching a picture is the cheapest blur there is.
// It comes back at half the size, which is plenty for something that soft.
export function soften(canvas, steps) {
  let small = canvas
  const resize = (factor) => {
    const next = blank(small.width * factor, small.height * factor)
    const pen = next.getContext('2d')
    pen.imageSmoothingQuality = factor < 1 ? 'medium' : 'high'
    pen.drawImage(small, 0, 0, next.width, next.height)
    if (small !== canvas) small.width = small.height = 0
    small = next
  }
  for (let step = 0; step < steps; step++) resize(0.5)
  for (let step = 1; step < steps; step++) resize(2)
  return small
}

function traceLoops(pen, loops) {
  pen.beginPath()
  for (const loop of loops) {
    // The knife rounds every corner a little.
    const count = loop.length
    for (let index = 0; index < count; index++) {
      const before = loop[(index + count - 1) % count]
      const corner = loop[index]
      const after = loop[(index + 1) % count]
      const ease = (to) => {
        const length = Math.hypot(to[0] - corner[0], to[1] - corner[1])
        const amount = Math.min(1.6, length / 2) / length
        return [corner[0] + (to[0] - corner[0]) * amount, corner[1] + (to[1] - corner[1]) * amount]
      }
      const start = ease(before)
      if (index) pen.lineTo(...start)
      else pen.moveTo(...start)
      pen.quadraticCurveTo(...corner, ...ease(after))
    }
    pen.closePath()
  }
}

// A sheet of leather with its openings, whatever its shape.
export function cutSheet(width, height, paint, density, set) {
  const plan = survey(width, height, paint, set.slack)
  const seams = set.seam === false ? [] : stitches(plan)
  const figures = arrange(plan, seams, set)
  const sheet = blank(width * density, height * density)
  const pen = sheet.getContext('2d')
  pen.scale(density, density)
  if (set.contour) {
    pen.save()
    paint(pen, set.contour)
    pen.restore()
  }
  const open = new Path2D()
  const stay = new Path2D()
  carve(open, stay, figures, seams, set.ornament)
  traceLoops(pen, plan.loops)
  pen.fillStyle = set.leather ? set.leather(pen) : ink
  pen.fill()
  pen.save()
  pen.clip()
  skin ||= hide(256)
  pen.fillStyle = pen.createPattern(skin, 'repeat')
  pen.fillRect(0, 0, width, height)
  // Light creeps around every edge of the leather.
  pen.strokeStyle = set.rim || rim
  pen.lineWidth = 2.4
  pen.stroke()
  pen.lineWidth = 0.8
  pen.stroke(open)
  pen.restore()
  const holes = blank(sheet.width, sheet.height)
  const knife = holes.getContext('2d')
  knife.scale(density, density)
  knife.fillStyle = set.shine || '#fff0c6'
  knife.fill(open)
  knife.globalCompositeOperation = 'destination-out'
  knife.fill(stay)
  knife.globalCompositeOperation = 'source-over'
  pen.save()
  pen.setTransform(1, 0, 0, 1, 0, 0)
  pen.globalCompositeOperation = 'destination-out'
  pen.drawImage(holes, 0, 0)
  if (set.sparkle !== 0) {
    // Light falls straight through an opening and is brighter there than on the cloth.
    pen.globalCompositeOperation = 'destination-over'
    pen.globalAlpha = set.sparkle || 0.6
    pen.drawImage(holes, 0, 0)
  }
  pen.restore()
  return { sheet, holes, figures, plan, inside: insideOf(plan) }
}
// The same sheet without its openings, for as long as somebody drags the stone about.
export function cutPlain(level, hollows, density) {
  const sheet = blank(sceneWidth * density, sceneHeight * density)
  const pen = sheet.getContext('2d')
  pen.scale(density, density)
  pen.fillStyle = pen.strokeStyle = ink
  paintStone(pen, level, hollows)
  return { sheet, inside: () => false }
}
// The housing of a fan sits in the leather and hides what is behind it.
const housing = ({ left, top, width, facing }) =>
  facing ? [left - (facing > 0 ? 12 : 5), top, 17, width] : [left, top - 5, width, 17]
// The way of a platform. Where it leads into the stone a slab slides over the leather.
const slot = ({ left, top, width, travel, sideways }) => {
  const [across, down] = sideways ? [travel, 0] : [0, travel]
  const [from, upper] = [left + Math.min(0, across) - 3, top + Math.min(0, down) - 1]
  return [from, upper, width + Math.abs(across) + 6, platformDepth + Math.abs(down) + 2]
}
export function cutStage(level, hollows, density, set) {
  const covered = [...(level.fans || []).map(housing), ...(level.platforms || []).map(slot)]
  const paint = (pen) => paintStone(pen, level, hollows)
  return cutSheet(sceneWidth, sceneHeight, paint, density, { ...set, covered })
}
