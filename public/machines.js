// A track describes the same surface at the start and end of a fixed tick.
// Positive travel lowers the left basket. A positive angle lowers the right arm.
const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
export const along = (track, x, past = false) =>
  (past ? track.previous : track.top) +
  (past ? track.oldGrade : track.grade) * clamp(x - track.left, 0, track.width)
export const covers = (track, x, margin = 0) =>
  x >= track.left - margin && x <= track.left + track.width + margin

export function mechanisms(level) {
  return {
    pulleys: (level.pulleys || []).map(({ start = 0 }) => ({
      travel: start,
      velocity: 0,
      loads: [0, 0],
    })),
    seesaws: (level.seesaws || []).map(() => ({ angle: 0, velocity: 0, torque: 0 })),
  }
}

function loadsOn(state, surface) {
  const loads = []
  const resting = (body, y) =>
    body.grounded && covers(surface, body.left) && Math.abs(y - along(surface, body.left)) < 0.01
  // Pass the mass of a stack through its bottom contact, including riders.
  function count(x, top) {
    const touching = (body, feet) =>
      body.grounded && Math.abs(feet - top) < 0.01 && Math.abs(body.left - x) < 34
    let mass = 1
    for (const actor of state.players) if (touching(actor, actor.top)) mass++
    for (const box of state.crates) if (touching(box, box.top - box.rise)) mass += count(box.left, top - 46)
    return mass
  }
  for (const actor of state.players)
    if (resting(actor, actor.top)) loads.push({ x: actor.left, mass: 1, impact: actor.impact })
  for (const box of state.crates)
    if (resting(box, box.top - box.rise))
      loads.push({ x: box.left, impact: box.impact, mass: count(box.left, box.top - box.rise - 46) })
  return loads
}

function stopAtEnds(device, key, limit) {
  const next = device[key] + device.velocity
  device[key] = clamp(next, -limit, limit)
  if (Math.abs(next) >= limit) device.velocity = 0
}

export function moveMachines(level, state, gravity) {
  const tracks = (level.slopes || []).map(({ left, top, width, end }) => {
    const grade = (end - top) / width
    return { left, top, width, grade, previous: top, oldGrade: grade, ice: true }
  })
  state.pulleys.forEach((drive, index) => {
    const { centers, top, width, travel } = level.pulleys[index]
    const decks = centers.map((x, side) => {
      const previous = top + (side ? -1 : 1) * drive.travel
      return { left: x - width / 2, width, previous, top: previous, grade: 0, oldGrade: 0 }
    })
    drive.loads = decks.map((deck) => loadsOn(state, deck).reduce((n, load) => n + load.mass, 0))
    const [a, b] = drive.loads
    // Two identical baskets each have half a unit of inertia. No drag on the chain.
    drive.velocity = clamp(drive.velocity + (gravity * (a - b)) / (a + b + 1), -2.8, 2.8)
    stopAtEnds(drive, 'travel', travel)
    decks.forEach((deck, side) => {
      deck.top = top + (side ? -1 : 1) * drive.travel
      tracks.push(deck)
    })
  })
  state.seesaws.forEach((beam, index) => {
    const { center, top, width, limit } = level.seesaws[index]
    const arm = width / 2
    const oldGrade = Math.tan(beam.angle)
    const previous = top - arm * oldGrade
    const plank = {
      left: center - arm,
      width,
      top: previous,
      grade: oldGrade,
      oldGrade,
      previous,
      pivot: true,
    }
    let inertia = arm * arm * 0.38
    let impulse = 0
    beam.torque = 0
    for (const { x, mass, impact = 0 } of loadsOn(state, plank)) {
      impulse += (x - center) * impact
      beam.torque += (x - center) * mass
      inertia += (x - center) ** 2 * mass
    }
    beam.velocity = clamp(
      (beam.velocity + (gravity * beam.torque + impulse) / inertia) * 0.987,
      -0.019,
      0.019,
    )
    // When the rising end hits its stop, loose cargo keeps its upward momentum.
    const incoming = beam.velocity
    stopAtEnds(beam, 'angle', limit)
    plank.release = incoming - beam.velocity
    plank.grade = Math.tan(beam.angle)
    plank.top = top - arm * plank.grade
    tracks.push(plank)
  })
  return tracks
}

// Sweep against the moving surface, including the change in height due to
// horizontal travel. A jump releases contact even on a rising basket.
export function ride(track, left, x, feet, next, grounded) {
  if (!covers(track, x)) return null
  const before = along(track, left, true)
  const after = along(track, x)
  if (grounded && Math.abs(feet - before) < 0.01) return after
  return feet <= before + 0.01 && next >= after ? after : null
}
