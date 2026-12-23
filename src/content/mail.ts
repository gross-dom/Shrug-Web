import { EXCHANGES, type Email, type Exchange, type Led } from '../data/mail'
import type { Adapter, Item } from '../os/content'
import { mailAsks } from '../os/mail'
import { each, slug } from './ids'

// Mail: its exchanges (data/mail.ts), in the order All lists them, and the emails of each, one to a row, filed under
// their exchange, oldest first (Dom, 8 Dec: "Break this out into individual emails to reduce the likelihood of
// formatting issues. Email 1, 2, 3 etc."). They are two lists, and an exchange is made of both: so each is kept
// here as it was last set, and the exchanges the app reads (EXCHANGES) are made again from the two, in place,
// whichever of them is drawn. An exchange with no email shown is left out of Mail until it has one.
//
// Who was in an exchange is typed one to a line, a name, a comma and where they are from ("Niv, Shrug"), or the
// name alone; an email's paragraphs with a blank line between them (a line of its own inside one is kept: a list,
// a sign-off); when it was sent as a day and a time ("2026-11-18 09:14"), or in any other words, which are then
// shown as they are typed ("February 2022", "6:35 AM"). What the fields do not say (what on the desk shows what an
// exchange led to; that no more than its month is known) is kept by the exchange's id; a new one has nothing there.
// An email's "Sent" as it was built is kept by the email's id, so that one built with nothing known of when it was
// sent still says nothing, while one typed empty is the exchange's day, as its field says.

/** A day, as year-month-day, that is one. */
const DAY = /^\d{4}-\d{2}-\d{2}$/
const isDay = (day: string) => DAY.test(day) && !Number.isNaN(Date.parse(`${day}T12:00:00Z`))
/** When an email was sent, as it is typed: a day, and a time to the minute (to the second, where it has seconds). */
const AT = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
const LEDS: readonly string[] = ['Investment', 'Intro', 'Hire', 'Drop'] satisfies Led[]

const atText = (at: string) => at.replace('T', ' ').replace(/(\d{2}:\d{2}):00$/, '$1')
/** When an email was sent, from what is typed: a time left out is noon. Null where it is no day. */
function atOf(typed: string): string | null {
  const found = AT.exec(typed.trim())
  if (!found || !isDay(found[1]!)) return null
  const [, day, hour, minute, second] = found
  if (hour === undefined) return `${day}T12:00:00`
  if (Number(hour) > 23 || Number(minute) > 59 || Number(second ?? 0) > 59) return null
  return `${day}T${hour.padStart(2, '0')}:${minute}:${second ?? '00'}`
}
/** An email's paragraphs, from what is typed: a blank line between two; a line of its own inside one stays one
 * (Mail draws it so: a numbered list, a sign-off under a name). */
const paragraphsOf = (text: string) =>
  text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/[ \t]*\n[ \t]*/g, '\n').trim())
    .filter(Boolean)
/** What an email's "Sent" says in its row: its own words where it has them (which may be none), or its day and time. */
const sentText = (email: Email) => email.when ?? atText(email.at)

const peopleText = (people: Exchange['people']) => people.map((person) => (person.of ? `${person.name}, ${person.of}` : person.name)).join('\n')
const peopleOf = (text: string): Exchange['people'] =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const comma = line.indexOf(',')
      return comma < 0 ? { name: line, of: '' } : { name: line.slice(0, comma).trim(), of: line.slice(comma + 1).trim() }
    })

/** The exchanges' ids in the list, as built: made from each one's own id. */
const idsOf = (exchanges: readonly Exchange[]) => each(exchanges.map((x) => slug(x.id, 56)))
/** An email's id, as built: its exchange's, and its place there (from 1). */
const emailId = (exchange: string, at: number) => `${exchange}.${at + 1}`

const exchangesOf = (exchanges: readonly Exchange[]): Item[] => {
  const ids = idsOf(exchanges)
  return exchanges.map((x, i) => ({
    id: ids[i]!,
    shown: true,
    subject: x.subject,
    from: x.from,
    first: x.first,
    shelf: x.shelf,
    date: x.date,
    led: x.led ?? 'none',
    ledTo: x.ledTo ?? '',
    topic: x.topic ?? '',
    source: x.source?.says ?? '',
    sourceLink: x.source?.url ?? '',
    locked: !!x.locked,
    people: peopleText(x.people),
  }))
}
const emailsOf = (exchanges: readonly Exchange[]): Item[] => {
  const ids = idsOf(exchanges)
  return exchanges.flatMap((x, i) => x.emails.map((email, at) => ({ id: emailId(ids[i]!, at), shown: true, exchange: ids[i]!, from: email.from, to: email.to, at: sentText(email), body: email.body.join('\n\n') })))
}

/** What the site was built with: an exchange keeps, by its id, what the fields do not say. */
const BUILT_EXCHANGES = EXCHANGES.map((x) => ({ ...x, people: x.people.map((one) => ({ ...one })), emails: x.emails.map((email) => ({ ...email, body: [...email.body] })) }))
const BUILT = new Map<string, Exchange>(idsOf(BUILT_EXCHANGES).map((id, i) => [id, BUILT_EXCHANGES[i]!]))
/** Each email as it was built, by its id. */
const BUILT_EMAILS = new Map<string, Email>(idsOf(BUILT_EXCHANGES).flatMap((id, i) => BUILT_EXCHANGES[i]!.emails.map((email, at): [string, Email] => [emailId(id, at), email])))

/** The two lists as last drawn; null: as built. */
let exchangesSet: Item[] | null = null
let emailsSet: Item[] | null = null

function remakeExchanges() {
  const emails = emailsSet ?? emailsOf(BUILT_EXCHANGES)
  EXCHANGES.splice(
    0,
    EXCHANGES.length,
    ...(exchangesSet ?? exchangesOf(BUILT_EXCHANGES)).flatMap((item): Exchange[] => {
      const was = BUILT.get(item.id)
      // (a day that is not one would be drawn as no day at all: until it is one, the exchange keeps the one it had, or is not shown)
      const date = isDay(String(item.date)) ? String(item.date) : was?.date
      if (!date) return []
      const from = String(item.from)
      const shelf = item.shelf === 'fame' ? 'fame' : 'niv'
      const led = shelf === 'niv' && LEDS.includes(String(item.led)) ? (item.led as Led) : undefined
      const says = String(item.source)
      const url = String(item.sourceLink)
      // (an email that says nothing of who sent it is from whoever the exchange is from. When it was sent: left as it
      // was built, it is as it was built; typed as a day, it is that day; typed in other words, it says those and is
      // put on the exchange's day; left empty, it was sent on the exchange's day)
      const its: Email[] = emails
        .filter((one) => one.exchange === item.id)
        .map((one) => {
          const typed = String(one.at ?? '').trim()
          const built = BUILT_EMAILS.get(one.id)
          const sent = built && typed === sentText(built) ? { at: built.at, ...(built.when !== undefined ? { when: built.when } : {}) } : (atOf(typed) ?? null)
          const when = typeof sent === 'string' ? { at: sent } : (sent ?? { at: `${date}T12:00:00`, ...(typed ? { when: typed } : {}) })
          return { from: String(one.from).trim() || from, to: String(one.to).trim(), ...when, body: paragraphsOf(String(one.body)) }
        })
        .filter((email) => email.body.length || email.to)
      if (!its.length) return []
      return [
        {
          id: was?.id ?? item.id,
          shelf,
          from,
          subject: String(item.subject),
          first: String(item.first),
          ...(led ? { led } : {}),
          ...(String(item.topic ?? '').trim() ? { topic: String(item.topic).trim() } : {}),
          locked: item.locked === true,
          date,
          // (that no more than its month is known holds while its day is the one it was built with)
          ...(was?.when && was.date === date ? { when: was.when } : {}),
          ...(led && item.ledTo ? { ledTo: String(item.ledTo) } : {}),
          ...(says && url ? { source: { says, url } } : {}),
          ...(was?.opens ? { opens: was.opens } : {}),
          people: peopleOf(String(item.people)),
          emails: its,
        },
      ]
    }),
  )
}

/** Mail: its exchanges, what each is and who was in it, newest first. */
export const mail: Adapter = {
  id: 'mail.exchanges',
  built: () => exchangesOf(EXCHANGES),
  draw: (items) => {
    exchangesSet = items
    remakeExchanges()
  },
}

/** Mail: the emails of each exchange, oldest first. */
export const mailEmails: Adapter = {
  id: 'mail.emails',
  built: () => emailsOf(EXCHANGES),
  draw: (items) => {
    emailsSet = items
    remakeExchanges()
  },
}

/** Mail: whether it asks for its password (Dom, 8 Dec: "Mail has a password. Add an option to remove it."). */
export const mailOptions: Adapter = {
  id: 'mail.options',
  built: () => [{ id: 'mail', shown: true, asks: mailAsks.get() }],
  draw: (items) => mailAsks.set(items[0]?.asks !== false),
}
