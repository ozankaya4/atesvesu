import test from 'node:test'
import assert from 'node:assert/strict'
import { nodes, unlocked, cleanScores, combine } from '../public/tree.js'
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
