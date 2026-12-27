import { begin, advance, stepMs, formatTime, elapsed } from '/physics.js'
import { render } from '/render.js'
import { SharedKeyboard } from '/local.js'
import { collections, normalize, validate } from './model.js'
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
} from './geometry.js'

const $ = (s) => document.querySelector(s)
const all = (s) => [...document.querySelectorAll(s)]
const ui = (name) => $('[data-do="' + name + '"]')
const esc = (v) =>
  String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const icon = (n) => '<svg class="ico" aria-hidden="true"><use href="/admin/icons.svg#' + n + '"/></svg>'
const button = (id, label, symbol = '', css = '') =>
  '<button data-do="' + id + '" class="' + css + '">' + (symbol ? icon(symbol) : '') + label + '</button>'
const clone = structuredClone,
  body = document.body,
  dialog = $('dialog'),
  stage = $('#stage'),
  paper = $('#paper'),
  overlay = $('#overlay'),
  ctx = overlay.getContext('2d')
const colors = ['#ffcf45', '#df80ff', '#5ef6c5', '#ff7493']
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
  feedback = ''
const small = () => innerWidth <= 760
const primary = () => selection[0]
const selected = (e) => selection.some((i) => i.o === e.o)
const title = (e) => palette[type(e)][1]
const interval = () => (grid ? Number($('#spacing').value) : 1)
const rounded = (n) => Math.round(n * 100) / 100
function toast(text) {
  clearTimeout(timer)
  $('#toast').hidden = false
  $('#toast').textContent = text
  timer = setTimeout(() => ($('#toast').hidden = true), 3600)
}
function modal(title, content) {
  dialog.innerHTML = '<div class="bar"><h2>' + title + '</h2>' + button('close', '', 'x') + '</div>' + content
  dialog.querySelector('button').title = 'Kapat'
  if (!dialog.open) dialog.showModal()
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
    throw Error('Oturum sona erdi. Taslağı JSON olarak indir.')
  }
  const result = await res.json()
  if (!res.ok) {
    if (res.status === 409) conflict = true
    throw Error(result.error || 'İşlem başarısız.')
  }
  return result
}
function status() {
  if (!level) return
  $('#chapter').innerHTML =
    '<b>' +
    String(level.id).padStart(2, '0') +
    '</b><span>' +
    esc(level.name || 'Adsız') +
    '</span>' +
    icon('chevron-down')
  const text =
    feedback ||
    (saving ? 'Kaydediliyor…' : dirty ? 'Değiştirildi' : meta.draft ? 'Kaydedildi' : 'Yayındaki sürüm')
  $('#sync').innerHTML =
    icon(feedback ? 'triangle-alert' : dirty || saving ? 'cloud-upload' : 'cloud-check') + text
  $('#sync').classList.toggle('bad', !!feedback)
  const issues = validate(level)
  $('#checks').classList.toggle('warn', !!issues.length)
  $('#checks').innerHTML = issues.length
    ? icon('triangle-alert') + issues.length + ' uyarı'
    : icon('circle-check') + 'Yerleşim kontrolü geçti'
  ui('undo').disabled = !undo.length
  ui('redo').disabled = !redo.length
  ui('duplicate').disabled = ui('remove').disabled = !selection.some((e) => !locked(e.k))
}
async function save(action = 'save') {
  clearTimeout(saveTimer)
  while (saving) await saving
  if (conflict) throw Error('Sürüm çakıştı. JSON indirip sayfayı yenile.')
  if (!dirty && action === 'save') return
  const ticket = version
  const data = { id: level.id, rev: meta.rev, level: clone(gesture?.old?.data ?? level) }
  saving = api(action, data)
    .then((result) => {
      meta = result
      if (version === ticket) dirty = false
      feedback = ''
    })
    .catch((err) => {
      feedback = 'Kaydedilemedi'
      throw err
    })
    .finally(() => {
      saving = null
      status()
    })
  status()
  await saving
}
function modified() {
  dirty = true
  version++
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => save().catch((e) => toast(e.message)), 900)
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
function record(old) {
  if (JSON.stringify(old.data) !== JSON.stringify(level)) {
    undo.push(old)
    if (undo.length > 120) undo.shift()
    redo = []
    modified()
  }
  refresh()
}
function edit(fn) {
  const previous = snapshot()
  try {
    fn()
    normalize(level, meta.original)
    record(previous)
  } catch (error) {
    level = previous.data
    selection = []
    toast(error.message)
    refresh()
  }
}
async function open(id) {
  await save()
  const data = await api('slot/' + id)
  meta = data
  level = normalize(data.draft || data.published || data.original, data.original)
  try {
    localStorage.setItem('av-editor-slot', id)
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
      '<label class="full">İpucu<textarea data-field="hint" rows="4" maxlength="200">' +
      esc(level.hint) +
      '</textarea></label></div><div class="rule"></div><p>Nesneyi sahneye sürükle. Birlikte taşımak için Shift ile seç veya boş alanda çerçeve çiz. İstediğin noktadan denemek için sağ tıkla.</p>'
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
      panel += field('top', k === 'slopes' ? 'Başlangıç Y' : k === 'pulleys' ? 'Orta Y' : 'Y', o.top, 0, 680)
      if (o.width)
        panel += field(
          'width',
          'Genişlik',
          o.width,
          k === 'floors' ? 10 : ['seesaws', 'pulleys'].includes(k) ? 70 : 20,
          k === 'pulleys' ? 560 : k === 'seesaws' ? 1180 : 1200,
        )
      if (o.depth) panel += field('depth', 'Yükseklik', o.depth, 8, 680)
      if (k === 'slopes')
        panel +=
          field('end', 'Bitiş Y', o.end, 0, 680) + button('flip', 'Eğimi çevir', 'refresh-cw', 'raised full')
      if (k === 'pulleys')
        panel +=
          field('axle', 'Mil Y', o.axle, 0, 680) +
          field('travel', 'Hareket payı', o.travel, 5, 310) +
          field('start', 'Başlangıç', o.start, -o.travel, o.travel)
      if (k === 'seesaws')
        panel += field('limit', 'Açı sınırı (°)', (o.limit * 180) / Math.PI, 1.44, 37.24, 0.5, true)
      if (k === 'pools' || k === 'gems')
        panel += choice(
          'role',
          'Tür',
          palette.filter((t) => t[0] === k).map((t) => [t[2].role, t[1]]),
          o.role,
        )
      if (o.face || o.lever)
        panel += choice(
          o.face ? 'face' : 'rest',
          'Yön',
          [
            [-1, 'Sol'],
            [1, 'Sağ'],
          ],
          o.face || o.rest,
        )
      panel += '</div>'
      if (o.channel !== undefined) {
        const n = entries(level).filter((a) => a.k !== k && a.o.channel === o.channel).length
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
          (k === 'pads' ? 'geçit' : 'anahtar') +
          '</p>'
      }
      if (k === 'pulleys')
        panel +=
          '<p>Kefeleri uç noktalarından sürükle. Başlangıç değeri sol kefenin merkezden uzaklığıdır.</p>'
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
}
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
  selection = shift ? (selected(e) ? selection.filter((x) => x.o !== e.o) : [e, ...selection]) : e ? [e] : []
  chosen = -1
  refresh()
}
function copy() {
  clipboard = selection.filter((e) => !locked(e.k)).map((e) => clone(e))
}
function paste() {
  if (!clipboard.length) return
  edit(() => {
    selection = clone(clipboard)
    for (const e of selection) e.i = level[e.k].push(e.o) - 1
    move(selection, 20, 20)
  })
  copy()
}
function place(index, x, y, free = false) {
  const round = (n) => (free ? n : Math.round(n / interval()) * interval())
  const item = create(index, round(x), round(y))
  edit(() => {
    if (snap && !free) magnet(level, [item], 16 / scale)
    if (locked(item.k)) level[item.k][item.i] = item.o
    else item.i = level[item.k].push(item.o) - 1
    selection = [item]
    chosen = -1
  })
}
function buildPalette() {
  const groups = [
    [0, 3, 'Yapılar'],
    [3, 6, 'Havuzlar'],
    [6, 9, 'Bağlantılar'],
    [9, 12, 'Hareketli'],
    [12, 15, 'Taşlar'],
    [15, 19, 'Başlangıç ve çıkış'],
  ]
  $('#library').innerHTML = groups
    .map(
      ([a, b, label]) =>
        '<h4>' +
        label +
        '</h4><div class="tiles ' +
        (a === 15 ? 'pairs' : '') +
        '">' +
        palette
          .slice(a, b)
          .map(
            ([, name], n) =>
              '<button class="tile" title="' +
              name +
              '" data-item="' +
              (a + n) +
              '"><canvas width="144" height="80"></canvas>' +
              name +
              '</button>',
          )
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
    const [x, y, w, h] = bounds(entry)
    render(data, begin(data), null, 0, { splashes: [] })
    const c = tile.querySelector('canvas')
    const r =
      k === 'seesaws'
        ? [425, 365, 350, 255]
        : k === 'lifts'
          ? [o.left - 5, 345, 105, 80]
          : [x - 4, y - 4, w + 8, h + 8]
    const ratio = Math.min(c.width / r[2], c.height / r[3])
    c.getContext('2d').drawImage(
      $('#game'),
      ...r,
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
  } else {
    ctx.fillRect(x, y, w, h)
    ctx.strokeRect(x, y, w, h)
  }
  if (active && selection.length === 1 && e.k === 'pulleys') {
    ctx.strokeStyle = '#ffdf80'
    ctx.lineWidth = 1.5 / scale
    ctx.setLineDash([4 / scale, 4 / scale])
    for (const center of e.o.centers)
      ctx.strokeRect(center - e.o.width / 2, e.o.top - e.o.travel, e.o.width, e.o.travel * 2)
    ctx.setLineDash([])
  }
  if (active && selection.length === 1)
    for (const [a, b] of handles(e)) {
      const size = 4.5 / scale
      ctx.fillStyle = color
      ctx.strokeStyle = '#022a26'
      ctx.lineWidth = 1 / scale
      ctx.fillRect(a - size, b - size, size * 2, size * 2)
      ctx.strokeRect(a - size, b - size, size * 2, size * 2)
    }
}
function draw(redraw = true) {
  if (!level || game) return
  if (redraw) {
    const data = { ...level }
    render(data, begin(data), null, 0, { splashes: [] })
  }
  ctx.clearRect(0, 0, 1200, 680)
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
    ctx.strokeStyle = '#bef5de16'
    ctx.stroke()
  }
  for (const p of level.pads)
    for (const gate of level.gates)
      if (p.channel === gate.channel && (links || selection.some((e) => e.o === p || e.o === gate))) {
        ctx.beginPath()
        ctx.moveTo(p.left, p.top - 15)
        ctx.bezierCurveTo(p.left, p.top - 155, gate.left, gate.top - 18, gate.left, gate.top - 84)
        ctx.strokeStyle = colors[p.channel]
        ctx.lineWidth = 2 / scale
        ctx.setLineDash([6 / scale, 4 / scale])
        ctx.stroke()
        ctx.setLineDash([])
      }
  if (hover && !selected(hover)) outline(hover, '#ffe194', false)
  for (const e of selection) outline(e, '#66ffdc', true)
  if (gesture?.rect) {
    ctx.fillStyle = '#60ffcc24'
    ctx.fillRect(...gesture.rect)
    ctx.strokeStyle = '#79f6cc'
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
  if (game || gesture || e.button === 2) return
  const p = local(e)
  if (mode === 'pan' || space || e.button === 1) return grab(e, { pan: { ...offset } })
  if (!inside(p)) return pick(null)
  if (chosen >= 0) return place(chosen, ...p, e.altKey)
  const handle = handleAt(...p)
  if (!handle) {
    const list = hits(level, ...p, 3 / scale)
    const hit = e.altKey ? list[(list.findIndex(selected) + 1) % list.length] : list[0]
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
  grab(e, { old: snapshot(), original: selection.map((a) => clone(a.o)), handle })
})
$('#library').addEventListener('click', (e) => {
  const t = e.target.closest('.tile')
  if (!t || e.detail) return
  chosen = Number(t.dataset.item)
  refresh()
})
$('#library').addEventListener('pointerdown', (e) => {
  const tile = e.target.closest('.tile')
  if (!tile || gesture || e.button !== 0) return
  setMode('select')
  grab(e, { index: Number(tile.dataset.item) })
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
      const item = create(g.index, x, y)
      if (snap && !e.altKey) magnet(level, [item], 16 / scale)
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
    let xx = round(x),
      yy = round(y)
    if (snap && !e.altKey) {
      for (const floor of level.floors)
        if (floor !== primary().o) {
          for (const edge of [floor.left, floor.left + floor.width])
            if (Math.abs(x - edge) < 7 / scale) xx = edge
          if (Math.abs(y - floor.top) < 7 / scale) yy = floor.top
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
      chosen = chosen === g.index ? -1 : g.index
      refresh()
    } else draw()
  } else if (g.old && g.drag) record(g.old)
  else if (g.box) refresh()
}
document.addEventListener('pointerup', (e) => release(e))
document.addEventListener('pointercancel', (e) => release(e, true))
stage.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    if (game || gesture) return
    const r = stage.getBoundingClientRect()
    magnify(Math.exp(-e.deltaY * 0.0025), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2)
  },
  { passive: false },
)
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
stage.addEventListener('contextmenu', (e) => {
  if (game || !level || gesture) return
  const [x, y] = local(e)
  if (!inside([x, y])) return
  e.preventDefault()
  const floor = level.floors
    .filter((f) => x >= f.left && x <= f.left + f.width && f.top >= y - 15)
    .sort((a, b) => a.top - b.top)[0]
  const top = floor?.top || clamp(y, 45, 680)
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
      testStarts = level.spawns.map((p, i) =>
        role === 2 || i === role
          ? { ...p, left: clamp(x + (role === 2 ? (i ? 25 : -25) : 0), 16, 1184), top }
          : p,
      )
      dialog.close()
      actions.play()
    }
})
function testHUD() {
  const labels = swapped ? ['A W D', '← ↑ →'] : ['← ↑ →', 'A W D']
  $('#testBar').innerHTML =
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
    '</b> R Yeniden · Esc Düzenle'
  const report = $('#report')
  report.hidden = game.dead < 0 && !game.rank && !paused
  report.textContent = game.rank
    ? 'Bölüm tamamlandı · ' + game.rank
    : game.dead >= 0
      ? (game.dead ? 'Su' : 'Ateş') + ' düştü · R ile yeniden başlat'
      : paused
        ? 'Duraklatıldı'
        : ''
  ui('pause').innerHTML = icon(paused ? 'play' : 'pause')
  ui('pause').title = paused ? 'Devam et' : 'Duraklat'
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
          level.floors = [{ left: 0, top: 640, width: 1200, depth: 40 }]
          level.spawns = [80, 160].map((left) => ({ left, top: 640, face: 1 }))
          level.exits = [1040, 1130].map((left) => ({ left, top: 640 }))
          level.hint = 'İki kapıya birlikte ulaşın.'
        })
      },
    ),
  download: () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(level, null, 2)], { type: 'application/json' }))
    a.download = 'atesvesu-' + level.id + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    dialog.close()
  },
  import: () => $('#import').click(),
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
function replace(data, label) {
  const loaded = normalize(data, meta.original)
  ask(
    label,
    'Bu tasarım ' + level.id + '. bölümün özel taslağına yüklenecek. Bu işlem canlı oyunu değiştirmez.',
    'Taslağa al',
    () => {
      edit(() => {
        selection = []
        level = loaded
      })
      fit()
    },
  )
}
async function list(copy = false) {
  await save()
  const slots = await api('slots')
  modal(
    copy ? 'Başka bölümden kopyala' : 'Bölüm seç',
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
  const q = dialog.querySelector('input')
  q.oninput = () => {
    for (const row of dialog.querySelectorAll('.rows button'))
      row.hidden = !row.textContent.toLocaleLowerCase('tr').includes(q.value.toLocaleLowerCase('tr'))
  }
  q.focus()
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
      ? '<p>İlgili nesneye gitmek için bir uyarı seç.</p><div class="rows">' +
          list.map((v, i) => button('issue' + i, esc(v.message), 'triangle-alert')).join('') +
          '</div>'
      : '<p>Geometri, anahtarlar ve başlangıçlar geçerli. Bölümün bitirilebildiğini kontrol etmek için Dene’ye bas.</p>',
  )
}
const actions = {
  ...fileActions,
  close: () => dialog.close(),
  open: () => list(),
  save: async () => {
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
        (meta.published ? button('reset', 'Yayını geri al', 'history', 'bad') : '') +
        '</div>',
    ),
  history: async () => {
    await save()
    historyPanel()
  },
  publish: async () => {
    if (validate(level).length) return issues()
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
    copy()
    paste()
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
    if (!id || !level || gesture) return
    if (Object.hasOwn(actions, id)) return await actions[id]()
    const [, what, n] = id.match(/^([a-z]+)(\d+)$/) || []
    const index = Number(n)
    if (what === 'slot') await open(index)
    if (what === 'source') {
      const data = await api('slot/' + index)
      replace(data.draft || data.published || data.original, 'Bölüm ' + index + ' kopyalansın mı?')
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
$('#inspector').addEventListener('change', (e) => {
  const el = e.target,
    key = el.dataset.field
  if (!key) return
  const target = primary()?.o ?? level
  edit(() => {
    if (key === 'name' || key === 'hint') {
      target[key] = el.value
      return
    }
    let v = Number(el.value)
    if (el.type === 'number') v = clamp(v, Number(el.min), Number(el.max))
    if (key === 'limit') v = (v * Math.PI) / 180
    if (key === '0' || key === '1') target.centers[Number(key)] = v
    else target[key] = v
  })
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
  if (!level || dialog.open || gesture) return
  if (e.target.matches('input,textarea,select')) {
    if (e.code === 'Escape' || (e.code === 'Enter' && !e.target.matches('textarea'))) e.target.blur()
    return
  }
  const code = e.code
  if (game) {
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
  if (cmd && ['KeyC', 'KeyV', 'KeyX'].includes(code)) {
    e.preventDefault()
    if (code !== 'KeyV') copy()
    if (code === 'KeyX') act('remove')
    if (code === 'KeyV') paste()
    return
  }
  const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code]
  if (delta && selection.length) {
    e.preventDefault()
    edit(() => move(selection, ...delta.map((v) => v * (e.shiftKey ? 10 : 1))))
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
          Minus: 'less',
          Equal: 'more',
          Tab: 'focus',
        }
  )[code]
  if (action) {
    e.preventDefault()
    act(action)
  }
})
document.addEventListener('keyup', (e) => {
  if (e.code === 'Space') space = false
  if (game) {
    held.delete(e.code)
    keys()
  }
})
window.addEventListener('blur', () => {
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
  if (document.hidden && dirty) save().catch((e) => toast(e.message))
})
for (const b of all('[data-icon]')) {
  b.innerHTML = icon(b.dataset.icon) + b.innerHTML
  b.title ||= b.textContent
  b.setAttribute('aria-label', b.title)
}
if (small()) body.classList.add('hideRight')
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
