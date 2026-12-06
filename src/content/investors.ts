import { INVESTORS, type Path, type Question } from '../data/investors'
import type { Adapter, Item } from '../os/content'

// Accredited Investors Only (data/investors.ts): the questions of each path, the first and the last question's
// words, and the words of its first and last pages. Each is written over the survey in place.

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

/** The first question and the last: their words alone. One that is removed or hidden keeps the words it has
 * (the list cannot be saved so: it needs both). */
export const investorsFixed: Adapter = {
  id: 'investors.fixed',
  built: () => [INVESTORS.first, INVESTORS.last].map((q) => ({ id: q.id, shown: true, title: q.title, says: q.says ?? '' })),
  draw: (items) => {
    for (const q of [INVESTORS.first, INVESTORS.last]) {
      const item = items.find((one) => one.id === q.id)
      if (!item) continue
      q.title = String(item.title)
      if (item.says) q.says = String(item.says)
      else delete q.says
    }
  },
}

/** Its first page and its last: their words alone, as above. */
export const investorsScreens: Adapter = {
  id: 'investors.screens',
  built: () => (['intro', 'done'] as const).map((id) => ({ id, shown: true, ...INVESTORS[id] })),
  draw: (items) => {
    for (const id of ['intro', 'done'] as const) {
      const item = items.find((one) => one.id === id)
      if (item) INVESTORS[id] = { title: String(item.title), says: String(item.says), go: String(item.go) }
    }
  },
}
