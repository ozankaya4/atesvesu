import { sweep } from './sweep.js'

// Those who came to watch, seen from behind: two friends, a simit that has been bitten into, and a cat.
// Measured from the middle of the group at the edge of the stage.
const friends = [
  {
    left: -52,
    top: -30,
    tilt: 0.09,
    head: 'M-17 14C-17 -4 -18 -10 -21 -16C-31 -22 -37 -32 -38 -42C-44 -41 -48 -49 -46 -57C-45 -64 -40 -65 -38 -61C-41 -90 -22 -109 1 -109C25 -109 42 -88 39 -61C43 -64 47 -60 46 -53C45 -45 42 -41 38 -42C36 -31 31 -22 21 -16C19 -10 18 -4 18 14Z',
    coat: 'M-104 400C-100 90 -84 28 -46 14C-36 10 -29 4 -25 -3C-12 -10 12 -10 25 -3C29 4 36 10 46 14C80 26 96 90 100 400Z',
    // Short hair that no comb has ever won against.
    hair: [
      [
        [-24, -96, 9],
        [-32, -108, 5],
        [-31, -118, 0],
      ],
      [
        [-8, -102, 11],
        [-10, -118, 6],
        [-2, -127, 0],
      ],
      [
        [10, -102, 11],
        [18, -116, 6],
        [31, -119, 0],
      ],
      [
        [26, -92, 8],
        [38, -100, 4],
        [47, -98, 0],
      ],
      [
        [-12, -4, 6],
        [-8, 6, 4],
        [2, 9, 0],
      ],
    ],
  },
  {
    left: 56,
    top: -14,
    tilt: -0.13,
    head: 'M-14 14C-14 -2 -15 -8 -18 -12C-30 -18 -36 -32 -36 -48C-36 -73 -20 -88 0 -88C20 -88 36 -73 36 -48C36 -32 30 -18 18 -12C15 -8 14 -2 14 14Z',
    coat: 'M-88 400C-84 80 -64 24 -34 10C-24 5 -18 2 -15 -4L15 -4C18 2 24 5 34 10C64 24 86 80 90 400Z',
    // A pony tail with a ribbon.
    hair: [
      [
        [20, -72, 11],
        [44, -84, 14],
        [62, -70, 16],
        [66, -42, 14],
        [58, -18, 9],
        [64, -2, 4],
        [74, 4, 0],
      ],
      [
        [40, -70, 9],
        [52, -44, 8],
        [46, -22, 5],
        [50, -10, 0],
      ],
      [
        [27, -78, 3],
        [24, -94, 7],
        [12, -104, 0],
      ],
      [
        [27, -78, 3],
        [40, -98, 7],
        [54, -103, 0],
      ],
    ],
  },
]
const arm = [
  [
    [-160, 400, 16],
    [-150, 90, 15],
    [-147, 22, 13],
    [-139, -18, 9],
    [-134, -34, 9],
    [-130, -46, 11],
    [-126, -58, 6],
  ],
  [
    [-138, -40, 4],
    [-144, -52, 4.4],
    [-140, -63, 3],
  ],
]
const cat = {
  body: 'M-205 4L-184 4C-178 4 -178 -4 -184 -5C-185 -19 -188 -32 -193 -44C-190 -50 -186 -54 -182 -58L-206 -66C-210 -56 -218 -46 -227 -35C-241 -19 -246 4 -226 4Z',
  // Around the neck, looking to the right.
  neck: [-196, -62],
  head: 'M-13 18C-20 8 -21 -6 -15 -15C-17 -24 -17 -31 -14 -39C-8 -35 -3 -29 0 -23L6 -23C10 -29 14 -33 20 -36C21 -28 20 -21 18 -14C22 -11 26 -7 29 -3C30 1 28 4 24 5C23 9 19 12 14 12L12 20Z',
  whiskers: [
    [
      [21, 1, 0.9],
      [32, -3, 0.8],
      [43, -3, 0],
    ],
    [
      [21, 3, 0.9],
      [32, 4, 0.8],
      [42, 9, 0],
    ],
  ],
}
export function drawFriends(brush) {
  for (const { left, top, tilt, head, coat, hair } of friends) {
    brush.save()
    brush.translate(left, top)
    brush.fill(new Path2D(coat))
    brush.rotate(tilt)
    brush.fill(new Path2D(head))
    brush.beginPath()
    for (const points of hair) sweep(brush, points)
    brush.fill()
    brush.restore()
  }
  brush.beginPath()
  for (const points of arm) sweep(brush, points)
  brush.fill()
  // Twisted dough: the ring swells and thins, and a bite is missing.
  const ring = Array.from({ length: 27 }, (_, index) => {
    const angle = -0.5 + (index / 26) * 5.35
    return [-129 + 17 * Math.cos(angle), -66 + 17 * Math.sin(angle), 5.4 + (index % 2) * 1.4]
  })
  brush.beginPath()
  sweep(brush, ring, 5)
  brush.fill()
}
export const catNeck = cat.neck
// `gaze` turns its head, `flick` lifts the end of its tail.
export function drawCat(brush, gaze, flick) {
  brush.fill(new Path2D(cat.body))
  brush.beginPath()
  sweep(brush, [
    [-226, -2, 6],
    [-252, 0, 6],
    [-272, -6, 5.4],
    [-284, -22 - flick * 6, 4.6],
    [-278 - flick * 10, -38 - flick * 8, 3.6],
    [-266 - flick * 18, -38 - flick * 12, 0],
  ])
  brush.fill()
  brush.save()
  brush.translate(...cat.neck)
  brush.rotate(gaze)
  brush.fill(new Path2D(cat.head))
  brush.beginPath()
  for (const points of cat.whiskers) sweep(brush, points)
  brush.fill()
  brush.restore()
}

// A moth that cannot leave the lamp alone, with its wings spread, 60 wide.
const wings = [
  'M1 -5C5 -16 16 -23 30 -22C30 -12 23 0 10 5C5 5 1 2 1 -5Z',
  'M2 3C10 3 19 8 19 15C17 21 8 20 2 11Z',
]
export function drawMoth(brush) {
  for (const side of [1, -1]) {
    brush.save()
    brush.scale(side, 1)
    for (const wing of wings) brush.fill(new Path2D(wing))
    brush.beginPath()
    sweep(brush, [
      [1, -8, 0.8],
      [5, -15, 0.7],
      [11, -19, 0],
    ])
    brush.fill()
    brush.globalCompositeOperation = 'destination-out'
    brush.beginPath()
    sweep(brush, [
      [13, -8, 0],
      [18, -13, 2.4],
      [24, -16, 0],
    ])
    sweep(brush, [
      [8, 9, 0],
      [12, 13, 1.5],
      [15, 15, 0],
    ])
    brush.fill()
    brush.restore()
  }
  brush.beginPath()
  sweep(brush, [
    [0, -11, 1.5],
    [0, -5, 3],
    [0, 6, 2.6],
    [0, 17, 0],
  ])
  brush.fill()
}
