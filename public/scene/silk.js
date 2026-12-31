import { piece, put, circle, grid } from './leather.js'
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
// The dye of the crests from the root to the tip, where the silk is thinnest.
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

// What stands on the edge of a strip, from left to right: how much room it takes, and its shapes, drawn with
// the pen of the puppets. The edge is at 0. A tongue of fire is given by the line in its middle and its
// width, a wave or a hump of ooze by its contour. Where there is no shape, the lit cloth shows.
const open = { open: true }
const crests = [
  {
    back: [
      [
        47,
        ['14,2 7.2,-2.4 3.2,-11', 5.4],
        ['23,2 26,-7.6 32,-13', 5.4],
        ['20,2 11.4,-7 15.4,-14.4 11,-22', 9.4, open],
      ],
      [15, ['7.4,2 4.6,-3.6 6.6,-7.4 4,-12', 5.6]],
      [42, ['19,2 23,-5.6 21.4,-9.6 25.8,-14.6', 5.8], ['12.6,2 6.2,-6 9.8,-12.6 5.4,-19.6', 8.2, open]],
      [21, ['8,2 13,-5.4 10.4,-11 14.4,-16.8', 7.2]],
      [25, ['8.6,2 4.4,-2.6 2.8,-9', 4.8], ['14,2 9.6,-4.4 13,-9.4 10.6,-15', 6.8]],
    ],
    mid: [
      [40, ['12,2 6,-3 5.4,-10', 5.6], ['14,2 21,-5 18.4,-11 23,-17', 9]],
      [17, ['7,2 11,-3.6 9,-7.4 12.2,-11.6', 6]],
      [
        44,
        ['14,2 7.4,-1.6 3.6,-8.4', 5.4],
        ['22,2 29.4,-2.4 32,-9.6', 5.6],
        ['16,2 22.6,-5.6 19,-11.6 23.4,-18', 9],
      ],
      [21, ['12,2 6.8,-4.4 9.4,-8.8 6.2,-13.8', 7]],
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
// How long a strip is until it repeats itself.
const lengths = crests.map((strips) =>
  Object.fromEntries(
    Object.entries(strips).map(([layer, list]) => [layer, list.reduce((sum, [room]) => sum + room, 0)]),
  ),
)

// Working out a contour takes longer than painting it. It is done once, the pictures are painted anew for
// every level.
const drawn = (points) => trace(new Path2D(), points)
const contours = new Map()
function contour(form) {
  if (contours.has(form)) return contours.get(form)
  let shape, opening
  if (typeof form === 'string') shape = outline(form)
  else {
    // A broad root, a sharp tip, and in the largest tongues a long opening.
    const [line, width, look] = form
    const weight = 0.7 + width * 0.12
    shape = leaf(line, width, { root: 0.8, peak: 0.3, sharp: 1.3, weight, thin: weight * 0.6, ...look })
    if (look?.open)
      opening = leaf(shape.along(0.2, 0.26, 0.66), width * 0.19, { root: 0.3, peak: 0.36, round: 1 })
  }
  const made = {
    body: drawn(shape.edge),
    marks: shape.strokes
      .filter(({ weight }) => weight)
      .map(({ line, weight, side, tip }) => drawn(mark(line, weight, side, { tip }))),
    opening: opening && drawn(opening.edge),
    from: shape.spine?.[0],
    to: shape.spine?.at(-1),
  }
  contours.set(form, made)
  return made
}
function silk(pen, form, role, layer) {
  const { body, marks, opening, from = [0, 0], to = [0, -heights[layer]] } = contour(form)
  const shade = pen.createLinearGradient(...from, ...to)
  tones[role][layer].forEach((tone, place) => shade.addColorStop([0, 0.45, 1][place], tone))
  pen.fillStyle = shade
  pen.fill(body)
  pen.fillStyle = inks[role]
  for (const stroke of marks) pen.fill(stroke)
  if (!opening) return
  pen.fillStyle = lamp
  pen.fill(opening)
}
const [high, low] = [27, 4]
const strip = (role, layer) =>
  piece('silk ' + role + layer, 0, -high, lengths[role][layer], high + low, (pen) => {
    for (const [room, ...forms] of crests[role][layer]) {
      for (const form of forms) silk(pen, form, role, layer)
      pen.translate(room, 0)
    }
  })

// Toward both ends the silk is gathered: there the crests come closer together and become small.
const gather = (width) => Math.min(20, width / 4)
function gathered(place, width) {
  const reach = gather(width)
  if (place < reach) return reach * Math.exp(place / reach - 1)
  if (place > width - reach) return width - reach * Math.exp((width - place) / reach - 1)
  return place
}
const still = () => [0, 1]
// Paints the crests of a strip into a pool. `start` is the place of the strip that has come to the left end
// of the pool. Crests of full size that stand side by side are one picture, as long as `alike` of them may
// move alike.
function row(brush, { left, top, width, role }, layer, { base, start, sway = still, alike = 99 }) {
  const list = crests[role][layer]
  const length = lengths[role][layer]
  const { sheet } = strip(role, layer)
  const { density } = grid
  const reach = gather(width)
  let lap = Math.floor(start / length)
  let place = lap * length - start
  let index = 0
  let from = 0
  while (place < width + 3 * reach) {
    let next = index + 1
    let [room] = list[index]
    if (place >= reach)
      while (next < list.length && next % alike && place + room + list[next][0] <= width - reach)
        room += list[next++][0]
    const near = gathered(place, width)
    const size = (gathered(place + room, width) - near) / room
    // The smallest ones sink behind the cloth in front of them before they are gone.
    const risen = Math.min(1, 4 * size - 0.7)
    if (risen > 0) {
      const [lean, tall] = sway(lap * list.length + index - (index % alike))
      const sunk = high * size * (1 - risen)
      brush.save()
      brush.transform(size, 0, -lean * size, tall * size, left + near, top + base + sunk)
      brush.drawImage(sheet, from * density, 0, room * density, sheet.height, 0, -high, room, high + low)
      brush.restore()
    }
    place += room
    from += room
    index = next
    if (index < list.length) continue
    index = from = 0
    lap++
  }
}
const pull = (time, pace, phase) => Math.sin(time * pace + phase)
// Every tongue leans and stretches in its own time.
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
const calmly = matchMedia('(prefers-reduced-motion: reduce)')
// Pools side by side show different stretches of the strips, and not at the same moment.
const own = ({ left, top }, time) => [left * 0.83 + top * 0.1, (calmly.matches ? 5 : time) + left * 0.013]
export function silkBehind(brush, pool, now) {
  const { role, width } = pool
  const [shift, time] = own(pool, now)
  if (!role) {
    // In a narrow pool the best group stays in the middle.
    const narrow = width < 64
    const [back, mid] = narrow ? [21 - width / 2, 13 - width / 2] : [shift, shift + 40]
    const pulled = narrow ? 3 : 8
    const alike = Math.max(1, Math.round(width / 90))
    row(brush, pool, 'back', {
      base: edge,
      start: back + pulled * pull(time, 0.9, 0),
      sway: licking(time, 3.1),
      alike,
    })
    row(brush, pool, 'mid', {
      base: edge + 1,
      start: mid + pulled * pull(time, 0.8, 2),
      sway: licking(time, 3.9),
      alike,
    })
    return
  }
  const pace = role === 1 ? 1 : 0.4
  whole(brush, pool, 'back', {
    base: 1.4 + 0.6 * pull(time, 1.7, 0),
    start: shift + 4 * pull(time, 0.9, 0) - time * 5 * pace,
  })
  if (role === 2) bubbles(brush, pool, time, 0)
  whole(brush, pool, 'mid', {
    base: 3.9 + 0.6 * pull(time, 1.4, 1),
    start: shift + 14 + 6 * pull(time, 0.8, 2) - time * 7 * pace,
  })
  if (role === 2) bubbles(brush, pool, time, 1)
}
export function silkBefore(brush, pool, now) {
  const [shift, time] = own(pool, now)
  const start = shift + [12, 5, 4][pool.role] * pull(time, 0.7, 4) - time * [0, 9, 3][pool.role]
  row(brush, pool, 'front', { base: edge, start })
  put(brush, cloth(pool), pool.left, pool.top)
}
// Below its edge the front strip fills the hollow and stays calm. Only the folds at both ends, where it is
// tied, and a second dye that has run into its foot are darker.
const cloth = ({ role, width, depth = basinDepth }) =>
  piece(`pool ${role} ${width} ${depth}`, 0, 0, width, depth, (pen) => {
    const round = Math.min(9, width / 2)
    pen.beginPath()
    pen.moveTo(0, edge)
    pen.lineTo(width, edge)
    pen.lineTo(width, depth - round)
    pen.quadraticCurveTo(width, depth, width - round, depth)
    pen.lineTo(round, depth)
    pen.quadraticCurveTo(0, depth, 0, depth - round)
    pen.fillStyle = dyes[role].front
    pen.fill()
    pen.clip()
    pen.fillStyle = inks[role]
    pen.globalAlpha = 0.18
    for (const [turn, height] of [12.6, 14.8].entries()) {
      pen.beginPath()
      pen.moveTo(-9, depth)
      pen.lineTo(-9, height)
      for (let left = -9, step = turn; left < width; step++) {
        const span = 13 + ((step * 7) % 5) * 5
        const crown = height - 2.6 - ((step * 5) % 3)
        pen.quadraticCurveTo(left + span / 2, crown, left + span, height + ((step * 3) % 2))
        left += span
      }
      pen.lineTo(width + 40, depth)
      pen.fill()
    }
    pen.globalAlpha = 0.3
    const bend = Math.min(14, width * 0.3)
    const fold = (text, weight) => pen.fill(drawn(mark(flow(text), weight, 0, { peak: 0.1 })))
    for (const side of [1, -1]) {
      pen.save()
      if (side < 0) pen.transform(-1, 0, 0, 1, width, 0)
      fold(`-1,${edge + 0.6} ${bend * 0.5},8.8 ${bend * 1.5},9.8`, 1.8)
      fold(`-1,${edge + 1} ${bend * 0.34},10.4 ${bend},12.8`, 1.8)
      fold(`-1,${edge + 1.6} ${bend * 0.14},11 ${bend * 0.44},14.6`, 1.6)
      pen.restore()
    }
  })

// Poison boils: bubbles swell out of the ooze, hang for a moment and burst. Every second one is in front of
// the strip in the middle.
function bubbles(brush, { left, top, width }, time, before) {
  const count = Math.max(2, Math.min(20, Math.round(width / 26)))
  for (let place = before; place < count; place += 2) {
    // It finds a new place and a new size at the moment in which it begins anew.
    const turn = time * (0.22 + (place % 3) * 0.05) + place * 0.619
    const cycle = Math.floor(turn)
    const age = turn - cycle
    if (age > 0.9) continue
    const apart = ((place + 0.5 + 0.32 * Math.sin(place * 5 + cycle * 2.4)) * width) / count
    const spot = Math.max(9, Math.min(width - 9, apart))
    const room = Math.min(1, Math.min(spot, width - spot) / gather(width))
    const full = (3.6 + ((place * 7 + cycle * 3) % 4) * 1.2) * (0.35 + 0.65 * room)
    const swell = 1 - (1 - Math.min(1, age / 0.4)) ** 2
    const burst = Math.max(0, (age - 0.78) / 0.12)
    const size = (full * (0.25 + 0.75 * swell) * (1 + 0.35 * burst)) / 7
    const wobble = 0.03 * pull(time, 5, place)
    brush.save()
    brush.translate(left + spot, top + 3.4 + before * 2.6 - full * swell + 4 * burst * burst)
    brush.scale(size * (1 + wobble), size * (1 - wobble))
    brush.globalAlpha = 1 - burst ** 3
    put(brush, burst ? drops() : bubble())
    brush.restore()
  }
}
// A thin skin: most light comes through its middle.
const bubble = () =>
  piece('bubble', -9, -9, 18, 18, (pen) => {
    const { shine, back, mid } = dyes[2]
    const shade = pen.createRadialGradient(0, 0, 0, 0, 0, 7)
    shade.addColorStop(0, shine)
    shade.addColorStop(0.55, back)
    shade.addColorStop(1, mid)
    pen.fillStyle = shade
    pen.beginPath()
    circle(pen, 0, 0, 7)
    pen.fill()
    pen.fillStyle = inks[2]
    pen.beginPath()
    circle(pen, 0, 0, 7.6)
    circle(pen, 0.35, -0.25, 6.5)
    pen.fill('evenodd')
  })
const fling = { root: 0.8, peak: 0.2, round: 1 }
const sprayed = [
  ['-9.6,-1.4 -5.4,-1', 2.2, fling],
  ['-5.6,-9.4 -2.8,-4.6', 3.5, fling],
  ['2.4,-11.2 1.5,-7.4', 2.4, fling],
  ['8,-6.4 4.2,-3.4', 3.1, fling],
  ['10.6,0.8 7.6,0.4', 1.8, fling],
]
const drops = () =>
  piece('burst', -13, -13, 26, 26, (pen) => {
    for (const form of sprayed) silk(pen, form, 2, 'back')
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
  ['-0.6,6.4 1.7,1.4 -1.2,-3.4 1.4,-10', 6, { root: 0.12, peak: 0.36, sharp: 1.5 }],
  ['-0.4,2 0.8,-2.6 -1.4,-8.6', 9, { root: 0.86, peak: 0.16, sharp: 1.5, round: 1 }],
  ['0,1.6 0.6,-2 -0.4,-6.6', 9.6, { root: 0.9, peak: 0.24, sharp: 0.8, round: 1 }],
]
export const scrap = (role, layer) =>
  piece('scrap ' + role + layer, -9, -11, 18, 21, (pen) => silk(pen, scraps[role], role, layer))
// `sides` are the left and the right side of something wide that goes in.
export function splash(brush, { left, top, role, born, out, sides }, time) {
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
    brush.translate((sides ? sides[place % 2] : left + Math.sign(across) * 4) + age * across, top - 3 + lift)
    // They fly with their heavy end ahead.
    brush.rotate(Math.atan2(-across, age * 208 - rise))
    brush.scale(size, size)
    put(brush, scrap(role, place % 4 < 2 ? 'mid' : 'back'))
    brush.restore()
  }
  brush.restore()
}
// Whoever wades pushes a fold of the front strip ahead and drags a lower one behind.
const folds = [
  '-9,0 -3,-0.6 1.4,-3.4 5.4,-7.6 11.4,-9.6 |1.9 8,-5.6 9,-1.8 14,0 |0.9 14,1 | -9,1 | -9,0 |',
  `-10,0 -4,-1 1.4,-5.6 6.6,-7.8 11.4,-6 12.2,-2.8 9.8,-1.2 |1.9
   9.6,-3.4 7,-3.8 5.8,-1.7 9,0 15,0 |0.9 15,1 | -10,1 | -10,0 |`,
  '-10,0 -5,-0.6 -1.6,-3.4 3,-5.8 8,-4.8 11,-1.6 16,0 |1.9 16,1 | -10,1 | -10,0 |',
]
// `reach` is where its sides are.
export function wake(
  brush,
  { left, top, width, role },
  { left: center, depth, horizontal },
  time,
  reach = 10,
) {
  const fold = piece('wake ' + role, -11, -12, 28, 14, (pen) => silk(pen, folds[role], role, 'front'))
  const pace = Math.min(1, Math.abs(horizontal) / 2.25)
  for (const side of [-1, 1]) {
    const spot = center + side * (reach + pace * 3 + Math.sin(time * 13 + side))
    const room = Math.max(0, Math.min(1, Math.min(spot - left, left + width - spot) / gather(width)))
    const ahead = side * horizontal > 0 ? 0.3 : -0.1
    const size = room * Math.min(1, depth / 6) * (0.6 + pace * (ahead + 0.06 * Math.sin(time * 11 + side)))
    brush.save()
    brush.transform(side * size, 0, 0, size, spot, top + edge)
    put(brush, fold)
    brush.restore()
  }
}
