import { all, changeMany, F, one, T, type Fields, type Row } from './_lib/airtable.js'
import { earlier } from './_lib/content.js'
import { putFilesBack, type FilesWere } from './_lib/files.js'
import { json, read } from './_lib/http.js'
import { savesOf } from './_lib/items.js'
import { isOwner } from './_lib/members.js'
import { heldIn, lineToPutBack, noteIt, notedBefore, type Undo } from './_lib/noted.js'
import { APPS, historyOf } from './_lib/settings.js'
import { teamAsking } from './_lib/team.js'
import { KEYS } from '../shared/content.js'
import { NOTE } from '../shared/noted.js'

// History, past its newest lines, and Put Back for what Airtable keeps (Dom, 11 Dec: "can we please make sure that
// we can revert accidental changes and that we're tracking change history accurately?").
//
// Settings' History comes with what is set (api/settings.ts: who sees an app, where it is, and the lines of what
// was done to Airtable's rows) and with the lists (api/content.ts: every save of a list): the newest of each.
// Nothing is ever taken out of what is kept (_lib/content.ts, `changes`), so everything before those is here.
//
//   GET ?apps=<n>&items=<n>&noted=<n>   one of Shrug's team: what came before the save numbered n, of each kind
//                                       that is asked for: { history, saves, notes, more }. `more` says, of each
//                                       kind, whether there may be more before these.
//   POST { op: 'back', ids: [...] }     one of Shrug's team: puts back what the lines named changed in Airtable
//                                       (a line's id is "n" and its number; one line, or the lines History shows
//                                       as one, in any order). Each row is written as it was before the oldest
//                                       of them, in the columns they wrote and no others, and each column of
//                                       files as it was (_lib/files.ts): { ok, table, rows, noted }. It is
//                                       itself a line in History, which can be put back in its turn.
//
// Who may. The team, as Settings' other doors have it; and what was an Owner's to change (a price, the whitelist)
// is an Owner's to put back. A line that kept nothing to put back (one from before 11 Dec), or one of whose rows
// is no longer in Airtable, is answered as gone, and nothing is written.
//
// What it writes. Only what the doors themselves write: each table's columns that a door changes, and its
// columns of files with their Removed files beside them (`MAY`). A line that says it wrote anything else (it
// could only have been put in the database by hand) is refused whole, and nothing is written. Lines put back as
// one are of the same table and the same pane, as a run is.
//
// Where Airtable refuses partway (a row of files after the others were written), what was written is still a
// line of its own, so that it can be put back too; and the team is told the rest was not.

/** How many saves of each kind a page is. */
const PAGE = 100
/** How many lines can be put back as one. */
const MOST_AT_ONCE = 60

const numbered = (asked: string | null) => (asked !== null && /^\d{1,15}$/.test(asked) ? asked : null)

export async function GET(request: Request) {
  const who = await teamAsking(request, 'history')
  if ('refuse' in who) return who.refuse
  const asked = new URL(request.url).searchParams
  const before = { apps: numbered(asked.get('apps')), items: numbered(asked.get('items')), noted: numbered(asked.get('noted')) }
  try {
    const [apps, items, notes] = await Promise.all([before.apps ? earlier(APPS, PAGE, before.apps) : [], before.items ? earlier(KEYS, PAGE, before.items) : [], before.noted ? notedBefore(before.noted, PAGE) : []])
    if (!apps || !items) return json({ history: [], saves: [], notes: [], more: { apps: false, items: false, noted: false }, kept: false })
    return json({ history: historyOf(apps), saves: savesOf(items), notes, more: { apps: apps.length === PAGE, items: items.length === PAGE, noted: notes.length === PAGE } })
  } catch (error) {
    console.error('history', error)
    return json({ error: 'server' }, { status: 503 })
  }
}

const TABLE: Record<Undo['table'], string> = { products: T.products, domains: T.domains, dataroom: T.dataroom }

const P = F.product
/** What a put-back may write, table by table: the columns the doors write (api/products.ts and api/documents.ts
 * to Products, api/domains.ts, api/dataroom.ts), and each column of files with the Removed files it moves to.
 * (A column Products does not have yet has no id, and is no column.) */
const MAY: Record<Undo['table'], { columns: Set<string>; files: Record<string, string> }> = {
  products: {
    columns: new Set([P.name, P.status, P.description, P.vipPrice, P.msrp, P.floor, P.points, P.postage, P.options, P.material, P.size, P.shipsIn, P.shipsOn, P.editionOf, P.left, P.limited, P.link, P.by, P.collection, P.group, P.section, P.usePictures, P.colour, P.finish, P.place, P.visibleTo].filter(Boolean)),
    files: { [P.picture]: P.removed, [P.file]: P.removed },
  },
  domains: { columns: new Set(Object.values(F.domain)), files: {} },
  dataroom: { columns: new Set([F.dataroom.email, F.dataroom.name, F.dataroom.access, F.dataroom.hidden, F.dataroom.folder, F.dataroom.readme, F.dataroom.invited, F.dataroom.invitedBy]), files: { [F.dataroom.files]: F.dataroom.removed } },
}
/** What only an Owner may change, and so only an Owner may put back: what a product costs, and the whitelist. */
const OWNERS: Record<Undo['table'], Set<string> | 'all'> = { products: new Set([P.vipPrice, P.msrp, P.floor, P.points, P.postage]), domains: 'all', dataroom: new Set() }

const isRow = (id: unknown): id is string => typeof id === 'string' && /^rec[A-Za-z0-9]{14}$/.test(id)
/** Whether what a line kept is only what its table's door could have written. */
function mayWrite(undo: Undo): boolean {
  const may = MAY[undo.table]
  const rows = (undo.rows ?? []).every((row) => isRow(row?.id) && !!row.fields && typeof row.fields === 'object' && Object.keys(row.fields).every((column) => may.columns.has(column)))
  const files = (undo.files ?? []).every((were) => isRow(were?.row) && may.files[were.column] !== undefined && may.files[were.column] === were.removed && Array.isArray(were.order) && !!were.moved && typeof were.moved === 'object')
  return Array.isArray(undo.rows ?? []) && Array.isArray(undo.files ?? []) && rows && files
}
/** Whether putting a line back is an Owner's: it says so, or it wrote what is theirs alone. */
const owners = (undo: Undo) => {
  const theirs = OWNERS[undo.table]
  return undo.owner === true || theirs === 'all' || (undo.rows ?? []).some((row) => Object.keys(row.fields).some((column) => theirs.has(column)))
}

export async function POST(request: Request) {
  const who = await teamAsking(request, 'history')
  if ('refuse' in who) return who.refuse
  try {
    const body = await read(request)
    if (body.op !== 'back') return json({ error: 'asked' }, { status: 400 })
    const ids = Array.isArray(body.ids) ? body.ids : typeof body.id === 'string' ? [body.id] : null
    if (!ids || !ids.length || ids.length > MOST_AT_ONCE || new Set(ids).size !== ids.length || ids.some((id) => typeof id !== 'string' || !/^n\d{1,15}$/.test(id))) return json({ error: 'asked' }, { status: 400 })
    const lines = await Promise.all(ids.map(lineToPutBack))
    if (lines.some((line) => !line)) return json({ error: 'gone' }, { status: 404 })
    // (the newest first, by their numbers, whatever order they were asked in: what the oldest kept is what is written)
    const found = (lines as NonNullable<(typeof lines)[number]>[]).map((line, at) => ({ ...line, n: Number((ids[at] as string).slice(1)) })).sort((a, b) => b.n - a.n)
    const first = found[0]!
    // (lines put back as one are a run of the same thing done again: of one table, in one pane, under one name)
    if (found.some((line) => line.undo.table !== first.undo.table || line.key !== first.key || line.app !== first.app)) return json({ error: 'asked' }, { status: 400 })
    if (found.some((line) => !mayWrite(line.undo))) return json({ error: 'asked' }, { status: 400 })
    const owner = found.some((line) => owners(line.undo))
    if (owner && !isOwner(who.row)) return json({ error: 'owner' }, { status: 403 })

    // What each row's columns held before the oldest of them, and each column of files likewise: the lines are the
    // newest first, so what an older one kept is written over what a newer one did
    const fields = new Map<string, Fields>()
    const filed = new Map<string, FilesWere>()
    for (const line of found) {
      for (const row of line.undo.rows ?? []) fields.set(row.id, { ...fields.get(row.id), ...row.fields })
      for (const were of line.undo.files ?? []) filed.set(`${were.row} ${were.column}`, were)
    }
    const table = TABLE[first.undo.table]
    const wanted = [...new Set([...fields.keys(), ...[...filed.values()].map((were) => were.row)])]
    const now = new Map<string, Row>((wanted.length > 3 ? (await all(table)).filter((row) => wanted.includes(row.id)) : (await Promise.all(wanted.map((id) => one(table, id)))).filter((row): row is Row => !!row)).map((row) => [row.id, row]))
    // (a row that is no longer there: nothing is written of any of them)
    if (wanted.some((id) => !now.has(id))) return json({ error: 'gone' }, { status: 404 })

    // What it writes over, in its turn, as each write is made: so that putting back can itself be put back, and
    // so that what was written is a line even where Airtable refuses the rest
    const undo: Undo = { table: first.undo.table, rows: [], files: [], ...(owner ? { owner: true } : {}) }
    const withFiles = new Set([...filed.values()].map((were) => were.row))
    let failed: unknown = null
    try {
      const plain = [...fields].filter(([id]) => !withFiles.has(id)).map(([id, was]) => ({ id, fields: was }))
      // (ten rows to a request, as Airtable takes them: each ten is kept as it is written)
      for (let at = 0; at < plain.length; at += 10) {
        const some = plain.slice(at, at + 10)
        for (const row of await changeMany(table, some)) {
          undo.rows!.push({ id: row.id, fields: heldIn(now.get(row.id)!, Object.keys(fields.get(row.id)!)) })
          now.set(row.id, row)
        }
      }
      // (a row whose files are put back is written once, its columns with them; a second column of files after it)
      const written = new Set<string>()
      for (const were of filed.values()) {
        const row = now.get(were.row)!
        const more = written.has(row.id) ? {} : (fields.get(row.id) ?? {})
        const put = await putFilesBack(table, row, were, more)
        if (Object.keys(more).length) undo.rows!.push({ id: row.id, fields: heldIn(row, Object.keys(more)) })
        written.add(row.id)
        now.set(row.id, put.row)
        undo.files!.push(put.were)
      }
    } catch (error) {
      failed = error
    }
    const wrote = undo.rows!.length + undo.files!.length > 0
    const noted = wrote ? await noteIt(who.row, first.app, NOTE.back(first.what), undo, first.key) : null
    if (failed) {
      console.error('history', failed)
      return json({ error: 'server', ...(noted ? { noted } : {}) }, { status: 503 })
    }
    return json({ ok: true, table: first.undo.table, rows: wanted, ...(noted ? { noted } : {}) })
  } catch (error) {
    console.error('history', error)
    return json({ error: 'server' }, { status: 503 })
  }
}
