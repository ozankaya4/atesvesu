import { nodes } from '../tree.js'
import { figures } from './figures.js'
import { ink, mix, full } from '../scene/leather.js'
import { frameSheet } from '../theatre/theatre.js'
import { onSize } from '../theatre/layers.js'
import { rim, soften } from '../scene/stage.js'
import { paintOnReturn } from '../scene/renew.js'
import { trunk, ground, boughs, grain, worlds, hills, plumes } from './boughs.js'
import { trace, sweep, strip, outline, wood, lens, flame, veins, turned } from './knife.js'

// The tree of life on the map: one sheet of black hide, and lamps behind it that reach as far up as the
// players have come. Everything is drawn in the units of the map. The buttons of the levels lie on top.
const unlit = '#241226'
const leafy = '#8fdcb4'
const yellow = '#ffe07e'
const orange = '#f3802c'

// The lamps of these levels stand in hollows of the trunk. Between two hollows stays a finger of hide, so the
// one below 3 has no point.
const inside = [1, 2, 3, 4, 23]
const hollows = {
  2: 'M-2 -34C14 -52 47 -38 48 2C48 34 30 53 2 53C-25 53 -44 35 -46 4C-47 -16 -28 -31 -2 -34Z',
  duo: 'M0 -62C4 -53 47 -40 48 2C48 34 30 53 0 53C-30 53 -48 34 -48 2C-47 -40 -4 -53 0 -62Z',
  race: 'M0 -66C6 -54 52 -52 51 -18L52 49H-52L-51 -18C-52 -52 -6 -54 0 -66Z',
}
// A small flame over a hollow: how high over the lamp, and how large the hide allows it to be.
const finials = { 3: [77.5, 0.58], 4: [78, 0.8], 23: [82, 1] }
const finial = 'M0 -10C1 -3 7 1 6 6C5 11 -5 11 -6 6C-7 1 -1 -3 0 -10Z'
const hollowLight = {
  done: ['#ffe39a', '#f7a24a', '#c8502c'],
  open: ['#fffdf0', '#fff0c4', '#f2c078'],
  locked: ['#43294a', '#33203c', '#1d1026'],
}
// The other fruits hang, each a little askew. In degrees.
export const tilt = (id) => (inside.includes(id) ? 0 : ((id * 5) % 11) - 5)

const thin = (points) => trace(points.map((point) => [...point, 0]))
const path = (draw) => {
  const piece = new Path2D()
  draw(piece)
  return piece
}
// All pieces of the hide, and the openings in it. An opening knows the level that lights it (0: always lit),
// how far it is from there on the way to the next one, from 0 to 1, and the colour of its light.
let drawing
function plant() {
  const hide = []
  const cuts = []
  const add = (draw) => hide.push(path(draw))
  const cut = (after, place, tint, draw) => cuts.push({ after, place, tint, path: path(draw) })

  // A long leaf in the saz style: one side cut into teeth, the other calm, and the light between its veins.
  const leaf = (after, place, [left, top, angle, length, width, bend, teeth]) => {
    const spine = sweep([left, top], turned(angle), length, turned(bend))
    const side = -Math.sign(bend)
    const belly = (share) => (width / 2) * Math.sin(Math.PI * share ** 0.72) ** 0.9
    if (teeth) {
      const calm = Array.from({ length: 31 }, (_, step) => {
        const share = step / 30
        return spine.at(share * length, -side * belly(share))
      })
      const jagged = Array.from({ length: teeth * 7 }, (_, step) => {
        const rise = (step % 7) / 6
        const share = Math.min(1, 0.12 + ((Math.floor(step / 7) + rise * 1.18) / teeth) * 0.82)
        return spine.at(share * length, side * belly(share) * (0.68 + 0.52 * rise ** 1.5))
      })
      add((piece) => outline(piece, [...calm, ...jagged.reverse()]))
    } else add((piece) => strip(piece, spine, (share) => 2 * belly(share)))
    cut(after, place, leafy, (piece) => {
      if (!teeth || width < 16) return strip(piece, spine, lens(width * 0.25), length * 0.14, length * 0.87)
      const span = (1.15 * length) / teeth
      for (let tooth = 0; tooth < teeth; tooth++) {
        const from = length * (0.09 + (tooth / teeth) * 0.76)
        const reach = belly((from + span * 0.87) / length)
        const slit = lens(Math.min(0.34 * reach + 1, span * 0.26))
        const outward = (far) => (share) => far * side * (width * 0.07 + reach * share)
        strip(piece, spine, slit, from, from + span, outward(0.9))
        strip(piece, spine, slit, from, from + span * 0.92, outward(-0.7))
      }
    })
  }
  // A twig with small leaves by turns.
  const sprig = (after, place, [count, size, ...points]) => {
    const twig = trace(points)
    add((piece) => wood(piece, twig))
    for (let index = 1; index <= count; index++) {
      const along = twig.length * (0.2 + (0.8 * index) / count)
      const side = index === count ? 0 : index % 2 ? 1 : -1
      const length = size * (1.15 - (0.45 * index) / count)
      const blade = sweep(twig.at(along), twig.heading(along) + side * 0.8, length, -side * 0.6)
      add((piece) => strip(piece, blade, flame(length * 0.4)))
      const slit = flame(length * 0.15)
      cut(after, place, leafy, (piece) => strip(piece, blade, slit, length * 0.2, length * 0.8))
    }
  }

  for (const line of trunk.map(trace)) add((piece) => wood(piece, line))
  add((piece) => outline(piece, ground))
  for (const { from, fruits, vein, line: points, leaves = [], sprigs = [] } of boughs) {
    const line = trace(points)
    add((piece) => wood(piece, line))
    const stems = fruits.map((id) => {
      const { left, top } = nodes[id - 1]
      const place = line.nearest(left, top - 60)
      const stem = trace([
        [...line.at(place), 5],
        [left + 1, top - 50, 3.5],
        [left, top - 20, 3],
      ])
      add((piece) => wood(piece, stem))
      return { id, place }
    })
    const stops = [{ id: from, place: line.length * 0.1 }, ...stems, { place: line.length }]
    // The level that lights a place on the bough, and how far it is from there.
    const lighter = (along) => {
      const next = Math.max(
        1,
        stops.findIndex(({ place }) => place > along),
      )
      const [one, other] = [stops[next - 1], stops[next]]
      return [one.id, Math.max(0, (along - one.place) / (other.place - one.place))]
    }
    for (const shape of leaves) leaf(...lighter(line.nearest(...shape)), shape)
    for (const shape of sprigs) sprig(...lighter(line.nearest(...shape[2])), shape)
    if (!vein) continue
    const [step, carve] = veins[vein]
    let along = line.length * 0.1
    for (let count = 0; along < line.length * 0.95 && line.width(along) > 6; count++) {
      const width = line.width(along)
      const [after, share] = lighter(along)
      const tint = mix(yellow, orange, Math.sin(Math.PI * share) ** 0.7)
      cut(after, share, tint, (piece) => carve(piece, line, along, width, count))
      along += width * step + 1.5
    }
  }
  for (const [angle, length, bend] of plumes) {
    const quill = sweep([134, 426], turned(angle), length, turned(bend))
    const eye = length * 0.84
    const place = 0.5 + length / 400
    add((piece) => strip(piece, quill, (share) => 2.5 + share * 3.5, 0, eye))
    add((piece) => strip(piece, quill, lens(19), eye - 22, length))
    cut(13, place, '#7fe0d0', (piece) => strip(piece, quill, flame(10), eye - 12, length * 0.97))
    cut(13, place, '#ffd98a', (piece) => strip(piece, quill, lens(2), length * 0.12, eye - 26))
  }
  for (const [after, width, ...points] of grain) {
    const tint = mix(yellow, orange, (width * 0.31) % 1)
    cut(after, 0.5, tint, (piece) => strip(piece, thin(points), lens(width)))
  }
  for (const [name, left, top, size, angle, after, tint] of worlds) {
    const place = new DOMMatrix().translate(left, top).rotate(angle).scale(size)
    const { hide, cuts } = figures[name]
    // Pieces that overlap are filled one by one, so that their directions do not matter.
    for (const part of hide.split(/(?=M)/)) add((piece) => piece.addPath(new Path2D(part), place))
    cut(after, 1, tint, (piece) => piece.addPath(new Path2D(cuts), place))
  }
  const rooms = inside.map((id) => {
    const { left, top, kind } = nodes[id - 1]
    const place = new DOMMatrix().translate(left, top)
    if (finials[id]) {
      const [over, size] = finials[id]
      cut(id, 0, yellow, (piece) => piece.addPath(new Path2D(finial), place.translate(0, -over).scale(size)))
    }
    const hollow = new Path2D(hollows[id] ?? hollows[kind])
    return { id, left, top, path: path((piece) => piece.addPath(hollow, place)) }
  })
  return { hide, cuts, rooms, stains: stainsOf([...trunk, ...boughs.map(({ line }) => line)]) }
}
// The hide is not black everywhere: where it is thin, a little of the lamp comes through. [left, top, size]
function stainsOf(lines) {
  return lines.flatMap((points, index) => {
    const line = trace(points)
    const spots = Array.from({ length: Math.floor(line.length / 80) }, (_, step) => {
      const along = (step + ((step * 5 + index * 3) % 7) / 7) * 80
      const side = ((step * 3 + index) % 5) / 2 - 1
      const width = line.width(along)
      return [...line.at(along, side * width * 0.36), 14 + width * (0.3 + ((step * 4 + index) % 5) * 0.08)]
    })
    return spots.filter(([, top]) => top < 780)
  })
}

const stateOf = (id, way, open) => (open.has(id) ? 'open' : way.has(id) ? 'done' : 'locked')
// `way` holds the levels whose way on is open, `open` those that wait to be played. The light of the `fresh`
// ones has not run yet, and the hollows it leads to are still dark.
function paintHide(pen, way, open, fresh) {
  const { hide, cuts, rooms, stains } = drawing
  const openings = [...cuts, ...rooms]
  pen.lineJoin = 'round'
  pen.strokeStyle = rim
  pen.lineWidth = 2.2
  for (const piece of hide) pen.stroke(piece)
  pen.fillStyle = ink
  for (const piece of hide) pen.fill(piece)
  pen.globalCompositeOperation = 'source-atop'
  for (const [left, top, size] of stains) {
    const shade = pen.createRadialGradient(left, top, 0, left, top, size)
    shade.addColorStop(0, '#6a2c1040')
    shade.addColorStop(1, '#6a2c1000')
    pen.fillStyle = shade
    pen.fillRect(left - size, top - size, 2 * size, 2 * size)
  }
  for (const { path } of openings) pen.stroke(path)
  pen.globalCompositeOperation = 'destination-out'
  pen.fillStyle = ink
  for (const { path } of openings) pen.fill(path)
  // The light goes under the hide, so that the edges of the openings stay sharp.
  pen.globalCompositeOperation = 'destination-over'
  for (const { after, tint, path } of cuts) {
    pen.fillStyle = !after || (way.has(after) && !fresh.has(after)) ? tint : unlit
    pen.fill(path)
  }
  for (const room of rooms)
    lightRoom(pen, room, fresh.has(nodes[room.id - 1].parent) ? 'locked' : stateOf(room.id, way, open))
  // The frame of the stage stands before the lamps too: it is laid over their light once more.
  const frame = frameSheet()
  pen.save()
  pen.resetTransform()
  if (frame) pen.drawImage(frame, 0, 0, pen.canvas.width, pen.canvas.height)
  pen.restore()
  pen.globalCompositeOperation = 'source-over'
}
function lightRoom(pen, { left, top, path }, state) {
  const shine = pen.createRadialGradient(left, top - 6, 20, left, top - 6, 66)
  hollowLight[state].forEach((color, index) => shine.addColorStop(index / 2, color))
  pen.fillStyle = shine
  pen.fill(path)
}

// The light of a lamp on the cloth, from its heart to its last ring.
function glow(pen, { left, top }, size, strength, colors) {
  const shine = pen.createRadialGradient(left, top, 0, left, top, size)
  for (let step = 0; step <= 12; step++) {
    const reach = step / 12
    const spot = Math.min(reach * (colors.length - 1), colors.length - 1.001)
    const color = mix(colors[Math.floor(spot)], colors[Math.floor(spot) + 1], spot % 1)
    const amount = Math.round(255 * strength * (1 - reach) ** 2 * (1 + 2 * reach))
    shine.addColorStop(reach, color + amount.toString(16).padStart(2, '0'))
  }
  pen.fillStyle = shine
  pen.fillRect(left - size, top - size, 2 * size, 2 * size)
}
// The evening on the cloth. Lamps that are done stand far behind it, and the hills before them. Those that
// wait stand close.
function paintGlow(pen, way, open) {
  const night = pen.createRadialGradient(600, 430, 150, 600, 430, 1000)
  night.addColorStop(0, '#2c0f4c78')
  night.addColorStop(0.5, '#1c0c3c9c')
  night.addColorStop(1, '#0a0418e0')
  pen.fillStyle = night
  pen.fillRect(-2000, -500, 5000, 2500)
  const done = nodes.filter(({ id }) => stateOf(id, way, open) === 'done')
  const share = done.length / nodes.length
  // The trunk hides the middle of its lamps, so these reach further.
  const size = ({ id }) => (inside.includes(id) ? 1.6 : 1)
  if (share === 1) paintSun(pen)
  else {
    const crown = ['#fff0c0', '#ffc65a', '#f08a3c', '#c2476a', '#4a2460']
    glow(pen, { left: 600, top: 420 }, 480 + 400 * share, 0.9 * share ** 1.4, crown)
    const fire = ['#ffbe62', '#f4783c', '#d2446a', '#8a3a86']
    for (const node of done) glow(pen, node, 210 * size(node), 0.7, fire)
  }
  paintHills(pen)
  const white = ['#fff6d8', '#ffd9a0', '#ee8f8c', '#a8508c']
  for (const node of nodes) if (open.has(node.id)) glow(pen, node, 170 * size(node), 0.9, white)
}
// Everything is done: the sun stands behind the crown.
function paintSun(pen) {
  const [left, top] = [600, 360]
  const sky = pen.createRadialGradient(left, top, 0, left, top, 1080)
  const evening = ['#fffbe4', '#ffe48c', '#ffbf50', '#fb9140', '#e65f48', '#b03e68', '#6a2c74', '#331a5a']
  evening.forEach((color, index) => sky.addColorStop(index / 7, color + 'ea'))
  pen.fillStyle = sky
  pen.fillRect(-2000, -500, 5000, 2500)
  const shine = pen.createRadialGradient(left, top, 140, left, top, 860)
  shine.addColorStop(0, '#fffbe4')
  shine.addColorStop(0.5, '#ffe9a068')
  shine.addColorStop(1, '#ffc06a00')
  pen.fillStyle = shine
  pen.beginPath()
  for (let ray = 0; ray < 28; ray++) {
    const angle = (ray / 28) * full
    const half = ray % 2 ? 0.026 : 0.05
    for (const [reach, turn] of [
      [60, 0],
      [900, -half],
      [900, half],
    ])
      pen.lineTo(left + Math.cos(angle + turn) * reach, top + Math.sin(angle + turn) * reach)
    pen.closePath()
  }
  pen.fill()
}
// What is far from the cloth has a large, soft and pale shadow. It is painted small and stretched.
function paintHills(pen) {
  const { width, height } = pen.canvas
  const small = 360 / width
  const far = document.createElement('canvas')
  far.width = 360
  far.height = height * small
  const brush = far.getContext('2d')
  brush.setTransform(new DOMMatrix().scale(small).multiply(pen.getTransform()))
  for (const [color, strength, ...points] of hills) {
    const line = thin(points)
    const crest = Array.from({ length: 121 }, (_, step) => line.at((step / 120) * line.length))
    brush.beginPath()
    outline(brush, [...crest, [2100, 1000], [-900, 1000]])
    brush.globalAlpha = strength
    brush.fillStyle = color
    brush.fill()
  }
  pen.save()
  pen.resetTransform()
  pen.drawImage(soften(far, 2), 0, 0, width, height)
  pen.restore()
}
// A level that is open waits, and its lamp breathes: this layer comes and goes.
function paintBreath(pen, open) {
  for (const node of nodes) if (open.has(node.id)) glow(pen, node, 135, 1, ['#fffef6', '#fff3cc', '#ffe6ae'])
}

// When a level was finished since the last visit, its light runs along the wood to the fruits it has opened.
const run = 900
// It starts when the page has come up to the cloth.
const approach = 380
let known = null
let journey = { start: -run, fresh: new Set() }

// <life-tree way="1 2 3" open="4"> fills the window behind the fruits of the .tree it stands in.
class LifeTree extends HTMLElement {
  connectedCallback() {
    const read = (name) => new Set(this.getAttribute(name).split(' ').filter(Boolean).map(Number))
    this.way = read('way')
    this.open = read('open')
    const fresh = [...this.way].filter((id) => known && !known.has(id))
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (fresh.length && !still) journey = { start: performance.now() + approach, fresh: new Set(fresh) }
    known = this.way
    // The first call comes in the same picture, after the theatre has cut the frame of the page.
    this.sizes = onSize(() => this.draw())
    this.stopRenewing = paintOnReturn(() => this.draw())
  }
  disconnectedCallback() {
    this.sizes.disconnect()
    this.stopRenewing()
  }
  draw() {
    const { way, open } = this
    const field = this.parentElement.getBoundingClientRect()
    const layer = (density, paint, ...state) => {
      const canvas = document.createElement('canvas')
      canvas.width = innerWidth * density
      canvas.height = innerHeight * density
      const pen = canvas.getContext('2d')
      pen.scale(density, density)
      pen.translate(field.left, field.top)
      pen.scale(field.width / 1200, field.height / 850)
      paint(pen, ...state)
      return canvas
    }
    drawing ||= plant()
    const running = performance.now() < journey.start + run
    const fresh = running ? journey.fresh : new Set()
    const breath = layer(0.5, paintBreath, open)
    breath.className = 'breath'
    // The next lamps breathe only when the light has reached them.
    if (running) breath.style.animationDelay = '1.4s'
    // On a very large window the hide is a little less sharp, so that it stays quick.
    const density = Math.min(2, devicePixelRatio, Math.sqrt(9e6 / (innerWidth * innerHeight)))
    const hide = layer(density, paintHide, way, open, fresh)
    this.replaceChildren(layer(0.5, paintGlow, way, open), breath, hide)
    this.classList.toggle('running', running)
    if (!running) return
    const before = new Set([...way].filter((id) => !fresh.has(id)))
    const waited = nodes.filter(({ id, parent }) => !before.has(id) && (!parent || before.has(parent)))
    const past = layer(0.5, paintGlow, before, new Set(waited.map(({ id }) => id)))
    past.onanimationend = () => {
      past.remove()
      this.classList.remove('running')
    }
    this.prepend(past)
    this.follow(hide.getContext('2d'))
  }
  // The openings light up one after the other, and at the end the lamps they lead to.
  follow(pen) {
    const { fresh, start } = journey
    const reached = nodes.filter(({ parent }) => fresh.has(parent)).map(({ id }) => id)
    for (const id of reached)
      this.parentElement.querySelector(`.open[data-action=stone${id}]`)?.classList.add('waking')
    const ahead = drawing.cuts.filter(({ after }) => fresh.has(after))
    ahead.sort((one, other) => one.place - other.place)
    const step = () => {
      const share = (performance.now() - start) / run
      while (ahead.length && ahead[0].place <= share) {
        const { tint, path } = ahead.shift()
        pen.fillStyle = tint
        pen.fill(path)
      }
      if (share < 1 && this.isConnected) return requestAnimationFrame(step)
      for (const room of drawing.rooms)
        if (reached.includes(room.id)) lightRoom(pen, room, stateOf(room.id, this.way, this.open))
    }
    step()
  }
}
customElements.define('life-tree', LifeTree)
