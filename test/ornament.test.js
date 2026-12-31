import { test } from 'node:test'
import assert from 'node:assert/strict'
import { centres } from '../public/ornament/centres.js'
import { knife } from '../public/ornament/knife.js'

// Writes down where a piece cuts, instead of drawing it.
function cutsOf(piece, room, joint) {
  const points = []
  const note = (...numbers) => {
    for (let index = 0; index < numbers.length; index += 2) points.push(numbers.slice(index, index + 2))
  }
  const sheet = { moveTo: note, lineTo: note, bezierCurveTo: note, quadraticCurveTo: note, closePath() {} }
  piece(knife(sheet, sheet, (left, top) => [left, top]).at(0, 0), room, joint)
  return points
}
test('every large piece of every hour cuts an opening, and none reaches out of its room', () => {
  for (const [hour, pieces] of Object.entries(centres))
    for (const [index, piece] of pieces.entries())
      for (const room of [5, 14, 22, 30, 45, 90])
        for (const joint of [{}, { upright: true }, { lengthy: true }]) {
          const name = `piece ${index} of ${hour} in a room of ${room}`
          const points = cutsOf(piece, room, joint)
          assert.ok(points.length > 20, name + ' cuts next to nothing')
          assert.ok(points.flat().every(Number.isFinite), name + ' has a point nowhere')
          const reach = Math.max(...points.map(([left, top]) => Math.hypot(left, top)))
          assert.ok(reach > room * 0.7 && reach < room * 1.6, name + ' reaches ' + reach / room)
        }
})
