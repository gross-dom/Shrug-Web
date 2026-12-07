import { FILED_UNDER, filedId } from '../../store/shared/lists/halloffame'
import type { Found, Message } from '../../store/shared/notion'
import { beginsWith, postIn, tweetIdOf, type Post } from '../../store/shared/tweet'
import sample from '../data/tweet-sample.json'
import { ACCOUNT_DEMO } from './account'
import { addFilled, addItems, collectionOf, listOf, type Value } from './content'

// Settings' importers (Dom, 7 Dec): three ways for the team to bring something in whole, where typing it out would
// be slow or would get it wrong, each ending in a draft they check and then save like any other change. None of
// them writes anything anywhere: what they read is the team's draft (os/content.ts) until Save.
//
//   addTweet(link)       Hall of Fame: "a +add tweet button that lets the user link to the tweet". The server reads
//                        the post from X (store/api/tweet.ts) and it is put first in the list, filled in
//   addPdfExchange(file) Mail: "Auto fill via PDF (add functionality and the button)" (8 Dec). A PDF of an email
//                        thread is read in this browser (pdf.js, apps/preview/pdf.ts) and nothing is uploaded: a new
//                        exchange, its subject, who was in it, and an email to each one found, filled in
//   importNotion(link)   Messages: "if it's not on iMessage it should be through a Notion page". The server reads a
//                        published Notion page (store/api/notion.ts) and answers its messages, who and what: they
//                        are handed to whoever asked (the sheet, apps/settings-importers.tsx, `ImportMessages`)
//
// In the demo there is no server. A post's link adds one sample post, the same whatever the link, and the sheet
// says so; a Notion page cannot be read, and the sheet says that works on the real site. A PDF is read here either way.

export const DEMO = ACCOUNT_DEMO
export const POSTS = 'halloffame.posts'
export const CATEGORIES = 'halloffame.categories'
export const LINES = 'messages.lines'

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
  // (the categories as the team has them now, src/content/halloffame.ts; as built, where there are none yet)
  const kept = listOf(CATEGORIES).map((item) => ({ id: item.id, name: String(item.name) }))
  const all = kept.length ? kept : FILED_UNDER.map((name) => ({ id: filedId(name), name }))
  const named = all.filter((one) => one.name.length > 2).find((one) => new RegExp(`(^|[^a-z])${one.name.toLowerCase().replace(/[^a-z0-9]+/g, '[^a-z0-9]?')}($|[^a-z])`).test(words))
  return (named ?? all[0]!).id
}

/** "+ Add Tweet…": the post read from X, first in Hall of Fame's list, filled in. Its id, to open it; or what to say
 * (and, where it is in the list already, its id all the same). */
export async function addTweet(link: string, begun: Record<string, Value> = {}): Promise<Asked<{ id: string }> & { id?: string }> {
  const got = await importTweet(link)
  if (!got.ok) return got
  const { post } = got
  if (listOf(POSTS).some((item) => item.id === post.id)) return { ok: false, problem: 'That post is in the list already.', id: post.id }
  const collection = collectionOf(POSTS)!
  if (listOf(POSTS).length >= collection.most) return { ok: false, problem: `${collection.name} can hold ${collection.most}. Delete one first.` }
  // (begun: the category it was added to, where it was added from a category's own list)
  const id = addFilled(POSTS, { about: filedFor(post), ...begun, by: post.by.name.slice(0, 80), words: beginsWith(post.text, 100), post: JSON.stringify(post) }, { first: true, as: post.id })
  return id ? { ok: true, id } : { ok: false, problem: 'It could not be added. Reload, and try again.' }
}

// ---- A PDF, read here (pdf.js, apps/preview/pdf.ts): nothing is uploaded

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

/** A PDF's lines as words, one to a line, with an empty line where a paragraph ends: a line far below the one
 * before it on its page begins another. */
const wordsOf = (lines: readonly PdfLine[]): string[] =>
  lines.flatMap((line, i) => {
    const at = lines[i - 1]
    return at && at.page === line.page && at.y - line.y > Math.max(at.size, line.size) * 1.65 ? ['', line.t] : [line.t]
  })

/** A title a PDF's maker put in it by itself, which says nothing of what is in it. */
const MADE_UP = /^(untitled|document\d*|microsoft (word|powerpoint|outlook) - .*|.*\.(docx?|pages|pptx?|key|pdf|eml|msg))$/i

/** A PDF chosen from the computer, read as lines: or what to say. */
async function readPdf(file: File): Promise<Asked<{ lines: PdfLine[]; title: string }>> {
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') return { ok: false, problem: 'That is not a PDF.' }
  if (file.size > 40 * 1024 * 1024) return { ok: false, problem: 'That PDF is too large to read here: 40 MB at most.' }
  try {
    return { ok: true, ...(await linesOf(new Uint8Array(await file.arrayBuffer()))) }
  } catch {
    return { ok: false, problem: 'That PDF could not be read. It may be locked with a password, or damaged.' }
  }
}

// ---- Mail: an exchange, from a PDF of its emails (Dom, 8 Dec: "Auto fill via PDF (add functionality and the
// button)"). A thread printed or exported from Gmail or Outlook is read here: each email is found by the lines its
// head is made of ("From:", "To:", "Sent:" or "Date:", "Subject:"; or Gmail's own, a name and an address and then
// the day, as it prints one), and is one email of the new exchange; where none is found, the whole text is one email.
// Mail is to have no addresses or personal details (store/shared/lists/mail.ts): an address is left out wherever it
// is, and a name is kept. Who was in it are the names found, for the team to say where each is from.

export const EXCHANGES_LIST = 'mail.exchanges'
export const EMAILS_LIST = 'mail.emails'

/** One email of a thread, as Mail's list of emails has it: who from, to whom, when ("2026-11-18 09:14"), and its
 * paragraphs, a blank line between them. */
export interface ThreadEmail {
  from: string
  to: string
  at: string
  body: string
}
/** A thread read from a PDF's words: its subject, its emails oldest first, who was in it, and how much was left
 * out for length (whole emails, and words). */
export interface Thread {
  subject: string
  emails: ThreadEmail[]
  people: string[]
  cut: { emails: number; words: number }
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?'
const two = (n: number) => String(n).padStart(2, '0')
/** When an email was sent, from how a thread says it ("Mon, Nov 16, 2026 at 4:20 PM", "16 November 2026 16:20",
 * "2026-11-16 16:20", "11/16/2026 4:20 PM"), as Mail's list has it: "2026-11-16 16:20". Empty where it says no day. */
export function sentOf(text: string): string {
  const said = text.replace(/\s+/g, ' ')
  let day: [number, number, number] | null = null
  const iso = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(said)
  const slashed = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/.exec(said)
  const year = /\b(19\d{2}|20\d{2})\b/.exec(said)
  const named = new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i').exec(said)
  const before = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH}`, 'i').exec(said)
  if (iso) day = [Number(iso[1]), Number(iso[2]), Number(iso[3])]
  else if (slashed) day = [Number(slashed[3]), Number(slashed[1]), Number(slashed[2])]
  else if (year && (named || before)) {
    const month = MONTHS.indexOf((named ? named[1]! : before![2]!).slice(0, 3).toLowerCase()) + 1
    day = [Number(year[1]), month, Number(named ? named[2] : before![1])]
  }
  if (!day) return ''
  const [y, m, d] = day
  const real = new Date(Date.UTC(y, m - 1, d))
  if (m < 1 || m > 12 || real.getUTCMonth() !== m - 1 || real.getUTCDate() !== d) return ''
  // (the time: the first there is, with AM or PM where it says so)
  const time = /\b(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([ap])\.?m\b\.?)?/i.exec(said)
  let at = ''
  if (time) {
    let hour = Number(time[1])
    const half = time[3]?.toLowerCase()
    if (half === 'p' && hour < 12) hour += 12
    if (half === 'a' && hour === 12) hour = 0
    if (hour <= 23 && Number(time[2]) <= 59) at = ` ${two(hour)}:${time[2]}`
  }
  return `${y}-${two(m)}-${two(d)}${at}`
}

/** An address, in angle brackets or bare. */
const ADDRESS = /<?\b(?:mailto:)?[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b>?/gi
/** Names, from how a head gives them (`Sam Example <sam@example.com>, "Niv" <…>`): the names alone, with the
 * addresses left out, and one that was only an address left out with it. */
export const namesOf = (text: string): string[] =>
  text
    .replace(/<[^<>]*>/g, ' ')
    .split(/[,;]/)
    .map((one) => one.replace(ADDRESS, ' ').replace(/["“”]/g, '').replace(/\s+/g, ' ').trim())
    .filter((one) => /[A-Za-z]/.test(one))
/** Words with no address in them. */
const unaddressed = (text: string) => text.replace(/<[^<>]*@[^<>]*>/g, ' ').replace(ADDRESS, ' ').replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.;:])/g, '$1').trim()

/** A line of an email's head: "From:", "To:" and the rest, as Gmail and Outlook print them. */
const HEAD = /^(from|to|cc|bcc|sent|date|subject)\s*:\s*(.*)$/i
/** Gmail's printed head of an email: who it is from, with their address, and then the day it was sent. */
const GMAIL = /^(.*?)\s*<[^<>\s]+@[^<>\s]+>\s+(.*\d.*)$/
/** What a printed thread has that is nobody's words: the page's own head and foot, Gmail's name for itself and its
 * count of the messages, the line between a reply and what it forwards, and the hidden quotation. */
const NOT_WORDS = [/^gmail\b(?!\s*:)/i, /^\d+ messages?$/i, /^-{2,}\s*(original message|forwarded message)\s*-{2,}$/i, /^\[quoted text hidden\]$/i, /^https?:\/\/\S+(\s+\d+\/\d+)?$/i, /^\d+\/\d+$/, /^\d{1,2}\/\d{1,2}\/\d{2,4},\s+\d{1,2}:\d{2}\s*[ap]m\b/i]
/** The line a reply quotes what it answers under ("On Mon, Nov 16, 2026 at 4:20 PM Niv <…> wrote:"). */
const QUOTES = /^on\b.{6,240}(\bwrote:|@[^\s<>]+>)$/i

/** The most a field of Mail's lists holds (store/shared/lists/mail.ts). */
const fieldMost = (list: string, field: string, otherwise: number) => collectionOf(list)?.fields.find((one) => one.id === field)?.max ?? otherwise

/** A PDF's words as a thread (`wordsOf`: a line to each, and an empty line where a paragraph ends), with the PDF's
 * own title and its file's name for a subject where the words give none. As many emails as `most`, each as long as
 * an email can be: what was left out is counted. */
export function threadOf(lines: readonly string[], title = '', fileName = '', most = 200): Thread {
  type Reading = { from: string; to: string; cc: string; at: string; subject: string; paragraphs: string[][]; head: boolean; quoting: boolean }
  const made: Reading[] = []
  const begin = (): Reading => {
    const one: Reading = { from: '', to: '', cc: '', at: '', subject: '', paragraphs: [], head: true, quoting: false }
    made.push(one)
    return one
  }
  const isGmail = (line: string) => {
    const found = GMAIL.exec(line)
    return found && !HEAD.test(line) && !QUOTES.test(line) && sentOf(found[2]!) ? found : null
  }
  /** Where there is a head to any email, what comes before the first is no email's: the thread's heading, as Gmail prints it. */
  const anyHead = lines.some((line) => HEAD.test(line.trim()) || !!isGmail(line.trim()))
  const before: string[] = []
  let now: Reading | null = null
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) {
      if (now && !now.head && !now.quoting) now.paragraphs.push([])
      continue
    }
    if (NOT_WORDS.some((re) => re.test(line))) continue
    const gmail = isGmail(line)
    if (gmail) {
      now = begin()
      now.from = namesOf(gmail[1]!).join(', ')
      now.at = sentOf(gmail[2]!)
      continue
    }
    const head = HEAD.exec(line)
    // (a "From:" begins the next email, once this one has anything of its own; the rest are this one's head, and in
    // the middle of an email are its words)
    if (head && (!now || now.head || head[1]!.toLowerCase() === 'from')) {
      const key = head[1]!.toLowerCase()
      const said = head[2]!.trim()
      if (!now || (key === 'from' && (now.from || !now.head))) now = begin()
      if (key === 'from') now.from = namesOf(said).join(', ')
      else if (key === 'to') now.to = namesOf(said).join(', ')
      else if (key === 'cc' || key === 'bcc') now.cc = [now.cc, ...namesOf(said)].filter(Boolean).join(', ')
      else if (key === 'sent' || key === 'date') now.at = sentOf(said)
      else now.subject = unaddressed(said)
      continue
    }
    if (!now && anyHead) {
      before.push(line)
      continue
    }
    now ??= begin()
    now.head = false
    // (what a reply quotes is the email it answers, which is in the thread already)
    if (QUOTES.test(line)) now.quoting = true
    if (now.quoting || /^>/.test(line)) continue
    if (!now.paragraphs.length) now.paragraphs.push([])
    now.paragraphs[now.paragraphs.length - 1]!.push(unaddressed(line))
  }
  // Each email's paragraphs: a paragraph's lines joined, and a word broken over two lines made one again
  const room = fieldMost(EMAILS_LIST, 'body', 6000)
  const count = (text: string) => (text.match(/\S+/g) ?? []).length
  let words = 0
  let emails = made
    .map((one) => {
      const paragraphs = one.paragraphs.map((lines) => lines.filter(Boolean).reduce((all, line) => (!all ? line : /[a-z]-$/.test(all) && /^[a-z]/.test(line) ? `${all.slice(0, -1)}${line}` : `${all} ${line}`), '')).filter(Boolean)
      let body = paragraphs.join('\n\n')
      if (body.length > room) {
        // (as much as an email holds, whole paragraphs where it can)
        let kept = paragraphs.slice()
        while (kept.length > 1 && kept.join('\n\n').length > room) kept = kept.slice(0, -1)
        let short = kept.join('\n\n')
        if (short.length > room) short = `${short.slice(0, room - 1).replace(/\s+\S*$/, '')}…`
        words += count(body) - count(short)
        body = short
      }
      return { from: one.from.slice(0, fieldMost(EMAILS_LIST, 'from', 80)), to: one.to.slice(0, fieldMost(EMAILS_LIST, 'to', 200)), cc: one.cc, at: one.at, subject: one.subject, body }
    })
    .filter((one) => one.body || one.from || one.to)
  // Oldest first: a thread printed newest first (as a chain of replies is) is turned round
  const dated = emails.filter((one) => one.at)
  if (dated.length >= 2 && dated[0]!.at > dated[dated.length - 1]!.at) emails.reverse()
  const left = Math.max(0, emails.length - most)
  if (left) {
    words += emails.slice(most).reduce((sum, one) => sum + count(one.body), 0)
    emails = emails.slice(0, most)
  }
  // Its subject: the thread's own, else the PDF's title, else its first heading, else the file's name
  const own = title.replace(/^gmail\s*-\s*/i, '').trim()
  let subject = emails.find((one) => one.subject)?.subject || (own && !MADE_UP.test(own) ? own : '') || before[0] || ''
  if (!subject && !anyHead && emails[0]) {
    // (no head anywhere: the first line is the heading, where it is short enough to be one, and is not said twice)
    const first = lines.find((one) => one.trim())?.trim() ?? ''
    if (first && first.length <= 140 && emails[0].body.startsWith(first)) {
      subject = first
      emails[0].body = emails[0].body.slice(first.length).replace(/^\s+/, '')
    }
  }
  subject = unaddressed(subject || fileName.replace(/\.pdf$/i, '').replace(/_+/g, ' ').trim()).slice(0, fieldMost(EXCHANGES_LIST, 'subject', 140))
  const people = [...new Set(emails.flatMap((one) => [one.from, ...one.to.split(/,\s*/), ...one.cc.split(/,\s*/)]).map((name) => name.trim()).filter(Boolean))]
  return { subject, emails: emails.map(({ from, to, at, body }) => ({ from, to, at, body })), people, cut: { emails: left, words } }
}

/** "Import PDF…", in Mail's exchanges: a new exchange, first in the list, under Niv's Emails, filled in from a PDF of
 * its emails as far as the PDF allows, for the team to put right and save. Its id, to open it, and what was left
 * out for length; or what to say. */
export async function addPdfExchange(file: File): Promise<Asked<{ id: string; cut: Thread['cut'] }>> {
  const exchanges = collectionOf(EXCHANGES_LIST)!
  const emails = collectionOf(EMAILS_LIST)!
  if (listOf(EXCHANGES_LIST).length >= exchanges.most) return { ok: false, problem: `${exchanges.name} can hold ${exchanges.most}. Delete one first.` }
  const room = emails.most - listOf(EMAILS_LIST).length
  if (room < 1) return { ok: false, problem: `Mail can hold ${emails.most} emails. Delete some first.` }
  const read = await readPdf(file)
  if (!read.ok) return read
  if (!read.lines.length) return { ok: false, problem: 'That PDF has no words to read: it may be pictures of pages, a scan. Type the exchange in instead.' }
  const thread = threadOf(wordsOf(read.lines), read.title, file.name, room)
  const newest = thread.emails[thread.emails.length - 1]
  const said = (newest?.body.split('\n\n')[0] ?? '').replace(/\s+/g, ' ')
  const firstMost = fieldMost(EXCHANGES_LIST, 'first', 200)
  // (what the inbox's row says: who the newest email is from, its first words, and its day)
  const id = addFilled(
    EXCHANGES_LIST,
    {
      subject: thread.subject,
      from: (newest?.from || thread.emails.find((one) => one.from)?.from || '').slice(0, fieldMost(EXCHANGES_LIST, 'from', 80)),
      first: said.length > firstMost ? `${said.slice(0, firstMost - 1).replace(/\s+\S*$/, '')}…` : said,
      date: newest?.at.slice(0, 10) ?? '',
      shelf: 'niv',
      people: thread.people.join('\n').slice(0, fieldMost(EXCHANGES_LIST, 'people', 1000)),
    },
    { first: true },
  )
  if (!id) return { ok: false, problem: 'It could not be added. Reload, and try again.' }
  addItems(
    EMAILS_LIST,
    thread.emails.map((one) => ({ exchange: id, ...one })),
  )
  return { ok: true, id, cut: thread.cut }
}

// (for the checks, tests/checks/settings-importers.cjs: a thread read from words alone, with no PDF)
if (typeof window !== 'undefined') (window as unknown as { __shrugMailPdf?: unknown }).__shrugMailPdf = { threadOf, sentOf, namesOf }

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

// ---- Messages: several at once (Dom, 7 Dec: "we need a simple way to add multiple messages. This could be
// manually adding copy/author")

/** Who said a message, and what; and, of a post on X, where it is, its poster's picture, and whether it is set as
 * the post the conversation is about. */
export interface Said {
  by: string
  text: string
  me?: true
  from?: string
  picture?: string
  card?: true
}
/** Messages typed or pasted, one to a line, each as "Name: message": who said each and what, in their order. A
 * line with no name at its start is the next message from whoever spoke last (and has no name, where nobody
 * has spoken yet: the sheet asks for one). */
export function messagesIn(text: string): Said[] {
  const said: Said[] = []
  let by = ''
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    // (a name is short, and is not the start of an address: "https://…" is words)
    const named = /^([^:/]{1,60}):\s+(\S.*)$/.exec(line)
    if (named) by = named[1]!.trim()
    said.push({ by, text: named ? named[2]!.trim() : line })
  }
  return said
}
/** Messages put at the foot of a conversation, in their order, to be checked and saved like any other change: how
 * many went in (fewer than were given where the list is full). Shrug's own are from "Shrug". */
export function addMessages(conversation: string, messages: readonly Said[]): number {
  const fields = collectionOf(LINES)?.fields ?? []
  const most = (id: string, otherwise: number) => fields.find((field) => field.id === id)?.max ?? otherwise
  return addItems(
    LINES,
    messages.map((one) => ({ conversation, by: (one.me ? 'Shrug' : one.by).slice(0, most('by', 60)), words: one.text.slice(0, most('words', 4000)), from: one.from ?? '', picture: one.picture ?? '', card: one.card === true })),
  ).length
}

// ---- Messages: a post on X as a message (Dom, 8 Dec: "Needs to support twitter style uploads like we did for the
// Sarah Guo conversation. Best way to do this is probably copying tweet-by-tweet in Notion")

/** A post read from X as a message: who posted it, its words, where it is and their picture. */
export const saidOf = (post: Post): Said => ({ by: post.by.name, text: post.text.map((run) => run.t).join('').trim() || post.url, from: post.url, picture: post.by.picture })

/** Whether a conversation has nothing said in it yet: the first post added to it is the one it is about. */
const empty = (conversation: string) => !listOf(LINES).some((item) => item.conversation === conversation)

/** "+ Add Tweet…" in a conversation: the post read from X, at the foot of the conversation, as a message from
 * whoever posted it. The first thing in a conversation is set as the post it is about. */
export async function addPost(conversation: string, link: string): Promise<Asked<{ by: string }>> {
  const got = await importTweet(link)
  if (!got.ok) return got
  if (!roomForMessages()) return { ok: false, problem: 'Messages is full. Delete some first.' }
  const said = saidOf(got.post)
  return addMessages(conversation, [{ ...said, ...(empty(conversation) ? { card: true as const } : {}) }]) ? { ok: true, by: said.by } : { ok: false, problem: 'It could not be added. Reload, and try again.' }
}

/** The messages of a Notion page with each link to a post on X read from X (one at a time, as the server asks X
 * no faster): a post becomes a message from whoever posted it, with their picture. One X does not answer for stays
 * as the page had it, its link as its words. `told` hears how far along it is. Where the conversation is empty and
 * the page begins with a post, that post is the one the conversation is about. */
export async function withPosts(conversation: string, messages: readonly Message[], told: (done: number, of: number) => void): Promise<{ messages: Said[]; read: number; missed: number }> {
  const posts = messages.filter((one) => one.post)
  let done = 0
  let missed = 0
  const out: Said[] = []
  for (const one of messages) {
    if (!one.post) {
      out.push({ by: one.by, text: one.text, ...(one.me ? { me: true as const } : {}) })
      continue
    }
    told(done, posts.length)
    const got = await importTweet(one.post)
    done++
    if (got.ok) out.push(saidOf(got.post))
    else {
      missed++
      out.push({ by: one.by, text: one.text })
    }
  }
  told(done, posts.length)
  if (out[0]?.from && empty(conversation)) out[0] = { ...out[0], card: true }
  return { messages: out, read: done - missed, missed }
}
/** How many more messages the list can hold. */
export const roomForMessages = () => Math.max(0, (collectionOf(LINES)?.most ?? 0) - listOf(LINES).length)
