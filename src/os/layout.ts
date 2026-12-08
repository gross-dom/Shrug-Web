import { COME_IN_APPS } from '../../store/shared/settings'
import { account } from './account'
import type { AppId } from './apps'
import { ONE_PAGER_FILE } from './apps-panel'
import { DOCK } from './held'
import { inApps, tucked } from './settings'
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
// (Wallpapers was one of these, a folder, until 8 Dec: it is an app now, below, and can go into the Dock as any app can)
export const DESK_FILES = ['portfolio', 'apps'] as const
// (Song is in Apps since the evening of 2 Dec: Dom. 2002's desk still has its Jukebox: deskOf)
// (Netflix beside YouTube: Dom, 3 Dec)
// (Write, out of Apps again: Dom, 7 Dec, "Write should be on the desktop". It is at the foot of the line down the right)
// (Figma after Netflix, with the other apps that are after a known one: Dom, 8 Dec)
export const DESK_APPS: AppId[] = ['investors', 'wallpapers', 'photobooth', 'youtube', 'netflix', 'figma', 'modretro', 'halloffame', 'write']
/** The order they come in, down the desk: what is for investors at its head (Accredited Investors Only), then
 * the files, then the apps. */
// (Apps is at the desk's bottom right, by itself, where the Bench folder was until 1 Dec: Updates, Investor
// Portal, QuickTime Player and Weather are in it, and not out on the desk. Dom, 30 Nov and 1 Dec)
const DESK_ORDER = ['investors', 'portfolio', 'wallpapers', 'photobooth', 'youtube', 'netflix', 'figma', 'modretro', 'halloffame', 'write', 'apps']
/** The files that stay on the desk and never go into the Dock: today's, and the one-pager, which 2002's desk still has. */
const FILES: readonly string[] = [...DESK_FILES, 'one-pager']

/** The Dock as it is drawn. Today, what is in Apps is not drawn in it (where Case Studies has been moved into
 * it in 2002, that is 2002's). In 2002, where design is paused, Case Studies is
 * in its place there as it was, after FAQs, wherever the rest have been moved to. */
// (Which apps are in Apps is Shrug's team's to set since 7 Dec: Settings, Public Apps and Hidden Apps. `line` is
// those that are, os/settings.ts `tucked`: an app moved into Apps is not drawn in the Dock or on the desk, wherever
// someone had put it, and is where they had put it again if it is moved back out. Nobody's kept layout is rewritten.)
export function dockOf(dock: readonly AppId[], then: boolean, desk: readonly string[] = [], line: string = tucked.get()): AppId[] {
  if (!then) return dock.filter((id) => !inApps(id, line))
  // (2002's Dock has nothing of what its Bench folder holds, wherever today's desk has had it put)
  dock = dock.filter((id) => !BENCHED.includes(id))
  // (nor where it has been taken out of that Dock onto that desk)
  if (dock.includes('terminal') || desk.includes('terminal')) return [...dock]
  const after = dock.indexOf('notes')
  const at = after < 0 ? Math.min(3, dock.length) : after + 1
  return [...dock.slice(0, at), 'terminal', ...dock.slice(at)]
}

/** The desk as it is drawn: today without what is in Apps; in 2002 with what that desk had and today's has given to
 * Apps, each where it was: the one-pager's file after Portfolio, and the Jukebox (Song) after the game (Photo
 * Booth's place). */
// (An app that comes in Apps and has been moved out of it, in Settings, is on the desk at the end of the line down
// the right, until whoever's desk it is puts it somewhere of their own: `elsewhere` is what their Dock and their
// folders hold, where it is not drawn twice.)
export function deskOf(desk: readonly string[], then: boolean, line: string = tucked.get(), elsewhere: readonly string[] = []): string[] {
  if (!then) {
    const out = desk.filter((id) => id !== ONE_PAGER_FILE && !inApps(id, line))
    return [...out, ...(COME_IN_APPS as readonly string[]).filter((id) => !inApps(id, line) && !out.includes(id) && !elsewhere.includes(id))]
  }
  let out = desk.filter((id) => !BENCHED.includes(id))
  for (const [id, after, or] of [['one-pager', 'portfolio', 2], ['spotify', 'photobooth', 4]] as const) {
    if (out.includes(id)) continue
    const i = out.indexOf(after)
    const at = i < 0 ? Math.min(or, out.length) : i + 1
    out = [...out.slice(0, at), id, ...out.slice(at)]
  }
  return out
}
/** What 2002's Bench folder holds (os/dom.ts, IN_BENCH): never out on that desk or in that Dock. */
const BENCHED = ['quicktime', 'updates', 'weather', 'portal']
/** The one Dock icon that stays where it is, as the Finder's does on a Mac. */
export const FIXED: AppId = 'finder'

/** Where an icon has been put on the desk: how far its right edge is from the screen's, and its top from the screen's. */
export interface Spot {
  r: number
  t: number
  /** Where it stood as the desk came, for one that was given the place it was drawn at when the desk was first
   * moved (`pinned`, below) and has not been moved since: in the line down the right, up the left over Apps, or
   * Apps in its corner. The window manager keeps clear of these as it kept clear of them where they came (wm.ts);
   * 2002's desk, where design is paused, draws them where they come, as it did. */
  kept?: 'line' | 'left' | 'corner'
  /** For one kept up the left or in the corner: how far its left edge is from the screen's, and its foot from the
   * screen's foot, which it keeps to as the screen is made bigger or smaller, as it did where it came. */
  l?: number
  b?: number
}

/** A folder someone has made on the desk (Dom, 2 Dec, evening: "Add create folder functionality on desktop with the
 * ability to name it, and then allow users to drag/drop files into these folders (should save on front-end even without
 * an account)"): its name, and what has been put in it, in the order it was put there. Its id is `folder-…`, and it is
 * on the desk (in `desk`, and in `at` where it has a place of its own) as any icon there is. */
export interface Folder {
  id: string
  name: string
  items: string[]
}

export interface Layout {
  /** The apps in the Dock, in order. */
  dock: AppId[]
  /** What is out on the desk, in the order it was put there. Something with no spot of its own is in the line down the right. */
  desk: string[]
  at: Record<string, Spot>
  /** The folders made on the desk; what is in one is neither in the Dock nor out on the desk. */
  folders: Folder[]
  /** Whether anything on the desk has been moved since it came (or since it was last organised): from then on every
   * icon there has a place of its own and nothing is in the line down the right (`pinned`, below). */
  settled?: boolean
}

/** The name a folder is given, as a Mac gives it, and that an empty name falls back to. */
export const UNTITLED = 'untitled folder'
export const isFolder = (id: string) => id.startsWith('folder-')
/** What may be put in a folder: any icon on the desk or in the Dock, but Apps, the Trash, the Finder's own place in the
 * Dock, and another folder (no folders in folders). */
// (nor an app made on the desk, which stays on the desk: os/made.ts)
export const mayGoIn = (id: string) => id !== 'apps' && id !== 'trash' && id !== 'bench' && id !== FIXED && !isFolder(id) && !isMade(id)
/** An app made on the desk with Create App (os/made.ts): its id there. Kept where it was put, as any icon is; one that has
 * since been deleted is not drawn (os/Surface.tsx), and is forgotten when anything is moved. */
export const isMade = (id: string) => id.startsWith('made-')

/** The desk and the Dock as they come, with no folder. */
const plain = (): Layout => ({ dock: [...DOCK], desk: [...DESK_FILES, ...DESK_APPS].sort((a, b) => DESK_ORDER.indexOf(a) - DESK_ORDER.indexOf(b)), at: {}, folders: [] })

// A visitor's folders are kept in this browser too, with their names, their places and what is in each, under a key of
// their own (Dom: "should save on front-end even without an account"); the rest of a visitor's arrangement is as it
// was, theirs for as long as the page is open. Someone logged in keeps theirs as part of their layout.
const VISITOR = 'shrug:folders.v1'
interface Kept {
  folders: Folder[]
  at: Record<string, Spot>
}

/** Folders as they were kept, made good: each with an id, a name, and only what may be in one, each thing in one alone. */
function goodFolders(list: unknown, known: (id: string) => boolean): Folder[] {
  if (!Array.isArray(list)) return []
  const seen = new Set<string>()
  const out: Folder[] = []
  for (const one of list as Partial<Folder>[]) {
    if (!one || typeof one.id !== 'string' || !isFolder(one.id) || out.some((f) => f.id === one.id)) continue
    const items = (Array.isArray(one.items) ? one.items : []).filter((id): id is string => typeof id === 'string' && mayGoIn(id) && known(id) && !seen.has(id))
    items.forEach((id) => seen.add(id))
    out.push({ id: one.id, name: typeof one.name === 'string' && one.name.trim() ? one.name.trim().slice(0, 80) : UNTITLED, items })
  }
  return out
}

/** A place as it was kept, made good: its two lengths, and where it stood as the desk came if it says so. Null where it is no place. */
function goodSpot(spot: Partial<Spot> | undefined): Spot | null {
  if (!spot || !Number.isFinite(spot.r) || !Number.isFinite(spot.t)) return null
  const good: Spot = { r: spot.r!, t: spot.t! }
  if (spot.kept === 'line' || spot.kept === 'left' || spot.kept === 'corner') good.kept = spot.kept
  if (Number.isFinite(spot.l) && Number.isFinite(spot.b)) Object.assign(good, { l: spot.l, b: spot.b })
  return good
}

/** Some folders put on a layout: each on the desk (where it was put, or at the end of the line), and what is in them
 * out of the Dock and off the desk. */
function withFolders(base: Layout, folders: Folder[], at: Record<string, Spot>): Layout {
  if (!folders.length) return base
  const inside = new Set(folders.flatMap((f) => f.items))
  const desk = [...base.desk.filter((id) => !inside.has(id)), ...folders.map((f) => f.id).filter((id) => !base.desk.includes(id))]
  const spots = { ...base.at }
  for (const f of folders) {
    const spot = goodSpot(at[f.id])
    if (spot) spots[f.id] = spot
  }
  for (const id of inside) delete spots[id]
  return { dock: base.dock.filter((id) => !inside.has(id)), desk, at: spots, folders }
}

/** Anything that is on today's desk or in today's Dock, by its id. */
const known = (id: string) => (DOCK as readonly string[]).includes(id) || (DESK_APPS as readonly string[]).includes(id) || (COME_IN_APPS as readonly string[]).includes(id) || FILES.includes(id)

function visitorFolders(): Kept {
  try {
    const kept = JSON.parse(window.localStorage.getItem(VISITOR) ?? 'null') as Partial<Kept> | null
    return { folders: goodFolders(kept?.folders, known), at: kept?.at && typeof kept.at === 'object' ? kept.at : {} }
  } catch {
    return { folders: [], at: {} }
  }
}

/** The desk as it comes for someone not logged in: as it comes, with the folders they have made in this browser. */
const fresh = (): Layout => {
  const kept = typeof window === 'undefined' ? { folders: [], at: {} } : visitorFolders()
  return withFolders(plain(), kept.folders, kept.at)
}

/** A layout that was kept, made good: nothing in it that is not here any more, and nothing here left out of it. */
function sound(kept: Partial<Layout> | null): Layout {
  const base = plain()
  if (!kept || !Array.isArray(kept.dock) || !Array.isArray(kept.desk)) return base
  // (what is in Apps since 2 Dec is let go of in a layout kept before then, wherever it had been put, and nothing
  // else that was kept is moved: Case Studies out of the Dock, Notepad and Write off the desk. The one-pager is a
  // file, and is kept where it was for 2002's desk, which still has it; today's desk does not draw it: deskOf)
  // (and what comes in Apps is kept where it was put, for when it is out of Apps: Settings, 7 Dec. While it is in
  // Apps it is not drawn there: dockOf and deskOf)
  const apps = new Set<string>([...base.dock, ...DESK_APPS, ...COME_IN_APPS])
  // (a desk kept before 1 Dec has the Bench where Apps is now: wherever it was put, Apps is)
  const was = (id: string) => (id === 'bench' ? 'apps' : id)
  const keptDesk = kept.desk.map(was)
  const keptAt = Object.fromEntries(Object.entries(kept.at ?? {}).map(([id, spot]) => [was(id), spot]))
  // (their folders, and what is in each, which is neither in the Dock nor on the desk)
  const folders = goodFolders(kept.folders, (id) => apps.has(id) || FILES.includes(id))
  const inside = new Set(folders.flatMap((f) => f.items))
  const dock = kept.dock.filter((id, i, all) => apps.has(id) && all.indexOf(id) === i && !inside.has(id))
  const desk = keptDesk.filter((id, i, all) => ((apps.has(id) || FILES.includes(id) || isMade(id)) && !inside.has(id)) || folders.some((f) => f.id === id)).filter((id, i, all) => all.indexOf(id) === i && !dock.includes(id as AppId))
  for (const f of folders) if (!desk.includes(f.id)) desk.push(f.id)
  // Whatever is new since it was kept goes where it comes: a Dock app to the Dock's end, the rest to the desk
  for (const id of base.dock) if (!dock.includes(id) && !desk.includes(id) && !inside.has(id)) dock.push(id)
  for (const id of base.desk) if (!desk.includes(id) && !dock.includes(id as AppId) && !inside.has(id)) desk.push(id)
  if (!dock.includes(FIXED)) dock.unshift(FIXED)
  const at: Record<string, Spot> = {}
  for (const id of desk) {
    const spot = goodSpot(keptAt[id])
    if (spot) at[id] = spot
  }
  return { dock, desk: desk.filter((id) => id !== FIXED), at, folders, ...(kept.settled === true ? { settled: true } : null) }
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
  try {
    if (whose) window.localStorage.setItem(KEY(whose), JSON.stringify(next))
    // (someone not logged in: their folders, where each is and what is in it, and nothing else)
    else window.localStorage.setItem(VISITOR, JSON.stringify({ folders: next.folders, at: Object.fromEntries(next.folders.filter((f) => next.at[f.id]).map((f) => [f.id, next.at[f.id]])) }))
  } catch {
    // No storage: it is as they left it for as long as the page is open
  }
}

/** The folders, less one thing in any of them: it has been taken out (to the desk, or into the Dock, or another folder). */
const outOf = (folders: Folder[], id: string) => (folders.some((f) => f.items.includes(id)) ? folders.map((f) => (f.items.includes(id) ? { ...f, items: f.items.filter((item) => item !== id) } : f)) : folders)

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

// ---- An icon stays where it is put (Dom, 8 Dec: "There's some funky behaviour when I move apps around where everything
// re-designs. Can we not have that behaviour and just let people move apps to wherever they want."). Until 8 Dec the
// icons with no place of their own were laid out afresh every time one came or went: one dragged out of the line down
// the right closed its gap, and where the line had been in two it was in one again, every icon in it somewhere new; one
// let go of over the line went into it and pushed the rest down; one dragged off the column up the left let the rest
// down. Now, the first time anything on the desk is moved, every icon on it that has no place of its own is given the
// place it is drawn at, and from then on an icon moves only when it is dragged. What comes onto the desk after that (out
// of the Dock by its menu, out of a deleted folder, out of Apps in Settings) is put in the first place down the right
// that nothing is on (`freeSpots`), and keeps it once anything is moved again. Organise Desktop puts it all back as it
// came (`organiseDesk`). The desk as it comes, for someone who has moved nothing, is as it was. Today's desk alone: 2002's,
// where design is paused, lays its line out as it did.

/** Whether the desk is today's: 2002's is drawn with the year on the desktop (os/Desktop.tsx). */
const today = () => typeof document !== 'undefined' && !document.querySelector('.os[data-era]')

/** An icon's size on the desk, and where the line down the right begins and ends, as wm.ts (DESK_ICONS) has them. */
const ICON = { wide: 92, tall: 88, right: 12, top: 42, pitch: 96, gap: 8, foot: 116 }

/** The layout with every icon drawn on today's desk that has no place of its own given the place it is drawn at, as it
 * is drawn: so that nothing is laid out afresh when one of them is moved. (2002's desk: the layout as it is.) */
function pinned(): Layout {
  const now = layout.get()
  if (!today()) return now
  const at = { ...now.at }
  const desk = [...now.desk]
  for (const el of document.querySelectorAll<HTMLElement>('.desk .desk__cell > [data-desk], .desk-free .desk__cell > [data-desk]')) {
    const id = el.dataset.desk!
    const cell = el.parentElement!
    if (at[id]) continue
    const box = el.getBoundingClientRect()
    if (!box.width || !box.height) continue
    const spot: Spot = { r: Math.round(window.innerWidth - box.right), t: Math.round(box.top) }
    // (in the line, or in the place down the right it was given since; up the left over Apps; or Apps in its corner,
    // which keep to the screen's left and its foot)
    const kept = cell.closest('.desk') ? 'line' : cell.dataset.corner === 'left' ? 'corner' : cell.dataset.column ? 'left' : cell.dataset.kept === 'line' ? 'line' : undefined
    if (kept) spot.kept = kept
    if (kept === 'corner' || kept === 'left') Object.assign(spot, { l: Math.round(box.left), b: Math.round(window.innerHeight - box.bottom) })
    at[id] = spot
    if (!desk.includes(id)) desk.push(id)
  }
  return { ...now, desk, at, settled: true }
}

/** Gives every icon on today's desk the place it is drawn at (`pinned`): as something is moved into Apps or out of it
 * (apps/Apps.tsx, os/carry.ts), before the desk is drawn without it or with it. */
export function settleDesk() {
  if (today()) change(pinned())
}

/** The first places down the right, line by line from the screen's edge and down each line from under the menu bar, as
 * the line down the right is laid out, that no icon with a place of its own is on: one for each of `ids`, on a screen so
 * big. `taken` is the places of those, each with how tall its icon is drawn (a name on two lines is taller). For what
 * comes onto a desk where everything has a place of its own (Surface.tsx). */
export function freeSpots(ids: readonly string[], taken: readonly { spot: Spot; tall: number }[], screen: { w: number; h: number }): Record<string, Spot> {
  const boxes = taken.map(({ spot, tall }) => ({ x: spot.l ?? screen.w - spot.r - ICON.wide, y: spot.b !== undefined ? screen.h - spot.b - tall : spot.t, tall }))
  const clear = (x: number, y: number) => boxes.every((box) => x >= box.x + ICON.wide + 4 || x + ICON.wide + 4 <= box.x || y >= box.y + box.tall + 4 || y + ICON.tall + 4 <= box.y)
  const out: Record<string, Spot> = {}
  for (const id of ids) {
    let spot: Spot = { r: ICON.right, t: ICON.top, kept: 'line' }
    find: for (let line = 0; line < 40; line++) {
      const r = ICON.right + line * (ICON.wide + ICON.gap)
      if (screen.w - r - ICON.wide < 8) break
      for (let t = ICON.top; t + ICON.tall <= Math.max(ICON.top + ICON.tall, screen.h - ICON.foot); t += 4) {
        if (!clear(screen.w - r - ICON.wide, t)) continue
        spot = { r, t, kept: 'line' }
        break find
      }
    }
    out[id] = spot
    boxes.push({ x: screen.w - spot.r - ICON.wide, y: spot.t, tall: ICON.tall })
  }
  return out
}

/** Where the apps made on the desk stand until they are put somewhere (Dom, 9 Dec: "it should show in the middle of the
 * screen"): side by side across the middle of a screen so big, as many to a line as it has room for, each line in the
 * middle too. For those of `ids` that have no place of their own (os/made.ts; Surface.tsx). */
export function middleSpots(ids: readonly string[], screen: { w: number; h: number }): Record<string, Spot> {
  const pitch = ICON.wide + ICON.gap
  const across = Math.max(1, Math.min(ids.length, Math.floor((screen.w - 40 + ICON.gap) / pitch)))
  const lines = Math.ceil(ids.length / across)
  const top = Math.round((screen.h - lines * ICON.pitch) / 2)
  const out: Record<string, Spot> = {}
  ids.forEach((id, i) => {
    const line = Math.floor(i / across)
    const inLine = Math.min(across, ids.length - line * across)
    const left = Math.round((screen.w - (inLine * pitch - ICON.gap)) / 2) + (i % across) * pitch
    out[id] = { r: screen.w - left - ICON.wide, t: top + line * ICON.pitch }
  })
  return out
}

/** Puts something on the desk where it was dropped. */
export function placeOnDesk(id: string, spot: Spot) {
  const now = pinned()
  change({ ...now, dock: now.dock.filter((app) => app !== id), desk: now.desk.includes(id) ? now.desk : [...now.desk, id], at: { ...now.at, [id]: { r: spot.r, t: spot.t } }, folders: outOf(now.folders, id) })
}

/** Puts something into the line of icons down the right, beside one that is in it: before it, or after. */
function joinLine(id: string, beside: string, before: boolean) {
  const now = layout.get()
  const desk = now.desk.filter((item) => item !== id)
  const there = desk.indexOf(beside)
  desk.splice(there < 0 ? desk.length : there + (before ? 0 : 1), 0, id)
  const at = { ...now.at }
  delete at[id]
  change({ ...now, dock: now.dock.filter((app) => app !== id), desk, at, folders: outOf(now.folders, id) })
}

/** Something let go of over the desk: it is put where it was dropped, as `placeOnDesk` puts it; but where
 * that is on the line of icons down the right, it goes into the line there, among them, and the line makes
 * room. (Left where it fell, it lay on top of whichever icon was under it: Niv, 27 Nov.) `wide` and `tall`
 * are the icon's own size. (That is 2002's desk now. Today's puts it beside the icon it was let go of on, and
 * moves nothing else: Dom, 8 Dec) */
export function dropOnDesk(id: string, spot: Spot, wide = 92, tall = 80) {
  // (today it is put where it was let go of, or the nearest place to that which no icon is on, and the line makes no
  // room: there is no line once anything has been moved, and no other icon moves for it. Dom, 8 Dec, above)
  if (today()) return placeOnDesk(id, clearOf(id, spot, wide, tall))
  const left = window.innerWidth - spot.r - wide
  const top = spot.t
  const line = [...document.querySelectorAll<HTMLElement>('.desk .desk__item')].filter((el) => el.dataset.desk && el.dataset.desk !== id).map((el) => ({ id: el.dataset.desk!, box: el.getBoundingClientRect() }))
  const over = line.filter(({ box }) => left < box.right + 6 && left + wide > box.left - 6 && top < box.bottom + 6 && top + tall > box.top - 6)
  if (!over.length) return placeOnDesk(id, clearOf(id, spot, wide, tall))
  // (beside whichever of them its middle is nearest: above that one's middle it goes before it, below it after)
  const mid = { x: left + wide / 2, y: top + tall / 2 }
  const far = ({ box }: { box: DOMRect }) => Math.hypot(box.left + box.width / 2 - mid.x, box.top + box.height / 2 - mid.y)
  const nearest = over.reduce((a, b) => (far(b) < far(a) ? b : a))
  joinLine(id, nearest.id, mid.y < nearest.box.top + nearest.box.height / 2)
}

/** A place on the desk that is on none of the icons standing somewhere of their own there (Apps in its corner,
 * the three up the left over it, anything that was dragged to a place): the place asked for where that is clear,
 * and otherwise the nearest that is. (Dom, 7 Dec: "If I drag an app into Apps currently, it bugs and lays on top
 * of the app above it": let go of low on the desk, an icon was kept up off the Dock, and so onto whatever stood
 * there.) Where nowhere near is clear, it is where it was asked for. */
function clearOf(id: string, spot: Spot, wide: number, tall: number): Spot {
  // (today those still in the line down the right too: they are about to be given the places they are drawn at)
  const boxes = [...document.querySelectorAll<HTMLElement>(today() ? '.desk .desk__item, .desk-free .desk__item' : '.desk-free .desk__item')].filter((el) => el.dataset.desk && el.dataset.desk !== id && !el.closest('[data-carried]')).map((el) => el.getBoundingClientRect())
  const left = window.innerWidth - spot.r - wide
  const foot = (document.querySelector<HTMLElement>('.dock__shelf')?.getBoundingClientRect().top ?? window.innerHeight - 96) - tall - 8
  const hits = (x: number, y: number) => boxes.some((box) => x < box.right + 4 && x + wide > box.left - 4 && y < box.bottom + 4 && y + tall > box.top - 4)
  if (!hits(left, spot.t)) return spot
  // (rings about it, a little further out each time: the first place on the screen that is clear)
  for (let far = 16; far <= 480; far += 16) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1]] as const) {
      const x = left + dx * far
      const y = spot.t + dy * far
      if (x < 8 || x > window.innerWidth - wide - 8 || y < 34 || y > foot) continue
      if (!hits(x, y)) return { r: Math.round(window.innerWidth - x - wide), t: Math.round(y) }
    }
  }
  return spot
}

/** Moves an app into the Dock, before the icon that is at `index` there now. */
export function toDock(id: AppId, index: number) {
  const now = pinned()
  if (id === FIXED) return
  const dock = now.dock.filter((app) => app !== id)
  // (never before the icon that stays put)
  dock.splice(Math.max(dock[0] === FIXED ? 1 : 0, Math.min(dock.length, index)), 0, id)
  const at = { ...now.at }
  delete at[id]
  change({ ...now, dock, desk: now.desk.filter((item) => item !== id), at, folders: outOf(now.folders, id) })
}

/** Takes an app out of the Dock (its menu's Remove from Dock): it is on the desk, at the end of the line down the right
 * (or, where everything on the desk has a place of its own, in the first place down the right that nothing is on). */
export function offDock(id: AppId) {
  const now = pinned()
  if (id === FIXED || !now.dock.includes(id)) return
  const at = { ...now.at }
  delete at[id]
  change({ ...now, dock: now.dock.filter((app) => app !== id), desk: [...now.desk.filter((item) => item !== id), id], at, folders: now.folders })
}

/** Everything back where it comes. (Folders that were made are kept, with what is in them: nothing in one is lost.) */
export function resetLayout() {
  const now = layout.get()
  change(withFolders(plain(), now.folders, now.at))
}

/** Organise Desktop, in the desk's own menu (Dom, 8 Dec: "Add 'Organise Desktop' inside the right click desktop options
 * below Change Wallpaper which organises the apps"): the desk as it comes, tidy again. Every icon on it is back where it
 * comes, with no place of its own: down the right in its order, then whatever else has been put out on the desk (out of
 * the Dock or out of Apps) in the order it came out, then the folders made there, in the order they were made; ModRetro,
 * Photo Booth and Hall of Fame up the left, and Apps in its corner. Nothing is taken off the desk or put on it, the Dock is
 * as it is, and what is in a folder stays in it. It is kept as the rest of the layout is. */
export function organiseDesk() {
  const now = layout.get()
  const order = (id: string) => (isFolder(id) ? 2 : DESK_ORDER.includes(id) ? 0 : 1)
  const desk = [...now.desk].sort((a, b) => order(a) - order(b) || (order(a) === 0 ? DESK_ORDER.indexOf(a) - DESK_ORDER.indexOf(b) : 0))
  change({ dock: now.dock, desk, at: {}, folders: now.folders })
}

// ---- Folders made on the desk (Dom, 2 Dec, evening). A Mac's: "New Folder" puts one where it was asked for, named
// "untitled folder"; it can be named again, and deleted, when what was in it goes back on the desk; an icon carried
// onto it (or into its window) goes in (os/carry.ts), and one carried out of its window comes out (apps/Finder.tsx,
// FolderApp: a window in Portfolio's design since Dom's note of 3 Dec, where it was a panel like Apps')

/** A new folder, where it was asked for (or at the end of the line, asked for from the menu bar; or the first place
 * down the right that nothing is on, where everything on the desk has a place of its own). Its id. */
export function newFolder(spot?: Spot): string {
  const now = pinned()
  const id = `folder-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`
  change({ ...now, desk: [...now.desk, id], at: spot ? { ...now.at, [id]: spot } : now.at, folders: [...now.folders, { id, name: UNTITLED, items: [] }] })
  return id
}

/** Names a folder: what was typed, or "untitled folder" where nothing was. (Two may have one name, as on a Mac's desk
 * two can only where one is "untitled folder 2": here a name is a name, and they may repeat.) */
export function renameFolder(id: string, name: string) {
  const now = layout.get()
  const named = name.replace(/\s+/g, ' ').trim().slice(0, 80) || UNTITLED
  change({ ...now, folders: now.folders.map((f) => (f.id === id ? { ...f, name: named } : f)) })
}

/** Deletes a folder: what was in it goes back on the desk, into the line down the right (or the first places down the
 * right that nothing is on, where everything on the desk has a place of its own), and nothing is lost. */
export function deleteFolder(id: string) {
  const now = pinned()
  const gone = now.folders.find((f) => f.id === id)
  if (!gone) return
  const at = { ...now.at }
  delete at[id]
  const desk = [...now.desk.filter((item) => item !== id), ...gone.items.filter((item) => !now.desk.includes(item))]
  change({ ...now, desk, at, folders: now.folders.filter((f) => f.id !== id) })
}

/** Puts something into a folder: out of the Dock, off the desk, or out of another folder. False where it may not go. */
export function putInFolder(folder: string, id: string): boolean {
  const now = pinned()
  if (!mayGoIn(id) || !now.folders.some((f) => f.id === folder)) return false
  const at = { ...now.at }
  delete at[id]
  const folders = outOf(now.folders, id).map((f) => (f.id === folder ? { ...f, items: [...f.items, id] } : f))
  change({ ...now, dock: now.dock.filter((app) => app !== id), desk: now.desk.filter((item) => item !== id), at, folders })
  return true
}

/** Whether something may go into the Dock: an app may; a file or a folder stays on the desk. */
export const dockable = (id: string): id is AppId => !FILES.includes(id) && !isMade(id)
