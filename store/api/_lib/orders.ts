import { randomInt } from 'node:crypto'
import { add, all, change, F, list, num, one, remove, str, T, type Row } from './airtable.js'
import { keepAddress, listed, phoneOn, rowFor, rowOf } from './members.js'
import { orderOf, productOf } from './catalogue.js'
import { sendOrder, sendReferralUsed } from './emails/send.js'
import { keptOf, promoEntered, type Taken } from './promos.js'
import { paymentOf, type Intent } from './stripe.js'
import { priced, unpacked } from '../../shared/cart.js'
import { ON_DEMAND } from '../../shared/products.js'
import { awardFor, countOf, discounted, dueCents, fitPoints, forVisitor, manyOf, numberOf, onFile, soldOut, takesPromo, times, wayOf, written, type Address, type Order, type OrderStatus, type Product } from '../../shared/rules.js'

// Placing an order: the row in Orders, the points off the balance, as many fewer on the shelf as were bought,
// and its receipt by email.

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const reference = () => 'SV-' + Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('')

interface Placing {
  member: Row
  productRow: Row
  product: Product
  status: OrderStatus
  option: string
  shipTo: string
  /** Dollars taken, and Stripe's reference for them. */
  paid?: number
  payment?: string
  /** Points to take from the balance. */
  points?: number
  /** Whether the shelf counts down and an edition is numbered (not for a request, a reservation, or an order to be looked at by hand). */
  takes: boolean
  /** How many were bought: the shelf counts down by as many. */
  count?: number
  /** The payment made their account, with so many points on it: their receipt says so. */
  account?: { points: number } | null
  /** The code or referral email it was placed with, read from Codes: what it takes off is already in the
   * price the order was worked out at (`product`). The order keeps which it was, and its receipt says so. */
  taken?: Taken | null
  /** What the order keeps of what was entered, where that is not `taken`'s own: an order to be looked at by
   * hand keeps what its payment said, whether or not it is one of Shrug's any more. */
  kept?: { code: string; referredBy: string }
}

async function place({ member, productRow, product, status, option, shipTo, paid = 0, payment = '', points = 0, takes, count = 1, account = null, taken = null, kept = keptOf(taken) }: Placing): Promise<{ order: Order; points: number; awarded: number }> {
  const balance = num(member.fields[F.member.points]) ?? 0
  // What buying it awards (shared/rules.ts): added to the balance with the order
  const awarded = takes ? awardFor(product) : 0
  const row = await add(T.orders, {
    [F.order.reference]: reference(),
    [F.order.status]: status,
    [F.order.member]: [member.id],
    [F.order.product]: [productRow.id],
    [F.order.email]: str(member.fields[F.member.email]),
    [F.order.option]: option,
    [F.order.number]: takes ? numberOf(product) : '',
    [F.order.points]: points,
    [F.order.paid]: paid,
    [F.order.shipTo]: shipTo,
    [F.order.payment]: payment,
    [F.order.placed]: new Date().toISOString(),
    // What was entered at checkout, for Shrug to read: the code, or the email that works as one, as it stands
    // in Codes; and, where it was an email, whose
    ...(kept.code ? { [F.order.code]: kept.code } : {}),
    ...(kept.referredBy ? { [F.order.referredBy]: kept.referredBy } : {}),
  })
  const names = new Map([[productRow.id, product.name]])
  if (payment) {
    // A payment is settled once. The page and Stripe may both come to say it arrived, at the same moment:
    // each writes its row first, and only the earlier of the two goes on to take the points.
    const same = (await all(T.orders)).filter((other) => str(other.fields[F.order.payment]) === payment).sort((a, b) => a.id.localeCompare(b.id))
    const first = same[0]
    if (first && first.id !== row.id) {
      await remove(T.orders, row.id).catch(() => {})
      return { order: orderOf(first, names, taken?.promo), points: balance, awarded: 0 }
    }
  }
  if (points > 0 || awarded > 0) {
    // The balance it was told of at the last email is brought down with it, so that the next rise is counted
    // from here. What the order awards is said on its receipt, so no email is owed for it; the card has not
    // seen it, and shows it as new
    await change(T.members, member.id, { [F.member.points]: balance - points + awarded, [F.member.seenPoints]: balance - points, [F.member.notified]: balance - points + awarded })
  }
  if (takes && product.left !== null) await takeFromShelf(productRow.id, count)
  const order = orderOf(row, names, taken?.promo)
  // Its receipt, by email (Dom, 1 Dec: "Confirmation emails, after purchasing a product"). It is sent from
  // here, past the point where one of two rows for the same payment has given way, so a payment is told of
  // once. The order stands whether or not the email goes: emails/send.ts never refuses
  const receipt = sendOrder(member, order, { product, shipTo, awarded, account })
  // And whoever's email was entered as the code is told that it was used (Dom, 1 Dec: "When someone uses your
  // email address code to get $$ off"), from here for the same reason: once for an order. Only where the
  // order stands (one to be looked at by hand is not yet anybody's), only to an address that has an account
  // (an address in Codes is not otherwise one Shrug may write to), and never to the buyer. (The two are sent
  // side by side: the buyer's checkout waits for neither longer than it would for its receipt alone)
  const word = takes && taken?.promo.kind === 'referral' ? tellReferrer(taken.promo.email, member, order) : null
  await Promise.all([receipt, word])
  return { order, points: balance - points + awarded, awarded }
}

/** As many fewer on the shelf as were bought (Products → Left, which Settings calls Quantity), once for a payment:
 * `place` has already let go of a second row for the same payment by the time it comes here. Left is read again
 * first, so that two orders at once each count from what the other left. A row with no Left has no limit, and is
 * not counted. Where it comes to none, the product is made on demand from then on, not sold out (Dom, 8 Dec: "When
 * the quantity hits 0, move the product to On Demand"): Ships in "2–3 weeks" (shared/products.ts, ON_DEMAND), Left
 * let go of, and Status Available if it was a pre-order; so more than are left can be bought, and those past the
 * last are made. A numbered edition is the exception: its numbers run out, so it stays at none, and sold out. */
async function takeFromShelf(productId: string, count: number): Promise<void> {
  const row = await one(T.products, productId)
  const left = row ? num(row.fields[F.product.left]) : null
  if (!row || left === null) return
  const now = Math.max(0, left - Math.max(1, count))
  if (now > 0 || num(row.fields[F.product.editionOf])) return void (await change(T.products, productId, { [F.product.left]: now }))
  await change(T.products, productId, { [F.product.left]: null, [F.product.shipsIn]: ON_DEMAND, ...(str(row.fields[F.product.status]) === 'Pre-order' ? { [F.product.status]: 'Available' } : {}) })
}

/** Tells whoever's address was entered at checkout that it was. News, like a receipt: it undoes nothing, and
 * whatever goes wrong with it is written to the log. */
async function tellReferrer(email: string, buyer: Row, order: Order): Promise<void> {
  try {
    const referrer = await rowOf(email)
    if (referrer && referrer.id !== buyer.id) await sendReferralUsed(referrer, undefined, order.id)
  } catch (error) {
    console.error('referral', error)
  }
}

/** A request for something sold on request: nothing is taken, and Shrug writes back. */
export const request = (member: Row, productRow: Row, product: Product, option: string) => place({ member, productRow, product, status: 'Requested', option, shipTo: '', takes: false })

/** A place kept for a pre-order that has no price yet. */
export const reserve = (member: Row, productRow: Row, product: Product, option: string) => place({ member, productRow, product, status: 'Pre-order', option, shipTo: '', takes: false })

/** Bought with nothing left to pay: the points cover it (or it costs nothing). `product` is at the price it
 * was bought at: so many of it, and less whatever a code (`taken`) took off. */
export const withPoints = (member: Row, productRow: Row, product: Product, option: string, points: number, address: Address | string | null, taken: Taken | null = null, count = 1) =>
  place({ member, productRow, product, status: product.status === 'Pre-order' ? 'Pre-order' : 'Points', option, shipTo: !address ? '' : typeof address === 'string' ? address : written(address), points, takes: true, count, taken })

/** A payment made into its orders: the first (`order`), and for a cart every one, in the cart's order (`orders`). */
export type Settled = { order: Order; orders?: Order[]; points: number; awarded: number; member: Row }

/** Whose a payment is: a member's, by the row it was begun for, or a visitor's, whose email and address make their
 * account (a standard one) unless that address has one already. */
async function payerOf(intent: Intent): Promise<{ member: Row | null; visitor: boolean; typed: string }> {
  // A visitor's payment (api/pay.ts): the email and address they paid with make their account, a standard
  // one, unless that address has one already, and the order is that account's
  const visitor = intent.metadata.visitor === '1' && !!intent.metadata.email
  const typed = (intent.metadata.shipTo ?? '').trim()
  // (their name: the one they gave at checkout, or else the one the parcel is addressed to)
  const buyer = (intent.metadata.buyer ?? '').trim() || (intent.shipping?.name ?? '').trim() || (onFile(typed) ? typed.split('\n')[0]!.trim() : '')
  const member = visitor ? (await rowFor(intent.metadata.email!, { shipTo: typed || shipToOf(intent), name: buyer.slice(0, 80) })).row : await one(T.members, intent.metadata.member ?? '')
  return { member, visitor, typed }
}

/** A cart's payment (api/pay.ts, `forACart`), made into its orders: one for each line, in the cart's order, each
 * with the payment's id and its line's number (`pi_…#1`, `pi_…#2`), so that asked again, by the page or by Stripe's
 * webhook, each line is found and none is made twice. Each is priced again as the payment was begun (at the price
 * for whoever paid), and the lot must come to what Stripe says arrived: where it does not (the last one went, the
 * price was changed meanwhile), nothing more is taken and every line is marked for Shrug to look at, the money said
 * once, on the first. Where it goes is where the payment says, or was typed, or is on file, as for one thing. */
async function settleCart(intent: Intent, paymentId: string, forMember?: string): Promise<Settled | { error: 'unknown' }> {
  const lines = unpacked(intent.metadata.cart)
  if (!lines.length) return { error: 'unknown' }
  const { member, visitor, typed } = await payerOf(intent)
  if (!member || (forMember && member.id !== forMember)) return { error: 'unknown' }
  const balance = num(member.fields[F.member.points]) ?? 0
  const mark = (n: number) => `${paymentId}#${n + 1}`
  const rows = await Promise.all(lines.map((line) => one(T.products, line.product)))
  if (rows.some((row) => !row)) return { error: 'unknown' }
  const names = new Map(rows.map((row) => [row!.id, str(row!.fields[F.product.name])]))
  const orders = await all(T.orders)
  const already = lines.map((_, n) => orders.find((row) => str(row.fields[F.order.payment]) === mark(n)))
  if (already.every(Boolean)) {
    const made = already.map((row) => orderOf(row!, names))
    return { order: made[0]!, orders: made, points: balance, awarded: 0, member }
  }
  const kept = visitor ? '' : str(member.fields[F.member.shipTo]).trim()
  const shipTo = shipToOf(intent) || typed || kept
  if (!kept && shipTo && !str(member.fields[F.member.shipTo]).trim()) await keepAddress(member, shipTo).catch(() => {})
  // (the payment made their account, by the rule for one thing: nobody listed, no number, nothing ordered before but this cart)
  const account = visitor && !listed(member) && !phoneOn(member) && !orders.some((row) => list(row.fields[F.order.member]).includes(member.id) && !str(row.fields[F.order.payment]).startsWith(`${paymentId}#`)) ? { points: balance } : null
  // (a code the cart was begun with is read from Codes again, as for one thing: each line that takes one is
  // priced at what it leaves)
  const entered = (intent.metadata.promo ?? '').trim()
  const read = entered ? await promoEntered(entered, str(member.fields[F.member.email])) : null
  const taken = read && !('error' in read) ? read : null
  const each = lines.map((line, n) => {
    const stocked = productOf(rows[n]!)
    const product = stocked && visitor ? forVisitor(stocked) : stocked
    if (!product) return null
    const { lot: whole, count } = priced(product, line)
    const lot = discounted(whole, taken && takesPromo(product) ? taken.promo : null)
    const due = dueCents(lot, 0)
    const fits = wayOf(lot) === 'buy' && !product.priceHidden && !soldOut(lot) && (!product.options.length || product.options.includes(line.option ?? '')) && due > 0
    return { lot, due, count, fits, product }
  })
  const sound = each.every((one) => one?.fits) && each.reduce((sum, one) => sum + (one?.due ?? 0), 0) === intent.amount_received
  const made: Order[] = []
  let points = balance
  let awarded = 0
  for (const [n, line] of lines.entries()) {
    const was = already[n]
    if (was) {
      made.push(orderOf(was, names))
      continue
    }
    const one = each[n]
    const option = manyOf(line.option ?? '', one?.count ?? line.count)
    const placed =
      sound && one
        ? await place({ member, productRow: rows[n]!, product: one.lot, status: one.lot.status === 'Pre-order' ? 'Pre-order' : 'Paid', option, shipTo, paid: one.due / 100, payment: mark(n), takes: true, count: one.count, account: n === 0 ? account : null })
        : await place({ member, productRow: rows[n]!, product: one?.product ?? ({ ...EMPTY, id: rows[n]!.id, name: names.get(rows[n]!.id) ?? '' } as Product), status: 'Needs review', option, shipTo, paid: n === 0 ? intent.amount_received / 100 : 0, payment: mark(n), takes: false, account: n === 0 ? account : null })
    made.push(placed.order)
    points = placed.points
    awarded += placed.awarded
  }
  return { order: made[0]!, orders: made, points, awarded, member }
}

const shipToOf = (intent: Intent) => {
  const to = intent.shipping
  if (!to) return ''
  const a = to.address ?? {}
  return written({ name: to.name ?? '', line1: a.line1 ?? '', line2: a.line2 ?? '', city: a.city ?? '', region: a.state ?? '', postcode: a.postal_code ?? '', country: a.country ?? '' })
}

/** A payment that Stripe says has arrived, made into its order. Asked twice of the same payment, it answers
 * with the same order. If the money is in but the order no longer adds up (the last one went, the points
 * were spent elsewhere meanwhile, the price was changed, or the code it was begun with is not what it was),
 * nothing more is taken and the order is marked for Shrug to look at. */
export async function settle(paymentId: string, forMember?: string): Promise<Settled | { error: 'unpaid' | 'unknown' }> {
  const intent = await paymentOf(paymentId)
  if (intent.status !== 'succeeded') return { error: 'unpaid' }
  // (a cart's payment is several orders: `settleCart`, below)
  if (intent.metadata?.cart) return settleCart(intent, paymentId, forMember)
  // (a payment with nothing written on it is not one the store began)
  if (!intent.metadata?.product) return { error: 'unknown' }
  const productRow = await one(T.products, intent.metadata.product)
  if (!productRow) return { error: 'unknown' }
  const { member, visitor, typed } = await payerOf(intent)
  if (!member || (forMember && member.id !== forMember)) return { error: 'unknown' }
  const balance = num(member.fields[F.member.points]) ?? 0
  // What it is, at the price for whoever paid: a visitor's payment was begun at the price for someone who is
  // not logged in (its MSRP, where it has one: api/pay.ts), and is made into an order at that, whoever's
  // account the order then is. A member's is the member's price
  const stocked = productOf(productRow)
  const product = stocked && visitor ? forVisitor(stocked) : stocked
  // A code or a referral email entered at checkout is said on the payment, as the store wrote it when the
  // payment began, and is read from Codes again here: the order is priced by what it is worth now
  const entered = (intent.metadata.promo ?? '').trim()
  const read = entered && product && takesPromo(product) ? await promoEntered(entered, str(member.fields[F.member.email])) : null
  const taken = read && !('error' in read) ? read : null
  const orders = await all(T.orders)
  const already = orders.find((row) => str(row.fields[F.order.payment]) === paymentId)
  // (asked again of an order that stands with that code, its line says what the code took off, as it did the first time)
  if (already) return { order: orderOf(already, new Map([[productRow.id, str(productRow.fields[F.product.name])]]), taken && str(already.fields[F.order.status]) !== 'Needs review' && str(already.fields[F.order.code]) === taken.code ? taken.promo : null), points: balance, awarded: 0, member }
  // It goes where the payment says (Dom, 1 Dec, late: the card step is Stripe's own, and what its Address
  // Element collects is where the order goes; Apple Pay's is the wallet's). Where the payment says nowhere, it
  // goes where was typed, or else to the address on file. The address on file is kept as it is, unless there
  // was none: then the one used is kept for next time. (A visitor's goes where they said this time, whatever
  // an account of that address has on file: nobody has shown the account is theirs)
  const kept = visitor ? '' : str(member.fields[F.member.shipTo]).trim()
  const shipTo = shipToOf(intent) || typed || kept
  if (!kept && shipTo && !str(member.fields[F.member.shipTo]).trim()) await keepAddress(member, shipTo).catch(() => {})
  const paid = intent.amount_received / 100
  const option = intent.metadata.option ?? ''
  // The points that were to be used are said on the payment itself, as the store wrote them when it began
  const points = Number(intent.metadata.points ?? 0)
  // How many were paid for is said on the payment too (a book can be bought several at once): the sums are the lot's
  const count = product ? countOf(product, Number(intent.metadata.count ?? 1)) : 1
  // (and the lot is at the price the code leaves it)
  const lot = product ? discounted(times(product, count), taken?.promo) : null
  const said = manyOf(option, Number.isInteger(Number(intent.metadata.count)) ? Math.max(1, Number(intent.metadata.count)) : 1)
  // Whether the payment made their account, by the rule api/order.ts lets them in to it by: nobody Shrug has
  // listed, no number on it, and nothing ordered under it before. (Not by which of the page and Stripe made
  // the row: either may be the one that goes on to place the order.) Their receipt then says they have one
  const account = visitor && !listed(member) && !phoneOn(member) && !orders.some((row) => list(row.fields[F.order.member]).includes(member.id)) ? { points: balance } : null
  // (a code that was entered and is not Shrug's any more, or is the buyer's own address, takes nothing off:
  // the payment is then not what the order comes to, which is what marks it)
  const sound = !!lot && wayOf(lot) === 'buy' && !soldOut(lot) && Number.isInteger(points) && points === fitPoints({ points: balance }, lot, points) && dueCents(lot, points) === intent.amount_received
  if (!lot || !sound) {
    const shown = product ?? ({ ...EMPTY, id: productRow.id, name: str(productRow.fields[F.product.name]) } as Product)
    return { ...(await place({ member, productRow, product: shown, status: 'Needs review', option: said, shipTo, paid, payment: paymentId, takes: false, account, kept: keptOf(taken, entered) })), member }
  }
  return { ...(await place({ member, productRow, product: lot, status: lot.status === 'Pre-order' ? 'Pre-order' : 'Paid', option: manyOf(option, count), shipTo, paid, payment: paymentId, points, takes: true, count, account, taken })), member }
}

const EMPTY: Omit<Product, 'id' | 'name'> = {
  kind: 'Other', status: 'Available', visibleTo: [], points: null, floor: null, postage: null, description: '', picture: null, pictures: [], hasFile: false, options: [], editionOf: null, left: null, limited: false, needsAddress: false, place: 0,
}
