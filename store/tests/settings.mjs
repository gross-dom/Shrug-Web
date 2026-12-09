// Settings on the real site (api/settings.ts; what it is kept in, api/_lib/content.ts; what everybody's desk
// is told of it, api/store.ts and api/_lib/settings.ts), checked by itself: the endpoints are run as Vercel
// would run them, with a stand-in where the Postgres is (tests/database.mjs) and one where Airtable is. Held
// here: what is set is read by Shrug's team and by nobody else, and what anyone else is told says nothing; who
// sees an app is saved by an Owner and by nobody else, whatever is sent; nothing can be saved but an app that
// can be set and one of the six choices; a save made from what no longer stands is not kept, and whoever made
// it is shown what stands, whether the other save came long before or in the same moment; every save kept is
// in History under the name of whoever made it, and no address is ever written to the database; each level
// of access is told which apps are not there for it, and nothing of who they are for; a save is everybody's
// within half a minute, and costs a visitor's arrival nothing; with no database, or one that is down, the
// site is as it comes and says a save has nowhere to go; and where an app's icon is, out or in Apps (Dom,
// 7 Dec), is kept beside who sees it and saved by the same door, by any of the team, and told to every desk.
//   node tests/settings.mjs
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { database } from './database.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-settings-'))
// (built together, in pieces that share what they have in common: the two endpoints and these checks have the one database, and the one memory of what is set, between them)
await build({ entryPoints: ['api/settings.ts', 'api/store.ts', 'api/_lib/events.ts', 'api/_lib/content.ts', 'api/_lib/settings.ts', 'api/_lib/session.ts', 'api/_lib/airtable.ts', 'shared/settings.ts'].map((from) => resolve(here, '..', from)), outdir: out, outbase: resolve(here, '..'), bundle: true, splitting: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' } })
const made = (name) => import(pathToFileURL(join(out, `${name}.mjs`)).href)
Object.assign(process.env, { AIRTABLE_TOKEN: 'test', SESSION_SECRET: 'a-test-secret', TZ: 'UTC' })
// (nothing of a table is kept from one read to the next here: _lib/airtable.ts, `lately`; tests/run.mjs checks it)
process.env.AIRTABLE_KEEP_SECONDS = '0'
delete process.env.DATABASE_URL
const api = await made('api/settings')
const shop = await made('api/store')
const store = await made('api/_lib/events')
const content = await made('api/_lib/content')
const kept = await made('api/_lib/settings')
const { sessionCookie } = await made('api/_lib/session')
const { T, F } = await made('api/_lib/airtable')
const rule = await made('shared/settings')

// The moment it is, which the checks move on: what is set is kept for half a minute, and that is checked.
let now = Date.UTC(2026, 11, 5, 18, 0)
const clock = Date.now
Date.now = () => now
const later = (seconds) => void (now += seconds * 1000)

// ---- The stand-ins
const tables = Object.fromEntries(Object.values(T).map((id) => [id, []]))
let rowsMade = 0
const rec = (table, fields) => {
  const row = { id: `rec${String(++rowsMade).padStart(14, '0')}`, createdTime: new Date(now - 90 * 864e5).toISOString(), fields: { ...fields } }
  tables[table].push(row)
  return row
}
/** Every table asked of Airtable, in order; and Airtable made not to answer. */
const read = []
const airtable = { down: false }
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  // (nothing here writes to Airtable, or asks anything of anywhere else)
  if (url.host !== 'api.airtable.com' || (init.method ?? 'GET') !== 'GET') throw new Error(`unexpected request to ${url.host}`)
  const table = url.pathname.split('/')[3]
  read.push(Object.keys(T).find((name) => T[name] === table) ?? table)
  if (airtable.down) return new Response('{}', { status: 503 })
  return new Response(JSON.stringify({ records: tables[table] ?? [] }), { headers: { 'content-type': 'application/json' } })
}

const M = F.member
const proved = new Date(now - 30 * 864e5).toISOString()
const olive = rec(T.members, { [M.name]: 'Olive Owner', [M.email]: 'Olive@Example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved, [M.phone]: '+14155550161' })
const ed = rec(T.members, { [M.name]: 'Ed Editor', [M.email]: 'ed@example.test', [M.role]: ['Team'], [M.confirmed]: proved, [M.phone]: '+14155550162' })
// (an Owner as well, who has chosen a name of her own: History has her under it)
const una = rec(T.members, { [M.name]: 'Una Example', [M.displayName]: 'Una', [M.email]: 'una@example.test', [M.role]: ['Owner', 'Team'], [M.confirmed]: proved })
// (Owner with no Team beside it is nobody: a standard member)
rec(T.members, { [M.name]: 'Otto Example', [M.email]: 'otto@example.test', [M.role]: ['Owner'], [M.phone]: '+14155550163' })
rec(T.members, { [M.name]: 'Lee Example', [M.email]: 'lee@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 1'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Ivy Investor', [M.email]: 'ivy@example.test', [M.role]: ['Investor'], [M.confirmed]: proved })
rec(T.members, { [M.email]: 'morgan@example.test', [M.displayName]: 'Morgan Member', [M.phone]: '+14155550164' })
// (one of the team, and an Owner, whose address has since been blocked)
rec(T.members, { [M.name]: 'Bea Blocked', [M.email]: 'bea@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.blocked, { [F.blocked.entry]: 'bea@example.test' })

// ---- Asking
let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`)
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const cookieOf = (email) => sessionCookie(email, 'text').split(';')[0]
const WHO = { olive: cookieOf('olive@example.test'), ed: cookieOf('ed@example.test'), una: cookieOf('una@example.test'), otto: cookieOf('otto@example.test'), lp: cookieOf('lee@example.test'), investor: cookieOf('ivy@example.test'), member: cookieOf('morgan@example.test'), blocked: cookieOf('bea@example.test'), gone: cookieOf('nobody@example.test'), forged: 'shrug_session=bm90LWEtc2Vzc2lvbg.forged' }
let db = database()
/** Asks an endpoint as someone (null: nobody signed in), and says what came back, what was read of Airtable, what was asked of the database, and what went to the log. */
async function ask(who, method = 'GET', body, of = api, path = 'settings') {
  const said = []
  const loud = console.error
  console.error = (...words) => said.push(words.map(String).join(' '))
  read.length = 0
  const before = db.asked.length
  try {
    const res = await of[method](new Request(`https://store.test/api/${path}`, { method, headers: { ...(who ? { cookie: WHO[who] } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined }))
    const text = await res.text()
    return { status: res.status, text, body: JSON.parse(text), headers: [...res.headers].map(([name, value]) => `${name}: ${value}`).sort().join(' | '), read: [...read], asked: db.asked.slice(before), said }
  } finally {
    console.error = loud
  }
}
const saveAs = (who, changes) => ask(who, 'POST', { changes })
const storeFor = (who) => ask(who, 'GET', undefined, shop, 'store')
const change = (app, from, to) => ({ app, from, to })
const NOBODY_ELSE = [null, 'forged', 'gone', 'member', 'investor', 'lp', 'otto', 'blocked']
const stands = () => db.content?.get('apps')

// ---- With nowhere to keep it (DATABASE_URL is not set): the site as it comes
store.standIn(null)
let got = await ask('olive')
check('with no database, the team is told nothing is set and that there is nowhere to keep it', got.status === 200 && same(got.body, { sees: {}, place: {}, history: [], notes: [], owner: true, kept: false }), got.text)
got = await saveAs('olive', [change('modretro', 'everyone', 'nobody')])
check('…and a save is told it was not kept', got.status === 503 && same(got.body, { error: 'unkept' }), got.text)
got = await storeFor(null)
check('…and nothing is hidden from anyone', got.status === 200 && same(got.body.hidden, []), JSON.stringify(got.body.hidden))

// ---- A database, with nothing in it yet: not even the tables
store.standIn(db.ask)
kept.forget()
got = await ask('olive')
check('one of the team who is an Owner is told what is set, which is nothing yet, and that she is an Owner', got.status === 200 && same(got.body, { sees: {}, place: {}, history: [], notes: [], owner: true, kept: true }) && /cache-control: no-store/.test(got.headers), got.text)
check('…for which Airtable was asked who she is and whether she is blocked, and the database three things, none a table’s making: what is set, its saves, and what was done to the products', same([...got.read].sort(), ['blocked', 'members']) && got.asked.length === 3 && got.asked.every((a) => [content.ASKS.now, content.ASKS.past, content.ASKS.latest].includes(a.statement)) && same(got.asked.filter((a) => a.statement !== content.ASKS.now).map((a) => a.values[0]).sort(), ['apps', 'noted:%']), JSON.stringify([got.read, got.asked]))
got = await ask('ed')
check('one of the team who is not an Owner is told the same, and that he is not one', got.status === 200 && same(got.body, { sees: {}, place: {}, history: [], notes: [], owner: false, kept: true }), got.text)

// ---- Who is answered
const refusals = []
for (const who of NOBODY_ELSE) for (const method of ['GET', 'POST']) refusals.push({ who, method, ...(await ask(who, method, method === 'POST' ? { changes: [change('modretro', 'everyone', 'nobody')] } : undefined)) })
check('nobody else is: a visitor, a forged session, a session with no row, a member, someone on the list, an LP, an Owner who is not of the team, one of the team who is blocked', refusals.every((r) => r.status === 403), JSON.stringify(refusals.map((r) => [r.who, r.method, r.status])))
check('…each is told the same thing, which says nothing', refusals.every((r) => r.text === '{"error":"forbidden"}' && r.headers === refusals[0].headers), JSON.stringify(refusals.map((r) => r.text)))
check('…and nothing is asked of the database for any of them, nor written', refusals.every((r) => r.asked.length === 0) && !db.content && !db.changes, JSON.stringify(refusals.map((r) => r.asked.length)))
got = await saveAs('ed', [change('modretro', 'everyone', 'nobody')])
check('who sees an app is not an Editor’s to change: he is told it is an Owner’s, and nothing is asked of the database', got.status === 403 && same(got.body, { error: 'owner' }) && got.asked.length === 0, got.text)

// ---- What can be saved
const NOT_SAVES = [undefined, {}, { changes: 'modretro' }, { changes: [] }, { changes: [null] }, { changes: [change('dashboard', 'everyone', 'nobody')] }, { changes: [change('admin', 'everyone', 'nobody')] }, { changes: [change('nonesuch', 'everyone', 'nobody')] }, { changes: [change('modretro', 'everyone', 'owners')] }, { changes: [change('modretro', 'anyone', 'nobody')] }, { changes: [change('modretro', 'nobody', 'nobody')] }, { changes: [change('modretro', 'everyone', 'nobody'), change('modretro', 'everyone', 'team')] }, { changes: [{ app: 'modretro', to: 'nobody' }] }, { changes: Array.from({ length: 40 }, () => change('mail', 'everyone', 'nobody')) }, 'not json']
const notSaved = []
for (const body of NOT_SAVES) notSaved.push(await ask('olive', 'POST', body))
check('what is not a change to an app that can be set, to one of the six choices, is not a save: no list, an empty one, the team’s own windows, an app there is not, a choice there is not, no change at all, an app twice', notSaved.every((r) => r.status === 400 && same(r.body, { error: 'changes' }) && r.asked.length === 0), JSON.stringify(notSaved.map((r) => [r.status, r.text, r.asked.length])))

// ---- A save
got = await saveAs('olive', [change('modretro', 'everyone', 'nobody'), change('photobooth', 'everyone', 'members')])
check('an Owner’s save is kept, and she is told what is now set', got.status === 200 && got.body.ok === true && got.body.kept === true && same(got.body.sees, { photobooth: 'members', modretro: 'nobody' }), got.text)
check('…and History has it: a line to each app, in Settings’ order, under her name, with what it was and what it is', got.body.history.length === 2 && same(got.body.history.map(({ app, from, to, by, at }) => [app, from, to, by, at]), [['photobooth', 'everyone', 'members', 'Olive Owner', now], ['modretro', 'everyone', 'nobody', 'Olive Owner', now]]) && new Set(got.body.history.map((c) => c.id)).size === 2, JSON.stringify(got.body.history))
check('…the tables were made for it, it being the first there has been', !!db.content && !!db.changes && content.TABLES.every((statement) => got.asked.some((a) => a.statement === statement)), JSON.stringify(got.asked.map((a) => a.statement.slice(0, 40))))
check('…what stands is version 1, and the save is written down with her row in Members', same(stands()?.value, { sees: { photobooth: 'members', modretro: 'nobody' } }) && stands()?.version === 1 && db.changes.length === 1 && db.changes[0].member === olive.id && db.changes[0].saved_by === 'Olive Owner' && same(db.changes[0].was, null), JSON.stringify([stands(), db.changes]))
got = await saveAs('una', [change('mail', 'everyone', 'whitelisted')])
check('another Owner’s save is under the name she chose', got.status === 200 && got.body.history[0].by === 'Una' && got.body.history[0].app === 'mail' && got.body.history.length === 3 && db.changes[1].member === una.id && stands().version === 2, JSON.stringify(got.body.history))
got = await ask('ed')
check('an Editor reads what the Owners have set, and its History', got.status === 200 && same(got.body.sees, { mail: 'whitelisted', photobooth: 'members', modretro: 'nobody' }) && got.body.history.length === 3 && got.body.owner === false, got.text)

// ---- Two people, one app
got = await saveAs('una', [change('modretro', 'everyone', 'team')])
check('a save made from what no longer stands is not kept: she is told it has changed, and shown what stands', got.status === 409 && got.body.error === 'changed' && got.body.sees.modretro === 'nobody' && got.body.history.length === 3 && stands().version === 2 && db.changes.length === 2, got.text)
got = await saveAs('una', [change('notes', 'everyone', 'team'), change('modretro', 'everyone', 'team')])
check('…nor is any part of a save one of whose changes was', got.status === 409 && !('notes' in got.body.sees) && stands().version === 2 && db.changes.length === 2, got.text)
// (Olive's save arrives between Una's being weighed and its being written: the database keeps the first, and Una's is not kept)
db.between = () => {
  db.between = null
  const was = stands()
  const value = { sees: { ...was.value.sees, notes: 'lps' } }
  db.content.set('apps', { ...was, value, version: was.version + 1 })
  db.changes.push({ id: ++db.made, at: now, saved_by: 'Olive Owner', member: olive.id, key: 'apps', version: was.version + 1, was: was.value, became: value })
}
got = await saveAs('una', [change('notes', 'everyone', 'team')])
check('two saves in the same moment: the second is not kept, and is shown the first', got.status === 409 && got.body.error === 'changed' && got.body.sees.notes === 'lps' && got.body.history[0].by === 'Olive Owner' && stands().version === 3 && db.changes.length === 3, got.text)
got = await saveAs('una', [change('notes', 'lps', 'team')])
check('…and made again from what stands, it is kept', got.status === 200 && got.body.sees.notes === 'team' && stands().version === 4 && got.body.history[0].by === 'Una' && same([got.body.history[0].from, got.body.history[0].to], ['lps', 'team']), got.text)

// ---- Putting back
got = await saveAs('olive', [change('photobooth', 'members', 'everyone')])
check('an app set back to how it comes is not kept as set at all, and putting it back is one more line of History', got.status === 200 && !('photobooth' in got.body.sees) && !('photobooth' in stands().value.sees) && same([got.body.history[0].app, got.body.history[0].from, got.body.history[0].to], ['photobooth', 'members', 'everyone']) && got.body.history.length === 6, got.text)
check('nothing is ever taken out of History: every save kept is still there, oldest last', db.changes.length === 5 && db.changes.every((row, i) => row.version === i + 1) && got.body.history.at(-1).app === 'modretro' && got.body.history.at(-1).to === 'nobody', JSON.stringify(db.changes.map((row) => row.version)))

// ---- What the database is asked
check('the database was asked nothing but the statements the content store is made of', db.asked.every((a) => [...content.TABLES, content.ASKS.now, content.ASKS.save, content.ASKS.past, content.ASKS.latest].includes(a.statement)), JSON.stringify(db.asked.map((a) => a.statement.slice(0, 40))))
check('content.sql is the statements the server makes the tables with, and no others', same(readFileSync(resolve(here, '../api/_lib/content.sql'), 'utf8').split('\n').filter((line) => !line.startsWith('--')).join('\n').split(';').map((s) => s.trim()).filter(Boolean), content.TABLES))
check('no address was ever written to it: a save is under a name and a row', !JSON.stringify(db.asked).includes('@') && !JSON.stringify(db.changes).includes('@'), '')
check('it is asked by GET and POST alone', Object.keys(api).sort().join() === 'GET,POST')

// ---- What each desk is told
later(31)
got = await saveAs('olive', [change('updates', 'everyone', 'lps')])
// what is set now: mail for the whitelisted, modretro for no one, notes for the team, updates for LPs
check('what is set, for the checks below', same(got.body.sees, { notes: 'team', mail: 'whitelisted', modretro: 'nobody', updates: 'lps' }), JSON.stringify(got.body.sees))
const desks = {}
for (const who of [null, 'member', 'otto', 'investor', 'lp', 'ed', 'olive', 'blocked', 'gone']) desks[who ?? 'visitor'] = await storeFor(who)
check('a visitor is told the apps that are not there for a visitor, in Settings’ order', desks.visitor.status === 200 && same(desks.visitor.body.hidden, ['notes', 'mail', 'modretro', 'updates']), JSON.stringify(desks.visitor.body.hidden))
check('a member, those not there for someone logged in; and an Owner who is not of the team is a member', same(desks.member.body.hidden, ['notes', 'mail', 'modretro', 'updates']) && same(desks.otto.body.hidden, desks.member.body.hidden) && !('owner' in desks.otto.body), JSON.stringify([desks.member.body.hidden, desks.otto.body.hidden]))
check('someone on Shrug’s list, fewer; an LP, fewer still', same(desks.investor.body.hidden, ['notes', 'modretro', 'updates']) && same(desks.lp.body.hidden, ['notes', 'modretro']), JSON.stringify([desks.investor.body.hidden, desks.lp.body.hidden]))
check('the team, only what is for no one; and an Owner is told that they are one, and an Editor is not', same(desks.ed.body.hidden, ['modretro']) && same(desks.olive.body.hidden, ['modretro']) && desks.olive.body.owner === true && !('owner' in desks.ed.body), JSON.stringify([desks.ed.body, desks.olive.body].map((b) => [b.hidden, b.owner])))
check('one of the team who is blocked, and a session with no row, are visitors', same(desks.blocked.body.hidden, desks.visitor.body.hidden) && desks.blocked.body.status === 'visitor' && same(desks.gone.body.hidden, desks.visitor.body.hidden), JSON.stringify([desks.blocked.body.hidden, desks.gone.body.hidden]))
check('nobody’s desk is told who an app is for, or anything of History', Object.values(desks).every((desk) => !('sees' in desk.body) && !('history' in desk.body) && !/"sees"|"history"/.test(desk.text)) && [desks.visitor, desks.member, desks.lp].every((desk) => !/"whitelisted"|"lps"|"nobody"|"team"/.test(desk.text)), '')
check('…nor, while no app has been moved from where it comes, anything of where apps are', Object.values(desks).every((desk) => !('place' in desk.body)), '')
check('the rule the server hides by is the one the page has: each level, for each of the six choices', rule.SEES.every(({ id }) => same(['visitor', 'member', 'whitelisted', 'lp', 'team'].map((whose) => rule.thereFor(id, whose)), { everyone: [true, true, true, true, true], members: [false, true, true, true, true], whitelisted: [false, false, true, true, true], lps: [false, false, false, true, true], team: [false, false, false, false, true], nobody: [false, false, false, false, false] }[id])), '')

// ---- Kept for half a minute
later(31)
let asked = db.asked.length
for (let i = 0; i < 5; i++) await storeFor(i % 2 ? 'member' : null)
check('five desks in a row cost the database one reading of what is set', db.asked.length - asked === 1 && db.asked.at(-1).statement === content.ASKS.now, String(db.asked.length - asked))
// (a save made somewhere else: by another of the server's instances, which this one is not told of)
const elsewhere = stands()
db.content.set('apps', { ...elsewhere, value: { sees: { ...elsewhere.value.sees, weather: 'nobody' } }, version: elsewhere.version + 1 })
got = await storeFor(null)
check('a save made on another instance is not this one’s for the rest of the half minute', !got.body.hidden.includes('weather'), JSON.stringify(got.body.hidden))
later(31)
got = await storeFor(null)
check('…and is, after it', got.body.hidden.includes('weather'), JSON.stringify(got.body.hidden))
got = await saveAs('olive', [change('weather', 'nobody', 'everyone')])
const after = await storeFor(null)
check('a save made on this instance is everybody’s at once', got.status === 200 && !after.body.hidden.includes('weather'), JSON.stringify(after.body.hidden))
check('the team’s own window is never told what was kept a moment ago: it reads what stands', (await ask('ed')).asked.some((a) => a.statement === content.ASKS.now), '')

// ---- What is kept is read with care
const sound = stands()
db.content.set('apps', { ...sound, value: { sees: { modretro: 'nobody', dashboard: 'nobody', admin: 'nobody', mail: 'owners', notes: 'everyone', nonesuch: 'team' }, more: true } })
got = await ask('olive')
check('something in the database that is not an app that can be set, or not one of the choices, is not read as set', same(got.body.sees, { modretro: 'nobody' }), JSON.stringify(got.body.sees))
db.content.set('apps', { ...sound, value: 'nonsense' })
got = await ask('olive')
check('…and something that is not settings at all reads as nothing set', got.status === 200 && same(got.body.sees, {}), got.text)
db.content.set('apps', sound)

// ---- A database that is down
later(31)
await storeFor(null)
db.down = true
got = await ask('olive')
check('with the database down, the team is told what is set cannot be had, and not that nothing is', got.status === 503 && same(got.body, { error: 'server' }) && got.said.length === 1, got.text)
got = await saveAs('olive', [change('weather', 'everyone', 'nobody')])
check('…and a save is told it was not kept', got.status === 503 && same(got.body, { error: 'server' }), got.text)
later(31)
asked = db.asked.length
const down = []
for (let i = 0; i < 4; i++) down.push(await storeFor(i % 2 ? 'lp' : null))
check('…every desk is still answered, with what was last read of what is set', down.every((r) => r.status === 200) && same(down[0].body.hidden, ['notes', 'mail', 'modretro', 'updates']) && same(down[1].body.hidden, ['notes', 'modretro']), JSON.stringify(down.map((r) => [r.status, r.body.hidden])))
check('…and the database is tried once in the half minute, not by every desk', db.asked.length - asked === 1 && down[0].said.length === 1 && down.slice(1).every((r) => r.said.length === 0), String(db.asked.length - asked))
db.down = false
later(31)
got = await storeFor(null)
check('and when it answers again, so does everything', (await ask('olive')).status === 200 && same(got.body.hidden, ['notes', 'mail', 'modretro', 'updates']), JSON.stringify(got.body.hidden))

// ---- Airtable not answering
airtable.down = true
got = await ask('olive')
const lost = await saveAs('olive', [change('weather', 'everyone', 'nobody')])
check('with Airtable not answering it cannot be found out who is asking: the team’s own are told what anyone is, and nothing is saved', got.status === 403 && got.text === '{"error":"forbidden"}' && lost.status === 403 && got.asked.length === 0 && lost.asked.length === 0, JSON.stringify([got.text, lost.text]))
airtable.down = false

// ---- Where an app's icon is: out (on the desktop or in the Dock), or in Apps (Dom, 7 Dec)
later(31)
let version = stands().version
const seesWere = (await ask('olive')).body.sees
check('as they come, the seven that come in Apps are in it and every other app is out, Write among them', same(rule.SETTABLE_APPS.filter((id) => rule.comesAt(id) === 'apps'), ['quicktime', 'updates', 'weather', 'portal', 'terminal', 'notepad', 'spotify']) && rule.comesAt('write') === 'desk' && same(rule.PLACES.map((one) => one.name), ['Public Apps', 'Hidden Apps']), '')
got = await saveAs('ed', [change('weather', 'apps', 'desk')])
check('where an app is, is any of the team’s to change: an Editor’s move is kept, and he is told where things are now', got.status === 200 && got.body.ok === true && got.body.owner === false && same(got.body.place, { weather: 'desk' }) && stands().version === version + 1 && same(stands().value.place, { weather: 'desk' }), got.text)
check('…who sees each app is as it was, and History has the move, under his name, as where it was and where it is', same(got.body.sees, seesWere) && same(stands().value.sees, seesWere) && same([got.body.history[0]].map(({ app, from, to, by }) => [app, from, to, by])[0], ['weather', 'apps', 'desk', 'Ed Editor']) && db.changes.at(-1).member === ed.id, JSON.stringify(got.body.history[0]))
got = await saveAs('ed', [change('write', 'desk', 'apps'), change('halloffame', 'everyone', 'members')])
check('…a save of his with who sees an app in it is still not his to make: none of it is kept, and nothing is asked of the database', got.status === 403 && same(got.body, { error: 'owner' }) && got.asked.length === 0 && stands().version === version + 1, got.text)
got = await saveAs('olive', [change('halloffame', 'desk', 'apps'), change('halloffame', 'everyone', 'members')])
check('an Owner’s save may move an app and change who sees it at once: both are kept, each a line of History with an id of its own', got.status === 200 && same(got.body.place, { halloffame: 'apps', weather: 'desk' }) && got.body.sees.halloffame === 'members' && same(got.body.history.slice(0, 2).map(({ app, from, to }) => [app, from, to]), [['halloffame', 'everyone', 'members'], ['halloffame', 'desk', 'apps']]) && new Set(got.body.history.map((c) => c.id)).size === got.body.history.length, JSON.stringify(got.body.history.slice(0, 2)))
got = await saveAs('una', [change('weather', 'apps', 'desk')])
check('a move made from where an app no longer is, is not kept: she is told it has changed, and shown where things are', got.status === 409 && got.body.error === 'changed' && same(got.body.place, { halloffame: 'apps', weather: 'desk' }) && stands().version === version + 2, got.text)
const NOT_MOVES = [[change('weather', 'desk', 'desk')], [change('weather', 'desk', 'everyone')], [change('weather', 'members', 'apps')], [change('weather', 'desk', 'dock')], [change('admin', 'desk', 'apps')], [change('dashboard', 'desk', 'apps')], [change('weather', 'desk', 'apps'), change('weather', 'desk', 'apps')]]
const notMoved = []
for (const changes of NOT_MOVES) notMoved.push(await saveAs('olive', changes))
check('what is not an app that can be set, moved from one of the two places to the other, is not a move: the same place twice, a place and a choice, a place there is not, the team’s own windows, an app twice', notMoved.every((r) => r.status === 400 && same(r.body, { error: 'changes' }) && r.asked.length === 0) && stands().version === version + 2, JSON.stringify(notMoved.map((r) => [r.status, r.text])))
// (everybody's desk is told where the moved ones are, and nothing else new)
later(31)
const placed = {}
for (const who of [null, 'member', 'lp', 'ed', 'olive']) placed[who ?? 'visitor'] = await storeFor(who)
check('everybody’s desk is told where the apps that have been moved are, whoever they are', Object.values(placed).every((desk) => desk.status === 200 && same(desk.body.place, { halloffame: 'apps', weather: 'desk' })), JSON.stringify(Object.values(placed).map((desk) => desk.body.place)))
check('…and still nothing of who an app is for, or of History', Object.values(placed).every((desk) => !('sees' in desk.body) && !('history' in desk.body)), '')
got = await saveAs('ed', [change('weather', 'desk', 'apps')])
check('an app moved back to where it comes is not kept as moved at all, and moving it back is one more line of History', got.status === 200 && same(got.body.place, { halloffame: 'apps' }) && same(stands().value.place, { halloffame: 'apps' }) && same([got.body.history[0].app, got.body.history[0].from, got.body.history[0].to], ['weather', 'desk', 'apps']), got.text)
got = await saveAs('olive', [change('halloffame', 'apps', 'desk'), change('halloffame', 'members', 'everyone')])
check('…and with every app back where it comes, what is kept has nothing of places in it, as before there were any', got.status === 200 && same(got.body.place, {}) && !('place' in stands().value) && !('halloffame' in got.body.sees), JSON.stringify(stands().value))
later(31)
check('…and no desk is told of any', !('place' in (await storeFor(null)).body), '')
// (what is kept is read with care here too)
const whole = stands()
db.content.set('apps', { ...whole, value: { ...whole.value, place: { weather: 'desk', notes: 'desk', spotify: 'apps', admin: 'apps', nonesuch: 'desk', mail: 'dock', write: 'apps' } } })
got = await ask('olive')
check('something kept that is not an app that can be set, or not one of the two places, or is where the app comes anyway, is not read as moved', same(got.body.place, { write: 'apps', weather: 'desk' }), JSON.stringify(got.body.place))
db.content.set('apps', { ...whole, value: { ...whole.value, place: 'nonsense' } })
got = await ask('olive')
check('…and something that is not places at all reads as nothing moved', got.status === 200 && same(got.body.place, {}), got.text)
db.content.set('apps', whole)

// ---- A fresh database, asked for History before anything was ever saved
db = database()
store.standIn(db.ask)
kept.forget()
got = await ask('olive')
check('a database with no tables is one where nothing has been set: it is not made to have them by being read', got.status === 200 && same(got.body.sees, {}) && same(got.body.place, {}) && same(got.body.history, []) && !db.content && !db.changes, got.text)

// ---- What was done to the products, for History (Dom, 9 Dec: "History didn't show the change I made (hiding
// items in 'read')"): lines written beside the saves (api/_lib/content.ts, `note`; api/_lib/noted.ts), read back
// with what is set, the newest first, and no part of the saves of anything else
check('…nor is it made to by being asked what was done to the products, of which there is nothing', same(got.body.notes, []), JSON.stringify(got.body.notes))
const first = await content.note('noted:products', { app: 'books', what: '“Shrug Book” hidden' }, { by: 'Ed Editor', member: ed.id })
check('a line of what was done to a product is written, the tables made for it as for a first save, and it is given a number and when', !!first && /^\d+$/.test(first.id) && first.at === now && !!db.content && db.changes.length === 1 && same(db.changes[0].became, { app: 'books', what: '“Shrug Book” hidden' }) && db.changes[0].version === 0 && db.changes[0].was === null && db.changes[0].member === ed.id, JSON.stringify([first, db.changes]))
later(40)
await content.note('noted:products', { app: 'workspace', what: 'Products re-arranged' }, { by: 'Una', member: una.id })
// (and one that is not a line at all, which is not read as one)
await content.note('noted:products', { what: 7 }, { by: 'Una', member: una.id })
got = await ask('olive')
check('the team is told them with what is set, the newest first: whose app, what, by whom (their name, never their address) and when', got.status === 200 && same(got.body.notes, [{ id: `n${db.changes[1].id}`, at: now, by: 'Una', app: 'workspace', what: 'Products re-arranged' }, { id: `n${first.id}`, at: first.at, by: 'Ed Editor', app: 'books', what: '“Shrug Book” hidden' }]) && !/@/.test(JSON.stringify(got.body.notes)), JSON.stringify(got.body.notes))
check('…and they are no part of the saves of what is set, which is still nothing', same(got.body.history, []) && same(got.body.sees, {}), JSON.stringify(got.body.history))
got = await saveAs('olive', [change('halloffame', 'everyone', 'members')])
check('a save of what is set comes back with them still', got.status === 200 && got.body.history.length === 1 && got.body.notes?.length === 2, got.text.slice(0, 300))
{
  // (the lines cannot be read: Settings opens all the same, with none)
  const asks = db.ask
  db.ask = async (statement, values) => {
    if (statement === content.ASKS.latest && values[0] === 'noted:%') throw new Error('the database is away')
    return asks(statement, values)
  }
  store.standIn(db.ask)
  got = await ask('ed')
  check('where the lines cannot be read, Settings opens with what is set and none of them, and it is logged', got.status === 200 && same(got.body.notes, []) && got.body.history.length === 1 && got.said.some((line) => /noted: not read/.test(line)), JSON.stringify([got.status, got.body.notes, got.said]))
  db.ask = asks
  store.standIn(db.ask)
}
const nobodyTold = []
for (const who of NOBODY_ELSE) nobodyTold.push(await ask(who))
check('nobody but the team is told any of it', nobodyTold.every((r) => r.status === 403 && !/Shrug Book|re-arranged/.test(r.text)), JSON.stringify(nobodyTold.map((r) => r.status)))
check('…and no desk is', !/Shrug Book|re-arranged|notes/.test((await storeFor(null)).text) && !/Shrug Book|re-arranged/.test((await storeFor('member')).text))

Date.now = clock
rmSync(out, { recursive: true, force: true })
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
