import { useEffect, useState, type ReactNode } from 'react'
import { asksAddress, discounted, dueCents, fitPoints, fmtCents, fmtPoints, mostPoints, msrpOver, numberOf, onFile, POINTS, postageCents, priceCents, promoName, promoRow, sellsMany, soldOut, times, wayOf, type Product } from '../../store/shared/rules'
import type { Placed, Shop } from '../../store/src/backend'
import { Pay, whyNot } from '../../store/src/Pay'
import { PromoField, usePromo } from '../../store/src/promo'
import { editionOf, offCents, paidOf, shipsOf, shipsWhen } from '../../store/src/words'
import { refreshAccount } from '../os/account'
import { backend, loadShop } from '../os/shop'

// Ordering, in a shop of 2002 (Dom, 30 Nov: "Allow the checkout inside Workspace 2002 version, rather than
// jumping back to the modern version, same with ArtStore and Books"). It is an order form, as a shop on the
// web had one that year: the order in a ruled table (the item, how many, what it costs, the shipping, the
// total), then who it is for, where it is sent and how it is paid, each under its own heading, with grey
// buttons, and after it a page that says thank you and gives the order's number.
//
// Only the page is that year's. The order is today's and real: the sums are the store's rules (store/shared/
// rules.ts), the order is placed with the store (os/shop.ts, `backend`), and money is taken by the store's
// own payment (store/src/Pay.tsx: Stripe's card form where the site is live, a stand-in in the demo), asked
// for its card alone, since a card was how that year paid. Nothing about money is worked out here that is
// not worked out there, and it is the same order, in the same My VIP, as one placed on today's desk.

/** A chair's product is called "Workspace, Scuderia Red": on its own shelf it is the colour. */
const nameOf = (product: Pick<Product, 'name'>) => product.name.replace(/^Workspace,\s*/, '')
/** A colour is kept with its hex after it ("Scuderia Red #cc0000"): its name is what is read. */
const optionName = (option: string) => option.replace(/\s#[0-9a-f]{3,8}$/i, '').trim()

interface Props {
  product: Product
  shop: Shop
  visiting: boolean
  option: string
  count: number
  /** The shop's name, for the ways back. */
  store: string
  onBack: () => void
  onShop: () => void
  onAccount: () => void
}

export function EraOrder({ product, shop, visiting, option, count, store, onBack, onShop, onAccount }: Props) {
  const way = wayOf(product)
  const many = sellsMany(product)
  /** So many of it, at its own price. */
  const whole = times(product, many ? count : 1)
  /** A visitor's email (where the receipt goes, and what the account their payment makes is under). */
  const [email, setEmail] = useState('')
  // A code or a referral email, entered on the form ("Enter code or referral email": store/src/promo.tsx).
  // Either takes a share off the price, and the sums are then the lot's at that price
  const entered = usePromo(
    backend,
    (next) => {
      const now = mostPoints({ points: balance }, discounted(whole, next))
      setWanted(now)
      setFigure(String(now))
    },
    email,
  )
  const lot = discounted(whole, entered.promo)
  // What the member has to spend. It stays as it was once something is bought, so that the sums on the page
  // that says thank you are the ones that were paid
  const [balance, setBalance] = useState(shop.member.points)
  const most = mostPoints({ points: balance }, lot)
  // To begin with every point it will take is used: that is its best price, and they are the member's to take off
  const [wanted, setWanted] = useState(most)
  const [figure, setFigure] = useState(String(most))
  const [done, setDone] = useState<Placed | null>(null)
  const [typed, setTyped] = useState('')
  /** A visitor's name, which that account is under. */
  const [name, setName] = useState('')
  /** The address on file is being changed: what is typed of the new one. */
  const [changing, setChanging] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (done || busy || shop.member.points === balance) return
    const now = mostPoints({ points: shop.member.points }, lot)
    setBalance(shop.member.points)
    setWanted(now)
    setFigure(String(now))
  }, [shop.member.points]) // eslint-disable-line react-hooks/exhaustive-deps

  const points = way === 'buy' ? fitPoints({ points: balance }, lot, wanted) : 0
  const price = priceCents(lot)
  /** Its price before a code, and what the code takes off it. */
  const list = priceCents(whole)
  const codeOff = list - price
  const postage = postageCents(lot)
  const due = way === 'buy' ? dueCents(lot, points) : 0
  const ships = asksAddress(product)
  const needsAddress = ships && !onFile(shop.member.shipTo)
  const number = way === 'buy' && !soldOut(product) ? numberOf(product) : ''
  const choosing = way === 'buy' && most > 0 && price > 0
  // The sums follow what is typed at once; the payment is set up for the figure it comes to rest on
  const [settled, setSettled] = useState(points)
  useEffect(() => {
    const rest = setTimeout(() => setSettled(points), 350)
    return () => clearTimeout(rest)
  }, [points])
  const settledDue = way === 'buy' ? dueCents(lot, settled) : 0

  const finish = (placed: Placed) => {
    setDone(placed)
    setError('')
    // The balance and the orders are the same ones everywhere: the desk's own figures are asked for again
    void refreshAccount()
    void loadShop()
  }
  const order = async () => {
    if (needsAddress && !onFile(typed)) return setError(whyNot('address'))
    setBusy(true)
    setError('')
    const placed = await backend.order({ product: product.id, option, count: many ? count : 1, points, promo: entered.sent, shipTo: onFile(typed) ? typed : undefined })
    setBusy(false)
    if ('error' in placed) setError(whyNot(placed.error))
    else finish(placed)
  }
  const keep = async () => {
    setBusy(true)
    setError('')
    const kept = await backend.address(changing ?? '')
    setBusy(false)
    if ('error' in kept) return setError(kept.error === 'address' ? 'A name and an address, on a line each.' : kept.error === 'offline' ? 'No connection.' : 'That did not save. Try again.')
    setChanging(null)
    void loadShop()
  }

  const what = `${nameOf(product)}${option ? `, ${optionName(option)}` : ''}`
  const said = error && (
    <p className="es-said" role="alert">
      {error}
    </p>
  )
  const area = (value: string, onType: (text: string) => void, label: string) => <textarea className="es-input" rows={4} cols={34} aria-label={label} value={value} placeholder={'Name\nStreet address\nCity, State ZIP'} autoComplete="street-address" onChange={(e) => (onType(e.target.value), setError(''))} />

  // ---- Thank you: the order's number, and what was ordered
  if (done) {
    const sent = shipsWhen(product)
    const dated = shipsOf(product)
    const head = done.order.status === 'Requested' ? 'Your request has been sent.' : done.order.status === 'Pre-order' ? (done.order.points || done.order.paid ? 'Thank you. Your pre-order has been placed.' : 'Thank you. Your place has been reserved.') : 'Thank you. Your order has been placed.'
    const words =
      done.order.status === 'Requested'
        ? 'We’ll write to you about it.'
        : done.order.status === 'Pre-order'
          ? (done.order.paid || done.order.points ? sent : dated)
            ? `It ships ${done.order.paid || done.order.points ? sent : dated}. We’ll email you when it is on its way.`
            : 'We’ll let you know when it’s ready.'
          : 'We’ll email you when it is on its way.'
    const to = onFile(typed) ? typed : shop.member.shipTo
    return (
      <div className="es-form" data-at="done">
        <h1>{head}</h1>
        <p>{words} Please keep your order number for your records.</p>
        <table className="es-facts">
          <tbody>
            <Fact name="Order number">{done.order.reference}</Fact>
            <Fact name="Item">
              {done.order.productName}
              {done.order.option ? `, ${optionName(done.order.option)}` : ''}
            </Fact>
            {done.order.number && <Fact name="Edition">{editionOf(done.order.number)}</Fact>}
            {way === 'buy' && <Fact name="Paid">{paidOf(done.order) || 'Free'}</Fact>}
            {done.order.promo && <Fact name={promoRow(done.order.promo)[0]}>{promoRow(done.order.promo)[1]}</Fact>}
            {ships && onFile(to) && (
              <Fact name="Ship to">
                <span className="es-lines">{to}</span>
              </Fact>
            )}
          </tbody>
        </table>
        {POINTS && (done.awarded ?? 0) > 0 && <p role="status">You earned {fmtPoints(done.awarded!)} points for this purchase.</p>}
        {done.account === 'new' && <p>You have an account now. It uses the email you just checked out with{(done.email ?? email) ? `, and your receipt is on its way to ${done.email ?? email}` : ''}.</p>}
        {done.account === 'theirs' && <p>That email already has an account, so this order is in its account. Log in to see it.</p>}
        <p className="es-order">
          <button type="button" className="es-btn" onClick={onShop}>
            Continue shopping »
          </button>
          {done.account !== 'theirs' && (
            <button type="button" className="es-btn" onClick={onAccount}>
              Your Account »
            </button>
          )}
        </p>
      </div>
    )
  }

  // ---- The form: the order, who it is for, where it goes, and how it is paid
  const verb = way === 'request' ? 'Send Request' : way === 'reserve' ? 'Reserve' : 'Place Order'
  // (its parts are numbered, as such a form's were: only the ones this order has)
  const parts = ['order', visiting && way === 'buy' ? 'details' : '', ships ? 'ship' : '', way === 'buy' && due > 0 ? 'pay' : ''].filter(Boolean)
  const head = (part: string, says: string) => (
    <h2>
      {parts.indexOf(part) + 1}. {says}
    </h2>
  )
  return (
    <form className="es-form" data-at="form" onSubmit={(e) => e.preventDefault()} noValidate>
      <h1>
        Order Form <small>{store}</small>
      </h1>
      {head('order', 'Your order')}
      <table className="es-table es-cart">
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col" className="es-num">
              Qty
            </th>
            <th scope="col" className="es-num">
              Price
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <b>{what}</b>
              {number && <small> {editionOf(number)}</small>}
            </td>
            <td className="es-num">{many ? count : 1}</td>
            <td className="es-num">{way !== 'buy' ? (way === 'request' ? 'On request' : 'Pre-order') : list === 0 ? 'Free' : fmtCents(list)}</td>
          </tr>
          {/* (a member's price, with what it is to someone who is not logged in: Dom, 1 Dec) */}
          {way === 'buy' && msrpOver(whole) > 0 && (
            <tr>
              <td colSpan={2}>List price (your price is the members’)</td>
              <td className="es-num">
                <s>{fmtCents(msrpOver(whole))}</s>
              </td>
            </tr>
          )}
          {way === 'buy' && codeOff > 0 && entered.promo && (
            <tr>
              <td colSpan={2}>
                {promoName(entered.promo)} ({entered.promo.percent}% off)
              </td>
              <td className="es-num">−{fmtCents(codeOff)}</td>
            </tr>
          )}
          {/* (with points off, store/shared/rules.ts, the most that can be used is none, and there is no such row) */}
          {POINTS && choosing && (
            <tr>
              <td colSpan={2}>
                <label>
                  Use{' '}
                  <input
                    className="es-input es-input--points"
                    type="text"
                    inputMode="numeric"
                    size={6}
                    value={figure}
                    aria-label={`Points to use, up to ${fmtPoints(most)}`}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^\d]/g, '')
                      setFigure(digits)
                      setWanted(digits ? Number(digits) : 0)
                    }}
                    onBlur={() => setFigure(String(points))}
                  />{' '}
                  of your {fmtPoints(balance)} points
                </label>
                {most < balance && <small> (this order takes up to {fmtPoints(most)})</small>}
              </td>
              <td className="es-num">{points > 0 ? `−${fmtCents(offCents(points))}` : fmtCents(0)}</td>
            </tr>
          )}
          {way === 'buy' && postage > 0 && (
            <tr>
              <td colSpan={2}>Shipping</td>
              <td className="es-num">{fmtCents(postage)}</td>
            </tr>
          )}
          {way === 'buy' && (
            <tr className="es-cart__total">
              <th scope="row" colSpan={2}>
                Total
              </th>
              <td className="es-num es-price">{price + postage === 0 ? 'Free' : fmtCents(due)}</td>
            </tr>
          )}
        </tbody>
      </table>
      {/* "Enter code or referral email" (Dom, 1 Dec), as a form of that year asked for a coupon: under the order */}
      {shop.promos && way === 'buy' && list > 0 && <PromoField entered={entered} className="es-promo" />}
      {way !== 'buy' && <p>{way === 'request' ? 'We’ll write to you about it.' : `We’ll let you know when it’s ready.${shipsOf(product) ? ` It ships ${shipsOf(product)}.` : ''}`} Nothing is charged now.</p>}

      {visiting && way === 'buy' && (
        <>
          {head('details', 'Your details')}
          <table className="es-fields">
            <tbody>
              <tr>
                <th scope="row">
                  <label htmlFor="es-order-name">Your name:</label>
                </th>
                <td>
                  <input id="es-order-name" className="es-input" type="text" size={30} autoComplete="name" spellCheck={false} value={name} onChange={(e) => (setName(e.target.value), setError(''))} />
                </td>
              </tr>
              <tr>
                <th scope="row">
                  <label htmlFor="es-order-email">E-mail:</label>
                </th>
                <td>
                  <input id="es-order-email" className="es-input" type="email" size={30} autoComplete="email" spellCheck={false} value={email} onChange={(e) => (setEmail(e.target.value), setError(''))} />
                  <small>Your receipt is sent here.</small>
                </td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      {ships && (
        <>
          {head('ship', 'Ship to')}
          {changing !== null ? (
            <p>
              {area(changing, setChanging, 'Ship to')}
              <button type="button" className="es-btn" disabled={busy || !onFile(changing)} onClick={() => void keep()}>
                Save Address
              </button>
              <button type="button" className="es-btn" disabled={busy} onClick={() => (setError(''), setChanging(null))}>
                Cancel
              </button>
            </p>
          ) : onFile(shop.member.shipTo) ? (
            <p>
              <span className="es-lines">{shop.member.shipTo}</span>
              <button type="button" className="es-link" onClick={() => (setError(''), setChanging(shop.member.shipTo))}>
                Change this address
              </button>
            </p>
          ) : (
            <p>
              {area(typed, setTyped, 'Ship to')}
              <small>A name and an address, on a line each.</small>
            </p>
          )}
        </>
      )}

      {way === 'buy' && due > 0 && (
        <>
          {head('pay', 'Payment')}
          <div className="es-pay" data-moving={settled !== points || undefined}>
            {settledDue > 0 && (
              <Pay
                backend={backend}
                product={product}
                option={option}
                count={many ? count : 1}
                points={settled}
                promo={entered.sent}
                cents={settledDue}
                stripeKey={shop.stripeKey}
                shipTo={needsAddress && onFile(typed) ? typed : ''}
                needsAddress={needsAddress}
                email={visiting ? email : undefined}
                name={visiting ? name : undefined}
                // (a card, as that year paid: the form has no other way to offer)
                byCard
                onCard={() => {}}
                onOptions={() => {}}
                address={null}
                ownAddress
                onDone={finish}
                onError={setError}
                pale
              />
            )}
            {!shop.stripeKey && <p className="es-note">Demo: no card is asked for, and nothing is charged.</p>}
          </div>
        </>
      )}
      {said}
      {(way !== 'buy' || due <= 0) && (
        <p className="es-order">
          <button type="button" className="es-btn es-btn--go" disabled={busy} onClick={() => void order()}>
            {busy ? 'One moment…' : `${verb} »`}
          </button>
        </p>
      )}
      <p>
        <button type="button" className="es-link" disabled={busy} onClick={onBack}>
          « Back to {nameOf(product)}
        </button>
      </p>
    </form>
  )
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <tr>
    <th scope="row">{name}</th>
    <td>{children}</td>
  </tr>
)
