// A track describes the same surface at the start and end of a fixed tick.
// Positive travel lowers the left basket. A positive angle lowers the right arm.
const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
export const actorHeight = 45
export const actorRadius = 12
export const platformDepth = 22
const platformSpeed = 1.7
const platformPull = 0.055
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
    platforms: (level.platforms || []).map(() => ({ offset: 0, velocity: 0 })),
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

// The lowest point of a sloped ceiling above a body of the given half width.
export function rampUnderside({ left, top, width, end }, x, reach) {
  const heightAt = (position) => top + ((end - top) * (clamp(position, left, left + width) - left)) / width
  return Math.max(heightAt(x - reach), heightAt(x + reach))
}
export const ceilings = (level) => (level.ramps || []).filter((ramp) => ramp.ceiling)

// A platform waits instead of crushing whoever is below, or a rider under a ceiling.
function obstructed(level, state, shaft, from, to) {
  const bodies = [
    ...state.players.map((actor) => ({
      left: actor.left,
      feet: actor.top,
      height: actorHeight,
      reach: actorRadius,
      grounded: actor.grounded,
    })),
    ...state.crates.map((box) => ({
      left: box.left,
      feet: box.top - box.rise,
      height: 46,
      reach: 23,
      grounded: box.grounded,
    })),
  ]
  const over = (body, left, width) =>
    body.left + body.reach > left + 0.01 && body.left - body.reach < left + width - 0.01
  if (to > from)
    return bodies.some((body) => {
      const head = body.feet - body.height
      return (
        over(body, shaft.left, shaft.width) &&
        head >= from + platformDepth - 0.01 &&
        head < to + platformDepth - 0.01
      )
    })
  const riders = bodies.filter(
    (body) =>
      body.grounded &&
      covers(shaft, body.left, body.height === actorHeight ? actorRadius - 0.01 : 0) &&
      Math.abs(body.feet - from) < 0.01,
  )
  // Whoever stands on a carried crate rises with it.
  for (const rider of riders)
    for (const body of bodies)
      if (
        body.grounded &&
        !riders.includes(body) &&
        Math.abs(body.left - rider.left) < rider.reach + body.reach &&
        Math.abs(body.feet - rider.feet + rider.height) < 0.01
      )
        riders.push(body)
  // Someone in the air between the deck and a ceiling needs the same room as a rider.
  const above = bodies.filter(
    (body) => !riders.includes(body) && over(body, shaft.left, shaft.width) && body.feet <= from + 0.01,
  )
  return [...riders, ...above].some((body) => {
    const head = body.feet - body.height
    // A rider this close to the edge of a ledge is eased out from under it while the deck moves.
    const slack = body.grounded ? 3 : 0
    const raised = riders.includes(body) ? head + to - from : Math.min(head, to - body.height)
    const hits = (underside) => head >= underside - 0.01 && raised < underside - 0.01
    return (
      level.floors.some(
        (floor) => over(body, floor.left + slack, floor.width - 2 * slack) && hits(floor.top + floor.depth),
      ) ||
      ceilings(level).some(
        (ramp) => over(body, ramp.left, ramp.width) && hits(rampUnderside(ramp, body.left, body.reach)),
      )
    )
  })
}

function movePlatform(level, state, shaft, drive) {
  const goal = state.active & (1 << shaft.channel) ? shaft.travel : 0
  const gap = goal - drive.offset
  const from = shaft.top + drive.offset
  if (!gap) drive.velocity = 0
  else {
    // Pick up speed gently and brake in time for the stop.
    const limit = Math.min(platformSpeed, Math.sqrt(2 * platformPull * Math.abs(gap)))
    drive.velocity = clamp(drive.velocity + Math.sign(gap) * platformPull, -limit, limit)
    const arrives = Math.abs(gap) <= Math.max(0.2, drive.velocity * Math.sign(gap))
    const next = arrives ? goal : drive.offset + drive.velocity
    if (obstructed(level, state, shaft, from, shaft.top + next)) drive.velocity = 0
    else drive.offset = next
  }
  const top = shaft.top + drive.offset
  return { left: shaft.left, width: shaft.width, top, previous: from, grade: 0, oldGrade: 0, solid: true }
}

function stopAtEnds(device, key, limit) {
  const next = device[key] + device.velocity
  device[key] = clamp(next, -limit, limit)
  if (Math.abs(next) >= limit) device.velocity = 0
}

export function moveMachines(level, state, gravity) {
  const tracks = (level.slopes || []).map(({ left, top, width, end }) => {
    const grade = (end - top) / width
    return { left, top, width, grade, previous: top, oldGrade: grade, fixed: true, ice: true }
  })
  for (const { left, top, width, end, ceiling } of level.ramps || []) {
    const grade = (end - top) / width
    if (!ceiling) tracks.push({ left, top, width, grade, previous: top, oldGrade: grade, fixed: true })
  }
  for (const [index, shaft] of (level.platforms || []).entries())
    tracks.push(movePlatform(level, state, shaft, state.platforms[index]))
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
