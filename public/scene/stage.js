import { sceneWidth, sceneHeight, survey, paintStone, insideOf } from './outline.js'
import { stitches, arrange, carve } from '../ornament/ornament.js'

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
  for (let spot = 0; spot < 260; spot++) {
    const [left, top, radius] = [random() * size, random() * size, 3 + random() * 26]
    const warm = random() > 0.45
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
        shade.addColorStop(0, warm ? '#8a3c1430' : '#00000030')
        shade.addColorStop(1, '#0000')
        pen.fillStyle = shade
        pen.fillRect(left + across - radius, top + down - radius, radius * 2, radius * 2)
      }
  }
  for (let pore = 0; pore < 1500; pore++) {
    pen.fillStyle = random() > 0.5 ? '#b3541c22' : '#0000002c'
    pen.fillRect(random() * size, random() * size, 1 + random(), 1 + random())
  }
  return canvas
}
let cloth, skin

// The colour of the lamp behind the cloth. Every branch of the tree has its own hour.
const lampAt = [sceneWidth / 2, sceneHeight * 0.52]
const usual = { small: 'lozenge', row: 'flower', block: 'sun', great: 'medallion' }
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
    shine: '#fff0c6',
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
    shine: '#fff0dc',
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
    shine: '#ffeede',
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
    shine: '#fff0c0',
  },
].map((mood) => ({ carried: 0.8, penumbra: 0.5, ornament: usual, ...mood }))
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
// Scenery that stands far from the cloth: large, soft and only a little darker than the light itself.
export function backScene(pen, density, set, level) {
  const far = blank(sceneWidth / 2, sceneHeight / 2)
  const brush = far.getContext('2d')
  brush.scale(0.5, 0.5)
  brush.fillStyle = set.far
  brush.beginPath()
  const ground = 640
  const dome = (left, width, base) => {
    brush.moveTo(left - width / 2, base)
    brush.bezierCurveTo(
      left - width / 2,
      base - width * 0.62,
      left - width * 0.12,
      base - width * 0.6,
      left,
      base - width * 0.8,
    )
    brush.bezierCurveTo(
      left + width * 0.12,
      base - width * 0.6,
      left + width / 2,
      base - width * 0.62,
      left + width / 2,
      base,
    )
    brush.closePath()
  }
  const minaret = (left, base, tall) => {
    brush.rect(left - 6, base - tall, 12, tall)
    brush.rect(left - 11, base - tall * 0.72, 22, 7)
    brush.moveTo(left - 9, base - tall)
    brush.lineTo(left, base - tall - 52)
    brush.lineTo(left + 9, base - tall)
    brush.closePath()
  }
  const cypress = (left, base, tall) => {
    brush.moveTo(left, base - tall)
    brush.bezierCurveTo(left + tall * 0.2, base - tall * 0.5, left + tall * 0.17, base - 6, left, base)
    brush.bezierCurveTo(left - tall * 0.17, base - 6, left - tall * 0.2, base - tall * 0.5, left, base - tall)
  }
  brush.rect(0, ground, sceneWidth, 60)
  brush.rect(330, 430, 540, 230)
  dome(600, 330, 432)
  for (const [left, width, base] of [
    [385, 120, 470],
    [815, 120, 470],
    [470, 90, 432],
    [730, 90, 432],
  ])
    dome(left, width, base)
  for (const [left, tall] of [
    [300, 430],
    [900, 430],
    [240, 330],
    [960, 330],
  ])
    minaret(left, ground, tall)
  for (const [left, tall] of [
    [60, 250],
    [120, 330],
    [180, 210],
    [1030, 220],
    [1085, 330],
    [1150, 260],
  ])
    cypress(left, ground + 10, tall)
  brush.fill()
  brush.globalCompositeOperation = 'destination-out'
  brush.beginPath()
  for (const left of [420, 480, 540, 600, 660, 720, 780]) {
    brush.moveTo(left - 13, 640)
    brush.lineTo(left - 13, 560)
    brush.quadraticCurveTo(left - 13, 540, left, 530)
    brush.quadraticCurveTo(left + 13, 540, left + 13, 560)
    brush.lineTo(left + 13, 640)
    brush.closePath()
  }
  for (const left of [510, 555, 600, 645, 690]) {
    brush.moveTo(left + 9, 390)
    brush.arc(left, 390, 9, 0, 7)
  }
  brush.globalAlpha = 0.7
  brush.fill()
  pen.save()
  pen.globalAlpha = 0.34
  pen.drawImage(soften(far, 2), 0, 0, sceneWidth, sceneHeight)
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
  const figures = arrange(plan, seams, set.largest)
  const sheet = blank(width * density, height * density)
  const pen = sheet.getContext('2d')
  pen.scale(density, density)
  if (set.contour) {
    pen.save()
    paint(pen, set.contour)
    pen.restore()
  }
  traceLoops(pen, plan.loops)
  pen.fillStyle = set.leather ? set.leather(pen) : ink
  pen.fill()
  pen.save()
  pen.clip()
  skin ||= hide(256)
  pen.fillStyle = pen.createPattern(skin, 'repeat')
  pen.fillRect(0, 0, width, height)
  // Light creeps around the edge of the leather.
  pen.lineWidth = 2.4
  pen.strokeStyle = set.rim || rim
  pen.stroke()
  pen.restore()
  const holes = blank(sheet.width, sheet.height)
  const knife = holes.getContext('2d')
  knife.scale(density, density)
  knife.fillStyle = knife.strokeStyle = set.shine || '#fff0c6'
  carve(knife, figures, set.ornament)
  knife.lineWidth = 1.7
  knife.lineCap = 'round'
  knife.setLineDash([6.2, 4.4])
  knife.beginPath()
  for (const seam of seams)
    seam.forEach(([left, top], index) => (index ? knife.lineTo(left, top) : knife.moveTo(left, top)))
  knife.stroke()
  pen.save()
  pen.setTransform(1, 0, 0, 1, 0, 0)
  pen.globalCompositeOperation = 'destination-out'
  pen.drawImage(holes, 0, 0)
  if (set.sparkle !== 0) {
    // Light falls straight through an opening and is brighter there than on the cloth.
    pen.globalCompositeOperation = 'destination-over'
    pen.globalAlpha = set.sparkle || 0.4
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
export const cutStage = (level, hollows, density, set) =>
  cutSheet(sceneWidth, sceneHeight, (pen) => paintStone(pen, level, hollows), density, set)
