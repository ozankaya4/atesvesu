// The figures of the ornament. They grow from the origin to the right, `size` long, or lie around the origin.
const turn = Math.PI * 2
export const both = (paint) => (paint(1), paint(-1))
export function ring(cut, count, paint, shift = 0) {
  for (let index = 0; index < count; index++) paint(cut.at(0, 0, shift + (index / count) * turn), index)
}
// Points in a row, across and down by turns, `long` times as long and `high` times as high.
export const times = (points, long, high = long) =>
  points.map((value, index) => value * (index % 2 ? high : long))
export const polar = (radius, angle) => [radius * Math.cos(angle), radius * Math.sin(angle)]
// A polygon from corners in a row, across and down by turns, drawn one unit large.
export function plate(cut, corners, size, side = 1) {
  const points = []
  for (let index = 0; index < corners.length; index += 2)
    points.push([corners[index] * size, corners[index + 1] * size * side])
  cut.facet(points)
}
// Openings thinner than this look like scratches.
const thin = (value, least = 0.5) => Math.max(least, value)

export function tulip(cut, size) {
  const way = times([0, 0.03, 0.16, 0.42, 0.66, 0.16, 1, 0.4], size)
  both((side) => cut.at(0, 0, 0, 1, side).blade(way, thin(size * 0.15), thin(size * 0.09, 0.4)))
  if (size > 10) cut.blade(times([0.3, 0, 0.5, 0, 0.7, 0, 1.04, 0], size), size * 0.075)
}
export function rosette(cut, radius, petals = 6) {
  cut.hole(0, 0, radius * 0.17)
  const wide = (radius * 2.5) / petals
  const way = times([0.34, 0, 0.62, 0, 0.96, 0, 1, 0], radius)
  ring(cut, petals, (petal) => petal.blade(way, wide * 0.5, wide))
}
export function whirl(cut, radius, petals = 6) {
  cut.hole(0, 0, radius * 0.18)
  const way = times([0.32, 0, 0.6, -0.2, 1, -0.28, 0.94, 0.2], radius)
  ring(cut, petals, (petal) => petal.blade(way, radius * 0.14, radius * 0.24))
}
export function carnation(cut, size) {
  cut.blade(times([0, 0, 0.1, 0, 0.26, 0, 0.36, 0], size), 0.09 * size, 0.12 * size)
  // Small ones have fewer petals, or the bridges between them would tear.
  const petals = size > 12 ? 5 : 3
  const [near, far, half] = [0.2 * size, 0.74 * size, (petals > 3 ? 0.145 : 0.2) * size]
  const jag = (side) => [
    [far * 0.93, side * half],
    [far * 0.9, side * half * 0.45],
  ]
  const edge = [[near, 0], ...jag(-1), [far, 0], ...jag(1).reverse()]
  for (let index = 0; index < petals; index++) {
    const petal = cut.at(0.26 * size, 0, (index - (petals - 1) / 2) * (petals > 3 ? 0.5 : 0.74))
    petal.facet(edge)
    // Veins, where the flower is large enough for them.
    const vein = (side) =>
      petal.leave().slit(far * 1.02, side * half * 0.46, far * 0.6, side * half * 0.16, 0, 0.6, 0.45)
    if (size > 24) both(vein)
  }
}
export const moon = (cut, radius) => cut.crescent(0, 0, radius, 0.42, 0.8)
// Kites that lean on each other around a small star of hide.
export function star(cut, radius, rays = radius < 5.5 ? 6 : 8) {
  const [across, down] = polar(radius * 0.62, (Math.PI / rays) * 0.78)
  ring(cut, rays, (ray) =>
    ray.facet([
      [radius * 0.24, 0],
      [across, -down],
      [radius, 0],
      [across, down],
    ]),
  )
}
// A star in one piece.
export function octagram(cut, radius, rays = 8, notch = 0.765, strap = 0) {
  const corner = (_, index) => polar(index % 2 ? radius * notch : radius, (index * Math.PI) / rays)
  cut.facet(Array.from({ length: rays * 2 }, corner), strap)
}
export const spark = (cut, radius) => octagram(cut, radius, 4, 0.34)
// Three balls, each with a black one inside that hangs on the edge and so stays in the hide.
export function balls(cut, size) {
  for (const [left, top] of [
    [-0.46, 0.42],
    [0.46, 0.42],
    [0, -0.42],
  ])
    cut.at(left * size, top * size, -0.7).crescent(0, 0, size * 0.42, 0.44, 0.66)
}
export function flame(cut, size) {
  cut.blade(times([0, 0, 0.34, -0.42, 0.56, 0.26, 1, -0.04], size), size * 0.17, size * 0.12)
}
// A long leaf that bends over. A large one is split by a rib of hide that is gone before the tip.
export function saz(cut, size, side = 1) {
  const leaf = cut.at(0, 0, 0, 1, side)
  const way = times([0, 0, 0.3, -0.3, 0.78, -0.4, 1, 0.02], size)
  leaf.blade(way, size * 0.13, size * 0.12, size * 0.06, size * 0.1)
  if (size < 14) return
  const rib = times([-0.1, 0.1, 0.24, -0.22, 0.5, -0.33, 0.74, -0.24], size)
  leaf.leave().blade(rib, size * 0.07, size * 0.03, size * 0.035, size * 0.012)
}
// Pointed at its root and round at its end. The eye of hide inside hangs on the point.
export function drop(cut, size, wide, { bend = 0, eye = 0 } = {}) {
  cut.blade(times([0, 0, 0.36, bend, 1.02, 0, 1, 0], size), wide * 0.2, wide)
  if (eye) cut.leave().blade(times([-0.04, 0, 0.3, bend * 0.9, 0.84, 0, 0.82, 0], size), 0.35, wide * eye)
}
// A stair of three steps on both sides, `wide` at its foot: no loom weaves a slanting line.
export function stairs(cut, left, foot, wide, high) {
  const side = (sign) =>
    [1, 0.67, 0.34].flatMap((share, step) =>
      [step, step + 1].map((level) => [left + sign * wide * share, foot - (high * level) / 3]),
    )
  cut.facet([...side(-1), ...side(1).reverse()])
}
