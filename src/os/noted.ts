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

const KEPT = 'shrug:noted.v1'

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

/** The demo's own line of something done to a product here, under whoever is logged in. */
export function noteHere(app: string | null, what: string) {
  if (!ACCOUNT_DEMO || !app) return
  const who = account.get()
  const at = Date.now()
  addNoted({ id: `n${at.toString(36)}${Math.round(Math.random() * 1e6).toString(36)}`, at, by: (who.status === 'member' && (who.name || who.email)) || 'The team', app, what })
}

// Another window of the site, in this browser, has made one: this one has it too
if (typeof window !== 'undefined' && ACCOUNT_DEMO) {
  window.addEventListener('storage', (e) => {
    if (e.key === KEPT) noted.set(read())
  })
}
