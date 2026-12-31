// One sweep of the knife: a curve through all the points. The third number of a point is the way from the
// curve to either edge. Flames, waves, hair and the necks of dragons are all made of it.
function bend(before, from, to, after, share) {
  const square = share * share
  const cube = square * share
  return (
    0.5 *
    (2 * from +
      (to - before) * share +
      (2 * before - 5 * from + 4 * to - after) * square +
      (3 * from - before - 3 * to + after) * cube)
  )
}
// The curve as a list of points, each with its half width and its direction.
export function spine(points, steps = 10) {
  const line = []
  for (let index = 0; index < points.length - 1; index++) {
    const [before, from, to, after] = [-1, 0, 1, 2].map(
      (shift) => points[Math.max(0, Math.min(points.length - 1, index + shift))],
    )
    for (let step = index ? 1 : 0; step <= steps; step++)
      line.push([0, 1, 2].map((axis) => bend(before[axis], from[axis], to[axis], after[axis], step / steps)))
  }
  return line.map(([left, top, half], index) => {
    const [back, ahead] = [line[Math.max(0, index - 1)], line[Math.min(line.length - 1, index + 1)]]
    const [across, down] = [ahead[0] - back[0], ahead[1] - back[1]]
    const length = Math.hypot(across, down) || 1
    return { left, top, half: Math.max(0, half), across: across / length, down: down / length }
  })
}
export function sweep(path, points, steps) {
  const line = spine(points, steps)
  line.forEach(({ left, top, half, across, down }, index) =>
    path[index ? 'lineTo' : 'moveTo'](left + down * half, top - across * half),
  )
  for (const { left, top, half, across, down } of line.reverse())
    path.lineTo(left - down * half, top + across * half)
  path.closePath()
}

// What the knife takes out of a band, one slit after the other. The end of each runs beside the start of the
// next, so the light goes through the hide like a twisted cord: with tongues and sparks for fire, with
// breakers and drops for water.
const knives = {
  tongue: [
    [
      [-1.5, 0.5, 0],
      [-0.8, 0.4, 0.22],
      [0.1, 0.02, 0.3],
      [0.9, -0.3, 0.18],
      [1.8, -0.34, 0],
    ],
    [
      [0.1, -0.6, 0],
      [0.42, -0.7, 0.1],
      [0.86, -0.64, 0],
    ],
  ],
  curl: [
    [
      [-1.7, 0.42, 0],
      [-0.8, 0.46, 0.2],
      [0.2, 0.2, 0.3],
      [0.9, -0.24, 0.24],
      [0.72, -0.62, 0.13],
      [0.36, -0.5, 0],
    ],
    [
      [-0.55, -0.32, 0],
      [-0.3, -0.36, 0.14],
      [0, -0.26, 0],
    ],
  ],
}
// The third number of the points is the room a slit may take on either side. `turn` of -1 mirrors the cord,
// `free` says where the hide may be cut. Large slits keep a vein of hide, which is a second sweep inside the
// first: fill the path with 'evenodd'.
export function plait(path, points, knife, { turn = 1, free = () => true } = {}) {
  const [slit, spark] = knives[knife]
  const vein = slit
    .slice(1, -1)
    .map(([along, aside, wide], place, all) => [along, aside, place % (all.length - 1) && wide * 0.2])
  const line = spine(points, 24)
  let gone = 0
  let next = 0
  let count = 0
  line.forEach(({ left, top, half, across, down }, index) => {
    if (index) gone += Math.hypot(left - line[index - 1].left, top - line[index - 1].top)
    if (gone < next + half) return
    next = gone + half * 1.35
    if (!free(left, top, half)) return
    // No two slits of a hand are the same.
    const [lean, long] = [Math.sin(count * 2.4) * 0.07, 1 + Math.sin(count++ * 4.1) * 0.08]
    for (const cut of half > 18 ? [slit, vein, spark] : [slit, spark])
      sweep(
        path,
        cut.map(([along, aside, wide]) => {
          const [ahead, beside] = [along * long, turn * (aside + along * lean)]
          return [
            left + (ahead * across - beside * down) * half,
            top + (ahead * down + beside * across) * half,
            wide * half,
          ]
        }),
        half > 18 ? 9 : 5,
      )
  })
}
