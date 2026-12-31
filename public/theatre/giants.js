import { plait, sweep } from './sweep.js'

// Close to the lamp even a small dragon throws the shadow of a giant. The two giants are measured like the
// lettering, because their heads meet in the valley between the flame of the A and the wave of the S. Both
// heads look to the right around their eye; the second giant is mirrored.
const heads = [
  // Skull and upper jaw with a curled snout, lower jaw, ear.
  'M-86 -2C-78 -44 -44 -66 -8 -62C10 -60 22 -50 34 -42C50 -34 62 -46 78 -50C92 -54 106 -48 108 -36C109 -27 100 -21 93 -26C90 -29 92 -34 96 -34C88 -38 84 -30 86 -22C88 -12 98 -8 100 2C92 0 88 -2 84 -6L80 10L72 -7C58 -8 46 -2 38 2L33 14L27 6C12 12 4 20 -2 30C16 34 30 40 44 41L48 30L55 42C68 42 78 36 88 40C98 45 96 58 86 58C82 58 80 54 82 51C74 56 60 64 42 64C24 66 6 64 -10 58C-22 76 -50 80 -74 70C-92 50 -92 22 -86 -2Z',
  'M-86 -2C-82 -42 -50 -64 -14 -60C12 -57 28 -42 46 -36C62 -31 78 -34 90 -28C104 -20 106 -4 98 4C94 -4 88 -4 82 -4L78 8L70 -3C56 -3 44 0 34 6L30 16L24 9C12 14 4 22 0 32C20 34 34 38 50 37C66 36 80 32 92 36C90 48 76 56 58 60C36 65 8 66 -12 58C-24 74 -50 80 -74 70C-92 50 -92 22 -86 -2Z',
]
const eyes = [
  'M-14 -22C-4 -38 18 -40 34 -26C20 -16 0 -14 -14 -22Z',
  'M-16 -20C-4 -36 16 -38 32 -22C18 -14 0 -12 -16 -20Z',
]
const bodies = [
  {
    // Where the small dragon stands when the neck is as it is drawn here.
    home: -155,
    neck: [
      [-40, 8, 44],
      [-120, 4, 42],
      [-215, 24, 46],
      [-300, 90, 52],
      [-345, 200, 58],
      [-338, 320, 60],
    ],
    // Horns, then the mane: tongues that rise from the neck and lean back.
    mane: [
      [
        [-34, -44, 8],
        [-66, -84, 9],
        [-106, -102, 6],
        [-146, -96, 0],
      ],
      [
        [-58, -26, 10],
        [-96, -56, 11],
        [-140, -66, 7],
        [-176, -52, 0],
      ],
      [
        [-96, -10, 20],
        [-140, -46, 20],
        [-186, -62, 12],
        [-236, -46, 0],
      ],
      [
        [-160, 0, 22],
        [-212, -28, 22],
        [-262, -34, 13],
        [-312, -8, 0],
      ],
      [
        [-226, 24, 24],
        [-284, 8, 24],
        [-334, 16, 14],
        [-376, 56, 0],
      ],
      [
        [-284, 72, 26],
        [-342, 74, 24],
        [-384, 104, 14],
        [-408, 160, 0],
      ],
      [
        [-322, 150, 26],
        [-376, 172, 24],
        [-404, 220, 13],
        [-410, 280, 0],
      ],
      [
        [-4, 60, 9],
        [-14, 88, 10],
        [-40, 106, 6],
        [-70, 104, 0],
      ],
      [
        [-44, 66, 10],
        [-60, 92, 9],
        [-90, 104, 5],
        [-120, 96, 0],
      ],
    ],
    breath: [
      [
        [4, 30, 4],
        [44, 22, 7],
        [84, 24, 7],
        [118, 12, 5],
        [140, -8, 0],
      ],
      [
        [84, 24, 5],
        [112, 32, 5],
        [134, 28, 0],
      ],
    ],
  },
  {
    home: -325,
    neck: [
      [-40, 8, 44],
      [-120, 6, 42],
      [-215, 22, 46],
      [-306, 74, 52],
      [-378, 164, 58],
      [-414, 286, 62],
    ],
    // A fin for an ear, then breakers that roll towards the head.
    mane: [
      [
        [-40, -22, 16],
        [-78, -46, 21],
        [-86, -84, 17],
        [-60, -110, 10],
        [-24, -108, 5],
        [-8, -88, 3],
        [-20, -76, 0],
      ],
      [
        [-104, -2, 26],
        [-154, -24, 30],
        [-168, -70, 23],
        [-138, -106, 12],
        [-94, -106, 6],
        [-74, -84, 3],
        [-88, -70, 0],
      ],
      [
        [-176, 12, 26],
        [-220, -4, 24],
        [-236, -40, 17],
        [-214, -66, 9],
        [-184, -62, 5],
        [-174, -46, 0],
      ],
      [
        [-246, 38, 32],
        [-306, 18, 36],
        [-330, -38, 27],
        [-300, -82, 14],
        [-248, -84, 7],
        [-226, -58, 3],
        [-242, -42, 0],
      ],
      [
        [-322, 100, 30],
        [-372, 94, 27],
        [-396, 58, 18],
        [-378, 28, 9],
        [-346, 28, 5],
        [-334, 44, 0],
      ],
      [
        [-366, 168, 36],
        [-432, 168, 38],
        [-474, 118, 27],
        [-458, 66, 14],
        [-406, 52, 7],
        [-378, 72, 3],
        [-390, 92, 0],
      ],
      [
        [-14, 56, 9],
        [-22, 84, 9],
        [-6, 104, 6],
        [20, 100, 4],
        [22, 86, 0],
      ],
      [
        [-54, 64, 10],
        [-70, 92, 9],
        [-56, 118, 6],
        [-30, 118, 4],
        [-26, 104, 0],
      ],
    ],
    breath: [
      [
        [88, -14, 4],
        [122, -24, 4],
        [150, -8, 3],
        [172, 6, 2],
        [190, -4, 0],
      ],
      [
        [84, 44, 3],
        [112, 56, 3],
        [140, 48, 2],
        [160, 58, 0],
      ],
    ],
  },
]
export const giantPlaces = [
  { left: 262, top: -236, size: 0.94, face: 1 },
  { left: 548, top: -236, size: 0.94, face: -1 },
]
// Between their mouths burns the lamp.
export const lampPlace = [408, -222]
// `root` is the place of the small dragon that throws the shadow: the neck rises out of it and swells on its
// way up. The further out the dragon stands, the wider is the bow of the neck.
export function giant(brush, role, root) {
  const { neck, mane, breath, home } = bodies[role]
  const swing = Math.max(0, home - root[0]) * 0.45
  const bent = neck.map(([across, down, half], index) => [
    across - (swing * Math.max(0, index - 2)) / 3,
    down,
    half,
  ])
  const [across, down, half] = bent.at(-1)
  const bow = [(across * 1.5 + root[0]) / 2.5 - 20, down + (root[1] - down) * 0.5, half * 0.8]
  const body = [...bent, bow, [root[0], root[1], half * 0.35]]
  for (const points of [body, ...mane, ...breath]) {
    brush.beginPath()
    sweep(brush, points)
    brush.fill()
  }
  brush.fill(new Path2D(heads[role]))
  brush.save()
  brush.globalCompositeOperation = 'destination-out'
  brush.fill(new Path2D(eyes[role]))
  brush.beginPath()
  plait(
    brush,
    body.slice(1).map(([left, top, room]) => [left, top, room * 0.62]),
    role ? 'curl' : 'tongue',
  )
  brush.fill('evenodd')
  brush.restore()
  brush.beginPath()
  brush.ellipse(12, -27, 4.4, 7.5, 0.2, 0, 7)
  brush.fill()
}
