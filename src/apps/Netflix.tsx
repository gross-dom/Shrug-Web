import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { EDITIONS, editionOf } from '../data/editions'
import { LIBRARY, LIBRARY_TONES } from '../data/netflix'
import { Window } from '../kit/window'
import { askLogIn } from '../os/account'
import { APPS } from '../os/apps'
import { useLibrary } from '../os/library'
import { useStore } from '../os/store'
import { useThen } from '../os/era'
import { wm } from '../os/wm'
import { EraNotYet } from './EraNotYet'
import { ReaderBar, ReaderPages, useReading } from './Reader'
// (the reader's own styles are at the foot of Read's)
import '../styles/desk/books.css'
import '../styles/desk/netflix.css'

// Netflix (Dom, 3 Dec: "Create a Netflix app called Netflix that will contain the PDFs. Can use Apple TV styling or
// Netflix (they're very similar). Titles + Landscape display images"). A window of the desk on a near-black ground,
// with a row: a heading in white and one line of tiles, sixteen by nine, rounded, a little apart, the line running off
// the window's right edge when there is more than fits, with round chevrons to bring the rest across (and the
// trackpad, and the keyboard). Under the pointer a tile comes forward (with reduced motion it does not move).
//
// As Dom had it on 4 Dec: "Remove the Netflix logo everywhere. Call this app Netflix by word in the top left like all
// the other apps. Remove Documents from this app. Just keep the Library - everything should open in-app rather than
// in a new window." So:
//   - nothing here is Netflix's mark. The bar has the app's name as a word at its left, after the window's lights,
//     set as the stores set theirs (styles/apps.css, .storebar__name), and nothing else; a tile has no mark at its
//     corner; and the app's icon is not the N (os/icons-v1.tsx, NetflixIcon).
//   - what is in it is the Library and nothing else: the editions that were read in Read until 3 Dec (data/editions.ts:
//     Frequently Asked, In Their Words, The Portfolio). The rows it had of documents that opened in Preview, a window
//     of its own (Documents: the One-pager and Notable Owners; Updates: the Updates folder's), are gone from it. Those
//     documents are where they always were: the One-pager in Apps, Notable Owners in Workspace, the updates in the
//     Updates folder.
//   - a tile pressed is read here: the reader there already was (Reader.tsx) takes this window, as a title that is
//     played takes Netflix's, with "‹ Netflix" in its bar and Escape as the ways back to the row. Nothing opens
//     another window.
//
// Its words are white on its own ground in the desk's light and dark alike, as YouTube keeps YouTube's (os/theme.ts).
// Its type is the site's own face.

/** A tile, as the window has it: one of the Library's. */
interface Tile {
  id: string
  title: string
  /** The edition that is read here, in this window, and the colour of its tile. */
  edition: string
  tone: string
}

export function NetflixApp() {
  // (in 2002, Change Era, where design is paused, it is not there: asked for by an address, it says so)
  return useThen() ? <EraNotYet name="Netflix" /> : <NetflixToday />
}

function NetflixToday() {
  const tiles = EDITIONS.map((edition, n): Tile => ({ id: `library:${edition.of.replace(/\s+/g, '-')}`, title: edition.title, edition: edition.of, tone: LIBRARY_TONES[n % LIBRARY_TONES.length] }))

  // One of the Library's, being read: the reader has the window until it is shut (its bar's way back, or Escape)
  const [reading, setReading] = useState<string | null>(null)
  const read = useReading(reading ? editionOf(reading) : null)
  const costOf = useLibrary()
  /** The tile the reader was opened from: shut, the keyboard is back on it. */
  const from = useRef<string | null>(null)
  const home = useRef<HTMLDivElement>(null)
  const shut = () => setReading(null)
  useEffect(() => {
    if (reading || !from.current) return
    home.current?.querySelector<HTMLElement>(`[data-title="${CSS.escape(from.current)}"]`)?.focus({ preventScroll: true })
    from.current = null
  }, [reading])
  // (closed with one open, the window opens on its rows again: os/reopen.ts)
  const open = useStore(wm, (s) => s.wins.netflix.open)
  useEffect(() => {
    if (!open) (from.current = null), setReading(null)
  }, [open])
  /** A tile pressed: it is read here, in this window. */
  const press = (tile: Tile) => {
    // (one the store says is for members, to someone who is not logged in: they are asked to log in, as Read asked)
    if (costOf(tile.title).state === 'locked') return askLogIn(null)
    from.current = tile.id
    setReading(tile.edition)
  }

  const bar = read ? (
    <ReaderBar reading={read} onBack={shut} back="Netflix" />
  ) : (
    // (the app's name, as a word, where every store has its own: Dom, 4 Dec)
    <div className="nfbar">
      <b className="nfbar__name">{APPS.netflix.name}</b>
    </div>
  )
  return (
    <Window className="app nfwin" data-reading={read ? '' : undefined} lightsSize="large" lead={bar} body={{ className: 'nfwin__body' }}>
      {read && <ReaderPages reading={read} onBack={shut} />}
      <div className="nf" data-autofocus tabIndex={-1} ref={home} hidden={!!read}>
        <h1 className="sr-only">Netflix</h1>
        <Rail n={0} name={LIBRARY} tiles={tiles} onPress={press} />
      </div>
    </Window>
  )
}

/** A row: its heading, and its one line of tiles, with a chevron at either end where there is more that way. */
function Rail({ n, name, tiles, onPress }: { n: number; name: string; tiles: Tile[]; onPress: (tile: Tile) => void }) {
  const line = useRef<HTMLOListElement>(null)
  const [more, setMore] = useState({ back: false, on: false })
  /** The tile of the row that the keyboard comes to: one stop for the row, and the arrows go along it. */
  const [at, setAt] = useState(0)
  const here = Math.min(at, tiles.length - 1)

  // Whether there is more of the row to either side: what the chevrons are there for
  useEffect(() => {
    const el = line.current
    if (!el) return
    const look = () => setMore({ back: el.scrollLeft > 2, on: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 })
    look()
    el.addEventListener('scroll', look, { passive: true })
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(look) : null
    seen?.observe(el)
    return () => {
      el.removeEventListener('scroll', look)
      seen?.disconnect()
    }
  }, [tiles.length])

  const still = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  /** A chevron brings the next tiles across: as many as are whole in the window, as Netflix's does. */
  const page = (way: 1 | -1) => {
    const el = line.current
    if (!el) return
    const first = el.querySelector<HTMLElement>('li')
    const step = first ? first.getBoundingClientRect().width + parseFloat(getComputedStyle(el).columnGap || '0') : 248
    const whole = Math.max(1, Math.floor((el.clientWidth - 96) / step))
    el.scrollBy({ left: way * whole * step, behavior: still() ? 'auto' : 'smooth' })
  }
  /** The arrows go along the row, Home and End to its ends; the tile that is come to is brought into the window. */
  const keys = (e: KeyboardEvent<HTMLOListElement>) => {
    const to = e.key === 'ArrowRight' ? here + 1 : e.key === 'ArrowLeft' ? here - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tiles.length - 1 : null
    if (to === null || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    const next = Math.max(0, Math.min(tiles.length - 1, to))
    setAt(next)
    const button = line.current?.querySelectorAll<HTMLElement>('.nf-tile')[next]
    button?.focus({ preventScroll: true })
    button?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: still() ? 'auto' : 'smooth' })
  }

  const head = `nf-row-${n}`
  return (
    <section className="nf-row" aria-labelledby={head}>
      <h2 id={head}>{name}</h2>
      <div className="nf-rail">
        <ol className="nf-line" ref={line} onKeyDown={keys} aria-labelledby={head}>
          {tiles.map((tile, i) => (
            <li key={tile.id}>
              <button type="button" className="nf-tile" data-title={tile.id} tabIndex={i === here ? 0 : -1} onFocus={() => setAt(i)} onClick={() => onPress(tile)}>
                {/* (its title, set on the colour its cover had on Read's shelf: it has no picture) */}
                <span className="nf-pic" data-plain="">
                  <span className="nf-plain" aria-hidden data-tone="" style={{ '--nf-tone': tile.tone } as CSSProperties}>
                    <b>{tile.title}</b>
                  </span>
                </span>
                <span className="nf-name">{tile.title}</span>
                <span className="sr-only">
                  , {i + 1} of {tiles.length}. Opens here, to read
                </span>
              </button>
            </li>
          ))}
        </ol>
        {/* (the chevrons are for the pointer: the keyboard goes along the row with its arrows) */}
        <button type="button" className="nf-chev nf-chev--back" tabIndex={-1} aria-label={`Back along ${name}`} hidden={!more.back} onClick={() => page(-1)}>
          <ChevronLeft size={26} strokeWidth={2.4} aria-hidden />
        </button>
        <button type="button" className="nf-chev nf-chev--on" tabIndex={-1} aria-label={`More of ${name}`} hidden={!more.on} onClick={() => page(1)}>
          <ChevronRight size={26} strokeWidth={2.4} aria-hidden />
        </button>
      </div>
    </section>
  )
}
