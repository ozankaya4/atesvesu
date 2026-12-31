// The fruits of the tree on the map are lamps cut from black hide: a pomegranate for two who work together,
// with seeds in the colours of both, an hourglass for a race, and a cut gem. Drawn in a box of 100 by 100.

// The seeds of one half, as the corners the knife went around. The other half is the same, seen in a mirror.
const corners = [
  [
    [38, 10],
    [45.5, 8],
    [42.5, 15],
    [36.5, 20.5],
    [31, 18.5],
    [32, 13],
  ],
  [
    [29.5, 14],
    [29, 19.5],
    [34.5, 22.5],
    [28.5, 28],
    [21.5, 25.5],
    [21, 20],
  ],
  [
    [19.5, 22.5],
    [20.5, 27.5],
    [27, 30.5],
    [23.5, 36],
    [14.5, 35],
    [13.5, 29.5],
  ],
  [
    [12.5, 33],
    [13.5, 37],
    [22.8, 38.3],
    [21, 45.5],
    [10.5, 46],
    [9.5, 39],
  ],
  [
    [10, 48.5],
    [21, 48],
    [23, 55],
    [14.5, 58.5],
    [11, 55],
  ],
  [
    [14, 61],
    [23.5, 57.5],
    [28, 63.5],
    [22, 69],
    [16.5, 66],
  ],
  [
    [24, 71],
    [30, 65.5],
    [36.5, 70.5],
    [33.5, 76.5],
    [27, 75],
  ],
]
const middle = ([left, top], [across, down]) => [(left + across) / 2, (top + down) / 2]
const spot = (place) => place.map((value) => +value.toFixed(1)).join(' ')
const seed = (places) => {
  const between = places.map((place, index) => middle(place, places[(index + 1) % places.length]))
  const turns = places.map((place, index) => `Q${spot(place)} ${spot(between[index])}`)
  return `M${spot(between.at(-1))}${turns.join('')}Z`
}
// Every crown is cut freely, and neighbours wear different ones.
const crowns = [
  'C64 83 63.5 87 66 91L79 97C72 99.5 65 98.5 60 94.5L57 103L50 95.5' +
    'L43 103L40 94.5C35 98.5 28 99.5 21 97L34 91C36.5 87 36 83',
  'C63 83.5 62 87 65 90C71 91 77 89 82 85C82 93 75 99 65 97L63 104L54 97' +
    'L45 102L41 95.5C36 99 30 100 23 98L35 90.5C37 87 36.5 83.5',
  'C65 83 64 86 65 89L76 93C72 99 64 100 58 96C56 100 53 102 50 104' +
    'C47 102 44 100 42 96C36 100 28 99 24 93L35 89C36 86 35 83',
  'C62 84 60 88 62 92L71 101C65 102.5 59 101 55.5 97.5L50 104' +
    'L45 97C41 101.5 34 103 27 101L38 92C40 88 38 84',
]
// `text` is the base line and the size of the number, `mark` the place of the grade.
const kinds = {
  duo: {
    skins: crowns.map(
      (crown) =>
        'M50 1.5C55 -1 62 0 67 4C84 9 96 25 96 45C96 62 86 75 68 81.5' +
        crown +
        ' 32 81.5C14 75 4 62 4 45C4 25 16 9 33 4C38 0 45 -1 50 1.5Z',
    ),
    pane: 'M50 7C59 19 74 30 74 46C74 60 61 68 50 79C39 68 26 60 26 46C26 30 41 19 50 7Z',
    seeds: corners.map(seed).join(''),
    text: [58.2, 36],
    mark: [86, 82],
  },
  race: {
    skins: [
      'M15 3H85C91 3 93 7 91 10.5C89 13.5 85 14 80 14C80 31 65 37 57.5 45C66 52 87 57 87 85' +
        'C92 85 95 87.5 96 91C97 95 94 98 89 98H11C6 98 3 95 4 91C5 87.5 8 85 13 85' +
        'C13 57 34 52 42.5 45C35 37 20 31 20 14C15 14 11 13.5 9 10.5C7 7 9 3 15 3Z',
    ],
    pane:
      'M26.5 14.5H73.5C72.5 27.5 60 33 53 41Q50 45 47 41C40 33 27.5 27.5 26.5 14.5Z' +
      'M50 49C60 55 81 61 80.5 85H19.5C19 61 40 55 50 49Z',
    lines: 'M30 24C42 27 58 27 70 24M50 42V56',
    text: [81.2, 36],
    mark: [87, 83],
  },
  gem: {
    skins: ['M28 4Q50 6 72 4L97 34Q69 65 50 101Q31 65 3 34Z'],
    pane: 'M31 10.5Q50 12 69 10.5L88 33.5Q64.5 61 50 90Q35.5 61 12 33.5Z',
    lines: 'M12 33.5Q50 36 88 33.5M31 10.5L34 34.5L50 11.5L66 34.5L69 10.5M34 34.5L50 90L66 34.5',
    glint: 'M31 10.5L34 34.5L12 33.5ZM50 11.5L66 34.5H34ZM66 34.5L88 33.5Q64.5 61 50 90Z',
    text: [62.9, 35],
    mark: [81, 75],
  },
}
// The seal of the grade, pressed onto the rim: a round of eleven lobes.
const lobes = Array.from({ length: 11 }, (_, lobe) => {
  const at = (reach, turn) => {
    const angle = ((lobe + turn) / 11) * Math.PI * 2
    return spot([reach * Math.cos(angle), reach * Math.sin(angle)])
  }
  return `${lobe ? '' : 'M' + at(14, 0)}Q${at(18.5, 0.5)} ${at(14, 1)}`
})
const wax = lobes.join('') + 'Z'

export function stone(kind, state = 'open', number = '', grade = '') {
  const { skins, pane, seeds, lines, glint, text, mark } = kinds[kind]
  const [base, size] = text
  const cut = (name, data, more = '') => (data ? `<path class="${name}" d="${data}" ${more}/>` : '')
  const digits = (name) => `<text class="${name}" x="50" y="${base}" font-size="${size}">${number}</text>`
  const seal = `<g transform="translate(${mark})"><g class="seal ${grade}">
    <path d="${wax}"/><text y="7" font-size="20">${grade}</text></g></g>`
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    ${cut('skin', skins[number % skins.length])}${cut('pane', pane, `fill="url(#lamp-${state})"`)}
    ${cut('fire', seeds)}${cut('water', seeds, 'transform="matrix(-1 0 0 1 100 0)"')}
    ${cut('glint', glint)}${cut('lines', lines)}
    ${number && digits('halo') + digits('number')}${grade && seal}</svg>`
}
// The light in the three states. It stands once on the page, and every fruit refers to it.
const lamps = {
  done: ['#ffcf4d', '#fb8a2a', '#e2431a', '#9c1512'],
  open: ['#fffdf0', '#fff0c0', '#ffd98a', '#f2a94a'],
  locked: ['#3a2536', '#2f1d2d', '#251624', '#1e111b'],
}
const rings = [0, 0.42, 0.74, 1]
const dye = ([state, colors]) => {
  const stops = colors.map((color, index) => `<stop offset="${rings[index]}" stop-color="${color}"/>`)
  const place = 'gradientUnits="userSpaceOnUse" cx="50" cy="48" r="48"'
  return `<radialGradient id="lamp-${state}" ${place}>${stops.join('')}</radialGradient>`
}
export const dyes = `<svg class="dyes" aria-hidden="true">${Object.entries(lamps).map(dye).join('')}</svg>`
