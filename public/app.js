import * as view from './views.js'
import { levels, course } from './levels.js'
import { designs } from './designs.js'
import { cleanScores, combine, renew } from './tree.js'
import {
  formatTime,
  elapsed,
  predict,
  stepMs,
  closeAfter,
  leverStrike,
  missingCrystal,
  plateDwell,
  plateTravel,
} from './physics.js'
import { ballRadius, basketTop, deckAt, gateLeft, poolsAt } from './machines.js'
import { render, dust } from './render.js'
import { Music, pieceFor } from './music.js'
import { SharedKeyboard, startLocal, advanceLocal, direction } from './local.js'

const find = (selector) => document.querySelector(selector)
const main = find('#main'),
  hud = find('#hud'),
  notice = find('#notice'),
  field = find('#playfield'),
  dialog = find('#dialog')
const { button, round, icon, roleName } = view
// Reading window.localStorage throws when the browser blocks site data, so look it up inside the guard.
function load(name, initial, storage = 'localStorage') {
  try {
    return JSON.parse(window[storage].getItem('av-' + name)) ?? initial
  } catch {
    return initial
  }
}
function save(name, value, storage = 'localStorage') {
  try {
    window[storage].setItem('av-' + name, JSON.stringify(value))
  } catch {
    if (storage === 'localStorage') toast('Bu tarayıcıda ilerleme kaydedilemiyor.')
  }
}
function saveScores() {
  save('scores', scores)
  save('drawn', designs.length)
}
let version, editorEnabled
const published = await fetch('/campaign.json', { cache: 'no-store' })
  .then((res) => {
    version = res.headers.get('X-Game-Version')
    editorEnabled = res.headers.get('X-Editor-Enabled') === '1'
    return res.json()
  })
  .catch(() => [])
function install(level) {
  const text = (str) =>
    str.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  levels[level.id - 1] = { ...level, name: text(level.name) }
}
for (const level of published) install(level)
let scores = cleanScores(load('scores', {})),
  sound = load('sound', true),
  musical = load('music', true),
  wasd = load('wasd', true),
  fireWasd = load('fire-wasd', false)
const drawn = load('drawn', 0)
if (Object.keys(scores).length && drawn < designs.length) {
  scores = renew(scores, drawn, designs.length)
  saveScores()
}
const keyboard = new SharedKeyboard()
const music = new Music()
let role = 0,
  selected = 1
let screen,
  room,
  socket,
  rejoin,
  attempt = 0,
  localKeys = 0,
  sequence = 0,
  audio,
  toastTimer
let frame,
  previous,
  effects,
  frameAt,
  localAt,
  readyAt = 0,
  lastCue = '',
  sent = [],
  lastHud = '',
  modal = '',
  clickedView = '',
  invited = ''
const touchOnly = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches
let keyboardSeen = false
const held = new Set(),
  pointers = new Map()
function toast(message) {
  clearTimeout(toastTimer)
  find('#toast').textContent = message
  toastTimer = setTimeout(() => (find('#toast').textContent = ''), 2900)
}
// Deep tones need more strength to be heard over the music.
function tone(pitches, span = 0.09, strength = 1) {
  if (!sound || !audio || audio.state !== 'running') return
  pitches.forEach((pitch, index) => {
    const start = audio.currentTime + index * span
    const wave = audio.createOscillator(),
      volume = audio.createGain()
    wave.type = 'sine'
    wave.frequency.value = pitch
    volume.gain.setValueAtTime(0.085 * strength, start)
    volume.gain.exponentialRampToValueAtTime(0.0001, start + span * 2.5)
    wave.connect(volume).connect(audio.destination)
    wave.start(start)
    wave.stop(start + span * 2.6)
  })
}
function enableAudio() {
  if ((!sound && !musical) || !window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state !== 'running') audio.resume().catch(() => {})
  if (musical) music.connect(audio)
}
// The piece of the level ends as soon as both stand in their doors. The tune of the finish follows it.
function followMusic() {
  const game = room?.game
  if (!musical) music.play(null)
  else if (screen === 'won') music.play('finish')
  else music.play(screen === 'play' && !game.finishedAt ? pieceFor(course(room.level)) : null)
}
function motionCues(game, level, time) {
  const deathAt = game.dead < 0 ? null : (effects?.deathAt ?? time)
  const splashes = effects ? effects.splashes.filter((drop) => time - drop.born < 0.43) : []
  const pools = game.players.map((actor) => actor.pool)
  for (const [role, actor] of game.players.entries()) {
    const before = effects?.pools[role] ?? -1
    if (before === actor.pool || (!effects && game.dead !== role)) continue
    const out = actor.pool < 0
    const pool = poolsAt(level, game)[out ? before : actor.pool]
    if (!pool) continue
    const left = Math.max(pool.left + 8, Math.min(pool.left + pool.width - 8, actor.left))
    splashes.push({ left, top: pool.top, role: pool.role, born: time, out })
    if (!out && game.dead < 0) tone(role ? [527, 830, 610] : [185, 236], 0.045, role ? 1 : 2.2)
  }
  const puffs = effects ? effects.dust.filter((puff) => time - puff.born < 0.5) : []
  const falls = (game.balls || []).map((ball) => ({ left: ball.left, top: ball.top, speed: ball.velocity }))
  for (const [index, { left, top, speed }] of falls.entries()) {
    const lost = (effects?.falls[index]?.speed || 0) - Math.max(0, speed)
    if (lost < 2) continue
    puffs.push({ left, top, born: time, force: Math.min(1, lost / 6) })
    tone([104, 62], 0.07, 1.4)
  }
  const strokes = game.leverTicks.slice()
  const loads = game.loads.slice()
  const [fire, water] = game.players
  const bump = Math.max(fire.bump, water.bump)
  const shove = Math.max(fire.shove, water.shove)
  const doors = Number(fire.ready) + Number(water.ready)
  const closing = game.finishedAt && game.ticks - game.finishedAt >= closeAfter
  if (effects) {
    if (bump > effects.bump) tone([153, 92], 0.047, 1.4)
    if (shove > effects.shove) tone([158, 124, 98], 0.087, 1.4)
    if (loads.some((t, i) => t > plateDwell && effects.loads[i] <= plateDwell)) tone([118, 99], 0.075, 1.65)
    const clicked = plateDwell + plateTravel - 1
    if (loads.some((t, i) => t >= clicked && effects.loads[i] < clicked)) tone([142, 72], 0.081, 1.65)
    if (strokes.some((tick, i) => tick >= leverStrike && effects.strokes[i] < leverStrike))
      tone([145, 79, 56], 0.058, 1.75)
    else if (game.active !== effects.active) tone([290, 410])
    if (doors > effects.doors) tone([440, 659, 880], 0.085)
    if (doors < effects.doors || (closing && !effects.closing)) tone([330, 196], 0.07)
  }
  effects = {
    bump,
    shove,
    doors,
    closing,
    active: game.active,
    deathAt,
    pools,
    splashes,
    strokes,
    loads,
    dust: puffs,
    falls,
  }
}
document.addEventListener('pointerdown', enableAudio)
function modalView(type, content) {
  modal = type
  release()
  dialog.innerHTML = content
  if (!dialog.open) dialog.showModal()
}
function close() {
  modal = ''
  dialog.close()
  dialog.replaceChildren()
}
function display(name, content = '') {
  screen = name
  document.body.className = name === 'map' ? 'map' : name === 'menu' || name === 'play' ? '' : 'dim'
  main.hidden = name === 'play'
  main.innerHTML = content
  hud.hidden = field.hidden = name !== 'play'
  notice.innerHTML = ''
  notice.style.alignItems = ''
  lastCue = ''
  close()
  followMusic()
}
function home() {
  display('menu', view.menu(sound || musical, editorEnabled))
}
function invitation() {
  display('invite', view.invitePanel(role, selected))
}
function showTree() {
  display('map', view.tree(room?.scores || scores, !!room, room?.local))
}
function waitScreen() {
  display('wait', view.waiting(role, location.origin + '/#' + room.invite, room.level))
}
function send(data) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data))
}
function playLocal(id) {
  const next = startLocal(id, scores, performance.now())
  if (next) showRoom(next)
}
// The shared mode has no touch controls. Tablets may still have a keyboard attached.
function offerLocal(id) {
  if (!touchOnly || keyboardSeen) return playLocal(id)
  modalView('keyboard', view.keyboardNeeded(id))
}
function command(data) {
  if (room?.mode === 'game' && room.game.finishedAt) return
  if (!room?.local) return send(data)
  if (data.type === 'level') return playLocal(data.id)
  if (data.type === 'restart') return playLocal(room.level)
  if (data.type === 'map') return showRoom({ ...room, mode: 'map', paused: false })
  if (data.type === 'pause' && room.game.dead < 0) {
    showRoom({ ...room, paused: data.value, clock: performance.now() })
  }
}
function forget() {
  clearTimeout(rejoin)
  save('seat', null, 'sessionStorage')
  const active = socket
  socket = room = frame = previous = null
  active?.close()
  sent = []
  release()
}
function quit() {
  send({ type: 'leave' })
  forget()
  home()
}
function pending(text) {
  display(
    'pending',
    '<section class="panel"><div class="spin">' +
      icon('loader-circle') +
      '</div><h2>' +
      text +
      '</h2>' +
      button('cancel', 'İptal', 'x', 'minor') +
      '</section>',
  )
}
function connect(packet) {
  const connection = new WebSocket(
    (location.protocol === 'https:' ? 'wss' : 'ws') + '://' + location.host + '/play',
  )
  socket = connection
  connection.onopen = () => {
    if (socket === connection) send(packet)
  }
  connection.onmessage = (event) => {
    if (socket !== connection) return
    const message = JSON.parse(event.data)
    attempt = 0
    if (message.type === 'queued') pending('Oyuncu aranıyor…')
    if (message.type === 'seat') {
      role = message.role
      save('seat', message.key, 'sessionStorage')
    }
    if (message.type === 'room') showRoom(message)
    if (message.type === 'frame' && room) updateFrame(message.game, message.acks[role])
    if (message.type === 'ended') {
      forget()
      home()
      const reason = {
        invalid: 'Davetin süresi dolmuş veya oda dolu.',
        expired: 'Oturum sona erdi. Yeni bir oda açabilirsin.',
        left: 'Diğer oyuncu odadan ayrıldı.',
        locked: 'Bu bölüm henüz açık değil.',
        idle: 'Oda uzun süre işlem yapılmadığı için kapandı.',
      }
      if (reason[message.reason]) toast(reason[message.reason])
    }
  }
  connection.onclose = (event) => {
    if (socket !== connection) return
    if (event.code === 4001 || attempt >= 12) {
      forget()
      home()
      toast('Bağlantı kapandı.')
      return
    }
    pending('Yeniden bağlanılıyor…')
    const key = load('seat', null, 'sessionStorage')
    rejoin = setTimeout(
      () => connect(key ? { type: 'resume', key, drawn: designs.length } : packet),
      Math.min(500 * 2 ** attempt++, 5000),
    )
  }
}
// Pasting a link into a tab that already runs the game only changes the hash.
function followInvite() {
  const token = location.hash.slice(1)
  if (!token) return false
  history.replaceState(null, '', '/')
  if (!/^[\w-]{32}$/.test(token)) return false
  if (room?.invite === token) toast('Bu senin davet linkin. Arkadaşına gönder.')
  else if (room && !room.local && !room.alone) {
    invited = token
    modalView('invited', view.acceptInvite())
  } else join(token)
  return true
}
function join(token) {
  send({ type: 'leave' })
  openRoom({ type: 'join', invite: token, drawn: designs.length })
}
function openRoom(packet) {
  forget()
  attempt = transit = 0
  pending('Bağlanılıyor…')
  connect(packet)
}
function showRoom(message) {
  const wasPlaying = room?.mode === 'game'
  // Keys and touches held through a restart belong to the next attempt as well.
  const carry = wasPlaying && screen === 'play' && !dialog.open && !room.paused && !message.paused
  room = message
  if (room.layout) install(room.layout)
  find('#pad').hidden = !!room.local
  if (room.alone) {
    waitScreen()
    return
  }
  if (room.missing) {
    display(
      'missing',
      '<section class="panel">' +
        (room.game?.ticks === 0
          ? '<h2>Arkadaşın bekleniyor</h2><p>Bağlantısı şu an kapalı. Arkadaşın geri dönünce oyun başlayacak.</p>'
          : '<h2>Bağlantı koptu</h2><p>Oyununuz duraklatıldı. Arkadaşının geri dönmesi için 90 saniye bekliyoruz.</p>') +
        button('quit', 'Odadan Ayrıl', 'house', 'minor') +
        '</section>',
    )
    return
  }
  if (room.mode === 'map') {
    showTree()
    return
  }
  if (room.mode === 'won') {
    scores = combine(cleanScores(load('scores', scores)), room.scores)
    saveScores()
    if (!musical) tone([392, 494, 587, 784], 0.14)
    display('won', view.result(room))
    return
  }
  if (room.mode !== 'game') return
  if (!carry) release()
  display('play')
  hud.innerHTML = `<div class="meter">${room.local ? icon('keyboard') : roleName(role) + ' ·'} ${room.level}. ${course(room.level).name}</div>
  <div class="meter">${icon('clock')}<span id="time">00:00</span> ${icon('gem')}<span id="found"></span></div>
  <div class="corner">${round('restart', 'Tekrar başlat', 'rotate-ccw')}${round('pause', 'Duraklat', 'pause')}</div>`
  lastHud = ''
  sent = []
  settled = 0
  effects = frame = previous = null
  drift = { left: 0, top: 0 }
  readyAt = performance.now() + (room.game.ticks === 0 ? 650 : wasPlaying ? 720 : 1000)
  if (room.local) {
    frame = room.game
    if (!frame.ticks) room.clock = readyAt
    updateHud(frame)
  } else updateFrame(room.game, 0)
  if (room.game.dead >= 0) tone([220, 147, 98], 0.15, 1.7)
  if (room.paused) pauseMenu()
  // The server clears both inputs with every start.
  else if (carry && !room.local && localKeys) transmit()
}
function pauseMenu() {
  modalView(
    'pause',
    `<h2>Oyun duraklatıldı</h2>${room.local ? view.keyboardPair(fireWasd) : ''}
    ${button('continue', 'Devam Et', 'play')}
    ${button('options', 'Ayarlar', 'settings', 'big alt')}
    <div class="row">${button('map', 'Bölümler', 'map', 'minor')}${button('askQuit', 'Ayrıl', 'house', 'minor')}</div>`,
  )
}
let transit = 0
// The last keys the server confirmed. They hold until the first change still in flight.
let settled = 0
// How closely the partner is tied to a moving machine or a ball, from 0 to 1.
let coupled = 0
// What the last snapshots corrected in the partner's predicted position, fading out.
let drift = { left: 0, top: 0 }
function nearMachine(level, state, actor) {
  const close = (middle, width, top) =>
    Math.abs(actor.left - middle) < width / 2 + 60 && Math.abs(actor.top - top) < 150
  return (
    (level.platforms || []).some((deck, index) => {
      const { left, top } = deckAt(deck, state.platforms[index].offset)
      return close(left + deck.width / 2, deck.width, top)
    }) ||
    level.gates.some(
      (gate, index) => gate.slides && close(gateLeft(gate, state.gates[index]), 32, gate.top),
    ) ||
    (level.swings || []).some(({ center, top, width, drop }, index) => {
      const { angle } = state.swings[index]
      return close(center + drop * Math.sin(angle), width, top + drop * Math.cos(angle))
    }) ||
    (level.pulleys || []).some((pulley, index) =>
      pulley.centers.some((middle, side) =>
        close(middle, pulley.width, basketTop(pulley, side, state.pulleys[index].travel)),
      ),
    ) ||
    (level.seesaws || []).some(({ center, width, top }) => close(center, width, top)) ||
    state.crates.some((crate) => close(crate.left, 60, crate.top)) ||
    (state.balls || []).some(
      (ball) => Math.abs(actor.top - ball.top) < 60 && close(ball.left, 2 * ballRadius, ball.top),
    )
  )
}
function updateFrame(game, ack) {
  // The predicted frame may already hold the gem. Compare confirmed states only.
  if (frame && game.found !== room.game.found) tone([880, 1320], 0.085)
  const before = frame
  previous = frame ? room.game : null
  room.game = game
  frame = structuredClone(game)
  frameAt = localAt = performance.now()
  const confirmed = sent.find((item) => item.number === ack)
  if (confirmed && previous) {
    const elapsed = frameAt - confirmed.stamp
    if (elapsed < 400) {
      const estimate = Math.max(0, elapsed - 25)
      transit = transit ? transit * 0.7 + estimate * 0.3 : estimate
    }
  }
  if (confirmed) settled = confirmed.keys
  sent = sent.filter((item) => item.number > ack)
  // Replay changes still in flight, but never let speculative movement decide a result.
  if (game.ticks > 0 && game.dead < 0 && !room.paused) {
    const start = Math.max(frameAt - 160, Math.min(frameAt - transit, sent[0]?.stamp ?? frameAt))
    for (let stamp = start; stamp < frameAt; stamp += stepMs) {
      const item = sent.findLast((input) => input.stamp <= stamp)
      predict(course(room.level), frame, role, item?.keys ?? settled)
    }
  }
  if (before) {
    const guess = before.players[1 - role]
    const actor = frame.players[1 - role]
    // A rider stays on the machine. Only a jump the prediction could not know is eased in.
    if (!guess.grounded || !actor.grounded)
      for (const key of ['left', 'top']) {
        drift[key] += guess[key] - actor[key]
        if (Math.abs(drift[key]) > 120 || game.dead >= 0) drift[key] = 0
      }
  }
  updateHud(game)
}
function updateHud(game) {
  const clock = formatTime(elapsed(game))
  const gems = game.found.toString(2).replaceAll('0', '').length + '/' + course(room.level).gems.length
  if (lastHud !== clock + gems) {
    find('#time').textContent = clock
    find('#found').textContent = gems
    lastHud = clock + gems
  }
}
// Whether the page has already changed over to what comes after the game.
function stepLocal(stamp, patience) {
  const { game } = room
  const { found, dead } = game
  const next = advanceLocal(room, keyboard, stamp, patience)
  if (next !== room || next.mode === 'won') {
    showRoom(next)
    return true
  }
  if (game.found !== found) tone([880, 1320], 0.085)
  if (game.dead !== dead) tone([220, 147, 98], 0.15, 1.7)
  updateHud(game)
}
// A hidden tab draws nothing and its timers run about once a second, or once a minute after a while.
// The game on one keyboard goes on there and makes up for the time between.
function stepHidden() {
  if (screen === 'play' && frame && room.local) stepLocal(performance.now(), 65000)
}
setInterval(() => document.hidden && stepHidden(), 250)
function loop(stamp) {
  requestAnimationFrame(loop)
  if (screen !== 'play' || !frame) return
  const level = course(room.level),
    game = room.game
  if (room.local) {
    if (stepLocal(stamp)) return
  } else if (game.dead < 0 && !room.paused && stamp >= readyAt) {
    while (localAt + stepMs <= Math.min(stamp, frameAt + 100)) {
      predict(level, frame, role, localKeys)
      localAt += stepMs
    }
  }
  // Keep interpolated positions separate from the next physics prediction.
  let pose = frame
  if (previous) {
    const portion = Math.min(1, Math.max(0, (stamp - frameAt) / 50))
    const smooth = (before, now) => before + (now - before) * portion
    const other = 1 - role
    const players = frame.players.map((actor) => ({ ...actor }))
    // Render riders and their support at the same predicted instant.
    const beside = nearMachine(level, frame, players[other])
    // Change over gradually, before the feet reach the machine.
    coupled = Math.max(0, Math.min(1, coupled + (beside ? 0.08 : -0.08)))
    for (const key of ['top', 'left', 'distance', 'depth', 'horizontal', 'strain', 'slope', 'load']) {
      const past = smooth(previous.players[other][key], game.players[other][key])
      players[other][key] = past + (players[other][key] + (drift[key] || 0) - past) * coupled
    }
    for (const key of ['left', 'top']) drift[key] *= 0.85
    for (const i of [0, 1]) players[i].door = smooth(previous.players[i].door, game.players[i].door)
    const switches = game.switches.map((amount, i) => {
      const pad = level.pads[i]
      const local = pad.lever
        ? frame.drivers[i] === role
        : Math.abs(players[role].left - pad.left) < 54 && Math.abs(players[role].top - pad.top) < 22
      return local ? frame.switches[i] : smooth(previous.switches[i], amount)
    })
    // A sliding block touches the players, so it belongs to the same instant as they do.
    const gates = game.gates.map((amount, i) =>
      level.gates[i].slides ? frame.gates[i] : smooth(previous.gates[i], amount),
    )
    pose = { ...frame, players, switches, gates }
  }
  motionCues(game, level, stamp / 1000)
  followMusic()
  render(level, pose, room.local ? null : role, stamp / 1000, effects)
  const cue =
    game.dead >= 0
      ? 'lost'
      : !game.finishedAt && game.players.every((player) => player.ready) && missingCrystal(level, game)
        ? 'gem'
        : ''
  if (lastCue === cue) return
  lastCue = cue
  const text =
    cue === 'lost' ? roleName(game.dead) + ' düştü. Yeniden başlıyorsunuz…' : 'Eksik beyaz elmas var!'
  notice.style.alignItems = cue === 'lost' ? (game.players[game.dead].top > 340 ? 'start' : 'end') : ''
  notice.innerHTML = cue
    ? '<div class="banner' + (cue === 'lost' ? ' defeat' : '') + '">' + text + '</div>'
    : ''
}

function configure() {
  modalView(
    'options',
    view.options(wasd, sound, musical, fireWasd, room ? (room.local ? 'local' : 'online') : 'menu'),
  )
}
function setSound(effects, melodies) {
  const louder = effects && !sound
  sound = effects
  musical = melodies
  save('sound', sound)
  save('music', musical)
  enableAudio()
  if (louder) tone([587, 784])
  followMusic()
  if (modal === 'options') configure()
  if (screen === 'menu') main.innerHTML = view.menu(sound || musical, editorEnabled)
}
const actions = {
  home,
  acceptInvite: () => join(invited),
  swap: () => {
    fireWasd = !fireWasd
    save('fire-wasd', fireWasd)
    configure()
  },
  role0: () => {
    role = 0
    invitation()
  },
  role1: () => {
    role = 1
    invitation()
  },
  map: () => (room ? command({ type: 'map' }) : showTree()),
  help: () => modalView('help', view.help()),
  editor: () => location.assign('/admin'),
  options: configure,
  sound: () => setSound(!sound, musical),
  music: () => setSound(sound, !musical),
  silence: () => (sound || musical ? setSound(false, false) : setSound(true, true)),
  wasd: () => {
    wasd = true
    save('wasd', true)
    configure()
  },
  arrows: () => {
    wasd = false
    save('wasd', false)
    configure()
  },
  full: async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      toast('Tam ekran kullanılamıyor.')
    }
  },
  create: () => openRoom({ type: 'create', level: selected, role, scores, drawn: designs.length }),
  copy: async () => {
    const input = find('#link')
    try {
      await navigator.clipboard.writeText(input.value)
    } catch {
      input.select()
      if (!document.execCommand('copy')) {
        toast('Linki seçip kopyalayabilirsin.')
        return
      }
    }
    const copy = find('[data-action=copy]')
    if (copy) copy.innerHTML = icon('check') + 'Link Kopyalandı'
  },
  share: async () => {
    try {
      await navigator.share({ title: 'Ateş ve Su', url: find('#link').value })
    } catch {}
  },
  quit,
  // Back to the levels, to choose another one or another way to play.
  cancel: () => {
    send({ type: 'leave' })
    forget()
    showTree()
  },
  restart: () => command({ type: 'restart' }),
  pause: () => command({ type: 'pause', value: true }),
  continue: () => command({ type: 'pause', value: false }),
  askQuit: () =>
    modalView(
      'quit',
      (room.local
        ? '<h2>Ana menüye dönülsün mü?</h2><p>Bitirdiğiniz bölümler kayıtlı kalacak.</p>'
        : '<h2>Odadan ayrılmak istiyor musun?</h2><p>Bu oda ikiniz için de kapanacak. Bitirdiğiniz bölümler kayıtlı kalacak.</p>') +
        button('quit', 'Ayrıl', 'house') +
        button('close', 'Vazgeç', 'arrow-left', 'minor'),
    ),
  close: () => {
    if (room?.paused && modal !== 'pause') pauseMenu()
    else if (modal === 'pause') actions.continue()
    else close()
  },
}
document.addEventListener('fullscreenchange', () => {
  if (screen === 'menu') main.innerHTML = view.menu(sound || musical, editorEnabled)
})
dialog.addEventListener('cancel', (event) => {
  event.preventDefault()
  actions.close()
})
document.addEventListener('click', (event) => {
  if (event.target.id === 'link') event.target.select()
  // The second click of a double click may meet a button that has only just come up under the pointer.
  const here = screen + ' ' + modal
  if (event.detail > 1 && here !== clickedView) return
  clickedView = here
  const action = event.target.closest('button')?.dataset.action
  if (!action) return
  if (action !== 'sound' && action !== 'silence') tone([540], 0.045)
  if (actions[action]) {
    actions[action]()
    return
  }
  const found = action.match(/^(stone|select|invite|local|keyboard|match)(\d+)$/)
  if (!found) return
  const id = Number(found[2])
  if (room) command({ type: 'level', id })
  else if (found[1] === 'stone') modalView('level', view.levelDetails(id, scores[id]))
  else if (found[1] === 'local') offerLocal(id)
  else if (found[1] === 'keyboard') playLocal(id)
  else if (found[1] === 'match') openRoom({ type: 'match', level: id, scores, drawn: designs.length })
  else {
    selected = id
    invitation()
  }
})

function controls() {
  if (room?.local) {
    keyboard.update(held, fireWasd)
    return
  }
  let keys = 0
  for (const code of held) keys |= binding(code)
  for (const value of pointers.values()) keys |= value
  if (keys === localKeys) return
  if (!(localKeys & 4) && keys & 4 && frame?.players[role].grounded) tone([355, 520], 0.06)
  localKeys = keys
  if (screen === 'play' && !room?.paused) transmit()
}
function transmit() {
  const input = { type: 'input', keys: localKeys, number: ++sequence }
  send(input)
  sent.push({ ...input, stamp: performance.now() })
  if (sent.length > 50) sent.shift()
}
function release() {
  held.clear()
  keyboard.clear()
  pointers.clear()
  document.querySelectorAll('#pad button').forEach((control) => control.classList.remove('pressed'))
  controls()
}
function binding(code) {
  if (room?.local) return direction(code, true) || direction(code, false)
  return code === 'Space' ? 4 : direction(code, wasd)
}
window.addEventListener('keydown', (event) => {
  keyboardSeen = true
  if (screen !== 'play' || dialog.open || event.metaKey || event.ctrlKey || event.altKey) return
  if (event.code === 'Escape' && !event.repeat) {
    event.preventDefault()
    actions.pause()
    return
  }
  if (!binding(event.code)) return
  event.preventDefault()
  if (!event.repeat) {
    enableAudio()
    if (room?.local) {
      if (!frame.ticks && performance.now() < readyAt) readyAt = room.clock = performance.now()
      const player = direction(event.code, fireWasd) ? 0 : 1
      if (binding(event.code) === 4 && frame.players[player].grounded) tone([355, 520], 0.06)
    }
    held.add(event.code)
    controls()
  }
})
window.addEventListener('keyup', (event) => {
  held.delete(event.code)
  controls()
})
for (const control of document.querySelectorAll('#pad button')) {
  const key = Number(control.dataset.key)
  control.innerHTML = icon({ 1: 'move-left', 2: 'move-right', 4: 'arrow-up' }[key])
  control.onpointerdown = (event) => {
    event.preventDefault()
    control.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, key)
    control.classList.add('pressed')
    controls()
  }
  control.onlostpointercapture = (event) => {
    pointers.delete(event.pointerId)
    control.classList.remove('pressed')
    controls()
  }
  control.oncontextmenu = (event) => event.preventDefault()
}
// Keys let go of elsewhere are never reported here. The game itself goes on.
window.addEventListener('blur', release)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) release()
  else stepHidden()
})
window.addEventListener('storage', (event) => {
  if (event.key === 'av-scores') scores = cleanScores(load('scores', {}))
})
dust()
requestAnimationFrame(loop)
const key = load('seat', null, 'sessionStorage')
window.addEventListener('hashchange', followInvite)
if (followInvite()) {
  // The link takes precedence over an earlier seat in this tab.
} else if (key) {
  pending('Odaya dönülüyor…')
  connect({ type: 'resume', key, drawn: designs.length })
} else {
  home()
}

// Keep an active run intact. Let players decide when to pick up a new release.
let changed = false
async function checkVersion() {
  if (document.hidden || changed || !version) return
  try {
    const res = await fetch('/campaign.json', { method: 'HEAD', cache: 'no-store' })
    const latest = res.headers.get('X-Game-Version')
    if (res.ok && latest && latest !== version) {
      changed = true
      toast('Yeni sürüm hazır. Uygun olduğunda sayfayı yenile.')
      const update = document.createElement('button')
      update.id = 'update'
      update.textContent = 'Yeni sürüm · Yenile'
      update.onclick = () => location.reload()
      document.body.append(update)
    }
  } catch {}
}
document.addEventListener('visibilitychange', checkVersion)
setInterval(checkVersion, 120000)
