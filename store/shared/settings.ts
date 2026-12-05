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
export const SETTABLE_APPS = ['finder', 'messages', 'notes', 'mail', 'workspace', 'store', 'books', 'myvip', 'investors', 'wallpapers', 'photobooth', 'youtube', 'netflix', 'modretro', 'halloffame', 'quicktime', 'updates', 'weather', 'portal', 'terminal', 'notepad', 'write', 'spotify'] as const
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

/** One change: an app, who it was there for, and who it is to be there for. */
export interface Asked {
  app: Settable
  from: Sees
  to: Sees
}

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

/** What is set once some changes are made to it. */
export function withChanges(chosen: Chosen, changes: readonly Asked[]): Chosen {
  const next: Chosen = { ...chosen }
  for (const { app, to } of changes) next[app] = to
  return chosenOf(next)
}

/** Changes asked for, read with care: a list of one or more, each naming an app that can be set and two
 * choices that differ, and no app twice. Anything else is not a save, and is null. */
export function askedOf(raw: unknown): Asked[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > SETTABLE_APPS.length) return null
  const asked: Asked[] = []
  for (const one of raw as unknown[]) {
    if (!one || typeof one !== 'object') return null
    const { app, from, to } = one as Record<string, unknown>
    if (!isSettable(app) || !isSees(from) || !isSees(to) || from === to || asked.some((a) => a.app === app)) return null
    asked.push({ app, from, to })
  }
  return asked
}

/** How many changes History shows: the newest. */
export const HISTORY = 200
