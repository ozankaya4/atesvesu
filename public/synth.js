// A small orchestra that turns written notes into sound samples. It needs no browser, so the tests can play it too.
export const rate = 32000
const turn = 2 * Math.PI
const steps = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

// 'D4', 'Bb3' or 'F#5' as a frequency.
export function pitch(name) {
  const [, letter, sign, octave] = /^([A-G])([#b]?)(\d)$/.exec(name)
  const half = steps[letter] + { '#': 1, b: -1, '': 0 }[sign] + 12 * octave - 57
  return 440 * 2 ** (half / 12)
}
// 'D4:1 F4+A4:.5 -:.5 | G4!:2' as notes with their beats. '-' is a rest, '!' is louder, '?' softer, '|' only
// helps reading.
export function read(text) {
  let beat = 0
  const notes = []
  for (const word of text.split(/[\s|]+/).filter(Boolean)) {
    const [, names, force, beats] = /^(.+?)([!?]?):([\d.]+)$/.exec(word)
    const length = Number(beats)
    if (names !== '-')
      for (const name of names.split('+'))
        notes.push({ name, beat, length, force: { '!': 1.3, '?': 0.6, '': 1 }[force] })
    beat += length
  }
  return { notes, beats: beat }
}

// The same noise every time, so that a piece always sounds the same.
function noise() {
  let seed = 20261229
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return seed / 2147483648
  }
}
const seconds = (span) => Math.round(span * rate)
// Overtones that each fade in their own time: [multiple, loudness, seconds until it is almost gone].
function struck(overtones, click = 0) {
  return (frequency, length, random) => {
    const longest = Math.max(...overtones.map(([, , fade]) => fade)) * Math.min(1.4, (440 / frequency) ** 0.4)
    const samples = new Float32Array(seconds(longest))
    for (const [multiple, loudness, fade] of overtones) {
      const step = (turn * frequency * multiple) / rate
      if (step > 2.8) continue
      const loss = Math.exp(-5.5 / (seconds(fade) * Math.min(1.4, (440 / frequency) ** 0.4)))
      let level = loudness
      for (let index = 0; index < samples.length; index++) {
        samples[index] += level * Math.sin(step * index)
        level *= loss
      }
    }
    for (let index = 0; index < seconds(0.012); index++)
      samples[index] += click * random() * (1 - index / seconds(0.012))
    return ease(samples)
  }
}
// No sound begins or ends with a crack.
function ease(samples, attack = 0.002, release = 0.02) {
  const [first, last] = [seconds(attack), Math.min(samples.length, seconds(release))]
  for (let index = 0; index < first && index < samples.length; index++) samples[index] *= index / first
  for (let index = 0; index < last; index++) samples[samples.length - 1 - index] *= index / last
  return samples
}
// A string: a short burst of noise that runs round and loses its edge with every turn. Plucked near its middle
// it sounds hollow, near its end sharp.
function plucked(bright, ring, spot) {
  return (frequency, length, random) => {
    const period = rate / frequency - 0.5
    const size = Math.floor(period)
    const between = period - size
    const burst = new Float32Array(size + 1)
    let [smooth, soft] = [0, 0]
    // Twice round, so that the filter has settled where the string begins again.
    for (let index = 0; index < 2 * size + 2; index++) {
      const place = index % (size + 1)
      if (index <= size) burst[place] = random()
      smooth += bright * (burst[place] - smooth)
      soft += bright * (smooth - soft)
      if (index > size) burst[place] = soft
    }
    const apart = Math.round(size * spot)
    const line = burst.map((value, index) => value - burst[(index + apart) % (size + 1)])
    const loud = Math.hypot(...line) / Math.sqrt(size + 1)
    const samples = new Float32Array(seconds(Math.min(ring, length + ring * 0.5)))
    const loss = Math.exp(-6 / (ring * frequency))
    let [place, before] = [0, 0]
    for (let index = 0; index < samples.length; index++) {
      const next = (place + 1) % (size + 1)
      const now = line[next] * (1 - between) + line[place] * between
      samples[index] = (now * 0.24) / loud
      line[place] = loss * 0.5 * (now + before)
      before = now
      place = next
    }
    return ease(samples, 0.003, 0.08)
  }
}
// A blown or bowed tone that lasts as long as the note is written.
function held(overtones, { attack, release, wobble = 0, breath = 0, spread = 0, bloom = 0 }) {
  return (frequency, length, random) => {
    const samples = new Float32Array(seconds(length + release))
    const voices = spread ? [1 - spread, 1 + spread] : [1]
    let air = 0
    for (const [multiple, loudness] of overtones)
      for (const detune of voices) {
        const step = (turn * frequency * multiple * detune) / rate
        if (step > 2.8) continue
        let phase = 0
        for (let index = 0; index < samples.length; index++) {
          const depth = wobble * Math.min(1, index / seconds(0.45))
          phase += step * (1 + depth * Math.sin((turn * 5.1 * index) / rate))
          // With bloom the upper tones open only after the lower ones.
          const open = bloom && multiple > 1 ? Math.min(1, index / seconds(bloom * multiple)) : 1
          samples[index] += open * (loudness / voices.length) * Math.sin(phase)
        }
      }
    const [rise, fall] = [seconds(attack), seconds(release)]
    for (let index = 0; index < samples.length; index++) {
      air += 0.25 * (random() - air)
      const open = Math.min(1, index / rise) * Math.min(1, (samples.length - index) / fall)
      const blow = breath * (0.35 + 1.1 * Math.exp((-7 * index) / rate))
      samples[index] = (samples[index] + blow * air) * open * open * (3 - 2 * open)
    }
    return samples
  }
}
// A skin: a tone that drops, a few overtones that do not fit it, and the slap of the hand.
function drum({ from, to, drop, fade, skin = [], slap = 0, dark = 0.3, dry = 0.03, body = 1 }) {
  return (frequency, length, random) => {
    const samples = new Float32Array(seconds(fade * 1.4))
    let [phase, low] = [0, 0]
    for (let index = 0; index < samples.length; index++) {
      const time = index / rate
      phase += (turn * (to + (from - to) * Math.exp(-time / drop))) / rate
      low += dark * (random() - low)
      let value = body * Math.sin(phase) * Math.exp((-5 * time) / fade)
      for (const [tone, loudness, end] of skin)
        value += loudness * Math.sin(turn * tone * time) * Math.exp((-5 * time) / end)
      samples[index] = value + slap * low * Math.exp(-time / dry)
    }
    return ease(samples, 0.001)
  }
}
// Many small grains that hit one after the other.
function rattle(span) {
  return (frequency, length, random) => {
    const samples = new Float32Array(seconds(span + 0.03))
    for (let grain = 0; grain < 46; grain++) {
      const place = (random() + 1) / 2
      const start = seconds(span * place)
      const tone = 5200 + 2600 * random()
      const loudness = 0.32 * Math.sin(Math.PI * Math.min(1, place * 0.9 + 0.1)) * (0.6 + 0.4 * random())
      for (let index = 0; index < seconds(0.012) && start + index < samples.length; index++)
        samples[start + index] +=
          loudness * Math.sin((turn * tone * index) / rate) * Math.exp(-index / seconds(0.0022))
    }
    return ease(samples)
  }
}
// Metal: tones that do not fit each other, with a little hiss.
function cymbal(fade, hiss, attack = 0.001) {
  const tones = [2093, 2741, 3517, 4283, 5147, 6029, 7411, 8627, 9973]
  return (frequency, length, random) => {
    const samples = new Float32Array(seconds(fade * 1.3))
    let low = 0
    tones.forEach((tone, order) => {
      const end = fade * (1.1 - 0.08 * order)
      const loss = Math.exp(-5 / seconds(end))
      let level = 0.11
      const phase = random() * turn
      for (let index = 0; index < samples.length; index++) {
        const shake = 1.6 * Math.sin((turn * (tone * 0.271) * index) / rate)
        samples[index] += level * Math.sin((turn * tone * index) / rate + shake + phase)
        level *= loss
      }
    })
    for (let index = 0; index < samples.length; index++) {
      const raw = random()
      low += 0.6 * (raw - low)
      samples[index] += hiss * (raw - low) * Math.exp((-7 * index) / rate / fade)
    }
    return ease(samples, attack)
  }
}

export const instruments = {
  // Tuned wood and metal.
  kalimba: struck(
    [
      [1, 0.7, 1.5],
      [2, 0.09, 0.7],
      [5.4, 0.17, 0.16],
      [8.9, 0.06, 0.07],
    ],
    0.05,
  ),
  marimba: struck(
    [
      [1, 0.78, 0.8],
      [3.9, 0.23, 0.2],
      [9.2, 0.06, 0.06],
    ],
    0.06,
  ),
  bell: struck([
    [1, 0.42, 2.6],
    [2, 0.2, 1.8],
    [2.76, 0.2, 1.1],
    [5.4, 0.16, 0.5],
    [8.93, 0.1, 0.14],
  ]),
  // Strings: a bright lute, a soft harp.
  lute: plucked(0.62, 1.4, 0.13),
  harp: plucked(0.3, 2.4, 0.46),
  bass: struck([
    [1, 0.8, 1.1],
    [2, 0.3, 0.7],
    [3, 0.12, 0.35],
    [4, 0.05, 0.2],
  ]),
  // These last as long as they are written.
  flute: held(
    [
      [1, 0.6],
      [2, 0.14],
      [3, 0.05],
    ],
    { attack: 0.06, release: 0.12, wobble: 0.004, breath: 0.16 },
  ),
  horn: held(
    [
      [1, 0.4],
      [2, 0.28],
      [3, 0.2],
      [4, 0.11],
      [5, 0.06],
      [6, 0.03],
    ],
    { attack: 0.035, release: 0.1, wobble: 0.002, bloom: 0.03 },
  ),
  strings: held(
    [
      [1, 0.34],
      [2, 0.2],
      [3, 0.12],
      [4, 0.08],
      [5, 0.05],
      [6, 0.03],
    ],
    { attack: 0.09, release: 0.16, wobble: 0.003, spread: 0.002, breath: 0.12 },
  ),
  pad: held(
    [
      [1, 0.4],
      [2, 0.12],
      [3, 0.07],
      [4, 0.03],
    ],
    { attack: 0.7, release: 0.9, spread: 0.0012 },
  ),
}
export const drums = {
  dum: drum({
    from: 135,
    to: 84,
    drop: 0.03,
    fade: 0.42,
    skin: [
      [212, 0.28, 0.2],
      [297, 0.16, 0.12],
    ],
    slap: 0.7,
    dark: 0.12,
    dry: 0.02,
  }),
  tek: drum({
    from: 430,
    to: 360,
    drop: 0.01,
    fade: 0.07,
    skin: [
      [713, 0.35, 0.06],
      [1180, 0.2, 0.04],
    ],
    slap: 0.8,
    dark: 0.5,
    dry: 0.012,
    body: 0.45,
  }),
  ka: drum({
    from: 300,
    to: 262,
    drop: 0.01,
    fade: 0.1,
    skin: [[431, 0.3, 0.07]],
    slap: 0.6,
    dark: 0.3,
    dry: 0.012,
    body: 0.5,
  }),
  kick: drum({ from: 230, to: 50, drop: 0.018, fade: 0.28, slap: 0.4, dark: 0.3, dry: 0.006, body: 1.1 }),
  snare: drum({
    from: 240,
    to: 186,
    drop: 0.015,
    fade: 0.13,
    skin: [[331, 0.2, 0.09]],
    slap: 0.75,
    dark: 0.7,
    dry: 0.055,
    body: 0.45,
  }),
  tom: drum({
    from: 205,
    to: 142,
    drop: 0.04,
    fade: 0.32,
    skin: [
      [243, 0.25, 0.16],
      [338, 0.13, 0.1],
    ],
    slap: 0.4,
    dark: 0.2,
    dry: 0.012,
  }),
  floor: drum({
    from: 150,
    to: 96,
    drop: 0.04,
    fade: 0.45,
    skin: [
      [167, 0.35, 0.34],
      [238, 0.16, 0.16],
    ],
    slap: 0.4,
    dark: 0.16,
    dry: 0.014,
  }),
  shaker: rattle(0.075),
  hat: cymbal(0.06, 0.3),
  open: cymbal(0.34, 0.25),
  crash: cymbal(1.7, 0.3),
}

// Echoes of a stone hall: eight delays that feed each other, a little different on each side.
function hall(left, right, sent, size, damp) {
  const lines = [1427, 1601, 1867, 2053, 2251, 2399, 2617, 2797].map((span) => new Float32Array(span))
  const places = lines.map(() => 0)
  const dull = lines.map(() => 0)
  const out = lines.map(() => 0)
  for (let index = 0; index < sent.length; index++) {
    let sum = 0
    for (let line = 0; line < 8; line++) {
      const heard = lines[line][places[line]]
      dull[line] += damp * (heard - dull[line])
      out[line] = dull[line] * size
      sum += out[line]
    }
    for (let line = 0; line < 8; line++) {
      lines[line][places[line]] = sent[index] + out[line] - sum / 4
      if (++places[line] === lines[line].length) places[line] = 0
    }
    left[index] += 0.35 * (out[0] - out[2] + out[4] - out[6])
    right[index] += 0.35 * (out[1] - out[3] + out[5] - out[7])
  }
}

// Plays a piece. Each part names its instrument, or 'drums' where the notes are names of drums.
// A piece that loops gets the echo of its end folded over its beginning, so nobody hears the seam.
export function perform({ tempo, parts, loop, echo = 0.84, damp = 0.45, loudness = 0.16, swing = 0 }) {
  const beat = 60 / tempo
  const random = noise()
  const scores = parts.map((part) => ({ ...part, ...read(part.notes) }))
  const beats = Math.max(...scores.map((score) => score.beats))
  const length = seconds(beats * beat)
  const total = length + seconds(4)
  const [left, right, sent] = [0, 1, 2].map(() => new Float32Array(total))
  const ready = new Map()
  for (const { instrument, volume = 1, pan = 0, send = 0.25, notes } of scores)
    for (const note of notes) {
      const key = [instrument, note.name, note.length].join()
      if (!ready.has(key)) {
        const play = instrument === 'drums' ? drums[note.name] : instruments[instrument]
        const frequency = instrument === 'drums' ? 0 : pitch(note.name)
        ready.set(key, play(frequency, note.length * beat, random))
      }
      const samples = ready.get(key)
      // With swing the second half of every beat comes late.
      const late = note.beat % 1 === 0.5 ? swing : 0
      const start = seconds((note.beat + late) * beat)
      const strength = volume * note.force
      const [near, far] = [
        strength * Math.cos(((pan + 1) * Math.PI) / 4),
        strength * Math.sin(((pan + 1) * Math.PI) / 4),
      ]
      const last = Math.min(samples.length, total - start)
      for (let index = 0; index < last; index++) {
        const value = samples[index]
        left[start + index] += near * value
        right[start + index] += far * value
        sent[start + index] += strength * send * value
      }
    }
  hall(left, right, sent, echo, damp)
  const sides = [left, right].map((side) => {
    if (!loop) return side
    const round = side.slice(0, length)
    for (let index = length; index < total; index++) round[index - length] += side[index]
    return round
  })
  // Every piece comes out equally loud, and its peaks bend instead of breaking.
  let power = 0
  for (const side of sides) for (const value of side) power += value * value
  const gain = loudness / Math.sqrt(power / (2 * (loop ? length : seconds(beats * beat))))
  for (const side of sides)
    for (let index = 0; index < side.length; index++) side[index] = Math.tanh(side[index] * gain)
  return sides
}
