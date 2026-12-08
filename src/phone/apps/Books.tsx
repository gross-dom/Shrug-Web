import { Fragment, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { BookOpen, Library, List } from 'lucide-react'
import { notOurs, POINTS, soldOut, wayOf, type Order, type Product } from '../../../store/shared/rules'
import { PointsMark } from '../../../store/src/brand'
import { shotsOf } from '../../../store/src/pictures'
import { ReaderPages, useReading } from '../../apps/Reader'
import { editionOf, EDITIONS } from '../../data/editions'
import { account, askLogIn } from '../../os/account'
import { focusFirst, useReturnFocus } from '../../os/focus'
import { unlock, useLibrary } from '../../os/library'
import { useShelf, wantShop } from '../../os/shop'
import { useStore } from '../../os/store'
import { pop, push, sys } from '../system'
import { bookView } from './routes'
import { BackButton, GlassGroup, GroupButton, Menu, NavStack, Screen, useApp } from '../ui'
import { LOGIN } from '../LogIn'
import { StoreSheets } from './Buying'
import { ProductPage } from './Product'
import { Pic, StoreCard } from './storebits'
import { Wallet } from './Wallet'
// (the reader's pages are the desk's own: desk/books.css)
import '../../styles/desk/books.css'
import '../../styles/phone/shop.css'
import '../../styles/phone/books.css'

// Books on the phone (Dom, 27 Nov: it was the store's shelf of books in a tab of its own, and is to be the
// thing the desk has). At the screen's foot are the two places it has, Book Store and Library.
//
// The Book Store is a shelf set out as Apple's own store sets one out (its listing is the basis for the
// three stores): the books two to a row, each a card with its cover, its name, what it costs and a small
// button. A book opens on its own page (Product.tsx, the same screen a piece has in ArtStore), where it is
// bought through the tray every store has. The Library is the books that can be read here (src/data/
// editions.ts): one opens in the reader, a page at a time, turned by a swipe or a tap at either side of the
// page, with the contents and the size of the letters in its bar.
//
// What there is and what it costs is the store's to say (os/shop.ts). A cover is the book's own photograph
// where Shrug has supplied one, and is drawn from its title where it has not, as on the desk.

const BOOK = bookView('')
const READ = 'r:'

/** What a book's cover is marked with: nothing for a book that is simply for sale, and otherwise how it stands. */
function tabOf(book: Product, mine: Order | undefined): string | null {
  // (a book that is somebody else's, bought on Amazon or nowhere this store knows, has nothing to say of how it
  // stands here)
  if (notOurs(book)) return null
  if (mine) return mine.status === 'Pre-order' ? 'Pre-ordered' : mine.status === 'Requested' ? 'Requested' : 'You own this'
  if (soldOut(book)) return 'Sold out'
  return book.status === 'Pre-order' || wayOf(book) === 'reserve' ? 'Pre-order' : null
}

const TONES = ['#1f3a5f', '#5a2a3c', '#2f4a3a', '#4a3a6a', '#6a4a22']
/** A book's cover, standing in its card: its photograph, or its title drawn where there is none. */
function Cover({ book, n, title }: { book: Product | null; n: number; title: string }) {
  const shot = book ? shotsOf(book)[0] : undefined
  if (shot) return <Pic src={shot.small} srcSet={shot.set} sizes="45vw" alt="" loading="lazy" decoding="async" draggable={false} data-whole={shot.ground ? '' : undefined} style={shot.at && !shot.ground ? { objectPosition: shot.at } : undefined} />
  return (
    <span className="st-cover" aria-hidden style={{ background: `linear-gradient(160deg, ${TONES[n % TONES.length]}, #101114)` }}>
      <b>{title}</b>
      <small>{book?.by ?? 'Shrug'}</small>
    </span>
  )
}

/** The Book Store's shelf: Shrug's own books, then "Books we love", with what is said while it is on its way or
 * not answering. It is Read's Book Store, and .VIP's Read part (MyVip.tsx): `onOpen` is what a book pressed does
 * there, and `first` the books .VIP puts before the rest for whoever is looking (store/shared/views.ts), which
 * are a list of their own at the top, with no heading (Dom, 2 Dec, of a head over .VIP's shelves: "Remove this
 * entire section"). */
export function BookShelf({ onOpen, first }: { onOpen: (id: string) => void; first?: readonly string[] }) {
  const shelf = useShelf('books')
  const books = shelf?.products ?? []
  const picked = (first ?? []).flatMap((id) => books.find((b) => b.id === id) ?? [])
  const rest = books.filter((b) => !picked.includes(b))
  const orderOf = (book: Product) => shelf?.orders.find((order) => order.productId === book.id && order.status !== 'Refunded')
  return !shelf ? (
    <ol className="st-list st-list--two" aria-busy="true" aria-label="Opening the Book Store">
      {[0, 1, 2, 3].map((n) => (
        <li key={n} aria-hidden>
          <span className="st-card st-card--small st-card--wait">
            <span className="st-card__pic" />
          </span>
        </li>
      ))}
    </ol>
  ) : shelf.down ? (
    <p className="st-none" role="status">
      The Book Store isn’t answering. Nothing was charged. Close Read and open it again in a moment.
    </p>
  ) : books.length === 0 ? (
    <p className="st-none">No books just now. New ones land here first.</p>
  ) : (
    // Shrug's own first, and after them the books it likes that are other people's, under a heading of their
    // own as on the desk (Dom, 1 Dec: "We should prioritise ours at the top, but also share theirs")
    <>
      {[picked, rest.filter((b) => !notOurs(b)), rest.filter((b) => notOurs(b))].map((part, which) =>
        part.length === 0 ? null : (
          <Fragment key={which}>
            {which === 2 && (
              <h2 className="st-sub" id="bkp-loved">
                Books we love
              </h2>
            )}
            <ol className="st-list st-list--two" aria-labelledby={which === 2 ? 'bkp-loved' : undefined} aria-label={which === 0 ? 'Picked for you' : undefined} data-shelf={which === 0 ? 'picked' : undefined}>
              {part.map((b, n) => {
                const mine = orderOf(b)
                const tab = tabOf(b, mine)
                const out = soldOut(b)
                return (
                  <li key={b.id}>
                    <StoreCard
                      small
                      pic={<Cover book={b} n={n} title={b.name} />}
                      // (that it is a pre-order, and when it ships, are on the book's own page: Dom, 30 Nov. Here every
                      // tile is a cover and a name, with no button: Dom, 3 Dec. One that is sold out says so over its name)
                      note={mine ? tab : out && !notOurs(b) ? 'Sold out' : null}
                      tone={mine ? 'on' : undefined}
                      name={b.name}
                      more={`. ${!mine && !out && !notOurs(b) && tab === 'Pre-order' ? 'Pre-order. ' : ''}${n + 1} of ${part.length}`}
                      onOpen={() => onOpen(b.id)}
                    />
                  </li>
                )
              })}
            </ol>
          </Fragment>
        ),
      )}
    </>
  )
}

function Shelves() {
  const shelf = useShelf('books')
  const [side, setSide] = useState<'store' | 'library'>('store')
  const books = shelf?.products ?? []
  const orderOf = (book: Product) => shelf?.orders.find((order) => order.productId === book.id && order.status !== 'Refunded')
  const bookOf = (of: string) => books.find((b) => b.name.trim().toLowerCase() === of) ?? null
  // A book of the Library that costs points is unlocked with them the first time it is opened (os/library.ts):
  // asked about once, in a sheet from the screen's foot, with what it costs and what they have, and theirs to
  // read from then on
  const costOf = useLibrary()
  const points = useStore(account, (who) => (who.status === 'member' ? who.points : null))
  const [asking, setAsking] = useState<string | null>(null)
  const [unlocking, setUnlocking] = useState<'busy' | 'points' | 'failed' | null>(null)
  const asked = asking ? (EDITIONS.find((edition) => edition.of === asking) ?? null) : null
  const askedCost = asked ? costOf(asked.title) : null
  useEffect(() => setUnlocking(null), [asking])
  // A book for members (os/library.ts: with points off, one that cost points to open) that a visitor asked
  // for: they are asked to log in, and it opens once they are in and Log In has been put away. Put away with
  // nobody logged in, it is no longer waited for
  const [wanted, setWanted] = useState<string | null>(null)
  const wantedCost = wanted ? costOf(EDITIONS.find((edition) => edition.of === wanted)?.title ?? '') : null
  const loggingIn = useStore(sys, (s) => s.sheet === LOGIN)
  const sawLogIn = useRef(false)
  useEffect(() => {
    if (!wanted) return void (sawLogIn.current = false)
    if (loggingIn) return void (sawLogIn.current = true)
    if (wantedCost?.state === 'open') return setWanted(null), push(READ + wanted)
    if (sawLogIn.current && points === null) setWanted(null)
  }, [wanted, wantedCost?.state, loggingIn, points])
  /** They have fewer points than it costs. */
  const short = points !== null && !!askedCost && points < askedCost.points
  // While the sheet is up the screen under it is shut off, and the keyboard is in the sheet: on its button,
  // or on Back where they have too few points for the button. Put away, what had the keyboard has it again
  const ask = useRef<HTMLDivElement>(null)
  const up = !!(asked && askedCost && askedCost.state === 'locked')
  useReturnFocus(up)
  useEffect(() => {
    const el = ask.current
    if (!up || !el) return
    const behind = [...(el.parentElement?.children ?? [])].filter((other) => other !== el && !other.hasAttribute('inert'))
    for (const other of behind) other.setAttribute('inert', '')
    focusFirst(el.querySelector('.bkp-ask__go'), el.querySelector('.bkp-ask__no'))
    return () => {
      for (const other of behind) other.removeAttribute('inert')
    }
  }, [up])
  const doUnlock = async () => {
    if (!asked || !askedCost || unlocking === 'busy') return
    if (points === null) return setAsking(null), askLogIn(null)
    setUnlocking('busy')
    const went = await unlock(askedCost)
    if (went === 'ok') return setUnlocking(null), setAsking(null), push(READ + asked.of)
    setUnlocking(went === 'anon' ? null : went)
  }
  // (a new place begins at its top)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    scroller.current?.scrollTo(0, 0)
  }, [side])

  return (
    <>
      <Screen
        title={side === 'library' ? 'Library' : 'Book Store'}
        large
        tone="grouped"
        trailing={<Wallet />}
        className="st bkp"
        scrollRef={scroller}
        foot={
          <div className="ios-glass bkp-tabs" role="tablist" aria-label="Read">
            <button type="button" role="tab" aria-selected={side === 'store'} onClick={() => setSide('store')}>
              <BookOpen size={21} strokeWidth={1.9} aria-hidden />
              Book Store
            </button>
            <button type="button" role="tab" aria-selected={side === 'library'} onClick={() => setSide('library')}>
              <Library size={21} strokeWidth={1.9} aria-hidden />
              Library
            </button>
          </div>
        }
      >
        {side === 'library' ? (
          EDITIONS.length === 0 ? (
            <p className="st-none">Nothing to read here yet. A book that can be read on screen is kept here.</p>
          ) : (
            <ol className="st-list st-list--two">
              {EDITIONS.map((edition, n) => {
                const of = bookOf(edition.of)
                const cost = costOf(edition.title)
                return (
                  <li key={edition.of}>
                    <StoreCard
                      small
                      pic={<Cover book={of} n={of ? books.indexOf(of) : n} title={edition.title} />}
                      // (a book for members says so, whoever is looking, and its button is Read: Dom, 1 Dec. It said what it cost in points)
                      note={cost.members ? 'Members' : POINTS && cost.state === 'locked' ? `${cost.points} points` : cost.state === 'open' ? 'Unlocked' : 'Preview'}
                      tone={cost.state === 'open' && !cost.members ? 'on' : undefined}
                      name={edition.title}
                      more={`. ${cost.members ? (cost.state === 'locked' ? 'For members. Log in to read it' : 'For members. Read it') : POINTS && cost.state === 'locked' ? `Unlock it for ${cost.points} points` : cost.state === 'open' ? 'Unlocked. Read it' : 'Read the preview'}. ${n + 1} of ${EDITIONS.length}`}
                      onOpen={() => (cost.state === 'locked' ? setAsking(edition.of) : push(READ + edition.of))}
                    />
                  </li>
                )
              })}
            </ol>
          )
        ) : (
          <BookShelf onOpen={(id) => push(BOOK + id)} />
        )}
      </Screen>
      {/* What a book of the Library costs, asked from the foot of the screen, over all of it (its bars too):
          nothing behind it answers until it has been put away */}
      {/* A book for members, pressed by a visitor (Dom, 1 Dec): the same sheet says what is true of it, with Log
          In and Back. Log In puts this away and brings the phone's own tray; the book opens once they are in (above) */}
      {asked && askedCost && askedCost.state === 'locked' && askedCost.members && (
        <div className="bkp-ask" ref={ask} role="dialog" aria-modal="true" aria-label={`Log in to read ${asked.title}`} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setAsking(null))}>
          <div className="bkp-ask__veil" onClick={() => setAsking(null)} />
          <div className="bkp-ask__sheet">
            <h2>Log in to read “{asked.title}”.</h2>
            <button type="button" className="bkp-ask__go" onClick={() => (setWanted(asked.of), setAsking(null), askLogIn(null))}>
              Log In
            </button>
            <button type="button" className="bkp-ask__no" onClick={() => setAsking(null)}>
              Back
            </button>
          </div>
        </div>
      )}
      {POINTS && asked && askedCost && askedCost.state === 'locked' && !askedCost.members && (
        <div className="bkp-ask" ref={ask} role="dialog" aria-modal="true" aria-label={`Unlock ${asked.title}`} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setAsking(null))}>
          <div className="bkp-ask__veil" onClick={() => setAsking(null)} />
          <div className="bkp-ask__sheet">
            {/* (as the desk's says it, Dom, 1 Dec: the heading is all of it, the button is the points by their coin, and the way out is Back) */}
            <h2>
              Unlock “{asked.title}” for {askedCost.points} Points.
            </h2>
            {(unlocking === 'points' || short) && <p role="alert">You don’t have enough points for this one yet.</p>}
            {unlocking === 'failed' && <p role="alert">That didn’t go through. Try again.</p>}
            <button type="button" className="bkp-ask__go" disabled={short} aria-busy={unlocking === 'busy' || undefined} aria-label={points === null ? undefined : `Unlock for ${askedCost.points} Points`} onClick={() => void doUnlock()}>
              {points === null ? (
                'Log In to Unlock'
              ) : (
                <>
                  <PointsMark size={16} />
                  <span>{askedCost.points} Points</span>
                </>
              )}
            </button>
            <button type="button" className="bkp-ask__no" onClick={() => setAsking(null)}>
              Back
            </button>
          </div>
        </div>
      )}
    </>
  )
}

/** The reader: a book of the Library, a page at a time. */
function Reader({ of }: { of: string }) {
  const read = useReading(editionOf(of))
  // (a book that costs points is unlocked in the Library first: an address that names it does not open it)
  const cost = useLibrary()(editionOf(of)?.title ?? '')
  // A swipe turns the page, and so does a tap at either side of it
  const from = useRef<{ x: number; y: number; t: number } | null>(null)
  const down = (e: ReactPointerEvent) => {
    from.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }
  }
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    const was = from.current
    from.current = null
    if (!was || !read || (e.target as HTMLElement).closest('a, button')) return
    const dx = e.clientX - was.x
    const dy = e.clientY - was.y
    if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy)) return read.turn(dx < 0 ? 1 : -1)
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8 || e.timeStamp - was.t > 500) return
    const box = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - box.left) / box.width
    if (x > 0.66) read.turn(1)
    else if (x < 0.34) read.turn(-1)
  }
  if (!read)
    return (
      <Screen title="Library" tone="dark" leading={<BackButton label="Library" />}>
        <p className="bkp-none">That book is not in the Library.</p>
      </Screen>
    )
  // (and one that is for members is not read by a visitor who came by its address: they are told so, and it
  // is there once they are logged in)
  if (cost.state === 'locked')
    return (
      <Screen title={read.edition.title} tone="dark" leading={<BackButton label="Library" />}>
        <p className="bkp-none">{POINTS && !cost.members ? `${read.edition.title} is unlocked with ${cost.points} points, in the Library.` : `Log in to read “${read.edition.title}”.`}</p>
      </Screen>
    )
  const chapters = read.edition.leaves.filter((leaf) => leaf.kind === 'chapter')
  return (
    <Screen
      title={read.edition.title}
      tone="dark"
      fixed
      className="bkp-reader"
      leading={<BackButton label="Library" />}
      trailing={
        <GlassGroup label="Reading">
          {chapters.length > 1 && (
            <Menu label="Contents" part items={chapters.map((leaf) => ({ label: leaf.kind === 'chapter' ? leaf.title : '', onSelect: () => leaf.kind === 'chapter' && read.goTo(leaf.id) }))}>
              <List size={21} strokeWidth={2} aria-hidden />
            </Menu>
          )}
          <GroupButton label={`Text size: ${['small', 'medium', 'large'][read.size]}. Change it`} onClick={read.resize}>
            <span className="bkp-aa" aria-hidden>
              <small>A</small>A
            </span>
          </GroupButton>
        </GlassGroup>
      }
    >
      <div
        className="bkp-pages"
        onPointerDown={down}
        onPointerUp={up}
        onPointerCancel={() => (from.current = null)}
        // (with a keyboard: the arrows, Page Up and Down and Space turn the pages, as they do on the desk)
        onKeyDown={(e) => {
          if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('a, button')) return
          if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) e.preventDefault(), read.turn(1)
          else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) e.preventDefault(), read.turn(-1)
        }}
      >
        <ReaderPages reading={read} onBack={pop} />
      </div>
    </Screen>
  )
}

export function BooksApp() {
  const { active } = useApp()
  useEffect(() => {
    if (active) wantShop()
  }, [active])
  return (
    <>
      <NavStack>{(view) => (view?.startsWith(BOOK) ? <ProductPage id={view.slice(BOOK.length)} back="Book Store" /> : view?.startsWith(READ) ? <Reader of={view.slice(READ.length)} /> : <Shelves />)}</NavStack>
      <StoreSheets />
    </>
  )
}

