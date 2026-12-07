import { FILED_UNDER, filedId } from '../../store/shared/lists/halloffame'
import type { Found, Message } from '../../store/shared/notion'
import { beginsWith, postIn, tweetIdOf, type Post } from '../../store/shared/tweet'
import sample from '../data/tweet-sample.json'
import { ACCOUNT_DEMO } from './account'
import { addFilled, collectionOf, listOf } from './content'

// Settings' importers (Dom, 7 Dec): three ways for the team to bring something in whole, where typing it out would
// be slow or would get it wrong, each ending in a draft they check and then save like any other change. None of
// them writes anything anywhere: what they read is the team's draft (os/content.ts) until Save.
//
//   addTweet(link)       Hall of Fame: "a +add tweet button that lets the user link to the tweet". The server reads
//                        the post from X (store/api/tweet.ts) and it is put first in the list, filled in
//   addPdfNote(file)     Notes: "Import as PDF button that pre-fills the required information". The PDF is read in
//                        this browser (pdf.js, apps/preview/pdf.ts) and nothing is uploaded: a new note, its
//                        question from the PDF's title or first line, its answer from the text
//   importNotion(link)   Messages: "if it's not on iMessage it should be through a Notion page". The server reads a
//                        published Notion page (store/api/notion.ts) and answers its messages, who and what: they
//                        are handed to whoever asked (the sheet, apps/settings-importers.tsx, `ImportMessages`)
//
// In the demo there is no server. A post's link adds one sample post, the same whatever the link, and the sheet
// says so; a Notion page cannot be read, and the sheet says that works on the real site. A PDF is read here either way.

export const DEMO = ACCOUNT_DEMO
export const POSTS = 'halloffame.posts'
export const NOTES = 'notes.questions'

type Asked<T> = ({ ok: true } & T) | { ok: false; problem: string }

/** Asks one of the server's importers, by GET with the link: what it answers, or what to say. */
async function ask(door: 'tweet' | 'notion', link: string): Promise<Record<string, unknown> | { problem: string }> {
  try {
    const res = await fetch(`/api/${door}?url=${encodeURIComponent(link)}`, { credentials: 'same-origin', cache: 'no-store' })
    const answer = (await res.json().catch(() => null)) as Record<string, unknown> | null
    if (res.status === 403) return { problem: 'You are not signed in as one of the team.' }
    if (!answer || !res.ok) return { problem: typeof answer?.says === 'string' ? answer.says : 'That didn’t work. Try again.' }
    return answer
  } catch {
    return { problem: 'The site could not be reached. Check the connection, and try again.' }
  }
}

// ---- Hall of Fame: a post, by its link

/** A post read from X, set out as the Hall of Fame sets one out: or what to say. */
export async function importTweet(link: string): Promise<Asked<{ post: Post }>> {
  const id = tweetIdOf(link)
  if (!id) return { ok: false, problem: 'That is not a link to a post on X. It looks like https://x.com/name/status/1234…' }
  const answer = DEMO ? { post: sample } : await ask('tweet', link)
  if ('problem' in answer) return { ok: false, problem: String(answer.problem) }
  const kept = postIn(answer.post)
  return 'problem' in kept ? { ok: false, problem: 'X answered with a post the Hall of Fame cannot show.' } : { ok: true, post: kept.value }
}

/** Which company a post is first filed under: the first of them it names, or the first there is. The team chooses. */
export function filedFor(post: Post) {
  const words = [post.text, post.quoted?.text ?? []].flat().map((run) => run.t).join(' ').toLowerCase()
  const named = FILED_UNDER.filter((name) => name.length > 2).find((name) => new RegExp(`(^|[^a-z])${name.toLowerCase().replace(/[^a-z0-9]+/g, '[^a-z0-9]?')}($|[^a-z])`).test(words))
  return filedId(named ?? FILED_UNDER[0]!)
}

/** "+ Add Tweet…": the post read from X, first in Hall of Fame's list, filled in. Its id, to open it; or what to say
 * (and, where it is in the list already, its id all the same). */
export async function addTweet(link: string): Promise<Asked<{ id: string }> & { id?: string }> {
  const got = await importTweet(link)
  if (!got.ok) return got
  const { post } = got
  if (listOf(POSTS).some((item) => item.id === post.id)) return { ok: false, problem: 'That post is in the list already.', id: post.id }
  const collection = collectionOf(POSTS)!
  if (listOf(POSTS).length >= collection.most) return { ok: false, problem: `${collection.name} can hold ${collection.most}. Delete one first.` }
  const id = addFilled(POSTS, { about: filedFor(post), by: post.by.name.slice(0, 80), words: beginsWith(post.text, 100), post: JSON.stringify(post) }, { first: true, as: post.id })
  return id ? { ok: true, id } : { ok: false, problem: 'It could not be added. Reload, and try again.' }
}

// ---- Notes: a PDF, read here

/** The most a note's question and answer hold (store/shared/lists/notes.ts). */
const most = (field: string) => collectionOf(NOTES)?.fields.find((one) => one.id === field)?.max ?? 4000

/** A line of a PDF: its words, where it stands on its page, and how large its letters are. */
interface PdfLine {
  t: string
  y: number
  size: number
  page: number
}

/** What a PDF says, as lines, from the first page to the last. */
async function linesOf(bytes: Uint8Array): Promise<{ lines: PdfLine[]; title: string }> {
  const { openPdf } = await import('../apps/preview/pdf')
  const pdf = await openPdf(bytes)
  try {
    const meta = await pdf.getMetadata().catch(() => null)
    const title = String((meta?.info as { Title?: unknown } | undefined)?.Title ?? '').trim()
    const lines: PdfLine[] = []
    for (let n = 1; n <= Math.min(pdf.numPages, 200); n++) {
      const page = await pdf.getPage(n)
      const text = await page.getTextContent()
      let line: (PdfLine & { end: number }) | null = null
      const done = () => {
        if (line && line.t.trim()) lines.push({ t: line.t.replace(/\s+/g, ' ').trim(), y: line.y, size: line.size, page: n })
        line = null
      }
      for (const item of text.items) {
        if (!('str' in item)) continue
        const [, , , d = 0, x = 0, y = 0] = item.transform as number[]
        const size = Math.abs(d) || item.height || 10
        const current = line as (PdfLine & { end: number }) | null
        if (current && Math.abs(current.y - y) > Math.max(current.size, size) * 0.5) done()
        if (!line) line = { t: '', y, size, page: n, end: x }
        else if (item.str && x - line.end > size * 0.15 && !/\s$/.test(line.t) && !/^\s/.test(item.str)) line.t += ' '
        line.t += item.str
        if (item.str.trim()) line.size = Math.max(line.size, size)
        line.end = x + (item.width || 0)
        if (item.hasEOL) done()
      }
      done()
      page.cleanup()
    }
    return { lines, title }
  } finally {
    void pdf.loadingTask.destroy()
  }
}

/** A title a PDF's maker put in it by itself, which says nothing of what is in it. */
const MADE_UP = /^(untitled|document\d*|microsoft (word|powerpoint) - .*|.*\.(docx?|pages|pptx?|key|pdf))$/i
const BULLET = /^[•·▪◦‣∙●○■□–—*-]\s*/

/** A PDF's text as a note: its title (the PDF's own, else its first line, else the file's name) and its answer, in
 * the marks a note's answer has (paragraphs, "- " lists, *words* for a heading), as much as a note may hold, with
 * what was left out said at its foot. */
export function noteOf(lines: readonly PdfLine[], title: string, fileName: string): { question: string; answer: string; cut: number } {
  // (the size of most of its words: a line larger than that is a heading)
  const sizes = new Map<number, number>()
  for (const line of lines) sizes.set(Math.round(line.size), (sizes.get(Math.round(line.size)) ?? 0) + line.t.length)
  const body = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10
  const heading = (line: PdfLine) => line.size >= body * 1.18 && line.t.length <= 120
  let rest = [...lines]
  let question = MADE_UP.test(title) ? '' : title
  if (!question && rest[0] && rest[0].t.length <= most('question')) question = rest.shift()!.t
  else if (question && rest[0] && rest[0].t.toLowerCase() === question.toLowerCase()) rest = rest.slice(1)
  if (!question) question = fileName.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').trim() || 'A note from a PDF'
  question = question.replace(/\s+/g, ' ').trim().slice(0, most('question'))
  // Paragraphs: a line far below the one before it, a heading, or a line of a list begins one
  const blocks: string[] = []
  let at: PdfLine | null = null
  for (const line of rest) {
    const gap = at && at.page === line.page ? at.y - line.y : null
    const apart = !at || heading(line) || heading(at) || BULLET.test(line.t) || (gap !== null && gap > Math.max(at.size, line.size) * 1.65) || (gap === null && /[.!?:”"]$/.test(at.t))
    if (heading(line)) blocks.push(`*${line.t.replace(/\*/g, '')}*`)
    else if (BULLET.test(line.t)) blocks.push(`- ${line.t.replace(BULLET, '')}`)
    else if (apart || !blocks.length) blocks.push(line.t)
    else {
      const last = blocks[blocks.length - 1]!
      // (a word broken over two lines is one again)
      blocks[blocks.length - 1] = /[a-z]-$/.test(last) && /^[a-z]/.test(line.t) ? `${last.slice(0, -1)}${line.t}` : `${last} ${line.t}`
    }
    at = line
  }
  // (the lines of one list are one list; everything else is a paragraph)
  const answerOf = (list: string[]) => list.map((block, i) => (i && !(block.startsWith('- ') && list[i - 1]!.startsWith('- ')) ? `\n\n${block}` : i ? `\n${block}` : block)).join('')
  const whole = answerOf(blocks)
  const room = most('answer')
  if (whole.length <= room) return { question, answer: whole, cut: 0 }
  // As much as a note holds, whole paragraphs where it can, and then what was left out said plainly
  const words = (text: string) => (text.match(/\S+/g) ?? []).length
  const all = words(whole)
  let kept = blocks.slice()
  const foot = (left: number) => `\n\n*The rest of the PDF, about ${left.toLocaleString('en-US')} words, was left out: a note holds ${room.toLocaleString('en-US')} characters.*`
  while (kept.length > 1 && answerOf(kept).length + foot(all).length > room) kept = kept.slice(0, -1)
  let answer = answerOf(kept)
  if (answer.length + foot(all).length > room) answer = `${answer.slice(0, room - foot(all).length - 1).replace(/\s+\S*$/, '')}…`
  const left = all - words(answer)
  return { question, answer: `${answer}${foot(left)}`, cut: left }
}

/** "Import PDF…": a new note at the foot of Notes' list, pre-filled from the PDF, for the team to put right and save.
 * Its id, to open it; or what to say. */
export async function addPdfNote(file: File): Promise<Asked<{ id: string; cut: number }>> {
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') return { ok: false, problem: 'That is not a PDF.' }
  if (file.size > 40 * 1024 * 1024) return { ok: false, problem: 'That PDF is too large to read here: 40 MB at most.' }
  const collection = collectionOf(NOTES)!
  if (listOf(NOTES).length >= collection.most) return { ok: false, problem: `${collection.name} can hold ${collection.most}. Delete one first.` }
  let read: Awaited<ReturnType<typeof linesOf>>
  try {
    read = await linesOf(new Uint8Array(await file.arrayBuffer()))
  } catch {
    return { ok: false, problem: 'That PDF could not be read. It may be locked with a password, or damaged.' }
  }
  if (!read.lines.length) return { ok: false, problem: 'That PDF has no words to read: it may be pictures of pages. Type the note in instead.' }
  const note = noteOf(read.lines, read.title, file.name)
  const id = addFilled(NOTES, { question: note.question, answer: note.answer })
  return id ? { ok: true, id, cut: note.cut } : { ok: false, problem: 'It could not be added. Reload, and try again.' }
}

// ---- Messages: a Notion page

/** The messages on a published Notion page: who said each and what, in the page's order; or what to say. */
export async function importNotion(link: string): Promise<Asked<Found>> {
  const said = link.trim()
  if (!/^https?:\/\/([a-z0-9-]+\.)*notion\.(site|so|com)\//i.test(said)) return { ok: false, problem: 'That is not a link to a Notion page. In Notion, use Share → Publish, and copy the link it gives.' }
  if (DEMO) return { ok: false, problem: 'Reading a Notion page works on the real site. This demo has no server to ask Notion.' }
  const answer = await ask('notion', said)
  if ('problem' in answer) return { ok: false, problem: String(answer.problem) }
  const messages = Array.isArray(answer.messages) ? (answer.messages as Message[]).filter((one) => one && typeof one.by === 'string' && typeof one.text === 'string') : []
  return { ok: true, title: String(answer.title ?? ''), messages, passed: Number(answer.passed) || 0 }
}
export type { Found, Message }
