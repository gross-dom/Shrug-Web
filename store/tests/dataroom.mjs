// The dataroom (api/dataroom.ts, _lib/dataroom.ts, and what api/start.ts, api/verify.ts and api/store.ts do
// where DATAROOM=1; what its words mean, shared/dataroom.ts), checked by itself: the doors are run as Vercel
// would run them, with stand-ins where Airtable, Resend and the file store are. Held here: outside the dataroom
// nothing is changed; in it, nobody is shown anything until they are in, only someone invited (or of the team)
// is emailed six digits and logged in by them, and without a number; any other address that is typed is sent
// nothing, is put on the list as a request and is told so (Dom, 8 Dec), and holds nothing for it; someone
// switched Off is out with their next request; a person's folder and files are theirs alone
// (and the team's to preview); the list is the team's to read and change; and no row is ever deleted.
//   node tests/dataroom.mjs
import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { filed, isFiles } from './files.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-dataroom-'))
await build({ entryPoints: ['api/dataroom.ts', 'api/start.ts', 'api/verify.ts', 'api/store.ts', 'api/_lib/dataroom.ts', 'api/_lib/session.ts', 'api/_lib/airtable.ts', 'shared/dataroom.ts'].map((from) => resolve(here, '..', from)), outdir: out, outbase: resolve(here, '..'), bundle: true, splitting: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' }, banner: { js: "import { createRequire as madeRequire } from 'node:module'; const require = madeRequire(import.meta.url);" } })
const made = (name) => import(pathToFileURL(join(out, `${name}.mjs`)).href)

/** What the stand-ins are told to do, and what they were asked. */
const says = { fetches: true, mail: true, blobs: [] }
const deleted = []
const mailed = []
// (the file store's package sends with a fetch of its own: its API is stood in for by a server on this machine)
const fileStore = createServer((req, res) => {
  let sent = ''
  req.on('data', (part) => (sent += part))
  req.on('end', () => {
    res.setHeader('content-type', 'application/json')
    if (req.method === 'POST' && new URL(req.url, 'http://file-store.test').pathname === '/delete') {
      deleted.push(...JSON.parse(sent).urls)
      return res.end('{}')
    }
    res.statusCode = 400
    res.end(JSON.stringify({ error: { code: 'bad_request', message: 'not stood in for' } }))
  })
})
await new Promise((done) => fileStore.listen(0, '127.0.0.1', done))
Object.assign(process.env, { AIRTABLE_TOKEN: 'test', SESSION_SECRET: 'a-test-secret', TZ: 'UTC', SITE_URL: 'https://dataroom.test', RESEND_API_KEY: 'test', MAIL_FROM: 'Shrug <vip@example.test>', BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_teststore0001_notarealsecret', VERCEL_BLOB_API_URL: `http://127.0.0.1:${fileStore.address().port}` })
process.env.AIRTABLE_KEEP_SECONDS = '0'
delete process.env.DATABASE_URL
const api = { dataroom: await made('api/dataroom'), start: await made('api/start'), verify: await made('api/verify'), store: await made('api/store') }
const { mayAsk } = await made('api/_lib/dataroom')
const { sessionCookie } = await made('api/_lib/session')
const { T, F } = await made('api/_lib/airtable')
const S = await made('shared/dataroom')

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
const D = F.dataroom
const M = F.member
const removed = []
// (a row's files as Airtable keeps them, in any attachment column: one handed over by its address is given an id
// of its own, tests/files.mjs; and, once Airtable has fetched it, an address of Airtable's, below)
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  const method = init.method ?? 'GET'
  if (url.host === 'api.resend.com') {
    if (!says.mail) return answer({ error: 'domain not verified' }, 403)
    const sent = JSON.parse(init.body)
    mailed.push({ to: sent.to[0], subject: sent.subject, text: sent.text })
    return answer({ id: 'sent' })
  }
  if (url.host === 'files.example.test') return new Response(`%PDF ${url.pathname}`, { headers: { 'content-type': 'application/pdf' } })
  if (url.host !== 'api.airtable.com') throw new Error(`unexpected request to ${url.host}`)
  const [, , , table, id] = url.pathname.split('/')
  const rows = tables[table]
  if (!rows) return answer({ error: 'NOT_FOUND' }, 404)
  // (Airtable has fetched whatever it was handed)
  if (method === 'GET' && says.fetches && table === T.dataroom) for (const row of rows) for (const file of row.fields[D.files] ?? []) if (file.url.startsWith(STORE)) file.url = `https://files.example.test/${file.id}/${file.filename}`
  if (method === 'GET' && id) {
    const row = rows.find((r) => r.id === id)
    return row ? answer(row) : answer({ error: 'NOT_FOUND' }, 404)
  }
  if (method === 'GET') return answer({ records: rows })
  if (method === 'DELETE') {
    // (a code that was right is used up; nothing else is ever deleted)
    removed.push(Object.keys(T).find((key) => T[key] === table))
    rows.splice(rows.findIndex((r) => r.id === id), 1)
    return answer({ deleted: true, id })
  }
  const body = JSON.parse(init.body)
  const kept = (row, fields) => {
    const now = Object.fromEntries(Object.entries(fields).map(([field, value]) => [field, isFiles(value) ? filed(row, field, value) : value]))
    for (const [field, value] of Object.entries(now)) {
      if (value === false || value === '' || value === null) delete row.fields[field]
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
const proved = new Date(now - 30 * 864e5).toISOString()
rec(T.members, { [M.name]: 'Olive Owner', [M.displayName]: 'Olive', [M.email]: 'olive@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Ed Editor', [M.email]: 'ed@example.test', [M.role]: ['Team'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Lee Example', [M.email]: 'lee@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 1'], [M.confirmed]: proved })
rec(T.members, { [M.email]: 'morgan@example.test', [M.displayName]: 'Morgan Member' })
rec(T.members, { [M.name]: 'Bea Blocked', [M.email]: 'bea@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.blocked, { [F.blocked.entry]: 'bea@example.test' })
const ivy = rec(T.dataroom, { [D.email]: 'Ivy@Example.test', [D.name]: 'Ivy Invited', [D.access]: 'Invited', [D.hidden]: 'mail notes bogus', [D.folder]: 'For Ivy', [D.readme]: 'Hello Ivy.\nThis is yours.', [D.files]: [{ id: 'attDeck0000000001', url: 'https://files.example.test/deck/Deck.pdf', filename: 'Deck.pdf', size: 2048, type: 'application/pdf' }] })
const rex = rec(T.dataroom, { [D.email]: 'rex@example.test', [D.access]: 'Requested', [D.requested]: proved, [D.note]: 'We met in May.' })
const omar = rec(T.dataroom, { [D.email]: 'omar@example.test', [D.name]: 'Omar Off', [D.access]: 'Off' })
const nora = rec(T.dataroom, { [D.email]: 'nora@example.test' })
const una = rec(T.dataroom, { [D.email]: 'una@example.test', [D.name]: 'Una Example', [D.access]: 'Invited' })
rec(T.dataroom, { [D.email]: 'bea@example.test', [D.access]: 'Invited' })
rec(T.dataroom, { [D.email]: 'lee@example.test', [D.access]: 'Invited', [D.folder]: 'Lee’s' })
rec(T.dataroom, { [D.note]: 'A row with no address' })

// ---- Asking
let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`)
}
const cookieOf = (email) => sessionCookie(email, 'inbox').split(';')[0]
/** A browser: the cookies it holds, as the answers set and take them. */
const browser = (cookies = {}) => ({ cookies })
async function ask(at, name, { body, query = '' } = {}) {
  const said = []
  const loud = console.error
  console.error = (...words) => said.push(words.map(String).join(' '))
  try {
    const cookie = Object.entries(at?.cookies ?? {}).map(([key, value]) => `${key}=${value}`).join('; ')
    const request = new Request(`https://dataroom.test/api/${name}${query}`, { method: body ? 'POST' : 'GET', headers: { ...(cookie ? { cookie } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })
    const res = await (body ? api[name].POST(request) : api[name].GET(request))
    const set = res.headers.getSetCookie()
    if (at)
      for (const line of set) {
        const [pair] = line.split(';')
        const [key, value] = [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)]
        if (/Max-Age=0\b/.test(line) || !value) delete at.cookies[key]
        else at.cookies[key] = value
      }
    const text = await res.text()
    let parsed = null
    try {
      parsed = JSON.parse(text)
    } catch {}
    return { status: res.status, text, body: parsed, headers: res.headers, set, said }
  } finally {
    console.error = loud
  }
}
const as = (email) => {
  const [key, value] = cookieOf(email).split('=')
  return browser({ [key]: value })
}
const codeTo = (email) => (mailed.findLast((mail) => mail.to === email && /is your Shrug VIP code/.test(mail.subject))?.subject.match(/^(\d{3}) (\d{3})/) ?? []).slice(1).join('')
const door = (at, name) => mayAsk(new Request('https://dataroom.test/api/' + name, { headers: at ? { cookie: Object.entries(at.cookies).map(([key, value]) => `${key}=${value}`).join('; ') } : {} }), name)
const rowsOf = (table) => JSON.stringify(tables[table])
const memberRow = (email) => tables[T.members].find((row) => String(row.fields[M.email]).toLowerCase() === email)
const personRow = (email) => tables[T.dataroom].find((row) => String(row.fields[D.email] ?? '').toLowerCase() === email)

// ---- What its words mean
check('an address is kept in small letters, and what is not one is not', S.emailIn('  Sam@Example.com ') === 'sam@example.com' && ['', 'sam', 'sam@', '@example.com', 'sam@example', 'sam @example.com', 7, null].every((not) => S.emailIn(not) === ''))
check('a name is one line, a README keeps its lines, and neither is longer than it may be', S.lineIn('  Sam \n  Example​ ', 80) === 'Sam Example' && S.wordsIn('One  \r\nTwo\u0007\n\nThree  ', 100) === 'One\nTwo\n\nThree' && S.lineIn('a'.repeat(200), S.MOST.name).length === S.MOST.name && S.wordsIn(7, 10) === '')
check('the apps left off a desk are the names of apps Settings can set, each once', S.hiddenIn('mail notes  bogus,mail write').join() === 'mail,notes,write' && S.hiddenIn(['mail', 7, 'settings']).join() === 'mail' && S.hiddenIn(null).length === 0)
check('a desk has a folder only where it has been given a name, a README or a PDF; unnamed, it is called theirs', S.folderOf({ folder: '', readme: '', files: [] }) === null && S.folderOf({ folder: '', readme: 'Hello', files: [] }).name === S.FOLDER_UNNAMED && S.holds({ name: 'x', readme: 'Hello', files: [{ id: 'a', name: 'a.pdf', size: 1 }] }) === 2)
check('a size is said in words', S.sizeOf(0) === '' && S.sizeOf(500) === '1 KB' && S.sizeOf(240 * 1024) === '240 KB' && S.sizeOf(1.24 * 1024 * 1024) === '1.2 MB' && S.sizeOf(48 * 1024 * 1024) === '48 MB')

// ---- Outside the dataroom, nothing is changed
delete process.env.DATAROOM
let got = await ask(null, 'store')
check('on the public site a visitor is shown the store as ever, and nothing is locked', got.status === 200 && got.body.status === 'visitor' && !('locked' in got.body) && Array.isArray(got.body.products) && got.body.promos === true, got.text.slice(0, 200))
check('…every door is open to be asked, as ever', (await door(null, 'content')) && (await door(null, 'wall')) && (await door(as('morgan@example.test'), 'file')))
got = await ask(as('lee@example.test'), 'store')
check('…a member there is told nothing of a dataroom, though the list has a folder for them', got.status === 200 && got.body.status === 'member' && !('dataroom' in got.body), got.text.slice(0, 200))
const listOutside = rowsOf(T.dataroom)
got = await ask(browser(), 'start', { body: { email: 'passerby@example.test' } })
check('…and an address typed there is emailed its six digits as ever: nothing is asked of the dataroom’s list, and nothing is put on it', got.status === 200 && got.body.step === 'inbox' && /^\d{6}$/.test(codeTo('passerby@example.test')) && rowsOf(T.dataroom) === listOutside, got.text)

// ---- In the dataroom: nobody is shown anything until they are in
process.env.DATAROOM = '1'
process.env.TEAM_NO_CODE = '1'
got = await ask(null, 'store')
check('nobody logged in is told the desk is locked, and nothing of what the site holds', got.status === 200 && JSON.stringify(got.body) === JSON.stringify({ status: 'visitor', locked: true, products: [], updates: [], hidden: [] }), got.text)
const open = ['start', 'verify', 'store', 'signout', 'dataroom', 'event', 'emails', 'stripe']
const shut = ['content', 'wall', 'file', 'me', 'products', 'documents', 'settings', 'upload', 'pay', 'order', 'promo', 'profile', 'link', 'text', 'phone', 'address', 'domains', 'dashboard', 'notion', 'tweet']
check('the doors that are how one gets in answer anybody; every other door answers nobody who is not in', (await Promise.all(open.map((name) => door(null, name)))).every(Boolean) && (await Promise.all(shut.map((name) => door(null, name)))).every((may) => !may))
check('…nor a forged session, nor a member who is not on the list, nor someone blocked whatever the list says', !(await door(browser({ shrug_session: 'bm90LWEtc2Vzc2lvbg.forged' }), 'content')) && !(await door(as('morgan@example.test'), 'content')) && !(await door(as('bea@example.test'), 'content')) && !(await door(as('nobody@example.test'), 'content')))
check('…and they answer the team, and someone on the list who is invited and has an account', (await door(as('olive@example.test'), 'content')) && (await door(as('ed@example.test'), 'settings')) && (await door(as('lee@example.test'), 'content')))
check('…but not someone invited who has never logged in: a session is only ever made by logging in', !(await door(as('ivy@example.test'), 'content')))
got = await ask(as('morgan@example.test'), 'store')
check('a member of the public site who is not on the list is locked out like anybody, and their session is ended', got.body.status === 'visitor' && got.body.locked === true && got.set.some((line) => /^shrug_session=;/.test(line)), got.text)

// ---- Logging in: six digits to the inbox of someone invited, or of the team. Anyone else has asked for access
const startOf = async (email, at = browser()) => ({ at, answered: await ask(at, 'start', { body: { email } }) })
const membersBefore = tables[T.members].length
const codesBefore = tables[T.signIns].length
const listCount = tables[T.dataroom].length
const started = []
for (const email of ['ivy@example.test', 'olive@example.test', 'una@example.test', 'sam@example.test', 'omar@example.test', 'rex@example.test', 'nora@example.test']) started.push({ email, ...(await startOf(email)) })
const [sent, unsent] = [started.slice(0, 3), started.slice(3)]
check('someone invited, and one of the team, is emailed six digits', sent.every((one) => one.answered.status === 200 && one.answered.body.step === 'inbox' && /^\d{6}$/.test(codeTo(one.email))), JSON.stringify(sent.map((one) => [one.email, one.answered.text])))
check('any other address is sent nothing and is told it has asked for access: one nobody had heard of, one switched Off, one that had asked already, one with nothing said of its Access', unsent.every((one) => one.answered.status === 200 && one.answered.text === '{"ok":true,"step":"requested"}' && !codeTo(one.email)), JSON.stringify(unsent.map((one) => [one.email, one.answered.text])))
check('…and nobody is logged in by asking: not the team, even where the test site’s way in without a code is switched on. No browser is left holding anything', started.every((one) => !one.at.cookies.shrug_session && !one.at.cookies.shrug_proved))
const sam = started.find((one) => one.email === 'sam@example.test').at
const samRow = personRow('sam@example.test')
check('the address nobody had heard of is put on the list as Requested, with when, and nothing else is made up for it', tables[T.dataroom].length === listCount + 1 && !!samRow && samRow.fields[D.access] === 'Requested' && !!samRow.fields[D.requested] && !(D.name in samRow.fields) && !(D.note in samRow.fields), JSON.stringify(samRow?.fields))
check('…someone switched Off, and a row with nothing said of its Access, are noted as having asked, under the name the team has for them', omar.fields[D.access] === 'Requested' && !!omar.fields[D.requested] && omar.fields[D.name] === 'Omar Off' && nora.fields[D.access] === 'Requested' && !!nora.fields[D.requested])
check('…someone who had asked already is left as they were', rex.fields[D.access] === 'Requested' && rex.fields[D.requested] === proved && rex.fields[D.note] === 'We met in May.')
check('…no account is made of anyone, and the only codes are the three that were sent', tables[T.members].length === membersBefore && tables[T.signIns].length === codesBefore + 3 && !memberRow('ivy@example.test') && !memberRow('sam@example.test'))
const listAsked = rowsOf(T.dataroom)
got = await ask(sam, 'start', { body: { email: 'Sam@Example.test' } })
check('typed again, it is told the same, and nothing is written: it is the same row', got.status === 200 && got.body.step === 'requested' && rowsOf(T.dataroom) === listAsked)
got = await ask(sam, 'store')
check('its desk is still locked, and it is told nothing more', got.status === 200 && JSON.stringify(got.body) === JSON.stringify({ status: 'visitor', locked: true, products: [], updates: [], hidden: [] }), got.text)
check('…and no other door answers it', !(await door(sam, 'content')) && !(await door(sam, 'file')))
got = await ask(browser(), 'start', { body: { email: 'bea@example.test' } })
check('someone blocked is sent nothing, whatever the list says', got.status === 403 && got.body.error === 'refused' && !codeTo('bea@example.test'))
got = await ask(browser(), 'start', { body: { email: 'not an address' } })
check('what is not an address is not one, and asks for nothing', got.status === 400 && got.body.error === 'email' && rowsOf(T.dataroom) === listAsked)
got = await ask(sam, 'dataroom', { body: { op: 'request', email: 'someone-else@example.test', name: 'Mallory', note: 'Let me in' } })
check('the list’s own door takes no request from anybody: a name and a note are not put on it by whoever sends them', got.status === 403 && rowsOf(T.dataroom) === listAsked && !personRow('someone-else@example.test'), got.text)

// ---- The six digits come back
const unaAt = started.find((one) => one.email === 'una@example.test').at
got = await ask(unaAt, 'verify', { body: { email: 'una@example.test', code: codeTo('una@example.test') === '000000' ? '111111' : '000000' } })
check('a wrong code is wrong, and says nothing else', got.status === 400 && got.body.error === 'wrong' && !unaAt.cookies.shrug_session && !unaAt.cookies.shrug_proved, got.text)
got = await ask(sam, 'verify', { body: { email: 'sam@example.test', code: '123456' } })
check('six digits for an address that was sent none are not right, whatever they are', got.status === 400 && !sam.cookies.shrug_session && tables[T.members].length === membersBefore, got.text)
una.fields[D.access] = 'Off'
got = await ask(unaAt, 'verify', { body: { email: 'una@example.test', code: codeTo('una@example.test') } })
check('a right code from someone taken off the list since it was sent logs nobody in: they have asked for access, and no account is made of them', got.status === 200 && JSON.stringify(got.body) === '{"ok":true,"step":"requested"}' && !unaAt.cookies.shrug_session && !unaAt.cookies.shrug_proved && una.fields[D.access] === 'Requested' && !memberRow('una@example.test') && tables[T.members].length === membersBefore, got.text)

// ---- Someone invited
const ivyAt = started.find((one) => one.email === 'ivy@example.test').at
const mailsBefore = mailed.length
got = await ask(ivyAt, 'verify', { body: { email: 'ivy@example.test', code: codeTo('ivy@example.test') } })
const ivyMember = memberRow('ivy@example.test')
check('a right code from someone invited logs them in, and their account is made: confirmed, with the name on their invitation, and no number asked for', got.status === 200 && got.body.status === 'member' && got.body.made === true && !!ivyAt.cookies.shrug_session && !ivyAt.cookies.shrug_proved && !!ivyMember && !!ivyMember.fields[M.confirmed] && ivyMember.fields[M.displayName] === 'Ivy Invited' && !(M.phone in ivyMember.fields) && got.body.needs.profile === false && got.body.member.name === 'Ivy Invited', JSON.stringify([got.text.slice(0, 300), ivyMember?.fields]))
check('…they are told what is theirs: the folder on their row, its README and its PDFs', JSON.stringify(got.body.dataroom) === JSON.stringify({ folder: { name: 'For Ivy', readme: 'Hello Ivy.\nThis is yours.', files: [{ id: 'attDeck0000000001', name: 'Deck.pdf', size: 2048 }] } }), JSON.stringify(got.body.dataroom))
check('…that they have been in is noted on the list, and nobody is emailed a welcome for it', !!ivy.fields[D.lastSeen] && mailed.length === mailsBefore)
check('…the code is used up', (await ask(browser(), 'verify', { body: { email: 'ivy@example.test', code: codeTo('ivy@example.test') } })).body.error === 'expired')
got = await ask(ivyAt, 'store')
check('their desk is a member’s, with their folder, and without the apps the team left off it (what is not an app is not read)', got.status === 200 && got.body.status === 'member' && got.body.dataroom.folder.name === 'For Ivy' && got.body.hidden.includes('mail') && got.body.hidden.includes('notes') && !got.body.hidden.includes('bogus') && !('locked' in got.body), got.text.slice(0, 300))
check('…and every door answers them', (await door(ivyAt, 'content')) && (await door(ivyAt, 'file')) && (await door(ivyAt, 'profile')))
const oliveAt = started.find((one) => one.email === 'olive@example.test').at
got = await ask(oliveAt, 'verify', { body: { email: 'olive@example.test', code: codeTo('olive@example.test') } })
check('one of the team logs in the same way, with their six digits, and has no folder unless the list gives them one', got.status === 200 && got.body.status === 'member' && got.body.owner === true && !!oliveAt.cookies.shrug_session && got.body.dataroom.folder === null && tables[T.members].filter((row) => row.fields[M.email] === 'olive@example.test').length === 1, got.text.slice(0, 200))
check('nothing was deleted but codes that were used', removed.every((table) => table === 'signIns'), removed.join())

// ---- A folder's PDF
got = await ask(ivyAt, 'dataroom', { query: '?file=attDeck0000000001&view=1' })
check('someone in is handed a PDF of their own folder, to read in the page, and it is never kept by a browser or a network', got.status === 200 && got.text === '%PDF /deck/Deck.pdf' && got.headers.get('content-type') === 'application/pdf' && got.headers.get('content-disposition') === 'inline; filename="Deck.pdf"' && got.headers.get('cache-control') === 'private, no-store', `${got.status} ${got.text}`)
got = await ask(ivyAt, 'dataroom', { query: '?file=attDeck0000000001' })
check('…or to save', got.status === 200 && /^attachment;/.test(got.headers.get('content-disposition')))
const leeAt = as('lee@example.test')
const others = [await ask(leeAt, 'dataroom', { query: '?file=attDeck0000000001&view=1' }), await ask(leeAt, 'dataroom', { query: '?file=attDeck0000000001&as=ivy@example.test' }), await ask(ivyAt, 'dataroom', { query: '?file=nothing' })]
check('a file that is not in their folder is not there for them, whoever’s they say it is', others.every((r) => r.status === 404 && r.body.error === 'no-file'), JSON.stringify(others.map((r) => r.text)))
const outside = [await ask(null, 'dataroom', { query: '?file=attDeck0000000001' }), await ask(as('morgan@example.test'), 'dataroom', { query: '?file=attDeck0000000001' }), await ask(sam, 'dataroom', { query: '?file=attDeck0000000001' })]
check('nobody who is not in is handed anything', outside.map((r) => r.status).join() === '401,403,401', JSON.stringify(outside.map((r) => [r.status, r.text])))
got = await ask(as('ed@example.test'), 'dataroom', { query: '?file=attDeck0000000001&view=1&as=Ivy@example.test' })
check('one of the team may see a person’s file as they would', got.status === 200 && got.text === '%PDF /deck/Deck.pdf')

// ---- The list is the team's
const refusals = []
for (const at of [null, sam, ivyAt, leeAt, as('morgan@example.test'), as('bea@example.test'), browser({ shrug_session: 'bm90LWEtc2Vzc2lvbg.forged' })]) refusals.push({ read: await ask(at, 'dataroom'), write: await ask(at, 'dataroom', { body: { op: 'save', email: 'friend@example.test' } }), invite: await ask(at, 'dataroom', { body: { op: 'invite', id: rex.id } }) })
check('a visitor, an address that has only asked for access, someone invited, an LP, a member, someone blocked and a forged session are each refused the list, to read and to change, alike', refusals.every((r) => [r.read, r.write, r.invite].every((one) => one.status === 403 && one.text === refusals[0].read.text)) && !personRow('friend@example.test') && rex.fields[D.access] === 'Requested', JSON.stringify(refusals.map((r) => [r.read.status, r.write.status, r.invite.status])))
got = await ask(oliveAt, 'dataroom')
const shown = (people) => people.map((p) => `${p.email}:${p.access}`).join(' | ')
check('the team is given everyone on the list who has an address, by name, each as the rule reads it', got.status === 200 && shown(got.body.people) === 'bea@example.test:Invited | ivy@example.test:Invited | lee@example.test:Invited | nora@example.test:Requested | omar@example.test:Requested | rex@example.test:Requested | sam@example.test:Requested | una@example.test:Requested', shown(got.body.people ?? []))
const ivyShown = got.body.people.find((p) => p.email === 'ivy@example.test')
check('…a person with their desk: the apps left off it, their folder, its README and PDFs, and the level their desk is drawn at', ivyShown.id === ivy.id && ivyShown.name === 'Ivy Invited' && ivyShown.hidden.join() === 'mail,notes' && ivyShown.folder === 'For Ivy' && ivyShown.files.length === 1 && ivyShown.level === 'member' && !!ivyShown.lastSeen && got.body.people.find((p) => p.email === 'lee@example.test').level === 'lp' && got.body.people.find((p) => p.email === 'rex@example.test').note === 'We met in May.', JSON.stringify(ivyShown))
check('…and whether an invitation can be emailed from here, and where the dataroom is', got.body.mail === true && got.body.url === 'https://dataroom.test')

// ---- A person added and changed
let saved = await ask(oliveAt, 'dataroom', { body: { op: 'save', email: '  Friend@Example.test ', name: '  A   Friend ', hidden: ['mail', 'bogus', 'write', 'mail'], folder: ' For  you ', readme: 'One  \r\nTwo' } })
const friend = personRow('friend@example.test')
check('a person added is invited: their address in small letters, their name on one line, the apps left off their desk, their folder and its README, when and by whom', saved.status === 200 && !!friend && friend.fields[D.access] === 'Invited' && friend.fields[D.name] === 'A Friend' && friend.fields[D.hidden] === 'mail write' && friend.fields[D.folder] === 'For you' && friend.fields[D.readme] === 'One\nTwo' && !!friend.fields[D.invited] && friend.fields[D.invitedBy] === 'Olive' && saved.body.person.access === 'Invited' && saved.body.person.hidden.join() === 'mail,write', JSON.stringify([saved.text, friend?.fields]))
const people = tables[T.dataroom].length
saved = await ask(oliveAt, 'dataroom', { body: { op: 'save', email: 'REX@example.test', name: 'Rex Requested' } })
check('an address that is on the list already is that person: they are invited, and no second row is made', saved.status === 200 && saved.body.there === true && saved.body.person.id === rex.id && tables[T.dataroom].length === people && rex.fields[D.access] === 'Invited' && rex.fields[D.name] === 'Rex Requested' && rex.fields[D.note] === 'We met in May.' && rex.fields[D.invitedBy] === 'Olive')
saved = await ask(as('ed@example.test'), 'dataroom', { body: { op: 'save', id: friend.id, access: 'Off', name: 'A. Friend', hidden: [] } })
check('any of the team changes a person: switched Off, renamed, every app back on their desk; and nothing else of them', saved.status === 200 && friend.fields[D.access] === 'Off' && friend.fields[D.name] === 'A. Friend' && !(D.hidden in friend.fields) && friend.fields[D.folder] === 'For you' && saved.body.person.access === 'Off', JSON.stringify(friend.fields))
const wrong = [await ask(oliveAt, 'dataroom', { body: { op: 'save', id: friend.id, access: 'Requested' } }), await ask(oliveAt, 'dataroom', { body: { op: 'save', id: friend.id, access: 'Owner' } }), await ask(oliveAt, 'dataroom', { body: { op: 'save', id: friend.id, email: 'ivy@example.test' } }), await ask(oliveAt, 'dataroom', { body: { op: 'save', id: friend.id, email: 'not one' } }), await ask(oliveAt, 'dataroom', { body: { op: 'save', email: 'not one' } }), await ask(oliveAt, 'dataroom', { body: { op: 'save', id: 'rec00000000000000', name: 'x' } }), await ask(oliveAt, 'dataroom', { body: { op: 'delete', id: friend.id } })]
check('the team cannot make someone a request, give them another’s address or what is not one, change a row that is not there, or delete one', wrong.map((r) => `${r.status} ${r.body.error}`).join(' | ') === '400 access | 400 access | 409 there | 400 email | 400 email | 404 gone | 400 asked' && friend.fields[D.access] === 'Off' && tables[T.dataroom].includes(friend), JSON.stringify(wrong.map((r) => r.text)))
saved = await ask(oliveAt, 'dataroom', { body: { op: 'save', id: friend.id, email: 'Friend@Example.test', access: 'Invited' } })
check('their own address, however it is written, is theirs to keep; invited again, it is noted when', saved.status === 200 && friend.fields[D.access] === 'Invited' && friend.fields[D.email] === 'friend@example.test')

// ---- Their folder's PDFs
const blob = (name) => `${STORE}/documents/${name}`
saved = await ask(oliveAt, 'dataroom', { body: { op: 'file', id: ivy.id, url: blob('term-sheet-abc123.pdf'), filename: 'Term Sheet.pdf' } })
check('a PDF is added to a person’s folder after what it holds; once Airtable has its own copy, the file store’s is deleted', saved.status === 200 && ivy.fields[D.files].length === 2 && ivy.fields[D.files][0].id === 'attDeck0000000001' && ivy.fields[D.files][1].filename === 'Term Sheet.pdf' && !ivy.fields[D.files][1].url.startsWith(STORE) && deleted.join() === blob('term-sheet-abc123.pdf') && saved.body.person.files.map((file) => file.name).join() === 'Deck.pdf,Term Sheet.pdf', JSON.stringify([saved.text, ivy.fields[D.files], deleted]))
const notOurs = []
for (const url of ['https://elsewhere.example.test/documents/a.pdf', `${STORE}/files/a.pdf`, `${STORE}/documents/a.png`, `${STORE}/documents/a.pdf?x=1`, '', null]) notOurs.push(await ask(oliveAt, 'dataroom', { body: { op: 'file', id: ivy.id, url, filename: 'a.pdf' } }))
check('an address that is not a PDF in this site’s own file store is not taken', notOurs.every((r) => r.status === 400 && r.body.error === 'file') && ivy.fields[D.files].length === 2)
got = await ask(ivyAt, 'store')
const second = got.body.dataroom.folder.files[1]
check('it is in their folder the next time their desk is drawn, and is handed to them', got.body.dataroom.folder.files.length === 2 && second.name === 'Term Sheet.pdf' && (await ask(ivyAt, 'dataroom', { query: `?file=${second.id}&view=1` })).status === 200)
saved = await ask(oliveAt, 'dataroom', { body: { op: 'unfile', id: ivy.id, file: 'attDeck0000000001' } })
check('one taken out is out, and the other stays', saved.status === 200 && ivy.fields[D.files].length === 1 && ivy.fields[D.files][0].filename === 'Term Sheet.pdf' && (await ask(ivyAt, 'dataroom', { query: '?file=attDeck0000000001' })).status === 404)
ivy.fields[D.files] = Array.from({ length: S.MOST.files }, (_, at) => ({ id: `attFull${String(at).padStart(10, '0')}`, url: `https://files.example.test/full/${at}.pdf`, filename: `${at}.pdf`, size: 10 }))
saved = await ask(oliveAt, 'dataroom', { body: { op: 'file', id: ivy.id, url: blob('one-more.pdf'), filename: 'One more.pdf' } })
check('a folder holds no more than it may', saved.status === 400 && saved.body.error === 'full' && ivy.fields[D.files].length === S.MOST.files)

// ---- An invitation
const before = mailed.length
saved = await ask(oliveAt, 'dataroom', { body: { op: 'invite', id: omar.id } })
const letter = mailed.at(-1)
check('an invitation is emailed to the address on the row, with where the dataroom is and how they get in; and they are invited from then', saved.status === 200 && saved.body.sent === true && mailed.length === before + 1 && letter.to === 'omar@example.test' && /invit/i.test(letter.subject) && letter.text.includes('https://dataroom.test') && letter.text.includes('omar@example.test') && /Omar, you.re invited/.test(letter.text) && omar.fields[D.access] === 'Invited' && omar.fields[D.invitedBy] === 'Olive', JSON.stringify([saved.text, letter]))
says.mail = false
saved = await ask(oliveAt, 'dataroom', { body: { op: 'invite', id: nora.id } })
check('where the email could not be sent it says so, and they are invited all the same: the invitation can be passed on by hand', saved.status === 502 && saved.body.error === 'mail' && saved.body.person.access === 'Invited' && nora.fields[D.access] === 'Invited')
says.mail = true
const from = process.env.MAIL_FROM
delete process.env.MAIL_FROM
got = await ask(oliveAt, 'dataroom')
saved = await ask(oliveAt, 'dataroom', { body: { op: 'invite', id: friend.id } })
check('where email is not switched on, Settings is told so, and nothing is sent', got.body.mail === false && saved.status === 503 && saved.body.error === 'unset' && mailed.length === before + 1)
process.env.MAIL_FROM = from

// ---- Switched Off
saved = await ask(oliveAt, 'dataroom', { body: { op: 'save', id: ivy.id, access: 'Off' } })
got = await ask(ivyAt, 'store')
check('someone switched Off is out with their next request: their desk is locked, their session ended', saved.status === 200 && got.body.status === 'visitor' && got.body.locked === true && !ivyAt.cookies.shrug_session, got.text)
const ivyStill = as('ivy@example.test')
check('…no door answers the session they had, and nothing of their folder is handed to it', !(await door(ivyStill, 'content')) && (await ask(ivyStill, 'dataroom', { query: `?file=${ivy.fields[D.files][0].id}` })).status === 403)
check('…their row is still on the list, as everyone’s is: nothing was deleted but codes that were used', tables[T.dataroom].includes(ivy) && removed.every((table) => table === 'signIns') && !!memberRow('ivy@example.test'))

// ---- NO_CODE_FOR: an address of the team's, named there, is logged in by the address alone (Dom, 8 Dec: "Just
// allow [one of the team's addresses] so that he can log in using that email (which he owns)": for the days the
// code's email cannot reach it). Nobody else is: not the rest of the team, and not someone invited who is named
const codesNow = tables[T.signIns].length
const mailedNow = mailed.length
const edAt = browser()
got = await ask(edAt, 'start', { body: { email: 'ed@example.test' } })
check('with nobody named, one of the team is emailed six digits in the dataroom as ever, and holds nothing for asking', got.status === 200 && got.body.step === 'inbox' && !edAt.cookies.shrug_session && tables[T.signIns].length === codesNow + 1 && mailed.length === mailedNow + 1, got.text)
process.env.NO_CODE_FOR = ' Olive@Example.test, friend@example.test ,nobody@example.test'
const oliveIn = browser()
const oliveProved = memberRow('olive@example.test').fields[M.confirmed]
got = await ask(oliveIn, 'start', { body: { email: 'Olive@example.test' } })
check('one of the team who is named there is logged in by their address, with no six digits: nothing is emailed, no code is made, and the answer is who they are', got.status === 200 && got.body.step === 'in' && got.body.status === 'member' && got.body.member?.email === 'olive@example.test' && 'dataroom' in got.body && !!oliveIn.cookies.shrug_session && tables[T.signIns].length === codesNow + 1 && mailed.length === mailedNow + 1, got.text.slice(0, 300))
check('…the session it gave opens the doors, as one from six digits does; and nothing is marked as proved by it', (await door(oliveIn, 'content')) && (await door(oliveIn, 'settings')) && memberRow('olive@example.test').fields[M.confirmed] === oliveProved)
const friendIn = browser()
got = await ask(friendIn, 'start', { body: { email: 'friend@example.test' } })
check('someone invited who is named there is not let in by it: being of the team is what it takes, and they are emailed their six digits', got.status === 200 && got.body.step === 'inbox' && !friendIn.cookies.shrug_session && /^\d{6}$/.test(codeTo('friend@example.test')), got.text)
const nobodyIn = browser()
got = await ask(nobodyIn, 'start', { body: { email: 'nobody@example.test' } })
check('…nor an address nobody has heard of: it has asked for access, as any other has', got.status === 200 && got.body.step === 'requested' && !nobodyIn.cookies.shrug_session, got.text)
const beaIn = browser()
process.env.NO_CODE_FOR = 'bea@example.test,una@example.test'
got = await ask(beaIn, 'start', { body: { email: 'bea@example.test' } })
check('…nor one of the team who is blocked, named or not', got.status === 403 && !beaIn.cookies.shrug_session, got.text)
const edAgain = browser()
got = await ask(edAgain, 'start', { body: { email: 'ed@example.test' } })
check('…and one of the team who is not named is still asked for their six digits', !edAgain.cookies.shrug_session && got.body.step !== 'in' && (got.body.step === 'inbox' || got.body.error === 'wait'), got.text)
delete process.env.NO_CODE_FOR

console.log(failed ? `\n${failed} failed` : '\nall passed')
rmSync(out, { recursive: true, force: true })
fileStore.close()
process.exit(failed ? 1 : 0)
