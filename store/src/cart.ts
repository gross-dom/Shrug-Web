import { useEffect, useState } from 'react'
import type { CartLine } from '../shared/cart'
import { DESK } from './desk'

// The cart: what someone has said they will buy, kept in this browser until it is paid for (Dom, 2 Dec:
// "Commerce should now happen exclusively in the VIP app. Keep existing pages as they are, but clicking 'Own' or
// 'Buy' adds it to cart within the VIP app. This should automatically open the VIP app 'cart'").
//
// A line is a product, which one of it (a chair's color), and how many (shared/cart.ts). The store's pages put
// lines in (`addToCart`), and the cart's own page (Cart.tsx: in .VIP's window on the desk, `?s=cart` on the
// store's own site) reads them, changes them and pays for them. It is kept in this browser's own storage, so that
// it is the same cart in every window of the desk and in every tab, and it is the visitor's, not a window's:
// closing .VIP does not empty it. Only paying for it does. Nothing of a card is ever kept here.

export type { CartLine }

const KEY = 'shrug:cart.v1'
/** Said on this page whenever the cart changes here (another page hears it by the browser's own `storage` event). */
const CHANGED = 'shrug:cart'

/** What is in the cart, oldest first. */
export const cartLines = (): CartLine[] => {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(kept) ? kept.filter((one): one is CartLine => !!one && typeof one.product === 'string' && Number.isInteger(one.count) && one.count > 0) : []
  } catch {
    return []
  }
}

/** Keeps the cart as given. */
export const keepCart = (lines: CartLine[]) => {
  try {
    if (lines.length) localStorage.setItem(KEY, JSON.stringify(lines))
    else localStorage.removeItem(KEY)
  } catch {
    // (storage that will not be written to: the cart is this page's alone)
  }
  window.dispatchEvent(new Event(CHANGED))
}

const same = (a: CartLine, b: Pick<CartLine, 'product' | 'option'>) => a.product === b.product && (a.option ?? '') === (b.option ?? '')

/** Puts a thing in the cart (the same thing again raises its count by the count given) and opens the cart: on the
 * desk, .VIP's window on its cart. Says whether the desk opened it (where there is no desk, the page goes to the
 * cart's page itself). */
export function addToCart(line: CartLine): boolean {
  const lines = cartLines()
  const had = lines.find((one) => same(one, line))
  if (had) had.count += line.count
  else lines.push({ product: line.product, ...(line.option ? { option: line.option } : {}), count: line.count })
  keepCart(lines)
  if (!DESK?.cart) return false
  DESK.cart()
  return true
}

/** How many of one line (the cart's − and +). None takes it out. */
export function countLine(line: Pick<CartLine, 'product' | 'option'>, count: number) {
  keepCart(cartLines().flatMap((one) => (same(one, line) ? (count > 0 ? [{ ...one, count }] : []) : [one])))
}
/** Takes a line out (the cart's Remove). */
export const removeLine = (line: Pick<CartLine, 'product' | 'option'>) => countLine(line, 0)
/** Empties the cart: it has been paid for. */
export const emptyCart = () => keepCart([])

/** The cart's lines, followed as they change: here, in another window of the desk, or in another tab. */
export function useCart(): CartLine[] {
  const [lines, setLines] = useState(cartLines)
  useEffect(() => {
    const again = () => setLines(cartLines())
    const stored = (e: StorageEvent) => (e.key === KEY || e.key === null) && again()
    window.addEventListener(CHANGED, again)
    window.addEventListener('storage', stored)
    return () => {
      window.removeEventListener(CHANGED, again)
      window.removeEventListener('storage', stored)
    }
  }, [])
  return lines
}
