import type { Listing, Member, Needs, Order, Picture, Price, Product, Promo, Update, Via } from '../shared/rules'
import type { CartLine } from '../shared/cart'
import type { Tailored } from '../shared/views'

// What the pages ask of the server, and the answers they can get. Built as the demo, a stand-in in the
// browser answers instead (demo.ts), in exactly these shapes.

declare const __DEMO__: boolean
// (the desktop's own windows read the demo's stand-in too, from a build that does not say: there it is the demo)
export const DEMO = typeof __DEMO__ === 'undefined' ? true : __DEMO__

/** A member, with what My VIP shows of them besides. */
export type Who = Member & { number: string; since: number | null; reason: string | null; emails: boolean; email: string; shipTo: string; picture?: Picture | null }

/** What the server says of whoever is asking: a visitor (nobody signed in), who is shown the store and nothing
 * of anybody's, or a member, with everything that is theirs. */
/** `promos`: the store takes a code or a referral at checkout ("Enter code or referral email"). Where it does
 * not say so, checkout has no field for one. */
/** `prices` and `listing` (Dom, 1 Dec: "Special pricing that's attached to the domain"): what each thing costs
 * whoever is asking, by the one rule for it (shared/rules.ts, `priceFor`), by the thing's id; and the listed
 * domain their address is at, where it is at one. For a visitor the address is the one they gave My VIP, if
 * they gave one (`store(given)`, below), which proves nothing: a price it brings is to be seen, and is not
 * theirs to pay until they log in (`Price.logIn`). Checkout reads neither: it charges by `products`, which are
 * what whoever is really logged in is sent. Where the store does not say them (the real server does not yet),
 * a page works a visitor's and a member's price out from what it was sent, by the same rule. */
/** `view` (Dom, 9 Dec: "specific views in the VIP app … for the whitelisted domains"; shared/views.ts): what
 * .VIP puts first for whoever is asking, where their address is on the whitelist and its view puts anything
 * first. The real server says it; in the demo the desk works it out where the demo's whitelist is kept. */
export type Priced = { prices?: Record<string, Price>; listing?: Listing | null; view?: Tailored | null }
export type StoreAnswer = ({ status: 'visitor'; products: Product[]; updates?: Update[]; stripeKey: string; promos?: boolean } | { status: 'member'; member: Who; products: Product[]; updates: Update[]; orders: Order[]; stripeKey: string; promos?: boolean; needs?: Needs; via?: Via }) & Priced
export type Shop = Extract<StoreAnswer, { status: 'member' }>

/** The store as a visitor has it, in the shape the pages are drawn from: the same shelves, and a member who is
 * nobody, with no points, no orders and no address. What only a member can do is asked of `visiting`. */
export const shopOf = (answer: Extract<StoreAnswer, { status: 'visitor' }>): Shop => ({
  status: 'member',
  member: { id: '', name: '', first: '', roles: [], funds: [], tier: '', points: 0, number: '', since: null, reason: null, emails: false, email: '', shipTo: '' },
  products: answer.products,
  updates: [],
  orders: [],
  stripeKey: answer.stripeKey,
  promos: answer.promos,
})

/** Where the card is: the page a member signs in on, one step up from the store's own (see vite.config.ts). */
export const CARD = import.meta.env.BASE_URL.replace(/store\/$/, '')

export type Failed = { error: string }
/** An order placed. For a visitor, who paid without an account: `account` says whether the payment made them
 * one (`new`: they are signed in to it, and are asked for a phone number) or the email already had one
 * (`theirs`: the order is that account's, and nobody is signed in), and `email` is where the receipt went. */
/** `awarded`: the points this order was awarded, which are in the balance (`points`) already. */
/** `shipTo`: where it goes, where that was given with the payment (the cart's address fields, or a wallet's). */
/** `orders`: a cart's, one order for each of its lines, in its order (`order` is the first of them). */
export type Placed = { ok: true; order: Order; orders?: Order[]; points: number; awarded?: number; account?: 'new' | 'theirs'; email?: string; shipTo?: string }
export type PayStart = { ok: true; clientSecret: string; payment: string; cents: number } | { ok: true; demo: true; cents: number }
/** Where the store's own pages are served from, as a full path: the store's base, or under the desk's site (the
 * phone's pages are the desk's, which carries the store at /vip/store/). The cart's page is there (`?s=cart`). */
export const storeBase = (): string => {
  const base = import.meta.env.BASE_URL
  return /store\/$/.test(base) ? base : `${base.replace(/\/?$/, '/')}vip/store/`
}

export interface Asked {
  product: string
  option?: string
  /** How many of it, for a book (shared/rules.ts: sellsMany). One, where it is not said. */
  count?: number
  /** How many of their points to put towards it. */
  points?: number
  /** An address typed with the order: where it goes, and kept on file from then on. */
  shipTo?: string
  /** A visitor's: where the receipt goes, which is the account the payment makes. */
  email?: string
  /** A visitor's: their name, which the account the payment makes is under (and their card is printed with). */
  name?: string
  /** Apple Pay will give the address (the one saved in it), so none is typed: it is kept on file, as a typed one is. */
  wallet?: boolean
  /** A visitor's card: where it goes is on the payment itself (Stripe's Address Element puts it there as
   * `shipping`), so none is typed here. */
  shipping?: boolean
  /** A member's card: the email in Stripe's own field at the card step, where the receipt goes. */
  receipt?: string
  /** A code or a referral email, as it was entered at checkout and accepted (`promo`, below). The store reads
   * it again for itself: one it does not know refuses the order, and nothing is taken. */
  promo?: string
  /** A cart (shared/cart.ts): the payment is for all of its lines, and is made into an order for each. `product`,
   * `option` and `count` are then not read. */
  lines?: CartLine[]
}

export interface Backend {
  /** `given`: an address given to My VIP and not proved, where the desk has one and nobody is logged in. It
   * changes nothing of what is sent but `prices`, `listing` and `view`. The demo's stand-in reads it where it
   * is, in the browser; the real server is sent it for `view` alone (see `server`, below).
   * `visiting`: the answer a visitor would have, whoever is signed in: My VIP's view for someone logged in who
   * looks at it as another address would, or as a visitor (os/forwhom.ts). Nothing is bought by it. */
  store(given?: string, visiting?: boolean): Promise<StoreAnswer | Failed>
  order(asked: Asked): Promise<Placed | Failed>
  /** The start of a payment, for whatever the points asked for leave to pay. */
  pay(asked: Asked): Promise<PayStart | Failed>
  /** A payment made: the order it becomes (a cart's: the orders, `Placed.orders`). In the demo there is no
   * payment, only what was asked for. */
  paid(payment: string, asked: Asked): Promise<Placed | Failed>
  /** What was entered at checkout as a code or a referral email, read: a code of Shrug's, or the address of
   * whoever sent them where Shrug keeps it as one, and what it takes off. `promo` where it is neither (any
   * other address is refused, as any other code is), `own` where the address is their own. */
  promo(typed: string): Promise<{ ok: true; promo: Promo } | Failed>
  /** Keeps an address on file. */
  address(shipTo: string): Promise<{ ok: true; shipTo: string } | Failed>
  emails(on: boolean): Promise<{ ok: true; emails: boolean } | Failed>
  /** Where an update can be read from, in the page. */
  view(update: Update): Promise<string | Failed>
  /** An update's file, saved to the device. */
  download(update: Update): Promise<true | Failed>
  /** A phone number for the account that is signed in: asked with the number alone, it is texted six digits; with the six digits, it is theirs to sign in with. */
  phone(phone: string, code?: string): Promise<{ ok: true; phone?: string } | Failed>
  signout(): Promise<void>
}

async function call<T>(method: string, path: string, body?: unknown, credentials: RequestCredentials = 'same-origin', more?: Record<string, string>): Promise<T | Failed> {
  try {
    const res = await fetch(path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...more }, body: body ? JSON.stringify(body) : undefined, credentials, cache: 'no-store' })
    const answer = await res.json().catch(() => null)
    return answer && typeof answer === 'object' ? (answer as T) : { error: 'server' }
  } catch {
    return { error: 'offline' }
  }
}

const fileAt = (update: Update, view: boolean) => `/api/file?product=${encodeURIComponent(update.id)}${view ? '&view=1' : ''}`

export const server: Backend = {
  // (an address given to My VIP is sent in a header, and not in the request's own address, which is logged: the
  // server reads it for one thing, what .VIP puts first for it, `view`. A price is not said by it yet.)
  // (asked as a visitor, it is asked without the session's cookie: the server answers as it answers anyone)
  store: (given, visiting) => call<StoreAnswer>('GET', '/api/store', undefined, visiting ? 'omit' : 'same-origin', given ? { 'X-Viewing-As': given } : undefined),
  order: (asked) => call<Placed>('POST', '/api/order', asked),
  pay: (asked) => call<PayStart>('POST', '/api/pay', asked),
  paid: (payment) => call<Placed>('POST', '/api/order', { payment }),
  promo: (typed) => call<{ ok: true; promo: Promo }>('POST', '/api/promo', { promo: typed }),
  address: (shipTo) => call<{ ok: true; shipTo: string }>('POST', '/api/address', { shipTo }),
  emails: (on) => call<{ ok: true; emails: boolean }>('POST', '/api/emails', { on }),
  // The page reads it straight from the server, which checks again that it is theirs and notes that it was opened
  view: async (update) => fileAt(update, true),
  async download(update) {
    try {
      const res = await fetch(fileAt(update, false), { credentials: 'same-origin', cache: 'no-store' })
      if (!res.ok) return { error: ((await res.json().catch(() => null)) as Failed | null)?.error ?? 'server' }
      save(await res.blob(), /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `${update.name}.pdf`)
      return true
    } catch {
      return { error: 'offline' }
    }
  },
  phone: (phone, code) => call<{ ok: true; phone?: string }>('POST', '/api/phone', code ? { phone, code } : { phone }),
  async signout() {
    await call('POST', '/api/signout', {})
  },
}

/** Hands a file to the browser to keep. */
export function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
