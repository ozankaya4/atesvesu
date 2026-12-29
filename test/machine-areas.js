// One plain area for each machine: icy slopes, a seesaw and a pair of scales. Nobody can play them,
// the tests of the physics use them because they stay as they are when a level is redrawn.
import { width, height } from '../public/levels.js'

const ledge = (left, top, width, depth = 30) => ({ left, top, width, depth })
const spawn = (left, top, face) => ({ left, top, face })
export const machineAreas = [
  {
    name: 'Kaygan Yamaç',
    hint: '',
    spawns: [spawn(74, 420, 1), spawn(1126, 420, -1)],
    floors: [ledge(0, 420, 245, 260), ledge(465, 610, 270, 70), ledge(955, 420, 245, 260)],
    slopes: [
      { left: 245, top: 420, width: 220, end: 610 },
      { left: 735, top: 610, width: 220, end: 420 },
    ],
    crates: [
      { left: 165, top: 420 },
      { left: 1035, top: 420 },
    ],
    gems: [spawn(347, 437), spawn(853, 437), spawn(600, 480)],
  },
  {
    name: 'Tahterevalli',
    hint: '',
    spawns: [spawn(95, 408, 1), spawn(1105, 408, -1)],
    floors: [
      ledge(0, 408, 315),
      ledge(885, 408, 315),
      ledge(0, 620, 1200, 60),
      ledge(0, 515, 150),
      ledge(1050, 515, 150),
    ],
    seesaws: [{ center: 600, top: 408, width: 570, limit: 0.275 }],
    crates: [{ left: 226, top: 408 }],
    gems: [spawn(399, 246), spawn(801, 246), spawn(600, 330)],
  },
  {
    name: 'Zincirli Terazi',
    hint: '',
    spawns: [spawn(112, 584, 1), spawn(1132, 252, -1)],
    floors: [
      ledge(0, 584, 254, 96),
      ledge(946, 252, 254),
      ledge(446, 418, 308),
      ledge(0, 640, 1200, 40),
      ledge(1055, 545, 145),
      ledge(946, 450, 116),
      ledge(1080, 350, 120),
      ledge(0, 486, 115),
      ledge(134, 391, 120),
      ledge(0, 296, 115),
    ],
    pulleys: [{ centers: [350, 850], top: 418, width: 192, travel: 166, start: 166, axle: 100 }],
    crates: [{ left: 1015, top: 252 }],
    gems: [spawn(350, 303), spawn(850, 480), spawn(600, 335)],
  },
].map((area, index) => ({
  id: index + 1,
  kind: 'duo',
  par: 60,
  // Doors nobody reaches, so that a test never ends by itself.
  exits: [
    { left: -width, top: height },
    { left: -width, top: height },
  ],
  pools: [],
  pads: [],
  gates: [],
  lifts: [],
  ...area,
  gems: area.gems.map(({ left, top }, role) => ({ left, top, role })),
}))
