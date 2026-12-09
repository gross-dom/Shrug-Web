// Updates' documents from Settings (api/documents.ts; what a document and a role are, shared/documents.ts; who
// is shown one, shared/rules.ts), checked by themselves: the door is run as Vercel would run it, with a stand-in
// where Airtable is and another where the file store's own API is. Held here: reading and every change are the
// team's and nobody else's, each refused alike; the list is every document of Updates, hidden ones too, in
// Updates' order, and no book of the Library; the roles are Airtable's own where the token may read them and
// the list as built where it may not; a PDF added is a row named after its file, first, under Funds, ticked for
// nobody, and the file store's copy is deleted once Airtable has its own (and left where it has not); only an
// address in this store's documents/ folder is taken; who is shown a document can be a role, a name the row had
// already, or everybody, and nothing else; hiding is Status Hidden, and no row is ever deleted; and, by the
// rule, a document ticked for a role is its holder's and nobody else's.
//   node tests/documents.mjs
import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { filed, isFiles } from './files.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-documents-'))
// (the file store's package reaches for Node's own modules by `require`, which a bundle in ESM is given here)
await build({ entryPoints: ['api/documents.ts', 'api/_lib/session.ts', 'api/_lib/airtable.ts', 'api/_lib/members.ts', 'shared/documents.ts', 'shared/rules.ts'].map((from) => resolve(here, '..', from)), outdir: out, outbase: resolve(here, '..'), bundle: true, splitting: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' }, banner: { js: "import { createRequire as madeRequire } from 'node:module'; const require = madeRequire(import.meta.url);" } })
const made = (name) => import(pathToFileURL(join(out, `${name}.mjs`)).href)
/** What the stand-ins are told to do: whether the token may read the base's columns, whether Airtable fetches a
 * file it is handed (it does, by the time the row is next read), and what the file store holds. */
const says = { schema: true, fetches: true, blobs: [] }
const deleted = []
// (the file store's package sends with a fetch of its own, which a stand-in for the global one does not catch:
// its API is stood in for by a server on this machine, which the package is pointed at)
const fileStore = createServer((req, res) => {
  let sent = ''
  req.on('data', (part) => (sent += part))
  req.on('end', () => {
    const url = new URL(req.url, 'http://file-store.test')
    res.setHeader('content-type', 'application/json')
    if (req.method === 'POST' && url.pathname === '/delete') {
      const { urls } = JSON.parse(sent)
      deleted.push(...urls)
      says.blobs = says.blobs.filter((blob) => !urls.includes(blob.url))
      return res.end('{}')
    }
    if (req.method === 'GET') return res.end(JSON.stringify({ blobs: says.blobs.filter((blob) => blob.pathname.startsWith(url.searchParams.get('prefix') ?? '')), hasMore: false }))
    res.statusCode = 400
    res.end(JSON.stringify({ error: { code: 'bad_request', message: 'not stood in for' } }))
  })
})
await new Promise((done) => fileStore.listen(0, '127.0.0.1', done))
const BLOB_API = `http://127.0.0.1:${fileStore.address().port}`
Object.assign(process.env, { AIRTABLE_TOKEN: 'test', SESSION_SECRET: 'a-test-secret', TZ: 'UTC', BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_teststore0001_notarealsecret', VERCEL_BLOB_API_URL: BLOB_API })
process.env.AIRTABLE_KEEP_SECONDS = '0'
const api = await made('api/documents')
const { sessionCookie } = await made('api/_lib/session')
const { T, F } = await made('api/_lib/airtable')
const D = await made('shared/documents')
const R = await made('shared/rules')
const { memberOf } = await made('api/_lib/members')

// ---- The stand-ins
const now = Date.now()
const tables = Object.fromEntries(Object.values(T).map((id) => [id, []]))
let rowsMade = 0
const rec = (table, fields, age = 90 * 864e5) => {
  const row = { id: `rec${String(++rowsMade).padStart(14, '0')}`, createdTime: new Date(now - age).toISOString(), fields: { ...fields } }
  tables[table].push(row)
  return row
}
const answer = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const STORE = 'https://teststore0001.public.blob.vercel-storage.com'
const asked = []
let files = 0
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  const method = init.method ?? 'GET'
  if (url.host !== 'api.airtable.com') throw new Error(`unexpected request to ${url.host}`)
  if (url.pathname.startsWith('/v0/meta/')) {
    asked.push('GET schema')
    return says.schema ? answer({ tables: [{ id: T.members, fields: [{ id: F.member.sees, options: { choices: IN_AIRTABLE.map((name) => ({ name })) } }] }] }) : answer({ error: 'INVALID_PERMISSIONS_OR_MODEL_NOT_FOUND' }, 403)
  }
  const [, , , table, id] = url.pathname.split('/')
  const name = Object.keys(T).find((key) => T[key] === table) ?? table
  asked.push(`${method} ${name}`)
  const rows = tables[table]
  if (!rows) return answer({ error: 'NOT_FOUND' }, 404)
  if (method === 'GET' && id) {
    const row = rows.find((r) => r.id === id)
    // (Airtable has fetched the file it was handed, and gives an address of its own for it)
    if (row && says.fetches) for (const file of row.fields[F.product.file] ?? []) if (file.url.startsWith(STORE)) file.url = `https://files.example.test/${++files}/${file.filename}`
    return row ? answer(row) : answer({ error: 'NOT_FOUND' }, 404)
  }
  if (method === 'GET') return answer({ records: rows })
  if (method === 'DELETE') throw new Error('a row was deleted')
  const body = JSON.parse(init.body)
  // (any attachment column keeps its files by their ids, and takes one by where it is as a new one: tests/files.mjs)
  const kept = (row, fields) => {
    const now = Object.fromEntries(Object.entries(fields).map(([field, value]) => [field, isFiles(value) ? filed(row, field, value) : value]))
    for (const [field, value] of Object.entries(now)) {
      if (value === null) delete row.fields[field]
      else row.fields[field] = value
    }
    return row
  }
  try {
    if (method === 'POST') return answer({ records: body.records.map((r) => kept(rec(table, {}, 0), r.fields)) })
    if (method === 'PATCH') return answer({ records: body.records.map((r) => kept(rows.find((x) => x.id === r.id), r.fields)) })
  } catch (error) {
    if (error.status) return answer({ error: { type: error.message } }, error.status)
    throw error
  }
  throw new Error(`unexpected ${method}`)
}
const M = F.member
const P = F.product
// (Members → Roles as Airtable has it: the fourth fund under both of the names Dom's list gave it, and a role added there)
const IN_AIRTABLE = ['Admin', 'Key People', 'Shrug I', 'Shrug II', 'Shrug III', 'Shrug IIII', 'LP Updates', 'Shrug IV', 'SPVs', 'Shrug Family', 'Non Shrug', 'Advisors']
const proved = new Date(now - 30 * 864e5).toISOString()
rec(T.members, { [M.name]: 'Olive Owner', [M.email]: 'olive@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Ed Editor', [M.email]: 'ed@example.test', [M.role]: ['Team'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Otto Example', [M.email]: 'otto@example.test', [M.role]: ['Owner'] })
rec(T.members, { [M.name]: 'Lee Example', [M.email]: 'lee@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 1'], [M.sees]: ['Shrug I'], [M.confirmed]: proved })
rec(T.members, { [M.email]: 'morgan@example.test', [M.displayName]: 'Morgan Member' })
rec(T.members, { [M.name]: 'Bea Blocked', [M.email]: 'bea@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.blocked, { [F.blocked.entry]: 'bea@example.test' })
const pdf = (name) => [{ id: `att${name}`, url: `https://files.example.test/had/${name}.pdf`, filename: `${name}.pdf`, type: 'application/pdf' }]
const two = rec(T.products, { [P.name]: 'Update 2', [P.kind]: 'Document', [P.status]: 'Available', [P.group]: 'Funds', [P.place]: 2, [P.visibleTo]: ['Shrug 2 LPs'], [P.file]: pdf('two'), [P.listed]: true })
const one = rec(T.products, { [P.name]: 'Update 1', [P.kind]: 'Document', [P.status]: 'Available', [P.group]: 'Funds', [P.place]: 1, [P.visibleTo]: ['Shrug 1 LPs'], [P.file]: pdf('one'), [P.listed]: true })
const spv = rec(T.products, { [P.name]: 'An SPV letter', [P.kind]: 'Document', [P.status]: 'Hidden', [P.group]: 'SPVs', [P.place]: 3, [P.visibleTo]: ['Public'] })
const book = rec(T.products, { [P.name]: 'In Their Words', [P.kind]: 'Document', [P.status]: 'Available', [P.group]: 'Library', [P.place]: 0, [P.visibleTo]: ['Everyone'], [P.file]: pdf('book') })
const chair = rec(T.products, { [P.name]: 'Workspace, Matte Leather', [P.kind]: 'Chair', [P.status]: 'Available', [P.place]: 0, [P.visibleTo]: ['Everyone'] })

// ---- Asking
let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`)
}
const cookieOf = (email) => sessionCookie(email, 'text').split(';')[0]
const WHO = { olive: cookieOf('olive@example.test'), ed: cookieOf('ed@example.test'), otto: cookieOf('otto@example.test'), lp: cookieOf('lee@example.test'), member: cookieOf('morgan@example.test'), blocked: cookieOf('bea@example.test'), gone: cookieOf('nobody@example.test'), forged: 'shrug_session=bm90LWEtc2Vzc2lvbg.forged' }
const NOBODY_ELSE = [null, 'forged', 'gone', 'member', 'lp', 'otto', 'blocked']
async function ask(who, body) {
  const said = []
  const loud = console.error
  console.error = (...words) => said.push(words.map(String).join(' '))
  try {
    const request = new Request('https://store.test/api/documents', { method: body ? 'POST' : 'GET', headers: { ...(who ? { cookie: WHO[who] } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })
    const res = await (body ? api.POST(request) : api.GET(request))
    const text = await res.text()
    return { status: res.status, text, body: JSON.parse(text), said }
  } finally {
    console.error = loud
  }
}
const before = () => JSON.stringify(tables[T.products])
const names = (answered) => answered.body.documents.map((doc) => `${doc.name}${doc.hidden ? ' (hidden)' : ''}`).join(' | ')

// ---- What a document and a role are
check('the roles as built are the ones Dom listed, by his names, the fourth fund once (“Shrug IIII and IV is one fund. It’s called Shrug IV”)', D.DOC_ROLES.join(' | ') === 'Admin | Key People | Shrug I | Shrug II | Shrug III | Shrug IV | LP Updates | SPVs | Shrug Family | Non Shrug')
check('the name it no longer goes by is read as the role it is, once', D.roleNow('Shrug IIII') === 'Shrug IV' && D.roleNow('Shrug III') === 'Shrug III' && D.rolesNow(['Shrug IIII', 'Admin', 'Shrug IV']).join() === 'Shrug IV,Admin' && JSON.stringify(D.docVisibleIn(['Shrug IIII', 'Shrug IV'])) === '["Shrug IV"]')
check('a document is named after its file', D.docNameOf('Shrug-II_Q3 update.pdf') === 'Shrug II Q3 update' && D.docNameOf('.pdf') === 'Untitled' && D.docNameOf('a'.repeat(200) + '.pdf').length === D.MOST_DOC_NAME)
check('a name as typed is trimmed and kept to one line; none, or one too long, is not a name', D.docNameIn('  Q3   update \n') === 'Q3 update' && D.docNameIn('') === null && D.docNameIn(7) === null && D.docNameIn('a'.repeat(D.MOST_DOC_NAME + 1)) === null)
check('who it is for is a list of names, once each; anything that could not be a choice in Airtable is refused', JSON.stringify(D.docVisibleIn([' Admin ', 'SPVs', 'Admin'])) === '["Admin","SPVs"]' && JSON.stringify(D.docVisibleIn([])) === '[]' && D.docVisibleIn('Admin') === null && D.docVisibleIn(['a,b']) === null && D.docVisibleIn(['']) === null && D.docVisibleIn([7]) === null && D.docVisibleIn(Array.from({ length: D.MOST_DOC_ROLES + 1 }, (_, n) => `r${n}`)) === null)
check('it is filed under Funds or SPVs, and nowhere else', D.docGroupIn('Funds') === 'Funds' && D.docGroupIn('SPVs') === 'SPVs' && D.docGroupIn('Library') === null && D.docGroupIn('') === null)
check('who is shown it, in a few words: nobody yet, or the names, with “Public” as everyone', D.docSeenBy([]) === 'Nobody yet' && D.docSeenBy(['Admin', 'Public']) === 'Admin, Everyone')

// ---- The rule
const paper = (visibleTo, more = {}) => ({ id: 'd', name: 'A letter', kind: 'Document', status: 'Available', visibleTo, points: 0, floor: null, postage: null, description: '', picture: null, hasFile: true, options: [], editionOf: null, left: null, limited: false, needsAddress: false, place: 0, group: 'Funds', listed: false, ...more })
const holder = { roles: [], funds: [], sees: ['Key People'] }
const admin = { roles: ['Team'], funds: [], sees: ['Admin'] }
const anLP = { roles: ['LP'], funds: ['Shrug 1'] }
const forRole = paper(['Key People', 'Shrug II'])
check('a document ticked for a role is its holder’s to read, LP or not, and may be handed to them', R.updateOf(holder, forRole, [])?.state === 'open' && R.mayHave(holder, forRole) && R.namedFor(holder, forRole))
check('someone who holds another role, or none, is not shown it at all: not the team, not a member, not an LP, not a visitor; and it is not handed to them', [admin, { roles: [], funds: [] }, anLP, R.VISITOR].every((who) => R.updateOf(who, forRole, []) === null && !R.mayHave(who, forRole)))
check('one ticked for nobody is nobody’s, whoever they are', [admin, anLP, holder, R.VISITOR, { roles: ['LP', 'Team', 'Owner'], funds: ['Shrug 1'], sees: [...D.DOC_ROLES] }].every((who) => R.updateOf(who, paper([]), []) === null && !R.mayHave(who, paper([]))))
check('the words that mean everybody are not roles: holding one by name gives nothing', !R.namedFor({ sees: ['Everyone', 'Public'] }, { visibleTo: ['Everyone', 'Public'] }) && !R.namedFor({ sees: [] }, forRole) && !R.namedFor({}, forRole))
check('the older groups work beside roles: an LP of Shrug 1 reads one ticked “Shrug 1 LPs”, and someone who is not an LP and holds no role of it does not have it', R.updateOf(anLP, paper(['Shrug 1 LPs', 'Key People']), [])?.state === 'open' && R.updateOf(admin, paper(['Shrug 1 LPs', 'Key People']), []) === null)
check('a role is a group by its own name, beside the ones Role and Funds give', R.groupsOf({ roles: ['LP'], funds: ['Shrug 2'], sees: ['Shrug II', 'SPVs'] }).join() === 'LPs,Shrug 2 LPs,Shrug II,SPVs')
check('a listed one written for others is still named to an LP, who may ask for it, and closed to anyone else: a role changes nothing of that', R.updateOf(anLP, paper(['Shrug II'], { listed: true }), [])?.state === 'request' && R.updateOf(admin, paper(['Shrug II'], { listed: true }), [])?.state === 'closed')

// ---- Who is answered
const start = before()
const refusals = []
for (const who of NOBODY_ELSE) refusals.push({ who, read: await ask(who), write: await ask(who, { op: 'hide', id: one.id }) })
check('reading and changing are the team’s: a visitor, a forged or stale session, a member, an LP, an Owner who is not on the team and someone blocked are each refused, alike', refusals.every((r) => r.read.status === 403 && r.write.status === 403 && r.read.text === refusals[0].read.text && r.write.text === refusals[0].read.text), JSON.stringify(refusals.map((r) => [r.who, r.read.status, r.write.status])))
check('…and nothing was changed for them', before() === start)

// ---- The list
let got = await ask('ed')
check('one of the team is given every document of Updates, hidden ones too, by Place: no book of the Library, and nothing that is not a document', got.status === 200 && names(got) === 'Update 1 | Update 2 | An SPV letter (hidden)', names(got))
check('…each with where it is filed, who it is for, and its file’s name (or none)', JSON.stringify(got.body.documents.map((doc) => [doc.id, doc.group, doc.visibleTo.join('+'), doc.file])) === JSON.stringify([[one.id, 'Funds', 'Shrug 1 LPs', 'one.pdf'], [two.id, 'Funds', 'Shrug 2 LPs', 'two.pdf'], [spv.id, 'SPVs', 'Public', '']]), JSON.stringify(got.body.documents))
check('the roles are Airtable’s own (Members → Roles), where the token may read the base’s columns: one added there is offered, and “Shrug IIII”, still a choice there, is not', got.body.rolesFrom === 'airtable' && got.body.roles.join() === [...D.DOC_ROLES, 'Advisors'].join() && !got.body.roles.includes('Shrug IIII'), JSON.stringify(got.body.roles))

// ---- A PDF added
const blob = (name) => `${STORE}/documents/${name}`
const hold = (url, age) => says.blobs.push({ url, downloadUrl: url, pathname: new URL(url).pathname.slice(1), size: 1000, uploadedAt: new Date(now - age).toISOString() })
hold(blob('shrug-ii-q4-abc123.pdf'), 0)
let added = await ask('olive', { op: 'create', url: blob('shrug-ii-q4-abc123.pdf'), filename: 'Shrug-II_Q4 update.pdf' })
const row = tables[T.products].at(-1)
check('a PDF added is a row of Products: a Document named after its file, Available, under Funds, and ticked for nobody', added.status === 200 && row.fields[P.name] === 'Shrug II Q4 update' && row.fields[P.kind] === 'Document' && row.fields[P.status] === 'Available' && row.fields[P.group] === 'Funds' && !(P.visibleTo in row.fields) && !(P.listed in row.fields), JSON.stringify(row.fields))
check('…placed before every other document, so that it is first', row.fields[P.place] === -1, String(row.fields[P.place]))
check('…with its file handed to Airtable by its name; and once Airtable has its own copy, the file store’s is deleted', row.fields[P.file][0].filename === 'Shrug-II_Q4 update.pdf' && !row.fields[P.file][0].url.startsWith(STORE) && deleted.join() === blob('shrug-ii-q4-abc123.pdf') && says.blobs.length === 0, JSON.stringify([row.fields[P.file], deleted]))
check('…and the answer is the document as Settings shows it: shown to nobody', JSON.stringify(added.body.document) === JSON.stringify({ id: row.id, name: 'Shrug II Q4 update', group: 'Funds', visibleTo: [], file: 'Shrug-II_Q4 update.pdf', hidden: false, added: row.createdTime }), added.text)
check('by the rule, nobody is shown it yet', R.updateOf({ roles: ['LP', 'Team'], funds: ['Shrug 1'], sees: [...D.DOC_ROLES] }, paper(added.body.document.visibleTo), []) === null)
got = await ask('olive')
check('it is first in the list', names(got) === 'Shrug II Q4 update | Update 1 | Update 2 | An SPV letter (hidden)', names(got))

const count = tables[T.products].length
const notOurs = ['https://elsewhere.example.test/documents/a.pdf', `${STORE}/files/a.pdf`, `${STORE}/documents/a.png`, `${STORE}/documents/a.pdf?x=1`, `http://teststore0001.public.blob.vercel-storage.com/documents/a.pdf`, 'https://files.example.test/public.blob.vercel-storage.com/documents/a.pdf', '', null, 7]
const refused = []
for (const url of notOurs) refused.push(await ask('olive', { op: 'create', url, filename: 'a.pdf' }))
check('only an address in this store’s documents folder is taken: one elsewhere, in another folder, not a PDF, or made to look like one is refused, and no row is made', refused.every((r) => r.status === 400 && r.body.error === 'file') && tables[T.products].length === count, JSON.stringify(refused.map((r) => r.status)))

// ---- Who is shown it
const id = row.id
let saved = await ask('ed', { op: 'update', id, visibleTo: ['Shrug II', 'Key People', 'Advisors'] })
check('it is ticked for roles, a role added in Airtable among them, by an Editor as by an Owner', saved.status === 200 && row.fields[P.visibleTo].join() === 'Shrug II,Key People,Advisors' && saved.body.document.visibleTo.join() === 'Shrug II,Key People,Advisors', saved.text)
saved = await ask('ed', { op: 'update', id, visibleTo: ['Shrug II', 'Public'] })
check('…and for everybody (“Public”)', saved.status === 200 && row.fields[P.visibleTo].join() === 'Shrug II,Public')
const wrong = [await ask('ed', { op: 'update', id, visibleTo: ['Shrug II', 'A made-up group'] }), await ask('ed', { op: 'update', id, visibleTo: ['Shrug 1 LPs'] }), await ask('ed', { op: 'update', id, visibleTo: 'Shrug II' }), await ask('ed', { op: 'update', id, visibleTo: ['a,b'] })]
check('a name that is not a role is refused, so that nothing new is made a choice in Airtable: not one made up, and not an older group the row was never ticked for', wrong.every((r) => r.status === 400 && r.body.error === 'roles') && row.fields[P.visibleTo].join() === 'Shrug II,Public', JSON.stringify(wrong.map((r) => r.text)))
saved = await ask('ed', { op: 'update', id: one.id, visibleTo: ['Shrug 1 LPs', 'Shrug I'] })
check('an older group a row is ticked for already can be kept beside a role', saved.status === 200 && one.fields[P.visibleTo].join() === 'Shrug 1 LPs,Shrug I', saved.text)
saved = await ask('ed', { op: 'update', id, visibleTo: ['Shrug IIII'] })
check('ticked by the fourth fund’s old name, it is written as Shrug IV', saved.status === 200 && row.fields[P.visibleTo].join() === 'Shrug IV' && saved.body.document.visibleTo.join() === 'Shrug IV', saved.text)
check('…and someone still ticked “Shrug IIII” in Members holds Shrug IV, and is shown it', memberOf(rec(T.members, { [M.email]: 'fourth@example.test', [M.sees]: ['Shrug IIII', 'Shrug IV'] })).sees.join() === 'Shrug IV' && R.namedFor({ sees: memberOf(tables[T.members].at(-1)).sees }, { visibleTo: row.fields[P.visibleTo] }))
saved = await ask('ed', { op: 'update', id, visibleTo: [] })
check('and it can be ticked for nobody again', saved.status === 200 && row.fields[P.visibleTo].length === 0 && saved.body.document.visibleTo.length === 0)

// ---- Its name, and where it is filed
saved = await ask('ed', { op: 'update', id, name: '  Shrug II,   Q4 2026 ', group: 'SPVs' })
check('its name and where it is filed are changed together', saved.status === 200 && row.fields[P.name] === 'Shrug II, Q4 2026' && row.fields[P.group] === 'SPVs' && saved.body.document.name === 'Shrug II, Q4 2026')
const bad = [await ask('ed', { op: 'update', id, name: '   ' }), await ask('ed', { op: 'update', id, group: 'Library' })]
check('no name, or somewhere Updates does not have, is refused, and nothing is changed', bad[0].status === 400 && bad[0].body.error === 'name' && bad[1].status === 400 && bad[1].body.error === 'group' && row.fields[P.name] === 'Shrug II, Q4 2026' && row.fields[P.group] === 'SPVs')
const patched = asked.filter((line) => line === 'PATCH products').length
saved = await ask('ed', { op: 'update', id })
check('nothing asked for is nothing written', saved.status === 200 && asked.filter((line) => line === 'PATCH products').length === patched)

// ---- Hidden, and shown
saved = await ask('ed', { op: 'hide', id })
check('removed in Settings is Status Hidden in Airtable: the row stays', saved.status === 200 && row.fields[P.status] === 'Hidden' && saved.body.document.hidden === true && tables[T.products].includes(row))
saved = await ask('ed', { op: 'show', id })
check('shown again is Available', saved.status === 200 && row.fields[P.status] === 'Available' && saved.body.document.hidden === false)

// ---- What is not a document of Updates
const others = []
for (const not of [book.id, chair.id, 'rec00000000000000', 'not-an-id', '', null]) for (const op of ['update', 'file', 'hide', 'show']) others.push(await ask('olive', { op, id: not, name: 'Changed', url: blob('x.pdf'), filename: 'x.pdf' }))
check('a book of the Library, a chair, a row that is not there and an id that is not one are each “gone”: this door changes Updates’ documents and nothing else', others.every((r) => r.status === 404 && r.body.error === 'gone') && book.fields[P.name] === 'In Their Words' && chair.fields[P.status] === 'Available', JSON.stringify(others.map((r) => r.status)))
const what = await ask('olive', { op: 'delete', id })
check('there is no deleting, and an op it does not know is refused', what.status === 400 && what.body.error === 'asked' && tables[T.products].includes(row))

// ---- Another file in its place; and one Airtable has not fetched
hold(blob('newer-def456.pdf'), 0)
deleted.length = 0
saved = await ask('olive', { op: 'file', id, url: blob('newer-def456.pdf'), filename: 'Newer.pdf' })
check('another PDF takes the place of the one it had, and the file store’s copy is deleted once Airtable has its own', saved.status === 200 && row.fields[P.file].length === 1 && row.fields[P.file][0].filename === 'Newer.pdf' && saved.body.document.file === 'Newer.pdf' && deleted.join() === blob('newer-def456.pdf'), JSON.stringify([row.fields[P.file], deleted]))
says.fetches = false
hold(blob('slow-ghi789.pdf'), 0)
deleted.length = 0
console.log('    (waiting out a file Airtable does not fetch: nine seconds)')
saved = await ask('olive', { op: 'file', id, url: blob('slow-ghi789.pdf'), filename: 'Slow.pdf' })
check('where Airtable has not fetched it in time, it is answered all the same, and the file store’s copy is left for Airtable to fetch', saved.status === 200 && saved.body.document.file === 'Slow.pdf' && deleted.length === 0 && says.blobs.length === 1, JSON.stringify([saved.text, deleted]))

// ---- The sweep
hold(blob('abandoned-old.pdf'), 20 * 60_000)
hold(blob('abandoned-new.pdf'), 5 * 60_000)
hold(blob('ancient.pdf'), 25 * 60 * 60_000)
hold(`${STORE}/files/a-title.pdf`, 25 * 60 * 60_000)
says.blobs[0].uploadedAt = new Date(now - 20 * 60_000).toISOString()
deleted.length = 0
got = await ask('olive')
check('as the list is read, what is left in documents/ is swept: one no row points at, after a quarter of an hour; not one still waited for, nor one just uploaded; and nothing outside documents/', got.status === 200 && deleted.sort().join() === [blob('abandoned-old.pdf'), blob('ancient.pdf')].sort().join(), JSON.stringify(deleted))
says.blobs[0].uploadedAt = new Date(now - 25 * 60 * 60_000).toISOString()
deleted.length = 0
await ask('olive')
check('…and after a day, whatever points at it', deleted.join() === blob('slow-ghi789.pdf'), JSON.stringify(deleted))

// ---- Where the token may not read the base's columns
// (what was read of them is kept five minutes: the clock is put on past that)
says.schema = false
const clock = Date.now
Date.now = () => clock() + 6 * 60_000
got = await ask('olive')
Date.now = clock
check('where the token may not read the base’s columns, the roles are the list as built, and the answer says so', got.status === 200 && got.body.rolesFrom === 'built' && got.body.roles.join() === D.DOC_ROLES.join(), JSON.stringify([got.body.rolesFrom, got.body.roles]))
saved = await ask('ed', { op: 'update', id, visibleTo: ['Advisors'] })
check('…and only those are taken', saved.status === 400 && saved.body.error === 'roles')

check('no row was deleted, start to end', tables[T.products].length === count && [one, two, spv, book, chair, row].every((each) => tables[T.products].includes(each)))

console.log(failed ? `\n${failed} failed` : '\nall passed')
rmSync(out, { recursive: true, force: true })
fileStore.close()
process.exit(failed ? 1 : 0)
