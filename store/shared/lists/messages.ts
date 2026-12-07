import type { Collection } from '../content.js'

/** Messages: its conversations, and what is said in each (Dom, 7 Dec: "the 'product' here is starting new
 * chats/conversation threads, not adding testimonials — that's one down inside the testimonial group chat").
 *
 * Conversations are the sections. Testimonials is one of them, and what is in it is the list of testimonials,
 * one reply to each person (the desk's src/data/people.ts): a person's photograph is not set here, one Shrug
 * supplied stays with them, and someone new is shown by their initials, as anyone without one is. Every other
 * conversation is made of messages, each with who said it and their words (the desk's src/data/rooms.ts). A
 * message the site was built with keeps what Settings does not set: its pictures, the message it answers, the
 * heading over it, and where it was first said. */
export const GROUP = 'group'
export const MESSAGES: Collection[] = [
  {
    id: 'messages.conversations',
    app: 'messages',
    name: 'Conversations',
    one: 'conversation',
    title: 'name',
    most: 40,
    least: 1,
    note: 'The conversations in the list, in their order under Testimonials, which Messages opens on and always lists first. A conversation with nothing said in it is left out until it has a message.',
    fields: [{ id: 'name', name: 'Name', kind: 'text', max: 60, required: true }],
  },
  {
    id: 'messages.lines',
    app: 'messages',
    name: 'Messages',
    one: 'message',
    title: 'by',
    line: 'words',
    most: 900,
    fields: [
      { id: 'conversation', name: 'Shown in', kind: 'ref', list: 'messages.conversations', hint: 'The conversation it is said in.' },
      { id: 'by', name: 'From', kind: 'text', max: 60, required: true, placeholder: 'Their name', hint: 'Who said it. “Shrug” is Shrug’s own: blue, on the right.' },
      { id: 'words', name: 'Message', kind: 'long', max: 4000, hint: 'What they said, as they said it. A message that was built with pictures keeps them.' },
    ],
  },
  {
    id: 'messages.testimonials',
    app: 'messages',
    name: 'Testimonials',
    one: 'testimonial',
    title: 'name',
    line: 'role',
    most: 150,
    least: 1,
    under: { list: 'messages.conversations', item: GROUP },
    note: 'Everyone in the group chat, in the order they reply.',
    fields: [
      { id: 'name', name: 'Name', kind: 'text', max: 60, required: true },
      { id: 'role', name: 'Role', kind: 'text', max: 100, placeholder: 'Co-Founder of …', hint: 'Shown beside their name. A role that names a company in the portfolio links the two.' },
      { id: 'backed', name: 'Backed by Shrug', kind: 'switch' },
      { id: 'backs', name: 'Backs Shrug', kind: 'switch' },
      { id: 'coinvestor', name: 'Co-investor', kind: 'switch' },
      { id: 'quote', name: 'Quote', kind: 'long', max: 2000, hint: 'Their words, as they said them. Left empty, their reply shows grey lines until it is written.' },
    ],
  },
]
