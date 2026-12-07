import type { Collection, Field } from '../content.js'

// Accredited Investors Only: the survey (the desk's src/data/investors.ts). Its first question says which
// questions follow, by its answer, and the last asks where to write back: so the questions are kept as a list to
// each answer. Its first page, its first question, its last question and its last page are each a list of their
// own (Dom, 7 Dec: "First and last questions should be specific to logged in/logged out/etc."): each thing in
// them says whom it is for, and whoever opens the survey is shown the one that is most nearly theirs. As the site
// was built each has one, for everyone, and everybody is shown the same.

/** Whom one is for: everyone, or the people at one level (store/shared/events.ts, Level, whose ids these are). */
const WHO = (asked: string): Field => ({
  id: 'who',
  name: asked,
  kind: 'choice',
  choices: [
    { id: 'everyone', name: 'Everyone' },
    { id: 'visitor', name: 'Logged out' },
    { id: 'member', name: 'Logged in' },
    { id: 'whitelisted', name: 'Whitelisted' },
    { id: 'lp', name: 'LPs' },
  ],
  hint: 'Someone with none here for them has the one for Everyone. An LP with none for LPs has the Whitelisted one, then the Logged in one; someone whitelisted, the Logged in one.',
})

/** What is said under each of the four lists of things that are for someone. */
const MOST_NEARLY = 'If two are for the same people, the higher one is used. With none for Everyone, anyone with none of their own has the site’s own words.'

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

/** Its first page or its last. */
const PAGE: Field[] = [
  WHO('Shown to'),
  { id: 'title', name: 'Title', kind: 'text', max: 60, required: true },
  { id: 'says', name: 'Words', kind: 'text', max: 160, hint: 'Left empty, there are none.' },
  { id: 'go', name: 'Button', kind: 'text', max: 24, required: true, hint: 'The words on its one button.' },
]

export const INVESTORS: Collection[] = [
  {
    id: 'investors.intro',
    app: 'investors',
    name: 'First page',
    one: 'first page',
    title: 'title',
    line: 'who',
    most: 5,
    least: 1,
    note: `The page before the questions. ${MOST_NEARLY}`,
    fields: PAGE,
  },
  {
    id: 'investors.first',
    app: 'investors',
    name: 'First question',
    one: 'first question',
    title: 'title',
    line: 'who',
    most: 5,
    least: 1,
    note: `The first question, whose answer says which questions follow: one answer leads to the questions for someone who has invested before, the other to those for someone who has not. ${MOST_NEARLY}`,
    fields: [
      WHO('Asked of'),
      { id: 'title', name: 'Question', kind: 'text', max: 90, required: true },
      { id: 'says', name: 'Line under it', kind: 'text', max: 140, hint: 'Left empty, there is none.' },
      { id: 'yes', name: 'Answer for “invested before”', kind: 'text', max: 40, required: true, start: 'Yes', hint: 'The answer that leads to “Questions: invested before”. The two answers must differ: a question whose two answers are the same is not asked.' },
      { id: 'no', name: 'Answer for “not invested before”', kind: 'text', max: 40, required: true, start: 'No', hint: 'The answer that leads to “Questions: not invested before”.' },
      { id: 'label', name: 'Called, in what is sent to Shrug', kind: 'text', max: 60, hint: 'What the answer is called on its line in what Shrug is sent: “Invested with Shrug previously: Yes”. Left empty, the question.' },
    ],
  },
  {
    id: 'investors.new',
    app: 'investors',
    name: 'Questions: not invested before',
    one: 'question',
    title: 'title',
    line: 'says',
    most: 12,
    note: 'Asked, in this order, of someone who gives the first question’s answer for “not invested before”, before the last question.',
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
    note: 'Asked, in this order, of someone who gives the first question’s answer for “invested before”, before the last question.',
    fields: ASKED,
  },
  {
    id: 'investors.last',
    app: 'investors',
    name: 'Last question',
    one: 'last question',
    title: 'title',
    line: 'who',
    most: 5,
    least: 1,
    note: `The last question, whichever questions came before it: where to write back. Its words can be changed; what it asks cannot (an email address, which it will not go on without, and a name, which may be left empty), and someone logged in finds their own in both. ${MOST_NEARLY}`,
    fields: [
      WHO('Asked of'),
      { id: 'title', name: 'Question', kind: 'text', max: 90, required: true },
      { id: 'says', name: 'Line under it', kind: 'text', max: 140, hint: 'Left empty, there is none.' },
    ],
  },
  {
    id: 'investors.done',
    app: 'investors',
    name: 'Last page',
    one: 'last page',
    title: 'title',
    line: 'who',
    most: 5,
    least: 1,
    note: `The page after the answers are sent, whose button opens the Updates folder. ${MOST_NEARLY}`,
    fields: PAGE,
  },
]
