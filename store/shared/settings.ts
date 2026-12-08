import type { Level } from './events.js'

// What Shrug's team sets in Settings (Dom's voice note of 4 Dec; his answers of 5 Dec), as the desk and the
// server both have it: who an app can be there for, which apps can be set, and the rule that says whether an
// app is there for someone. It is written once, here, so that the demo, which keeps what is saved in the
// browser (the desktop's src/os/settings.ts), and the server, which keeps it for everybody (api/settings.ts),
// cannot come to say different things.
//
// This is the first of Settings, and the highest level he asked for: whether an app is there at all, and for
// whom. The rules inside an app are not here and are not Settings' to change ("Those should stay, those
// should not be changeable within this settings app").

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
export const isSees = (value: unknown): value is Sees => SEES.some((choice) => choice.id === value)
export const seesName = (sees: Sees) => SEES.find((choice) => choice.id === sees)!.name

/** An app as it comes, with nothing set: there for everyone. */
export const AS_IT_COMES: Sees = 'everyone'

/** The apps Settings lists, in its order: the Dock's, then the desk's, then what is in Apps. What is not among
 * them is not Settings' to hide: the windows that belong to the system (About Shrug, Preview, Apps, a folder),
 * the team's own two (the Dashboard and Settings itself), and what is 2002's alone, where design is paused.
 * (They are the desk's ids for its apps, src/os/apps.ts, which holds that each of these is one.) */
export const SETTABLE_APPS = ['finder', 'messages', 'notes', 'mail', 'workspace', 'store', 'books', 'myvip', 'investors', 'wallpapers', 'photobooth', 'youtube', 'netflix', 'figma', 'modretro', 'halloffame', 'write', 'quicktime', 'updates', 'weather', 'portal', 'terminal', 'notepad', 'spotify'] as const
export type Settable = (typeof SETTABLE_APPS)[number]
export const isSettable = (id: unknown): id is Settable => (SETTABLE_APPS as readonly unknown[]).includes(id)

/** What is set: the apps that are not as they come, each with who it is there for. */
export type Chosen = Partial<Record<Settable, Sees>>

/** Whose desk it is, for the rule: someone at one of the four levels, or one of Shrug's own team. */
export type Whose = Level | 'team'

/** Whether an app that is set so is there for them. The team is shown everything but what is for no one. */
export const thereFor = (sees: Sees, whose: Whose): boolean =>
  sees === 'everyone' ? true : sees === 'nobody' ? false : whose === 'team' ? true : sees === 'team' ? false : sees === 'lps' ? whose === 'lp' : sees === 'whitelisted' ? whose === 'lp' || whose === 'whitelisted' : whose !== 'visitor'

/** The apps that are not there for them, in Settings' order. */
export const hiddenFrom = (chosen: Chosen, whose: Whose): Settable[] => SETTABLE_APPS.filter((id) => !thereFor(chosen[id] ?? AS_IT_COMES, whose))

/** What is set, read with care: it may have been kept by another version of the site, or not by the site at
 * all. An app that is not one of them, or a choice that is not one, is left out; and so is one that is as it
 * comes, which is not kept. It is always in Settings' order, however it was kept. */
export function chosenOf(kept: unknown): Chosen {
  const chosen: Chosen = {}
  if (!kept || typeof kept !== 'object' || Array.isArray(kept)) return chosen
  for (const id of SETTABLE_APPS) {
    const value = (kept as Record<string, unknown>)[id]
    if (isSees(value) && value !== AS_IT_COMES) chosen[id] = value
  }
  return chosen
}

// ---- Where an app's icon is (Dom, 7 Dec: "Separate apps in the left side section by Public Apps + Hidden Apps,
// with anything that's not currently on the desktop added to the Hidden Apps section. Niv and team users should
// be able to drag/drop apps in and out of this folder at will, which will change the category that the apps end
// up in."). An app is out, on the desktop or in the Dock, or it is in Apps, the folder in the desk's corner. It
// is set for everybody, as who sees an app is, and kept beside it in the same piece; but it is any of the team's
// to change, where who sees an app is an Owner's.

/** Where an app's icon is: out on the desktop (or in the Dock), or in Apps. */
export type Place = 'desk' | 'apps'
/** The two, as Settings heads them. */
export const PLACES: { id: Place; name: string }[] = [
  { id: 'desk', name: 'Public Apps' },
  { id: 'apps', name: 'Hidden Apps' },
]
export const isPlace = (value: unknown): value is Place => value === 'desk' || value === 'apps'
export const placeName = (place: Place) => PLACES.find((one) => one.id === place)!.name

/** The apps that come in Apps. The rest come out, in the Dock or on the desktop. (Write came in Apps until
 * 7 Dec: "Write should be on the desktop".) */
export const COME_IN_APPS: readonly Settable[] = ['quicktime', 'updates', 'weather', 'portal', 'terminal', 'notepad', 'spotify']
/** Where an app is as it comes, with nothing set. */
export const comesAt = (id: Settable): Place => (COME_IN_APPS.includes(id) ? 'apps' : 'desk')

/** What is set of where apps are: those that are not where they come, each with where it is. */
export type Placed = Partial<Record<Settable, Place>>

/** It, read with care, as `chosenOf` reads who sees what: only an app that can be set, only one of the two
 * places, and never one that is where it comes. In Settings' order. */
export function placedOf(kept: unknown): Placed {
  const placed: Placed = {}
  if (!kept || typeof kept !== 'object' || Array.isArray(kept)) return placed
  for (const id of SETTABLE_APPS) {
    const value = (kept as Record<string, unknown>)[id]
    if (isPlace(value) && value !== comesAt(id)) placed[id] = value
  }
  return placed
}

/** One change: an app, and either who it was there for and who it is to be there for, or where its icon was
 * and where it is to be. (The six choices and the two places share no word, so which it is can be read from it.) */
export interface Asked {
  app: Settable
  from: Sees | Place
  to: Sees | Place
}
/** Whether a change is to where an app is (and not to who sees it). */
export const isMove = (change: { from: unknown; to: unknown }): change is { from: Place; to: Place } => isPlace(change.from) && isPlace(change.to)

/** One saved change, as History lists it. */
export interface Change extends Asked {
  id: string
  at: number
  /** Who saved it: their name, or their address where they have given none. */
  by: string
}

/** What changed between what was set and what is, in Settings' order. */
export const changesBetween = (before: Chosen, after: Chosen): Asked[] =>
  SETTABLE_APPS.filter((id) => (before[id] ?? AS_IT_COMES) !== (after[id] ?? AS_IT_COMES)).map((id) => ({ app: id, from: before[id] ?? AS_IT_COMES, to: after[id] ?? AS_IT_COMES }))
/** And what moved between where apps were and where they are. */
export const movesBetween = (before: Placed, after: Placed): Asked[] =>
  SETTABLE_APPS.filter((id) => (before[id] ?? comesAt(id)) !== (after[id] ?? comesAt(id))).map((id) => ({ app: id, from: before[id] ?? comesAt(id), to: after[id] ?? comesAt(id) }))

/** What is set once some changes are made to it. (A change to where an app is leaves who sees it alone.) */
export function withChanges(chosen: Chosen, changes: readonly Asked[]): Chosen {
  const next: Chosen = { ...chosen }
  for (const { app, to } of changes) if (isSees(to)) next[app] = to
  return chosenOf(next)
}
/** Where apps are once some changes are made. (A change to who sees an app leaves where it is alone.) */
export function withMoves(placed: Placed, changes: readonly Asked[]): Placed {
  const next: Placed = { ...placed }
  for (const { app, to } of changes) if (isPlace(to)) next[app] = to
  return placedOf(next)
}

/** Changes asked for, read with care: a list of one or more, each naming an app that can be set and either two
 * choices that differ or two places that do, and no app twice for the one kind. Anything else is not a save,
 * and is null. */
export function askedOf(raw: unknown): Asked[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > SETTABLE_APPS.length * 2) return null
  const asked: Asked[] = []
  for (const one of raw as unknown[]) {
    if (!one || typeof one !== 'object') return null
    const { app, from, to } = one as Record<string, unknown>
    const move = isPlace(from) && isPlace(to)
    if (!isSettable(app) || !(move || (isSees(from) && isSees(to))) || from === to || asked.some((a) => a.app === app && isMove(a) === move)) return null
    asked.push({ app, from: from as Sees | Place, to: to as Sees | Place })
  }
  return asked
}

/** How many changes History shows: the newest. */
export const HISTORY = 200
