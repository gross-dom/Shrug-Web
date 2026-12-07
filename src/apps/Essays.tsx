import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { ESSAYS, type Essay, type EssayBlock } from '../data/essays'
import { Window } from '../kit/window'
import { APPS } from '../os/apps'
import { formatter } from '../os/dates'
import { useThen } from '../os/era'
import { useStore } from '../os/store'
import { readEssay } from '../os/essay-paper'
import { useCover } from '../os/pdf-paper'
import { ALIGNS, BLANK, clean, keepDoc, newDoc, openDoc, removeDoc, showBrowser, styleOf, STYLES, writeDocs, type Align, type Doc, type StyleId } from '../os/write-docs'
import { EraNotYet } from './EraNotYet'
import '../styles/desk/essays.css'

// Write (Dom, 1 Dec: "New app called Write which is the actual mac app 'Pages' to contain Essays, change the
// background app colour to blue"). Its window is Pages' own, as Apple's Pages User Guide for Mac draws it
// (styles/desk/essays.css says which pictures each measure was read from): the toolbar across its head, its
// buttons under their names; a white US Letter page on Pages' grey, and another under it where the words run
// on; the Format sidebar at its right; the word count at its foot.
//
// It holds Shrug's essays (data/essays.ts), each drawn as a Pages document, and lists them as Pages lists
// documents: the first page of each, small, over its name and its date. Shrug has supplied none yet, so there
// is nothing to list, and Write opens on a blank document, "Untitled", as Pages does when it has nothing to
// open. A visitor can really write in it: what they type is kept in their own browser (os/write-docs.ts), a new
// one is begun from the File menu (New) or the list, and the list (File, Open…) has every one to come back to.
//
// What works is what can honestly work here: the paragraph's style, bold, italic, underline and struck
// through, the alignment, the size of the words, a page break, the zoom, the two sidebars, and the word count.
// Everything else Pages has in those places is drawn where it is, and is dim and says it is unavailable, as
// Pages dims what cannot be used. Today's alone: 2002 has no such window, and a phone has none either.

/** US Letter, in points, which at 100% are pixels: 8.5 by 11 inches, an inch of margin all round, and the gap
 * the grey shows between one page and the next. */
const PAGE = { wide: 612, tall: 792, margin: 72, gap: 14 }
const PITCH = PAGE.tall + PAGE.gap
/** The tallest a picture in an essay is set, in points. */
const PICTURE_MOST = 360
const ZOOMS = [50, 75, 100, 125, 150, 200]
/** The least distance between one of the toolbar's buttons and the next: Pages' own, between one name and the next. */
const TOOL_GAP = 20

// ---- The toolbar's glyphs, drawn here after Pages' own (a 20-point box, a line 1.3 thick)

const G = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
)
const GLYPHS: Record<string, ReactNode> = {
  view: <G><rect x="2.5" y="4" width="15" height="12" rx="2.2" /><path d="M7.5 4v12" /><path d="M4.4 7h1.4M4.4 9.3h1.4" strokeWidth="1" /></G>,
  add: <G><rect x="3.5" y="3.5" width="13" height="13" rx="2.4" /><path d="M10 7v6M7 10h6" /></G>,
  insert: <G><circle cx="5.2" cy="5.6" r="2" fill="currentColor" stroke="none" /><path d="M9.5 5.6h7.5M3 10.2h14M3 14.2h14" /></G>,
  table: <G><rect x="2.5" y="4" width="15" height="12" rx="2" /><path d="M2.5 8h15M2.5 12h15M7.5 4v12M12.5 4v12" /></G>,
  chart: <G><circle cx="10" cy="10" r="6.6" /><path d="M10 3.4V10l4.7 4.6" /></G>,
  text: <G><rect x="2.5" y="4.5" width="15" height="11" rx="1.6" strokeDasharray="2.2 1.6" /><path d="M7.9 12.9 10 7.2l2.1 5.7M8.6 11.2h2.8" /></G>,
  shape: <G><rect x="3" y="3" width="9.5" height="9.5" rx="2" /><circle cx="12.2" cy="12.2" r="5" fill="var(--wr-bar)" /></G>,
  media: <G><rect x="2.5" y="4" width="15" height="12" rx="2" /><path d="m3 14 3.8-4 3 3 2.4-2.2 4.6 3.6" /><circle cx="13.3" cy="7.6" r="1.1" fill="currentColor" stroke="none" /></G>,
  comment: <G><path d="M4.6 4h10.8a2 2 0 0 1 2 2v5.6a2 2 0 0 1-2 2H9.4L6 16.6v-3H4.6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" /><path d="M6 7.6h8M6 10.2h5.4" strokeWidth="1" /></G>,
  share: <G><path d="M7 7.6H5.6a1.6 1.6 0 0 0-1.6 1.6v6.2A1.6 1.6 0 0 0 5.6 17h8.8a1.6 1.6 0 0 0 1.6-1.6V9.2a1.6 1.6 0 0 0-1.6-1.6H13M10 11.4V2.6M7.2 5.2 10 2.4l2.8 2.8" /></G>,
  format: <G><path d="m11.2 3 5.8 5.8-2.2 2.2-5.8-5.8ZM9 5.2 4.6 9.6l5.8 5.8 4.4-4.4M7.4 12.6l-3 3.2a1.5 1.5 0 0 1-2.1-2.1l3.1-3.1" /></G>,
  document: <G><path d="M5.6 2.6h5.9l3.9 3.9v9.3a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 15.8V4.2a1.6 1.6 0 0 1 1.6-1.6Z" /><path d="M11.4 2.8v3.8h3.8M6.8 10h6.4M6.8 12.6h6.4" strokeWidth="1" /></G>,
}

/** A date as a list of documents says it, in the site's own order: Dec 1, 2026. */
const DAY = formatter({ day: 'numeric', month: 'short', year: 'numeric' })
const dayOf = (at: number | string) => {
  const date = typeof at === 'number' ? new Date(at) : new Date(`${at}T12:00:00`)
  return Number.isNaN(date.getTime()) ? '' : DAY.format(date)
}

// ---- An essay, as a document: its title, who wrote it and when, and its body

const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The small line in capitals over a heading ("PART I", a section's name), as a caption of its own: it is a line of
 * the document, and moves to the next page with what it is over. */
const over = (words?: string) => (words ? `<p data-style="caption" data-over>${esc(words)}</p>` : '')

function blockHtml(block: EssayBlock): string {
  if (block.kind === 'heading') return `${over(block.over)}<p data-style="heading"${block.over ? ' data-under' : ''}>${esc(block.text)}</p>${block.line ? `<p data-style="body" data-deck>${esc(block.line)}</p>` : ''}`
  if (block.kind === 'subheading') return `${over(block.over)}<p data-style="heading2"${block.over ? ' data-under' : ''}>${esc(block.text)}</p>`
  if (block.kind === 'paragraph') return `<p data-style="body">${esc(block.text)}</p>`
  // (a quotation pulled out of the essay has its small line in capitals under it, as the edition sets it)
  if (block.kind === 'quote') return `<p data-style="body" data-quote>${esc(block.text)}${block.by ? `<span class="wr-by">${esc(block.by)}</span>` : ''}${block.label ? `<br><span class="wr-label">${esc(block.label)}</span>` : ''}</p>`
  // (a picture is in a line of its own, so that the line is what moves to the next page when it will not fit;
  //  it is never taller than a page has room for)
  const wide = Math.min(PAGE.wide - PAGE.margin * 2, block.wide)
  // (and never taller than half a page and a little more, so that an upright photograph shares its page with the words
  // round it, and does not push them to the next and leave a page all but empty: the Manifesto's, 2 Dec)
  const tall = Math.min(PAGE.tall - PAGE.margin * 2 - 40, PICTURE_MOST, (block.tall / block.wide) * wide)
  return `<p data-style="body" data-picture><img src="${esc(block.src)}" alt="${esc(block.alt)}" width="${Math.round((tall / block.tall) * block.wide)}" height="${Math.round(tall)}" draggable="false" />${block.caption ? `<span class="wr-under">${esc(block.caption)}</span>` : ''}</p>`
}

/** Who wrote it and when, as the line under its title says it: "by Niv · Dec 1, 2026", or what of that there is. */
const bylineOf = (essay: Essay) => [essay.by && `by ${essay.by}`, dayOf(essay.date)].filter(Boolean).join(' · ')
const essayHtml = (essay: Essay) => [`<p data-style="title">${esc(essay.title)}</p>`, essay.subtitle ? `<p data-style="subtitle">${esc(essay.subtitle)}</p>` : '', bylineOf(essay) ? `<p data-style="caption" data-byline>${esc(bylineOf(essay))}</p>` : '', ...essay.body.map(blockHtml)].join('')

// ---- A small menu, as a toolbar's button or a pop-up lets one down

interface Choice {
  id: string
  label: ReactNode
  says?: string
  checked?: boolean
  run: () => void
}

function Menu({ label, choices, onClose, className }: { label: string; choices: Choice[]; onClose: (refocus: boolean) => void; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const items = box.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]')
    ;(Array.from(items ?? []).find((el) => el.getAttribute('aria-checked') === 'true') ?? items?.[0])?.focus()
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && onClose(false)
    document.addEventListener('pointerdown', away, true)
    return () => document.removeEventListener('pointerdown', away, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(box.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])
    const at = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape' || e.key === 'Tab') return (e.preventDefault(), e.stopPropagation(), onClose(true))
    const to = e.key === 'ArrowDown' ? (at + 1) % items.length : e.key === 'ArrowUp' ? (at - 1 + items.length) % items.length : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : -1
    if (to < 0) return
    e.preventDefault()
    e.stopPropagation()
    items[to]?.focus()
  }
  return (
    <div ref={box} className={`wr-menu${className ? ` ${className}` : ''}`} role="menu" aria-label={label} data-nodrag onKeyDown={onKey}>
      {choices.map((choice) => (
        <button key={choice.id} type="button" className="wr-menu__item" role={choice.checked === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={choice.checked} aria-label={choice.says} data-choice={choice.id} onClick={() => (onClose(true), choice.run())}>
          <span className="wr-menu__tick" aria-hidden>
            {choice.checked ? '✓' : ''}
          </span>
          {choice.label}
        </button>
      ))}
    </div>
  )
}

/** Lets go of a size of its own, on a paragraph or on words in one: it is its style's size again. (Nothing is
 * left behind on it: what is kept of a document is what is on its page.) */
const unsize = (el: HTMLElement) => {
  el.removeAttribute('data-size')
  el.style.fontSize = ''
  if (!el.getAttribute('style')) el.removeAttribute('style')
}

/** What the caret is in: its paragraph's style, alignment and size, and which marks are on. */
interface At {
  style: StyleId
  align: Align
  size: number
  bold: boolean
  italic: boolean
  underline: boolean
  struck: boolean
}
const NOWHERE: At = { style: 'body', align: 'left', size: 11, bold: false, italic: false, underline: false, struck: false }

const wordsIn = (text: string) => (text.trim().match(/\S+/g) ?? []).length

export function WriteApp() {
  // (in 2002, Change Era, there is no such thing: it is today's alone)
  return useThen() ? <EraNotYet name={APPS.write.name} /> : <WriteToday />
}

function WriteToday() {
  const showing = useStore(writeDocs, (s) => s.showing)
  const docs = useStore(writeDocs, (s) => s.docs)
  const doc = showing.kind === 'doc' ? (docs.find((one) => one.id === showing.id) ?? null) : null
  const essay = showing.kind === 'essay' ? (ESSAYS.find((one) => one.id === showing.id && !one.pdf) ?? null) : null
  if (doc || essay) return <Document key={doc?.id ?? essay!.id} doc={doc} essay={essay} />
  return <Browser docs={docs} />
}

// ---- The list of documents, as Pages lists them: the first page of each, small, over its name and its date

function Thumb({ html }: { html: string }) {
  return (
    <span className="wr-thumb" aria-hidden>
      <span className="wr-thumb__page wr-text" dangerouslySetInnerHTML={{ __html: html }} />
    </span>
  )
}

/** An essay as the catalog shows it (Dom, 2 Dec: "Improve the display of Essays inside the write app (5 essays
 * across, similar design to the books app 'catalog' without the title"): its first page, large, as a cover is on
 * Read's Catalog, and nothing written under it. The page is drawn at its own size, a US Letter page, and brought
 * down to the tile's width as a whole (zoom, which draws its letters at the size they are shown, so they are
 * sharp). Named for a screen reader by its title and who wrote it, its title shown under the pointer. */
function EssayTile({ essay }: { essay: Essay }) {
  const page = useRef<HTMLSpanElement>(null)
  // (an essay that is a PDF, or one given a cover in Settings, is its cover: the picture given, or the PDF's first
  // page, drawn as Netflix draws a PDF title's tile. Dom, 8 Dec: "Essays inside Write are going to be PDFs")
  const drawn = useCover(essay.cover ? null : essay.pdf)
  const cover = essay.cover ?? drawn
  useEffect(() => {
    const el = page.current
    const tile = el?.parentElement
    if (!el || !tile) return
    const fit = () => (el.style.zoom = String(tile.clientWidth / 612))
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(tile)
    return () => watch.disconnect()
  }, [cover])
  // (its first page is what the tile shows: the head of it, and not every picture in it, which would all be
  // fetched to draw one page)
  const html = useMemo(() => (essay.pdf ? `<p data-style="title">${esc(essay.title)}</p>` : essayHtml({ ...essay, body: essay.body.slice(0, 3) })), [essay])
  // (the page is a picture of the essay, and the button over it is what is pressed and named: the words on the page
  // are not the button's own words, which a screen reader would read as its name)
  return (
    <span className="wr-essay" data-pdf={essay.pdf ? '' : undefined}>
      {cover ? <img className="wr-essay__cover" src={cover} alt="" draggable={false} /> : <span ref={page} className="wr-essay__page wr-text" aria-hidden dangerouslySetInnerHTML={{ __html: html }} />}
      <button type="button" className="wr-essay__open" data-file={`essay:${essay.id}`} aria-label={essay.by ? `${essay.title}, by ${essay.by}` : essay.title} title={essay.title} onClick={() => readEssay(essay.id)} />
    </span>
  )
}

function Browser({ docs }: { docs: Doc[] }) {
  const mine = useMemo(() => [...docs].filter((doc) => doc.html !== BLANK).sort((a, b) => b.at - a.at), [docs])
  const bar = <span className="wr-name wr-name--alone">{APPS.write.name}</span>
  return (
    <Window className="app wrwin wrwin--list" lightsSize="large" lead={bar} body={{ className: 'wrwin__body' }}>
      <div className="wr-list scrolls" data-autofocus tabIndex={-1} role="group" aria-label="Documents">
        {/* The essays, as Read's Catalog sets out its books: five across, each its first page, large, with nothing
            written under it. One essay is one tile at the head of a row made for five */}
        {ESSAYS.length > 0 && (
          <section className="wr-shelf wr-shelf--essays" aria-label="Essays">
            <h2 className="wr-shelf__head">Essays</h2>
            <ul className="wr-catalog">
              {ESSAYS.map((essay) => (
                <li key={essay.id}>
                  <EssayTile essay={essay} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {/* (a new document, and the visitor's own, which are kept in the browser they were written in, and the
            list says so: as Pages lists documents, each small over its name and its day) */}
        <section className="wr-shelf" aria-label={mine.length ? 'In This Browser' : 'New'}>
          {mine.length > 0 && <h2 className="wr-shelf__head">In This Browser</h2>}
          <ul className="wr-files">
            <li>
              <button type="button" className="wr-file" data-file="new" onClick={newDoc}>
                <span className="wr-thumb wr-thumb--new" aria-hidden>
                  <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <path d="M10 4.5v11M4.5 10h11" />
                  </svg>
                </span>
                <span className="wr-file__name">New Document</span>
              </button>
            </li>
              {mine.map((doc) => (
                <li key={doc.id}>
                  <button type="button" className="wr-file" data-file={`doc:${doc.id}`} onClick={() => openDoc(doc.id)}>
                    <Thumb html={doc.html} />
                    <span className="wr-file__name">{doc.name}</span>
                    <span className="sr-only">, </span>
                    <span className="wr-file__date">{dayOf(doc.at)}</span>
                  </button>
                  <button type="button" className="wr-file__bin" aria-label={`Delete ${doc.name}`} onClick={() => removeDoc(doc.id)}>
                    <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
                      <path d="m3 3 6 6M9 3 3 9" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          </section>
      </div>
    </Window>
  )
}

// ---- A document: an essay, to read, or one of the visitor's own, to write in

function Document({ doc, essay }: { doc: Doc | null; essay: Essay | null }) {
  const name = doc?.name ?? essay!.title
  const locked = !doc
  const text = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const [pages, setPages] = useState(1)
  const [zoom, setZoom] = useState(125)
  const [side, setSide] = useState<'format' | 'document' | null>('format')
  const [counted, setCounted] = useState(true)
  const [words, setWords] = useState(0)
  const [at, setAt] = useState<At>(NOWHERE)
  const [menu, setMenu] = useState<'view' | 'insert' | 'style' | null>(null)
  // ---- The toolbar, spaced as Pages' own (Dom, 3 Dec: "Improve the spacing here to match", his Pages beside ours): one
  // row from the bar's left inset to its right, every neighbour the same distance apart, and never closer than Pages'
  // own 20 between one name and the next. In a wide window the same even rhythm, wider; where the window is too narrow
  // for every button at that least distance, Add Page leaves the row, as Pages moves what has no room into a menu, and
  // is in Insert's menu instead (Pages' own window, at Dom's size, has no Add Page in its row)
  const tools = useRef<HTMLDivElement>(null)
  const [roomy, setRoomy] = useState(true)
  /** Add Page's width, as it was last drawn in the row (to know whether it would fit again). */
  const addWide = useRef(56)
  useLayoutEffect(() => {
    const el = tools.current
    if (!el) return
    const fit = () => {
      // (measured to the fraction of a pixel, and put back to the window's own scale: a window opening from the Dock is
      // drawn scaled as it grows)
      const scale = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 0
      const pad = parseFloat(getComputedStyle(el).paddingLeft) + parseFloat(getComputedStyle(el).paddingRight)
      const room = el.getBoundingClientRect().width / scale - pad
      if (!scale || room <= 0) return
      const wide = (kid: HTMLElement) => kid.getBoundingClientRect().width / scale
      const kids = Array.from(el.children) as HTMLElement[]
      const add = el.querySelector<HTMLElement>('[data-tool="add"]')
      if (add) addWide.current = wide(add)
      const rest = kids.filter((kid) => kid !== add)
      const used = rest.reduce((sum, kid) => sum + wide(kid), 0)
      const all = (room - used - addWide.current) / rest.length
      const fits = all >= TOOL_GAP
      const gap = fits ? all : (room - used) / Math.max(1, rest.length - 1)
      el.style.setProperty('--wr-gap', `${Math.max(0, gap)}px`)
      setRoomy(fits)
    }
    fit()
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    seen?.observe(el)
    return () => seen?.disconnect()
  }, [roomy])
  const ids = useId()
  /** What the page was given to begin with: it is set once, and from then on the page itself is what is true. */
  const began = useMemo(() => (essay ? essayHtml(essay) : clean(doc!.html)), [doc?.id, essay?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- The pages. The words are one column, as wide as a page's text; where one page's text ends and the
  // next's begins there is a band no line may be set in (a float, shaped as those bands: styles/desk/essays.css),
  // so a line that will not fit on a page is set at the head of the next, as a word processor sets it. There
  // are as many pages as the words run to. A page break is a block as tall as what is left of its page.
  const bands = useRef<HTMLDivElement>(null)
  /** The bands for so many pages, as the float's shape: from the foot of each page's text to the head of the next's. */
  const shape = (count: number) =>
    `polygon(0 0, ${Array.from({ length: count }, (_, i) => {
      const from = i * PITCH + PAGE.tall - PAGE.margin
      const to = (i + 1) * PITCH + PAGE.margin
      return `0 ${from}px, ${PAGE.wide}px ${from}px, ${PAGE.wide}px ${to}px, 0 ${to}px`
    }).join(', ')})`
  const paginate = () => {
    const el = text.current
    const box = sheet.current
    const float = bands.current
    if (!el || !box || !float) return
    const k = box.getBoundingClientRect().width / PAGE.wide || 1
    // (settled here, on the page itself, and then said once: the count of pages is what the words come to with
    // that many pages' bands laid, which a pass or two finds; it only ever grows while it is being found)
    let count = 1
    for (let pass = 0; pass < 8; pass++) {
      float.style.height = `${count * PITCH + PAGE.margin}px`
      float.style.shapeOutside = shape(count)
      // (how far down the document something is, read against the document as it stands at that moment: while a
      // break is being measured the page is shorter, and what it scrolls in may have moved it)
      const down = (edge: number) => (edge - box.getBoundingClientRect().top) / k
      for (const cut of Array.from(el.querySelectorAll<HTMLElement>('[data-break]'))) {
        cut.style.height = '1px'
        const y = down(cut.getBoundingClientRect().top)
        const on = Math.max(0, Math.floor(y / PITCH))
        cut.style.height = `${Math.max(1, Math.round(on * PITCH + PAGE.tall - PAGE.margin - y + 2))}px`
      }
      const foot = down(el.getBoundingClientRect().bottom)
      const needs = Math.max(1, Math.ceil((foot - PAGE.margin - 1) / PITCH))
      if (needs <= count) break
      count = needs
    }
    setPages(count)
    setWords(wordsIn(el.innerText))
  }
  useLayoutEffect(paginate, [zoom, side, counted])
  useEffect(() => {
    const el = text.current
    if (!el || typeof ResizeObserver !== 'function') return
    // (a picture arriving, a face of type: whatever makes the words taller or shorter. Counted again at the next
    // frame, and not while the page is being measured for this one)
    let frame = 0
    const seen = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(paginate)
    })
    seen.observe(el)
    return () => (cancelAnimationFrame(frame), seen.disconnect())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- Kept as it is written: a moment after the last key, and at once when the page is left
  const late = useRef<ReturnType<typeof setTimeout>>()
  const save = () => {
    clearTimeout(late.current)
    if (doc && text.current) keepDoc(doc.id, clean(text.current.innerHTML))
  }
  useEffect(() => {
    window.addEventListener('pagehide', save)
    return () => {
      window.removeEventListener('pagehide', save)
      save()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- Where the caret is, for the sidebar to say
  const blocks = (): HTMLElement[] => {
    const el = text.current
    const sel = window.getSelection()
    if (!el || !sel || !sel.rangeCount || !el.contains(sel.anchorNode)) return []
    const range = sel.getRangeAt(0)
    return Array.from(el.children).filter((child): child is HTMLElement => child instanceof HTMLElement && !child.hasAttribute('data-break') && range.intersectsNode(child))
  }
  const read = () => {
    const [block] = blocks()
    if (!block) return
    const sel = window.getSelection()
    const inside = sel?.anchorNode instanceof HTMLElement ? sel.anchorNode : sel?.anchorNode?.parentElement
    const style = styleOf(block.getAttribute('data-style'))
    const size = Number(inside?.closest('[data-size]')?.getAttribute('data-size')) || style.size
    const on = (command: string) => {
      try {
        return document.queryCommandState(command)
      } catch {
        return false
      }
    }
    const align = block.getAttribute('data-align')
    setAt({ style: style.id, align: (ALIGNS as readonly string[]).includes(align ?? '') ? (align as Align) : 'left', size, bold: on('bold'), italic: on('italic'), underline: on('underline'), struck: on('strikeThrough') })
  }
  // A document of the visitor's opened from the list (New Document, or one of theirs) has the caret on its page, as
  // Pages gives a document it opens: the button that opened it has gone, and the keyboard with it. (Write opens on
  // its list since it has an essay in it, the Manifesto: Dom, 2 Dec)
  useEffect(() => {
    if (locked) return
    const held = document.activeElement
    if (!held || held === document.body) text.current?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (locked) return
    document.addEventListener('selectionchange', read)
    return () => document.removeEventListener('selectionchange', read)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked])

  /** Something on the page has changed: it is set on its pages again, said in the sidebar, and kept. */
  const changed = () => {
    const el = text.current
    if (!el) return
    // (with everything deleted a browser leaves no paragraph to type in: there is always one)
    if (!el.querySelector('p')) {
      el.innerHTML = BLANK
      const range = document.createRange()
      range.setStart(el.firstElementChild!, 0)
      window.getSelection()?.removeAllRanges()
      window.getSelection()?.addRange(range)
    }
    paginate()
    read()
    clearTimeout(late.current)
    late.current = setTimeout(save, 400)
  }
  /** Puts the caret back on the page, where it was, before something in the sidebar or the toolbar changes it. */
  const onPage = () => {
    const el = text.current
    if (!el) return false
    const sel = window.getSelection()
    // (the keyboard goes back to the page with it: what is typed next is typed there. Where it never left, the
    // caret is not touched: putting it down again, even where it was, lets go of a mark that was pressed for
    // what is typed next)
    const kept = sel?.rangeCount && el.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null
    if (document.activeElement !== el) {
      el.focus({ preventScroll: true })
      if (kept) {
        sel!.removeAllRanges()
        sel!.addRange(kept)
      }
    }
    if (!kept) {
      const range = document.createRange()
      range.selectNodeContents(el.lastElementChild ?? el)
      range.collapse(false)
      sel?.removeAllRanges()
      sel?.addRange(range)
    }
    return true
  }
  const mark = (command: 'bold' | 'italic' | 'underline' | 'strikeThrough') => {
    if (locked || !onPage()) return
    document.execCommand(command)
    changed()
  }
  const restyle = (style: StyleId) => {
    if (locked || !onPage()) return
    for (const block of blocks()) {
      block.setAttribute('data-style', style)
      // (a paragraph given a style is that style's size: a size of its own is let go of)
      unsize(block)
      block.querySelectorAll<HTMLElement>('[data-size]').forEach(unsize)
    }
    changed()
  }
  const align = (to: Align) => {
    if (locked || !onPage()) return
    for (const block of blocks()) to === 'left' ? block.removeAttribute('data-align') : block.setAttribute('data-align', to)
    changed()
  }
  /** The size of the words: of what is selected, or, with nothing selected, of the paragraph the caret is in. */
  const resize = (to: number) => {
    const size = Math.max(6, Math.min(144, Math.round(to)))
    if (locked || !onPage() || !Number.isFinite(size)) return
    const sel = window.getSelection()
    if (sel && !sel.isCollapsed) {
      // (the browser marks the selection, with the one mark it has for a size, and the mark is made Write's own)
      document.execCommand('styleWithCSS', false, 'false')
      document.execCommand('fontSize', false, '7')
      text.current?.querySelectorAll<HTMLElement>('font[size="7"]').forEach((font) => {
        const span = document.createElement('span')
        span.setAttribute('data-size', String(size))
        span.style.fontSize = `${size}px`
        span.append(...Array.from(font.childNodes))
        span.querySelectorAll<HTMLElement>('[data-size]').forEach(unsize)
        font.replaceWith(span)
      })
    } else
      for (const block of blocks()) {
        block.setAttribute('data-size', String(size))
        block.style.fontSize = `${size}px`
        block.querySelectorAll<HTMLElement>('[data-size]').forEach(unsize)
      }
    changed()
  }
  /** A page break where the caret is: what follows it begins the next page. */
  const breakPage = (atEnd = false) => {
    const el = text.current
    if (locked || !el || !onPage()) return
    const [block] = atEnd ? [el.lastElementChild as HTMLElement] : blocks().slice(-1)
    const cut = document.createElement('div')
    cut.className = 'wr-break'
    cut.setAttribute('data-break', '')
    cut.setAttribute('contenteditable', 'false')
    const next = document.createElement('p')
    next.setAttribute('data-style', 'body')
    next.appendChild(document.createElement('br'))
    ;(block ?? el.lastElementChild)?.after(cut, next)
    const range = document.createRange()
    range.setStart(next, 0)
    window.getSelection()?.removeAllRanges()
    window.getSelection()?.addRange(range)
    changed()
    next.scrollIntoView({ block: 'center' })
  }
  const insertDate = () => {
    if (locked || !onPage()) return
    document.execCommand('insertText', false, DAY.format(new Date()))
    changed()
  }

  const tool = (id: string, label: string, more: { onClick?: () => void; pressed?: boolean; popup?: boolean; open?: boolean; off?: boolean } = {}) => (
    <button
      type="button"
      className="wr-tool"
      data-tool={id}
      aria-pressed={more.pressed}
      aria-haspopup={more.popup ? 'menu' : undefined}
      aria-expanded={more.popup ? !!more.open : undefined}
      // (what Pages has here and this page cannot do is drawn dim, and says it is unavailable)
      aria-disabled={more.off || !more.onClick || undefined}
      onMouseDown={(e) => e.preventDefault()}
      onClick={more.off ? undefined : more.onClick}
    >
      <span className="wr-tool__glyph">{GLYPHS[id]}</span>
      <span className="wr-tool__name">{label}</span>
    </button>
  )

  const style = styleOf(at.style)
  const bar = (
    <div className="wr-bar">
      {/* The way back to the list of documents. A Mac's Pages has it in its File menu alone (Open…), and so has
          this (os/MenuBar.tsx); but a way back that has to be known of is one Dom has asked not to have (1 Dec, of
          the stores: "Niv didn't know that clicking the name would take him back"), so it is also here, where
          Pages has it on an iPad: at the head of the window, before the document's name */}
      <button type="button" className="wr-back" data-back onClick={showBrowser}>
        <svg viewBox="0 0 8 12" width="7" height="11" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6.5 1.5 2 6l4.5 4.5" />
        </svg>
        Documents
      </button>
      <span className="wr-name">
        <svg className="wr-name__doc" viewBox="0 0 14 16" width="14" height="16" aria-hidden>
          <path d="M2.4.8h6l4 4v9a1.6 1.6 0 0 1-1.6 1.6H2.4A1.6 1.6 0 0 1 .8 13.8V2.4A1.6 1.6 0 0 1 2.4.8Z" fill="#fff" stroke="rgba(0,0,0,.28)" />
          <rect x="3" y="6" width="7" height="6.4" rx="1.2" fill="#1b7cf2" />
        </svg>
        {name}
      </span>
      <div ref={tools} className="wr-tools" role="toolbar" aria-label="Toolbar">
        <span className="wr-pop">
          {tool('view', 'View', { popup: true, open: menu === 'view', onClick: () => setMenu(menu === 'view' ? null : 'view') })}
          {menu === 'view' && <Menu label="View" onClose={(refocus) => (setMenu(null), refocus && document.querySelector<HTMLElement>('.wrwin [data-tool="view"]')?.focus())} choices={[{ id: 'count', label: counted ? 'Hide Word Count' : 'Show Word Count', run: () => setCounted(!counted) }]} />}
        </span>
        <label className="wr-tool wr-tool--zoom" data-tool="zoom">
          <span className="wr-tool__glyph">
            <select className="wr-zoom" value={zoom} aria-label="Zoom" onChange={(e) => setZoom(Number(e.target.value))}>
              {ZOOMS.map((z) => (
                <option key={z} value={z}>
                  {z}%
                </option>
              ))}
            </select>
          </span>
          <span className="wr-tool__name" aria-hidden>
            Zoom
          </span>
        </label>
        {roomy && tool('add', 'Add Page', { off: locked, onClick: () => breakPage(true) })}
        <span className="wr-pop">
          {tool('insert', 'Insert', { popup: true, open: menu === 'insert', off: locked, onClick: () => setMenu(menu === 'insert' ? null : 'insert') })}
          {menu === 'insert' && (
            <Menu
              label="Insert"
              onClose={(refocus) => (setMenu(null), refocus && document.querySelector<HTMLElement>('.wrwin [data-tool="insert"]')?.focus())}
              choices={[
                // (Add Page, where the row has no room for it)
                ...(roomy ? [] : [{ id: 'add', label: 'Add Page', run: () => breakPage(true) }]),
                { id: 'break', label: 'Page Break', run: () => breakPage() },
                { id: 'date', label: 'Date & Time', run: insertDate },
              ]}
            />
          )}
        </span>
        {tool('table', 'Table')}
        {tool('chart', 'Chart')}
        {tool('text', 'Text')}
        {tool('shape', 'Shape')}
        {tool('media', 'Media')}
        {tool('comment', 'Comment')}
        {tool('share', 'Share')}
        {tool('format', 'Format', { pressed: side === 'format', onClick: () => setSide(side === 'format' ? null : 'format') })}
        {/* (a hairline before Document, as Pages has, halfway between it and Format: styles/desk/essays.css) */}
        {tool('document', 'Document', { pressed: side === 'document', onClick: () => setSide(side === 'document' ? null : 'document') })}
      </div>
    </div>
  )

  const tall = pages * PITCH - PAGE.gap

  /** A control Pages has in its sidebar that this page cannot work: drawn, dim, and said to be unavailable. */
  const off = { 'aria-disabled': true, tabIndex: -1 } as const
  const seg = (id: string, label: string, on: boolean, run: () => void, glyph: ReactNode) => (
    <button type="button" className="wr-seg__key" data-key={id} aria-label={label} aria-pressed={on} aria-disabled={locked || undefined} onMouseDown={(e) => e.preventDefault()} onClick={locked ? undefined : run}>
      {glyph}
    </button>
  )
  const lines = (d: string) => (
    <svg viewBox="0 0 16 12" width="16" height="12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden>
      <path d={d} />
    </svg>
  )

  return (
    <Window className="app wrwin" lightsSize="large" lead={bar} body={{ className: 'wrwin__body' }} data-pane={side ?? undefined}>
      <div className="wr-main">
        <div className="wr-canvas scrolls" data-canvas>
          <div ref={sheet} className="wr-doc" style={{ zoom: zoom / 100, height: tall } as CSSProperties} data-pages={pages}>
            <div className="wr-sheets" aria-hidden>
              {Array.from({ length: pages }, (_, i) => (
                <div key={i} className="wr-sheet" style={{ top: i * PITCH }} />
              ))}
            </div>
            {/* (its height and its shape are set as the pages are counted, above, and not here) */}
            <div ref={bands} className="wr-bands" aria-hidden />
            <div
              ref={text}
              className="wr-text"
              data-autofocus
              role={locked ? 'article' : 'textbox'}
              aria-multiline={locked ? undefined : true}
              aria-label={locked ? name : `${name}, the document`}
              tabIndex={0}
              contentEditable={!locked}
              suppressContentEditableWarning
              spellCheck={!locked}
              dangerouslySetInnerHTML={{ __html: began }}
              onInput={(e) => {
                // (a new paragraph begun after a title or a heading is body text, as Pages has it)
                const [block] = (e.nativeEvent as InputEvent).inputType === 'insertParagraph' ? blocks() : []
                if (block && !block.textContent && block.getAttribute('data-style') !== 'body') {
                  block.setAttribute('data-style', 'body')
                  unsize(block)
                }
                changed()
              }}
              onPaste={(e) => {
                // What is pasted comes in as its words alone, in the style of where it is put
                e.preventDefault()
                document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
              }}
              onDrop={(e) => e.preventDefault()}
            />
          </div>
          {counted && (
            <p className="wr-count" data-count>
              <b>{words.toLocaleString('en-US')}</b> {words === 1 ? 'word' : 'words'}
            </p>
          )}
        </div>
        {side && (
          <aside className="wr-side scrolls" aria-label={side === 'format' ? 'Format' : 'Document'}>
            <h2 className="wr-side__head">{side === 'format' ? 'Text' : 'Document'}</h2>
            {side === 'format' ? (
              <>
                <div className="wr-pop wr-side__style">
                  <button type="button" className="wr-style" data-style-is={style.id} aria-haspopup="menu" aria-expanded={menu === 'style'} aria-label={`Paragraph style: ${style.name}`} aria-disabled={locked || undefined} onMouseDown={(e) => e.preventDefault()} onClick={locked ? undefined : () => setMenu(menu === 'style' ? null : 'style')}>
                    <span className="wr-style__name" data-style={style.id}>
                      {style.name}
                    </span>
                    <svg viewBox="0 0 12 8" width="12" height="8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="m1.5 1.5 4.5 4.5 4.5-4.5" />
                    </svg>
                  </button>
                  {menu === 'style' && (
                    <Menu
                      label="Paragraph Styles"
                      className="wr-menu--styles"
                      onClose={(refocus) => (setMenu(null), refocus && document.querySelector<HTMLElement>('.wrwin .wr-style')?.focus())}
                      choices={STYLES.map((one) => ({ id: one.id, says: one.name, checked: one.id === style.id, run: () => restyle(one.id), label: <span data-style={one.id}>{one.name}</span> }))}
                    />
                  )}
                </div>
                <div className="wr-tabs" role="group" aria-label="Text">
                  <span className="wr-tabs__tab" aria-current="true">
                    Style
                  </span>
                  <span className="wr-tabs__tab" {...off} role="button">
                    Layout
                  </span>
                  <span className="wr-tabs__tab" {...off} role="button">
                    More
                  </span>
                </div>
                <h3 className="wr-side__label">Font</h3>
                <span className="wr-field wr-field--pop" {...off} role="button" aria-label="Font: Helvetica Neue">
                  Helvetica Neue
                </span>
                <div className="wr-row">
                  <span className="wr-field wr-field--pop wr-field--face" {...off} role="button" aria-label={`Typeface: ${at.bold ? 'Bold' : 'Regular'}`}>
                    {at.bold ? 'Bold' : 'Regular'}
                  </span>
                  <label className="wr-size">
                    <span className="sr-only" id={`${ids}-size`}>
                      Font size, in points
                    </span>
                    <input key={at.size} type="text" inputMode="numeric" defaultValue={`${at.size} pt`} aria-labelledby={`${ids}-size`} data-size-field disabled={locked} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), resize(parseFloat(e.currentTarget.value)))} onBlur={(e) => parseFloat(e.currentTarget.value) !== at.size && resize(parseFloat(e.currentTarget.value))} />
                    <span className="wr-step">
                      <button type="button" aria-label="Larger" data-size-step="up" aria-disabled={locked || undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => resize(at.size + 1)}>
                        <svg viewBox="0 0 8 5" width="8" height="5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="m1 4 3-3 3 3" />
                        </svg>
                      </button>
                      <button type="button" aria-label="Smaller" data-size-step="down" aria-disabled={locked || undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => resize(at.size - 1)}>
                        <svg viewBox="0 0 8 5" width="8" height="5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="m1 1 3 3 3-3" />
                        </svg>
                      </button>
                    </span>
                  </label>
                </div>
                <div className="wr-row">
                  <div className="wr-seg wr-seg--marks" role="group" aria-label="Bold, italic, underline and strikethrough">
                    {seg('bold', 'Bold', at.bold, () => mark('bold'), <b>B</b>)}
                    {seg('italic', 'Italic', at.italic, () => mark('italic'), <i>I</i>)}
                    {seg('underline', 'Underline', at.underline, () => mark('underline'), <u>U</u>)}
                    {seg('struck', 'Strikethrough', at.struck, () => mark('strikeThrough'), <s>S</s>)}
                  </div>
                  <span className="wr-field wr-field--gear" {...off} role="button" aria-label="Advanced options">
                    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
                      <circle cx="8" cy="8" r="5.6" />
                      <path d="M6.6 5.4 10.6 8l-4 2.6Z" fill="currentColor" stroke="none" />
                    </svg>
                  </span>
                </div>
                <div className="wr-row wr-row--named wr-row--ruled">
                  <span className="wr-side__name">Character Styles</span>
                  <span className="wr-field wr-field--drop" {...off} role="button" aria-label="Character style: None">
                    None
                  </span>
                </div>
                <div className="wr-row wr-row--named wr-row--ruled">
                  <span className="wr-side__name">Text Color</span>
                  <span className="wr-well" {...off} role="button" aria-label="Text color: black" />
                </div>
                <div className="wr-seg wr-seg--align" role="group" aria-label="Alignment">
                  {seg('left', 'Align left', at.align === 'left', () => align('left'), lines('M1 1.5h14M1 6h9M1 10.5h12'))}
                  {seg('center', 'Align center', at.align === 'center', () => align('center'), lines('M1 1.5h14M3.5 6h9M2 10.5h12'))}
                  {seg('right', 'Align right', at.align === 'right', () => align('right'), lines('M1 1.5h14M6 6h9M3 10.5h12'))}
                  {seg('justify', 'Justify', at.align === 'justify', () => align('justify'), lines('M1 1.5h14M1 6h14M1 10.5h14'))}
                </div>
                <div className="wr-seg wr-seg--dents" role="group" aria-label="Indent">
                  <span className="wr-seg__key" {...off} role="button" aria-label="Decrease indent">
                    {lines('M6 1.5h9M6 6h9M6 10.5h9M3.6 4 1.4 6l2.2 2')}
                  </span>
                  <span className="wr-seg__key" {...off} role="button" aria-label="Increase indent">
                    {lines('M6 1.5h9M6 6h9M6 10.5h9M1.4 4l2.2 2-2.2 2')}
                  </span>
                </div>
                <div className="wr-row wr-row--named wr-row--ruled">
                  <span className="wr-side__name wr-side__name--strong">Spacing</span>
                  <span className="wr-field wr-field--pop" {...off} role="button" aria-label="Line spacing: 1.0">
                    1.0
                  </span>
                </div>
                <div className="wr-row wr-row--named wr-row--ruled">
                  <span className="wr-side__name wr-side__name--strong">Bullets &amp; Lists</span>
                  <span className="wr-field wr-field--drop" {...off} role="button" aria-label="Bullets and lists: None">
                    None
                  </span>
                </div>
              </>
            ) : (
              <dl className="wr-facts">
                <dt>Paper Size</dt>
                <dd>US Letter, 8.5 × 11 inches</dd>
                <dt>Page Orientation</dt>
                <dd>Portrait</dd>
                <dt>Document Margins</dt>
                <dd>1 inch at the top, the bottom, the left and the right</dd>
                <dt>Pages</dt>
                <dd data-pages-said>{pages}</dd>
                {essay && (
                  <>
                    <dt>Author</dt>
                    <dd>{essay.by}</dd>
                  </>
                )}
                {doc && (
                  <>
                    <dt>Kept</dt>
                    <dd>In this browser, and nowhere else</dd>
                  </>
                )}
              </dl>
            )}
          </aside>
        )}
      </div>
    </Window>
  )
}
