import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowUp,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleArrowUp,
  Clock,
  File,
  House,
  LayoutGrid,
  List,
  Maximize2,
  MessageCircle,
  Minimize2,
  PanelsTopLeft,
  PanelTop,
  Play,
  Plus,
  Search,
  Sparkle,
  Star,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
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
// see multiple documents for viewing"; 9 Dec: "Please get Figma app design perfect", with six pictures of Figma's
// desktop app on his Mac). Drawn from those pictures, measure for measure, in Figma's dark:
//   - along the top, Figma's tab row: the window's lights, the home button, a tab for each document open (Figma's
//     blue play mark, its name, a cross), the + and, at the far right, the panel glyph;
//   - the home, as Figma's Recents is: the left rail (the team, Shrug, with Free and the bell; Search; Recents, which
//     is where we are, Drafts, Community, All folders, Resources, Trash; "See what’s included"; Starred, with the
//     Team folder; Upgrade at the foot); along the top the back and forward arrows, "Recents", and the pills Design,
//     FigJam, Slides, Make, Spec, More; "Describe your idea and make it come to life" and its prompt; the tabs Recently
//     viewed, Shared files, Shared folders, and the filters at the right; then the documents, a card each (the first
//     slide, the play mark of a prototype, the name, and when this visitor last viewed it, kept in their browser and
//     said only once they have). A card hovered has Figma's blue ring and its star. What would need a Figma account
//     (searching, the other places, making a file, upgrading) is drawn and does nothing: there is nowhere for it to go;
//   - a document opened: first Figma's opening, black with its small mark and a thin bar; then presentation mode.
//     Its bar: the Figma mark and the comments bubble at the left, the name with its chevron in the middle, at the
//     right the viewer, Share prototype, the options and the expand glyph. The slide as large as fits on black, the
//     pager "‹ 3 / 36 ›" under it, Restart with R at the bottom right. Left alone a moment, the bar, the pager and
//     Restart fade, leaving the slide on black, as Figma's do; a move of the pointer brings them back. The arrow keys,
//     Space, Page Up and Down, Home and End step, R restarts, a click on the slide's right half goes on and on its
//     left half back. The expand glyph takes the whole screen (or the whole page) and Escape comes back.
//
// A document's slides are its pages, drawn as Preview draws them (apps/Preview.tsx, `useShown`): a PDF's by pdf.js,
// Notable Owners' as the pictures of its pages kept with the site. The documents are Settings' to set: a name and a
// PDF (data/figma.ts, src/content/figma.ts). Figma's own face and colours, the same in the desk's light and dark.

/** A document as a paper, which is what Preview's pages are drawn from. */
const paperOf = (doc: FigmaDoc): Paper => (doc.pdf ? pdfPaper(`figma:${doc.id}`, doc.name, doc.pdf) : { ...notableOwners, id: `figma:${doc.id}`, name: doc.name })

/** The team, as the rail and the filter name it (Dom's pictures have his own; this is Shrug's). */
const TEAM = 'Shrug'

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
  /** The documents that have been through Figma's opening since their tab opened: back to one, it is straight there. */
  const opened = useRef(new Set<string>())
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
    opened.current.clear()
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
    opened.current.delete(id)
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
        <House size={16} strokeWidth={1.5} aria-hidden />
      </button>
      {tabs.flatMap((id) => {
        const one = docs.find((d) => d.id === id)
        if (!one) return []
        return [
          <span key={id} className="fgtab" data-on={on === id || undefined} data-tab={id}>
            <button type="button" className="fgtab__name" aria-current={on === id ? 'page' : undefined} onClick={() => setOn(id)}>
              <Play className="fgtab__mark" size={14} strokeWidth={1.5} aria-hidden />
              <span>{one.name}</span>
            </button>
            <button type="button" className="fgtab__shut" aria-label={`Close ${one.name}`} onClick={() => shut(id)}>
              <X size={14} strokeWidth={1.5} aria-hidden />
            </button>
          </span>,
        ]
      })}
      {/* (Figma's new tab, and its panel glyph at the far right: drawn, and here nothing to do) */}
      <span className="fgtabs__plus" aria-hidden>
        <Plus size={16} strokeWidth={1.5} />
      </span>
      <span className="fgtabs__panel" aria-hidden>
        <PanelTop size={16} strokeWidth={1.5} />
      </span>
    </nav>
  )

  const now = Date.now()
  return (
    <Window className="app fgwin" data-presenting={doc ? '' : undefined} lightsSize="large" lead={row} body={{ className: 'fgwin__body' }}>
      <div className="fghome" ref={home} data-autofocus tabIndex={-1} hidden={!!doc} role="region" aria-label="Home">
        <Rail />
        <div className="fgmain">
          <div className="fgmain__top">
            <span className="fgmain__arrows" aria-hidden>
              <ChevronLeft size={16} strokeWidth={1.5} />
              <ChevronRight size={16} strokeWidth={1.5} />
            </span>
            <h1 className="fgmain__head">Recents</h1>
            <span className="fgpills" aria-hidden>
              {PILLS.map(([name, mark]) => (
                <span key={name} className="fgpills__one">
                  {mark}
                  {name}
                </span>
              ))}
              <span className="fgpills__one">
                More <ChevronDown size={10} strokeWidth={1.5} />
              </span>
            </span>
          </div>
          <div className="fgidea" aria-hidden>
            <div className="fgidea__head">
              Describe your idea and make it come to life <span className="fgidea__ai">AI</span>
              <X className="fgidea__shut" size={16} strokeWidth={1.5} />
            </div>
            <div className="fgidea__ask">
              <Sparkle size={16} strokeWidth={1.25} />
              <span className="fgidea__words">Create a static shader fill that resembles curved stripes. The result should feature smooth parallel bands that bend and weave organically across the canvas. I want the</span>
              <span className="fgidea__go">
                Design a file <ArrowUp size={12} strokeWidth={1.5} />
              </span>
            </div>
          </div>
          <div className="fgfiles">
            <div className="fgfiles__bar" aria-hidden>
              <span className="fgfiles__tab" data-on>
                Recently viewed
              </span>
              <span className="fgfiles__tab">Shared files</span>
              <span className="fgfiles__tab">Shared folders</span>
              <span className="fgfiles__gap" />
              <span className="fgfiles__pick">
                <span className="fgavatar fgavatar--team fgavatar--small">{TEAM[0]}</span>
                {TEAM} <ChevronDown size={10} strokeWidth={1.5} />
              </span>
              <span className="fgfiles__pick">
                All files <ChevronDown size={10} strokeWidth={1.5} />
              </span>
              <span className="fgfiles__view">
                <span data-on>
                  <LayoutGrid size={14} strokeWidth={1.5} />
                </span>
                <span>
                  <List size={14} strokeWidth={1.5} />
                </span>
              </span>
            </div>
            {docs.length ? (
              <ul className="fghome__grid" aria-label="Recently viewed">
                {docs.map((one) => (
                  <li key={one.id}>
                    <button type="button" className="fgcard" data-doc={one.id} onClick={() => show(one.id)}>
                      <span className="fgcard__thumb">
                        <Thumb doc={one} />
                        <span className="fgcard__star" aria-hidden>
                          <Star size={12} strokeWidth={1.5} />
                        </span>
                      </span>
                      <span className="fgcard__foot">
                        <Play className="fgcard__kind" size={16} strokeWidth={1.5} aria-hidden />
                        <span className="fgcard__name">{one.name}</span>
                        {viewed[one.id] !== undefined && <span className="fgcard__when">{viewedAgo(viewed[one.id]!, now)}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="fghome__none">There are no files here yet.</p>
            )}
          </div>
          <span className="fghelp" aria-hidden>
            ?
          </span>
        </div>
      </div>
      {doc && (
        <Present
          key={doc.id}
          doc={doc}
          fresh={!opened.current.has(doc.id)}
          onOpened={() => opened.current.add(doc.id)}
          at={at[doc.id] ?? 0}
          onAt={(n) => setAt((was) => ({ ...was, [doc.id]: n }))}
        />
      )}
    </Window>
  )
}

/** Figma's left rail, as Dom's pictures have it: Recents is where we are; the rest is drawn and does nothing. */
function Rail() {
  const item = (icon: ReactNode, name: string, here?: boolean) => (
    <li className="fgrail__item" aria-current={here ? 'page' : undefined}>
      {icon}
      {name}
    </li>
  )
  return (
    <div className="fgrail">
      <div className="fgrail__team" aria-hidden>
        <span className="fgavatar fgavatar--team">{TEAM[0]}</span>
        <span className="fgrail__name">{TEAM}</span>
        <ChevronDown size={10} strokeWidth={1.5} />
        <span className="fgrail__free">Free</span>
        <Bell className="fgrail__bell" size={16} strokeWidth={1.5} />
      </div>
      <div className="fgrail__search" aria-hidden>
        <Search size={16} strokeWidth={1.5} />
        Search
      </div>
      <ul className="fgrail__list" aria-label="Places">
        {item(<Clock size={16} strokeWidth={1.5} aria-hidden />, 'Recents', true)}
        {item(<File size={16} strokeWidth={1.5} aria-hidden />, 'Drafts')}
        {item(<CommunityMark />, 'Community')}
        {item(<LayoutGrid size={16} strokeWidth={1.5} aria-hidden />, 'All folders')}
        {item(<PanelsTopLeft size={16} strokeWidth={1.5} aria-hidden />, 'Resources')}
        {item(<Trash2 size={16} strokeWidth={1.5} aria-hidden />, 'Trash')}
      </ul>
      <div className="fgrail__plan" aria-hidden>
        <span>
          See what’s included
          <span className="fgrail__quiet">Your plan and usage</span>
        </span>
        <ChevronRight size={16} strokeWidth={1.5} />
      </div>
      <div className="fgrail__starred" aria-hidden>
        <ChevronDown size={10} strokeWidth={2} />
        Starred
      </div>
      <div className="fgrail__item" aria-hidden>
        <FolderMark />
        Team folder
      </div>
      <span className="fgrail__upgrade" aria-hidden>
        <CircleArrowUp size={16} strokeWidth={1.5} />
        Upgrade
      </span>
    </div>
  )
}

/** Figma's Community glyph: a figure over an open box. */
function CommunityMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" aria-hidden>
      <circle cx="8" cy="3.6" r="1.9" />
      <path d="M2.5 7.2 8 5.8l5.5 1.4v5.4L8 14.2l-5.5-1.6zM2.5 7.2 8 8.8l5.5-1.6M8 8.8v5.4" />
    </svg>
  )
}

/** The Team folder's glyph: a filled folder, in Figma's pale slate. */
function FolderMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
      <path d="M1.5 4a1 1 0 0 1 1-1h3.6l1.4 1.4h6a1 1 0 0 1 1 1V13a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z" fill="#afbcce" />
      <path d="M5 11.2h6" stroke="#5c6670" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

/** The mark of each of Figma's products on its pill: its own colour, its own glyph. */
const square = (fill: string, glyph: ReactNode, ink = '#fff') => (
  <svg className="fgpills__mark" width="16" height="16" viewBox="0 0 16 16" aria-hidden>
    <rect width="16" height="16" rx="3.5" fill={fill} />
    <g fill="none" stroke={ink} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
      {glyph}
    </g>
  </svg>
)
const PILLS: [string, ReactNode][] = [
  ['Design', square('#118ce2', <path d="M4.2 4.6 10.3 3.6l2.1 4.3-4.6 4.6-4.3-2.1zM4.2 4.6l3 3m.6.4a.9.9 0 1 0 0-.01" />)],
  ['FigJam', square('#8a3aee', <path d="M4.3 4.3h7.4v4.4l-3 3H4.3zM11.7 8.7H8.7v3" />)],
  ['Slides', square('#ee4f08', <path d="M3.8 4.2h8.4v6.2H3.8zM5.6 10.4l-.4 1.6m5.2-1.6.4 1.6M5.8 6.4h1.4" />)],
  ['Make', square('#ffffff', <path d="M8 3.2c-1.4 1.6-1.4 3.2 0 4.8s1.4 3.2 0 4.8M3.2 8c1.6 1.4 3.2 1.4 4.8 0s3.2-1.4 4.8 0" />, '#111')],
  ['Spec', square('#677899', <path d="M5 3.4h6v9.2H5zM6.6 6h2.8M6.6 8h2.8M6.6 10h2.8" />)],
]

/** Figma's own mark, its five shapes, as the presentation bar has it at the left. */
function FigmaMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={(size * 38) / 57} height={size} viewBox="0 0 38 57" aria-hidden>
      <path d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z" fill="#1abcfe" />
      <path d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z" fill="#0acf83" />
      <path d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z" fill="#ff7262" />
      <path d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z" fill="#f24e1e" />
      <path d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z" fill="#a259ff" />
    </svg>
  )
}

/** The options glyph of the presentation bar: two sliders, upright. */
function OptionsMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" aria-hidden>
      <path d="M5 2v7.4M5 12.6V14M11 2v1.4M11 6.6V14" />
      <circle cx="5" cy="11" r="1.6" />
      <circle cx="11" cy="5" r="1.6" />
    </svg>
  )
}

/** A document's first slide, as its card shows it. */
function Thumb({ doc }: { doc: FigmaDoc }) {
  const cover = useCover(doc.pdf)
  if (!doc.pdf) {
    const first = NOTABLE_OWNERS_PAGES[0]
    return first ? <img src={first.src} srcSet={first.set} sizes="400px" alt="" decoding="async" draggable={false} /> : null
  }
  return cover ? <img src={cover} alt="" data-cover decoding="async" draggable={false} /> : null
}

/** How long Figma's opening shows, at the least, as a document opens. */
const OPENING = 700
/** How long the pointer is still before the bar, the pager and Restart fade. */
const STILL = 2500

/** A document in presentation mode: its bar, its slide, the pager and Restart. In full screen the same, without the bar. */
function Present({ doc, fresh, onOpened, at, onAt }: { doc: FigmaDoc; fresh: boolean; onOpened: () => void; at: number; onAt: (n: number) => void }) {
  const paper = useMemo(() => paperOf(doc), [doc])
  const shown = useShown(paper, 0)
  const leaves = shown.is === 'pages' ? shown.leaves : null
  const [full, setFull] = useState(false)
  const el = useRef<HTMLDivElement>(null)
  // Figma's opening: black, its small mark and a thin bar, until the slides are there (and a moment at the least)
  const [waited, setWaited] = useState(!fresh)
  useEffect(() => {
    if (waited) return
    const done = window.setTimeout(() => setWaited(true), OPENING)
    return () => window.clearTimeout(done)
  }, [waited])
  // (back to a document already opened, it is straight there, its slides drawn as they come, as Figma's are)
  const [first] = useState(fresh)
  const opening = first && (!waited || shown.is === 'loading')
  useEffect(() => {
    if (!opening) onOpened()
  }, [opening]) // eslint-disable-line react-hooks/exhaustive-deps

  // The bar, the pager and Restart: there while the pointer moves, faded when it has been still a moment
  const [chrome, setChrome] = useState(true)
  const still = useRef(0)
  const over = useRef(false)
  const wake = (hold?: boolean) => {
    setChrome(true)
    window.clearTimeout(still.current)
    if (!hold) still.current = window.setTimeout(() => setChrome(false), STILL)
  }
  useEffect(() => {
    if (!opening) wake()
    return () => window.clearTimeout(still.current)
  }, [opening]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!full) el.current?.focus({ preventScroll: true })
  }, [full])
  const count = leaves?.length ?? 0
  const n = count ? Math.min(at, count - 1) : 0
  const to = (next: number) => count && onAt(Math.max(0, Math.min(count - 1, next)))
  const step = { count, n, to, leaf: leaves?.[n] ?? null }

  return (
    <div
      className="fgpres"
      ref={el}
      tabIndex={-1}
      role="region"
      aria-label={doc.name}
      data-presenting={doc.id}
      data-opening={opening || undefined}
      data-chrome={opening ? undefined : chrome ? 'shown' : 'hidden'}
      onKeyDown={(e) => keys(e, step)}
      onPointerMove={(e) => {
        // (over the bar, the pager or Restart they stay)
        over.current = !!(e.target as HTMLElement).closest?.('.fgpres__bar, .fgpill, .fgrestart, .fgstage__leave')
        wake(over.current)
      }}
      onPointerLeave={() => wake()}
      onFocus={(e) => {
        // (the keyboard on one of them brings them back)
        if ((e.target as HTMLElement).matches(':focus-visible') && (e.target as HTMLElement).closest('.fgpres__bar, .fgpill, .fgrestart, .fgstage__leave')) wake(true)
      }}
    >
      {opening ? (
        <div className="fgopen" role="status" aria-label={`Opening ${doc.name}`}>
          <svg className="fgopen__mark" width="22" height="12" viewBox="0 0 22 12" fill="none" stroke="#fff" strokeWidth="1.6" aria-hidden>
            <rect x="0.8" y="0.8" width="20.4" height="10.4" rx="5.2" />
            <path d="M9 1v10" />
          </svg>
          <span className="fgopen__bar" aria-hidden>
            <span />
          </span>
        </div>
      ) : (
        <>
          <div className="fgpres__bar">
            <span className="fgpres__side" aria-hidden>
              <span className="fgpres__glyph">
                <FigmaMark />
              </span>
              <span className="fgpres__glyph">
                <MessageCircle size={20} strokeWidth={1.5} />
              </span>
            </span>
            <span className="fgpres__name">
              <span>{doc.name}</span>
              <ChevronDown size={16} strokeWidth={1.5} aria-hidden />
            </span>
            <span className="fgpres__side fgpres__side--end">
              <span className="fgpres__viewer" aria-hidden>
                <span className="fgavatar fgavatar--me">{TEAM[0].toLowerCase()}</span>
                <span className="fgpres__more">
                  <ChevronDown size={12} strokeWidth={1.5} />
                </span>
              </span>
              <span className="fgpres__share" aria-hidden>
                Share prototype
              </span>
              <span className="fgpres__glyph fgpres__options" aria-hidden>
                <OptionsMark />
              </span>
              <button type="button" className="fgpres__glyph fgpres__icon" aria-label="Full screen" data-figma-expand onClick={() => setFull(true)}>
                <Maximize2 size={16} strokeWidth={1.5} aria-hidden />
              </button>
            </span>
          </div>
          {full ? (
            <Full name={doc.name} onLeave={() => setFull(false)}>
              {(size) => <Stage {...step} size={size} said={shown.is} quiet={!chrome} full onLeave={() => setFull(false)} />}
            </Full>
          ) : (
            <Fitted>{(size) => <Stage {...step} size={size} said={shown.is} quiet={!chrome} />}</Fitted>
          )}
        </>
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

/** Figma's margins round the slide: a little over it, the pager's room under it, and at its sides. */
const TOP = 10
const FOOT = 60
const SIDE = 24

/** The slide, as large as it fits, on black; the pager at the foot, and Restart at the bottom right. */
function Stage({ count, n, to, leaf, size, said, quiet, full, onLeave }: Step & { size: { w: number; h: number }; said: string; quiet: boolean; full?: boolean; onLeave?: () => void }) {
  const scale = leaf ? Math.max(0.05, Math.min((size.w - SIDE * 2) / leaf.w, (size.h - TOP - FOOT) / leaf.h)) : 1
  /** A click on the slide's right half goes on; on its left half, back. */
  const pressed = (e: ReactMouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    to(e.clientX >= r.left + r.width / 2 ? n + 1 : n - 1)
  }
  return (
    <div className="fgstage" data-full={full || undefined} data-quiet={quiet || undefined}>
      {leaf ? (
        <div className="fgslide" data-slide={n + 1} style={{ width: Math.round(leaf.w * scale), height: Math.round(leaf.h * scale) }} onClick={pressed}>
          {leaf.draw(scale, null)}
        </div>
      ) : said === 'loading' ? null : (
        <p className="fgstage__said">This file couldn’t be opened.</p>
      )}
      {full && (
        <button type="button" className="fgpres__glyph fgpres__icon fgstage__leave" aria-label="Exit full screen" onClick={onLeave}>
          <Minimize2 size={16} strokeWidth={1.5} aria-hidden />
        </button>
      )}
      {count > 0 && (
        <>
          <div className="fgpill">
            <button type="button" aria-label="Previous" aria-disabled={n === 0 || undefined} onClick={() => to(n - 1)}>
              <ChevronLeft size={16} strokeWidth={1.5} aria-hidden />
            </button>
            <span className="fgpill__at" aria-live="polite" data-figma-at>
              <span className="sr-only">Slide </span>
              {n + 1} / {count}
            </span>
            <button type="button" aria-label="Next" aria-disabled={n === count - 1 || undefined} onClick={() => to(n + 1)}>
              <ChevronRight size={16} strokeWidth={1.5} aria-hidden />
            </button>
          </div>
          <button type="button" className="fgrestart" data-figma-restart aria-keyshortcuts="R" onClick={() => to(0)}>
            <Undo2 size={14} strokeWidth={1.5} aria-hidden />
            Restart <kbd aria-hidden>R</kbd>
          </button>
        </>
      )}
    </div>
  )
}
