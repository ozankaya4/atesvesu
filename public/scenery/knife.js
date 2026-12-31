import { full } from '../scene/leather.js'

// The knife for large silhouettes. A line is written as the places it runs through: '40,20 80,0! 120,20'. It
// bends smoothly everywhere, only a place with a mark is a corner.
const read = (line) =>
  typeof line === 'string'
    ? line
        .trim()
        .split(/\s+/)
        .map((place) => [...place.split(',').map(parseFloat), place.endsWith('!')])
    : line

function bends(line, closed) {
  const places = read(line)
  const count = places.length
  // Where the curve leaves a place (or arrives there, with sign -1): along the way from one neighbour to the
  // other.
  const grip = (index, sign) => {
    const [left, top, corner] = places[index]
    if (corner || (!closed && index % (count - 1) === 0)) return [left, top]
    const before = places[(index + count - 1) % count]
    const after = places[(index + 1) % count]
    const goal = sign > 0 ? after : before
    const [across, down] = [after[0] - before[0], after[1] - before[1]]
    const reach = (sign * 0.36 * Math.hypot(goal[0] - left, goal[1] - top)) / (Math.hypot(across, down) || 1)
    return [left + across * reach, top + down * reach]
  }
  return places.slice(closed ? 0 : 1).map((place, step) => {
    const index = closed ? step : step + 1
    const start = (index + count - 1) % count
    return [places[start], grip(start, 1), grip(index, -1), place]
  })
}

// Even steps along a line, each with the direction the line has there. Without a number a step is about
// sixteen long.
export function walk(line, number) {
  const trail = [read(line)[0]]
  for (const [from, one, two, goal] of bends(line))
    for (let step = 1; step <= 16; step++) {
      const after = step / 16
      const before = 1 - after
      const shares = [before ** 3, 3 * before ** 2 * after, 3 * before * after ** 2, after ** 3]
      const at = (axis) =>
        shares[0] * from[axis] + shares[1] * one[axis] + shares[2] * two[axis] + shares[3] * goal[axis]
      trail.push([at(0), at(1)])
    }
  const reach = [0]
  for (let index = 1; index < trail.length; index++) {
    const [from, to] = [trail[index - 1], trail[index]]
    reach.push(reach[index - 1] + Math.hypot(to[0] - from[0], to[1] - from[1]))
  }
  const count = number || Math.ceil(4 + reach.at(-1) / 16)
  let index = 1
  return Array.from({ length: count + 1 }, (_, step) => {
    const goal = (step / count) * reach.at(-1)
    while (index < trail.length - 1 && reach[index] < goal) index++
    const [from, to] = [trail[index - 1], trail[index]]
    const length = reach[index] - reach[index - 1] || 1
    const [across, down] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
    const rest = goal - reach[index - 1]
    return { left: from[0] + across * rest, top: from[1] + down * rest, across, down, share: step / count }
  })
}

// A width that swells and shrinks from one value of the list to the next.
export function swell(widths, share) {
  const place = share * (widths.length - 1)
  const index = Math.min(widths.length - 2, Math.floor(place))
  const step = place - index
  const at = (spot) => widths[Math.max(0, Math.min(widths.length - 1, spot))]
  const [before, from, to, after] = [at(index - 1), at(index), at(index + 1), at(index + 2)]
  const curve = 2 * before - 5 * from + 4 * to - after + step * (3 * (from - to) + after - before)
  return Math.max(0, from + 0.5 * step * (to - before + step * curve))
}

// Everything painted here is taken out of the hide, so the light falls through.
export function open(pen, paint) {
  pen.save()
  pen.globalCompositeOperation = 'destination-out'
  paint()
  pen.restore()
}
export function outline(pen, line) {
  const parts = bends(line, true)
  pen.beginPath()
  pen.moveTo(parts[0][0][0], parts[0][0][1])
  for (const [, one, two, goal] of parts) pen.bezierCurveTo(...one, ...two, goal[0], goal[1])
  pen.fill()
}
// A piece laid over others: a line of light stays around it.
export function piece(pen, line, gap = 4) {
  open(pen, () => {
    pen.lineWidth = gap * 2
    pen.lineJoin = 'round'
    outline(pen, line)
    pen.stroke()
  })
  outline(pen, line)
}
// A stroke that swells and thins out like one of a reed pen: trunks, necks, wind, weeds, feathers.
export function reed(pen, line, widths, { from = 0, to = 1 } = {}) {
  const steps = walk(line).filter(({ share }) => share >= from && share <= to)
  const side =
    (sign) =>
    ({ left, top, across, down, share }) => {
      const half = (sign * swell(widths, (share - from) / (to - from))) / 2
      return [left + down * half, top - across * half]
    }
  pen.beginPath()
  for (const [left, top] of [...steps.map(side(1)), ...steps.reverse().map(side(-1))]) pen.lineTo(left, top)
  pen.fill()
}
// The same stroke along several lines.
export const reeds = (pen, widths, ...lines) => lines.forEach((line) => reed(pen, line, widths))
// A stroke laid over others: a line of light stays on both sides of it.
export function band(pen, line, widths, gap = 4) {
  open(pen, () =>
    reed(
      pen,
      line,
      widths.map((width) => width + gap * 2),
    ),
  )
  reed(pen, line, widths)
}
// A long leaf or plume with a serrated edge, as the saz masters drew it: every tooth leans toward the tip.
export function saz(pen, line, width, teeth, { bite = 0.36, shape = [0.12, 0.85, 1, 0.8, 0.45, 0] } = {}) {
  const steps = walk(line, teeth * 4)
  const at = (step, sign, share) => {
    const { left, top, across, down, share: along } = steps[Math.min(steps.length - 1, step)]
    const half = (sign * share * width * swell(shape, along)) / 2
    return [left + down * half, top - across * half]
  }
  pen.beginPath()
  pen.moveTo(...at(0, 1, 1 - bite))
  for (let tooth = 0; tooth < teeth; tooth++) {
    pen.quadraticCurveTo(...at(tooth * 4 + 2, 1, 1.15), ...at(tooth * 4 + 5, 1, 1))
    pen.lineTo(...at(tooth * 4 + 4, 1, 1 - bite))
  }
  for (let tooth = teeth - 1; tooth >= 0; tooth--) {
    pen.lineTo(...at(tooth * 4 + 5, -1, 1))
    pen.quadraticCurveTo(...at(tooth * 4 + 2, -1, 1.15), ...at(tooth * 4, -1, 1 - bite))
  }
  pen.fill()
}
// Feathers, fins or petals side by side: they start on one line and end on another. Light shows between them.
export function fan(pen, roots, tips, count, widths, { bend = 0, gap = 4, slit = 0 } = {}) {
  const goals = walk(tips, count - 1)
  walk(roots, count - 1).forEach(({ left, top }, index) => {
    const goal = goals[index]
    const [across, down] = [goal.left - left, goal.top - top]
    const middle = [left + across / 2 - down * bend, top + down / 2 + across * bend]
    const line = [[left, top], middle, [goal.left, goal.top]]
    band(pen, line, widths, gap)
    if (slit) open(pen, () => reed(pen, line, [0, slit, slit, 0], { from: 0.3, to: 0.86 }))
  })
}
// The end of a line that rolls in: branches, crests of waves, clouds.
export function curl(left, top, radius, start, turns, closes = 0.82) {
  const count = Math.ceil(Math.abs(turns) * 8)
  return Array.from({ length: count + 1 }, (_, step) => {
    const angle = start + (step / count) * turns * full
    const reach = radius * (1 - (closes * step) / count)
    return [left + Math.cos(angle) * reach, top + Math.sin(angle) * reach]
  })
}
export function disc(pen, left, top, across, down = across, turn = 0) {
  pen.beginPath()
  pen.ellipse(left, top, across, down, turn, 0, full)
  pen.fill()
}
// The outline of a window or a door, which stands on its foot.
export function arch(pen, left, foot, wide, high) {
  const [start, end, shoulder] = [left - wide / 2, left + wide / 2, foot - high * 0.62]
  outline(pen, [
    [start, foot, true],
    [start, shoulder],
    [left, foot - high],
    [end, shoulder],
    [end, foot, true],
  ])
}
export function rhomb(pen, left, top, across, down = across) {
  outline(pen, [
    [left - across, top, true],
    [left, top - down, true],
    [left + across, top, true],
    [left, top + down, true],
  ])
}
// The commonest cut of the leather workers: round at one end, pointed at the other.
export function tear(pen, left, top, angle, length, width) {
  const [across, down] = [Math.cos(angle), Math.sin(angle)]
  const at = (along, aside) => [left + along * across - aside * down, top + along * down + aside * across]
  pen.beginPath()
  pen.moveTo(...at(length, 0))
  pen.bezierCurveTo(
    ...at(length * 0.55, width * 0.2),
    ...at(length * 0.3, width * 0.75),
    ...at(-width * 0.1, width * 0.5),
  )
  pen.bezierCurveTo(
    ...at(-width * 0.55, width * 0.3),
    ...at(-width * 0.55, -width * 0.3),
    ...at(-width * 0.1, -width * 0.5),
  )
  pen.bezierCurveTo(...at(length * 0.3, -width * 0.75), ...at(length * 0.55, -width * 0.2), ...at(length, 0))
  pen.fill()
}
// Draws something elsewhere, turned, larger or as its mirror image.
export function placed(pen, left, top, size, turn, paint, flip = 1) {
  pen.save()
  pen.translate(left, top)
  pen.rotate(turn)
  pen.scale(size * flip, size)
  paint(pen)
  pen.restore()
}
