import { useRef } from 'react'
import { caughtBy, nearestTo } from '../shared/slide'

// The slider on a piece's page in Own (Dom, 1 Dec, evening: "drag the bar like a volume slider… the price goes
// above the slider when it 'locks' onto a price point"). It is drawn and behaves as a Mac's volume slider
// does: a thin track, filled behind a round thumb, which is dragged; a press anywhere on it takes the thumb
// there. Under it are the words for its stops, each where its stop stands (shared/slide.ts): VIP at the left
// end, where it starts, then the ways the piece is sold. Dragged near a stop the thumb is caught by it, and
// while it is on one that has a price the price stands over the thumb; let go between two it settles on the
// nearer. The arrow keys step it from stop to stop, and Home and End take it to its ends. To a screen reader
// it is a slider whose value is said in words ("Acrylic, $150").
//
// It keeps nothing itself: where it is belongs to the page it is on (Product.tsx), which shows the pictures of
// the stop it is on and sells the way that stop is.
//
// Since 2 Dec it also counts copies on a book's page (Dom: "The slider that we have inside ArtStore to choose the
// type of art piece can function as a quantity slider within the books app"): a stop for each count, one to twenty.
// So a stop can say something else over the thumb than its price (`over`: "3 · $125"), a word of its own under the
// track (`word`: "1", "Enterprise"), or nothing there at all and no bead (`quiet`: most counts have neither). Page Up
// and Page Down step it five stops at a time.

/** How near a stop the thumb is caught by it, in pixels along the track. */
const CATCH = 14
/** How wide the thumb is (app.css, .ui-slide: --thumb). It stays inside the track, as a Mac's does: its
 * middle travels from half its width in from one end to half its width in from the other. */
const THUMB = 22

export interface SlideStop {
  /** What it is called under the track: VIP, Acrylic, Museum. */
  label: string
  /** Where it stands along the track, from 0 to 1. */
  at: number
  /** What is paid there, as it is said over the thumb ("$150"); nothing, for a stop with nothing to buy. */
  price: string
  /** What is said over the thumb on it, where it is not the price ("3 · $125", "Enterprise"). */
  over?: string
  /** Its word under the track, where it is not its label ("1" for "1 copy"). */
  word?: string
  /** It has no word under the track and no bead on it: the thumb still stops there. */
  quiet?: boolean
}

/** Where the thumb is: on a stop (`stop`, counted from 0), or between two (`at`, from 0 to 1 along the track);
 * and whether it is being dragged. */
export interface Slid {
  stop: number | null
  at: number
  held: boolean
}

export function Slide({ name, stops, slid, onSlide }: { /** What it is called to a screen reader. */ name: string; stops: SlideStop[]; slid: Slid; onSlide: (next: Slid) => void }) {
  const run = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  const places = stops.map((stop) => stop.at)
  const on = slid.stop !== null && slid.stop < stops.length ? slid.stop : null
  const at = on !== null ? places[on]! : slid.at
  /** Where a pointer at `x` puts the thumb: on the stop that catches it, or where it is. */
  const read = (x: number): { stop: number | null; at: number } => {
    const box = run.current?.getBoundingClientRect()
    const room = box ? box.width - THUMB : 0
    if (!box || room <= 0) return { stop: on, at }
    const raw = Math.min(1, Math.max(0, (x - box.left - THUMB / 2) / room))
    const caught = caughtBy(raw, places, CATCH / room)
    return caught < 0 ? { stop: null, at: raw } : { stop: caught, at: places[caught]! }
  }
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    // (the drag is this slider's from here to wherever the pointer is let go, on it or off it; and the keys
    // are its own after a press, as they are a slider's anywhere)
    e.currentTarget.setPointerCapture(e.pointerId)
    e.preventDefault()
    // (a finger has no keys to follow it with, and a thumb it has touched is not ringed as the keyboard's is)
    if (e.pointerType !== 'touch') thumb.current?.focus({ preventScroll: true })
    onSlide({ ...read(e.clientX), held: true })
  }
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (slid.held) onSlide({ ...read(e.clientX), held: true })
  }
  /** Let go: on a stop it stays there; between two it settles on the nearer. */
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!slid.held) return
    const now = read(e.clientX)
    const stop = now.stop ?? nearestTo(now.at, places)
    onSlide({ stop, at: places[stop]!, held: false })
  }
  const keys = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const from = on ?? nearestTo(at, places)
    const to = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? from + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? from - 1 : e.key === 'PageUp' ? from + 5 : e.key === 'PageDown' ? from - 5 : e.key === 'Home' ? 0 : e.key === 'End' ? stops.length - 1 : null
    if (to === null) return
    // (the page's own arrow keys turn its pictures: on the slider they are the slider's)
    e.preventDefault()
    e.stopPropagation()
    const stop = Math.min(stops.length - 1, Math.max(0, to))
    onSlide({ stop, at: places[stop]!, held: false })
  }
  const price = on !== null ? stops[on]!.price : ''
  /** What stands over the thumb: the stop's own words for it, or its price. */
  const over = on !== null ? (stops[on]!.over ?? price) : ''
  // (between two stops it is said to be between them: nothing is chosen there)
  const between = () => {
    const after = places.findIndex((place) => place > at)
    return after > 0 ? `Between ${stops[after - 1]!.label} and ${stops[after]!.label}` : (stops[nearestTo(at, places)]?.label ?? '')
  }
  return (
    <div className="ui-slide" data-held={slid.held || undefined} data-on={on !== null ? stops[on]!.label : undefined} style={{ ['--at' as string]: at.toFixed(4) }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div ref={run} className="ui-slide__run">
        {/* The price, over the thumb, while it is on a stop that has one. (It is in the slider's own value for
            a screen reader, which is told it once.) */}
        {over && (
          <span className="ui-slide__over" aria-hidden="true">
            <b key={on} className="ui-slide__price">
              {over}
            </b>
          </span>
        )}
        <span className="ui-slide__track" aria-hidden="true">
          <span className="ui-slide__fill" />
          {/* (a bead for each stop, where the thumb will catch: the ones it has reached are lit as the fill is) */}
          {stops.map((stop) =>
            stop.quiet ? null : <i key={stop.label} className={stop.at <= at ? 'in' : undefined} style={{ ['--p' as string]: stop.at.toFixed(4) }} />,
          )}
        </span>
        <span
          ref={thumb}
          className="ui-slide__thumb"
          role="slider"
          tabIndex={0}
          aria-label={name}
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={stops.length - 1}
          aria-valuenow={on ?? nearestTo(at, places)}
          aria-valuetext={on !== null ? [stops[on]!.label, price].filter(Boolean).join(', ') : between()}
          onKeyDown={keys}
        />
      </div>
      <div className="ui-slide__words">
        {stops.map((stop, n) =>
          stop.quiet ? null : (
            <span key={stop.label} className={n === on ? 'on' : undefined} style={{ ['--p' as string]: stop.at.toFixed(4) }}>
              {stop.word ?? stop.label}
            </span>
          ),
        )}
      </div>
    </div>
  )
}
