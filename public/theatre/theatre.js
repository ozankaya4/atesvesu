import { cutSheet, paintScreen, soften, moods } from '../scene/stage.js'
import { puppet } from '../puppet/puppet.js'
import { mix } from '../scene/leather.js'

// The stage behind every page: a lit cloth in a frame of black hide, and on the menu the two dragons.
const canvas = document.querySelector('#scenery')
const pen = canvas.getContext('2d')
const [, moon] = moods
const hours = { menu: moods[0], map: moods[0], room: moon, play: moods[0] }
let page = 'menu'
let sheets = null
const wide = () => innerWidth
const tall = () => innerHeight

// An arch of many lobes, as over the gates of old gardens. Everything outside it is hide.
function frame(brush, width, height) {
  const side = Math.max(14, Math.min(58, width * 0.04))
  const foot = height - Math.max(26, Math.min(108, height * 0.12))
  const high = height * 0.41
  const cusps = [
    [0, 1],
    [0.05, 0.69],
    [0.15, 0.46],
    [0.3, 0.3],
    [0.47, 0.2],
    [0.68, 0.13],
    [1, 0],
  ]
  const half = width / 2 - side
  const top = Math.max(10, height * 0.03)
  const at = ([across, down], sign) => [width / 2 - sign * half * (1 - across), top + (high - top) * down]
  brush.beginPath()
  brush.rect(0, 0, width, height)
  for (const sign of [1, -1]) {
    const points = cusps.map((cusp) => at(cusp, sign))
    if (sign < 0) points.reverse()
    if (sign > 0) {
      brush.moveTo(points[0][0], foot)
      brush.lineTo(...points[0])
    }
    for (let index = 1; index < points.length; index++) {
      const [one, other] = [points[index - 1], points[index]]
      const [low, up] = sign > 0 ? [one, other] : [other, one]
      const last = up[0] === width / 2
      const bend = last
        ? [up[0] - sign * half * 0.11, low[1] - 6]
        : [low[0] + (up[0] - low[0]) * 0.12, up[1] + (low[1] - up[1]) * 0.12]
      brush.quadraticCurveTo(...bend, ...other)
    }
  }
  brush.lineTo(width - side, foot)
  brush.closePath()
  brush.fill('evenodd')
  return { side, foot }
}
function halo(left, top, size, core, rim, strength) {
  const light = pen.createRadialGradient(left, top, 0, left, top, size)
  for (let step = 0; step <= 16; step++) {
    const reach = step / 16
    const amount = Math.round(255 * strength * (1 - reach) ** 2 * (1 + 2 * reach))
    light.addColorStop(reach, mix(core, rim, Math.min(1, reach * 1.6)) + amount.toString(16).padStart(2, '0'))
  }
  pen.fillStyle = light
  pen.fillRect(left - size, top - size, 2 * size, 2 * size)
}
function draw() {
  const [width, height] = [wide(), tall()]
  const density = Math.min(2, devicePixelRatio || 1)
  canvas.width = width * density
  canvas.height = height * density
  pen.setTransform(density, 0, 0, density, 0, 0)
  const mood = hours[page]
  paintScreen(pen, density, mood, width, height)
  let place
  sheets = cutSheet(width, height, (brush) => (place = frame(brush, width, height)), density, {
    ...mood,
    largest: 46,
    slack: 0.2,
  })
  const size = height * 0.37
  if (page === 'menu')
    for (const role of [0, 1])
      halo(
        role ? width * 0.77 : width * 0.23,
        place.foot - size * 0.42,
        size * 1.3,
        role ? '#e9fcf8' : '#ffeaa6',
        role ? '#74cbe2' : '#ff9a3a',
        0.9,
      )
  pen.globalAlpha = 0.5
  pen.drawImage(soften(sheets.sheet, 3), 0, 4, width, height)
  pen.globalAlpha = 1
  pen.drawImage(sheets.sheet, 0, 0, width, height)
  if (page !== 'menu') return
  const stand = {
    left: 0,
    top: 0,
    velocity: 0,
    horizontal: 0,
    distance: 0,
    grounded: true,
    strain: 0,
    landing: 0,
    bump: 0,
    load: 0,
    slope: 0,
    sliding: false,
  }
  for (const role of [0, 1]) {
    pen.save()
    pen.translate(role ? width * 0.77 : width * 0.23, place.foot + 1)
    pen.scale(size / 62, size / 62)
    puppet(pen, { ...stand, face: role ? -1 : 1 }, role, 1)
    pen.restore()
  }
}
export function setPage(name) {
  if (name === page && sheets) return
  page = name in hours ? name : 'room'
  draw()
}
addEventListener('resize', draw)
