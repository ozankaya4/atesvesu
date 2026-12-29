// Playing a whole piece takes a moment. Here it holds up neither the picture nor the controls.
import { perform } from './synth.js'
import { pieces } from './pieces.js'

onmessage = ({ data: name }) => {
  const sides = perform(pieces[name])
  postMessage(
    { name, sides },
    sides.map((side) => side.buffer),
  )
}
