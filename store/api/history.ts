import { all, changeMany, one, T, type Fields, type Row } from './_lib/airtable.js'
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
//                                       as one, the newest first). Each row is written as it was before the
//                                       oldest of them, in the columns they wrote and no others, and each
//                                       column of files as it was (_lib/files.ts). It is itself a line in
//                                       History, which can be put back in its turn.
//
// Who may. The team, as Settings' other doors have it; and what was an Owner's to change (a price, the whitelist)
// is an Owner's to put back. A line that kept nothing to put back (one from before 11 Dec), or whose rows are no
// longer in Airtable, is answered as gone, and nothing is written.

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

export async function POST(request: Request) {
  const who = await teamAsking(request, 'history')
  if ('refuse' in who) return who.refuse
  try {
    const body = await read(request)
    if (body.op !== 'back') return json({ error: 'asked' }, { status: 400 })
    const ids = Array.isArray(body.ids) ? body.ids : typeof body.id === 'string' ? [body.id] : null
    if (!ids || !ids.length || ids.length > MOST_AT_ONCE || new Set(ids).size !== ids.length) return json({ error: 'asked' }, { status: 400 })
    const lines = await Promise.all(ids.map(lineToPutBack))
    if (lines.some((line) => !line)) return json({ error: 'gone' }, { status: 404 })
    const found = lines as NonNullable<(typeof lines)[number]>[]
    const first = found[0]!
    // (lines put back as one are a run of the same thing done again: of one table, under one name)
    if (found.some((line) => line.undo.table !== first.undo.table || line.key !== first.key)) return json({ error: 'asked' }, { status: 400 })
    const owner = found.some((line) => line.undo.owner)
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
    if (!now.size) return json({ error: 'gone' }, { status: 404 })

    // What it writes over, in its turn: so that putting back can itself be put back
    const undo: Undo = { table: first.undo.table, rows: [], files: [], ...(owner ? { owner: true } : {}) }
    for (const [id, was] of fields) if (now.has(id)) undo.rows!.push({ id, fields: heldIn(now.get(id)!, Object.keys(was)) })
    const withFiles = new Set([...filed.values()].map((were) => were.row))
    await changeMany(table, [...fields].filter(([id]) => now.has(id) && !withFiles.has(id)).map(([id, was]) => ({ id, fields: was })))
    // (a row whose files are put back is written once, its columns with them; a second column of files after it)
    const written = new Set<string>()
    for (const were of filed.values()) {
      const row = now.get(were.row)
      if (!row) continue
      const put = await putFilesBack(table, row, were, written.has(row.id) ? {} : (fields.get(row.id) ?? {}))
      written.add(row.id)
      now.set(row.id, put.row)
      undo.files!.push(put.were)
    }
    const noted = await noteIt(who.row, first.app, NOTE.back(first.what), undo, first.key)
    return json({ ok: true, table: first.undo.table, rows: [...now.keys()], ...(noted ? { noted } : {}) })
  } catch (error) {
    console.error('history', error)
    return json({ error: 'server' }, { status: 503 })
  }
}
