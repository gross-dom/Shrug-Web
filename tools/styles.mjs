// The stylesheets, weighed before a build: a rule left open (a `}` lost in a merge, say) takes every rule after
// it in the bundle with it, and no tool on the way says so: the window whose sheet comes next simply loses its
// look. This counts each sheet's braces outside its comments and stops the build at the first that is uneven.
//   node tools/styles.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const sheets = (dir) => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? sheets(join(dir, name)) : name.endsWith('.css') ? [join(dir, name)] : []))

const uneven = ['src', 'vc', 'store']
  .flatMap((dir) => {
    try {
      return sheets(dir)
    } catch {
      return []
    }
  })
  .filter((file) => !file.includes('node_modules'))
  .flatMap((file) => {
    const rules = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const open = rules.split('{').length - 1
    const shut = rules.split('}').length - 1
    return open === shut ? [] : [`${file}: ${open} opened, ${shut} closed`]
  })

if (uneven.length) {
  console.error(`A stylesheet has a rule left open:\n  ${uneven.join('\n  ')}`)
  process.exit(1)
}
