import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Settings } from 'lucide-react'
import { onShelf } from '../../store/shared/rules'
import { knownFace } from '../data/known-faces'
import { Window } from '../kit/window'
import { account, ACCOUNT_DEMO, askLogIn } from '../os/account'
import { caretAtEnd } from '../os/Account'
import { APPS, type AppId } from '../os/apps'
import { CARD_PAGE, CART_PAGE, doors, knock, SETTINGS_PAGE, shows, useDoor } from '../os/doors'
import { focusFirst, focusLost } from '../os/focus'
import { giveEmailOrCode, useGiven } from '../os/emailorcode'
import { clearView } from '../os/forwhom'
import { Face } from '../os/Face'
import { AppIcon } from '../os/icons'
import { launchApp } from '../os/launch'
import { shop, wantShop } from '../os/shop'
import { useStore } from '../os/store'
import { theme } from '../os/theme'
import { cartStep, useCartCount } from '../os/vipcart'
import { activeApp, wm } from '../os/wm'
import { addressOf, CARD, StoreBack, StoreFrame, type FrameHandle } from './storefront'
import { useThen } from '../os/era'
import { EraShop } from './EraShop'
import '../styles/desk/myvip.css'

// .VIP, the desk's window: the cart, and what is a member's (Dom, 8 Dec: "Multiple changes to VIP app. No longer
// browse products inside the VIP app. Landing page (nothing in cart) is just Welcome to .VIP. Visit our stores to
// get started. (three apps displayed below). No email/continue button here. Email goes into the top right where the
// card button is, and has the same functionality/design to the log in top right on the desktop. It becomes Email
// or Code… If you add something to your cart from anywhere, a notification button pops up on the VIP app icon
// instead of opening the app. Clicking on this loads a singular 'cart' page… Check out takes you to the previously
// designed right side of the page (with checkout information), Apple Pay just verifies and checks out on this page").
//
// Until then it was a store of its own (Read, Write and Own in its bar, each a shelf of pictures picked for whoever
// it was viewing as, and a thing's page inside it), and it asked for an email before it showed anything. Its faces now:
//
// - With nothing in the cart: "Welcome to .VIP", "Visit our stores to get started." and the three stores' icons
//   under them, Own, Read and WS, each opening its own window (`Welcome`). Nothing is asked here.
// - With something in the cart: the cart (store/src/Cart.tsx, the store's own page in a frame, `?k=yours&s=cart`):
//   each thing large, the sums, and "Check Out with Apple Pay" and "Check Out" at its foot. Apple Pay pays there and
//   then; Check Out is the form, a step of its own (os/vipcart.ts, `cartStep`), with "‹ Cart" in the bar for the way
//   back. Paid, the receipt stays until it is left ("Go to my VIP" is what is theirs, behind the cog).
// - Behind the cog, for someone logged in: the store's own page for what is a member's (store/src/Yours.tsx: their
//   card, account, orders, address, emails and support), with the card's own page behind the card on it. Its
//   address answers for anyone (`?open=vip&at=settings`, where a store's receipt leads), as it always did.
//
// At the bar's right end is "Email or Code" (`EmailOrCode`), drawn and behaving as Log In at the menu bar's right
// does (os/Account.tsx): its words in the bar, a sheet of the desk's glass let down under them with one field and
// Continue. An email is who .VIP views as (os/forwhom.ts: given, not proved) and a code is a code (os/emailorcode.ts);
// either prices the cart at once (os/vipcart.ts, `cartPricing`), and given on the welcome page opens Own. Once one is
// given the bar says it, with the chevron, and the sheet has it to change, or Clear.
//
// Something put in the cart from anywhere no longer opens this window (apps/storefront.tsx, `cart`): .VIP's icon
// counts it, in the Dock, on the desk and on the phone's Home Screen (os/vipcart.ts, `useCartCount`).
//
// It follows the desk's appearance, as Own does: the stores' black on the dark desk, white on the light one, and
// the store's pages inside it are dressed to match. Today's desk only: 2002 has its own (EraShop).

/** What .VIP is called, as the store's pages are told it when they are shown inside its window (?solo=). */
const HOST = { name: '.VIP', app: 'myvip' } as const
/** The stores the welcome page leads to (Dom, 8 Dec: "Visit our stores to get started. (three apps displayed below)"). */
const STORES: AppId[] = ['store', 'books', 'workspace']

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
  /** The front (the cart, or the welcome page), or what is behind its cog. An address may ask for either. */
  const [face, setFace] = useState<'front' | 'settings'>(() => (doors.get().myvip.at === CARD_PAGE || doors.get().myvip.at === SETTINGS_PAGE ? 'settings' : 'front'))
  // The frame behind the cog is made the first time it is looked at, and kept while the window is open
  const [made, setMade] = useState(false)
  useEffect(() => {
    if (isOpen && face === 'settings' && !made) setMade(true)
  }, [isOpen, face, made])
  const frame = useRef<FrameHandle>(null)
  const [page, setPage] = useState<'card' | 'store'>('store')
  /** How many things are in the cart, and where the cart is (os/vipcart.ts). */
  const inCart = useCartCount()
  const step = useStore(cartStep, (s) => s)
  // (a cart emptied from its own page, by Remove, is the welcome page again; a receipt stays until it is left)
  useEffect(() => {
    if (!inCart && step === 'checkout') cartStep.set('bag')
  }, [inCart, step])
  // (closed, the cart opens again at its own page, and not half way through its form: os/reopen.ts)
  useEffect(() => {
    if (!isOpen && cartStep.get() !== 'bag') cartStep.set('bag')
  }, [isOpen])
  // (and a window closed for good is gone with what it was showing: the receipt goes with it)
  useEffect(() => () => void (cartStep.get() !== 'bag' && cartStep.set('bag')), [])

  const view: 'wait' | 'welcome' | 'cart' | 'settings' = face === 'settings' ? 'settings' : inCart > 0 || step === 'done' ? 'cart' : who === null ? 'wait' : 'welcome'

  // Someone who logs out is nobody the desk knows: what was behind the cog was theirs, and the window is its front
  // again; the frame is taken off their card's page, back to the page that asks a visitor to log in
  const was = useRef(who)
  useEffect(() => {
    if (who === null || was.current === who) return
    const before = was.current
    was.current = who
    if (before === null || who !== '') return
    setFace('front')
    if (made && page === 'card') frame.current?.to(addressOf('yours'))
  }, [who, made, page])

  // Its door (os/doors.ts): an address that names the card (`?open=vip&at=card`, which is what the card on the
  // page behind the cog carries as a link) opens the window on the card's own page; one that names that page
  // (`at=settings`, where a store's receipt leads) opens on it; the cart (`at=cart`) is its front. An address of
  // a thing that .VIP once showed inside it (`at=art-2`, which a link of its page carried) opens that thing in its
  // own store's window: .VIP shows no things now. (It waits for the store's shelves, to know which store it is in.)
  const known = useStore(shop, (s) => s.status !== 'loading')
  useDoor(
    'myvip',
    (at) => {
      if (at === CARD_PAGE || at === SETTINGS_PAGE) {
        setFace('settings')
        // (the frame not made yet is made on the page asked for, below; one on the page asked for is left as it is)
        if (at === CARD_PAGE) frame.current?.to(CARD)
        else if (page === 'card') frame.current?.to(addressOf('yours'))
        return
      }
      setFace('front')
      if (at === CART_PAGE) return
      const now = shop.get()
      const store = now.status !== 'ready' ? null : onShelf(now.products, 'art').some((p) => p.id === at) ? 'store' : onShelf(now.products, 'books').some((p) => p.id === at) ? 'books' : null
      if (store) (knock(store, at), launchApp(store))
    },
    known,
  )
  useEffect(() => shows('myvip', view === 'settings' ? (page === 'card' ? CARD_PAGE : SETTINGS_PAGE) : null), [view, page])

  // A card has a name on it: someone logged in who has not yet said what they are called is asked, as .VIP
  // opens, before their card is anything to look at
  const nameless = useStore(account, (s) => s.status === 'member' && !s.name.trim())
  useEffect(() => {
    if (isOpen && nameless) askLogIn('name')
  }, [isOpen, nameless])

  // The keyboard is not left nowhere as the window turns from one face to another: the way back takes it, where
  // there is one, and otherwise the window's first stop. (Only where it had been in this window, and has nowhere
  // to be: it is never taken from anything else.)
  const win = useRef<HTMLDivElement>(null)
  const seen = useRef(`${view}:${step}`)
  useEffect(() => {
    const before = seen.current
    seen.current = `${view}:${step}`
    if (before === seen.current || activeApp(wm.get()) !== 'myvip') return
    const frameOf = requestAnimationFrame(() => {
      const root = win.current?.closest('.wf')
      if (!root || !(focusLost() || document.activeElement === root)) return
      focusFirst(root.querySelector('.storeback'), before.startsWith('settings') ? root.querySelector('.mv-cog') : null, root.querySelector('.mv-hello__app'), root.querySelector('.mv-eoc'))
    })
    return () => cancelAnimationFrame(frameOf)
  }, [view, step])

  /** Given on the welcome page, an email or a code opens Own (Dom, 8 Dec: "If you do it on the general viewer page,
   * it pops open the 'own' store"); on the cart, the prices change where they are. */
  const given = () => {
    if (view === 'welcome') launchApp('store')
  }

  const bar = (
    <div className="storebar mvbar" ref={win}>
      {/* (behind the cog, and on Check Out's form, the bar's head is the way back, as a store's is from a thing's
          page: Dom, 1 Dec, "Simple back button within all stores". From the card's own page it leads to the page
          the card is on) */}
      {view === 'settings' ? (
        page === 'card' ? (
          <StoreBack to="Settings" onBack={() => frame.current?.to(addressOf('yours'))} />
        ) : (
          <StoreBack to={APPS.myvip.name} onBack={() => setFace('front')} />
        )
      ) : view === 'cart' && step === 'checkout' ? (
        <StoreBack to="Cart" onBack={() => cartStep.set('bag')} />
      ) : (
        <span className="storebar__name">{APPS.myvip.name}</span>
      )}
      {view !== 'settings' && view !== 'wait' && (
        <div className="mv-end">
          <EmailOrCode onGiven={given} />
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
    <Window className="app storewin myvip" data-face={view} data-step={view === 'cart' ? step : undefined} data-look={look} lightsSize="large" lead={bar} body={{ className: 'storewin__body myvip__body' }}>
      {view === 'welcome' && <Welcome />}
      {/* The cart: the store's own page for it, in a frame, as a thing's page was shown inside (?solo=.VIP), dressed as
          the window is. It is made afresh each time the cart is come to */}
      {view === 'cart' && (
        <div className="mv-inside mv-cart">
          <StoreFrame room="yours" host={HOST} title="Cart, in .VIP" first={`${addressOf('yours')}&s=cart&solo=${encodeURIComponent(HOST.name)}`} dress={{ look }} />
        </div>
      )}
      {/* Behind the cog: the store's own page for what is a member's, as it always was, and the card's own page
          behind the card on it. It is kept while the front is looked at, so that it is where it was left */}
      {made && (
        <div className="mv-settings" hidden={view !== 'settings'}>
          <StoreFrame ref={frame} room="yours" title="Settings: your card, orders and address" first={doors.get().myvip.at === CARD_PAGE ? CARD : undefined} onPage={setPage} dress={{ look }} />
        </div>
      )}
    </Window>
  )
}

/** The welcome page, with nothing in the cart (Dom, 8 Dec: "Landing page (nothing in cart) is just Welcome to .VIP.
 * Visit our stores to get started. (three apps displayed below). No email/continue button here"): the words, and
 * under them the three stores' icons as the Dock and the desk draw them, each opening its own window. */
function Welcome() {
  return (
    <section className="mv-ask mv-hello" aria-labelledby="mv-hello-head">
      <h1 id="mv-hello-head">Welcome to .VIP</h1>
      <p className="mv-ask__lead">Visit our stores to get started.</p>
      <ul className="mv-ask__apps mv-hello__apps" aria-label="Our stores">
        {STORES.map((id) => (
          <li key={id}>
            <button type="button" className="mv-ask__app mv-hello__app" data-app={id} onClick={() => launchApp(id)}>
              <span className="mv-ask__icon" aria-hidden>
                <AppIcon id={id} />
              </span>
              <span className="mv-ask__name">{APPS[id].name}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** "Email or Code", at the bar's right end before the cog (Dom, 8 Dec: "Email goes into the top right where the card
 * button is, and has the same functionality/design to the log in top right on the desktop. It becomes Email or
 * Code. Adding Email or Code shows the 'Viewing as' but instead of that it just shows the Email or the Code with a
 * dropdown, like we have it now"). As Log In at the menu bar's right is (os/Account.tsx, AccountItem): its words,
 * pressed, let down a sheet of the desk's glass under them, with the keyboard in its field; a press anywhere else,
 * or Escape, puts it away. In the sheet: one field, Continue, and what was wrong with what was typed. Once something
 * is given the bar says it (an address with its owner's picture where Shrug knows them, data/known-faces.ts) and a
 * chevron, and the sheet has it in its field to change, and Clear, which forgets it. */
function EmailOrCode({ onGiven }: { onGiven: () => void }) {
  const given = useGiven()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [told, setTold] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLButtonElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const away = (refocus = true) => {
    setOpen(false)
    if (refocus) title.current?.focus()
  }
  useEffect(() => {
    if (!open) return
    const input = field.current
    if (input) (input.focus(), caretAtEnd(input))
    // Away from it, or Escape, puts it away (as the Log In sheet is put away)
    const down = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const keys = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      away()
    }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('keydown', keys, true)
    return () => {
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('keydown', keys, true)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const go = async (e: { preventDefault(): void }) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setTold('')
    const got = await giveEmailOrCode(typed)
    setBusy(false)
    if ('said' in got) return setTold(got.said)
    away()
    onGiven()
  }
  const clear = () => {
    clearView()
    setTyped('')
    away()
  }
  const face = given?.email ? knownFace(given.email) : null
  return (
    <div ref={box} className="mv-eoc-at">
      <button ref={title} type="button" className="mv-eoc" data-open={open || undefined} data-given={given ? '' : undefined} aria-haspopup="dialog" aria-expanded={open} aria-label={given ? `Email or Code: ${given.text}` : undefined} title={given?.text} onClick={() => (open ? away(false) : (setTyped(given?.text ?? ''), setTold(''), setOpen(true)))}>
        {face && <Face picture={{ url: face }} size={18} />}
        <span className="mv-eoc__text">{given ? given.text : 'Email or Code'}</span>
        {given && <ChevronDown size={14} strokeWidth={2.2} aria-hidden />}
      </button>
      {open && (
        <div className="account mv-eoc__sheet" role="dialog" aria-label="Email or Code">
          <form className="account__form" noValidate onSubmit={(e) => void go(e)}>
            <h2 className="account__head">Email or Code</h2>
            <label className="account__field">
              <span className="sr-only">Email or code</span>
              <input ref={field} type="text" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="Email or code" value={typed} aria-invalid={told ? true : undefined} aria-describedby={told ? 'mv-eoc-told' : undefined} onChange={(e) => (setTyped(e.target.value), setTold(''))} />
            </label>
            <button type="submit" className="account__go" disabled={busy || !typed.trim()}>
              {busy ? 'One moment…' : 'Continue'}
            </button>
            {told && (
              <p className="account__said" id="mv-eoc-told" role="alert">
                {told}
              </p>
            )}
            {given && (
              <button type="button" className="account__link" onClick={clear}>
                Clear
              </button>
            )}
            {ACCOUNT_DEMO && <p className="account__note">Demo: nothing is sent.</p>}
          </form>
        </div>
      )}
    </div>
  )
}
