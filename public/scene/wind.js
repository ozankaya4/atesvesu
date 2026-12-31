import { barriers, deckAt, platformDepth } from '../machines.js'
import { piece, petal } from './leather.js'

// The wind of a fan: a pale jet that ends where something shelters the place behind it, and slits of light that
// are blown along with it. Everything here is seen as if the fan blew upwards from (0, 0).
const slices = 14
const streaksOf = (width) => Math.round(width / 7)
// Two fans side by side blow their slits in different places.
const streakColumn = ({ left, width }, streak) => 10 + ((streak * 37 + left * 0.3) % (width - 20))
let jets = []
export const calm = () => (jets = [])

// The stone around a fan never moves, so what it leaves free is worked out once for each column.
function newJet(level, fan) {
  const { width, top, left, reach, facing } = fan
  const columns = []
  for (let slice = 0; slice < slices; slice++) columns.push(((slice + 0.5) * width) / slices)
  for (let streak = 0; streak < streaksOf(width); streak++) columns.push(streakColumn(fan, streak))
  const crosses = (upper, lower) => lower >= top && upper <= top + width
  const nearby = {
    ...level,
    floors: level.floors.filter((floor) => crosses(floor.top, floor.top + floor.depth)),
    ramps: (level.ramps || []).filter((ramp) =>
      crosses(Math.min(ramp.top, ramp.end), Math.max(ramp.top, ramp.end)),
    ),
  }
  const free = columns.map((column) => {
    let height = reach * 1.12
    if (facing) return height
    for (const floor of level.floors) {
      const distance = top - floor.top - floor.depth
      const over = floor.left - left <= column && floor.left + floor.width - left >= column
      if (over && distance > 0) height = Math.min(height, distance)
    }
    return height
  })
  return { columns, nearby, free }
}
// Whatever stands in the way shelters only what is right behind it, as in the physics.
function jetHeights(level, state, fan, index) {
  const jet = (jets[index] ||= newJet(level, fan))
  const movers = (state.platforms || []).map(({ offset }) => offset)
  if (fan.facing) {
    movers.push(...state.gates)
    for (const crate of state.crates) movers.push(crate.left, crate.top)
  }
  if (jet.movers?.length === movers.length && movers.every((value, place) => value === jet.movers[place]))
    return jet.heights
  jet.movers = movers
  const hatches = (level.platforms || []).map((shaft, place) => {
    const deck = deckAt(shaft, state.platforms?.[place]?.offset || 0)
    return [deck.left - fan.left, deck.left + shaft.width - fan.left, fan.top - deck.top - platformDepth]
  })
  jet.heights = jet.columns.map((column, place) => {
    let height = jet.free[place]
    if (!fan.facing) {
      for (const [from, to, distance] of hatches)
        if (from <= column && to >= column && distance > 0) height = Math.min(height, distance)
      return height
    }
    const across = fan.top + (fan.facing > 0 ? column : fan.width - column)
    for (const ends of barriers(jet.nearby, state, across)) {
      const [near, far] = ends.map((end) => (end - fan.left) * fan.facing).sort((one, other) => one - other)
      if (far > 0.01) height = Math.min(height, Math.max(0, near))
    }
    return height
  })
  return jet.heights
}
// It fades towards both edges and upwards, so the jet has no visible border.
const haze = (width) =>
  piece('haze ' + width, 0, -100, width, 100, (pen) => {
    for (let column = 0; column < width; column++) {
      const strength = Math.sin((Math.PI * (column + 0.5)) / width)
      const mist = pen.createLinearGradient(0, 0, 0, -100)
      mist.addColorStop(0, `rgba(255,250,225,${0.62 * strength})`)
      mist.addColorStop(0.7, `rgba(255,250,225,${0.3 * strength})`)
      mist.addColorStop(1, 'rgba(255,250,225,0)')
      pen.fillStyle = mist
      pen.fillRect(column, -100, 1, 100)
    }
  })
export function wind(brush, level, state, fan, index, time, power) {
  if (power < 0.02) return
  const { width } = fan
  const heights = jetHeights(level, state, fan, index)
  const { sheet } = haze(width)
  const wide = sheet.width / slices
  brush.globalAlpha = power
  // Slices that reach equally far are drawn as one, so that no seam shows between them.
  for (let slice = 0, next = 0; slice < slices; slice = next) {
    const height = heights[slice]
    while (next < slices && Math.abs(heights[next] - height) < 1) next++
    if (height > 1)
      brush.drawImage(
        sheet,
        slice * wide,
        0,
        (next - slice) * wide,
        sheet.height,
        (slice * width) / slices,
        -height,
        ((next - slice) * width) / slices,
        height,
      )
  }
  brush.fillStyle = '#fffbe8'
  for (let streak = 0; streak < streaksOf(width); streak++) {
    const phase = (time * (0.42 + ((streak * 7) % 5) * 0.05) + streak * 0.383 + index * 0.57) % 1
    const climb = 1 - (1 - phase) ** 1.6
    const height = heights[slices + streak]
    const lower = -8 - climb * (height - 12)
    const long = Math.min(18 + 30 * (1 - phase), height + lower)
    if (long < 3) continue
    const sway = 3 * Math.sin(time * 5 + streak * 2 + phase * 7)
    brush.globalAlpha = power * Math.min(1, 1.6 * Math.sin(Math.PI * Math.min(1, phase * 1.05)))
    brush.beginPath()
    brush.save()
    brush.translate(streakColumn(fan, streak) + sway * 0.6, lower)
    petal(brush, -Math.PI / 2 + sway * 0.03, 0, long, 2.2 + (streak % 3) * 0.8)
    brush.restore()
    brush.fill()
  }
  brush.globalAlpha = 1
}
