import { gateSpan, leverDuration, leverStrike, plateEdge, plateFace, plateRise } from '../physics.js'
import { platformDepth, ballRadius, basketTop, deckAt, swingPin, gateLeft, plankHalf } from '../machines.js'
import { dyes } from './silk.js'
import { mark } from './marks.js'
import {
  ink,
  full,
  lit,
  mix,
  blank,
  circle,
  lozenge,
  petal,
  polygon,
  outlined,
  plate,
  shape,
  hide,
  stain,
  pierce,
  piece,
  put,
  glow,
} from './leather.js'

// The parts of the machines, cut from black hide. What belongs to a switch has windows in the colour of that switch.
// The eight also differ in how light they are, for eyes that confuse some of the colours.
export const metal = ['#ffd01f', '#b968fb', '#0f9a68', '#fb80a2', '#2347ea', '#fff3d9', '#e8540d', '#22d3ea']
// Undyed hide has the colour of what no switch moves.
const straw = '#e0b56c'
const amber = '#f0a040'
const copper = '#c08a52'

const line = (pen, left, top, width, height, color) => {
  pen.beginPath()
  pen.roundRect(left, top, width, height, height / 2)
  pen.fillStyle = color
  pen.fill()
}
const spread = (count, from, to) =>
  Array.from({ length: count }, (_, place) => from + ((place + 0.5) * (to - from)) / count)

// A round piece on a pin, with petals cut out of it.
const rosette = (radius) =>
  piece('rosette ' + radius, -radius - 9, -radius - 9, 2 * radius + 18, 2 * radius + 18, (pen) => {
    const lobes = Math.max(8, Math.round(radius * 0.7))
    hide(
      pen,
      outlined((path) => {
        for (let lobe = 0; lobe < lobes; lobe++) {
          const at = (step, reach) => {
            const angle = ((lobe + step) / lobes) * full
            return [Math.cos(angle) * reach, Math.sin(angle) * reach]
          }
          if (!lobe) path.moveTo(...at(0, radius - 0.6))
          path.quadraticCurveTo(...at(0.12, radius + 4), ...at(0.5, radius + 3))
          path.quadraticCurveTo(...at(0.88, radius + 4), ...at(1, radius - 0.6))
        }
        path.closePath()
      }),
    )
    const petals = radius > 17 ? 8 : 6
    pierce(
      pen,
      outlined((path) => {
        circle(path, 0, 0, radius * 0.15)
        for (let place = 0; place < petals; place++) {
          petal(
            path,
            (place / petals) * full,
            radius * 0.3,
            radius * 0.86,
            radius * (petals === 8 ? 0.2 : 0.25),
          )
          if (radius > 17) {
            const angle = ((place + 0.5) / petals) * full
            circle(path, Math.cos(angle) * radius * 0.8, Math.sin(angle) * radius * 0.8, 1.5)
          }
        }
      }),
      0.55,
    )
  })
const wheel = (brush, left, top, radius, angle) => put(brush, rosette(Math.round(radius)), left, top, angle)
// The head of a pin, with the sign of its switch or a small star.
const pin = (channel) =>
  piece('pin ' + channel, -14, -14, 28, 28, (pen) => {
    hide(
      pen,
      outlined((path) => circle(path, 0, 0, 9)),
      3,
    )
    if (channel !== undefined) {
      pen.fillStyle = lit(metal[channel])
      return mark(pen, channel, 0, 0, 0.95)
    }
    stain(
      pen,
      outlined((path) => {
        for (let place = 0; place < 6; place++) petal(path, (place / 6) * full, 2.6, 7.4, 1.9)
      }),
      straw,
      false,
      0.4,
    )
  })

const link = 12
const links = 20
// Light creeps around every link, so the chain is seen in front of black hide, too.
function forge(pen, trace) {
  pen.beginPath()
  trace(pen)
  for (const [width, color] of [
    [4, '#9a5426'],
    [2.4, ink],
  ]) {
    pen.lineWidth = width
    pen.strokeStyle = color
    pen.stroke()
  }
}
function chain(brush, left, top, right, foot, offset = 0) {
  const length = Math.hypot(right - left, foot - top)
  const strip = piece('chain', -6, 0, 12, link * links, (pen) => {
    pen.lineCap = 'butt'
    forge(pen, (path) => {
      for (let place = -1; place <= links; place++) {
        path.moveTo(3.3, place * link + 6)
        path.ellipse(0, place * link + 6, 3.3, 4.9, 0, 0, full)
        path.moveTo(0, place * link + 9)
        path.lineTo(0, place * link + 15)
      }
    })
  })
  const pixels = strip.sheet.width / 12
  brush.save()
  brush.translate(left, top)
  brush.rotate(Math.atan2(foot - top, right - left) - Math.PI / 2)
  let from = ((-offset % link) + link) % link
  for (let done = 0; done < length; from = 0) {
    const run = Math.min(length - done, link * links - from)
    brush.drawImage(strip.sheet, 0, from * pixels, 12 * pixels, run * pixels, -6, done, 12, run)
    done += run
  }
  brush.restore()
}

// Where the chain lies on a wheel, link by link from the crown of the wheel down to its side.
function wrap(brush, left, top, radius, side, offset) {
  const step = link / radius
  const single = piece('link', -6, -10, 12, 20, (pen) =>
    forge(pen, (path) => {
      path.ellipse(0, 0, 3.3, 4.9, 0, 0, full)
      path.moveTo(0, 3)
      path.lineTo(0, 9)
    }),
  )
  const quarter = Math.PI / 2
  for (let angle = (((offset / radius) % step) + step) % step; angle < quarter; angle += step)
    put(
      brush,
      single,
      left + side * radius * Math.sin(angle),
      top - radius * Math.cos(angle),
      side * (angle + quarter),
    )
}

// Dyed hide behind a lattice of pointed ovals with a sign in each, as in the windows of old houses.
function lattice(pen, left, top, width, height, channel) {
  stain(pen, plate(left, top, width, height, 1.5), metal[channel])
  const rows = Math.max(1, Math.round(height / 23))
  const step = height / rows
  const middle = left + width / 2
  const half = width / 2 + 0.6
  pen.save()
  pen.beginPath()
  pen.rect(left, top, width, height)
  pen.clip()
  pen.lineWidth = 2.6
  pen.strokeStyle = pen.fillStyle = ink
  pen.beginPath()
  for (let row = 0; row < rows; row++) {
    const upper = top + row * step
    for (const side of [-half, half]) {
      pen.moveTo(middle, upper)
      pen.bezierCurveTo(
        middle + side * 0.12,
        upper + step * 0.24,
        middle + side,
        upper + step * 0.22,
        middle + side,
        upper + step / 2,
      )
      pen.bezierCurveTo(
        middle + side,
        upper + step * 0.78,
        middle + side * 0.12,
        upper + step * 0.76,
        middle,
        upper + step,
      )
    }
  }
  pen.stroke()
  pen.beginPath()
  for (let row = 1; row < rows; row++) lozenge(pen, middle, top + row * step, 4.6, 4.6, 0.5)
  pen.fill()
  for (let row = 0; row < rows; row++) mark(pen, channel, middle, top + (row + 0.5) * step, 1)
  pen.restore()
}
const gatePiece = (channel, span, edge) =>
  piece(['gate', channel, span, edge].join(' '), -22, -7, 44, span + 14, (pen) => {
    const color = metal[channel]
    hide(pen, plate(-16, 0, 32, span, 1.5))
    const [upper, lower] = edge === 'top' ? [8, 4] : [4, 8]
    lattice(pen, -12, upper, 24, span - upper - lower, channel)
    line(pen, -13, edge === 'top' ? 2.4 : span - 5, 26, 2.6, lit(color))
  })
// The room above a gate: under a low ceiling it slides up into a slot in the stone.
const above = (level, gate) =>
  level.floors
    .filter(({ left, top, width }) => gate.left > left && gate.left < left + width && top < gate.top - 40)
    .map((floor) => ({ ...floor, room: gate.top - floor.top - floor.depth }))
    .filter(({ room }) => room > 40)
    .sort((one, other) => one.room - other.room)[0]
export function gateRoom(level, gate) {
  const span = gateSpan(gate)
  const stone = above(level, gate)
  return stone && stone.room <= span + 13 ? { room: Math.min(span, stone.room), stone } : { room: span }
}
// Gates run behind the sheet of the stage. The stone hides them, and their colour shines through its openings.
export function gate(brush, level, spec, amount) {
  const { left, top, channel } = spec
  const span = gateSpan(spec)
  if (spec.turns) return plank(brush, spec, amount)
  if (spec.slides) return put(brush, gatePiece(channel, span, 'top'), gateLeft(spec, amount), top - span)
  if (spec.sinks) return put(brush, gatePiece(channel, span, 'top'), left, top - span + span * amount)
  if (spec.rises) return put(brush, gatePiece(channel, span, 'top'), left, top - span - span * amount)
  // An ordinary one goes up out of sight.
  if (amount >= 1) return
  const crest = top - gateRoom(level, spec).room
  brush.save()
  brush.beginPath()
  brush.rect(left - 24, crest, 48, top - crest + 8)
  brush.clip()
  put(brush, gatePiece(channel, span, 'foot'), left, top - span - span * amount)
  brush.restore()
}
// Where a gate comes out of the stone, and where it will come down again.
export function mouth(pen, level, spec, inside) {
  if (spec.turns || spec.slides) return
  const { left, top, channel, sinks } = spec
  const { stone, room } = gateRoom(level, spec)
  if (!sinks && !stone) return
  const upper = sinks ? top : top - room - 13
  // It ends where the stone ends.
  const reach = (side) => {
    let way = 22
    while (way > 15 && !inside(left + side * way, upper + 6.5)) way--
    return way
  }
  const [before, after] = [reach(-1), reach(1)]
  const edge = sinks
    ? `M-${before} 0 L${after} 0 L${after} 5 C${after} 10 ${after - 6} 13 ${after - 13} 13 L${13 - before} 13 C${6 - before} 13 -${before} 10 -${before} 5Z`
    : `M${13 - before} 0 L${after - 13} 0 C${after - 6} 0 ${after} 3 ${after} 8 L${after} 13 L-${before} 13 L-${before} 8 C-${before} 3 ${6 - before} 0 ${13 - before} 0Z`
  pen.save()
  pen.translate(left, upper)
  hide(pen, edge, 0)
  stain(pen, plate(-14, sinks ? 3 : 6, 28, 3.6, 1.8), metal[channel], false, 0.3)
  pen.restore()
}
export function sill(brush, { left, top, channel, turns, slides, sinks, rises }, amount) {
  if (!amount || turns || slides || sinks || rises) return
  line(brush, left - 14, top - 1.6, 28, 2.6, metal[channel])
}

// A walkable plank of a switch: an arcade with coloured light in its arches, the bright line is where one stands.
const deck = (channel, width, bright) =>
  piece(['deck', channel, width, bright].join(' '), -6, -6, width + 12, platformDepth + 12, (pen) => {
    const color = metal[channel]
    hide(pen, plate(0, 0, width, platformDepth, 2.5))
    line(pen, 3.5, 2.2, width - 7, 2.4, bright ? '#fffbe6' : lit(color))
    const count = Math.max(1, Math.round((width - 7) / 15.5))
    const half = (width - 7) / count / 2 - 1.5
    stain(
      pen,
      outlined((path) => {
        for (const middle of spread(count, 3.5, width - 3.5)) {
          path.moveTo(middle - half, 19)
          path.lineTo(middle - half, 13.6)
          path.quadraticCurveTo(middle - half, 9.6, middle, 7)
          path.quadraticCurveTo(middle + half, 9.6, middle + half, 13.6)
          path.lineTo(middle + half, 19)
          path.closePath()
        }
      }),
      color,
      bright,
      0.7,
    )
    pen.fillStyle = ink
    for (const [place, middle] of spread(count, 3.5, width - 3.5).entries())
      if (Math.abs(place - (count - 1) / 2) % 2 < 1) mark(pen, channel, middle, 14.2, 0.62)
  })
export function platform(brush, shaft, offset, active) {
  const { left, top } = deckAt(shaft, offset)
  put(brush, deck(shaft.channel, shaft.width, active), left, top)
}
// A plank on a pin. It hangs down as a gate and turns up into a platform.
function plank(brush, { left, top, channel, slant = 0, ...spec }, amount) {
  const span = gateSpan(spec)
  brush.save()
  brush.translate(left, top - span + plankHalf)
  brush.rotate((Math.PI / 2) * (1 - amount) - Math.atan(slant / span) * amount)
  put(brush, deck(channel, span, false), -plankHalf, -plankHalf)
  put(brush, pin(channel))
  brush.restore()
}
// The trough of a pool that slides into the stone.
export function basin(brush, shaft, offset) {
  const { width, channel } = shaft
  const { left, top } = deckAt(shaft, offset)
  const trough = piece(
    ['trough', channel, width].join(' '),
    -6,
    -6,
    width + 12,
    platformDepth + 12,
    (pen) => {
      hide(pen, plate(0, 0, width, platformDepth, 2.5))
      for (const edge of [1.6, width - 4.8])
        stain(pen, plate(edge, 2.4, 3.2, platformDepth - 5, 1.4), metal[channel], false, 0.3)
      line(pen, 9, platformDepth - 3.6, width - 18, 1.9, metal[channel])
    },
  )
  put(brush, trough, left, top)
}
// Beaded cords show where a platform travels, coloured tassels where it stops. In the stone the way goes on as
// small dyed windows.
function cord(brush, left, top, length, upright, inside, color) {
  const covered = (along) => (upright ? inside(left, top + along) : inside(left + along, top))
  brush.save()
  brush.translate(left, top)
  if (upright) brush.rotate(Math.PI / 2)
  let start = null
  for (let along = 0; along <= length; along++) {
    const open = along < length && !covered(along)
    if (open) start ??= along
    else if (start !== null) {
      // The gap beside a platform is no way.
      if (along - start > 6) line(brush, start, -0.9, along - start, 1.8, ink)
      start = null
    }
  }
  const beads = new Path2D()
  const windows = new Path2D()
  for (const spot of spread(Math.max(1, Math.round(length / 14)), 0, length))
    lozenge(covered(spot) ? windows : beads, spot, 0, 3.6, 2.7, 0.55)
  brush.fill(beads)
  stain(brush, windows, color, false, 0.2)
  brush.restore()
}
const tassel = (channel) =>
  piece('tassel ' + channel, -9, -6, 18, 14, (pen) => {
    hide(pen, 'M-7 -4 L7 -4 L5.4 5 L-5.4 5Z', 2)
    stain(pen, 'M-4.6 -2 L4.6 -2 L3.6 3 L-3.6 3Z', metal[channel], false, 0.3)
  })
const hangers = ({ left, top, width, travel }) => ({
  sides: [left + 17, left + width - 17],
  end: top + travel + platformDepth,
})
// Whether silk covers a tassel at the end of the way, so that it has to hang in front of the pool.
export const drowned = (level, shaft) => {
  const { sides, end } = hangers(shaft)
  return (
    !shaft.sideways &&
    level.pools.some(
      ({ left, top, width }) =>
        sides.some((side) => side > left && side < left + width) &&
        end > top - 12 &&
        end < top + platformDepth,
    )
  )
}
export function tassels(brush, shaft, offset = 0) {
  const { sides, end } = hangers(shaft)
  // The platform hides them when it gets there.
  brush.globalAlpha = Math.min(1, Math.abs(shaft.travel - offset) / 24)
  for (const side of sides) put(brush, tassel(shaft.channel), side, end - 3)
  brush.globalAlpha = 1
}
export function cords(brush, level, shaft, inside) {
  const { left, top, width, travel, channel, sideways, pool } = shaft
  if (pool !== undefined) return
  const length = Math.abs(travel) + (sideways ? width : platformDepth)
  const color = metal[channel]
  if (sideways) {
    const middle = top + platformDepth / 2
    const end = travel > 0 ? left + width + travel - 4 : left + travel + 4
    cord(brush, Math.min(left, left + travel), middle, length, false, inside, color)
    if (inside(end, middle)) stain(brush, plate(end - 1.6, middle - 6.4, 3.2, 12.8, 1.6), color, false, 0.3)
    else put(brush, tassel(channel), end, middle, Math.PI / 2)
    return
  }
  const { sides, end } = hangers(shaft)
  const wet = drowned(level, shaft)
  for (const side of sides) {
    cord(brush, side, Math.min(top, top + travel), length, true, inside, color)
    if (inside(side, end)) stain(brush, plate(side - 6.4, end - 4.6, 12.8, 3.2, 1.6), color, false, 0.3)
    else if (!wet) put(brush, tassel(channel), side, end - 3)
  }
}
// A platform that rises and sinks by itself.
export function lift(brush, { left, width }, top) {
  const body = piece('lift ' + width, -6, -6, width + 12, 30, (pen) => {
    hide(pen, plate(0, 0, width, 18, 2.5))
    line(pen, 3.5, 2.2, width - 7, 2.4, lit(amber))
    stain(
      pen,
      outlined((path) => {
        for (const spot of spread(Math.max(1, Math.round(width / 19)), 4, width - 4))
          lozenge(path, spot, 11, 7, 4)
      }),
      amber,
      false,
      0.6,
    )
  })
  put(brush, body, left, top)
}
export function liftCords(pen, { left, top, width }) {
  for (const side of [left + 15, left + width - 15]) {
    line(pen, side - 0.9, top - 151, 1.8, 170, ink)
    pen.fillStyle = ink
    pen.beginPath()
    for (const spot of spread(12, top - 151, top + 19)) lozenge(pen, side, spot, 2.7, 3.6, 0.55)
    pen.fill()
  }
}
// Ice is a beam of pale glass, set in lead like the gems.
export function ice(pen, { left, top, width, end }) {
  const long = Math.hypot(width, end - top)
  pen.save()
  pen.translate(left, top)
  pen.rotate(Math.atan2(end - top, width))
  hide(pen, plate(0, 0, long, 26, 3), 3)
  stain(pen, plate(3, 2.4, long - 6, 20.6, 2), '#a9e4ea', true, 1)
  const count = Math.max(1, Math.round(long / 30))
  const step = (long - 6) / count
  pen.strokeStyle = ink
  pen.lineWidth = 1.4
  pen.beginPath()
  for (let pane = 0; pane < count; pane++) {
    const spot = 3 + pane * step
    pen.moveTo(spot, 23)
    pen.lineTo(spot + step * 0.42, 2.4)
    pen.lineTo(spot + step, 23)
    if (pane) {
      pen.moveTo(spot, 23)
      pen.lineTo(spot - step * 0.2, 2.4)
    }
  }
  pen.stroke()
  for (let pane = 0; pane < count; pane++) {
    const spot = 3 + (pane + 0.5) * step
    const tall = 9 + ((pane * 7) % 9)
    hide(pen, `M${spot - 5} 25 L${spot + 5} 25 L${spot + 1} ${25 + tall}Z`, 0)
  }
  pen.restore()
}
// The way of a sliding gate: along it the stitches of the floor have the colour of the gate.
export function track(pen, { left, top, slides, channel }) {
  if (!slides) return
  const from = Math.min(left, left + slides) - 15
  const to = Math.max(left, left + slides) + 15
  line(pen, from, top + 2, to - from, 5.2, ink)
  pen.save()
  pen.lineCap = 'round'
  pen.lineWidth = 2.6
  pen.strokeStyle = metal[channel]
  const step = (to - from - 2) / Math.round((to - from - 2) / 10.6)
  pen.setLineDash([step - 4.6, 4.6])
  pen.beginPath()
  pen.moveTo(from + 2.3, top + 4.6)
  pen.lineTo(to - 1, top + 4.6)
  pen.stroke()
  pen.restore()
}

// Two leaves under a pointed arch. Closed they show one sign, a flame or a drop. It is laid from three sheets of dyed
// hide like the pools, and where they lie on top of each other less light comes through.
const arch = 'M-35 1 L-35 -44 C-35 -64 -19 -71 0 -87 C19 -71 35 -64 35 -44 L35 1Z'
const doorway = 'M-26 0 L-26 -43 C-26 -57 -14 -63 0 -74 C14 -63 26 -57 26 -43 L26 0Z'
const drop = 'M0 -68C3.5 -54 20 -43 20 -27C20 -14 11 -7 0 -7C-11 -7 -20 -14 -20 -27C-20 -43 -3.5 -54 0 -68Z'
const signs = [
  {
    back: 'M-3 -68C5 -60 6.5 -53 3.5 -45C9.5 -47 12.5 -53 12 -60C19 -50 22 -38 20.5 -26C19 -14 11 -7 0 -7C-12 -7 -20.5 -14 -20.5 -27C-20.5 -36 -17 -43 -15 -51C-14 -46 -12.5 -42 -9 -40C-9.5 -50 -3 -58 -3 -68Z',
    mid: 'M2.5 -50C6.5 -44 8.5 -40 6.5 -33.5C10.5 -35 12.5 -38 13 -43C17 -35 18.5 -28 17 -21C15.5 -12 9 -7 0 -7C-10 -7 -17 -12 -17 -22C-17 -29 -14 -33 -12.5 -39C-11.5 -35 -10 -32.5 -7 -31.5C-7.5 -39 .5 -43 2.5 -50Z',
    front:
      'M-2 -32.5C2 -29 4 -26 3 -21C6 -21.5 8 -24 9 -28C12 -23 13 -18 12 -14C11 -9.5 6 -7 0 -7C-7 -7 -12 -9.5 -12 -15C-12 -20 -10 -22 -8.5 -26C-7.5 -23 -6.5 -21 -4 -21C-5 -26 -2 -28.5 -2 -32.5Z',
  },
  {
    back: drop,
    mid: 'M-24 -28C-15 -29 -12 -43 0 -43C10 -43 12 -33 4.5 -31.5C7.5 -36 1.5 -39.5 -1.5 -35C-5 -28 9 -25 24 -36L24 0L-24 0Z',
    front:
      'M-24 -13C-17 -14 -14 -25 -4 -25C5 -25 7.5 -16.5 1 -15C3.5 -19 -1.5 -22 -4.5 -18C-7 -12 6 -9.5 24 -19L24 0L-24 0Z',
  },
]
const leaf = (role, side) =>
  piece('leaf ' + role + side, side < 0 ? -27 : 0, -76, 27, 77, (pen) => {
    const look = dyes[role]
    // Its outer edge disappears in the frame, whose arch it follows.
    pen.clip(shape('M-27 1 L-27 -43 C-27 -58 -14 -64 0 -75.4 C14 -64 27 -58 27 -43 L27 1Z'))
    hide(pen, plate(side < 0 ? -27 : 0, -80, 27, 82), 0)
    pen.save()
    pen.clip(shape(signs[role].back))
    for (const layer of ['back', 'mid', 'front']) {
      const sheet = signs[role][layer]
      stain(pen, sheet, look[layer], false, 0.4)
      pen.lineWidth = 1.7
      pen.strokeStyle = ink
      pen.stroke(shape(sheet))
    }
    pen.restore()
    // Small lights in the corners the sign leaves free.
    pen.fillStyle = mix(look.light, look.core, 0.4)
    pen.beginPath()
    for (const [across, down] of [
      [21, -50],
      [22.4, -5],
      [15, -3.6],
    ])
      lozenge(pen, side * across, down, 2.2, 3)
    pen.fill()
    pen.fillStyle = ink
    pen.fillRect(side < 0 ? -0.9 : 0, -76, 0.9, 77)
  })
const portal = (role) =>
  piece('portal ' + role, -42, -94, 84, 97, (pen) => {
    hide(pen, arch)
    pen.save()
    pen.globalCompositeOperation = 'destination-out'
    pen.fill(shape(doorway))
    pen.restore()
    const { light, core } = dyes[role]
    stain(
      pen,
      outlined((path) => {
        for (const side of [-1, 1]) {
          for (const height of [-6, -17, -28, -39]) lozenge(path, side * 30.5, height, 2, 4.6)
          for (const [across, down] of [
            [27.5, -53],
            [19.5, -62],
            [9.5, -70.5],
          ])
            circle(path, side * across, down, 1.9)
        }
        lozenge(path, 0, -79, 2, 4)
      }),
      mix(light, core, 0.45),
      false,
      0.3,
    )
  })
const eased = (value) => value * value * (3 - 2 * value)
// Under a low ceiling both doors of a level are smaller.
export const doorTall = 88
export function doorLight(brush, { left, top }, role, amount, size) {
  const { light, shine } = dyes[role]
  glow(brush, left, top - 40 * size, 100 * size, shine, light, eased(amount))
}
export function door(brush, { left, top }, role, amount, size) {
  brush.save()
  brush.translate(left, top)
  brush.scale(size, size)
  brush.save()
  const open = eased(amount)
  if (open) {
    const { core, shine } = dyes[role]
    const daylight = piece('daylight ' + role, -27, -76, 54, 77, (pen) => {
      const fall = pen.createLinearGradient(0, -74, 0, 0)
      fall.addColorStop(0, core)
      fall.addColorStop(0.6, shine)
      fall.addColorStop(1, '#fffdf0')
      pen.fillStyle = fall
      pen.fill(shape(doorway))
    })
    put(brush, daylight)
    brush.clip(shape(doorway))
  }
  for (const side of [-1, 1]) put(brush, leaf(role, side), side * 25 * open)
  brush.restore()
  put(brush, portal(role))
  brush.restore()
}

// Whoever takes a gem sends it back to the lamp: it grows, turns soft and is gone.
export const takenFor = 0.3
export function taken(brush, { left, top, role, born }, time) {
  const age = (time - born) / takenFor
  if (age < 0 || age >= 1) return
  const kind = Math.round(left * 0.37 + top * 0.61) % 3
  const soft = piece('soft gem ' + role + kind, -24, -21, 48, 46, (pen) => {
    const small = blank(24, 23)
    const thumb = small.getContext('2d')
    thumb.imageSmoothingQuality = 'high'
    thumb.drawImage(cut(role, kind).sheet, 0, 0, 24, 23)
    pen.drawImage(small, -24, -21, 48, 46)
  })
  brush.save()
  brush.translate(left, top - 14 * age)
  brush.scale(1 + 0.9 * age, 1 + 0.9 * age)
  brush.globalAlpha = (1 - age) ** 1.5
  put(brush, age < 0.2 ? cut(role, kind) : soft)
  brush.restore()
}
// Gems are cut from black hide, and behind every opening lies dyed hide in one, two or three layers, so that each pane
// lets more or less light through. The knife never makes the same cut twice, so there are three of them.
const jewel = [
  ['#ffd9a0', '#ff8238', '#f0431d', '#cb2110', '#8a0f10'],
  ['#e2fbf8', '#69d8ee', '#22a4e6', '#0f66c8', '#083a90'],
  ['#ffffff', '#fdf8ec', '#ece5f0', '#c9bfda', '#958bb2'],
]
const facets = [
  [
    ['-14.6 -5.2 -9.4 -12.2 -6.8 -5.4', 2],
    ['-7.6 -12.9 7.4 -13.2 4.2 -5.6 -5.2 -5.4', 0],
    ['9.2 -12.4 14.8 -5.6 6.2 -5.7', 3],
    ['-14.4 -3.2 -6.9 -3.3 -1.7 12.4', 1],
    ['-4.9 -3.3 4.4 -3.5 .6 14.6', 2],
    ['6.4 -3.6 14.6 -3.5 2.6 12.2', 4],
  ],
  [
    ['-14.8 -5.4 -9.8 -12.4 -.4 -5.6', 1],
    ['-7.4 -13 5.8 -13.1 1.4 -6.6', 0],
    ['8.2 -12.8 14.7 -5.3 3.4 -5.6', 3],
    ['-14.5 -3.4 -1.6 -3.6 -1.2 13.2', 2],
    ['1 -3.6 8.2 -3.5 .9 13.9', 3],
    ['10.2 -3.5 14.4 -3.4 3.6 11', 4],
  ],
  [
    ['-14.7 -5.3 -9.6 -12.5 -3.6 -12.9 -8.2 -5.4', 2],
    ['-1.6 -13 9 -12.8 6.8 -5.5 -6.2 -5.4', 0],
    ['10.6 -11.6 14.9 -5.4 8.7 -5.5', 4],
    ['-14.4 -3.3 -8.6 -3.4 -2.4 11.6', 1],
    ['-6.6 -3.4 1.6 -3.5 -.2 14.2', 1],
    ['3.5 -3.6 14.5 -3.4 1.6 13.6', 3],
  ],
]
export const cutGem = (pen, role, kind = 0) => {
  hide(pen, 'M-10.4 -15.2L10.2 -15.5L17.7 -4.7L.4 18.2L-17.6 -4.3Z', 2)
  for (const [points, tone] of facets[kind])
    stain(pen, 'M' + points + 'Z', jewel[role][tone], tone === 0, 0.35)
}
const cut = (role, kind) => piece('gem ' + role + kind, -24, -21, 48, 46, (pen) => cutGem(pen, role, kind))
export function gem(brush, { left, top, role }, time) {
  const height = top + 2.4 * Math.sin(time * 2 + left * 0.05)
  const [core, edge] = [
    ['#ffb066', '#ff6a2a'],
    ['#d6f7f4', '#5cc4e4'],
    ['#fffbea', '#fff3cf'],
  ][role]
  // Its colour falls on the cloth right around it.
  glow(brush, left, height, 27, core, edge, 0.5)
  put(brush, cut(role, Math.round(left * 0.37 + top * 0.61) % 3), left, height)
}

// A plate that gives way under a weight. Its window brightens while it holds something open.
export function button(brush, level, { left, top, channel }, stroke, active) {
  const height = Math.round(plateRise(0, stroke) * 2) / 2
  // In a narrow pit it ends at the walls beside it.
  const walls = level.floors.filter((floor) => floor.top < top - 5 && floor.top + floor.depth > top - 5)
  const room = (side) =>
    Math.min(
      plateEdge + 6,
      ...walls
        .map((floor) => (side < 0 ? left - floor.left - floor.width : floor.left - left))
        .filter((gap) => gap >= 0)
        .map(Math.round),
    )
  const [before, after] = [room(-1), room(1)]
  const name = ['button', channel, height, active, before, after].join(' ')
  const plateOf = piece(name, -before, -height - 6, before + after, height + 7, (pen) => {
    const color = metal[channel]
    hide(
      pen,
      outlined((path) =>
        polygon(path, [
          [-plateEdge, 1],
          [-plateFace, -height],
          [plateFace, -height],
          [plateEdge, 1],
        ]),
      ),
    )
    if (height < 3) return line(pen, -plateFace, -height + 0.4, 2 * plateFace, 1.6, lit(color))
    const inset = Math.min(3, height / 3)
    stain(
      pen,
      outlined((path) =>
        polygon(path, [
          [9 - plateEdge, -1.4],
          [1.6 - plateFace, inset - height],
          [plateFace - 1.6, inset - height],
          [plateEdge - 9, -1.4],
        ]),
      ),
      color,
      active,
      0.9,
    )
    pen.fillStyle = ink
    for (const spot of [-15, 0, 15]) mark(pen, channel, spot, -height * 0.44, height * 0.056)
  })
  put(brush, plateOf, left, top)
}

// The arm is the slope one climbs, so its drawing keeps to its body in the physics.
export function lever(brush, { left, top, channel }, angle, ticks, active) {
  const color = metal[channel]
  const moving = ticks < leverDuration
  const arm = piece(['arm', channel, active].join(' '), -15, -50, 30, 56, (pen) => {
    hide(pen, 'M-2.8 -30 L2.8 -30 L4.4 0 L-4.4 0Z', 3)
    hide(
      pen,
      outlined((path) => circle(path, 0, -35, 8.2)),
      3,
    )
    stain(
      pen,
      outlined((path) => circle(path, 0, -35, 5.8)),
      color,
      active,
      0.9,
    )
    pen.fillStyle = ink
    mark(pen, channel, 0, -35, 0.62)
  })
  const foot = piece(['foot', channel, active].join(' '), -30, -18, 60, 28, (pen) => {
    hide(pen, 'M-22 7.5 C-22 -3 -13 -10.5 0 -10.5 C13 -10.5 22 -3 22 7.5Z', 4)
    stain(
      pen,
      outlined((path) => {
        for (const turn of [-1.12, -0.56, 0, 0.56, 1.12]) {
          const heading = turn - Math.PI / 2
          const at = (reach, aside) => [
            Math.cos(heading) * reach * 1.2 - Math.sin(heading) * aside,
            5 + Math.sin(heading) * reach * 0.86 + Math.cos(heading) * aside,
          ]
          path.moveTo(...at(5.5, 0))
          path.lineTo(...at(14, -2.5))
          path.quadraticCurveTo(...at(16.4, 0), ...at(14, 2.5))
          path.closePath()
        }
      }),
      color,
      active,
      0.4,
    )
  })
  const heading = angle * 0.85
  const [knobLeft, knobTop] = [left + 35 * Math.sin(heading), top - 7 - 35 * Math.cos(heading)]
  if (moving || active) glow(brush, knobLeft, knobTop, 28, lit(color), color, 0.7)
  put(brush, arm, left, top - 7, heading)
  put(brush, foot, left, top - 7)
  if (ticks < leverStrike || !moving) return
  // Sparks where it clicks into place.
  const age = (ticks - leverStrike) / (leverDuration - leverStrike)
  brush.save()
  brush.translate(knobLeft, knobTop)
  brush.globalAlpha = 1 - age
  brush.fillStyle = lit(color)
  brush.beginPath()
  for (let place = 0; place < 7; place++)
    petal(brush, (place / 7) * full, 10 + 9 * age, 15 + 13 * age, 1.8 * (1 - age))
  brush.fill()
  brush.restore()
}

// Eight-pointed stars of joined wood, as on the shutters of old mosques. Iron corners tell a heavy crate.
const crateBody = (heavy) =>
  piece('crate ' + heavy, -29, -52, 58, 58, (pen) => {
    const [bright, deep] = heavy ? ['#d5dee0', '#7f97a8'] : [amber, '#b4501c']
    hide(pen, plate(-23, -46, 46, 46, 2.5))
    pen.translate(0, -23)
    stain(pen, plate(-19, -19, 38, 38, 1), deep)
    const star = (reach, waist) =>
      outlined((path) => {
        for (let point = 0; point < 16; point++) {
          const angle = (point / 16) * full
          const far = point % 2 ? waist : reach
          path.lineTo(Math.cos(angle) * far, Math.sin(angle) * far)
        }
        path.closePath()
      })
    stain(pen, star(16.5, 11.6), bright, false, 1)
    pen.strokeStyle = ink
    pen.lineWidth = 2.6
    pen.lineJoin = 'miter'
    pen.stroke(star(16.5, 11.6))
    pen.lineCap = 'butt'
    pen.beginPath()
    for (let point = 0; point < 8; point++) {
      const angle = (point / 8) * full
      pen.moveTo(Math.cos(angle) * 16, Math.sin(angle) * 16)
      pen.lineTo(Math.cos(angle) * (point % 2 ? 27 : 20), Math.sin(angle) * (point % 2 ? 27 : 20))
    }
    pen.stroke()
    pen.fillStyle = ink
    pen.fill(star(8.2, 5.6))
    pierce(
      pen,
      outlined((path) => circle(path, 0, 0, 2.6)),
      0.7,
    )
    if (!heavy) return
    for (const across of [-1, 1])
      for (const down of [-1, 1]) {
        const corner = [
          [23, 23],
          [23, 7],
          [16, 9.5],
          [9.5, 16],
          [7, 23],
        ].map(([side, foot]) => [across * side, down * foot])
        hide(
          pen,
          outlined((path) => polygon(path, corner)),
          0,
        )
        pierce(
          pen,
          outlined((path) => circle(path, across * 17.6, down * 17.6, 1.7)),
          0.7,
        )
      }
  })
export const crateLight = (brush, { left, top, rise, channel }, shown) =>
  glow(brush, left, top - rise - 23, 80, lit(metal[channel]), metal[channel], 1 - shown)
export function crate(brush, { left, angle, weight = 1 }, top, shown) {
  brush.globalAlpha = shown
  put(brush, crateBody(weight > 1), left, top, angle)
  brush.globalAlpha = 1
}

// A hoop of undyed hide. Its whirl shows which way it rolls.
export function ball(brush, { left, top, angle }) {
  const body = piece('ball', -22, -22, 44, 44, (pen) => {
    hide(
      pen,
      outlined((path) => circle(path, 0, 0, ballRadius)),
    )
    const hoop = new Path2D()
    circle(hoop, 0, 0, ballRadius - 1.9)
    const middle = new Path2D()
    circle(middle, 0, 0, ballRadius - 6.4)
    stain(pen, hoop, copper, false, 0.8)
    pen.fillStyle = ink
    pen.fill(middle)
    // Nails hold the hoop.
    pen.beginPath()
    for (let place = 0; place < 7; place++) {
      const turn = ((place + 0.5) / 7) * full
      lozenge(pen, Math.cos(turn) * (ballRadius - 4.1), Math.sin(turn) * (ballRadius - 4.1), 1.5, 1.5, 0.7)
    }
    pen.fill()
    pierce(
      pen,
      outlined((path) => {
        for (let place = 0; place < 5; place++) {
          const turn = (place / 5) * full
          const at = (radius, extra) => [Math.cos(turn + extra) * radius, Math.sin(turn + extra) * radius]
          path.moveTo(...at(2.6, 0))
          path.quadraticCurveTo(...at(7, -0.7), ...at(ballRadius - 8.2, 0.5))
          path.quadraticCurveTo(...at(6.4, 0.5), ...at(2.6, 0))
        }
      }),
      0.8,
    )
  })
  put(brush, body, left, top - ballRadius, angle)
}

// The board of a swing or a seesaw is the same from above and from below, because it keeps tilting over.
const board = (width, pinned) =>
  piece((pinned ? 'hanging board ' : 'board ') + width, -width / 2 - 6, -16, width + 12, 32, (pen) => {
    const half = width / 2
    hide(pen, plate(-half, -10, width, 20, 4))
    for (const edge of [-8.2, 5.6]) line(pen, 4 - half, edge, width - 8, 2.6, straw)
    const count = Math.max(1, Math.floor((width - 26) / 17))
    const reach = (count * 17) / 2
    pierce(
      pen,
      outlined((path) => {
        for (const spot of spread(count, -reach, reach))
          if (Math.abs(spot) > 10) lozenge(path, spot, 0, 6.2, 3.2)
      }),
      0.35,
    )
    if (pinned) put(pen, pin())
    // One half is the other one turned around, down to the last pore. So nobody can tell when the board is upside
    // down.
    const { canvas } = pen
    const turned = blank(canvas.width, canvas.height)
    const copy = turned.getContext('2d')
    copy.translate(canvas.width, canvas.height)
    copy.rotate(Math.PI)
    copy.drawImage(canvas, 0, 0)
    const middle = canvas.width / 2
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.clearRect(middle, 0, middle, canvas.height)
    pen.drawImage(turned, middle, 0, middle, canvas.height, middle, 0, middle, canvas.height)
  })
export function trestle(pen, level, { center, top }) {
  // It stands on the first floor below the pivot that has room for both of its feet.
  const foot = level.floors
    .filter((floor) => floor.left <= center - 69 && floor.left + floor.width >= center + 69)
    .reduce((found, floor) => (floor.top > top + 30 ? Math.min(found, floor.top) : found), top + 211)
  const tall = foot - top
  hide(
    pen,
    outlined((path) =>
      polygon(path, [
        [center - 72, foot + 1],
        [center - 12, top],
        [center + 12, top],
        [center + 72, foot + 1],
      ]),
    ),
  )
  pierce(
    pen,
    outlined((path) => {
      // A fan of slits that opens towards the ground.
      for (let ray = -3; ray <= 3; ray++) {
        const [near, far] = [top + tall * 0.36, foot - Math.max(7, tall * 0.1)]
        const [narrow, wide] = [ray * tall * 0.055, (ray * 104) / 6.4]
        const half = Math.min(6, 2 + tall * 0.03)
        path.moveTo(center + narrow * 0.9, near)
        path.lineTo(center + wide * 0.82 + half, far)
        path.quadraticCurveTo(center + wide * 0.86, far + 4, center + wide * 0.82 - half, far)
        path.closePath()
      }
    }),
  )
}
export function seesaw(brush, { center, top, width }, angle) {
  brush.save()
  brush.translate(center, top)
  brush.rotate(angle)
  brush.translate(0, 10)
  put(brush, board(width), 0, 0, 0, 1 / Math.cos(angle))
  brush.restore()
  wheel(brush, center, top + 9, 15, angle)
}
export function swing(brush, hanger, angle, tilt, clip) {
  const { center, top, width } = hanger
  const hold = swingPin(hanger, angle)
  chain(brush, center, top, hold.left, hold.top)
  wheel(brush, center, top, 13, -angle)
  brush.save()
  clip()
  put(brush, board(width, true), hold.left, hold.top, tilt)
  brush.restore()
}
// The three lamps of a basket show what weighs on it, riders on a crate included.
const basket = (width) =>
  piece('basket ' + width, -width / 2 - 6, -6, width + 12, 34, (pen) => {
    const half = width / 2
    hide(
      pen,
      `M${-half} 0 L${half} 0 L${half} 9 C${half} 16 ${half - 8} 20 ${half - 18} 20 L${18 - half} 20 C${8 - half} 20 ${-half} 16 ${-half} 9Z`,
    )
    line(pen, 3.5 - half, 2.2, width - 7, 2.6, straw)
    pierce(
      pen,
      outlined((path) => {
        for (const side of [-1, 1])
          for (let spot = 40; spot < half - 6; spot += 13) lozenge(path, side * spot, 11.5, 4.4, 3)
      }),
      0.35,
    )
  })
export function pulley(brush, level, hoist, travel) {
  const { centers, width, axle, ratchet } = hoist
  const height = axle - 23
  // The level chain disappears behind the walls between its two wheels.
  let from = centers[0] + 23
  const walls = level.floors
    .filter((floor) => floor.top < height && floor.top + floor.depth > height)
    .map((floor) => [floor.left, floor.left + floor.width])
    .sort((one, other) => one[0] - other[0])
  const goal = centers[1] - 23
  for (const [start, stop] of [...walls, [goal, goal]]) {
    const to = Math.min(goal, start)
    if (to > from) chain(brush, from, height, to, height, -travel - (from - centers[0] - 23))
    from = Math.max(from, stop)
  }
  centers.forEach((spot, side) => {
    const sign = side ? -1 : 1
    const upper = basketTop(hoist, side, travel)
    // Close under the wheel the hanger folds down.
    const hook = upper - Math.min(77, upper - axle - 23)
    chain(brush, spot, axle, spot, hook, sign * travel)
    wrap(brush, spot + sign * 23, axle, 23, -sign, sign * travel)
    // The pawl that keeps the wheel from turning back.
    if (side && ratchet) {
      const claw = piece('claw', -46, 16, 40, 34, (pen) => {
        hide(pen, 'M-14 20 L-31 41 L-40 34Z', 2)
        hide(
          pen,
          outlined((path) => circle(path, -35.5, 36.5, 6.5)),
          2,
        )
        stain(
          pen,
          outlined((path) => circle(path, -35.5, 36.5, 3.4)),
          '#7a4a26',
          false,
          0.4,
        )
      })
      put(brush, claw, spot + sign * 23, axle)
    }
    wheel(brush, spot + sign * 23, axle, 22, -travel / 23)
    for (const aside of [-1, 1]) chain(brush, spot, hook + 8, spot + aside * (width / 2 - 10), upper + 1)
    put(brush, pin(), spot, hook + 4)
  })
}
export function pan(brush, hoist, side, travel, load) {
  const spot = hoist.centers[side]
  const upper = basketTop(hoist, side, travel)
  put(brush, basket(hoist.width), spot, upper)
  for (let place = 0; place < 3; place++) {
    const burning = load > place
    const left = spot + 18 * place - 18
    if (burning) glow(brush, left, upper + 12, 20, '#fff0b8', '#ffb63a', 0.95)
    const light = piece('load ' + burning, -6, -6, 12, 12, (pen) =>
      stain(
        pen,
        outlined((path) => circle(path, 0, 0, 4.4)),
        burning ? '#ffe28a' : '#8a3f18',
        burning,
        0.6,
      ),
    )
    put(brush, light, left, upper + 12)
  }
}

// A fan in the floor or, turned to its side, in a wall. The painter gets the scene as if it blew upwards from (0, 0).
export function facing(brush, { left, top, width, facing: side }, paint) {
  brush.save()
  brush.translate(left, side < 0 ? top + width : top)
  if (side) brush.rotate((side * Math.PI) / 2)
  paint()
  brush.restore()
}
export function fan(brush, { width, channel, tint }, angle) {
  const own = channel ?? tint
  const color = metal[own] || straw
  const housing = piece(['fan', width, color].join(' '), -6, -11, width + 12, 30, (pen) => {
    hide(
      pen,
      `M0 12 L0 1 C0 -4 5 -5 10 -5 L${width - 10} -5 C${width - 5} -5 ${width} -4 ${width} 1 L${width} 12Z`,
    )
    stain(pen, plate(8, 0.4, width - 16, 7.2, 3.6), mix(color, ink, 0.42), false, 0.8)
    line(pen, 9, -3.7, width - 18, 2.8, lit(color))
  })
  put(brush, housing)
  // The blades flicker behind the slot.
  brush.beginPath()
  for (let blade = 0; blade < 5; blade++) {
    const side = Math.sin(angle + (blade * Math.PI) / 2.5)
    const half = 2 + 3 * Math.abs(Math.cos(angle + (blade * Math.PI) / 2.5))
    lozenge(brush, width / 2 + side * (width / 2 - 15), 4, half, 2.8, 0.6)
  }
  brush.fillStyle = color
  brush.fill()
  put(brush, pin(own), width / 2, 3, angle)
}
