import { useEffect, useRef, useState } from 'react'
import type { Product } from '../shared/rules'
import { Pause } from './icons'
import { arriving, faceOf, tileSizes } from './pictures'
import { linkTo, ownTab, titleOf } from './room'

// Own's Gallery. It began as one wall with the pieces hung along it in a line (Dom, 1 Dec, late: "Gallery shows
// them as framed art on a wall"), and since 2 Dec it is hung after Apple's own "Photo Wall", the screen saver Dom
// filmed showing Shrug's art (Dom: "Same scrolling functionality, but we should mirror the style that Apple has
// inside Wallpapers/Screensavers called "Photo Wall""). What his videos show, and what is drawn here: the pieces
// hung salon-style in two loose rows, each in a frame of its own, of different sizes, some upright and some lying,
// their tops and feet not on one line, with even air between the frames; the whole wall drifting slowly sideways.
//
// The hang is worked out from the pieces themselves, their order and their shapes (`hang`, below), and is the
// same every time. It is laid out in heights of the wall (a unit is the wall's own height: app.css draws it in
// the wall's container units), so that it fills the wall's height at any size of window. The wall goes up and
// down in groups, one after another along it: a piece large enough to take both rows, or two smaller ones, one
// over the other. Each piece is its artwork, the piece's own file at its own proportions and never cropped, in
// one of three frames given out in turn, as in the videos: a dark red-brown wood moulding straight on the
// picture; black with a wide white mat; pale wood with a mat (app.css, .ui-hung[data-frame]). They are drawn in
// CSS: there is no photograph of a frame to use.
//
// It opens full, as his videos show a wall: the hang begins a frame's air in from the window's left edge and runs
// on past its right one, and ends the same way at the far end (it began with half a window of bare wall before the
// first piece, to stand it in the middle: an empty wall to open on). It is walked along sideways as it was: a
// trackpad's or a wheel's scroll goes along it, it can be dragged, the arrow keys go from piece to piece in the
// order they are seen, and when it comes to rest it settles with a piece in the middle of the window, as far as
// the wall's two ends allow. A press on a piece opens its page. And while nobody touches it, it drifts along by
// itself, a few pixels a second, as the screen saver does: the first wheel, pointer or key stops that for good
// until Gallery is opened again. It does not drift for someone who has asked for less motion, nor while its
// window is not the one in front. Nothing is written on it: each piece is named to assistive tech. Its pictures
// are fetched as they come along the wall (loading="lazy").

/** How long a wheel or a drag has to have stopped before the wall settles. */
const REST = 140
/** How fast the wall drifts by itself, in pixels a second. */
const DRIFT = 9
/** Where the wall last settled, kept for the visit: back from a piece's page it is where it was. */
let wallAt = 0
/** A piece on the wall was pressed: back from its page the wall is where it was, and still (it is the same visit to
 * Gallery, and the wall had been touched). */
let toPiece = false

/** The three frames of the videos, given out in turn: what each is called (app.css draws it), and how deep its
 * moulding and its mat are, in heights of the wall. */
export const FRAMES = [
  { kind: 'wood', frame: 0.016, mat: 0 },
  { kind: 'black', frame: 0.009, mat: 0.05 },
  { kind: 'pale', frame: 0.018, mat: 0.032 },
] as const
export type FrameKind = (typeof FRAMES)[number]['kind']

/** Where one piece hangs, in heights of the wall: its frame's left edge along the wall from where the hang
 * begins, its top from the wall's top, its frame's outer width and height, the frame it is in, and the row it is
 * in (a large piece takes both). */
export interface Hung {
  x: number
  y: number
  w: number
  h: number
  frame: (typeof FRAMES)[number]
  row: 'top' | 'foot' | 'both'
}

/** The air between two frames, along the wall and between the rows. */
const AIR = 0.085
/** The room above the top row and under the foot one, as a share of the wall's height. */
const EDGE = 0.1
/** The groups along the wall, in turn: two pieces one over the other, or one that takes both rows. */
const GROUPS = ['two', 'one', 'two', 'two', 'one'] as const
/** The heights the frames of a large piece are given, in turn (of the wall's). */
const LARGE = [0.6, 0.54, 0.64]
/** …and those of two over one another (the top's, the foot's), in turn. */
const PAIRS = [
  [0.34, 0.27],
  [0.26, 0.35],
  [0.31, 0.3],
  [0.36, 0.25],
]
/** How far a group stands up or down from the middle, in turn: so the tops and the feet are not on one line. */
const LIFT = [0, 0.025, -0.02, 0.012, -0.008]
/** The widest a frame may be, of the wall's height: a lying piece is made smaller to keep to it. */
const WIDEST = 0.72

/** The hang: where each piece of the wall goes, given each piece's proportions (width over height), in order.
 * The same pieces in the same order always hang the same way. `span` is how long the hang is, in heights. */
export function hang(shapes: number[]): { hung: Hung[]; span: number } {
  const hung: Hung[] = []
  /** A frame of this height round a picture of this shape: its outer width and height, kept to the widest. */
  const framed = (shape: number, tall: number, frame: Hung['frame']) => {
    const border = 2 * (frame.frame + frame.mat)
    let art = tall - border
    let wide = art * shape + border
    if (wide > WIDEST) {
      art = (WIDEST - border) / shape
      wide = WIDEST
    }
    return { w: wide, h: art + border }
  }
  let x = 0
  let n = 0
  let group = 0
  while (n < shapes.length) {
    const left = shapes.length - n
    const kind = left === 1 ? 'one' : GROUPS[group % GROUPS.length]!
    const lift = LIFT[group % LIFT.length]!
    if (kind === 'one') {
      const frame = FRAMES[n % FRAMES.length]!
      // (a lying piece takes both rows' height less a quarter: it is wide enough as it is)
      const size = framed(shapes[n]!, LARGE[group % LARGE.length]! * (shapes[n]! > 1.2 ? 0.75 : 1), frame)
      hung.push({ x, y: 0.5 - size.h / 2 + lift, w: size.w, h: size.h, frame, row: 'both' })
      x += size.w + AIR
      n += 1
    } else {
      const [high, low] = PAIRS[group % PAIRS.length]!
      const topFrame = FRAMES[n % FRAMES.length]!
      const footFrame = FRAMES[(n + 1) % FRAMES.length]!
      const top = framed(shapes[n]!, high!, topFrame)
      const foot = framed(shapes[n + 1]!, low!, footFrame)
      // (the two stand with even air between them, the pair about the middle of the wall, lifted or lowered a
      // little; the narrower is set in from the wider's side, by turns in its middle, at its left and at its right)
      const both = top.h + AIR + foot.h
      const from = Math.max(EDGE, Math.min(1 - EDGE - both, 0.5 - both / 2 + lift))
      const wide = Math.max(top.w, foot.w)
      const inset = (w: number) => (wide - w) * [0.5, 0, 1][group % 3]!
      hung.push({ x: x + inset(top.w), y: from, w: top.w, h: top.h, frame: topFrame, row: 'top' })
      hung.push({ x: x + inset(foot.w), y: from + top.h + AIR, w: foot.w, h: foot.h, frame: footFrame, row: 'foot' })
      x += wide + AIR
      n += 2
    }
    group += 1
  }
  // (nothing goes past the wall's edges: a group that would is drawn back within them)
  for (const one of hung) one.y = Math.max(EDGE * 0.6, Math.min(1 - EDGE * 0.6 - one.h, one.y))
  return { hung, span: Math.max(0, x - AIR) }
}

export function Wall({ products, open }: { products: Product[]; open: (id: string) => void }) {
  const wall = useRef<HTMLOListElement>(null)
  /** The piece in the middle of the window: the one the keyboard is given when it comes to the wall. */
  const [at, setAt] = useState(() => wallAt)
  const shots = products.map((product) => faceOf(product))
  const { hung, span } = hang(shots.map((shot) => shot?.aspect ?? 0.8))
  /** The wall before the first frame and after the last, in heights: the air there is between two frames. */
  const lead = AIR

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
  /** Brings a piece to the middle of the window (as near it as the wall's ends allow: the browser keeps the scroll within them). */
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

    // ---- The drift: the wall goes along by itself until it is touched (Apple's Photo Wall does)
    let drifting = !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !toPiece
    toPiece = false
    let frame = 0
    let last = 0
    let along = row.scrollLeft
    /** Whether the window this wall is in is the one in front on the desk (and the page is seen at all). */
    const inFront = () => {
      if (document.visibilityState !== 'visible') return false
      try {
        const win = window.frameElement?.closest('.wf')
        return !win || win.hasAttribute('data-active')
      } catch {
        return true
      }
    }
    const step = (now: number) => {
      if (!drifting) return
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      // (moved by anything else, the keyboard coming to a piece, a scroll of the page's own, it has been touched)
      if (Math.abs(row.scrollLeft - along) > 2) return stop()
      if (inFront()) {
        along = Math.min(row.scrollWidth - row.clientWidth, along + DRIFT * dt)
        row.scrollLeft = along
        if (along >= row.scrollWidth - row.clientWidth - 0.5) return stop()
      } else along = row.scrollLeft
      frame = requestAnimationFrame(step)
    }
    const stop = () => {
      if (!drifting) return
      drifting = false
      cancelAnimationFrame(frame)
      delete row.dataset.drifting
    }
    if (drifting) {
      row.dataset.drifting = ''
      frame = requestAnimationFrame(step)
    }

    // A wheel's or a trackpad's scroll, up and down or across, goes along the wall
    const wheel = (e: WheelEvent) => {
      stop()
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
      stop()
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
    // A finger's swipe (a touch screen) is the browser's own scroll: it settles when it stops. (The wall's own
    // drift is not a scroll to settle after)
    const scrolled = () => {
      if (!from && !drifting) settle()
    }
    const touched = () => stop()
    row.addEventListener('wheel', wheel, { passive: false })
    row.addEventListener('pointerdown', down)
    row.addEventListener('pointermove', move)
    row.addEventListener('pointerup', up)
    row.addEventListener('pointercancel', up)
    row.addEventListener('click', click, true)
    row.addEventListener('scroll', scrolled, { passive: true })
    row.addEventListener('touchstart', touched, { passive: true })
    window.addEventListener('keydown', touched, true)
    return () => {
      stop()
      clearTimeout(timer)
      row.removeEventListener('wheel', wheel)
      row.removeEventListener('pointerdown', down)
      row.removeEventListener('pointermove', move)
      row.removeEventListener('pointerup', up)
      row.removeEventListener('pointercancel', up)
      row.removeEventListener('click', click, true)
      row.removeEventListener('scroll', scrolled)
      row.removeEventListener('touchstart', touched)
      window.removeEventListener('keydown', touched, true)
    }
  }, [])

  // The arrow keys go from piece to piece, in the order they are seen, and Home and End to the ends of the wall;
  // the keyboard goes with them
  const keys = (e: React.KeyboardEvent<HTMLOListElement>) => {
    const row = wall.current
    if (!row || e.metaKey || e.ctrlKey || e.altKey) return
    const now = Math.max(0, [...row.children].findIndex((li) => li.contains(document.activeElement)))
    const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? now + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? now - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? row.children.length - 1 : null
    if (to === null) return
    e.preventDefault()
    const n = Math.max(0, Math.min(row.children.length - 1, to))
    bring(row, n)
    row.children[n]?.querySelector<HTMLElement>('a')?.focus({ preventScroll: true })
  }

  /** A length of the wall, in heights, as CSS draws it: the wall's container units. */
  const u = (n: number) => `${(n * 100).toFixed(3)}cqh`
  return (
    <main className="ui-wall">
      <h1 className="sr">Own: Gallery</h1>
      {/* (one stop for the keyboard: the piece in the middle of the window, and the arrow keys along the wall) */}
      <ol ref={wall} className="ui-wall__row" aria-label="The pieces, hung on a wall" style={{ ['--span' as string]: u(lead + span + lead) }} onKeyDown={keys} onFocus={(e) => wall.current && bring(wall.current, [...wall.current.children].findIndex((li) => li.contains(e.target)))}>
        {products.map((product, n) => {
          const shot = shots[n]
          const one = hung[n]!
          return (
            <li key={product.id} className="ui-hung" data-frame={one.frame.kind} data-row={one.row} style={{ left: u(lead + one.x), top: u(one.y), width: u(one.w), height: u(one.h), ['--f' as string]: u(one.frame.frame), ['--m' as string]: u(one.frame.mat) }}>
              <a href={linkTo({ view: 'product', id: product.id })} aria-label={titleOf(product)} tabIndex={n === Math.min(at, products.length - 1) ? 0 : -1} draggable={false} onClick={(e) => ownTab(e) || (e.preventDefault(), (toPiece = true), open(product.id))}>
                <span className="ui-hung__frame">
                  <span className="ui-hung__mat">{shot ? <img {...arriving} src={shot.full} srcSet={shot.set} sizes={tileSizes(shot)} alt="" decoding="async" loading="lazy" draggable={false} /> : <span className="ui-hung__none" />}</span>
                </span>
              </a>
            </li>
          )
        })}
      </ol>
    </main>
  )
}

/** How fast the wall goes by while Gallery plays, in heights of the wall a second: a tall frame crosses a laptop's
 * screen in about half a minute. */
const PLAYS = 0.035
/** How long the pointer is to have been still before the play's one button, and the pointer, fade away. */
const QUIET = 2500

/** Gallery, playing (Dom, 9 Dec: "Play button in gallery should play the gallery (the screen we're looking at) full
 * screen, rather than the full screen images"). The play button in Own's bar on Gallery (src/apps/Store.tsx) gives the
 * frame these pages are in the whole screen and brings this: the same wall, hung the same way (`hang`), filling the
 * screen's height, going by on its own, slowly and evenly, from where it was in the window; after the last piece it
 * comes round to the first again with the same air between them, so it goes on for as long as it is left. Nothing
 * on it is pressed: it is to be looked at. One round button, the play's other face (Pause), at the foot's right, puts
 * it away, and so does Escape (or leaving full screen any other way: the desk's window): back to Gallery in its
 * window, still, with the piece that was in the middle of the screen in the middle of the window. While the pointer
 * is still, the button and the pointer fade away. It goes by for someone who has asked for less motion too: going
 * by is what they asked for when they pressed play. */
export function PlayingWall({ products, onStop }: { products: Product[]; onStop: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLOListElement>(null)
  const shots = products.map((product) => faceOf(product))
  const { hung, span } = hang(shots.map((shot) => shot?.aspect ?? 0.8))
  /** One round of the wall, in heights: the hang, and the air between its last piece and its first come round again. */
  const round = AIR + span + AIR
  /** How many times the hang is drawn along the track: enough that the screen is never past its end. */
  const [rounds, setRounds] = useState(2)
  const [still, setStill] = useState(false)
  /** How far along the wall the screen's left edge is, in heights. */
  const along = useRef(0)

  // The screen's width, in heights, decides how many rounds the track needs
  useEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => setRounds(Math.max(2, 1 + Math.ceil(el.clientWidth / Math.max(1, el.clientHeight) / Math.max(0.1, round))))
    fit()
    const seen = new ResizeObserver(fit)
    seen.observe(el)
    return () => seen.disconnect()
  }, [round])

  // It goes by: the track is moved, never laid out again (a transform, in the wall's own units), so the motion is
  // the screen's own frame rate whatever its size
  useEffect(() => {
    const el = box.current
    const line = track.current
    if (!el || !line || !hung.length) return
    /** The screen's width, in heights, as last seen (put away, the wall has left the page and has none). */
    let wide = el.clientWidth / Math.max(1, el.clientHeight)
    // (it begins where the window was: the piece in the middle of the window in the middle of the screen)
    const from = hung[Math.min(wallAt, hung.length - 1)]!
    along.current = Math.max(0, Math.min(round, AIR + from.x + from.w / 2 - wide / 2))
    let last = 0
    let frame = 0
    const step = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      if (el.clientHeight) wide = el.clientWidth / el.clientHeight
      along.current += PLAYS * dt
      if (along.current >= round) along.current -= round
      line.style.transform = `translate3d(${(-along.current * 100).toFixed(4)}cqh, 0, 0)`
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      // (put away: back in the window, the wall is where the play was, and still)
      const mid = (along.current + wide / 2 - AIR + round) % round
      let best = 0
      let far = Infinity
      hung.forEach((one, n) => {
        const off = Math.abs(one.x + one.w / 2 - mid)
        if (off < far) (far = off), (best = n)
      })
      wallAt = best
      toPiece = true
    }
  }, [products.length]) // eslint-disable-line react-hooks/exhaustive-deps

  // Escape puts it away (in full screen the browser takes Escape itself, and the desk's window hears full screen left)
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') (e.preventDefault(), onStop())
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [onStop])
  // (the button and the pointer fade while nothing moves)
  useEffect(() => {
    if (still) return
    const quiet = setTimeout(() => setStill(true), QUIET)
    return () => clearTimeout(quiet)
  }, [still])

  const u = (n: number) => `${(n * 100).toFixed(3)}cqh`
  return (
    <main className="ui-wall" data-playing="" data-still={still || undefined} onPointerMove={() => still && setStill(false)}>
      <h1 className="sr">Own: Gallery, playing</h1>
      <div ref={box} className="ui-wall__row" tabIndex={-1}>
        <ol ref={track} className="ui-wall__track" aria-label="The pieces, hung on a wall">
          {Array.from({ length: rounds }, (_, k) =>
            products.map((product, n) => {
              const shot = shots[n]
              const one = hung[n]!
              return (
                <li key={`${k}:${product.id}`} className="ui-hung" data-frame={one.frame.kind} data-row={one.row} aria-hidden={k > 0 || undefined} style={{ left: u(k * round + AIR + one.x), top: u(one.y), width: u(one.w), height: u(one.h), ['--f' as string]: u(one.frame.frame), ['--m' as string]: u(one.frame.mat) }}>
                  <span className="ui-hung__frame" role="img" aria-label={titleOf(product)}>
                    {/* (decoding="sync": a piece comes along the wall with its picture in its frame. Left to be decoded
                        when there was time, a picture not yet shown at this size was drawn a moment after its frame, and a
                        frame with no mat came into view as a bare brown board) */}
                    <span className="ui-hung__mat">{shot ? <img src={shot.full} srcSet={shot.set} sizes={tileSizes(shot)} alt="" decoding="sync" draggable={false} /> : <span className="ui-hung__none" />}</span>
                  </span>
                </li>
              )
            }),
          )}
        </ol>
      </div>
      <button type="button" className="ui-round ui-wall__stop" aria-label="Pause" onClick={onStop}>
        <Pause />
      </button>
    </main>
  )
}
