import {
  both,
  ring,
  polar,
  times,
  tulip,
  carnation,
  rosette,
  moon,
  star,
  octagram,
  spark,
  balls,
  flame,
  saz,
} from './motifs.js'

// The large pieces in the middle of thick places, about `room` in every direction. Two for every hour, so that a level
// with many thick places does not show the same one again and again.
const turn = Math.PI * 2
const up = -Math.PI / 2

// A rosette, tulips that open towards a scalloped edge, and a pointed tip on every scallop.
function medallion(cut, room) {
  const count = room > 42 ? 12 : room > 24 ? 8 : 6
  const step = turn / count
  rosette(cut, room * 0.36, count)
  ring(cut, count, (ray) => {
    tulip(ray.at(room * (count > 8 ? 0.47 : 0.42), 0), room * (count > 8 ? 0.28 : 0.36))
    const [across, down] = polar(1, step / 2)
    const [near, far] = [room * 0.84, room * 1.04]
    const scallop = [near * across, -near * down + 0.7, far * 0.98, -far * down * 0.62]
    ray.blade([...scallop, far * 0.98, far * down * 0.62, near * across, near * down - 0.7], room * 0.035)
  })
  ring(
    cut,
    count,
    (ray) => {
      if (count < 12) ray.slit(room * 0.48, 0, room * 0.76, 0, 0, room * 0.036, room * 0.05)
      ray.slit(room * 0.92, 0, room * 1.12, 0, 0, room * 0.05, room * 0.03)
    },
    step / 2,
  )
}
// The almond of old book covers, with a tulip at each end. It lies, or stands where the place is higher than wide, and
// stretches where the place is longer than wide.
function almond(scene, room, { upright, lengthy }) {
  const cut = scene.at(0, 0, upright ? up : 0, lengthy ? 1.14 : 0.94)
  const edge = (along) => [along * room * 0.84, room * 0.6 * (1 - along * along)]
  const stops = [-1, -0.62, -0.21, 0.21, 0.62, 1]
  rosette(cut, room * 0.22, room > 30 ? 8 : 6)
  both((side) => {
    const half = cut.at(0, 0, 0, 1, side)
    stops
      .slice(1)
      .forEach((stop, index) =>
        half.slit(...edge(stops[index] + 0.035), ...edge(stop - 0.035), 0.2, room * 0.032),
      )
    for (const stop of stops.slice(1, -1)) {
      const [left, top] = edge(stop)
      half.slit(left, top + room * 0.05, left * 1.08, top + room * 0.2, 0, room * 0.034, room * 0.022)
    }
    tulip(half.at(0, room * 0.27, -up), room * 0.23)
    const end = cut.at(0, 0, side > 0 ? 0 : Math.PI)
    tulip(end.at(room * 0.27, 0), room * 0.36)
    tulip(end.at(room * 0.9, 0), room * 0.27)
    for (const flip of [1, -1])
      end
        .at(0, 0, 0, 1, flip)
        .blade(times([0.17, 0.2, 0.18, 0.43, 0.38, 0.41, 0.5, 0.22], room), room * 0.052, room * 0.032)
  })
}
// An oil lamp on its chains, and the light around it.
function lantern(cut, room) {
  const part = (points) => cut.facet(points.map((point) => times(point, room)))
  const line = (from, to, one, other = one) =>
    cut.slit(...times([...from, ...to], room), 0, Math.max(0.5, room * one), Math.max(0.5, room * other))
  cut.hole(0, -room, room * 0.05)
  part([
    [-0.36, -0.52],
    [0.36, -0.52],
    [0.3, -0.43],
    [-0.3, -0.43],
  ])
  part([
    [-0.07, -0.39],
    [0.07, -0.39],
    [0.03, -0.16],
    [-0.03, -0.16],
  ])
  cut.blade(times([0, -0.12, 0, 0.06, 0, 0.32, 0, 0.5], room), room * 0.13)
  part([
    [-0.1, 0.55],
    [0.1, 0.55],
    [0.17, 0.64],
    [-0.17, 0.64],
  ])
  line([0, 0.7], [0, 1], 0.03, 0.06)
  both((side) => {
    line([side * 0.05, -0.93], [side * 0.32, -0.57], 0.022)
    part([
      [side * 0.12, -0.39],
      [side * 0.27, -0.39],
      [side * 0.14, -0.16],
      [side * 0.07, -0.16],
    ])
    cut.blade(
      times([side * 0.06, -0.12, side * 0.32, 0.02, side * 0.32, 0.36, side * 0.06, 0.5], room),
      room * 0.08,
    )
    cut.blade(
      times([side * 0.12, -0.13, side * 0.66, -0.06, side * 0.66, 0.44, side * 0.12, 0.51], room),
      room * 0.06,
    )
    for (const [angle, long] of [
      [-0.1, 0.98],
      [0.32, 0.84],
      [0.72, 0.98],
      [1.12, 0.84],
    ]) {
      const [near, far] = [polar(0.62, angle), polar(long, angle)].map(([across, down]) => [
        side * across,
        0.18 + down * 0.9,
      ])
      line(near, far, 0.03, 0.02)
    }
  })
}

// The crescent holds a star. Two clouds of hide drift across it.
function crescent(cut, room) {
  const sky = cut.at(0, 0, -0.62)
  sky.crescent(0, 0, room * 0.92, 0.36, 0.79)
  star(cut.at(room * 0.26, -room * 0.22, 0.2), room * 0.4, room > 24 ? 12 : 8)
  sky.crescent(0, 0, room * 1.09, 0.07, 0.96)
  const cloud = (left, top, size) => {
    const drift = cut.leave().at(left * room, top * room, 0, size * room)
    drift.blade([0, 0.06, 0.34, 0.3, 0.56, -0.24, 1, 0], 0.04)
    drift.blade([0.74, -0.05, 0.22, 0, 0.12, -0.5, 0.46, -0.4], 0.075, 0.05, 0.02, 0.03)
  }
  cloud(-1.14, 0.2, 0.9)
  cloud(-0.86, 0.7, 1.2)
  for (const [left, top, size] of [
    [0.74, -0.68, 0.13],
    [0.95, -0.2, 0.08],
    [0.42, -0.95, 0.07],
  ])
    spark(cut.at(room * left, room * top, 0.2), room * size)
}
// Eight long rays, and a small moon in every gap.
function compass(cut, room) {
  star(cut, room * 0.44, 8)
  ring(cut, 8, (ray, index) => {
    const long = index % 2 ? 0.86 : 1.1
    ray.facet(
      [
        [0.52, 0],
        [0.62, -0.075],
        [long, 0],
        [0.62, 0.075],
      ].map((point) => times(point, room)),
    )
  })
  ring(
    cut,
    8,
    (ray) => {
      moon(ray.at(room * 0.68, 0), room * 0.15)
      spark(ray.at(room * 0.94, 0), room * 0.055)
    },
    turn / 16,
  )
}
// A comet: a star that draws its long hair behind it.
function comet(cut, room) {
  const [left, top] = [0.42, -0.42]
  star(cut.at(left * room, top * room, 0.2), room * 0.42, room > 24 ? 12 : 8)
  for (const [leave, arrive, wide] of [
    [1.5, 1.52, 0.035],
    [1.95, 1.9, 0.055],
    [2.4, 2.34, 0.07],
    [2.85, 2.76, 0.055],
    [3.3, 3.2, 0.035],
  ]) {
    const [across, down] = polar(0.54, leave)
    const [far, low] = polar(1.06, arrive)
    const [from, to] = [
      [left + across, top + down],
      [far, low],
    ]
    cut.slit(...times([...from, ...to], room), -0.16, room * wide, room * wide * 0.7)
  }
  for (const [far, low, size] of [
    [-0.62, -0.62, 0.1],
    [-0.14, -0.86, 0.06],
    [0.72, 0.5, 0.08],
  ])
    spark(cut.at(room * far, room * low, 0.2), room * size)
}

// A bunch of flowers that springs from one root and leans a little, as on the tiles.
function bunch(cut, room) {
  const stem = (...points) => cut.blade(times(points, room), Math.max(0.6, room * 0.024))
  stem(0.02, 0.94, 0.08, 0.6, -0.06, 0.3, 0.06, -0.06)
  carnation(cut.at(room * 0.07, -room * 0.1, up + 0.1), room * 0.9)
  saz(cut.at(-room * 0.09, room * 0.97, up - 1.12), room * 0.98, -1)
  saz(cut.at(room * 0.14, room * 0.97, up + 1.24), room * 0.88, 1)
  stem(-0.06, 0.7, -0.14, 0.46, -0.44, 0.4, -0.43, 0.12)
  tulip(cut.at(-room * 0.43, room * 0.05, up - 0.14), room * 0.5)
  stem(0.08, 0.74, 0.18, 0.5, 0.5, 0.52, 0.52, 0.29)
  tulip(cut.at(room * 0.53, room * 0.22, up + 0.18), room * 0.42)
  for (const [side, long] of [
    [-1, 0.02],
    [1, 0.12],
  ]) {
    stem(side * 0.05, 0.52, side * 0.1, 0.4, side * 0.2, 0.34, side * 0.2, 0.1 + long)
    cut.hole(side * room * 0.2, room * (0.03 + long), room * 0.045)
  }
}
// One branch that bends under the weight of its flower.
function spray(cut, room) {
  const stem = (...points) => cut.blade(times(points, room), Math.max(0.6, room * 0.026))
  stem(-0.28, 0.98, 0.36, 0.86, 0.62, 0.36, 0.33, 0.02)
  carnation(cut.at(room * 0.31, -room * 0.03, up - 0.24), room * 0.9)
  saz(cut.at(-room * 0.36, room * 0.98, up - 0.5), room * 0.84, 1)
  stem(0.02, 0.8, -0.06, 0.62, -0.34, 0.66, -0.32, 0.4)
  tulip(cut.at(-room * 0.32, room * 0.33, up - 0.2), room * 0.46)
  saz(cut.at(room * 0.52, room * 0.4, up + 0.6), room * 0.7, 1)
  stem(0.18, 0.88, 0.28, 0.82, 0.38, 0.82, 0.45, 0.75)
  rosette(cut.at(room * 0.62, room * 0.68), room * 0.18, 5)
}
// A slender cypress between two tulips.
function cypress(cut, room) {
  const count = room > 24 ? 11 : 8
  const tree = cut.at(0, room * 0.7, up)
  tree.blade(times([-0.3, 0, -0.22, 0, -0.1, 0, -0.03, 0], room), room * 0.045)
  const tip = 1.5 - 1.4 / count
  tree.blade(times([tip, 0, tip + 0.1, 0, 1.6, 0, 1.76, 0], room), room * 0.055)
  both((side) => {
    for (let index = 0; index < count; index++) {
      const share = index / count
      const wide = 0.32 * Math.sin(Math.PI * (0.22 + 0.78 * share) ** 0.75) + 0.03
      const [from, to] = [
        [share * 1.4, side * 0.022],
        [share * 1.4 + wide * 1.15, side * wide],
      ]
      tree.slit(...times([...from, ...to], room), side * 0.14, room * 0.018, room * 0.04)
    }
    cut.blade(
      times([side * 0.05, 0.98, side * 0.34, 0.98, side * 0.62, 0.92, side * 0.64, 0.64], room),
      Math.max(0.6, room * 0.026),
    )
    tulip(cut.at(side * room * 0.65, room * 0.56, up + side * 0.14), room * 0.46)
  })
}

// The great star of a pulpit door. All its pieces are parted by straps of one and the same width.
function pulpit(cut, room) {
  const count = room > 42 ? 12 : room > 20 ? 10 : 8
  const [step, strap] = [turn / count, Math.max(1.4, room * 0.095)]
  const [tip, notch, fork, peak, edge] = [0.38, 0.21, 0.72, 0.9, 1.14].map((share) => share * room)
  octagram(cut, tip, count, notch / tip, strap)
  ring(
    cut,
    count,
    (ray) => {
      const [one, other] = [-step / 2, step / 2]
      ray.facet(
        [[notch, 0], polar(tip, one), polar(fork, one), [peak, 0], polar(fork, other), polar(tip, other)],
        strap,
      )
      // A splinter of hide hangs from the outer point of every large piece.
      const half = Math.max(0.7, room * 0.036)
      ray.leave().facet([
        [peak, -0.7],
        [room * 0.68, -half],
        [room * 0.4, 0],
        [room * 0.68, half],
        [peak, 0.7],
      ])
    },
    step / 2,
  )
  ring(cut, count, (ray) =>
    ray.facet([[fork, 0], polar(peak, -step / 2), [edge, 0], polar(peak, step / 2)], strap),
  )
}
// A plaited star: every line runs from tip to tip, under the first one it meets, over the next and so on. `leap` tells
// how many tips a line passes by.
function plait(cut, room, count, leap) {
  const step = turn / count
  const near = room * 1.1 * Math.cos((leap * step) / 2)
  const [half, strap] = [Math.max(0.55, room * (leap > 2 ? 0.028 : 0.05)), Math.max(1.15, room * 0.042)]
  // Where a line stops before the one it dives under, or goes on behind it. Both ends lie along that other line.
  const beside = (aside, other, before) => {
    const reach = near + Math.sign(other) * (before ? -1 : 1) * (half + strap)
    return (reach - aside * Math.cos(other * step)) / Math.sin(other * step)
  }
  // Two lines that meet at a tip are parted along the ray between them.
  const tip = (aside) => aside * Math.tan((leap * step) / 2) - strap * 0.8
  const others = Array.from({ length: leap * 2 - 2 }, (_, index) => index - leap + (index < leap - 1 ? 1 : 2))
  const dives = others.filter((_, index) => index % 2 === 0)
  ring(cut, count, (ray) => {
    for (let part = 0; part <= dives.length; part++) {
      const from = (aside) => (part ? beside(aside, dives[part - 1], false) : -tip(aside))
      const to = (aside) => (part < dives.length ? beside(aside, dives[part], true) : tip(aside))
      const [inner, outer] = [near - half, near + half]
      ray.facet([
        [inner, from(inner)],
        [inner, to(inner)],
        [outer, to(outer)],
        [outer, from(outer)],
      ])
    }
  })
  if (leap > 2)
    ring(cut, count, (ray) => spark(ray.at(room * 0.84, 0), room * 0.055), ((leap % 2) * step) / 2)
  if (room > 28) star(cut, near * 0.72, count)
  else octagram(cut, near * 0.66, count)
}
const knot = (cut, room) => plait(cut, room, room > 42 ? 12 : room > 28 ? 10 : 8, room > 42 ? 4 : 3)
// Two squares laid crosswise and plaited: the star of the Seljuks.
const seal = (cut, room) => plait(cut, room, 8, 2)

// Three balls in a wheel of flames, long ones and short ones in turn.
function wheel(cut, room) {
  balls(cut, room * 0.52)
  const count = room > 42 ? 11 : room > 24 ? 9 : 7
  ring(cut, count, (ray) => flame(ray.at(room * 0.58, 0, -0.5), room * 0.62))
  ring(cut, count, (ray) => flame(ray.at(room * 0.6, 0, -0.5), room * 0.32), Math.PI / count)
}
// Two leaves that hold the three balls between them, and fire above.
function embrace(cut, room) {
  balls(cut.at(0, room * 0.16), room * 0.38)
  flame(cut.at(room * 0.02, -room * 0.32, up - 0.04), room * 0.76)
  both((side) => {
    // Upwards is ahead here, and aside is away from the middle.
    const half = cut.at(0, 0, up, 1, side)
    saz(half.at(-room * 0.98, room * 0.07, 0.24), room * 1.4, -1)
    flame(half.at(room * 0.38, room * 0.3, 0.62), room * 0.44)
    flame(half.at(-room * 0.08, room * 0.78, 0.42), room * 0.44)
    flame(half.at(-room * 0.58, room * 0.7, 0.9), room * 0.4)
  })
}
// A pomegranate with its seeds. The crown is on fire.
function pomegranate(cut, room) {
  const fruit = cut.at(0, 0, up)
  for (const [along, aside] of [
    [0.2, 0.12],
    [0.2, -0.12],
    [0, 0],
    [0, 0.24],
    [0, -0.24],
    [-0.2, 0.12],
    [-0.2, -0.12],
  ])
    fruit.at(room * along, room * aside).slit(-room * 0.09, 0, room * 0.09, 0, 0, room * 0.06, room * 0.04)
  flame(fruit.at(room * 0.5, 0), room * 0.58)
  fruit.blade(times([-0.88, 0, -0.8, 0.03, -0.7, 0.03, -0.59, 0], room), room * 0.045)
  both((side) => {
    const half = cut.at(0, 0, up, 1, side)
    half.blade(times([-0.52, 0.03, -0.46, 0.72, 0.34, 0.74, 0.44, 0.12], room), room * 0.07)
    flame(half.at(room * 0.46, room * 0.13, 0.62), room * 0.42)
    saz(half.at(-room * 0.96, room * 0.05, 1.12), room * 1.02, -1)
  })
}

export const centres = {
  lamp: [medallion, almond, lantern],
  moon: [crescent, compass, comet],
  dawn: [bunch, spray, cypress],
  dusk: [pulpit, knot, seal],
  ember: [wheel, embrace, pomegranate],
}
