import { course } from './levels.js'
import { nodes, unlocked, finished } from './tree.js'
import { formatTime, elapsed } from './physics.js'
import { stone, dyes } from './map/fruits.js'
import { tilt } from './map/grove.js'

export { stone }

export const icon = (name) =>
  '<svg class="icon" aria-hidden="true"><use href="/art/icons.svg#' + name + '"/></svg>'
export const button = (action, label, symbol = '', style = 'big') =>
  `<button type="button" class="${style}" data-action="${action}">${symbol ? icon(symbol) : ''}${label}</button>`
export const round = (action, label, symbol) =>
  `<button class="round" type="button" data-action="${action}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`
export const roleName = (role) => (role ? '<b class="water">Su</b>' : '<b class="fire">Ateş</b>')
export const closeButton = button('close', 'Kapat', 'x', 'minor')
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
  return `<div class="keyboard-pair">
    <div>${roleName(0)}${keys(fireWasd)}</div>
    <div>${roleName(1)}${keys(!fireWasd)}</div>
    </div>`
}
export function options(wasd, sound, musical, fireWasd, mode) {
  const shared = `<section class="key-options"><h3>Aynı klavyede</h3>
    ${keyboardPair(fireWasd)}
    ${button('swap', 'Tuşları değiştir', 'shuffle', 'tool')}</section>`
  const online = `<section class="key-options"><h3>Çevrimiçi</h3>
    <div class="controls">
    ${button('wasd', keys(true) + 'WASD', '', 'pick' + (wasd ? ' on' : ''))}
    ${button('arrows', keys(false) + 'Yön tuşları', '', 'pick' + (wasd ? '' : ' on'))}
    </div>
    <p class="small">Boşluk tuşuyla da zıplayabilirsin.</p></section>`
  return `<h2>Ayarlar</h2>
    ${mode === 'online' ? '' : shared}
    ${mode === 'local' ? '' : online}
    ${button('sound', 'Ses efektleri <b>' + (sound ? 'Açık' : 'Kapalı') + '</b>', sound ? 'volume-2' : 'volume-x', 'tool wide')}
    ${button('music', 'Müzik <b>' + (musical ? 'Açık' : 'Kapalı') + '</b>', musical ? 'music' : 'volume-x', 'tool wide')}
    ${button('close', 'Tamam', 'check')}`
}
export function help() {
  return `<h2>Nasıl oynanır?</h2>
  <p>${roleName(0)} lavdan, ${roleName(1)} sudan geçebilir. Diğer rengin ve zehrin üzerinden atla. Biriniz düşerse bölüm baştan başlar.</p>
  <p>Kendi rengindeki taşları topla. Kolu sonuna kadar itmek için yön tuşunu basılı tut. Ters yönden iterek geri çevir. Düğmenin ortasında ağırlığını ver veya üzerine sandık it.</p>
  <p>İkiniz kendi kapınızda buluşunca bölüm biter ve bağlı yollar açılır. Elmas biçimli bölümlerde beyaz elmasları da almalısınız.</p>
  <p class="small">Aynı klavyede W ve ↑ ile zıplayın. Tuşları Ayarlar’dan değiştirebilirsiniz. Çevrimiçi oyunda başının üstünde lale duran sensin. İlerleme bu tarayıcıda saklanır.</p>
  ${button('close', 'Anladım', 'check')}`
}
export function invitePanel(role, id) {
  return `<section class="panel"><h2>Karakterini seç</h2>
    <div class="row">${id}. ${course(id).name}</div>
    <div class="controls">${[0, 1].map((value) => button('role' + value, '<img alt="" src="/art/' + (value ? 'water' : 'fire') + '.svg">' + roleName(value), '', 'pick' + (role === value ? ' on' : ''))).join('')}</div>
    ${button('create', 'Davet Linki Oluştur', 'link')}
    ${button('map', 'Geri', 'arrow-left', 'minor')}
    </section>`
}
export function waiting(role, link, level) {
  return `<section class="panel"><h2>Arkadaşını bekliyorsun</h2>
    <div class="row">${roleName(role)} <span>·</span> ${course(level).name}</div>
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
  return `<h2>${id}. ${level.name}</h2>
    <div class="row facts"><span>${kindNames[level.kind]} · Hedef ${formatTime(level.par * 60)}</span>
    ${finished(record) ? '<span class="meter">En iyi süre &nbsp; ' + formatTime(record.ticks) + ' · ' + record.rank + '</span>' : ''}</div>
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
  return `<section class="panel"><h2>${complete ? 'Perde kapandı!' : 'Bölüm tamamlandı!'}</h2>
    <h3>${level}. ${course(level).name}</h3>
    <div class="row">${icon('clock')}${formatTime(elapsed(game))} ${icon('gem')}${game.found.toString(2).replaceAll('0', '').length}/${count} ${icon('trophy')}${game.rank}</div>
    ${complete ? '<p>32 bölümü birlikte geçtiniz!</p>' : next.length > 1 ? '<p>Haritada bir sonraki yolunuzu seçin.</p>' : ''}
    ${next.length === 1 ? button('select' + next[0].id, 'Sonraki Bölüm', 'chevron-right') : ''}
    ${button('map', 'Bölümler', 'map', next.length === 1 ? 'big alt' : 'big')}
    <div class="row">${button('select' + level, 'Tekrar', 'rotate-ccw', 'minor')}${button('quit', 'Ayrıl', 'house', 'minor')}</div></section>`
}
