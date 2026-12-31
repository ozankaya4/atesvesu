// What the two dragons play beside the sheets: the bow after a level, by its grade, and what they do while they wait.
// A play is a few phrases for one of them. A phrase names the parts that move and, for each, the places of its line as
// 'when,value when,value', in seconds and in units of the scene or in radians. Everybody is seen as somebody who
// looks to the right. In a phrase nothing starts or ends together: the chest leads, the head comes late, and what
// hangs from a pin follows by its own weight, which acting.js looks after.
const { max } = Math

// A line through its places is smooth, never leaves the room between two of them and rests at every turn.
function line(places) {
  const slopes = places
    .slice(1)
    .map(([when, value], index) => (value - places[index][1]) / (when - places[index][0]))
  const heading = places.map((place, index) => {
    const [before, after] = [slopes[index - 1], slopes[index]]
    return before * after > 0 ? (2 * before * after) / (before + after) : 0
  })
  return (time) => {
    const next = places.findIndex(([when]) => when > time)
    if (next < 1) return places.at(next)[1]
    const [[from, start], [to, end]] = [places[next - 1], places[next]]
    const share = (time - from) / (to - from)
    const rest = 1 - share
    const bend = heading[next - 1] * rest - heading[next] * share
    return (
      start * rest * rest * (1 + 2 * share) +
      end * share * share * (3 - 2 * share) +
      (to - from) * share * rest * bend
    )
  }
}
// The sections of a line are divided by bars, and each has a clock of its own.
const phrase = (parts, clocks, depth = 1) => ({
  lines: Object.entries(parts).map(([part, text]) => [
    part,
    text.split(' | ').flatMap((section, index) =>
      section.split(' ').map((place) => {
        const [when, value] = place.split(',').map(Number)
        return [clocks[index](when), value * depth]
      }),
    ),
  ]),
})
function play(...phrases) {
  const lines = {}
  let length = 0
  for (const [part, places] of phrases.flatMap(({ lines = [] }) => lines)) {
    ;(lines[part] ||= []).push(line(places))
    length = max(length, places.at(-1)[0])
  }
  const all = (what) => phrases.flatMap((some) => some[what] || [])
  return {
    length,
    looks: all('looks'),
    leaps: all('leaps'),
    shut: all('shut'),
    read: (part, time) => (lines[part] || []).reduce((sum, value) => sum + value(time), 0),
  }
}
export const nothing = play()

// ---- Phrases ----
// A breath lifts the chest, the trunk goes down while one paw slides ahead, the head follows, and when the back is up
// again it still hangs. `stay` is the time below.
function bow(start, { depth = 1, pace = 1, stay = 0.5 } = {}) {
  const down = (when) => start + when * pace
  const up = (when) => down(0.8 + when) + stay
  const parts = {
    lean: '0,0 .3,-.15 .76,.49 | 0,.53 .42,-.05 .7,0',
    sink: '.04,0 .27,-.7 .7,4.2 | .02,4.7 .36,-.5 .62,0',
    head: '.06,0 .38,-.2 .92,.78 | .14,.84 .62,-.1 .92,0',
    tail: '.1,0 .36,-.26 .84,.44 | .08,.36 .56,-.12 .86,0',
    farAhead: '.34,0 .66,9 | .16,9 .44,0',
    farUp: '.34,0 .48,2.6 .66,0 | .16,0 .3,2.2 .44,0',
    nearAhead: '.42,0 .74,-3 | .24,-3 .52,0',
  }
  return { ...phrase(parts, [down, up], depth), shut: [[down(0.62), up(0.34)]] }
}
// He gathers himself, stretches, and is thrown as high as his time in the air allows, for the ground pulls everybody
// alike. `over` is a somersault, `round` a turn about the rod that holds a puppet, and `hard` a landing that takes long.
const pull = 570
function leap(start, { air, gather = 0.5, over = 0, round = 0, hard = 1 }) {
  const [off, back] = [start + gather, start + gather + air]
  const parts = {
    sink: '0,0 .74,8.4 .8,8.4 1,-1.8 | .3,-.6 | 0,-.6 .1,8 .36,-.7 .56,0',
    lean: '.05,0 .66,.16 .78,.15 1,-.22 | .5,.16 | 0,-.06 .13,.24 .45,0',
    head: '.12,0 .7,.3 .82,.28 1.06,-.26 | .5,.2 .95,-.12 | .17,.4 .42,-.06 .62,0',
    tail: '.1,0 .3,-.34 .46,.06 .62,-.36 .78,.04 .9,-.4 | .16,.32 1,.24 | .4,0',
    brow: '.2,0 .5,-1.6 .9,-1.6 | .1,1.6 .8,1 | .2,0',
    jaw: '.8,0 | .1,.2 .6,.16 | .05,0',
  }
  const clocks = [(when) => start + when * gather, (share) => off + share * air, (when) => back + when * hard]
  return {
    ...phrase(parts, clocks),
    leaps: [{ off, back, height: (pull * air * air) / 8, over, round }],
    shut: [[back + 0.01, back + 0.13 * hard]],
  }
}
const simple =
  (parts) =>
  (start, depth, pace = 1) =>
    phrase(parts, [(when) => start + when * pace], depth)
const nod = simple({ head: '0,0 .11,-.08 .28,.3 .52,0', lean: '.05,0 .3,.09 .58,0' })
const wonder = simple({ brow: '0,0 .16,2.4 1.1,2.2 1.5,0', head: '.05,0 .3,-.12 1.2,-.1 1.6,0' })
const gape = simple({ jaw: '0,0 .2,.34 .8,.3 1.1,0' })
// Laughter shakes the jaw first and the body a moment later.
const laugh = simple({
  jaw: '0,0 .1,.3 .2,.08 .3,.3 .4,.08 .5,.28 .6,.06 .7,.2 .85,0',
  sink: '.05,0 .15,1.3 .25,0 .35,1.3 .45,0 .55,1.1 .65,0 .75,.7 .9,0',
  head: '-.02,0 .16,-.22 .7,-.16 1.05,0',
})
const swish = simple({ tail: '0,0 .4,.34 .9,-.22 1.35,.14 1.9,0' })
// Dizzy: the body sways, and the eyes go on turning.
const dizzy = (start) => ({
  ...simple({
    head: '0,0 .16,.3 .42,-.36 .7,.3 .96,-.18 1.25,0',
    lean: '.06,0 .26,.14 .52,-.17 .8,.13 1.05,-.05 1.3,0',
    sink: '.1,0 .3,1.8 .56,.2 .84,1.6 1.1,0',
  })(start),
  looks: Array.from({ length: 11 }, (blank, index) => {
    const turn = (index * Math.PI) / 2
    return [start + index * 0.1, [2.2 * Math.cos(turn), 0.9 * Math.sin(turn)]]
  }),
})
// The chest fills, and then everything lets go, the tail last.
function sigh(start, depth = 1, stay = 0.5) {
  const clocks = [(when) => start + when, (when) => start + 1.2 + stay + when]
  const parts = {
    lean: '0,0 .62,-.14 1.12,.17 | 0,.15 .55,0',
    sink: '.04,0 .58,-.9 1.08,3.4 | .04,3 .6,0',
    head: '.08,0 .68,-.17 1.26,.5 | .16,.46 .75,0',
    tail: '.1,0 .7,.16 1.34,-.5 | .3,-.46 1,0',
    jaw: '.3,0 .62,-.06 .84,.24 1.2,.05 | .3,0',
    brow: '.5,0 1.1,2 | .2,1.6 .7,0',
  }
  return { ...phrase(parts, clocks, depth), shut: [[start + 0.86, start + 1.3 + stay * 0.6]] }
}
const yawn = {
  ...simple({ head: '0,0 .7,-.3 1.5,-.24 2.1,0', jaw: '.1,0 .8,.36 1.4,.32 1.8,0', lean: '0,0 .8,-.1 2,0' })(
    0,
  ),
  shut: [[0.45, 1.7]],
}
// Where the pupil goes: to the friend, to those who watch, up to the seal, down to the paws.
export const places = { friend: [2.1, 0.1], us: [-2.3, 0.1], seal: [1.7, -0.7], paws: [0.6, 0.9] }
const look = (text) => ({
  looks: text.split(', ').map((entry) => [parseFloat(entry), places[entry.split(' ')[1]]]),
})

// ---- Plays ----
// Two for each grade, so that the next bow is not the last one again.
export const plays = {
  A: [
    // He cannot wait and goes head over heels. She lets him land first, then she leaps higher, and bows lower.
    [
      play(
        look('0 friend, .25 seal, 1.6 friend, 2.1 us, 3.5 friend, 4.4 us'),
        leap(0.05, { air: 0.76, over: -1 }),
        bow(2.08, { stay: 0.72, pace: 0.92 }),
        laugh(4.02),
        leap(4.95, { air: 0.32, gather: 0.24, hard: 0.7 }),
      ),
      play(
        look('0 friend, 1 us, 4.4 friend, 6 us'),
        wonder(0.55, 0.8, 0.5),
        leap(0.72, { air: 0.9, gather: 0.56, round: 1, hard: 1.2 }),
        bow(2.44, { stay: 0.86, pace: 1.12 }),
        nod(5.1, 0.6),
      ),
    ],
    // This time she rolls over, and his mouth stays open. He wants that, too, turns too often, and is dizzy.
    [
      play(
        look('0 friend, .8 seal, 1.6 friend, 2.2 us'),
        wonder(0.8, 1, 0.7),
        gape(0.9, 1),
        leap(1.62, { air: 0.8, gather: 0.42, round: 2, hard: 1.35 }),
        dizzy(3.1),
        look('4.3 friend, 4.7 us'),
        bow(4.62, { stay: 0.36, pace: 0.86 }),
      ),
      play(
        look('0 friend, .3 seal, 1.6 us, 3 friend, 4.1 us'),
        leap(0.1, { air: 0.94, gather: 0.6, over: 1, hard: 1.15 }),
        swish(2, 0.8),
        nod(3.5, 0.8),
        bow(4.1, { stay: 0.7, pace: 1.12 }),
      ),
    ],
  ],
  B: [
    // A deep bow. He is up too early, sees that she is still down, and goes down once more.
    [
      play(
        look('0 friend, .5 us, 2.1 friend, 2.75 paws, 3.4 friend, 4.5 us'),
        nod(0.1, 0.7, 0.8),
        bow(0.56, { stay: 0.3, pace: 0.9 }),
        wonder(1.98, 1, 0.5),
        bow(2.4, { depth: 0.62, stay: 0.3, pace: 0.62 }),
        laugh(3.75, 0.8),
      ),
      play(
        look('0 friend, .8 us, 3.6 friend, 4.9 us'),
        bow(0.82, { depth: 1.05, stay: 0.95, pace: 1.2 }),
        wonder(3.6, 0.7),
        nod(4.2, 0.5),
      ),
    ],
    // After you. No, after you. And so they go together.
    [
      play(
        look('0 friend, 1.7 us, 3.6 friend, 4.7 us'),
        nod(0.12, 1.7, 1.1),
        wonder(1, 0.9, 0.45),
        bow(1.66, { stay: 0.64, pace: 1 }),
        swish(3.5, 0.9, 0.7),
      ),
      play(
        look('0 us, .3 friend, 1.8 us, 3.9 friend, 4.9 us'),
        nod(0.68, 1.8, 1.15),
        bow(1.8, { depth: 1.05, stay: 0.64, pace: 1.1 }),
        nod(4.1, 0.6),
      ),
    ],
  ],
  C: [
    // He sighs. She bows a little, looks over and nods: once more.
    [
      play(look('0 seal, 1.5 paws, 2.4 friend, 3.8 us'), sigh(0.1), nod(3, 0.9)),
      play(look('0 us, 1.1 friend, 3.3 seal, 4.1 us'), nod(0.5, 1.4, 1.7), wonder(1.6, 0.8), nod(2.4, 0.8)),
    ],
    // She lets her head hang, and he hops: come on!
    [
      play(
        look('0 us, .9 friend, 3.4 us'),
        nod(0.3, 1.2, 1.4),
        leap(1.7, { air: 0.3, gather: 0.24, hard: 0.7 }),
        leap(2.55, { air: 0.36, gather: 0.22, hard: 0.7 }),
      ),
      play(look('0 seal, 1.3 paws, 2.5 friend, 3.9 us'), sigh(0.35, 0.8, 0.7), nod(3.3, 0.9)),
    ],
  ],
}
// Without motion there is one picture of a bow: the moment in which both are down.
const together = { bow: plays.B[1], moment: 2.88 }
export const stills = { A: together, B: together, C: { bow: plays.C[0], moment: 1.75 } }
// Small things that somebody does who stands and waits.
export const habits = [
  [
    play(look('0 us, 1.1 friend'), laugh(0.3, 0.8)),
    play(yawn),
    play(look('0 us, 1.2 friend'), leap(0.1, { air: 0.3, gather: 0.24, hard: 0.7 })),
    play(look('0 paws, 1.1 friend'), swish(0.1, 1, 0.7), nod(0.9, 0.5)),
  ],
  [
    play(look('0 friend, 2.6 us'), bow(0, { depth: 0.5, pace: 1.5, stay: 0.4 })),
    play(look('0 us, 1.8 friend'), wonder(0.1, 0.8), nod(0.5, 0.5)),
    play(look('0 us, 2 seal'), swish(0, 1, 1.4)),
    play(yawn),
  ],
]
