import { EXCHANGES, type Email, type Exchange, type Led } from '../data/mail'
import type { Adapter } from '../os/content'
import { each, slug } from './ids'

// Mail: its exchanges (data/mail.ts), in the order All lists them. Who was in one and its emails are typed in
// Settings as plain words (the fields' hints, store/shared/lists/mail.ts, say how to whoever types them):
//
//   Niv, Shrug                        who was in it: a name, a comma, where they are from; one to a line
//
//   From: [Founder 01]                an email: who it is from, to whom, and when (a day, and a time if it has one),
//   To: Niv                           then its paragraphs, a blank line between them
//   At: 2026-11-16 16:20
//   [First line of the earlier email.]
//   ---                               and the next email, oldest first
//
// Every exchange today can be said so, and is read back as it was. What the fields do not say (what on the desk
// shows what it led to) is kept by the exchange's id; a new one has nothing there.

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

/** An exchange's emails, as they are typed. */
export const emailsText = (emails: readonly Email[]) => emails.map((email) => [`From: ${email.from}`, `To: ${email.to}`, `At: ${atText(email.at)}\n${email.body.join('\n\n')}`].join('\n')).join('\n---\n')

/** What is typed, as an exchange's emails. An email that says nothing of who sent it is from whoever the exchange is
 * from, and one that says nothing of when, or not as a day, was sent on the exchange's day. */
export function emailsOf(text: string, from: string, date: string): Email[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*-{3,}\s*(?:\n|$)/)
    .map((part) => {
      const lines = part.split('\n')
      const head: Record<string, string> = {}
      while (lines.length) {
        const found = /^\s*(From|To|At):\s*(.*)$/i.exec(lines[0]!)
        if (!found) break
        head[found[1]!.toLowerCase()] = found[2]!.trim()
        lines.shift()
      }
      const body = lines
        .join('\n')
        .split(/\n\s*\n/)
        .map((paragraph) => paragraph.replace(/\s*\n\s*/g, ' ').trim())
        .filter(Boolean)
      return { from: head.from || from, to: head.to ?? '', at: atOf(head.at ?? '') ?? `${date}T12:00:00`, body }
    })
    .filter((email) => email.body.length || email.to)
}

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

/** What the site was built with, by id: an exchange keeps what the fields do not say. */
const BUILT = new Map<string, Exchange>()

export const mail: Adapter = {
  id: 'mail.exchanges',
  built: () => {
    const ids = each(EXCHANGES.map((x) => slug(x.id, 64)))
    ids.forEach((id, i) => BUILT.set(id, { ...EXCHANGES[i]! }))
    return EXCHANGES.map((x, i) => ({
      id: ids[i]!,
      shown: true,
      subject: x.subject,
      from: x.from,
      first: x.first,
      shelf: x.shelf,
      date: x.date,
      led: x.led ?? 'none',
      ledTo: x.ledTo ?? '',
      source: x.source?.says ?? '',
      sourceLink: x.source?.url ?? '',
      locked: !!x.locked,
      people: peopleText(x.people),
      emails: emailsText(x.emails),
    }))
  },
  draw: (items) =>
    void EXCHANGES.splice(
      0,
      EXCHANGES.length,
      ...items.flatMap((item): Exchange[] => {
        const was = BUILT.get(item.id)
        // (a day that is not one would be drawn as no day at all: until it is one, the exchange keeps the one it had, or is not shown)
        const date = isDay(String(item.date)) ? String(item.date) : was?.date
        if (!date) return []
        const from = String(item.from)
        const shelf = item.shelf === 'fame' ? 'fame' : 'niv'
        const led = shelf === 'niv' && LEDS.includes(String(item.led)) ? (item.led as Led) : undefined
        const says = String(item.source)
        const url = String(item.sourceLink)
        const emails = emailsOf(String(item.emails), from, date)
        if (!emails.length) return []
        return [
          {
            id: was?.id ?? item.id,
            shelf,
            from,
            subject: String(item.subject),
            first: String(item.first),
            ...(led ? { led } : {}),
            locked: item.locked === true,
            date,
            ...(led && item.ledTo ? { ledTo: String(item.ledTo) } : {}),
            ...(says && url ? { source: { says, url } } : {}),
            ...(was?.opens ? { opens: was.opens } : {}),
            people: peopleOf(String(item.people)),
            emails,
          },
        ]
      }),
    ),
}
