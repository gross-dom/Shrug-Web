import type { Level } from '../../store/shared/events'
import { account, ACCOUNT_DEMO, isTeam, levelOf, type Account } from './account'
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
// visitor is shown of a price. This is only whether the app is there at all, and for whom.
//
// Until the store's server is switched on the site is a demo, and so is this: what is saved is kept in this
// browser (its local storage) and goes nowhere else. On the real site it is the server's to keep, for
// everybody, and the server's to refuse from anyone who is not on the team; that part is not built, so there
// the window does not open at all (os/wm.ts).

/** Who an app is there for. Each takes in the ones after it in this list: an LP is on Shrug's list, and
 * whoever is on the list is logged in. The team is shown everything but what is for no one. */
export type Sees = 'everyone' | 'members' | 'whitelisted' | 'lps' | 'team' | 'nobody'

/** The choices, in the order the control lists them, as it words them. */
export const SEES: { id: Sees; name: string }[] = [
  { id: 'everyone', name: 'Everyone' },
  { id: 'members', name: 'Logged in' },
  { id: 'whitelisted', name: 'Whitelisted' },
  { id: 'lps', name: 'LPs' },
  { id: 'team', name: 'Team only' },
  { id: 'nobody', name: 'No one' },
]
export const seesName = (sees: Sees) => SEES.find((choice) => choice.id === sees)!.name

/** The apps Settings lists, in its order: the Dock's, then the desk's, then what is in Apps. What is not among
 * them is not Settings' to hide: the windows that belong to the system (About Shrug, Preview, Apps, a folder),
 * the team's own two (the Dashboard and Settings itself), and what is 2002's alone, where design is paused. */
export const SETTABLE: AppId[] = ['finder', 'messages', 'notes', 'mail', 'workspace', 'store', 'books', 'myvip', 'investors', 'wallpapers', 'photobooth', 'youtube', 'netflix', 'modretro', 'halloffame', 'quicktime', 'updates', 'weather', 'portal', 'terminal', 'notepad', 'write', 'spotify']
const settable = (id: unknown): id is AppId => (SETTABLE as unknown[]).includes(id)
const isSees = (value: unknown): value is Sees => SEES.some((choice) => choice.id === value)

/** An app as it comes, with nothing set: there for everyone. */
export const AS_IT_COMES: Sees = 'everyone'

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
}

/** The levels a desk can be looked at as, as the control words them. */
export const LEVELS_AS: { id: Level; name: string }[] = [
  { id: 'visitor', name: 'A visitor' },
  { id: 'member', name: 'Logged in' },
  { id: 'whitelisted', name: 'Whitelisted' },
  { id: 'lp', name: 'An LP' },
]

const KEPT = 'shrug:settings.v1'
/** How many changes History keeps: the newest. */
const HISTORY = 200

interface Kept {
  sees: Chosen
  history: Change[]
}

/** What this browser has kept, read with care: it may have been kept by another version, or not by the site. */
function read(): Kept {
  const none: Kept = { sees: {}, history: [] }
  if (typeof window === 'undefined' || !ACCOUNT_DEMO) return none
  try {
    const from = JSON.parse(window.localStorage.getItem(KEPT) ?? 'null') as Partial<Kept> | null
    if (!from || typeof from !== 'object') return none
    const sees: Chosen = {}
    for (const [id, value] of Object.entries(from.sees ?? {})) if (settable(id) && isSees(value) && value !== AS_IT_COMES) sees[id] = value
    const history = (Array.isArray(from.history) ? from.history : [])
      .filter((c): c is Change => !!c && typeof c === 'object' && typeof c.id === 'string' && typeof c.at === 'number' && typeof c.by === 'string' && settable(c.app) && isSees(c.from) && isSees(c.to))
      .slice(0, HISTORY)
    return { sees, history }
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

const kept = read()
export const settings = createStore<Settings>({ saved: kept.sees, draft: {}, history: kept.history, as: null })

/** Who an app is there for: as the team member at the window has it, saved or not. */
export const seesOf = (id: AppId, s: Settings = settings.get()): Sees => s.draft[id] ?? s.saved[id] ?? AS_IT_COMES
/** And as it was last saved. */
export const savedSees = (id: AppId, s: Settings = settings.get()): Sees => s.saved[id] ?? AS_IT_COMES

/** What has been changed and not saved, in Settings' order. */
export const unsaved = (s: Settings = settings.get()): { app: AppId; from: Sees; to: Sees }[] =>
  SETTABLE.filter((id) => s.draft[id] !== undefined && s.draft[id] !== savedSees(id, s)).map((id) => ({ app: id, from: savedSees(id, s), to: s.draft[id]! }))

/** A change, not yet saved: drawn at once on the desk of whoever made it. */
export function setSees(id: AppId, to: Sees) {
  if (!settable(id) || !isSees(to)) return
  settings.set((s) => {
    const draft = { ...s.draft }
    if (to === savedSees(id, s)) delete draft[id]
    else draft[id] = to
    return { ...s, draft }
  })
}

/** Save: what was changed is published, and each change is written into History under whoever saved it. */
export function save() {
  const who = account.get()
  if (!isTeam(who) || who.status !== 'member') return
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
export const discard = () => settings.set((s) => (Object.keys(s.draft).length ? { ...s, draft: {} } : s))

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
  if (team && !s.as) return true
  const as = team ? s.as! : level
  if (sees === 'team') return false
  if (sees === 'lps') return as === 'lp'
  if (sees === 'whitelisted') return as === 'lp' || as === 'whitelisted'
  return as !== 'visitor'
}

/** The apps that are not there for whoever is here, as one line of ids (a store's selector wants a value that
 * is the same while nothing has changed). One that is not yet known to be theirs is among them: its icon is
 * not drawn until it is. */
const hiddenNow = () => SETTABLE.filter((id) => mayOpen(id) !== true).join(' ')
export const hidden = createStore<string>(hiddenNow())
const told = () => hidden.set(hiddenNow())
settings.subscribe(told)
account.subscribe(() => {
  // (what is not saved, and looking as another level, are the team's: whoever is here now is not of it)
  const who = account.get()
  if (who.status !== 'checking' && !isTeam(who)) settings.set((s) => (Object.keys(s.draft).length || s.as ? { ...s, draft: {}, as: null } : s))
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
