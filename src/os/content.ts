import { changesIn, checkItems, itemsIn, keepInBrowser, newItem, sameItems, SAVES, type Collection, type Item, type Saved, type Value } from '../../store/shared/content'
import { collectionOf, COLLECTIONS, filedUnder } from '../../store/shared/lists'
import { account, ACCOUNT_DEMO, isTeam } from './account'
import type { AppId } from './apps'
import { savedNow } from './published'
import { createStore } from './store'

// The things each app shows, as Shrug's team edits them in Settings (src/apps/Settings.tsx; Dom's voice note of
// 4 Dec, and his note of 6 Dec: "Niv needs to be able to add/change/delete/re-arrange/and view by tomorrow, and
// have his changes impact the actual website"). What a list is, the lists there are and the limits on every
// field are the store's (store/shared/content.ts, store/shared/lists), where the server reads the same ones.
//
// A list is drawn from one of three things, the first there is:
//   draft    what the team member at the window has changed and not yet saved. It is drawn at once in the
//            real app, on their own desk and nobody else's (Dom, 5 Dec: "As long as it can be previewed live,
//            a save can publish"). Save publishes it; Discard forgets it. It is kept in memory alone
//   saved    the list as the team last saved it: what everybody is shown
//   built    the list as the site was built: the app's own data (src/data), read once, before anything is
//            drawn over it. "All the current data should be used for the information"
//
// Each list has the other half of itself in src/content: an `Adapter`, which reads what the app was built with
// as a list, and draws a list in the app by writing it over the app's own data, in place. The app's window
// then begins again (`rev`, which the desk keys each window by), so that nothing in an app needs to know its
// data can change. Layout stays the app's: a list is only its things, their words and their order.
//
// Where it is kept. In the demo, in this browser (its local storage), and it goes nowhere else. On the real
// site it is the server's (store/api/content.ts), for everybody: every desk asks it for the saved lists as it
// opens, and keeps the answer in this browser so that a reload draws them at once; the team's window asks for
// the lists whole (with what is hidden), their versions and History; and Save sends a list whole, which the
// server keeps only from the team, only inside the limits, and only if nobody else has saved over what it was
// made from.

export type { Collection, Field, Item, Saved, Value } from '../../store/shared/content'
export { refOf, titleOf } from '../../store/shared/content'
export { collectionOf, collectionsOf, COLLECTIONS, filedUnder } from '../../store/shared/lists'

/** The desk's half of a list. */
export interface Adapter {
  /** The list's id (store/shared/lists). */
  id: string
  /** What the list holds as the site was built, read from the app's own data. Each thing's id is made from
   * what it is (never from where it stands), so that it is the same thing in every build. */
  built: () => Item[]
  /** Draws a list in the app: the things that are shown, in their order, written over the app's own data. */
  draw: (items: Item[]) => void
  /** Windows that are drawn from it besides its own app's: they begin again with it. */
  also?: AppId[]
}

export interface Content {
  /** Each list as it was last saved; one nobody has saved is not here, and is as built. */
  saved: Record<string, Item[]>
  /** The version each saved list is (0, or absent: never saved). */
  versions: Record<string, number>
  /** What is changed and not saved, a whole list to each. */
  draft: Record<string, Item[]>
  /** The newest first. */
  history: Saved[]
  saving: boolean
  /** What the window says of a save that was not kept, until something else is done. */
  said: string | null
  /** Whether there is anywhere for a save to be kept (null until the server has said). */
  kept: boolean | null
}

const LIVE = !ACCOUNT_DEMO
// (the demo has no file store: a picture or a PDF uploaded in Settings is kept in this browser, in the list, os/upload.ts)
if (!LIVE) keepInBrowser()
/** The demo: what was saved in this browser, and its History. */
const KEPT = 'shrug:content.v1'
/** The real site: the saved lists the server last gave anybody. */
const PUBLISHED = 'shrug:published.v1'

const adapters = new Map<string, Adapter>()
const built = new Map<string, Item[]>()

/** A list, read with care by its own fields: whatever kept it. */
const listsIn = (raw: unknown): Record<string, Item[]> => {
  const lists: Record<string, Item[]> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return lists
  for (const collection of COLLECTIONS) {
    const items = itemsIn(collection, (raw as Record<string, unknown>)[collection.id])
    if (items) lists[collection.id] = items
  }
  return lists
}
const versionsIn = (raw: unknown): Record<string, number> =>
  Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}).filter((pair): pair is [string, number] => !!collectionOf(pair[0]) && Number.isInteger(pair[1]) && (pair[1] as number) > 0))
export const historyIn = (raw: unknown): Saved[] =>
  (Array.isArray(raw) ? (raw as (Saved | null)[]) : [])
    .filter((one): one is Saved => !!one && typeof one === 'object' && typeof one.id === 'string' && typeof one.at === 'number' && typeof one.by === 'string' && !!collectionOf(one.collection) && Array.isArray(one.what) && one.what.every((line) => typeof line === 'string'))
    .slice(0, SAVES)

interface Kept {
  saved: Record<string, Item[]>
  versions: Record<string, number>
  history: Saved[]
  /** What each save in History was made from, for putting it back. */
  was: Record<string, Item[]>
}

function read(): Kept {
  const none: Kept = { saved: {}, versions: {}, history: [], was: {} }
  if (typeof window === 'undefined') return none
  try {
    if (LIVE) return { ...none, saved: listsIn(JSON.parse(window.localStorage.getItem(PUBLISHED) ?? 'null')) }
    const from = JSON.parse(window.localStorage.getItem(KEPT) ?? 'null') as Partial<Kept> | null
    if (!from || typeof from !== 'object') return none
    const history = historyIn(from.history)
    const was: Record<string, Item[]> = {}
    for (const save of history) {
      const items = itemsIn(collectionOf(save.collection)!, (from.was as Record<string, unknown> | undefined)?.[save.id])
      if (items) was[save.id] = items
    }
    return { saved: listsIn(from.saved), versions: versionsIn(from.versions), history, was }
  } catch {
    return none
  }
}

const kept = read()
let wasOf = kept.was
export const content = createStore<Content>({ saved: kept.saved, versions: kept.versions, draft: {}, history: kept.history, saving: false, said: null, kept: LIVE ? null : true })

function write(s: Content) {
  try {
    if (LIVE) return
    window.localStorage.setItem(KEPT, JSON.stringify({ saved: s.saved, versions: s.versions, history: s.history, was: Object.fromEntries(s.history.filter((save) => wasOf[save.id]).map((save) => [save.id, wasOf[save.id]])) } satisfies Kept))
  } catch {
    // No storage, or none to spare: what was saved lasts as long as the page does
  }
}
function keepPublished(lists: Record<string, Item[]>) {
  try {
    window.localStorage.setItem(PUBLISHED, JSON.stringify(lists))
  } catch {
    // No storage: the next visit draws the site as built until the server has answered
  }
}

// ---- Reading

/** A list as built. */
export const builtOf = (id: string): Item[] => built.get(id) ?? []
/** A list as it was last saved (as built, where it never was). */
export const savedOf = (id: string, s: Content = content.get()): Item[] => s.saved[id] ?? builtOf(id)
/** A list as the team member at the window has it, saved or not. */
export const listOf = (id: string, s: Content = content.get()): Item[] => s.draft[id] ?? savedOf(id, s)
/** Whether a list can be edited here: it has both its halves. */
export const editable = (id: string) => adapters.has(id) && !!collectionOf(id)

/** What is changed and not saved in a list, as History would word it. */
export const unsavedIn = (id: string, s: Content = content.get()): string[] => {
  const collection = collectionOf(id)
  return collection && s.draft[id] ? changesIn(collection, savedOf(id, s), s.draft[id]) : []
}
/** How many things are changed and not saved, in every list. */
export const unsavedCount = (s: Content = content.get()) => Object.keys(s.draft).reduce((sum, id) => sum + unsavedIn(id, s).length, 0)

// ---- Drawing

/** How many times each app's lists have been drawn anew: the desk keys the app's window by it. */
export const rev = createStore<Record<string, number>>({})
const drawn = new Map<string, string>()
/** On the real site: whether the server has answered with what is published (or could not), and it is drawn.
 * Until it has, it is not known whether Mail holds an exchange that is real (os/held.ts; Dom, 8 Dec). */
export const published = createStore<boolean>(!LIVE)

/** Draws every list that is not as it was last drawn, and begins its windows again. */
function draw() {
  const again = new Set<string>()
  const s = content.get()
  for (const [id, adapter] of adapters) {
    const collection = collectionOf(id)
    if (!collection) continue
    const shown = listOf(id, s).filter((item) => item.shown)
    const as = JSON.stringify(shown)
    const first = !drawn.has(id)
    if (drawn.get(id) === as) continue
    drawn.set(id, as)
    // (as built, and never drawn over: the app's own data is that already)
    if (first && !s.draft[id] && !s.saved[id]) continue
    try {
      adapter.draw(JSON.parse(as) as Item[])
    } catch (error) {
      console.error('content: not drawn', id, error)
    }
    again.add(collection.app)
    for (const app of adapter.also ?? []) again.add(app)
  }
  if (again.size) rev.set((was) => ({ ...was, ...Object.fromEntries([...again].map((app) => [app, (was[app] ?? 0) + 1])) }))
}

let soon: ReturnType<typeof setTimeout> | null = null
/** (a draft is drawn a moment after the last key, not at every one) */
const drawSoon = () => {
  if (soon) clearTimeout(soon)
  soon = setTimeout(() => ((soon = null), draw()), 160)
}

// ---- Changing (the team's)

const mine = () => isTeam(account.get())

/** A list, changed and not yet saved: drawn at once on the desk of whoever changed it. */
export function setList(id: string, items: Item[]) {
  if (!editable(id) || !mine()) return
  content.set((s) => {
    const draft = { ...s.draft }
    if (sameItems(items, savedOf(id, s))) delete draft[id]
    else draft[id] = items
    return { ...s, draft, said: null }
  })
}

let made = 0
const newId = () => `n${Date.now().toString(36)}${(made++).toString(36)}${Math.random().toString(36).slice(2, 6)}`
/** Where a new thing is filed when it is not said: one that is not on the site until it is filed under a
 * section is filed under the first there is. */
const filedFirst = (collection: Collection): Record<string, Value> => Object.fromEntries(collection.fields.flatMap((field) => (field.kind === 'ref' && field.list && !field.none ? [[field.id, listOf(field.list)[0]?.id ?? '']] : [])))
/** A new thing at the foot of a list, with nothing in it yet but what it is begun with (the section it is
 * added to): its id. Null where the list is full, or closed. */
export function addItem(id: string, begun: Record<string, Value> = {}): string | null {
  return addItems(id, [begun])[0] ?? null
}
/** New things at the foot of a list, each with some of its fields given (the rest as a new thing has them): their
 * ids. As many as there is room for; none where the list is closed. (Add Pictures…: one to each picture.) */
export function addItems(id: string, given: readonly Record<string, Value>[]): string[] {
  const collection = collectionOf(id)
  const list = listOf(id)
  if (!collection || collection.closed || !mine()) return []
  const room = Math.max(0, collection.most - list.length)
  const fields = new Set(collection.fields.map((field) => field.id))
  const filed = filedFirst(collection)
  const items = given.slice(0, room).map((values) => ({ ...newItem(collection, newId()), ...filed, ...Object.fromEntries(Object.entries(values).filter(([field]) => fields.has(field))) }) as Item)
  if (items.length) setList(id, [...list, ...items])
  return items.map((item) => item.id)
}
/** A new thing filled in by an importer (src/os/importers.ts: a post read from X, a note read from a PDF), first
 * in its list or at its foot: its id. It may be given an id of its own (a post's number), and is then refused if
 * one with that id is there already. It goes in even where the list is closed to the plain Add, as the importer
 * is how that list is added to. Null where it cannot go in. */
export function addFilled(id: string, values: Record<string, Value>, { first = false, as }: { first?: boolean; as?: string } = {}): string | null {
  const collection = collectionOf(id)
  const list = listOf(id)
  if (!collection || list.length >= collection.most || !mine()) return null
  const item: Item = { ...newItem(collection, as ?? newId()), ...filedFirst(collection) }
  if (list.some((one) => one.id === item.id)) return null
  for (const field of collection.fields) if (field.id in values) item[field.id] = values[field.id]!
  setList(id, first ? [item, ...list] : [...list, item])
  return item.id
}
export const setField = (id: string, item: string, field: string, value: Value) => setList(id, listOf(id).map((one) => (one.id === item ? { ...one, [field]: value } : one)))
export const setShown = (id: string, item: string, shown: boolean) => setList(id, listOf(id).map((one) => (one.id === item ? { ...one, shown } : one)))
export const removeItem = (id: string, item: string) => setList(id, listOf(id).filter((one) => one.id !== item))
/** Several things removed at once. */
export const removeItems = (id: string, items: readonly string[]) => setList(id, listOf(id).filter((one) => !items.includes(one.id)))
/** A thing moved to another place in its list (counted from 0, among the others). */
export function moveItem(id: string, item: string, to: number) {
  const list = listOf(id)
  const one = list.find((each) => each.id === item)
  if (!one) return
  const rest = list.filter((each) => each.id !== item)
  rest.splice(Math.max(0, Math.min(rest.length, to)), 0, one)
  setList(id, rest)
}

/** Several things moved together, keeping their order among themselves, to stand before the thing now at a
 * place in the list (the list's length: after the last). */
export function moveItems(id: string, items: readonly string[], before: number) {
  const list = listOf(id)
  const moving = list.filter((each) => items.includes(each.id))
  if (!moving.length) return
  const at = list.slice(0, Math.max(0, Math.min(list.length, before))).filter((each) => !items.includes(each.id)).length
  const rest = list.filter((each) => !items.includes(each.id))
  rest.splice(at, 0, ...moving)
  setList(id, rest)
}

/** Several things filed under one of another list's (its id; '': under none) by the field that says which;
 * and, where a place is given, moved together to stand before the thing now at that place in the list. */
export function fileItems(id: string, items: readonly string[], field: string, under: string, before?: number) {
  const list = listOf(id).map((one) => (items.includes(one.id) && one[field] !== under ? { ...one, [field]: under } : one))
  if (before === undefined) return setList(id, list)
  const moving = list.filter((each) => items.includes(each.id))
  const at = list.slice(0, Math.max(0, Math.min(list.length, before))).filter((each) => !items.includes(each.id)).length
  const rest = list.filter((each) => !items.includes(each.id))
  rest.splice(at, 0, ...moving)
  setList(id, rest)
}

/** Whether a list is listed on its own in its app's pane: not one whose things are listed under another
 * list's sections (unless it says it is listed apart as well, or its section is gone). */
export function listedApart(collection: Collection, s: Content = content.get()): boolean {
  if (collection.under) return !listOf(collection.under.list, s).some((item) => item.id === collection.under!.item)
  return collection.apart === true || !collection.fields.some((field) => field.kind === 'ref' && field.list)
}

/** The lists listed under one section of a list: the whole lists that are that section's, or else the lists
 * whose things are filed under it. */
export function listedUnder(list: string, item: string): { collection: Collection; field: string | null }[] {
  const whole = COLLECTIONS.filter((collection) => collection.under?.list === list && collection.under.item === item && editable(collection.id))
  if (whole.length) return whole.map((collection) => ({ collection, field: null }))
  return filedUnder(list).filter((kid) => editable(kid.collection.id))
}
/** Whether a list has sections that open out: something is listed under its things. */
export const hasSections = (list: string) => filedUnder(list).some((kid) => editable(kid.collection.id)) || COLLECTIONS.some((collection) => collection.under?.list === list && editable(collection.id))

/** Discard: what was changed and not saved is forgotten. */
export const discardLists = () => content.set((s) => (Object.keys(s.draft).length || s.said ? { ...s, draft: {}, said: null } : s))

// ---- The server (the real site)

const SAID: Record<string, string> = {
  changed: 'Someone else saved this list while you were here. Yours is still here, not saved: Save again to put yours in its place, or Discard to see theirs.',
  forbidden: 'You are not signed in as one of the team.',
  unkept: 'There is nowhere to keep a change yet.',
  collection: 'This version of the site does not know that list. Reload, and try again.',
}
const NOT_SAVED = 'That didn’t save. Try again.'

async function ask(method: 'GET' | 'POST', query = '', body?: unknown): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(`/api/content${query}`, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin', cache: 'no-store' })
    const answer: unknown = await res.json().catch(() => null)
    return answer && typeof answer === 'object' ? (answer as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Whether the lists here are the team's own (whole, with their versions): what anybody is given is not put over them. */
let whole = false

/** What the team is told, taken in: the lists whole, their versions, History. */
const takeIn = (s: Content, answer: Record<string, unknown>): Content => ({ ...s, saved: listsIn(answer.content), versions: versionsIn(answer.versions), history: historyIn(answer.history), kept: answer.kept === true })

/** On the real site: asks the server for the saved lists as anybody is shown them. Every desk does, as it opens. */
export async function loadPublished() {
  if (!LIVE) return
  try {
    const answer = await ask('GET')
    if (!answer || !('content' in answer)) return
    const lists = listsIn(answer.content)
    keepPublished(lists)
    if (!whole) content.set((s) => ({ ...s, saved: lists }))
  } finally {
    // (drawn now, not a moment later, so that what is known is already on the desk)
    draw()
    published.set(true)
  }
}

/** On the real site: asks the server for the lists whole, their versions and History, for the team member here. */
export async function loadLists() {
  if (!LIVE || !mine()) return
  const answer = await ask('GET', '?team=1')
  if (!answer || !('content' in answer) || !mine()) return
  whole = true
  content.set((s) => takeIn(s, answer))
}

/** Save: every list that was changed is published, and written into History under whoever saved it. In the
 * demo it is kept in this browser; on the real site the server keeps it, or says why it has not. A list that
 * is outside its limits is not sent: the window says what is wrong with it. Given `only`, those lists alone are
 * saved, and what else is changed stays as it is, not saved (Create App on the desk saves its own list at once:
 * os/made.ts). */
export async function saveLists(only?: readonly string[]): Promise<boolean> {
  const who = account.get()
  if (!mine() || who.status !== 'member' || content.get().saving) return false
  const ids = Object.keys(content.get().draft).filter((id) => !only || only.includes(id))
  if (!ids.length) return true
  // Weighed here first, by the same rule the server weighs it by
  for (const id of ids) {
    const collection = collectionOf(id)!
    const checked = checkItems(collection, content.get().draft[id])
    if ('problem' in checked) {
      content.set((s) => ({ ...s, said: `${collection.name}: ${checked.problem}` }))
      return false
    }
  }
  if (!LIVE) {
    const by = who.name || who.email
    content.set((s) => {
      const at = Date.now()
      const next = { ...s, saved: { ...s.saved }, versions: { ...s.versions }, draft: Object.fromEntries(Object.entries(s.draft).filter(([id]) => !ids.includes(id))), history: [...s.history], said: null }
      ids.forEach((id, i) => {
        const collection = collectionOf(id)!
        const checked = checkItems(collection, s.draft[id])
        if ('problem' in checked) return
        const was = savedOf(id, s)
        const what = changesIn(collection, was, checked.items)
        if (!what.length) return
        const save: Saved = { id: `${at.toString(36)}-${i}`, at, by, collection: id, what }
        wasOf = { ...wasOf, [save.id]: was }
        next.saved[id] = checked.items
        next.versions[id] = (s.versions[id] ?? 0) + 1
        next.history = [save, ...next.history].slice(0, SAVES)
      })
      write(next)
      return next
    })
    return true
  }
  content.set((s) => ({ ...s, saving: true, said: null }))
  let ok = true
  for (const id of ids) {
    const sent = content.get().draft[id]
    if (!sent) continue
    const from = content.get().versions[id] ?? 0
    const answer = await ask('POST', '', { collection: id, from, items: sent, ...(from === 0 ? { base: builtOf(id) } : {}) })
    if (!answer || !('content' in answer)) {
      const problem = answer && answer.error === 'items' && typeof answer.problem === 'string' ? `${collectionOf(id)!.name}: ${answer.problem}` : null
      content.set((s) => ({ ...s, said: problem ?? SAID[String(answer?.error)] ?? NOT_SAVED }))
      ok = false
      break
    }
    whole = true
    content.set((s) => {
      const stands = takeIn(s, answer)
      if (answer.ok !== true) return { ...stands, said: SAID[String(answer.error)] ?? NOT_SAVED }
      // (what was sent is no longer a change; anything changed while it was on its way still is)
      const draft = { ...s.draft }
      if (draft[id] && sameItems(draft[id], sent)) delete draft[id]
      return { ...stands, draft }
    })
    if (answer.ok !== true) {
      ok = false
      break
    }
    // (kept: Settings says how long until it is everyone's, published.ts)
    savedNow()
  }
  content.set((s) => ({ ...s, saving: false }))
  return ok
}

/** Put back: the list is set as it was before that save. Like any change it is saved by Save. (The save is given
 * whole: it may be one of History's earlier pages, os/history.ts, and not among the newest here.) */
export async function putBackSave(save: Saved) {
  const id = save.id
  if (!mine()) return
  if (!LIVE) {
    const was = wasOf[id]
    if (was) setList(save.collection, was)
    return
  }
  const answer = await ask('GET', `?change=${encodeURIComponent(id)}`)
  const collection = collectionOf(answer?.collection)
  const items = collection && itemsIn(collection, answer?.items)
  if (collection && items) setList(collection.id, items)
  else content.set((s) => ({ ...s, said: 'That version could not be read. Try again.' }))
}

// ---- Beginning

/** A list's desk half is told of. Its `built` is read now, before anything is drawn over the app's data. */
export function register(adapter: Adapter) {
  const collection = collectionOf(adapter.id)
  if (!collection) return void console.error('content: no such list', adapter.id)
  adapters.set(adapter.id, adapter)
  built.set(adapter.id, itemsIn(collection, adapter.built()) ?? [])
}

let begun = false
/** Once every list has been told of (src/content): what this browser has kept is drawn before the desk is,
 * and on the real site the server is asked for what stands now. */
export function begin() {
  if (begun) return
  begun = true
  draw()
  content.subscribe(drawSoon)
  if (typeof window === 'undefined') return
  void loadPublished()
  /** On the real site: the team member whom the lists were last asked of the server for. */
  let askedFor: string | null = null
  const told = () => {
    const who = account.get()
    // (what is not saved is the team's: whoever is here now is not of it)
    if (who.status !== 'checking' && !isTeam(who)) {
      content.set((s) => (Object.keys(s.draft).length || s.said ? { ...s, draft: {}, said: null } : s))
      if (LIVE && whole && who.status !== 'down') {
        // (and neither is what is hidden: they have what anybody has)
        whole = false
        askedFor = null
        content.set((s) => ({ ...s, saved: Object.fromEntries(Object.entries(s.saved).map(([id, items]) => [id, items.filter((item) => item.shown)])), versions: {}, history: [], kept: null }))
        void loadPublished()
      }
    }
    const team = LIVE && isTeam(who) && who.status === 'member' ? who.email : null
    if (team && team !== askedFor) {
      askedFor = team
      void loadLists()
    }
  }
  account.subscribe(told)
  told()
  // Another window of the site, in this browser, has saved: this one has it too
  if (!LIVE)
    window.addEventListener('storage', (e) => {
      if (e.key !== KEPT) return
      const now = read()
      wasOf = now.was
      content.set((s) => ({ ...s, saved: now.saved, versions: now.versions, history: now.history }))
    })
}

/** For the checks: the lists there are, and whether each has both its halves. */
export const halves = () => COLLECTIONS.map((collection: Collection) => ({ id: collection.id, desk: adapters.has(collection.id) }))

/** For the checks (window.__shrugLists): every list read from its app, drawn back over it, and read again. A
 * list whose two readings differ is one whose desk half loses something on the way; and one that the list's
 * own limits would refuse as built could never be saved. */
export function roundTrips() {
  return [...adapters.values()].map((adapter) => {
    const collection = collectionOf(adapter.id)!
    const before = itemsIn(collection, adapter.built()) ?? []
    adapter.draw(JSON.parse(JSON.stringify(before.filter((item) => item.shown))) as Item[])
    const after = itemsIn(collection, adapter.built()) ?? []
    const checked = checkItems(collection, before)
    return { id: adapter.id, items: before.length, same: JSON.stringify(before) === JSON.stringify(after), ids: new Set(before.map((item) => item.id)).size === before.length, fits: 'problem' in checked ? checked.problem : true }
  })
}
if (typeof window !== 'undefined') (window as unknown as { __shrugLists?: unknown }).__shrugLists = { halves, roundTrips }
