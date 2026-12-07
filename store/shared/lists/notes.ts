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
      { id: 'question', name: 'Title', kind: 'text', max: 140, required: true },
      { id: 'folder', name: 'Shown in', kind: 'ref', list: 'notes.folders', start: QUESTIONS },
      {
        id: 'answer',
        name: 'Note',
        kind: 'long',
        max: 8000,
        // (Dom, 8 Dec: "just remove the first sentence and 'left empty, the note says...'")
        hint: 'A blank line starts a new paragraph. A line that starts “- ” is one thing in a list. [words](https://…) is a link, *words* is stress, and ~words~ is crossed out.',
      },
    ],
  },
]
