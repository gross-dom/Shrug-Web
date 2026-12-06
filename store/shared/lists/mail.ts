import type { Collection } from '../content.js'

/** Mail: its exchanges (the desk's src/data/mail.ts), each a thread of emails, read and nothing more. The people in
 * it and the emails themselves are typed in a plain form the desk reads (src/content/mail.ts), which the hints say. */
export const MAIL: Collection[] = [
  {
    id: 'mail.exchanges',
    app: 'mail',
    name: 'Exchanges',
    one: 'exchange',
    title: 'subject',
    line: 'from',
    most: 80,
    note: 'In the order All lists them: as the site was built, newest first. An exchange whose words are in [square brackets] is a placeholder, and while every one is, the live site has no Mail.',
    fields: [
      { id: 'subject', name: 'Subject', kind: 'text', max: 140, required: true },
      { id: 'from', name: 'From', kind: 'text', max: 80, required: true, hint: 'Who it is from, as the inbox’s row says it.' },
      { id: 'first', name: 'First line', kind: 'text', max: 200, hint: 'The first line of the newest email, as the inbox’s row shows it.' },
      {
        id: 'shelf',
        name: 'Under',
        kind: 'choice',
        choices: [
          { id: 'niv', name: 'Niv’s Emails' },
          { id: 'fame', name: 'Hall of Fame' },
        ],
      },
      { id: 'date', name: 'Date', kind: 'text', max: 10, required: true, placeholder: '2026-11-18', hint: 'The day of the newest email, as year-month-day: 2026-11-18. It is not shown until it is one.' },
      {
        id: 'led',
        name: 'Led to',
        kind: 'choice',
        choices: [
          { id: 'none', name: 'Nothing said' },
          { id: 'Investment', name: 'Investment' },
          { id: 'Intro', name: 'Intro' },
          { id: 'Hire', name: 'Hire' },
          { id: 'Drop', name: 'Drop' },
        ],
        hint: 'Niv’s Emails alone: the tag on its row.',
      },
      { id: 'ledTo', name: 'What happened', kind: 'text', max: 200, hint: 'Niv’s Emails alone, with what it led to: one line on what happened because of it, and how soon.' },
      { id: 'source', name: 'Where it was made public', kind: 'text', max: 160, hint: 'Hall of Fame alone: “Published by …, 2005”. Shown with the page below, when both are given.' },
      { id: 'sourceLink', name: 'The page it was made public on', kind: 'link', placeholder: 'https://…' },
      { id: 'locked', name: 'Only for someone logged in', kind: 'switch', hint: 'Anyone else sees who it is from and its subject, with a lock, and is asked to log in to read it.' },
      { id: 'people', name: 'Who was in it', kind: 'long', max: 1000, hint: 'One to a line: a name, a comma, and where they are from (“Niv, Shrug”).' },
      {
        id: 'emails',
        name: 'Emails',
        kind: 'long',
        max: 20000,
        required: true,
        hint: 'Oldest first, with a line “---” between one email and the next. Each begins with its lines “From: …”, “To: …” and “At: 2026-11-18 09:14” (the day and the time it was sent: left out, the exchange’s date; the time left out, noon), then its paragraphs, a blank line between them. No addresses or personal details.',
      },
    ],
  },
]
