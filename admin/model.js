// Only these fields are allowed to cross the boundary into a running room.
export const collections = [
  'floors',
  'slopes',
  'ramps',
  'pools',
  'lifts',
  'platforms',
  'seesaws',
  'pulleys',
  'gates',
  'pads',
  'crates',
  'exits',
  'gems',
  'spawns',
]
// The same depth as in public/machines.js. The two modules have no import path in common.
export const platformDepth = 22
const max = {
  floors: 160,
  slopes: 32,
  ramps: 60,
  pools: 40,
  lifts: 20,
  platforms: 12,
  seesaws: 12,
  pulleys: 8,
  gates: 24,
  pads: 36,
  crates: 16,
  exits: 2,
  spawns: 2,
  gems: 30,
}
function check(condition, message = 'Geçersiz nesne değeri.') {
  if (!condition) throw new Error(message)
}
function num(v, min = 0, max = 1200) {
  check(Number.isFinite(v) && v >= min && v <= max)
  return v
}
function label(v, max) {
  check(
    typeof v === 'string' && v.length <= max && !/[<>\u0000-\u001f]/.test(v),
    'Metni ve uzunluğunu kontrol et.',
  )
  return v
}
function clean(key, o) {
  check(o && typeof o === 'object' && !Array.isArray(o), 'Bölüm dosyasında eksik veya bozuk nesne var.')
  const top = num(o.top, 0, 680)
  if (key === 'pulleys') {
    check(Array.isArray(o.centers) && o.centers.length === 2)
    return {
      top,
      centers: o.centers.map((n) => num(n)),
      width: num(o.width, 70, 560),
      travel: num(o.travel, 5, 310),
      start: num(o.start ?? 0, -310, 310),
      axle: num(o.axle, 0, 680),
    }
  }
  if (key === 'seesaws')
    return { top, center: num(o.center), width: num(o.width, 70, 1180), limit: num(o.limit, 0.025, 0.65) }
  const pos = { left: num(o.left), top }
  if (key === 'spawns') return { ...pos, face: o.face === -1 ? -1 : 1 }
  if (key === 'exits' || key === 'crates') return pos
  if (key === 'gates' || key === 'pads') {
    check(Number.isInteger(o.channel))
    const signal = { ...pos, channel: num(o.channel, 0, 3) }
    return key === 'gates'
      ? signal
      : { ...signal, lever: o.lever === true, rest: o.lever === true ? (o.rest === -1 ? -1 : 1) : 0 }
  }
  if (key === 'pools' || key === 'gems') {
    check([0, 1, 2].includes(o.role))
    pos.role = o.role
    if (key === 'gems') return pos
  }
  pos.width = num(o.width, key === 'floors' ? 10 : 20)
  if (key === 'floors') pos.depth = num(o.depth, 8, 680)
  if (key === 'slopes' || key === 'ramps') pos.end = num(o.end, 0, 680)
  if (key === 'ramps') pos.ceiling = o.ceiling === true
  if (key === 'platforms') {
    check(Number.isInteger(o.channel))
    pos.channel = num(o.channel, 0, 3)
    pos.travel = num(o.travel, -600, 600)
  }
  return pos
}
export function normalize(src, base) {
  check(src && typeof src === 'object', 'Bölüm dosyası okunamadı.')
  const level = {
    id: base.id,
    kind: base.kind,
    name: label(src.name, 48),
    hint: label(src.hint, 200),
    par: num(src.par, 1, 3600),
  }
  check(Number.isInteger(level.par))
  for (const key of collections) {
    const items = src[key] ?? []
    check(
      Array.isArray(items) && items.length <= max[key],
      key === 'gems' ? 'En fazla 30 taş yerleştirebilirsin.' : 'Nesne sayısı sınırı aşıldı.',
    )
    if (key === 'spawns' || key === 'exits') check(items.length === 2, 'İki başlangıç ve iki kapı gerekli.')
    level[key] = items.map((o) => clean(key, o))
  }
  return level
}
export const blocksPublishing = (issue) => issue.severity !== 'warning'
export function validate(l) {
  const issues = []
  const add = (message, item) => issues.push({ message, item })
  const warn = (message, item) => issues.push({ message, item, severity: 'warning' })
  for (const key of collections) {
    const seen = new Set()
    for (const item of l[key] || []) {
      const signature = JSON.stringify(item, Object.keys(item).sort())
      if (seen.has(signature)) warn('Aynı konumda bir kopya nesne var.', item)
      seen.add(signature)
    }
  }
  for (const gem of l.gems) {
    if (
      l.floors.some(
        (floor) =>
          gem.left >= floor.left &&
          gem.left <= floor.left + floor.width &&
          gem.top + 16 > floor.top &&
          gem.top - 16 < floor.top + floor.depth,
      )
    )
      warn('Taş zemine gömülü. Alt kenarı zemine hizala.', gem)
  }
  if (!l.name.trim()) add('Bölüme bir ad ver.')
  if (l.kind !== 'gem')
    for (const gem of l.gems)
      if (gem.role === 2) warn('Beyaz elmas alınmadan bölüm bitmez. İpucunda belirt.', gem)
  if (l.kind === 'gem' && !l.gems.some((g) => g.role === 2)) add('Bu bölüm için beyaz elmas gerekli.')
  for (const key of collections)
    for (const obj of l[key] || []) {
      const { left: x, top: y, width: w } = obj
      if (x + w > 1200.001 || y + obj.depth > 686.001) add('Nesne alanın dışına taşıyor.', obj)
      if (key === 'pulleys') {
        const [a, b] = obj.centers
        if (
          a - w / 2 < 0 ||
          b + w / 2 > 1200 ||
          b - a < w ||
          obj.axle < 24 ||
          obj.axle + 100 > y - obj.travel ||
          y + obj.travel > 660 ||
          Math.abs(obj.start) > obj.travel
        )
          add('Terazinin kefelerini, milini ve hareket sınırını ayarla.', obj)
      }
      if (
        key === 'seesaws' &&
        (obj.center < w / 2 ||
          obj.center + w / 2 > 1200 ||
          (Math.tan(obj.limit) * w) / 2 > Math.min(y, 660 - y))
      )
        add('Tahterevalli dönerken alanın dışına çıkıyor.', obj)
      if (key === 'slopes' && Math.abs(obj.end - y) > w * 1.5)
        add('Yamaç çok dik. Genişlet veya yükseltiyi azalt.', obj)
      if (key === 'ramps' && Math.abs(obj.end - y) > w * 1.5)
        add('Rampa çok dik. Genişlet veya yükseltiyi azalt.', obj)
      if (key === 'platforms') {
        const goal = y + obj.travel
        if (Math.abs(obj.travel) < 5 || Math.min(y, goal) < 45 || Math.max(y, goal) + platformDepth > 680)
          add('Platformun hareketi alanın içinde kalmalı.', obj)
        if (!l.pads.some((p) => p.channel === obj.channel))
          add('Platforma aynı renkte bir kol veya düğme bağla.', obj)
      }
      if (key === 'lifts' && y < 151) add('Asansör için üstte 151 piksel bırak.', obj)
      if (key === 'gates' && !l.pads.some((p) => p.channel === obj.channel))
        add('Geçide aynı renkte bir kol veya düğme bağla.', obj)
      if (
        key === 'pads' &&
        ![...l.gates, ...(l.platforms || [])].some((target) => target.channel === obj.channel)
      )
        add('Bu anahtara bağlı bir geçit veya platform yok.', obj)
      const floorAt = (px) =>
        l.floors.some(
          (f) => Math.abs(f.top - y) < 0.01 && px >= f.left - 0.01 && px <= f.left + f.width + 0.01,
        )
      if (
        ['pools', 'pads', 'gates'].includes(key) &&
        (!floorAt(x) || (key === 'pools' && (!floorAt(x + w) || !floorAt(x + w / 2))))
      )
        add('Nesneyi zeminin üst kenarına oturt.', obj)
      if (['exits', 'spawns'].includes(key)) {
        if (!floorAt(x)) add('Başlangıç ve çıkışları sabit zemine yerleştir.', obj)
        if (
          x < 16 ||
          x > 1184 ||
          y < 45 ||
          l.floors.some(
            (f) => x > f.left - 12 && x < f.left + f.width + 12 && y > f.top && y - 45 < f.top + f.depth,
          )
        )
          add('Karakter için boşluk bırak.', obj)
        if (
          l.pools.some(
            (p) => p.top === y && x > p.left && x < p.left + p.width && p.role !== l[key].indexOf(obj),
          )
        )
          add('Karakter burada düşer.', obj)
      }
    }
  return issues
}
