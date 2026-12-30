// A track describes the same surface at the start and end of a fixed tick.
// Positive travel lowers the left basket. A positive angle lowers the right arm.
const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
export const actorHeight = 45
export const actorRadius = 12
export const platformDepth = 22
export const ballRadius = 16
export const leverDuration = 36
export const leverStrike = 28
export const leverCatch = 21
export const gateLength = 138
// A gate in a low doorway has its own length.
export const gateSpan = (gate) => gate.length ?? gateLength
// The upper and the lower edge of a gate. An ordinary one goes up out of sight. One that rises stays whole
// and closes the space above its doorway, one that sinks does the same below it.
export const staysWhole = (gate) => gate.rises || gate.sinks || gate.slides
// One that turns is a plank. It hangs from a pin at its upper end and swings up to the right, anticlockwise,
// until it lies level. On the way it is neither a wall nor a floor. With a `slant` it turns a little further,
// so that its free end rests that much higher and a ball rolls back over the pin.
export const plankHalf = platformDepth / 2
export const gateHalf = (gate) => (gate.turns ? plankHalf : 16)
// One that slides is a block of stone. It stays whole and moves along the ground, `slides` pixels to the
// right or, if that is negative, to the left.
export const gateLeft = (gate, amount) => gate.left + (gate.slides || 0) * amount
export const gateSides = (gate, amount) => [
  gateLeft(gate, amount) - gateHalf(gate),
  gateLeft(gate, amount) + gateHalf(gate),
]
const plankAngle = (gate, amount) => amount * (Math.PI / 2 + Math.atan((gate.slant || 0) / gateSpan(gate)))
export function plankEnds(gate, amount) {
  const pin = [gate.left, gate.top - gateSpan(gate) + plankHalf]
  const reach = gateSpan(gate) - platformDepth
  const angle = plankAngle(gate, amount)
  return [pin, [pin[0] + reach * Math.sin(angle), pin[1] + reach * Math.cos(angle)]]
}
// Its outline, clockwise from the upper left corner of the hanging plank.
export function plankCorners(gate, amount) {
  const [[left, top]] = plankEnds(gate, amount)
  const angle = plankAngle(gate, amount)
  const low = gateSpan(gate) - plankHalf
  return [
    [-plankHalf, -plankHalf],
    [plankHalf, -plankHalf],
    [plankHalf, low],
    [-plankHalf, low],
  ].map(([across, down]) => [
    left + across * Math.cos(angle) + down * Math.sin(angle),
    top - across * Math.sin(angle) + down * Math.cos(angle),
  ])
}
export const turnedDeck = (gate) => ({
  left: gate.left - plankHalf,
  width: gateSpan(gate),
  top: gate.top - gateSpan(gate),
  grade: -(gate.slant || 0) / gateSpan(gate),
})
export function gateEdges(gate, amount) {
  if (gate.turns) return [gate.top - gateSpan(gate), amount ? gate.top - gateSpan(gate) : gate.top]
  if (gate.slides) return [gate.top - gateSpan(gate), gate.top]
  const lower = gate.top + (gate.sinks ? amount : -amount) * gateSpan(gate)
  return [(staysWhole(gate) ? lower : gate.top) - gateSpan(gate), lower]
}
export const gateStands = (gate, amount) => (gate.turns ? !amount : staysWhole(gate) || amount < 1)
const platformSpeed = 1.7
// A basin shuts before whoever let go of it can walk over and slip through as well.
const basinSpeed = 2.8
const basinPull = 0.2
const platformPull = 0.055
export const along = (track, x, past = false) =>
  past && track.before
    ? along(track.before, x)
    : (past ? track.previous : track.top) +
      (past ? track.oldGrade : track.grade) * clamp(x - track.left, 0, track.width)
export const covers = (track, x, margin = 0) =>
  x >= track.left - margin && x <= track.left + track.width + margin

// Whether a surface was under this position before it moved.
export const covered = (track, x) => covers(track.before || track, x)

// The height at which a flat sole of this half width rests on a ball.
export function crown(top, offset, half = actorRadius) {
  const beyond = Math.max(0, Math.abs(offset) - half)
  return top - ballRadius - Math.sqrt(Math.max(0, ballRadius ** 2 - beyond ** 2))
}

export function mechanisms(level) {
  return {
    pulleys: (level.pulleys || []).map(({ start = 0 }) => ({
      travel: start,
      velocity: 0,
      loads: [0, 0],
    })),
    swings: (level.swings || []).map(({ start = 0 }) => ({
      angle: start,
      velocity: 0,
      tilt: 0,
      spin: 0,
      gait: [null, null],
    })),
    platforms: (level.platforms || []).map(() => ({ offset: 0, velocity: 0 })),
    seesaws: (level.seesaws || []).map(({ limit, start = 0 }) => ({
      angle: clamp(start, -limit, limit),
      velocity: 0,
      torque: 0,
    })),
    fans: (level.fans || []).map((fan) => ({ power: Number(fanRuns(fan, 0)), turn: 0 })),
  }
}

// On a basket the edge of the foot is enough for a player, unless stone beside it carries them.
export const boards = (level, basket, x, margin) =>
  covers(basket, x) ||
  (covers(basket, x, margin) &&
    !around(level, x).floors.some(
      (floor) => Math.abs(floor.top - basket.previous) < 0.01 && covers(floor, x),
    ))
function loadsOn(state, surface, level) {
  const loads = []
  const resting = (body, y, margin = 0) =>
    body.grounded && covers(surface, body.left, margin) && Math.abs(y - along(surface, body.left)) < 0.01
  // The edge of the foot weighs a plank down at its very end.
  const edge = surface.pivot ? actorRadius - 0.01 : 0
  const balls = state.balls || []
  const laden = (ball) =>
    1 +
    state.players.filter(
      (actor) =>
        actor.grounded &&
        Math.abs(actor.left - ball.left) < actorRadius + ballRadius &&
        Math.abs(actor.top - crown(ball.top, actor.left - ball.left)) < 0.05,
    ).length
  // Pass the mass of a stack through its bottom contact, including riders.
  function count(x, top, weight = 1) {
    const touching = (body, feet) =>
      body.grounded && Math.abs(feet - top) < 0.01 && Math.abs(body.left - x) < 34
    let mass = weight
    for (const actor of state.players) if (touching(actor, actor.top)) mass++
    for (const box of state.crates)
      if (touching(box, box.top - box.rise)) mass += count(box.left, top - 46, box.weight)
    for (const ball of balls) if (touching(ball, ball.top)) mass += laden(ball)
    return mass
  }
  for (const actor of state.players)
    if (
      surface.basket
        ? actor.grounded &&
          Math.abs(actor.top - surface.previous) < 0.01 &&
          boards(level, surface, actor.left, actorRadius - 0.01)
        : resting(actor, actor.top, edge)
    )
      loads.push({
        x: clamp(actor.left, surface.left, surface.left + surface.width),
        mass: 1,
        impact: actor.impact,
      })
  for (const box of state.crates)
    if (resting(box, box.top - box.rise))
      loads.push({
        x: box.left,
        impact: (box.impact ?? 0) * (box.weight ?? 1),
        mass: count(box.left, box.top - box.rise - 46, box.weight),
      })
  // A ball touches a tilted plank beside its lowest point.
  for (const ball of balls) {
    const { grade } = surface
    const contact = ball.left - (ballRadius * grade) / Math.hypot(1, grade)
    const height = along(surface, ball.left) - ballRadius * Math.hypot(1, grade)
    if (ball.grounded && covers(surface, contact) && Math.abs(ball.top - ballRadius - height) < 0.1)
      loads.push({ x: contact, mass: laden(ball), impact: ball.impact })
  }
  return loads
}

// The lowest point of a sloped ceiling above a body of the given half width.
export function rampUnderside({ left, top, width, end }, x, reach) {
  const heightAt = (position) => top + ((end - top) * (clamp(position, left, left + width) - left)) / width
  return Math.max(heightAt(x - reach), heightAt(x + reach))
}
// The lowest point of a tilted plank above a body of the given half width, or where that was before it moved.
export const plankUnderside = (plank, x, reach, past = false) =>
  Math.max(along(plank, x - reach, past), along(plank, x + reach, past)) + platformDepth
export const ceilings = (level) => level.roofs || (level.ramps || []).filter((ramp) => ramp.ceiling)
// The part of a surveyed level that a body at this spot can touch (see layout.js), or else the whole level.
export const around = (level, spot) => (level.near ? level.near(spot) : level)

// Where a linked platform is. Its offset runs down, or to the right when it slides sideways.
export const deckAt = ({ left, top, sideways }, offset) =>
  sideways ? { left: left + offset, top } : { left, top: top + offset }

// A platform that has to be held open listens to the buttons of its colour only, not to a lever.
// A server that is still running the previous release sends no buttons.
export const deckRuns = ({ channel, held }, state) =>
  !!((held ? (state.pressed ?? state.active) : state.active) & (1 << channel))

// The basin of a sliding platform as a pool, as far as no stone at its height covers it.
function basinAt(level, shaft, offset) {
  const { left, top } = deckAt(shaft, offset)
  let from = left
  let to = left + shaft.width
  for (const floor of level.floors) {
    if (floor.top > top + 0.01 || floor.top + floor.depth <= top) continue
    const right = floor.left + floor.width
    if (floor.left <= from) from = Math.max(from, right)
    if (right >= to) to = Math.min(to, floor.left)
  }
  return { left: from, top, width: Math.max(0, to - from), role: shaft.pool }
}
// Every pool where it is right now. The basins follow the fixed pools, so each keeps its place in the list.
export function poolsAt(level, state) {
  const basins = (level.platforms || []).flatMap((shaft, index) =>
    shaft.pool === undefined ? [] : [basinAt(level, shaft, state.platforms[index].offset)],
  )
  return basins.length ? [...level.pools, ...basins] : level.pools
}

export function bodiesOf(state) {
  return [
    ...state.players.map((actor, role) => ({
      left: actor.left,
      feet: actor.top,
      height: actorHeight,
      reach: actorRadius,
      grounded: actor.grounded,
      role,
    })),
    ...state.crates.map((box) => ({
      left: box.left,
      feet: box.top - box.rise,
      height: 46,
      reach: 23,
      grounded: box.grounded,
    })),
    ...(state.balls || []).map((ball) => ({
      left: ball.left,
      feet: ball.top,
      height: 2 * ballRadius,
      reach: ballRadius,
      grounded: ball.grounded,
    })),
  ]
}

// A sliding platform passes through stone, but it stops for anyone in front of its edge.
function inTheWay(level, state, shaft, from, to) {
  const { left, top } = deckAt(shaft, to)
  const middle = shaft.left + from + shaft.width / 2
  const onStone = ({ left: center, feet, reach }) =>
    around(level, center).floors.some(
      (floor) => covers(floor, center, reach) && Math.abs(feet - floor.top) < 0.01,
    ) ||
    (around(level, center).ramps || []).some(
      ({ left: start, top: crest, width, end, ceiling }) =>
        !ceiling &&
        center >= start &&
        center <= start + width &&
        Math.abs(feet - crest - ((end - crest) * (center - start)) / width) < 0.01,
    )
  return bodiesOf(state).some((body) => {
    // Someone may still rise during this tick with a lift or a basket, but not on firm ground.
    const head = body.feet - body.height - (body.grounded && !onStone(body) ? 3 : 0)
    return (
      body.feet > top + 0.01 &&
      head < top + platformDepth - 0.01 &&
      body.left + body.reach > left + 0.01 &&
      body.left - body.reach < left + shaft.width - 0.01 &&
      (body.left - middle) * (to - from) > 0
    )
  })
}

// A platform waits instead of crushing whoever is below, or a rider under a ceiling.
function obstructed(level, state, shaft, from, to) {
  const bodies = bodiesOf(state)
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
    const hits = (underside) => head >= underside - 0.01 && raised < underside - 0.001
    return (
      // The upper edge of the scene is a ceiling as well.
      hits(0) ||
      around(level, body.left).floors.some(
        (floor) => over(body, floor.left + slack, floor.width - 2 * slack) && hits(floor.top + floor.depth),
      ) ||
      (around(level, body.left).ramps || []).some(
        (ramp) =>
          (ramp.ceiling
            ? over(body, ramp.left, ramp.width)
            : over(body, ramp.left + slack, ramp.width - 2 * slack)) &&
          hits(ramp.ceiling ? rampUnderside(ramp, body.left, body.reach) : Math.max(ramp.top, ramp.end)),
      ) ||
      level.platforms.some((other, index) => {
        const { left, top } = deckAt(other, state.platforms[index].offset)
        return other !== shaft && over(body, left, other.width) && hits(top + platformDepth)
      })
    )
  })
}

// As high as a jump from the shore of a basin carries the feet.
const basinWatch = 110
// Long enough for one climb.
const basinMercy = 80
// A closing basin spares whoever it would kill on the way through its opening, but only one of them: it
// shuts once the partner who let go of it comes this near in the room below, or both would get through.
function spares(state, { left, top, width, pool }, role, near) {
  const partner = state.players[1 - role]
  const below = partner.top - top
  const follows =
    below > platformDepth &&
    below < basinWatch &&
    partner.left > left - near &&
    partner.left < left + width + near
  return role !== pool && !follows
}
// It draws back for one climb each time it is let go. A partner who keeps hopping gains nothing.
function drawsBack(state, shaft, drive) {
  const { left, top, width, pool } = shaft
  if (pool === undefined || !drive.offset || drive.mercy === 0) return false
  const climbing = state.players.some(
    (actor, role) =>
      spares(state, shaft, role, 100) &&
      actor.left > left &&
      actor.left < left + width &&
      actor.top > (actor.grounded ? top + 0.01 : top - basinWatch) &&
      actor.top - actorHeight < top + platformDepth - 0.01,
  )
  const mercy = drive.mercy ?? basinMercy
  if (climbing) drive.mercy = mercy - 1
  else if (mercy < basinMercy) drive.mercy = 0
  return climbing
}
// After that it still waits instead of sliding in below somebody in the air.
function slipsUnder(state, shaft, from, to) {
  const { left, top, width, pool } = shaft
  if (pool === undefined) return false
  const covered = ({ left: middle }, offset) => middle > left + offset && middle < left + offset + width
  return state.players.some(
    (actor, role) =>
      spares(state, shaft, role, 220) &&
      !actor.grounded &&
      actor.top <= top + 0.01 &&
      actor.top > top - basinWatch &&
      covered(actor, to) &&
      !covered(actor, from),
  )
}
function movePlatform(level, state, shaft, drive) {
  const runs = deckRuns(shaft, state)
  if (runs) delete drive.mercy
  const goal = runs || drawsBack(state, shaft, drive) ? shaft.travel : 0
  const gap = goal - drive.offset
  const from = drive.offset
  const before = deckAt(shaft, from)
  if (!gap) drive.velocity = 0
  else {
    // Pick up speed gently and brake in time for the stop.
    const [pace, pull] = shaft.pool === undefined ? [platformSpeed, platformPull] : [basinSpeed, basinPull]
    const limit = Math.min(pace, Math.sqrt(2 * pull * Math.abs(gap)))
    drive.velocity = clamp(drive.velocity + Math.sign(gap) * pull, -limit, limit)
    const arrives = Math.abs(gap) <= Math.max(0.2, drive.velocity * Math.sign(gap))
    const next = arrives ? goal : drive.offset + drive.velocity
    const blocked = shaft.sideways
      ? inTheWay(level, state, shaft, from, next) || slipsUnder(state, shaft, from, next)
      : obstructed(level, state, shaft, before.top, shaft.top + next)
    if (blocked) drive.velocity = 0
    else drive.offset = next
  }
  const surface = { width: shaft.width, previous: before.top, grade: 0, oldGrade: 0, solid: true }
  const track = { ...surface, ...deckAt(shaft, drive.offset) }
  if (!shaft.sideways) return track
  const step = drive.offset - from
  return { ...track, before: { ...surface, ...before }, shift: () => step }
}

// Air from a fan. The jet slows down with height, and the push follows the square of
// the wind speed past the body, so a rider settles where the push equals the weight.
const hoverWind = 3
// A fan without a channel always runs. The switch of its channel stops it, or starts one that stood still.
export const fanRuns = ({ channel, running = true }, active) =>
  channel === undefined || !(active & (1 << channel)) === running
const spinUp = 1 / 45
function turnFan(fan, drive, active) {
  const goal = Number(fanRuns(fan, active))
  drive.power += clamp(goal - drive.power, -spinUp, spinUp)
  drive.turn = (drive.turn + 0.35 * drive.power) % (2 * Math.PI)
}
const windPast = (reach, distance, ticks) => {
  const share = Math.max(0, distance) / reach
  const gust = 1 + 0.025 * Math.sin(ticks * 0.047) + 0.015 * Math.sin(ticks * 0.113)
  return hoverWind * gust * Math.max(0, 1 + 0.8 * (1 - share ** 3))
}
export const windAt = ({ top, reach }, feet, ticks) => windPast(reach, top - feet, ticks)
export function updraft(level, state, body, reach, feet, gravity) {
  let push = 0
  for (const [index, fan] of (level.fans || []).entries()) {
    if (fan.facing) continue
    const right = fan.left + fan.width
    if (feet > fan.top + 0.01 || body.left + reach <= fan.left || body.left - reach >= right) continue
    const beneath = (top, bottom) => top >= feet - 0.01 && bottom < fan.top
    const sheltered =
      around(level, body.left).floors.some(
        (floor) => covers(floor, body.left) && beneath(floor.top, floor.top + floor.depth),
      ) ||
      (level.platforms || []).some((shaft, order) => {
        const { left, top } = deckAt(shaft, state.platforms?.[order]?.offset || 0)
        return covers({ left, width: shaft.width }, body.left) && beneath(top, top + platformDepth)
      }) ||
      state.crates.some(
        (box) => box !== body && Math.abs(box.left - body.left) < 23 + reach && box.top - 46 >= feet - 0.01,
      )
    if (sheltered) continue
    const exposed = (Math.min(right, body.left + reach) - Math.max(fan.left, body.left - reach)) / (2 * reach)
    const wind = windAt(fan, feet, state.ticks) * state.fans[index].power
    // Still air above the jet does not slow anyone down.
    if (!wind) continue
    const flow = wind + body.velocity
    push += (exposed * gravity * flow * Math.abs(flow)) / hoverWind ** 2
  }
  return push
}

// What stands in the way at one height, as spans from left to right: stone, closed gates, platforms, crates.
export function barriers(level, state, height, body) {
  const spans = []
  function add(left, right, top, bottom) {
    if (top < height && bottom > height) spans.push([left, right])
  }
  for (const { left, top, width, depth } of level.floors) add(left, left + width, top, top + depth)
  for (const { left, top, width, end, ceiling } of level.ramps || []) {
    const crossing = left + (width * (height - top)) / (end - top)
    const onLeft = end > top !== !!ceiling
    add(onLeft ? left : crossing, onLeft ? crossing : left + width, Math.min(top, end), Math.max(top, end))
  }
  for (const [index, shaft] of (level.platforms || []).entries()) {
    const { left, top } = deckAt(shaft, state.platforms?.[index]?.offset || 0)
    add(left, left + shaft.width, top, top + platformDepth)
  }
  for (const box of state.crates) if (box !== body) add(box.left - 23, box.left + 23, box.top - 46, box.top)
  for (const [index, gate] of level.gates.entries()) {
    add(...gateSides(gate, state.gates[index]), ...gateEdges(gate, state.gates[index]))
    if (!gate.turns || state.gates[index] < 1) continue
    const { left, top, width, grade } = turnedDeck(gate)
    add(left, left + width, top + Math.min(0, grade * width), top + platformDepth)
  }
  return spans
}

// Air from a fan in a wall, as its speed past a body standing in the way: positive blows to the right.
// `top` is the upper edge of such a fan and `width` its opening. Within `reach` nobody
// whose whole body stands in the opening can walk against it.
export function sidewind(level, state, body, feet, tall) {
  let total = 0
  const middle = feet - tall / 2
  for (const [index, fan] of (level.fans || []).entries()) {
    const { power } = state.fans[index]
    const distance = (body.left - fan.left) * fan.facing
    if (!fan.facing || !power || distance <= 0) continue
    const inside = Math.min(fan.top + fan.width, feet) - Math.max(fan.top, feet - tall)
    if (inside <= 0) continue
    const from = Math.min(fan.left, body.left)
    const to = Math.max(fan.left, body.left)
    // The wall of the fan may reach past its mouth by a rounding error.
    if (barriers(level, state, middle, body).some(([left, right]) => left < to - 0.01 && right > from + 0.01))
      continue
    total += (fan.facing * power * windPast(fan.reach, distance, state.ticks) * inside) / tall
  }
  return total
}

// A chain with a bar that is pinned to its end by the middle. The chain swings to and fro, and the
// bar turns freely round the pin: any weight beside the middle tips it over, farther and farther.
// Positive angles swing the chain to the right. A positive tilt lowers the right end of the bar.
// A bar of the usual length weighs 1.8 players. A longer one weighs more, so that a step beside the middle does
// not throw it over at once, and once it turns it runs on for longer.
const longer = ({ width }) => Math.max(1, width / 115)
const massOf = (chain) => 1.8 * longer(chain)
const swingLimit = 0.62
const spinLimit = 0.06
// A bar steeper than this gives no foothold.
const steepBar = 1.13
// Level, the bar holds the feet. The grip fades with every degree, until from here on it is a slide.
const slipperyBar = 0.12
// The pin rubs a little: it brings a turning bar to rest wherever it happens to be.
const pinDrag = 0.00002
// The part of a landing beside the middle that sets the bar turning.
const landingShare = 0.8
// The pin sits in the middle of the board, so that turned over it is the same board.
export const boardHalf = 10
export const swingPin = ({ center, top, drop }, angle) => ({
  left: center + (drop + boardHalf) * Math.sin(angle),
  top: top + (drop + boardHalf) * Math.cos(angle),
})
export function swingBar(chain, angle, tilt = 0) {
  const pin = swingPin(chain, angle)
  const width = chain.width * Math.cos(tilt)
  const grade = Math.tan(tilt)
  return {
    left: pin.left + boardHalf * Math.sin(tilt) - width / 2,
    top: pin.top - boardHalf * Math.cos(tilt) - (width / 2) * grade,
    width,
    grade,
  }
}
const footing = (tilt) => Math.abs(tilt) < steepBar
// A swing may have a limit. Its bar turns no farther than that, like the plank of a seesaw.
function holdBar({ limit }, drive) {
  if (!limit || Math.abs(drive.tilt) < limit) return
  drive.tilt = clamp(drive.tilt, -limit, limit)
  if (drive.spin * drive.tilt > 0) drive.spin = 0
}
function moveSwing(level, state, index, gravity) {
  const chain = level.swings[index]
  const drive = state.swings[index]
  const { width } = chain
  const drop = chain.drop + boardHalf
  const barMass = massOf(chain)
  // A server that is still running the previous release sends no tilt.
  drive.tilt ??= drive.spin = 0
  const before = swingBar(chain, drive.angle, drive.tilt)
  const pin = swingPin(chain, drive.angle)
  const middle = before.left + before.width / 2
  const loads = footing(drive.tilt) ? loadsOn(state, before) : []
  let mass = barMass
  let inertia = (barMass * width ** 2) / 12
  let torque = 0
  let turn = 0
  for (const load of loads) {
    const across = load.x - pin.left
    mass += load.mass
    inertia += load.mass * (((load.x - middle) / Math.cos(drive.tilt)) ** 2 + boardHalf ** 2)
    torque += load.mass * gravity * across
    turn += (load.impact || 0) * across * landingShare
  }
  let push = 0
  state.players.forEach((actor, role) => {
    const riding =
      loads.length > 0 &&
      actor.grounded &&
      covers(before, actor.left) &&
      Math.abs(actor.top - along(before, actor.left)) < 0.01
    // Feet that speed the rider up, or slip down the bar, push the chain the other way.
    if (riding) push -= actor.horizontal - (drive.gait[role] ?? actor.horizontal)
    drive.gait[role] = riding ? actor.horizontal : null
  })
  drive.velocity = clamp(
    (drive.velocity -
      (gravity * Math.sin(drive.angle)) / drop +
      (push * Math.cos(drive.angle)) / (mass * drop)) *
      0.996,
    -0.03,
    0.03,
  )
  drive.spin = clamp((drive.spin + (torque + turn) / inertia) * 0.998, -spinLimit, spinLimit)
  const drag = pinDrag / Math.sqrt(longer(chain))
  drive.spin -= clamp(drive.spin, -drag, drag)
  const { tilt } = drive
  stopAtEnds(drive, 'angle', swingLimit)
  drive.tilt += drive.spin
  holdBar(chain, drive)
  // Upside down it is the same bar.
  const flipped = Math.abs(drive.tilt) > Math.PI / 2
  if (flipped) drive.tilt -= Math.sign(drive.tilt) * Math.PI
  if (!footing(drive.tilt) || flipped) return null
  const after = swingBar(chain, drive.angle, drive.tilt)
  return {
    ...after,
    previous: before.top,
    oldGrade: before.grade,
    before,
    slick: 1 - Math.max(0, 1 - Math.abs(tilt) / slipperyBar) ** 2,
    // The spot under the feet turns with the bar.
    shift: (x) => after.left + after.width / 2 + ((x - middle) * Math.cos(drive.tilt)) / Math.cos(tilt) - x,
    drive,
  }
}

// The spot of a line that is nearest to a point, both given as [left, top].
function nearest([left, top], [from, to]) {
  const across = to[0] - from[0]
  const down = to[1] - from[1]
  const length = across ** 2 + down ** 2
  const share = length ? clamp(((left - from[0]) * across + (top - from[1]) * down) / length, 0, 1) : 0
  return [from[0] + share * across, from[1] + share * down]
}
// Where the middle lines of a body and a board come closest: one of the four ends is always involved.
function closest(body, board) {
  const pairs = [
    ...body.map((point) => [point, nearest(point, board)]),
    ...board.map((point) => [nearest(point, body), point]),
  ]
  const apart = ([first, second]) => Math.hypot(first[0] - second[0], first[1] - second[1])
  return pairs.reduce((best, pair) => (apart(pair) < apart(best) ? pair : best))
}
// How deep a body sinks into the plank of a turning gate, and the way out of it. Null where they do not meet.
export function meetPlank(gate, amount, { left, top }, radius, tall) {
  const spine = [
    [left, top - radius],
    [left, top - tall + radius],
  ]
  const [near, spot] = closest(spine, plankEnds(gate, amount))
  const apart = Math.hypot(near[0] - spot[0], near[1] - spot[1])
  const depth = radius + plankHalf - apart
  if (depth <= 0.01 || !apart) return null
  return { depth, across: (near[0] - spot[0]) / apart, up: (near[1] - spot[1]) / apart }
}
// The board of a swing is solid all round. Whoever is not standing on it gets pushed out of it, slides
// down its side and turns it in return. Bodies are rounded: a middle line with a radius around it.
export function meetBoards(level, state, body, { radius, tall, fits }) {
  for (const [index, chain] of (level.swings || []).entries()) {
    const drive = state.swings[index]
    const { angle, tilt } = drive
    const pin = swingPin(chain, angle)
    const reach = chain.width / 2 - boardHalf
    const across = Math.abs(body.left - pin.left)
    if (across > chain.width / 2 + radius || Math.abs(body.top - pin.top) > chain.width / 2 + 83) continue
    const bar = swingBar(chain, angle, tilt)
    if (footing(tilt) && covers(bar, body.left) && body.top <= along(bar, body.left) + 0.01) continue
    const spine = [
      [body.left, body.top - radius],
      [body.left, body.top - tall + radius],
    ]
    const board = [-reach, reach].map((spot) => [
      pin.left + spot * Math.cos(tilt),
      pin.top + spot * Math.sin(tilt),
    ])
    const [near, spot] = closest(spine, board)
    const apart = Math.hypot(near[0] - spot[0], near[1] - spot[1])
    const depth = radius + boardHalf - apart
    if (depth <= 0 || !apart) continue
    const normal = [(near[0] - spot[0]) / apart, (near[1] - spot[1]) / apart]
    const arm = [spot[0] + boardHalf * normal[0] - pin.left, spot[1] + boardHalf * normal[1] - pin.top]
    const length = chain.drop + boardHalf
    const swing = [Math.cos(angle), -Math.sin(angle)]
    const barMass = massOf(chain)
    const inertia = (barMass * chain.width ** 2) / 12
    const lever = arm[0] * normal[1] - arm[1] * normal[0]
    const pull = swing[0] * normal[0] + swing[1] * normal[1]
    const closing =
      body.horizontal * normal[0] +
      body.velocity * normal[1] -
      drive.spin * lever -
      drive.velocity * length * pull
    if (closing < 0) {
      const impulse = -closing / (1 + lever ** 2 / inertia + pull ** 2 / barMass)
      body.horizontal += impulse * normal[0]
      body.velocity += impulse * normal[1]
      drive.spin = clamp(drive.spin - (impulse * lever) / inertia, -spinLimit, spinLimit)
      drive.velocity = clamp(drive.velocity - (impulse * pull) / (barMass * length), -0.03, 0.03)
    }
    // Out of the board little by little, never into stone. There the board gives way instead.
    const move = Math.min(depth, 3.5)
    const free = [
      [normal[0], normal[1]],
      [normal[0], 0],
      [0, normal[1]],
    ].find(([across, down]) => fits(body.left + move * across, body.top + move * down))
    if (free) {
      body.left += move * free[0]
      body.top += move * free[1]
    } else {
      drive.tilt -= Math.sign(lever) * 0.03
      holdBar(chain, drive)
      drive.spin = 0
    }
    // Firm enough under the feet for a jump.
    if (normal[1] < -0.3 && body.grace !== undefined && body.velocity > -1) body.grace = 6
  }
}

function stopAtEnds(device, key, limit, least = -limit) {
  const next = device[key] + device.velocity
  device[key] = clamp(next, least, limit)
  if (next >= limit || next <= least) device.velocity = 0
}

// How far each basket can sink. Stone that stands under it holds it up, but neither the ground it settles
// into nor a wall whose edge it brushes does.
function pulleyEnds(level, pulley) {
  const { centers, width, travel } = pulley
  const [left, right] = centers.map((center, side) => {
    const [highest, lowest] = (side ? [travel, -travel] : [-travel, travel]).map(
      (end) => basketTop(pulley, side, end) + platformDepth,
    )
    const stones = level.floors
      .filter(
        (floor) =>
          Math.min(center + width / 2, floor.left + floor.width) - Math.max(center - width / 2, floor.left) >
            width / 4 &&
          floor.top >= highest &&
          floor.top < lowest - platformDepth,
      )
      .map((floor) => lowest - floor.top)
    return travel - Math.max(0, ...stones)
  })
  return [left, -right]
}

// A basket on its way down comes to rest on whoever is below it, and one on its way up when it has
// lifted somebody against stone.
function restOnHeads(level, state, decks, drive, before) {
  const sinks = drive.travel - before
  if (!sinks) return
  const [sinking, rising] = sinks > 0 ? decks : [...decks].reverse()
  const underside = sinking.previous + platformDepth
  const bodies = bodiesOf(state)
  const rooms = [
    ...bodies
      .filter(({ left, reach }) => covers(sinking, left, reach - 0.01))
      .map(({ feet, height }) => feet - height - underside),
    ...bodies
      .filter(({ left, feet, reach }) => covers(rising, left, reach - 0.01) && feet <= rising.previous + 0.01)
      .map(({ left, feet, height, reach }) => {
        const roof = stoneAbove(level, left, reach, feet - height)
        return rising.previous - height - roof
      }),
  ].filter((room) => room > -0.03 && room < Math.abs(sinks))
  if (!rooms.length) return
  drive.travel = before + Math.sign(sinks) * Math.max(0, Math.min(...rooms))
  drive.velocity = 0
}

// The right basket may hang at another height than the left one.
export const basketTop = ({ top, offset = 0 }, side, travel) => (side ? top + offset - travel : top + travel)

// Whether the plank of a seesaw passes above a head, over the whole width of the body.
export const passesOver = (plank, left, reach, head, slack = 0.02) =>
  [left - reach, left + reach].every((edge) => along(plank, edge) + platformDepth <= head + slack)
// The lowest stone over a head, which nobody can be lifted through. A slanted end that only the edge of
// the body meets pushes it aside, out from under the stone behind it.
const brush = 4
function stoneAbove(level, left, reach, head) {
  const { floors } = around(level, left)
  const over = (part, margin = 0.01) =>
    left + reach > part.left + margin && left - reach < part.left + part.width - margin
  const slants = ceilings(around(level, left)).filter((ramp) => over(ramp))
  const eased = (floor) =>
    slants.some(
      (ramp) => !covers(ramp, left) && Math.abs(Math.min(ramp.top, ramp.end) - floor.top - floor.depth) < 1,
    )
  return Math.max(
    ...[
      -Infinity,
      ...floors
        .filter((floor) => over(floor, eased(floor) ? brush : 0.01))
        .map((floor) => floor.top + floor.depth),
      ...slants
        .filter((ramp) => covers(ramp, left) || over(ramp, brush))
        .map((ramp) => rampUnderside(ramp, left, reach)),
    ].filter((underside) => underside <= head + 0.02),
  )
}
// How far a plank can turn before it comes to rest on somebody below it or presses a rider against stone.
function restingAngles(level, state, plank, { center, top, limit }) {
  let [lowest, highest] = [-limit, limit]
  for (const { left, feet, height, reach } of bodiesOf(state)) {
    const head = feet - height
    const lever = clamp(left - center, -plank.width / 2, plank.width / 2)
    if (lever && covers(plank, left, reach - 0.01) && feet <= along(plank, left) + 0.02) {
      const angle = Math.atan((stoneAbove(level, left, reach, head) + height - top) / lever)
      if (lever > 0) lowest = Math.max(lowest, angle)
      else highest = Math.min(highest, angle)
    }
    if (!covers(plank, left, reach) || !passesOver(plank, left, reach, head, 1)) continue
    for (const edge of [left - reach, left + reach]) {
      const arm = clamp(edge - center, -plank.width / 2, plank.width / 2)
      const angle = Math.atan((head - platformDepth - top) / arm)
      if (arm > 0) highest = Math.min(highest, angle)
      if (arm < 0) lowest = Math.max(lowest, angle)
    }
  }
  return [lowest, highest]
}

// The slopes and ramps as tracks. They never move.
export function fixedTracks(level) {
  const tracks = (level.slopes || []).map(({ left, top, width, end }) => {
    const grade = (end - top) / width
    return { left, top, width, grade, previous: top, oldGrade: grade, fixed: true, slick: true, ice: true }
  })
  for (const ramp of level.ramps || []) {
    const { left, top, width, end } = ramp
    const grade = (end - top) / width
    if (!ramp.ceiling)
      tracks.push({
        left,
        top,
        width,
        grade,
        previous: top,
        oldGrade: grade,
        fixed: true,
        slick: !!grade,
        stone: ramp,
      })
  }
  return tracks
}
export const moveMachines = (level, state, gravity) => [
  ...fixedTracks(level),
  ...moveParts(level, state, gravity),
]
// Moves every machine by one tick and returns the tracks of those that carry somebody.
export function moveParts(level, state, gravity) {
  // A server that is still running the previous release sends no fans.
  state.fans ||= mechanisms(level).fans
  level.fans?.forEach((fan, index) => turnFan(fan, state.fans[index], state.active))
  const tracks = []
  for (const [index, shaft] of (level.platforms || []).entries())
    tracks.push(movePlatform(level, state, shaft, state.platforms[index]))
  for (const [index, gate] of level.gates.entries()) {
    if (!gate.turns || state.gates[index] < 1) continue
    const deck = turnedDeck(gate)
    tracks.push({ ...deck, previous: deck.top, oldGrade: deck.grade, slick: !!deck.grade, solid: true })
  }
  state.swings.forEach((drive, index) => {
    const bar = moveSwing(level, state, index, gravity)
    if (bar) tracks.push(bar)
  })
  state.pulleys.forEach((drive, index) => {
    const { centers, width, ratchet } = level.pulleys[index]
    const decks = centers.map((x, side) => {
      const previous = basketTop(level.pulleys[index], side, drive.travel)
      const shape = { left: x - width / 2, width, previous, top: previous, grade: 0, oldGrade: 0 }
      return { ...shape, solid: true, basket: true }
    })
    drive.loads = decks.map((deck) => loadsOn(state, deck, level).reduce((n, load) => n + load.mass, 0))
    const [a, b] = drive.loads
    // Two identical baskets each have half a unit of inertia. No drag on the chain.
    // A ratchet only lets the right basket up, and only while something is in it. Once the chain runs
    // it does not slow down, so whatever leaves the left basket on the way strands nobody.
    if (b || !ratchet) {
      const slowest = ratchet ? drive.velocity : -2.8
      drive.velocity = clamp(drive.velocity + (gravity * (a - b)) / (a + b + 1), slowest, 2.8)
      const before = drive.travel
      stopAtEnds(drive, 'travel', ...pulleyEnds(level, level.pulleys[index]))
      restOnHeads(level, state, decks, drive, before)
    }
    decks.forEach((deck, side) => {
      deck.top = basketTop(level.pulleys[index], side, drive.travel)
      tracks.push(deck)
    })
  })
  state.seesaws.forEach((beam, index) => {
    const { center, top, width, limit, bias = 0 } = level.seesaws[index]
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
    // One end can be heavier, like a player who always stands that far from the middle.
    beam.torque = bias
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
    const [lowest, highest] = restingAngles(level, state, plank, level.seesaws[index])
    const next = beam.angle + beam.velocity
    // It never springs back from whoever moves up against it.
    beam.angle = clamp(next, Math.min(lowest, beam.angle), Math.max(highest, beam.angle))
    if (beam.angle !== next || Math.abs(next) === limit) beam.velocity = 0
    plank.release = incoming - beam.velocity
    plank.grade = Math.tan(beam.angle)
    plank.top = top - arm * plank.grade
    tracks.push(plank)
  })
  return tracks
}

// A handle against its stop leans over like a short slope. Whoever comes from its foot walks up along it.
const handleFoot = 14
const handleTip = 26
export const handleRise = 35
// Whether stone leaves room for a body here. The middle of the foot carries the weight on a ramp.
function roomFor(level, left, feet, step = 3) {
  const head = feet - actorHeight
  const beside = (from, span) => from < left + actorRadius && from + span > left - actorRadius
  const between = (top, bottom) => top < feet - 0.01 && bottom > head + 0.01
  if (left < 16 || left > 1200 - 16) return false
  const { floors, ramps } = around(level, left)
  if (floors.some((floor) => beside(floor.left, floor.width) && between(floor.top, floor.top + floor.depth)))
    return false
  return !(ramps || []).some((ramp) => {
    const { top, end } = ramp
    if (!beside(ramp.left, ramp.width)) return false
    if (ramp.ceiling) return between(Math.min(top, end), rampUnderside(ramp, left, actorRadius))
    const base = Math.max(top, end)
    if (base < feet - actorRadius) return between(Math.min(top, end), base)
    return covers(ramp, left) && top + ((end - top) * (left - ramp.left)) / ramp.width < feet - step
  })
}
// Under a low ceiling, or with a wall right behind the tip, nobody could get over the handle.
// There everyone walks past it, so it can still be reached from its far side.
export function climbable(level, { left, top }, lean) {
  const spots = [0, 0.25, 0.5, 0.75, 1].map((part) => [part * (handleFoot + handleTip) - handleFoot, part])
  return (
    spots.every(([across, part]) => roomFor(level, left + lean * across, top - part * handleRise)) &&
    roomFor(level, left + lean * (handleTip + 2), top, 10)
  )
}
export function handles(level, state) {
  return level.pads.flatMap((pad, index) => {
    // Until the catch lets go it still lies on its old side, for everyone but the one who pushes it.
    const held = state.leverTicks[index] < leverCatch
    const lean = held ? -state.levers[index] : state.levers[index]
    if (!pad.lever || (!held && state.leverTicks[index] < leverStrike) || !climbable(level, pad, lean))
      return []
    const left = pad.left - (lean > 0 ? handleFoot : handleTip)
    const width = handleFoot + handleTip
    const top = lean > 0 ? pad.top : pad.top - handleRise
    const grade = (-lean * handleRise) / width
    return [
      {
        left,
        top,
        width,
        grade,
        previous: top,
        oldGrade: grade,
        fixed: true,
        slick: true,
        foot: pad.top,
        pusher: held ? state.drivers[index] : -1,
      },
    ]
  })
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
