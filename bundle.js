// All modules of the page in one file. A browser asks for six files at a time, so one by one they would keep a new
// visitor waiting for half a second more. Every module becomes a function that hands out what it exports. This knows
// the imports and exports that the project writes and refuses all others.
export function bundle(start, read) {
  const names = new Map()
  const parts = []
  function join(path) {
    if (names.has(path)) {
      if (names.get(path)) return names.get(path)
      throw new Error('Modules that need each other: ' + path)
    }
    names.set(path, null)
    const handed = []
    const code = read(path)
      .replaceAll(/^import (?:(?:\* as (\w+)|(\{[^}]*\})) from )?'([^']+)'$/gm, (line, all, some, from) => {
        const source = join(new URL(from, 'http://page' + path).pathname)
        return all || some ? `const ${all || some.replaceAll(' as ', ': ')} = ${source}` : ''
      })
      .replaceAll(/^export ((?:async )?(?:function\*?|class|const) )(\w+)/gm, (line, kind, name) => {
        handed.push(name)
        return kind + name
      })
      .replaceAll(/^export \{([^}]*)\}$/gm, (line, list) => {
        handed.push(list)
        return ''
      })
    if (/^(?:import|export)\b/m.test(code)) throw new Error('This import or export cannot be joined: ' + path)
    const name = 'module' + parts.length
    names.set(path, name)
    // The first module is the page itself. It may wait for something, and nobody asks it for anything.
    parts.push(
      path === start ? code : `const ${name} = (() => {\n${code}\nreturn { ${handed.join(', ')} }\n})()\n`,
    )
    return name
  }
  join(start)
  return parts.join('')
}
