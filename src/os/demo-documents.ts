import type { EditableDoc } from '../../store/shared/documents'

// The demo's own documents for Updates, as Settings changes them (src/os/documents.ts). The demo has no server
// and no Airtable: what is changed or added there is kept in this browser, over the five the demo is built with
// (src/os/account.ts, DEMO_UPDATES), which is where the demo's Updates window reads them from. A PDF added in
// the demo is not kept, only its name: the demo draws a stand-in for every document it opens.
//
// It is a file of its own, and asks nothing of the account, so that the account can read it.

export interface DocEdits {
  /** What was changed of a document the demo is built with, by its id. */
  changed: Record<string, Partial<Omit<EditableDoc, 'id'>>>
  /** The ones added here, the newest first. */
  made: EditableDoc[]
}

const KEPT = 'shrug:documents-demo.v1'
const NONE: DocEdits = { changed: {}, made: [] }

export function readDocEdits(): DocEdits {
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEPT) ?? 'null') as DocEdits | null
    return kept && typeof kept === 'object' && kept.changed && typeof kept.changed === 'object' && Array.isArray(kept.made) ? kept : NONE
  } catch {
    return NONE
  }
}

export function writeDocEdits(next: DocEdits) {
  try {
    window.localStorage.setItem(KEPT, JSON.stringify(next))
  } catch {
    // No storage: the change lasts as long as the page does not
  }
}

/** The demo's documents as Settings shows them: the ones added first, then the ones it is built with, each as it was last saved. */
export const withDocEdits = (built: EditableDoc[], edits: DocEdits = readDocEdits()): EditableDoc[] => [...edits.made, ...built.map((doc) => (edits.changed[doc.id] ? { ...doc, ...edits.changed[doc.id] } : doc))]
