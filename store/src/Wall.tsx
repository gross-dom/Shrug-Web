import { useEffect, useRef, useState } from 'react'
import type { Product } from '../shared/rules'
import { faceOf, tileSizes } from './pictures'
import { linkTo, ownTab, titleOf } from './room'

// Own's Gallery (Dom, 1 Dec, late: "Gallery shows them as framed art on a wall"). One wall, seen straight on,
// with the pieces hung along it in a line at eye level, each in a frame, lit from above, with room between them.
// It is walked along sideways: a trackpad's or a wheel's scroll goes along it, it can be dragged, the arrow keys
// go from piece to piece, and when it comes to rest it settles with a piece in the middle of the window.
//
// Each piece is its artwork, the piece's own file at its own proportions and never cropped, in a frame drawn
// here (app.css, .ui-hung): a thin dark wood moulding, a white mat, and a soft shadow thrown on the wall. So
// every piece hangs alike; the framed photographs some pieces have are their Museum stop's, on their own page,
// and are not on the wall. Nothing is written on it: each is named to assistive tech, and pressing one opens
// its page. Nothing moves by itself, and nothing is drawn in perspective: it is a wall, as a good gallery's site
// shows one. Its pictures are fetched as they come along the wall (loading="lazy").

/** How long a wheel or a drag has to have stopped before the wall settles. */
const REST = 140
/** Where the wall last settled, kept for the visit: back from a piece's page it is where it was. */
let wallAt = 0

export function Wall({ products, open }: { products: Product[]; open: (id: string) => void }) {
  const wall = useRef<HTMLOListElement>(null)
  /** The piece in the middle of the window: the one the keyboard is given when it comes to the wall. */
  const [at, setAt] = useState(() => wallAt)

  /** The piece nearest the middle of the window, by its place along the wall. */
  const nearest = (row: HTMLElement): number => {
    const mid = row.scrollLeft + row.clientWidth / 2
    let best = 0
    let far = Infinity
    ;[...row.children].forEach((li, n) => {
      const it = li as HTMLElement
      const off = Math.abs(it.offsetLeft + it.offsetWidth / 2 - mid)
      if (off < far) (far = off), (best = n)
    })
    return best
  }
  /** Brings a piece to the middle of the window. */
  const bring = (row: HTMLElement, n: number, smooth = true) => {
    const li = row.children[n] as HTMLElement | undefined
    if (!li) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const left = li.offsetLeft + li.offsetWidth / 2 - row.clientWidth / 2
    // (it glides to a piece near by; to one far along the wall, Home and End, it is there at once, as a Mac's list goes to its ends)
    const near = Math.abs(left - row.scrollLeft) <= row.clientWidth * 1.5
    row.scrollTo({ left, behavior: smooth && near && !calm ? 'smooth' : 'auto' })
    wallAt = n
    setAt(n)
    row.dataset.at = String(n)
  }

  useEffect(() => {
    const row = wall.current
    if (!row) return
    bring(row, Math.min(wallAt, row.children.length - 1), false)
    let timer: ReturnType<typeof setTimeout> | undefined
    const settle = () => {
      clearTimeout(timer)
      timer = setTimeout(() => bring(row, nearest(row)), REST)
    }
    // A wheel's or a trackpad's scroll, up and down or across, goes along the wall
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey) return
      const by = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      if (!by) return
      e.preventDefault()
      row.scrollLeft += e.deltaMode === 1 ? by * 32 : by
      settle()
    }
    // Dragged with a mouse: the wall follows the hand, and a drag is not taken for a press on a piece
    let from: { x: number; left: number; id: number } | null = null
    let dragged = false
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      from = { x: e.clientX, left: row.scrollLeft, id: e.pointerId }
      dragged = false
    }
    const move = (e: PointerEvent) => {
      if (!from || e.pointerId !== from.id) return
      const by = e.clientX - from.x
      if (!dragged && Math.abs(by) < 6) return
      if (!dragged) {
        dragged = true
        row.setPointerCapture(from.id)
        row.dataset.dragging = ''
      }
      row.scrollLeft = from.left - by
    }
    const up = () => {
      if (!from) return
      from = null
      delete row.dataset.dragging
      if (dragged) settle()
    }
    const click = (e: MouseEvent) => {
      if (dragged) {
        e.preventDefault()
        e.stopPropagation()
        dragged = false
      }
    }
    // A finger's swipe (a touch screen) is the browser's own scroll: it settles when it stops
    const scrolled = () => {
      if (!from) settle()
    }
    row.addEventListener('wheel', wheel, { passive: false })
    row.addEventListener('pointerdown', down)
    row.addEventListener('pointermove', move)
    row.addEventListener('pointerup', up)
    row.addEventListener('pointercancel', up)
    row.addEventListener('click', click, true)
    row.addEventListener('scroll', scrolled, { passive: true })
    return () => {
      clearTimeout(timer)
      row.removeEventListener('wheel', wheel)
      row.removeEventListener('pointerdown', down)
      row.removeEventListener('pointermove', move)
      row.removeEventListener('pointerup', up)
      row.removeEventListener('pointercancel', up)
      row.removeEventListener('click', click, true)
      row.removeEventListener('scroll', scrolled)
    }
  }, [])

  // The arrow keys go from piece to piece, and Home and End to the ends of the wall; the keyboard goes with them
  const keys = (e: React.KeyboardEvent<HTMLOListElement>) => {
    const row = wall.current
    if (!row || e.metaKey || e.ctrlKey || e.altKey) return
    const now = Math.max(0, [...row.children].findIndex((li) => li.contains(document.activeElement)))
    const to = e.key === 'ArrowRight' ? now + 1 : e.key === 'ArrowLeft' ? now - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? row.children.length - 1 : null
    if (to === null) return
    e.preventDefault()
    const n = Math.max(0, Math.min(row.children.length - 1, to))
    bring(row, n)
    row.children[n]?.querySelector<HTMLElement>('a')?.focus({ preventScroll: true })
  }

  return (
    <main className="ui-wall">
      <h1 className="sr">Own: Gallery</h1>
      {/* (one stop for the keyboard: the piece in the middle of the window, and the arrow keys along the wall) */}
      <ol ref={wall} className="ui-wall__row" aria-label="The pieces, hung along a wall" onKeyDown={keys} onFocus={(e) => wall.current && bring(wall.current, [...wall.current.children].findIndex((li) => li.contains(e.target)))}>
        {products.map((product, n) => {
          const shot = faceOf(product)
          return (
            <li key={product.id} className="ui-hung" style={shot?.aspect ? { ['--a' as string]: shot.aspect.toFixed(3) } : undefined}>
              <a href={linkTo({ view: 'product', id: product.id })} aria-label={titleOf(product)} tabIndex={n === Math.min(at, products.length - 1) ? 0 : -1} draggable={false} onClick={(e) => ownTab(e) || (e.preventDefault(), open(product.id))}>
                <span className="ui-hung__frame">
                  <span className="ui-hung__mat">{shot ? <img src={shot.full} srcSet={shot.set} sizes={tileSizes(shot)} alt="" decoding="async" loading="lazy" draggable={false} /> : <span className="ui-hung__none" />}</span>
                </span>
              </a>
            </li>
          )
        })}
      </ol>
    </main>
  )
}
