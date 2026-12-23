import { soldAs, type Sold } from '../../store/shared/events'
import { LIBRARY, onShelf, POINTS, priceFor, type Listing, type Order, type Price, type Product, type Shelf, type Update, type Viewer } from '../../store/shared/rules'
import { server, shopOf, type Backend, type Shop as StoreShop, type StoreAnswer, type Who } from '../../store/src/backend'
import { shelfFirst, type Tailored } from '../../store/shared/views'
import { createContext, useContext } from 'react'
import { account, storeBeingTold, storeTold } from './account'
import { demoTailored } from './demo-domains'
import { forWhom, givenAddress } from './forwhom'
import { createStore, useStore, type Store } from './store'
import { track } from './track'

// The catalogue, as the desk's own windows read it.
//
// Books and Workspace show what they sell in their own way (a shelf of covers; the chair in a studio), and
// only hand over to the store's pages when something is to be bought. What there is, what it costs and what
// someone already has of it are the store's to say, so they ask the store: the same answer its own pages are
// drawn from (/api/store), or, in the demo, the same stand-in (store/src/demo.ts). A visitor is sent a chair
// without its price, which is for someone logged in (store/shared/rules.ts, `forVisitor`).
//
// A phone's stores are drawn here altogether (src/phone/apps/Shop.tsx and its neighbours: the shelf, a
// product's page, checkout and My VIP are the phone's own screens, with no frame), so they read more of the
// same answer: who the member is to the store (their address on file, their number), what is theirs to
// read, and the key a payment is taken with. They buy through `backend`, which is the store's server, or
// in the demo its stand-in: the same one the store's own pages use.

const LIVE = import.meta.env.VITE_ACCOUNT === 'live'

export type Shop = { status: 'loading' } | { status: 'down' } | { status: 'ready'; visiting: boolean; products: Product[]; orders: Order[]; member: Who | null; updates: Update[]; stripeKey: string; /** It takes a code or a referral at checkout. */ promos?: boolean; /** What each thing costs whoever is looking, where the store said (store/src/backend.ts, `Priced`), and the listed domain their address is at. */ prices: Record<string, Price> | null; listing: Listing | null; /** What .VIP puts first for them, where their address is on the whitelist and its view puts anything first (store/shared/views.ts). */ view: Tailored | null; /** Who it was asked as (`askingAs`). */ as: string }
export const shop = createStore<Shop>({ status: 'loading' })

/** What the store is asked through: its server, or the demo's stand-in for it (fetched when first asked of). */
const behind: Promise<Backend> | null = LIVE ? Promise.resolve(server) : null
let stood: Promise<Backend> | null = null
const real = (): Promise<Backend> => behind ?? (stood ??= import('../../store/src/demo').then((m) => m.demo))
export const backend: Backend = {
  store: async (given, visiting) => (await real()).store(given, visiting),
  order: async (asked) => (await real()).order(asked),
  pay: async (asked) => (await real()).pay(asked),
  paid: async (payment, asked) => (await real()).paid(payment, asked),
  promo: async (typed) => (await real()).promo(typed),
  address: async (shipTo) => (await real()).address(shipTo),
  emails: async (on) => (await real()).emails(on),
  view: async (update) => (await real()).view(update),
  download: async (update) => (await real()).download(update),
  phone: async (phone, code) => (await real()).phone(phone, code),
  signout: async () => (await real()).signout(),
}

/** Who the store is asked as: someone logged in, by their address; or nobody, with the address they gave My
 * VIP, if they gave one. An answer says who it was for, so that what is drawn from it can wait for the one
 * that is for whoever is looking now (`useSettled`). */
const askingAs = () => {
  const now = account.get()
  return now.status === 'member' ? `in:${now.email}` : `out:${givenAddress()}`
}

/** The store's answer as it last came, whole, and who it was asked as: the store's own pages, in a frame of one
 * of the desk's windows, are first drawn from it (`lastAnswer`). */
let last: Had | null = null
type Had = { as: string; at: number; answer: StoreAnswer }
/** How long an answer the desk has is as good as a new one (the server keeps what it reads of Airtable as long:
 * store/api/_lib/airtable.ts, `lately`). */
const FRESH = 30_000
/** What the desk was told as it found out who is logged in, where that was for whoever is asked as: it asks the
 * same door, /api/store, and is answered with the same catalogue (os/account.ts, `storeTold`). */
const toldFor = (as: string): Had | null => {
  const told = storeTold()
  const answer = told && told.as === as ? (told.answer as StoreAnswer) : null
  return answer && 'products' in answer && Array.isArray(answer.products) ? { as, at: told!.at, answer } : null
}
/** The store's answer as the desk last had it, where it is the one the store's pages in a frame would be given
 * themselves: asked as whoever is looking now, and with no address beside it (someone logged out who gave .VIP an
 * address is priced by it here, and the pages ask without one). Otherwise none. Dom, 8 Dec: "Improve loading time
 * and loading state for Own app": a window of the store's pages waited for the answer the desk already had. */
export const lastAnswer = (): StoreAnswer | null => {
  if (account.get().status !== 'member' && givenAddress()) return null
  const as = askingAs()
  const mine = last && last.as === as ? last : null
  const theirs = toldFor(as)
  // (the later of the two: what the shelves last read, or what the desk was told as it opened or as someone logged in)
  return (mine && theirs ? (mine.at >= theirs.at ? mine : theirs) : (mine ?? theirs))?.answer ?? null
}

let asking = 0
/** How many times the store is being asked now. */
let out = 0
/** Asks the store what there is, for whoever is logged in now. `had`: what the desk was told already will do,
 * where it was told lately (asked by a window that wants the catalogue, and not by one that has changed it). */
export async function loadShop(had = false): Promise<void> {
  const n = ++asking
  const as = askingAs()
  // (with the address they gave My VIP, where nobody is logged in and they gave one: os/forwhom.ts. It is
  // what the store prices for, and it is not a log-in)
  const given = account.get().status === 'member' ? undefined : givenAddress() || undefined
  // (the desk was told as it opened, or as someone logged in: the shelves are drawn from that at once. Told
  // within the half minute, it is the answer; told longer ago, it is what is shown while the store is asked.
  // Not while the store is being asked already, by a window that changed something: that answer is the later)
  const told = had && !given && !out ? toldFor(as) : null
  if (told && (Date.now() - told.at < FRESH || shop.get().status === 'loading')) {
    take(told)
    if (Date.now() - told.at < FRESH) return
  }
  let answer: StoreAnswer | { error: string } | null = null
  out++
  try {
    answer = await backend.store(given)
  } catch {
    answer = null
  }
  out--
  if (n !== asking) return
  if (!answer || 'error' in answer || !Array.isArray(answer.products)) return (last = null), shop.set({ status: 'down' })
  take({ as, at: Date.now(), answer })
}
/** What .VIP puts first for whoever an answer was asked as (`as`: "in:" and a member's address, or "out:" and the
 * address given, or none): as the store said it; and in the demo, where the whitelist is kept in this browser and
 * the stand-in knows nothing of it, worked out here by the same rule (os/demo-domains.ts). */
const viewIn = (answer: StoreAnswer, as: string): Tailored | null => answer.view ?? (LIVE ? null : demoTailored(as.replace(/^(in|out):/, ''), answer.products))

/** The store's answer, taken as what there is. */
function take(had: Had) {
  const { as, answer } = had
  last = had
  if (answer.status === 'member') countOrders(answer.orders ?? [], answer.products, answer.updates ?? [])
  shop.set(
    answer.status === 'member'
      ? { status: 'ready', visiting: false, products: answer.products, orders: answer.orders ?? [], member: answer.member, updates: answer.updates ?? [], stripeKey: answer.stripeKey ?? '', promos: answer.promos, prices: answer.prices ?? null, listing: answer.listing ?? null, view: viewIn(answer, as), as }
      : // (a visitor is told what the Library's books cost: os/library.ts)
        { status: 'ready', visiting: true, products: answer.products, orders: [], member: null, updates: answer.updates ?? [], stripeKey: answer.stripeKey ?? '', promos: answer.promos, prices: answer.prices ?? null, listing: answer.listing ?? null, view: viewIn(answer, as), as },
  )
}

// Asked again whenever whoever is logged in changes, or what they have does: the prices a visitor is not
// shown, and the points and orders that are a member's
let who = ''
let started = false
function follow() {
  const now = account.get()
  // (and what they are called: their card has their name on it)
  // (and, logged out, the address they gave My VIP: what things are said to cost goes by it)
  const next = now.status === 'member' ? `${now.email}:${now.points}:${now.name}` : `${now.status}:${givenAddress()}`
  if (next === who || now.status === 'checking') return
  who = next
  void loadShop(true)
}
/** Starts reading the catalogue, and keeps it in step with whoever is logged in. Asked by the first window that wants it. */
export function wantShop() {
  if (started) return
  started = true
  account.subscribe(follow)
  forWhom.subscribe(follow)
  follow()
  // (who is logged in is not known yet. Where the store is being asked that now, its answer is the catalogue's
  // too, and `follow` takes it when it comes; otherwise the catalogue is asked for by itself)
  if (shop.get().status === 'loading' && account.get().status === 'checking' && !storeBeingTold()) void loadShop()
}

// ---- My VIP, looked at as somebody else by someone logged in (os/forwhom.ts, `as`): the store's answer for a
// visitor with that address (or with none), asked for and kept apart from `shop`, so that nothing else on the
// desk is drawn from it. Checkout, a store's window and what is theirs all go on reading `shop`, which is
// whoever is really logged in. (Dom, 1 Dec: "they can view the half-logged in state as a range of different users")

/** The answer for whoever someone logged in is looking at My VIP as. */
export const lens = createStore<Shop>({ status: 'loading' })
/** Who `lens` is to be asked as: '' for a visitor, an address, or null where they are looking as themselves. */
const lensAs = () => (account.get().status === 'member' ? forWhom.get().as : null)
let lensAsking = 0
let lensFor: string | null = null
async function loadLens() {
  const as = lensAs()
  if (as === null || `out:${as}` === lensFor) return
  lensFor = `out:${as}`
  const n = ++lensAsking
  let answer: StoreAnswer | { error: string } | null = null
  try {
    answer = await backend.store(as || undefined, true)
  } catch {
    answer = null
  }
  if (n !== lensAsking) return
  if (!answer || 'error' in answer || !Array.isArray(answer.products)) return lens.set({ status: 'down' })
  lens.set({ status: 'ready', visiting: true, products: answer.products, orders: [], member: null, updates: answer.updates ?? [], stripeKey: '', promos: answer.promos, prices: answer.prices ?? null, listing: answer.listing ?? null, view: viewIn(answer, `out:${as}`), as: `out:${as}` })
}
// (asked again when who they look as changes, and dropped when they log out: a store change while they look,
// an order of theirs, is no part of what another address would be shown)
forWhom.subscribe(() => void loadLens())
account.subscribe(() => {
  if (account.get().status === 'member') return void loadLens()
  lensFor = null
  lensAsking++
})

/** The whitelist was changed in Settings (os/domains.ts): what .VIP puts first is found out again. In the demo it
 * is worked out here and now, for the desk and for whoever .VIP is looked at as; on the real site the store is
 * asked again as whoever .VIP is looked at as (asked once the server's own half minute has passed: os/domains.ts). */
export function retailor() {
  if (LIVE) {
    lensFor = null
    return void loadLens()
  }
  for (const store of [shop, lens]) store.set((s) => (s.status === 'ready' ? { ...s, view: demoTailored(s.as.replace(/^(in|out):/, ''), s.products) } : s))
}

/** Where the hooks below read the store's answer from: `shop`, or, inside My VIP while someone logged in looks
 * at it as somebody else, `lens` and who it is for (apps/MyVip.tsx). */
export const ShopSource = createContext<{ store: Store<Shop>; as: string } | null>(null)
const useSource = () => useContext(ShopSource)?.store ?? shop

/** What one of the three stores sells, of what whoever is asking is shown, in the order they are shown it; null
 * until the store has answered. */
export function useShelf(shelf: Shelf): { products: Product[]; orders: Order[]; visiting: boolean; down: boolean } | null {
  const now = useStore(useSource(), (s) => s)
  if (now.status === 'loading') return null
  if (now.status === 'down') return { products: [], orders: [], visiting: true, down: true }
  // (with what is tailored to whoever is looking first: the order their company's whitelist entry sets. Dom, 23 Dec)
  return { products: shelfFirst(onShelf(now.products, shelf), now.view), orders: now.orders, visiting: now.visiting, down: false }
}

/** The whole of the store's answer, in the shape its own pages are drawn from (a visitor is a member who is
 * nobody: store/src/backend.ts, `shopOf`); null until the store has answered, or while it is not answering. */
export function useShop(): { shop: StoreShop; visiting: boolean } | null {
  const now = useStore(shop, (s) => s)
  if (now.status !== 'ready') return null
  if (!now.member) return { shop: shopOf({ status: 'visitor', products: now.products, stripeKey: now.stripeKey, promos: now.promos }), visiting: true }
  return { shop: { status: 'member', member: now.member, products: now.products, updates: now.updates, orders: now.orders, stripeKey: now.stripeKey, promos: now.promos }, visiting: false }
}

/** What a thing costs whoever is looking, and what that price is called (store/shared/rules.ts, `priceFor`):
 * as the store said it with its answer; and where it did not (the real server does not yet), worked out here
 * from what they were sent, by the same rule, which for a visitor and for a member is the same answer. (What
 * an address given to My VIP brings is the one thing only the store can say: without its word, such an address
 * is shown a visitor's prices.) */
export function usePrices(): (product: Product) => Price {
  const now = useStore(useSource(), (s) => s)
  const viewer: Viewer = now.status === 'ready' && now.member ? { is: 'member', email: now.member.email, roles: now.member.roles } : { is: 'visitor' }
  return (product) => (now.status === 'ready' ? now.prices?.[product.id] : undefined) ?? priceFor(product, viewer)
}

/** Whether what the store last answered is for whoever is looking now: someone who has just logged in or out,
 * or just given My VIP an address, is shown the last answer for a moment, which was for somebody else. (A
 * store that is not answering has nothing to wait for.) */
export function useSettled(from?: { store: Store<Shop>; as: string } | null): boolean {
  // (`from`: where it is read from, for a component outside the source it asks about: My VIP's own window)
  const context = useContext(ShopSource)
  const source = from === undefined ? context : from
  const as = useStore(source?.store ?? shop, (s) => (s.status === 'ready' ? s.as : s.status))
  const member = useStore(account, (s) => (s.status === 'member' ? s.email : null))
  const given = useStore(forWhom, (s) => s.email ?? '')
  return as === 'down' || as === (source ? source.as : member !== null ? `in:${member}` : `out:${given}`)
}

/** The listed domain their address is at, where the store has said it is at one: the address they are logged
 * in with, or the one they gave My VIP (or the one someone logged in looks at it as). */
export const useListing = (): Listing | null => useStore(useSource(), (s) => (s.status === 'ready' ? s.listing : null))

/** What the stores put first for whoever is looking (store/shared/views.ts): the chairs, the art and the books, by
 * their ids, where their address is on the whitelist and its view puts anything first; or nothing. */
export const useTailored = (): Tailored | null => useStore(useSource(), (s) => (s.status === 'ready' ? s.view : null))
/** The same, asked once: what the desk hands the store's pages in a frame (apps/storefront.tsx). */
export const tailoredNow = (): Tailored | null => {
  const now = shop.get()
  return now.status === 'ready' ? now.view : null
}

/** A product's photographs live with the store's pages. */
export const PICTURES = '/vip/store/'

// ---- What is counted of the store (os/track.ts): a product looked at, its checkout begun, an order placed.
// Each says what kind of thing it was, and never which, or whose.

// (a kind of product as it is counted, a chair, art, a book or anything else, is `soldAs`: it is beside the list
// of what is counted, store/shared/events.ts, where the server reads it too)
const SHELF_SELLS: Record<Shelf, Sold> = { chairs: 'chair', art: 'art', books: 'book' }
/** What kind a product is: by the catalogue, where it has been read; and failing that by the store it is in. */
function kindOf(id: string, shelf?: Shelf): Sold {
  const now = shop.get()
  const product = now.status === 'ready' ? now.products.find((p) => p.id === id) : undefined
  return product ? soldAs(product.kind) : shelf ? SHELF_SELLS[shelf] : 'other'
}

/** A product's own page has been shown: in a store's window on the desk (apps/storefront.tsx), on a phone's own screen for it. */
export const looked = (id: string, shelf?: Shelf) => track('product_viewed', { kind: kindOf(id, shelf) })
/** Its checkout has been begun. */
export const checkingOut = (id: string, shelf?: Shelf) => track('checkout_begun', { kind: kindOf(id, shelf) })

// An order is placed in the store's own pages (in a frame on the desk) or in the phone's tray, and either
// way the store is asked again straight afterwards: so it is here, in its answer, that the desk first sees
// an order. One placed in the last few minutes that has not been counted yet is counted, once: what kind of
// thing, the dollars paid, the points used, and whether a code or a referral was entered. A Library book
// unlocked with points is an order too (os/library.ts), and is counted as that. (A request for a document
// is not a sale, and is not counted.) The ids of the last few orders counted are kept in this browser, so
// that a reload does not count one twice.
// (The real server knows of an order at first hand, and now that it keeps events it is the one to record
// this, in store/api/order.ts: when it does, the site's own count here goes. Until then this stands.)
const COUNTED = 'shrug:orders-counted.v1'
const JUST_NOW = 5 * 60_000
function countOrders(orders: Order[], products: Product[], updates: Update[]) {
  const recent = orders.filter((order) => Math.abs(Date.now() - Date.parse(order.placed)) < JUST_NOW)
  if (!recent.length) return
  let counted: string[] = []
  try {
    const kept = JSON.parse(window.localStorage.getItem(COUNTED) ?? '[]') as unknown
    if (Array.isArray(kept)) counted = kept.filter((id): id is string => typeof id === 'string')
  } catch {
    // Nothing kept: an order is counted again only if the page is loaded again within those minutes
  }
  const fresh = recent.filter((order) => !counted.includes(order.id))
  if (!fresh.length) return
  for (const order of fresh) {
    const doc = updates.find((update) => update.id === order.productId)
    if (doc) {
      // (with points off, store/shared/rules.ts, no book is unlocked, and none is counted)
      if (POINTS && doc.group === LIBRARY && order.status === 'Points') track('book_unlocked', { points: Math.max(0, Math.round(order.points)) })
      continue
    }
    if (order.status === 'Requested' && !products.some((p) => p.id === order.productId)) continue
    track('order_placed', { kind: soldAs(products.find((p) => p.id === order.productId)?.kind), dollars: Math.max(0, Math.round(order.paid)), points: POINTS ? Math.max(0, Math.round(order.points)) : 0, promo: !order.promo ? 'none' : /^code\b/i.test(order.promo) ? 'code' : 'referral' })
  }
  try {
    // (the last few are kept, whoever's they were: the list does not grow)
    window.localStorage.setItem(COUNTED, JSON.stringify([...counted, ...fresh.map((order) => order.id)].slice(-40)))
  } catch {
    // (as above)
  }
}
