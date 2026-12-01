// What the server takes of what people do on the site (api/event.ts), checked by itself: the endpoint is run as
// Vercel would run it, with nothing behind it, since it keeps nothing yet. It holds the list of events
// (shared/events.ts) to what it says: only the events on it are taken, saying only what each may say, at a
// level the request can vouch for, and never with anything personal in them.
//   node tests/event.mjs      (npm test runs it after the rest)
import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-event-'))
const made = async (from, name) => {
  await build({ entryPoints: [resolve(here, from)], outfile: join(out, `${name}.mjs`), bundle: true, format: 'esm', platform: 'node', logLevel: 'error' })
  return import(pathToFileURL(join(out, `${name}.mjs`)).href)
}
Object.assign(process.env, { SESSION_SECRET: 'a-test-secret' })
const api = await made('../api/event.ts', 'event')
const { sessionCookie } = await made('../api/_lib/session.ts', 'session')
const { soundEvent, EVENT_NAMES } = await made('../shared/events.ts', 'events')

// (it keeps nothing, so it asks nothing of anyone: any request it made would be a mistake)
globalThis.fetch = async (input) => {
  throw new Error(`unexpected request to ${typeof input === 'string' ? input : input.url}`)
}

let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`)
}
const post = async (body, headers = {}) => {
  const res = await api.POST(new Request('https://store.test/api/event', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }))
  return { status: res.status, body: await res.json() }
}
const now = Date.now()
const session = { cookie: sessionCookie('ada@example.test', 'text').split(';')[0] }
const visit = { event: 'visit', at: now, level: 'visitor', layout: 'desktop', props: { era: 'now' } }

// ---- The list itself
check('an event on the list is read as it was written', JSON.stringify(soundEvent(visit)) === JSON.stringify(visit), JSON.stringify(soundEvent(visit)))
check('an event that is not on the list is nothing', soundEvent({ ...visit, event: 'page_scrolled' }) === null)
check('an event that says something it may not is nothing: a choice that is not on its list, a number that is not whole', soundEvent({ event: 'app_opened', at: now, level: 'member', layout: 'phone', props: { app: 'ada@example.test' } }) === null && soundEvent({ event: 'order_placed', at: now, level: 'member', layout: 'phone', props: { kind: 'book', dollars: 40.5, points: 0, promo: 'none' } }) === null)
check('an event that does not say all it should is nothing', soundEvent({ event: 'order_placed', at: now, level: 'member', layout: 'desktop', props: { kind: 'book' } }) === null)
const carried = soundEvent({ ...visit, email: 'ada@example.test', name: 'Ada Example', props: { era: '2002', email: 'ada@example.test', note: 'anything typed' } })
check('whatever else an event carried is left behind: an address, a name, something typed', JSON.stringify(carried) === JSON.stringify({ ...visit, props: { era: '2002' } }), JSON.stringify(carried))
check('nothing on the list has a place for words: every event says only choices from short lists, yes or no, or whole numbers', EVENT_NAMES.length === 17 && EVENT_NAMES.every((name) => soundEvent({ event: name, at: now, level: 'visitor', layout: 'desktop', props: { text: 'hello', email: 'a@b.test' } }) === null || !('props' in soundEvent({ event: name, at: now, level: 'visitor', layout: 'desktop', props: { text: 'hello', email: 'a@b.test' } }))), String(EVENT_NAMES.length))

// ---- The endpoint
let got = await post({ events: [visit, { event: 'app_opened', at: now, level: 'visitor', layout: 'desktop', props: { app: 'finder' } }, { event: 'app_opened', at: now, level: 'visitor', layout: 'desktop', props: { app: 'store' } }] })
check('a visitor’s events are taken and counted, by what they were', got.status === 200 && got.body.ok === true && got.body.counted === 3 && got.body.dropped === 0 && got.body.counts.visit === 1 && got.body.counts.app_opened === 2, JSON.stringify(got))
got = await post({ events: [visit, { event: 'made_up', at: now, layout: 'desktop' }, 'not an event', null, { event: 'app_opened', at: now, layout: 'desktop', props: { app: 'not-an-app' } }] })
check('what is not an event on the list is dropped, and the rest is taken', got.status === 200 && got.body.counted === 1 && got.body.dropped === 4, JSON.stringify(got))
got = await post({ events: [{ ...visit, level: 'lp' }, { ...visit, level: 'member' }, { ...visit, level: 'nonsense' }, { event: 'visit', at: now, layout: 'phone', props: { era: 'now' } }] })
check('nobody without a session is counted as anything but a visitor, whatever their page says', got.status === 200 && got.body.counted === 4 && JSON.stringify(got.body.levels) === JSON.stringify({ visitor: 4 }), JSON.stringify(got))
got = await post({ events: [{ ...visit, level: 'whitelisted' }, { ...visit, level: 'lp' }, { event: 'logged_in', at: now, level: 'member', layout: 'phone' }, { ...visit, level: 'visitor' }, { ...visit, level: 'nonsense' }] }, session)
check('someone signed in is counted at the level their page says, and as a member where it says none that a login can have', got.status === 200 && got.body.counted === 5 && got.body.counts.logged_in === 1 && JSON.stringify(got.body.levels) === JSON.stringify({ whitelisted: 1, lp: 1, member: 3 }), JSON.stringify(got))
got = await post({ events: [{ ...visit, level: 'lp' }] }, { cookie: 'shrug_session=bm90LWEtc2Vzc2lvbg.forged' })
check('a session that is not the server’s own vouches for nothing', got.status === 200 && JSON.stringify(got.body.levels) === JSON.stringify({ visitor: 1 }), JSON.stringify(got))
got = await post({ events: [{ ...visit, at: now - 40 * 24 * 3600_000 }, { ...visit, at: now + 3 * 3600_000 }, { ...visit, at: 'yesterday' }] })
check('an event with a time that is long past, in the future or not a time is taken as of now', got.status === 200 && got.body.counted === 3, JSON.stringify(got))
got = await post({ events: Array.from({ length: 80 }, () => visit) })
check('one request brings fifty at the most', got.status === 200 && got.body.counted === 50, JSON.stringify(got))
got = await post({ events: [visit] }, { dnt: '1' })
const gpc = await post({ events: [visit] }, { 'sec-gpc': '1' })
check('from a browser that asks not to be tracked (Do Not Track, Global Privacy Control), nothing is taken', got.status === 200 && got.body.counted === 0 && gpc.status === 200 && gpc.body.counted === 0, JSON.stringify([got, gpc]))
got = await post('not json')
const none = await post({ nothing: true })
check('a request with no events in it is refused', got.status === 400 && none.status === 400 && got.body.error === 'events', JSON.stringify([got, none]))
const asked = await api.GET()
check('it is posted to, and not read from', asked.status === 405)

rmSync(out, { recursive: true, force: true })
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
