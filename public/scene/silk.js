import { piece, put, circle } from './leather.js'
import { basinDepth } from './outline.js'

// Lava, water and poison are strips of dyed silk. Stagehands pull them back and forth, one behind the other,
// and whoever wades stands between the strips.
export const dyes = [
  {
    back: '#ffb02e',
    mid: '#f4511e',
    front: '#b41a12',
    line: '#4a0a06',
    shine: '#ffe08a',
    light: '#ff7a24',
    core: '#ffd27a',
  },
  {
    back: '#7fe3ea',
    mid: '#1d9fd0',
    front: '#0c56a5',
    line: '#04173a',
    shine: '#e9fffb',
    light: '#2fb4e8',
    core: '#d2f4f6',
  },
  {
    back: '#e3f26a',
    mid: '#8fc92f',
    front: '#3f7d1c',
    line: '#13290a',
    shine: '#fbffc4',
    light: '#a6de2e',
    core: '#eefa9a',
  },
]
// One wave of the upper edge, from (0, 0) to (1, 0) and 1 high. Each strip has two kinds of them.
const crests = [
  [
    // A tall tongue of fire with a small one in its lee, and one that licks up alone.
    'M0 0C.1 -.2 .05 -.7 .34 -1C.3 -.55 .52 -.5 .56 -.2C.66 -.3 .62 -.55 .8 -.62C.76 -.3 .94 -.2 1 0',
    'M0 0C.2 -.12 .3 -.3 .3 -.52C.46 -.42 .4 -.72 .66 -1C.62 -.62 .86 -.42 1 0',
  ],
  [
    // A breaker that curls over, and a swell that does not break.
    'M0 0C.3 0 .3 -1 .62 -1C.86 -1 .9 -.45 .7 -.36C.78 -.62 .6 -.7 .56 -.42C.53 -.1 .8 0 1 0',
    'M0 0C.26 0 .34 -.86 .6 -.86C.78 -.86 .74 -.3 1 0',
  ],
  [
    // Thick ooze, once as a lump that sinks and once as a slow back.
    'M0 0C.16 0 .16 -.62 .36 -.62C.56 -.62 .52 -.1 .68 -.1C.8 -.1 .86 0 1 0',
    'M0 0C.2 0 .24 -.5 .52 -.5C.8 -.5 .8 0 1 0',
  ],
]
const periods = [30, 34, 46]
const tallness = { back: 10.5, mid: 8.5, front: 7 }
// Width, height and kind of the waves of a strip. No two that follow each other are alike, and here and there one
// lies low, as it does when cloth is pulled along by hand.
const rhythm = [
  [1.15, 1.18, 0],
  [0.8, 0.62, 1],
  [1, 0.95, 0],
  [1.3, 1.32, 0],
  [0.7, 0.42, 1],
  [0.85, 0.82, 1],
  [1.25, 1.08, 0],
  [0.95, 0.5, 1],
]
const begins = { back: 0, mid: 3, front: 6 }
function strip(role, layer, dark) {
  const period = periods[role]
  const length = period * rhythm.length
  return piece('silk ' + role + layer + dark, 0, -20, length, 66, (pen) => {
    const look = dyes[role]
    const edge = new Path2D()
    const slits = new Path2D()
    let left = 0
    for (const place of rhythm.keys()) {
      const [wide, tall, kind] = rhythm[(place + begins[layer]) % rhythm.length]
      const span = wide * period
      // The last wave runs on into the first one where the strip is repeated.
      for (const across of [left - length, left, left + length])
        edge.addPath(
          new Path2D(crests[role][kind]),
          new DOMMatrix([span, 0, 0, tall * tallness[layer], across, 0]),
        )
      // Slits under the crest, long next to short.
      for (const [middle, half, depth] of [
        [0.3, 7 * wide, 4.6],
        [0.74, 3.6 * tall, 6.4],
      ]) {
        const spot = left + middle * span
        slits.moveTo(spot - half, depth)
        slits.quadraticCurveTo(spot, depth - 3, spot + half, depth)
        slits.quadraticCurveTo(spot, depth - 0.9, spot - half, depth)
      }
      left += span
    }
    const body = new Path2D(edge)
    body.rect(-period, -0.4, length + 2 * period, 70)
    pen.fillStyle = dark ? look.line : look[layer]
    pen.fill(body)
    if (dark) return
    // Threads of the silk.
    pen.save()
    pen.clip(body)
    pen.globalAlpha = 0.16
    pen.fillStyle = look.shine
    for (let thread = -18; thread < 46; thread += 2.2) pen.fillRect(-period, thread, length + 2 * period, 0.6)
    pen.restore()
    pen.lineWidth = layer === 'front' ? 2 : 1.6
    pen.strokeStyle = look.line
    pen.stroke(edge)
    if (layer === 'back') return
    pen.fillStyle = layer === 'front' ? look.mid : look.shine
    pen.fill(slits)
  })
}
function row(brush, { left, width, top, role }, layer, dark, drift, lift) {
  const cloth = strip(role, layer, dark)
  const length = periods[role] * rhythm.length
  // Pools side by side show different stretches of the strip.
  const shift = (((drift + left * 1.7) % length) + length) % length
  for (let place = -shift; place < width; place += length) put(brush, cloth, left + place, top + lift)
}
// The strips are gathered at both ends of the pool, so no wave is cut off in the open. A darker strip that shows all
// around is the fold.
function gathered(brush, { left, top, width, depth = basinDepth }, paint) {
  const bend = Math.min(13, width / 3)
  const foot = Math.min(9, width / 2)
  for (const fold of [0, 1.4]) {
    const [start, end, base] = [left + fold, left + width - fold, top + depth - fold]
    brush.save()
    brush.beginPath()
    brush.moveTo(start, top + 2 + fold)
    brush.quadraticCurveTo(start + bend * 0.35, top - 9 + fold, start + bend, top - 19)
    brush.lineTo(end - bend, top - 19)
    brush.quadraticCurveTo(end - bend * 0.35, top - 9 + fold, end, top + 2 + fold)
    brush.lineTo(end, base - foot)
    brush.quadraticCurveTo(end, base, end - foot, base)
    brush.lineTo(start + foot, base)
    brush.quadraticCurveTo(start, base, start, base - foot)
    brush.closePath()
    brush.clip()
    paint(!fold)
    brush.restore()
  }
}
const pull = (time, pace, phase) => Math.sin(time * pace + phase)
export function silkBehind(brush, pool, time) {
  gathered(brush, pool, (dark) => {
    row(brush, pool, 'back', dark, 9 * pull(time, 0.9, 0) + time * 5, -1.5 + pull(time, 1.7, 0))
    row(brush, pool, 'mid', dark, 14 + 11 * pull(time, 0.8, 2) - time * 7, 2.5 + pull(time, 1.4, 1))
  })
  if (pool.role === 2) bubbles(brush, pool, time)
}
export function silkBefore(brush, pool, time) {
  gathered(brush, pool, (dark) =>
    row(brush, pool, 'front', dark, 5 + 12 * pull(time, 0.7, 4) + time * 9, 7.5 + 0.8 * pull(time, 1.9, 3)),
  )
}
// Poison boils: bubbles swell out of the ooze, hang for a moment and burst.
function bubbles(brush, { left, top, width }, time) {
  const count = Math.max(2, Math.round(width / 34))
  for (let place = 0; place < count; place++) {
    const age = (time * (0.34 + (place % 3) * 0.07) + place * 0.619) % 1
    const spot =
      left +
      ((place + 0.5 + 0.3 * Math.sin(place * 5 + Math.floor(time * 0.34 + place * 0.619))) * width) / count
    const size = (3.2 + ((place * 7) % 4)) * Math.min(1, age * 2.4)
    if (age > 0.93) continue
    brush.save()
    brush.translate(spot, top - 2 - 8 * age - size * 0.5)
    brush.scale(size / 7, size / 7)
    put(brush, bubble())
    brush.restore()
  }
}
const bubble = () =>
  piece('bubble', -9, -9, 18, 18, (pen) => {
    const { line, back, shine } = dyes[2]
    pen.beginPath()
    circle(pen, 0, 0, 7)
    pen.fillStyle = back
    pen.fill()
    pen.lineWidth = 1.8
    pen.strokeStyle = line
    pen.stroke()
    pen.beginPath()
    pen.moveTo(-4, -0.6)
    pen.quadraticCurveTo(-3.4, -4.4, 1.2, -4.4)
    pen.quadraticCurveTo(-1.8, -3, -4, -0.6)
    pen.fillStyle = shine
    pen.fill()
  })

// The light a pool throws on the cloth above it.
export function silkLight(brush, { left, top, width, role }) {
  const { core, light } = dyes[role]
  const halo = piece('pool light ' + role, -60, -60, 120, 80, (pen) => {
    const shade = pen.createRadialGradient(0, 0, 0, 0, 0, 58)
    shade.addColorStop(0, core + 'bb')
    shade.addColorStop(0.5, light + '44')
    shade.addColorStop(1, light + '00')
    pen.fillStyle = shade
    pen.fillRect(-60, -60, 120, 80)
  })
  brush.drawImage(halo.sheet, left - 14, top - 33, width + 28, 45)
}

// Scraps of silk fly up where somebody drops into a pool or climbs out of it.
const scraps = [
  'M0 6 C-5 4 -5 -1 -1 -7 C-1 -3 2 -3 3 -5 C6 0 5 5 0 6Z',
  'M0 6 C-5 6 -5 0 0 -7 C5 0 5 6 0 6Z',
  'M0 4 C-5 4 -5 -4 0 -4 C5 -4 5 4 0 4Z',
]
export const scrap = (role, layer) =>
  piece('scrap ' + role + layer, -9, -10, 18, 20, (pen) => {
    const look = dyes[role]
    const outline = new Path2D(scraps[role])
    pen.fillStyle = look[layer]
    pen.fill(outline)
    pen.lineWidth = 1.5
    pen.strokeStyle = look.line
    pen.stroke(outline)
  })
export function splash(brush, { left, top, role, born, out }, time) {
  const age = (time - born) / 0.5
  if (age < 0 || age >= 1) return
  const force = out ? 0.7 : 1
  brush.save()
  brush.globalAlpha = 1 - age ** 3
  for (let place = 0; place < 14; place++) {
    const side = place % 2 ? 1 : -1
    const reach = side * (4 + age * (13 + ((place * 11) % 34)) * force)
    const lift = age * (age * 104 - force * (74 + ((place * 17) % 47)))
    if (lift > 5) continue
    const size = (0.55 + ((place * 5) % 4) * 0.16) * (1 - age * 0.55)
    brush.save()
    brush.translate(left + reach, top - 3 + lift)
    brush.rotate(side * (0.4 + age * 2.6) + place)
    brush.scale(size, size)
    put(brush, scrap(role, place % 3 ? 'mid' : 'back'))
    brush.restore()
  }
  brush.restore()
}
// Two curls of silk run along with the shins of whoever wades.
export function wake(brush, { left, top, width, role }, actor, time) {
  const pace = Math.min(1, Math.abs(actor.horizontal) / 2.25)
  brush.save()
  brush.beginPath()
  brush.rect(left, top - 20, width, 40)
  brush.clip()
  for (const side of [-1, 1]) {
    const beat = Math.sin(time * 13 + side)
    brush.save()
    brush.translate(actor.left + side * (13 + pace * 3 + beat), top + 1.5 - pace * 1.5 * beat)
    brush.rotate(side * (0.5 + pace * 0.25))
    brush.scale(0.8 + pace * 0.25, 0.8 + pace * 0.25)
    put(brush, scrap(role, 'mid'))
    brush.restore()
  }
  brush.restore()
}
