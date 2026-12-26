import { liftTop } from './physics.js'

const image = (path) => {
  const sprite = new Image()
  sprite.src = '/art/' + path
  return sprite
}
const hall = image('hall.webp')
const dragons = [image('fire.svg'), image('water.svg')]
const tone = ['#ff6030', '#20daff', '#91f147']
const glow = ['#ffd14b', '#adffff', '#efff56']
const metal = ['#ffcf45', '#df80ff', '#5ef6c5', '#ff7493']
const context = document.querySelector('#game').getContext('2d')
let brush = context
const backdrop = document.createElement('canvas')
backdrop.width = 1200
backdrop.height = 680
let cached
hall.onload = () => {
  cached = null
}
function box(left, top, width, height, fill, radius = 0, stroke = null, line = 2) {
  brush.beginPath()
  brush.roundRect(left, top, width, height, radius)
  brush.fillStyle = fill
  brush.fill()
  if (stroke) {
    brush.strokeStyle = stroke
    brush.lineWidth = line
    brush.stroke()
  }
}
function poly(points, fill, stroke, weight = 2) {
  brush.beginPath()
  for (const [left, top] of points) brush.lineTo(left, top)
  brush.closePath()
  brush.fillStyle = fill
  brush.fill()
  if (stroke) {
    brush.strokeStyle = stroke
    brush.lineWidth = weight
    brush.stroke()
  }
}
function fade(top, height, ...colors) {
  const gradient = brush.createLinearGradient(0, top, 0, top + height)
  colors.forEach((color, index) => gradient.addColorStop(index / (colors.length - 1), color))
  return gradient
}
function light(left, top, size, color) {
  const halo = brush.createRadialGradient(left, top, 0, left, top, size)
  halo.addColorStop(0, color)
  halo.addColorStop(1, 'transparent')
  brush.fillStyle = halo
  brush.fillRect(left - size, top - size, 2 * size, 2 * size)
}
function brick(left, top, width) {
  const span = width / Math.max(1, Math.round(width / 57))
  const base = top > 630 ? 44 : 31
  box(left, top, width, base, '#102420', 4, '#061716', 3)
  for (let offset = 0; offset < width - 1; offset += span) {
    const start = left + offset
    const seed = Math.round(Math.abs(Math.sin(start * 41 + top)) * 17)
    box(
      start + 1,
      top + 3,
      span - 2,
      base - 6,
      fade(top, base, '#b6a76a', '#6c7053', '#354640'),
      4,
      '#152d26',
    )
    box(start + 4, top + 6, span - 9, 3, '#d2be79aa', 1)
    poly(
      [
        [start + 4, top + base - 7],
        [start + span * 0.4, top + base - 11],
        [start + span * 0.6, top + base - 9],
        [start + span - 5, top + base - 15],
        [start + span - 4, top + base - 6],
      ],
      '#243c375c',
    )
    if (seed % 4 === 0) {
      const mid = start + span / 2
      poly(
        [
          [mid - 8, top + 16],
          [mid, top + 9],
          [mid + 8, top + 16],
          [mid, top + 22],
        ],
        '#485640',
        '#374937',
      )
      box(mid - 2, top + 14, 4, 4, '#867f50', 1)
    }
    if (seed % 3 === 1) {
      const vine = start + span * 0.7
      box(vine, top + base - 3, 2, seed + 11, '#43662c')
      for (let count = 0; count < 3; count++) {
        const hang = top + base + count * 6
        poly(
          [
            [vine, hang],
            [vine + (count % 2 ? 8 : -8), hang - 2],
            [vine + 1, hang + 7],
          ],
          '#659632',
          '#264425',
          1,
        )
      }
    }
    const length = span * 0.28 + seed
    box(start + 1, top - 2, length, 6, '#6e9c32', 3)
    box(start + 2, top - 2, length - 3, 2, '#c3d954', 1)
    if (seed % 2)
      poly(
        [
          [start + 8, top],
          [start + 4, top - 10],
          [start + 13, top - 4],
          [start + 17, top - 13],
          [start + 17, top],
        ],
        '#79ae34',
      )
  }
  box(left + 1, top - 1, width - 2, 2, '#dae68fbb')
}
function base(level) {
  brush = backdrop.getContext('2d')
  brush.fillStyle = '#082b2a'
  brush.fillRect(0, 0, 1200, 680)
  if (hall.naturalWidth) brush.drawImage(hall, 0, 0, 1200, 680)
  box(0, 0, 1200, 680, '#001f25a8')
  for (const floor of level.floors) brick(floor.left, floor.top, floor.width)
  for (const lift of level.lifts) {
    for (const offset of [15, lift.width - 15]) {
      const position = lift.left + offset
      box(position, lift.top - 151, 5, 170, '#a37d38', 2, '#172222')
      for (let step = 0; step < 14; step++) box(position - 1, lift.top - step * 11, 7, 4, '#4f482c')
    }
  }
  for (const gate of level.gates) {
    box(gate.left - 10, gate.top - 148, 20, 148, '#05191ab8', 3, '#b18755')
    box(gate.left - 23, gate.top - 151, 46, 16, '#665f3b', 4, '#221e19')
    box(gate.left - 20, gate.top - 149, 40, 4, metal[gate.channel], 2)
  }
  brush = context
  cached = level
}
function door({ left, top }, role, ready) {
  const color = tone[role]
  brush.save()
  brush.translate(left, top)
  if (ready) light(0, -39, 83, color + 'b0')
  box(-35, -83, 70, 84, '#79633f', [33, 33, 2, 2], '#101c19', 4)
  box(-31, -79, 62, 79, '#42362e', [31, 31, 1, 1], '#cfaf63')
  box(-25, -73, 50, 73, ready ? fade(-73, 73, '#fffcca', color) : '#051418', [25, 25, 0, 0], color, 3)
  if (!ready) {
    for (const offset of [-14, 0, 14]) box(offset - 5, -47, 10, 46, '#17312f', 3)
    box(-22, -30, 44, 5, '#947342', 1)
    box(-3, -27, 6, 6, '#ffd161', 3)
  }
  brush.translate(0, -58)
  brush.fillStyle = ready ? '#ffffff' : color
  brush.fill(
    new Path2D(
      role
        ? 'M0 -11 C-2 -5 -10 1 -8 6 Q0 16 8 6 C10 1 3 -4 0 -11'
        : 'M-2 -12 Q6 -6 5 0 L9 -3 Q12 11 0 11 Q-12 10 -8 -4 L-5 1 Q0 -5 -2 -12',
    ),
  )
  brush.restore()
}
function gem({ left, top, role }, time) {
  const color = role === 2 ? '#f2ffff' : tone[role]
  const rim = role === 2 ? '#e6dbff' : glow[role]
  brush.save()
  brush.translate(left, top + Math.sin(time * 3 + left) * 2.6)
  light(0, 0, 29, color + '94')
  poly(
    [
      [-14, -4],
      [-7, -11],
      [7, -11],
      [14, -4],
      [0, 12],
    ],
    color,
    '#191e2a',
    3,
  )
  poly(
    [
      [-14, -4],
      [-7, -11],
      [7, -11],
      [14, -4],
    ],
    rim,
  )
  poly(
    [
      [-6, -4],
      [0, 12],
      [-14, -4],
    ],
    '#fff8',
  )
  poly(
    [
      [6, -4],
      [14, -4],
      [0, 12],
    ],
    '#20204a80',
  )
  poly(
    [
      [-6, -4],
      [0, -11],
      [6, -4],
    ],
    '#fff',
  )
  brush.restore()
}
function pool({ left, top, width, role }, time) {
  const color = tone[role]
  box(
    left,
    top - 3,
    width,
    20,
    fade(top, 18, color, ['#ba2505', '#0063c0', '#358415'][role]),
    [1, 1, 9, 9],
    '#17251d',
    3,
  )
  box(left, top - 18, width, 18, fade(top - 18, 18, color + '00', color + '55'))
  brush.beginPath()
  for (let offset = 0; offset <= width; offset += 2)
    brush.lineTo(left + offset, top - 3 + 2 * Math.sin(offset / 8 + time * 4))
  brush.strokeStyle = glow[role]
  brush.lineWidth = 4
  brush.stroke()
  for (let count = 1; count < width / 10; count++) {
    const column = left + count * 10
    const wave = Math.sin(column * 15 + time * 2)
    box(column - 4, top + 5 + wave * 3, 7, 2, glow[role] + 'ab', 1)
    if (wave > 0.6) box(column, top - 8 - 16 * (wave - 0.6), 3, 4, glow[role], 2)
  }
}
function mechanisms(level, state) {
  for (const gate of level.gates) {
    const { left, top, channel } = gate
    const active = state.active & (1 << channel)
    if (!active) {
      for (let index = 0; index < 6; index++) {
        const row = top - 24 - index * 23
        box(left - 15, row, 30, 22, fade(row, 22, '#98835e', '#4c5146', '#202923'), 3, '#0a1715')
        box(left - 10, row + 4, 20, 3, metal[channel], 1)
      }
    } else {
      box(left - 3, top - 133, 6, 133, metal[channel] + '44', 3)
    }
  }
  for (const pad of level.pads) {
    const { left, top, channel } = pad
    const active = state.active & (1 << channel)
    const color = metal[channel]
    if (active) light(left, top - 10, 45, color + '70')
    if (pad.lever) {
      const reach = active ? 14 : -14
      poly(
        [
          [left - 4, top - 4],
          [left + reach - 4, top - 33],
          [left + reach + 4, top - 33],
          [left + 4, top - 4],
        ],
        '#cdb68f',
        '#0d1511',
      )
      box(left + reach - 9, top - 43, 18, 18, color, 10, '#19221e', 3)
      box(left + reach - 5, top - 40, 7, 4, '#fff', 2)
    }
    const offset = pad.lever ? 10 : active ? 4 : 13
    box(left - 23, top - offset, 46, offset, color, [6, 6, 1, 1], '#241f13', 3)
    box(left - 21, top - offset, 42, 3, '#fff9', 2)
  }
  for (const { left, top } of state.crates) {
    box(left - 23, top - 46, 46, 46, '#965628', 4, '#291d15', 3)
    box(left - 18, top - 41, 36, 36, '#563620', 2, '#e6ab5e')
    for (const dir of [-1, 1])
      poly(
        [
          [left - 17 * dir, top - 39],
          [left - 11 * dir, top - 39],
          [left + 17 * dir, top - 7],
          [left + 10 * dir, top - 7],
        ],
        '#d49d5b',
      )
  }
  for (const lift of level.lifts) {
    const top = liftTop(lift.top, state.ticks)
    box(lift.left, top, lift.width, 18, '#74471d', 3, '#161d16', 3)
    box(lift.left + 1, top, lift.width - 2, 6, '#ffe582', 3)
    for (let offset = 14; offset < lift.width - 5; offset += 21)
      box(lift.left + offset, top + 9, 6, 6, '#eca426', 2)
  }
}

export function render(level, state, me, time) {
  if (!state) return
  if (cached !== level) base(level)
  brush.drawImage(backdrop, 0, 0)
  for (let count = 0; count < 36; count++) {
    const left = (count * 361 + Math.cos(time + count) * 12) % 1200
    const top = 680 - ((time * 12 + count * 193) % 680)
    box(left, top, 2, 2, '#ffea8b99', 1)
  }
  level.pools.forEach((spot) => pool(spot, time))
  level.exits.forEach((spot, role) => door(spot, role, state.players[role].ready))
  mechanisms(level, state)
  level.gems.forEach((spot, index) => {
    if (!(state.found & (1 << index))) gem(spot, time)
  })
  for (const role of me === null ? [0, 1] : [1 - me, me]) {
    const actor = state.players[role],
      sprite = dragons[role]
    if (!sprite?.naturalWidth) continue
    const beat = Math.sin(time * (actor.walk ? 21 : 4))
    const hop = actor.grounded ? (actor.walk ? Math.abs(beat) * 4 : 0) : 1
    brush.save()
    brush.translate(actor.left, actor.top)
    light(0, -21, 44, tone[role] + '60')
    if (role === me)
      poly(
        [
          [-7, -67],
          [7, -67],
          [0, -59],
        ],
        '#fff0a6',
        '#30230e',
      )
    if (state.dead === role) brush.globalAlpha = 0.3
    brush.scale(actor.face, 1)
    brush.translate(0, -hop)
    brush.rotate(actor.grounded ? actor.walk * beat * 0.045 : actor.velocity * 0.009)
    brush.drawImage(sprite, -34, -51 + beat, 62, 53 - beat)
    brush.restore()
  }
}

export function dust() {
  const canvas = document.querySelector('#motes')
  const effect = canvas.getContext('2d')
  const specks = Array.from({ length: 54 }, () => [Math.random(), Math.random(), Math.random() * 2 + 0.6])
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  function animate(stamp) {
    requestAnimationFrame(animate)
    if (!document.querySelector('#playfield').hidden || document.hidden) return
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
      canvas.width = innerWidth
      canvas.height = innerHeight
    }
    effect.clearRect(0, 0, innerWidth, innerHeight)
    for (const [column, row, size] of specks) {
      const left = column * innerWidth + Math.sin(row * 12 + stamp * 0.0009) * 12
      const top = innerHeight - ((row * innerHeight + stamp * 0.011 * size) % innerHeight)
      effect.globalAlpha = 0.42 + 0.37 * Math.sin(size * stamp * 0.001 + column * 17)
      effect.fillStyle = effect.shadowColor = column > 0.67 ? '#8bfdff' : '#ffda67'
      effect.shadowBlur = 6
      effect.beginPath()
      effect.arc(left, top, size, 0, Math.PI * 2)
      effect.fill()
    }
  }
  requestAnimationFrame(animate)
}
