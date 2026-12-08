import { useEffect, type ReactNode } from 'react'
import { pieceOf, pieces as shown } from '../../../store/shared/rules'
import { firstOf } from '../../../store/shared/views'
import { faceOf } from '../../../store/src/pictures'
import { goneAll, ownedAny, shelfBadge } from '../../../store/src/words'
import { useShelf, wantShop } from '../../os/shop'
import { push } from '../system'
import { pieceView } from './routes'
import { NavStack, Screen, useApp } from '../ui'
import { StoreSheets } from './Buying'
import { ProductPage } from './Product'
import { drawnOn, Pic, StoreCard } from './storebits'
import { Wallet } from './Wallet'
import '../../styles/phone/shop.css'

// ArtStore, on the phone: the pieces in single file under a large title, each a card as Apple's own store
// sets one out (Dom, 27 Nov: that store is the basis for the design of ours), and each piece's own page
// (Product.tsx). It is drawn here, as every screen of the phone's is: it was the store's own pages in a
// frame, which a phone's browser would not scroll, kept the keyboard from, and painted in a colour of its
// own. What there is and what it costs is the store's to say (os/shop.ts); buying is the tray every store
// has (Buying.tsx).

const PIECE = pieceView('')

// (A piece's card on the shelf says its name and no price: a price is on its own page, once it is opened. Dom, 27 Nov.)
//
// A piece is sold two ways, each a product (on acrylic, and framed): the shelf shows it once, by its artwork,
// flat and whole, to the card's own edges and in the artwork's own shape (Dom, 30 Nov: "Use full image on the
// view all ArtStore page. No renders out there"); its page is where the way is chosen.

/** Own's pieces, in single file: the shelf itself, with what is said while it is on its way or not answering.
 * It is Own's front, and .VIP's Own part (MyVip.tsx): `onOpen` is what a piece pressed does there; `first` is the
 * pieces .VIP puts before the rest for whoever is looking (store/shared/views.ts), and `lead` what it puts before
 * them all, as items of the list (the chairs in their company's colours). */
export function Pieces({ onOpen, first, lead }: { onOpen: (id: string) => void; first?: readonly string[]; lead?: ReactNode[] }) {
  const shelf = useShelf('art')
  const all = shelf?.products ?? []
  const pieces = firstOf(shown(all), first)
  return !shelf ? (
    <ol className="st-list" aria-busy="true" aria-label="Opening Own">
      {[0, 1].map((n) => (
        <li key={n} aria-hidden>
          <span className="st-card st-card--wait">
            <span className="st-card__pic" />
          </span>
        </li>
      ))}
    </ol>
  ) : shelf.down ? (
    <p className="st-none" role="status">
      Own isn’t answering. Nothing was charged. Close it and open it again in a moment.
    </p>
  ) : pieces.length === 0 && !lead?.length ? (
    <p className="st-none">Nothing here yet. New pieces land here first.</p>
  ) : (
    <ol className="st-list">
      {lead}
      {pieces.map((piece, n) => {
        const shot = faceOf(piece)
        const badge = shelfBadge(all, piece, shelf.orders)
        const out = goneAll(all, piece)
        const name = pieceOf(piece)
        return (
          <li key={piece.id}>
            <StoreCard
              pic={
                shot ? (
                  <Pic src={shot.small} srcSet={shot.set} sizes="92vw" alt="" loading={n < 2 ? 'eager' : 'lazy'} decoding="async" draggable={false} data-whole={shot.ground ? '' : undefined} style={shot.at && !shot.ground ? { objectPosition: shot.at } : undefined} />
                ) : (
                  <span className="st-drawn" style={{ background: drawnOn(pieces, piece) }} aria-hidden>
                    {name}
                  </span>
                )
              }
              note={badge?.text}
              tone={badge?.tone}
              // (the artwork's own shape: the picture is as wide as the card, and as tall as that makes it)
              shape={shot?.aspect && !shot.ground ? shot.aspect : undefined}
              name={name}
              // (no button on a card: Dom, 3 Dec. What it said, a screen reader is still told)
              more={`. ${out ? 'Sold out. ' : piece.status === 'Pre-order' && !ownedAny(all, piece, shelf.orders) ? 'Pre-order. ' : ''}${n + 1} of ${pieces.length}`}
              onOpen={() => onOpen(piece.id)}
            />
          </li>
        )
      })}
    </ol>
  )
}

function Shelf() {
  return (
    <Screen title="Own" large tone="grouped" trailing={<Wallet />} className="st">
      <Pieces onOpen={(id) => push(PIECE + id)} />
    </Screen>
  )
}

export function ArtStoreApp() {
  const { active } = useApp()
  useEffect(() => {
    if (active) wantShop()
  }, [active])
  return (
    <>
      <NavStack>{(view) => (view?.startsWith(PIECE) ? <ProductPage id={view.slice(PIECE.length)} back="Own" /> : <Shelf />)}</NavStack>
      <StoreSheets />
    </>
  )
}
