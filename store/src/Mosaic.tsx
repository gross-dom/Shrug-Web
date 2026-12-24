import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { DESK } from './desk'

// Own's Cinematic, laid out here and not by the browser's rows (Dom, 9 Dec: "The zoom in/out on cinematic needs to be
// more fluid, and should start with the images being full width (whatever zoom that requires)").
//
// Until 9 Dec its rows were the browser's own: tiles wrapped in a flex row, sized from `--per`. Every step of the
// zoom laid the whole page out again, and a piece that went from one row to the next jumped there. Now each piece's
// place is worked out here (`lay`, below), and the pieces are moved to it: each tile is where it was a frame ago and
// eases toward where it is to be, so the zoom glides however fast the slider is pulled, a piece going from one row to
// the next is seen to travel, and nothing is laid out but the tiles themselves (a tile is placed by a transform, and
// sized). While it moves, the piece in the middle of the window stays in the middle of it: the zoom is about what is
// being looked at, as a Mac's Photos zooms.
//
// The rows are as they were: the pieces in their order, each at its own shape, those of a row one height and the row
// the window's width, `per` pieces to a row as the pieces fall (a row's shapes come to about `per` of the shelf's
// middling one). At one to a row (all the way in) each piece is the full width of the window; it opens at three
// (desk.ts, CINEMA: Dom's picture of 9 Dec, "Own should open like this, rather than being fully zoomed in"). The
// last row is not blown up past half as large again as a row of its zoom would be, as before.
//
// A pinch on a trackpad, or the wheel with Control held, zooms too: it moves the slider in the window's bar, which is
// the desk's (`Desk.zoomBy`), and the slider moves this.

/** The air between two pieces, along a row and between rows. */
const GAP = 20
/** How quickly a tile comes to where it is to be: a little more than half the way in each tenth of a second. */
const EASE = 0.085

export interface Place {
  x: number
  y: number
  w: number
  h: number
}

/** Where each piece goes, given each one's shape (its width over its height), how many are to stand on a row (not a
 * whole number), and how wide the window is; and how tall that comes to. */
export function lay(shapes: number[], per: number, wide: number): { at: Place[]; tall: number } {
  const at: Place[] = []
  if (!shapes.length || wide <= 0) return { at, tall: 0 }
  const mean = shapes.reduce((a, b) => a + b, 0) / shapes.length
  /** The shapes a row is to come to. */
  const aim = per * mean
  /** The most a row may hold: one at one to a row, so that each piece is then the window's full width. */
  const most = Math.max(1, Math.ceil(per - 1e-6))
  /** How tall a row of this zoom is, for the last row's sake. */
  const usual = (wide - (per - 1) * GAP) / aim
  let y = 0
  let n = 0
  while (n < shapes.length) {
    // (a row takes pieces while another brings it nearer the shapes it aims at, and it has room)
    let sum = shapes[n]!
    let end = n + 1
    while (end < shapes.length && end - n < most && Math.abs(sum + shapes[end]! - aim) < Math.abs(sum - aim)) sum += shapes[end++]!
    const count = end - n
    const fit = (wide - (count - 1) * GAP) / sum
    const last = end === shapes.length
    const h = last && most > 1 ? Math.min(fit, usual * 1.5) : fit
    let x = 0
    for (let k = n; k < end; k++) {
      const w = shapes[k]! * h
      at.push({ x, y, w, h })
      x += w + GAP
    }
    y += h + GAP
    n = end
  }
  return { at, tall: Math.max(0, y - GAP) }
}

/** Own's Cinematic: its pieces at the zoom of the window's bar (`per`), each drawn by `tile`. */
export function Mosaic({ ids, shapes, per, tile }: { ids: string[]; shapes: number[]; per: number; tile: (n: number) => ReactNode }) {
  const list = useRef<HTMLOListElement>(null)
  /** Where each tile is drawn now, by the piece's id. */
  const now = useRef(new Map<string, Place>())
  const goal = useRef<{ at: Place[]; tall: number }>({ at: [], tall: 0 })
  const shown = useRef(0)
  const frame = useRef(0)
  const wide = useRef(0)
  const perNow = useRef(per)
  perNow.current = per

  /** Draws every tile where it is now, and the list as tall as they come to. */
  const draw = () => {
    const ol = list.current
    if (!ol) return
    ;[...ol.children].forEach((li, n) => {
      const at = now.current.get(ids[n]!)
      if (!at) return
      const el = li as HTMLElement
      el.style.transform = `translate3d(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px, 0)`
      el.style.width = `${at.w.toFixed(2)}px`
      el.style.height = `${at.h.toFixed(2)}px`
    })
    ol.style.height = `${shown.current.toFixed(1)}px`
  }

  /** The piece in the middle of what is seen, and where in it the middle falls: kept there while the zoom moves. */
  const anchor = (scroller: HTMLElement) => {
    const ol = list.current!
    const top = ol.offsetTop
    const mid = scroller.scrollTop + scroller.clientHeight / 2 - top
    const midX = ol.clientWidth / 2
    let best: { id: string; fy: number } | null = null
    let far = Infinity
    ids.forEach((id) => {
      const at = now.current.get(id)
      if (!at) return
      const dy = mid < at.y ? at.y - mid : mid > at.y + at.h ? mid - at.y - at.h : 0
      const dx = midX < at.x ? at.x - midX : midX > at.x + at.w ? midX - at.x - at.w : 0
      const off = dy * 4 + dx
      if (off < far) (far = off), (best = { id, fy: (mid - at.y) / at.h })
    })
    return best as { id: string; fy: number } | null
  }

  /** Where it is all to be, at this zoom and this width: the tiles go there, easing from where they are. `keep`:
   * the piece in the middle of what is seen stays there meanwhile, as it does while the zoom moves; without it the
   * window stays scrolled to where it is, and the pieces come to their places under it. */
  const aim = (at: number, glide: boolean, keep = true) => {
    const ol = list.current
    if (!ol) return
    wide.current = ol.clientWidth
    goal.current = lay(shapes, at, wide.current)
    const scroller = ol.closest<HTMLElement>('.ui-display')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!glide || calm || !now.current.size) {
      // (first drawn, or for someone who has asked for less motion: where it is to be, at once, about the same piece)
      const held = keep && scroller && now.current.size ? anchor(scroller) : null
      ids.forEach((id, n) => now.current.set(id, { ...goal.current.at[n]! }))
      shown.current = goal.current.tall
      draw()
      if (held && scroller) hold(scroller, held)
      return
    }
    if (frame.current) return
    const held = keep && scroller ? anchor(scroller) : null
    let last = 0
    const step = (t: number) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60
      last = t
      const k = 1 - Math.exp(-dt / EASE)
      let moving = false
      ids.forEach((id, n) => {
        const to = goal.current.at[n]
        if (!to) return
        const at = now.current.get(id) ?? { ...to }
        const next = { x: at.x + (to.x - at.x) * k, y: at.y + (to.y - at.y) * k, w: at.w + (to.w - at.w) * k, h: at.h + (to.h - at.h) * k }
        if (Math.abs(to.x - next.x) + Math.abs(to.y - next.y) + Math.abs(to.w - next.w) + Math.abs(to.h - next.h) < 0.4) Object.assign(next, to)
        else moving = true
        now.current.set(id, next)
      })
      shown.current += (goal.current.tall - shown.current) * k
      if (Math.abs(goal.current.tall - shown.current) < 0.5) shown.current = goal.current.tall
      else moving = true
      draw()
      if (held && scroller) hold(scroller, held)
      if (moving) frame.current = requestAnimationFrame(step)
      else {
        frame.current = 0
        delete list.current?.dataset.zooming
      }
    }
    list.current.dataset.zooming = ''
    frame.current = requestAnimationFrame(step)
  }

  /** Keeps the piece that was in the middle of what is seen there. */
  const hold = (scroller: HTMLElement, held: { id: string; fy: number }) => {
    const at = now.current.get(held.id)
    const ol = list.current
    if (!at || !ol) return
    const top = ol.offsetTop + at.y + held.fy * at.h - scroller.clientHeight / 2
    scroller.scrollTop = Math.max(0, top)
  }

  // At every change of the zoom, or of what is on the shelf, the tiles go where they are to be
  const shelf = ids.join(' ')
  const was = useRef(shelf)
  useLayoutEffect(() => {
    const moved = was.current !== shelf
    was.current = shelf
    // (the zoom is moving: a glide that is already under way goes on toward the new places)
    if (frame.current) {
      const ol = list.current
      if (ol) goal.current = lay(shapes, per, ol.clientWidth)
      return
    }
    // (the zoom keeps the piece in the middle of the window in the middle of it. The shelf in another order does
    // not: a piece put first for whoever is looking, shared/views.ts, would carry the window down with the piece
    // it pushed along, and what was put first would be out of sight above it)
    aim(per, now.current.size > 0, !moved)
  }, [per, shelf]) // eslint-disable-line react-hooks/exhaustive-deps

  // The window resized: laid out again at its new width, at once, about the same piece
  useLayoutEffect(() => {
    const ol = list.current
    if (!ol) return
    const seen = new ResizeObserver(() => {
      if (ol.clientWidth !== wide.current) {
        cancelAnimationFrame(frame.current)
        frame.current = 0
        aim(perNow.current, false)
      }
    })
    seen.observe(ol)
    return () => {
      seen.disconnect()
      cancelAnimationFrame(frame.current)
      frame.current = 0
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // A pinch, or the wheel with Control held, moves the zoom in the window's bar (a pinch on a Mac's trackpad comes
  // as such a wheel; Safari's as a gesture of its own)
  useLayoutEffect(() => {
    const scroller = list.current?.closest<HTMLElement>('.ui-display')
    if (!scroller || !DESK?.zoomBy) return
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      DESK!.zoomBy!(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.006))
    }
    let scale = 1
    const start = (e: Event) => (e.preventDefault(), (scale = 1))
    const change = (e: Event) => {
      e.preventDefault()
      const to = (e as Event & { scale: number }).scale
      DESK!.zoomBy!(Math.log(to / scale) / Math.log(8))
      scale = to
    }
    scroller.addEventListener('wheel', wheel, { passive: false })
    scroller.addEventListener('gesturestart', start)
    scroller.addEventListener('gesturechange', change)
    return () => {
      scroller.removeEventListener('wheel', wheel)
      scroller.removeEventListener('gesturestart', start)
      scroller.removeEventListener('gesturechange', change)
    }
  }, [])

  return (
    <ol ref={list} className="ui-shop art bare ui-mosaic">
      {ids.map((id, n) => (
        <li key={id} className="is-art" style={{ ['--a' as string]: shapes[n]!.toFixed(3) }}>
          {tile(n)}
        </li>
      ))}
    </ol>
  )
}
