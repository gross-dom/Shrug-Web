import { useMemo, useState } from 'react'
import { ArrowUpRight, Check, Search } from 'lucide-react'
import { PAGES, type Block, type Page } from '../data/pages'
import { Window } from '../kit/window'
import { useThen } from '../os/era'
import { EraNotYet } from './EraNotYet'
import { folded } from './fold'
import '../styles/desk/pages.css'

// Write (Dom, 30 Nov: "Make a blank app called Write (Notion logo)", and then, with a picture of Notion beside
// it: "Add a Notion app with a simple list of pages on the left (I will link to these later, just do
// templates for now)"). So it is set out as Notion is in that picture: a pale sidebar with a field to search
// in and the pages down it, each with its small picture and its name; and beside it the page that is open,
// its name over it in the bar, then its picture large, its title, and what it says, in Notion's own measure.
//
// The pages are templates for now (data/pages.ts): one of each kind of page there will be, their words in
// [square brackets] until Shrug writes them. A page that is kept somewhere else has the way to it in the bar.
// Nothing here is typed into: it is for reading. It is today's alone: 2002 has no such window.

const words = (page: Page) => folded([page.title, ...page.blocks.flatMap((block) => ('text' in block ? [block.text] : 'items' in block ? block.items.map((item) => (typeof item === 'string' ? item : item.text)) : []))].join(' '))

function BlockOf({ block }: { block: Block }) {
  if (block.kind === 'heading') return <h2 className="pg-h">{block.text}</h2>
  if (block.kind === 'text') return <p className="pg-p">{block.text}</p>
  if (block.kind === 'quote') return <blockquote className="pg-quote">{block.text}</blockquote>
  if (block.kind === 'rule') return <hr className="pg-rule" />
  if (block.kind === 'bullets')
    return (
      <ul className="pg-list">
        {block.items.map((item, i) => (
          <li key={i}>{item}</li>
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
          <span>{item.text}</span>
        </li>
      ))}
    </ul>
  )
}

export function PagesApp() {
  // (in 2002, Change Era, there is no such thing: it is today's alone)
  return useThen() ? <EraNotYet name="Write" /> : <PagesToday />
}

function PagesToday() {
  const [at, setAt] = useState(PAGES[0]?.id ?? '')
  const [query, setQuery] = useState('')
  const q = folded(query.trim())
  const shown = useMemo(() => PAGES.filter((page) => !q || words(page).includes(q)), [q])
  const page = PAGES.find((one) => one.id === at) ?? PAGES[0]

  const side = (
    <nav className="pg-side" aria-label="Pages">
      <label className="pg-search">
        <Search size={14} strokeWidth={2} aria-hidden />
        <input type="text" value={query} placeholder="Search" aria-label="Search the pages" spellCheck={false} autoComplete="off" onChange={(e) => setQuery(e.target.value)} />
      </label>
      <h2 className="pg-label">Pages</h2>
      <ul className="pg-pages">
        {shown.map((one) => (
          <li key={one.id}>
            <button type="button" className="pg-row" aria-current={one.id === page?.id ? 'page' : undefined} onClick={() => setAt(one.id)}>
              <span className="pg-row__icon" aria-hidden>
                {one.icon}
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
    </nav>
  )

  return (
    <Window
      className="app pgwin"
      sidebar={side}
      sidebarWidth={248}
      lightsSize="large"
      lead={
        page ? (
          <div className="pg-bar">
            <span className="pg-crumb">
              <span aria-hidden>{page.icon}</span>
              <b>{page.title}</b>
            </span>
            {page.link && (
              <a className="pg-out" href={page.link} target="_blank" rel="noopener noreferrer">
                Open in Notion
                <ArrowUpRight size={14} strokeWidth={2} aria-hidden />
                <span className="sr-only">, opens in a new tab</span>
              </a>
            )}
          </div>
        ) : undefined
      }
      body={{ className: 'pgwin__body' }}
    >
      {page && (
        <article key={page.id} className="pg scrolls" aria-label={page.title} data-autofocus tabIndex={-1}>
          <div className="pg-page">
            <span className="pg-icon" aria-hidden>
              {page.icon}
            </span>
            <h1 className="pg-title">{page.title}</h1>
            {page.blocks.map((block, i) => (
              <BlockOf key={i} block={block} />
            ))}
          </div>
        </article>
      )}
    </Window>
  )
}
