import { useEffect, useRef, useState } from 'react'
import { fmtCents, priceCents, type Product } from '../shared/rules'
import { Left, Right } from './icons'
import { faceOf, shotsOf, type Shot } from './pictures'
import { titleOf } from './room'
import { readyOf } from './words'

// Own's Catalog, a thing pressed: its pictures as a slideshow, inside Own's window (Dom, 2 Dec: "Changes to Catalog
// within the Art Store. Images on the first page should be full screen within their frame. Clicking on them brings
// up full screen preview images of the product inside the app (slideshow with arrows to navigate), with an own
// button bottom right that adds it to cart in .VIP").
//
// It is the whole of the window, as a picture is on an Apple TV (Dom, 3 Dec: "This should be full screen (aka apple
// tv style). The labels can go over the top of it"): the thing's own pictures, one at a time, each covering the
// window from edge to edge (cut to the window's shape, about its middle), with everything else over it. An arrow of
// dark glass at each side (and the left and right keys, and a finger's swipe). At the foot, on a shade that lets words
// be read on any picture: at the left the thing's name and which picture of how many it is; at the right its price
// and how it stands, set as a piece's row is ("$150 · Available now"), and the plain white button. Until 8 Dec that
// was Own, and put the thing in the cart; it is View now, and opens the thing's own page on the way it is sold that
// the slideshow is of, which for a piece is Acrylic wherever it can be bought so (Dom, 8 Dec: "This button should be
// 'view' and should take the user to the product page with acrylic auto selected"; App.tsx, Product.tsx). The
// window's bar is over the picture's head (src/apps/Store.tsx; styles/apps.css, .storewin[data-show]) with the way
// back, "‹ Own", as it has on a piece's page, and Escape is the way back too: to Catalog, where it was. Its address
// is its own (`?open=artstore&at=show-<id>`: App.tsx), so a reload stays on it. A picture not yet arrived keeps its
// room, and the next is fetched while this one is seen.
//
// Its pictures are the piece's that fill a screen, each once, whichever way it is made: the artwork, which its tile
// showed, and the piece framed, which is a photograph the shape of the window (Dom, 8 Dec: "Full screen should
// include the the full screen museum view of this product and should not duplicate"). The piece on acrylic, which
// is a thing on a plain ground, is not shown here (Dom, 8 Dec, later: "should only be full screen ones (1 and 3
// for Becoming Steve Jobs)"; `showOf`): it is on the piece's page. A piece with nothing but its artwork has the
// one picture, and no arrows. (Should a thing have nothing but pictures on a plain ground, its first is shown
// whole on that ground, and not cut to the window's shape; where that ground is pale, the page is that ground
// with no shade over it and the words are dark, as on a page: `pale`.)

/** The thing's pictures that fill a screen: what its tile shows first, then its own, then those of the other ways it
 * is sold, each once. A thing photographed on a plain ground (the piece on acrylic, in the studio or on white) is
 * not among them: Dom, 8 Dec, "images in catalog > full screen should only be full screen ones (1 and 3 for
 * Becoming Steve Jobs), so don't add the white background studio shots here (and remove all existing ones)".
 * Those are on the piece's own page, at Acrylic. Were every picture of a thing such a one, its first would be
 * kept, so that there is always something to show. */
export const showOf = (product: Product, ways: Product[] = []): Shot[] => {
  const all = [faceOf(product), ...shotsOf(product), ...ways.filter((way) => way.id !== product.id).flatMap((way) => shotsOf(way))].filter((one): one is Shot => !!one)
  const each = all.filter((one, n) => all.findIndex((other) => other.full === one.full) === n)
  const full = each.filter((one) => !one.ground)
  return full.length ? full : each.slice(0, 1)
}

/** Whether a ground a picture is shown whole on is a pale one (white, or near it): `#rrggbb`. */
const paleOf = (ground: string | undefined) => {
  const m = /^#([0-9a-f]{6})$/i.exec(ground ?? '')
  if (!m) return false
  const [r, g, b] = [0, 2, 4].map((n) => parseInt(m[1]!.slice(n, n + 2), 16))
  return (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255 > 0.7
}

export function Slideshow({ product, ways, onView, onClose }: { product: Product; /** Every way the piece is sold, this one among them (shared/rules.ts, `waysOf`). */ ways?: Product[]; /** Opens the thing's own page, on this way of it. */ onView: () => void; onClose: () => void }) {
  const shots = showOf(product, ways)
  const [seen, setSeen] = useState(0)
  const box = useRef<HTMLElement>(null)
  const swipe = useRef<number | null>(null)
  const name = titleOf(product)
  const turn = (by: number) => setSeen((n) => Math.max(0, Math.min(shots.length - 1, n + by)))

  // (the keyboard is the slideshow's as it opens: the arrow keys turn it, and Escape puts it away)
  useEffect(() => {
    box.current?.focus({ preventScroll: true })
  }, [product.id])
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape') (e.preventDefault(), onClose())
      else if (e.key === 'ArrowRight') (e.preventDefault(), turn(1))
      else if (e.key === 'ArrowLeft') (e.preventDefault(), turn(-1))
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [shots.length]) // eslint-disable-line react-hooks/exhaustive-deps
  // (the next picture is fetched while this one is looked at)
  useEffect(() => {
    const next = shots[seen + 1]
    if (next) new Image().src = next.full
  }, [seen]) // eslint-disable-line react-hooks/exhaustive-deps

  const shot = shots[seen]
  const price = priceCents(product)
  const pale = paleOf(shot?.ground)
  return (
    <main
      ref={box}
      className="ui-show"
      data-pale={pale ? '' : undefined}
      style={pale ? { background: shot!.ground } : undefined}
      tabIndex={-1}
      aria-label={`${name}: pictures`}
      onTouchStart={(e) => (swipe.current = e.touches[0]!.clientX)}
      onTouchEnd={(e) => {
        const from = swipe.current
        swipe.current = null
        const moved = from === null ? 0 : e.changedTouches[0]!.clientX - from
        if (Math.abs(moved) > 48) turn(moved < 0 ? 1 : -1)
      }}
    >
      <figure className="ui-show__pic">
        {/* (each picture covers the window: as wide as it, or wider where the window is the wider shape) */}
        {/* (but a thing on a plain ground, which is shown whole, on that ground from edge to edge) */}
        {shot && <img key={shot.full} src={shot.full} srcSet={shot.set} sizes={shot.set && shot.aspect ? (shot.ground ? `min(100vw, calc(100vh * ${shot.aspect.toFixed(3)}))` : `max(100vw, calc(100vh * ${shot.aspect.toFixed(3)}))`) : undefined} alt={shot.alt ?? (shots.length > 1 ? `${name}: picture ${seen + 1} of ${shots.length}` : name)} decoding="async" data-whole={shot.ground ? '' : undefined} style={shot.ground ? { background: shot.ground } : undefined} />}
        {seen > 0 && (
          <button type="button" className="ui-round prev" aria-label="Previous picture" onClick={() => turn(-1)}>
            <Left />
          </button>
        )}
        {seen < shots.length - 1 && (
          <button type="button" className="ui-round next" aria-label="Next picture" onClick={() => turn(1)}>
            <Right />
          </button>
        )}
      </figure>
      <div className="ui-show__foot">
        <div className="ui-show__name">
          <h1>{name}</h1>
          {shots.length > 1 && (
            <p className="ui-show__count" aria-live="polite">
              {seen + 1} of {shots.length}
            </p>
          )}
        </div>
        <div className="ui-own">
          <p className="ui-own__says">
            <b>{price === 0 ? 'Free' : fmtCents(price)}</b>
            <i aria-hidden="true"> · </i>
            <span>{readyOf(product)}</span>
          </p>
          <button type="button" className="ui-btn plain" aria-label={`View ${name}`} onClick={onView}>
            View
          </button>
        </div>
      </div>
    </main>
  )
}
