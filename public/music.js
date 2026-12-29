import { rate } from './synth.js'
import { pieces } from './pieces.js'

// Below the sounds of the game, which tell the players something.
export const volumes = { level: 0.23, rush: 0.16, finish: 0.25 }
const fade = 0.7

export const pieceFor = (level) => (level.kind === 'race' ? 'rush' : 'level')

// Plays one piece at a time. A piece that is already playing goes on, also through a restart of the level.
export class Music {
  constructor() {
    this.recordings = {}
    this.wanted = null
    this.playing = null
  }
  // Browsers allow sound only after the first click or key.
  connect(context) {
    if (this.context) return
    this.context = context
    this.worker = new Worker('/music-worker.js', { type: 'module' })
    this.worker.onmessage = ({ data: { name, sides } }) => {
      const recording = context.createBuffer(2, sides[0].length, rate)
      sides.forEach((side, channel) => recording.copyToChannel(side, channel))
      this.recordings[name] = recording
      this.begin()
    }
    const names = Object.keys(pieces)
    for (const name of names.sort((one, other) => (other === this.wanted) - (one === this.wanted)))
      this.worker.postMessage(name)
  }
  play(name) {
    if (this.wanted === name) return
    this.wanted = name
    this.stop()
    this.begin()
  }
  begin() {
    const recording = this.recordings[this.wanted]
    if (!recording || this.playing) return
    const source = this.context.createBufferSource()
    const loudness = this.context.createGain()
    source.buffer = recording
    source.loop = !!pieces[this.wanted].loop
    loudness.gain.value = volumes[this.wanted]
    source.connect(loudness).connect(this.context.destination)
    source.start()
    this.playing = { source, loudness, volume: volumes[this.wanted] }
  }
  stop() {
    if (!this.playing) return
    const { source, loudness, volume } = this.playing
    const now = this.context.currentTime
    loudness.gain.setValueAtTime(volume, now)
    loudness.gain.linearRampToValueAtTime(0, now + fade)
    source.stop(now + fade)
    this.playing = null
  }
}
