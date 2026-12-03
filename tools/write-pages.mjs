// Notepad's own pages (src/apps/Notepad.tsx): pages Shrug keeps in Notion and has published to the web, saved
// into the build.
//
//   node tools/write-pages.mjs [cache-dir]
//
// It reads the pages listed in tools/write-pages.txt (one to a line, in the order the window lists them), and
// then every page the Backend page links to (BACKEND in api/_lib/notion-pages.js, which reads them all, and
// says how), and writes
//   src/data/write-pages.json   every page, set out for the window: its picture (an emoji, or none), its title,
//                               where it is kept, and its blocks in the page's own order, each line's words as
//                               they are written there, with what is bold, what is italic and what leads
//                               somewhere; the Backend's pages say so (`from`)
// A listed page that cannot be set out stops the tool, which says which block it was. One of the Backend's
// that cannot be is left out, and the tool says which and why: the site reads the Backend's pages again each
// day (api/notepad-pages.js) and leaves it out there too. Run it again when a page changes, or when the list
// does. It needs the network; the build does not run it. A cache directory, if given, keeps what was read so
// that a second run asks for nothing twice.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { backendPages, page } from '../api/_lib/notion-pages.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dir = process.argv[2]

// (asked by curl, as this tool always has, so that it goes by whatever way out the machine it runs on has)
const AGENT = 'Mozilla/5.0 (compatible; site-build)'
const post = async (url, body) => JSON.parse(execFileSync('curl', ['-sS', '-f', '-m', '40', '-A', AGENT, '-H', 'content-type: application/json', '-d', JSON.stringify(body), url], { maxBuffer: 64e6 }).toString('utf8'))
const cache = dir && {
  get: (id) => (existsSync(join(dir, `${id}.json`)) ? JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8')) : null),
  set: (id, blocks) => writeFileSync(join(dir, `${id}.json`), JSON.stringify(blocks)),
}
const how = { post, cache }

const links = readFileSync(join(root, 'tools', 'write-pages.txt'), 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'))
const pages = []
for (const link of links) pages.push(await page(link, how))
const backend = await backendPages(how)
for (const one of backend.pages) if (!pages.some((other) => other.link === one.link)) pages.push(one)
for (const one of pages) if (pages.filter((other) => other.id === one.id).length > 1) throw new Error(`two pages are called “${one.title}”`)
writeFileSync(join(root, 'src', 'data', 'write-pages.json'), `${JSON.stringify(pages, null, 1)}\n`)
for (const one of pages) console.log(`${one.icon || '·'} ${one.title}: ${one.blocks.length} blocks${one.from ? ' (from the Backend page)' : ''}`)
for (const one of backend.skipped) console.warn(`left out, from the Backend page: ${one.link}\n  ${one.why}`)
