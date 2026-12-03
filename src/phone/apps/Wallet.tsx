import { POINTS } from '../../../store/shared/rules'
import { PointsMark } from '../../../store/src/brand'
import { account } from '../../os/account'
import { useStore } from '../../os/store'
import { openSheet } from '../system'
import { GlassButton } from '../ui'
import { CartButton } from './cart'

// The end of a store's bar. While there is anything in the cart, the cart's button (cart.tsx), which opens .VIP's
// checkout; otherwise nothing. Log In is not offered here any more (Dom, 3 Dec, of the phone: "Log in shouldn't
// show on every page, just inside the VIP app"): it is in .VIP's own bar, and on the one button of a thing that
// cannot be had without it ("Log In to Request"), which brings the full-screen Log In up and puts them back on
// the thing.
// (With points on, store/shared/rules.ts, someone logged in has their balance there too, and pressed it brings
// .VIP up over where they are, as a sheet: MyVip.tsx. Points are off: Dom, 1 Dec, "Remove points within the
// product entirely".)

/** The name My VIP's sheet goes by in an app's sheets. */
export const VIP = 'vip'

export function Wallet() {
  const points = useStore(account, (s) => (s.status === 'member' ? s.points : null))
  return (
    <>
      {POINTS && points !== null && (
        <GlassButton label={`Your balance: ${points.toLocaleString('en-US')} points, in .VIP`} wide onClick={() => openSheet(VIP)}>
          <span className="shop-ios__points">
            <PointsMark size={15} />
            {points.toLocaleString('en-US')}
          </span>
        </GlassButton>
      )}
      <CartButton />
    </>
  )
}
