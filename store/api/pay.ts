import { blockedAddress } from './_lib/blocked.js'
import { ordersFor, shelvesFor, shelvesForAVisitor } from './_lib/catalogue.js'
import { json, read, text } from './_lib/http.js'
import { tidied } from './_lib/members.js'
import { promoEntered } from './_lib/promos.js'
import { payCookie, sessionOf } from './_lib/session.js'
import { newIntent } from './_lib/stripe.js'
import { F, str, type Row } from './_lib/airtable.js'
import { cartOf, packed, priced } from '../shared/cart.js'
import { memberAsking, refused, trouble } from './_lib/who.js'
import { asksAddress, countOf, discounted, dueCents, notOurs, onFile, promoKey, refusalOf, soldOut, takesPromo, times, wayOf, type Member, type Order, type Product } from '../shared/rules.js'

// The start of a payment. The page says which product and how many points to use; the store works out
// what is then left to pay (the price less those points, never under the floor, and the postage), asks
// Stripe for a payment of exactly that, and hands the page what it needs to take it. The amount is the
// store's own, from Airtable as it is now: nothing the page says about a price is used.
//
// A code or a referral email entered at checkout (Dom, 1 Dec: "Enter code or referral email") is the same:
// the page sends what was typed, and what it takes off is read here from Codes (_lib/promos.ts). One that is
// not Shrug's, or is the buyer's own address, begins no payment. What was entered is written on the payment,
// as the points are, so that the order it becomes is priced the same way when the money arrives (`settle`,
// _lib/orders.ts, which reads Codes again).
//
// A visitor can pay too. Nobody is signed in, so they say where the receipt goes (their email) and, for
// something that is posted, where to send it (unless the payment will say: Apple Pay's, `wallet`, or the
// cart's Address Element, `shipping`). They pay the price as it
// stands for someone who is not logged in: its MSRP, where it has one (`shelvesForAVisitor` sends them
// nothing else), and points are a member's. The payment, once made, makes their account (api/order.ts). Only
// what is bought with money can be had this way: asking, reserving and anything that costs nothing need an
// account.
async function fromAVisitor(body: Record<string, unknown>) {
  const email = text(body.email, 254).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'email' }, { status: 400 })
  // (a visitor's payment makes their account: an address that may have none can begin no payment. _lib/blocked.ts)
  if (await blockedAddress(email)) return refused()
  // (a cart of several things: `forACart`, below)
  if (body.lines !== undefined) return forACart(body, email, null)
  const product = (await shelvesForAVisitor()).find((p) => p.id === text(body.product, 40))
  // (something Shrug shows and does not sell, a book with a link to where it is bought, is not the store's to take money for)
  if (!product || notOurs(product)) return json({ error: 'hidden' }, { status: 404 })
  // (so many of it, for a book: the price of the lot)
  const count = countOf(product, body.count)
  const whole = times(product, count)
  if (wayOf(product) !== 'buy' || dueCents(whole, 0) <= 0) return json({ error: 'anon' }, { status: 401 })
  if (soldOut(product)) return json({ error: 'sold-out' }, { status: 400 })
  const option = text(body.option, 60)
  if (product.options.length && !product.options.includes(option)) return json({ error: 'option' }, { status: 400 })
  const shipTo = tidied(body.shipTo)
  // (where it goes may come with the payment instead: Apple Pay's own (`wallet`), or, for a card, Stripe's
  // Address Element (`shipping`), which puts it on the payment as `shipping`. Either is read from the payment
  // once it has arrived: _lib/orders.ts, `settle`)
  if (asksAddress(product) && !onFile(shipTo) && body.wallet !== true && body.shipping !== true) return json({ error: 'address' }, { status: 400 })
  // (a code or a referral email: their own address, the one the receipt goes to, is nobody's referral)
  const taken = takesPromo(product) ? await promoEntered(body.promo, email) : null
  if (taken && 'error' in taken) return json(taken, { status: 400 })
  const due = dueCents(discounted(whole, taken?.promo), 0)
  // (a code that leaves nothing to pay leaves nothing a visitor can have: what costs nothing needs an account)
  if (due <= 0) return json({ error: 'anon' }, { status: 401 })
  // (their name, as they gave it at checkout: the account the payment makes is under it)
  const buyer = text(body.name, 80)
  const says = { member: '', visitor: '1', email, buyer, product: product.id, option, count: String(count), points: '0', name: product.name, shipTo, ...(taken ? { promo: promoKey(taken.promo) } : {}) }
  const intent = await newIntent(due, says)
  return json({ ok: true, clientSecret: intent.client_secret, payment: intent.id, cents: due }, { headers: { 'Set-Cookie': payCookie(intent.id) } })
}

// A cart (Dom, 2 Dec: "clicking 'Own' or 'Buy' adds it to cart within the VIP app", whose page is the checkout:
// store/src/Cart.tsx). The page sends its lines, each a product, which one and how many; the store prices each by
// the same rules as one thing bought on its own (at the price whoever is paying is sent it: a visitor's is its
// MSRP, where it has one; a member's is theirs), adds them up with each line's postage, and asks Stripe for ONE
// payment of that, with the cart written on it (shared/cart.ts, `packed`), so that the orders it becomes are made
// from what Stripe says was paid, once (_lib/orders.ts, `settle`). There are no points and no codes in a cart:
// what it costs is what its things cost. Something that cannot be bought with money now (sold out, asked for or
// reserved, priced only for someone logged in, sold elsewhere, a choice it does not have) refuses the whole cart,
// and nothing is begun.
async function forACart(body: Record<string, unknown>, email: string, who: { member: Member; row: Row; orders: Order[]; products: Product[] } | null) {
  const lines = cartOf(body.lines)
  if (!lines) return json({ error: 'cart' }, { status: 400 })
  const products = who ? who.products : await shelvesForAVisitor()
  // (a code or a referral email, given in .VIP's Email or Code or at checkout: it takes its share off each line
  // that takes one, as it does off one thing bought on its own. Their own address is nobody's referral)
  const taken = await promoEntered(body.promo, email)
  if (taken && 'error' in taken) return json(taken, { status: 400 })
  let due = 0
  let ships = false
  const names: string[] = []
  for (const line of lines) {
    const product = products.find((p) => p.id === line.product)
    if (!product || notOurs(product)) return json({ error: 'hidden' }, { status: 404 })
    if (wayOf(product) !== 'buy' || product.priceHidden) return json({ error: who ? 'pay' : 'anon' }, { status: who ? 400 : 401 })
    const { lot: whole, count } = priced(product, line)
    const lot = discounted(whole, taken && takesPromo(product) ? taken.promo : null)
    const owed = dueCents(lot, 0)
    if (who) {
      const refusal = refusalOf(who.member, lot, who.orders, { option: line.option ?? '', points: 0 })
      if (refusal) return json({ error: refusal }, { status: 400 })
    } else {
      if (soldOut(product)) return json({ error: 'sold-out' }, { status: 400 })
      if (product.options.length && !product.options.includes(line.option ?? '')) return json({ error: 'option' }, { status: 400 })
    }
    // (only something with a price can be in a cart: a thing that costs nothing is an order, not a payment)
    if (owed <= 0) return json({ error: 'pay' }, { status: 400 })
    due += owed
    ships ||= asksAddress(product)
    names.push(`${product.name}${line.option ? ` (${line.option})` : ''}${count > 1 ? ` × ${count}` : ''}`)
  }
  const shipTo = tidied(body.shipTo)
  // (where it goes, for a posted thing: typed, or on the payment itself, Apple Pay's (`wallet`) or the Address
  // Element's (`shipping`); or, for a member, the address on file)
  const onRecord = who ? str(who.row.fields[F.member.shipTo]).trim() : ''
  if (ships && !onFile(shipTo) && body.wallet !== true && body.shipping !== true && !onFile(onRecord)) return json({ error: 'address' }, { status: 400 })
  const cart = packed(lines)
  if (cart.length > 500) return json({ error: 'cart' }, { status: 400 })
  const name = names.join(', ').slice(0, 200)
  const code = taken ? { promo: promoKey(taken.promo) } : {}
  const says = who
    ? { member: who.row.id, email, ...receiptOf(body, email), cart, count: String(lines.length), points: '0', name, ...(onFile(shipTo) ? { shipTo } : {}), ...code }
    : { member: '', visitor: '1', email, buyer: text(body.name, 80), cart, count: String(lines.length), points: '0', name, shipTo, ...code }
  const intent = await newIntent(due, says)
  return json({ ok: true, clientSecret: intent.client_secret, payment: intent.id, cents: due }, who ? {} : { headers: { 'Set-Cookie': payCookie(intent.id) } })
}

/** A member's receipt goes to the email in the cart's own field (Stripe's Link Authentication Element), where that
 * is another address than their account's: their own otherwise. */
const receiptOf = (body: Record<string, unknown>, own: string) => {
  const receipt = text(body.receipt, 254).toLowerCase()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(receipt) && receipt !== own ? { receipt } : {}
}

export async function POST(request: Request) {
  try {
    const body = await read(request)
    if (!sessionOf(request)) return await fromAVisitor(body)
    const who = await memberAsking(request)
    if ('refuse' in who) return who.refuse
    const { products, rows } = await shelvesFor(who.member)
    if (body.lines !== undefined) return await forACart(body, who.email, { member: who.member, row: who.row, orders: (await ordersFor(who.member.id, rows)).orders, products })
    const product = products.find((p) => p.id === text(body.product, 40))
    if (!product) return json({ error: 'hidden' }, { status: 404 })
    if (wayOf(product) !== 'buy') return json({ error: 'pay' }, { status: 400 })
    const { orders } = await ordersFor(who.member.id, rows)
    const option = text(body.option, 60)
    const points = typeof body.points === 'number' ? body.points : 0
    // (a code or a referral email: read from Codes, and never their own address)
    const taken = takesPromo(product) ? await promoEntered(body.promo, who.email) : null
    if (taken && 'error' in taken) return json(taken, { status: 400 })
    // (so many of it, for a book, and at the price the code leaves it: the points it will take, its floor and
    // what is left to pay are the lot's at that price)
    const count = countOf(product, body.count)
    const lot = discounted(times(product, count), taken?.promo)
    const refusal = refusalOf(who.member, lot, orders, { option, points })
    if (refusal) return json({ error: refusal }, { status: 400 })
    const due = dueCents(lot, points)
    // Nothing left to pay is an order, not a payment
    if (due <= 0) return json({ error: 'pay' }, { status: 400 })
    const says = { member: who.row.id, email: who.email, ...receiptOf(body, who.email), product: product.id, option, count: String(count), points: String(points), name: product.name, ...(taken ? { promo: promoKey(taken.promo) } : {}) }
    const intent = await newIntent(due, says)
    return json({ ok: true, clientSecret: intent.client_secret, payment: intent.id, cents: due })
  } catch (error) {
    return trouble('pay', error)
  }
}
