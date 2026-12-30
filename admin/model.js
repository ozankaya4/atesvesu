// Only these fields are allowed to cross the boundary into a running room.
export const collections = [
  'floors',
  'slopes',
  'ramps',
  'pools',
  'lifts',
  'platforms',
  'swings',
  'fans',
  'seesaws',
  'pulleys',
  'gates',
  'pads',
  'crates',
  'balls',
  'exits',
  'gems',
  'spawns',
]
// The same depth as in public/machines.js. The two modules have no import path in common.
export const platformDepth = 22
export const ballRadius = 16
export const gateLength = 138
// Half the thickness of a gate. One that turns is as thick as a platform.
export const gateHalf = (gate) => (gate.turns ? platformDepth / 2 : 16)
export const channels = 8
const max = {
  floors: 160,
  slopes: 32,
  ramps: 120,
  pools: 40,
  lifts: 20,
  platforms: 12,
  swings: 12,
  fans: 12,
  seesaws: 12,
  pulleys: 8,
  gates: 24,
  pads: 36,
  crates: 16,
  balls: 12,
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
export const travelLimit = ({ sideways }) => (sideways ? 1180 : 600)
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
      offset: num(o.offset ?? 0, -500, 500),
      // Only scales with a ratchet carry the field, so older drafts stay as they were.
      ...(o.ratchet === true ? { ratchet: true } : {}),
    }
  }
  if (key === 'swings')
    return {
      top,
      center: num(o.center),
      width: num(o.width, 60, 400),
      drop: num(o.drop, 40, 500),
      start: num(o.start ?? 0, -0.62, 0.62),
      // Only swings that must not turn over carry the field, so older drafts stay as they were.
      ...(o.limit ? { limit: num(o.limit, 0, 0.65) } : {}),
    }
  if (key === 'seesaws') {
    const plank = {
      top,
      center: num(o.center),
      width: num(o.width, 70, 1180),
      limit: num(o.limit, 0.025, 0.65),
    }
    // Only planks that start tilted or have a heavy end carry these fields, so older drafts stay as they were.
    if (o.start) plank.start = num(o.start, -0.65, 0.65)
    if (o.bias) plank.bias = num(o.bias, -600, 600)
    return plank
  }
  const pos = { left: num(o.left), top }
  if (key === 'spawns') return { ...pos, face: o.face === -1 ? -1 : 1 }
  if (key === 'crates') {
    // Only a crate that returns to its hatch or a heavy one carries these fields, so older drafts stay as they were.
    if (o.channel !== undefined) {
      check(Number.isInteger(o.channel))
      pos.channel = num(o.channel, 0, channels - 1)
    }
    if ((o.weight ?? 1) !== 1) pos.weight = num(o.weight, 1, 3)
  }
  if (['exits', 'crates', 'balls'].includes(key)) return pos
  if (key === 'gates' || key === 'pads') {
    check(Number.isInteger(o.channel))
    const signal = { ...pos, channel: num(o.channel, 0, channels - 1) }
    if (key === 'gates') {
      if ((o.length ?? gateLength) !== gateLength) signal.length = num(o.length, 40, gateLength)
      // Only a gate that closes the space above or below its doorway, turns or slides carries a field,
      // so older drafts stay as they were.
      if (o.rises === true) signal.rises = true
      else if (o.sinks === true) signal.sinks = true
      else if (o.turns === true) {
        signal.turns = true
        if (o.slant) signal.slant = num(o.slant, 0, 12)
      } else if (o.slides) signal.slides = num(o.slides, -1180, 1180)
      return signal
    }
    return { ...signal, lever: o.lever === true, rest: o.lever === true ? (o.rest === -1 ? -1 : 1) : 0 }
  }
  if (key === 'pools' || key === 'gems') {
    check([0, 1, 2].includes(o.role))
    pos.role = o.role
    if (key === 'gems') return pos
  }
  pos.width = num(o.width, key === 'floors' ? 10 : 20)
  if (key === 'fans') {
    pos.reach = num(o.reach, 40, 640)
    // Only fans in a wall and switched fans carry these fields, so older drafts stay as they were.
    if (o.facing !== undefined) {
      check(o.facing === 1 || o.facing === -1)
      pos.facing = o.facing
    }
    if (o.channel !== undefined) {
      check(Number.isInteger(o.channel))
      pos.channel = num(o.channel, 0, channels - 1)
      pos.running = o.running !== false
    } else if (o.tint !== undefined) {
      // The colour of a hub that no switch belongs to.
      check(Number.isInteger(o.tint))
      pos.tint = num(o.tint, 0, channels - 1)
    }
  }
  if (key === 'floors') pos.depth = num(o.depth, 8, 680)
  if (key === 'slopes' || key === 'ramps') pos.end = num(o.end, 0, 680)
  if (key === 'ramps') pos.ceiling = o.ceiling === true
  if (key === 'platforms') {
    check(Number.isInteger(o.channel))
    pos.channel = num(o.channel, 0, channels - 1)
    // Only sliding platforms carry the field, so older drafts stay as they were.
    if (o.sideways === true) pos.sideways = true
    if (o.pool !== undefined) {
      check([0, 1, 2].includes(o.pool))
      if (pos.sideways) pos.pool = o.pool
    }
    if (o.held === true) pos.held = true
    const reach = travelLimit(pos)
    pos.travel = num(o.travel, -reach, reach)
  }
  return pos
}
export function normalize(src, base) {
  check(src && typeof src === 'object', 'Bölüm dosyası okunamadı.')
  const level = {
    id: base.id,
    kind: base.kind,
    name: label(src.name, 48),
    par: num(src.par, 1, 3600),
    // Only levels with polished stone carry the field, so older drafts stay as they were.
    ...(src.smooth === true ? { smooth: true } : {}),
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
// Whether the body of a character with its feet here would be inside stone.
export function insideStone(level, left, top) {
  const beside = (block) => left > block.left - 12 && left < block.left + block.width + 12
  const overlaps = (upper, lower) => top > upper + 0.01 && top - 45 < lower - 0.01
  return (
    level.floors.some((floor) => beside(floor) && overlaps(floor.top, floor.top + floor.depth)) ||
    (level.platforms || []).some((deck) => beside(deck) && overlaps(deck.top, deck.top + platformDepth)) ||
    (level.ramps || []).some((ramp) => {
      const height = (position) => {
        const share = Math.max(0, Math.min(1, (position - ramp.left) / ramp.width))
        return ramp.top + (ramp.end - ramp.top) * share
      }
      if (!beside(ramp)) return false
      if (ramp.ceiling)
        return overlaps(Math.min(ramp.top, ramp.end), Math.max(height(left - 12), height(left + 12)))
      return overlaps(height(left), Math.max(ramp.top, ramp.end))
    })
  )
}

// A ball may dip into a slope by the few pixels that its round underside leaves free.
export function ballInStone(level, left, top) {
  const middle = top - ballRadius
  const inside = ballRadius - 6
  const within = (block, across) => across > block.left && across < block.left + block.width
  const solid = (across, down) =>
    level.floors.some(
      (floor) => within(floor, across) && down > floor.top && down < floor.top + floor.depth,
    ) ||
    (level.platforms || []).some(
      (deck) => within(deck, across) && down > deck.top && down < deck.top + platformDepth,
    ) ||
    (level.ramps || []).some((ramp) => {
      if (!within(ramp, across)) return false
      const surface = ramp.top + ((ramp.end - ramp.top) * (across - ramp.left)) / ramp.width
      return ramp.ceiling
        ? down > Math.min(ramp.top, ramp.end) && down < surface
        : down > surface && down < Math.max(ramp.top, ramp.end)
    })
  if (solid(left, middle)) return true
  return Array.from({ length: 8 }, (item, index) => (index * Math.PI) / 4).some((angle) =>
    solid(left + inside * Math.cos(angle), middle + inside * Math.sin(angle)),
  )
}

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
      if ((x + w > 1200.001 && !obj.facing) || y + obj.depth > 686.001)
        add('Nesne alanın dışına taşıyor.', obj)
      if (key === 'pulleys') {
        const [a, b] = obj.centers
        if (
          a - w / 2 < 0 ||
          b + w / 2 > 1200 ||
          b - a < w ||
          obj.axle < 24 ||
          obj.axle + 40 > Math.min(y, y + obj.offset) - obj.travel ||
          Math.max(y, y + obj.offset) + obj.travel > 660 ||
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
      if (key === 'swings') {
        // The bar has to fit both where it starts and where it comes to rest.
        const lean = Math.abs(obj.start)
        const side = obj.drop * Math.sin(lean) + w / 2
        if (obj.center < side || obj.center + side > 1200 || y < 10 || y + obj.drop > 655)
          add('Salıncağın mili ve tahtası alanın içinde kalmalı.', obj)
      }
      if (key === 'slopes' && Math.abs(obj.end - y) > w * 1.5)
        add('Yamaç çok dik. Genişlet veya yükseltiyi azalt.', obj)
      if (key === 'ramps' && Math.abs(obj.end - y) > w * 1.5)
        add('Rampa çok dik. Genişlet veya yükseltiyi azalt.', obj)
      if (key === 'platforms') {
        const [across, down] = obj.sideways ? [obj.travel, 0] : [0, obj.travel]
        // A hatch at the edge of the scene may slide out of it, there is no stone it could go into.
        const [before, after] = [x < 0.01, x + w > 1199.99].map((flush) => (obj.sideways && flush ? w : 0))
        if (
          Math.abs(obj.travel) < 5 ||
          // Out of the way at the ceiling a platform needs no room above it, down where it carries someone it does.
          Math.min(y, y + down) < 0 ||
          Math.max(y, y + down) < 45 ||
          (down < 0 && y + down < 45) ||
          Math.max(y, y + down) + platformDepth > 680 ||
          x + across < -before - 0.001 ||
          x + w + across > 1200.001 + after
        )
          add('Platformun hareketi alanın içinde kalmalı.', obj)
        if (!l.pads.some((p) => p.channel === obj.channel))
          add('Platforma aynı renkte bir kol veya düğme bağla.', obj)
        else if (obj.held && !l.pads.some((p) => p.channel === obj.channel && !p.lever))
          add('Yalnız düğmeyle çalışan platforma aynı renkte bir düğme bağla.', obj)
      }
      if (
        key === 'crates' &&
        obj.channel !== undefined &&
        !(l.platforms || []).some(
          (deck) =>
            deck.channel === obj.channel &&
            Math.abs(deck.top - y) < 0.01 &&
            x >= deck.left &&
            x <= deck.left + deck.width,
        )
      )
        add('Kolla geri dönen kutuyu aynı renkteki bir platformun üstüne koy.', obj)
      if (key === 'balls') {
        if (x < ballRadius || x > 1200 - ballRadius || y < 2 * ballRadius || y > 680)
          add('Top alanın içinde kalmalı.', obj)
        else if (ballInStone(l, x, y)) add('Top taşa gömülü. Bir zeminin üstüne yerleştir.', obj)
      }
      if (key === 'lifts' && y < 151) add('Asansör için üstte 151 piksel bırak.', obj)
      if (key === 'gates' && !l.pads.some((p) => p.channel === obj.channel))
        add('Geçide aynı renkte bir kol veya düğme bağla.', obj)
      if (key === 'gates' && obj.rises && y < 2 * (obj.length ?? gateLength))
        add('Geçit yükselince alanın dışına çıkıyor.', obj)
      if (key === 'gates' && obj.slides) {
        const goal = x + obj.slides
        if (Math.abs(obj.slides) < 5 || Math.min(x, goal) < 16 || Math.max(x, goal) > 1184)
          add('Geçit kayınca alanın içinde kalmalı.', obj)
      }
      if (key === 'gates' && obj.turns && x - gateHalf(obj) + (obj.length ?? gateLength) > 1200)
        add('Geçit dönünce alanın dışına çıkıyor.', obj)
      if (
        key === 'pads' &&
        ![...l.gates, ...(l.platforms || []), ...(l.fans || [])].some(
          (target) => target.channel === obj.channel,
        )
      )
        add('Bu anahtara bağlı bir geçit, platform veya fan yok.', obj)
      if (key === 'fans') {
        if (obj.channel !== undefined && !l.pads.some((p) => p.channel === obj.channel))
          add('Fana aynı renkte bir kol veya düğme bağla.', obj)
        // The back of a fan in a wall sits in stone over its whole opening.
        const backed = (down) =>
          (x <= 0.01 && obj.facing > 0) ||
          (x >= 1199.99 && obj.facing < 0) ||
          l.floors.some(
            (floor) =>
              down > floor.top &&
              down < floor.top + floor.depth &&
              Math.abs((obj.facing > 0 ? floor.left + floor.width : floor.left) - x) < 0.01,
          )
        if (obj.facing && (y + w > 680 || ![y + 1, y + w / 2, y + w - 1].every(backed)))
          add('Yan fanı bir duvarın yüzüne oturt.', obj)
      }
      if (key === 'pads' && obj.lever) {
        // Room for pushing the handle over from its tip and for climbing across it.
        const [from, to] = obj.rest > 0 ? [x - 14, x + 40] : [x - 40, x + 14]
        const inTheWay = (left, right, top, bottom) =>
          left < to && right > from && top < y - 0.01 && bottom > y - 80
        if (
          l.gates.some((gate) =>
            [0, gate.slides || 0].some((shift) =>
              inTheWay(
                gate.left + shift - gateHalf(gate),
                gate.left + shift + gateHalf(gate),
                gate.top - (gate.length ?? gateLength),
                gate.top,
              ),
            ),
          ) ||
          (l.platforms || []).some((deck) =>
            inTheWay(deck.left, deck.left + deck.width, deck.top, deck.top + platformDepth),
          )
        )
          warn('Kolun ucu bir geçide veya platforma çok yakın, itmek için yer kalmıyor.', obj)
      }
      const floorAt = (px) =>
        l.floors.some(
          (f) => Math.abs(f.top - y) < 0.01 && px >= f.left - 0.01 && px <= f.left + f.width + 0.01,
        )
      const hung =
        key === 'gates' &&
        l.floors.some(
          (f) =>
            (Math.abs(f.left + f.width - x + gateHalf(obj)) < 0.01 ||
              Math.abs(f.left - x - gateHalf(obj)) < 0.01) &&
            f.top < y &&
            f.top + f.depth > y - (obj.length ?? gateLength),
        )
      // One that sinks may stand over its own slot between two pieces of floor, or over a pit beside one.
      const slotted =
        key === 'gates' && obj.sinks && [-1, 1].some((side) => floorAt(x + side * gateHalf(obj)))
      if (
        !slotted &&
        !(hung && (obj.length ?? gateLength) < gateLength) &&
        !(key === 'fans' && obj.facing) &&
        ['pools', 'pads', 'gates', 'fans'].includes(key) &&
        (!floorAt(x) || (['pools', 'fans'].includes(key) && (!floorAt(x + w) || !floorAt(x + w / 2))))
      )
        add('Nesneyi zeminin üst kenarına oturt.', obj)
      if (['exits', 'spawns'].includes(key)) {
        if (!floorAt(x)) add('Başlangıç ve çıkışları sabit zemine yerleştir.', obj)
        if (x < 16 || x > 1184 || y < 45 || insideStone(l, x, y)) add('Karakter için boşluk bırak.', obj)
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
