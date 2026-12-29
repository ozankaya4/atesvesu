// The designs ship with the game, exactly as the editor would publish them.
import test from 'node:test'
import assert from 'node:assert/strict'
import { designs } from '../public/designs.js'
import { levels } from '../public/levels.js'
import { nodes } from '../public/tree.js'
import { normalize, validate } from '../admin/model.js'

test('all thirty-two levels of the campaign are drawn', () => {
  assert.equal(levels.length, 32)
  assert.deepEqual(
    levels.map((level) => level.id),
    nodes.map((node) => node.id),
  )
  assert.equal(designs.length, 32)
  for (const [index, design] of designs.entries()) {
    assert.equal(levels[index], design)
    assert.equal(design.kind, nodes[index].kind)
    assert.deepEqual(normalize(design, design), design)
    assert.deepEqual(validate(design), [])
    assert.equal(
      design.kind === 'gem',
      design.gems.some((gem) => gem.role === 2),
    )
    // Unlike published levels, these reach the page without escaping.
    assert.ok(!/[&<>"]/.test(design.name))
    // Nothing tells how a level is solved, not even an older file that still brings such a text along.
    assert.ok(!('hint' in design) && !('hint' in normalize({ ...design, hint: 'Kolu çevir.' }, design)))
  }
})
