import {
  walk,
  swell,
  open,
  outline,
  piece,
  reed,
  reeds,
  band,
  fan,
  disc,
  rhomb,
  tear,
  placed,
} from './knife.js'

// The actors of the far sceneries: birds, beasts and people. Unless it says otherwise they look to the right
// and stand or float at the origin.

// A bird in flight, one unit from beak to tail, flying to the right.
export function flier(pen) {
  outline(
    pen,
    `.52,-.02! .4,-.12 .26,-.13 .12,-.2 .0,-.46 -.22,-.8! -.23,-.5 -.2,-.28 -.16,-.1 -.42,-.05
    -.74,-.16! -.62,.02 -.72,.18! -.36,.12 0,.16 .28,.1 .42,.02`,
  )
  outline(pen, '.22,-.12 .36,-.44 .34,-.8! .16,-.52 .08,-.18')
}
// Birds on their way, the nearest at the end of the line.
export function flock(pen, line, count, small, large) {
  walk(line, count - 1).forEach(({ left, top, across, down, share }, index) => {
    const aside = Math.sin(index * 2.4) * (22 + 26 * share)
    placed(
      pen,
      left - down * aside,
      top + across * aside,
      small + (large - small) * share,
      Math.atan2(down, Math.abs(across)) - 0.15 * Math.cos(index * 1.7),
      flier,
      Math.sign(across),
    )
  })
}

// The hoopoe, who in the old tale leads the birds to the simurg. Look for it, it is in every scenery.
export function guide(pen, glides) {
  if (!glides) fan(pen, '20,-10 32,-12', '22,-88 40,-90 56,-80', 4, [7, 14, 17, 15, 6], { gap: 1.6 })
  outline(
    pen,
    `92,6! 70,-9 57,-15 46,-16 36,-12 14,-11 -12,-3 -34,2 -64,-6! -59,7 -68,19! -34,13 -8,13 18,10
    38,2 52,-3 67,-3`,
  )
  fan(pen, '54,-14 40,-14', '78,-44 62,-54 40,-54 22,-44', 5, [2, 7, 10, 7, 0], { gap: 1.4 })
  pen.save()
  // On the way down the wing hangs below the bird, and its bands with it.
  if (glides) pen.transform(1, 0, 0, -0.92, 8, 0)
  fan(pen, '14,-8 -14,-2', '-18,-82 -44,-80 -66,-64 -80,-40', 7, [9, 17, 20, 18, 7], { gap: 1.6 })
  open(pen, () => {
    reeds(
      pen,
      [3, 6, 6, 3],
      '0,-46 -20,-43 -35,-34 -46,-20',
      '-6,-60 -28,-58 -47,-46 -60,-30',
      '-11,-74 -36,-72 -57,-57 -71,-37',
    )
  })
  pen.restore()
  open(pen, () => {
    disc(pen, 50, -9, 2.6)
    reed(pen, '-50,-1 -46,7 -50,15', [3, 3])
  })
}
// The same bird when it rests.
export function hoopoe(pen) {
  fan(pen, '-34,-34 -26,-24', '-104,-6 -92,14', 3, [9, 12, 13, 12], { gap: 2 })
  fan(pen, '20,-90 6,-86', '42,-134 22,-146 0,-144 -20,-130 -32,-110', 6, [4, 8, 11, 8, 0], { gap: 1.6 })
  outline(
    pen,
    `78,-66! 56,-80 38,-86 24,-94 8,-90 -2,-76 -18,-58 -42,-36 -34,-20 -10,-10 12,-14 28,-34
    31,-56 33,-70 54,-73`,
  )
  reeds(pen, [4, 3], '2,-12 5,3', '-7,-12 -4,3')
  open(pen, () => {
    disc(pen, 24, -80, 3.6)
    for (const step of [0, 1, 2, 3])
      reed(
        pen,
        [
          [8 - step * 11, -62 + step * 9],
          [4 - step * 11, -44 + step * 9],
          [-8 - step * 11, -34 + step * 8],
        ],
        [0, 5, 0],
      )
  })
}
// A feather of the hoopoe sinks to the ground.
export function feather(pen) {
  const rib = '-34,132 -10,58 6,-20 -4,-134'
  outline(
    pen,
    `-4,-134! 24,-104 42,-66 46,-34! 24,-14! 45,-18! 38,24 16,46 -8,56! -20,36 -20,14! -4,0!
    -20,2! -18,-46 -16,-98`,
  )
  for (const [line, width] of [
    ['-8,54 -28,58 -40,74', 7],
    ['-10,56 10,62 22,82', 7],
    ['-12,60 -26,74 -28,92', 6],
    ['-14,64 0,78 2,96', 6],
  ])
    reed(pen, line, [width, width, 0])
  open(pen, () => {
    reeds(
      pen,
      [15, 11, 6],
      '50,-86 28,-72 12,-66',
      '54,-52 30,-40 14,-34',
      '52,2 30,10 12,12',
      '-26,-78 -12,-70 -3,-66',
      '-28,-32 -14,-26 0,-22',
    )
    reed(pen, rib, [0, 5, 5, 3, 0], { from: 0.28, to: 0.94 })
  })
  reed(pen, rib, [4, 6, 0], { to: 0.3 })
}

// Birds of the tree, one hundred units high, looking to the right, with their feet at the origin.
export function songbird(pen) {
  fan(pen, '-30,-34 -22,-22', '-92,0 -72,22', 3, [10, 13, 13, 7], { gap: 2 })
  outline(pen, '50,-76! 36,-84 24,-92 8,-90 -4,-76 -20,-56 -38,-34 -30,-16 -8,-8 14,-13 31,-34 35,-56 37,-69')
  reeds(pen, [4, 3], '2,-12 5,3', '-7,-12 -4,3')
  open(pen, () => {
    disc(pen, 26, -78, 3.6)
    reed(pen, '16,-58 6,-30 -30,-16', [0, 5, 4, 0])
    reed(pen, '4,-58 -8,-38 -34,-24', [0, 4, 4, 0])
  })
}
export function singer(pen) {
  fan(pen, '-26,-34 -16,-22', '-74,18 -50,32', 3, [10, 13, 13, 7], { gap: 2 })
  outline(
    pen,
    `40,-126! 26,-112 10,-112 -4,-100 -10,-80 -20,-58 -34,-34 -26,-16 -4,-8 16,-14 32,-36 34,-60
    28,-82 32,-98 46,-106! 28,-104!`,
  )
  reeds(pen, [4, 3], '4,-12 8,3', '-5,-12 -2,3')
  open(pen, () => {
    disc(pen, 12, -101, 3.6)
    reed(pen, '12,-64 6,-34 -26,-16', [0, 5, 4, 0])
    reed(pen, '0,-64 -8,-40 -30,-24', [0, 4, 4, 0])
  })
}
export function alighting(pen) {
  fan(pen, '-30,-36 -24,-24', '-92,-24 -84,12', 4, [10, 14, 15, 8], { gap: 2 })
  fan(pen, '26,-62 6,-60', '58,-150 34,-164 10,-156 -8,-138', 7, [8, 14, 15, 10, 0], { bend: -0.12, gap: 2 })
  outline(pen, '54,-60! 40,-70 28,-76 14,-72 -4,-60 -34,-42 -30,-24 -8,-14 14,-18 32,-36 40,-52')
  fan(pen, '12,-58 -12,-48', '-2,-158 -36,-150 -64,-126 -76,-98', 7, [8, 15, 17, 12, 0], {
    bend: -0.12,
    gap: 2,
  })
  reeds(pen, [4, 3], '4,-18 14,3', '-7,-18 2,3')
  open(pen, () => disc(pen, 30, -65, 3.6))
}

// A gull glides to the left on long, bent wings.
export function gull(pen) {
  outline(pen, '58,4! 46,-6 34,-7 10,-8 -14,-4 -46,2 -60,0! -56,8 -62,14! -30,13 6,14 32,8 44,4')
  reed(pen, '10,-2 30,-50 66,-62 134,-30', [26, 25, 20, 11, 0])
  reed(pen, '0,0 -34,-42 -74,-46 -150,4', [28, 27, 22, 12, 0])
  open(pen, () => {
    disc(pen, 43, -2, 2.2)
    reeds(pen, [0, 4, 0], '-26,-24 -66,-34 -112,-16', '-14,-12 -44,-28 -78,-26', '28,-28 60,-48 96,-40')
  })
}
export function stork(pen) {
  reeds(pen, [5, 4], '-4,-46 -2,2', '10,-46 14,2')
  outline(
    pen,
    `-52,-40! -24,-64 4,-74 20,-82 24,-102 18,-118 24,-132 36,-136 46,-130 92,-112! 46,-120
    36,-112 37,-94 36,-72 24,-52 0,-42 -28,-36`,
  )
}
// Storks greet each other with the head thrown back.
export function clatter(pen) {
  reeds(pen, [5, 4], '-4,-46 -8,2', '10,-46 8,2')
  outline(
    pen,
    `-52,-40! -24,-64 2,-74 14,-88 8,-104 -4,-114 -10,-128 -2,-140 -22,-184! 8,-142 14,-128
    14,-116 26,-104 34,-86 36,-68 24,-52 0,-42 -28,-36`,
  )
}

// The peacock looks back over its train, which sweeps across the garden.
export function peacock(pen) {
  const root = [872, 268]
  const trail = walk([root, [760, 330], [620, 372], [460, 420], [300, 500], [150, 620]], 100)
  const feathers = (tips, count, width) =>
    walk(tips, count).forEach((goal) => {
      const far = Math.hypot(goal.left - root[0], goal.top - root[1])
      const via = trail[Math.round(Math.min(1, far / 850) * 55)]
      const line = [root, [via.left, via.top], [goal.left, goal.top]]
      band(pen, line, [4, 8, 12, 22, width, width, 0], 3.5)
      const { left, top, across, down } = walk(line, 20)[18]
      const turn = Math.atan2(down, across)
      open(pen, () => disc(pen, left, top, width * 0.42, width * 0.32, turn))
      disc(pen, left + across * 2, top + down * 2, width * 0.2, width * 0.16, turn)
    })
  feathers(
    `700,240 560,262 420,300 280,360 140,450 40,560 20,690 130,730 280,690 420,600 560,530 690,450
    780,380`,
    32,
    34,
  )
  feathers('740,268 620,300 500,345 380,410 270,500 230,590 300,610 410,540 530,470 650,410 760,350', 19, 31)
  feathers('770,285 670,325 560,375 460,440 440,490 520,450 640,390 760,330', 10, 28)
  piece(
    pen,
    `872,112! 896,93 920,80 946,84 966,106 970,144 980,190 1002,232 1000,276 968,312 916,326 866,312
    818,270! 862,242 900,214 924,180 932,148 926,122 906,114`,
    5,
  )
  fan(pen, '972,262 938,226', '800,340 770,312 768,284 790,262', 6, [18, 28, 26, 18, 0], { gap: 3, slit: 3 })
  fan(pen, '976,254 944,222', '880,318 858,290 862,256', 5, [16, 26, 24, 0], { gap: 3 })
  for (const [left, top] of [
    [934, 22],
    [957, 17],
    [980, 22],
    [1000, 36],
    [1014, 56],
  ]) {
    reed(
      pen,
      [
        [936, 84],
        [(940 + left) / 2, (76 + top) / 2 - 6],
        [left, top],
      ],
      [3, 2.5, 2.5],
    )
    tear(pen, left, top, Math.atan2(top - 84, left - 936), 16, 11)
  }
  open(pen, () => {
    outline(pen, '900,102! 912,92 926,93 932,101! 918,107')
    const spots = walk('950,116 952,152 960,192 982,240 976,282', 8)
    spots.forEach(({ left, top, across, down, share }, index) => {
      for (const row of index % 2 ? [-0.5, 0.5] : index > 4 ? [-1, 0, 1] : [0]) {
        const aside = row * (16 + share * 12)
        tear(
          pen,
          left - down * aside,
          top + across * aside,
          Math.atan2(-down, -across),
          10 + share * 8,
          6 + share * 5,
        )
      }
    })
  })
  disc(pen, 916, 99, 4)
  reeds(pen, [7, 5], '914,320 906,362', '944,318 950,362')
}

// The head of a carp, looking to the right, one hundred and eighty units high at the gills.
function carp(pen) {
  outline(
    pen,
    `-2,-90! 64,-92 122,-66 160,-36 192,-18! 208,-4! 190,6 150,18! 186,20 200,32! 178,48 136,68
    74,88 -2,90!`,
  )
  reed(pen, '174,34 200,64 192,104 160,126', [9, 7, 5, 0])
  reed(pen, '150,44 160,80 136,112 102,118', [8, 6, 4, 0])
  open(pen, () => {
    reed(pen, '72,-82 98,-30 96,30 66,82', [0, 9, 11, 8, 0])
    reed(pen, '44,-80 70,-28 68,30 40,82', [0, 5, 6, 5, 0])
    disc(pen, 132, -26, 17)
    reed(pen, '150,18 132,26 118,24', [4, 4, 0])
    reeds(pen, [0, 5, 0], '166,-14 170,-10 168,-4', '106,28 118,42 114,58', '124,40 134,50 132,60')
  })
  disc(pen, 134, -26, 9)
}
// A fish is bent like its spine, which runs from the gills to the tail. Its back is on the outer side.
export function fish(pen, spine, widths, scales) {
  const steps = walk(spine, 200)
  const beside = (share, aside, more = 0) => {
    const step = steps[Math.round(Math.max(0, Math.min(1, share)) * 200)]
    const reach = (aside * swell(widths, step.share)) / 2 + Math.sign(aside) * more
    return [step.left + step.down * reach, step.top - step.across * reach]
  }
  // The long fin of the back, the fin behind the gills and the two of the belly.
  for (const [side, from, to, count, long] of [
    [-1, 0.14, 0.74, 26, 58],
    [1, 0.03, 0.17, 9, 112],
    [1, 0.42, 0.52, 6, 84],
    [1, 0.72, 0.8, 5, 60],
  ])
    for (let ray = 0; ray < count; ray++) {
      const share = from + ((to - from) * ray) / (count - 1)
      const high = long * (0.35 + 0.65 * Math.sin(Math.PI * (0.12 + (0.8 * ray) / count)))
      const tip = beside(share + 0.11, side, high)
      band(
        pen,
        [beside(share, side * 0.9), beside(share + 0.04, side, high * 0.55), tip],
        [13, 17, 10, 0],
        2.5,
      )
    }
  const [head, tail] = [steps[0], steps[200]]
  placed(pen, tail.left, tail.top, widths.at(-1) / 40, Math.atan2(tail.down, tail.across), () => {
    fan(
      pen,
      '-14,-14 -14,14',
      '96,-176 214,-160 262,-96 214,-36 150,0 226,40 268,104 206,168 90,170',
      15,
      [12, 20, 24, 18, 0],
      { bend: 0.13, gap: 2.5, slit: 3 },
    )
  })
  band(pen, spine, widths)
  open(pen, () => {
    for (let index = 1; index < scales; index++) {
      const share = index / scales
      const wide = swell(widths, share)
      // Seven rows of scales side by side, every second one set back.
      for (let row = index % 2; row < 7; row += 2) {
        const aside = (row - 3) / 3.5
        const [low, high] = [beside(share - 0.012, aside - 0.13), beside(share - 0.012, aside + 0.13)]
        reed(pen, [low, beside(share + wide * 0.00022, aside), high], [0, wide * 0.034, 0])
      }
    }
  })
  placed(pen, head.left, head.top, widths[0] / 180, Math.atan2(-head.down, -head.across), carp)
}

// Gazelles look to the right, two hundred and fifty units high with their horns. One watches, the other
// grazes.
export const watching = {
  neck: `30,-108 48,-122 56,-152 62,-178 78,-190 96,-184 116,-170! 112,-160 94,-160 84,-150 80,-124 70,-92
    48,-74`,
  horns: ['78,-186 68,-208 78,-232 68,-256', '86,-186 82,-208 94,-230 88,-254'],
  ear: [70, -180, -2.5],
}
export const grazing = {
  neck: '30,-108 56,-100 78,-72 92,-40 112,-14! 104,-4 90,-8 72,-26 58,-48 48,-70',
  horns: ['84,-54 106,-70 110,-96 130,-110', '78,-58 94,-78 94,-106 112,-124'],
  ear: [86, -52, -0.6],
}
export function gazelle(pen, { neck, horns, ear }) {
  reed(pen, '40,-84 34,-44 44,0', [14, 6, 5])
  reed(pen, '50,-84 58,-44 54,0', [15, 7, 5])
  reed(pen, '-46,-82 -34,-50 -50,-26 -42,0', [24, 10, 6, 5])
  reed(pen, '-54,-82 -50,-50 -70,-26 -66,0', [28, 11, 6, 5])
  reed(pen, '-68,-92 -84,-84 -86,-66', [8, 9, 0])
  outline(pen, `-66,-98 -44,-108 0,-104 ${neck} 20,-70 -20,-70 -50,-62 -70,-72`)
  reeds(pen, [7, 6, 4, 0], ...horns)
  tear(pen, ...ear, 26, 12)
  open(pen, () => {
    reed(pen, '-52,-84 -10,-88 34,-86', [0, 6, 0])
    for (const [left, top] of [
      [-44, -97],
      [-24, -99],
      [-4, -98],
      [16, -99],
    ])
      disc(pen, left, top, 2.6)
  })
}
export function cat(pen) {
  outline(
    pen,
    `-14,0! -26,-16 -28,-42 -19,-66 -8,-80 -7,-96 -12,-117! 3,-107 15,-107 28,-118! 25,-97 22,-82
    27,-60 30,-30 34,0!`,
  )
  reed(pen, '-16,-6 -42,4 -52,34 -40,60 -50,80', [9, 10, 9, 8, 3])
}
function donkey(pen) {
  reeds(
    pen,
    [15, 7, 6],
    '-46,-56 -52,-28 -64,0',
    '-38,-56 -30,-30 -26,0',
    '30,-58 22,-28 10,0',
    '40,-60 48,-30 58,0',
  )
  outline(
    pen,
    `-60,-68 -48,-84 -18,-84 16,-84 38,-96 54,-118 66,-130 78,-124 98,-100 100,-90 90,-86 72,-94
    62,-78 46,-58 16,-52 -24,-52 -50,-46 -62,-54`,
  )
  outline(pen, '62,-126! 48,-154 52,-172! 66,-152 70,-128!')
  outline(pen, '70,-126! 64,-158 72,-174! 80,-152 78,-124!')
  reed(pen, '-60,-68 -72,-50 -70,-30', [5, 4, 8])
}

// A camel walks to the right. Camels pace: both legs of one side go forward together.
export function camel(pen, step = 1) {
  for (const [line, widths] of [
    [
      [
        [-54, -92],
        [-46 + step * 4, -62],
        [-54 + step * 8, -38],
        [-58 - step * 22, -4],
      ],
      [28, 17, 8, 7],
    ],
    [
      [
        [40, -86],
        [40 - step * 4, -42],
        [34 - step * 14, -4],
      ],
      [20, 11, 7],
    ],
    [
      [
        [-60, -92],
        [-54 + step * 2, -62],
        [-64 + step * 4, -40],
        [-60 + step * 18, -2],
      ],
      [32, 19, 9, 8],
    ],
    [
      [
        [50, -86],
        [54 + step * 6, -42],
        [54 + step * 16, -2],
      ],
      [23, 12, 8],
    ],
  ]) {
    reed(pen, line, widths)
    const [left, top] = line.at(-1)
    outline(pen, [
      [left - 7, top - 5],
      [left + 3, top - 8],
      [left + 13, top - 2],
      [left + 13, top + 2, true],
      [left - 9, top + 2, true],
    ])
  }
  outline(
    pen,
    `-78,-106 -66,-124 -44,-130 -26,-146 -6,-164 14,-152 30,-134 50,-126 72,-110 92,-110 108,-126
    114,-150 113,-174 120,-189 131,-194 141,-189 153,-184 166,-184 175,-175 176,-164! 165,-168! 171,-160
    162,-155 148,-161 137,-160 131,-152 130,-132 120,-104 100,-87 74,-81 52,-74 10,-76 -30,-80 -56,-72
    -78,-84`,
  )
  outline(pen, '119,-184 108,-196! 126,-192')
  reed(pen, '-78,-108 -88,-88 -84,-64', [6, 4, 7])
}
// A cloth with diamonds, a fringe, pompons on the neck and a bell.
export function harness(pen) {
  open(pen, () => {
    reeds(pen, [3, 3], '-46,-134 -40,-106 -44,-78', '36,-136 34,-106 38,-78')
    for (const [left, top, size] of [
      [-22, -122, 8],
      [0, -126, 10],
      [20, -120, 8],
      [-24, -98, 7],
      [-2, -100, 9],
      [18, -97, 7],
    ])
      rhomb(pen, left, top, size)
    reeds(pen, [2.5, 2.5], '150,-184 147,-172 149,-160', '116,-172 132,-168 147,-172')
    reed(pen, '131,-180 137,-184 143,-180', [0, 4, 0])
  })
  for (const { left, top } of walk('70,-84 98,-88 118,-106 129,-134', 5)) disc(pen, left + 3, top + 4, 6)
  outline(pen, '92,-86! 86,-62 82,-58! 106,-58! 102,-62 98,-86!')
  for (let thread = 0; thread < 9; thread++)
    reed(
      pen,
      [
        [-42 + thread * 10, -80],
        [-44 + thread * 10, -66],
      ],
      [4, 3],
    )
}
export function litter(pen) {
  outline(pen, '-50,-140! -46,-196 -30,-222 0,-240! 30,-222 46,-196 52,-138! 0,-156')
  reed(pen, '0,-236 2,-264', [4, 3])
  reed(pen, '2,-262 -20,-268 -40,-258 -62,-268', [13, 11, 7, 0])
  open(pen, () => {
    outline(pen, '-22,-160! -24,-194 0,-216! 24,-194 22,-160! 0,-168')
    for (const side of [-1, 1])
      reed(
        pen,
        [
          [side * 34, -204],
          [side * 38, -180],
          [side * 36, -152],
        ],
        [0, 5, 0],
      )
  })
  // The one who sits inside, with a veil.
  outline(pen, '-13,-160! -13,-176 -8,-188 0,-198 8,-188 14,-176 14,-160!')
}
export function goods(pen) {
  outline(pen, '-66,-128 -70,-152 -44,-166 -20,-156 -10,-140 -30,-118 -54,-114')
  outline(pen, '18,-134 30,-156 56,-154 66,-134 52,-114 28,-116')
  outline(pen, '-34,-164 -26,-190 4,-198 30,-186 34,-162 0,-150')
  open(pen, () => {
    reeds(pen, [3, 4, 3], '-60,-150 -44,-138 -38,-120', '54,-150 44,-136 44,-120', '-8,-196 -2,-176 -4,-156')
  })
}

// Every caravan follows a donkey, and on it sits a man who smokes.
export function leader(pen) {
  donkey(pen)
  outline(pen, '-30,-78! -30,-118 -18,-142 2,-146 18,-132 22,-108 38,-88 42,-52 48,-38! 28,-36! 24,-62 8,-76')
  disc(pen, 2, -156, 12)
  outline(pen, '-14,-162! -22,-176 -10,-192 12,-192 22,-178 16,-162! 0,-168')
  outline(pen, '10,-154! 18,-140 12,-126! 0,-138')
  reed(pen, '10,-120 30,-126 38,-140', [9, 8, 5])
  reed(pen, '14,-150 40,-138 56,-142', [2.4, 3, 3])
  outline(pen, '51,-140! 51,-151! 61,-151! 60,-139!')
}
// Hacivat calls up from the street, his beard and his good manners well trimmed.
export function hacivat(pen) {
  outline(pen, '-34,-30! -34,-6 -44,0! 0,0! -4,-10 -14,-14 -14,-34!')
  outline(pen, '12,-34! 14,-8 6,0! 56,0! 48,-10 34,-14 32,-34!')
  outline(
    pen,
    `-30,-192 -44,-150 -46,-110 -62,-60 -70,-26! -20,-20 20,-20 62,-28! 50,-70 42,-120 36,-160
    28,-194! 0,-204`,
  )
  // One arm asks, the other lies on the heart.
  piece(pen, '-4,-190 -24,-176 -20,-146 4,-128 34,-138 62,-160 80,-184! 66,-190! 48,-174 28,-164 18,-184')
  outline(
    pen,
    `70,-176! 84,-200 80,-226! 90,-216 94,-234! 100,-216 110,-226! 104,-204 112,-206! 98,-186
    82,-172!`,
  )
  piece(
    pen,
    `-22,-198! -28,-226 -22,-250! 30,-252! 34,-240 48,-230! 36,-226 39,-219 34,-214! 46,-204 62,-206
    72,-216! 66,-192 42,-184 20,-186 4,-196!`,
  )
  piece(
    pen,
    `-34,-240! -42,-260 -28,-276! -27,-308 -16,-338 0,-342 12,-326 20,-300 24,-278! 43,-264 40,-246!
    6,-256`,
  )
  open(pen, () => {
    disc(pen, 26, -236, 3)
    reed(pen, '10,-214 24,-216 38,-210', [0, 4, 0])
    reed(pen, '-36,-254 4,-268 40,-256', [0, 5, 0])
    reed(pen, '-8,-120 0,-80 2,-24', [0, 5, 6])
    reed(pen, '-44,-122 -20,-114 -8,-118', [5, 5])
    for (const top of [-100, -84, -68, -52]) tear(pen, 12, top, 0, 9, 7)
    for (const { left, top } of walk('-62,-36 -20,-30 20,-30 56,-37', 9)) disc(pen, left, top, 3)
  })
}
// Karagöz leans out of his window on the right side of the street, where he lives in every play.
export function karagoz(pen) {
  piece(pen, '70,20! 20,30 -30,14 -58,-20 -62,-66 -40,-98 0,-108 50,-90 80,-50!')
  piece(pen, '10,-84 -20,-84 -36,-58 -66,-30 -104,-22 -138,-6! -132,14! -96,8 -56,2 -18,-26 6,-46')
  outline(pen, '-132,-10! -156,-8 -168,2 -196,20! -170,14 -166,20 -176,34! -156,24 -150,32! -138,20 -126,12!')
  piece(
    pen,
    `-36,-94! -14,-116 -16,-150 -36,-170! -98,-168! -102,-152 -122,-142 -124,-128 -108,-124!
    -116,-116 -106,-110! -112,-96! -100,-92! -98,-78! -86,-82! -78,-68! -68,-78! -54,-70! -50,-84!`,
  )
  piece(
    pen,
    `-108,-158! -120,-184 -108,-214 -70,-232 -22,-226 24,-206 52,-164 48,-132! 30,-154 0,-164
    -30,-156!`,
  )
  open(pen, () => {
    disc(pen, -84, -142, 11, 12)
    reed(pen, '-104,-114 -88,-108 -74,-116', [0, 5, 0])
    reeds(pen, [0, 6, 0], '-112,-176 -60,-196 -16,-176', '-104,-206 -40,-212 24,-176')
    reed(pen, '-58,-126 -42,-120 -40,-104', [0, 5, 0])
    for (const [left, top] of [
      [-34, -34],
      [-14, -12],
      [16, 4],
      [20, -58],
      [38, -34],
    ])
      tear(pen, left, top, 0.7, 13, 9)
  })
  disc(pen, -88, -141, 5.5)
  disc(pen, 48, -122, 11)
}
// Nasreddin Hodja, who sat on his donkey the wrong way round. It is the donkey, he said, that looks the wrong
// way.
export function hodja(pen) {
  donkey(pen)
  outline(
    pen,
    `30,-72! 36,-104 26,-130 6,-140 -12,-134 -24,-110 -36,-92 -44,-68 -42,-42! -20,-38! -18,-56
    4,-66`,
  )
  outline(pen, '-22,-42! -24,-24 -44,-18 -62,-30! -44,-32 -40,-46!')
  reed(pen, '-6,-124 -36,-112 -54,-128 -58,-154', [15, 13, 9, 3])
  piece(
    pen,
    `14,-140! 18,-156 10,-170! -14,-172! -16,-164 -30,-156! -20,-152 -23,-144! -44,-108! -20,-116
    -2,-128`,
  )
  piece(
    pen,
    `-22,-164! -46,-176 -48,-200 -24,-212! -16,-230 4,-236 22,-226 28,-210! 48,-198 46,-176 18,-164!
    -2,-172`,
  )
  open(pen, () => {
    reed(pen, '-26,-86 -6,-78 30,-84', [4, 4])
    reed(pen, '-48,-84 -50,-60 -46,-38 -48,-26', [0, 4, 4, 3])
    reed(pen, '-14,-60 -14,-44 -18,-30', [0, 4, 3])
    reeds(pen, [0, 5, 0], '-44,-180 -4,-192 44,-180', '-40,-198 0,-210 42,-196')
    disc(pen, -11, -160, 2.4)
    reed(pen, '-20,-142 -26,-128 -36,-116', [0, 3, 0])
  })
}
// Hezarfen Ahmed Çelebi, who bound wings to his arms, jumped from this tower and came down on the other
// shore.
export function hezarfen(pen) {
  fan(pen, '30,-22 48,-26', '-4,-206 26,-224 58,-224 88,-208', 5, [8, 20, 28, 25, 6], { gap: 2, slit: 3 })
  // Coat, wide trousers, shoes with curled toes.
  outline(
    pen,
    `78,-34 56,-42 22,-36 -16,-26 -54,-20 -84,-10 -110,18! -70,20 -64,36! -30,20 0,20 38,14 66,4
    82,-12`,
  )
  outline(pen, '-56,-16 -92,-34 -134,-34 -164,-14! -146,6 -108,12 -58,12')
  outline(pen, '-60,-2 -88,14 -116,44 -124,74! -94,78 -66,58 -44,20')
  reeds(pen, [18, 11, 17, 0], '-150,-20 -192,-26 -214,-34 -232,-58', '-114,72 -146,92 -168,92 -190,72')
  fan(pen, '30,-14 -10,-12', '-26,-206 -84,-206 -136,-180 -180,-138 -206,-92', 9, [12, 24, 32, 28, 8], {
    gap: 2,
    slit: 3.5,
  })
  // The arm runs along the frame of the wing.
  band(pen, '40,-16 14,-76 -34,-196', [24, 15, 4], 3)
  piece(
    pen,
    `74,-24! 82,-52 96,-60! 118,-60! 119,-50 129,-39! 120,-35 122,-28! 117,-25 119,-16 124,6! 108,-2
    96,-10 84,-8!`,
  )
  piece(pen, '84,-54! 68,-70 72,-94 90,-108! 96,-122 106,-122 110,-108! 128,-98 132,-76 120,-56! 102,-62')
  open(pen, () => {
    reed(pen, '-20,-116 -84,-98 -134,-46', [3, 6, 6, 3])
    reed(pen, '78,-62 100,-68 124,-62', [0, 4, 0])
    reed(pen, '72,-82 96,-90 130,-82', [0, 5, 0])
    reed(pen, '90,-106 104,-76 122,-64', [0, 4, 0])
    disc(pen, 111, -44, 2.6)
    reed(pen, '-16,-22 -20,0 -14,18', [4, 4])
  })
}
