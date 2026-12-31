import { piece } from './hide.js'
import { outline, leaf, band } from './pen.js'

// Su in his rest pose, one unit of the scene per unit, facing right. The ground is at 0 and the hips stand
// above 0. Every piece turns around its pin.
export const pins = {
  hip: [-11.8, -17.7],
  shoulder: [8.2, -18.8],
  waist: [-2, -19],
  mane: [-1.6, -32],
  // The head is drawn a little higher than the place on the neck where it hangs.
  neck: [3.4, -39],
  nape: [4.4, -36.2],
  tail: [-13.4, -18.4],
  bend: [-22.8, -11.3],
  rise: [-30.3, -13.1],
  fin: [-33.3, -20.5],
}
// The legs hang straight down from their pins.
export const bones = { front: { upper: 8.6, lower: 8.6 }, rear: { upper: 9.2, lower: 8.8 } }

// A breaking wave. Slits of light run along it, given as [aside, from, to], and become shorter to its lip.
function wave(art, spine, width, slits, { weight = 1.6, ...form } = {}) {
  const look = { root: 0.9, peak: 0.3, sharp: 1.05, weight, thin: weight * 0.7, ...form }
  const shape = leaf(spine, width, look)
  art.hide(shape, { depth: 0.86, to: 0.04, pool: 0.6 })
  for (const [aside, from, to] of slits)
    art.cut(leaf(shape.along(aside, from, to), width * 0.15, { root: 0.1, peak: 0.4, round: 1 }))
  art.ink(shape.along(-0.05, 0.62, 0.92), 0.26, 'fine', { peak: 0.3 })
}
// Small fins on the back, the tail and the joints.
const fringe = (art, spine, width, depth = 0.6) =>
  art.hide(leaf(spine, width, { root: 0.9, peak: 0.23, weight: 0.85 }), { depth, to: 0, pool: 0.5 })
// Every scale is a crescent of light.
const scales = (art, line, count, sizes, widths, only) => art.row(line, count, sizes, widths, 1.5, only)

export const quiff = piece([4, -48], (art) => {
  wave(art, '2.6,-46 -3.4,-48.4 -6.4,-53.4 -3.4,-57 -0.8,-55.2', 5, [[0.2, 0.2, 0.7]], { weight: 1.4 })
  fringe(art, '12,-58.4 16.6,-59 18.8,-55.6', 3, 0.3)
  fringe(art, '14.6,-56.6 18.4,-55.8 18.9,-52.2', 3, 0.3)
  const slits = [
    [0.42, 0.1, 0.72],
    [0, 0.16, 0.62],
    [-0.42, 0.24, 0.5],
  ]
  wave(art, '6.4,-46 0.2,-51 2.4,-57.2 9.6,-58.8 15.2,-55.6 13.4,-52.4', 7.6, slits)
})
// Waves of different size, as they come in from the open sea.
export const mane = piece(pins.mane, (art) => {
  wave(art, '2,-38.6 -3.6,-39 -7.6,-42 -6.6,-45.2 -4,-44.6', 4.6, [[0.2, 0.24, 0.68]], { weight: 1.4 })
  const slits = [
    [0.36, 0.14, 0.74],
    [-0.1, 0.18, 0.62],
    [-0.5, 0.26, 0.46],
  ]
  wave(art, '-0.6,-33 -8,-31.8 -13.8,-36 -12.6,-41.4 -8.8,-40.6', 7.4, slits)
})

// The jaw and the skull turn around the same pin. A piece of the face holds the whole skull, so that one copy
// is enough for a look.
const pinned = [5.4, -39.4]
const smile = '20.4,-38.6 13.6,-38.5 8,-40.6'
export const jaw = piece(pinned, (art) => {
  const beard = leaf('17,-37.4 20.8,-30.4 27.2,-29.4 30.2,-35', 7, { root: 0.86, peak: 0.24, weight: 0 })
  const slit = { root: 0.1, peak: 0.36, round: 1 }
  art.black(beard)
  art.cut(leaf(beard.along(0.24, 0.26, 0.74), 1.4, slit))
  art.cut(leaf(beard.along(-0.34, 0.3, 0.56), 0.8, slit), 'fine')
  art.black(outline('7,-39.6 12,-41.4 22,-41 25,-40.4 24,-37.4 14,-36.4 7,-39.6'))
  const chin = outline(`
    26.4,-40 ${smile} |0.6 5.2,-40.4 3.6,-38 5.4,-35.6 |1
    12,-34.2 19,-34.6 24.6,-35.6 |1.3 26.6,-37.8 26.4,-40 |0.8`)
  art.hide(chin, { depth: 0.52, to: 0.34, from: [6, -38], end: [25, -38] })
  art.hatch('24,-36 18.6,-34.9 12,-34.5 6.4,-35.6', 1.5, 1.9, 0.7)
})
function skull(art) {
  const head = outline(`
    -2,-37.4 -2.6,-44 1.6,-50 8.4,-52.2 14.6,-50.2 |1.1 18.2,-46.6 22,-46 25.8,-48.8 |0.8
    28.6,-46 28,-43.2 26.2,-42.2 |1 27.4,-41 26.4,-40 |0.7
    ${smile} |1 6.4,-37.4 2.6,-35.4 -2,-37.4 |1.4`)
  art.hide(head, { depth: 0.44 })
  art.soak(22, -43, 6, -0.34)
  art.soak(3, -40, 6, -0.26)
  art.soak(8, -50.6, 6, 0.2)
  // The smile ends in a small curl. He knows something.
  art.ink('7.8,-42.8 6.6,-43.7 5.6,-42.6 7.4,-40.8 11.6,-39.1', 0.7, null, { tip: 2 })
  art.ink('27.2,-43 24.4,-42.8 23.4,-44.4 24.8,-45.6 26,-44.8', 0.66)
  art.ink('20.8,-44.8 20,-43 20.8,-41.4', 0.36, 'fine')
  art.hatch('27.2,-47.6 28.5,-45.4 28,-43.6', 1.3, 1.9, 0.6)
  scales(art, '1,-46.4 0,-42.6', 2, [2.8, 2.2], [1, 0.8], 'fine')
  // The pin of his jaw has the colour of his friend.
  art.pin(3.2, -38.8, 1.6, { depth: 0.36, other: true })
}
const face = (draw) =>
  piece(pinned, (art) => {
    skull(art)
    draw(art)
  })
// The open eye. Its parts have names because on the stage of the theatre the pupil wanders.
export const gaze = {
  white: '18.6,-44 15.4,-46.6 10.4,-47 6.4,-45 | 9.8,-43 14.4,-42.6 18.6,-44',
  pupil: '10.6,-46.8 11,-44.2 13,-42.9 15.2,-43.6 15.8,-46.4 | 13.2,-47 10.6,-46.8',
  lids: [
    ['19.2,-43.4 15.4,-46.7 10.4,-47.1 6.4,-45 3.8,-45', 1.1, { peak: 0.46 }],
    ['18.6,-44 14.4,-42.5 9.8,-42.9 6.4,-45', 0.5],
  ],
}
export const eye = face((art) => {
  art.cut(outline(gaze.white))
  art.black(outline(gaze.pupil))
  for (const [line, weight, look] of gaze.lids) art.ink(line, weight, null, look)
})
export const lid = face((art) => {
  art.ink('19.2,-44 14.4,-42.4 9.8,-42.9 6.4,-45 3.8,-45', 1.25)
  art.ink('16.6,-45.8 12.6,-46.8 8.6,-46', 0.4, 'fine')
})
export const squint = face((art) => {
  art.cut(outline('18.6,-44 14.8,-45.6 10,-45.8 6.4,-45 | 9.8,-43.2 14.4,-42.7 18.6,-44'))
  art.black(outline('10.8,-45.8 11.4,-43.6 13,-42.9 15,-43.4 15.6,-45.4 | 13.2,-45.9 10.8,-45.8'))
  art.ink('19.2,-43.4 14.8,-45.8 10,-46 6.4,-45 3.8,-45', 1.3, null, { peak: 0.46 })
  art.ink('18.6,-44 14.4,-42.5 9.8,-43 6.4,-45', 0.7)
})
export const wince = face((art) => {
  art.ink('6.4,-47 11.4,-46.2 17,-44.2', 1.2, null, { peak: 0.6 })
  art.ink('17,-44.2 11.4,-43.4 7.6,-41.8', 1.1, null, { peak: 0.4 })
})
// Raised a little higher than anything here deserves.
export const brow = piece([17, -47.6], (art) => {
  const arch = '19,-45.8 16,-49.2 10.4,-50 5.4,-47.8 2.4,-49'
  art.black(leaf(arch, 2.3, { root: 0.3, peak: 0.34, sharp: 1, round: 1 }))
})

export const rump = piece(pins.waist, (art) => {
  fringe(art, '-12.6,-22.4 -15.8,-24.8 -18.6,-23.4', 2.6)
  fringe(art, '-8.6,-23 -12.2,-26.6 -15.4,-25.4', 3.2)
  fringe(art, '-4,-23.6 -7.8,-28.6 -11.6,-27.6', 3.8)
  const haunch = outline(`
    -2,-24.6 -6,-24.4 -10.6,-23.8 -15.4,-22.8 -18.6,-18.6 -15.4,-13.4 -8,-13.2 -2.4,-13.8 |1.2
    -0.6,-16.4 -0.2,-19.4 -0.8,-22.4 -2,-24.6 |`)
  art.hide(haunch, { depth: 0.36 })
  scales(art, '-4.2,-21.4 -7.4,-19.8 -10.6,-19.4', 3, [2.8, 2], [1.1, 0.8], 'fine')
})
// Neck and breast are one hide, in one line from the nape to the belly.
export const chest = piece(pins.waist, (art) => {
  const breast = outline(`
    -0.4,-39.4 10,-38.6 | 7,-33.4 8.4,-28.2 12.8,-23.2 13.4,-17.6 9.4,-13.4 3,-12.8 -2,-13.8 |1.6
    -3.8,-16.2 -4.2,-19.2 -3.6,-22.2 -2.4,-24.6 |0.8 -1.8,-28.6 -3.2,-33.4 -0.4,-39.4 |1.2`)
  art.hide(breast, { depth: 0.36 })
  // A pale band leads from the throat to the seam, and behind the haunch on to the tip of the tail.
  const throat = '9,-37 7,-33.4 8.4,-28.2 12.8,-23.2 13.4,-17.6 9.4,-13.4 3,-12.8 -2,-13.8'
  art.belly(throat, '5.6,-37 3.8,-32.6 5,-27.6 9,-22.6 9.6,-18.6 7,-15.8 2.4,-14.9 -3.5,-15.8', 15, 0.1)
  scales(art, '1.6,-36.6 1.2,-32 2.9,-27 5.8,-22.8', 5, [1.9, 2.7], [0.9, 1.2])
  scales(art, '-1.6,-34.6 -1.3,-29.8 0,-25.4 2.2,-21.4', 4, [1.8, 2.5], [0.8, 1.1], 'fine')
  art.pin(...pins.waist, 1.5)
})
const link = (from, text, count, [first, last]) =>
  piece(from, (art) => {
    const shape = band(text, 1.4, 1)
    art.hide(shape, { depth: 0.4 })
    // The pale underside comes to a point behind the disc.
    const outside = shape.along(-0.94, 0, 1, 30)
    const inside = shape.along(-0.3, 0, 1, 30).map((point, index) => {
      const open = Math.sin(Math.min(1, index / 14) * Math.PI * 0.5)
      return point.map((value, axis) => outside[index][axis] + (value - outside[index][axis]) * open)
    })
    art.belly(outside, inside, count * 2, 0.1)
    scales(art, shape.along(0.42, 0.24, 0.84), count, [first, last], [first * 0.36, last * 0.36], 'fine')
    art.pin(...from, 1.3)
  })
export const tail = link(pins.tail, '-13.4,-18.4,8.2 -17.9,-13.7,7.2 -22.8,-11.3,6.2', 4, [2.6, 2.1])
export const bend = link(pins.bend, '-22.8,-11.3,6 -26.9,-10.9,5.6 -30.3,-13.1,5', 3, [2.1, 1.8])
export const rise = link(pins.rise, '-30.3,-13.1,4.9 -32.8,-16.5,4.7 -33.3,-20.5,4.5', 3, [1.8, 1.5])
export const fin = piece(pins.fin, (art) => {
  fringe(art, '-33,-23.3 -28.3,-23.9 -27.3,-19.7', 2.7, 0.36)
  fringe(art, '-32.4,-27.2 -26.6,-28.7 -25.1,-24.2', 3.1, 0.36)
  const slits = [
    [0.4, 0.16, 0.7],
    [0, 0.22, 0.62],
    [-0.4, 0.3, 0.52],
  ]
  const spine = '-33.1,-18.6 -34.8,-26.9 -30.1,-33.8 -23.2,-33.8 -20.9,-28.7'
  wave(art, spine, 8, slits, { root: 0.56, peak: 0.36, round: 1 })
  art.pin(...pins.fin, 1.2)
})

export const thigh = piece([0, 0], (art) => {
  const leg = outline(`
    -5.2,0.6 -4.4,-3.4 0,-4.9 4.2,-3.4 5.2,1 3.6,5.4 2.4,9 |1.3 1.4,11.2 -0.9,11.4 -2.2,9.4 |0.7
    -3.8,5 -5.2,0.4 |1.4`)
  art.hide(leg, { depth: 0.4 })
  art.soak(1, 1, 5.6, -0.16)
  // One line leads around the hip and down to the knee.
  art.ink('3.2,-1 1,-3.3 -2.4,-2.6 -3.2,0.8 -1,4 0.2,8.4', 0.8)
  scales(art, '2.2,1.8 2,3.7 1.6,5.4', 3, [2.2, 1.4], [0.8, 0.5], 'fine')
  art.pin(0, 0, 1.6)
})
export const arm = piece([0, 0], (art) => {
  fringe(art, '0.4,7.4 -4,7.4 -6.6,3.6 -5.4,1.8', 3)
  const leg = outline(`
    -3.7,0.4 -3.2,-3 0,-4.4 3.2,-2.6 3.8,1.4 2.8,5.4 2.1,8.4 |1.2 1.2,10.6 -0.9,10.6 -2.1,8.6 |0.7
    -3.2,4.6 -3.7,0.4 |1.3`)
  art.hide(leg, { depth: 0.4 })
  art.soak(1, 0, 4.6, -0.16)
  art.ink('2.4,-1 0.4,-2.8 -2,-1.6 -2,1.4 -0.4,4 0,7.4', 0.7)
  scales(art, '1.8,2.6 1.5,4.4 1.1,6', 3, [1.8, 1.2], [0.7, 0.4], 'fine')
  art.pin(0, 0, 1.6)
})
function shank(art) {
  const leg = outline(`
    -2.2,0 -1.6,-1.8 0,-2.4 1.6,-1.8 2.3,0 1.5,4.4 1.3,8.6 |0.9 0.9,10 -0.9,10 -1.3,8.6 |0.6
    -1.9,4 -2.2,0 |1`)
  art.hide(leg, { depth: 0.44 })
  art.soak(0.4, 3, 3, -0.2)
  art.cut(leaf('0.4,2.2 0.5,4.8 0,7.6', 0.8, { root: 0.3 }), 'fine')
  art.pin(0, 0, 1)
}
export const shin = piece([0, 0], (art) => {
  fringe(art, '-0.6,6.4 -4.2,6.4 -6.2,2.6 -4.8,1.2', 3.2)
  shank(art)
})
export const forearm = piece([0, 0], shank)
export const paw = piece([0, 0], (art) => {
  for (const claw of ['1.2,2.6 3.2,2 4,3.8', '3.6,2 5.6,1.7 6.6,3.8', '5.6,1 8,0.9 9.4,3.8'])
    art.black(leaf(claw, 1.6, { root: 1, peak: 0.12 }))
  const toes = outline(`
    0,-2.2 -1.7,-1.5 -2.4,0.6 -1.9,2.8 |0.9 -0.6,3.7 1,3.5 1.6,2.4 |0.6 2.4,3.7 3.6,3.2 4,1.9 |0.5
    4.9,3 5.9,2.4 6.2,1.1 5,-0.5 2.8,-1.4 0,-2.2 |1`)
  art.hide(toes, { depth: 0.38, to: 0.54, from: [-1, -1], end: [6, 3] })
  art.ink('1.6,2.4 1.6,1.1 0.7,0.2', 0.44)
  art.ink('4,1.9 3.8,0.7 2.9,-0.1', 0.44)
})
