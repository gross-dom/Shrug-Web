import type { ReactNode } from 'react'
import { NOTABLE_OWNERS_NAME, NOTABLE_OWNERS_PAGES } from '../data/notable-owners'
import { account, docsOf, downloadDoc, readDoc, requestDoc, type Doc, type NotHere } from './account'
import { dockPoint } from './dom'
import { launchApp } from './launch'
import { onClosed } from './reopen'
import { createStore } from './store'
import { closeApp, focusWindow, openApp, wm } from './wm'

// What Preview has open (design/v1, "Preview"). Every document on the desktop opens there: the one-pager,
// which anyone may read, and the documents in the Updates folder, which are an LP's own. A paper is a
// document as Preview needs it: its name, where its pages come from, and what may be done with it.
//
// Nothing of a private document is in the page until its owner opens it: its pages are fetched then, from
// the store's server, which hands them only to someone they are for (os/account.ts, `readDoc`). When
// whoever is logged in changes, a private document is put away with them.

/** A page drawn here, by the site itself (the one-pager's): its size at 100%, and what is on it. */
export interface Sheet {
  w: number
  h: number
  draw: () => ReactNode
}

/** A page that is a picture of itself: its size at 100% (96 to the inch, as a sheet's is), the picture at the
 * widest it is kept with every size there is (as the browser is told of them), the small one the sidebar
 * shows, and its words, for someone who cannot see it. */
export interface Picture {
  w: number
  h: number
  src: string
  set: string
  small: string
  says: string
}

export interface Paper {
  /** What tells one document from another. */
  id: string
  /** The file's name, as the window's bar has it: One-pager.pdf */
  name: string
  /** Kept to the person it was prepared for: tagged Private, and their name is under its pages. */
  preparedFor: string | null
  /** Where its pages come from: drawn by the site; a PDF that is fetched when it is opened; or a picture of each
   * page, kept with the site, each fetched as its page comes into view (a deck of photographs too large to
   * send whole: Workspace's Notable Owners). */
  pages: { kind: 'sheets'; sheets: Sheet[] } | { kind: 'pdf'; read: () => Promise<Uint8Array | NotHere> } | { kind: 'pictures'; pictures: Picture[] }
  /** Saves it. Null where it is to be read here and not saved. */
  download: (() => unknown) | null
  /** For one that is not theirs to open: whose it is ("Shrug 3": it was written for the LPs of that), and how to ask for it. */
  ask?: { forWhom: string; asked: boolean; send: () => Promise<true | { error: string }> }
}

/** What Preview has open. `paper` is the document; with none, it is the one-pager, which is what Preview
 * shows when it is asked for by name. `wanted` is a document to go back to (a reload with one open): it is
 * found again once it is known who is logged in, and if it is not theirs any more the window closes. */
export const preview = createStore<{ paper: Paper | null; wanted: string | null }>({ paper: null, wanted: null })
// Closed, Preview closes its document (os/reopen.ts): opened again by its own icon it has what it has when nothing
// is named, the one-pager. A document asked for by name is opened in it as ever
onClosed('preview', () => preview.set((s) => (s.paper === null && s.wanted === null ? s : { paper: null, wanted: null })))

/** The one-pager, by the name Preview keeps it under. */
export const ONE_PAGER = 'one-pager'

/** What the open document goes by: kept with the desk, so that a reload comes back to it (os/deskmemory.ts). */
export const paperKept = () => (wm.get().wins.preview.open ? (preview.get().paper?.id ?? preview.get().wanted ?? ONE_PAGER) : null)

function show(from: string | null) {
  const el = from ? document.querySelector<HTMLElement>(from) : null
  const r = el?.getBoundingClientRect()
  openApp('preview', r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : dockPoint('preview'))
  focusWindow('preview')
}

/** Opens a document in Preview: its window comes out of the row that was opened, and to the front. */
export function openPaper(paper: Paper) {
  preview.set({ paper, wanted: null })
  show('.wf[data-app="updates"] .upd-row.on')
}

/** Opens a document in Preview out of what was pressed for it (a tile of Netflix's: apps/Netflix.tsx), and to the
 * front. Null is the one-pager, which is what Preview has when it is given no other. */
export function openPaperFrom(paper: Paper | null, from: string) {
  preview.set({ paper, wanted: null })
  show(from)
}

/** Opens the one-pager: in Preview, out of its file on the desk; on a phone, in the app it is there
 * (src/phone/apps/Papers.tsx). Nothing leaves for a tab of its own on either. */
export function openOnePager() {
  if (wm.get().compact) return launchApp('preview')
  preview.set({ paper: null, wanted: null })
  // (today it is in Apps, and opens out of Apps' icon in the corner: Dom, 2 Dec. 2002's desk still has its file)
  show(document.querySelector('[data-desk="one-pager"]') ? '[data-desk="one-pager"] .desk__icon' : '[data-desk="apps"] .desk__icon')
}

/** Workspace's Notable Owners, by the name Preview keeps it under, which is also its name in an address
 * (`?open=preview&at=notable-owners`). */
export const NOTABLE_OWNERS = 'notable-owners'

/** A PDF's point is a 72nd of an inch, and a page here is measured at 96 to the inch. */
const PER_POINT = 96 / 72

/** Notable Owners, as a paper (Dom, 1 Dec: "Notable owners button in WS opens the Notable owners PDF in a
 * preview style app"): anyone's to read, with nobody asked to log in. It is a picture of each page of Dom's
 * PDF (src/data/notable-owners.ts says where they come from, and how a page is left out). The PDF is not kept
 * in the site, so there is nothing to save, and Preview's Download is switched off for it. */
export const notableOwners: Paper = {
  id: NOTABLE_OWNERS,
  name: NOTABLE_OWNERS_NAME,
  preparedFor: null,
  pages: { kind: 'pictures', pictures: NOTABLE_OWNERS_PAGES.map((page) => ({ w: page.w * PER_POINT, h: page.h * PER_POINT, src: page.src, set: page.set, small: page.small, says: page.says })) },
  download: null,
}

/** Opens it: in Preview, in front, its window coming out of whatever was pressed for it (Workspace's pill, or
 * the line under a color's dots). Workspace is left as it was, behind. */
export function openNotableOwners(from: string | null = null) {
  preview.set({ paper: notableOwners, wanted: null })
  show(from)
}

/** A document that is kept with the site and is anyone's, by the name it goes by: what an address that names
 * one opens, and what a reload goes back to (os/crossing.ts, os/deskmemory.ts). Null for any other name. */
export const paperNamed = (name: string | null): Paper | null => (name === NOTABLE_OWNERS ? notableOwners : null)

/** A document of the Updates folder, as Preview has it. One that is theirs is fetched and read; one written
 * for others says so, and can be asked for from there. */
export function paperOf(doc: Doc): Paper {
  const who = account.get()
  return {
    id: `update:${doc.id}`,
    name: `${doc.name}.pdf`,
    // (one that is for everyone is nobody's in particular: it is not tagged Private, and has no name under it)
    preparedFor: doc.tag === 'Everyone' ? null : who.status === 'member' ? who.name || who.email : '',
    pages: { kind: 'pdf', read: () => readDoc(doc) },
    download: doc.download && doc.state === 'open' ? () => downloadDoc(doc) : null,
    ask: doc.state === 'request' || doc.state === 'requested' ? { forWhom: doc.tag, asked: doc.state === 'requested', send: () => requestDoc(doc) } : undefined,
  }
}

// A private document goes when the person it was prepared for does: logged out, or someone else logged in.
// (And when what they are shown changes, the paper that is open follows: one just asked for says Requested.)
if (typeof window !== 'undefined') {
  let was = ''
  account.subscribe(() => {
    const who = account.get()
    const now = who.status === 'member' ? who.email : ''
    const { paper } = preview.get()
    if (who.status === 'checking') return
    if (paper?.preparedFor != null && now !== was && was) {
      preview.set({ paper: null, wanted: null })
      if (wm.get().wins.preview.open) closeApp('preview')
    } else if (paper?.id.startsWith('update:')) {
      const doc = docsOf(who).find((d) => `update:${d.id}` === paper.id)
      const next = doc ? paperOf(doc) : null
      // Only where it says something new: the same paper, opened again, would begin its pages over
      if (next && (next.ask?.asked ?? null) !== (paper.ask?.asked ?? null)) preview.set({ paper: { ...paper, ask: next.ask }, wanted: null })
    }
    was = now
  })
}
