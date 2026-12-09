import { FIELDS, type FieldKey } from './products.js'

// What History says of a change made in Settings to something Airtable keeps: a store's products (Dom, 9 Dec:
// "History didn't show the change I made (hiding items in 'read')"), and, since 11 Dec, Updates' documents, the
// whitelist's domains and the dataroom's people (Dom: "Niv is going to break/delete/edit things by accident
// without having backup - so can we please make sure that we can revert accidental changes and that we're
// tracking change history accurately?").
//
// What is set in Settings itself (who sees an app, where its icon is, the things in an app's lists) is History's
// already, each with what it was before, and can be put back from there (shared/settings.ts, shared/content.ts).
// A row of Airtable's is changed there as soon as it is changed here. History is told of it in a line: which
// app's it is, what was done in a few words, who did it and when. With the line the server keeps what the row's
// columns held before (api/_lib/noted.ts, `Undo`), so that the line can be put back from History too (`back`):
// api/history.ts writes them as they were. The words are made here, once, for the server and for the demo.

/** One such change, as History lists it. */
export interface Noted {
  id: string
  at: number
  /** Who made it: their name, or "The team" where they have given none. */
  by: string
  /** Whose pane it was made in: an app (`workspace`, `store`, `books`; `updates` for a document; `myvip` for the
   * whitelist), or `dataroom` for one of the dataroom's people. */
  app: string
  what: string
  /** It can be put back from History: what it changed was kept with it. (A line from before 11 Dec has none.) */
  back?: boolean
  /** Where History shows a run of lines as this one (`runsOf`): every line of the run, the newest first, this one
   * among them. Putting the run back puts back them all. */
  run?: string[]
}

/** The name a product's lines are kept under (api/_lib/content.ts, `note`). */
export const NOTED = 'noted:products'
/** And the lines of what is not a product: a document, a domain, a person of the dataroom. (Under a name of their
 * own, because the site as it was locked on 8 Dec reads NOTED and words whatever it finds there as a product's.) */
export const NOTED_ROWS = 'noted:rows'
/** Both, as History reads them. */
export const NOTED_ALL = 'noted:%'
/** What is in History that has no app of its own: the name it is listed under. */
export const NOTED_NAMES: Record<string, string> = { dataroom: 'Dataroom Access' }
/** How many History is told of: the newest. */
export const MOST_NOTED = 200
/** The longest a line is. */
const LONGEST = 240

/** The app that sells a kind of product: whose pane it is changed in. */
export const appOfKind = (kind: string): string | null => (kind === 'Chair' ? 'workspace' : kind === 'Art' ? 'store' : kind === 'Book' ? 'books' : null)

const named = (name: string) => `“${name.trim().slice(0, 80) || 'Untitled'}”`
const listed = (words: string[]) => (words.length <= 1 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`)

/** A field's value in a word or two, where it can be said so: a price, a number, a switch, a few words. */
function short(key: FieldKey, value: unknown): string | null {
  const spec = FIELDS[key]
  if (value === null || value === undefined || value === '') return 'empty'
  if (spec.kind === 'money') return typeof value === 'number' ? `$${value.toLocaleString('en-US')}` : null
  if (spec.kind === 'count') return typeof value === 'number' ? value.toLocaleString('en-US') : null
  if (spec.kind === 'switch') return value === true ? 'on' : 'off'
  return typeof value === 'string' && value.length <= 30 ? value : null
}

/** One field that was changed: what it was, and what it is. */
export interface FieldChange {
  key: FieldKey
  was: unknown
  now: unknown
}

export const NOTE = {
  hidden: (name: string) => `${named(name)} hidden`,
  shown: (name: string) => `${named(name)} shown`,
  made: (name: string) => `${named(name)} added`,
  /** One field, said with what it was and is where both are short; more than one, by their names. */
  changed(name: string, changes: readonly FieldChange[]): string {
    const one = changes.length === 1 ? changes[0]! : null
    const was = one ? short(one.key, one.was) : null
    const now = one ? short(one.key, one.now) : null
    if (one && was !== null && now !== null) return `${named(name)}: ${FIELDS[one.key].name} ${was} → ${now}`.slice(0, LONGEST)
    const names = changes.map((change) => FIELDS[change.key].name)
    const said = names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : listed(names)
    return `${named(name)}: ${said} changed`.slice(0, LONGEST)
  },
  pictureAdded: (name: string) => `${named(name)}: image added`,
  /** Its images, put in another order or let go of: `fewer`, where one was let go of. */
  pictures: (name: string, fewer: boolean) => `${named(name)}: ${fewer ? 'image removed' : 'images re-arranged'}`,
  /** The site's own photographs of it, taken into Airtable as they were changed for the first time: in
   * another order, or without one of them. */
  picturesChanged: (name: string) => `${named(name)}: images changed`,
  ordered: () => 'Products re-arranged',
  /** A line put back from History: the line it puts back, said again. */
  back: (what: string) => `Put back: ${what.replace(/^(?:Put back: )+/, '')}`.slice(0, LONGEST),
}

/** The words for what is not a product. A thing is named as it was when the line was written; an address is
 * never said whole (shared/rules.ts, `hidden`). */
export const SAID_OF = {
  added: (name: string) => `${named(name)} added`,
  hidden: (name: string) => `${named(name)} hidden`,
  shown: (name: string) => `${named(name)} shown`,
  on: (name: string) => `${named(name)} switched on`,
  off: (name: string) => `${named(name)} switched off`,
  /** What of it was changed, by the names of the things changed: "Name", "Shown to". One short value is said. */
  changed(name: string, parts: readonly { name: string; was?: string; now?: string }[]): string {
    const one = parts.length === 1 ? parts[0]! : null
    if (one && one.was !== undefined && one.now !== undefined && one.was.length <= 30 && one.now.length <= 30) return `${named(name)}: ${one.name} ${one.was || 'empty'} → ${one.now || 'empty'}`.slice(0, LONGEST)
    const names = parts.map((part) => part.name)
    const said = names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : listed(names)
    return `${named(name)}: ${said} changed`.slice(0, LONGEST)
  },
  fileAdded: (name: string, file: string) => `${named(name)}: ${named(file)} added`.slice(0, LONGEST),
  fileRemoved: (name: string, file: string) => `${named(name)}: ${named(file)} removed`.slice(0, LONGEST),
  fileReplaced: (name: string) => `${named(name)}: PDF replaced`,
  invited: (name: string) => `${named(name)} invited`,
  accessOff: (name: string) => `${named(name)}: access switched off`,
  /** Let in again from Settings, without an invitation emailed. */
  accessOn: (name: string) => `${named(name)}: access switched on`,
}

/** What was noted, read with care: from the server's answer, or from what the demo kept. */
export function notedIn(raw: unknown): Noted[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((one): one is Noted => !!one && typeof one === 'object' && typeof (one as Noted).id === 'string' && typeof (one as Noted).at === 'number' && typeof (one as Noted).by === 'string' && typeof (one as Noted).app === 'string' && typeof (one as Noted).what === 'string')
    .map((one) => ({ id: one.id, at: one.at, by: one.by.slice(0, 120), app: one.app, what: one.what.slice(0, LONGEST), ...(one.back === true ? { back: true } : {}) }))
    .slice(0, MOST_NOTED)
}

/** As History lists them: a run of the same line by the same person within ten minutes (a list re-arranged a row
 * at a time) is one line, its newest. `notes` is the newest first. */
export function runsOf(notes: readonly Noted[]): Noted[] {
  const out: (Noted & { run: string[]; oldest: number })[] = []
  for (const note of notes) {
    const last = out[out.length - 1]
    // (each joins the run while it is within ten minutes of the one before it: the run's oldest so far)
    if (last && last.app === note.app && last.what === note.what && last.by === note.by && last.oldest - note.at < 10 * 60_000) {
      last.run.push(note.id)
      last.oldest = note.at
      // (a run can be put back only if every line of it can)
      if (!note.back) delete last.back
      continue
    }
    out.push({ ...note, run: [note.id], oldest: note.at })
  }
  return out.map(({ oldest: _, ...note }) => note)
}
