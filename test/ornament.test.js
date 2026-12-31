import { test } from 'node:test'
import assert from 'node:assert/strict'
import { centres } from '../public/ornament/centres.js'
import { families } from '../public/ornament/families.js'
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

// The outline of a single cut as a polygon.
function outlineOf(paint) {
  const points = []
  const line = (left, top) => points.push([left, top])
  const curve = (...way) => {
    const [from, near, far, to] = [points.at(-1), way.slice(0, 2), way.slice(2, 4), way.slice(4)]
    for (let step = 1; step <= 12; step++) {
      const [share, rest] = [step / 12, 1 - step / 12]
      line(
        ...[0, 1].map(
          (axis) =>
            rest ** 3 * from[axis] +
            3 * rest * rest * share * near[axis] +
            3 * rest * share * share * far[axis] +
            share ** 3 * to[axis],
        ),
      )
    }
  }
  const sheet = { moveTo: line, lineTo: line, bezierCurveTo: curve, closePath() {} }
  paint(knife(sheet, sheet, (left, top) => [left, top]))
  return points
}
test('the stitch that tells where one can stand is equally long and equally bright in every family', () => {
  for (const [name, { stitch }] of Object.entries(families)) {
    const points = outlineOf(stitch)
    const across = points.map(([left]) => left)
    const long = Math.max(...across) - Math.min(...across)
    const area = Math.abs(
      points.reduce((sum, [left, top], index) => {
        const [right, foot] = points[(index + 1) % points.length]
        return sum + (left * foot - right * top) / 2
      }, 0),
    )
    assert.ok(long > 6.8 && long < 7.4, `${name} is ${long} long`)
    assert.ok(area > 8.4 && area < 9.4, `${name} lets ${area} of light through`)
  }
})
