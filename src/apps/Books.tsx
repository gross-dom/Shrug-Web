import { useEffect, useRef, useState } from 'react'
import { BookOpen, Library } from 'lucide-react'
import { fmtCents, notOurs, POINTS, priceCents, soldOut, wayOf, type Order, type Product } from '../../store/shared/rules'
import { editionOf, EDITIONS } from '../data/editions'
import { shotsOf } from '../../store/src/pictures'
import { shipsWhen } from '../../store/src/words'
import { Window } from '../kit/window'
import { account, askLogIn, logIn } from '../os/account'
import { BOOK_CATALOG, doors, libraryDoor, shows, useDoor } from '../os/doors'
import { focusFirst, focusLost, useReturnFocus } from '../os/focus'
import { unlock, useLibrary } from '../os/library'
import { useShelf, wantShop } from '../os/shop'
import { useStore } from '../os/store'
import { wm } from '../os/wm'
import { ReaderBar, ReaderPages, useReading } from './Reader'
import { Balance, StoreBack, StoreFrame, StoreParts, type FrameHandle } from './storefront'
import { PointsMark } from '../../store/src/brand'
import '../styles/desk/books.css'
import { useThen } from '../os/era'
import { EraShop } from './EraShop'

// Books: Shrug's books, in a window after the Mac's own Books.
//
// A sidebar (Book Store, and Library), and a shelf of covers. In the Book Store a book opens on its own
// page, which is the store's (store/, in a frame: storefront.tsx): its photographs, what it costs in
// dollars, their points to bring that down, and the same checkout as everywhere, with the address already
// on file. Nothing else is sold here: art is in ArtStore and the chair in Workspace.
//
// The Book Store has two faces, chosen by one control of two parts in the middle of the window's bar (Dom, 1
// Dec: "Book Store to have Home toggle (our books without titles like in the ArtStore) + Catalog. Catalog =
// Images w/ info beneath. Home/Other = No images -> Beautiful photos that you need to click in. This design
// system is consistent throughout the product"). The control is the one My VIP has for Read, Write and Own,
// and every store's (storefront.tsx, StoreParts). Home, which it opens on, is every book as its photograph and
// nothing else, Shrug's own and after them the ones it loves (Dom, 2 Dec: "Home tab should include images from
// all of the books (including the ones we love from others), displayed how we currently have it"): no name, no
// price and no tag is written on one or under it, as nothing is on Own's front; each is whole, in a tile of its
// own shape, and is named to a screen reader. Catalog is
// everything that can be had, each a cover with what is known of it beneath: Shrug's books under "Books from
// Shrug", then the ones it loves, bought on Amazon, under "Books we love". A book opens on its page from
// either, and the way back from that page leads to the face it was opened from. The address follows the face
// (`?open=books&at=all` is Catalog: os/doors.ts, BOOK_CATALOG). The control is in the bar on those two faces
// and nowhere else: not in the Library, on a book's page or in the reader.
//
// The Library is the books that can be read here (src/data/editions.ts): a book there opens in the reader
// (Reader.tsx), a page at a time, as the Mac's Books reads one. It is open to anyone: a preview is.
// (Dom, 1 Dec: "Some of these are going to be locked behind the log-in flow". With points off, os/library.ts,
// a book that cost points to open is for someone logged in: its cover says Members, a visitor who presses it
// is asked to log in, and it opens once they are in.)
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

/** What the reader's bar says of a book, on the pill that goes to its page in the Book Store. */
function getOf(book: Product, mine: Order | undefined): string {
  if (mine) return mine.status === 'Pre-order' ? 'Pre-ordered' : 'You own this'
  if (soldOut(book)) return 'Sold out'
  const way = wayOf(book)
  if (way === 'reserve' || way === 'request') return 'Pre-order'
  const price = fmtCents(priceCents(book))
  return book.status === 'Pre-order' ? `Pre-order ${price}` : price
}

/** A cover for a book that has no photograph yet: its title, set on a color of its own. */
const TONES = ['#1f3a5f', '#5a2a3c', '#2f4a3a', '#4a3a6a', '#6a4a22']
function Cover({ book, n }: { book: Product; n: number }) {
  const shot = shotsOf(book)[0]
  // (a cover is upright and a photograph may be wide: it is drawn as wide as fills the cover's height, and
  // the file is chosen for that width, so that it is sharp on a sharp screen)
  if (shot) return <img src={shot.small} srcSet={shot.set} sizes={shot.set && shot.aspect ? `${Math.round(Math.max(264, 352 * shot.aspect))}px` : undefined} alt="" loading="lazy" decoding="async" draggable={false} style={shot.at ? { objectPosition: shot.at } : undefined} />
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
  // (a row of Home is up to some 520 high, and a photograph as wide as that makes it: the file is chosen for that width)
  if (shot) return <img src={shot.small} srcSet={shot.set} sizes={shot.set && shot.aspect ? `${Math.round(520 * shot.aspect)}px` : undefined} alt="" loading="lazy" decoding="async" draggable={false} style={shot.at && !shot.aspect ? { objectPosition: shot.at } : undefined} />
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

/** A cover for a book the store does not list (or has not answered about yet): its title, as above. */
const Plain = ({ title, n }: { title: string; n: number }) => (
  <span className="bk-drawn" aria-hidden style={{ background: `linear-gradient(160deg, ${TONES[n % TONES.length]}, #101114)` }}>
    <b>{title}</b>
    <small>Shrug</small>
  </span>
)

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
  const [side, setSide] = useState<'store' | 'library'>('store')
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
  // Store on that book's page. And what it is showing is said, for the desk's address to follow
  // (asked for a book of the Library, `library:in-their-words`, which is what My VIP asks for one, it opens that
  // book in the reader: below, once the store has said how its books stand. And asked for Catalog, the Book
  // Store's second face, it opens the Book Store on it, with no book open)
  useDoor('books', (id) => (id === BOOK_CATALOG ? (setOpen1(null), setReading(null), setSide('store'), setFace('catalog')) : EDITIONS.some((edition) => libraryDoor(edition.of) === id) ? setWanted(id) : (setOpen1(null), setSide('store'), openBook(id))))

  const books = shelf?.products ?? []
  const orderOf = (book: Product) => shelf?.orders.find((order) => order.productId === book.id && order.status !== 'Refunded')
  const book = books.find((b) => b.id === reading) ?? null
  const bookOf = (of: string) => books.find((b) => b.name.trim().toLowerCase() === of) ?? null

  /** The book that is open in the reader, if one is. */
  const [open1, setOpen1] = useState<string | null>(null)
  // A book of the Library that costs points is asked about before it is opened: what it costs, what they have,
  // and one button that unlocks it (os/library.ts)
  const costOf = useLibrary()
  const points = useStore(account, (s) => (s.status === 'member' ? s.points : null))
  const [asking, setAsking] = useState<string | null>(null)
  const [unlocking, setUnlocking] = useState<'busy' | 'points' | 'failed' | null>(null)
  const asked = asking ? (EDITIONS.find((edition) => edition.of === asking) ?? null) : null
  const askedCost = asked ? costOf(asked.title) : null
  /** They have fewer points than it costs. */
  const short = points !== null && !!askedCost && points < askedCost.points
  const doUnlock = async () => {
    if (!asked || !askedCost || unlocking === 'busy') return
    // (someone not logged in is asked to log in: nothing here is waiting on anything, and the button keeps
    // the keyboard, so that Log In gives it back to it)
    if (points === null) return void unlock(askedCost)
    setUnlocking('busy')
    const went = await unlock(askedCost)
    if (went === 'ok') return (setUnlocking(null), setAsking(null), setOpen1(asked.of))
    setUnlocking(went === 'anon' ? null : went)
  }
  useEffect(() => setUnlocking(null), [asking])
  // A book for members that a visitor asked for opens once they are in: when the store says it is open to
  // them, and Log In has been put away (someone new gives their name and a picture before it is)
  const loggingIn = useStore(logIn, (s) => s.open)
  useEffect(() => {
    if (!asked || !askedCost?.members || askedCost.state !== 'open' || loggingIn) return
    setAsking(null)
    setOpen1(asked.of)
  }, [asked, askedCost?.members, askedCost?.state, loggingIn])
  // The dialog has the keyboard for as long as it is up: on its button, or on Back where they have too few
  // points for the button to be pressed. What had it before gets it back when the dialog goes. (It is left
  // alone while it is with something over the window: Log In, let down from here.)
  const askBox = useRef<HTMLDivElement>(null)
  useReturnFocus(!!asking)
  useEffect(() => {
    const box = askBox.current
    if (!asking || !box || box.contains(document.activeElement)) return
    if (!focusLost() && !box.closest('.wf')?.contains(document.activeElement)) return
    focusFirst(box.querySelector('.bk-ask__go'), box.querySelector('.bk-ask__no'))
  }, [asking, points, unlocking])
  /** Escape puts the dialog away, and Tab goes round what is in it and nowhere else. */
  const askKeys = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') return (e.stopPropagation(), setAsking(null))
    if (e.key !== 'Tab') return
    const stops = [...(askBox.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])]
    const to = stops[(stops.indexOf(document.activeElement as HTMLElement) + (e.shiftKey ? -1 : 1) + stops.length) % stops.length]
    if (to) (e.preventDefault(), to.focus())
  }
  // A book of the Library asked for at the door: the Library, with that book open in the reader, or asked about
  // first where it is locked, as it is from its cover. (Someone logged in reads a book that is for members: a
  // moment after they have logged in the store may not have said so yet.)
  const [wanted, setWanted] = useState<string | null>(null)
  useEffect(() => {
    if (!wanted || !shelf) return
    const edition = EDITIONS.find((one) => libraryDoor(one.of) === wanted)
    setWanted(null)
    if (!edition) return
    const cost = costOf(edition.title)
    setReading(null)
    setSide('library')
    if (cost.state === 'locked' && !(cost.members && account.get().status === 'member')) setAsking(edition.of)
    else setOpen1(edition.of)
  }, [wanted, shelf]) // eslint-disable-line react-hooks/exhaustive-deps
  const read = useReading(open1 ? editionOf(open1) : null)
  const shut = () => setOpen1(null)
  /** The Book Store is on one of its two faces, with nothing over it: the control is in the bar. */
  const faced = side === 'store' && !reading && !read
  // (a book's page is named by the book; Catalog by its own name; Home, the front, and the Library by nothing)
  useEffect(() => shows('books', reading ?? (faced && face === 'catalog' ? BOOK_CATALOG : null)), [reading, faced, face])
  // A face, or a place, that is turned to begins at its top. (Coming back from a book's page is not that: the
  // shelf is where it was left)
  const scroller = useRef<HTMLElement>(null)
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0
  }, [side, face])
  // Closed with a book open, the window opens on the Library again
  useEffect(() => {
    if (!open) setOpen1(null)
  }, [open])
  const inStore = read ? bookOf(read.edition.of) : null

  /** The store's shelf: Shrug's own books, and the ones that are somebody else's (store/shared/rules.ts, `notOurs`:
   * most have a `link`, their page on Amazon, and one with no such page has none). */
  const ours = books.filter((b) => !notOurs(b))
  const theirs = books.filter((b) => notOurs(b))
  /** A book on the shelf: its cover, its name, and who made it. */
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

  const bar = read ? (
    <ReaderBar
      reading={read}
      onBack={shut}
      end={
        inStore && (
          <button type="button" className="rd-get" onClick={() => (shut(), setSide('store'), openBook(inStore.id))}>
            {getOf(inStore, orderOf(inStore))}
            <span className="sr-only">: {inStore.name} in the Book Store</span>
          </button>
        )
      }
    />
  ) : (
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
    <Window className="app bkwin" data-reading={read ? '' : undefined} lightsSize="large" lead={bar} body={{ className: 'bkwin__body' }}>
      {read && <ReaderPages reading={read} onBack={shut} />}
      <div className="bk" hidden={!!reading || !!read}>
        <nav className="bk-side" aria-label="Read">
          <h2>Read</h2>
          <button type="button" aria-current={side === 'store' ? 'page' : undefined} onClick={() => setSide('store')}>
            <BookOpen size={16} strokeWidth={1.9} aria-hidden />
            Book Store
          </button>
          <button type="button" aria-current={side === 'library' ? 'page' : undefined} onClick={() => setSide('library')}>
            <Library size={16} strokeWidth={1.9} aria-hidden />
            Library
            {EDITIONS.length > 0 && <small>{EDITIONS.length}</small>}
          </button>
        </nav>
        {/* (the Book Store is what its control's two parts change: it is their panel, and is named by the one that is picked) */}
        <section className="bk-main" ref={scroller} data-face={side === 'store' ? face : undefined} {...(faced ? { id: 'bk-panel', role: 'tabpanel', 'aria-labelledby': `bk-tab-${face}` } : { 'aria-label': side === 'library' ? 'Library' : 'Book Store' })} data-autofocus tabIndex={-1}>
          {side === 'library' ? (
            <header className="bk-head">
              <h1>Library</h1>
            </header>
          ) : (
            // (neither face has the place's name written over it: Home is photographs and nothing else, and
            // Catalog's two shelves each have a title of their own)
            <h1 className="sr-only">Book Store</h1>
          )}
          {side === 'library' ? (
            // The books that can be read here. They are the reader's own, so they are here whatever the store says
            EDITIONS.length === 0 ? (
              <p className="bk-none">Nothing to read here yet. A book that can be read on screen is kept here.</p>
            ) : (
              <ol className="bk-shelf">
                {EDITIONS.map((edition, n) => {
                  const of = bookOf(edition.of)
                  // (what it costs to open, where it costs points: os/library.ts)
                  const cost = costOf(edition.title)
                  return (
                    <li key={edition.of} className="bk-book">
                      <button type="button" className="bk-open" data-reading={cost.state} data-members={cost.members || undefined} onClick={() => (cost.state === 'locked' ? setAsking(edition.of) : setOpen1(edition.of))}>
                        <span className="bk-cover">
                          {of ? <Cover book={of} n={books.indexOf(of)} /> : <Plain title={edition.title} n={n} />}
                          {/* (a book for members says so, whoever is looking: Dom, 1 Dec. Its cover said what it cost in points) */}
                          <i className="bk-tab" data-mine={(cost.state === 'open' && !cost.members) || undefined}>
                            {cost.members ? 'Members' : POINTS && cost.state === 'locked' ? `${cost.points} points` : cost.state === 'open' ? 'Unlocked' : 'Preview'}
                          </i>
                        </span>
                        <b>{edition.title}</b>
                        <small>Made by Shrug</small>
                        <span className="sr-only">
                          . {cost.members ? (cost.state === 'locked' ? 'For members. Log in to read it' : 'For members. Read it') : POINTS && cost.state === 'locked' ? `Unlock it for ${cost.points} points` : cost.state === 'open' ? 'Unlocked. Read it' : 'Read the preview'}. {n + 1} of {EDITIONS.length}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            )
          ) : !shelf ? (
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
            // prioritise ours at the top, but also share theirs"), each shelf under a title of its own, and the
            // two titles one size, which is the Library's (Dom, 1 Dec: "Increase size of Books we love title".
            // It was a small grey label, and Shrug's own shelf had the place's name over it)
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
      {/* A book's own page: the store's, where it is bought. "View all" on it comes back to the shelf */}
      {made && (
        <div className="bk-page" hidden={!reading || !!read}>
          <StoreFrame ref={frame} room="books" title="Books: a book" first={`/vip/store/?k=books&p=${encodeURIComponent(reading ?? '')}`} onAt={(place) => setReading(place.product)} />
        </div>
      )}
      {/* A book of the Library that costs points: what it costs and what they have, and the one button that
          unlocks it. It is theirs from then on */}
      {/* A book for members, pressed by a visitor (Dom, 1 Dec): the same sheet says what is true of it, 'Log in
          to read “In Their Words”.', with Back and Log In. Log In lets down the desk's own sheet; the book opens
          once they are in (above) */}
      {asked && askedCost && askedCost.state === 'locked' && askedCost.members && (
        <div className="bk-ask" ref={askBox} role="dialog" aria-modal="true" aria-label={`Log in to read ${asked.title}`} onKeyDown={askKeys}>
          <div className="bk-ask__veil" onClick={() => setAsking(null)} />
          <div className="bk-ask__box">
            <h2>Log in to read “{asked.title}”.</h2>
            <div className="bk-ask__keys">
              <button type="button" className="bk-ask__no" onClick={() => setAsking(null)}>
                Back
              </button>
              <button type="button" className="bk-ask__go" onClick={() => askLogIn(null)}>
                Log In
              </button>
            </div>
          </div>
        </div>
      )}
      {POINTS && asked && askedCost && askedCost.state === 'locked' && !askedCost.members && (
        <div className="bk-ask" ref={askBox} role="dialog" aria-modal="true" aria-label={`Unlock ${asked.title}`} onKeyDown={askKeys}>
          <div className="bk-ask__veil" onClick={() => setAsking(null)} />
          <div className="bk-ask__box">
            {/* (Dom, 1 Dec: its heading says all of it, 'Unlock “In Their Words” for 10 Points.', with no line
                under it; the button is the points, by their coin; and the way out is Back) */}
            <h2>
              Unlock “{asked.title}” for {askedCost.points} Points.
            </h2>
            {(short || unlocking === 'points') && (
              <p className="bk-ask__said" role="alert">
                You don’t have enough points for this one yet.
              </p>
            )}
            {unlocking === 'failed' && (
              <p className="bk-ask__said" role="alert">
                That didn’t go through. Try again.
              </p>
            )}
            <div className="bk-ask__keys">
              <button type="button" className="bk-ask__no" onClick={() => setAsking(null)}>
                Back
              </button>
              <button type="button" className="bk-ask__go" disabled={short} aria-busy={unlocking === 'busy' || undefined} aria-label={points === null ? undefined : `Unlock for ${askedCost.points} Points`} onClick={() => void doUnlock()}>
                {points === null ? (
                  'Log In to Unlock'
                ) : (
                  <>
                    <PointsMark size={15} />
                    <span>{askedCost.points} Points</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </Window>
  )
}
