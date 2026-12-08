import { FIELDS, type FieldKey } from './products.js'

// What History says of a change made in Settings to something Airtable keeps: a store's products (Dom, 9 Dec:
// "History didn't show the change I made (hiding items in 'read')").
//
// What is set in Settings itself (who sees an app, where its icon is, the things in an app's lists) is History's
// already, each with what it was before, and can be put back from there (shared/settings.ts, shared/content.ts).
// A product is a row of Airtable's, changed there as soon as it is changed here. History is told of it in a
// line: which app's it is, what was done in a few words, who did it and when. It is not put back from History:
// it is changed again where it was changed. The words are made here, once, for the server and for the demo.

/** One such change, as History lists it. */
export interface Noted {
  id: string
  at: number
  /** Who made it: their name, or "The team" where they have given none. */
  by: string
  /** The app whose pane it was made in: `workspace`, `store` or `books`. */
  app: string
  what: string
}

/** The name they are kept under (api/_lib/content.ts, `note`). */
export const NOTED = 'noted:products'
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
}

/** What was noted, read with care: from the server's answer, or from what the demo kept. */
export function notedIn(raw: unknown): Noted[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((one): one is Noted => !!one && typeof one === 'object' && typeof (one as Noted).id === 'string' && typeof (one as Noted).at === 'number' && typeof (one as Noted).by === 'string' && typeof (one as Noted).app === 'string' && typeof (one as Noted).what === 'string')
    .map((one) => ({ id: one.id, at: one.at, by: one.by.slice(0, 120), app: one.app, what: one.what.slice(0, LONGEST) }))
    .slice(0, MOST_NOTED)
}

/** As History lists them: a run of the same line by the same person within ten minutes (a list re-arranged a row
 * at a time) is one line, its newest. `notes` is the newest first. */
export function runsOf(notes: readonly Noted[]): Noted[] {
  const out: Noted[] = []
  for (const note of notes) {
    const last = out[out.length - 1]
    if (last && last.app === note.app && last.what === note.what && last.by === note.by && last.at - note.at < 10 * 60_000) continue
    out.push(note)
  }
  return out
}
