// The twenty-three levels that opened the campaign before Ozan's own designs took their place.
// Their simple layouts still carry the tests of the basic physics.
import { readFileSync } from 'node:fs'
import { levels as campaign } from '../public/levels.js'

export const levels = [
  ...JSON.parse(readFileSync(new URL('first-levels.json', import.meta.url))),
  ...campaign.slice(23),
]
