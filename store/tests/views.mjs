// .VIP tailored to a whitelisted domain (shared/views.ts; kept in Airtable's Domains and edited through
// api/domains.ts; sent with the store's answer by api/store.ts), checked by itself: the rule is asked as the
// server, the demo and Settings ask it, and the doors are run as Vercel would run them, with a stand-in where
// Airtable is. Held here: what is typed of a view is read as one or refused; a company is read from its domain
// where it is not written, and a public mailbox is no company; a brand colour puts the chair nearest it first,
// a second where that is very near too, and none where nothing is near; art and books that have the company's
// name or a keyword as words of their own come first, a piece of art once; what was picked by hand comes before
// what was matched; a view is written to its row and read back, by an Owner only, and what is wrong of it is
// refused with nothing written; and the store says what is first to a member by their own address and to a
// visitor by the address they gave .VIP, as ids and a name and nothing else of the view.
//   node tests/views.mjs
import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-views-'))
await build({ entryPoints: ['api/domains.ts', 'api/store.ts', 'api/_lib/domains.ts', 'api/_lib/session.ts', 'api/_lib/airtable.ts', 'shared/views.ts', 'shared/colors.ts'].map((from) => resolve(here, '..', from)), outdir: out, outbase: resolve(here, '..'), bundle: true, splitting: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' }, banner: { js: "import { createRequire as madeRequire } from 'node:module'; const require = madeRequire(import.meta.url);" } })
const made = (name) => import(pathToFileURL(join(out, `${name}.mjs`)).href)
Object.assign(process.env, { AIRTABLE_TOKEN: 'test', SESSION_SECRET: 'a-test-secret', TZ: 'UTC' })
process.env.AIRTABLE_KEEP_SECONDS = '0'
delete process.env.DATABASE_URL
delete process.env.DATAROOM
const api = { domains: await made('api/domains'), store: await made('api/store') }
const { tailoredFor } = await made('api/_lib/domains')
const { sessionCookie } = await made('api/_lib/session')
const { T, F } = await made('api/_lib/airtable')
const V = await made('shared/views')
const C = await made('shared/colors')

let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`)
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// ---- As typed
check('a colour is read as #rrggbb in small letters, with or without its #, three letters or six; what is not one is not', V.colourIn(' #FF302C ') === '#ff302c' && V.colourIn('ff302c') === '#ff302c' && V.colourIn('#f3c') === '#ff33cc' && ['', 'red', '#ff302', '#gg0000', 7, null].every((no) => V.colourIn(no) === null))
check('brand colours are read from one line, with commas or spaces between them, each once in the order given', same(V.coloursIn('#000000, #FFFFFF  #000') ?? 0, ['#000000', '#ffffff']) && same(V.coloursIn(''), []) && same(V.coloursIn(['#111111']), ['#111111']))
check('…and one that is not a colour, or more than there may be, is no list at all', V.coloursIn('#000000, black') === null && V.coloursIn(7) === null && V.coloursIn(Array.from({ length: V.MOST_COLOURS + 1 }, (_, n) => `#00000${n}`)) === null && V.coloursIn(Array.from({ length: V.MOST_COLOURS }, (_, n) => `#00000${n}`))?.length === V.MOST_COLOURS)
check('keywords are read with commas between them, each once however it is written, a few words together kept as one', same(V.wordsIn(' Peter Thiel,  defence ,, DEFENCE; hardware\nspace '), ['Peter Thiel', 'defence', 'hardware', 'space']) && same(V.wordsIn(''), []))
check('…and one too long, or too many, is no list', V.wordsIn('a'.repeat(V.MOST_WORD + 1)) === null && V.wordsIn(Array.from({ length: V.MOST_WORDS + 1 }, (_, n) => `word${n}`)) === null && V.wordsIn([7]) === null)
check('a company is written on one line; picks are ids, each once', V.viewNameIn('  Founders \n Fund ') === 'Founders Fund' && V.viewNameIn(7) === null && V.viewNameIn('a'.repeat(V.MOST_VIEW_NAME + 1)) === null && same(V.picksIn(['recA', 'recB', 'recA']), ['recA', 'recB']) && V.picksIn('recA') === null && V.picksIn(['']) === null && V.picksIn(Array.from({ length: V.MOST_PICKS + 1 }, (_, n) => `rec${n}`)) === null)
check('a view kept somewhere is read for what is a view’s, and nothing of it is refused', same(V.viewOf({ name: ' Ramp ', colours: ['#E4F222', 'yellow', '#e4f222'], words: ['cards', 7, 'Cards'], picks: ['recA', '', 'recA'], more: 1 }), { name: 'Ramp', colours: ['#e4f222'], words: ['cards'], picks: ['recA'] }) && same(V.viewOf(null), V.NO_VIEW) && same(V.viewOf('x'), V.NO_VIEW))
check('a view says something where any part of it does', !V.hasView(V.NO_VIEW) && !V.hasView(null) && V.hasView({ ...V.NO_VIEW, words: ['x'] }) && V.hasView({ ...V.NO_VIEW, picks: ['recA'] }))
check('a company not written is read from its domain, and from the domain of one address; a mailbox anyone can have an address at is no company', V.impliedName('anduril.com') === 'Anduril' && V.impliedName('@FoundersFund.com') === 'Foundersfund' && V.impliedName('sam@ramp.com') === 'Ramp' && V.impliedName('pat@gmail.com') === '' && V.impliedName('') === '' && V.viewName('anduril.com', { ...V.NO_VIEW, name: 'Anduril Industries' }) === 'Anduril Industries')

// ---- The rule
const chairs = C.ALL_COLORS.map((color) => ({ id: `chair-${color.id}`, name: `Workspace, ${color.name}`, kind: 'Chair' }))
const custom = { id: 'chair-custom', name: 'Workspace, Company Teal', kind: 'Chair', colour: '#00CFCF' }
const art = [
  { id: 'art-rocket-acrylic', name: 'The Rocket, Acrylic', kind: 'Art', description: 'A launch at dawn, for the people who build hardware.' },
  { id: 'art-rocket-museum', name: 'The Rocket, Museum', kind: 'Art', description: 'A launch at dawn, for the people who build hardware.' },
  { id: 'art-garden', name: 'The Garden', kind: 'Art', description: 'A quiet morning.' },
  { id: 'art-start', name: 'A Start', kind: 'Art', description: 'Where every company began: a garage.' },
]
const books = [
  { id: 'book-shrug', name: 'What is Shrug?', kind: 'Book', description: 'A short book about the fund.' },
  { id: 'zero-to-one', name: 'Zero to One', kind: 'Book', by: 'Blake Masters', description: 'Notes on startups, from Peter Thiel’s class at Stanford.' },
  { id: 'book-hardware', name: 'Hardware is Hard', kind: 'Book', by: 'Sam Example', description: 'On building things.' },
  { id: 'book-thiel', name: 'The Contrarian', kind: 'Book', by: 'Max Chafkin', description: 'A life of Peter Thiel.' },
  { id: 'book-cafe', name: 'Café Society', kind: 'Book', description: 'An evening out.' },
]
const shelves = [...chairs, ...art, ...books]
const view = (more) => ({ ...V.NO_VIEW, ...more })
const chairsFor = (...colours) => V.tailor(chairs, 'example.com', view({ colours }))?.chairs.map((id) => id.replace('chair-', '')) ?? []

check('two colours are no distance apart where they are the same, and further the less alike they are', V.colourGap('#ff302c', '#ff302c') === 0 && V.colourGap('#ff0000', '#ff302c') < V.colourGap('#ff0000', '#ff7900') && V.colourGap('#ff0000', '#ff7900') < V.colourGap('#ff0000', '#13c334'))
const nearest = { '#000000': ['matte-black'], '#ffffff': ['supersonic'], '#f5f0e6': ['supersonic'], '#ff0000': ['scuderia-red'], '#ff6a00': ['solar-orange'], '#ffd400': ['giallo-yellow'], '#00a86b': ['championship-green'], '#ff69b4': ['dazzling-pink'], '#6f2da8': ['gummi-berry'] }
check('a brand colour puts the chair nearest it first: black the matte black one, white and cream the white one, each strong colour the chair of its hue', Object.entries(nearest).every(([colour, ids]) => same(chairsFor(colour), ids)), JSON.stringify(Object.keys(nearest).map((colour) => [colour, chairsFor(colour)])))
check('…and a second with it, where that is very near too (a strong blue has two blue chairs; a dark navy the two near-blacks)', same(chairsFor('#1a73e8'), ['illusion-blue', 'neutron-star']) && same(chairsFor('#0a2540'), ['interstellar-black', 'matte-black']), JSON.stringify([chairsFor('#1a73e8'), chairsFor('#0a2540')]))
check('a colour no chair is near puts none first', same(chairsFor('#00ffff'), []) && V.tailor(chairs, 'example.com', view({ colours: ['#00ffff'] })) === null)
check('several colours each bring theirs, in the order the colours are given, no chair twice, four at most', same(chairsFor('#ffffff', '#000000'), ['supersonic', 'matte-black']) && same(chairsFor('#000000', '#0a2540'), ['matte-black', 'interstellar-black']) && same(chairsFor('#1a73e8', '#0a2540', '#ff0000', '#ffffff'), ['illusion-blue', 'neutron-star', 'interstellar-black', 'matte-black']))
check('a chair of a colour made in Settings is matched by the colour its row says', same(V.tailor([...chairs, custom], 'example.com', view({ colours: ['#00ffff'] }))?.chairs, ['chair-custom']) && C.colorOfChair(custom) === '#00cfcf' && C.colorOfChair({ name: 'Workspace, Nothing' }) === null)

let got = V.tailor(shelves, 'foundersfund.com', view({ name: 'Founders Fund', words: ['Peter Thiel'] }))
check('a keyword puts first the books that have it, as words of their own: named by it before written of with it, the rest in the store’s order', same(got?.books, ['zero-to-one', 'book-thiel']) && same(got.art, []) && same(got.chairs, []) && got.name === 'Founders Fund', JSON.stringify(got))
got = V.tailor(shelves, 'acme.io', view({ words: ['hardware', 'Sam Example'] }))
check('…a book found by its name and by who wrote it before one found once; and a piece of art once, however many ways it is made', same(got?.books, ['book-hardware']) && same(got.art, ['art-rocket-acrylic']), JSON.stringify(got))
got = V.tailor(shelves, 'acme.io', view({ words: ['art', 'cafe', 'star'] }))
check('a word is found as a word (“art” is not in “A Start”, nor “star”), whatever its accents and capitals', same(got?.books, ['book-cafe']) && same(got.art, []), JSON.stringify(got))
got = V.tailor(shelves, 'shrug.com', V.NO_VIEW)
check('the company’s name, read from its domain where it is not written, is looked for as a keyword is', same(got?.books, ['book-shrug']) && got.name === 'Shrug', JSON.stringify(got))
check('a view that finds nothing, and no view at one address at a public mailbox, puts nothing first', V.tailor(shelves, 'pat@gmail.com', V.NO_VIEW) === null && V.tailor(shelves, 'acme.io', view({ words: ['nothing here'] })) === null && V.tailor([], 'shrug.com', V.NO_VIEW) === null)
got = V.tailor(shelves, 'foundersfund.com', view({ name: 'Founders Fund', colours: ['#000000'], words: ['Peter Thiel'], picks: ['book-cafe', 'art-rocket-museum', 'chair-supersonic', 'not-in-the-store', 'art-garden'] }))
check('what was picked by hand comes before what was matched, in the order picked: a piece picked in one of the ways it is made is the piece, and what the store no longer has is passed over', same(got, { name: 'Founders Fund', chairs: ['chair-supersonic', 'chair-matte-black'], art: ['art-rocket-acrylic', 'art-garden'], books: ['book-cafe', 'zero-to-one', 'book-thiel'] }), JSON.stringify(got))
check('a list is given with what is first first, in that order, and the rest after it as it was', same(V.firstOf(books, ['book-thiel', 'not-there', 'zero-to-one']).map((book) => book.id), ['book-thiel', 'zero-to-one', 'book-shrug', 'book-hardware', 'book-cafe']) && same(V.firstOf(books, null), books) && same(V.firstOf(books, []), books))
// (Dom, 23 Dec, of the order a whitelist entry sets: "Apply in stores")
{
  const view = { name: 'Founders Fund', chairs: ['chair-supersonic'], art: [art[2].id], books: ['zero-to-one', 'book-thiel'] }
  const ids = (things) => things.map((thing) => thing.id)
  const rest = (things, first) => things.filter((thing) => !first.includes(thing.id))
  check(
    'a store’s shelf is given with what is tailored to whoever is looking first, each store its own (chairs, art, books), the rest after it as it was and nothing taken away; with no view, as it was',
    same(ids(V.shelfFirst(books, view)), ['zero-to-one', 'book-thiel', ...ids(rest(books, view.books))]) &&
      same(ids(V.shelfFirst(chairs, view)), ['chair-supersonic', ...ids(rest(chairs, view.chairs))]) &&
      same(ids(V.shelfFirst(art, view)), [art[2].id, ...ids(rest(art, view.art))]) &&
      V.shelfFirst(shelves, view).length === shelves.length &&
      same(V.shelfFirst(books, null), books) &&
      same(V.shelfFirst(books, undefined), books),
  )
}

// ---- The stand-in
const now = Date.now()
const tables = Object.fromEntries(Object.values(T).map((id) => [id, []]))
let rowsMade = 0
const rec = (table, fields) => {
  const row = { id: `rec${String(++rowsMade).padStart(14, '0')}`, createdTime: new Date(now - 90 * 864e5).toISOString(), fields: { ...fields } }
  tables[table].push(row)
  return row
}
const answer = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const says = { domains: true }
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  const method = init.method ?? 'GET'
  if (url.host !== 'api.airtable.com') throw new Error(`unexpected request to ${url.host}`)
  const [, , , table, id] = url.pathname.split('/')
  const rows = tables[table]
  if (!rows) return answer({ error: 'NOT_FOUND' }, 404)
  if (table === T.domains && !says.domains) return answer({ error: 'SERVER_ERROR' }, 500)
  if (method === 'GET' && id) {
    const row = rows.find((r) => r.id === id)
    return row ? answer(row) : answer({ error: 'NOT_FOUND' }, 404)
  }
  if (method === 'GET') return answer({ records: rows })
  if (method === 'DELETE') throw new Error('a row was deleted')
  const body = JSON.parse(init.body)
  // (what is empty is a field that is not there, as Airtable gives a row back)
  const empty = (value) => value === false || value === '' || (Array.isArray(value) && !value.length)
  if (method === 'POST') return answer({ records: body.records.map((r) => rec(table, Object.fromEntries(Object.entries(r.fields).filter(([, value]) => !empty(value))))) })
  if (method === 'PATCH')
    return answer({
      records: body.records.map((r) => {
        const row = rows.find((x) => x.id === r.id)
        for (const [field, value] of Object.entries(r.fields)) {
          if (empty(value)) delete row.fields[field]
          else row.fields[field] = value
        }
        return row
      }),
    })
  throw new Error(`unexpected ${method}`)
}
const M = F.member
const D = F.domain
const P = F.product
const proved = new Date(now - 30 * 864e5).toISOString()
rec(T.members, { [M.name]: 'Olive Owner', [M.email]: 'olive@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Ed Editor', [M.email]: 'ed@example.test', [M.role]: ['Team'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Fay Founder', [M.email]: 'fay@foundersfund.com', [M.role]: ['Investor'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Morgan Member', [M.email]: 'morgan@elsewhere.test', [M.confirmed]: proved })
const sold = (fields) => rec(T.products, { [P.status]: 'Available', [P.visibleTo]: ['Public'], [P.points]: 100, ...fields })
const row = {
  black: sold({ [P.name]: 'Workspace, Matte Leather', [P.kind]: 'Chair', [P.place]: 1 }),
  white: sold({ [P.name]: 'Workspace, Supersonic', [P.kind]: 'Chair', [P.place]: 2 }),
  red: sold({ [P.name]: 'Workspace, Scuderia Red', [P.kind]: 'Chair', [P.place]: 3 }),
  rocket: sold({ [P.name]: 'The Rocket, Acrylic', [P.kind]: 'Art', [P.description]: 'A launch at dawn.', [P.place]: 4 }),
  garden: sold({ [P.name]: 'The Garden, Acrylic', [P.kind]: 'Art', [P.description]: 'A quiet morning.', [P.place]: 5 }),
  shrug: sold({ [P.name]: 'What is Shrug?', [P.kind]: 'Book', [P.description]: 'A short book about the fund.', [P.place]: 6 }),
  zero: sold({ [P.name]: 'Zero to One', [P.kind]: 'Book', [P.by]: 'Blake Masters', [P.description]: 'Notes on startups, from Peter Thiel’s class at Stanford.', [P.place]: 7 }),
  members: rec(T.products, { [P.name]: 'The Members’ Book', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Investors'], [P.points]: 100, [P.description]: 'For investors: Peter Thiel on secrets.', [P.place]: 8 }),
  gone: rec(T.products, { [P.name]: 'A Book No Longer Sold', [P.kind]: 'Book', [P.status]: 'Hidden', [P.visibleTo]: ['Public'], [P.description]: 'Peter Thiel.' }),
}
const fund = rec(T.domains, { [D.domain]: 'foundersfund.com', [D.active]: true })
const ramp = rec(T.domains, { [D.domain]: 'ramp.com', [D.role]: 'Founder', [D.active]: true, [D.company]: 'Ramp', [D.colours]: '#FFFFFF, #000', [D.words]: 'Garden; launch', [D.picks]: [row.zero.id] })
const off = rec(T.domains, { [D.domain]: 'anduril.com', [D.colours]: '#ff0000' })

const cookieOf = (email) => sessionCookie(email, 'text').split(';')[0]
const WHO = { olive: cookieOf('olive@example.test'), ed: cookieOf('ed@example.test'), fay: cookieOf('fay@foundersfund.com'), morgan: cookieOf('morgan@elsewhere.test') }
async function ask(door, who, body, more = {}) {
  const said = []
  const loud = console.error
  console.error = (...words) => said.push(words.map(String).join(' '))
  try {
    const request = new Request(`https://store.test/api/${door}`, { method: body ? 'POST' : 'GET', headers: { ...(who ? { cookie: WHO[who] } : {}), ...(body ? { 'content-type': 'application/json' } : {}), ...more }, body: body ? JSON.stringify(body) : undefined })
    const res = await (body ? api[door].POST(request) : api[door].GET(request))
    const text = await res.text()
    return { status: res.status, text, body: JSON.parse(text), said }
  } finally {
    console.error = loud
  }
}
const listed = async (domain) => (await ask('domains', 'olive')).body.domains.find((each) => each.domain === domain)

// ---- A view, kept in its row
check('a row’s view is read from its columns: its colours and keywords each off one line, its picks from its links; a row with none says nothing of one', same((await listed('ramp.com')).view, { name: 'Ramp', colours: ['#ffffff', '#000000'], words: ['Garden', 'launch'], picks: [row.zero.id] }) && !('view' in (await listed('foundersfund.com'))), JSON.stringify(await listed('ramp.com')))
let saved = await ask('domains', 'olive', { op: 'update', id: fund.id, view: { name: ' Founders  Fund ', colours: '#000000', words: 'Peter Thiel, startups', picks: [row.garden.id] } })
check('an Owner writes a view to its row: the company as written, the colours and the keywords each on one line, the picks as links', saved.status === 200 && fund.fields[D.company] === 'Founders Fund' && fund.fields[D.colours] === '#000000' && fund.fields[D.words] === 'Peter Thiel, startups' && same(fund.fields[D.picks], [row.garden.id]) && same(saved.body.domain.view, { name: 'Founders Fund', colours: ['#000000'], words: ['Peter Thiel', 'startups'], picks: [row.garden.id] }) && fund.fields[D.domain] === 'foundersfund.com' && fund.fields[D.active] === true, saved.text)
const kept = JSON.stringify(tables[T.domains])
const wrong = [
  await ask('domains', 'olive', { op: 'update', id: fund.id, view: 'black' }),
  await ask('domains', 'olive', { op: 'update', id: fund.id, view: { name: 'a'.repeat(V.MOST_VIEW_NAME + 1) } }),
  await ask('domains', 'olive', { op: 'update', id: fund.id, view: { colours: '#000000, black' } }),
  await ask('domains', 'olive', { op: 'update', id: fund.id, view: { words: 'a'.repeat(V.MOST_WORD + 1) } }),
  await ask('domains', 'olive', { op: 'update', id: fund.id, view: { picks: ['rec00000000000000'] } }),
  await ask('domains', 'olive', { op: 'update', id: fund.id, view: { picks: 'all' } }),
]
check('a view that is not one, a company too long, a colour that is not a colour, a keyword too long and a pick that is no product of the store’s are each refused, and nothing is written', wrong.map((r) => `${r.status} ${r.body.error}`).join(' | ') === '400 view | 400 company | 400 colours | 400 words | 400 picks | 400 picks' && JSON.stringify(tables[T.domains]) === kept, wrong.map((r) => r.text).join(' | '))
const others = [await ask('domains', 'ed', { op: 'update', id: fund.id, view: { name: 'Mine' } }), await ask('domains', 'fay', { op: 'update', id: fund.id, view: { name: 'Mine' } }), await ask('domains', null, { op: 'update', id: fund.id, view: { name: 'Mine' } })]
check('…and it is an Owner’s to write: an Editor, a member and a visitor are refused', others.map((r) => r.status).join() === '403,403,403' && JSON.stringify(tables[T.domains]) === kept)
saved = await ask('domains', 'olive', { op: 'update', id: fund.id, view: { words: 'Peter Thiel' } })
check('a part of a view changed leaves the rest of it as it was', saved.status === 200 && fund.fields[D.words] === 'Peter Thiel' && fund.fields[D.company] === 'Founders Fund' && fund.fields[D.colours] === '#000000' && same(fund.fields[D.picks], [row.garden.id]))
saved = await ask('domains', 'olive', { op: 'add', domain: 'sam@stripe.com', view: { colours: ['#FF0000'], words: [] } })
const sam = tables[T.domains].at(-1)
check('a domain or an address is added with its view, and only what of it says something is written', saved.status === 200 && sam.fields[D.domain] === 'sam@stripe.com' && sam.fields[D.colours] === '#ff0000' && !(D.words in sam.fields) && !(D.company in sam.fields) && !(D.picks in sam.fields) && same(saved.body.domain.view, { name: '', colours: ['#ff0000'], words: [], picks: [] }), saved.text)
saved = await ask('domains', 'olive', { op: 'update', id: sam.id, view: { name: '', colours: [], words: [], picks: [] } })
check('a view emptied is taken off its row, which then says nothing of one', saved.status === 200 && ![D.company, D.colours, D.words, D.picks].some((field) => field in sam.fields) && !('view' in saved.body.domain), JSON.stringify(sam.fields))

// ---- For an address
const asProducts = (await ask('store', null)).body.products
got = await tailoredFor('Fay@FoundersFund.com', asProducts)
check('an address at a whitelisted domain is given its view of what the store holds: what was picked, the chair nearest its colour, and what has its keyword', same(got, { name: 'Founders Fund', chairs: [row.black.id], art: [row.garden.id], books: [row.zero.id] }), JSON.stringify(got))
check('…an address at no whitelisted domain, one at a domain that is switched off, and what is no address, none', (await tailoredFor('sam@elsewhere.test', asProducts)) === null && (await tailoredFor('sam@anduril.com', asProducts)) === null && (await tailoredFor('', asProducts)) === null)
got = await tailoredFor('sam@ramp.com', asProducts)
check('…and a row is read as it was written in Airtable by hand: colours with capitals or three letters, keywords with semicolons', same(got, { name: 'Ramp', chairs: [row.white.id, row.black.id], art: [row.garden.id, row.rocket.id], books: [row.zero.id] }), JSON.stringify(got))
await ask('domains', 'olive', { op: 'update', id: sam.id, view: { colours: '#ff0000' } })
got = await tailoredFor('sam@stripe.com', asProducts)
check('one address that is whitelisted has its own view; its company is read from its domain', same(got, { name: 'Stripe', chairs: [row.red.id], art: [], books: [] }), JSON.stringify(got))

// ---- With the store’s answer
let store = await ask('store', 'fay')
check('a member at a whitelisted domain is sent what is first for them with the store, of what they are shown: the ids and the company’s name, and nothing else of the view', store.status === 200 && store.body.status === 'member' && same(store.body.view, { name: 'Founders Fund', chairs: [row.black.id], art: [row.garden.id], books: [row.zero.id, row.members.id] }) && !/startups|#000000/.test(store.text.replace(/"description":"[^"]*"/g, '')), JSON.stringify(store.body.view))
store = await ask('store', 'morgan')
check('a member at no whitelisted domain is sent no view; nor are they another’s by saying its address', store.status === 200 && store.body.status === 'member' && !('view' in store.body) && !('view' in (await ask('store', 'morgan', undefined, { 'x-viewing-as': 'fay@foundersfund.com' })).body))
store = await ask('store', null)
check('a visitor who has given no address is sent no view', store.status === 200 && store.body.status === 'visitor' && !('view' in store.body))
store = await ask('store', null, undefined, { 'x-viewing-as': ' Sam@FoundersFund.com ' })
check('a visitor who gave .VIP an address at a whitelisted domain is sent that domain’s view, of what a visitor is shown (not the investors’ book)', store.status === 200 && store.body.status === 'visitor' && same(store.body.view, { name: 'Founders Fund', chairs: [row.black.id], art: [row.garden.id], books: [row.zero.id] }) && !store.body.products.some((product) => product.id === row.members.id), JSON.stringify(store.body.view))
const none = [await ask('store', null, undefined, { 'x-viewing-as': 'sam@elsewhere.test' }), await ask('store', null, undefined, { 'x-viewing-as': 'not an address' }), await ask('store', null, undefined, { 'x-viewing-as': 'sam@anduril.com' })]
check('…and one who gave any other address, or what is no address, is sent the store as it is', none.every((r) => r.status === 200 && r.body.status === 'visitor' && !('view' in r.body) && r.body.products.length === store.body.products.length))
says.domains = false
store = await ask('store', 'fay')
const visiting = await ask('store', null, undefined, { 'x-viewing-as': 'sam@foundersfund.com' })
says.domains = true
check('a whitelist that cannot be read leaves the store as it is, answered all the same, and says so to the log', store.status === 200 && store.body.status === 'member' && !('view' in store.body) && visiting.status === 200 && !('view' in visiting.body) && store.said.some((line) => line.startsWith('store: view')), JSON.stringify([store.status, visiting.status, store.said]))

console.log(failed ? `\n${failed} failed` : '\nall passed')
rmSync(out, { recursive: true, force: true })
process.exit(failed ? 1 : 0)
