import { full, circle, outlined, shape } from './leather.js'

// Every colour of a switch has a sign of its own, for eyes that cannot tell all of the colours apart. The signs are
// some twelve units high and differ in their outline: tulip, crescent, leaf, rosette, the bead against the evil eye,
// star, pomegranate and fish.
const tulip =
  'M0 -6.4C1.9 -4.4 1.8 -2.6 3.9 -4.4C5 -.6 3.2 2.6 .7 3.2L.7 6.6L-.7 6.6L-.7 3.2C-3.2 2.6 -5 -.6 -3.9 -4.4C-1.8 -2.6 -1.9 -4.4 0 -6.4Z'
const crescent = 'M3 -5.3C-1.6 -4.6 -2.6 3.6 3.9 4.6C.6 7.4 -5.6 5.4 -5.8 .2C-6 -4.6 -1.2 -7.2 3 -5.3Z'
const leaf = 'M.4 -6.8C5.4 -2.4 4.6 2.4 .7 4.2L.7 6.8L-.7 6.8L-.7 4.2C-4.6 2.2 -4.6 -2.6 .4 -6.8Z'
const rosette = outlined((path) => {
  for (let place = 0; place < 5; place++) {
    const angle = (place / 5 - 0.25) * full
    circle(path, Math.cos(angle) * 4, Math.sin(angle) * 4, 2.25)
  }
})
const bead = outlined((path) => {
  for (const radius of [5.9, 3.7, 1.8]) circle(path, 0, 0, radius)
})
const star = outlined((path) => {
  for (let point = 0; point < 16; point++) {
    const reach = point % 2 ? 4.3 : 6.7
    path.lineTo(Math.cos((point / 16) * full) * reach, Math.sin((point / 16) * full) * reach)
  }
  path.closePath()
})
const pomegranate =
  'M-1.5 -3.2L-2.9 -6.7L-.9 -5.3L0 -7L.9 -5.3L2.9 -6.7L1.5 -3.2C5 -3 6.2 -.4 5.6 2.2C5 5 2.6 6.4 0 6.4C-2.6 6.4 -5 5 -5.6 2.2C-6.2 -.4 -5 -3 -1.5 -3.2Z'
const fish =
  'M-6.8 .3C-4.2 -4.2 1 -4.4 3.4 -1.1C4.2 -2.4 5.2 -3.4 6.9 -3.9C6 -1.4 6 1.2 6.9 3.9C5.2 3.3 4.2 2.3 3.4 1.1C1 4.2 -4.2 4.2 -6.8 .3Z'
const marks = [tulip, crescent, leaf, rosette, bead, star, pomegranate, fish]
export function mark(pen, channel, left, top, size) {
  pen.save()
  pen.translate(left, top)
  pen.scale(size, size)
  pen.fill(shape(marks[channel]), 'evenodd')
  pen.restore()
}
