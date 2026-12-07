import { all, F, list, str, T } from './_lib/airtable.js'
import { blockedAddress } from './_lib/blocked.js'
import { ordersFor, productOf, shelvesFor } from './_lib/catalogue.js'
import { json, read, text } from './_lib/http.js'
import { keepAddress, listed, phoneOn, tidied } from './_lib/members.js'
import { request as ask, reserve, settle, withPoints } from './_lib/orders.js'
import { promoEntered } from './_lib/promos.js'
import { beganPayment, noPayCookie, sessionCookie, sessionOf } from './_lib/session.js'
import { memberAsking, trouble } from './_lib/who.js'
import { countOf, discounted, dueCents, has, manyOf, onFile, refusalOf, takesPromo, times, updateOf, wayOf, type Address } from '../shared/rules.js'

const addressOf = (given: unknown): Address | null => {
  if (!given || typeof given !== 'object') return null
  const a = given as Record<string, unknown>
  return { name: text(a.name), line1: text(a.line1), line2: text(a.line2), city: text(a.city), region: text(a.region), postcode: text(a.postcode, 20), country: text(a.country, 60) }
}

// An order. Either the page says a payment has been made, and the store asks Stripe whether it has; or it
// asks for something that takes no money: a request, a reservation, or a thing whose price the member's
// points cover in full.
//
// A visitor's payment (api/pay.ts) is made into an order here too, for the browser that began it and nobody
// else. The payment makes their account: a standard one, from the email and address they paid with. Where it
// has just made it (the account has no number, and this is its only order) they are signed in to it, so
// that the page can ask them for a phone number, and the order is in My VIP. Where that email already had
// an account, the order is that account's and nobody is signed in: paying with an address does not show it
// is theirs.
async function forAVisitor(request: Request, payment: string) {
  if (!beganPayment(request, payment)) return json({ error: 'anon' }, { status: 401 })
  const settled = await settle(payment)
  if ('error' in settled) return json(settled, { status: 400 })
  const { member, order } = settled
  const email = str(member.fields[F.member.email]).trim().toLowerCase()
  const theirs = (await all(T.orders)).filter((row) => list(row.fields[F.order.member]).includes(member.id))
  // (a cart's payment is several orders, `pi_…#1` and on: all of them this payment's is as new as one)
  const fresh = !listed(member) && !phoneOn(member) && theirs.length > 0 && theirs.every((row) => str(row.fields[F.order.payment]) === payment || str(row.fields[F.order.payment]).startsWith(`${payment}#`))
  const headers = new Headers({ 'Set-Cookie': noPayCookie() })
  // (an address blocked since its payment was begun: the money has arrived and its order stands, for Shrug to
  // deal with, and nobody is signed in to the account. _lib/blocked.ts)
  if (fresh && !(await blockedAddress(email))) headers.append('Set-Cookie', sessionCookie(email, 'pay'))
  return json({ ok: true, order, ...(settled.orders ? { orders: settled.orders } : {}), points: fresh ? settled.points : 0, awarded: fresh ? settled.awarded : 0, account: fresh ? 'new' : 'theirs', email }, { headers })
}

export async function POST(request: Request) {
  try {
    const body = await read(request)
    const payment = text(body.payment, 80)
    if (payment && !sessionOf(request)) return await forAVisitor(request, payment)
    const who = await memberAsking(request)
    if ('refuse' in who) return who.refuse

    if (payment) {
      const settled = await settle(payment, who.row.id)
      if ('error' in settled) return json(settled, { status: 400 })
      return json({ ok: true, order: settled.order, ...(settled.orders ? { orders: settled.orders } : {}), points: settled.points, awarded: settled.awarded })
    }

    const { products, rows } = await shelvesFor(who.member)
    const product = products.find((p) => p.id === text(body.product, 40))
    const productRow = rows.find((row) => row.id === product?.id)
    const { orders } = await ordersFor(who.member.id, rows)
    if (!product || !productRow) {
      // An update listed to everyone but written for others can be asked for, once. Anything else they may
      // not see is, to them, not there
      const listedRow = rows.find((row) => row.id === text(body.product, 40))
      const listed = listedRow ? productOf(listedRow) : null
      const update = listed ? updateOf(who.member, listed, orders) : null
      // (named to them and closed, as a listed update is to anyone who is not an LP, it is not theirs to ask for either)
      if (!listedRow || !listed || !update || update.state === 'closed') return json({ error: 'hidden' }, { status: 404 })
      if (update.state !== 'request') return json({ error: has(orders, listed) ? 'already' : 'hidden' }, { status: 400 })
      return json({ ok: true, ...(await ask(who.row, listedRow, listed, '')) })
    }
    const option = text(body.option, 60)
    const address = addressOf(body.address)
    const points = typeof body.points === 'number' ? body.points : 0
    // An address typed with the order is kept on file; with none typed, the one on file is where it goes
    const typed = tidied(body.shipTo)
    const shipTo = onFile(typed) ? typed : str(who.row.fields[F.member.shipTo]).trim()
    if (onFile(typed) && typed !== str(who.row.fields[F.member.shipTo]).trim()) await keepAddress(who.row, typed)
    // A code or a referral email entered at checkout (Dom, 1 Dec: "Enter code or referral email"): what the
    // page sends is only what was typed, and it is read from Codes again here, for what it is worth now. One
    // that is not Shrug's, or is their own address, refuses the order, and nothing is taken. Only something
    // bought has a price for it to come off (shared/rules.ts, `takesPromo`)
    const taken = takesPromo(product) ? await promoEntered(body.promo, who.email) : null
    if (taken && 'error' in taken) return json(taken, { status: 400 })
    // (so many of it, for a book: priced as the lot, and at the price the code leaves it. shared/rules.ts)
    const count = countOf(product, body.count)
    const lot = discounted(times(product, count), taken?.promo)
    const refusal = refusalOf(who.member, lot, orders, { option, points, address, shipTo })
    if (refusal) return json({ error: refusal }, { status: 400 })
    const way = wayOf(product)
    // Dollars are owed: that is /api/pay and then a payment, never this
    if (way === 'buy' && dueCents(lot, points) > 0) return json({ error: 'pay' }, { status: 400 })
    // (what was entered is kept with the order, and where it was somebody's email they are told it was used:
    // _lib/orders.ts, `place`, which is where an order with something to pay comes to as well, from its payment)
    const placed = way === 'request' ? await ask(who.row, productRow, product, option) : way === 'reserve' ? await reserve(who.row, productRow, product, option) : await withPoints(who.row, productRow, lot, manyOf(option, count), points, address ?? (onFile(shipTo) ? shipTo : null), taken, count)
    return json({ ok: true, ...placed })
  } catch (error) {
    return trouble('order', error)
  }
}
