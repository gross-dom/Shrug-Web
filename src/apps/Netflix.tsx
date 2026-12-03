import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { UPDATE_GROUPS } from '../../store/shared/rules'
import { EDITIONS, editionOf } from '../data/editions'
import { LIBRARY_TONES, ROWS, UPDATE_PICTURES, type Opens, type Title } from '../data/netflix'
import { Window } from '../kit/window'
import { account, askLogIn, docsOf, type Account, type Doc } from '../os/account'
import { NetflixN } from '../os/icons-v1'
import { useLibrary } from '../os/library'
import { notableOwners, openPaperFrom, paperOf, type Paper } from '../os/papers'
import { useStore } from '../os/store'
import { useThen } from '../os/era'
import { wm } from '../os/wm'
import { EraNotYet } from './EraNotYet'
import { ReaderBar, ReaderPages, useReading } from './Reader'
// (the reader's own styles are at the foot of Read's)
import '../styles/desk/books.css'
import '../styles/desk/netflix.css'

// Netflix (Dom, 3 Dec: "Create a Netflix app called Netflix that will contain the PDFs. Can use Apple TV styling or
// Netflix (they're very similar). Titles + Landscape display images, click and view in the PDF viewer we already
// have"). Netflix's home, in a window of the desk: its near-black ground, its N at the head, and rows, each a heading
// in white and one line of tiles, sixteen by nine, rounded, a little apart, the line running off the window's right
// edge, with Netflix's round chevrons to bring the rest across (and the trackpad, and the keyboard). A tile is a
// document's landscape picture and its title under it, as Apple TV sets its titles: the pictures are pages, whose own
// words are too small to be read at a tile's size, so the title is always written. Under the pointer a tile comes
// forward as Netflix's do (with reduced motion it does not move).
//
// What is in it is every document the site has that opens in Preview, from the one list in data/netflix.ts: the
// One-pager and Notable Owners, which anyone may read, and the Updates folder's documents, as the folder shows them to
// whoever is looking. A tile pressed opens its document in Preview (apps/Preview.tsx, the one viewer there is), in
// front, its window coming out of the tile; Netflix is left as it was behind it. Pressing another changes Preview's
// document. Nothing new is built for reading. (A document opened is counted where it always is: os/account.ts,
// readDoc, for an update. The window itself is counted as any window is: os/wm.ts.)
//
// The bar has the N and nothing else: Netflix's own has search, profiles and My List, and none of those would do
// anything here. Netflix's words are white on its own ground in the desk's light and dark alike, as YouTube keeps
// YouTube's (os/theme.ts). Its type is the site's own face: Netflix Sans is not the site's to use.
//
// And the Library (Dom, 3 Dec: "Remove Library from Read and keep this to books only", and this app "will contain the
// PDFs"): the three that were read in Read are a row here, and are not files for Preview: a tile of that row opens
// its edition in the reader they always had (Reader.tsx), which takes Netflix's window, as a title that is played
// takes Netflix's, with "‹ Netflix" in its bar and Escape as the ways back to the rows.

/** A tile, as the window has it: the title, and the document it opens. */
interface Tile {
  id: string
  title: string
  picture: string | null
  paper: () => Paper | null
  /** One of the Library's: the edition that is read here, in this window, and the colour of its tile. */
  edition?: string
  tone?: string
}

const base = import.meta.env.BASE_URL

/** What a title of the list opens in Preview. (Null is the one-pager: it is what Preview has when given no other.) */
function paperFor(opens: Opens, title: string, id: string): () => Paper | null {
  if (opens.kind === 'one-pager') return () => null
  if (opens.kind === 'notable-owners') return () => notableOwners
  const url = `${base}${opens.file.split('/').map(encodeURIComponent).join('/')}`
  // (a PDF kept with the site: anyone's, fetched when it is opened, and saved from Preview as it is)
  const read = async () => {
    try {
      const res = await fetch(url)
      return res.ok ? new Uint8Array(await res.arrayBuffer()) : { error: 'missing' as const }
    } catch {
      return { error: 'offline' as const }
    }
  }
  return () => ({ id: `file:${id}`, name: opens.file.split('/').pop() ?? `${title}.pdf`, preparedFor: null, pages: { kind: 'pdf', read }, download: () => window.open(url, '_blank', 'noopener') })
}

/** The Updates folder's documents that whoever is looking may open in Preview: theirs, the one for everyone, and one
 * of another fund's that they may ask for there. In the folder's order: under its headings, in theirs. */
function updatesOf(who: Account): Doc[] {
  const docs = docsOf(who).filter((doc) => doc.state === 'open' || doc.state === 'request' || doc.state === 'requested')
  const groups = [...UPDATE_GROUPS, ...docs.map((doc) => doc.group)].filter((group, i, all) => all.indexOf(group) === i)
  return groups.flatMap((group) => docs.filter((doc) => doc.group === group))
}

export function NetflixApp() {
  // (in 2002, Change Era, where design is paused, it is not there: asked for by an address, it says so)
  return useThen() ? <EraNotYet name="Netflix" /> : <NetflixToday />
}

function NetflixToday() {
  const who = useStore(account, (s) => s)
  const rows = ROWS.map((row) => ({
    name: row.name,
    tiles:
      row.titles === 'updates'
        ? updatesOf(who).map((doc): Tile => ({ id: `update:${doc.id}`, title: doc.name, picture: UPDATE_PICTURES[doc.id] ?? null, paper: () => paperOf(doc) }))
        : row.titles === 'library'
          ? EDITIONS.map((edition, n): Tile => ({ id: `library:${edition.of.replace(/\s+/g, '-')}`, title: edition.title, picture: null, paper: () => null, edition: edition.of, tone: LIBRARY_TONES[n % LIBRARY_TONES.length] }))
          : row.titles.map((title: Title): Tile => ({ id: title.id, title: title.title, picture: title.picture, paper: paperFor(title.opens, title.title, title.id) })),
  })).filter((row) => row.tiles.length > 0)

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
  /** A tile pressed: a document opens in Preview, out of the tile; one of the Library's is read here. */
  const press = (tile: Tile) => {
    if (!tile.edition) return openPaperFrom(tile.paper(), `.wf[data-app="netflix"] [data-title="${CSS.escape(tile.id)}"] .nf-pic`)
    // (one the store says is for members, to someone who is not logged in: they are asked to log in, as Read asked)
    if (costOf(tile.title).state === 'locked') return askLogIn(null)
    from.current = tile.id
    setReading(tile.edition)
  }

  const bar = read ? (
    <ReaderBar reading={read} onBack={shut} back="Netflix" />
  ) : (
    <div className="nfbar">
      <span className="nfbar__mark" role="img" aria-label="Netflix">
        <NetflixN size={30} />
      </span>
    </div>
  )
  return (
    <Window className="app nfwin" data-reading={read ? '' : undefined} lightsSize="large" lead={bar} body={{ className: 'nfwin__body' }}>
      {read && <ReaderPages reading={read} onBack={shut} />}
      <div className="nf" data-autofocus tabIndex={-1} ref={home} hidden={!!read}>
        <h1 className="sr-only">Netflix</h1>
        {rows.map((row, n) => (
          <Rail key={row.name} n={n} name={row.name} tiles={row.tiles} onPress={press} />
        ))}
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
                <span className="nf-pic" data-plain={tile.picture ? undefined : ''}>
                  {tile.picture ? (
                    <img src={`${base}${tile.picture}`} alt="" width={240} height={135} loading="lazy" decoding="async" draggable={false} />
                  ) : (
                    // (a document with no picture that can be shown before it is opened: its title, set on the dark
                    // ground, as Netflix sets a title it has no artwork for)
                    <span className="nf-plain" aria-hidden data-tone={tile.tone ? '' : undefined} style={tile.tone ? ({ '--nf-tone': tile.tone } as CSSProperties) : undefined}>
                      <NetflixN size={16} className="nf-plain__n" />
                      <b>{tile.title}</b>
                    </span>
                  )}
                </span>
                <span className="nf-name">{tile.title}</span>
                <span className="sr-only">
                  , {i + 1} of {tiles.length}. {tile.edition ? 'Opens here, to read' : 'Opens in Preview'}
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
