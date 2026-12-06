import type { Collection } from '../content.js'

/** Notes: the questions Shrug is asked, and its answers (the desk's src/data/faqs.ts). */
export const NOTES: Collection[] = [
  {
    id: 'notes.questions',
    app: 'notes',
    name: 'Questions',
    one: 'question',
    title: 'question',
    line: 'answer',
    most: 60,
    least: 1,
    fields: [
      { id: 'question', name: 'Question', kind: 'text', max: 140, required: true },
      {
        id: 'answer',
        name: 'Answer',
        kind: 'long',
        max: 4000,
        hint: 'A blank line starts a new paragraph. A line that starts “- ” is one thing in a list. [words](https://…) is a link, *words* is stress, and ~words~ is crossed out. Left empty, the note says the answer is on its way.',
      },
    ],
  },
]
