import { PEOPLE } from './people'

// Mail: email exchanges, to be read and nothing more (design/v1, "Mail"), under two splits and All (Dom, 2 Dec:
// "The new category names inside the Superhuman app are: All | Niv’s Emails | Hall of Fame (Hall of fame is the
// best of leaked emails including Josh Kushner to employees + Steve Jobs to Adobe)"):
//
// - Niv’s Emails: twenty exchanges of Niv's that led to something (NIV, below).
// - Hall of Fame: well-known emails that have been made public (FAME, below). Each is a real person's words, so
//   one goes in only from a text Dom supplies, with where it was made public; none is written from memory. It is
//   empty until those texts come.
// - All: both, newest first (EXCHANGES).
//
// Niv's twenty:
// The copy is templated for now, as the design has it: a sender, a subject and the lines of each email are
// in [square brackets], and stand where the real exchanges will go, with addresses and personal details
// removed. Mail is public, except an exchange that says it is `locked`: that one is listed to everyone and
// read only by someone logged in (Dom, 27 Nov). To put a real exchange in, replace a row of EXCHANGES: who it was
// from, its subject, its first line, what it led to (which is also the split it is filed under), its date,
// one line on what happened because of it, who was in it, and the emails themselves, oldest first.

/** What one of Niv's exchanges led to: the tag on its row. */
export type Led = 'Investment' | 'Intro' | 'Hire' | 'Drop'

/** The two splits an exchange can be under. */
export type Shelf = 'niv' | 'fame'

export interface Email {
  from: string
  to: string
  /** When it was sent, as a date and time. */
  at: string
  /** Its paragraphs. */
  body: string[]
}

export interface Exchange {
  id: string
  /** The split it is under: Niv’s Emails, or Hall of Fame. */
  shelf: Shelf
  from: string
  subject: string
  /** The first line of the newest email, as the inbox shows it. */
  first: string
  /** What it led to (Niv's alone): the tag on its row. */
  led?: Led
  /** The day of the newest email. */
  date: string
  /** One line: what happened because of this exchange, and how soon (Niv's alone). */
  ledTo?: string
  /** Where it was made public (Hall of Fame's alone): a line saying so, and the page. */
  source?: { says: string; url: string }
  /** Something on the desktop that shows what it led to: a company in the Portfolio, or the VIP Store. */
  opens?: { company: string } | { app: 'store' }
  /** Who was in it, and where each is from. */
  people: { name: string; of: string }[]
  emails: Email[]
  /** It is for someone logged in: anyone else sees who it was from and its subject, with a lock, and is asked to log in to read it. */
  locked?: boolean
}

export const SPLITS: { id: 'all' | Shelf; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'niv', label: 'Niv’s Emails' },
  { id: 'fame', label: 'Hall of Fame' },
]

/** The mailboxes 2002's Mail has (apps/EraMailApp.tsx): Niv's exchanges by what they led to, as the splits were
 * until 2 Dec. That year is paused, and keeps them. */
export const ERA_BOXES: { id: 'all' | Led; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'Investment', label: 'Investments' },
  { id: 'Intro', label: 'Intros' },
  { id: 'Hire', label: 'Hires' },
  { id: 'Drop', label: 'Drops' },
]

// ---- The template: twenty rows, as the design lists them

const WHO = ['Founder', 'Investor', 'Operator', 'Creator', 'Athlete']
const SUBJECTS = ['Intro: [Founder] and [Investor]', 'Re: [Company] seed round', 'Quick favor', 'Re: the [role] search', '[Drop] is on its way', 'Following up from [event]', 'Re: thoughts on the deck?', 'You two should meet', 'Re: allocation', 'A small thank-you']
const LED: Led[] = ['Investment', 'Intro', 'Investment', 'Hire', 'Drop', 'Intro', 'Investment', 'Intro', 'Investment', 'Drop', 'Intro', 'Hire', 'Investment', 'Drop', 'Intro', 'Investment', 'Hire', 'Intro', 'Drop', 'Investment']
const DAYS = ['2026-11-18', '2026-11-11', '2026-10-30', '2026-10-22', '2026-10-09', '2026-09-27', '2026-09-14', '2026-08-31', '2026-08-12', '2026-07-29', '2026-07-08', '2026-06-20', '2026-06-02', '2026-05-19', '2026-05-06', '2026-04-23', '2026-04-04', '2026-03-17', '2026-02-26', '2026-02-03']

const before = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

export const NIV: Exchange[] = DAYS.map((day, i) => {
  const from = `[${WHO[i % WHO.length]} ${String(i + 1).padStart(2, '0')}]`
  return {
    id: `exchange-${i + 1}`,
    shelf: 'niv',
    from,
    subject: SUBJECTS[i % SUBJECTS.length]!,
    first: '[First line of the email, as written.]',
    led: LED[i]!,
    // (in the template, the ones that led to an investment are the ones kept for someone logged in: seven of the twenty)
    locked: LED[i] === 'Investment',
    date: day,
    ledTo: '[One line: what happened because of this exchange, and how soon.]',
    people: [
      { name: 'Niv', of: 'Shrug' },
      { name: '[Founder]', of: '[Company]' },
      { name: from, of: '[Firm]' },
    ],
    emails: [
      { from, to: 'Niv', at: `${before(day, 2)}T16:20:00`, body: ['[First line of the earlier email.]'] },
      { from: 'Niv', to: from, at: `${before(day, 1)}T08:05:00`, body: ['[First line of the reply.]'] },
      { from: 'Niv', to: `[Founder], ${from}`, at: `${day}T09:14:00`, body: ['[The email, as written. Addresses and personal details are removed.]', '[Second paragraph.]'] },
      { from: '[Founder]', to: `Niv, ${from}`, at: `${day}T09:52:00`, body: ['[The reply, as written.]'] },
    ],
  }
})

// ---- Hall of Fame: emails that have been made public
//
// One is put in as a `Famous`: its subject, where it was made public (a line, and the page), and its emails,
// oldest first, each with who wrote it, to whom, when, and its paragraphs, word for word from the text Dom
// supplies. Nothing is put here from memory. (Dom has named two, Josh Kushner's to his employees and Steve Jobs's
// exchange with Adobe; their texts are asked of him.)

export interface Famous {
  /** How its address names it: `?open=mail&at=<id>`. */
  id: string
  subject: string
  /** Where it was made public: "Published by …, 2005", and the page. */
  source: { says: string; url: string }
  /** Its emails, oldest first. */
  emails: Email[]
}

/** The Hall of Fame's emails. Empty until their texts are supplied. */
const FAMOUS: Famous[] = []

/** A famous email as Mail lists one: from whoever wrote the first of it, on the day of the last. It led to
 * nothing here and carries no tag; and it is anyone's to read, never locked. */
const asExchange = (one: Famous): Exchange => {
  const last = one.emails[one.emails.length - 1]
  return {
    id: one.id,
    shelf: 'fame',
    from: one.emails[0]?.from ?? '',
    subject: one.subject,
    first: last?.body[0] ?? '',
    date: (last?.at ?? '').slice(0, 10),
    source: one.source,
    people: [...new Set(one.emails.flatMap((email) => [email.from, ...email.to.split(/,\s*/)]))].map((name) => ({ name, of: '' })),
    emails: one.emails,
  }
}

export const FAME: Exchange[] = FAMOUS.map(asExchange)

/** All of them, newest first: what All shows. */
export const EXCHANGES: Exchange[] = [...NIV, ...FAME].sort((a, b) => b.date.localeCompare(a.date))

/** Inbox Zero's line: a sentence from the testimonials about how quick Shrug is to answer, in its speaker's own words. */
const zeroLine = () => {
  for (const person of PEOPLE) {
    const sentence = person.quote?.match(/[^.!?]*\bresponsive\b[^.!?]*[.!?]/i)?.[0]?.trim()
    if (sentence) return { words: sentence, by: person.name }
  }
  return null
}
export let ZERO_LINE = zeroLine()

/** Inbox Zero's line found again, in the testimonials as Shrug's team has set them in Settings (src/content/messages.ts). */
export function drawZeroLine() {
  ZERO_LINE = zeroLine()
}
