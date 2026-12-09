import { del, list as stored } from '@vercel/blob'
import { add, all, change, choicesOf, F, files, list, num, one, str, T, type Fields, type Row } from './_lib/airtable.js'
import { env } from './_lib/env.js'
import { setFiles } from './_lib/files.js'
import { json, read } from './_lib/http.js'
import { changes, heldIn, noteIt, type Undo } from './_lib/noted.js'
import { teamAsking } from './_lib/team.js'
import { DOC_ROLES, docGroupIn, docNameIn, docNameOf, docSeenBy, docVisibleIn, isUpdatesGroup, rolesNow as namedNow, type EditableDoc } from '../shared/documents.js'
import { NOTED_ROWS, SAID_OF } from '../shared/noted.js'
import { PUBLIC, UPDATE_GROUPS } from '../shared/rules.js'
import { UPLOADS } from '../shared/uploads.js'

// Updates' documents, added and changed in Settings (the desktop site's src/apps/settings-documents.tsx; Dom,
// 8 Dec: "there is an uploader inside updates with the files + their visibility"). What a document is, and what
// a role is, is shared/documents.ts.
//
// Airtable's Products is where the documents are, and stays so: this door reads the rows whose Kind is Document
// and writes to them, and keeps nothing of its own. A document changed in Airtable is what the next read here
// shows; one changed here is in Airtable at once, and in Updates within the half minute the store's read is kept.
//
//   GET                                     one of Shrug's team: { documents, roles, rolesFrom }. Every document
//                                           of Updates, hidden ones too, in Updates' order; and the roles one can
//                                           be ticked for (Members → Roles' choices, or the list as built where
//                                           the token may not read them: rolesFrom says which).
//   POST { op: 'create', url, filename }    a new document from a PDF just uploaded: named after its file, filed
//                                           under Funds, first in its list, and ticked for nobody, so that nobody
//                                           is shown it until somebody says who.
//        { op: 'update', id, name?, group?, visibleTo? }   its name, where it is filed, who is shown it
//        { op: 'file', id, url, filename }  another PDF in place of the one it has
//        { op: 'hide' | 'show', id }        Status to Hidden, or to Available
//
// The file. A PDF goes from the team member's browser to the site's file store (api/upload.ts, the folder
// documents/), and its address there is what is sent here. It is handed to Airtable, which fetches it and keeps
// its own copy in Products → File; once it has, the one in the file store is deleted. A document is handed to a
// reader only by api/file.ts, after the rule has been asked whether it is theirs, and has no address of its own
// to pass on. Whatever is still in documents/ a while later (a save that was never finished) is swept out as the
// list is next read.
//
// Who may. Reading and every change are the team's (Members → Role has "Team", read as this is asked), and
// anyone else is refused, each the same way, as Settings' other doors refuse them. Nothing here deletes a row:
// a document that is not wanted is Hidden, and stays in Airtable.
//
// History (Dom, 11 Dec: "can we please make sure that we can revert accidental changes and that we're tracking
// change history accurately?"). Each change that is written is a line in Settings' History, in Updates' pane,
// under whoever made it (_lib/noted.ts; the words, shared/noted.ts), and the answer carries it (`noted`). With
// it is kept what the change wrote over, so that it can be put back (api/history.ts): the columns it wrote, as
// they were (a document added: Hidden, as it would be had it not been added). A PDF replaced is not let go of:
// it is moved to the row's Removed files (_lib/files.ts), and is put back from there. A change to what is
// already so writes nothing and has no line.

const P = F.product
const NOT_SHOWN = 'Hidden'
const SHOWN = 'Available'

/** Whether a row is one of Updates' documents. */
const isDoc = (row: Row) => str(row.fields[P.kind]) === 'Document' && isUpdatesGroup(str(row.fields[P.group])) && str(row.fields[P.name]).trim() !== ''

const docOf = (row: Row): EditableDoc => ({
  id: row.id,
  name: str(row.fields[P.name]).trim(),
  group: str(row.fields[P.group]) || UPDATE_GROUPS[0]!,
  visibleTo: namedNow(list(row.fields[P.visibleTo])),
  file: files(row.fields[P.file])[0]?.filename ?? (files(row.fields[P.file]).length ? 'document.pdf' : ''),
  hidden: str(row.fields[P.status]) === NOT_SHOWN,
  added: row.createdTime ?? null,
})

const placeOf = (row: Row) => num(row.fields[P.place]) ?? 9999

/** What History calls each column a change to a document writes. */
const PART: Record<string, string> = { [P.name]: 'Name', [P.group]: 'Filed under', [P.visibleTo]: 'Shown to' }
/** A column's value in the words History says it with. */
const saidOf = (column: string, value: unknown) => (column === P.visibleTo ? docSeenBy(namedNow(list(value))) : str(value).trim())
/** As Updates lists them (_lib/catalogue.ts): by Place, then by name. */
const inOrder = (rows: Row[]) => rows.filter(isDoc).sort((a, b) => placeOf(a) - placeOf(b) || str(a.fields[P.name]).localeCompare(str(b.fields[P.name])))

/** The roles a document can be ticked for: Airtable's own list where it can be read, and otherwise the list as built. */
async function rolesNow(): Promise<{ roles: string[]; from: 'airtable' | 'built' }> {
  const choices = await choicesOf(T.members, F.member.sees)
  // (a name a role no longer goes by may still be a choice there: it is offered as the role it is, once)
  return choices?.length ? { roles: namedNow(choices), from: 'airtable' } : { roles: [...DOC_ROLES], from: 'built' }
}

// ---- The file store

const FOLDER = `${UPLOADS.document.folder}/`
/** The address of a PDF this site's file store holds for a document, or null where it is anything else. */
function ours(asked: unknown): string | null {
  if (typeof asked !== 'string' || asked.length > 600) return null
  try {
    const url = new URL(asked)
    return url.protocol === 'https:' && url.hostname.endsWith('.public.blob.vercel-storage.com') && url.pathname.startsWith(`/${FOLDER}`) && /\.pdf$/i.test(url.pathname) && !url.search && !url.hash ? url.href : null
  } catch {
    return null
  }
}
const fileNameIn = (asked: unknown): string => {
  const name = typeof asked === 'string' ? asked.replace(/[\\/\n\r"]+/g, ' ').trim().slice(0, 120) : ''
  return /\.pdf$/i.test(name) ? name : `${name || 'document'}.pdf`
}

/** How long to wait for Airtable to fetch a file before answering without having seen it done. */
const WAITS = [1200, 1800, 2500, 3500]
/** Whether Airtable has its own copy of a row's file: the address it gives is no longer ours. */
const copied = (row: Row | null, url: string) => {
  const file = row ? files(row.fields[P.file])[0] : undefined
  return !!file?.url && file.url !== url && !file.url.includes('.blob.vercel-storage.com')
}
/** Deletes the store's copy once Airtable has its own; where that is not seen in time, it is left for the sweep. */
async function settle(id: string, url: string): Promise<Row | null> {
  let row: Row | null = null
  for (const wait of WAITS) {
    await new Promise((done) => setTimeout(done, wait))
    row = await one(T.products, id)
    if (copied(row, url)) {
      await del(url, { token: env.blob }).catch((error) => console.error('documents: not deleted', error))
      return row
    }
  }
  return row
}

/** A file left in documents/ is deleted once no document's row still points at it and it has been there a
 * while, or after a day whatever points at it (Airtable would have fetched it long since). */
const AFTER = 15 * 60_000
const DAY = 24 * 60 * 60_000
async function sweep(rows: Row[]) {
  if (!env.blobOn) return
  try {
    const waiting = new Set(rows.flatMap((row) => files(row.fields[P.file]).map((file) => file.url ?? '')))
    const { blobs } = await stored({ prefix: FOLDER, token: env.blob, limit: 100 })
    const old = blobs.filter((blob) => {
      const age = Date.now() - new Date(blob.uploadedAt).getTime()
      return age > DAY || (age > AFTER && !waiting.has(blob.url))
    })
    if (old.length) await del(old.map((blob) => blob.url), { token: env.blob })
  } catch (error) {
    console.error('documents: sweep', error)
  }
}

// ---- Asked

export async function GET(request: Request) {
  const who = await teamAsking(request, 'documents')
  if ('refuse' in who) return who.refuse
  try {
    const [rows, { roles, from }] = await Promise.all([all(T.products), rolesNow()])
    await sweep(rows)
    return json({ documents: inOrder(rows).map(docOf), roles, rolesFrom: from })
  } catch (error) {
    console.error('documents', error)
    return json({ error: 'server' }, { status: 503 })
  }
}

export async function POST(request: Request) {
  const who = await teamAsking(request, 'documents')
  if ('refuse' in who) return who.refuse
  const body = await read(request)
  const op = body.op
  /** History's line of what has just been written to a document (its name as it now is), with what it wrote over. */
  const noting = (row: Row, what: (name: string) => string, undo: Omit<Undo, 'table'>) => noteIt(who.row, 'updates', what(str(row.fields[P.name]).trim()), { table: 'products', ...undo }, NOTED_ROWS)
  try {
    if (op === 'create') {
      const url = ours(body.url)
      if (!url) return json({ error: 'file' }, { status: 400 })
      if (!env.blobOn) return json({ error: 'unset' }, { status: 503 })
      const filename = fileNameIn(body.filename)
      // (first in its list: an update just added is the one to be read)
      const first = Math.min(0, ...(await all(T.products)).filter(isDoc).map(placeOf)) - 1
      const made = await add(T.products, { [P.name]: docNameIn(body.name) ?? docNameOf(filename), [P.kind]: 'Document', [P.status]: SHOWN, [P.group]: UPDATE_GROUPS[0]!, [P.place]: first, [P.file]: [{ url, filename }] })
      // (put back, it is hidden: nobody is shown it, and it stays in Airtable, as everything does)
      const noted = await noting(made, SAID_OF.added, { rows: [{ id: made.id, fields: { [P.status]: NOT_SHOWN } }] })
      const row = (await settle(made.id, url)) ?? made
      return json({ document: { ...docOf(row), file: filename }, ...(noted ? { noted } : {}) })
    }

    const id = typeof body.id === 'string' && /^rec[A-Za-z0-9]{14}$/.test(body.id) ? body.id : ''
    const row = id ? await one(T.products, id) : null
    if (!row || !isDoc(row)) return json({ error: 'gone' }, { status: 404 })

    if (op === 'update') {
      const fields: Fields = {}
      if (body.name !== undefined) {
        const name = docNameIn(body.name)
        if (!name) return json({ error: 'name' }, { status: 400 })
        fields[P.name] = name
      }
      if (body.group !== undefined) {
        const group = docGroupIn(body.group)
        if (!group) return json({ error: 'group' }, { status: 400 })
        fields[P.group] = group
      }
      if (body.visibleTo !== undefined) {
        const visibleTo = docVisibleIn(body.visibleTo)
        if (!visibleTo) return json({ error: 'roles' }, { status: 400 })
        // (a name is one that is a role, or one the row is ticked for already: nothing else is made a choice of)
        const { roles } = await rolesNow()
        const had = list(row.fields[P.visibleTo])
        if (visibleTo.some((name) => !roles.includes(name) && !had.includes(name) && name !== PUBLIC)) return json({ error: 'roles' }, { status: 400 })
        fields[P.visibleTo] = visibleTo
      }
      // (only what is not so already is written, and said)
      const writing: Fields = Object.fromEntries(changes(row, fields).map((column) => [column, fields[column]]))
      if (!Object.keys(writing).length) return json({ document: docOf(row) })
      const written = await change(T.products, id, writing)
      const noted = await noting(written, (name) => SAID_OF.changed(name, Object.keys(writing).map((column) => ({ name: PART[column]!, was: saidOf(column, row.fields[column]), now: saidOf(column, written.fields[column]) }))), { rows: [{ id, fields: heldIn(row, Object.keys(writing)) }] })
      return json({ document: docOf(written), ...(noted ? { noted } : {}) })
    }

    if (op === 'file') {
      const url = ours(body.url)
      if (!url) return json({ error: 'file' }, { status: 400 })
      if (!env.blobOn) return json({ error: 'unset' }, { status: 503 })
      const filename = fileNameIn(body.filename)
      // (the PDF it had is moved to Removed files, not let go of: putting this back puts it back)
      const had = files(row.fields[P.file]).length > 0
      const { row: changed, were } = await setFiles(T.products, row, P.file, P.removed, [{ url, filename }])
      const noted = await noting(changed, (name) => (had ? SAID_OF.fileReplaced(name) : SAID_OF.fileAdded(name, filename)), { files: [were] })
      return json({ document: { ...docOf((await settle(id, url)) ?? changed), file: filename }, ...(noted ? { noted } : {}) })
    }

    if (op === 'hide' || op === 'show') {
      const to = op === 'hide' ? NOT_SHOWN : SHOWN
      // (hidden already, or shown already: nothing is written, and History is told nothing)
      if (str(row.fields[P.status]) === to) return json({ document: docOf(row) })
      const written = await change(T.products, id, { [P.status]: to })
      const noted = await noting(written, op === 'hide' ? SAID_OF.hidden : SAID_OF.shown, { rows: [{ id, fields: heldIn(row, [P.status]) }] })
      return json({ document: docOf(written), ...(noted ? { noted } : {}) })
    }

    return json({ error: 'asked' }, { status: 400 })
  } catch (error) {
    console.error('documents', error)
    return json({ error: 'server' }, { status: 503 })
  }
}
