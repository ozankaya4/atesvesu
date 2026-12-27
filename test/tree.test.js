import test from 'node:test'
import assert from 'node:assert/strict'
import { nodes, unlocked, cleanScores, combine, renew } from '../public/tree.js'
test('one start, five branches at the junction, every stone reachable', () => {
  const scores = {}
  assert.equal(nodes.length, 32)
  for (const { id, parent } of nodes) {
    assert.ok(parent < id && unlocked(id, scores))
    assert.equal(unlocked(id, {}), id === 1)
    scores[id] = { ticks: 800, rank: 'B' }
    if (id === 4)
      assert.deepEqual(
        nodes.filter((node) => !scores[node.id] && unlocked(node.id, scores)).map((node) => node.id),
        [5, 8, 11, 17, 23],
      )
  }
  assert.deepEqual(scores, cleanScores(scores))
  assert.deepEqual(cleanScores({ 4: scores[4] }), {})
  assert.deepEqual(combine(scores, { 1: { ticks: 950, rank: 'A' } })[1], { ticks: 800, rank: 'A' })
})
test('a redrawn level keeps the way open, but its old result gives way to the first new one', () => {
  const old = Object.fromEntries(nodes.slice(0, 9).map(({ id }) => [id, { ticks: 500, rank: 'A' }]))
  const scores = cleanScores(renew(old, 2, 7))
  assert.deepEqual(scores[2], old[2])
  assert.deepEqual(scores[3], { ticks: 0, rank: '' })
  assert.deepEqual(scores[9], old[9])
  assert.ok(unlocked(8, scores) && unlocked(10, scores))
  const first = { ticks: 4000, rank: 'B' }
  assert.deepEqual(combine(scores, { 3: first })[3], first)
  assert.deepEqual(combine({ 3: first }, scores)[3], first)
  assert.deepEqual(cleanScores(renew({}, 0, 7)), {})
})
