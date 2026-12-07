import saved from './write-pages.json'

// Notepad (src/apps/Notepad.tsx; it was called Write until 1 Dec): pages, set out as Notion sets them out.
//
// The first of them are Shrug's own (Dom, 1 Dec: "add this page alongside the current template ones"): pages
// Shrug keeps in Notion and has published, as a list of links (tools/write-pages.txt) that
// tools/write-pages.mjs reads from the published page and writes to write-pages.json, every block in the
// page's own order and every word as it is written there. To change one, change it in Notion and run the
// tool; to add or take one away, change the list and run it. Nothing of them is typed in here.
//
// After those, every page Shrug's Backend page in Notion links to (Dom, 3 Dec: "every notion URL inside this
// Notion URL is added to the Notion app on the website … and set up a daily checker to add new pages"): the tool
// saves them with the rest, and the site reads them again each day (api/notepad-pages.js), so that the window
// has a page the day after it is linked from there, without the site being built again (freshPages, below).
//
// After them are the templates (Dom, 30 Nov: "a simple list of pages on the left (I will link to these later,
// just do templates for now)"): each is one of the kinds of page there will be, with its words still to come,
// so every word of them is in [square brackets], as everything written for Shrug to fill in is.

/** A run of a line's words: plain, bold, italic, or leading somewhere. */
export interface Run {
  t: string
  b?: boolean
  i?: boolean
  to?: string
}

/** What a line says: plain words, or runs of them where some are marked. A line may break where its writer broke it. */
export type Words = string | Run[]

/** A heading is one of Notion's three (1 the largest); a template's, which says none, is set as the third. */
export type Block = { kind: 'heading'; text: Words; level?: 1 | 2 | 3 } | { kind: 'text'; text: Words } | { kind: 'bullets'; items: Words[] } | { kind: 'todos'; items: { text: Words; done?: boolean }[] } | { kind: 'quote'; text: Words } | { kind: 'rule' }

export interface Page {
  id: string
  /** The small picture beside its name, as Notion has one for a page; or none ('') where the page has none. */
  icon: string
  title: string
  /** Where the page is kept, once it is somewhere: it opens there, in a tab of its own. */
  link?: string
  /** The page it was linked from, for a page the Backend page links to: these are the ones read again each day. */
  from?: string
  /** A page Shrug's team has added in Settings by its link (`Listed`, below): it is read from Notion when the window
   *  opens, and its blocks are empty until then. */
  notion?: string
  blocks: Block[]
}

/** A line's words with nothing marked: to search in, and to say aloud. */
export const plain = (words: Words) => (typeof words === 'string' ? words : words.map((run) => run.t).join(''))

const TEMPLATES: Page[] = [
  {
    id: 'memo',
    icon: '📝',
    title: '[Memo]',
    blocks: [
      { kind: 'text', text: '[A paragraph that says what this page is about.]' },
      { kind: 'heading', text: '[A heading]' },
      { kind: 'text', text: '[A paragraph under it.]' },
      { kind: 'heading', text: '[Another heading]' },
      { kind: 'text', text: '[And a paragraph under that.]' },
    ],
  },
  {
    id: 'list',
    icon: '📚',
    title: '[List]',
    blocks: [
      { kind: 'text', text: '[A line that says what is listed here.]' },
      { kind: 'bullets', items: ['[The first thing]', '[The second thing]', '[The third thing]', '[The fourth thing]'] },
    ],
  },
  {
    id: 'checklist',
    icon: '✅',
    title: '[Checklist]',
    blocks: [
      { kind: 'heading', text: '[What is being worked through]' },
      {
        kind: 'todos',
        items: [{ text: '[Something done]', done: true }, { text: '[Something still to do]' }, { text: '[Something else still to do]' }],
      },
    ],
  },
  {
    id: 'notes',
    icon: '🗂️',
    title: '[Notes]',
    blocks: [
      { kind: 'heading', text: '[A first section]' },
      { kind: 'bullets', items: ['[A note]', '[Another note]'] },
      { kind: 'heading', text: '[A second section]' },
      { kind: 'bullets', items: ['[A note]', '[Another note]', '[And another]'] },
    ],
  },
  {
    id: 'letter',
    icon: '✉️',
    title: '[Letter]',
    blocks: [{ kind: 'quote', text: '[A line worth setting apart.]' }, { kind: 'text', text: '[The letter itself, a paragraph.]' }, { kind: 'text', text: '[And another paragraph.]' }, { kind: 'rule' }, { kind: 'text', text: '[Who it is from.]' }],
  },
]

/** Every page, in the order the window lists them: Shrug's own, then the templates. */
export const PAGES: Page[] = [...(saved as Page[]), ...TEMPLATES]

/** The pages again with the Backend's as the site read them today (freshPages) in place of the ones the build
 *  saved: where they were in the list, in the order the Backend page now links to them. */
export function withFresh(fresh: Page[]): Page[] {
  const at = PAGES.findIndex((page) => page.from)
  const rest = PAGES.filter((page) => !page.from)
  const ours = fresh.filter((page, i) => !rest.some((other) => other.id === page.id) && fresh.findIndex((other) => other.id === page.id) === i)
  const where = at < 0 ? (saved as Page[]).length : at
  return [...rest.slice(0, where), ...ours, ...rest.slice(where)]
}

let asked: Promise<Page[] | null> | undefined

/** The pages the Backend page links to, as the site read them today (api/notepad-pages.js); asked for once, the
 *  first time the window opens. Nothing (null) where there is no such address (the site run on its own, or its
 *  checks) or it gives no answer: the window then keeps the pages the build saved. */
export function freshPages(): Promise<Page[] | null> {
  asked ??= fetch('/api/notepad-pages', { headers: { accept: 'application/json' } })
    .then((answer) => (answer.ok && answer.headers.get('content-type')?.includes('application/json') ? answer.json() : null))
    .then((said: { pages?: unknown } | null) => (Array.isArray(said?.pages) && said.pages.every((page) => typeof page?.id === 'string' && typeof page?.title === 'string' && Array.isArray(page?.blocks)) ? (said.pages as Page[]) : null))
    .catch(() => null)
  return asked
}

// ---- The pages as Shrug's team has listed them in Settings (src/content/notepad.ts; Dom, 8 Dec: "I should be able to
// add Notion URLs here, and change their names in the sidebar"): which are shown, in what order, under what name,
// and pages added by their link on Notion. A page the site was built with keeps what it says, as the build and the
// daily reading have it; one added by its link is read from Notion by the site's server (store/api/notion.ts,
// `?page=`), which reads only a page Notepad lists, and only on Notion.

/** One of the pages as Settings lists it: one the site was built with, by its id, under a name of the team's (or its
 *  own title, where `name` is empty); or one added by its link. */
export type Listed = { id: string; name: string; built: true } | { id: string; name: string; built: false; link: string }

export const LISTED: { now: Listed[] | null } = { now: null }

/** The pages as Shrug's team has set them (src/content/notepad.ts). */
export const drawListed = (next: Listed[]) => void (LISTED.now = next)

/** The pages the site was built with, by their ids. */
const BUILT_IDS = new Set(PAGES.map((page) => page.id))

/** The pages as the window lists them: as the team has set them in Settings, where they have; otherwise as they
 *  are. A page the Backend page links to that is newer than the list in Settings is listed after the Backend's
 *  others, as it would be with no list. */
export function listed(all: Page[]): Page[] {
  const now = LISTED.now
  if (!now) return all
  const byId = new Map(all.map((page) => [page.id, page]))
  const pages: Page[] = []
  for (const one of now) {
    if (!one.built) pages.push({ id: one.id, icon: '', title: one.name, link: one.link, notion: one.link, blocks: [] })
    else {
      const page = byId.get(one.id)
      if (page) pages.push(one.name ? { ...page, title: one.name } : page)
    }
  }
  const newer = all.filter((page) => page.from && !BUILT_IDS.has(page.id) && !now.some((one) => one.id === page.id))
  const after = pages.map((page) => !!page.from).lastIndexOf(true)
  pages.splice(after < 0 ? pages.length : after + 1, 0, ...newer)
  return pages
}

const READ = new Map<string, Promise<Page | null>>()

/** A page added by its link, as the site's server read it from Notion (store/api/notion.ts): asked for once in a
 *  visit. Null where it could not be read: not published to the web, a block Notepad has no way to show, Notion not
 *  answering, or no server to ask. */
export function readPage(link: string): Promise<Page | null> {
  let asked = READ.get(link)
  if (!asked) {
    asked = fetch(`/api/notion?page=${encodeURIComponent(link)}`, { headers: { accept: 'application/json' } })
      .then((answer) => (answer.ok && answer.headers.get('content-type')?.includes('application/json') ? answer.json() : null))
      .then((said: { page?: Page } | null) => {
        const page = said?.page
        return page && typeof page.title === 'string' && typeof page.icon === 'string' && Array.isArray(page.blocks) ? page : null
      })
      .catch(() => null)
    READ.set(link, asked)
  }
  return asked
}
