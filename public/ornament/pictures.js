import { both, ring, polar, times, plate, drop, stairs, spark } from './motifs.js'

// The large pieces of the second five branches: what happens on that branch, seen by the knife. They keep to the
// same room as the pieces of the hours.
const turn = Math.PI * 2
const up = -Math.PI / 2
const fine = (value, least = 0.55) => Math.max(least, value)
// The same knife with its right-hand side to the right or to the left.
const mirror = (cut, side) => cut.at(0, 0, side > 0 ? 0 : Math.PI, 1, side)
const diamond = [-1, 0, 0, -1, 1, 0, 0, 1]

// A fish that is bent like a bow and swims clockwise. `way` runs from its gill to the root of its tail, `aside`
// inwards, where its belly is.
function fish(cut, room, { bow, from, sweep, girth, rows, fins }) {
  const place = (way, aside) => polar(bow * room - aside, from - sweep * way)
  const spine = (way) => cut.at(...place(way, 0), from - sweep * way - up)
  const size = girth * room
  const wide = (way) => size * (0.98 + 0.5 * way) * (1 - 0.84 * way ** 1.6)
  const ways = Array.from({ length: 33 }, (_, step) => 0.99 * (step / 32))
  cut.facet([
    ...ways.map((way) => place(way, -wide(way))),
    ...ways.reverse().map((way) => place(way, wide(way))),
  ])
  // Every row of scales is a line of hide from its back to its belly.
  for (let row = 0; row < rows; row++) {
    const way = 0.13 + (row / rows) * 0.8
    const half = wide(way) * 1.03
    const borders = row % 2 ? [-1, -0.34, 0.34, 1] : [-1, -0.67, 0, 0.67, 1]
    const line = spine(way).leave()
    for (let scale = 1; scale < borders.length; scale++) {
      const [one, other] = [borders[scale - 1] * half - 0.1, borders[scale] * half + 0.1]
      const bend = Math.abs(borders[scale] - borders[scale - 1]) < 0.5 ? 0.26 : 0.42
      line.slit(0, one, 0, other, bend, fine(size * 0.07, 0.42))
    }
  }
  const head = spine(0)
  head.blade(times([-0.22, 0, -0.1, 0, 1.3, 0.1, 2.1, 0.12], size), size * 1.36, size * 0.52)
  head.leave().slit(size * 0.02, -size * 1.06, size * 0.02, size * 1.06, 0.2, fine(size * 0.085, 0.5))
  if (room > 18) {
    const line = (...way) => head.leave().slit(...times(way, size), 0.1, fine(size * 0.05, 0.4))
    head.leave().hole(size * 1.16, -size * 0.2, size * 0.17)
    line(1.16, -0.2, 0.9, -1.1)
    line(2.16, 0.16, 1.6, 0.3)
  }
  // The tail opens like a fan.
  const root = spine(1.02)
  for (const hair of room > 24 ? [-0.7, -0.36, 0, 0.36, 0.7] : [-0.55, 0, 0.55]) {
    const long = size * (2.6 - 0.8 * Math.cos(hair * 2.2))
    const flow = [0.16 * size, 0, long * 0.4, -hair * size * 0.4, long * 0.8, 0, long, hair * size * 0.4]
    root.at(0, 0, Math.PI + hair).blade(flow, size * 0.1, size * 0.17)
  }
  if (!fins) return
  for (let ray = 0; ray < 7; ray++) {
    const way = 0.16 + ray * 0.075
    const long = size * (0.98 - 0.09 * ray)
    const back = -wide(way) - size * 0.12
    spine(way).slit(0, back, -long * 0.9, back - long * 0.46, 0.16, fine(size * 0.085))
  }
  for (const [way, long] of [
    [0.24, 0.95],
    [0.62, 0.6],
  ])
    for (const lean of [0.25, 0.8]) {
      const fin = spine(way).at(0, wide(way) + size * 0.14, Math.PI - lean)
      fin.blade(times([0, 0, 0.4, 0.06, 0.9, 0, long, -0.08], size), size * 0.06, size * 0.16)
    }
}
// The carp leaps, and pearls of water leap with it.
function carp(cut, room) {
  const leap = cut.at(room * 0.1, room * 0.03, -0.42)
  const bow = { bow: 0.6, from: -1.12, sweep: 3.25, girth: 0.225 }
  fish(leap, room, { ...bow, rows: room > 34 ? 12 : room > 20 ? 9 : 6, fins: room > 20 })
  for (const [left, top, size] of [
    [0.24, -0.02, 0.06],
    [0.4, 0.14, 0.04],
    [0.16, 0.18, 0.035],
  ])
    cut.hole(left * room, top * room, fine(size * room))
}
// Two fish that follow each other round and round.
function chase(cut, room) {
  const bow = { bow: 0.68, from: -0.9, sweep: 1.7, girth: 0.17, rows: room > 24 ? 6 : 4 }
  ring(cut, 2, (half) => fish(half, room, bow), 0.5)
  spark(cut, room * 0.2)
}
// A shell. Lines of hide cross its ribs, as the sea has let it grow.
function shell(cut, room) {
  const hinge = cut.at(0, room * 0.74, up)
  const count = room > 24 ? 9 : 7
  for (let rib = 0; rib < count; rib++) {
    const angle = (rib / (count - 1) - 0.5) * 2.4
    const long = room * (1.66 - 0.36 * angle * angle)
    const wide = (room * (1.5 - 0.36 * Math.abs(angle))) / count
    hinge.at(0, 0, angle).blade([long * 0.18, 0, long * 0.6, 0, long, 0, long, 0], room * 0.02, wide)
  }
  for (const [reach, high] of [
    [0.42, 0.62],
    [0.8, 0.98],
  ])
    hinge
      .leave()
      .slit(...times([reach * 0.4, -high, reach * 0.4, high], room), -reach * 0.42, fine(room * 0.018, 0.45))
  both((side) => plate(hinge, [-0.03, 0.05, 0.09, 0.1, 0.07, 0.34, -0.13, 0.28, -0.13, 0.05], room, side))
}

// The woman with her hands on her hips, as every kilim knows her. It is woven for a bride.
function bride(cut, room) {
  stairs(cut, 0, room * 0.98, room * 0.66, room * 0.86)
  // Hide that is left standing in an opening hangs on a strap.
  const stay = cut.leave()
  plate(stay, [-0.7, 0.8, 0.7, 0.8, 0.7, 0.85, -0.7, 0.85], room)
  plate(stay, [-0.02, 0.44, 0.02, 0.44, 0.02, 0.84, -0.02, 0.84], room)
  for (const [left, top, size] of [
    [-0.38, 0.825, 0.1],
    [0, 0.825, 0.1],
    [0.38, 0.825, 0.1],
    [0, 0.44, 0.12],
  ])
    plate(stay.at(left * room, top * room), diamond, size * room)
  plate(cut, diamond, room * 0.1)
  stairs(cut.at(0, 0, 0, 1, -1), 0, room * 0.5, room * 0.34, room * 0.36)
  both((side) => {
    const half = mirror(cut, side)
    const arm = [
      0.42, -0.54, 0.62, -0.54, 0.62, -0.42, 0.75, -0.42, 0.75, -0.3, 0.88, -0.3, 0.88, -0.02, 0.75, -0.02,
      0.75, 0.1, 0.62, 0.1, 0.62, 0.22, 0.34, 0.22, 0.34, 0.09, 0.49, 0.09, 0.49, -0.03, 0.62, -0.03, 0.62,
      -0.09, 0.73, -0.09, 0.73, -0.23, 0.62, -0.23, 0.62, -0.29, 0.49, -0.29, 0.49, -0.41, 0.42, -0.41,
    ]
    plate(half, arm, room)
    plate(half, [0.25, -0.8, 0.41, -0.64, 0.25, -0.64], room)
  })
  plate(cut.at(0, -room * 0.79), diamond, room * 0.21)
  plate(stay, [-0.24, -0.81, 0.24, -0.81, 0.24, -0.77, -0.24, -0.77], room)
}
// The camel that carries her, woven from steps and squares.
function camel(cut, room) {
  const beast = cut.at(-room * 0.08, 0)
  const stay = beast.leave()
  stairs(beast, -room * 0.12, -room * 0.12, room * 0.44, room * 0.78)
  plate(stay, [-0.22, -0.08, -0.22, -0.34, -0.12, -0.48, -0.02, -0.34, -0.02, -0.08], room)
  plate(beast, [-0.56, -0.06, 0.32, -0.06, 0.32, 0.32, -0.56, 0.32], room)
  plate(stay, [-0.6, 0.11, 0.36, 0.11, 0.36, 0.15, -0.6, 0.15], room)
  for (const left of [-0.38, -0.12, 0.14]) plate(stay.at(left * room, room * 0.13), diamond, room * 0.11)
  // Neck, head with an ear, tail and legs.
  plate(beast, [0.38, 0.02, 0.56, 0.02, 0.56, -0.54, 0.72, -0.54, 0.72, 0.18, 0.38, 0.18], room)
  plate(beast, [0.52, -0.6, 0.52, -0.72, 0.58, -0.86, 0.68, -0.72, 1.02, -0.72, 1.02, -0.6], room)
  plate(beast, [0.8, -0.55, 1, -0.55, 0.94, -0.46, 0.8, -0.46], room)
  plate(beast, [-0.62, -0.02, -0.72, -0.02, -0.72, 0.4, -0.62, 0.34], room)
  for (const left of [-0.56, -0.36, 0.04, 0.22]) {
    const leg = beast.at(left * room, 0)
    plate(leg, [0, 0.38, 0.1, 0.38, 0.1, 0.94, -0.04, 0.94, -0.04, 0.86, 0, 0.86], room)
  }
}
// An eye against envy, between the horns of two rams.
function eye(cut, room) {
  ring(cut, 4, (side) => {
    const corners = [
      [0.66, 0],
      [0, 0.66],
      [0, 0.44],
      [0.44, 0],
    ]
    side.facet(
      corners.map((corner) => times(corner, room)),
      fine(room * 0.07, 1.2),
    )
  })
  const stay = cut.leave()
  plate(cut, diamond, room * 0.31)
  plate(stay, diamond, room * 0.13)
  plate(stay, [-0.4, -0.02, 0.4, -0.02, 0.4, 0.02, -0.4, 0.02], room)
  const horn = [0.06, 0.05, 0.06, 0.42, 0.42, 0.42, 0.42, 0.14, 0.2, 0.14, 0.2, 0.23, 0.32, 0.23, 0.32, 0.32]
  both((side) => {
    const head = cut.at(0, 0, side * up).at(room * 0.62, 0)
    both((flip) => plate(head, [...horn, 0.16, 0.32, 0.16, 0.05], room, flip))
    plate(mirror(cut, side), [0.78, -0.14, 0.95, 0, 0.78, 0.14], room)
  })
}

// Eight sails of slats turn in the wind of the islands. A rope runs from tip to tip.
function mill(cut, room) {
  const count = room > 20 ? 8 : 6
  const step = turn / count
  const slats = room > 40 ? 6 : room > 26 ? 5 : room > 20 ? 4 : 3
  cut.hole(0, 0, room * 0.1)
  ring(cut, count, (arm) => {
    arm.slit(room * 0.17, 0, room * 1.08, 0, 0, fine(room * 0.022))
    const pace = 0.66 / slats
    for (let slat = 0; slat < slats; slat++) {
      const [near, far] = [0.3 + slat * pace, 0.3 + (slat + 0.56) * pace]
      // The outer slats are shorter: there the rope goes from arm to arm.
      const [one, other] = [near, far].map((way) =>
        Math.min(0.03 + way * Math.tan(step * 0.56), (1.05 - way) * (count > 6 ? 2.2 : 1.5) - 0.02),
      )
      plate(arm, [near, 0.05, far, 0.05, far - 0.02, other, near - 0.02, one], room)
    }
    const [across, down] = polar(1.06, step)
    if (room > 26)
      arm.slit(...times([1.06, 0.03, across - 0.02, down - 0.03], room), -0.05, fine(room * 0.012, 0.4))
  })
}
// Nasreddin Hodja rides his donkey backwards.
function hodja(frame, whole) {
  const [cut, room] = [frame.at(0, whole * 0.06), whole * 0.92]
  const blade = (way, ...reach) => cut.blade(times(way, room), ...reach.map((share) => share * room))
  // The donkey goes to the right.
  blade([-0.6, 0.27, -0.36, 0.2, 0.2, 0.18, 0.46, 0.22], 0.25, 0.25, 0.13, 0.15)
  blade([0.36, 0.16, 0.42, 0.06, 0.52, -0.1, 0.62, -0.32], 0.1, 0.12, 0.13, 0.08)
  blade([0.5, -0.4, 0.62, -0.4, 0.98, -0.12, 0.96, -0.02], 0.06, 0.08, 0.17, 0.12)
  blade([0.5, -0.46, 0.4, -0.6, 0.36, -0.76, 0.38, -0.94], 0.055)
  blade([0.6, -0.47, 0.6, -0.62, 0.66, -0.78, 0.76, -0.92], 0.055)
  for (const [hip, hoof] of [
    [-0.48, -0.54],
    [-0.34, -0.26],
    [0.18, 0.12],
    [0.33, 0.42],
  ])
    blade([hip, 0.46, hip, 0.6, hoof, 0.8, hoof, 1.04], 0.08, 0.05)
  blade([-0.62, 0.28, -0.78, 0.32, -0.74, 0.54, -0.84, 0.7], 0.03, 0.05)
  // Hodja looks back to where he comes from: robe, sleeve, a bearded face and a turban as large as his wit.
  blade([0.06, -0.52, 0.06, -0.36, 0.04, 0.04, 0.04, 0.04], 0.21, 0.4, 0.23, 0.38)
  blade([-0.2, -0.22, -0.3, -0.2, -0.4, -0.08, -0.54, 0.08], 0.06, 0.04)
  blade([-0.28, -0.32, -0.22, -0.42, 0.02, -0.62, 0, -0.62], 0.05, 0.14)
  blade([-0.32, -0.88, -0.32, -0.88, 0.28, -0.88, 0.28, -0.88], 0.27)
  const line = (bend, ...way) => cut.leave().slit(...times(way, room), bend, fine(room * 0.022, 0.45))
  line(0.12, -0.32, -0.8, 0.14, -1.1)
  line(0.12, -0.16, -0.66, 0.3, -0.96)
  if (room < 24) return
  cut.hole(-room * 0.02, -room * 1.16, room * 0.06)
  line(-0.1, 0.04, -0.4, -0.06, 0.08)
  // The strap of the saddle, and his boot below the belly.
  line(0.1, -0.12, 0.04, -0.14, 0.46)
  line(0.1, 0.08, 0.04, 0.05, 0.46)
  blade([0.03, 0.46, 0.02, 0.56, -0.04, 0.62, -0.18, 0.6], 0.05, 0.06)
}
// A sheaf of wheat for the mill.
function sheaf(cut, room) {
  const stem = fine(room * 0.024)
  for (const ear of room > 24 ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1]) {
    const [left, top] = [ear * 0.5, -0.2 + 0.16 * ear * ear]
    cut.blade(times([ear * 0.06, 0.34, ear * 0.16, 0.14, ear * 0.4, 0, left, top], room), stem)
    cut.blade(
      times([ear * 0.06, 0.5, ear * 0.12, 0.66, ear * 0.36, 0.86, ear * 0.42, 0.98], room),
      stem * 1.3,
    )
    const head = cut.at(left * room, top * room, up + ear * 0.62)
    const [long, grains] = [0.68 - 0.1 * Math.abs(ear), room > 24 ? 5 : 4]
    for (let grain = 0; grain < grains; grain++) {
      const way = 0.04 + (grain / grains) * long * 0.82
      const place = (side) => times([way, side * 0.02, way + 0.17, side * 0.12], room)
      both((side) => head.slit(...place(side), side * 0.2, fine(room * 0.032)))
    }
    head.slit(...times([long * 0.86, 0, long * 0.86 + 0.18, 0], room), 0, fine(room * 0.03))
  }
  for (const top of [0.38, 0.46]) cut.slit(...times([-0.17, top, 0.17, top], room), -0.1, fine(room * 0.03))
}

// Hezarfen on his wings of feathers and rope.
function flight(cut, room) {
  const blade = (way, ...reach) => cut.blade(times(way, room), ...reach.map((share) => share * room))
  const large = room > 24
  const count = large ? 9 : 5
  const shoulder = cut.at(room * 0.16, room * 0.14)
  for (let index = 0; index < count; index++) {
    const share = index / (count - 1)
    const long = 0.86 + 0.26 * Math.sin(Math.PI * (0.14 + 0.7 * share))
    const feather = shoulder.at(0, 0, -2.94 + 1.62 * share)
    feather.blade(
      times([0.14, 0, 0.5, -0.03, long, 0, long, 0], room),
      room * 0.03,
      room * (large ? 0.08 : 0.14),
    )
  }
  // Two ropes hold the feathers.
  for (const way of large ? [0.42, 0.74] : [0.56]) {
    const [one, other] = [polar(way * room, -3.12), polar(way * room, -1.14)]
    shoulder.leave().slit(...one, ...other, -0.3, fine(room * 0.018, 0.45))
  }
  blade([0.46, 0.14, 0.26, 0.2, 0, 0.26, -0.24, 0.4], 0.1, 0.13, 0.13, 0.12)
  blade([-0.16, 0.42, -0.42, 0.5, -0.56, 0.32, -0.94, 0.3], 0.07, 0.04)
  blade([-0.08, 0.46, -0.24, 0.66, -0.4, 0.62, -0.56, 0.88], 0.08, 0.045)
  blade([0.34, 0.24, 0.5, 0.34, 0.66, 0.36, 0.9, 0.28], 0.05, 0.035)
  // His head, with a beard that the wind blows back, and the turban.
  cut.hole(room * 0.6, room * 0.03, room * 0.09)
  blade([0.62, 0.1, 0.64, 0.16, 0.6, 0.24, 0.5, 0.28], 0.05, 0.03)
  const cloth = cut.at(room * 0.58, -room * 0.09, -0.2)
  cloth.slit(-room * 0.19, 0, room * 0.19, 0, 0.04, room * 0.058)
  cloth.slit(-room * 0.16, -room * 0.11, room * 0.16, -room * 0.11, -0.04, room * 0.055)
  cloth.blade(times([-0.08, -0.19, -0.06, -0.3, 0.06, -0.3, 0.08, -0.19], room), room * 0.02)
}
// The tower of Galata, from which he flew, with gulls around it.
function tower(cut, room) {
  plate(cut, [0, -1, 0.31, -0.48, -0.31, -0.48], room)
  cut.slit(0, -room * 1.18, 0, -room * 1.03, 0, room * 0.03)
  for (const left of [-0.25, -0.125, 0, 0.125, 0.25])
    plate(cut.at(left * room, 0), [-0.04, -0.42, 0.04, -0.42, 0.04, -0.28, -0.04, -0.28], room)
  plate(cut, [-0.38, -0.24, 0.38, -0.24, 0.33, -0.17, -0.33, -0.17], room)
  both((side) => {
    cut.leave().slit(0, -room * 1.02, side * room * 0.11, -room * 0.46, 0, fine(room * 0.014, 0.4))
    const wall = [side * 0.27, -0.12, side * 0.27, 0.2, side * 0.29, 0.6, side * 0.32, 0.9]
    cut.blade(times(wall, room), fine(room * 0.035))
  })
  for (const [left, foot] of [
    [-0.13, 0.1],
    [0.13, 0.1],
    [0, 0.4],
    [-0.13, 0.68],
    [0.13, 0.68],
  ])
    drop(cut.at(left * room, foot * room, up), room * 0.2, room * 0.06)
  plate(cut, [-0.4, 0.93, 0.4, 0.93, 0.44, 1.02, -0.44, 1.02], room)
  for (const [left, top, size, lean] of [
    [0.68, -0.42, 0.28, -0.12],
    [-0.68, -0.08, 0.34, 0.16],
    [0.72, 0.34, 0.22, 0.1],
  ]) {
    const gull = cut.at(left * room, top * room, lean, size * room)
    both((side) => gull.blade([0, 0.1, side * 0.3, -0.34, side * 0.7, -0.3, side, -0.02], 0.09, 0.06))
  }
}
// A rope laid round and round, with a pearl in every loop.
function coil(cut, room) {
  const lay = (radius, count, high) => {
    const pitch = (turn * radius * room) / count
    const cord = cut.bow(radius * room)
    const strand = times([-1, -0.34, -0.3, -3.3, 0.3, 3.3, 1, 0.34], pitch * 0.84, high * room)
    for (let loop = 0; loop < count; loop++) {
      cord.at(loop * pitch, 0).blade(strand, fine(room * 0.05, 0.75))
      cord.hole((loop + 0.5) * pitch, 0, fine(room * 0.03, 0.6))
    }
  }
  lay(0.78, room > 30 ? 12 : 9, 0.18)
  if (room > 24) lay(0.36, 6, 0.12)
  cut.hole(0, 0, room * 0.09)
}

// The simurg on the wing. Her tail is as long as the way to her.
function simurg(cut, room) {
  const blade = (way, ...reach) => cut.blade(times(way, room), ...reach.map((share) => share * room))
  const small = room < 24
  // Beak, neck and breast, then the crest.
  blade([0.62, -0.62, 0.42, -0.74, 0.3, -0.66, 0.24, -0.5], 0, 0.07, 0.05, 0.09)
  blade([0.28, -0.6, 0.12, -0.34, 0.34, -0.12, -0.02, 0.22], 0.05, 0.16, 0.06, 0.15)
  for (const [angle, long] of [
    [-2.5, 0.3],
    [-2, 0.36],
    [-1.5, 0.3],
  ]) {
    const feather = cut.at(room * 0.32, -room * 0.72, angle)
    feather.slit(room * 0.04, 0, room * long * 0.72, 0, 0.08, fine(room * 0.018))
    feather.hole(room * long, 0, fine(room * 0.035, 0.6))
  }
  const feathers = small ? 4 : 7
  const wide = room * (small ? 0.1 : 0.062)
  for (let index = 0; index < feathers; index++) {
    const share = index / (feathers - 1)
    const long = 0.96 - 0.4 * share
    const feather = cut.at(room * (0.08 - 0.05 * share), room * (0.2 * share - 0.2), -2.28 - 0.98 * share)
    feather.blade(times([0.1, 0, 0.4, -0.1, long, -0.06, long, 0], room), wide * 0.6, wide)
  }
  // Every plume of the tail ends in an eye.
  for (const [way, size] of [
    [[0.02, 0.24, 0.2, 0.5, 0.5, 0.42, 0.62, 0.16], 0.3],
    [[-0.02, 0.28, 0.06, 0.66, 0.36, 0.76, 0.6, 0.6], 0.34],
    [[-0.08, 0.28, -0.12, 0.6, 0, 0.8, 0.18, 0.84], 0.32],
    [[-0.14, 0.24, -0.34, 0.46, -0.4, 0.66, -0.36, 0.78], 0.26],
  ]) {
    blade(way, 0.03, 0.02)
    const tip = cut.at(way[6] * room, way[7] * room, Math.atan2(way[7] - way[5], way[6] - way[4]))
    drop(tip, size * room, size * room * 0.36, { eye: small ? 0 : 0.5 })
  }
}
// Her plumes, opened like a fan.
function plumes(cut, room) {
  const root = cut.at(0, room * 0.8, up)
  const count = room > 24 ? 7 : 5
  for (let index = 0; index < count; index++) {
    const angle = (index / (count - 1) - 0.5) * 2.1
    const long = room * (1.78 - 0.48 * angle * angle)
    const plume = root.at(0, 0, angle)
    plume.slit(room * 0.24, 0, long - room * 0.5, 0, 0, fine(room * 0.026))
    drop(plume.at(long - room * 0.54, 0), room * 0.54, room * (count > 5 ? 0.17 : 0.22), { eye: 0.5 })
    const barb = (side) => times([0.74, side * 0.03, 0.92, side * 0.085], room)
    if (room > 24) both((side) => plume.slit(...barb(side), side * 0.2, fine(room * 0.022)))
  }
  drop(root.at(-room * 0.12, 0), room * 0.3, room * 0.1)
  both((side) =>
    drop(root.at(0, side * room * 0.05, side * 1.4), room * 0.4, room * 0.09, { bend: side * -0.2 }),
  )
}
// One feather that she has left behind.
function quill(cut, room) {
  const spine = [-0.62, 0.86, -0.5, 0.1, -0.16, -0.62, 0.46, -0.5]
  const at = (share) => {
    const rest = 1 - share
    const parts = [rest ** 3, 3 * rest * rest * share, 3 * rest * share * share, share ** 3]
    return [0, 1].map((axis) => parts.reduce((sum, part, index) => sum + part * spine[index * 2 + axis], 0))
  }
  cut.blade(times(spine, room), fine(room * 0.03))
  const count = room > 24 ? 9 : 6
  for (let barb = 0; barb < count; barb++) {
    const way = barb / count
    const [from, to] = [at(0.2 + way * 0.72), at(0.22 + way * 0.72)]
    const root = cut.at(from[0] * room, from[1] * room, Math.atan2(to[1] - from[1], to[0] - from[0]))
    // Inside the bend there is less room.
    both((side) => {
      if (side > 0 && way > 0.6) return
      const long = 0.62 * Math.sin(Math.PI * (0.16 + 0.7 * way)) * (side > 0 ? 1 - 0.7 * way : 1)
      const line = times([0.02, side * 0.05, long * 0.72, side * long * 0.64], room)
      root.slit(...line, side * -0.16, fine(((side > 0 ? 0.34 : 0.42) * room) / count))
    })
  }
  drop(cut.at(room * 0.46, -room * 0.5, 0.42), room * 0.52, room * 0.2, { bend: 0.1, eye: 0.52 })
}

export const pictures = {
  scale: [carp, shell, chase],
  kilim: [bride, camel, eye],
  slats: [mill, hodja, sheaf],
  rope: [flight, coil, tower],
  drops: [simurg, plumes, quill],
}
