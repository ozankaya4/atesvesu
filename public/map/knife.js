import { circle } from '../scene/leather.js'

// The knife for the tree on the map: lines that carry a width, and the cuts that can be made along them.
// The points of a line lie this far apart.
const pace = 2.5
export const turned = (degrees) => (degrees * Math.PI) / 180

// A smooth line through points [left, top, width].
export function trace(points) {
  const last = points.length - 1
  const gaps = points.slice(1).map(([left, top], index) => {
    const [before, above] = points[index]
    return Math.sqrt(Math.hypot(left - before, top - above))
  })
  const slope = (part, axis) => (points[part + 1][axis] - points[part][axis]) / gaps[part]
  const slopes = points.map((point, index) => {
    const [behind, ahead] = [Math.max(0, index - 1), Math.min(last - 1, index)]
    const weight = gaps[ahead] / (gaps[behind] + gaps[ahead])
    return point.map((_, axis) => slope(behind, axis) * weight + slope(ahead, axis) * (1 - weight))
  })
  const dense = []
  for (let part = 0; part < last; part++) {
    const steps = Math.ceil(gaps[part] ** 2)
    for (let step = part ? 1 : 0; step <= steps; step++) {
      const share = step / steps
      const rest = 1 - share
      dense.push(
        points[part].map(
          (value, axis) =>
            value * (1 + 2 * share) * rest * rest +
            points[part + 1][axis] * share * share * (3 - 2 * share) +
            gaps[part] * share * rest * (slopes[part][axis] * rest - slopes[part + 1][axis] * share),
        ),
      )
    }
  }
  return walk(dense)
}
// A line that sets out in one direction and bends more and more.
export function sweep([left, top], angle, length, bend, power = 1.4) {
  const places = [[left, top, 0]]
  const steps = Math.ceil(length / pace)
  for (let step = 1; step <= steps; step++) {
    const heading = angle + bend * (step / steps) ** power
    left += (Math.cos(heading) * length) / steps
    top += (Math.sin(heading) * length) / steps
    places.push([left, top, 0])
  }
  return walk(places)
}
// The same line in even steps, so that every place on it is quickly found by its distance from the start.
function walk(dense) {
  const places = [dense[0]]
  let walked = 0
  for (let index = 1; index < dense.length; index++) {
    const [one, other] = [dense[index - 1], dense[index]]
    const length = Math.hypot(other[0] - one[0], other[1] - one[1])
    while (length && walked + length >= places.length * pace) {
      const share = (places.length * pace - walked) / length
      places.push(one.map((value, axis) => value + (other[axis] - value) * share))
    }
    walked += length
  }
  places.push(dense.at(-1))
  const pick = (along) => {
    const spot = Math.max(0, Math.min(places.length - 1.001, along / pace))
    const [one, other] = [places[Math.floor(spot)], places[Math.floor(spot) + 1]]
    return one.map((value, axis) => value + (other[axis] - value) * (spot % 1))
  }
  const heading = (along) => {
    const [one, other] = [pick(along - pace), pick(along + pace)]
    return Math.atan2(other[1] - one[1], other[0] - one[0])
  }
  return {
    length: walked,
    heading,
    width: (along) => pick(along)[2],
    // A place on the line, or beside it.
    at(along, aside = 0) {
      const [left, top] = pick(along)
      const angle = heading(along)
      return [left - Math.sin(angle) * aside, top + Math.cos(angle) * aside]
    },
    nearest(left, top) {
      const gaps = places.map(([across, down]) => Math.hypot(across - left, down - top))
      return gaps.indexOf(Math.min(...gaps)) * pace
    },
  }
}

export function outline(path, points) {
  points.forEach((point, index) => (index ? path.lineTo(...point) : path.moveTo(...point)))
  path.closePath()
}
// A strip along a line. Its width and its distance from the line follow from the share of the way, 0 to 1.
export function strip(path, line, width, from = 0, to = line.length, aside = () => 0) {
  const steps = Math.max(8, Math.ceil(Math.abs(to - from) / pace))
  const side = (sign) =>
    Array.from({ length: steps + 1 }, (_, step) => {
      const share = step / steps
      return line.at(from + (to - from) * share, aside(share) + (sign * width(share)) / 2)
    })
  outline(path, [...side(1), ...side(-1).reverse()])
}
export const lens = (width) => (share) => width * Math.sin(Math.PI * share) ** 0.8
export const flame = (width) => (share) => width * Math.sin(Math.PI * share ** 0.55) ** 0.9
// The whole line with the width it carries.
export const wood = (path, line) => strip(path, line, (share) => line.width(share * line.length))

// How the light runs along the wood. Every bough has its own cut: the way to the next one, counted in widths
// of the wood, and the shape.
export const veins = {
  wave: [
    1.05,
    (path, line, along, width) => {
      const curl = sweep(line.at(along, -width * 0.26), line.heading(along) + 0.1, width * 1.35, 4.6, 2)
      strip(path, curl, flame(width * 0.26))
    },
  ],
  // Small flames that stand on the wood and lean outward.
  blaze: [
    0.5,
    (path, line, along, width, count) => {
      const up = Math.cos(line.heading(along)) > 0 ? -1 : 1
      const length = width * (count % 2 ? 0.62 : 0.74)
      const foot = line.at(along, -0.32 * up * width)
      const tongue = sweep(foot, line.heading(along) + up * 1.9, length, -up * 1.3)
      strip(path, tongue, (share) => width * 0.34 * Math.sin(Math.PI * share ** 0.5) ** 0.9)
    },
  ],
  laurel: [
    0.95,
    (path, line, along, width) => {
      for (const side of [-1, 1]) {
        const aside = (share) => side * width * (0.06 + 0.27 * share)
        strip(path, line, lens(width * 0.22), along, along + width * 1.25, aside)
      }
    },
  ],
  beads: [
    1.05,
    (path, line, along, width, count) => {
      if (count % 2) return strip(path, line, lens(width * 0.42), along - width * 0.2, along + width * 1.1)
      for (const step of [0.1, 0.5]) circle(path, ...line.at(along + width * step), width * 0.13)
    },
  ],
  scale: [
    0.6,
    (path, line, along, width) => {
      const arc = (reach) =>
        Array.from({ length: 13 }, (_, step) => {
          const aside = step / 6 - 1
          return line.at(along + reach * width * Math.sqrt(1 - aside * aside), aside * width * 0.34)
        })
      outline(path, [...arc(0.52), ...arc(0.16).reverse()])
    },
  ],
  kilim: [
    1.2,
    (path, line, along, width) => {
      const at = (step, aside) => line.at(along + step * width, aside * width)
      outline(path, [at(0, 0), at(0.46, -0.27), at(0.92, 0), at(0.46, 0.27)])
      for (const side of [-1, 1])
        outline(path, [at(0.72, 0.34 * side), at(1.4, 0.34 * side), at(1.06, 0.1 * side)])
    },
  ],
  slats: [
    0.5,
    (path, line, along, width) => {
      const at = (step, aside) => line.at(along + step * width, aside * width)
      outline(path, [at(0, -0.33), at(0.24, -0.33), at(0.62, 0.33), at(0.38, 0.33)])
    },
  ],
  rope: [
    0.62,
    (path, line, along, width) => {
      const across = (share) => width * 0.52 * (share - 0.5)
      strip(path, line, lens(width * 0.36), along, along + width * 1.2, across)
    },
  ],
  drops: [
    1.35,
    (path, line, along, width) => {
      const drop = (share) => width * 0.6 * Math.sin(Math.PI * share ** 1.7) ** 0.8
      strip(path, line, drop, along, along + width * 1.25)
    },
  ],
}
