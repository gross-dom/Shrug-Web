import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Info, Play, Plus, X } from 'lucide-react'
import { EDITIONS, editionOf } from '../data/editions'
import type { Block, Inline } from '../data/faqs'
import { addressOf, FEATURED_FOR, LIBRARY, LIBRARY_TONES, MY_LIST, PICTURES, SHELF, type Shelved } from '../data/netflix'
import { Window } from '../kit/window'
import { askLogIn } from '../os/account'
import { isOn } from '../os/address'
import { APPS } from '../os/apps'
import { prefersReducedMotion } from '../os/dom'
import { useThen } from '../os/era'
import { firstControl, takesFocus, useReturnFocus } from '../os/focus'
import { useLibrary } from '../os/library'
import { myList, toggleMyList } from '../os/mylist'
import { openPaper } from '../os/papers'
import { useStore } from '../os/store'
import { wm } from '../os/wm'
import { EraNotYet } from './EraNotYet'
import { openPdf } from './preview/pdf'
import { ReaderBar, ReaderPages, useReading } from './Reader'
// (the reader's own styles are at the foot of Read's)
import '../styles/desk/books.css'
import '../styles/desk/netflix.css'

// Netflix (Dom, 3 Dec: "Create a Netflix app called Netflix that will contain the PDFs"), set out as Netflix sets out
// its home (Dom, 4 Dec: "Change the Netflix app to look exactly like Netflix (including the 'featured' background
// image/carousel, etc). Use placeholder images for each of the books and the background image for now"):
//   - the bar lies over the top of the home, dark at its top and clear below, and goes solid once the home is
//     scrolled, as Netflix's does. At its left, after the window's lights, is the app's name as a word (Dom, 4 Dec,
//     earlier: "Call this app Netflix by word in the top left like all the other apps"; nothing in the window is
//     Netflix's mark: the N is on the app's icon alone, os/icons-v1.tsx), and after it Home and My List;
//   - the head of the home is one title, featured: its picture across the window, darkened at the left and fading
//     into the ground at its foot, with who made it, its name large, the line from its title page, Play and More
//     Info. The titles take the place in turn (a carousel): every few seconds, and by the two round arrows at the
//     right, beside which is which of them this is. It waits while the pointer or the keyboard is on it, stops for
//     good once it has been stepped by hand, and does not turn by itself for someone who has asked for less motion;
//   - under it, lapping its foot, the rows: Library, and My List once something is in it. A tile is a title's
//     picture, sixteen by nine, with its name set on it. Pressed, it plays. Under the pointer for a moment it comes
//     forward as a card, with Play, the way into My List, More Info, and a line about it;
//   - More Info is a sheet over the home: the title's picture, its name, Play, My List, the line about it, and its
//     chapters as Netflix lists episodes, each of which opens the title at that chapter. The window's own lights
//     stay over it;
//   - My List is the titles a visitor has put by with the +, kept in their own browser (os/mylist.ts).
//
// To play is to read: the reader there already was (Reader.tsx) takes this window, as a title that is played takes
// Netflix's, with "‹ Netflix" in its bar and Escape as the ways back (Dom, 4 Dec: "everything should open in-app
// rather than in a new window"). What is in it is the Library and nothing else (data/netflix.ts).
//
// Everything said of a title is its own (its title page and its chapters: data/editions.ts). What Netflix has that
// would do nothing here is left out: search, notifications, profiles, the thumbs.
//
// A title can also be a PDF, added by Shrug's team in Settings with its name and the file (Dom, 7 Dec: "Titles etc
// should be addable to Netflix app and with a title and a PDF upload"; data/netflix.ts, `PaperTitle`). It is set out
// as the others are; with no picture of its own, its tile is its PDF's first page, drawn here by the pdf.js Preview
// uses. Played, it opens in Preview, in the site (Dom, 4 Dec: "all read in-app"), the PDF's own pages.
//
// Its words are white on its own ground in the desk's light and dark alike, as YouTube keeps YouTube's (os/theme.ts).
// Its type is the site's own face.

interface Chapter {
  id: string
  title: string
  /** How it begins, in its own words. */
  words: string
}

/** A title, as the window has it: one of the Library's. */
interface Title {
  id: string
  /** The edition that is read here, in this window. */
  of: string
  title: string
  by: string
  note: string
  chapters: Chapter[]
  /** Its pictures (stand-ins, for now: data/netflix.ts), and the colour it is set on where it has none. */
  tile: string | null
  hero: string | null
  tone: string
  /** A title that is a PDF (data/netflix.ts): its address. It is read in Preview. */
  pdf: string | null
}

const base = import.meta.env.BASE_URL
const plain = (parts: Inline[]) => parts.map((part) => (typeof part === 'string' ? part : 'em' in part ? part.em : 'struck' in part ? '' : part.label)).join('')
const begins = (blocks: Block[]) => {
  const first = blocks[0]
  return first ? (first.kind === 'list' ? first.items.map(plain).join(' · ') : plain(first.parts)).replace(/\s+/g, ' ').trim() : ''
}

/** The Library's titles as they stand now (read as the window is drawn: the team can change them in Settings,
 * src/content/netflix.ts, and the window then begins again): the editions, and the PDFs the team has added. */
const titlesOf = (): Title[] => {
  const shelf: Shelved[] = SHELF.now ?? EDITIONS.map((edition) => ({ edition: edition.of }))
  return shelf
    .flatMap((one): Omit<Title, 'tone'>[] => {
      const of = 'edition' in one ? one.edition : one.of
      const pictures = PICTURES[of]
      const drawn = { tile: pictures?.tile ? addressOf(pictures.tile, base) : null, hero: pictures?.hero ? addressOf(pictures.hero, base) : null }
      if (!('edition' in one)) return [{ id: `library:${of.replace(/[^a-z0-9-]+/gi, '-')}`, of, title: one.title, by: one.by, note: one.note, chapters: [], pdf: one.pdf, ...drawn }]
      // (an edition this build has: a live build has no stand-ins)
      const edition = EDITIONS.find((each) => each.of === of)
      if (!edition) return []
      const head = edition.leaves.find((leaf) => leaf.kind === 'title')
      return [
        {
          id: `library:${of.replace(/\s+/g, '-')}`,
          of,
          title: edition.title,
          by: head?.kind === 'title' ? head.by : '',
          note: head?.kind === 'title' ? head.note : '',
          chapters: edition.leaves.flatMap((leaf) => (leaf.kind === 'chapter' ? [{ id: leaf.id, title: leaf.title, words: begins(leaf.blocks) }] : [])),
          pdf: null,
          ...drawn,
        },
      ]
    })
    .map((title, n) => ({ ...title, tone: LIBRARY_TONES[n % LIBRARY_TONES.length]! }))
}

/** A title that is a PDF, as Preview opens it: anyone's to read, fetched from where it is kept as it is opened. */
const paperOf = (title: Title, pdf: string) => ({
  id: `netflix:${title.of}`,
  name: `${title.title}.pdf`,
  preparedFor: null,
  pages: {
    kind: 'pdf' as const,
    read: async (): Promise<Uint8Array | { error: 'missing' | 'offline' }> => {
      try {
        const res = await fetch(pdf)
        return res.ok ? new Uint8Array(await res.arrayBuffer()) : { error: 'missing' }
      } catch {
        // (the demo's PDF too large to keep, from a visit before this one, is gone with it)
        return { error: pdf.startsWith('blob:') ? 'missing' : 'offline' }
      }
    },
  },
  download: null,
})

/** The first page of each PDF, drawn as a picture, by its address: drawn once, the first time a tile asks for it. */
const COVERS = new Map<string, Promise<string | null>>()
function coverOf(pdf: string): Promise<string | null> {
  let made = COVERS.get(pdf)
  if (!made) {
    made = (async () => {
      try {
        const res = await fetch(pdf)
        if (!res.ok) return null
        const doc = await openPdf(new Uint8Array(await res.arrayBuffer()))
        try {
          const page = await doc.getPage(1)
          const at = page.getViewport({ scale: 1 })
          const viewport = page.getViewport({ scale: Math.min(4, 720 / Math.max(at.width, at.height)) })
          const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(viewport.width), height: Math.ceil(viewport.height) })
          await page.render({ canvas, viewport }).promise
          return canvas.toDataURL('image/jpeg', 0.84)
        } finally {
          void doc.loadingTask.destroy()
        }
      } catch {
        return null
      }
    })()
    COVERS.set(pdf, made)
  }
  return made
}
/** A PDF's first page, once it is drawn. */
function useCover(pdf: string | null): string | null {
  const [cover, setCover] = useState<string | null>(null)
  useEffect(() => {
    if (!pdf) return
    let live = true
    void coverOf(pdf).then((made) => live && setCover(made))
    return () => {
      live = false
    }
  }, [pdf])
  return pdf ? cover : null
}

/** Nothing here turns by itself while a check is looking (`?still`). */
const QUIET = typeof window !== 'undefined' && isOn('still')
const chaptersOf = (title: Title) => (title.pdf ? 'PDF' : `${title.chapters.length} ${title.chapters.length === 1 ? 'chapter' : 'chapters'}`)
/** Shuts a part of the window off from the pointer and the keyboard while something is open over it. */
const inert = (on: boolean) => (on ? ({ inert: '' } as object) : null)

export function NetflixApp() {
  // (in 2002, Change Era, where design is paused, it is not there: asked for by an address, it says so)
  return useThen() ? <EraNotYet name="Netflix" /> : <NetflixToday />
}

/** Where a title's card stands, come forward under the pointer: over its tile, half as wide again. */
interface Pop {
  title: Title
  from: HTMLElement
  left: number
  top: number
  width: number
  /** Where it grows from, which is the middle of its tile: across it, and down the home. */
  ox: string
  cy: number
}

function NetflixToday() {
  // One of the Library's, being read: the reader has the window until it is shut (its bar's way back, or Escape)
  const [reading, setReading] = useState<string | null>(null)
  const [TITLES] = useState(titlesOf)
  const read = useReading(reading ? editionOf(reading) : null)
  /** A chapter to open it at, once its pages have been measured. */
  const [start, setStart] = useState<string | null>(null)
  const [view, setView] = useState<'home' | 'list'>('home')
  /** The title whose More Info is open. */
  const [info, setInfo] = useState<string | null>(null)
  /** The home has been scrolled: the bar is solid. */
  const [scrolled, setScrolled] = useState(false)
  /** (how many times the window has been closed: the featured title starts again with each) */
  const [round, setRound] = useState(0)
  const [pop, setPop] = useState<Pop | null>(null)
  const mine = useStore(myList, (s) => s.titles)
  const listed = mine.flatMap((of) => TITLES.filter((title) => title.of === of))
  const costOf = useLibrary()
  const home = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  /** The tile of the title that was read: shut, the keyboard is back on it. */
  const last = useRef<string | null>(null)
  const wait = useRef<number | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const tileOf = (id: string | null) => (id ? home.current?.querySelector<HTMLElement>(`[data-title="${CSS.escape(id)}"]`) : null) ?? null

  const shut = () => setReading(null)
  useEffect(() => {
    if (reading || !last.current) return
    const tile = tileOf(last.current)
    last.current = null
    ;(tile ?? home.current)?.focus({ preventScroll: true })
  }, [reading]) // eslint-disable-line react-hooks/exhaustive-deps

  const unpop = useCallback(() => {
    if (wait.current) window.clearTimeout(wait.current)
    wait.current = null
    setPop(null)
  }, [])
  useEffect(() => unpop, [unpop])

  // (closed, the window opens on its home again, at its top: os/reopen.ts. My List is the visitor's, and is kept)
  const open = useStore(wm, (s) => s.wins.netflix.open)
  useEffect(() => {
    if (open) return
    last.current = null
    setReading(null)
    setStart(null)
    setInfo(null)
    setView('home')
    setScrolled(false)
    setRound((r) => r + 1)
    unpop()
    if (home.current) home.current.scrollTop = 0
  }, [open, unpop])

  /** A title is played: it is read here, in this window, from its first page or from a chapter. */
  const play = (title: Title, at: string | null = null) => {
    unpop()
    // (one the store says is for members, to someone who is not logged in: they are asked to log in, as Read asked)
    if (costOf(title.title).state === 'locked') return askLogIn(null)
    // (a PDF is read in Preview, which comes forward over this window: the home stays as it was behind it)
    if (title.pdf) {
      setInfo(null)
      return openPaper(paperOf(title, title.pdf))
    }
    last.current = title.id
    setInfo(null)
    setStart(at)
    setReading(title.of)
  }
  // (a chapter is turned to once the pages know how wide they are)
  const measured = read?.step ?? 0
  useEffect(() => {
    if (!read || !start || !measured) return
    read.goTo(start)
    setStart(null)
  }, [read?.edition.of, start, measured]) // eslint-disable-line react-hooks/exhaustive-deps

  const about = info ? (TITLES.find((title) => title.of === info) ?? null) : null
  const more = (title: Title) => {
    unpop()
    setInfo(title.of)
  }
  // (More Info shut, the keyboard goes back to what opened it; if that has gone, as a card has, to the title's tile)
  useReturnFocus(!!about, () => tileOf(about ? about.id : (TITLES.find((title) => title.of === info)?.id ?? null)) ?? home.current)

  const go = (to: 'home' | 'list') => {
    unpop()
    setView(to)
    if (home.current) home.current.scrollTop = 0
    setScrolled(false)
  }

  /** The pointer has rested on a tile: after a moment its card comes forward, over it. */
  const hover = (title: Title, el: HTMLElement) => {
    if (wait.current) window.clearTimeout(wait.current)
    wait.current = window.setTimeout(() => {
      wait.current = null
      const box = inner.current
      const pic = el.querySelector<HTMLElement>('.nf-pic')
      if (!box || !pic || !el.isConnected) return
      const b = box.getBoundingClientRect()
      const r = pic.getBoundingClientRect()
      // (the window may be drawn smaller than it is laid out: a card is placed in the window's own measure)
      const k = b.width / box.offsetWidth || 1
      const tile = { x: (r.left - b.left) / k, y: (r.top - b.top) / k, w: r.width / k, h: r.height / k }
      const width = Math.max(tile.w * 1.5, 290)
      const edge = box.offsetWidth * 0.04
      const left = Math.max(edge, Math.min(box.offsetWidth - edge - width, tile.x + tile.w / 2 - width / 2))
      const top = Math.max(8, tile.y - ((width * 9) / 16 - tile.h) / 2 - 22)
      setPop({ title, from: el, left, top, width, ox: `${(((tile.x + tile.w / 2 - left) / width) * 100).toFixed(1)}%`, cy: tile.y + tile.h / 2 })
    }, 420)
  }
  // (a card that would run past the foot of the window, or up under its bar, is brought into what can be seen)
  useLayoutEffect(() => {
    const el = card.current
    const box = home.current
    if (!pop || !el || !box) return
    const top = Math.round(Math.max(box.scrollTop + 64, Math.min(pop.top, box.scrollTop + box.clientHeight - 10 - el.offsetHeight)))
    if (Math.abs(top - pop.top) >= 1) setPop({ ...pop, top })
  }, [pop])
  const rest = () => {
    if (wait.current) window.clearTimeout(wait.current)
    wait.current = null
  }
  /** (a card is left by the pointer going anywhere that is not it or the tile it came from) */
  const moved = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pop) return
    const on = e.target as Element
    if (on.closest('.nf-pop') || pop.from.contains(on)) return
    unpop()
  }

  const tiles = { onPress: (title: Title) => play(title), onHover: hover, onRest: rest }
  const bar = read ? (
    <ReaderBar reading={read} onBack={shut} back="Netflix" />
  ) : (
    <div className="nfbar" {...inert(!!about)}>
      {/* (the app's name, as a word, where every store has its own: Dom, 4 Dec) */}
      <b className="nfbar__name">{APPS.netflix.name}</b>
      <nav className="nfbar__nav" aria-label="Netflix">
        <button type="button" className="nfbar__tab" aria-current={view === 'home' ? 'page' : undefined} onClick={() => go('home')}>
          Home
        </button>
        <button type="button" className="nfbar__tab" aria-current={view === 'list' ? 'page' : undefined} onClick={() => go('list')}>
          {MY_LIST}
        </button>
      </nav>
    </div>
  )
  return (
    <Window className="app nfwin" data-reading={read ? '' : undefined} data-solid={scrolled || view === 'list' || !TITLES.length ? '' : undefined} lightsSize="large" lead={bar} body={{ className: 'nfwin__body' }}>
      {read && <ReaderPages reading={read} onBack={shut} />}
      <div className="nf" data-view={view} data-autofocus tabIndex={-1} ref={home} hidden={!!read} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)} onPointerMove={moved} onPointerLeave={unpop} {...inert(!!about)}>
        <div className="nf__in" ref={inner}>
          <h1 className="sr-only">Netflix</h1>
          {view === 'list' ? (
            <section className="nf-page" aria-labelledby="nf-page-name">
              <h2 id="nf-page-name">{MY_LIST}</h2>
              {listed.length ? (
                <ol className="nf-grid">
                  {listed.map((title, i) => (
                    <li key={title.id}>
                      <Tile title={title} says={`${i + 1} of ${listed.length}`} {...tiles} />
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="nf-none">You haven’t added any titles to your list yet.</p>
              )}
            </section>
          ) : TITLES.length ? (
            <>
              <Billboard key={round} titles={TITLES} waiting={!open || !!read || !!about || !!pop} onPlay={(title) => play(title)} onMore={more} />
              <div className="nf-rows">
                <Rail n={0} name={LIBRARY} titles={TITLES} onScroll={unpop} {...tiles} />
                {listed.length > 0 && <Rail n={1} name={MY_LIST} titles={listed} onScroll={unpop} {...tiles} />}
              </div>
            </>
          ) : (
            <p className="nf-none nf-none--home">There is nothing in the Library yet.</p>
          )}
          {pop && (
            // (for the pointer: the keyboard has Play on the tile itself, and More Info and My List at the head of the home)
            <div className="nf-pop" ref={card} data-pop={pop.title.id} style={{ left: pop.left, top: pop.top, width: pop.width, transformOrigin: `${pop.ox} ${(pop.cy - pop.top).toFixed(0)}px` }} onPointerLeave={unpop}>
              <button type="button" className="nf-pop__pic" tabIndex={-1} aria-label={`Play ${pop.title.title}`} onClick={() => play(pop.title)}>
                <Picture title={pop.title} />
                <b className="nf-name">{pop.title.title}</b>
              </button>
              <div className="nf-pop__body">
                <div className="nf-acts">
                  <button type="button" className="nf-circ nf-circ--play" tabIndex={-1} aria-label={`Play ${pop.title.title}`} onClick={() => play(pop.title)}>
                    <Play size={18} fill="currentColor" strokeWidth={0} aria-hidden />
                  </button>
                  <ListButton title={pop.title} on={mine.includes(pop.title.of)} tabIndex={-1} />
                  <span className="nf-grow" />
                  <button type="button" className="nf-circ" tabIndex={-1} aria-label={`More about ${pop.title.title}`} onClick={() => more(pop.title)}>
                    <ChevronDown size={22} strokeWidth={2.2} aria-hidden />
                  </button>
                </div>
                <Meta title={pop.title} />
                <p className="nf-pop__note">{pop.title.note}</p>
              </div>
            </div>
          )}
        </div>
      </div>
      {about && !read && <Sheet title={about} listed={mine.includes(about.of)} onPlay={(at) => play(about, at)} onClose={() => setInfo(null)} />}
    </Window>
  )
}

/** A title's picture; where it has none, its colour. A PDF with no picture is its first page; and the large one of a
 * title the team added, where it has none, is its tile's. */
function Picture({ title, large }: { title: Title; large?: boolean }) {
  const given = large ? (title.hero ?? (title.pdf ? title.tile : null)) : title.tile
  const cover = useCover(given ? null : title.pdf)
  const src = given ?? cover
  return src ? <img className="nf-img" src={src} alt="" decoding="async" draggable={false} data-cover={!given || undefined} /> : <span className="nf-img nf-img--plain" style={{ '--nf-tone': title.tone } as CSSProperties} />
}

/** Who made a title, and how long it is. */
function Meta({ title }: { title: Title }) {
  return (
    <p className="nf-meta">
      {title.by && <span className="nf-meta__by">{title.by}</span>}
      <span>{chaptersOf(title)}</span>
    </p>
  )
}

/** The way into My List, and out of it: a plus, and a tick once the title is in it. */
function ListButton({ title, on, tabIndex }: { title: Title; on: boolean; tabIndex?: number }) {
  return (
    <button type="button" className="nf-circ" data-listed={on || undefined} tabIndex={tabIndex} aria-label={on ? `Remove ${title.title} from ${MY_LIST}` : `Add ${title.title} to ${MY_LIST}`} onClick={() => toggleMyList(title.of)}>
      {on ? <Check size={20} strokeWidth={2.4} aria-hidden /> : <Plus size={22} strokeWidth={2.2} aria-hidden />}
    </button>
  )
}

interface TileProps {
  title: Title
  /** Where it is among the others, for assistive tech: "1 of 3". */
  says: string
  tabIndex?: number
  onFocus?: () => void
  onPress: (title: Title) => void
  onHover: (title: Title, el: HTMLElement) => void
  onRest: () => void
}

/** A tile: a title's picture, with its name set on it. Pressed, it plays. */
function Tile({ title, says, tabIndex, onFocus, onPress, onHover, onRest }: TileProps) {
  return (
    <button type="button" className="nf-tile" data-title={title.id} tabIndex={tabIndex} onFocus={onFocus} onClick={() => onPress(title)} onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(title, e.currentTarget)} onPointerLeave={onRest}>
      <span className="nf-pic">
        <Picture title={title} />
        <b className="nf-name">{title.title}</b>
      </span>
      <span className="sr-only">
        , {says}. {title.pdf ? 'Opens in Preview, to read' : 'Opens here, to read'}
      </span>
    </button>
  )
}

/** The head of the home: one title, featured, and the others in their turn. */
function Billboard({ titles, waiting, onPlay, onMore }: { titles: Title[]; waiting: boolean; onPlay: (title: Title) => void; onMore: (title: Title) => void }) {
  const [at, setAt] = useState(0)
  /** The pointer or the keyboard is on it: it waits. */
  const [held, setHeld] = useState(false)
  /** It has been stepped by hand: from then on it is the visitor's to turn. */
  const [stopped, setStopped] = useState(false)
  const n = titles.length
  const here = titles[Math.min(at, n - 1)]!
  const turning = n > 1 && !QUIET && !waiting && !held && !stopped
  useEffect(() => {
    if (!turning || prefersReducedMotion()) return
    const timer = window.setTimeout(() => setAt((a) => (a + 1) % n), FEATURED_FOR)
    return () => window.clearTimeout(timer)
  }, [turning, at, n])
  const step = (by: number) => {
    setStopped(true)
    setAt((a) => (a + by + n) % n)
  }
  return (
    <section className="nf-bill" aria-roledescription="carousel" aria-label="Featured" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setHeld(false)}>
      <div className="nf-bill__pics" aria-hidden>
        {titles.map((title, i) => (
          <span key={title.id} className="nf-bill__pic" data-on={i === at || undefined}>
            <Picture title={title} large />
          </span>
        ))}
      </div>
      {/* (said to assistive tech when it is turned by hand, and not each time it turns by itself) */}
      <div className="nf-bill__info" key={here.id} role="group" aria-roledescription="slide" aria-label={`${here.title}, ${at + 1} of ${n}`} aria-live={turning ? 'off' : 'polite'}>
        {here.by && <p className="nf-bill__by">{here.by}</p>}
        <h2 className="nf-bill__title">{here.title}</h2>
        {here.note && <p className="nf-bill__note">{here.note}</p>}
        <div className="nf-bill__acts">
          <button type="button" className="nf-btn nf-btn--play" data-bill-play onClick={() => onPlay(here)}>
            <Play size={22} fill="currentColor" strokeWidth={0} aria-hidden />
            Play
            <span className="sr-only"> {here.title}</span>
          </button>
          <button type="button" className="nf-btn nf-btn--more" data-bill-more onClick={() => onMore(here)}>
            <Info size={22} strokeWidth={2} aria-hidden />
            More Info
            <span className="sr-only"> about {here.title}</span>
          </button>
        </div>
      </div>
      {n > 1 && (
        <div className="nf-bill__end">
          <button type="button" className="nf-round" aria-label="Previous featured title" onClick={() => step(-1)}>
            <ChevronLeft size={20} strokeWidth={2.2} aria-hidden />
          </button>
          <button type="button" className="nf-round" aria-label="Next featured title" onClick={() => step(1)}>
            <ChevronRight size={20} strokeWidth={2.2} aria-hidden />
          </button>
          <span className="nf-bill__count" aria-hidden>
            {at + 1} of {n}
          </span>
        </div>
      )}
    </section>
  )
}

/** A row: its heading, and its one line of tiles, with a handle at either end where there is more that way. */
function Rail({ n, name, titles, onScroll, onPress, onHover, onRest }: { n: number; name: string; titles: Title[]; onScroll: () => void } & Pick<TileProps, 'onPress' | 'onHover' | 'onRest'>) {
  const line = useRef<HTMLOListElement>(null)
  const [more, setMore] = useState({ back: false, on: false })
  /** The tile of the row that the keyboard comes to: one stop for the row, and the arrows go along it. */
  const [at, setAt] = useState(0)
  const here = Math.min(at, titles.length - 1)
  const scrolledBy = useRef(onScroll)
  scrolledBy.current = onScroll

  // Whether there is more of the row to either side: what the handles are there for
  useEffect(() => {
    const el = line.current
    if (!el) return
    const look = () => setMore({ back: el.scrollLeft > 2, on: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 })
    const scrolled = () => {
      look()
      scrolledBy.current()
    }
    look()
    el.addEventListener('scroll', scrolled, { passive: true })
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(look) : null
    seen?.observe(el)
    return () => {
      el.removeEventListener('scroll', scrolled)
      seen?.disconnect()
    }
  }, [titles.length])

  /** A handle brings the next tiles across: as many as are whole in the window, as Netflix's does. */
  const page = (way: 1 | -1) => {
    const el = line.current
    if (!el) return
    const first = el.querySelector<HTMLElement>('li')
    const step = first ? first.getBoundingClientRect().width + parseFloat(getComputedStyle(el).columnGap || '0') : 200
    const pad = parseFloat(getComputedStyle(el).paddingLeft || '0') * 2
    const whole = Math.max(1, Math.floor((el.clientWidth - pad) / step))
    el.scrollBy({ left: way * whole * step, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }
  /** The arrows go along the row, Home and End to its ends; the tile that is come to is brought into the window. */
  const keys = (e: KeyboardEvent<HTMLOListElement>) => {
    const to = e.key === 'ArrowRight' ? here + 1 : e.key === 'ArrowLeft' ? here - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? titles.length - 1 : null
    if (to === null || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    const next = Math.max(0, Math.min(titles.length - 1, to))
    setAt(next)
    const button = line.current?.querySelectorAll<HTMLElement>('.nf-tile')[next]
    button?.focus({ preventScroll: true })
    button?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }

  const head = `nf-row-${n}`
  return (
    <section className="nf-row" aria-labelledby={head}>
      <h2 id={head}>{name}</h2>
      <div className="nf-rail">
        <ol className="nf-line" ref={line} onKeyDown={keys} aria-labelledby={head}>
          {titles.map((title, i) => (
            <li key={title.id}>
              <Tile title={title} says={`${i + 1} of ${titles.length}`} tabIndex={i === here ? 0 : -1} onFocus={() => setAt(i)} onPress={onPress} onHover={onHover} onRest={onRest} />
            </li>
          ))}
        </ol>
        {/* (the handles are for the pointer: the keyboard goes along the row with its arrows) */}
        <button type="button" className="nf-handle nf-handle--back" tabIndex={-1} aria-label={`Back along ${name}`} hidden={!more.back} onClick={() => page(-1)}>
          <ChevronLeft size={30} strokeWidth={2.4} aria-hidden />
        </button>
        <button type="button" className="nf-handle nf-handle--on" tabIndex={-1} aria-label={`More of ${name}`} hidden={!more.on} onClick={() => page(1)}>
          <ChevronRight size={30} strokeWidth={2.4} aria-hidden />
        </button>
      </div>
    </section>
  )
}

/** More Info: a sheet over the home, with the title's picture, its name, Play, My List, the line about it, and its
 * chapters, each of which opens the title there. Shut by its cross, by Escape, or by a press beside it. */
function Sheet({ title, listed, onPlay, onClose }: { title: Title; listed: boolean; onPlay: (at: string | null) => void; onClose: () => void }) {
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    el.current?.focus({ preventScroll: true })
  }, [title.id])
  /** (the keyboard stays in the sheet while it is open: Tab goes round it) */
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !el.current) return
    const stops = [...el.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]')].filter(takesFocus)
    const first = stops[0] ?? firstControl(el.current)
    const end = stops[stops.length - 1]
    if (!first || !end) return
    const on = document.activeElement
    if (e.shiftKey && (on === first || on === el.current)) {
      e.preventDefault()
      end.focus()
    } else if (!e.shiftKey && on === end) {
      e.preventDefault()
      first.focus()
    }
  }
  return (
    <div className="nf-veil" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={el} className="nf-sheet" role="dialog" aria-modal="true" aria-labelledby="nf-sheet-name" tabIndex={-1} onKeyDown={keys}>
        <button type="button" className="nf-sheet__x" aria-label="Close" onClick={onClose}>
          <X size={22} strokeWidth={2} aria-hidden />
        </button>
        <div className="nf-sheet__top">
          <Picture title={title} large />
          <div className="nf-sheet__lead">
            {title.by && <p className="nf-bill__by">{title.by}</p>}
            <h2 id="nf-sheet-name">{title.title}</h2>
            <div className="nf-acts">
              <button type="button" className="nf-btn nf-btn--play" onClick={() => onPlay(null)}>
                <Play size={22} fill="currentColor" strokeWidth={0} aria-hidden />
                Play
              </button>
              <ListButton title={title} on={listed} />
            </div>
          </div>
        </div>
        <div className="nf-sheet__body">
          <Meta title={title} />
          {title.note && <p className="nf-sheet__note">{title.note}</p>}
          {title.chapters.length > 0 && (
            <section className="nf-eps" aria-labelledby="nf-eps-name">
              <h3 id="nf-eps-name">Chapters</h3>
              <ol>
                {title.chapters.map((chapter, i) => (
                  <li key={chapter.id}>
                    <button type="button" className="nf-ep" data-chapter={chapter.id} onClick={() => onPlay(chapter.id)}>
                      <span className="nf-ep__n" aria-hidden>
                        {i + 1}
                      </span>
                      <span className="nf-ep__words">
                        <b>{chapter.title}</b>
                        {chapter.words && <span>{chapter.words}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
