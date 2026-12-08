import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, ChevronDown, Lock, Settings, ShoppingBag } from 'lucide-react'
import { fmtCents, notOurs, onShelf, pieceOf, pieces, POINTS, soldOut, wayOf, type Order, type Price, type Product } from '../../store/shared/rules'
import { colorOfChair } from '../../store/shared/colors'
import { arriving, catalogOf, faceOf, shotsOf } from '../../store/src/pictures'
import { ownedAny, shelfBadge, shipsWhen } from '../../store/src/words'
import { companyOf } from '../data/company-wallpapers'
import { ESSAYS, type Essay } from '../data/essays'
import { paintIdOf } from '../data/workspace'
import { knownFace } from '../data/known-faces'
import { Window } from '../kit/window'
import { account, ACCOUNT_DEMO, askLogIn, logIn } from '../os/account'
import { caretAtEnd } from '../os/Account'
import { APPS } from '../os/apps'
import { formatter } from '../os/dates'
import { CARD_PAGE, CART_PAGE, doors, knock, SETTINGS_PAGE, shows, useDoor, type Door } from '../os/doors'
import { prefersReducedMotion } from '../os/dom'
import { focusFirst, focusLost } from '../os/focus'
import { askAgain, forget, forWhom, giveAddress, lookAs, wellFormed } from '../os/forwhom'
import { Face } from '../os/Face'
import { AppIcon } from '../os/icons'
import { launchApp } from '../os/launch'
import { lens, shop, ShopSource, usePrices, useSettled, useShelf, useTailored, wantShop } from '../os/shop'
import { useStore } from '../os/store'
import { theme } from '../os/theme'
import { activeApp, wm } from '../os/wm'
import { readEssay } from '../os/essay-paper'
import { addressOf, CARD, StoreBack, StoreFrame, StoreParts, type FrameHandle } from './storefront'
import { useThen } from '../os/era'
import { EraShop } from './EraShop'
import { useCart } from '../../store/src/cart'
import '../styles/desk/myvip.css'

// My VIP: a store of everything sold and read in ShrugOS, picked for whoever is looking (Dom, 1 Dec: "My VIP
// becomes an app that gives a personalised browsing experience for all products sold within the ShrugOS. First
// step is enter your email in a classic apple way, and then the Read / Write / Own are more like toggles at the
// top of the screen that change the contents of My VIP, so My VIP becomes a morphing store of products that are
// curated to you. (Ie: Read Books, Write Essays, Own Products). Special pricing that's attached to the domain.
// Some of these are going to be locked behind the log-in flow. Put a settings cog top right inside My VIP for
// the existing page").
//
// The one rule over all of it (Dom, 2 Dec): "Never let them view this experience without an email." Someone
// logged in is their own address. Someone not logged in gives one (it is still NOT a log-in: os/forwhom.ts) or
// does not get in: there is no visitor's view of .VIP ("Not Now" and "View as a visitor" are gone).
//
// Its window has four faces.
//
// One quiet pane, for someone not logged in who has given no address, after the "Get Started" step Dom pointed
// to (Family's: "Organised like this: VIP Logo (Word Logo from App Icon) / Title: Enter your email / Email in box
// styled like this… Simple outline when completing… Continue pops up once entered… Sizing/etc should all
// match"): over it the three apps .VIP brings together, Read, Write and Own, each opening that app in a window
// of its own ("Read/Write/Own should open those apps in a separate app if they haven't added their email yet");
// then "Welcome to .VIP", "Enter your email to get started." (9 Dec: no logo over them), one soft field, and
// Continue once there is an address.
//
// The store, with Read, Write and Own in the middle of its bar as one control of three parts, which changes
// what the window holds. Read is the books, Shrug's own and the ones it loves (Dom, 3 Dec: no Library), shown as Read's
// Home shows its books; Own is the art, shown as Own's Cinematic front shows it: the pictures alone, large,
// with nothing written on them or under them, each named to a screen reader (Dom, 2 Dec: "This page should be
// displayed like 'home' in books. 'Cinematic' style… Same for this"). Write is the essays (data/essays.ts), each
// opening Write on itself (Write itself is not offered there: Dom, 3 Dec, "Remove the 'Open Write' button from inside
// Write inside VIP"). At the bar's right end "Viewing as" says who it is picked for, and is
// pressed to give another (ViewingAs, below). The head that said "Picked for" over the shelves is gone (Dom, 2
// Dec: "Remove this entire section"). What is picked is what is honestly known: what they own comes last; a
// thing that needs them to log in keeps its lock on its picture, and lets Log In down. What a thing costs them,
// and what that price is called, is the store's one rule (store/shared/rules.ts, `priceFor`).
//
// Tailored (Dom, 8 Dec: "@anduril addresses would see Anduril products first"; 9 Dec: "specific views in the VIP
// app … for the whitelisted domains … chairs that match the brand colours, artwork that's relevant to the
// team/members/company, and the same for books both ours and external"). Where whoever it is picked for is at a
// whitelisted domain (or is a whitelisted address) whose view puts anything first, the store says which things
// (store/shared/views.ts, `tailor`; os/shop.ts, `useTailored`), and they come first: in Read, the books that have
// to do with the company, before the rest; in Own, the chairs nearest its brand colours, each opening WS on that
// chair, and then the art that has to do with it, before the rest. Nothing is headed (the head that said "Picked
// for" is still gone) and nothing is taken away: what is tailored is first, and named so to a screen reader.
//
// A thing's own page, inside the window (Dom, 2 Dec: "Users should be able to view products on the details page
// + checkout within My VIP rather than being taken outside the experience into another app"): the same page
// Read or Own shows, the store's own, in a frame (storefront.tsx, StoreFrame, as a window that shows one thing
// of a room's: `?solo=.VIP`), with its checkout, through to "It's yours". The bar's head is the way back, to the
// part it was opened from. Its address is the desk's (`?open=vip&at=art-2`). An essay opens Write: it is no
// thing's page.
//
// And, behind the cog, for someone logged in only (Dom, 2 Dec: "The cog should only show if they're logged
// in"): the store's own page for what is a member's (store/src/Yours.tsx, in a frame: their card, account,
// orders, address, emails and support), with the card's own page behind the card on it. Its address still
// answers for anyone (`?open=vip&at=settings`, where a store's receipt leads), as it always did.
//
// It follows the desk's appearance, as Own does: the stores' black on the dark desk, white on the light one, and
// the store's pages inside it are dressed to match. Today's desk only: 2002 has its own (EraShop), and a phone's
// My VIP is the phone's own screen.

type Part = 'read' | 'write' | 'own'
const PARTS: { id: Part; name: string }[] = [
  { id: 'read', name: 'Read' },
  { id: 'write', name: 'Write' },
  { id: 'own', name: 'Own' },
]
const partAt = (at: string | null): Part | null => PARTS.find((part) => part.id === at)?.id ?? null
/** The app each part is, whose icon and name the pane shows: Read is Books, Write is Write, Own is the art's store. */
const APP_OF_PART = { read: 'books', write: 'write', own: 'store' } as const

/** How long one part takes to give way to the next (styles/desk/myvip.css has the same figure). */
const FADE = 260
/** What .VIP is called, as the store's pages are told it when they are shown inside its window (?solo=). */
const HOST = { name: '.VIP', app: 'myvip' } as const

/** A thing's own page, shown inside .VIP: the room of the store it is in, and the thing. */
type Inside = { room: 'books' | 'art'; id: string }
/** Where a thing is opened: its own page inside .VIP; a store's own window on it; or Write, on an essay or as it is. */
type Way = { inside: Inside } | { app: Door; at: string } | { app: 'write'; essay?: string }
function open(way: Way, inside: (thing: Inside) => void) {
  if ('inside' in way) return inside(way.inside)
  if (way.app === 'write') {
    // (an essay that is a PDF is read in Preview, as Write opens it: Write itself is not opened under it)
    if (way.essay && readEssay(way.essay) === 'preview') return
    return launchApp('write')
  }
  knock(way.app, way.at)
  launchApp(way.app)
}
/** The room of the store a thing is in, by the name the store has it under, of what the store has for whoever is
 * logged in (their own page is theirs, whoever they are looking as). */
const roomOf = (id: string): Inside['room'] | null => {
  const now = shop.get()
  if (now.status !== 'ready') return null
  if (onShelf(now.products, 'books').some((product) => product.id === id)) return 'books'
  if (onShelf(now.products, 'art').some((product) => product.id === id)) return 'art'
  return null
}

/** A thing on one of My VIP's shelves: as its own store shows it, and what is known of it for whoever is looking. */
interface Thing {
  key: string
  kind: 'book' | 'art' | 'essay' | 'chair'
  name: string
  /** Who it is by, or how it is to be had. */
  by?: string
  picture: ReactNode
  /** How wide its picture is for its height. */
  shape?: number
  /** How it stands: Pre-order, You own this, Members. */
  tab?: { text: string; mine?: boolean }
  /** It is theirs already: it comes last on its shelf. */
  owned?: boolean
  /** When a pre-order is sent. */
  ships?: string | null
  /** What it costs them, where being who they are brings a better price than its list price. */
  price?: Price | null
  /** A piece kept in a collection and not sold (the .VIP Private Collection: store/shared/collection.ts): the
   * collection's name. It has no price and no lock. */
  kept?: string
  /** It needs them to log in: the words that say what for, and what Log In says when it is let down for it. */
  lock?: { says: string; asks: string }
  way: Way
}

/** What a book's cover is marked with, as Read marks it (apps/Books.tsx): how it stands for them, or that it is a pre-order. */
function bookTab(book: Product, mine: Order | undefined): Thing['tab'] {
  if (notOurs(book)) return undefined
  if (mine) return { text: mine.status === 'Pre-order' ? 'Pre-ordered' : mine.status === 'Requested' ? 'Requested' : 'You own this', mine: true }
  if (soldOut(book)) return { text: 'Sold out' }
  return book.status === 'Pre-order' || wayOf(book) === 'reserve' ? { text: 'Pre-order' } : undefined
}

/** A cover's own colors, for a book with no photograph: as Read draws one. */
const TONES = ['#1f3a5f', '#5a2a3c', '#2f4a3a', '#4a3a6a', '#6a4a22']
/** A book as Read's Home shows it: its own photograph, whole, chosen for a row up to some 520 high; or, with none,
 * its cover drawn from its title. */
function Cover({ book, title, n }: { book?: Product | null; title: string; n: number }) {
  const shot = book ? shotsOf(book)[0] : undefined
  if (shot) return <img {...arriving} src={shot.small} srcSet={shot.set} sizes={shot.set && shot.aspect ? `${Math.round(520 * shot.aspect)}px` : undefined} alt="" loading="lazy" decoding="async" draggable={false} style={shot.at && !shot.aspect ? { objectPosition: shot.at } : undefined} />
  return (
    <span className="mv-drawn" aria-hidden style={{ background: `linear-gradient(160deg, ${TONES[n % TONES.length]}, #101114)` }}>
      <b>{title}</b>
      {/* (its title alone: what it is called to a reader begins with what is written on it) */}
    </span>
  )
}
/** How wide a book's picture is for its height: its photograph's shape, or an upright cover. */
const bookShape = (book?: Product | null) => (book ? shotsOf(book)[0]?.aspect : undefined) ?? 0.8

/** A date as a list of documents says it: Dec 1, 2026. */
let dayFormat: Intl.DateTimeFormat | undefined
const dayOf = (date: string) => {
  const day = new Date(`${date}T12:00:00`)
  return Number.isNaN(day.getTime()) ? '' : (dayFormat ??= formatter({ day: 'numeric', month: 'short', year: 'numeric' })).format(day)
}

/** The price a thing is shown with: only one that being who they are brings under its list price. */
const better = (price: Price): Price | null => (price.cents !== null && price.over > price.cents ? price : null)
/** What a price that is not theirs to pay yet says, and what Log In says when it is let down for it. */
const priceLock = (price: Price, name: string): Thing['lock'] => (price.logIn && price.cents !== null ? { says: 'Log in to buy at this price', asks: `Log in to buy ${name} at ${price.domain ? `the price for ${price.domain}` : 'this price'}. It opens once you’re in.` } : undefined)

/** The short form of an address, for "Viewing as" where the bar has no room for the whole of it (Dom, 2 Dec:
 * "Collapsed screen it should be trae @ founders fund"): what is before its @, then the company's name where the
 * domain is one the desk knows a company by (data/company-wallpapers.ts: the listed domains), and otherwise the
 * domain without its ending ("sam @ example" for sam@example.com). */
export function shortOf(email: string): string {
  const at = email.lastIndexOf('@')
  if (at < 0) return email
  const domain = email.slice(at + 1)
  const company = companyOf(email)?.name ?? (domain.includes('.') ? domain.slice(0, domain.lastIndexOf('.')) : domain)
  return `${email.slice(0, at)} @ ${company}`
}

export function MyVipApp() {
  // (in 2002, Change Era, it is drawn as that year would have had it)
  return useThen() ? <EraShop room="yours" /> : <MyVipToday />
}

function MyVipToday() {
  const isOpen = useStore(wm, (s) => s.wins.myvip.open)
  useEffect(() => {
    if (isOpen) wantShop()
  }, [isOpen])
  const look = useStore(theme, (s) => s.is)
  /** Who is logged in: their address; nobody (''); or not known yet (null). */
  const who = useStore(account, (s) => (s.status === 'member' ? s.email : s.status === 'checking' ? null : ''))
  const whom = useStore(forWhom, (s) => s)
  /** The store, or what is behind its cog. An address may ask for either (its door, below). */
  const [face, setFace] = useState<'store' | 'settings'>(() => (doors.get().myvip.at === CARD_PAGE || doors.get().myvip.at === SETTINGS_PAGE ? 'settings' : 'store'))
  const [part, setPart] = useState<Part>(() => partAt(doors.get().myvip.at) ?? 'read')
  /** A thing's own page, shown in the window, where one is. */
  const [inside, setInside] = useState<Inside | null>(null)
  /** The part that is giving way to the one picked, and which way they move, for as long as that takes. */
  const [moving, setMoving] = useState<{ from: Part; dir: 1 | -1 } | null>(null)
  // The frame behind the cog is made the first time it is looked at, and kept while the window is open
  const [made, setMade] = useState(false)
  useEffect(() => {
    if (isOpen && face === 'settings' && !made) setMade(true)
  }, [isOpen, face, made])
  const frame = useRef<FrameHandle>(null)
  const thingFrame = useRef<FrameHandle>(null)
  /** The frame a thing's page is in has been on a thing since it was made. */
  const reached = useRef(false)
  useEffect(() => {
    if (!inside) reached.current = false
  }, [inside])
  const [page, setPage] = useState<'card' | 'store'>('store')
  // ---- The cart (store/src/Cart.tsx: Dom, 2 Dec, "clicking 'Own' or 'Buy' adds it to cart within the VIP app. This
  // should automatically open the VIP app 'cart'… This bypasses the 'enter your email' stage of the VIP app"): a state
  // of its own, the store's cart page in a frame, shown whoever is or is not known (it asks no address first: its
  // Email field does). Its address is the desk's `?open=vip&at=cart`; the desk opens it (storefront.tsx, `cart`).
  // The bar's one back button leads to where .VIP would otherwise be: the part they were on, or the pane. Gone from
  // and come back to, the cart's page is made afresh (no old message: "If payment wasn't completed and I go
  // back/forward, it should reset the view"); its lines are kept (store/src/cart.ts). Closed, .VIP opens again at
  // its beginning (os/reopen.ts): the window is drawn afresh, and the cart is not where it opens.
  const [cart, setCart] = useState(() => doors.get().myvip.at === CART_PAGE)
  /** What is in the cart, for the bar's cart button: how many things. */
  const inCart = useCart().reduce((sum, line) => sum + line.count, 0)

  /** Someone not logged in who has given no address: the pane asks for one. There is no way in without one. And
   * someone logged in who has pressed "Reset View" (os/forwhom.ts, `afresh`: Dom, 3 Dec) is asked again, as anyone is. */
  const unknown = who === '' ? !whom.email : !!who && whom.afresh
  // Someone logged in who is looking at it as somebody else: what is drawn is that somebody's (os/shop.ts, `lens`)
  const lookingAs = who ? whom.as : null
  const source = useMemo(() => (lookingAs === null ? null : { store: lens, as: `out:${lookingAs}` }), [lookingAs])
  const view: 'wait' | 'ask' | 'store' | 'thing' | 'settings' | 'cart' = cart ? 'cart' : face === 'settings' ? 'settings' : who === null ? 'wait' : unknown ? 'ask' : inside ? 'thing' : 'store'
  /** A thing's page is shown inside, and the part it was opened from goes to it. */
  const show = (thing: Inside) => {
    setFace('store')
    setMoving(null)
    setPart(thing.room === 'art' ? 'own' : 'read')
    if (inside && inside.room === thing.room) thingFrame.current?.go(thing.id)
    else reached.current = false
    setInside(thing)
  }

  // Someone who logs out is nobody the desk knows: the window is its pane again (what they gave is forgotten
  // with the log-out: os/forwhom.ts), and the frame is taken off their card's page, back to the page that asks
  // a visitor to log in
  const was = useRef(who)
  useEffect(() => {
    if (who === null || was.current === who) return
    const before = was.current
    was.current = who
    if (before === null || who !== '') return
    setFace('store')
    setInside(null)
    if (made && page === 'card') frame.current?.to(addressOf('yours'))
  }, [who, made, page])

  // Its door (os/doors.ts): an address that names the card (`?open=vip&at=card`, which is what the card on the
  // page behind the cog carries as a link) opens the window on the card's own page; one that names that page
  // (`at=settings`, which is where a store's receipt leads) opens on it; one that names a part of the store
  // (`at=own`) opens the store on that part; and one that names a book or a piece (`at=art-2`, which is what a
  // link of its page carries) opens that thing's page inside. (It waits for the store's shelves, to know which
  // room a thing is in.) And what it is showing is said, for the desk's address to follow
  const known = useStore(shop, (s) => s.status !== 'loading')
  useDoor(
    'myvip',
    (at) => {
      // (the cart, asked for by a store's Own, Buy or Pre-order; anything else asked for is not the cart)
      setCart(at === CART_PAGE)
      if (at === CART_PAGE) return
      const named = partAt(at)
      if (named) return (setFace('store'), setInside(null), setMoving(null), setPart(named))
      if (at === CARD_PAGE || at === SETTINGS_PAGE) {
        setFace('settings')
        // (the frame not made yet is made on the page asked for, below; one on the page asked for is left as it is)
        if (at === CARD_PAGE) frame.current?.to(CARD)
        else if (page === 'card') frame.current?.to(addressOf('yours'))
        return
      }
      const room = roomOf(at)
      if (room) show({ room, id: at })
    },
    known,
  )
  useEffect(() => shows('myvip', view === 'cart' ? CART_PAGE : view === 'settings' ? (page === 'card' ? CARD_PAGE : SETTINGS_PAGE) : view === 'thing' && inside ? inside.id : view === 'store' && part !== 'read' ? part : null), [view, page, part, inside])

  // A card has a name on it: someone logged in who has not yet said what they are called is asked, as My VIP
  // opens, before their card is anything to look at
  const nameless = useStore(account, (s) => s.status === 'member' && !s.name.trim())
  useEffect(() => {
    if (isOpen && nameless) askLogIn('name')
  }, [isOpen, nameless])

  // A thing that needs them to log in, pressed: Log In is let down, saying what for, and the thing is gone on
  // to once they are in (and the sheet has been put away: someone new gives their name before it is). Put
  // away without logging in, nothing more is done
  const waiting = useRef<Way | null>(null)
  const loggingIn = useStore(logIn, (s) => s.open)
  useEffect(() => {
    if (loggingIn || !waiting.current) return
    const way = waiting.current
    waiting.current = null
    if (account.get().status === 'member') open(way, show)
  }, [loggingIn, who]) // eslint-disable-line react-hooks/exhaustive-deps
  const press = (thing: Thing) => {
    // (someone logged in, looking as somebody else, is shown that somebody's locks, and is not asked to log in
    // for them: what is pressed opens for them as they are)
    if (!thing.lock || lookingAs !== null) return open(thing.way, show)
    waiting.current = thing.way
    askLogIn(null, thing.lock.asks)
  }

  // ---- The three parts: one is picked, and what was there gives way to it
  const choose = (next: Part) => {
    if (next === part) return
    setMoving(prefersReducedMotion() ? null : { from: part, dir: PARTS.findIndex((p) => p.id === next) > PARTS.findIndex((p) => p.id === part) ? 1 : -1 })
    setPart(next)
  }
  useEffect(() => {
    if (!moving) return
    const done = setTimeout(() => setMoving(null), FADE)
    return () => clearTimeout(done)
  }, [moving])
  const scroller = useRef<HTMLElement>(null)
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0
  }, [part])
  // ---- Who it is picked for changes (a new address, "Reset View", logging in or out): what was shown stays,
  // dimmed, until the store has answered for the new one, which then comes in with the short fade the three
  // parts give way by. Nothing is loaded again
  const seenAs = useStore(source?.store ?? shop, (s) => (s.status === 'ready' ? s.as : s.status))
  const seenWas = useRef(seenAs)
  const [fresh, setFresh] = useState(false)
  useEffect(() => {
    if (seenWas.current === seenAs) return
    const first = seenWas.current === 'loading'
    seenWas.current = seenAs
    if (first || prefersReducedMotion()) return
    setFresh(true)
    const done = setTimeout(() => setFresh(false), FADE)
    return () => clearTimeout(done)
  }, [seenAs])
  const settled = useSettled(source)

  // The keyboard is not left nowhere as the window turns from one face to another: the store takes it from the
  // pane (as it has it when the window opens on it), the way back from the cog and from a thing's page, and the
  // cog from the way back. (Only where it had been in this window, and has nowhere to be: it is never taken from
  // anything else.)
  const win = useRef<HTMLDivElement>(null)
  const seen = useRef(view)
  useEffect(() => {
    const before = seen.current
    seen.current = view
    if (before === view || activeApp(wm.get()) !== 'myvip') return
    const frameOf = requestAnimationFrame(() => {
      const root = win.current?.closest('.wf')
      // (or on the window itself, which had nothing in it yet to hand the keyboard to as it opened)
      if (!root || !(focusLost() || document.activeElement === root)) return
      if (view === 'ask') focusFirst(root.querySelector('.mv-ask input'))
      else if (view === 'settings' || view === 'thing' || view === 'cart') focusFirst(root.querySelector('.storeback'))
      else if (before === 'settings') focusFirst(root.querySelector('.mv-cog'))
      else focusFirst(root.querySelector('.mv'))
    })
    return () => cancelAnimationFrame(frameOf)
  }, [view])

  const bar = (
    <div className="storebar mvbar" ref={win}>
      {/* (behind the cog, and on a thing's page, the bar's head is the way back, as a store's is from a thing's
          page: Dom, 1 Dec, "Simple back button within all stores". From the card's own page it leads to the page
          the card is on) */}
      {view === 'cart' ? (
        <StoreBack to={APPS.myvip.name} onBack={() => setCart(false)} />
      ) : view === 'settings' ? (
        page === 'card' ? (
          <StoreBack to="Settings" onBack={() => frame.current?.to(addressOf('yours'))} />
        ) : (
          <StoreBack to={APPS.myvip.name} onBack={() => setFace('store')} />
        )
      ) : view === 'thing' ? (
        <StoreBack to={APPS.myvip.name} onBack={() => setInside(null)} />
      ) : (
        <span className="storebar__name">{APPS.myvip.name}</span>
      )}
      {view === 'store' ? (
        // Read, Write and Own: one control of three parts, as a Mac sets a window's views out in its toolbar, in
        // the middle of the window's head (the stores' one control: storefront.tsx, StoreParts)
        <StoreParts className="mv-seg" label="What .VIP shows" parts={PARTS} at={part} onPick={choose} name="mv" panel="mv-panel" />
      ) : (
        // (.VIP's bar is two cells, its head and its end (myvip.css, .mvbar); the three parts take no cell, and where
        // there is no end this empty line holds it. Never beside an end: a third thing in two cells went to a second
        // row, which made the bar taller than its band and pushed ".VIP" up over the window's top edge, above the
        // lights. That was the pane with something in the cart, as after "back" from the cart: Dom, 3 Dec)
        !(view === 'ask' && inCart > 0) && <span className="storebar__says" />
      )}
      {/* (while the cart has anything in it, a small button with how many, by "Viewing as", and on the pane too) */}
      {view === 'ask' && inCart > 0 && (
        <div className="mv-end">
          <CartButton n={inCart} onOpen={() => setCart(true)} />
        </div>
      )}
      {view === 'store' && (
        <div className="mv-end">
          {inCart > 0 && <CartButton n={inCart} onOpen={() => setCart(true)} />}
          <ViewingAs />
          {/* (Dom, 1 Dec: "Put a settings cog top right inside My VIP for the existing page"; 2 Dec: "The cog should
              only show if they're logged in". It is the last thing in the bar) */}
          {who && (
            <button type="button" className="mv-cog" aria-label="Settings: your card, orders and address" title="Settings" onClick={() => setFace('settings')}>
              <Settings size={18} strokeWidth={1.8} aria-hidden />
            </button>
          )}
        </div>
      )}
    </div>
  )

  return (
    <Window className="app storewin myvip" data-face={view} data-look={look} lightsSize="large" lead={bar} body={{ className: 'storewin__body myvip__body' }}>
      {view === 'ask' && <Ask />}
      {(view === 'store' || view === 'thing') && (
        // (it takes the keyboard as the window opens, as Read's shelf does, and wears no ring for it. It is kept,
        // hidden, while a thing's page is in front of it, so that the way back finds it where it was left)
        <ShopSource.Provider value={source}>
          <section className="mv" ref={scroller} data-autofocus={view === 'store' || undefined} tabIndex={-1} aria-label="The store, picked for you" hidden={view === 'thing'}>
            <div className="mv-parts" aria-busy={!settled || undefined}>
              {moving && (
                <div key={`gone-${moving.from}`} className="mv-part" data-leave={moving.dir} aria-hidden {...({ inert: '' } as object)}>
                  <PartOf part={moving.from} press={press} />
                </div>
              )}
              <div key={`${part}:${seenAs}`} className="mv-part" id="mv-panel" role="tabpanel" aria-labelledby={`mv-tab-${part}`} data-part={part} data-enter={moving ? moving.dir : fresh ? 0 : undefined}>
                <PartOf part={part} press={press} />
              </div>
            </div>
          </section>
        </ShopSource.Provider>
      )}
      {/* A thing's own page, inside: the store's, in a frame, as a window that shows one thing of a room's shows it
          (?solo=.VIP: no row of the room's other things along its foot), dressed as the window is. Gone back from
          to the room's front, inside it (a link of the page's own), the window is its part again */}
      {view === 'thing' && inside && (
        <div className="mv-inside">
          <StoreFrame
            key={inside.room}
            ref={thingFrame}
            room={inside.room}
            title={inside.room === 'art' ? 'Own, in .VIP' : 'Read, in .VIP'}
            host={HOST}
            first={`${addressOf(inside.room, inside.id)}&solo=${encodeURIComponent(HOST.name)}`}
            dress={{ look }}
            // (the pages may say they are on their front before they have found the thing, as they first come: only
            // once they have been on a thing is the front a way back)
            onAt={(place) => {
              if (place.product) {
                reached.current = true
                return setInside((was) => (was && was.id !== place.product ? { ...was, id: place.product! } : was))
              }
              if (reached.current) setInside(null)
            }}
          />
        </div>
      )}
      {/* The cart: the store's own page for it, in a frame, as a thing's page is shown inside (?solo=.VIP), dressed as
          the window is. It is made afresh each time the cart is shown */}
      {view === 'cart' && (
        <div className="mv-inside mv-cart">
          <StoreFrame room="yours" host={HOST} title="Cart, in .VIP" first={`${addressOf('yours')}&s=cart&solo=${encodeURIComponent(HOST.name)}`} dress={{ look }} />
        </div>
      )}
      {/* Behind the cog: the store's own page for what is a member's, as it always was, and the card's own page
          behind the card on it. It is kept while the store is looked at, so that it is where it was left */}
      {made && (
        <div className="mv-settings" hidden={view !== 'settings'}>
          <StoreFrame ref={frame} room="yours" title="Settings: your card, orders and address" first={doors.get().myvip.at === CARD_PAGE ? CARD : undefined} onPage={setPage} dress={{ look }} />
        </div>
      )}
    </Window>
  )
}

/** The cart's button in .VIP's bar: a bag and how many things are in the cart. It opens the cart. */
function CartButton({ n, onOpen }: { n: number; onOpen: () => void }) {
  return (
    <button type="button" className="mv-cart-btn" aria-label={`Cart, ${n} ${n === 1 ? 'item' : 'items'}`} title="Cart" onClick={onOpen}>
      <ShoppingBag size={16} strokeWidth={1.9} aria-hidden />
      <span aria-hidden>{n}</span>
    </button>
  )
}

/** The pane for someone not logged in who has given no address, after Family's "Get Started" (Dom, 2 Dec): the
 * three apps .VIP brings together, each opening its own window; "Welcome to .VIP" and, under it, "Enter your
 * email to get started." (9 Dec; .VIP's letters and "Enter your email" until then); one soft field, outlined
 * while it has the keyboard; and Continue, which comes in under it once what is typed is an address. Giving one is not logging in (os/forwhom.ts), and goes straight to that address's .VIP (the sheet that
 * said whose store it was is gone: Dom, 3 Dec, "Remove the modal"). */
function Ask() {
  const [typed, setTyped] = useState('')
  const [told, setTold] = useState('')
  const ok = wellFormed(typed)
  /** Someone logged in, come here by "Reset View": the address they give is looked as (their own is themselves). */
  const me = useStore(account, (s) => (s.status === 'member' ? s.email : null))
  const go = () => {
    if (!(me !== null ? lookAs(typed, me) : giveAddress(typed))) setTold(typed.trim() ? 'That doesn’t look like an email address.' : 'Enter your email address.')
  }
  return (
    <form className="mv-ask" noValidate aria-labelledby="mv-ask-head" onSubmit={(e) => (e.preventDefault(), go())}>
      {/* The three apps, as the Dock and the desk draw them: one size, on one line, each with its name under it
          and nothing round it. Pressed, each opens that app in front, in a window of its own, as its Dock icon
          would; .VIP stays as it is behind it (Dom, 2 Dec: "Read/Write/Own should open those apps in a separate
          app if they haven't added their email yet") */}
      <ul className="mv-ask__apps" aria-label="Open Read, Write or Own">
        {PARTS.map((part) => (
          <li key={part.id}>
            <button type="button" className="mv-ask__app" data-part={part.id} onClick={() => launchApp(APP_OF_PART[part.id])}>
              <span className="mv-ask__icon" aria-hidden>
                <AppIcon id={APP_OF_PART[part.id]} />
              </span>
              <span className="mv-ask__name">{APPS[APP_OF_PART[part.id]].name}</span>
            </button>
          </li>
        ))}
      </ul>
      {/* (Dom, 9 Dec, with the pane it is after: "Welcome to .VIP / Enter your email to get started. Change font
          colours/size/boldness to match (don't include the additional information). Remove VIP logo." The letters
          of .VIP's icon stood over a single line, "Enter your email") */}
      <h1 id="mv-ask-head">Welcome to .VIP</h1>
      <p className="mv-ask__lead">Enter your email to get started.</p>
      <div className="mv-ask__field" data-bad={told ? '' : undefined}>
        <label htmlFor="mv-ask-email" className="sr-only">
          Email
        </label>
        <input
          id="mv-ask-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Email"
          value={typed}
          aria-describedby={told ? 'mv-ask-told' : undefined}
          aria-invalid={told ? true : undefined}
          data-autofocus
          onChange={(e) => (setTyped(e.target.value), setTold(''))}
          // (Return gives it, and says what is wrong with something that is not an address)
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), go())}
        />
      </div>
      {/* (the room Continue comes into is kept while it is not there, so that nothing over it moves when it comes) */}
      <div className="mv-ask__next">
        {told ? (
          <p className="mv-ask__told" id="mv-ask-told" role="alert">
            {told}
          </p>
        ) : (
          ok && (
            <button type="submit" className="mv-ask__go">
              Continue
            </button>
          )
        )}
      </div>
    </form>
  )
}

/** "Viewing as", at the bar's right end before the cog: who the store is picked for, pressed for a popover (a
 * Mac's: a small panel let down under what was pressed, with its point to it) that takes another (Dom, 1 Dec:
 * "they should see in the top right a 'Viewing as 'email''. This can be clicked to switch, and they can enter a
 * new email"). Its field has the address in it, and nothing of it chosen or lit as it opens (Dom, 2 Dec: "Don't
 * highlight on click"): by the pointer the keyboard is on the popover until the field is pressed, from the
 * keyboard it is in the field with the caret at the address's end; the round arrow
 * wakes when it is an address; Return gives it; Escape, or a press anywhere else, puts it away. Under the field is
 * "Reset View" (Dom, 2 Dec: "Change 'view as a visitor' to 'Reset View' and return them to the add email page"):
 * for someone not logged in it forgets the address, and the window is the pane again; and for someone logged in
 * the same, looking as another or as themselves (Dom, 3 Dec: "I should be able to reset this view, even when logged
 * in". Until then theirs was themselves again, and was not there when they were). None of it logs anyone in or out.
 * The whole address is shown where the bar has room for it, and its short form where it has not ("trae @ Founders
 * Fund": `shortOf`), by measuring; the whole address is always what it is called and its title. */
function ViewingAs() {
  const me = useStore(account, (s) => (s.status === 'member' ? s.email : null))
  const whom = useStore(forWhom, (s) => s)
  /** Who it is picked for now. */
  const as = me !== null ? (whom.as ?? me) : (whom.email ?? '')
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [told, setTold] = useState('')
  const [narrow, setNarrow] = useState(false)
  /** What the bar leaves it, so that even its short form never runs under the three parts (it is cut at its end there). */
  const [room, setRoom] = useState<number | undefined>(undefined)
  const button = useRef<HTMLButtonElement>(null)
  const whole = useRef<HTMLSpanElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const away = (refocus = true) => {
    setOpen(false)
    if (refocus) button.current?.focus()
  }
  // Whether the whole address has room: what the bar leaves between the three parts and the cog (or the bar's
  // end), against the button as it would be with the whole address in it (a copy of it, unseen).
  // (Dom, 2 Dec: "There's a bug… when I view the store and then X out of the app". A window opened from the Dock
  // is drawn scaled as it grows out of it, and what is measured on the screen then is a fraction of its size: the
  // room was taken as some 60 across, the address cut to nothing and the cog over the button's end. A window that
  // grows that way does not change its own size, so nothing measured it again. What is measured now is put back to
  // the window's own scale, and a window with no size yet is not measured at all)
  useLayoutEffect(() => {
    const bar = button.current?.closest<HTMLElement>('.mvbar')
    if (!bar) return
    const fit = () => {
      const end = bar.getBoundingClientRect()
      if (!bar.offsetWidth || !end.width) return
      const scale = end.width / bar.offsetWidth
      const seg = bar.querySelector('.mv-seg')?.getBoundingClientRect()
      const cog = bar.querySelector('.mv-cog')?.getBoundingClientRect()
      // (the distances on the screen are put back to the window's own scale; the 8 before the cog and the 16 after
      // the three parts are the window's own)
      const room = ((cog ? cog.left : end.right) - (seg ? seg.right : end.left)) / scale - (cog ? 8 : 0) - (seg ? 16 : 0)
      setRoom(Math.max(0, Math.floor(room)))
      setNarrow((whole.current?.offsetWidth ?? 0) > room)
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(bar)
    // (and measured again once the window has come to rest: as it grows out of the Dock it is not drawn at one
    // scale throughout, so what is measured on the way is only a first guess)
    const win = bar.closest('.wf')
    const settle = () => requestAnimationFrame(fit)
    win?.addEventListener('transitionend', settle)
    win?.addEventListener('animationend', settle)
    win?.addEventListener('animationcancel', settle)
    return () => {
      watch.disconnect()
      win?.removeEventListener('transitionend', settle)
      win?.removeEventListener('animationend', settle)
      win?.removeEventListener('animationcancel', settle)
    }
  }, [as, me])
  /** Whether the popover was let down from the keyboard (Return or the space bar on "Viewing as"), and not by the pointer. */
  const byKeys = useRef(false)
  useEffect(() => {
    if (!open) return
    // Nothing is lit as it opens (Dom, 2 Dec: "Don't highlight on click". The address was chosen, in the field's
    // heavy ring). Let down by the pointer, the keyboard goes to the popover itself, and the field is the
    // pointer's to press into; let down from the keyboard, it goes into the field, the caret at the end of the
    // address and nothing of it chosen
    const input = field.current
    if (byKeys.current && input) {
      input.focus()
      caretAtEnd(input)
    } else pop.current?.focus()
    // A press anywhere else puts it away (and leaves the keyboard where that press puts it)
    const down = (e: PointerEvent) => {
      const at = e.target as Node
      if (!pop.current?.contains(at) && !button.current?.contains(at)) setOpen(false)
    }
    document.addEventListener('pointerdown', down, true)
    return () => document.removeEventListener('pointerdown', down, true)
  }, [open])
  const go = () => {
    if (!wellFormed(typed)) return setTold(typed.trim() ? 'That doesn’t look like an email address.' : 'Enter an email address.')
    // (someone logged in typing their own is themselves again)
    if (me !== null) lookAs(typed, me)
    else giveAddress(typed)
    away()
  }
  const reset = () => {
    // (the window turns to its pane, which takes the keyboard: it is not given back to this button, which goes)
    if (me !== null) askAgain()
    else forget()
    away(false)
  }
  const said = `Viewing as ${as}`
  /** Their picture, at the left of "Viewing as", where Shrug knows them (data/known-faces.ts. Dom, 2 Dec: "Whitelisted
   * people's emails should include a small avatar on the left of "Viewing""). It is decoration: what the button is
   * called is still the address. */
  const face = knownFace(as)
  return (
    <div className="mv-as-at">
      <button ref={button} type="button" className="mv-as" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? 'mv-as-pop' : undefined} aria-label={said} title={said} data-open={open || undefined} data-short={narrow || undefined} style={{ maxWidth: room }} onClick={(e) => (open ? away(false) : ((byKeys.current = e.detail === 0), setTyped(as), setTold(''), setOpen(true)))}>
        {face && <Face picture={{ url: face }} size={18} />}
        <span className="mv-as__lead">Viewing as</span> <span className="mv-as__who">{narrow ? shortOf(as) : as}</span>
        <ChevronDown size={14} strokeWidth={2.2} aria-hidden />
      </button>
      {/* (the same button with the whole address in it, unseen, to be measured) */}
      <span ref={whole} className="mv-as-whole" aria-hidden>
        {face && <span className="face" style={{ width: 18, height: 18 }} />}
        <span className="mv-as__lead">Viewing as</span> <span className="mv-as__who">{as}</span>
        <ChevronDown size={14} strokeWidth={2.2} />
      </span>
      {open && (
        <div
          ref={pop}
          id="mv-as-pop"
          className="mv-pop"
          role="dialog"
          aria-label="View .VIP as"
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return
            e.preventDefault()
            e.stopPropagation()
            away()
          }}
        >
          <form noValidate onSubmit={(e) => (e.preventDefault(), go())}>
            <label className="mv-pop__label" htmlFor="mv-as-email">
              Email
            </label>
            <div className="mv-pop__field" data-bad={told ? '' : undefined}>
              <input
                ref={field}
                id="mv-as-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                value={typed}
                aria-invalid={told ? true : undefined}
                aria-describedby={told ? 'mv-as-told' : undefined}
                onChange={(e) => (setTyped(e.target.value), setTold(''))}
                // (Return gives it, and says what is wrong with an address that is not one)
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), go())}
              />
              {/* (Dom, 2 Dec: "Make this arrow button smaller": its ring is 20 across, and what it takes a press
                  on is still 28) */}
              <button type="submit" className="mv-pop__go" aria-label="Continue" disabled={!wellFormed(typed)}>
                <span className="mv-pop__ring" aria-hidden>
                  <ArrowRight size={12} strokeWidth={2.4} />
                </span>
              </button>
            </div>
            {told && (
              <p className="mv-pop__told" id="mv-as-told" role="alert">
                {told}
              </p>
            )}
            <div className="mv-pop__ways">
              <button type="button" className="mv-pop__way" onClick={reset}>
                Reset View
              </button>
            </div>
            {/* (in the demo only, in the manner of Log In's own line: what an address does here) */}
            {ACCOUNT_DEMO && <p className="mv-pop__note">Demo: nothing is sent.</p>}
          </form>
        </div>
      )}
    </div>
  )
}

/** One of the three parts, by its name. */
function PartOf({ part, press }: { part: Part; press: (thing: Thing) => void }) {
  return part === 'read' ? <Read press={press} /> : part === 'own' ? <Own press={press} /> : <Write press={press} />
}

/** What a thing is called to a screen reader where it is a picture and nothing more: its name, and what is known
 * of it for them, each said once, in the order a page would say them. */
function nameOf(thing: Thing): string {
  return [
    thing.name,
    thing.by,
    thing.tab?.text,
    thing.ships && `Ships ${thing.ships}`,
    thing.price && thing.price.cents !== null && `${thing.price.name} ${fmtCents(thing.price.cents)}, in place of ${fmtCents(thing.price.over)}`,
    thing.kept,
    thing.lock?.says,
  ]
    .filter(Boolean)
    .join(', ')
}

/** Read's and Own's things, as Read's Home and Own's Cinematic show them: the pictures alone, large, each whole in
 * a tile of its own shape, the tiles of a row one height, and nothing written on them or under them (Dom, 2 Dec:
 * "This page should be displayed like 'home' in books. 'Cinematic' style"). Each is named to a screen reader with
 * what is known of it; a lock on one that needs them to log in is still seen, at its top left. Those that are
 * theirs already come last. */
function Pictures({ id, label, things, press }: { id: string; label: string; things: Thing[]; press: (thing: Thing) => void }) {
  if (!things.length) return null
  const sorted = [...things.filter((thing) => !thing.owned), ...things.filter((thing) => thing.owned)]
  return (
    <ol className="mv-home" data-shelf={id} aria-label={label}>
      {sorted.map((thing) => (
        <li key={thing.key} className="mv-thing" data-thing={thing.key} data-owned={thing.owned ? '' : undefined} data-locked={thing.lock ? '' : undefined} style={{ ['--a' as string]: (thing.shape ?? 0.8).toFixed(3) } as CSSProperties}>
          <button type="button" className="mv-open" aria-label={nameOf(thing)} onClick={() => press(thing)}>
            <span className="mv-pic">
              {thing.picture}
              {thing.lock && (
                <i className="mv-locked" aria-hidden>
                  <Lock size={13} strokeWidth={2.2} />
                </i>
              )}
            </span>
          </button>
        </li>
      ))}
    </ol>
  )
}

/** A shelf of Write's: its heading, and its things, each its picture with its name and what is known of it under it. */
function Shelf({ id, title, kind, things, press }: { id: string; title: string; kind: Thing['kind']; things: Thing[]; press: (thing: Thing) => void }) {
  if (!things.length) return null
  return (
    <section className="mv-shelf" data-shelf={id} aria-labelledby={`mv-${id}`}>
      <header>
        <h2 id={`mv-${id}`}>{title}</h2>
      </header>
      <ol className={`mv-grid mv-grid--${kind}`}>
        {things.map((thing, n) => (
          <li key={thing.key} className="mv-thing" data-thing={thing.key}>
            <button type="button" className="mv-open" onClick={() => press(thing)}>
              <span className="mv-pic">{thing.picture}</span>
              <b>{thing.name}</b>
              {thing.by && <span className="sr-only">, </span>}
              {thing.by && <small>{thing.by}</small>}
              <span className="sr-only">
                . {n + 1} of {things.length}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Shelves still on their way, and a store that is not answering. */
const Waiting = ({ says }: { says: string }) => (
  <ol className="mv-home" aria-busy="true" aria-label={says}>
    {[0, 1, 2, 3].map((n) => (
      <li key={n} className="mv-thing mv-thing--wait" aria-hidden style={{ ['--a' as string]: '0.8' } as CSSProperties}>
        <span className="mv-pic" />
      </li>
    ))}
  </ol>
)
const Down = () => (
  <p className="mv-none" role="status">
    The store isn’t answering. Close this window and open it again in a moment.
  </p>
)
/** A part with nothing on its shelf. */
const None = ({ says }: { says: string }) => (
  <p className="mv-none" data-empty>
    {says}
  </p>
)

/** Read: the books, as Read's Home shows its own. Shrug's own first, then the ones it loves, which are bought on
 * Amazon. A book opens on its page inside .VIP. (The Library's three were between them until Dom's note of 3 Dec,
 * "Remove Library from Read": they are no longer on the desk.) */
function Read({ press }: { press: (thing: Thing) => void }) {
  const shelf = useShelf('books')
  const priceOf = usePrices()
  const tailored = useTailored()
  // (while the store answers for somebody new, what was there stays, dimmed: the window says it is busy)
  if (!shelf) return <Waiting says="Opening Read" />
  const books = shelf.products
  const orderOf = (book: Product) => shelf.orders.find((order) => order.productId === book.id && order.status !== 'Refunded')
  const sold = (book: Product, n: number): Thing => {
    const mine = orderOf(book)
    const price = priceOf(book)
    return {
      key: book.id,
      kind: 'book',
      name: book.name,
      // (one with no page on Amazon says only who it is by: Dom, 3 Dec)
      by: book.link ? (book.by ? `by ${book.by}, bought on Amazon` : 'Bought on Amazon') : notOurs(book) ? `by ${book.by}` : 'Made by Shrug',
      picture: <Cover book={book} title={book.name} n={n} />,
      shape: bookShape(book),
      tab: bookTab(book, mine),
      owned: !!mine,
      ships: notOurs(book) || mine ? null : shipsWhen(book, true),
      price: mine ? null : better(price),
      lock: mine ? undefined : priceLock(price, book.name),
      way: { inside: { room: 'books', id: book.id } },
    }
  }
  // (what is tailored to whoever it is picked for comes first, Shrug's own and the ones it loves together; the
  // rest follow as they always did)
  const first = (tailored?.books ?? []).flatMap((id) => books.find((book) => book.id === id) ?? [])
  const rest = books.filter((book) => !first.includes(book))
  const ours = rest.filter((book) => !notOurs(book))
  const theirs = rest.filter((book) => notOurs(book))
  return (
    <>
      {shelf.down && <Down />}
      {/* (with no book to show, it says so in the phone's words: the window is never left blank, as it was for Dom on
        9 Dec) */}
      {!shelf.down && books.length === 0 && <None says="No books just now. New ones land here first." />}
      <Pictures id="picked" label={pickedFor(tailored)} things={first.map((book) => sold(book, books.indexOf(book)))} press={press} />
      <Pictures id="ours" label="Books from Shrug" things={ours.map((book) => sold(book, books.indexOf(book)))} press={press} />
      <Pictures id="loved" label="Books we love" things={theirs.map((book) => sold(book, books.indexOf(book)))} press={press} />
    </>
  )
}

/** Own: the art, each piece once, by its artwork, as Own's Cinematic front shows it. (The chair was a shelf of
 * its own here until Dom's note of 2 Dec: "remove Workspace". It is sold in WS.) */
function Own({ press }: { press: (thing: Thing) => void }) {
  const art = useShelf('art')
  const chairs = useShelf('chairs')
  const priceOf = usePrices()
  const tailored = useTailored()
  if (!art) return <Waiting says="Opening Own" />
  const pieceThings = pieces(art.products).map((piece): Thing => {
    const face = faceOf(piece)
    const badge = shelfBadge(art.products, piece, art.orders)
    const mine = ownedAny(art.products, piece, art.orders)
    const price = priceOf(piece)
    const name = pieceOf(piece)
    // (a piece of the .VIP Private Collection is not sold: no price and no lock, whoever is looking. Pressed, it
    // opens on its page, as any piece does. Dom, 1 Dec)
    const kept = keptIn(art.products, name)
    return {
      key: piece.id,
      kind: 'art',
      name,
      picture: face ? <img {...arriving} src={face.small} srcSet={face.set} sizes={face.set && face.aspect ? `${Math.round(Math.max(260, 470 * face.aspect))}px` : undefined} alt="" loading="lazy" decoding="async" draggable={false} /> : <span className="mv-drawn" aria-hidden />,
      shape: face?.aspect ?? 0.8,
      tab: badge ? { text: badge.text, mine: badge.tone === 'on' } : undefined,
      owned: mine,
      kept,
      price: mine || kept ? null : better(price),
      lock: mine || kept ? undefined : priceLock(price, name),
      way: { inside: { room: 'art', id: piece.id } },
    }
  })
  // What is tailored to whoever it is picked for comes first: the chairs nearest their company's brand colours,
  // each by its colour's own upright photograph, and opening WS on that chair (the chair is sold there, and has
  // no page inside .VIP); then the pieces that have to do with the company. The rest of the art follows.
  const chairThings = (tailored?.chairs ?? []).flatMap((id): Thing[] => {
    const chair = chairs?.products.find((product) => product.id === id)
    if (!chair) return []
    const paint = paintIdOf(chair.name)
    const shot = (paint ? catalogOf(paint) : null) ?? faceOf(chair)
    const colour = colorOfChair(chair)
    const name = chair.name.replace(/^workspace\s*,?\s*/i, '').trim() || chair.name
    return [
      {
        key: chair.id,
        kind: 'chair',
        name: `WS chair in ${name}`,
        picture: shot ? (
          <img {...arriving} src={shot.small} srcSet={shot.set} sizes={shot.set ? '376px' : undefined} alt="" loading="lazy" decoding="async" draggable={false} style={shot.at ? { objectPosition: shot.at } : undefined} />
        ) : (
          <span className="mv-paint" style={{ background: colour ?? undefined }} />
        ),
        shape: 0.8,
        way: { app: 'workspace', at: chair.id },
      },
    ]
  })
  const firstPieces = (tailored?.art ?? []).flatMap((id) => pieceThings.find((thing) => thing.key === id) ?? [])
  const first = [...chairThings, ...firstPieces]
  return (
    <>
      {art.down && <Down />}
      {!art.down && pieceThings.length === 0 && first.length === 0 && <None says="Nothing here yet. New pieces land here first." />}
      <Pictures id="picked" label={pickedFor(tailored)} things={first} press={press} />
      <Pictures id="art" label="Art" things={pieceThings.filter((thing) => !firstPieces.includes(thing))} press={press} />
    </>
  )
}

/** What the shelf of what is tailored is called, to a screen reader: who it was picked for. */
const pickedFor = (tailored: { name: string } | null) => (tailored?.name ? `Picked for ${tailored.name}` : 'Picked for you')

/** The collection a piece is kept in and not sold, if it is one (the .VIP Private Collection). */
const keptIn = (products: Product[], name: string) => products.find((way) => way.kind === 'Art' && pieceOf(way) === name && way.collection)?.collection ?? undefined

/** An essay, as a document: a page with its title on it. */
const Sheet = ({ essay }: { essay: Essay }) => (
  <span className="mv-sheet" aria-hidden>
    <b>{essay.title}</b>
    {essay.subtitle && <i>{essay.subtitle}</i>}
    <small>{essay.by}</small>
  </span>
)

/** Write: the essays, each opening Write on itself. With none it says so. */
function Write({ press }: { press: (thing: Thing) => void }) {
  const things = ESSAYS.map(
    (essay): Thing => ({ key: essay.id, kind: 'essay', name: essay.title, by: [essay.by, dayOf(essay.date)].filter(Boolean).join(' · '), picture: <Sheet essay={essay} />, way: { app: 'write', essay: essay.id } }),
  )
  return (
    <>
      <Shelf id="essays" title="Essays" kind="essay" things={things} press={press} />
      {things.length === 0 && (
        <section className="mv-shelf" data-shelf="essays" aria-labelledby="mv-essays">
          <header>
            <h2 id="mv-essays">Essays</h2>
          </header>
          <p className="mv-none">No essays yet. When Shrug publishes one, it will be here to read.</p>
        </section>
      )}
    </>
  )
}
