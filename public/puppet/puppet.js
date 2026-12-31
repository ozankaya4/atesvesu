import { speed, jumpSpeed, plateRise } from '../physics.js'
import { footPose } from './stride.js'
import { shape, mix } from '../scene/leather.js'

// Two puppets of dyed hide on a grid of 102 by 88, with the origin directly below the hips.
const scale = 0.62
const stride = 64
const cast = [
  { ink: '#240705', deep: '#a31712', hide: '#e63a17', bright: '#ff7a18', crest: '#ffb81f', cut: '#fff0b4' },
  { ink: '#04142a', deep: '#0a4f93', hide: '#1284c4', bright: '#25b9d2', crest: '#8feadd', cut: '#f2fff2' },
]
function piece(brush, data, fill, line, weight = 2.6) {
  const outline = shape(data)
  if (fill) {
    brush.fillStyle = fill
    brush.fill(outline)
  }
  if (line) {
    brush.strokeStyle = line
    brush.lineWidth = weight
    brush.stroke(outline)
  }
}
function wash(brush, from, to, ...colors) {
  const fill = brush.createLinearGradient(...from, ...to)
  colors.forEach((color, index) => fill.addColorStop(index / (colors.length - 1), color))
  return fill
}
const cutout = (brush, look, data) => piece(brush, data, look.cut)
const rivet = (brush, look, left, top, radius = 2.7) => {
  brush.beginPath()
  brush.arc(left, top, radius, 0, Math.PI * 2)
  brush.fillStyle = look.cut
  brush.fill()
  brush.lineWidth = 2
  brush.strokeStyle = look.ink
  brush.stroke()
}
function leg(brush, look, role, actor, front, near, bob, contact) {
  const pose = footPose(actor, front, near)
  const hip = (front ? 64 : 38) + (near ? -1 : 5)
  const shoulder = 58 + bob
  const brace = actor.grounded ? actor.strain : 0
  let foot = hip + (pose.x * (1 - brace * 0.7)) / scale + (front ? 1 : -2) + brace * (front ? 5 : -14)
  let ankle = 78 - (pose.lift * (1 - brace * 0.88)) / scale
  if (contact?.plate) {
    const across = actor.left - contact.plate.left + actor.face * (foot - 54) * scale
    ankle -= (plateRise(across, contact.depression) - (contact.plate.top - actor.top)) / scale
  }
  if (front && near && contact?.grip) {
    const reach = Math.min(1, brace * 1.8)
    foot += (54 + (contact.grip.x - 5) / scale - foot) * reach
    ankle += (84 + (contact.grip.y + 9) / scale - ankle) * reach
    pose.tilt = -0.62 * reach
  }
  const bend = Math.sqrt(Math.max(0, 26 ** 2 - (ankle - shoulder) ** 2 - (foot - hip) ** 2)) * 0.5
  const knee = (hip + foot) * 0.5 + (front ? -1 : 1) * bend
  const middle = (shoulder + ankle) * 0.5 + (near && front && contact?.grip ? 13 : -1)
  const color = near
    ? wash(brush, [0, shoulder - 6], [0, ankle + 6], look.bright, look.hide, look.deep)
    : look.deep
  // The limb narrows from the thigh to the ankle.
  const limb = (grow) => {
    const across = ankle - shoulder
    const along = foot - hip
    const length = Math.hypot(across, along) || 1
    const [aside, up] = [across / length, -along / length]
    const thigh = (front ? 7.4 : 9.4) + grow
    const shin = 3.6 + grow
    brush.beginPath()
    brush.moveTo(hip - aside * thigh, shoulder - up * thigh)
    brush.quadraticCurveTo(
      knee - aside * (thigh * 0.72),
      middle - up * thigh * 0.72,
      foot - aside * shin,
      ankle - up * shin,
    )
    brush.lineTo(foot + aside * shin, ankle + up * shin)
    brush.quadraticCurveTo(
      knee + aside * (thigh * 0.72),
      middle + up * thigh * 0.72,
      hip + aside * thigh,
      shoulder + up * thigh,
    )
    brush.arc(hip, shoulder, thigh, Math.atan2(up, aside), Math.atan2(-up, -aside), true)
    brush.closePath()
  }
  limb(1.5)
  brush.fillStyle = look.ink
  brush.fill()
  limb(-1.1)
  brush.fillStyle = color
  brush.fill()
  brush.save()
  brush.translate(foot, ankle)
  brush.rotate(pose.tilt)
  // Three claws, the way a saz dragon has them.
  piece(
    brush,
    'M-5 -3 Q-8 4 -6 6 L-2 4.4 L0 6.4 L4 4.4 L6 6.4 L9 4.6 L12.5 6 Q12 0 6 -2 Q1 -5 -5 -3Z',
    near ? look.hide : look.deep,
    look.ink,
    2.2,
  )
  brush.restore()
  if (near) rivet(brush, look, hip, shoulder)
}
const parts = [
  {
    // A tail that burns, a mane of tongues and a round ruff under the chin.
    tail: 'M48 57 C34 72 14 70 13 52 C13 44 18 41 19 35 C22 43 22 47 20 52 C19 62 34 62 42 52Z',
    flame:
      'M14 54 C2 50 2 38 8 32 C8 38 11 38 12 35 C14 28 10 22 5 17 C16 18 21 25 20 32 C23 30 23 26 22 23 C30 32 28 48 14 54Z',
    flameCut: 'M13 47 C8 44 9 39 12 36 C13 41 17 38 17 33 C21 38 19 45 13 47Z',
    mane: 'M42 50 C33 49 29 42 23 41 C29 38 30 36 29 31 C24 28 22 22 16 19 C24 17 29 18 32 21 C32 14 29 9 24 4 C35 5 43 10 46 17 C50 13 51 8 49 1 C59 6 64 14 64 23 L58 40Z',
    maneCut: 'M44 40 C38 37 35 33 34 27 C39 29 43 32 47 37Z M53 28 C49 23 49 18 52 12 C56 17 57 22 57 27Z',
    horn: 'M57 24 C52 14 42 11 34 13 C42 15 46 20 48 29Z',
    skull:
      'M44 44 C44 28 55 20 69 21 C77 21 81 26 84 31 C92 33 97 38 96 44 C97 46 96 48 94 49 C92 57 83 62 72 62 C56 63 44 57 44 44Z',
    chin: 'M64 58 C70 60 80 59 87 55 C87 63 81 70 73 71 C71 67 68 71 65 71 C64 67 60 69 57 67 C58 62 60 59 64 58Z',
    cheek: 'M51 45 C51 39 56 37 60 40 C56 41 56 46 60 49 C55 51 51 49 51 45Z',
  },
  {
    // A fish tail, a mane of breaking waves and a pointed beard that curls up.
    tail: 'M48 57 C36 74 12 74 10 56 C9 46 18 40 24 44 C18 46 16 51 19 56 C23 63 35 60 42 52Z',
    flame:
      'M22 46 C12 46 8 40 10 32 C4 34 0 31 -1 25 C5 28 10 26 13 21 C15 15 21 13 27 16 C22 18 21 23 24 27 C30 33 30 42 22 46Z',
    flameCut: 'M19 40 C14 38 14 33 18 29 C18 33 22 36 21 40Z M14 27 C16 23 19 21 21 21 C18 24 18 26 18 28Z',
    mane: 'M43 50 C32 52 23 46 24 37 C27 41 32 41 34 38 C24 37 20 28 24 20 C27 26 32 28 36 25 C31 16 37 6 47 5 C43 10 45 15 49 16 C53 8 61 6 67 11 C62 12 61 17 64 23 L58 40Z',
    maneCut: 'M43 42 C36 42 31 38 30 32 C35 36 41 35 45 38Z M50 28 C44 27 41 21 43 15 C46 20 51 21 55 25Z',
    horn: 'M56 26 C48 22 38 25 33 32 C41 30 45 33 48 38Z',
    skull:
      'M44 44 C44 28 55 20 69 21 C78 21 83 26 85 32 C93 34 98 39 97 44 C98 46 97 48 95 49 C92 57 83 62 72 62 C56 63 44 57 44 44Z',
    chin: 'M66 59 C74 61 83 59 89 55 C90 62 95 66 101 64 C98 71 89 73 82 70 C75 68 69 65 66 59Z',
    cheek: 'M50 46 C50 40 55 37 60 39 C57 41 57 43 60 45 C57 46 57 49 59 51 C54 52 50 50 50 46Z',
  },
]
function face(brush, look, role, blink, hurt, effort) {
  const set = parts[role]
  piece(brush, set.mane, wash(brush, [20, 6], [60, 50], look.crest, look.bright, look.hide), look.ink, 2.8)
  cutout(brush, look, set.maneCut)
  piece(brush, set.chin, role ? look.deep : look.crest, look.ink, 2.4)
  piece(brush, set.skull, wash(brush, [60, 20], [72, 64], look.bright, look.hide, look.deep), look.ink, 3)
  piece(brush, set.horn, look.crest, look.ink, 2.4)
  cutout(brush, look, set.cheek)
  // The eye of a shadow puppet: an almond in profile under one bold brow.
  if (hurt) piece(brush, 'M66 32 L76 40 M76 32 L66 40', null, look.ink, 3.6)
  else if (blink) piece(brush, 'M63 38 Q71 43 80 37', null, look.ink, 3.2)
  else {
    piece(brush, 'M61 38 C65 29 77 28 83 36 C78 44 67 45 61 38Z', '#fffbe6', look.ink, 2.4)
    piece(brush, 'M70 31 C76 30 79 33 79 37 C78 41 74 43 70 42 C67 39 67 34 70 31Z', look.ink)
    piece(brush, 'M73 33 a2 2 0 1 0 .1 0Z', '#fffbe6')
  }
  const lower = effort > 0.5 ? 4 : 0
  brush.save()
  brush.translate(0, lower)
  piece(brush, 'M58 33 C63 23 76 21 87 30 C77 27 67 28 61 35Z', look.ink)
  brush.restore()
  piece(
    brush,
    effort > 0.5 ? 'M76 53 L79 50 L82 53.5 L85 50 L88 53 L92 49.5' : 'M74 53 Q84 57 94 48.5',
    null,
    look.ink,
    2.6,
  )
  piece(brush, 'M90 39.6 Q92.6 39 93 41.6', null, look.ink, 2.4)
}
export function puppet(brush, actor, role, time, dying = false, contact = null) {
  const look = cast[role]
  const set = parts[role]
  const run = actor.sliding ? 0 : Math.min(1, Math.abs(actor.horizontal) / speed)
  const phase = (actor.distance / stride) * 2 * Math.PI
  const breath = Math.sin(time * 4 + role * 2)
  const push = actor.grounded && !dying ? actor.strain : 0
  const shake = push * Math.sin(time * 64)
  const { load, slope } = actor
  const bump = actor.bump / 11
  const compress = Math.max((actor.landing / 7) * 0.16, bump * 0.22, push * 0.21, load * 0.18)
  const bob = actor.grounded ? Math.sin(phase * 2) * run * 3.5 + breath * (1 - run) * 1.3 + shake * 1.45 : 0
  const pitch = actor.grounded
    ? run * 0.08 + push * 0.23 - slope * 0.38 + load * 0.1
    : (actor.velocity / jumpSpeed) * 0.2
  brush.save()
  brush.scale(actor.face * scale, scale)
  brush.translate(-54, -84)
  brush.lineJoin = brush.lineCap = 'round'
  for (const front of [true, false]) leg(brush, look, role, actor, front, false, bob + compress * 34, contact)
  brush.save()
  brush.translate(53 + push * 4, 59 + bob + compress * 34)
  brush.scale(1 + compress * 0.32, 1 - compress)
  brush.rotate(pitch * 0.48)
  brush.translate(-53, -59)
  brush.save()
  brush.translate(43, 61)
  brush.rotate(
    0.15 * breath +
      push * 0.46 +
      shake * 0.06 +
      run * (0.34 + 0.14 * Math.sin(phase)) +
      (actor.grounded ? 0 : (-actor.velocity / jumpSpeed) * 0.4),
  )
  brush.translate(-43, -61)
  piece(brush, set.tail, wash(brush, [14, 40], [46, 70], look.bright, look.hide), look.ink, 2.8)
  piece(brush, set.flame, wash(brush, [8, 16], [16, 54], look.crest, look.bright, look.hide), look.ink, 2.6)
  cutout(brush, look, set.flameCut)
  brush.restore()
  piece(
    brush,
    'M27 62 C27 47 38 43 53 43 C68 42 78 47 78 58 C78 69 66 72 53 72 C37 73 27 72 27 62Z',
    wash(brush, [0, 43], [0, 72], look.bright, look.hide, look.deep),
    look.ink,
    3,
  )
  // Slots along the flank let the light through.
  cutout(
    brush,
    look,
    'M36 53 C39 49 43 49 45 50 C42 52 41 56 41 60 C38 59 36 56 36 53Z M46 53 C49 50 53 50 55 51 C52 53 51 57 51 61 C48 60 46 57 46 53Z M56 54 C59 51 62 51 64 52 C62 54 61 57 61 61 C58 60 56 57 56 54Z',
  )
  brush.restore()
  leg(brush, look, role, actor, false, true, bob + compress * 34, contact)
  if (!contact?.grip) leg(brush, look, role, actor, true, true, bob + compress * 34, contact)
  brush.save()
  brush.translate(62 + run * 2 + push * 3 + shake * 1.3, 51 + bob * 0.68 + compress * 45 - slope * 3)
  brush.rotate(pitch)
  brush.scale(1 + compress * 0.23, 1 - compress * 0.38)
  brush.translate(-62, -53)
  face(brush, look, role, (time + 0.61 * role) % 3.75 < 0.1, dying || bump > 0.36, Math.max(push, load * 0.6))
  brush.restore()
  if (contact?.grip) leg(brush, look, role, actor, true, true, bob + compress * 34, contact)
  brush.restore()
}
export { mix }

// The draft bakes nothing.
export function forget() {}
