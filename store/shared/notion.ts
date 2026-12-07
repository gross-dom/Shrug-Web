import { tweetIdOf } from './tweet.js'

// A Notion page of messages, read as a conversation (Dom, 7 Dec: "a simple way to add multiple messages. This
// could be manually adding copy/author), or if it's not on iMessage it should be through a Notion page similar to
// the screenshotted one I shared previously"). The group chats were typed out from such pages by hand
// (tools/rooms/*.json): who said it, and what. This reads the same from the page's own blocks, as the published
// page hands them over (api/_lib/notion-pages.js), and nothing else: it is a pure function, and the server's door
// (store/api/notion.ts) is what asks Notion.
//
// What it understands. One message is one line (a paragraph, a line of a list, a to-do, a quote, a callout):
//   Garry Tan: LOL THANKS @SHRUGCAP      a name, a colon, and the message. The name is who says the lines after
//                                        it, too, until another name
//   **Garry Tan**                        a name alone on its line, in bold, or a heading: who says the lines under it
//   https://x.com/garrytan/status/123   a link to a post on X, alone on its line: kept as a post, by whoever is
//                                        speaking (or by the post's own @handle, where nobody is yet)
// A divider ends whoever was speaking. "Shrug" or "Me" as the name is Shrug's own (`me`: blue, on the right). A
// link in a message stays a link. Empty lines, pictures, pages inside the page and anything else are passed by,
// and counted. A line with no name before it is kept, with no name (`by` empty), for whoever adds it to say.

export interface Run {
  t: string
  to?: string
}
export interface Message {
  /** Who said it, as the page names them; empty where the page did not say. */
  by: string
  /** What they said, as plain words. */
  text: string
  /** The same, as runs: plain, or leading somewhere. */
  runs: Run[]
  /** It is a post on X: its address. */
  post?: string
  /** It is Shrug's own. */
  me?: true
}
export interface Found {
  title: string
  messages: Message[]
  /** How many blocks were passed by (pictures, pages, anything that is not a line of words). */
  passed: number
}

/** The most messages one page is read for, and the most a message may say. */
export const MOST_MESSAGES = 500
export const MOST_SAID = 2000

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Block = any

const WORDS = new Set(['text', 'bulleted_list', 'numbered_list', 'to_do', 'quote', 'callout', 'toggle'])
const HEADINGS = new Set(['header', 'sub_header', 'sub_sub_header'])
/** What is only there to hold other blocks: what is inside is read, in order. */
const HOLDERS = new Set(['column_list', 'column'])
const ME = new Set(['shrug', 'me', 'shrug.vip', 'shrug vip'])

/** Whether some words could be somebody's name: short, a few words, no address, not a sentence. */
export function nameLike(said: string) {
  const name = said.trim().replace(/:$/, '').trim()
  return name.length >= 1 && name.length <= 40 && name.split(/\s+/).length <= 5 && !/https?:|www\./i.test(name) && !/^\d/.test(name) && !/[.?!,;]$/.test(name)
}

/** A line's words as runs. A link stays a link; an address typed out is made one; a person or a date named in the
 * line is kept as its words where it has any. */
function runsOf(title: unknown, origin: string): { runs: Run[]; bold: boolean } {
  const runs: Run[] = []
  let bold = true
  let any = false
  for (const part of Array.isArray(title) ? title : []) {
    const [said, marks = []] = part as [unknown, [string, unknown][]]
    let t = typeof said === 'string' ? said : ''
    let to: string | undefined
    let b = false
    for (const [mark, value] of Array.isArray(marks) ? marks : []) {
      if (mark === 'b') b = true
      else if (mark === 'a' && typeof value === 'string') {
        const at = value.startsWith('/') ? `${origin}${value}` : value
        if (/^https?:\/\//i.test(at)) to = at
      } else if (mark === 'd' && value && typeof value === 'object') t = String((value as { start_date?: unknown }).start_date ?? '')
      else if (mark === 'u') t = ''
      else if (mark === 'p' && typeof value === 'string') {
        t = 'a page'
        to = `${origin}/${value.replace(/-/g, '')}`
      }
    }
    if (!t) continue
    if (t.trim()) {
      any = true
      if (!b) bold = false
    }
    // (an address typed out, and not made a link, is one all the same)
    if (!to) {
      let at = 0
      for (const found of t.matchAll(/https?:\/\/[^\s<>"')\]]+/g)) {
        if (found.index! > at) runs.push({ t: t.slice(at, found.index) })
        runs.push({ t: found[0], to: found[0] })
        at = found.index! + found[0].length
      }
      if (at < t.length) runs.push({ t: t.slice(at) })
    } else runs.push({ t, to })
  }
  // (plain words one after another are one run)
  const joined: Run[] = []
  for (const run of runs) {
    const last = joined[joined.length - 1]
    if (last && !last.to && !run.to) last.t += run.t
    else joined.push({ ...run })
  }
  return { runs: joined, bold: any && bold }
}

const plainOf = (runs: readonly Run[]) => runs.map((run) => run.t).join('')

/** Runs from a place in their words on. */
function from(runs: readonly Run[], at: number): Run[] {
  const out: Run[] = []
  let seen = 0
  for (const run of runs) {
    const end = seen + run.t.length
    if (end > at) out.push({ ...run, t: run.t.slice(Math.max(0, at - seen)) })
    seen = end
  }
  if (out[0] && !out[0].to) out[0].t = out[0].t.replace(/^\s+/, '')
  return out.filter((run) => run.t)
}

/** A message no longer than a message may be. */
function trimmed(runs: Run[]): Run[] {
  let left = MOST_SAID
  const out: Run[] = []
  for (const run of runs) {
    if (left <= 0) break
    out.push(run.t.length <= left ? run : { t: `${run.t.slice(0, left - 1)}…` })
    left -= run.t.length
  }
  if (out.length) out[out.length - 1]!.t = out[out.length - 1]!.t.replace(/\s+$/, '')
  return out.filter((run) => run.t)
}

/** A published page's blocks (by their ids, as Notion hands them over) read as messages, in the page's order. */
export function messagesIn(records: Record<string, Block>, pageId: string, origin: string): Found {
  const top = records[pageId]
  const title = plainOf(runsOf(top?.properties?.title, origin).runs).trim()
  const messages: Message[] = []
  let passed = 0
  let speaker: string | null = null
  const say = (by: string, runs: Run[], post?: string) => {
    if (messages.length >= MOST_MESSAGES) return void passed++
    const kept = trimmed(runs)
    const text = plainOf(kept).trim()
    if (!text) return
    const me = ME.has(by.toLowerCase())
    messages.push({ by, text, runs: kept, ...(post ? { post } : null), ...(me ? { me: true as const } : null) })
  }
  const walk = (key: string, depth: number) => {
    const block = records[key]
    if (!block || block.alive === false || depth > 6) return
    const type = String(block.type ?? '')
    // (a page inside the page is a page of its own, and is not read)
    if (type === 'page' || type === 'alias') return void passed++
    if (type === 'divider') speaker = null
    else if (HOLDERS.has(type)) {
      /* (what is inside is read below) */
    } else if (HEADINGS.has(type)) {
      const said = plainOf(runsOf(block.properties?.title, origin).runs).trim()
      if (nameLike(said)) speaker = said.replace(/:$/, '').trim()
      else if (said) passed++
    } else if (WORDS.has(type)) {
      const { runs, bold } = runsOf(block.properties?.title, origin)
      const said = plainOf(runs)
      const line = said.trim()
      const named = /^([^:\n]{1,40}):[ \t]+(?=\S)/.exec(said)
      if (!line) {
        /* (an empty line) */
      } else if (bold && nameLike(line)) speaker = line.replace(/:$/, '').trim()
      else if (named && nameLike(named[1]!) && !/https?$/i.test(named[1]!)) {
        speaker = named[1]!.trim()
        say(speaker, from(runs, named[0].length))
      } else if (/\/status/.test(line) && tweetIdOf(line) && !/\s/.test(line)) {
        const handle = /(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status/i.exec(line)?.[1]
        say(speaker ?? (handle ? `@${handle}` : ''), [{ t: line, to: line }], line)
      } else say(speaker ?? '', runs)
    } else passed++
    for (const inner of Array.isArray(block.content) ? block.content : []) walk(inner, depth + 1)
  }
  for (const key of Array.isArray(top?.content) ? top.content : []) walk(key, 0)
  return { title, messages, passed }
}
