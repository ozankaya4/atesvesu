import { depths, insideOf } from '../scene/outline.js'

// What the knife takes out of the leather: a line of stitches under every edge that carries feet, and figures
// that fill the rest, each as large as its place allows.
const turn = Math.PI * 2
const stitchInset = 4.6
const spare = 3.4

// The edges one can walk on, from left to right.
export function treads(loops) {
  const lines = []
  for (const loop of loops) {
    const count = loop.length
    const climbs = loop.map((point, index) => {
      const goal = loop[(index + 1) % count]
      const across = goal[0] - point[0]
      return across < -0.5 && Math.abs(goal[1] - point[1]) < 2.6 * -across
    })
    const start = climbs.findIndex((climb, index) => climb && !climbs[(index + count - 1) % count])
    if (start < 0) continue
    let line = null
    for (let step = 0; step <= count; step++) {
      const index = (start + step) % count
      if (step < count && climbs[index]) {
        line ||= [loop[index]]
        line.push(loop[(index + 1) % count])
      } else if (line) {
        lines.push(line.reverse())
        line = null
      }
    }
  }
  return lines
}
// The same line a little lower inside the leather, with even corners.
function sink(line, amount) {
  const normals = line.slice(1).map(([left, top], index) => {
    const across = left - line[index][0]
    const down = top - line[index][1]
    const length = Math.hypot(across, down)
    return [-down / length, across / length]
  })
  return line.map(([left, top], index) => {
    const one = normals[Math.max(0, index - 1)]
    const other = normals[Math.min(normals.length - 1, index)]
    const across = one[0] + other[0]
    const down = one[1] + other[1]
    const scale = (2 * amount) / Math.max(0.6, across * across + down * down)
    return [left + across * scale, top + down * scale]
  })
}
// Follows a line in small steps and keeps the stretches that have leather all around them.
function within(line, inside, room) {
  const around = [
    [room, 0],
    [-room, 0],
    [0, room],
    [room * 0.7, room * 0.7],
    [-room * 0.7, room * 0.7],
  ]
  const parts = []
  let part = null
  for (let index = 1; index < line.length; index++) {
    const [left, top] = line[index - 1]
    const [right, foot] = line[index]
    const length = Math.hypot(right - left, foot - top)
    const steps = Math.max(1, Math.round(length))
    for (let step = 0; step <= steps; step++) {
      const place = [left + ((right - left) * step) / steps, top + ((foot - top) * step) / steps]
      const free =
        inside(...place) && around.every(([across, down]) => inside(place[0] + across, place[1] + down))
      if (free) (part ||= []).push(place)
      else if (part) {
        parts.push(part)
        part = null
      }
    }
  }
  if (part) parts.push(part)
  return parts.filter((stretch) => stretch.length > 8)
}
export function stitches(sheet) {
  const inside = insideOf(sheet)
  return treads(sheet.loops).flatMap((line) => within(sink(line, stitchInset), inside, 3.2))
}

// Where the figures go. Even stretches get an even row, corners and thick places one large figure, and what is
// left over is filled with small ones.
export function arrange({ cover, width, height }, seams, largest = 30) {
  const board = document.createElement('canvas')
  board.width = width
  board.height = height
  const pen = board.getContext('2d', { willReadFrequently: true })
  pen.lineWidth = 2
  pen.beginPath()
  for (const seam of seams)
    seam.forEach(([left, top], index) => (index ? pen.lineTo(left, top) : pen.moveTo(left, top)))
  pen.stroke()
  const { data } = pen.getImageData(0, 0, width, height)
  const free = cover.slice()
  for (let cell = 0; cell < free.length; cell++) if (data[cell * 4 + 3] > 90) free[cell] = 0
  const depth = depths(free, width, height)
  const at = (left, top) => {
    const column = Math.round(left)
    const row = Math.round(top)
    return column < 0 || row < 0 || column >= width || row >= height ? 99 : depth[row * width + column]
  }
  const figures = []
  function take(left, top, radius, angle, rank) {
    figures.push({ left, top, radius, angle, rank })
    const claim = radius + 2.2
    const reach = Math.ceil(claim + 40)
    const [low, high] = [Math.max(0, Math.floor(top - reach)), Math.min(height - 1, Math.ceil(top + reach))]
    const [near, far] = [Math.max(0, Math.floor(left - reach)), Math.min(width - 1, Math.ceil(left + reach))]
    for (let row = low; row <= high; row++)
      for (let column = near; column <= far; column++) {
        const cell = row * width + column
        if (!depth[cell]) continue
        const gap = Math.max(0, Math.hypot(column - left, row - top) - claim)
        if (gap < depth[cell]) depth[cell] = gap
      }
  }
  // The direction in which the leather reaches farthest.
  function grain(left, top, radius) {
    let best = -1
    let angle = 0
    for (let step = 0; step < 24; step++) {
      const heading = (step / 24) * Math.PI
      let reach = 0
      for (const sign of [-1, 1])
        for (const far of [1.4, 2.2])
          reach += Math.min(
            radius * 2,
            at(left + sign * far * radius * Math.cos(heading), top + sign * far * radius * Math.sin(heading)),
          )
      if (reach > best + 0.05) {
        best = reach
        angle = heading
      }
    }
    return angle
  }
  // Peaks: corners where two bands cross, and the middles of blocks.
  const peaks = []
  for (let row = 2; row < height - 2; row++)
    for (let column = 2; column < width - 2; column++) {
      const cell = row * width + column
      const value = depth[cell]
      if (value < 14) continue
      if (
        value >= depth[cell - 1] &&
        value >= depth[cell + 1] &&
        value >= depth[cell - width] &&
        value >= depth[cell + width]
      )
        peaks.push([value, column, row])
    }
  peaks.sort((one, other) => other[0] - one[0])
  for (const [, column, row] of peaks) {
    const room = depth[row * width + column]
    if (room < 14) continue
    // On an even ridge the figure belongs into a row and not here.
    const heading = grain(column, row, room)
    const ahead = (sign) =>
      at(column + sign * room * 1.3 * Math.cos(heading), row + sign * room * 1.3 * Math.sin(heading))
    if (Math.min(ahead(1), ahead(-1)) > room - 0.8 && room < 24) continue
    take(column + 0.5, row + 0.5, Math.min(largest, room - spare), heading, 'large')
  }
  // Rows along level and upright bands.
  const runs = []
  function scan(lines, length, place) {
    for (let line = 1; line < lines - 1; line++) {
      let start = -1
      let value = 0
      const close = (stop) => {
        if (start >= 0 && stop - start > 2) runs.push({ value, line, start, stop, place })
        start = -1
      }
      for (let step = 0; step < length; step++) {
        const here = depth[place(line, step)]
        const ridge =
          here > 4.6 &&
          here < 24 &&
          here > depth[place(line - 1, step)] &&
          here >= depth[place(line + 1, step)]
        if (start >= 0 && (!ridge || Math.abs(here - value) > 0.6)) close(step - 1)
        if (start < 0 && ridge) {
          start = step
          value = here
        }
      }
      close(length - 1)
    }
  }
  const level = (line, step) => line * width + step
  const upright = (line, step) => step * width + line
  scan(height, width, level)
  scan(width, height, upright)
  runs.sort((one, other) => (other.stop - other.start) * other.value - (one.stop - one.start) * one.value)
  for (const { value, line, start, stop, place } of runs) {
    const radius = Math.min(12, value - spare)
    if (radius < 1.4) continue
    const pitch = 2 * radius + Math.max(5, radius * 0.9)
    const count = Math.max(1, Math.floor((stop - start) / pitch) + 1)
    const gap = count > 1 ? (stop - start) / (count - 1) : 0
    for (let index = 0; index < count; index++) {
      const step = count > 1 ? start + index * gap : (start + stop) / 2
      if (depth[place(line, Math.round(step))] < value - 0.9) continue
      const [column, row] = place === level ? [step, line] : [line, step]
      take(column + 0.5, row + 0.5, radius, place === level ? 0 : Math.PI / 2, 'row')
    }
  }
  // The rest, largest first.
  const rest = []
  for (let cell = 0; cell < depth.length; cell++) if (depth[cell] > 4.6) rest.push(cell)
  const buckets = Array.from({ length: 100 }, () => [])
  for (const cell of rest) buckets[Math.min(99, Math.floor(depth[cell] * 2))].push(cell)
  for (let bucket = 99; bucket >= 9; bucket--)
    for (let index = 0; index < buckets[bucket].length; index++) {
      const cell = buckets[bucket][index]
      const room = depth[cell]
      if (room < 4.6) continue
      const now = Math.min(99, Math.floor(room * 2))
      if (now < bucket) {
        buckets[now].push(cell)
        continue
      }
      const column = cell % width
      const row = (cell - column) / width
      const radius = Math.min(12, room - spare)
      take(column + 0.5, row + 0.5, radius, grain(column, row, room), 'fill')
    }
  return figures
}

// The figures themselves, drawn as openings around the origin with the band running from left to right.
function petal(brush, near, far, width) {
  const middle = near + (far - near) * 0.62
  brush.moveTo(near, 0)
  brush.quadraticCurveTo(middle, -width, far, 0)
  brush.quadraticCurveTo(middle, width, near, 0)
}
function around(brush, count, paint, shift = 0) {
  for (let index = 0; index < count; index++) {
    const angle = shift + (index / count) * turn
    brush.save()
    brush.rotate(angle)
    paint(index)
    brush.restore()
  }
}
const dot = (brush, left, top, radius) => {
  brush.moveTo(left + radius, top)
  brush.arc(left, top, radius, 0, turn)
}
const lozenge = (brush, across, down) => {
  brush.moveTo(-across, 0)
  brush.quadraticCurveTo(-across * 0.3, -down * 0.3, 0, -down)
  brush.quadraticCurveTo(across * 0.3, -down * 0.3, across, 0)
  brush.quadraticCurveTo(across * 0.3, down * 0.3, 0, down)
  brush.quadraticCurveTo(-across * 0.3, down * 0.3, -across, 0)
}
export const motifs = {
  flower(brush, radius) {
    const count = radius > 9 ? 8 : 6
    dot(brush, 0, 0, radius * 0.2)
    around(
      brush,
      count,
      () => petal(brush, radius * 0.36, radius, radius * (count === 8 ? 0.33 : 0.42)),
      turn / 4,
    )
  },
  sun(brush, radius) {
    dot(brush, 0, 0, radius * 0.17)
    around(
      brush,
      12,
      (index) => petal(brush, radius * 0.32, radius * (index % 2 ? 0.7 : 1), radius * 0.17),
      turn / 4,
    )
    if (radius > 15)
      around(brush, 12, () => dot(brush, radius * 0.93, 0, radius * 0.055), turn / 4 + turn / 24)
  },
  wheel(brush, radius) {
    dot(brush, 0, 0, radius * 0.18)
    around(brush, radius > 9 ? 7 : 5, () => {
      brush.moveTo(radius * 0.3, 0)
      brush.quadraticCurveTo(radius * 0.75, -radius * 0.62, radius, radius * 0.12)
      brush.quadraticCurveTo(radius * 0.62, -radius * 0.1, radius * 0.3, 0)
    })
  },
  medallion(brush, radius) {
    dot(brush, 0, 0, radius * 0.11)
    around(brush, 8, () => petal(brush, radius * 0.2, radius * 0.5, radius * 0.15), turn / 4)
    around(
      brush,
      16,
      () => {
        brush.moveTo(radius * 0.6, -radius * 0.05)
        brush.quadraticCurveTo(radius * 0.8, -radius * 0.15, radius * 0.86, 0)
        brush.quadraticCurveTo(radius * 0.8, radius * 0.15, radius * 0.6, radius * 0.05)
        brush.closePath()
      },
      turn / 4,
    )
    around(brush, 16, () => dot(brush, radius * 0.97, 0, radius * 0.04), turn / 4 + turn / 32)
  },
  lozenge(brush, radius) {
    lozenge(brush, radius * 1.15, radius)
  },
  dot(brush, radius) {
    dot(brush, 0, 0, Math.min(2.2, radius * 0.62))
  },
}
export function carve(brush, figures, set) {
  brush.beginPath()
  for (const { left, top, radius, angle, rank } of figures) {
    brush.save()
    brush.translate(left, top)
    brush.rotate(angle)
    const name =
      radius < 2.6
        ? 'dot'
        : radius < 5
          ? set.small
          : radius < 13
            ? set.row
            : radius < 21
              ? set.block
              : set.great
    motifs[name](brush, radius, rank)
    brush.restore()
  }
  brush.fill()
}
