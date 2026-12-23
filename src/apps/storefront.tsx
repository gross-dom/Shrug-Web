import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronLeft } from 'lucide-react'
import { POINTS } from '../../store/shared/rules'
import { PointsMark } from '../../store/src/brand'
import type { Desk, Dress, Room, StoreInWindow } from '../../store/src/desk'
import { account, askLogIn, refreshAccount } from '../os/account'
import type { AppId } from '../os/apps'
import { launchApp } from '../os/launch'
import { openProfile } from './Profile'
import { checkingOut, lastAnswer, loadShop, looked, tailoredNow, useTailored } from '../os/shop'
import { useStore } from '../os/store'
import { focusApp, wm } from '../os/wm'
import { forWhom, giveAddress, lookAs } from '../os/forwhom'
import { cartLines } from '../../store/src/cart'
import { postToShrug } from '../phone/apps/outbox'
import { cartPricing, cartStep } from '../os/vipcart'

// The store's own pages, in a frame, for whichever of the desk's windows sells something.
//
// There is one store (store/): one catalogue, one checkout, one address on file, one balance of points. On
// the desk it is sold from three places, each with its own things and nothing of the others': art in
// ArtStore, books in Books, chairs in Workspace. What is a member's (their card, their points, orders and
// address) is in a fourth, My VIP. Each of those windows shows the store's pages for its
// own room (`?k=art`, `books`, `chairs`, `yours`), in a frame, so that buying is the same everywhere and
// nothing about it is written twice. The pages are served by this site, at /vip/store/, which is what lets
// one login do for all of them.
//
// What the desk and the pages say to each other is in store/src/desk.ts. The desk leaves `shrugDesk` on its
// own window for every frame to ask of; each frame says which room it is when it speaks.

export const CARD = '/vip/'
export const SHELVES = '/vip/store/'
export type Place = { section: 'store' | 'yours'; product: string | null }
export type { Room }

/** The desk's window for each room. */
export const APP_OF: Record<Room, AppId> = { art: 'store', books: 'books', chairs: 'workspace', yours: 'myvip' }

/** Where a room's pages are: its front, or one product in it. */
export const addressOf = (room: Room, product?: string | null) => `${SHELVES}?k=${room}${product ? `&p=${encodeURIComponent(product)}` : ''}`

// ---- What the desk leaves for the pages in a frame to ask of it

const rooms: Partial<Record<Room, { at: (place: Place) => void; reload: () => void; dress?: () => Dress | undefined; zoomBy?: (by: number) => void }>> = {}
/** And the windows that show one thing of a room's and sell it there (ModRetro's, which has a book), by name. */
const hosts: Record<string, { at: (place: Place) => void; reload: () => void; dress?: () => Dress | undefined } | undefined> = {}
const desk: Desk = {
  // Log In is the desk's one sheet, and on a phone the phone's (src/phone/LogIn.tsx): asked for, either comes
  logIn: (why) => askLogIn(why === 'request' ? 'request' : why === 'price' ? 'price' : null),
  // Points were spent in one room, or someone logged out there: the desk's own figures are asked for again,
  // and so is every other room's, since the balance and the orders are the same ones everywhere
  changed: () => {
    void refreshAccount()
    void loadShop()
    for (const room of [...Object.values(rooms), ...Object.values(hosts)]) room?.reload()
  },
  // (a window that shows one thing of a room's is told of its own pages, and not the room's own window: `host`)
  at: (place, room, host) => {
    // (counted, os/shop.ts: a product's own page has come onto the screen)
    if (place.product && room !== 'yours') looked(place.product, room)
    ;(host ? hosts[host] : rooms[room])?.at(place)
  },
  // (My VIP, asked for from a store's receipt, "View in My VIP", is what is theirs, where the order is: My Profile
  // since Dom's note of 9 Dec, where it was the page behind .VIP's cog. apps/Profile.tsx)
  // (a phone's My VIP is a screen of the phone's own, and has no such door)
  open: (room) => (room === 'yours' && !wm.get().compact ? openProfile() : launchApp(APP_OF[room])),
  get phone() {
    return wm.get().compact
  },
  // (how the window a room's pages are in asks them to be dressed: Own's face, and its appearance)
  // (and a window that shows one thing of a room's, .VIP's, dresses the pages it shows as it is dressed itself)
  dressOf: (room, host) => (host ? hosts[host] : rooms[room])?.dress?.(),
  // (a pinch over Own's Cinematic moves the zoom in its window's bar: store/src/Mosaic.tsx)
  zoomBy: (by) => rooms.art?.zoomBy?.(by),
  // (who the desk knows them as, and the way a request reaches Shrug: the .VIP Private Collection's, store/src/collection.tsx)
  known: () => {
    const now = account.get()
    return now.status === 'member' ? now.email : forWhom.get().email
  },
  ask: (fields) => postToShrug(fields),
  // The cart (store/src/cart.ts, Cart.tsx): something has just been put in it. Until 8 Dec that opened .VIP's window
  // on its cart (Dom, 2 Dec: "This should automatically open the VIP app 'cart'"); now nothing opens, and .VIP's icon
  // counts what is in it instead (Dom, 8 Dec: "If you add something to your cart from anywhere, a notification button
  // pops up on the VIP app icon instead of opening the app": os/vipcart.ts, `useCartCount`, os/Dock.tsx). The page
  // that put it there says so at its own button (Product.tsx). (Counted, os/shop.ts: a checkout begun, of the thing
  // just put in it. A phone's store is the phone's own, and buys in its tray: src/phone/apps/Buying.tsx)
  cart: () => {
    const last = cartLines().at(-1)
    if (last) checkingOut(last.product)
    // (a receipt still in .VIP's window is for a cart that is gone: the new one is the cart's own page)
    if (cartStep.get() === 'done') cartStep.set('bag')
  },
  // What .VIP's cart is priced by, and where it is (os/vipcart.ts): the cart's page follows both
  pricing: cartPricing,
  cartStep,
  // The address that has just paid for the cart is the one .VIP views as from now on ("auto selects the email
  // address"), kept as .VIP keeps the address it is given (os/forwhom.ts): for someone not logged in, as the
  // address they gave it (their payment makes their account, and they are logged in to it). Someone logged in
  // paid as themselves, wherever their receipt went and whoever .VIP was being looked at as: it is themselves
  // again, where their order is (Dom, 3 Dec, of who .VIP is viewing as after checking out. Until then .VIP was
  // left looking as the address typed in Email, which for someone logged in is only where the receipt goes).
  // With `open`, "Go to my VIP": what is theirs, where the order is, which is My Profile (apps/Profile.tsx: Dom, 9
  // Dec, where it was what was behind .VIP's cog, and until 8 Dec .VIP's Read part). Their payment has logged them in,
  // so it is theirs; .VIP is left at its front
  viewAs: (email, open) => {
    const now = account.get()
    if (now.status === 'member') lookAs(null)
    else giveAddress(email)
    if (open) {
      cartStep.set('bag')
      openProfile()
    }
  },
  // (what the desk already has of the store: a frame's pages are first drawn from it, and ask again themselves)
  had: () => lastAnswer(),
  // (and what is put first for whoever is looking, which only the desk knows: os/shop.ts. Each frame is told
  // again when it changes, below)
  tailored: () => tailoredNow(),
}
if (typeof window !== 'undefined') (window as Window & { shrugDesk?: Desk }).shrugDesk = desk

/** Checkout, as the store's pages draw it (store/src/Product.tsx): since Dom's third list of 2 Dec only what costs
 * nothing to pay has one there (what has money to pay goes in the cart, in .VIP: `desk.cart`, above, counts it). */
const CHECKOUT = 'section[aria-label="Checkout"]'
/** Counts a checkout begun (os/shop.ts). Beginning one is the page's own business, and it does not tell the
 * desk, so it is seen from here: its section coming onto a page of the store that did not have it. */
function watchCheckout(within: Window, room: Room, tell?: (on: boolean) => void) {
  if (room === 'yours') return
  let on = !!within.document.querySelector(CHECKOUT)
  tell?.(on)
  new MutationObserver(() => {
    const now = !!within.document.querySelector(CHECKOUT)
    if (now && !on) checkingOut(new URLSearchParams(within.location.search).get('p') ?? '', room)
    // (and the window the pages are in is told, where it has asked: ModRetro's bar has something it does not
    // show over a checkout)
    if (now !== on) tell?.(now)
    on = now
  }).observe(within.document.body, { childList: true, subtree: true })
}

export interface FrameHandle {
  /** Shows a product of this room, or its front. */
  go(product: string | null): void
  /** Takes the frame to another page altogether (back from the card's page to My VIP's). */
  to(src: string): void
  /** Has the pages drawn in a color (Workspace's: a chair's own). */
  tint(color: string | null): void
}

/** A room's pages, in a frame that fills what it is put in. The window it is in is told where the pages are
 * (`onAt`: a product, or the front) and which page the frame has come to (`onPage`: the card's, or the store's). */
export const StoreFrame = forwardRef<FrameHandle, { room: Room; title: string; first?: string; /** The window is not the room's own: its name (as the pages are told it, ?solo=) and which app it is. */ host?: { name: string; app: AppId }; onAt?: (place: Place) => void; onPage?: (page: 'card' | 'store') => void; /** Told when the pages come to a checkout, and when they leave it. */ onCheckout?: (on: boolean) => void; /** Asked by the pages to move the window's zoom (a pinch: store/src/desk.ts, `zoomBy`). */ onZoomBy?: (by: number) => void; /** How the pages are asked to be dressed: a face of the front, light or dark (store/src/desk.ts, Dress). Own asks; a window that does not has them as they were drawn. */ dress?: Dress }>(
  function StoreFrame({ room, title, first, host, onAt, onPage, onCheckout, onZoomBy, dress }, handle) {
    const solo = host ? `&solo=${encodeURIComponent(host.name)}` : ''
    const frame = useRef<HTMLIFrameElement>(null)
    // (who is logged in, and what they are called: the pages show both, a name on a card for one, so they ask
    // the server again when either changes. Someone new gives their name a step after they are logged in)
    const who = useStore(account, (s) => (s.status === 'member' ? `${s.email}|${s.name.trim()}` : s.status === 'anon' ? '' : null))
    const [src] = useState(() => first ?? addressOf(room))
    const page = useRef<'card' | 'store'>('store')
    const heard = useRef({ onAt, onPage, onCheckout, onZoomBy, dress })
    heard.current = { onAt, onPage, onCheckout, onZoomBy, dress }

    const inside = () => {
      try {
        return frame.current?.contentWindow as (Window & { shrugStore?: StoreInWindow }) | null
      } catch {
        return null
      }
    }
    useImperativeHandle(handle, () => ({
      go(product) {
        const within = inside()
        if (within?.shrugStore && page.current === 'store') within.shrugStore.go({ section: room === 'yours' ? 'yours' : 'store', product })
        else if (frame.current) frame.current.src = addressOf(room, product) + solo
      },
      to(next) {
        if (frame.current) frame.current.src = next
      },
      tint(color) {
        inside()?.shrugStore?.tint(color)
      },
    }))

    useEffect(() => {
      const mine = {
        at: (place: Place) => heard.current.onAt?.(place),
        reload: () => inside()?.shrugStore?.reload(),
        dress: () => heard.current.dress,
        zoomBy: (by: number) => heard.current.onZoomBy?.(by),
      }
      if (host) hosts[host.name] = mine
      else rooms[room] = mine
      return () => {
        if (host) delete hosts[host.name]
        else delete rooms[room]
      }
    }, [room, host?.name]) // eslint-disable-line react-hooks/exhaustive-deps
    // (the pages ask how they are dressed as they are drawn, `desk.dressOf`; told again whenever it changes)
    useEffect(() => {
      if (dress) inside()?.shrugStore?.dress?.(dress)
    }, [dress?.face, dress?.look, dress?.per]) // eslint-disable-line react-hooks/exhaustive-deps
    // (and so with what is put first for whoever is looking, `desk.tailored`: an address given to .VIP, a log-in,
    // or the whitelist changed in Settings. Dom, 23 Dec: "Apply in stores")
    const view = useTailored()
    const viewKey = JSON.stringify(view)
    useEffect(() => {
      inside()?.shrugStore?.tailor?.(view)
    }, [viewKey]) // eslint-disable-line react-hooks/exhaustive-deps

    // Each page the frame comes to: which it is, and what the window needs of it. A press inside the frame is a
    // press on this window, and anything done in there keeps the screen saver away
    const loaded = () => {
      const within = inside()
      if (!within) return
      let path = ''
      try {
        path = within.location.pathname
      } catch {
        return
      }
      const came = page.current
      page.current = path.startsWith(SHELVES) ? 'store' : 'card'
      // The card's page has a way on to the store as a whole, which is not a room of anybody's: whoever takes
      // it is put back in this one, and the desk's own figures, and every other room's, are asked for again
      if (page.current === 'store' && !new URLSearchParams(within.location.search).has('k')) {
        if (frame.current) frame.current.src = addressOf(room) + solo
        if (came === 'card') desk.changed()
        return
      }
      heard.current.onPage?.(page.current)
      if (page.current === 'store') watchCheckout(within, room, (on) => heard.current.onCheckout?.(on))
      else heard.current.onCheckout?.(false)
      const stir = () => window.dispatchEvent(new Event('wheel'))
      // (a phone has no windows to bring to the front)
      within.addEventListener('pointerdown', () => (wm.get().compact || focusApp(host?.app ?? APP_OF[room]), stir()), true)
      within.addEventListener('pointermove', stir, { passive: true })
      within.addEventListener('keydown', stir, true)
      within.addEventListener('wheel', stir, { passive: true })
    }

    // Whoever is logged in has changed (the desk's Log In, or Log Out), or what they are called: the pages ask the server again
    const was = useRef(who)
    useEffect(() => {
      if (who === null || was.current === who) return
      const before = was.current
      was.current = who
      if (before !== null) inside()?.shrugStore?.reload()
    }, [who])

    return <iframe ref={frame} className="storewin__frame" title={title} src={src} onLoad={loaded} />
  },
)

/** The way back, in a store's bar (Dom, 1 Dec: "Simple back button within all stores… Niv didn't know that
 * clicking the name would take him back. We have it inside Books but not ModRetro. Unify."). It is the one
 * Read had on a book's page, a chevron and where it leads, and every store has this same one whenever it is
 * on anything but its front: Own and ModRetro on a thing's page and its checkout, Read on a book's page and
 * in the reader, Workspace at each depth, My VIP on the card's page. It stands at the bar's left, after the
 * window's lights, where the store's name stands on its front; so the name is nowhere the only way back.
 * `to` is where it leads, as it is called there ("Own", "Book Store", "Matte Leather"). It is read out as
 * "Back to Own". Its look is one rule (styles/apps.css, .storeback): a window with a ground of its own
 * (Workspace's color) says only what ink it is drawn in. */
export function StoreBack({ to, onBack, className }: { to: string; onBack: () => void; /** A name of the window's own for it, beside the one it has everywhere. */ className?: string }) {
  return (
    <button type="button" className={className ? `storeback ${className}` : 'storeback'} onClick={onBack}>
      <ChevronLeft size={18} strokeWidth={2.2} aria-hidden />
      <span className="sr-only">Back to </span>
      {to}
    </button>
  )
}

/** The faces of a store, in the middle of its bar: one control of two or three parts, which changes what the
 * window holds (Dom, 1 Dec: Read's Book Store has Home and Catalog, Own is to have Cinematic, Gallery and
 * Catalog, and "This design system is consistent throughout the product"). It is the control My VIP has for
 * Read, Write and Own, made the stores' one: a Mac's segmented control, a track with one lit segment that
 * slides from the part that was picked to the one that is. To the keyboard it is a list of tabs: one stop,
 * Left and Right along the parts, Home and End to their ends, and what the keyboard lands on is picked, as a
 * Mac's control picks it. Its look is one rule (styles/apps.css, .storeparts), which also sets it in the
 * middle of the window, and not of what the bar has left after the window's lights: a window whose bar is
 * not the stores' black says only what it is drawn in (--storeparts-track and the three beside it).
 * `name` is the window's own short name for it: each part's id is `<name>-tab-<part's id>`, which is what the
 * panel the parts change (`panel`, its id) is labelled by. */
export function StoreParts<Part extends string>({ label, parts, at, onPick, name, panel, className }: { /** What the control is, read out: "What My VIP shows". */ label: string; /** The parts, in their order: what each goes by, and the word on it. */ parts: readonly { id: Part; name: string }[]; /** The part that is picked. */ at: Part; onPick: (part: Part) => void; name: string; panel: string; /** A name of the window's own for it, beside the one it has everywhere. */ className?: string }) {
  const on = Math.max(0, parts.findIndex((part) => part.id === at))
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const to = e.key === 'ArrowRight' ? (on + 1) % parts.length : e.key === 'ArrowLeft' ? (on - 1 + parts.length) % parts.length : e.key === 'Home' ? 0 : e.key === 'End' ? parts.length - 1 : -1
    if (to < 0) return
    e.preventDefault()
    onPick(parts[to]!.id)
    e.currentTarget.querySelector<HTMLElement>(`[data-part="${parts[to]!.id}"]`)?.focus()
  }
  return (
    <div className={className ? `storeparts ${className}` : 'storeparts'} role="tablist" aria-label={label} style={{ ['--n' as string]: parts.length, ['--at' as string]: on }} onKeyDown={keys}>
      {/* (the lit segment has the window's own name too, where the control has one: `mv-seg__lit` in My VIP) */}
      <span className={className ? `storeparts__lit ${className}__lit` : 'storeparts__lit'} aria-hidden />
      {parts.map((part) => (
        <button key={part.id} type="button" role="tab" id={`${name}-tab-${part.id}`} data-part={part.id} aria-selected={at === part.id} aria-controls={panel} tabIndex={at === part.id ? 0 : -1} onClick={() => onPick(part.id)}>
          {part.name}
        </button>
      ))}
    </div>
  )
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

/** Their points, at the end of a store's bar: the mark and the figure. It opens My VIP, where they are kept.
 * A visitor has none, and nothing is drawn where it would be (Log In is in the menu bar). */
// (With points off, store/shared/rules.ts, nobody has any: nothing is drawn there for anyone, and nothing
// stands in its place. Dom, 1 Dec: "Remove points within the product entirely".)
export function Balance({ className }: { className?: string }) {
  return POINTS ? <Wallet className={className} /> : <span />
}
function Wallet({ className = 'storebar__wallet' }: { className?: string }) {
  const points = useStore(account, (s) => (s.status === 'member' ? s.points : null))
  const shown = useCount(points ?? 0)
  if (points === null) return <span />
  return (
    <button type="button" className={className} aria-label={`Your balance: ${points.toLocaleString('en-US')} points, in .VIP`} onClick={() => launchApp('myvip')}>
      <PointsMark size={16} />
      <span aria-hidden>{shown.toLocaleString('en-US')}</span>
    </button>
  )
}
