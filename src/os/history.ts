import { HISTORY } from '../../store/shared/settings'
import { SAVES } from '../../store/shared/content'
import { MOST_NOTED, NOTE, notedIn, type Noted } from '../../store/shared/noted'
import { account, ACCOUNT_DEMO, isOwner, isTeam } from './account'
import { content, historyIn as savesIn, type Saved } from './content'
import { dataroom, loadPeople, putBackHere as peopleBack } from './dataroom'
import { documents, loadDocuments, putBackHere as documentsBack } from './documents'
import { domains, loadDomains, putBackHere as domainsBack } from './domains'
import { addNoted, keptBack, noted, noteHere, type KeptBack } from './noted'
import { loadProducts, products, putBackHere as productsBack } from './products'
import { savedNow } from './published'
import { historyIn as changesIn, settings, type Change } from './settings'
import { retailor } from './shop'
import { createStore } from './store'
import type { ProductApp } from '../../store/shared/products'

// Settings → History, past what comes with the window, and Put Back for what Airtable keeps (Dom, 11 Dec: "I
// assume Niv is going to break/delete/edit things by accident without having backup - so can we please make sure
// that we can revert accidental changes and that we're tracking change history accurately?").
//
// History comes with what is set (os/settings.ts: who sees an app and where it is; and the lines of what was done
// to Airtable's rows, os/noted.ts) and with the lists (os/content.ts): the newest of each, 200, 60 and 200. Show
// Earlier asks the server for the page before the oldest of each kind shown (store/api/history.ts), for as long
// as it says there may be more. The demo keeps History in this browser, whole: there is nothing earlier.
//
// A line of what was done to a product, a document of Updates, a whitelisted domain or one of the dataroom's
// people can be put back from History where it kept what it wrote over (`back`): the server writes it as it was,
// and says so in a line of its own, which can be put back in its turn. A run of lines History shows as one is put
// back as one. In the demo what each change wrote over is kept in this browser with its line (os/noted.ts), and
// the module the thing is kept by puts it back.

export interface Earlier {
  /** The pages asked for so far, of each kind: the newest first. */
  history: Change[]
  saves: Saved[]
  notes: Noted[]
  /** Of each kind, whether there may be more before these: null until a page has been asked for (until then, there
   * may be more of a kind where its newest came as many as are sent). */
  more: { apps: boolean; items: boolean; noted: boolean } | null
  asking: boolean
  /** The line being put back. */
  putting: string | null
  /** What the window says of a put back, or a page, that did not come: until something else is done. */
  said: string | null
}
const NONE: Earlier = { history: [], saves: [], notes: [], more: null, asking: false, putting: null, said: null }
export const earlier = createStore<Earlier>(NONE)

const NOT_SAVED = 'That didn’t save. Try again.'
const SAID: Record<string, string> = {
  gone: 'Nothing left to put back.',
  owner: 'Only an Owner can put this back.',
}

/** Whether there may be more before what History shows, of any kind. */
export function mayBeMore(s: Earlier = earlier.get()): boolean {
  if (s.more) return s.more.apps || s.more.items || s.more.noted
  return settings.get().history.length >= HISTORY || content.get().history.length >= SAVES || noted.get().length >= MOST_NOTED
}

/** The number the oldest shown of a kind goes by, as the server counts them; or null. */
function oldestOf<T extends { id: string }>(list: readonly T[], number: (id: string) => string | null): string | null {
  let oldest: string | null = null
  for (const one of list) {
    const n = number(one.id)
    if (n !== null && (oldest === null || Number(n) < Number(oldest))) oldest = n
  }
  return oldest
}

/** Show Earlier: the page before the oldest of each kind there may be more of, taken in after what is shown. */
export async function showEarlier() {
  const s = earlier.get()
  if (s.asking || !isTeam(account.get())) return
  const more = s.more ?? { apps: settings.get().history.length >= HISTORY, items: content.get().history.length >= SAVES, noted: noted.get().length >= MOST_NOTED }
  // (in the demo History is this browser's, whole)
  if (ACCOUNT_DEMO) return earlier.set((s) => ({ ...s, more: { apps: false, items: false, noted: false } }))
  const before = {
    apps: more.apps ? oldestOf([...settings.get().history, ...s.history], (id) => /^(\d{1,15})-/.exec(id)?.[1] ?? null) : null,
    items: more.items ? oldestOf([...content.get().history, ...s.saves], (id) => (/^\d{1,15}$/.test(id) ? id : null)) : null,
    noted: more.noted ? oldestOf([...noted.get(), ...s.notes], (id) => /^n(\d{1,15})$/.exec(id)?.[1] ?? null) : null,
  }
  const query = Object.entries(before)
    .filter((pair): pair is [string, string] => pair[1] !== null)
    .map(([kind, n]) => `${kind}=${n}`)
    .join('&')
  if (!query) return earlier.set((s) => ({ ...s, more: { apps: false, items: false, noted: false } }))
  earlier.set((s) => ({ ...s, asking: true, said: null }))
  try {
    const res = await fetch(`/api/history?${query}`, { credentials: 'same-origin', cache: 'no-store' })
    const answer = (await res.json().catch(() => null)) as Record<string, unknown> | null
    if (!res.ok || !answer || !Array.isArray(answer.notes)) throw new Error(String(res.status))
    const told = (answer.more ?? {}) as Record<string, unknown>
    const add = <T extends { id: string }>(had: T[], come: T[]) => [...had, ...come.filter((one) => !had.some((was) => was.id === one.id))]
    earlier.set((s) => ({
      ...s,
      asking: false,
      history: add(s.history, changesIn(answer.history)),
      saves: add(s.saves, savesIn(answer.saves)),
      notes: add(s.notes, notedIn(answer.notes)),
      // (a kind not asked for has no more: it was not capped, or a page before said so)
      more: { apps: before.apps !== null && told.apps === true, items: before.items !== null && told.items === true, noted: before.noted !== null && told.noted === true },
    }))
  } catch {
    earlier.set((s) => ({ ...s, asking: false, said: 'That could not be read. Try again.' }))
  }
}

/** What the window says is put away (its OK). */
export const heardHistory = () => earlier.set((s) => (s.said ? { ...s, said: null } : s))

/** Whatever shows what was put back is read again, so that nothing shows it as it was before, or saves over it. */
async function readAgain(table: string, app: string) {
  if (table === 'domains' || app === 'myvip') {
    if (domains.get().status !== 'idle') await loadDomains()
    window.setTimeout(retailor, ACCOUNT_DEMO ? 0 : 31_000)
  }
  if (table === 'dataroom' || app === 'dataroom') {
    if (dataroom.get().status !== 'idle') await loadPeople()
  }
  if (table === 'products' || table === 'documents') {
    if (documents.get().status !== 'idle') await loadDocuments()
    await Promise.all((Object.keys(products.get().of) as ProductApp[]).map(loadProducts))
  }
}

/** The demo's: the lines' own, put back by the module what they changed is kept by. */
async function demoBack(ids: string[], line: Noted): Promise<string | null> {
  const backs = ids.map(keptBack)
  if (backs.some((one) => !one)) return SAID.gone!
  const all = backs as KeptBack[]
  const table = all[0]!.table
  if (all.some((one) => one.table !== table)) return NOT_SAVED
  const owner = all.some((one) => one.owner)
  if (owner && !isOwner(account.get())) return SAID.owner!
  // (the newest first: what an older one kept is written over what a newer one did)
  const rows = new Map<string, unknown>()
  let order: string[] | undefined
  for (const one of all) {
    for (const row of one.rows) rows.set(row.id, row.was)
    if (one.order) order = one.order
  }
  const back: KeptBack = { table, rows: [...rows].map(([id, was]) => ({ id, was })), ...(order ? { order } : {}), ...(owner ? { owner } : {}) }
  const over = table === 'products' ? await productsBack(back) : table === 'documents' ? documentsBack(back) : table === 'domains' ? domainsBack(back) : peopleBack(back)
  if (!over) return SAID.gone!
  noteHere(line.app, NOTE.back(line.what), over)
  return null
}

/** Put Back, of a line of what was done to Airtable's rows: the line, or the run History shows it as. */
export async function putBackNoted(line: Noted) {
  if (earlier.get().putting || !line.back || !isTeam(account.get())) return
  const ids = line.run?.length ? line.run : [line.id]
  earlier.set((s) => ({ ...s, putting: line.id, said: null }))
  let said: string | null = null
  try {
    if (ACCOUNT_DEMO) {
      said = await demoBack(ids, line)
      if (!said) await readAgain('', line.app)
    } else {
      const res = await fetch('/api/history', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'back', ids }), credentials: 'same-origin', cache: 'no-store' })
      const answer = (await res.json().catch(() => null)) as Record<string, unknown> | null
      if (res.ok && answer?.ok === true) {
        addNoted(answer.noted)
        // (kept, in Airtable: Settings says how long until it is everyone's, published.ts)
        savedNow()
        await readAgain(String(answer.table ?? ''), line.app)
      } else said = SAID[String(answer?.error ?? '')] ?? NOT_SAVED
    }
  } catch {
    said = NOT_SAVED
  }
  earlier.set((s) => ({ ...s, putting: null, said }))
}

// Someone else at the window, or nobody of the team: nothing of the last one's History stays
let was = account.get()
account.subscribe(() => {
  const now = account.get()
  const changed = now.status !== was.status || (now.status === 'member' && was.status === 'member' && now.email !== was.email)
  was = now
  if (changed && earlier.get() !== NONE) earlier.set(NONE)
})
