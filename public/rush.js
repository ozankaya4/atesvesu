// The music of the levels against the clock. Fire calls low (lute and horn), Water answers high (kalimba).
// Both grow from one motif in D minor: two steps up, a leap, and a walk back down.

// Each chord: two bass notes, then four notes for harp or marimba from low to high.
const chords = {
  A: 'A2 E2 E3 A3 C#4 E4',
  Dm: 'D2 A2 D3 F3 A3 D4',
  Bb: 'Bb2 F2 D3 F3 Bb3 D4',
  F: 'F2 C3 C3 F3 A3 C4',
  C: 'C3 G2 E3 G3 C4 E4',
  Gm: 'G2 D2 D3 G3 Bb3 D4',
}
const again = (times, text) => Array(times).fill(text).join(' ')
const rest = (bars) => `-:${4 * bars}`
const soft = (text) => text.replaceAll(':', '?:').replaceAll('-?', '-')
const part = (instrument, volume, pan, send, ...sections) => ({
  instrument,
  volume,
  pan,
  send,
  notes: sections.join(' '),
})
// 'G A/D' is a bar of G, then half a bar each of A and D.
const eachBar = (progression, write) =>
  progression
    .split(' ')
    .map((bar) => write(bar.split('/').map((name) => chords[name].split(' '))))
    .join(' ')
// Plays every bar in one pattern: digits pick notes of the chord, '-' is a rest.
const pick = (progression, pattern) =>
  eachBar(progression, (bar) =>
    [...pattern]
      .map((step, place) => bar[Math.floor((place * bar.length) / pattern.length)][step] ?? '-')
      .map((name) => `${name}:${4 / pattern.length}`)
      .join(' '),
  )
const hold = (progression) =>
  eachBar(progression, (bar) => bar.map((notes) => `${notes.slice(3).join('+')}:${4 / bar.length}`).join(' '))

const haste = { verse: 'Dm Bb F C Dm Bb Gm A', bridge: 'Bb C Dm F Bb C A A', start: 'Dm Bb Gm A' }
const fireRuns = 'D4:.5 E4:.5 A4:1.5 G4:.5 F4:.5 E4:.5 | F4:.5 D4:.5 -:.5 D4:.5 F4:1 -:1'
const waterRuns = 'A4:.5 C5:.5 D5:1.5 C5:.5 A4:.5 F4:.5 | G4:.5 E4:.5 -:.5 E4:.5 G4:1 -:1'
const fireClimbs = 'D4:.5 E4:.5 A4:1.5 G4:.5 F4:.5 E4:.5 | F4:.5 G4:.5 D5:1.5 C5:.5 Bb4:.5 F4:.5'
const bothLand = 'G4:.5 A4:.5 D5:1.5 C5:.5 Bb4:.5 G4:.5 | A4:1 C#5:.5 A4:.5 E4:1 -:1'
const calls = 'D4:.5 E4:.5 A4:1 -:2 | D4:.5 F4:.5 Bb4:1 -:2 | D4:.5 G4:.5 Bb4:1 -:2 | C#4:.5 E4:.5 A4:1 -:2'
const replies = '-:2 A4:.5 C5:.5 D5:1 | -:2 Bb4:.5 C5:.5 D5:1 | -:2 G4:.5 Bb4:.5 D5:1 | -:2 A4:.5 B4:.5 C#5:1'
const hornSoars = 'D4:1.5 F4:.5 Bb4:2 | G4:1.5 E4:.5 C4:1 -:1'
const waterFalls = 'A4:.5 D5:.5 C5:.5 A4:.5 F4:.5 A4:.5 G4:.5 F4:.5 | A4:1.5 G4:.5 F4:1 -:1'
const hornRises = 'D4:1.5 F4:.5 Bb4:2 | G4:1.5 E4:.5 G4:1 A4:1'
const lastCall = 'E4:.5 A4:.5 C#5:1.5 A4:.5 G4:.5 E4:.5 | A4:2 -:2'
// Before the loop turns round, water leads and fire replies.
const waterLeads = 'D5:1.5 C5:.5 A4:1 -:1 | D5:1.5 C5:.5 Bb4:1 -:1 | Bb4:1.5 A4:.5 G4:1 -:1 | A4:2 -:2'
const fireReplies = '-:2 D4:.5 E4:.5 F4:1 | -:2 D4:.5 C4:.5 Bb3:1 | -:2 D4:.5 Bb3:.5 G3:1 | -:2 E4:1 C#4:1'
const fireBelow = ['F4:2 C4:2 | E4:1 C4:1 -:2', 'G3:2 D4:2 | A3:2 E4:2']
const drive = 'kick:1 snare?:.5 kick:.5 kick:1 snare?:1'
const gallop = 'floor:1 tom:.5 floor:.5 floor:.5 floor:.5 tom:1'
const fill = 'kick:1 snare?:.5 tom:.5 tom:.5 tom:.5 floor:.5 floor:.5'
const ticks = again(4, 'hat?:.5 hat:.5')

const running = '2535453-'
// Under water's phrases the marimba stays low and leaves gaps.
const runningVerse = ['Dm Bb', 'F C', 'Dm Bb', 'Gm A']
  .map((bars, order) => pick(bars, order % 2 ? '2-34-243' : running))
  .join(' ')
const galloping = '0-000-01'
const wholeRush = [haste.start, haste.verse, haste.bridge, haste.verse, haste.start].join(' ')
const fireRace = [
  calls,
  fireRuns,
  rest(2),
  fireClimbs,
  rest(2),
  hornSoars,
  rest(2),
  hornRises,
  lastCall,
  fireRuns,
  soft(fireBelow[0]),
  fireClimbs,
  soft(fireBelow[1]),
  fireReplies,
]

export const rush = {
  tempo: 154,
  loop: true,
  parts: [
    part('lute', 1, -0.25, 0.15, ...fireRace),
    part('horn', 0.22, -0.18, 0.25, ...fireRace),
    part(
      'kalimba',
      0.45,
      0.28,
      0.25,
      replies,
      rest(2),
      waterRuns,
      rest(2),
      bothLand,
      rest(2),
      waterFalls,
      rest(6),
      waterRuns,
      rest(2),
      bothLand,
      waterLeads,
    ),
    part(
      'marimba',
      0.26,
      0.15,
      0.15,
      pick(haste.start, running),
      runningVerse,
      pick(haste.bridge, running),
      runningVerse,
      pick(haste.start, '2-34-243'),
    ),
    part('strings', 0.14, 0, 0.35, rest(12), hold(haste.bridge), hold(haste.verse), hold(haste.start)),
    part('bass', 0.31, 0, 0.05, pick(wholeRush, galloping)),
    part(
      'drums',
      0.36,
      0,
      0.12,
      again(3, gallop),
      fill,
      again(7, drive),
      fill,
      again(6, gallop),
      drive,
      fill,
      again(7, drive),
      fill,
      again(2, gallop),
      drive,
      fill,
    ),
    part('drums', 0.4, 0.3, 0.1, rest(4), again(28, ticks)),
  ],
}
