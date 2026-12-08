import type { Row } from './airtable.js'
import { note, pastOf } from './content.js'
import { memberOf } from './members.js'
import { MOST_NOTED, NOTED, notedIn, type Noted } from '../../shared/noted.js'

// What History is told of a change to a product (shared/noted.ts; Dom, 9 Dec: "History didn't show the change I
// made (hiding items in 'read')"). The change itself is Airtable's, made by api/products.ts. A line saying what
// was done, in which app's pane and by whom, is written beside the saves Settings keeps (_lib/content.ts,
// `changes`), and read back with them.
//
// Neither the writing nor the reading may stand in the way of what it is a note of: a product is saved whether
// or not its line could be written, and Settings opens whether or not the lines could be read. Where there is
// no database there are none.

/** Writes down what one of the team did, under their name as their card has it (never their address). It
 * answers with the line, for the window to show at once; or null where it could not be kept. It never throws. */
export async function noteIt(row: Row, app: string | null, what: string): Promise<Noted | null> {
  if (!app) return null
  const member = memberOf(row)
  const by = member.name || 'The team'
  try {
    const kept = await note(NOTED, { app, what }, { by, member: member.id })
    return kept ? { id: `n${kept.id}`, at: kept.at, by, app, what } : null
  } catch (error) {
    console.error('noted: not written', error)
    return null
  }
}

/** The lines there are, the newest first. It never throws: where they cannot be read there are none. */
export async function notedNow(): Promise<Noted[]> {
  try {
    const past = await pastOf(NOTED, MOST_NOTED)
    return notedIn((past ?? []).map((one) => ({ id: `n${one.id}`, at: one.at, by: one.by, ...(one.became && typeof one.became === 'object' ? (one.became as object) : {}) })))
  } catch (error) {
    console.error('noted: not read', error)
    return []
  }
}
