import { ShoppingBag } from 'lucide-react'
import { useCart } from '../../../store/src/cart'
import { launchAt, sys } from '../system'
import { GlassButton } from '../ui'

// The cart, on the phone (Dom, 3 Dec, of the phone: "we'll need a cart button top right if they keep shopping"; and
// 8 Dec: "If you add something to your cart from anywhere, a notification button pops up on the VIP app icon instead
// of opening the app. Clicking on this loads a singular 'cart' page").
//
// The cart is the store's one cart (store/src/cart.ts: kept in this browser, the same one the desk has), and it is
// .VIP's front while there is anything in it (MyVip.tsx); its form is .VIP's Check Out screen (`CART`). Putting a
// thing in it opens nothing (Buying.tsx, "Add to Cart"): .VIP's icon counts it. The cart's button at the end of a
// store's bar is still there for as long as there is anything in the cart, and opens .VIP on it.

/** Check Out, among .VIP's screens: the cart's form. */
export const CART = 'cart'

/** Opens .VIP on its cart, from wherever the phone is. */
export function openCart() {
  const s = sys.get()
  if (s.app === 'myvip' && !s.stacks.myvip.length && !s.sheet) return
  launchAt('myvip', [])
}

/** The cart's button, at the end of a bar: a bag and how many things are in the cart. Nothing, while it is empty. */
export function CartButton() {
  const n = useCart().reduce((sum, line) => sum + line.count, 0)
  if (!n) return null
  return (
    <GlassButton label={`Cart, ${n} ${n === 1 ? 'item' : 'items'}`} wide onClick={openCart} className="shop-ios__bag">
      <span className="shop-ios__cart">
        <ShoppingBag size={19} strokeWidth={2} aria-hidden />
        <span aria-hidden>{n}</span>
      </span>
    </GlassButton>
  )
}
