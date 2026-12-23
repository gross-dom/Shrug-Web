import type { Collection } from '../content.js'

/** Mail: whether it asks for its password; its exchanges (the desk's src/data/mail.ts); and the emails of each, one
 * to a row, filed under their exchange, oldest first (Dom, 8 Dec: "Break this out into individual emails to reduce
 * the likelihood of formatting issues. Email 1, 2, 3 etc. Simplify."). No addresses or personal details. What
 * the empty fields show is the template's first exchange, "Intro: [Founder] and [Investor]", in its own words (the
 * desk's src/data/mail.ts; an email's, its third, Niv's, which has two paragraphs) (Dom, 8 Dec: "Add fake contents
 * to change in the background of the "Who was in it" and "Emails" boxes, to make it obvious what information goes
 * where"). A placeholder on several lines is set with real line breaks, which Safari draws as lines. */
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
    note: 'Newest first.',
    fields: [
      { id: 'subject', name: 'Subject', kind: 'text', max: 140, required: true, placeholder: 'Intro: [Founder] and [Investor]' },
      { id: 'from', name: 'From', kind: 'text', max: 80, required: true, placeholder: '[Founder 01]' },
      { id: 'first', name: 'First line', kind: 'text', max: 200, placeholder: '[First line of the email, as written.]', hint: 'Of the newest email.' },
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
      // (the Human Studio's emails each carry one: "Founding", "Deals". It is the tag on a row that says nothing of what it led to)
      { id: 'topic', name: 'Tag', kind: 'text', max: 24, placeholder: 'Founding' },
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
      { id: 'ledTo', name: 'What happened', kind: 'text', max: 200, placeholder: '[One line: what happened because of this exchange, and how soon.]', when: { field: 'shelf', is: 'niv' } },
      { id: 'source', name: 'Where it was made public', kind: 'text', max: 160, placeholder: 'Published by …, 2005', when: { field: 'shelf', is: 'fame' } },
      { id: 'sourceLink', name: 'The page it was made public on', kind: 'link', placeholder: 'https://…', when: { field: 'shelf', is: 'fame' } },
      { id: 'locked', name: 'Only for someone logged in', kind: 'switch' },
      { id: 'people', name: 'Who was in it', kind: 'long', max: 1000, placeholder: 'Niv, Shrug\n[Founder], [Company]\n[Founder 01], [Firm]', hint: 'One to a line: a name, a comma, where they are from.' },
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
      { id: 'from', name: 'From', kind: 'text', max: 80, placeholder: 'Niv' },
      { id: 'to', name: 'To', kind: 'text', max: 200, placeholder: '[Founder], [Founder 01]' },
      // (a day and a time; or any other words, which are shown as they are typed: "February 2022", "6:35 AM")
      { id: 'at', name: 'Sent', kind: 'text', max: 40, placeholder: '2026-11-18 09:14', hint: 'Left empty, the exchange’s date. Other words are shown as typed.' },
      { id: 'body', name: 'Email', kind: 'long', max: 6000, placeholder: '[The email, as written. Addresses and personal details are removed.]\n\n[Second paragraph.]', hint: 'A blank line between paragraphs.' },
    ],
  },
]
