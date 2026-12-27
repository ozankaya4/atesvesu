import { nodes } from './tree.js'

export const width = 1200,
  height = 680
export const rowY = (row) => 642 - 79 * row

// A course is drawn on a 24-column grid, from bottom to top.
// f,s,p = lava, water, poison (centre:width); r,b,d = ruby, sapphire, crystal.
// P = pressure pad, L = lever (l faces the opposite way), G = gate, C = pushable block ending at its pad.
// The digit before @ links mechanisms. * = foothold over a long pool.
function build(id, name, hint, par, draw) {
  const level = {
    id,
    name,
    hint,
    par,
    kind: nodes[id - 1].kind,
    floors: [],
    pools: [],
    gems: [],
    pads: [],
    gates: [],
    lifts: [],
    crates: [],
    spawns: [],
    exits: [],
  }
  function lane(row, start, end, symbols = '', face = 1, depth = 31) {
    const top = rowY(row)
    const scale = (value) => (face > 0 ? value : 24 - value) * 50
    const floor = (from, to, at = top) =>
      level.floors.push({
        left: Math.min(scale(from), scale(to)),
        top: at,
        depth: at === 642 ? 44 : depth,
        width: Math.abs(to - from) * 50,
      })
    floor(start, end)
    for (const symbol of symbols.split(' ').filter(Boolean)) {
      const [location, extent] = symbol.slice(1).split(':')
      const [channel, pos] = location.includes('@') ? location.split('@').map(Number) : [0, Number(location)]
      const size = Number(extent || 2)
      const left = scale(pos)
      const point = { left, top }
      const code = symbol[0]
      if ('fsp'.includes(code))
        level.pools.push({ left: left - size * 25, top, width: size * 50, role: 'fsp'.indexOf(code) })
      else if ('rbd'.includes(code))
        level.gems.push({ left, top: top - (extent ? size : 35), role: 'rbd'.indexOf(code) })
      else if ('PLl'.includes(code))
        level.pads.push({
          ...point,
          channel,
          lever: code !== 'P',
          rest: code === 'P' ? 0 : code === 'L' ? -face : face,
        })
      else if (code === 'G') level.gates.push({ ...point, channel })
      else if (code === 'C') level.crates.push({ ...point, limit: scale(size) })
      else if (code === '*') floor(pos - size * 0.63, pos + size * 0.63, top - 41)
      else if (code === 'A' || code === 'B') level.spawns[code === 'A' ? 0 : 1] = { ...point, face }
      else if (code === 'R' || code === 'S') level.exits[code === 'R' ? 0 : 1] = point
      else throw Error(symbol)
    }
  }
  function step(row, from, to, lift = false, depth = 31) {
    if (lift) level.lifts.push({ left: from * 50, width: (to - from) * 50, top: rowY(row - 1) })
    else lane(row, from, to, '', 1, depth)
  }
  draw(lane, step)
  return level
}

// Turn back at each landing. Offset, direction, lift stops and ledge lengths are per floor.
function climb(name, hint, par, turns, ...rows) {
  return (id) =>
    build(id, name, hint, par, (lane, step) => {
      let direction = turns[0] < 0 ? -1 : 1
      let start = 0
      rows.forEach((symbols, index) => {
        const last = index === rows.length - 1
        const span = last ? 24 : Math.abs(turns[index])
        const edge = 24 - span
        const ledge = last ? 24 : edge + 1
        lane(
          index * 2,
          start,
          ledge,
          (index ? '' : 'A1 B2.45 ') + symbols + (last ? ' R21 S22.9' : ''),
          direction,
        )
        if (!last) {
          const gap = Math.min(span, 3.5)
          const left = direction > 0 ? edge : span - gap
          const lift = !Number.isInteger(span)
          step(
            index * 2 + 1,
            left + (!lift && direction > 0 ? 1 : 0),
            left + gap - (!lift && direction < 0 ? 1 : 0),
            lift,
            79,
          )
          start = span + (lift ? 0.05 : 0.25)
        }
        direction *= -1
      })
    })
}

function parallel(name, hint, par, upper, lower, opposite = false) {
  return (id) =>
    build(id, name, hint, par, (lane) => {
      lane(3, 0, 24, 'A1 ' + upper + ' R22.7')
      lane(0, 0, 24, 'B1 ' + lower + ' S22.7', opposite ? -1 : 1)
    })
}

const pad = 'Biriniz düğmede kalsın, diğeriniz karşıdaki kolu açsın.'
const crate = 'Sandığı itip düğmenin üstünde bırakın.'
const crystal = 'Önce beyaz elmasları alın, sonra iki kapıya da ulaşın.'
const lift = 'Hareketli taşı bekleyin, yükselince üst kata atlayın.'
const race = 'Aynı anda yola çıkın, en iyi sürenizi yakalayın.'
const split = 'Diğer yoldaki geçidi kendi kolunuzla açın.'

const courses = [
  climb(
    'İlk Adım',
    'Kendi renginden geç, diğerinin ve yeşilin üzerinden atla.',
    42,
    [4, 4],
    'f6 r6 s12 b12 p17:1.6',
    'L0@6 r9 G0@12 b16',
    'b7 s10 r13 f16',
  ),
  climb(
    'İki Anahtar',
    pad,
    48,
    [-4, 5, 3],
    's6 b6 f14 r14',
    'P0@6 G0@10 L0@13 p16:1.8',
    'f9:2.2 r9 b15',
    'p10:2 b14 r17',
  ),
  parallel('Yarış Başlıyor', race, 10, 'f5 r5 s10:1.7 p16 r20', 's5 b5 f10:1.7 p16 b20'),
  climb(
    'Yol Ayrımı',
    crate,
    55,
    [3, 4.5, 5],
    'r4 C6:10 P0@10 G0@14 b17',
    's7 b7 f13 r13',
    'p8 P1@12 G1@16 L1@18',
    's9 r13 b17',
  ),
  climb(
    'Dönen Sular',
    lift,
    55,
    [-4.5, 5, 3.5],
    'p6 b9 s12 r17',
    'f8 r8 p14:2.4',
    'P0@6 G0@11 L0@15 b18',
    's8 b8 f16 r16',
  ),
  parallel('Çapraz Koşu', race, 11, 's5 p11:6 *11 r11:85 f18 r18', 'f5 p11:6 *11 b11:85 s18 b18', true),
  (id) =>
    build(id, 'Kayıp İnci', crystal, 40, (lane, step) => {
      lane(0, 0, 24, 'A7 B17 f5 s19 p12:6 *12')
      step(1, 0, 3)
      step(1, 21, 24)
      lane(2, 3.8, 8.4, 'R4.6 L0@6')
      lane(2, 15.6, 20.2, 'S19.4 l1@18')
      lane(3, 8.7, 15.3, 'G1@10 d12 G0@14')
    }),
  parallel('Yankı', split, 22, 'f5 r5 L0@8 G1@13 p17:2.3 r20', 's5 b5 L1@8 G0@13 p17:2.3 b20', true),
  climb(
    'Taş Köprü',
    'Ortadaki taşları kullanarak zehirli gölü geçin.',
    54,
    [3, 3, 4],
    'p10:7 *10 r10:85 b16',
    'P0@5 G0@10 L0@14 p18',
    'p12:7 *12 b12:85',
    'f7 r7 s14 b14',
  ),
  climb('Ay Taşı', crystal, 48, [-5, 4.5, 5], 's6 p12:2.2', 'L1@8 G1@11 f15', 'p11:7 *11 d11:85', 's8 f15'),
  (id) =>
    build(id, 'İkiz Kuleler', pad, 44, (lane, step) => {
      lane(0, 0, 24, 'A1 B2.5 P0@5 G0@10 L0@15 p18')
      step(1, 0, 3)
      step(1, 21, 24)
      lane(2, 3.8, 9.5, 'r4.8 s6.7:1.6')
      lane(2, 14.5, 20.2, 'b19.2 f17.3:1.6')
      step(3, 9.5, 11.5)
      step(3, 12.5, 14.5)
      lane(4, 3, 8.7, 'r6')
      lane(4, 15.3, 21, 'b18')
      step(5, 0, 3)
      step(5, 21, 24)
      lane(6, 3.8, 20.2, 'P1@6 S9 G1@12 R15 l1@18')
    }),
  climb(
    'Ağır Kapı',
    crate,
    54,
    [-4, 3, 4],
    'p5 C8:13 P0@13 G0@17',
    'f8 r8 s15 b15',
    'C6:10 P1@10 G1@14 p18:2.2',
    'b7 p12:2.4 r17',
  ),
  parallel(
    'Karşı Ağırlık',
    'İki sandık da düğmede kalmalı.',
    23,
    'C3:7 P0@7 G1@10 r13 p17:2.5 r20',
    'f4 C7:10 P1@10 G0@13 b15 p19:2.5',
    true,
  ),
  climb(
    'Derin Kuyu',
    crystal,
    55,
    [5.5, 3, 5.5],
    'p6:2.5 s13',
    'P1@8 G1@12 L1@15 d18',
    'f7:2.5 s14:2.5',
    'p12:7.25 *12',
  ),
  parallel('Boşluk', race, 12, 'p6:6 *6 r6:85 p16:7 *16 r16:85', 'p6:7 *6 b6:85 p16:6 *16 b16:85'),
  (id) =>
    build(id, 'Gizli Bahçe', crystal, 42, (lane, step) => {
      lane(0, 0, 24, 'A11 B13 p5.8:2.1 p18.2:2.1')
      step(1, 0, 3, true)
      step(1, 21, 24, true)
      lane(2, 3.1, 9.5, 'L0@4 f7')
      lane(2, 14.5, 20.9, 'l1@20 s17')
      step(3, 9.5, 11.5)
      step(3, 12.5, 14.5)
      lane(4, 3, 8.7, 'R4 G1@6.8 d8')
      lane(4, 15.3, 21, 'G0@17.2 S20')
    }),
  climb(
    'Sarmaşıklar',
    pad,
    53,
    [5, 4, 3],
    'P0@5 G0@9 L0@12 s16 b16',
    'p12:7 *12 r12:85',
    'f7 r7 P1@11 G1@16 L1@19',
    's9 b9 p15:2.5',
  ),
  parallel(
    'Sırayla',
    'Üstteki düğmeyi basılı tutun, alt koldan yolu açın.',
    25,
    's5 r8 P0@10 G1@14 f18 r18',
    'f5 G0@9 L0@12 L1@14 p17:2.4 b20',
  ),
  climb(
    'Kızıl Çark',
    lift,
    60,
    [-3.5, 4.5, 3.5],
    'f6 r6 p11:2.6 s17 b17',
    'p10:6 *10 b10:85 r16',
    'P0@6 G0@10 L0@13 p17:2.4',
    'p8:2.6 f13 r13 s18 b18',
  ),
  climb(
    'Buz Sığınağı',
    crystal,
    58,
    [3, 3.5, 4],
    's6 C9:13 P0@13 G0@17',
    'p7:2.4 f14:2.4',
    'P1@5 G1@9 L1@13 s17',
    'p13:7.25 *13 d13:85',
  ),
  parallel('Ters Akıntı', race, 12, 's4:2.5 p10:2.4 r13 s17:2.7 r20', 'f4:2.5 p10:2.4 b13 f17:2.7 b20', true),
  (id) =>
    build(id, 'Alacakaranlık', crystal, 50, (lane, step) => {
      lane(0, 0, 24, 'A4 B20 f6 s18 p12:5 *12 d12:85')
      step(1, 0, 3)
      step(1, 21, 24)
      lane(2, 3.8, 20.2, 'p6:1.6 L0@8 G1@10 G0@14 l1@16 p18:1.6')
      step(3, 10.5, 13.5, true)
      lane(4, 2, 10.4, 'R3 f7')
      lane(4, 13.6, 22, 'S21 s17')
    }),
  parallel('İkiz Akıntı', race, 13, 'p4 r7 f10:3 p16:7 *16 r16:85', 'p4 b7 s10:3 p16:7 *16 b16:85'),
  climb(
    'Asma Geçit',
    crate,
    56,
    [4, 4, 3.5],
    'p9:7 *9 b9:85 r16',
    'C6:10 P0@10 G0@14 s17',
    's7 b7 f13 r13 p18',
    'C6:11 P1@11 G1@15 b17 r19',
  ),
  parallel(
    'Son Sürat',
    race,
    12,
    'p4:2.6 s9:2.6 r12 p15:2.6 r18 s20',
    'f4 p9:2.6 b12 f15:2.6 b18 p20:2.6',
    true,
  ),
  climb(
    'Karanlık Kristal',
    crystal,
    60,
    [-3.5, 4, 3.5],
    'p6:2.5 P0@10 G0@15 L0@18',
    's7:2.4 f12:2.4 p17:2.4',
    'p12:7.25 *12 d12:109',
    'C6:11 P1@11 G1@15 p18',
  ),
  parallel(
    'Üst Geçit',
    'Alttaki sandığı yerleştirin, üstteki kolu açın.',
    29,
    's5 G0@9 L1@12 p17:6 *17 r17:85',
    'C3:7 P0@7 f11:2.5 G1@15 b17 p20',
    true,
  ),
  climb(
    'Volkanın Kalbi',
    pad,
    60,
    [3.5, 3, 3],
    'p7:2.7 f12 r12 s17 b17',
    'p6.4 P0@10 G0@14 L0@17',
    'C5:9 P1@9 G1@13 p17:2.5',
    'b5 p12:7.25 *12 r12:85',
  ),
  (id) =>
    build(id, 'Gök Kubbe', crystal, 58, (lane, step) => {
      lane(0, 0, 24, 'A1 B23 L0@3 p6:2.4 G1@10 G0@14 p18:2.4 l1@21')
      step(1, 10.5, 13.5, true)
      lane(2, 2.9, 10.4, 'p6:2')
      lane(2, 13.6, 21.1, 'f18:2')
      step(3, 0, 3)
      step(3, 21, 24)
      lane(4, 3.8, 9.5, 'L2@5.7 s7.4:1.4')
      lane(4, 14.5, 20.2, 'l3@18.3 f16.6:1.4')
      step(5, 9.5, 11)
      step(5, 13, 14.5)
      lane(6, 4, 8.7, 'R4.6 d5.65 G3@7')
      lane(6, 15.3, 20, 'G2@17 d18.35 S19.4')
    }),
  climb(
    'Güneş Saati',
    lift,
    64,
    [-4, 3.5, 4.5],
    'C4:8 P0@8 G0@11 s15 b15',
    'P1@6 G1@10 L1@13 f17 r17',
    'p11:7.25 *11 r11:85 b17',
    's8:2.6 b8 f13:2.6 r13 p18:2.5',
  ),
  climb(
    'Son Mühür',
    'Üç mührü birlikte çözün.',
    65,
    [3.5, 3.5, 3],
    'p5:2.5 P0@9 G0@13 L0@16 r19',
    'p7:2.5 C10:14 P1@14 G1@17 b19',
    'f7 r7 P2@10 G2@14 L2@17',
    'p7:2.5 s12 b12 p17:2.5',
  ),
  (id) =>
    build(id, 'Güneşin Tacı', crystal, 68, (lane, step) => {
      lane(0, 0, 24, 'A1 B23 C3:6 P0@6 G1@9 G0@15 P1@18 C21:18')
      step(1, 10.5, 13.5, true)
      lane(2, 2.9, 10.4, 'l2@3.6 p6.6:2.2')
      lane(2, 13.6, 21.1, 'p17.4:2.2 L3@20.4')
      step(3, 0, 3)
      step(3, 21, 24)
      lane(4, 3.8, 8, 'G3@5 f6.7:1.8 r6.7')
      lane(4, 16, 20.2, 'G2@19 s17.3:1.8 b17.3')
      step(5, 8, 10)
      step(5, 14, 16)
      lane(6, 10.7, 13.3, 'R11.2 d12 S12.8')
    }),
]
export const levels = courses.map((create, index) => create(index + 1))

// Free practice rooms never participate in campaign progress or matchmaking.
const ledge = (left, top, width, depth = 30) => ({ left, top, width, depth })
const spawn = (left, top, face) => ({ left, top, face })
export const workshops = [
  {
    name: 'Kaygan Yamaç',
    hint: 'Kutuları yamaca it. Yön tuşunu bırakınca kayarsın. Yukarı çıkmak için koş ve zıpla.',
    spawns: [spawn(74, 420, 1), spawn(1126, 420, -1)],
    floors: [ledge(0, 420, 245, 260), ledge(465, 610, 270, 70), ledge(955, 420, 245, 260)],
    slopes: [
      { left: 245, top: 420, width: 220, end: 610 },
      { left: 735, top: 610, width: 220, end: 420 },
    ],
    crates: [
      { left: 165, top: 420 },
      { left: 1035, top: 420 },
    ],
    gems: [spawn(347, 437), spawn(853, 437), spawn(600, 480)],
  },
  {
    name: 'Tahterevalli',
    hint: 'Uca yaklaştıkça ağırlığın daha etkili olur. Kutuyu it, diğer uçtan zıpla.',
    spawns: [spawn(95, 408, 1), spawn(1105, 408, -1)],
    floors: [
      ledge(0, 408, 315),
      ledge(885, 408, 315),
      ledge(0, 620, 1200, 60),
      ledge(0, 515, 150),
      ledge(1050, 515, 150),
    ],
    seesaws: [{ center: 600, top: 408, width: 570, limit: 0.275 }],
    crates: [{ left: 226, top: 408 }],
    gems: [spawn(399, 246), spawn(801, 246), spawn(600, 330)],
  },
  {
    name: 'Zincirli Terazi',
    hint: 'Her kutu bir oyuncu ağırlığında. İki taraf eşitlenince zincir o anki hızını korur.',
    spawns: [spawn(112, 584, 1), spawn(1132, 252, -1)],
    floors: [
      ledge(0, 584, 254, 96),
      ledge(946, 252, 254),
      ledge(446, 418, 308),
      ledge(0, 640, 1200, 40),
      ledge(1055, 545, 145),
      ledge(946, 450, 116),
      ledge(1080, 350, 120),
      ledge(0, 486, 115),
      ledge(134, 391, 120),
      ledge(0, 296, 115),
    ],
    pulleys: [{ centers: [350, 850], top: 418, width: 192, travel: 166, start: 166, axle: 100 }],
    crates: [{ left: 1015, top: 252 }],
    gems: [spawn(350, 303), spawn(850, 480), spawn(600, 335)],
  },
].map((area, index) => ({
  id: levels.length + 1 + index,
  practice: true,
  exits: [],
  pools: [],
  pads: [],
  gates: [],
  lifts: [],
  ...area,
  gems: area.gems.map(({ left, top }, role) => ({ left, top, role })),
}))

export const course = (id) => levels[id - 1] || workshops[id - levels.length - 1]
