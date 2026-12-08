import { GROUP } from '../../store/shared/lists/messages'
import { fitChat } from '../apps/chat'
import { remakeEditions } from '../data/editions'
import { drawFounders } from '../data/founders'
import { drawZeroLine } from '../data/mail'
import { drawOnePager } from '../data/onepager'
import { drawPeople, PEOPLE, type Person, type Relation } from '../data/people'
import { agoAt, drawRooms, GROUP_NAME, nameGroup, ROOMS, senderOf, wordsOf, type Line, type Member, type Room } from '../data/rooms'
import type { Adapter, Item } from '../os/content'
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

// ---- The conversations, and what is said in each (Dom, 7 Dec: "start new conversation, and then we need a
// simple way to add multiple messages"). They are two lists, and a conversation is made of both: so each is
// kept here as it was last set, and the conversations the app reads (data/rooms.ts, ROOMS) are made again from
// the two, in place. Testimonials is one of the conversations, the one the app opens on: it is always there,
// first, and what is set of it here is its name. What is in it is the list above.

/** The conversations the site was built with, by id: one keeps what Settings does not set (its people's pictures). */
const BUILT_ROOMS = new Map<string, Room>(ROOMS.map((room) => [room.id, { ...room, people: room.people.map((one) => ({ ...one })), lines: room.lines.map((line) => ({ ...line })) }]))
const BUILT_NAME = GROUP_NAME
/** A built message's id: its conversation's, and where it stood in it as built. */
const lineId = (room: string, at: number) => `${room}.${at}`
/** Where a message stood in a conversation as built, by its id; -1 for one made in Settings. */
const builtAt = (room: Room | undefined, id: string) => {
  const at = room && id.startsWith(`${room.id}.`) && /^\d+$/.test(id.slice(room.id.length + 1)) ? Number(id.slice(room.id.length + 1)) : -1
  return room && at < room.lines.length ? at : -1
}
const SHRUG = /^shrug( capital)?$/i

/** The two lists as last set; null: as built. */
let conversationsSet: Item[] | null = null
let linesSet: Item[] | null = null
const builtConversations = (): Item[] => [{ id: GROUP, shown: true, name: BUILT_NAME }, ...[...BUILT_ROOMS.values()].map((room) => ({ id: room.id, shown: true, name: room.name }))]
const builtLines = (): Item[] =>
  [...BUILT_ROOMS.values()].flatMap((room) =>
    room.lines.map((line, at) => ({ id: lineId(room.id, at), shown: true, conversation: room.id, by: senderOf(room, line.by), words: wordsOf(line), from: line.from ?? '', picture: (line.from && room.people[line.by]?.picture) || '', card: !!line.link, photo: line.photo ?? '' })),
  )

function remakeRooms() {
  const lines = linesSet ?? builtLines()
  const rooms: Room[] = []
  for (const conversation of conversationsSet ?? builtConversations()) {
    if (conversation.id === GROUP) {
      nameGroup(String(conversation.name) || BUILT_NAME)
      continue
    }
    const was = BUILT_ROOMS.get(conversation.id)
    const people: Member[] = was ? was.people.map((one) => ({ ...one })) : []
    const memberOf = (name: string, picture = '') => {
      if (SHRUG.test(name.trim())) return -1
      const at = people.findIndex((one) => one.name === name)
      // (someone new has the picture their first message came with: a post's, from X)
      if (at < 0) return people.push({ name, ...(picture ? { picture } : {}) }) - 1
      if (picture && !people[at]!.picture) people[at]!.picture = picture
      return at
    }
    /** Where each built message stands now, by where it stood: for the messages that answer it. */
    const now = new Map<number, number>()
    const made: Line[] = []
    /** The posts on X added in Settings, which answer the post the conversation is about, where it begins with one. */
    const posts: Line[] = []
    for (const item of lines) {
      if (item.conversation !== conversation.id) continue
      const at = builtAt(was, item.id)
      const from = at >= 0 ? was!.lines[at]! : null
      const words = String(item.words)
      const by = String(item.by)
      const picture = String(item.picture ?? '')
      const line: Line = from ? { ...from } : { by: memberOf(by, picture) }
      // (a built message's words are as they were set, with what they lead to, until they are changed)
      if (!from || words !== wordsOf(from)) {
        if (words) line.text = [{ t: words }]
        else delete line.text
      }
      if (from && by !== senderOf(was!, from.by)) line.by = memberOf(by, picture)
      // A message that was a post on X (Dom, 8 Dec: "twitter style uploads like we did for the Sarah Guo
      // conversation"): where the post is, which its poster's picture leads to; and, of the one the conversation
      // is about, that it is set as a post. One the site was built with keeps its own where the list has none
      const post = String(item.from ?? '')
      if (post) line.from = post
      if (item.card === true && line.from) line.link = true
      else if (!from) delete line.link
      // (the post's photo, at the head of its card: Dom, 8 Dec, "by adding a photo to make it look more like YouTube embeds")
      const photo = String(item.photo ?? '').trim()
      if (photo) line.photo = photo
      else delete line.photo
      if (!line.text?.length && !line.shots?.length) continue
      if (!from && line.from && !line.link) posts.push(line)
      if (at >= 0) now.set(at, made.length)
      made.push(line)
    }
    // A message that answers one that is here no longer says whom it answered, and their words
    for (const line of made) {
      if (!line.re || !('line' in line.re)) continue
      const to = now.get(line.re.line)
      const answered = was?.lines[line.re.line]
      if (to !== undefined) line.re = { line: to }
      else if (answered) line.re = { by: answered.by, text: wordsOf(answered) }
      else delete line.re
    }
    // (a post added here answers the post the conversation is about, as its replies do in the one that was built)
    if (made[0]?.link) for (const line of posts) if (line !== made[0]) line.re = { line: 0 }
    // (nobody is in a conversation who says nothing in it)
    const said = new Set(made.flatMap((line) => [line.by, line.re && 'by' in line.re ? line.re.by : -1]))
    const kept = people.map((_, at) => at).filter((at) => said.has(at))
    const placeOf = (at: number) => (at < 0 ? -1 : kept.indexOf(at))
    for (const line of made) {
      line.by = placeOf(line.by)
      if (line.re && 'by' in line.re) line.re = { ...line.re, by: placeOf(line.re.by) }
    }
    if (!made.length) continue
    rooms.push({ id: conversation.id, name: String(conversation.name), ago: agoAt(rooms.length), people: kept.map((at) => people[at]!), lines: made })
  }
  drawRooms(rooms)
}

/** Messages: the conversations, their names and their order. A new one is in the list once something is said in it. */
export const conversations: Adapter = {
  id: 'messages.conversations',
  built: builtConversations,
  draw: (items) => {
    conversationsSet = items
    remakeRooms()
  },
}

/** Messages: what is said in each conversation but Testimonials, in its order. */
export const lines: Adapter = {
  id: 'messages.lines',
  built: builtLines,
  draw: (items) => {
    linesSet = items
    remakeRooms()
  },
}
