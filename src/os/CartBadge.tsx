import { useCartCount } from './vipcart'

/** The count on .VIP's icon where it stands on the desk or in Apps, as the Dock draws it on its own (os/Dock.tsx):
 * a red circle with how many things are in the cart (Dom, 8 Dec: "a notification button pops up on the VIP app
 * icon"). Nothing, while the cart is empty. */
export function CartBadge({ className }: { className: string }) {
  const n = useCartCount()
  if (!n) return null
  return (
    <span className={className} data-digits={String(n).length} aria-hidden>
      {n}
    </span>
  )
}
