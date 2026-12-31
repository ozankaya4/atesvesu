// The skeleton of a shape: the middle line of every band, the joints where bands meet, the thick blocks and the
// scraps that are left. All of it is read from the depth field, whose ridges are the middle lines.
const pace = 3
const thinnest = 5
const narrow = 5.6
const thick = 23
const between = (value, low, high) => Math.max(low, Math.min(high, value))
const distance = (one, other) => Math.hypot(one[0] - other[0], one[1] - other[1])
const median = (values) => values.slice().sort((one, other) => one - other)[Math.floor(values.length / 2)]
const widthOf = (points) => median(points.map((point) => point[2]))
// Whether the last stretch of a line turns a corner, also a rounded one.
function turns(line) {
  if (line.length < 17) return false
  const [before, start, stop, after] = [-17, -14, -4, -1].map((index) => line.at(index))
  const [one, other] = [distance(before, start), distance(stop, after)]
  const along = (start[0] - before[0]) * (after[0] - stop[0]) + (start[1] - before[1]) * (after[1] - stop[1])
  return along < 0.4 * one * other
}
// The same line with a point at every pace.
function even(line) {
  return line.flatMap((point, index) => {
    if (!index) return [point]
    const before = line[index - 1]
    const steps = Math.max(1, Math.round(distance(before, point) / pace))
    return Array.from({ length: steps }, (_, step) => {
      const share = (step + 1) / steps
      return [before[0] + (point[0] - before[0]) * share, before[1] + (point[1] - before[1]) * share]
    })
  })
}

export function skeleton(depth, width, height) {
  const at = (left, top) => {
    const column = Math.floor(left - 0.5)
    const row = Math.floor(top - 0.5)
    if (column < 0 || row < 0 || column >= width - 1 || row >= height - 1) return 0
    const cell = row * width + column
    const across = left - 0.5 - column
    const down = top - 0.5 - row
    const upper = depth[cell] + (depth[cell + 1] - depth[cell]) * across
    const lower = depth[cell + width] + (depth[cell + width + 1] - depth[cell + width]) * across
    return upper + (lower - upper) * down
  }
  // Ground that is already spoken for, in squares of four pixels.
  const columns = Math.ceil(width / 4)
  const taken = new Uint8Array(columns * Math.ceil(height / 4))
  const square = (left, top) => Math.floor(top / 4) * columns + Math.floor(left / 4)
  function claim(left, top, radius) {
    for (let down = -radius; down <= radius; down += 2)
      for (let across = -radius; across <= radius; across += 2) {
        if (across * across + down * down > radius * radius) continue
        const [column, row] = [left + across, top + down]
        if (column >= 0 && row >= 0 && column < width && row < height) taken[square(column, row)] = 1
      }
  }
  // One pace ahead and back onto the ridge, until the band ends, forks, turns a corner or, on a ring, reaches `goal`.
  function follow(start, [across, down], lowest, goal = start) {
    let [left, top] = start
    const points = []
    while (points.length < 2000) {
      let [nextLeft, nextTop] = [left + across * pace, top + down * pace]
      const reach = Math.min(4, at(nextLeft, nextTop) * 0.8)
      if (reach < 1) break
      const sides = () =>
        [-1, 1].map((side) => at(nextLeft - side * down * reach, nextTop + side * across * reach))
      const [before, after] = sides()
      const shift = between((after - before) / 2, -1.4, 1.4)
      nextLeft -= down * shift
      nextTop += across * shift
      const here = at(nextLeft, nextTop)
      const [one, other] = sides()
      // To both sides of a band the depth falls as fast as one walks. In a mere corner it falls more slowly.
      if (here < lowest || here - (one + other) / 2 < 0.78 * reach || taken[square(nextLeft, nextTop)]) break
      const [ahead, aside] = [nextLeft - left + across * 1.5, nextTop - top + down * 1.5]
      const length = Math.hypot(ahead, aside)
      ;[across, down] = [ahead / length, aside / length]
      ;[left, top] = [nextLeft, nextTop]
      points.push([left, top, here])
      if (turns(points) || (distance([left, top], goal) < pace * 2 && (goal !== start || points.length > 12)))
        break
    }
    return points
  }
  // The direction in which the ground stays deep the longest.
  function grain(left, top, reach) {
    let best = -1
    let angle = 0
    for (let turn = 0; turn < 24; turn++) {
      const heading = (turn / 24) * Math.PI
      const [across, down] = [Math.cos(heading) * reach, Math.sin(heading) * reach]
      const least = Math.min(at(left + across, top + down), at(left - across, top - down))
      if (least > best + 0.02) [best, angle] = [least, heading]
    }
    return [Math.cos(angle), Math.sin(angle)]
  }
  function line(left, top, lowest, heading) {
    const ahead = follow([left, top], heading, lowest)
    const back = follow(
      [left, top],
      [-heading[0], -heading[1]],
      lowest,
      ahead.length > 12 ? ahead.at(-1) : undefined,
    )
    return [...back.reverse(), [left, top, at(left, top)], ...ahead]
  }
  // The tops of the ground, from the deepest one on.
  function peaks(least) {
    const found = []
    for (let row = 2; row < height - 2; row += 2)
      for (let column = 2; column < width - 2; column += 2) {
        const cell = row * width + column
        const value = depth[cell]
        if (value < least || value < depth[cell - 2] || value < depth[cell + 2]) continue
        if (value < depth[cell - 2 * width] || value < depth[cell + 2 * width] || taken[square(column, row)])
          continue
        found.push([value, column + 0.5, row + 0.5])
      }
    return found.sort((one, other) => other[0] - one[0])
  }

  // Thick places: connected ground that is nearly as deep as its deepest point, with nothing deeper beside it.
  const flooded = new Uint8Array(width * height)
  function plateau(value, startLeft, startTop) {
    const cells = [[startLeft, startTop]]
    for (const [column, row] of cells)
      for (const [across, down] of [
        [3, 0],
        [-3, 0],
        [0, 3],
        [0, -3],
      ]) {
        const [near, low] = [column + across, row + down]
        if (near < 2 || low < 2 || near >= width - 2 || low >= height - 2) continue
        const cell = Math.floor(low) * width + Math.floor(near)
        if (depth[cell] > value) return null
        if (flooded[cell] || depth[cell] < value * 0.8) continue
        flooded[cell] = 1
        cells.push([near, low])
      }
    const mean = [0, 1].map((axis) => cells.reduce((sum, cell) => sum + cell[axis], 0) / cells.length)
    const middle = cells.reduce((best, cell) => (distance(cell, mean) < distance(best, mean) ? cell : best))
    const [left, top] = middle
    const radius = at(left, top)
    const reach = radius * 1.2
    const across = Math.min(at(left - reach, top), at(left + reach, top))
    const down = Math.min(at(left, top - reach), at(left, top + reach))
    return { left, top, radius, upright: down > across + 1, lengthy: Math.max(across, down) > 3 }
  }
  const blocks = []
  for (const [value, left, top] of peaks(thick)) {
    if (flooded[Math.floor(top) * width + Math.floor(left)]) continue
    const block = plateau(value, left, top)
    if (
      block &&
      blocks.every(
        (other) =>
          distance([block.left, block.top], [other.left, other.top]) > other.radius * 2.5 + block.radius,
      )
    )
      blocks.push(block)
  }
  for (const { left, top, radius } of blocks) claim(left, top, radius * 0.8)

  const bands = []
  const visit = (left, top) => {
    if (taken[square(left, top)]) return
    const points = line(left, top, thinnest, grain(left, top, 5))
    if (points.length < 3) return
    for (const [across, down, radius] of points) claim(across, down, Math.max(3, radius * 0.6))
    bands.push({ points })
  }
  for (let row = 3; row < height - 3; row++)
    for (let column = 3; column < width - 3; column += row % 6 ? width : 1) {
      const cell = row * width + column
      if (depth[cell] >= thinnest && depth[cell] >= depth[cell - 1] && depth[cell] > depth[cell + 1])
        visit(column + 0.5, row + 0.5)
    }
  for (let row = 3; row < height - 3; row++)
    for (let column = 3; column < width - 3; column += 6) {
      const cell = row * width + column
      if (depth[cell] >= thinnest && depth[cell] >= depth[cell - width] && depth[cell] > depth[cell + width])
        visit(column + 0.5, row + 0.5)
    }

  const scraps = []
  for (const [value, left, top] of peaks(6.5)) {
    if (
      taken[square(left, top)] ||
      blocks.some((block) => distance([left, top], [block.left, block.top]) < block.radius * 2)
    )
      continue
    const highest = [
      [4, 0],
      [-4, 0],
      [0, 4],
      [0, -4],
      [3, 3],
      [-3, 3],
      [3, -3],
      [-3, -3],
    ].every(([across, down]) => at(left + across, top + down) <= value)
    if (!highest) continue
    scraps.push({ left, top, radius: value, heading: grain(left, top, value * 0.6) })
    claim(left, top, value * 1.5)
  }
  return connect(bands, blocks, scraps, at)
}

// Joins what the tracer has found: ends that lie together become a joint, gentle bends are no joint at all.
function connect(bands, blocks, scraps, at) {
  const joints = [
    ...blocks.map((block) => ({ ...block, block: true })),
    ...scraps.map((scrap) => ({ ...scrap, scrap: true })),
  ]
  // From a point uphill to the deepest place close by.
  function settle(left, top) {
    for (let step = 0; step < 6; step++) {
      const around = [
        [0, 0],
        [1.5, 0],
        [-1.5, 0],
        [0, 1.5],
        [0, -1.5],
      ].map(([across, down]) => [left + across, top + down])
      ;[left, top] = around.reduce((best, place) => (at(...place) > at(...best) + 0.01 ? place : best))
    }
    return { left, top, radius: at(left, top) }
  }
  const meet = ([left, top, radius], other) => {
    let best = null
    let least = Infinity
    for (const joint of joints) {
      const gap = distance([left, top], [joint.left, joint.top])
      const reach = joint.block ? joint.radius + radius * 1.3 : 1.6 * Math.max(radius, joint.radius)
      if (gap > reach || gap > least || (joint === other && gap > pace * 2)) continue
      if (at((left + joint.left) / 2, (top + joint.top) / 2) > 3) [best, least] = [joint, gap]
    }
    if (!best) joints.push((best = { left, top, radius }))
    else if (!best.block && !best.scrap)
      Object.assign(best, settle((left + best.left) / 2, (top + best.top) / 2))
    return best
  }
  for (const band of bands) {
    const first = meet(band.points[0])
    band.ends = [first, meet(band.points.at(-1), first)]
  }
  // The arms of a joint: `angle` is the direction in which one sees the band from the joint, `course` the direction in
  // which the band itself runs a little further on.
  const heading = (from, to) => Math.atan2(to[1] - from[1], to[0] - from[0])
  const armsOf = (joint) =>
    bands.flatMap((band) =>
      [0, 1]
        .filter((end) => band.ends[end] === joint)
        .map((end) => {
          const points = end ? band.points.slice().reverse() : band.points
          const middle = [joint.left, joint.top]
          const goal = points.find((point) => distance(point, middle) > joint.radius * 1.5) || points.at(-1)
          const course = heading(
            points[Math.min(4, points.length - 2)],
            points[Math.min(10, points.length - 1)],
          )
          return { band, end, angle: heading(middle, goal), course }
        }),
    )
  // A stub between two joints belongs to the larger one.
  for (let index = bands.length - 1; index >= 0; index--) {
    const { points, ends } = bands[index]
    if (points.length * pace > widthOf(points) * 1.5) continue
    bands.splice(index, 1)
    const rank = (joint) => joint.radius + (joint.block ? 1000 : 0)
    const [small, large] = ends.slice().sort((one, other) => rank(one) - rank(other))
    if (small === large || small.block) continue
    for (const band of bands) band.ends = band.ends.map((joint) => (joint === small ? large : joint))
  }
  // Two bands that go on in nearly the same direction are one.
  for (const joint of joints) {
    if (joint.block) continue
    const arms = armsOf(joint)
    if (arms.length !== 2 || arms[0].band === arms[1].band) continue
    const [one, other] = arms
    if (Math.cos(one.course - other.course) > -0.45) continue
    const before = one.end ? one.band.points : one.band.points.slice().reverse()
    const after = other.end ? other.band.points.slice().reverse() : other.band.points
    one.band.ends = [one.band.ends[1 - one.end], other.band.ends[1 - other.end]]
    one.band.points = [...before, ...after]
    bands.splice(bands.indexOf(other.band), 1)
    joint.scrap = false
  }
  for (const joint of joints) joint.arms = armsOf(joint)
  const crossing = ({ block, scrap, arms }) => block || arms.length > (scrap ? 0 : 1)
  // Rounds off the bends, but stays in the middle: every pass smooths the line and then takes it a little uphill.
  function smooth(line) {
    let points = even(line)
    for (let pass = 0; pass < 8; pass++)
      points = points.map((point, index) => {
        if (!index || index === points.length - 1) return point
        const [before, after] = [points[index - 1], points[index + 1]]
        const [left, top] = [0, 1].map((axis) => (before[axis] + 2 * point[axis] + after[axis]) / 4)
        const length = distance(before, after) || 1
        const [across, down] = [(before[1] - after[1]) / length, (after[0] - before[0]) / length]
        const slope = at(left + across * 2, top + down * 2) - at(left - across * 2, top - down * 2)
        return [left + across * slope * 0.2, top + down * slope * 0.2]
      })
    return points.map(([left, top]) => [left, top, at(left, top)])
  }
  // Where a straight band has a post or a niche on one side, its middle line goes straight on.
  function bridge(points) {
    const usual = widthOf(points)
    const line = points.slice()
    let start = 0
    points.forEach(([, , depth], index) => {
      if (depth > usual * 1.08) return
      const count = index - start
      const [before, from, to, after] = [start - 4, start, index, index + 4].map((place) => points[place])
      if (
        count > 1 &&
        count * pace < usual * 8 &&
        before &&
        after &&
        Math.cos(heading(before, from) - heading(to, after)) > 0.98
      )
        for (let step = 1; step < count; step++) {
          const [left, top] = [0, 1].map((axis) => from[axis] + ((to[axis] - from[axis]) * step) / count)
          line[start + step] = [left, top, at(left, top)]
        }
      start = index
    })
    return line
  }
  // Where a band gets too narrow for the knife it ends, and behind that place another one begins. An end without a
  // joint is free.
  const parts = bands.flatMap(({ points, ends }) => {
    const pieces = [[]]
    for (const point of bridge(smooth(points))) {
      if (point[2] >= narrow) pieces.at(-1).push(point)
      else if (pieces.at(-1).length) pieces.push([])
    }
    const [first, last] = ends.map((joint) => (crossing(joint) ? joint : null))
    const whole = pieces.filter((piece) => piece.length > 2)
    return whole.map((piece, index) => ({
      points: piece,
      radius: widthOf(piece),
      ends: [index ? null : first, index < whole.length - 1 ? null : last],
    }))
  })
  // A scrap at the end of a band is its corner. Only those that stay alone are scraps.
  return {
    at,
    bands: parts,
    joints: joints.filter(crossing),
    scraps: joints.filter(({ scrap, arms }) => scrap && !arms.length),
  }
}
