// All modules of the page in one file. A browser asks for six files at a time, so one by one they would keep a new
// visitor waiting for half a second more. Every module becomes a function that hands out what it exports. This knows
// the imports and exports that the project writes and refuses all others. A browser would refuse an import of something
// that nobody exports, so this does it, too.
const listed = (list) =>
  list
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => entry.split(' as '))
export function bundle(start, read) {
  const modules = new Map()
  const parts = []
  function join(path) {
    if (modules.has(path)) {
      if (modules.get(path)) return modules.get(path)
      throw new Error('Modules that need each other: ' + path)
    }
    modules.set(path, null)
    const handed = new Map()
    const written = read(path).replaceAll(/^ *\/\/.*\n/gm, '')
    const code = written
      .replaceAll(/^import (?:(?:\* as (\w+)|\{([^}]*)\}) from )?'([^']+)'$/gm, (line, all, some, from) => {
        const source = join(new URL(from, 'http://page' + path).pathname)
        const wanted = all
          ? [...written.matchAll(new RegExp(`(?<![\\w./])${all}\\.(\\w+)`, 'g'))].map(([, name]) => [name])
          : listed(some || '')
        for (const [name] of wanted)
          if (!source.handed.has(name))
            throw new Error(`${path} asks ${from} for ${name}, which it does not export`)
        if (all) return `const ${all} = ${source.name}`
        return `const { ${wanted.map((names) => names.join(': ')).join(', ')} } = ${source.name}`
      })
      .replaceAll(/^export ((?:async )?(?:function\*?|class|const) )(\w+)/gm, (line, kind, name) => {
        handed.set(name, name)
        return kind + name
      })
      .replaceAll(/^export \{([^}]*)\}$/gm, (line, list) => {
        for (const [name, outside = name] of listed(list)) handed.set(outside, name)
        return ''
      })
    if (/^(?:import|export)\b/m.test(code)) throw new Error('This import or export cannot be joined: ' + path)
    const module = { name: 'module' + parts.length, handed }
    modules.set(path, module)
    const given = [...handed].map((names) => names.join(': ')).join(', ')
    // The first module is the page itself. It may wait for something, and nobody asks it for anything.
    parts.push(
      path === start ? code : `const ${module.name} = (() => {\n${code}\nreturn { ${given} }\n})()\n`,
    )
    return module
  }
  join(start)
  return parts.join('')
}
