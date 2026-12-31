import { moods, paintScreen } from '../scene/stage.js'
import { newCanvas } from './layers.js'

// The cloth of the title is lit from three places: by the lamp in the middle, warm by Fire and cool by Water.
// Where the two meet it is almost white. Each ramp goes from the dark edge of the cloth to the heart of a
// light.
const ramps = [
  ['#04101f', '#0a3a68', '#2482b6', '#86d0dc', '#effaf0'],
  ['#170a10', '#66352c', '#d89a63', '#fbdca4', '#fffaea'],
  ['#250605', '#85240d', '#e47a24', '#ffc661', '#fff3cc'],
].map((ramp) => ramp.map((color) => [1, 3, 5].map((place) => parseInt(color.slice(place, place + 2), 16))))
const pick = (ramp, strength) => {
  const place = Math.min(0.9999, strength) * (ramp.length - 1)
  const step = Math.floor(place)
  return ramp[step].map((value, channel) => value + (ramp[step + 1][channel] - value) * (place - step))
}
// Computed small and then stretched, because light has no edges. The hue of a light is 1 for warm and -1 for
// cool.
export function lightCloth(pen, width, height, lights) {
  const board = newCanvas()
  board.width = 128
  board.height = Math.round((128 * height) / width)
  const brush = board.getContext('2d')
  const image = brush.createImageData(board.width, board.height)
  const zoom = width / board.width
  for (let cell = 0; cell < board.width * board.height; cell++) {
    const across = ((cell % board.width) + 0.5) * zoom
    const down = (Math.floor(cell / board.width) + 0.5) * zoom
    let [dark, sum, tint] = [1, 0.02, 0]
    for (const { left, top, reach, strength, hue } of lights) {
      const share = strength * Math.exp(-1.6 * (((across - left) / reach) ** 2 + ((down - top) / reach) ** 2))
      dark *= 1 - share
      sum += share
      tint += hue * share
    }
    const lean = tint / sum
    const [plain, dyed] = [ramps[1], ramps[lean < 0 ? 0 : 2]].map((ramp) => pick(ramp, 1 - dark))
    const amount = lean * lean * (3 - 2 * Math.abs(lean))
    const color = plain.map((value, channel) => value + (dyed[channel] - value) * amount)
    image.data.set([...color, 255], cell * 4)
  }
  brush.putImageData(image, 0, 0)
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(board, 0, 0, width, height)
}
// Only the threads, to be laid over everything that stands behind the cloth.
const clear = [
  [0, '#0000'],
  [1, '#0000'],
]
export const threads = (pen, density, width, height) =>
  paintScreen(pen, density, { ...moods[0], light: clear }, width, height)
