import { dressBoth, puppet, wornFor } from '../puppet/puppet.js'
import { ink } from '../scene/leather.js'
import { paintOnReturn } from '../scene/renew.js'
import { catNeck, drawCat } from './crowd.js'
import { lightCloth, threads } from './cloth.js'
import { paintArch } from './frame.js'
import { giant } from './giants.js'
import { newCanvas, softer, spread } from './layers.js'
import { reach, rear } from './rear.js'
import { standing } from './pieces.js'
import { lend } from './title.js'

// The page for a phone that is held upright. The words and the phone belong to the page itself, and
// turn.css turns that phone, so both are there before anything is painted. Then the theatre comes to them:
// the cloth, the board, a cat, and the two dragons, who hold the phone up and toss it until it lies on its
// side.
const turn = document.getElementById('turn')
const [title, phone] = ['h2', '.phone'].map((name) => turn.querySelector(name))
const [cloth, cat, pair, frame] = ['', '', 'pair', ''].map((name) => newCanvas(name))
turn.prepend(cloth, cat, pair)
turn.append(frame)
const still = matchMedia('(prefers-reduced-motion: reduce)')
// Only the styles decide who sees this page.
export const heldUpright = () => turn.clientWidth > 0

// Where everything stands, in points of the window, as turn.css has laid it out. The unit is that of a
// puppet.
let place = null
function arrange() {
  const { clientWidth: width, clientHeight: height } = turn
  const { paddingTop, paddingBottom, paddingLeft } = getComputedStyle(turn)
  const [tip, under, side] = [paddingTop, paddingBottom, paddingLeft].map(parseFloat)
  return {
    ...{ width, height, tip, side },
    middle: width / 2,
    foot: height - under,
    spring: tip + width * 0.6,
    unit: phone.offsetWidth / 100,
    // Sharp on every phone, and small enough for its memory on every tablet.
    density: Math.min(3, devicePixelRatio || 1, Math.sqrt(9e6 / (width * height))),
  }
}
// What the phone does right now, in units: how much lower its lower edge is than on the paws at rest, and
// how high above those its middle is.
function followPhone() {
  const { translate, rotate } = getComputedStyle(phone)
  const fall = (parseFloat(translate.split(' ')[1]) || 0) / place.unit
  const angle = ((parseFloat(rotate) || 0) * Math.PI) / 180
  const half = 50 * Math.abs(Math.sin(angle)) + 24.5 * Math.abs(Math.cos(angle))
  return { edge: fall + half - 24.5, high: 24.5 - fall }
}

function paintCloth() {
  const { width, height, side, tip, foot, unit, middle } = place
  const pen = spread(cloth, 0.5)
  const both = (aside, top, reach, strength) =>
    [-1, 1].map((way) => ({ left: middle + way * aside, top, reach, strength, hue: -way }))
  const words = title.offsetTop + title.offsetHeight / 2
  const between = (words + foot - 74 * unit) / 2
  // Close to the lamp, above the words, are the heads of their giants. They look up into the tip of the arch,
  // and the necks leave behind the board.
  const zoom = Math.min((width - 2 * side) / 700, (title.offsetTop - tip) / 215)
  const down = tip + 118 * zoom
  lightCloth(pen, width, height, [
    ...both(43 * unit, foot - 22 * unit, 60 * unit, 0.9),
    ...both(52 * unit, between + 14 * unit, 66 * unit, 0.7),
    { left: middle, top: foot - 70 * unit, reach: 46 * unit, strength: 0.8, hue: 0 },
    { left: middle, top: between, reach: 46 * unit, strength: 0.86, hue: 0 },
    ...both(title.offsetWidth * 0.46, words, 42 * unit, 0.5),
    { left: middle, top: words, reach: 54 * unit, strength: 0.92, hue: 0 },
    { left: middle, top: down - 10 * zoom, reach: 170 * zoom, strength: 0.6, hue: 0 },
  ])
  pen.globalAlpha = 0.44
  for (const role of [0, 1]) {
    const face = role ? -1 : 1
    const sheet = newCanvas()
    const brush = spread(sheet, 1.25)
    brush.save()
    brush.translate(middle - face * 142 * zoom, down)
    brush.scale(zoom * face, zoom)
    brush.rotate(-0.2)
    brush.fillStyle = role ? '#0a4478' : '#8a2006'
    giant(brush, role, [142 - (middle + 60) / zoom, (foot - down) / zoom])
    brush.restore()
    const fade = brush.createLinearGradient(0, down + 90 * zoom, 0, foot - 75 * unit)
    fade.addColorStop(0, '#000')
    fade.addColorStop(1, '#0000')
    brush.globalCompositeOperation = 'destination-in'
    brush.fillStyle = fade
    brush.fillRect(0, 0, width, height)
    pen.drawImage(softer(sheet), 0, 0, width, height)
  }
}
const tones = {
  rim: ['#b4501a', '#b98a58', '#23759c'],
  shine: ['#ff9f3e', '#ffd080', '#fff1cf', '#a9e3e2', '#3fa6d2'],
}
function paintBoard() {
  const { width, height, density } = place
  const brush = spread(frame, density)
  threads(brush, 2, width, height)
  paintArch(brush, place, tones, [])
}
// It sits on the edge of the board between the two, black against the light, and its eyes never leave the
// phone.
let gaze = 0
function paintCat() {
  const { width, height, foot, middle, unit } = place
  const size = unit * 0.2
  const brush = cat.getContext('2d')
  brush.clearRect(0, 0, width, height)
  for (const [shift, color] of [
    [-0.7, '#e08a3c'],
    [0.7, '#4fa3c4'],
    [0, ink],
  ]) {
    brush.save()
    brush.translate(middle + shift - (catNeck[0] - 14) * size, foot + 1)
    brush.scale(size, size)
    brush.fillStyle = color
    drawCat(brush, gaze, 0)
    brush.restore()
  }
}
const watch = (high) => -0.42 - high * 0.0085

// The size for which the pieces of the dragons are painted, or 0 as long as they are not.
let fitted = 0
function paintPair(time) {
  if (!fitted) return
  const { width, height, foot, middle, unit } = place
  const { edge, high } = followPhone()
  const brush = pair.getContext('2d')
  brush.clearRect(0, 0, width, height)
  for (const role of [0, 1]) {
    const face = role ? -1 : 1
    brush.save()
    brush.translate(middle - face * 22.5 * unit, foot + 1)
    brush.scale(unit, unit)
    // With a lever in his grip a dragon has the arm in front of his face. Here he needs it there as well.
    const hold = { size: fitted, contact: { grip: { x: 0, y: 0 } }, act: (at) => rear(at, role, edge) }
    puppet(brush, { ...standing, face }, role, time, hold)
    brush.restore()
  }
  const step = watch(high) - gaze
  if (Math.abs(step) < 0.004) return
  gaze += step * 0.3
  paintCat()
}
// Their pieces take a moment, and the page does not wait for it. On a slow phone the fine ones take more
// than a second, so the two come in coarse ones, which are there much sooner, and change behind the cloth.
let endFitting = () => {}
function dressFor([size, ...finer]) {
  const worn = () => {
    fitted = size
    lend(size)
    paintPair(still.matches ? 1 : performance.now() / 1000)
    pair.classList.add('here')
    if (finer.length) dressFor(finer)
  }
  if ([0, 1].every((role) => wornFor(role, size))) worn()
  else endFitting = dressBoth(size, worn)
}
function placePair() {
  const { width, foot, unit, density } = place
  spread(pair, density, 0, foot - (reach + 15) * unit, width, (reach + 24) * unit)
  const [coarse, fine] = [4.5, unit * density]
  endFitting()
  fitted = 0
  dressFor(fine < coarse * 1.4 || wornFor(1, fine) ? [fine] : [coarse, fine])
}

let beat = 0
function live(now) {
  beat = requestAnimationFrame(live)
  paintPair(now / 1000)
}
function wake() {
  cancelAnimationFrame(beat)
  if (place && !document.hidden && !still.matches) beat = requestAnimationFrame(live)
}
const pictures = [cloth, cat, frame]
function paint() {
  if (heldUpright()) {
    place = arrange()
    const { density, foot, middle, unit } = place
    paintCloth()
    paintBoard()
    spread(cat, density, middle - 24 * unit, foot - 24 * unit, 48 * unit, 26 * unit)
    gaze = watch(followPhone().high)
    paintCat()
    placePair()
    for (const canvas of pictures) canvas.classList.add('here')
  } else if (place) {
    // Held sideways, the phone needs neither the pictures nor their memory.
    place = null
    endFitting()
    for (const canvas of [...pictures, pair]) {
      canvas.width = canvas.height = 0
      canvas.classList.remove('here')
    }
  }
  wake()
}
// The page comes, goes or changes its size. Its words and the phone come to the screen first.
new ResizeObserver(() => setTimeout(paint)).observe(turn)
paintOnReturn(paint)
document.addEventListener('visibilitychange', wake)
still.addEventListener('change', paint)
