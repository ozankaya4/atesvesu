import { course } from './levels.js'
import { designs } from './designs.js'
import { nodes, unlocked, finished } from './tree.js'
import { formatTime, elapsed } from './physics.js'
import { stone, dyes } from './map/fruits.js'
import { tilt } from './map/grove.js'
import { pane } from './theatre/portrait.js'
import { tulip } from './scene/effects.js'
import { englishNames, languages, words } from './words.js'

export { stone }

// Under the address of this version, which the browser keeps. So the signs are there without a line, too.
const icons = new URL('art/icons.svg', import.meta.url).pathname
export const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="${icons}#${name}"/></svg>`
export const button = (action, label, symbol = '', style = 'big') =>
  `<button type="button" class="${style}" data-action="${action}">${symbol ? icon(symbol) : ''}${label}</button>`
export const round = (action, label, symbol) =>
  `<button class="round" type="button" data-action="${action}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`
export const roleName = (role) => `<b class="${role ? 'water' : 'fire'}">${words.roles[role]}</b>`
// A level that was given another name in the editor has no English one, so it keeps the new name.
export function levelName(id) {
  const { name } = course(id)
  return words.title === languages.en.title && name === designs[id - 1].name ? englishNames[id - 1] : name
}
// Both flags hang in front of the lamp, and the one of the language that is spoken is lit.
export const flags = () =>
  `<button class="flags" type="button" data-action="language" title="${words.language}" aria-label="${words.language}">
    ${Object.entries(languages)
      .map(
        ([name, { title }]) =>
          `<svg class="flag${title === words.title ? ' on' : ''}" aria-hidden="true"><use href="${icons}#flag-${name}"/></svg>`,
      )
      .join('')}</button>`
// On every other page they hang alone.
export const tongue = () => `<div class="corner right">${flags()}</div>`
export function menu(audible, editorEnabled) {
  return `<div class="corner left menu-tools">
      ${round('help', words.how, 'circle-help')}
      ${editorEnabled ? button('editor', words.editor, 'lock-keyhole', 'tool') : ''}
    </div>
    <div class="corner right">${flags()}${round('silence', audible ? words.mute : words.unmute, audible ? 'volume-2' : 'volume-x')}${document.fullscreenEnabled ? round('full', words.fullscreen, document.fullscreenElement ? 'minimize' : 'maximize') : ''}</div>
    <section class="menu">
    <h1>${words.title.replace('&', '&amp;')}</h1>
    <div class="actions">
      ${button('map', words.levels, 'map')}
      ${button('options', words.settings, 'settings', 'big alt')}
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
  const shared = `<section class="key-options"><h3>${words.sharedKeyboard}</h3>
    ${keyboardPair(fireWasd)}
    ${button('swap', words.swapKeys, 'shuffle', 'tool')}</section>`
  const online = `<section class="key-options"><h3>${words.online}</h3>
    ${button('wasd', keys(true) + 'WASD', '', 'pick' + (wasd ? ' on' : ''))}
    ${button('arrows', keys(false) + words.arrowKeys, '', 'pick' + (wasd ? '' : ' on'))}
    <p class="small">${words.spaceJumps}</p></section>`
  const toggle = (action, label, symbol, on) => {
    const state = on ? words.on : words.off
    return button(action, `${label}<b>${state}</b>`, on ? symbol : 'volume-x', on ? 'wide on' : 'wide')
  }
  // A phone has no keys to choose from.
  const keyed = `<div class="halves">${mode === 'online' ? '' : shared}${mode === 'local' ? '' : online}</div>`
  return `<h2>${words.settings}</h2>
    ${mode === 'touch' ? '' : keyed}
    <div class="halves">${toggle('sound', words.effects, 'volume-2', sound)}
    ${toggle('music', words.music, 'music', musical)}</div>
    ${button('close', words.done)}`
}
export function help(keyed) {
  const [pools, parts, doors] = words.rules(roleName(0), roleName(1))
  return `<h2>${words.how}</h2>
  <div class="halves">
  <div><p>${pools}</p>
  <p>${parts}</p></div>
  <div><p>${doors}</p>
  <p class="small">${keyed ? words.ruleOfKeys + ' ' : ''}${words.ruleOfTulip}</p></div>
  </div>
  ${button('close', words.understood)}`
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
  return `<section class="panel"><h2>${words.choose}</h2>
    <h3>${id}. ${levelName(id)}</h3>
    <div class="row">${choice(0)}${choice(1)}</div>
    ${button('create', words.createLink, 'link')}
    ${button('map', words.back, 'arrow-left', 'minor')}
    </section>`
}
export function waiting(role, link, level) {
  return `<section class="panel" data-alone="${role}"><h2>${words.waiting}</h2>
    <h3>${roleName(role)} · ${level}. ${levelName(level)}</h3>
    <input aria-label="${words.inviteLink}" readonly value="${link}" id="link">
    ${button('copy', words.copyLink, 'copy')}
    ${navigator.share ? button('share', words.share, 'share-2', 'minor') : ''}
    <p class="small">${words.sendLink}</p>
    ${button('cancel', words.cancel, 'x', 'minor')}</section>`
}
export function acceptInvite() {
  return `<h2>${words.join}</h2>
    <p>${words.joinCloses}</p>
    ${button('acceptInvite', words.acceptInvite, 'users-round')}
    ${button('close', words.never, 'arrow-left', 'minor')}`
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
    const label = id + '. ' + levelName(id) + (locked ? ' · ' + words.locked : '')
    const place = `left:${left / 12}%;top:${top / 8.5}%;--tilt:${tilt(id)}deg`
    return `<button class="stone ${state}" data-action="stone${id}" title="${label}" aria-label="${label}"
      style="${place}" ${locked ? 'disabled' : ''}>${stone(kind, state, id, scores[id]?.rank)}</button>`
  })
  const open = listed(({ id }) => stateOf(id) === 'open')
  const light = `way="${listed(({ id }) => scores[id])}" open="${open}"`
  return `<div class="corner left">${round(inRoom ? 'askQuit' : 'home', inRoom && !local ? words.leaveRoom : words.mainMenu, inRoom ? 'house' : 'arrow-left')}</div>
    <div class="map-head"><h2>${words.levels}</h2><b>${Object.values(scores).filter(finished).length} / 32</b></div>
    <div class="tree">${dyes}<life-tree ${light}></life-tree>${stones.join('')}</div>
    <div class="legend">${Object.entries(words.kinds)
      .map(([type, label]) => '<span>' + stone(type) + label + '</span>')
      .join('')}</div>`
}
// Two players who are already together skip this and start at once.
// Two can share a keyboard only where there is one.
export function levelDetails(id, record, shared) {
  const level = course(id)
  const best =
    finished(record) && `${words.bestTime} <b>${formatTime(record.ticks)}</b> · <b>${record.rank}</b>`
  return `<h2>${id}. ${levelName(id)}</h2>
    <div class="facts"><span>${words.kinds[level.kind]} · ${words.goal} ${formatTime(level.par * 60)}</span>
    ${best ? `<span class="meter">${best}</span>` : ''}</div>
    ${button('invite' + id, words.inviteFriend, 'users-round')}
    ${shared ? button('local' + id, words.playShared, 'keyboard', 'big alt') : ''}
    ${button('match' + id, words.playAnyone, 'shuffle', 'big alt')}
    ${button('close', words.back, 'arrow-left', 'minor')}`
}
export function result(room) {
  const { game, level, scores } = room
  const count = course(level).gems.length
  const next = nodes.filter((node) => node.parent === level)
  const complete = nodes.every(({ id }) => finished(scores[id]))
  return `<section class="panel result"><h2>${complete ? words.allDone : words.levelDone}</h2>
    <h3>${level}. ${levelName(level)}</h3>
    <div class="score"><span>${icon('clock')}${formatTime(elapsed(game))}</span>
    <b class="seal" style="background-image:url(/art/seal-${game.rank}.svg)">${game.rank}</b>
    <span>${icon('gem')}${game.found.toString(2).replaceAll('0', '').length}/${count}</span></div>
    ${complete ? `<p>${words.allTogether}</p>` : next.length > 1 ? `<p>${words.chooseWay}</p>` : ''}
    ${next.length === 1 ? button('select' + next[0].id, words.nextLevel, 'chevron-right') : ''}
    ${button('map', words.levels, 'map', next.length === 1 ? 'big alt' : 'big')}
    <div class="row">${button('select' + level, words.again, 'rotate-ccw', 'minor')}${button('quit', words.leave, 'house', 'minor')}</div></section>`
}
