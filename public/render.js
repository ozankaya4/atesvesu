import { liftTop, gateLength, speed, actorHeight } from './physics.js'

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
function brick(left, top, width, base) {
  const span = width / Math.max(1, Math.round(width / 57))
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
  for (const floor of level.floors) brick(floor.left, floor.top, floor.width, floor.depth)
  for (const lift of level.lifts) {
    for (const offset of [15, lift.width - 15]) {
      const position = lift.left + offset
      box(position, lift.top - 151, 5, 170, '#a37d38', 2, '#172222')
      for (let step = 0; step < 14; step++) box(position - 1, lift.top - step * 11, 7, 4, '#4f482c')
    }
  }
  for (const gate of level.gates) {
    box(gate.left - 23, gate.top - 151, 46, 16, '#665f3b', 4, '#221e19')
    box(gate.left - 20, gate.top - 149, 40, 4, metal[gate.channel], 2)
  }
  brush = context
  cached = level
}
const ease = (value) => value * value * (3 - 2 * value)
function door({ left, top }, role, amount, time) {
  const color = tone[role]
  const open = ease(amount)
  brush.save()
  brush.translate(left, top)
  if (open) {
    brush.globalAlpha = open
    light(0, -39, 92, color + 'ce')
    brush.globalAlpha = 1
  }
  box(-35, -83, 70, 84, fade(-83, 84, '#d5b469', '#79633f', '#4b3728'), [33, 33, 2, 2], '#101c19', 4)
  box(-31, -79, 62, 79, '#42362e', [31, 31, 1, 1], '#cfaf63')
  box(-25, -73, 50, 73, fade(-73, 73, color, glow[role], '#fffbd8'), [25, 25, 0, 0], color, 3)
  brush.save()
  brush.clip()
  if (open) {
    for (let i = 0; i < 9; i++) {
      const y = (time * 38 + i * 17) % 69
      box(((i * 13) % 44) - 22, -y, 2, 4, '#fffe', 1)
    }
  }
  for (const side of [-1, 1]) {
    brush.save()
    brush.scale(side, 1)
    brush.translate(26 * open, 0)
    box(0, -74, 27, 75, fade(-74, 75, '#214341', '#102320'), 0, '#051418', 2)
    for (const x of [3, 15]) box(x, -67, 9, 65, '#25423b', 2, '#122621')
    for (const y of [-40, -12]) {
      box(0, y, 27, 6, '#947342', 1, '#3c3020')
      box(1, y, 24, 1.5, '#d8b873')
      box(18, y + 1, 4, 4, '#614728', 2)
    }
    box(3, -28, 7, 7, '#ffd161', 4, '#55391b')
    brush.restore()
  }
  brush.restore()
  box(-29, -3, 58, 4, open > 0.5 ? glow[role] : '#b9985c', 1, '#50381c', 1)
  brush.translate(0, -58)
  box(-14, -14, 28, 28, '#142727', 14, '#d2b373')
  brush.fillStyle = open > 0.55 ? '#fff' : color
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
function lever({ left, top, channel }, angle, moving, active) {
  const color = metal[channel]
  brush.save()
  brush.translate(left, top - 7)
  brush.save()
  brush.rotate(angle * 0.85)
  box(-4, -32, 8, 34, '#a58758', 3, '#101714', 3)
  box(-2, -30, 3, 28, '#fbe5aa', 1)
  if (moving || active) light(0, -32, 30, color + 'bd')
  box(-10, -42, 20, 20, fade(-42, 20, '#fffbd2', color, '#70502f'), 10, '#0a1818', 3)
  box(-5, -39, 8, 5, '#ffffe7', 3)
  if (moving) {
    brush.beginPath()
    brush.arc(0, -32, 15, 0, Math.PI * 2)
    brush.lineWidth = 2
    brush.strokeStyle = glow[0]
    brush.stroke()
  }
  brush.restore()
  box(-21, -4, 42, 11, '#795a33', [6, 6, 1, 1], '#19221e', 3)
  box(-18, -3, 36, 3, color, 2)
  box(-8, -10, 16, 16, active ? color : '#675c4b', 8, '#201b14')
  box(-3, -5, 6, 6, active ? '#fff' : '#271d11', 3)
  brush.restore()
}
function mechanisms(level, state) {
  for (const [index, gate] of level.gates.entries()) {
    const { left, top, channel } = gate
    const offset = gateLength * state.gates[index]
    brush.save()
    brush.beginPath()
    brush.rect(left - 20, top - gateLength, 40, gateLength)
    brush.clip()
    if (offset) {
      light(left, top - gateLength, 38, metal[channel] + '8a')
      box(left - 16, top - 2, 32, 3, metal[channel], 2)
    }
    for (let segment = 0; segment < 6; segment++) {
      const row = top - 23 - segment * 23 - offset
      if (row + 23 < top - gateLength) break
      box(left - 15, row, 30, 22, fade(row, 22, '#98835e', '#4c5146', '#202923'), 3, '#0a1715')
      box(left - 10, row + 4, 20, 3, metal[channel], 1)
    }
    if (offset > 0 && offset < gateLength) {
      light(left, top - offset, 30, metal[channel] + '90')
      box(left - 15, top - offset - 3, 30, 3, '#fff5b5')
    }
    brush.restore()
  }
  for (const [index, pad] of level.pads.entries()) {
    const { left, top, channel } = pad
    const color = metal[channel]
    if (state.active & (1 << channel)) light(left, top - 10, 45, color + '70')
    if (pad.lever) continue
    const offset = 13 - 9 * state.switches[index]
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
  level.exits.forEach((spot, role) => door(spot, role, state.players[role].door, time))
  mechanisms(level, state)
  level.gems.forEach((spot, index) => {
    if (!(state.found & (1 << index))) gem(spot, time)
  })
  for (const role of me === null ? [0, 1] : [1 - me, me]) {
    const actor = state.players[role],
      sprite = dragons[role]
    if (!sprite?.naturalWidth) continue
    const entering = state.finishedAt
      ? ease(Math.min(1, Math.max(0, (state.ticks - state.finishedAt - 10) / 26)))
      : 0
    const run = Math.abs(actor.horizontal) / speed
    const beat = actor.walk ? Math.sin(actor.left * 0.085) : Math.sin(time * 4)
    const hop = actor.grounded ? Math.abs(beat) * 4 * run : 1
    const bump = actor.bump / 11,
      landing = actor.landing / 7,
      push = actor.shove / 12
    const impact = Math.max(0.23 * bump, 0.13 * landing, 0.08 * push)
    brush.save()
    brush.translate(actor.left + (level.exits[role].left - actor.left) * entering, actor.top - 9 * entering)
    brush.globalAlpha = state.dead === role ? 0.3 : 1 - entering * entering
    const scale = 1 - entering * 0.46
    brush.scale(scale, scale)
    light(0, -21, 44, tone[role] + '60')
    if (role === me && !state.finishedAt && !bump)
      poly(
        [
          [-7, -67],
          [7, -67],
          [0, -59],
        ],
        '#fff0a6',
        '#30230e',
      )
    if (bump) {
      for (const x of [-1, 0, 1]) {
        const dx = x * (10 + 14 * (1 - bump))
        const dy = -actorHeight + 3 + (1 - bump) * 6
        poly(
          [
            [dx - 4, dy],
            [dx, dy - 5],
            [dx + 3, dy],
            [dx, dy + 4],
          ],
          '#fff8b1',
          '#aa7137',
          1,
        )
      }
    }
    brush.scale(actor.face * (1 + impact * 0.55), 1 - impact)
    brush.translate(0, -hop)
    brush.rotate((actor.grounded ? run * (beat * 0.045 + 0.065) : actor.velocity * 0.009) + 0.14 * push)
    brush.drawImage(sprite, -34, -51 + beat, 62, 53 - beat)
    brush.restore()
  }
  // Draw handles in front so a player crossing the pivot cannot obscure the throw.
  for (const [index, pad] of level.pads.entries()) {
    if (pad.lever)
      lever(
        pad,
        state.switches[index],
        Math.abs(state.levers[index] - state.switches[index]) > 0.001,
        state.latches & (1 << pad.channel),
      )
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
