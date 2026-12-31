import { ink } from '../scene/leather.js'
import { dressBoth, puppet, wornFor } from '../puppet/puppet.js'
import { soften } from '../scene/stage.js'
import { lettering, nameBox } from './lettering.js'
import { giant, giantPlaces, lampPlace } from './giants.js'
import { catNeck, drawCat, drawFriends, drawMoth } from './crowd.js'
import { lightCloth } from './cloth.js'
import { between, lay, newCanvas, newGroup, softer, spread } from './layers.js'

// The title is a poster with three pairs at three depths. On the cloth stand the two small dragons, with the
// name between them. Far behind, close to the lamp, each throws the shadow of a giant. And very near, black
// against the light, sit two friends who came to watch.
const giants = newCanvas('giants')
const glows = [newGroup('glow warm'), newGroup('glow cool')]
const dragons = [newCanvas('dragon'), newCanvas('dragon')]
export const pair = newGroup('figures', ...dragons)
const name = newCanvas('name')
const wings = [newCanvas('soft'), newCanvas('sharp')]
const moth = newGroup('moth', ...wings)
const [friends, cat] = [newCanvas('friends'), newCanvas('cat')]
export const figures = newGroup('figures', giants, ...glows, pair, name, moth)
export const audience = newGroup('figures', friends, cat)
// What throws a shadow when the page is changed.
export const solids = [giants, name, ...dragons, friends, cat]

// Where everything stands, in points of the window. The name is measured in the units of the lettering, the
// dragons in the height of a body, 62, and the audience in units of its own.
let place
// How far the cat has turned its head.
let gaze = 0
function arrange({ width, height, side, tip, foot }) {
  const [wide, tall, middle] = [width - 2 * side, foot - tip, width / 2]
  const narrow = width < height * 1.1
  const low = tall < 450
  const scale = Math.min(
    (wide * (narrow ? 0.94 : 0.84)) / nameBox.width,
    (tall * (low ? 0.5 : 0.54)) / nameBox.height,
  )
  const base = tip + tall * (low ? 0.07 : 0.12) - nameBox.top * scale
  const left = middle - (nameBox.left + nameBox.width / 2 - 8) * scale
  const desk = narrow ? Math.min(wide * 0.62, 340) : between(180, Math.min(wide * 0.25, tall * 0.42), 500)
  // A dragon is wider than it is high, and most of it is behind its feet.
  const room = narrow ? wide / 2 : (wide - desk) / 2
  const size = Math.min(tall * (narrow ? 0.4 : 0.44), (room / 74) * 62)
  const spot = side + room / 2 + (size / 62) * 5
  const crowd = (tall * (narrow ? 0.09 : low ? 0.13 : 0.155)) / 160
  const top = base + 80 * scale
  const free = foot - (narrow ? size * 1.04 : crowd * 160) - top
  return {
    middle,
    left,
    base,
    scale,
    lamp: [left + lampPlace[0] * scale, base + lampPlace[1] * scale],
    size,
    spots: [spot, width - spot],
    crowd,
    // The two buttons fill it.
    desk: { top, width: desk, height: free, size: between(12, Math.min(free / 7.8, desk / 10), 34) },
  }
}

function paintLight(cloth) {
  const { width, height, side, tip, foot, middle, scale, lamp, size, spots, crowd } = place
  const low = foot - size * 0.42
  const own = Math.max(size * 1.52, width * 0.275)
  const shared = Math.min((foot - tip) * 0.6, (width - 2 * side) * 0.4)
  lightCloth(cloth, width, height, [
    { left: spots[0], top: low, reach: own, strength: 0.88, hue: 1 },
    { left: spots[1], top: low, reach: own, strength: 0.88, hue: -1 },
    { left: lamp[0], top: lamp[1], reach: 260 * scale, strength: 0.86, hue: 0 },
    { left: lamp[0], top: lamp[1], reach: 95 * scale, strength: 0.9, hue: 0 },
    { left: middle, top: (tip + foot) / 2, reach: shared, strength: 0.7, hue: 0 },
    { left: middle, top: foot - 60 * crowd, reach: 330 * crowd, strength: 0.42, hue: 0 },
  ])
  const wide = size * 1.1
  glows.forEach((glow, role) => lay(glow, spots[role] - wide, low - wide, 2 * wide, 2 * wide))
}
function paintGiants() {
  const { foot, left, base, scale, size, spots } = place
  // The smaller they are, the finer the canvas, so that they are always equally soft.
  const density = between(0.4, 0.62 / scale, 1.6)
  const pen = spread(giants, density)
  pen.globalAlpha = 0.44
  giantPlaces.forEach((spot, role) => {
    const sheet = newCanvas()
    const brush = spread(sheet, density)
    const [across, down, zoom] = [left + spot.left * scale, base + spot.top * scale, spot.size * scale]
    brush.translate(across, down)
    brush.scale(zoom * spot.face, zoom)
    brush.fillStyle = role ? '#0a4478' : '#8a2006'
    giant(brush, role, [((spots[role] - across) / zoom) * spot.face, (foot - size * 0.3 - down) / zoom])
    pen.drawImage(softer(sheet), 0, 0, innerWidth, innerHeight)
  })
}
function paintName() {
  const { left, base, scale, density } = place
  const letters = lettering(scale * density)
  const [near, high] = [left + nameBox.left * scale, base + nameBox.top * scale]
  const box = [near, high, nameBox.width * scale, nameBox.height * scale]
  const edge = 30 * scale
  const room = [near - edge, high - edge, box[2] + 2 * edge, box[3] + 2 * edge]
  const pen = spread(name, density, ...room)
  // Two lights throw two shadows. Where the light of Fire is kept out the cloth is cool, and the other way
  // round.
  for (const [shift, color] of [
    [9, '#0a4a7c'],
    [-9, '#a03208'],
  ]) {
    const sheet = newCanvas()
    const brush = spread(sheet, between(0.3, 0.66 / scale, 2), ...room)
    brush.drawImage(letters, ...box)
    brush.globalCompositeOperation = 'source-in'
    brush.fillStyle = color
    brush.fillRect(...room)
    pen.globalAlpha = 0.26
    pen.drawImage(soften(sheet, 2), room[0] + shift * scale, room[1] - 5 * scale, room[2], room[3])
  }
  pen.globalAlpha = 1
  pen.drawImage(letters, ...box)
}

export const standing = {
  left: 0,
  top: 0,
  velocity: 0,
  horizontal: 0,
  distance: 0,
  slope: 0,
  grounded: true,
  sliding: false,
  strain: 0,
  landing: 0,
  bump: 0,
  load: 0,
}
// The size for which the pieces of the dragons are painted, or 0 as long as they are not.
let fitted = 0
function paintDragon(role, time) {
  if (!fitted) return
  const { foot, size, spots } = place
  const brush = dragons[role].getContext('2d')
  brush.clearRect(spots[role] - size, foot - size * 2, size * 2, size * 3)
  brush.save()
  brush.translate(spots[role], foot + 1)
  brush.scale(size / 62, size / 62)
  puppet(brush, { ...standing, face: role ? -1 : 1 }, role, time, { size: fitted })
  brush.restore()
}
// Their pieces take a moment, and the page does not wait for it: until they are there those of the last size have to
// do, and on the first visit the two come to the cloth a little later than the rest.
let endFitting = () => {}
function placeDragons(come) {
  const { foot, size, spots, density } = place
  const unit = size / 62
  const show = () =>
    dragons.forEach((canvas, role) => {
      spread(canvas, density, spots[role] - 46 * unit, foot - 72 * unit, 92 * unit, 76 * unit)
      paintDragon(role, 1)
    })
  const ready = (scale) => scale && [0, 1].every((role) => wornFor(role, scale))
  endFitting()
  const wanted = unit * density
  if (ready(wanted)) fitted = wanted
  else if (!ready(fitted)) fitted = 0
  show()
  if (fitted === wanted) return
  endFitting = dressBoth(wanted, () => {
    const late = !fitted
    fitted = wanted
    if (figures.hidden) return
    show()
    if (late) come()
  })
}
// Black against the light, with a hair of it on the side of each lamp: under the black lie two coloured
// copies, each a little nearer to its lamp.
function paintAudience(brush, draw) {
  const { foot, middle, crowd } = place
  const hair = between(0.7, crowd * 1.7, 1.8)
  for (const [shift, color] of [
    [-hair, '#e08a3c'],
    [hair, '#4fa3c4'],
    [0, ink],
  ]) {
    brush.save()
    brush.translate(middle + shift, foot - Math.abs(shift) * 0.7)
    brush.scale(crowd, crowd)
    brush.fillStyle = color
    draw(brush)
    brush.restore()
  }
}
// Its gaze and its tail move, so it has a canvas of its own.
function paintCat(flick) {
  const brush = cat.getContext('2d')
  brush.clearRect(0, 0, place.width, place.height)
  paintAudience(brush, () => drawCat(brush, gaze, flick))
}
function paintMoth() {
  const { scale, density } = place
  const box = [-36 * scale, -36 * scale, 72 * scale, 72 * scale]
  const brush = spread(newCanvas(), density, ...box)
  brush.scale(scale * 0.62, scale * 0.62)
  brush.fillStyle = '#2a0f08'
  drawMoth(brush)
  const pictures = [soften(brush.canvas, 2), brush.canvas]
  wings.forEach((canvas, index) => spread(canvas, density, ...box).drawImage(pictures[index], ...box))
}

export function paintTitle(cloth, stage, density, come) {
  place = { ...stage, ...arrange(stage), density }
  const { height, foot, middle, crowd, desk } = place
  for (const [what, value] of Object.entries(desk))
    document.body.style.setProperty('--desk-' + what, value + 'px')
  paintLight(cloth)
  paintGiants()
  paintName()
  paintMoth()
  placeDragons(come)
  const tall = 170 * crowd
  const seats = (canvas, from, wide) =>
    spread(canvas, density, middle + from * crowd, foot - tall, wide * crowd, tall + height - foot)
  paintAudience(seats(friends, -170, 330), drawFriends)
  seats(cat, -310, 190)
  paintCat(0)
}

// The life of the title. The lamp hangs on a cord and leans towards the pointer; what stands far from the
// cloth moves the other way. Now and then a moth comes to the lamp, and the cat cannot look away.
let aim = [0, 0]
addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
  if (pointerType === 'mouse') aim = [(clientX / innerWidth) * 2 - 1, (clientY / innerHeight) * 2 - 1]
})
const lean = [0, 0]
// The way that is left to a goal becomes shorter by the same share in the same time, however many pictures there are.
let passed = 0
let before = 0
const near = (haste) => 1 - Math.exp(-haste * passed)
// Several slow waves laid over each other never look like a machine. The result is between -1 and 1.
const wave = (time, ...speeds) =>
  speeds.reduce((sum, speed, index) => sum + Math.sin(time * speed + index * 1.7), 0) / speeds.length
// Moves the moth and returns how far the cat has to turn its head to see it.
function flyMoth(time) {
  const share = ((time + 20) % 27) / 9
  moth.hidden = share >= 1
  if (moth.hidden) return 0
  const { foot, middle, scale, lamp, crowd } = place
  // It comes from the lamp and goes back to it: large and soft at both ends, sharp in between.
  const far = (1 - Math.sin(share * Math.PI)) ** 1.5
  const turn = 5.2 + share * 13
  const left = lamp[0] + Math.cos(turn) * (44 + 300 * far) * scale
  const top = lamp[1] + Math.sin(turn * 1.3) * (30 + 90 * far) * scale
  const [zoom, flap] = [1 + far * 3, 0.35 + 0.65 * Math.abs(Math.sin(time * 17))]
  const tilt = Math.sin(turn * 0.7) * 0.9
  moth.style.transform = `translate(${left}px, ${top}px) rotate(${tilt}rad) scale(${zoom * flap}, ${zoom})`
  moth.style.opacity = 1 - far
  wings[0].style.opacity = far * 4
  wings[1].style.opacity = 1 - far * 4
  const [across, down] = [left - middle - catNeck[0] * crowd, top - foot - catNeck[1] * crowd]
  return (Math.atan2(down, Math.abs(across) + 90 * scale) + 0.25) * Math.min(1, (1 - far) * 2)
}
export function animateTitle(time) {
  passed = between(0, time - before, 0.1)
  before = time
  for (const role of [0, 1]) paintDragon(role, time)
  lean.forEach((value, axis) => (lean[axis] += (aim[axis] - value) * near(3.1)))
  const across = (lean[0] * 0.012 + wave(time, 0.53, 0.31) * 0.004) * place.width
  const down = (lean[1] * 0.006 + wave(time, 0.41, 0.67) * 0.002) * place.width
  giants.style.transform = `translate(${-across}px, ${-down}px)`
  glows[0].style.opacity = 0.5 + 0.22 * wave(time, 2.3, 5.1, 9.7)
  glows[1].style.opacity = 0.5 + 0.22 * wave(time, 0.9, 1.4)
  const step = (flyMoth(time) - gaze) * near(5)
  gaze += step
  const flick = Math.max(0, Math.sin(time * 5.2)) * Math.max(0, Math.sin(time * 0.61)) ** 12
  if (Math.abs(step) > 0.0003 || flick > 0.01) paintCat(flick)
}
