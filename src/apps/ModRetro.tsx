import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { faceOf } from '../../store/src/pictures'
import { kindOf, MODRETRO_SITE, WARES } from '../data/modretro-shop'
import { Window } from '../kit/window'
import { useThen } from '../os/era'
import { shows, useDoor } from '../os/doors'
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
// ModRetro's own (data/modretro-shop.ts: read from its shop, with its own pictures), and each is the way to
// its page on modretro.com, in a tab of its own: nothing of ModRetro's is sold here, and no price of
// ModRetro's is said here. One thing on the shelf is Shrug's: the book about the Chromatic, which is in
// Shrug's own catalogue (Read sells it too). That one opens here, on the store's own page for it, pictures
// and price and checkout, as a piece does in Own.
//
// What people have said about ModRetro was this window, as a feed. It is in Hall of Fame now, among the other
// companies, and a small button in the bar goes to it there (Dom: "include a button 'Visit in the Hall of
// Fame' somewhere small"). It is today's alone: 2002 has no such window.

/** The book, by the name Shrug's catalogue has it under. */
const BOOK = 'chromatic'

export function ModRetroApp() {
  return useThen() ? <EraNotYet name="ModRetro" /> : <ModRetroToday />
}

function ModRetroToday() {
  const open = useStore(wm, (s) => s.wins.modretro.open)
  useEffect(() => {
    if (open) wantShop()
  }, [open])
  const shelf = useShelf('books')
  const book = shelf?.products.find((product) => product.name.trim().toLowerCase() === BOOK) ?? null
  const cover = book ? faceOf(book) : undefined
  /** The book's page is showing, in the window's body; otherwise the shelf is. */
  const [reading, setReading] = useState(false)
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
    setReading(true)
  }
  // Closed, it opens on the shelf again
  useEffect(() => {
    if (!open) setReading(false)
  }, [open])
  // Its door (os/doors.ts): an address that names its book opens the window on the book's page, once the store
  // has said there is one. And that it is showing the book is said, for the desk's address to follow
  useDoor('modretro', (id) => book && id === book.id && show(), !!book && open)
  useEffect(() => shows('modretro', reading && book ? book.id : null), [reading, book?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const bar = (
    <div className="storebar">
      {/* On the book's page, and at its checkout, the bar's head is the way back to the shelf, as every store's
          is (Dom, 1 Dec: "We have it inside Books but not ModRetro. Unify."). On the shelf it is the name */}
      {reading ? (
        <StoreBack to="ModRetro" onBack={() => setReading(false)} />
      ) : (
        <button type="button" className="storebar__name md-name" aria-label="ModRetro: everything in it" aria-current="page" onClick={() => setReading(false)}>
          {/* (its name alone: the logo that stood before it is the app's own icon, said once on the desk. Dom, 2 Dec: "Remove the icon here") */}
          ModRetro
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
      <div className="md scrolls" hidden={reading} data-autofocus tabIndex={-1}>
        <h1 className="sr-only">ModRetro</h1>
        <ul className="md-shelf">
          {book && (
            <li>
              <button type="button" className="md-tile" data-ware="book" onClick={show}>
                <span className="md-pic md-pic--photo">{cover && <img src={cover.full} srcSet={cover.set} sizes="320px" alt="" loading="lazy" draggable={false} />}</span>
                <span className="md-cap">
                  <b>{book.name}</b>
                  <small>Book · From Shrug</small>
                </span>
              </button>
            </li>
          )}
          {WARES.map((ware) => (
            <li key={ware.handle}>
              <a className="md-tile" data-ware={ware.handle} href={ware.url} target="_blank" rel="noopener noreferrer">
                <span className="md-pic">
                  <img src={ware.picture} alt="" width={ware.w} height={ware.h} loading="lazy" draggable={false} />
                </span>
                <span className="md-cap">
                  <b>{ware.name}</b>
                  <small>
                    {kindOf(ware)} · modretro.com
                    <ArrowUpRight size={12} strokeWidth={2.2} aria-hidden />
                  </small>
                </span>
                <span className="sr-only">, opens on modretro.com in a new tab</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="md-foot">
          <a href={MODRETRO_SITE} target="_blank" rel="noopener noreferrer">
            Everything else is at modretro.com
            <ArrowUpRight size={13} strokeWidth={2.2} aria-hidden />
            <span className="sr-only">, opens in a new tab</span>
          </a>
        </p>
      </div>
      {made && book && (
        <div className="md-page" hidden={!reading}>
          <StoreFrame ref={frame} room="books" title={`${book.name}, the book`} host={{ name: 'ModRetro', app: 'modretro' }} first={`/vip/store/?k=books&p=${encodeURIComponent(book.id)}&solo=ModRetro`} onAt={(place) => !place.product && setReading(false)} onCheckout={setPaying} />
        </div>
      )}
    </Window>
  )
}
