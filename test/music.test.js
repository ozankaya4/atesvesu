import { test } from 'node:test'
import assert from 'node:assert/strict'
import { drums, instruments, perform, pitch, rate, read } from '../public/synth.js'
import { pieces } from '../public/pieces.js'
import { pieceFor } from '../public/music.js'
import { levels } from '../public/levels.js'

const strength = (samples) =>
  Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length)

test('notes are read with their beats, chords, rests and accents', () => {
  assert.deepEqual(read('D4:1 | -:.5 F4+A4!:2'), {
    notes: [
      { name: 'D4', beat: 0, length: 1, force: 1 },
      { name: 'F4', beat: 1.5, length: 2, force: 1.3 },
      { name: 'A4', beat: 1.5, length: 2, force: 1.3 },
    ],
    beats: 3.5,
  })
  assert.equal(pitch('A4'), 440)
  assert.equal(Math.round(pitch('Bb3') * 10), 2331)
})

test('levels against the clock have the fast piece and all others the calm one', () => {
  const fast = levels.filter((level) => pieceFor(level) === 'rush').map((level) => level.id)
  assert.deepEqual(fast, [3, 6, 15, 21, 23, 25])
  assert.ok(levels.every((level) => pieces[pieceFor(level)].loop))
  assert.ok(pieces.rush.tempo > pieces.level.tempo * 1.4)
  assert.ok(!pieces.finish.loop)
})

for (const [name, piece] of Object.entries(pieces)) {
  test(name + ' is written cleanly and sounds even', () => {
    const lengths = piece.parts.map(({ instrument, notes }) => {
      const score = read(notes)
      for (const note of score.notes)
        assert.ok(instrument === 'drums' ? drums[note.name] : instruments[instrument] && pitch(note.name))
      return score.beats
    })
    const beats = Math.max(...lengths)
    if (piece.loop) for (const length of lengths) assert.ok(Math.abs(length - beats) < 1e-6)
    const sides = perform(piece)
    const seconds = sides[0].length / rate
    if (piece.loop) assert.ok(Math.abs(seconds - (beats * 60) / piece.tempo) < 0.01)
    for (const side of sides) {
      assert.ok(side.every((value) => Math.abs(value) < 0.99))
      assert.ok(strength(side) > 0.05)
      if (!piece.loop) assert.ok(Math.abs(side.at(-1)) < 0.001)
    }
    if (piece.loop) {
      // Nothing cracks where the end meets the beginning, and no stretch falls silent.
      for (const side of sides) {
        assert.ok(Math.abs(side[0] - side.at(-1)) < 0.12)
        for (let start = 0; start + 2 * rate <= side.length; start += 2 * rate)
          assert.ok(strength(side.subarray(start, start + 2 * rate)) > 0.01)
      }
    }
  })
}
