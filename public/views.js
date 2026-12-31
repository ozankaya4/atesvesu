import { course } from './levels.js'
import { nodes, unlocked, finished } from './tree.js'
import { formatTime, elapsed } from './physics.js'
import { stone, dyes } from './map/fruits.js'
import { tilt } from './map/grove.js'
import { pane } from './theatre/portrait.js'
import { tulip } from './scene/effects.js'

export { stone }

// Under the address of this version, which the browser keeps. So the signs are there without a line, too.
const icons = new URL('art/icons.svg', import.meta.url).pathname
export const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="${icons}#${name}"/></svg>`
export const button = (action, label, symbol = '', style = 'big') =>
  `<button type="button" class="${style}" data-action="${action}">${symbol ? icon(symbol) : ''}${label}</button>`
export const round = (action, label, symbol) =>
  `<button class="round" type="button" data-action="${action}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`
export const roleName = (role) => (role ? '<b class="water">Su</b>' : '<b class="fire">Ateş</b>')
export const kindNames = { duo: 'İşbirliği', gem: 'Beyaz elmas', race: 'Zamana karşı' }
export function menu(audible, editorEnabled) {
  return `<div class="corner left menu-tools">
      ${round('help', 'Nasıl oynanır?', 'circle-help')}
      ${editorEnabled ? button('editor', 'Bölüm Editörü', 'lock-keyhole', 'tool') : ''}
    </div>
    <div class="corner right">${round('silence', audible ? 'Sesi kapat' : 'Sesi aç', audible ? 'volume-2' : 'volume-x')}${document.fullscreenEnabled ? round('full', 'Tam ekran', document.fullscreenElement ? 'minimize' : 'maximize') : ''}</div>
    <section class="menu">
    <h1>Ateş ve Su</h1>
    <div class="actions">
      ${button('map', 'Bölümler', 'map')}
      ${button('options', 'Ayarlar', 'settings', 'big alt')}
    </div>
    </section>`
}
export function keys(wasd) {
  return (
    '<div class="keyset">' +
    (wasd ? ['A', 'W', 'D'] : ['←', '↑', '→']).map((key) => '<kbd>' + key + '</kbd>').join('') +
    '</div>'
  )
}
export function keyboardPair(fireWasd) {
  return `<div class="keyboard-pair">${roleName(0)}${roleName(1)}${keys(fireWasd)}${keys(!fireWasd)}</div>`
}
export function options(wasd, sound, musical, fireWasd, mode) {
  const shared = `<section class="key-options"><h3>Aynı klavyede</h3>
    ${keyboardPair(fireWasd)}
    ${button('swap', 'Tuşları değiştir', 'shuffle', 'tool')}</section>`
  const online = `<section class="key-options"><h3>Çevrimiçi</h3>
    ${button('wasd', keys(true) + 'WASD', '', 'pick' + (wasd ? ' on' : ''))}
    ${button('arrows', keys(false) + 'Yön tuşları', '', 'pick' + (wasd ? '' : ' on'))}
    <p class="small">Boşluk tuşuyla da zıplayabilirsin.</p></section>`
  const toggle = (action, label, symbol, on) => {
    const state = on ? 'Açık' : 'Kapalı'
    return button(action, `${label}<b>${state}</b>`, on ? symbol : 'volume-x', on ? 'wide on' : 'wide')
  }
  // A phone has no keys to choose from.
  const keyed = `<div class="halves">${mode === 'online' ? '' : shared}${mode === 'local' ? '' : online}</div>`
  return `<h2>Ayarlar</h2>
    ${mode === 'touch' ? '' : keyed}
    <div class="halves">${toggle('sound', 'Ses efektleri', 'volume-2', sound)}
    ${toggle('music', 'Müzik', 'music', musical)}</div>
    ${button('close', 'Tamam')}`
}
export function help(keyed) {
  return `<h2>Nasıl oynanır?</h2>
  <div class="halves">
  <div><p>${roleName(0)} lavdan, ${roleName(1)} sudan geçebilir. Diğer rengin ve zehrin üzerinden atla. Biriniz düşerse bölüm baştan başlar.</p>
  <p>Kendi rengindeki taşları topla. Kolu sonuna kadar itmek için yön tuşunu basılı tut. Ters yönden iterek geri çevir. Düğmenin ortasında ağırlığını ver veya üzerine sandık it.</p></div>
  <div><p>İkiniz kendi kapınızda buluşunca bölüm biter ve bağlı yollar açılır. Elmas biçimli bölümlerde beyaz elmasları da almalısınız.</p>
  <p class="small">${keyed ? 'Aynı klavyede W ve ↑ ile zıplayın. Tuşları Ayarlar’dan değiştirebilirsiniz. ' : ''}Çevrimiçi oyunda başının üstünde lale duran sensin. İlerleme bu tarayıcıda saklanır.</p></div>
  </div>
  ${button('close', 'Anladım')}`
}
// An arched window with a lamp behind it and a few cuts under its sill. The figure stands on the sill, and the
// arch cuts off what is larger. The two look at each other. Over the chosen one stands the tulip of the levels.
function portrait(role) {
  const [heart, edge] = role ? ['#e9fff6', '#3aa3cb'] : ['#fff0b8', '#f08526']
  return `<puppet-portrait role-of="${role}"><svg viewBox="-4 -8 228 262" aria-hidden="true" stroke-width="2.8" stroke-dasharray="8 6.5">
    <radialGradient id="lamp${role}" cy=".62" r=".66">
      <stop stop-color="${heart}"/><stop offset="1" stop-color="${edge}"/></radialGradient>
    <path fill="url(#lamp${role})" d="${pane}"/>
    <path fill="none" stroke="currentColor" stroke-linecap="round" d="M4 222V108C4 85 14 72 31 67
      C33 50 46 38 63 37C71 21 91 15 110 -4C129 15 149 21 157 37C174 38 187 50 189 67
      C206 72 216 85 216 108V222"/>
    <path fill="currentColor" d="M6 236C16 231 34 231 44 236C34 241 16 241 6 236Z
      M58 236C74 230 146 230 162 236C146 242 74 242 58 236Z
      M176 236C186 231 204 231 214 236C204 241 186 241 176 236Z"/>
    <g class="tulip"><path fill="${heart}" d="${tulip}" transform="translate(110 -28) scale(2)"/></g>
    </svg></puppet-portrait>${roleName(role)}`
}
export function invitePanel(role, id) {
  const choice = (value) =>
    button('role' + value, portrait(value), '', role === value ? 'pick window on' : 'pick window')
  return `<section class="panel"><h2>Karakterini seç</h2>
    <h3>${id}. ${course(id).name}</h3>
    <div class="row">${choice(0)}${choice(1)}</div>
    ${button('create', 'Davet Linki Oluştur', 'link')}
    ${button('map', 'Geri', 'arrow-left', 'minor')}
    </section>`
}
export function waiting(role, link, level) {
  return `<section class="panel" data-alone="${role}"><h2>Arkadaşını bekliyorsun</h2>
    <h3>${roleName(role)} · ${level}. ${course(level).name}</h3>
    <input aria-label="Davet linki" readonly value="${link}" id="link">
    ${button('copy', 'Linki Kopyala', 'copy')}
    ${navigator.share ? button('share', 'Paylaş', 'share-2', 'minor') : ''}
    <p class="small">Linki arkadaşına gönder. O katıldığında oyun otomatik başlayacak.</p>
    ${button('cancel', 'İptal', 'x', 'minor')}</section>`
}
export function acceptInvite() {
  return `<h2>Davete katılmak istiyor musun?</h2>
    <p>Şu anki oda ikiniz için de kapanacak. Bitirdiğiniz bölümler kayıtlı kalacak.</p>
    ${button('acceptInvite', 'Davete Katıl', 'users-round')}
    ${button('close', 'Vazgeç', 'arrow-left', 'minor')}`
}
export function tree(scores, inRoom, local) {
  const stateOf = (id) => (finished(scores[id]) ? 'done' : unlocked(id, scores) ? 'open' : 'locked')
  const listed = (wanted) =>
    nodes
      .filter(wanted)
      .map(({ id }) => id)
      .join(' ')
  const stones = nodes.map(({ id, kind, left, top }) => {
    const state = stateOf(id)
    const locked = state === 'locked'
    const label = id + '. ' + course(id).name + (locked ? ' · Kilitli' : '')
    const place = `left:${left / 12}%;top:${top / 8.5}%;--tilt:${tilt(id)}deg`
    return `<button class="stone ${state}" data-action="stone${id}" title="${label}" aria-label="${label}"
      style="${place}" ${locked ? 'disabled' : ''}>${stone(kind, state, id, scores[id]?.rank)}</button>`
  })
  const open = listed(({ id }) => stateOf(id) === 'open')
  const light = `way="${listed(({ id }) => scores[id])}" open="${open}"`
  return `<div class="corner left">${round(inRoom ? 'askQuit' : 'home', inRoom && !local ? 'Odadan ayrıl' : 'Ana menü', inRoom ? 'house' : 'arrow-left')}</div>
    <div class="map-head"><h2>Bölümler</h2><b>${Object.values(scores).filter(finished).length} / 32</b></div>
    <div class="tree">${dyes}<life-tree ${light}></life-tree>${stones.join('')}</div>
    <div class="legend">${Object.entries(kindNames)
      .map(([type, label]) => '<span>' + stone(type) + label + '</span>')
      .join('')}</div>`
}
// Two players who are already together skip this and start at once.
// Two can share a keyboard only where there is one.
export function levelDetails(id, record, shared) {
  const level = course(id)
  const best = finished(record) && `En iyi süre <b>${formatTime(record.ticks)}</b> · <b>${record.rank}</b>`
  return `<h2>${id}. ${level.name}</h2>
    <div class="facts"><span>${kindNames[level.kind]} · Hedef ${formatTime(level.par * 60)}</span>
    ${best ? `<span class="meter">${best}</span>` : ''}</div>
    ${button('invite' + id, 'Arkadaşını Davet Et', 'users-round')}
    ${shared ? button('local' + id, 'Aynı Klavyede Oyna', 'keyboard', 'big alt') : ''}
    ${button('match' + id, 'Rastgele Eşleş', 'shuffle', 'big alt')}
    ${button('close', 'Geri', 'arrow-left', 'minor')}`
}
export function result(room) {
  const { game, level, scores } = room
  const count = course(level).gems.length
  const next = nodes.filter((node) => node.parent === level)
  const complete = nodes.every(({ id }) => finished(scores[id]))
  return `<section class="panel result"><h2>${complete ? 'Perde kapandı!' : 'Bölüm tamamlandı!'}</h2>
    <h3>${level}. ${course(level).name}</h3>
    <div class="score"><span>${icon('clock')}${formatTime(elapsed(game))}</span>
    <b class="seal" style="background-image:url(/art/seal-${game.rank}.svg)">${game.rank}</b>
    <span>${icon('gem')}${game.found.toString(2).replaceAll('0', '').length}/${count}</span></div>
    ${complete ? '<p>32 bölümü birlikte geçtiniz!</p>' : next.length > 1 ? '<p>Haritada bir sonraki yolunuzu seçin.</p>' : ''}
    ${next.length === 1 ? button('select' + next[0].id, 'Sonraki Bölüm', 'chevron-right') : ''}
    ${button('map', 'Bölümler', 'map', next.length === 1 ? 'big alt' : 'big')}
    <div class="row">${button('select' + level, 'Tekrar', 'rotate-ccw', 'minor')}${button('quit', 'Ayrıl', 'house', 'minor')}</div></section>`
}
