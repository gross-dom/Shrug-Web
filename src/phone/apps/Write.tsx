import { useEffect, useRef } from 'react'
import { ESSAYS, type Essay, type EssayBlock } from '../../data/essays'
import { formatter } from '../../os/dates'
import { essayPaper } from '../../os/essay-paper'
import { useCover } from '../../os/pdf-paper'
import { push } from '../system'
import { BackButton, Empty, NavStack, Screen } from '../ui'
import { Reader } from './Papers'
import { essayView } from './routes'
import '../../styles/phone/write.css'

// Write on the phone (Dom, 3 Dec: he put Write in the Home Screen's row of four; on the phone it is Pages for
// iPhone). Its first screen is Pages' document browser: each of Shrug's essays (data/essays.ts, the desk's own,
// in the desk's order) as Pages shows a document, its first page small over its name and its day. One pressed
// opens to be read, set for the phone: its words run the width of the screen, as a page reads on a phone, its
// pictures as wide as the words, with the way back to the list. Reading only (Dom, 3 Dec): the desk's window is
// where a visitor can also write a document of their own, kept in the browser it was written in; the phone has
// no such thing and lists none. An essay that is a PDF (Dom, 8 Dec) is listed by its cover, and read as the phone
// reads any PDF, in the reader of Papers, with the way back to the list.

const ESSAY = essayView('')

/** A day as the desk's list of documents says it (src/apps/Essays.tsx): Aug 14, 2026. */
const DAY = formatter({ day: 'numeric', month: 'short', year: 'numeric' })
const dayOf = (at: string) => {
  const date = new Date(`${at}T12:00:00`)
  return Number.isNaN(date.getTime()) ? '' : DAY.format(date)
}

/** One part of an essay, as the phone sets it. A part's heading and a section's are headings, under the essay's own. */
function Block({ block }: { block: EssayBlock }) {
  // (the small line in capitals over a heading is that heading's: read with it, before it)
  const over = (words?: string) => (words ? <span className="wrp-over">{words}</span> : null)
  if (block.kind === 'heading')
    return (
      <>
        <h3 className="wrp-part">
          {over(block.over)}
          {block.over && <span className="sr-only">: </span>}
          {block.text}
        </h3>
        {block.line && <p className="wrp-deck">{block.line}</p>}
      </>
    )
  if (block.kind === 'subheading')
    return (
      <h4 className="wrp-section">
        {over(block.over)}
        {block.over && <span className="sr-only">: </span>}
        {block.text}
      </h4>
    )
  if (block.kind === 'paragraph') return <p className="wrp-body">{block.text}</p>
  // (a quotation pulled out of the essay, with its small line in capitals under it, as the edition sets it)
  if (block.kind === 'quote')
    return (
      <blockquote className="wrp-quote">
        <p>{block.text}</p>
        {block.by && <p className="wrp-quote__by">{block.by}</p>}
        {block.label && <p className="wrp-quote__label">{block.label}</p>}
      </blockquote>
    )
  // (a picture is fetched as it comes near)
  return (
    <figure className="wrp-picture">
      <img src={block.src} alt={block.alt} width={block.wide} height={block.tall} loading="lazy" decoding="async" draggable={false} />
      {block.caption && <figcaption>{block.caption}</figcaption>}
    </figure>
  )
}

/** The head of an essay: its title (open to read, the screen's large title is), its line under that, and who wrote it and when. */
function Head({ essay, titled = true }: { essay: Essay; titled?: boolean }) {
  return (
    <>
      {titled && <span className="wrp-title">{essay.title}</span>}
      {essay.subtitle && <p className="wrp-subtitle">{essay.subtitle}</p>}
      <p className="wrp-byline">{[essay.by && `by ${essay.by}`, dayOf(essay.date)].filter(Boolean).join(' · ')}</p>
    </>
  )
}

// ---- The document browser

/** An essay's first page, small, as Pages shows a document in its browser and as the desk's list draws it
 * (src/apps/Essays.tsx, EssayTile): a US Letter page drawn at its own size and brought down to the tile's width as a
 * whole (zoom, which draws its letters at the size they are shown). It shows the head of the essay, the first three
 * of its parts as the desk's does, and so the one picture among them, no taller than the desk sets one. */
function FirstPage({ essay }: { essay: Essay }) {
  const page = useRef<HTMLSpanElement>(null)
  // (an essay that is a PDF, or given a cover, is its cover: the picture given, or the PDF's first page)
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
  if (cover)
    return (
      <span className="wrp-thumb" aria-hidden>
        <img className="wrp-thumb__cover" src={cover} alt="" draggable={false} />
      </span>
    )
  return (
    <span className="wrp-thumb" aria-hidden>
      <span ref={page} className="wrp-thumb__page wrp-text">
        <Head essay={essay} />
        {essay.body.slice(0, 3).map((block, i) => (
          <Block key={i} block={block} />
        ))}
      </span>
    </span>
  )
}

function Browser() {
  return (
    <Screen title="Write" large tone="grouped">
      {ESSAYS.length ? (
        <ul className="wrp-files" aria-label="Essays">
          {ESSAYS.map((essay) => (
            <li key={essay.id}>
              <button type="button" className="wrp-file" data-file={`essay:${essay.id}`} onClick={() => push(ESSAY + essay.id)}>
                <FirstPage essay={essay} />
                <span className="wrp-file__name">{essay.title}</span>
                <span className="sr-only">{essay.by ? `, by ${essay.by}` : ''}, </span>
                <span className="wrp-file__date">{dayOf(essay.date)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No Essays" />
      )}
    </Screen>
  )
}

// ---- An essay, read

function Reading({ essay }: { essay: Essay }) {
  // (its title is the screen's large title, which goes up into the bar as the essay is read, as an iPhone's does;
  // only read, the page itself takes the keyboard, so that the arrows, Space and Page Down scroll it)
  return (
    <Screen title={essay.title} large readable className="wrp-reading" leading={<BackButton label="Write" />}>
      <article className="wrp-text wrp-essay">
        <Head essay={essay} titled={false} />
        {essay.body.map((block, i) => (
          <Block key={i} block={block} />
        ))}
      </article>
    </Screen>
  )
}

export function WriteApp() {
  return (
    <NavStack>
      {(view) => {
        const essay = view?.startsWith(ESSAY) ? ESSAYS.find((one) => one.id === view.slice(ESSAY.length)) : null
        if (essay?.pdf) return <Reader paper={essayPaper({ ...essay, pdf: essay.pdf })} lead={<BackButton label="Write" />} />
        return essay ? <Reading essay={essay} /> : <Browser />
      }}
    </NavStack>
  )
}
