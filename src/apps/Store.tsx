import { useEffect, useRef, useState } from 'react'
import { Window } from '../kit/window'
import { doors, knock, shows, useDoor } from '../os/doors'
import { useStore } from '../os/store'
import { wm } from '../os/wm'
import { Balance, StoreBack, StoreFrame, type FrameHandle } from './storefront'
import { useThen } from '../os/era'
import { EraShop } from './EraShop'

// ArtStore, as a window (it was the VIP Store: design/v1, "VIP Store").
//
// It sells the art, and only the art: six pieces, each in an edition of fifty. What is in the window is the
// store already written (store/), its own pages in a frame (storefront.tsx), on the art's shelf. Books are
// sold in Books and chairs in Workspace, and what is a member's (their card, points, orders and
// address) is in My VIP: nothing of those is here, so the window opens straight on the art.
//
// What the window adds is its bar, where a Mac app keeps such things: one row with the traffic lights, the
// store's name at its head, and the member's balance at the far end, which opens My VIP. (A Mac's unified
// toolbar. There is no switch in it any more: there is one section here.)
// (On a piece's page, and at its checkout, the bar's head is the way back, "‹ Own", where the name stands on
// the shelf: Dom, 1 Dec, "Simple back button within all stores". The name was the way back, and nothing said
// so. With points off there is no balance at its end: store/shared/rules.ts.)

/** Asks this store to open on a piece (its door: os/doors.ts): the art on the desk's widget does, and so does
 * an address that names one (`?open=artstore&at=art-2`), which is where a link of the store's pages lands
 * when it is opened in a tab of its own. */
export const openProduct = (product: string) => knock('store', product)

export function StoreApp() {
  // (in 2002, Change Era, it is drawn as that year would have had it)
  return useThen() ? <EraShop room="art" /> : <StoreToday />
}

function StoreToday() {
  const open = useStore(wm, (s) => s.wins.store.open)
  // The frame is made when the window is first opened, and kept: closing the window does not lose their place
  const [made, setMade] = useState(false)
  useEffect(() => {
    if (open) setMade(true)
  }, [open])
  const frame = useRef<FrameHandle>(null)
  const [at, setAt] = useState<string | null>(null)

  // Its door: asked from outside to open on a piece, it does. (Asked before its pages were fetched, they are
  // fetched at that piece's own address, below)
  useDoor('store', (piece) => frame.current?.go(piece))
  // …and what it is showing is said, for the desk's address to follow
  useEffect(() => shows('store', at), [at])

  const bar = (
    <div className="storebar">
      {at ? (
        <StoreBack to="Own" onBack={() => frame.current?.go(null)} />
      ) : (
        <button type="button" className="storebar__name" aria-label="Own: everything in it" aria-current="page" onClick={() => frame.current?.go(null)}>
          Own
        </button>
      )}
      <span className="storebar__says" />
      <Balance />
    </div>
  )
  return (
    <Window className="app storewin" lightsSize="large" lead={bar} body={{ className: 'storewin__body' }}>
      {made && <StoreFrame ref={frame} room="art" title="Own" first={doors.get().store.at ? `/vip/store/?k=art&p=${encodeURIComponent(doors.get().store.at!)}` : undefined} onAt={(place) => setAt(place.product)} />}
    </Window>
  )
}
