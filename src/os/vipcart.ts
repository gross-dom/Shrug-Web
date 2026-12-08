import type { CartStep, Pricing } from '../../store/src/Cart'
import { useCart } from '../../store/src/cart'
import { account } from './account'
import { forWhom } from './forwhom'
import { lens, shop } from './shop'
import { createStore } from './store'

// .VIP's cart, as the desk and the phone keep it (Dom, 8 Dec: "If you add something to your cart from anywhere, a
// notification button pops up on the VIP app icon instead of opening the app. Clicking on this loads a singular
// 'cart' page… Check out takes you to the previously designed right side of the page"). What is in it is the
// store's (store/src/cart.ts: kept in this browser); this is what .VIP's window adds to it.

/** How many things are in the cart: the count on .VIP's icon, in the Dock, on the desk and on the phone's Home
 * Screen, as a Mac or an iPhone counts what an app has waiting. None, while it is empty. */
export const useCartCount = (): number => useCart().reduce((sum, line) => sum + line.count, 0)

/** Where the cart is: the cart itself, Check Out's form, or the receipt (store/src/Cart.tsx). The window's bar has
 * the way back from the form, and a receipt stays in sight after the cart it was for is empty, until it is left. */
export const cartStep = createStore<CartStep>('bag')

/** What the cart is priced by besides whoever pays (store/src/Cart.tsx, `Pricing`): what each thing is said to
 * cost whoever .VIP is viewing as (the store's answer for them: os/shop.ts, `shop`, which is asked with the address
 * given, or `lens`, for someone logged in looking as another), and the code given to "Email or Code". */
export const cartPricing = createStore<Pricing | null>(null)
const reprice = () => {
  const whom = forWhom.get()
  const from = account.get().status === 'member' && whom.as !== null ? lens.get() : shop.get()
  const prices = from.status === 'ready' ? from.prices : null
  const was = cartPricing.get()
  if (was && was.prices === prices && was.promo === whom.code) return
  cartPricing.set({ prices, promo: whom.code })
}
for (const store of [shop, lens, forWhom, account]) store.subscribe(reprice)
reprice()
