import type { Collection } from '../content.js'

/** Messages: the testimonials, which are the group chat called Testimonials, one reply to each person (the
 * desk's src/data/people.ts). A person's photograph is not set here: one Shrug supplied stays with them, and
 * someone new is shown by their initials, as anyone without one is. */
export const MESSAGES: Collection[] = [
  {
    id: 'messages.testimonials',
    app: 'messages',
    name: 'Testimonials',
    one: 'testimonial',
    title: 'name',
    line: 'role',
    most: 150,
    least: 1,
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
