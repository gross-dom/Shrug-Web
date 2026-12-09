// History's journal of what is done to Airtable's rows from Settings, and its Put Back (api/history.ts; the
// lines, api/_lib/noted.ts and shared/noted.ts; files, api/_lib/files.ts), checked by itself: the four doors that
// change Airtable (api/products.ts, documents.ts, domains.ts, dataroom.ts) and History's own are run as Vercel
// would run them, together, with stand-ins where Airtable, the file store, Resend and the database are (Dom,
// 11 Dec: "I assume Niv is going to break/delete/edit things by accident without having backup - so can we please
// make sure that we can revert accidental changes and that we're tracking change history accurately?"). Held here:
// every change each door writes is one line, in the words for it, in its pane, under whoever made it, kept under
// its name (products under the one the locked site reads; everything else apart); a change that wrote nothing
// is no line; the window is told a line can be put back, and never what it wrote over; no line says an address;
// putting a line back writes exactly the columns it wrote, as they were, and nothing else; files taken off a row
// are moved to Removed files and come back from there; a run of lines is put back as one, the oldest winning;
// what was an Owner's is an Owner's to put back; a row that has gone is answered gone, and nothing is written;
// a line that says it wrote a column no door writes is refused; a put-back is a line, and is put back in its
// turn; where Airtable stops partway, what was written is still a line; History pages back past its newest; and
// only the team is answered, on the public site and on the dataroom's.
//   node tests/history.mjs
import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { database } from './database.mjs'
import { filed, isFiles } from './files.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-history-'))
// (built together, in pieces that share what they have in common: the doors, the one database and the one Airtable)
const ENTRIES = ['api/history.ts', 'api/products.ts', 'api/documents.ts', 'api/domains.ts', 'api/dataroom.ts', 'api/settings.ts', 'api/_lib/session.ts', 'api/_lib/airtable.ts', 'api/_lib/events.ts', 'api/_lib/content.ts', 'api/_lib/dataroom.ts', 'shared/noted.ts']
await build({ entryPoints: ENTRIES.map((from) => resolve(here, '..', from)), outdir: out, outbase: resolve(here, '..'), bundle: true, splitting: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' }, banner: { js: "import { createRequire as madeRequire } from 'node:module'; const require = madeRequire(import.meta.url);" } })
const made = (name) => import(pathToFileURL(join(out, `${name}.mjs`)).href)

// (the file store's package sends with a fetch of its own: its API is stood in for by a server on this machine)
const fileStore = createServer((req, res) => {
  let sent = ''
  req.on('data', (part) => (sent += part))
  req.on('end', () => {
    res.setHeader('content-type', 'application/json')
    if (req.method === 'POST' && new URL(req.url, 'http://file-store.test').pathname === '/delete') return res.end('{}')
    if (req.method === 'GET') return res.end(JSON.stringify({ blobs: [], hasMore: false }))
    res.statusCode = 400
    res.end(JSON.stringify({ error: { code: 'bad_request', message: 'not stood in for' } }))
  })
})
await new Promise((done) => fileStore.listen(0, '127.0.0.1', done))
Object.assign(process.env, { AIRTABLE_TOKEN: 'test', SESSION_SECRET: 'a-test-secret', TZ: 'UTC', SITE_URL: 'https://store.test', DATAROOM_URL: 'https://dataroom.test', RESEND_API_KEY: 'test', MAIL_FROM: 'Shrug <vip@example.test>', BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_teststore0001_notarealsecret', VERCEL_BLOB_API_URL: `http://127.0.0.1:${fileStore.address().port}` })
process.env.AIRTABLE_KEEP_SECONDS = '0'
delete process.env.DATABASE_URL
delete process.env.DATAROOM
const door = { history: await made('api/history'), products: await made('api/products'), documents: await made('api/documents'), domains: await made('api/domains'), dataroom: await made('api/dataroom'), settings: await made('api/settings') }
const { sessionCookie } = await made('api/_lib/session')
const { T, F } = await made('api/_lib/airtable')
const events = await made('api/_lib/events')
const content = await made('api/_lib/content')
const { mayAsk } = await made('api/_lib/dataroom')
const N = await made('shared/noted')
const db = database()
events.standIn(db.ask)

// ---- The stand-in for Airtable
const now = Date.now()
const tables = Object.fromEntries(Object.values(T).map((id) => [id, []]))
let rowsMade = 0
const rec = (table, fields) => {
  const row = { id: `rec${String(++rowsMade).padStart(14, '0')}`, createdTime: new Date(now - 90 * 864e5).toISOString(), fields: { ...fields } }
  tables[table].push(row)
  return row
}
const answer = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const STORE = 'https://teststore0001.public.blob.vercel-storage.com'
/** Every request made of Airtable, as METHOD table; and a write it is to refuse (by a column the write names). */
const asked = []
const airtableSays = { refuse: null }
/** Every write, start to end. */
const written = []
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  const method = init.method ?? 'GET'
  if (url.host === 'api.resend.com') return answer({ id: 'sent' })
  // (a picture sent to Airtable itself, which puts it after whatever the column holds)
  if (url.host === 'content.airtable.com') {
    const [, , , id, field] = url.pathname.split('/')
    const row = Object.values(tables).flat().find((r) => r.id === id)
    const sent = JSON.parse(init.body)
    asked.push(`UPLOAD ${field}`)
    row.fields[field] = [...(row.fields[field] ?? []), ...filed(row, field, [{ url: `https://files.example.test/up/${sent.filename}`, filename: sent.filename }])]
    return answer({ id, fields: row.fields })
  }
  if (url.host !== 'api.airtable.com') throw new Error(`unexpected request to ${url.host}`)
  if (url.pathname.startsWith('/v0/meta/')) return answer({ error: 'INVALID_PERMISSIONS_OR_MODEL_NOT_FOUND' }, 403)
  const [, , , table, id] = url.pathname.split('/')
  const name = Object.keys(T).find((key) => T[key] === table) ?? table
  asked.push(`${method} ${name}`)
  const rows = tables[table]
  if (!rows) return answer({ error: 'NOT_FOUND' }, 404)
  // (Airtable has fetched whatever file it was handed from the file store, and gives an address of its own for it)
  if (method === 'GET') for (const row of rows) for (const value of Object.values(row.fields)) if (Array.isArray(value)) for (const file of value) if (typeof file?.url === 'string' && file.url.startsWith(STORE)) file.url = `https://files.example.test/${file.id}/${file.filename}`
  if (method === 'GET' && id) {
    const row = rows.find((r) => r.id === id)
    return row ? answer(row) : answer({ error: 'NOT_FOUND' }, 404)
  }
  if (method === 'GET') return answer({ records: rows })
  if (method === 'DELETE') throw new Error('a row was deleted')
  if (method !== 'GET') written.push(`${method} ${name}`)
  const body = JSON.parse(init.body)
  if (airtableSays.refuse && body.records.some((r) => airtableSays.refuse in r.fields)) return answer({ error: 'SERVER_ERROR' }, 500)
  // (any attachment column keeps its files by their ids, and takes one by where it is as a new one: tests/files.mjs)
  const kept = (row, fields) => {
    const now = Object.fromEntries(Object.entries(fields).map(([field, value]) => [field, isFiles(value) ? filed(row, field, value) : value]))
    for (const [field, value] of Object.entries(now)) {
      if (value === null || value === false || value === '') delete row.fields[field]
      else row.fields[field] = value
    }
    return row
  }
  try {
    if (method === 'POST') return answer({ records: body.records.map((r) => kept(rec(table, {}), r.fields)) })
    if (method === 'PATCH') return answer({ records: body.records.map((r) => kept(rows.find((x) => x.id === r.id), r.fields)) })
  } catch (error) {
    if (error.status) return answer({ error: { type: error.message } }, error.status)
    throw error
  }
  throw new Error(`unexpected ${method}`)
}

const M = F.member, P = F.product, D = F.domain, R = F.dataroom
const proved = new Date(now - 30 * 864e5).toISOString()
const oliveRow = rec(T.members, { [M.name]: 'Olive Owner', [M.email]: 'olive@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Ed Editor', [M.email]: 'ed@example.test', [M.role]: ['Team'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Otto Example', [M.email]: 'otto@example.test', [M.role]: ['Owner'] })
rec(T.members, { [M.name]: 'Lee Example', [M.email]: 'lee@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 1'], [M.confirmed]: proved })
rec(T.members, { [M.email]: 'morgan@example.test', [M.displayName]: 'Morgan Member' })
rec(T.members, { [M.name]: 'Bea Blocked', [M.email]: 'bea@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Ivy Invited', [M.email]: 'ivy@example.test', [M.confirmed]: proved })
rec(T.blocked, { [F.blocked.entry]: 'bea@example.test' })

const pic = (name) => ({ id: `att${name.padEnd(14, '0')}`, url: `https://files.example.test/${name}.jpg`, filename: `${name}.jpg`, size: 100, type: 'image/jpeg' })
const chairA = rec(T.products, { [P.name]: 'Workspace, Matte Leather', [P.kind]: 'Chair', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.vipPrice]: 1000, [P.place]: 1 })
const chairB = rec(T.products, { [P.name]: 'Workspace, Sea Green', [P.kind]: 'Chair', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.vipPrice]: 1100, [P.place]: 2 })
const chairC = rec(T.products, { [P.name]: 'Workspace, Old Grey', [P.kind]: 'Chair', [P.status]: 'Hidden', [P.visibleTo]: ['Everyone'], [P.place]: 3 })
const art = rec(T.products, { [P.name]: 'America Must Win', [P.kind]: 'Art', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.vipPrice]: 340, [P.description]: 'A print.', [P.size]: '11 × 17 in', [P.place]: 4, [P.picture]: [pic('front'), pic('back'), pic('side')] })
const art2 = rec(T.products, { [P.name]: 'Shrug Flag', [P.kind]: 'Art', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.vipPrice]: 90, [P.place]: 5, [P.picture]: [pic('flag')] })
const book = rec(T.products, { [P.name]: 'Shrug Book', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.vipPrice]: 40, [P.place]: 6, [P.picture]: [pic('cover')] })
const pdf = (name) => ({ id: `att${name.padEnd(14, '0')}`, url: `https://files.example.test/${name}.pdf`, filename: `${name}.pdf`, size: 5000, type: 'application/pdf' })
const letter = rec(T.products, { [P.name]: 'Update 1', [P.kind]: 'Document', [P.status]: 'Available', [P.group]: 'Funds', [P.place]: 1, [P.visibleTo]: ['Shrug I'], [P.file]: [pdf('letter')] })
const ramp = rec(T.domains, { [D.domain]: 'ramp.com', [D.role]: 'Investor', [D.active]: true })
const pat = rec(T.domains, { [D.domain]: 'pat@gmail.com', [D.role]: 'Founder', [D.active]: true })
const ivy = rec(T.dataroom, { [R.email]: 'ivy@example.test', [R.name]: 'Ivy Invited', [R.access]: 'Invited', [R.invited]: proved, [R.invitedBy]: 'Olive', [R.folder]: 'For Ivy', [R.files]: [pdf('deck')] })
const rex = rec(T.dataroom, { [R.email]: 'rex@example.test', [R.access]: 'Requested', [R.requested]: proved })

// ---- Asking
let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`)
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const cookieOf = (email) => sessionCookie(email, 'inbox').split(';')[0]
const WHO = { olive: cookieOf('olive@example.test'), ed: cookieOf('ed@example.test'), otto: cookieOf('otto@example.test'), lp: cookieOf('lee@example.test'), member: cookieOf('morgan@example.test'), blocked: cookieOf('bea@example.test'), ivy: cookieOf('ivy@example.test'), gone: cookieOf('nobody@example.test'), forged: 'shrug_session=bm90LWEtc2Vzc2lvbg.forged' }
const NOBODY_ELSE = [null, 'forged', 'gone', 'member', 'lp', 'otto', 'blocked', 'ivy']
async function ask(name, who, body, query = '') {
  const said = []
  const loud = console.error
  console.error = (...words) => said.push(words.map(String).join(' '))
  asked.length = 0
  try {
    const request = new Request(`https://store.test/api/${name}${query}`, { method: body ? 'POST' : 'GET', headers: { ...(who ? { cookie: WHO[who] } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })
    const res = await (body ? door[name].POST(request) : door[name].GET(request))
    const text = await res.text()
    return { status: res.status, text, body: JSON.parse(text), asked: [...asked], said }
  } finally {
    console.error = loud
  }
}
const back = (who, ...ids) => ask('history', who, { op: 'back', ids })
const writes = (got) => got.asked.filter((one) => !one.startsWith('GET'))
const kept = (noted) => db.changes.find((one) => `n${one.id}` === noted?.id)
/** A whole address, anywhere in some words: one that is hidden (j•••••@example.com) is not one. */
const ADDRESS = /[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9-]+\./
const BY = { olive: 'Olive Owner', ed: 'Ed Editor' }
/** A line as it should be: in the answer (`noted`), with what it says, in whose pane, by whom, and that it can be
 * put back (or not); kept under its name, with what it wrote over; told nothing of that; and saying no address. */
function lined(got, who, key, app, what, can = true) {
  const line = got.body.noted
  const row = kept(line)
  return !!line && !!row && line.app === app && (what instanceof RegExp ? what.test(line.what) : line.what === what) && line.by === BY[who] && (can ? line.back === true : !('back' in line)) && row.key === key && row.saved_by === BY[who] && row.became.app === app && row.became.what === line.what && !!row.became.undo === can && !/undo/.test(got.text) && !ADDRESS.test(line.what)
}
const show = (got) => JSON.stringify([got.status, got.body.noted, kept(got.body.noted)?.became, got.body.error])
const fieldsOf = (row) => JSON.parse(JSON.stringify(row.fields))
/** A row's columns, but for what Removed files holds (which putting back adds to, and which nothing shows). */
const shown = (row, also = []) => JSON.stringify(Object.fromEntries(Object.entries(row.fields).filter(([key]) => key !== P.removed && key !== R.removed && !also.includes(key)).map(([key, value]) => [key, Array.isArray(value) && value[0]?.filename ? value.map((file) => file.filename) : value])))
const names = (files) => (files ?? []).map((file) => file.filename).join()
const NOTED = N.NOTED, ROWS = N.NOTED_ROWS

// ---- Who is answered
{
  const refusals = []
  for (const who of NOBODY_ELSE) refusals.push(await ask('history', who), await back(who, 'n1'))
  check('History’s door answers the team and nobody else: a visitor, a forged or stale session, a member, an LP, an Owner who is not of the team, someone blocked, someone of the dataroom; each is told the same, which says nothing', refusals.every((r) => r.status === 403 && r.text === '{"error":"forbidden"}'), JSON.stringify(refusals.map((r) => [r.status, r.text])))
  check('…and nothing is read or written for them', refusals.every((r) => !r.asked.some((one) => !/members|blocked/.test(one))) && db.asked.length === 0, JSON.stringify(refusals.flatMap((r) => r.asked)))
}

// ---- Products (NOTED, the name the locked site reads, in the store's own pane)
let got
{
  const was = shown(art)
  got = await ask('products', 'ed', { op: 'update', id: art.id, fields: { description: 'A print, signed.', size: '12 × 18 in' }, was: { description: 'A print.', size: '11 × 17 in' } })
  check('a product changed is a line: Own’s, under the name the locked site reads, by whom, with what it wrote over', got.status === 200 && lined(got, 'ed', NOTED, 'store', '“America Must Win”: Description and Size changed'), show(got))
  check('…what it wrote over is the two columns it wrote, as they were, and no more', same(kept(got.body.noted).became.undo, { table: 'products', rows: [{ id: art.id, fields: { [P.description]: 'A print.', [P.size]: '11 × 17 in' } }] }), JSON.stringify(kept(got.body.noted).became.undo))
  art.fields[P.material] = 'Changed in Airtable since'
  const put = await back('ed', got.body.noted.id)
  check('put back, the two columns are as they were, and nothing else of the row is touched: not a column somebody changed in Airtable since', put.status === 200 && put.body.ok === true && art.fields[P.description] === 'A print.' && art.fields[P.size] === '11 × 17 in' && art.fields[P.material] === 'Changed in Airtable since' && same(writes(put), ['PATCH products']), JSON.stringify([put.text, art.fields]))
  check('…in one write, of those two columns only', (() => { delete art.fields[P.material]; return shown(art) === was })(), shown(art))
  check('…and putting back is itself a line, in the same pane, under who put it back: one that can be put back', lined(put, 'ed', NOTED, 'store', 'Put back: “America Must Win”: Description and Size changed'), show(put))
  const again = await back('ed', put.body.noted.id)
  check('…which, put back in its turn, has the change as it was made', again.status === 200 && art.fields[P.description] === 'A print, signed.' && art.fields[P.size] === '12 × 18 in' && lined(again, 'ed', NOTED, 'store', 'Put back: “America Must Win”: Description and Size changed'), show(again))
  await back('ed', again.body.noted.id)
  check('…and so on, as many times as it is asked', art.fields[P.description] === 'A print.')
}
{
  got = await ask('products', 'olive', { op: 'update', id: book.id, fields: { vipPrice: 45 }, was: { vipPrice: 40 } })
  check('a price an Owner changes is said with what it was and is, and is kept as an Owner’s to put back', got.status === 200 && lined(got, 'olive', NOTED, 'books', /^“Shrug Book”: .+ \$40 → \$45$/) && kept(got.body.noted).became.undo.owner === true, show(got))
  const ed = await back('ed', got.body.noted.id)
  check('…an Editor who asks to put it back is told it is an Owner’s, and nothing is written or noted', ed.status === 403 && ed.body.error === 'owner' && writes(ed).length === 0 && book.fields[P.vipPrice] === 45 && db.changes.at(-1).id === Number(got.body.noted.id.slice(1)), ed.text)
  const olive = await back('olive', got.body.noted.id)
  check('…an Owner puts it back', olive.status === 200 && book.fields[P.vipPrice] === 40 && kept(olive.body.noted).became.undo.owner === true, show(olive))
  check('…and its put-back is an Owner’s to put back in turn', (await back('ed', olive.body.noted.id)).status === 403 && book.fields[P.vipPrice] === 40)
}
{
  got = await ask('products', 'ed', { op: 'hide', id: book.id, was: { status: 'Available' } })
  check('a product hidden: Read’s line, “hidden”, keeping its Status as it was', got.status === 200 && lined(got, 'ed', NOTED, 'books', '“Shrug Book” hidden') && same(kept(got.body.noted).became.undo.rows, [{ id: book.id, fields: { [P.status]: 'Available' } }]), show(got))
  const put = await back('ed', got.body.noted.id)
  check('…put back, it is shown as it was', put.status === 200 && book.fields[P.status] === 'Available', put.text)
  got = await ask('products', 'ed', { op: 'show', id: chairC.id, was: { status: 'Hidden' } })
  check('a product shown: WS’s line, “shown”; put back, hidden again', got.status === 200 && lined(got, 'ed', NOTED, 'workspace', '“Workspace, Old Grey” shown') && (await back('ed', got.body.noted.id)).status === 200 && chairC.fields[P.status] === 'Hidden', show(got))
}
{
  got = await ask('products', 'olive', { op: 'create', kind: 'Book', fields: { name: 'Another Book', status: 'Available', vipPrice: 30 } })
  const made = tables[T.products].at(-1)
  check('a product made and shown at once: “added”, and putting it back hides it, as it would have been', got.status === 200 && lined(got, 'olive', NOTED, 'books', '“Another Book” added') && same(kept(got.body.noted).became.undo, { table: 'products', rows: [{ id: made.id, fields: { [P.status]: 'Hidden' } }] }), show(got))
  const put = await back('ed', got.body.noted.id)
  check('…which any of the team may do: it is hidden, its row kept, and nothing else of it changed', put.status === 200 && made.fields[P.status] === 'Hidden' && made.fields[P.vipPrice] === 30 && tables[T.products].includes(made), put.text)
  got = await ask('products', 'ed', { op: 'create', kind: 'Chair', fields: { name: 'Workspace, Teal' } })
  const teal = tables[T.products].at(-1)
  check('…one made hidden is a line with nothing to put back', got.status === 200 && lined(got, 'ed', NOTED, 'workspace', '“Workspace, Teal” added', false), show(got))
  const none = await back('ed', got.body.noted.id)
  check('…asked to be put back, it is gone, and nothing is written', none.status === 404 && none.body.error === 'gone' && writes(none).length === 0)
  tables[T.products] = tables[T.products].filter((r) => r !== teal && r !== made)
}
{
  const placesOf = () => [chairA, chairB, chairC].map((r) => r.fields[P.place])
  const before = placesOf()
  got = await ask('products', 'ed', { op: 'order', app: 'workspace', ids: [chairC.id, chairA.id, chairB.id] })
  const order1 = got
  check('an app’s products put in another order: “Products re-arranged”, keeping each written row’s place as it was before it was written', got.status === 200 && lined(got, 'ed', NOTED, 'workspace', 'Products re-arranged') && same(kept(got.body.noted).became.undo.rows.map((row) => [row.id, row.fields[P.place]]).sort(), [[chairA.id, 1], [chairB.id, 2], [chairC.id, 3]].sort()), show(got))
  got = await ask('products', 'ed', { op: 'order', app: 'workspace', ids: [chairB.id, chairC.id, chairA.id], fields: { [chairB.id]: { section: 'Secondary' } } })
  const order2 = got
  check('…and again, a chair moved into the other group with it: the same words, a run', got.status === 200 && lined(got, 'ed', NOTED, 'workspace', 'Products re-arranged') && kept(got.body.noted).became.undo.rows.some((row) => row.id === chairB.id && P.section in row.fields && row.fields[P.section] === null), show(got))
  const run = N.runsOf([order2.body.noted, order1.body.noted])
  check('History shows the two as one, which can be put back, with both lines in its run', run.length === 1 && run[0].back === true && same(run[0].run, [order2.body.noted.id, order1.body.noted.id]), JSON.stringify(run))
  // (asked in the other order: the oldest still wins)
  const put = await back('ed', order1.body.noted.id, order2.body.noted.id)
  check('the run put back as one: every place as it was before the first, and the group as it was, whatever order the lines are asked in', put.status === 200 && same(placesOf(), before) && !(P.section in chairB.fields) && same(put.body.rows.sort(), [chairA.id, chairB.id, chairC.id].sort()), JSON.stringify([put.text, placesOf()]))
  check('…as one line', lined(put, 'ed', NOTED, 'workspace', 'Put back: Products re-arranged') && same(kept(put.body.noted).became.undo.rows.find((row) => row.id === chairB.id)?.fields[P.section], 'Secondary'), show(put))
}
{
  // Pictures: one added, put in another order, let go of; the site's photographs taken into Airtable
  const JPEG = Buffer.from('a picture, as it would be sent').toString('base64')
  got = await ask('products', 'ed', { op: 'picture', id: art2.id, file: { name: 'detail.jpg', type: 'image/jpeg', base64: JPEG } })
  check('a picture added: “image added”, keeping Picture as it was, and Use Airtable pictures as it was before the picture ticked it', got.status === 200 && lined(got, 'ed', NOTED, 'store', '“Shrug Flag”: image added') && art2.fields[P.usePictures] === true && same(kept(got.body.noted).became.undo.rows, [{ id: art2.id, fields: { [P.usePictures]: null } }]) && same(kept(got.body.noted).became.undo.files.map((were) => [were.column, were.removed, were.order.map((one) => one.name)]), [[P.picture, P.removed, ['flag.jpg']]]), show(got))
  const put = await back('ed', got.body.noted.id)
  check('put back, Picture is as it was, the picture added moved to Removed files, and Use Airtable pictures unticked', put.status === 200 && names(art2.fields[P.picture]) === 'flag.jpg' && art2.fields[P.picture][0].id === pic('flag').id && names(art2.fields[P.removed]) === 'detail.jpg' && !(P.usePictures in art2.fields) && same(writes(put), ['PATCH products']), JSON.stringify([put.text, art2.fields]))
  const again = await back('ed', put.body.noted.id)
  check('…and that put back in turn brings it out of Removed files again, ticked', again.status === 200 && names(art2.fields[P.picture]) === 'flag.jpg,detail.jpg' && !art2.fields[P.removed]?.length && art2.fields[P.usePictures] === true, JSON.stringify(art2.fields))

  const ids = art.fields[P.picture].map((file) => file.id)
  got = await ask('products', 'ed', { op: 'pictures', id: art.id, keep: [ids[2], ids[0]], was: ids })
  check('a picture let go of, the rest re-arranged: “image removed”, and it is moved to Removed files, not lost', got.status === 200 && lined(got, 'ed', NOTED, 'store', '“America Must Win”: image removed') && names(art.fields[P.picture]) === 'side.jpg,front.jpg' && names(art.fields[P.removed]) === 'back.jpg', show(got))
  const put2 = await back('ed', got.body.noted.id)
  check('put back, it comes out of Removed files and every picture is in its old place: the two kept, by their ids', put2.status === 200 && names(art.fields[P.picture]) === 'front.jpg,back.jpg,side.jpg' && art.fields[P.picture][0].id === ids[0] && art.fields[P.picture][2].id === ids[2] && !art.fields[P.removed]?.length, JSON.stringify(art.fields))
  check('…a picture that came back is a copy, with the size it had', art.fields[P.picture][1].size === 100 && art.fields[P.picture][1].id !== ids[1])

  const red = rec(T.products, { [P.name]: 'Workspace, Scuderia Red', [P.kind]: 'Chair', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.place]: 9, [P.picture]: [pic('older')] })
  const paths = ['/vip/store/pictures/workspace/scuderia-red/gallery/02__5F4A3510.jpg', '/vip/store/pictures/workspace/scuderia-red/gallery/01__5F4A3496.jpg']
  got = await ask('products', 'ed', { op: 'adopt', id: red.id, paths })
  check('the site’s photographs taken into Airtable: “images changed”; what Picture had goes to Removed files', got.status === 200 && lined(got, 'ed', NOTED, 'workspace', '“Workspace, Scuderia Red”: images changed') && names(red.fields[P.picture]) === '02__5F4A3510.jpg,01__5F4A3496.jpg' && names(red.fields[P.removed]) === 'older.jpg' && red.fields[P.usePictures] === true, show(got))
  const put3 = await back('ed', got.body.noted.id)
  check('put back, Picture has what it had, the photographs are in Removed files, and the site shows its own again', put3.status === 200 && names(red.fields[P.picture]) === 'older.jpg' && names(red.fields[P.removed]) === '02__5F4A3510.jpg,01__5F4A3496.jpg' && !(P.usePictures in red.fields), JSON.stringify(red.fields))
  tables[T.products] = tables[T.products].filter((r) => r !== red)
}

// ---- Updates' documents (NOTED_ROWS, in Updates' pane)
{
  got = await ask('documents', 'ed', { op: 'update', id: letter.id, name: 'Update One', visibleTo: ['Shrug I', 'Shrug II'] })
  check('a document changed: Updates’ line, apart from the products’ lines, saying what of it changed', got.status === 200 && lined(got, 'ed', ROWS, 'updates', '“Update One”: Name and Shown to changed') && same(kept(got.body.noted).became.undo, { table: 'products', rows: [{ id: letter.id, fields: { [P.name]: 'Update 1', [P.visibleTo]: ['Shrug I'] } }] }), show(got))
  got = await ask('documents', 'ed', { op: 'update', id: letter.id, group: 'SPVs' })
  check('…one thing changed, said with what it was and is', got.status === 200 && lined(got, 'ed', ROWS, 'updates', '“Update One”: Filed under Funds → SPVs'), show(got))
  const was = got
  got = await ask('documents', 'ed', { op: 'update', id: letter.id, group: 'SPVs', name: 'Update One' })
  check('…and a change to what is already so writes nothing and is no line', got.status === 200 && !('noted' in got.body) && writes(got).length === 0, show(got))
  const put = await back('ed', was.body.noted.id)
  check('put back, it is filed where it was, and its new name stays', put.status === 200 && letter.fields[P.group] === 'Funds' && letter.fields[P.name] === 'Update One', JSON.stringify(letter.fields))
  got = await ask('documents', 'ed', { op: 'hide', id: letter.id })
  check('a document hidden, and put back: shown', got.status === 200 && lined(got, 'ed', ROWS, 'updates', '“Update One” hidden') && (await back('ed', got.body.noted.id)).status === 200 && letter.fields[P.status] === 'Available', show(got))
  got = await ask('documents', 'ed', { op: 'show', id: letter.id })
  check('…shown when it is shown already is nothing, and no line', got.status === 200 && !('noted' in got.body))
  console.log('    (waiting for Airtable to fetch a PDF, as Updates does: a moment, twice)')
  got = await ask('documents', 'ed', { op: 'file', id: letter.id, url: `${STORE}/documents/newer-abc123.pdf`, filename: 'Newer.pdf' })
  check('another PDF in its place: “PDF replaced”, and the one it had moved to Removed files', got.status === 200 && lined(got, 'ed', ROWS, 'updates', '“Update One”: PDF replaced') && names(letter.fields[P.file]) === 'Newer.pdf' && names(letter.fields[P.removed]) === 'letter.pdf', show(got))
  const put2 = await back('ed', got.body.noted.id)
  check('put back, the PDF it had is its file again, out of Removed files, and the newer one is kept there', put2.status === 200 && names(letter.fields[P.file]) === 'letter.pdf' && letter.fields[P.file][0].size === 5000 && names(letter.fields[P.removed]) === 'Newer.pdf', JSON.stringify(letter.fields))
  got = await ask('documents', 'olive', { op: 'create', url: `${STORE}/documents/q4-def456.pdf`, filename: 'Shrug-II_Q4 update.pdf' })
  const q4 = tables[T.products].at(-1)
  check('a document added: “added”; put back, hidden, and kept', got.status === 200 && lined(got, 'olive', ROWS, 'updates', '“Shrug II Q4 update” added') && (await back('ed', got.body.noted.id)).status === 200 && q4.fields[P.status] === 'Hidden' && tables[T.products].includes(q4), show(got))
}

// ---- The whitelist (NOTED_ROWS, in .VIP's pane: an Owner's, to change and to put back)
{
  got = await ask('domains', 'olive', { op: 'add', domain: 'figma.com', role: 'Founder' })
  const figma = tables[T.domains].at(-1)
  check('a domain added: .VIP’s line, by the Owner who added it, to be put back by an Owner', got.status === 200 && lined(got, 'olive', ROWS, 'myvip', '“figma.com” added') && same(kept(got.body.noted).became.undo, { table: 'domains', rows: [{ id: figma.id, fields: { [D.active]: false } }], owner: true }), show(got))
  const ed = await back('ed', got.body.noted.id)
  check('…an Editor may not put it back', ed.status === 403 && ed.body.error === 'owner' && figma.fields[D.active] === true && writes(ed).length === 0)
  check('…an Owner does: it is switched off, and stays', (await back('olive', got.body.noted.id)).status === 200 && !(D.active in figma.fields) && tables[T.domains].includes(figma))
  got = await ask('domains', 'olive', { op: 'update', id: ramp.id, active: false })
  check('a domain switched off: “switched off”; put back, on', got.status === 200 && lined(got, 'olive', ROWS, 'myvip', '“ramp.com” switched off') && (await back('olive', got.body.noted.id)).status === 200 && ramp.fields[D.active] === true, show(got))
  got = await ask('domains', 'olive', { op: 'update', id: ramp.id, role: 'Founder' })
  check('its Role changed, said with what it was and is', got.status === 200 && lined(got, 'olive', ROWS, 'myvip', '“ramp.com”: Role Investor → Founder'), show(got))
  got = await ask('domains', 'olive', { op: 'update', id: pat.id, domain: 'Pat@Proton.me', note: 'Angel' })
  check('one address changed: said hidden, never whole', got.status === 200 && lined(got, 'olive', ROWS, 'myvip', '“p•••••@proton.me”: Domain and Note changed') && !/pat@/i.test(JSON.stringify(got.body.noted)), show(got))
  check('…what it wrote over keeps the address it had, being the very thing changed, on the server alone', same(kept(got.body.noted).became.undo.rows[0].fields, { [D.domain]: 'pat@gmail.com', [D.note]: null }), JSON.stringify(kept(got.body.noted).became.undo))
  const put = await back('olive', got.body.noted.id)
  check('…put back, the row lists the address it did, with no note; and the put-back does not say it either', put.status === 200 && pat.fields[D.domain] === 'pat@gmail.com' && !(D.note in pat.fields) && !/pat@/i.test(put.text) && !ADDRESS.test(put.body.noted.what), JSON.stringify([put.text, pat.fields]))
}

// ---- The dataroom's people (NOTED_ROWS, under Dataroom Access)
{
  got = await ask('dataroom', 'ed', { op: 'save', email: 'Friend@Example.test', name: 'A Friend', folder: 'For you' })
  const friend = tables[T.dataroom].at(-1)
  check('a person added: the dataroom’s line, by their name; put back, they are switched Off and stay on the list', got.status === 200 && lined(got, 'ed', ROWS, 'dataroom', '“A Friend” added') && same(kept(got.body.noted).became.undo, { table: 'dataroom', rows: [{ id: friend.id, fields: { [R.access]: 'Off' } }] }) && (await back('ed', got.body.noted.id)).status === 200 && friend.fields[R.access] === 'Off' && friend.fields[R.name] === 'A Friend', show(got))
  got = await ask('dataroom', 'ed', { op: 'save', email: 'quiet@example.test' })
  check('…one added with no name is named by their address, hidden', got.status === 200 && lined(got, 'ed', ROWS, 'dataroom', '“q•••••@example.test” added'), show(got))
  got = await ask('dataroom', 'olive', { op: 'save', id: ivy.id, access: 'Off' })
  check('access switched off: “access switched off”', got.status === 200 && lined(got, 'olive', ROWS, 'dataroom', '“Ivy Invited”: access switched off'), show(got))
  const off = got
  got = await ask('dataroom', 'olive', { op: 'save', id: ivy.id, access: 'Invited' })
  check('…and on again: “access switched on”, keeping when they were invited before, and not by whom (that can be an address, and none is kept that did not itself change)', got.status === 200 && lined(got, 'olive', ROWS, 'dataroom', '“Ivy Invited”: access switched on') && same(kept(got.body.noted).became.undo.rows[0].fields, { [R.access]: 'Off', [R.invited]: proved }), show(got))
  const put = await back('ed', off.body.noted.id)
  check('the switching off put back: they are invited, as they were', put.status === 200 && ivy.fields[R.access] === 'Invited', JSON.stringify(ivy.fields))
  got = await ask('dataroom', 'ed', { op: 'save', id: ivy.id, email: 'ivy.new@example.test', name: 'Ivy New' })
  check('their address and name changed: said by what changed, no address whole', got.status === 200 && lined(got, 'ed', ROWS, 'dataroom', '“Ivy New”: Name and Email changed') && !/ivy\.new@|ivy@/.test(got.body.noted.what), show(got))
  check('…put back, both as they were', (await back('ed', got.body.noted.id)).status === 200 && ivy.fields[R.email] === 'ivy@example.test' && ivy.fields[R.name] === 'Ivy Invited')
  console.log('    (waiting for Airtable to fetch a PDF, as the dataroom does: a moment)')
  got = await ask('dataroom', 'ed', { op: 'file', id: ivy.id, url: `${STORE}/documents/terms-abc123.pdf`, filename: 'Terms.pdf' })
  check('a PDF added to their folder: “added”, by its name', got.status === 200 && lined(got, 'ed', ROWS, 'dataroom', '“Ivy Invited”: “Terms.pdf” added') && names(ivy.fields[R.files]) === 'deck.pdf,Terms.pdf', show(got))
  const added = got
  got = await ask('dataroom', 'ed', { op: 'unfile', id: ivy.id, file: ivy.fields[R.files][0].id })
  check('one taken out: “removed”, and moved to Removed files', got.status === 200 && lined(got, 'ed', ROWS, 'dataroom', '“Ivy Invited”: “deck.pdf” removed') && names(ivy.fields[R.files]) === 'Terms.pdf' && names(ivy.fields[R.removed]) === 'deck.pdf', show(got))
  check('…put back, it comes out of Removed files, in its old place', (await back('ed', got.body.noted.id)).status === 200 && names(ivy.fields[R.files]) === 'deck.pdf,Terms.pdf' && !ivy.fields[R.removed]?.length, JSON.stringify(ivy.fields))
  check('the PDF added, put back: it is taken out of the folder, and kept in Removed files', (await back('ed', added.body.noted.id)).status === 200 && names(ivy.fields[R.files]) === 'deck.pdf' && names(ivy.fields[R.removed]) === 'Terms.pdf', JSON.stringify(ivy.fields))
  got = await ask('dataroom', 'olive', { op: 'invite', id: rex.id })
  check('someone invited from Settings: “invited”, by their address hidden; put back, they have asked again, and were never invited (“Invited by” is left as it is)', got.status === 200 && lined(got, 'olive', ROWS, 'dataroom', '“r•••••@example.test” invited') && (await back('ed', got.body.noted.id)).status === 200 && rex.fields[R.access] === 'Requested' && !(R.invited in rex.fields), show(got))
}

// ---- What cannot be put back
{
  const count = db.changes.length
  const oneLine = db.changes.filter((one) => one.key === NOTED && one.became.undo).at(-1)
  const docLine = db.changes.filter((one) => one.key === ROWS && one.became.app === 'updates' && one.became.undo).at(-1)
  const domLine = db.changes.filter((one) => one.key === ROWS && one.became.app === 'myvip' && one.became.undo).at(-1)
  got = await back('olive', `n${oneLine.id}`, `n${docLine.id}`)
  check('lines of different panes, or kept under different names, are not put back as one', got.status === 400 && writes(got).length === 0)
  got = await back('olive', `n${domLine.id}`, `n${docLine.id}`)
  check('…nor lines of different tables', got.status === 400 && writes(got).length === 0)
  const NOT = [[], ['n'], ['1'], [7], ['n1', 'n1'], Array.from({ length: 61 }, (_, n) => `n${n + 1}`), 'n1']
  const nots = []
  for (const ids of NOT) nots.push(await ask('history', 'olive', { op: 'back', ids }))
  nots.push(await ask('history', 'olive', { op: 'forward', ids: [`n${oneLine.id}`] }))
  check('what is not a list of lines, once each, sixty at most, or not “back”, is refused', nots.every((r) => r.status === 400 && writes(r).length === 0), JSON.stringify(nots.map((r) => r.status)))
  got = await back('olive', 'n999999')
  check('a line there is not is gone', got.status === 404 && got.body.error === 'gone')
  const settingsLine = db.changes.find((one) => !one.key.startsWith('noted:'))
  check('…and a save of Settings’ own is not one of these', !settingsLine || (await back('olive', `n${settingsLine.id}`)).status === 404)
  // A row taken out of Airtable by hand since
  const temp = rec(T.products, { [P.name]: 'A Passing Print', [P.kind]: 'Art', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.place]: 50 })
  got = await ask('products', 'ed', { op: 'hide', id: temp.id, was: { status: 'Available' } })
  const goneLine = got.body.noted.id
  got = await ask('products', 'ed', { op: 'update', id: art.id, fields: { description: 'Passing.' }, was: { description: 'A print.' } })
  tables[T.products] = tables[T.products].filter((r) => r !== temp)
  const before = db.changes.length
  got = await back('ed', goneLine)
  check('a line whose row has gone from Airtable is gone, and nothing is written or noted', got.status === 404 && got.body.error === 'gone' && writes(got).length === 0 && db.changes.length === before, got.text)
  // Lines kept in the database by some other hand, which say they wrote what no door writes
  const forged = async (undo, app = 'myvip') => {
    const [{ id }] = await db.ask(content.ASKS.note, [ROWS, 'Olive Owner', oliveRow.id, JSON.stringify({ app, what: '“ramp.com” switched off', undo })])
    return `n${id}`
  }
  const tampered = [
    await forged({ table: 'domains', rows: [{ id: ramp.id, fields: { fldNotADoorsColumn1: 'x' } }], owner: true }),
    await forged({ table: 'domains', rows: [{ id: ramp.id, fields: { [D.active]: false, [M.role]: ['Team', 'Owner'] } }], owner: true }),
    await forged({ table: 'products', rows: [{ id: art.id, fields: { [P.kind]: 'Document' } }] }, 'store'),
    await forged({ table: 'products', files: [{ row: art.id, column: P.picture, removed: R.removed, order: [], moved: {} }] }, 'store'),
    await forged({ table: 'dataroom', files: [{ row: ivy.id, column: R.files, removed: R.files, order: [], moved: {} }] }, 'dataroom'),
    await forged({ table: 'dataroom', rows: [{ id: 'not-a-row', fields: { [R.name]: 'x' } }] }, 'dataroom'),
  ]
  const refused = []
  for (const id of tampered) refused.push(await back('olive', id))
  check('a line that says it wrote a column no door writes (a product’s kind, someone’s Role, a column that is not one), or files to anywhere but Removed files, is refused whole, and nothing is written', refused.every((r) => r.status === 400 && writes(r).length === 0) && ramp.fields[D.active] === true && art.fields[P.kind] === 'Art', JSON.stringify(refused.map((r) => [r.status, r.text])))
  const whitelisted = await forged({ table: 'domains', rows: [{ id: ramp.id, fields: { [D.active]: false } }] })
  check('…and a line of the whitelist is an Owner’s to put back, whatever it says of itself', (await back('ed', whitelisted)).status === 403 && ramp.fields[D.active] === true)
  const priced = await forged({ table: 'products', rows: [{ id: art.id, fields: { [P.vipPrice]: 1 } }] }, 'store')
  check('…as is a product’s price', (await back('ed', priced)).status === 403 && art.fields[P.vipPrice] === 340)
  check('none of that was noted', db.changes.length === before + tampered.length + 2, `${db.changes.length} ${before}`)
  void count
}

// ---- Where Airtable stops partway
{
  got = await ask('products', 'ed', { op: 'update', id: art.id, fields: { size: '20 × 30 in' }, was: { size: '11 × 17 in' } })
  const sized = got.body.noted.id
  const ids = art2.fields[P.picture].map((file) => file.id)
  got = await ask('products', 'ed', { op: 'pictures', id: art2.id, keep: [ids[1], ids[0]], was: ids })
  const turned = got.body.noted.id
  airtableSays.refuse = P.picture
  got = await back('ed', sized, turned)
  airtableSays.refuse = null
  const line = kept(got.body.noted)
  check('two lines of a pane put back as one, where Airtable takes the first row and refuses the second: the team is told it did not all go', got.status === 503 && got.body.error === 'server' && art.fields[P.size] === '11 × 17 in' && names(art2.fields[P.picture]) === 'detail.jpg,flag.jpg', JSON.stringify([got.text, art2.fields[P.picture]]))
  check('…and what was written is a line of its own, which can be put back: of that row alone', !!line && line.became.what === 'Put back: “Shrug Flag”: images re-arranged' && same(line.became.undo.rows, [{ id: art.id, fields: { [P.size]: '20 × 30 in' } }]) && !line.became.undo.files.length && got.body.noted.back === true, JSON.stringify(line?.became))
}

// ---- History, past its newest
{
  const lines = db.changes.filter((one) => one.key.startsWith('noted:'))
  const settings = await ask('settings', 'ed')
  const notes = settings.body.notes
  check('Settings’ History is told every line, the newest first, and whether each can be put back: never what it wrote over', settings.status === 200 && notes.length === lines.length && notes[0].id === `n${lines.at(-1).id}` && notes.some((one) => one.back === true) && notes.some((one) => !('back' in one)) && !/undo|fld[A-Za-z0-9]{14}/.test(settings.text), JSON.stringify(notes.slice(0, 2)))
  check('…and no line says an address whole', !notes.some((one) => ADDRESS.test(one.what)) && !lines.some((one) => ADDRESS.test(one.became.what)), JSON.stringify(notes.map((one) => one.what).filter((what) => ADDRESS.test(what))))
  // (a hundred and twenty more, so that there are pages)
  for (let n = 0; n < 120; n++) await content.note(ROWS, { app: 'dataroom', what: `“Line ${n}” added` }, { by: 'Ed Editor', member: 'recEd' })
  const all = db.changes.filter((one) => one.key.startsWith('noted:')).sort((a, b) => b.id - a.id)
  const from = all[9]
  got = await ask('history', 'ed', undefined, `?noted=${from.id}`)
  check('GET ?noted=<n>: the hundred lines that came before it, the newest first, and that there may be more', got.status === 200 && got.body.notes.length === 100 && got.body.notes[0].id === `n${all[10].id}` && got.body.more.noted === true && got.body.notes.every((one, at) => at === 0 || Number(one.id.slice(1)) < Number(got.body.notes[at - 1].id.slice(1))) && !/undo/.test(got.text), JSON.stringify([got.status, got.body.more, got.body.notes?.[0]]))
  const next = await ask('history', 'ed', undefined, `?noted=${got.body.notes.at(-1).id.slice(1)}`)
  check('…and the page before that, to the first line there is, and no more', next.status === 200 && next.body.notes.length === all.length - 110 && next.body.more.noted === false && next.body.notes.at(-1).id === `n${all.at(-1).id}`, JSON.stringify([next.body.notes?.length, all.length, next.body.more]))
  check('…each as History is told one: whether it can be put back, never what it wrote over', [...got.body.notes, ...next.body.notes].some((one) => one.back === true) && !/undo/.test(next.text))
  got = await ask('history', 'ed', undefined, '?noted=abc&apps=x')
  check('…what is not a number asks for nothing', got.status === 200 && same(got.body.notes, []) && same(got.body.more, { apps: false, items: false, noted: false }), got.text)
}

// ---- The dataroom's deployment: History's door is reached by the team, and nobody else
{
  process.env.DATAROOM = '1'
  const at = (who) => new Request('https://dataroom.test/api/history', { headers: who ? { cookie: WHO[who] } : {} })
  const team = await mayAsk(at('ed'), 'history')
  const invited = await mayAsk(at('ivy'), 'history')
  const nobody = (await Promise.all([null, 'forged', 'member', 'gone', 'blocked'].map((who) => mayAsk(at(who), 'history')))).some(Boolean)
  const refused = await ask('history', 'ivy')
  check('on the dataroom’s deployment, one of the team reaches History; someone of the dataroom is let through to the door and refused by it; nobody else reaches it at all', team && invited && !nobody && refused.status === 403, JSON.stringify([team, invited, nobody, refused.status]))
  delete process.env.DATAROOM
}

check('no row was deleted, start to end, and Airtable was written to only by PATCH and POST', written.length > 0 && written.every((one) => /^(PATCH|POST) /.test(one)))
console.log(failed ? `\n${failed} failed` : '\nall passed')
rmSync(out, { recursive: true, force: true })
fileStore.close()
process.exit(failed ? 1 : 0)
