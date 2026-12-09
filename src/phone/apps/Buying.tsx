import { useEffect, useState, type ReactNode } from 'react'
import { Check, Minus, Plus } from 'lucide-react'
import { asksAddress, discounted, dueCents, finishOf, fitPoints, fmtCents, fmtPoints, MOST_AT_ONCE, mostPoints, msrpOver, numberOf, onFile, pieceOf, POINTS, postageCents, priceCents, promoName, promoRow, sellsMany, soldOut, times, wayOf, type Product, type Promo } from '../../../store/shared/rules'
import type { Placed, Shop } from '../../../store/src/backend'
import { PointsMark } from '../../../store/src/brand'
import { Pay, whyNot } from '../../../store/src/Pay'
import { editionOf, offCents, paidOf, shipsOf, shipsWhen } from '../../../store/src/words'
import { refreshAccount } from '../../os/account'
import { backend, checkingOut, loadShop, useShop } from '../../os/shop'
import { createStore, useStore } from '../../os/store'
import { addPhoneNext, LOGIN, LogInSheet } from '../LogIn'
import { closeSheet, openSheet } from '../system'
import { SheetHost, Tray } from '../ui'
import { haptic } from '../native'
import { MyVipSheet } from './Member'
import { brief, drawnOn, optionName, Thumb } from './storebits'
import { VIP } from './Wallet'
import '../../styles/phone/shop.css'

// Buying, on the phone: one tray (ui.tsx, `Tray`), up over whatever is being bought, wherever that is: a
// piece in ArtStore, a book in Books, a chair in Workspace. It is the store's own checkout (store/src/
// Product.tsx) drawn as the phone's: what it is, how many of it (a book: Dom, 30 Nov, "we can probably do the
// quantity selector on the next page"), the points a member would use (theirs to ease off), where it is
// going, what it costs to send, the total, and the ways to pay, set as Apple's store sets its two (Apple Pay's in black, the
// other in blue); then, in the same tray, the receipt. The sums are the store's rules (store/shared/rules.ts)
// and the payment is the store's own (store/src/Pay.tsx): nothing about money is worked out here that is not
// worked out there.
//
// The tray comes up over the page they were on, and put away leaves them on it. It is as simple as it can be
// (Dom, 3 Dec, of the phone: "iOS should use simple checkout. So the tray should be checkout/product/apple pay +
// pay with card buttons. Apple Pay should go straight to checkout (we don't need name/email). Pay with card should
// open the VIP checkout and host checkout there"): its name, the thing, and the two ways to pay. Nobody is asked
// who they are here: Apple Pay brings its own name, address and email, and goes straight through (in the demo,
// as the wallet's sample person: store/src/Pay.tsx, `WALLET`); the other button, "Add to Cart" ("Pay with card"
// until Dom's notes of 8 Dec: "If you add something to your cart from anywhere, a notification button pops up on the
// VIP app icon instead of opening the app"), puts the thing in the cart and opens nothing: .VIP's icon counts it, and
// .VIP is the cart and its Check Out (MyVip.tsx, store/src/Cart.tsx), which asks what Stripe's page asks. A line of
// sums is shown only where there is more to say than the thing's price (shipping, or a member's price beside the
// list price); how many, for a book, is still asked here, since Apple Pay pays for them here. Points alone ask for
// an address only if there is none on file.
//
// With points off (store/shared/rules.ts, `POINTS`: Dom, 1 Dec, "Remove points within the product entirely")
// the tray has no row of points and no knob, and its receipt says neither points spent nor points given.

export const CHECKOUT = 'checkout'

/** What is being bought: which product, in which colour, and how many (a book can be bought several at once). */
export const buying = createStore<{ id: string; option: string; count: number } | null>(null)

/** What was last put in the cart from the tray, by its id: its page's button says "Added", quieter, until the page
 * is left (Dom, 9 Dec: "The 'added' button should stick until I re-hover over the button. It should also change colour
 * to an 'added' state (opacity change)". A phone has no hover, so leaving the page is what puts it back: Product.tsx). */
export const addedHere = createStore<string | null>(null)

/** Brings checkout up for a product, over the app in front. */
export function checkOut(product: Pick<Product, 'id'>, option = '', count = 1) {
  // (counted, os/shop.ts: a checkout begun)
  checkingOut(product.id)
  buying.set({ id: product.id, option, count })
  openSheet(CHECKOUT)
}

function Checkout({ product, shop, visiting, option, count: asked }: { product: Product; shop: Shop; visiting: boolean; option: string; count: number }) {
  const way = wayOf(product)
  const many = sellsMany(product)
  /** How many of it, where it is sold in numbers: asked here, in the tray. */
  const [count, setCount] = useState(asked)
  // "Add to Cart" puts it in the cart and opens nothing (Dom, 8 Dec: "If you add something to your cart from
  // anywhere, a notification button pops up on the VIP app icon instead of opening the app"): the button says
  // it is in, and the tray goes a moment later, leaving them on the page they were on. The count is on .VIP's icon
  const [putIn, setPutIn] = useState(false)
  useEffect(() => {
    if (!putIn) return
    const away = setTimeout(() => closeSheet(), 900)
    return () => clearTimeout(away)
  }, [putIn])
  const added = () => (haptic(), setPutIn(true), addedHere.set(product.id))
  /** So many of it, at its own price. */
  const whole = times(product, many ? count : 1)
  // (a code or a referral email is entered nowhere any more: Dom, 2 Dec, "Fine to kill the add a code thingy
  // entirely". The store's rules and server keep them, for the day they are wanted again)
  const entered: { promo: Promo | null; sent: string | undefined } = { promo: null, sent: undefined }
  const lot = discounted(whole, entered.promo)
  // What the member has to spend. It stays as it was once something is bought, so that the receipt's sums
  // are the ones that were paid
  const [balance, setBalance] = useState(shop.member.points)
  const most = mostPoints({ points: balance }, lot)
  // To begin with every point it will take is used: that is its best price, and the member can ease them off
  const [wanted, setWanted] = useState(most)
  /** More of it or fewer: every point the lot will take is put towards it again, as at first. */
  const howMany = (to: number) => {
    setCount(to)
    setWanted(mostPoints({ points: balance }, times(product, to)))
    setError('')
  }
  const fewest = 1
  const greatest = Math.max(1, Math.min(MOST_AT_ONCE, product.left ?? MOST_AT_ONCE))
  const [done, setDone] = useState<Placed | null>(null)
  const [typed, setTyped] = useState('')
  /** A way to finish that needs an address has been chosen (points alone). */
  const [finishing, setFinishing] = useState(false)
  /** Where a finished order went, where it was typed here. */
  const [sentTo, setSentTo] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (done || busy || shop.member.points === balance) return
    setBalance(shop.member.points)
    setWanted(mostPoints({ points: shop.member.points }, lot))
  }, [shop.member.points]) // eslint-disable-line react-hooks/exhaustive-deps

  const points = way === 'buy' ? fitPoints({ points: balance }, lot, wanted) : 0
  const price = priceCents(lot)
  /** Its price before a code, and what the code takes off it. */
  const list = priceCents(whole)
  const codeOff = list - price
  /** What it costs someone who is not logged in, where that is more than this member is paying (a chair: Dom, 1 Dec). */
  const msrp = way === 'buy' ? msrpOver(whole) : 0
  const postage = postageCents(lot)
  const due = way === 'buy' ? dueCents(lot, points) : 0
  const ships = asksAddress(product)
  const needsAddress = ships && !onFile(shop.member.shipTo)
  const number = way === 'buy' && !soldOut(product) ? numberOf(product) : ''
  const choosing = way === 'buy' && most > 0 && price > 0
  // The sums follow the slider at once; the way to pay is set up for the figure it comes to rest on
  const [settled, setSettled] = useState(points)
  useEffect(() => {
    const rest = setTimeout(() => setSettled(points), 350)
    return () => clearTimeout(rest)
  }, [points])
  const settledDue = way === 'buy' ? dueCents(lot, settled) : 0

  const finish = (placed: Placed) => {
    setSentTo(placed.shipTo && onFile(placed.shipTo) ? placed.shipTo : finishing && onFile(typed) ? typed : '')
    setDone(placed)
    setError('')
    // The balance and the orders are the same ones everywhere: the phone's own figures are asked for again
    void refreshAccount()
    void loadShop()
  }
  const order = async () => {
    setBusy(true)
    setError('')
    const placed = await backend.order({ product: product.id, option, count: many ? count : 1, points, promo: entered.sent, shipTo: onFile(typed) ? typed : undefined })
    setBusy(false)
    if ('error' in placed) setError(whyNot(placed.error))
    else finish(placed)
  }

  const said = error && (
    <p className="co-said" role="alert">
      {error}
    </p>
  )
  const area = (value: string, onType: (text: string) => void) => (
    <label className="co-field co-address">
      <span>Ship to</span>
      <textarea rows={Math.min(6, Math.max(3, value.split('\n').length))} value={value} placeholder={'Name\nStreet address\nCity, State ZIP'} autoComplete="street-address" onChange={(e) => (onType(e.target.value), setError(''))} />
    </label>
  )

  // ---- The receipt, in the tray the order was placed from
  if (done) {
    const sent = shipsWhen(product)
    const dated = shipsOf(product)
    const head = done.order.status === 'Requested' ? 'Requested.' : done.order.status === 'Pre-order' ? (done.order.points || done.order.paid ? 'Pre-ordered.' : 'Reserved.') : 'It’s yours.'
    const words =
      done.order.status === 'Requested'
        ? 'We’ll write to you about it.'
        : done.order.status === 'Pre-order'
          ? (done.order.paid || done.order.points ? sent : dated)
            ? `It ships ${done.order.paid || done.order.points ? sent : dated}. We’ll email you when it is on its way.`
            : 'We’ll let you know when it’s ready.'
          : 'We’ll email you when it is on its way.'
    const to = onFile(sentTo) ? sentTo : shop.member.shipTo
    return (
      <Tray label="Receipt" step="done" title={<span className="co-head">{head}</span>} leading={<Tick />}>
        <div className="co" data-at="done">
          <p className="co-words">{words}</p>
          <dl className="co-rows">
            <Row name="Reference">{done.order.reference}</Row>
            <Row name="Item">
              {done.order.productName}
              {done.order.option ? `, ${optionName(done.order.option)}` : ''}
            </Row>
            {done.order.number && <Row name="Edition">{editionOf(done.order.number)}</Row>}
            {way === 'buy' && <Row name="Paid">{paidOf(done.order) || 'Free'}</Row>}
            {done.order.promo && <Row name={promoRow(done.order.promo)[0]}>{promoRow(done.order.promo)[1]}</Row>}
            {ships && onFile(to) && <Row name="Ship to">{brief(to)}</Row>}
          </dl>
          {POINTS && (done.awarded ?? 0) > 0 && (
            <p className="co-earned" role="status">
              <PointsMark size={16} />
              You earned {fmtPoints(done.awarded!)} points for this purchase.
            </p>
          )}
          {done.account === 'new' ? (
            <>
              <p className="co-words">You have an account now. Please add your phone number for order updates.</p>
              <button type="button" className="ui-btn" onClick={addPhoneNext}>
                Add Phone Number
              </button>
              <button type="button" className="ui-link" onClick={() => closeSheet()}>
                Not now
              </button>
              {done.email && <p className="co-fine">Your receipt is on its way to {done.email} either way.</p>}
            </>
          ) : (
            <>
              {done.account === 'theirs' && <p className="co-words">That email already has an account, so this order is kept with it. Log in and open .VIP to see it.</p>}
              <button type="button" className="ui-btn" onClick={() => closeSheet()}>
                Done
              </button>
              {done.account !== 'theirs' && (
                <button type="button" className="ui-btn sec" onClick={() => openSheet(VIP)}>
                  View in .VIP
                </button>
              )}
            </>
          )}
        </div>
      </Tray>
    )
  }

  // ---- What it is, where it goes, what it comes to, and the ways to finish
  const total = price + postage === 0 ? 'Free' : fmtCents(due)
  // (which way an art piece is made, which colour, which of an edition, and how many at what each: whichever there are)
  const facts = [finishOf(product) ?? '', option ? optionName(option) : '', editionOf(number), many && count > 1 ? `${count} × ${fmtCents(priceCents(product))}` : ''].filter(Boolean).join(' · ')
  const addressField = area(typed, setTyped)
  const waiting = finishing && needsAddress && !onFile(typed)
  const verb = way === 'request' ? 'Request' : way === 'reserve' ? 'Reserve' : null
  return (
    <Tray
      label="Checkout"
      // (one step for both pages: the tray grows or shrinks to the next)
      step="review"
      title={<span className="co-head">{verb ?? 'Checkout'}</span>}
    >
      <div className="co" data-at="review">
        <div className="co-item">
          <Thumb product={product} drawn={drawnOn(shop.products, product)} />
          <span className="co-what">
            <b>{pieceOf(product)}</b>
            {facts && <small>{facts}</small>}
          </span>
          {way === 'buy' && <span className="co-price">{list === 0 ? 'Free' : fmtCents(list)}</span>}
        </div>

        {many && way === 'buy' && (
          <div className="pd-box pd-qty">
            <span>
              <small>Quantity</small>
              <output aria-live="polite">{count}</output>
            </span>
            <span className="pd-stepper" role="group" aria-label="Quantity">
              <button type="button" aria-label="One fewer" disabled={count <= fewest} onClick={() => howMany(Math.max(fewest, count - 1))}>
                <Minus size={18} strokeWidth={2.2} aria-hidden />
              </button>
              <button type="button" aria-label="One more" disabled={count >= greatest} onClick={() => howMany(Math.min(greatest, count + 1))}>
                <Plus size={18} strokeWidth={2.2} aria-hidden />
              </button>
            </span>
          </div>
        )}

        {/* The points they would use, theirs to ease off: said, with the knob under it */}
        {POINTS && choosing && (
          <div className="co-points">
            <p className="co-points__said">
              <b>
                <PointsMark size={15} />
                {fmtPoints(points)} <small>of your {fmtPoints(balance)} points</small>
              </b>
              <span>{points > 0 ? `−${fmtCents(offCents(points))}` : fmtCents(0)}</span>
            </p>
            <input
              type="range"
              className="co-range"
              min={0}
              max={most}
              step={most % 10 === 0 ? 10 : 1}
              value={points}
              style={{ ['--at' as string]: `${most ? (points / most) * 100 : 0}%` }}
              aria-label={`Points to use, up to ${fmtPoints(most)}`}
              aria-valuetext={`${fmtPoints(points)} points, ${fmtCents(offCents(points))} off, ${fmtCents(due)} to pay`}
              onChange={(e) => setWanted(Number(e.target.value))}
            />
          </div>
        )}
        {/* (where it goes is not said here: Apple Pay gives its own, and .VIP's checkout asks it. And the sums are
            said only where they say more than the thing's own price, at its right above) */}
        {way === 'buy' && (postage > 0 || msrp > 0 || codeOff > 0 || points > 0) && (
          <dl className="co-rows">
            {msrp > 0 && (
              <Row name="MSRP">
                <s>{fmtCents(msrp)}</s>
              </Row>
            )}
            {msrp > 0 && <Row name="VIP price">{fmtCents(list)}</Row>}
            {codeOff > 0 && entered.promo && (
              <Row name={`${promoName(entered.promo)} · ${entered.promo.percent}% off`} long>
                −{fmtCents(codeOff)}
              </Row>
            )}
            {postage > 0 && <Row name="Shipping">{fmtCents(postage)}</Row>}
            {price + postage > 0 && (
              <div className="co-row co-total">
                <dt>Total</dt>
                <dd>{total}</dd>
              </div>
            )}
          </dl>
        )}
        {/* "Enter code or referral email" (Dom, 1 Dec): for something bought, at a store that takes them */}
        {way !== 'buy' && <p className="co-words">{way === 'request' ? 'We’ll write to you about it.' : `We’ll let you know when it’s ready.${shipsOf(product) ? ` It ships ${shipsOf(product)}.` : ''}`}</p>}
        {said}

        {way !== 'buy' ? (
          <button type="button" className="ui-btn" data-busy={busy || undefined} disabled={busy} onClick={() => void order()}>
            {verb}
          </button>
        ) : due > 0 ? (
          settledDue > 0 ? (
            <div className="co-pay" data-moving={settled !== points || undefined}>
              <Pay
                backend={backend}
                product={product}
                option={option}
                count={many ? count : 1}
                points={settled}
                promo={entered.sent}
                cents={settledDue}
                stripeKey={shop.stripeKey}
                ships={ships}
                visiting={visiting}
                // (nobody is asked who they are in the tray: a visitor's Apple Pay brings it, and the card's page asks it)
                onDone={finish}
                onError={setError}
                onCard={added}
                cardSays={putIn ? 'Added' : 'Add to Cart'}
                pale
              />
            </div>
          ) : (
            <button type="button" className="ui-btn off" disabled>
              Pay {fmtCents(due)}
            </button>
          )
        ) : (
          <>
            {finishing && needsAddress && addressField}
            {/* Points alone give no address: pressed with none on file, this asks for one, and then places the order */}
            <button type="button" className={`ui-btn${waiting ? ' off' : ''}`} data-busy={busy || undefined} disabled={busy || waiting} onClick={() => (needsAddress && !onFile(typed) ? setFinishing(true) : void order())}>
              {waiting ? 'Confirm Address' : 'Confirm Order'}
            </button>
          </>
        )}
      </div>
    </Tray>
  )
}

/** `long`: its name is the long part (who referred them, an email address), and takes a second line where it has to. */
const Row = ({ name, long, children }: { name: string; long?: boolean; children: ReactNode }) => (
  <div className={long ? 'co-row co-row--long' : 'co-row'}>
    <dt>{name}</dt>
    <dd>{children}</dd>
  </div>
)

const Tick = () => (
  <span className="co-check" aria-hidden>
    <Check size={17} strokeWidth={3.2} />
  </span>
)

/** The tray itself: drawn by an app's sheets for the name `CHECKOUT`. */
export function CheckoutTray() {
  const asked = useStore(buying, (s) => s)
  const got = useShop()
  const product = got && asked ? (got.shop.products.find((p) => p.id === asked.id) ?? null) : null
  if (!asked || !got || !product)
    return (
      <Tray label="Checkout" title={<span className="co-head">Checkout</span>}>
        <div className="co" aria-busy={!got || undefined}>
          {got && <p className="co-words">That is not in the store just now.</p>}
        </div>
      </Tray>
    )
  return <Checkout key={`${product.id}:${asked.option}:${asked.count}`} product={product} shop={got.shop} visiting={got.visiting} option={asked.option} count={asked.count} />
}

/** What can come up over an app that sells something: Log In, checkout, and My VIP. */
export function StoreSheets() {
  return <SheetHost>{(name) => (name === LOGIN ? <LogInSheet /> : name === CHECKOUT ? <CheckoutTray /> : name === VIP ? <MyVipSheet /> : null)}</SheetHost>
}
