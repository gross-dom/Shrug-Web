import { isWebAddress } from '../../store/shared/content'
import { account, isTeam } from './account'
import { addFilled, content, listOf, removeItem, saveLists, setList } from './content'
import { onClosed } from './reopen'
import { createStore, useStore } from './store'

// The apps made on the desk (Dom, 9 Dec: on Shrug's team's account, "a right click on the desktop function
// called "Create App". It should load up a simple modal, where Niv can upload an app icon, give it a name, add in a
// description and a link. This will load as the existing notes app once-clicked, with a note added containing the
// name/description and a link … On the desktop, it should show in the middle of the screen as the app with the name and
// the app icon"). They are one of the lists Settings edits (store/shared/lists/apps.ts, Created Apps), so that they are
// everybody's once saved, are in History, and can be changed, hidden and deleted in Settings as anything there can.
//
// Made, changed or deleted on the desk (Create App, Edit App, Delete App: os/Surface.tsx, os/MadeSheet.tsx), the list is
// saved at once, and nothing else is: whatever else the team member has changed and not saved stays as it was, theirs
// to save or not (os/content.ts, `saveLists` given the one list). So closing the page after Create loses nothing.
//
// On the desk each is an icon (its picture, or a plain one) under its name, in the middle of the screen until it is
// put somewhere else (os/layout.ts keeps where, for whoever is logged in, as it keeps every icon's place). Its id there
// is `made-` and the thing's id. Opened, it is one window (`made`, as `folder` is for the desk's folders) showing the
// app opened last (src/apps/Made.tsx).

export const MADE = 'apps.made'

/** One app made on the desk, as it is drawn. */
export interface MadeApp {
  id: string
  name: string
  icon: string
  description: string
  /** A page on the web, or nothing. */
  link: string
}

/** The apps made on the desk that are shown, in their order: drawn here by the list's desk half (src/content/apps.ts). */
export const madeApps = createStore<MadeApp[]>([])

const str = (value: unknown) => (typeof value === 'string' ? value : '')
/** The things of the list, as apps. (A link that is not a page on the web is no link.) */
export const madeOf = (items: readonly Record<string, unknown>[]): MadeApp[] =>
  items.map((item) => ({ id: str(item.id), name: str(item.name).trim() || 'Untitled', icon: str(item.icon), description: str(item.description), link: isWebAddress(str(item.link)) ? str(item.link).trim() : '' }))

/** An app's id on the desk, and back. */
export const deskIdOf = (id: string) => `made-${id}`
export const isMade = (deskId: string) => deskId.startsWith('made-')
export const madeAt = (deskId: string) => (isMade(deskId) ? (madeApps.get().find((app) => deskIdOf(app.id) === deskId) ?? null) : null)

// ---- The window: the app it shows

/** The app the window shows (its thing's id), or null. */
export const shownMade = createStore<string | null>(null)
onClosed('made', () => shownMade.set(null))
/** The app the window shows, as the list has it now; null where there is none, or it has gone. */
export function useShownMade(): MadeApp | null {
  const id = useStore(shownMade, (s) => s)
  return useStore(madeApps, (list) => (id ? (list.find((app) => app.id === id) ?? null) : null))
}

// ---- Making, changing, deleting (Shrug's team's): the list is saved at once

/** What the sheet fills in. */
export interface MadeDraft {
  name: string
  icon: string
  description: string
  link: string
}

/** Saved, or what was said of it; and the app's id where there is one (made and not saved, it is there, not saved). */
export type Kept = { ok: true; id: string } | { ok: false; said: string; id?: string }

const mine = () => isTeam(account.get())

/** What was saved, or what the server said of it. */
async function keep(id: string): Promise<Kept> {
  const ok = await saveLists([MADE])
  return ok ? { ok: true, id } : { ok: false, id, said: content.get().said ?? 'That didn’t save. Try again.' }
}

/** A new app, at the foot of the list, saved. */
export async function createMade(draft: MadeDraft): Promise<Kept> {
  if (!mine()) return { ok: false, said: 'You are not signed in as one of the team.' }
  const id = addFilled(MADE, { ...draft })
  if (!id) return { ok: false, said: 'There is no room for another app.' }
  return keep(id)
}

/** An app changed, saved. */
export async function editMade(id: string, draft: MadeDraft): Promise<Kept> {
  if (!mine()) return { ok: false, said: 'You are not signed in as one of the team.' }
  setList(MADE, listOf(MADE).map((one) => (one.id === id ? { ...one, ...draft } : one)))
  return keep(id)
}

/** An app deleted, saved. (History can put it back.) */
export async function deleteMade(id: string): Promise<Kept> {
  if (!mine()) return { ok: false, said: 'You are not signed in as one of the team.' }
  removeItem(MADE, id)
  return keep(id)
}

/** The sheet, when it is up: a new app (`id` null), or one being changed. */
export const madeSheet = createStore<{ id: string | null } | null>(null)

/** Delete App's question, when it is up: the app it asks about (Dom, 11 Dec: "Yes delete app should confirm"). */
export const madeAsk = createStore<{ id: string } | null>(null)
