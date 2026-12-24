// The store's products, edited from Settings (api/products.ts; what can be edited, shared/products.ts), checked by
// itself: the door is run as Vercel would run it, with a stand-in where Airtable is. Held here: the products are
// read and changed by Shrug's team and by nobody else, and what anyone else is told says nothing; what a thing
// costs is an Owner's to change, and an Editor's change to it writes nothing; only the fields the door names
// can be written, each weighed; a change made from what no longer stands (somebody saved first, here or in
// Airtable) writes nothing, and whoever made it is sent the row as it stands; a product is hidden, never
// deleted; a new one is of the kind asked for, and begins hidden; a picture is put on the row, and the row's
// pictures can be put in another order or let go of; Airtable asked too often is asked once more; and the
// three columns Products does not have yet are read as empty, and cannot be written, until they are made (and
// once they are, are read and written: the door is built a second time with them, below).
//   node tests/products.mjs
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { database } from './database.mjs'
import { filed, isFiles } from './files.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-products-'))
/** The three columns (made in Airtable on 7 Dec): the server is built twice here, once as it was before they were
 * made, with no id to any of them, and once with these ids in their place. The line that names each is read
 * with the other id, or none, and not one other word is changed. */
const MADE = { usePictures: 'fldUsePictures001', colour: 'fldColour00000001', finish: 'fldFinish00000001' }
const columnsAs = (ids) => ({
  name: 'columns-as',
  setup(building) {
    building.onLoad({ filter: /[\\/]_lib[\\/]airtable\.ts$/ }, (file) => {
      let source = readFileSync(file.path, 'utf8')
      for (const key of Object.keys(MADE)) {
        const said = new RegExp(`^    ${key}: '[^']*' as string,$`, 'm')
        if (!said.test(source)) throw new Error(`api/_lib/airtable.ts has changed: could not find the line that names ${key}`)
        source = source.replace(said, `    ${key}: '${ids[key] ?? ''}' as string,`)
      }
      return { contents: source, loader: 'ts' }
    })
  },
})
const ENTRIES = ['api/products.ts', 'api/_lib/session.ts', 'api/_lib/airtable.ts', 'api/_lib/catalogue.ts', 'api/_lib/events.ts', 'api/_lib/content.ts']
const built = async (into, plugins = []) => {
  await build({ entryPoints: ENTRIES.map((from) => resolve(here, '..', from)), outdir: into, outbase: resolve(here, '..'), bundle: true, splitting: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' }, plugins })
  const made = (name) => import(pathToFileURL(join(into, `${name}.mjs`)).href)
  return { api: await made('api/products'), session: await made('api/_lib/session'), airtable: await made('api/_lib/airtable'), catalogue: await made('api/_lib/catalogue'), events: await made('api/_lib/events'), content: await made('api/_lib/content') }
}
Object.assign(process.env, { AIRTABLE_TOKEN: 'test', SESSION_SECRET: 'a-test-secret', TZ: 'UTC' })
// (nowhere is kept what was done, until the last of these checks gives it somewhere: History, below)
delete process.env.DATABASE_URL
process.env.AIRTABLE_KEEP_SECONDS = '0'
const now = built(join(out, 'now'), [columnsAs({})])
const later = built(join(out, 'later'), [columnsAs(MADE)])
const { api, session, airtable } = await now
const { T, F } = airtable

// ---- The stand-in for Airtable
const tables = Object.fromEntries(Object.values(T).map((id) => [id, []]))
let rowsMade = 0
const rec = (table, fields) => {
  const row = { id: `rec${String(++rowsMade).padStart(14, '0')}`, createdTime: '2026-11-01T00:00:00.000Z', fields: { ...fields } }
  tables[table].push(row)
  return row
}
/** Every request made of Airtable, as METHOD table; and how many more are to be answered 429. */
const asked = []
const airtableSays = { busy: 0 }
let attachments = 0
const answer = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  const method = init.method ?? 'GET'
  if (url.host === 'content.airtable.com') {
    asked.push(`UPLOAD ${url.pathname.split('/')[4]}`)
    if (airtableSays.busy > 0) return airtableSays.busy--, answer({ errors: [{ error: 'RATE_LIMIT_REACHED' }] }, 429)
    const [, , , id, field] = url.pathname.split('/')
    const row = Object.values(tables).flat().find((r) => r.id === id)
    if (!row) return answer({ error: 'NOT_FOUND' }, 404)
    const body = JSON.parse(init.body)
    const n = ++attachments
    row.fields[field] = [...(row.fields[field] ?? []), { id: `att${String(n).padStart(14, '0')}`, url: `https://files.example.test/${n}/${body.filename}`, filename: body.filename, type: body.contentType, thumbnails: { large: { url: `https://files.example.test/${n}/large` } } }]
    return answer({ id, fields: row.fields })
  }
  if (url.host !== 'api.airtable.com') throw new Error(`unexpected request to ${url.host}`)
  const [, , , table, id] = url.pathname.split('/')
  const name = Object.keys(T).find((key) => T[key] === table) ?? table
  asked.push(`${method} ${name}`)
  if (airtableSays.busy > 0) return airtableSays.busy--, answer({ errors: [{ error: 'RATE_LIMIT_REACHED' }] }, 429)
  const rows = tables[table]
  if (!rows) return answer({ error: 'NOT_FOUND' }, 404)
  if (method === 'GET' && id) {
    const row = rows.find((r) => r.id === id)
    return row ? answer(row) : answer({ error: 'NOT_FOUND' }, 404)
  }
  if (method === 'GET') return answer({ records: rows })
  if (method === 'DELETE') throw new Error('a row was deleted')
  const body = JSON.parse(init.body)
  try {
    return airtableWrites(method, table, rows, body)
  } catch (error) {
    if (error.status) return answer({ error: { type: error.message } }, error.status)
    throw error
  }
}
function airtableWrites(method, table, rows, body) {
  if (method === 'POST') return answer({ records: body.records.map((r) => rec(table, Object.fromEntries(Object.entries(r.fields).filter(([, value]) => value !== null)))) })
  if (method === 'PATCH') {
    // (an attachment column, any of them, is given the attachments it keeps, by their ids, in their order; and one
    // by where it is, which Airtable fetches and keeps as a new one, named as it was told: tests/files.mjs)
    const writes = body.records.map((r) => {
      const row = rows.find((x) => x.id === r.id)
      return { row, fields: Object.fromEntries(Object.entries(r.fields).map(([field, value]) => [field, isFiles(value) ? filed(row, field, value) : value])) }
    })
    for (const { row, fields } of writes)
      for (const [field, value] of Object.entries(fields)) {
        if (value === null) delete row.fields[field]
        else row.fields[field] = value
      }
    return answer({ records: writes.map(({ row }) => row) })
  }
  throw new Error(`unexpected ${method}`)
}

const M = F.member, P = F.product
const proved = '2026-11-01T00:00:00.000Z'
rec(T.members, { [M.name]: 'Olive Owner', [M.email]: 'olive@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Ed Editor', [M.email]: 'ed@example.test', [M.role]: ['Team'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Otto Example', [M.email]: 'otto@example.test', [M.role]: ['Owner'] })
rec(T.members, { [M.name]: 'Lee Example', [M.email]: 'lee@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 1'], [M.confirmed]: proved })
rec(T.members, { [M.email]: 'morgan@example.test' })
rec(T.members, { [M.name]: 'Bea Blocked', [M.email]: 'bea@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.blocked, { [F.blocked.entry]: 'bea@example.test' })

const chair = rec(T.products, { [P.name]: 'Workspace, Matte Leather', [P.kind]: 'Chair', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.vipPrice]: 1000, [P.msrp]: 1200, [P.floor]: 500, [P.postage]: 70, [P.description]: 'A solid black.', [P.options]: 'Standard, Tall', [P.place]: 1 })
const art = rec(T.products, { [P.name]: 'America Must Win, Museum', [P.kind]: 'Art', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.vipPrice]: 340, [P.material]: 'Museum', [P.size]: '11 × 17 in', [P.shipsIn]: '2–3 weeks', [P.place]: 2, [P.picture]: [{ id: 'attOLD0000000001', url: 'https://files.example.test/old.jpg', filename: 'old.jpg' }] })
const book = rec(T.products, { [P.name]: 'Shrug Book', [P.kind]: 'Book', [P.status]: 'Pre-order', [P.visibleTo]: ['Everyone'], [P.vipPrice]: 40, [P.shipsOn]: '2027-02-15', [P.editionOf]: 100, [P.left]: 80, [P.place]: 3 })
const hidden = rec(T.products, { [P.name]: 'Workspace, Old Grey', [P.kind]: 'Chair', [P.status]: 'Hidden', [P.visibleTo]: ['Everyone'], [P.place]: 4 })
const doc = rec(T.products, { [P.name]: 'Q3 Letter', [P.kind]: 'Document', [P.status]: 'Available', [P.visibleTo]: ['LPs'], [P.place]: 5 })

// ---- Asking
let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`)
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const cookieOf = (email) => session.sessionCookie(email, 'text').split(';')[0]
const WHO = { olive: cookieOf('olive@example.test'), ed: cookieOf('ed@example.test'), otto: cookieOf('otto@example.test'), lp: cookieOf('lee@example.test'), member: cookieOf('morgan@example.test'), blocked: cookieOf('bea@example.test'), gone: cookieOf('nobody@example.test'), forged: 'shrug_session=bm90LWEtc2Vzc2lvbg.forged' }
let door = api
async function ask(who, method = 'GET', body, query = '') {
  const said = []
  const loud = console.error
  console.error = (...words) => said.push(words.map(String).join(' '))
  asked.length = 0
  try {
    const res = await door[method](new Request(`https://store.test/api/products${query}`, { method, headers: { ...(who ? { cookie: WHO[who] } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined }))
    const text = await res.text()
    return { status: res.status, text, body: JSON.parse(text), headers: [...res.headers].map(([name, value]) => `${name}: ${value}`).sort().join(' | '), asked: [...asked], said }
  } finally {
    console.error = loud
  }
}
const writes = (got) => got.asked.filter((one) => !one.startsWith('GET'))
const fieldsOf = (got, id) => got.body.products?.find((p) => p.id === id)?.fields
const row = (r) => tables[T.products].find((x) => x.id === r.id)

// ---- Who is answered
const NOBODY_ELSE = [null, 'forged', 'gone', 'member', 'lp', 'otto', 'blocked']
const refusals = []
for (const who of NOBODY_ELSE) for (const method of ['GET', 'POST']) refusals.push({ who, method, ...(await ask(who, method, method === 'POST' ? { op: 'hide', id: chair.id, was: { status: 'Available' } } : undefined)) })
check('nobody but the team is answered: a visitor, a forged session, a session with no row, a member, an LP, an Owner who is not of the team, one of the team who is blocked', refusals.every((r) => r.status === 403), JSON.stringify(refusals.map((r) => [r.who, r.method, r.status])))
check('…each is told the same thing, which says nothing', refusals.every((r) => r.text === '{"error":"forbidden"}' && r.headers === refusals[0].headers), JSON.stringify(refusals.map((r) => r.text)))
check('…and Products is neither read nor written for any of them', refusals.every((r) => !r.asked.some((one) => one.endsWith('products'))) && row(chair).fields[P.status] === 'Available', JSON.stringify(refusals.map((r) => r.asked)))

// ---- Reading
let got = await ask('ed')
check('one of the team is sent every chair, piece of art and book, hidden ones too, in their order, and no document', got.status === 200 && same(got.body.products.map((p) => p.id), [chair.id, art.id, book.id, hidden.id]) && /cache-control: no-store/.test(got.headers), got.text)
check('…read now, once, and not from a moment ago', same(got.asked.filter((one) => one.endsWith('products')), ['GET products']), JSON.stringify(got.asked))
check('…and told he is not an Owner, and that the three new columns are not made yet', got.body.owner === false && same(got.body.columns, { usePictures: false, colour: false, finish: false }), JSON.stringify([got.body.owner, got.body.columns]))
const chairNow = fieldsOf(got, chair.id)
check('a row is sent as its fields: prices in dollars, options as a list, words as words, empty as empty', same(chairNow, { name: 'Workspace, Matte Leather', status: 'Available', description: 'A solid black.', vipPrice: 1000, msrp: 1200, floor: 500, points: null, postage: 70, options: ['Standard', 'Tall'], material: '', size: '', shipsIn: '', shipsOn: '', editionOf: null, left: null, limited: false, link: '', by: '', collection: '', group: '', section: '', usePictures: false, colour: '', finish: '' }), JSON.stringify(chairNow))
check('…with its kind, who sees it (said, not set) and its pictures, each by its id', same(got.body.products[1].visibleTo, ['Everyone']) && got.body.products[1].kind === 'Art' && same(got.body.products[1].pictures, [{ id: 'attOLD0000000001', url: 'https://files.example.test/old.jpg', small: 'https://files.example.test/old.jpg', name: 'old.jpg' }]), JSON.stringify(got.body.products[1]))
got = await ask('olive', 'GET', undefined, '?app=workspace')
check('an app is sent its own: WS its chairs, and an Owner is told she is one', got.status === 200 && same(got.body.products.map((p) => p.id), [chair.id, hidden.id]) && got.body.owner === true, got.text)
got = await ask('olive', 'GET', undefined, '?app=myvip')
check('.VIP is sent Own’s art and Read’s books; Own its art; Read its books', same(got.body.products.map((p) => p.id), [art.id, book.id]) && same((await ask('olive', 'GET', undefined, '?app=store')).body.products.map((p) => p.id), [art.id]) && same((await ask('olive', 'GET', undefined, '?app=books')).body.products.map((p) => p.id), [book.id]))
const notKinds = await Promise.all(['?app=updates', '?kind=Document', '?kind=Chair,Other', '?kind='].map((query) => ask('olive', 'GET', undefined, query)))
check('no other app, and no other kind, is sent: not Updates’ documents', notKinds.every((r) => r.status === 400 && r.text === '{"error":"kind"}'), JSON.stringify(notKinds.map((r) => r.text)))

// ---- Changing
const was = (fields) => Object.fromEntries(Object.keys(fields).map((key) => [key, chairNow[key]]))
const update = (who, id, fields, from = was(fields)) => ask(who, 'POST', { op: 'update', id, fields, was: from })
got = await update('ed', chair.id, { description: 'Solid black, with a leather seat.', options: ['Standard', 'Tall', 'Short'], status: 'Pre-order' })
check('an Editor changes words, options and status: one read of the row, and one write', got.status === 200 && got.body.ok === true && got.body.product.fields.description === 'Solid black, with a leather seat.' && same(got.asked.filter((one) => one.endsWith('products')), ['GET products', 'PATCH products']), got.text + JSON.stringify(got.asked))
check('…written into its columns as Airtable keeps them: the options as words between commas', row(chair).fields[P.options] === 'Standard, Tall, Short' && row(chair).fields[P.status] === 'Pre-order' && row(chair).fields[P.description] === 'Solid black, with a leather seat.', JSON.stringify(row(chair).fields))
const priced = await update('ed', chair.id, { vipPrice: 900 }, { vipPrice: 1000 })
check('what it costs is not an Editor’s to change: he is told it is an Owner’s, and Products is not read or written', priced.status === 403 && same(priced.body, { error: 'owner', field: 'vipPrice' }) && !priced.asked.some((one) => one.endsWith('products')) && row(chair).fields[P.vipPrice] === 1000, priced.text)
const sneaked = await update('ed', chair.id, { description: 'x', points: 1 }, { description: 'Solid black, with a leather seat.', points: null })
check('…nor is it, sent beside something that is his: nothing at all is written', sneaked.status === 403 && writes(sneaked).length === 0 && row(chair).fields[P.description] === 'Solid black, with a leather seat.', sneaked.text)
got = await update('olive', chair.id, { vipPrice: 950.5, msrp: 1250, postage: null }, { vipPrice: 1000, msrp: 1200, postage: 70 })
check('an Owner changes what it costs, and a price left empty clears its column', got.status === 200 && row(chair).fields[P.vipPrice] === 950.5 && row(chair).fields[P.msrp] === 1250 && !(P.postage in row(chair).fields), JSON.stringify(row(chair).fields))

// ---- What can be written
const before = JSON.stringify(tables[T.products])
const WRONG = [
  [{ visibleTo: ['Everyone'] }, 'who sees it'],
  [{ kind: 'Art' }, 'its kind, once it is made'],
  [{ picture: [] }, 'its pictures, as a field'],
  [{ file: 'x' }, 'a document’s file'],
  [{ place: 1 }, 'its place'],
  [{ name: '' }, 'no name'],
  [{ name: 'x'.repeat(201) }, 'a name too long'],
  [{ status: 'Deleted' }, 'a status there is not'],
  [{ vipPrice: -1 }, 'a price under nothing'],
  [{ vipPrice: '100' }, 'a price as words'],
  [{ points: 1.5 }, 'points that are not whole'],
  [{ options: 'Standard, Tall' }, 'options that are not a list'],
  [{ options: ['Black, matte'] }, 'an option with a comma'],
  [{ options: ['Tall', 'tall'] }, 'an option twice'],
  [{ shipsOn: '15 Feb' }, 'a day that is not one'],
  [{ link: 'javascript:alert(1)' }, 'a link that runs'],
  [{ limited: 'yes' }, 'a switch as words'],
  [{ description: 'x'.repeat(6001) }, 'a description too long'],
]
const wrong = []
for (const [fields, what] of WRONG) wrong.push({ what, ...(await update('olive', chair.id, fields, Object.fromEntries(Object.keys(fields).map((key) => [key, null])))) })
check('nothing can be written but a field the door names, weighed against its kind and limit', wrong.every((r) => r.status === 400 && writes(r).length === 0), JSON.stringify(wrong.filter((r) => r.status !== 400 || writes(r).length).map((r) => [r.what, r.status, r.text])))
check('…each is told what is wrong, in words', wrong.every((r) => typeof r.body.problem === 'string' && r.body.problem.length > 4), JSON.stringify(wrong.map((r) => r.body)))
const optional = await Promise.all([{ usePictures: true }, { colour: '#ff0000' }, { finish: 'gloss' }].map((fields) => update('olive', chair.id, fields, Object.fromEntries(Object.keys(fields).map((key) => [key, key === 'usePictures' ? false : ''])))))
check('a column not made yet cannot be written', optional.every((r) => r.status === 400 && r.body.error === 'column' && writes(r).length === 0), JSON.stringify(optional.map((r) => r.text)))
const NOT = [undefined, 'not json', {}, { op: 'delete', id: chair.id }, { op: 'update', id: chair.id, fields: { description: 'y' } }, { op: 'update', id: chair.id, fields: {}, was: {} }, { op: 'update', id: 'chair-matte-black', fields: { description: 'y' }, was: { description: 'Solid black, with a leather seat.' } }, { op: 'update', id: doc.id, fields: { name: 'Letter' }, was: { name: 'Q3 Letter' } }, { op: 'hide', id: chair.id }]
const nots = []
for (const body of NOT) nots.push(await ask('olive', 'POST', body))
check('a request that is not one, a change that does not say what it was made from, a row that is not one, and a document, are each refused, and nothing is written', nots.every((r) => r.status >= 400 && r.status < 500 && writes(r).length === 0) && JSON.stringify(tables[T.products]) === before, JSON.stringify(nots.map((r) => [r.status, r.text])))
check('…and nothing asked of the door deletes a row', !nots.some((r) => r.asked.some((one) => one.startsWith('DELETE'))))

// ---- Two at once
const stale = await update('ed', chair.id, { description: 'Made from an old page.' }, { description: 'A solid black.' })
check('a change made from what no longer stands writes nothing', stale.status === 409 && stale.body.error === 'changed' && writes(stale).length === 0 && row(chair).fields[P.description] === 'Solid black, with a leather seat.', stale.text)
check('…and whoever made it is sent the row as it stands now', stale.body.product?.id === chair.id && stale.body.product.fields.description === 'Solid black, with a leather seat.' && stale.body.product.fields.vipPrice === 950.5, stale.text)
// Somebody changes the row in Airtable itself
row(art).fields[P.description] = 'Changed in Airtable.'
const fromAirtable = await update('ed', art.id, { description: 'Changed in Settings.' }, { description: '' })
check('a change made in Airtable since the page was read is not written over', fromAirtable.status === 409 && row(art).fields[P.description] === 'Changed in Airtable.' && fromAirtable.body.product.fields.description === 'Changed in Airtable.', fromAirtable.text)
got = await update('ed', art.id, { description: 'Changed in Settings.' }, { description: 'Changed in Airtable.' })
check('…and made again from what stands, it is', got.status === 200 && row(art).fields[P.description] === 'Changed in Settings.', got.text)
got = await update('ed', art.id, { material: 'Museum' }, { material: 'Museum' })
check('a change to what is already so is not written', got.status === 200 && writes(got).length === 0, JSON.stringify(got.asked))
const other = await update('ed', art.id, { size: '12 × 18 in' }, { size: '11 × 17 in' })
check('…and a change to one field does not wait on another somebody else changed', other.status === 200 && row(art).fields[P.size] === '12 × 18 in', other.text)

// ---- Hidden, not deleted
const hide = await ask('ed', 'POST', { op: 'hide', id: book.id, was: { status: 'Pre-order' } })
check('a product is hidden: its Status is Hidden and its row is kept, with everything else on it', hide.status === 200 && row(book).fields[P.status] === 'Hidden' && row(book).fields[P.editionOf] === 100 && tables[T.products].length === 5 && same(writes(hide), ['PATCH products']), hide.text)
check('…which the store reads as not there', (await now).catalogue.productOf(row(book)) === null)
const hideAgain = await ask('ed', 'POST', { op: 'hide', id: book.id, was: { status: 'Pre-order' } })
check('hidden from a page that still had it as it was, it is told what stands', hideAgain.status === 409 && hideAgain.body.product.fields.status === 'Hidden')
const show = await ask('ed', 'POST', { op: 'show', id: book.id, was: { status: 'Hidden' } })
check('and shown again, it is Available', show.status === 200 && row(book).fields[P.status] === 'Available', show.text)

// ---- New
const made = await ask('ed', 'POST', { op: 'create', kind: 'Chair', fields: { name: 'Workspace, Sea Green', description: 'A new colour.', options: ['Standard'] } })
const madeRow = tables[T.products].at(-1)
check('a new product is a row of the kind asked for, Hidden, for Everyone, with what it was given', made.status === 200 && madeRow.fields[P.kind] === 'Chair' && madeRow.fields[P.status] === 'Hidden' && same(madeRow.fields[P.visibleTo], ['Everyone']) && madeRow.fields[P.name] === 'Workspace, Sea Green' && madeRow.fields[P.options] === 'Standard' && made.body.product.id === madeRow.id && same(writes(made), ['POST products']), made.text)
const NOT_MADE = [{ op: 'create', kind: 'Document', fields: { name: 'A letter' } }, { op: 'create', kind: 'Other', fields: { name: 'A thing' } }, { op: 'create', kind: 'Chair', fields: {} }, { op: 'create', kind: 'Chair', fields: { name: 'Priced', vipPrice: 10 } }, { op: 'create', kind: 'Chair', fields: { name: 'Seen', visibleTo: ['LPs'] } }]
const notMade = []
for (const body of NOT_MADE) notMade.push(await ask('ed', 'POST', body))
check('…and not a document, nor anything else the four stores do not sell, nor one with no name, nor one an Editor prices', notMade.every((r) => r.status >= 400 && writes(r).length === 0) && tables[T.products].length === 6, JSON.stringify(notMade.map((r) => [r.status, r.text])))
got = await ask('olive', 'POST', { op: 'create', kind: 'Book', fields: { name: 'Another Book', status: 'Available', vipPrice: 30 } })
check('an Owner makes one priced, and shown at once if she says so', got.status === 200 && tables[T.products].at(-1).fields[P.vipPrice] === 30 && tables[T.products].at(-1).fields[P.status] === 'Available', got.text)

// ---- Pictures
const JPEG = Buffer.from('a picture, as it would be sent').toString('base64')
got = await ask('ed', 'POST', { op: 'picture', id: art.id, file: { name: 'Front view.jpeg', type: 'image/jpeg', base64: JPEG } })
check('a picture is put on the row, after the ones there, and the row is sent back with it', got.status === 200 && got.body.product.pictures.length === 2 && got.body.product.pictures[1].name === 'Front view.jpg' && same(got.asked.slice(-3), ['GET products', 'UPLOAD ' + P.picture, 'GET products']), got.text + JSON.stringify(got.asked))
const pictureIds = got.body.product.pictures.map((p) => p.id)
const NOT_PICTURES = [{ name: 'x.svg', type: 'image/svg+xml', base64: JPEG }, { name: 'x.jpg', type: 'image/jpeg', base64: 'not base64!' }, { name: 'x.jpg', type: 'image/jpeg', base64: 'A'.repeat(4_400_004) }, { name: 'x.jpg', type: 'image/jpeg' }]
const notPictures = []
for (const file of NOT_PICTURES) notPictures.push(await ask('ed', 'POST', { op: 'picture', id: art.id, file }))
check('…and nothing that is not a JPEG, PNG or WebP, nor one too large, is sent on', notPictures.every((r) => r.status >= 400 && !r.asked.some((one) => one.startsWith('UPLOAD'))), JSON.stringify(notPictures.map((r) => [r.status, r.text])))
got = await ask('ed', 'POST', { op: 'pictures', id: art.id, keep: [pictureIds[1], pictureIds[0]], was: pictureIds })
check('the pictures are put in another order: Picture is written as the ones it keeps, by their ids', got.status === 200 && same(row(art).fields[P.picture].map((p) => p.id), [pictureIds[1], pictureIds[0]]) && same(writes(got), ['PATCH products']), got.text)
got = await ask('ed', 'POST', { op: 'pictures', id: art.id, keep: [pictureIds[0]], was: [pictureIds[1], pictureIds[0]] })
check('…and one is let go of', got.status === 200 && same(row(art).fields[P.picture].map((p) => p.id), [pictureIds[0]]), got.text)
check('…and is not lost: it is moved to the row’s Removed files, in the same write', same((row(art).fields[P.removed] ?? []).map((p) => p.filename), ['Front view.jpg']) && same(writes(got), ['PATCH products']), JSON.stringify(row(art).fields[P.removed]))
got = await ask('ed', 'POST', { op: 'pictures', id: art.id, keep: [], was: pictureIds })
check('…but not from a page that had them otherwise', got.status === 409 && same(row(art).fields[P.picture].map((p) => p.id), [pictureIds[0]]))
got = await ask('ed', 'POST', { op: 'pictures', id: art.id, keep: ['attSOMEONEELSES1'], was: [pictureIds[0]] })
check('…and no picture can be named that the row did not have', got.status === 400 && writes(got).length === 0)

// ---- Their order (the stores list their products by Place: api/_lib/catalogue.ts)
{
  const placeOf = (r) => row(r).fields[P.place]
  const others = [art, book, doc].map(placeOf)
  const before = (await ask('ed', 'GET', undefined, '?app=workspace')).body.products.map((p) => p.id)
  const turned = [...before].reverse()
  // (the places the chairs hold, lowest first, each at least one more than the one before: those are the places they are given)
  const placesOf = (ids) => ids.map((id) => tables[T.products].find((r) => r.id === id).fields[P.place])
  const rising = (held) => held.filter((n) => typeof n === 'number').sort((a, b) => a - b).reduce((to, n) => [...to, Math.max(n, (to[to.length - 1] ?? 0) + 1)], [])
  const padded = (held, n) => Array.from({ length: n }, (_, i) => i).reduce((to, i) => [...to, Math.max(rising(held)[i] ?? 0, (to[i - 1] ?? 0) + 1)], [])
  const want = padded(placesOf(before), before.length)
  got = await ask('ed', 'POST', { op: 'order', app: 'workspace', ids: turned })
  check('an app’s products are put in another order: the places they held are given out again down the list, lowest first, and the list is sent back in it', before.length >= 2 && got.status === 200 && same(got.body.products.map((p) => p.id), turned) && same(placesOf(turned), want) && want.every((n, i) => i === 0 || n > want[i - 1]) && writes(got).length >= 1 && writes(got).every((one) => one === 'PATCH products'), got.text.slice(0, 300))
  check('…nothing of another kind is moved', same([art, book, doc].map(placeOf), others))
  check('…and it is the order they are read in after', same((await ask('ed', 'GET', undefined, '?app=workspace')).body.products.map((p) => p.id), turned))
  got = await ask('ed', 'POST', { op: 'order', app: 'workspace', ids: turned })
  check('an order that is already so writes nothing', got.status === 200 && writes(got).length === 0, got.text.slice(0, 200))
  got = await ask('ed', 'POST', { op: 'order', app: 'workspace', ids: turned.slice(1) })
  check('a list that is not every product the app has is not written: it is sent back as it stands', got.status === 409 && writes(got).length === 0 && same(got.body.products.map((p) => p.id), turned), got.text.slice(0, 200))
  got = await ask('ed', 'POST', { op: 'order', app: 'workspace', ids: [...turned.slice(1), art.id] })
  check('…nor is one with another app’s product in it', got.status === 409 && writes(got).length === 0, got.text.slice(0, 200))
  const notOrders = []
  for (const body of [{ op: 'order', app: 'workspace', ids: [turned[0], turned[0]] }, { op: 'order', app: 'updates', ids: turned }, { op: 'order', app: 'workspace', ids: 'all' }, { op: 'order', app: 'workspace', ids: [] }, { op: 'order', app: 'workspace', ids: ['chair-matte-black'] }, { op: 'order', ids: turned }]) notOrders.push(await ask('ed', 'POST', body))
  check('…nor anything that is not a list of an app’s products, each once', notOrders.every((r) => r.status === 400 && writes(r).length === 0), JSON.stringify(notOrders.map((r) => [r.status, r.text])))
  got = await ask('lp', 'POST', { op: 'order', app: 'workspace', ids: before })
  check('…and it is the team’s to do: anyone else is refused, and nothing moves', got.status === 403 && writes(got).length === 0 && same((await ask('ed', 'GET', undefined, '?app=workspace')).body.products.map((p) => p.id), turned))
  // A chair moved into the other group (Dom, 8 Dec: "I should be able to move colours between Priority 8 and
  // Secondary 16"): its group is written with its place, and its Ships in where it is sent
  const moving = turned[turned.length - 1]
  const regroupedTo = [moving, ...turned.slice(0, -1)]
  got = await ask('ed', 'POST', { op: 'order', app: 'workspace', ids: regroupedTo, fields: { [moving]: { section: 'Secondary', shipsIn: '2–3 weeks' } } })
  const movedRow = tables[T.products].find((r) => r.id === moving)
  check('an order may say a row’s group (Section) and its Ships in: they are written with its place, in the same request', got.status === 200 && movedRow.fields[P.section] === 'Secondary' && movedRow.fields[P.shipsIn] === '2–3 weeks' && got.body.products[0].fields.section === 'Secondary' && same(got.body.products.map((p) => p.id), regroupedTo) && writes(got).every((one) => one === 'PATCH products'), got.text.slice(0, 300))
  got = await ask('ed', 'POST', { op: 'order', app: 'workspace', ids: regroupedTo, fields: { [moving]: { section: 'Secondary', shipsIn: '2–3 weeks' } } })
  check('…and what is already so is not written again', got.status === 200 && writes(got).length === 0, got.text.slice(0, 200))
  const notGroups = []
  for (const fields of [{ [moving]: { section: 'Tertiary' } }, { [moving]: { name: 'Renamed' } }, { [moving]: { vipPrice: 1 } }, { [art.id]: { section: 'Priority' } }, ['Priority'], 'Priority']) notGroups.push(await ask('ed', 'POST', { op: 'order', app: 'workspace', ids: turned, fields }))
  check('…but nothing else: a group that is not Priority or Secondary, any other field, or a row not in the order, is refused, and nothing is written', notGroups.every((r) => r.status === 400 && writes(r).length === 0) && movedRow.fields[P.section] === 'Secondary', JSON.stringify(notGroups.map((r) => [r.status, r.text.slice(0, 80)])))
  got = await ask('ed', 'POST', { op: 'order', app: 'workspace', ids: turned, fields: { [moving]: { section: '', shipsIn: '' } } })
  check('…and a group is let go of again with an empty Section', got.status === 200 && !movedRow.fields[P.section] && !movedRow.fields[P.shipsIn] && same(got.body.products.map((p) => p.id), turned), got.text.slice(0, 200))
  // Many at once: Airtable takes ten rows to a request
  const many = Array.from({ length: 23 }, (_, n) => rec(T.products, { [P.name]: `Workspace, Check ${String(n).padStart(2, '0')}`, [P.kind]: 'Chair', [P.status]: 'Hidden', [P.visibleTo]: ['Everyone'] }))
  const all = (await ask('ed', 'GET', undefined, '?app=workspace')).body.products.map((p) => p.id)
  got = await ask('ed', 'POST', { op: 'order', app: 'workspace', ids: [...all].reverse() })
  const given = placesOf([...all].reverse())
  check('a long list is written ten rows to a request, and rows that had no place are given the ones that follow', got.status === 200 && writes(got).length === Math.ceil(all.length / 10) && given.every((n, i) => typeof n === 'number' && (i === 0 || n > given[i - 1])), `${writes(got).length} writes for ${all.length}: ${given.join(' ')}`)
  // (and the check's own rows are taken away again, and the chairs put back as they were)
  tables[T.products] = tables[T.products].filter((r) => !many.includes(r))
  got = await ask('ed', 'POST', { op: 'order', app: 'workspace', ids: before })
  check('…and put back', got.status === 200 && same((await ask('ed', 'GET', undefined, '?app=workspace')).body.products.map((p) => p.id), before))
}

// ---- Asked too often
airtableSays.busy = 1
const clock = Date.now()
got = await update('ed', art.id, { shipsIn: '3–4 weeks' }, { shipsIn: '2–3 weeks' })
check('Airtable that says it was asked too often is asked once more, after a moment, and the change is made', got.status === 200 && row(art).fields[P.shipsIn] === '3–4 weeks' && Date.now() - clock >= 1000, got.text)
airtableSays.busy = 4
got = await update('ed', art.id, { shipsIn: '2–3 weeks' }, { shipsIn: '3–4 weeks' })
check('…and once only: still refused, the team is told the save did not go, and nothing is written', got.status >= 400 && row(art).fields[P.shipsIn] === '3–4 weeks', got.text)
airtableSays.busy = 0

// ---- The three columns, once they are made
{
  const made = await later
  door = made.api
  got = await ask('olive', 'GET', undefined, '?app=workspace')
  check('once made, the window is told the three columns are there', same(got.body.columns, { usePictures: true, colour: true, finish: true }), JSON.stringify(got.body.columns))
  const sea = tables[T.products].find((r) => r.fields[P.name] === 'Workspace, Sea Green')
  got = await ask('ed', 'POST', { op: 'update', id: sea.id, fields: { colour: '2E8B57', finish: 'High gloss' }, was: { colour: '', finish: '' } })
  check('a chair is given a colour and a finish, written as #rrggbb and as the finish’s name', got.status === 200 && sea.fields[MADE.colour] === '#2e8b57' && sea.fields[MADE.finish] === 'gloss', got.text)
  got = await ask('ed', 'POST', { op: 'update', id: sea.id, fields: { colour: 'sea green' }, was: { colour: '#2e8b57' } })
  check('…and nothing that is not a colour', got.status === 400 && sea.fields[MADE.colour] === '#2e8b57')
  sea.fields[P.status] = 'Available'
  const read = made.catalogue.productOf(sea)
  check('the store reads a chair’s colour and finish from them', read?.colour === '#2e8b57' && read?.finish === 'gloss', JSON.stringify(read))
  check('…and a chair with neither is read as it always was', !('colour' in made.catalogue.productOf(row(chair))) && !('finish' in made.catalogue.productOf(row(chair))))
  got = await ask('ed', 'POST', { op: 'picture', id: sea.id, file: { name: 'sea.png', type: 'image/png', base64: JPEG } })
  check('a picture added from Settings ticks Use Airtable pictures, so that it leads', got.status === 200 && sea.fields[MADE.usePictures] === true && got.body.product.fields.usePictures === true && got.body.product.pictures.length === 1, got.text)
  check('…and the store reads such a row as having its own pictures lead', made.catalogue.productOf(sea)?.ownPictures === true)
  sea.fields[P.picture] = []
  check('…which counts only where it has pictures', !('ownPictures' in made.catalogue.productOf(sea)))
  // The site's own photographs copied into Airtable, at the first change Settings makes to a product's pictures
  // (Dom, 8 Dec: "show the images the site actually shows"): by where each is on the site, named as its file is
  const red = rec(T.products, { [P.name]: 'Workspace, Scuderia Red', [P.kind]: 'Chair', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.vipPrice]: 1100, [P.place]: 41, [P.picture]: [{ id: 'attOLD0000000002', url: 'https://files.example.test/older.jpg', filename: 'older.jpg' }] })
  const shown = ['/vip/store/pictures/workspace/scuderia-red/gallery/02__5F4A3510.jpg', '/vip/store/pictures/workspace/scuderia-red/gallery/01__5F4A3496.jpg']
  got = await ask('ed', 'POST', { op: 'adopt', id: red.id, paths: shown })
  const adopted = red.fields[P.picture]
  check('a product’s pictures as the site shows them are copied into Picture, each by where it is on the site and named as its file is, in the order sent, in place of what Picture had; and Use Airtable images is ticked', got.status === 200 && adopted.length === 2 && adopted.every((one, n) => one.url === `https://store.test${shown[n]}` && one.filename === shown[n].split('/').pop()) && red.fields[MADE.usePictures] === true && got.body.product.fields.usePictures === true && got.body.product.pictures.length === 2 && same(writes(got), ['PATCH products']), got.text.slice(0, 300))
  const redRead = made.catalogue.productOf(red)
  check('…and the store reads it as showing its own, with their file names, so that it draws each as the photograph it is', redRead?.ownPictures === true && same(redRead.pictureNames, ['02__5F4A3510.jpg', '01__5F4A3496.jpg']), JSON.stringify(redRead && { own: redRead.ownPictures, names: redRead.pictureNames }))
  got = await ask('ed', 'POST', { op: 'adopt', id: red.id, paths: shown })
  check('…once: asked again, it is Airtable’s already, and nothing is written', got.status === 409 && writes(got).length === 0 && got.body.product?.fields.usePictures === true, got.text.slice(0, 200))
  red.fields[MADE.usePictures] = false
  const notSite = []
  for (const paths of [['https://files.example.test/x.jpg'], ['/etc/passwd'], ['/vip/store/pictures/../../secret.jpg'], ['/vip/store/pictures/a b.jpg'], [], [shown[0], shown[0]], 'all']) notSite.push(await ask('ed', 'POST', { op: 'adopt', id: red.id, paths }))
  check('…and only the site’s own photographs: anything else, none, or one twice, is refused, and nothing is written', notSite.every((r) => r.status === 400 && writes(r).length === 0), JSON.stringify(notSite.map((r) => [r.status, r.text.slice(0, 60)])))
  check('…nor by anyone not of the team', (await ask('lp', 'POST', { op: 'adopt', id: red.id, paths: shown })).status === 403 && red.fields[MADE.usePictures] === false)
  tables[T.products] = tables[T.products].filter((r) => r !== red)
  check('with no such columns, no row says any of it', !('colour' in (await now).catalogue.productOf(sea)) && !('ownPictures' in (await now).catalogue.productOf(sea)))
}

// ---- How a product stands (Dom, 8 Dec: "Available means now, On Demand means 2-3 weeks"). On Demand is Status
// Available with Ships in "2–3 weeks", so that the older site that reads the same base reads nothing new
{
  const { catalogue } = await now
  door = (await now).api
  const smurf = rec(T.products, { [P.name]: 'Workspace, Smurf', [P.kind]: 'Chair', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.vipPrice]: 1100, [P.place]: 40 })
  check('a chair of the sixteen more colours whose row says nothing of itself is made to order, as the site has always said', catalogue.productOf(smurf)?.shipsIn === '2–3 weeks' && !('section' in catalogue.productOf(smurf)) && !('shipsIn' in catalogue.productOf(row(chair))), JSON.stringify(catalogue.productOf(smurf)))
  got = await update('ed', smurf.id, { status: 'Available', shipsIn: '', section: 'Secondary' }, { status: 'Available', shipsIn: '', section: '' })
  check('…and once its row has a Section, its row says how it stands: Available, with Ships in empty, is had now', got.status === 200 && row(smurf).fields[P.section] === 'Secondary' && !(P.shipsIn in row(smurf).fields) && !('shipsIn' in catalogue.productOf(row(smurf))) && catalogue.productOf(row(smurf)).section === 'Secondary', got.text)
  got = await update('ed', smurf.id, { shipsIn: '2–3 weeks' }, { shipsIn: '' })
  check('…and On Demand is Available with Ships in “2–3 weeks”, which the store says where “Available now” would be', got.status === 200 && row(smurf).fields[P.status] === 'Available' && catalogue.productOf(row(smurf)).shipsIn === '2–3 weeks', got.text)
  tables[T.products] = tables[T.products].filter((r) => r !== smurf)
}

// ---- History (Dom, 9 Dec: "History didn't show the change I made (hiding items in 'read')"). What is done to
// a product is written in a line beside what Settings saves (api/_lib/noted.ts; the words, shared/noted.ts), and
// sent back with the answer for the window to show at once. A line is of what was done, and of nothing that was
// not; and a product is saved whether or not its line could be written.
{
  const made = await now
  door = made.api
  const NOTED = 'noted:products'
  check('with nowhere to keep them, nothing is noted, and no answer above carried a line', !('noted' in show.body) && !('noted' in hide.body), JSON.stringify(Object.keys(show.body)))
  const db = database()
  made.events.standIn(db.ask)
  const lines = () => (db.changes ?? []).filter((one) => one.key === NOTED).map((one) => [one.saved_by, one.became.app, one.became.what])
  const last = () => lines().at(-1)
  const page = rec(T.products, { [P.name]: 'A Book of Notes', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.vipPrice]: 30, [P.place]: 60 })
  got = await ask('ed', 'POST', { op: 'hide', id: page.id, was: { status: 'Available' } })
  check('a book hidden is noted: Read’s, its name, “hidden”, by whom; and the line is sent back with the answer, numbered and timed', got.status === 200 && same(last(), ['Ed Editor', 'books', '“A Book of Notes” hidden']) && same([got.body.noted?.app, got.body.noted?.what, got.body.noted?.by], ['books', '“A Book of Notes” hidden', 'Ed Editor']) && /^n\d+$/.test(got.body.noted?.id ?? '') && typeof got.body.noted?.at === 'number' && db.changes.at(-1).member === tables[T.members][1].id, JSON.stringify([got.body.noted, lines()]))
  let count = lines().length
  got = await ask('ed', 'POST', { op: 'hide', id: page.id, was: { status: 'Available' } })
  check('…and a change that was not made (it no longer stood as it was) is not', got.status === 409 && lines().length === count && !('noted' in got.body), JSON.stringify([got.status, lines().slice(count)]))
  got = await ask('olive', 'POST', { op: 'show', id: page.id, was: { status: 'Hidden' } })
  check('shown again, by an Owner: “shown”, under her name', got.status === 200 && same(last(), ['Olive Owner', 'books', '“A Book of Notes” shown']), JSON.stringify(last()))
  got = await update('olive', page.id, { vipPrice: 35 }, { vipPrice: 30 })
  check('one field changed is said with what it was and what it is', got.status === 200 && same(last(), ['Olive Owner', 'books', '“A Book of Notes”: ' + got.body.noted.what.split('”: ')[1]]) && /^“A Book of Notes”: .+ \$30 → \$35$/.test(got.body.noted.what), JSON.stringify(last()))
  // (Dom, 11 Dec: "can we please make sure that we can revert accidental changes": api/history.ts puts it back)
  check('…kept with what it wrote over, a price an Owner’s to put back: and the window is told only that it can be put back', same(db.changes.at(-1).became.undo, { table: 'products', rows: [{ id: page.id, fields: { [P.vipPrice]: 30 } }], owner: true }) && got.body.noted.back === true && !('undo' in got.body.noted) && !/undo/.test(got.text), JSON.stringify([db.changes.at(-1).became, got.body.noted]))
  got = await update('ed', page.id, { description: 'Notes, kept.', shipsIn: '1 week' }, { description: '', shipsIn: '' })
  check('…several, by their names', got.status === 200 && /^“A Book of Notes”: .+ and .+ changed$/.test(last()[2]) && !/Notes, kept|1 week/.test(last()[2]), JSON.stringify(last()))
  count = lines().length
  got = await update('ed', page.id, { vipPrice: 1 }, { vipPrice: 35 })
  check('…and what an Editor may not change, and so did not, is not noted', got.status !== 200 && lines().length === count, JSON.stringify([got.status, lines().slice(count)]))
  got = await ask('ed', 'POST', { op: 'create', kind: 'Art', fields: { name: 'A Piece of Notes' } })
  const piece = tables[T.products].find((r) => r.fields[P.name] === 'A Piece of Notes')
  check('a product made is “added”, in its own store’s app', got.status === 200 && same(last(), ['Ed Editor', 'store', '“A Piece of Notes” added']), JSON.stringify(last()))
  got = await ask('ed', 'POST', { op: 'picture', id: piece.id, file: { name: 'one.jpeg', type: 'image/jpeg', base64: JPEG } })
  got = await ask('ed', 'POST', { op: 'picture', id: piece.id, file: { name: 'two.jpeg', type: 'image/jpeg', base64: JPEG } })
  check('an image added is noted', got.status === 200 && same(last(), ['Ed Editor', 'store', '“A Piece of Notes”: image added']), JSON.stringify(last()))
  const had = piece.fields[P.picture].map((one) => one.id)
  got = await ask('ed', 'POST', { op: 'pictures', id: piece.id, keep: [had[1], had[0]], was: had })
  check('…its images put in another order, “re-arranged”', got.status === 200 && same(last(), ['Ed Editor', 'store', '“A Piece of Notes”: images re-arranged']), JSON.stringify(last()))
  got = await ask('ed', 'POST', { op: 'pictures', id: piece.id, keep: [had[1]], was: [had[1], had[0]] })
  check('…and one let go of, “removed”', got.status === 200 && same(last(), ['Ed Editor', 'store', '“A Piece of Notes”: image removed']), JSON.stringify(last()))
  const chairs = tables[T.products].filter((r) => r.fields[P.kind] === 'Chair').sort((a, b) => (a.fields[P.place] ?? 0) - (b.fields[P.place] ?? 0)).map((r) => r.id)
  got = await ask('ed', 'POST', { op: 'order', app: 'workspace', ids: [...chairs].reverse() })
  check('an app’s products put in another order are “re-arranged”, WS’s here', got.status === 200 && same(last(), ['Ed Editor', 'workspace', 'Products re-arranged']), JSON.stringify([got.status, last()]))
  count = lines().length
  got = await ask('ed', 'POST', { op: 'order', app: 'workspace', ids: [...chairs].reverse() })
  check('…and an order that changes nothing is not noted', got.status === 200 && lines().length === count, JSON.stringify(lines().slice(count)))
  check('nothing but those lines was written to the database, and no line says an address', db.changes.every((one) => one.key === NOTED && one.version === 0 && one.was === null) && !db.content.size && !/@/.test(JSON.stringify(lines())), JSON.stringify(db.changes.map((one) => one.key)))
  const refused = []
  for (const who of NOBODY_ELSE) refused.push(await ask(who, 'POST', { op: 'hide', id: page.id, was: { status: 'Available' } }))
  check('…and nobody else’s asking is noted, as none of it is done', refused.every((r) => r.status === 403) && lines().length === count)
  // (the database away: the product is saved all the same, and the answer has no line)
  made.events.standIn(async () => { throw new Error('the database is away') })
  got = await ask('ed', 'POST', { op: 'hide', id: page.id, was: { status: 'Available' } })
  check('where the line cannot be written, the product is changed all the same: the answer has no line, and it is logged', got.status === 200 && row(page).fields[P.status] === 'Hidden' && !('noted' in got.body) && got.said.some((line) => /noted: not written/.test(line)), JSON.stringify([got.status, got.body.noted, got.said]))
  made.events.standIn(null)
  tables[T.products] = tables[T.products].filter((r) => r !== page && r !== piece)
}

// ---- Renamed (Products → Kept as; shared/rules.ts, `keptName`). A pass over the site on 24 Dec found that a product
// renamed in Settings lost its photographs, which the site finds by its name: the name it had is kept beside it
{
  const made = await later
  door = made.api
  const KEPT_AS = made.airtable.F.product.keptAs
  const plate = rec(T.products, { [P.name]: 'A Plate of Notes', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.vipPrice]: 30, [P.place]: 70 })
  const rename = (to, from) => ask('ed', 'POST', { op: 'update', id: plate.id, fields: { name: to }, was: { name: from } })
  got = await rename('A Dish of Notes', 'A Plate of Notes')
  check('a product renamed keeps the name it had, in Kept as, written with its new name in the one write; and the window is told it', got.status === 200 && plate.fields[P.name] === 'A Dish of Notes' && plate.fields[KEPT_AS] === 'A Plate of Notes' && got.body.product.kept === 'A Plate of Notes' && writes(got).length === 1, got.text)
  let read = made.catalogue.productOf(plate)
  check('…and the store reads it by its new name, and as still known by the old one', read?.name === 'A Dish of Notes' && read?.kept === 'A Plate of Notes', JSON.stringify(read))
  got = await rename('A Bowl of Notes', 'A Dish of Notes')
  check('renamed again, it is the first name that is kept', got.status === 200 && plate.fields[P.name] === 'A Bowl of Notes' && plate.fields[KEPT_AS] === 'A Plate of Notes' && got.body.product.kept === 'A Plate of Notes', got.text)
  got = await ask('ed', 'POST', { op: 'update', id: plate.id, fields: { description: 'Of notes.' }, was: { description: '' } })
  check('a change that is not of its name leaves what is kept alone', got.status === 200 && plate.fields[KEPT_AS] === 'A Plate of Notes', got.text)
  got = await rename('A Plate of Notes', 'A Bowl of Notes')
  read = made.catalogue.productOf(plate)
  check('given its name back, nothing is kept, and the store reads it as it always was', got.status === 200 && !plate.fields[KEPT_AS] && !('kept' in got.body.product) && !('kept' in read), JSON.stringify({ kept: plate.fields[KEPT_AS], product: got.body.product.kept }))
  tables[T.products] = tables[T.products].filter((r) => r !== plate)
}

rmSync(out, { recursive: true, force: true })
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
