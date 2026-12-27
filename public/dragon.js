import { speed, jumpSpeed, plateRise } from './physics.js'

// Our menu dragons use a 102 × 88 drawing grid. The ankles and spine are
// posed here independently, with the origin directly below the hips.
const scale = 0.62
const stride = 64
const stance = 0.38
const palettes = [
  {
    ink: '#49141a',
    shadow: '#9c2119',
    base: '#ff5021',
    light: '#ffac26',
    rim: '#ffdb29',
    belly: '#ffe494',
    dark: '#c2191a',
  },
  {
    ink: '#05244f',
    shadow: '#075c95',
    base: '#0bdced',
    light: '#84fffb',
    rim: '#a1ffff',
    belly: '#c2fff8',
    dark: '#006fb2',
  },
]
const unit = (x) => Math.min(1, Math.max(0, x))
const smooth = (x) => x * x * (3 - 2 * x)
const paths = new Map()

// In the contact phase the paw travels backwards exactly as far as the
// body moves forwards. The return swing lifts it clear of the stone.
export function footPose(actor, front, near) {
  const direction = front ? 1 : -1
  if (!actor.grounded) {
    const rising = unit(-actor.velocity / (jumpSpeed * 0.84))
    const falling = unit(actor.velocity / (jumpSpeed * 0.84))
    const tuck = 1 - Math.max(rising, falling)
    return {
      x: direction * (6 + 5 * falling) - rising * 10 + (near ? 2 : -2),
      lift: 2 + tuck * 6 + rising * (front ? 7 : -3) + falling * (front ? -2 : 2),
      tilt: rising * 0.45 + direction * tuck * 0.24 - falling * 0.22,
    }
  }
  const phase = (actor.distance / stride + (front === near ? 0.08 : 0.58)) % 1
  const swing = unit((phase - stance) / (1 - stance))
  const moving = actor.sliding ? 0 : unit(Math.abs(actor.horizontal) / (speed * 0.29))
  const lift = Math.sin(Math.PI * swing) * moving
  return {
    x: (phase < stance ? stance / 2 - phase : stance * (smooth(swing) - 0.5)) * stride * moving,
    lift: lift * (5.5 + (3 * Math.abs(actor.horizontal)) / speed),
    tilt: lift * (0.8 - 1.25 * swing),
  }
}

function paint(ctx, shape, fill, edge, weight = 2.4) {
  if (!paths.has(shape)) paths.set(shape, new Path2D(shape))
  const path = paths.get(shape)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill(path)
  }
  if (edge) {
    ctx.strokeStyle = edge
    ctx.lineWidth = weight
    ctx.stroke(path)
  }
}
function shade(ctx, y, end, ...colors) {
  const fill = ctx.createLinearGradient(0, y, 0, end)
  colors.forEach((c, i) => fill.addColorStop(i / (colors.length - 1), c))
  return fill
}
function oval(ctx, x, y, w, h, fill, edge) {
  ctx.beginPath()
  ctx.ellipse(x, y, w, h, 0, 0, 2 * Math.PI)
  ctx.fillStyle = fill
  ctx.fill()
  if (edge) {
    ctx.strokeStyle = edge
    ctx.lineWidth = 2.3
    ctx.stroke()
  }
}

function leg(ctx, c, actor, front, near, bob, contact) {
  const pose = footPose(actor, front, near)
  const hip = (front ? 65 : 39) + (near ? -2 : 4)
  const shoulder = 58 + bob
  const brace = actor.grounded ? actor.strain : 0
  const spread = brace * (front ? 5 : -14)
  let foot = hip + (pose.x * (1 - brace * 0.7)) / scale + (front ? 1 : -2) + spread
  let ankle = 78 - (pose.lift * (1 - brace * 0.88)) / scale
  if (contact?.plate) {
    // Rest each paw on the bevel, even when the two feet straddle its crest.
    const dx = actor.left - contact.plate.left + actor.face * (foot - 54) * scale
    const support = plateRise(dx, contact.depression)
    ankle -= (support - (contact.plate.top - actor.top)) / scale
  }
  if (front && near && contact?.grip) {
    const reach = Math.min(1, brace * 1.8)
    foot += (54 + (contact.grip.x - 5) / scale - foot) * reach
    ankle += (84 + (contact.grip.y + 9) / scale - ankle) * reach
    pose.tilt = -0.62 * reach
  }
  // Opposing elbow and knee bends keep the leg connected while the paw swings.
  const bend = Math.sqrt(Math.max(0, 26 ** 2 - (ankle - shoulder) ** 2 - (foot - hip) ** 2)) * 0.4
  const knee = (hip + foot) * 0.5 + (front ? -1 : 1) * bend
  const mid = (shoulder + ankle) * 0.5 + (near && front && contact?.grip ? 13 : -1)
  const color = near ? shade(ctx, shoulder - 3, ankle + 5, c.light, c.base, c.dark) : c.shadow
  for (const [line, width] of [
    [c.ink, 16],
    [color, 11.5],
  ]) {
    ctx.beginPath()
    ctx.moveTo(hip, shoulder)
    ctx.quadraticCurveTo(knee, mid, foot, ankle)
    ctx.lineWidth = width
    ctx.strokeStyle = line
    ctx.stroke()
  }
  ctx.save()
  ctx.translate(foot, ankle)
  ctx.rotate(pose.tilt)
  paint(ctx, 'M-6 -3 Q-9 5 -4 6 L8 6 Q12 5 9 0 Q7 -4 2 -4', near ? c.base : c.shadow, c.ink, 2.1)
  if (near) {
    paint(ctx, 'M2 0 Q6 -2 7 2 L7 3 L3 3Z', c.belly)
    paint(ctx, 'M-3 4 L-2 1', null, c.dark, 1.5)
  }
  ctx.restore()
}

function head(ctx, c, role, blink, ouch, effort) {
  const draw = (shape, color, edge = c.ink, width) => paint(ctx, shape, color, edge, width)
  draw(
    'M49 32 Q41 21 29 23 Q25 28 21 31 Q20 18 34 17 C50 17 57 16 45 2 Q67 6 70 19 Q76 9 74 7 Q86 14 83 32Z',
    shade(ctx, 2, 32, c.rim, c.light, c.base),
    c.dark,
  )
  draw('M39 20 Q59 21 55 10 L68 22', null, c.rim, 4)
  draw(
    'M45 38 Q48 21 71 21 Q89 21 91 41 Q103 47 95 55 Q89 64 65 63 Q40 61 42 41Z',
    shade(ctx, 21, 63, c.light, c.base, c.dark),
  )
  draw(role ? 'M52 30 Q36 23 24 31 L34 36 27 43 Q43 48 53 35Z' : 'M53 32 Q38 30 31 15 Q29 31 46 38Z', c.belly)
  draw('M58 54 Q62 49 79 49 Q88 46 96 46 Q103 54 89 59 Q70 67 56 56Z', c.belly, null)
  draw('M44 44 34 41 Q33 52 51 54', c.light)
  draw('M49 51l5 -1', null, c.rim, 3)
  if (effort > 0.52 && !ouch) {
    // Narrow the eyes, lower the brow and clench the jaw under load.
    draw('M59 37 Q66 39 74 43 L62 45 M85 37 L90 41', null, c.ink, 3.8)
    draw('M78 54 Q85 50 92 53 L91 57 Q85 56 79 58Z', '#fffdf2', c.ink, 1.8)
    draw('M85 53 L85 56', null, c.ink, 1.2)
  } else if (ouch) {
    draw('M60 35 L73 42 61 46 M86 36 L91 41 86 43', null, c.ink, 3.6)
    oval(ctx, 85, 55, 3.6, 4, c.ink)
  } else {
    if (blink) draw('M59 41 Q68 47 76 40 M85 39 L90 38', null, c.ink, 3)
    else {
      oval(ctx, 68, 40, 9.6, 11.3, '#fffdf6', c.ink)
      oval(ctx, 71, 40, 6.4, 9.2, c.ink)
      oval(ctx, 70, 36, 3.3, 3.7, '#fff')
      oval(ctx, 88, 38, 3.2, 6.8, c.ink)
      oval(ctx, 88, 36, 1.8, 1.8, '#fff')
    }
    draw('M79 53 Q85 58 92 52 M93 46l1 1', null, c.ink, 1.8)
  }
}

export function dragon(ctx, actor, role, time, dying = false, contact = null) {
  const c = palettes[role]
  const run = actor.sliding ? 0 : Math.min(1, Math.abs(actor.horizontal) / speed)
  const phase = (actor.distance / stride) * 2 * Math.PI
  const breath = Math.sin(time * 4 + role * 2)
  const landing = actor.landing / 7
  const bump = actor.bump / 11
  const push = actor.grounded && !dying ? actor.strain : 0
  const shake = push * Math.sin(time * 64)
  const load = actor.load
  const slope = actor.slope
  const compress = Math.max(landing * 0.16, bump * 0.22, push * 0.21, load * 0.18)
  const bob = actor.grounded ? Math.sin(phase * 2) * run * 3.5 + breath * (1 - run) * 1.3 + shake * 1.45 : 0
  const pitch = actor.grounded
    ? run * 0.08 + push * 0.23 - slope * 0.38 + load * 0.1
    : (actor.velocity / jumpSpeed) * 0.2
  ctx.save()
  ctx.scale(actor.face * scale, scale)
  ctx.translate(-54, -84)
  ctx.lineJoin = ctx.lineCap = 'round'
  // Far legs, tail, trunk, near legs and head overlap in that order.
  for (const front of [true, false]) leg(ctx, c, actor, front, false, bob + compress * 34, contact)
  ctx.save()
  ctx.translate(53 + push * 4, 59 + bob + compress * 34)
  ctx.scale(1 + compress * 0.32, 1 - compress)
  ctx.rotate(pitch * 0.48)
  ctx.translate(-53, -59)
  ctx.save()
  ctx.translate(43, 61)
  ctx.rotate(
    0.15 * breath +
      push * 0.46 +
      shake * 0.06 +
      run * (0.34 + 0.14 * Math.sin(phase)) +
      (actor.grounded ? 0 : (-actor.velocity / jumpSpeed) * 0.4),
  )
  ctx.translate(-43, -61)
  paint(ctx, 'M47 56 Q17 75 12 44 C0 63 19 81 50 70', shade(ctx, 44, 74, c.light, c.base, c.dark), c.ink)
  paint(
    ctx,
    role
      ? 'M13 53 C-6 37 6 17 20 24 Q29 29 20 37 Q20 29 14 33 C5 40 26 45 13 53'
      : 'M14 52 C-6 48 16 30 5 22 Q26 31 19 42 L26 38 Q25 52 14 52',
    shade(ctx, 22, 52, c.rim, c.light, c.base),
    c.dark,
  )
  paint(ctx, 'M12 46 Q8 43 13 35', null, c.belly)
  ctx.restore()
  paint(
    ctx,
    'M28 61 Q30 43 54 43 Q76 42 77 57 Q79 70 54 71 Q27 73 28 61Z',
    shade(ctx, 42, 72, c.light, c.base, c.dark),
    c.ink,
  )
  paint(ctx, 'M48 64 Q61 62 74 54 Q78 68 56 69Z', c.belly, null)
  paint(ctx, 'M24 56 Q38 58 44 45 Q43 62 24 56Z', c.light, c.ink)
  ctx.restore()
  leg(ctx, c, actor, false, true, bob + compress * 34, contact)
  if (!contact?.grip) leg(ctx, c, actor, true, true, bob + compress * 34, contact)
  ctx.save()
  ctx.translate(62 + run * 2 + push * 3 + shake * 1.3, 51 + bob * 0.68 + compress * 45 - slope * 3)
  ctx.rotate(pitch)
  ctx.scale(1 + compress * 0.23, 1 - compress * 0.38)
  ctx.translate(-62, -53)
  head(ctx, c, role, (time + 0.61 * role) % 3.75 < 0.1, dying || bump > 0.36, Math.max(push, load * 0.6))
  ctx.restore()
  if (contact?.grip) leg(ctx, c, actor, true, true, bob + compress * 34, contact)
  ctx.restore()
}
