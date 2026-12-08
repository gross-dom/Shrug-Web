import { pieceOf, shelfOf, type Product } from '../shared/rules'
import { DESK, onDesk, type Room } from './desk'

/** Which of the desk's windows this is, by the address it was opened at (?k=): one of the three stores, which
 * shows its own shelf and nothing else, or My VIP, which shows what is the member's and no shelf at all. On
 * its own site (no window) there is none: the whole store, and My VIP beside it, as before. */
export const ROOM: Room | null = (() => {
  const asked = new URLSearchParams(window.location.search).get('k')
  return asked === 'yours' ? 'yours' : shelfOf(asked)
})()
export const SHELF = ROOM === 'yours' ? null : ROOM
/** These pages are in a window that is not the room's own, to show one thing of the room's and sell it there:
 * ModRetro's window, which has Shrug's book about the Chromatic among ModRetro's own things (?solo=ModRetro).
 * It is that window's name. The thing's page then has no row of the room's other things along its foot, and
 * the way back from it is to that window, which is told so. */
export const SOLO: string | null = new URLSearchParams(window.location.search).get('solo')
if (SOLO) document.documentElement.setAttribute('data-solo', '')
// (Own's pages: its photographs are square at their corners, app.css, html[data-own]. Dom, 8 Dec: "Remove rounded
// edges from Own photos")
if (SHELF === 'art') document.documentElement.setAttribute('data-own', '')
/** The address a link of these pages carries, for where it leads: a thing's own page, the front, My VIP.
 * In a window of the desk it is the address of ShrugOS itself with that window open there (desk.ts, `onDesk`),
 * so that opened in a tab or a window of its own the link lands on the desk and not on these pages alone.
 * Anywhere else it is these pages' own, as it always was. (A plain press never follows it: the page moves
 * where it is. See `ownTab`.) */
export function linkTo(to: { view: 'store' } | { view: 'product'; id: string } | { view: 'yours' }): string {
  const here = to.view === 'product' ? `?p=${encodeURIComponent(to.id)}` : to.view === 'yours' ? '?s=yours' : './'
  if (!DESK || !ROOM) return here
  // (from a store's window My VIP is another window, and from My VIP's the store is Own's: App.tsx, `go`)
  if (to.view === 'yours') return onDesk('yours') ?? here
  return onDesk(ROOM === 'yours' ? 'art' : ROOM, to.view === 'product' ? to.id : null, ROOM === 'yours' ? null : SOLO) ?? here
}
/** Whether a press on a link is the browser's to answer: with a key held, or another button, it opens the
 * link in a tab or a window of its own, at the address the link carries. Any other press is the page's. */
export const ownTab = (e: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; button: number }): boolean => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0
/** What each window calls itself. */
// (Workspace's window is called WS: Dom, 1 Dec. A chair is still "Workspace, Scuderia Red")
export const NAMES: Record<Room, string> = { art: 'Own', books: 'Read', chairs: 'WS', yours: '.VIP' }

/** A product's name, as this window says it. Inside Workspace a chair goes by its color alone ("Championship
 * Green"): the window says whose chair it is. Anywhere else it has its whole name ("Workspace, Championship
 * Green"), since there it sits among other things. */
export const nameIn = (product: Pick<Product, 'name'>): string => (ROOM === 'chairs' ? product.name.replace(/^Workspace,\s*/i, '') : product.name)
/** An art piece's name at the head of its own page and on a shelf: the piece's, without the way it is made
 * ("America Must Win"): its page says which way beside it, and a shelf shows a piece once. */
export const titleOf = (product: Pick<Product, 'name' | 'kind'>): string => (product.kind === 'Art' ? pieceOf(product) : nameIn(product))

// ---- Drawn in a color. Workspace keeps a chair's color through its checkout: its window asks these pages to
// be drawn in it (?c=rrggbb when they are opened, and `shrugStore.tint` when the color changes meanwhile).
// The ground is then the color, and every word on it is white or near-black, whichever is read on it.

/** How light a color is, as the contrast of words on it is reckoned (WCAG's relative luminance). */
function lightOf(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255
    return part <= 0.03928 ? part / 12.92 : Math.pow((part + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const against = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

/** Draws these pages in a color, or (null) as they come. */
export function tint(asked: string | null) {
  const root = document.documentElement
  const hex = asked && /^#?[0-9a-f]{6}$/i.test(asked) ? `#${asked.replace('#', '').toLowerCase()}` : null
  // (the color the page was opened in was put on it before any of this was fetched, index.html: it is this from here)
  root.style.removeProperty('background')
  if (!hex) {
    root.removeAttribute('data-tint')
    root.style.removeProperty('--tint')
    root.style.removeProperty('--tint-ink')
    return
  }
  const light = lightOf(hex)
  // White where it is read (WCAG AA), near-black where that is, and black on the few mid-tones where neither is
  const ink = against(1, light) >= 4.5 ? '#ffffff' : against(lightOf('#141414'), light) >= 4.5 ? '#141414' : '#000000'
  root.style.setProperty('--tint', hex)
  root.style.setProperty('--tint-ink', ink)
  root.setAttribute('data-tint', ink === '#ffffff' ? 'dark' : 'light')
}

// (as the page is opened)
tint(new URLSearchParams(window.location.search).get('c'))
