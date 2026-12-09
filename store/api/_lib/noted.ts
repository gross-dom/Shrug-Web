import type { Fields, Row } from './airtable.js'
import { earlier, latest, lineOf, note } from './content.js'
import type { FilesWere } from './files.js'
import { memberOf } from './members.js'
import { MOST_NOTED, NOTED, NOTED_ALL, notedIn, type Noted } from '../../shared/noted.js'

// What History is told of a change to a row of Airtable's (shared/noted.ts): a product (Dom, 9 Dec: "History
// didn't show the change I made (hiding items in 'read')"), and, since 11 Dec, a document of Updates, a domain of
// the whitelist, a person of the dataroom. The change itself is Airtable's, made by the door that was asked
// (api/products.ts, api/documents.ts, api/domains.ts, api/dataroom.ts). A line saying what was done, in which
// app's pane and by whom, is written beside the saves Settings keeps (_lib/content.ts, `changes`), and read back
// with them.
//
// With the line is kept what the change wrote over (`Undo`): each row it wrote to, with what the columns it wrote
// held before; and, where it changed a row's files, what the column held (_lib/files.ts). That is what Put Back
// writes (api/history.ts). It is kept on the server and never sent to a browser: History is told only that the
// line can be put back. What a column held can be a person's address, where the address itself was what was
// changed (a dataroom person's email, a whitelisted address): it is kept here for that, and said in no line.
//
// Neither the writing nor the reading may stand in the way of what it is a note of: a row is saved whether or
// not its line could be written, and Settings opens whether or not the lines could be read. Where there is no
// database there are none.

/** What a change wrote over: what putting it back writes. */
export interface Undo {
  /** Which of Airtable's tables the rows are of. */
  table: 'products' | 'domains' | 'dataroom'
  /** Each row it wrote to, and what the columns it wrote held before (a column that held nothing, null). */
  rows?: { id: string; fields: Fields }[]
  /** The files of a column it changed, as they were. */
  files?: FilesWere[]
  /** Putting it back is an Owner's, as making it was. */
  owner?: boolean
}

/** What the columns a write names hold now: what putting that write back would write. An attachment column is
 * never among them (its files are put back by _lib/files.ts). */
export const heldIn = (row: Row, columns: readonly string[]): Fields => Object.fromEntries(columns.map((column) => [column, row.fields[column] ?? null]))

/** A column's value as Airtable keeps it: nothing, an empty line, an empty list and a box not ticked are all the
 * same nothing (Airtable gives none of them back). */
const kept = (value: unknown) => (value === undefined || value === '' || value === false || (Array.isArray(value) && !value.length) ? null : value)

/** Whether a write would change anything: any column it names that does not hold what it gives already. */
export const changes = (row: Row, fields: Fields): string[] => Object.keys(fields).filter((column) => JSON.stringify(kept(row.fields[column])) !== JSON.stringify(kept(fields[column])))

const undoIn = (says: unknown): Undo | null => {
  const undo = (says as { undo?: Undo } | null)?.undo
  if (!undo || typeof undo !== 'object' || !['products', 'domains', 'dataroom'].includes(undo.table)) return null
  return (undo.rows?.length ?? 0) + (undo.files?.length ?? 0) > 0 ? undo : null
}

/** Writes down what one of the team did, under their name as their card has it (never their address), with what
 * it wrote over where that is known. It answers with the line, for the window to show at once; or null where it
 * could not be kept. It never throws. */
export async function noteIt(row: Row, app: string | null, what: string, undo?: Undo | null, key: string = NOTED): Promise<Noted | null> {
  if (!app) return null
  const member = memberOf(row)
  const by = member.name || 'The team'
  const back = !!undoIn({ undo })
  try {
    const kept = await note(key, { app, what, ...(back ? { undo } : {}) }, { by, member: member.id })
    return kept ? { id: `n${kept.id}`, at: kept.at, by, app, what, ...(back ? { back: true } : {}) } : null
  } catch (error) {
    console.error('noted: not written', error)
    return null
  }
}

/** A line as History is told it: what it says, and whether it can be put back; nothing of what it wrote over. */
const lineIn = (one: { id: string; at: number; by: string; became: unknown }) => ({ id: `n${one.id}`, at: one.at, by: one.by, ...(one.became && typeof one.became === 'object' ? { app: (one.became as Noted).app, what: (one.became as Noted).what } : {}), ...(undoIn(one.became) ? { back: true } : {}) })

/** The lines there are, the newest first. It never throws: where they cannot be read there are none. */
export async function notedNow(): Promise<Noted[]> {
  try {
    const past = await latest(NOTED_ALL, MOST_NOTED)
    return notedIn((past ?? []).map(lineIn))
  } catch (error) {
    console.error('noted: not read', error)
    return []
  }
}

/** The lines that came before one, the newest first, so many. It throws where they cannot be read. */
export async function notedBefore(id: string, most: number): Promise<Noted[]> {
  return notedIn(((await earlier(NOTED_ALL, most, id.replace(/^n/, ''))) ?? []).map(lineIn))
}

/** One line, by the id History has it under, with what it wrote over: or null where there is no such line, or it
 * kept nothing to put back. It throws where the database cannot be read. */
export async function lineToPutBack(id: unknown): Promise<{ key: string; app: string; what: string; undo: Undo } | null> {
  if (typeof id !== 'string' || !/^n\d{1,15}$/.test(id)) return null
  const line = await lineOf(id.slice(1))
  const says = line?.says as { app?: unknown; what?: unknown } | null | undefined
  const undo = undoIn(says)
  if (!line || !line.key.startsWith('noted:') || !undo || typeof says?.app !== 'string' || typeof says.what !== 'string') return null
  return { key: line.key, app: says.app, what: says.what, undo }
}
