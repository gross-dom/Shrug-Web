import { ESSAYS } from '../data/essays'
import { onClosed } from './reopen'
import { createStore } from './store'

// What Write has open, and the documents a visitor has written in it (src/apps/Essays.tsx). An essay is Shrug's
// and is data (data/essays.ts); a document is the visitor's own: what they typed, kept in their own browser and
// nowhere else, so that it is there when they come back to it. Nothing of it is sent anywhere.

/** A paragraph's style, as Pages names them. */
export const STYLES = [
  { id: 'title', name: 'Title', size: 30 },
  { id: 'subtitle', name: 'Subtitle', size: 21 },
  { id: 'heading', name: 'Heading', size: 18 },
  { id: 'heading2', name: 'Heading 2', size: 16 },
  { id: 'body', name: 'Body', size: 11 },
  { id: 'caption', name: 'Caption', size: 9 },
] as const
export type StyleId = (typeof STYLES)[number]['id']
export const styleOf = (id: string | null | undefined) => STYLES.find((style) => style.id === id) ?? STYLES[4]
export const ALIGNS = ['left', 'center', 'right', 'justify'] as const
export type Align = (typeof ALIGNS)[number]

/** A document of the visitor's: what it is called, what is in it (as the page holds it), when it was begun and when it was last changed. */
export interface Doc {
  id: string
  name: string
  html: string
  made: number
  at: number
}

/** What the window is showing: one of the visitor's documents, one of Shrug's essays, or the list of both. */
export type Showing = { kind: 'doc'; id: string } | { kind: 'essay'; id: string } | { kind: 'browser' }

const KEY = 'shrug:write.v1'
/** A document with nothing in it: one empty paragraph of body text. */
export const BLANK = '<p data-style="body"><br></p>'

// ---- What may be in a document. It is the visitor's own typing, but it comes back out of storage as markup,
// and what is pasted into a page can be anything: only what Write itself makes is kept.

const BLOCKS = new Set(['P'])
const INLINE = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'SPAN'])

function cleanInline(from: Node, into: HTMLElement, doc: Document) {
  for (const node of Array.from(from.childNodes)) {
    if (node.nodeType === 3) into.appendChild(doc.createTextNode(node.textContent ?? ''))
    else if (node instanceof HTMLElement) {
      // (what is not a mark Write makes is kept as its words alone)
      const keep = INLINE.has(node.tagName) ? doc.createElement(node.tagName === 'STRONG' ? 'b' : node.tagName === 'EM' ? 'i' : node.tagName === 'STRIKE' ? 's' : node.tagName.toLowerCase()) : null
      const size = Number(node.getAttribute('data-size'))
      if (keep && node.tagName === 'SPAN' && size >= 6 && size <= 144) {
        keep.setAttribute('data-size', String(size))
        keep.style.fontSize = `${size}px`
      }
      if (keep && keep.tagName !== 'BR') cleanInline(node, keep, doc)
      if (keep) into.appendChild(keep)
      else cleanInline(node, into, doc)
    }
  }
}

/** Markup as Write keeps it: paragraphs, each of a style Pages has, aligned one of four ways and perhaps of a size
 * of its own; bold, italic, underlined and struck words in them; and page breaks. Anything else is left out. */
export function clean(html: string): string {
  if (typeof DOMParser === 'undefined') return BLANK
  const read = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  const out = read.createElement('div')
  for (const node of Array.from(read.body.childNodes)) {
    if (node instanceof HTMLElement && node.hasAttribute('data-break')) {
      const cut = read.createElement('div')
      cut.className = 'wr-break'
      cut.setAttribute('data-break', '')
      cut.setAttribute('contenteditable', 'false')
      out.appendChild(cut)
      continue
    }
    // (words left outside any paragraph, as a browser leaves them when everything has been deleted, are a paragraph)
    const block = read.createElement('p')
    const el = node instanceof HTMLElement ? node : null
    block.setAttribute('data-style', styleOf(el?.getAttribute('data-style')).id)
    const align = el?.getAttribute('data-align')
    if (align && (ALIGNS as readonly string[]).includes(align) && align !== 'left') block.setAttribute('data-align', align)
    const size = Number(el?.getAttribute('data-size'))
    if (size >= 6 && size <= 144) {
      block.setAttribute('data-size', String(size))
      block.style.fontSize = `${size}px`
    }
    if (el && (BLOCKS.has(el.tagName) || el.tagName === 'DIV')) cleanInline(el, block, read)
    else if (el) cleanInline({ childNodes: [el] } as unknown as Node, block, read)
    else if ((node.textContent ?? '').trim()) block.appendChild(read.createTextNode(node.textContent ?? ''))
    else continue
    if (!block.childNodes.length) block.appendChild(read.createElement('br'))
    out.appendChild(block)
  }
  return out.innerHTML || BLANK
}

// ---- Kept in the visitor's browser

interface Kept {
  docs: Doc[]
  open: string | null
}

function read(): Kept {
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<Kept> | null
    const docs = Array.isArray(kept?.docs) ? kept!.docs.filter((doc): doc is Doc => !!doc && typeof doc.id === 'string' && typeof doc.name === 'string' && typeof doc.html === 'string').map((doc) => ({ id: doc.id, name: doc.name.slice(0, 80) || 'Untitled', html: clean(doc.html), made: Number(doc.made) || Date.now(), at: Number(doc.at) || Date.now() })) : []
    return { docs, open: typeof kept?.open === 'string' && docs.some((doc) => doc.id === kept!.open) ? kept!.open! : null }
  } catch {
    return { docs: [], open: null }
  }
}

/** The name a new document is given, as Pages gives it: Untitled, then Untitled 2, and so on. */
const untitled = (docs: Doc[]) => {
  for (let n = 1; ; n++) {
    const name = n === 1 ? 'Untitled' : `Untitled ${n}`
    if (!docs.some((doc) => doc.name === name)) return name
  }
}

const blank = (docs: Doc[]): Doc => ({ id: `d${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`, name: untitled(docs), html: BLANK, made: Date.now(), at: Date.now() })

/** How Write is found when it is first opened: with essays to read, the list of them, the way Pages lists
 * documents; with none (Shrug has supplied none yet), the document the visitor was last in, or, where they have
 * none either, a new blank one, which is what Pages opens on when it has nothing to open. */
function first(): { docs: Doc[]; showing: Showing } {
  const kept = typeof window === 'undefined' ? { docs: [], open: null } : read()
  if (ESSAYS.length) return { docs: kept.docs, showing: { kind: 'browser' } }
  const last = kept.docs.find((doc) => doc.id === kept.open) ?? [...kept.docs].sort((a, b) => b.at - a.at)[0]
  if (last) return { docs: kept.docs, showing: { kind: 'doc', id: last.id } }
  const doc = blank(kept.docs)
  return { docs: [doc], showing: { kind: 'doc', id: doc.id } }
}

export const writeDocs = createStore<{ docs: Doc[]; showing: Showing }>(first())

function keep() {
  const { docs, showing } = writeDocs.get()
  try {
    // (a document nothing was ever typed in is not kept: opening Write leaves nothing behind)
    const worth = docs.filter((doc) => doc.html !== BLANK || doc.at !== doc.made)
    window.localStorage.setItem(KEY, JSON.stringify({ docs: worth, open: showing.kind === 'doc' ? showing.id : null } satisfies Kept))
  } catch {
    // No storage: what is written is there for as long as the page is open
  }
}

/** A new blank document, opened. (One that is still blank is gone back to, and no second one made.) */
export function newDoc() {
  const { docs } = writeDocs.get()
  const empty = docs.find((doc) => doc.html === BLANK)
  const doc = empty ?? blank(docs)
  writeDocs.set({ docs: empty ? docs : [...docs, doc], showing: { kind: 'doc', id: doc.id } })
  keep()
}

export function openDoc(id: string) {
  if (!writeDocs.get().docs.some((doc) => doc.id === id)) return
  writeDocs.set((s) => ({ ...s, showing: { kind: 'doc', id } }))
  keep()
}

// (an essay that is a PDF is not a document Write draws: it is read in Preview, os/essay-paper.ts)
export function openEssay(id: string): boolean {
  if (!ESSAYS.some((essay) => essay.id === id && !essay.pdf)) return false
  writeDocs.set((s) => ({ ...s, showing: { kind: 'essay', id } }))
  return true
}

/** The list of documents: Shrug's essays and the visitor's own. */
export const showBrowser = () => writeDocs.set((s) => (s.showing.kind === 'browser' ? s : { ...s, showing: { kind: 'browser' } }))

/** What a document holds now, kept. */
export function keepDoc(id: string, html: string) {
  const s = writeDocs.get()
  const doc = s.docs.find((one) => one.id === id)
  if (!doc || doc.html === html) return
  writeDocs.set({ ...s, docs: s.docs.map((one) => (one.id === id ? { ...one, html, at: Date.now() } : one)) })
  keep()
}

/** One of the visitor's documents, thrown away. */
export function removeDoc(id: string) {
  const s = writeDocs.get()
  const docs = s.docs.filter((doc) => doc.id !== id)
  writeDocs.set({ docs, showing: s.showing.kind === 'doc' && s.showing.id === id ? { kind: 'browser' } : s.showing })
  keep()
}

// Closed, Write opens again where it opens on a first visit (os/reopen.ts): with essays to read, the list of them;
// with none, a blank document (the one still blank, if there is one: no second is made). The visitor's own
// documents are theirs and are all kept, in the list; only where the window is looking is put back
onClosed('write', () => (ESSAYS.length ? showBrowser() : newDoc()))
