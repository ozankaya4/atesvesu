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
import { between, newCanvas, onSize, sharpness, softer, spread } from './layers.js'

// The theatre behind every page. From the lamp to the eye: the cloth with its light, the figures on it, the
// shadows of a page that comes or goes, the black hide around the cloth, the audience, and in front of them
// the page itself.
const find = (id) => document.getElementById(id)
const [scenery, main, field, game] = ['scenery', 'main', 'playfield', 'game'].map(find)
const [hud, dialog] = ['hud', 'dialog'].map(find)
// Two of each, because one page is laid over the other. The third shadow is for those who come late.
const cloths = [newCanvas('cloth'), newCanvas('cloth')]
const shadows = [newCanvas('shadow'), newCanvas('shadow'), newCanvas('shadow')]
const frames = [newCanvas('frame'), newCanvas('frame')]
scenery.append(...cloths, figures, players, ...shadows, ...frames, audience)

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
  const side = Math.max(left, right) + between(22, width * 0.04, 64)
  const tip = over + between(9, height * 0.027, 40)
  // On the map the board carries the explanations.
  const foot = height - Math.max(under + 6, between(title ? 18 : 36, height * 0.06, 80))
  return { width, height, side, tip, foot, spring: tip + (foot - tip) * (title ? 0.54 : 0.3) }
}
// The hide stays whole behind the round buttons.
const corners = () =>
  [...main.querySelectorAll('.corner button')].map((button) => button.getBoundingClientRect())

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
// Behind a sheet that has something to say the lamp is turned down. When a level is won it goes up, and somebody who is
// still far away stands right before it.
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
const sizes = () => String([...Object.values(measure()), sharpness()])
let painted = ''
function paint() {
  // The window can change its size before there is a first page.
  if (!page) return
  painted = sizes()
  const stage = measure()
  const { width, height } = stage
  const density = sharpness()
  const cloth = spread(cloths[current], 0.5)
  if (page === 'menu') paintTitle(cloth, stage, density, comeLate)
  else paintScreen(cloth, 0.5, hour(), width, height)
  if (tale !== null) layScenery(cloth, talesOf(tale, hour()), width, height)
  if (page === 'room') {
    placePlayers(stage, density, sheet(), comeLate)
    setLamp(cloth, stage, farPlayer())
  }
  const frame = spread(frames[current], density)
  if (page === 'play') paintProscenium(frame, stage, game.getBoundingClientRect())
  else {
    threads(frame, density, width, height)
    paintArch(frame, stage, tones(), corners())
  }
  figures.hidden = audience.hidden = page !== 'menu'
  for (const pair of [cloths, frames])
    pair.forEach((canvas, index) => canvas.classList.toggle('on', index === current))
}

// What is covered or gone needs no memory.
function release() {
  const covered = [cloths[current ^ 1], frames[current ^ 1]]
  for (const canvas of page === 'menu' ? covered : [...covered, ...solids]) canvas.width = 0
  if (page === 'room') return
  leavePlayers()
  wake()
}

// Only the title and the dragons beside a sheet are alive, and only while somebody can see them.
const still = matchMedia('(prefers-reduced-motion: reduce)')
let beat = 0
function live(now) {
  beat = requestAnimationFrame(live)
  if (dialog.open) return
  if (page === 'menu') animateTitle(now / 1000)
  else animatePlayers(now / 1000)
}
function wake() {
  cancelAnimationFrame(beat)
  const alive = page === 'menu' || !players.hidden
  if (alive && !document.hidden && !still.matches) beat = requestAnimationFrame(live)
}
still.addEventListener('change', wake)
document.addEventListener('visibilitychange', wake)
paintOnReturn(paint)

// A page is changed the way a figure is: on its way from the lamp to the cloth its shadow goes from large,
// soft and pale to sharp and dark. The page that leaves goes the same way back.
const ofPage = () => [
  page === 'menu' ? solids : page === 'play' ? [game] : standingPlayers(),
  main.querySelectorAll('button, .panel'),
]
function castShadow(canvas, [pictures, parts] = ofPage()) {
  const sheet = newCanvas()
  const pen = spread(sheet, 0.25)
  pen.imageSmoothingQuality = 'high'
  for (const picture of pictures) {
    const { left, top, width, height } = picture.getBoundingClientRect()
    if (width) pen.drawImage(picture, left, top, width, height)
  }
  // What can be pressed or read is a piece of black hide.
  pen.fillStyle = ink
  pen.beginPath()
  for (const part of parts) {
    const { left, top, width, height } = part.getBoundingClientRect()
    pen.roundRect(left, top, width, height, Math.min(width, height, 90) / 2)
  }
  pen.fill()
  spread(canvas, 0.25).drawImage(softer(sheet), 0, 0, innerWidth, innerHeight)
}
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
  castShadow(shadows[2], [pictures, []])
  move(shadows[2], travel(0, 0.85, 0), 'ease-out', 700)
  move(group, travel(0, 0.2, 1), 'ease-out', 700)
}
function change(duration) {
  const leaving = [
    { transform: 'none', opacity: 0.9 },
    { transform: 'scale(1.6)', opacity: 0 },
  ]
  move(shadows[0], leaving, 'ease-in', duration * 0.75)
  move(shadows[1], travel(0, 0.85, 0), 'ease-out', duration).onfinish = release
  // A friend who has just come is on his own way to the cloth, and there both make room for the level.
  const giving = [{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0, offset: 0.85 }, { opacity: 0 }]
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
})
let shown = ''
export function setPage(name, level) {
  if (name === shown) return
  const now = performance.now() / 1000
  const met = name === 'play' && meet(now)
  if (shown) castShadow(shadows[0])
  const duration = shown ? 420 : 700
  shown = name
  // The caller puts the content of the page in its place first.
  queueMicrotask(() => {
    settle()
    const next = name === 'menu' || name in hours ? name : 'room'
    const behind = next === 'room' && level ? branchOf(level) : null
    if (next !== page || next === 'room') {
      page = next
      tale = behind
      current ^= 1
      // They begin when the sheet hangs.
      if (page === 'room') castPlayers(sheet(), now, duration / 1000 + 0.05, still.matches)
      else if (!met) leavePlayers()
      paint()
      wake()
    }
    if (still.matches) return release()
    // The first picture of a level is only painted within the next frame.
    if (page === 'play') requestAnimationFrame(() => castShadow(shadows[1]))
    else castShadow(shadows[1])
    change(duration)
  })
}
// The hide of the frame, for light that has to stay behind it.
export const frameSheet = () => frames[current]
