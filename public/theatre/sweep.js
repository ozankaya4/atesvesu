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

// What the knife takes out of a band, one opening after the other. The end of each runs beside the start of
// the next, so the light goes through the hide like a twisted cord: with tongues and sparks for fire, with
// breakers and drops for water. Every opening stands alone, because a piece without a bridge falls out.
const tongue = [
  [-1.5, 0.5, 0],
  [-0.8, 0.4, 0.22],
  [0.1, 0.02, 0.3],
  [0.9, -0.3, 0.18],
  [1.8, -0.34, 0],
]
const spark = [
  [0.1, -0.6, 0],
  [0.42, -0.7, 0.1],
  [0.86, -0.64, 0],
]
// Large tongues keep a vein of hide, which is a second sweep inside the first: fill the path with 'evenodd'.
const vein = tongue
  .slice(1, -1)
  .map(([along, aside, wide], place) => [along, aside, place === 1 && wide * 0.2])
// A breaker is cut in one line: every third place lies on it, the two before that bend the way there. A heavy
// hook curls over a smaller one, and the finger of hide between them narrows towards their root.
const drawn = (text) => text.split(' ').map((place) => place.split(',').map(Number))
const foot = -1.9
const breaker = drawn(
  '-1.9,.92 -1.35,.98 -.52,.93 .06,.66 .64,.4 1.03,-.02 1,-.46 .97,-.86 .6,-1.05 .25,-.95 0,-.88 ' +
    '-.14,-.7 -.16,-.46 -.05,-.62 .1,-.71 .26,-.7 .48,-.68 .62,-.48 .54,-.24 .44,.06 .12,.26 -.18,.38 ' +
    '-.42,.48 -.66,.53 -.94,.55 -.58,.42 -.2,.28 .04,.08 .24,-.08 .31,-.33 .2,-.42 .07,-.52 -.14,-.4 ' +
    '-.2,-.18 -.1,-.27 .02,-.26 .02,-.15 0,.1 -.6,.4 -1.14,.61 -1.42,.72 -1.66,.81 -1.9,.92',
)
// Where there is little room one hook is enough.
const ripple = drawn(
  '-1.9,.92 -1.35,.98 -.52,.93 .06,.66 .64,.4 1.03,-.02 1,-.46 .97,-.86 .6,-1.05 .25,-.95 0,-.88 ' +
    '-.14,-.7 -.16,-.46 -.05,-.62 .08,-.68 .2,-.66 .38,-.62 .42,-.42 .3,-.2 .12,.12 -.36,.36 -.84,.52 ' +
    '-1.26,.66 -1.6,.77 -1.9,.92',
)
const drop = drawn('-.62,-.62 -.44,-.62 -.32,-.5 -.32,-.36 -.48,-.3 -.62,-.4 -.62,-.62')
// The places of a breaker's root and of its lee that come close to the one before it, and all its ends.
const root = drawn('-1.9,.92 -1.7,.83 -1.5,.75 -1.3,.67 -1.14,.61 -.9,.51 -.62,.4 -.2,-.18 -.62,-.62')
const ends = drawn('-1.9,.92 -1.2,.96 -.52,.92 .06,.66 1,-.46 .82,-.87 .25,-.95 -.62,-.62')
// Its round back, and three places within it. The third number is how far the breaker reaches around them.
const body = drawn(
  '-.2,.77,0 .06,.66,0 .28,.55,0 .5,.41,0 .69,.24,0 .84,.04,0 .95,-.2,0 1,-.46,0 .96,-.7,0 .82,-.87,0 ' +
    '.6,-.97,0 .25,-.95,0 .3,-.33,.6 0,0,.62 -.45,.72,.2',
)

const gap = ([left, top], [right, low]) => Math.hypot(left - right, top - low)
// Where a place of an opening lies on the page: so many halves of the room along the cord and aside of it. No
// two openings of a hand are the same, each leans a little and is a little longer or shorter.
function laid({ left, top, half, across, down }, count, turn, fixed) {
  const [lean, long] = [Math.sin(count * 2.4) * 0.07, 1 + Math.sin(count * 4.1) * 0.08]
  return ([along, aside]) => {
    const [ahead, beside] = [along * long, turn * (aside + (along - fixed) * lean)]
    return [left + (ahead * across - beside * down) * half, top + (ahead * down + beside * across) * half]
  }
}
// How far along the cord every place of it lies.
function measured(line) {
  let gone = 0
  return line.map((place, index) => {
    const before = line[Math.max(0, index - 1)]
    gone += gap([place.left, place.top], [before.left, before.top])
    return { ...place, gone }
  })
}
const knives = {
  tongue(path, points, turn, free) {
    let next = 0
    let count = 0
    for (const place of measured(spine(points, 24))) {
      const { left, top, half, gone } = place
      if (gone < next + half) continue
      next = gone + half * 1.35
      if (!free(left, top, half)) continue
      const at = laid(place, count++, turn, 0)
      for (const cut of half > 18 ? [tongue, vein, spark] : [tongue, spark])
        sweep(
          path,
          cut.map(([along, aside, wide]) => [...at([along, aside]), wide * half]),
          half > 18 ? 9 : 5,
        )
    }
  },
  curl(path, points, turn, free) {
    const line = measured(spine(points, 96))
    let last = null
    let count = 0
    for (const { left, top, half: room, gone } of line) {
      if (room < 1 || gone < (last ? last.gone + last.half * 1.05 + room : -room * foot)) continue
      // A long root does not bend with the cord: it lies along the way from its foot.
      const start = line.find((place) => place.gone >= gone + room * foot)
      const length = gap([left, top], [start.left, start.top])
      const way = { left, top, across: (left - start.left) / length, down: (top - start.top) / length }
      const sized = (half) => ({
        half,
        bridge: 1 + half * 0.12,
        at: laid({ ...way, half }, count, turn, foot),
      })
      const meets = ({ at, bridge }) =>
        root.map(at).some((place) => last.body.some(({ spot, wide }) => gap(place, spot) < wide + bridge))
      if (last && meets(sized(room))) continue
      // Beside the rim and the buttons the breaker is smaller.
      const wave = [1, 0.8, 0.64]
        .map((share) => sized(room * share))
        .find(({ at, bridge }) => ends.every((end) => free(...at(end), bridge)))
      if (!wave) continue
      const { at, half } = wave
      for (const outline of [half > 18 ? breaker : ripple, ...(half > 6 ? [drop] : [])]) {
        const places = outline.map(at)
        path.moveTo(...places[0])
        for (let index = 1; index < places.length; index += 3)
          path.bezierCurveTo(...places[index], ...places[index + 1], ...places[index + 2])
        path.closePath()
      }
      last = { gone, half, body: body.map((place) => ({ spot: at(place), wide: place[2] * half })) }
      count++
    }
  },
}
// The third number of the points is the room an opening may take on either side. `turn` of -1 mirrors the
// cord, `free` says where the hide may be cut.
export const plait = (path, points, knife, { turn = 1, free = () => true } = {}) =>
  knives[knife](path, points, turn, free)
