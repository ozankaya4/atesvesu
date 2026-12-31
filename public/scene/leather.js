// The craft of the shadow theatre. Black hide keeps the light of the lamp out, its openings let it through, and
// dyed hide lets it through in one colour. Every piece is cut once and then only placed.
import { letGoOnReturn } from './renew.js'

export const ink = '#140a08'
export const rim = '#6d2f10'
export const lamp = '#ffe9b8'
export const full = Math.PI * 2

// Pixels per unit of the scene. The pieces on the bench are cut for it.
export const grid = { density: 2 }

export function blank(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(width))
  canvas.height = Math.max(1, Math.ceil(height))
  return canvas
}
const shapes = new Map()
// SVG path data becomes a path once and is then reused.
export function shape(data) {
  if (typeof data !== 'string') return data
  let path = shapes.get(data)
  if (!path) shapes.set(data, (path = new Path2D(data)))
  return path
}
const channels = (color) => [1, 3, 5].map((place) => parseInt(color.slice(place, place + 2), 16))
export function mix(one, other, amount) {
  const [from, to] = [channels(one), channels(other)]
  const parts = from.map((value, place) => Math.round(value + (to[place] - value) * amount))
  return '#' + parts.map((value) => value.toString(16).padStart(2, '0')).join('')
}
export const lit = (color) => mix(color, '#fff6d8', 0.55)
// Hide with a stronger light behind it is brighter, but it keeps its colour, since the colour says what belongs to what.
const awake = (color) => mix(color, '#fff6d8', 0.26)

// Small outlines, added to the path that is being drawn.
export const circle = (brush, left, top, radius) => {
  brush.moveTo(left + radius, top)
  brush.arc(left, top, radius, 0, full)
}
export const lozenge = (brush, left, top, across, down, waist = 0.3) => {
  brush.moveTo(left - across, top)
  brush.quadraticCurveTo(left - across * waist, top - down * waist, left, top - down)
  brush.quadraticCurveTo(left + across * waist, top - down * waist, left + across, top)
  brush.quadraticCurveTo(left + across * waist, top + down * waist, left, top + down)
  brush.quadraticCurveTo(left - across * waist, top + down * waist, left - across, top)
}
export const petal = (brush, angle, near, far, width) => {
  const [across, down] = [Math.cos(angle), Math.sin(angle)]
  const middle = near + (far - near) * 0.6
  const at = (along, aside) => [along * across - aside * down, along * down + aside * across]
  brush.moveTo(...at(near, 0))
  brush.quadraticCurveTo(...at(middle, -width), ...at(far, 0))
  brush.quadraticCurveTo(...at(middle, width), ...at(near, 0))
}
export function polygon(brush, points) {
  points.forEach(([left, top], index) => (index ? brush.lineTo(left, top) : brush.moveTo(left, top)))
  brush.closePath()
}
export function outlined(trace) {
  const path = new Path2D()
  trace(path)
  return path
}
export const plate = (left, top, width, height, radius = 0) =>
  outlined((path) => path.roundRect(left, top, width, height, radius))

// Stains, pores and the strokes of the scraper, as tiles that repeat without a seam. The same numbers every time,
// so nothing changes on a restart.
let seed = 7
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
function skin(size, { spots, largest, strokes, long, pores, dark, light }) {
  const canvas = blank(size, size)
  const pen = canvas.getContext('2d')
  const everywhere = (paint) => {
    for (const across of [-size, 0, size]) for (const down of [-size, 0, size]) paint(across, down)
  }
  for (let spot = 0; spot < spots; spot++) {
    const [left, top, radius] = [random() * size, random() * size, largest * (0.25 + 0.75 * random())]
    const color = random() > 0.45 ? light : dark
    everywhere((across, down) => {
      const blot = pen.createRadialGradient(left + across, top + down, 0, left + across, top + down, radius)
      blot.addColorStop(0, color)
      blot.addColorStop(1, color.slice(0, 7) + '00')
      pen.fillStyle = blot
      pen.fillRect(left + across - radius, top + down - radius, radius * 2, radius * 2)
    })
  }
  pen.lineCap = 'round'
  for (let stroke = 0; stroke < strokes; stroke++) {
    const [left, top, reach] = [random() * size, random() * size, long * (0.3 + 0.7 * random())]
    const slope = -0.55 + 0.16 * random()
    pen.strokeStyle = random() > 0.5 ? light : dark
    pen.globalAlpha = 0.25 + 0.5 * random()
    pen.lineWidth = 0.8 + 1.2 * random()
    everywhere((across, down) => {
      pen.beginPath()
      pen.moveTo(left + across, top + down)
      pen.lineTo(left + across + reach, top + down + reach * slope)
      pen.stroke()
    })
  }
  pen.globalAlpha = 1
  for (let pore = 0; pore < pores; pore++) {
    pen.fillStyle = random() > 0.5 ? light : dark
    pen.fillRect(random() * size, random() * size, 1 + random(), 1 + random())
  }
  return canvas
}
const skins = {
  black: { spots: 260, largest: 28, strokes: 0, long: 0, pores: 1500, dark: '#00000030', light: '#8a3c1430' },
  dyed: { spots: 34, largest: 30, strokes: 260, long: 34, pores: 0, dark: '#2a080030', light: '#fff2c034' },
}
let tiles = {}
letGoOnReturn(() => (tiles = {}))
const texture = (pen, kind) =>
  pen.createPattern((tiles[kind] ||= skin(kind === 'black' ? 256 : 160, skins[kind])), 'repeat')
function rub(pen, kind) {
  pen.save()
  pen.setTransform(1, 0, 0, 1, 0, 0)
  pen.fillStyle = texture(pen, kind)
  pen.fillRect(0, 0, pen.canvas.width, pen.canvas.height)
  pen.restore()
}

// A sheet of black hide with a soft shadow around it, because it does not lie quite flat on the cloth.
export function hide(pen, outline, shadow = 5) {
  const path = shape(outline)
  pen.save()
  pen.lineJoin = 'round'
  pen.fillStyle = ink
  pen.shadowColor = ink + '70'
  pen.shadowBlur = shadow * grid.density
  pen.fill(path)
  pen.shadowColor = 'transparent'
  pen.clip(path)
  rub(pen, 'black')
  // Light creeps around the edge.
  pen.lineWidth = 2
  pen.strokeStyle = rim
  pen.stroke(path)
  pen.restore()
}
// Dyed hide behind an opening: the middle glows, the dye gathers at the edge and is never quite even.
export function stain(pen, outline, color, bright = false, edge = 1.6) {
  const path = shape(outline)
  pen.save()
  pen.clip(path)
  pen.fillStyle = bright ? awake(color) : color
  pen.fill(path)
  rub(pen, 'dyed')
  pen.lineJoin = 'round'
  pen.globalAlpha = bright ? 0.1 : 0.2
  pen.strokeStyle = mix(color, ink, 0.6)
  for (const wide of [0.8, 1.7, 2.7, 4]) {
    pen.lineWidth = edge * wide
    pen.stroke(path)
  }
  pen.restore()
}
// An opening through which one sees the cloth. It is a little brighter there, since nothing dims the light.
export function pierce(pen, outline, light = 0.4) {
  const path = shape(outline)
  pen.save()
  pen.globalCompositeOperation = 'destination-out'
  pen.fill(path)
  pen.globalCompositeOperation = 'source-over'
  pen.globalAlpha = light
  pen.fillStyle = lamp
  pen.fill(path)
  pen.restore()
}

// Finished pieces. The corner of a picture stands for the point (left, top) of the piece.
const bench = new Map()
export function piece(name, left, top, width, height, paint) {
  let made = bench.get(name)
  if (!made) {
    const sheet = blank(width * grid.density, height * grid.density)
    const pen = sheet.getContext('2d')
    pen.scale(grid.density, grid.density)
    pen.translate(-left, -top)
    pen.lineCap = pen.lineJoin = 'round'
    paint(pen)
    bench.set(
      name,
      (made = { sheet, left, top, width: sheet.width / grid.density, height: sheet.height / grid.density }),
    )
  }
  return made
}
export function put(
  brush,
  { sheet, left, top, width, height },
  across = 0,
  down = 0,
  angle = 0,
  stretch = 1,
) {
  if (!angle && stretch === 1) return brush.drawImage(sheet, left + across, top + down, width, height)
  brush.save()
  brush.translate(across, down)
  brush.rotate(angle)
  brush.scale(stretch, 1)
  brush.drawImage(sheet, left, top, width, height)
  brush.restore()
}
// Older Safari holds on to the memory of canvases that are merely dropped.
export function clearBench() {
  for (const { sheet } of bench.values()) sheet.width = sheet.height = 0
  bench.clear()
}
letGoOnReturn(clearBench)

// Light on the cloth: bright in its middle, coloured at its rim, without an end one could see.
export function glow(brush, left, top, size, core, edge, strength = 1) {
  const name = 'glow ' + core + edge
  let halo = bench.get(name)
  if (!halo) {
    // It has no detail, so one small picture serves for every size.
    const sheet = blank(192, 192)
    const pen = sheet.getContext('2d')
    const light = pen.createRadialGradient(96, 96, 0, 96, 96, 96)
    for (let step = 0; step <= 16; step++) {
      const reach = step / 16
      const amount = Math.round(255 * (1 - reach) ** 2 * (1 + 2 * reach))
      light.addColorStop(
        reach,
        mix(core, edge, Math.min(1, reach * 1.6)) + amount.toString(16).padStart(2, '0'),
      )
    }
    pen.fillStyle = light
    pen.fillRect(0, 0, 192, 192)
    bench.set(name, (halo = { sheet }))
  }
  const before = brush.globalAlpha
  brush.globalAlpha = before * Math.min(1, strength)
  brush.drawImage(halo.sheet, left - size, top - size, 2 * size, 2 * size)
  brush.globalAlpha = before
}
