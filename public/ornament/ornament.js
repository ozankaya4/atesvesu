import { depths, insideOf } from '../scene/outline.js'
import { between, blank, smooth } from '../scene/basics.js'
import { skeleton } from './skeleton.js'
import { knife } from './knife.js'
import { families, joint as jointPiece } from './families.js'
import { centres } from './centres.js'
import { both } from './motifs.js'

// What the knife takes out of the leather: a line of stitches under every edge that carries feet, a running
// ornament along the bands, a piece for every joint and one large figure for every block. The rest is black.
const stitchInset = 4.6
const spare = 3.2
// Hide that is thinner than this carries no running ornament.
const thinnest = 19
// Cuts that reach less far than this to both sides are small: they are bolder and have more rest around them.
const narrow = 6.5

const distance = (one, other) => Math.hypot(one[0] - other[0], one[1] - other[1])
// The steepest edge that still carries feet.
const steepest = 1.5

// The edges one can walk on, from left to right. The upper border of the picture is none of them.
function treads(loops) {
  const lines = []
  for (const loop of loops) {
    const count = loop.length
    const climbs = loop.map((point, index) => {
      const goal = loop[(index + 1) % count]
      const across = goal[0] - point[0]
      return point[1] > 0 && across < -0.5 && Math.abs(goal[1] - point[1]) < steepest * -across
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
      const holds = ([across, down]) => inside(place[0] + across, place[1] + down)
      if (inside(...place) && around.every(holds)) (part ||= []).push(place)
      else if (part) {
        parts.push(part)
        part = null
      }
    }
  }
  if (part) parts.push(part)
  return parts
}
export function stitches(sheet, housings) {
  const stone = insideOf(sheet)
  // The mouth of a gate that only touches the row from below does not hide it: one can stand there.
  const touch = 4.2
  const covers = (left, top) => (spot) =>
    left > spot[0] && top > spot[1] + touch && left < spot[0] + spot[2] && top < spot[1] + spot[3]
  // At the foot of the picture and beside a housing no stitch is cut in half.
  const inside = (left, top) => top < sheet.height && stone(left, top) && !housings.some(covers(left, top))
  return treads(sheet.loops).flatMap((line) => {
    // A small stone and the rest of an edge beside a housing get their one stitch, but a long edge gets no
    // crumbs of a seam.
    const least = Math.max(8, Math.min(18, distance(line[0], line.at(-1)) * 0.3))
    const beside = ([left, top]) => [-6, 6].some((aside) => housings.some(covers(left + aside, top + 3)))
    const holds = (stretch) => stretch.length > least || (stretch.length > 8 && stretch.some(beside))
    return within(sink(line, stitchInset), inside, 3.2).filter(holds)
  })
}

// Slanting stitches along the seams, evenly spread from end to end.
function sew(cut, seams, stitch) {
  for (const seam of seams) {
    const count = Math.max(1, Math.round(seam.length / 9.4))
    for (let index = 0; index < count; index++) {
      const middle = ((index + 0.5) * seam.length) / count
      const [left, top] = seam[Math.max(0, Math.round(middle - 3.2))]
      const [right, foot] = seam[Math.min(seam.length - 1, Math.round(middle + 3.2))]
      const slant = Math.atan2(foot - top, right - left) - 0.24
      stitch(cut.at((left + right) / 2, (top + foot) / 2, slant))
    }
  }
}

const pace = 3
// The same place always gives the same number between 0 and 1.
const chance = (left, top, salt = 0) => {
  const value = Math.sin(left * 12.9898 + top * 78.233 + salt * 37.719) * 43758.5453
  return value - Math.floor(value)
}

// Two more points straight ahead, not quite up to the edge: an ornament needs a little more hide at its end.
function prolong(points, at) {
  const goal = points.at(-1)
  const before = points.at(-4) || points[0]
  const share = (goal[2] - spare * 1.5) / distance(before, goal)
  return [0.5, 1].map((part) => {
    const [left, top] = [0, 1].map((axis) => goal[axis] + (goal[axis] - before[axis]) * share * part)
    return [left, top, at(left, top)]
  })
}
// A band as a straight strip: `along` is the way on its middle line, `aside` the way off it. Where there is
// less than `half` to each side the strip is squeezed.
function ribbon(line, half) {
  const marks = [0]
  for (let index = 1; index < line.length; index++)
    marks.push(marks[index - 1] + distance(line[index - 1], line[index]))
  const normals = line.map(([, , depth], index) => {
    const [before, after] = [line[Math.max(0, index - 2)], line[Math.min(line.length - 1, index + 2)]]
    const share = between((depth - spare) / half, 0.35, 1) / distance(before, after)
    return [(before[1] - after[1]) * share, (after[0] - before[0]) * share]
  })
  let index = 0
  function find(along) {
    while (index > 0 && marks[index] > along) index--
    while (index < line.length - 2 && marks[index + 1] < along) index++
    return (along - marks[index]) / (marks[index + 1] - marks[index])
  }
  return {
    length: marks.at(-1),
    depthAt(along) {
      const share = between(find(along), 0, 1)
      return line[index][2] + (line[index + 1][2] - line[index][2]) * share
    },
    place(along, aside) {
      const share = find(along)
      const part = between(share, 0, 1)
      const [one, other, normal, next] = [line[index], line[index + 1], normals[index], normals[index + 1]]
      return [
        one[0] + (other[0] - one[0]) * share + (normal[0] + (next[0] - normal[0]) * part) * aside,
        one[1] + (other[1] - one[1]) * share + (normal[1] + (next[1] - normal[1]) * part) * aside,
      ]
    },
  }
}

// The shortest way through the hide at this place, from edge to edge. At the border of the picture it ends.
function thickness(left, top, { cover, width, height }) {
  const inside = (across, down) => {
    const [column, row] = [Math.floor(across), Math.floor(down)]
    return column >= 0 && row >= 0 && column < width && row < height && cover[row * width + column] > 127
  }
  let least = Infinity
  for (let turn = 0; turn < 12; turn++) {
    const [across, down] = [Math.cos((turn / 12) * Math.PI) / 2, Math.sin((turn / 12) * Math.PI) / 2]
    const holds = (step) => inside(left + across * step, top + down * step)
    let way = 0
    for (const side of [-1, 1]) for (let step = side; way < least && holds(step); step += side) way += 0.5
    least = Math.min(least, way)
  }
  return least
}
// Whether the right half of a shape is the mirror image of the left one. What is `nearly` at the axis lies on it.
const nearly = 4
function mirrored(cover, width, height) {
  for (let row = 0; row < height; row += 3)
    for (let column = 0; column < width / 2; column++)
      if (Math.abs(cover[row * width + column] - cover[(row + 1) * width - 1 - column]) > 90) return false
  return true
}
// Decides what grows where: on the hide that neither a seam nor something in front of it covers. The page can go on
// after every step.
export function* arrange({ cover, width, height }, seams, covered) {
  const board = blank(width, height)
  const pen = board.getContext('2d', { willReadFrequently: true })
  pen.lineWidth = 2
  pen.beginPath()
  for (const seam of seams)
    seam.forEach((point, index) => (index ? pen.lineTo(...point) : pen.moveTo(...point)))
  pen.stroke()
  for (const spot of covered) pen.fillRect(...spot)
  const { data } = pen.getImageData(0, 0, width, height)
  board.width = board.height = 0
  const free = cover.slice()
  for (let cell = 0; cell < free.length; cell++) if (data[cell * 4 + 3] > 90) free[cell] = 0
  for (let column = 0; column < width; column++) free[column] = free[(height - 1) * width + column] = 0
  for (let row = 0; row < height; row++) free[row * width] = free[row * width + width - 1] = 0
  const axis = mirrored(cover, width, height) ? width / 2 : null
  // What covers one half keeps the ornament away from the other, too.
  if (axis)
    for (let base = 0; base < free.length; base += width)
      for (let column = 0; column < axis; column++) {
        const [one, other] = [base + column, base + width - 1 - column]
        free[one] = free[other] = Math.min(free[one], free[other])
      }
  yield
  const deep = depths(free, width, height)
  yield
  const { at, bands, joints, scraps } = skeleton(deep, width, height)
  yield
  if (axis) for (const joint of joints) if (Math.abs(joint.left - axis) < nearly) joint.left = axis
  // A strip that is only left between a covered place and an edge is no place for an ornament.
  const whole = (left, top, depth) => {
    const thick = thickness(left, top, { cover, width, height })
    return depth > 13 || thick < 2 * depth + 14 ? thick : 0
  }
  // Beside a covered place the end of a beam is too little for a figure of its own.
  const crumb = ([left, top, depth]) =>
    covered.some(([edge, upper, across, down]) => {
      const aside = Math.max(edge - left, left - edge - across, 0)
      return Math.hypot(aside, Math.max(upper - top, top - upper - down, 0)) < depth * 1.5
    })
  for (const band of bands) {
    const places = [0.5, 0.2, 0.8].map((share) => band.points[Math.floor(band.points.length * share)])
    band.thick = places.map((place) => whole(...place)).find(Boolean)
  }
  const lone = ({ points, ends }) => points.length < 8 && !ends.some(Boolean)
  const kept = bands.filter((band) => band.thick && !(lone(band) && crumb(band.points[0])))
  return {
    at,
    bands: kept,
    joints: joints.filter((joint) => joint.block || kept.some(({ ends }) => ends.includes(joint))),
    scraps: scraps.filter(({ left, top, radius }) => whole(left, top, radius) && !crumb([left, top, radius])),
    axis,
    middle: width / 2,
  }
}

// A running ornament: branches that grow from their root to their bloom, with black hide between them. Small cuts
// need more of it. No two branches are of one length.
function run(cut, family, length, half, seed) {
  const bloom = half * family.tip
  const small = half < narrow
  const bold = small ? 1.3 : 1
  const wide = half * family.pitch * (small ? 1.12 : 1)
  const count = Math.max(1, Math.round(length / (half * 38)))
  const parts = Array.from({ length: count }, (_, branch) => 0.7 + 0.6 * chance(seed * 90, branch))
  const whole = parts.reduce((sum, part) => sum + part)
  let place = 0
  parts.forEach((part, branch) => {
    const start = place
    place += (length * part) / whole
    const rest = branch < count - 1 ? half * (small ? 6 + 9 * part : 3.5 + 4 * part) : 0
    const stop = place - rest
    const beats = Math.max(1, Math.floor((stop - start - bloom) / wide + 0.4))
    const pitch = (stop - start - bloom) / beats
    for (let index = 0; index < beats; index++) {
      const way = (index + 0.35) / Math.max(1, beats * 0.75)
      const ripe = beats * family.pitch < 10 ? 0.7 + (0.3 * (index + 1)) / beats : smooth(Math.min(1, way))
      const flip = family.steady || (index + branch) % 2 ? 1 : -1
      const beat = cut.at(start + index * pitch, 0, 0, 1, flip)
      family.beat(beat, { pitch, half, ripe, index, bold, last: index === beats - 1 })
    }
    family.bloom(cut.still(stop - bloom * 0.45, bloom * 0.63).at(-bloom * 0.55, 0), bloom, branch)
  })
}
// A thin band has one figure and nothing else, and so has a very short one. A short one has half a scroll. On all
// others two runs part from a knot that lies nearer to one end, and they stop where it suits them: every place
// has its own measures. Only what lies across the axis of a level is the same on both sides.
function band(cut, family, { length, half, free, thin, even, seed }) {
  if (half < 3.6 || length < half * 2) return
  const measure = (salt, low, high) => low + (high - low) * chance(seed * 70, salt)
  // A run stops where it suits it, but not before it has room for a step and its bloom.
  const reach = (way, salt) => Math.max(way * measure(salt, 0.55, 0.95), Math.min(way, half * 5.5))
  const single = (way, share) => run(way, family, length * share, half, seed)
  if (thin || length < half * 8) {
    const middle = length / 2
    family.knot(cut.still(middle, half * 0.9), half * 0.9)
    if (length < half * 4.4) return
    for (const angle of [0, Math.PI]) family.arm(cut.at(middle, 0, angle).at(half * 0.75, 0), half * 1.2)
    return
  }
  const back = cut.at(length, 0, Math.PI, 1, -1)
  if (!even) {
    // From the joint to the free end, or as it comes.
    const lone = free[0] !== free[1]
    const rest = length * measure(1, 0.05, 0.25)
    if (
      length < half * 16 ||
      (lone && length < half * 60) ||
      (measure(2, 0, 1) < 0.25 && length < half * 90)
    ) {
      const ahead = lone ? free[1] : measure(3, 0, 1) < 0.5
      return single((ahead ? cut : back).at(lone ? 0 : rest / 2, 0), 1 - rest / length)
    }
  }
  const start = half * 1.35
  const knot = length * (even ? 0.5 : measure(4, 0, 1) < 0.5 ? measure(5, 0.3, 0.44) : measure(5, 0.56, 0.7))
  family.knot(cut.still(knot, half), half)
  run(cut.at(knot + start, 0), family, reach(length - knot - start, 6), half, seed)
  const other = cut.at(knot - start, 0, Math.PI, 1, -1)
  run(other, family, reach(knot - start, even ? 6 : 7), half, even ? seed : seed / 2)
}

// Where a block is much larger than its piece, the running ornament of the family goes around it: up on both
// sides, from a knot at the foot. Returns how far it reaches.
function wreath(cut, family, { left, top, radius, reach }) {
  const [inner, outer] = [reach * 1.12 + 7, radius - 7]
  const half = Math.min((outer - inner) / 2, 9)
  if (half < 5) return 0
  const bow = inner + half + (outer - inner - 2 * half) * 0.4
  const ring = cut.at(0, 0, Math.PI).bow(bow)
  const seed = chance(left, top)
  family.knot(ring.still(0, half), half)
  both((side) => {
    const start = ring.at(side * half * 1.5, 0, side > 0 ? 0 : Math.PI, 1, side)
    run(start, family, Math.PI * bow * 0.82, half, seed)
  })
  return bow + half
}

// The figures at the joints. The blocks come first and the largest leads. A joint close to a centrepiece
// stays black, and so does one that nearly touches a more important joint.
function cutJoints({ at, joints, middle }, knifeFor, family, pieces) {
  const rank = ({ block, arms, radius }) => (block ? 1000 : arms.length * 20) + radius
  const taken = []
  joints
    .sort((one, other) => rank(other) - rank(one))
    .forEach((joint, index) => {
      const { left, top, radius, block, arms } = joint
      const crowds = (other) =>
        Math.hypot(other.left - left, other.top - top) < other.reach + (other.block ? 48 : 18)
      const room = block
        ? Math.min(family.largest || 54, radius * 0.82, radius - 5.5)
        : Math.min(13, radius - spare)
      joint.reach = joint.edge = room < 4 || (!block && taken.some(crowds)) ? 0 : room
      if (!joint.reach) return
      taken.push(joint)
      const cut = knifeFor([[left, top]]).at(left, top)
      // Neighbours in size get different pieces, and all of them turn to the middle of the stage.
      const facing = left > middle + nearly ? cut.at(0, 0, Math.PI, 1, -1) : cut
      if (block) {
        pieces[index % pieces.length](facing, room, joint)
        const bent = knifeFor([[left, top]], (across, down) => [left + across, top + down], at)
        joint.edge = wreath(bent, family, joint) || room * 1.2
        return
      }
      // How far a petal can reach in a direction, `most` at the longest.
      const clear = (angle, most) => {
        const [across, down] = [Math.cos(angle), Math.sin(angle)]
        let way = 3
        while (way < most && at(left + across * way, top + down * way) > 2.6) way += 0.5
        return Math.min(way, most)
      }
      jointPiece(cut, family, { room, clear, angles: arms.map((arm) => arm.angle) })
    })
}
// The ornaments that run from joint to joint, and the wings of the centrepieces.
function cutBands({ at, bands, joints, axis }, knifeFor, family) {
  const wings = new Map(joints.map((joint) => [joint, []]))
  for (const { points, ends, radius, thick } of bands) {
    const half = Math.min(radius - spare, Math.max(7.4, radius * 0.5), 12)
    if (half < 1.2) continue
    // A free end stops where the hide gets narrow. Otherwise it goes on straight until the edge is near.
    const wide = ([, , depth]) => depth > radius * 0.5
    const first = ends[0] ? 0 : points.findIndex(wide)
    const line = points.slice(first, ends[1] ? points.length : points.findLastIndex(wide) + 1)
    if (!ends[0]) line.unshift(...prolong(line.slice().reverse(), at).reverse())
    if (!ends[1]) line.push(...prolong(line, at))
    const strip = ribbon(line, half)
    // The ornament keeps away from a joint and from the ground around it that is wider or narrower.
    const [before, after] = ends.map((joint, side) => {
      if (!joint) return 0
      const gap = distance(side ? points.at(-1) : points[0], [joint.left, joint.top])
      let way = Math.max(1, joint.edge + half * 1.4 - gap)
      const depth = () => strip.depthAt(side ? strip.length - way : way)
      while (way < strip.length / 2 && Math.abs(depth() - radius) > radius * 0.25) way += pace
      return way
    })
    const cut = knifeFor(points, strip.place, at)
    const length = strip.length - before - after
    const seed = chance(...points[0])
    // Everything has the same side up, wherever its band begins.
    const [across, down] = [0, 1].map((axis) => points.at(-1)[axis] - points[0][axis])
    const flip = Math.sign(across - down) || 1
    // The ridge of a thick place is no band: it can only carry the wings of the centrepiece.
    const side = ends.findIndex((joint) => joint?.block && radius > joint.radius * 0.8)
    if (side < 0) {
      // Beside a centrepiece there is no place for a single small figure, nor between two others.
      if (length < half * 8 && ends.some((joint) => joint?.block)) continue
      if (length < half * 4.4 && ends.every((joint) => joint?.reach)) continue
      const thin = thick < thinnest
      const room = thin ? Math.min(half, strip.depthAt(before + length / 2) - spare) : half
      const free = ends.map((joint) => !joint)
      const even = axis && points.some(([left]) => Math.abs(left - axis) < nearly)
      // Some of the shelves carry the second runner of the family.
      const second = family.other && Math.abs(across) > Math.abs(down) && chance(seed * 50, 9) < 0.45
      const dress = second ? { ...family, beat: family.other, steady: true } : family
      band(cut.at(before, 0, 0, 1, flip), dress, { length, half: room, free, thin, even, seed })
    } else if ((side ? after : before) < ends[side].reach + 8) {
      const start = side ? cut.at(before + length, 0, Math.PI, 1, -flip) : cut.at(before, 0, 0, 1, flip)
      wings.get(ends[side]).push({ start, length, half, seed, root: side ? points.at(-1) : points[0] })
    }
  }
  // Two wings of one size, finer than the centrepiece and in one line with it, or none. The rest of a thick
  // place stays black.
  for (const [{ left, top, reach }, pair] of wings) {
    const length = Math.min(reach * 2.2, ...pair.map((wing) => wing.length))
    const half = Math.min(reach * 0.28, ...pair.map((wing) => wing.half))
    const bend = [left, top].map((middle, axis) =>
      pair.reduce((sum, { root }) => sum + (root[axis] - middle) / distance(root, [left, top]), 0),
    )
    if (pair.length === 2 && length > half * 4.5 && Math.hypot(...bend) < 0.3)
      for (const { start, seed } of pair) run(start, family, length, half, seed)
  }
}

// Cuts everything: `open` collects the openings, `stay` the hide that is left standing inside of them. This takes a
// few steps, too.
export function* carve(open, stay, figures, seams, name) {
  const { axis, scraps } = figures
  const family = families[name]
  // A hand is never quite even.
  const hand = (left, top) => [
    left + 0.22 * Math.sin(left * 0.61 + top * 0.37) + 0.16 * Math.sin(top * 0.83 - left * 0.29),
    top + 0.22 * Math.sin(top * 0.57 - left * 0.41) + 0.16 * Math.sin(left * 0.79 + top * 0.33),
  ]
  // The knife for what lies at these points. Hide that is folded at an axis is cut once for both halves:
  // what is to the right of the fold is left out here and comes as the mirror image of the left half.
  const [half, nowhere] = [0, 1].map(() => [new Path2D(), new Path2D()])
  const knifeFor = (points, place = (left, top) => [left, top], depth) => {
    const central = !axis || points.some(([left]) => Math.abs(left - axis) < nearly)
    const paths = central ? [open, stay] : points[0][0] < axis ? half : nowhere
    return knife(...paths, (along, aside) => hand(...place(along, aside)), depth)
  }
  sew(knife(open, stay, hand), seams, family.stitch)
  cutJoints(figures, knifeFor, family, centres[name])
  yield
  cutBands(figures, knifeFor, family)
  for (const { left, top, radius, heading } of scraps) {
    const room = Math.min(radius - spare, 14)
    const cut = knifeFor([[left, top]]).at(left, top)
    if (room > 5) family.knot(cut, room * 0.85)
    else family.petal(cut.at(0, 0, Math.atan2(heading[1], heading[0])).at(-room * 1.3, 0), room * 2)
  }
  if (!axis) return
  for (const [path, side] of [
    [open, half[0]],
    [stay, half[1]],
  ]) {
    path.addPath(side)
    path.addPath(side, new DOMMatrix([-1, 0, 0, 1, 2 * axis, 0]))
  }
}
