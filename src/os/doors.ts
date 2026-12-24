import { useEffect, useRef } from 'react'
import { onClosed } from './reopen'
import { createStore, useStore } from './store'

// A door into one of the stores' windows: what it has been asked to open on, from outside it.
//
// A store's window shows the store's own pages in a frame (apps/storefront.tsx), and what it is showing was
// known only inside it. Two things need to say it from outside. A link in one of those pages that is opened
// in a tab or a window of its own lands on the desk, at an address that names the window and the thing
// (`?open=artstore&at=art-2`: store/src/desk.ts, `onDesk`; Dom, 1 Dec, "Right clicking Becoming Steve Jobs and
// open in new window shows an old version of the product"), and the desk has then to open that window on
// that thing (os/crossing.ts, `showOnDesk`). And the art on the desk's widget opens Own on its piece
// (os/ArtWidget.tsx), which was the one door there was (apps/Store.tsx had it, for Own alone).
//
// So each such window has a door here: `knock` asks it to open on something, and the window answers when it
// is drawn, or at once if it already is (`useDoor`). And each says here what it is showing (`shows`), which is
// what keeps the desk's address in step with it (os/crossing.ts, `spotOfDesk`), so that the address of a desk
// with a piece in front is the address that opens on it.

/** The windows that have one: the three stores, My VIP, and ModRetro, which sells one book of Read's; and YouTube and
 * Hall of Fame, which are asked for a video or for one company's posts by the names a phone's address has them under
 * (`?open=youtube&at=aayZ9ybDTBw`, `?open=hall-of-fame&at=eight-sleep`). */
export const DOORS = ['store', 'books', 'workspace', 'myvip', 'modretro', 'youtube', 'halloffame'] as const
export type Door = (typeof DOORS)[number]
export const hasDoor = (app: string | null | undefined): app is Door => (DOORS as readonly string[]).includes(app ?? '')

/** What My VIP's door is asked for, to open on the card's own page. */
export const CARD_PAGE = 'card'
/** …and on what is a member's (their card, account, orders and address: the page behind its cog), which is
 * where a store's receipt leads ("View in My VIP"); and on one of the three parts of its store, which go by
 * their own names in small letters (`read` is its front, and is not said: apps/MyVip.tsx). */
export const SETTINGS_PAGE = 'settings'
/** …and on its cart (store/src/Cart.tsx: Dom, 2 Dec), which is where a store's Own, Buy and Pre-order lead. */
export const CART_PAGE = 'cart'

/** What Read's door is asked for is a book of the Book Store, by the name the store has it under. (It was also asked
 * for a book of its Library, `library:in-their-words`, which My VIP asked for one by. The desk's Read has no Library
 * since Dom's note of 3 Dec, "Remove Library from Read and keep this to books only": an address that still names
 * one opens Read on its front, apps/Books.tsx.) */

/** …and to open its Book Store on Catalog, the second of its two faces (Dom, 1 Dec: "Book Store to have Home
 * toggle… + Catalog"; Home is its front, and is not said: apps/Books.tsx). `?open=books&at=all` is Read on
 * everything that can be had. It is not `catalog`, the word on the control, because that is a book: the store
 * has WS Catalog under that very name, and `?open=books&at=catalog` is, and stays, that book's page. */
export const BOOK_CATALOG = 'all'

const shut = { at: null, n: 0 }
/** What each has been asked to open on, and how many times it has been asked: asked for the same thing twice, it opens on it twice. */
export const doors = createStore<Record<Door, { at: string | null; n: number }>>({ store: shut, books: shut, workspace: shut, myvip: shut, modretro: shut, youtube: shut, halloffame: shut })

/** Asks a window to open on something of its own: a piece, a book, a chair, by the name the store has it under. */
export const knock = (app: Door, at: string) => doors.set((s) => ({ ...s, [app]: { at, n: s[app].n + 1 } }))

/** For the window itself: `open` is called with what it has been asked to open on, as the window is first
 * drawn if it was asked before then, and each time it is asked afterwards. `ready` holds it off until the
 * window can answer (its shelf has arrived). */
export function useDoor(app: Door, open: (at: string) => void, ready = true) {
  const door = useStore(doors, (s) => s[app])
  const answered = useRef(0)
  useEffect(() => {
    if (!ready || door.n === answered.current) return
    answered.current = door.n
    if (door.at) open(door.at)
  }, [door.n, door.at, ready]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** What each window is showing of its own, as an address would name it; nothing, on its front. */
export const showing = createStore<Partial<Record<Door, string | null>>>({})

/** Said by the window, whenever what it shows changes. */
export function shows(app: Door, at: string | null) {
  if ((showing.get()[app] ?? null) !== at) showing.set((s) => ({ ...s, [app]: at }))
}

// A window with a door that is closed opens again at its front (Dom, 2 Dec; os/reopen.ts): what it was last asked
// for is not asked again of the window drawn afresh, and it shows nothing of its own until it says so. (What it
// is asked for after that, by a way in that names a place, it opens on.)
for (const app of DOORS) {
  onClosed(app, () => {
    if (doors.get()[app].at !== null) doors.set((s) => ({ ...s, [app]: { at: null, n: s[app].n } }))
    shows(app, null)
  })
}
