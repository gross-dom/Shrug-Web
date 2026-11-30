import type { AppId } from './apps'
import type { Point } from './wm'

// Small reads from the page: where a Dock icon is, for windows to open from
// and minimize into.

/** What is kept in the Bench folder, in the order it is set out there (Dom, 30 Nov). */
export const IN_BENCH: AppId[] = ['quicktime', 'updates', 'weather', 'portal']

/** The center of an app's Dock icon; for an app that has none, of its icon on the desk (Wallpapers), or
 * failing that of the menu bar's mark (About Shrug). */
export function dockPoint(id: AppId): Point | null {
  // (what is kept in the Bench folder opens out of that folder's icon)
  const el = document.querySelector<HTMLElement>(`[data-dock-app="${id}"]`) ?? document.querySelector<HTMLElement>(`[data-desk="${id}"] .desk__icon`) ?? (IN_BENCH.includes(id) ? document.querySelector<HTMLElement>('[data-desk="bench"] .desk__icon') : null) ?? document.querySelector<HTMLElement>('[data-menu-mark]')
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

/** Where a window goes when it is put away, and comes back from. Today that is its icon in the Dock. In 2002
 * (Change Era) a window put away stood in the Dock by itself, at the far end before the Trash (os/Dock.tsx):
 * that is where it flies to, and once it is there, where it flies from. */
export function minPoint(id: AppId): Point | null {
  const own = document.querySelector<HTMLElement>(`[data-dock-min="${id}"]`)
  const end = own ?? document.querySelector<HTMLElement>('.os[data-era="2002"] [data-dock-app="trash"]')
  if (!end) return dockPoint(id)
  const r = end.getBoundingClientRect()
  return { x: own ? r.left + r.width / 2 : r.left - 6, y: r.top + r.height / 2 }
}

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
