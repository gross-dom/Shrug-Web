import { countOf, dueCents, postageCents, priceCents, times, type Product } from './rules.js'

// A cart, as the page, the demo's store and the server each read one (Dom, 2 Dec: "clicking 'Own' or 'Buy' adds it
// to cart within the VIP app… a simple, reskinned version of Stripe checkout"). A line is a product, which one of
// it, and how many. What a line costs is the store's one rule for the thing (shared/rules.ts): so many of it, at
// the price whoever is paying is sent it, and its postage once. Nothing a page says about a price is used.

export interface CartLine {
  /** The product's id, as the catalogue has it. */
  product: string
  /** Which one of it: a piece's way is its own product, so this is a chair's color, a book's choice. None, where
   * there is one way. */
  option?: string
  /** How many. */
  count: number
}

/** The most lines one payment is for: what fits on a payment's own note at Stripe (`packed`, under 500 letters). */
export const MOST_LINES = 12

/** The lines a page sent, as the store takes them: each a product's id, a choice and a count, and no more of
 * them than one payment carries. Null where it is not a cart at all, or an empty or overlong one. */
export function cartOf(raw: unknown): CartLine[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > MOST_LINES) return null
  const lines: CartLine[] = []
  for (const one of raw) {
    if (!one || typeof one !== 'object') return null
    const line = one as Record<string, unknown>
    const product = typeof line.product === 'string' ? line.product.trim().slice(0, 40) : ''
    const option = typeof line.option === 'string' ? line.option.trim().slice(0, 60) : ''
    const count = Number(line.count ?? 1)
    if (!product || !Number.isInteger(count) || count < 1) return null
    lines.push({ product, ...(option ? { option } : {}), count })
  }
  return lines
}

/** A cart, written as short as it goes, for a payment's note at Stripe (its metadata: 500 letters to a value). */
export const packed = (lines: CartLine[]): string => JSON.stringify(lines.map((line) => [line.product, line.option ?? '', line.count]))
/** A cart read back from a payment's note. Nothing, where the note is not one. */
export function unpacked(note: string | undefined): CartLine[] {
  try {
    const read: unknown = JSON.parse(note ?? '')
    return cartOf(Array.isArray(read) ? read.map((one) => (Array.isArray(one) ? { product: one[0], option: one[1], count: one[2] } : null)) : null) ?? []
  } catch {
    return []
  }
}

/** One line at the price of the thing as whoever is paying is sent it: so many of it (whatever is bought outright and
 * is not one of a numbered edition can be had several at once: `countOf`), its price, its postage, and what is owed
 * for it. */
export function priced(product: Product, line: CartLine) {
  const count = countOf(product, line.count)
  const lot = times(product, count)
  return { count, lot, cents: priceCents(lot), postage: postageCents(lot), due: dueCents(lot, 0) }
}
