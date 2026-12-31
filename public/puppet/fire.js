import { piece } from './hide.js'
import { outline, leaf, band } from './pen.js'

// Ateş in his rest pose, one unit of the scene per unit, facing right. The ground is at 0 and the hips stand
// above 0. Every piece turns around its pin.
export const pins = {
  hip: [-11.5, -18.4],
  shoulder: [8.4, -18.6],
  waist: [-2, -20],
  neck: [5, -32],
  tail: [-15.6, -20],
  flame: [-24, -19.6],
}
// The legs hang straight down from their pins.
export const bones = { front: { upper: 8.4, lower: 8.4 }, rear: { upper: 9.2, lower: 8.6 } }

// A tongue of fire: deep at the root, thin at the tip. Every slit runs along it, given as [aside, from, to].
function tongue(art, spine, width, slits = [], { weight = 1.5, depth = 0.88, ...form } = {}) {
  const look = { root: 0.86, peak: 0.26, sharp: 1.35, weight, thin: weight * 0.7, ...form }
  const shape = leaf(spine, width, look)
  art.hide(shape, { depth, to: 0, pool: 0.45 })
  slits.forEach(([aside, from, to], index) => {
    const slit = leaf(shape.along(aside, from, to), width * 0.19, { root: 0.3, peak: 0.36, round: 1 })
    art.cut(slit, index ? 'fine' : null)
  })
  art.ink(shape.along(0, 0.78, 0.95, 3), 0.26, 'fine', { peak: 0.2 })
}
// Small flames on the back and on the joints.
const spark = (art, spine, width, depth) => tongue(art, spine, width, [], { weight: 0.9, depth })

// The head is a sun: a round face in a ruff of flames.
export const crestBack = piece([1, -38], (art) => {
  tongue(art, '1,-33 -6.6,-28.6 -12.4,-30.4 -17.4,-28.6', 6.4, [[0.1, 0.24, 0.6]])
  tongue(art, '3,-30.6 -2.4,-24.6 -8.4,-24.8', 4.8)
  tongue(art, '0,-34 -6,-32.4 -11,-34.8', 4.4)
  tongue(art, '1,-37 -7.6,-36 -13.4,-39.8 -19.4,-38.6', 6.6, [[0.1, 0.24, 0.6]])
  tongue(art, '1,-40.4 -5.6,-40.6 -9.4,-44.8', 4.6)
  tongue(art, '3,-42.6 -6,-45 -8,-51 -12.4,-55.4', 8.4, [
    [0.2, 0.2, 0.6],
    [-0.36, 0.3, 0.5],
  ])
})
export const crestFront = piece([9, -45], (art) => {
  tongue(art, '14,-45.6 11.4,-51.4 15.2,-55.8', 5.4)
  tongue(art, '3.4,-44.6 -2.4,-49.6 -1,-55', 5)
  const slits = [
    [0.26, 0.16, 0.62],
    [-0.34, 0.28, 0.5],
  ]
  tongue(art, '8,-44 1.4,-50.6 5.4,-56 3.4,-61.4', 9.8, slits, { weight: 1.8 })
})
export const beard = piece([5, -32], (art) => {
  tongue(art, '22.6,-28.6 27.4,-24.4 26,-18.6', 4.6)
  tongue(art, '6,-29 3.6,-20.6 -3.6,-17.4', 7.4, [[0, 0.34, 0.74]])
  tongue(art, '11.4,-28 13,-22.4 10.8,-17.6', 4.8)
  tongue(art, '20,-27.6 23.4,-20.4 19,-13.4', 7, [[0, 0.36, 0.72]])
  tongue(art, '15,-27 17,-18.6 11.4,-13', 7.4, [[0, 0.26, 0.7]])
  // The root of the mane is black, as round as the beard of Karagöz.
  art.black(
    outline(`
    -1,-37 -4.4,-33.4 | -2,-32.6 -4,-28.4 | -1.8,-26 -2.6,-22.8 | 0.8,-23.8 2.4,-21.8 | 6,-24.4 9.2,-20.6 |
    11.2,-23 13.2,-20.6 | 16.6,-23.6 20,-20.4 | 22.6,-23.8 25.2,-22 | 25.8,-26.4 22,-30 8,-31 3,-37 -1,-37`),
  )
  art.row('0.2,-33 2.6,-28.4 8,-26.2 14,-25.6 19,-26.2', 6, [2.3, 1.4], [0.8, 0.5], 1.1, 'fine')
})

// The jaw and the skull turn around the same pin. A piece of the face holds the whole skull, so that one copy
// is enough for a look.
const pinned = [5, -32.6]
export const jaw = piece(pinned, (art) => {
  art.black(outline('6,-36 9,-38 25,-38 25.6,-34.6 23,-31.6 17,-29.6 10,-31 6,-36'))
  const taste = outline(`
    9.4,-31.4 13,-33 17.4,-33 21.4,-32.6 24,-34.4 |0.5 23.8,-31 19,-28.6 13,-29 9.4,-31.4 |`)
  art.hide(taste, { depth: 0.84, to: 0.62, from: [9, -31], end: [24, -33], pool: 0.5 })
  art.ink('11.8,-31.3 15,-31.5 18.4,-31.1', 0.34, 'fine')
  art.tooth('22.6,-30.4 23.2,-32.8 22.8,-35', 1.7)
  art.tooth('18.8,-29.2 19,-31 18.4,-32.6', 1.6)
  const chin = outline(`
    3.4,-34.6 8.6,-34 12,-31 17,-29.4 21.6,-30.4 25.2,-33.4 |1
    27.2,-31 25.6,-27.4 19.4,-25.2 12.4,-25.6 6.6,-28.8 3.4,-34.6 |1.7`)
  art.hide(chin, { depth: 0.56, to: 0.34, from: [5, -30], end: [26, -30] })
  art.soak(21, -28.6, 5, -0.2)
  art.hatch('25.6,-28 19.4,-25.5 12.4,-25.9 7,-28.8', 2, 1.95)
})
function skull(art) {
  art.tooth('25.6,-36.4 25.8,-33.6 24.8,-31', 2.5)
  art.tooth('20.6,-37 20.7,-35 20,-33.2', 1.9)
  art.tooth('16.8,-37 16.9,-35.2 16.3,-33.8', 1.7)
  art.tooth('13.4,-37 13.5,-35.4 13,-34.2', 1.5)
  const head = outline(`
    -0.4,-36.6 0.8,-43 5.6,-47.8 12,-49.6 18,-48 21,-44.2 |1.2 22.2,-42.2 24.8,-42.9 27.8,-46.6 |0.8
    30.2,-42.6 29.6,-39.6 27.8,-38.2 |1.1 29.2,-36.6 27.8,-35.2 |0.8
    22.4,-36.4 15,-36 10.6,-35.8 8,-34.4 |1.2 7.6,-31.6 5,-29.4 1.6,-31.4 -0.4,-36.6 |1.5`)
  art.hide(head, { depth: 0.44 })
  art.soak(23, -40, 7, -0.34)
  art.soak(5, -37, 6, -0.26)
  art.soak(13.5, -37.6, 5, -0.16)
  art.soak(12, -48.6, 7, 0.24)
  // The corner of the mouth runs up into the cheek.
  art.ink('11.4,-35.8 8,-34.2 5.4,-36.4 6.4,-39 8.4,-38.2', 0.85)
  art.ink('29,-38.8 25.6,-38.6 24.2,-40.4 25.6,-42 27.2,-41', 0.75)
  art.ink('23,-41.4 22,-39.4 22.8,-37.6', 0.44, 'fine')
  art.hatch('28.6,-45 30,-42.4 29.3,-39.9', 1.6, 1.9, 0.6)
  art.row('2.6,-41.4 1.7,-37.6', 2, [3, 2.3], [1.1, 0.9], 1.2, 'fine')
  // The pin of his jaw has the colour of his friend.
  art.pin(4, -33, 1.6, { depth: 0.36, other: true })
}
const face = (draw) =>
  piece(pinned, (art) => {
    skull(art)
    draw(art)
  })
// The open eye. Its parts have names because on the stage of the theatre the pupil wanders.
export const gaze = {
  white: '20.4,-40.4 17.6,-43.8 13.4,-45.2 9.4,-43.6 6.6,-41 | 10.6,-39.4 15.6,-39 20.4,-40.4',
  pupil: '12.2,-44.8 11.6,-42.2 13.4,-39.9 16,-39.9 17.6,-42 17.2,-44 | 14.8,-45.2 12.2,-44.8',
  lids: [
    ['21,-39.8 17.6,-43.9 13.4,-45.3 9.4,-43.7 6.6,-41 3.2,-40.4', 1.15, { peak: 0.46 }],
    ['20.4,-40.4 15.6,-38.9 10.6,-39.3 6.6,-41', 0.55],
  ],
}
export const eye = face((art) => {
  art.cut(outline(gaze.white))
  art.black(outline(gaze.pupil))
  for (const [line, weight, look] of gaze.lids) art.ink(line, weight, null, look)
})
export const lid = face((art) => {
  art.ink('21,-40.4 15.6,-38.8 10.4,-39.4 6.4,-41.2 3.6,-40.6', 1.3)
  art.ink('18.6,-42.8 14,-43.6 9.4,-42.4', 0.4, 'fine')
})
export const squint = face((art) => {
  art.cut(outline('20.4,-40.2 16.4,-42.2 11.4,-42.4 6.6,-41 | 10.6,-39.4 15.6,-38.9 20.4,-40.2'))
  art.black(outline('12.2,-42.4 12.4,-40.4 14,-39.1 16.2,-39.2 17.4,-41.8 | 14.6,-42.6 12.2,-42.4'))
  art.ink('21,-39.6 16.4,-42.4 11.4,-42.6 6.6,-41 3.2,-40.4', 1.3, null, { peak: 0.46 })
  art.ink('20.4,-40.2 15.6,-38.7 10.6,-39.2 6.6,-41', 0.7)
})
export const wince = face((art) => {
  art.ink('7.4,-44.2 12.4,-43.2 18.6,-40.8', 1.3, null, { peak: 0.6 })
  art.ink('18.6,-40.8 12.6,-39.6 8.4,-37.8', 1.2, null, { peak: 0.4 })
})
export const brow = piece([20, -45], (art) => {
  const tuft = { root: 1, peak: 0.1 }
  art.black(leaf('18.6,-46.8 18.6,-49 21.2,-50.8', 2.4, tuft))
  art.black(leaf('13.6,-48.6 12.4,-50.6 14.4,-52.8', 2.8, tuft))
  art.black(leaf('8.6,-47.4 5.8,-49.4 6.6,-52', 2.6, tuft))
  const arch = '21.6,-43.4 18.4,-46.8 12.4,-48.4 6.4,-47 1.8,-49.4'
  art.black(leaf(arch, 3.9, { root: 0.3, peak: 0.36, sharp: 1, round: 1 }))
})

export const rump = piece(pins.waist, (art) => {
  spark(art, '-15.6,-23.4 -17.6,-26 -20.8,-26.4', 3, 0.7)
  spark(art, '-11.4,-25 -13,-28 -16.4,-29.4', 3.6, 0.7)
  spark(art, '-7,-26 -8.8,-30 -12.6,-31.8', 4, 0.7)
  const haunch = outline(`
    -2,-26.4 -6,-27 -10.6,-26.4 -15.4,-24.8 -18.8,-20.4 -17.6,-15 -12.4,-12.8 -6,-13.2 -2.4,-13.8 |1.2
    -0.6,-17 -0.2,-20.6 -0.8,-24 -2,-26.4 |`)
  art.hide(haunch, { depth: 0.42 })
  art.row('-3.4,-24 -7,-23 -10,-21.6', 3, [3.4, 2.2], [1.1, 0.7], 1.35, 'fine')
})
export const chest = piece(pins.waist, (art) => {
  const breast = outline(`
    -2,-26.6 1,-28 14,-27 | 15.4,-18.6 11.6,-13.4 5,-12.4 -2,-13.8 |1.6
    -3.8,-16.6 -4.4,-20 -3.6,-23.6 -2,-26.6 |0.8`)
  art.hide(breast, { depth: 0.42 })
  art.belly('14.6,-16.4 11.6,-13.4 5,-12.4 -2,-13.8', '13,-17.4 10,-15.4 4.4,-14.6 -3.5,-16', 7, 0.14)
  art.row('0.6,-24.6 1,-20.6 2.4,-17.4', 3, [3.6, 2.2], [1.1, 0.7], 1.2, 'fine')
  art.pin(...pins.waist, 1.6)
})
export const tail = piece(pins.tail, (art) => {
  art.hide(band('-15.6,-20,7.6 -20,-18.2,6.4 -24,-19.6,5.4', 1.4), { depth: 0.44, to: 0.6 })
  art.row('-18,-19 -21,-18.6', 2, [2.4, 1.8], [0.9, 0.7], 1.4, 'fine')
  art.pin(...pins.tail, 1.3)
})
export const flame = piece(pins.flame, (art) => {
  tongue(art, '-26,-17.6 -34,-18.6 -38.4,-26.6', 4.8, [], { weight: 1.2 })
  tongue(art, '-24,-20 -22.6,-26.4 -18,-29.8', 4.4, [], { weight: 1.2 })
  const slits = [
    [0.2, 0.2, 0.62],
    [-0.36, 0.32, 0.52],
  ]
  tongue(art, '-22.6,-19 -30,-24.6 -27.2,-33.4 -31,-43', 8.6, slits, { root: 0.6, peak: 0.36, round: 1 })
  art.pin(...pins.flame, 1.3)
})

export const thigh = piece([0, 0], (art) => {
  const leg = outline(`
    -6,0.4 -5,-4.2 0,-6.2 4.8,-4.2 6,1 4.2,5.6 2.7,9 |1.4 1.6,11.4 -1,11.6 -2.5,9.4 |0.7 -4.2,5 -6,0.4 |1.5`)
  art.hide(leg, { depth: 0.46 })
  art.soak(1.5, 1, 6, -0.16)
  // One line leads around the hip and down to the knee.
  art.ink('3.8,-1.4 1.2,-4.2 -2.8,-3 -3.6,1 -1.2,4.4 0.2,8.6', 0.9)
  art.row('2.6,1.6 2.3,3.6 1.8,5.4', 3, [2.6, 1.5], [0.9, 0.5], 1.4, 'fine')
  art.pin(0, 0, 1.6)
})
export const arm = piece([0, 0], (art) => {
  spark(art, '0.4,7 -4.6,6.2 -7,1.4', 3.6)
  const leg = outline(`
    -4.2,0.4 -3.6,-3.2 0,-4.8 3.7,-2.8 4.3,1.4 3.2,5.4 2.4,8.2 |1.3 1.4,10.6 -1,10.6 -2.4,8.4 |0.7
    -3.6,4.6 -4.2,0.4 |1.4`)
  art.hide(leg, { depth: 0.46 })
  art.soak(1, 0, 5, -0.16)
  art.ink('2.8,-1.2 0.6,-3 -2.2,-1.8 -2.2,1.4 -0.4,4 0,7.4', 0.76)
  art.row('2,2.4 1.7,4.2 1.3,5.8', 3, [2.2, 1.4], [0.8, 0.4], 1.4, 'fine')
  art.pin(0, 0, 1.6)
})
function shank(art) {
  const leg = outline(`
    -2.5,0 -1.8,-2 0,-2.6 1.8,-2 2.5,0 1.8,4 1.5,8.2 |1 1,9.8 -1,9.8 -1.5,8.2 |0.6 -2.2,3.8 -2.5,0 |1.1`)
  art.hide(leg, { depth: 0.46 })
  art.soak(0.4, 3, 3, -0.2)
  art.cut(leaf('0.5,2.2 0.6,4.6 0,7.2', 0.9, { root: 0.3 }), 'fine')
  art.pin(0, 0, 1.1)
}
export const shin = piece([0, 0], (art) => {
  spark(art, '-0.6,6 -4.6,4.6 -6.2,-0.2', 3.6)
  shank(art)
})
export const forearm = piece([0, 0], shank)
export const paw = piece([0, 0], (art) => {
  for (const claw of ['1.4,2.6 3.6,1.9 4.6,3.9', '4,1.9 6.4,1.5 7.6,3.9', '6.2,0.7 9,0.5 10.6,3.9'])
    art.black(leaf(claw, 1.9, { root: 1, peak: 0.12 }))
  const toes = outline(`
    0,-2.5 -2,-1.7 -2.8,0.6 -2.2,2.8 |0.9 -0.8,3.7 1.2,3.5 1.8,2.3 |0.7 2.6,3.7 4,3.2 4.4,1.7 |0.6
    5.4,3 6.5,2.3 6.8,0.9 5.6,-0.8 3.2,-1.7 0,-2.5 |1.1`)
  art.hide(toes, { depth: 0.38, to: 0.56, from: [-1, -1], end: [6, 3] })
  art.ink('1.8,2.3 1.8,0.9 0.8,0', 0.5)
  art.ink('4.4,1.7 4.2,0.4 3.2,-0.4', 0.5)
})
