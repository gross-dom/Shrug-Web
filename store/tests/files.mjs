// How Airtable keeps an attachment column, for the tests' stand-ins for it (tests/products.mjs, documents.mjs,
// dataroom.mjs, history.mjs): any column, whatever it is called. A write names every file the column is to
// hold, in its order: one it holds already by its id, which it keeps as it is; or a file by where it is,
// `{ url, filename }`, which Airtable fetches and keeps as a new attachment of its own, with an id that is new
// (the way api/_lib/files.ts moves a file into Removed files and back). Whatever the column held that the write
// does not name is let go of. An id the column does not hold is refused, as Airtable refuses it.

let made = 0

/** Whether a value written to a column is a column of files: a list of files, each by its id or by where it is. */
export const isFiles = (value) => Array.isArray(value) && value.length > 0 && value.every((one) => one && typeof one === 'object' && (typeof one.id === 'string' || typeof one.url === 'string'))

/** What a column holds once `value` is written to it, on `row` as it stands. A file copied from another of the
 * row's columns keeps its size and type, as a copy would. Throws, where Airtable would refuse the write. */
export function filed(row, column, value) {
  const everyFile = Object.values(row.fields).filter(Array.isArray).flat().filter((one) => one && typeof one === 'object' && typeof one.url === 'string')
  return value.map((one) => {
    if (typeof one.id === 'string' && !one.url) {
      const had = (row.fields[column] ?? []).find((file) => file.id === one.id)
      if (!had) throw Object.assign(new Error(`INVALID_ATTACHMENT_OBJECT: ${one.id} is not in ${column}`), { status: 422 })
      return had
    }
    const from = everyFile.find((file) => file.url === one.url)
    const n = ++made
    return { id: `attMade${String(n).padStart(10, '0')}`, url: one.url, filename: one.filename ?? one.url.split('/').pop(), size: from?.size ?? 1000, type: from?.type ?? (/\.pdf$/i.test(one.url) ? 'application/pdf' : 'image/jpeg') }
  })
}
