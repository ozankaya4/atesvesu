import { piece, put, outlined, circle } from './leather.js'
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
// One wave of the upper edge, from (0, 0) to (period, 0).
const crests = [
  // Tongues of fire.
  (span, tall) =>
    `C${span * 0.1} ${-tall * 0.2} ${span * 0.05} ${-tall * 0.7} ${span * 0.34} ${-tall}` +
    `C${span * 0.3} ${-tall * 0.55} ${span * 0.52} ${-tall * 0.5} ${span * 0.56} ${-tall * 0.2}` +
    `C${span * 0.66} ${-tall * 0.3} ${span * 0.62} ${-tall * 0.55} ${span * 0.8} ${-tall * 0.62}` +
    `C${span * 0.76} ${-tall * 0.3} ${span * 0.94} ${-tall * 0.2} ${span} 0`,
  // Breakers that curl over.
  (span, tall) =>
    `C${span * 0.3} 0 ${span * 0.3} ${-tall} ${span * 0.62} ${-tall}` +
    `C${span * 0.86} ${-tall} ${span * 0.9} ${-tall * 0.45} ${span * 0.7} ${-tall * 0.36}` +
    `C${span * 0.78} ${-tall * 0.62} ${span * 0.6} ${-tall * 0.7} ${span * 0.56} ${-tall * 0.42}` +
    `C${span * 0.53} ${-tall * 0.1} ${span * 0.8} 0 ${span} 0`,
  // Slow, thick ooze.
  (span, tall) =>
    `C${span * 0.16} 0 ${span * 0.16} ${-tall * 0.62} ${span * 0.36} ${-tall * 0.62}` +
    `C${span * 0.56} ${-tall * 0.62} ${span * 0.52} ${-tall * 0.1} ${span * 0.68} ${-tall * 0.1}` +
    `C${span * 0.8} ${-tall * 0.1} ${span * 0.86} 0 ${span} 0`,
]
const periods = [30, 34, 46]
const tallness = { back: 10.5, mid: 8.5, front: 7 }
const waves = 8
function strip(role, layer) {
  const period = periods[role]
  return piece('silk ' + role + layer, 0, -14, period * waves, 60, (pen) => {
    const look = dyes[role]
    const edge = outlined((path) => {
      for (let wave = -1; wave <= waves; wave++)
        path.addPath(
          new Path2D('M0 0' + crests[role](period, tallness[layer])),
          new DOMMatrix().translate(wave * period, 0),
        )
    })
    const body = new Path2D(edge)
    body.rect(-period, -0.4, period * (waves + 2), 70)
    pen.fillStyle = look[layer]
    pen.fill(body)
    // Threads of the silk.
    pen.save()
    pen.clip(body)
    pen.globalAlpha = 0.16
    pen.fillStyle = look.shine
    for (let thread = -12; thread < 46; thread += 2.2)
      pen.fillRect(-period, thread, period * (waves + 2), 0.6)
    pen.restore()
    pen.lineWidth = layer === 'front' ? 2 : 1.6
    pen.strokeStyle = look.line
    pen.stroke(edge)
    if (layer === 'back') return
    // Slits under the crest, long next to short.
    pen.fillStyle = layer === 'front' ? look.mid : look.shine
    pen.beginPath()
    for (let wave = 0; wave <= waves; wave++)
      for (const [middle, half, depth] of [
        [0.3, 7, 4.6],
        [0.74, 3.6, 6.4],
      ]) {
        const spot = (wave + middle) * period
        pen.moveTo(spot - half, depth)
        pen.quadraticCurveTo(spot, depth - 3, spot + half, depth)
        pen.quadraticCurveTo(spot, depth - 0.9, spot - half, depth)
      }
    pen.fill()
  })
}
function row(brush, { left, width, top, role }, layer, drift, lift) {
  const cloth = strip(role, layer)
  const period = periods[role]
  const shift = ((drift % period) + period) % period
  for (let place = -shift; place < width; place += cloth.width) put(brush, cloth, left + place, top + lift)
}
// The strips are gathered at both ends of the pool, so no wave is cut off in the open.
function gathered(brush, { left, top, width, depth = basinDepth }, paint) {
  const right = left + width
  const bend = Math.min(13, width / 3)
  const foot = Math.min(9, width / 2)
  brush.save()
  brush.beginPath()
  brush.moveTo(left, top + 2)
  brush.quadraticCurveTo(left + bend * 0.35, top - 9, left + bend, top - 16)
  brush.lineTo(right - bend, top - 16)
  brush.quadraticCurveTo(right - bend * 0.35, top - 9, right, top + 2)
  brush.lineTo(right, top + depth - foot)
  brush.quadraticCurveTo(right, top + depth, right - foot, top + depth)
  brush.lineTo(left + foot, top + depth)
  brush.quadraticCurveTo(left, top + depth, left, top + depth - foot)
  brush.closePath()
  brush.clip()
  paint()
  brush.restore()
}
const pull = (time, pace, phase) => Math.sin(time * pace + phase)
export function silkBehind(brush, pool, time) {
  gathered(brush, pool, () => {
    row(brush, pool, 'back', 9 * pull(time, 0.9, 0) + time * 5, -1.5 + pull(time, 1.7, 0))
    row(brush, pool, 'mid', 14 + 11 * pull(time, 0.8, 2) - time * 7, 2.5 + pull(time, 1.4, 1))
  })
  if (pool.role === 2) bubbles(brush, pool, time)
}
export function silkBefore(brush, pool, time) {
  gathered(brush, pool, () =>
    row(brush, pool, 'front', 5 + 12 * pull(time, 0.7, 4) + time * 9, 7.5 + 0.8 * pull(time, 1.9, 3)),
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
    shade.addColorStop(0, core + 'dd')
    shade.addColorStop(0.5, light + '66')
    shade.addColorStop(1, light + '00')
    pen.fillStyle = shade
    pen.fillRect(-60, -60, 120, 80)
  })
  brush.drawImage(halo.sheet, left - 26, top - 44, width + 52, 60)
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
