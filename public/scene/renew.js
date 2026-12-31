// A phone may empty the pictures of a page that nobody looks at, and it does not tell. So when somebody looks again,
// whoever keeps pictures for later lets go of them first, and then everything on show is painted anew. The same after
// the graphics of a computer have started afresh.
const keepers = []
const painters = new Set()
export const letGoOnReturn = (forget) => keepers.push(forget)
// The answer ends it.
export function paintOnReturn(paint) {
  painters.add(paint)
  return () => painters.delete(paint)
}
function renew() {
  for (const forget of keepers) forget()
  for (const paint of painters) paint()
}
document.addEventListener('visibilitychange', () => document.hidden || renew())
// Every picture gets this event for itself, a moment after the others. It does not rise, but on its way down it
// passes here.
let resting
document.addEventListener(
  'contextrestored',
  () => {
    clearTimeout(resting)
    resting = setTimeout(renew, 80)
  },
  true,
)

// Whether a picture has lost what was on it. This is much quicker than painting a costly one again.
const [across, down] = [16, 16]
let glass
export function isEmptied(picture) {
  if (!glass) {
    const canvas = document.createElement('canvas')
    canvas.width = across
    canvas.height = down
    glass = canvas.getContext('2d', { willReadFrequently: true })
    glass.imageSmoothingQuality = 'medium'
  }
  glass.clearRect(0, 0, across, down)
  glass.drawImage(picture, 0, 0, across, down)
  return !glass.getImageData(0, 0, across, down).data.some(Boolean)
}
