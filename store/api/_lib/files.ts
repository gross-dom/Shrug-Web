import { change, files, type Fields, type Row } from './airtable.js'

// The files in an attachment column of Airtable's, set from Settings so that none is lost (Dom, 11 Dec: "Niv is
// going to break/delete/edit things by accident without having backup - so can we please make sure that we can
// revert accidental changes"). A product's pictures, a document's PDF and the PDFs in a dataroom folder are each
// an attachment column. Airtable lets go of an attachment that a write does not name, and has no way to bring it
// back. So a write made here names them all: what the column is to keep, and, in the row's Removed files column,
// what it is letting go of. Airtable is given each of those by where it is (the address Airtable itself handed
// over a moment ago, when the row was read) and makes a copy of its own there. Putting one back is the same the
// other way. Nothing on the site shows Removed files; it is cleared by hand, in Airtable, by whoever is sure.
//
// A copy is a new attachment, with a new id. So what a column held is written down as each file's id, name and
// size (`Held`), and one is found again by its id, by where it was moved to, or by its name and size.

type File = ReturnType<typeof files>[number]

/** A file as it was in a column: enough to find it again. */
export interface Held {
  id: string
  name: string
  size: number
}

/** What a column held, and where what was then let go of went: what putting it back needs. */
export interface FilesWere {
  row: string
  column: string
  /** The Removed files column of the row's table. */
  removed: string
  order: Held[]
  /** A file's id as it was in the column, to its id in Removed files. */
  moved: Record<string, string>
}

const heldOf = (file: File): Held => ({ id: file.id ?? '', name: file.filename ?? '', size: typeof file.size === 'number' ? file.size : 0 })
const alike = (file: File, held: Held) => !!held.name && (file.filename ?? '') === held.name && (!held.size || !file.size || file.size === held.size)

/** One file a column is to hold: one it has, by its id; one in Removed files, by its id there; or a new one, by
 * where it is. */
export type Wanted = { id: string } | { back: string } | { url: string; filename: string }

/** Sets a row's attachment column to the files wanted, in their order, in one write, with whatever else is to be
 * written to the row (`more`). What the column has that is not wanted is moved to Removed files; what is wanted
 * from there is moved back. It answers with the row as written, and with what the column held (`were`). */
export async function setFiles(table: string, row: Row, column: string, removed: string, wanted: readonly Wanted[], more: Fields = {}): Promise<{ row: Row; were: FilesWere }> {
  const had = files(row.fields[column])
  const gone = files(row.fields[removed])
  const keeping = new Set(wanted.flatMap((one) => ('id' in one ? [one.id] : [])))
  const back = new Map(wanted.flatMap((one) => ('back' in one ? [[one.back, gone.find((file) => file.id === one.back)] as const] : [])))
  const dropped = had.filter((file) => !file.id || !keeping.has(file.id))
  const writing = wanted.flatMap((one): ({ id: string } | { url: string; filename: string })[] => {
    if ('id' in one) return had.some((file) => file.id === one.id) ? [{ id: one.id }] : []
    if ('url' in one) return [{ url: one.url, filename: one.filename }]
    const file = back.get(one.back)
    return file?.url ? [{ url: file.url, filename: file.filename ?? 'file' }] : []
  })
  const left = gone.filter((file) => !file.id || !back.has(file.id))
  const written = await change(table, row.id, {
    ...more,
    [column]: writing,
    // (Removed files is written only where something is moved into it or out of it)
    ...(dropped.length || left.length !== gone.length ? { [removed]: [...left.flatMap((file) => (file.id ? [{ id: file.id }] : [])), ...dropped.flatMap((file) => (file.url ? [{ url: file.url, filename: file.filename ?? 'file' }] : []))] } : {}),
  })
  // What was let go of is at the end of Removed files, in the order it was let go of
  const now = Array.isArray(written.fields[removed]) ? (written.fields[removed] as { id?: string }[]) : []
  const kept = left.filter((file) => file.id).length
  const moved: Record<string, string> = {}
  dropped.filter((file) => file.url).forEach((file, at) => {
    const to = now[kept + at]?.id
    if (file.id && to) moved[file.id] = to
  })
  return { row: written, were: { row: row.id, column, removed, order: had.map(heldOf), moved } }
}

/** What a column holds, as it would be written down, where a write is about to add to it and let go of nothing
 * (a picture uploaded, a PDF added): putting that back lets go of whatever was added. */
export const filesHeld = (row: Row, column: string, removed: string): FilesWere => ({ row: row.id, column, removed, order: files(row.fields[column]).map(heldOf), moved: {} })

/** Puts a column back as it was: each file it held, found by its id, by where it was moved to, or by its name
 * and size (in the column first, then in Removed files), in the order they were in. What it has now that it did
 * not have then is moved to Removed files. A file that can be found nowhere is left out. */
export function putFilesBack(table: string, row: Row, were: FilesWere, more: Fields = {}): Promise<{ row: Row; were: FilesWere }> {
  const had = files(row.fields[were.column])
  const gone = files(row.fields[were.removed])
  const used = new Set<string>()
  const take = (file: File | undefined) => (file?.id && !used.has(file.id) ? (used.add(file.id), file.id) : null)
  const wanted: Wanted[] = were.order.flatMap((held): Wanted[] => {
    const here = take(had.find((file) => file.id === held.id && !used.has(file.id ?? '')))
    if (here) return [{ id: here }]
    const there = take(gone.find((file) => file.id === were.moved[held.id] && !used.has(file.id ?? '')))
    if (there) return [{ back: there }]
    const same = take(had.find((file) => alike(file, held) && !used.has(file.id ?? '')))
    if (same) return [{ id: same }]
    const kept = take(gone.find((file) => alike(file, held) && !used.has(file.id ?? '')))
    return kept ? [{ back: kept }] : []
  })
  return setFiles(table, row, were.column, were.removed, wanted, more)
}
