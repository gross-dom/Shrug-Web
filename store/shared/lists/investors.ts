import type { Collection, Field } from '../content.js'

// Accredited Investors Only: the survey (the desk's src/data/investors.ts). Its first question says which
// questions follow, by its answer, and the last asks where to write back: so the questions are kept as a list to
// each answer, and the first and the last, whose shape the survey is made around, can only have their words changed.

/** A question on one of the two paths. */
const ASKED: Field[] = [
  { id: 'title', name: 'Question', kind: 'text', max: 90, required: true },
  { id: 'says', name: 'Line under it', kind: 'text', max: 140, hint: 'Left empty, there is none.' },
  {
    id: 'kind',
    name: 'Answered by',
    kind: 'choice',
    choices: [
      { id: 'one', name: 'One choice' },
      { id: 'many', name: 'Any number of choices' },
      { id: 'note', name: 'A note, typed (it may be left empty)' },
    ],
    hint: 'With one choice the next question comes as a row is pressed; with any number, by Continue.',
  },
  { id: 'choices', name: 'Choices', kind: 'long', max: 1200, hint: 'One choice to a line, in the order they are shown. A question answered by choices that has none is not asked; a note has none.' },
  { id: 'label', name: 'Called, in what is sent to Shrug', kind: 'text', max: 60, hint: 'What the answer is called on its line in what Shrug is sent: “Stages: Seed, Series A”. Left empty, the question.' },
]

export const INVESTORS: Collection[] = [
  {
    id: 'investors.new',
    app: 'investors',
    name: 'Questions: not invested before',
    one: 'question',
    title: 'title',
    line: 'says',
    most: 12,
    note: 'Asked of someone who answers No to “Have you invested with Shrug previously?”, in this order, before where to write back.',
    fields: ASKED,
  },
  {
    id: 'investors.returning',
    app: 'investors',
    name: 'Questions: invested before',
    one: 'question',
    title: 'title',
    line: 'says',
    most: 12,
    note: 'Asked of someone who answers Yes to “Have you invested with Shrug previously?”, in this order, before where to write back.',
    fields: ASKED,
  },
  {
    id: 'investors.fixed',
    app: 'investors',
    name: 'First and last questions',
    one: 'question',
    title: 'title',
    line: 'says',
    most: 2,
    least: 2,
    closed: true,
    note: 'The first question, whose answer says which questions follow, and the last, where to write back. Their words can be changed; what they ask cannot, and their places are fixed whatever the order here.',
    fields: [
      { id: 'title', name: 'Question', kind: 'text', max: 90, required: true },
      { id: 'says', name: 'Line under it', kind: 'text', max: 140, hint: 'Left empty, there is none.' },
    ],
  },
  {
    id: 'investors.screens',
    app: 'investors',
    name: 'First and last pages',
    one: 'page',
    title: 'title',
    line: 'says',
    most: 2,
    least: 2,
    closed: true,
    note: 'The page before the questions, and the page after they are sent. Their places are fixed whatever the order here.',
    fields: [
      { id: 'title', name: 'Title', kind: 'text', max: 60, required: true },
      { id: 'says', name: 'Words', kind: 'text', max: 160, hint: 'Left empty, there are none.' },
      { id: 'go', name: 'Button', kind: 'text', max: 24, required: true, hint: 'The words on its one button.' },
    ],
  },
]
