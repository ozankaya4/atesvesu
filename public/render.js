import { puppet, dressing } from './puppet/puppet.js'
import { between, blank, smooth } from './scene/basics.js'
import { grid, clearBench, glow } from './scene/leather.js'
import { paintOnReturn, isEmptied } from './scene/renew.js'
import { sign } from './scene/signs.js'
import { sceneWidth, sceneHeight, basinDepth } from './scene/outline.js'
import { paintScreen, cutStage, cutPlain, soften, hourOf, branchOf, layScenery } from './scene/stage.js'
import { scenery } from './scenery/scenery.js'
import { silkBehind, silkBefore, silkLight, splash, wake } from './scene/silk.js'
import { wind, calm } from './scene/wind.js'
import { exertion, bumped, marker, dust, defeat, lastLight } from './scene/effects.js'
import {
  metal,
  gate,
  mouth,
  sill,
  track,
  cords,
  drowned,
  tassels,
  platform,
  basin,
  button,
  lever,
  crate,
  crateLight,
  ball,
  trestle,
  seesaw,
  swing,
  pulley,
  pan,
  door,
  doorLight,
  doorTall,
  gem,
  taken,
  fan,
  facing,
  ice,
  lift,
  liftCords,
} from './scene/props.js'
import { platformDepth, boardHalf, deckAt, deckRuns, poolsAt } from './machines.js'
import { liftTop, plateEdge, plateHeight } from './physics.js'
import { crateHalf, crateIn, waders } from './wading.js'

export { metal }
const canvas = document.querySelector('#game')
const brush = canvas.getContext('2d')
function measure() {
  canvas.width = sceneWidth * grid.density
  canvas.height = sceneHeight * grid.density
}
measure()

// A pool at the foot of the level that the board of a swing dips into while it turns has no bottom in sight.
const isDeep = (level, spot) =>
  spot.top > 640 &&
  !!level.swings?.some(
    ({ center, top, drop, width }) =>
      top + drop + width / 2 > spot.top && center > spot.left && center < spot.left + spot.width,
  )
const deepened = (level, spot) =>
  isDeep(level, spot) ? { ...spot, depth: sceneHeight + 12 - spot.top } : { ...spot, depth: basinDepth }

// The lit cloth with what stands far behind it is the same for every level of a branch.
let view = {}
function viewOf(branch, hour) {
  if (view.branch === branch) return view.picture
  if (view.picture) view.picture.width = 0
  const picture = blank(sceneWidth * grid.density, sceneHeight * grid.density)
  const pen = picture.getContext('2d')
  pen.scale(grid.density, grid.density)
  paintScreen(pen, grid.density, hour)
  layScenery(pen, scenery(branch, hour))
  view = { branch, picture }
  return picture
}
// How far the stone leaves room for the doors. Both of a level have the same size.
function doorSize(level, inside) {
  const free = level.exits.map(({ left, top }) => {
    const most = Math.min(doorTall, top - 3)
    let height = 40
    while (height < most && ![-12, 0, 12].some((aside) => inside(left + aside, top - height))) height++
    return height
  })
  return Math.min(...free) / doorTall
}
// Everything of a level that never moves, painted once: the light on the cloth with the soft shadow of the stone,
// and the sheet of leather that is the stone. It takes a few steps, so that a page can go on between them.
function* cutting(level, content, rough) {
  const hour = hourOf(level.id)
  const pools = level.pools.map((spot) => deepened(level, spot))
  const back = () => viewOf(branchOf(level.id), hour)
  back()
  yield
  const { sheet, inside } = rough
    ? cutPlain(level, pools, grid.density)
    : yield* cutStage(level, pools, grid.density, hour)
  yield
  const shade = soften(sheet, 3)
  yield
  const cloth = blank(sceneWidth * grid.density, sceneHeight * grid.density)
  const pen = cloth.getContext('2d')
  pen.drawImage(back(), 0, 0)
  const bare = blank(sceneWidth, sceneHeight)
  bare.getContext('2d').drawImage(back(), 0, 0, sceneWidth, sceneHeight)
  pen.scale(grid.density, grid.density)
  for (const spot of pools) silkLight(pen, spot)
  pen.globalAlpha = hour.penumbra
  pen.drawImage(shade, 0, 0, sceneWidth, sceneHeight)
  yield
  const knife = sheet.getContext('2d')
  knife.setTransform(grid.density, 0, 0, grid.density, 0, 0)
  for (const shaft of level.platforms || []) cords(knife, level, shaft, inside)
  for (const spot of level.lifts || []) liftCords(knife, spot)
  for (const spec of level.gates) {
    track(knife, spec)
    mouth(knife, level, spec, inside)
  }
  for (const slope of level.slopes || []) ice(knife, slope)
  for (const spot of level.seesaws || []) trestle(knife, level, spot)
  for (const role of [0, 1]) {
    yield* dressing(role, grid.density)
    sign(role)
    yield
  }
  // A gate that hangs in the air has no sill.
  const sills = level.gates.map(({ left, top }) => inside(left, top + 4))
  const wet = (level.platforms || []).map((shaft) => shaft.pool === undefined && drowned(level, shaft))
  const doors = doorSize(level, inside)
  return { content, rough, pools, cloth, bare, shade, sheet, sills, wet, doors }
}
function finish(steps) {
  for (;;) {
    const { done, value } = steps.next()
    if (done) return value
  }
}
const release = (scene) => {
  for (const name of ['cloth', 'bare', 'shade', 'sheet'])
    if (scene?.[name]) scene[name].width = scene[name].height = 0
}

// The scene on show, the object it was made from, and the one that is being cut for later.
let scene, cached, coming
let pools, cloth, bare, shade, sheet, sills, wet, doors
function change(next) {
  if (scene !== next) release(scene)
  scene = next
  ;({ pools, cloth, bare, shade, sheet, sills, wet, doors } = next)
  clearBench()
  calm()
}
// A restart online and every redraw of the editor bring a new object, which often holds the same level.
function follow(level, rough) {
  const content = JSON.stringify(level)
  if (scene?.content !== content || (scene.rough && !rough)) {
    const awaited = coming?.content === content && coming
    change(awaited ? awaited.scene || finish(awaited.steps) : finish(cutting(level, content, rough)))
    if (awaited) coming = null
  }
  cached = level
}
const later = window.requestIdleCallback || ((work) => requestAnimationFrame(() => setTimeout(work)))
// Cuts the sheet of a level while there is time for it, so that the level opens at once.
export function prepare(level) {
  sharpen()
  const content = JSON.stringify(level)
  if (scene?.content === content || coming?.content === content) return
  release(coming?.scene)
  const work = (coming = { content, steps: cutting(level, content) })
  const proceed = () => {
    if (coming !== work || work.scene) return
    // Small steps share one pause.
    const end = performance.now() + 5
    do {
      const { done, value } = work.steps.next()
      if (done) return (work.scene = value)
    } while (performance.now() < end)
    later(proceed)
  }
  later(proceed)
}
// Whatever is painted once is painted again after this.
function startAfresh() {
  release(coming?.scene)
  release(scene)
  scene = cached = coming = null
  if (view.picture) view.picture.width = 0
  view = {}
  clearBench()
}
// A level that is being played or cut for later stays as it is, unless a phone has really emptied its pictures.
paintOnReturn(() => {
  const awaited = coming && JSON.parse(coming.content)
  const pictures = [view.picture, scene?.sheet, coming?.scene?.sheet]
  if (pictures.some((picture) => picture && isEmptied(picture))) startAfresh()
  // Nobody knows which of its pictures a half cut level still has.
  else if (coming && !coming.scene) coming = null
  if (awaited) prepare(awaited)
})
// Without a graphics card a computer may be too slow for a very sharp scene. When the pictures of a level come later
// than those of a page at rest for three seconds, the next level is painted less sharp. A phone that saves power is
// slow at rest, too.
let sharpest = 8
const pace = { playing: false, last: 0, since: 0, frames: 0, slow: 0, rest: Infinity }
export function watchPace(now, playing) {
  const passed = now - pace.last
  pace.last = now
  if (playing !== pace.playing || passed > 200) return Object.assign(pace, { playing, since: now, frames: 0 })
  if (++pace.frames < 60) return
  const mean = (now - pace.since) / pace.frames
  Object.assign(pace, { since: now, frames: 0 })
  if (!playing) pace.rest = Math.min(pace.rest, mean)
  else if (mean < pace.rest * 1.25 || pace.rest === Infinity) pace.slow = 0
  else if (++pace.slow === 3) {
    pace.slow = 0
    sharpest = Math.max(4, grid.density * 4 - 2)
  }
}
// The scene becomes as sharp as this window can show it, held sideways: more would only cost memory and time. Too
// sharp by one step does no harm, so a bar of the browser that comes and goes changes nothing.
export function sharpen(slack = 1) {
  const [short, long] = [innerWidth, innerHeight].sort((one, other) => one - other)
  const pixels = Math.min(long, (short * sceneWidth) / sceneHeight) * devicePixelRatio
  const steps = Math.min(sharpest, Math.max(4, Math.ceil((pixels / sceneWidth) * 4)))
  const surplus = grid.density * 4 - steps
  if (surplus >= 0 && surplus <= slack) return
  grid.density = steps / 4
  measure()
  startAfresh()
}

const entry = ({ ticks, finishedAt }) =>
  finishedAt ? smooth(between((ticks - finishedAt - 10) / 26, 0, 1)) : 0

// The body turns onto a slope and off it again within a few frames instead of in one.
const leans = [0, 1].map(() => ({ angle: 0, time: 0 }))
function lean(actor, role, time) {
  const last = leans[role]
  const goal = Math.atan(actor.grade || 0) * 0.75
  const passed = time - last.time
  last.angle = passed < 0 || passed > 0.25 ? goal : goal + (last.angle - goal) * Math.exp(-passed * 18)
  last.time = time
  return last.angle
}
// The plate under the paws, or the knob of the lever that a paw pushes.
function contactPose(level, state, actor, role) {
  if (!actor.grounded) return null
  for (const [index, pad] of level.pads.entries()) {
    if (
      !pad.lever &&
      Math.abs(actor.left - pad.left) < plateEdge + 20 &&
      Math.abs(actor.top - pad.top) <= plateHeight + 0.01
    )
      return { plate: pad, depression: state.switches[index] }
    if (!pad.lever || state.drivers[index] !== role || !actor.shove) continue
    const angle = state.switches[index] * 0.85
    const reach = (pad.left - actor.left + 32 * Math.sin(angle)) * actor.face
    if (reach >= 9 && reach <= 38) return { grip: { x: reach, y: -7 - 32 * Math.cos(angle) } }
  }
  return null
}
const sinkers = waders()
function character(level, state, role, me, time, tilt) {
  const actor = state.players[role]
  const entering = entry(state)
  const contact = contactPose(level, state, actor, role)
  exertion(brush, actor, role, time, contact?.grip)
  brush.save()
  brush.translate(
    actor.left + (entering ? (level.exits[role].left - actor.left) * entering : 0),
    actor.top + actor.depth - 9 * entering,
  )
  const size = 1 - entering * 0.46
  brush.scale(size, size)
  brush.rotate(lean(actor, role, time) + tilt * 0.75)
  if (role === me && !state.finishedAt && !actor.bump) marker(brush, role, actor.top + actor.depth)
  if (actor.bump) bumped(brush, actor.bump / 11)
  whole(1 - entering * entering, (pen) => puppet(pen, actor, role, time, { contact, size: grid.density }))
  brush.restore()
}
// Whoever fades does it as one piece, so he is painted at full strength on a sheet of his own first.
const spare = document.createElement('canvas')
function whole(strength, paint) {
  if (strength >= 1) return paint(brush)
  spare.width = spare.height = 180 * grid.density
  const pen = spare.getContext('2d')
  pen.scale(grid.density, grid.density)
  pen.translate(90, 120)
  paint(pen)
  brush.globalAlpha = strength
  brush.drawImage(spare, -90, -120, 180, 180)
}
// Each of the two carries a light behind the cloth. It adds to the light of the lamp, so it can only make the cloth
// brighter, whatever the hour.
const halos = [
  ['#ffd98a', '#e0661a'],
  ['#c4ecf4', '#3a9ad6'],
]
function halo(state, role, time, effects) {
  const actor = state.players[role]
  const flicker = role ? 0.03 * Math.sin(time * 1.9) : 0.05 * Math.sin(time * 9) * Math.sin(time * 5.3)
  const left = state.dead === role ? Math.max(0, 1 - (time - effects.deathAt) / 0.5) : 1 - entry(state)
  if (!left) return
  // Side by side each of them lights the cloth on his own side, or the two colours would mix to a grey fog.
  const other = state.players[1 - role]
  const [across, down] = [actor.left - other.left, actor.top - other.top]
  const distance = Math.hypot(across, down)
  const push = Math.max(0, 30 - distance * 0.06) / Math.max(12, distance)
  brush.globalCompositeOperation = 'screen'
  glow(
    brush,
    actor.left + across * push,
    actor.top - 26 + down * push,
    Math.min(230, 105 + distance * 0.55),
    ...halos[role],
    0.78 * (1 + flicker) * left,
  )
  brush.globalCompositeOperation = 'source-over'
}

// Where the board of a swing turns through a shallow pool, its lower end goes behind the stone around it.
function throughBasin(level, { center, top, drop: length, width }) {
  const spot = pools.find(
    (pool) =>
      pool.depth === basinDepth &&
      pool.left < center &&
      center < pool.left + pool.width &&
      pool.top > top + length &&
      top + length + 2 * boardHalf + width / 2 > pool.top + basinDepth,
  )
  if (!spot) return
  brush.beginPath()
  brush.rect(0, 0, sceneWidth, spot.top)
  brush.rect(spot.left, spot.top, spot.width, basinDepth)
  brush.clip()
}
// The pool of a sliding basin, as far as no stone covers it. The strips themselves move with the basin.
const riding = (shaft, offset) => ({
  ...deckAt(shaft, offset),
  left: deckAt(shaft, offset).left + 5,
  width: shaft.width - 10,
  depth: platformDepth - 5,
  role: shaft.pool,
})
function inBasin({ left, width, top }, paint) {
  if (width < 1) return
  brush.save()
  brush.beginPath()
  brush.rect(left, top - 34, width, platformDepth + 40)
  brush.clip()
  paint()
  brush.restore()
}

// A basket that hangs over a pool can sink into it, but one has to see it there.
const overPool = (level, { centers, width }, side) =>
  level.pools.some((pool) => {
    const edge = centers[side] - width / 2
    return pool.left < edge + width && pool.left + pool.width > edge
  })
function pans(level, state, wet) {
  state.pulleys.forEach(({ travel, loads }, index) => {
    for (const side of [0, 1])
      if (overPool(level, level.pulleys[index], side) === wet)
        pan(brush, level.pulleys[index], side, travel, loads[side])
  })
}
const shownOf = (box, ticks) => (box.returned ? Math.min(1, (ticks - box.returned) / 24) : 1)
function machines(level, state, sunk) {
  state.seesaws.forEach(({ angle }, index) => seesaw(brush, level.seesaws[index], angle))
  level.swings?.forEach((hanger, index) => {
    const { angle, tilt = 0 } = state.swings[index]
    swing(brush, hanger, angle, tilt, () => throughBasin(level, hanger))
  })
  state.pulleys.forEach(({ travel }, index) => pulley(brush, level, level.pulleys[index], travel))
  pans(level, state, false)
  level.gates.forEach((spec, index) => {
    if (spec.turns || spec.slides) gate(brush, level, spec, state.gates[index])
    else if (sills[index]) sill(brush, spec, state.gates[index])
  })
  level.pads.forEach((pad, index) => {
    if (!pad.lever) button(brush, level, pad, state.switches[index], !!(state.active & (1 << pad.channel)))
  })
  state.crates.forEach((box, index) => {
    crate(brush, box, box.top - box.rise, sunk[index].tilt, shownOf(box, state.ticks))
  })
  level.platforms?.forEach((shaft, index) => {
    if (shaft.pool === undefined)
      platform(brush, shaft, state.platforms[index].offset, deckRuns(shaft, state))
  })
  for (const spot of level.lifts || []) lift(brush, spot, liftTop(spot.top, state.ticks))
}

const blowing = (state, index) => state.fans?.[index] || { power: 1, turn: 0 }
// Everyone who is in a pool, or on a crate in it, where the picture shows them.
const lowered = (bodies, sunk) =>
  bodies?.map((body, index) => {
    const { fall, shift } = sunk[index]
    return fall || shift ? { ...body, left: body.left + shift, top: body.top + fall } : body
  })
function play(level, game, me, time, effects) {
  const waters = poolsAt(level, game)
  const sunk = sinkers(level, game, time)
  const state = {
    ...game,
    crates: lowered(game.crates, sunk.crates),
    players: lowered(game.players, sunk.players),
    balls: lowered(game.balls, sunk.balls),
  }
  brush.drawImage(cloth, 0, 0, sceneWidth, sceneHeight)
  for (const role of [0, 1]) halo(state, role, time, effects)
  // All light lies on the cloth, behind the black hide.
  level.exits.forEach((spot, role) => {
    if (state.players[role].door) doorLight(brush, spot, role, state.players[role].door, doors)
  })
  // A crate that is back on its hatch fades in within a glow of the colour of the lever.
  for (const box of state.crates) {
    const shown = shownOf(box, state.ticks)
    if (shown < 1) crateLight(brush, box, shown)
  }
  if (state.dead >= 0) lastLight(brush, state.players[state.dead], state.dead, time - effects.deathAt)
  const troughs = (level.platforms || []).flatMap((shaft, index) =>
    shaft.pool === undefined ? [] : [{ shaft, offset: state.platforms[index].offset }],
  )
  troughs.forEach((trough, index) => {
    trough.shown = waters[pools.length + index]
    if (trough.shown.width > 1) silkLight(brush, trough.shown)
  })
  // These run behind the leather, so the stone hides them and their colours shine through its openings.
  level.fans?.forEach((spot, index) =>
    facing(brush, spot, () => wind(brush, level, state, spot, index, time, blowing(state, index).power)),
  )
  level.gates.forEach((spec, index) => {
    if (!spec.turns && !spec.slides) gate(brush, level, spec, state.gates[index])
  })
  for (const treasure of effects.taken || []) taken(brush, treasure, time)
  brush.drawImage(sheet, 0, 0, sceneWidth, sceneHeight)
  for (const spot of pools) silkBehind(brush, spot, time)
  for (const { shaft, offset, shown } of troughs)
    inBasin(shown, () => {
      basin(brush, shaft, offset)
      silkBehind(brush, riding(shaft, offset), time)
    })
  level.exits.forEach((spot, role) => door(brush, spot, role, state.players[role].door, doors))
  level.fans?.forEach((spot, index) =>
    facing(brush, spot, () =>
      fan(brush, spot, spot.channel === undefined ? time * 21 : blowing(state, index).turn),
    ),
  )
  machines(level, state, sunk.crates)
  level.pads.forEach((pad, index) => {
    if (pad.lever)
      lever(
        brush,
        pad,
        state.switches[index],
        state.leverTicks[index],
        !!(state.latches & (1 << pad.channel)),
      )
  })
  level.gems.forEach((spot, index) => {
    if (!(state.found & (1 << index))) gem(brush, spot, time)
  })
  for (const role of me === null ? [0, 1] : [1 - me, me])
    if (state.dead !== role) character(level, state, role, me, time, sunk.players[role].tilt)
  // In front of the characters, or a pushing snout would cover the ball.
  for (const stone of state.balls || []) ball(brush, stone)
  if (state.dead >= 0)
    defeat(brush, state.players[state.dead], state.dead, time - effects.deathAt, time, (actor, strength) =>
      whole(strength, (pen) => puppet(pen, actor, state.dead, time, { dying: true, size: grid.density })),
    )
  // The strip nearest to the cloth covers the shins of whoever wades.
  for (const spot of pools) silkBefore(brush, spot, time)
  for (const { shaft, offset, shown } of troughs)
    inBasin(shown, () => silkBefore(brush, riding(shaft, offset), time))
  pans(level, state, true)
  level.platforms?.forEach((shaft, index) => {
    if (wet[index]) tassels(brush, shaft, state.platforms[index].offset)
  })
  for (const actor of state.players)
    if (actor.pool >= 0 && actor.depth > 0) wake(brush, waters[actor.pool], actor, time)
  state.crates.forEach((box, index) => {
    const pool = waters[crateIn(waters, game.crates[index])]
    if (pool) wake(brush, pool, { ...box, depth: sunk.crates[index].fall }, time, crateHalf)
  })
  for (const spray of effects.splashes) splash(brush, spray, time)
  for (const puff of effects.dust || []) dust(brush, puff, time)
}

// A new scene comes up to the cloth from the lamp: large, soft and pale at first, then sharp and dark.
const arrival = 0.55
const calmly = matchMedia('(prefers-reduced-motion: reduce)')
// Null while no scene arrives, 0 until its first frame, then the time of that frame.
let arrived = null
export function arrive() {
  sharpen()
  arrived = calmly.matches ? null : 0
}
export function settle() {
  arrived = null
}
function zoom(amount) {
  const [middle, height] = [sceneWidth / 2, sceneHeight * 0.52]
  brush.setTransform(grid.density, 0, 0, grid.density, 0, 0)
  brush.translate(middle, height)
  brush.scale(1 + amount, 1 + amount)
  brush.translate(-middle, -height)
}
export function render(level, state, me, time, effects) {
  if (!state) return
  const ready = cached === level
  if (!ready) follow(level)
  brush.globalAlpha = 1
  // Cutting a new sheet takes a moment, and that moment does not count.
  if (arrived === 0 && ready) arrived = time
  const age = arrived === null ? 1 : arrived && (time - arrived) / arrival
  if (age >= 1 || age < 0) arrived = null
  const away = arrived === null ? 0 : (1 - age) ** 3
  zoom(0.07 * away)
  play(level, state, me, time, effects)
  if (!away) return
  zoom(0)
  brush.globalAlpha = Math.min(1, away * 1.15)
  brush.drawImage(bare, 0, 0, sceneWidth, sceneHeight)
  zoom(0.3 * away)
  brush.globalAlpha = 0.6 * Math.min(1, away * 1.15)
  brush.drawImage(shade, 0, 0, sceneWidth, sceneHeight)
  brush.globalAlpha = 1
}
// While a level is being drawn in the editor, the ornament of its stone can wait.
export function sketch(level, state, effects) {
  follow(level, true)
  render(level, state, null, 0, effects)
}
