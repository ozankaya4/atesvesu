// The music of the temple in D dorian. One motif holds it together: a leap up from D that grows wider each time
// (D-A, D-B, D-C) and then climbs down again.
import { rush } from './rush.js'

// Every chord with its tones: three for the marimba, root and fifth for the bass, three sparkles above.
const chords = {
  Dm: { wood: ['F3', 'A3', 'D4'], low: ['D2', 'A2'], top: ['D5', 'A4', 'F5'] },
  G: { wood: ['G3', 'B3', 'D4'], low: ['G2', 'D2'], top: ['D5', 'B4', 'G5'] },
  C: { wood: ['E3', 'G3', 'C4'], low: ['C3', 'G2'], top: ['C5', 'G4', 'E5'] },
  F: { wood: ['F3', 'A3', 'C4'], low: ['F2', 'C3'], top: ['C5', 'A4', 'F5'] },
  Am: { wood: ['E3', 'A3', 'C4'], low: ['A2', 'E2'], top: ['C5', 'A4', 'E5'] },
  Asus: { wood: ['E3', 'A3', 'D4'], low: ['A2', 'E2'], top: ['D5', 'A4', 'E5'] },
}
const repeat = (bar, times) => Array(times).fill(bar).join(' ')
const rest = (bars) => repeat('-:4', bars)
const join = (...sections) => sections.join(' ')
// Plays patterns in turn through a row of chords, one bar each.
const over = (names, ...patterns) =>
  names
    .split(' ')
    .map((name, bar) => patterns[bar % patterns.length](chords[name]))
    .join(' ')
// Leaves a small gap after every note, so that blown notes do not run into each other.
const tongue = (tune, gap) =>
  tune.replace(/([A-G]\S*):([\d.]+)/g, (whole, name, beats) => `${name}:${beats - gap} -:${gap}`)

// Patterns of one bar.
const ripple = ({ wood: [first, second, third] }) =>
  `${first}:.5 ${second}?:.5 ${third}:.5 ${first}?:.5 ${second}:.5 ${third}?:.5 ${first}:.5 ${second}?:.5`
const skip = ({ wood: [first, second, third] }) =>
  `${first}:.5 ${second}?:.5 ${third}:1 ${second}:.5 ${third}?:1 ${second}?:.5`
const steps = ({ wood: [first, second, third] }) => `${first}:1.5 ${second}?:.5 ${third}:1 ${second}?:1`
const wave = ({ wood: [first, second, third], top: [, high] }) =>
  `-:.5 ${first}?:.5 ${second}:.5 ${third}:.5 ${high}?:.5 ${third}?:.5 ${second}?:1`
const drops = ({ top: [first, second, third] }) => `-:.5 ${second}?:1 ${first}:1 ${third}?:1.5`
const answer = ({ top: [first, second] }) => `-:3 ${second}:.5 ${first}?:.5`
const held = ({ wood }) => `${wood.join('+')}:4`
const walk = ({ low: [root, fifth] }) => `${root}:1.5 ${fifth}?:1.5 ${root}?:1`
const pedal = ({ low: [root] }) => `${root}?:4`

// Level: opening 4, theme 8, middle 8, theme again 4, breath 4.
const opening = 'Dm G Dm G'
const theme = 'Dm G Dm C F C G Dm'
const middle = 'Am F C G Am F G Asus'
const again = 'Dm G F Dm'
const breath = 'Dm G Dm Asus'

const motif = 'D4:.5 A4:1 G4:.5 F4:.5 G4:.5 -:1 | D4:.5 B4:1 A4:.5 G4:1.5 -:.5'
const themeTune = `${motif} | D4:.5 C5:.75 -:.25 B4:.5 A4:.5 F4:.5 -:1 | -:.5 E4:.5 G4:1 F4:.5 E4:1 -:.5
  | A4:1 F4:.5 A4:.5 C5:1.5 -:.5 | -:.5 B4:.5 G4:.5 E4:1.5 -:1
  | D4:.5 B4:1 A4:.5 G4:.5 F4:.5 -:.5 E4:.5 | D4:2.5 -:1.5`
const middleTune = `C5:1.25 -:.25 B4:.5 A4:1.5 -:.5 | -:1 A4:.5 G4:.5 F4:1 A4:1 | -:4 | -:4
  | C5:1.5 D5:.5 C5:1 A4:1 | -:1 A4:.5 C5:.5 A4:1 F4:1 | G4:1 A4:.5 B4:1 A4:.5 G4:1 | A4?:2.5 -:1.5`
// The kalimba answers the flute.
const middleAnswer = 'G4:1 E4:.5 G4:1.5 C5?:1 | D4:.5 B4:1 A4:.5 G4:1 D5?:1'
const againEnd = 'F4:.5 C5:1 A4:.5 G4:.5 F4:.5 -:.5 E4:.5 | D4:2.5 -:1.5'
const openingCall = '-:4 | -:1 D4:.5 B4:1 A4:.5 G4:1'
const farCall = `${openingCall} | -:3 F4?:.5 G4?:.5 | -:1 D4:.5 A4:1.5 -:1`

const handsSoft = 'dum:1.5 dum?:.5 ka?:1.5 ka?:.5'
const hands = 'dum:1 ka?:.5 dum:1 ka?:.25 ka?:.25 tek?:.5 ka?:.5'
const handsBack = 'dum:1.5 ka:.5 dum?:.5 ka?:.5 tek?:.5 dum?:.5'
const handsTurn = 'dum:1 ka?:.5 dum?:.5 tek?:.5 ka:.5 dum:.5 ka?:.5'
const handsOpen = 'dum:1.5 ka?:.5 dum?:.5 ka?:.5 tek?:1'
const handsPhrase = join(hands, handsBack, hands, handsTurn)
const handsMiddle = join(repeat(handsOpen, 3), handsTurn)

const level = {
  tempo: 100,
  loop: true,
  swing: 0.08,
  echo: 0.84,
  damp: 0.5,
  loudness: 0.13,
  parts: [
    {
      instrument: 'flute',
      volume: 0.29,
      pan: 0.05,
      send: 0.4,
      notes: tongue(join(rest(4), themeTune, middleTune, rest(2), againEnd, rest(4)), 0.125),
    },
    {
      instrument: 'kalimba',
      volume: 0.34,
      pan: 0.35,
      send: 0.4,
      notes: join(
        over('Dm G', drops),
        openingCall,
        over(theme, answer),
        over('Am F', answer),
        middleAnswer,
        over('Am F G Asus', answer),
        motif,
        over('F Dm', answer),
        farCall,
      ),
    },
    {
      instrument: 'marimba',
      volume: 0.26,
      pan: -0.35,
      send: 0.2,
      notes: join(
        over(`${opening} ${theme}`, ripple, skip),
        over(middle, steps),
        over(`${again} ${breath}`, ripple, skip),
      ),
    },
    {
      instrument: 'harp',
      volume: 0.23,
      pan: -0.1,
      send: 0.35,
      notes: join(rest(12), over('Am F', wave), rest(2), over('Am F G Asus', wave), rest(8)),
    },
    {
      instrument: 'bass',
      volume: 0.46,
      pan: 0,
      send: 0.08,
      notes: join(over(opening, pedal), over(`${theme} ${middle} ${again}`, walk), over(breath, pedal)),
    },
    {
      instrument: 'pad',
      volume: 0.09,
      pan: 0.15,
      send: 0.4,
      notes: join(rest(4), over(`${theme} ${middle} ${again} ${breath}`, held)),
    },
    {
      instrument: 'drums',
      volume: 0.28,
      pan: -0.1,
      send: 0.25,
      notes: join(
        rest(2),
        repeat(handsSoft, 2),
        repeat(handsPhrase, 2),
        repeat(handsMiddle, 2),
        handsPhrase,
        repeat(handsSoft, 4),
      ),
    },
  ],
}

// Finish: the motif in D major, with the leap that reaches the high D at last.
const finishTune = 'D4?:.5 A4:1 G4!:.5 F#4!:.3125 -:.1875 G4!:.5 A4:.5 B4:.5'
const finish = {
  tempo: 132,
  loop: false,
  echo: 0.82,
  damp: 0.5,
  loudness: 0.15,
  parts: [
    {
      instrument: 'flute',
      volume: 0.42,
      pan: 0.05,
      send: 0.4,
      notes: `${tongue(finishTune, 0.125)} | D5!:2.5`,
    },
    {
      instrument: 'kalimba',
      volume: 0.4,
      pan: 0.3,
      send: 0.4,
      notes: 'D4?:.5 A4:1.5 -:1 A4:.5 B4:.5 | D5:.5 F#5?:.5 A5?:1',
    },
    {
      instrument: 'marimba',
      volume: 0.35,
      pan: -0.3,
      send: 0.25,
      notes: 'A3+D4:1 A3?:1.5 G3+B3?:.5 A3+C#4?:1 | F#3+A3+D4:2',
    },
    { instrument: 'pad', volume: 0.14, pan: 0, send: 0.4, notes: '-:4 | F#3+A3+D4:2' },
    { instrument: 'bass', volume: 0.48, pan: 0, send: 0.1, notes: 'D2?:2.5 G2?:.5 A2?:1 | D2:2' },
    {
      instrument: 'drums',
      volume: 0.3,
      pan: 0,
      send: 0.2,
      notes: 'dum:1 tek?:1 dum?:1 tek?:.5 tek:.5 | dum:2',
    },
  ],
}

export const pieces = { level, rush, finish }
