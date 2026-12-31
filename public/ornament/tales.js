import { both, ring, times, polar, plate, drop, stairs } from './motifs.js'

const up = -Math.PI / 2

// A small fish that swims ahead, with a gill of hide.
function fish(cut, size, bold = 1) {
  cut.blade(times([0.3, 0, 0.5, 0, 0.8, 0, 1, 0], size), size * 0.21, size * 0.23)
  both((side) =>
    cut.slit(...times([0.37, side * 0.02, 0.02, side * 0.25], size), side * 0.2, size * 0.075 * bold),
  )
  if (size > 8)
    cut.leave().slit(size * 0.76, -size * 0.22, size * 0.76, size * 0.22, 0.22, Math.max(0.45, size * 0.028))
}

// The cuts of the second five branches, made like the families of the hours. Each one is the vein that its
// branch has on the map.
export const tales = {
  // The scales of the carp lie in rows, each in the gap between two others, and small fish swim ahead.
  scale: {
    pitch: 0.86,
    tip: 2.3,
    lap: 0.45,
    beat(cut, { pitch, half, ripe, index, bold }) {
      const grow = 0.4 + 0.6 * ripe
      const thick = half * (0.1 + 0.07 * ripe) * bold
      const scale = (aside, high) =>
        cut.slit(pitch * 0.3, aside - high, pitch * 0.3, aside + high, -0.32, thick)
      if (index % 2) both((side) => scale(side * half * 0.52 * grow, half * 0.42 * grow))
      else scale(0, half * 0.46 * grow)
    },
    // Elsewhere a shoal swims by, the small ones behind.
    other(cut, { pitch, half, ripe, index, bold, last }) {
      if (index % 2 || last) return
      const aside = [0.3, -0.42, 0.1][index % 3] * half * (0.4 + 0.6 * ripe)
      fish(cut.at(0, aside), Math.min(half * (0.7 + 0.75 * ripe), pitch * 1.75), bold)
    },
    bloom: (cut, size) => fish(cut, size),
    knot(cut, radius) {
      const shell = cut.at(0, radius * 0.86, up)
      const rib = times([0.36, 0, 0.8, 0, 1.62, 0, 1.7, 0], radius)
      for (const turn of [-0.86, -0.43, 0, 0.43, 0.86])
        shell.at(0, 0, turn).blade(rib, radius * 0.05, radius * 0.3)
      both((side) => shell.slit(0, side * radius * 0.08, radius * 0.1, side * radius * 0.6, 0, radius * 0.1))
    },
    petal: (cut, long) => cut.blade(times([0.3, 0, 0.6, 0, 1, 0, 1, 0], long), long * 0.03, long * 0.2),
    arm: (cut, room) =>
      [0.56, 0.86].forEach((way, index) => {
        const high = room * (0.2 + 0.1 * index)
        cut.slit(room * way, -high, room * way, high, -0.32, room * 0.09)
      }),
    stitch: (cut) => cut.blade([-3.5, 0.55, -1.5, -0.5, 1.5, -0.5, 3.5, 0.55], 1.25),
  },
  // The kilim on the camel of the bride: stairs that stand on one edge and on the other, so that a zigzag of
  // hide runs between them, and the horns of a ram.
  kilim: {
    pitch: 1.9,
    tip: 2.1,
    lap: 0.5,
    beat(cut, { pitch, half, ripe }) {
      const high = half * (0.28 + 0.5 * ripe)
      const wide = ((pitch - Math.max(1.3, half * 0.3)) / 1.67) * (0.44 + 0.5 * ripe)
      stairs(cut, pitch / 2, high, wide, high * 1.8)
      if (ripe > 0.4) stairs(cut.leave(), pitch / 2, high + 0.5, wide * 0.5, high * 1.15 + 0.5)
    },
    // Elsewhere the caravan walks by, the small camels behind.
    other(cut, { half, ripe }) {
      const size = half * (0.55 + 0.42 * ripe)
      const camel = [
        0.1, 0.85, 0.1, -0.12, 0.3, -0.12, 0.3, -0.45, 0.44, -0.45, 0.44, -0.75, 0.68, -0.75, 0.68, -0.45,
        0.82, -0.45, 0.82, -0.12, 1, -0.12, 1, 0.04, 1.16, 0.04, 1.16, -0.62, 1.56, -0.62, 1.56, -0.36, 1.38,
        -0.36, 1.38, 0.26, 1, 0.26, 1, 0.85, 0.78, 0.85, 0.78, 0.3, 0.32, 0.3, 0.32, 0.85,
      ]
      plate(cut.at(half * 0.1, half * 0.85 - size * 0.85), camel, size)
    },
    bloom(cut, size) {
      plate(cut, [0.04, 0, 0.2, -0.15, 0.36, 0, 0.2, 0.15], size)
      const horn = [0.43, 0.06, 0.43, 0.48, 0.96, 0.48, 0.96, 0.12, 0.66, 0.12, 0.66, 0.26, 0.82, 0.26]
      both((side) => plate(cut, [...horn, 0.82, 0.34, 0.57, 0.34, 0.57, 0.06], size, side))
    },
    knot(cut, radius) {
      ring(cut, 4, (ray) => plate(ray, [0.1, 0, 0.54, -0.42, 0.98, 0, 0.54, 0.42], radius))
    },
    petal(cut, long) {
      plate(cut, [0.34, -0.1, 0.58, 0, 0.34, 0.1], long)
      plate(cut, [0.62, -0.17, 1, 0, 0.62, 0.17], long)
    },
    arm: (cut, room) => plate(cut, [0.44, -0.3, 0.96, 0, 0.44, 0.3], room),
    stitch: (cut) => plate(cut, [-3.5, 0, -1, -1.03, 1, -1.03, 3.5, 0, 1, 1.03, -1, 1.03], 1),
  },
  // The slats of the mill: they rise to a sail, and the next sail hangs from the other edge.
  slats: {
    steady: true,
    pitch: 0.72,
    tip: 2.2,
    lap: 0.45,
    beat(cut, { pitch, half, ripe, index, bold }) {
      const [sail, slat] = [Math.floor(index / 6), index % 6]
      const side = sail % 2 ? 1 : -1
      if (slat === 5) return cut.hole(pitch * 0.5, -side * half * 0.5, half * 0.12 * bold)
      const grow = 0.45 + 0.55 * ripe
      const [foot, tip] = [side * half * 0.84 * grow, side * half * (0.46 - 0.33 * slat) * grow]
      const lean = (foot - tip) * 0.16 * side
      const thick = pitch * 0.22
      cut.facet([
        [pitch / 2 - thick - lean, foot],
        [pitch / 2 + thick - lean, foot],
        [pitch / 2 + thick + lean, tip - side * thick * 0.9],
        [pitch / 2 - thick + lean, tip],
      ])
    },
    // On other shelves lies the wheat for the mill, a stalk that becomes a long ear.
    other(cut, { pitch, half, ripe, index, bold }) {
      if (index % 2) return
      if (ripe < 0.2) return cut.slit(0, 0, pitch * 1.9, 0, 0, 0.5 * bold)
      const [near, far] = [half * 0.1, half * (0.36 + 0.5 * ripe)]
      both((side) =>
        cut.slit(0, side * near, pitch * 2.2, side * far, side * 0.12, half * (0.1 + 0.08 * ripe) * bold),
      )
    },
    bloom(cut, size) {
      for (const [along, long] of [
        [0.02, 0.3],
        [0.24, 0.32],
        [0.46, 0.3],
      ])
        both((side) =>
          cut.slit(
            ...times([along, side * 0.035, along + long, side * 0.23], size),
            side * 0.16,
            size * 0.07,
          ),
        )
      cut.blade(times([0.66, 0, 0.76, 0, 0.9, 0, 1.02, 0], size), size * 0.08)
    },
    knot(cut, radius) {
      cut.hole(0, 0, radius * 0.15)
      const count = radius > 9 ? 8 : 6
      const reach = count > 6 ? 0.5 : 0.62
      ring(cut, count, (ray) => plate(ray, [0.3, -0.02, 1, -0.06, 0.86, reach * 0.62, 0.34, 0.12], radius))
    },
    petal(cut, long) {
      plate(cut, [0.3, -0.04, 1, -0.07, 1, 0.07, 0.3, 0.04], long)
      for (const way of [0.62, 0.84])
        both((side) =>
          cut.slit(...times([way - 0.08, side * 0.12, way + 0.04, side * 0.28], long), 0, long * 0.05),
        )
    },
    arm: (cut, room) => {
      for (const way of [0.48, 0.7, 0.92]) {
        const high = room * (0.1 + way * 0.26)
        cut.facet([
          [room * way - 0.7, high],
          [room * way + 0.7, high],
          [room * way + 1.3, -high],
          [room * way - 0.1, -high],
        ])
      }
    },
    stitch: (cut) => plate(cut, [-3.5, 0.75, 2.5, 0.75, 3.5, -0.75, -2.5, -0.75], 1),
  },
  // The rope of Hezarfen: every strand goes over one other and under the next, with a pearl in every loop.
  rope: {
    largest: 36,
    steady: true,
    pitch: 2.1,
    tip: 2.1,
    lap: 0.5,
    beat(cut, { pitch, half, ripe, bold, last }) {
      const high = half * (0.36 + 0.42 * ripe)
      const reach = pitch * 0.84
      const strand = [-1, -0.34, -0.3, -3.3, 0.3, 3.3, 1, 0.34]
      cut.at(pitch / 2, 0).blade(times(strand, reach, high), half * 0.15 * bold)
      if (!last && ripe > 0.4) cut.hole(pitch, 0, half * (0.06 + 0.09 * ripe) * bold)
    },
    bloom(cut, size) {
      cut.hole(size * 0.12, 0, size * 0.085)
      cut.slit(size * 0.28, -size * 0.13, size * 0.28, size * 0.13, -0.1, size * 0.07)
      const strands = size > 13 ? [-0.62, -0.31, 0, 0.31, 0.62] : [-0.5, 0, 0.5]
      for (const turn of strands) {
        const hair = cut.at(size * 0.3, 0, turn * 0.72)
        hair.blade(
          times([0.12, 0, 0.3, 0, 0.64, 0, 0.7 - 0.1 * Math.abs(turn), 0], size),
          size * 0.03,
          size * (size > 13 ? 0.075 : 0.1),
        )
      }
    },
    knot(cut, radius) {
      cut.hole(0, 0, radius * 0.16)
      const coil = [...polar(0.42, 0), ...polar(0.95, 0.62), ...polar(1.18, 1.72), ...polar(0.94, 2.55)]
      ring(cut, 3, (ray) => ray.blade(times(coil, radius), radius * 0.17, radius * 0.15))
    },
    petal(cut, long) {
      cut.blade(times([0.3, 0, 0.44, 0, 0.66, 0, 0.82, 0], long), long * 0.09, long * 0.11)
      cut.hole(long * 0.95, 0, long * 0.05)
    },
    arm: (cut, room) =>
      both((side) =>
        cut.slit(...times([0.42, side * 0.3, 1.02, side * 0.12], room), side * 0.18, room * 0.08),
      ),
    stitch: (cut) => cut.blade([-3.5, 0.55, -1.2, -1.25, 1.2, 1.25, 3.5, -0.55], 1.25),
  },
  // The feathers of the simurg: a drop with an eye, bent up and bent down by turns.
  drops: {
    pitch: 1.75,
    tip: 2.1,
    lap: 0.4,
    beat(cut, { pitch, half, ripe, bold }) {
      const grow = 0.45 + 0.55 * ripe
      const eye = half > 4 && ripe > 0.5 ? 0.4 : 0
      const tear = cut.at(-pitch * 0.06, half * 0.3 * grow, 0.1)
      drop(tear, pitch * (0.62 + 0.46 * ripe), half * 0.86 * grow, { bend: -0.2, eye })
      if (bold === 1 && ripe > 0.4) drop(cut.at(pitch * 0.1, -half * 0.3, -0.5), pitch * 0.42, half * 0.3)
    },
    // Elsewhere they lie in pairs, like the feathers of a tail, with a pearl between two pairs.
    other(cut, { pitch, half, ripe, bold, last }) {
      const grow = 0.4 + 0.6 * ripe
      both((side) =>
        drop(
          cut.at(pitch * 0.06, side * half * 0.08, side * 0.56),
          half * 1.42 * grow,
          half * 0.4 * bold * grow,
        ),
      )
      if (!last && ripe > 0.3) cut.hole(pitch * 0.94, 0, half * 0.12 * bold)
    },
    bloom(cut, size) {
      drop(cut.at(size * 0.1, 0), size * 0.9, size * 0.36, { eye: 0.46 })
      both((side) => drop(cut.at(size * 0.06, side * size * 0.05, side * 0.72), size * 0.5, size * 0.14))
    },
    knot(cut, radius) {
      const crest = cut.at(0, radius * 0.8, up)
      // Small ones are three feathers, large ones a crest of five with a pearl on each.
      if (radius < 10)
        for (const turn of [-0.95, 0, 0.95])
          drop(crest.at(0, 0, turn), radius * (1.72 - 0.3 * Math.abs(turn)), radius * 0.44)
      else {
        for (const turn of [-1, -0.5, 0, 0.5, 1]) {
          const [feather, long] = [crest.at(0, 0, turn), radius * (1.62 - 0.24 * Math.abs(turn))]
          feather.slit(radius * 0.42, 0, long - radius * 0.2, 0, 0, radius * 0.06)
          feather.hole(long, 0, radius * 0.16)
        }
        drop(crest.at(radius * -0.06, 0), radius * 0.36, radius * 0.24)
      }
    },
    petal: (cut, long) => cut.blade(times([0.3, 0, 0.5, 0, 0.98, 0, 1, 0], long), long * 0.03, long * 0.19),
    arm: (cut, room) =>
      cut.blade(times([0.34, 0, 0.6, 0.12, 1, 0.1, 1.02, 0], room), room * 0.04, room * 0.24),
    stitch: (cut) => cut.blade([-3.5, 0, -1, 0, 3.2, 0, 3.5, 0], 0.8, 1.65),
  },
}
