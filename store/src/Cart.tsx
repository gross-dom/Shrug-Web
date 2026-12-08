import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { asksAddress, finishOf, MOST_AT_ONCE, notOurs, onFile, ordersMany, soldOut, wayOf, type Address, type Product } from '../shared/rules'
import { COUNTRIES, linesOf, NO_ADDRESS, partsOf, stateOf, US, US_STATES, whole as wholeAddress, zipOf } from '../shared/address'
import { priced, type CartLine } from '../shared/cart'
import type { Asked, Backend, Placed, Shop } from './backend'
import { countLine, emptyCart, removeLine, useCart } from './cart'
import { DESK } from './desk'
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
// A page of the store's own: in .VIP's window on the desk (`?k=yours&s=cart&solo=.VIP`, the desk's address
// `?open=vip&at=cart`), and at `?s=cart` on the store's own site. It is Stripe Checkout's page in the store's dress.
// Two columns, as Stripe sets them (one, the summary first, where the window is narrow):
//
// - the summary: each line (its small picture, its name, which one it is, "Qty n" with a quiet − and + and Remove,
//   its price at the right), then Subtotal, Shipping and Total due. Every price is the store's own rule for whoever
//   is paying (shared/cart.ts, `priced`, of the things as the store sends them to whoever is logged in, or to a
//   visitor): the server works them all out again for itself.
// - the form, in Stripe's order, with Stripe's labels, placeholders and groups (`FIELDS`, below, which the cart's
//   check holds too): Apple Pay first, then "Or pay with card"; the email; where it goes, for a posted thing; the
//   card; and one button that says what it will pay, asleep until the form is whole. No Link, no "Save my
//   information", no "Powered by Stripe": it is Shrug's page.
//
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
// "Go to my VIP", is .VIP's Read part, viewing as it. Leaving the cart and coming back shows it fresh: the page is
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
/** Whether the card's fields could be a card: a number of 13 to 19 digits that passes Luhn's sum, a month and a
 * year not gone, and three or four digits on its back. (Nothing more is known of it, and it goes nowhere.) */
const cardWhole = (card: { number: string; expiry: string; code: string }) => {
  const digits = card.number.replace(/\D/g, '')
  const luhn = [...digits].reverse().reduce((sum, d, n) => sum + (n % 2 ? ((Number(d) * 2) % 10) + (Number(d) >= 5 ? 1 : 0) : Number(d)), 0) % 10 === 0
  const [mm, yy] = card.expiry.split('/').map((part) => Number(part.trim()))
  const now = new Date()
  const due = !!mm && mm >= 1 && mm <= 12 && yy !== undefined && !Number.isNaN(yy) && (2000 + yy > now.getFullYear() || (2000 + yy === now.getFullYear() && mm >= now.getMonth() + 1))
  return digits.length >= 13 && digits.length <= 19 && luhn && due && /^\d{3,4}$/.test(card.code.trim())
}

/** A line of the cart, as the summary shows it: the thing (where it is still in the store for them), its price
 * for them, and whether it can be paid for now. */
interface Line {
  line: CartLine
  product: Product | null
  count: number
  cents: number
  postage: number
  due: number
  /** It can be bought with money now, by whoever is paying. */
  buys: boolean
  ships: boolean
}

function linesOfCart(lines: CartLine[], products: Product[]): Line[] {
  return lines.map((line) => {
    const product = products.find((p) => p.id === line.product) ?? null
    if (!product) return { line, product, count: line.count, cents: 0, postage: 0, due: 0, buys: false, ships: false }
    const { count, cents, postage, due } = priced(product, line)
    const buys = wayOf(product) === 'buy' && !product.priceHidden && !notOurs(product) && !soldOut(product) && (!product.options.length || product.options.includes(line.option ?? '')) && due > 0
    return { line, product, count, cents, postage, due, buys, ships: asksAddress(product) }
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

export function CartView({ shop, visiting, backend, onPlaced, onVip, host }: { shop: Shop; visiting: boolean; backend: Backend; onPlaced: (placed: Placed) => void; /** "Go to my VIP", where there is no desk to ask. */ onVip: () => void; host?: CartHost }) {
  const kept = useCart()
  const lines = useMemo(() => linesOfCart(kept, shop.products), [kept, shop.products])
  const [done, setDone] = useState<Done | null>(null)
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
  return <Checkout lines={lines} shop={shop} visiting={visiting} backend={backend} dark={dark} host={host} onDone={(paid) => (setDone(paid), onPlaced(paid.placed))} />
}

function Checkout({ lines, shop, visiting, backend, dark, host, onDone }: { lines: Line[]; shop: Shop; visiting: boolean; backend: Backend; dark: boolean; host?: CartHost; onDone: (done: Done) => void }) {
  const subtotal = lines.reduce((sum, one) => sum + one.cents, 0)
  const shipping = lines.reduce((sum, one) => sum + one.postage, 0)
  const total = lines.reduce((sum, one) => sum + one.due, 0)
  const ships = lines.some((one) => one.ships)
  const all = lines.every((one) => one.buys)
  const asked = lines.map((one) => one.line)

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
  const formWhole = ours ? anEmail(email) && (!ships || wholeAddress(to)) && cardWhole(card) && (!billing || (!!holder.trim() && (bill.country !== US || !!zipOf(bill.zip)))) : stripeWhole
  const ready = all && formWhole && !busy

  /** The demo's orders, one for each line, as the demo's store places them. */
  const placeDemo = async (how: { wallet?: boolean; email: string; name: string; shipTo?: string }) => {
    const placed = await backend.paid('demo', { product: '', lines: asked, email: how.email, name: how.name, ...(how.wallet ? { wallet: true } : {}), ...(how.shipTo ? { shipTo: how.shipTo } : {}) })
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
    if (!all) return setError(whyNot('hidden'))
    if (!ours) return wallet.show()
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
    asked: (payer) => ({ product: '', lines: asked, email: payer?.email || email.trim(), ...(payer?.name ? { name: payer.name } : {}) }),
    onDone: (placed) => finish(placed, placed.email ?? email, placed.shipTo ?? ''),
    onError: setError,
  })
  const withWallet = ours || rehearsal || wallet.can !== false

  const part = (name: keyof Address) => (value: string) => (setTo((was) => ({ ...was, [name]: value })), setError(''))

  return (
    <Page host={host} className="cx" busy={!!busy} heading>
      <section className="cx-sum" aria-label="Order summary">
        <ul className="cx-lines">
          {lines.map((one) => (
            <LineRow key={`${one.line.product}:${one.line.option ?? ''}`} one={one} />
          ))}
        </ul>
        <dl className="cx-sums">
          <div>
            <dt>Subtotal</dt>
            <dd>{usd(subtotal)}</dd>
          </div>
          <div>
            <dt>Shipping</dt>
            <dd>{shipping ? usd(shipping) : 'Free'}</dd>
          </div>
          <div className="cx-total">
            <dt>Total due</dt>
            <dd>{usd(total)}</dd>
          </div>
        </dl>
      </section>

      <section className="cx-pay" aria-label="Payment">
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
                <input id="cx-email" className="cx-in" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder={FIELDS.contact.email.placeholder} value={email} onChange={(e) => (setEmail(e.target.value), setError(''))} />
              </div>
            </fieldset>
            {ships && (
              <fieldset className="cx-part">
                <legend className="cx-label">{FIELDS.ship.label}</legend>
                <div className="cx-group">
                  <Field name="name" label={FIELDS.ship.name} value={to.name} onValue={part('name')} auto="shipping name" />
                  <Country name="country" label={FIELDS.ship.country} value={to.country} onValue={part('country')} auto="shipping country" />
                  <Field name="address-line1" label={FIELDS.ship.line1} value={to.line1} onValue={part('line1')} auto="shipping address-line1" />
                  <Field name="address-line2" label={FIELDS.ship.line2} value={to.line2} onValue={part('line2')} auto="shipping address-line2" />
                  <Field name="city" label={FIELDS.ship.city} value={to.city} onValue={part('city')} auto="shipping address-level2" />
                  <div className="cx-pair">
                    <Field name="postal-code" label={FIELDS.ship.postcode} value={to.postcode} onValue={part('postcode')} auto="shipping postal-code" inputMode={to.country === US ? 'numeric' : undefined} />
                    {to.country === US ? (
                      <label className="cx-cell">
                        <span className="sr">{FIELDS.ship.region}</span>
                        <select className="cx-in" name="state" autoComplete="shipping address-level1" value={stateOf(to.region) ?? ''} onChange={(e) => part('region')(e.target.value)}>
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
                      <Field name="state" label={FIELDS.ship.region} value={to.region} onValue={part('region')} auto="shipping address-level1" />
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
                <Field name="cardnumber" label="Card number" placeholder={FIELDS.card.number} value={card.number} onValue={(v) => setCard((c) => ({ ...c, number: inFours(v) }))} auto="off" inputMode="numeric" />
                <div className="cx-pair">
                  <Field name="exp-date" label="Expiration date" placeholder={FIELDS.card.expiry} value={card.expiry} onValue={(v) => setCard((c) => ({ ...c, expiry: asExpiry(v) }))} auto="off" inputMode="numeric" />
                  <Field name="cvc" label="Security code" placeholder={FIELDS.card.code} value={card.code} onValue={(v) => setCard((c) => ({ ...c, code: v.replace(/\D/g, '').slice(0, 4) }))} auto="off" inputMode="numeric" />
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
                    <input id="cx-holder" className="cx-in" name="ccname" type="text" autoComplete="off" placeholder={FIELDS.card.holder.placeholder} value={holder} onChange={(e) => setHolder(e.target.value)} />
                  </div>
                  <span className="cx-label" id="cx-bill">
                    {FIELDS.card.country}
                  </span>
                  <div className="cx-group" role="group" aria-labelledby="cx-bill">
                    <Country name="billing-country" label={FIELDS.card.country} value={bill.country} onValue={(v) => setBill((b) => ({ ...b, country: v }))} auto="off" />
                    <Field name="billing-postal-code" label={FIELDS.card.zip} value={bill.zip} onValue={(v) => setBill((b) => ({ ...b, zip: v }))} auto="off" inputMode={bill.country === US ? 'numeric' : undefined} />
                  </div>
                </>
              )}
            </fieldset>
          </>
        ) : (
          <StripeFields stripeKey={key} rehearsal={rehearsal} backend={backend} cents={total} ships={ships} visiting={visiting} email={email} onEmail={setEmail} lines={asked} onFile={shop.member.shipTo} name={shop.member.name} take={stripe} onWhole={setStripeWhole} onDone={finish} />
        )}
        <button type="button" className="ui-btn cx-go" data-busy={busy === 'card' || undefined} disabled={!ready} aria-disabled={!ready || undefined} onClick={() => void pay()}>
          Pay {usd(total)}
        </button>
        {error && (
          <p className="cx-said" role="alert">
            {error}
          </p>
        )}
        {(ours || rehearsal) && <p className="cx-demo">{DEMO_SAYS}</p>}
      </section>
    </Page>
  )
}

/** One line of the summary. */
function LineRow({ one }: { one: Line }) {
  const { product, line } = one
  // (how many of it one order can hold: shared/rules.ts, `ordersMany`. Dom, 3 Dec, of a piece's line: "Quantity should be
  // editable here")
  const most = product && ordersMany(product) ? Math.min(MOST_AT_ONCE, product.left ?? MOST_AT_ONCE) : 1
  const which = whichOf(one)
  const name = product ? titleOf(product) : 'No longer in the store'
  const face = product ? faceOf(product) : null
  return (
    <li className="cx-line" data-off={!one.buys || undefined}>
      <span className="cx-pic" aria-hidden="true">
        {face ? <img src={face.small} alt="" decoding="async" /> : product ? <KindIcon kind={product.kind} size={20} width={1.4} /> : null}
      </span>
      <span className="cx-what">
        <b>{name}</b>
        {which && <span className="cx-which">{which}</span>}
        <span className="cx-qty">
          <span>Qty {one.count}</span>
          <span className="cx-step" role="group" aria-label={`Quantity of ${name}`}>
            <button type="button" aria-label={`One fewer ${name}`} disabled={one.count <= 1} onClick={() => countLine(line, one.count - 1)}>
              −
            </button>
            <button type="button" aria-label={`One more ${name}`} disabled={one.count >= most} onClick={() => countLine(line, one.count + 1)}>
              +
            </button>
          </span>
          <button type="button" className="cx-remove" aria-label={`Remove ${name}`} onClick={() => removeLine(line)}>
            Remove
          </button>
        </span>
        {!one.buys && <span className="cx-which cx-unavailable">{product?.priceHidden ? 'Log in to buy this' : 'Not available now'}</span>}
      </span>
      <span className="cx-price">{one.buys ? usd(one.cents) : ''}</span>
    </li>
  )
}

/** One field of a group: what it is, said by its placeholder as Stripe's grouped fields say it (and to a screen
 * reader by its label). */
function Field({ name, label, placeholder, value, onValue, auto, inputMode }: { name: string; label: string; placeholder?: string; value: string; onValue: (value: string) => void; auto: string; inputMode?: 'numeric' }) {
  return (
    <label className="cx-cell">
      <span className="sr">{label}</span>
      <input className="cx-in" name={name} type="text" autoComplete={auto} inputMode={inputMode} spellCheck={false} placeholder={placeholder ?? label} value={value} onChange={(e) => onValue(e.target.value)} />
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
function StripeFields({ stripeKey, rehearsal, backend, cents, ships, visiting, email, onEmail, lines, onFile: kept, name, take, onWhole, onDone }: { stripeKey: string; rehearsal: boolean; backend: Backend; cents: number; ships: boolean; visiting: boolean; email: string; onEmail: (email: string) => void; lines: CartLine[]; onFile: string; name: string; take: { current: StripeTake | null }; onWhole: (whole: boolean) => void; onDone: (placed: Placed, email: string, shipTo: string) => void }) {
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
      const placed = await backend.paid('demo', { product: '', lines: now.current.lines, email: mail, name: buyer, ...(shipTo ? { shipTo } : {}) })
      if ('error' in placed) return whyNot(placed.error)
      onDone(placed, mail, shipTo)
      return null
    }
    // The store begins the payment, for the whole cart, at its own prices; the address is on the payment itself
    // (the Address Element puts it there as `shipping`), so nothing is kept on file beforehand
    const asked: Asked = visiting ? { product: '', lines: now.current.lines, email: mail, name: buyer, shipping: ships } : { product: '', lines: now.current.lines, receipt: mail, shipping: ships }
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
