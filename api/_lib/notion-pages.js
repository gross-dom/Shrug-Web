// Notepad's pages (src/apps/Notepad.tsx, src/data/pages.ts) as they are read from Notion: pages Shrug keeps in
// Notion and has published to the web. Two things read them with this:
//
//   tools/write-pages.mjs    saves them into the build (src/data/write-pages.json): the pages listed in
//                            tools/write-pages.txt, and then every page the Backend page links to
//   api/notepad-pages.js     reads the Backend page's again on the site itself, at most once a day, so that a
//                            page linked from it is in Notepad the next day without the site being built again
//   store/api/notion.ts      reads a page the team has added to Notepad in Settings by its link (`page`, below),
//                            when the window opens, kept a day as the Backend page's are (Dom, 8 Dec)
//
// A page is asked of the published site as its own reader asks for it (the same public address the page's own
// script reads, /api/v3/loadCachedPageChunkV2 on the site's host: no account, no key). Nothing is reworded,
// joined or left out: a line that breaks in Notion breaks here, and a block left empty there is an empty line
// here. A block the window has no way to show yet (a toggle, a callout, a picture, a table, a numbered list,
// blocks inside a block…) means the page cannot be set out, and it says which block it was: a page is set out
// whole or not at all.

/** The Backend page (Dom, 3 Dec: "every notion URL inside this Notion URL is added to the Notion app on the
 *  website … and set up a daily checker to add new pages"). Every Notion page it links to is a page in Notepad,
 *  in the order it links to them. */
export const BACKEND = 'https://daisie.notion.site/Shrug-VIP-Notion-Backend-42b605a90372805b93f3cd2c76868d1c'

const AGENT = 'Mozilla/5.0 (compatible; site-build)'

/** Asks Notion for a part of a page, by the network the code runs on. tools/write-pages.mjs passes its own. */
async function viaFetch(url, body) {
  const answer = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': AGENT }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) })
  if (!answer.ok) throw Object.assign(new Error(`${url} answered ${answer.status}`), { status: answer.status })
  return answer.json()
}

/** A page's number as Notion writes it in its records: the 32 letters at the end of its address, in five groups. */
const dashed = (hex) => `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`

/** A Notion page's address, as it is published: on a notion.site (or notion.so, or Notion's own app), ending in its number. */
const NOTION = /^(?:[a-z0-9-]+\.)*notion\.(?:site|so|com)$/i
function pageOf(link) {
  let url
  try {
    url = new URL(link)
  } catch {
    return null
  }
  const hex = url.pathname.match(/([0-9a-f]{32})$/i)?.[1]?.toLowerCase()
  return NOTION.test(url.host) && hex ? { url, hex, id: dashed(hex) } : null
}

/** A page's records, every block of it: Notion hands a long page over a part at a time. */
async function read(host, id, { post = viaFetch, cache } = {}) {
  const kept = await cache?.get(id)
  if (kept) return kept
  const blocks = {}
  let cursors = [{ stack: [] }]
  for (let part = 0; cursors.length && part < 40; part++) {
    const next = []
    for (const cursor of cursors) {
      const chunk = await post(`https://${host}/api/v3/loadCachedPageChunkV2`, { page: { id }, cursor, verticalColumns: false })
      for (const [key, record] of Object.entries(chunk.recordMap?.block ?? {})) blocks[key] = record.value?.value ?? record.value
      next.push(...(chunk.cursors ?? []))
    }
    cursors = next
  }
  await cache?.set(id, blocks)
  return blocks
}

/** A published page's blocks as Notion hands them over, for whatever reads them another way than Notepad does
 *  (Settings' importer of messages, store/api/notion.ts, which reads them with store/shared/notion.ts): the page's
 *  number, its site, and every block by its id. Null where the address is not a Notion page's; and where Notion
 *  has no published page there, `records` has no page under that number. */
export async function pageRecords(link, how) {
  const at = pageOf(link)
  if (!at) return null
  const records = await read(at.url.host, at.id, how)
  return { id: at.id, origin: at.url.origin, records }
}

/** A name as an address writes it: "Fund FAQs" is fund-faqs. */
const slug = (name) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** A line's words, as runs: plain, bold, italic, or leading somewhere. One plain run is kept as plain words.
 *  (a colour, an underline, a line through or code, Notepad has no way to show yet: their words are kept, as plain words) */
function words(title, where, origin) {
  const runs = []
  for (const [t, marks = []] of title ?? []) {
    const run = { t }
    for (const [mark, value] of marks) {
      if (mark === 'b') run.b = true
      else if (mark === 'i') run.i = true
      // (a link to another of Notion's pages may be written from the site's root: it is to the site the page is on.
      //  Only an address of the web's is a link here: these pages are anyone's who is linked from the Backend page,
      //  and one that led to a script or anywhere else that is not the web keeps its words, as plain words)
      else if (mark === 'a' && typeof value === 'string') {
        const to = value.startsWith('/') ? `${origin}${value}` : value
        if (/^https?:\/\//i.test(to)) run.to = to
      }
      else if (!['h', '_', 's', 'c'].includes(mark)) throw new Error(`${where}: “${t}” is marked “${mark}” (a person, a date or a page named in the line), which Notepad has no way to show yet`)
    }
    const last = runs[runs.length - 1]
    if (last && !!last.b === !!run.b && !!last.i === !!run.i && last.to === run.to) last.t += t
    else runs.push(run)
  }
  if (!runs.length) return ''
  return runs.length === 1 && Object.keys(runs[0]).length === 1 ? runs[0].t : runs
}

const HEADINGS = { header: 1, sub_header: 2, sub_sub_header: 3 }

/** A published page, set out for Notepad: its picture (an emoji, or none), its title, where it is kept, and its blocks. */
export async function page(link, how) {
  const at = pageOf(link)
  if (!at) throw new Error(`not a Notion page: ${link}`)
  const records = await read(at.url.host, at.id, how)
  const top = records[at.id]
  if (!top || top.type !== 'page') throw new Error(`Notion has no published page to read at ${link}`)
  const title = (top.properties?.title ?? []).map(([t]) => t).join('').trim()
  if (!title) throw new Error(`${link}: it has no title`)
  // (a page with no icon has none here either, as in Notion; a picture of its own for an icon, or a cover over the
  //  page, would have to be saved and shown: Notepad leaves them out, and the words are all there)
  const icon = top.format?.page_icon ?? ''

  const blocks = []
  for (const [n, key] of (top.content ?? []).entries()) {
    const block = records[key]
    const where = `${title}, block ${n + 1}`
    if (!block?.type) throw new Error(`${where}: Notion did not hand it over`)
    if (block.alive === false) continue
    if (block.content?.length) throw new Error(`${where}: it has blocks inside it, which Notepad has no way to show yet`)
    const text = () => words(block.properties?.title, where, at.url.origin)
    // (lines of a list one after another are one list, as the page shows them)
    const last = blocks[blocks.length - 1]
    if (block.type === 'text') blocks.push({ kind: 'text', text: text() })
    else if (block.type in HEADINGS) blocks.push({ kind: 'heading', level: HEADINGS[block.type], text: text() })
    else if (block.type === 'bulleted_list') {
      if (last?.kind === 'bullets') last.items.push(text())
      else blocks.push({ kind: 'bullets', items: [text()] })
    } else if (block.type === 'to_do') {
      const item = block.properties?.checked?.[0]?.[0] === 'Yes' ? { text: text(), done: true } : { text: text() }
      if (last?.kind === 'todos') last.items.push(item)
      else blocks.push({ kind: 'todos', items: [item] })
    } else if (block.type === 'quote') blocks.push({ kind: 'quote', text: text() })
    else if (block.type === 'divider') blocks.push({ kind: 'rule' })
    else throw new Error(`${where}: it is a “${block.type}”, which Notepad has no way to show yet`)
  }
  return { id: slug(title), icon: /[/.]/.test(icon) ? '' : icon, title, link: `${at.url.origin}${at.url.pathname}`, blocks }
}

/** Every Notion page a page links to, in the order it links to them: by a link in its words, a page named in
 *  them, a page inside it, or a link to a page. A page it links to twice is taken once; and not the page itself. */
export async function linksIn(link, how) {
  const at = pageOf(link)
  if (!at) throw new Error(`not a Notion page: ${link}`)
  const records = await read(at.url.host, at.id, how)
  const top = records[at.id]
  if (!top || top.type !== 'page') throw new Error(`Notion has no published page to read at ${link}`)
  const found = []
  const add = (to) => {
    const one = pageOf(to)
    if (one && one.hex !== at.hex && !found.some((other) => pageOf(other).hex === one.hex)) found.push(`${one.url.origin}${one.url.pathname}`)
  }
  const there = (id) => `${at.url.origin}/${String(id).replace(/-/g, '')}`
  const walk = (key, depth) => {
    const block = records[key]
    if (!block || block.alive === false || depth > 8) return
    if (block.type === 'page' && depth) return add(there(block.id))
    if (block.type === 'alias' && block.format?.alias_pointer?.id) return add(there(block.format.alias_pointer.id))
    for (const [t, marks = []] of block.properties?.title ?? []) {
      for (const [mark, value] of marks) {
        if (mark === 'a' && typeof value === 'string') add(value.startsWith('/') ? `${at.url.origin}${value}` : value)
        else if (mark === 'p' && typeof value === 'string') add(there(value))
      }
      // (an address written out and not made a link)
      for (const bare of t.match(/https?:\/\/[^\s)>\]]+/g) ?? []) add(bare)
    }
    for (const inner of block.content ?? []) walk(inner, depth + 1)
  }
  walk(at.id, 0)
  return found
}

/** The pages the Backend page links to, each set out for Notepad; and the ones that could not be, with why. */
export async function backendPages(how) {
  const pages = []
  const skipped = []
  for (const link of await linksIn(BACKEND, how)) {
    try {
      const one = await page(link, how)
      if (pages.some((other) => other.id === one.id)) throw new Error(`two pages are called “${one.title}”`)
      pages.push({ ...one, from: BACKEND })
    } catch (error) {
      skipped.push({ link, why: error instanceof Error ? error.message : String(error) })
    }
  }
  return { pages, skipped }
}
