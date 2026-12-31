import { trace, mark, leaf, disc, flow, measure, stretch } from './pen.js'
import { letGoOnReturn } from '../scene/renew.js'

// Dyed hide in front of a lamp. A piece is painted twice: once in grey, where black means that the dye lies
// thick and white that the hide is scraped thin, and once in ink. The grey then turns into colour, so one dye
// runs by itself from the yellow of a thin place through red to nearly black where it gathers.
const { sin, cos, min, max, abs, PI } = Math
const dyes = {
  fire: ['#ffe27a', '#ffc02a', '#ff9417', '#fb6a18', '#ee4a1c', '#cf2c18', '#a31712', '#6f0c10', '#3a0708'],
  water: ['#d6fbe8', '#9df0dc', '#5fd9dc', '#2fb6dc', '#1893cf', '#0f70b6', '#0a4f93', '#07316a', '#04163a'],
}
export const inks = { fire: '#1d0604', water: '#04102a' }
export const lamp = '#fff2cc'

const channels = (color) => [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16))
function ramp(colors) {
  const stops = colors.map(channels)
  const steps = new Uint8ClampedArray(256 * 3)
  for (let depth = 0; depth < 256; depth++) {
    const place = (depth / 255) * (stops.length - 1)
    const low = min(stops.length - 2, Math.floor(place))
    for (let channel = 0; channel < 3; channel++)
      steps[depth * 3 + channel] =
        stops[low][channel] + (stops[low + 1][channel] - stops[low][channel]) * (place - low)
  }
  return steps
}
const ramps = { fire: ramp(dyes.fire), water: ramp(dyes.water) }

function blank(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = max(1, Math.ceil(width))
  canvas.height = max(1, Math.ceil(height))
  return canvas
}

let seed = 11
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
// No hide is even. Soft blots, thick and thin, on a tile that repeats without a seam.
const tile = 256
let blots
function mottle() {
  // The same blots again, should they have to be painted a second time.
  seed = 11
  const canvas = blank(tile, tile)
  const pen = canvas.getContext('2d')
  pen.fillStyle = '#808080'
  pen.fillRect(0, 0, tile, tile)
  for (let spot = 0; spot < 420; spot++) {
    const [left, top, radius] = [random() * tile, random() * tile, 5 + random() ** 2 * 34]
    const tone = random() > 0.5 ? '255,255,255' : '0,0,0'
    // What leaves the tile on one side comes in on the other.
    for (const across of [left - tile, left, left + tile])
      for (const down of [top - tile, top, top + tile]) {
        const blot = pen.createRadialGradient(across, down, 0, across, down, radius)
        blot.addColorStop(0, `rgba(${tone},0.3)`)
        blot.addColorStop(0.6, `rgba(${tone},0.14)`)
        blot.addColorStop(1, `rgba(${tone},0)`)
        pen.fillStyle = blot
        pen.fillRect(across - radius, down - radius, radius * 2, radius * 2)
      }
  }
  return canvas
}
letGoOnReturn(() => (blots = null))

// Records a drawing as steps, so that it can be painted at any size. `tools` is what a drawing works with.
// With `only` a step is kept for large figures ('fine') or for small ones ('plain').
export function piece(pin, draw) {
  const steps = []
  const box = [Infinity, Infinity, -Infinity, -Infinity]
  const path = (points) => {
    for (const [left, top] of points) {
      box[0] = min(box[0], left)
      box[1] = min(box[1], top)
      box[2] = max(box[2], left)
      box[3] = max(box[3], top)
    }
    return trace(new Path2D(), points)
  }
  const ink = (points, only) => steps.push({ kind: 'ink', path: path(points), only })
  const tools = {
    // A sheet of hide with its contour. The density of the dye runs from `depth` at one place to `to` at
    // another, along the spine if there is one. `pool` tells how much of it gathers at the edge, and `other`
    // takes the dye of the friend.
    hide(shape, look = {}, only) {
      const { depth = 0.5, to = depth, pool = 1, other } = look
      const { from = shape.spine?.[0], end = shape.spine?.at(-1) } = look
      const inked = shape.strokes.filter((stroke) => stroke.weight)
      const marks = inked.map(({ line, weight, side, tip }) => path(mark(line, weight, side, { tip })))
      steps.push({ kind: 'hide', path: path(shape.edge), marks, depth, to, from, end, pool, other, only })
    },
    // Dye that has soaked in deeper (amount above 0), or hide that was scraped thinner (below 0).
    soak: (left, top, radius, amount) => steps.push({ kind: 'soak', left, top, radius, amount }),
    ink: (text, weight, only, look) => ink(mark(flow(text), weight, 0, look), only),
    black: (shape, only) => ink(shape.edge, only),
    cut: (shape, only) => steps.push({ kind: 'cut', path: path(shape.edge), only }),
    // Openings along a line, one behind the other, that shrink toward its end.
    row(text, count, [first, last], [wide, narrow], turn, only) {
      const line = flow(text)
      const { shares, heading } = measure(line)
      for (let index = 0; index < count; index++) {
        const share = index / (count - 1)
        const at = shares.findIndex((passed) => passed >= share * 0.999)
        const [size, width] = [first + (last - first) * share, wide + (narrow - wide) * share]
        const [along, aside] = [cos(heading[at] + turn), sin(heading[at] + turn)]
        const spine = [
          [-0.5, 0],
          [0, 0.16],
          [0.5, -0.1],
        ].map(([ahead, over]) => [
          line[at][0] + size * (along * ahead - aside * over),
          line[at][1] + size * (aside * ahead + along * over),
        ])
        tools.cut(leaf(spine, width, { root: 0, peak: 0.42, sharp: 0.9 }), only)
      }
    },
    // The pale underside between two lines, with plates like those of a lizard.
    belly(outside, inside, count, depth) {
      const edges = [flow(outside), flow(inside)]
      const strokes = [{ line: edges[1], weight: 0.6, side: 0 }]
      tools.hide({ edge: [...edges[0], ...edges[1].slice().reverse()], strokes }, { depth, pool: 0.5 })
      const [near, far] = edges.map((edge) => stretch(edge, 0, 1, count + 2))
      for (let index = 1; index <= count; index++) {
        const [start, stop, next] = [near[index], far[index], near[index + 1]]
        const bow = [0, 1].map((axis) => (start[axis] + stop[axis]) / 2 + (next[axis] - start[axis]) * 0.16)
        tools.ink([start, bow, stop], 0.42, 'fine')
      }
    },
    // Fine parallel strokes of the pen that lean out from a line, longest in its middle.
    hatch(text, length, turn, gap = 0.62) {
      const line = flow(text)
      const { shares, heading, total } = measure(line)
      const count = Math.floor(total / gap)
      for (let index = 1; index < count; index++) {
        const at = shares.findIndex((passed) => passed >= index / count)
        const reach = length * sin((PI * index) / count) ** 0.7 * (0.8 + 0.4 * random())
        const angle = heading[at] + turn
        const out = (lean, share) => [
          line[at][0] + cos(angle - lean) * reach * share,
          line[at][1] + sin(angle - lean) * reach * share,
        ]
        tools.ink([line[at], out(0.16, 0.5), out(0, 1)], 0.16, 'fine', { peak: 0.25 })
      }
    },
    // A tooth is bare hide without any dye.
    tooth(text, width) {
      const look = { root: 1, peak: 0.12, sharp: 0.9 }
      tools.black(leaf(text, width + 0.7, look))
      tools.cut(leaf(text, width, look))
    },
    // Where two pieces are tied together: a disc and a knot of gut string. In a small figure a ring is
    // enough, but the pin in the colour of the friend always shows.
    pin(left, top, radius, look = { depth: 0.74, pool: 1.2 }) {
      tools.hide(disc(left, top, radius, radius * 0.3), look, look.other ? null : 'fine')
      const strand = (width, ...places) => {
        const spine = places.map(([along, aside]) => [
          left + radius * (along * 0.82 - aside * 0.57),
          top + radius * (along * 0.57 + aside * 0.82),
        ])
        tools.black(leaf(spine, radius * (width + 0.2), { root: 0.9, sharp: 0.5 }), 'fine')
        const gut = leaf(spine, radius * width, { root: 0.9, sharp: 0.5, weight: 0 })
        tools.hide(gut, { depth: 0.06, pool: 0.3 }, 'fine')
      }
      strand(0.3, [-0.66, 0.1], [-0.2, -0.16], [0.2, 0.16], [0.66, -0.1])
      strand(0.26, [-0.18, 0.42], [0.16, 0.1], [0.2, -0.44])
      if (radius < 1.5 || look.other) return
      tools.black(disc(left, top, radius * 0.8), 'plain')
      tools.hide(disc(left, top, radius * 0.4), { depth: 0.34, pool: 0 }, 'plain')
    },
  }
  draw(tools)
  return { pin, steps, box }
}

const grey = (depth, other) => {
  const light = Math.round(255 * (1 - depth))
  // The other dye is marked by a grey without its green and blue.
  return other ? `rgb(${light} 0 0)` : `rgb(${light} ${light} ${light})`
}
function within(pen, mode, work) {
  pen.save()
  pen.globalCompositeOperation = mode
  work()
  pen.restore()
}

// Paints a piece at `scale` pixels for one unit. `fine` keeps the thin lines and small openings, which would
// be noise in a small figure. `shade` dyes the whole piece deeper.
export function bake({ steps, box }, scale, dye, fine, shade = 0) {
  const [left, top, right, foot] = box
  const sheet = blank((right - left) * scale + 2, (foot - top) * scale + 2)
  const layer = (canvas) => {
    const pen = canvas.getContext('2d', { willReadFrequently: true })
    pen.setTransform(scale, 0, 0, scale, 1 - left * scale, 1 - top * scale)
    pen.lineJoin = pen.lineCap = 'round'
    return pen
  }
  const [tone, line, hole] = [0, 1, 2].map(() => layer(blank(sheet.width, sheet.height)))
  line.fillStyle = inks[dye]
  hole.fillStyle = lamp
  // The dye gathers along every edge. In a small figure nobody sees the steps in which it grows darker, so there half
  // of them are enough.
  const [slimmer, darker] = fine ? [0.74, 0.03] : [0.55, 0.065]
  const gather = (path, strength) => {
    tone.strokeStyle = '#000'
    for (let width = 3.6; width > 0.3; width *= slimmer) {
      tone.globalAlpha = strength * darker * (1 + 1 / width)
      tone.lineWidth = width
      tone.stroke(path)
    }
  }
  for (const step of steps) {
    if (step.only && (step.only === 'fine') !== fine) continue
    if (step.kind === 'hide') {
      // A hide covers what was drawn below it.
      for (const pen of [line, hole]) within(pen, 'destination-out', () => pen.fill(step.path))
      for (const stroke of step.marks) line.fill(stroke)
      within(tone, 'source-over', () => {
        tone.fillStyle = grey(step.depth, step.other)
        if (step.from) {
          const fade = tone.createLinearGradient(...step.from, ...step.end)
          fade.addColorStop(0, grey(step.depth, step.other))
          fade.addColorStop(1, grey(step.to, step.other))
          tone.fillStyle = fade
        }
        tone.fill(step.path)
        tone.clip(step.path)
        gather(step.path, step.pool)
      })
    } else if (step.kind === 'soak') {
      within(tone, 'source-atop', () => {
        const place = [step.left, step.top]
        const spread = tone.createRadialGradient(...place, 0, ...place, step.radius)
        const tint = step.amount > 0 ? '0,0,0' : '255,255,255'
        for (const [stop, share] of [
          [0, 1],
          [0.35, 0.8],
          [0.7, 0.28],
          [1, 0],
        ])
          spread.addColorStop(stop, `rgba(${tint},${abs(step.amount) * share})`)
        tone.fillStyle = spread
        tone.fillRect(left, top, right - left, foot - top)
      })
    } else if (step.kind === 'ink') line.fill(step.path)
    else {
      within(line, 'destination-out', () => line.fill(step.path))
      hole.fill(step.path)
      within(tone, 'source-atop', () => gather(step.path, 0.8))
    }
  }
  // The ink bleeds a little into the hide.
  if (fine)
    within(tone, 'source-atop', () => {
      const small = blank(sheet.width / (scale * 0.4), sheet.height / (scale * 0.4))
      const soft = small.getContext('2d')
      soft.imageSmoothingQuality = tone.imageSmoothingQuality = 'high'
      soft.drawImage(line.canvas, 0, 0, small.width, small.height)
      tone.resetTransform()
      tone.globalAlpha = 0.34
      tone.drawImage(small, 0, 0, sheet.width, sheet.height)
    })
  within(tone, 'source-atop', () => {
    tone.fillStyle = `rgba(0,0,0,${shade})`
    tone.fillRect(left, top, right - left, foot - top)
  })
  // Blots change the tone but not the shape, so the shape is kept and cut out again.
  const shape = blank(sheet.width, sheet.height)
  shape.getContext('2d').drawImage(tone.canvas, 0, 0)
  blots ||= mottle()
  for (const [size, alpha, turn, squeeze] of [
    [0.17, 0.75, 0.4, 1],
    [0.05, 0.4, 1.9, 0.4],
  ])
    within(tone, 'soft-light', () => {
      tone.fillStyle = tone.createPattern(blots, 'repeat')
      tone.rotate(turn)
      tone.scale(size, size * squeeze)
      tone.globalAlpha = alpha
      tone.fillRect(-4000, -8000, 8000, 16000)
    })
  within(tone, 'destination-in', () => {
    tone.resetTransform()
    tone.drawImage(shape, 0, 0)
  })
  const image = tone.getImageData(0, 0, sheet.width, sheet.height)
  const { data } = image
  const [own, other] = dye === 'fire' ? [ramps.fire, ramps.water] : [ramps.water, ramps.fire]
  for (let cell = 0; cell < data.length; cell += 4) {
    if (!data[cell + 3]) continue
    const light = data[cell]
    const depth = (255 - light) * 3
    const share = light ? data[cell + 1] / light : 1
    for (let channel = 0; channel < 3; channel++)
      data[cell + channel] = own[depth + channel] * share + other[depth + channel] * (1 - share)
  }
  const color = sheet.getContext('2d')
  color.putImageData(image, 0, 0)
  color.drawImage(hole.canvas, 0, 0)
  color.drawImage(line.canvas, 0, 0)
  const [width, height] = [sheet.width / scale, sheet.height / scale]
  return { sheet, left: left - 1 / scale, top: top - 1 / scale, width, height }
}
