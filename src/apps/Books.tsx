import { useEffect, useRef, useState } from 'react'
import { notOurs, soldOut, wayOf, type Order, type Product } from '../../store/shared/rules'
import { arriving, shotsOf } from '../../store/src/pictures'
import { shipsWhen } from '../../store/src/words'
import { Window } from '../kit/window'
import { BOOK_CATALOG, doors, shows, useDoor } from '../os/doors'
import { useShelf, wantShop } from '../os/shop'
import { useStore } from '../os/store'
import { theme } from '../os/theme'
import { wm } from '../os/wm'
import { Balance, StoreBack, StoreFrame, StoreParts, type FrameHandle } from './storefront'
import '../styles/desk/books.css'
import { useThen } from '../os/era'
import { EraShop } from './EraShop'

// Read: Shrug's books, in a window set out as Own's is (apps/Store.tsx).
//
// It is the Book Store and nothing else (Dom, 3 Dec: "Remove Library from Read and keep this to books only (remove
// the left container, can match closely with the ArtStore)"). The sidebar that had the Book Store and the Library in
// it is gone, and the Library with it: the books are the whole window, under the bar, as Own's pieces are under its
// bar, the same distance from the window's edges, in tiles of Own's measures. (The Library's three titles were
// stand-ins, not books the store sells, and are no longer on the desk. The phone's Read keeps its Library for now:
// Dom's note was for the desktop. The reader and the editions are the phone's still: apps/Reader.tsx,
// data/editions.ts.) A book opens on its own page, which is the store's (store/, in a frame: storefront.tsx): its
// photographs, what it costs, and the same checkout as everywhere. Nothing else is sold here: art is in Own and the
// chair in WS.
//
// The Book Store has two faces, chosen by one control of two parts in the middle of the window's bar (Dom, 1
// Dec: "Book Store to have Home toggle (our books without titles like in the ArtStore) + Catalog. Catalog =
// Images w/ info beneath. Home/Other = No images -> Beautiful photos that you need to click in. This design
// system is consistent throughout the product"). The control is the one My VIP has for Read, Write and Own,
// and every store's (storefront.tsx, StoreParts). Home, which it opens on, is every book as its photograph and
// nothing else, Shrug's own and after them the ones it loves (Dom, 2 Dec: "Home tab should include images from
// all of the books (including the ones we love from others), displayed how we currently have it"): no name, no
// price and no tag is written on one or under it, as nothing is on Own's front (Cinematic); each is whole, in a
// tile of its own shape, and is named to a screen reader. Catalog is everything that can be had, each a cover
// with what is known of it beneath, as Own's Catalog has its pieces: Shrug's books under "Books from Shrug", then
// the ones it loves, bought on Amazon, under "Books we love". A book opens on its page from either, and the way
// back from that page leads to the face it was opened from. The address follows the face (`?open=books&at=all`
// is Catalog: os/doors.ts, BOOK_CATALOG). The control is in the bar on those two faces and not on a book's page.
//
// And the window follows the desk's appearance (os/theme.ts), as Own's does: the stores' black on the dark desk,
// white on the light one, and a book's page in the frame is dressed to match (styles/desk/books.css, data-look).
//
// What there is and what it costs is the store's to say (os/shop.ts). The covers are the books' own
// photographs where Shrug has supplied them (store/public/pictures), and a cover drawn from the title
// where it has not.

/** What a book's cover is marked with, at its top right: nothing for a book that is simply for sale (its
 * price is on its own page), and otherwise how it stands: to be pre-ordered, or already theirs. */
function tabOf(book: Product, mine: Order | undefined): string | null {
  // (a book that is somebody else's, bought on Amazon or nowhere this store knows, has nothing to say of how it
  // stands here)
  if (notOurs(book)) return null
  if (mine) return mine.status === 'Pre-order' ? 'Pre-ordered' : mine.status === 'Requested' ? 'Requested' : 'You own this'
  if (soldOut(book)) return 'Sold out'
  return book.status === 'Pre-order' || wayOf(book) === 'reserve' ? 'Pre-order' : null
}

/** A cover for a book that has no photograph yet: its title, set on a color of its own. */
const TONES = ['#1f3a5f', '#5a2a3c', '#2f4a3a', '#4a3a6a', '#6a4a22']
function Cover({ book, n }: { book: Product; n: number }) {
  const shot = shotsOf(book)[0]
  // (a cover is upright and a photograph may be wide: it is drawn as wide as fills the cover's height, and
  // the file is chosen for that width, so that it is sharp on a sharp screen. A Catalog tile is some 250 high)
  if (shot) return <img {...arriving} src={shot.small} srcSet={shot.set} sizes={shot.set && shot.aspect ? `${Math.round(Math.max(200, 250 * shot.aspect))}px` : undefined} alt="" loading="lazy" decoding="async" draggable={false} style={shot.at ? { objectPosition: shot.at } : undefined} />
  return (
    <span className="bk-drawn" aria-hidden style={{ background: `linear-gradient(160deg, ${TONES[n % TONES.length]}, #101114)` }}>
      <b>{book.name}</b>
      <small>{book.by ?? 'Shrug'}</small>
    </span>
  )
}

/** A book as Home shows it: its own photograph, whole (the tile is the photograph's shape, so nothing of it is
 * cut off and nothing is left round it); or, for a book with no photograph yet, its cover drawn from its
 * title, which is all there is to show of it. */
function Photograph({ book, n }: { book: Product; n: number }) {
  const shot = shotsOf(book)[0]
  // (a row of Home is up to some 470 high, as Own's are, and a photograph as wide as that makes it: the file is chosen for that width)
  if (shot) return <img {...arriving} src={shot.small} srcSet={shot.set} sizes={shot.set && shot.aspect ? `${Math.round(470 * shot.aspect)}px` : undefined} alt="" loading="lazy" decoding="async" draggable={false} style={shot.at && !shot.aspect ? { objectPosition: shot.at } : undefined} />
  return <Cover book={book} n={n} />
}
/** How wide a book's photograph is for its height. A book with none, or one whose shape is not known, has an upright tile. */
const shapeOf = (book: Product) => shotsOf(book)[0]?.aspect ?? 0.8

/** The Book Store's two faces, as its control names them. */
type Face = 'home' | 'catalog'
const FACES: { id: Face; name: string }[] = [
  { id: 'home', name: 'Home' },
  { id: 'catalog', name: 'Catalog' },
]

export function BooksApp() {
  // (in 2002, Change Era, it is drawn as that year would have had it)
  return useThen() ? <EraShop room="books" /> : <BooksToday />
}

function BooksToday() {
  const open = useStore(wm, (s) => s.wins.books.open)
  useEffect(() => {
    if (open) wantShop()
  }, [open])
  const shelf = useShelf('books')
  const look = useStore(theme, (s) => s.is)
  /** Which face the Book Store shows: Home, unless an address asked for Catalog as the window was made (its door, below). */
  const [face, setFace] = useState<Face>(() => (doors.get().books.at === BOOK_CATALOG ? 'catalog' : 'home'))
  /** The book whose page is open, if one is: the store's own page for it, in the frame. */
  const [reading, setReading] = useState<string | null>(null)
  // The frame is made the first time a book is opened, and kept
  const [made, setMade] = useState(false)
  const frame = useRef<FrameHandle>(null)
  const openBook = (id: string) => {
    setReading(id)
    if (made) frame.current?.go(id)
    else setMade(true)
  }

  // Its door (os/doors.ts): asked from outside to open on a book, an address that names one, it opens the Book
  // Store on that book's page. Asked for Catalog, the Book Store's second face, it opens on it, with no book open.
  // (An address of the Library that was, `?open=books&at=library:in-their-words`, names nothing here now: Read
  // opens on its front, Home. Dom, 3 Dec)
  useDoor('books', (id) => (id === BOOK_CATALOG ? (setReading(null), setFace('catalog')) : id.startsWith('library:') ? (setReading(null), setFace('home')) : openBook(id)))

  const books = shelf?.products ?? []
  const orderOf = (book: Product) => shelf?.orders.find((order) => order.productId === book.id && order.status !== 'Refunded')
  const book = books.find((b) => b.id === reading) ?? null
  /** The Book Store is on one of its two faces, with nothing over it: the control is in the bar. */
  const faced = !reading
  // (a book's page is named by the book; Catalog by its own name; Home, the front, by nothing)
  useEffect(() => shows('books', reading ?? (face === 'catalog' ? BOOK_CATALOG : null)), [reading, face])
  // A face that is turned to begins at its top. (Coming back from a book's page is not that: the shelf is where it was left)
  const scroller = useRef<HTMLElement>(null)
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0
  }, [face])

  /** The store's shelf: Shrug's own books, and the ones that are somebody else's (store/shared/rules.ts, `notOurs`:
   * most have a `link`, their page on Amazon, and one with no such page has none). */
  const ours = books.filter((b) => !notOurs(b))
  const theirs = books.filter((b) => notOurs(b))
  /** A book on Catalog's shelf: its cover, its name, and who made it, as a piece is on Own's Catalog. */
  const tile = (b: Product, n: number, of: number) => {
    const tab = tabOf(b, orderOf(b))
    return (
      <li key={b.id} className="bk-book">
        <button type="button" className="bk-open" onClick={() => openBook(b.id)}>
          <span className="bk-cover">
            <Cover book={b} n={n} />
            {tab && (
              <i className="bk-tab" data-mine={orderOf(b) ? '' : undefined}>
                {tab}
              </i>
            )}
          </span>
          <b>{b.name}</b>
          <small>{notOurs(b) ? b.by : 'Made by Shrug'}</small>
          {/* (a pre-order says when it is sent: the day Shrug has named, or in two to three weeks) */}
          {!notOurs(b) && shipsWhen(b, true) && <small className="bk-ships">Ships {shipsWhen(b, true)}</small>}
          <span className="sr-only">
            {n + 1} of {of}
          </span>
        </button>
      </li>
    )
  }

  const bar = (
    <div className="bkbar">
      {reading ? (
        // (the way back every store's bar has: storefront.tsx. It was Read's first)
        <StoreBack to="Book Store" className="bkbar__back" onBack={() => setReading(null)} />
      ) : (
        // (on its shelf the bar has the window's name at its left, set as Own, ModRetro and My VIP set theirs.
        // Dom, 1 Dec: 'Left align "Read" and match styling to other apps'. It was small, in the bar's middle)
        <b className="bkbar__title" data-name>
          Read
        </b>
      )}
      {/* (the Book Store's two faces, in the middle of the window: the control sets itself there, and takes no room in the row) */}
      {faced && <StoreParts label="What the Book Store shows" parts={FACES} at={face} onPick={setFace} name="bk" panel="bk-panel" />}
      {reading ? <b className="bkbar__title">{book ? book.name : 'Read'}</b> : <span aria-hidden />}
      <Balance className="storebar__wallet bkbar__wallet" />
    </div>
  )

  return (
    <Window className="app bkwin" data-look={look} lightsSize="large" lead={bar} body={{ className: 'bkwin__body' }}>
      <div className="bk" hidden={!!reading}>
        {/* (the Book Store is what its control's two parts change: it is their panel, and is named by the one that is picked) */}
        <section className="bk-main" ref={scroller} data-face={face} id="bk-panel" role="tabpanel" aria-labelledby={`bk-tab-${face}`} data-autofocus tabIndex={-1}>
          {/* (neither face has the place's name written over it: Home is photographs and nothing else, and
              Catalog's two shelves each have a title of their own) */}
          <h1 className="sr-only">Book Store</h1>
          {!shelf ? (
            face === 'home' ? (
              <ol className="bk-home" aria-busy="true" aria-label="Opening the Book Store">
                {[0.93, 0.78].map((shape, n) => (
                  <li key={n} aria-hidden style={{ ['--a' as string]: shape }}>
                    <span className="bk-photo" />
                  </li>
                ))}
              </ol>
            ) : (
              <ol className="bk-shelf" aria-busy="true" aria-label="Opening the Book Store">
                {[0, 1, 2, 3, 4].map((n) => (
                  <li key={n} className="bk-book bk-book--wait" aria-hidden>
                    <span className="bk-cover" />
                  </li>
                ))}
              </ol>
            )
          ) : shelf.down ? (
            <p className="bk-none" role="status">
              The Book Store isn’t answering. Nothing was charged. Close this window and open it again in a moment.
            </p>
          ) : books.length === 0 ? (
            <p className="bk-none">No books just now. New ones land here first.</p>
          ) : face === 'home' ? (
            // Home: every book, Shrug's own first and then the ones it loves (Dom, 2 Dec), each its photograph,
            // whole, with nothing written on it or under it (Dom, 1 Dec: "our books without titles like in the
            // ArtStore… Beautiful photos that you need to click in"). The tiles run in rows, and those of a row
            // are one height, as Own's do. A book is named to a screen reader, and pressed, opens on its own page
            <ol className="bk-home" aria-label="Books">
              {[...ours, ...theirs].map((b, n) => (
                <li key={b.id} style={{ ['--a' as string]: shapeOf(b).toFixed(3) }}>
                  <button type="button" className="bk-photo" aria-label={b.name} onClick={() => openBook(b.id)}>
                    <Photograph book={b} n={n} />
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            // Catalog: everything that can be had, each a cover with what is known of it beneath. Shrug's own
            // first, and after them the books it likes, which are bought on Amazon (Dom, 1 Dec: "We should
            // prioritise ours at the top, but also share theirs"), each shelf under a title of its own, the two
            // titles one size (Dom, 1 Dec: "Increase size of Books we love title". It was a small grey label)
            <>
              {ours.length > 0 && (
                <>
                  <header className="bk-head">
                    <h2 id="bk-ours">Books from Shrug</h2>
                  </header>
                  <ol className="bk-shelf" aria-labelledby="bk-ours">
                    {ours.map((b, n) => tile(b, n, ours.length))}
                  </ol>
                </>
              )}
              {theirs.length > 0 && (
                <>
                  <header className="bk-head">
                    <h2 id="bk-loved">Books we love</h2>
                  </header>
                  <ol className="bk-shelf" aria-labelledby="bk-loved">
                    {theirs.map((b, n) => tile(b, n, theirs.length))}
                  </ol>
                </>
              )}
            </>
          )}
        </section>
      </div>
      {/* A book's own page: the store's, where it is bought, dressed as the window is. "View all" on it comes back to the shelf */}
      {made && (
        <div className="bk-page" hidden={!reading}>
          <StoreFrame ref={frame} room="books" title="Books: a book" first={`/vip/store/?k=books&p=${encodeURIComponent(reading ?? '')}`} dress={{ look }} onAt={(place) => setReading(place.product)} />
        </div>
      )}
    </Window>
  )
}
