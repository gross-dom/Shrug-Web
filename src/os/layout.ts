import { account } from './account'
import type { AppId } from './apps'
import { INTO_APPS } from './apps-panel'
import { DOCK } from './held'
import { createStore } from './store'

// Where the icons are: which apps are in the Dock and in what order, which are out on the desk, and where on
// the desk each has been put. An icon can be dragged about the desk; an app's icon can be dragged from the
// desk into the Dock, along the Dock, and out of the Dock onto the desk (Surface.tsx and Dock.tsx do the
// dragging; this is what they change).
//
// It is kept for whoever is logged in, so that their desk is as they left it the next time: in this browser,
// under their account. Someone who is not logged in can move things too, for as long as the page is open;
// logging in keeps what they have arranged if their account has nothing kept yet. (Kept in the browser, it
// does not follow them to another device: that needs a place on their member's row, which is Shrug's to add.)
//
// Only the desktop reads this: a phone has neither a desk nor a Dock of this kind.

/** What is on the desk as it comes: files and folders (which stay on the desk), then the apps that live there. */
// (Apps stands where the Bench folder stood, and like a folder it stays on the desk: Dom, 1 Dec)
// (the one-pager, Notepad and Write are in Apps, and not out on the desk: Dom, 2 Dec. Nor is Case Studies in the
// Dock: os/apps.ts. 2002's desk and Dock, where design is paused, keep what they had: dockOf and deskOf, below)
export const DESK_FILES = ['portfolio', 'wallpapers', 'apps'] as const
export const DESK_APPS: AppId[] = ['investors', 'photobooth', 'spotify', 'youtube', 'modretro', 'halloffame']
/** The order they come in, down the desk: what is for investors at its head (Accredited Investors Only), then
 * the files, then the apps. */
// (Apps is at the desk's bottom right, by itself, where the Bench folder was until 1 Dec: Updates, Investor
// Portal, QuickTime Player and Weather are in it, and not out on the desk. Dom, 30 Nov and 1 Dec)
const DESK_ORDER = ['investors', 'portfolio', 'wallpapers', 'photobooth', 'spotify', 'youtube', 'modretro', 'halloffame', 'apps']
/** The files that stay on the desk and never go into the Dock: today's, and the one-pager, which 2002's desk still has. */
const FILES: readonly string[] = [...DESK_FILES, 'one-pager']

/** The Dock as it is drawn. Today, what is in Apps is not drawn in it (where Case Studies has been moved into
 * it in 2002, that is 2002's). In 2002, where design is paused, Case Studies is
 * in its place there as it was, after FAQs, wherever the rest have been moved to. */
export function dockOf(dock: readonly AppId[], then: boolean, desk: readonly string[] = []): AppId[] {
  if (!then) return dock.filter((id) => !INTO_APPS.includes(id))
  // (nor where it has been taken out of that Dock onto that desk)
  if (dock.includes('terminal') || desk.includes('terminal')) return [...dock]
  const after = dock.indexOf('notes')
  const at = after < 0 ? Math.min(3, dock.length) : after + 1
  return [...dock.slice(0, at), 'terminal', ...dock.slice(at)]
}

/** The desk as it is drawn: today without what is in Apps; in 2002 with the one-pager's file after Portfolio, as it was. */
export function deskOf(desk: readonly string[], then: boolean): string[] {
  if (!then) return desk.filter((id) => !INTO_APPS.includes(id))
  if (desk.includes('one-pager')) return [...desk]
  const after = desk.indexOf('portfolio')
  const at = after < 0 ? Math.min(2, desk.length) : after + 1
  return [...desk.slice(0, at), 'one-pager', ...desk.slice(at)]
}
/** The one Dock icon that stays where it is, as the Finder's does on a Mac. */
export const FIXED: AppId = 'finder'

/** Where an icon has been put on the desk: how far its right edge is from the screen's, and its top from the screen's. */
export interface Spot {
  r: number
  t: number
}

export interface Layout {
  /** The apps in the Dock, in order. */
  dock: AppId[]
  /** What is out on the desk, in the order it was put there. Something with no spot of its own is in the line down the right. */
  desk: string[]
  at: Record<string, Spot>
}

const fresh = (): Layout => ({ dock: [...DOCK], desk: [...DESK_FILES, ...DESK_APPS].sort((a, b) => DESK_ORDER.indexOf(a) - DESK_ORDER.indexOf(b)), at: {} })

/** A layout that was kept, made good: nothing in it that is not here any more, and nothing here left out of it. */
function sound(kept: Partial<Layout> | null): Layout {
  const base = fresh()
  if (!kept || !Array.isArray(kept.dock) || !Array.isArray(kept.desk)) return base
  // (what is in Apps since 2 Dec is let go of in a layout kept before then, wherever it had been put, and nothing
  // else that was kept is moved: Case Studies out of the Dock, Notepad and Write off the desk. The one-pager is a
  // file, and is kept where it was for 2002's desk, which still has it; today's desk does not draw it: deskOf)
  const apps = new Set<string>([...base.dock, ...DESK_APPS])
  // (a desk kept before 1 Dec has the Bench where Apps is now: wherever it was put, Apps is)
  const was = (id: string) => (id === 'bench' ? 'apps' : id)
  const keptDesk = kept.desk.map(was)
  const keptAt = Object.fromEntries(Object.entries(kept.at ?? {}).map(([id, spot]) => [was(id), spot]))
  const dock = kept.dock.filter((id, i, all) => apps.has(id) && all.indexOf(id) === i)
  const desk = keptDesk.filter((id, i, all) => (apps.has(id) || FILES.includes(id)) && all.indexOf(id) === i && !dock.includes(id as AppId))
  // Whatever is new since it was kept goes where it comes: a Dock app to the Dock's end, the rest to the desk
  for (const id of base.dock) if (!dock.includes(id) && !desk.includes(id)) dock.push(id)
  for (const id of base.desk) if (!desk.includes(id) && !dock.includes(id as AppId)) desk.push(id)
  if (!dock.includes(FIXED)) dock.unshift(FIXED)
  const at: Record<string, Spot> = {}
  for (const id of desk) {
    const spot = keptAt[id]
    if (spot && Number.isFinite(spot.r) && Number.isFinite(spot.t)) at[id] = { r: spot.r, t: spot.t }
  }
  return { dock, desk: desk.filter((id) => id !== FIXED), at }
}

const KEY = (email: string) => `shrug:layout.v1:${email.toLowerCase()}`
function read(email: string): Layout | null {
  try {
    const kept = window.localStorage.getItem(KEY(email))
    return kept ? sound(JSON.parse(kept) as Partial<Layout>) : null
  } catch {
    return null
  }
}

export const layout = createStore<Layout>(fresh())

/** Whose layout this is: the address of whoever is logged in, or nobody. */
let whose: string | null = null
let touched = false

function change(next: Layout) {
  touched = true
  layout.set(next)
  if (!whose) return
  try {
    window.localStorage.setItem(KEY(whose), JSON.stringify(next))
  } catch {
    // No storage: it is as they left it for as long as the page is open
  }
}

// Whoever logs in gets their desk as they left it; whoever logs out leaves a desk as it comes
if (typeof window !== 'undefined')
  account.subscribe(() => {
    const now = account.get()
    if (now.status === 'checking') return
    const email = now.status === 'member' ? now.email : null
    if (email === whose) return
    whose = email
    if (!email) {
      touched = false
      return layout.set(fresh())
    }
    const kept = read(email)
    if (kept) layout.set(kept)
    // Nothing kept for them yet: what they arranged before logging in is theirs from now on
    else if (touched) change(layout.get())
  })

/** Puts something on the desk where it was dropped. */
export function placeOnDesk(id: string, spot: Spot) {
  const now = layout.get()
  change({ dock: now.dock.filter((app) => app !== id), desk: now.desk.includes(id) ? now.desk : [...now.desk, id], at: { ...now.at, [id]: spot } })
}

/** Puts something into the line of icons down the right, beside one that is in it: before it, or after. */
function joinLine(id: string, beside: string, before: boolean) {
  const now = layout.get()
  const desk = now.desk.filter((item) => item !== id)
  const there = desk.indexOf(beside)
  desk.splice(there < 0 ? desk.length : there + (before ? 0 : 1), 0, id)
  const at = { ...now.at }
  delete at[id]
  change({ dock: now.dock.filter((app) => app !== id), desk, at })
}

/** Something let go of over the desk: it is put where it was dropped, as `placeOnDesk` puts it; but where
 * that is on the line of icons down the right, it goes into the line there, among them, and the line makes
 * room. (Left where it fell, it lay on top of whichever icon was under it: Niv, 27 Nov.) `wide` and `tall`
 * are the icon's own size. */
export function dropOnDesk(id: string, spot: Spot, wide = 92, tall = 80) {
  const left = window.innerWidth - spot.r - wide
  const top = spot.t
  const line = [...document.querySelectorAll<HTMLElement>('.desk .desk__item')].filter((el) => el.dataset.desk && el.dataset.desk !== id).map((el) => ({ id: el.dataset.desk!, box: el.getBoundingClientRect() }))
  const over = line.filter(({ box }) => left < box.right + 6 && left + wide > box.left - 6 && top < box.bottom + 6 && top + tall > box.top - 6)
  if (!over.length) return placeOnDesk(id, spot)
  // (beside whichever of them its middle is nearest: above that one's middle it goes before it, below it after)
  const mid = { x: left + wide / 2, y: top + tall / 2 }
  const far = ({ box }: { box: DOMRect }) => Math.hypot(box.left + box.width / 2 - mid.x, box.top + box.height / 2 - mid.y)
  const nearest = over.reduce((a, b) => (far(b) < far(a) ? b : a))
  joinLine(id, nearest.id, mid.y < nearest.box.top + nearest.box.height / 2)
}

/** Moves an app into the Dock, before the icon that is at `index` there now. */
export function toDock(id: AppId, index: number) {
  const now = layout.get()
  if (id === FIXED) return
  const dock = now.dock.filter((app) => app !== id)
  // (never before the icon that stays put)
  dock.splice(Math.max(dock[0] === FIXED ? 1 : 0, Math.min(dock.length, index)), 0, id)
  const at = { ...now.at }
  delete at[id]
  change({ dock, desk: now.desk.filter((item) => item !== id), at })
}

/** Takes an app out of the Dock (its menu's Remove from Dock): it is on the desk, at the end of the line down the right. */
export function offDock(id: AppId) {
  const now = layout.get()
  if (id === FIXED || !now.dock.includes(id)) return
  const at = { ...now.at }
  delete at[id]
  change({ dock: now.dock.filter((app) => app !== id), desk: [...now.desk.filter((item) => item !== id), id], at })
}

/** Everything back where it comes. */
export function resetLayout() {
  change(fresh())
}

/** Whether something may go into the Dock: an app may; a file or a folder stays on the desk. */
export const dockable = (id: string): id is AppId => !FILES.includes(id)
