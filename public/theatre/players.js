import { puppet } from '../puppet/puppet.js'
import { Player } from './acting.js'
import { plays, stills } from './plays.js'
import { Pieces, standing } from './pieces.js'
import { between } from '../scene/basics.js'
import { lay, newCanvas, newGroup, spread } from './layers.js'

// The two dragons on the pages around a level. When it is won they stand on the lower edge of the cloth, one
// on each side of the sheet, and bow. While one waits for the other, that other one is far behind, close to
// the lamp: his shadow is large, pale and soft, and it comes up to the cloth when he does.
const dragons = [newCanvas('dragon'), newCanvas('dragon')]
const far = newCanvas('far')
export const players = newGroup('figures players', far, ...dragons)
players.hidden = true
const pieces = new Pieces(players)
const actors = [new Player(0), new Player(1)]
// Who stands on the cloth, who is still away, and how they bow.
let [here, away, bow] = [[], null, null]
let bows = 0
// Whether nothing may move.
let quiet = false
let meeting = false
let place

// ---- Places ----
// How far a figure reaches from its feet, in its own units, also when it turns over in the air. At rest it is
// less: the snout is 31 units before the feet, and the tip of the tail 45 behind them.
const box = { left: -62, top: -78, width: 114, height: 106 }
const [ahead, long] = [35, 84]
function arrange({ width, side, tip, foot }, sheet) {
  const free = sheet.left - side
  // Beside the sheet, on a phone with the tail behind the post. Under a sheet that hangs high it is closer.
  const beside = Math.max(free / long, Math.min(free / 66, 1.4))
  const under = Math.min((foot - sheet.bottom) / 72, (width / 2 - side) / long)
  const unit = Math.min(Math.max(beside, under), ((foot - tip) * 0.36) / 62)
  const room = beside < under ? width / 2 - side : free
  const spot = side + room - Math.max(ahead * unit, room / 2 - 7 * unit)
  return { unit, foot, spots: [spot, width - spot] }
}

// ---- Pictures ----
function paint(brush, role, scale) {
  const { actor, part, pose, clock } = actors[role]
  // Seen from the edge a figure has no width at all.
  const face = Math.abs(pose.face) < 0.07 ? 0.07 : pose.face
  const { width, height } = brush.canvas
  brush.setTransform(1, 0, 0, 1, 0, 0)
  brush.clearRect(0, 0, width, height)
  brush.translate((role ? box.left + box.width : -box.left) * scale, -box.top * scale)
  brush.scale(role ? -scale : scale, scale)
  // He turns over around his belly.
  brush.translate(0, -24)
  brush.rotate(pose.spin)
  brush.translate(0, 24)
  puppet(brush, { ...standing, ...actor, face }, role, clock, { size: pieces.size, part })
}
function show(role) {
  const canvas = dragons[role]
  paint(canvas.getContext('2d'), role, place.unit * place.density)
  canvas.style.transform = `translateY(${-actors[role].pose.height * place.unit}px)`
}
// The lamp is not a point. Each place of its flame throws a shadow of its own, and laid over each other they
// have no edge. This is painted small, for nothing in it is sharp.
const flame = Array.from({ length: 18 }, (blank, index) => {
  const [turn, out] = [index * 2.4, Math.sqrt((index + 0.5) / 18)]
  return [Math.cos(turn) * out, Math.sin(turn) * out]
})
const grain = 2
const tints = ['#3c0a04c0', '#0a2c52b0']
const cut = newCanvas()
for (const canvas of [cut, far]) [canvas.width, canvas.height] = [box.width * grain, box.height * grain]
// From 0, on the cloth, to 1, close to the lamp. Farther away than that nobody sees him.
let distance = 1
let journey = { from: 1, to: 1, start: 0, span: 1 }
function softenFar() {
  const pen = cut.getContext('2d')
  pen.globalCompositeOperation = 'source-over'
  paint(pen, away, grain)
  pen.setTransform(1, 0, 0, 1, 0, 0)
  // Little of his colours comes through, but his eye and his teeth still let the lamp pass.
  pen.globalCompositeOperation = 'source-atop'
  pen.fillStyle = tints[away]
  pen.fillRect(0, 0, cut.width, cut.height)
  const brush = far.getContext('2d')
  brush.globalCompositeOperation = 'source-over'
  brush.clearRect(0, 0, far.width, far.height)
  brush.globalCompositeOperation = 'lighter'
  brush.globalAlpha = 1 / flame.length
  const blur = 1.5 * grain * Math.min(1, distance)
  for (const [across, down] of flame) brush.drawImage(cut, across * blur, down * blur)
}
let turns = 0
function showFar(time) {
  const { from, to, start, span } = journey
  const share = between((time - start) / span, 0, 1)
  distance = from + (to - from) * (1 - (1 - share) ** 3)
  // So soft and slow a figure needs only every second picture, but without motion there is no other one.
  if (quiet || share < 1 || turns++ % 2 === 0) softenFar()
  // The hand that holds him is never quite still, and close to the lamp that is a long way on the cloth.
  const sway = Math.sin(time * 0.53) + Math.sin(time * 0.31 + 1.7)
  const [outward, turn] = [away ? 1 : -1, (sway + Math.sin(time * 0.71)) * 0.012 * distance]
  const zoom = 1 + 0.6 * distance
  const across = (19 * outward + sway * 1.6) * distance * place.unit
  const down = (4 * distance - actors[away].pose.height * zoom) * place.unit
  const transform = `translate(${across}px, ${down}px) rotate(${turn}rad) scale(${zoom})`
  far.style.transform = transform
  far.style.opacity =
    between((1.4 - distance) / 0.4, 0, 1) * (0.84 - (away ? 0.38 : 0.26) * Math.min(1, distance))
  // Near the cloth he has colours.
  const clear = between(1 - distance * 2.2, 0, 1)
  const canvas = dragons[away]
  canvas.hidden = !clear
  if (!clear) return
  show(away)
  canvas.style.transform = transform
  canvas.style.opacity = clear
}

// ---- What happens ----
const roles = () => (away === null ? here : [...here, away])
// Who has a part on this page. The sheet says it: a result has two who bow, and one who waits is alone.
export function castPlayers(sheet, now, delay, still) {
  const { alone } = sheet?.dataset || {}
  const grade = sheet?.querySelector('.seal')?.textContent
  here = grade ? [0, 1] : alone ? [Number(alone)] : []
  away = alone ? 1 - alone : null
  bow = grade && plays[grade][bows++ % 2]
  const gone = alone && !sheet.querySelector('#link')
  journey = { from: gone ? 0 : 1.4, to: 1, start: now + delay, span: 1.8 }
  for (const role of roles()) actors[role].enter(now, now + delay, bow)
  quiet = still
  if (quiet) stopPlayers(grade)
  meeting = false
}
// Without motion everybody is where he was going.
function stopPlayers(grade) {
  const { bow, moment } = stills[grade] || { moment: 1 }
  journey.start = -9
  for (const role of roles()) {
    actors[role].enter(0, 0, bow)
    for (let time = 0; time < moment; time += 0.1) actors[role].advance(time)
  }
}
export function placePlayers(stage, density, sheet, come) {
  if (here.length) place = { ...arrange(stage, sheet.getBoundingClientRect()), density }
  // Smaller than this there is nothing to see.
  players.hidden = !here.length || place.unit < 0.75
  if (players.hidden) return leavePlayers()
  const { unit, foot, spots } = place
  const picture = () => {
    for (const [role, canvas] of dragons.entries()) {
      const left = role ? -box.left - box.width : box.left
      const room = [spots[role] + left * unit, foot + 1 + box.top * unit, box.width * unit, box.height * unit]
      canvas.hidden = !here.includes(role)
      canvas.style.opacity = 1
      canvas.style.transformOrigin = `${-left * unit}px ${-box.top * unit}px`
      spread(canvas, density, ...room)
      if (role !== away) continue
      far.style.transformOrigin = canvas.style.transformOrigin
      lay(far, ...room)
    }
    far.hidden = away === null
    if (pieces.size) drawPlayers(actors[here[0]].clock)
  }
  pieces.fit(unit * density, picture, () => {
    if (quiet) return
    const now = performance.now() / 1000
    for (const role of roles()) actors[role].enter(now, now + 0.55, bow)
    journey.start = now
    come(players, standingPlayers())
  })
}
function drawPlayers(time) {
  for (const role of here) show(role)
  if (away !== null) showFar(time)
}
export function animatePlayers(time) {
  if (!pieces.size) return
  for (const role of roles()) actors[role].live(time, actors[1 - role].busy)
  drawPlayers(time)
}
// Where the lamp of the one stands who is far away, and how far it shines.
export function farPlayer() {
  if (players.hidden || away === null) return null
  const { unit, foot, spots } = place
  return { left: spots[away] + (away ? 8 : -8) * unit, top: foot - 58 * unit, reach: 88 * unit }
}
// The friend is there: he comes up to the cloth while the page changes. Answers whether there was one.
export function meet(time) {
  if (players.hidden || away === null || !pieces.size) return false
  journey = { from: distance, to: 0, start: time, span: 0.2 }
  return (meeting = true)
}
export function leavePlayers() {
  players.hidden = true
  pieces.end()
  for (const canvas of dragons) canvas.width = 0
}
// What throws a shadow when the page is changed.
export const standingPlayers = () => (players.hidden || meeting ? [] : here.map((role) => dragons[role]))
