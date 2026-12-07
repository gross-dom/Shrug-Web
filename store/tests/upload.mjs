// Uploads from Settings (api/upload.ts; what can be uploaded, shared/uploads.ts), checked by themselves: the
// endpoint is run as Vercel would run it, with a stand-in where Airtable is, and a made-up token where the file
// store's is. Nothing is sent to the file store by this door (it signs a leave to upload with the store's
// token, on the server), and that is held too: the only place asked is the stand-in Airtable. Held here: leave
// is the team's and nobody else's, and everybody else is refused alike; with no store linked the team is told
// so; only a picture (JPEG, PNG, WebP, GIF) up to 25 MB, at pictures/…, and a PDF up to 80 MB, at files/…, are
// given leave, and the leave says so to the store, with a random suffix and nothing written over; anything
// else is refused in words the desk can say; and a call back from the store, which this door never asks for,
// is refused.
//   node tests/upload.mjs
import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-upload-'))
// (the file store's package reaches for Node's own modules by `require`, which a bundle in ESM is given here)
await build({ entryPoints: ['api/upload.ts', 'api/_lib/session.ts', 'api/_lib/airtable.ts', 'shared/uploads.ts'].map((from) => resolve(here, '..', from)), outdir: out, outbase: resolve(here, '..'), bundle: true, splitting: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' }, banner: { js: "import { createRequire as madeRequire } from 'node:module'; const require = madeRequire(import.meta.url);" } })
const made = (name) => import(pathToFileURL(join(out, `${name}.mjs`)).href)
Object.assign(process.env, { AIRTABLE_TOKEN: 'test', SESSION_SECRET: 'a-test-secret', TZ: 'UTC' })
process.env.AIRTABLE_KEEP_SECONDS = '0'
delete process.env.BLOB_READ_WRITE_TOKEN
const api = await made('api/upload')
const { sessionCookie } = await made('api/_lib/session')
const { T, F } = await made('api/_lib/airtable')
const { UPLOADS, kindOfPath, uploadPath } = await made('shared/uploads')
// (the store's own reading of a leave, from the same package the desk uses)
const { getPayloadFromClientToken } = await import(pathToFileURL(resolve(here, '../../node_modules/@vercel/blob/dist/client.js')).href)

// ---- The stand-ins
const now = Date.now()
const tables = Object.fromEntries(Object.values(T).map((id) => [id, []]))
let rowsMade = 0
const rec = (table, fields) => {
  const row = { id: `rec${String(++rowsMade).padStart(14, '0')}`, createdTime: new Date(now - 90 * 864e5).toISOString(), fields: { ...fields } }
  tables[table].push(row)
  return row
}
const elsewhere = []
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  if (url.host !== 'api.airtable.com' || (init.method ?? 'GET') !== 'GET') {
    elsewhere.push(`${init.method ?? 'GET'} ${url.host}`)
    throw new Error(`unexpected request to ${url.host}`)
  }
  const table = url.pathname.split('/')[3]
  return new Response(JSON.stringify({ records: tables[table] ?? [] }), { headers: { 'content-type': 'application/json' } })
}
const M = F.member
const proved = new Date(now - 30 * 864e5).toISOString()
rec(T.members, { [M.name]: 'Olive Owner', [M.email]: 'olive@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Ed Editor', [M.email]: 'ed@example.test', [M.role]: ['Team'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Otto Example', [M.email]: 'otto@example.test', [M.role]: ['Owner'] })
rec(T.members, { [M.name]: 'Lee Example', [M.email]: 'lee@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 1'], [M.confirmed]: proved })
rec(T.members, { [M.email]: 'morgan@example.test', [M.displayName]: 'Morgan Member' })
rec(T.members, { [M.name]: 'Bea Blocked', [M.email]: 'bea@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.blocked, { [F.blocked.entry]: 'bea@example.test' })

// ---- Asking
let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`)
}
const cookieOf = (email) => sessionCookie(email, 'text').split(';')[0]
const WHO = { olive: cookieOf('olive@example.test'), ed: cookieOf('ed@example.test'), otto: cookieOf('otto@example.test'), lp: cookieOf('lee@example.test'), member: cookieOf('morgan@example.test'), blocked: cookieOf('bea@example.test'), gone: cookieOf('nobody@example.test'), forged: 'shrug_session=bm90LWEtc2Vzc2lvbg.forged' }
const NOBODY_ELSE = [null, 'forged', 'gone', 'member', 'lp', 'otto', 'blocked']
/** Asks for leave to upload, as the store's client asks: a path, and what the desk says the file is. */
const leave = (pathname, said) => ({ type: 'blob.generate-client-token', payload: { pathname, clientPayload: said === undefined ? null : JSON.stringify(said), multipart: false } })
async function ask(who, body) {
  const said = []
  const loud = console.error
  console.error = (...words) => said.push(words.map(String).join(' '))
  try {
    const res = await api.POST(new Request('https://store.test/api/upload', { method: 'POST', headers: { ...(who ? { cookie: WHO[who] } : {}), 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) }))
    const text = await res.text()
    return { status: res.status, text, body: JSON.parse(text), headers: [...res.headers].map(([name, value]) => `${name}: ${value}`).sort().join(' | '), said }
  } finally {
    console.error = loud
  }
}
const MB = 1024 * 1024
const PICTURE = leave('pictures/a-wallpaper.jpg', { type: 'image/jpeg', size: 2 * MB })
const PDF = leave('files/a-title.pdf', { type: 'application/pdf', size: 40 * MB })

check('only GET is not answered here: the door is POST alone', typeof api.POST === 'function' && api.GET === undefined)
check('what can be uploaded is pictures up to 25 MB and PDFs up to 80 MB', UPLOADS.picture.most === 25 * MB && UPLOADS.file.most === 80 * MB && UPLOADS.picture.types.join(' ') === 'image/jpeg image/png image/webp image/gif' && UPLOADS.file.types.join(' ') === 'application/pdf')
check('…a file is kept under its kind’s folder, by its name in small letters', uploadPath('picture', 'Steve Jobs (final).JPG', 'jpg') === 'pictures/steve-jobs-final.jpg' && uploadPath('file', 'The Book.pdf', 'pdf') === 'files/the-book.pdf' && uploadPath('file', '….pdf', 'pdf') === 'files/upload.pdf')
check('…and a path is one kind or none', kindOfPath('pictures/a.png') === 'picture' && kindOfPath('files/a.pdf') === 'file' && kindOfPath('files/a.png') === null && kindOfPath('pictures/a.pdf') === null && kindOfPath('../a.jpg') === null && kindOfPath('pictures/../../a.jpg') === null && kindOfPath('elsewhere/a.jpg') === null)

// ---- Who is answered, with no store linked
const refusals = []
for (const who of NOBODY_ELSE) refusals.push({ who, ...(await ask(who, PICTURE)) })
check('leave to upload is the team’s: nobody else is answered (a visitor, a forged session, a session with no row, a member, an LP, an Owner who is not of the team, one of the team who is blocked)', refusals.every((r) => r.status === 403), JSON.stringify(refusals.map((r) => [r.who, r.status])))
check('…each is told the same thing, which is what the team’s other doors say', refusals.every((r) => r.text === '{"error":"forbidden"}' && r.headers === refusals[0].headers), JSON.stringify(refusals.map((r) => r.text)))
let got = await ask('olive', PICTURE)
check('with no file store linked, the team is told uploads are not set up', got.status === 503 && got.text === '{"error":"unset"}', got.text)
got = await ask('member', PICTURE)
check('…and anyone else is still told only that they are refused', got.status === 403 && got.text === '{"error":"forbidden"}', got.text)

// ---- With a store linked (a made-up token: nothing is asked of the store)
process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_teststore0001_notarealsecret'
const leaves = []
for (const who of ['olive', 'ed']) {
  for (const body of [PICTURE, PDF, leave('pictures/no-word-of-it.webp')]) leaves.push({ who, path: body.payload.pathname, ...(await ask(who, body)) })
}
check('an Owner and an Editor are each given leave, for a picture and for a PDF, said or unsaid', leaves.every((r) => r.status === 200 && r.body.type === 'blob.generate-client-token' && typeof r.body.clientToken === 'string' && r.body.clientToken.startsWith('vercel_blob_client_teststore0001_')), JSON.stringify(leaves.map((r) => [r.who, r.status, r.text.slice(0, 60)])))
const pay = (r) => getPayloadFromClientToken(r.body.clientToken)
const picture = pay(leaves[0])
const pdf = pay(leaves[1])
check('…the leave for a picture is for that path, pictures alone, at most 25 MB, with a random suffix and nothing written over', picture.pathname === 'pictures/a-wallpaper.jpg' && picture.allowedContentTypes.join(' ') === 'image/jpeg image/png image/webp image/gif' && picture.maximumSizeInBytes === 25 * MB && picture.addRandomSuffix === true && picture.allowOverwrite === false, JSON.stringify(picture))
check('…the leave for a PDF is for that path, PDFs alone, at most 80 MB, the same way', pdf.pathname === 'files/a-title.pdf' && pdf.allowedContentTypes.join(' ') === 'application/pdf' && pdf.maximumSizeInBytes === 80 * MB && pdf.addRandomSuffix === true && pdf.allowOverwrite === false, JSON.stringify(pdf))
check('…it lasts minutes, not days, and the store is asked to call back to nobody', picture.validUntil > Date.now() && picture.validUntil <= Date.now() + 11 * 60 * 1000 && !picture.onUploadCompleted, JSON.stringify(picture))

const NOT = [
  ['a picture said to be 26 MB', leave('pictures/big.jpg', { type: 'image/jpeg', size: 26 * MB }), 'large'],
  ['a PDF said to be 81 MB', leave('files/big.pdf', { type: 'application/pdf', size: 81 * MB }), 'large'],
  ['a size that is not one', leave('files/big.pdf', { type: 'application/pdf', size: 'small' }), 'large'],
  ['a picture said to be a PDF', leave('pictures/a.jpg', { type: 'application/pdf', size: MB }), 'kind'],
  ['a PDF said to be a page', leave('files/a.pdf', { type: 'text/html', size: MB }), 'kind'],
  ['a page', leave('pictures/a.html', { type: 'text/html', size: MB }), 'kind'],
  ['a picture that is a drawing in code', leave('pictures/a.svg', { type: 'image/svg+xml', size: MB }), 'kind'],
  ['a PDF in the pictures’ folder', leave('pictures/a.pdf', { type: 'application/pdf', size: MB }), 'kind'],
  ['a picture in the files’ folder', leave('files/a.png', { type: 'image/png', size: MB }), 'kind'],
  ['somewhere else in the store', leave('settings/a.jpg', { type: 'image/jpeg', size: MB }), 'kind'],
  ['a path that climbs out', leave('pictures/../settings.jpg', { type: 'image/jpeg', size: MB }), 'kind'],
  ['a path with no folder', leave('a.jpg', { type: 'image/jpeg', size: MB }), 'kind'],
]
const refused = []
for (const [name, body, error] of NOT) refused.push({ name, error, ...(await ask('olive', body)) })
check(`anything but a picture or a PDF of its size, in its folder, is refused in words the desk can say (${NOT.length} ways)`, refused.every((r) => r.status === 400 && r.body.error === r.error && !r.body.clientToken), JSON.stringify(refused.filter((r) => !(r.status === 400 && r.body.error === r.error)).map((r) => [r.name, r.status, r.text])))
const odd = [await ask('olive', 'not json'), await ask('olive', { type: 'blob.upload-completed', payload: { blob: { url: 'https://example.com/a.jpg', pathname: 'pictures/a.jpg' } } }), await ask('olive', { type: 'blob.generate-client-token' })]
check('…and what is not a request for leave (not JSON, a call back from the store, no path) is refused', odd.every((r) => r.status === 400 && r.text === '{"error":"asked"}'), JSON.stringify(odd.map((r) => [r.status, r.text])))
got = await ask('lp', PICTURE)
check('with a store linked, anyone not of the team is refused as before, and told nothing of it', got.status === 403 && got.text === '{"error":"forbidden"}', got.text)
check('nothing was asked of anywhere but Airtable: the store is never called by this door', elsewhere.length === 0, elsewhere.join(' | '))

rmSync(out, { recursive: true, force: true })
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
