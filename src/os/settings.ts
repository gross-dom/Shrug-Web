import type { Level } from '../../store/shared/events'
import type { DataroomFolder } from '../../store/shared/dataroom'
import { AS_IT_COMES, chosenOf, comesAt, HISTORY, isMove, isPlace, isSees, isSettable, placedOf, SETTABLE_APPS, thereFor, type Place, type Sees } from '../../store/shared/settings'
import { account, ACCOUNT_DEMO, isOwner, isTeam, levelOf, type Account } from './account'
import type { AppId } from './apps'
import { published, rev } from './content'
import { mailHeld } from './held'
import { tellNoted } from './noted'
import { savedNow } from './published'
import { createStore } from './store'

// What Shrug's team has set in Settings (src/apps/Settings.tsx; Dom's voice note of 4 Dec, and his answers of
// 5 Dec to the scope written from it). This is the first of it, and the highest level he asked for: who sees
// each app ("at the highest level, change the privacy or the visibility settings to an app. So I could choose
// to turn off the visibility of mod retro").
//
// Three things are kept apart:
//   saved    what has been published: what everybody is shown
//   draft    what the team member at the window has changed and not yet saved. It is drawn at once, on their
//            own desk and nobody else's, so that a change is seen in the real thing before it is published
//            (Dom, 5 Dec: "As long as it can be previewed live, a save can publish"). Save publishes it;
//            Discard forgets it. It is kept in memory alone: a reload forgets it too
//   history  every change that was saved: which app, from what to what, who saved it and when. Any of them
//            can be put back
//
// The rules inside an app are not here and are not Settings' to change (Dom: "Those should stay, those should
// not be changeable within this settings app"): who may post to Photo Booth's wall, whose an update is, what a
// visitor is shown of a price. This is only whether the app is there at all, and for whom. The choices, the
// apps that can be set and the rule itself are the store's (store/shared/settings.ts), where the server reads
// the same ones.
//
// Who may change it: an Owner (os/account.ts, `isOwner`; Dom, 5 Dec: two roles, and both of the first two are
// Owners). The rest of the team, the Editors, are shown what is set and its History, and change neither.
//
// Where it is kept. In the demo, in this browser (its local storage), and it goes nowhere else. On the real
// site it is the server's (store/api/settings.ts), for everybody: the team's window asks it for what is set and
// its History, and Save sends it the changes, which it keeps only from an Owner and only if nobody else has
// saved over what they were made from. Everybody else's desk is told one thing, with who they are (os/account.ts,
// `hidden`): the apps that are not there for them. That list is kept in this browser as well, so that a reload
// draws the desk as it was before the server has answered; a browser that has never been here draws the desk
// as it comes until then.

export type { Place, Sees } from '../../store/shared/settings'
export { isMove, PLACES, placeName, SEES, seesName } from '../../store/shared/settings'

/** The apps Settings lists, in its order (store/shared/settings.ts, which says what is not among them, and why). */
export const SETTABLE: AppId[] = [...SETTABLE_APPS]
const settable = (id: unknown): id is AppId => isSettable(id)

/** One saved change. */
export interface Change {
  id: string
  at: number
  /** Who saved it: their name, or their address where they have given none. */
  by: string
  app: AppId
  /** Who it was there for and who it is there for; or, of an app that was moved, where it was and where it is. */
  from: Sees | Place
  to: Sees | Place
}

type Chosen = Partial<Record<AppId, Sees>>
/** Where apps' icons are: those that are not where they come. */
type Placed = Partial<Record<AppId, Place>>
/** Where an app comes: in Apps, or out (store/shared/settings.ts). */
const comes = (id: AppId): Place => (isSettable(id) ? comesAt(id) : 'desk')
/** One change not yet saved, of either kind. */
export interface Unsaved {
  app: AppId
  from: Sees | Place
  to: Sees | Place
}

/** One person of the dataroom's list, as the desk is looked at as theirs: who, the level their desk is drawn at,
 * the apps left off it, and their folder (null: none). */
export interface AsPerson {
  email: string
  name: string
  level: Level
  hidden: string[]
  folder: DataroomFolder | null
}

export interface Settings {
  saved: Chosen
  draft: Chosen
  /** Where apps' icons are (Dom, 7 Dec: Public Apps and Hidden Apps): the apps that are not where they come,
   * as published; and what the team member at the window has moved and not yet saved, drawn at once on their
   * own desk as a change to who sees an app is. */
  placed: Placed
  placing: Placed
  /** The newest first. */
  history: Change[]
  /** The desk shown as someone of another level would have it, to the team member looking: null for as
   * themselves. It is only which apps are there: nothing of theirs is locked or unlocked by it. */
  as: Level | null
  /** And as one person of the dataroom's list would have it (Settings → Dataroom Access, "view the desktop as
   * them": Dom, 7 Dec): their level, which `as` then says, less the apps left off their desk, and with their
   * folder on it. Null for nobody in particular. */
  asPerson: AsPerson | null
  /** A save is on its way to the server. */
  saving: boolean
  /** What the window says of a save that was not kept, until something else is done. */
  said: string | null
  /** Whether there is anywhere for a save to be kept: on the real site, what the server says (null until it
   * has); in the demo, this browser, always. */
  kept: boolean | null
}

/** The levels a desk can be looked at as, as the control words them. */
export const LEVELS_AS: { id: Level; name: string }[] = [
  { id: 'visitor', name: 'A visitor' },
  { id: 'member', name: 'Logged in' },
  { id: 'whitelisted', name: 'Whitelisted' },
  { id: 'lp', name: 'An LP' },
]

const LIVE = !ACCOUNT_DEMO
const KEPT = 'shrug:settings.v1'
/** On the real site: the apps the server last said were not there for whoever was here. */
const HID = 'shrug:hidden.v1'

interface Kept {
  sees: Chosen
  place: Placed
  history: Change[]
}

/** History, read with care: it may have been kept by another version, or not by the site. */
export const historyIn = (list: unknown): Change[] =>
  (Array.isArray(list) ? (list as (Change | null)[]) : [])
    .filter((c): c is Change => !!c && typeof c === 'object' && typeof c.id === 'string' && typeof c.at === 'number' && typeof c.by === 'string' && settable(c.app) && ((isSees(c.from) && isSees(c.to)) || isMove(c)))
    .slice(0, HISTORY)

/** What this browser has kept, read with care: it may have been kept by another version, or not by the site. */
function read(): Kept {
  const none: Kept = { sees: {}, place: {}, history: [] }
  if (typeof window === 'undefined' || !ACCOUNT_DEMO) return none
  try {
    const from = JSON.parse(window.localStorage.getItem(KEPT) ?? 'null') as Partial<Kept> | null
    if (!from || typeof from !== 'object') return none
    return { sees: chosenOf(from.sees), place: placedOf(from.place), history: historyIn(from.history) }
  } catch {
    return none
  }
}

function write(s: Settings) {
  try {
    window.localStorage.setItem(KEPT, JSON.stringify({ sees: s.saved, place: s.placed, history: s.history } satisfies Kept))
  } catch {
    // No storage, or none to spare: what was saved lasts as long as the page does
  }
}

/** What is set, as someone who is not of the team has it from a list of the apps that are not there for them:
 * each is for no one, as far as their desk goes. */
const fromHidden = (list: unknown): Chosen => Object.fromEntries((Array.isArray(list) ? list : []).filter(settable).map((id) => [id, 'nobody' as const]))

/** The list this browser kept the last time the server said (the real site alone). */
function lastHidden(): Chosen {
  if (typeof window === 'undefined' || !LIVE) return {}
  try {
    return fromHidden(JSON.parse(window.localStorage.getItem(HID) ?? '[]'))
  } catch {
    return {}
  }
}
function keepHidden(list: string[]) {
  try {
    window.localStorage.setItem(HID, JSON.stringify(list.filter(settable)))
  } catch {
    // No storage: the next visit draws the desk as it comes until the server has answered
  }
}
/** On the real site: where the server last said apps had been moved to, kept as the list above is, and for the
 * same reason: a reload draws the desk as it was before the server has answered. */
const MOVED = 'shrug:placed.v1'
function lastPlaced(): Placed {
  if (typeof window === 'undefined' || !LIVE) return {}
  try {
    return placedOf(JSON.parse(window.localStorage.getItem(MOVED) ?? '{}'))
  } catch {
    return {}
  }
}
function keepPlaced(placed: Placed) {
  try {
    window.localStorage.setItem(MOVED, JSON.stringify(placed))
  } catch {
    // No storage: as above
  }
}

const kept = read()
export const settings = createStore<Settings>({ saved: LIVE ? lastHidden() : kept.sees, draft: {}, placed: LIVE ? lastPlaced() : kept.place, placing: {}, history: kept.history, as: null, asPerson: null, saving: false, said: null, kept: LIVE ? null : true })

/** Who an app is there for: as the team member at the window has it, saved or not. */
export const seesOf = (id: AppId, s: Settings = settings.get()): Sees => s.draft[id] ?? s.saved[id] ?? AS_IT_COMES
/** And as it was last saved. */
export const savedSees = (id: AppId, s: Settings = settings.get()): Sees => s.saved[id] ?? AS_IT_COMES

/** Where an app's icon is: as the team member at the window has it, saved or not. (Nobody else has anything
 * unsaved: what they are shown is what was published.) */
export const placeOf = (id: AppId, s: Settings = settings.get()): Place => s.placing[id] ?? s.placed[id] ?? comes(id)
/** And as it was last saved. */
export const savedPlace = (id: AppId, s: Settings = settings.get()): Place => s.placed[id] ?? comes(id)

/** What has been changed and not saved, in Settings' order: who sees an app, then where an app is. */
export const unsaved = (s: Settings = settings.get()): Unsaved[] => [
  ...SETTABLE.filter((id) => s.draft[id] !== undefined && s.draft[id] !== savedSees(id, s)).map((id) => ({ app: id, from: savedSees(id, s), to: s.draft[id]! })),
  ...SETTABLE.filter((id) => s.placing[id] !== undefined && s.placing[id] !== savedPlace(id, s)).map((id) => ({ app: id, from: savedPlace(id, s), to: s.placing[id]! })),
]

/** A change, not yet saved: drawn at once on the desk of whoever made it. It is an Owner's to make. */
export function setSees(id: AppId, to: Sees) {
  if (!settable(id) || !isSees(to) || !isOwner(account.get())) return
  settings.set((s) => {
    const draft = { ...s.draft }
    if (to === savedSees(id, s)) delete draft[id]
    else draft[id] = to
    return { ...s, draft, said: null }
  })
}

/** An app moved, out of Apps or into it, and not yet saved: drawn at once on the desk of whoever moved it. It
 * is any of the team's to do (Dom, 7 Dec: "Niv and team users should be able to drag/drop apps in and out of
 * this folder at will"). */
export function setPlace(id: AppId, to: Place) {
  if (!settable(id) || !isPlace(to) || !isTeam(account.get())) return
  settings.set((s) => {
    const placing = { ...s.placing }
    if (to === savedPlace(id, s)) delete placing[id]
    else placing[id] = to
    return { ...s, placing, said: null }
  })
}

/** What the window says of a save the server did not keep. */
const SAID: Record<string, string> = {
  changed: 'Someone else saved a change while you were here. It is shown now. Check yours, then save again.',
  owner: 'Only an Owner can change who sees an app.',
  forbidden: 'You are not signed in as one of the team.',
  unkept: 'There is nowhere to keep a change yet.',
}
const NOT_SAVED = 'That didn’t save. Try again.'

/** The server's Settings, asked or told (store/api/settings.ts). Null where it did not answer. */
async function ask(method: 'GET' | 'POST', body?: unknown): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch('/api/settings', { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin', cache: 'no-store' })
    const answer: unknown = await res.json().catch(() => null)
    return answer && typeof answer === 'object' ? (answer as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** On the real site: asks the server what is set, and its History, for the team member here. (The window asks
 * when it opens, and it is asked once when one of the team logs in.) */
export async function load() {
  if (!LIVE || !isTeam(account.get())) return
  const answer = await ask('GET')
  if (!answer || !('sees' in answer) || !isTeam(account.get())) return
  settings.set((s) => ({ ...s, saved: chosenOf(answer.sees), placed: placedOf(answer.place), history: historyIn(answer.history), kept: answer.kept === true }))
  // (and what has been noted of the products, which History lists with them: os/noted.ts)
  tellNoted(answer.notes)
}

/** Save: what was changed is published, and each change is written into History under whoever saved it. Who
 * sees an app is an Owner's to save, and where an app is, any of the team's. In the demo it is kept in this browser; on the real site the server keeps it, or says why
 * it has not: somebody else saved first (what stands is then shown, with what was not saved still in hand). */
export async function save() {
  const who = account.get()
  if (!isTeam(who) || who.status !== 'member') return
  // (an Editor has nothing of who sees an app to save: `setSees` is an Owner's)
  if (!isOwner(who) && unsaved().some((change) => !isMove(change))) return
  if (LIVE) {
    const changes = unsaved()
    if (!changes.length || settings.get().saving) return
    settings.set((s) => ({ ...s, saving: true, said: null }))
    const answer = await ask('POST', { changes })
    settings.set((s) => {
      if (!answer || !('sees' in answer)) return { ...s, saving: false, said: SAID[String(answer?.error)] ?? NOT_SAVED }
      // What stands now, whether this save was kept or another came first
      const stands = { ...s, saving: false, saved: chosenOf(answer.sees), placed: placedOf(answer.place), history: historyIn(answer.history), kept: answer.kept === true }
      if (answer.ok !== true) return { ...stands, said: SAID[String(answer.error)] ?? NOT_SAVED }
      // (what was sent is no longer a change; anything changed while it was on its way still is)
      const draft = { ...s.draft }
      const placing = { ...s.placing }
      for (const { app, to } of changes) {
        if (draft[app] === to) delete draft[app]
        if (placing[app] === to) delete placing[app]
      }
      return { ...stands, draft, placing }
    })
    // (kept: Settings says how long until it is everyone's, published.ts)
    if (answer && 'sees' in answer && answer.ok === true) savedNow()
    return
  }
  const by = who.name || who.email
  settings.set((s) => {
    const changes = unsaved(s)
    if (!changes.length) return s
    const at = Date.now()
    const saved = { ...s.saved }
    const placed = { ...s.placed }
    for (const { app, to } of changes) {
      if (isPlace(to)) {
        if (to === comes(app)) delete placed[app]
        else placed[app] = to
      } else if (to === AS_IT_COMES) delete saved[app]
      else saved[app] = to
    }
    const made = changes.map((c, i): Change => ({ id: `${at.toString(36)}-${i}`, at, by, ...c }))
    const next = { ...s, saved, draft: {}, placed, placing: {}, history: [...made, ...s.history].slice(0, HISTORY) }
    write(next)
    return next
  })
}

/** Discard: what was changed and not saved is forgotten. */
export const discard = () => settings.set((s) => (Object.keys(s.draft).length || Object.keys(s.placing).length || s.said ? { ...s, draft: {}, placing: {}, said: null } : s))

/** Put back: the app is set as it was before that change. Like any change it is saved by Save. (The change is
 * given whole: it may be one of History's earlier pages, os/history.ts, and not among the newest here.) */
export function putBack(change: Change) {
  if (isMove(change)) setPlace(change.app, change.from)
  else if (isSees(change.from)) setSees(change.app, change.from)
}

/** The desk as someone of that level would have it (null: as themselves). */
export const lookAsLevel = (as: Level | null) => settings.set((s) => (s.as === as && !s.asPerson ? s : { ...s, as, asPerson: null }))

/** The desk as one person of the dataroom's list would have it (null: as themselves). */
export const lookAsPerson = (person: AsPerson | null) => settings.set((s) => (!person && !s.as && !s.asPerson ? s : { ...s, as: person ? person.level : null, asPerson: person }))

/** Whether an app is there for whoever is here: true or false, or null while it is not yet known who is.
 * (An app that is for everyone is there whoever it turns out to be.) */
export function mayOpen(id: AppId, who: Account = account.get(), s: Settings = settings.get()): boolean | null {
  if (!settable(id)) return true
  const team = isTeam(who)
  // The dataroom: an app left off one person's desk is not there for them, nor for the team looking at their
  // desk. (On the real site the server says theirs with the rest of what is hidden from them; the demo's are
  // on its own list, os/account.ts)
  if (team ? s.asPerson?.hidden.includes(id) : who.status === 'member' && who.off?.includes(id)) return false
  // (Mail, while every exchange it shows is a placeholder, is the team's alone: os/held.ts. One of the team looking
  // at the desk as another level would have it sees it as that level would. On the real site it is not known until
  // the server has said what is published, which may make one real)
  if (id === 'mail' && mailHeld() && !(team && !s.as)) return who.status === 'checking' || !published.get() ? null : false
  // (a draft is the team's own, and so is looking as another level: neither is anyone else's to have)
  const sees = team ? seesOf(id, s) : savedSees(id, s)
  if (sees === 'everyone') return true
  if (sees === 'nobody') return false
  const level = levelOf(who)
  if (level === null) return null
  // (the rule is the store's, which the server hides by as well: store/shared/settings.ts)
  return thereFor(sees, team ? (s.as ?? 'team') : level)
}

/** The apps that are not there for whoever is here, as one line of ids (a store's selector wants a value that
 * is the same while nothing has changed). One that is not yet known to be theirs is among them: its icon is
 * not drawn until it is. */
const hiddenNow = () => SETTABLE.filter((id) => mayOpen(id) !== true).join(' ')
export const hidden = createStore<string>(hiddenNow())
/** The apps whose icons are in Apps, as one line of ids in the same way: what the Dock, the desk and Apps
 * itself are drawn by (os/layout.ts, apps/Apps.tsx). */
const tuckedNow = () => SETTABLE.filter((id) => placeOf(id) === 'apps').join(' ')
export const tucked = createStore<string>(tuckedNow())
const told = () => {
  hidden.set(hiddenNow())
  tucked.set(tuckedNow())
}
settings.subscribe(told)
// (Mail is there for anybody once an exchange in it is real, and that can change as the team's lists are drawn: os/held.ts)
rev.subscribe(told)
published.subscribe(told)
/** Whether an app's icon is in Apps (and so neither in the Dock nor out on the desktop). */
export const inApps = (id: string, line: string = tucked.get()) => !!line && line.split(' ').includes(id)
/** On the real site: the team member whom what is set was last asked of the server for. */
let askedFor: string | null = null
account.subscribe(() => {
  // (what is not saved, and looking as another level, are the team's: whoever is here now is not of it)
  const who = account.get()
  if (who.status !== 'checking' && !isTeam(who)) settings.set((s) => (Object.keys(s.draft).length || Object.keys(s.placing).length || s.as || s.asPerson || s.said ? { ...s, draft: {}, placing: {}, as: null, asPerson: null, said: null } : s))
  // On the real site, whoever is here has just been told which apps are not there for them (os/account.ts,
  // `hidden`). For anyone but the team that is all there is of what is set. One of the team is shown everything
  // but what is for no one, which is that same list, until the server has said the whole of it (`load`)
  if (LIVE && (who.status === 'anon' || who.status === 'member')) {
    const list = who.hidden ?? []
    keepHidden(list)
    // (and where apps have been moved to, which is the same for everybody and is all of it there is)
    const placed = placedOf(who.place)
    keepPlaced(placed)
    const team = isTeam(who) && who.status === 'member' ? who.email : null
    if (!team || team !== askedFor) (settings.set((s) => ({ ...s, saved: fromHidden(list), placed, history: [], kept: null })), tellNoted([]))
    else settings.set((s) => (JSON.stringify(s.placed) === JSON.stringify(placed) ? s : { ...s, placed }))
    if (team && team !== askedFor) void load()
    askedFor = team
  }
  told()
})

/** Whether an app is drawn for whoever is here: in the Dock, on the desk, in Apps, in a menu. */
export const inSight = (id: string, line: string = hidden.get()) => !line || !line.split(' ').includes(id)

// Another window of the site, in this browser, has saved: this one has it too
if (typeof window !== 'undefined' && ACCOUNT_DEMO) {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEPT) return
    const now = read()
    settings.set((s) => ({ ...s, saved: now.sees, placed: now.place, history: now.history }))
  })
}
