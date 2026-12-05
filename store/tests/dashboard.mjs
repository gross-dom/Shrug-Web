// The Dashboard's figures on the real site (api/dashboard.ts), checked by itself: the endpoint is run as Vercel
// would run it, with a stand-in where its Postgres is (tests/database.mjs) and one where Airtable is. Held
// here: it answers Shrug's team and nobody else, and what it tells anyone else says nothing; its figures for a
// known set of events and orders are exactly the sums the page makes of the same set (shared/dashboard.ts,
// which both run), in the days of whoever is looking and not the server's; money and orders are read from
// Orders and never from an event; with no database, or one that is down, it says the figures cannot be had
// and gives none; and nothing in its answer says who did anything.
//   node tests/dashboard.mjs
import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { database } from './database.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-dashboard-'))
// (built together, in pieces that share what they have in common: the two endpoints and these checks have the one events store between them)
await build({ entryPoints: ['api/dashboard.ts', 'api/event.ts', 'api/_lib/events.ts', 'api/_lib/session.ts', 'api/_lib/airtable.ts', 'shared/dashboard.ts'].map((from) => resolve(here, '..', from)), outdir: out, outbase: resolve(here, '..'), bundle: true, splitting: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' } })
const made = (name) => import(pathToFileURL(join(out, `${name}.mjs`)).href)
Object.assign(process.env, { AIRTABLE_TOKEN: 'test', SESSION_SECRET: 'a-test-secret', TZ: 'UTC' })
// (nothing of a table is kept from one read to the next here: _lib/airtable.ts, `lately`; tests/run.mjs checks it)
process.env.AIRTABLE_KEEP_SECONDS = '0'
delete process.env.DATABASE_URL
const api = await made('api/dashboard')
const inbox = await made('api/event')
const store = await made('api/_lib/events')
const { sessionCookie } = await made('api/_lib/session')
const { T, F } = await made('api/_lib/airtable')
const { summarise, bucketsOf, saleOf, accountAt, promoOf } = await made('shared/dashboard')

// The moment it is, for every check: Friday 20 November 2026, half past twelve in California and half past
// eight in the evening by the server's clock, which keeps UTC. Thirty days back from it take in 1 November,
// the day California's clocks went back.
const NOW = Date.UTC(2026, 10, 20, 20, 30)
const clock = Date.now
Date.now = () => NOW
const MIN = 60_000
const H = 60 * MIN
const D = 24 * H

// ---- The stand-ins
const tables = Object.fromEntries(Object.values(T).map((id) => [id, []]))
let rowsMade = 0
const rec = (table, fields, createdTime = new Date(NOW - 90 * D).toISOString()) => {
  const row = { id: `rec${String(++rowsMade).padStart(14, '0')}`, createdTime, fields: { ...fields } }
  tables[table].push(row)
  return row
}
/** Every table asked of Airtable, in order; and a table that is made not to answer. */
const read = []
const airtable = { down: null }
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  if (url.host !== 'api.airtable.com' || (init.method ?? 'GET') !== 'GET') throw new Error(`unexpected request to ${url.host}`)
  const table = url.pathname.split('/')[3]
  read.push(Object.keys(T).find((name) => T[name] === table) ?? table)
  if (airtable.down === 'all' || airtable.down === table) return new Response('{}', { status: 503 })
  return new Response(JSON.stringify({ records: tables[table] ?? [] }), { headers: { 'content-type': 'application/json' } })
}

const M = F.member, P = F.product, O = F.order
const proved = new Date(NOW - 30 * D).toISOString()
const tess = rec(T.members, { [M.name]: 'Tess Team', [M.email]: 'Tess@Example.test', [M.role]: ['Team'], [M.confirmed]: proved, [M.shipTo]: 'Tess Team\n1 Example St\nSan Francisco, CA 94110', [M.phone]: '+14155550151' })
rec(T.members, { [M.name]: '', [M.email]: 'morgan@example.test', [M.displayName]: 'Morgan Member', [M.phone]: '+14155550152' })
rec(T.members, { [M.email]: 'pat@example.test', [M.phone]: '+14155550153' })
rec(T.members, { [M.email]: 'sam@example.test' })
rec(T.members, { [M.name]: 'Ivy Investor', [M.email]: 'ivy@example.test', [M.role]: ['Investor'], [M.confirmed]: proved })
const lee = rec(T.members, { [M.name]: 'Lee Example', [M.email]: 'lee@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 1'], [M.confirmed]: proved })
// (two Shrug has listed who have never come: their rows are Shrug's, and they have no account yet)
rec(T.members, { [M.name]: 'Max Example', [M.email]: 'max@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 3'] })
rec(T.members, { [M.name]: 'Ada Example', [M.email]: 'ada@example.test', [M.role]: ['Founder'] })
const MEMBERS = { member: 3, whitelisted: 2, lp: 1 }

const book = rec(T.products, { [P.name]: 'Chromatic', [P.kind]: 'Book', [P.status]: 'Available' })
const chair = rec(T.products, { [P.name]: 'Workspace, Matte Leather', [P.kind]: 'Chair', [P.status]: 'Available' })
const request = rec(T.products, { [P.name]: 'Workspace, Ferrari Red', [P.kind]: 'Chair', [P.status]: 'On request' })
// (taken off the shelf since it was sold: it was sold all the same)
const art = rec(T.products, { [P.name]: 'America Must Win, Acrylic', [P.kind]: 'Art', [P.status]: 'Hidden' })
const paper = rec(T.products, { [P.name]: 'Shrug 1 LP Update', [P.kind]: 'Document', [P.status]: 'Available' })
const thing = rec(T.products, { [P.name]: 'A tote', [P.status]: 'Available' })
const order = (product, status, paid, points, ago, more = {}) => rec(T.orders, { [O.reference]: `SV-${rowsMade}`, [O.status]: status, [O.member]: [lee.id], [O.product]: product ? [product.id] : [], [O.email]: 'lee@example.test', [O.points]: points, [O.paid]: paid, [O.shipTo]: 'Lee Example\n9 Sample Rd', [O.placed]: new Date(NOW - ago).toISOString(), ...more })
order(book, 'Paid', 40, 0, 2 * H)
order(chair, 'Paid', 520, 5500, 3 * D, { [O.code]: 'VIP10' })
// (a referral: the address that was typed is kept as the code, and whose it was as who referred them)
order(art, 'Points', 0, 2800, 6 * D, { [O.code]: 'ivy@example.test', [O.referredBy]: [lee.id] })
order(book, 'Refunded', 40, 0, 10 * D)
order(paper, 'Requested', 0, 0, 1 * D)
order(book, 'Paid', 80.4, 0, 20 * D, { [O.referredBy]: 'ivy@example.test' })
order(art, 'Paid', 285, 0, 45 * D)
order(request, 'Requested', 0, 0, 2 * D)
order(null, 'Paid', 10, 0, 1 * D)
// (one written in by hand, with no day put to it: it is counted from when its row was made)
rec(T.orders, { [O.status]: 'Paid', [O.product]: [thing.id], [O.paid]: 20, [O.points]: 0 }, new Date(NOW - 4 * D).toISOString())
// (three in the morning by the server's clock: today for the server, and yesterday evening in California)
order(book, 'Sent', 55, 0, 17.5 * H)
/** Those orders as the page would count them, written out by hand: which are sales, and what each took. */
// (Points are switched off, shared/rules.ts: Dom, 1 Dec. Two of the orders above used points when there were
// points, 5,500 and 2,800, and their rows still say so. They are counted as the orders they are, with the
// dollars they took, and no points are counted of any order.)
const SALES = [
  { at: NOW - 2 * H, kind: 'book', dollars: 40, points: 0, promo: 'none' },
  { at: NOW - 3 * D, kind: 'chair', dollars: 520, points: 0, promo: 'code' },
  { at: NOW - 6 * D, kind: 'art', dollars: 0, points: 0, promo: 'referral' },
  { at: NOW - 20 * D, kind: 'book', dollars: 80, points: 0, promo: 'referral' },
  { at: NOW - 45 * D, kind: 'art', dollars: 285, points: 0, promo: 'none' },
  { at: NOW - 2 * D, kind: 'chair', dollars: 0, points: 0, promo: 'none' },
  { at: NOW - 4 * D, kind: 'other', dollars: 20, points: 0, promo: 'none' },
  { at: NOW - 17.5 * H, kind: 'book', dollars: 55, points: 0, promo: 'none' },
]

const PH = F.photo
for (const status of ['Waiting', 'Approved', 'Waiting', 'Removed']) rec(T.photos, { [PH.email]: 'morgan@example.test', [PH.name]: 'Morgan Member', [PH.status]: status, [PH.wall]: 'Photos' })

const ev = (ago, event, level, layout, props) => ({ event, at: NOW - ago, level, layout, ...(props ? { props } : {}) })
/** What has been kept, oldest last here and sorted below: forty days of it, with some of it set at the edges of days. */
const EVENTS = [
  ev(1 * H, 'visit', 'visitor', 'desktop', { era: 'now' }),
  ev(59 * MIN, 'app_opened', 'visitor', 'desktop', { app: 'finder' }),
  ev(58 * MIN, 'app_opened', 'visitor', 'desktop', { app: 'notes' }),
  ev(30 * MIN, 'visit', 'member', 'phone', { era: 'now' }),
  ev(29 * MIN, 'app_opened', 'member', 'phone', { app: 'notes' }),
  ev(28 * MIN, 'product_viewed', 'member', 'phone', { kind: 'book' }),
  ev(27 * MIN, 'checkout_begun', 'member', 'phone', { kind: 'book' }),
  ev(26 * MIN, 'order_placed', 'member', 'phone', { kind: 'book', dollars: 40, points: 0, promo: 'none' }),
  // (two in the morning by the server's clock: yesterday evening in California)
  ev(18.6 * H, 'visit', 'visitor', 'desktop', { era: '2002' }),
  ev(18.5 * H, 'login_begun', 'visitor', 'desktop'),
  ev(18.4 * H, 'account_made', 'member', 'desktop'),
  ev(2 * D, 'visit', 'lp', 'desktop', { era: 'now' }),
  ev(2 * D - 1 * MIN, 'update_opened', 'lp', 'desktop'),
  ev(2 * D - 2 * MIN, 'survey_begun', 'lp', 'desktop'),
  ev(2 * D - 3 * MIN, 'survey_sent', 'lp', 'desktop'),
  ev(3 * D, 'visit', 'whitelisted', 'phone', { era: 'now' }),
  ev(3 * D - 1 * MIN, 'product_viewed', 'whitelisted', 'phone', { kind: 'chair' }),
  ev(3 * D - 2 * MIN, 'checkout_begun', 'whitelisted', 'phone', { kind: 'chair' }),
  ev(5 * D, 'photo_posted', 'member', 'desktop', { what: 'photo', waits: true }),
  ev(5 * D, 'book_unlocked', 'member', 'desktop', { points: 10 }),
  ev(6 * D, 'logged_in', 'member', 'desktop'),
  // (half past eleven at night on the 13th by the server's clock: a week ago and a little more)
  ev(6 * D + 21 * H, 'visit', 'visitor', 'desktop', { era: 'now' }),
  ev(12 * D, 'visit', 'visitor', 'desktop', { era: 'now' }),
  ev(12 * D - 1 * MIN, 'app_opened', 'visitor', 'desktop', { app: 'store' }),
  ev(12 * D - 2 * MIN, 'product_viewed', 'visitor', 'desktop', { kind: 'art' }),
  // (either side of midnight in California on the night its clocks went back)
  ev(19 * D + 13 * H, 'visit', 'visitor', 'phone', { era: 'now' }),
  ev(19 * D + 14 * H, 'visit', 'visitor', 'desktop', { era: 'now' }),
  ev(25 * D, 'message_sent', 'member', 'desktop', { via: 'mail' }),
  ev(28 * D, 'search_made', 'visitor', 'phone'),
  // (half past midnight on 22 October by the server's clock: the first of its thirty days, and not yet one of California's)
  ev(29 * D + 20 * H, 'wallpaper_set', 'visitor', 'desktop'),
  ev(31 * D, 'era_changed', 'visitor', 'desktop', { era: '2002' }),
  ev(40 * D, 'visit', 'visitor', 'desktop', { era: 'now' }),
  // (two minutes from now, by a browser whose clock runs fast: kept, and not counted until it has happened)
  ev(-2 * MIN, 'visit', 'visitor', 'phone', { era: 'now' }),
].sort((a, b) => a.at - b.at)
const db = database()
db.rows = EVENTS.map((event, i) => ({ id: i + 1, at: event.at, event: event.event, level: event.level, layout: event.layout, props: event.props ?? {} }))
db.made = db.rows.length
store.standIn(db.ask)
// (what the database keeps, above, has a Library book unlocked in it, from when there were points. It is not
// read any more, by the server or by the page, shared/events.ts, so it is not in what either counts)
const SOURCE = { events: EVENTS.filter((event) => event.event !== 'book_unlocked'), sales: SALES, members: MEMBERS, waiting: 2 }

// ---- Asking
let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`)
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const cookieOf = (email) => sessionCookie(email, 'text').split(';')[0]
const WHO = { team: cookieOf('tess@example.test'), member: cookieOf('morgan@example.test'), investor: cookieOf('ivy@example.test'), lp: cookieOf('lee@example.test'), gone: cookieOf('nobody@example.test'), forged: 'shrug_session=bm90LWEtc2Vzc2lvbg.forged' }
async function ask(who, query = '?range=week&zone=UTC') {
  const said = []
  const loud = console.error
  console.error = (...words) => said.push(words.map(String).join(' '))
  read.length = 0
  db.asked.length = 0
  try {
    const res = await api.GET(new Request(`https://store.test/api/dashboard${query}`, { headers: who ? { cookie: WHO[who] } : {} }))
    const text = await res.text()
    return { status: res.status, text, body: JSON.parse(text), headers: [...res.headers].map(([name, value]) => `${name}: ${value}`).sort().join(' | '), read: [...read], statements: db.asked.length, values: db.asked[0]?.values, said }
  } finally {
    console.error = loud
  }
}
/** The sums the page makes of a set, on its own clock: a browser that keeps that zone's time. */
const pageSums = (source, range, zone) => {
  process.env.TZ = zone
  try {
    return JSON.parse(JSON.stringify(summarise(source, range, NOW)))
  } finally {
    process.env.TZ = 'UTC'
  }
}

// ---- Who is answered
const refusals = {}
for (const who of [null, 'forged', 'gone', 'member', 'investor', 'lp']) refusals[who ?? 'visitor'] = await ask(who)
const said = Object.values(refusals)
check('a visitor is refused, and so is a session that is not the server’s own', refusals.visitor.status === 403 && refusals.forged.status === 403, JSON.stringify([refusals.visitor.status, refusals.forged.status]))
check('a member is refused, and so is someone whose row has been taken out of Members', refusals.member.status === 403 && refusals.gone.status === 403, JSON.stringify([refusals.member.status, refusals.gone.status]))
check('someone on Shrug’s list who is not of the team is refused: an Investor, an LP', refusals.investor.status === 403 && refusals.lp.status === 403, JSON.stringify([refusals.investor.status, refusals.lp.status]))
check('the refusal says nothing: it is the same answer for all of them, to the letter, with no figure in it and no cookie set or taken away', said.every((one) => one.text === '{"error":"forbidden"}' && one.headers === said[0].headers && !/set-cookie/i.test(one.headers)), JSON.stringify(said.map((one) => [one.text, one.headers])))
check('…and nothing is read for someone refused but who they are, and whether they are blocked: no event, no order, no photo', said.every((one) => one.statements === 0 && one.read.every((table) => table === 'members' || table === 'blocked')) && refusals.visitor.read.length === 0 && refusals.forged.read.length === 0, JSON.stringify(said.map((one) => [one.read, one.statements])))
const told = []
for (const query of ['?range=nonsense', '', '?range=month&zone=Asia/Kolkata']) told.push((await ask('lp', query)).text, (await ask(null, query)).text)
check('whatever is asked for, a range that is none or no range at all, someone refused is told the same', told.length === 6 && told.every((text) => text === '{"error":"forbidden"}'), JSON.stringify(told))
let got = await ask('team')
check('someone Shrug has given the Role “Team” is answered, with the figures', got.status === 200 && !!got.body.figures && got.body.figures.range === 'week' && got.statements === 1 && same([...got.read].sort(), ['blocked', 'members', 'orders', 'photos', 'products']), JSON.stringify({ status: got.status, read: got.read, statements: got.statements, said: got.said }))
check('the answer is not to be kept by anything between the server and the page', /cache-control: no-store/.test(got.headers), got.headers)
tess.fields[M.role] = ['Founder', 'LP']
got = await ask('team')
check('the Role taken away in Airtable, the same session is refused the next time it asks, as anyone is', got.status === 403 && got.text === '{"error":"forbidden"}' && got.statements === 0, JSON.stringify(got))
tess.fields[M.role] = ['Founder', 'Team']
got = await ask('team')
check('the Role is what counts, whatever other Roles are beside it', got.status === 200 && !!got.body.figures, String(got.status))
tess.fields[M.role] = ['Team']
got = await ask('team', '?range=fortnight')
const noRange = await ask('team', '')
check('the team asking for a range there is not, or for none, is told so, and given no figures', got.status === 400 && got.body.error === 'range' && noRange.status === 400 && !('figures' in got.body), JSON.stringify([got.body, noRange.body]))

// ---- The figures, against the page's own sums of the same set
const ZONES = ['UTC', 'America/Los_Angeles', 'Asia/Kolkata', 'Australia/Sydney', 'Africa/Cairo']
const unlike = []
for (const zone of ZONES) {
  for (const range of ['today', 'week', 'month']) {
    got = await ask('team', `?range=${range}&zone=${encodeURIComponent(zone)}`)
    if (got.status !== 200 || !same(got.body.figures, pageSums(SOURCE, range, zone))) unlike.push(`${range} in ${zone}`)
  }
}
check('for a known set of events and orders, its figures are exactly the sums the page makes of the same set: today, 7 days and 30 days, each in the days of five time zones', unlike.length === 0, unlike.join(', '))
const utc = { today: (await ask('team', '?range=today&zone=UTC')).body.figures, week: (await ask('team', '?range=week&zone=UTC')).body.figures, month: (await ask('team', '?range=month&zone=UTC')).body.figures }
const la = { today: (await ask('team', '?range=today&zone=America/Los_Angeles')).body.figures, week: (await ask('team', '?range=week&zone=America/Los_Angeles')).body.figures, month: (await ask('team', '?range=month&zone=America/Los_Angeles')).body.figures }
let f = utc.week
check('7 days, by hand: 20 things counted (the Library book unlocked five days ago, which the database still keeps, is not one of them); 5 visits, 2 on a phone; FAQs opened twice and Portfolio once; one account made, one log-in', f.events === 20 && f.visits.total === 5 && f.visits.phone === 2 && same(f.apps, [{ app: 'notes', count: 2 }, { app: 'finder', count: 1 }]) && f.accounts.made === 1 && f.accounts.logins === 1, JSON.stringify({ events: f.events, visits: f.visits.total, phone: f.visits.phone, apps: f.apps, accounts: f.accounts }))
check('7 days, by hand: the questions begun once and sent once; one update opened, and no Library book unlocked, which is no longer counted; one photo posted', same(f.survey, { begun: 1, sent: 1 }) && f.updates.opened === 1 && f.updates.unlocked === 0 && f.photos.posted === 1, JSON.stringify([f.survey, f.updates, f.photos]))
check('7 days, by hand: seven days, the last of them today, and the visits on the days they were made', f.buckets.length === 7 && f.buckets[6].long === 'Friday, November 20' && f.buckets[0].long === 'Saturday, November 14' && f.buckets[0].from === Date.UTC(2026, 10, 14) && same(f.visits.by.map((day) => day.desktop + day.phone), [0, 0, 0, 1, 1, 0, 3]), JSON.stringify(f.buckets.map((b) => b.long)) + JSON.stringify(f.visits.by))
check('the store, 7 days, from Orders: six orders, $635 taken, and no points counted (two of the orders’ rows say 8,300 between them, from when there were points); one with a code and one by a referral', f.store.all.ordered === 6 && f.store.all.dollars === 635 && f.store.all.points === 0 && same(f.promos, { codes: 1, referrals: 1 }), JSON.stringify([f.store.all, f.promos]))
const line = (kind) => f.store.rows.find((row) => row.kind === kind)
check('the store, 7 days, by kind: books looked at once, taken to checkout once and ordered twice ($95); chairs once, once and twice ($520); art ordered once, for no dollars; one other thing ($20); and no points on any line', same(line('book'), { kind: 'book', viewed: 1, checkout: 1, ordered: 2, dollars: 95, points: 0 }) && same(line('chair'), { kind: 'chair', viewed: 1, checkout: 1, ordered: 2, dollars: 520, points: 0 }) && same(line('art'), { kind: 'art', viewed: 0, checkout: 0, ordered: 1, dollars: 0, points: 0 }) && same(line('other'), { kind: 'other', viewed: 0, checkout: 0, ordered: 1, dollars: 20, points: 0 }), JSON.stringify(f.store.rows))
check('an order is counted from Orders and not from the event that noted it: one order was noted, six are counted', EVENTS.filter((event) => event.at >= f.buckets[0].from && event.event === 'order_placed').length === 1 && f.store.all.ordered === 6)
f = utc.month
check('30 days: an order that was refunded is not a sale, nor one of a document, nor one of something the store no longer has; a referral kept as an address is one; cents are rounded', f.store.all.ordered === 7 && f.store.all.dollars === 715 && f.store.all.points === 0 && same(f.promos, { codes: 1, referrals: 2 }), JSON.stringify([f.store.all, f.promos]))
check('30 days: thirty days, from 22 October; what happened before them is not counted', f.buckets.length === 30 && f.buckets[0].from === Date.UTC(2026, 9, 22) && f.events === 29 && f.visits.total === 9, JSON.stringify({ from: f.buckets[0].long, events: f.events, visits: f.visits.total }))
const reads = { month: (await ask('team', '?range=month&zone=UTC')).values, today: (await ask('team', '?range=today&zone=America/Los_Angeles')).values }
check('Postgres is asked for the events of the range and no others: from the first moment of its first day, to now', same(reads.month.slice(0, 2), [Date.UTC(2026, 9, 22), NOW]) && same(reads.today.slice(0, 2), [Date.UTC(2026, 10, 20, 8), NOW]), JSON.stringify(reads))
check('the members there are now, by level, whatever the range: three members, two on the list (the team’s own is one), one LP; someone listed who has never come is not an account yet', [utc.today, utc.week, utc.month].every((one) => same(one.accounts.members, MEMBERS)), JSON.stringify(utc.week.accounts.members))
check('the photos waiting for approval are counted from Photos, as they are now: two', [utc.today, utc.week, utc.month].every((one) => one.photos.waiting === 2), String(utc.week.photos.waiting))
check('the latest are the newest six that have happened, newest first, each an event and nothing more', utc.week.latest.length === 6 && same(utc.week.latest, EVENTS.filter((event) => event.at <= NOW).slice(-6).reverse()), JSON.stringify(utc.week.latest))

// ---- Whose days
f = utc.today
check('today, by the server’s clock: twenty-four hours from its midnight; 3 visits, an account made, and two orders ($95)', f.buckets.length === 24 && f.buckets[0].from === Date.UTC(2026, 10, 20) && f.visits.total === 3 && f.accounts.made === 1 && f.store.all.ordered === 2 && f.store.all.dollars === 95, JSON.stringify({ visits: f.visits.total, made: f.accounts.made, all: f.store.all }))
f = la.today
check('today, for someone in California: their own day, which began at their midnight; what happened yesterday evening there is not today’s: 2 visits, no account made, one order ($40)', f.buckets.length === 24 && f.buckets[0].from === Date.UTC(2026, 10, 20, 8) && f.visits.total === 2 && f.accounts.made === 0 && f.store.all.ordered === 1 && f.store.all.dollars === 40, JSON.stringify({ from: new Date(f.buckets[0].from).toISOString(), visits: f.visits.total, made: f.accounts.made, all: f.store.all }))
f = la.month
const firstNov = f.buckets.findIndex((b) => b.long === 'Sunday, November 1')
check('30 days, for someone in California: days begin at their midnight, on either side of the night the clocks went back, and a visit either side of that midnight is on its own day', f.buckets[0].from === Date.UTC(2026, 9, 22, 7) && f.buckets[29].from === Date.UTC(2026, 10, 20, 8) && firstNov === 10 && f.buckets[firstNov].from === Date.UTC(2026, 10, 1, 7) && f.buckets[firstNov + 1].from === Date.UTC(2026, 10, 2, 8) && same(f.visits.by[firstNov - 1], { desktop: 1, phone: 0 }) && same(f.visits.by[firstNov], { desktop: 0, phone: 1 }), JSON.stringify(f.buckets.slice(9, 12).map((b) => [b.long, new Date(b.from).toISOString()])) + JSON.stringify(f.visits.by.slice(9, 12)))
check('…and their thirty days begin seven hours after the server’s, so what happened in between is not in them', la.month.events === 28 && utc.month.events === 29, `${la.month.events} ${utc.month.events}`)
const astray = []
for (const zone of ['Not/AZone', '', 'America/Los_Angeles; DROP TABLE events', '../../etc/passwd']) {
  got = await ask('team', `?range=month&zone=${encodeURIComponent(zone)}`)
  if (got.status !== 200 || !same(got.body.figures, pageSums(SOURCE, 'month', 'UTC'))) astray.push(zone)
}
got = await ask('team', '?range=month')
check('a time zone that is none, or no zone, is not gone by: the days are the server’s own, and nothing goes wrong', astray.length === 0 && same(got.body.figures, pageSums(SOURCE, 'month', 'UTC')), astray.join(' | '))

// The days the server cuts a range into, for a zone, are the days a browser that keeps that zone cuts it into.
// Tried through 2026 in zones whose clocks change in the small hours, at midnight (so that a day there has no
// midnight), by half an hour, or not at all: now and then through the year, and every few hours around each
// change of the clocks, from the day before it to a week after, while it is one of the days of the range.
const apart = []
const tried = { zones: ['America/Los_Angeles', 'Europe/London', 'Australia/Lord_Howe', 'Africa/Cairo', 'America/Havana', 'America/Santiago', 'Asia/Beirut', 'Asia/Kolkata', 'UTC'], moments: 0, changes: {} }
for (const zone of tried.zones) {
  const moments = []
  for (let at = Date.UTC(2026, 0, 1, 0, 7); at < Date.UTC(2027, 0, 1); at += 9 * D + 5 * H) moments.push([at, ['today', 'week', 'month']])
  process.env.TZ = zone
  const changes = []
  for (let at = Date.UTC(2026, 0, 1); at < Date.UTC(2027, 0, 1); at += H) if (new Date(at).getTimezoneOffset() !== new Date(at - H).getTimezoneOffset()) changes.push(at)
  process.env.TZ = 'UTC'
  tried.changes[zone] = changes.length
  for (const change of changes) for (let at = change - 36 * H + 7 * MIN, n = 0; at < change + 8 * D; at += 7 * H, n++) moments.push([at, n % 5 === 0 ? ['today', 'week', 'month'] : ['today', 'week']])
  for (const [at, ranges] of moments) {
    tried.moments++
    for (const range of ranges) {
      const servers = bucketsOf(range, at, zone)
      process.env.TZ = zone
      const browsers = bucketsOf(range, at)
      process.env.TZ = 'UTC'
      if (!same(servers, browsers) && apart.length < 5) apart.push(`${range} at ${new Date(at).toISOString()} in ${zone}`)
    }
  }
}
check(`the server’s days for a zone are that zone’s browser’s days, labels and all: ${tried.zones.length} zones, ${tried.moments.toLocaleString('en-US')} moments of 2026, closest around each change of the clocks`, apart.length === 0 && tried.changes['Africa/Cairo'] === 2 && tried.changes['America/Havana'] === 2 && tried.changes['Australia/Lord_Howe'] === 2 && tried.changes['Asia/Kolkata'] === 0, apart.join('; ') || JSON.stringify(tried.changes))

// ---- Nothing of anyone in the answer
const whole = JSON.stringify([utc, la])
const found = ['@', 'example', 'Tess', 'Morgan', 'Lee', 'Ivy', 'Max', 'Ada', '4155550', 'Example St', 'Sample Rd', 'SV-', 'VIP10', 'Chromatic', 'Workspace', 'rec0'].filter((word) => whole.includes(word))
check('nothing in the answer says who did anything, or what was bought: no address, name, number, order or product; counts, sums, and the last few events', found.length === 0 && same(Object.keys(utc.week).sort(), ['accounts', 'apps', 'buckets', 'events', 'latest', 'photos', 'promos', 'range', 'store', 'survey', 'updates', 'visits']) && utc.month.latest.every((event) => same(Object.keys(event).filter((key) => key !== 'props'), ['event', 'at', 'level', 'layout'])), found.join(', '))

// ---- The rules the page and the server both count by
check('what makes an order a sale: one of a thing the store has, with a day to it, not refunded; never one of a document', saleOf({ placed: '2026-11-20T10:00:00Z', status: 'Paid', paid: 39.6, points: 12.2, promo: 'code' }, 'Book')?.dollars === 40 && saleOf({ placed: '2026-11-20T10:00:00Z', status: 'Paid', paid: 5, promo: 'none' }, 'Art')?.kind === 'art' && saleOf({ placed: '2026-11-20T10:00:00Z', status: 'Refunded', paid: 5, promo: 'none' }, 'Art') === null && saleOf({ placed: '2026-11-20T10:00:00Z', status: 'Points', points: 10, promo: 'none' }, 'Document') === null && saleOf({ placed: '', status: 'Paid', paid: 5, promo: 'none' }, 'Art') === null && saleOf({ placed: '2026-11-20T10:00:00Z', status: 'Paid', paid: 5, promo: 'none' }, undefined) === null && saleOf({ placed: '2026-11-20T10:00:00Z', status: 'Paid', paid: -5, points: -1, promo: 'none' }, 'Other')?.dollars === 0)
check('what an order’s own line says was entered at checkout: a code, a referral, or nothing', promoOf('Code VIP10, 10% off') === 'code' && promoOf('Referred by ada@example.com') === 'referral' && promoOf('') === 'none' && promoOf(undefined) === 'none')
check('who is one of the members there are: an LP, someone else with a Role, anyone with none; and not someone listed who has not proved their address', accountAt({ roles: ['LP', 'Founder'], listed: true, proved: true }) === 'lp' && accountAt({ roles: ['Investor'], listed: true, proved: true }) === 'whitelisted' && accountAt({ roles: [], listed: false, proved: false }) === 'member' && accountAt({ roles: ['LP'], listed: true, proved: false }) === null)

// ---- An event taken by the server is in the figures
const before = (await ask('team', '?range=today&zone=UTC')).body.figures
const post = await inbox.POST(new Request('https://store.test/api/event', { method: 'POST', headers: { 'content-type': 'application/json', cookie: WHO.lp }, body: JSON.stringify({ events: [{ event: 'app_opened', at: NOW, level: 'lp', layout: 'desktop', props: { app: 'myvip' } }, { event: 'update_opened', at: NOW, level: 'lp', layout: 'desktop' }] }) }))
const after = (await ask('team', '?range=today&zone=UTC')).body.figures
check('events posted to the server (api/event.ts) are kept, and are in the Dashboard’s figures the next time it is asked: counted, and first among the latest', (await post.json()).kept === 2 && after.events === before.events + 2 && after.updates.opened === before.updates.opened + 1 && same(after.apps.find((one) => one.app === 'myvip'), { app: 'myvip', count: 1 }) && same(after.latest.slice(0, 2).map((event) => `${event.event}:${event.level}`).sort(), ['app_opened:lp', 'update_opened:lp']), JSON.stringify({ before: before.events, after: after.events, latest: after.latest.slice(0, 2) }))

// ---- Where the figures cannot be had
store.standIn(null)
got = await ask('team')
check('with no database (DATABASE_URL is not set) the team is told the figures cannot be had, and is given none: not noughts that would be taken for figures', got.status === 503 && got.body.error === 'unkept' && !('figures' in got.body) && got.said.length === 0, JSON.stringify(got))
check('…and anyone else is told what they always are', (await ask('lp')).text === '{"error":"forbidden"}' && (await ask(null)).status === 403)
const broken = database()
broken.down = true
store.standIn(broken.ask)
got = await ask('team')
check('with a database that is down, the same: no figures, nothing thrown, and what went wrong in the server’s log', got.status === 503 && got.body.error === 'server' && !('figures' in got.body) && got.said.length === 1 && /the database is down/.test(got.said[0]), JSON.stringify(got))
const fresh = database()
store.standIn(fresh.ask)
got = await ask('team')
check('with a database that has no table yet, nothing has been counted, and that is what it says: no events, and the store’s own record as it is', got.status === 200 && got.body.figures.events === 0 && got.body.figures.visits.total === 0 && got.body.figures.latest.length === 0 && got.body.figures.store.all.ordered === 6 && got.body.figures.store.all.dollars === 635 && same(got.body.figures.accounts.members, MEMBERS) && fresh.rows === null, JSON.stringify(got.body).slice(0, 300))
store.standIn(db.ask)
airtable.down = T.orders
got = await ask('team')
check('with Airtable not answering for Orders, there are no figures: money is not shown as nought for want of the record', got.status === 503 && !('figures' in got.body) && got.said.length === 1, JSON.stringify(got))
airtable.down = 'all'
got = await ask('team')
const lost = await ask('lp')
check('with Airtable not answering at all, it cannot be found out who is asking: the team’s own are told what anyone is, until it can', got.status === 403 && got.text === '{"error":"forbidden"}' && lost.text === got.text && got.statements === 0 && got.said.length === 1, JSON.stringify(got))
airtable.down = null
got = await ask('team')
check('and when everything answers again, so does it', got.status === 200 && got.body.figures.store.all.ordered === 6, String(got.status))

Date.now = clock
rmSync(out, { recursive: true, force: true })
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
