import { Fragment, useEffect, useRef, useState, type MouseEvent } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { keptName } from '../../store/shared/rules'
import { arriving, faceOf } from '../../store/src/pictures'
import { kindOf, MODRETRO_SITE, WARES, wareOf, type Ware } from '../data/modretro-shop'
import { Window } from '../kit/window'
import { useThen } from '../os/era'
import { doors, knock, shows, useDoor } from '../os/doors'
import { returning } from '../os/deskmemory'
import { onClosed } from '../os/reopen'
import { linkTo } from '../os/place'
import { launchApp } from '../os/launch'
import { useShelf, wantShop } from '../os/shop'
import { useStore } from '../os/store'
import { wm } from '../os/wm'
import { EraNotYet } from './EraNotYet'
import { openHall } from './HallOfFame'
import { Balance, StoreBack, StoreFrame, type FrameHandle } from './storefront'
import '../styles/desk/modretro.css'

// ModRetro (Dom, 30 Nov: "The ModRetro app is a new experience. It needs to look like a simplified version of
// the ArtStore but featuring ModRetro products (take basic inspiration from their website). Their products
// link us to the products on their website, the Chromatic Book shows a checkout experience similar to how
// Art checks out on ArtStore.")
//
// So it is a shelf, set out as the art's is (apps/Store.tsx): a dark window with its name in the bar and a
// member's balance at the bar's end, and under it tiles, each a thing with its name. The things are
// ModRetro's own (data/modretro-shop.ts: read from its shop, with its own pictures): nothing of ModRetro's is
// sold here, and no price of ModRetro's is said here. One thing on the shelf is Shrug's: the book about the
// Chromatic, which is in Shrug's own catalogue (Read sells it too). That one opens here, on the store's own
// page for it, pictures and price and checkout, as a piece does in Own.
//
// Each of ModRetro's own opens here too, on a page of its own, and that page is the way out to ModRetro's
// (Dom, 2 Dec: "Create product 'landing' page for ModRetro products like we do for third-party Books. (Which
// then click 'out' to the Modretro store."). It is the page of a book Shrug loves and does not sell, which
// Read draws from the store's pages (store/src/Product.tsx, `elsewhere`): the picture large at the left, and
// at the right its name, what it is, and one button, "Go to ModRetro", the plain white one "Go to Amazon" is.
// These things are not in Shrug's catalogue (they are not Shrug's to sell), so the store's pages have nothing
// to draw for them: the page is drawn here, on the desk's side (`WarePage`), to the store's page's measures and
// in its colors (styles/desk/modretro.css), so that it sits beside the book's page without a seam. It says only
// what ModRetro's shop said of the thing when it was saved (its name, its kind, how its description begins, its
// picture, its address): that has no price, so the page has none. The description is ModRetro's own words, a
// sentence or two of them under the kind (Dom, 2 Dec: "Add simple product descriptions from ModRetro into the
// product view page of the products within the ModRetro app").
//
// What people have said about ModRetro was this window, as a feed. It is in Hall of Fame now, among the other
// companies, and a small button in the bar goes to it there (Dom: "include a button 'Visit in the Hall of
// Fame' somewhere small"). It is today's alone: 2002 has no such window.

/** The book, by the name Shrug's catalogue has it under. */
const BOOK = 'chromatic'
/** How many of ModRetro's things stand on the shelf before the book: it is the seventh (Dom, 2 Dec). */
const BEFORE_BOOK = 6

/** Where the page the window is on is kept for the tab, for a reload to come back to. */
const KEPT = 'shrug:modretro-at'
const keptPage = (): string | null => {
  try {
    return window.sessionStorage.getItem(KEPT)
  } catch {
    return null
  }
}
const keepPage = (at: string | null) => {
  try {
    if (at) window.sessionStorage.setItem(KEPT, at)
    else window.sessionStorage.removeItem(KEPT)
  } catch {
    // (nowhere to keep it: a reload has the window on its shelf)
  }
}
// (closed, the window has no page to come back to: opened again it is on its shelf, after a reload too. Dom,
// 2 Dec, "Reopening an app after closing it should open at the beginning step"; os/reopen.ts)
onClosed('modretro', () => keepPage(null))

export function ModRetroApp() {
  return useThen() ? <EraNotYet name="Chromatic" /> : <ModRetroToday />
}

function ModRetroToday() {
  const open = useStore(wm, (s) => s.wins.modretro.open)
  useEffect(() => {
    if (open) wantShop()
  }, [open])
  const shelf = useShelf('books')
  const book = shelf?.products.find((product) => keptName(product).trim().toLowerCase() === BOOK) ?? null
  const cover = book ? faceOf(book) : undefined
  /** Which page the window is on: null for the shelf, its front; the book's id for the book's page (the
   * store's, in the frame); a ware's handle for that ware's page (drawn here). The one thing to put back to
   * null for the window to be on its shelf again. It is also what the address names (`?open=modretro&at=m64`). */
  const [at, setAt] = useState<string | null>(null)
  const reading = !!book && at === book.id
  const ware = wareOf(at)
  /** The book's page has come to its checkout: the bar has nothing that leads away from it then (Dom, 2 Dec:
   * "remove this button when I'm inside the checkout page for the Chromatic book"). */
  const [paying, setPaying] = useState(false)
  // (the store's pages are fetched when the book is first opened, and kept: going back to the shelf does not lose their place)
  const [made, setMade] = useState(false)
  const frame = useRef<FrameHandle>(null)
  const show = () => {
    if (!book) return
    if (made) frame.current?.go(book.id)
    setMade(true)
    setAt(book.id)
  }
  /** The tile a ware's page was opened from, to put the keyboard back on when the way back is taken. */
  const from = useRef<string | null>(null)
  const see = (handle: string) => {
    from.current = handle
    setAt(handle)
  }
  const toShelf = () => {
    const was = from.current
    from.current = null
    setAt(null)
    if (was) requestAnimationFrame(() => document.querySelector<HTMLElement>(`.mdwin .md-tile[data-ware="${was}"]`)?.focus())
  }
  // Closed, it opens on the shelf again
  useEffect(() => {
    if (!open) setAt(null)
  }, [open])
  // Its door (os/doors.ts): an address that names its book opens the window on the book's page, once the store
  // has said there is one; one that names a ware of ModRetro's opens on that ware's page, which needs nothing
  // from the store. And what it is showing is said, for the desk's address to follow
  const asked = useStore(doors, (s) => s.modretro.at)
  useDoor('modretro', (id) => (wareOf(id) ? setAt(id) : book && id === book.id && show()), open && (!!book || !!wareOf(asked)))
  useEffect(() => shows('modretro', ware ? ware.handle : reading && book ? book.id : null), [ware, reading, book?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // A reload comes back to the page it was on (the desk puts the window back as it was, os/deskmemory.ts, and
  // this window says which page it had): the page is kept for the tab as it changes, and asked for at the
  // window's own door as it is drawn again after a reload. (Anything else that draws it, a visit beginning or
  // the window opened again, has it on its shelf or where its address says)
  const kept = useRef(returning() ? keptPage() : null)
  useEffect(() => {
    if (kept.current) knock('modretro', kept.current)
  }, [])
  useEffect(() => keepPage(at), [at])

  /** Shrug's own book, on the shelf among ModRetro's things: it opens here, on the store's page for it. */
  const bookTile = book && (
    <li>
      <button type="button" className="md-tile" data-ware="book" onClick={show}>
        <span className="md-pic md-pic--photo">{cover && <img {...arriving} src={cover.full} srcSet={cover.set} sizes="320px" alt="" loading="lazy" draggable={false} />}</span>
        <span className="md-cap">
          <b>{book.name}</b>
          <small>Book · From Shrug</small>
        </span>
      </button>
    </li>
  )

  const bar = (
    <div className="storebar">
      {/* On the book's page, and at its checkout, the bar's head is the way back to the shelf, as every store's
          is (Dom, 1 Dec: "We have it inside Books but not ModRetro. Unify."). On the shelf it is the name */}
      {/* (and on one of ModRetro's own things' pages, as on the book's: Dom, 2 Dec) */}
      {at ? (
        <StoreBack to="Chromatic" onBack={toShelf} />
      ) : (
        <button type="button" className="storebar__name md-name" aria-label="Chromatic: everything in it" aria-current="page" onClick={() => setAt(null)}>
          {/* (its name alone: the logo that stood before it is the app's own icon, said once on the desk. Dom, 2 Dec: "Remove the icon here") */}
          {/* (the app's name, which is Chromatic since 9 Dec: os/apps.ts. Whose the things are is ModRetro still) */}
          Chromatic
        </button>
      )}
      <span className="storebar__says" />
      <span className="md-end">
        {!(reading && paying) && (
          <button type="button" className="md-hall" onClick={() => (openHall('ModRetro'), launchApp('halloffame'))}>
            Visit in the Hall of Fame
          </button>
        )}
        {/* (their balance is over the book's checkout, where points are spent, and nowhere else in this window.
            Dom, 1 Dec: "Remove the points button from this screen. Keep it on the Chromatic checkout screen only.") */}
        {reading && paying && <Balance />}
      </span>
    </div>
  )

  return (
    <Window className="app storewin mdwin" lightsSize="large" lead={bar} body={{ className: 'storewin__body' }}>
      <div className="md scrolls" hidden={!!at} data-autofocus tabIndex={-1}>
        <h1 className="sr-only">Chromatic</h1>
        <ul className="md-shelf">
          {/* Each opens its page here (Dom, 2 Dec). It is a link to the desk's address for that page, so that
              opened in a tab or a window of its own it lands on the desk with this window in front on that page;
              a plain press is answered here. (What said it left the site, the arrow and "modretro.com", is the
              page's button's to say now). Shrug's own book is the seventh, after six of these (Dom, 2 Dec: "Move
              the Chromatic book to 7th position within the ModRetro app". It was the first) */}
          {WARES.map((one, n) => (
            <Fragment key={one.handle}>
              {n === BEFORE_BOOK && bookTile}
              <li>
                <a className="md-tile" data-ware={one.handle} href={linkTo({ app: 'modretro', at: one.handle })} onClick={(e) => ownTab(e) || (e.preventDefault(), see(one.handle))}>
                  <span className="md-pic">
                    <img src={one.picture} alt="" width={one.w} height={one.h} loading="lazy" draggable={false} />
                  </span>
                  <span className="md-cap">
                    <b>{one.name}</b>
                    <small>{kindOf(one)} · From ModRetro</small>
                  </span>
                </a>
              </li>
            </Fragment>
          ))}
          {WARES.length <= BEFORE_BOOK && bookTile}
        </ul>
        <p className="md-foot">
          <a href={MODRETRO_SITE} target="_blank" rel="noopener noreferrer">
            Everything else is at modretro.com
            <ArrowUpRight size={13} strokeWidth={2.2} aria-hidden />
            <span className="sr-only">, opens in a new tab</span>
          </a>
        </p>
      </div>
      {ware && <WarePage ware={ware} />}
      {made && book && (
        <div className="md-page" hidden={!reading}>
          <StoreFrame ref={frame} room="books" title={`${book.name}, the book`} host={{ name: 'ModRetro', app: 'modretro' }} first={`/vip/store/?k=books&p=${encodeURIComponent(book.id)}&solo=ModRetro`} onAt={(place) => !place.product && setAt((was) => (was === book.id ? null : was))} onCheckout={setPaying} />
        </div>
      )}
    </Window>
  )
}

/** Whether a press on a link is the browser's to answer: with a key held, or another button, it opens the link
 * in a tab or a window of its own, at the address the link carries. Any other press is the window's. (As the
 * store's pages ask it: store/src/room.ts, `ownTab`.) */
const ownTab = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0

/** One of ModRetro's own things, on a page of its own in the window (Dom, 2 Dec): the page of a book Shrug loves
 * and does not sell (store/src/Product.tsx, where `elsewhere`), to its measures. Its picture, large, at the
 * left (it has the one: there is nothing to turn through); at the right its name, what it is and where it is
 * from, and the one button, "Go to ModRetro", which opens the thing's own page on modretro.com in a tab of its
 * own, as "Go to Amazon" opens a book's on Amazon, and is said the same way to a screen reader. Under its name,
 * how ModRetro's own description of it begins, where its page has one. No price (the shop's was not kept: it
 * is ModRetro's to say, and would go stale here). */
function WarePage({ ware }: { ware: Ware }) {
  const page = useRef<HTMLElement>(null)
  // (the keyboard is brought to the page as it opens, so that the next Tab is its button)
  useEffect(() => page.current?.focus({ preventScroll: true }), [ware.handle])
  return (
    <section ref={page} className="md-ware" aria-label={ware.name} tabIndex={-1}>
      <div className="md-ware__in">
        <figure className="md-ware__media">
          <img src={ware.picture} alt={ware.name} width={ware.w} height={ware.h} draggable={false} />
        </figure>
        <div className="md-ware__col">
          <div className="md-ware__name">
            <h1>{ware.name}</h1>
            <p>{kindOf(ware)} · From ModRetro</p>
          </div>
          {/* (ModRetro's own words for it, how its description begins, where its page has one) */}
          {ware.about && <p className="md-ware__about">{ware.about}</p>}
          <a className="md-ware__go" href={ware.url} target="_blank" rel="noopener noreferrer">
            Go to ModRetro
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </div>
    </section>
  )
}
