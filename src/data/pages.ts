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
