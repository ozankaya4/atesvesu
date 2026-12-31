import { piece, put, mix, grid } from './leather.js'
import { basinDepth } from './outline.js'
import { outline, leaf, mark, flow, trace } from '../puppet/pen.js'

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
// The dye of the crests from the root to the tip.
const tones = [
  {
    back: ['#ee5a16', '#ffab2a', '#ffdf7a'],
    mid: ['#b81c10', '#f1481c', '#ff8c2a'],
    front: ['#b41a12', '#b41a12', '#d8341a'],
  },
  {
    back: ['#38b4da', '#7fe3ea', '#c8f7e8'],
    mid: ['#1580be', '#1d9fd0', '#58d0e2'],
    front: ['#0c56a5', '#0c56a5', '#1b7cc2'],
  },
  {
    back: ['#b4d644', '#e0f064', '#f4fba6'],
    mid: ['#74b425', '#8fc92f', '#b9e24e'],
    front: ['#3f7d1c', '#3f7d1c', '#629f28'],
  },
]
const inks = ['#2a0605', '#04102a', '#12260a']
const lamp = '#fff2cc'

// What stands on the edge of a strip, drawn with the pen of the puppets: [width of the cell, its shapes...]. The edge
// is at 0. Tongues of fire are given by the line in their middle, their width and whether they have an opening. Waves
// and ooze are given by their contour.
const crests = [
  {
    back: [
      [
        38,
        ['14,2 7.4,-2.4 3.6,-11', 5.4],
        ['20,2 23,-7.6 28.6,-13', 5.2],
        ['19,2 11,-7.2 14.6,-14.4 10.6,-22', 9, true],
      ],
      [19, ['9.6,2 5.4,-5.4 8.6,-11.4 5,-17', 7]],
      [31, ['17,2 21,-5.6 19.4,-10 23.6,-14.6', 5.6], ['12,2 6,-6 9.4,-13 5.4,-20', 7.8, true]],
      [16, ['7.4,2 4.6,-4 6.6,-7.6 4,-12', 5.4]],
      [34, ['12,2 6,-3.4 3.4,-11.6', 5.2], ['18.6,2 12.4,-6.6 17,-13.8 13.6,-21.4', 8.4, true]],
      [22, ['8,2 13,-5.8 10.4,-12 14.6,-18', 7]],
    ],
    mid: [
      [32, ['11,2 5.6,-3 5.4,-10', 5.6], ['12,2 19,-5 16.4,-11 21,-17', 8.6]],
      [18, ['7,2 11.4,-3.8 9.4,-7.8 12.8,-12', 6]],
      [
        38,
        ['14,2 7.8,-1.6 4.2,-8.4', 5.4],
        ['20,2 27,-2.6 29,-10', 5.6],
        ['15,2 21.4,-5.6 18,-11.6 22,-18', 8.8],
      ],
      [22, ['12,2 6.8,-4.4 9.6,-9.4 6.4,-14.4', 7]],
    ],
    front: [
      [
        42,
        '0,0 7,-0.3 13,-2.4 17.4,-5.4 24,-7.2 |1.9 20.8,-4.6 22.6,-1.8 28,-0.5 42,0 |1 42,3 | 0,3 | 0,0 |',
      ],
      [27, '0,0 5,-0.3 9,-2 12,-4 16.6,-5 |1.7 14.4,-3 15.6,-1 19,-0.2 27,0 |1 27,3 | 0,3 | 0,0 |'],
      [
        50,
        `0,0 6,-0.3 10.6,-2.4 14,-4.4 18.8,-5.4 |1.7 16.6,-3.4 18.4,-2 |0.9
         24,-3 28.4,-5.8 34.6,-7.6 |1.9 31.4,-4.8 33.4,-1.8 38,-0.5 50,0 |1 50,3 | 0,3 | 0,0 |`,
      ],
    ],
  },
  {
    back: [
      [
        54,
        '20,-11 29,-15 37.4,-13 41.4,-8.2 39.8,-3.8 |1.8 38,-7.6 34,-9.6 28,-8 | 20,-11 |',
        `0,0 9,-1.8 17,-7.8 24,-13.4 31.6,-12.6 34.6,-7.6 31.6,-3.6 |2.1
         31.2,-7 27.6,-7.8 25,-4.8 28,-1 36,0.4 54,0 |0.8 54,4 | 0,4 | 0,0 |`,
      ],
      [30, '0,0 8,-1.2 15,-4.4 21,-3.2 30,0 |1.4 30,4 | 0,4 | 0,0 |'],
      [
        38,
        `0,0 7,-1.2 13.4,-5.8 19.6,-9.6 25.8,-8.4 27.8,-4.6 25.2,-2 |1.8
         25,-4.8 21.8,-5.4 19.8,-2.9 22.6,-0.4 38,0 |0.8 38,4 | 0,4 | 0,0 |`,
      ],
      [26, '0,0 7,-1 13,-3.2 18,-2.2 26,0 |1.3 26,4 | 0,4 | 0,0 |'],
    ],
    mid: [
      [
        46,
        `0,0 8,-1.4 15.4,-6.6 22.4,-10.8 29.6,-9.6 32,-5.2 29,-2.2 |2
         28.8,-5.4 25,-6.1 22.6,-3.2 26,-0.5 46,0 |0.9 46,4 | 0,4 | 0,0 |`,
      ],
      [28, '0,0 7,-1.2 13.6,-3.8 19,-2.8 28,0 |1.4 28,4 | 0,4 | 0,0 |'],
      [
        34,
        `0,0 6,-1 11,-4 16,-6.6 21,-5.8 22.6,-3.2 20.6,-1.5 |1.6
         20.4,-3.4 18,-3.9 16.4,-2 19,-0.3 34,0 |0.8 34,4 | 0,4 | 0,0 |`,
      ],
    ],
    front: [
      [
        50,
        `0,0 9,-1 16,-4 22.4,-6.4 28,-5.2 29.2,-2.2 26.8,-0.8 |2
         26.8,-2.8 23.8,-3.3 22,-1.4 25,-0.1 50,0 |1 50,3 | 0,3 | 0,0 |`,
      ],
      [34, '0,0 9,-0.8 16,-2.8 22,-2 34,0 |1.7 34,3 | 0,3 | 0,0 |'],
    ],
  },
  {
    back: [
      [
        58,
        '26,0 31,-0.6 35,-2.8 39.6,-3.6 44,-2 48,-0.4 52,0 |1.5 52,4 | 26,4 | 26,0 |',
        '0,0 7,-0.4 11,-2.6 15.6,-5.6 21.6,-6.6 27.6,-5 32,-2 37,-0.4 58,0 |1.9 58,4 | 0,4 | 0,0 |',
      ],
      [34, '0,0 9,-0.4 16.4,-2 24,-0.6 34,0 |1.4 34,4 | 0,4 | 0,0 |'],
      [46, '0,0 8,-0.4 12.6,-2.6 18.4,-4.4 24.4,-3.4 29,-0.8 46,0 |1.7 46,4 | 0,4 | 0,0 |'],
    ],
    mid: [
      [56, '0,0 8,-0.4 12.6,-2.6 18.6,-5.2 25.6,-5 31,-2.2 36,-0.4 56,0 |1.9 56,4 | 0,4 | 0,0 |'],
      [30, '0,0 7,-0.4 14.6,-1.9 22,-0.6 30,0 |1.4 30,4 | 0,4 | 0,0 |'],
      [
        50,
        '22,0 26,-0.6 30,-2.4 34,-2.8 38,-1.2 42,0 |1.4 42,4 | 22,4 | 22,0 |',
        '0,0 7,-0.4 11,-2.2 16,-4 21.4,-3.4 26,-1 31,0 50,0 |1.7 50,4 | 0,4 | 0,0 |',
      ],
    ],
    front: [
      [64, '0,0 9,-0.3 14,-1.8 20,-3.6 27.4,-3.8 34,-1.8 41,-0.2 64,0 |1.9 64,3 | 0,3 | 0,0 |'],
      [40, '0,0 9,-0.3 18,-1.8 28,-0.4 40,0 |1.6 40,3 | 0,3 | 0,0 |'],
    ],
  },
]
const heights = { back: 14, mid: 11, front: 7.5 }
const layers = ['back', 'mid', 'front']
// How long a strip is until it repeats itself.
const lengths = crests.map((strips) =>
  Object.fromEntries(layers.map((layer) => [layer, strips[layer].reduce((sum, [span]) => sum + span, 0)])),
)

function shaded(pen, [root, middle, tip], from, to) {
  const shade = pen.createLinearGradient(...from, ...to)
  shade.addColorStop(0, root)
  shade.addColorStop(0.45, middle)
  shade.addColorStop(1, tip)
  return shade
}
const drawn = (points) => trace(new Path2D(), points)
function silk(pen, { edge, strokes }, dye, ink) {
  pen.fillStyle = dye
  pen.fill(drawn(edge))
  pen.fillStyle = ink
  for (const { line, weight, side, tip } of strokes)
    if (weight) pen.fill(drawn(mark(line, weight, side, { tip })))
}
// A broad root, a bend backwards, a sharp tip that returns, and in the largest ones a long opening.
function tongue(pen, dye, ink, [line, width, open]) {
  const weight = 0.7 + width * 0.12
  const shape = leaf(line, width, { root: 0.8, peak: 0.3, sharp: 1.3, weight, thin: weight * 0.6 })
  silk(pen, shape, shaded(pen, dye, shape.spine[0], shape.spine.at(-1)), ink)
  if (!open) return
  pen.fillStyle = lamp
  pen.fill(drawn(leaf(shape.along(0.2, 0.26, 0.66), width * 0.19, { root: 0.3, peak: 0.36, round: 1 }).edge))
}
const [high, low] = [27, 4]
const strip = (role, layer) =>
  piece('silk ' + role + layer, 0, -high, lengths[role][layer], high + low, (pen) => {
    const [dye, ink] = [tones[role][layer], inks[role]]
    for (const [span, ...shapes] of crests[role][layer]) {
      for (const form of shapes)
        if (typeof form === 'string')
          silk(pen, outline(form), shaded(pen, dye, [0, 0], [0, -heights[layer]]), ink)
        else tongue(pen, dye, ink, form)
      pen.translate(span, 0)
    }
  })

// Toward both ends the silk is gathered: there the crests come closer together and sink to nothing.
const gather = (width) => Math.min(20, width / 3.2)
function gathered(place, width) {
  const reach = gather(width)
  if (place < reach) return reach * Math.exp(place / reach - 1)
  if (place > width - reach) return width - reach * Math.exp((width - place) / reach - 1)
  return place
}
const calm = () => [0, 1]
// Puts the crests of a strip on their way through the pool. Those that stand at their full size next to each other
// are one picture, as far as they move alike.
function row(brush, { left, top, width, role }, layer, { base, drift, sway = calm, alike = 99 }) {
  const list = crests[role][layer]
  const { sheet } = strip(role, layer)
  const { density } = grid
  const reach = gather(width)
  // Pools side by side show different stretches of the strip.
  const start = drift + left * 1.7
  let lap = Math.floor(start / lengths[role][layer])
  let place = lap * lengths[role][layer] - start
  for (let index = 0, from = 0; place < width + 3 * reach;) {
    let [span] = list[index]
    let next = index + 1
    if (place >= reach)
      while (next < list.length && next % alike && place + span + list[next][0] <= width - reach)
        span += list[next++][0]
    const near = gathered(place, width)
    const size = (gathered(place + span, width) - near) / span
    // The smallest ones sink behind the cloth in front of them before they are gone.
    const risen = Math.min(1, 5 * size - 0.7)
    if (risen > 0) {
      const [lean, tall] = sway(lap * list.length + index - (index % alike))
      const sunk = heights[layer] * size * (1 - risen)
      brush.save()
      brush.transform(size, 0, -lean * size, tall * size, left + near, top + base + sunk)
      brush.drawImage(sheet, from * density, 0, span * density, sheet.height, 0, -high, span, high + low)
      brush.restore()
    }
    place += span
    from += span
    index = next
    if (index < list.length) continue
    index = from = 0
    lap++
  }
}
const pull = (time, pace, phase) => Math.sin(time * pace + phase)
// Fire licks up: every tongue leans and stretches in its own time.
const licking = (time, pace) => (turn) => [
  0.17 * pull(time, pace, turn * 1.9) + 0.06 * pull(time, pace * 2.3, turn * 4.1),
  0.94 + 0.08 * pull(time, pace * 1.7, turn * 2.7),
]
// Water and ooze are whole cloths, also between their crests.
function whole(brush, pool, layer, path) {
  const { left, top, width, role } = pool
  row(brush, pool, layer, path)
  brush.fillStyle = tones[role][layer][0]
  brush.fillRect(left, top + path.base + 0.5, width, edge - path.base)
}
// The edge of the front strip lies this deep in the hollow.
const edge = 6.4
export function silkBehind(brush, pool, time) {
  if (!pool.role) {
    const alike = Math.max(1, Math.round(pool.width / 150))
    row(brush, pool, 'back', { base: edge, drift: 8 * pull(time, 0.9, 0), sway: licking(time, 3.1), alike })
    row(brush, pool, 'mid', {
      base: edge + 1,
      drift: 40 + 10 * pull(time, 0.8, 2),
      sway: licking(time, 3.9),
      alike,
    })
    return
  }
  const speed = pool.role === 1 ? 1 : 0.4
  whole(brush, pool, 'back', {
    base: 1.4 + 0.6 * pull(time, 1.7, 0),
    drift: 4 * pull(time, 0.9, 0) - time * 5 * speed,
  })
  if (pool.role === 2) bubbles(brush, pool, time, 0)
  whole(brush, pool, 'mid', {
    base: 3.9 + 0.6 * pull(time, 1.4, 1),
    drift: 14 + 6 * pull(time, 0.8, 2) - time * 7 * speed,
  })
  if (pool.role === 2) bubbles(brush, pool, time, 1)
}
export function silkBefore(brush, pool, time) {
  const drift = pool.role
    ? 5 * pull(time, 0.7, 4) - time * (pool.role === 1 ? 9 : 3)
    : 12 * pull(time, 0.7, 4)
  row(brush, pool, 'front', { base: edge, drift })
  put(brush, cloth(pool), pool.left, pool.top)
}
// The front strip below its edge fills the hollow. It is tied to the stone at both ends, and from there its folds run
// out into the cloth.
const cloth = ({ role, width, depth = basinDepth }) =>
  piece(`pool ${role} ${width} ${depth}`, -1, -2, width + 2, depth + 3, (pen) => {
    const { front } = dyes[role]
    const ink = inks[role]
    const bend = Math.min(14, width * 0.3)
    const round = Math.min(9, width / 2)
    const outside = new Path2D()
    outside.moveTo(0, -0.8)
    outside.bezierCurveTo(bend * 0.2, 3.8, bend * 0.5, edge, bend, edge)
    outside.lineTo(width - bend, edge)
    outside.bezierCurveTo(width - bend * 0.5, edge, width - bend * 0.2, 3.8, width, -0.8)
    outside.lineTo(width, depth - round)
    outside.quadraticCurveTo(width, depth, width - round, depth)
    outside.lineTo(round, depth)
    outside.quadraticCurveTo(0, depth, 0, depth - round)
    outside.closePath()
    pen.fillStyle = front
    pen.fill(outside)
    pen.save()
    pen.clip(outside)
    // A second, darker dye has run into the cloth from below.
    for (const [height, amount, step] of [
      [12.6, 0.16, 1],
      [14.8, 0.2, 2],
    ]) {
      pen.beginPath()
      pen.moveTo(-9, depth + 9)
      pen.lineTo(-9, height)
      for (let left = -9, turn = step; left < width + 9; turn++) {
        const span = 13 + ((turn * 7) % 5) * 5
        pen.quadraticCurveTo(
          left + span / 2,
          height - 2.6 - ((turn * 5) % 3),
          left + span,
          height + ((turn * 3) % 2),
        )
        left += span
      }
      pen.lineTo(width + 30, depth + 9)
      pen.closePath()
      pen.fillStyle = mix(front, ink, 1).slice(0, 7) + Math.round(amount * 255).toString(16)
      pen.fill()
    }
    pen.restore()
    for (const side of [1, -1]) {
      pen.save()
      if (side < 0) {
        pen.translate(width, 0)
        pen.scale(-1, 1)
      }
      pen.fillStyle = ink
      const line = (text, weight, peak) => pen.fill(drawn(mark(flow(text), weight, 0, { peak })))
      line(`0,-0.8 ${bend * 0.24},3.4 ${bend * 0.55},5.8 ${bend * 1.3},${edge + 0.2}`, 1.8, 0.3)
      line(`0.4,1 ${bend * 0.36},7 ${bend * 1.1},11.4`, 1, 0.24)
      line(`0.4,2 ${bend * 0.17},7.6 ${bend * 0.46},13`, 0.9, 0.24)
      pen.restore()
    }
  })

// Poison boils: bubbles swell out of the ooze, hang for a moment and burst. Every second one is in front of the strip
// in the middle.
function bubbles(brush, { left, top, width }, time, before) {
  const count = Math.max(2, Math.min(20, Math.round(width / 26)))
  for (let place = before; place < count; place += 2) {
    const turn = time * (0.22 + (place % 3) * 0.05) + place * 0.619 + left * 0.013
    const cycle = Math.floor(turn)
    const age = turn - cycle
    if (age > 0.9) continue
    const apart = ((place + 0.5 + 0.32 * Math.sin(place * 5 + cycle * 2.4)) * width) / count
    const spot = Math.max(9, Math.min(width - 9, apart))
    const room = Math.min(1, Math.min(spot, width - spot) / gather(width))
    const full = (3.6 + ((place * 7 + cycle * 3) % 4) * 1.2) * (0.35 + 0.65 * room)
    const swell = 1 - (1 - Math.min(1, age / 0.4)) ** 2
    const burst = Math.max(0, (age - 0.78) / 0.12)
    const size = full * (0.25 + 0.75 * swell) * (1 + 0.35 * burst)
    const wobble = 0.03 * pull(time, 5, place)
    brush.save()
    brush.translate(left + spot, top + 3.4 + before * 2.6 - full * swell + 4 * burst * burst)
    brush.scale((size / 7) * (1 + wobble), (size / 7) * (1 - wobble))
    brush.globalAlpha = 1 - burst ** 3
    put(brush, burst ? drops() : bubble())
    brush.restore()
  }
}
const ring = (radius) =>
  Array.from({ length: 49 }, (blank, step) => {
    const angle = (step / 48 - 0.2) * Math.PI * 2
    return [Math.cos(angle) * radius, Math.sin(angle) * radius]
  })
// A thin skin: most light comes through its middle.
const bubble = () =>
  piece('bubble', -9, -9, 18, 18, (pen) => {
    const shade = pen.createRadialGradient(0, 0, 0, 0, 0, 7)
    shade.addColorStop(0, '#fbffd2')
    shade.addColorStop(0.55, '#e3f26a')
    shade.addColorStop(1, '#8fc92f')
    silk(pen, { edge: ring(7), strokes: [{ line: ring(7), weight: 2, side: 1 }] }, shade, inks[2])
  })
const drops = () =>
  piece('burst', -13, -13, 26, 26, (pen) => {
    for (const [angle, near, far, width] of [
      [-2.8, 4.4, 8.4, 2.4],
      [-2.1, 5.2, 11.4, 3.6],
      [-1.5, 6.4, 9.4, 2],
      [-0.95, 5.6, 12, 3],
      [-0.3, 4.2, 9.2, 3.2],
    ]) {
      const at = (reach) => [Math.cos(angle) * reach, Math.sin(angle) * reach]
      const drop = leaf([at(far), at(near)], width, { root: 0.8, peak: 0.2, weight: 1, round: 1 })
      silk(pen, drop, dyes[2].back, inks[2])
    }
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
  ['0.8,4.6 -1.6,-0.2 0.9,-4.6 -0.9,-9.6', 6.8, { root: 0.72, peak: 0.3, sharp: 1.2, round: 1 }],
  ['-0.4,2 0.8,-2.6 -1.4,-8.6', 9, { root: 0.86, peak: 0.16, sharp: 1.5, round: 1 }],
  ['0,1.6 0.6,-2 -0.4,-6.6', 9.6, { root: 0.9, peak: 0.24, sharp: 0.8, round: 1 }],
]
export const scrap = (role, layer) =>
  piece('scrap ' + role + layer, -9, -10, 18, 20, (pen) => {
    const [line, width, look] = scraps[role]
    const shape = leaf(line, width, { ...look, weight: 1.6, thin: 1 })
    silk(pen, shape, shaded(pen, tones[role][layer], [0, 6], [0, -9]), inks[role])
  })
export function splash(brush, { left, top, role, born, out }, time) {
  const age = (time - born) / 0.5
  if (age < 0 || age >= 1) return
  const force = out ? 0.7 : 1
  brush.save()
  brush.globalAlpha = 1 - age ** 3
  for (let place = 0; place < 14; place++) {
    const across = (place % 2 ? 1 : -1) * (13 + ((place * 11) % 34)) * force
    const rise = force * (74 + ((place * 17) % 47))
    const lift = age * (age * 104 - rise)
    if (lift > 5) continue
    const size = (0.45 + ((place * 5) % 7) * 0.1) * (1 - age * 0.55)
    brush.save()
    brush.translate(left + Math.sign(across) * 4 + age * across, top - 3 + lift)
    // They fly with their heavy end ahead.
    brush.rotate(Math.atan2(-across, age * 208 - rise))
    brush.scale(size, size)
    put(brush, scrap(role, place % 3 ? 'mid' : 'back'))
    brush.restore()
  }
  brush.restore()
}
// Whoever wades pushes a fold of the front strip ahead and drags a lower one behind.
const folds = [
  '-9,0 -3,-0.6 1.4,-3.4 5.4,-7.6 11.4,-9.6 |1.9 8,-5.6 9,-1.8 14,0 |0.9 14,1 | -9,1 | -9,0 |',
  '-10,0 -4,-1 1.4,-5.6 6.6,-7.8 11.4,-6 12.2,-2.8 9.8,-1.2 |1.9 9.6,-3.4 7,-3.8 5.8,-1.7 9,0 15,0 |0.9 15,1 | -10,1 | -10,0 |',
  '-10,0 -5,-0.6 -1.6,-3.4 3,-5.8 8,-4.8 11,-1.6 16,0 |1.9 16,1 | -10,1 | -10,0 |',
]
export function wake(brush, { left, top, width, role }, { left: center, depth, horizontal }, time) {
  const fold = piece('wake ' + role, -11, -12, 28, 16, (pen) =>
    silk(pen, outline(folds[role]), shaded(pen, tones[role].front, [0, 0], [0, -heights.front]), inks[role]),
  )
  const pace = Math.min(1, Math.abs(horizontal) / 2.25)
  for (const side of [-1, 1]) {
    const spot = center + side * (10 + pace * 3 + Math.sin(time * 13 + side))
    const room = Math.max(0, Math.min(1, Math.min(spot - left, left + width - spot) / gather(width)))
    const ahead = side * horizontal > 0 ? 0.3 : -0.1
    const size = room * Math.min(1, depth / 6) * (0.6 + pace * (ahead + 0.06 * Math.sin(time * 11 + side)))
    brush.save()
    brush.transform(side * size, 0, 0, size, spot, top + edge)
    put(brush, fold)
    brush.restore()
  }
}
