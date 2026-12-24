import { add, all, attach, change, changeMany, F, files, list, num, one, str, T, type Fields, type Row } from './_lib/airtable.js'
import { env } from './_lib/env.js'
import { json, read } from './_lib/http.js'
import { isOwner, onTeam } from './_lib/members.js'
import { filesHeld, setFiles } from './_lib/files.js'
import { heldIn, noteIt, type Undo } from './_lib/noted.js'
import { memberAsking } from './_lib/who.js'
import { blankFields, checkFields, colourIn, EDITED_KINDS, finishIn, GROUPS, groupIn, isProductApp, MOST_PICTURE_BASE64, MOST_PICTURES, OPTIONAL, OWNERS_ONLY, PICTURE_TYPES, PRODUCT_APPS, sameValue, SITE_PICTURE, type EditableProduct, type FieldKey, type ProductFields } from '../shared/products.js'
import { appOfKind, NOTE, type Noted } from '../shared/noted.js'
import type { Kind } from '../shared/rules.js'

// The store's products, edited in Settings (the desktop site's src/apps/settings-products.tsx; Dom, 7 Dec: "WS —
// Obviously we need chair colours, variations, descriptions, pricing, images, variations, etc. This should
// update the Airtable and visa-versa — the two should be linked. Same with Own and Read and VIP.").
//
// Airtable's Products is where the products are, and stays so: this door reads the rows and writes to them, and
// keeps nothing of its own. A change made in Airtable is what the next read here shows, and a change saved here
// is in Airtable at once, and on the site within the half minute the store's read is kept (_lib/airtable.ts,
// `lately`, which a write here throws away on this server).
//
//   GET  ?app=workspace|store|books|myvip, or ?kind=Chair,Art   one of Shrug's team: every row of those kinds
//        (all three, Chair, Art and Book, where neither is said), hidden ones too, read now and not from a
//        moment ago: { products, columns, owner }.
//   POST { op: 'update', id, fields, was }   fields changed, each with what it was when the change was made
//        { op: 'create', kind, fields }        a new row, Hidden until somebody shows it
//        { op: 'hide' | 'show', id, was }      Status to Hidden, or to Available; `was` is { status }
//        { op: 'picture', id, file }           a picture added to Picture: { name, type, base64 }
//        { op: 'pictures', id, keep, was }     Picture as the pictures it keeps, in their order, by their ids
//        { op: 'order', app, ids, fields? }    an app's products in an order: every one of them, once each; and
//                                              for a chair moved into the other group, its Section (and Ships in)
//
// Who may. Reading and every change are the team's (Members → Role has "Team", read as this is asked), and
// anyone else is refused, each the same way, as Settings' other doors refuse them. What a thing costs (VIP price,
// MSRP, Floor, Points, Postage) is an Owner's to change; an Editor changes its words, options, pictures and
// status. Who sees a product (Visible to) is not changed here. Only the fields named in shared/products.ts can
// be written, each weighed against its kind and its limit, and anything else sent is refused.
//
// Two at once. Every change says what each field it changes was when it was made. The row is read again as it
// is saved, and if any of those is no longer so (somebody else has saved, here or in Airtable), nothing is
// written, and whoever saved is sent the row as it stands now, to see it and choose again.
//
// Their order. The stores list their products by Products → Place, least first (_lib/catalogue.ts). An order
// saved here is an app's whole list as Settings shows it: the places its rows hold already are given out again
// down it, lowest first, and written to the rows whose Place that changes (so each kind keeps its run of numbers
// among the others'). A list that is not every product the app has, each once (somebody has made or
// removed one in Airtable meanwhile), is not written: whoever asked is sent the list as it stands.
//
// History. A change that is written is also noted for Settings' History (_lib/noted.ts, shared/noted.ts; Dom,
// 9 Dec): what was done, in a line, under whoever did it. The answer carries the line (`noted`) for the window
// to show at once. A change that wrote nothing has no line; and a line that could not be kept changes nothing
// of the save. With the line is kept what the change wrote over, so that it can be put back from History
// (api/history.ts; Dom, 11 Dec: "can we please make sure that we can revert accidental changes"): the columns
// it wrote, as they were (a product made, its Status as it would be had it not been shown: Hidden); and its
// pictures as they were, where it changed them. A picture let go of here is not let go of by Airtable: it is
// moved to the row's Removed files (_lib/files.ts), from where History puts it back. What only an Owner could
// change (a price) only an Owner can put back.
//
// Nothing here deletes a row: a product that is not wanted is Hidden, and is kept in Airtable with its orders.
// Each save is one request to Airtable after the reading (a picture: its sending, and the row read back), and
// one that Airtable refuses for being asked too often is asked once more after a moment (_lib/airtable.ts).

const refused = () => json({ error: 'forbidden' }, { status: 403 })

async function teamAsking(request: Request): Promise<{ row: Row } | { refuse: Response }> {
  try {
    const who = await memberAsking(request)
    if ('refuse' in who || !onTeam(who.row)) return { refuse: refused() }
    return { row: who.row }
  } catch (error) {
    console.error('products', error)
    return { refuse: refused() }
  }
}

/** Each field's column in Products. An optional one that has not been made yet is ''. */
const COLUMN: Record<FieldKey, string> = {
  name: F.product.name,
  status: F.product.status,
  description: F.product.description,
  vipPrice: F.product.vipPrice,
  msrp: F.product.msrp,
  floor: F.product.floor,
  points: F.product.points,
  postage: F.product.postage,
  options: F.product.options,
  material: F.product.material,
  size: F.product.size,
  shipsIn: F.product.shipsIn,
  shipsOn: F.product.shipsOn,
  editionOf: F.product.editionOf,
  left: F.product.left,
  limited: F.product.limited,
  link: F.product.link,
  by: F.product.by,
  collection: F.product.collection,
  group: F.product.group,
  section: F.product.section,
  usePictures: F.product.usePictures,
  colour: F.product.colour,
  finish: F.product.finish,
}
/** Which of the optional columns Products has: what the window is told, so that it shows only those. */
const columns = () => Object.fromEntries(OPTIONAL.map((key) => [key, !!COLUMN[key]])) as Record<FieldKey, boolean>
const hasColumn = (key: FieldKey) => !!COLUMN[key]

const KINDS: Kind[] = ['Book', 'Chair', 'Art', 'Document', 'Other']
const kindOf = (row: Row): Kind => {
  const said = str(row.fields[F.product.kind]) as Kind
  return KINDS.includes(said) ? said : 'Other'
}

/** A row as the window edits it. Every field is read as the store's reading has it (_lib/catalogue.ts), and a
 * column that is empty is an empty field. */
export function editableOf(row: Row): EditableProduct {
  const f = row.fields
  const at = (key: FieldKey) => (COLUMN[key] ? f[COLUMN[key]] : undefined)
  const words = (key: FieldKey) => str(at(key)).trim()
  const fields: ProductFields = {
    ...blankFields(),
    name: words('name'),
    status: words('status'),
    description: str(at('description')).trim(),
    vipPrice: num(at('vipPrice')),
    msrp: num(at('msrp')),
    floor: num(at('floor')),
    points: num(at('points')),
    postage: num(at('postage')),
    options: str(at('options'))
      .split(',')
      .map((option) => option.trim())
      .filter(Boolean),
    material: words('material'),
    size: words('size'),
    shipsIn: words('shipsIn'),
    shipsOn: /^\d{4}-\d{2}-\d{2}$/.test(words('shipsOn')) ? words('shipsOn') : '',
    editionOf: num(at('editionOf')),
    left: num(at('left')),
    limited: at('limited') === true,
    link: words('link'),
    by: words('by'),
    collection: words('collection'),
    group: words('group'),
    section: words('section'),
    usePictures: at('usePictures') === true,
    colour: colourIn(words('colour')) ?? '',
    finish: finishIn(words('finish')) ?? '',
  }
  const pictures = files(f[F.product.picture]).map((file) => {
    const one = file as { id?: string; url?: string; filename?: string; thumbnails?: { large?: { url?: string } } }
    return { id: one.id ?? '', url: one.url ?? '', small: one.thumbnails?.large?.url ?? one.url ?? '', name: one.filename ?? '' }
  })
  // (and the name it had before it was renamed here, where it has been: Settings finds the site's photographs of it by that)
  const kept = F.product.keptAs ? str(f[F.product.keptAs]).trim() : ''
  return { id: row.id, kind: kindOf(row), visibleTo: list(f[F.product.visibleTo]), pictures, fields, ...(kept && kept !== fields.name ? { kept } : {}) }
}

/** Fields as Airtable's columns are written: empty words and empty numbers clear the column. */
function columnsOf(fields: Partial<ProductFields>): Fields {
  const out: Fields = {}
  for (const [key, value] of Object.entries(fields) as [FieldKey, unknown][]) {
    const column = COLUMN[key]
    if (!column) continue
    out[column] = key === 'options' ? (value as string[]).join(', ') || null : value === '' ? null : value
  }
  return out
}

/** Which kinds were asked for: an app's, a list of kinds, or all three this door edits. */
function kindsAsked(asked: URLSearchParams): readonly Kind[] | null {
  const app = asked.get('app')
  if (app !== null) return isProductApp(app) ? PRODUCT_APPS[app] : null
  const kinds = asked.get('kind')
  if (kinds === null) return EDITED_KINDS
  const said = kinds.split(',').map((kind) => kind.trim())
  return said.length && said.every((kind) => EDITED_KINDS.includes(kind as Kind)) ? (said as Kind[]) : null
}

const place = (row: Row) => num(row.fields[F.product.place]) ?? 9999

export async function GET(request: Request) {
  const who = await teamAsking(request)
  if ('refuse' in who) return who.refuse
  const kinds = kindsAsked(new URL(request.url).searchParams)
  if (!kinds) return json({ error: 'kind' }, { status: 400 })
  try {
    // (read now: what the team edits is what Airtable holds, not what this server read a moment ago)
    const rows = await all(T.products)
    const products = rows
      .filter((row) => kinds.includes(kindOf(row)))
      .sort((a, b) => place(a) - place(b) || str(a.fields[F.product.name]).localeCompare(str(b.fields[F.product.name])))
      .map(editableOf)
    return json({ products, columns: columns(), owner: isOwner(who.row) })
  } catch (error) {
    console.error('products', error)
    return json({ error: 'server' }, { status: 503 })
  }
}

/** A row this door edits, read now: or why not. */
async function rowToEdit(id: unknown): Promise<{ row: Row } | { refuse: Response }> {
  if (typeof id !== 'string' || !/^rec[A-Za-z0-9]{14}$/.test(id)) return { refuse: json({ error: 'id' }, { status: 400 }) }
  const row = await one(T.products, id)
  if (!row) return { refuse: json({ error: 'gone' }, { status: 404 }) }
  // (a Document, or anything else of Updates', is not Settings' to change here)
  if (!EDITED_KINDS.includes(kindOf(row))) return { refuse: json({ error: 'kind' }, { status: 403 }) }
  return { row }
}

/** The fields an Editor has asked to change that are an Owner's; or a field whose column is not made yet. */
function notTheirs(fields: Partial<ProductFields>, owner: boolean): Response | null {
  for (const key of Object.keys(fields) as FieldKey[]) {
    if (!owner && OWNERS_ONLY.includes(key)) return json({ error: 'owner', field: key }, { status: 403 })
    if (!hasColumn(key)) return json({ error: 'column', field: key }, { status: 400 })
  }
  return null
}

/** What an order may write besides the places (Dom, 8 Dec: "I should be able to move colours between Priority 8 and
 * Secondary 16"): of the rows in it, by their ids, their Section (one of the groups, or nothing) and their Ships in.
 * Anything else, or a row that is not in the order, is refused. */
function regrouped(raw: unknown, ids: string[]): { fields: Record<string, Partial<ProductFields>> } | { problem: string } {
  if (raw === undefined) return { fields: {} }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { problem: 'That cannot be changed here.' }
  const fields: Record<string, Partial<ProductFields>> = {}
  for (const [id, asked] of Object.entries(raw as Record<string, unknown>)) {
    if (!ids.includes(id)) return { problem: 'That cannot be changed here.' }
    const checked = checkFields(asked)
    if ('problem' in checked) return checked
    if (Object.keys(checked.fields).some((key) => key !== 'section' && key !== 'shipsIn')) return { problem: 'That cannot be changed here.' }
    if (checked.fields.section && !groupIn(checked.fields.section)) return { problem: `“Section” is one of ${GROUPS.join(', ')}.` }
    fields[id] = checked.fields
  }
  return { fields }
}

/** Where the site is, for Airtable to fetch a photograph of it from: SITE_URL, or else where it was asked. */
function siteOf(request: Request): string {
  try {
    return env.site
  } catch {
    return new URL(request.url).origin
  }
}

/** The row as it stands, sent back after a save: with History's line of it, where the save wrote something. */
const saved = (row: Row, noted?: Noted | null) => json({ ok: true, product: editableOf(row), ...(noted ? { noted } : {}) })
/** Somebody else changed it first: nothing was written, and this is how it stands. */
const changed = (row: Row) => json({ error: 'changed', product: editableOf(row) }, { status: 409 })

export async function POST(request: Request) {
  const who = await teamAsking(request)
  if ('refuse' in who) return who.refuse
  const owner = isOwner(who.row)
  /** History's line of what has just been written to a row (its name as it now is), with what it wrote over. */
  const noting = (row: Row, what: (name: string) => string, undo?: Undo) => noteIt(who.row, appOfKind(kindOf(row)), what(str(row.fields[F.product.name])), undo)
  /** What a write to one row's columns wrote over: those columns as they were. */
  const over = (row: Row, fields: Fields, more: Partial<Undo> = {}): Undo => ({ table: 'products', rows: [{ id: row.id, fields: heldIn(row, Object.keys(fields)) }], ...more })
  try {
    const body = await read(request)
    switch (body.op) {
      case 'create': {
        const kind = body.kind as Kind
        if (!EDITED_KINDS.includes(kind)) return json({ error: 'kind' }, { status: 400 })
        const checked = checkFields(body.fields)
        if ('problem' in checked) return json({ error: 'fields', ...checked }, { status: 400 })
        const refusal = notTheirs(checked.fields, owner)
        if (refusal) return refusal
        if (!checked.fields.name) return json({ error: 'fields', problem: '“Name” is needed.', field: 'name' }, { status: 400 })
        // (it begins Hidden, unless it was given a status, and for Everyone, which only an Owner narrows, in Airtable)
        const made = await add(T.products, { [F.product.kind]: kind, [F.product.visibleTo]: ['Everyone'], ...columnsOf({ status: 'Hidden', ...checked.fields }) })
        // (put back, it is hidden again, as it would have been had it not been shown; one made hidden has nothing to put back)
        const shown = str(made.fields[F.product.status]) !== 'Hidden'
        return saved(made, await noting(made, NOTE.made, shown ? { table: 'products', rows: [{ id: made.id, fields: { [F.product.status]: 'Hidden' } }] } : undefined))
      }
      case 'update': {
        const checked = checkFields(body.fields)
        if ('problem' in checked) return json({ error: 'fields', ...checked }, { status: 400 })
        const keys = Object.keys(checked.fields) as FieldKey[]
        if (!keys.length) return json({ error: 'fields', problem: 'Nothing to save.' }, { status: 400 })
        const refusal = notTheirs(checked.fields, owner)
        if (refusal) return refusal
        const was = body.was && typeof body.was === 'object' && !Array.isArray(body.was) ? (body.was as Record<string, unknown>) : null
        if (!was || keys.some((key) => !(key in was))) return json({ error: 'was' }, { status: 400 })
        const found = await rowToEdit(body.id)
        if ('refuse' in found) return found.refuse
        const now = editableOf(found.row).fields
        if (keys.some((key) => !sameValue(now[key], was[key]))) return changed(found.row)
        // (nothing that is not already so)
        const writing = keys.filter((key) => !sameValue(now[key], checked.fields[key]))
        if (!writing.length) return saved(found.row)
        const fields = columnsOf(Object.fromEntries(writing.map((key) => [key, checked.fields[key]])) as Partial<ProductFields>)
        // A product renamed keeps the name the site knows it by (Products → Kept as; shared/rules.ts, `keptName`): its
        // own photographs, a chair's colour and the two ways of a piece of art are found by name, and a rename lost
        // them all (a pass over the site, 24 Dec). It is the name it had before it was first renamed, written once;
        // given that name back, it is let go of. It is written with the name, so History puts both back together
        if (writing.includes('name') && F.product.keptAs) {
          const known = str(found.row.fields[F.product.keptAs]).trim() || str(now.name)
          fields[F.product.keptAs] = checked.fields.name === known ? null : known
        }
        const written = await change(T.products, found.row.id, fields)
        return saved(written, await noting(written, (name) => NOTE.changed(name, writing.map((key) => ({ key, was: now[key], now: checked.fields[key] }))), over(found.row, fields, writing.some((key) => OWNERS_ONLY.includes(key)) ? { owner: true } : {})))
      }
      case 'hide':
      case 'show': {
        const was = body.was && typeof body.was === 'object' ? (body.was as Record<string, unknown>).status : undefined
        if (typeof was !== 'string') return json({ error: 'was' }, { status: 400 })
        const found = await rowToEdit(body.id)
        if ('refuse' in found) return found.refuse
        const now = editableOf(found.row).fields.status
        if (now !== was) return changed(found.row)
        const to = body.op === 'hide' ? 'Hidden' : 'Available'
        if (now === to) return saved(found.row)
        const fields = { [F.product.status]: to }
        const written = await change(T.products, found.row.id, fields)
        return saved(written, await noting(written, body.op === 'hide' ? NOTE.hidden : NOTE.shown, over(found.row, fields)))
      }
      case 'order': {
        const kinds = isProductApp(body.app) ? (PRODUCT_APPS[body.app] as readonly Kind[]) : null
        const ids = Array.isArray(body.ids) && body.ids.every((id) => typeof id === 'string' && /^rec[A-Za-z0-9]{14}$/.test(id)) ? (body.ids as string[]) : null
        if (!kinds || !ids || !ids.length || new Set(ids).size !== ids.length) return json({ error: 'order' }, { status: 400 })
        const rows = (await all(T.products)).filter((row) => kinds.includes(kindOf(row)))
        const byId = new Map(rows.map((row) => [row.id, row]))
        const standing = () => [...byId.values()].sort((a, b) => place(a) - place(b) || str(a.fields[F.product.name]).localeCompare(str(b.fields[F.product.name]))).map(editableOf)
        // (the list asked for is not the list there is: nothing is written)
        if (rows.length !== ids.length || ids.some((id) => !byId.has(id))) return json({ error: 'changed', products: standing() }, { status: 409 })
        // (the places they are given are the places they hold already, lowest first: so a kind keeps its run of
        // numbers among the other kinds', Airtable sorted by Place still has the books together, and only what
        // moved is written. Where two hold one number, or a row holds none, each is one more than the one before.)
        const held = rows.map((row) => num(row.fields[F.product.place])).filter((n): n is number => n !== null).sort((x, y) => x - y)
        const places: number[] = []
        ids.forEach((_, i) => places.push(Math.max(held[i] ?? 0, (places[i - 1] ?? 0) + 1)))
        // (and what moving a chair into the other group writes with its place: its group, and where its row did not
        // say how it stands, what the site had said, so that it stands as it did: `regrouped`, below)
        const moved = regrouped(body.fields, ids)
        if ('problem' in moved) return json({ error: 'order', problem: moved.problem }, { status: 400 })
        const writing = ids.flatMap((id, i) => {
          const now = editableOf(byId.get(id)!).fields
          const asked = moved.fields[id] ?? {}
          const changing = (Object.keys(asked) as FieldKey[]).filter((key) => !sameValue(now[key], asked[key]))
          const fields = { ...(num(byId.get(id)!.fields[F.product.place]) === places[i] ? {} : { [F.product.place]: places[i]! }), ...columnsOf(Object.fromEntries(changing.map((key) => [key, asked[key]])) as Partial<ProductFields>) }
          return Object.keys(fields).length ? [{ id, fields }] : []
        })
        // (what each row it writes held in those columns, read before it is written)
        const undo: Undo = { table: 'products', rows: writing.map(({ id, fields }) => ({ id, fields: heldIn(byId.get(id)!, Object.keys(fields)) })) }
        for (const row of await changeMany(T.products, writing)) byId.set(row.id, row)
        const noted = writing.length ? await noteIt(who.row, body.app as string, NOTE.ordered(), undo) : null
        return json({ ok: true, products: ids.map((id) => editableOf(byId.get(id)!)), ...(noted ? { noted } : {}) })
      }
      case 'picture': {
        const file = body.file as { name?: unknown; type?: unknown; base64?: unknown } | undefined
        const type = typeof file?.type === 'string' ? file.type : ''
        const base64 = typeof file?.base64 === 'string' ? file.base64 : ''
        if (!(PICTURE_TYPES as readonly string[]).includes(type) || !base64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return json({ error: 'picture', problem: 'That is not a picture: a JPEG, PNG or WebP.' }, { status: 400 })
        if (base64.length > MOST_PICTURE_BASE64) return json({ error: 'picture', problem: 'That picture is too large.' }, { status: 413 })
        const found = await rowToEdit(body.id)
        if ('refuse' in found) return found.refuse
        if (files(found.row.fields[F.product.picture]).length >= MOST_PICTURES) return json({ error: 'picture', problem: `A product can keep ${MOST_PICTURES} pictures.` }, { status: 400 })
        const name = `${(typeof file?.name === 'string' ? file.name : 'picture').replace(/\.[a-z0-9]+$/i, '').replace(/[^A-Za-z0-9 _-]+/g, '').trim().slice(0, 60) || 'picture'}.${type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'}`
        // (put back, Picture is as it was: the picture added is moved to Removed files)
        const were = filesHeld(found.row, F.product.picture, F.product.removed)
        await attach(found.row.id, F.product.picture, { name, type, base64 })
        // A picture added here is one Shrug chose: the row's pictures lead from now on, where there is the column to say so
        const leads = hasColumn('usePictures') && found.row.fields[COLUMN.usePictures] !== true
        const back = leads ? await change(T.products, found.row.id, { [COLUMN.usePictures]: true }) : await one(T.products, found.row.id)
        const noted = await noting(found.row, NOTE.pictureAdded, leads ? over(found.row, { [COLUMN.usePictures]: true }, { files: [were] }) : { table: 'products', files: [were] })
        return back ? saved(back, noted) : json({ error: 'gone' }, { status: 404 })
      }
      case 'adopt': {
        // The site's own photographs of a product, copied into Airtable (Products → Picture) at the first change
        // Settings makes to its pictures, and Use Airtable images ticked, so that what it shows is Airtable's from
        // then on, as it was, and the change is made to that (Dom, 8 Dec: "show the images the site actually
        // shows"): each by where it is on the site, which Airtable fetches and keeps, named as its file is, so that
        // the site still draws it as the photograph it is (store/src/pictures.ts). The window sends them in the
        // order they are to be in, without the one it is letting go of. Whatever Picture had is replaced: it was
        // not what was shown
        if (!hasColumn('usePictures')) return json({ error: 'column', field: 'usePictures' }, { status: 400 })
        const paths = Array.isArray(body.paths) && body.paths.every((path) => typeof path === 'string' && SITE_PICTURE.test(path) && !path.includes('..')) ? (body.paths as string[]) : null
        if (!paths || !paths.length || paths.length > MOST_PICTURES || new Set(paths).size !== paths.length) return json({ error: 'pictures', problem: 'Those are not pictures the site has.' }, { status: 400 })
        const found = await rowToEdit(body.id)
        if ('refuse' in found) return found.refuse
        // (somebody else's came first: its pictures are Airtable's already, and are shown as they stand)
        if (found.row.fields[COLUMN.usePictures] === true) return changed(found.row)
        const site = siteOf(request)
        // (whatever Picture had goes to Removed files, so that putting this back has it to put back)
        const more = { [COLUMN.usePictures]: true }
        const { row: written, were } = await setFiles(T.products, found.row, F.product.picture, F.product.removed, paths.map((path) => ({ url: `${site}${path}`, filename: path.split('/').pop()! })), more)
        return saved(written, await noting(written, NOTE.picturesChanged, over(found.row, more, { files: [were] })))
      }
      case 'pictures': {
        const keep = body.keep, was = body.was
        const ids = (value: unknown) => (Array.isArray(value) && value.every((id) => typeof id === 'string') ? (value as string[]) : null)
        const kept = ids(keep), had = ids(was)
        if (!kept || !had || new Set(kept).size !== kept.length || kept.some((id) => !had.includes(id))) return json({ error: 'was' }, { status: 400 })
        const found = await rowToEdit(body.id)
        if ('refuse' in found) return found.refuse
        const now = editableOf(found.row).pictures.map((picture) => picture.id)
        if (!sameValue(now, had)) return changed(found.row)
        if (sameValue(now, kept)) return saved(found.row)
        // (Airtable keeps an attachment that is named by its id, in the order they are named; what is let go of is
        // moved to Removed files, and not lost)
        const { row: written, were } = await setFiles(T.products, found.row, F.product.picture, F.product.removed, kept.map((id) => ({ id })))
        return saved(written, await noting(written, (name) => NOTE.pictures(name, kept.length < now.length), { table: 'products', files: [were] }))
      }
      default:
        return json({ error: 'op' }, { status: 400 })
    }
  } catch (error) {
    console.error('products', error)
    return json({ error: 'server' }, { status: 503 })
  }
}
