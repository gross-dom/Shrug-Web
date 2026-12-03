import { ShoppingBag } from 'lucide-react'
import { useCart } from '../../../store/src/cart'
import { createStore } from '../../os/store'
import { launchAt, sys, type PhoneApp } from '../system'
import { GlassButton } from '../ui'

// The cart, on the phone (Dom, 3 Dec, of the phone: "Pay with card should open the VIP checkout and host checkout
// there… we'll need a cart button top right if they keep shopping, and VIP (once it's an app) needs to have back
// buttons/etc so that it functions properly as a checkout but also as an app").
//
// The cart is the store's one cart (store/src/cart.ts: kept in this browser, the same one the desk has), and its
// checkout is a screen of .VIP (MyVip.tsx, `CART`). Two things lead to it: "Pay with card" in checkout's tray
// (Buying.tsx), which puts the thing in the cart first, and the cart's button at the end of a store's bar, which is
// there for as long as there is anything in the cart. From a store, the checkout's way back is to that store, as it
// was left (`cameFrom`); come to inside .VIP, it is .VIP's own screen before it.

/** The checkout, among .VIP's screens. */
export const CART = 'cart'

/** The app the checkout was come to from, where that was not .VIP itself: its way back leads there. */
export const cameFrom = createStore<PhoneApp | null>(null)

/** Opens .VIP on its checkout, from wherever the phone is. */
export function openCart() {
  const s = sys.get()
  if (s.app === 'myvip') {
    if (s.stacks.myvip[s.stacks.myvip.length - 1] === CART && !s.sheet) return
    cameFrom.set(null)
    return launchAt('myvip', [...s.stacks.myvip.filter((view) => view !== CART), CART])
  }
  cameFrom.set(s.app)
  launchAt('myvip', [CART])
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
