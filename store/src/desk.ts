import type { Shelf } from '../shared/rules'
import type { Tailored } from '../shared/views'
import type { StoreAnswer } from './backend'
import type { CartStep, Pricing } from './Cart'

// The desk this store is a window of, when it is one.
//
// On Shrug's own site the store is opened in a window of the desktop (src/apps/Store.tsx, in the desktop's
// folder): these same pages, in a frame, with the bar (the name, Store and My VIP, the balance) drawn by the
// window itself, as a Mac app's toolbar is. The desk is the page that frame is in. It is this page's own
// site, so the two can speak plainly: the desk leaves a few things here to be asked of it (`shrugDesk`), and
// the store leaves a few for the desk (`shrugStore`: see App.tsx).
//
// What changes in a window: nothing here signs anyone in (Log In is the desk's one sheet), the bar is not
// drawn, the layout is sized to the window (app.css, "In a window"), and moving about the store does not
// add to the browser's history, which is the desk's.

/** Which of the desk's windows these pages are in: one of the three stores (its shelf), or My VIP. */
export type Room = Shelf | 'yours'

export interface Desk {
  /** Lets down the desk's Log In, which says what it was opened for. */
  logIn(why: 'store' | 'request' | 'price'): void
  /** Something happened here that the desk shows: points were spent, or someone signed out. */
  changed(): void
  /** Where these pages are now, for the window they are in. */
  /** (`host`: the window is not the room's own but another that shows one thing of it, by that window's name: room.ts, SOLO) */
  at(place: { section: 'store' | 'yours'; product: string | null }, room: Room, host?: string): void
  /** Opens another of the desk's windows: My VIP from a receipt in a store, a store from My VIP. */
  open(room: Room): void
  /** The desk is a phone's: these pages are in one of the phone's apps, under its bar, and what the desk's
   * window draws around them (My VIP's doors to the stores) is theirs to draw. */
  readonly phone?: boolean
  /** How the window a room's pages are in asks them to be dressed, as they are first drawn (`Dress`, below). */
  /** (`host`: asked by pages in a window that is not the room's own, by that window's name: .VIP's, which dresses
   * them as it is dressed itself) */
  dressOf?(room: Room, host?: string): Dress | undefined
  /** The address the desk knows them by: whoever is logged in, or else the one they gave My VIP this visit
   * (src/os/forwhom.ts, in the desktop's folder: given, not proved). None, where it knows neither. */
  known?(): string | null
  /** Sends Shrug a request (the .VIP Private Collection's: collection.tsx) by the site's one way of writing to
   * Shrug (src/phone/apps/outbox.ts, `postToShrug`, and api/message.js): 'demo' where the site is the demo and
   * nothing is sent, 'failed' where it did not go. */
  ask?(fields: Record<string, string>): Promise<'sent' | 'demo' | 'failed'>
  /** Opens the cart (cart.ts): .VIP's window, on its cart, whoever is or is not known to it (Dom, 2 Dec: "This
   * bypasses the 'enter your email' stage of the VIP app"). */
  cart?(): void
  /** The address that has just paid for the cart: .VIP is viewing as it from now on (Dom, 2 Dec: "auto selects the
   * email address as part of the checkout experience… 'Go to my VIP' which is viewing as the email they just gave
   * us"), kept as .VIP keeps the address it is given (src/os/forwhom.ts). With `open`, .VIP's window is turned to
   * its Read part as well ("Go to my VIP"). */
  viewAs?(email: string, open?: boolean): void
  /** The store's answer as the desk last had it, for whoever is looking now (src/os/shop.ts, in the desktop's
   * folder: its own windows are drawn from the same answer). These pages are first drawn from it, at once, and
   * ask the store again themselves meanwhile: a window that opens has its things in it, and not a wait for what
   * the desk already knew (Dom, 8 Dec: "Improve loading time and loading state for Own app"). None where the desk
   * has had no answer yet, or had it for somebody else. */
  had?(): StoreAnswer | null
  /** What the stores put first for whoever is looking (shared/views.ts): the order their company's whitelist entry
   * sets, by the address they are logged in with or the one they gave .VIP. The desk is the one that knows it:
   * these pages ask the store without an address given to .VIP, and the demo's whitelist is the desk's own. Asked
   * as these pages are drawn; told again whenever it changes (`StoreInWindow.tailor`). Dom, 23 Dec: "Apply in stores". */
  tailored?(): Tailored | null
  /** What .VIP's cart is priced by, besides whoever pays (Cart.tsx, `Pricing`): the address .VIP is viewing as and
   * the code given to its "Email or Code" (Dom, 8 Dec: "If you do this on the cart page, it will automatically change
   * the prices"), followed as they change. */
  pricing?: Watched<Pricing | null>
  /** Where .VIP's cart is: the cart, Check Out's form, or the receipt. Kept by the desk, whose window's bar has the
   * way back from the form to the cart, and which keeps the receipt in sight once the cart it was is empty. */
  cartStep?: Watched<CartStep>
  /** Moves the zoom in Own's bar by so much of its length (a pinch, or the wheel with Control held, over Cinematic:
   * Mosaic.tsx), in, more than nothing, or out, less: the slider is the desk's, and the pages follow it. */
  zoomBy?(by: number): void
}

/** Something of the desk's that changes, as these pages may read it and follow it (os/store.ts, in the desktop's folder). */
export interface Watched<T> {
  get(): T
  set(next: T): void
  subscribe(listener: () => void): () => void
}

/** The faces of Own's front (Dom, 1 Dec, late: "At the top of the 'Own' app in the nav, we should have a centre
 * aligned Cinematic | Gallery | Catalog"): the artworks large with nothing written on them, as it was; the pieces
 * framed and hung along one wall; and what can be bought now, with its titles. Chosen in the window's bar, and
 * said in the desk's address (`?open=artstore&at=gallery`). */
export const FACES = ['cinematic', 'gallery', 'catalog'] as const
export type Face = (typeof FACES)[number]
export const isFace = (at: string | null | undefined): at is Face => (FACES as readonly string[]).includes(at ?? '')

/** How the window the pages are in asks them to be dressed: which face its front shows (Own's), and whether
 * they are drawn light or dark, as the desk's appearance is (Own's follows it: Dom, 1 Dec, late, "This app needs
 * to work in dark and light mode, with light mode showing the app with a white background style"). A window
 * that asks for nothing has its pages dark, as they were drawn. */
export interface Dress {
  face?: Face
  look?: 'light' | 'dark'
  /** How many pieces stand on a row of Own's grids, as the zoom at the right of its bar is set (Cinematic and
   * Catalog: `PER`, below). Not a whole number: Cinematic's rows follow it smoothly, Catalog's columns go to the nearest. */
  per?: number
}

/** The ground each face of Own's front is drawn on, whatever the desk's appearance (Dom, 8 Dec: "Own (cinematic)
 * should be dark background only, gallery should be white background, catalog should be dark background. This
 * should not be affected by light/dark modes"). A piece's own page, and anything else off the front, still
 * follows the desk's appearance. */
export const FACE_LOOK: Record<Face, 'light' | 'dark'> = { cinematic: 'dark', gallery: 'light', catalog: 'dark' }

/** The zoom of Own's grids (Dom, 8 Dec: "Add a Zoom in/out volume bar in Own app on the top right that allows
 * users to scroll out and see multiple products and scroll in to see 2x products (or there abouts) on a row"):
 * all the way in, two on a row; all the way out, eight; and to begin with, four (Cinematic had about three on a row
 * before there was a zoom, and Catalog five). `perOf` turns where the slider stands (0, out, to 1, in) into how many on a row: evenly by
 * the eye, so that each step of the slider changes the size of the pieces by the same share. */
export const PER = { most: 8, least: 2, first: 4 } as const
/** Cinematic's own (Dom, 9 Dec: "should start with the images being full width (whatever zoom that requires)"):
 * all the way in is one on a row, each piece the window's full width; all the way out, eight, as Catalog's. It opens
 * at three, each time the window is opened: rows of pieces that fill the window's width, as in the picture Dom sent
 * later that day ("Own should open like this, rather than being fully zoomed in"). Catalog keeps its own, above. */
export const CINEMA = { most: 8, least: 1, first: 3 } as const
type Range = { most: number; least: number; first: number }
export const perOf = (zoom: number, of: Range = PER): number => of.most * Math.pow(of.least / of.most, Math.max(0, Math.min(1, zoom)))
export const zoomOf = (per: number, of: Range = PER): number => Math.log(per / of.most) / Math.log(of.least / of.most)

/** The play of Gallery (Dom, 8 Dec: "Add a simple play button on Gallery, that enables full screen playback"):
 * a place of its own, as a slideshow is (`?open=artstore&at=play`). Since 9 Dec it is the wall itself, going by: Wall.tsx, `PlayingWall`. */
export const PLAY = 'play'

/** What the store leaves for the desk to ask of it. */
export interface StoreInWindow {
  /** Dress these pages so (above). */
  dress?(dress: Dress): void
  go(place: { section: 'store' | 'yours'; product: string | null }): void
  /** Whoever is logged in has changed, or what they have: ask the server again. */
  reload(): void
  /** What is put first for whoever is looking has changed (`Desk.tailored`): the shelf is drawn in that order. */
  tailor?(view: Tailored | null): void
  /** Draw these pages in a color (Workspace's: a chair's own), or as they come. */
  tint(color: string | null): void
}

// ---- A link opened in a tab or a window of its own (Dom, 1 Dec: "Right clicking Becoming Steve Jobs and open
// in new window shows an old version of the product"). In a window of the desk these pages are in a frame,
// and the address of a page in a frame is not one a visitor is meant to be at: by itself it is the store's
// stand-alone site, with a bar of its own, which looks like nothing else in ShrugOS. So a link here carries
// the address of ShrugOS itself with that store's window open on that very thing (`onDesk`: /?open=artstore&
// at=art-2), which is where it lands in a tab of its own; a plain press is still answered in the frame, as it
// always was (room.ts, `linkTo` and `ownTab`). And a page of one of the desk's rooms that finds it is not in
// a frame at all (an address kept from before, or the frame itself opened by its own address) goes to the
// same place (main.tsx). The card's own page, and the store with no room named, are as they were.

/** Where ShrugOS itself is, seen from these pages: the site that carries them, one step above the card's page
 * (the desktop's build puts the card at /vip/ and these pages at /vip/store/: vite.config.ts). Null where
 * they are a site of their own, with nothing above them. */
export const DESK_AT: string | null = /^(\/(?:.*\/)?)[^/]+\/store\/$/.exec(import.meta.env.BASE_URL)?.[1] ?? null

/** The name each room's window goes by in the desk's address (src/os/place.ts, NAMES, in the desktop's folder). */
const NAMED: Record<Room, string> = { art: 'artstore', books: 'books', chairs: 'workspace', yours: 'vip' }

/** The address on ShrugOS itself of a room's window, open on a thing of it (`product`) or on its front: where
 * a link of these pages lands in a tab of its own. `host` is the window, where it is not the room's own but
 * another that shows one thing of it (ModRetro's: its name, written small, is its name in an address; .VIP's is
 * `vip`, its point dropped). Null
 * where there is no desk above these pages. */
/* (My VIP's room is these pages for what is a member's, and since 1 Dec that is not the front of My VIP's
 * window, which is a store itself, but the page behind its cog: so the room goes by a name of its own in the
 * address, `at=settings`, and its card's own page by `at=card` as before. src/apps/MyVip.tsx; src/os/doors.ts,
 * SETTINGS_PAGE, in the desktop's folder.) */
const YOURS = 'settings'
export const onDesk = (room: Room, product?: string | null, host?: string | null): string | null => {
  if (DESK_AT === null) return null
  const at = product || (room === 'yours' && !host ? YOURS : '')
  return `${DESK_AT}?open=${host ? encodeURIComponent(host.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')) : NAMED[room]}${at ? `&at=${encodeURIComponent(at)}` : ''}`
}

export const DESK: Desk | null = (() => {
  try {
    const up = window.parent as Window & { shrugDesk?: Desk }
    return up !== window && up.shrugDesk ? up.shrugDesk : null
  } catch {
    // A frame on somebody else's site: not a window of the desk
    return null
  }
})()
