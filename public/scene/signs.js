import { piece, bake } from '../puppet/hide.js'
import { leaf, flow, stretch } from '../puppet/pen.js'
import { plait } from '../theatre/sweep.js'
import { grid, outlined } from './leather.js'
import { letGoOnReturn } from './renew.js'

// What the two doors carry, drawn with the pen of the puppets: Fire's door has the tongues of its tail, Water's door
// the waves of its mane, and each is tied to its leaf with a pin. The leaves slide apart, so every leaf has a whole
// form of its own, a large one on the right and a smaller one on the left. One unit of the scene per unit, with the
// middle of the threshold at 0.
const grown = (art, shape, dye, slits, slit) => {
  art.hide(shape, dye)
  for (const [aside, from, to] of slits) art.cut(leaf(shape.along(aside, from, to), slit.width, slit))
}
const tongue = (art, spine, width, slits) =>
  grown(
    art,
    leaf(spine, width, { root: 0.8, peak: 0.27, sharp: 1.3, weight: 1.5, thin: 1.05, round: 1 }),
    { depth: 0.8, to: 0, pool: 0.5 },
    slits,
    { width: width * 0.19, root: 0.3, peak: 0.36, round: 1 },
  )
// The shorter tongue that stands beside it, deeper in its dye.
const lick = (art, spine, width, slits) =>
  grown(
    art,
    leaf(spine, width, { root: 0.45, peak: 0.36, sharp: 1.2, weight: 1.3, thin: 1, round: 1 }),
    { depth: 0.95, to: 0.12, pool: 0.5 },
    slits,
    { width: width * 0.2, root: 0.3, peak: 0.36, round: 1 },
  )
const wave = (art, spine, width, slits) =>
  grown(
    art,
    leaf(spine, width, { root: 0.45, peak: 0.42, sharp: 1, weight: 1.6, thin: 1.1, round: 1 }),
    { depth: 0.84, to: 0.04, pool: 0.6 },
    slits,
    { width: width * 0.15, root: 0.1, peak: 0.4, round: 1 },
  )
// A spark or a drop that flew off.
const small = (art, spine, width, look) =>
  art.hide(leaf(spine, width, { weight: 0.6, ...look }), { depth: 0.1, to: 0, pool: 0.3 })
const signs = [
  [
    (art) => {
      lick(art, '-7.4,-9.4 -4.6,-19 -7.2,-29 -4.2,-39.6', 5.8, [])
      tongue(art, '-8.4,-7.6 -17.2,-18 -14.8,-33 -9.8,-42 -13.8,-56.4', 13.8, [[0.1, 0.22, 0.64]])
      small(art, '-6.8,-52 -4.6,-56 -5.2,-61', 3, { root: 0.1, peak: 0.4, sharp: 1 })
      art.pin(-8.2, -9.2, 3)
    },
    (art) => {
      lick(art, '9,-9.4 18.6,-16 20.6,-28 16.6,-37.6 20.4,-50', 8.4, [[0.14, 0.38, 0.72]])
      tongue(art, '7,-8.6 11.8,-21 8.4,-39 3.8,-53 6.8,-68.4', 14.2, [
        [0.22, 0.18, 0.6],
        [-0.38, 0.28, 0.5],
      ])
      art.pin(8, -10.4, 3.2)
    },
  ],
  [
    (art) => {
      wave(art, '-8,-14.6 -12.4,-19 -11.8,-25 -7.8,-25.4 -6.8,-22', 4.4, [])
      wave(art, '-4,-5.4 -14,-8.6 -19.4,-19 -17,-32 -9.4,-35.6 -5.4,-28.6', 11, [
        [0.24, 0.2, 0.68],
        [-0.26, 0.28, 0.52],
      ])
      small(art, '-9.4,-54 -8.6,-50 -6.6,-46', 4.2, { root: 0, peak: 0.68, sharp: 0.5 })
      art.pin(-6.8, -7, 2.7)
    },
    (art) => {
      wave(art, '6.4,-20 12,-27 11.6,-37 6.6,-38.6 4.4,-33', 6.4, [[0, 0.24, 0.66]])
      wave(art, '4.6,-5.4 15.4,-12 19,-32 15.4,-51 7,-55.6 3.4,-45', 14, [
        [0.36, 0.18, 0.7],
        [0, 0.22, 0.62],
        [-0.36, 0.28, 0.48],
      ])
      art.pin(7.6, -7.6, 3)
    },
  ],
].map((leaves) => leaves.map((draw) => piece([0, 0], draw)))

let baked = {}
letGoOnReturn(() => (baked = {}))
// The sign on the left leaf (side -1) or on the right one, as a sheet that is ready to be placed.
export function sign(role, side) {
  const { density } = grid
  return (baked[[role, side, density]] ||= bake(
    signs[role][side < 0 ? 0 : 1],
    density * 2,
    ['fire', 'water'][role],
    density > 1.5,
  ))
}

// The openings of the frame climb both posts and meet at its point: tongues that grow on the way up, or the same
// ripples as on the board of the theatre. The third number is the room to either side.
const way = [
  [30.6, -1, 2.6],
  [30.6, -20, 3],
  [30.5, -43, 3.3],
  [26, -57.4, 3.5],
  [13.6, -69.2, 3.5],
  [1.6, -79, 3.2],
]
export const wreath = (role) =>
  outlined((path) => {
    for (const side of [-1, 1]) {
      const line = way.map(([left, top, room]) => [side * left, top, room])
      if (role) plait(path, line, 'curl', { turn: side })
      else flames(path, flow(line), side)
    }
  })
function flames(path, line, side, count = 7) {
  for (let place = 0; place < count; place++) {
    const spine = stretch(line, (place + 0.1) / count, (place + 0.96) / count)
    const [across, down] = [0, 1].map((axis) => spine[3][axis] - spine[0][axis])
    const length = Math.hypot(across, down) * side
    // Every tongue crosses the cord, from its inner edge to the outer one.
    const lean = [1.7, 0.9, -0.7, -1.5].map((aside, index) => [
      spine[index][0] - (down / length) * aside,
      spine[index][1] + (across / length) * aside,
    ])
    const { edge } = leaf(lean, 3.2 + place * 0.24, { root: 0.1, peak: 0.42, sharp: 1.1 })
    edge.forEach((spot, index) => path[index ? 'lineTo' : 'moveTo'](...spot))
    path.closePath()
  }
}
