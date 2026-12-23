import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { fmtPoints, onShelf, pieces, POINTS, soldOut, waysOf, wayOf, type Product } from '../shared/rules'
import { shelfFirst, type Tailored } from '../shared/views'
import { CARD, DEMO, server, shopOf, type Backend, type Placed, type Shop, type StoreAnswer } from './backend'
import { PointsMark, Wordmark } from './brand'
import { demo, demoAddPoints, demoPick, demoReset, demoScene, demoSetScene, demoSignIn, PEOPLE, SCENES } from './demo'
import { DESK, FACE_LOOK, PER, PLAY, type Dress, type Face, type StoreInWindow } from './desk'
import { Lock, NoCloud } from './icons'
import { faceOf } from './pictures'
import { DeskCart } from './Cart'
import { Picture, ProductView, type Go } from './Product'
import { Slideshow } from './Slideshow'
import { linkTo, NAMES, ownTab, ROOM, SHELF, SOLO, tint, titleOf } from './room'
import { PlayingWall, Wall } from './Wall'
import { Mosaic } from './Mosaic'
import { Visiting } from './visiting'
import { shelfBadge } from './words'
import { YoursView } from './Yours'

// The store. Two sections under one bar: the store itself (a display of everything in it, pictures first,
// and a screen for each product) and My VIP (the address still says ?s=yours, as links already sent do).
// Updates are not shown here any more: Shrug has them elsewhere. (The server still answers with them, for
// whatever reads them.) The card (the site's front page) is where a member signs in; these pages show what
// the server says is theirs, and ask it for everything they do. A visitor, who has not signed in, is shown
// the store all the same: what is for everyone, at its price, with the way to sign in where a member's
// balance would be. (With points off, shared/rules.ts, a member has no balance in the bar: My VIP is the tab
// beside Store, and nothing stands where the balance was.)
//
// As a window of the desktop (desk.ts) the same pages are drawn without their bar, which the window draws
// as its own, and Log In is the desk's.

const backend: Backend = DEMO ? demo : server

/** Whether this way of a thing can be bought now, as Own's Catalog asks: sold, not sold out, not only kept or
 * asked for, at a price they may see, and not a piece of a collection that is not for sale (Product.tsx). */
export const buysNow = (product: Product): boolean => wayOf(product) === 'buy' && product.status !== 'Pre-order' && !soldOut(product) && !product.priceHidden && !!product.points && !product.collection

/** Own's Catalog opens a thing's pictures as a slideshow (Slideshow.tsx), at an address of its own: the thing's id
 * after this, where a thing's page has its id alone (`?p=show-art-2`; on the desk `?open=artstore&at=show-art-2`). */
export const SHOW = 'show-'
/** Where Catalog was scrolled to when a slideshow was opened from it: back from the slideshow it is there again. */
let catalogTop = 0

/** Draws these pages light or dark, as the window they are in asks (desk.ts, Dress): dark is as they were
 * drawn; light is app.css's `html[data-look='light']`. */
const lookAs = (look: Dress['look']) => {
  if (look === 'light') document.documentElement.setAttribute('data-look', 'light')
  else document.documentElement.removeAttribute('data-look')
}

/** (the cart, `?s=cart`, is a section of its own: Cart.tsx. On the desk it is in .VIP's window, `?k=yours&s=cart`) */
type Section = 'store' | 'yours' | 'cart'
interface Place {
  section: Section
  /** The product on screen, in the store. */
  product: string | null
  /** Its page opens on the way it is sold that this product is, and not where a piece's page begins, at VIP: it was
   * come to by View, from a slideshow (Slideshow.tsx; Dom, 8 Dec: "the product page with acrylic auto selected").
   * It is not in the address: a page opened by its address begins where it always did. */
  onWay?: boolean
}

/** Where an address says the page is: /store/?p=<id> is a product, and ?s=yours is My VIP. (An old link to ?s=updates lands on the store.) */
function placeOf(search: string): Place {
  const asked = new URLSearchParams(search)
  const section = asked.get('s')
  if (section === 'cart') return { section: 'cart', product: null }
  return { section: ROOM === 'yours' || (section === 'yours' && !ROOM) ? 'yours' : 'store', product: asked.get('p') }
}
/** (a window's address keeps which window it is) */
const addressOf = (place: Place) => {
  const said = [ROOM ? `k=${ROOM}` : '', (place.section !== 'store' && !ROOM) || place.section === 'cart' ? `s=${place.section}` : '', place.section === 'store' && place.product ? `p=${encodeURIComponent(place.product)}` : '', SOLO ? `solo=${encodeURIComponent(SOLO)}` : ''].filter(Boolean).join('&')
  return said ? `?${said}` : './'
}

/** A phone's layout, under 740px across. */
function usePhone() {
  const [phone, setPhone] = useState(() => window.matchMedia('(max-width: 739px)').matches)
  useEffect(() => {
    const query = window.matchMedia('(max-width: 739px)')
    const told = () => setPhone(query.matches)
    query.addEventListener('change', told)
    return () => query.removeEventListener('change', told)
  }, [])
  return phone
}

/** A number that counts to where it is going, as the balance does when something is bought. */
function useCount(to: number) {
  const [shown, setShown] = useState(to)
  const from = useRef(to)
  useEffect(() => {
    const start = from.current
    from.current = to
    if (start === to || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(to)
    const began = performance.now()
    let frame = 0
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / 600)
      setShown(Math.round(start + (to - start) * (1 - Math.pow(1 - t, 3))))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [to])
  return shown
}

/** The balance at the right of the bar: the points mark, and their points. It goes to My VIP (where their card is, and the way to it). */
function Wallet({ shop, spent, onOpen }: { shop: Shop; spent: number; onOpen: () => void }) {
  const me = shop.member
  const points = useCount(me.points)
  return (
    <a className="ui-wallet" href="?s=yours" aria-label={`Your balance: ${fmtPoints(me.points)} points, in .VIP`} onClick={(e) => (e.preventDefault(), onOpen())}>
      <span className="pts-n">
        <PointsMark size={16} />
        {fmtPoints(points)}
      </span>
      {spent > 0 && <span className="ui-delta">&minus;{fmtPoints(spent)}</span>}
    </a>
  )
}

/** Where a member signs in: the card's page, asked to go straight to signing in and then back to the store. */
const SIGN_IN = `${CARD}?signin=store`

/** Where a member's balance would be, for a visitor: the way to sign in. */
const SignIn = () => (
  <a className="ui-btn sec sm" href={SIGN_IN}>
    Sign in
  </a>
)

function Sections({ at, go }: { at: Section; go: (section: Section) => void }) {
  const link = (section: Section, label: string) => (
    <a href={addressOf({ section, product: null })} aria-current={at === section ? 'page' : undefined} onClick={(e) => (e.preventDefault(), go(section))}>
      {label}
    </a>
  )
  return (
    <nav className="ui-seg" aria-label="Sections">
      {link('store', 'Store')}
      {link('yours', '.VIP')}
    </nav>
  )
}

/** Own's grids, at the zoom its window's bar is set to (Dom, 8 Dec: "Add a Zoom in/out volume bar in Own app on the top
 * right…"; desk.ts, PER): how many stand on a row, `--per`, which Cinematic's rows follow smoothly (each row's
 * height is what would stand that many pieces of the shelf's middling shape along it: `--mean`, app.css), and
 * the whole number nearest it, `--cols`, Catalog's columns. */
const zoomed = (per: number, products: Product[]) => {
  const shapes = products.map((product) => faceOf(product)?.aspect ?? 0.8)
  const mean = shapes.length ? shapes.reduce((a, b) => a + b, 0) / shapes.length : 1
  return { ['--per' as string]: per.toFixed(3), ['--cols' as string]: String(Math.max(1, Math.round(per))), ['--mean' as string]: mean.toFixed(3) }
}

/** The display: everything in the store, pictures first. Nothing is bought from here; each is a way in to its own screen. */
function Display({ shop, phone, open, show, face = 'cinematic', per = PER.first }: { shop: Shop; phone: boolean; open: (id: string) => void; /** Opens a thing's slideshow (Own's Catalog). */ show?: (id: string) => void; /** Which face of Own's front (desk.ts, FACES): asked for by its window. */ face?: Face; /** How many on a row, as the zoom in the window's bar is set (desk.ts, Dress). */ per?: number }) {
  // (an art piece is sold two ways, each a product: the display shows it once, and its page is where the way is chosen)
  const all = pieces(shop.products)
  // Own's front has three faces, chosen in its window's bar (Dom, 1 Dec, late: "Cinematic shows the products as
  // they are now without titles. Gallery shows them as framed art on a wall. Catalog shows just the products that
  // are in-stock and available to buy with the titles"). In a window of the desk; a phone's shelf is as it was
  const faced = SHELF === 'art' && !phone && !!DESK
  const catalog = faced && face === 'catalog'
  // (Catalog: only what can be bought now, each piece by any way it is sold: nothing sold out, nothing kept for
  // later or only asked for, nothing whose price is not theirs to see, and nothing that is not sold at all)
  const products = catalog ? all.filter((product) => waysOf(shop.products, product).some(buysNow)) : all
  // (back from a slideshow, Catalog is scrolled to where it was)
  const shelf = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (!catalog || !shelf.current) return
    shelf.current.scrollTop = catalogTop
    catalogTop = 0
  }, [catalog])
  if (faced && face === 'gallery' && products.length) return <Wall products={products} open={open} />
  if (catalog && !products.length)
    return (
      <main className="ui-door">
        <h1 className="sr">Own: Catalog</h1>
        <h2 className="t-h2">Nothing to buy just now</h2>
        <p className="t-words">New pieces land here first.</p>
      </main>
    )
  if (!products.length)
    return DESK ? (
      <main className="ui-door">
        <h2 className="t-h2">Nothing here yet</h2>
        <p className="t-words">New pieces land here first. We’ll email you when one does.</p>
      </main>
    ) : (
      <main className={phone ? 'up-body' : 'ui-display'}>
        <div className="ui-gate">
          <h2 className="t-h2">Nothing in the store just now.</h2>
          <p className="t-words">We’ll email you when something new arrives.</p>
        </div>
      </main>
    )
  // ArtStore's display is the art itself: each piece's artwork, flat and whole, in a tile of its own shape, the
  // tiles of a row made the same height (Dom, 30 Nov: "Use full image on the view all ArtStore page. No
  // renders out there"). Nothing of a piece is cut off, and nothing is left round it. A piece with no artwork
  // yet has an upright tile, as everything had
  const art = SHELF === 'art'
  // …and nothing is written under them (Dom, 1 Dec, evening: "Remove names from front page of Art store"): Own's
  // front is the six artworks, and the room their names took is the pictures'. Each is still named to a screen
  // reader, with how it stands where a badge on it says so. A phone's shelf keeps the names, and so does the
  // whole store's page, where a piece is among books and chairs
  // (Catalog has them with their titles under them, in a grid of tiles of one shape, its name and nothing else
  // beneath it, no price, by Dom's rule of 27 Nov that a price is seen once a thing is opened. Since 2 Dec each
  // picture fills its tile edge to edge, "full screen within their frame", and a press opens the thing's pictures
  // as a slideshow, where it can be owned, and not its page: Dom, "Clicking on them brings up full screen preview
  // images of the product inside the app". Its page is still reached from Cinematic and Gallery)
  const bare = art && !phone && !catalog
  /** A thing's tile: a way in to its page (or, in Catalog, to its slideshow). */
  const tile = (product: Product, n: number) => {
    const badge = shelfBadge(shop.products, product, shop.orders)
    return (
      // (the link carries where it lands in a tab of its own, which in a window of the desk is the desk: room.ts)
      <a className="ui-prod" href={linkTo({ view: 'product', id: catalog && show ? SHOW + product.id : product.id })} aria-label={bare ? [titleOf(product), badge?.text].filter(Boolean).join(', ') : undefined} onClick={(e) => ownTab(e) || (e.preventDefault(), catalog && show ? ((catalogTop = shelf.current?.scrollTop ?? 0), show(product.id)) : open(product.id))}>
        <span className="ui-prod-pic">
          {/* (the first of them are on the screen as the window opens: fetched at once, the first row ahead of the rest) */}
          <Picture product={product} size={phone ? 26 : 44} tile first={n < 3 ? 'row' : n < 9 ? 'screen' : undefined} />
          {badge && <span className={`ui-badge${badge.tone ? ` ${badge.tone}` : ''}`}>{badge.text}</span>}
        </span>
        {/* (its name, and no price: a price is on a thing's own page, once it is opened. Dom, 27 Nov) */}
        {!bare && (
          <span className="ui-prod-cap">
            <span>
              <b>{titleOf(product)}</b>
            </span>
          </span>
        )}
      </a>
    )
  }
  const list =
    faced && bare ? (
      // (Cinematic, in a window of the desk: its pieces laid out and moved by Mosaic.tsx, so its zoom glides. Dom, 9 Dec)
      <Mosaic ids={products.map((product) => product.id)} shapes={products.map((product) => faceOf(product)?.aspect ?? 0.8)} per={per} tile={(n) => tile(products[n]!, n)} />
    ) : (
      <ol className={`ui-shop${art && !catalog ? ' art' : ''}${bare ? ' bare' : ''}${catalog ? ' catalog' : ''}`} style={faced ? zoomed(per, products) : undefined}>
        {products.map((product, n) => {
          const shape = art ? (faceOf(product)?.aspect ?? 0.8) : null
          return (
            <li key={product.id} className={product.kind === 'Art' ? 'is-art' : undefined} style={shape ? { ['--a' as string]: shape.toFixed(3) } : undefined}>
              {tile(product, n)}
            </li>
          )
        })}
      </ol>
    )
  // The bar says where this is (Shrug VIP Store): the page itself goes straight to what is in it
  return phone ? (
    <main className="up-body" style={{ paddingBottom: 28 }}>
      <h1 className="sr">{SHELF ? NAMES[SHELF] : 'Shrug VIP Store'}</h1>
      {list}
    </main>
  ) : (
    <main ref={shelf} className="ui-display">
      <h1 className="sr">{SHELF ? NAMES[SHELF] : 'Shrug VIP Store'}</h1>
      {list}
    </main>
  )
}

/** The demo's own controls: who is looking, more points, and the states that cannot otherwise be got to. Never in the real store. */
function DemoTab({ signedIn, onChange }: { signedIn: boolean; onChange: () => void }) {
  const [pick, setPick] = useState(demoPick())
  const [scene, setScene] = useState(demoScene())
  return (
    <details className="demo">
      <summary>Demo</summary>
      <div className="demo__box" role="group" aria-label="Demo controls">
        <span>Nothing is sent, and no money moves.</span>
        <label>
          Viewing as
          <select
            value={signedIn ? pick : ''}
            onChange={(e) => {
              if (!e.target.value) return
              setPick(e.target.value)
              demoSignIn(e.target.value)
              onChange()
            }}
          >
            {!signedIn && <option value="">Choose…</option>}
            {Object.entries(PEOPLE).map(([key, person]) => (
              <option key={key} value={key}>
                {person.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Show
          <select value={scene} onChange={(e) => (setScene(e.target.value), demoSetScene(e.target.value), onChange())}>
            {Object.entries(SCENES).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div>
          {/* (with points off there are none to add) */}
          {POINTS && (
            <button type="button" disabled={!signedIn} onClick={() => (demoAddPoints(5000), onChange())}>
              +5,000 points
            </button>
          )}
          <button type="button" onClick={() => (demoReset(), setScene('normal'), onChange())}>
            Start again
          </button>
        </div>
        <button type="button" onClick={(e) => (e.currentTarget.closest('details')!.open = false)}>
          Close
        </button>
      </div>
    </details>
  )
}

/** The shapes of the tiles Own's front waits in: the measure of an upright piece, a wide one and the ones
 * between, in rows as the pieces themselves stand (`Display`, .ui-shop.art). They are nobody's: the pieces, when
 * they come, have their own. */
const WAITS = [0.9, 0.8, 1.78, 0.86, 1.64, 0.98]

/** A window of the desk while the store has not answered, where the desk had nothing of it to begin from (`hadOf`:
 * the site has only just been opened, or the store did not answer the desk). Own's front waits in its own layout:
 * the tiles its pieces will be in, empty, on the window's ground, so that nothing moves when they arrive. Any other
 * page (a thing's own, .VIP's, the cart) waits with the one quiet spinner, in the middle, and only once the wait is
 * long enough to be one. Dom, 8 Dec: "Improve loading time and loading state for Own app". */
function Waiting({ front, face, per = PER.first }: { front: boolean; face?: Face; per?: number }) {
  if (front && SHELF === 'art' && face !== 'gallery')
    return (
      <main className="ui-display ui-waits" aria-busy="true" aria-label={`Opening ${NAMES.art}`}>
        <ol className={`ui-shop ${face === 'catalog' ? 'catalog' : 'art bare'}`} data-one={(face !== 'catalog' && per < 1.5) || undefined} style={{ ['--per' as string]: per.toFixed(3), ['--cols' as string]: String(Math.max(1, Math.round(per))), ['--mean' as string]: '1.160' }} aria-hidden>
          {WAITS.map((shape, n) => (
            <li key={n} className="is-art" style={{ ['--a' as string]: shape.toFixed(3) }}>
              <span className="ui-waits-tile">
                <span className="ui-prod-pic" />
              </span>
            </li>
          ))}
        </ol>
      </main>
    )
  return (
    <main className="ui-waiting ui-waits" aria-busy="true" aria-label={`Opening ${ROOM ? NAMES[ROOM] : 'the store'}`}>
      <span className="ui-wait" aria-hidden />
    </main>
  )
}

/** What the desk already has of the store, for whoever is looking (desk.ts, `had`): in a window of the desk these
 * pages are first drawn from it, with no wait, and ask the store again themselves as they always did, so that
 * what is drawn is what the store says now as soon as it has said it. A copy of it: it is the desk's own. Dom,
 * 8 Dec: "Improve loading time and loading state for Own app". */
function hadOf(): StoreAnswer | null {
  try {
    const had = ROOM ? DESK?.had?.() : null
    return had && (had.status === 'member' || had.status === 'visitor') && Array.isArray(had.products) ? (JSON.parse(JSON.stringify(had)) as StoreAnswer) : null
  } catch {
    return null
  }
}

export function App() {
  const phone = usePhone()
  const [answer, setAnswer] = useState<StoreAnswer | { status: 'loading' } | { status: 'down' }>(() => hadOf() ?? { status: 'loading' })
  const [place, setPlace] = useState<Place>(() => placeOf(window.location.search))
  /** How the window these pages are in asks them to be dressed (desk.ts): asked as they are first drawn, so that
   * they come light where the window is, and told again whenever it changes. */
  const [dress, setDress] = useState<Dress>(() => (ROOM && DESK?.dressOf?.(ROOM, SOLO ?? undefined)) || {})
  /** Points spent this visit, shown beside the balance. */
  const [spent, setSpent] = useState(0)
  /** What the desk says is put first for whoever is looking (desk.ts, `tailored`): asked as the pages are first
   * drawn, and told again whenever it changes. */
  const [told, setTold] = useState<Tailored | null>(() => DESK?.tailored?.() ?? null)

  const load = useCallback(async () => {
    const got = await backend.store()
    setAnswer('error' in got ? { status: 'down' } : got)
  }, [])
  useEffect(() => {
    load()
    // Back from the card, or from another tab: the balance may have moved
    const again = () => document.visibilityState === 'visible' && load()
    const back = () => setPlace(placeOf(window.location.search))
    document.addEventListener('visibilitychange', again)
    window.addEventListener('pageshow', again)
    window.addEventListener('popstate', back)
    return () => {
      document.removeEventListener('visibilitychange', again)
      window.removeEventListener('pageshow', again)
      window.removeEventListener('popstate', back)
    }
  }, [load])

  const move = (next: Place) => {
    // In a window of the desk the browser's history is the desk's: the address follows, and nothing is added to it
    if (addressOf(next) !== addressOf(place)) window.history[DESK ? 'replaceState' : 'pushState'](null, '', addressOf(next))
    setPlace(next)
    window.scrollTo(0, 0)
  }
  // The desk is told where the store is (its bar shows it: below, once it is known what is on the screen), and
  // is left the two things it asks: to go somewhere, and to ask the server again when whoever is logged in has changed
  const mover = useRef(move)
  mover.current = move
  /** Gallery's play put away (Wall.tsx, `PlayingWall`): back to Gallery. */
  const stopPlaying = useCallback(() => mover.current({ section: 'store', product: null }), [])
  useEffect(() => {
    if (!DESK) return
    const here = window as Window & { shrugStore?: StoreInWindow }
    here.shrugStore = { go: (to) => mover.current({ section: ROOM === 'yours' || (to.section === 'yours' && !ROOM) ? 'yours' : 'store', product: to.product }), reload: load, tint, dress: setDress, tailor: setTold }
    // (and asked once more now that the desk can tell it: what is put first may have come while these pages were being drawn)
    setTold(DESK.tailored?.() ?? null)
    return () => {
      delete here.shrugStore
    }
  }, [load])
  const go: Go = (to) => {
    // From a store's window, My VIP is another window; from My VIP's, the store is (the desk opens it)
    if (DESK && ROOM && ROOM !== 'yours' && to.view === 'yours') return DESK.open('yours')
    if (to.view === 'cart') return DESK?.cart ? DESK.cart() : move({ section: 'cart', product: null })
    if (DESK && ROOM === 'yours' && to.view !== 'yours') return DESK.open('art')
    move(to.view === 'product' ? { section: 'store', product: to.id } : { section: to.view === 'yours' ? 'yours' : 'store', product: null })
  }
  const signout = async () => {
    await backend.signout()
    // In a window, who is logged in is the desk's to say: it is told, and asks these pages to look again
    if (DESK) return DESK.changed()
    window.location.assign(CARD)
  }
  const placed = (done: Placed) => {
    setSpent((n) => n + done.order.points)
    load()
    DESK?.changed()
  }

  const visiting = answer.status === 'visitor'
  // Logged out: whatever was on a product's screen (a receipt, a checkout begun) was theirs, and goes with them
  const wasIn = useRef(false)
  const [outs, setOuts] = useState(0)
  useEffect(() => {
    if (answer.status === 'visitor' && wasIn.current) setOuts((n) => n + 1)
    if (answer.status === 'member' || answer.status === 'visitor') wasIn.current = answer.status === 'member'
  }, [answer.status])
  const all = answer.status === 'member' ? answer : answer.status === 'visitor' ? shopOf(answer) : null
  // What this window sells: its own shelf of what they are shown, with what is tailored to them first (shared/
  // views.ts, `shelfFirst`: the order their company's whitelist entry sets. Dom, 23 Dec: "Apply in stores"). In a
  // window of the desk it is the desk that says what that is; on a site of its own, the store's answer. (My VIP is
  // drawn from everything: an order is of whatever it was, from whichever store)
  const view = DESK ? told : answer.status === 'member' || answer.status === 'visitor' ? (answer.view ?? null) : null
  const shop = all && { ...all, products: shelfFirst(onShelf(all.products, SHELF), view) }
  const product = shop && place.section === 'store' ? (shop.products.find((p) => p.id === place.product) ?? null) : null
  // (a slideshow of Own's Catalog: the way of the piece that can be bought now, whose pictures and price it shows)
  const showId = place.section === 'store' && place.product?.startsWith(SHOW) ? place.product.slice(SHOW.length) : null
  const showPiece = shop && showId ? (shop.products.find((p) => p.id === showId) ?? null) : null
  const shown = shop && showPiece ? (waysOf(shop.products, showPiece).find(buysNow) ?? showPiece) : null
  // (told where the store is: the thing on its screen, or its front. Until the shelf has arrived that is what
  // the address names; once it has, it is what is really there, so that an address that names a thing this
  // shelf does not have, one since taken out of the store, is the front to the window too, and not a thing)
  // (Gallery's play: the wall itself, full screen, going by on its own. Wall.tsx, `PlayingWall`)
  const playing = place.section === 'store' && place.product === PLAY && SHELF === 'art' && !!DESK && !phone
  const showing = !shop ? place.product : (product?.id ?? (shown && showPiece ? SHOW + showPiece.id : playing ? PLAY : null))
  useEffect(() => {
    if (ROOM && place.section !== 'cart') DESK?.at({ section: place.section, product: showing }, ROOM, SOLO ?? undefined)
  }, [place.section, showing])
  // The ground these pages are drawn on: as the window asks (the desk's appearance), but on Own's front each face
  // has its own, whatever that is (desk.ts, FACE_LOOK: Cinematic and Catalog dark, Gallery white; a slideshow and
  // Gallery's play are the face they were opened from). Set before the page is painted, so nothing shows in the
  // other look first
  const onFront = place.section === 'store' && (!place.product || place.product.startsWith(SHOW) || place.product === PLAY)
  const look = SHELF === 'art' && DESK && !phone && onFront ? FACE_LOOK[dress.face ?? 'cinematic'] : dress.look
  useLayoutEffect(() => lookAs(look), [look])
  const storeName = SHELF ? NAMES[SHELF] : 'Store'
  useEffect(() => {
    const names: Record<Section, string> = { store: product ? titleOf(product) : shown ? titleOf(shown) : storeName, yours: '.VIP', cart: 'Cart' }
    document.title = `${names[place.section]} · Shrug VIP`
  }, [place.section, product, shown, storeName])

  let body: JSX.Element
  /** What a visitor is told where only a member's things are: My VIP. */
  const door = (
    <div className="ui-gate">
      <span className="ui-thumb lg">
        <Lock />
      </span>
      <h2 className="t-h2">Sign in to come in.</h2>
      <p className="t-words">This part is for members.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 6 }}>
        <a className="ui-btn fit" href={SIGN_IN}>
          Sign in
        </a>
      </div>
    </div>
  )
  if (all && place.section === 'cart') {
    // The cart (Cart.tsx): everything in it, from whichever store, for whoever is or is not logged in (a visitor
    // pays too: the payment makes their account). Its one button after paying is .VIP, viewing as who paid
    body = <DeskCart shop={all} visiting={visiting} backend={backend} onPlaced={placed} onVip={() => move({ section: 'yours', product: null })} />
  } else if (shop && visiting && place.section !== 'store') {
    body = DESK ? (
      // In a window: My VIP is a door to the desk's Log In
      <main className="ui-door">
        <h1 className="sr">.VIP</h1>
        <Lock />
        <h2 className="t-h2">Log in to see .VIP</h2>
        <button type="button" className="ui-btn fit" onClick={() => DESK!.logIn('store')}>
          Log In
        </button>
      </main>
    ) : (
      <main className={phone ? 'up-body' : 'ui-display'}>
        <h1 className="sr">.VIP</h1>
        {door}
      </main>
    )
  } else if (shop) {
    body =
      place.section === 'yours' ? (
        <YoursView shop={all!} phone={phone} backend={backend} onChange={load} onSignOut={signout} />
      ) : product ? (
        // (made afresh for each thing, but not for the other way an art piece is sold: its page is turned to that by its slider, and keeps where the slider is)
        <ProductView key={`${waysOf(shop.products, product)[0]?.id ?? product.id}:${outs}`} shop={shop} visiting={visiting} product={product} onWay={place.onWay} phone={phone} backend={backend} go={go} onPlaced={placed} />
      ) : playing ? (
        <PlayingWall products={pieces(shop.products)} onStop={stopPlaying} />
      ) : shown ? (
        // (View: the thing's own page, on the way this slideshow is of)
        <Slideshow key={shown.id} product={shown} ways={waysOf(shop.products, shown)} onView={() => move({ section: 'store', product: shown.id, onWay: true })} onClose={() => move({ section: 'store', product: null })} />
      ) : (
        <Display shop={shop} phone={phone} face={dress.face} per={dress.per} open={(id) => go({ view: 'product', id })} show={(id) => move({ section: 'store', product: SHOW + id })} />
      )
  } else {
    const gate =
      answer.status === 'loading' ? (
        <div className="ui-gate" aria-busy="true" aria-label="Opening the store">
          <div style={{ alignSelf: 'stretch', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ height: 120, borderRadius: 16, background: 'var(--surface)' }} />
            <div style={{ height: 18, width: '60%', borderRadius: 6, background: 'var(--surface)' }} />
            <div style={{ height: 18, width: '40%', borderRadius: 6, background: 'var(--surface)' }} />
          </div>
        </div>
      ) : answer.status === 'down' && DESK ? (
        <main className="ui-door">
          <NoCloud />
          <h2 className="t-h2">The store isn’t answering</h2>
          <p className="t-words">Nothing was charged. Check your connection and try again.</p>
          <button type="button" className="ui-btn fit" onClick={() => (setAnswer({ status: 'loading' }), load())}>
            Try Again
          </button>
        </main>
      ) : answer.status === 'down' ? (
        <div className="ui-gate">
          <span className="ui-thumb lg">
            <NoCloud />
          </span>
          <h2 className="t-h2">The store didn’t answer.</h2>
          <div style={{ paddingTop: 6 }}>
            <button type="button" className="ui-btn fit" onClick={() => (setAnswer({ status: 'loading' }), load())}>
              Try again
            </button>
          </div>
        </div>
      ) : (
        door
      )
    body =
      answer.status === 'loading' && DESK && !phone ? (
        // (in a window of the desk: the window's own layout, waiting)
        <Waiting front={place.section === 'store' && !place.product} face={dress.face} per={dress.per} />
      ) : (
        <main className={phone ? 'up-body' : 'ui-display'}>
          <h1 className="sr">Shrug VIP: the store</h1>
          {gate}
        </main>
      )
  }

  const mark = (
    <a className="ui-mark" href="./" onClick={(e) => (e.preventDefault(), move({ section: 'store', product: null }))}>
      <Wordmark lockup="store" height={phone ? 12 : 14} />
    </a>
  )
  // A product is one screen and does not scroll; everything else on a phone is a page, as long as it is
  const oneScreen = !!shop && !!product
  // In a window of the desk: the pages alone, sized to the window. The bar is the window's own. (In an app of
  // the phone's they are framed too, and as narrow as a phone: they are the phone's pages then, below, with
  // no bar of their own, since the app's bar is the phone's)
  if (DESK && !phone)
    return (
      <Visiting.Provider value={visiting}>
        <div className="win">
          <div className="ui">{body}</div>
        </div>
      </Visiting.Provider>
    )
  return (
    <Visiting.Provider value={visiting}>
      {phone ? (
        <div className={`up${oneScreen ? ' fix' : ''}${DESK ? ' framed' : ''}`}>
          {!DESK && (
            <header className="up-top">
              {mark}
              {shop && (visiting ? <SignIn /> : POINTS && <Wallet shop={shop} spent={spent} onOpen={() => move({ section: 'yours', product: null })} />)}
            </header>
          )}
          {!DESK && shop && (
            <div className="up-tabs">
              <Sections at={place.section === 'cart' ? 'store' : place.section} go={(section) => move({ section, product: null })} />
            </div>
          )}
          {body}
        </div>
      ) : (
        <div className="ui">
          <header className="ui-top">
            {mark}
            {shop ? <Sections at={place.section === 'cart' ? 'store' : place.section} go={(section) => move({ section, product: null })} /> : <span />}
            {shop ? visiting ? <SignIn /> : POINTS ? <Wallet shop={shop} spent={spent} onOpen={() => move({ section: 'yours', product: null })} /> : <span /> : <span />}
          </header>
          {body}
        </div>
      )}
      {DEMO && !DESK && <DemoTab signedIn={!!shop && !visiting} onChange={load} />}
    </Visiting.Provider>
  )
}
