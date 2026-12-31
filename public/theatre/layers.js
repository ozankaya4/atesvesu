import { soften } from '../scene/stage.js'

// What the pictures of the theatre are painted on.
const maker =
  (kind) =>
  (name = '', ...parts) => {
    const element = document.createElement(kind)
    element.className = name
    element.append(...parts)
    return element
  }
export const newCanvas = maker('canvas')
export const newGroup = maker('div')
export const lay = ({ style }, left, top, width, height) =>
  Object.assign(style, { left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px' })
// Gives a canvas the size of a part of a picture and returns its brush, which measures in the units of that
// picture. Without a part it is laid over the whole window.
export function spread(canvas, density, left = 0, top = 0, width = innerWidth, height = innerHeight) {
  canvas.width = Math.ceil(width * density)
  canvas.height = Math.ceil(height * density)
  lay(canvas, left, top, width, height)
  const brush = canvas.getContext('2d')
  brush.setTransform(density, 0, 0, density, -left * density, -top * density)
  return brush
}
// Calls back at once and then whenever the window changes, also when a phone gives the page the room beside its
// camera: an iPhone does that a moment after the start, and no event of the window tells. Nor does one tell that the
// window was moved to a sharper screen. A query only says that its own sharpness has ended, so each one asks anew.
export function onSize(change) {
  const sizes = new ResizeObserver(change)
  sizes.observe(document.body)
  sizes.observe(document.getElementById('scenery'))
  let screen
  const watch = () => {
    screen = matchMedia(`(resolution: ${devicePixelRatio}dppx)`)
    screen.addEventListener('change', moved, { once: true })
  }
  function moved() {
    watch()
    change()
  }
  watch()
  return {
    disconnect() {
      sizes.disconnect()
      screen.removeEventListener('change', moved)
    },
  }
}
// Pixels for one point of the window. On a very large window the hide is a little less sharp, so that it stays quick.
export const sharpness = () => Math.min(2, devicePixelRatio || 1, Math.sqrt(9e6 / (innerWidth * innerHeight)))
export const softer = (canvas) => soften(soften(canvas, 2), 1)
export const between = (least, value, most) => Math.min(most, Math.max(least, value))
// Random numbers that are the same every time.
export const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
