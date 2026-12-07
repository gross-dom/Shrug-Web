import type { Collection } from '../content.js'

/** Mail: whether it asks for its password; its exchanges (the desk's src/data/mail.ts); and the emails of each, one
 * to a row, filed under their exchange, oldest first (Dom, 8 Dec: "Break this out into individual emails to reduce
 * the likelihood of formatting issues. Email 1, 2, 3 etc. Simplify."). No addresses or personal details. What
 * the empty fields show is the template's first exchange, "Intro: [Founder] and [Investor]" (Dom, 8 Dec: "to make
 * it obvious what information goes where"). */
export const MAIL: Collection[] = [
  {
    id: 'mail.options',
    app: 'mail',
    name: 'Password',
    one: 'setting',
    title: 'asks',
    single: true,
    most: 1,
    least: 1,
    closed: true,
    // (Dom, 8 Dec: "Mail has a password. Add an option to remove it.")
    fields: [{ id: 'asks', name: 'Ask for a password', kind: 'switch', start: true, hint: 'Off, Mail opens without one.' }],
  },
  {
    id: 'mail.exchanges',
    app: 'mail',
    name: 'Exchanges',
    one: 'exchange',
    title: 'subject',
    line: 'from',
    most: 80,
    note: 'Newest first. While every exchange is a placeholder, in [square brackets], only Shrug’s team sees Mail.',
    fields: [
      { id: 'subject', name: 'Subject', kind: 'text', max: 140, required: true },
      { id: 'from', name: 'From', kind: 'text', max: 80, required: true },
      { id: 'first', name: 'First line', kind: 'text', max: 200, hint: 'Of the newest email.' },
      {
        id: 'shelf',
        name: 'Under',
        kind: 'choice',
        choices: [
          { id: 'niv', name: 'Niv’s Emails' },
          { id: 'fame', name: 'Hall of Fame' },
        ],
      },
      { id: 'date', name: 'Date', kind: 'text', max: 10, required: true, placeholder: '2026-11-18', hint: 'Of the newest email.' },
      {
        id: 'led',
        name: 'Led to',
        kind: 'choice',
        when: { field: 'shelf', is: 'niv' },
        choices: [
          { id: 'none', name: 'Nothing said' },
          { id: 'Investment', name: 'Investment' },
          { id: 'Intro', name: 'Intro' },
          { id: 'Hire', name: 'Hire' },
          { id: 'Drop', name: 'Drop' },
        ],
      },
      { id: 'ledTo', name: 'What happened', kind: 'text', max: 200, when: { field: 'shelf', is: 'niv' } },
      { id: 'source', name: 'Where it was made public', kind: 'text', max: 160, placeholder: 'Published by …, 2005', when: { field: 'shelf', is: 'fame' } },
      { id: 'sourceLink', name: 'The page it was made public on', kind: 'link', placeholder: 'https://…', when: { field: 'shelf', is: 'fame' } },
      { id: 'locked', name: 'Only for someone logged in', kind: 'switch' },
      { id: 'people', name: 'Who was in it', kind: 'long', max: 1000, hint: 'One to a line: a name, a comma, where they are from.' },
    ],
  },
  {
    id: 'mail.emails',
    app: 'mail',
    name: 'Email Contents',
    one: 'email',
    many: 'emails',
    title: 'from',
    line: 'from',
    numbered: true,
    most: 900,
    fields: [
      { id: 'exchange', name: 'Exchange', kind: 'ref', list: 'mail.exchanges' },
      { id: 'from', name: 'From', kind: 'text', max: 80 },
      { id: 'to', name: 'To', kind: 'text', max: 200 },
      { id: 'at', name: 'Sent', kind: 'text', max: 16, placeholder: '2026-11-18 09:14', hint: 'Left empty, the exchange’s date at noon.' },
      { id: 'body', name: 'Email', kind: 'long', max: 6000, hint: 'A blank line between paragraphs.' },
    ],
  },
]
