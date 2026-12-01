// What the server takes of what people do on the site (api/event.ts), and what it keeps of it (api/_lib/events.ts),
// checked by itself: the endpoint is run as Vercel would run it, with a stand-in where its Postgres is
// (tests/database.mjs). It holds the list of events (shared/events.ts) to what it says: only the events on it
// are taken, saying only what each may say, at a level the request can vouch for; and it holds what is kept
// to that and no more: a row to an event, in one statement for a batch, with nothing in it of who sent it.
// With no database, or one that is down, the answer is the same and nothing is thrown.
//   node tests/event.mjs      (npm test runs it after the rest)
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { database } from './database.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-event-'))
// (built together, in pieces that share what they have in common: the endpoint and these checks have the one events store between them)
await build({ entryPoints: ['api/event.ts', 'api/_lib/events.ts', 'api/_lib/session.ts', 'shared/events.ts'].map((from) => resolve(here, '..', from)), outdir: out, outbase: resolve(here, '..'), bundle: true, splitting: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' } })
const made = (name) => import(pathToFileURL(join(out, `${name}.mjs`)).href)
Object.assign(process.env, { SESSION_SECRET: 'a-test-secret' })
delete process.env.DATABASE_URL
const api = await made('api/event')
const store = await made('api/_lib/events')
const { sessionCookie } = await made('api/_lib/session')
const { soundEvent, EVENT_NAMES } = await made('shared/events')

// (nothing is asked of anyone but the database, and that only where a check says so: any other request would be a mistake)
const requests = []
const nobody = async (input) => {
  requests.push(typeof input === 'string' ? input : input.url)
  throw new Error(`unexpected request to ${typeof input === 'string' ? input : input.url}`)
}
globalThis.fetch = nobody

let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`)
}
const post = async (body, headers = {}) => {
  const res = await api.POST(new Request('https://store.test/api/event', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }))
  return { status: res.status, body: await res.json() }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
/** What the server says to its log, while something is expected to go wrong. */
const quietly = async (run) => {
  const said = []
  const loud = console.error
  console.error = (...words) => said.push(words.map(String).join(' '))
  try {
    return { got: await run(), said }
  } finally {
    console.error = loud
  }
}
const now = Date.now()
const session = { cookie: sessionCookie('ada@example.test', 'text').split(';')[0] }
const visit = { event: 'visit', at: now, level: 'visitor', layout: 'desktop', props: { era: 'now' } }
const opened = (app, more = {}) => ({ event: 'app_opened', at: now, level: 'visitor', layout: 'desktop', props: { app }, ...more })

// ---- The list itself
check('an event on the list is read as it was written', JSON.stringify(soundEvent(visit)) === JSON.stringify(visit), JSON.stringify(soundEvent(visit)))
check('an event that is not on the list is nothing', soundEvent({ ...visit, event: 'page_scrolled' }) === null)
check('an event that says something it may not is nothing: a choice that is not on its list, a number that is not whole', soundEvent({ event: 'app_opened', at: now, level: 'member', layout: 'phone', props: { app: 'ada@example.test' } }) === null && soundEvent({ event: 'order_placed', at: now, level: 'member', layout: 'phone', props: { kind: 'book', dollars: 40.5, points: 0, promo: 'none' } }) === null)
check('an event that does not say all it should is nothing', soundEvent({ event: 'order_placed', at: now, level: 'member', layout: 'desktop', props: { kind: 'book' } }) === null)
const carried = soundEvent({ ...visit, email: 'ada@example.test', name: 'Ada Example', props: { era: '2002', email: 'ada@example.test', note: 'anything typed' } })
check('whatever else an event carried is left behind: an address, a name, something typed', JSON.stringify(carried) === JSON.stringify({ ...visit, props: { era: '2002' } }), JSON.stringify(carried))
// (sixteen are read. The seventeenth on the list, a Library book unlocked with points, is no longer a thing that
// happens: points are switched off, shared/rules.ts, and it is read as nothing. Dom, 1 Dec)
check('a Library book unlocked is not an event any more: one handed over is nothing, and it is not among the names that are read', !EVENT_NAMES.includes('book_unlocked') && soundEvent({ event: 'book_unlocked', at: now, level: 'member', layout: 'desktop', props: { points: 10 } }) === null)
check('nothing on the list has a place for words: every event says only choices from short lists, yes or no, or whole numbers', EVENT_NAMES.length === 16 && EVENT_NAMES.every((name) => soundEvent({ event: name, at: now, level: 'visitor', layout: 'desktop', props: { text: 'hello', email: 'a@b.test' } }) === null || !('props' in soundEvent({ event: name, at: now, level: 'visitor', layout: 'desktop', props: { text: 'hello', email: 'a@b.test' } }))), String(EVENT_NAMES.length))

// ---- The endpoint, with a database behind it
const db = database()
store.standIn(db.ask)
/** What has been asked of the database since it was last looked at: the batches kept, and the rows each was sent as. */
const batches = () => db.asked.filter((one) => /^INSERT/.test(one.statement))
const sentRows = () => batches().flatMap((one) => JSON.parse(one.values[0]))
const afresh = () => void (db.asked.length = 0)
const levelsOf = (rows) => rows.map((row) => row.level).join(',')

let got = await post({ events: [visit, opened('finder'), opened('store')] })
check('a visitor’s events are taken and counted, by what they were', got.status === 200 && got.body.ok === true && got.body.counted === 3 && got.body.dropped === 0 && got.body.counts.visit === 1 && got.body.counts.app_opened === 2, JSON.stringify(got))
check('the first events there have ever been find no table: it is made (the table, then its index), and then they are kept', got.body.kept === 3 && same(db.asked.map((one) => one.statement.split(' ').slice(0, 2).join(' ')), ['INSERT INTO', 'CREATE TABLE', 'CREATE INDEX', 'INSERT INTO']) && db.index && db.rows.length === 3, JSON.stringify({ kept: got.body.kept, asked: db.asked.map((one) => one.statement.slice(0, 30)) }))
check('they are kept as they were sent, a row to an event: when, which event, the level, the layout, and what the event says', same(db.rows.map(({ id, ...row }) => row), [{ at: now, event: 'visit', level: 'visitor', layout: 'desktop', props: { era: 'now' } }, { at: now, event: 'app_opened', level: 'visitor', layout: 'desktop', props: { app: 'finder' } }, { at: now, event: 'app_opened', level: 'visitor', layout: 'desktop', props: { app: 'store' } }]), JSON.stringify(db.rows))
afresh()
got = await post({ events: [{ event: 'login_begun', at: now, level: 'visitor', layout: 'phone' }, visit] })
check('the next batch is kept in one statement, with nothing made again; an event that says nothing more is kept with nothing more', got.body.kept === 2 && db.asked.length === 1 && batches().length === 1 && db.asked[0].values.length === 1 && same(sentRows(), [{ at: now, event: 'login_begun', level: 'visitor', layout: 'phone', props: {} }, { at: now, event: 'visit', level: 'visitor', layout: 'desktop', props: { era: 'now' } }]), JSON.stringify(db.asked))
afresh()
got = await post({ events: [visit, { event: 'made_up', at: now, layout: 'desktop' }, 'not an event', null, { event: 'app_opened', at: now, layout: 'desktop', props: { app: 'not-an-app' } }] })
check('what is not an event on the list is dropped, and the rest is taken', got.status === 200 && got.body.counted === 1 && got.body.dropped === 4, JSON.stringify(got))
check('…and only what was taken is kept: nothing of what was dropped is written anywhere', got.body.kept === 1 && same(sentRows(), [{ at: now, event: 'visit', level: 'visitor', layout: 'desktop', props: { era: 'now' } }]) && !JSON.stringify(db.asked).includes('made_up') && !JSON.stringify(db.asked).includes('not-an-app'), JSON.stringify(db.asked))
afresh()
got = await post({ events: [{ ...visit, level: 'lp' }, { ...visit, level: 'member' }, { ...visit, level: 'nonsense' }, { event: 'visit', at: now, layout: 'phone', props: { era: 'now' } }] })
check('nobody without a session is counted as anything but a visitor, whatever their page says', got.status === 200 && got.body.counted === 4 && JSON.stringify(got.body.levels) === JSON.stringify({ visitor: 4 }), JSON.stringify(got))
check('…and is kept as a visitor', levelsOf(sentRows()) === 'visitor,visitor,visitor,visitor', levelsOf(sentRows()))
afresh()
got = await post({ events: [{ ...visit, level: 'whitelisted' }, { ...visit, level: 'lp' }, { event: 'logged_in', at: now, level: 'member', layout: 'phone' }, { ...visit, level: 'visitor' }, { ...visit, level: 'nonsense' }] }, session)
check('someone signed in is counted at the level their page says, and as a member where it says none that a login can have', got.status === 200 && got.body.counted === 5 && got.body.counts.logged_in === 1 && JSON.stringify(got.body.levels) === JSON.stringify({ whitelisted: 1, lp: 1, member: 3 }), JSON.stringify(got))
check('…and is kept at that level', levelsOf(sentRows()) === 'whitelisted,lp,member,member,member', levelsOf(sentRows()))
afresh()
got = await post({ events: [{ ...visit, level: 'lp' }] }, { cookie: 'shrug_session=bm90LWEtc2Vzc2lvbg.forged' })
check('a session that is not the server’s own vouches for nothing', got.status === 200 && JSON.stringify(got.body.levels) === JSON.stringify({ visitor: 1 }) && levelsOf(sentRows()) === 'visitor', JSON.stringify(got))
afresh()
const before = Date.now()
got = await post({ events: [{ ...visit, at: now - 40 * 24 * 3600_000 }, { ...visit, at: now + 3 * 3600_000 }, { ...visit, at: 'yesterday' }, { ...visit, at: now - 3600_000 }] })
check('an event with a time that is long past, in the future or not a time is taken as of now', got.status === 200 && got.body.counted === 4, JSON.stringify(got))
const times = sentRows().map((row) => row.at)
check('…and kept as of when it arrived; one that happened lately is kept at its own time', times.slice(0, 3).every((at) => at >= before && at <= Date.now()) && times[3] === now - 3600_000, JSON.stringify(times))
afresh()
got = await post({ events: Array.from({ length: 80 }, () => visit) })
check('one request brings fifty at the most', got.status === 200 && got.body.counted === 50, JSON.stringify(got))
check('…and fifty are kept, in the one statement', got.body.kept === 50 && batches().length === 1 && sentRows().length === 50, `${got.body.kept} ${batches().length}`)
afresh()
got = await post({ events: [visit] }, { dnt: '1' })
const gpc = await post({ events: [visit] }, { 'sec-gpc': '1' })
check('from a browser that asks not to be tracked (Do Not Track, Global Privacy Control), nothing is taken', got.status === 200 && got.body.counted === 0 && gpc.status === 200 && gpc.body.counted === 0, JSON.stringify([got, gpc]))
check('…and nothing is asked of the database at all', db.asked.length === 0, JSON.stringify(db.asked))
got = await post('not json')
const none = await post({ nothing: true })
const empty = await post({ events: [] })
check('a request with no events in it is refused', got.status === 400 && none.status === 400 && got.body.error === 'events', JSON.stringify([got, none]))
check('…and one that brings none, or none that can be taken, keeps nothing and makes no statement', empty.status === 200 && empty.body.kept === 0 && (await post({ events: ['nothing'] })).body.kept === 0 && db.asked.length === 0, JSON.stringify(db.asked))
const asked = await api.GET()
check('it is posted to, and not read from', asked.status === 405)

// ---- Nothing personal is kept
afresh()
const about = { cookie: session.cookie, 'user-agent': 'Mozilla/5.0 (Macintosh; Test Browser 1.0)', 'x-forwarded-for': '203.0.113.7, 198.51.100.2', 'x-real-ip': '203.0.113.7', 'x-vercel-forwarded-for': '203.0.113.7', 'x-vercel-ip-city': 'Testville', referer: 'https://site.example.test/?open=mail&email=ada@example.test', origin: 'https://site.example.test', 'accept-language': 'en-GB' }
got = await post({ events: [{ ...visit, level: 'member', email: 'ada@example.test', name: 'Ada Example', ip: '203.0.113.7', userAgent: 'Mozilla/5.0', props: { era: 'now', email: 'ada@example.test', note: 'anything typed' } }, { ...opened('mail'), level: 'member', who: 'ada@example.test' }], email: 'ada@example.test', session: 'something' }, about)
const written = JSON.stringify(db.asked)
const found = ['ada', 'example.test', 'Example', '203.0.113', '198.51.100', 'Mozilla', 'Test Browser', 'Testville', 'en-GB', 'shrug_session', session.cookie.split('=')[1].split('.')[0], 'anything typed', 'something', 'site.example'].filter((word) => written.includes(word))
check('nothing of who sent it is written: no address, no name, no IP, no user agent, no cookie, no page it came from, nothing typed', got.body.kept === 2 && found.length === 0, found.join(', '))
check('a row is five things and nothing else: when, the event, the level, the layout, and what the event may say', sentRows().length === 2 && sentRows().every((row) => same(Object.keys(row), ['at', 'event', 'level', 'layout', 'props'])) && same(sentRows().map((row) => row.props), [{ era: 'now' }, { app: 'mail' }]), JSON.stringify(sentRows()))
check('the table has no column for anything else', same(Object.keys(db.rows.at(-1)), ['id', 'at', 'event', 'level', 'layout', 'props']) && /^CREATE TABLE IF NOT EXISTS events \(\s*id bigint[^,]*,\s*at timestamptz NOT NULL,\s*event text NOT NULL,\s*level text NOT NULL,\s*layout text NOT NULL,\s*props jsonb[^,]*\s*\)$/.test(store.TABLE[0]), store.TABLE[0])

// ---- The table's statement, as a file to run by hand
const file = readFileSync(resolve(here, '../api/_lib/events.sql'), 'utf8')
const statements = file.split('\n').filter((line) => !/^\s*--/.test(line)).join('\n').split(';').map((one) => one.trim()).filter(Boolean)
check('events.sql is the statements the server makes the table with, and no others', same(statements, store.TABLE), JSON.stringify(statements))

// ---- With nowhere to keep them: no DATABASE_URL
store.standIn(undefined)
for (const [how, set] of [['is not set', () => delete process.env.DATABASE_URL], ['is empty', () => (process.env.DATABASE_URL = '')]]) {
  set()
  requests.length = 0
  const tried = await quietly(() => post({ events: [visit, opened('finder'), { event: 'made_up' }] }, session))
  check(`where DATABASE_URL ${how}, events are taken and counted as before, nothing is kept, and nothing is asked of anyone or goes wrong`, tried.got.status === 200 && tried.got.body.ok === true && tried.got.body.counted === 2 && tried.got.body.dropped === 1 && tried.got.body.counts.visit === 1 && tried.got.body.kept === 0 && requests.length === 0 && tried.said.length === 0, JSON.stringify({ got: tried.got, requests, said: tried.said }))
}
delete process.env.DATABASE_URL
check('…and asked for what has been kept, the store says there is none to ask (which is not the same as none kept)', (await store.eventsBetween(0, now)) === null)

// ---- A database that fails
const broken = database()
broken.down = true
store.standIn(broken.ask)
let tried = await quietly(() => post({ events: [visit, opened('finder')] }))
check('a database that is down does not break the answer: the events are counted, none is kept, and the page is not told anything went wrong', tried.got.status === 200 && tried.got.body.ok === true && tried.got.body.counted === 2 && tried.got.body.kept === 0, JSON.stringify(tried.got))
check('…it is tried once and not again, and what went wrong is in the server’s log', broken.asked.length === 1 && tried.said.length === 1 && /not kept/.test(tried.said[0]) && /the database is down/.test(tried.said[0]), JSON.stringify({ asked: broken.asked.length, said: tried.said }))
tried = await quietly(async () => store.eventsBetween(0, now).then(() => 'answered', () => 'refused'))
check('asked for what it has kept, a database that is down is not read as one that has kept nothing', tried.got === 'refused', tried.got)
const fresh = database()
store.standIn(fresh.ask)
check('a database with no table yet has kept nothing, and says so without being made to make one', same(await store.eventsBetween(0, now), []) && fresh.rows === null && fresh.asked.length === 1, JSON.stringify(fresh.asked))

// ---- More than is read at once
const many = database()
const start = now - 40_000
// (seven to a millisecond, so that where one reading ends and the next begins falls among events of the same moment)
many.rows = Array.from({ length: 45_003 }, (_, i) => ({ id: i + 1, at: start + Math.floor(i / 7), event: 'search_made', level: 'visitor', layout: 'phone', props: {} }))
store.standIn(many.ask)
const all = await store.eventsBetween(start, now)
const second = many.asked[1]?.values ?? []
check('a range with more in it than is read at once is read in goes, each from after the last one read: every event once, none lost, oldest first', all.length === 45_003 && all.every((event, i) => event.at === start + Math.floor(i / 7)) && many.asked.length === 3 && same(many.asked[0].values, [start, now, 0, 20_000]) && same(second, [start + Math.floor(19_999 / 7), now, 20_000, 20_000]), JSON.stringify({ read: all.length, asked: many.asked.map((one) => one.values) }))
many.rows.length = 20_000
many.asked.length = 0
check('…and one that ends exactly where a reading does is asked once more, and has no more', (await store.eventsBetween(start, now)).length === 20_000 && many.asked.length === 2, String(many.asked.length))

// ---- Through Neon's own driver, to a stand-in at its address: the driver is called the way this version wants
const neon = database()
store.standIn(undefined)
process.env.DATABASE_URL = 'postgres://shrug:a-password@db.example.test/neondb'
globalThis.fetch = (input, init) => (new URL(typeof input === 'string' ? input : input.url).pathname === '/sql' ? neon.fetch(input, init) : nobody(input))
tried = await quietly(() => post({ events: [visit, { ...opened('notes'), layout: 'phone' }] }))
const call = neon.http[0] ?? {}
check('with DATABASE_URL set, a batch goes to the database at that address through the driver, as a statement with its values apart', tried.got.status === 200 && tried.got.body.kept === 2 && tried.said.length === 0 && /^https:\/\/[a-z.]*example\.test\/sql$/.test(call.url ?? '') && /^INSERT INTO events/.test(JSON.parse(call.body ?? '{}').query ?? '') && JSON.parse(call.body).params.length === 1 && typeof JSON.parse(call.body).params[0] === 'string' && /^postgres(ql)?:\/\/shrug:a-password@db\.example\.test\/neondb/.test(call.headers['Neon-Connection-String']), JSON.stringify({ got: tried.got, said: tried.said, call: { ...call, signal: undefined } }))
check('…the table is made on the way, by Postgres’s own word that there is none; and the rows are as sent', neon.asked.length === 4 && neon.index && same(neon.rows.map(({ id, ...row }) => row), [{ at: now, event: 'visit', level: 'visitor', layout: 'desktop', props: { era: 'now' } }, { at: now, event: 'app_opened', level: 'visitor', layout: 'phone', props: { app: 'notes' } }]), JSON.stringify(neon.rows))
check('…and they are read back through it as they were kept', same(await store.eventsBetween(now - 1000, now), [visit, { ...opened('notes'), layout: 'phone' }]) && same(await store.eventsBetween(now + 1, now + 2), []), JSON.stringify(await store.eventsBetween(now - 1000, now)))
check('every request of the database has an end to how long it is waited for', neon.http.length > 0 && neon.http.every((one) => one.signal instanceof AbortSignal), String(neon.http.length))
// (a database that takes the request and never answers: the wait is made short for the check, and is five seconds on the site)
const patient = AbortSignal.timeout
AbortSignal.timeout = () => patient.call(AbortSignal, 60)
neon.hangs = true
const began = Date.now()
// (a wait of that kind does not by itself keep a program running, and here nothing else is going on)
const awake = setInterval(() => {}, 1000)
tried = await quietly(() => post({ events: [visit] }))
clearInterval(awake)
AbortSignal.timeout = patient
neon.hangs = false
check('a database that never answers is given up on: the events are counted, none is kept, and the answer still comes', tried.got.status === 200 && tried.got.body.counted === 1 && tried.got.body.kept === 0 && Date.now() - began < 3000 && tried.said.length === 1, JSON.stringify({ got: tried.got, took: Date.now() - began, said: tried.said }))
globalThis.fetch = nobody
delete process.env.DATABASE_URL

rmSync(out, { recursive: true, force: true })
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
