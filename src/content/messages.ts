import { fitChat } from '../apps/chat'
import { remakeEditions } from '../data/editions'
import { drawFounders } from '../data/founders'
import { drawZeroLine } from '../data/mail'
import { drawOnePager } from '../data/onepager'
import { drawPeople, PEOPLE, type Person, type Relation } from '../data/people'
import type { Adapter } from '../os/content'
import { each, slug } from './ids'

/** Each of the three ways someone knows Shrug, as a switch in the list. */
const SWITCH: Record<Relation, string> = { F: 'backed', L: 'backs', C: 'coinvestor' }
const RELATIONS = Object.keys(SWITCH) as Relation[]
/** What the site was built with, by id: a person keeps what Settings does not set (their photograph). */
const BUILT = new Map<string, Person>()

/** Messages: the testimonials (data/people.ts), one reply to each person in the group chat. Someone new has no
 * photograph, and is shown by their initials, as anyone without one is. */
export const messages: Adapter = {
  id: 'messages.testimonials',
  built: () => {
    const ids = each(PEOPLE.map((person) => slug(person.name)))
    ids.forEach((id, i) => BUILT.set(id, { ...PEOPLE[i]! }))
    return PEOPLE.map((person, i) => ({ id: ids[i]!, shown: true, name: person.name, role: person.role, ...Object.fromEntries(RELATIONS.map((r) => [SWITCH[r], person.relations.includes(r)])), quote: person.quote ?? '' }))
  },
  draw: (items) => {
    drawPeople(
      items.map((item): Person => {
        const was = BUILT.get(item.id)
        const relations = RELATIONS.filter((r) => item[SWITCH[r]] === true)
        // (in the order they were given in, where they are the same ones)
        const same = was && was.relations.length === relations.length && relations.every((r) => was.relations.includes(r))
        return { name: String(item.name), role: String(item.role), relations: same ? was.relations : relations, quote: String(item.quote) || null, photo: was?.photo ?? null }
      }),
    )
    // What is worked out from them: the conversation's place in itself, who speaks for which company, and the
    // Library's, Mail's and the one-pager's lines from what they said
    fitChat()
    drawFounders()
    remakeEditions()
    drawZeroLine()
    drawOnePager()
  },
  // (the portfolio's cards and the Terminal name who speaks for a company; About and the one-pager count them;
  // Mail's Inbox Zero quotes one; Netflix's "In Their Words" is made of them)
  also: ['finder', 'terminal', 'about', 'mail', 'netflix', 'preview'],
}
