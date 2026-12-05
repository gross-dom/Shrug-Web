// The walls' server (api/wall.ts), checked by itself with nothing real behind it: Airtable, and the address it
// takes a file at, are stood in for here, in memory, and the endpoint is run exactly as Vercel would run it. It
// holds the walls to their rules: who may look at each, post, remove and flag; that a photo from someone on
// Shrug's list is on the wall at once and anyone else's waits, shown to them alone; that a removed photo, and
// one someone has flagged, is not shown them again; how large a picture may be and how many may wait; that
// nobody's address is ever told to anyone; and that a picture which does not arrive leaves no post behind.
//   node tests/wall.mjs
import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-wall-'))
const made = async (from, name) => {
  await build({ entryPoints: [resolve(here, from)], outfile: join(out, `${name}.mjs`), bundle: true, format: 'esm', platform: 'node', logLevel: 'error' })
  return import(pathToFileURL(join(out, `${name}.mjs`)).href)
}
Object.assign(process.env, { AIRTABLE_TOKEN: 'test', SESSION_SECRET: 'a-test-secret' })
// (nothing of a table is kept from one read to the next here: _lib/airtable.ts, `lately`; tests/run.mjs checks it)
process.env.AIRTABLE_KEEP_SECONDS = '0'
const api = await made('../api/wall.ts', 'wall')
const { sessionCookie } = await made('../api/_lib/session.ts', 'session')
const { T, F } = await made('../api/_lib/airtable.ts', 'airtable')
const { PICTURE_MOST, WAITING_MOST, pictureIn } = await made('../shared/wall.ts', 'shared')
const M = F.member
const P = F.photo

// ---- The stand-in for Airtable. It is stricter than the store's other tests need theirs to be, where a
// mistake here would otherwise pass: a Status or a Wall that is not one of the column's choices is refused
// (the real one, asked to typecast, would quietly add a new choice), as is writing to the column Airtable
// fills in itself (Posted), a link to a member who is not there, and a column Photos does not have. And the
// address of a picture is a new one every time a row is read, as Airtable's are good for a couple of hours.
// (Blocked is here because who is asking is looked up in it too, _lib/who.ts: it is empty, so nobody is)
const tables = { [T.members]: [], [T.photos]: [], [T.blocked]: [] }
const CHOICES = { [P.status]: ['Waiting', 'Approved', 'Removed'], [P.wall]: ['Photo Booth', 'Zoom'] }
const WRITTEN = [P.email, P.status, P.wall, P.name, P.member, P.flaggedBy]
let count = 0
let clock = Date.parse('2026-12-02T09:00:00.000Z')
let reads = 0
/** Every request made of Airtable, and every file it was handed. */
const asked = []
const uploads = []
const bases = new Set()
/** What Airtable can be made to do wrong. */
const airtable = { refusesUploads: false, losesUploads: false, refusesDeletes: false, refusesChanges: false }
const rec = (table, fields) => {
  const row = { id: `rec${String(++count).padStart(14, '0')}`, createdTime: new Date((clock += 60_000)).toISOString(), fields: { ...fields } }
  if (table === T.photos) row.fields[P.posted] = row.createdTime
  tables[table].push(row)
  return row
}
/** A row as Airtable hands it over: a file it keeps is at an address made for this reading. */
const asRead = (row) => ({
  id: row.id,
  createdTime: row.createdTime,
  fields: Object.fromEntries(
    Object.entries(row.fields).map(([field, value]) => [
      field,
      Array.isArray(value) && value[0]?.base64
        ? value.map((file) => ({
            id: file.id,
            url: `https://files.example.test/${++reads}/${file.id}/${file.filename}`,
            filename: file.filename,
            type: file.type,
            size: file.size,
            ...(file.thumbs ? { thumbnails: { small: { url: `https://files.example.test/${reads}/${file.id}/small` }, large: { url: `https://files.example.test/${reads}/${file.id}/large` } } } : {}),
          }))
        : value,
    ]),
  ),
})
const sound = (fields) => Object.entries(fields).every(([field, value]) => WRITTEN.includes(field) && (!CHOICES[field] || CHOICES[field].includes(value)) && (field !== P.member || (Array.isArray(value) && value.every((id) => tables[T.members].some((row) => row.id === id)))))
const answer = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  const method = init.method ?? 'GET'
  if (init.headers?.Authorization !== 'Bearer test') return answer({ error: { type: 'AUTHENTICATION_REQUIRED' } }, 401)
  if (url.host === 'api.airtable.com') {
    const [, , base, table, id] = url.pathname.split('/')
    bases.add(base)
    asked.push({ method, table })
    const rows = tables[table]
    if (!rows) return answer({ error: 'NOT_FOUND' }, 404)
    if (method === 'GET' && id) {
      const row = rows.find((r) => r.id === id)
      return row ? answer(asRead(row)) : answer({ error: 'NOT_FOUND' }, 404)
    }
    if (method === 'GET') {
      // (a hundred at a time, as Airtable hands them over)
      const from = Number(url.searchParams.get('offset') ?? 0)
      return answer({ records: rows.slice(from, from + 100).map(asRead), ...(rows.length > from + 100 ? { offset: String(from + 100) } : {}) })
    }
    // (the walls write to Photos and to nothing else)
    if (table !== T.photos) return answer({ error: { type: 'INVALID_PERMISSIONS' } }, 403)
    if (method === 'DELETE') {
      if (airtable.refusesDeletes) return answer({ error: { type: 'SERVER_ERROR' } }, 500)
      const at = rows.findIndex((r) => r.id === id)
      if (at >= 0) rows.splice(at, 1)
      return answer({ deleted: true, id })
    }
    const body = JSON.parse(init.body)
    if (!body.records.every((r) => sound(r.fields))) return answer({ error: { type: 'INVALID_VALUE_FOR_COLUMN' } }, 422)
    if (method === 'POST') return answer({ records: body.records.map((r) => asRead(rec(table, r.fields))) })
    if (method === 'PATCH') {
      if (airtable.refusesChanges) return answer({ error: { type: 'SERVER_ERROR' } }, 500)
      return answer({
        records: body.records.map((r) =>
          asRead(
            Object.assign(
              rows.find((x) => x.id === r.id),
              { fields: { ...rows.find((x) => x.id === r.id).fields, ...r.fields } },
            ),
          ),
        ),
      })
    }
  }
  if (url.host === 'content.airtable.com') {
    // A file put in an attachment column, as Airtable documents the call: POST /v0/<base>/<row>/<column>/uploadAttachment
    // with { contentType, file (base64), filename }, five megabytes of file at the most
    const at = /^\/v0\/(app[A-Za-z0-9]{14})\/(rec[A-Za-z0-9]{14})\/(fld[A-Za-z0-9]{14})\/uploadAttachment$/.exec(url.pathname)
    const body = (() => {
      try {
        return JSON.parse(init.body)
      } catch {
        return {}
      }
    })()
    uploads.push({ path: url.pathname, method, body })
    if (!at || method !== 'POST' || init.headers['Content-Type'] !== 'application/json') return answer({ error: 'NOT_FOUND' }, 404)
    bases.add(at[1])
    if (airtable.refusesUploads) return answer({ error: { type: 'SERVER_ERROR' } }, 500)
    const row = tables[T.photos].find((r) => r.id === at[2])
    if (!row || at[3] !== P.picture) return answer({ error: 'NOT_FOUND' }, 404)
    if (Object.keys(body).sort().join() !== 'contentType,file,filename' || typeof body.contentType !== 'string' || typeof body.filename !== 'string' || typeof body.file !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.file)) return answer({ error: { type: 'INVALID_REQUEST' } }, 422)
    const size = Buffer.from(body.file, 'base64').length
    if (size > 5 * 1024 * 1024) return answer({ error: { type: 'REQUEST_TOO_LARGE' } }, 413)
    if (!airtable.losesUploads) row.fields[at[3]] = [...(row.fields[at[3]] ?? []), { id: `att${String(uploads.length).padStart(14, '0')}`, filename: body.filename, type: body.contentType, size, base64: body.file, thumbs: true }]
    return answer(asRead(row))
  }
  throw new Error(`unexpected request to ${url.host}`)
}

// ---- Who there is. Two on Shrug's list (a Founder and an LP) and one of Shrug's own team; two members who are
// not on it, one of whom has no name at all; and someone who was a member and is in Members no longer.
const ada = rec(T.members, { [M.name]: 'Ada Example', [M.email]: 'Ada@Example.test', [M.role]: ['Founder'], [M.displayName]: 'Ada E.', [M.picture]: [{ id: 'attFace', url: 'https://files.example.test/face-3.png', filename: 'face-3.png', type: 'image/png' }] })
const lee = rec(T.members, { [M.name]: 'Lee Example', [M.email]: 'lee@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 1'] })
const tess = rec(T.members, { [M.name]: 'Tess Example', [M.email]: 'tess@example.test', [M.role]: ['Team'] })
const sam = rec(T.members, { [M.email]: 'sam@elsewhere.test', [M.displayName]: 'Sam', [M.picture]: [{ id: 'attSam', url: 'https://files.example.test/sam-full.jpg', filename: 'photo.jpg', type: 'image/jpeg', thumbnails: { large: { url: 'https://files.example.test/sam-large.jpg' } } }] })
const vera = rec(T.members, { [M.email]: 'vera@elsewhere.test' })
const ADDRESSES = ['ada@example.test', 'lee@example.test', 'tess@example.test', 'sam@elsewhere.test', 'vera@elsewhere.test', 'gone@elsewhere.test']
const cookies = Object.fromEntries(['ada', 'lee', 'tess', 'sam', 'vera', 'gone'].map((who, n) => [who, sessionCookie(ADDRESSES[n], 'text').split(';')[0]]))
cookies.forged = cookies.ada.replace(/\.[^.]+$/, '.bm90LXRoZS1zZXJ2ZXJz')

// ---- Asking
let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`)
}
/** Everything the server has answered, as it was sent: no address may be in any of it. */
const said = []
async function call(who, method, { query = '', body } = {}) {
  const headers = { 'content-type': 'application/json' }
  if (cookies[who]) headers.cookie = cookies[who]
  const res = await api[method](new Request(`https://store.test/api/wall${query}`, { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }))
  const text = await res.text()
  said.push(text)
  return { status: res.status, body: JSON.parse(text), headers: res.headers }
}
const look = async (who, wall = 'booth') => (await call(who, 'GET', { query: `?wall=${wall}` })).body.posts
const ids = (posts) => posts.map((post) => post.id).join(' ')
/** A picture that begins as a file of its kind does, with something after: `fill` makes one unlike another. */
const HEADS = { jpeg: [0xff, 0xd8, 0xff, 0xe0], png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], webp: [0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50] }
const picture = (kind = 'jpeg', fill = 1, bytes = 600) => `data:image/${kind};base64,${Buffer.concat([Buffer.from(HEADS[kind]), Buffer.alloc(bytes - HEADS[kind].length, fill)]).toString('base64')}`
const send = (who, photo, wall = 'booth') => call(who, 'POST', { body: { wall, photo } })
const photos = () => tables[T.photos]
const rowOf = (id) => photos().find((row) => row.id === id)
const writes = () => asked.filter((a) => a.method !== 'GET').length
/** Shrug, in Airtable: changes a photo's Status there. */
const shrugSets = (id, status) => void (rowOf(id).fields[P.status] = status)

// ---- Looking, with nothing posted yet
let got = await call('nobody', 'GET', { query: '?wall=booth' })
check('a visitor may look at Photo Booth’s wall, which is empty to begin with; and the answer is not to be kept', got.status === 200 && got.body.wall === 'booth' && Array.isArray(got.body.posts) && got.body.posts.length === 0 && got.headers.get('cache-control') === 'no-store', JSON.stringify(got))
let before = asked.length
got = await call('nobody', 'GET', { query: '?wall=zoom' })
check('the Zoom wall is for someone with an account: a visitor is asked to sign in, and nothing is read for them', got.status === 401 && got.body.error === 'anon' && !('posts' in got.body) && asked.length === before, JSON.stringify(got))
got = await call('sam', 'GET', { query: '?wall=zoom' })
check('and any member may look at it, on Shrug’s list or not', got.status === 200 && got.body.wall === 'zoom' && got.body.posts.length === 0, JSON.stringify(got))
check('a wall that is neither of the two is not a wall', (await call('ada', 'GET', { query: '?wall=everything' })).status === 400 && (await call('ada', 'GET')).status === 400)

// ---- Posting
before = asked.length
got = await send('nobody', picture())
const byNobody = [got, await call('nobody', 'POST', { body: { remove: 'rec00000000000001' } }), await call('nobody', 'POST', { body: { flag: 'rec00000000000001' } }), await send('forged', picture())]
check('a visitor posts, removes and flags nothing: each is asked to sign in, and Airtable is not so much as read', byNobody.every((r) => r.status === 401 && r.body.error === 'anon') && asked.length === before && photos().length === 0, JSON.stringify(byNobody))
got = await send('gone', picture())
check('nor does a session whose member is no longer in Members', got.status === 401 && got.body.error === 'anon' && photos().length === 0, JSON.stringify(got))

const samSent = picture('jpeg', 2)
got = await send('sam', samSent)
const samFirst = got.body.post
let row = photos()[0]
check(
  'someone who is not on Shrug’s list posts a photo, and it waits: they are told it is theirs and waiting',
  got.status === 200 && got.body.ok === true && samFirst.mine === true && samFirst.waiting === true && samFirst.name === 'Sam' && samFirst.id === row.id && /^https:\/\/files\.example\.test\//.test(samFirst.src),
  JSON.stringify(got),
)
check(
  'its row in Photos says who posted it, the name shown with it, their row, the wall, and that it is Waiting',
  photos().length === 1 && row.fields[P.email] === 'sam@elsewhere.test' && row.fields[P.name] === 'Sam' && JSON.stringify(row.fields[P.member]) === JSON.stringify([sam.id]) && row.fields[P.wall] === 'Photo Booth' && row.fields[P.status] === 'Waiting',
  JSON.stringify(row.fields),
)
check(
  'and has the picture on it, as it was sent: one file, a JPEG, put there by Airtable’s upload call with the kind, the base64 and a name',
  row.fields[P.picture]?.length === 1 &&
    row.fields[P.picture][0].type === 'image/jpeg' &&
    `data:image/jpeg;base64,${row.fields[P.picture][0].base64}` === samSent &&
    uploads.length === 1 &&
    uploads[0].method === 'POST' &&
    uploads[0].path.endsWith(`/${row.id}/${P.picture}/uploadAttachment`) &&
    uploads[0].body.contentType === 'image/jpeg' &&
    uploads[0].body.filename === 'photo.jpg',
  JSON.stringify(uploads.map((u) => [u.path, u.method, u.body.contentType, u.body.filename])),
)

// ---- A waiting photo is its poster's alone
let seen = { sam: await look('sam'), nobody: await look('nobody'), ada: await look('ada'), lee: await look('lee'), vera: await look('vera'), tess: await look('tess') }
check('a waiting photo is listed to whoever posted it, marked as waiting and as theirs', seen.sam.length === 1 && seen.sam[0].id === samFirst.id && seen.sam[0].waiting === true && seen.sam[0].mine === true, JSON.stringify(seen.sam))
check(
  'and to nobody else: not a visitor, not another member, not someone on Shrug’s list, not one of Shrug’s team',
  [seen.nobody, seen.ada, seen.lee, seen.vera, seen.tess].every((posts) => posts.length === 0),
  JSON.stringify(seen),
)

// ---- Someone on Shrug's list
got = await send('ada', picture('png', 3))
const adaFirst = got.body.post
row = rowOf(adaFirst.id)
check(
  'someone on Shrug’s list posts a photo, and it is Approved at once: they are told it is theirs and not waiting',
  got.status === 200 && adaFirst.mine === true && adaFirst.waiting === false && row.fields[P.status] === 'Approved' && row.fields[P.email] === 'Ada@Example.test' && row.fields[P.picture][0].type === 'image/png' && row.fields[P.picture][0].filename === 'photo.png',
  JSON.stringify([got.body, row.fields[P.status]]),
)
seen = { sam: await look('sam'), nobody: await look('nobody'), ada: await look('ada'), lee: await look('lee') }
check('it is on the wall for everyone, a visitor too; and it is its poster’s own to nobody but them', [seen.nobody, seen.lee].every((posts) => ids(posts) === adaFirst.id && posts[0].mine === false && posts[0].waiting === false) && ids(seen.ada) === adaFirst.id && seen.ada[0].mine === true, JSON.stringify(seen))
check('whoever has a photo waiting is shown it with the others, newest first', ids(seen.sam) === `${adaFirst.id} ${samFirst.id}` && seen.sam[1].waiting === true && seen.sam[0].waiting === false, JSON.stringify(seen.sam))
check(
  'a post says its display name, the picture of whoever posted it, when, and Airtable’s own small copy of the photo; and nothing else',
  Object.keys(seen.nobody[0]).sort().join() === 'at,id,mine,name,picture,src,thumb,waiting' && seen.nobody[0].name === 'Ada E.' && JSON.stringify(seen.nobody[0].picture) === '{"face":"face-3"}' && seen.nobody[0].at === row.createdTime && /\/large$/.test(seen.nobody[0].thumb),
  JSON.stringify(seen.nobody[0]),
)
got = await send('tess', picture('webp', 4))
const tessFirst = got.body.post
check('one of Shrug’s team is on the list too: theirs is Approved at once. And a WebP is taken, as a JPEG and a PNG are', got.status === 200 && tessFirst.waiting === false && rowOf(tessFirst.id).fields[P.status] === 'Approved' && rowOf(tessFirst.id).fields[P.picture][0].filename === 'photo.webp', JSON.stringify(got))
const twice = [await look('nobody'), await look('nobody')]
check(
  'the address of a picture is read from Airtable each time the wall is: what it was a moment ago is not handed out again',
  twice[0][0].id === twice[1][0].id && twice[0][0].src !== twice[1][0].src && twice[0].every((post) => /^https:\/\/files\.example\.test\/\d+\//.test(post.src)),
  JSON.stringify(twice.map((posts) => posts.map((post) => post.src))),
)

// ---- Shrug approves, in Airtable
shrugSets(samFirst.id, 'Approved')
seen = { sam: await look('sam'), nobody: await look('nobody'), ada: await look('ada') }
check(
  'Shrug approves a waiting photo by changing its Status to Approved, and it is on the wall for everyone, in its place by when it was posted',
  ids(seen.nobody) === `${tessFirst.id} ${adaFirst.id} ${samFirst.id}` && ids(seen.ada) === ids(seen.nobody) && seen.nobody[2].waiting === false && seen.nobody[2].mine === false && seen.sam[2].mine === true && seen.sam[2].waiting === false,
  JSON.stringify(seen.nobody),
)
check('with the picture of whoever posted it, as their row has it now: a photo of theirs, small', seen.nobody[2].name === 'Sam' && JSON.stringify(seen.nobody[2].picture) === '{"url":"https://files.example.test/sam-large.jpg"}', JSON.stringify(seen.nobody[2]))

// ---- A member with no name
got = await send('vera', picture('jpeg', 5))
const veraFirst = got.body.post
shrugSets(veraFirst.id, 'Approved')
seen = { nobody: await look('nobody') }
check(
  'someone with no name of any kind is shown as Someone, with no picture: never as their address',
  veraFirst.name === 'Someone' && rowOf(veraFirst.id).fields[P.name] === 'Someone' && seen.nobody[0].id === veraFirst.id && seen.nobody[0].name === 'Someone' && seen.nobody[0].picture === null,
  JSON.stringify(seen.nobody[0]),
)

// ---- Removing
before = writes()
const notTheirs = [await call('lee', 'POST', { body: { remove: adaFirst.id } }), await call('sam', 'POST', { body: { remove: adaFirst.id } }), await call('tess', 'POST', { body: { remove: adaFirst.id } })]
check(
  'nobody removes anybody else’s photo: not another member, not someone on Shrug’s list, not one of Shrug’s team. They are told there is no such photo of theirs, and nothing is written',
  notTheirs.every((r) => r.status === 404 && r.body.error === 'missing') && rowOf(adaFirst.id).fields[P.status] === 'Approved' && writes() === before,
  JSON.stringify(notTheirs),
)
const noSuch = [await call('sam', 'POST', { body: { remove: 'rec99999999999999' } }), await call('sam', 'POST', { body: { remove: `${samFirst.id}/../x` } }), await call('sam', 'POST', { body: { remove: 7 } }), await call('sam', 'POST', { body: { remove: sam.id } })]
check('nor one that is not there, or anything that is not a photo', noSuch.every((r) => r.status === 404 && r.body.error === 'missing') && writes() === before, JSON.stringify(noSuch))
got = await call('ada', 'POST', { body: { remove: adaFirst.id } })
row = rowOf(adaFirst.id)
check(
  'a member removes their own photo: its Status becomes Removed, and the row is kept for Shrug, with its picture',
  got.status === 200 && got.body.ok === true && !!row && row.fields[P.status] === 'Removed' && row.fields[P.picture].length === 1 && row.fields[P.email] === 'Ada@Example.test',
  JSON.stringify([got, row?.fields[P.status]]),
)
seen = { ada: await look('ada'), nobody: await look('nobody'), sam: await look('sam') }
check(
  'a removed photo is shown to nobody again, whoever posted it included',
  [seen.ada, seen.nobody, seen.sam].every((posts) => !ids(posts).includes(adaFirst.id) && posts.length === 3),
  JSON.stringify(seen.ada),
)
check('and cannot be removed a second time', (await call('ada', 'POST', { body: { remove: adaFirst.id } })).status === 404)
got = await send('sam', picture('jpeg', 6))
const samSecond = got.body.post
got = await call('sam', 'POST', { body: { remove: samSecond.id } })
check('a photo that is still waiting is its poster’s to remove too', samSecond.waiting === true && got.status === 200 && rowOf(samSecond.id).fields[P.status] === 'Removed' && !ids(await look('sam')).includes(samSecond.id), JSON.stringify(got))
shrugSets(tessFirst.id, 'Removed')
seen = { tess: await look('tess'), nobody: await look('nobody') }
check('Shrug removes a photo by changing its Status to Removed, and it is shown to nobody', !ids(seen.tess).includes(tessFirst.id) && !ids(seen.nobody).includes(tessFirst.id) && seen.nobody.length === 2, JSON.stringify(seen.nobody))
shrugSets(tessFirst.id, 'Approved')

// ---- Flagging. On the wall now, newest first: Vera's, Tess's, Sam's first
const untouched = (id) => JSON.stringify(Object.entries(rowOf(id).fields).filter(([field]) => field !== P.flaggedBy))
let was = untouched(tessFirst.id)
got = await call('lee', 'POST', { body: { flag: tessFirst.id } })
check(
  'a member flags a photo that is not their own: their address is added to Flagged by, and nothing else of the row changes',
  got.status === 200 && got.body.ok === true && rowOf(tessFirst.id).fields[P.flaggedBy] === 'lee@example.test' && untouched(tessFirst.id) === was && rowOf(tessFirst.id).fields[P.status] === 'Approved',
  JSON.stringify([got, rowOf(tessFirst.id).fields[P.flaggedBy]]),
)
before = writes()
got = await call('lee', 'POST', { body: { flag: tessFirst.id } })
check('flagging it again adds nothing: an address is there once', got.status === 200 && rowOf(tessFirst.id).fields[P.flaggedBy] === 'lee@example.test' && writes() === before, JSON.stringify(rowOf(tessFirst.id).fields[P.flaggedBy]))
seen = { lee: await look('lee'), nobody: await look('nobody'), tess: await look('tess'), sam: await look('sam') }
check('whoever flagged a photo is not shown it again', !ids(seen.lee).includes(tessFirst.id) && seen.lee.length === 2, JSON.stringify(seen.lee))
check(
  'and it stays on the wall for everyone else: a flag takes nothing off',
  [seen.nobody, seen.tess, seen.sam].every((posts) => ids(posts).includes(tessFirst.id) && posts.length === 3),
  JSON.stringify(seen.nobody),
)
got = await call('sam', 'POST', { body: { flag: tessFirst.id } })
check(
  'a second member’s flag is added under the first, one address to a line',
  got.status === 200 && rowOf(tessFirst.id).fields[P.flaggedBy] === 'lee@example.test\nsam@elsewhere.test' && untouched(tessFirst.id) === was && !ids(await look('sam')).includes(tessFirst.id),
  JSON.stringify(rowOf(tessFirst.id).fields[P.flaggedBy]),
)
before = writes()
got = await call('tess', 'POST', { body: { flag: tessFirst.id } })
check('nobody flags their own photo', got.status === 403 && got.body.error === 'own' && rowOf(tessFirst.id).fields[P.flaggedBy] === 'lee@example.test\nsam@elsewhere.test' && writes() === before, JSON.stringify(got))
got = await send('vera', picture('jpeg', 7))
const veraWaiting = got.body.post
before = writes()
const unseen = [await call('lee', 'POST', { body: { flag: veraWaiting.id } }), await call('lee', 'POST', { body: { flag: adaFirst.id } }), await call('lee', 'POST', { body: { flag: 'rec99999999999999' } }), await call('lee', 'POST', { body: { flag: lee.id } }), await call('lee', 'POST', { body: { flag: null } })]
check(
  'nor a photo they could not have seen: somebody else’s that is waiting, a removed one, one that is not there. Each is the same to them, and nothing is written',
  unseen.every((r) => r.status === 404 && r.body.error === 'missing') && writes() === before && !rowOf(veraWaiting.id).fields[P.flaggedBy],
  JSON.stringify(unseen),
)
// (a list Shrug has tidied by hand, with a comma and a capital, is still read)
rowOf(samFirst.id).fields[P.flaggedBy] = 'Lee@Example.test, tess@example.test'
check(
  'Flagged by is read as it may have been left by hand: any case, a comma for a line',
  !ids(await look('lee')).includes(samFirst.id) && !ids(await look('tess')).includes(samFirst.id) && ids(await look('nobody')).includes(samFirst.id) && (await call('lee', 'POST', { body: { flag: samFirst.id } })).status === 200 && rowOf(samFirst.id).fields[P.flaggedBy] === 'Lee@Example.test, tess@example.test',
)
rowOf(samFirst.id).fields[P.flaggedBy] = ''

// ---- The Zoom wall
got = await send('sam', picture('png', 8), 'zoom')
const samZoom = got.body.post
row = rowOf(samZoom.id)
check(
  'a screenshot added to the Zoom wall is kept as one of that wall’s, and waits as a photo does',
  got.status === 200 && samZoom.waiting === true && samZoom.mine === true && row.fields[P.wall] === 'Zoom' && row.fields[P.status] === 'Waiting' && row.fields[P.picture][0].filename === 'zoom.png',
  JSON.stringify([got.body, row.fields[P.wall]]),
)
got = await send('lee', picture('jpeg', 9), 'zoom')
const leeZoom = got.body.post
seen = { sam: await look('sam', 'zoom'), lee: await look('lee', 'zoom'), vera: await look('vera', 'zoom') }
check(
  'the Zoom wall goes by the same rule: one from someone on Shrug’s list is there for every member at once, a waiting one for whoever added it alone',
  leeZoom.waiting === false && ids(seen.sam) === `${leeZoom.id} ${samZoom.id}` && ids(seen.lee) === leeZoom.id && ids(seen.vera) === leeZoom.id && seen.lee[0].mine === true && seen.vera[0].mine === false,
  JSON.stringify(seen),
)
check('a screenshot is told of with its name and no picture of whoever added it: the Zoom wall shows none', Object.keys(seen.vera[0]).sort().join() === 'at,id,mine,name,src,thumb,waiting' && seen.vera[0].name === 'Lee Example', JSON.stringify(seen.vera[0]))
check('what is on one wall is not on the other', !ids(await look('sam')).includes(samZoom.id) && !ids(await look('sam')).includes(leeZoom.id) && !ids(seen.sam).includes(samFirst.id))
check('and a visitor is told nothing of the Zoom wall, approved or not', (await call('nobody', 'GET', { query: '?wall=zoom' })).status === 401 && (await call('gone', 'GET', { query: '?wall=zoom' })).status === 401 && (await call('forged', 'GET', { query: '?wall=zoom' })).status === 401)
check('a session that is not the server’s own, or whose member is gone, is shown Photo Booth’s wall as a visitor is', ids(await look('forged')) === ids(await look('nobody')) && ids(await look('gone')) === ids(await look('nobody')) && (await look('forged')).every((post) => !post.mine && !post.waiting))

// ---- What is taken for a picture
before = asked.length
const had = photos().length
const sent = uploads.length
const svg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')}`
const notPictures = {
  'a GIF': `data:image/gif;base64,${Buffer.from('GIF89a' + 'x'.repeat(60)).toString('base64')}`,
  'an SVG': svg,
  'a page': `data:text/html;base64,${Buffer.from('<!doctype html><p>hello</p>'.repeat(4)).toString('base64')}`,
  'an address in place of a picture': 'https://example.test/photo.jpg',
  'a PNG that says it is a JPEG': picture('png').replace('image/png', 'image/jpeg'),
  'a page that says it is a PNG': `data:image/png;base64,${Buffer.from('<!doctype html><p>hello</p>'.repeat(4)).toString('base64')}`,
  'base64 that is not base64': 'data:image/jpeg;base64,/9j/4AAQ****SkZJRgABAQ==',
  'base64 cut short': picture().slice(0, -3),
  'a kind with something after it': picture().replace('image/jpeg', 'image/jpeg;charset=utf-8'),
  'nothing at all': '',
  'something that is not text': { photo: true },
}
const refusedAs = {}
for (const [what, photo] of Object.entries(notPictures)) refusedAs[what] = await send('ada', photo)
check(
  'only a JPEG, a PNG or a WebP is taken, and it has to be the kind of file it says it is: anything else is refused, and nothing is kept or sent on',
  Object.values(refusedAs).every((r) => r.status === 400 && r.body.error === 'picture') && photos().length === had && uploads.length === sent,
  JSON.stringify(
    Object.entries(refusedAs)
      .filter(([, r]) => r.status !== 400)
      .map(([what]) => what),
  ),
)
got = await send('ada', picture(), 'everything')
check('and it has to be for one of the two walls', got.status === 400 && got.body.error === 'wall' && (await call('ada', 'POST', { body: { photo: picture() } })).body.error === 'wall' && (await call('ada', 'POST', { body: 'not json' })).body.error === 'wall' && photos().length === had)
check(
  'nothing was asked of Airtable for any of those but who is asking, and whether they are blocked',
  asked.slice(before).every((a) => a.method === 'GET' && (a.table === T.members || a.table === T.blocked)),
  JSON.stringify(asked.slice(before)),
)
const most = picture('jpeg', 10, (PICTURE_MOST * 3) / 4)
const over = picture('jpeg', 10, (PICTURE_MOST * 3) / 4 + 1)
got = await send('ada', over)
check(
  `a picture of more than ${PICTURE_MOST.toLocaleString('en-US')} characters of base64 (1.5 MB of picture) is refused as too large, and nothing is kept or sent on`,
  most.length - 'data:image/jpeg;base64,'.length === PICTURE_MOST && got.status === 413 && got.body.error === 'large' && photos().length === had && uploads.length === sent,
  JSON.stringify([got, most.length]),
)
got = await send('ada', most)
const adaLargest = got.body.post
check('one of exactly that many is taken, whole', got.status === 200 && rowOf(adaLargest.id).fields[P.picture][0].size === (PICTURE_MOST * 3) / 4 && `data:image/jpeg;base64,${rowOf(adaLargest.id).fields[P.picture][0].base64}` === most, JSON.stringify(got.body).slice(0, 200))
const whole = JSON.stringify({ wall: 'booth', photo: most }).length
check('which keeps the whole request under the 4.5 MB Vercel allows one, and the picture under the 5 MB Airtable takes in one upload', whole < 4_500_000 && whole < PICTURE_MOST + 100 && (PICTURE_MOST * 3) / 4 < 5 * 1024 * 1024, String(whole))
check('the page and the server read a picture by the same rule (shared/wall.ts)', pictureIn(picture('webp'))?.type === 'image/webp' && pictureIn(svg) === null && pictureIn(picture('png').replace('image/png', 'image/webp')) === null)
await call('ada', 'POST', { body: { remove: adaLargest.id } })

// ---- How many may wait. Vera has one waiting on Photo Booth's wall
const veras = () => photos().filter((r) => r.fields[P.email] === 'vera@elsewhere.test' && r.fields[P.wall] === 'Photo Booth' && r.fields[P.status] === 'Waiting')
const more = []
// (no more tries than would fill it: were one refused, this says so and does not go round for ever)
while (veras().length < WAITING_MOST && more.length < WAITING_MOST) more.push(await send('vera', picture('jpeg', 20 + more.length)))
check(
  `a member may have ${WAITING_MOST} photos waiting on a wall`,
  WAITING_MOST === 6 && more.length === WAITING_MOST - 1 && more.every((r) => r.status === 200 && r.body.post?.waiting === true) && veras().length === WAITING_MOST && (await look('vera')).filter((post) => post.waiting).length === WAITING_MOST,
  JSON.stringify(more.map((r) => r.status)),
)
before = photos().length
let sentBefore = uploads.length
got = await send('vera', picture('jpeg', 40))
check('one more is refused as full, and nothing is kept or sent on', got.status === 409 && got.body.error === 'full' && photos().length === before && uploads.length === sentBefore, JSON.stringify(got))
got = await send('vera', picture('jpeg', 41), 'zoom')
check('each wall has its own count: the Zoom wall still takes theirs', got.status === 200 && got.body.post.waiting === true, JSON.stringify(got))
check('and somebody else’s count is their own', (await send('sam', picture('jpeg', 42))).status === 200)
await call('vera', 'POST', { body: { remove: more[0].body.post.id } })
got = await send('vera', picture('jpeg', 43))
check('removing one of theirs makes room for another', got.status === 200 && veras().length === WAITING_MOST, JSON.stringify(got))
check('which fills it again', (await send('vera', picture('jpeg', 44))).body.error === 'full')
shrugSets(more[1].body.post.id, 'Approved')
got = await send('vera', picture('jpeg', 45))
check('and so does Shrug approving one', got.status === 200 && veras().length === WAITING_MOST && (await send('vera', picture('jpeg', 46))).body.error === 'full', JSON.stringify(got))
const leePosts = []
for (let n = 0; n <= WAITING_MOST + 1; n++) leePosts.push(await send('lee', picture('jpeg', 60 + n)))
check(
  'someone on Shrug’s list has none waiting, so nothing of theirs is refused as full',
  leePosts.every((r) => r.status === 200 && r.body.post.waiting === false),
  JSON.stringify(leePosts.map((r) => r.status)),
)

// ---- A picture that does not arrive
before = photos().length
const wallWas = ids(await look('nobody'))
// (what goes wrong is written to the server's log, which is kept here and not printed)
const logged = []
const log = console.error
console.error = (...words) => void logged.push(words.join(' '))
airtable.refusesUploads = true
got = await send('sam', picture('jpeg', 70))
check('if Airtable does not take the picture, the post is not made: they are told it did not go, and no row is left behind', got.status === 502 && got.body.error === 'upload' && !('post' in got.body) && photos().length === before, JSON.stringify([got, photos().length - before]))
got = await send('ada', picture('jpeg', 71))
check('nor is one left on the wall from someone on Shrug’s list, whose row was Approved from the start', got.status === 502 && photos().length === before && ids(await look('nobody')) === wallWas && ids(await look('ada')) === wallWas, JSON.stringify(got))
airtable.refusesUploads = false
airtable.losesUploads = true
got = await send('sam', picture('jpeg', 72))
check('the same if Airtable says it took the picture and the row has none', got.status === 502 && got.body.error === 'upload' && photos().length === before, JSON.stringify(got))
airtable.refusesDeletes = true
got = await send('ada', picture('jpeg', 73))
row = photos().at(-1)
check('if the row cannot be taken away again it is marked Removed', got.status === 502 && photos().length === before + 1 && row.fields[P.status] === 'Removed' && !row.fields[P.picture]?.length, JSON.stringify([got, row.fields]))
airtable.refusesChanges = true
got = await send('ada', picture('jpeg', 74))
row = photos().at(-1)
check('and if even that fails, what is left has no picture and so is shown to nobody, on the wall or as waiting', got.status === 502 && photos().length === before + 2 && row.fields[P.status] === 'Approved' && ids(await look('nobody')) === wallWas && ids(await look('ada')) === wallWas, JSON.stringify([got, row.fields]))
got = await send('sam', picture('jpeg', 75))
const orphan = photos().at(-1)
Object.assign(airtable, { losesUploads: false, refusesDeletes: false, refusesChanges: false })
console.error = log
check('each time, what went wrong is in the server’s log, with nobody’s address or picture in it', logged.length === 6 && logged.every((line) => /^wall: a picture did not arrive/.test(line) && !line.includes('@') && !line.includes('base64')), JSON.stringify(logged.map((line) => line.slice(0, 80))))
before = writes()
check(
  'nor is it anything to its poster: not listed, not theirs to remove, not anybody’s to flag',
  orphan.fields[P.status] === 'Waiting' && !ids(await look('sam')).includes(orphan.id) && (await call('sam', 'POST', { body: { remove: orphan.id } })).status === 404 && (await call('lee', 'POST', { body: { flag: orphan.id } })).status === 404 && writes() === before,
)
// (Sam has one that waits on Photo Booth's wall, and that row with no picture: it is not one of the six)
const sams = () => photos().filter((r) => r.fields[P.email] === 'sam@elsewhere.test' && r.fields[P.wall] === 'Photo Booth' && r.fields[P.status] === 'Waiting' && r.fields[P.picture]?.length)
const samMore = []
while (sams().length < WAITING_MOST && samMore.length < WAITING_MOST) samMore.push(await send('sam', picture('jpeg', 80 + samMore.length)))
check('and it does not count as one of theirs that wait', samMore.every((r) => r.status === 200) && sams().length === WAITING_MOST && (await send('sam', picture('jpeg', 99))).body.error === 'full', JSON.stringify(samMore.map((r) => r.status)))
const byHand = rec(T.photos, { [P.email]: 'ada@example.test', [P.name]: 'Ada E.', [P.member]: [ada.id], [P.wall]: 'Photo Booth', [P.status]: 'Approved' })
check('a row Shrug has begun by hand, Approved and with no picture yet, is not on the wall', !ids(await look('nobody')).includes(byHand.id) && !ids(await look('ada')).includes(byHand.id))

// ---- Whose a post is, and what is told of it
const moved = rec(T.photos, { [P.email]: 'sam.old@elsewhere.test', [P.name]: 'Sam', [P.member]: [sam.id], [P.wall]: 'Photo Booth', [P.status]: 'Waiting', [P.picture]: [{ id: 'attMoved', filename: 'photo.jpg', type: 'image/jpeg', size: 600, base64: picture().split(',')[1] }] })
const unlinked = rec(T.photos, { [P.email]: 'SAM@elsewhere.test', [P.name]: 'Sam', [P.wall]: 'Photo Booth', [P.status]: 'Waiting', [P.picture]: [{ id: 'attUnlinked', filename: 'photo.jpg', type: 'image/jpeg', size: 600, base64: picture().split(',')[1] }] })
const nobodys = rec(T.photos, { [P.name]: 'Shrug', [P.wall]: 'Photo Booth', [P.status]: 'Approved', [P.picture]: [{ id: 'attNobodys', filename: 'photo.jpg', type: 'image/jpeg', size: 600, base64: picture().split(',')[1] }] })
seen = { sam: await look('sam'), vera: await look('vera'), nobody: await look('nobody') }
check('a post is a member’s own by the link to their row or by their address, whichever is there, in any case', seen.sam.find((post) => post.id === moved.id)?.mine === true && seen.sam.find((post) => post.id === unlinked.id)?.mine === true && !ids(seen.vera).includes(moved.id) && !ids(seen.vera).includes(unlinked.id))
check(
  'one that is nobody’s (a row of Shrug’s own, with no address and no member) is on the wall with its name, no picture of anyone, and is nobody’s to remove',
  seen.nobody[0].id === nobodys.id && seen.nobody[0].name === 'Shrug' && seen.nobody[0].picture === null && seen.sam[0].mine === false && (await call('vera', 'POST', { body: { remove: nobodys.id } })).status === 404 && (await call('vera', 'POST', { body: { flag: nobodys.id } })).status === 200,
)
check('a photo with no small copy yet (Airtable makes them a moment after) is told of without one', !('thumb' in seen.nobody[0]) && 'thumb' in seen.nobody[1], JSON.stringify(seen.nobody[0]))
tables[T.members].splice(tables[T.members].indexOf(tess), 1)
seen = { nobody: await look('nobody') }
check(
  'a photo whose poster is no longer in Members stays on the wall, with the name it was posted under and no picture of them',
  seen.nobody.find((post) => post.id === tessFirst.id)?.name === 'Tess Example' && seen.nobody.find((post) => post.id === tessFirst.id).picture === null,
  JSON.stringify(seen.nobody.find((post) => post.id === tessFirst.id)),
)
// (more photos than Airtable hands over at once)
for (let n = 0; n < 120; n++) rec(T.photos, { [P.name]: 'Shrug', [P.wall]: 'Zoom', [P.status]: 'Approved', [P.picture]: [{ id: `attMany${n}`, filename: 'zoom.jpg', type: 'image/jpeg', size: 600, base64: picture().split(',')[1] }] })
seen = { lee: await look('lee', 'zoom') }
check('a wall is every approved post, however many pages Airtable hands them over in, newest first', seen.lee.length === 121 && seen.lee.at(-1).id === leeZoom.id && seen.lee.every((post, n) => n === 0 || post.at <= seen.lee[n - 1].at), String(seen.lee.length))

// ---- No address, anywhere
const everything = said.join('\n')
check(
  'nothing the server answered, to anyone, has an address in it: not a member’s, not in any case, not so much as an @',
  said.length > 100 && !everything.includes('@') && ADDRESSES.every((address) => !everything.toLowerCase().includes(address)) && !everything.toLowerCase().includes('elsewhere.test'),
  String(said.length),
)
check('nor a member’s row, anybody’s Flagged by, or a Status as Airtable has it', [ada.id, lee.id, sam.id, vera.id].every((id) => !everything.includes(id)) && !/flag|Waiting|Approved|Removed/.test(everything))
check('every request went to the one base, with the server’s token; and nothing was written to any table but Photos', bases.size === 1 && asked.every((a) => a.method === 'GET' || a.table === T.photos), JSON.stringify([...bases]))
check('it is asked by GET and POST alone', Object.keys(api).sort().join() === 'GET,POST')

rmSync(out, { recursive: true, force: true })
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
