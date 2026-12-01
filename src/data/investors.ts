import { VERTICALS } from './portfolio'

// Accredited Investors Only: what it asks (Dom, 1 Dec). It needs an account, and there is one set of
// questions for whoever is logged in. The first is whether they have invested with Shrug before, and what
// follows goes by the answer. Someone who has not is asked what they are interested in, whether they are an
// accredited investor, how much and how often; someone who has is asked whether they are interested in SPVs
// and which deals they want to see. Either way it is sent to Shrug, and its last page opens the Updates folder.
//
// They are template questions, here to be rewritten: change a title, a line under it or a choice and the
// window, what is sent to Shrug and the checks follow. Nothing here is a promise about a fund or its terms,
// and nothing should become one without Shrug writing it.

export interface Question {
  id: string
  /** The question, set large. */
  title: string
  /** A line under it. */
  says?: string
  /** One choice of several, any number of several, or words typed into its fields. */
  kind: 'one' | 'many' | 'fields'
  choices?: string[]
  fields?: Field[]
  /** What it is called in what is sent to Shrug: "Stages". */
  label: string
}

export interface Field {
  /** (a name or an email comes with what their account has for it written in) */
  id: 'name' | 'email' | 'note'
  label: string
  /** What stands in it, empty. */
  hint: string
  kind: 'text' | 'email' | 'words'
  /** It may be left empty. */
  optional?: boolean
}

/** The questions that follow one answer to the first. */
export interface Path {
  /** Which of the two it is, as it is sent to Shrug. */
  id: 'preferences' | 'application'
  questions: Question[]
  /** The subject it is sent to Shrug under. */
  subject: string
}

export interface Survey {
  /** Its first page: what it is. */
  intro: { title: string; says: string; go: string }
  /** The first question: its answer says which questions follow. */
  first: Question
  /** What follows, by the answer to the first: one path to each of its choices. */
  paths: Record<string, Path>
  /** Its last page, which opens the Updates folder. */
  done: { title: string; says: string; go: string }
}

/** The categories asked about are the portfolio's own verticals, less the two that are not kinds of deal. */
const CATEGORIES = VERTICALS.map((vertical) => vertical.name).filter((name) => name !== 'Other' && !/Social is Hard/.test(name))

export const INVESTORS: Survey = {
  intro: { title: 'Accredited Investors Only', says: 'A few questions about investing with Shrug. It takes about a minute.', go: 'Get Started' },
  first: { id: 'invested', label: 'Invested with Shrug previously', title: 'Have you invested with Shrug previously?', kind: 'one', choices: ['Yes', 'No'] },
  paths: {
    // Someone who has not: what they are interested in, whether they are accredited, how much and how often
    No: {
      id: 'application',
      subject: 'Application: Accredited Investors Only',
      questions: [
        { id: 'interest', label: 'Interested in', title: 'What are you interested in?', says: 'Choose one or both.', kind: 'many', choices: ['Becoming an LP in a Shrug fund', 'Receiving SPVs, deal by deal'] },
        { id: 'accredited', label: 'Accredited investor', title: 'Are you an accredited investor?', kind: 'one', choices: ['Yes', 'No', 'I’m not sure'] },
        { id: 'amount', label: 'Looking to invest (next 12 months)', title: 'How much are you looking to invest over the next 12 months?', kind: 'one', choices: ['Under $25,000', '$25,000 to $100,000', '$100,000 to $250,000', '$250,000 to $1 million', 'Over $1 million'] },
        { id: 'frequency', label: 'How often', title: 'How often do you expect to invest?', kind: 'one', choices: ['Once a year or less', 'A few times a year', 'Every month or so'] },
        { id: 'more', label: 'Note', title: 'Anything we should know?', kind: 'fields', fields: [{ id: 'note', label: 'Note', hint: 'Optional', kind: 'words', optional: true }] },
      ],
    },
    // Someone who has: whether they are interested in SPVs, and which deals they want to see
    Yes: {
      id: 'preferences',
      subject: 'Deal preferences: Accredited Investors Only',
      questions: [
        { id: 'spvs', label: 'Interested in SPVs', title: 'Are you interested in SPVs?', kind: 'one', choices: ['Yes', 'No', 'Tell me more'] },
        { id: 'stage', label: 'Stages', title: 'Which stages do you want to see?', says: 'Choose as many as you like.', kind: 'many', choices: ['Pre-seed', 'Seed', 'Series A', 'Series B and later', 'Secondaries'] },
        { id: 'category', label: 'Categories', title: 'Which categories?', says: 'Choose as many as you like.', kind: 'many', choices: CATEGORIES },
        { id: 'channel', label: 'Send by', title: 'How should we send them?', kind: 'one', choices: ['Email', 'Text message', 'Either'] },
      ],
    },
  },
  // (its line is Dom's, of 1 Dec; the folder is opened by the button and not by itself)
  done: { title: 'Thank you, we’ll be in touch.', says: 'Head to our Updates to learn more about investing with Shrug Capital.', go: 'Open Updates' },
}

/** The questions someone is asked, given what they have answered: the first, and then the path its answer
 * names. Until the first is answered, what follows is not known. */
export function pathOf(survey: Survey, answers: Record<string, string[]>): Path | null {
  const said = answers[survey.first.id]?.[0]
  return said !== undefined ? (survey.paths[said] ?? null) : null
}

/** How many questions there are for them: the first and their path's; before the first is answered, as many
 * as the longest path would make it, so that how far along they are is never said to be further than it is. */
export const countOf = (survey: Survey, answers: Record<string, string[]>): number => 1 + (pathOf(survey, answers)?.questions.length ?? Math.max(...Object.values(survey.paths).map((path) => path.questions.length)))
