import { ballRadius, collections, gateLength, platformDepth } from './model.js'
export const palette = [
  ['floors', 'Zemin', { width: 180, depth: 30 }],
  ['slopes', 'Yamaç', { width: 140, end: 90 }],
  ['crates', 'Kutu', {}],
  ...['Lav', 'Su', 'Zehir'].map((name, role) => ['pools', name, { width: 100, role }]),
  ['pads', 'Kol', { lever: true, channel: 0, rest: -1 }],
  ['pads', 'Düğme', { lever: false, channel: 0, rest: 0 }],
  ['gates', 'Geçit', { channel: 0 }],
  ['lifts', 'Asansör', { width: 130 }],
  ['seesaws', 'Tahterevalli', { width: 310, limit: 0.275 }],
  ['pulleys', 'Terazi', { width: 130, travel: 100, start: 0 }],
  ...['Yakut', 'Safir', 'Elmas'].map((name, role) => ['gems', name, { role }]),
  ['spawns', 'Ateş', { face: 1 }, 0],
  ['spawns', 'Su', { face: 1 }, 1],
  ['exits', 'Ateş kapısı', {}, 0],
  ['exits', 'Su kapısı', {}, 1],
  ['ramps', 'Rampa', { width: 80, end: 60, ceiling: false }],
  ['ramps', 'Tavan rampası', { width: 80, end: 60, ceiling: true }],
  ['platforms', 'Platform', { width: 130, travel: 78, channel: 0 }],
  ['swings', 'Salıncak', { width: 115, drop: 110, start: 0 }],
  ['fans', 'Fan', { width: 104, reach: 240 }],
  ['balls', 'Top', {}],
  ['fans', 'Yan fan', { width: 100, reach: 300, facing: 1 }],
]
export const sloped = (k) => k === 'slopes' || k === 'ramps'
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
export function entries(level) {
  return collections.flatMap((k) => level[k].map((o, i) => ({ k, i, o })))
}
// Both ends and the middle of a swing's bar where the level begins. The bar hangs level.
function swingEnds({ center, top, width, drop, start }) {
  const sine = Math.sin(start)
  const cosine = Math.cos(start)
  const at = (across) => [center + drop * sine + across, top + drop * cosine]
  return [at(-width / 2), at(width / 2), at(0)]
}
export const locked = (k) => k === 'exits' || k === 'spawns'
export function type({ k, o, i }) {
  return palette.findIndex(
    ([key, , base, n]) =>
      k === key &&
      (n === undefined || n === i) &&
      base.role === o.role &&
      base.lever === o.lever &&
      (k !== 'fans' || !base.facing === !o.facing) &&
      base.ceiling === o.ceiling,
  )
}
// How far the right end of a plank hangs below its pivot at the start.
const plankDrop = ({ width, limit, start = 0 }) =>
  (Math.tan(Math.max(-limit, Math.min(limit, start))) * width) / 2
export function bounds({ k, o }) {
  const { left: x, top: y, width: w } = o
  switch (k) {
    case 'floors':
      return [x, y, w, o.depth]
    case 'slopes':
      return [x, Math.min(y, o.end), w, Math.abs(o.end - y) + 18]
    case 'ramps':
      return [x, Math.min(y, o.end), w, Math.abs(o.end - y)]
    case 'platforms':
      return [x, y, w, platformDepth]
    case 'crates':
      return [x - 23, y - 46, 46, 46]
    case 'balls':
      return [x - ballRadius, y - 2 * ballRadius, 2 * ballRadius, 2 * ballRadius]
    case 'pads':
      return o.lever ? [x - 37, y - 47, 74, 50] : [x - 38, y - 19, 76, 21]
    case 'gates':
      return [x - 23, y - (o.length ?? gateLength) - 13, 46, (o.length ?? gateLength) + 13]
    case 'lifts':
      return [x, y - 151, w, 170]
    case 'seesaws': {
      const drop = Math.abs(plankDrop(o))
      return [o.center - w / 2, y - 6 - drop, w, 32 + 2 * drop]
    }
    case 'swings': {
      const ends = swingEnds(o)
      const left = Math.min(ends[0][0], o.center - 14)
      const upper = Math.min(ends[0][1], ends[1][1], y - 14)
      return [
        left,
        upper,
        Math.max(ends[1][0], o.center + 14) - left,
        Math.max(ends[0][1], ends[1][1]) + 20 - upper,
      ]
    }
    case 'fans':
      if (o.facing) return [o.facing > 0 ? x - 34 : x - 6, y, 40, w]
      return [x, y - 12, w, 28]
    case 'pulleys':
      return [
        o.centers[0] - w / 2,
        o.axle - 27,
        o.centers[1] - o.centers[0] + w,
        Math.max(y + o.start, y + o.offset - o.start) - o.axle + 48,
      ]
    case 'pools':
      return [x, y - 8, w, 26]
    case 'gems':
      return [x - 15, y - 16, 30, 32]
    case 'spawns':
      return [x - 32, y - 58, 64, 60]
    case 'exits':
      return [x - 30, y - 83, 60, 83]
  }
}
export function hits(level, x, y, tol) {
  return entries(level)
    .reverse()
    .filter((e) => {
      const { k, o } = e,
        [l, t, w, h] = bounds(e)
      if (x < l - tol || x > l + w + tol || y < t - tol || y > t + h + tol) return false
      if (k === 'pulleys')
        return (
          y < o.axle + 30 ||
          o.centers.some(
            (c, i) =>
              Math.abs(x - c) < (y > o.top + (i ? o.offset - o.start : o.start) - 75 ? o.width / 2 : 15),
          )
        )
      // Between the wheel and the bar only the chain itself can be picked.
      if (k === 'swings') {
        const sine = Math.sin(o.start)
        const cosine = Math.cos(o.start)
        const across = Math.abs((x - o.center) * cosine - (y - o.top) * sine)
        const down = (x - o.center) * sine + (y - o.top) * cosine
        const below = y - o.top - o.drop * cosine
        return (
          (across < 12 + tol && down > -14 - tol && down <= o.drop + tol) ||
          (Math.abs(x - o.center - o.drop * sine) <= o.width / 2 + tol &&
            below > -10 - tol &&
            below <= 20 + tol)
        )
      }
      if (k === 'ramps') {
        const surface = o.top + ((o.end - o.top) * (x - l)) / w
        return o.ceiling ? y < surface + 6 + tol : y > surface - 6 - tol
      }
      if (k === 'slopes') return Math.abs(y - o.top - ((o.end - o.top) * (x - l)) / w - 8) < 20 + tol
      return true
    })
}
export function handles({ k, o }) {
  const { left: x, top: y, width: w } = o
  if (sloped(k))
    return [
      [x, y, 'a'],
      [x + w, o.end, 'b'],
    ]
  if (k === 'pulleys')
    return [
      [o.centers[0], y + o.start, 'plate0'],
      [o.centers[1], y + o.offset - o.start, 'plate1'],
      [o.centers[0] + 23, o.axle, 'axle'],
    ]
  if (k === 'swings') {
    const [first, last, middle] = swingEnds(o)
    return [
      [...first, 'l'],
      [...last, 'r'],
      [...middle, 'bar'],
    ]
  }
  if (k === 'seesaws')
    return [
      [o.center - w / 2, y - plankDrop(o), 'l'],
      [o.center + w / 2, y + plankDrop(o), 'r'],
    ]
  if (k === 'gates') return [[x, y - (o.length ?? gateLength), 'length']]
  if (k === 'fans' && o.facing)
    return [
      [x, y, 'upper'],
      [x, y + w, 'lower'],
      [x + o.facing * o.reach, y + w / 2, 'air'],
    ]
  if (!w) return []
  const mid = y + (o.depth || 16) / 2
  const h = [
    [x, mid, 'l'],
    [x + w, mid, 'r'],
  ]
  if (k === 'fans') h.push([x + w / 2, y - o.reach, 'air'])
  if (k === 'platforms')
    h.push(
      o.sideways
        ? [x + o.travel + (o.travel > 0 ? w : 0), y + platformDepth, 'goal']
        : [x + w / 2, y + o.travel + platformDepth / 2, 'goal'],
    )
  if (k === 'floors')
    h.push(
      [x + w / 2, y, 't'],
      [x + w / 2, y + o.depth, 'd'],
      [x + w, y + o.depth, 'rd'],
      [x, y, 'lt'],
      [x + w, y, 'rt'],
      [x, y + o.depth, 'ld'],
    )
  return h
}
// Keep the goal of a platform inside the scene.
export function fitTravel({ left, top, width, sideways }, travel) {
  return sideways
    ? clamp(travel, -left, 1200 - width - left)
    : clamp(travel, Math.max(-600, Math.min(0, 45 - top)), Math.min(600, 680 - platformDepth - top))
}
export function resize(entry, src, key, x, y) {
  const { k, o } = entry
  Object.assign(o, structuredClone(src))
  x = clamp(x, 0, 1200)
  y = clamp(y, 0, 680)
  if (key === 'goal') {
    // The front edge of a sliding platform follows the pointer on either side.
    const right = x - o.left - o.width
    const across = x > o.left + o.width / 2 ? Math.max(5, right) : Math.min(-5, x - o.left)
    o.travel = fitTravel(o, Math.round(o.sideways ? across : y - platformDepth / 2 - o.top))
  } else if (key === 'length') o.length = clamp(Math.round(o.top - y), 40, gateLength)
  else if (key === 'upper') {
    o.top = clamp(y, 0, src.top + src.width - 20)
    o.width = src.top + src.width - o.top
  } else if (key === 'lower') o.width = clamp(y - o.top, 20, 680 - o.top)
  else if (key === 'air' && o.facing) o.reach = clamp(Math.round((x - o.left) * o.facing), 40, 640)
  else if (key === 'air') o.reach = clamp(Math.round(o.top - y), 40, Math.max(40, Math.min(640, o.top)))
  else if (k === 'swings') {
    const sine = Math.sin(o.start)
    const cosine = Math.cos(o.start)
    const across = Math.abs(x - o.center - o.drop * sine)
    const down = (x - o.center) * sine + (y - o.top) * cosine
    if (key === 'bar') o.drop = clamp(Math.round(down), 40, Math.max(40, Math.min(500, 655 - o.top)))
    else o.width = clamp(across * 2, 60, Math.min(400, 2 * o.center, 2 * (1200 - o.center)))
  } else if (key === 'axle')
    o.axle = clamp(y, 24, Math.max(24, o.top + Math.min(0, o.offset || 0) - o.travel - 100))
  else if (key.startsWith('plate')) {
    const side = Number(key.at(-1))
    o.centers[side] = side
      ? clamp(x, o.centers[0] + o.width, 1200 - o.width / 2)
      : clamp(x, o.width / 2, o.centers[1] - o.width)
    o.start = clamp(side ? o.top + o.offset - y : y - o.top, -o.travel, o.travel)
  } else if (o.center !== undefined)
    o.width = clamp(Math.abs(o.center - x) * 2, 70, Math.min(1180, 2 * o.center, 2 * (1200 - o.center)))
  else {
    const min = k === 'floors' ? 10 : 20
    if (key.includes('l') || key === 'a') {
      o.left = clamp(x, 0, src.left + src.width - min)
      o.width = src.left + src.width - o.left
    }
    if (key.includes('r') || key === 'b') o.width = clamp(x - o.left, min, 1200 - o.left)
    if (key.includes('d')) o.depth = clamp(y - o.top, 8, 680 - o.top)
    if (key.includes('t')) {
      o.top = clamp(y, 0, src.top + src.depth - 8)
      o.depth = src.top + src.depth - o.top
    }
    if (key === 'a') o.top = y
    if (key === 'b') o.end = y
  }
}
export function create(index, x, y) {
  const [k, , base, i] = palette[index]
  const o = { ...base, top: y, left: x }
  if (k === 'pulleys') {
    delete o.left
    x = clamp(x, 235, 965)
    o.centers = [x - 170, x + 170]
    o.top = clamp(y, 240, 555)
    o.axle = o.top - 210
    o.offset = 0
  } else if (k === 'swings') {
    delete o.left
    o.center = clamp(x, o.width / 2, 1200 - o.width / 2)
    o.top = clamp(y - o.drop, 14, 655 - o.drop)
  } else if (k === 'seesaws') {
    delete o.left
    o.center = clamp(x, 155, 1045)
  } else if (o.facing && o.width) {
    o.top = clamp(y - o.width / 2, 0, 680 - o.width)
  } else if (o.width) {
    o.left = clamp(x - o.width / 2, 0, 1200 - o.width)
    if (sloped(k)) {
      o.top = clamp(y - base.end / 2, 0, 680 - base.end)
      o.end = o.top + base.end
    }
  }
  return { k, o, i }
}
// The casing of a fan in a wall sits inside the stone, so only its mouth has to stay in the scene.
const footprint = (entry) => {
  const { k, o } = entry
  return k === 'fans' && o.facing ? [o.left, o.top, 0, o.width] : bounds(entry)
}
export function move(items, dx, dy) {
  if (!items.length) return
  for (const e of items) {
    const [x, y, w, h] = footprint(e)
    dx = clamp(dx, Math.min(0, -x), Math.max(0, 1200 - x - w))
    dy = clamp(dy, Math.min(0, -y), Math.max(0, 680 - y - h))
  }
  for (const { o } of items) {
    o.top += dy
    if (o.end !== undefined) o.end += dy
    if (o.centers) {
      o.centers = o.centers.map((x) => x + dx)
      o.axle += dy
    } else if (o.center !== undefined) o.center += dx
    else o.left += dx
  }
}
export function offsetCopies(items) {
  const rectangles = items.map(footprint)
  function offset(axis, limit) {
    const roomBefore = Math.min(...rectangles.map((rect) => rect[axis]))
    const roomAfter = Math.min(...rectangles.map((rect) => limit - rect[axis] - rect[axis + 2]))
    if (roomAfter >= 20 || roomAfter >= roomBefore) return clamp(roomAfter, 0, 20)
    return -clamp(roomBefore, 0, 20)
  }
  move(items, offset(0, 1200), offset(1, 680))
}

export function placement(level, index, left, top, step, range) {
  const item = create(index, left, top)
  if (step) {
    const [edge, upper, width, height] = footprint(item)
    const align = (position, maximum) =>
      clamp(Math.round(position / step), 0, Math.floor(maximum / step)) * step
    move([item], align(edge, 1200 - width) - edge, align(upper, 680 - height) - upper)
  }
  if (range) magnet(level, [item], range)
  return item
}

// Align feet, pressure switches and water to actual surfaces, including fractional tile edges.
export function magnet(level, group, range) {
  const item = group[0]
  const { k, o } = item
  const [x, , w] = bounds(item)
  let dx = 0,
    dy = 0,
    bestX = range,
    bestY = range
  function fitX(delta) {
    if (Math.abs(delta) < bestX) {
      bestX = Math.abs(delta)
      dx = delta
    }
  }
  function fitY(delta, distance = Math.abs(delta)) {
    if (distance < bestY) {
      bestY = distance
      dy = delta
    }
  }
  for (const f of [...level.floors, ...level.lifts]) {
    if (group.some((t) => t.o === f)) continue
    const l = f.left,
      r = l + f.width
    if (['floors', 'pools', 'slopes', 'ramps', 'lifts', 'platforms', 'fans'].includes(k) && !o.facing)
      for (const a of [l, r]) {
        fitX(a - x)
        fitX(a - x - w)
      }
    // The mouth of a fan in a wall lies in the face of the stone.
    if (k === 'fans' && o.facing) {
      if (o.top < f.top + f.depth && o.top + o.width > f.top) fitX((o.facing > 0 ? r : l) - o.left)
      continue
    }
    if (x + w >= l - range && x <= r + range) {
      if (k === 'gems') {
        const bottom = o.top + 16
        // A drop on the surface and one just above it should both rest on the lower facet.
        fitY(f.top - bottom, Math.min(Math.abs(f.top - bottom), Math.abs(f.top - o.top)))
      } else if (o.ceiling) {
        // A sloped ceiling hangs from the underside of a slab.
        if (f.depth) fitY(f.top + f.depth - Math.min(o.top, o.end))
        continue
      } else fitY(f.top - o.top)
      if (sloped(k) && o.left + o.width >= l - range && o.left + o.width <= r + range) fitY(f.top - o.end)
      if (k === 'floors') fitY(f.top - o.depth - o.top)
    }
  }
  move(group, dx, dy)
}
