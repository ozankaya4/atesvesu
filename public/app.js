import * as view from './views.js'
import { levels, course } from './levels.js'
import { designs } from './designs.js'
import { cleanScores, combine, finished, nodes, renew, unlocked } from './tree.js'
import {
  formatTime,
  elapsed,
  closeAfter,
  leverStrike,
  missingCrystal,
  plateDwell,
  plateTravel,
} from './physics.js'
import { poolsAt } from './machines.js'
import { crateHalf, crateIn } from './wading.js'
import { render, arrive, settle, prepare, sharpen, watchPace } from './render.js'
import { setPage } from './theatre/theatre.js'
import { onSize } from './theatre/layers.js'
import { Music, pieceFor } from './music.js'
import { Netplay } from './netplay.js'
import { Pad } from './pad.js'
import { languageOf, languages, speak, words } from './words.js'
import { SharedKeyboard, startLocal, advanceLocal, direction } from './local.js'

const find = (selector) => document.querySelector(selector)
const main = find('#main'),
  hud = find('#hud'),
  notice = find('#notice'),
  field = find('#playfield'),
  dialog = find('#dialog')
const { button, round, icon, roleName, levelName } = view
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
    if (storage === 'localStorage') toast(words.cannotSave)
  }
}
function saveScores() {
  save('scores', scores)
  save('drawn', designs.length)
}
// Before anything is waited for, so that nobody reads a word of the other language.
let language = load('language', '')
if (!Object.hasOwn(languages, language)) language = languageOf(navigator.language)
translate()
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
  selected = 1,
  // The level that is on the cloth.
  shown = 0,
  // Says what stands on this page, in the language that is spoken now.
  tell = () => ''
let screen,
  room,
  socket,
  rejoin,
  // Since when an answer of the server is due, or 0.
  silent = 0,
  giveUp,
  attempt = 0,
  localKeys = 0,
  sequence = 0,
  audio,
  toastTimer,
  slow
let frame,
  effects,
  readyAt = 0,
  lastCue = '',
  lastHud = '',
  modal = '',
  clickedView = '',
  invited = ''
const touchOnly = matchMedia('(pointer: coarse)').matches
// Tablets may still have a keyboard attached. The first key tells.
let keyboardSeen = false
const hasKeys = () => !touchOnly || keyboardSeen
// Whether the last thing pressed was a key.
let typing = false
const held = new Set()
const net = new Netplay()
const pad = new Pad(find('#pad'), controls)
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
// What happens for a moment. Its picture says how long, and nothing takes longer than a second.
const recent = (name, time) => (effects?.[name] || []).filter(({ born }) => time - born < 1)
function motionCues(game, level, time, found) {
  const deathAt = game.dead < 0 ? null : (effects?.deathAt ?? time)
  const splashes = recent('splashes', time)
  const waters = poolsAt(level, game)
  const waders = [...game.players, ...game.crates]
  const pools = [
    ...game.players.map((actor) => actor.pool),
    ...game.crates.map((crate) => crateIn(waters, crate)),
  ]
  for (const [index, { left }] of waders.entries()) {
    const before = effects?.pools[index] ?? -1
    const now = pools[index]
    if (before === now || (!effects && game.dead !== index)) continue
    const out = now < 0
    const pool = waters[out ? before : now]
    if (!pool) continue
    const within = (spot) => Math.max(pool.left + 8, Math.min(pool.left + pool.width - 8, spot))
    const sides = index < game.players.length ? null : [left - crateHalf, left + crateHalf].map(within)
    splashes.push({ left: within(left), top: pool.top, role: pool.role, born: time, out, sides })
    if (!out && game.dead < 0)
      tone(pool.role === 1 ? [527, 830, 610] : [185, 236], 0.045, pool.role === 1 ? 1 : 2.2)
  }
  const taken = recent('taken', time)
  const fresh = effects ? found & ~effects.found : 0
  level.gems.forEach((gem, index) => {
    if (fresh & (1 << index)) taken.push({ ...gem, born: time })
  })
  const puffs = recent('dust', time)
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
    taken,
    found,
    falls,
  }
}
for (const name of ['pointerdown', 'pointerup', 'touchend']) document.addEventListener(name, enableAudio)
// Whoever uses the keyboard stays on the button they have pressed, if it is still there.
function fill(place, content) {
  const last = document.activeElement?.dataset?.action
  place.innerHTML = content
  if (last) place.querySelector(`[data-action="${last}"]`)?.focus()
}
function modalView(type, content) {
  modal = type
  release()
  dialog.className = ''
  fill(dialog, content)
  if (dialog.open) return
  dialog.showModal()
  // Only the keyboard needs a mark on the first button, and Safari would always draw it. That button may stand far
  // down in a low window, where the heading has to come first.
  if (!typing) dialog.focus()
  dialog.scrollTop = 0
}
// The game goes on at once, and meanwhile the sheet goes back to the lamp.
async function close() {
  modal = ''
  dialog.className = 'leaving'
  await Promise.allSettled(dialog.getAnimations().map(({ finished }) => finished))
  if (modal) return
  dialog.close()
  dialog.replaceChildren()
}
const changePage = (anew) => setPage(screen, room ? room.level : screen === 'invite' && selected, anew)
const write = () => fill(main, (screen === 'menu' || screen === 'play' ? '' : view.tongue()) + tell())
function display(name, content = () => '') {
  screen = name
  tell = content
  document.body.className = name === 'map' ? 'map' : name === 'menu' || name === 'play' ? '' : 'dim'
  changePage()
  main.inert = dialog.inert = false
  main.hidden = name === 'play'
  write()
  hud.hidden = field.hidden = name !== 'play'
  notice.innerHTML = ''
  notice.style.alignItems = ''
  lastCue = ''
  close()
  followMusic()
}
function home() {
  display('menu', () => view.menu(sound || musical, editorEnabled))
}
function invitation() {
  display('invite', () => view.invitePanel(role, selected))
}
// One lamp goes down while the other comes up.
function take(next) {
  role = next
  for (const value of [0, 1]) find(`[data-action=role${value}]`).classList.toggle('on', value === role)
}
function showTree() {
  const known = room?.scores || scores
  display('map', () => view.tree(known, !!room, room?.local))
  if (!room) return
  // Two who are together start at once when they pick a stone, most often a new one that they have just reached.
  const fresh = nodes.filter(({ id }) => unlocked(id, known) && !finished(known[id]))
  const next = fresh.find(({ parent }) => parent === room.level) || fresh[0]
  if (next) prepare(course(next.id))
}
function waitScreen() {
  display('wait', () => view.waiting(role, location.origin + '/#' + room.invite, room.level))
  prepare(course(room.level))
}
function send(data) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data))
}
function playLocal(id) {
  const next = startLocal(id, scores, performance.now())
  if (next) showRoom(next)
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
  clearTimeout(slow)
  clearTimeout(rejoin)
  save('seat', null, 'sessionStorage')
  const active = socket
  socket = room = frame = null
  active?.close()
  silent = 0
  release()
}
function quit() {
  send({ type: 'leave' })
  forget()
  home()
}
function pending(reason) {
  display(
    'pending',
    () =>
      '<section class="panel"><div class="spin">' +
      icon('loader-circle') +
      '</div><h2>' +
      reason() +
      '</h2>' +
      button('cancel', words.cancel, 'x', 'minor') +
      '</section>',
  )
}
function connect(packet) {
  const connection = new WebSocket(
    (location.protocol === 'https:' ? 'wss' : 'ws') + '://' + location.host + '/play',
  )
  socket = connection
  connection.onopen = () => {
    if (socket !== connection) return
    silent = performance.now()
    send(packet)
  }
  connection.onmessage = (event) => {
    if (socket !== connection) return
    const message = JSON.parse(event.data)
    clearTimeout(slow)
    silent = 0
    if (message.type === 'pong') {
      answers = true
      return
    }
    attempt = 0
    if (message.type === 'queued') pending(() => words.searching)
    if (message.type === 'seat') {
      role = message.role
      save('seat', message.key, 'sessionStorage')
    }
    if (message.type === 'room') showRoom(message)
    if (message.type === 'frame' && room) updateFrame(message)
    if (message.type === 'ended') {
      forget()
      home()
      const reason = words.ends[message.reason]
      if (reason) toast(reason)
    }
  }
  connection.onclose = (event) => lost(event.code)
  silent = performance.now()
  function lost(code) {
    if (socket !== connection) return
    socket = null
    clearTimeout(slow)
    clearTimeout(rejoin)
    if (code === 4001 || attempt >= 16) {
      forget()
      home()
      toast(words.lineClosed)
      return
    }
    pending(() => words.reconnecting)
    const key = load('seat', null, 'sessionStorage')
    rejoin = setTimeout(
      () => connect(key ? { type: 'resume', key, drawn: designs.length } : packet),
      Math.min(250 * 2 ** attempt++, 5000),
    )
  }
  giveUp = () => {
    lost()
    connection.close()
  }
}
// When a phone changes networks or wakes up, the line can be dead without either side being told. The game
// would stand still until the page is loaded again. So ask for an answer now and then, and dial again without one.
const patience = 2500
let answers = false
let checked = 0
function checkLine() {
  if (!socket || document.hidden || socket.readyState > WebSocket.OPEN) return
  const now = performance.now()
  // After a time in which the page itself stood still, the answer may be about to be read.
  if (silent && now - checked > 1500) silent = now
  checked = now
  if (socket.readyState === WebSocket.CONNECTING) {
    if (now - silent > 2 * patience) giveUp()
    return
  }
  // A server of the previous release does not know the question.
  if (answers && silent && now - silent > patience) return giveUp()
  silent ||= now
  send({ type: 'ping' })
}
setInterval(checkLine, 500)
// Pasting a link into a tab that already runs the game only changes the hash.
function followInvite() {
  const token = location.hash.slice(1)
  if (!token) return false
  history.replaceState(null, '', '/')
  if (!/^[\w-]{32}$/.test(token)) return false
  if (room?.invite === token) toast(words.ownLink)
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
  attempt = 0
  // The same for every new try, so that the server knows who has come back.
  packet.ticket = String(crypto.getRandomValues(new Uint32Array(6)))
  // Over most lines the answer is there before anybody could read this. Until then nothing can be pressed twice.
  // Whoever comes with an invitation has no page yet and sees it at once.
  main.inert = dialog.inert = true
  slow = setTimeout(() => pending(() => words.connecting), screen ? 400 : 0)
  connect(packet)
}
function showRoom(message) {
  const wasPlaying = room?.mode === 'game'
  // Keys and touches held through a restart belong to the next attempt as well.
  const carry = wasPlaying && screen === 'play' && !modal && !room.paused && !message.paused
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
      () =>
        `<section class="panel" data-alone="${role}">` +
        (room.game?.ticks === 0
          ? `<h2>${words.friendAway}</h2><p>${words.friendAwayLong}</p>`
          : `<h2>${words.lineLost}</h2><p>${words.lineLostLong}</p>`) +
        button('quit', words.quitRoom, 'house', 'minor') +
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
    display('won', () => view.result(room))
    const next = nodes.filter(({ parent }) => parent === room.level)
    if (next.length === 1) prepare(course(next[0].id))
    return
  }
  if (room.mode !== 'game') return
  if (!carry) release()
  // During a pause the time stands still, and a scene on its way to the cloth would stay a shadow.
  if (room.paused) settle()
  else if (screen !== 'play' || shown !== room.level) arrive()
  shown = room.level
  display('play')
  writeHud()
  effects = null
  readyAt = performance.now() + (room.game.ticks === 0 ? 650 : wasPlaying ? 720 : 1000)
  if (room.local) {
    frame = room.game
    if (!frame.ticks) room.clock = readyAt
    updateHud(frame)
  } else {
    const { game, wait, paused } = room
    net.begin(course(room.level), role, game, { wait, paused, now: performance.now() })
    frame = net.frame
    updateHud(game)
  }
  if (room.game.dead >= 0) tone([220, 147, 98], 0.15, 1.7)
  if (room.paused) pauseMenu()
  // The server clears both inputs with every start.
  else if (carry && !room.local && localKeys) transmit()
}
// Nothing here keeps the focus, or the space bar would press it with every jump.
function writeHud() {
  hud.innerHTML = `<div class="meter"><div>${room.local ? '' : roleName(role) + ' ·'} ${room.level}. ${levelName(room.level)}</div></div>
  <div class="meter">${icon('clock')}<span id="time">00:00</span> ${icon('gem')}<span id="found"></span></div>
  <div class="corner right">${view.flags()}${round('restart', words.restart, 'rotate-ccw')}${round('pause', words.pause, 'pause')}</div>`
  lastHud = ''
}
function pauseMenu() {
  modalView(
    'pause',
    `<h2>${words.paused}</h2>${room.local ? view.keyboardPair(fireWasd) : ''}
    ${button('continue', words.resume, 'play')}
    ${button('options', words.settings, 'settings', 'big alt')}
    <div class="row">${button('map', words.levels, 'map', 'minor')}${button('askQuit', words.leave, 'house', 'minor')}</div>`,
  )
}
function updateFrame({ game, acks, heard }) {
  if (screen !== 'play' || !frame) return
  // The predicted frame may already hold the gem. Compare confirmed states only.
  if (game.found !== room.game.found) tone([880, 1320], 0.085)
  room.game = game
  net.receive(game, acks[role], heard?.[role], performance.now())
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
// A paused game stands still behind its sheet. The window may change meanwhile, so it is painted again now and then.
let painted = 0
let moment = 0
function loop(stamp) {
  requestAnimationFrame(loop)
  const playing = screen === 'play' && !!frame
  watchPace(stamp, playing)
  if (!playing) return
  if (!room.paused) moment = stamp
  else if (stamp - painted < 250) return
  painted = stamp
  const level = course(room.level),
    game = room.game
  let pose = frame
  if (room.local) {
    if (stepLocal(stamp)) return
    pose = frame
  } else {
    net.advance(stamp)
    frame = net.frame
    pose = net.pose(stamp)
  }
  motionCues(game, level, moment / 1000, pose.found)
  followMusic()
  render(level, pose, room.local ? null : role, moment / 1000, effects)
  const { left, top, width } = field.firstElementChild.getBoundingClientRect()
  const point = width / 1200
  pad.reveal(
    pose.players.map((actor) => [left + actor.left * point, top + (actor.top - 28) * point]),
    22 * point,
  )
  const cue =
    game.dead >= 0
      ? 'lost'
      : !game.finishedAt && game.players.every((player) => player.ready) && missingCrystal(level, game)
        ? 'gem'
        : ''
  if (lastCue === cue) return
  lastCue = cue
  const text = cue === 'lost' ? words.lost(roleName(game.dead)) : words.gemMissing
  notice.style.alignItems = cue === 'lost' ? (game.players[game.dead].top > 340 ? 'start' : 'end') : ''
  notice.innerHTML = cue
    ? '<div class="banner' + (cue === 'lost' ? ' defeat' : '') + '">' + text + '</div>'
    : ''
}

function configure() {
  const mode = !hasKeys() ? 'touch' : !room ? 'menu' : room.local ? 'local' : 'online'
  modalView('options', view.options(wasd, sound, musical, fireWasd, mode))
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
  if (screen === 'menu') write()
}
// The page itself is written in Turkish and is only told to speak another language.
function translate() {
  speak(language)
  document.documentElement.lang = language
  document.title = words.title
  for (const [place, text] of Object.entries(words.page)) find(place).textContent = text
  for (const [place, label] of Object.entries(words.labels)) find(place).setAttribute('aria-label', label)
  // What is still on the screen from before.
  find('#toast').textContent = ''
  const update = find('#update')
  if (update) update.textContent = words.reload
}
const actions = {
  home,
  language: () => {
    language = language === 'en' ? 'tr' : 'en'
    // The page that leaves is measured before its words change. The game goes on, only its boards are written anew.
    if (screen !== 'play') changePage(true)
    translate()
    save('language', language)
    write()
    // Without a room another page is about to come.
    if (screen !== 'play' || !room) return
    writeHud()
    updateHud(room.local ? frame : room.game)
    // So that the notice is written again, or goes.
    lastCue = null
  },
  acceptInvite: () => join(invited),
  swap: () => {
    fireWasd = !fireWasd
    save('fire-wasd', fireWasd)
    configure()
  },
  role0: () => take(0),
  role1: () => take(1),
  map: () => (room ? command({ type: 'map' }) : showTree()),
  help: () => modalView('help', view.help(hasKeys())),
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
      toast(words.noFullscreen)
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
        toast(words.copyYourself)
        return
      }
    }
    const copy = find('[data-action=copy]')
    if (copy) copy.innerHTML = icon('check') + words.copied
  },
  share: async () => {
    try {
      await navigator.share({ title: words.title, url: find('#link').value })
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
        ? `<h2>${words.toMenu}</h2><p>${words.levelsStay}</p>`
        : `<h2>${words.toLeave}</h2><p>${words.roomCloses}</p>`) +
        button('quit', words.leave, 'house') +
        button('close', words.never, 'arrow-left', 'minor'),
    ),
  close: () => {
    if (room?.paused && modal !== 'pause') pauseMenu()
    else if (modal === 'pause') actions.continue()
    else close()
  },
}
document.addEventListener('fullscreenchange', () => {
  if (screen === 'menu') write()
})
dialog.addEventListener('cancel', (event) => {
  event.preventDefault()
  actions.close()
})
// Two who are together start with the press on a stone, so its level is cut as soon as somebody points at it.
let pointing
for (const [name, patience] of [
  ['pointerover', 90],
  ['pointerdown', 0],
])
  document.addEventListener(name, ({ target }) => {
    clearTimeout(pointing)
    const [, id] = target.closest?.('button')?.dataset.action?.match(/^stone(\d+)$/) || []
    if (id && room) pointing = setTimeout(() => prepare(course(Number(id))), patience)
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
  const found = action.match(/^(stone|select|invite|local|match)(\d+)$/)
  if (!found) return
  const id = Number(found[2])
  if (room) command({ type: 'level', id })
  else if (found[1] === 'stone') {
    modalView('level', view.levelDetails(id, scores[id], hasKeys()))
    prepare(course(id))
  } else if (found[1] === 'local') playLocal(id)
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
  keys |= pad.keys
  if (keys === localKeys) return
  if (!(localKeys & 4) && keys & 4 && frame?.players[role].grounded) tone([355, 520], 0.06)
  localKeys = keys
  if (screen === 'play' && !room?.paused) transmit()
}
function transmit() {
  send({ type: 'input', keys: localKeys, number: ++sequence, steady: true })
  net.press(sequence, localKeys, performance.now())
}
// Repeat the keys, so that both sides agree on them again soon whatever happened on the way. The server lets
// go of keys that are no longer repeated.
setInterval(() => {
  if (screen !== 'play' || !room || room.local || room.paused) return
  if (room.game.dead < 0 && !room.game.finishedAt) transmit()
}, 100)
function release() {
  held.clear()
  keyboard.clear()
  pad.clear()
}
function binding(code) {
  if (room?.local) return direction(code, true) || direction(code, false)
  return code === 'Space' ? 4 : direction(code, wasd)
}
window.addEventListener('pointerdown', () => (typing = false), true)
window.addEventListener('keydown', (event) => {
  keyboardSeen = typing = true
  if (screen !== 'play' || modal || event.metaKey || event.ctrlKey || event.altKey) return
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
for (const control of document.querySelectorAll('#pad button'))
  control.innerHTML = icon({ 1: 'move-left', 2: 'move-right', 4: 'arrow-up' }[control.dataset.key])
// Keys let go of elsewhere are never reported here. The game itself goes on.
window.addEventListener('blur', release)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return release()
  stepHidden()
  // What was silent while the page slept says nothing.
  if (silent) silent = performance.now()
  checkLine()
})
// Browsers make a click of the first finger only. Pausing has to work while another one holds a direction.
document.addEventListener(
  'touchend',
  (event) => {
    const [{ target, clientX, clientY }] = event.changedTouches
    const control = target.closest?.('#hud button')
    if (!control || !event.touches.length) return
    event.preventDefault()
    if (control.contains(document.elementFromPoint(clientX, clientY))) control.click()
  },
  { passive: false },
)
// In a part of the screen turning the tablet does not help.
function measure() {
  const whole = innerWidth > 0.9 * Math.min(window.screen.width, window.screen.height)
  document.documentElement.classList.toggle('part', !whole)
}
let resting
onSize(() => {
  measure()
  // A new sharpness paints everything anew. That waits until the window rests.
  clearTimeout(resting)
  resting = setTimeout(sharpen, 250)
})
// The first call of onSize only comes after the first picture.
measure()
sharpen(0)
window.addEventListener('storage', (event) => {
  if (event.key === 'av-scores') scores = cleanScores(load('scores', {}))
})
requestAnimationFrame(loop)
const key = load('seat', null, 'sessionStorage')
window.addEventListener('hashchange', followInvite)
if (followInvite()) {
  // The link takes precedence over an earlier seat in this tab.
} else if (key) {
  pending(() => words.returning)
  connect({ type: 'resume', key, drawn: designs.length })
} else {
  home()
}
// The menu does not need all the letters, but the first window has to have them at once. So they come next.
requestAnimationFrame(async () => {
  await document.fonts.ready
  const rest = [document.fonts.load('1em Rakkas', 'İğ'), document.fonts.load('500 1em Alegreya Sans', 'ğ')]
  // Whoever leaves the page in the meantime does not need them any more.
  await Promise.allSettled(rest)
})

// Keep an active run intact. Let players decide when to pick up a new release.
let changed = false
async function checkVersion() {
  if (document.hidden || changed || !version) return
  try {
    const res = await fetch('/campaign.json', { method: 'HEAD', cache: 'no-store' })
    const latest = res.headers.get('X-Game-Version')
    if (res.ok && latest && latest !== version) {
      changed = true
      toast(words.newVersion)
      const update = document.createElement('button')
      update.id = 'update'
      update.className = 'big'
      update.textContent = words.reload
      update.onclick = () => location.reload()
      document.body.append(update)
    }
  } catch {}
}
document.addEventListener('visibilitychange', checkVersion)
setInterval(checkVersion, 120000)
