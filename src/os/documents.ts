import { DOC_ROLES, docNameOf, type EditableDoc } from '../../store/shared/documents'
import { SAID_OF } from '../../store/shared/noted'
import { UPDATE_GROUPS } from '../../store/shared/rules'
import { ACCOUNT_DEMO, demoDocsBuilt, refreshAccount } from './account'
import { readDocEdits, withDocEdits, writeDocEdits } from './demo-documents'
import { addNoted, noteHere, type KeptBack } from './noted'
import { savedNow } from './published'
import { createStore } from './store'
import { isPdf, uploadFile, type Sending } from './upload'

// Updates' documents, as Settings adds and changes them (src/apps/settings-documents.tsx; Dom, 8 Dec: "there is
// an uploader inside updates with the files + their visibility"). On the real site they are rows of Airtable's
// Products, read through the server's door for them (store/api/documents.ts) as the pane opens, and a change is
// sent there at once: like a product, a document's home is Airtable, where somebody may change it too, so it is
// not one of the changes the window keeps until Save. A PDF goes to the site's file store first, and from there
// into Airtable, which is where it is kept (the door says how).
//
// In the demo there is no server: the documents are the demo's own, and what is changed or added is kept in this
// browser (os/demo-documents.ts), which is where the demo's Updates window reads them from.

export interface Documents {
  list: EditableDoc[]
  /** The roles a document can be ticked for. */
  roles: string[]
  status: 'idle' | 'loading' | 'ready' | 'down'
}
export const documents = createStore<Documents>({ list: [], roles: [...DOC_ROLES], status: 'idle' })

export type Outcome = { ok: true; document: EditableDoc } | { ok: false; said: string }

const SAID: Record<string, string> = {
  forbidden: 'You are not signed in as one of the team.',
  gone: 'This document could not be read from Airtable. It may have been deleted there.',
  name: 'A document needs a name.',
  roles: 'One of those is not a role in Airtable (Members → Roles).',
  file: 'That file could not be added. Try again.',
  unset: 'Uploads are not set up yet.',
  server: 'Airtable did not answer. Try again in a moment.',
}
const NOT_SAVED = 'That didn’t save. Try again.'
const no = (said: string): Outcome => ({ ok: false, said })

/** A document saved or made: put in its place in the list (a new one first), and the desk's own Updates asked again. */
function keep(document: EditableDoc): Outcome {
  documents.set((s) => ({ ...s, list: s.list.some((doc) => doc.id === document.id) ? s.list.map((doc) => (doc.id === document.id ? document : doc)) : [document, ...s.list] }))
  void refreshAccount()
  return { ok: true, document }
}

// ---- The real site

async function ask(method: 'GET' | 'POST', body?: unknown): Promise<{ status: number; answer: Record<string, unknown> } | null> {
  try {
    const res = await fetch('/api/documents', { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin', cache: 'no-store' })
    const answer: unknown = await res.json().catch(() => null)
    return { status: res.status, answer: answer && typeof answer === 'object' ? (answer as Record<string, unknown>) : {} }
  } catch {
    return null
  }
}
const isDoc = (value: unknown): value is EditableDoc => !!value && typeof value === 'object' && typeof (value as EditableDoc).id === 'string' && Array.isArray((value as EditableDoc).visibleTo)

async function sent(body: Record<string, unknown>): Promise<Outcome> {
  const got = await ask('POST', body)
  if (!got) return no(NOT_SAVED)
  if (got.status === 200 && isDoc(got.answer.document)) {
    // (kept, in Airtable: Settings says how long until it is everyone's, published.ts; and History's line of it)
    savedNow()
    addNoted(got.answer.noted)
    return keep(got.answer.document)
  }
  return no(SAID[String(got.answer.error ?? '')] ?? NOT_SAVED)
}

// ---- The demo

const demoList = () => withDocEdits(demoDocsBuilt())
/** A change kept in this browser, and History's line of it (`what`: from the document as it was and as it is;
 * null where nothing changed), with the document as it was, so that the line can be put back. */
function demoSave(id: string, change: Partial<Omit<EditableDoc, 'id'>>, what: (now: EditableDoc, was: EditableDoc) => string | null): Outcome {
  const edits = readDocEdits()
  const made = edits.made.some((doc) => doc.id === id)
  const was = demoList().find((doc) => doc.id === id)
  if (!was) return no(SAID.gone!)
  writeDocEdits(made ? { ...edits, made: edits.made.map((doc) => (doc.id === id ? { ...doc, ...change } : doc)) } : { ...edits, changed: { ...edits.changed, [id]: { ...edits.changed[id], ...change } } })
  const now = demoList().find((doc) => doc.id === id)!
  const line = what(now, was)
  if (line) noteHere('updates', line, { table: 'documents', rows: [{ id, was }] })
  return keep(now)
}

/** The demo's Put Back (os/history.ts): each document as it was. It answers with what it wrote over; or null
 * where none of them is here any more. */
export function putBackHere(back: KeptBack): KeptBack | null {
  const edits = readDocEdits()
  const stands = demoList()
  const over: KeptBack = { table: 'documents', rows: [] }
  for (const { id, was } of back.rows) {
    const now = stands.find((doc) => doc.id === id)
    const had = was as EditableDoc | null
    if (!now || !had || had.id !== id) continue
    over.rows.push({ id, was: now })
    const { id: _, ...fields } = had
    if (edits.made.some((doc) => doc.id === id)) edits.made = edits.made.map((doc) => (doc.id === id ? had : doc))
    else edits.changed = { ...edits.changed, [id]: fields }
  }
  if (!over.rows.length) return null
  writeDocEdits(edits)
  documents.set((s) => (s.status === 'idle' ? s : { ...s, list: demoList() }))
  void refreshAccount()
  return over
}

// ---- Asked of either

/** Reads the documents, and the roles one can be ticked for. */
export async function loadDocuments(): Promise<void> {
  documents.set((s) => ({ ...s, status: s.status === 'ready' ? 'ready' : 'loading' }))
  if (ACCOUNT_DEMO) return documents.set((s) => ({ ...s, list: demoList(), status: 'ready' }))
  const got = await ask('GET')
  const list = got?.status === 200 && Array.isArray(got.answer.documents) ? got.answer.documents.filter(isDoc) : null
  if (!list) return documents.set((s) => ({ ...s, status: s.status === 'ready' ? 'ready' : 'down' }))
  const roles = Array.isArray(got!.answer.roles) ? got!.answer.roles.filter((role): role is string => typeof role === 'string' && role !== '') : []
  documents.set((s) => ({ list, roles: roles.length ? roles : s.roles, status: 'ready' }))
}

/** A PDF from the computer, added as a document: named after its file, and shown to nobody until somebody says who. */
export async function addDocument(file: File, sending: Sending = {}): Promise<Outcome> {
  if (!isPdf(file)) return no('That is not a PDF.')
  if (ACCOUNT_DEMO) {
    const document: EditableDoc = { id: `made-${Date.now().toString(36)}`, name: docNameOf(file.name), group: UPDATE_GROUPS[0]!, visibleTo: [], file: file.name, hidden: false, added: new Date().toISOString() }
    const edits = readDocEdits()
    writeDocEdits({ ...edits, made: [document, ...edits.made] })
    noteHere('updates', SAID_OF.added(document.name))
    return keep(document)
  }
  const up = await uploadFile(file, { ...sending, as: 'document' })
  if (!up.ok) return no(up.said)
  return sent({ op: 'create', url: up.url, filename: file.name })
}

/** Another PDF in place of the one a document has. */
export async function replaceFile(id: string, file: File, sending: Sending = {}): Promise<Outcome> {
  if (!isPdf(file)) return no('That is not a PDF.')
  if (ACCOUNT_DEMO) return demoSave(id, { file: file.name }, (now) => SAID_OF.fileReplaced(now.name))
  const up = await uploadFile(file, { ...sending, as: 'document' })
  if (!up.ok) return no(up.said)
  return sent({ op: 'file', id, url: up.url, filename: file.name })
}

/** A document's name, where it is filed, or who is shown it. */
export async function saveDocument(id: string, change: { name?: string; group?: string; visibleTo?: string[] }): Promise<Outcome> {
  if (ACCOUNT_DEMO)
    return demoSave(id, change, (now, was) => {
      const parts = [
        ...(now.name !== was.name ? [{ name: 'Name', was: was.name, now: now.name }] : []),
        ...(now.group !== was.group ? [{ name: 'Filed under', was: was.group, now: now.group }] : []),
        ...(now.visibleTo.join() !== was.visibleTo.join() ? [{ name: 'Who sees it' }] : []),
      ]
      return parts.length ? SAID_OF.changed(was.name, parts) : null
    })
  return sent({ op: 'update', id, ...change })
}

/** Hidden: in nobody's Updates, and still in Airtable. Or shown again. */
export async function hideDocument(id: string, hidden: boolean): Promise<Outcome> {
  if (ACCOUNT_DEMO) return demoSave(id, { hidden }, (now, was) => (now.hidden === was.hidden ? null : hidden ? SAID_OF.hidden(now.name) : SAID_OF.shown(now.name)))
  return sent({ op: hidden ? 'hide' : 'show', id })
}
