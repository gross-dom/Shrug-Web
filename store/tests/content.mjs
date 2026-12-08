// The things each app shows, set in Settings, on the real site (api/content.ts; what a list is,
// shared/content.ts and shared/lists; where it is kept, api/_lib/content.ts and api/_lib/items.ts), checked by
// itself: the endpoint is run as Vercel would run it, with a stand-in where the Postgres is
// (tests/database.mjs) and one where Airtable is. Held here: anybody is told the saved lists as the site shows
// them, and nothing of what is being prepared out of sight; the lists whole, their versions and History are
// the team's and nobody else's; a list is saved by an Editor or an Owner and by nobody else; nothing can be
// saved but a list this server knows, every thing in it weighed against the list's own fields; a first save
// says what the site was built with, so that History can say what changed and put it back; a save made from
// what no longer stands is not kept, whether the other came long before or in the same moment; every save
// kept is in History under the name of whoever made it, and no address is ever written to the database; what
// a list held before a save can be had back; a save is everybody's within half a minute, and costs a
// visitor's arrival nothing; and with no database, or one that is down, the site is as it was built.
//   node tests/content.mjs
import { build } from 'esbuild'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { database } from './database.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-content-'))
// (built together, in pieces that share what they have in common: the endpoint and these checks have the one database, and the one memory of what was read, between them)
await build({ entryPoints: ['api/content.ts', 'api/_lib/events.ts', 'api/_lib/content.ts', 'api/_lib/items.ts', 'api/_lib/session.ts', 'api/_lib/airtable.ts', 'shared/content.ts', 'shared/lists/index.ts', 'shared/settings.ts'].map((from) => resolve(here, '..', from)), outdir: out, outbase: resolve(here, '..'), bundle: true, splitting: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' } })
const made = (name) => import(pathToFileURL(join(out, `${name}.mjs`)).href)
Object.assign(process.env, { AIRTABLE_TOKEN: 'test', SESSION_SECRET: 'a-test-secret', TZ: 'UTC' })
process.env.AIRTABLE_KEEP_SECONDS = '0'
delete process.env.DATABASE_URL
const api = await made('api/content')
const store = await made('api/_lib/events')
const content = await made('api/_lib/content')
const lists = await made('api/_lib/items')
const { sessionCookie } = await made('api/_lib/session')
const { T, F } = await made('api/_lib/airtable')
const rules = await made('shared/content')
const { COLLECTIONS, collectionOf, collectionsOf } = await made('shared/lists/index')
const { SETTABLE_APPS } = await made('shared/settings')

// The moment it is, which the checks move on: what is saved is kept for half a minute, and that is checked.
let now = Date.UTC(2026, 11, 6, 18, 0)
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
const olive = rec(T.members, { [M.name]: 'Olive Owner', [M.email]: 'Olive@Example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
const ed = rec(T.members, { [M.name]: 'Ed Editor', [M.displayName]: 'Ed', [M.email]: 'ed@example.test', [M.role]: ['Team'], [M.confirmed]: proved })
// (Owner with no Team beside it is nobody: a standard member)
rec(T.members, { [M.name]: 'Otto Example', [M.email]: 'otto@example.test', [M.role]: ['Owner'] })
rec(T.members, { [M.name]: 'Lee Example', [M.email]: 'lee@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 1'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Ivy Investor', [M.email]: 'ivy@example.test', [M.role]: ['Investor'], [M.confirmed]: proved })
rec(T.members, { [M.email]: 'morgan@example.test', [M.displayName]: 'Morgan Member' })
// (one of the team whose address has since been blocked)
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
const WHO = { olive: cookieOf('olive@example.test'), ed: cookieOf('ed@example.test'), otto: cookieOf('otto@example.test'), lp: cookieOf('lee@example.test'), investor: cookieOf('ivy@example.test'), member: cookieOf('morgan@example.test'), blocked: cookieOf('bea@example.test'), gone: cookieOf('nobody@example.test'), forged: 'shrug_session=bm90LWEtc2Vzc2lvbg.forged' }
let db = database()
/** Asks the endpoint as someone (null: nobody signed in), and says what came back, what was read of Airtable, what was asked of the database, and what went to the log. */
async function ask(who, method = 'GET', body, query = '') {
  const said = []
  const loud = console.error
  console.error = (...words) => said.push(words.map(String).join(' '))
  read.length = 0
  const before = db.asked.length
  try {
    const res = await api[method](new Request(`https://store.test/api/content${query}`, { method, headers: { ...(who ? { cookie: WHO[who] } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined }))
    const text = await res.text()
    return { status: res.status, text, body: JSON.parse(text), headers: [...res.headers].map(([name, value]) => `${name}: ${value}`).sort().join(' | '), read: [...read], asked: db.asked.slice(before), said }
  } finally {
    console.error = loud
  }
}
const anybody = (who = null) => ask(who)
const team = (who) => ask(who, 'GET', undefined, '?team=1')
const before = (who, change) => ask(who, 'GET', undefined, `?change=${change}`)
const saveAs = (who, collection, from, items, base) => ask(who, 'POST', { collection, from, items, ...(base ? { base } : {}) })
const NOBODY_ELSE = [null, 'forged', 'gone', 'member', 'investor', 'lp', 'otto', 'blocked']
const stands = (id) => db.content?.get(`items:${id}`)

// ---- The lists the server knows: each sound in itself
const NOTES = 'notes.questions'
const VIDEOS = 'youtube.videos'
// ('data', what an importer fills in whole and the form does not show: a post read from X. tests/importers.mjs holds it)
const KINDS = ['text', 'long', 'link', 'picture', 'file', 'choice', 'number', 'switch', 'ref', 'data']
const unsound = COLLECTIONS.flatMap((list) => {
  const ids = list.fields.map((field) => field.id)
  const wrong = []
  // (or the desk's own two, Names and Icons and Created Apps, which are Apps' and which Settings draws itself: shared/lists/apps.ts)
  if (!SETTABLE_APPS.includes(list.app) && !(list.app === 'apps' && list.id.startsWith('apps.'))) wrong.push('its app is not one Settings lists')
  if (!/^[a-z0-9]+\.[a-z0-9-]+$/.test(list.id)) wrong.push('its id is not app.things')
  if (new Set(ids).size !== ids.length || ids.some((id) => id === 'id' || id === 'shown' || !/^[a-z][A-Za-z0-9]*$/.test(id))) wrong.push('its fields are not each their own')
  if (!ids.includes(list.title) || (list.line && !ids.includes(list.line))) wrong.push('it is named by a field it has not got')
  if (!(list.most >= 1) || (list.least ?? 0) > list.most) wrong.push('how many it holds')
  if (!list.name || !list.one) wrong.push('it has no name')
  for (const field of list.fields) {
    if (!KINDS.includes(field.kind) || !field.name) wrong.push(`${field.id}: no such kind of field`)
    if (field.kind === 'choice' && !(field.choices?.length > 0 && new Set(field.choices.map((c) => c.id)).size === field.choices.length)) wrong.push(`${field.id}: a choice with nothing to choose`)
    if (field.kind !== 'choice' && field.choices) wrong.push(`${field.id}: choices on what is not a choice`)
    if ((field.kind === 'data') !== (typeof field.check === 'function')) wrong.push(`${field.id}: data with no way to weigh it, or a way to weigh what is not data`)
    if (field.of && (field.kind !== 'link' || !(field.of in rules.KINDS_OF_LINK))) wrong.push(`${field.id}: a kind of link there is not`)
    if (field.kind === 'number' && field.min !== undefined && field.max !== undefined && field.min > field.max) wrong.push(`${field.id}: least above most`)
    // (what a new thing begins with is something the field would keep)
    if (field.start !== undefined && 'problem' in rules.checkItems({ ...list, least: 0, fields: [field] }, [{ id: 'a', shown: true, [field.id]: field.start }])) wrong.push(`${field.id}: begins with what it would not keep`)
    if (field.fixed && !list.closed) wrong.push(`${field.id}: not set here, in a list a new thing can be added to`)
    // (a list inside a list: the sections are another list of the same app, and only a `ref` names one)
    if (field.kind === 'ref' && !(field.list && field.list !== list.id && collectionOf(field.list)?.app === list.app)) wrong.push(`${field.id}: filed under a list that is not one of its app's`)
    if (field.kind !== 'ref' && (field.list || field.none)) wrong.push(`${field.id}: a list on what is not filed under one`)
    // (a field shown only for one kind of thing is shown by another field of the same thing)
    if (field.when && !(field.when.field !== field.id && ids.includes(field.when.field))) wrong.push(`${field.id}: shown by a field it has not got`)
  }
  if (list.fields.filter((field) => field.kind === 'ref').length > 1) wrong.push('it is filed under more than one list')
  if (list.apart && !list.fields.some((field) => field.kind === 'ref')) wrong.push('listed apart from sections it has not got')
  if (list.numbered && !list.fields.some((field) => field.kind === 'ref')) wrong.push('numbered among sections it has not got')
  if (list.under && !(list.under.list !== list.id && collectionOf(list.under.list)?.app === list.app && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/.test(list.under.item))) wrong.push('it is a section of a list that is not one of its app’s')
  return wrong.map((what) => `${list.id}: ${what}`)
})
check(`every list the server knows (${COLLECTIONS.length}) is sound: an app Settings lists, fields each their own with a kind, named by a field it has`, unsound.length === 0 && COLLECTIONS.length >= 2, unsound.join('; '))
check('…each has an id of its own, and is found by it and by its app', new Set(COLLECTIONS.map((list) => list.id)).size === COLLECTIONS.length && COLLECTIONS.every((list) => collectionOf(list.id) === list && collectionsOf(list.app).includes(list)) && collectionOf('nonesuch') === null && collectionOf(undefined) === null)
check('…and a new thing made for each is one it would keep, but for what is needed', COLLECTIONS.every((list) => { const got = rules.checkItems({ ...list, least: 0, fields: list.fields.map((f) => ({ ...f, required: false })) }, [rules.newItem(list, 'new.1')]); return 'items' in got && got.items.length === 1 }), '')

// A list inside a list: a thing says which section it is filed under by that section's id
{
  const notes = collectionOf(NOTES)
  const kept = (folder) => rules.checkItems(notes, [{ id: 'a', shown: true, question: 'Why?', answer: '', ...(folder === undefined ? {} : { folder }) }])
  const filed = COLLECTIONS.flatMap((list) => list.fields.filter((field) => field.kind === 'ref').map((field) => `${list.id} under ${field.list}`))
  check('a thing filed under a section is kept with that section’s id, or with none; what is not an id is refused, and so is what is not words', kept('questions').items?.[0].folder === 'questions' && kept('n1x2y3').items?.[0].folder === 'n1x2y3' && kept('').items?.[0].folder === '' && 'problem' in kept('<b>') && 'problem' in kept('a b') && 'problem' in kept(7) && 'problem' in kept(null), JSON.stringify([kept('<b>'), kept(7)]))
  check('…and one kept before the list had sections is in the section a new thing begins in', kept(undefined).items?.[0].folder === 'questions' && rules.newItem(notes, 'n').folder === 'questions' && rules.itemsIn(notes, [{ id: 'a', question: 'Why?' }])[0].folder === 'questions', JSON.stringify(kept(undefined)))
  check(`the lists that are filed under another’s sections are the ones meant (${filed.length})`, same(filed.sort(), ['finder.companies under finder.verticals', 'halloffame.posts under halloffame.categories', 'mail.emails under mail.exchanges', 'messages.lines under messages.conversations', 'notes.questions under notes.folders', 'wallpapers.pictures under wallpapers.sections'].sort()) && collectionOf('messages.testimonials').under?.item === 'group', filed.join('; '))
}

// A numbered list (Mail's emails: Dom, 8 Dec, "Email 1, 2, 3 etc."): a thing is called by its place among its section's
{
  const emails = collectionOf('mail.emails')
  const one = (id, exchange, from) => ({ id, shown: true, exchange, from, to: '', at: '', body: 'Words.' })
  const list = [one('a.1', 'a', 'Niv'), one('b.1', 'b', 'Sam'), one('a.2', 'a', 'Sam'), one('a.3', 'a', '')]
  check('a numbered thing is called by its place among its section’s, and by its title where its place is not known', rules.titleOf(emails, list[2], list) === 'Email 2' && rules.titleOf(emails, list[1], list) === 'Email 1' && rules.titleOf(emails, list[3], list) === 'Email 3' && rules.titleOf(emails, list[2]) === 'Sam' && rules.titleOf(emails, list[3]) === 'New email', JSON.stringify(list.map((item) => rules.titleOf(emails, item, list))))
  const after = [list[0], list[1], { ...list[2], body: 'Other words.' }]
  check('…History says one by its place and the line under it', same(rules.changesIn(emails, list, after), ['Changed “Email 2” (Sam)', 'Removed “Email 3”']), JSON.stringify(rules.changesIn(emails, list, after)))
  const options = collectionOf('mail.options')
  check('a list that is one thing is called by its name', rules.titleOf(options, rules.newItem(options, 'mail')) === 'Password' && rules.newItem(options, 'mail').asks === true)
  const exchanges = collectionOf('mail.exchanges')
  const field = (id) => exchanges.fields.find((one) => one.id === id)
  const niv = { ...rules.newItem(exchanges, 'x'), shelf: 'niv' }
  check('a field for one kind of thing is in the form for that kind, or where it holds something', rules.inForm(field('ledTo'), niv) && !rules.inForm(field('source'), niv) && rules.inForm(field('source'), { ...niv, source: 'Published' }) && rules.inForm(field('source'), { ...niv, shelf: 'fame' }) && !rules.inForm(field('led'), { ...niv, shelf: 'fame' }) && rules.inForm(field('subject'), niv))
}

// What the site was built with, as the desk says it on a first save, and the things the checks save
const q = (id, question, answer = '', shown = true) => ({ id, shown, question, folder: 'questions', answer })
const BUILT = [q('what-is-shrug', 'What is Shrug?', 'A fund.'), q('who-is-it-for', 'Who is it for?', 'Founders.'), q('how-do-i-join', 'How do I join?', 'Ask.')]
const v = (id, link, title = '', channel = '', shown = true) => ({ id, shown, link, title, channel })
const VIDEO = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'

// ---- With nowhere to keep it (DATABASE_URL is not set): the site as it was built
store.standIn(null)
let got = await anybody()
check('with no database, anybody is told nothing is saved', got.status === 200 && same(got.body, { content: {} }), got.text)
got = await team('olive')
check('…the team, the same, and that there is nowhere to keep it', got.status === 200 && same(got.body, { content: {}, versions: {}, history: [], owner: true, kept: false }), got.text)
got = await saveAs('olive', NOTES, 0, BUILT, BUILT)
check('…and a save is told it was not kept', got.status === 503 && same(got.body, { error: 'unkept' }), got.text)

// ---- A database, with nothing in it yet: not even the tables
store.standIn(db.ask)
lists.forget()
got = await anybody()
check('with nothing saved, anybody is told so, and the tables are not made by the asking', got.status === 200 && same(got.body, { content: {} }) && !db.content && !db.changes && got.read.length === 0, got.text)
got = await team('ed')
check('…and one of the team, with nothing in History, that it can be kept, and that he is not an Owner', got.status === 200 && same(got.body, { content: {}, versions: {}, history: [], owner: false, kept: true }) && /cache-control: no-store/.test(got.headers), got.text)

// ---- Who is answered
const refusals = []
for (const who of NOBODY_ELSE) {
  refusals.push({ who, how: 'team', ...(await team(who)) })
  refusals.push({ who, how: 'change', ...(await before(who, '1')) })
  refusals.push({ who, how: 'save', ...(await saveAs(who, NOTES, 0, BUILT, BUILT)) })
}
check('the lists whole, History, and saving are the team’s: nobody else is answered (a visitor, a forged session, a session with no row, a member, someone on the list, an LP, an Owner who is not of the team, one of the team who is blocked)', refusals.every((r) => r.status === 403), JSON.stringify(refusals.map((r) => [r.who, r.how, r.status])))
check('…each is told the same thing, which says nothing', refusals.every((r) => r.text === '{"error":"forbidden"}' && r.headers === refusals[0].headers), JSON.stringify(refusals.map((r) => r.text)))
check('…and nothing is asked of the database for any of them, nor written', refusals.every((r) => r.asked.length === 0) && !db.content && !db.changes, JSON.stringify(refusals.map((r) => r.asked.length)))

// ---- What can be saved
const long = (n) => 'x'.repeat(n)
const NOT_LISTS = [
  ['no list named', { from: 0, items: BUILT }, 'collection'],
  ['a list there is not', { collection: 'nonesuch.things', from: 0, items: BUILT }, 'collection'],
  ['who sees an app, which is not a list', { collection: 'apps', from: 0, items: BUILT }, 'collection'],
  ['no things', { collection: NOTES, from: 0 }, 'items'],
  ['things that are not a list', { collection: NOTES, from: 0, items: { 0: BUILT[0] } }, 'items'],
  ['a thing that is not one', { collection: NOTES, from: 0, items: [...BUILT, 'a question'] }, 'items'],
  ['a thing with no id', { collection: NOTES, from: 0, items: [...BUILT, { shown: true, question: 'Why?', answer: '' }] }, 'items'],
  ['an id that is not one', { collection: NOTES, from: 0, items: [...BUILT, q('<script>', 'Why?')] }, 'items'],
  ['an id twice', { collection: NOTES, from: 0, items: [...BUILT, q('what-is-shrug', 'Why?')] }, 'items'],
  ['a thing neither shown nor not', { collection: NOTES, from: 0, items: [...BUILT, { id: 'why', question: 'Why?', answer: '' }] }, 'items'],
  ['a question with no words, which it needs', { collection: NOTES, from: 0, items: [...BUILT, q('why', '   ')] }, 'items'],
  ['words past their limit', { collection: NOTES, from: 0, items: [...BUILT, q('why', long(141))] }, 'items'],
  ['an answer past its limit', { collection: NOTES, from: 0, items: [...BUILT, q('why', 'Why?', long(8001))] }, 'items'],
  ['words that are not words', { collection: NOTES, from: 0, items: [...BUILT, { id: 'why', shown: true, question: { toString: 'Why?' }, answer: '' }] }, 'items'],
  ['more than the list holds', { collection: NOTES, from: 0, items: Array.from({ length: 121 }, (_, i) => q(`q${i}`, `Question ${i}?`)) }, 'items'],
  ['nothing shown, where one must be', { collection: NOTES, from: 0, items: BUILT.map((item) => ({ ...item, shown: false })) }, 'items'],
  ['an empty list, where one must be shown', { collection: NOTES, from: 0, items: [] }, 'items'],
  ['a link that is not an address', { collection: VIDEOS, from: 0, items: [v('yt.one', 'javascript:alert(1)')] }, 'items'],
  ['a link to somewhere that is not YouTube', { collection: VIDEOS, from: 0, items: [v('yt.one', 'https://example.com/watch?v=dQw4w9WgXcQ')] }, 'items'],
  ['a video with no link, which it needs', { collection: VIDEOS, from: 0, items: [v('yt.one', '')] }, 'items'],
  // (an upload is an address in the file store: the demo's way of keeping one in a browser is no address here)
  ['a picture kept in a browser, as the demo keeps one', { collection: 'wallpapers.pictures', from: 0, items: [{ id: 'w.one', shown: true, title: 'A picture', section: 'shrug-vault', quote: '', src: 'data:image/png;base64,iVBORw0KGgo=', small: '', width: 0, height: 0 }] }, 'items'],
  ['a PDF kept in a browser', { collection: 'netflix.titles', from: 0, items: [{ id: 'n.one', shown: true, title: 'A title', by: '', note: '', tile: '', hero: '', pdf: 'blob:https://example.com/0a1b' }] }, 'items'],
  ['what is not JSON', 'not json', 'collection'],
]
const notSaved = []
for (const [name, body, error] of NOT_LISTS) notSaved.push({ name, error, ...(await ask('olive', 'POST', body)) })
check(`what is not a list this server knows, of things that fit its fields, is not a save (${NOT_LISTS.length} ways of not being one)`, notSaved.every((r) => r.status === 400 && r.body.error === r.error), JSON.stringify(notSaved.filter((r) => !(r.status === 400 && r.body.error === r.error)).map((r) => [r.name, r.status, r.text])))
check('…whoever sent it is told what is wrong in words, and which thing and field where it is one', notSaved.filter((r) => r.error === 'items').every((r) => typeof r.body.problem === 'string' && r.body.problem.length > 8) && same([notSaved[11].body.item, notSaved[11].body.field], ['why', 'question']) && /too long: 141 characters, and it can be 140/.test(notSaved[11].body.problem) && /needs at least one note shown/.test(notSaved[15].body.problem) && /YouTube/.test(notSaved[18].body.problem), JSON.stringify(notSaved.map((r) => r.body.problem)))
check('…and nothing is asked of the database for any of it, nor written', notSaved.every((r) => r.asked.length === 0) && !db.content && !db.changes, JSON.stringify(notSaved.map((r) => r.asked.length)))

// ---- A first save
const first = [q('what-is-shrug', 'What is Shrug?', 'A fund.'), q('how-do-i-join', 'How do I join?', 'Ask.'), q('who-is-it-for', 'Who is it for, exactly?', 'Founders.'), q('new.k3j2', '  Where   is it? ', 'First line.\r\n\r\n\r\n\r\nSecond line.  ', false)]
got = await saveAs('ed', NOTES, 0, first, BUILT)
check('an Editor’s save is kept, and he is told what now stands: the list whole, with what is not shown, and its version', got.status === 200 && got.body.ok === true && got.body.kept === true && got.body.collection === NOTES && got.body.owner === false && same(got.body.versions, { [NOTES]: 1 }) && got.body.content[NOTES].length === 4, got.text)
check('…words are kept as words: one line where the field is a line, paragraphs where it is paragraphs', same(got.body.content[NOTES][3], q('new.k3j2', 'Where is it?', 'First line.\n\nSecond line.', false)), JSON.stringify(got.body.content[NOTES][3]))
check('…History has it under the name he chose, saying what changed from what the site was built with', got.body.history.length === 1 && got.body.history[0].by === 'Ed' && got.body.history[0].collection === NOTES && got.body.history[0].at === now && same(got.body.history[0].what, ['Changed “Who is it for, exactly?”', 'Added “Where is it?”', 'Re-arranged']), JSON.stringify(got.body.history))
check('…the tables were made for it, it being the first there has been', !!db.content && !!db.changes && content.TABLES.every((statement) => got.asked.some((a) => a.statement === statement)), JSON.stringify(got.asked.map((a) => a.statement.slice(0, 40))))
check('…what stands is version 1, written down with his row in Members and what the site was built with before it', stands(NOTES)?.version === 1 && same(stands(NOTES).value, { items: got.body.content[NOTES] }) && db.changes.length === 1 && db.changes[0].member === ed.id && db.changes[0].saved_by === 'Ed' && same(db.changes[0].was, { items: BUILT }) && db.changes[0].key === 'items:notes.questions', JSON.stringify(db.changes))
const firstChange = got.body.history[0].id

// ---- What anybody is told
got = await anybody()
check('anybody is told the list as the site shows it: the things that are shown, in their order, and nothing of the one that is not', got.status === 200 && same(Object.keys(got.body), ['content']) && same(got.body.content[NOTES].map((item) => item.id), ['what-is-shrug', 'how-do-i-join', 'who-is-it-for']) && !got.text.includes('Where is it?') && !got.text.includes('new.k3j2'), got.text)
check('…with nothing of versions, History, or who saved it', !/version|history|"by"|Ed|owner/.test(got.text), got.text)
const told = []
for (const who of NOBODY_ELSE) told.push(await anybody(who))
check('…whoever they are: nobody is looked up for it', told.every((r) => r.status === 200 && r.text === got.text && r.read.length === 0), JSON.stringify(told.map((r) => [r.status, r.read.length])))
check('…and a list nobody has saved is not in it: the site shows what it was built with', !(VIDEOS in got.body.content))

// ---- More saves
got = await saveAs('olive', NOTES, 1, got.body.content[NOTES].concat([q('new.k3j2', 'Where is it?', 'First line.\n\nSecond line.', true)]))
check('an Owner’s save from the version that stands is kept: the thing being prepared is now shown', got.status === 200 && got.body.versions[NOTES] === 2 && same(got.body.history[0].what, ['Showed “Where is it?”']) && got.body.history[0].by === 'Olive Owner' && got.body.history.length === 2 && db.changes[1].member === olive.id, got.text)
const second = got.body.content[NOTES]
got = await saveAs('olive', NOTES, 2, second)
check('a save that changes nothing is not one: nothing is written, and History has no line for it', got.status === 200 && got.body.ok === true && got.body.versions[NOTES] === 2 && got.body.history.length === 2 && db.changes.length === 2 && !got.asked.some((a) => a.statement === content.ASKS.save), got.text)
got = await saveAs('olive', NOTES, 2, second.map((item) => ({ ...item, more: '<b>bold</b>', onclick: 'alert(1)' })))
check('…and what a thing has that is not one of its fields is left out, so that too changes nothing', got.status === 200 && db.changes.length === 2 && !JSON.stringify(stands(NOTES)).includes('onclick'), got.text)
got = await saveAs('olive', VIDEOS, 0, [v('yt.dQw4w9WgXcQ', VIDEO, 'A video', 'A channel')], [v('yt.dQw4w9WgXcQ', VIDEO, 'A video', 'A channel'), v('yt.aaaaaaaaaaa', 'https://youtu.be/aaaaaaaaaaa', 'Another')])
check('another list is its own: its version, its line in History', got.status === 200 && same(got.body.versions, { [NOTES]: 2, [VIDEOS]: 1 }) && got.body.history.length === 3 && got.body.history[0].collection === VIDEOS && same(got.body.history[0].what, ['Removed “Another”']), got.text)

// ---- Two people, one list
got = await saveAs('ed', NOTES, 1, second.slice(0, 2))
check('a save made from what no longer stands is not kept: he is told it has changed, which list, and shown what stands', got.status === 409 && got.body.error === 'changed' && got.body.collection === NOTES && got.body.versions[NOTES] === 2 && same(got.body.content[NOTES], second) && stands(NOTES).version === 2 && db.changes.length === 3, got.text)
got = await saveAs('ed', NOTES, 0, second.slice(0, 2), BUILT)
check('…nor one that says the list has never been saved, when it has', got.status === 409 && stands(NOTES).version === 2 && db.changes.length === 3, got.text)
got = await saveAs('ed', NOTES, '2', second.slice(0, 2))
check('…nor one that does not say which version it was made from', got.status === 409 && db.changes.length === 3, got.text)
// (Olive's save arrives between Ed's being weighed and its being written: the database keeps the first, and Ed's is not kept)
db.between = () => {
  db.between = null
  const was = stands(NOTES)
  const value = { items: was.value.items.slice().reverse() }
  db.content.set('items:notes.questions', { ...was, value, version: was.version + 1 })
  db.changes.push({ id: ++db.made, at: now, saved_by: 'Olive Owner', member: olive.id, key: 'items:notes.questions', version: was.version + 1, was: was.value, became: value })
}
got = await saveAs('ed', NOTES, 2, second.slice(0, 2))
check('two saves in the same moment: the second is not kept, and is shown the first', got.status === 409 && got.body.error === 'changed' && got.body.versions[NOTES] === 3 && same(got.body.content[NOTES].map((item) => item.id), second.map((item) => item.id).reverse()) && got.body.history[0].by === 'Olive Owner' && same(got.body.history[0].what, ['Re-arranged']) && db.changes.length === 4, got.text)
got = await saveAs('ed', NOTES, 3, second.slice(0, 2))
check('…and made again from what stands, it is kept', got.status === 200 && got.body.versions[NOTES] === 4 && got.body.content[NOTES].length === 2 && same(got.body.history[0].what, ['Removed “Where is it?”', 'Removed “Who is it for, exactly?”', 'Re-arranged']), got.text)

// ---- Putting back
const removal = got.body.history[0].id
got = await before('ed', removal)
check('what a list held before a save can be had back by one of the team', got.status === 200 && got.body.collection === NOTES && same(got.body.items.map((item) => item.id), second.map((item) => item.id).reverse()), got.text)
const back = await saveAs('ed', NOTES, 4, got.body.items)
check('…and saving that is one more line of History: nothing is ever taken out of it', back.status === 200 && back.body.versions[NOTES] === 5 && back.body.history.length === 6 && same(back.body.history[0].what, ['Added “Where is it?”', 'Added “Who is it for, exactly?”', 'Re-arranged']) && db.changes.length === 6 && db.changes.every((row, i) => row.id === i + 1), back.text)
got = await before('olive', firstChange)
check('before the first save of a list, it held what the site was built with', got.status === 200 && same(got.body, { collection: NOTES, items: BUILT }), got.text)
const gone = []
for (const change of ['999', '0', '', 'abc', '1;DROP TABLE changes', '-1', '1.5', long(40)]) gone.push(await before('olive', encodeURIComponent(change)))
check('a save there never was is gone, and what is not a save’s number is not asked of the database at all', gone.every((r) => r.status === 404 && same(r.body, { error: 'gone' })) && gone.slice(2).every((r) => r.asked.length === 0), JSON.stringify(gone.map((r) => [r.status, r.text, r.asked.length])))

// ---- What the database is asked
check('the database was asked nothing but the statements the content store is made of', db.asked.every((a) => [...content.TABLES, ...Object.values(content.ASKS)].includes(a.statement)), JSON.stringify(db.asked.map((a) => a.statement.slice(0, 40))))
check('…and of the lists, only by names that begin as a list’s does: who sees an app is not read or written by this door', db.asked.every((a) => typeof a.values[0] !== 'string' || a.values.length === 0 || /^items:/.test(a.values[0]) || /^\d+$/.test(a.values[0])), JSON.stringify(db.asked.map((a) => a.values[0])))
check('no address was ever written to it: a save is under a name and a row', !JSON.stringify(db.asked).includes('@') && !JSON.stringify(db.changes).includes('@'), '')
check('it is asked by GET and POST alone', Object.keys(api).sort().join() === 'GET,POST')
check('the one function Vercel runs for everything under /api serves it', readdirSync(resolve(here, '../api')).includes('content.ts'))

// ---- Kept for half a minute
later(31)
await anybody()
let asked = db.asked.length
for (let i = 0; i < 6; i++) await anybody(i % 2 ? 'member' : null)
check('six desks in a row, within the half minute, cost the database nothing', db.asked.length === asked, String(db.asked.length - asked))
later(31)
asked = db.asked.length
for (let i = 0; i < 6; i++) await anybody()
check('…and after it, one reading of what is saved between them', db.asked.length - asked === 1 && db.asked.at(-1).statement === content.ASKS.all, String(db.asked.length - asked))
// (a save made somewhere else: by another of the server's instances, which this one is not told of)
const elsewhere = stands(NOTES)
db.content.set('items:notes.questions', { ...elsewhere, value: { items: elsewhere.value.items.slice(0, 1) }, version: elsewhere.version + 1 })
got = await anybody()
check('a save made on another instance is not this one’s for the rest of the half minute', got.body.content[NOTES].length === 4, JSON.stringify(got.body.content[NOTES].length))
check('…though the team’s own window reads what stands, always', (await team('ed')).body.content[NOTES].length === 1)
later(31)
got = await anybody()
check('…and is everybody’s after it', got.body.content[NOTES].length === 1, JSON.stringify(got.body.content[NOTES].length))
got = await saveAs('olive', NOTES, 6, [...stands(NOTES).value.items, q('new.z9', 'And now?')])
const after = await anybody()
check('a save made on this instance is everybody’s at once', got.status === 200 && after.body.content[NOTES].length === 2 && after.body.content[NOTES][1].question === 'And now?', after.text)

// ---- What is kept is read with care
const sound = stands(NOTES)
db.content.set('items:notes.questions', { ...sound, value: { items: [q('what-is-shrug', 'What is Shrug?', 'A fund.'), 'nonsense', { shown: true, question: 'No id' }, q('what-is-shrug', 'Twice'), { id: 'odd', question: 7, answer: ['a'] }, { ...q('long', long(900)), more: true }], more: true } })
db.content.set('items:nonesuch.things', { value: { items: [q('a', 'A')] }, version: 3 })
db.content.set('items:youtube.videos', { ...stands(VIDEOS), value: 'nonsense' })
got = await team('olive')
check('something kept that is not a thing with an id of its own is left out, and a field that is not what its kind wants is as an empty one', got.status === 200 && same(got.body.content[NOTES], [q('what-is-shrug', 'What is Shrug?', 'A fund.'), q('odd', '', ''), q('long', '', '')]), JSON.stringify(got.body.content[NOTES]))
check('…a list the server does not know is not told to anyone, and a piece that is no list at all reads as not saved', !('nonesuch.things' in got.body.content) && !(VIDEOS in got.body.content) && !('nonesuch.things' in got.body.versions), JSON.stringify(Object.keys(got.body.content)))
db.content.set('items:notes.questions', sound)
db.content.delete('items:nonesuch.things')

// ---- A database that is down
later(31)
const last = await anybody()
db.down = true
got = await team('olive')
check('with the database down, the team is told the lists cannot be had, and not that nothing is saved', got.status === 503 && same(got.body, { error: 'server' }) && got.said.length === 1, got.text)
got = await saveAs('olive', NOTES, 7, [q('what-is-shrug', 'What is Shrug?')])
check('…and a save is told it was not kept', got.status === 503 && same(got.body, { error: 'server' }), got.text)
later(31)
asked = db.asked.length
const down = []
for (let i = 0; i < 4; i++) down.push(await anybody())
check('…every desk is still answered, with what was last read', down.every((r) => r.status === 200 && r.text === last.text) && last.body.content[NOTES].length === 2, JSON.stringify(down.map((r) => [r.status, r.text.length])))
check('…and the database is tried once in the half minute, not by every desk', db.asked.length - asked === 1 && down[0].said.length === 1 && down.slice(1).every((r) => r.said.length === 0), String(db.asked.length - asked))
db.down = false
later(31)
check('and when it answers again, so does everything', (await team('olive')).status === 200 && (await anybody()).body.content[NOTES].length === 2)

// ---- Airtable not answering
airtable.down = true
got = await team('olive')
const lost = await saveAs('olive', NOTES, 7, [q('what-is-shrug', 'What is Shrug?')])
const open = await anybody()
check('with Airtable not answering it cannot be found out who is asking: the team’s own are told what anyone is, nothing is saved, and anybody is still told what the site shows', got.status === 403 && got.text === '{"error":"forbidden"}' && lost.status === 403 && got.asked.length === 0 && lost.asked.length === 0 && open.status === 200 && open.body.content[NOTES].length === 2, JSON.stringify([got.text, lost.text, open.status]))
airtable.down = false

Date.now = clock
rmSync(out, { recursive: true, force: true })
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
