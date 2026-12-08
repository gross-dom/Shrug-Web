import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent as ReactMouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, House, Maximize2, Minimize2, X } from 'lucide-react'
import { DOCS, type FigmaDoc } from '../data/figma'
import { NOTABLE_OWNERS_PAGES } from '../data/notable-owners'
import { Window } from '../kit/window'
import { useThen } from '../os/era'
import { notableOwners, type Paper } from '../os/papers'
import { pdfPaper, useCover } from '../os/pdf-paper'
import { useStore } from '../os/store'
import { wm } from '../os/wm'
import { EraNotYet } from './EraNotYet'
import { useShown, type Leaf } from './Preview'
import '../styles/desk/figma.css'

// Figma (Dom, 8 Dec: "New app: Figma. Clone Figma presentation mode, with a home button and view that lets the user
// see multiple documents for viewing"), after Figma's desktop app as his three pictures show it:
//   - along the top of the window, Figma's row of tabs: the home button first, then a tab for each document that is
//     open, its name and a cross that shuts it. The window's lights are at the row's left, as they are in Figma's;
//   - the home: the documents there are to view, a card each, as Figma's home sets out its files: the first slide,
//     and the name under it. A line under the name says when this visitor last viewed it, kept in their own browser,
//     and only once they have (nothing else is said of a document that would not be true of it). Figma's left rail
//     is left out: with one list of documents it would have nothing to choose between;
//   - a document opened: presentation mode. A dark bar with the document's name in its middle and the expand icon at
//     its right; the slide as large as it fits, on black; at the foot the pill, "‹ 1 / 30 ›", whose arrows step; and
//     Restart, with R, at the bottom right. The arrow keys, Space (and Shift with it, back), Page Up and Down, Home
//     and End step too, R restarts, and a click on the slide's right half goes on, on its left half back, as Figma's
//     does. The expand icon has the slide take the whole screen, where the browser gives it (or the whole page,
//     where it does not), as Preview's Full Screen does; Escape, or the icon again, comes back.
//
// A document's slides are its pages, drawn as Preview draws them (apps/Preview.tsx, `useShown`): a PDF's by pdf.js,
// Notable Owners' as the pictures of its pages kept with the site. The documents are Settings' to set: a name and a
// PDF (data/figma.ts, src/content/figma.ts).
//
// Figma's own colours: its tab row and presentation bar in #2c2c2c, its home white, the slide on black. The site's
// own face. The same in the desk's light and dark, as Netflix and YouTube keep theirs.

/** A document as a paper, which is what Preview's pages are drawn from. */
const paperOf = (doc: FigmaDoc): Paper => (doc.pdf ? pdfPaper(`figma:${doc.id}`, doc.name, doc.pdf) : { ...notableOwners, id: `figma:${doc.id}`, name: doc.name })

// ---- When this visitor last viewed each document: theirs, kept in their own browser, as Netflix's My List is
const KEPT = 'shrug:figma.v1'
function readViewed(): Record<string, number> {
  try {
    const got = JSON.parse(window.localStorage.getItem(KEPT) ?? 'null') as { viewed?: unknown } | null
    const viewed = got?.viewed
    if (!viewed || typeof viewed !== 'object') return {}
    return Object.fromEntries(Object.entries(viewed as Record<string, unknown>).filter((pair): pair is [string, number] => typeof pair[1] === 'number' && Number.isFinite(pair[1])))
  } catch {
    return {}
  }
}
function keepViewed(viewed: Record<string, number>) {
  try {
    window.localStorage.setItem(KEPT, JSON.stringify({ viewed }))
  } catch {
    // No storage: it is known for as long as the page is open
  }
}
/** How long ago, as Figma's home says it under a file. */
function viewedAgo(at: number, now: number) {
  const minutes = Math.floor((now - at) / 60000)
  if (minutes < 1) return 'Viewed just now'
  if (minutes < 60) return `Viewed ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `Viewed ${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `Viewed ${days} ${days === 1 ? 'day' : 'days'} ago`
  const months = Math.floor(days / 30)
  return months < 12 ? `Viewed ${months} ${months === 1 ? 'month' : 'months'} ago` : 'Viewed over a year ago'
}

export function FigmaApp() {
  // (in 2002, Change Era, where design is paused, it is not there: asked for by an address, it says so)
  return useThen() ? <EraNotYet name="Figma" /> : <FigmaToday />
}

function FigmaToday() {
  // (the documents as the window opens: Settings' changes begin the window again, os/content.ts)
  const [docs] = useState(() => DOCS.now)
  /** The documents open in tabs, in the order they were opened, and the one in front (null: the home). */
  const [tabs, setTabs] = useState<string[]>([])
  const [on, setOn] = useState<string | null>(null)
  /** The slide each open document is at. */
  const [at, setAt] = useState<Record<string, number>>({})
  const [viewed, setViewed] = useState(readViewed)
  const home = useRef<HTMLDivElement>(null)
  /** The card of the document last shut: the keyboard goes back to it. */
  const back = useRef<string | null>(null)

  // (closed, the window opens on its home again, with no tabs: os/reopen.ts)
  const open = useStore(wm, (s) => s.wins.figma.open)
  useEffect(() => {
    if (open) return
    setTabs([])
    setOn(null)
    setAt({})
  }, [open])

  const doc = on ? (docs.find((one) => one.id === on) ?? null) : null
  const show = (id: string) => {
    setTabs((now) => (now.includes(id) ? now : [...now, id]))
    setOn(id)
    const next = { ...readViewed(), [id]: Date.now() }
    keepViewed(next)
    setViewed(next)
  }
  const goHome = () => {
    back.current = on
    setOn(null)
  }
  const shut = (id: string) => {
    const left = tabs.filter((one) => one !== id)
    setTabs(left)
    setAt((was) => Object.fromEntries(Object.entries(was).filter(([one]) => one !== id)))
    if (on === id) {
      back.current = id
      setOn(null)
    }
  }
  // (back on the home, the keyboard is on the card of the document that was in front)
  useEffect(() => {
    if (on || !back.current) return
    const card = home.current?.querySelector<HTMLElement>(`[data-doc="${CSS.escape(back.current)}"]`)
    back.current = null
    ;(card ?? home.current)?.focus({ preventScroll: true })
  }, [on])

  const row = (
    <nav className="fgtabs" aria-label="Tabs">
      <button type="button" className="fgtabs__home" aria-current={!on ? 'page' : undefined} aria-label="Home" data-figma-home onClick={goHome}>
        <House size={16} strokeWidth={1.8} aria-hidden />
      </button>
      {tabs.flatMap((id) => {
        const one = docs.find((d) => d.id === id)
        if (!one) return []
        return [
          <span key={id} className="fgtab" data-on={on === id || undefined} data-tab={id}>
            <button type="button" className="fgtab__name" aria-current={on === id ? 'page' : undefined} onClick={() => setOn(id)}>
              {one.name}
            </button>
            <button type="button" className="fgtab__shut" aria-label={`Close ${one.name}`} onClick={() => shut(id)}>
              <X size={12} strokeWidth={2} aria-hidden />
            </button>
          </span>,
        ]
      })}
    </nav>
  )

  const now = Date.now()
  return (
    <Window className="app fgwin" data-presenting={doc ? '' : undefined} lightsSize="large" lead={row} body={{ className: 'fgwin__body' }}>
      <div className="fghome" ref={home} data-autofocus tabIndex={-1} hidden={!!doc} role="region" aria-label="Home">
        <h1 className="fghome__head">Files</h1>
        {docs.length ? (
          <ul className="fghome__grid">
            {docs.map((one) => (
              <li key={one.id}>
                <button type="button" className="fgcard" data-doc={one.id} onClick={() => show(one.id)}>
                  <span className="fgcard__thumb">
                    <Thumb doc={one} />
                  </span>
                  <span className="fgcard__name">{one.name}</span>
                  {viewed[one.id] !== undefined && <span className="fgcard__when">{viewedAgo(viewed[one.id]!, now)}</span>}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="fghome__none">There are no files here yet.</p>
        )}
      </div>
      {doc && <Present key={doc.id} doc={doc} at={at[doc.id] ?? 0} onAt={(n) => setAt((was) => ({ ...was, [doc.id]: n }))} />}
    </Window>
  )
}

/** A document's first slide, as its card shows it. */
function Thumb({ doc }: { doc: FigmaDoc }) {
  const cover = useCover(doc.pdf)
  if (!doc.pdf) {
    const first = NOTABLE_OWNERS_PAGES[0]
    return first ? <img src={first.src} srcSet={first.set} sizes="320px" alt="" decoding="async" draggable={false} /> : null
  }
  return cover ? <img src={cover} alt="" data-cover decoding="async" draggable={false} /> : null
}

/** A document in presentation mode: its bar, its slide, the pill and Restart. In full screen the same, without the bar. */
function Present({ doc, at, onAt }: { doc: FigmaDoc; at: number; onAt: (n: number) => void }) {
  const paper = useMemo(() => paperOf(doc), [doc])
  const shown = useShown(paper, 0)
  const leaves = shown.is === 'pages' ? shown.leaves : null
  const [full, setFull] = useState(false)
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!full) el.current?.focus({ preventScroll: true })
  }, [full])
  const count = leaves?.length ?? 0
  const n = count ? Math.min(at, count - 1) : 0
  const to = (next: number) => count && onAt(Math.max(0, Math.min(count - 1, next)))
  const step = { count, n, to, leaf: leaves?.[n] ?? null }

  return (
    <div className="fgpres" ref={el} tabIndex={-1} role="region" aria-label={doc.name} data-presenting={doc.id} onKeyDown={(e) => keys(e, step)}>
      <div className="fgpres__bar">
        <span className="fgpres__name">{doc.name}</span>
        <button type="button" className="fgpres__icon" aria-label="Full screen" data-figma-expand onClick={() => setFull(true)}>
          <Maximize2 size={16} strokeWidth={1.8} aria-hidden />
        </button>
      </div>
      {full ? (
        <Full name={doc.name} onLeave={() => setFull(false)}>
          {(size) => <Stage {...step} size={size} said={shown.is} full onLeave={() => setFull(false)} />}
        </Full>
      ) : (
        <Fitted>{(size) => <Stage {...step} size={size} said={shown.is} />}</Fitted>
      )}
    </div>
  )
}

interface Step {
  count: number
  n: number
  to: (n: number) => void
  leaf: Leaf | null
}

/** The keys of presentation mode, as Figma's are. */
function keys(e: KeyboardEvent<HTMLElement>, { count, n, to }: Step) {
  if (!count || e.metaKey || e.ctrlKey || e.altKey) return
  const k = e.key
  if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey)) return e.preventDefault(), to(n + 1)
  if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp' || (k === ' ' && e.shiftKey)) return e.preventDefault(), to(n - 1)
  if (k === 'Home') return e.preventDefault(), to(0)
  if (k === 'End') return e.preventDefault(), to(count - 1)
  if (k === 'r' || k === 'R') return e.preventDefault(), to(0)
}

/** The room under the bar, measured: the stage is drawn to it. (Measured as it is laid out, not as it is drawn: a
 * window can be drawn smaller than it is laid out.) */
function Fitted({ children }: { children: (size: { w: number; h: number }) => JSX.Element }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setSize((was) => (was.w === el.clientWidth && was.h === el.clientHeight ? was : { w: el.clientWidth, h: el.clientHeight }))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return (
    <div className="fgpres__room" ref={box}>
      {size.w > 0 && children(size)}
    </div>
  )
}

/** The whole screen, where the browser gives it; where it does not, the whole page. Escape leaves. */
function Full({ name, onLeave, children }: { name: string; onLeave: () => void; children: (size: { w: number; h: number }) => JSX.Element }) {
  const el = useRef<HTMLDivElement>(null)
  const [screen, setScreen] = useState({ w: window.innerWidth, h: window.innerHeight })
  const leave = useRef(onLeave)
  leave.current = onLeave
  useEffect(() => {
    const node = el.current
    node?.focus()
    let whole = false
    void node
      ?.requestFullscreen?.()
      .then(() => (whole = true))
      .catch(() => {})
    const changed = () => {
      if (whole && !document.fullscreenElement) leave.current()
    }
    const sized = () => setScreen({ w: window.innerWidth, h: window.innerHeight })
    document.addEventListener('fullscreenchange', changed)
    window.addEventListener('resize', sized)
    return () => {
      document.removeEventListener('fullscreenchange', changed)
      window.removeEventListener('resize', sized)
      if (document.fullscreenElement === node) void document.exitFullscreen?.().catch(() => {})
    }
  }, [])
  return createPortal(
    <div
      ref={el}
      className="fgfull"
      role="dialog"
      aria-modal
      aria-label={`${name}, full screen`}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'Escape') return e.preventDefault(), e.stopPropagation(), onLeave()
        // (the slide's keys are the presentation's, which this is inside of in the page's tree)
      }}
    >
      {children(screen)}
    </div>,
    // (over the whole desktop, and inside it, where the desktop's own controls begin from nothing)
    document.querySelector('.os') ?? document.body,
  )
}

/** Where the pill and Restart stand under the slide, and the margin round it: Figma's. */
const FOOT = 56
const SIDE = 24

/** The slide, as large as it fits, on black; the pill at the foot, and Restart at the bottom right. */
function Stage({ count, n, to, leaf, size, said, full, onLeave }: Step & { size: { w: number; h: number }; said: string; full?: boolean; onLeave?: () => void }) {
  const scale = leaf ? Math.max(0.05, Math.min((size.w - SIDE * 2) / leaf.w, (size.h - FOOT * 2) / leaf.h)) : 1
  /** A click on the slide's right half goes on; on its left half, back. */
  const pressed = (e: ReactMouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    to(e.clientX >= r.left + r.width / 2 ? n + 1 : n - 1)
  }
  return (
    <div className="fgstage" data-full={full || undefined}>
      {leaf ? (
        <div className="fgslide" data-slide={n + 1} style={{ width: Math.round(leaf.w * scale), height: Math.round(leaf.h * scale) }} onClick={pressed}>
          {leaf.draw(scale, null)}
        </div>
      ) : said === 'loading' ? null : (
        <p className="fgstage__said">This file couldn’t be opened.</p>
      )}
      {full && (
        <button type="button" className="fgpres__icon fgstage__leave" aria-label="Exit full screen" onClick={onLeave}>
          <Minimize2 size={16} strokeWidth={1.8} aria-hidden />
        </button>
      )}
      {count > 0 && (
        <>
          <div className="fgpill">
            <button type="button" aria-label="Previous" aria-disabled={n === 0 || undefined} onClick={() => to(n - 1)}>
              <ChevronLeft size={16} strokeWidth={2} aria-hidden />
            </button>
            <span className="fgpill__at" aria-live="polite" data-figma-at>
              <span className="sr-only">Slide </span>
              {n + 1} / {count}
            </span>
            <button type="button" aria-label="Next" aria-disabled={n === count - 1 || undefined} onClick={() => to(n + 1)}>
              <ChevronRight size={16} strokeWidth={2} aria-hidden />
            </button>
          </div>
          <button type="button" className="fgrestart" data-figma-restart aria-keyshortcuts="R" onClick={() => to(0)}>
            Restart <kbd aria-hidden>R</kbd>
          </button>
        </>
      )}
    </div>
  )
}
