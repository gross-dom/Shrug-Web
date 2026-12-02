import { ordersFor, shelvesFor, shelvesForAVisitor } from './_lib/catalogue.js'
import { json, read, text } from './_lib/http.js'
import { tidied } from './_lib/members.js'
import { promoEntered } from './_lib/promos.js'
import { payCookie, sessionOf } from './_lib/session.js'
import { settle } from './_lib/orders.js'
import { isSession, newIntent, newSession, sessionOf as checkoutOf } from './_lib/stripe.js'
import { env } from './_lib/env.js'
import { memberAsking, trouble } from './_lib/who.js'
import { COUNTRIES } from '../shared/address.js'
import { asksAddress, countOf, discounted, dueCents, onFile, postageCents, promoKey, refusalOf, soldOut, takesPromo, times, wayOf } from '../shared/rules.js'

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
// card step's Address Element, `shipping`). They pay the price as it
// stands for someone who is not logged in: its MSRP, where it has one (`shelvesForAVisitor` sends them
// nothing else), and points are a member's. The payment, once made, makes their account (api/order.ts). Only
// what is bought with money can be had this way: asking, reserving and anything that costs nothing need an
// account.
async function fromAVisitor(body: Record<string, unknown>) {
  const email = text(body.email, 254).toLowerCase()
  // (on Stripe's page, `checkout`, the email is asked there: one given here is only what that page begins with)
  const checkout = body.checkout === true
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !(checkout && !email)) return json({ error: 'email' }, { status: 400 })
  const product = (await shelvesForAVisitor()).find((p) => p.id === text(body.product, 40))
  // (something Shrug shows and does not sell, a book with a link to where it is bought, is not the store's to take money for)
  if (!product || product.link) return json({ error: 'hidden' }, { status: 404 })
  // (so many of it, for a book: the price of the lot)
  const count = countOf(product, body.count)
  const whole = times(product, count)
  if (wayOf(product) !== 'buy' || dueCents(whole, 0) <= 0) return json({ error: 'anon' }, { status: 401 })
  if (soldOut(product)) return json({ error: 'sold-out' }, { status: 400 })
  const option = text(body.option, 60)
  if (product.options.length && !product.options.includes(option)) return json({ error: 'option' }, { status: 400 })
  const shipTo = tidied(body.shipTo)
  // (where it goes may come with the payment instead: Apple Pay's own (`wallet`), or, for a card, Stripe's
  // Address Element at the card step (`shipping`), which puts it on the payment as `shipping`. Either is read
  // from the payment once it has arrived: _lib/orders.ts, `settle`)
  if (asksAddress(product) && !onFile(shipTo) && body.wallet !== true && body.shipping !== true && !checkout) return json({ error: 'address' }, { status: 400 })
  // (a code or a referral email: their own address, the one the receipt goes to, is nobody's referral. On
  // Stripe's page the email is given after this: an order paid with the payer's own referral is marked for
  // Shrug to look at when it is settled, _lib/orders.ts)
  const taken = takesPromo(product) ? await promoEntered(body.promo, email) : null
  if (taken && 'error' in taken) return json(taken, { status: 400 })
  const due = dueCents(discounted(whole, taken?.promo), 0)
  // (a code that leaves nothing to pay leaves nothing a visitor can have: what costs nothing needs an account)
  if (due <= 0) return json({ error: 'anon' }, { status: 401 })
  // (their name, as they gave it at checkout: the account the payment makes is under it)
  const buyer = text(body.name, 80)
  const says = { member: '', visitor: '1', email, buyer, product: product.id, option, count: String(count), points: '0', name: product.name, shipTo, ...(taken ? { promo: promoKey(taken.promo) } : {}) }
  // A card, on Stripe's own page (Dom, 2 Dec): a session, which asks the email, and where a posted thing goes.
  // The browser that began it is the one answered with its order, as for a payment
  if (checkout) {
    const session = await newSession(due, postageCents(whole), says, { email: email || undefined, ships: asksAddress(product) && !onFile(shipTo), countries: COUNTRIES.map((c) => c.code), back: backOf(body) })
    return json({ ok: true, url: session.url, session: session.id, cents: due }, { headers: { 'Set-Cookie': payCookie(session.id) } })
  }
  const intent = await newIntent(due, says)
  return json({ ok: true, clientSecret: intent.client_secret, payment: intent.id, cents: due }, { headers: { 'Set-Cookie': payCookie(intent.id) } })
}

/** The store's own page the window comes back to from Stripe's: the store's address on this site, as the page
 * says where it is served from (/store/, or /vip/store/ where the desk carries it). Nothing else is taken. */
const backOf = (body: Record<string, unknown>) => {
  const path = text(body.back, 80)
  return `${env.site}${/^\/(?:[a-z0-9-]+\/)?store\/$/.test(path) ? path : '/store/'}`
}

/** Whether a session on Stripe's page is paid, asked by the store's page the window comes back to. Paid, it is
 * made into its order there and then (once: Stripe's webhook may have come first), and nothing more is said
 * than whether it is paid: the page that opened the window is handed the order itself (api/order.ts). */
export async function GET(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get('session') ?? ''
    if (!isSession(id)) return json({ error: 'session' }, { status: 400 })
    const session = await checkoutOf(id)
    const paid = session.payment_status === 'paid'
    if (paid) await settle(id)
    return json({ ok: true, paid })
  } catch (error) {
    return trouble('pay', error)
  }
}

export async function POST(request: Request) {
  try {
    const body = await read(request)
    if (!sessionOf(request)) return await fromAVisitor(body)
    const who = await memberAsking(request)
    if ('refuse' in who) return who.refuse
    const { products, rows } = await shelvesFor(who.member)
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
    // (a card's receipt goes to the email in Stripe's own field at the card step, where it is one; their own otherwise)
    const receipt = text(body.receipt, 254).toLowerCase()
    const says = { member: who.row.id, email: who.email, ...(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(receipt) && receipt !== who.email ? { receipt } : {}), product: product.id, option, count: String(count), points: String(points), name: product.name, ...(taken ? { promo: promoKey(taken.promo) } : {}) }
    // A card, on Stripe's own page: a session, which begins with their email, and asks where a posted thing goes
    if (body.checkout === true) {
      const session = await newSession(due, postageCents(lot), says, { email: who.email, ships: asksAddress(product), countries: COUNTRIES.map((c) => c.code), back: backOf(body) })
      return json({ ok: true, url: session.url, session: session.id, cents: due })
    }
    const intent = await newIntent(due, says)
    return json({ ok: true, clientSecret: intent.client_secret, payment: intent.id, cents: due })
  } catch (error) {
    return trouble('pay', error)
  }
}
