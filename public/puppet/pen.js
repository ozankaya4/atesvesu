// The reed pen. A line goes through a few points and turns as evenly as a hand turns it. It is bold on the
// outside of a bend, fine on the inside and at both ends. Leaves, flames, waves, horns and claws all grow
// from such lines. Lines are lists of [left, top]. In the drawings they are text: '2,-34 3,-41 8,-46'.
const { atan2, cos, sin, hypot, PI, sqrt, min, max } = Math
const short = (angle) => atan2(sin(angle), cos(angle))
const clamp = (value) => min(1, max(0, value))
const words = (text) => text.trim().split(/\s+/)
const place = (word) => word.split(',').map(Number)
const knots = (text) => (typeof text === 'string' ? words(text).map(place) : text)

// John Hobby's rule for the curves of letters: a line leaves and enters its points as part of a circle would.
function reach(leaves, enters) {
  const [out, into] = [sin(leaves) - sin(enters) / 16, sin(enters) - sin(leaves) / 16]
  const slack = 1.5 * (sqrt(5) - 1) * cos(leaves) + 1.5 * (3 - sqrt(5)) * cos(enters)
  return (2 + sqrt(2) * out * into * (cos(leaves) - cos(enters))) / (3 + slack)
}
export function flow(text, step = 0.16) {
  const places = knots(text)
  const spans = places.length - 1
  const [length, heading] = [[], []]
  for (let span = 0; span < spans; span++) {
    const [across, down] = [0, 1].map((axis) => places[span + 1][axis] - places[span][axis])
    length.push(hypot(across, down))
    heading.push(atan2(down, across))
  }
  const inside = (index) => index > 0 && index < spans
  const bend = places.map((point, index) => (inside(index) ? short(heading[index] - heading[index - 1]) : 0))
  const leaves = places.map(() => 0)
  if (spans > 1) {
    // One equation for every point: what the angle before it, its own and the next one add up to.
    const rows = places.map((point, index) => {
      if (!index) return [0, 1, 1, -bend[1]]
      if (index === spans) return [1, 1, 0, 0]
      const [before, after] = [1 / length[index - 1], 1 / length[index]]
      return [before, 2 * (before + after), after, -2 * before * bend[index] - after * bend[index + 1]]
    })
    for (let index = 1; index <= spans; index++) {
      const share = rows[index][0] / rows[index - 1][1]
      rows[index][1] -= share * rows[index - 1][2]
      rows[index][3] -= share * rows[index - 1][3]
    }
    for (let index = spans; index >= 0; index--)
      leaves[index] = (rows[index][3] - rows[index][2] * (leaves[index + 1] || 0)) / rows[index][1]
  }
  const line = [places[0].slice(0, 2)]
  line.stops = [0]
  for (let span = 0; span < spans; span++) {
    const [start, stop] = [places[span], places[span + 1]]
    const [out, into] = [leaves[span], -bend[span + 1] - leaves[span + 1]]
    const [near, far] = [reach(out, into) * length[span], reach(into, out) * length[span]]
    const one = [start[0] + near * cos(heading[span] + out), start[1] + near * sin(heading[span] + out)]
    const two = [stop[0] - far * cos(heading[span] - into), stop[1] - far * sin(heading[span] - into)]
    const steps = max(5, Math.ceil(length[span] / step))
    for (let count = 1; count <= steps; count++) {
      const [share, rest] = [count / steps, 1 - count / steps]
      const [first, second] = [3 * rest * rest * share, 3 * rest * share * share]
      const mix = (axis) =>
        rest ** 3 * start[axis] + first * one[axis] + second * two[axis] + share ** 3 * stop[axis]
      line.push([mix(0), mix(1)])
    }
    line.stops.push(line.length - 1)
  }
  return line
}

// Where every point of a line lies along it (0 to 1), its heading, and how sharply it bends there.
export function measure(line) {
  const along = [0]
  line.forEach(([left, top], index) => {
    if (index) along.push(along[index - 1] + hypot(left - line[index - 1][0], top - line[index - 1][1]))
  })
  const total = along.at(-1) || 1
  const last = line.length - 1
  const heading = line.map((point, index) => {
    const [before, after] = [line[max(0, index - 1)], line[min(last, index + 1)]]
    return atan2(after[1] - before[1], after[0] - before[0])
  })
  const window = 9
  const bend = line.map((point, index) => {
    const [before, after] = [max(0, index - window), min(last, index + window)]
    return short(heading[after] - heading[before]) / (along[after] - along[before] || 1)
  })
  return { shares: along.map((length) => length / total), heading, bend, total }
}
const beside = ([left, top], heading, amount) => [left - sin(heading) * amount, top + cos(heading) * amount]

// The mark that the pen leaves on a line. `side` says where the hide lies: 1 on the right, -1 on the left, 0
// for a free line. `peak` is the place where the pen presses hardest, and over the length `tip` the mark runs
// out into nothing.
export function mark(line, weight, side = 0, { peak = 0.5, tip = 0 } = {}) {
  const { shares, heading, bend, total } = measure(line)
  const lean = Math.log(0.5) / Math.log(peak)
  // A short contour is a light one.
  const heavy = weight * (side ? min(1, 0.3 + total / 16) : 1)
  const half = shares.map((share, index) => {
    const swell = sin(PI * share ** lean) ** 1.2
    const bold = side ? clamp(0.3 + side * bend[index] * 4) : 1
    const rest = tip ? min(1, ((1 - share) * total) / tip) : 1
    return (heavy * (0.18 + 0.82 * swell * bold) * rest) / 2
  })
  const edge = (way) => line.map((point, index) => beside(point, heading[index], way * half[index]))
  return [...edge(1), ...edge(-1).reverse()]
}
// A few points of a line between two places on it, to draw something along that stretch.
export function stretch(line, from, to, count = 4) {
  const { shares } = measure(line)
  return Array.from({ length: count }, (blank, index) => {
    const share = from + ((to - from) * index) / (count - 1)
    return line[
      max(
        0,
        shares.findIndex((passed) => passed >= share - 1e-6),
      )
    ]
  })
}

const area = (edge) =>
  edge.reduce((sum, [left, top], index) => {
    const [right, foot] = edge[(index + 1) % edge.length]
    return sum + left * foot - right * top
  }, 0)
// A shape with corners. The pen lifts at every '|', and the number behind it is the weight of the stroke that
// ends there. Without a number the stroke has no ink: there the shape grows out of another one.
export function outline(text) {
  const strokes = []
  let line = []
  const lift = (weight) => {
    if (line.length > 1) strokes.push({ line: flow(line), weight })
    line = [line.at(-1)]
  }
  for (const word of words(text))
    if (word[0] === '|') lift(Number(word.slice(1)))
    else line.push(place(word))
  lift(0)
  const edge = strokes.flatMap((stroke) => stroke.line)
  const side = Math.sign(area(edge))
  return { edge, strokes: strokes.map((stroke) => ({ ...stroke, side })) }
}

// What grows along a spine, half as wide on each side as `half` says. `round` tells how many of its ends are
// round, the first one before the last one. `along` gives a line that runs inside of it, from one edge (-1)
// over the spine (0) to the other (1), to cut or draw something that follows the form.
function grown(spine, half, weight, thin, round) {
  const { heading } = measure(spine)
  const line = (aside) => spine.map((point, index) => beside(point, heading[index], half[index] * aside))
  const [left, right] = [line(-1), line(1)]
  const cap = (index, turn) =>
    Array.from({ length: 21 }, (blank, step) => {
      const angle = heading[index] + turn + (step / 20) * PI
      return [spine[index][0] + cos(angle) * half[index], spine[index][1] + sin(angle) * half[index]]
    })
  const caps = [round > 0 ? cap(0, PI / 2) : [], round > 1 ? cap(spine.length - 1, -PI / 2) : []]
  const tip = round > 1 ? 0 : 1.4
  return {
    edge: [...caps[0], ...left, ...caps[1], ...right.slice().reverse()],
    strokes: [
      { line: left, weight, side: 1, tip },
      { line: right, weight: thin, side: -1, tip },
      ...caps.slice(0, round).map((end) => ({ line: end, weight: weight * 0.7, side: 1 })),
    ],
    spine,
    along: (aside, from, to, count) => stretch(line(aside), from, to, count),
  }
}
// A long leaf: `root` is its width at the start, `peak` the place where it is widest, `sharp` how far the tip
// is drawn out.
export function leaf(text, width, look = {}) {
  const { root = 0.4, peak = 0.35, sharp = 1.25, weight = 0.8, thin = weight, round = 0 } = look
  const spine = flow(text)
  const half = measure(spine).shares.map((share) => {
    if (share < peak) return (width / 2) * (root + (1 - root) * sin((share / peak) * PI * 0.5))
    return (width / 2) * cos(((share - peak) / (1 - peak)) * PI * 0.5) ** sharp
  })
  return grown(spine, half, weight, thin, round)
}
// A band whose points carry their own width: '4,-20,12 2,-30,8'. Both ends are round, to turn around a pin.
export function band(text, weight, thin = weight) {
  const places = knots(text)
  const spine = flow(places)
  const half = spine.map((point, index) => {
    const span = max(
      1,
      spine.stops.findIndex((stop) => stop >= index),
    )
    const share = (index - spine.stops[span - 1]) / (spine.stops[span] - spine.stops[span - 1])
    const ease = share * share * (3 - 2 * share)
    return (places[span - 1][2] * (1 - ease) + places[span][2] * ease) / 2
  })
  return grown(spine, half, weight, thin, 2)
}

export function disc(left, top, radius, weight = 0) {
  const edge = Array.from({ length: 49 }, (blank, index) => {
    const turn = (index / 48) * 2 * PI
    return [left + cos(turn) * radius, top + sin(turn) * radius]
  })
  return { edge, strokes: [{ line: edge, weight, side: 1 }] }
}

export function trace(path, points) {
  points.forEach(([left, top], index) => (index ? path.lineTo(left, top) : path.moveTo(left, top)))
  path.closePath()
  return path
}
