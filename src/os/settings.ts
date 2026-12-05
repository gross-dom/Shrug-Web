import type { Level } from '../../store/shared/events'
import { AS_IT_COMES, chosenOf, HISTORY, isSees, isSettable, SETTABLE_APPS, thereFor, type Sees } from '../../store/shared/settings'
import { account, ACCOUNT_DEMO, isOwner, isTeam, levelOf, type Account } from './account'
import type { AppId } from './apps'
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

export type { Sees } from '../../store/shared/settings'
export { SEES, seesName } from '../../store/shared/settings'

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
  from: Sees
  to: Sees
}

type Chosen = Partial<Record<AppId, Sees>>

export interface Settings {
  saved: Chosen
  draft: Chosen
  /** The newest first. */
  history: Change[]
  /** The desk shown as someone of another level would have it, to the team member looking: null for as
   * themselves. It is only which apps are there: nothing of theirs is locked or unlocked by it. */
  as: Level | null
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
  history: Change[]
}

/** History, read with care: it may have been kept by another version, or not by the site. */
const historyIn = (list: unknown): Change[] =>
  (Array.isArray(list) ? (list as (Change | null)[]) : [])
    .filter((c): c is Change => !!c && typeof c === 'object' && typeof c.id === 'string' && typeof c.at === 'number' && typeof c.by === 'string' && settable(c.app) && isSees(c.from) && isSees(c.to))
    .slice(0, HISTORY)

/** What this browser has kept, read with care: it may have been kept by another version, or not by the site. */
function read(): Kept {
  const none: Kept = { sees: {}, history: [] }
  if (typeof window === 'undefined' || !ACCOUNT_DEMO) return none
  try {
    const from = JSON.parse(window.localStorage.getItem(KEPT) ?? 'null') as Partial<Kept> | null
    if (!from || typeof from !== 'object') return none
    return { sees: chosenOf(from.sees), history: historyIn(from.history) }
  } catch {
    return none
  }
}

function write(s: Settings) {
  try {
    window.localStorage.setItem(KEPT, JSON.stringify({ sees: s.saved, history: s.history } satisfies Kept))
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

const kept = read()
export const settings = createStore<Settings>({ saved: LIVE ? lastHidden() : kept.sees, draft: {}, history: kept.history, as: null, saving: false, said: null, kept: LIVE ? null : true })

/** Who an app is there for: as the team member at the window has it, saved or not. */
export const seesOf = (id: AppId, s: Settings = settings.get()): Sees => s.draft[id] ?? s.saved[id] ?? AS_IT_COMES
/** And as it was last saved. */
export const savedSees = (id: AppId, s: Settings = settings.get()): Sees => s.saved[id] ?? AS_IT_COMES

/** What has been changed and not saved, in Settings' order. */
export const unsaved = (s: Settings = settings.get()): { app: AppId; from: Sees; to: Sees }[] =>
  SETTABLE.filter((id) => s.draft[id] !== undefined && s.draft[id] !== savedSees(id, s)).map((id) => ({ app: id, from: savedSees(id, s), to: s.draft[id]! }))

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
  settings.set((s) => ({ ...s, saved: chosenOf(answer.sees), history: historyIn(answer.history), kept: answer.kept === true }))
}

/** Save: what was changed is published, and each change is written into History under whoever saved it. It is
 * an Owner's to do. In the demo it is kept in this browser; on the real site the server keeps it, or says why
 * it has not: somebody else saved first (what stands is then shown, with what was not saved still in hand). */
export async function save() {
  const who = account.get()
  if (!isOwner(who) || who.status !== 'member') return
  if (LIVE) {
    const changes = unsaved()
    if (!changes.length || settings.get().saving) return
    settings.set((s) => ({ ...s, saving: true, said: null }))
    const answer = await ask('POST', { changes })
    settings.set((s) => {
      if (!answer || !('sees' in answer)) return { ...s, saving: false, said: SAID[String(answer?.error)] ?? NOT_SAVED }
      // What stands now, whether this save was kept or another came first
      const stands = { ...s, saving: false, saved: chosenOf(answer.sees), history: historyIn(answer.history), kept: answer.kept === true }
      if (answer.ok !== true) return { ...stands, said: SAID[String(answer.error)] ?? NOT_SAVED }
      // (what was sent is no longer a change; anything changed while it was on its way still is)
      const draft = { ...s.draft }
      for (const { app, to } of changes) if (draft[app] === to) delete draft[app]
      return { ...stands, draft }
    })
    return
  }
  const by = who.name || who.email
  settings.set((s) => {
    const changes = unsaved(s)
    if (!changes.length) return s
    const at = Date.now()
    const saved = { ...s.saved }
    for (const { app, to } of changes) {
      if (to === AS_IT_COMES) delete saved[app]
      else saved[app] = to
    }
    const made = changes.map((c, i): Change => ({ id: `${at.toString(36)}-${i}`, at, by, ...c }))
    const next = { ...s, saved, draft: {}, history: [...made, ...s.history].slice(0, HISTORY) }
    write(next)
    return next
  })
}

/** Discard: what was changed and not saved is forgotten. */
export const discard = () => settings.set((s) => (Object.keys(s.draft).length || s.said ? { ...s, draft: {}, said: null } : s))

/** Put back: the app is set as it was before that change. Like any change it is saved by Save. */
export function putBack(id: string) {
  const change = settings.get().history.find((c) => c.id === id)
  if (change) setSees(change.app, change.from)
}

/** The desk as someone of that level would have it (null: as themselves). */
export const lookAsLevel = (as: Level | null) => settings.set((s) => (s.as === as ? s : { ...s, as }))

/** Whether an app is there for whoever is here: true or false, or null while it is not yet known who is.
 * (An app that is for everyone is there whoever it turns out to be.) */
export function mayOpen(id: AppId, who: Account = account.get(), s: Settings = settings.get()): boolean | null {
  if (!settable(id)) return true
  const team = isTeam(who)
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
const told = () => hidden.set(hiddenNow())
settings.subscribe(told)
/** On the real site: the team member whom what is set was last asked of the server for. */
let askedFor: string | null = null
account.subscribe(() => {
  // (what is not saved, and looking as another level, are the team's: whoever is here now is not of it)
  const who = account.get()
  if (who.status !== 'checking' && !isTeam(who)) settings.set((s) => (Object.keys(s.draft).length || s.as || s.said ? { ...s, draft: {}, as: null, said: null } : s))
  // On the real site, whoever is here has just been told which apps are not there for them (os/account.ts,
  // `hidden`). For anyone but the team that is all there is of what is set. One of the team is shown everything
  // but what is for no one, which is that same list, until the server has said the whole of it (`load`)
  if (LIVE && (who.status === 'anon' || who.status === 'member')) {
    const list = who.hidden ?? []
    keepHidden(list)
    const team = isTeam(who) && who.status === 'member' ? who.email : null
    if (!team || team !== askedFor) settings.set((s) => ({ ...s, saved: fromHidden(list), history: [], kept: null }))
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
    settings.set((s) => ({ ...s, saved: now.sees, history: now.history }))
  })
}
