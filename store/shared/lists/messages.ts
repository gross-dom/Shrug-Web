import type { Collection } from '../content.js'

/** Messages: its conversations, and what is said in each (Dom, 7 Dec: "the 'product' here is starting new
 * chats/conversation threads, not adding testimonials — that's one down inside the testimonial group chat").
 *
 * Conversations are the sections. Testimonials is one of them, and what is in it is the list of testimonials,
 * one reply to each person (the desk's src/data/people.ts): a person's photograph is not set here, one Shrug
 * supplied stays with them, and someone new is shown by their initials, as anyone without one is. Every other
 * conversation is made of messages, each with who said it and their words (the desk's src/data/rooms.ts). A
 * message the site was built with keeps what Settings does not set: its pictures, the message it answers, the
 * heading over it, and where it was first said. A message can also be a post on X, added by its link ("+ Add
 * Tweet…", or a Notion page of links): it keeps the post's address, and its poster's picture. */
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
    note: 'Testimonials is always first. A conversation shows once it has a message.',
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
      { id: 'conversation', name: 'Shown in', kind: 'ref', list: 'messages.conversations' },
      { id: 'by', name: 'From', kind: 'text', max: 60, required: true, placeholder: 'Their name', hint: '“Shrug” is Shrug’s own: blue, on the right.' },
      { id: 'words', name: 'Message', kind: 'long', max: 4000 },
      // (Dom, 8 Dec: "Needs to support twitter style uploads like we did for the Sarah Guo conversation". A message
      // that was a post on X, added by its link: where the post is, whose picture it has, and whether it is set as
      // the post the conversation is about. The form shows them only for such a message)
      { id: 'from', name: 'Post on X', kind: 'link', max: 300, quiet: true },
      { id: 'picture', name: 'Their picture', kind: 'picture', longest: 192, quiet: 'from' },
      { id: 'card', name: 'Shown as the post', kind: 'switch', quiet: 'from', hint: 'On: it is set as a post, and the posts after it answer it.' },
      // (Dom, 8 Dec: "Change Twitter embeds inside Group Chat (like the Sarah one), by adding a photo to make it look
      // more like YouTube embeds. Enable adding the photo to Settings". The picture at the head of the post's card,
      // the card's width; shown for the post a conversation is about)
      { id: 'photo', name: 'Photo', kind: 'picture', max: 400, longest: 1200, when: { field: 'card', is: true }, hint: 'Shown large at the top of the post, as a link’s picture is.' },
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
    fields: [
      { id: 'name', name: 'Name', kind: 'text', max: 60, required: true },
      { id: 'role', name: 'Role', kind: 'text', max: 100, placeholder: 'Co-Founder of …' },
      { id: 'backed', name: 'Backed by Shrug', kind: 'switch' },
      { id: 'backs', name: 'Backs Shrug', kind: 'switch' },
      { id: 'coinvestor', name: 'Co-investor', kind: 'switch' },
      { id: 'quote', name: 'Quote', kind: 'long', max: 2000 },
    ],
  },
]
