import { begin, advance, stepMs, formatTime, elapsed } from '/physics.js'
import { moveMachines, along, covers, deckAt, poolsAt } from '/machines.js'
import { render, sketch, metal } from '/render.js'
import { SharedKeyboard } from '/local.js'
import {
  collections,
  normalize,
  validate,
  blocksPublishing,
  insideStone,
  gateHalf,
  gateLength,
  platformDepth,
  travelLimit,
} from './model.js'
import {
  palette,
  clamp,
  entries,
  type,
  locked,
  bounds,
  hits,
  handles,
  resize,
  create,
  move,
  magnet,
  placement,
  offsetCopies,
  sloped,
  fitTravel,
} from './geometry.js'

const $ = (s) => document.querySelector(s)
const all = (s) => [...document.querySelectorAll(s)]
const ui = (name) => $('[data-do="' + name + '"]')
const esc = (v) =>
  String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const iconPath = '/admin/icons.svg?v=' + document.body.dataset.icons
const icon = (name) => '<svg class="ico" aria-hidden="true"><use href="' + iconPath + '#' + name + '"/></svg>'
const button = (id, label, symbol = '', css = '') =>
  '<button data-do="' + id + '" class="' + css + '">' + (symbol ? icon(symbol) : '') + label + '</button>'
const clone = structuredClone,
  body = document.body,
  dialog = $('dialog'),
  stage = $('#stage'),
  paper = $('#paper'),
  overlay = $('#overlay'),
  ctx = overlay.getContext('2d')
const colors = metal
const tags = { duo: 'İşbirliği', race: 'Zamana karşı', gem: 'Beyaz elmas' }
let level,
  meta,
  selection = [],
  undo = [],
  redo = [],
  chosen = -1,
  gesture,
  hover,
  mode = 'select',
  space = false
let zoom = 1,
  scale = 1,
  offset = { x: 0, y: 0 },
  grid = true,
  snap = true,
  links = false,
  game = null,
  clipboard = []
let timer,
  saveTimer,
  saving,
  dirty = false,
  version = 0,
  conflict = false,
  switching = false,
  sessionExpired = false,
  retryDelay = 0,
  feedback = ''
const small = () => innerWidth <= 760
const primary = () => selection[0]
const selected = (e) => selection.some((i) => i.o === e.o)
const title = (e) => palette[type(e)][1]
const interval = () => (grid ? Number($('#spacing').value) : 1)
const rounded = (n) => Math.round(n * 100) / 100
const notification = $('#toast')
dialog.addEventListener('close', () => {
  if (!dialog.open) body.append(notification)
})
function toast(text) {
  clearTimeout(timer)
  notification.hidden = false
  notification.textContent = text
  timer = setTimeout(() => (notification.hidden = true), 3600)
}
function modal(title, content) {
  dialog.innerHTML = '<div class="bar"><h2>' + title + '</h2>' + button('close', '', 'x') + '</div>' + content
  dialog.querySelector('button').title = 'Kapat'
  if (!dialog.open) dialog.showModal()
  dialog.append(notification)
}
function ask(title, description, label, action) {
  modal(
    title,
    '<p>' +
      description +
      '</p><footer>' +
      button('close', 'Vazgeç') +
      button('accept', label, '', 'gold') +
      '</footer>',
  )
  ui('accept').onclick = async (e) => {
    e.currentTarget.disabled = true
    dialog.close()
    try {
      await action()
    } catch (err) {
      toast(err.message)
    }
  }
}
async function api(path, data) {
  const res = await fetch(
    '/admin/' + path,
    data
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
      : {},
  )
  if (res.status === 401) {
    if (!dirty) location.reload()
    sessionExpired = true
    throw Error('Oturum sona erdi. Taslağı JSON olarak indir.')
  }
  if (res.status === 409) {
    conflict = true
    clearTimeout(saveTimer)
    status()
  }
  if (res.status === 403 && path === 'save') sessionExpired = true
  const result = await res.json().catch(() => {
    throw Error('Sunucudan yanıt alınamadı.')
  })
  if (!res.ok) {
    throw Error(result.error || 'İşlem başarısız.')
  }
  return result
}
function updateMarkup(element, markup) {
  if (element.renderedMarkup === markup) return
  element.innerHTML = markup
  element.renderedMarkup = markup
}
function status() {
  if (!level) return
  updateMarkup(
    $('#chapter'),
    '<b>' +
      String(level.id).padStart(2, '0') +
      '</b><span>' +
      esc(level.name || 'Adsız') +
      '</span>' +
      icon('chevron-down'),
  )
  const text =
    (conflict && 'Sürüm çakıştı') ||
    feedback ||
    (saving ? 'Kaydediliyor…' : dirty ? 'Değiştirildi' : meta.draft ? 'Kaydedildi' : 'Yayındaki sürüm')
  updateMarkup(
    $('#sync'),
    icon(feedback ? 'triangle-alert' : dirty || saving ? 'cloud-upload' : 'cloud-check') + text,
  )
  $('#sync').classList.toggle('bad', conflict || !!feedback)
  $('#sync').title = conflict ? 'Güncel taslağı veya başka bir bölümü aç' : 'Şimdi kaydet · ⌘S'
  const issues = validate(level)
  $('#checks').classList.toggle('warn', !!issues.length)
  updateMarkup(
    $('#checks'),
    issues.length
      ? icon('triangle-alert') + issues.length + ' uyarı'
      : icon('circle-check') + 'Yerleşim kontrolü geçti',
  )
  ui('undo').disabled = !undo.length
  ui('redo').disabled = !redo.length
  ui('duplicate').disabled = ui('remove').disabled = !selection.some((e) => !locked(e.k))
}
async function save(action = 'save') {
  clearTimeout(saveTimer)
  while (saving) await saving
  if (sessionExpired) throw Error('Oturum sona erdi. Taslağı JSON olarak indir.')
  if (conflict) throw Error('Sürüm çakıştı. Bölüm listesinden güncel taslağı açabilirsin.')
  if (!dirty && action === 'save') return
  const ticket = version
  const data = { id: level.id, rev: meta.rev, level: clone(gesture?.old?.data ?? level) }
  saving = api(action, data)
    .then((result) => {
      meta = result
      retryDelay = 0
      if (version === ticket) dirty = false
      else scheduleSave()
      feedback = ''
    })
    .catch((err) => {
      feedback = 'Kaydedilemedi'
      if (dirty && action === 'save' && !sessionExpired && !conflict) {
        retryDelay = Math.min(30000, retryDelay * 2 || 1000)
        scheduleSave()
      }
      if (err instanceof TypeError) throw Error('Bağlantı kurulamadı. Taslak bu sekmede korunuyor.')
      throw err
    })
    .finally(() => {
      saving = null
      status()
    })
  status()
  await saving
}
function autoSave() {
  if (dirty && !switching && !conflict && !sessionExpired) save().catch((error) => toast(error.message))
}
function scheduleSave() {
  clearTimeout(saveTimer)
  if (!conflict && !sessionExpired) saveTimer = setTimeout(autoSave, retryDelay || 900)
}
window.addEventListener('online', autoSave)
function modified() {
  dirty = true
  version++
  // A pending backoff must not be postponed by every keystroke.
  if (!retryDelay) scheduleSave()
}
function snapshot() {
  return { data: clone(level), sel: selection.map(({ k, i }) => [k, i]) }
}
function restore(state) {
  level = state.data
  selection = state.sel.map(([k, i]) => ({ k, i, o: level[k][i] })).filter((e) => e.o)
  modified()
  refresh()
}
let nudge
function remember(old, merge = false) {
  if (JSON.stringify(old.data) !== JSON.stringify(level)) {
    if (!merge) undo.push(old)
    if (undo.length > 120) undo.shift()
    redo = []
    modified()
  }
}
function record(old, merge) {
  remember(old, merge)
  refresh()
}
function edit(fn, merge = false) {
  const previous = snapshot()
  try {
    fn()
    normalize(level, meta.original)
    record(previous, merge)
  } catch (error) {
    level = previous.data
    selection = []
    toast(error.message)
    refresh()
  }
}
async function switchSlot(request) {
  if (switching) return
  switching = true
  $('header').inert = $('#desk').inert = true
  try {
    const data = await request()
    level = normalize(data.draft || data.published || data.original, data.original)
    meta = data
  } finally {
    switching = false
    $('header').inert = $('#desk').inert = false
  }
  clearTimeout(saveTimer)
  retryDelay = 0
  try {
    localStorage.setItem('av-editor-slot', level.id)
  } catch {}
  dirty = false
  feedback = ''
  conflict = false
  selection = []
  undo = []
  redo = []
  chosen = -1
  dialog.close()
  fit()
  refresh()
}
async function prepareSwitch() {
  if (conflict) return
  try {
    await save()
  } catch (error) {
    // A conflict needs a decision. Any other save failure must keep this slot open.
    if (!conflict) throw error
  }
}
async function open(id) {
  await prepareSwitch()
  const load = () => switchSlot(() => api('slot/' + id))
  if (!conflict) return load()
  const same = id === level.id
  ask(
    same ? 'Güncel sürüm açılsın mı?' : id + '. bölüm açılsın mı?',
    'Bu sekmedeki değişiklikler kaydedilmedi. Devam edersen yerel değişiklikler kaybolacak. Sunucudaki taslak korunacak.',
    same ? 'Güncel sürümü aç' : 'Bölümü aç',
    load,
  )
  dialog
    .querySelector('footer')
    .insertAdjacentHTML(
      'beforebegin',
      button('backup', 'Yerel kopyayı JSON olarak indir', 'download', 'raised'),
    )
}
function inspect() {
  const e = primary()
  const field = (name, label, value, min = 0, max = 1200, step = 1, wide = false) =>
    '<label ' +
    (wide ? 'class="full"' : '') +
    '>' +
    label +
    '<input type="number" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    rounded(value) +
    '" data-field="' +
    name +
    '"></label>'
  const choice = (key, label, items, current) =>
    '<label class="full">' +
    label +
    '<select data-field="' +
    key +
    '">' +
    items
      .map(
        ([value, text]) =>
          '<option value="' + value + '" ' + (value === current ? 'selected' : '') + '>' + text + '</option>',
      )
      .join('') +
    '</select></label>'
  let panel = ''
  const count = entries(level).length
  if (!e) {
    panel =
      '<h3>Bölüm ayarları</h3><p>' +
      tags[level.kind] +
      ' · ' +
      count +
      ' nesne</p><div class="fields"><label class="full">Bölüm adı<input data-field="name" maxlength="48" value="' +
      esc(level.name) +
      '"></label>' +
      field('par', 'Hedef süre (sn)', level.par, 1, 3600, 1, true) +
      '</div><div class="rule"></div><p>Nesneyi sahneye sürükle. Birlikte taşımak için Shift ile seç veya boş alanda çerçeve çiz. İstediğin noktadan denemek için sağ tıkla.</p>'
  } else {
    const { o, k } = e
    panel =
      '<div class="bar"><h3>' +
      (selection.length > 1 ? selection.length + ' nesne' : esc(title(e))) +
      '</h3><div class="spacer"></div>' +
      button('clear', '', 'x') +
      '</div>'
    if (selection.length > 1) panel += '<p>Birlikte sürükle veya ok tuşlarıyla taşı.</p>'
    else {
      panel += '<div class="fields">'
      if (o.centers) panel += field('0', 'Sol kefe X', o.centers[0]) + field('1', 'Sağ kefe X', o.centers[1])
      else
        panel += field(
          o.center !== undefined ? 'center' : 'left',
          o.center !== undefined ? 'Merkez X' : 'X',
          o.center ?? o.left,
        )
      panel += field(
        'top',
        sloped(k) ? 'Başlangıç Y' : k === 'pulleys' ? 'Orta Y' : k === 'swings' ? 'Mil Y' : 'Y',
        o.top,
        0,
        680,
      )
      if (o.width)
        panel += field(
          'width',
          o.facing ? 'Fan boyu' : 'Genişlik',
          o.width,
          k === 'floors' ? 10 : k === 'swings' ? 60 : ['seesaws', 'pulleys'].includes(k) ? 70 : 20,
          k === 'pulleys' ? 560 : k === 'seesaws' ? 1180 : k === 'swings' ? 400 : 1200,
        )
      if (o.depth) panel += field('depth', 'Yükseklik', o.depth, 8, 680)
      if (sloped(k))
        panel +=
          field('end', 'Bitiş Y', o.end, 0, 680) + button('flip', 'Eğimi çevir', 'refresh-cw', 'raised full')
      if (k === 'pulleys')
        panel +=
          field('axle', 'Mil Y', o.axle, 0, 680) +
          field('travel', 'Hareket payı', o.travel, 5, 310) +
          field('start', 'Başlangıç', o.start, -o.travel, o.travel) +
          field('offset', 'Sağ kefe farkı', o.offset, -500, 500) +
          choice(
            'ratchet',
            'Zincir',
            [
              [0, 'İki yöne de yürür'],
              [1, 'Yalnız dolu sağ kefeyi kaldırır'],
            ],
            Number(!!o.ratchet),
          )
      if (k === 'swings')
        panel +=
          field('drop', 'Zincir boyu', o.drop, 40, 500) +
          field('start', 'Başlangıç açısı (°)', (o.start * 180) / Math.PI, -35.5, 35.5, 0.5, true) +
          field('limit', 'Eğilme sınırı (°), 0: yok', ((o.limit || 0) * 180) / Math.PI, 0, 37.24, 0.5, true)
      if (k === 'fans')
        panel +=
          field('reach', o.facing ? 'Rüzgâr menzili' : 'Süzülme yüksekliği', o.reach, 40, 640) +
          choice(
            'power',
            'Çalışma',
            [
              [0, 'Hep çalışır'],
              [1, 'Kol veya düğme durdurur'],
              [2, 'Kol veya düğme çalıştırır'],
            ],
            o.channel === undefined ? 0 : o.running ? 1 : 2,
          ) +
          (o.channel === undefined
            ? choice(
                'tint',
                'Göbek rengi',
                ['Bronz', 'Sarı', 'Mor', 'Yeşil', 'Kırmızı', 'Mavi', 'Beyaz', 'Turuncu', 'Turkuaz'].map(
                  (name, index) => [index - 1, name],
                ),
                o.tint ?? -1,
              )
            : '')
      if (k === 'crates')
        panel += choice(
          'returns',
          'Kol geri çevrilince',
          [
            [0, 'Olduğu yerde kalır'],
            [1, 'Kapağına geri döner'],
          ],
          Number(o.channel !== undefined),
        )
      if (k === 'gates')
        panel +=
          field('length', 'Yükseklik', o.length ?? gateLength, 40, gateLength) +
          choice(
            'rises',
            'Açılınca',
            [
              [0, 'Yukarıda kaybolur'],
              [1, 'Yukarıyı kapatır'],
              [2, 'Aşağı iner'],
              [3, 'Dönüp platform olur'],
              [4, 'Yana kayar'],
            ],
            o.slides ? 4 : o.turns ? 3 : o.sinks ? 2 : Number(!!o.rises),
          ) +
          (o.turns ? field('slant', 'Eğim', o.slant ?? 0, 0, 12) : '') +
          (o.slides ? field('slides', 'Kayma', o.slides, -1180, 1180) : '')
      if (k === 'platforms') {
        const reach = travelLimit(o)
        panel +=
          field('travel', 'Hareket', o.travel, -reach, reach) +
          choice(
            'sideways',
            'Hareket yönü',
            [
              [0, 'Aşağı ve yukarı'],
              [1, 'Sağa ve sola'],
            ],
            Number(!!o.sideways),
          ) +
          (o.sideways
            ? choice(
                'pool',
                'Havuz',
                ['Yok', 'Lav', 'Su', 'Zehir'].map((name, index) => [index - 1, name]),
                o.pool ?? -1,
              )
            : '') +
          choice(
            'held',
            'Çalıştıran',
            [
              [0, 'Kol veya düğme'],
              [1, 'Yalnız düğme'],
            ],
            Number(!!o.held),
          )
      }
      if (k === 'crates') panel += field('weight', 'Ağırlık', o.weight ?? 1, 1, 3)
      if (k === 'seesaws')
        panel +=
          field('limit', 'Açı sınırı (°)', (o.limit * 180) / Math.PI, 1.44, 37.24, 0.5, true) +
          field('start', 'Başlangıç açısı (°)', ((o.start || 0) * 180) / Math.PI, -37.24, 37.24, 0.5, true) +
          field('bias', 'Ağır uç (− sol, + sağ)', o.bias || 0, -600, 600, 10, true)
      if (k === 'pools' || k === 'gems')
        panel += choice(
          'role',
          'Tür',
          palette.filter((t) => t[0] === k).map((t) => [t[2].role, t[1]]),
          o.role,
        )
      if (o.face || o.lever || o.facing)
        panel += choice(
          o.facing ? 'facing' : o.face ? 'face' : 'rest',
          'Yön',
          [
            [-1, 'Sol'],
            [1, 'Sağ'],
          ],
          o.facing || o.face || o.rest,
        )
      panel += '</div>'
      if (o.channel !== undefined) {
        const n = entries(level).filter(
          (a) => a.o.channel === o.channel && (a.k === 'pads') !== (k === 'pads'),
        ).length
        panel +=
          '<h4>Bağlantı · ' +
          (o.channel + 1) +
          '</h4><div class="flex">' +
          colors
            .map(
              (c, i) =>
                '<button class="channel ' +
                (i === o.channel ? 'chosen' : '') +
                '" data-do="ch' +
                i +
                '" title="Kanal ' +
                (i + 1) +
                '" style="--color:' +
                c +
                '"></button>',
            )
            .join('') +
          '</div><p>' +
          n +
          ' bağlı ' +
          (k === 'pads' ? 'geçit, platform veya fan' : 'anahtar') +
          '</p>'
      }
      if (k === 'pulleys')
        panel +=
          '<p>Kefeleri uç noktalarından sürükle. Başlangıç değeri sol kefenin merkezden uzaklığıdır.</p>'
      if (k === 'platforms')
        panel +=
          '<p>Bağlı kol veya düğme çalışınca platform hareket değeri kadar gider, bırakılınca döner. Artı değer aşağı veya sağa, eksi değer yukarı veya sola taşır. Yana kayan platform taşın içinden geçer, önünde duran biri varsa bekler. Havuzlu platform kapalıyken lav, su veya zehir taşır, açılınca taşın içine girip yolu açar.</p>'
      if (k === 'swings')
        panel +=
          '<p>Tahta zincirin ucundaki halkanın çevresinde serbestçe döner. Ortadan uzakta duran onu eğer, bekleyen kayıp düşer. Koşup atlayan zinciri sallar, uzun zincir daha yavaş sallanır. Eğilme sınırı verirsen tahta o açıda durur, ters dönmez.</p>'
      if (k === 'fans')
        panel += o.facing
          ? '<p>Yana eser. Menzili içinde kimse rüzgâra karşı yürüyemez, sonrasında rüzgâr zayıflar. Fanın ağzı oyuncudan alçaksa itişi de azalır. Araya giren taş, rampa, platform, kutu veya kapalı geçit rüzgârı keser.</p>'
          : '<p>Hava yükseldikçe yavaşlar. Karakter bu yükseklikte süzülür, kutu biraz daha aşağıda kalır. Üstteki zemin havayı keser.</p>'
      if (k === 'balls')
        panel +=
          '<p>Yamaçtan kendiliğinden yuvarlanır, düz yerde itince uzun süre gider. Çukurdaki düğmenin üstünde kalıp onu basılı tutar.</p>'
      if (k === 'ramps')
        panel += o.ceiling
          ? '<p>Eğimin üstü doludur. Zeminin alt kenarına yerleştir.</p>'
          : '<p>Eğimin altı doludur. Üstü kaygandır: bekleyen aşağı kayar, çıkan yavaşlar.</p>'
      if (k === 'lifts') panel += '<p>Y, asansörün alt durağıdır. Üst durak 142 piksel yukarıda.</p>'
    }
    if (selection.some((a) => !locked(a.k)))
      panel +=
        '<div class="rule"></div><div class="actions">' +
        button('duplicate', 'Çoğalt', 'copy', 'raised') +
        button('remove', 'Sil', 'trash-2', 'bad raised') +
        '</div>'
    else panel += '<p>Her karakterin tek başlangıcı ve çıkışı var. Yeni konuma sürükleyebilirsin.</p>'
    panel += '<div class="rule"></div>' + button('clear', 'Bölüm ayarları', 'arrow-left', 'wide')
  }
  $('#inspector').innerHTML = panel
  bindFields(e)
}
function bindFields(entry) {
  const owner = entry?.o ?? level
  for (const field of all('#inspector [data-field]')) {
    const error = document.createElement('span')
    error.id = 'error-' + field.dataset.field
    error.className = 'bad'
    error.hidden = true
    error.setAttribute('role', 'alert')
    field.setAttribute('aria-describedby', error.id)
    field.after(error)
    field.oninput = () => showFieldError(field, error)
    field.onchange = () => {
      if (!field.isConnected || showFieldError(field, error)) return
      const previous = snapshot()
      const key = field.dataset.field
      if (key === 'name') owner[key] = field.value
      else {
        const value = Number(field.value)
        if (key === '0' || key === '1') owner.centers[Number(key)] = value
        else if (key === 'power') {
          if (value) {
            Object.assign(owner, { channel: owner.channel ?? owner.tint ?? 0, running: value === 1 })
            delete owner.tint
          } else {
            delete owner.channel
            delete owner.running
          }
        } else if (key === 'tint') {
          if (value < 0) delete owner.tint
          else owner.tint = value
        } else if (key === 'returns') {
          if (value) owner.channel = 0
          else delete owner.channel
        } else if (key === 'pool') {
          if (value < 0) delete owner.pool
          else owner.pool = value
        } else if (key === 'held') {
          if (value) owner.held = true
          else delete owner.held
        } else if (key === 'ratchet') {
          if (value) owner.ratchet = true
          else delete owner.ratchet
        } else if (key === 'rises') {
          delete owner.rises
          delete owner.sinks
          delete owner.turns
          delete owner.slant
          delete owner.slides
          // To the side with more room, until the author types how far.
          if (value === 4) owner.slides = owner.left > 600 ? -120 : 120
          else if (value) owner[['rises', 'sinks', 'turns'][value - 1]] = true
        } else if (key === 'sideways') {
          if (value) owner.sideways = true
          else {
            delete owner.sideways
            delete owner.pool
          }
          owner.travel = fitTravel(owner, owner.travel)
          const travel = $('#inspector [data-field=travel]')
          travel.max = travelLimit(owner)
          travel.min = -travel.max
          travel.value = rounded(owner.travel)
          travel.oninput()
        } else
          owner[key] =
            key === 'limit' || (key === 'start' && (owner.drop || owner.limit))
              ? (value * Math.PI) / 180
              : value
        if (key === 'travel' && owner.centers) {
          owner.start = clamp(owner.start, -value, value)
          const start = $('#inspector [data-field=start]')
          start.min = -value
          start.max = value
          if (start.getAttribute('aria-invalid') !== 'true') start.value = rounded(owner.start)
          start.oninput()
        }
      }
      remember(previous)
      // Keep the original focus and pointer targets alive through blur, Tab and click.
      if (entry) {
        $('#inspector h3').textContent = title(entry)
        const row = $('[data-layer="' + entry.k + ':' + entry.i + '"]')
        if (row) {
          row.querySelector('span').textContent = title(entry)
          row.querySelector('small').textContent =
            rounded(owner.left ?? owner.center ?? owner.centers[0]) + ', ' + rounded(owner.top)
        }
      }
      status()
      draw()
      // The colours of the link, the choice of a pool or the slant come and go with this one.
      if (['power', 'returns', 'sideways', 'rises'].includes(key)) {
        inspect()
        $(`#inspector [data-field=${key}]`).focus()
      }
    }
  }
}
function showFieldError(field, error) {
  let message = ''
  if (field.type === 'number') {
    if (!field.value || !Number.isFinite(field.valueAsNumber)) message = 'Bir sayı gir.'
    else if (field.dataset.field === 'par' && !Number.isInteger(field.valueAsNumber))
      message = 'Süre tam sayı olmalı.'
    else if (field.valueAsNumber < Number(field.min) || field.valueAsNumber > Number(field.max))
      message = field.min + ' ile ' + field.max + ' arasında bir değer gir.'
  } else if (/[<>]/.test(field.value)) message = '< ve > işaretlerini kullanamazsın.'
  else if (/[\u0000-\u0009\u000b-\u001f]/.test(field.value)) message = 'Kontrol karakterlerini kaldır.'
  error.textContent = message
  error.hidden = !message
  field.setAttribute('aria-invalid', String(!!message))
  return message
}
const invalidField = () => $('#inspector [aria-invalid=true]')
function finishField(event) {
  if (event.target.closest('#inspector [data-field]')) return
  const active = document.activeElement
  if (active.matches('#inspector [data-field]')) active.blur()
  const invalid = invalidField()
  if (invalid) {
    event.preventDefault()
    event.stopPropagation()
    invalid.focus()
  }
}
for (const name of ['pointerdown', 'click', 'contextmenu']) document.addEventListener(name, finishField, true)

function refresh() {
  if (!level) return
  hover = null
  $('#tip').textContent =
    chosen >= 0
      ? palette[chosen][1] + ' · Yerleştirmek için tıkla'
      : selection.length
        ? 'Ok tuşları 1 px · Shift ile 10 px'
        : 'Sürükle veya seçip sahneye tıkla'
  inspect()
  status()
  all('.tile').forEach((t) => t.classList.toggle('active', Number(t.dataset.item) === chosen))
  if (!$('#stack').hidden)
    $('#stack').innerHTML = entries(level)
      .reverse()
      .map(
        (e) =>
          '<button data-layer="' +
          e.k +
          ':' +
          e.i +
          '" class="' +
          (selected(e) ? 'active' : '') +
          '">' +
          icon(e.o.channel === undefined ? 'box' : 'link-2') +
          '<span>' +
          title(e) +
          '</span><small>' +
          rounded(e.o.left ?? e.o.center ?? e.o.centers[0]) +
          ', ' +
          rounded(e.o.top) +
          '</small></button>',
      )
      .join('')
  draw()
}
function pick(e, shift = false) {
  nudge = null
  selection = shift ? (selected(e) ? selection.filter((x) => x.o !== e.o) : [e, ...selection]) : e ? [e] : []
  chosen = -1
  refresh()
}
function copy() {
  const items = selection.filter((entry) => !locked(entry.k))
  if (!items.length) return false
  clipboard = clone(items)
  return true
}
function paste() {
  if (!clipboard.length) return
  edit(() => {
    selection = clone(clipboard)
    for (const e of selection) e.i = level[e.k].push(e.o) - 1
    offsetCopies(selection)
  })
  copy()
}
function preview(index, left, top, free) {
  return placement(level, index, left, top, free || !grid ? 0 : interval(), snap && !free ? 16 / scale : 0)
}
function place(index, left, top, free = false) {
  const item = preview(index, left, top, free)
  edit(() => {
    if (locked(item.k)) level[item.k][item.i] = item.o
    else item.i = level[item.k].push(item.o) - 1
    selection = [item]
    chosen = -1
  })
}
function buildPalette() {
  const groups = [
    ['Yapılar', 0, 19, 20, 1, 2],
    ['Havuzlar', 3, 4, 5],
    ['Bağlantılar', 6, 7, 8, 21],
    ['Hareketli', 24, 9, 10, 11, 22, 23, 25],
    ['Taşlar', 12, 13, 14],
    ['Başlangıç ve çıkış', 15, 16, 17, 18],
  ]
  $('#library').innerHTML = groups
    .map(
      ([label, ...items]) =>
        '<h4>' +
        label +
        '</h4><div class="tiles ' +
        (items.length === 4 && items[0] === 15 ? 'pairs' : '') +
        '">' +
        items
          .map((index) => {
            const name = palette[index][1]
            return (
              '<button class="tile" title="' +
              name +
              '" data-item="' +
              index +
              '"><canvas width="144" height="80"></canvas>' +
              name +
              '</button>'
            )
          })
          .join('') +
        '</div>',
    )
    .join('')
  const base = Object.fromEntries(collections.map((k) => [k, []]))
  for (const tile of all('.tile')) {
    const index = Number(tile.dataset.item)
    const entry = create(index, 600, 400)
    const { k, o, i } = entry
    const data = clone(base)
    data.spawns = [
      { left: -500, top: 500, face: 1 },
      { left: -500, top: 500, face: 1 },
    ]
    if (locked(k)) data[k][i] = o
    else data[k].push(o)
    if (k === 'floors') o.width = 76
    if (k === 'lifts') o.width = 95
    if (k === 'slopes') {
      o.width = 75
      o.end = o.top + 34
    }
    if (k === 'pools') o.width = 66
    if (k === 'seesaws') o.width = 300
    if (k === 'swings') Object.assign(o, { drop: 62, top: 340 })
    if (k === 'fans') o.reach = 60
    const [x, y, w, h] = bounds(entry)
    sketch(data, begin(data), { splashes: [] })
    const c = tile.querySelector('canvas')
    const r =
      k === 'seesaws'
        ? [425, 365, 350, 255]
        : k === 'lifts'
          ? [o.left - 5, 345, 105, 80]
          : k === 'fans' && !o.facing
            ? [x - 8, y - 48, w + 16, h + 52]
            : [x - 4, y - 4, w + 8, h + 8]
    const ratio = Math.min(c.width / r[2], c.height / r[3])
    // The canvas has more pixels than the scene has units.
    const density = $('#game').width / 1200
    c.getContext('2d').drawImage(
      $('#game'),
      ...r.map((value) => value * density),
      (144 - r[2] * ratio) / 2,
      (80 - r[3] * ratio) / 2,
      r[2] * ratio,
      r[3] * ratio,
    )
  }
}
function view() {
  const w = stage.clientWidth,
    h = stage.clientHeight
  scale = Math.max(0.05, Math.min((w - 24) / 1200, (h - 24) / 680) * zoom)
  const cw = 1200 * scale,
    ch = 680 * scale
  offset.x = clamp(offset.x, -Math.max(0, (cw - w) / 2 + 16), Math.max(0, (cw - w) / 2 + 16))
  offset.y = clamp(offset.y, -Math.max(0, (ch - h) / 2 + 16), Math.max(0, (ch - h) / 2 + 16))
  Object.assign(paper.style, {
    width: cw + 'px',
    height: ch + 'px',
    left: (w - cw) / 2 + offset.x + 'px',
    top: (h - ch) / 2 + offset.y + 'px',
  })
  $('#scale').textContent = Math.round(zoom * 100) + '%'
  draw()
}
function fit() {
  zoom = 1
  offset = { x: 0, y: 0 }
  view()
}
function magnify(factor, x = 0, y = 0) {
  const old = zoom
  zoom = clamp(zoom * factor, 0.6, 5)
  offset.x = x - ((x - offset.x) * zoom) / old
  offset.y = y - ((y - offset.y) * zoom) / old
  view()
}
function outline(e, color, active) {
  const [x, y, w, h] = bounds(e)
  ctx.lineWidth = 1.6 / scale
  ctx.strokeStyle = color
  ctx.fillStyle = color + '14'
  if (e.k === 'slopes') {
    ctx.beginPath()
    ctx.moveTo(x, e.o.top)
    ctx.lineTo(x + w, e.o.end)
    ctx.lineTo(x + w, e.o.end + 19)
    ctx.lineTo(x, e.o.top + 19)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  } else if (e.k === 'ramps') {
    ctx.beginPath()
    ctx.moveTo(x, e.o.top)
    ctx.lineTo(x + w, e.o.end)
    if (e.o.top < e.o.end === e.o.ceiling) ctx.lineTo(x + w, e.o.top)
    else ctx.lineTo(x, e.o.end)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  } else {
    ctx.fillRect(x, y, w, h)
    ctx.strokeRect(x, y, w, h)
  }
  if (active && selection.length === 1 && e.k === 'fans') {
    ctx.setLineDash([4 / scale, 4 / scale])
    const { left, top, reach, facing } = e.o
    if (facing) ctx.strokeRect(facing > 0 ? left : left - reach, top, reach, h)
    else ctx.strokeRect(x, top - reach, w, reach)
    ctx.setLineDash([])
  }
  if (active && selection.length === 1 && e.k === 'platforms') {
    ctx.setLineDash([4 / scale, 4 / scale])
    const goal = deckAt(e.o, e.o.travel)
    ctx.strokeRect(goal.left, goal.top, w, h)
    ctx.setLineDash([])
  }
  if (
    active &&
    selection.length === 1 &&
    e.k === 'gates' &&
    (e.o.rises || e.o.sinks || e.o.turns || e.o.slides)
  ) {
    const length = e.o.length ?? gateLength
    ctx.setLineDash([4 / scale, 4 / scale])
    if (e.o.turns) ctx.strokeRect(e.o.left - gateHalf(e.o), e.o.top - length, length, platformDepth)
    else if (e.o.slides) ctx.strokeRect(e.o.left + e.o.slides - 16, e.o.top - length, 32, length)
    else ctx.strokeRect(e.o.left - 16, e.o.sinks ? e.o.top : e.o.top - 2 * length, 32, length)
    ctx.setLineDash([])
  }
  if (active && selection.length === 1 && e.k === 'pulleys') {
    ctx.strokeStyle = '#ffdf80'
    ctx.lineWidth = 1.5 / scale
    ctx.setLineDash([4 / scale, 4 / scale])
    for (const center of e.o.centers)
      ctx.strokeRect(
        center - e.o.width / 2,
        e.o.top - e.o.travel + (center === e.o.centers[1] ? e.o.offset : 0),
        e.o.width,
        e.o.travel * 2,
      )
    ctx.setLineDash([])
  }
  if (active && selection.length === 1)
    for (const [a, b] of handles(e)) {
      const size = 4.5 / scale
      ctx.fillStyle = color
      ctx.strokeStyle = '#140a08'
      ctx.lineWidth = 1 / scale
      ctx.fillRect(a - size, b - size, size * 2, size * 2)
      ctx.strokeRect(a - size, b - size, size * 2, size * 2)
    }
}
// Curve into the middle of a gate, or into the face of a platform.
function linkEnd({ left, top, width, facing, length = gateLength }) {
  if (facing) return [left - facing * 80, top + width / 2, left, top + width / 2]
  return width
    ? [left + width / 2, top - 60, left + width / 2, top + 11]
    : [left, top - 18, left, top - length * 0.6]
}
// Cutting the ornament of the stone takes a moment. While the level changes from one move of the hand to the next
// only its outline is drawn, and the ornament follows as soon as the hand rests.
let changedAt = 0
let polish
function drawScene(resting) {
  const data = { ...level }
  const hurried = !resting && performance.now() - changedAt < 260
  if (!resting) changedAt = performance.now()
  clearTimeout(polish)
  if (hurried) {
    sketch(data, begin(data), { splashes: [] })
    polish = setTimeout(() => level && !game && drawScene(true), 160)
  } else render(data, begin(data), null, 0, { splashes: [] })
}
function draw(redraw = true) {
  if (!level || game) return
  if (redraw) drawScene()
  ctx.clearRect(0, 0, 1200, 680)
  ctx.shadowBlur = 0
  if (grid) {
    const step = interval() * (interval() * scale < 7 ? Math.ceil(7 / (interval() * scale)) : 1)
    ctx.beginPath()
    for (let x = step; x < 1200; x += step) {
      ctx.moveTo(x, 0)
      ctx.lineTo(x, 680)
    }
    for (let y = step; y < 680; y += step) {
      ctx.moveTo(0, y)
      ctx.lineTo(1200, y)
    }
    ctx.lineWidth = 1 / scale
    ctx.strokeStyle = '#fff3d92e'
    ctx.stroke()
  }
  // The thin lines of a selection have to show on lit cloth as well as on black hide.
  ctx.shadowColor = '#140a08'
  ctx.shadowBlur = 3
  for (const p of level.pads)
    for (const gate of [...level.gates, ...level.platforms, ...level.fans])
      if (p.channel === gate.channel && (links || selection.some((e) => e.o === p || e.o === gate))) {
        ctx.beginPath()
        ctx.moveTo(p.left, p.top - 15)
        ctx.bezierCurveTo(p.left, p.top - 155, ...linkEnd(gate))
        ctx.strokeStyle = colors[p.channel]
        ctx.lineWidth = 2 / scale
        ctx.setLineDash([6 / scale, 4 / scale])
        ctx.stroke()
        ctx.setLineDash([])
      }
  if (hover && !selected(hover)) outline(hover, '#ffe194', false)
  for (const e of selection) outline(e, '#8ff4ff', true)
  if (gesture?.rect) {
    ctx.fillStyle = '#8ff4ff24'
    ctx.fillRect(...gesture.rect)
    ctx.strokeStyle = '#8ff4ff'
    ctx.lineWidth = 1 / scale
    ctx.strokeRect(...gesture.rect)
  }
}
const local = (e) => {
  const rect = paper.getBoundingClientRect()
  return [(e.clientX - rect.left) / scale, (e.clientY - rect.top) / scale]
}
const inside = ([x, y]) => x >= 0 && x <= 1200 && y >= 0 && y <= 680
function handleAt(x, y) {
  if (selection.length !== 1) return
  return handles(primary()).find(([a, b]) => Math.hypot(x - a, y - b) < 10 / scale)?.[2]
}
function setMode(value) {
  mode = value
  chosen = -1
  for (const id of ['select', 'pan']) ui(id).classList.toggle('active', mode === id)
  overlay.style.cursor = mode === 'pan' ? 'grab' : 'default'
  refresh()
}
function grab(e, detail) {
  e.preventDefault()
  gesture = { id: e.pointerId, mouse: [e.clientX, e.clientY], start: local(e), ...detail }
  e.currentTarget.setPointerCapture(e.pointerId)
}
stage.addEventListener('pointerdown', (e) => {
  // macOS emits contextmenu between the primary pointerdown and pointerup.
  if (game || gesture || e.button === 2 || (e.button === 0 && e.ctrlKey)) return
  const p = local(e)
  if (mode === 'pan' || space || e.button === 1) return grab(e, { pan: { ...offset } })
  if (!inside(p)) return pick(null)
  if (chosen >= 0) return place(chosen, ...p, e.altKey)
  const handle = handleAt(...p)
  let cycle
  const list = hits(level, ...p, 3 / scale)
  const current = list.findIndex(selected)
  // The goal of a platform and the reach of a fan are held outside the object itself.
  if (!handle || (e.altKey && current >= 0)) {
    const hit = e.altKey && current >= 0 ? list[current] : list[0]
    if (e.altKey && current >= 0 && list.length > 1) cycle = list[(current + 1) % list.length]
    if (!hit) {
      if (!e.shiftKey) pick(null)
      return grab(e, { box: true, initial: selection.slice() })
    }
    if (e.shiftKey) {
      pick(hit, true)
      return
    }
    if (!selected(hit)) pick(hit)
  }
  grab(e, { old: snapshot(), original: selection.map((a) => clone(a.o)), handle, cycle })
})
$('#library').addEventListener('click', (e) => {
  const t = e.target.closest('.tile')
  if (!t || e.detail) return
  const index = Number(t.dataset.item)
  const previous = chosen
  setMode('select')
  chosen = previous === index ? -1 : index
  refresh()
})
$('#library').addEventListener('pointerdown', (e) => {
  const tile = e.target.closest('.tile')
  if (!tile || gesture || e.button !== 0) return
  const previous = chosen
  setMode('select')
  grab(e, { index: Number(tile.dataset.item), previous })
})
document.addEventListener('pointermove', (e) => {
  if (!level || game) return
  const [x, y] = local(e),
    g = gesture
  if (inside([x, y])) $('#point').textContent = 'X ' + Math.round(x) + '  Y ' + Math.round(y)
  if (!g) {
    if (e.target !== overlay) return
    hover = hits(level, x, y, 3 / scale)[0]
    overlay.style.cursor =
      mode === 'pan' || space
        ? 'grab'
        : chosen >= 0
          ? 'crosshair'
          : handleAt(x, y)
            ? 'nwse-resize'
            : hover
              ? 'move'
              : 'default'
    draw(false)
    return
  }
  if (g.id !== e.pointerId) return
  const a = e.clientX - g.mouse[0],
    b = e.clientY - g.mouse[1]
  if (!g.drag && Math.hypot(a, b) < 3) return
  g.drag = true
  if (g.pan) {
    offset = { x: g.pan.x + a, y: g.pan.y + b }
    view()
    return
  }
  if (g.index !== undefined) {
    if (!g.ghost) {
      g.ghost = document.createElement('div')
      g.ghost.id = 'ghost'
      g.ghost.textContent = palette[g.index][1]
      body.append(g.ghost)
    }
    Object.assign(g.ghost.style, { left: e.clientX + 'px', top: e.clientY + 'px' })
    if (inside([x, y])) {
      const item = preview(g.index, x, y, e.altKey)
      draw(false)
      outline(item, '#ffdf80', false)
    } else draw(false)
    return
  }
  if (g.box) {
    const l = Math.min(x, g.start[0]),
      t = Math.min(y, g.start[1]),
      w = Math.abs(a) / scale,
      h = Math.abs(b) / scale
    g.rect = [l, t, w, h]
    selection = [...g.initial]
    for (const item of entries(level)) {
      const [u, v, r, s] = bounds(item)
      if (u >= l && u + r <= l + w && v >= t && v + s <= t + h && !selected(item)) selection.push(item)
    }
    draw(false)
    return
  }
  const step = e.altKey ? 1 : interval(),
    round = (n) => Math.round(n / step) * step
  if (g.handle) {
    const target = primary().o
    // The goal handle sits in the middle of the deck, but the deck's surface is what lines up.
    const shift = g.handle === 'goal' && !target.sideways ? platformDepth / 2 : 0
    let xx = round(x),
      yy = round(y - shift) + shift
    if (snap && !e.altKey) {
      for (const floor of level.floors)
        if (floor !== target) {
          for (const edge of [floor.left, floor.left + floor.width])
            if (Math.abs(x - edge) < 7 / scale) xx = edge
          const edge = target.ceiling ? floor.top + floor.depth : floor.top
          if (Math.abs(y - shift - edge) < 7 / scale) yy = edge + shift
        }
    }
    resize(primary(), g.original[0], g.handle, xx, yy)
  } else {
    selection.forEach((s, i) => Object.assign(s.o, clone(g.original[i])))
    const o = primary().o,
      anchor = o.left ?? o.center ?? o.centers[0]
    move(selection, round(anchor + a / scale) - anchor, round(o.top + b / scale) - o.top)
    if (!e.altKey && snap) magnet(level, selection, 10 / scale)
  }
  draw()
})
function release(e, cancel = false) {
  const g = gesture
  if (!g || e.pointerId !== g.id) return
  gesture = null
  g.ghost?.remove()
  if (cancel) {
    if (g.old) {
      level = g.old.data
      selection = []
    }
    refresh()
    return
  }
  if (g.index !== undefined) {
    if (g.drag && inside(local(e))) place(g.index, ...local(e), e.altKey)
    else if (!g.drag) {
      chosen = g.previous === g.index ? -1 : g.index
      refresh()
    } else draw()
  } else if (g.old && g.drag) record(g.old)
  else if (g.cycle) pick(g.cycle)
  else if (g.box) refresh()
}
document.addEventListener('pointerup', (e) => release(e))
document.addEventListener('pointercancel', (e) => release(e, true))
stage.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    if (game || gesture) return
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? stage.clientHeight : 1
    if (e.ctrlKey || e.metaKey) {
      zoomAtPointer(e, Math.exp(-e.deltaY * unit * 0.008))
    } else {
      offset.x -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * unit
      offset.y -= (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * unit
      view()
    }
  },
  { passive: false },
)
function zoomAtPointer(event, factor) {
  const rect = stage.getBoundingClientRect()
  magnify(factor, event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2)
}
// Safari reports trackpad pinch as a gesture instead of a Ctrl+wheel event.
let pinchScale = 1
stage.addEventListener('gesturestart', (event) => {
  event.preventDefault()
  pinchScale = 1
})
stage.addEventListener('gesturechange', (event) => {
  event.preventDefault()
  if (game || gesture || !event.scale) return
  zoomAtPointer(event, event.scale / pinchScale)
  pinchScale = event.scale
})
new ResizeObserver(view).observe(stage)

const keyboard = new SharedKeyboard(),
  held = new Set()
let swapped = false
try {
  swapped = JSON.parse(localStorage.getItem('av-fire-wasd')) === true
} catch {}
let paused = false,
  clock = 0,
  death,
  anim,
  pose
function keys() {
  keyboard.update([...held], swapped)
}
function clearKeys() {
  held.clear()
  keyboard.clear()
}
// Use the initial, unadvanced faces of the same tracks as the game.
function testSpawn(left, pointerTop, role, tracks) {
  const surfaces = [...level.floors, ...level.lifts, ...tracks].filter((surface) => covers(surface, left))
  const heights = surfaces.map((surface) =>
    surface.previous === undefined ? surface.top : along(surface, left, true),
  )
  const top = Math.min(...heights.filter((height) => height >= pointerTop - 15))
  if (!Number.isFinite(top) || top < 45 || top > 680) return null
  if (insideStone(level, left, top)) return null
  if (
    poolsAt(level, begin(level)).some(
      (pool) => pool.role !== role && Math.abs(pool.top - top) < 2 && covers(pool, left),
    )
  )
    return null
  return { ...level.spawns[role], left, top }
}
stage.addEventListener('contextmenu', (e) => {
  if (game || !level || gesture) return
  const [x, y] = local(e)
  if (!inside([x, y])) return
  e.preventDefault()
  const tracks = moveMachines(level, begin(level), 0)
  modal(
    'Buradan dene',
    '<p>Yalnızca bu deneme için başlangıç konumunu değiştir. Taslak korunur.</p><div class="rows">' +
      button('here0', 'Ateş burada başlasın', 'play') +
      button('here1', 'Su burada başlasın', 'play') +
      button('here2', 'İkisi de burada başlasın', 'play') +
      '</div>',
  )
  for (const role of [0, 1, 2])
    ui('here' + role).onclick = () => {
      const starts = level.spawns.map((spawn, index) => {
        if (role !== 2 && role !== index) return spawn
        const shift = role === 2 ? (index ? 25 : -25) : 0
        return testSpawn(clamp(x + shift, 16, 1184), y, index, tracks)
      })
      if (starts.includes(null)) {
        dialog.querySelector('p').textContent = 'Burada güvenli bir başlangıç yok. Başka bir yüzey seç.'
        return
      }
      testStarts = starts
      dialog.close()
      actions.play()
    }
})
function testHUD() {
  const labels = swapped ? ['A W D', '← ↑ →'] : ['← ↑ →', 'A W D']
  updateMarkup(
    $('#testBar'),
    '<span>Ateş <kbd>' +
      labels[0] +
      '</kbd></span><span>Su <kbd>' +
      labels[1] +
      '</kbd></span><b>' +
      formatTime(elapsed(game)) +
      ' · ' +
      game.found.toString(2).replaceAll('0', '').length +
      '/' +
      pose.gems.length +
      '</b> R Yeniden · Esc Düzenle',
  )
  const report = $('#report')
  report.hidden = game.dead < 0 && !game.rank && !paused
  report.textContent = game.rank
    ? 'Bölüm tamamlandı · ' + game.rank
    : game.dead >= 0
      ? (game.dead ? 'Su' : 'Ateş') + ' düştü · R ile yeniden başlat'
      : paused
        ? 'Duraklatıldı'
        : ''
  const pauseButton = ui('pause')
  const symbol = paused ? 'play' : 'pause'
  if (pauseButton.dataset.icon !== symbol) {
    pauseButton.dataset.icon = symbol
    pauseButton.innerHTML = icon(symbol)
    pauseButton.title = paused ? 'Devam et' : 'Duraklat'
    pauseButton.setAttribute('aria-label', pauseButton.title)
  }
}
function tick() {
  if (game.dead >= 0 || game.rank) return
  advance(pose, game, keyboard.read())
  if (game.dead >= 0) death = performance.now() / 1000
}
function loop(t) {
  if (!game) return
  if (!paused) {
    clock = Math.max(clock, t - 100)
    while (clock + stepMs <= t) {
      tick()
      clock += stepMs
    }
  }
  render(pose, game, null, t / 1000, { deathAt: death, splashes: [] })
  if (game.ticks !== loop.last || loop.still !== paused) {
    testHUD()
    loop.last = game.ticks
    loop.still = paused
  }
  anim = requestAnimationFrame(loop)
}
let testStarts
function run() {
  pose = normalize(level, meta.original)
  if (testStarts) pose.spawns = testStarts
  game = begin(pose)
  clearKeys()
  cancelAnimationFrame(anim)
  paused = false
  clock = performance.now()
  body.classList.add('playing')
  $('#editNav').hidden = true
  $('#testNav').hidden = false
  $('#testBar').hidden = false
  ui('open').disabled = true
  $('#toast').hidden = true
  fit()
  testHUD()
  anim = requestAnimationFrame(loop)
}
function stop() {
  testStarts = null
  clearKeys()
  cancelAnimationFrame(anim)
  game = null
  body.classList.remove('playing')
  $('#editNav').hidden = false
  $('#testNav').hidden = true
  $('#testBar').hidden = true
  $('#report').hidden = true
  ui('open').disabled = false
  zoom = beforeView.zoom
  offset = beforeView.offset
  view()
  refresh()
}
let beforeView
const fileActions = {
  empty: () =>
    ask(
      'Boş sahneyle başla',
      'Mevcut taslağın yerine tek zemin, iki karakter ve iki kapı gelecek. Geri alabilirsin.',
      'Yeni sahne',
      () => {
        edit(() => {
          selection = []
          for (const k of collections) level[k] = []
          delete level.smooth
          level.floors = [{ left: 0, top: 640, width: 1200, depth: 40 }]
          level.spawns = [80, 160].map((left) => ({ left, top: 640, face: 1 }))
          level.exits = [1040, 1130].map((left) => ({ left, top: 640 }))
        })
      },
    ),
  download: () => {
    fileActions.backup()
    dialog.close()
  },
  backup: () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(level, null, 2)], { type: 'application/json' }))
    a.download = 'atesvesu-' + level.id + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  },
  import: () => $('#import').click(),
  discard: () =>
    ask(
      'Özel taslak silinsin mi?',
      level.id +
        '. bölümün taslağı ve bu sekmedeki değişiklikler silinecek. Yayındaki tasarım açılacak. Yayın ve geçmiş kayıt noktaları korunacak. Bu işlemi geri alamazsın.',
      'Taslağı sil',
      async () => {
        await switchSlot(async () => {
          clearTimeout(saveTimer)
          while (saving) await saving
          if (conflict) throw Error('Taslak başka bir sekmede değişti. Önce güncel sürümü aç.')
          return api('discard', { id: level.id, rev: meta.rev })
        })
        toast('Taslak silindi. Yayındaki tasarım açıldı.')
      },
    ),
  original: () => replace(meta.original, 'İlk tasarıma dön'),
  live: () => replace(meta.published || meta.original, 'Yayındaki tasarımı aç'),
  from: async () => list(true),
  reset: () =>
    ask(
      'İlk sürümü yayımla',
      level.id + '. bölümün ilk tasarımı oyunda yeniden açılacak. Özel taslağın korunacak.',
      'Yayını geri al',
      async () => {
        await save('reset')
        toast('İlk sürüm yayında.')
      },
    ),
  checkpoint: async () => {
    await save('checkpoint')
    toast('Kayıt noktası oluşturuldu.')
    historyPanel()
  },
}
function replace(
  data,
  label,
  description = 'Bu tasarım ' + level.id + '. bölümün özel taslağına yüklenecek.',
) {
  const loaded = normalize(data, meta.original)
  ask(label, description + ' Bu işlem canlı oyunu değiştirmez.', 'Taslağa al', () => {
    edit(() => {
      selection = []
      level = loaded
    })
    fit()
  })
}
async function list(copy = false) {
  if (copy) await save()
  else await prepareSwitch()
  const slots = await api('slots')
  modal(
    copy ? 'Başka bölümden kopyala' : 'Bölüm seç',
    (conflict
      ? '<p>Başka bir sekme bu bölümü değiştirdi. Güncel sürümü veya başka bir bölümü seçebilirsin.</p>'
      : '') +
      '<input type="search" placeholder="Bölüm ara" aria-label="Bölüm ara"><div class="rows">' +
      slots
        .map((s) =>
          button(
            (copy ? 'source' : 'slot') + s.id,
            '<b>' +
              s.id +
              '</b> ' +
              esc(s.name || 'Adsız') +
              '<small>' +
              (s.saved ? 'Taslak' : '') +
              (s.published ? ' · Yayında' : '') +
              '</small>',
          ),
        )
        .join('') +
      '</div>',
  )
  const search = dialog.querySelector('input')
  const rows = [...dialog.querySelectorAll('.rows button')]
  const empty = document.createElement('p')
  empty.textContent = 'Eşleşen bölüm bulunamadı.'
  empty.hidden = true
  empty.setAttribute('role', 'status')
  dialog.append(empty)
  search.oninput = () => {
    const query = search.value.trim().toLocaleLowerCase('tr')
    for (const row of rows) row.hidden = !row.textContent.toLocaleLowerCase('tr').includes(query)
    empty.hidden = rows.some((row) => !row.hidden)
  }
  search.onkeydown = (event) => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault()
      rows.find((row) => !row.hidden)?.click()
    }
  }
  search.focus()
}
function historyPanel() {
  modal(
    'Sürüm geçmişi',
    '<p>Son 40 kayıt noktası ve yayın saklanır. Bir sürümü seçip taslağa dönebilirsin.</p><div class="rows">' +
      button('checkpoint', 'Kayıt noktası ekle', 'save') +
      meta.history
        .map((v) =>
          button(
            'revision' + v.id,
            esc(v.label) + '<small>' + new Date(v.stamp).toLocaleString('tr-TR') + '</small>',
            'history',
          ),
        )
        .join('') +
      '</div>',
  )
}
function issues() {
  const list = validate(level)
  modal(
    'Yerleşim kontrolü',
    list.length
      ? '<p>İlgili nesneye gitmek için bir uyarı seç. Öneriler yayını engellemez.</p><div class="rows">' +
          list
            .map((v, i) =>
              button(
                'issue' + i,
                (blocksPublishing(v) ? 'Düzelt · ' : 'Öneri · ') + esc(v.message),
                'triangle-alert',
              ),
            )
            .join('') +
          '</div>'
      : '<p>Geometri, anahtarlar ve başlangıçlar geçerli. Bölümün bitirilebildiğini kontrol etmek için Dene’ye bas.</p>',
  )
}
const actions = {
  ...fileActions,
  close: () => dialog.close(),
  open: () => list(),
  save: async () => {
    if (conflict) return list()
    await save('save')
    toast('Değişiklikler kaydedildi.')
  },
  file: () =>
    modal(
      'Dosya',
      '<p>' +
        level.id +
        '. bölüm · Özel taslak</p><div class="rows">' +
        button('empty', 'Boş sahneyle başla', 'file-plus-2') +
        button('from', 'Başka bölümden kopyala', 'files') +
        button('import', 'JSON içe aktar', 'upload') +
        button('download', 'JSON indir', 'download') +
        button('live', 'Yayındaki tasarımı aç', 'cloud-check') +
        button('original', 'İlk tasarıma dön', 'rotate-ccw') +
        ((meta.draft || dirty) && !conflict ? button('discard', 'Taslağı sil', 'trash-2', 'bad') : '') +
        (meta.published ? button('reset', 'Yayını geri al', 'history', 'bad') : '') +
        '</div>',
    ),
  history: async () => {
    await save()
    historyPanel()
  },
  publish: async () => {
    if (validate(level).some(blocksPublishing)) return issues()
    await save()
    ask(
      'Bölüm ' + level.id + ' yayımlansın mı?',
      '<b>' + esc(level.name) + '</b> yeni oyunlarda açılacak. Önceki yayın sürüm geçmişinde kalacak.',
      'Yayımla',
      async () => {
        await save('publish')
        toast('Bölüm ' + level.id + ' yayında.')
      },
    )
  },
  account: () =>
    modal(
      'Editör · ozan',
      '<p><kbd>V</kbd> Seç · <kbd>H</kbd> Gezin · <kbd>G</kbd> Izgara</p><p><kbd>Shift</kbd> Çoklu seçim · <kbd>Alt</kbd> Serbest taşı</p><p><kbd>Oklar</kbd> 1 px · <kbd>Shift + ok</kbd> 10 px</p><p><kbd>⌘ / Ctrl + Z</kbd> Geri al · <kbd>⇧ + Z</kbd> Yinele</p><p><kbd>⌘ / Ctrl + D</kbd> Çoğalt · <kbd>⌫</kbd> Sil</p><p><kbd>P</kbd> Dene · <kbd>Esc</kbd> Düzenle</p><div class="rows">' +
        button(
          'swap',
          'Ateş · ' + (swapped ? 'WASD' : 'Oklar') + ' / Su · ' + (swapped ? 'Oklar' : 'WASD'),
          'keyboard',
        ) +
        button('password', 'Şifreyi değiştir', 'key-round') +
        button('logout', 'Çıkış yap', 'log-out') +
        '</div>',
    ),
  swap: () => {
    swapped = !swapped
    try {
      localStorage.setItem('av-fire-wasd', JSON.stringify(swapped))
    } catch {
      toast('Tuş tercihi bu tarayıcıya kaydedilemedi.')
    }
    actions.account()
  },
  password: () => {
    modal(
      'Şifreyi değiştir',
      '<form class="form" method="post"><label>Mevcut şifre<input type="password" autocomplete="current-password" required name="current"></label><label>Yeni şifre<input type="password" autocomplete="new-password" required minlength="12" name="password"></label><label>Yeni şifre tekrar<input type="password" autocomplete="new-password" required name="repeat"></label><p class="bad"></p><button type="submit" class="gold">Kaydet</button></form>',
    )
    dialog.querySelector('form').onsubmit = async (e) => {
      e.preventDefault()
      try {
        const data = Object.fromEntries(new FormData(e.target))
        if (data.password !== data.repeat) throw Error('Şifreler eşleşmiyor.')
        await api('password', data)
        dialog.close()
        toast('Şifre değişti.')
      } catch (err) {
        dialog.querySelector('p').textContent = err.message
      }
    }
  },
  logout: async () => {
    await save()
    await api('logout', {})
    location.replace('/admin')
  },
  play: () => {
    beforeView = { zoom, offset: { ...offset } }
    run()
  },
  stop,
  pause: () => {
    clearKeys()
    paused = !paused
    clock = performance.now()
    testHUD()
  },
  replay: run,
  step: () => {
    paused = true
    tick()
    testHUD()
  },
  left: () => {
    body.classList.toggle('hideLeft')
    if (small()) body.classList.add('hideRight')
  },
  right: () => {
    body.classList.toggle('hideRight')
    if (small()) body.classList.add('hideLeft')
  },
  focus: () => {
    const hide = !body.classList.contains('hideRight') || !body.classList.contains('hideLeft')
    body.classList.toggle('hideLeft', hide)
    body.classList.toggle('hideRight', hide || small())
  },
  pan: () => setMode('pan'),
  select: () => setMode('select'),
  grid: () => {
    grid = !grid
    ui('grid').classList.toggle('active', grid)
    draw(false)
  },
  snap: () => {
    snap = !snap
    ui('snap').classList.toggle('active', snap)
  },
  links: () => {
    links = !links
    ui('links').classList.toggle('active', links)
    draw(false)
  },
  fit,
  more: () => magnify(1.25),
  less: () => magnify(0.8),
  issues,
  clear: () => pick(null),
  palette: () => {
    ui('layers').classList.remove('active')
    ui('palette').classList.add('active')
    $('#stack').hidden = true
    $('#library').hidden = false
  },
  layers: () => {
    ui('palette').classList.remove('active')
    ui('layers').classList.add('active')
    $('#stack').hidden = false
    $('#library').hidden = true
    refresh()
  },
  flip: () =>
    edit(() => {
      const o = primary().o
      ;[o.top, o.end] = [o.end, o.top]
    }),
  duplicate: () => {
    if (copy()) paste()
  },
  remove: () =>
    edit(() => {
      for (const { k, o } of selection) if (!locked(k)) level[k].splice(level[k].indexOf(o), 1)
      selection = []
    }),
  undo: () => {
    if (undo.length) {
      redo.push(snapshot())
      restore(undo.pop())
    }
  },
  redo: () => {
    if (redo.length) {
      undo.push(snapshot())
      restore(redo.pop())
    }
  },
}
async function act(id) {
  try {
    if (!id || !level || switching || gesture) return
    if (Object.hasOwn(actions, id)) return await actions[id]()
    const [, what, n] = id.match(/^([a-z]+)(\d+)$/) || []
    const index = Number(n)
    if (what === 'slot') await open(index)
    if (what === 'source') {
      const data = await api('slot/' + index)
      const source = data.draft || data.published || data.original
      replace(
        { ...source, name: level.name, par: level.par },
        'Bölüm ' + index + ' kopyalansın mı?',
        level.id + '. bölümün adı ve hedef süresi korunacak. Sahne seçilen bölümden alınacak.',
      )
    }
    if (what === 'revision') replace(await api('slot/' + level.id + '/' + index), 'Kayıt noktasına dön')
    if (what === 'issue') {
      const o = validate(level)[index]?.item
      dialog.close()
      fit()
      pick(entries(level).find((e) => e.o === o))
    }
    if (what === 'ch')
      edit(() => {
        primary().o.channel = index
      })
  } catch (err) {
    toast(err.message)
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  if (b.dataset.layer) {
    const [k, i] = b.dataset.layer.split(':')
    pick({ k, i: Number(i), o: level[k][i] }, e.shiftKey)
  }
  act(b.dataset.do)
})
$('#spacing').onchange = () => {
  if (!grid) actions.grid()
  draw(false)
}
$('#import').onchange = async (event) => {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file) return
  try {
    if (file.size > 65536) throw Error('En fazla 64 KB yükleyebilirsin.')
    replace(JSON.parse(await file.text()), 'JSON içe aktar')
  } catch (err) {
    dialog.close()
    toast(err instanceof SyntaxError ? 'JSON dosyası okunamadı.' : err.message)
  }
}
document.addEventListener('keydown', (e) => {
  if (!level || switching || dialog.open || gesture) return
  if (e.target.id === 'spacing') {
    // Leave native list navigation and numeric type-ahead alone, including macOS popups.
    const shortcut =
      e.ctrlKey || e.metaKey
        ? ['KeyZ', 'KeyY', 'KeyS', 'KeyD', 'KeyC', 'KeyV', 'KeyX']
        : ['KeyG', 'KeyV', 'KeyH', 'KeyP', 'Delete', 'Backspace', 'Escape']
    if (!shortcut.includes(e.code)) return
    e.target.blur()
  } else if (e.target.matches('input,textarea,select')) {
    if (e.code === 'Escape' || (e.code === 'Enter' && !e.target.matches('textarea'))) {
      e.preventDefault()
      e.target.blur()
      invalidField()?.focus()
    } else if ((e.metaKey || e.ctrlKey) && ['KeyS', 'KeyD'].includes(e.code) && e.target.dataset.field) {
      e.preventDefault()
      e.target.blur()
      if (invalidField()) invalidField().focus()
      else act(e.code === 'KeyS' ? 'save' : 'duplicate')
    }
    return
  }
  if (invalidField()) {
    invalidField().focus()
    return
  }
  const code = e.code
  if (game) {
    if (code === 'Space') e.preventDefault()
    if (['KeyW', 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp'].includes(code)) {
      e.preventDefault()
      held.add(code)
      keys()
      return
    }
    if (!e.repeat)
      act({ Escape: 'stop', KeyP: 'pause', Space: 'pause', KeyR: 'replay', Period: 'step' }[code])
    return
  }
  if (code === 'Space') {
    space = true
    e.preventDefault()
    return
  }
  if (code === 'Escape') {
    chosen = -1
    setMode('select')
    pick(null)
    return
  }
  const cmd = e.metaKey || e.ctrlKey
  if (!cmd && !e.altKey && ['-', '−', '+', '='].includes(e.key)) {
    e.preventDefault()
    act(e.key === '-' || e.key === '−' ? 'less' : 'more')
    return
  }
  if (cmd && ['KeyC', 'KeyV', 'KeyX'].includes(code)) {
    e.preventDefault()
    if (code !== 'KeyV' && !copy()) return
    if (code === 'KeyX') act('remove')
    if (code === 'KeyV') paste()
    return
  }
  const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code]
  if (delta && selection.length) {
    e.preventDefault()
    const merge = nudge?.code === code && nudge.selection === selection && nudge.version === version
    const before = version
    edit(() => move(selection, ...delta.map((distance) => distance * (e.shiftKey ? 10 : 1))), merge)
    if (before !== version) nudge = { code, selection, version }
    return
  }
  const action = (
    cmd
      ? { KeyZ: e.shiftKey ? 'redo' : 'undo', KeyY: 'redo', KeyD: 'duplicate', KeyS: 'save' }
      : {
          KeyV: 'select',
          KeyH: 'pan',
          KeyG: 'grid',
          KeyP: 'play',
          Delete: 'remove',
          Backspace: 'remove',
          Digit0: 'fit',
          Tab: 'focus',
        }
  )[code]
  if (action) {
    e.preventDefault()
    act(action)
  }
})
document.addEventListener('keyup', (e) => {
  if (nudge?.code === e.code) nudge = null
  if (e.code === 'Space') space = false
  if (game) {
    held.delete(e.code)
    keys()
  }
})
window.addEventListener('blur', () => {
  nudge = null
  space = false
  clearKeys()
  if (game && !paused) actions.pause()
})
window.addEventListener('beforeunload', (e) => {
  if (dirty || saving) {
    e.preventDefault()
    e.returnValue = true
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) autoSave()
})
for (const b of all('[data-icon]')) {
  b.innerHTML = icon(b.dataset.icon) + b.innerHTML
  b.title ||= b.textContent
  b.setAttribute('aria-label', b.title)
}
const narrowWindow = matchMedia('(max-width: 760px)')
let widePanels = { left: false, right: false }
function adaptPanels() {
  if (narrowWindow.matches) {
    widePanels = { left: body.classList.contains('hideLeft'), right: body.classList.contains('hideRight') }
    body.classList.add('hideRight')
  } else {
    body.classList.toggle('hideLeft', widePanels.left)
    body.classList.toggle('hideRight', widePanels.right)
  }
}
narrowWindow.addEventListener('change', adaptPanels)
adaptPanels()
buildPalette()
let initial = 1
try {
  initial = clamp(Number(localStorage.getItem('av-editor-slot')) || 1, 1, 32)
} catch {}
try {
  await open(initial)
} catch (err) {
  toast(err.message)
}
