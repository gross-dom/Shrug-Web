// Write's own pages (src/apps/Pages.tsx): pages Shrug keeps in Notion and has published to the web, saved as
// a list of links (tools/write-pages.txt, one to a line, in the order the window lists them).
//
//   node tools/write-pages.mjs [cache-dir]
//
// For each link this asks the published site for the page as its own reader does (the same public address
// the page's own script reads, /api/v3/loadCachedPageChunkV2 on the site's host: no account, no key), and
// writes
//   src/data/write-pages.json   every page, set out for the window: its picture (an emoji), its title, where
//                               it is kept, and its blocks in the page's own order, each line's words as they
//                               are written there, with what is bold, what is italic and what leads somewhere
// Nothing is reworded, joined or left out: a line that breaks in Notion breaks here, and a block left empty
// there is an empty line here. What the window has no way to show yet (a toggle, a callout, a picture, a
// table, a colour, a person named…) stops the tool, which says which block it was: a page is set out whole or
// not at all. Run it again when a page changes, or when the list does. It needs the network; the build does
// not run it. A cache directory, if given, keeps what was read so that a second run asks for nothing twice.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const cache = process.argv[2]

const AGENT = 'Mozilla/5.0 (compatible; site-build)'
const post = (url, body) => execFileSync('curl', ['-sS', '-f', '-m', '40', '-A', AGENT, '-H', 'content-type: application/json', '-d', JSON.stringify(body), url], { maxBuffer: 64e6 }).toString('utf8')

/** A page's number as Notion writes it in its records: the 32 letters at the end of its address, in five groups. */
const dashed = (hex) => `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`

/** A page's records, every block of it: Notion hands a long page over a part at a time. */
function read(host, id) {
  const kept = cache && join(cache, `${id}.json`)
  if (kept && existsSync(kept)) return JSON.parse(readFileSync(kept, 'utf8'))
  const blocks = {}
  let cursors = [{ stack: [] }]
  for (let part = 0; cursors.length && part < 40; part++) {
    const next = []
    for (const cursor of cursors) {
      const chunk = JSON.parse(post(`https://${host}/api/v3/loadCachedPageChunkV2`, { page: { id }, cursor, verticalColumns: false }))
      for (const [key, record] of Object.entries(chunk.recordMap?.block ?? {})) blocks[key] = record.value?.value ?? record.value
      next.push(...(chunk.cursors ?? []))
    }
    cursors = next
  }
  if (kept) writeFileSync(kept, JSON.stringify(blocks))
  return blocks
}

/** A name as an address writes it: "Fund FAQs" is fund-faqs. */
const slug = (name) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** A line's words, as runs: plain, bold, italic, or leading somewhere. One plain run is kept as plain words. */
function words(title, where) {
  const runs = []
  for (const [t, marks = []] of title ?? []) {
    const run = { t }
    for (const [mark, value] of marks) {
      if (mark === 'b') run.b = true
      else if (mark === 'i') run.i = true
      else if (mark === 'a' && typeof value === 'string') run.to = value
      else throw new Error(`${where}: “${t}” is marked “${mark}”, which Write has no way to show yet`)
    }
    const last = runs[runs.length - 1]
    if (last && !!last.b === !!run.b && !!last.i === !!run.i && last.to === run.to) last.t += t
    else runs.push(run)
  }
  if (!runs.length) return ''
  return runs.length === 1 && Object.keys(runs[0]).length === 1 ? runs[0].t : runs
}

function page(link) {
  const url = new URL(link)
  const hex = url.pathname.match(/([0-9a-f]{32})$/i)?.[1]
  if (!hex) throw new Error(`not a Notion page: ${link}`)
  const id = dashed(hex.toLowerCase())
  const records = read(url.host, id)
  const top = records[id]
  if (!top || top.type !== 'page') throw new Error(`Notion has no page to read at ${link}`)
  const title = (top.properties?.title ?? []).map(([t]) => t).join('')
  const icon = top.format?.page_icon ?? ''
  // (a picture of its own for an icon, or a cover over the page, would have to be saved under public/ and
  //  shown: neither has been needed yet)
  if (!icon || /[/.]/.test(icon)) throw new Error(`${title}: its icon is ${icon ? 'a picture' : 'missing'}, and Write shows an emoji there`)
  if (top.format?.page_cover) throw new Error(`${title}: it has a cover picture, which Write has no way to show yet`)

  const blocks = []
  for (const [n, key] of (top.content ?? []).entries()) {
    const block = records[key]
    const where = `${title}, block ${n + 1}`
    if (!block?.type) throw new Error(`${where}: Notion did not hand it over`)
    if (block.alive === false) continue
    if (block.content?.length) throw new Error(`${where}: it has blocks inside it, which Write has no way to show yet`)
    if (block.format?.block_color) throw new Error(`${where}: it is coloured, which Write has no way to show yet`)
    if (block.type === 'text') blocks.push({ kind: 'text', text: words(block.properties?.title, where) })
    else if (block.type === 'bulleted_list') {
      // (bullets one after another are one list, as the page shows them)
      const last = blocks[blocks.length - 1]
      const item = words(block.properties?.title, where)
      if (last?.kind === 'bullets') last.items.push(item)
      else blocks.push({ kind: 'bullets', items: [item] })
    } else throw new Error(`${where}: it is a “${block.type}”, which Write has no way to show yet`)
  }
  return { id: slug(title), icon, title, link: `${url.origin}${url.pathname}`, blocks }
}

const links = readFileSync(join(root, 'tools', 'write-pages.txt'), 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'))
const pages = links.map(page)
for (const one of pages) if (pages.filter((other) => other.id === one.id).length > 1) throw new Error(`two pages are called “${one.title}”`)
writeFileSync(join(root, 'src', 'data', 'write-pages.json'), `${JSON.stringify(pages, null, 1)}\n`)
for (const one of pages) console.log(`${one.icon} ${one.title}: ${one.blocks.length} blocks`)
