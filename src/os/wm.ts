import { account, askLogIn, isTeam, logIn, type Why } from './account'
import { isOn } from './address'
import { APPS, APP_IDS, type AppId, type Size } from './apps'
import { hideApps, showApps } from './apps-panel'
import { focusFirst, focusLost } from './focus'
import { shownFolder } from './folder-window'
import { shownMade } from './made'
import { published } from './content'
import { closed } from './reopen'
import { lookAsLevel, mayOpen, settings } from './settings'
import { roomFolder } from './room-folder'
import { createStore } from './store'
import { layoutBy, track } from './track'

// The window manager: which windows are open, where they are, which is in
// front. Everything a window can do (open from the Dock, close, minimize into
// its icon, zoom, tile to half the screen, be dragged and resized) ends up as
// one of the functions below.

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Point {
  x: number
  y: number
}

/** fill: the whole desktop. left and right: half of it. */
export type Tile = 'fill' | 'left' | 'right'

export interface Win {
  id: AppId
  /** Opened at least once: it has a place on the desk, and opens again there. (Its contents are drawn only
   * while it is open: closed, it opens again at its beginning. os/reopen.ts) */
  mounted: boolean
  open: boolean
  minimized: boolean
  /** Its free position and size, as the visitor left them. */
  rect: Rect
  /** The size of the screen that rect was set on. On a screen of any other
   * size the window is drawn fitted to it and the rect is kept, so that when
   * the room comes back (a browser window grown again, a tablet turned back,
   * a keyboard put away) the window goes back to where it was put. */
  fits: Size
  /** Tiled or zoomed: the rect is kept to go back to. */
  tile: Tile | null
  /** opening and closing play once and clear themselves. */
  phase: 'opening' | 'closing' | null
  /** Its geometry is easing to a new place (zoom, tile), not being dragged. */
  glide: boolean
  /** Where it opens from and minimizes to: its Dock icon. */
  origin: Point | null
}

export interface WM {
  wins: Record<AppId, Win>
  /** Back to front. */
  order: AppId[]
  viewport: Size
  /** A phone-sized screen: the desktop gives way to the phone layout (src/phone). */
  compact: boolean
  /** The outline shown while a dragged window is held against an edge. */
  preview: Tile | null
}

/** Space between tiled windows and the screen's edges, as macOS leaves it. */
export const GAP = 8

export const metrics = (compact: boolean) => ({
  /** The menu bar's height. */
  bar: compact ? 36 : 28,
  /** Room kept clear for the Dock under a zoomed or tiled window. */
  dock: compact ? 83 : 91,
})

/** The address asks for the phone whatever the screen's size (`?phone`), or a page holding this one does. */
const asked = typeof window !== 'undefined' && (isOn('phone') || (window as { __shrugHost?: { phone?: boolean } }).__shrugHost?.phone === true)

/** Under this size the site is the iPhone. Every tablet is a desktop both ways up: the narrowest
 * current one, an iPad mini, is 744 across. (index.html's preloads, tools/page.ts and tools/preview.cjs
 * repeat these two numbers.) */
export const PHONE_UNDER: Size = { w: 740, h: 480 }

const isCompact = (v: Size) => asked || v.w < PHONE_UNDER.w || v.h < PHONE_UNDER.h

/** A text field has the caret. */
const typing = () => {
  const el = typeof document === 'undefined' ? null : document.activeElement
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable)
}

const viewportNow = (): Size => (typeof window === 'undefined' ? { w: 1440, h: 900 } : { w: window.innerWidth, h: window.innerHeight })

const blank = (id: AppId): Win => ({
  id,
  mounted: false,
  open: false,
  minimized: false,
  rect: { x: 0, y: 0, w: 0, h: 0 },
  fits: { w: 0, h: 0 },
  tile: null,
  phase: null,
  glide: false,
  origin: null,
})

const initialViewport = viewportNow()

export const wm = createStore<WM>({
  wins: Object.fromEntries(APP_IDS.map((id) => [id, blank(id)])) as Record<AppId, Win>,
  order: [],
  viewport: initialViewport,
  compact: isCompact(initialViewport),
  preview: null,
})
// (what is counted of what people do says which layout it was done on: os/track.ts)
layoutBy(() => (wm.get().compact ? 'phone' : 'desktop'))

// ---- Geometry ----

/** The part of the screen windows live in: under the menu bar, above the Dock. */
export function desk(viewport: Size, compact: boolean): Rect {
  const m = metrics(compact)
  return { x: 0, y: m.bar, w: viewport.w, h: Math.max(160, viewport.h - m.bar - m.dock) }
}

export function tileRect(tile: Tile, viewport: Size, compact: boolean): Rect {
  const d = desk(viewport, compact)
  if (compact) return d
  const y = d.y + GAP
  const h = d.h - GAP * 2
  if (tile === 'fill') return { x: GAP, y, w: d.w - GAP * 2, h }
  const half = Math.floor((d.w - GAP * 3) / 2)
  return tile === 'left' ? { x: GAP, y, w: half, h } : { x: d.w - GAP - half, y, w: half, h }
}

/** Where a window is drawn right now. */
export function geometry(win: Win, viewport: Size, compact: boolean): Rect {
  if (compact) return APPS[win.id].resizable ? tileRect('fill', viewport, true) : centered(win.id, viewport, true)
  return win.tile ? tileRect(win.tile, viewport, false) : freeRect(win, viewport)
}

/** Where a window sits when it is not tiled: its own rect on the screen that
 * rect was set on, and on a screen of any other size that rect fitted to it. */
export function freeRect(win: Win, viewport: Size): Rect {
  return win.fits.w === viewport.w && win.fits.h === viewport.h ? win.rect : fitted(win.id, win.rect, viewport)
}

/** The desk less the small margin a window keeps from its edges, as tiles do. */
function room(viewport: Size): Rect {
  const d = desk(viewport, false)
  return { x: d.x + GAP, y: d.y + GAP, w: d.w - GAP * 2, h: d.h - GAP * 2 }
}

/** A rect as a desk of this size can show it: no bigger than the desk and
 * wholly on it, with the margin where it fits that way. */
function fitted(id: AppId, rect: Rect, viewport: Size): Rect {
  const spec = APPS[id]
  const d = desk(viewport, false)
  const box = room(viewport)
  const min = least(id)
  const w = spec.resizable ? Math.max(Math.min(min.w, d.w), Math.min(rect.w, box.w)) : rect.w
  const h = spec.resizable ? Math.max(Math.min(min.h, d.h), Math.min(rect.h, box.h)) : Math.min(rect.h, box.h)
  return inside({ ...rect, w, h }, w <= box.w && h <= box.h ? box : d)
}

/** How much of two rects is the same ground. */
function shared(a: Rect, b: Rect) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  return w > 0 && h > 0 ? w * h : 0
}

/** How the desk's icons are laid out (styles/os.css, .desk, says the same): down the right-hand side from
 * under the menu bar to above the Dock, always at the one size and `pitch` apart (Dom, 27 Nov: nothing on
 * the desk is ever drawn smaller). Where one line will not hold them all they are in two or more, beside
 * one another and as even as can be made. */
// (`bottom` is the room kept at the desk's foot: the Dock's, and that of Apps (the Bench folder, until 1 Dec, and
// in 2002 still), which stands in the bottom right corner a little higher than the Dock does. The line above
// it ends clear of both. 30 Nov)
export const DESK_ICONS = { top: 42, right: 12, bottom: 116, wide: 92, gap: 8, pitch: 96, tall: 17 }

/** Bench stands in the desk's bottom right corner, beside the Dock. On a screen narrower than `under` the
 * Dock, in the middle of the screen's foot, reaches that corner, and Bench stands over the Dock's end
 * instead, `lift` higher: the line of icons above it has that much less room (30 Nov). */
export const BENCH = { under: 820, lift: 76 }
/** How tall the desk is for its line of icons: the screen, less what Bench has taken of it by being lifted. */
export const deskTall = (viewport: Size, lifted = viewport.w < BENCH.under) => viewport.h - (lifted ? BENCH.lift : 0)

/** How many icons to a line, for so many of them on a desk so tall: as many lines as it takes at the one
 * spacing, and the icons shared out evenly among them. */
export function deskRows(count: number, tall: number): number {
  const { top, bottom, gap, pitch } = DESK_ICONS
  // (one icon's name is on two lines, Accredited Investors Only, and the line it is in is that much longer:
  // `tall` is the room kept for it, so that the last icon of its line is never under the Dock)
  const fits = Math.max(1, Math.floor((tall - top - bottom - DESK_ICONS.tall + gap) / pitch))
  const lines = Math.ceil(Math.max(1, count) / fits)
  return Math.ceil(Math.max(1, count) / lines)
}

/** Where each of so many icons goes, in lines of at most `rows`: its line (1 is the one at the desk's edge) and
 * its place down it. They are shared out as evenly as can be: ten in three lines are four, three and three,
 * the longer line first, where filling each line in turn would leave two in the last. */
export function deskPlaces(count: number, rows: number): { line: number; row: number }[] {
  const lines = Math.max(1, Math.ceil(count / Math.max(1, rows)))
  const least = Math.floor(count / lines)
  const more = count % lines
  const places: { line: number; row: number }[] = []
  for (let line = 0; line < lines; line++) for (let row = 0; row < least + (line < more ? 1 : 0); row++) places.push({ line: line + 1, row: row + 1 })
  return places
}

/** How many icons the desk has. The desktop says (Surface.tsx), as soon as it is loaded: the first window
 * can open before the desk has been drawn, and has to know what it is keeping clear of. */
let onDesk = 4
export const deskHolds = (count: number) => void (onDesk = count)

/** The icons left out on the desk, top right: where they are drawn (the icons themselves, not the strip
 * they are laid out in, which runs the height of the desk however few they are), or where the stylesheet
 * puts them if they have not been drawn yet. */
function deskIcons(viewport: Size): Rect {
  // (the line of them down the right: one that has been dragged off to a place of its own is not kept clear
  // of, any more than a window on a Mac keeps clear of an icon)
  const line = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('.desk')
  // (and those that were in it and were given the places they stood at when the desk was first moved, and have not been
  // moved since: os/layout.ts, Spot's `kept`. Dom, 8 Dec)
  const drawn = line ? [...document.querySelectorAll<HTMLElement>('.desk .desk__item, .desk-free .desk__cell[data-kept="line"] .desk__item')].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0) : []
  // The desk is drawn, and every icon has been moved out of the line: there is nothing there to keep clear of
  if (line && !drawn.length && line.isConnected && document.querySelector('.desk-free, .dock')) return { x: viewport.w, y: 0, w: 0, h: 0 }
  if (drawn.length) {
    const x = Math.min(...drawn.map((r) => r.left))
    const y = Math.min(...drawn.map((r) => r.top))
    return { x, y, w: Math.max(...drawn.map((r) => r.right)) - x, h: Math.max(...drawn.map((r) => r.bottom)) - y }
  }
  const { top, right, wide, gap, pitch } = DESK_ICONS
  const each = deskRows(onDesk, deskTall(viewport))
  const lines = Math.ceil(onDesk / each)
  const w = lines * wide + (lines - 1) * gap
  return { x: viewport.w - right - w, y: top, w, h: each * pitch - gap + DESK_ICONS.tall }
}

/** The art's widget at the head of the desk, on the left: where it stands and how big it is (Dom, 2 Dec, evening:
 * "Please make the Art widget 1.5x bigger": it was 164 square, and was 246; 3 Dec: "somewhere in the middle size wise
 * of small + large"). The stylesheet says the same (styles/os.css, .aw). */
export const ART_WIDGET = { x: 18, y: 46, size: 205 }

/** What stands up the desk's left side over Apps, from the foot up (Dom, 2 Dec, evening: "Please move ModRetro, Photo
 * Booth, Hall of Fame to the left side of the screen, vertically above the Apps icon"): from the top, ModRetro, Photo
 * Booth, Hall of Fame, then Apps in the corner. Today's alone. */
export const UP_THE_LEFT = ['halloffame', 'photobooth', 'modretro'] as const

/** Where each of so many icons stands in the column over Apps: its column (1 is over Apps, 2 beside it) and its row
 * counted up from the foot (Apps is row 0 of column 1), as far up as the desk's height allows under the art's widget
 * (or the menu bar where the widget is not shown). Where the first column has not the height for them all, the rest
 * stand in a second column to the right of the first, filled from the foot, rather than smaller or on the widget. */
export function leftPlaces(count: number, viewport: Size, lifted = viewport.w < BENCH.under): { line: number; row: number }[] {
  const { pitch, gap } = DESK_ICONS
  const tall = pitch - gap
  const widget = viewport.w >= WIDGET_FROM.w && viewport.h >= WIDGET_FROM.h
  const ceiling = widget ? ART_WIDGET.y + ART_WIDGET.size + 12 : 34 + gap
  const foot = lifted ? BENCH.lift + 13 : 10
  const rows = Math.max(0, Math.floor((viewport.h - foot - tall - ceiling) / pitch))
  return Array.from({ length: count }, (_, i) => (i < rows ? { line: 1, row: i + 1 } : { line: 2, row: i - rows }))
}

/** Apps, by itself in the desk's bottom left corner (Dom, 2 Dec: "Can you put the Apps app in the other bottom
 * corner?"): where it is drawn, or where the stylesheet puts it (10 from the left and the foot, higher over the
 * Dock's end on a narrow screen: Surface.tsx) if the desk has not been drawn yet. Null in 2002, whose Bench folder
 * is at the bottom right under the line of icons, and where it has been dragged somewhere of its own (a window on a
 * Mac does not keep clear of an icon put somewhere). A window keeps off it as it keeps off the icons. */
function deskCorner(viewport: Size): Rect | null {
  if (pile() || typeof document === 'undefined') return null
  // (or where it was given the place it stood at in it, when the desk was first moved: os/layout.ts)
  const el = document.querySelector<HTMLElement>('.desk-free .desk__cell:is([data-corner="left"], [data-kept="corner"]) .desk__item')
  const r = el?.getBoundingClientRect()
  if (r) return r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null
  if (document.querySelector('.desk-free [data-desk="apps"]')) return null
  // (an icon and its name on one line, as Apps' is: its place in the line less the air under it)
  const tall = DESK_ICONS.pitch - DESK_ICONS.gap
  const foot = 10 + (viewport.w < BENCH.under ? BENCH.lift + 3 : 0)
  return { x: 10, y: viewport.h - foot - tall, w: DESK_ICONS.wide, h: tall }
}

/** Apps and the three that stand over it up the left (UP_THE_LEFT), as one ground, where they are drawn: a window that
 * would open on them is moved beside them or made shorter to end over them where it can be (placed, offCorner). They
 * are not counted as Apps is when the places a window may open are weighed: with them on the left and the line on
 * the right, a desk under about 1100 across has not the room between them for the conversation at its least width,
 * and it would be pushed onto the line instead; there it may lie over them, as a window on a Mac lies over the
 * desk's icons. (On a desk 1440 across nothing opens over them: LEFT_FROM.) */
function deskLeft(viewport: Size): Rect | null {
  if (pile() || typeof document === 'undefined') return null
  const drawn = [...document.querySelectorAll<HTMLElement>('.desk-free .desk__cell:is([data-corner="left"], [data-column], [data-kept="corner"], [data-kept="left"]) .desk__item')].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
  if (!drawn.length) {
    // (not drawn yet: where Apps and the column will be, as Surface.tsx puts them; or nothing, where Apps has a place of its own)
    if (document.querySelector('.desk-free [data-desk="apps"]')) return null
    const tall = DESK_ICONS.pitch - DESK_ICONS.gap
    const foot = 10 + (viewport.w < BENCH.under ? BENCH.lift + 3 : 0)
    const places = leftPlaces(UP_THE_LEFT.length, viewport)
    const lines = Math.max(1, ...places.map((at) => at.line))
    const rows = Math.max(0, ...places.filter((at) => at.line === 1).map((at) => at.row))
    const y = viewport.h - foot - tall - rows * DESK_ICONS.pitch
    return { x: 10, y, w: lines * DESK_ICONS.wide + (lines - 1) * DESK_ICONS.gap, h: viewport.h - foot - y }
  }
  const x = Math.min(...drawn.map((r) => r.left))
  const y = Math.min(...drawn.map((r) => r.top))
  return { x, y, w: Math.max(...drawn.map((r) => r.right)) - x, h: Math.max(...drawn.map((r) => r.bottom)) - y }
}

/** The smallest screen the desk's widget is shown on: under it the room is the
 * windows' (the stylesheet says the same: styles/os.css, .sf). It is as wide
 * as leaves the widget clear of the conversation where that first opens. */
const WIDGET_FROM: Size = { w: 1240, h: 641 }

/** The widget on the desk, top left: where it is drawn, or where the
 * stylesheet puts it if the desk has not been drawn yet; null on a desk that
 * does not show one. */
function deskWidget(viewport: Size): Rect | null {
  // (San Francisco's, which is at the head of the desk. The art's widget under it is not kept clear of: a
  // window moved beside this one is beside that one too, and a window that opens lower down may lie over it,
  // as a window on a Mac lies over a widget. Kept clear of as well, it took the left of the desk from new
  // windows, which then opened on one another)
  // (today the art's widget stands where San Francisco's did, 2002's note there still: either, where it is drawn)
  const el = typeof document === 'undefined' ? null : (document.querySelector<HTMLElement>('.sf') ?? document.querySelector<HTMLElement>('.aw'))
  const r = el?.getBoundingClientRect()
  if (r) return r.width > 0 && r.height > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null
  const size = pile() ? 164 : ART_WIDGET.size
  return viewport.w >= WIDGET_FROM.w && viewport.h >= WIDGET_FROM.h ? { x: ART_WIDGET.x, y: ART_WIDGET.y, w: size, h: size } : null
}

/** The narrowest desk on which a window that would open on nothing but what stands up the left is moved beside it
 * whole. On a narrower one the column, the line on the right and the conversation leave no room for that, and the
 * window lies over the column, as it always did there. */
const LEFT_FROM = 1440

/** Where a window opens for the first time: the app's own size for this desk,
 * in the middle and off it by the app's nudge as far as there is room for
 * one, never against an edge. Where that would sit on the windows already
 * open, and somewhere else clearly would not (beside the window in front, to
 * one side of a wide desk), it opens there instead. Wherever it opens, it
 * keeps off what is kept on the desk if it can: a place on the icons or on
 * the widget is taken beside them or under them. */
function placed(id: AppId, s: WM): Rect {
  const spec = APPS[id]
  const d = desk(s.viewport, false)
  const box = room(s.viewport)
  const size = spec.size({ w: d.w, h: d.h })
  const w = Math.min(size.w, box.w)
  const h = Math.min(size.h, box.h)
  const spare = { x: (box.w - w) / 2, y: (box.h - h) / 2 }
  // A wide desk has room for a longer lean
  const reach = Math.min(2.5, Math.max(1, d.w / 1440))
  const lean = (nudge: number, most: number) => Math.max(-most, Math.min(most, nudge))
  const home: Rect = {
    x: Math.round(box.x + spare.x + lean(spec.nudge.x * reach, spare.x)),
    y: Math.round(box.y + spare.y + lean(spec.nudge.y, spare.y)),
    w,
    h,
  }

  const front = activeApp(s)
  const others = APP_IDS.filter((other) => other !== id && isShowing(s.wins[other])).map((other) => geometry(s.wins[other], s.viewport, false))
  const icons = deskIcons(s.viewport)
  const widget = deskWidget(s.viewport)
  const corner = deskCorner(s.viewport)
  const left = deskLeft(s.viewport)
  const things = [icons, ...(widget ? [widget] : []), ...(corner ? [corner] : [])]
  /** How much of a place is on other windows, how much on what is kept on the desk, and how much of its size the window gives up for it. */
  const over = (r: Rect) => others.reduce((sum, other) => sum + shared(r, other), 0)
  const kept = (r: Rect) => things.reduce((sum, thing) => sum + shared(r, thing), 0)
  const lost = (r: Rect) => w * h - r.w * r.h
  /** How far one place is from another, in where it is and in how big. */
  const apart = (a: Rect, b: Rect) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h)

  const gap = 12
  /** A place, moved clear of what is kept on the desk by the least that does
   * it: beside the icons or the widget, or under them. Failing those, under
   * them a little shorter (a window that cannot be sized is not shortened);
   * and failing that, for a window that says it would sooner be (`slim`),
   * beside the icons a little narrower, or at its least width if even that
   * is not clear. A place that is clear, or cannot be made any clearer, is
   * given back as it is. */
  const cleared = (spot: Rect): Rect => {
    const on = things.filter((thing) => shared(spot, thing) > 0)
    if (!on.length) return offLeft(spot)
    const whole: Rect[] = []
    const shorter: Rect[] = []
    const narrower: Rect[] = []
    if (on.includes(icons) && icons.x - gap - w >= box.x) whole.push({ ...spot, x: Math.round(icons.x - gap - w) })
    if (widget && on.includes(widget) && widget.x + widget.w + gap + w <= box.x + box.w) whole.push({ ...spot, x: Math.round(widget.x + widget.w + gap) })
    // (under what is at the desk's head; Apps, at its foot, is kept clear of below: offCorner)
    const high = on.filter((thing) => thing !== corner)
    const y = Math.round(Math.max(...high.map((thing) => thing.y + thing.h)) + gap)
    const left = Math.min(h, box.y + box.h - y)
    if (high.length && left === h) whole.push({ ...spot, y })
    else if (high.length && spec.resizable && !spec.whole && left >= spec.min.h && left >= h * 0.75) shorter.push({ ...spot, y, h: left })
    const slim = Math.floor(icons.x - gap - box.x)
    if (on.includes(icons) && spec.slim && slim < w && slim >= spec.slim) narrower.push({ ...spot, x: box.x, w: slim })
    // (or between the widget and the icons, where the two leave less than its width between them and as much
    // as it will open at: with the icons in three lines on a laptop's screen that is the one place clear of both)
    if (widget && spec.slim) {
      const from = Math.round(widget.x + widget.w + gap)
      const between = Math.floor(icons.x - gap - from)
      if (between < w && between >= spec.slim) narrower.push({ ...spot, x: from, w: between })
    }
    // Of the ways that do clear it, the one that covers least and goes least far
    const price = (way: Rect) => over(way) + apart(way, spot)
    const pick = (ways: Rect[]) => ways.filter((way) => kept(way) === 0).sort((a, b) => price(a) - price(b))[0]
    // (and on a desk with no room even for that, a small one whose icons are in two lines, at that least width
    // against the far side: on the icons by as little as it can be, where its full width would cover them)
    const least: Rect | null = on.includes(icons) && spec.slim && spec.slim < w ? { ...spot, x: box.x, w: spec.slim } : null
    // (and where no way is clear of everything, the whole one that covers least of what is kept on the desk, if it
    // covers less than where it was: Own's window, 1120 across, on a desk 1440 across with the art's widget half as big
    // again (Dom, 2 Dec) lies against the line of icons and over the widget's edge, not over half the widget)
    const fewer = (widget && on.includes(widget) ? whole : []).filter((way) => kept(way) < kept(spot)).sort((a, b) => kept(a) - kept(b) || price(a) - price(b))[0]
    return offCorner(pick(whole) ?? pick(shorter) ?? pick(narrower) ?? (least && kept(least) < kept(spot) ? least : fewer ?? spot))
  }

  /** A place on Apps in the desk's bottom left corner, moved clear of it: beside it, where that is clear of the
   * rest, or else made shorter to end over it (a window that cannot be sized is left as it is). */
  // (first the whole of what stands up the left, then, where that cannot be cleared, Apps alone. Beside it is taken
  // where it lies on no more of the rest than the place did: of the line's icons, their pictures and names, not
  // the empty edge of their places, 14 either side)
  const offCorner = (spot: Rect): Rect => {
    const rest = things.filter((thing) => thing !== corner).map((thing) => (thing === icons ? { ...thing, x: thing.x + 14, w: Math.max(0, thing.w - 28) } : thing))
    for (const block of [left, corner]) {
      if (!block || shared(spot, block) === 0) continue
      // (beside the column, against the edge of its places: their pictures and names are narrower than the places)
      const beside = { ...spot, x: Math.round(block.x + block.w + (block === left ? 0 : gap)) }
      if (beside.x + beside.w <= box.x + box.w && rest.every((thing) => shared(beside, thing) <= shared(spot, thing))) return beside
      // (or there and a little narrower, to the desk's far side, where it can be sized and keeps most of its width)
      const room = Math.min(spot.x + spot.w, box.x + box.w) - beside.x
      const slimmer = { ...spot, x: beside.x, w: room }
      if (spec.resizable && !spec.whole && room >= Math.max(spec.slim ?? spec.min.w, spec.min.w) && room >= w * 0.75 && rest.every((thing) => shared(slimmer, thing) <= shared(spot, thing))) return slimmer
      const above = Math.floor(block.y - gap - spot.y)
      if (spec.resizable && !spec.whole && above >= Math.min(spec.min.h, h) && above >= h * 0.75) return { ...spot, h: above }
    }
    return spot
  }

  /** A place clear of the rest that is on what stands up the left (against the desk's left edge, and lower than the
   * art's widget): beside it at its whole size, where the desk has the room and that is clear of the rest too. */
  const offLeft = (spot: Rect): Rect => {
    if (!left || s.viewport.w < LEFT_FROM || shared(spot, left) === 0) return spot
    const beside = { ...spot, x: Math.round(left.x + left.w) }
    return beside.x + beside.w <= box.x + box.w && kept(beside) === 0 ? beside : spot
  }

  const edge = 16
  const xs = new Set([home.x])
  if (w + edge * 2 <= box.w) {
    xs.add(box.x + edge)
    xs.add(box.x + box.w - edge - w)
  }
  if (front && front !== id) {
    const beside = geometry(s.wins[front], s.viewport, false)
    if (beside.x + beside.w + edge + w <= box.x + box.w) xs.add(beside.x + beside.w + edge)
    if (beside.x - edge - w >= box.x) xs.add(beside.x - edge - w)
  }
  // Each place to try, as it would be taken (clear of the desk's own things
  // if it can be), and what it costs. What is kept on the desk counts for
  // more than a window does: a window can be moved off another, the icons and
  // the widget cannot be moved. Moving a place clear is not counted in its
  // favour: it covers what it covered before the move, or after it if that is
  // more. And a place that makes the window smaller is charged what the
  // window gives up, or the smallest place would always look the clearest
  // (Across the desk at its own height; and, beside the desk's edges, higher and lower too: with the icons in
  // two lines a wide desk has less room across, and the place beside the pile is no clearer than on it unless
  // it is also above or below. The first tried is still the middle.)
  const ys = [home.y]
  if (h + edge * 2 <= box.h) ys.push(box.y + edge, box.y + box.h - edge - h)
  const spots = [...xs].flatMap((x, i) => (i === 0 ? [{ x, y: home.y }] : ys.map((y) => ({ x, y }))))
  const tries = spots.map(({ x, y }) => {
    const at: Rect = { x, y, w, h }
    const to = cleared(at)
    return { to, cost: Math.max(over(at), over(to)) + kept(to) * 4 + lost(to) }
  })
  // (The first of them is the middle: the set keeps the order it was filled in)
  const middle = tries[0]!
  /** The place taken, short of the line of icons where it was moved onto them to come off the art's widget: beside the
   * widget a window 1120 across reached 19 over the line on a desk 1440 across, and cut the first letters of the icons'
   * names (.VIP, which is the one that lies far enough over the widget to be moved). It goes back until it is clear of
   * them, over a little of the widget's edge; never past the middle it came from. */
  const short = (to: Rect): Rect => {
    const back = { ...to, x: Math.round(icons.x - gap - to.w) }
    return shared(to, icons) > 0 && back.x >= home.x && kept(back) < kept(to) ? back : to
  }
  if (middle.cost === 0) return middle.to
  let best = middle
  let bestScore = middle.cost + apart(middle.to, home)
  for (const one of tries.slice(1)) {
    // Among places as clear as each other, the one nearest the middle
    const score = one.cost + apart(one.to, home)
    if (score < bestScore) {
      best = one
      bestScore = score
    }
  }
  // Only where it is clearly better: on a small desk everything overlaps, and the nudged pile is the tidier one
  return short(best.cost <= middle.cost * 0.75 ? best.to : middle.to)
}

/** A step of the pile in 2002: a title bar's height there, so that each bar in the pile is clear of the one over it. */
const STEP = 22
let pile = () => false
/** Tells the windows when they are to open in a pile (era.ts: in 2002). */
export const pileWhen = (when: () => boolean) => void (pile = when)

/** The windows that are another thing in 2002, and so another size: a shop there is a page in that year's
 * browser, set out for a screen of 800 by 600, and its window is the size such a window was and can be made
 * as small as one could. */
const PAGE = { size: { w: 860, h: 640 }, min: { w: 640, h: 440 } }
/** (and Mail there is that system's own Mail, whose window was about this large with its drawer out) */
const MAIL = { size: { w: 860, h: 580 }, min: { w: 760, h: 420 } }
/** (and Wallpapers there is the Desktop pane of System Preferences, a small window of one size) */
const THEN: Partial<Record<AppId, { size: Size; min: Size }>> = { store: PAGE, books: PAGE, myvip: PAGE, workspace: PAGE, weather: PAGE, mail: MAIL }

/** The least a window can be sized to: its own, or in 2002 that of what it is there. */
export const least = (id: AppId): Size => (pile() ? THEN[id]?.min : undefined) ?? APPS[id].min

/** The year has changed: a window that is another thing in 2002, and was sized as that, is made at least the
 * size it can be now (a shop's page sized down there is the shop's own window again today, which is never so
 * small), and kept on the desk. Only those: any other window is as it was left. */
export function fitToYear() {
  // (and what stands in the desk's corner is another thing in each year: Apps today, a panel, and the Bench
  // folder in 2002, a window. Neither is left up in the other's year)
  if (pile()) hideApps()
  else if (wm.get().wins.bench.open) closeApp('bench')
  // (nor a folder's window, which is today's: 2002's desk has no folders made on it)
  if (pile() && wm.get().wins.folder.open) closeApp('folder')
  // (nor an app made on the desk's, os/made.ts)
  if (pile() && wm.get().wins.made.open) closeApp('made')
  const s = wm.get()
  if (s.compact) return
  const box = room(s.viewport)
  let wins = s.wins
  for (const id of Object.keys(THEN) as AppId[]) {
    const win = s.wins[id]
    const min = least(id)
    if (!win.mounted || (win.rect.w >= Math.min(min.w, box.w) && win.rect.h >= Math.min(min.h, box.h))) continue
    wins = { ...wins, [id]: { ...win, rect: fitted(id, win.rect, s.viewport), fits: s.viewport } }
  }
  if (wins !== s.wins) wm.set({ ...s, wins })
}

/** Where a window opens for the first time in 2002: as that system's did, a step down and to the right of the
 * one in front, so that every bar in the pile can be read and reached (Dom, 30 Nov: "Some of the apps loaded
 * as overlapped (on top of one another)"). The pile begins at the top left of the ground between the widget
 * and the icons, and a step that would carry a window off that ground begins it again at the top, a step
 * further across, wherever there it hides no other window's bar. A window is its own size, less whatever
 * would leave no room for the pile to be seen: a window of that year did not fill the screen. */
function piled(id: AppId, s: WM): Rect {
  const spec = APPS[id]
  const d = desk(s.viewport, false)
  const box = room(s.viewport)
  const icons = deskIcons(s.viewport)
  const widget = deskWidget(s.viewport)
  const from = widget ? Math.round(widget.x + widget.w + 14) : box.x + 8
  const to = icons.w ? Math.min(box.x + box.w, Math.round(icons.x - 10)) : box.x + box.w
  const size = THEN[id]?.size ?? spec.size({ w: d.w, h: d.h })
  const min = least(id)
  /** A length of the window: its own, though one that can be sized leaves five steps of the ground, down to its least. */
  const fit = (own: number, small: number, ground: number, most: number) => Math.min(most, spec.resizable ? Math.min(own, Math.max(small, ground - STEP * 5)) : own)
  const w = fit(size.w, min.w, to - from, box.w)
  const h = fit(size.h, min.h, box.h, box.h)
  // (a window wider than the ground between them begins at the desk's own edge, over the widget, as a window may be)
  const between = w <= to - from
  const x = between ? from : box.x
  const right = between ? to : box.x + box.w
  const on = (at: Point) => at.x >= x && at.x + w <= right && at.y >= box.y && at.y + h <= box.y + box.h
  const taken = APP_IDS.filter((other) => other !== id && isShowing(s.wins[other])).map((other) => geometry(s.wins[other], s.viewport, false))
  const free = (at: Point) => !taken.some((other) => Math.abs(other.x - at.x) < STEP / 2 && Math.abs(other.y - at.y) < STEP / 2)
  // The places to try: a step on from the window in front; then the pile from its top, and again a step across
  const tries: Point[] = []
  const front = activeApp(s)
  if (front && front !== id) {
    const last = geometry(s.wins[front], s.viewport, false)
    tries.push({ x: last.x + STEP, y: last.y + STEP })
  }
  for (let across = 0; across < 6; across++) for (let step = 0; step < 30; step++) tries.push({ x: x + (across + step) * STEP, y: box.y + step * STEP })
  // (and then anywhere on the ground, a step at a time: on a desk so full that no place in a pile leaves every
  // bar in sight, there may still be one beside it that does)
  for (let down = 0; down < 30; down++) for (let over = 0; over < 48; over++) tries.push({ x: x + over * STEP, y: box.y + down * STEP })
  // Of the places that are on the ground and not another window's own, the first that leaves every bar on the
  // desk in sight; and where the desk is too full for that, the one that hides the fewest
  const hides = (at: Point) => taken.filter((other) => at.x <= other.x && at.y <= other.y && at.x + w >= other.x + other.w && at.y + h >= other.y + STEP).length
  let spot: Point = { x, y: box.y }
  let fewest = Infinity
  for (const at of tries) {
    if (!on(at) || !free(at)) continue
    const cost = hides(at)
    if (cost < fewest) {
      spot = at
      fewest = cost
    }
    if (!cost) break
  }
  return { x: spot.x, y: spot.y, w, h }
}

function centered(id: AppId, viewport: Size, compact: boolean): Rect {
  const spec = APPS[id]
  const d = desk(viewport, compact)
  const size = spec.size({ w: d.w, h: d.h })
  const w = Math.min(size.w, d.w - (compact ? 24 : 0))
  const h = Math.min(size.h, d.h - (compact ? 16 : 0))
  return inside(
    {
      x: Math.round(d.x + (d.w - w) / 2 + (compact ? 0 : spec.nudge.x)),
      y: Math.round(d.y + (d.h - h) / 2 + (compact ? 0 : spec.nudge.y)),
      w,
      h,
    },
    d,
  )
}

/** Moves a rect wholly inside a box when it fits, and to the box's top left when it doesn't. */
function inside(r: Rect, box: Rect): Rect {
  const x = Math.max(box.x, Math.min(r.x, box.x + box.w - r.w))
  const y = Math.max(box.y, Math.min(r.y, box.y + box.h - r.h))
  return { x: Math.round(x), y: Math.round(y), w: Math.round(r.w), h: Math.round(r.h) }
}

/** Keeps a dragged window reachable: its bar under the menu bar, above the
 * Dock, and with enough of it on screen to take hold of. */
export function clampRect(r: Rect, viewport: Size, compact: boolean): Rect {
  const d = desk(viewport, compact)
  const keep = 96
  const x = Math.min(viewport.w - keep, Math.max(keep - r.w, r.x))
  const y = Math.min(d.y + d.h - 44, Math.max(d.y, r.y))
  return { x: Math.round(x), y: Math.round(y), w: Math.round(r.w), h: Math.round(r.h) }
}

// ---- Reading ----

export const isShowing = (win: Win) => win.open && !win.minimized && win.phase !== 'closing'

/** The window in front, the one the menu bar speaks for. */
export function activeApp(state: WM): AppId | null {
  for (let i = state.order.length - 1; i >= 0; i--) {
    const id = state.order[i]!
    if (isShowing(state.wins[id])) return id
  }
  return null
}

// ---- Changing ----

const patch = (id: AppId, change: Partial<Win> | ((win: Win) => Partial<Win>)) =>
  wm.set((s) => {
    const win = s.wins[id]
    const next = typeof change === 'function' ? change(win) : change
    return { ...s, wins: { ...s.wins, [id]: { ...win, ...next } } }
  })

const raise = (order: AppId[], id: AppId) => (order[order.length - 1] === id ? order : [...order.filter((x) => x !== id), id])

const timers = new Map<string, ReturnType<typeof setTimeout>>()
function later(key: string, ms: number, fn: () => void) {
  clearTimeout(timers.get(key))
  timers.set(
    key,
    setTimeout(() => {
      timers.delete(key)
      fn()
    }, ms),
  )
}

// ---- A window that needs an account. Asked for with nobody logged in, it does not open: Log In is let down,
// saying what it was let down for, and the window opens once they are in, whichever way it was asked for (its
// icon on the desk, an address that names it, a button in another window). Should they put Log In away instead,
// nothing opens. And it is not left open for nobody: when they log out, it is put away.
//
// No window needs one today. Accredited Investors Only did for a day (Dom, 1 Dec: it "obviously can't be accessed
// without an account"), and by his note of that evening it does not: the flow "requires a real email at the end
// of the survey and does not require log-in to use" (apps/Investors.tsx). The way of it is kept for the next
// window that does: name it here, with what Log In should say it was let down for.

/** The windows that need an account, and what Log In says it was let down for (os/Account.tsx, HEADS). */
export const NEEDS_ACCOUNT: Partial<Record<AppId, NonNullable<Why>>> = {}
/** The window that is waited for while they log in, and where it will open from. */
let awaited: { id: AppId; origin: Point | null } | null = null
/** It is known that nobody is logged in. (As a page loads it is not known yet who is.) */
const nobody = () => account.get().status !== 'member' && account.get().status !== 'checking'

// ---- A window that is Shrug's own (the Dashboard: Dom, 1 Dec). It opens for someone on Shrug's team
// (os/account.ts, isTeam) and for nobody else, however it is asked for: the way to it is shown only to the team
// (their account's sheet), and an address that names it (`?open=dashboard`) is told, politely, whose it is: a
// note in the corner of the screen, where a notification lands (Surface.tsx). It is not left open for anyone
// else either: when the team logs out, it is put away.

/** The windows that are the team's alone. */
// (and Settings, since 5 Dec: Dom's voice note of 4 Dec, "if you … are logged in on the shrug.vip website, and you're a
// VIP team member, you can access this app". In the demo a save is kept in the browser; on the real site the server
// keeps it for everybody, and takes it only from one of the team who is an Owner: os/settings.ts)
export const TEAM_ONLY: AppId[] = ['dashboard', 'admin']
/** One of them was asked for by someone it is not for: which, and when. The desk says so once. (`why`: it is the
 * team's; or it is an app Settings has put out of their sight, os/settings.ts) */
export const turnedAway = createStore<{ id: AppId; at: number; why: 'team' | 'hidden' } | null>(null)

/** Whether a window stays shut for now: it is the team's and whoever asks is not of it; or it needs an
 * account, and nobody is logged in (Log In is then let down for it). */
function shut(id: AppId, origin: Point | null): boolean {
  if (TEAM_ONLY.includes(id)) {
    const who = account.get()
    if (isTeam(who)) return false
    // (while it is not yet known who is here it waits, and is opened or turned away once it is, below)
    if (who.status === 'checking') awaited = { id, origin }
    else turnedAway.set({ id, at: Date.now(), why: 'team' })
    return true
  }
  // An app Settings has set for some and not for others (os/settings.ts): it opens for whom it is for, however it
  // is asked for, and anyone else is told it is not available
  const may = mayOpen(id)
  if (may !== true) {
    if (may === null) awaited = { id, origin }
    else turnedAway.set({ id, at: Date.now(), why: 'hidden' })
    return true
  }
  const why = NEEDS_ACCOUNT[id]
  if (!why || account.get().status === 'member') return false
  awaited = { id, origin }
  // (while who is logged in is still being asked, nothing is let down: it is, below, if it turns out nobody is)
  if (nobody()) askLogIn(why)
  return true
}

/** What is open and is not there for whoever is here (os/settings.ts) is put away. */
function putAwayHidden() {
  for (const id of APP_IDS) if (wm.get().wins[id].open && mayOpen(id) === false) closeApp(id)
  // (Settings is where the desk is looked at as another level would have it: put away, the desk is their own again)
  if (settings.get().as && !wm.get().wins.admin.open) lookAsLevel(null)
}

/** They are in: what was waited for opens, with the keyboard. */
function admit() {
  if (!awaited) return
  const { id, origin } = awaited
  awaited = null
  openApp(id, origin)
  focusWindow(id)
}

if (typeof window !== 'undefined') {
  account.subscribe(() => {
    const who = account.get().status
    if (who === 'checking') return
    // What is the team's alone is put away once whoever is here is not of it (they logged out, or it was kept open from another visit)
    for (const id of TEAM_ONLY) if (wm.get().wins[id].open && !isTeam(account.get())) closeApp(id)
    putAwayHidden()
    // Somebody is: a window asked for before that was known (by the address the page came by) opens
    if (who === 'member') {
      if (!logIn.get().open) admit()
      return
    }
    // Nobody is: a window that needs an account is put away
    for (const id of Object.keys(NEEDS_ACCOUNT) as AppId[]) if (wm.get().wins[id].open) closeApp(id)
    if (!awaited || logIn.get().open) return
    // (one of the team's, asked for before it was known that nobody is logged in: it is turned away now. And one
    // that Settings has set for some: it opens, or is turned away, now that it is known who is here)
    if (TEAM_ONLY.includes(awaited.id) || !NEEDS_ACCOUNT[awaited.id]) return admit()
    // (and one asked for before that was known is asked for now; with no answer from the server, nothing is)
    if (who === 'anon') askLogIn(NEEDS_ACCOUNT[awaited.id]!)
    else awaited = null
  })
  // Settings has put an app out of someone's sight (saved; or, on the desk of the team member changing it, not yet):
  // its window is not left open for them
  settings.subscribe(putAwayHidden)
  // Mail, asked for by the address before the server said what is published (os/held.ts; Dom, 8 Dec): it opens, or
  // is turned away, once it has, if it is already known who is here
  published.subscribe(() => {
    if (published.get() && awaited?.id === 'mail' && account.get().status !== 'checking' && !logIn.get().open) admit()
  })
  // Log In is put away: logged in, what was waited for opens; not logged in, it is waited for no longer
  logIn.subscribe(() => {
    if (!awaited) return
    const sheet = logIn.get()
    // (let down again for something else, a photo to post say: that is what they are logging in for now)
    if (sheet.open) {
      if (sheet.why !== NEEDS_ACCOUNT[awaited.id]) awaited = null
      return
    }
    if (account.get().status === 'member') admit()
    else if (nobody()) awaited = null
  })
}

/** Opens an app's window, or brings it back and to the front. */
export function openApp(id: AppId, origin: Point | null = null) {
  // Apps is a panel over the desk and no window (os/apps-panel.ts): asked for as any app is, it is let down.
  // So is the Bench folder, whose place it took on 1 Dec, wherever that is still asked for (`?open=bench`).
  // 2002's desk keeps its Bench, a window: there the two names are the other way about
  if (id === 'apps' || id === 'bench') {
    if (!pile()) {
      if (wm.get().compact) return
      track('app_opened', { app: 'apps' })
      return showApps()
    }
    id = 'bench'
  }
  if (shut(id, origin)) return
  // (a folder's window shows a folder: asked for with none to show, there is nothing to open. os/folder-window.ts)
  if (id === 'folder' && (!shownFolder() || pile())) return
  // (nor someone's own folder in the dataroom, where they have none: os/room-folder.ts)
  if (id === 'room' && (!roomFolder() || pile())) return
  // (nor the window of an app made on the desk, with none to show: os/made.ts)
  if (id === 'made' && (!shownMade.get() || pile())) return
  const s = wm.get()
  const win = s.wins[id]
  if (win.open && !win.minimized && win.phase !== 'closing') return focusApp(id)
  clearTimeout(timers.get(`close:${id}`))
  const fresh = !win.mounted
  const restoring = win.open && win.minimized
  // (counted, os/track.ts: a window opened, which one brought back out of the Dock is not. Nor is the team's
  // own window: looking at the count is not something to count. Nor yet a folder's window, which the events the
  // site counts do not name: store/shared/events.ts)
  if (!restoring && !TEAM_ONLY.includes(id) && id !== 'folder' && id !== 'room' && id !== 'made' && id !== 'admin' && id !== 'profile') track('app_opened', { app: id })
  wm.set({
    ...s,
    order: raise(s.order, id),
    wins: {
      ...s.wins,
      [id]: {
        ...win,
        mounted: true,
        open: true,
        minimized: false,
        // A window that has been open before comes back where it was left (fitted, if the screen has changed)
        rect: !fresh ? win.rect : s.compact ? centered(id, s.viewport, true) : pile() ? piled(id, s) : placed(id, s),
        fits: fresh ? s.viewport : win.fits,
        // A minimized window glides back out of its icon; a closed one opens
        phase: restoring ? null : 'opening',
        origin: origin ?? win.origin,
      },
    },
  })
  if (!restoring) later(`phase:${id}`, 460, () => patch(id, (w) => (w.phase === 'opening' ? { phase: null } : {})))
}

export function closeApp(id: AppId) {
  const win = wm.get().wins[id]
  if (!win.open || win.phase === 'closing') return
  patch(id, { phase: 'closing' })
  later(`close:${id}`, 190, () => {
    patch(id, { open: false, minimized: false, phase: null })
    // Closing ends what it was doing: opened again, it is at its beginning (Dom, 2 Dec; os/reopen.ts)
    closed(id)
    // (Settings is where the desk is looked at as another level would have it: closed, the desk is their own again)
    if (id === 'admin') lookAsLevel(null)
    settleFocus(id)
  })
}

export function minimizeApp(id: AppId, origin: Point | null = null) {
  const win = wm.get().wins[id]
  if (!win.open || win.minimized) return
  patch(id, { minimized: true, origin: origin ?? win.origin })
  settleFocus(id)
}

/** A window has closed or gone into its Dock icon. If that left the keyboard
 * with nothing, it goes to the window now in front, and with none left to the
 * icon the window went into (the mark's menu for About, which has no icon). */
function settleFocus(id: AppId) {
  if (typeof document === 'undefined') return
  requestAnimationFrame(() => {
    if (!focusLost(document.querySelector(`.wf[data-app="${id}"]`))) return
    const front = activeApp(wm.get())
    if (front) return focusWindow(front)
    // (in 2002 a window put away stands in the Dock by itself: that is where it went, and where the keyboard goes)
    focusFirst(document.querySelector(`[data-dock-min="${id}"]`), document.querySelector(`[data-dock-app="${id}"]`), document.querySelector('[data-menu-title="mark"]'))
  })
}

export function focusApp(id: AppId) {
  wm.set((s) => {
    const order = raise(s.order, id)
    return order === s.order ? s : { ...s, order }
  })
}

function glide(id: AppId, change: Partial<Win>) {
  patch(id, { ...change, glide: true })
  later(`glide:${id}`, 420, () => patch(id, { glide: false }))
}

/** The green light: fills the desktop, or goes back to the size it was. */
export function toggleZoom(id: AppId) {
  const win = wm.get().wins[id]
  if (!APPS[id].resizable || wm.get().compact) return
  glide(id, { tile: win.tile ? null : 'fill' })
  focusApp(id)
}

export function tileApp(id: AppId, tile: Tile | null) {
  if (!APPS[id].resizable || wm.get().compact) return
  glide(id, { tile })
  focusApp(id)
}

/** A drag or resize has ended: this is where the window is now. */
export function placeApp(id: AppId, rect: Rect) {
  const s = wm.get()
  patch(id, { rect: clampRect(rect, s.viewport, s.compact), fits: s.viewport, tile: null, glide: false })
}

export function setPreview(preview: Tile | null) {
  wm.set((s) => (s.preview === preview ? s : { ...s, preview }))
}

/** Window > Bring All to Front, as a Mac means it: the windows that are showing are in front of
 * everything else, in the order they were in. A window that was put in the Dock stays there: it is
 * brought back from its icon, or by its name in the same menu. */
export function bringAllToFront() {
  wm.set((s) => {
    const showing = s.order.filter((id) => isShowing(s.wins[id]))
    const order = [...s.order.filter((id) => !showing.includes(id)), ...showing]
    return order.every((id, i) => id === s.order[i]) ? s : { ...s, order }
  })
}

export function setViewport(viewport: Size) {
  wm.set((s) => {
    if (s.viewport.w === viewport.w && s.viewport.h === viewport.h) return s
    // A keyboard that takes the foot of the page (some browsers shrink the page for theirs) is not a new
    // screen: while someone is typing, a change of height alone leaves the layout as it is
    const keyboard = viewport.w === s.viewport.w && typing()
    const compact = keyboard ? s.compact : isCompact(viewport)
    // The windows' own rects are left as they are: each is drawn fitted to the
    // screen there is now (freeRect), and goes back when the room does
    return { ...s, viewport, compact, preview: null }
  })
}

// ---- Kept for the tab: a reload brings the desk back as it was left (src/os/deskmemory.ts) ----

/** What is kept of a window that is open: whether it is in the Dock, where the visitor put it, how it is tiled. */
export interface KeptWin {
  minimized: boolean
  rect: Rect
  fits: Size
  tile: Tile | null
}

export interface KeptWins {
  /** Back to front. */
  order: AppId[]
  wins: Partial<Record<AppId, KeptWin>>
}

/** The open windows as they are now. A closed one is not kept: it opens afresh. */
export function keptWins(): KeptWins {
  const { wins, order } = wm.get()
  const kept: KeptWins['wins'] = {}
  for (const id of APP_IDS) {
    const win = wins[id]
    if (win.open && win.phase !== 'closing') kept[id] = { minimized: win.minimized, rect: win.rect, fits: win.fits, tile: win.tile }
  }
  return { order: order.filter((id) => kept[id]), wins: kept }
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isRect = (r: Partial<Rect> | undefined): r is Rect => !!r && isNumber(r.x) && isNumber(r.y) && isNumber(r.w) && isNumber(r.h) && r.w > 0 && r.h > 0
const isSize = (z: Partial<Size> | undefined): z is Size => !!z && isNumber(z.w) && isNumber(z.h) && z.w > 0 && z.h > 0

/** Puts windows back as they were kept, with no opening played: they are simply there. What does not
 * read as a window is left out (it was kept by another version of the site, or not by the site).
 * Says whether any window came back. */
export function restoreWins(kept: unknown): boolean {
  const from = kept as Partial<KeptWins> | null
  if (!from || typeof from !== 'object' || !from.wins || typeof from.wins !== 'object') return false
  const back: Partial<Record<AppId, Win>> = {}
  for (const id of APP_IDS) {
    const win = (from.wins as Partial<Record<AppId, Partial<KeptWin>>>)[id]
    if (!win || !isRect(win.rect) || !isSize(win.fits)) continue
    // (the Bench folder is 2002's: a desk kept with its window open does not bring it back today)
    if (id === 'bench' && !pile()) continue
    // (nor a folder's window with no folder kept for it to show, nor in 2002)
    if (id === 'folder' && (!shownFolder() || pile())) continue
    if (id === 'room' && (!roomFolder() || pile())) continue
    // (an app made on the desk's window is not kept over a reload: it is opened again from its icon)
    if (id === 'made') continue
    // (a window that needs an account does not come back for nobody, nor one of the team's for anyone else)
    if (NEEDS_ACCOUNT[id] && nobody()) continue
    if (TEAM_ONLY.includes(id) && !isTeam(account.get()) && account.get().status !== 'checking') continue
    // (nor one that Settings has put out of their sight)
    if (mayOpen(id) === false) continue
    const tile = win.tile === 'fill' || win.tile === 'left' || win.tile === 'right' ? win.tile : null
    back[id] = { ...blank(id), mounted: true, open: true, minimized: win.minimized === true, rect: win.rect, fits: win.fits, tile }
  }
  const ids = APP_IDS.filter((id) => back[id])
  if (!ids.length) return false
  const said = Array.isArray(from.order) ? from.order.filter((id): id is AppId => ids.includes(id as AppId)) : []
  const order = [...new Set([...ids.filter((id) => !said.includes(id)), ...said])]
  wm.set((s) => ({ ...s, wins: { ...s.wins, ...back } as Record<AppId, Win>, order }))
  return true
}

/** Puts the keyboard in a window: on what it marks to take it, or on the window itself. */
export function focusWindow(id: AppId) {
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(`.wf[data-app="${id}"]`)
    if (!el || el.hasAttribute('inert')) return
    if (el.contains(document.activeElement) && document.activeElement !== el) return
    ;(el.querySelector<HTMLElement>('[data-autofocus]') ?? el).focus({ preventScroll: true })
  })
}
