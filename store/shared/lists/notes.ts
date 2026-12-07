import type { Collection } from '../content.js'

/** The category the questions are in: the one the site was built with (the desk's src/data/faqs.ts, QUESTIONS). */
const QUESTIONS = 'questions'

/** Notes: its categories, and the notes in each (the desk's src/data/faqs.ts). The site was built with one
 * category, Questions: the questions Shrug is asked, and its answers, which the Terminal, the Library and the
 * phone read too. A category made here (Dom, 7 Dec: "ie: Niv's emails") is listed in the Notes window under
 * its own name. A note is a title and what it says: for a question, the question and its answer. */
export const NOTES: Collection[] = [
  {
    id: 'notes.folders',
    app: 'notes',
    name: 'Categories',
    one: 'category',
    title: 'name',
    most: 24,
    least: 1,
    note: 'The categories down the side of the Notes window, in their order, each with its notes. One with no note in it is left out of the window.',
    fields: [{ id: 'name', name: 'Name', kind: 'text', max: 40, required: true }],
  },
  {
    id: 'notes.questions',
    app: 'notes',
    name: 'Notes',
    one: 'note',
    title: 'question',
    line: 'answer',
    most: 120,
    least: 1,
    fields: [
      { id: 'question', name: 'Title', kind: 'text', max: 140, required: true, hint: 'In Questions, the question.' },
      { id: 'folder', name: 'Shown in', kind: 'ref', list: 'notes.folders', start: QUESTIONS, hint: 'The category it is listed under.' },
      {
        id: 'answer',
        name: 'Note',
        kind: 'long',
        max: 8000,
        hint: 'What it says: for a question, the answer. A blank line starts a new paragraph. A line that starts “- ” is one thing in a list. [words](https://…) is a link, *words* is stress, and ~words~ is crossed out. Left empty, the note says the answer is on its way.',
      },
    ],
  },
]
