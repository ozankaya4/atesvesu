import { plait, sweep } from './sweep.js'
import * as puppet from '../puppet/hide.js'
import { soften } from '../scene/stage.js'
import { dice } from '../scene/basics.js'
import { newCanvas, spread } from './layers.js'
import { fireAndWater } from './fire-and-water.js'

// The name of the game as a shadow puppet: every letter is a piece of dyed hide, laid over its neighbour and
// pinned to it. The letters are Rakkas by Zeynep Akay at a size of 300, with the base line at zero.
const letters = {
  A: 'M188.7-10.8L203.4-10.5L203.4 0L113.1 0L113.1-10.5L127.8-10.8L114-60L63-60L53.1-10.8L68.4-10.5L68.4 0L0.6 0L0.6-10.5L15.3-10.8L82.5-198.6L119.7-203.7L188.7-10.8M65.4-71.1L110.7-71.1L84.3-165Z',
  t: 'M288.3-32.7L293.4-23.7L256.8 2.7Q234.6 2.7 224.6-8.2Q214.5-19.2 214.5-43.5L214.5-123.3L194.4-123.3L194.4-132.9Q207-139.8 221.8-152.5Q236.7-165.3 249-179.4L258.9-176.4L257.4-135L292.5-135L292.5-122.4L256.8-123L256.8-54Q256.8-39.6 262.4-33Q267.9-26.4 277.2-26.4Z',
  e: 'M369.3-139.5Q395.7-139.5 410.8-120.4Q426-101.4 425.7-69L342.9-66.3Q345-48.6 355.2-39.3Q365.4-30 382.2-30Q405.6-30 420.3-42.9L425.7-38.1Q415.2-18 397.3-6.7Q379.5 4.5 359.4 4.5Q332.1 4.5 316-13.7Q300-31.8 300-62.7Q300-81 307.3-99Q314.7-117 326.1-129Q333.9-133.5 346.2-136.5Q358.5-139.5 369.3-139.5M342.3-75.6L381.3-78.9Q381-99.9 375.3-112.2Q369.6-124.5 359.1-126.9Q351.6-119.1 346.9-105.1Q342.3-91.2 342.3-76.5Z',
  s: 'M479.7-112.5Q479.7-104.4 486.1-97.8Q492.6-91.2 505.8-82.2Q522-71.1 530.4-62.1Q538.8-53.1 538.8-39.9Q538.8-28.2 531.9-18Q525-7.8 512.4-1.6Q499.8 4.5 483.6 4.5Q468 4.5 454.1-3Q440.1-10.5 433.5-22.2L459.3-42.9Q471.3-20.4 483.9-6Q489-9.9 492.4-15.1Q495.9-20.4 495.9-25.5Q495.9-33.9 489.8-40Q483.6-46.2 470.7-54.9Q460.2-61.8 453.9-66.9Q447.6-72 443.3-79.2Q438.9-86.4 438.9-95.4Q438.9-106.5 446.3-116.7Q453.6-126.9 466.8-133.2Q480-139.5 496.8-139.5Q509.7-139.5 521.3-133.9Q532.8-128.4 540-120L516.6-96.9Q502.2-115.2 484.8-129.6Q479.7-123 479.7-112.5Z',
  v: 'M93.6-135L145.2-135L145.2-125.4L136.5-125.1L83.4-1.8L53.1 0L5.7-125.1L-3-125.4L-3-135L68.1-135L68.1-125.4L55.5-125.1L81.6-32.7L106.2-125.1L93.6-125.4Z',
  S: 'M65.1-169.2Q65.1-159.6 70.5-151.5Q75.9-143.4 84-137.1Q92.1-130.8 106.2-121.5Q122.7-110.7 132.6-102.5Q142.5-94.2 149.5-82.6Q156.6-71.1 156.6-56.7Q156.6-40.8 147.9-26.8Q139.2-12.9 121.8-4.2Q104.4 4.5 79.8 4.5Q27 4.5 4.8-37.5L38.7-63.6Q53.1-33.9 71.1-6L71.4-6Q80.1-6 87.6-10.7Q95.1-15.3 99.6-22.8Q104.1-30.3 104.1-38.7Q104.1-47.7 98.8-55.4Q93.6-63 85.8-68.8Q78-74.7 64.5-83.1Q48.3-93.3 38.4-101.1Q28.5-108.9 21.4-120.1Q14.4-131.4 14.4-146.1Q14.4-162.6 23.8-176.2Q33.3-189.9 50.9-197.7Q68.4-205.5 92.1-205.5Q115.2-205.5 130-198.2Q144.9-190.8 156.9-177.3L125.4-145.5Q109.5-171.9 93.3-195Q79.8-195 72.5-187.7Q65.1-180.3 65.1-169.2Z',
  u: 'M314.4-29.1L317.7-20.1L276 3.6Q266.4-1.5 261.9-10.3Q257.4-19.2 257.4-33L231.6 4.5Q203.4 4.5 189.9-9.2Q176.4-22.8 176.4-51.3L176.4-125.4L165.3-126.3L165.3-135L218.7-135L218.7-63.3Q218.7-49.8 225.8-42.4Q232.8-35.1 244.5-34.8L257.4-46.8L257.4-125.4L246.6-126.3L246.6-135L299.7-135L299.7-50.4Q299.7-39.3 301.1-33.9Q302.4-28.5 305.4-24.6Z',
}
const dyes = {
  fire: { ink: '#2a0805', deep: '#99120f', hide: '#e2361a', bright: '#ff8f22', cut: 'tongue' },
  flame: { ink: '#4a130a', deep: '#ee6a10', hide: '#ffa41f', bright: '#ffd75a', cut: 'tongue' },
  water: { ink: '#04142a', deep: '#093a80', hide: '#1478c6', bright: '#39bfe2', cut: 'curl' },
  wave: { ink: '#07304a', deep: '#1590b8', hide: '#4cc8d4', bright: '#b4f6e4', cut: 'curl' },
}

// Every piece: its dye, how far it is moved to the right, the letter and the sweeps it is cut from, and the
// lines its openings follow, whose third number is the size an opening may have there.
const pieces = [
  {
    dye: 'flame',
    left: 0,
    sweeps: [
      [
        [102, -174, 9],
        [97, -208, 17],
        [88, -232, 15],
        [94, -260, 8],
        [113, -290, 0],
      ],
      [
        [94, -182, 5],
        [76, -210, 9],
        [66, -232, 5],
        [72, -254, 0],
      ],
      [
        [108, -184, 5],
        [124, -212, 8],
        [127, -236, 4],
        [121, -256, 0],
      ],
    ],
    cuts: [
      [
        [98, -210, 8],
        [91, -234, 8],
        [97, -262, 4],
      ],
    ],
  },
  {
    dye: 'fire',
    left: 0,
    letter: 'A',
    cuts: [
      [
        [164, -14, 8],
        [148, -62, 13],
        [131, -116, 13],
        [116, -160, 9],
      ],
      [
        [34, -18, 6],
        [57, -98, 7],
        [76, -160, 5],
      ],
    ],
  },
  {
    dye: 'fire',
    left: -26,
    letter: 't',
    sweeps: [
      [
        [250, -160, 9],
        [257, -182, 8],
        [252, -206, 0],
      ],
    ],
    cuts: [
      [
        [262, -10, 6],
        [240, -26, 11],
        [235, -62, 12],
        [235, -112, 12],
        [246, -160, 7],
      ],
    ],
  },
  {
    dye: 'fire',
    left: -40,
    letter: 'e',
    cuts: [
      [
        [410, -28, 4],
        [372, -12, 9],
        [336, -24, 12],
        [320, -62, 12],
        [328, -106, 10],
        [348, -130, 4],
      ],
      [
        [405, -76, 8],
        [398, -106, 9],
        [382, -128, 5],
      ],
    ],
  },
  {
    dye: 'fire',
    left: -54,
    letter: 's',
    cuts: [
      [
        [448, -22, 9],
        [470, -4, 4],
        [500, -8, 8],
        [517, -36, 10],
        [496, -64, 12],
        [464, -84, 11],
        [462, -112, 9],
        [486, -134, 3],
        [520, -116, 9],
      ],
    ],
  },
  {
    dye: 'flame',
    left: 0,
    sweeps: [
      [
        [432, -10, 8],
        [444, 16, 12],
        [474, 44, 13],
        [518, 60, 12],
        [564, 63, 9],
        [604, 54, 7],
        [630, 38, 4],
        [634, 18, 0],
      ],
      [
        [444, 10, 8],
        [448, 42, 11],
        [434, 66, 6],
        [408, 80, 0],
      ],
    ],
    cuts: [
      [
        [458, 28, 8],
        [486, 49, 8],
        [524, 61, 7],
        [574, 61, 4],
      ],
    ],
  },
  {
    dye: 'wave',
    left: 612,
    sweeps: [
      [
        [44, -26, 12],
        [12, 0, 13],
        [-26, 26, 12],
        [-66, 44, 10],
        [-98, 38, 8],
        [-114, 18, 6],
        [-108, 1, 4],
        [-95, -1, 3],
        [-91, 7, 0],
      ],
    ],
    cuts: [
      [
        [12, 0, 8],
        [-14, 19, 8],
        [-50, 38, 6],
        [-84, 40, 4],
      ],
    ],
  },
  {
    dye: 'wave',
    left: 612,
    sweeps: [
      [
        [34, -160, 10],
        [24, -196, 16],
        [32, -236, 17],
        [62, -264, 13],
        [94, -262, 8],
        [110, -244, 5],
        [112, -235, 0],
      ],
      [
        [66, -190, 9],
        [80, -220, 12],
        [108, -240, 10],
        [136, -234, 6],
        [148, -218, 4],
        [149, -211, 0],
      ],
      [
        [110, -192, 7],
        [128, -211, 8],
        [151, -215, 6],
        [165, -205, 4],
        [165, -194, 2],
        [156, -191, 0],
      ],
    ],
    cuts: [
      [
        [28, -186, 9],
        [31, -230, 10],
        [57, -259, 8],
        [84, -264, 6],
        [102, -253, 4],
      ],
      [
        [78, -211, 7],
        [91, -231, 7],
        [112, -240, 6],
        [134, -234, 4],
      ],
    ],
  },
  {
    dye: 'water',
    left: 612,
    letter: 'S',
    cuts: [
      [
        [131, -171, 8],
        [117, -188, 6],
      ],
      [
        [36, -160, 11],
        [44, -132, 14],
        [70, -107, 15],
        [108, -84, 15],
        [130, -50, 13],
        [112, -14, 9],
        [80, -3, 4],
      ],
    ],
  },
  {
    dye: 'water',
    left: 592,
    letter: 'u',
    sweeps: [
      [
        [284, -18, 10],
        [308, -16, 14],
        [342, -26, 10],
        [364, -48, 7],
        [362, -68, 4],
        [350, -70, 2],
        [346, -62, 0],
      ],
    ],
    cuts: [
      [
        [197, -130, 9],
        [197, -60, 13],
        [216, -14, 9],
      ],
      [
        [278, -130, 9],
        [278, -60, 13],
        [292, -18, 9],
        [332, -22, 6],
      ],
    ],
  },
]
// Where two pieces are tied together: a disc of dyed hide and a knot of gut string, the same as on the
// puppets. Where the names meet, Fire wears the colour of the friend, as it does on its jaw.
// [left, top, radius, kind, turn]
const pins = [
  [182, -6, 7, 'fire', 0.5],
  [252, -25, 6.4, 'fire', -0.9],
  [386, -92, 6.4, 'fire', 1.3],
  [440, 0, 7, 'fire', -0.3],
  [546, 53, 8.4, 'friend', 0.2],
  [101, -186, 7, 'fire', 0],
  [632, -16, 7, 'water', 0.9],
  [642, -176, 7, 'water', -0.5],
  [762, -60, 7, 'water', 1.7],
]
const knot = (look) => puppet.piece([0, 0], (art) => art.pin(0, 0, 3, look))
const knots = {
  fire: ['fire', knot()],
  water: ['water', knot()],
  friend: ['fire', knot({ depth: 0.36, other: true })],
}
// The small word between them is black: a few cuts for Fire in the one letter, a few for Water in the other.
const ve = [
  {
    letter: 'v',
    left: 0,
    knife: 'tongue',
    line: [
      [34, -122, 15],
      [48, -76, 16],
      [66, -24, 11],
    ],
  },
  {
    letter: 'e',
    left: -152,
    knife: 'curl',
    line: [
      [330, -112, 13],
      [320, -70, 15],
      [334, -30, 13],
      [362, -12, 9],
    ],
  },
]

// How much room a piece takes, from the numbers of its outline.
function boundsOf({ letter, sweeps = [] }, shapes) {
  const numbers = letter ? shapes[letter].match(/-?[\d.]+/g).map(Number) : []
  const edges = [[], []]
  numbers.forEach((value, index) => edges[index % 2].push(value))
  for (const [left, top, half] of sweeps.flat()) {
    edges[0].push(left - half, left + half)
    edges[1].push(top - half, top + half)
  }
  const [near, far, high, low] = edges.flatMap((values) => [
    Math.min(...values) - 12,
    Math.max(...values) + 12,
  ])
  return { left: near, top: high, width: far - near, height: low - high }
}
// The lamp stands behind the middle of the name.
const atesVeSu = {
  box: { left: -14, top: -302, width: 996, height: 396 },
  lamp: [548, -96],
  letters,
  pieces,
  pins,
  small: { left: 494, top: -46, size: 0.4, parts: ve },
}
// Both names share the letters t and e.
export const names = {
  tr: atesVeSu,
  en: { ...fireAndWater, letters: { ...letters, ...fireAndWater.letters } },
}
// Dyed hide with the lamp behind it: the colour is deep where the dye gathered, at every edge and around
// every opening, and it is never even.
function dyedPiece(piece, scale, { pieces, letters: shapes, lamp }) {
  const { letter, sweeps = [], cuts } = piece
  const dye = dyes[piece.dye]
  const room = boundsOf(piece, shapes)
  const outline = new Path2D(letter && shapes[letter])
  for (const points of sweeps) sweep(outline, points)
  const holes = new Path2D()
  for (const line of cuts) plait(holes, line, dye.cut)
  const layer = () => spread(newCanvas(), scale, room.left, room.top, room.width, room.height)
  const whole = (brush, canvas) => brush.drawImage(canvas, room.left, room.top, room.width, room.height)
  const hide = layer()
  const middle = lamp[0] - piece.left
  const dyeing = hide.createRadialGradient(middle, lamp[1], 0, middle, lamp[1], 640)
  dyeing.addColorStop(0, dye.bright)
  dyeing.addColorStop(0.42, dye.hide)
  dyeing.addColorStop(1, dye.deep)
  hide.fillStyle = dyeing
  hide.fill(outline)
  hide.globalCompositeOperation = 'destination-out'
  hide.fill(holes)
  // Everything that is not hide, softened: laid back on the hide it darkens the edges.
  const rest = layer()
  rest.fillStyle = dye.deep
  rest.fillRect(room.left, room.top, room.width, room.height)
  rest.globalCompositeOperation = 'destination-out'
  whole(rest, hide.canvas)
  hide.globalCompositeOperation = 'source-atop'
  const random = dice(4001 + pieces.indexOf(piece) * 97)
  for (let spot = 0; spot < 26; spot++) {
    const [left, top] = [room.left + random() * room.width, room.top + random() * room.height]
    const radius = 10 + random() * 26
    const stain = hide.createRadialGradient(left, top, 0, left, top, radius)
    const color = random() > 0.55 ? dye.deep : dye.bright
    stain.addColorStop(0, color + '66')
    stain.addColorStop(0.6, color + '33')
    stain.addColorStop(1, color + '00')
    hide.fillStyle = stain
    hide.fillRect(left - radius, top - radius, 2 * radius, 2 * radius)
  }
  hide.globalAlpha = 0.9
  whole(hide, soften(rest.canvas, 3))
  hide.globalAlpha = 1
  // The contour is drawn with a broad pen that is held aslant, so it swells and thins with its direction.
  const piecework = layer()
  piecework.strokeStyle = dye.ink
  piecework.lineJoin = 'round'
  const nib = new DOMMatrix().rotate(-40).scale(1, 0.4)
  const paper = new Path2D()
  paper.addPath(outline, nib.inverse())
  piecework.save()
  piecework.transform(nib.a, nib.b, nib.c, nib.d, nib.e, nib.f)
  piecework.lineWidth = 6.4
  piecework.stroke(paper)
  piecework.restore()
  whole(piecework, hide.canvas)
  piecework.lineWidth = 1.1
  piecework.stroke(holes)
  piecework.globalCompositeOperation = 'destination-out'
  piecework.fill(holes)
  return { canvas: piecework.canvas, room, holes, left: piece.left }
}
export function lettering(scale, name) {
  const { box, pieces, pins, small, letters: shapes } = name
  const pen = spread(newCanvas(), scale, box.left, box.top, box.width, box.height)
  const hides = pieces.map((piece) => dyedPiece(piece, scale, name))
  // Where two pieces lie on each other the light has to pass both.
  pen.globalCompositeOperation = 'multiply'
  for (const { canvas, room, left } of hides)
    pen.drawImage(canvas, room.left + left, room.top, room.width, room.height)
  // Light that comes straight through an opening is brighter than the cloth around it.
  pen.globalCompositeOperation = 'destination-over'
  pen.fillStyle = '#fff8e2f0'
  for (const { holes, left } of hides) {
    pen.translate(left, 0)
    pen.fill(holes)
    pen.translate(-left, 0)
  }
  pen.globalCompositeOperation = 'source-over'
  const tied = {}
  for (const [left, top, radius, kind, turn] of pins) {
    const size = radius / 3
    const [dye, steps] = knots[kind]
    const { sheet, ...room } = (tied[kind] ||= puppet.bake(steps, scale * size, dye, true))
    pen.save()
    pen.translate(left, top)
    pen.rotate(turn)
    pen.scale(size, size)
    pen.drawImage(sheet, room.left, room.top, room.width, room.height)
    pen.restore()
  }
  pen.translate(small.left, small.top)
  pen.scale(small.size, small.size)
  for (const { letter, left, knife, line } of small.parts) {
    pen.translate(left, 0)
    pen.fillStyle = '#140a08'
    if (letter) pen.fill(new Path2D(shapes[letter]))
    pen.beginPath()
    plait(pen, line, knife)
    pen.fillStyle = '#fff0cc'
    pen.fill()
    pen.translate(-left, 0)
  }
  return pen.canvas
}
