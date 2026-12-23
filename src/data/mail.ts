import { LETTERS } from './mail-letters'
import { PEOPLE } from './people'

// Mail: email exchanges, to be read and nothing more (design/v1, "Mail"), under two splits and All (Dom, 2 Dec:
// "The new category names inside the Superhuman app are: All | Niv’s Emails | Hall of Fame (Hall of fame is the
// best of leaked emails including Josh Kushner to employees + Steve Jobs to Adobe)"):
//
// - Niv’s Emails: Niv's own (seven, each an excerpt), listed by who it was to.
// - Hall of Fame: well-known emails that have been made public (thirty-nine). Each is a real person's words, so
//   one goes in only from a text Dom supplies; none is written from memory.
// - All: both, newest first (EXCHANGES).
//
// The emails are the Human Studio's (VIP Labs' human.vip page; Dom, 23 Dec: "Here are the emails to add into the
// Superhuman / Mail app"): forty-six conversations, sixty-three emails, written out by tools/mail-letters.py as
// ./mail-letters.ts, every word as that page has it. Each carries that page's topic ("Founding", "Deals"), which is
// the tag on its row, and says when it was sent as that page writes it: a day, a month alone ("February 2022"), a
// span of days, a time with no day, or nothing. That is shown as written (`when`); nothing is made up to fill it out.
// No addresses are in them. None is `locked`; one that is, is listed to everyone and read only by someone logged
// in (Dom, 27 Nov), and Shrug's team can say so of any in Settings → Mail.
//
// Until 23 Dec the inbox was twenty templated exchanges, their words in [square brackets], standing where these
// would go. 2002's Mail keeps those (ERA_EXCHANGES, below): that year is paused, and is as it was.

/** What one of Niv's exchanges led to: the tag on its row. */
export type Led = 'Investment' | 'Intro' | 'Hire' | 'Drop'

/** The two splits an exchange can be under. */
export type Shelf = 'niv' | 'fame'

export interface Email {
  from: string
  /** Who it was to, as its line says ("David Ebersman, Chris Cox", "Trae Stephens · cc Palmer Luckey"). Empty where that is not known. */
  to: string
  /** When it was sent, as a date and time: what its emails are in order by, and what is shown where `when` is not given. */
  at: string
  /** When it was sent, as where it comes from writes it ("February 2022", "May 15–17, 2008", "6:35 AM"), shown in place
   * of `at`: empty, nothing is shown, for nothing is known. */
  when?: string
  /** Its paragraphs. */
  body: string[]
}

export interface Exchange {
  id: string
  /** The split it is under: Niv’s Emails, or Hall of Fame. */
  shelf: Shelf
  /** Whose name its row carries: who wrote the first of it; for one Niv sent, who it was to, as his own mailbox lists it. */
  from: string
  subject: string
  /** The first line of the newest email, as the inbox shows it. */
  first: string
  /** What it led to (Niv's alone): the tag on its row. */
  led?: Led
  /** What it is about, in a word ("Founding", "Deals"): the tag on its row, where it says nothing of what it led to. */
  topic?: string
  /** The day of the newest email. */
  date: string
  /** How its row writes that day, where no more than its month is known ("Feb 2022"). */
  when?: string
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

// ---- 2002's twenty: the template the inbox was until the real emails came, as the design lists it
//
// A sender, a subject and the lines of each email are in [square brackets]. The ones that led to an investment are
// for someone logged in: seven of the twenty.

const WHO = ['Founder', 'Investor', 'Operator', 'Creator', 'Athlete']
const SUBJECTS = ['Intro: [Founder] and [Investor]', 'Re: [Company] seed round', 'Quick favor', 'Re: the [role] search', '[Drop] is on its way', 'Following up from [event]', 'Re: thoughts on the deck?', 'You two should meet', 'Re: allocation', 'A small thank-you']
const LED: Led[] = ['Investment', 'Intro', 'Investment', 'Hire', 'Drop', 'Intro', 'Investment', 'Intro', 'Investment', 'Drop', 'Intro', 'Hire', 'Investment', 'Drop', 'Intro', 'Investment', 'Hire', 'Intro', 'Drop', 'Investment']
const DAYS = ['2026-11-18', '2026-11-11', '2026-10-30', '2026-10-22', '2026-10-09', '2026-09-27', '2026-09-14', '2026-08-31', '2026-08-12', '2026-07-29', '2026-07-08', '2026-06-20', '2026-06-02', '2026-05-19', '2026-05-06', '2026-04-23', '2026-04-04', '2026-03-17', '2026-02-26', '2026-02-03']

const before = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

export const ERA_EXCHANGES: Exchange[] = DAYS.map((day, i) => {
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

// ---- Today's: the Human Studio's emails

// None of them is for someone logged in. So that what one that is does can still be gone through, a check names
// the ones it would have so before the page starts (tests/checks/lib.cjs, MAIL_LOCKED; beside the password of its
// own it hands Mail, os/mail.ts). It can only shut more, and only for the browser that asked.
const handed: unknown = typeof window === 'undefined' ? null : (window as unknown as { __shrugMailLock?: { locked?: unknown } }).__shrugMailLock?.locked
const SHUT_FOR_A_CHECK = Array.isArray(handed) ? handed.filter((id): id is string => typeof id === 'string') : []
const TODAY: Exchange[] = LETTERS.map((x) => (SHUT_FOR_A_CHECK.includes(x.id) ? { ...x, locked: true } : x))

/** Niv's own. */
export const NIV: Exchange[] = TODAY.filter((x) => x.shelf === 'niv')

/** The Hall of Fame's: emails that have been made public. */
export const FAME: Exchange[] = TODAY.filter((x) => x.shelf === 'fame')

/** All of them, newest first: what All shows. (Two of a day keep the order the Human Studio has them in.) */
export const EXCHANGES: Exchange[] = [...TODAY].sort((a, b) => b.date.localeCompare(a.date))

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
