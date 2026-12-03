import { useEffect, useRef, useState } from 'react'
import { Window } from '../kit/window'
import { doors, knock, shows, useDoor } from '../os/doors'
import { useStore } from '../os/store'
import { theme } from '../os/theme'
import { wm } from '../os/wm'
import { FACES, isFace, type Face } from '../../store/src/desk'
import { Balance, StoreBack, StoreFrame, StoreParts, type FrameHandle } from './storefront'
import { useThen } from '../os/era'
import { EraShop } from './EraShop'

// ArtStore, as a window (it was the VIP Store: design/v1, "VIP Store").
//
// It sells the art, and only the art: each piece in an edition of fifty. What is in the window is the
// store already written (store/), its own pages in a frame (storefront.tsx), on the art's shelf. Books are
// sold in Books and chairs in Workspace, and what is a member's (their card, points, orders and
// address) is in My VIP: nothing of those is here, so the window opens straight on the art.
//
// What the window adds is its bar, where a Mac app keeps such things: one row with the traffic lights, the
// store's name at its head, and the member's balance at the far end, which opens My VIP. (A Mac's unified
// toolbar.)
// (A thing's slideshow, from Catalog, is the whole window, as a picture is on an Apple TV: Dom, 3 Dec, "This should be
// full screen (aka apple tv style). The labels can go over the top of it". The bar is then over the picture's head,
// clear, with the lights and the way back in white: store/src/Slideshow.tsx.)
// (On a piece's page, and at its checkout, the bar's head is the way back, "‹ Own", where the name stands on
// the shelf: Dom, 1 Dec, "Simple back button within all stores". The name was the way back, and nothing said
// so. With points off there is no balance at its end: store/shared/rules.ts.)
//
// On its front the bar's middle has one control of three parts, Cinematic, Gallery and Catalog (Dom, 1 Dec,
// late: "At the top of the 'Own' app in the nav, we should have a centre aligned Cinematic | Gallery |
// Catalog"): the faces the front can show (store/src/desk.ts, FACES; drawn in store/src/App.tsx). It is My
// VIP's control of three parts, the stores' one (storefront.tsx, StoreParts; styles/apps.css, .storeparts: "This
// design system is consistent throughout the product"), in the middle of the window's head. Off the front the
// bar has the way back and no control. A piece opened from a face goes back to that face: the face is the
// window's, and is kept while a piece is looked at. The desk's address says it (`?open=artstore&at=gallery`).
//
// And the window follows the desk's appearance (os/theme.ts): dark as it was drawn, or light, "with a white
// background style" (Dom, the same list). The bar is drawn here (styles/apps.css, .ownwin[data-look]); the
// pages in the frame are told (store/src/desk.ts, Dress), and draw themselves light (store/src/app.css,
// html[data-look='light']).

/** Asks this store to open on a piece (its door: os/doors.ts): the art on the desk's widget does, and so does
 * an address that names one (`?open=artstore&at=art-2`), which is where a link of the store's pages lands
 * when it is opened in a tab of its own. Asked for a face of its front (`gallery`), it opens on that. */
export const openProduct = (product: string) => knock('store', product)

/** What each face is called in the bar. */
const NAMED: Record<Face, string> = { cinematic: 'Cinematic', gallery: 'Gallery', catalog: 'Catalog' }
/** What the three parts change: the window's body, where the store's pages are. */
const PANEL = 'own-faces-panel'

export function StoreApp() {
  // (in 2002, Change Era, it is drawn as that year would have had it)
  return useThen() ? <EraShop room="art" /> : <StoreToday />
}

function StoreToday() {
  const open = useStore(wm, (s) => s.wins.store.open)
  // The frame is made as the window opens, and kept while it is open (closed, it opens again on its front: os/reopen.ts)
  const [made, setMade] = useState(false)
  useEffect(() => {
    if (open) setMade(true)
  }, [open])
  const frame = useRef<FrameHandle>(null)
  const [at, setAt] = useState<string | null>(null)
  /** The face the front shows: Cinematic, as it was, to begin with, or the one an address names. */
  // (a slideshow of Catalog's, `show-<id>`, is Catalog's: store/src/Slideshow.tsx)
  const [face, setFace] = useState<Face>(() => { const asked = doors.get().store.at; return isFace(asked) ? asked : asked?.startsWith('show-') ? 'catalog' : 'cinematic' })
  const look = useStore(theme, (s) => s.is)

  // Its door: asked from outside to open on a piece, it does; asked for a face, its front shows that face.
  // (Asked before its pages were fetched, they are fetched at that piece's own address, below)
  useDoor('store', (asked) => {
    if (isFace(asked)) {
      setFace(asked)
      frame.current?.go(null)
    } else {
      if (asked.startsWith('show-')) setFace('catalog')
      frame.current?.go(asked)
    }
  })
  // …and what it is showing is said, for the desk's address to follow: a piece, or a face that is not the first
  useEffect(() => shows('store', at ?? (face === 'cinematic' ? null : face)), [at, face])

  const bar = (
    <div className="storebar">
      {at ? (
        <StoreBack to="Own" onBack={() => frame.current?.go(null)} />
      ) : (
        <button type="button" className="storebar__name" aria-label="Own: everything in it" aria-current="page" onClick={() => frame.current?.go(null)}>
          Own
        </button>
      )}
      {at ? (
        <span className="storebar__says" />
      ) : (
        // (the stores' one control of parts, storefront.tsx: the keys, the lit part and its look are its own)
        <StoreParts label="How Own shows its pieces" parts={FACES.map((id) => ({ id, name: NAMED[id] }))} at={face} onPick={setFace} name="own" panel={PANEL} className="own-faces" />
      )}
      <Balance />
    </div>
  )
  const first = doors.get().store.at
  return (
    // (a slideshow is the whole window, the bar over its picture: styles/apps.css, .storewin[data-show])
    <Window className="app storewin ownwin" data-look={look} data-show={at?.startsWith('show-') || undefined} lightsSize="large" lead={bar} body={{ className: 'storewin__body', id: PANEL }}>
      {made && <StoreFrame ref={frame} room="art" title="Own" first={first && !isFace(first) ? `/vip/store/?k=art&p=${encodeURIComponent(first)}` : undefined} dress={{ face, look }} onAt={(place) => setAt(place.product)} />}
    </Window>
  )
}
