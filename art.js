import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
const icons = [
  'users-round',
  'settings',
  'shuffle',
  'map',
  'volume-2',
  'volume-x',
  'music',
  'maximize',
  'minimize',
  'circle-help',
  'arrow-left',
  'x',
  'lock-keyhole',
  'check',
  'copy',
  'link',
  'rotate-ccw',
  'house',
  'play',
  'pause',
  'clock',
  'gem',
  'send',
  'chevron-right',
  'arrow-up',
  'arrow-right',
  'move-left',
  'move-right',
  'keyboard',
  'heart',
  'trophy',
  'loader-circle',
  'share-2',
]
let sprite = '<svg xmlns="http://www.w3.org/2000/svg">'
for (const icon of icons) {
  const source = readFileSync('node_modules/lucide-static/icons/' + icon + '.svg', 'utf8')
  sprite +=
    '<symbol id="' +
    icon +
    '" viewBox="0 0 24 24">' +
    source.split('<svg')[1].split('>').slice(1).join('>').split('</svg>')[0] +
    '</symbol>'
}
writeFileSync('public/art/icons.svg', sprite + '</svg>')
for (const font of ['nunito', 'fredoka']) {
  const root = 'node_modules/@fontsource-variable/' + font
  for (const subset of ['latin', 'latin-ext']) {
    const name = font + '-' + subset + '-wght-normal.woff2'
    copyFileSync(root + '/files/' + name, 'public/art/' + name)
  }
}
writeFileSync(
  'THIRD_PARTY.txt',
  ['@fontsource-variable/fredoka', '@fontsource-variable/nunito', 'lucide-static', 'ws']
    .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
    .join('\n'),
)
