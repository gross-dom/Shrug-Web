import type { Collection, Field } from '../content.js'

// Accredited Investors Only: the survey (the desk's src/data/investors.ts). Its first question says which
// questions follow, by its answer, and the last asks where to write back: so the questions are kept as a list to
// each answer. Its first page and its first question are each a list of their own (Dom, 7 Dec: "First and last
// questions should be specific to logged in/logged out/etc."): each thing in them says whom it is for, and
// whoever opens the survey is shown the one that is most nearly theirs. As the site was built each has one, for
// everyone, and everybody is shown the same. Its last question and its last page are one each, for everyone
// (Dom, 8 Dec: "we should just have a single answer that's editable, rather than allowing for more questions to
// be asked"); someone logged in is shown the address they logged in with at the last question, to confirm.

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
  hint: 'Anyone with none of their own is shown the one for Everyone.',
})

/** A question on one of the two paths. */
const ASKED: Field[] = [
  { id: 'title', name: 'Question', kind: 'text', max: 90, required: true },
  { id: 'says', name: 'Line under it', kind: 'text', max: 140 },
  {
    id: 'kind',
    name: 'Answered by',
    kind: 'choice',
    choices: [
      { id: 'one', name: 'One choice' },
      { id: 'many', name: 'Any number of choices' },
      { id: 'note', name: 'A note, typed (it may be left empty)' },
    ],
  },
  { id: 'choices', name: 'Choices', kind: 'long', max: 1200, hint: 'One choice to a line.' },
  { id: 'label', name: 'Called, in what is sent to Shrug', kind: 'text', max: 60, hint: 'Left empty, the question itself.' },
]

/** Its first page or its last. */
const PAGE: Field[] = [
  { id: 'title', name: 'Title', kind: 'text', max: 60, required: true },
  { id: 'says', name: 'Words', kind: 'text', max: 160 },
  { id: 'go', name: 'Button', kind: 'text', max: 24, required: true },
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
    fields: [WHO('Shown to'), ...PAGE],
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
    note: `The first question, whose answer says which questions follow: one answer leads to the questions for someone who has invested before, the other to those for someone who has not.`,
    fields: [
      WHO('Asked of'),
      { id: 'title', name: 'Question', kind: 'text', max: 90, required: true },
      { id: 'says', name: 'Line under it', kind: 'text', max: 140 },
      { id: 'yes', name: 'Answer for “invested before”', kind: 'text', max: 40, required: true, start: 'Yes', hint: 'Leads to “Questions: invested before”. The two answers must differ.' },
      { id: 'no', name: 'Answer for “not invested before”', kind: 'text', max: 40, required: true, start: 'No', hint: 'Leads to “Questions: not invested before”.' },
      { id: 'label', name: 'Called, in what is sent to Shrug', kind: 'text', max: 60, hint: 'Left empty, the question itself.' },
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
    note: 'Asked, in this order, after the first question’s answer for “not invested before”.',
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
    note: 'Asked, in this order, after the first question’s answer for “invested before”.',
    fields: ASKED,
  },
  {
    id: 'investors.last',
    app: 'investors',
    name: 'Last question',
    one: 'last question',
    title: 'title',
    most: 1,
    least: 1,
    closed: true,
    single: true,
    note: 'Asks for an email address and a name. Someone logged in is shown the address they logged in with, to confirm.',
    fields: [
      { id: 'title', name: 'Question', kind: 'text', max: 90, required: true },
      { id: 'says', name: 'Line under it', kind: 'text', max: 140 },
    ],
  },
  {
    id: 'investors.done',
    app: 'investors',
    name: 'Last page',
    one: 'last page',
    title: 'title',
    most: 1,
    least: 1,
    closed: true,
    single: true,
    note: 'Shown once the answers are sent. Its button opens Updates.',
    fields: PAGE,
  },
]
