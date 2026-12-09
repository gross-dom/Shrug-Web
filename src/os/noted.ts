import { MOST_NOTED, notedIn, type Noted } from '../../store/shared/noted'
import { account, ACCOUNT_DEMO } from './account'
import { createStore } from './store'

// What History is told of a change to a product (store/shared/noted.ts; Dom, 9 Dec: "History didn't show the
// change I made (hiding items in 'read')"). A product is Airtable's, saved there as soon as it is changed in
// Settings, so it is not one of the saves History had: it is told of it in a line, which app's it is, what was
// done, who did it and when.
//
// On the real site the server writes the line as it writes the change (store/api/products.ts), and answers with
// it; the lines there are come with what is set (store/api/settings.ts, `notes`; os/settings.ts asks). In the
// demo the line is made here, in the same words, and kept in this browser with the rest of what the demo saves.
//
// Since 11 Dec a line can be put back from History (Dom: "can we please make sure that we can revert accidental
// changes"): the server keeps what the change wrote over, beside its line, and History is told only that it can
// (store/api/_lib/noted.ts). The demo keeps it here, beside its lines, in this browser: each thing as it was
// (`KeptBack`), which os/history.ts hands back to the module the thing is kept by.

const KEPT = 'shrug:noted.v1'
/** What each of the demo's lines wrote over, by the line's id. */
const KEPT_BACK = 'shrug:noted-back.v1'

/** What a change in the demo wrote over: each thing it changed, by its id, as it was before; and, where products
 * were put in another order, the order as it was. Putting it back writes that. */
export interface KeptBack {
  table: 'products' | 'documents' | 'domains' | 'dataroom'
  rows: { id: string; was: unknown }[]
  order?: string[]
  /** Putting it back is an Owner's, as making it was (a price, the whitelist). */
  owner?: boolean
}

function read(): Noted[] {
  if (typeof window === 'undefined' || !ACCOUNT_DEMO) return []
  try {
    return notedIn(JSON.parse(window.localStorage.getItem(KEPT) ?? 'null'))
  } catch {
    return []
  }
}

/** The lines, the newest first. */
export const noted = createStore<Noted[]>(read())

/** The server's, as it has just said them (none, for someone who is not of the team). */
export const tellNoted = (list: unknown) => noted.set(notedIn(list))

/** One more, just made: by the server, in its answer to a save; or here, in the demo. */
export function addNoted(one: unknown) {
  const [line] = notedIn([one])
  if (!line) return
  noted.set((list) => [line, ...list.filter((had) => had.id !== line.id)].slice(0, MOST_NOTED))
  if (!ACCOUNT_DEMO) return
  try {
    window.localStorage.setItem(KEPT, JSON.stringify(noted.get()))
  } catch {
    // No storage, or none to spare: History has it for as long as the page lasts
  }
}

function readBack(): Record<string, KeptBack> {
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEPT_BACK) ?? 'null') as Record<string, KeptBack> | null
    return kept && typeof kept === 'object' && !Array.isArray(kept) ? kept : {}
  } catch {
    return {}
  }
}

/** What one of the demo's lines wrote over: null where it kept nothing (a thing added; a line from before 11 Dec). */
export function keptBack(id: string): KeptBack | null {
  const one = readBack()[id]
  return one && typeof one === 'object' && typeof one.table === 'string' && Array.isArray(one.rows) ? one : null
}

/** The demo's own line of something done here, under whoever is logged in; with what it wrote over, where it can
 * be put back. (Only what belongs to a line History still lists is kept: the rest is let go of.) */
export function noteHere(app: string | null, what: string, back?: KeptBack | null) {
  if (!ACCOUNT_DEMO || !app) return
  const who = account.get()
  const at = Date.now()
  const id = `n${at.toString(36)}${Math.round(Math.random() * 1e6).toString(36)}`
  let kept = false
  if (back && (back.rows.length || back.order)) {
    const listed = new Set(noted.get().map((line) => line.id))
    const all = Object.fromEntries(Object.entries(readBack()).filter(([had]) => listed.has(had)))
    try {
      window.localStorage.setItem(KEPT_BACK, JSON.stringify({ ...all, [id]: back }))
      kept = true
    } catch {
      // No storage to spare: the line is written, and cannot be put back
    }
  }
  addNoted({ id, at, by: (who.status === 'member' && (who.name || who.email)) || 'The team', app, what, ...(kept ? { back: true } : {}) })
}

// Another window of the site, in this browser, has made one: this one has it too
if (typeof window !== 'undefined' && ACCOUNT_DEMO) {
  window.addEventListener('storage', (e) => {
    if (e.key === KEPT) noted.set(read())
  })
}
