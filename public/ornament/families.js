import { both, times, plate, tulip, carnation, rosette, whirl } from './motifs.js'
import { moon, star, octagram, spark, balls, flame } from './motifs.js'
import { tales } from './tales.js'

const turn = Math.PI * 2
// Pointed at both ends, from `near` to `long`, and widest at `belly`.
const kite = (cut, long, near, belly, wide) =>
  cut.facet(
    [
      [near, 0],
      [belly, -wide],
      [1, 0],
      [belly, wide],
    ].map((point) => times(point, long)),
  )

// Five hours, five families of figures, one hand. Every family has a `beat`, the step that repeats along a
// band, a `bloom` in which a stretch ends, a `knot` from which two stretches part, a `petal` and an `arm` for
// the joints. `lap` is the angle that an arm needs on either side. `ripe` grows from 0 to 1 along a stretch:
// it springs up bare and becomes rich. `bold` makes small cuts wider. The beats turn over by turns, unless
// the family is `steady`. `other` is a second beat that only some of the shelves carry. `largest` is the room
// of its centrepieces.
// The `stitch` under the edges that carry feet is the sign for ground: each has its own shape, but all let
// the same amount of light through.
export const families = {
  // A vine: in every bay of the swinging stem a leaf curls the way the stem bends.
  lamp: {
    stitch: (cut) => cut.blade([-3.5, 0, -1.4, 0, 1.4, 0, 3.5, 0], 1.25),
    pitch: 3,
    tip: 1.8,
    lap: 0.85,
    beat(cut, { pitch, half, ripe, bold }) {
      const lift = half * (0.45 + 0.5 * ripe)
      const stem = [0.7, 0.2, pitch * 0.28, -lift, pitch * 0.72, -lift, pitch - 0.7, -0.2]
      cut.blade(stem, (0.55 + 0.1 * ripe) * bold, (0.6 + 0.25 * ripe) * bold)
      if (ripe > 0.3) {
        const size = 0.55 + 0.45 * ripe
        const leaf = times([0, 0.02, 0.26, -0.52, 0.82, 0.3, 0.32, 0.92], pitch * size, half * size)
        cut.at(pitch * 0.2, 0).blade(leaf, half * 0.1 * bold, half * 0.3 * size * bold)
      } else if (ripe > 0.05)
        cut.slit(pitch * 0.3, half * 0.2, pitch * 0.72, half * 0.42, -0.2, half * 0.1, half * 0.16)
      if (ripe > 0.45 && half > 5)
        cut.slit(pitch * 0.7, -half * 0.96, pitch * 1.06, -half * 0.68, 0.16, half * 0.09, half * 0.14)
    },
    bloom: tulip,
    knot: (cut, radius) => whirl(cut, radius * 0.95),
    petal: (cut, long) => cut.blade(times([0.3, 0, 0.5, 0, 0.88, 0, 1, 0], long), long * 0.05, long * 0.17),
    arm(cut, room) {
      const curl = times([0.36, 0.18, 0.6, 0.16, 1.02, 0.3, 0.9, 0.78], room)
      both((side) => cut.at(0, 0, 0, 1, side).blade(curl, room * 0.05, room * 0.17))
    },
  },
  // Clouds that drift by, with stars in the gaps between them.
  moon: {
    stitch: (cut) => cut.blade([-3.5, 0.3, -1.3, -0.7, 1.3, 0.7, 3.5, -0.3], 1.25),
    pitch: 4.4,
    tip: 1.9,
    lap: 0.4,
    beat(cut, { pitch, half, ripe, last }) {
      const [long, high] = [pitch * 0.9, half * (0.35 + 0.65 * ripe)]
      cut.blade(times([0.02, 0.42, 0.34, 0.95, 0.5, -0.95, 1, -0.36], long, high), high * 0.22)
      if (ripe > 0.35) {
        const above = [0.42, -0.3, 0.16, -0.95, 0.56, -1.3, 0.52, -0.6]
        const below = [0.6, 0.12, 0.86, 0.8, 0.48, 1.25, 0.46, 0.66]
        for (const curl of [above, below]) cut.blade(times(curl, long, high), half * 0.13, half * 0.16)
      }
      if (last) return
      spark(cut.at(pitch, half * 0.46, 0.3), half * (0.22 + 0.16 * ripe))
      if (ripe > 0.6) cut.hole(pitch * 0.98, -half * 0.86, half * 0.1)
    },
    bloom(cut, size) {
      moon(cut.at(size * 0.56, 0, Math.PI - 0.4), size * 0.46)
      spark(cut.at(size * 0.5, 0, 0.2), size * 0.17)
    },
    knot: star,
    petal: (cut, long) => kite(cut, long, 0.34, 0.62, 0.09),
    arm: (cut, room) => cut.blade(times([0.4, -0.08, 0.6, 0.3, 0.82, -0.3, 1.05, 0.08], room), room * 0.1),
  },
  // A stem with leaves on both sides that ends in a carnation or a tulip.
  dawn: {
    stitch: (cut) => cut.blade([-3.5, 0, -1.2, 0, 1.8, 0, 3.5, 0], 1, 1.5),
    pitch: 2.1,
    tip: 1.75,
    lap: 0.35,
    beat(cut, { pitch, half, ripe, index, bold }) {
      cut.blade([0.4, 0, pitch * 0.3, -half * 0.3, pitch * 0.7, -half * 0.3, pitch - 0.6, 0], 0.55)
      const size = 0.45 + 0.55 * ripe
      const leaf = times([0, 0, 0.17, 0.72, 0.7, 0.86, 1.02, 0.62], pitch * size, half * size)
      const wide = half * size * bold * bold
      cut.at(pitch * 0.18, half * 0.12).blade(leaf, wide * 0.2, wide * 0.2, wide * 0.12, wide * 0.14)
      if (ripe > 0.4 && index % 3 === 1) {
        cut.slit(pitch * 0.66, -half * 0.36, pitch * 0.92, -half * 0.66, 0.1, 0.45)
        cut.hole(pitch * 1.02, -half * 0.82, half * 0.15)
      }
    },
    bloom: (cut, size, index) => (index % 2 ? tulip : carnation)(cut, size),
    knot: (cut, radius) => rosette(cut, radius * 0.95, 5),
    petal: (cut, long) => cut.blade(times([0.3, 0, 0.44, 0, 0.74, 0, 1, 0], long), long * 0.08, long * 0.13),
    arm: (cut, room) => cut.slit(room * 0.36, 0, room * 1.05, 0, 0.12, room * 0.12, room * 0.1),
  },
  // Strapwork: two straight straps that cross over and under each other, with a star in every opening.
  dusk: {
    stitch: (cut) => plate(cut, [-3.6, 0, 0, -1.2, 3.6, 0, 0, 1.2], 1),
    pitch: 2.1,
    tip: 2,
    lap: 0.62,
    beat(cut, { pitch, half, ripe, index, last, bold }) {
      const middle = pitch / 2
      const size = half * (0.2 + 0.16 * ripe)
      if (half > 5.5 && ripe > 0.5) octagram(cut.at(middle, 0), size * 1.15)
      else
        cut.facet([
          [middle - size, 0],
          [middle, -size],
          [middle + size, 0],
          [middle, size],
        ])
      if (ripe < 0.3) return
      const line = (...way) => cut.slit(...way, 0, Math.max(0.55 * bold, half * 0.12))
      const high = half * 0.98
      const [near, far] = [middle * 0.24, high * 0.24]
      line(index ? 0.2 : near, index ? 0 : -far, middle - 0.5, -high)
      line(near, far, middle - 0.5, high)
      line(middle + 0.5, -high, pitch - near, -far)
      line(middle + 0.5, high, pitch - (last ? near : 0.2), last ? far : 0)
    },
    bloom: (cut, size) => star(cut.at(size * 0.5, 0), size * 0.5),
    knot: star,
    petal: (cut, long) => kite(cut, long, 0.3, 0.72, 0.17),
    arm: (cut, room) =>
      both((side) => cut.slit(...times([0.4, side * 0.12, 1.02, side * 0.5], room), 0, 0.6)),
  },
  // Tiger stripes and three balls.
  ember: {
    stitch: (cut) => cut.blade([-3.5, 0.5, -1.4, -0.35, 1.4, -0.35, 3.5, 0.2], 1.5, 1),
    pitch: 4.3,
    tip: 2,
    lap: 0.45,
    beat(cut, { pitch, half, ripe, last }) {
      const high = half * (0.35 + 0.65 * ripe)
      const stripe = times([0.02, 0.1, 0.3, -0.8, 0.62, 0.95, 1, -0.24], pitch * 0.74, high)
      both((side) => cut.at(0, side * half * 0.42).blade(stripe, high * 0.27))
      if (!last) cut.at(pitch * 0.87, 0, -0.7).crescent(0, 0, half * (0.2 + 0.16 * ripe), 0.44, 0.66)
    },
    bloom: (cut, size) => balls(cut.at(size * 0.5, 0), size * 0.5),
    knot: balls,
    petal: (cut, long) =>
      cut.blade(times([0.3, 0, 0.52, -0.26, 0.74, 0.2, 1, 0], long), long * 0.12, long * 0.1),
    arm: (cut, room) => flame(cut.at(room * 0.36, 0), room * 0.7),
  },
  ...tales,
}

// The openings between the arms of a joint.
function gaps(angles) {
  const sorted = angles.map((angle) => (angle + 2 * turn) % turn).sort((one, other) => one - other)
  return sorted.map((angle, index) => {
    const wide = index + 1 < sorted.length ? sorted[index + 1] - angle : sorted[0] + turn - angle
    return { middle: angle + wide / 2, wide }
  })
}
// A joint: petals open like a fan where no band goes on, and every band gets a small start of its own.
export function joint(cut, family, { room, angles, clear }) {
  const open = gaps(angles).filter(({ wide }) => wide > 2.2)
  if (!open.length) return family.knot(cut, room)
  cut.hole(0, 0, room * 0.15)
  for (const { middle, wide } of open) {
    const between = wide - 2 * family.lap
    const petals = wide > 3.6 ? 5 : between > 0.9 ? 3 : 1
    const spread = petals === 5 ? 2.3 : Math.min(1.5, between)
    for (let index = 0; index < petals; index++) {
      const off = petals > 1 ? (index / (petals - 1) - 0.5) * 2 : 0
      const long = petals === 5 ? 1.34 - 0.36 * Math.abs(off) : 1.06 - 0.06 * Math.abs(off)
      const angle = middle + (off * spread) / 2
      family.petal(cut.at(0, 0, angle), clear(angle, room * long))
    }
  }
  for (const angle of angles) {
    const reach = Math.min(...[-0.6, 0.6].map((off) => clear(angle + off, room * 1.15)))
    family.arm(cut.at(0, 0, angle), reach / 1.15)
  }
}
