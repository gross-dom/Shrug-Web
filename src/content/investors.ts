import { BY_LEVEL, INVESTORS, type For, type Of, type Path, type Question, type Screen } from '../data/investors'
import type { Adapter, Item } from '../os/content'

// Accredited Investors Only (data/investors.ts): the questions of each path; and its first page, its first
// question, its last question and its last page, each as several, for everyone or for the people at one level
// (data/investors.ts, BY_LEVEL: whoever opens it is shown the one most nearly theirs). Each is written over the
// survey in place.

/** A question as the list has it: its choices one to a line, and a note typed in as a kind of its own. */
const asItem = (q: Question): Item => ({ id: q.id, shown: true, title: q.title, says: q.says ?? '', kind: q.kind === 'fields' ? 'note' : q.kind, choices: (q.choices ?? []).join('\n'), label: q.label })

/** A path's questions: one list to each answer to the first question. A question is its id, which what is
 * answered to it is kept under; a new one's is the list's id for it. */
function path(id: string, answer: 'No' | 'Yes'): Adapter {
  const of = (): Path => INVESTORS.paths[answer]!
  return {
    id,
    built: () => of().questions.map(asItem),
    draw: (items) => {
      const questions = of().questions
      const next = items.flatMap((item): Question[] => {
        const title = String(item.title)
        const says = String(item.says) || undefined
        const label = String(item.label) || title
        if (item.kind === 'note') {
          // (its one field is the note, which may be left empty, named what the answer is called in what is sent: a Note, unless it is called something)
          const named = String(item.label) || 'Note'
          return [{ id: item.id, label: named, title, ...(says ? { says } : {}), kind: 'fields', fields: [{ id: 'note', label: named, hint: 'Optional', kind: 'words', optional: true }] }]
        }
        // (one choice to a line, each once; a question with no choices could never be answered, and is not asked)
        const choices = [...new Set(String(item.choices).split('\n').map((line) => line.trim()).filter(Boolean))]
        if (!choices.length) return []
        return [{ id: item.id, label, title, ...(says ? { says } : {}), kind: item.kind === 'many' ? 'many' : 'one', choices }]
      })
      questions.splice(0, questions.length, ...next)
    },
  }
}

export const investorsNew = path('investors.new', 'No')
export const investorsReturning = path('investors.returning', 'Yes')

const FOR: readonly For[] = ['everyone', 'visitor', 'member', 'whitelisted', 'lp']
/** Whom a thing in one of the four lists below is for (store/shared/lists/investors.ts). */
const forOf = (item: Item): For => FOR.find((whose) => whose === item.who) ?? 'everyone'

/** The first question, as several, each for someone. Each has two answers: the first leads to the questions
 * for someone who has invested before, and the second to the others', whatever their words. One whose two
 * answers are the same could not be told apart, and is not asked. */
export const investorsFirst: Adapter = {
  id: 'investors.first',
  built: () =>
    BY_LEVEL.first.map((q) => {
      const answer = (path: string) => q.choices?.[q.leads?.indexOf(path) ?? -1] ?? path
      return { id: q.id, shown: true, who: q.for, title: q.title, says: q.says ?? '', yes: answer('Yes'), no: answer('No'), label: q.label }
    }),
  draw: (items) => {
    const next = items.flatMap((item): Of<Question>[] => {
      const [title, says, yes, no] = [String(item.title), String(item.says), String(item.yes), String(item.no)]
      if (!yes || !no || yes.toLowerCase() === no.toLowerCase()) return []
      return [{ id: item.id, for: forOf(item), label: String(item.label) || title, title, ...(says ? { says } : {}), kind: 'one', choices: [yes, no], leads: ['Yes', 'No'] }]
    })
    BY_LEVEL.first.splice(0, BY_LEVEL.first.length, ...next)
  },
}

/** The last question, as several, each for someone: their words alone. What it asks is the survey's own (an
 * email address, and a name; someone logged in finds their own in both, and may change them), whichever is asked. */
export const investorsLast: Adapter = {
  id: 'investors.last',
  built: () => BY_LEVEL.last.map((q) => ({ id: q.id, shown: true, who: q.for, title: q.title, says: q.says ?? '' })),
  draw: (items) => {
    const next = items.map((item): Of<Question> => {
      const says = String(item.says)
      return { id: item.id, for: forOf(item), label: INVESTORS.last.label, title: String(item.title), ...(says ? { says } : {}), kind: 'fields', fields: INVESTORS.last.fields }
    })
    BY_LEVEL.last.splice(0, BY_LEVEL.last.length, ...next)
  },
}

/** Its first page or its last, as several, each for someone. */
function screens(id: string, which: 'intro' | 'done'): Adapter {
  return {
    id,
    built: () => BY_LEVEL[which].map((one) => ({ id: one.id, shown: true, who: one.for, title: one.title, says: one.says, go: one.go })),
    draw: (items) => {
      const next = items.map((item): Of<Screen> => ({ id: item.id, for: forOf(item), title: String(item.title), says: String(item.says), go: String(item.go) }))
      BY_LEVEL[which].splice(0, BY_LEVEL[which].length, ...next)
    },
  }
}

export const investorsIntro = screens('investors.intro', 'intro')
export const investorsDone = screens('investors.done', 'done')
