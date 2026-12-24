import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps, type FocusEvent, type ReactNode } from 'react'
import { asksAddress, discounted, dueCents, finishOf, MOST_AT_ONCE, notOurs, onFile, ordersMany, postageCents, priceCents, promoKey, promoName, soldOut, takesPromo, wayOf, type Address, type Price, type Product, type Promo } from '../shared/rules'
import { COUNTRIES, flawsOf, linesOf, NO_ADDRESS, partsOf, stateOf, US, US_STATES, zipOf } from '../shared/address'
import { priced, type CartLine } from '../shared/cart'
import type { Asked, Backend, Placed, Shop } from './backend'
import { countLine, emptyCart, removeLine, useCart } from './cart'
import { DESK, type Watched } from './desk'
import { KindIcon, Tick } from './icons'
import { ApplePay, appleButton, dressOf, PayingWithApple, stripeJs, useDark, useWallet, WALLET, whyNot } from './Pay'
import { faceOf } from './pictures'
import { titleOf } from './room'

// The cart, which is the checkout (Dom, 2 Dec: "Commerce should now happen exclusively in the VIP app… clicking
// 'Own' or 'Buy' adds it to cart within the VIP app. This should automatically open the VIP app 'cart', which is a
// simple, reskinned version of Stripe checkout, in the style of the other products we've designed (extremely simple
// and beautiful). This bypasses the 'enter your email' stage of the VIP app, and auto selects the email address as
// part of the checkout experience. Make sure we're copying the fields from Stripe checkout exactly. Once checkout is
// completed, they can then return to the VIP experience 'Go to my VIP' which is viewing as the email they just gave
// us").
//
// Since Dom's notes of 8 Dec it is two steps ("Clicking on this loads a singular 'cart' page, with larger image
// visuals like a beautifully designed cart page. At the bottom of this page is Check Out with Apple Pay and Check Out
// buttons. Check out takes you to the previously designed right side of the page (with checkout information), Apple
// Pay just verifies and checks out on this page"). A page of the store's own: in .VIP's window on the desk
// (`?k=yours&s=cart&solo=.VIP`), drawn as a screen of the phone's .VIP, and at `?s=cart` on the store's own site.
//
// - the cart page (`bag`), set out as Apple's bag: each line (its picture whole, at the left, its name,
//   which one it is, a list for how many, its price at the right, struck through where a code or an address changes
//   it, and Remove), then Subtotal, the code where there is one, Shipping and Total; and at its foot Apple's own
//   "Check Out with Apple Pay" beside "Check Out". Every price is the store's own rule for whoever is paying
//   (shared/cart.ts, `priced`, of the things as the store sends them to whoever is logged in, or to a visitor; and
//   what .VIP's Email or Code asks, `pricing`): the server works them all out again for itself.
// - Check Out (`checkout`): the form, the right side of the page as it was, in Stripe's order, with Stripe's labels,
//   placeholders and groups (`FIELDS`, below, which the cart's check holds too): Apple Pay first, then "Or pay with
//   card"; the email; where it goes, for a posted thing; the card; and one button that says what it will pay, asleep
//   until the form is whole. A field that was typed in and left wrong is marked, and one line under the button says
//   what is wrong with the first of them, until it is right (`flawsIn`): the button does not sleep without a reason.
//   No Link, no "Save my information", no "Powered by Stripe": it is Shrug's page. Its way back is the window's
//   (.VIP's bar on the desk, the phone's Back), or "‹ Cart" on the store's own site.

// In the demo (the one build there is) the fields are the page's own. The card's three begin with Stripe's public
// test card, so that nobody is asked for a real one, and can be typed over; nothing typed in them is kept, stored or
// sent anywhere (they are React's state and nothing else, and the browser is asked not to remember them), and the
// page says so by the button. Pay places the demo's orders, one for each line. On the live site (a publishable key
// from the store; or one given to the build, VITE_STRIPE_PUBLISHABLE_KEY, which shows Stripe's real fields in the
// demo and charges nothing) the email, the address and the card are Stripe's own pieces (its Link Authentication,
// Address and Payment Elements) in the same places, dressed from the page (Pay.tsx, `dressOf`), and the payment is
// one the store begins for the whole cart (api/pay.ts, `forACart`) and makes into its orders once Stripe says it
// arrived (api/_lib/orders.ts, `settle`).
//
// Whatever address pays is the one .VIP views as from then on (desk.ts, `viewAs`), and the receipt's one button,
// "Go to my VIP", is what is theirs, behind .VIP's cog. Leaving the cart and coming back shows it fresh: the page is
// made again, with no old message and nothing half done (Dom: "If payment wasn't completed and I go back/forward,
// it should reset the view"). The lines are kept (cart.ts).

/** The fields of the cart's form, in Stripe Checkout's order, with Stripe's labels, placeholders and groups (the
 * lead's account of Stripe's hosted page for a posted thing paid by card, which the cart's check holds as well:
 * tests/checks/stripe-checkout.cjs). `group` is the one rounded box a field shares with others, with hairlines
 * between them; `pair` is two fields side by side in it. */
export const FIELDS = {
  contact: { heading: 'Shipping information', email: { label: 'Email', placeholder: 'email@example.com' } },
  ship: { label: 'Shipping address', name: 'Full name', country: 'Country or region', line1: 'Address', line2: 'Address line 2', city: 'City', postcode: 'ZIP', region: 'State' },
  card: { heading: 'Payment details', label: 'Card information', number: '1234 1234 1234 1234', expiry: 'MM / YY', code: 'CVC', same: 'Billing info is same as shipping', holder: { label: 'Cardholder name', placeholder: 'Full name on card' }, country: 'Country or region', zip: 'ZIP' },
} as const

/** Stripe's public test card (Stripe: "Test card numbers"), which the demo's card fields begin with: a Visa that
 * any date in the future and any three digits pass. It is not anybody's card. */
const TEST_CARD = (() => {
  const year = (new Date().getFullYear() + 4) % 100
  return { number: '4242 4242 4242 4242', expiry: `12 / ${String(year).padStart(2, '0')}`, code: '123' }
})()

/** The publishable key the demo is built with, to show Stripe's real fields (above). Read here and nowhere else.
 * Only a publishable key is taken: anything else given there is not used. */
const REHEARSAL_KEY = (() => {
  const given = ((import.meta as { env?: Record<string, string | undefined> }).env?.VITE_STRIPE_PUBLISHABLE_KEY ?? '').trim()
  return /^pk_(test|live)_[A-Za-z0-9]+$/.test(given) ? given : ''
})()

const DEMO_SAYS = 'Demo: nothing is charged, and card details are not kept.'

/** Dollars and cents, as Stripe's page writes them: $340.00. */
const usd = (cents: number) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const anEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim())

/** A card number in fours, as it is typed; an expiry as MM / YY. */
const inFours = (typed: string) =>
  typed
    .replace(/\D/g, '')
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, '$1 ')
const asExpiry = (typed: string) => {
  const digits = typed.replace(/\D/g, '').slice(0, 4)
  return digits.length > 2 ? `${digits.slice(0, 2)} / ${digits.slice(2)}` : digits
}
/** What is wrong with the card's fields, by each field's name, in the words Stripe's own fields use: whether they
 * could be a card, a number of 13 to 19 digits that passes Luhn's sum, a month and a year not gone, and three or
 * four digits on its back. (Nothing more is known of it, and it goes nowhere.) */
const cardFlaws = (card: { number: string; expiry: string; code: string }): Flaws => {
  const flaws: Flaws = {}
  const digits = card.number.replace(/\D/g, '')
  const luhn = [...digits].reverse().reduce((sum, d, n) => sum + (n % 2 ? ((Number(d) * 2) % 10) + (Number(d) >= 5 ? 1 : 0) : Number(d)), 0) % 10 === 0
  if (digits.length < 13) flaws.cardnumber = 'Your card number is incomplete.'
  else if (!luhn) flaws.cardnumber = 'Your card number is invalid.'
  const [mm = 0, yy = 0] = card.expiry.split('/').map((part) => Number(part.trim()))
  const now = new Date()
  if (card.expiry.replace(/\D/g, '').length < 4) flaws['exp-date'] = 'Your card’s expiration date is incomplete.'
  else if (mm < 1 || mm > 12) flaws['exp-date'] = 'Your card’s expiration date is invalid.'
  else if (2000 + yy < now.getFullYear() || (2000 + yy === now.getFullYear() && mm < now.getMonth() + 1)) flaws['exp-date'] = 'Your card’s expiration date is in the past.'
  if (!/^\d{3,4}$/.test(card.code.trim())) flaws.cvc = 'Your card’s security code is incomplete.'
  return flaws
}

/** What is wrong with the form's fields, each by its field's name, in the order the form asks for them. */
type Flaws = Record<string, string>
/** What is wrong with the page's own form as it stands: nothing, where it is whole. An email's words are the Log In
 * sheet's, and an address's are the address's own (shared/address.ts). */
const flawsIn = ({ email, to, card, bill }: { email: string; /** Where it goes, for a posted thing. */ to: Address | null; card: { number: string; expiry: string; code: string }; /** Who the card is billed to, where that is asked. */ bill: { holder: string; country: string; zip: string } | null }): Flaws => {
  const flaws: Flaws = {}
  if (!anEmail(email)) flaws.email = email.trim() ? 'That doesn’t look like an email address.' : 'Enter your email.'
  if (to) {
    const { name, line1, city, postcode, region } = flawsOf(to)
    for (const [field, flaw] of Object.entries({ name, 'address-line1': line1, city, 'postal-code': postcode, state: region })) if (flaw) flaws[field] = flaw
  }
  Object.assign(flaws, cardFlaws(card))
  if (bill && !bill.holder.trim()) flaws.ccname = 'Add the name on the card.'
  if (bill && bill.country === US && !zipOf(bill.zip)) flaws['billing-postal-code'] = flawsOf({ ...NO_ADDRESS, postcode: bill.zip }).postcode!
  return flaws
}

/** What the cart is priced by, besides whoever is paying (Dom, 8 Dec, of .VIP's "Email or Code": "If you do this on
 * the cart page, it will automatically change the prices"): what each thing is said to cost whoever .VIP is viewing
 * as (the store's answer for that address, `prices`: shared/rules.ts, `priceFor`), and the code or referral email
 * given there, as the store took it. On the desk the window it is in says it (desk.ts, `pricing`); on the phone,
 * .VIP's screen. */
export interface Pricing {
  prices: Record<string, Price> | null
  promo: Promo | null
}

/** Where the cart is (Dom, 8 Dec: "Clicking on this loads a singular 'cart' page… At the bottom of this page is
 * Check Out with Apple Pay and Check Out buttons. Check out takes you to the previously designed right side of the
 * page (with checkout information), Apple Pay just verifies and checks out on this page"): the cart itself; the
 * checkout's form, a step of its own; and the receipt, once it is paid. */
export type CartStep = 'bag' | 'checkout' | 'done'

/** A line of the cart, as the summary shows it: the thing (where it is still in the store for them), its price
 * for them, and whether it can be paid for now. */
interface Line {
  line: CartLine
  product: Product | null
  count: number
  /** What is paid for it, by whoever is paying, with the code's share off. */
  cents: number
  postage: number
  due: number
  /** What the code took off it. */
  off: number
  /** What it is shown as costing: what is paid, or, where the address .VIP is viewing as is said another price,
   * that price (for so many, and with the code's share off too). */
  shown: number
  /** What it costs without what brings it down, where that is more (struck through beside it): 0 where nothing is. */
  was: number
  /** What its price is called, where it is not plainly its price ("Price for ramp.com", "VIP price"). */
  named: string | null
  /** The price shown is not theirs to pay as they are: logging in (as that address) is what makes it so. */
  locked: boolean
  /** It can be bought with money now, by whoever is paying. */
  buys: boolean
  ships: boolean
}

function linesOfCart(lines: CartLine[], products: Product[], pricing?: Pricing | null): Line[] {
  return lines.map((line) => {
    const product = products.find((p) => p.id === line.product) ?? null
    if (!product) return { line, product, count: line.count, cents: 0, postage: 0, due: 0, off: 0, shown: 0, was: 0, named: null, locked: false, buys: false, ships: false }
    // (the code's share is taken off the lot, as the store takes it: demo.ts, `place`; api/pay.ts, `forACart`)
    const { count, lot } = priced(product, line)
    const promo = pricing?.promo && takesPromo(product) ? pricing.promo : null
    const paid = discounted(lot, promo)
    const cents = priceCents(paid)
    const postage = postageCents(paid)
    const due = dueCents(paid, 0)
    const buys = wayOf(product) === 'buy' && !product.priceHidden && !notOurs(product) && !soldOut(product) && (!product.options.length || product.options.includes(line.option ?? '')) && due > 0
    // What the address .VIP is viewing as is told it costs, against what one of it costs whoever is paying: the
    // lot is shown at that price, in the same proportion
    const one = priceCents(product)
    const said = pricing?.prices?.[product.id]
    const other = !!said && said.cents !== null && one > 0 && said.cents !== one
    const scale = (cents: number) => (other ? Math.round((cents * said!.cents!) / one) : cents)
    const shown = scale(cents)
    // (a code's share is struck through as well: the lot at its price, beside what it is with the code. What is struck
    // through is always a price the thing has: its MSRP, where it has one, which no code takes anything off)
    const whole = scale(priceCents(lot))
    const list = said && said.cents && said.over > said.cents ? said.over * count : other && said!.cents! < one ? priceCents(lot) : promo ? whole : 0
    return { line, product, count, cents, postage, due, off: whole - shown, shown, was: list > shown ? list : 0, named: said && (other || said.over > (said.cents ?? 0)) && said.name !== 'Price' ? said.name : null, locked: other && !!said?.logIn, buys, ships: asksAddress(product) }
  })
}

/** Which one it is, under its name: a piece's way ("Museum"), a chair's color. */
// (said once: a line that names its way as its option too is that way's piece, not "Acrylic · Acrylic")
const whichOf = (line: Line) => [line.product ? (finishOf(line.product) ?? '') : '', (line.line.option ?? '').replace(/\s#[0-9a-f]{3,8}$/i, '')].filter((part, n, all) => part && all.indexOf(part) === n).join(' · ')

/** A paid cart, as its receipt says it: the orders, and where they go and where the receipt went. */
interface Done {
  placed: Placed
  email: string
  shipTo: string
}

/** What the page the cart is drawn in tells it, where it is not the store's own page in a frame of the desk's but
 * a screen of the phone's .VIP (src/phone/apps/MyVip.tsx, in the desktop's folder), which has no desk to ask:
 * that it is pale; and what is done with the address that has just paid (`DESK.viewAs` there). */
export interface CartHost {
  pale?: boolean
  onPaidAs?: (email: string) => void
}

/** What the cart is drawn in: the page's `<main>`, with the page's own heading, where it is the page; where it is
 * a screen of something else (`host`), which has a main part and a heading of its own, a plain part with neither. */
function Page({ host, className, busy, heading, children }: { host?: CartHost; className: string; busy?: boolean; heading?: boolean; children: ReactNode }) {
  if (host)
    return (
      <div className={className} aria-busy={busy ? true : undefined}>
        {children}
      </div>
    )
  return (
    <main className={className} aria-busy={busy ? true : undefined}>
      {heading && <h1 className="sr">Cart</h1>}
      {children}
    </main>
  )
}

export function CartView({ shop, visiting, backend, onPlaced, onVip, host, pricing, step: told, onStep, onLogIn }: { shop: Shop; visiting: boolean; backend: Backend; onPlaced: (placed: Placed) => void; /** "Go to my VIP", where there is no desk to ask. */ onVip: () => void; host?: CartHost; /** What it is priced by besides whoever pays: the address .VIP views as, and the code given it. */ pricing?: Pricing | null; /** Where it is, where the page it is drawn in keeps that (the desk's .VIP, whose bar has the way back; the phone's screens). */ step?: CartStep; onStep?: (step: CartStep) => void; /** Logging in, for a price that is theirs only once they are in. */ onLogIn?: () => void }) {
  const kept = useCart()
  const lines = useMemo(() => linesOfCart(kept, shop.products, pricing), [kept, shop.products, pricing])
  const [done, setDone] = useState<Done | null>(null)
  const [own, setOwn] = useState<CartStep>('bag')
  const step = told ?? own
  const to = (next: CartStep) => (setOwn(next), onStep?.(next))
  const dark = useDark(host?.pale)
  // (Apple's script is had as soon as there is something to pay for, so that Apple's button is ready)
  useEffect(() => {
    if (lines.length) void appleButton()
  }, [lines.length])

  if (done) return <Receipt done={done} onVip={onVip} host={host} />
  if (!lines.length)
    return (
      <Page host={host} className="cx cx--empty" heading>
        <p className="t-words cx-empty">Your cart is empty.</p>
      </Page>
    )
  return <Checkout lines={lines} shop={shop} visiting={visiting} backend={backend} dark={dark} host={host} promo={pricing?.promo ?? null} step={step === 'checkout' ? 'checkout' : 'bag'} onStep={to} onLogIn={onLogIn ?? (() => DESK?.logIn('store'))} onDone={(paid) => (setDone(paid), to('done'), onPlaced(paid.placed))} />
}

/** Something of the desk's, followed as it changes; nothing, where there is no desk or it does not keep it. */
const still = () => () => {}
function useWatched<T>(watched: Watched<T> | undefined): T | undefined {
  return useSyncExternalStore(watched ? watched.subscribe : still, () => watched?.get())
}

/** The cart as the store's own page draws it: in .VIP's window on the desk, priced and stepped as the desk says
 * (desk.ts, `pricing` and `cartStep`: the desk's bar has the way back from the form, and the desk keeps the receipt
 * in sight); on the store's own site, by itself. */
export function DeskCart(props: Omit<ComponentProps<typeof CartView>, 'pricing' | 'step' | 'onStep'>) {
  const pricing = useWatched(DESK?.pricing)
  const step = useWatched(DESK?.cartStep)
  const keeps = DESK?.cartStep
  return <CartView {...props} pricing={pricing ?? null} step={step} onStep={keeps ? (next) => keeps.set(next) : undefined} />
}

function Checkout({ lines, shop, visiting, backend, dark, host, promo, step, onStep, onLogIn, onDone }: { lines: Line[]; shop: Shop; visiting: boolean; backend: Backend; dark: boolean; host?: CartHost; promo: Promo | null; step: 'bag' | 'checkout'; onStep: (step: CartStep) => void; onLogIn: () => void; onDone: (done: Done) => void }) {
  const shipping = lines.reduce((sum, one) => sum + one.postage, 0)
  const total = lines.reduce((sum, one) => sum + one.due, 0)
  const ships = lines.some((one) => one.ships)
  const all = lines.every((one) => one.buys)
  const asked = lines.map((one) => one.line)
  /** The code or referral email that goes with the payment, as the store took it: it reads it again. */
  const sent = promo ? promoKey(promo) : undefined
  /** A price shown is theirs only once they are logged in (an address .VIP is viewing as, at a listed domain; a
   * chair, whose price is for someone logged in): the ways to pay are the way in, as a locked price's is elsewhere. */
  const locked = lines.some((one) => one.locked || !!one.product?.priceHidden)
  /** Email begins with their own address where they are logged in (their account's, which is theirs), and empty
   * for anyone else: an address given to .VIP, "Viewing as", only says who the store is shown for, and may not be
   * theirs (Dom, 3 Dec: "The email shouldn't be taken from viewing as - again as it may not be theirs, so just keep
   * this field empty". Until then it began with whatever address the desk knew them by, given or proved). */
  const known = visiting ? '' : shop.member.email || ''
  const [email, setEmail] = useState(known)
  const [to, setTo] = useState<Address>(() => (onFile(shop.member.shipTo) ? partsOf(shop.member.shipTo) : { ...NO_ADDRESS, name: shop.member.name }))
  const [card, setCard] = useState(TEST_CARD)
  const [same, setSame] = useState(true)
  const [holder, setHolder] = useState('')
  const [bill, setBill] = useState({ country: US, zip: '' })
  const [busy, setBusy] = useState<'card' | 'apple' | null>(null)
  const [error, setError] = useState('')
  /** Stripe's own pieces say whether they are whole (the live site, and the build with a key: `StripeFields`). */
  const [stripeWhole, setStripeWhole] = useState(false)
  const stripe = useRef<StripeTake | null>(null)

  const key = shop.stripeKey || REHEARSAL_KEY
  const rehearsal = !shop.stripeKey && !!REHEARSAL_KEY
  const ours = !key
  const billing = !ships || !same
  const flaws = ours ? flawsIn({ email, to: ships ? to : null, card, bill: billing ? { holder, ...bill } : null }) : {}
  const formWhole = ours ? !Object.keys(flaws).length : stripeWhole
  /** The fields that have been typed in, and of those the ones since left: what is wrong with one is said from then,
   * and no longer than it is wrong. (Stripe's fields say it themselves.) */
  const typed = useRef(new Set<string>())
  const [left, setLeft] = useState<string[]>([])
  const wrong = Object.keys(flaws).filter((name) => left.includes(name))
  const leave = (e: FocusEvent<HTMLElement>) => {
    const { name } = e.target as HTMLInputElement
    if (typed.current.has(name) && !left.includes(name)) setLeft([...left, name])
  }
  const ready = all && !locked && formWhole && !busy

  /** The demo's orders, one for each line, as the demo's store places them. */
  const placeDemo = async (how: { wallet?: boolean; email: string; name: string; shipTo?: string }) => {
    const placed = await backend.paid('demo', { product: '', lines: asked, email: how.email, name: how.name, ...(sent ? { promo: sent } : {}), ...(how.wallet ? { wallet: true } : {}), ...(how.shipTo ? { shipTo: how.shipTo } : {}) })
    if ('error' in placed) return setError(whyNot(placed.error))
    finish(placed, how.email, placed.shipTo ?? how.shipTo ?? '')
  }
  /** Paid: the cart is emptied, .VIP views as the address that paid, and the receipt takes the cart's place. */
  const finish = (placed: Placed, paidAs: string, shipTo: string) => {
    emptyCart()
    const as = (placed.email ?? paidAs).trim().toLowerCase()
    onDone({ placed, email: as, shipTo })
    if (anEmail(as)) (DESK?.viewAs?.(as), host?.onPaidAs?.(as))
  }

  const pay = async () => {
    if (!ready) return
    setError('')
    setBusy('card')
    if (ours) await placeDemo({ email: email.trim(), name: (ships ? to.name : holder).trim() || holder.trim(), shipTo: ships ? linesOf(to) : undefined })
    else {
      const failed = await stripe.current?.(rehearsal)
      if (failed) setError(failed)
    }
    setBusy(null)
  }
  const byWallet = async () => {
    setError('')
    if (locked) return onLogIn()
    if (!all) return setError(whyNot('hidden'))
    if (!ours) return wallet.can === false ? setError(whyNot('wallet')) : wallet.show()
    setBusy('apple')
    // (the demo's wallet: about a second, as a wallet's sheet would take, and then the orders. A real wallet gives
    // the payer's own name and email: the live store asks Apple's sheet for both where nobody is logged in (Pay.tsx,
    // `useWallet`), and nothing of who .VIP is "Viewing as" goes with a payment. The demo has no wallet to ask, so
    // it takes what was typed in the form, the address in Email and the name (Dom, 3 Dec: "Sample member is shown
    // after checking out on a product - instead we should take the first/second name they added during checkout"),
    // and its own sample person's for whichever was not typed)
    const typed = anEmail(email) ? email.trim() : ''
    const named = (ships ? to.name : holder).trim() || holder.trim()
    await Promise.all([placeDemo({ wallet: true, email: typed || (visiting ? WALLET.email : shop.member.email), name: visiting ? named || WALLET.name : shop.member.name }), new Promise((ok) => setTimeout(ok, 1100))])
    setBusy(null)
  }
  const wallet = useWallet(shop.stripeKey, backend, {
    cents: total,
    items: [...lines.map((one) => ({ label: `${one.product ? titleOf(one.product) : ''}${whichOf(one) ? `, ${whichOf(one)}` : ''}${one.count > 1 ? ` × ${one.count}` : ''}`, amount: one.cents })), ...(shipping ? [{ label: 'Shipping', amount: shipping }] : [])],
    visiting,
    ships,
    asked: (payer) => ({ product: '', lines: asked, email: payer?.email || email.trim(), ...(payer?.name ? { name: payer.name } : {}), ...(sent ? { promo: sent } : {}) }),
    onDone: (placed) => finish(placed, placed.email ?? email, placed.shipTo ?? ''),
    onError: setError,
  })
  // Apple Pay is beside the card's button wherever that is (Dom: “Apple Pay must stay as a simple option in checkout”;
  // 9 Dec: “The check out with apple button is missing currently”). It was shown only where Stripe said the browser
  // could pay by it, and so not at all in Chrome; a browser with no Apple Pay is told so when it is pressed (`byWallet`)
  const withWallet = true

  const part = (name: keyof Address) => (value: string) => setTo((was) => ({ ...was, [name]: value }))

  // (a message is the step's it was said on: going on to the form, or back to the cart, it is gone)
  useEffect(() => setError(''), [step])

  // ---- The cart itself (Dom, 8 Dec: "a singular 'cart' page, with larger image visuals like a beautifully designed
  // cart page. At the bottom of this page is Check Out with Apple Pay and Check Out buttons"), set out as Apple's bag
  // is: what it all comes to at its head; each thing large, with its name, which one, how many, its price and
  // Remove; the sums; and the two ways on, Apple's own button at the left. Apple Pay pays here and now ("Apple Pay
  // just verifies and checks out on this page"); Check Out is the form, a step of its own
  if (step === 'bag') {
    const shownSub = lines.reduce((sum, one) => sum + one.shown, 0)
    const shownTotal = shownSub + shipping
    const off = lines.reduce((sum, one) => sum + one.off, 0)
    return (
      <Page host={host} className="cx cx--bag" busy={!!busy} heading>
        {/* (it began "Your cart total is $X." until Dom's note of 9 Dec: "Remove 'Your cart total is $390.00.' The items
            and the button should fit on one page") */}
        <ul className="cx-bag">
          {lines.map((one) => (
            <BagRow key={`${one.line.product}:${one.line.option ?? ''}`} one={one} />
          ))}
        </ul>
        <dl className="cx-sums cx-bag__sums">
          <div>
            <dt>Subtotal</dt>
            <dd>{usd(shownSub + off)}</dd>
          </div>
          {off > 0 && promo && (
            <div className="cx-code">
              <dt>
                {promoName(promo)} <span>· {promo.percent}% off</span>
              </dt>
              <dd>−{usd(off)}</dd>
            </div>
          )}
          <div>
            <dt>Shipping</dt>
            <dd>{shipping ? usd(shipping) : 'Free'}</dd>
          </div>
          <div className="cx-total">
            <dt>Total</dt>
            <dd>{usd(shownTotal)}</dd>
          </div>
        </dl>
        {locked && <p className="cx-bag__note">Log in to pay these prices.</p>}
        <div className="cx-bag__go" data-one={!withWallet || undefined}>
          {withWallet && (busy === 'apple' ? <PayingWithApple /> : <ApplePay dark={dark} kind="check-out" busy={!!busy || (!all && !locked) || (!ours && !rehearsal && !locked && wallet.can === null)} onPress={() => void byWallet()} />)}
          <button type="button" className="ui-btn cx-checkout" disabled={!!busy || (!all && !locked)} onClick={() => (locked ? onLogIn() : onStep('checkout'))}>
            Check Out
          </button>
        </div>
        {error && (
          <p className="cx-said" role="alert">
            {error}
          </p>
        )}
        {(ours || rehearsal) && <p className="cx-demo">{DEMO_SAYS}</p>}
      </Page>
    )
  }

  // ---- Check Out: the form, which was the right of the page the cart and checkout shared (Dom, 8 Dec: "Check out
  // takes you to the previously designed right side of the page (with checkout information)"), as it was, a step of
  // its own. Its way back to the cart is the window's (the desk's bar, the phone's Back); the store's own site,
  // which has neither, has its own
  return (
    <Page host={host} className="cx cx--form" busy={!!busy} heading>
      {!host && !DESK?.cartStep && (
        <button type="button" className="cx-back" onClick={() => onStep('bag')}>
          ‹ Cart
        </button>
      )}
      <section className="cx-pay" aria-label="Payment" onChange={(e) => (typed.current.add((e.target as HTMLInputElement).name), setError(''))} onBlur={leave}>
        {withWallet && (
          <>
            {busy === 'apple' ? <PayingWithApple /> : <div className="pay-ways cx-wallet" data-one>
              <ApplePay dark={dark} busy={!!busy || !all || (!ours && !rehearsal && wallet.can === null)} onPress={() => void byWallet()} />
            </div>}
            <p className="cx-or">
              <span>Or pay with card</span>
            </p>
          </>
        )}
        {ours ? (
          <>
            <fieldset className="cx-part">
              <legend className="cx-head">{ships ? FIELDS.contact.heading : 'Contact information'}</legend>
              <label className="cx-label" htmlFor="cx-email">
                {FIELDS.contact.email.label}
              </label>
              <div className="cx-group">
                <input id="cx-email" className="cx-in" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder={FIELDS.contact.email.placeholder} value={email} aria-invalid={wrong.includes('email') || undefined} aria-describedby={wrong[0] === 'email' ? 'cx-wrong' : undefined} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </fieldset>
            {ships && (
              <fieldset className="cx-part">
                <legend className="cx-label">{FIELDS.ship.label}</legend>
                <div className="cx-group">
                  <Field name="name" label={FIELDS.ship.name} value={to.name} onValue={part('name')} auto="shipping name" wrong={wrong} />
                  <Country name="country" label={FIELDS.ship.country} value={to.country} onValue={part('country')} auto="shipping country" />
                  <Field name="address-line1" label={FIELDS.ship.line1} value={to.line1} onValue={part('line1')} auto="shipping address-line1" wrong={wrong} />
                  <Field name="address-line2" label={FIELDS.ship.line2} value={to.line2} onValue={part('line2')} auto="shipping address-line2" wrong={wrong} />
                  <Field name="city" label={FIELDS.ship.city} value={to.city} onValue={part('city')} auto="shipping address-level2" wrong={wrong} />
                  <div className="cx-pair">
                    <Field name="postal-code" label={FIELDS.ship.postcode} value={to.postcode} onValue={part('postcode')} auto="shipping postal-code" inputMode={to.country === US ? 'numeric' : undefined} wrong={wrong} />
                    {to.country === US ? (
                      <label className="cx-cell">
                        <span className="sr">{FIELDS.ship.region}</span>
                        <select className="cx-in" name="state" autoComplete="shipping address-level1" value={stateOf(to.region) ?? ''} aria-invalid={wrong.includes('state') || undefined} aria-describedby={wrong[0] === 'state' ? 'cx-wrong' : undefined} onChange={(e) => part('region')(e.target.value)}>
                          <option value="" disabled>
                            {FIELDS.ship.region}
                          </option>
                          {US_STATES.map(([code, name]) => (
                            <option key={code} value={code}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <Field name="state" label={FIELDS.ship.region} value={to.region} onValue={part('region')} auto="shipping address-level1" wrong={wrong} />
                    )}
                  </div>
                </div>
              </fieldset>
            )}
            <fieldset className="cx-part">
              <legend className="cx-head">{FIELDS.card.heading}</legend>
              <span className="cx-label" id="cx-card">
                {FIELDS.card.label}
              </span>
              {/* (the browser is asked not to remember any of it: it is a test card, and nothing typed here is kept) */}
              <div className="cx-group" role="group" aria-labelledby="cx-card">
                <Field name="cardnumber" label="Card number" placeholder={FIELDS.card.number} value={card.number} onValue={(v) => setCard((c) => ({ ...c, number: inFours(v) }))} auto="off" inputMode="numeric" wrong={wrong} />
                <div className="cx-pair">
                  <Field name="exp-date" label="Expiration date" placeholder={FIELDS.card.expiry} value={card.expiry} onValue={(v) => setCard((c) => ({ ...c, expiry: asExpiry(v) }))} auto="off" inputMode="numeric" wrong={wrong} />
                  <Field name="cvc" label="Security code" placeholder={FIELDS.card.code} value={card.code} onValue={(v) => setCard((c) => ({ ...c, code: v.replace(/\D/g, '').slice(0, 4) }))} auto="off" inputMode="numeric" wrong={wrong} />
                </div>
              </div>
              {ships && (
                <label className="cx-check">
                  <input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} />
                  <span>{FIELDS.card.same}</span>
                </label>
              )}
              {billing && (
                <>
                  <label className="cx-label" htmlFor="cx-holder">
                    {FIELDS.card.holder.label}
                  </label>
                  <div className="cx-group">
                    <input id="cx-holder" className="cx-in" name="ccname" type="text" autoComplete="off" placeholder={FIELDS.card.holder.placeholder} value={holder} aria-invalid={wrong.includes('ccname') || undefined} aria-describedby={wrong[0] === 'ccname' ? 'cx-wrong' : undefined} onChange={(e) => setHolder(e.target.value)} />
                  </div>
                  <span className="cx-label" id="cx-bill">
                    {FIELDS.card.country}
                  </span>
                  <div className="cx-group" role="group" aria-labelledby="cx-bill">
                    <Country name="billing-country" label={FIELDS.card.country} value={bill.country} onValue={(v) => setBill((b) => ({ ...b, country: v }))} auto="off" />
                    <Field name="billing-postal-code" label={FIELDS.card.zip} value={bill.zip} onValue={(v) => setBill((b) => ({ ...b, zip: v }))} auto="off" inputMode={bill.country === US ? 'numeric' : undefined} wrong={wrong} />
                  </div>
                </>
              )}
            </fieldset>
          </>
        ) : (
          <StripeFields stripeKey={key} rehearsal={rehearsal} backend={backend} cents={total} ships={ships} visiting={visiting} email={email} onEmail={setEmail} lines={asked} promo={sent} onFile={shop.member.shipTo} name={shop.member.name} take={stripe} onWhole={setStripeWhole} onDone={finish} />
        )}
        <button type="button" className="ui-btn cx-go" data-busy={busy === 'card' || undefined} disabled={!ready} aria-disabled={!ready || undefined} onClick={() => void pay()}>
          Pay {usd(total)}
        </button>
        {/* (under the button and not under the field: a line that came between them as a field was left would move what
            is being pressed out from under the press) */}
        {(error || wrong.length > 0) && (
          <p className="cx-said" role="alert" id="cx-wrong">
            {error || flaws[wrong[0]!]}
          </p>
        )}
        {(ours || rehearsal) && <p className="cx-demo">{DEMO_SAYS}</p>}
      </section>
    </Page>
  )
}

/** One thing in the cart, as Apple's bag sets one out: its picture, large, at the left; its name, which one it is,
 * and how many (a menu of counts, where more than one can be had); its price at the right, with Remove under it. */
function BagRow({ one }: { one: Line }) {
  const { product, line } = one
  // (how many of it one order can hold: shared/rules.ts, `ordersMany`. Dom, 3 Dec, of a piece's line: "Quantity should be
  // editable here")
  const most = product && ordersMany(product) ? Math.min(MOST_AT_ONCE, product.left ?? MOST_AT_ONCE) : 1
  const which = whichOf(one)
  const name = product ? titleOf(product) : 'No longer in the store'
  const face = product ? faceOf(product) : null
  return (
    <li className="cx-item" data-off={!one.buys || undefined} data-line={line.product}>
      <span className="cx-item__pic" aria-hidden="true">
        {face ? <img src={face.small} srcSet={face.set} sizes="260px" alt="" decoding="async" /> : product ? <KindIcon kind={product.kind} size={40} width={1.2} /> : null}
      </span>
      <div className="cx-item__what">
        <h2 className="cx-item__name">{name}</h2>
        {which && <p className="cx-item__which">{which}</p>}
        {most > 1 ? (
          <label className="cx-item__qty">
            <span className="sr">Quantity of {name}</span>
            <select value={one.count} onChange={(e) => countLine(line, Number(e.target.value))}>
              {Array.from({ length: Math.max(most, one.count) }, (_, n) => n + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="cx-item__which cx-item__one">Qty 1</p>
        )}
        {!one.buys && <p className="cx-item__which cx-unavailable">{product?.priceHidden ? 'Log in to buy this' : 'Not available now'}</p>}
      </div>
      <div className="cx-item__end">
        {one.buys && (
          <p className="cx-item__price">
            {one.was > 0 && (
              <s>
                <span className="sr">Was </span>
                {usd(one.was)}
              </s>
            )}
            <b>{usd(one.shown)}</b>
          </p>
        )}
        {one.buys && one.named && <p className="cx-item__named">{one.named}</p>}
        <button type="button" className="cx-remove" aria-label={`Remove ${name}`} onClick={() => removeLine(line)}>
          Remove
        </button>
      </div>
    </li>
  )
}
/** One field of a group: what it is, said by its placeholder as Stripe's grouped fields say it (and to a screen
 * reader by its label). */
function Field({ name, label, placeholder, value, onValue, auto, inputMode, wrong }: { name: string; label: string; placeholder?: string; value: string; onValue: (value: string) => void; auto: string; inputMode?: 'numeric'; /** The form's fields that are said to be wrong, the first of them the one the line under the form is of. */ wrong: string[] }) {
  return (
    <label className="cx-cell">
      <span className="sr">{label}</span>
      <input className="cx-in" name={name} type="text" autoComplete={auto} inputMode={inputMode} spellCheck={false} placeholder={placeholder ?? label} value={value} aria-invalid={wrong.includes(name) || undefined} aria-describedby={wrong[0] === name ? 'cx-wrong' : undefined} onChange={(e) => onValue(e.target.value)} />
    </label>
  )
}

/** Country or region: a select, the United States first (shared/address.ts). */
function Country({ name, label, value, onValue, auto }: { name: string; label: string; value: string; onValue: (value: string) => void; auto: string }) {
  return (
    <label className="cx-cell">
      <span className="sr">{label}</span>
      <select className="cx-in" name={name} autoComplete={auto} value={value} onChange={(e) => onValue(e.target.value)}>
        {COUNTRIES.map((country) => (
          <option key={country.code} value={country.code}>
            {country.name}
          </option>
        ))}
      </select>
    </label>
  )
}

/** The receipt, for the whole cart: "It’s yours.", each thing and what was paid for it, where it goes, and the one
 * button, "Go to my VIP" (Dom, 2 Dec). */
function Receipt({ done, onVip, host }: { done: Done; onVip: () => void; host?: CartHost }) {
  const orders = done.placed.orders ?? [done.placed.order]
  const paid = orders.reduce((sum, order) => sum + Math.round(order.paid * 100), 0)
  const lines = done.shipTo.split('\n').filter((line) => line.trim())
  const shipTo = lines.length ? [lines[0], (lines.length > 2 ? lines[lines.length - 1]! : '').split(',')[0]!.trim()].filter(Boolean).join(', ') : ''
  const go = () => (DESK?.viewAs ? DESK.viewAs(done.email, true) : onVip())
  return (
    <Page host={host} className="cx cx--done">
      <section className="cx-done" aria-label="Receipt">
        <span className="ui-check">
          <Tick />
        </span>
        {host ? <h3 className="t-title">It’s yours.</h3> : <h1 className="t-title">It’s yours.</h1>}
        <p className="t-words">We’ll email you when it is on its way.{done.email ? ` Your receipt is on its way to ${done.email}.` : ''}</p>
        <dl className="ui-card rows cx-paid">
          {orders.map((order) => (
            <div key={order.id}>
              <dt>
                {order.productName.replace(/^Workspace,\s*/i, '')}
                {order.option ? <span className="t-3">{`, ${order.option.replace(/\s#[0-9a-f]{3,8}$/i, '')}`}</span> : null}
              </dt>
              <dd>{order.status === 'Needs review' ? 'Being checked' : usd(Math.round(order.paid * 100))}</dd>
            </div>
          ))}
          <div className="cx-total">
            <dt>Paid</dt>
            <dd>{usd(paid)}</dd>
          </div>
          {shipTo && (
            <div>
              <dt>Ship to</dt>
              <dd>{shipTo}</dd>
            </div>
          )}
          <div>
            <dt>Reference</dt>
            {/* (each reference is kept whole: with three, the last was broken at its hyphen, "SV-" at the line's end) */}
            <dd>
              {orders.map((order, n) => (
                <Fragment key={order.reference}>
                  {n > 0 && ', '}
                  <span className="cx-ref">{order.reference}</span>
                </Fragment>
              ))}
            </dd>
          </div>
        </dl>
        <button type="button" className="ui-btn cx-vip" onClick={go}>
          Go to my VIP
        </button>
      </section>
    </Page>
  )
}

// ---- The live site's card form: Stripe's own pieces, in the same places as the demo's fields

/** Takes the payment with Stripe's pieces as they stand; says what is to be said where it did not go through. */
type StripeTake = (rehearsal: boolean) => Promise<string | null>

/** Stripe's address, as the store keeps one: a few lines (shared/address.ts). */
const addressOf = (value: { name?: string; address?: Record<string, string | null | undefined> } | null): string => {
  if (!value?.address) return ''
  const a = value.address
  return linesOf({ name: value.name ?? '', line1: a.line1 ?? '', line2: a.line2 ?? '', city: a.city ?? '', region: a.state ?? '', postcode: a.postal_code ?? '', country: a.country ?? '' })
}

/** Stripe's Link Authentication Element (the email), its Address Element in shipping mode (where something is
 * posted), and its Payment Element (the card), in the cart's three places, made in Stripe's deferred mode (an amount
 * and a currency, no payment yet) and dressed from the page (Pay.tsx, `dressOf`). Link's own offer to save the
 * details is not shown (`wallets` and Link off, as the page is Shrug's). The payment is begun by the store for the
 * whole cart only when Pay is pressed, and confirmed with Stripe's pieces; the orders are the store's, once Stripe
 * says it arrived. With a build's key and none from the store (`rehearsal`), Stripe looks the card over
 * (`elements.submit()`) and that is all: nothing is confirmed or charged, and the demo's orders are placed. */
function StripeFields({ stripeKey, rehearsal, backend, cents, ships, visiting, email, onEmail, lines, promo, onFile: kept, name, take, onWhole, onDone }: { stripeKey: string; rehearsal: boolean; backend: Backend; cents: number; ships: boolean; visiting: boolean; email: string; onEmail: (email: string) => void; lines: CartLine[]; promo?: string; onFile: string; name: string; take: { current: StripeTake | null }; onWhole: (whole: boolean) => void; onDone: (placed: Placed, email: string, shipTo: string) => void }) {
  const probe = useRef<HTMLSpanElement>(null)
  const mailBox = useRef<HTMLDivElement>(null)
  const shipBox = useRef<HTMLDivElement>(null)
  const cardBox = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const held = useRef<{ email: string; address: { name?: string; address?: Record<string, string | null | undefined> } | null }>({ email, address: null })
  const now = useRef({ cents, lines })
  now.current = { cents, lines }
  const group = useRef<any>(null)
  const kit = useRef<any>(null)

  useEffect(() => {
    let gone = false
    const complete = { email: false, address: !ships, payment: false }
    const tell = () => onWhole(complete.email && complete.address && complete.payment)
    const made: any[] = []
    stripeJs()
      .then((Stripe) => {
        if (gone) return
        const stripe = Stripe(stripeKey)
        kit.current = stripe
        const { appearance, fonts } = dressOf(probe.current)
        const elements = stripe.elements({ mode: 'payment', amount: now.current.cents, currency: 'usd', appearance, fonts })
        group.current = elements
        const mail = elements.create('linkAuthentication', { defaultValues: { email: email.trim() } })
        mail.on('change', (event: any) => ((held.current.email = event.value?.email ?? ''), onEmail(held.current.email), (complete.email = !!event.complete), tell()))
        mail.mount(mailBox.current!)
        made.push(mail)
        if (ships) {
          const parts = kept ? partsOf(kept) : null
          const to = elements.create('address', {
            mode: 'shipping',
            defaultValues: { name: parts?.name || name, ...(parts ? { address: { line1: parts.line1, line2: parts.line2, city: parts.city, state: parts.region, postal_code: parts.postcode, country: parts.country || 'US' } } : {}) },
          })
          to.on('change', (event: any) => ((held.current.address = event.value ?? null), (complete.address = !!event.complete), tell()))
          to.mount(shipBox.current!)
          made.push(to)
        }
        const card = elements.create('payment', { layout: 'tabs', wallets: { applePay: 'never', googlePay: 'never' }, terms: { card: 'never' } })
        card.on('change', (event: any) => ((complete.payment = !!event.complete), tell()))
        card.mount(cardBox.current!)
        made.push(card)
        for (const piece of made) piece.on('loaderror', () => !gone && setFailed(true))
      })
      .catch(() => !gone && setFailed(true))
    return () => {
      gone = true
      for (const piece of made) piece.destroy()
      group.current = null
      onWhole(false)
    }
  }, [stripeKey, ships]) // eslint-disable-line react-hooks/exhaustive-deps
  // (a line taken out or one more of it: Stripe's pieces are told the new amount, and keep what is in them)
  useEffect(() => {
    group.current?.update({ amount: cents })
  }, [cents])
  // (the window turned light or dark with the cart open: Stripe's pieces are dressed again, as the page now is, and
  // keep what is in them. Left as they were, they were a dark form on a white page, or a pale one on black)
  useEffect(() => {
    const again = new MutationObserver(() => group.current?.update({ appearance: dressOf(probe.current).appearance }))
    again.observe(document.documentElement, { attributes: true, attributeFilter: ['data-look'] })
    return () => again.disconnect()
  }, [])

  take.current = async (rehearsing) => {
    const elements = group.current
    const stripe = kit.current
    if (!elements || !stripe) return whyNot('unpaid')
    // (what is wrong in Stripe's own fields is said by Stripe, under the field)
    const { error: unfinished } = await elements.submit()
    if (unfinished) return unfinished.type === 'validation_error' ? '' : whyNot('unpaid')
    const mail = held.current.email.trim()
    const shipTo = ships ? addressOf(held.current.address) : ''
    const buyer = held.current.address?.name ?? ''
    if (rehearsing) {
      const placed = await backend.paid('demo', { product: '', lines: now.current.lines, email: mail, name: buyer, ...(promo ? { promo } : {}), ...(shipTo ? { shipTo } : {}) })
      if ('error' in placed) return whyNot(placed.error)
      onDone(placed, mail, shipTo)
      return null
    }
    // The store begins the payment, for the whole cart, at its own prices; the address is on the payment itself
    // (the Address Element puts it there as `shipping`), so nothing is kept on file beforehand
    const asked: Asked = { ...(visiting ? { product: '', lines: now.current.lines, email: mail, name: buyer, shipping: ships } : { product: '', lines: now.current.lines, receipt: mail, shipping: ships }), ...(promo ? { promo } : {}) }
    const started = await backend.pay(asked)
    if ('error' in started) return whyNot(started.error)
    if (!('clientSecret' in started)) return whyNot('server')
    // (the price was changed between the page being drawn and now: nothing is taken at a price that was not shown)
    if (started.cents !== now.current.cents) return whyNot('points')
    const { error: refused, paymentIntent } = await stripe.confirmPayment({ elements, clientSecret: started.clientSecret, confirmParams: { return_url: window.location.href }, redirect: 'if_required' })
    if (refused) return whyNot('unpaid')
    const placed = await backend.paid(paymentIntent?.id ?? started.payment, asked)
    if ('error' in placed) return whyNot(placed.error)
    onDone(placed, mail, shipTo)
    return null
  }

  const box = (heading: ReactNode, ref: { current: HTMLDivElement | null }, label?: string) => (
    <div className="cx-part">
      {heading}
      {label && <span className="cx-label">{label}</span>}
      <div className="cx-stripe" ref={ref} />
    </div>
  )
  return (
    <>
      {/* (one of the page's own fields, out of sight, which Stripe's pieces are dressed from) */}
      <span className="cx-probe" ref={probe} aria-hidden="true">
        {/* (in the box the page's fields are drawn in: the ground and the corners are the box's, not the field's) */}
        <span className="cx-group">
          <input className="cx-in" tabIndex={-1} readOnly placeholder="probe" />
        </span>
        <p className="cx-said">probe</p>
      </span>
      {box(<p className="cx-head">{ships ? FIELDS.contact.heading : 'Contact information'}</p>, mailBox)}
      {ships && box(null, shipBox, FIELDS.ship.label)}
      {box(<p className="cx-head">{FIELDS.card.heading}</p>, cardBox)}
      {failed && (
        <p className="cx-said" role="alert">
          The card form didn’t load. Check your connection and try again.
        </p>
      )}
    </>
  )
}
