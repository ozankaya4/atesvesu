import test from 'node:test'
import assert from 'node:assert/strict'
import { bundle } from '../bundle.js'

const joined = (files) => bundle('/app.js', (path) => files[path])

test('modules are joined in the order in which a browser would run them', () => {
  const code = joined({
    '/app.js': `import './first.js'
import { twice as doubled, unit } from './tools/number.js'
import * as words from './words.js'
steps.push('app', words.name, doubled(unit.size))
`,
    '/first.js': "steps.push('first')\n",
    '/tools/number.js': `import { name } from '../words.js'
steps.push('number after ' + name)
const unit = { size: 21 }
export { unit }
export function twice(value) {
  return value * 2
}
`,
    '/words.js': `steps.push('words')
export const name = 'fire'
export class Word {}
`,
  })
  const steps = []
  new Function('steps', code)(steps)
  assert.deepEqual(steps, ['first', 'words', 'number after fire', 'app', 'fire', 42])
})
test('what cannot be joined stops the server instead of the page', () => {
  assert.throws(() => joined({ '/app.js': 'export default 4\n' }), /cannot be joined: \/app\.js/)
  assert.throws(
    () =>
      joined({ '/app.js': "import { count } from './count.js'\n", '/count.js': 'export let count = 0\n' }),
    /cannot be joined: \/count\.js/,
  )
  assert.throws(
    () =>
      joined({
        '/app.js': "import { one } from './one.js'\n",
        '/one.js': "import { two } from './two.js'\nexport const one = 1\n",
        '/two.js': "import { one } from './one.js'\nexport const two = 2\n",
      }),
    /need each other: \/one\.js/,
  )
})
