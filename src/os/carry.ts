import { isSettable } from '../../store/shared/settings'
import { account, isTeam } from './account'
import type { AppId } from './apps'
import { prefersReducedMotion } from './dom'
import { dockable, dropOnDesk, FIXED, mayGoIn, putInFolder, settleDesk, toDock } from './layout'
import { setPlace } from './settings'
import { createStore } from './store'

// An icon carried to the Dock, as a Mac's Dock takes one (Dom, 2 Dec: "Dropping an app into the tray doesn't work
// properly. The icons should move around it as you move past them and it should be raised/shown in front of the
// tray rather than behind"). Whatever is being carried, from the desk's line, from a place of its own on the desk,
// or out of the Dock itself, is drawn over everything for the whole of the drag: a picture of the icon that follows
// the pointer, at the top of the desktop, in front of the Dock and of every window (the icon itself stays where it
// was, faded, as a Mac leaves it; one taken out of the Dock leaves its place there at once). While it is over the
// Dock, or a little above it, the Dock's icons part where it would land: those from that place on slide along by
// one icon and its air, the tray grows by as much and stays in the middle, and the gap follows the pointer along.
// Carried away again, the gap closes. Let go over it, the icon settles into the gap and is put there, exactly where
// the gap was (os/layout.ts, toDock); let go anywhere else, it is put on the desk as it always was.
//
// What may go where is os/layout.ts's, as before: an app may go into the Dock; a file or a folder stays on the desk;
// nothing goes before the Finder. Today's desk only: 2002's Dock and desk keep the drag they had (Dock.tsx, Surface.tsx).

/** What is being carried: which icon, whether it came out of the Dock, and where in the Dock it would land (the
 * place among the Dock's kept icons, less itself, that it would be put at; null while it is not over the Dock). */
export interface Carried {
  id: string
  fromDock: boolean
  at: number | null
}

export const carrying = createStore<Carried | null>(null)

/** How far above the tray an icon may be and still part it: a Mac's Dock opens a gap as soon as the icon is over
 * its glass, and a little before (here, a third of an icon). And how far past its ends. */
const ABOVE = 24
const BESIDE = 12
/** How long the icon takes to settle into the gap once it is let go of (a Mac's is about this quick). */
const SETTLE = 160

const shelf = () => document.querySelector<HTMLElement>('.dock__shelf')

/** The folder a folder's icon on the desk, or its window, is. (What is drawn in a window takes no pointer while
 * something is carried, styles/os.css, so the window is found by its frame) */
const folderOf = (el: HTMLElement) => el.dataset.folder ?? el.querySelector<HTMLElement>('[data-folder-window]')?.dataset.folderWindow

/** The Dock's kept icons as they are drawn, less the one being carried out of it. */
const keptTiles = () => [...(shelf()?.querySelectorAll<HTMLElement>('[data-dock-item]:not([data-guest]):not([data-away])') ?? [])]

/** Where in the Dock an icon held at (x, y) would land, or null where it is not over it: the place whose gap, once
 * open, would be under the pointer, as on a Mac. It goes by where the Dock's places are with the gap open, worked out
 * from the tray as it is drawn less whatever gap is open in it now (which may be on its way open or shut), so that
 * the gap is under the pointer wherever it has got to, and does not flicker between two places. */
function placeAt(x: number, y: number, self: HTMLElement): number | null {
  const el = shelf()
  const r = el?.getBoundingClientRect()
  if (!el || !r || x < r.left - BESIDE || x > r.right + BESIDE || y < r.top - ABOVE) return null
  // (less the icon carried out of it, which may not have been taken out of the drawing yet)
  const tiles = keptTiles().filter((tile) => tile !== self)
  if (!tiles.length) return 0
  const css = getComputedStyle(el)
  const slot = parseFloat(css.getPropertyValue('--dock-size')) + parseFloat(css.getPropertyValue('--dock-gap'))
  const open = [...el.querySelectorAll<HTMLElement>('.dock__gap')].reduce((sum, gap) => sum + gap.getBoundingClientRect().width, 0)
  // (the tray is in the middle of the screen's foot: with the gap open it is one place wider, about the same middle)
  const middle = r.left + r.width / 2
  const own = el.contains(self) ? self.getBoundingClientRect().width : 0
  const left = middle - (r.width - open - own + slot) / 2 + parseFloat(css.paddingLeft)
  const at = Math.max(0, Math.min(tiles.length, Math.floor((x - left) / slot)))
  // (never before the Finder, which keeps its place at the Dock's head)
  return tiles[0]?.dataset.dockApp === FIXED ? Math.max(1, at) : at
}

/** Holds the Dock's parting still for a frame or two: as an icon is taken out of the Dock (its place is the gap at
 * once, with nothing sliding), and as one is put in (the gap is its place, with nothing sliding back). */
function still() {
  const el = shelf()
  if (!el) return
  el.setAttribute('data-still', '')
  requestAnimationFrame(() => requestAnimationFrame(() => el.removeAttribute('data-still')))
}

/** The picture that is carried: the icon as it is drawn, in front of everything. It is no control (the icon itself
 * is still where it was) and says nothing to assistive tech. */
function ghostOf(el: HTMLElement, id: string): HTMLElement {
  const r = el.getBoundingClientRect()
  const ghost = document.createElement('div')
  ghost.className = `${el.className} carried`
  ghost.setAttribute('data-carried', id)
  ghost.setAttribute('aria-hidden', 'true')
  // (its drawing's own gradients and filters under names of its own: those of the icon it is a picture of are not
  // drawn while that icon is out of the Dock, and a picture that pointed at them would lose them)
  const ids = [...el.querySelectorAll('[id]')].map((part) => part.id)
  ghost.innerHTML = ids.reduce((html, id) => html.split(`"${id}"`).join(`"${id}-carried"`).split(`#${id})`).join(`#${id}-carried)`).split(`"#${id}"`).join(`"#${id}-carried"`), el.innerHTML)
  // (not its name over it, nor its tip: only the icon, and on the desk its name under it)
  ghost.querySelectorAll('.dock__label, .dock__dot').forEach((part) => part.remove())
  const css = getComputedStyle(el)
  for (const name of ['--dock-size', '--dock-gap', '--swell', '--desk-pitch']) {
    const value = css.getPropertyValue(name)
    if (value) ghost.style.setProperty(name, value)
  }
  Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` })
  ;(document.querySelector('.os') ?? document.body).appendChild(ghost)
  return ghost
}

export interface Carry {
  /** The pointer has moved: the picture follows it, and the Dock parts where it would land. */
  move(ev: PointerEvent): void
  /** Let go of: into the Dock where the gap is, or into a folder it is over (true), or neither (false; the caller puts it on the desk). */
  drop(ev: PointerEvent): boolean
  /** The drag came to nothing: everything as it was. */
  cancel(): void
}

/** Picks an icon up: `el` is it as drawn, `from` where the pointer pressed it. `dockable` says whether it may go
 * into the Dock at all (os/layout.ts); `outOf`, the folder it is being carried out of, which does not take it. */
export function pickUp(el: HTMLElement, id: string, from: { x: number; y: number }, opts: { fromDock: boolean; dockable: boolean; outOf?: string }): Carry {
  const ghost = ghostOf(el, id)
  if (opts.fromDock) {
    // (its place in the Dock is the gap at once, and nothing slides)
    const at = keptTiles().indexOf(el)
    still()
    carrying.set({ id, fromDock: true, at: at < 0 ? null : at })
  } else carrying.set({ id, fromDock: false, at: null })
  el.setAttribute('data-carried-from', '')

  // A folder made on the desk that it is over, lit to say it would take it (Dom, 2 Dec, evening: "allow users to
  // drag/drop files into these folders"): what is under the pointer, past the picture of what is carried. Its icon on
  // the desk, or its window where that is open on it, as a Mac's folder window takes what is let go in it (Dom, 3 Dec)
  let over: HTMLElement | null = null
  const FOLDERS = '.desk__item[data-folder], .wf[data-app="folder"][data-open]:not([data-min])'
  const folderAt = (x: number, y: number) => {
    if (!mayGoIn(id)) return null
    const under = document.elementsFromPoint(x, y).find((hit) => !ghost.contains(hit) && hit.closest(FOLDERS))
    const folder = under?.closest<HTMLElement>(FOLDERS) ?? null
    return folder && folder !== el && folderOf(folder) !== opts.outOf ? folder : null
  }

  // Apps, in the desk's corner (Dom, 7 Dec: "If I drag an app into Apps currently, it bugs and lays on top of the
  // app above it"). Which apps are in it is Shrug's team's to set, for everybody (Settings: Public Apps and Hidden
  // Apps), so it takes an app from one of the team, lit as a folder is, and the move is theirs to save in Settings;
  // let go of on it by anyone else, the icon goes back where it was, and lies on nothing.
  const APPS_ICON = '.desk__item[data-desk="apps"]'
  const appsAt = (x: number, y: number) => document.elementsFromPoint(x, y).find((hit) => !ghost.contains(hit) && hit.closest(APPS_ICON))?.closest<HTMLElement>(APPS_ICON) ?? null
  const takes = () => isSettable(id) && isTeam(account.get())

  const follow = (x: number, y: number) => {
    ghost.style.transform = `translate(${x - from.x}px, ${y - from.y}px)`
    const folder = folderAt(x, y) ?? (takes() ? appsAt(x, y) : null)
    if (folder !== over) {
      over?.removeAttribute('data-drop-target')
      folder?.setAttribute('data-drop-target', '')
      over = folder
    }
    const at = opts.dockable && !folder ? placeAt(x, y, el) : null
    const now = carrying.get()
    if (now && now.at !== at) carrying.set({ ...now, at })
  }

  const done = () => {
    el.removeAttribute('data-carried-from')
    over?.removeAttribute('data-drop-target')
    ghost.remove()
  }

  return {
    move: (ev) => follow(ev.clientX, ev.clientY),
    drop(ev) {
      follow(ev.clientX, ev.clientY)
      if (appsAt(ev.clientX, ev.clientY)) {
        carrying.set(null)
        done()
        if (takes()) {
          // (nothing else on the desk moves for it: os/layout.ts, settleDesk)
          settleDesk()
          setPlace(id as AppId, 'apps')
          // (it is not everybody's until it is saved, and Settings is where that is: it is said so, and Settings is not
          // opened for it. Dom, 8 Dec: os/Surface.tsx, Moved)
          window.dispatchEvent(new CustomEvent('shrug:moved', { detail: { app: id, to: 'apps' } }))
        }
        return true
      }
      // (into the folder it is over: it goes in, and leaves the desk, or the Dock)
      const folder = over ? folderOf(over) : undefined
      if (folder) {
        carrying.set(null)
        done()
        return putInFolder(folder, id)
      }
      const at = carrying.get()?.at ?? null
      if (at === null) {
        carrying.set(null)
        done()
        return false
      }
      // The gap at its full width now, wherever it had got to, and that is where the icon goes
      still()
      const gap = shelf()?.querySelector<HTMLElement>('.dock__gap[data-open]')?.getBoundingClientRect()
      const put = () => {
        still()
        carrying.set(null)
        toDock(id as AppId, at)
        // (the picture goes once the icon is drawn in its place, under it)
        requestAnimationFrame(done)
      }
      if (!gap || prefersReducedMotion()) {
        put()
        return true
      }
      // It settles into the gap: its middle onto the gap's middle, quickly, and is put there
      const icon = (ghost.querySelector('.dock__icon, .desk__icon') ?? ghost).getBoundingClientRect()
      const into = { x: gap.left + gap.width / 2 - (icon.left + icon.width / 2), y: gap.top + gap.height / 2 - (icon.top + icon.height / 2) }
      const was = ghost.style.transform
      ghost.style.transition = `transform ${SETTLE}ms cubic-bezier(0.2, 0.8, 0.2, 1)`
      ghost.style.transform = `${was} translate(${into.x}px, ${into.y}px)`
      window.setTimeout(put, SETTLE)
      return true
    },
    cancel() {
      carrying.set(null)
      done()
    },
  }
}

/** An icon in a folder's window, pressed (apps/Finder.tsx, FolderApp): carried as any icon on the desk is, once the
 * pointer has moved a little with it held, and let go of out of the window it comes out of the folder (Dom, 2 Dec,
 * evening, as it came out of the panel the folder opened as until 3 Dec): on the desk where it was let go, or into the
 * Dock, or into another folder. Let go of in the folder's own window, it stays in the folder. `lifted` is told when
 * the carry begins (a press that does not become one is a press, and the window's own). */
export function carryOut(e: { pointerType: string; button: number; clientX: number; clientY: number; currentTarget: HTMLElement }, item: string, folder: string, lifted?: () => void) {
  if (e.pointerType === 'touch' || e.button !== 0) return
  const el = e.currentTarget
  const start = { x: e.clientX, y: e.clientY }
  let carry: Carry | null = null
  const move = (ev: PointerEvent) => {
    if (!carry && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 5) return
    if (!carry) {
      carry = pickUp(el, item, start, { fromDock: false, dockable: dockable(item), outOf: folder })
      document.documentElement.setAttribute('data-wm-busy', '')
      lifted?.()
    }
    carry.move(ev)
  }
  const up = (ev: PointerEvent) => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
    if (!carry) return
    document.documentElement.removeAttribute('data-wm-busy')
    if (ev.type === 'pointercancel') return carry.cancel()
    if (carry.drop(ev)) return
    // (let go of in its own window: it is where it was)
    if (document.elementsFromPoint(ev.clientX, ev.clientY).some((hit) => hit.closest(`[data-folder-window="${folder}"]`) && !hit.closest('[data-carried]'))) return
    // On the desk, where it was let go: kept on the screen, under the menu bar and over the Dock
    const wide = 92
    const tall = 88
    const dockTop = shelf()?.getBoundingClientRect().top ?? window.innerHeight - 96
    const left = Math.max(8, Math.min(window.innerWidth - wide - 8, ev.clientX - wide / 2))
    const top = Math.max(34, Math.min(dockTop - tall - 8, ev.clientY - tall / 2))
    dropOnDesk(item, { r: Math.round(window.innerWidth - left - wide), t: Math.round(top) }, wide, tall)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
}
