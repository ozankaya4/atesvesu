import { actorHeight } from '../physics.js'
import { ink, piece, put, glow, petal, full, outlined, shape } from './leather.js'
import { dyes, scrap } from './silk.js'

// What happens for a moment: effort, a bump, a landing ball, the end of an attempt.
const eased = (value) => value * value * (3 - 2 * value)
const within = (value) => Math.max(0, Math.min(1, value))

// A speck of dust between the lamp and the cloth is a small soft shadow.
const speck = () =>
  piece('speck', -8, -8, 16, 16, (pen) => {
    const shade = pen.createRadialGradient(0, 0, 1, 0, 0, 7.5)
    shade.addColorStop(0, '#5b2813d8')
    shade.addColorStop(0.55, '#5b28139c')
    shade.addColorStop(1, '#5b281300')
    pen.fillStyle = shade
    pen.fillRect(-8, -8, 16, 16)
  })
function cloud(brush, left, top, size) {
  const { sheet } = speck()
  brush.drawImage(sheet, left - size * 1.5, top - size * 1.2, size * 3, size * 2.4)
}
// Dust kicks back from the hind foot of whoever pushes, and drops fly while a paw is on a lever.
export function exertion(brush, actor, role, time, grip) {
  const force = actor.strain
  if (force < 0.12 || !actor.grounded) return
  brush.save()
  brush.translate(actor.left, actor.top)
  brush.scale(actor.face, 1)
  for (let puff = 0; puff < 5; puff++) {
    const age = (time * 3.25 + puff * 0.2) % 1
    brush.globalAlpha = force * (1 - age)
    cloud(brush, -17 - age * (15 + puff * 3), -2 - age * age * (4 + puff * 2), 1.8 + 3.2 * age)
  }
  if (grip)
    for (let drop = 0; drop < 2; drop++) {
      const age = (time * 2.6 + drop * 0.5) % 1
      brush.globalAlpha = force * (1 - age)
      brush.save()
      brush.translate(-9 - age * (drop ? 16 : 11), -40 - age * (drop ? 8 : 19))
      brush.rotate(-0.6)
      brush.scale(0.42, 0.42)
      put(brush, scrap(1, role ? 'back' : 'mid'))
      brush.restore()
    }
  brush.restore()
}
const star = () =>
  piece('bump star', -8, -8, 16, 16, (pen) => {
    const outline = outlined((path) => {
      for (let ray = 0; ray < 4; ray++) petal(path, (ray / 4) * full, 0, 6.4, 1.7)
    })
    pen.lineWidth = 3
    pen.strokeStyle = ink
    pen.stroke(outline)
    pen.fillStyle = '#fff3c4'
    pen.fill(outline)
  })
// Three small stars jump off a head that has hit a ceiling. They belong to the turned and moved body.
export function bumped(brush, amount) {
  for (const side of [-1, 0, 1])
    put(brush, star(), side * (10 + 14 * (1 - amount)), 3 - actorHeight + (1 - amount) * 6, side * 0.4)
}
// A small tulip of light, head down, over the figure that this player moves.
export function marker(brush, role, feet) {
  const sign = piece('marker ' + role, -12, -13, 24, 26, (pen) => {
    const outline =
      'M0 8 C-4 4 -8 1 -7.4 -6 C-5.6 -4.8 -4.4 -4 -3.4 -3.6 C-3 -5.6 -1.6 -7.4 0 -8.6 C1.6 -7.4 3 -5.6 3.4 -3.6 C4.4 -4 5.6 -4.8 7.4 -6 C8 1 4 4 0 8Z'
    pen.lineWidth = 3.6
    pen.strokeStyle = ink
    pen.stroke(shape(outline))
    pen.fillStyle = dyes[role].shine
    pen.fill(shape(outline))
  })
  // Its foot is just above the crest, and it stays in the picture when the figure leaves it at the top.
  put(brush, sign, 0, Math.max(-70, 13 - feet))
}
// Some grains leap aside where a ball comes down hard.
export function dust(brush, { left, top, born, force }, time) {
  const age = (time - born) / 0.5
  if (age < 0 || age >= 1) return
  brush.save()
  brush.globalAlpha = (1 - age) ** 1.4
  for (let grain = 0; grain < 10; grain++) {
    const side = grain % 2 ? 1 : -1
    const reach = (10 + ((grain * 7) % 13)) * (0.5 + force)
    const lift = (5 + ((grain * 5) % 9)) * force * Math.sin(Math.PI * Math.min(1, age * 1.15))
    const size = (2.2 + (grain % 3)) * (1 - age * 0.4)
    cloud(brush, left + side * (9 + reach * (1 - (1 - age) ** 2)), top - lift - size, size)
  }
  brush.restore()
}

// The figure is thrown up and turns over, then it bursts into scraps of its own dye. Time keeps running for
// this moment after the simulation has stopped.
export function defeat(brush, actor, role, age, time, paint) {
  const body = actor.top > 680 ? { ...actor, top: 679 } : actor
  const spring = within((age - 0.075) / 0.32)
  const lift = Math.sin(spring * Math.PI * 0.68)
  const squash = Math.sin(Math.min(1, age / 0.15) * Math.PI)
  const gone = eased(within((age - 0.25) / 0.15))
  if (gone < 1) {
    brush.save()
    brush.translate(body.left - body.face * lift * 10, body.top - 23 - 34 * lift + 5 * squash)
    brush.rotate(-body.face * spring * 0.72)
    const size = 1 - gone * 0.84
    brush.scale((1 + squash * 0.21) * size, (1 - squash * 0.28) * size)
    brush.translate(0, 23)
    paint({ ...body, horizontal: 0, grounded: age < 0.08, velocity: -5 + spring * 7 }, 1 - gone)
    brush.restore()
  }
  burst(brush, body, role, age)
}
const bursting = (age) => (age - 0.25) / 0.84
const middle = (actor) => [actor.left - actor.face * 10, Math.min(679, actor.top) - 57]
// The light he carried flares up on the cloth.
export function lastLight(brush, actor, role, age) {
  const amount = bursting(age)
  if (amount > 0 && amount < 1)
    glow(brush, ...middle(actor), 130, dyes[role].shine, dyes[role].light, (1 - amount) ** 2)
}
function burst(brush, actor, role, age) {
  const amount = bursting(age)
  if (amount < 0 || amount >= 1) return
  const { core } = dyes[role]
  const [left, top] = middle(actor)
  brush.save()
  brush.translate(left, top)
  // A ring of light runs over the cloth.
  brush.globalAlpha = (1 - amount) ** 2
  brush.strokeStyle = core
  brush.lineWidth = 3.4 * (1 - amount)
  brush.beginPath()
  brush.arc(0, 0, 9 + 58 * (1 - (1 - amount) ** 3), 0, full)
  brush.stroke()
  brush.globalAlpha = 1 - amount * amount
  for (let place = 0; place < 22; place++) {
    const angle = place * 2.4
    const reach = (24 + ((place * 17) % 59)) * (2 * amount - amount * amount)
    const fall = amount * (amount * (role ? 84 : 42) - 40)
    const size = (0.38 + (place % 5) * 0.15) * (1 - amount * 0.75)
    brush.save()
    brush.translate(Math.cos(angle) * reach, Math.sin(angle) * reach + fall)
    brush.rotate(role ? 0.3 * Math.sin(place) : angle + 4 * amount)
    brush.scale(size, size)
    put(brush, scrap(role, place % 3 ? 'mid' : 'back'))
    brush.restore()
  }
  brush.restore()
}
