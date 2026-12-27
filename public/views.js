import { course, workshops } from './levels.js'
import { nodes, unlocked, finished } from './tree.js'
import { formatTime, elapsed } from './physics.js'

export const icon = (name) =>
  '<svg class="icon" aria-hidden="true"><use href="/art/icons.svg#' + name + '"/></svg>'
export const button = (action, label, symbol = '', style = 'big') =>
  `<button type="button" class="${style}" data-action="${action}">${symbol ? icon(symbol) : ''}${label}</button>`
export const round = (action, label, symbol) =>
  `<button class="round" type="button" data-action="${action}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`
export const roleName = (role) => (role ? '<b class="water">Su</b>' : '<b class="fire">Ateş</b>')
export const closeButton = button('close', 'Kapat', 'x', 'minor')
export const hintNames = { duo: 'İşbirliği', gem: 'Beyaz elmas', race: 'Zamana karşı' }
export function menu(sound, editorEnabled) {
  return `<div class="corner left menu-tools">
      ${round('help', 'Nasıl oynanır?', 'circle-help')}
      ${editorEnabled ? button('editor', 'Bölüm Editörü', 'lock-keyhole', 'tool') : ''}
    </div>
    <div class="corner right">${round('sound', sound ? 'Sesi kapat' : 'Sesi aç', sound ? 'volume-2' : 'volume-x')}${document.fullscreenEnabled ? round('full', 'Tam ekran', document.fullscreenElement ? 'minimize' : 'maximize') : ''}</div>
    <section class="menu">
    <h1><img class="brand" src="/art/logo.svg" alt="Ateş ve Su"></h1>
    <div class="caption">ORMAN TAPINAĞI</div>
    <div class="actions">
      ${button('invite', 'Arkadaşını Davet Et', 'users-round')}
      ${button('local', 'Aynı Klavyede Oyna', 'keyboard', 'big alt')}
      ${button('match', 'Rastgele Eşleş', 'shuffle', 'big alt')}
    </div>
    <div class="row">${button('map', 'Bölümler', 'map', 'tool')}${button('workshop', 'Atölye', 'star', 'tool')}${button('options', 'Ayarlar', 'settings', 'tool')}</div>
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
export function options(wasd, sound, fireWasd, mode) {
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
    ${button('close', 'Tamam', 'check')}`
}
export function keyboardNeeded(id) {
  return `<h2>Bu mod için klavye gerekiyor</h2>
    <p>İki oyuncu aynı klavyeyi paylaşır. Telefondan oynamak için arkadaşını davet et, ikinizde de ekran tuşları çıkar.</p>
    ${button('invite', 'Arkadaşını Davet Et', 'users-round')}
    ${button('keyboard' + id, 'Klavyem Var, Başla', 'keyboard', 'big alt')}
    ${button('close', 'Geri', 'arrow-left', 'minor')}`
}
export function help() {
  return `<h2>Nasıl oynanır?</h2>
  <p>${roleName(0)} lavdan, ${roleName(1)} sudan geçebilir. Diğer rengin ve zehrin üzerinden atla. Biriniz düşerse bölüm baştan başlar.</p>
  <p>Kendi rengindeki taşları topla. Kolu sonuna kadar itmek için yön tuşunu basılı tut. Ters yönden iterek geri çevir. Düğmenin ortasında ağırlığını ver veya üzerine sandık it.</p>
  <p>İkiniz kendi kapınızda buluşunca bölüm biter ve bağlı yollar açılır. Elmas biçimli bölümlerde beyaz elmasları da almalısınız.</p>
  <p class="small">Aynı klavyede W ve ↑ ile zıplayın. Tuşları Ayarlar’dan değiştirebilirsiniz. Çevrimiçi oyunda sarı ok seni gösterir. İlerleme bu tarayıcıda saklanır.</p>
  ${button('close', 'Anladım', 'check')}`
}
export function invitePanel(role, id) {
  return `<section class="panel"><h2>Karakterini seç</h2>
    <div class="controls">${[0, 1].map((value) => button('role' + value, '<img alt="" src="/art/' + (value ? 'water' : 'fire') + '.svg">' + roleName(value), '', 'pick' + (role === value ? ' on' : ''))).join('')}</div>
    ${button('map', (course(id).practice ? 'Atölye' : 'Bölüm ' + id) + ' · ' + course(id).name + icon('chevron-right'), 'map', 'box wide')}
    ${button('create', 'Davet Linki Oluştur', 'link')}
    ${button('home', 'Geri dön', 'arrow-left', 'minor')}
    </section>`
}
export function waiting(role, link, level) {
  return `<section class="panel"><h2>Arkadaşını bekliyorsun</h2>
    <div class="row">${roleName(role)} <span>·</span> ${course(level).name}</div>
    <input aria-label="Davet linki" readonly value="${link}" id="link">
    ${button('copy', 'Linki Kopyala', 'copy')}
    ${navigator.share ? button('share', 'Paylaş', 'share-2', 'minor') : ''}
    <p class="small">Linki arkadaşına gönder. O katıldığında oyun otomatik başlayacak.</p>
    ${button('quit', 'İptal', 'x', 'minor')}</section>`
}
export function acceptInvite() {
  return `<h2>Davete katılmak istiyor musun?</h2>
    <p>Şu anki oda ikiniz için de kapanacak. Bitirdiğiniz bölümler kayıtlı kalacak.</p>
    ${button('acceptInvite', 'Davete Katıl', 'users-round')}
    ${button('close', 'Vazgeç', 'arrow-left', 'minor')}`
}
export function stone(kind, state = 'open', number = '', grade = '') {
  const [main, base, bright, border] = {
    done: ['#ff832b', '#bd3908', '#ffe188', '#ffd446'],
    open: ['#25d5bd', '#07687a', '#ceffff', '#ffdf58'],
    locked: ['#616c6a', '#2d3a3f', '#acb9b2', '#77592c'],
  }[state]
  const shape = {
    duo: '50,2 92,26 92,74 50,98 8,74 8,26',
    race: '37,8 63,8 98,72 83,92 17,92 2,72',
    gem: '21,12 79,12 102,42 50,99 -2,42',
  }[kind]
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <polygon points="${shape}" fill="${border}" stroke="#15190f" stroke-width="6" stroke-linejoin="round"/>
    <g transform="translate(50,50) scale(.74) translate(-50,-50)">
    <polygon points="${shape}" fill="${base}" stroke="#131714" stroke-width="6"/>
    <clipPath id="facet${kind}${number}"><polygon points="${shape}"/></clipPath>
    <g clip-path="url(#facet${kind}${number})">
    <path d="M-2 74 54 -8 8 -8ZM24 24 102 -4 104 55Z" fill="${bright}"/>
    <path d="M0 46 50 100 28 47 50 0Z" fill="${bright}" opacity=".73"/>
    <path d="M20 24 65 19 86 52 60 79 30 78 14 52Z" fill="${main}"/>
    </g></g>
    <text x="50" y="${kind === 'race' ? 69 : kind === 'gem' ? 57 : 63}" text-anchor="middle" font-size="35" font-family="Fredoka,Nunito" font-weight="700" stroke="#13262c" paint-order="stroke" stroke-width="6" fill="${state === 'locked' ? '#c4cdca' : '#fffbde'}">${number}</text>
    ${grade ? '<circle cx="83" cy="17" r="16" fill="#ffdf72" stroke="#372407" stroke-width="4"/><text x="83" y="25" text-anchor="middle" font-size="23" font-weight="1000" fill="#43210b">' + grade + '</text>' : ''}
    </svg>`
}
export function tree(scores, inRoom, local) {
  const paths = nodes.slice(1).map((node) => {
    const source = nodes[node.parent - 1]
    return `<path d="M${source.left} ${source.top} L${node.left} ${node.top}" stroke="${scores[source.id] ? '#ffda45' : '#805b2b'}"/>`
  })
  const stones = nodes.map(({ id, kind, left, top }) => {
    const state = finished(scores[id]) ? 'done' : unlocked(id, scores) ? 'open' : 'locked'
    const label = id + '. ' + course(id).name + (state === 'locked' ? ' · Kilitli' : '')
    return `<button class="stone ${state}" data-action="stone${id}" title="${label}" aria-label="${label}" style="left:${left / 12}%;top:${top / 8.5}%" ${state === 'locked' ? 'disabled' : ''}>${stone(kind, state, id, scores[id]?.rank)}</button>`
  })
  return `<div class="corner left">${round(inRoom ? 'askQuit' : 'back', local ? 'Ana menü' : inRoom ? 'Odadan ayrıl' : 'Geri', inRoom ? 'house' : 'arrow-left')}</div>
    <div class="corner right">${button('workshop', 'Atölye', 'star', 'tool')}</div>
    <div class="map-head"><h2>Bölümler</h2><b>${Object.values(scores).filter(finished).length} / 32</b></div>
    <div class="tree"><svg viewBox="0 0 1200 850" preserveAspectRatio="none"><g stroke-width="22">${paths.join('').replaceAll(/stroke="#[a-f\d]+"/g, 'stroke="#101710"')}</g><g stroke-width="13">${paths.join('')}</g></svg>${stones.join('')}</div>
    <div class="legend">${Object.entries(hintNames)
      .map(([type, label]) => '<span>' + stone(type) + label + '</span>')
      .join('')}</div>`
}
export function workshop() {
  return `<h2>Mekanik Atölyesi</h2>
    <p>Serbestçe deneyin. Bölüm ilerlemeniz değişmez.</p>
    ${workshops.map((area) => button('stone' + area.id, area.name, 'chevron-right', 'big alt')).join('')}
    ${button('close', 'Geri', 'arrow-left', 'minor')}`
}
export function levelDetails(id, record, inRoom, fromMenu) {
  const level = course(id)
  return `${
    level.practice
      ? '<h2>' + level.name + '</h2>'
      : `<h2>${id}. ${level.name}</h2>
    <div class="row">${hintNames[level.kind]} · Hedef ${formatTime(level.par * 60)}</div>`
  }
    <p>${level.hint}</p>
    ${finished(record) ? '<div class="meter">En iyi süre &nbsp; ' + formatTime(record.ticks) + ' · ' + record.rank + '</div>' : ''}
    ${button('select' + id, inRoom ? 'Başla' : fromMenu ? 'Arkadaşını Davet Et' : 'Bu Bölümü Seç', fromMenu ? 'users-round' : 'play')}
    ${fromMenu ? button('local' + id, 'Aynı Klavyede Oyna', 'keyboard', 'big alt') : ''}
    ${button(level.practice ? 'workshop' : 'close', 'Geri', 'arrow-left', 'minor')}`
}
export function result(room) {
  const { game, level, scores } = room
  const count = course(level).gems.length
  const next = nodes.filter((node) => node.parent === level)
  const complete = nodes.every(({ id }) => finished(scores[id]))
  return `<section class="panel"><h2>${complete ? 'Tapınak tamamlandı!' : 'Bölüm tamamlandı!'}</h2>
    <h3>${level}. ${course(level).name}</h3>
    <div class="row">${icon('clock')}${formatTime(elapsed(game))} ${icon('gem')}${game.found.toString(2).replaceAll('0', '').length}/${count} ${icon('trophy')}${game.rank}</div>
    ${complete ? '<p>32 bölümü birlikte geçtiniz!</p>' : next.length > 1 ? '<p>Haritada bir sonraki yolunuzu seçin.</p>' : ''}
    ${next.length === 1 ? button('select' + next[0].id, 'Sonraki Bölüm', 'chevron-right') : ''}
    ${button('map', 'Bölümler', 'map', next.length === 1 ? 'big alt' : 'big')}
    <div class="row">${button('select' + level, 'Tekrar', 'rotate-ccw', 'minor')}${button('quit', 'Ayrıl', 'house', 'minor')}</div></section>`
}
