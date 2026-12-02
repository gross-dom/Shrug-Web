import { DESK } from './desk'

// The cart: what someone has said they will buy, kept in this browser until it is paid for (Dom, 2 Dec:
// "Commerce should now happen exclusively in the VIP app. Keep existing pages as they are, but clicking 'Own' or
// 'Buy' adds it to cart within the VIP app. This should automatically open the VIP app 'cart'").
//
// A line is a product, which one of it (how a piece is made, a chair's color), and how many. The store's pages
// put lines in (`addToCart`), and the cart's own page, in .VIP's window, reads them, changes them and pays for
// them. It is kept in this browser's own storage, so that it is the same cart in every window of the desk.

export interface CartLine {
  /** The product's id, as the catalogue has it. */
  product: string
  /** Which one of it: a piece's way ("Acrylic", "Museum"), a chair's color. None, where there is one way. */
  option?: string
  /** How many. */
  count: number
}

const KEY = 'shrug:cart.v1'

/** What is in the cart, oldest first. */
export const cartLines = (): CartLine[] => {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(kept) ? kept.filter((one): one is CartLine => !!one && typeof one.product === 'string' && Number.isFinite(one.count) && one.count > 0) : []
  } catch {
    return []
  }
}

/** Keeps the cart as given. */
export const keepCart = (lines: CartLine[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(lines))
  } catch {
    // (storage that will not be written to: the cart is this page's alone)
  }
}

/** Puts a thing in the cart (the same thing again raises its count by the count given) and opens the cart: on the
 * desk, .VIP's window on its cart. */
export function addToCart(line: CartLine) {
  const lines = cartLines()
  const same = lines.find((one) => one.product === line.product && (one.option ?? '') === (line.option ?? ''))
  if (same) same.count += line.count
  else lines.push({ ...line })
  keepCart(lines)
  DESK?.cart?.()
}
