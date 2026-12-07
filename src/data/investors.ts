import type { Level } from '../../store/shared/events'
import { VERTICALS } from './portfolio'

// Accredited Investors Only: what it asks (Dom, 1 Dec). There is one set of questions for anyone, logged in
// or not (it needed an account for a day; Dom's note of 1 Dec, evening: it "does not require log-in to use").
// The first is whether they have invested with Shrug before, and what follows goes by the answer. Someone who
// has not is asked what they are interested in, whether they are an accredited investor, how much and how
// often; someone who has is asked whether they are interested in SPVs and which deals they want to see. Either
// way the last question is where Shrug can write back, which must be a real email address (the same note: it
// "requires a real email at the end of the survey"). Then it is sent to Shrug, and its last page opens the
// Updates folder.
//
// Its first page, its first question, its last question and its last page can each be for someone in
// particular (Dom, 7 Dec: "First and last questions should be specific to logged in/logged out/etc."): Shrug's
// team sets them in Settings (src/content/investors.ts), each for everyone or for the people at one level, and
// whoever opens it is shown the one most nearly theirs (`surveyFor`). As built there is one of each, for
// everyone, and it is the one below.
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
  /** The first question's: the path each of its choices leads to, in their order. Where it says none, each
   * choice leads to the path of its own name. */
  leads?: string[]
  fields?: Field[]
  /** What it is called in what is sent to Shrug: "Stages". */
  label: string
}

export interface Field {
  /** (a name or an email comes with what their account has for it written in, for someone logged in) */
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

/** Its first page or its last. */
export interface Screen {
  title: string
  says: string
  /** The words on its one button. */
  go: string
}

export interface Survey {
  /** Its first page: what it is. */
  intro: Screen
  /** The first question: its answer says which questions follow. */
  first: Question
  /** What follows, by the answer to the first: one path to each of its choices. */
  paths: Record<string, Path>
  /** The last question, whichever path was taken: where Shrug can write back. */
  last: Question
  /** Its last page, which opens the Updates folder. */
  done: Screen
}

/** The categories asked about are the portfolio's own verticals, less the two that are not kinds of deal. */
const categories = () => VERTICALS.map((vertical) => vertical.name).filter((name) => name !== 'Other' && !/Social is Hard/.test(name))
const CATEGORIES = categories()

/** The categories asked about, again, from the verticals as Shrug's team has set them in Settings (src/content/finder.ts). */
export function drawInvestors() {
  CATEGORIES.splice(0, CATEGORIES.length, ...categories())
}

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
  // Where to write back: an email address, which it will not go on without, and a name. Someone logged in finds
  // their own in both, and may change them
  last: {
    id: 'contact',
    label: 'Contact',
    title: 'Where can we reach you?',
    says: 'We’ll write back to this address.',
    kind: 'fields',
    fields: [
      { id: 'email', label: 'Email', hint: 'Email address', kind: 'email' },
      { id: 'name', label: 'Name', hint: 'Optional', kind: 'text', optional: true },
    ],
  },
  // (its line is Dom's, of 1 Dec; the folder is opened by the button and not by itself)
  done: { title: 'Thank you, we’ll be in touch.', says: 'Head to Updates to learn more about Shrug.', go: 'Open Updates' },
}

// ---- Whom its first and last questions and pages are for

/** Whom one is for: everyone, or the people at one level. */
export type For = 'everyone' | Level
/** One of several of a thing, each with an id of its own, and whom it is for. */
export type Of<T> = T & { id: string; for: For }

/** The first page, the first question, the last question and the last page, as several, each for someone.
 * As built, one of each, for everyone: the survey's own. */
export const BY_LEVEL: { intro: Of<Screen>[]; first: Of<Question>[]; last: Of<Question>[]; done: Of<Screen>[] } = {
  intro: [{ id: 'intro', for: 'everyone', ...INVESTORS.intro }],
  first: [{ ...INVESTORS.first, leads: ['Yes', 'No'], for: 'everyone' }],
  last: [{ ...INVESTORS.last, for: 'everyone' }],
  done: [{ id: 'done', for: 'everyone', ...INVESTORS.done }],
}

/** Whose of them someone at a level is shown, the nearest first: an LP's, then a whitelisted person's, then
 * anyone logged in's; and everyone's last. While it is not yet known who is here, everyone's. */
const NEAREST: Record<Level, For[]> = {
  lp: ['lp', 'whitelisted', 'member', 'everyone'],
  whitelisted: ['whitelisted', 'member', 'everyone'],
  member: ['member', 'everyone'],
  visitor: ['visitor', 'everyone'],
}

/** The one of several that is most nearly for someone at a level (the higher in the list, of two for the same
 * people); or, where there is none for them nor for everyone, what was built. */
function nearest<T>(several: readonly Of<T>[], level: Level | null, built: T): T {
  for (const whose of level ? NEAREST[level] : ['everyone']) {
    const found = several.find((one) => one.for === whose)
    if (found) return found
  }
  return built
}

/** The survey as someone at a level is asked it (null: not yet known). The first and last questions keep the
 * survey's own ids, whichever is asked, so that what is answered to them is kept under the same names. */
export function surveyFor(level: Level | null, survey: Survey = INVESTORS, by = BY_LEVEL): Survey {
  const first = nearest(by.first, level, survey.first)
  const last = nearest(by.last, level, survey.last)
  const screen = ({ title, says, go }: Screen): Screen => ({ title, says, go })
  return {
    ...survey,
    intro: screen(nearest(by.intro, level, survey.intro)),
    first: { ...first, id: survey.first.id },
    last: { ...last, id: survey.last.id },
    done: screen(nearest(by.done, level, survey.done)),
  }
}

/** The questions someone is asked, given what they have answered: the first, and then the path its answer
 * leads to. Until the first is answered, what follows is not known. */
export function pathOf(survey: Survey, answers: Record<string, string[]>): Path | null {
  const said = answers[survey.first.id]?.[0]
  if (said === undefined) return null
  const at = survey.first.choices?.indexOf(said) ?? -1
  return survey.paths[survey.first.leads?.[at] ?? said] ?? null
}

/** How many questions there are for them: the first, their path's, and the last; before the first is answered,
 * as many as the longest path would make it, so that how far along they are is never said to be further than it is. */
export const countOf = (survey: Survey, answers: Record<string, string[]>): number => 1 + (pathOf(survey, answers)?.questions.length ?? Math.max(...Object.values(survey.paths).map((path) => path.questions.length))) + 1

// ---- A real email address (Dom, 1 Dec: it "requires a real email at the end of the survey"). Nothing is sent
// to the address and no code confirms it (he asked for no log-in), so "real" is what can be told by reading
// it: it is a whole address, its domain is one that could receive mail, and it is not at a name the internet
// keeps for examples and tests, where nobody can be written to.

/** Names kept for examples and tests (RFC 2606, RFC 6761): the three example domains, and four endings. */
const KEPT_DOMAINS = ['example.com', 'example.net', 'example.org']
const KEPT_ENDINGS = ['test', 'example', 'invalid', 'localhost']

/** What is wrong with an email address, in plain words; null if nothing is. */
export function wrongWith(address: string): string | null {
  const typed = address.trim()
  if (!typed) return 'Enter your email address.'
  const parts = typed.split('@')
  const [name, domain] = [parts[0] ?? '', (parts[1] ?? '').toLowerCase()]
  // (one @, something before it and something after, and nothing an address cannot have in it)
  if (parts.length !== 2 || !name || !domain || /[\s<>()[\],;:"\\]/.test(typed) || /^\.|\.\.|\.$/.test(name)) return 'That isn’t a whole email address.'
  // (a domain that could receive mail: names joined by dots, the last of them two letters or more)
  const labels = domain.split('.')
  const whole = labels.length >= 2 && labels.every((label) => /^[\p{L}\p{N}]([\p{L}\p{N}-]*[\p{L}\p{N}])?$/u.test(label)) && /^(\p{L}{2,}|xn--[a-z0-9-]+)$/u.test(labels[labels.length - 1]!)
  if (!whole) return 'The part after the @ isn’t a whole domain. It should end in something like .com.'
  if (KEPT_ENDINGS.includes(labels[labels.length - 1]!) || KEPT_DOMAINS.some((kept) => domain === kept || domain.endsWith(`.${kept}`))) return 'That’s an example address. Enter one we can reach you at.'
  return null
}

// ---- What is sent to Shrug

/** What someone answered, by question, and what they typed into its fields. */
export type Answers = Record<string, string[]>
export type Typed = Record<'name' | 'email' | 'note', string>

/** Whether they were logged in when they answered, and as what: said to Shrug with their answers, so that an
 * LP's can be told from anyone's ("Logged in as … (LP · Shrug 2, Shrug 4)", "(Investor)", or "(Member)" for
 * someone not on Shrug's list). Nobody logged in is said to be that. */
export const accountLine = (who: { email: string; roles: string[]; funds: string[] } | null): string => {
  if (!who) return 'Not logged in'
  const level = who.roles.length ? `${who.roles.join(' · ')}${who.funds.length ? ` · ${who.funds.join(', ')}` : ''}` : 'Member'
  return `Logged in as ${who.email} (${level})`
}

/** What is sent to Shrug: each question they were asked by its name and what was answered, a line each (the
 * last of them the address to answer and their name), and then whether they were logged in, and as what. */
export function written(questions: Question[], answers: Answers, typed: Typed, as: string): string {
  return [...questions.map((q) => (q.kind === 'fields' ? (q.fields ?? []).filter((field) => typed[field.id].trim()).map((field) => `${field.label}: ${typed[field.id].trim()}`) : [`${q.label}: ${(answers[q.id] ?? []).join(', ')}`])).flat(), `Account: ${as}`].join('\n')
}

/** The questions someone is asked, in their order, given what they have answered: the first, and once it is
 * answered the ones its answer leads to and then the last, which is everyone's. */
export const questionsOf = (survey: Survey, answers: Answers): Question[] => {
  const path = pathOf(survey, answers)
  return [survey.first, ...(path ? [...path.questions, survey.last] : [])]
}
