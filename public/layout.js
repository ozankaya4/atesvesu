// What follows from the stone of a level alone, worked out once instead of in every tick: the tracks of its
// ramps, its sloped ceilings, its loose tips, and which of all these lie near a given spot.
import { actorRadius, covers, fixedTracks } from './machines.js'

// A column holds everything within `sight` of any spot in it. Bodies reach at most 23 px to either side.
const columnWidth = 16
const sight = 64
const sceneWidth = 1200

// Slopes that hang in the air on their own. A crate can fall past their lower end.
function wedges({ ramps, floors }) {
  const spans = [
    ...floors.map((floor) => ({ ...floor, bottom: floor.top + floor.depth })),
    ...ramps.map((ramp) => ({
      ...ramp,
      top: Math.min(ramp.top, ramp.end),
      bottom: Math.max(ramp.top, ramp.end),
      ramp,
    })),
  ]
  return ramps.filter(
    (wedge) =>
      !wedge.ceiling &&
      wedge.top !== wedge.end &&
      !spans.some(
        ({ left, width, top, bottom, ramp }) =>
          ramp !== wedge &&
          left <= wedge.left + wedge.width + 1 &&
          left + width >= wedge.left - 1 &&
          top <= Math.max(wedge.top, wedge.end) + 1 &&
          bottom >= Math.min(wedge.top, wedge.end) - 1,
      ),
  )
}
// Where a slope ends in mid-air, as the edge of an opening does. Null if other stone goes on from its lower tip.
function looseTip(level, stone) {
  const tip = stone.end > stone.top ? stone.left + stone.width : stone.left
  const base = Math.max(stone.top, stone.end)
  const goesOn =
    level.floors.some(
      (floor) => covers(floor, tip) && base > floor.top - 0.01 && base < floor.top + floor.depth,
    ) ||
    level.ramps.some(
      (ramp) =>
        ramp !== stone &&
        !ramp.ceiling &&
        ((ramp.left === tip && Math.abs(ramp.top - base) < 0.01) ||
          (ramp.left + ramp.width === tip && Math.abs(ramp.end - base) < 0.01)),
    )
  return goesOn ? null : { tip, base, side: Math.sign(stone.end - stone.top) }
}
// Such a slope holds the edge of a foot at its lower tip, just as a ledge does.
function reachTip(track, edge) {
  const { grade } = track
  if (!grade || !edge) return track
  const width = track.width + actorRadius
  if (grade > 0) return { ...track, width }
  const top = track.top - grade * actorRadius
  return { ...track, left: track.left - actorRadius, width, top, previous: top }
}

// Written so that a part with a broken size counts as near everywhere.
function within(parts, from, to) {
  return parts.filter(
    ({ left, width }) => !(Math.max(left, left + width) < from || Math.min(left, left + width) > to),
  )
}

function survey(level) {
  const floors = level.floors
  const ramps = level.ramps || []
  const tracks = fixedTracks(level)
  const tips = new Map(
    ramps.filter((ramp) => !ramp.ceiling).map((ramp) => [ramp, looseTip({ floors, ramps }, ramp)]),
  )
  const walkable = tracks.map((track) => (track.stone ? reachTip(track, tips.get(track.stone)) : track))
  // The first one counts, should the same ramp stand in the list twice.
  const surfaces = new Map([...walkable].reverse().map((track) => [track.stone, track]))
  const shared = {
    tips,
    surfaces,
    hanging: wedges({ floors, ramps }),
    // The slanted stones among the tracks are solid blocks for a ball.
    decks: tracks.filter((track) => !track.stone || !track.grade),
  }
  const columns = []
  // The stone around this spot, in the shape of a level and in the same order. Outside the scene it is all of it.
  function near(spot) {
    if (!(spot >= 0 && spot < sceneWidth)) return whole
    const index = Math.floor(spot / columnWidth)
    return (columns[index] ??= part(index * columnWidth - sight, (index + 1) * columnWidth + sight))
  }
  const view = (stone) => ({
    ...level,
    ...stone,
    ...shared,
    roofs: stone.ramps.filter((ramp) => ramp.ceiling),
    // The balls keep their blocks here.
    blocks: null,
    near,
  })
  const part = (from, to) =>
    view({
      floors: within(floors, from, to),
      ramps: within(ramps, from, to),
      tracks: within(tracks, from, to),
      walkable: within(walkable, from, to),
    })
  const whole = view({ floors, ramps, tracks, walkable })
  return whole
}

const partsOf = (level) => [level.floors, level.ramps, level.slopes]
const copyOf = (part) => ({
  part,
  left: part.left,
  top: part.top,
  width: part.width,
  depth: part.depth,
  end: part.end,
  ceiling: part.ceiling,
})
function sameParts(parts, copies) {
  if (!parts) return !copies.length
  if (parts.length !== copies.length) return false
  for (let index = 0; index < copies.length; index++) {
    const part = parts[index]
    const copy = copies[index]
    if (
      part !== copy.part ||
      part.left !== copy.left ||
      part.top !== copy.top ||
      part.width !== copy.width ||
      part.depth !== copy.depth ||
      part.end !== copy.end ||
      part.ceiling !== copy.ceiling
    )
      return false
  }
  return true
}
function upToDate({ level, fields, values, copies }) {
  const names = Object.keys(level)
  if (names.length !== fields.length) return false
  for (let index = 0; index < names.length; index++)
    if (names[index] !== fields[index] || level[names[index]] !== values[index]) return false
  return (
    sameParts(level.floors, copies[0]) &&
    sameParts(level.ramps, copies[1]) &&
    sameParts(level.slopes, copies[2])
  )
}

const known = new WeakMap()
// The level with everything that `survey` adds to it. The editor and the tests change levels in place, so each
// call compares the level, and every number of its stone, with what the survey was made from. Next to a tick
// that costs little. The other lists are shared with the level itself, so changes inside them always show.
export function layoutOf(level) {
  const entry = known.get(level)
  if (entry && upToDate(entry)) return entry.layout
  const fields = Object.keys(level)
  const layout = survey(level)
  known.set(level, {
    level,
    fields,
    values: fields.map((name) => level[name]),
    copies: partsOf(level).map((parts) => (parts || []).map(copyOf)),
    layout,
  })
  return layout
}
