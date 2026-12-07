import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowUpRight, Check } from 'lucide-react'
import { MARK, onGround } from '../data/logo'
import { PAGES, freshPages, listed, plain, readPage, withFresh, type Block, type Page, type Words } from '../data/pages'
import { SITE } from '../data/site'
import { Window } from '../kit/window'
import { ACCOUNT_DEMO } from '../os/account'
import { useThen } from '../os/era'
import { EraNotYet } from './EraNotYet'
import { folded } from './fold'
import '../styles/desk/notepad.css'

// Notepad (Dom, 30 Nov: "Make a blank app called Write (Notion logo)", and then, with a picture of Notion beside
// it: "Add a Notion app with a simple list of pages on the left"; and on 1 Dec: "Match the design of Notion
// exactly to the real product, and add this page alongside the current template ones". It was called Write
// until later that day: "Change Notion app name (Write) to Notepad"; Write is another app now, apps/Essays.tsx).
// So it is set out as
// Notion is, to Notion's own measures (styles/desk/notepad.css says where each was read from): a pale sidebar
// headed by whose pages these are, a row to search them from, and the pages down it, each with its small
// picture and its name; and beside it the page that is open: its name in the bar over it, then its picture
// large, its title, and its blocks in the column Notion sets a page in.
//
// The first pages are Shrug's own, read from Notion (data/pages.ts, tools/write-pages.mjs): the FAQs, and every
// page Shrug's Backend page links to, which the site reads again each day (api/notepad-pages.js); the rest are
// templates, one of each kind of page there will be, their words in [square brackets] until Shrug writes them.
// A page that is kept somewhere else has the way to it in the bar. Nothing here is typed into but the search:
// it is for reading. Notion's sidebar and bar have more on them (a menu of workspaces, Home, Inbox, sharing):
// none of it would do anything here, so none of it is drawn. It is today's alone: 2002 has no such window.
//
// Which pages are in the sidebar, in what order and under what name, is the team's to set in Settings (Dom, 8 Dec: "I
// should be able to add Notion URLs here, and change their names in the sidebar"; src/content/notepad.ts). A page
// they add by its link is read from Notion by the site's server as the window opens (data/pages.ts, `readPage`), once
// in a visit; one that cannot be read says so. The demo has no server: there, such a page says where it is read.

const lines = (block: Block): Words[] => ('text' in block ? [block.text] : 'items' in block ? block.items.map((item) => (typeof item === 'string' || Array.isArray(item) ? item : item.text)) : [])

// (what the search looks through: a page's name and every line of it, a line's break read as the space it stands for)
const words = (page: Page) => folded([page.title, ...page.blocks.flatMap(lines).map(plain)].join(' ').replace(/\s+/g, ' '))

/** A line's words as they are written: what is bold, bold; what is italic, italic; and what leads somewhere, a link that opens in a tab of its own. */
// (a line that was broken in the middle of a sentence, as text pasted into Notion from elsewhere is, runs on: its
// words are the page's own, and only where the line ends is the window's to decide. A break after a full stop, a
// question or a colon is kept, and so is an empty line)
const runOn = (said: string) => said.replace(/([^.?!:;\n])\n(?=\S)/g, '$1 ')

/** An address of the web's: the only kind a page's words or its bar lead to (the pages are read from Notion, some of
 *  them each day, and are whoever's the Backend page links to: api/notepad-pages.js). */
const onWeb = (to?: string): to is string => !!to && /^https?:\/\//i.test(to)

function Say({ words }: { words: Words }) {
  if (typeof words === 'string') return <>{runOn(words)}</>
  return (
    <>
      {words.map((run, i) => {
        let said: ReactNode = runOn(run.t)
        if (run.i) said = <em>{said}</em>
        if (run.b) said = <strong>{said}</strong>
        // (the words are a shade paler than the page's, as Notion has a link's; the link itself is not, so that the
        //  keyboard's ring round it is as strong as it is anywhere)
        if (onWeb(run.to))
          said = (
            <a className="pg-link" href={run.to} target="_blank" rel="noopener noreferrer">
              <span className="pg-link__words">{said}</span>
              <span className="sr-only">, opens in a new tab</span>
            </a>
          )
        return <Fragment key={i}>{said}</Fragment>
      })}
    </>
  )
}

/** A page's own small picture, or, for a page that has none, the page Notion draws in its place (in the list and the bar; over the title there is nothing, as in Notion). */
function IconOf({ page }: { page: Page }) {
  if (page.icon) return <>{page.icon}</>
  return (
    <svg className="pg-glyph" viewBox="0 0 20 20" width="18" height="18">
      <path fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" d="M5.25 2.625h6.25l3.875 3.875v10.25a.625.625 0 0 1-.625.625H5.25a.625.625 0 0 1-.625-.625V3.25a.625.625 0 0 1 .625-.625Z M11.5 2.625V6.5h3.875" />
    </svg>
  )
}

function BlockOf({ block }: { block: Block }) {
  if (block.kind === 'heading') {
    // (Notion's three headings, under the page's title: the first is the largest. A template's says none, and is set as the third)
    const Tag = block.level === 2 ? 'h3' : block.level === 3 ? 'h4' : 'h2'
    return (
      <Tag className="pg-h" data-level={block.level}>
        <Say words={block.text} />
      </Tag>
    )
  }
  if (block.kind === 'text')
    // (a block left empty in the page is an empty line here, as tall as a line of words: it says nothing)
    return plain(block.text) ? (
      <p className="pg-p">
        <Say words={block.text} />
      </p>
    ) : (
      <div className="pg-p" data-empty aria-hidden />
    )
  if (block.kind === 'quote')
    return (
      <blockquote className="pg-quote">
        <Say words={block.text} />
      </blockquote>
    )
  if (block.kind === 'rule') return <hr className="pg-rule" />
  if (block.kind === 'bullets')
    return (
      <ul className="pg-list">
        {block.items.map((item, i) => (
          <li key={i}>
            <span>
              <Say words={item} />
            </span>
          </li>
        ))}
      </ul>
    )
  return (
    <ul className="pg-todos">
      {block.items.map((item, i) => (
        <li key={i} data-done={item.done || undefined}>
          {/* (a box as Notion draws one, ticked or not: it says so, and is not pressed) */}
          <span className="pg-box" role="img" aria-label={item.done ? 'Done' : 'To do'}>
            {item.done && <Check size={12} strokeWidth={3.2} aria-hidden />}
          </span>
          <span>
            <Say words={item.text} />
          </span>
        </li>
      ))}
    </ul>
  )
}

export function NotepadApp() {
  // (in 2002, Change Era, there is no such thing: it is today's alone)
  return useThen() ? <EraNotYet name="Notepad" /> : <PagesToday />
}

function PagesToday() {
  // (the pages the build saved, until the site's own reading of the Backend page today answers: then its pages in their place)
  const [base, setBase] = useState(PAGES)
  useEffect(() => {
    let open = true
    freshPages().then((fresh) => {
      if (open && fresh) setBase(withFresh(fresh))
    })
    return () => {
      open = false
    }
  }, [])
  // (…as the team has listed them in Settings; and each page added by its link, as Notion is read for it: null where it could not be)
  const ours = useMemo(() => listed(base), [base])
  const [read, setRead] = useState<Record<string, Page | null>>({})
  useEffect(() => {
    if (ACCOUNT_DEMO) return
    let open = true
    for (const link of new Set(ours.flatMap((page) => (page.notion ? [page.notion] : []))))
      void readPage(link).then((page) => {
        if (open) setRead((was) => ({ ...was, [link]: page }))
      })
    return () => {
      open = false
    }
  }, [ours])
  const all = useMemo(
    () =>
      ours.map((page): Page => {
        const got = page.notion ? read[page.notion] : null
        if (!page.notion) return page
        return got ? { ...got, id: page.id, title: page.title || got.title, link: page.notion, notion: page.notion } : { ...page, title: page.title || 'Untitled' }
      }),
    [ours, read],
  )
  const [at, setAt] = useState(PAGES[0]?.id ?? '')
  const [query, setQuery] = useState('')
  const q = folded(query.trim().replace(/\s+/g, ' '))
  const shown = useMemo(() => all.filter((page) => !q || words(page).includes(q)), [q, all])
  const page = all.find((one) => one.id === at) ?? all[0]
  /** A page added by its link that is not read: in the demo, which has no server to read it; where it could not be read; or until it is. */
  const unread = page?.notion ? (ACCOUNT_DEMO ? 'demo' : read[page.notion] === null ? 'failed' : read[page.notion] === undefined ? 'reading' : null) : null

  const side = (
    <nav className="pg-side" aria-label="Pages">
      {/* (whose pages these are, where Notion names the workspace: Shrug's mark as the site's own icon draws
          it, and its name. Notion's is a menu of workspaces; there is one here, so it is a name and no button) */}
      <div className="pg-space">
        <span className="pg-space__icon" aria-hidden>
          <svg viewBox="0 0 100 100" width="20" height="20">
            <rect width="100" height="100" rx="20" fill="#000" />
            <path d={MARK} fill="#fff" transform={onGround(0.78)} />
          </svg>
        </span>
        <span className="pg-space__name">{SITE.name}</span>
      </div>
      {/* (Notion's Search is a row of its sidebar, under its own magnifying glass. Here the row is the field itself) */}
      <div className="pg-group">
        <label className="pg-row pg-search">
          <span className="pg-row__left" aria-hidden>
            <svg viewBox="0 0 20 20" width="22" height="22">
              <path fill="currentColor" d="M8.875 2.625a6.25 6.25 0 1 0 3.955 11.09l3.983 3.982a.625.625 0 1 0 .884-.884l-3.983-3.982a6.25 6.25 0 0 0-4.84-10.205m-5 6.25a5 5 0 1 1 10 0 5 5 0 0 1-10 0" />
            </svg>
          </span>
          <input type="text" value={query} placeholder="Search" aria-label="Search the pages" spellCheck={false} autoComplete="off" onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      <div className="pg-section">
        <h2 className="pg-label">Pages</h2>
        <ul className="pg-pages">
          {shown.map((one) => (
            <li key={one.id}>
              <button type="button" className="pg-row" aria-current={one.id === page?.id ? 'page' : undefined} onClick={() => setAt(one.id)}>
                <span className="pg-row__icon" aria-hidden>
                  <IconOf page={one} />
                </span>
                <span className="pg-row__name">{one.title}</span>
              </button>
            </li>
          ))}
        </ul>
        {!shown.length && (
          <p className="pg-none" role="status">
            No pages for “{query.trim()}”
          </p>
        )}
      </div>
    </nav>
  )

  return (
    <Window
      className="app pgwin"
      sidebar={side}
      sidebarWidth={240}
      lightsSize="large"
      lead={
        page ? (
          <span className="pg-crumb">
            <span className="pg-crumb__icon" aria-hidden>
              <IconOf page={page} />
            </span>
            <span className="pg-crumb__name">{page.title}</span>
          </span>
        ) : undefined
      }
      toolbar={
        page && onWeb(page.link) ? (
          <a className="pg-out" href={page.link} target="_blank" rel="noopener noreferrer">
            Open in Notion
            <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden />
            <span className="sr-only">, opens in a new tab</span>
          </a>
        ) : undefined
      }
      body={{ className: 'pgwin__body' }}
    >
      {page && (
        <article key={page.id} className="pg scrolls" aria-label={page.title} data-autofocus tabIndex={-1}>
          <div className="pg-page">
            <div className="pg-col">
              {page.icon && (
                <span className="pg-icon" aria-hidden>
                  {page.icon}
                </span>
              )}
              <h1 className="pg-title" data-alone={!page.icon || undefined}>
                {page.title}
              </h1>
              <div className="pg-blocks" aria-busy={unread === 'reading' || undefined}>
                {unread === 'demo' || unread === 'failed' ? (
                  <p className="pg-p" data-unread={unread}>
                    {unread === 'demo' ? 'On the real site this page is read from Notion.' : 'This page could not be read from Notion.'}
                  </p>
                ) : (
                  page.blocks.map((block, i) => <BlockOf key={i} block={block} />)
                )}
              </div>
            </div>
          </div>
        </article>
      )}
    </Window>
  )
}
