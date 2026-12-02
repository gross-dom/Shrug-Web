import { useEffect, useRef, useState } from 'react'
import { finishOf, fmtCents, priceCents, type Product } from '../shared/rules'
import { addToCart } from './cart'
import { Left, Right } from './icons'
import { faceOf, shotsOf, wholeSizes, type Shot } from './pictures'
import { titleOf } from './room'
import { readyOf } from './words'

// Own's Catalog, a thing pressed: its pictures as a slideshow, inside Own's window (Dom, 2 Dec: "Changes to Catalog
// within the Art Store. Images on the first page should be full screen within their frame. Clicking on them brings
// up full screen preview images of the product inside the app (slideshow with arrows to navigate), with an own
// button bottom right that adds it to cart in .VIP").
//
// It covers the whole of the window's pages: the thing's own pictures, one at a time, each whole and as large as
// the window allows, with an arrow at each side (and the left and right keys, and a finger's swipe), and under
// them which of how many it is. At the foot, at the left, the thing's name; at the right, its price and how it
// stands, set as a piece's row is ("$150 · Available now"), and Own, the plain white button, which puts THAT thing
// (the tile's own product: a piece made one way) in the cart, and the cart opens in .VIP (cart.ts; what happens
// there is the cart's). The window's bar has the way back, "‹ Own", as it has on a piece's page, and Escape is the
// way back too: to Catalog, where it was. Its address is its own (`?open=artstore&at=show-<id>`: App.tsx), so a
// reload stays on it. A picture not yet arrived keeps its room, and the next is fetched while this one is seen.

/** The thing's pictures: what its tile shows first, then the rest of its own, each once. */
export const showOf = (product: Product): Shot[] => {
  const all = [faceOf(product), ...shotsOf(product)].filter((one): one is Shot => !!one)
  return all.filter((one, n) => all.findIndex((other) => other.full === one.full) === n)
}

export function Slideshow({ product, onClose }: { product: Product; onClose: () => void }) {
  const shots = showOf(product)
  const [seen, setSeen] = useState(0)
  const [added, setAdded] = useState(false)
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
  const own = () => {
    addToCart({ product: product.id, ...(finishOf(product) ? { option: finishOf(product)! } : {}), count: 1 })
    setAdded(true)
  }
  return (
    <main
      ref={box}
      className="ui-show"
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
        {/* (each picture whole, as large as the room allows; its room is kept while it arrives) */}
        {shot && <img key={shot.full} src={shot.full} srcSet={shot.set} sizes={wholeSizes(shot)} alt={shot.alt ?? (shots.length > 1 ? `${name}: picture ${seen + 1} of ${shots.length}` : name)} decoding="async" />}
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
          <button type="button" className="ui-btn plain" aria-label={`Own ${name}${finishOf(product) ? `, ${finishOf(product)}` : ''}`} data-added={added || undefined} onClick={own}>
            Own
          </button>
        </div>
      </div>
    </main>
  )
}
