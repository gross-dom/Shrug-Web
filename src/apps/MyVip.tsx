import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, ChevronDown, Lock, Settings } from 'lucide-react'
import { fmtCents, pieceOf, pieces, POINTS, soldOut, wayOf, type Listing, type Order, type Price, type Product } from '../../store/shared/rules'
import { faceOf, shotsOf } from '../../store/src/pictures'
import { ownedAny, shelfBadge, shipsWhen } from '../../store/src/words'
import { EDITIONS } from '../data/editions'
import { ESSAYS, type Essay } from '../data/essays'
import { Window } from '../kit/window'
import { account, ACCOUNT_DEMO, askLogIn, logIn } from '../os/account'
import { APPS } from '../os/apps'
import { formatter } from '../os/dates'
import { CARD_PAGE, doors, knock, libraryDoor, SETTINGS_PAGE, shows, useDoor, type Door } from '../os/doors'
import { prefersReducedMotion } from '../os/dom'
import { focusFirst, focusLost } from '../os/focus'
import { forWhom, giveAddress, lookAs, notNow, wellFormed } from '../os/forwhom'
import { AppIcon } from '../os/icons'
import { launchApp } from '../os/launch'
import { useLibrary } from '../os/library'
import { lens, shop, ShopSource, useListing, usePrices, useSettled, useShelf, wantShop } from '../os/shop'
import { useStore } from '../os/store'
import { activeApp, wm } from '../os/wm'
import { openEssay } from '../os/write-docs'
import { addressOf, CARD, StoreBack, StoreFrame, StoreParts, type FrameHandle } from './storefront'
import { useThen } from '../os/era'
import { EraShop } from './EraShop'
import '../styles/desk/myvip.css'

// My VIP: a store of everything sold and read in ShrugOS, picked for whoever is looking (Dom, 1 Dec: "My VIP
// becomes an app that gives a personalised browsing experience for all products sold within the ShrugOS. First
// step is enter your email in a classic apple way, and then the Read / Write / Own are more like toggles at the
// top of the screen that change the contents of My VIP, so My VIP becomes a morphing store of products that are
// curated to you. (Ie: Read Books, Write Essays, Own Products). Special pricing that's attached to the domain.
// Some of these are going to be locked behind the log-in flow. Put a settings cog top right inside My VIP for
// the existing page").
//
// Its window has three faces.
//
// One quiet pane, for someone the desk does not know (nobody logged in, and no address given on this visit),
// set out as Apple asks for an Apple Account: at its head the three apps it brings together, Read, Write and
// Own, each under its own icon (Dom, 2 Dec: "Read/Write/Own at the beginning of My VIP (apps)"); then its name,
// one line, one field with a round arrow at its right end, and "Not Now". The address is not a log-in and
// proves nothing: it tells the store who to pick for, is kept for the visit, and is sent nowhere
// (os/forwhom.ts). Each of the three apps is also a way straight in, on that part, as a visitor, as Not Now is.
//
// The store, with Read, Write and Own in the middle of its bar as one control of three parts, which changes
// what the window holds. Read is the books: Shrug's own, the Library's, and the ones it loves. Write is the
// essays (data/essays.ts: none yet, which it says, and offers Write). Own is the art, and nothing else (Dom, 2
// Dec: "remove Workspace": the chair is sold in WS, and is not on a shelf here). Each thing is drawn as its own store draws it, and pressed, opens that store's own window on it:
// there is no checkout here. Over them a head says who it is picked for, and at the bar's right end, before the
// cog, "Viewing as" says it again, and is pressed to give another address (ViewingAs, below). What is picked is what is honestly
// known, and nothing else: what they own is marked and comes last on its shelf; a pre-order says so; a price
// that being who they are brings (a member's, a listed domain's) is shown; and a thing that needs them to log
// in has a lock and the words for what unlocks it, lets Log In down, and is gone on to once they are in.
// What a thing costs them, and what that price is called, is the store's one rule (store/shared/rules.ts,
// `priceFor`).
//
// And, behind the cog at the bar's right, what My VIP was until now: the store's own page for what is a
// member's (store/src/Yours.tsx, in a frame: their card, account, orders, address, emails and support), with
// the card's own page behind the card on it. The way back is the one every store's bar has. A visitor is
// asked there to log in, as that page always asked. (The three doors to the stores that stood over that page
// are gone: the three parts are the doors now.)
//
// It is the stores' black in light and dark alike, as Own and Read are. Today's desk only: 2002 has its own
// (EraShop), and a phone's My VIP is the phone's own screen.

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

/** Where a thing is opened: a store's own window, on that thing; or Write, on an essay or as it is. */
type Way = { app: Door; at: string } | { app: 'write'; essay?: string }
function open(way: Way) {
  if (way.app === 'write') {
    if (way.essay) openEssay(way.essay)
    return launchApp('write')
  }
  knock(way.app, way.at)
  launchApp(way.app)
}

/** A thing on one of My VIP's shelves: as its own store shows it, and what is known of it for whoever is looking. */
interface Thing {
  key: string
  kind: 'book' | 'art' | 'essay'
  name: string
  /** Under its name: who it is by, or how it is to be had. */
  by?: string
  picture: ReactNode
  /** For an art piece: how wide its artwork is for its height. */
  shape?: number
  /** The mark at its picture's corner: Pre-order, You own this, Members. */
  tab?: { text: string; mine?: boolean }
  /** It is theirs already: it comes last on its shelf. */
  owned?: boolean
  /** When a pre-order is sent. */
  ships?: string | null
  /** What it costs them, where being who they are brings a better price than its list price. */
  price?: Price | null
  /** A piece kept in a collection and not sold (the .VIP Private Collection: store/shared/collection.ts): the
   * collection's name, said where a price would be. It has no price and no lock. */
  kept?: string
  /** It needs them to log in: the words that say what for, and what Log In says when it is let down for it. */
  lock?: { says: string; asks: string }
  way: Way
}

/** What a book's cover is marked with, as Read marks it (apps/Books.tsx): how it stands for them, or that it is a pre-order. */
function bookTab(book: Product, mine: Order | undefined): Thing['tab'] {
  if (book.link) return undefined
  if (mine) return { text: mine.status === 'Pre-order' ? 'Pre-ordered' : mine.status === 'Requested' ? 'Requested' : 'You own this', mine: true }
  if (soldOut(book)) return { text: 'Sold out' }
  return book.status === 'Pre-order' || wayOf(book) === 'reserve' ? { text: 'Pre-order' } : undefined
}

/** A cover's own colors, for a book with no photograph: as Read draws one. */
const TONES = ['#1f3a5f', '#5a2a3c', '#2f4a3a', '#4a3a6a', '#6a4a22']
function Cover({ book, title, n }: { book?: Product | null; title: string; n: number }) {
  const shot = book ? shotsOf(book)[0] : undefined
  if (shot) return <img src={shot.small} srcSet={shot.set} sizes={shot.set && shot.aspect ? `${Math.round(Math.max(190, 254 * shot.aspect))}px` : undefined} alt="" loading="lazy" decoding="async" draggable={false} style={shot.at ? { objectPosition: shot.at } : undefined} />
  return (
    <span className="mv-drawn" aria-hidden style={{ background: `linear-gradient(160deg, ${TONES[n % TONES.length]}, #101114)` }}>
      <b>{title}</b>
      <small>{book?.by ?? 'Shrug'}</small>
    </span>
  )
}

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

export function MyVipApp() {
  // (in 2002, Change Era, it is drawn as that year would have had it)
  return useThen() ? <EraShop room="yours" /> : <MyVipToday />
}

function MyVipToday() {
  const isOpen = useStore(wm, (s) => s.wins.myvip.open)
  useEffect(() => {
    if (isOpen) wantShop()
  }, [isOpen])
  /** Who is logged in: their address; nobody (''); or not known yet (null). */
  const who = useStore(account, (s) => (s.status === 'member' ? s.email : s.status === 'checking' ? null : ''))
  const whom = useStore(forWhom, (s) => s)
  /** The store, or what is behind its cog. An address may ask for either (its door, below). */
  const [face, setFace] = useState<'store' | 'settings'>(() => (doors.get().myvip.at === CARD_PAGE || doors.get().myvip.at === SETTINGS_PAGE ? 'settings' : 'store'))
  const [part, setPart] = useState<Part>(() => partAt(doors.get().myvip.at) ?? 'read')
  /** The part that is giving way to the one picked, and which way they move, for as long as that takes. */
  const [moving, setMoving] = useState<{ from: Part; dir: 1 | -1 } | null>(null)
  // The frame behind the cog is made the first time it is looked at, and kept while the window is open (closed, the
  // window opens again at its beginning: os/reopen.ts)
  const [made, setMade] = useState(false)
  useEffect(() => {
    if (isOpen && face === 'settings' && !made) setMade(true)
  }, [isOpen, face, made])
  const frame = useRef<FrameHandle>(null)
  const [page, setPage] = useState<'card' | 'store'>('store')

  /** Someone the desk does not know, who has not said they would rather look round: the pane asks who they are.
   * (And anyone not logged in, once the window has been closed: it opens again on the pane, which is where it
   * begins. Dom, 2 Dec; os/forwhom.ts, `again`) */
  const unknown = who === '' && (whom.again || (!whom.email && !whom.later))
  // Someone logged in who is looking at it as somebody else: what is drawn is that somebody's (os/shop.ts, `lens`)
  const lookingAs = who ? whom.as : null
  const source = useMemo(() => (lookingAs === null ? null : { store: lens, as: `out:${lookingAs}` }), [lookingAs])
  const view: 'wait' | 'ask' | 'store' | 'settings' = face === 'settings' ? 'settings' : who === null ? 'wait' : unknown ? 'ask' : 'store'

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
    if (made && page === 'card') frame.current?.to(addressOf('yours'))
  }, [who, made, page])

  // Its door (os/doors.ts): an address that names the card (`?open=vip&at=card`, which is what the card on the
  // page behind the cog carries as a link) opens the window on the card's own page; one that names that page
  // (`at=settings`, which is where a store's receipt leads) opens on it; and one that names a part of the
  // store (`at=own`) opens the store on that part. And what it is showing is said, for the desk's address to follow
  useDoor('myvip', (at) => {
    const named = partAt(at)
    if (named) return (setFace('store'), setMoving(null), setPart(named))
    if (at !== CARD_PAGE && at !== SETTINGS_PAGE) return
    setFace('settings')
    // (the frame not made yet is made on the page asked for, below; one on the page asked for is left as it is)
    if (at === CARD_PAGE) frame.current?.to(CARD)
    else if (page === 'card') frame.current?.to(addressOf('yours'))
  })
  useEffect(() => shows('myvip', view === 'settings' ? (page === 'card' ? CARD_PAGE : SETTINGS_PAGE) : view === 'store' && part !== 'read' ? part : null), [view, page, part])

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
    if (account.get().status === 'member') open(way)
  }, [loggingIn, who])
  const press = (thing: Thing) => {
    // (someone logged in, looking as somebody else, is shown that somebody's locks, and is not asked to log in
    // for them: what is pressed opens in its own store, for them as they are)
    if (!thing.lock || lookingAs !== null) return open(thing.way)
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
  // ---- Who it is picked for changes (a new address, "View as a visitor", logging in or out): what was shown
  // stays, dimmed, until the store has answered for the new one, which then comes in with the short fade the
  // three parts give way by. Nothing is loaded again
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
  // (Left and Right go along the three, Home and End to their ends, and what the keyboard lands on is picked:
  // the control's own doing, storefront.tsx)

  // The keyboard is not left nowhere as the window turns from one face to another: the store takes it from the
  // pane (as it has it when the window opens on it), the way back from the cog, and the cog from the way back.
  // (Only where it had been in this window, and has nowhere to be: it is never taken from anything else.)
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
      else if (view === 'settings') focusFirst(root.querySelector('.storeback'))
      else if (before === 'settings') focusFirst(root.querySelector('.mv-cog'))
      else focusFirst(root.querySelector('.mv'))
    })
    return () => cancelAnimationFrame(frameOf)
  }, [view])

  const bar = (
    <div className="storebar mvbar" ref={win}>
      {/* (behind the cog the bar's head is the way back, as a store's is from a thing's page: Dom, 1 Dec, "Simple
          back button within all stores". From the card's own page it leads to the page the card is on) */}
      {view === 'settings' ? (
        page === 'card' ? (
          <StoreBack to="Settings" onBack={() => frame.current?.to(addressOf('yours'))} />
        ) : (
          <StoreBack to={APPS.myvip.name} onBack={() => setFace('store')} />
        )
      ) : (
        <span className="storebar__name">{APPS.myvip.name}</span>
      )}
      {view === 'store' ? (
        // Read, Write and Own: one control of three parts, as a Mac sets a window's views out in its toolbar, in
        // the middle of the window's head. The lit part slides from the one to the other
        // (it is the stores' one control now, drawn and keyed in one place: storefront.tsx, StoreParts. Read's Book
        // Store has it for Home and Catalog. It was drawn here, and this was the only one)
        <StoreParts className="mv-seg" label="What .VIP shows" parts={PARTS} at={part} onPick={choose} name="mv" panel="mv-panel" />
      ) : (
        <span className="storebar__says" />
      )}
      {view === 'store' && (
        <div className="mv-end">
          <ViewingAs />
          {/* (Dom, 1 Dec: "Put a settings cog top right inside My VIP for the existing page". It is the last thing in the bar) */}
          <button type="button" className="mv-cog" aria-label="Settings: your card, orders and address" title="Settings" onClick={() => setFace('settings')}>
            <Settings size={18} strokeWidth={1.8} aria-hidden />
          </button>
        </div>
      )}
    </div>
  )

  return (
    <Window className="app storewin myvip" data-face={view} lightsSize="large" lead={bar} body={{ className: 'storewin__body myvip__body' }}>
      {view === 'ask' && <Ask onPart={(named) => (notNow(), setMoving(null), setPart(named))} />}
      {view === 'store' && (
        // (it takes the keyboard as the window opens, as Read's shelf does, and wears no ring for it)
        <ShopSource.Provider value={source}>
          <section className="mv" ref={scroller} data-autofocus tabIndex={-1} aria-label="The store, picked for you">
            <Who />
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
      {/* Behind the cog: the store's own page for what is a member's, as it always was, and the card's own page
          behind the card on it. It is kept while the store is looked at, so that it is where it was left */}
      {made && (
        <div className="mv-settings" hidden={view !== 'settings'}>
          <StoreFrame ref={frame} room="yours" title="Settings: your card, orders and address" first={doors.get().myvip.at === CARD_PAGE ? CARD : undefined} onPage={setPage} />
        </div>
      )}
    </Window>
  )
}

/** The pane for someone the desk does not know: one field, as Apple asks for an Apple Account; and over it the
 * three apps .VIP brings together, each a way straight in on its part, as a visitor. */
function Ask({ onPart }: { onPart: (part: Part) => void }) {
  // (the address they gave before the window was closed is in the field, chosen: Return goes straight back in as
  // them, and another typed takes its place. os/forwhom.ts, `again`)
  const [typed, setTyped] = useState(() => forWhom.get().email ?? '')
  const [told, setTold] = useState('')
  const given = useRef(!!typed)
  const ok = wellFormed(typed)
  const go = () => {
    if (!giveAddress(typed)) setTold(typed.trim() ? 'That doesn’t look like an email address.' : 'Enter your email address.')
  }
  return (
    <form className="mv-ask" noValidate aria-labelledby="mv-ask-head" onSubmit={(e) => (e.preventDefault(), go())}>
      {/* The three apps, as the Dock and the desk draw them: one size, on one line, each with its name under it
          and nothing round it. Pressed, .VIP opens on that part for a visitor, as Not Now does */}
      <ul className="mv-ask__apps" aria-label={`What ${APPS.myvip.name} brings together`}>
        {PARTS.map((part) => (
          <li key={part.id}>
            <button type="button" className="mv-ask__app" data-part={part.id} onClick={() => onPart(part.id)}>
              <span className="mv-ask__icon" aria-hidden>
                <AppIcon id={APP_OF_PART[part.id]} />
              </span>
              <span className="mv-ask__name">{APPS[APP_OF_PART[part.id]].name}</span>
              <span className="sr-only">: look round as a visitor</span>
            </button>
          </li>
        ))}
      </ul>
      <h1 id="mv-ask-head">{APPS.myvip.name}</h1>
      <p id="mv-ask-says">Enter your email to see Shrug’s store picked for you. It doesn’t log you in.</p>
      <div className="mv-ask__field" data-filled={typed ? '' : undefined} data-bad={told ? '' : undefined}>
        <input
          id="mv-ask-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={typed}
          aria-describedby={told ? 'mv-ask-says mv-ask-told' : 'mv-ask-says'}
          aria-invalid={told ? true : undefined}
          data-autofocus
          onFocus={(e) => given.current && e.currentTarget.select()}
          onChange={(e) => ((given.current = false), setTyped(e.target.value), setTold(''))}
          // (Return does what the arrow does, and says what is wrong with an address that is not one: a form
          // whose button is asleep is not sent by it)
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), go())}
        />
        <label htmlFor="mv-ask-email">Email</label>
        <button type="submit" className="mv-ask__go" aria-label="Continue" disabled={!ok}>
          <ArrowRight size={17} strokeWidth={2} aria-hidden />
        </button>
      </div>
      {told && (
        <p className="mv-ask__told" id="mv-ask-told" role="alert">
          {told}
        </p>
      )}
      <button type="button" className="mv-ask__later" onClick={notNow}>
        Not Now
      </button>
    </form>
  )
}

/** "a" or "an", before a Role: an Investor, a Founder, an LP. */
const a = (word: string) => (/^([aeiou]|LP$)/i.test(word) ? 'an' : 'a')
/** What being at a listed domain brings, in a line: for someone logged in, and for an address that is only given.
 * The price it brings is said only where Read or Own shows one (`priced`): with the chair gone from Own (Dom, 2
 * Dec), a domain with no share of its own brings no price to anything left here, and the line does not promise one. */
function brings(listing: Listing, roles: string[] | null, priced: boolean): string {
  const price = listing.percent > 0 ? `${listing.percent}% off the VIP price` : `the price for ${listing.domain}`
  if (roles) return `${listing.domain} is on Shrug’s list. You’re on it${roles[0] ? ` as ${a(roles[0])} ${roles[0]}` : ''}${priced ? `, with ${price}` : ''}.`
  return `${listing.domain} is on Shrug’s list. Log in to join it${priced ? `, and to buy at ${price}` : ''}.`
}

/** What the store's shelves here still hold for whoever is looking, so that the head promises nothing they do not
 * (Dom, 2 Dec: with the chair gone from Own, its line that members pay less had nothing left under it): a price a
 * listed domain brings, shown on a book or a piece; a VIP price, under what someone not logged in pays; and
 * something kept for members, a book of the Library that is locked to a visitor. */
function useBehind() {
  const books = useShelf('books')
  const art = useShelf('art')
  const priceOf = usePrices()
  const costOf = useLibrary()
  const sold = [...(books?.products.filter((book) => !book.link) ?? []), ...(art ? pieces(art.products).filter((piece) => !keptIn(art.products, pieceOf(piece))) : [])]
  return {
    domain: sold.some((thing) => !!priceOf(thing).domain && !!better(priceOf(thing))),
    vip: sold.some((thing) => priceOf(thing).less),
    members: EDITIONS.some((edition) => costOf(edition.title).members && costOf(edition.title).state === 'locked'),
  }
}

/** The head of the store: who it is picked for. Their name, or the address they gave; and, where that address
 * is at a domain on Shrug's list, the domain and what it brings. Someone not logged in has Log In here, which
 * would bring them more. (Who it is picked for is changed at the bar's right, "Viewing as": ViewingAs, below.) */
function Who() {
  const me = useStore(account, (s) => (s.status === 'member' ? s : null))
  const given = useStore(forWhom, (s) => s.email)
  const as = useStore(forWhom, (s) => s.as)
  const listing = useListing()
  // (what their address brings is the store's to say: its line waits for the store's answer for them)
  const settled = useSettled()
  const behind = useBehind()
  // Someone logged in, looking at it as somebody else, is told so plainly, and that what they buy is still theirs
  if (me && as !== null) {
    const says = !settled ? '\u00a0' : `As ${as ? 'that address' : 'a visitor'} would see it, not logged in.${listing ? ` ${listing.domain} is on Shrug’s list${behind.domain ? ', so its price is shown, to be paid once they log in' : ''}.` : ''} What you buy is still at your own price.`
    return (
      <header className="mv-who" data-as="">
        <div>
          <small>Picked for</small>
          <h1 title={as || undefined}>{as || 'A visitor'}</h1>
          <p>{says}</p>
        </div>
        <div className="mv-who__keys">
          <button type="button" className="mv-key" onClick={() => lookAs(null)}>
            Back to my own
          </button>
        </div>
      </header>
    )
  }
  const name = me ? me.name.trim() || me.email : (given ?? 'A visitor')
  // (what logging in would bring a visitor, of what is here: the VIP price, what is kept for members, both or neither)
  const more = [behind.vip && 'the VIP price', behind.members && 'what is kept for members'].filter(Boolean).join(', and for ')
  const says = !settled ? '\u00a0' : me ? (listing ? brings(listing, me.roles, behind.domain) : me.name.trim() ? me.email : 'Logged in.') : given && listing ? brings(listing, null, behind.domain) : `Not logged in.${more ? ` Log in for ${more}.` : ''}`
  return (
    <header className="mv-who">
      <div>
        <small>Picked for</small>
        <h1 title={given && !me ? given : undefined}>{name}</h1>
        <p>{says}</p>
      </div>
      {!me && (
        <div className="mv-who__keys">
          <button type="button" className="mv-key" onClick={() => askLogIn(null)}>
            Log In
          </button>
        </div>
      )}
    </header>
  )
}

/** "Viewing as", at the bar's right end before the cog: who the store is picked for, an address or a visitor,
 * pressed for a popover (a Mac's: a small panel let down under what was pressed, with its point to it) that
 * takes another (Dom, 1 Dec: "they should see in the top right a 'Viewing as 'email''. This can be clicked to
 * switch, and they can enter a new email"). Its field has the address in it, chosen, so that what is typed
 * takes its place; the round arrow wakes when it is an address; Return gives it; Escape, or a press anywhere
 * else, puts it away. Under the field are the plain ways out: "View as a visitor", which forgets the address,
 * and, for someone logged in looking as somebody else, "Back to my own". None of it logs anyone in or proves
 * anything (os/forwhom.ts). A long address is cut at its end in the bar, and is whole in what it is called. */
function ViewingAs() {
  const me = useStore(account, (s) => (s.status === 'member' ? s.email : null))
  const whom = useStore(forWhom, (s) => s)
  /** Who it is picked for now: an address, or '' for a visitor. */
  const as = me !== null ? (whom.as ?? me) : (whom.email ?? '')
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [told, setTold] = useState('')
  const button = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const away = (refocus = true) => {
    setOpen(false)
    if (refocus) button.current?.focus()
  }
  useEffect(() => {
    if (!open) return
    field.current?.focus()
    field.current?.select()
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
    if (me !== null) lookAs(typed, me)
    else giveAddress(typed)
    away()
  }
  const visitor = () => {
    if (me !== null) lookAs('')
    else notNow()
    away()
  }
  const who = as ? `Viewing as ${as}` : 'Viewing as a visitor'
  return (
    <div className="mv-as-at">
      <button
        ref={button}
        type="button"
        className="mv-as"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? 'mv-as-pop' : undefined}
        aria-label={who}
        title={who}
        data-open={open || undefined}
        onClick={() => (open ? away(false) : (setTyped(as), setTold(''), setOpen(true)))}
      >
        <span className="mv-as__lead">Viewing as</span>{' '}
        <span className="mv-as__who">{as || 'a visitor'}</span>
        <ChevronDown size={14} strokeWidth={2.2} aria-hidden />
      </button>
      {open && (
        <div
          ref={pop}
          id="mv-as-pop"
          className="mv-pop"
          role="dialog"
          aria-label="View .VIP as"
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
                // (Return gives it, and says what is wrong with an address that is not one: a form whose button is
                // asleep is not sent by it)
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), go())}
              />
              <button type="submit" className="mv-pop__go" aria-label="Continue" disabled={!wellFormed(typed)}>
                <ArrowRight size={14} strokeWidth={2.2} aria-hidden />
              </button>
            </div>
            {told && (
              <p className="mv-pop__told" id="mv-as-told" role="alert">
                {told}
              </p>
            )}
            <div className="mv-pop__ways">
              {as !== '' && (
                <button type="button" className="mv-pop__way" onClick={visitor}>
                  View as a visitor
                </button>
              )}
              {me !== null && whom.as !== null && (
                <button type="button" className="mv-pop__way" onClick={() => (lookAs(null), away())}>
                  Back to my own
                </button>
              )}
            </div>
            {/* (in the demo only, in the manner of Log In's own line: what an address does here. Which domains are on
                Shrug's list is not said: a visitor of the real site is never told whose they are. It said "is shown
                its price" until the chair left Own, Dom, 2 Dec: no sample domain brings a price to anything left here) */}
            {ACCOUNT_DEMO && <p className="mv-pop__note">Demo: nothing is sent. An address at a listed domain is told so.</p>}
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

/** A shelf: its heading, perhaps a line under it, and its things, those that are theirs already last. */
function Shelf({ id, title, note, kind, things, press }: { id: string; title: string; note?: ReactNode; kind: Thing['kind']; things: Thing[]; press: (thing: Thing) => void }) {
  if (!things.length) return null
  const sorted = [...things.filter((thing) => !thing.owned), ...things.filter((thing) => thing.owned)]
  return (
    <section className="mv-shelf" data-shelf={id} aria-labelledby={`mv-${id}`}>
      <header>
        <h2 id={`mv-${id}`}>{title}</h2>
        {note}
      </header>
      <ol className={`mv-grid mv-grid--${kind}`}>
        {sorted.map((thing, n) => (
          <li key={thing.key} className="mv-thing" data-thing={thing.key} data-owned={thing.owned ? '' : undefined} data-locked={thing.lock ? '' : undefined} style={thing.shape ? ({ ['--a' as string]: thing.shape.toFixed(3) } as CSSProperties) : undefined}>
            <button type="button" className="mv-open" onClick={() => press(thing)}>
              <span className="mv-pic">
                {thing.picture}
                {thing.tab && (
                  <i className="mv-tab" data-mine={thing.tab.mine ? '' : undefined}>
                    {thing.tab.text}
                  </i>
                )}
                {thing.lock && (
                  <i className="mv-locked" aria-hidden>
                    <Lock size={13} strokeWidth={2.2} />
                  </i>
                )}
              </span>
              {/* (it is read out as one line: what is drawn apart is said with a stop between) */}
              {thing.tab && <span className="sr-only">. </span>}
              <b>{thing.name}</b>
              {thing.by && <span className="sr-only">, </span>}
              {thing.by && <small>{thing.by}</small>}
              {/* (a pre-order says when it is sent: the day Shrug has named, or in two to three weeks) */}
              {thing.ships && <span className="sr-only">. </span>}
              {thing.ships && <small className="mv-ships">Ships {thing.ships}</small>}
              {/* (a price is on a thing's own page, in its own store: here only one that is theirs for being who
                  they are, under what it would have cost) */}
              {thing.price && thing.price.cents !== null && <span className="sr-only">. </span>}
              {thing.price && thing.price.cents !== null && (
                <span className="mv-price">
                  <b>{fmtCents(thing.price.cents)}</b>{' '}
                  <s>
                    <span className="sr-only">in place of </span>
                    {fmtCents(thing.price.over)}
                  </s>
                  <span className="sr-only">, </span>
                  <em>{thing.price.name}</em>
                </span>
              )}
              {thing.kept && <span className="sr-only">. </span>}
              {thing.kept && <span className="mv-kept">{thing.kept}</span>}
              {thing.lock && <span className="sr-only">. </span>}
              {thing.lock && (
                <span className="mv-lock">
                  <Lock size={12} strokeWidth={2.2} aria-hidden />
                  {thing.lock.says}
                </span>
              )}
              <span className="sr-only">
                . {n + 1} of {sorted.length}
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
  <ol className="mv-grid mv-grid--book" aria-busy="true" aria-label={says}>
    {[0, 1, 2, 3, 4].map((n) => (
      <li key={n} className="mv-thing mv-thing--wait" aria-hidden>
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

/** Read: the books. Shrug's own first, then the Library's, which are read here, then the ones it loves, which
 * are bought on Amazon: each as Read shows it (its photograph or its cover, its name, who it is by). */
function Read({ press }: { press: (thing: Thing) => void }) {
  const shelf = useShelf('books')
  const priceOf = usePrices()
  const costOf = useLibrary()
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
      by: book.link ? (book.by ?? undefined) : 'Made by Shrug',
      picture: <Cover book={book} title={book.name} n={n} />,
      tab: bookTab(book, mine),
      owned: !!mine,
      ships: book.link || mine ? null : shipsWhen(book, true),
      price: mine ? null : better(price),
      lock: mine ? undefined : priceLock(price, book.name),
      way: { app: 'books', at: book.id },
    }
  }
  // The Library's books are the reader's own, so they are here whatever the store says. One for members is
  // locked to someone not logged in, and says so
  const library = EDITIONS.map((edition, n): Thing => {
    const cost = costOf(edition.title)
    const of = books.find((book) => book.name.trim().toLowerCase() === edition.of) ?? null
    const locked = cost.state === 'locked'
    return {
      key: libraryDoor(edition.of),
      kind: 'book',
      name: edition.title,
      by: 'Made by Shrug',
      picture: <Cover book={of} title={edition.title} n={of ? books.indexOf(of) : n} />,
      tab: locked ? (cost.members ? undefined : POINTS ? { text: `${cost.points} points` } : undefined) : { text: cost.members ? 'Members' : cost.state === 'open' ? 'Unlocked' : 'Preview' },
      lock: locked && cost.members ? { says: 'Log in to read', asks: `Log in to read “${edition.title}”. It opens once you’re in.` } : undefined,
      way: { app: 'books', at: libraryDoor(edition.of) },
    }
  })
  const ours = books.filter((book) => !book.link)
  const theirs = books.filter((book) => !!book.link)
  return (
    <>
      {shelf.down && <Down />}
      <Shelf id="ours" title="Books from Shrug" kind="book" things={ours.map((book) => sold(book, books.indexOf(book)))} press={press} />
      <Shelf id="library" title="Library" note={<p>Read here, on screen.</p>} kind="book" things={library} press={press} />
      <Shelf id="loved" title="Books we love" note={<p>Bought on Amazon.</p>} kind="book" things={theirs.map((book) => sold(book, books.indexOf(book)))} press={press} />
    </>
  )
}

/** Own: the art, each piece once, by its artwork, as Own's shelf shows it. (The chair in its colors was a shelf
 * of its own here, under the art, with a line over it that members pay less, until Dom's note of 2 Dec: "remove
 * Workspace". It is sold in WS, at the same prices: store/shared/rules.ts keeps its cases, and the store's
 * tests hold them.) */
function Own({ press }: { press: (thing: Thing) => void }) {
  const art = useShelf('art')
  const priceOf = usePrices()
  if (!art) return <Waiting says="Opening Own" />
  const pieceThings = pieces(art.products).map((piece): Thing => {
    const face = faceOf(piece)
    const badge = shelfBadge(art.products, piece, art.orders)
    const mine = ownedAny(art.products, piece, art.orders)
    const price = priceOf(piece)
    const name = pieceOf(piece)
    // (a piece of the .VIP Private Collection is not sold: no price and no lock, whoever is looking, and its
    // collection's name where a price would be. Pressed, it opens on its page in Own, as any piece does. Dom, 1 Dec)
    const kept = keptIn(art.products, name)
    return {
      key: piece.id,
      kind: 'art',
      name,
      picture: face ? <img src={face.small} srcSet={face.set} sizes={face.set && face.aspect ? `${Math.round(Math.max(260, 420 * face.aspect))}px` : undefined} alt="" loading="lazy" decoding="async" draggable={false} /> : <span className="mv-drawn" aria-hidden />,
      shape: face?.aspect ?? 0.8,
      tab: badge ? { text: badge.text, mine: badge.tone === 'on' } : undefined,
      owned: mine,
      kept,
      price: mine || kept ? null : better(price),
      lock: mine || kept ? undefined : priceLock(price, name),
      way: { app: 'store', at: piece.id },
    }
  })
  return (
    <>
      {art.down && <Down />}
      <Shelf id="art" title="Art" kind="art" things={pieceThings} press={press} />
    </>
  )
}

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

/** Write: the essays. With none (Shrug has supplied none yet) it says so, and offers Write itself. */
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
      {/* Write itself: its icon, its name and what it is, as a way in */}
      <button type="button" className="mv-door" onClick={() => open({ app: 'write' })}>
        <span className="mv-door__icon" aria-hidden>
          <AppIcon id="write" />
        </span>
        <span>
          <b>Open {APPS.write.name}</b>
          <small>{APPS.write.blurb}</small>
        </span>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 3.5 10.5 8 6 12.5" />
        </svg>
      </button>
    </>
  )
}
