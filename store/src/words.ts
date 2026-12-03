import { fmtCents, fmtPoints, has, keptTo, notOurs, pieceOf, POINTS, POINTS_PER_DOLLAR, priceCents, soldOut, waysOf, wayOf, type Order, type Product } from '../shared/rules'

// What the store says about a product, in the design's own words: its badge, its price, and the short name
// it goes by along the foot. A price is said in dollars everywhere. Points are a member's balance, and what
// they do is take dollars off: at a product and at checkout a member says how many to use, and is shown what
// that takes off the price. (With points off, shared/rules.ts, nothing here says the word or a figure of them.)

export interface Badge {
  text: string
  /** gold: Pre-order and Made to order. on: You own this. */
  tone?: 'gold' | 'on'
}

const SHIPS = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const SHIPS_SHORT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

/** How long a pre-order takes to be sent, where Shrug has not named a day (Dom, 26 Nov): the words after "Ships". */
export const SHIPS_IN = 'in 2–3 weeks'

/** How something that is bought now stands, in a word or two beside its price: "Available now", or for one
 * that is made once it is bought (a piece at Museum: shared/rules.ts, `shipsIn`), "Ships in 2–3 weeks". */
export const readyOf = (product: Pick<Product, 'shipsIn'>): string => (product.shipsIn ? `Ships in ${product.shipsIn}` : 'Available now')

/** The day a pre-order is sent, as it is written: "February 15, 2027" (or, where there is little room, "Feb 15, 2027").
 * Nothing where Shrug has not named a day (Products → Ships on). */
export function shipsOf(product: Pick<Product, 'status' | 'shipsOn'> | null | undefined, short = false): string | null {
  if (!product || product.status !== 'Pre-order' || !product.shipsOn) return null
  const day = new Date(`${product.shipsOn}T12:00:00Z`)
  return Number.isNaN(day.getTime()) ? null : (short ? SHIPS_SHORT : SHIPS).format(day)
}

/** When a pre-order is sent, as the words after "Ships": the day Shrug has named, or else how long it takes
 * ("in 2–3 weeks"). Said where it is offered and on its receipt; an order looked at later has only a day, if one
 * was named, since "in 2–3 weeks" is from the day it was placed. Nothing for what is not a pre-order. */
export function shipsWhen(product: Pick<Product, 'status' | 'shipsOn'> | null | undefined, short = false): string | null {
  if (!product || product.status !== 'Pre-order') return null
  return shipsOf(product, short) ?? SHIPS_IN
}

/** Whether a member has bought it (a request or a reservation is not having it). */
export const owned = (orders: Order[], product: Product) => orders.some((order) => order.productId === product.id && ['Paid', 'Points', 'Sent'].includes(order.status))

/** The badge in the corner of a product: what is scarce or different about it, and that they own it once they do. */
export function badgeOf(product: Product, orders: Order[]): Badge | null {
  // (something sold elsewhere has nothing to say of how it stands here)
  if (notOurs(product)) return null
  if (owned(orders, product)) return { text: 'You own this', tone: 'on' }
  if (product.status === 'Pre-order') return { text: 'Pre-order', tone: 'gold' }
  if (product.status === 'On request') return { text: 'Made to order', tone: 'gold' }
  if (soldOut(product)) return { text: 'Sold out' }
  // (how many of an art piece there are, and how many are left, is said nowhere: Dom, 30 Nov, "Remove 50 of 50
  // left from ArtStore completely")
  if (product.kind === 'Art') return null
  if (product.editionOf && product.left !== null) return { text: `${product.left} of ${product.editionOf} left` }
  if (product.editionOf) return { text: `Edition of ${product.editionOf}` }
  if (product.left !== null) return { text: `${product.left} left` }
  if (product.limited) return { text: 'Limited' }
  return null
}

/** The same on a shelf, where an art piece is shown once for the two ways it is sold: theirs if either way is,
 * sold out only if both are, and otherwise what there is to say of the first of them that can be had. */
export function shelfBadge(products: Product[], product: Product, orders: Order[]): Badge | null {
  const ways = waysOf(products, product)
  if (ways.length < 2) return badgeOf(product, orders)
  const badges = ways.map((way) => badgeOf(way, orders))
  if (ways.every((way) => soldOut(way))) return badges.find((badge) => badge?.tone === 'on') ?? { text: 'Sold out' }
  return badges.find((badge) => badge?.tone === 'on') ?? badges.find((badge, n) => badge && !soldOut(ways[n]!)) ?? null
}
/** Whether any way a piece is sold is theirs, and whether there is none of it left to have, any way. */
export const ownedAny = (products: Product[], product: Product, orders: Order[]) => waysOf(products, product).some((way) => owned(orders, way))
export const goneAll = (products: Product[], product: Product) => waysOf(products, product).every((way) => soldOut(way))

/** A price, in points: 0 is free, and null is something with no price yet. */
export function pointsOf(product: Product): number | null {
  if (wayOf(product) === 'reserve') return null
  return Math.max(0, Math.round(product.points ?? 0))
}

/** The same in dollars, as it is shown: "$1,200", "Free", or nothing for something with no price yet (or whose price is for someone logged in). */
export function priceOf(product: Product): string {
  const points = pointsOf(product)
  return product.priceHidden || points === null ? '' : points === 0 ? 'Free' : fmtCents(priceCents(product))
}

/** What so many points take off a price, in cents. */
export const offCents = (points: number) => points * (100 / POINTS_PER_DOLLAR)

/** Along the foot there is room for a few words: "Workspace, Ferrari Red" goes by "Ferrari Red". (An art piece
 * goes by its own name there, and not by the way it is made: "America Must Win".) */
export const shortOf = (product: Pick<Product, 'kind' | 'name'>) => (product.kind === 'Art' ? pieceOf(product) : product.name.includes(', ') ? product.name.slice(product.name.indexOf(', ') + 2) : product.name)

/** "3/5", as the server numbers an edition, said as "No. 3 of 5". */
export const editionOf = (number: string) => (number ? `No. ${number.replace('/', ' of ')}` : '')

/** What an order came to, in words: "$680 + 8,400 points", "$40", "1,000 points", or nothing. (With points
 * off, the dollars alone.) */
export const paidOf = (order: Pick<Order, 'points' | 'paid'>) => [order.paid ? fmtCents(Math.round(order.paid * 100)) : '', POINTS && order.points ? `${fmtPoints(order.points)} points` : ''].filter(Boolean).join(' + ')

/** Who a product is kept to, as its panel says it: "Shrug 1 LPs only". */
export const keptOf = (product: Product) => (keptTo(product).length ? `${keptTo(product).join(', ')} only` : '')

export { has }
