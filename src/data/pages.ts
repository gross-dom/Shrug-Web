import saved from './write-pages.json'

// Notepad (src/apps/Notepad.tsx; it was called Write until 1 Dec): pages, set out as Notion sets them out.
//
// The first of them are Shrug's own (Dom, 1 Dec: "add this page alongside the current template ones"): pages
// Shrug keeps in Notion and has published, as a list of links (tools/write-pages.txt) that
// tools/write-pages.mjs reads from the published page and writes to write-pages.json, every block in the
// page's own order and every word as it is written there. To change one, change it in Notion and run the
// tool; to add or take one away, change the list and run it. Nothing of them is typed in here.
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

export type Block = { kind: 'heading'; text: Words } | { kind: 'text'; text: Words } | { kind: 'bullets'; items: Words[] } | { kind: 'todos'; items: { text: Words; done?: boolean }[] } | { kind: 'quote'; text: Words } | { kind: 'rule' }

export interface Page {
  id: string
  /** The small picture beside its name, as Notion has one for a page. */
  icon: string
  title: string
  /** Where the page is kept, once it is somewhere: it opens there, in a tab of its own. */
  link?: string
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
