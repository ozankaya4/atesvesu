import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { designs } from '../public/designs.js'
import { englishNames, languageOf, languages, speak, words } from '../public/words.js'

const turkishLetter = /[çğıöşüâîûÇĞİÖŞÜ]/
// Every text with its place, also what a function or a list says.
function texts(value, place = '') {
  if (typeof value === 'string') return [[place, value]]
  if (typeof value === 'function') return texts(value('<b>1</b>', '<b>2</b>'), place + '()')
  return Object.entries(value).flatMap(([name, inner]) => texts(inner, place + '/' + name))
}

test('both languages say the same things', () => {
  const [turkish, english] = [languages.tr, languages.en].map((language) => texts(language))
  assert.deepEqual(
    english.map(([place]) => place),
    turkish.map(([place]) => place),
  )
  for (const [place, text] of [...turkish, ...english]) assert.ok(text.trim(), place)
  // A name put into a sentence stands there in both.
  const named = (list) => list.map(([, text]) => (text.match(/<b>\d<\/b>/g) || []).sort())
  assert.deepEqual(named(english), named(turkish))
})
test('no English text is left in Turkish', () => {
  const same = ['/music']
  const turkish = new Map(texts(languages.tr))
  for (const [place, text] of texts(languages.en)) {
    if (place === '/language') continue
    assert.doesNotMatch(text, turkishLetter, place)
    if (!same.includes(place)) assert.notEqual(text, turkish.get(place), place)
  }
})
test('every level has an English name of its own', () => {
  assert.equal(englishNames.length, designs.length)
  assert.equal(new Set(englishNames).size, designs.length)
  for (const name of englishNames) assert.doesNotMatch(name, turkishLetter)
})
test('the words follow the language, and an unknown one is Turkish', () => {
  speak('en')
  assert.equal(words.levels, 'Levels')
  speak('xx')
  assert.equal(words.levels, 'Bölümler')
  speak('en')
  speak('tr')
  assert.deepEqual(words, languages.tr)
})
test('a Turkish device hears Turkish, and every other one English', () => {
  for (const system of ['tr', 'tr-TR', 'TR', 'tr_CY', 'tr-Latn-TR']) assert.equal(languageOf(system), 'tr')
  for (const system of ['en', 'en-TR', 'de-DE', 'az', 'trv', '', undefined])
    assert.equal(languageOf(system), 'en')
})
test('the game says nothing that is not among the words, and every word is used', () => {
  const root = new URL('../public/', import.meta.url)
  const used = new Set()
  for (const name of readdirSync(root, { recursive: true })) {
    if (!name.endsWith('.js') || ['words.js', 'designs.js'].includes(name)) continue
    const code = readFileSync(new URL(name, root), 'utf8').replaceAll(/^\s*\/\/.*$/gm, '')
    for (const [, word] of code.matchAll(/(?<!\/)\bwords\.(\w+)/g)) used.add(word)
    for (const line of code.split('\n'))
      // These two only ask for letters of a font.
      if (!line.includes('document.fonts.load')) assert.doesNotMatch(line, turkishLetter, name)
  }
  assert.deepEqual([...used].sort(), Object.keys(languages.tr).sort())
})
