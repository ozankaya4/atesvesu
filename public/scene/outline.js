// Turns the stone of a level into one sheet of leather: its true outline, however many blocks and ramps it is
// made of, and how deep every point lies inside it. The ornament follows from these two.
export const sceneWidth = 1200
export const sceneHeight = 680

// The coverage of every pixel by whatever is painted, from 0 to 255.
function coverage(width, height, paint) {
  const board = document.createElement('canvas')
  board.width = width
  board.height = height
  const pen = board.getContext('2d', { willReadFrequently: true })
  pen.fillStyle = pen.strokeStyle = '#000'
  paint(pen)
  const { data } = pen.getImageData(0, 0, width, height)
  const cover = new Uint8Array(width * height)
  for (let cell = 0; cell < cover.length; cell++) cover[cell] = data[cell * 4 + 3]
  board.width = board.height = 0
  return cover
}

// How far the hollow of a pool reaches into the stone.
export const basinDepth = 17
function tracePool(brush, { left, top, width, depth = basinDepth }) {
  const right = left + width
  const foot = top + depth
  const round = Math.min(9, width / 2)
  brush.moveTo(left, top - 40)
  brush.lineTo(right, top - 40)
  brush.lineTo(right, foot - round)
  brush.quadraticCurveTo(right, foot, right - round, foot)
  brush.lineTo(left + round, foot)
  brush.quadraticCurveTo(left, foot, left, foot - round)
  brush.closePath()
}

// The ramps as triangles for the picture. Where an end misses a corner of the stone by a little, or the square
// corner of a ramp looks out behind the ramp on the other side of its beam, a barb would stay in the outline.
const barb = 5
function wedges({ floors, ramps = [] }) {
  const square = ({ one, other, ceiling }) =>
    ceiling
      ? [one[1] > other[1] ? one[0] : other[0], Math.min(one[1], other[1])]
      : [one[1] < other[1] ? one[0] : other[0], Math.max(one[1], other[1])]
  const drawn = ramps.map(({ left, top, width, end, ceiling }) => ({
    one: [left, top],
    other: [left + width, end],
    ceiling: Boolean(ceiling),
  }))
  // The corners that a ramp can meet: those of the floors, and those of the ramps on the other side.
  const corners = [
    ...floors.flatMap(({ left, top, width, depth }) =>
      [left, left + width].flatMap((side) => [
        { place: [side, top], ceiling: false },
        { place: [side, top + depth], ceiling: true },
      ]),
    ),
    ...drawn.map((ramp) => ({ place: square(ramp), ceiling: !ramp.ceiling })),
  ]
  const rests = (ceiling, [across, down]) =>
    floors.some(
      ({ left, top, width, depth }) =>
        down === (ceiling ? top + depth : top) && across >= left && across <= left + width,
    )
  const meet = (ceiling, end) => {
    if (rests(ceiling, end)) return end
    const gap = ({ place }) => Math.hypot(place[0] - end[0], place[1] - end[1])
    const near = corners.filter((corner) => corner.ceiling === ceiling && gap(corner) < barb)
    return near.length ? near.reduce((best, corner) => (gap(corner) < gap(best) ? corner : best)).place : end
  }
  for (const ramp of drawn) for (const end of ['one', 'other']) ramp[end] = meet(ramp.ceiling, ramp[end])
  return drawn.map((ramp) => {
    const [across, down] = square(ramp)
    const heights = drawn
      .filter(({ one, other, ceiling }) => ceiling !== ramp.ceiling && one[0] <= across && other[0] >= across)
      .map(({ one, other }) => one[1] + ((across - one[0]) / (other[0] - one[0])) * (other[1] - one[1]))
    const out = (height) => (ramp.ceiling ? height - down : down - height)
    const cover = heights.find((height) => out(height) > 0 && out(height) < barb)
    return [ramp.one, ramp.other, [across, cover ?? down]]
  })
}
export function paintStone(pen, level, hollows) {
  pen.beginPath()
  for (const { left, top, width, depth } of level.floors) pen.rect(left, top, width, depth)
  pen.fill()
  for (const wedge of wedges(level)) {
    pen.beginPath()
    for (const corner of wedge) pen.lineTo(...corner)
    pen.closePath()
    pen.fill()
    // Neighbours that meet in a slanting line leave a hair of light between them.
    pen.lineWidth = 0.6
    pen.stroke()
  }
  pen.globalCompositeOperation = 'destination-out'
  for (const hollow of hollows) {
    pen.beginPath()
    pen.rect(hollow.left, hollow.top - 6, hollow.width, 6)
    tracePool(pen, hollow)
    pen.save()
    pen.beginPath()
    pen.rect(hollow.left, hollow.top - 1, hollow.width, (hollow.depth || basinDepth) + 1)
    pen.clip()
    pen.beginPath()
    tracePool(pen, hollow)
    pen.fill()
    pen.restore()
  }
  pen.globalCompositeOperation = 'source-over'
}

// Marching squares over the coverage of the pixels, so straight edges come out where they really are. Every loop
// runs with the stone on its left-hand side. Beyond the scene the stone goes on as it is at the border.
function traceLoops(cover, width, height) {
  const at = (column, row) =>
    cover[Math.max(0, Math.min(height - 1, row)) * width + Math.max(0, Math.min(width - 1, column))]
  const level = 127.5
  // The outer frame lies a little outside the scene and closes the shapes there.
  const from = -3
  const sample = (column, row) =>
    column <= from || row <= from || column >= width + 2 || row >= height + 2 ? 0 : at(column, row)
  // Every crossing lies on one edge between two pixels and is named after that edge.
  const next = new Map()
  const link = (start, goal) => next.set(start[2], { start, goal: goal[2] })
  const across = (column, row) => (row + 9) * 4096 + (column + 9) * 2
  const down = (column, row) => across(column, row) + 1
  const share = (one, other) => (level - one) / (other - one)
  for (let row = from; row < height + 2; row++) {
    const inner = row >= 0 && row < height - 1
    const base = row * width
    for (let column = from; column < width + 2; column++) {
      let upperLeft, upperRight, lowerLeft, lowerRight
      if (inner && column >= 0 && column < width - 1) {
        const cell = base + column
        upperLeft = cover[cell]
        upperRight = cover[cell + 1]
        lowerLeft = cover[cell + width]
        lowerRight = cover[cell + width + 1]
      } else {
        upperLeft = sample(column, row)
        upperRight = sample(column + 1, row)
        lowerLeft = sample(column, row + 1)
        lowerRight = sample(column + 1, row + 1)
      }
      const kind =
        (upperLeft > level ? 8 : 0) |
        (upperRight > level ? 4 : 0) |
        (lowerRight > level ? 2 : 0) |
        (lowerLeft > level ? 1 : 0)
      if (!kind || kind === 15) continue
      // The middles of the pixels are the corners of the squares.
      const left = column + 0.5
      const top = row + 0.5
      const above = [left + share(upperLeft, upperRight), top, across(column, row)]
      const right = [left + 1, top + share(upperRight, lowerRight), down(column + 1, row)]
      const below = [left + share(lowerLeft, lowerRight), top + 1, across(column, row + 1)]
      const before = [left, top + share(upperLeft, lowerLeft), down(column, row)]
      if (kind === 1) link(below, before)
      else if (kind === 2) link(right, below)
      else if (kind === 3) link(right, before)
      else if (kind === 4) link(above, right)
      else if (kind === 5) (link(above, before), link(below, right))
      else if (kind === 6) link(above, below)
      else if (kind === 7) link(above, before)
      else if (kind === 8) link(before, above)
      else if (kind === 9) link(below, above)
      else if (kind === 10) (link(before, below), link(right, above))
      else if (kind === 11) link(right, above)
      else if (kind === 12) link(before, right)
      else if (kind === 13) link(below, right)
      else if (kind === 14) link(before, below)
    }
  }
  const loops = []
  for (const first of next.keys()) {
    const loop = []
    let place = first
    while (next.has(place)) {
      const { start, goal } = next.get(place)
      next.delete(place)
      loop.push([start[0], start[1]])
      place = goal
    }
    if (loop.length > 8) loops.push(loop)
  }
  return loops
}

// Keeps only the points where the outline really turns.
const slack = 0.42
function simplify(loop) {
  const distance = (point, one, other) => {
    const across = other[0] - one[0]
    const down = other[1] - one[1]
    const length = Math.hypot(across, down)
    if (!length) return Math.hypot(point[0] - one[0], point[1] - one[1])
    return Math.abs((point[0] - one[0]) * down - (point[1] - one[1]) * across) / length
  }
  const keep = new Uint8Array(loop.length)
  // Start at a corner: the point farthest from the first one, and the one farthest from that.
  const farthest = (from) =>
    loop.reduce(
      (best, point, index) => {
        const reach = Math.hypot(point[0] - loop[from][0], point[1] - loop[from][1])
        return reach > best[0] ? [reach, index] : best
      },
      [-1, 0],
    )[1]
  const one = farthest(0)
  const other = farthest(one)
  const [low, high] = one < other ? [one, other] : [other, one]
  keep[low] = keep[high] = 1
  const spans = [
    [low, high],
    [high, low + loop.length],
  ]
  while (spans.length) {
    const [start, stop] = spans.pop()
    let worst = slack
    let place = -1
    for (let index = start + 1; index < stop; index++) {
      const gap = distance(loop[index % loop.length], loop[start % loop.length], loop[stop % loop.length])
      if (gap > worst) {
        worst = gap
        place = index
      }
    }
    if (place < 0) continue
    keep[place % loop.length] = 1
    spans.push([start, place], [place, stop])
  }
  return loop.filter((point, index) => keep[index])
}

// Along one row, from `from` to `to`: the squared distance to the nearest open point, when `steps` tells how far it is
// in every column. Each column is a parabola, and only the lowest one at a place counts.
function spread(steps, base, from, to, parabolas, borders, depth) {
  let last = -1
  for (let place = from; place < to; place++) {
    const rise = steps[base + place] ** 2 + place * place
    let border = -Infinity
    while (last >= 0) {
      const rival = parabolas[last]
      border = (rise - steps[base + rival] ** 2 - rival * rival) / (2 * (place - rival))
      if (border > borders[last]) break
      last--
      border = -Infinity
    }
    last++
    parabolas[last] = place
    borders[last] = border
  }
  let current = 0
  for (let place = from; place < to; place++) {
    while (current < last && borders[current + 1] < place) current++
    const nearest = parabolas[current]
    depth[base + place] = Math.min(99, Math.hypot(place - nearest, steps[base + nearest]))
  }
}
// How deep every point lies inside a shape, up to 99.
export function depths(cover, width, height) {
  const cells = width * height
  const steps = new Float32Array(cells)
  for (let cell = 0; cell < cells; cell++)
    if (cover[cell] > 127) steps[cell] = cell < width ? 1e4 : steps[cell - width] + 1
  for (let cell = cells - width - 1; cell >= 0; cell--)
    if (steps[cell] > steps[cell + width] + 1) steps[cell] = steps[cell + width] + 1
  const depth = new Float32Array(cells)
  const parabolas = new Int32Array(width)
  const borders = new Float64Array(width)
  for (let base = 0; base < cells; base += width)
    for (let column = 0; column < width; column++) {
      if (!steps[base + column]) continue
      const from = column
      while (column < width && steps[base + column]) column++
      // The open points at both ends of a stretch are nearer than anything beyond them.
      spread(steps, base, Math.max(0, from - 1), Math.min(width, column + 1), parabolas, borders, depth)
    }
  return depth
}

// Pieces that miss each other by a hair leave a slit no knife would cut. It is closed, and so is every hole too
// small for anything to fit in.
const slit = 3
const smallest = 170
function closeSlits(cover, width, height) {
  for (const [lines, length, between, along] of [
    [height, width, width, 1],
    [width, height, 1, width],
  ])
    for (let line = 0; line < lines; line++) {
      let last = -slit - 2
      for (let place = 0; place < length; place++) {
        if (cover[line * between + place * along] < 128) continue
        if (place - last > 1 && place - last <= slit + 1)
          for (let gap = last + 1; gap < place; gap++) cover[line * between + gap * along] = 255
        last = place
      }
    }
}
// Twice the area inside a loop, negative for a hole.
const sweep = (loop) =>
  loop.reduce((sum, [left, top], index) => {
    const [nextLeft, nextTop] = loop[(index + 1) % loop.length]
    return sum + nextLeft * top - left * nextTop
  }, 0)
function closeHoles(cover, width, height, loops) {
  return loops.filter((loop) => {
    const area = sweep(loop) / 2
    if (area > 0 || area < -smallest) return true
    const lefts = loop.map(([left]) => left)
    const tops = loop.map(([, top]) => top)
    const board = [Math.min(...lefts), Math.max(...lefts), Math.min(...tops), Math.max(...tops)].map(
      Math.round,
    )
    for (let row = Math.max(0, board[2] - 1); row <= Math.min(height - 1, board[3]); row++)
      for (let column = Math.max(0, board[0] - 1); column <= Math.min(width - 1, board[1]); column++) {
        const inside = loop.reduce((odd, [left, top], index) => {
          const [nextLeft, nextTop] = loop[(index + 1) % loop.length]
          const crosses =
            top > row + 0.5 !== nextTop > row + 0.5 &&
            column + 0.5 < left + ((row + 0.5 - top) / (nextTop - top)) * (nextLeft - left)
          return crosses ? !odd : odd
        }, false)
        if (inside) cover[row * width + column] = 255
      }
    return false
  })
}
// It takes a few steps, so that a page can go on between them.
export function* survey(width, height, paint) {
  const cover = coverage(width, height, paint)
  closeSlits(cover, width, height)
  yield
  const traced = traceLoops(cover, width, height)
  yield
  const loops = closeHoles(cover, width, height, traced)
  return { cover, loops: loops.map(simplify), width, height }
}

export const insideOf =
  ({ cover, width, height }) =>
  (left, top) => {
    const column = Math.max(0, Math.min(width - 1, Math.floor(left)))
    const row = Math.max(0, Math.min(height - 1, Math.floor(top)))
    return cover[row * width + column] > 127
  }
