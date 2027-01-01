import { branches, branchOf, layScenery, moods, paintScreen } from '../scene/stage.js'
import { scenery as talesOf } from '../scenery/scenery.js'
import { ink } from '../scene/leather.js'
import { threads } from './cloth.js'
import { paintArch, paintProscenium } from './frame.js'
import { paintOnReturn } from '../scene/renew.js'
import { animateTitle, audience, figures, paintTitle, solids } from './title.js'
import {
  animatePlayers,
  castPlayers,
  farPlayer,
  leavePlayers,
  meet,
  placePlayers,
  players,
  standingPlayers,
} from './players.js'
import { between } from '../scene/basics.js'
import { fineness, newCanvas, onSize, sharpness, softer, spread } from './layers.js'
import { heldUpright } from './upright.js'

// The theatre behind every page. From the lamp to the eye: the cloth with its light, the figures on it, the
// shadows of a page that comes or goes, the black hide around the cloth, the audience, and in front of them
// the page itself.
const find = (id) => document.getElementById(id)
const [scenery, main, field, game] = ['scenery', 'main', 'playfield', 'game'].map(find)
const [hud, dialog] = ['hud', 'dialog'].map(find)
// Two of each, because one page is laid over the other.
const cloths = [newCanvas('cloth'), newCanvas('cloth')]
const frames = [newCanvas('frame'), newCanvas('frame')]
// The page that goes, soft and still sharp, the page that comes, and those who come late.
const [going, parting, coming, late] = ['', '', '', ''].map(() => newCanvas('shadow'))
scenery.append(...cloths, figures, going, parting, coming, late, players, ...frames, audience)

let page = ''
let current = 0
const sheet = () => main.querySelector('.panel')
// The opening of the stage in points of the window: its posts, the tip of the arch, where the arch springs
// from the posts, and the board below.
function measure() {
  const [width, height] = [innerWidth, innerHeight]
  const { paddingTop, paddingRight, paddingBottom, paddingLeft } = getComputedStyle(scenery)
  const [over, right, under, left] = [paddingTop, paddingRight, paddingBottom, paddingLeft].map(parseFloat)
  const title = page === 'menu'
  const side = Math.max(left, right) + between(width * 0.04, 22, 64)
  const tip = over + between(height * 0.027, 9, 40)
  // On the map the board carries the explanations.
  const foot = height - Math.max(under + 6, between(height * 0.06, title ? 18 : 36, 80))
  return { width, height, side, tip, foot, spring: tip + (foot - tip) * (title ? 0.54 : 0.3) }
}
// The hide stays whole behind the round buttons and those for the thumbs.
const places = (selector) =>
  [...document.querySelectorAll(selector)].map((button) => button.getBoundingClientRect())

const hours = { map: moods[3], room: moods[1], play: moods[0] }
// The pages before and after a level show the tale of its branch, far behind the cloth.
let tale = null
const hour = () => (tale === null ? hours[page] : moods[branches[tale].hour])
// The colours of the light at the edge of the hide and in its cuts, from left to right.
function tones() {
  if (page === 'menu')
    return {
      rim: ['#b4501a', '#b98a58', '#23759c'],
      shine: ['#ff9f3e', '#ffd080', '#fff1cf', '#a9e3e2', '#3fa6d2'],
    }
  const [heart, near, far] = hour().light.map(([, color]) => color)
  return { rim: [far, near, far], shine: [far, near, heart, near, far] }
}
// Behind a sheet that has something to say the lamp is turned down. When a level is won it goes up, and
// somebody who is still far away stands right before it.
function setLamp(brush, { width, height, foot }, friend) {
  const won = main.querySelector('.result')
  const [heart, near] = hour().light.map(([, color]) => color)
  const over = (color) => {
    brush.fillStyle = color
    brush.fillRect(0, 0, width, height)
  }
  if (!won) over('#0c050455')
  const light = won ? { left: width / 2, top: foot, reach: width * 0.62 } : friend
  if (!light) return
  const { left, top, reach } = light
  const shine = brush.createRadialGradient(left, top, 0, left, top, reach)
  shine.addColorStop(0, won ? near : heart)
  shine.addColorStop(1, near + '00')
  brush.save()
  brush.globalCompositeOperation = won ? 'soft-light' : 'overlay'
  over(shine)
  brush.restore()
}
// An iPhone lays a new page out for other widths before it settles, while its window already has the last one.
const sizes = () =>
  String([...Object.values(measure()), scenery.clientWidth, scenery.clientHeight, sharpness()])
let painted = ''
function paint() {
  // The window can change its size before there is a first page. A phone held upright has a page of its own.
  if (!page || heldUpright()) return
  painted = sizes()
  const stage = measure()
  const { width, height } = stage
  const density = sharpness()
  const cloth = spread(cloths[current], 0.5)
  if (page === 'menu') paintTitle(cloth, stage, fineness(), comeLate)
  else paintScreen(cloth, 0.5, hour(), width, height)
  if (tale !== null) layScenery(cloth, talesOf(tale, hour()), width, height)
  if (page === 'room') {
    placePlayers(stage, fineness(), sheet(), comeLate)
    setLamp(cloth, stage, farPlayer())
  }
  const frame = spread(frames[current], density)
  if (page === 'play') paintProscenium(frame, stage, game.getBoundingClientRect(), places('#pad button'))
  else {
    threads(frame, density, width, height)
    paintArch(frame, stage, tones(), places('#main .corner button'))
  }
  figures.hidden = audience.hidden = page !== 'menu'
  for (const pair of [cloths, frames])
    pair.forEach((canvas, index) => canvas.classList.toggle('on', index === current))
}

// What is covered or gone needs no memory.
function release() {
  const covered = [cloths[current ^ 1], frames[current ^ 1], parting]
  for (const canvas of page === 'menu' ? covered : [...covered, ...solids]) canvas.width = 0
  if (page === 'room') return
  leavePlayers()
  wake()
}

// Only the title and the dragons beside a sheet are alive, and only while somebody can see them.
const still = matchMedia('(prefers-reduced-motion: reduce)')
let beat = 0
// The title stands still behind a sheet, and its clock with it.
let clock = 0
let last = 0
function live(now) {
  beat = requestAnimationFrame(live)
  const passed = Math.min(now - last, 100)
  last = now
  if (dialog.open) return
  clock += passed
  if (page === 'menu') animateTitle(clock / 1000)
  else animatePlayers(now / 1000)
}
function wake() {
  cancelAnimationFrame(beat)
  const alive = (page === 'menu' || !players.hidden) && !heldUpright()
  if (alive && !document.hidden && !still.matches) beat = requestAnimationFrame(live)
}
still.addEventListener('change', wake)
document.addEventListener('visibilitychange', wake)
paintOnReturn(paint)

// A page is changed the way a figure is: on its way from the lamp to the cloth its shadow goes from large,
// soft and pale to sharp and dark. The page that leaves goes the same way back.
const standing = {
  menu: () => solids,
  map: () => main.querySelectorAll('life-tree canvas:not(.breath)'),
  room: standingPlayers,
  // The walls beside the scene go with it.
  play: () => [game, frames[current]],
}
const ofPage = () => [standing[page](), main.querySelectorAll('button, .panel')]
function portray(canvas, density, [pictures, parts] = ofPage()) {
  const pen = spread(canvas, density)
  pen.imageSmoothingQuality = 'high'
  for (const picture of pictures) {
    const { left, top, width, height } = picture.getBoundingClientRect()
    if (width) pen.drawImage(picture, left, top, width, height)
  }
  // What can be pressed or read is a piece of black hide. The fruits of the tree let much light through.
  pen.fillStyle = page === 'map' ? ink + 'a0' : ink
  pen.beginPath()
  for (const part of parts) {
    const { left, top, width, height } = part.getBoundingClientRect()
    const edge = part.matches('.stone') ? width * 0.13 : 0
    const [wide, high] = [width - 2 * edge, height - 2 * edge]
    // A button ends round, the corners of a sheet are only cut off.
    pen.roundRect(left + edge, top + edge, wide, high, part.matches('.panel') ? 18 : Math.min(wide, high) / 2)
  }
  pen.fill()
  return canvas
}
const castShadow = (canvas, parts) =>
  spread(canvas, 0.25).drawImage(softer(portray(newCanvas(), 0.25, parts)), 0, 0, innerWidth, innerHeight)
const motions = []
// Everything has to stand still to be measured.
function settle() {
  for (const motion of motions.splice(0)) motion.cancel()
}
// The same way for the shadow and for what throws it, only that one fades while the other becomes clear.
const travel = (...strengths) => [
  { transform: 'scale(1.6)', opacity: strengths[0] },
  { transform: 'scale(1.1)', opacity: strengths[1], offset: 0.65 },
  { transform: 'none', opacity: strengths[2] },
]
function move(element, steps, easing, duration) {
  motions.push(element.animate(steps, { duration, easing }))
  return motions.at(-1)
}
// The dragons, when their pieces were not painted yet as the page opened.
function comeLate(group, pictures) {
  if (still.matches) return
  castShadow(late, [pictures, []])
  move(late, travel(0, 0.85, 0), 'ease-out', 700)
  move(group, travel(0, 0.2, 1), 'ease-out', 700)
}
function change(duration) {
  // Sharp as it was it starts, and it grows soft on its way.
  for (const canvas of [going, parting])
    move(canvas, [{ transform: 'none' }, { transform: 'scale(1.6)' }], 'ease-in', duration * 0.75)
  const softly = [{ opacity: 0 }, { opacity: 0.9, offset: 0.2 }, { opacity: 0 }]
  const sharply = [{ opacity: 1 }, { opacity: 1, offset: 0.1 }, { opacity: 0, offset: 0.45 }, { opacity: 0 }]
  move(going, softly, 'linear', duration * 0.75)
  move(parting, sharply, 'linear', duration * 0.75)
  move(coming, travel(0, 0.85, 0), 'ease-out', duration).onfinish = release
  // A friend who has just come is on his own way to the cloth, and there both make room for the level.
  const giving = [{ opacity: 1 }, { opacity: 1, offset: 0.65 }, { opacity: 0, offset: 0.95 }, { opacity: 0 }]
  if (page === 'play') move(players, giving, 'linear', duration)
  else
    for (const element of [figures, audience, players]) move(element, travel(0, 0.2, 1), 'ease-out', duration)
  // What can be pressed or played stands in its place from the first moment: there only the shadow travels.
  const appearing = [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }]
  for (const element of [main, field, hud]) move(element, appearing, 'linear', duration)
}

onSize(() => {
  if (sizes() === painted) return
  settle()
  paint()
  release()
  wake()
})
// The first picture of a level is painted within the next frame, and the tree at the end of that frame.
const frameOf = { play: 1, map: 2 }
function whenPainted(act, frame = frameOf[page] || 0) {
  if (frame) requestAnimationFrame(() => whenPainted(act, frame - 1))
  else act()
}
let shown = ''
// The same page comes anew when it speaks another language.
export function setPage(name, level, anew = false) {
  if (name === shown && !anew) return
  const now = performance.now() / 1000
  const met = name === 'play' && meet(now)
  if (shown && !heldUpright()) {
    castShadow(going)
    portray(parting, sharpness())
    if (page === 'play') frames[current].width = 0
  }
  const duration = shown ? 420 : 700
  shown = name
  // The caller puts the content of the page in its place first.
  queueMicrotask(() => {
    settle()
    const next = name === 'menu' || name in hours ? name : 'room'
    const behind = next === 'room' && level ? branchOf(level) : null
    if (next !== page || next === 'room' || anew) {
      page = next
      tale = behind
      current ^= 1
      // They begin when the sheet hangs. In another language the play goes on.
      if (page === 'room' && !anew) castPlayers(sheet(), now, duration / 1000 + 0.05, still.matches)
      else if (page !== 'room' && !met) leavePlayers()
      paint()
      wake()
    }
    if (still.matches || heldUpright()) return release()
    whenPainted(() => castShadow(coming))
    change(duration)
  })
}
// The hide of the frame, for light that has to stay behind it.
export const frameSheet = () => frames[current]
