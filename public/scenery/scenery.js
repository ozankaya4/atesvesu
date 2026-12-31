import { sceneWidth, sceneHeight } from '../scene/outline.js'
import { full } from '../scene/leather.js'
import {
  walk,
  swell,
  open,
  outline,
  piece,
  reed,
  reeds,
  band,
  saz,
  fan,
  curl,
  disc,
  arch,
  rhomb,
  tear,
  placed,
} from './knife.js'
import {
  flier,
  flock,
  guide,
  hoopoe,
  feather,
  songbird,
  singer,
  alighting,
  gull,
  stork,
  clatter,
  peacock,
  fish,
  watching,
  grazing,
  gazelle,
  cat,
  camel,
  harness,
  litter,
  goods,
  leader,
  hacivat,
  karagoz,
  hodja,
  hezarfen,
} from './figures.js'

// The far scenery behind the leather, one for each branch of the tree. A scenery has three planes, the
// farthest first, and every plane is painted in one colour on a field of 1200 by 680.

const quarterTurn = Math.PI / 2

// Bands of cloud as the miniature painters took them over from the painters of China.
function cloud(pen) {
  for (const [line, widths] of [
    [
      [[-190, 30], [-120, 10], [-50, 22], [10, 4], ...curl(56, -26, 34, 1.5, -1.3)],
      [0, 10, 18, 18, 15, 11, 8, 5, 2],
    ],
    [
      [[190, 26], [120, 12], [60, 28], [6, 20], ...curl(-42, -14, 34, 1.6, 1.3)],
      [0, 9, 16, 18, 15, 11, 7, 4, 2],
    ],
    [
      [[-20, 24], [-70, 20], ...curl(-108, -10, 26, 1.5, 1.25)],
      [0, 12, 13, 10, 7, 4, 2],
    ],
    [
      [[40, 22], [84, 24], ...curl(118, 0, 22, 1.6, -1.2)],
      [0, 12, 12, 9, 6, 3, 2],
    ],
  ])
    reed(pen, line, widths)
}
// Darkness around a light, so that the light seems to shine.
function veil(pen, left, top, radius) {
  const color = pen.fillStyle
  const shade = pen.createRadialGradient(left, top, radius * 0.2, left, top, radius)
  shade.addColorStop(0, color)
  shade.addColorStop(1, color + '00')
  pen.fillStyle = shade
  pen.fillRect(left - radius, top - radius, radius * 2, radius * 2)
  pen.fillStyle = color
}

// A flame of dark green: a cypress, a little bent by the wind.
function cypress(pen) {
  outline(pen, '0,0 -26,-26 -46,-120 -40,-250 -20,-370 10,-470! 24,-370 42,-250 46,-120 26,-26')
  open(pen, () => {
    reeds(
      pen,
      [0, 7, 6, 0],
      '-24,-40 -30,-140 -14,-230',
      '4,-20 -4,-130 12,-250',
      '26,-60 30,-160 14,-260',
      '-26,-190 -20,-280 0,-370',
      '18,-230 20,-310 8,-400',
    )
  })
}
// Above two panes under an arch, below the lattice through which one sees the street without being seen.
function casement(pen, left, top) {
  open(pen, () => {
    for (const side of [-1, 1])
      outline(pen, [
        [left + side * 2.5, top + 44, true],
        [left + side * 2.5, top - 6, true],
        [left + side * 12, top - 1],
        [left + side * 19, top + 14],
        [left + side * 19, top + 44, true],
      ])
    for (let row = 0; row < 5; row++)
      for (let column = 0; column < 3 - (row % 2); column++)
        rhomb(pen, left + (column - 1 + (row % 2) / 2) * 13, top + 58 + row * 10, 5.5, 7.5)
  })
}
// Every storey reaches a little farther over the street than the one below, on curved brackets.
function house(pen, wide, rows) {
  const storeys = [
    [0, 0, 196],
    [58, 186, 372],
    [100, 362, 540],
  ]
  storeys.forEach(([out, low, high], storey) => {
    outline(pen, [
      [-wide, -low, true],
      [-wide, -high, true],
      [out, -high, true],
      [out - 7, -low, true],
    ])
    if (storey)
      for (const back of [0, 74])
        reed(
          pen,
          [
            [storeys[storey - 1][0] - 10 - back, -low + 78],
            [out - 36 - back, -low + 44],
            [out - 8 - back, -low - 6],
          ],
          [5, 9, 16],
        )
  })
  outline(pen, [
    [-wide, -530, true],
    [-wide, -664, true],
    [-120, -640],
    [0, -600],
    [100, -566],
    [184, -556, true],
    [176, -540, true],
    [100, -534],
  ])
  for (let drop = 0; drop < 7; drop++) tear(pen, 112 + drop * 10, -538 - drop, quarterTurn, 15, 9)
  rows.forEach((lefts, storey) => lefts.forEach((left) => casement(pen, left, -storeys[storey][2] + 40)))
  open(pen, () => {
    for (const [out, height] of [
      [44, 190],
      [88, 366],
    ])
      for (let left = out; left > -wide; left -= 17) tear(pen, left, -height - 4, quarterTurn, 9, 6)
    // Tiles.
    for (const row of [0, 1, 2])
      for (let tile = 0; tile < 9; tile++)
        reed(
          pen,
          [
            [96 - tile * 34 - row * 14, -553 - tile * 11 + row * 8],
            [78 - tile * 34 - row * 14, -559 - tile * 11 + row * 8],
          ],
          [6, 6],
        )
  })
}
function nest(pen) {
  outline(pen, '-64,2! -40,-8 0,-10 44,-8 66,4! 44,26 0,34 -44,26')
  reeds(pen, [2, 5, 2], '-80,10 -20,4 62,20', '-58,24 10,14 84,6', '-70,-4 0,8 70,24')
}
// The washing: shirt, wide trousers, towel, a single sock.
const washing = {
  shirt: '-24,0! -62,20! -50,44! -30,33! -33,96! 32,98! 29,33! 48,44! 60,20! 24,0! 10,9 -10,9',
  trousers: '-28,0! 28,0! 44,34 48,78 32,112! 16,112! 7,72 -7,72 -16,112! -32,112! -48,78 -44,34',
  towel: '-25,0! 25,0! 28,74! -22,78!',
  sock: '-8,0! 8,0! 8,27 23,38 21,49 -2,49 -9,36',
}
function fountain(pen) {
  outline(pen, '-128,0! -124,-16! 124,-16! 128,0!')
  outline(pen, '-88,-12! -84,-172! 84,-172! 88,-12!')
  outline(
    pen,
    `-160,-166! -126,-186 -86,-200 -44,-216 0,-240 44,-216 86,-200 126,-186 160,-166! 112,-168
    60,-160 0,-164 -60,-160 -112,-168`,
  )
  outline(pen, '-36,-214! -30,-242 0,-272! 30,-242 36,-214!')
  open(pen, () => {
    outline(pen, '-46,-46! -46,-116 -30,-138 0,-154! 30,-138 46,-116 46,-46!')
    for (const side of [-66, 66])
      outline(pen, [
        [side - 9, -92],
        [side, -134, true],
        [side + 9, -92],
        [side, -50, true],
      ])
  })
  outline(pen, '-26,-46! -26,-106 0,-126! 26,-106 26,-46!')
  outline(pen, '-54,-54! 54,-54! 44,-26 -44,-26')
  open(pen, () => {
    disc(pen, 0, -94, 7)
    reed(pen, '0,-82 3,-66 3,-54', [4, 5, 6])
  })
}
function pine(pen) {
  reed(pen, '0,0 6,-60 -4,-120', [12, 9, 7])
  outline(pen, '-74,-112 -50,-140 -10,-156 34,-150 70,-124 56,-108 10,-114 -40,-102')
}
// Every Karagöz play begins like this: Hacivat stands in the street and calls, until Karagöz has enough.
const quarter = {
  name: 'the old quarter',
  planes: [
    (pen) => {
      outline(
        pen,
        `-20,700! -20,520 200,500! 214,472 250,452! 290,470 300,492! 372,480! 384,442 428,420!
        474,436 486,466! 560,440! 574,404 616,384! 664,400 676,430! 742,424! 752,386 800,366! 846,384
        858,414! 960,390 1100,400 1220,370 1220,700!`,
      )
      for (const [left, top, size] of [
        [520, 452, 0.8],
        [712, 428, 1],
        [905, 402, 0.7],
      ])
        placed(pen, left, top, size, 0, pine)
    },
    (pen) => {
      pen.save()
      pen.transform(0.86, -0.035, 0.06, 0.84, 140, 744)
      house(pen, 400, [
        [-60, -130],
        [-6, -56, -150],
        [44, -6, -100, -150],
      ])
      outline(pen, '-44,-600! -44,-690! 4,-690! 4,-600!')
      placed(pen, -20, -706, 1.05, 0, nest)
      placed(pen, -42, -712, 0.92, 0, clatter)
      placed(pen, 16, -712, 0.9, 0, stork, -1)
      pen.restore()
      placed(pen, 268, 276, 0.6, -0.02, cat)
      placed(pen, 676, 712, 1.05, 0.02, fountain)
      placed(pen, 292, 716, 0.88, -0.03, cypress)
    },
    (pen) => {
      pen.save()
      pen.transform(-1.14, 0.05, -0.07, 1.12, 1030, 752)
      house(pen, 320, [
        [-60, -130],
        [-4, -54, -140],
        [-46, -100, -150],
      ])
      pen.restore()
      const rope = '262,268 380,298 520,286 660,232 830,150'
      reed(pen, rope, [3, 3])
      const pegs = walk(rope, 100)
      for (const [share, item, lean] of [
        [10, 'sock', 0.1],
        [37, 'shirt', -0.02],
        [54, 'trousers', -0.12],
        [68, 'towel', -0.2],
      ])
        placed(pen, pegs[share].left, pegs[share].top - 2, 0.86, lean, () => outline(pen, washing[item]))
      placed(pen, pegs[79].left, pegs[79].top, 0.6, -0.06, hoopoe)
      placed(pen, 912, 318, 1.05, 0.02, karagoz)
      placed(pen, 392, 676, 0.98, 0.03, hacivat)
      outline(pen, '-20,720! -20,676 200,664 420,672 640,690 900,680 1220,668! 1220,720!')
    },
  ],
}

function sail(pen, line, ...seams) {
  piece(pen, line)
  open(pen, () => seams.forEach((seam) => reed(pen, seam, [0, 5, 6, 5, 0])))
}
// A galleon under full sail, its bow to the right.
function ship(pen) {
  for (const [line, widths] of [
    ['118,-120 140,-330 150,-476', [13, 9, 4]],
    ['-10,-80 -12,-350 -8,-566', [16, 11, 4]],
    ['-158,-130 -172,-300 -180,-440', [11, 7, 3]],
    ['170,-128 280,-200 392,-262', [13, 9, 4]],
    ['-92,-190 -180,-326 -276,-480', [4, 8, 4]],
  ])
    reed(pen, line, widths)
  // Stays and shrouds.
  reeds(
    pen,
    [2.4, 2.4],
    '-10,-545 142,-330',
    '-11,-360 116,-132',
    '150,-466 384,-258',
    '142,-330 306,-214',
    '-176,-400 -14,-356',
    '-12,-350 -86,-100',
    '-12,-350 -64,-92',
    '-12,-350 -42,-88',
    '141,-322 74,-124',
    '141,-322 94,-128',
    '-172,-300 -214,-190',
    '-172,-300 -196,-186',
  )
  sail(
    pen,
    '-98,-202! -180,-322 -268,-470! -244,-340 -276,-236! -186,-240',
    '-240,-410 -218,-330 -232,-250',
    '-186,-316 -174,-280 -184,-248',
  )
  sail(pen, '-108,-340! 0,-346 90,-334! 130,-250 114,-138! 60,-172 -20,-176 -94,-148! -66,-240')
  sail(
    pen,
    '-64,-514! 0,-520 56,-510! 98,-440 94,-354! 40,-376 -30,-378 -88,-358! -52,-440',
    '-24,-510 6,-440 -24,-384',
    '20,-510 52,-440 34,-384',
  )
  sail(
    pen,
    '58,-306! 140,-314 216,-300! 252,-230 234,-148! 190,-176 130,-182 68,-160! 90,-236',
    '112,-304 136,-240 122,-186',
    '164,-304 192,-236 176,-182',
  )
  sail(
    pen,
    '92,-446! 148,-452 200,-440! 234,-380 226,-320! 180,-338 126,-342 80,-326! 106,-384',
    '128,-442 146,-390 128,-348',
    '166,-442 188,-388 176,-344',
  )
  sail(pen, '276,-196! 300,-206 344,-236! 378,-186 372,-120! 340,-146 296,-150 262,-138! 284,-164')
  // Three balls and two waves of light: the old sign of strength.
  open(pen, () => {
    for (const [left, top] of [
      [12, -300],
      [-22, -252],
      [44, -250],
    ])
      disc(pen, left, top, 17)
    for (const top of [-216, -196])
      reed(
        pen,
        [
          [-60, top],
          [-20, top - 9],
          [20, top + 5],
          [60, top - 6],
          [100, top + 6],
        ],
        [0, 9, 9, 9, 0],
      )
  })
  for (const [left, top] of [
    [12, -300],
    [-22, -252],
    [44, -250],
  ])
    disc(pen, left + 5, top - 4, 10)
  // The hull, high at the stern.
  piece(
    pen,
    `-352,-262! -300,-230 -228,-214! -224,-178! -170,-160 -120,-150! -116,-104! -40,-86 58,-88!
    60,-128! 130,-138 196,-152! 200,-116! 262,-118 348,-152! 330,-122 272,-88 232,-56 206,0 180,60 -190,60
    -246,0 -272,-60 -306,-100! -338,-170`,
  )
  outline(pen, '-374,-296! -346,-296! -346,-328 -360,-348! -374,-328')
  placed(pen, -358, -346, 0.74, 0.1, hoopoe)
  reed(pen, '-352,-256 -361,-300', [6, 4])
  outline(pen, '-36,-374! 12,-374! 4,-350! -28,-350!')
  outline(pen, '120,-350! 162,-350! 156,-328! 126,-328!')
  open(pen, () => {
    disc(pen, -360, -314, 7, 11)
    reeds(pen, [0, 6, 6, 0], '-268,-66 -120,-38 40,-36 206,-74', '-254,-34 -100,-8 60,-6 194,-38')
    for (const { left, top } of walk('-240,-84 -100,-62 40,-60 184,-94', 9))
      outline(pen, [
        [left - 6, top - 6, true],
        [left + 6, top - 6, true],
        [left + 6, top + 6, true],
        [left - 6, top + 6, true],
      ])
    for (const left of [-318, -292, -266, -240])
      tear(pen, left, -178 + (left + 318) * 0.2, -quarterTurn, 26, 12)
    for (const left of [-312, -284, -256, -228, -200])
      tear(pen, left, -132 + (left + 312) * 0.16, -quarterTurn, 14, 9)
    for (const left of [84, 108, 132, 156, 180])
      tear(pen, left, -108 - (left - 84) * 0.09, -quarterTurn, 15, 9)
  })
  reed(pen, '-8,-562 60,-594 120,-562 180,-590 244,-570', [18, 16, 11, 7, 0])
  reed(pen, '150,-472 200,-500 246,-478 300,-496', [14, 12, 8, 0])
  reed(pen, '-180,-436 -130,-462 -80,-436 -24,-456', [12, 10, 6, 0])
}
// The great wave rises on the right and rolls in around the moon. Three of its strands end in a curl of foam,
// the two between them run out.
function wave(pen, left, top) {
  for (const [radius, foot, wide, turns, foam] of [
    [340, 700, 60, -0.51, 42],
    [288, 690, 54, -0.47, 0],
    [238, 676, 47, -0.535, 36],
    [196, 660, 40, -0.5, 0],
    [154, 642, 32, -0.56, 22],
  ]) {
    const end = 0.75 + turns * full
    const reach = radius * 0.86 - foam
    const [across, down] = [left + Math.cos(end) * reach, top + Math.sin(end) * reach]
    const line = [
      [left - 620, foot + 40],
      [left - 380, foot + 24],
      [left - 160, foot - 8],
      ...curl(left, top, radius, 0.75, turns, 0.14),
      ...(foam ? curl(across, down, foam, end, -1.25, 0.8).slice(1) : []),
    ]
    const widths = [0.1, 0.7, 1, 1, 1, 0.94, 0.78, 0.52, 0.3, 0.06].map((share) => share * wide)
    band(pen, line, widths, 5)
  }
  for (const [across, down, size] of [
    [-322, -192, 9],
    [-344, -140, 5],
    [-306, -238, 5],
    [-318, -104, 7],
    [-300, -58, 4],
    [-262, -20, 6],
    [-350, -218, 4],
  ])
    disc(pen, left + across, top + down, size)
}
function crescent(pen, left, top, radius, turn) {
  const horn = 0.62
  const [across, down] = [Math.cos(horn) * radius, Math.sin(horn) * radius]
  const shift = radius * 0.34
  const angle = Math.atan2(down, across - shift)
  pen.beginPath()
  pen.arc(left, top, radius, turn + horn, turn - horn + full)
  pen.arc(
    left + Math.cos(turn) * shift,
    top + Math.sin(turn) * shift,
    Math.hypot(across - shift, down),
    turn - angle,
    turn + angle,
    true,
  )
  pen.fill()
}
// A galleon climbs the wave that rolls around the moon.
const galleon = {
  name: 'galleon',
  planes: [
    (pen) => {
      outline(pen, '-20,720! -20,560 200,540 420,556 640,540 860,560 1220,540! 1220,720!')
      placed(pen, 90, 260, 1.2, 0.04, cloud)
      placed(pen, 500, 70, 0.9, -0.04, cloud, -1)
    },
    (pen) => {
      veil(pen, 930, 268, 360)
      open(pen, () => crescent(pen, 930, 268, 84, -0.6))
      placed(pen, 150, 118, 0.5, -0.16, gull)
      placed(pen, 60, 50, 0.32, 0.1, gull, -1)
      band(
        pen,
        [[-60, 600], [30, 540], [100, 480], ...curl(146, 512, 62, -1.8, 0.95)],
        [80, 76, 62, 44, 28, 14, 4],
        5,
      )
    },
    (pen) => {
      wave(pen, 930, 268)
      placed(pen, 434, 596, 0.86, -0.17, ship)
      band(
        pen,
        [
          [-60, 612],
          [60, 644],
          [200, 606],
          [340, 616],
          [470, 636],
          [570, 604],
          [640, 578],
          ...curl(684, 620, 44, -1.7, 0.95),
        ],
        [20, 40, 50, 54, 52, 46, 36, 24, 14, 7, 2],
        5,
      )
      band(
        pen,
        [
          [-60, 690],
          [80, 702],
          [220, 664],
          [360, 680],
          [520, 700],
          [700, 686],
          [880, 716],
        ],
        [30, 44, 48, 50, 50, 36, 0],
        5,
      )
      band(
        pen,
        [[-90, 610], [-30, 560], [30, 546], ...curl(64, 596, 48, -1.6, 0.95)],
        [36, 36, 30, 22, 14, 7, 2],
        5,
      )
    },
  ],
}

// A fairy chimney: soft rock that rain has worn to a cloak with folds, under a hat of hard, broken stone.
function rock(pen, { body, hat, folds, rooms }) {
  outline(pen, body)
  open(pen, () => {
    for (const fold of folds) reed(pen, fold, [0, 4, 8, 10, 0])
    for (const [left, foot, size] of rooms) arch(pen, left, foot, size, size * 1.6)
  })
  if (hat) piece(pen, hat)
}
const beauties = [
  {
    body: `-60,720! -20,630 14,540 40,450 58,360 72,280! 66,268! 80,210 88,150! 172,160! 176,216 190,290
      200,330! 210,326! 226,400 250,480 286,570 340,680 360,720!`,
    hat: `46,172! 58,134! 92,116! 98,82! 128,38! 156,48! 170,88! 164,104! 200,118! 220,158! 180,180! 132,166!
      88,184!`,
    folds: [
      '104,200 92,300 60,440 14,600 -10,700',
      '128,240 124,360 110,520 76,700',
      '152,200 164,320 176,470 176,690',
      '186,350 210,460 250,590 300,700',
    ],
    rooms: [
      [142, 330, 24],
      [92, 432, 26],
      [196, 470, 22],
      [40, 640, 34],
      [136, 610, 34],
      [230, 640, 30],
    ],
  },
  {
    body: `196,720! 218,640 238,560 250,480 262,400 266,326! 334,332! 340,400 356,480 366,520! 374,516!
      392,590 418,660 440,720!`,
    hat: '232,334! 244,304! 272,290! 276,252! 304,222! 328,234! 334,280! 362,304! 368,338! 322,352! 284,340!',
    folds: [
      '284,372 276,460 256,560 230,690',
      '304,400 306,500 296,600 290,710',
      '324,366 338,460 356,570 392,700',
    ],
    rooms: [
      [300, 440, 20],
      [270, 610, 26],
      [342, 620, 26],
    ],
  },
  {
    body: '404,720! 416,650 430,580 440,526 446,484! 500,488! 506,540 518,600 534,660 552,720!',
    hat: '422,490! 432,462! 454,452! 462,418! 486,404! 500,430! 504,452! 524,472! 522,494! 490,504! 458,494!',
    folds: ['462,520 452,600 438,700', '484,520 492,600 506,700'],
    rooms: [
      [472, 580, 17],
      [470, 672, 22],
    ],
  },
  {
    body: `866,720! 896,640 926,560 946,500 962,454! 1046,450! 1056,520 1072,580! 1080,576! 1106,650
      1140,720!`,
    hat: `932,466! 946,424! 980,410! 986,372! 1016,342! 1040,356! 1046,402! 1078,424! 1080,464! 1036,474!
      984,460!`,
    folds: ['984,492 966,580 926,690', '1010,500 1008,600 996,710', '1034,488 1046,580 1080,700'],
    rooms: [
      [1000, 556, 22],
      [960, 660, 28],
      [1046, 664, 26],
    ],
  },
  {
    body: '1086,720! 1112,640 1136,560 1156,470 1172,400 1184,372! 1200,440 1212,520 1234,610 1260,720!',
    folds: ['1178,440 1164,560 1134,700', '1190,450 1194,580 1202,700'],
    rooms: [
      [1180, 560, 18],
      [1166, 670, 24],
    ],
  },
]
// The wind is dark on the cloth and light where it runs across the rock.
function wind(pen, line, widths) {
  pen.save()
  pen.globalCompositeOperation = 'xor'
  reed(pen, line, widths)
  pen.restore()
}
// The hot wind of Cappadocia blows through the fairy chimneys and rolls up around the sun.
const chimneys = {
  name: 'fairy chimneys',
  planes: [
    (pen) => {
      veil(pen, 905, 200, 430)
      open(pen, () => disc(pen, 905, 200, 46))
      outline(
        pen,
        `-20,720! -20,480 100,450 200,410 260,330! 280,400 330,440 380,380! 400,430 470,470
        560,440 600,350! 624,440 700,480 760,470 800,400! 822,460 900,480 1220,430 1220,720!`,
      )
    },
    (pen) => {
      placed(pen, 700, 372, 0.55, 0.03, () => rock(pen, beauties[0]))
      placed(pen, 1010, 420, 0.6, 0, () => rock(pen, beauties[1]), -1)
      placed(pen, 340, 260, 0.62, 0, () => rock(pen, beauties[2]))
      placed(pen, 1420, 240, 0.8, 0, () => rock(pen, beauties[1]), -1)
    },
    (pen) => {
      beauties.forEach((beauty) => rock(pen, beauty))
      const eye = [905, 200]
      wind(
        pen,
        [[-60, 655], [160, 580], [400, 562], [620, 535], [790, 462], ...curl(...eye, 214, 1.35, -1.75)],
        [0, 20, 38, 42, 40, 38, 34, 28, 21, 14, 7, 0],
      )
      wind(
        pen,
        [[-60, 520], [150, 484], [380, 494], [600, 462], [780, 398], ...curl(...eye, 170, 1.35, -1.75)],
        [0, 12, 20, 26, 26, 24, 21, 17, 13, 9, 5, 0],
      )
      wind(
        pen,
        [[-60, 330], [140, 356], [340, 318], [560, 362], [770, 350], ...curl(...eye, 128, 1.35, -1.6)],
        [0, 9, 15, 20, 21, 19, 16, 13, 9, 6, 3, 0],
      )
      wind(
        pen,
        [[330, 640], [540, 628], [740, 600], [930, 545], [1080, 440], ...curl(1120, 330, 60, 0.6, -1.4)],
        [0, 12, 22, 24, 20, 15, 10, 5, 0],
      )
      wind(
        pen,
        [[-40, 200], [110, 214], [270, 160], [420, 196], ...curl(486, 126, 62, 1.6, -1.5)],
        [0, 12, 20, 22, 18, 13, 8, 4, 0],
      )
      wind(
        pen,
        [
          [250, 40],
          [380, 60],
          [560, 30],
          [700, 70],
          [780, 60],
        ],
        [0, 9, 13, 8, 0],
      )
      placed(pen, 640, 210, 0.95, -0.36, guide)
      for (const [left, top, size] of [
        [398, 284, 28],
        [452, 252, 34],
        [514, 278, 30],
      ])
        placed(pen, left, top, size, -0.12, flier)
    },
  ],
}

// A tulip as the gardeners of Istanbul loved it: narrow, with petals like daggers.
function tulip(pen, stem, size) {
  reed(pen, stem, [5, 6, 9])
  const [{ left, top, across, down }] = walk(stem, 20)
  placed(pen, left, top, size / 100, Math.atan2(down, across) - Math.PI / 2, () => {
    outline(pen, '0,6 -26,-10 -40,-46 -36,-84 -50,-126! -22,-98 -8,-60')
    outline(pen, '0,6 26,-10 40,-46 36,-84 50,-126! 22,-98 8,-60')
    open(pen, () => outline(pen, '0,10 -25,-16 -28,-52 -12,-90 0,-134! 12,-90 28,-52 25,-16'))
    outline(pen, '0,8 -20,-16 -22,-52 -8,-88 0,-122! 8,-88 22,-52 20,-16')
    open(pen, () => reed(pen, '0,-16 0,-50 0,-92', [0, 8, 0]))
  })
}
// A blade of a tulip, folded along its middle.
function blade(pen, line, width) {
  open(pen, () => reed(pen, line, [width * 0.7, width + 6, width * 0.8, 0]))
  reed(pen, line, [width * 0.5, width, width * 0.7, 0])
  open(pen, () => reed(pen, line, [3, 5, 0], { from: 0.05, to: 0.75 }))
}
// Blossoms of spring, five petals each.
function spring(pen, left, top, size, turn) {
  placed(pen, left, top, size / 100, turn, () => {
    const petal = '0,-6 -30,-40 -38,-74 -20,-96 0,-84! 20,-96 38,-74 30,-40'
    for (let step = 0; step < 5; step++) placed(pen, 0, 0, 1, (step / 5) * full, () => piece(pen, petal))
    open(pen, () => {
      disc(pen, 0, 0, 13)
      for (let step = 0; step < 5; step++)
        tear(
          pen,
          Math.sin((step / 5) * full) * 26,
          -Math.cos((step / 5) * full) * 26,
          (step / 5) * full - quarterTurn,
          26,
          8,
        )
    })
    disc(pen, 0, 0, 6)
  })
}
function kiosk(pen) {
  outline(pen, '-168,6! -152,-14! 152,-14! 168,6! 0,0')
  for (const left of [-128, -62, 62, 128])
    reed(
      pen,
      [
        [left, -10],
        [left, -136],
      ],
      [11, 6, 6, 7, 14],
    )
  outline(pen, '-140,-112! -140,-164! 140,-164! 140,-112!')
  outline(pen, '-206,-148! -160,-172 -80,-190 0,-196 80,-190 160,-172 206,-148! 130,-160 0,-166 -130,-160')
  outline(pen, '-128,-174! -74,-206 -30,-260 0,-312! 30,-260 74,-206 128,-174! 0,-190')
  reed(pen, '0,-306 0,-350', [5, 1])
  disc(pen, 0, -322, 6)
  open(pen, () => {
    for (const [left, half, high] of [
      [-95, 25, 150],
      [0, 53, 160],
      [95, 25, 150],
    ])
      outline(pen, [
        [left - half, -100, true],
        [left - half, -high + half * 0.75],
        [left - half * 0.5, -high + half * 0.24],
        [left, -high, true],
        [left + half * 0.5, -high + half * 0.24],
        [left + half, -high + half * 0.75],
        [left + half, -100, true],
      ])
    for (const slant of [-0.8, -0.4, 0, 0.4, 0.8])
      reed(
        pen,
        [
          [slant * 12, -288],
          [slant * 58, -226],
          [slant * 124, -188],
        ],
        [0, 5, 6],
      )
  })
  for (const side of [-1, 1]) {
    outline(pen, [
      [side * 68, -14, true],
      [side * 68, -46, true],
      [side * 122, -46, true],
      [side * 122, -14, true],
    ])
    open(pen, () => {
      for (const left of [80, 95, 110]) rhomb(pen, side * left, -30, 6, 12)
    })
  }
  reed(pen, '0,-158 0,-122', [2, 2])
  outline(pen, '-9,-120! 0,-128! 9,-120! 6,-104 0,-96! -6,-104')
}
// A garden in spring. The peacock admires its train.
const garden = {
  name: 'the peacock garden',
  planes: [
    (pen) => {
      outline(pen, '-20,720! -20,330 120,310 330,330 520,300 760,320 980,290 1220,300! 1220,720!')
      for (const [left, foot, size, lean] of [
        [30, 360, 0.52, 0.04],
        [440, 350, 0.62, -0.03],
        [512, 350, 0.42, 0.03],
        [1130, 340, 0.6, 0.05],
      ])
        placed(pen, left, foot, size, lean, cypress)
    },
    (pen) => {
      placed(pen, 222, 380, 1.06, -0.02, kiosk)
      blade(pen, '900,740 880,660 810,610 750,620', 34)
      tulip(pen, '860,560 880,630 920,720', 88)
      tulip(pen, '948,520 940,600 930,720', 96)
      blade(pen, '930,740 960,650 1010,590 1050,600', 34)
    },
    (pen) => {
      peacock(pen)
      reed(pen, '1230,452 1130,402 1020,366 900,358 810,378 750,372', [48, 36, 27, 20, 12, 3])
      reed(pen, '1100,392 1090,300 1120,200 1100,100 1140,20 1130,-30', [28, 22, 18, 14, 10, 6])
      reed(pen, '1116,190 1170,150 1190,90', [12, 9, 4])
      reed(pen, '1106,110 1060,70 1052,20', [10, 7, 3])
      reed(pen, '1040,372 1000,420 940,436', [14, 9, 3])
      for (const [left, top, size, turn] of [
        [748, 366, 30, 0.4],
        [806, 392, 24, 1],
        [936, 440, 32, 0.8],
        [1002, 412, 25, 0.1],
        [1052, 22, 36, 0.3],
        [1078, 82, 25, 1],
        [1190, 88, 38, 0.6],
        [1150, 160, 26, 0.2],
        [1090, 268, 34, 0.9],
        [1140, 24, 30, 0.7],
        [1112, 210, 22, 0.1],
      ])
        spring(pen, left, top, size, turn)
      blade(pen, '1080,740 1060,650 1000,590 960,600', 40)
      blade(pen, '1170,740 1200,640 1180,560 1140,540', 40)
      tulip(pen, '1096,540 1080,630 1100,720', 108)
      tulip(pen, '1176,584 1160,650 1150,720', 90)
      placed(pen, 612, 150, 1, -0.14, guide)
    },
  ],
}

// A blossom of the kind that grows only in the pattern books of the palace.
function blossom(pen, left, top, size, turn) {
  placed(pen, left, top, size / 100, turn, () => {
    fan(pen, '-10,0 0,-8 10,0', '-104,-8 -76,-66 0,-104 76,-66 104,-8', 9, [16, 34, 40, 26, 0], {
      gap: 4,
      slit: 6,
    })
    fan(pen, '-8,10 0,2 8,10', '-66,10 -44,-34 0,-60 44,-34 66,10', 7, [14, 24, 26, 16, 0], { gap: 4 })
    open(pen, () => disc(pen, 0, 8, 25))
    disc(pen, 0, 8, 17)
    open(pen, () => disc(pen, 0, 8, 7))
  })
}
// Long leaves stand along a branch, on one side and on the other, and bend to where it grows.
function leaves(pen, line, count, size) {
  walk(line, count).forEach(({ left, top, across, down, share }, index) => {
    if (share < 0.2 || share > 0.97) return
    const side = index % 2 ? 1 : -1
    const long = size * (1.05 - 0.45 * share) * (index % 3 ? 1 : 0.76)
    const at = (along, aside) => [
      left + (across * along - down * aside * side) * long,
      top + (down * along + across * aside * side) * long,
    ]
    const leaf = [at(0, 0), at(0.42, 0.42), at(1.06, 0.6)]
    open(pen, () => saz(pen, leaf, long * 0.46 + 7, 6))
    saz(pen, leaf, long * 0.46, 6)
    open(pen, () => reed(pen, leaf, [0, long * 0.07, long * 0.05, 0], { from: 0.12, to: 0.8 }))
  })
}
// The birds of the world gather in the tree of life, because they want to find their king.
const tree = {
  name: 'the tree of life',
  planes: [
    (pen) =>
      outline(
        pen,
        `-20,720! -20,560 100,520 260,540 420,600 600,620 800,590 960,530 1100,510
      1220,540! 1220,720!`,
      ),
    (pen) => {
      placed(pen, 122, 662, 0.92, 0.02, () => gazelle(pen, watching))
      placed(pen, 1040, 664, 0.96, -0.02, () => gazelle(pen, grazing), -1)
      outline(pen, '-20,720! -20,664 180,650 420,680 600,690 800,680 1020,652 1220,664! 1220,720!')
      flock(pen, '1230,440 1090,440 960,380 860,330 760,270', 9, 22, 46)
      flock(pen, '-30,420 60,440 200,400 330,350 440,300', 8, 22, 46)
    },
    (pen) => {
      // Every limb with the number and the size of its leaves.
      const limbs = [
        [
          11,
          100,
          '636,450 600,330 530,246 430,205 310,215 210,190 130,120 110,40 170,-10',
          [60, 66, 54, 44, 36, 28, 20, 13, 6],
        ],
        [
          8,
          96,
          '430,205 330,260 230,320 140,330 80,280 90,214 140,214 158,262',
          [34, 28, 22, 17, 14, 11, 9, 7],
        ],
        [
          12,
          104,
          '620,380 690,270 800,200 920,190 1030,220 1120,190 1170,110 1150,34 1100,44 1086,96',
          [66, 54, 44, 36, 28, 21, 16, 12, 10, 7],
        ],
        [
          8,
          96,
          '860,192 930,260 1010,330 1090,350 1150,310 1135,255 1090,262 1095,295',
          [32, 27, 21, 17, 13, 10, 7, 3],
        ],
        [6, 100, '590,300 600,200 660,120 650,30 690,-30', [50, 38, 28, 20, 12]],
        [6, 92, '640,130 740,90 830,80 900,30 930,-20', [24, 20, 15, 11, 7]],
        [6, 88, '500,235 486,140 424,82 384,12 396,-20', [30, 24, 18, 13, 8]],
        [
          8,
          84,
          '640,470 730,430 830,440 900,490 960,480 965,430 925,430 925,455',
          [34, 26, 20, 15, 11, 8, 6, 3],
        ],
        [
          8,
          84,
          '590,560 500,500 400,480 310,500 260,470 275,425 315,435 310,460',
          [34, 26, 20, 15, 11, 8, 6, 3],
        ],
      ]
      for (const [count, size, line] of limbs) leaves(pen, line, count, size)
      for (const [, , line, widths] of limbs) reed(pen, line, widths)
      reed(pen, '560,730 566,610 610,520 640,430 612,340 560,262', [220, 112, 86, 80, 70, 40])
      reeds(pen, [60, 34, 18, 4], '540,640 470,650 400,640 330,680', '590,640 670,640 740,628 810,672')
      open(pen, () => {
        reeds(
          pen,
          [0, 8, 7, 0],
          '520,680 548,600 590,520 618,440',
          '560,690 580,610 612,540 636,470',
          '600,690 612,630 640,560',
        )
      })
      blossom(pen, 160, 268, 68, 0.3)
      blossom(pen, 1084, 102, 70, -0.4)
      placed(pen, 306, 203, 0.9, 0, hoopoe)
      placed(pen, 985, 200, 0.95, 0, singer, -1)
      placed(pen, 800, 432, 0.85, 0, songbird, -1)
      placed(pen, 398, 474, 0.85, 0, alighting)
    },
  ],
}

// Long leaves in the current.
function weed(pen, line, width) {
  open(pen, () => saz(pen, line, width + 8, 13))
  saz(pen, line, width, 13, { bite: 0.22, shape: [0.3, 0.8, 1, 0.9, 0.5, 0] })
  open(pen, () => reed(pen, line, [0, 5, 5, 0], { from: 0.05, to: 0.82 }))
}
function bubbles(pen, places) {
  for (const [left, top, size] of places) {
    disc(pen, left, top, size)
    open(pen, () => disc(pen, left, top, size * 0.72))
    reed(
      pen,
      [
        [left - size * 0.42, top - size * 0.08],
        [left - size * 0.28, top - size * 0.38],
        [left + size * 0.02, top - size * 0.48],
      ],
      [0, size * 0.16, 0],
    )
  }
}
// Two carps circle around the light, and a feather sinks. The tale of the simurg begins with a feather.
const deep = {
  name: 'under the sea',
  planes: [
    (pen) => {
      outline(pen, '-20,720! -20,560 120,520 300,580 480,640 700,650 900,600 1040,530 1220,500! 1220,720!')
      for (const [line, width] of [
        ['240,700 260,560 200,420 250,300 220,200', 60],
        ['980,700 950,560 1010,440 960,320 1000,210', 64],
        ['1090,700 1110,540 1060,400 1110,280', 56],
      ])
        weed(pen, line, width)
    },
    (pen) => {
      fish(
        pen,
        '322,596 440,652 600,662 766,612 880,510 928,404 918,318',
        [112, 130, 122, 94, 62, 40, 27],
        26,
      )
    },
    (pen) => {
      fish(
        pen,
        '716,196 600,158 470,170 362,240 312,344 340,450 420,528',
        [168, 184, 176, 146, 104, 66, 40],
        28,
      )
      placed(pen, 1004, 378, 0.92, 0.66, feather)
      weed(pen, '20,740 60,600 10,450 70,300 30,160 90,40', 74)
      weed(pen, '110,740 100,640 160,540 110,430 170,330', 60)
      weed(pen, '-20,740 0,640 -20,560 40,470', 60)
      weed(pen, '1190,740 1150,600 1200,450 1140,310 1180,180', 74)
      weed(pen, '1090,740 1110,650 1060,560 1100,460', 58)
      weed(pen, '1230,740 1240,660 1190,560 1230,470', 60)
      bubbles(pen, [
        [1040, 262, 13],
        [1074, 214, 9],
        [1052, 166, 12],
        [1090, 122, 20],
        [1068, 76, 8],
        [1100, 44, 12],
      ])
    },
  ],
}

// A frond bends under its weight and its leaves hang like a comb. Light runs along the rib.
function frond(pen, left, top, angle, long) {
  const [across, down] = [Math.cos(angle) * long, Math.sin(angle) * long]
  const rib = [
    [left, top],
    [left + across * 0.5, top + down * 0.6 - long * 0.12],
    [left + across, top + down * 0.6 + long * 0.34],
  ]
  open(pen, () => reed(pen, rib, [10, long * 0.3, long * 0.36, long * 0.26, 0]))
  reed(pen, rib, [8, 6, 2])
  pen.beginPath()
  for (const side of [-1, 1])
    for (const place of walk(rib, 17).slice(2)) {
      const reach = long * 0.34 * Math.sin(Math.PI * (0.16 + place.share * 0.7))
      const goal = [
        place.left + (place.across * 0.62 - place.down * side * 0.7) * reach,
        place.top + (place.down * 0.62 + place.across * side * 0.7 + 0.34) * reach,
      ]
      const [wide, high] = [place.across * long * 0.022 * side, place.down * long * 0.022 * side]
      pen.moveTo(place.left - wide, place.top - high)
      pen.quadraticCurveTo(
        (place.left + goal[0]) / 2 - wide,
        (place.top + goal[1]) / 2 - high - reach * 0.08,
        ...goal,
      )
      pen.lineTo(place.left + wide, place.top + high)
    }
  pen.fill()
}
function palm(pen, trunk, long, angles) {
  const steps = walk(trunk, 24)
  const [{ left, top }] = steps
  reed(pen, trunk, [15, 14, 16, 20, 32])
  open(pen, () => {
    for (const { left, top, across, down, share } of steps.slice(3)) {
      const half = 8 + share * 8
      reed(
        pen,
        [
          [left - down * half, top + across * half - 3],
          [left, top + 2],
          [left + down * half, top - across * half - 3],
        ],
        [2, 4, 2],
      )
    }
  })
  for (const [across, down] of [
    [-15, 24],
    [3, 30],
    [18, 22],
  ])
    for (let date = 0; date < 5; date++)
      disc(pen, left + across + (date % 2) * 7 - 3, top + down + date * 6, 5)
  for (const [angle, share] of angles) frond(pen, left, top, angle, long * share)
}
const dunes = '1230,300 1080,318 940,352 800,392 660,418 520,428 380,436 240,470 100,520 -30,560'
// The bride travels in the litter. The donkey leads, as it does in every caravan.
const caravan = {
  name: 'the caravan',
  planes: [
    (pen) => {
      veil(pen, 250, 190, 420)
      open(pen, () => disc(pen, 250, 190, 78))
      outline(pen, `${dunes} -30,720! 1230,720!`)
    },
    (pen) => {
      const line = walk(dunes, 100)
      for (const [share, size, step] of [
        [13, 0.3, 1],
        [22, 0.34, -1.5],
        [31, 0.38, 0.8],
        [41, 0.43, -1.7],
        [52, 0.49, 1],
        [64, 0.56, -1.5],
      ]) {
        const { left, top, across, down } = line[share]
        const loaded = () => {
          camel(pen, step)
          goods(pen)
        }
        placed(pen, left, top + 4, size, Math.atan2(-down, -across), loaded, -1)
      }
      palm(pen, '1184,70 1170,190 1186,330 1210,460', 190, [
        [-1.6, 0.8],
        [-2.3, 0.9],
        [-0.9, 0.9],
        [-2.9, 1],
        [-0.3, 1],
        [2.8, 0.8],
      ])
    },
    (pen) => {
      placed(pen, 132, 636, 1.6, -0.03, () => {
        camel(pen, -1.5)
        goods(pen)
        harness(pen)
      })
      placed(pen, 530, 614, 1.72, -0.04, () => {
        camel(pen, 1)
        harness(pen)
        litter(pen)
      })
      reeds(pen, [3, 3], '383,392 410,440 432,452 440,452', '806,306 830,410 856,434 872,438')
      placed(pen, 930, 590, 1.3, -0.05, leader)
      outline(pen, '-20,720! -20,650 140,628 340,622 540,606 740,602 940,580 1080,546 1220,486! 1220,720!')
      palm(pen, '1022,150 1080,240 1112,350 1118,460 1150,580', 236, [
        [-1.5, 0.7],
        [-2.1, 0.86],
        [-0.95, 0.9],
        [-2.75, 1],
        [-0.42, 1.02],
        [2.9, 0.84],
        [0.25, 0.8],
      ])
      placed(pen, 738, 270, 0.8, -0.06, hoopoe)
    },
  ],
}

// A few stones of a wall, the eye adds the others.
function stones(pen, places) {
  for (const [left, top] of places)
    reed(
      pen,
      [
        [left - 12, top],
        [left, top - 3],
        [left + 12, top],
      ],
      [0, 4, 0],
    )
}
// A mill of the Aegean hills. A cloth hangs on every spar, its loose corner tied to the tip of the next one.
// When the wind is strong, the miller winds some of them up.
function windmill(pen, turn, wound = []) {
  outline(pen, '-64,-262! 72,-262! 82,-140 100,0! -96,0! -78,-140')
  outline(pen, '-84,-252! -50,-308 -8,-352 4,-366! 18,-350 58,-306 94,-250! 50,-262 0,-264 -50,-260')
  open(pen, () => {
    outline(pen, '-26,0! -26,-46 -4,-68 18,-46 18,0!')
    outline(pen, '42,-146! 42,-172 52,-182 62,-172 62,-146!')
    stones(pen, [
      [-50, -120],
      [20, -108],
      [-62, -60],
      [60, -76],
      [52, -220],
      [-20, -160],
    ])
  })
  const count = 12
  const at = (angle, reach) => [-34 + Math.cos(angle) * 166 * reach, -276 + Math.sin(angle) * 190 * reach]
  const spars = Array.from({ length: count }, (_, spar) => turn + (spar / count) * full)
  const step = full / count
  const corner = (angle) => at(angle + step * 0.68, 0.74)
  spars.forEach((angle, spar) => {
    const cloth = [
      [...at(angle, 0.16), true],
      at(angle + step * 0.08, 0.58),
      [...at(angle, 0.97), true],
      at(angle + step * 0.42, 0.8),
      [...corner(angle), true],
      at(angle + step * 0.52, 0.46),
    ]
    const rolled = wound.includes(spar)
    open(pen, () => reed(pen, [at(angle, 0), at(angle, 1.03)], [13, 13]))
    if (rolled) reed(pen, [at(angle, 0.14), at(angle + 0.02, 0.5), at(angle, 0.94)], [2, 11, 12, 9, 2])
    else {
      piece(pen, cloth, 3.5)
      open(pen, () =>
        reed(
          pen,
          [at(angle + step * 0.3, 0.42), at(angle + step * 0.34, 0.62), at(angle + step * 0.22, 0.84)],
          [0, 5, 0],
        ),
      )
      reed(pen, [corner(angle), at(angle + step, 0.98)], [2.4, 2.4])
    }
    reed(pen, [at(angle, 0), at(angle, 1.03)], [6, 4])
    reed(pen, [at(angle, 1), at(angle + step / 2, 0.98), at(angle + step, 1)], [2, 2])
  })
  open(pen, () => disc(pen, ...at(0, 0), 16))
  disc(pen, ...at(0, 0), 11)
}
// A wild poppy in the wind.
function poppy(pen, stem, size) {
  reed(pen, stem, [3, 4, 6])
  const [{ left, top, across, down }] = walk(stem, 20)
  placed(pen, left, top, size / 100, Math.atan2(-across, down), () => {
    outline(pen, '0,8! -44,-6 -74,-44 -62,-82 -26,-76 -8,-88 20,-74 58,-86 76,-46 46,-6')
    open(pen, () => {
      reeds(pen, [0, 7, 5, 0], '-8,-2 -26,-32 -30,-70', '8,-2 26,-30 38,-72')
      reed(pen, '0,-8 -2,-36 4,-62', [0, 5, 4, 0])
    })
  })
}
// Nasreddin Hodja rides past the windmills, backwards.
const mills = {
  name: 'windmills',
  planes: [
    (pen) => {
      outline(
        pen,
        `-20,720! -20,470 60,440 180,420 300,446 420,500 560,520 700,480 820,440 960,420 1100,440
        1220,420! 1220,720!`,
      )
      placed(pen, 262, 446, 0.36, 0.03, () => windmill(pen, 0.2))
      placed(pen, 610, 512, 0.24, 0, () => windmill(pen, 0.4))
      placed(pen, 1130, 440, 0.34, -0.02, () => windmill(pen, 0.1), -1)
    },
    (pen) => {
      outline(pen, '-20,720! -20,500 60,494 160,520 280,570 420,600 640,610 1220,580! 1220,720!')
      placed(pen, 96, 520, 0.82, -0.03, () => windmill(pen, 0.1, [3, 4]))
      placed(pen, 432, 128, 1.25, -0.03, cloud)
      placed(pen, 150, 44, 0.8, 0.02, cloud, -1)
      flock(pen, '300,250 400,262 500,240 600,190', 5, 20, 34)
    },
    (pen) => {
      placed(pen, 930, 700, 1.52, 0.03, () => windmill(pen, 0.16, [1, 2, 7]))
      placed(pen, 470, 574, 1.28, -0.08, hodja)
      placed(pen, 316, 592, 0.78, -0.1, hoopoe)
      outline(
        pen,
        `-20,720! -20,660 80,632 200,612 340,586 480,566 600,566 740,596 900,640 1060,664
        1220,650! 1220,720!`,
      )
      poppy(pen, '92,500 70,560 60,620 90,720', 78)
      poppy(pen, '190,560 158,600 150,660 160,720', 58)
      poppy(pen, '22,590 6,630 10,680 30,730', 60)
      poppy(pen, '1196,520 1150,570 1130,640 1140,730', 70)
      for (const [left, tall] of [
        [36, 120],
        [58, 84],
        [118, 110],
        [136, 70],
        [204, 80],
        [226, 50],
        [1090, 80],
        [1172, 90],
        [1066, 50],
      ])
        reed(
          pen,
          [
            [left, 700],
            [left + 6, 660 - tall * 0.4],
            [left + tall * 0.5, 660 - tall],
          ],
          [8, 6, 0],
        )
    },
  ],
}

// A floor of the round tower, seen from below, so that its edges are arcs.
function drum(pen, half, low, high) {
  outline(pen, [
    [-half, low, true],
    [-half, high, true],
    [0, high - 14],
    [half, high, true],
    [half, low, true],
    [0, low - 14],
  ])
}
function arches(pen, half, top, height, count) {
  for (let index = 0; index < count; index++) {
    const angle = ((index + 0.5) / count) * Math.PI
    const bow = Math.sin(angle)
    arch(pen, -Math.cos(angle) * half, top + height - bow * 14, (bow * half * 1.9) / count, height)
  }
}
function galata(pen) {
  outline(pen, '-112,0! -98,-250 -92,-404! 92,-404! 98,-250 112,0!')
  drum(pen, 102, -400, -416)
  drum(pen, 90, -414, -500)
  drum(pen, 116, -498, -516)
  drum(pen, 78, -514, -592)
  drum(pen, 94, -590, -604)
  outline(pen, '-94,-602! -46,-690 -14,-776 0,-800! 14,-776 46,-690 94,-602! 0,-616')
  reed(pen, '0,-790 0,-862', [6, 2])
  for (const [top, size] of [
    [-812, 8],
    [-828, 5.5],
    [-841, 4],
  ])
    disc(pen, 0, top, size)
  open(pen, () => {
    arches(pen, 86, -484, 58, 7)
    arches(pen, 74, -578, 52, 7)
    for (const slant of [-0.72, -0.36, 0, 0.36, 0.72])
      reed(
        pen,
        [
          [slant * 14, -764],
          [slant * 52, -690],
          [slant * 96, -622],
        ],
        [2, 4, 5],
      )
    for (const [top, count, half] of [
      [-350, 5, 88],
      [-262, 4, 92],
      [-168, 5, 97],
    ])
      arches(pen, half * 0.94, top, 30, count)
    stones(pen, [
      [-70, -300],
      [-20, -314],
      [44, -308],
      [70, -214],
      [-46, -210],
      [10, -224],
      [-78, -120],
      [34, -112],
      [-14, -96],
    ])
    for (let post = -9; post < 10; post++)
      tear(pen, post * 11.6, -503 - Math.cos((post / 10) * 1.5) * 13, -quarterTurn, 9, 5)
  })
}
// A roof over the lower edge. Its tiles run from the ridge to the eaves.
function roof(pen, places, ridge, eaves, count) {
  outline(pen, places)
  const ends = walk(eaves, count)
  open(pen, () =>
    walk(ridge, count).forEach(({ left, top }, index) => {
      const end = ends[index]
      const middle = [(left + end.left) / 2, (top + end.top) / 2 + 5]
      reed(pen, [[left, top], middle, [end.left, end.top]], [0, 4, 5, 4])
    }),
  )
}
// Hezarfen has jumped from the Galata Tower, on his way to the other shore.
const tower = {
  name: 'the round tower',
  planes: [
    (pen) => {
      outline(
        pen,
        `-20,720! -20,560 240,540 480,520! 520,496 560,492 580,468 640,432 700,466 716,490 760,494
        800,520! 860,516! 884,494 920,484 956,498 970,516! 1090,506 1220,470! 1220,720!`,
      )
      for (const [left, foot, tall] of [
        [540, 500, 150],
        [742, 500, 156],
        [874, 512, 100],
        [972, 512, 104],
      ]) {
        reed(
          pen,
          [
            [left, foot],
            [left, foot - tall],
          ],
          [10, 8, 5, 0],
        )
        reed(
          pen,
          [
            [left - 7, foot - tall * 0.62],
            [left + 7, foot - tall * 0.62],
          ],
          [4, 4],
        )
      }
    },
    (pen) => {
      placed(pen, 980, 110, 1.1, 0.04, cloud)
      placed(pen, 90, 260, 0.9, -0.05, cloud, -1)
      placed(pen, 430, 120, 0.6, -0.05, cloud)
      // The Maiden's Tower on its rock, where the water of two seas meets.
      outline(
        pen,
        `900,640! 930,606 970,598! 974,520! 990,520! 992,470! 984,470! 1006,440 1012,404! 1018,440
        1040,470! 1032,470! 1034,520! 1048,520! 1050,560! 1096,556! 1100,596! 1140,604 1180,640!`,
      )
      open(pen, () => {
        for (const [left, foot] of [
          [1002, 506],
          [1022, 506],
          [1012, 556],
          [1074, 584],
        ])
          arch(pen, left, foot, 10, 20)
      })
      for (const [line, wide] of [
        ['420,628 520,616 620,634 740,618 860,632', 12],
        ['560,662 700,648 820,664 980,650 1200,664', 14],
        ['1010,626 1090,616 1200,632', 9],
      ])
        reed(pen, line, [0, wide, wide, 0])
      placed(pen, 720, 520, 0.42, 0.1, gull)
      placed(pen, 812, 470, 0.32, -0.1, gull)
    },
    (pen) => {
      placed(pen, 236, 792, 0.9, 0.035, galata)
      placed(pen, 712, 262, 1.04, -0.14, hezarfen)
      placed(pen, 1004, 262, 0.95, -0.06, () => guide(pen, true))
      placed(pen, 1066, 96, 0.95, 0.1, gull, -1)
      placed(pen, 452, 470, 0.66, -0.16, gull)
      placed(pen, 60, 90, 0.8, 0.12, gull)
      roof(
        pen,
        '-20,720! -20,540! 34,520! 66,524! 116,566 176,610! 176,720!',
        '-10,548 58,532',
        '-40,690 160,620',
        7,
      )
      roof(
        pen,
        '176,720! 190,596! 250,560! 312,556! 352,588 420,640! 430,720!',
        '238,574 308,566',
        '176,720 420,650',
        9,
      )
      roof(
        pen,
        '430,720! 440,650! 500,606! 548,602! 590,632 660,690! 690,720!',
        '494,618 546,612',
        '430,730 660,700',
        7,
      )
      roof(
        pen,
        '1010,720! 1060,664! 1128,616! 1160,612! 1160,556! 1188,554! 1190,612! 1220,620! 1220,720!',
        '1130,628 1210,630',
        '1030,730 1230,740',
        7,
      )
    },
  ],
}

// A long tail feather with its rib and an eye near the end.
function plume(pen, line, width, teeth, eye = 0.86) {
  const { left, top, across, down } = walk(line, 100)[Math.round(eye * 100)]
  open(pen, () => saz(pen, line, width + 9, teeth))
  saz(pen, line, width, teeth)
  open(pen, () => {
    reed(pen, line, [0, 4, 6, 4, 0], { from: 0.06, to: eye - 0.08 })
    disc(pen, left, top, width * 0.3, width * 0.2, Math.atan2(down, across))
  })
  disc(pen, left, top, width * 0.13)
}
// The simurg spreads over the whole cloth, its heart before the lamp. The light in its wings has the shape of
// thirty birds, half of them in each wing.
function wing(pen, arm, widths, tips, coverts, count, bend) {
  fan(pen, arm, tips, count, [14, 26, 36, 42, 40, 28, 0], { bend, gap: 3.5, slit: 5 })
  fan(pen, arm, coverts, Math.round(count * 0.85), [14, 28, 36, 36, 26, 0], { bend, gap: 3.5 })
  band(pen, arm, widths)
  open(pen, () =>
    walk(arm, 18)
      .slice(3, 18)
      .forEach(({ left, top, across, down, share }, index) => {
        const aside = (index % 2 ? 1 : -1) * swell(widths, share) * 0.19
        placed(
          pen,
          left - down * aside,
          top + across * aside,
          40 - 18 * share,
          Math.atan2(-down, -across),
          flier,
        )
      }),
  )
}
// Thirty birds found the simurg and saw that they were it: si murg means thirty birds.
const simurg = {
  name: 'simurg',
  planes: [
    // Mount Kaf, at the end of the world.
    (pen) => {
      outline(
        pen,
        `-20,720! -20,600 40,520 70,440! 96,470 130,380 170,330! 190,390 230,420 260,500 320,560
        420,600! 520,560 620,600! 760,560 840,480! 870,500 910,390 960,300! 986,370 1020,340 1050,250!
        1080,330 1130,420 1160,400! 1190,470 1220,520! 1220,720!`,
      )
      placed(pen, 200, 90, 1.2, 0.05, cloud)
      placed(pen, 870, 70, 1.1, -0.05, cloud, -1)
    },
    (pen) => {
      plume(pen, '642,495 760,545 880,520 990,540 1080,610 1170,600 1185,530 1135,520', 50, 24)
      plume(pen, '640,500 720,600 830,640 930,620 1010,650 1060,720', 54, 18, 0.7)
      wing(
        pen,
        '625,380 710,265 800,185 900,130 1000,100',
        [70, 92, 92, 72, 44, 8],
        `710,540 790,545 880,530 970,500 1055,450 1130,385 1185,310 1220,220 1235,130 1225,40 1190,-40
          1120,-100`,
        '705,445 775,440 850,415 920,380 985,335 1040,285 1080,225 1105,160 1110,90 1100,20',
        19,
        0.1,
      )
      open(pen, () => disc(pen, 604, 388, 72))
    },
    (pen) => {
      plume(pen, '622,505 590,590 510,640 410,625 320,640 240,690', 54, 18, 0.72)
      plume(pen, '612,500 530,560 430,560 340,580 260,635 170,650 105,600 125,540 180,555', 48, 24)
      plume(pen, '632,515 658,590 620,660 630,740', 50, 12, 0.62)
      wing(
        pen,
        '590,385 500,305 410,255 315,222 230,205',
        [66, 92, 90, 70, 44, 8],
        '505,580 420,600 335,595 250,570 170,530 100,475 45,405 5,320 -20,235 -25,140 -5,50 50,-30',
        '500,490 430,495 365,488 298,465 235,428 182,375 142,310 118,240 112,165 126,95',
        20,
        -0.1,
      )
      outline(pen, '572,320 640,310 676,365 682,430 660,490 630,545! 598,495 556,450 536,395 546,350')
      reed(pen, '604,372 642,300 632,232 590,186 552,150', [120, 88, 58, 48, 58])
      placed(pen, 316, 190, 0.72, -0.12, hoopoe)
      for (const [line, width] of [
        ['560,116 616,104 668,126 700,172 692,226', 32],
        ['544,104 594,58 662,50 722,88 746,150 724,190', 42],
        ['524,100 548,40 612,2 688,8 738,48 744,88 716,92', 46],
        ['506,106 502,50 540,2 602,-26 650,-28', 34],
      ])
        plume(pen, line, width, 10, 0.78)
      reed(
        pen,
        [[512, 188], [492, 208], [482, 236], ...curl(506, 246, 24, 3.3, -0.95)],
        [17, 18, 16, 12, 8, 5, 2],
      )
      reed(
        pen,
        [
          [534, 198],
          [530, 222],
          [540, 246],
          [562, 254],
        ],
        [15, 15, 9, 0],
      )
      outline(
        pen,
        `421,190! 424,164 444,144 474,127 502,106 534,97 564,108 584,136 594,176 580,212 546,208
        514,190 486,186 450,190! 464,176 482,166! 456,168 438,176`,
      )
      open(pen, () => {
        outline(pen, '484,146! 500,130 520,128 540,138! 522,148 502,150')
        reed(pen, '540,138 560,140 574,154', [4, 4, 0])
        reed(pen, '447,152 455,150 460,154', [0, 4, 0])
        disc(pen, 604, 388, 15)
        for (let ray = 0; ray < 16; ray++) {
          const angle = (ray / 16) * full
          const near = ray % 2 ? 26 : 24
          tear(pen, 604 + Math.cos(angle) * near, 388 + Math.sin(angle) * near, angle, ray % 2 ? 18 : 34, 8)
        }
        walk('622,330 648,285 632,232 594,190', 7).forEach(({ left, top, across, down }, index) => {
          for (const aside of index % 2 ? [-13, 13] : [0])
            tear(pen, left - down * aside, top + across * aside, Math.atan2(-down, -across), 15, 9)
        })
      })
      disc(pen, 512, 139, 7)
    },
  ],
}

export const sceneries = [quarter, galleon, chimneys, garden, tree, deep, caravan, mills, tower, simurg]
// Planes from far to near. The farther a plane hangs behind the cloth, the smaller it is painted, because
// stretching it makes it soft, and the paler is its shadow.
const depth = [
  { size: 0.15, strength: 0.42 },
  { size: 0.27, strength: 0.68 },
  { size: 0.5, strength: 1 },
]
function sheet(size) {
  const canvas = document.createElement('canvas')
  canvas.width = sceneWidth * size
  canvas.height = sceneHeight * size
  return { canvas, pen: canvas.getContext('2d') }
}
function shadow(paint, color, size) {
  const [sharp, soft] = [sheet(size), sheet(size)]
  sharp.pen.scale(size, size)
  sharp.pen.fillStyle = sharp.pen.strokeStyle = color
  paint(sharp.pen)
  // The mean of four copies, each moved by two thirds of a pixel: a soft edge without steps.
  soft.pen.globalCompositeOperation = 'lighter'
  soft.pen.globalAlpha = 0.25
  for (const across of [-0.66, 0.66])
    for (const down of [-0.66, 0.66]) soft.pen.drawImage(sharp.canvas, across, down)
  return soft.canvas
}
export function scenery(branch, set) {
  const { canvas, pen } = sheet(0.5)
  sceneries[branch].planes.forEach((paint, index) => {
    pen.globalAlpha = depth[index].strength
    const plane = shadow(paint, set.far, depth[index].size)
    // Its outermost pixels are half empty, they stay outside.
    pen.drawImage(plane, 1, 1, plane.width - 2, plane.height - 2, 0, 0, canvas.width, canvas.height)
  })
  // Before the lamp its light washes over the shadows. That keeps the middle of the cloth calm.
  const [left, top] = set.lamp.map((place) => place / 2)
  const wash = pen.createRadialGradient(left, top, 0, left, top, canvas.width * 0.46)
  for (const [stop, share] of [
    [0, 0.4],
    [0.35, 0.32],
    [1, 0],
  ])
    wash.addColorStop(stop, `rgba(0, 0, 0, ${share})`)
  pen.globalAlpha = 1
  pen.globalCompositeOperation = 'destination-out'
  pen.fillStyle = wash
  pen.fillRect(0, 0, canvas.width, canvas.height)
  return canvas
}
