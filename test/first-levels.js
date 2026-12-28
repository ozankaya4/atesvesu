// The thirty-two levels of the game before Ozan's own designs took their place.
// Their simple layouts still carry the tests of the basic physics.
import { readFileSync } from 'node:fs'

export const levels = JSON.parse(readFileSync(new URL('first-levels.json', import.meta.url)))
export const rowY = (row) => 642 - 79 * row
