// The server, checked end to end with nothing real behind it: Airtable, Stripe, Resend and Twilio are stood in for
// here, in memory, and the store's own endpoints are run against them exactly as Vercel would run them.
//   npm test
//
// Points are switched off (shared/rules.ts, `POINTS`: Dom, 1 Dec, "Remove points within the product entirely"),
// and the machinery for them is kept, behind that one switch, for the day they are wanted again. So the store
// is built twice here. Everything down to "Points, switched off" is the store with the switch thrown on: the
// rules' one line is read as `true` while it is built (`withPoints`, below), and nothing else is different.
// That is what holds the machinery to what it did: points taken off a price, never under its floor; points
// awarded; a document unlocked with them; the email that says some were given. None of that is how the store
// runs. What is true of the store as it is, built as it stands, is held at the foot of this file, under
// "Points, switched off": nothing is taken off a price, nothing is awarded, a new account begins with none, a
// Library book with a price is for whoever is logged in, and no email says the word.
// (Signing in, codes, domains, addresses and the rest do not turn on points, and are the same either way.)
import { build } from 'esbuild'
import { createHmac } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-store-'))
const NAMES = ['me', 'start', 'text', 'verify', 'phone', 'profile', 'link', 'signout', 'emails', 'store', 'order', 'pay', 'promo', 'stripe', 'file', 'address']
/** The store's rules with their one switch for points thrown on, as they are read while the store is built for
 * the checks of the machinery: the line that says `POINTS` is off is read as saying it is on, and not one
 * other word is changed. If the line is not there to be read, nothing is built. */
const SWITCH = /^export const POINTS: boolean = false$/m
const withPoints = {
  name: 'points-on',
  setup(building) {
    building.onLoad({ filter: /[\\/]shared[\\/]rules\.ts$/ }, (file) => {
      const rules = readFileSync(file.path, 'utf8')
      if (!SWITCH.test(rules)) throw new Error('shared/rules.ts has changed: could not find the switch for points (export const POINTS: boolean = false)')
      return { contents: rules.replace(SWITCH, 'export const POINTS: boolean = true'), loader: 'ts' }
    })
  },
}
/** The server's endpoints, built into a folder of their own: with points on (`plugins`), or as the store is. */
const serverBuilt = async (into, plugins = []) => {
  await build({ entryPoints: NAMES.map((name) => resolve(here, `../api/${name}.ts`)), outdir: into, bundle: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' }, plugins })
  return Object.fromEntries(await Promise.all(NAMES.map(async (name) => [name, await import(pathToFileURL(join(into, `${name}.mjs`)).href)])))
}
const api = await serverBuilt(out, [withPoints])
const { T, F } = await import(pathToFileURL(join(out, 'me.mjs')).href).then(async () => {
  await build({ entryPoints: [resolve(here, '../api/_lib/airtable.ts')], outfile: join(out, 'airtable.mjs'), bundle: true, format: 'esm', platform: 'node', logLevel: 'error', plugins: [withPoints] })
  return import(pathToFileURL(join(out, 'airtable.mjs')).href)
})

Object.assign(process.env, { AIRTABLE_TOKEN: 'test', SESSION_SECRET: 'a-test-secret', RESEND_API_KEY: 'test', MAIL_FROM: 'Shrug <vip@example.test>', SITE_URL: 'https://site.example.test/', STRIPE_SECRET_KEY: 'sk_test_x', NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: 'pk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_test', TWILIO_ACCOUNT_SID: 'AC_test', TWILIO_AUTH_TOKEN: 'test', TWILIO_VERIFY_SID: 'VA_test' })
// (what the server keeps of a table for a moment, _lib/airtable.ts `lately`, is kept for no time here: every
// read asks the stand-in, as it did before there was such a thing. It is switched on where it is checked, under
// "Read a moment ago")
process.env.AIRTABLE_KEEP_SECONDS = '0'

// ---- The stand-ins
const tables = Object.fromEntries(Object.values(T).map((id) => [id, []]))
// (how often each table has been read whole: Codes and Domains are read only when they are needed)
const reads = {}
let made = 0
const rec = (table, fields) => { const row = { id: `rec${String(++made).padStart(14, '0')}`, createdTime: new Date().toISOString(), fields: { ...fields } }; tables[table].push(row); return row }
const mail = []
// (Resend can be made to refuse an email, or not to answer at all: an order has to stand all the same)
const resend = { refuses: false, down: false, asked: 0 }
const intents = new Map()
// Twilio's Verify: every text it was asked to send, and the code waiting for each number (five guesses, as there)
const texts = []
const waiting = new Map()
const answer = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  const method = init.method ?? 'GET'
  if (url.host === 'api.airtable.com') {
    const [, , , table, id] = url.pathname.split('/')
    const rows = tables[table]
    if (!rows) return answer({ error: 'NOT_FOUND' }, 404)
    if (method === 'GET' && id) { const row = rows.find((r) => r.id === id); return row ? answer(row) : answer({}, 404) }
    if (method === 'GET') { reads[table] = (reads[table] ?? 0) + 1; return answer({ records: rows }) }
    if (method === 'DELETE') { const at = rows.findIndex((r) => r.id === id); if (at >= 0) rows.splice(at, 1); return answer({ deleted: true, id }) }
    const body = JSON.parse(init.body)
    if (method === 'POST') return answer({ records: body.records.map((r) => rec(table, r.fields)) })
    if (method === 'PATCH') return answer({ records: body.records.map((r) => { const row = rows.find((x) => x.id === r.id); Object.assign(row.fields, r.fields); return row }) })
  }
  if (url.host === 'content.airtable.com') {
    // A file put in an attachment column: /v0/<base>/<row>/<column>/uploadAttachment
    const [, , , id, field] = url.pathname.split('/')
    const row = Object.values(tables).flat().find((r) => r.id === id)
    if (!row) return answer({ error: 'NOT_FOUND' }, 404)
    const body = JSON.parse(init.body)
    row.fields[field] = [...(row.fields[field] ?? []), { id: `att${(row.fields[field] ?? []).length + 1}`, url: `https://files.example.test/${body.filename}`, filename: body.filename, type: body.contentType, size: body.file.length }]
    return answer({ id, fields: row.fields })
  }
  if (url.host === 'verify.twilio.com') {
    const form = new URLSearchParams(init.body)
    const to = form.get('To')
    if (url.pathname.endsWith('/Verifications')) {
      if (!/^\+\d{8,15}$/.test(to) || to.endsWith('0000000')) return answer({ code: 60200, status: 400 }, 400)
      const code = String(100000 + ((texts.length * 7919 + 4242) % 900000))
      waiting.set(to, { code, left: 5 })
      texts.push({ to, code })
      return answer({ status: 'pending', to }, 201)
    }
    const kept = waiting.get(to)
    if (!kept) return answer({ code: 20404, status: 404 }, 404)
    if (kept.left <= 0) return answer({ code: 60202, status: 429 }, 429)
    if (form.get('Code') === kept.code) { waiting.delete(to); return answer({ status: 'approved', valid: true }) }
    kept.left--
    return answer({ status: 'pending', valid: false })
  }
  if (url.host === 'api.resend.com') {
    resend.asked++
    if (resend.down) throw new Error('Resend does not answer')
    if (resend.refuses) return answer({ message: 'refused' }, 403)
    // Kept with the name it was handed under (Idempotency-Key). Resend sends a name once in a day: handed the
    // same email under it again it says yes and sends nothing, and handed a different one under it, it refuses
    const key = init.headers['Idempotency-Key']
    const had = key ? mail.find((m) => m.key === key) : null
    if (had) return had.asSent === init.body ? answer({ id: 'email_1' }) : answer({ name: 'invalid_idempotent_request' }, 409)
    mail.push({ ...JSON.parse(init.body), key, asSent: init.body })
    return answer({ id: 'email_1' })
  }
  if (url.host === 'api.stripe.com') {
    if (method === 'POST' && url.pathname === '/v1/payment_intents') {
      const form = new URLSearchParams(init.body)
      const metadata = {}
      for (const [k, v] of form) { const m = /^metadata\[(.+)\]$/.exec(k); if (m) metadata[m[1]] = v }
      const intent = { id: `pi_${intents.size + 1}`, client_secret: `pi_${intents.size + 1}_secret`, status: 'requires_payment_method', amount: Number(form.get('amount')), amount_received: 0, metadata, shipping: null, receipt_email: form.get('receipt_email'), automatic: form.get('automatic_payment_methods[enabled]') === 'true' }
      intents.set(intent.id, intent)
      return answer(intent)
    }
    const intent = intents.get(url.pathname.split('/').pop())
    return intent ? answer(intent) : answer({ error: {} }, 404)
  }
  if (url.host === 'files.example.test') return new Response('%PDF-1.4 the file', { headers: { 'content-type': 'application/pdf' } })
  throw new Error(`unexpected request to ${url.host}`)
}

// ---- What is in Airtable to begin with
const P = F.product, M = F.member
const founder = rec(T.members, { [M.name]: 'Ada Example', [M.email]: 'Ada@Example.test', [M.role]: ['Founder'], [M.tier]: 'Gold', [M.points]: 12000, [M.number]: 14, [M.since]: '2026' })
const lp = rec(T.members, { [M.name]: 'Lee Example', [M.email]: 'lee@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 1'], [M.points]: 300, [M.number]: 3, [M.since]: '2021' })
// An LP in another fund: what is written for Shrug 1 is not theirs, and they may ask for it
const max = rec(T.members, { [M.name]: 'Max Example', [M.email]: 'max@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 3'], [M.points]: 0, [M.number]: 9, [M.since]: '2023' })
const book = rec(T.products, { [P.name]: 'Chromatic', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 400, [P.needsAddress]: true, [P.place]: 1 })
const chair = rec(T.products, { [P.name]: 'Workspace Chair', [P.kind]: 'Chair', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 10000, [P.floor]: 450, [P.postage]: 70, [P.options]: 'Black, Stone, White', [P.limited]: true, [P.place]: 2 })
const red = rec(T.products, { [P.name]: 'Workspace Chair, Ferrari Red', [P.kind]: 'Chair', [P.status]: 'On request', [P.visibleTo]: ['Everyone'], [P.points]: 15000, [P.floor]: 1500, [P.place]: 3 })
const art = rec(T.products, { [P.name]: 'Art on Acrylic', [P.kind]: 'Art', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 2800, [P.floor]: 75, [P.postage]: 5, [P.editionOf]: 3, [P.left]: 2, [P.place]: 4 })
const next = rec(T.products, { [P.name]: 'Shrug 2027', [P.kind]: 'Book', [P.status]: 'Pre-order', [P.visibleTo]: ['Everyone'], [P.place]: 6, [P.shipsOn]: '2027-02-15' })
const update4 = rec(T.products, { [P.name]: 'Shrug 4 LP Update', [P.kind]: 'Document', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 0, [P.file]: [{ url: 'https://files.example.test/u4.pdf', filename: 'Shrug 4.pdf', type: 'application/pdf' }], [P.place]: 7 })
const update1 = rec(T.products, { [P.name]: 'Shrug 1 LP Update', [P.kind]: 'Document', [P.status]: 'Available', [P.visibleTo]: ['Shrug 1 LPs'], [P.points]: 0, [P.place]: 8 })
rec(T.products, { [P.name]: 'Not out yet', [P.kind]: 'Other', [P.status]: 'Hidden', [P.visibleTo]: ['Everyone'], [P.points]: 1 })
rec(T.products, { [P.name]: 'For nobody', [P.kind]: 'Other', [P.status]: 'Available', [P.points]: 1 })
// Codes (Dom, 2 Dec: "We will add the emails & codes in Airtable"): what is taken under "Enter code or referral
// email". A code of Shrug's; two email addresses that work as codes, one of somebody with an account (Rita,
// further down) and one of nobody's; and three rows that are as if they were not there: one not ticked Active,
// one that takes nothing off, one with no Percent off at all
const C = F.code, D = F.domain
const vip10 = rec(T.codes, { [C.code]: 'VIP10', [C.percent]: 10, [C.active]: true, [C.note]: 'For the launch' })
const ritaCode = rec(T.codes, { [C.code]: 'Rita@Example.test', [C.percent]: 10, [C.active]: true })
rec(T.codes, { [C.code]: 'nobody@example.test', [C.percent]: 15, [C.active]: true })
rec(T.codes, { [C.code]: 'OLD20', [C.percent]: 20 })
rec(T.codes, { [C.code]: 'NOTHING', [C.percent]: 0, [C.active]: true })
rec(T.codes, { [C.code]: 'BLANK', [C.active]: true })
rec(T.codes, { [C.code]: 'off@example.test', [C.percent]: 10 })
// Domains (Dom, 1 Dec: "the ability to whitelist entire email handles"): one with no Role said, which is
// Investor; one that gives Founder, written with its @ and in capitals; one that says a Role a domain cannot
// give; and one that is not ticked Active
rec(T.domains, { [D.domain]: 'ramp.test', [D.active]: true })
rec(T.domains, { [D.domain]: '@Founders.TEST', [D.role]: 'Founder', [D.active]: true })
rec(T.domains, { [D.domain]: 'funds.test', [D.role]: 'LP', [D.active]: true })
rec(T.domains, { [D.domain]: 'off.test', [D.role]: 'Founder' })

// ---- Asking
let failed = 0
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`) }
const jar = {}
/** Which build of the server is asked: the one with points on, until the foot of this file. */
let serving = api
async function call(who, name, method, body, query = '') {
  const headers = { 'content-type': 'application/json' }
  if (jar[who]) headers.cookie = jar[who]
  const res = await serving[name][method](new Request(`https://store.test/api/${name}${query}`, { method, headers, body: body ? JSON.stringify(body) : undefined }))
  // Every cookie the answer sets is kept, by its name; one set to nothing is thrown away, as a browser would
  for (const set of res.headers.getSetCookie()) {
    const [name, value] = set.split(';')[0].split('=')
    const kept = Object.fromEntries((jar[who] ?? '').split('; ').filter(Boolean).map((pair) => pair.split('=')))
    if (value) kept[name] = value
    else delete kept[name]
    jar[who] = Object.entries(kept).map(([n, v]) => `${n}=${v}`).join('; ')
  }
  const type = res.headers.get('content-type') ?? ''
  return { status: res.status, body: type.includes('json') ? await res.json() : await res.text(), headers: res.headers }
}
const isCode = (m) => / is your Shrug VIP code$/.test(m.subject)
/** The sign-in codes emailed to an address; and everything else emailed to it, which is the store's news (a welcome, a receipt). */
const codesTo = (email) => mail.filter((m) => m.to[0].toLowerCase() === email.toLowerCase() && isCode(m))
const newsTo = (email) => mail.filter((m) => m.to[0].toLowerCase() === email.toLowerCase() && !isCode(m))
const codeIn = (email) => codesTo(email).pop().text.match(/(\d{3}) (\d{3})/).slice(1).join('')
/** The six digits last texted to a number. */
const textIn = (phone) => texts.filter((t) => t.to === phone).pop().code
const rowFor = (email) => tables[T.members].find((r) => r.fields[M.email].toLowerCase() === email.toLowerCase())
/** A number nobody has been given yet, for someone whose number does not matter to what is being checked. */
let numbers = 0
const aNumber = () => `+1415556${String(++numbers).padStart(4, '0')}`
/** Signs someone in the way the server says to: by the text to the number on their row; or by the six digits to
 * their inbox and then, where those sign nobody in (an address nobody has, or an account with no number: a first
 * log-in), by the number given, which is texted and finishes it. */
async function signIn(who, email, phone = aNumber()) {
  const started = await call(who, 'start', 'POST', { email })
  if (started.body.step === 'text') return call(who, 'verify', 'POST', { email, code: textIn(rowFor(email).fields[M.phone]) })
  const proved = await call(who, 'verify', 'POST', { email, code: codeIn(email) })
  if (proved.body.step !== 'phone') return proved
  await call(who, 'text', 'POST', { email, phone })
  return call(who, 'verify', 'POST', { email, phone, code: textIn(phone) })
}
const otherThan = (code) => (code === '000000' ? '000001' : '000000')

// Signing in
check('nobody is anon', (await call('ada', 'me', 'GET')).body.status === 'anon')
check('a bad address is refused', (await call('ada', 'start', 'POST', { email: 'nope' })).body.error === 'email')
const started = await call('ada', 'start', 'POST', { email: 'ada@example.test' })
check('a code is sent', started.body.ok === true && started.body.resendIn === 45 && mail.length === 1)
check('the code is not kept as itself', !JSON.stringify(tables[T.signIns]).includes(codeIn('ada@example.test')))
check('another at once must wait', (await call('ada', 'start', 'POST', { email: 'ada@example.test' })).body.error === 'wait')
const wrong = await call('ada', 'verify', 'POST', { email: 'ada@example.test', code: codeIn('ada@example.test') === '000000' ? '000001' : '000000' })
check('a wrong code costs a guess', wrong.body.error === 'wrong' && wrong.body.left === 4)
// (Dom, 1 Dec: a first log-in is finished by the number. Ada's row has none, so her inbox's code proves her
// address and signs nobody in; the whole of that rule is held further down, under "Signing in")
const proved = await call('ada', 'verify', 'POST', { email: 'ada@example.test', code: codeIn('ada@example.test') })
check('the right code proves the address, and signs nobody in to an account that has no number: a number is asked for', proved.body.ok === true && proved.body.step === 'phone' && !('member' in proved.body) && (await call('ada', 'me', 'GET')).body.status === 'anon' && newsTo('ada@example.test').length === 0, JSON.stringify(proved.body))
check('a code works once', (await call('x', 'verify', 'POST', { email: 'ada@example.test', code: codeIn('ada@example.test') })).body.error === 'expired')
await call('ada', 'text', 'POST', { email: 'ada@example.test', phone: '+14155550100' })
const right = await call('ada', 'verify', 'POST', { email: 'ada@example.test', phone: '+14155550100', code: textIn('+14155550100') })
check('the number’s six digits sign a member in', right.body.status === 'member' && right.body.member.name === 'Ada Example' && right.body.member.tier === 'gold' && right.body.member.number === '014' && right.body.member.since === 2026 && right.body.seenPoints === null && founder.fields[M.phone] === '+14155550100', JSON.stringify(right.body))
check('someone on the list is welcomed by email the first time they get in, and it opens as it does for them', (() => { const [m, ...more] = newsTo('ada@example.test'); return !!m && !more.length && m.to[0] === 'Ada@Example.test' && m.subject === 'Welcome to Shrug.VIP' && m.text.includes("You're on Shrug's list, and your account is ready.") && m.text.includes('You have 12,000 points.') && !m.text.includes('Updates folder') })(), JSON.stringify(newsTo('ada@example.test').map((m) => m.subject)))
const me = await call('ada', 'me', 'GET')
check('me is the member, and looking was seeing', me.body.status === 'member' && me.body.seenPoints === 12000)
jar.forged = jar.ada.replace(/\.[^.]+$/, '.' + createHmac('sha256', 'not-the-secret').update('x').digest('base64url'))
check('a forged session is nobody', (await call('forged', 'me', 'GET')).body.status === 'anon')
// A visitor: nobody signed in
const visitor = (await call('nobody', 'store', 'GET')).body
check('a visitor is shown the store: what is for everyone, in order, and nothing of anybody\'s', visitor.status === 'visitor' && visitor.products.map((p) => p.name).join('|') === 'Chromatic|Workspace Chair|Workspace Chair, Ferrari Red|Art on Acrylic|Shrug 2027' && !('member' in visitor) && visitor.updates.length === 0 && !('orders' in visitor), JSON.stringify(visitor).slice(0, 300))
check('a pre-order says the day it is sent, where the catalogue names one (Products → Ships on), and nothing else has one', visitor.products.find((p) => p.name === 'Shrug 2027')?.shipsOn === '2027-02-15' && visitor.products.filter((p) => p.name !== 'Shrug 2027').every((p) => p.shipsOn === null), JSON.stringify(visitor.products.map((p) => [p.name, p.shipsOn])))
check('and no document, hidden thing or thing for nobody', !JSON.stringify(visitor).match(/Update|Not out yet|For nobody/))
check('a visitor can order nothing and fetch no file; and to pay, they have to say where the receipt goes', (await call('nobody', 'order', 'POST', { product: book.id })).body.error === 'anon' && (await call('nobody', 'pay', 'POST', { product: book.id, points: 0 })).body.error === 'email' && (await call('nobody', 'file', 'GET', null, `?product=${update4.id}`)).body.error === 'anon')
// (this chair's row has no MSRP, so it is still one with a price for someone logged in and none for anyone
// else. A chair whose row has one, Products → MSRP, is sent to a visitor at it and can be bought at it: that
// is held at the foot of this file, with the rule on its own and with the server reading it)
const hiddenChair = visitor.products.find((p) => p.name === 'Workspace Chair')
check('a chair with no MSRP is sent to a visitor with no figures: not its price, its floor or its postage, only that its price is hidden; and it is not theirs to pay for', hiddenChair?.priceHidden === true && hiddenChair.points === null && hiddenChair.floor === null && hiddenChair.postage === null && !/10000|450/.test(JSON.stringify(hiddenChair)) && (await call('nobody', 'pay', 'POST', { product: chair.id, option: 'Black', email: 'vera@example.test', shipTo: 'Vera Example\n9 Example Road' })).body.error === 'anon', JSON.stringify(hiddenChair))

// Someone not on the list: a standard user
const members = tables[T.members].length
const stranger = await signIn('sam', 'sam@elsewhere.test', '+14155550101')
const samRow = tables[T.members].at(-1)
check('someone not on the list is given an account: no Role, the standard tier, 200 points', stranger.body.status === 'member' && stranger.body.member.tier === 'standard' && stranger.body.member.points === 200 && stranger.body.member.roles.length === 0 && tables[T.members].length === members + 1 && samRow.fields[M.email] === 'sam@elsewhere.test' && samRow.fields[M.points] === 200 && !samRow.fields[M.role], JSON.stringify(stranger.body))
await call('sam', 'signout', 'POST', {})
await new Promise((done) => setTimeout(done, 5))
tables[T.signIns].length = 0
check('and signing in again makes no second account, and gives no more points', (await signIn('sam', 'sam@elsewhere.test')).body.member.points === 200 && tables[T.members].length === members + 1)
check('it is their number they sign in with from then on: the code is texted, and no second code is emailed (the one that proved their address, making the account, was the only one)', texts.filter((t) => t.to === '+14155550101').length === 2 && codesTo('sam@elsewhere.test').length === 1)
check('someone new is welcomed by email, once: that their account is made, what is on it, and the way back to the site', (() => { const [m, ...more] = newsTo('sam@elsewhere.test'); return !!m && !more.length && m.subject === 'Welcome to Shrug.VIP' && m.text.includes('Your account is made.') && m.text.includes('You have 200 points.') && m.text.includes('Open Shrug.VIP: https://site.example.test/') && !m.text.includes("Shrug's list") && m.html.includes('Welcome to Shrug.VIP.') })(), JSON.stringify(newsTo('sam@elsewhere.test').map((m) => m.subject)))
const samStore = (await call('sam', 'store', 'GET')).body
check('they are shown what a visitor is, and no update: not its name, and not that it can be asked for', samStore.status === 'member' && samStore.products.map((p) => p.name).join('|') === visitor.products.map((p) => p.name).join('|') && samStore.updates.length === 0 && !JSON.stringify(samStore).match(/Update/))
check('and, logged in, the chair’s price, which a visitor is not: $1,000, with its floor and its postage', samStore.products.find((p) => p.name === 'Workspace Chair')?.points === 10000 && samStore.products.find((p) => p.name === 'Workspace Chair').floor === 450 && samStore.products.find((p) => p.name === 'Workspace Chair').postage === 70 && !samStore.products.find((p) => p.name === 'Workspace Chair').priceHidden, JSON.stringify(samStore.products.find((p) => p.name === 'Workspace Chair')))
check('nor handed one, for everyone or not, nor able to ask', (await call('sam', 'file', 'GET', null, `?product=${update4.id}`)).status === 404 && (await call('sam', 'file', 'GET', null, `?product=${update1.id}`)).status === 404 && (await call('sam', 'order', 'POST', { product: update4.id })).status === 404)
const samPay = await call('sam', 'pay', 'POST', { product: book.id, points: 100 })
check('their points are points: $40 less 100 of them is $30', samPay.body.ok && samPay.body.cents === 3000, JSON.stringify(samPay.body))
await signIn('lee', 'lee@example.test')
await signIn('max', 'max@example.test')

// Who sees what
const adaStore = (await call('ada', 'store', 'GET')).body
const leeStore = (await call('lee', 'store', 'GET')).body
const names = (s) => s.products.map((p) => p.name)
const updates = (s) => s.updates.map((u) => `${u.name}:${u.state}`)
check('everyone sees what is for everyone, in order', names(adaStore).join('|') === 'Chromatic|Workspace Chair|Workspace Chair, Ferrari Red|Art on Acrylic|Shrug 2027', names(adaStore).join('|'))
const maxStore = (await call('max', 'store', 'GET')).body
check('documents are not in the store: they are updates', updates(maxStore).join('|') === 'Shrug 4 LP Update:open' && !names(leeStore).some((n) => /Update/.test(n)), updates(maxStore).join('|'))
check('updates are for LPs alone: a founder on the list is shown none, even one for everyone', adaStore.updates.length === 0 && !JSON.stringify(adaStore).match(/Update/), updates(adaStore).join('|'))
check('only Shrug 1 LPs see the Shrug 1 update, which has no file yet', updates(leeStore).join('|') === 'Shrug 4 LP Update:open|Shrug 1 LP Update:soon' && !JSON.stringify(maxStore).includes('Shrug 1 LP Update'), updates(leeStore).join('|'))
check('an update says who it was written for and which heading it is under', leeStore.updates[0].forWhom === 'Everyone on the list' && leeStore.updates[1].forWhom === 'Shrug 1 LPs' && leeStore.updates.every((u) => u.group === 'Funds'))
check('the store is told what .VIP shows: the card, the address, the email', adaStore.member.number === '014' && adaStore.member.since === 2026 && adaStore.member.email === 'Ada@Example.test' && adaStore.member.shipTo === '' && adaStore.member.emails === true, JSON.stringify(adaStore.member))
check('hidden things, and things for nobody, are never sent', !JSON.stringify([adaStore, leeStore]).match(/Not out yet|For nobody/))
check('what is not theirs to see cannot be ordered', (await call('ada', 'order', 'POST', { product: update1.id })).status === 404)
check('nor ordered by someone signed out', (await call('nobody', 'order', 'POST', { product: book.id })).body.error === 'anon')

// Paid for in full with points
check('a posted thing needs an address', (await call('ada', 'order', 'POST', { product: book.id, points: 400 })).body.error === 'address')
const address = { name: 'Ada Example', line1: '1 Example Street', line2: '', city: 'San Francisco', region: 'CA', postcode: '94103', country: 'US' }
check('with fewer points than its price, there is something to pay: not an order', (await call('ada', 'order', 'POST', { product: book.id, points: 100, address })).body.error === 'pay')
check('more points than its price cannot be used', (await call('ada', 'order', 'POST', { product: book.id, points: 500, address })).body.error === 'points')
check('nor part of a point, nor fewer than none', (await call('ada', 'order', 'POST', { product: book.id, points: 399.5, address })).body.error === 'points' && (await call('ada', 'order', 'POST', { product: book.id, points: -10, address })).body.error === 'points')
const bought = await call('ada', 'order', 'POST', { product: book.id, points: 400, address })
check('points cover the book', bought.body.ok && bought.body.points === 11600 && bought.body.order.status === 'Points' && bought.body.order.points === 400 && /^SV-[A-Z2-9]{6}$/.test(bought.body.order.reference), JSON.stringify(bought.body))
check('the balance and the order are in Airtable', founder.fields[M.points] === 11600 && tables[T.orders][0].fields[F.order.shipTo].includes('1 Example Street') && tables[T.orders][0].fields[F.order.member][0] === founder.id)
check('more points than the member has cannot be used', (await call('lee', 'order', 'POST', { product: book.id, points: 400, address })).body.error === 'points' && lp.fields[M.points] === 300)

// Points and dollars: someone without enough points pays the rest
const part = await call('lee', 'pay', 'POST', { product: book.id, points: 300 })
check('the rest is a payment: $40 less 300 points is $10', part.body.ok && part.body.cents === 1000 && intents.get(part.body.payment).amount === 1000 && intents.get(part.body.payment).metadata.points === '300', JSON.stringify(part.body))
const none = await call('lee', 'pay', 'POST', { product: book.id, points: 0 })
check('with no points at all, the whole price', none.body.cents === 4000)
Object.assign(intents.get(part.body.payment), { status: 'succeeded', amount_received: 1000, shipping: { name: 'Lee Example', address: { line1: '2 Example Street', city: 'Oakland', state: 'CA', postal_code: '94607', country: 'US' } } })
const partPaid = await call('lee', 'order', 'POST', { payment: part.body.payment })
check('paid: the points used come off, and the dollars are on the order', partPaid.body.ok && partPaid.body.order.status === 'Paid' && partPaid.body.order.points === 300 && partPaid.body.order.paid === 10 && partPaid.body.points === 0 && lp.fields[M.points] === 0, JSON.stringify(partPaid.body))
lp.fields[M.points] = 300

// A document
const got = await call('lee', 'order', 'POST', { product: update4.id })
check('a free document is got with no address', got.body.ok && got.body.points === 300)
check('and only once', (await call('lee', 'order', 'POST', { product: update4.id })).body.error === 'already')
const file = await call('lee', 'file', 'GET', null, `?product=${update4.id}`)
check('its file comes down', file.status === 200 && file.body.startsWith('%PDF') && file.headers.get('content-disposition').includes('Shrug 4.pdf'))
check('a free document needs no order first', (await call('max', 'file', 'GET', null, `?product=${update4.id}`)).status === 200)
check('but it is never handed to someone who is not an LP', (await call('ada', 'file', 'GET', null, `?product=${update4.id}`)).status === 404 && (await call('ada', 'order', 'POST', { product: update4.id })).status === 404)
update4.fields[P.points] = 50
check('one with a price is not handed to someone who has not got it', (await call('max', 'file', 'GET', null, `?product=${update4.id}`)).body.error === 'not-yours' && (await call('lee', 'file', 'GET', null, `?product=${update4.id}`)).status === 200)
update4.fields[P.points] = 0
check('nor a document they may not see', (await call('max', 'file', 'GET', null, `?product=${update1.id}`)).status === 404)

// On request, and a pre-order
const asked = await call('ada', 'order', 'POST', { product: red.id })
check('a request takes nothing', asked.body.ok && asked.body.order.status === 'Requested' && asked.body.points === 11600)
check('one request each', (await call('ada', 'order', 'POST', { product: red.id })).body.error === 'already')
check('something on request cannot be paid for', (await call('ada', 'pay', 'POST', { product: red.id, points: 0 })).body.error === 'pay')
const kept = await call('ada', 'order', 'POST', { product: next.id })
check('a pre-order with no price is a reservation', kept.body.ok && kept.body.order.status === 'Pre-order' && kept.body.points === 11600)

// A floor: points bring the price down, but not under it
check('a colour has to be chosen', (await call('ada', 'pay', 'POST', { product: chair.id, points: 5500 })).body.error === 'option')
check('points cannot take it under its floor', (await call('ada', 'pay', 'POST', { product: chair.id, option: 'Stone', points: 5510 })).body.error === 'points' && (await call('ada', 'order', 'POST', { product: chair.id, option: 'Stone', points: 10000, address })).body.error === 'points')
const full = await call('lee', 'pay', 'POST', { product: chair.id, option: 'Black', points: 0 })
check('with no points, the chair is its whole price and the postage', full.body.cents === 107000)
const some = await call('lee', 'pay', 'POST', { product: chair.id, option: 'Black', points: 300 })
check('with a few points, that much less', some.body.cents === 104000)
const pay = await call('ada', 'pay', 'POST', { product: chair.id, option: 'Stone', points: 5500 })
const intent = intents.get(pay.body.payment)
check('with all the points it will take, the floor and the postage', pay.body.ok && pay.body.cents === 52000 && intent.amount === 52000 && intent.metadata.member === founder.id && intent.metadata.option === 'Stone' && intent.metadata.points === '5500', JSON.stringify(pay.body))
check('unpaid is not an order', (await call('ada', 'order', 'POST', { payment: intent.id })).body.error === 'unpaid')
Object.assign(intent, { status: 'succeeded', amount_received: 52000, shipping: { name: 'Ada Example', address: { line1: '1 Example Street', city: 'San Francisco', state: 'CA', postal_code: '94103', country: 'US' } } })
check("someone else's payment is not theirs to claim", (await call('lee', 'order', 'POST', { payment: intent.id })).body.error === 'unknown')
const paid = await call('ada', 'order', 'POST', { payment: intent.id })
check('paid: the order, the points used, the 200 a chair awards, and the address', paid.body.ok && paid.body.order.status === 'Paid' && paid.body.order.paid === 520 && paid.body.order.points === 5500 && paid.body.order.option === 'Stone' && paid.body.points === 6300 && paid.body.awarded === 200 && founder.fields[M.points] === 6300 && tables[T.orders].at(-1).fields[F.order.shipTo].includes('San Francisco'), JSON.stringify(paid.body))
const event = JSON.stringify({ type: 'payment_intent.succeeded', data: { object: { id: intent.id } } })
const at = Math.floor(Date.now() / 1000)
const sig = (secret) => `t=${at},v1=${createHmac('sha256', secret).update(`${at}.${event}`).digest('hex')}`
const hook = (signature) => api.stripe.POST(new Request('https://store.test/api/stripe', { method: 'POST', headers: { 'stripe-signature': signature }, body: event }))
check('a webhook not from Stripe is refused', (await hook(sig('whsec_wrong'))).status === 400)
check('Stripe saying so again makes no second order', (await hook(sig('whsec_test'))).status === 200 && tables[T.orders].filter((o) => o.fields[F.order.payment] === intent.id).length === 1 && founder.fields[M.points] === 6300)

// An edition
const artPay = await call('ada', 'pay', 'POST', { product: art.id, points: 2050 })
check('the acrylic: $280 less 2,050 points is its $75 floor, and $5 postage', artPay.body.cents === 8000)
Object.assign(intents.get(artPay.body.payment), { status: 'succeeded', amount_received: 8000 })
const artPaid = await call('ada', 'order', 'POST', { payment: artPay.body.payment })
check('an edition is numbered and counted down', artPaid.body.order.number === '2/3' && art.fields[P.left] === 1 && artPaid.body.points === 4250 && artPaid.body.awarded === 0, JSON.stringify(artPaid.body.order))
// Money arrives for something that no longer adds up: nothing more is taken, and it is marked
const late = await call('ada', 'pay', 'POST', { product: art.id, points: 2050 })
art.fields[P.left] = 0
Object.assign(intents.get(late.body.payment), { status: 'succeeded', amount_received: 8000 })
const review = await call('ada', 'order', 'POST', { payment: late.body.payment })
const adaSpent = tables[T.orders].filter((o) => (o.fields[F.order.member] ?? []).includes(founder.id) && o.fields[F.order.status] !== 'Refunded').reduce((sum, o) => sum + (o.fields[F.order.points] ?? 0), 0)
const adaCard = (await call('ada', 'me', 'GET')).body
check('the card is told what they have spent, beside their balance: together, every point they have been awarded', adaSpent >= 7550 && adaCard.spent === adaSpent && adaCard.member.points === 4250, JSON.stringify({ adaSpent, spent: adaCard.spent, points: adaCard.member?.points }))
check('money in for a sold-out thing is marked for review, with no points taken', review.body.order.status === 'Needs review' && review.body.points === 4250 && founder.fields[M.points] === 4250)
check('sold out cannot start a payment', (await call('ada', 'pay', 'POST', { product: art.id, points: 0 })).body.error === 'sold-out')
// The points are spent elsewhere between starting to pay and paying
art.fields[P.left] = 2
const raced = await call('ada', 'pay', 'POST', { product: art.id, points: 2050 })
founder.fields[M.points] = 100
Object.assign(intents.get(raced.body.payment), { status: 'succeeded', amount_received: 8000 })
const short = await call('ada', 'order', 'POST', { payment: raced.body.payment })
check('money in with the points since spent is marked for review too', short.body.order.status === 'Needs review' && founder.fields[M.points] === 100 && art.fields[P.left] === 2)

// Updates: listed to everyone, written for some
update1.fields[P.file] = [{ url: 'https://files.example.test/u1.pdf', filename: 'Shrug 1.pdf', type: 'application/pdf' }]
update1.fields[P.listed] = true
update1.fields[P.group] = 'SPVs'
const spv = rec(T.products, { [P.name]: 'SPV updates', [P.kind]: 'Document', [P.status]: 'Available', [P.visibleTo]: ['Shrug 2 LPs'], [P.listed]: true, [P.group]: 'SPVs', [P.place]: 9 })
const seen = async (who) => (await call(who, 'store', 'GET')).body.updates.map((u) => `${u.name}:${u.state}:${u.group}`).join('|')
check('listed to every LP: those it is for open it, the rest may ask; no file is coming soon', (await seen('lee')) === 'Shrug 4 LP Update:open:Funds|Shrug 1 LP Update:open:SPVs|SPV updates:soon:SPVs' && (await seen('max')) === 'Shrug 4 LP Update:open:Funds|Shrug 1 LP Update:request:SPVs|SPV updates:soon:SPVs', await seen('max'))
check('listed is named to everyone and closed to all but LPs: a founder, a standard user and a visitor see it by name, cannot read it and cannot ask', (await seen('ada')) === 'Shrug 1 LP Update:closed:SPVs|SPV updates:closed:SPVs' && (await seen('sam')) === (await seen('ada')) && (await seen('nobody')) === (await seen('ada')) && (await call('ada', 'order', 'POST', { product: update1.id })).status === 404 && (await call('sam', 'order', 'POST', { product: update1.id })).status === 404 && (await call('sam', 'file', 'GET', null, `?product=${update1.id}`)).status === 404 && (await call('nobody', 'file', 'GET', null, `?product=${update1.id}`)).status === 401, `${await seen('ada')} / ${await seen('nobody')}`)
// One for anyone (Products → Visible to: Public): read by a visitor, a standard user and an LP alike, with nothing asked
const open4 = rec(T.products, { [P.name]: 'Update 4', [P.kind]: 'Document', [P.status]: 'Available', [P.visibleTo]: ['Public'], [P.group]: 'Funds', [P.place]: 12, [P.file]: [{ url: 'https://files.example.test/u4-public.pdf', filename: 'Update 4.pdf', type: 'application/pdf' }] })
const opensBefore = tables[T.opens].length
const publicFile = await call('nobody', 'file', 'GET', null, `?product=${open4.id}&view=1`)
check('a document for anyone is open to a visitor, who is handed its file with nothing written of them', (await seen('nobody')).includes('Update 4:open:Funds') && publicFile.status === 200 && tables[T.opens].length === opensBefore, `${await seen('nobody')} ${publicFile.status}`)
check('and to a standard user, a founder and an LP, each of whom reading it is noted', (await seen('sam')).includes('Update 4:open:Funds') && (await seen('ada')).includes('Update 4:open:Funds') && (await seen('max')).includes('Update 4:open:Funds') && (await call('sam', 'file', 'GET', null, `?product=${open4.id}`)).status === 200 && tables[T.opens].length === opensBefore + 1 && (await call('nobody', 'store', 'GET')).body.updates.find((u) => u.name === 'Update 4').forWhom === 'Everyone')
check('"Everyone" on a document is still every LP, and nobody else: a visitor is neither shown it nor handed it', !(await seen('nobody')).includes('Shrug 4 LP Update') && !(await seen('sam')).includes('Shrug 4 LP Update') && (await call('nobody', 'file', 'GET', null, `?product=${update4.id}`)).status === 401)
open4.fields[P.visibleTo] = []
check('asking does not hand the file over', (await call('max', 'file', 'GET', null, `?product=${update1.id}`)).status === 404)
const wanted = await call('max', 'order', 'POST', { product: update1.id })
check('a request for an update is an order, Requested, with nothing taken', wanted.body.ok && wanted.body.order.status === 'Requested' && wanted.body.order.productName === 'Shrug 1 LP Update' && wanted.body.points === max.fields[M.points], JSON.stringify(wanted.body))
check('it then says Requested, and cannot be asked for twice', (await seen('max')).includes('Shrug 1 LP Update:requested') && (await call('max', 'order', 'POST', { product: update1.id })).body.error === 'already')
max.fields[M.funds] = ['Shrug 3', 'Shrug 1']
check('once Shrug adds them to the group it opens', (await seen('max')).includes('Shrug 1 LP Update:open') && (await call('max', 'file', 'GET', null, `?product=${update1.id}`)).status === 200)
max.fields[M.funds] = ['Shrug 3']
check('something not listed, and not theirs, cannot be asked for', (() => { update1.fields[P.listed] = false; return true })() && (await call('sam2', 'order', 'POST', { product: update1.id })).body.error === 'anon' && !(await seen('max')).includes('Shrug 1'))
check('an update with no file yet cannot be asked for', (await call('max', 'order', 'POST', { product: spv.id })).body.error === 'hidden')

// Reading one in the page, and the note that is kept
const before = tables[T.opens].length
const inPage = await call('lee', 'file', 'GET', null, `?product=${update4.id}&view=1`)
check('with view=1 a document is sent to be read in the page', inPage.status === 200 && inPage.headers.get('content-disposition').startsWith('inline'))
const saved = await call('lee', 'file', 'GET', null, `?product=${update4.id}`)
check('without, to be saved', saved.headers.get('content-disposition').startsWith('attachment'))
const notes = tables[T.opens].slice(before)
check('each is noted in Opens: who, what, how and when', notes.length === 2 && notes[0].fields[F.open.how] === 'Opened' && notes[1].fields[F.open.how] === 'Downloaded' && notes[0].fields[F.open.member][0] === lp.id && notes[0].fields[F.open.product][0] === update4.id && !!notes[0].fields[F.open.when], JSON.stringify(notes.map((n) => n.fields)))
check('a refusal is not noted', (await call('ada', 'file', 'GET', null, `?product=${update1.id}`)).status === 404 && tables[T.opens].length === before + 2)

// An address on file
founder.fields[M.points] = 5000
art.fields[P.left] = 2
const was = founder.fields[M.shipTo]
check('too little to be an address is refused, and changes nothing', (await call('ada', 'address', 'POST', { shipTo: 'Ada' })).body.error === 'address' && founder.fields[M.shipTo] === was)
const home = 'Ada Example\n9 Example Road\nPortland, OR 97201'
const kept1 = await call('ada', 'address', 'POST', { shipTo: `  ${home}  \n\n` })
check('an address is kept on the member, tidied', kept1.body.ok && kept1.body.shipTo === home && founder.fields[M.shipTo] === home && (await call('ada', 'store', 'GET')).body.member.shipTo === home)
check('nobody signed out can set one', (await call('nobody', 'address', 'POST', { shipTo: home })).body.error === 'anon')
const second = rec(T.products, { [P.name]: 'Second Book', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 100, [P.needsAddress]: true, [P.place]: 10 })
const toHome = await call('ada', 'order', 'POST', { product: second.id, points: 100 })
check('with one on file, a posted thing needs no address given', toHome.body.ok && tables[T.orders].at(-1).fields[F.order.shipTo] === home, JSON.stringify(toHome.body))
lp.fields[M.points] = 1000
const typed = 'Lee Example\n4 Example Lane\nAustin, TX 78701'
const firstTime = await call('lee', 'order', 'POST', { product: second.id, points: 100, shipTo: typed })
check('one typed with an order is where it goes, and is kept for next time', firstTime.body.ok && tables[T.orders].at(-1).fields[F.order.shipTo] === typed && lp.fields[M.shipTo] === typed)
const artHome = await call('ada', 'pay', 'POST', { product: art.id, points: 2050 })
Object.assign(intents.get(artHome.body.payment), { status: 'succeeded', amount_received: 8000, shipping: { name: 'Someone Else', address: { line1: '1 Other Street', city: 'Elsewhere', state: 'NY', postal_code: '10001', country: 'US' } } })
await call('ada', 'order', 'POST', { payment: artHome.body.payment })
// (Dom, 1 Dec, late: the card step is Stripe's own, and where its Address Element says is where it goes. It was
// the address on file until then, whatever the payment said)
check('a paid order goes where the payment says, and the address on file is kept as it was', tables[T.orders].at(-1).fields[F.order.shipTo].includes('1 Other Street') && founder.fields[M.shipTo] === home, tables[T.orders].at(-1).fields[F.order.shipTo])
const plain = await call('ada', 'pay', 'POST', { product: second.id, points: 0 })
Object.assign(intents.get(plain.body.payment), { status: 'succeeded', amount_received: plain.body.cents })
await call('ada', 'order', 'POST', { payment: plain.body.payment })
check('a payment that says nowhere (Apple Pay, for something it was not asked to post) goes to the address on file', tables[T.orders].at(-1).fields[F.order.shipTo] === home)
// The card step: a card's receipt goes to the email in Stripe's own field, and the payment is one Stripe's Payment Element can take any way Shrug's account has switched on
const byCard = await call('ada', 'pay', 'POST', { product: second.id, points: 0, receipt: 'Ada.Elsewhere@example.test' })
check('a member\'s card: the receipt goes to the email given at the card step, and the payment takes the account\'s automatic payment methods', byCard.body.ok && intents.get(byCard.body.payment).receipt_email === 'ada.elsewhere@example.test' && intents.get(byCard.body.payment).automatic === true, JSON.stringify(byCard.body))
check('…and with none given, or one that is no email, to their own', intents.get((await call('ada', 'pay', 'POST', { product: second.id, points: 0 })).body.payment).receipt_email === 'ada@example.test' && intents.get((await call('ada', 'pay', 'POST', { product: second.id, points: 0, receipt: 'not one' })).body.payment).receipt_email === 'ada@example.test')
const newcomer = rec(T.members, { [M.name]: 'New Example', [M.email]: 'new@example.test', [M.role]: ['Investor'], [M.points]: 0 })
await signIn('new', 'new@example.test')
const newPay = await call('new', 'pay', 'POST', { product: second.id, points: 0 })
Object.assign(intents.get(newPay.body.payment), { status: 'succeeded', amount_received: 1000, shipping: { name: 'New Example', address: { line1: '7 Example Way', city: 'Denver', state: 'CO', postal_code: '80202', country: 'US' } } })
await call('new', 'order', 'POST', { payment: newPay.body.payment })
check('with none on file, the address a payment gives is used and kept', tables[T.orders].at(-1).fields[F.order.shipTo].includes('7 Example Way') && newcomer.fields[M.shipTo].includes('7 Example Way'))

// ---- More than one of a book (Niv, 27 Nov): the price so many times over, posted once, and said on the order
const posted = rec(T.products, { [P.name]: 'Posted Book', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 400, [P.postage]: 5, [P.needsAddress]: true, [P.place]: 11 })
const three = await call('new', 'pay', 'POST', { product: posted.id, count: 3, points: 0 })
check('three of a book are three times its price, posted once: 3 × $40 and $5', three.body.ok && three.body.cents === 12500 && intents.get(three.body.payment).amount === 12500 && intents.get(three.body.payment).metadata.count === '3', JSON.stringify(three.body))
Object.assign(intents.get(three.body.payment), { status: 'succeeded', amount_received: 12500 })
const threePaid = await call('new', 'order', 'POST', { payment: three.body.payment })
check('paid, the order says how many, for whoever packs it', threePaid.body.ok && threePaid.body.order.status === 'Paid' && threePaid.body.order.option === 'Quantity: 3' && tables[T.orders].at(-1).fields[F.order.option] === 'Quantity: 3' && tables[T.orders].at(-1).fields[F.order.paid] === 125, JSON.stringify(threePaid.body))
lp.fields[M.points] = 1000
const lot = await call('lee', 'pay', 'POST', { product: posted.id, count: 2, points: 800 })
check('points go towards the lot: two at $40 less 800 points leaves the $5 postage', lot.body.ok && lot.body.cents === 500 && intents.get(lot.body.payment).metadata.points === '800', JSON.stringify(lot.body))
check('more points than the lot costs cannot be used, and for one book no more than one book costs', (await call('lee', 'pay', 'POST', { product: posted.id, count: 2, points: 900 })).body.error === 'points' && (await call('lee', 'pay', 'POST', { product: posted.id, points: 800 })).body.error === 'points')
const tooMany = await call('new', 'pay', 'POST', { product: posted.id, count: 99, points: 0 })
// (no more than nineteen copies at once: twenty is a business's order, which is asked for, Dom, 2 Dec; and from 10
// copies each is 10% less, $36 for a $40 book, by the placeholder table in shared/rules.ts, COPY_STEPS)
const five = await call('new', 'pay', 'POST', { product: posted.id, count: 5, points: 0 })
check('the price goes down with more copies, by the one table the pages read (a placeholder until Dom gives numbers): five at $38 each, 5% off, with the postage once', five.body.ok && five.body.cents === 5 * 3800 + 500, JSON.stringify(five.body))
check('no more than nineteen at once (twenty is a business’s order, asked for), each then 10% off, and a number that is not whole is one', tooMany.body.cents === 19 * 3600 + 500 && (await call('new', 'pay', 'POST', { product: posted.id, count: 2.5, points: 0 })).body.cents === 4500 && (await call('new', 'pay', 'POST', { product: posted.id, count: -4, points: 0 })).body.cents === 4500, JSON.stringify(tooMany.body))
const oneArt = await call('new', 'pay', 'POST', { product: art.id, count: 3, points: 0 })
check('one of a numbered edition is one order (each has its own number): three of an art piece of an edition is one', oneArt.body.ok ? oneArt.body.cents === 28500 && intents.get(oneArt.body.payment).metadata.count === '1' : oneArt.body.error === 'sold-out', JSON.stringify(oneArt.body))
const underpaid = await call('new', 'pay', 'POST', { product: posted.id, count: 3, points: 0 })
Object.assign(intents.get(underpaid.body.payment), { status: 'succeeded', amount_received: 4500 })
const looked = await call('new', 'order', 'POST', { payment: underpaid.body.payment })
check('a payment that is not the lot\'s price is kept for Shrug to look at, with how many were asked for', looked.body.ok && looked.body.order.status === 'Needs review' && looked.body.order.option === 'Quantity: 3', JSON.stringify(looked.body))

// An update with a price in points: locked until it is unlocked, by the LPs it was written for
const locked = rec(T.products, { [P.name]: 'Shrug 5 LP Update', [P.kind]: 'Document', [P.status]: 'Available', [P.visibleTo]: ['Shrug 1 LPs'], [P.listed]: true, [P.points]: 10, [P.file]: [{ url: 'https://files.example.test/u5.pdf', filename: 'Shrug 5.pdf', type: 'application/pdf' }], [P.place]: 12 })
const stateOf = async (who) => (await call(who, 'store', 'GET')).body.updates.find((u) => u.name === 'Shrug 5 LP Update')
check('an update with a price is locked for those it is for, and says what it costs', (await stateOf('lee')).state === 'locked' && (await stateOf('lee')).points === 10, JSON.stringify(await stateOf('lee')))
check('for an LP it was not written for it is still one to ask for, never one to buy', (await stateOf('max')).state === 'request' && (await call('max', 'order', 'POST', { product: locked.id, points: 10 })).body.order?.status === 'Requested' && (await call('max', 'file', 'GET', null, `?product=${locked.id}`)).status === 404)
check('and to someone who is not an LP it is named and closed: they cannot unlock it', (await stateOf('ada'))?.state === 'closed' && (await call('ada', 'order', 'POST', { product: locked.id, points: 10 })).status === 404)
check('locked, its file is not handed over', (await call('lee', 'file', 'GET', null, `?product=${locked.id}`)).body.error === 'not-yours')
check('it is not unlocked for nothing', (await call('lee', 'order', 'POST', { product: locked.id })).body.error === 'pay')
const had = lp.fields[M.points]
const unlocked = await call('lee', 'order', 'POST', { product: locked.id, points: 10 })
check('unlocking takes its points, and is an order', unlocked.body.ok && unlocked.body.order.status === 'Points' && unlocked.body.order.points === 10 && unlocked.body.points === had - 10 && lp.fields[M.points] === had - 10, JSON.stringify(unlocked.body))
check('it is then open, and its file is theirs', (await stateOf('lee')).state === 'open' && (await call('lee', 'file', 'GET', null, `?product=${locked.id}`)).status === 200)
check('and is not unlocked twice', (await call('lee', 'order', 'POST', { product: locked.id, points: 10 })).body.error === 'already' && lp.fields[M.points] === had - 10)
locked.fields[P.status] = 'Hidden'

// ---- Signing in (Dom, 1 Dec). An email first. Every address is proved by its inbox before a number is asked of
// it ("On non-whitelisted emails, we jump straight to this step. We should still verify their email"), and a
// first log-in is finished by the number: nobody is signed in between the inbox's code and the number's ("I was
// still considered logged in even though my phone number was registered with another account")
const si_before = { mail: mail.length, texts: texts.length, members: tables[T.members].length }
const kitStart = await call('kit', 'start', 'POST', { email: 'kit@elsewhere.test' })
check('an address nobody has is sent six digits at that address, as any address with no number on file is: no number is asked for first, nothing is texted, and nothing is made of it', kitStart.body.ok === true && kitStart.body.step === 'inbox' && codesTo('kit@elsewhere.test').length === 1 && texts.length === si_before.texts && tables[T.members].length === si_before.members, JSON.stringify(kitStart.body))
const unproved = await call('kit', 'text', 'POST', { email: 'kit@elsewhere.test', phone: '(415) 555-0102' })
check('until its inbox is proved no number is texted for it, and the refusal says only that', unproved.status === 401 && JSON.stringify(unproved.body) === '{"error":"proof"}' && texts.length === si_before.texts, JSON.stringify(unproved.body))
check('a wrong code is wrong: it proves nothing and makes no account', (await call('kit', 'verify', 'POST', { email: 'kit@elsewhere.test', code: otherThan(codeIn('kit@elsewhere.test')) })).body.error === 'wrong' && (await call('kit', 'text', 'POST', { email: 'kit@elsewhere.test', phone: '(415) 555-0102' })).body.error === 'proof' && tables[T.members].length === si_before.members)
const kitProved = await call('kit', 'verify', 'POST', { email: 'kit@elsewhere.test', code: codeIn('kit@elsewhere.test') })
const kitWaiting = (await call('kit', 'store', 'GET')).body
check('the right one proves the address and signs nobody in: a number is asked for next, there is still no account, and nobody is welcomed', kitProved.body.ok === true && kitProved.body.step === 'phone' && !('member' in kitProved.body) && !('status' in kitProved.body) && (await call('kit', 'me', 'GET')).body.status === 'anon' && kitWaiting.status === 'visitor' && !rowFor('kit@elsewhere.test') && tables[T.members].length === si_before.members && newsTo('kit@elsewhere.test').length === 0, JSON.stringify(kitProved.body))
const provedSet = kitProved.headers.getSetCookie()
jar.kitAsSession = `shrug_session=${provedSet[0].split(';')[0].split('=')[1]}`
check('what the browser is given for it is not a session: one cookie, for fifteen minutes, which only the server reads; nothing is shown or handed over for it, and it does not pass for a session', provedSet.length === 1 && /^shrug_proved=[^;]+; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=900$/.test(provedSet[0]) && (await call('kit', 'order', 'POST', { product: book.id })).body.error === 'anon' && (await call('kit', 'file', 'GET', null, `?product=${update4.id}`)).body.error === 'anon' && (await call('kit', 'phone', 'POST', { phone: '+14155550102' })).body.error === 'anon' && (await call('kit', 'profile', 'POST', { name: 'Kit' })).body.error === 'anon' && (await call('kitAsSession', 'me', 'GET')).body.status === 'anon', provedSet.join(' | '))
check('the page is told which address is waiting for its number, and how it was proved; a visitor who has proved nothing is told of none', JSON.stringify(kitWaiting.proved) === '{"email":"kit@elsewhere.test","by":"inbox"}' && !('proved' in (await call('nobody', 'store', 'GET')).body), JSON.stringify(kitWaiting.proved))
// (a proof made by hand, as the server makes one: to see that one that has run out, one signed by somebody else,
// and a session's own cookie under its name all prove nothing)
const proofOf = (email, until = Date.now() + 9e5, secret = 'a-test-secret') => { const payload = Buffer.from(JSON.stringify({ email, by: 'inbox', until })).toString('base64url'); return `shrug_proved=${payload}.${createHmac('sha256', secret).update(`proved:${payload}`).digest('base64url')}` }
jar.lateProof = proofOf('late@elsewhere.test', Date.now() - 1000)
jar.forgedProof = proofOf('forged@elsewhere.test', undefined, 'another-secret')
jar.sessionAsProof = jar.sam.replace('shrug_session=', 'shrug_proved=')
check('it is good for that address alone and in that browser alone, runs out, and cannot be made by anyone else: without it no number is texted', (await call('kit', 'text', 'POST', { email: 'other@elsewhere.test', phone: '+14155550102' })).body.error === 'proof' && (await call('x', 'text', 'POST', { email: 'kit@elsewhere.test', phone: '+14155550102' })).body.error === 'proof' && (await call('lateProof', 'text', 'POST', { email: 'late@elsewhere.test', phone: '+14155550102' })).body.error === 'proof' && (await call('forgedProof', 'text', 'POST', { email: 'forged@elsewhere.test', phone: '+14155550102' })).body.error === 'proof' && (await call('sessionAsProof', 'text', 'POST', { email: 'sam@elsewhere.test', phone: '+14155550102' })).body.error === 'proof' && texts.length === si_before.texts)
check('a number that is not one is refused', (await call('kit', 'text', 'POST', { email: 'kit@elsewhere.test', phone: '12345' })).body.error === 'phone' && (await call('kit', 'text', 'POST', { email: 'kit@elsewhere.test', phone: '+1 415 000 0000' })).body.error === 'phone')
const kitText = await call('kit', 'text', 'POST', { email: 'kit@elsewhere.test', phone: '(415) 555-0102' })
check('a number typed as it is spoken is texted as it is dialed', kitText.body.ok && kitText.body.phone === '+14155550102' && texts.at(-1).to === '+14155550102')
check('a wrong code is wrong, and makes no account', (await call('kit', 'verify', 'POST', { email: 'kit@elsewhere.test', phone: '(415) 555-0102', code: otherThan(textIn('+14155550102')) })).body.error === 'wrong' && tables[T.members].length === si_before.members)
const notTheirs = await call('x', 'verify', 'POST', { email: 'kit@elsewhere.test', phone: '+14155550102', code: textIn('+14155550102') })
check('the number’s six digits are no use to a browser that has not proved the address: nobody is signed in, no account is made, and the code is not used up', notTheirs.status === 401 && notTheirs.body.error === 'proof' && (await call('x', 'me', 'GET')).body.status === 'anon' && !rowFor('kit@elsewhere.test') && waiting.has('+14155550102'), JSON.stringify(notTheirs.body))
const kitIn = await call('kit', 'verify', 'POST', { email: 'kit@elsewhere.test', phone: '(415) 555-0102', code: textIn('+14155550102') })
const kitRow = rowFor('kit@elsewhere.test')
check('the right one makes their account, with the number on it and its email noted as confirmed, and signs them in', kitIn.body.status === 'member' && kitIn.body.member.tier === 'standard' && kitIn.body.member.points === 200 && kitRow?.fields[M.phone] === '+14155550102' && !!kitRow.fields[M.confirmed] && kitIn.body.via === 'text' && kitIn.body.made === true && tables[T.members].length === si_before.members + 1 && (await call('kit', 'me', 'GET')).body.status === 'member', JSON.stringify(kitIn.body))
check('and what said the address was proved is taken away with it', kitIn.headers.getSetCookie().some((set) => /^shrug_proved=; .*Max-Age=0$/.test(set)) && kitIn.headers.getSetCookie().some((set) => /^shrug_session=[^;]+; /.test(set)) && !jar.kit.includes('shrug_proved'), kitIn.headers.getSetCookie().join(' | '))
check('it lacks a name of its own, and not a number', kitIn.body.needs.profile === true && kitIn.body.needs.phone === false)
check('they are welcomed by email, once, when the account is made and not before', newsTo('kit@elsewhere.test').length === 1 && newsTo('kit@elsewhere.test')[0].subject === 'Welcome to Shrug.VIP')
check('a number cannot be typed onto an account that has one', (await call('x', 'text', 'POST', { email: 'kit@elsewhere.test', phone: '+14155550177' })).body.error === 'proof' && kitRow.fields[M.phone] === '+14155550102')
// Two browsers prove the same new address, and each gives a number of its own: one account, with the number that
// was proved first, and the other browser is told to start again with the address
for (const who of ['twoA', 'twoB']) { await call(who, 'start', 'POST', { email: 'two@elsewhere.test' }); await call(who, 'verify', 'POST', { email: 'two@elsewhere.test', code: codeIn('two@elsewhere.test') }) }
await call('twoA', 'text', 'POST', { email: 'two@elsewhere.test', phone: '+14155550108' })
await call('twoB', 'text', 'POST', { email: 'two@elsewhere.test', phone: '+14155550109' })
const twoA = await call('twoA', 'verify', 'POST', { email: 'two@elsewhere.test', phone: '+14155550108', code: textIn('+14155550108') })
const twoB = await call('twoB', 'verify', 'POST', { email: 'two@elsewhere.test', phone: '+14155550109', code: textIn('+14155550109') })
check('an address proved in two browsers, and given a number in each, is one account with the first number proved: the second is told the address has an account, is not signed in, and can text it no other number', twoA.body.status === 'member' && twoA.body.made === true && twoB.status === 409 && twoB.body.error === 'start' && (await call('twoB', 'me', 'GET')).body.status === 'anon' && tables[T.members].filter((r) => r.fields[M.email] === 'two@elsewhere.test').length === 1 && rowFor('two@elsewhere.test').fields[M.phone] === '+14155550108' && (await call('twoB', 'text', 'POST', { email: 'two@elsewhere.test', phone: '+14155550109' })).body.error === 'start', JSON.stringify(twoB.body))

// One number, one account. A number that is on another account is refused once its six digits are right, and
// nobody is signed in: not to the address that gave it, and not to the account the number is on (until 1 Dec a
// new address that proved such a number was signed in to that account)
const members2 = tables[T.members].length
await call('kit2', 'start', 'POST', { email: 'kit+two@elsewhere.test' })
await call('kit2', 'verify', 'POST', { email: 'kit+two@elsewhere.test', code: codeIn('kit+two@elsewhere.test') })
const kitTwoText = await call('kit2', 'text', 'POST', { email: 'kit+two@elsewhere.test', phone: '+14155550102' })
const kitTwoWrong = await call('kit2', 'verify', 'POST', { email: 'kit+two@elsewhere.test', phone: '+14155550102', code: otherThan(textIn('+14155550102')) })
check('a number that is on another account is texted as any number is, and a wrong code for it is only wrong: nothing says whose it is before its six digits are right', kitTwoText.status === 200 && Object.keys(kitTwoText.body).sort().join() === Object.keys(kitText.body).sort().join() && kitTwoText.body.phone === '+14155550102' && kitTwoWrong.status === 400 && JSON.stringify(kitTwoWrong.body) === '{"error":"wrong"}', `${JSON.stringify(kitTwoText.body)} ${JSON.stringify(kitTwoWrong.body)}`)
const kitTwo = await call('kit2', 'verify', 'POST', { email: 'kit+two@elsewhere.test', phone: '+14155550102', code: textIn('+14155550102') })
check('once they are right it is refused, and nobody is signed in: not to the address, for which no account is made, and not to the account the number is on', kitTwo.status === 409 && JSON.stringify(kitTwo.body) === '{"error":"taken"}' && !kitTwo.headers.getSetCookie().length && (await call('kit2', 'me', 'GET')).body.status === 'anon' && (await call('kit2', 'store', 'GET')).body.status === 'visitor' && !rowFor('kit+two@elsewhere.test') && tables[T.members].length === members2 && kitRow.fields[M.phone] === '+14155550102', JSON.stringify(kitTwo.body))
check('and nobody is welcomed: not a second time under the first address, and not under the other', newsTo('kit@elsewhere.test').length === 1 && newsTo('kit+two@elsewhere.test').length === 0)
await call('kit2', 'text', 'POST', { email: 'kit+two@elsewhere.test', phone: '+14155550110' })
const kitTwoIn = await call('kit2', 'verify', 'POST', { email: 'kit+two@elsewhere.test', phone: '+14155550110', code: textIn('+14155550110') })
check('their address is still proved, and a different number finishes it: an account of their own', kitTwoIn.body.status === 'member' && kitTwoIn.body.made === true && kitTwoIn.body.member.email === 'kit+two@elsewhere.test' && rowFor('kit+two@elsewhere.test').fields[M.phone] === '+14155550110' && tables[T.members].length === members2 + 1, JSON.stringify(kitTwoIn.body))

// Someone on the list: their inbox, then a number, and only then are they in
const zoe = rec(T.members, { [M.name]: 'Zoe Example', [M.email]: 'zoe@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 2'], [M.points]: 500 })
const zoeStart = await call('zoe', 'start', 'POST', { email: 'zoe@example.test' })
check('someone on the list is sent six digits at their address first, and the answer is the one an address nobody has is given', zoeStart.body.step === 'inbox' && mail.at(-1).to[0] === 'zoe@example.test' && JSON.stringify(zoeStart.body) === JSON.stringify(kitStart.body), JSON.stringify(zoeStart.body))
const zoeProved = await call('zoe', 'verify', 'POST', { email: 'zoe@example.test', code: codeIn('zoe@example.test') })
check('the right code signs them in to nothing: a number is asked for, their row is as it was, and they are told nothing an address nobody has is not', JSON.stringify(zoeProved.body) === JSON.stringify(kitProved.body) && (await call('zoe', 'me', 'GET')).body.status === 'anon' && !zoe.fields[M.confirmed] && !zoe.fields[M.lastSeen] && !zoe.fields[M.phone] && newsTo('zoe@example.test').length === 0, JSON.stringify(zoeProved.body))
check('an LP’s updates are not theirs yet: they are shown what a visitor is, and handed no file', (await call('zoe', 'store', 'GET')).body.status === 'visitor' && (await seen('zoe')) === (await seen('nobody')) && (await call('zoe', 'file', 'GET', null, `?product=${update4.id}`)).status === 401)
await call('zoe', 'text', 'POST', { email: 'zoe@example.test', phone: '+14155550102' })
const zoeTaken = await call('zoe', 'verify', 'POST', { email: 'zoe@example.test', phone: '+14155550102', code: textIn('+14155550102') })
check('someone on the list who gives a number that is on another account is refused, and is not left signed in without one: nothing is written to their row', zoeTaken.status === 409 && zoeTaken.body.error === 'taken' && (await call('zoe', 'me', 'GET')).body.status === 'anon' && (await call('zoe', 'store', 'GET')).body.status === 'visitor' && !zoe.fields[M.phone] && !zoe.fields[M.confirmed] && !zoe.fields[M.lastSeen], JSON.stringify(zoeTaken.body))
const zoeText = await call('zoe', 'text', 'POST', { email: 'zoe@example.test', phone: '+14155550103' })
check('then they give a number of their own, which is texted', zoeText.body.ok && texts.at(-1).to === '+14155550103' && !zoe.fields[M.phone])
const zoeWrong = await call('zoe', 'verify', 'POST', { email: 'zoe@example.test', phone: '+14155550103', code: otherThan(textIn('+14155550103')) })
const zoeIn = await call('zoe', 'verify', 'POST', { email: 'zoe@example.test', phone: '+14155550103', code: textIn('+14155550103') })
check('and its six digits finish it: they are signed in to the account that was waiting, with the number on its row and their email noted as confirmed, and no account is made', zoeWrong.body.error === 'wrong' && zoeIn.body.status === 'member' && zoeIn.body.via === 'text' && zoeIn.body.made === false && zoeIn.body.needs.phone === false && zoeIn.body.member.roles.join() === 'LP' && zoe.fields[M.phone] === '+14155550103' && !!zoe.fields[M.confirmed] && tables[T.members].filter((r) => r.fields[M.email] === 'zoe@example.test').length === 1, JSON.stringify(zoeIn.body))
check('it is then that someone on the list is welcomed: their first time in', newsTo('zoe@example.test').filter((m) => m.subject === 'Welcome to Shrug.VIP').length === 1)
await call('zoe', 'signout', 'POST', {})
const zoeAgain = await call('zoe', 'start', 'POST', { email: 'zoe@example.test' })
check('from then on they are texted, and told only where the number ends', zoeAgain.body.step === 'text' && zoeAgain.body.to === '03' && !JSON.stringify(zoeAgain.body).includes('4155550103'), JSON.stringify(zoeAgain.body))
check('and the text signs them in', (await call('zoe', 'verify', 'POST', { email: 'zoe@example.test', code: textIn('+14155550103') })).body.via === 'text')
check('signed in by a text, the number cannot be moved: the email is proved first', (await call('zoe', 'phone', 'POST', { phone: '+14155550104' })).body.error === 'confirm')
await call('zoe', 'signout', 'POST', {})
const si_lost = await call('zoe', 'start', 'POST', { email: 'zoe@example.test', by: 'inbox' })
const zoeBack = await call('zoe', 'verify', 'POST', { email: 'zoe@example.test', by: 'inbox', code: codeIn('zoe@example.test') })
check('someone on the list is welcomed once, however often they prove their inbox after', newsTo('zoe@example.test').filter((m) => m.subject === 'Welcome to Shrug.VIP').length === 1)
check('someone whose number is lost gets in by their inbox, as before: their account has a number, so the inbox’s code signs them in, and they may then change it', si_lost.body.step === 'inbox' && zoeBack.body.status === 'member' && zoeBack.body.via === 'inbox' && (await call('zoe', 'phone', 'POST', { phone: '+14155550104' })).body.ok && (await call('zoe', 'phone', 'POST', { phone: '+14155550104', code: textIn('+14155550104') })).body.ok && zoe.fields[M.phone] === '+14155550104')
check('but not to a number that is somebody else\'s: that is refused, and they stay signed in with the number they had', (await call('zoe', 'phone', 'POST', { phone: '+14155550102' })).body.ok && (await call('zoe', 'phone', 'POST', { phone: '+14155550102', code: textIn('+14155550102') })).body.error === 'taken' && zoe.fields[M.phone] === '+14155550104' && (await call('zoe', 'me', 'GET')).body.status === 'member')

// A number that was on a row before Shrug listed it counts for nothing until its email is confirmed
const ivy = rec(T.members, { [M.email]: 'ivy@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 1'], [M.phone]: '+14155550199', [M.points]: 100 })
const ivyStart = await call('thief', 'start', 'POST', { email: 'ivy@example.test' })
check('a number put on a row before Shrug listed it lets nobody in: the inbox is asked, and nothing is texted', ivyStart.body.step === 'inbox' && !texts.some((t) => t.to === '+14155550199'))
await call('thief', 'start', 'POST', { email: 'new@thief.test' })
await call('thief', 'verify', 'POST', { email: 'new@thief.test', code: codeIn('new@thief.test') })
await call('thief', 'text', 'POST', { email: 'new@thief.test', phone: '+14155550199' })
const theft = await call('thief', 'verify', 'POST', { email: 'new@thief.test', phone: '+14155550199', code: textIn('+14155550199') })
check('nor does proving that number under another address, an address of their own: it is on an account, and nobody is signed in', theft.body.error === 'taken' && (await call('thief', 'me', 'GET')).body.status === 'anon' && !rowFor('new@thief.test'), JSON.stringify(theft.body))
await call('thief', 'text', 'POST', { email: 'new@thief.test', phone: '+14155550199' })
check('nor giving its texted code against the listed address, with the number or without', 'error' in (await call('thief', 'verify', 'POST', { email: 'ivy@example.test', code: textIn('+14155550199') })).body && (await call('thief', 'verify', 'POST', { email: 'ivy@example.test', phone: '+14155550199', code: textIn('+14155550199') })).body.error === 'proof' && (await call('thief', 'me', 'GET')).body.status === 'anon' && !ivy.fields[M.confirmed])
check('and nobody is welcomed who never got in', newsTo('ivy@example.test').length === 0 && newsTo('new@thief.test').length === 0)
const ivyIn = await signIn('ivy', 'ivy@example.test')
check('whoever reads that inbox is signed in by its code, the account having a number on file, and the number counts from then', ivyIn.body.status === 'member' && ivyIn.body.via === 'inbox' && !!ivy.fields[M.confirmed] && ivy.fields[M.phone] === '+14155550199' && (await call('ivy2', 'start', 'POST', { email: 'ivy@example.test' })).body.step === 'text', JSON.stringify(ivyIn.body))

// Out of guesses
rec(T.members, { [M.name]: 'Ned Example', [M.email]: 'ned@example.test', [M.role]: ['Investor'] })
await call('ned', 'start', 'POST', { email: 'ned@example.test' })
let si_guess
for (let i = 0; i < 5; i++) si_guess = await call('ned', 'verify', 'POST', { email: 'ned@example.test', code: codeIn('ned@example.test') === '999999' ? '999998' : '999999' })
check('five wrong guesses and an emailed code is done, and says for how long', si_guess.body.error === 'locked' && si_guess.body.retryIn > 0 && si_guess.body.retryIn <= 600, JSON.stringify(si_guess.body))
const nedKept = tables[T.signIns].find((r) => r.fields[F.signIn.email] === 'ned@example.test')
nedKept.fields[F.signIn.state] = JSON.stringify({ ...JSON.parse(nedKept.fields[F.signIn.state]), sent: Date.now() - 60_000 })
const nedAgain = await call('ned', 'start', 'POST', { email: 'ned@example.test' })
check('and no new one is sent until the old one would have run out', nedAgain.body.error === 'wait' && nedAgain.body.retryIn > 500, JSON.stringify(nedAgain.body))
await call('pat', 'start', 'POST', { email: 'pat@elsewhere.test' })
await call('pat', 'verify', 'POST', { email: 'pat@elsewhere.test', code: codeIn('pat@elsewhere.test') })
await call('pat', 'text', 'POST', { email: 'pat@elsewhere.test', phone: '+14155550105' })
let patGuess
for (let i = 0; i < 6; i++) patGuess = await call('pat', 'verify', 'POST', { email: 'pat@elsewhere.test', phone: '+14155550105', code: '000000' })
check('a texted code has five guesses too', patGuess.body.error === 'locked' && patGuess.body.retryIn === 600 && !rowFor('pat@elsewhere.test'), JSON.stringify(patGuess.body))

// A name and a picture of their own
const si_named = await call('kit', 'profile', 'POST', { name: '  Kit   Example ', face: 'face-3' })
check('a display name and one of Shrug\'s faces', si_named.body.ok && si_named.body.member.name === 'Kit Example' && si_named.body.member.first === 'Kit' && si_named.body.member.picture?.face === 'face-3' && si_named.body.needs.profile === false && kitRow.fields[M.displayName] === 'Kit Example', JSON.stringify(si_named.body))
const pictured = await call('kit', 'profile', 'POST', { photo: `data:image/jpeg;base64,${Buffer.from('a photo').toString('base64')}` })
check('a photo of their own takes the face\'s place, and the name stays', pictured.body.member.picture?.url === 'https://files.example.test/photo.jpg' && kitRow.fields[M.picture].length === 1 && pictured.body.member.name === 'Kit Example', JSON.stringify(pictured.body))
check('nothing that is not a name or a picture is kept', (await call('kit', 'profile', 'POST', { name: '   ' })).body.error === 'name' && (await call('kit', 'profile', 'POST', { face: '../etc' })).body.error === 'picture' && (await call('kit', 'profile', 'POST', { photo: 'data:text/html;base64,PGI+' })).body.error === 'picture' && (await call('kit', 'profile', 'POST', {})).body.error === 'nothing' && (await call('nobody', 'profile', 'POST', { name: 'X' })).body.error === 'anon')
await call('zoe', 'profile', 'POST', { name: 'Zed' })
check('the name they chose is the one the store shows, and Shrug\'s name for them is kept', (await call('zoe', 'store', 'GET')).body.member.name === 'Zed' && zoe.fields[M.name] === 'Zoe Example')
// (Dom, 1 Dec: "Remove emojis from sign up flow. Just have them enter a name and randomly choose an emoji")
const FACE_IDS = [...readFileSync(resolve(here, '../shared/faces.ts'), 'utf8').matchAll(/id: '(face-[a-z0-9-]+)'/g)].map((m) => m[1])
const zedPicture = (await call('zoe', 'store', 'GET')).body.member.picture
check('signing up is a name alone: an account named with no picture sent, and none on its row, is given one of Shrug\'s faces by chance', FACE_IDS.length > 1 && FACE_IDS.includes(zedPicture?.face) && zoe.fields[M.picture].length === 1, JSON.stringify(zedPicture))
await call('zoe', 'profile', 'POST', { name: 'Zed Again' })
await call('kit', 'profile', 'POST', { name: 'Kit Renamed' })
check('and a name given later leaves the picture they have as it is, a face or a photo', (await call('zoe', 'store', 'GET')).body.member.picture?.face === zedPicture?.face && (await call('kit', 'store', 'GET')).body.member.picture?.url === 'https://files.example.test/photo.jpg')

// A personal link, as an update email carries
const linkFor = (email, until = Date.now() + 864e5, secret = 'a-test-secret') => { const payload = Buffer.from(JSON.stringify({ email, until })).toString('base64url'); return `?t=${payload}.${createHmac('sha256', secret).update(`link:${payload}`).digest('base64url')}` }
const una = rec(T.members, { [M.name]: 'Una Example', [M.email]: 'una@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 4'] })
check('a link nobody at Shrug made, or one that has run out, opens nothing', !(await call('forged', 'link', 'GET', null, linkFor('una@example.test', undefined, 'another-secret'))).headers.get('set-cookie') && !(await call('late', 'link', 'GET', null, linkFor('una@example.test', Date.now() - 1000))).headers.get('set-cookie') && !una.fields[M.confirmed])
const si_opened = await call('una', 'link', 'GET', null, linkFor('una@example.test'))
const unaWaiting = (await call('una', 'store', 'GET')).body
// (Dom, 1 Dec: a first log-in is finished by the number. A link proves the inbox as its six digits would, so it
// does what they do: until 1 Dec it signed its LP in at once, and a number was asked for after)
check('a personal link proves its LP’s address, as six digits from their inbox would, and takes them to the desk: nobody is signed in yet, nothing is written to their row, and the page is told which address is waiting for its number and that it came by its link', si_opened.status === 302 && si_opened.headers.get('location') === '/?login=1' && si_opened.headers.getSetCookie().length === 1 && /^shrug_proved=[^;]+; .*Max-Age=900$/.test(si_opened.headers.getSetCookie()[0]) && (await call('una', 'me', 'GET')).body.status === 'anon' && unaWaiting.status === 'visitor' && JSON.stringify(unaWaiting.proved) === '{"email":"una@example.test","by":"link"}' && !una.fields[M.confirmed] && !una.fields[M.lastSeen] && newsTo('una@example.test').length === 0, JSON.stringify(unaWaiting.proved))
await call('una', 'text', 'POST', { email: 'una@example.test', phone: '+14155550102' })
check('a number that is on another account is refused there too, and they are not signed in', (await call('una', 'verify', 'POST', { email: 'una@example.test', phone: '+14155550102', code: textIn('+14155550102') })).body.error === 'taken' && (await call('una', 'me', 'GET')).body.status === 'anon' && !una.fields[M.phone])
const unaText = await call('una', 'text', 'POST', { email: 'una@example.test', phone: '+14155550106' })
const unaIn = await call('una', 'verify', 'POST', { email: 'una@example.test', phone: '+14155550106', code: textIn('+14155550106') })
check('they give their number with no code to their inbox, and its six digits sign them in, with their email noted as confirmed', unaText.body.ok && unaIn.body.status === 'member' && unaIn.body.via === 'text' && unaIn.body.made === false && unaIn.body.member.email === 'una@example.test' && unaIn.body.needs.phone === false && una.fields[M.phone] === '+14155550106' && !!una.fields[M.confirmed] && codesTo('una@example.test').length === 0, JSON.stringify(unaIn.body))
check('an LP whose first way in is their link is welcomed by email too, and told where their updates are', (() => { const [m, ...more] = newsTo('una@example.test'); return !!m && !more.length && m.subject === 'Welcome to Shrug.VIP' && m.text.includes("You're on Shrug's list") && m.text.includes('Updates written for the funds you are in are in the Updates folder.') })(), JSON.stringify(newsTo('una@example.test').map((m) => m.subject)))
check('and the link is spent once the account has a number', !(await call('una2', 'link', 'GET', null, linkFor('una@example.test'))).headers.get('set-cookie') && (await call('una2', 'me', 'GET')).body.status === 'anon')

// ---- A visitor buys: the payment makes their account
/** Stripe's own word that a payment arrived, as its webhook brings it. */
const settledBy = (payment) => {
  const said = JSON.stringify({ type: 'payment_intent.succeeded', data: { object: { id: payment } } })
  const when = Math.floor(Date.now() / 1000)
  return api.stripe.POST(new Request('https://store.test/api/stripe', { method: 'POST', headers: { 'stripe-signature': `t=${when},v1=${createHmac('sha256', 'whsec_test').update(`${when}.${said}`).digest('hex')}` }, body: said }))
}
const home2 = 'Vera Example\n9 Example Road\nPortland, OR 97201'
check('a visitor says where the receipt goes, and where a posted thing is sent', (await call('vera', 'pay', 'POST', { product: book.id })).body.error === 'email' && (await call('vera', 'pay', 'POST', { product: book.id, email: 'vera@example.test' })).body.error === 'address')
check('only what is for everyone and is bought with money: not a request, not what they are not shown', (await call('vera', 'pay', 'POST', { product: red.id, email: 'vera@example.test' })).body.error === 'anon' && (await call('vera', 'pay', 'POST', { product: update4.id, email: 'vera@example.test' })).status === 404)
const veraPay = await call('vera', 'pay', 'POST', { product: book.id, email: 'Vera@Example.test', shipTo: home2 })
const veraIntent = intents.get(veraPay.body.payment)
check('a visitor pays the price as it stands, with no points', veraPay.body.ok && veraPay.body.cents === 4000 && veraIntent.metadata.visitor === '1' && veraIntent.metadata.email === 'vera@example.test' && veraIntent.metadata.points === '0' && veraIntent.metadata.shipTo === home2, JSON.stringify(veraPay.body))
check('it is nothing until the money has arrived', (await call('vera', 'order', 'POST', { payment: veraPay.body.payment })).body.error === 'unpaid' && !rowFor('vera@example.test'))
Object.assign(veraIntent, { status: 'succeeded', amount_received: 4000 })
check('and is nobody else\'s to make into an order: only the browser that began it is answered', (await call('nobody', 'order', 'POST', { payment: veraPay.body.payment })).status === 401 && !rowFor('vera@example.test'))
const veraOrder = await call('vera', 'order', 'POST', { payment: veraPay.body.payment })
const vera = rowFor('vera@example.test')
check('the payment makes their account: a standard one, with their address on file, and the order is its', veraOrder.body.ok && veraOrder.body.account === 'new' && veraOrder.body.order.status === 'Paid' && !!vera && vera.fields[M.tier] === 'Standard' && vera.fields[M.points] === 200 && vera.fields[M.shipTo] === home2 && !vera.fields[M.phone] && tables[T.orders].at(-1).fields[F.order.member][0] === vera.id && tables[T.orders].at(-1).fields[F.order.shipTo] === home2, JSON.stringify(veraOrder.body))
const veraMe = (await call('vera', 'me', 'GET')).body
check('the account is under the name they paid with (the one the parcel is addressed to, where they gave no other), which is the name on their card', vera.fields[M.displayName] === 'Vera Example' && veraMe.member?.name === 'Vera Example', JSON.stringify(veraMe.member))
check('they are signed in to it, and it lacks a number', veraMe.status === 'member' && veraMe.via === 'pay' && veraMe.needs.phone === true && (await call('vera', 'store', 'GET')).body.orders.length === 1, JSON.stringify(veraMe))
check('which they add there and then, with no code to their inbox', (await call('vera', 'phone', 'POST', { phone: '+14155550107' })).body.ok && (await call('vera', 'phone', 'POST', { phone: '+14155550107', code: textIn('+14155550107') })).body.ok && vera.fields[M.phone] === '+14155550107' && codesTo('vera@example.test').length === 0)
check('asked twice, the payment is still one order and one account', (await call('vera', 'order', 'POST', { payment: veraPay.body.payment })).body.order?.reference === veraOrder.body.order.reference && tables[T.members].filter((r) => r.fields[M.email] === 'vera@example.test').length === 1)
// Paying with an address that has an account already: the order is that account's, and nobody is let in
const adaShip = founder.fields[M.shipTo]
const adaOrders = tables[T.orders].filter((r) => r.fields[F.order.member]?.[0] === founder.id).length
const asAda = await call('stranger', 'pay', 'POST', { product: book.id, email: 'ada@example.test', shipTo: 'A Stranger\n1 Other Street\nElsewhere, NY 10001' })
Object.assign(intents.get(asAda.body.payment), { status: 'succeeded', amount_received: 4000 })
const asAdaOrder = await call('stranger', 'order', 'POST', { payment: asAda.body.payment })
check('paying with an address that has an account puts the order on that account, and lets nobody in', asAdaOrder.body.ok && asAdaOrder.body.account === 'theirs' && (await call('stranger', 'me', 'GET')).body.status === 'anon' && tables[T.orders].filter((r) => r.fields[F.order.member]?.[0] === founder.id).length === adaOrders + 1)
check('it goes where the payer said, and the address on file is not theirs to change', tables[T.orders].at(-1).fields[F.order.shipTo].includes('1 Other Street') && founder.fields[M.shipTo] === adaShip)
// Stripe's own word arriving first: the account is made then, and the browser that paid is still signed in to it
const walPay = await call('wal', 'pay', 'POST', { product: art.id, email: 'wal@example.test', wallet: true })
Object.assign(intents.get(walPay.body.payment), { status: 'succeeded', amount_received: 28500, shipping: { name: 'Wal Example', address: { line1: '3 Example Quay', city: 'Seattle', state: 'WA', postal_code: '98101', country: 'US' } } })
await settledBy(walPay.body.payment)
const wal = rowFor('wal@example.test')
const walOrder = await call('wal', 'order', 'POST', { payment: walPay.body.payment })
check('paid by Apple Pay, no address is typed: the one the payment gives is used and kept', walPay.body.ok && !!wal && wal.fields[M.shipTo].includes('3 Example Quay'))
// A visitor's card, at the card step: where it goes is in Stripe's Address Element, which puts it on the payment, so none is typed
check('a visitor paying by card with no address typed and none said to come with the payment is refused, and nothing is begun', (await call('cardless', 'pay', 'POST', { product: posted.id, email: 'card@example.test', name: 'Cass Card' })).body.error === 'address')
const cardPay = await call('cardvis', 'pay', 'POST', { product: posted.id, email: 'card@example.test', name: 'Cass Card', shipping: true })
check('with the address said to come with the payment (Stripe\'s Address Element), the payment is begun, to the email from Stripe\'s own field, with no address on it yet', cardPay.body.ok && intents.get(cardPay.body.payment).metadata.shipTo === '' && intents.get(cardPay.body.payment).receipt_email === 'card@example.test', JSON.stringify(cardPay.body))
Object.assign(intents.get(cardPay.body.payment), { status: 'succeeded', amount_received: cardPay.body.cents, shipping: { name: 'Cass Card', address: { line1: '5 Example Row', line2: 'Apt 2', city: 'Boston', state: 'MA', postal_code: '02108', country: 'US' } } })
const cardOrder = await call('cardvis', 'order', 'POST', { payment: cardPay.body.payment })
const cass = rowFor('card@example.test')
check('paid, the order goes where Stripe\'s fields said, and the account it makes keeps that address, under the name given', cardOrder.body.ok && cardOrder.body.account === 'new' && tables[T.orders].at(-1).fields[F.order.shipTo] === 'Cass Card\n5 Example Row\nApt 2\nBoston, MA, 02108\nUS' && !!cass && cass.fields[M.shipTo].includes('5 Example Row'), JSON.stringify({ order: cardOrder.body, to: tables[T.orders].at(-1).fields[F.order.shipTo] }))
check('where Stripe\'s word came first, the account was made then, and the browser that paid is still signed in to it', walOrder.body.ok && walOrder.body.account === 'new' && (await call('wal', 'me', 'GET')).body.via === 'pay' && tables[T.members].filter((r) => r.fields[M.email] === 'wal@example.test').length === 1 && tables[T.orders].filter((r) => r.fields[F.order.payment] === walPay.body.payment).length === 1)
// An account made by a payment and left without a number is opened only by its inbox, and by no second payment
const again2 = await call('wal2', 'pay', 'POST', { product: book.id, email: 'wal@example.test', shipTo: home2 })
Object.assign(intents.get(again2.body.payment), { status: 'succeeded', amount_received: 4000 })
check('a second payment with that address, from anywhere, lets nobody in to it', (await call('wal2', 'order', 'POST', { payment: again2.body.payment })).body.account === 'theirs' && (await call('wal2', 'me', 'GET')).body.status === 'anon')
check('and its way in, with no number, is its inbox', (await call('wal3', 'start', 'POST', { email: 'wal@example.test' })).body.step === 'inbox')
// (the next time it logs in it goes as any first log-in does: Dom, 1 Dec)
const walProved = await call('wal3', 'verify', 'POST', { email: 'wal@example.test', code: codeIn('wal@example.test') })
await call('wal3', 'text', 'POST', { email: 'wal@example.test', phone: '+14155550111' })
const walBack = await call('wal3', 'verify', 'POST', { email: 'wal@example.test', phone: '+14155550111', code: textIn('+14155550111') })
check('whose code proves the address and signs nobody in; a number finishes it, and the account they are then in is the one their payment made, with its order: no second account, and no welcome', walProved.body.step === 'phone' && walBack.body.status === 'member' && walBack.body.via === 'text' && walBack.body.made === false && wal.fields[M.phone] === '+14155550111' && !!wal.fields[M.confirmed] && tables[T.members].filter((r) => r.fields[M.email] === 'wal@example.test').length === 1 && (await call('wal3', 'store', 'GET')).body.orders.length >= 1 && newsTo('wal@example.test').every((m) => m.subject !== 'Welcome to Shrug.VIP'), JSON.stringify(walBack.body))

// ---- An order's receipt, by email (Dom, 1 Dec: "Confirmation emails, after purchasing a product"). Every order
// above was told of as it was placed: each is looked for here by its reference
const receipts = (order) => mail.filter((m) => m.text.includes(order.reference))
const receipt = (order) => receipts(order)[0] ?? { to: [''], subject: '', text: '', html: '' }
check('an order is told of by email, once, to the address it is under: what it is, what it came to, where it goes and its reference', receipts(bought.body.order).length === 1 && receipt(bought.body.order).to[0] === 'Ada@Example.test' && receipt(bought.body.order).subject === 'Chromatic is yours' && ["It's yours.", "We'll email you when it is on its way.", 'Item: Chromatic', 'Paid: 400 points', 'Ship to:', '1 Example Street', 'View in .VIP: https://site.example.test/?open=vip&at=settings'].every((said) => receipt(bought.body.order).text.includes(said)) && receipt(bought.body.order).html.includes(bought.body.order.reference), receipt(bought.body.order).text)
check('points and dollars are both said, as they are on the page', receipt(partPaid.body.order).text.includes('Paid: $10 + 300 points') && receipt(partPaid.body.order).to[0] === 'lee@example.test', receipt(partPaid.body.order).text)
check('what was chosen, and the points a chair awards, are on its receipt', ['Option: Stone', 'Paid: $520 + 5,500 points', 'You earned 200 points for this purchase.'].every((said) => receipt(paid.body.order).text.includes(said)), receipt(paid.body.order).text)
check('Stripe saying so again sends no second receipt, and each is handed to Resend under the order’s own name', receipts(paid.body.order).length === 1 && receipt(paid.body.order).key === `order-${paid.body.order.id}`, String(receipts(paid.body.order).length))
check('one of an edition says which', receipt(artPaid.body.order).text.includes('Edition: No. 2 of 3') && receipt(artPaid.body.order).text.includes('Finish: Acrylic'), receipt(artPaid.body.order).text)
check('several of a book says how many', receipt(threePaid.body.order).text.includes('Quantity: 3') && receipt(threePaid.body.order).text.includes('Paid: $125') && !receipt(threePaid.body.order).text.includes('Option'), receipt(threePaid.body.order).text)
check('a request says so, and that Shrug will write: nothing is said to be paid or sent', receipt(asked.body.order).subject === 'Requested: Workspace Chair, Ferrari Red' && receipt(asked.body.order).text.includes("We'll write to you about it.") && !/Paid|Ship to|on its way/.test(receipt(asked.body.order).text), receipt(asked.body.order).text)
check('a reservation says the day it is sent, where the catalogue names one', receipt(kept.body.order).subject === 'Reserved: Shrug 2027' && receipt(kept.body.order).text.includes('It ships February 15, 2027.') && receipt(kept.body.order).text.includes('Ships: February 15, 2027') && !receipt(kept.body.order).text.includes('Paid'), receipt(kept.body.order).text)
check('money in for an order that no longer adds up is not said to be theirs: it is being checked', receipt(review.body.order).subject === 'We have your payment for Art on Acrylic' && receipt(review.body.order).text.includes('being checked') && !receipt(review.body.order).text.includes("It's yours") && receipt(looked.body.order).text.includes('Quantity: 3'), receipt(review.body.order).text)
check('a document unlocked with points is told of, with nowhere to send it', receipt(unlocked.body.order).subject === 'Unlocked: Shrug 5 LP Update' && receipt(unlocked.body.order).text.includes('Paid: 10 points') && !receipt(unlocked.body.order).text.includes('Ship to'), receipt(unlocked.body.order).text)
check('a document that is simply theirs to read, or that they have only asked for, is no purchase: nothing is sent', receipts(got.body.order).length === 0 && receipts(wanted.body.order).length === 0)
check('a visitor’s receipt goes to the address they gave, and says their payment made them an account, with what is on it', receipts(veraOrder.body.order).length === 1 && receipt(veraOrder.body.order).to[0] === 'vera@example.test' && receipt(veraOrder.body.order).text.includes('You have an account now.') && receipt(veraOrder.body.order).text.includes('It uses this email address, and has 200 points on it.'), receipt(veraOrder.body.order).text)
check('where Stripe’s word came first the receipt was sent then, once, and says the same', receipts(walOrder.body.order).length === 1 && receipt(walOrder.body.order).text.includes('You have an account now.') && receipt(walOrder.body.order).text.includes('3 Example Quay'))
const walAgain = tables[T.orders].find((o) => o.fields[F.order.payment] === again2.body.payment)
check('paid with an address that already has an account, the receipt goes to that address and says nothing of a new one', receipt(asAdaOrder.body.order).to[0] === 'Ada@Example.test' && !receipt(asAdaOrder.body.order).text.includes('account now') && receipts({ reference: walAgain.fields[F.order.reference] }).length === 1 && !receipt({ reference: walAgain.fields[F.order.reference] }).text.includes('account now'))
// (an account with no Role, no number and no order that is not new: a row Shrug made, signed in to by its inbox)
rec(T.members, { [M.name]: 'Olly Example', [M.email]: 'olly@example.test', [M.points]: 0, [M.shipTo]: 'Olly Example\n5 Example Mews\nBoston, MA 02108' })
await signIn('olly', 'olly@example.test')
const ollyPay = await call('olly', 'pay', 'POST', { product: second.id, points: 0 })
Object.assign(intents.get(ollyPay.body.payment), { status: 'succeeded', amount_received: 1000 })
const ollyOrder = await call('olly', 'order', 'POST', { payment: ollyPay.body.payment })
check('only a visitor’s payment makes an account: someone signed in who pays is not told they have a new one', ollyOrder.body.ok && receipts(ollyOrder.body.order).length === 1 && receipt(ollyOrder.body.order).text.includes('5 Example Mews') && !receipt(ollyOrder.body.order).text.includes('account now') && newsTo('olly@example.test').length === 1, receipt(ollyOrder.body.order).text)
check('every one of them has its HTML and its plain text, and nothing in either that is a hole in the data', mail.length > 20 && mail.every((m) => m.html.startsWith('<!doctype html>') && m.text.trim().length > 20 && m.from === 'Shrug <vip@example.test>' && ![m.subject, m.html, m.text].some((part) => /\b(undefined|null|NaN)\b|\[object /.test(part))))

// Emails, and out
check('emails can be turned off', (await call('ada', 'emails', 'POST', { on: false })).body.emails === false && founder.fields[M.noEmails] === true && (await call('ada', 'me', 'GET')).body.member.emails === false)
await call('ada', 'signout', 'POST', {})
check('signed out is a visitor to the store, and nobody to the card', (await call('ada', 'store', 'GET')).body.status === 'visitor' && (await call('ada', 'me', 'GET')).body.status === 'anon')
tables[T.members].splice(tables[T.members].indexOf(samRow), 1)
check('taken out of Members, someone signed in is a visitor again, and nobody to the card', (await call('sam', 'store', 'GET')).body.status === 'visitor' && (await call('sam', 'me', 'GET')).body.status === 'anon' && (await call('sam', 'order', 'POST', { product: book.id })).body.error === 'anon')
const orders = (await call('lee', 'store', 'GET')).body.orders
check('a member is shown only their own orders', orders.map((o) => o.productName).sort().join('|') === 'Chromatic|Second Book|Shrug 4 LP Update|Shrug 5 LP Update', orders.map((o) => o.productName).sort().join('|'))

// Whole domains on the list (Dom, 1 Dec: "We do want the ability to whitelist entire email handles
// (...@ramp.com)"). The rule is held here on its own, as the demos and the server both go by it; the server
// reading its domains from Airtable and signing such an address in is held at the foot of this file
// (a piece of the store by itself, built as the server above is: with points on, unless it is asked for as it is)
const built = async (from, name, plugins = [withPoints]) => {
  await build({ entryPoints: [resolve(here, from)], outfile: join(out, `${name}.mjs`), bundle: true, format: 'esm', platform: 'node', logLevel: 'error', plugins })
  return import(pathToFileURL(join(out, `${name}.mjs`)).href)
}
const builtAsIs = (from, name) => built(from, `${name}-as-it-is`, [])
const rules = await built('../shared/rules.ts', 'rules')
const LISTED = [{ domain: 'ramp.com' }, { domain: 'FoundersFund.com', role: 'Investor' }, { domain: '@Anduril.com', role: 'Founder' }, { domain: 'openai.com', role: 'LP' }, { domain: 'anthropic.com', role: ' founder ' }, { domain: 'ramp.com', role: 'Founder' }]
const listedAs = (email) => JSON.stringify(rules.listedByDomain(email, LISTED))
check('an address at a listed domain is on the list from the start: one Role, Investor where its domain says no other, and no fund, so it opens no fund’s update', listedAs('sam@ramp.com') === '{"roles":["Investor"],"funds":[]}' && !rules.isLP(rules.listedByDomain('sam@ramp.com', LISTED)) && rules.groupsOf(rules.listedByDomain('sam@ramp.com', LISTED)).join() === 'Investors', listedAs('sam@ramp.com'))
check('capitals do not matter, in the address or in the list', listedAs(' Sam@RAMP.com ') === listedAs('sam@ramp.com') && listedAs('pat@foundersfund.com') === listedAs('sam@ramp.com'), `${listedAs(' Sam@RAMP.com ')} ${listedAs('pat@foundersfund.com')}`)
check('an address at a part of a listed domain, or at a name that only ends or begins as one does, is not on it; nor is anything that is not an address', ['sam@mail.ramp.com', 'sam@notramp.com', 'sam@ramp.com.example.com', 'sam@ramp.co', 'ramp.com', 'sam@', ''].every((email) => rules.listedByDomain(email, LISTED) === null && !rules.atListedDomain(email, LISTED)) && rules.listedByDomain('sam@ramp.com', []) === null)
// (Dom, 2 Dec: a domain's row says the Role, Investor or Founder)
// (Dom, 9 Dec: "Change to Domain or Email … add functionality for specific email addresses")
const WITH_ONE = [{ domain: 'ramp.com' }, { domain: 'Sam@Ramp.com', role: 'Founder' }, { domain: 'pat@gmail.com' }]
check('what is listed may be one whole address: it lists that address and no other, an address whose domain is listed too goes by its own, and it is no domain to anyone', JSON.stringify(rules.listedByDomain(' SAM@ramp.com ', WITH_ONE)) === '{"roles":["Founder"],"funds":[]}' && JSON.stringify(rules.listedByDomain('kit@ramp.com', WITH_ONE)) === '{"roles":["Investor"],"funds":[]}' && JSON.stringify(rules.listedByDomain('pat@gmail.com', WITH_ONE)) === '{"roles":["Investor"],"funds":[]}' && ['pat2@gmail.com', 'xpat@gmail.com', 'pat@gmail.com.example.com', 'sam@pat@gmail.com', 'pat@gmail.com@gmail.com'].every((email) => rules.listedByDomain(email, WITH_ONE) === null) && rules.listingFor('sam@ramp.com', WITH_ONE)?.role === 'Founder' && rules.listingFor('pat@gmail.com', WITH_ONE)?.domain === 'gmail.com')
check('a domain gives the Role its row says: Founder for one that says Founder, however it is written, and in the group Founders', listedAs('ada@anduril.com') === '{"roles":["Founder"],"funds":[]}' && listedAs('ada@anthropic.com') === listedAs('ada@anduril.com') && rules.groupsOf(rules.listedByDomain('ada@anduril.com', LISTED)).join() === 'Founders', `${listedAs('ada@anduril.com')} ${listedAs('ada@anthropic.com')}`)
check('and no other: a domain makes nobody an LP, who would be shown every update written for all LPs, nor one of Shrug’s team; a Role it cannot give is Investor', listedAs('lee@openai.com') === '{"roles":["Investor"],"funds":[]}' && rules.roleOfDomain('Team') === 'Investor' && rules.roleOfDomain('LP') === 'Investor' && rules.roleOfDomain('') === 'Investor' && rules.roleOfDomain(null) === 'Investor' && rules.roleOfDomain('Founder') === 'Founder' && rules.DOMAIN_ROLES.join() === 'Investor,Founder', listedAs('lee@openai.com'))
check('a domain listed twice is taken as the first of the two has it', listedAs('sam@ramp.com') === '{"roles":["Investor"],"funds":[]}')
const sample = await built('../shared/sample.ts', 'sample')
check('the demo’s sample domains are the five, each giving Investor; and its sample codes are one code and one address, each for 10% off', sample.SAMPLE_DOMAINS.map((listed) => `${listed.domain}:${listed.role}`).join() === 'ramp.com:Investor,openai.com:Investor,anthropic.com:Investor,anduril.com:Investor,foundersfund.com:Investor' && JSON.stringify(rules.listedByDomain('you@ramp.com', sample.SAMPLE_DOMAINS)) === '{"roles":["Investor"],"funds":[]}' && rules.listedByDomain('you@mail.ramp.com', sample.SAMPLE_DOMAINS) === null && JSON.stringify(sample.SAMPLE_CODES) === '[{"code":"VIP10","percent":10},{"code":"friend@example.com","percent":10}]', JSON.stringify([sample.SAMPLE_DOMAINS, sample.SAMPLE_CODES]))

// ---- The emails themselves (Dom, 1 Dec: "We need automated emails for the following …"). Each is written by
// a function that is told plain things and answers with its subject, its HTML and its plain text
// (api/_lib/emails/write.ts), so each is held here with nothing behind it; then the senders, against the
// stand-ins; then the link at an email's foot that stops them
const write = await built('../api/_lib/emails/write.ts', 'emails-write')
const layout = await built('../api/_lib/emails/layout.ts', 'emails-layout')
const send = await built('../api/_lib/emails/send.ts', 'emails-send')
const words = await built('../src/words.ts', 'words')

const SITE = 'https://site.example.test'
const STOP = `${SITE}/api/emails?e=sample`
const HOME = 'Riley Chen\n1 Example Street\nSan Francisco, CA 94103'
const anOrder = (more = {}) => ({ id: 'recORDER', reference: 'SV-EXAMPL', status: 'Paid', productId: 'recPRODUCT', productName: 'Chromatic', option: '', number: '', points: 0, paid: 40, placed: '2026-12-01T00:00:00.000Z', ...more })
// Every kind of order there is: what it is of, how it was got, and what was or was not said with it
const ORDERS = {
  'a chair, for points and money, which awards points': { order: anOrder({ productName: 'Workspace, Matte Leather', points: 5000, paid: 570 }), thing: { kind: 'Chair' }, shipTo: HOME, awarded: 200 },
  'a chair with a choice made, and two of it': { order: anOrder({ productName: 'Workspace Chair', option: 'Stone, Quantity: 2', paid: 2070 }), thing: { kind: 'Chair' }, shipTo: HOME },
  'a book': { order: anOrder(), thing: { kind: 'Book' }, shipTo: HOME },
  'three of a book': { order: anOrder({ option: 'Quantity: 3', paid: 125 }), thing: { kind: 'Book' }, shipTo: HOME },
  'a book for points alone': { order: anOrder({ status: 'Points', points: 400, paid: 0 }), thing: { kind: 'Book' }, shipTo: HOME },
  'something that cost nothing': { order: anOrder({ status: 'Points', points: 0, paid: 0 }), thing: { kind: 'Other' } },
  'an art piece on acrylic': { order: anOrder({ productName: 'America Must Win, Acrylic', paid: 150 }), thing: { kind: 'Art' }, shipTo: HOME },
  'an art piece with no way after its name': { order: anOrder({ productName: 'America Must Win', paid: 150 }), thing: { kind: 'Art' }, shipTo: HOME },
  // (what was entered at checkout is on an order as the store's own rule writes it: shared/rules.ts, `promoLine`)
  // (the framed one is Museum since 1 Dec, evening; an order of it from before, by the name it had then, is said the same way: below)
  'an art piece framed, one of an edition, with a code': { order: anOrder({ productName: 'America Must Win, Museum', number: '3/10', points: 700, paid: 236, promo: rules.promoLine({ kind: 'code', code: 'VIP10', percent: 10 }) }), thing: { kind: 'Art' }, shipTo: HOME },
  'an art piece framed, ordered while it was called Framed Wood': { order: anOrder({ productName: 'America Must Win, Framed Wood', paid: 220 }), thing: { kind: 'Art' }, shipTo: HOME },
  'an order with a referral': { order: anOrder({ paid: 36, promo: rules.promoLine({ kind: 'referral', email: 'sam.park@example.com', percent: 10 }) }), thing: { kind: 'Book' }, shipTo: HOME },
  // (and as an order's row keeps it, read back later: which code or whose address, and not what it took off)
  'an order read back, with the code its row keeps': { order: anOrder({ paid: 36, promo: 'Code VIP10' }), thing: { kind: 'Book' }, shipTo: HOME },
  'an order read back, with whose address its row keeps': { order: anOrder({ paid: 36, promo: 'Referred by sam.park@example.com' }), thing: { kind: 'Book' }, shipTo: HOME },
  'a document unlocked with points': { order: anOrder({ status: 'Points', productName: 'The Portfolio', points: 20, paid: 0 }), thing: { kind: 'Document' }, shipTo: HOME },
  'a pre-order with a day named': { order: anOrder({ status: 'Pre-order', productName: 'Build the Future', paid: 50 }), thing: { kind: 'Book', shipsOn: '2027-02-15' }, shipTo: HOME },
  'a pre-order with none': { order: anOrder({ status: 'Pre-order', productName: 'In Plain Sight', points: 200, paid: 40 }), thing: { kind: 'Book', shipsOn: null }, shipTo: HOME },
  'a place reserved': { order: anOrder({ status: 'Pre-order', productName: 'In Plain Sight', paid: 0 }), thing: { kind: 'Book' } },
  'a place reserved, with a day named': { order: anOrder({ status: 'Pre-order', productName: 'In Plain Sight', paid: 0 }), thing: { kind: 'Book', shipsOn: '2027-02-15' } },
  'a request': { order: anOrder({ status: 'Requested', productName: 'Workspace, Amethyst', paid: 0 }), thing: { kind: 'Chair' } },
  'one being checked': { order: anOrder({ status: 'Needs review', productName: 'America Must Win, Acrylic', paid: 150 }), thing: { kind: 'Art' }, shipTo: HOME },
  'a visitor’s, whose payment made their account': { order: anOrder(), thing: { kind: 'Book' }, shipTo: HOME, account: { points: 200 } },
  'one whose product is gone from the catalogue, with holes in its row': { order: anOrder({ productName: '', option: undefined, number: undefined, points: undefined, paid: NaN }), thing: null, shipTo: undefined, awarded: undefined },
  'one since sent': { order: anOrder({ status: 'Sent' }), thing: { kind: 'Book' }, shipTo: HOME },
}
const orderMails = Object.fromEntries(Object.entries(ORDERS).map(([name, data]) => [name, write.orderEmail({ ...data, site: SITE })]))
const OTHERS = {
  'the sign-in code': write.codeEmail({ code: '123456' }),
  'sent': write.dispatchedEmail({ order: anOrder({ productName: 'Workspace, Matte Leather' }), thing: { kind: 'Chair' }, shipTo: HOME, site: SITE }),
  'sent, with a link to follow it': write.dispatchedEmail({ order: anOrder({ option: 'Quantity: 3' }), thing: { kind: 'Book' }, shipTo: HOME, tracking: 'https://tracking.example.test/SAMPLE123', site: SITE }),
  'points, with the reason': write.pointsEmail({ added: 250, reason: 'the intro to Ada', balance: 1450, site: SITE, stop: STOP }),
  'points, with no reason': write.pointsEmail({ added: 1, reason: null, balance: 1, site: SITE, stop: STOP }),
  'welcome': write.welcomeEmail({ points: 200, site: SITE, stop: STOP }),
  'welcome, on the list': write.welcomeEmail({ listed: true, points: 400, site: SITE, stop: STOP }),
  'welcome, an LP with no points': write.welcomeEmail({ listed: true, lp: true, site: SITE, stop: STOP }),
  'a referral used': write.referralEmail({ site: SITE, stop: STOP }),
  'a referral used, with a reward': write.referralEmail({ reward: 'Two hundred points have been added to your balance.', site: SITE, stop: STOP }),
  'a reservation ready': write.readyEmail({ order: anOrder({ status: 'Ready', productName: 'In Plain Sight' }), thing: { kind: 'Book' }, site: SITE }),
  'an update ready': write.updateEmail({ name: 'Update 2', forWhom: 'Shrug 2 LPs', site: SITE }),
  'answers received': write.answersEmail({ site: SITE }),
  'a photo approved': write.photoEmail({ site: SITE, stop: STOP }),
}
const ALL = { ...orderMails, ...OTHERS }
const every = (mails, holds) => Object.entries(mails).filter(([, m]) => !holds(m)).map(([name]) => name)
const said = (list) => list.join('; ')

/** What an email's HTML shows, as words: its tags, its styles and what is hidden in it taken away. */
const hiddenIn = (html) => /<div style="display:none[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1] ?? ''
const unescaped = (text) => text.replace(/&nbsp;|&zwnj;|&#847;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
const shownIn = (html) => unescaped(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<head>[\s\S]*?<\/head>/, '').replace(/<div style="display:none[\s\S]*?<\/div>/, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
const preheaderOf = (html) => unescaped(hiddenIn(html)).trim()
/** The marks a typeface draws, put back to a keyboard's: plain text has the keyboard's. */
const keyed = (text) => text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2013/g, '-').replace(/\u2026/g, '...')
const wordsOf = (text) => new Set(keyed(text).replace(/https?:\/\/\S+/g, ' ').toLowerCase().match(/[a-z0-9$+@%][a-z0-9$+@%.,'/-]*/g)?.map((word) => word.replace(/[.,:]+$/, '')) ?? [])
const linksIn = (html) => [...html.matchAll(/href="([^"]*)"/g)].map((m) => unescaped(m[1]))

check('each email has a subject of one line, its HTML, and the same in plain text', said(every(ALL, (m) => typeof m.subject === 'string' && m.subject.trim() === m.subject && m.subject.length > 3 && m.subject.length <= 78 && !/[\r\n]/.test(m.subject) && m.html.startsWith('<!doctype html>') && m.html.trim().endsWith('</html>') && m.text.trim().length > 20)) === '')
check('the plain text says what the HTML shows, and no more: every word of either is in the other', said(every(ALL, (m) => { const html = wordsOf(shownIn(m.html)); const text = wordsOf(m.text); return [...text].every((word) => html.has(word)) && [...html].every((word) => text.has(word)) })) === '', said(Object.entries(ALL).map(([name, m]) => { const html = wordsOf(shownIn(m.html)); const text = wordsOf(m.text); const odd = [...[...text].filter((w) => !html.has(w)), ...[...html].filter((w) => !text.has(w))]; return odd.length ? `${name}: ${odd.join(' ')}` : '' }).filter(Boolean)))
check('and every link in the plain text is one the HTML has', said(every(ALL, (m) => (m.text.match(/https?:\/\/\S+/g) ?? []).every((link) => linksIn(m.html).includes(link)))) === '')
check('nothing in any of them is a hole in the data: no "undefined", "null" or "NaN", in the subject, the HTML or the text', said(every(ALL, (m) => ![m.subject, m.html, m.text].some((part) => /\b(undefined|null|NaN|Infinity)\b|\[object /.test(part)))) === '')
check('an order whose row has holes in it still reads as an order: its reference, and what Shrug does next', orderMails['one whose product is gone from the catalogue, with holes in its row'].subject === 'It’s yours' && orderMails['one whose product is gone from the catalogue, with holes in its row'].text.includes('Reference: SV-EXAMPL') && orderMails['one whose product is gone from the catalogue, with holes in its row'].text.includes('Paid: Free'), orderMails['one whose product is gone from the catalogue, with holes in its row'].text)
check('each has a preheader of its own: what an inbox shows after the subject, there and not drawn', said(every(ALL, (m) => { const pre = preheaderOf(m.html); return pre.length >= 12 && pre.length <= 140 && pre !== m.subject && /^<body[^>]*>\s*<div style="display:none/m.test(m.html) && m.html.includes('&#847;&zwnj;&nbsp;') })) === '')
check('the words are plain: no exclamation mark in any subject, preheader or line', said(every(ALL, (m) => ![m.subject, preheaderOf(m.html), m.text, shownIn(m.html)].some((part) => part.includes('!')))) === '')
check('they are built as mail programs need: tables, every style on the thing it styles, no picture, nothing fetched, and small enough that Gmail shows the whole', said(every(ALL, (m) => !/<img|<script|<link|<iframe|<form|\ssrc=|url\(|@import|@font-face/i.test(m.html) && [...m.html.matchAll(/<table[^>]*>/g)].every((t) => /role="presentation"/.test(t[0])) && [...m.html.matchAll(/<(p|h1|h2|a|td)\b[^>]*>/g)].every((tag) => /style="/.test(tag[0]) || tag[1] === 'td') && /<html lang="en"/.test(m.html) && /<title>[^<]+<\/title>/.test(m.html) && m.html.includes('<!--[if mso]>') && m.html.length < 100_000)) === '')
check('and are readable where the mail is dark: they say they have a dark dress, and it is the store’s own', said(every(ALL, (m) => m.html.includes('<meta name="color-scheme" content="light dark">') && m.html.includes('@media (prefers-color-scheme:dark)') && m.html.includes(layout.DARK.paper) && m.html.includes(layout.DARK.ink))) === '')
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }
check('their words stand 4.5 to 1 against what they are on, light and dark: on the page, on the card and on the button', [layout.LIGHT, layout.DARK].every((c) => [[c.ink, c.paper], [c.ink, c.card], [c.quiet, c.paper], [c.quiet, c.card], [c.onButton, c.button]].every(([a, b]) => contrast(a, b) >= 4.5)), JSON.stringify([layout.LIGHT, layout.DARK].map((c) => [contrast(c.quiet, c.card).toFixed(2), contrast(c.quiet, c.paper).toFixed(2)])))
check('every link goes to the site, and nowhere else but where a parcel is followed', said(every(ALL, (m) => linksIn(m.html).length > 0 === (m !== OTHERS['the sign-in code']) && linksIn(m.html).every((link) => link.startsWith(`${SITE}/`) || link === 'https://tracking.example.test/SAMPLE123'))) === '')

// What is told to an email is never HTML: a name, an address, a reason typed in Airtable
const NASTY = '<script>alert("x")</script> & <b>Riley</b>'
const nasty = {
  order: write.orderEmail({ order: anOrder({ reference: NASTY, productName: NASTY, option: NASTY, number: NASTY, promo: `Referred by ${NASTY}` }), thing: { kind: 'Art' }, shipTo: `${NASTY}\n1 <i>Example</i> Street`, site: SITE }),
  sent: write.dispatchedEmail({ order: anOrder({ productName: NASTY, option: NASTY }), thing: { kind: 'Book' }, shipTo: `${NASTY}\n1 <i>Example</i> Street`, tracking: 'javascript:alert(1)', site: SITE }),
  points: write.pointsEmail({ added: 250, reason: NASTY, balance: 10, site: SITE, stop: 'javascript:alert(1)' }),
  referral: write.referralEmail({ reward: NASTY, site: SITE, stop: `${STOP}"><script>` }),
  update: write.updateEmail({ name: NASTY, forWhom: NASTY, link: 'javascript:alert(1)', site: SITE }),
  ready: write.readyEmail({ order: anOrder({ productName: NASTY, option: NASTY }), thing: null, site: 'javascript:alert(1)' }),
}
check('a name, an address or a reason with HTML in it is shown as it was typed, and is never HTML', said(every(nasty, (m) => !/<script|<b>|<i>|javascript:/i.test(m.html) && m.html.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &lt;b&gt;Riley&lt;/b&gt;') && m.text.includes(NASTY))) === '')
check('a link that is not a web address is no link: nothing is followed, tracked or stopped by it', !nasty.sent.text.includes('Track it') && nasty.sent.text.includes('View in .VIP') && !nasty.points.text.includes('Stop emails') && !nasty.referral.html.includes('api/emails') && nasty.update.text.includes(`Read it: ${SITE}/?open=updates`) && linksIn(nasty.ready.html).length === 0)

// Each email's own words
check('the sign-in code: its subject as it always was, and its words to the letter (its last line is Dom’s, 8 Dec)', OTHERS['the sign-in code'].subject === '123 456 is your Shrug VIP code' && OTHERS['the sign-in code'].text === "Your code is 123 456.\n\nIt lasts ten minutes. If you didn't ask for a code, please ignore this message.\n\nShrug VIP" && shownIn(OTHERS['the sign-in code'].html).includes('123 456'), OTHERS['the sign-in code'].text)
const subjects = Object.fromEntries(Object.entries(orderMails).map(([name, m]) => [name, m.subject]))
check('an order’s subject says which sort it is', subjects['a book'] === 'Chromatic is yours' && subjects['a document unlocked with points'] === 'Unlocked: The Portfolio' && subjects['a pre-order with none'] === 'Pre-ordered: In Plain Sight' && subjects['a place reserved'] === 'Reserved: In Plain Sight' && subjects['a request'] === 'Requested: Workspace, Amethyst' && subjects['one being checked'] === 'We have your payment for America Must Win, Acrylic', JSON.stringify(subjects))
check('an art piece is named for itself, with the way it is made beside it: on acrylic, or Museum, which is the framed one', orderMails['an art piece on acrylic'].text.includes('Item: America Must Win\nFinish: Acrylic') && orderMails['an art piece with no way after its name'].text.includes('Item: America Must Win\nFinish: Acrylic') && orderMails['an art piece framed, one of an edition, with a code'].text.includes('Item: America Must Win\nFinish: Museum\nEdition: No. 3 of 10\nPaid: $236 + 700 points\nCode: VIP10, 10% off') && !orderMails['a book'].text.includes('Finish'), orderMails['an art piece framed, one of an edition, with a code'].text)
// (its subject is the order's own name, as its row keeps it: a row is renamed in Airtable, not here)
check('an order of the framed one whose row still has its old name, Framed Wood, has Museum for its finish all the same: the lines of the email do not say Framed Wood', orderMails['an art piece framed, ordered while it was called Framed Wood'].text.includes('Item: America Must Win\nFinish: Museum') && !/Framed Wood/.test(orderMails['an art piece framed, ordered while it was called Framed Wood'].text), orderMails['an art piece framed, ordered while it was called Framed Wood'].text)
check('what was chosen and how many are a line each; and whose email was entered as the code is a line, with what it took off, as a code’s is', orderMails['a chair with a choice made, and two of it'].text.includes('Option: Stone\nQuantity: 2') && orderMails['an order with a referral'].text.includes('Paid: $36\nReferred by: sam.park@example.com, 10% off\n') && !orderMails['a book'].text.match(/Code|Referred|Option|Quantity|Edition/), orderMails['an order with a referral'].text)
// (the page's receipt has the same row, by the same rule: store/src/Product.tsx, the phone's tray and 2002's order form each draw `promoRow` of the order's line)
const promoLines = [rules.promoLine({ kind: 'code', code: 'VIP10', percent: 10 }), rules.promoLine({ kind: 'referral', email: 'sam.park@example.com', percent: 10 })]
check('that line is the receipt’s row on the page and in the email alike: "Code", and the code and what it took off; "Referred by", and the address and what it took off', promoLines.join(' | ') === 'Code VIP10, 10% off | Referred by sam.park@example.com, 10% off' && promoLines.map((line) => rules.promoRow(line).join(': ')).join(' | ') === 'Code: VIP10, 10% off | Referred by: sam.park@example.com, 10% off' && promoLines.every((line) => write.orderEmail({ order: anOrder({ promo: line }), thing: { kind: 'Book' }, site: SITE }).text.includes(`\n${rules.promoRow(line).join(': ')}\n`)), promoLines.map((line) => rules.promoRow(line).join(': ')).join(' | '))
check('an order read back from its row says which code or whose address it was, and nothing of what it took off, which the row does not keep', orderMails['an order read back, with the code its row keeps'].text.includes('\nCode: VIP10\n') && orderMails['an order read back, with whose address its row keeps'].text.includes('\nReferred by: sam.park@example.com\n') && !orderMails['an order read back, with the code its row keeps'].text.includes('% off'), orderMails['an order read back, with the code its row keeps'].text)
check('a pre-order says when it is sent: the day Shrug has named, or else what the page says', orderMails['a pre-order with a day named'].text.includes("It ships February 15, 2027. We'll email you when it is on its way.") && orderMails['a pre-order with a day named'].text.includes('Ships: February 15, 2027') && orderMails['a pre-order with none'].text.includes("It ships in 2-3 weeks. We'll email you when it is on its way.") && !orderMails['a pre-order with none'].text.includes('Ships:') && orderMails['a place reserved'].text.includes("We'll let you know when it's ready.") && orderMails['a place reserved, with a day named'].text.includes('It ships February 15, 2027.'))
check('what it says of a pre-order, an edition and a sum is what the page’s receipt says (store/src/words.ts)', write.SHIPS_IN === words.SHIPS_IN && write.editionOf('3/10') === words.editionOf('3/10') && write.paidOf({ points: 8400, paid: 680 }) === words.paidOf({ points: 8400, paid: 680 }) && write.paidOf({ points: 0, paid: 39.5 }) === words.paidOf({ points: 0, paid: 39.5 }) && write.shipsOn({ kind: 'Book', shipsOn: '2027-02-15' }) === words.shipsOf({ status: 'Pre-order', shipsOn: '2027-02-15' }) && write.shipsOn({ kind: 'Book', shipsOn: 'soon' }) === null)
check('nothing is promised that the order does not hold: no day for what is not a pre-order, nothing "on its way" for what is not posted, nothing paid for what was only asked for', !orderMails['a book'].text.match(/ships|weeks/i) && !orderMails['a document unlocked with points'].text.match(/on its way|Ship to/) && !orderMails['something that cost nothing'].text.includes('on its way') && orderMails['something that cost nothing'].text.includes('Paid: Free') && !orderMails['a request'].text.match(/Paid|Ship to/) && !orderMails['a place reserved'].text.includes('Paid') && !orderMails['a book'].text.includes('earned') && !orderMails['a book'].text.includes('account'))
check('sent: the reference, what, and where to; and a way to follow it only where one is given', OTHERS['sent'].subject === 'On its way: Workspace, Matte Leather' && ['Reference: SV-EXAMPL', 'Item: Workspace, Matte Leather', 'Ship to:', '1 Example Street', 'View in .VIP'].every((line) => OTHERS['sent'].text.includes(line)) && !OTHERS['sent'].text.includes('Track') && OTHERS['sent, with a link to follow it'].text.includes('Track it: https://tracking.example.test/SAMPLE123') && OTHERS['sent, with a link to follow it'].text.includes('Quantity: 3'))
check('points: how many, why (Members → Reason finishes "+250 for …"), and what they now have', OTHERS['points, with the reason'].subject === '+250 points' && OTHERS['points, with the reason'].text.includes('+250 for the intro to Ada.') && OTHERS['points, with the reason'].text.includes('Your balance: 1,450 points') && OTHERS['points, with no reason'].subject === '+1 point' && OTHERS['points, with no reason'].text.includes('+1 point.') && OTHERS['points, with no reason'].text.includes('Your balance: 1 point') && !OTHERS['points, with no reason'].text.includes(' for '))
check('welcome: it opens one way for someone new and another for someone on Shrug’s list; says what is on the account only where there is something; and an LP alone is told of updates', OTHERS['welcome'].text.includes('Your account is made.') && OTHERS['welcome'].text.includes('You have 200 points. Points take dollars off what you buy in the stores: 10 points are $1.') && !OTHERS['welcome'].text.match(/list|Updates/) && OTHERS['welcome, on the list'].text.includes("You're on Shrug's list, and your account is ready.") && !OTHERS['welcome, on the list'].text.includes('Updates') && OTHERS['welcome, an LP with no points'].text.includes('Updates written for the funds you are in') && !OTHERS['welcome, an LP with no points'].text.includes('points.') && Object.keys(OTHERS).filter((name) => name.startsWith('welcome')).every((name) => OTHERS[name].text.includes(`Open Shrug.VIP: ${SITE}/`)))
check('a referral used: it says that someone entered their address, and never who, or what they bought; what they are given for it is said only when it is told', !OTHERS['a referral used'].text.replace(STOP, '').match(/@|Chromatic|\$|points/) && OTHERS['a referral used'].text.includes('At checkout they entered your email address as the person who sent them.') && OTHERS['a referral used, with a reward'].text.includes('Two hundred points have been added to your balance.'))
// The foot, and No emails
const STOPPED = ['points, with the reason', 'points, with no reason', 'welcome', 'welcome, on the list', 'welcome, an LP with no points', 'a referral used', 'a referral used, with a reward', 'a photo approved']
check('what is not strictly about something they did (points, a welcome, a referral, a photo) has the way to stop it at its foot, in the HTML and in the text', STOPPED.every((name) => ALL[name].text.endsWith(`You are getting this because you have an account at Shrug.VIP.\nStop emails like this one: ${STOP}`) && ALL[name].html.includes(`href="${STOP}"`) && shownIn(ALL[name].html).endsWith('Stop emails like this one .')), said(STOPPED.filter((name) => !ALL[name].text.includes(STOP))))
check('what is about an order of theirs, their code, an update or their own answers has none: those are always sent', said(every(Object.fromEntries(Object.entries(ALL).filter(([name]) => !STOPPED.includes(name))), (m) => !m.text.includes('Stop emails') && !m.html.includes('api/emails'))) === '')
check('each says at its foot who it is from and why it came (the code alone needs no saying)', said(every(ALL, (m) => (m === OTHERS['the sign-in code'] ? m.text.endsWith('\n\nShrug VIP') : /\n\nShrug VIP\nYou are getting this because /.test(m.text)))) === '')

// The senders, against the stand-ins: Airtable's rows in, Resend's emails out
const sentTo = (email) => mail.filter((m) => m.to[0] === email)
const riley = rec(T.members, { [M.name]: 'Riley Chen', [M.email]: 'riley@example.test', [M.points]: 1200, [M.reason]: 'the intro to Ada' })
check('points: a balance never told of is noted, and nothing is emailed for it', (await send.sendPoints(riley)) === 'noted' && riley.fields[M.notified] === 1200 && sentTo('riley@example.test').length === 0)
riley.fields[M.points] = 1450
const pointsWent = await send.sendPoints(riley)
const pointsMail = sentTo('riley@example.test').at(-1)
check('raised, the member is emailed the difference, why, and what they now have, and that is noted', pointsWent === 'sent' && pointsMail?.subject === '+250 points' && pointsMail.text.includes('+250 for the intro to Ada.') && pointsMail.text.includes('Your balance: 1,450 points') && riley.fields[M.notified] === 1450, JSON.stringify([pointsWent, pointsMail?.subject]))
check('and they are not emailed twice for the same points', (await send.sendPoints(riley)) === 'nothing' && sentTo('riley@example.test').length === 1)
const stopAt = pointsMail.text.match(/Stop emails like this one: https:\/\/site\.example\.test\/api\/emails(\?e=\S+)/)?.[1] ?? '?e=none'
check('its foot has the link that stops them, and a mail program is told the same link for its own Unsubscribe', stopAt !== '?e=none' && pointsMail.headers?.['List-Unsubscribe'] === `<${SITE}/api/emails${stopAt}>` && pointsMail.headers['List-Unsubscribe-Post'] === 'List-Unsubscribe=One-Click' && pointsMail.html.includes(`href="${SITE}/api/emails${stopAt}"`))
const stopAsked = await call('anyone', 'emails', 'GET', null, stopAt)
check('following the link asks, and changes nothing: a mail program that looks ahead at links stops nobody’s emails', stopAsked.status === 200 && stopAsked.body.includes('Stop these emails?') && stopAsked.body.includes('r•••••@example.test') && !stopAsked.body.includes('riley@') && stopAsked.body.includes('<form method="post">') && riley.fields[M.noEmails] !== true)
const forged = stopAt.slice(0, -1) + (stopAt.endsWith('A') ? 'B' : 'A')
check('a link nobody at Shrug made stops nothing', (await call('anyone', 'emails', 'GET', null, forged)).status === 400 && (await call('anyone', 'emails', 'POST', null, forged)).status === 400 && (await call('anyone', 'emails', 'POST', null, '?e=')).status === 400 && (await call('anyone', 'emails', 'POST', { on: false })).body.error === 'anon' && riley.fields[M.noEmails] !== true)
const stopped = await call('anyone', 'emails', 'POST', null, stopAt)
check('the page’s one button ticks No emails for the address the link was made for, with nobody signed in', stopped.status === 200 && stopped.body.includes('Done.') && riley.fields[M.noEmails] === true && tables[T.members].filter((r) => r.fields[M.noEmails] === true).every((r) => r === riley || r === founder))
riley.fields[M.points] = 2000
const quietBefore = { mail: mail.length, asked: resend.asked }
check('No emails is kept to: a rise is noted and not emailed, and there is no welcome, and no word of a referral or a photo', (await send.sendPoints(riley)) === 'noted' && riley.fields[M.notified] === 2000 && (await send.sendWelcome(riley)) === false && (await send.sendReferralUsed(riley)) === false && (await send.sendPhotoApproved(riley)) === false && mail.length === quietBefore.mail && resend.asked === quietBefore.asked)
check('but what is about an order of theirs is still sent', (await send.sendOrder(riley, anOrder({ reference: 'SV-RLEY22' }), { product: { kind: 'Book' }, shipTo: HOME })) === true && sentTo('riley@example.test').at(-1).subject === 'Chromatic is yours' && sentTo('riley@example.test').at(-1).headers === undefined)
riley.fields[M.noEmails] = false
riley.fields[M.points] = 1500
check('a balance that has gone down is noted, so that the next rise is counted from there', (await send.sendPoints(riley)) === 'noted' && riley.fields[M.notified] === 1500)
riley.fields[M.points] = 1600
// (what is made to go wrong here is written to the log by the server, as it should be: the log is put by while it is)
const log = console.error
console.error = () => {}
resend.refuses = true
check('an email Resend does not take is not noted as sent', (await send.sendPoints(riley)) === 'failed' && riley.fields[M.notified] === 1500)
resend.refuses = false
check('so it is sent the next time', (await send.sendPoints(riley)) === 'sent' && sentTo('riley@example.test').at(-1).subject === '+100 points' && riley.fields[M.notified] === 1600)

// News never undoes what it is news of: an order stands whether or not its email goes
lp.fields[M.points] = 1000
const stands = async (why) => { const had = { orders: tables[T.orders].length, mail: mail.length }; const placed = await call('lee', 'order', 'POST', { product: second.id, points: 100 }); return placed.body.ok === true && tables[T.orders].length === had.orders + 1 && mail.length === had.mail ? '' : `${why}: ${JSON.stringify(placed.body)}` }
resend.down = true
const whenDown = await stands('Resend does not answer')
resend.down = false
resend.refuses = true
const whenRefused = await stands('Resend refuses')
resend.refuses = false
const KEY = process.env.RESEND_API_KEY
delete process.env.RESEND_API_KEY
const askedBefore = resend.asked
const whenOff = await stands('email is not switched on')
const quietWhenOff = resend.asked === askedBefore
process.env.RESEND_API_KEY = KEY
const WHERE = process.env.SITE_URL
delete process.env.SITE_URL
const whenNowhere = await stands('the site’s address is not set')
process.env.SITE_URL = WHERE
console.error = log
check('an order stands whether or not its email goes: with Resend not answering, refusing, not switched on, or the site’s address not set', [whenDown, whenRefused, whenOff, whenNowhere].join('') === '', [whenDown, whenRefused, whenOff, whenNowhere].join(' '))
check('and until email is switched on, Resend is not asked at all', quietWhenOff)
check('with all of it set again, the next order is told of', (await call('lee', 'order', 'POST', { product: second.id, points: 100 })).body.ok && sentTo('lee@example.test').at(-1).subject === 'Second Book is yours')

// The ones that wait for something to call them: each does what it says when it is called
const leeOrder = tables[T.orders].find((o) => o.fields[F.order.reference] === partPaid.body.order.reference)
check('sent: to the address the order is under, with what it is and where it went', (await send.sendDispatched(leeOrder)) === true && sentTo('lee@example.test').at(-1).subject === 'On its way: Chromatic' && [partPaid.body.order.reference, 'Item: Chromatic', '2 Example Street'].every((line) => sentTo('lee@example.test').at(-1).text.includes(line)) && !sentTo('lee@example.test').at(-1).text.includes('Track') && sentTo('lee@example.test').at(-1).key === `dispatched-${leeOrder.id}`, sentTo('lee@example.test').at(-1).text)
const leeMail = sentTo('lee@example.test').length
check('told of twice, an order’s sending is emailed once: it is handed to Resend under the order’s own name', (await send.sendDispatched(leeOrder)) === true && sentTo('lee@example.test').length === leeMail)
const adaChair = tables[T.orders].find((o) => o.fields[F.order.reference] === paid.body.order.reference)
const adaArt = tables[T.orders].find((o) => o.fields[F.order.reference] === artPaid.body.order.reference)
check('and where it can be followed, only when it is told where', (await send.sendDispatched(adaChair, 'https://tracking.example.test/1')) && mail.at(-1).subject === 'On its way: Workspace Chair' && mail.at(-1).text.includes('Option: Stone') && mail.at(-1).text.includes('Track it: https://tracking.example.test/1') && (await send.sendDispatched(adaArt, 'not a link')) && mail.at(-1).text.includes('Edition: No. 2 of 3') && !mail.at(-1).text.includes('Track') && mail.at(-1).text.includes('View in .VIP'))
const adaKept = tables[T.orders].find((o) => o.fields[F.order.reference] === kept.body.order.reference)
check('a reservation that can now be had', (await send.sendReady(adaKept)) === true && mail.at(-1).to[0] === 'Ada@Example.test' && mail.at(-1).subject === 'Ready: Shrug 2027' && mail.at(-1).text.includes(kept.body.order.reference))
check('a referral used goes to the referrer’s own address, and says nothing of who or what', (await send.sendReferralUsed(lp)) === true && sentTo('lee@example.test').at(-1).subject === 'Someone you sent ordered at Shrug.VIP' && !sentTo('lee@example.test').at(-1).text.replace(/https?:\/\/\S+/g, '').match(/@|Chromatic|Riley/) && (await send.sendReferralUsed(lp, 'Two hundred points have been added to your balance.')) && sentTo('lee@example.test').at(-1).text.includes('Two hundred points have been added to your balance.') && !!sentTo('lee@example.test').at(-1).headers['List-Unsubscribe'])
check('an update ready for an LP: its name, who it was written for, and the folder, or their own link where they have one', (await send.sendUpdate(lp, { name: 'Shrug 1 LP Update', forWhom: 'Shrug 1 LPs' })) === true && sentTo('lee@example.test').at(-1).subject === 'Shrug 1 LP Update is ready to read' && sentTo('lee@example.test').at(-1).text.includes('Written for: Shrug 1 LPs') && sentTo('lee@example.test').at(-1).text.includes(`Read it: ${SITE}/?open=updates`) && (await send.sendUpdate(lp, { name: 'Shrug 1 LP Update', link: `${SITE}/api/link?t=sample` })) && sentTo('lee@example.test').at(-1).text.includes(`Read it: ${SITE}/api/link?t=sample`))
check('answers received, and a photo approved; and nothing is sent to what is not an address', (await send.sendAnswers('riley@example.test')) === true && sentTo('riley@example.test').at(-1).subject === 'We have your answers' && (await send.sendPhotoApproved(riley)) === true && sentTo('riley@example.test').at(-1).subject === 'Your photo is on the wall' && (await send.sendAnswers('not an address')) === false)
check('none of them is news to "undefined": every email sent in all of this has someone to go to and something to say', mail.every((m) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.to[0]) && m.to.length === 1 && m.subject && m.html && m.text && ![m.subject, m.html, m.text].some((part) => /\b(undefined|null|NaN)\b|\[object /.test(part)) && ![m.subject, m.text].some((part) => part.includes('!'))))

// ---- Two prices (Dom, 1 Dec: "Leather Black chair is $1,200 logged out, $1,000 logged in and has a minimum cap
// of $500 using points. All of the other chairs are $1,300 logged out, $1,100 logged in"). The rule is held
// here on its own, as the demo and the server both go by it; the server reading a chair's MSRP from its row
// (Products → MSRP) and selling it to a visitor at that is held after, at the foot of this file
const thing = (more) => ({ id: 'recThing', name: 'A thing', kind: 'Other', status: 'Available', visibleTo: ['Everyone'], points: null, floor: null, postage: null, description: '', picture: null, pictures: [], hasFile: false, options: [], editionOf: null, left: null, limited: false, needsAddress: false, place: 0, ...more })
const chairAt = (dollars, msrp, more = {}) => thing({ name: 'Workspace, A Color', kind: 'Chair', points: dollars * 10, msrp, floor: 500, postage: 70, needsAddress: true, ...more })
const matte = chairAt(1000, 1200)
const painted = chairAt(1100, 1300)
const noMsrp = chairAt(1000, null)
const aBook = thing({ name: 'A Book', kind: 'Book', points: 400, postage: 5, needsAddress: true })
const sentMatte = rules.forVisitor(matte)
const sentPainted = rules.forVisitor(painted)
check('a visitor is sent a chair at its MSRP: Matte Leather is $1,200 and $1,270 posted, every other chair $1,300 and $1,370, each to be bought at that', rules.priceCents(sentMatte) === 120000 && rules.dueCents(sentMatte, 0) === 127000 && rules.priceCents(sentPainted) === 130000 && rules.dueCents(sentPainted, 0) === 137000 && !sentMatte.priceHidden && rules.wayOf(sentMatte) === 'buy' && !rules.pricedOnlyLoggedIn(matte), JSON.stringify(sentMatte))
check('and nothing else of its price: the member’s is not in what a visitor is sent, nor its floor, which is a matter of points', sentMatte.points === 12000 && sentMatte.floor === null && !/\b10000\b|\b1000\b|\b500\b/.test(JSON.stringify(sentMatte)) && rules.mostPoints({ points: 0 }, sentMatte) === 0, JSON.stringify(sentMatte))
check('the chair the store keeps is not changed by it: a member is still sent theirs, $1,000 and $1,100', matte.points === 10000 && matte.floor === 500 && rules.priceCents(matte) === 100000 && rules.priceCents(painted) === 110000)
const sentNoMsrp = [null, undefined, 0].map((msrp) => rules.forVisitor(chairAt(1000, msrp)))
check('a chair with no MSRP is priced only for someone logged in: a visitor is sent it with no figures at all, and told its price is hidden', rules.pricedOnlyLoggedIn(noMsrp) && sentNoMsrp.every((sent) => sent.priceHidden === true && sent.points === null && sent.floor === null && sent.postage === null && sent.name === 'Workspace, A Color'), JSON.stringify(sentNoMsrp[0]))
check('anything else with one price is sent whole, as it is: a book', rules.forVisitor(aBook) === aBook && !rules.pricedOnlyLoggedIn(aBook) && !rules.pricedOnlyLoggedIn(thing({ kind: 'Art', points: 1500 })))
check('the rule is not the chair’s alone: anything with an MSRP is sent to a visitor at it', rules.priceCents(rules.forVisitor(thing({ kind: 'Art', points: 1500, msrp: 180 }))) === 18000 && !rules.forVisitor(thing({ kind: 'Art', points: 1500, msrp: 180 })).priceHidden)
check('a member is shown the MSRP over their own price: $1,200 over Matte Leather’s $1,000, $1,300 over another chair’s $1,100', rules.msrpOver(matte) === 120000 && rules.msrpOver(painted) === 130000, `${rules.msrpOver(matte)} ${rules.msrpOver(painted)}`)
check('a visitor is not: the MSRP is their price, and there is nothing over it', rules.msrpOver(sentMatte) === 0 && rules.msrpOver(sentPainted) === 0, `${rules.msrpOver(sentMatte)}`)
check('nor is anyone, of a thing with one price, or whose MSRP is no more than what they pay', rules.msrpOver(aBook) === 0 && rules.msrpOver(noMsrp) === 0 && rules.msrpOver(chairAt(1000, 1000)) === 0 && rules.msrpOver(chairAt(1000, 900)) === 0 && rules.msrpOver({ points: null, msrp: null }) === 0)
// ---- What a thing costs whoever is looking (Dom, 1 Dec: "Special pricing that's attached to the domain"). One
// rule, `priceFor`, for every page and for the server: a visitor; an address given to My VIP and not proved; a
// member; someone on the list, by name or by domain. Today's two prices are its ceiling and its floor. A listed
// domain may have a share of its own off the member's price (`percent`); none has one today, so a listed
// domain's price is the member's price
const VISITOR_NOW = { is: 'visitor' }
const givenAt = (email) => ({ is: 'given', email })
const memberAt = (email, roles = []) => ({ is: 'member', email, roles })
// (ramp.com is listed with no share of its own; brex.com with 10% off the member's price)
const DOMAINS = [{ domain: 'ramp.com', role: 'Investor' }, { domain: 'brex.com', role: 'Founder', percent: 10 }]
const costs = (product, viewer, domains = DOMAINS) => JSON.stringify(rules.priceFor(product, viewer, domains))
const priced = (cents, over, name, domain, logIn, less) => JSON.stringify({ cents, over, name, domain, logIn, less })
check('a visitor is shown a chair’s MSRP, $1,200 and $1,300, as its price, with nothing over it; and is told that someone logged in pays less, and not how much', costs(matte, VISITOR_NOW) === priced(120000, 0, 'Price', null, false, true) && costs(painted, VISITOR_NOW) === priced(130000, 0, 'Price', null, false, true) && !/100000|110000/.test(costs(matte, VISITOR_NOW) + costs(painted, VISITOR_NOW)), costs(matte, VISITOR_NOW))
check('…and the same is said of what a visitor was sent as of the chair the store keeps, so a page that holds only that can ask', costs(sentMatte, VISITOR_NOW) === costs(matte, VISITOR_NOW) && costs(sentPainted, VISITOR_NOW) === costs(painted, VISITOR_NOW) && costs(rules.forVisitor(noMsrp), VISITOR_NOW) === costs(noMsrp, VISITOR_NOW) && costs(rules.forVisitor(aBook), VISITOR_NOW) === costs(aBook, VISITOR_NOW))
check('a visitor is shown a thing with one price at that price, and nothing is said of logging in: a book at $40', costs(aBook, VISITOR_NOW) === priced(4000, 0, 'Price', null, false, false))
check('a chair with no MSRP has no price for a visitor: none is shown, and logging in is what shows one', costs(noMsrp, VISITOR_NOW) === priced(null, 0, 'Price', null, true, false))
check('a member is shown the VIP price under the MSRP: $1,000 under $1,200, $1,100 under $1,300, theirs to pay; and a thing with one price at that price, by no other name', costs(matte, memberAt('riley@example.test')) === priced(100000, 120000, 'VIP price', null, false, false) && costs(painted, memberAt('riley@example.test')) === priced(110000, 130000, 'VIP price', null, false, false) && costs(aBook, memberAt('riley@example.test')) === priced(4000, 0, 'Price', null, false, false) && costs(noMsrp, memberAt('riley@example.test')) === priced(100000, 0, 'Price', null, false, false))
check('…which is the MSRP the store’s own pages show over a member’s price, and the price they charge', rules.priceFor(matte, memberAt('riley@example.test'), DOMAINS).over === rules.msrpOver(matte) && rules.priceFor(matte, memberAt('riley@example.test'), DOMAINS).cents === rules.priceCents(matte) && rules.priceFor(matte, VISITOR_NOW, DOMAINS).cents === rules.priceCents(sentMatte))
check('someone Shrug has listed by name, at a domain that is not listed, pays what any member does', costs(matte, memberAt('lee@example.test', ['LP'])) === costs(matte, memberAt('riley@example.test')) && costs(aBook, memberAt('lee@example.test', ['Founder'])) === costs(aBook, memberAt('riley@example.test')))
check('an address given and not proved, at a domain that is not listed, is shown what a visitor is: the MSRP, and that someone logged in pays less', costs(matte, givenAt('sam@example.test')) === costs(matte, VISITOR_NOW) && costs(aBook, givenAt('sam@example.test')) === costs(aBook, VISITOR_NOW) && costs(noMsrp, givenAt('sam@example.test')) === costs(noMsrp, VISITOR_NOW) && costs(matte, givenAt('sam@mail.ramp.com')) === costs(matte, VISITOR_NOW) && costs(matte, givenAt('not an address')) === costs(matte, VISITOR_NOW))
check('an address given and not proved, at a listed domain with no share of its own, is shown the price that domain brings, named for it: the member’s price, $1,000, under the MSRP, $1,200, as “Price for ramp.com”', costs(matte, givenAt('sam@ramp.com')) === priced(100000, 120000, 'Price for ramp.com', 'ramp.com', true, false) && costs(painted, givenAt(' Sam@RAMP.com ')) === priced(110000, 130000, 'Price for ramp.com', 'ramp.com', true, false))
check('…and it is not theirs to pay until they log in: a domain typed is not a domain owned. What they can pay as they are is what a visitor is sent, the MSRP', rules.priceFor(matte, givenAt('sam@ramp.com'), DOMAINS).logIn === true && rules.priceCents(rules.forVisitor(matte)) === 120000 && rules.priceFor(matte, givenAt('sam@ramp.com'), DOMAINS).over === rules.priceCents(rules.forVisitor(matte)))
check('where that domain brings nothing on a thing (a book with one price for everyone), the address is shown the price anyone is, to pay as they are', costs(aBook, givenAt('sam@ramp.com')) === priced(4000, 0, 'Price', null, false, false))
check('a chair with no MSRP is shown to an address at a listed domain at the price its domain brings, with nothing over it (a visitor is told no price of it), to be paid once they log in', costs(noMsrp, givenAt('sam@ramp.com')) === priced(100000, 0, 'Price for ramp.com', 'ramp.com', true, false))
check('logged in and on the list, at that domain, the same price is theirs to pay, by the same name: $1,000 under $1,200, “Price for ramp.com”; and a thing with one price is at that price', costs(matte, memberAt('sam@ramp.com', ['Investor'])) === priced(100000, 120000, 'Price for ramp.com', 'ramp.com', false, false) && costs(aBook, memberAt('sam@ramp.com', ['Investor'])) === priced(4000, 0, 'Price', null, false, false))
check('an account at a listed domain that is not on the list (made by paying as a visitor, its address never proved) pays what any member does, by no domain’s name', costs(matte, memberAt('sam@ramp.com', [])) === priced(100000, 120000, 'VIP price', null, false, false) && rules.listingOfViewer(memberAt('sam@ramp.com', []), DOMAINS) === null && rules.listingOfViewer(memberAt('sam@ramp.com', ['Investor']), DOMAINS)?.domain === 'ramp.com' && rules.listingOfViewer(VISITOR_NOW, DOMAINS) === null)
check('a listed domain with a share of its own takes it off the member’s price: 10% off $1,000 is $900, under the MSRP; shown to an address given, to be paid once logged in', costs(matte, givenAt('ada@brex.com')) === priced(90000, 120000, 'Price for brex.com', 'brex.com', true, false) && costs(painted, givenAt('ada@brex.com')) === priced(99000, 130000, 'Price for brex.com', 'brex.com', true, false))
check('…and off a thing with one price, whose one price is then what is over it: a $40 book at $36', costs(aBook, givenAt('ada@brex.com')) === priced(3600, 4000, 'Price for brex.com', 'brex.com', true, false) && costs(aBook, memberAt('ada@brex.com', ['Founder'])) === priced(3600, 4000, 'Price for brex.com', 'brex.com', false, false))
check('logged in and on the list at that domain, it is theirs to pay: $900 under $1,200; and the thing at that price is the member’s with the share off, by the sums a code’s share is taken by', costs(matte, memberAt('ada@brex.com', ['Founder'])) === priced(90000, 120000, 'Price for brex.com', 'brex.com', false, false) && rules.priceCents(rules.forDomain(matte, { percent: 10 })) === 90000 && rules.forDomain(matte, { percent: 10 }).floor === 500 && JSON.stringify(rules.forDomain(matte, { percent: 10 })) === JSON.stringify(rules.discounted(matte, { kind: 'code', code: '', percent: 10 })))
check('no share, or none worth the name, leaves the thing as it was; and a share takes no more than the whole price', rules.forDomain(matte, { percent: 0 }) === matte && rules.forDomain(matte, null) === matte && rules.forDomain(matte, undefined) === matte && rules.priceCents(rules.forDomain(matte, rules.listingFor('x@all.test', [{ domain: 'all.test', percent: 250 }]))) === 0 && rules.listingFor('x@none.test', [{ domain: 'none.test', percent: -5 }]).percent === 0 && rules.listingFor('x@none.test', [{ domain: 'none.test', percent: '10' }]).percent === 0)
check('what a domain brings an address is said as its name, its Role and its share: ramp.com, Investor, none; brex.com, Founder, 10; and nothing for an address at no listed domain', JSON.stringify(rules.listingFor('Sam@Ramp.com', DOMAINS)) === '{"domain":"ramp.com","role":"Investor","percent":0}' && JSON.stringify(rules.listingFor('ada@brex.com', DOMAINS)) === '{"domain":"brex.com","role":"Founder","percent":10}' && rules.listingFor('sam@example.test', DOMAINS) === null && rules.listingFor('sam@ramp.com', []) === null)
check('with no domains listed at all, an address given is a visitor and a member a member', costs(matte, givenAt('sam@ramp.com'), []) === costs(matte, VISITOR_NOW) && costs(matte, memberAt('sam@ramp.com', ['Investor']), []) === priced(100000, 120000, 'VIP price', null, false, false) && JSON.stringify(rules.priceFor(matte, memberAt('sam@ramp.com', ['Investor']))) === priced(100000, 120000, 'VIP price', null, false, false))
check('nothing is priced that is not bought here: a book sold elsewhere, a request, a reservation with no price, a document. A pre-order with a price is', [thing({ kind: 'Book', link: 'https://www.amazon.com/dp/0804139296', by: 'Peter Thiel' }), thing({ kind: 'Chair', status: 'On request', points: 15000 }), thing({ kind: 'Book', status: 'Pre-order' }), thing({ kind: 'Document', points: 20, group: 'Library' })].every((one) => [VISITOR_NOW, givenAt('sam@ramp.com'), givenAt('ada@brex.com'), memberAt('ada@brex.com', ['Founder'])].every((viewer) => costs(one, viewer) === priced(null, 0, 'Price', null, false, false))) && costs(thing({ kind: 'Book', status: 'Pre-order', points: 450 }), VISITOR_NOW) === priced(4500, 0, 'Price', null, false, false))
check('the demo’s sample domains have no share of their own: at each, the price for the domain is the member’s price', sample.SAMPLE_DOMAINS.every((listed) => listed.percent === undefined && costs(matte, givenAt(`you@${listed.domain}`), sample.SAMPLE_DOMAINS) === priced(100000, 120000, `Price for ${listed.domain}`, listed.domain, true, false) && rules.priceFor(matte, memberAt(`you@${listed.domain}`, ['Investor']), sample.SAMPLE_DOMAINS).cents === rules.priceCents(matte)))

// The floor, at these prices: points take no chair under $500
const rich ={ id: 'recRich', name: 'Rich Example', first: 'Rich', roles: ['Investor'], funds: [], tier: 'gold', points: 20000 }
const newcomerWith = { ...rich, roles: [], tier: 'standard', points: 200 }
check('points take Matte Leather down to $500 and no further: 5,000 of them, leaving $500 and the $70 postage', rules.mostPoints(rich, matte) === 5000 && rules.dueCents(matte, 5000) === 57000 && rules.floorCents(matte) === 50000, `${rules.mostPoints(rich, matte)} ${rules.dueCents(matte, 5000)}`)
check('and every other chair to the same $500: 6,000 points of its $1,100', rules.mostPoints(rich, painted) === 6000 && rules.dueCents(painted, 6000) === 57000, `${rules.mostPoints(rich, painted)} ${rules.dueCents(painted, 6000)}`)
check('someone new, with their 200 points, pays $1,050 for Matte Leather posted, and $1,150 for another', rules.fitPoints(newcomerWith, matte, 99999) === 200 && rules.dueCents(matte, 200) === 105000 && rules.dueCents(painted, rules.fitPoints(newcomerWith, painted, 99999)) === 115000)
check('an order that would take a chair under its floor is refused, by the points; one at the floor is not', rules.refusalOf(rich, matte, [], { points: 5010 }) === 'points' && rules.refusalOf(rich, matte, [], { points: 10000 }) === 'points' && rules.refusalOf(rich, matte, [], { points: 5000 }) === null && rules.refusalOf(rich, painted, [], { points: 6010 }) === 'points' && rules.refusalOf(rich, painted, [], { points: 6000 }) === null)
// A code, on something with a floor: it is priced at what is left, and its floor is no more than that
const tenOff = { kind: 'code', code: 'VIP10', percent: 10 }
const coded = rules.discounted(matte, tenOff)
check('a code takes its share off a chair’s price and leaves its floor where it was: 10% off $1,000 is $900, and points still stop at $500', rules.priceCents(coded) === 90000 && rules.offByCode(matte, tenOff) === 10000 && coded.floor === 500 && rules.mostPoints(rich, coded) === 4000 && rules.dueCents(coded, 4000) === 57000, JSON.stringify(coded))
const deep = rules.discounted(matte, { kind: 'code', code: 'HALF', percent: 60 })
check('a code that leaves less than the floor brings the floor down with it: at $400 the floor is $400, so no points go towards it and nothing less is paid', rules.priceCents(deep) === 40000 && deep.floor === 400 && rules.floorCents(deep) === 40000 && rules.mostPoints(rich, deep) === 0 && rules.dueCents(deep, 0) === 47000, JSON.stringify(deep))
check('a code on what a visitor is sent comes off the MSRP, and it has no floor to keep: 10% off $1,200 is $1,080', rules.priceCents(rules.discounted(sentMatte, tenOff)) === 108000 && rules.discounted(sentMatte, tenOff).floor === null)
// (Dom, 2 Dec: "We will add the emails & codes in Airtable": an email address works as a code does)
const sentBy = { kind: 'referral', email: 'ada@example.test', percent: 10 }
check('a referral email takes its share off as a code does, by the same sums: 10% off $1,000 is $900, with the floor where it was and the points worked out against what is left', JSON.stringify(rules.discounted(matte, sentBy)) === JSON.stringify(coded) && rules.offByCode(matte, sentBy) === 10000 && rules.mostPoints(rich, rules.discounted(matte, sentBy)) === 4000 && rules.dueCents(rules.discounted(matte, sentBy), 4000) === 57000, JSON.stringify(rules.discounted(matte, sentBy)))
check('one that takes nothing off, and nothing entered at all, each leave it as it was; and nothing takes more than the whole price', rules.discounted(matte, { kind: 'referral', email: 'ada@example.test', percent: 0 }) === matte && rules.discounted(matte, { kind: 'referral', email: 'ada@example.test' }) === matte && rules.discounted(matte, { kind: 'code', code: 'NONE', percent: 0 }) === matte && rules.discounted(matte, null) === matte && rules.offByCode(matte, null) === 0 && rules.priceCents(rules.discounted(matte, { kind: 'code', code: 'ALL', percent: 250 })) === 0)
// What was entered, read against the codes there are (the demo's are samples, the server's are Airtable's: the reading is this one)
const KEPT = [{ code: 'VIP10', percent: 10 }, { code: ' Friend@Example.com ', percent: 12.5 }, { code: 'ZERO', percent: 0 }, { code: 'zero@example.com', percent: 0 }, { code: 'WHOLE', percent: 400 }]
const readAs = (typed, own) => JSON.stringify(rules.promoOf(typed, KEPT, own))
check('a code is read whatever its capitals and the spaces round it, and is said back in capitals with what it takes off', readAs(' vip10 ') === '{"kind":"code","code":"VIP10","percent":10}' && readAs('Vip10') === readAs('VIP10'), readAs(' vip10 '))
check('an email address that is one of the codes is read the same way, and is said back in small letters with what it takes off', readAs('FRIEND@example.com') === '{"kind":"referral","email":"friend@example.com","percent":12.5}' && readAs(' friend@example.com') === readAs('FRIEND@example.com'), readAs('FRIEND@example.com'))
check('a code that is not one of them is refused, and so is an address that is not: neither is kept, and neither takes anything off', readAs('NOPE') === '{"error":"promo"}' && readAs('stranger@example.com') === '{"error":"promo"}' && readAs('friend@example.co') === '{"error":"promo"}' && readAs('VIP1') === '{"error":"promo"}' && readAs('not a code!') === '{"error":"promo"}')
check('one that takes nothing off is as if it were not there, code or address; and one that says more than the whole takes the whole', readAs('ZERO') === '{"error":"promo"}' && readAs('zero@example.com') === '{"error":"promo"}' && readAs('WHOLE') === '{"kind":"code","code":"WHOLE","percent":100}')
check('nobody’s own address is their code, whether or not it is one of them', readAs('friend@example.com', ' Friend@Example.com ') === '{"error":"own"}' && readAs('me@example.com', 'me@example.com') === '{"error":"own"}' && readAs('VIP10', 'me@example.com') === readAs('VIP10'))
check('nothing entered is nothing: no code, and no refusal', rules.promoOf('', KEPT) === null && rules.promoOf('   ', KEPT) === null && rules.promoOf(undefined, KEPT) === null && rules.promoOf(null, KEPT) === null)
check('what goes with an order is the code or the address as it was read, and a row of the codes is found by it as it stands', rules.promoKey(rules.promoOf('vip10', KEPT)) === 'VIP10' && rules.promoKey(rules.promoOf('Friend@Example.com', KEPT)) === 'friend@example.com' && rules.codeListed('friend@example.com', KEPT)?.code === ' Friend@Example.com ' && rules.codeListed('nope', KEPT) === undefined)
check('a code comes off what is bought and has a price: not off a request, a reservation, something free or a document unlocked with points', rules.takesPromo(matte) && rules.takesPromo(aBook) && !rules.takesPromo(thing({ kind: 'Chair', status: 'On request', points: 15000 })) && !rules.takesPromo(thing({ kind: 'Book', status: 'Pre-order' })) && rules.takesPromo(thing({ kind: 'Book', status: 'Pre-order', points: 450 })) && !rules.takesPromo(thing({ kind: 'Other', points: 0 })) && !rules.takesPromo(thing({ kind: 'Document', points: 20 })))

// ---- The two ways an art piece is sold (Dom, 1 Dec, evening: the framed one is "Museum". It was "Framed Wood" for
// a day and "Framed" before that: a row still named either way is that one too, and is said as Museum)
const piece = (name) => thing({ id: `rec ${name}`, name, kind: 'Art', points: 1500, needsAddress: true })
const waysSold = [piece('America Must Win, Acrylic'), piece('America Must Win, Museum'), piece('Outatime'), piece('Outatime, Framed'), piece('Tesla Flying, Acrylic'), piece('Tesla Flying, Framed Wood')]
check('the two ways are Acrylic and Museum', rules.FINISHES.join(' | ') === 'Acrylic | Museum')
check('a piece named "…, Museum" is the framed one, and so is one still named "…, Framed Wood" or "…, Framed": each is said as Museum; "…, Acrylic", or no way after its name, is the one on acrylic', waysSold.map((p) => rules.finishOf(p)).join(' | ') === 'Acrylic | Museum | Acrylic | Museum | Acrylic | Museum', waysSold.map((p) => rules.finishOf(p)).join(' | '))
check('capitals and spaces after the comma do not matter, and nothing that is not art has a way', rules.finishOf(piece('Outatime,  framed   wood ')) === 'Museum' && rules.finishOf(piece('Outatime, FRAMED')) === 'Museum' && rules.finishOf(piece('Outatime,  MUSEUM ')) === 'Museum' && rules.finishOf(aBook) === null && rules.finishOf(thing({ name: 'Workspace, Museum', kind: 'Chair' })) === null)
check('a piece goes by its own name whichever way it is made, and only a way after a comma is taken off it', waysSold.map((p) => rules.pieceOf(p)).join(' | ') === 'America Must Win | America Must Win | Outatime | Outatime | Tesla Flying | Tesla Flying' && rules.pieceOf(piece('Norwegian Wood')) === 'Norwegian Wood' && rules.finishOf(piece('Norwegian Wood')) === 'Acrylic' && rules.pieceOf(piece('Framed')) === 'Framed' && rules.pieceOf(piece('Night at the Museum')) === 'Night at the Museum' && rules.pieceOf(piece('Museum')) === 'Museum', waysSold.map((p) => rules.pieceOf(p)).join(' | '))
check('the two are one piece: its page has both, on acrylic first, and a shelf shows it once, under any name of the framed one', rules.waysOf(waysSold, waysSold[1]).map((p) => p.name).join(' | ') === 'America Must Win, Acrylic | America Must Win, Museum' && rules.waysOf(waysSold, waysSold[2]).map((p) => p.name).join(' | ') === 'Outatime | Outatime, Framed' && rules.waysOf(waysSold, waysSold[5]).map((p) => p.name).join(' | ') === 'Tesla Flying, Acrylic | Tesla Flying, Framed Wood' && rules.pieces(waysSold).map((p) => p.name).join(' | ') === 'America Must Win, Acrylic | Outatime | Tesla Flying, Acrylic', rules.pieces(waysSold).map((p) => p.name).join(' | '))

// ---- The slider on a piece's page (shared/slide.ts: Dom, 1 Dec, evening, "0-$500 is the rough scale so you hit the
// $150 early-ish… You hit the middle for acrylic, and the end at museum… VIP | Acrylic | Museum")
{
  const slide = await built('../shared/slide.ts', 'slide')
  const near = (a, b) => Math.abs(a - b) < 1e-9
  const places = slide.placesOf([15000, 34000])
  check('the track is a scale of money from $0 to $500: VIP stands at its left end, a piece on acrylic at $150 stands 30% along, and Museum at its far end', slide.SCALE_DOLLARS === 500 && places.length === 3 && places[0] === 0 && near(places[1], 0.3) && places[2] === 1, JSON.stringify(places))
  // (it is $340: Dom, 1 Dec, "Museum costs $340". It was $220 until then)
  check('Museum stands at the end whatever it costs: at $340, as it is, at $220, at $500, or at more than the scale has', [34000, 22000, 50000, 80000, 100].every((cents) => slide.placesOf([15000, cents])[2] === 1) && near(slide.placesOf([15000, 34000])[1], 0.3))
  check('a way stands where its price falls, but never on the stop before it or on the end: one at $5, or at $495, is kept clear of both', slide.placesOf([500, 22000])[1] === slide.APART && near(slide.placesOf([49500, 50000])[1], 1 - slide.APART) && slide.placesOf([0, 0]).every((place, n) => place === [0, 0.5, 1][n]), JSON.stringify([slide.placesOf([500, 22000]), slide.placesOf([49500, 50000]), slide.placesOf([0, 0])]))
  check('a piece sold one way has two stops, VIP and that way at the end; one sold three ways has four, in their order', slide.placesOf([15000]).join() === '0,1' && slide.placesOf([10000, 20000, 30000]).map((place) => +place.toFixed(3)).join() === '0,0.2,0.4,1')
  check('the thumb is caught by a stop it is near, and is clear of it a little further off: by the nearer of two, and by none between them', slide.caughtBy(0.3, places, 0.04) === 1 && slide.caughtBy(0.33, places, 0.04) === 1 && slide.caughtBy(0.27, places, 0.04) === 1 && slide.caughtBy(0.35, places, 0.04) === -1 && slide.caughtBy(0.02, places, 0.04) === 0 && slide.caughtBy(0.99, places, 0.04) === 2 && slide.caughtBy(0.6, places, 0.04) === -1)
  check('let go between two stops it settles on the nearer: under halfway from VIP to Acrylic it goes back to VIP, past it on to Acrylic; and between Acrylic and Museum the same', slide.nearestTo(0.1, places) === 0 && slide.nearestTo(0.14, places) === 0 && slide.nearestTo(0.16, places) === 1 && slide.nearestTo(0.5, places) === 1 && slide.nearestTo(0.64, places) === 1 && slide.nearestTo(0.66, places) === 2 && slide.nearestTo(1, places) === 2 && slide.nearestTo(0, places) === 0)
  const cross = (at) => { const c = slide.crossed(at, places); return `${c.from}>${c.to}@${+c.t.toFixed(3)}` }
  check('the picture crosses from one stop’s to the next’s as far as the thumb has travelled between them: none of the way at a stop, half way at the middle of the two, all of it at the last', cross(0) === '0>1@0' && cross(0.15) === '0>1@0.5' && cross(0.3) === '1>2@0' && cross(0.65) === '1>2@0.5' && cross(0.825) === '1>2@0.75' && cross(1) === '1>2@1', [0, 0.15, 0.3, 0.65, 0.825, 1].map(cross).join(' | '))
}

// ---- A book that is somebody else's (Dom, 1 Dec: "they should have a 'Purchase on Amazon' button that takes
// them to the Amazon link for the product"): shown, and not the store's to sell
const theirs = thing({ id: 'loved-zero-to-one', name: 'Zero to One', kind: 'Book', by: 'Peter Thiel with Blake Masters', link: 'https://www.amazon.com/s?k=Zero%20to%20One%20Peter%20Thiel%20with%20Blake%20Masters&i=stripbooks' })
check('a book with a link elsewhere is shown to everyone, a visitor included, and can be ordered by nobody: asked for, it is refused as a thing that is not there', rules.mayHave(rules.VISITOR, theirs) && rules.mayHave(rich, theirs) && rules.refusalOf(rich, theirs, [], {}) === 'hidden' && rules.refusalOf(rich, theirs, [], { points: 0, shipTo: 'Rich Example\n1 Example Street' }) === 'hidden' && rules.refusalOf(newcomerWith, theirs, [], {}) === 'hidden')
check('it is the link that refuses it: the same book with none, and a price, can be ordered', rules.refusalOf(rich, { ...theirs, link: null, points: 400, needsAddress: true }, [], { points: 400, shipTo: 'Rich Example\n1 Example Street' }) === null && rules.refusalOf(rich, { ...theirs, link: '', points: 400 }, [], { points: 400 }) === null)
check('a visitor is sent it as it is, with who it is by and where it is bought, and no price', rules.forVisitor(theirs) === theirs && theirs.points === null && rules.priceCents(theirs) === 0 && rules.msrpOver(theirs) === 0)

// ---- Codes and referral emails at checkout, on the server (Dom, 1 Dec: "Enter code or referral email"; 2 Dec:
// "We will add the emails & codes in Airtable"). What can be entered is a row of Codes, a code of Shrug's or an
// email address that works as one; either takes its Percent off, by the rule held above. The rows are at the
// head of this file
const readsOf = async (table, doing) => { const before = reads[table] ?? 0; await doing(); return (reads[table] ?? 0) - before }
const refused = async (who, name, body) => { const got = await call(who, name, 'POST', body); return `${got.status} ${got.body.error}` }
const paidUp = (payment, cents, more = {}) => Object.assign(intents.get(payment), { status: 'succeeded', amount_received: cents, ...more })
const rowOfOrder = (order) => tables[T.orders].find((o) => o.fields[F.order.reference] === order.reference)
/** The emails that tell someone their address was entered at a checkout. */
const referrals = (to) => mail.filter((m) => m.to[0].toLowerCase() === to && m.subject === 'Someone you sent ordered at Shrug.VIP')
const cody = rec(T.members, { [M.name]: 'Cody Example', [M.email]: 'cody@example.test', [M.role]: ['Investor'], [M.points]: 6000, [M.shipTo]: 'Cody Example\n8 Example Row\nChicago, IL 60601' })
const rita = rec(T.members, { [M.name]: 'Rita Example', [M.email]: 'rita@example.test', [M.role]: ['Founder'], [M.points]: 50 })
await signIn('cody', 'cody@example.test')
await signIn('rita', 'rita@example.test')
// A book at $50, $5 to post; and one at $50 that is posted for nothing, which points can cover whole
const postedAt50 = rec(T.products, { [P.name]: 'Coded Book', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 500, [P.postage]: 5, [P.needsAddress]: true, [P.place]: 20 })
const pointedAt50 = rec(T.products, { [P.name]: 'Pointed Book', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 500, [P.needsAddress]: true, [P.place]: 21 })
{
  check('the store says it takes a code or a referral email at checkout, to a visitor and to a member alike: that is what puts the field there', (await call('nobody', 'store', 'GET')).body.promos === true && (await call('cody', 'store', 'GET')).body.promos === true)
  // What was entered, read (api/promo.ts)
  const aCode = await call('cody', 'promo', 'POST', { promo: ' vip10 ' })
  check('a code of Shrug’s, in any capitals, is read from Codes: what it is, and what it takes off', aCode.status === 200 && JSON.stringify(aCode.body) === '{"ok":true,"promo":{"kind":"code","code":"VIP10","percent":10}}', JSON.stringify(aCode.body))
  const anAddress = await call('cody', 'promo', 'POST', { promo: 'RITA@example.test' })
  check('an email address that is a row of Codes works as a code does: whose it is, and what it takes off', anAddress.status === 200 && JSON.stringify(anAddress.body) === '{"ok":true,"promo":{"kind":"referral","email":"rita@example.test","percent":10}}', JSON.stringify(anAddress.body))
  check('a visitor may enter either', (await call('nobody', 'promo', 'POST', { promo: 'VIP10' })).body.promo?.percent === 10 && (await call('nobody', 'promo', 'POST', { promo: 'nobody@example.test' })).body.promo?.percent === 15)
  check('a code that is not in Codes is refused; and so is an address that is not: an email is no longer taken for being one', (await refused('cody', 'promo', { promo: 'NOPE' })) === '400 promo' && (await refused('cody', 'promo', { promo: 'stranger@example.test' })) === '400 promo' && (await refused('nobody', 'promo', { promo: 'lee@example.test' })) === '400 promo')
  check('a row that is not ticked Active, takes nothing off, or has no Percent off is as if it were not there, code or address', (await refused('cody', 'promo', { promo: 'OLD20' })) === '400 promo' && (await refused('cody', 'promo', { promo: 'NOTHING' })) === '400 promo' && (await refused('cody', 'promo', { promo: 'BLANK' })) === '400 promo' && (await refused('cody', 'promo', { promo: 'off@example.test' })) === '400 promo')
  check('nothing entered, and what is neither a code nor an address, is refused the same way', (await refused('cody', 'promo', { promo: '' })) === '400 promo' && (await refused('cody', 'promo', {})) === '400 promo' && (await refused('cody', 'promo', { promo: 'not a code!' })) === '400 promo' && (await refused('cody', 'promo', { promo: { kind: 'code', code: 'VIP10', percent: 90 } })) === '400 promo')
  check('nobody’s own address is their code: Rita cannot enter hers, which is one, nor Cody his, which is not', (await refused('rita', 'promo', { promo: 'Rita@Example.test' })) === '400 own' && (await refused('cody', 'promo', { promo: ' CODY@example.test ' })) === '400 own')
  vip10.fields[C.percent] = 25
  const changed = (await call('cody', 'promo', 'POST', { promo: 'VIP10' })).body.promo?.percent
  vip10.fields[C.active] = false
  const switchedOff = await refused('cody', 'promo', { promo: 'VIP10' })
  Object.assign(vip10.fields, { [C.percent]: 10, [C.active]: true })
  check('Codes is read afresh each time: a percent Shrug changes is the percent at once, and a code switched off is gone at once', changed === 25 && switchedOff === '400 promo' && (await call('cody', 'promo', 'POST', { promo: 'VIP10' })).body.promo?.percent === 10, `${changed} ${switchedOff}`)

  // A payment with a code (api/pay.ts)
  const codedPay = await call('cody', 'pay', 'POST', { product: postedAt50.id, points: 0, promo: 'vip10', percent: 90, cents: 1 })
  const codedIntent = intents.get(codedPay.body.payment)
  check('a payment with a code is for the price the code leaves: 10% off $50 is $45, and the $5 postage. What was entered is written on the payment', codedPay.body.ok && codedPay.body.cents === 5000 && codedIntent.amount === 5000 && codedIntent.metadata.promo === 'VIP10', JSON.stringify(codedPay.body))
  check('the percent is never the page’s: one sent beside the code is not read, and a code sent as the page’s own reading of it, with a percent of its choosing, takes nothing off', (await call('cody', 'pay', 'POST', { product: postedAt50.id, points: 0, promo: { kind: 'code', code: 'VIP10', percent: 90 } })).body.cents === 5500 && (await call('cody', 'order', 'POST', { product: pointedAt50.id, points: 50, promo: { kind: 'code', code: 'VIP10', percent: 90 } })).body.error === 'pay')
  const plainPay = await call('cody', 'pay', 'POST', { product: postedAt50.id, points: 0 })
  check('and with no code the payment says nothing of one', plainPay.body.cents === 5500 && !('promo' in intents.get(plainPay.body.payment).metadata), JSON.stringify(intents.get(plainPay.body.payment).metadata))
  check('points are worked out against the price the code leaves: no more than it will take, and all of it leaves the postage', (await refused('cody', 'pay', { product: postedAt50.id, points: 500, promo: 'VIP10' })) === '400 points' && (await call('cody', 'pay', 'POST', { product: postedAt50.id, points: 450, promo: 'VIP10' })).body.cents === 500)
  check('and its floor is its floor still: the chair at $900 takes 4,500 points and no more, which leaves its $450 and the $70 postage', (await refused('cody', 'pay', { product: chair.id, option: 'Black', points: 5500, promo: 'VIP10' })) === '400 points' && (await call('cody', 'pay', 'POST', { product: chair.id, option: 'Black', points: 4500, promo: 'VIP10' })).body.cents === 52000 && (await call('cody', 'pay', 'POST', { product: chair.id, option: 'Black', points: 0, promo: 'VIP10' })).body.cents === 97000)
  paidUp(codedPay.body.payment, 5000)
  const codedPaid = await call('cody', 'order', 'POST', { payment: codedPay.body.payment })
  check('paid, it is an order that stands at that price, and it keeps the code as it stands in Codes: Orders → Code, and no Referred by', codedPaid.body.ok && codedPaid.body.order.status === 'Paid' && codedPaid.body.order.paid === 50 && codedPaid.body.order.promo === 'Code VIP10, 10% off' && rowOfOrder(codedPaid.body.order).fields[F.order.code] === 'VIP10' && !rowOfOrder(codedPaid.body.order).fields[F.order.referredBy], JSON.stringify(codedPaid.body))
  check('its receipt says the code and what it took off, in the row the page’s receipt has', receipts(codedPaid.body.order).length === 1 && receipt(codedPaid.body.order).text.includes('Paid: $50\nCode: VIP10, 10% off\n'), receipt(codedPaid.body.order).text)

  // Bought with points alone (api/order.ts)
  check('with no code, 450 points leave $5 of a $50 book to pay: not an order', (await refused('cody', 'order', { product: pointedAt50.id, points: 450 })) === '400 pay')
  check('with the code it is a $45 book: 500 points are more than it takes', (await refused('cody', 'order', { product: pointedAt50.id, points: 500, promo: 'VIP10' })) === '400 points')
  const pointedOrder = await call('cody', 'order', 'POST', { product: pointedAt50.id, points: 450, promo: 'Vip10' })
  check('and 450 cover it: an order, with the points taken and the code kept', pointedOrder.body.ok && pointedOrder.body.order.status === 'Points' && pointedOrder.body.order.points === 450 && pointedOrder.body.order.promo === 'Code VIP10, 10% off' && pointedOrder.body.points === 5550 && cody.fields[M.points] === 5550 && rowOfOrder(pointedOrder.body.order).fields[F.order.code] === 'VIP10', JSON.stringify(pointedOrder.body))
  const untaken = { orders: tables[T.orders].length, intents: intents.size, points: cody.fields[M.points], mail: mail.length }
  check('an order or a payment with a code that is not one, a row switched off, or an address that is not in Codes is refused, and nothing is taken or begun', (await refused('cody', 'order', { product: pointedAt50.id, points: 450, promo: 'NOPE' })) === '400 promo' && (await refused('cody', 'order', { product: pointedAt50.id, points: 400, promo: 'OLD20' })) === '400 promo' && (await refused('cody', 'order', { product: pointedAt50.id, points: 450, promo: 'stranger@example.test' })) === '400 promo' && (await refused('cody', 'pay', { product: postedAt50.id, points: 0, promo: 'NOPE' })) === '400 promo' && (await refused('cody', 'pay', { product: postedAt50.id, points: 0, promo: 'off@example.test' })) === '400 promo' && (await refused('nobody', 'pay', { product: postedAt50.id, email: 'vic@example.test', shipTo: home2, promo: 'stranger@example.test' })) === '400 promo' && tables[T.orders].length === untaken.orders && intents.size === untaken.intents && cody.fields[M.points] === untaken.points && mail.length === untaken.mail)
  check('nor with their own address: a member’s, or the one a visitor gives for their receipt', (await refused('cody', 'order', { product: pointedAt50.id, points: 450, promo: 'cody@example.test' })) === '400 own' && (await refused('rita', 'pay', { product: postedAt50.id, points: 0, promo: 'rita@example.test' })) === '400 own' && (await refused('nobody', 'pay', { product: postedAt50.id, email: 'Rita@Example.test', shipTo: home2, promo: 'rita@example.test' })) === '400 own' && tables[T.orders].length === untaken.orders && intents.size === untaken.intents)

  // An email address as the code, and the email it sends (Dom, 1 Dec: "When someone uses your email address code to get $$ off")
  const sentPay = await call('cody', 'pay', 'POST', { product: postedAt50.id, points: 0, promo: 'RITA@example.test' })
  check('an email address in Codes takes its Percent off as a code does: $45 and the postage', sentPay.body.ok && sentPay.body.cents === 5000 && intents.get(sentPay.body.payment).metadata.promo === 'rita@example.test', JSON.stringify(sentPay.body))
  check('whoever’s address it is hears nothing until an order stands', referrals('rita@example.test').length === 0)
  paidUp(sentPay.body.payment, 5000)
  const sentPaid = await call('cody', 'order', 'POST', { payment: sentPay.body.payment })
  await settledBy(sentPay.body.payment)
  const sentTwice = await call('cody', 'order', 'POST', { payment: sentPay.body.payment })
  const sentRow = rowOfOrder(sentPaid.body.order)
  check('the order keeps the address as it stands in Codes, and whose it is: Orders → Code and Referred by', sentPaid.body.order.status === 'Paid' && sentPaid.body.order.promo === 'Referred by rita@example.test, 10% off' && sentRow.fields[F.order.code] === 'Rita@Example.test' && sentRow.fields[F.order.referredBy] === 'rita@example.test', JSON.stringify(sentRow.fields))
  check('its receipt says who referred them and what that took off, as it says a code', receipt(sentPaid.body.order).text.includes('Paid: $50\nReferred by: rita@example.test, 10% off\n'), receipt(sentPaid.body.order).text)
  const told = referrals('rita@example.test')
  check('whoever’s address it was is emailed that it was used, once, however often the page and Stripe say the payment arrived', told.length === 1 && tables[T.orders].filter((o) => o.fields[F.order.payment] === sentPay.body.payment).length === 1 && receipts(sentPaid.body.order).length === 1 && sentTwice.body.order.reference === sentPaid.body.order.reference && sentTwice.body.order.promo === 'Referred by rita@example.test, 10% off', String(told.length))
  check('it goes to their own address, under the order’s own name, with the way to stop such emails; and says nothing of who ordered or what', told[0]?.to[0] === 'rita@example.test' && told[0].key === `referral-${sentRow.id}` && !!told[0].headers?.['List-Unsubscribe'] && told[0].text.includes('At checkout they entered your email address as the person who sent them.') && !told[0].text.replace(/https?:\/\/\S+/g, '').match(/cody|Cody|Coded Book|SV-|\$|@/), told[0]?.text)
  const hookFirst = await call('cody', 'pay', 'POST', { product: postedAt50.id, points: 0, promo: 'rita@example.test' })
  paidUp(hookFirst.body.payment, 5000)
  await settledBy(hookFirst.body.payment)
  const hookThenPage = await call('cody', 'order', 'POST', { payment: hookFirst.body.payment })
  check('where Stripe’s word comes first it is the same: one order, one email to them, and the page is told what the address took off', referrals('rita@example.test').length === 2 && tables[T.orders].filter((o) => o.fields[F.order.payment] === hookFirst.body.payment).length === 1 && hookThenPage.body.order.status === 'Paid' && hookThenPage.body.order.promo === 'Referred by rita@example.test, 10% off', JSON.stringify(hookThenPage.body.order))
  const sentForPoints = await call('cody', 'order', 'POST', { product: pointedAt50.id, points: 450, promo: 'rita@example.test' })
  check('and an order that points cover whole tells them too', sentForPoints.body.ok && sentForPoints.body.order.promo === 'Referred by rita@example.test, 10% off' && rowOfOrder(sentForPoints.body.order).fields[F.order.referredBy] === 'rita@example.test' && referrals('rita@example.test').length === 3)
  const toNobody = await call('cody', 'order', 'POST', { product: pointedAt50.id, points: 425, promo: 'Nobody@Example.test' })
  check('an address in Codes that has no account takes its Percent off (15% here) and is kept with the order, and nothing is ever sent to it', toNobody.body.ok && toNobody.body.order.points === 425 && rowOfOrder(toNobody.body.order).fields[F.order.code] === 'nobody@example.test' && rowOfOrder(toNobody.body.order).fields[F.order.referredBy] === 'nobody@example.test' && mail.filter((m) => m.to[0].toLowerCase() === 'nobody@example.test').length === 0, JSON.stringify(toNobody.body))
  rita.fields[M.noEmails] = true
  const toQuiet = await call('cody', 'order', 'POST', { product: pointedAt50.id, points: 450, promo: 'rita@example.test' })
  rita.fields[M.noEmails] = false
  check('Members → No emails is kept to: the order stands, and they are not told', toQuiet.body.ok && referrals('rita@example.test').length === 3)
  const mailKey = process.env.RESEND_API_KEY
  delete process.env.RESEND_API_KEY
  const offBefore = resend.asked
  const whileOff = await call('cody', 'order', 'POST', { product: pointedAt50.id, points: 450, promo: 'rita@example.test' })
  process.env.RESEND_API_KEY = mailKey
  check('and while email is off nothing is sent and Resend is not asked: the order stands all the same', whileOff.body.ok && rowOfOrder(whileOff.body.order).fields[F.order.referredBy] === 'rita@example.test' && referrals('rita@example.test').length === 3 && resend.asked === offBefore)

  // A payment that no longer adds up is for Shrug to look at, as any mismatch is
  const stale = await call('cody', 'pay', 'POST', { product: postedAt50.id, points: 0, promo: 'VIP10' })
  vip10.fields[C.percent] = 5
  paidUp(stale.body.payment, 5000)
  const staleOrder = await call('cody', 'order', 'POST', { payment: stale.body.payment })
  vip10.fields[C.percent] = 10
  check('a code that is worth something else by the time the money arrives: the payment is not what the order comes to, so it is marked for Shrug, with the code kept and nothing said of what it took off', staleOrder.body.ok && staleOrder.body.order.status === 'Needs review' && staleOrder.body.order.promo === 'Code VIP10' && rowOfOrder(staleOrder.body.order).fields[F.order.code] === 'VIP10' && rowOfOrder(staleOrder.body.order).fields[F.order.paid] === 50, JSON.stringify(staleOrder.body))
  const gone = await call('cody', 'pay', 'POST', { product: postedAt50.id, points: 0, promo: 'rita@example.test' })
  ritaCode.fields[C.active] = false
  paidUp(gone.body.payment, 5000)
  const goneOrder = await call('cody', 'order', 'POST', { payment: gone.body.payment })
  await settledBy(gone.body.payment)
  ritaCode.fields[C.active] = true
  check('an address switched off in Codes before the money arrives: marked for Shrug, keeping what the payment said was entered, and whoever’s address it is is not told of an order that does not yet stand', goneOrder.body.order.status === 'Needs review' && rowOfOrder(goneOrder.body.order).fields[F.order.code] === 'rita@example.test' && rowOfOrder(goneOrder.body.order).fields[F.order.referredBy] === 'rita@example.test' && referrals('rita@example.test').length === 3 && tables[T.orders].filter((o) => o.fields[F.order.payment] === gone.body.payment).length === 1, JSON.stringify(goneOrder.body))
  const whole = await call('cody', 'pay', 'POST', { product: postedAt50.id, points: 0, promo: 'rita@example.test' })
  paidUp(whole.body.payment, 5500)
  const short = await call('cody', 'pay', 'POST', { product: postedAt50.id, points: 0 })
  paidUp(short.body.payment, 5000)
  const wholeOrder = await call('cody', 'order', 'POST', { payment: whole.body.payment })
  check('and a sum that is not the one the server works out is marked either way: the whole price paid on a payment that says a code, or the reduced price on one that says none', wholeOrder.body.order.status === 'Needs review' && (await call('cody', 'order', 'POST', { payment: short.body.payment })).body.order.status === 'Needs review')
  check('an order marked for Shrug keeps whose address was entered, and they are not told of it: it does not yet stand', rowOfOrder(wholeOrder.body.order).fields[F.order.code] === 'Rita@Example.test' && rowOfOrder(wholeOrder.body.order).fields[F.order.referredBy] === 'rita@example.test' && wholeOrder.body.order.promo === 'Referred by rita@example.test' && referrals('rita@example.test').length === 3)
  check('none of which took a point', cody.fields[M.points] === 5550 - 450 - 425 - 450 - 450, String(cody.fields[M.points]))

  // A visitor, with a code: the payment makes their account, and the order keeps what they entered
  const guestPay = await call('guest', 'pay', 'POST', { product: postedAt50.id, email: 'gus@example.test', name: 'Gus Example', shipTo: 'Gus Example\n2 Example Wharf\nBoston, MA 02110', promo: 'Rita@example.test' })
  check('a visitor’s payment with a referral email is for the reduced price, and says so on the payment', guestPay.body.ok && guestPay.body.cents === 5000 && intents.get(guestPay.body.payment).metadata.promo === 'rita@example.test' && intents.get(guestPay.body.payment).metadata.visitor === '1', JSON.stringify(guestPay.body))
  paidUp(guestPay.body.payment, 5000)
  const guestOrder = await call('guest', 'order', 'POST', { payment: guestPay.body.payment })
  check('paid, it is their account’s order, standing, with whose address it was; and that person is told', guestOrder.body.ok && guestOrder.body.account === 'new' && guestOrder.body.order.status === 'Paid' && guestOrder.body.order.promo === 'Referred by rita@example.test, 10% off' && rowOfOrder(guestOrder.body.order).fields[F.order.referredBy] === 'rita@example.test' && rowOfOrder(guestOrder.body.order).fields[F.order.email] === 'gus@example.test' && referrals('rita@example.test').length === 4, JSON.stringify(guestOrder.body))

  // What a code does not come off
  const askedWith = await call('cody', 'order', 'POST', { product: red.id, promo: 'NOPE' })
  check('a request has no price for a code to come off: whatever was sent with it is not read, and nothing of it is kept', askedWith.body.ok && askedWith.body.order.status === 'Requested' && !('promo' in askedWith.body.order) && !rowOfOrder(askedWith.body.order).fields[F.order.code])
  const paper = rec(T.products, { [P.name]: 'Shrug 6 LP Update', [P.kind]: 'Document', [P.status]: 'Available', [P.visibleTo]: ['Shrug 1 LPs'], [P.listed]: true, [P.points]: 10, [P.file]: [{ url: 'https://files.example.test/u6.pdf', filename: 'Shrug 6.pdf', type: 'application/pdf' }], [P.place]: 22 })
  lp.fields[M.points] = 100
  const unlockedWith = await call('lee', 'order', 'POST', { product: paper.id, points: 10, promo: 'VIP10' })
  check('nor does one come off a document unlocked with points: it costs its 10 points', unlockedWith.body.ok && unlockedWith.body.order.points === 10 && lp.fields[M.points] === 90 && !rowOfOrder(unlockedWith.body.order).fields[F.order.code], JSON.stringify(unlockedWith.body))
  const readBack = (await call('cody', 'store', 'GET')).body.orders
  const backOf = (order) => readBack.find((o) => o.reference === order.reference)
  check('read back later, an order says which code or whose address it was placed with, as its row keeps them; and one placed with neither says nothing', backOf(codedPaid.body.order).promo === 'Code VIP10' && backOf(sentPaid.body.order).promo === 'Referred by rita@example.test' && backOf(toNobody.body.order).promo === 'Referred by nobody@example.test' && !('promo' in backOf(askedWith.body.order)), JSON.stringify(readBack.map((o) => o.promo)))
  check('Codes is read only when something was entered: an order or a payment with no code does not read it, and one with a code reads it once', (await readsOf(T.codes, () => call('cody', 'pay', 'POST', { product: postedAt50.id, points: 0 }))) === 0 && (await readsOf(T.codes, () => call('cody', 'order', 'POST', { product: red.id }))) === 0 && (await readsOf(T.codes, () => call('cody', 'store', 'GET'))) === 0 && (await readsOf(T.codes, () => call('cody', 'pay', 'POST', { product: postedAt50.id, points: 0, promo: 'VIP10' }))) === 1)
}

// ---- Whole domains on Shrug's list, on the server (Dom, 1 Dec: "the ability to whitelist entire email handles").
// The domains are rows of Domains, at the head of this file: an address at one, with no row in Members, signs in
// the way someone on the list does, and is given a row on the list with its domain's Role
{
  const welcomes = (email) => newsTo(email).filter((m) => m.subject === 'Welcome to Shrug.VIP')
  const had = { members: tables[T.members].length, texts: texts.length }
  const samStart = await call('samr', 'start', 'POST', { email: 'Sam@Ramp.test' })
  check('an address nobody has, at a domain in Domains, is sent six digits at that address, as any address is: no number is asked for first, and nothing is made of it yet', samStart.body.ok && samStart.body.step === 'inbox' && codesTo('sam@ramp.test').length === 1 && tables[T.members].length === had.members && texts.length === had.texts, JSON.stringify(samStart.body))
  check('no number can be typed onto it before its inbox is proved: none is texted', (await refused('samr', 'text', { email: 'sam@ramp.test', phone: '+14155550120' })) === '401 proof' && texts.length === had.texts)
  // (someone else proves an address of their own, has their own number texted, and gives its code with this address)
  await call('thief2', 'start', 'POST', { email: 'anyone@elsewhere.test' })
  await call('thief2', 'verify', 'POST', { email: 'anyone@elsewhere.test', code: codeIn('anyone@elsewhere.test') })
  await call('thief2', 'text', 'POST', { email: 'anyone@elsewhere.test', phone: '+14155550121' })
  const byNumber = await call('thief2', 'verify', 'POST', { email: 'sam@ramp.test', phone: '+14155550121', code: textIn('+14155550121') })
  check('and no number makes its account without its inbox: a code texted to someone’s number, given with that address, lets nobody in and makes no row', byNumber.body.error === 'proof' && !rowFor('sam@ramp.test') && (await call('thief2', 'me', 'GET')).body.status === 'anon', JSON.stringify(byNumber.body))
  check('a wrong code is wrong, and makes no account', (await call('samr', 'verify', 'POST', { email: 'sam@ramp.test', code: otherThan(codeIn('sam@ramp.test')) })).body.error === 'wrong' && !rowFor('sam@ramp.test') && tables[T.members].length === had.members)
  const samProved = await call('samr', 'verify', 'POST', { email: 'sam@ramp.test', code: codeIn('sam@ramp.test') })
  check('the right one proves the address, and no more: nobody is signed in, no account is made, on the list or off it, and the answer says nothing of the domain', JSON.stringify(samProved.body) === '{"ok":true,"step":"phone"}' && !rowFor('sam@ramp.test') && tables[T.members].length === had.members && (await call('samr', 'me', 'GET')).body.status === 'anon' && welcomes('sam@ramp.test').length === 0, JSON.stringify(samProved.body))
  await call('samr', 'text', 'POST', { email: 'sam@ramp.test', phone: '+14155550120' })
  const samIn = await call('samr', 'verify', 'POST', { email: 'sam@ramp.test', phone: '+14155550120', code: textIn('+14155550120') })
  const samR = rowFor('sam@ramp.test')
  check('the number’s six digits make their account, on the list: the Role its domain gives (Investor, where its row says none), no fund, the points anyone begins with, the number, and their email confirmed', samIn.body.status === 'member' && samIn.body.via === 'text' && samIn.body.made === true && samIn.body.member.roles.join() === 'Investor' && samIn.body.member.funds.length === 0 && samIn.body.member.points === 200 && samR?.fields[M.email] === 'sam@ramp.test' && samR.fields[M.role].join() === 'Investor' && !samR.fields[M.funds] && samR.fields[M.points] === 200 && samR.fields[M.phone] === '+14155550120' && !!samR.fields[M.confirmed] && tables[T.members].length === had.members + 1, JSON.stringify(samIn.body))
  check('their card is the one someone on the list has, not the standard one: no Tier, which is the silver card, no number until Shrug gives one, and this year', samIn.body.member.tier === '' && rules.stockOf(samIn.body.member.tier) === 'silver' && !samR.fields[M.tier] && samIn.body.member.number === '' && samIn.body.member.since === new Date().getUTCFullYear(), JSON.stringify(samIn.body.member))
  check('it lacks a name, which is asked for next, and not a number', samIn.body.needs.phone === false && samIn.body.needs.profile === true)
  check('their first time in is their sign-up: they are welcomed by email, as someone on the list is', (() => { const [m, ...more] = newsTo('sam@ramp.test'); return !!m && !more.length && m.to[0] === 'sam@ramp.test' && m.subject === 'Welcome to Shrug.VIP' && m.text.includes("You're on Shrug's list, and your account is ready.") && m.text.includes('You have 200 points.') && !m.text.includes('Updates folder') })(), JSON.stringify(newsTo('sam@ramp.test').map((m) => m.subject)))
  await call('samr', 'signout', 'POST', {})
  const samAgain = await call('samr', 'start', 'POST', { email: 'sam@ramp.test' })
  const samByText = await call('samr', 'verify', 'POST', { email: 'sam@ramp.test', code: textIn('+14155550120') })
  check('from then on they are texted, and are who they were: one account, on the list', samAgain.body.step === 'text' && samByText.body.via === 'text' && samByText.body.member.roles.join() === 'Investor' && tables[T.members].filter((r) => r.fields[M.email] === 'sam@ramp.test').length === 1, JSON.stringify(samByText.body))
  await call('samr', 'signout', 'POST', {})
  await call('samr', 'start', 'POST', { email: 'sam@ramp.test', by: 'inbox' })
  const samByInbox = await call('samr', 'verify', 'POST', { email: 'sam@ramp.test', by: 'inbox', code: codeIn('sam@ramp.test') })
  check('and are welcomed once, however they get in after', samByInbox.body.via === 'inbox' && welcomes('sam@ramp.test').length === 1)
  rec(T.products, { [P.name]: 'Investors Only', [P.kind]: 'Other', [P.status]: 'Available', [P.visibleTo]: ['Investors'], [P.points]: 100, [P.place]: 30 })
  const samShop = (await call('samr', 'store', 'GET')).body
  check('being on the list as an Investor they are shown what Shrug keeps to Investors, which a standard member is not; and, in no fund, they are handed no update written for LPs', names(samShop).includes('Investors Only') && !names((await call('kit', 'store', 'GET')).body).includes('Investors Only') && !names((await call('nobody', 'store', 'GET')).body).includes('Investors Only') && !samShop.updates.some((u) => u.state === 'open' && u.forWhom !== 'Everyone') && (await call('samr', 'file', 'GET', null, `?product=${update4.id}`)).status === 404, JSON.stringify(samShop.updates))

  const patIn = await signIn('patf', 'pat@founders.test')
  check('a domain whose row says Founder gives Founder, however the domain is written there (with its @, in capitals)', patIn.body.status === 'member' && patIn.body.member.roles.join() === 'Founder' && rowFor('pat@founders.test').fields[M.role].join() === 'Founder' && welcomes('pat@founders.test').length === 1, JSON.stringify(patIn.body))
  const louIn = await signIn('louf', 'lou@funds.test')
  check('a domain makes nobody an LP: a row that says LP gives Investor, and no update written for every LP is theirs', louIn.body.member.roles.join() === 'Investor' && rowFor('lou@funds.test').fields[M.role].join() === 'Investor' && !JSON.stringify((await call('louf', 'store', 'GET')).body).includes('Shrug 4 LP Update') && (await call('louf', 'file', 'GET', null, `?product=${update4.id}`)).status === 404, JSON.stringify(louIn.body.member))

  // (every address is asked the same thing first, so what its domain makes of it is seen in the account it is given)
  const others = ['sam@off.test', 'sam@mail.ramp.test', 'sam@notramp.test', 'sam@ramp.test.example.test', 'sam@ramp.tes']
  const asAnyone = []
  for (const email of others) asAnyone.push(await signIn(`at ${email}`, email))
  check('an address at a domain that is not ticked Active, at a part of a listed domain, or at a name that only ends or begins as one does, is anyone’s: the account its inbox and its number make is a standard one, not on the list', asAnyone.every((got, i) => got.body.status === 'member' && got.body.made === true && got.body.member.roles.length === 0 && got.body.member.tier === 'standard' && !rowFor(others[i]).fields[M.role] && rowFor(others[i]).fields[M.tier] === 'Standard'), JSON.stringify(asAnyone.map((got) => got.body.member?.roles ?? got.body)))

  // An account older than its domain's listing
  const early = await signIn('early', 'early@late.test', '+14155550123')
  await call('early', 'profile', 'POST', { name: 'Early Example' })
  const lateRow = rec(T.domains, { [D.domain]: 'late.test', [D.role]: 'Founder', [D.active]: true })
  await call('early', 'signout', 'POST', {})
  const earlyByText = await signIn('early', 'early@late.test')
  check('an account made before its domain was listed gets in as it always has, by its number, and is as it was: a number is not an address proved', early.body.member.roles.length === 0 && earlyByText.body.via === 'text' && earlyByText.body.member.roles.length === 0 && earlyByText.body.member.tier === 'standard', JSON.stringify(earlyByText.body.member))
  await call('early', 'signout', 'POST', {})
  await call('early', 'start', 'POST', { email: 'early@late.test', by: 'inbox' })
  const earlyByInbox = await call('early', 'verify', 'POST', { email: 'early@late.test', by: 'inbox', code: codeIn('early@late.test') })
  const earlyRow = rowFor('early@late.test')
  check('once it proves its inbox it is on the list from then, with its domain’s Role: it keeps its points, its number and its name, and its card is no longer the standard one', earlyByInbox.body.via === 'inbox' && earlyByInbox.body.member.roles.join() === 'Founder' && earlyByInbox.body.member.funds.length === 0 && earlyByInbox.body.member.tier === '' && earlyByInbox.body.member.points === 200 && earlyByInbox.body.member.name === 'Early Example' && earlyRow.fields[M.phone] === '+14155550123' && earlyRow.fields[M.role].join() === 'Founder' && tables[T.members].filter((r) => r.fields[M.email] === 'early@late.test').length === 1, JSON.stringify(earlyByInbox.body.member))
  check('it was welcomed when it was made, and is not again', welcomes('early@late.test').length === 1 && welcomes('early@late.test')[0].text.includes('Your account is made.'))
  await call('early', 'signout', 'POST', {})
  check('and from then on its number signs it in to the account on the list, its inbox having been proved', (await signIn('early', 'early@late.test')).body.member.roles.join() === 'Founder')
  // Someone at a listed domain who buys as a visitor: paying with an address does not prove it
  const veePay = await call('vee', 'pay', 'POST', { product: book.id, email: 'vee@ramp.test', shipTo: home2 })
  paidUp(veePay.body.payment, 4000)
  const veeOrder = await call('vee', 'order', 'POST', { payment: veePay.body.payment })
  const veeRow = rowFor('vee@ramp.test')
  check('an address at a listed domain that buys as a visitor is given a standard account by its payment, as anyone is: paying with an address does not prove it', veeOrder.body.account === 'new' && veeRow.fields[M.tier] === 'Standard' && !veeRow.fields[M.role] && (await call('vee', 'store', 'GET')).body.member.roles.length === 0)
  await call('vee', 'signout', 'POST', {})
  const veeIn = await signIn('vee', 'vee@ramp.test')
  check('with no number its way in is its inbox and then a number, and finishing that puts it on the list, its order still its own: the account is the one its payment made', veeIn.body.via === 'text' && veeIn.body.made === false && veeIn.body.member.roles.join() === 'Investor' && veeIn.body.member.tier === '' && !!veeRow.fields[M.phone] && tables[T.members].filter((r) => r.fields[M.email] === 'vee@ramp.test').length === 1 && (await call('vee', 'store', 'GET')).body.orders.length === 1 && welcomes('vee@ramp.test').length === 0, JSON.stringify(veeIn.body.member))

  // Domains is read as it is, when it is needed
  lateRow.fields[D.active] = false
  const afterOff = (await signIn('newer', 'newer@late.test')).body.member.roles.join()
  lateRow.fields[D.active] = true
  const afterOn = (await signIn('newest', 'newest@late.test')).body.member.roles.join()
  check('Domains is read afresh each time: a domain Shrug switches off lists nobody new at once, and switched on it does again; and whoever it listed stays on the list', afterOff === '' && afterOn === 'Founder' && earlyRow.fields[M.role].join() === 'Founder', `${afterOff} ${afterOn}`)
  // (an address is placed when its account is made, which is when its number is proved: nothing before that reads Domains)
  const placing = { email: 'someone@elsewhere.test', phone: '+14155550124' }
  const readsToStart = (await readsOf(T.domains, () => call('again', 'start', 'POST', { email: 'sam@ramp.test' }))) + (await readsOf(T.domains, () => call('again', 'start', 'POST', { email: 'lee@example.test' }))) + (await readsOf(T.domains, () => call('again', 'store', 'GET'))) + (await readsOf(T.domains, () => call('placing', 'start', 'POST', { email: placing.email })))
  const readsToProve = (await readsOf(T.domains, () => call('placing', 'verify', 'POST', { email: placing.email, code: codeIn(placing.email) }))) + (await readsOf(T.domains, () => call('placing', 'text', 'POST', placing)))
  const readsToFinish = await readsOf(T.domains, () => call('placing', 'verify', 'POST', { ...placing, code: textIn(placing.phone) }))
  check('and it is read only when an address has to be placed: not for the first step, whoever’s the address is, nor for proving an inbox or texting a number, and once as the account of an address nobody had is made', readsToStart === 0 && readsToProve === 0 && readsToFinish === 1 && rowFor(placing.email)?.fields[M.phone] === placing.phone, `${readsToStart} ${readsToProve} ${readsToFinish}`)
}

// ---- Two prices, a link and an author, read from Products (Dom, 1 Dec: a chair is $1,200 logged out and $1,000
// logged in; a book Shrug likes has "Purchase on Amazon"). The rules are held above on their own; here the
// server reads Products → MSRP, Link and By, and sells a chair to a visitor at its MSRP
{
  const chairRow = rec(T.products, { [P.name]: 'Workspace, Matte Leather', [P.kind]: 'Chair', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 10000, [P.msrp]: 1200, [P.floor]: 500, [P.postage]: 70, [P.needsAddress]: true, [P.place]: 40 })
  // (a liked book's row has no price; this one is given figures to see that none of them is sent)
  const likedRow = rec(T.products, { [P.name]: 'A Liked Book', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.by]: ' Somebody Else ', [P.link]: ' https://books.example.test/a-liked-book ', [P.points]: 250, [P.floor]: 5, [P.postage]: 5, [P.msrp]: 30, [P.place]: 41 })
  rec(T.products, { [P.name]: 'Linked Nowhere', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.link]: 'javascript:alert(1)', [P.points]: 300, [P.needsAddress]: true, [P.place]: 42 })
  rec(T.products, { [P.name]: 'Workspace, No List Price', [P.kind]: 'Chair', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 11000, [P.msrp]: 0, [P.floor]: 500, [P.postage]: 70, [P.place]: 43 })
  // (a liked book with no page anywhere, which has no button: Dom, 3 Dec. And somebody's book that the store does
  // sell, which has a price on its row)
  const pagelessRow = rec(T.products, { [P.name]: 'A Liked Book With No Page', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.by]: 'Somebody Else', [P.place]: 44 })
  rec(T.products, { [P.name]: 'Somebody’s Book, Sold Here', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.by]: 'Somebody Else', [P.points]: 200, [P.place]: 45 })
  const toVisitor = (await call('nobody', 'store', 'GET')).body.products
  const toMember = (await call('cody', 'store', 'GET')).body.products
  const named = (products, name) => products.find((p) => p.name === name)
  const vChair = named(toVisitor, 'Workspace, Matte Leather')
  check('a chair whose row has an MSRP is sent to a visitor at it, $1,200 and $1,270 posted, to be bought at that; the member’s price and the floor, which is a matter of points, are not in what a visitor is sent', vChair?.points === 12000 && vChair.floor === null && vChair.postage === 70 && !vChair.priceHidden && rules.dueCents(vChair, 0) === 127000 && rules.msrpOver(vChair) === 0 && !/\b10000\b|\b500\b/.test(JSON.stringify({ ...vChair, id: '' })), JSON.stringify(vChair))
  const mChair = named(toMember, 'Workspace, Matte Leather')
  check('a member is sent it at theirs, $1,000 with its $500 floor, and the MSRP beside it, to be struck through over their price', mChair?.points === 10000 && mChair.floor === 500 && mChair.msrp === 1200 && rules.msrpOver(mChair) === 120000, JSON.stringify(mChair))
  check('a chair with no MSRP, or one of nothing, is still priced only for someone logged in', named(toVisitor, 'Workspace, No List Price')?.priceHidden === true && named(toVisitor, 'Workspace, No List Price').points === null && named(toMember, 'Workspace, No List Price').points === 11000 && named(toMember, 'Workspace, No List Price').msrp === null && named(toVisitor, 'Workspace Chair').priceHidden === true)
  const liked = [named(toVisitor, 'A Liked Book'), named(toMember, 'A Liked Book')]
  check('a book with a Link is shown to a visitor and to a member alike, with who it is by and where it is bought, and no price of the store’s whatever figures its row has', liked.every((p) => p && p.link === 'https://books.example.test/a-liked-book' && p.by === 'Somebody Else' && p.points === null && p.floor === null && p.postage === null && p.msrp === null && !p.priceHidden) && rules.priceCents(liked[0]) === 0, JSON.stringify(liked[0]))
  const visitorAsks = await call('nobody', 'pay', 'POST', { product: likedRow.id, email: 'vic@example.test', shipTo: home2 })
  check('and is not the store’s to sell: it cannot be ordered or paid for, by a member or by a visitor', (await refused('cody', 'order', { product: likedRow.id })) === '400 hidden' && (await refused('cody', 'pay', { product: likedRow.id, points: 0 })) === '400 hidden' && visitorAsks.status === 404 && visitorAsks.body.error === 'hidden')
  // A book Shrug likes that has no page to be bought at (Dom, 3 Dec: "Check for Amazon links - if they don't exist
  // (like for the Virgil one) you can just avoid adding any button"): it is somebody else's all the same
  const pageless = [named(toVisitor, 'A Liked Book With No Page'), named(toMember, 'A Liked Book With No Page')]
  const pagelessAsks = await call('nobody', 'pay', 'POST', { product: pagelessRow.id, email: 'vic@example.test', shipTo: home2 })
  check('a book by somebody named with no Link and no price is shown to a visitor and to a member alike, with who it is by, nowhere to go and nothing to pay', pageless.every((p) => p && p.link === null && p.by === 'Somebody Else' && p.points === null && rules.notOurs(p) && rules.priceFor(p, { is: 'visitor' }).cents === null) && rules.priceFor(pageless[1], { is: 'member', email: 'cody@example.test', roles: [] }).cents === null, JSON.stringify(pageless[0]))
  check('and is not the store’s to give away: it cannot be ordered or paid for, by a member or by a visitor (it read as free before)', (await refused('cody', 'order', { product: pagelessRow.id })) === '400 hidden' && (await refused('cody', 'pay', { product: pagelessRow.id, points: 0 })) === '400 hidden' && pagelessAsks.status === 404 && pagelessAsks.body.error === 'hidden')
  const soldHere = named(toMember, 'Somebody’s Book, Sold Here')
  check('a book by somebody named that has a price on its row is the store’s to sell, as it was', soldHere?.by === 'Somebody Else' && soldHere.points === 200 && !rules.notOurs(soldHere) && rules.priceFor(soldHere, { is: 'visitor' }).cents === 2000 && (await call('cody', 'order', 'POST', { product: soldHere.id, points: 200 })).body.ok === true, JSON.stringify(soldHere))
  check('what is somebody else’s is a thing with a Link, or a book by somebody named with no price; nothing else is', rules.notOurs({ kind: 'Art', link: 'https://example.test/x', by: null, points: 100 }) && rules.notOurs({ kind: 'Book', link: null, by: 'Somebody', points: null }) && !rules.notOurs({ kind: 'Book', link: null, by: null, points: null }) && !rules.notOurs({ kind: 'Book', link: null, by: 'Somebody', points: 0 }) && !rules.notOurs({ kind: 'Art', link: null, by: 'Somebody', points: null }) && !rules.notOurs({ kind: 'Chair', points: null }))
  check('a Link that is not a web address is no link: the thing is sold as its row says', named(toMember, 'Linked Nowhere')?.link === null && named(toMember, 'Linked Nowhere').points === 300 && (await call('cody', 'order', 'POST', { product: named(toMember, 'Linked Nowhere').id, points: 300 })).body.ok === true)
  check('and anything whose row has none of the three is as it was: one price, sold here, by nobody named', named(toVisitor, 'Chromatic').msrp === null && named(toVisitor, 'Chromatic').link === null && named(toVisitor, 'Chromatic').by === null && named(toVisitor, 'Chromatic').points === 400)

  // A visitor pays for a chair with an MSRP
  const vicHome = 'Vic Example\n3 Example Yard\nMiami, FL 33101'
  const vicPay = await call('vic', 'pay', 'POST', { product: chairRow.id, email: 'vic@example.test', name: 'Vic Example', shipTo: vicHome })
  check('a visitor’s payment for it is begun at its MSRP: $1,200 and the $70 postage', vicPay.body.ok && vicPay.body.cents === 127000 && intents.get(vicPay.body.payment).amount === 127000 && intents.get(vicPay.body.payment).metadata.visitor === '1', JSON.stringify(vicPay.body))
  paidUp(vicPay.body.payment, 127000)
  const vicOrder = await call('vic', 'order', 'POST', { payment: vicPay.body.payment })
  check('and the money arriving makes it an order that stands, at what was paid: it is not marked for Shrug for not being the member’s price. Their account is made, with the 200 a chair awards', vicOrder.body.ok && vicOrder.body.order.status === 'Paid' && vicOrder.body.order.paid === 1270 && vicOrder.body.account === 'new' && vicOrder.body.awarded === 200 && vicOrder.body.points === 400 && rowOfOrder(vicOrder.body.order).fields[F.order.status] === 'Paid' && rowOfOrder(vicOrder.body.order).fields[F.order.shipTo] === vicHome, JSON.stringify(vicOrder.body))
  const valPay = await call('val', 'pay', 'POST', { product: chairRow.id, email: 'val@example.test', name: 'Val Example', shipTo: vicHome })
  paidUp(valPay.body.payment, 127000)
  await settledBy(valPay.body.payment)
  check('where Stripe’s word comes first it is the same order, standing', tables[T.orders].filter((o) => o.fields[F.order.payment] === valPay.body.payment).map((o) => o.fields[F.order.status]).join() === 'Paid' && (await call('val', 'order', 'POST', { payment: valPay.body.payment })).body.order.status === 'Paid')
  const asCody = await call('passer', 'pay', 'POST', { product: chairRow.id, email: 'cody@example.test', shipTo: vicHome })
  paidUp(asCody.body.payment, 127000)
  const asCodyOrder = await call('passer', 'order', 'POST', { payment: asCody.body.payment })
  check('someone not logged in pays the MSRP whoever’s address they pay with: paid with a member’s, it is that account’s order, standing at what was paid, with none of their points used', asCody.body.cents === 127000 && asCodyOrder.body.account === 'theirs' && asCodyOrder.body.order.status === 'Paid' && asCodyOrder.body.order.paid === 1270 && asCodyOrder.body.order.points === 0, JSON.stringify(asCodyOrder.body))
  const under = await call('una2', 'pay', 'POST', { product: chairRow.id, email: 'under@example.test', shipTo: vicHome })
  paidUp(under.body.payment, 107000)
  check('a visitor’s payment that came to the member’s price is not what a visitor pays: it is marked for Shrug', (await call('una2', 'order', 'POST', { payment: under.body.payment })).body.order.status === 'Needs review')
  const withCode = await call('vicky', 'pay', 'POST', { product: chairRow.id, email: 'vicky@example.test', shipTo: vicHome, promo: 'VIP10' })
  paidUp(withCode.body.payment, 115000)
  const withCodeOrder = await call('vicky', 'order', 'POST', { payment: withCode.body.payment })
  check('a visitor’s code comes off the MSRP: 10% off $1,200 is $1,080, and the postage; paid, the order stands with the code kept', withCode.body.cents === 115000 && withCodeOrder.body.order.status === 'Paid' && withCodeOrder.body.order.paid === 1150 && rowOfOrder(withCodeOrder.body.order).fields[F.order.code] === 'VIP10', JSON.stringify(withCodeOrder.body))
  // A member is priced as a member
  const hadPoints = cody.fields[M.points]
  const memberPay = await call('cody', 'pay', 'POST', { product: chairRow.id, points: 0 })
  const memberMost = await call('cody', 'pay', 'POST', { product: chairRow.id, points: Math.min(5000, hadPoints) })
  paidUp(memberPay.body.payment, 107000)
  const memberOrder = await call('cody', 'order', 'POST', { payment: memberPay.body.payment })
  check('a member is priced as a member, when the payment is begun and when it arrives: $1,000 and the postage, less their points down to its $500 floor', memberPay.body.cents === 107000 && memberMost.body.cents === 107000 - Math.min(5000, hadPoints) * 10 && (await refused('cody', 'pay', { product: chairRow.id, points: 5010 })) === '400 points' && memberOrder.body.order.status === 'Paid' && memberOrder.body.order.paid === 1070 && memberOrder.body.awarded === 200, JSON.stringify(memberOrder.body))
  const over = await call('cody', 'pay', 'POST', { product: chairRow.id, points: 0 })
  paidUp(over.body.payment, 127000)
  check('and a member’s payment that came to the MSRP is not what a member pays: it is marked for Shrug', (await call('cody', 'order', 'POST', { payment: over.body.payment })).body.order.status === 'Needs review')
}

// ---- An address, a part at a time (Dom, 1 Dec: checkout has a field for each part of where a thing goes,
// where it had one box). What is kept on file, and what the store is sent, is the few lines it always was: the
// parts are written out as those lines, and an address on file is read back into its parts (shared/address.ts)
{
  // (kept apart from the endpoint of the same name, api/address.ts, which is built above)
  const address = await built('../shared/address.ts', 'address-parts')
  const riley = { name: 'Riley Chen', line1: '1 Example St', line2: '', city: 'San Francisco', region: 'CA', postcode: '94110', country: 'US' }
  const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort())
  check('an address typed a part at a time is kept as the lines it always was: whoever it is for, the street, and the city, state and ZIP code on one line; it is an address on file', address.linesOf(riley) === 'Riley Chen\n1 Example St\nSan Francisco, CA 94110' && rules.onFile(address.linesOf(riley)) && address.whole(riley), address.linesOf(riley))
  const loose = { name: '  Riley   Chen ', line1: '1 Example St', line2: 'Apt 4', city: 'San Francisco', region: 'california', postcode: '941101234', country: 'US' }
  check('an apartment has a line of its own after the street; a state typed by its name is written by its two letters, a nine-digit ZIP code with its hyphen, and stray spaces are gone', address.linesOf(loose) === 'Riley Chen\n1 Example St\nApt 4\nSan Francisco, CA 94110-1234' && address.whole(loose), address.linesOf(loose))
  const flaws = (more) => Object.keys(address.flawsOf({ ...riley, ...more })).join()
  check('what is certain is checked: a US ZIP code is five digits or nine, a state is one of the states, and whoever it is for, a street and a city are wanted of every address; an apartment is not', flaws({ postcode: '9411' }) === 'postcode' && flaws({ postcode: '94110-12' }) === 'postcode' && flaws({ postcode: '94110-1234' }) === '' && flaws({ postcode: '94110 1234' }) === '' && flaws({ region: 'ZZ' }) === 'region' && flaws({ region: 'd.c.' }) === '' && flaws({ name: ' ', line1: '', city: '' }) === 'name,line1,city' && flaws({ line2: '' }) === '' && !address.whole({ ...riley, postcode: '9411' }), [flaws({ postcode: '9411' }), flaws({ region: 'ZZ' }), flaws({ name: ' ', line1: '', city: '' })].join(' | '))
  check('what is wrong is said in words for whoever typed it', address.flawsOf({ ...riley, postcode: '9411' }).postcode === 'A US ZIP code is five digits, or nine.' && address.flawsOf({ ...riley, region: '' }).region === 'Add the state.' && address.flawsOf({ ...riley, line1: '' }).line1 === 'Add the street address.', JSON.stringify(address.flawsOf({ ...riley, postcode: '9411', region: '', line1: '' })))
  const abroad = { name: 'Sam Okafor', line1: '10 Example Road', line2: '', city: 'London', region: '', postcode: 'SW1A 1AA', country: 'GB' }
  check('an address in another country has its country as its last line, and nothing is asked of its postcode or its region, which countries write every way there is', address.linesOf(abroad) === 'Sam Okafor\n10 Example Road\nLondon SW1A 1AA\nUnited Kingdom' && address.whole(abroad) && address.whole({ ...abroad, postcode: '' }), address.linesOf(abroad))
  check('an address on file is read back into its parts: as it is kept, and as Apple Pay’s is written (with a comma before its ZIP code, and the country’s two letters under it)', same(address.partsOf('Riley Chen\n1 Example St\nSan Francisco, CA 94110'), riley) && same(address.partsOf('Riley Chen\n1 Example St\nSan Francisco, CA, 94110\nUS'), riley) && same(address.partsOf('Riley Chen\n1 Example St\nApt 4\nSan Francisco CA 94110-1234'), { ...riley, line2: 'Apt 4', postcode: '94110-1234' }), JSON.stringify(address.partsOf('Riley Chen\n1 Example St\nSan Francisco, CA, 94110\nUS')))
  const kept = ['Riley Chen\n1 Example St\nSan Francisco, CA 94110', 'Riley Chen\n1 Example St\nApt 4\nNew York, NY 10001-0001', 'Sam Okafor\n10 Example Road\nLondon SW1A 1AA\nUnited Kingdom', 'Sam Okafor\n1 Example Street\nToronto, ON M5V 2T6\nCanada']
  check('read back and written out again with nothing changed, an address on file is as it was, here or abroad', kept.every((lines) => address.linesOf(address.partsOf(lines)) === lines), kept.map((lines) => address.linesOf(address.partsOf(lines)).replace(/\n/g, ' / ')).join(' | '))
  const odd = address.partsOf('Riley Chen\n1 Example St\nSomewhere without a code')
  check('one whose last line is not written as a city, a state and a ZIP code keeps that line whole, as its city, for whoever is changing it to put right; nothing of it is lost', odd.city === 'Somewhere without a code' && odd.region === '' && odd.postcode === '' && odd.line1 === '1 Example St' && Object.keys(address.flawsOf(odd)).join() === 'region,postcode', JSON.stringify(odd))
  check('with nothing on file there is nothing in the parts, and the country is the United States until it is said otherwise', same(address.partsOf(''), address.NO_ADDRESS) && same(address.partsOf(null), address.NO_ADDRESS) && address.NO_ADDRESS.country === 'US')
  const codes = address.COUNTRIES.map((country) => country.code)
  check('every country can be chosen, as an address anywhere could be written in the box that was there: the United States first, and each once, by its name', codes[0] === 'US' && codes.length === 250 && new Set(codes).size === 250 && ['GB', 'CA', 'DE', 'JP', 'AU'].every((code) => codes.includes(code)) && address.countryName('GB') === 'United Kingdom' && address.COUNTRIES.every((country) => country.name && country.name !== country.code), `${codes.length} ${codes.slice(0, 3).join()}`)
}

// ---- What a card is called (Dom, 1 Dec: 'Change "Standard" top right to "VIP"', and 'Change to SILVER VIP and
// GOLD VIP on the gold one'). Only what is read: the tier, and which stock it is printed on, are as they were
check('the standard card is called VIP, and a metal one its metal and VIP (the black one by the same rule); the tier it is kept as is unchanged', rules.stockName('standard') === 'VIP' && rules.stockName('silver') === 'Silver VIP' && rules.stockName('gold') === 'Gold VIP' && rules.stockName('black') === 'Black VIP' && rules.STANDARD_TIER === 'standard' && rules.stockOf('standard') === 'standard' && rules.stockOf('') === 'silver' && rules.stockOf('gold') === 'gold' && rules.stockOf('black') === 'black', ['standard', 'silver', 'gold', 'black'].map(rules.stockName).join(' | '))

// ---- The books Shrug likes: what each one's page says of it (shared/loved.ts: Dom, 1 Dec)
{
  const { LOVED_LINES } = await built('../shared/loved.ts', 'loved')
  const lines = Object.entries(LOVED_LINES)
  check('each of the forty books Shrug likes that Amazon has a page for has its line (the thirteen of 1 Dec and twenty-seven of the twenty-eight of 3 Dec: The 1% Diary has no page there, and no line), a few sentences at most, that ends as a sentence does', lines.length === 40 && !LOVED_LINES['the-1-diary'] && lines.every(([id, line]) => /^[a-z-]+$/.test(id) && line.length > 80 && line.length < 340 && /[.!?][”’]?$/.test(line) && !/["']/.test(line) && line === line.trim()), lines.filter(([, line]) => !/[.!?][”’]?$/.test(line)).map(([id]) => id).join())
}

// ---- A cart (Dom, 2 Dec: "Commerce should now happen exclusively in the VIP app… clicking 'Own' or 'Buy' adds it
// to cart within the VIP app", whose page is "a simple, reskinned version of Stripe checkout"). The cart's page sends
// its lines; the store prices each by its own rules for whoever is paying, adds them up with each line's postage, and
// asks Stripe for ONE payment of that, with the cart written on it. The page takes it with Stripe's own fields (or
// Apple Pay), and the payment, once Stripe says it arrived, is made into an order for each line, once, by whichever
// of the page and Stripe's webhook comes first. (Stripe's hosted Checkout page, which this replaced, is gone.)
{
  const hookSays = (type, object) => {
    const said = JSON.stringify({ type, data: { object } })
    const when = Math.floor(Date.now() / 1000)
    return api.stripe.POST(new Request('https://store.test/api/stripe', { method: 'POST', headers: { 'stripe-signature': `t=${when},v1=${createHmac('sha256', 'whsec_test').update(`${when}.${said}`).digest('hex')}` }, body: said }))
  }
  const ordersOf = (id) => tables[T.orders].filter((o) => String(o.fields[F.order.payment] ?? '').startsWith(`${id}#`)).sort((a, b) => a.fields[F.order.payment].localeCompare(b.fields[F.order.payment]))
  const print = rec(T.products, { [P.name]: 'Cart Print', [P.kind]: 'Art', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 1500, [P.postage]: 5, [P.needsAddress]: true, [P.place]: 60 })
  const novel = rec(T.products, { [P.name]: 'Cart Novel', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 400, [P.needsAddress]: true, [P.place]: 61 })
  const before = { intents: intents.size, orders: tables[T.orders].length }
  const lines = [{ product: print.id, count: 1 }, { product: novel.id, count: 2 }]
  const vis = await call('cartvis', 'pay', 'POST', { lines, email: 'Cara.Cart@Example.test', name: 'Cara Cart', shipping: true })
  const vi = intents.get(vis.body.payment)
  check('a visitor’s cart of two things is one payment, of what the store works out they come to: $150 and $5 to send it, and two of a $40 book', vis.body.ok && vis.body.cents === 23500 && vi?.amount === 23500 && intents.size === before.intents + 1 && /^shrug_pay=/.test(jar.cartvis ?? ''), JSON.stringify(vis.body))
  check('the cart is written on the payment, line by line, as the orders will be read from it; with the visitor’s email and name, and no one product of it named as the payment’s', vi.metadata.cart === JSON.stringify([[print.id, '', 1], [novel.id, '', 2]]) && vi.metadata.visitor === '1' && vi.metadata.email === 'cara.cart@example.test' && vi.metadata.buyer === 'Cara Cart' && vi.metadata.count === '2' && !('product' in vi.metadata) && vi.automatic === true, JSON.stringify(vi.metadata))
  const priced = await call('cartvis2', 'pay', 'POST', { lines: [{ product: print.id, count: 3 }], email: 'cara@example.test', shipping: true })
  // (Dom, 3 Dec, of a piece's line in the cart: "Quantity should be editable here". Whatever is bought outright and is
  // not one of a numbered edition can be had several at once, shared/rules.ts `ordersMany`; a chair's shipping is each
  // chair's own)
  check('a piece that is not of a numbered edition can be had several at once: three in a cart are three times its price, posted once, 3 × $150 and $5', priced.body.cents === 45500, JSON.stringify(priced.body))
  const many = Array.from({ length: 13 }, () => ({ product: novel.id, count: 1 }))
  const refused = {
    empty: (await call('cartno', 'pay', 'POST', { lines: [], email: 'no@example.test', shipping: true })).body.error,
    long: (await call('cartno', 'pay', 'POST', { lines: many, email: 'no@example.test', shipping: true })).body.error,
    unknown: (await call('cartno', 'pay', 'POST', { lines: [{ product: 'recNOTHING', count: 1 }], email: 'no@example.test', shipping: true })).body.error,
    hiddenPrice: (await call('cartno', 'pay', 'POST', { lines: [{ product: chair.id, option: 'Black', count: 1 }], email: 'no@example.test', shipping: true })).body.error,
    onRequest: (await call('cartno', 'pay', 'POST', { lines: [{ product: red.id, count: 1 }], email: 'no@example.test', shipping: true })).body.error,
    noEmail: (await call('cartno', 'pay', 'POST', { lines, shipping: true })).body.error,
    noAddress: (await call('cartno', 'pay', 'POST', { lines, email: 'no@example.test' })).body.error,
  }
  check('a cart is refused whole, and nothing is begun, where it is empty or longer than one payment carries, has something the store does not sell to them for money (a chair priced only for members, a thing sold on request), or has no email, or nothing to say where a posted thing goes', JSON.stringify(refused) === JSON.stringify({ empty: 'cart', long: 'cart', unknown: 'hidden', hiddenPrice: 'anon', onRequest: 'anon', noEmail: 'email', noAddress: 'address' }) && intents.size === before.intents + 2, JSON.stringify(refused))
  const numbered = rec(T.products, { [P.name]: 'Cart Edition', [P.kind]: 'Art', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 1500, [P.postage]: 5, [P.editionOf]: 50, [P.left]: 50, [P.needsAddress]: true, [P.place]: 62 })
  const seat = rec(T.products, { [P.name]: 'Cart Chair', [P.kind]: 'Chair', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 10000, [P.msrp]: 1200, [P.postage]: 70, [P.needsAddress]: true, [P.place]: 63 })
  const oneOfAn = await call('cartvis3', 'pay', 'POST', { lines: [{ product: numbered.id, count: 3 }], email: 'cara@example.test', shipping: true })
  const twoSeats = await call('cartvis4', 'pay', 'POST', { lines: [{ product: seat.id, count: 2 }], email: 'cara@example.test', shipping: true })
  check('one of a numbered edition is still one, however many the cart says; and two chairs are two prices and two shippings, 2 × $1,200 and 2 × $70', oneOfAn.body.cents === 15500 && twoSeats.body.cents === 254000, JSON.stringify([oneOfAn.body, twoSeats.body]))
  check('until Stripe says it arrived, nothing is made of it', (await call('cartvis', 'order', 'POST', { payment: vis.body.payment })).body.error === 'unpaid' && ordersOf(vis.body.payment).length === 0)
  Object.assign(vi, { status: 'succeeded', amount_received: 23500, shipping: { name: 'Cara Cart', address: { line1: '8 Example Lane', city: 'Austin', state: 'TX', postal_code: '78701', country: 'US' } } })
  const handed = await call('cartvis', 'order', 'POST', { payment: vis.body.payment })
  const made = ordersOf(vis.body.payment)
  const cara = rowFor('cara.cart@example.test')
  check('paid, it is an order for each line, in the cart’s order, each at its own price and paid, posted to where the payment says; under the account the payment made, which the page is signed in to', handed.body.ok && handed.body.account === 'new' && handed.body.email === 'cara.cart@example.test' && handed.body.orders?.length === 2 && handed.body.order.reference === handed.body.orders[0].reference && made.length === 2 && made.map((o) => o.fields[F.order.payment]).join() === `${vis.body.payment}#1,${vis.body.payment}#2` && made[0].fields[F.order.paid] === 155 && made[1].fields[F.order.paid] === 80 && made.every((o) => o.fields[F.order.status] === 'Paid' && o.fields[F.order.shipTo].includes('8 Example Lane') && o.fields[F.order.member][0] === cara?.id) && made[1].fields[F.order.option] === 'Quantity: 2' && cara?.fields[M.displayName] === 'Cara Cart' && (await call('cartvis', 'me', 'GET')).body.via === 'pay', JSON.stringify({ body: handed.body, made: made.map((o) => o.fields) }))
  await hookSays('payment_intent.succeeded', { id: vis.body.payment })
  const again = await call('cartvis', 'order', 'POST', { payment: vis.body.payment })
  check('asked again, by Stripe’s webhook or by the page, it is the same orders, and no second receipt for either', ordersOf(vis.body.payment).length === 2 && again.body.orders?.map((o) => o.reference).join() === handed.body.orders.map((o) => o.reference).join() && made.every((o) => mail.filter((m) => m.text.includes(o.fields[F.order.reference])).length === 1), JSON.stringify(again.body))
  check('nobody else’s browser is handed them', (await call('nobody3', 'order', 'POST', { payment: vis.body.payment })).status === 401)

  // (Dom, 8 Dec: an Email or Code given on .VIP's cart page "will automatically change the prices": the cart
  // is begun with the code, which takes its share off each line, and is read again when the orders are made)
  const coded = await call('cartcode', 'pay', 'POST', { lines, email: 'cody@example.test', name: 'Cody Code', shipping: true, promo: 'vip10' })
  const ci = intents.get(coded.body.payment)
  check('a cart begun with a code is one payment at what the code leaves each line: $135 and $5 to send it, and two books at $36', coded.body.ok && coded.body.cents === 21200 && ci?.metadata.promo === 'VIP10', JSON.stringify([coded.body, ci?.metadata]))
  check('a cart with a code that is not Shrug’s is refused, and no payment begun', (await call('cartcode2', 'pay', 'POST', { lines, email: 'cody@example.test', shipping: true, promo: 'NOPE99' })).body.error !== undefined)
  Object.assign(ci, { status: 'succeeded', amount_received: 21200, shipping: { name: 'Cody Code', address: { line1: '8 Example Lane', city: 'Austin', state: 'TX', postal_code: '78701', country: 'US' } } })
  await call('cartcode', 'order', 'POST', { payment: coded.body.payment })
  const codedMade = ordersOf(coded.body.payment)
  check('paid, each order of it is at what the code left it, and stands: nothing for Shrug to look at', codedMade.length === 2 && codedMade[0].fields[F.order.paid] === 140 && codedMade[1].fields[F.order.paid] === 72 && codedMade.every((o) => o.fields[F.order.status] === 'Paid'), JSON.stringify(codedMade.map((o) => o.fields)))

  // A member's cart: at their own price, to their own address on file, the receipt where the cart's email says
  const leeRow = rowFor('lee@example.test')
  const onFileBefore = leeRow.fields[M.shipTo]
  const mem = await call('lee', 'pay', 'POST', { lines: [{ product: print.id, count: 1 }, { product: novel.id, count: 1 }], receipt: 'Lee.Elsewhere@Example.test', shipping: true })
  const mi = intents.get(mem.body.payment)
  check('a member’s cart is one payment for the member, with no points in it, its receipt to the email the cart’s field was given, and no visitor’s cookie', mem.body.ok && mem.body.cents === 19500 && mi.metadata.member === leeRow.id && mi.metadata.points === '0' && mi.receipt_email === 'lee.elsewhere@example.test' && !mem.headers.getSetCookie().some((c) => c.startsWith('shrug_pay=')), JSON.stringify({ body: mem.body, meta: mi.metadata }))
  check('a member who may not buy a thing in it is refused, as for one thing', (await call('lee', 'pay', 'POST', { lines: [{ product: chair.id, option: 'Purple', count: 1 }], shipping: true })).body.error === 'option')
  // (money arrives that the cart no longer comes to: nothing more is taken, every line is marked, and the money said once)
  Object.assign(mi, { status: 'succeeded', amount_received: 999 })
  await hookSays('payment_intent.succeeded', { id: mem.body.payment })
  const off = ordersOf(mem.body.payment)
  check('where what arrived is not what the cart comes to, every line is made and marked for Shrug to look at, the money on the first alone', off.length === 2 && off.every((o) => o.fields[F.order.status] === 'Needs review') && off[0].fields[F.order.paid] === 9.99 && off[1].fields[F.order.paid] === 0 && leeRow.fields[M.shipTo] === onFileBefore, JSON.stringify(off.map((o) => o.fields)))
  const notAda = await call('cody', 'order', 'POST', { payment: mem.body.payment })
  check('and another member is not handed a member’s cart', notAda.body.error === 'unknown', JSON.stringify(notAda.body))

  // ---- How many are in stock (Products → Left, which Settings calls Quantity: Dom, 8 Dec, "Add Quantity", and
  // "When the quantity hits 0, move the product to On Demand"): a paid line counts it down by as many as it had,
  // once for its payment; at none, the product is made on demand from then on, Ships in "2–3 weeks" and Left let
  // go of. A row with no Left is not counted. A numbered edition stays at none, sold out
  const stocked = (name, more) => rec(T.products, { [P.name]: name, [P.kind]: 'Chair', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 10000, [P.msrp]: 1200, [P.postage]: 70, [P.needsAddress]: true, [P.place]: 70, ...more })
  const buy = async (who, lines) => {
    const begun = await call(who, 'pay', 'POST', { lines, email: `${who}@example.test`, shipping: true })
    Object.assign(intents.get(begun.body.payment), { status: 'succeeded', amount_received: begun.body.cents, shipping: { name: 'Sam Stock', address: { line1: '8 Example Lane', city: 'Austin', state: 'TX', postal_code: '78701', country: 'US' } } })
    return { begun, got: await call(who, 'order', 'POST', { payment: begun.body.payment }) }
  }
  const five = stocked('Stock Chair, Five', { [P.left]: 5 })
  const two = await buy('stock1', [{ product: five.id, count: 2 }])
  check('a paid line counts Quantity down by as many as it had: two of five leaves three', two.begun.body.ok && two.got.body.ok && five.fields[P.left] === 3 && !five.fields[P.shipsIn], JSON.stringify([two.begun.body, two.got.body.order?.status, five.fields[P.left]]))
  await hookSays('payment_intent.succeeded', { id: two.begun.body.payment })
  await call('stock1', 'order', 'POST', { payment: two.begun.body.payment })
  check('…once for its payment: asked again by Stripe’s webhook and by the page, it is still three', five.fields[P.left] === 3, String(five.fields[P.left]))
  const last = stocked('Stock Chair, Last Two', { [P.left]: 2 })
  const both = await buy('stock2', [{ product: last.id, count: 2 }])
  check('the last ones bought, the product is On Demand from then on: Status Available, Ships in “2–3 weeks”, and Quantity let go of (no limit), not sold out', both.got.body.ok && both.got.body.order.status === 'Paid' && last.fields[P.status] === 'Available' && last.fields[P.shipsIn] === '2–3 weeks' && (last.fields[P.left] ?? null) === null, JSON.stringify(last.fields))
  check('…and the store says so: it ships in 2–3 weeks, and can still be bought', (await call('stock2', 'store', 'GET')).body.products?.find((p) => p.id === last.id)?.shipsIn === '2–3 weeks')
  const one = stocked('Stock Chair, One', { [P.left]: 1 })
  const more = await buy('stock3', [{ product: one.id, count: 3 }])
  check('more bought than are in stock: the order stands, and the product is On Demand, the ones past the last made on demand', more.begun.body.ok && more.got.body.ok && more.got.body.order.status === 'Paid' && one.fields[P.shipsIn] === '2–3 weeks' && (one.fields[P.left] ?? null) === null, JSON.stringify([more.begun.body.error, more.got.body.order?.status, one.fields]))
  const open = stocked('Stock Chair, No Limit', {})
  const any = await buy('stock4', [{ product: open.id, count: 2 }])
  check('a product with no Quantity has no limit: it is not counted, and nothing is written to its row', any.got.body.ok && !(P.left in open.fields) && !(P.shipsIn in open.fields), JSON.stringify(open.fields))
  const edition = rec(T.products, { [P.name]: 'Stock Edition', [P.kind]: 'Art', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 1500, [P.postage]: 5, [P.editionOf]: 10, [P.left]: 1, [P.needsAddress]: true, [P.place]: 71 })
  const lastOf = await buy('stock5', [{ product: edition.id, count: 1 }])
  check('the last of a numbered edition leaves it at none, sold out, and not On Demand', lastOf.got.body.ok && lastOf.got.body.order.number === '10/10' && edition.fields[P.left] === 0 && !edition.fields[P.shipsIn], JSON.stringify([lastOf.got.body.order?.number, edition.fields]))
}

// ---- Owners (Dom, 5 Dec: the team has two roles, and "both owners" of the first two). An Owner is one of the
// team whose Role says Owner beside Team (Members → Role). It says what they may change in Settings; it is not
// a kind of member, so it is on no card, and on its own, without Team, it is nothing.
{
  rec(T.members, { [M.name]: 'Olive Example', [M.email]: 'olive@example.test', [M.role]: ['Team', 'Owner'], [M.points]: 0 })
  rec(T.members, { [M.name]: 'Ed Example', [M.email]: 'ed@example.test', [M.role]: ['Team'], [M.points]: 0 })
  rec(T.members, { [M.name]: 'Otto Example', [M.email]: 'otto@example.test', [M.role]: ['Owner'], [M.points]: 0 })
  const olive = await signIn('olive', 'olive@example.test')
  const ed = await signIn('ed', 'ed@example.test')
  const otto = await signIn('otto', 'otto@example.test')
  const rolesOf = (got) => JSON.stringify(got.body.member?.roles)
  check('an Owner is told that they are one, signing in and whenever they ask who they are; their card says Team, and not Owner', olive.body.status === 'member' && olive.body.owner === true && rolesOf(olive) === '["Team"]' && (await call('olive', 'me', 'GET')).body.owner === true && rolesOf(await call('olive', 'store', 'GET')) === '["Team"]', JSON.stringify(olive.body))
  check('the rest of the team is not told so', ed.body.status === 'member' && !('owner' in ed.body) && rolesOf(ed) === '["Team"]' && !('owner' in (await call('ed', 'me', 'GET')).body), JSON.stringify(ed.body))
  check('and Owner with no Team beside it is nobody of the team: a standard user, with no Role', otto.body.status === 'member' && !('owner' in otto.body) && rolesOf(otto) === '[]' && rolesOf(await call('otto', 'store', 'GET')) === '[]', JSON.stringify(otto.body))
}

// ---- The test site (Dom, 6 Dec: "This is a private site so don't worry about the verification step").
// TEAM_NO_CODE=1, and one of Shrug's team is logged in by their address alone; nobody else is, and with the
// key not set nobody is at all.
{
  rec(T.members, { [M.name]: 'Tess Example', [M.email]: 'Tess@Example.test', [M.role]: ['Team', 'Owner'], [M.points]: 0 })
  rec(T.members, { [M.name]: 'Lena Example', [M.email]: 'lena@example.test', [M.role]: ['LP'], [M.points]: 0 })
  const before = mail.length
  const asEver = await call('tess0', 'start', 'POST', { email: 'tess@example.test' })
  check('with the key not set, one of the team is asked for six digits as anyone is', asEver.body.step === 'inbox' && !('status' in asEver.body) && !jar.tess0 && mail.length === before + 1, JSON.stringify(asEver.body))
  process.env.TEAM_NO_CODE = '1'
  const sent = mail.length
  const texted = texts.length
  const tess = await call('tess', 'start', 'POST', { email: ' TESS@example.test ' })
  check('on the test site, one of the team is logged in by their address: no code is sent, and the answer says who they are, as a right code’s does', tess.status === 200 && tess.body.ok === true && tess.body.step === 'in' && tess.body.status === 'member' && tess.body.owner === true && JSON.stringify(tess.body.member.roles) === '["Team"]' && mail.length === sent && texts.length === texted, JSON.stringify(tess.body))
  check('and they are: the session is theirs, under the address as their row has it', (await call('tess', 'me', 'GET')).body.member?.email === 'Tess@Example.test' && (await call('tess', 'store', 'GET')).body.owner === true)
  const lena = await call('lena', 'start', 'POST', { email: 'lena@example.test' })
  const nobody = await call('nobody', 'start', 'POST', { email: 'nobody-at-all@example.test' })
  check('nobody else is: someone on the list, and an address nobody has, are asked for six digits', lena.body.step === 'inbox' && !('status' in lena.body) && !jar.lena && nobody.body.step === 'inbox' && !jar.nobody && (await call('lena', 'me', 'GET')).body.status === 'anon', JSON.stringify([lena.body, nobody.body]))
  rec(T.blocked, { [F.blocked.entry]: 'tess@example.test' })
  const blocked = await call('tess2', 'start', 'POST', { email: 'tess@example.test' })
  check('and a team address Shrug has blocked is not', blocked.status !== 200 && !jar.tess2 && !('status' in blocked.body), JSON.stringify(blocked.body))
  tables[T.blocked].pop()
  delete process.env.TEAM_NO_CODE
  const off = await call('tess3', 'start', 'POST', { email: 'tess@example.test' })
  check('the key taken away, it is six digits again', (off.body.step === 'inbox' || off.body.error === 'wait') && !jar.tess3 && !('status' in off.body), JSON.stringify(off.body))
  // (NO_CODE_FOR: the same way in, for the team's addresses it names and no others. Dom, 8 Dec: "Just allow [one
  // of the team's addresses] so that he can log in using that email (which he owns)")
  process.env.NO_CODE_FOR = 'tess@example.test, lena@example.test'
  const sentNow = mail.length
  const named = await call('tess4', 'start', 'POST', { email: 'Tess@example.test' })
  const namedLp = await call('lena2', 'start', 'POST', { email: 'lena@example.test' })
  check('an address of the team’s that NO_CODE_FOR names is logged in by the address alone; one it names that is not of the team is asked for six digits as ever', named.body.step === 'in' && named.body.status === 'member' && !!jar.tess4 && (namedLp.body.step === 'inbox' || namedLp.body.error === 'wait') && !jar.lena2 && !('status' in namedLp.body) && mail.length <= sentNow + 1, JSON.stringify([named.body.step, namedLp.body]))
  delete process.env.NO_CODE_FOR
}

// ---- Blocked (Dom's voice note, 4 Dec; Airtable, Blocked, made 5 Dec). An address, or a whole domain, that may
// have no account: it cannot make one, it cannot sign in, and it is signed out wherever it is signed in. It is
// told only that it did not work. Taking the row out lets it in again.
{
  const B = F.blocked
  check('the rule: an entry is an address, which blocks that address, or a domain, with its @ or without, which blocks every address at it and at nothing that only looks like it; capitals and spaces do not matter, and an empty entry blocks nobody', rules.isBlocked('Sam@Bad.test', ['sam@bad.test']) && !rules.isBlocked('pam@bad.test', ['sam@bad.test']) && rules.isBlocked('pam@worse.test', [' @Worse.TEST ']) && rules.isBlocked('PAM@worse.test', ['worse.test']) && !rules.isBlocked('pam@mail.worse.test', ['worse.test']) && !rules.isBlocked('pam@notworse.test', ['worse.test']) && !rules.isBlocked('pam@worse.test.example.com', ['worse.test']) && !rules.isBlocked('pam@worse.test', ['', '  ', '@']) && !rules.isBlocked('nope', ['nope']) && !rules.isBlocked('pam@worse.test', []))

  rec(T.members, { [M.name]: 'Bea Example', [M.email]: 'bea@example.test', [M.role]: ['Founder'], [M.points]: 0 })
  check('before anything is said of them, they sign in as anyone does', (await signIn('bea', 'bea@example.test')).body.status === 'member' && (await call('bea', 'me', 'GET')).body.status === 'member')
  const session = jar.bea
  const asBea = async (name, method, body, query) => { jar.bea = session; return call('bea', name, method, body, query) }
  const sentBefore = () => `${mail.length} ${texts.length} ${intents.size} ${tables[T.members].length}`
  // (a row of Blocked that says nothing blocks nobody)
  rec(T.blocked, { [B.reason]: 'No address written yet' })
  check('a row of Blocked with nothing in it blocks nobody', (await asBea('me', 'GET')).body.status === 'member')

  const block = rec(T.blocked, { [B.entry]: ' Bea@Example.test ', [B.reason]: 'Chargebacks', [B.by]: 'team@example.com' })
  const out = await asBea('me', 'GET')
  check('blocked while signed in, they are signed out at once: asked who they are, they are nobody, and the session is taken off the browser', out.body.status === 'anon' && !jar.bea, JSON.stringify(out.body))
  const shop = await asBea('store', 'GET')
  check('with the session still in hand, the store shows them what a visitor is shown, and nothing of theirs', shop.body.status === 'visitor' && !('member' in shop.body) && !('orders' in shop.body) && !jar.bea)
  check('and everything that is a member’s is refused as it is to someone signed out: an order, a payment, a file, the Zoom wall, their address', (await asBea('order', 'POST', { product: book.id })).body.error === 'anon' && (await asBea('pay', 'POST', { product: book.id, points: 0 })).body.error === 'anon' && (await asBea('file', 'GET', null, `?product=${update4.id}`)).status === 401 && (await asBea('address', 'POST', { shipTo: 'Bea Example\n1 Example Street' })).status === 401)

  const before = sentBefore()
  const again = await call('bea2', 'start', 'POST', { email: 'BEA@example.test' })
  check('they cannot sign in: asked for a code, they are told only that it did not work, and nothing is texted or emailed', again.status === 403 && again.body.error === 'refused' && Object.keys(again.body).length === 1 && sentBefore() === before, JSON.stringify(again.body))
  check('nor by their inbox, asked for outright', (await call('bea2', 'start', 'POST', { email: 'bea@example.test', by: 'inbox' })).body.error === 'refused' && sentBefore() === before)
  const guess = await call('bea2', 'verify', 'POST', { email: 'bea@example.test', code: textIn(rowFor('bea@example.test').fields[M.phone]) })
  check('six digits are read for nobody who is blocked, right or wrong', guess.status === 403 && guess.body.error === 'refused' && (await call('bea2', 'me', 'GET')).body.status === 'anon')
  check('a number is texted for nobody who is blocked, and a personal link opens nothing', (await call('bea2', 'text', 'POST', { email: 'bea@example.test', phone: aNumber() })).body.error === 'refused' && !(await call('bea3', 'link', 'GET', null, linkFor('bea@example.test'))).headers.get('set-cookie') && sentBefore() === before)
  const paying = await call('bea4', 'pay', 'POST', { product: book.id, email: 'bea@example.test', shipTo: home2 })
  check('nor can they pay as a visitor, which would make an account: no payment is begun', paying.status === 403 && paying.body.error === 'refused' && sentBefore() === before && (await call('bea4', 'pay', 'POST', { lines: [{ product: book.id, count: 1 }], email: 'bea@example.test', shipTo: home2 })).body.error === 'refused' && sentBefore() === before, JSON.stringify(paying.body))
  check('nobody else is touched by it: another member is who they were, and a visitor may still pay', (await call('cody', 'me', 'GET')).body.status === 'member' && (await call('paysAnyway', 'pay', 'POST', { product: book.id, email: 'paula@example.test', shipTo: home2 })).body.ok === true)

  // A whole domain
  const worse = rec(T.blocked, { [B.entry]: '@Worse.TEST', [B.reason]: 'Spam sign-ups' })
  const members = tables[T.members].length
  check('a domain blocked is every address at it, and nobody at a domain that only ends as it does', (await call('w1', 'start', 'POST', { email: 'anyone@worse.test' })).body.error === 'refused' && (await call('w2', 'start', 'POST', { email: 'Other@WORSE.test' })).body.error === 'refused' && (await call('w3', 'start', 'POST', { email: 'pat@notworse.test' })).body.ok === true && (await call('w4', 'start', 'POST', { email: 'pat@mail.worse.test' })).body.ok === true && tables[T.members].length === members)

  // Blocked between a code being sent and its coming back, and between a payment being begun and its arriving
  const late = await call('lou', 'start', 'POST', { email: 'lou@example.test' })
  const lou = rec(T.blocked, { [B.entry]: 'lou@example.test' })
  const louBack = await call('lou', 'verify', 'POST', { email: 'lou@example.test', code: codeIn('lou@example.test') })
  check('blocked after their code was sent, the code proves nothing: no address is proved in that browser, and no account is made', late.body.ok === true && louBack.body.error === 'refused' && !jar.lou && !rowFor('lou@example.test'), JSON.stringify(louBack.body))
  const zedPay = await call('zed', 'pay', 'POST', { product: book.id, email: 'zed@example.test', shipTo: home2 })
  const zed = rec(T.blocked, { [B.entry]: 'zed@example.test' })
  paidUp(zedPay.body.payment, zedPay.body.cents)
  const zedOrder = await call('zed', 'order', 'POST', { payment: zedPay.body.payment })
  check('blocked after a payment was begun, the money that arrives is still an order, for Shrug to deal with; and nobody is signed in to the account it made', zedPay.body.ok === true && zedOrder.body.ok === true && !!zedOrder.body.order.reference && (await call('zed', 'me', 'GET')).body.status === 'anon' && (await call('zed', 'store', 'GET')).body.status === 'visitor', JSON.stringify(zedOrder.body))

  // The row taken out
  for (const row of [block, worse, lou, zed]) tables[T.blocked].splice(tables[T.blocked].indexOf(row), 1)
  check('taking the row out of Blocked lets them in again: they sign in, and are who they were', (await signIn('bea5', 'bea@example.test')).body.status === 'member' && (await call('bea5', 'me', 'GET')).body.member.name === 'Bea Example' && (await call('w5', 'start', 'POST', { email: 'someone@worse.test' })).body.ok === true)
}

// ---- Read a moment ago (_lib/airtable.ts, `lately`). Airtable answers five requests a second for the whole
// base, so what only Shrug changes is kept for half a minute by the server that read it: who is blocked, which
// domains are listed, and the store as it is shown. A change made in Airtable is so within that, not at once.
// What has to be true now is never read that way: the members, and what is bought.
{
  const air = await import(pathToFileURL(join(out, 'airtable.mjs')).href)
  // (time, as the server reads it, moved on by hand)
  const clock = Date.now
  let ahead = 0
  Date.now = () => clock() + ahead
  const later = (seconds) => (ahead += seconds * 1000)
  process.env.AIRTABLE_KEEP_SECONDS = ''
  try {
    later(31)
    check('a table read this way is read once for everyone who asks within half a minute, even asked for by several at once, and again after it', (await readsOf(T.domains, async () => { await Promise.all([air.lately(T.domains), air.lately(T.domains)]); await air.lately(T.domains); later(29); await air.lately(T.domains) })) === 1 && (await readsOf(T.domains, async () => { later(2); await air.lately(T.domains); await air.lately(T.domains) })) === 1)
    check('what the server itself changes in a table, it reads afresh: a row added, changed or taken out', (await readsOf(T.domains, async () => { const row = await air.add(T.domains, { [F.domain.domain]: 'kept.test' }); await air.lately(T.domains); await air.change(T.domains, row.id, { [F.domain.active]: true }); await air.lately(T.domains); await air.remove(T.domains, row.id); await air.lately(T.domains); await air.lately(T.domains) })) === 3 && !(await air.lately(T.domains)).some((row) => row.fields[F.domain.domain] === 'kept.test'))
    const down = globalThis.fetch
    globalThis.fetch = async () => answer({ error: 'down' }, 503)
    later(31)
    const failed = await air.lately(T.domains).then(() => 'read', () => 'failed')
    globalThis.fetch = down
    check('a read that failed is not kept: the next to ask reads again, and is answered', failed === 'failed' && (await readsOf(T.domains, async () => { await air.lately(T.domains) })) === 1)
    check('every read asks Airtable where AIRTABLE_KEEP_SECONDS is 0, and what is not a number of seconds is half a minute', (await readsOf(T.domains, async () => { process.env.AIRTABLE_KEEP_SECONDS = '0'; await air.lately(T.domains); await air.lately(T.domains); process.env.AIRTABLE_KEEP_SECONDS = 'soon'; await air.lately(T.domains); process.env.AIRTABLE_KEEP_SECONDS = '' })) === 2)

    // The store, as it is shown and as it is bought from
    later(31)
    check('the store is shown from one reading of Products, to a visitor and a member alike, however often it is opened in half a minute', (await readsOf(T.products, async () => { await call('nobody', 'store', 'GET'); await call('nobody', 'store', 'GET'); await call('rita', 'store', 'GET'); await call('cody', 'store', 'GET') })) === 1 && (await call('rita', 'store', 'GET')).body.status === 'member' && (await call('cody', 'store', 'GET')).body.status === 'member')
    const shown = async (who = 'nobody') => (await call(who, 'store', 'GET')).body.products.map((p) => p.name)
    book.fields[P.status] = 'Hidden'
    check('so something Shrug has just hidden is shown for the rest of that half minute, and not after it', (await shown()).includes('Chromatic') && (await shown('cody')).includes('Chromatic') && (later(31), !(await shown()).includes('Chromatic')) && !(await shown('cody')).includes('Chromatic'))
    book.fields[P.status] = 'Available'
    later(31)
    await shown()
    book.fields[P.status] = 'Hidden'
    const visitorBuys = await call('buysHidden', 'pay', 'POST', { product: book.id, email: 'hal@example.test', shipTo: home2 })
    const memberBuys = await call('cody', 'pay', 'POST', { product: book.id, points: 0 })
    check('but it is never bought from a moment ago: hidden, it cannot be paid for, by a visitor or a member, while the page still shows it', (await shown()).includes('Chromatic') && visitorBuys.status === 404 && memberBuys.status === 404, `${visitorBuys.status} ${memberBuys.status}`)
    book.fields[P.status] = 'Available'

    // Who is asking is read now; who is blocked, a moment ago
    later(31)
    check('who is asking is read every time, and who is blocked once in half a minute', (await readsOf(T.members, async () => { await call('rita', 'me', 'GET'); await call('rita', 'me', 'GET'); await call('rita', 'me', 'GET') })) === 3 && (await call('rita', 'me', 'GET')).body.status === 'member' && (await readsOf(T.blocked, async () => { await call('cody', 'me', 'GET'); await call('cody', 'me', 'GET'); await call('cody', 'me', 'GET') })) <= 1)
    later(31)
    await call('cody', 'me', 'GET')
    const blockCody = rec(T.blocked, { [F.blocked.entry]: 'cody@example.test' })
    const session = jar.cody
    const stillIn = (await call('cody', 'me', 'GET')).body.status
    later(31)
    const nowOut = (await call('cody', 'me', 'GET')).body.status
    check('so a block is so within half a minute, and not at once', stillIn === 'member' && nowOut === 'anon', `${stillIn} ${nowOut}`)
    tables[T.blocked].splice(tables[T.blocked].indexOf(blockCody), 1)
    later(31)
    jar.cody = session
    check('and so is its lifting', (await call('cody', 'me', 'GET')).body.status === 'member')
  } finally {
    Date.now = clock
    process.env.AIRTABLE_KEEP_SECONDS = '0'
  }
}

// ---- Points, switched off (Dom, 1 Dec: "Remove points within the product entirely"). Everything above is the
// store with its one switch for points thrown on, which holds the machinery that is kept (see the head of this
// file). What follows is the store as it is: built as it stands, with the switch as the rules have it, and
// asked over the same stand-ins. Nothing spends points, nothing awards them and nothing says them; a Library
// book that had a price is for whoever is logged in (Dom: "Some of these are going to be locked behind the
// log-in flow"); and the columns in Airtable are left as they are.
{
  const R = await builtAsIs('../shared/rules.ts', 'rules')
  const off = { write: await builtAsIs('../api/_lib/emails/write.ts', 'emails-write'), send: await builtAsIs('../api/_lib/emails/send.ts', 'emails-send'), words: await builtAsIs('../src/words.ts', 'words'), stop: await builtAsIs('../api/_lib/emails/stop.ts', 'emails-stop') }
  serving = await serverBuilt(join(out, 'as-it-is'))
  const POINT = /\bpoints?\b|\bpts\b/i

  // The rules, on their own
  const rich = { id: 'm', name: 'Pat', first: 'Pat', roles: ['Founder'], funds: [], tier: 'silver', points: 12000 }
  const aChair = { id: 'c', name: 'Workspace, Matte Leather', kind: 'Chair', status: 'Available', visibleTo: ['Everyone'], points: 10000, floor: 450, postage: 70, description: '', picture: null, hasFile: false, options: [], editionOf: null, left: null, limited: false, needsAddress: true, place: 0 }
  const aBook = { ...aChair, id: 'b', name: 'Chromatic', kind: 'Book', points: 400, floor: null, postage: null }
  const doc = (more) => ({ ...aChair, id: 'd', name: 'In Their Words', kind: 'Document', points: 10, floor: null, postage: null, needsAddress: false, hasFile: true, group: 'Library', ...more })
  const where = { name: 'Pat Example', line1: '1 Example Street', line2: '', city: 'San Francisco', region: 'CA', postcode: '94103', country: 'US' }
  check('the switch is off: the store has no points', R.POINTS === false)
  check('a member can put none towards a price, whatever they have: the most is none, and what is left to pay is the price and the postage', R.mostPoints(rich, aChair) === 0 && R.fitPoints(rich, aChair, 5500) === 0 && R.dueCents(aChair, R.fitPoints(rich, aChair, 5500)) === 107000 && R.mostPoints(rich, aBook) === 0, `${R.mostPoints(rich, aChair)} ${R.fitPoints(rich, aChair, 5500)}`)
  check('an order that asks to use points is refused, and one that asks to use none is not', R.refusalOf(rich, aBook, [], { points: 400, address: where }) === 'points' && R.refusalOf(rich, aBook, [], { points: 1, address: where }) === 'points' && R.refusalOf(rich, aBook, [], { points: 0, address: where }) === null, String(R.refusalOf(rich, aBook, [], { points: 400, address: where })))
  check('buying awards none: not a chair, which awarded 200, nor anything else', R.awardFor(aChair) === 0 && R.awardFor(aBook) === 0)
  check('an account begins with none', R.STARTING_POINTS === 0)
  const asVisitor = R.updateOf(R.VISITOR, doc(), [])
  const asMember = R.updateOf({ roles: [], funds: [] }, doc(), [])
  check('a Library book that has a price is for someone logged in: locked to a visitor, who is told it is one for members, and open to any member, with nothing to pay; no figure of points is sent with it', R.forMembers(doc()) && asVisitor.state === 'locked' && asVisitor.members === true && asVisitor.points === 0 && asMember.state === 'open' && asMember.members === true && asMember.points === 0 && R.loggedIn({ roles: [], funds: [] }) && !R.loggedIn(R.VISITOR), JSON.stringify([asVisitor, asMember]))
  const freeBook = R.updateOf(R.VISITOR, doc({ points: 0, name: 'Frequently Asked' }), [])
  check('one with no price is anyone’s, as it was: open to a visitor, and not said to be for members', !R.forMembers(doc({ points: 0 })) && freeBook.state === 'open' && !('members' in freeBook), JSON.stringify(freeBook))
  check('only a book of the Library is one for members: an update with a price is not, nor anything that is sold', !R.forMembers(doc({ group: 'Funds' })) && !R.forMembers(aBook) && !R.forMembers(aChair))
  const anLP = { roles: ['LP'], funds: ['Shrug 1'] }
  const priced = doc({ name: 'Shrug 6 LP Update', group: 'Funds', visibleTo: ['Shrug 1 LPs'], listed: true })
  check('an update that had a price in points is its LPs’ to read, as any of theirs is; to another fund’s LP it is still one to ask for, and to anyone else closed', R.free(priced) && R.updateOf(anLP, priced, []).state === 'open' && R.updateOf(anLP, priced, []).points === 0 && R.updateOf({ roles: ['LP'], funds: ['Shrug 3'] }, priced, []).state === 'request' && R.updateOf({ roles: ['Founder'], funds: [] }, priced, []).state === 'closed', JSON.stringify(R.updateOf(anLP, priced, [])))
  check('a document that had a price is nothing to order: it is not unlocked, and it is not paid for in dollars', R.refusalOf(rich, doc(), [], { points: 10 }) === 'already' && R.refusalOf(rich, doc(), [], { points: 0 }) === 'already' && R.refusalOf({ ...rich, roles: ['LP'], funds: ['Shrug 1'] }, priced, [], { points: 0 }) === 'already')
  check('what a card prints at its foot, where its points were: the member’s number where they have one, and the year they joined where they have none; and it says which, so that the card says it once', JSON.stringify(R.cardFoot({ number: '003', since: 2021 }, 8400)) === '{"at":"number","label":"Member No.","figure":"003"}' && JSON.stringify(R.cardFoot({ number: '', since: 2026 }, 200)) === '{"at":"since","label":"Member since","figure":"2026"}' && R.cardFoot({ number: '', since: null }, 200).at === 'none', JSON.stringify(R.cardFoot({ number: '003', since: 2021 }, 8400)))
  check('what an order came to is said in dollars alone, on the page and in the email: an order from when there were points says nothing of them', off.words.paidOf({ points: 300, paid: 10 }) === '$10' && off.write.paidOf({ points: 300, paid: 10 }) === '$10' && off.words.paidOf({ points: 400, paid: 0 }) === '' && off.write.paidOf({ points: 0, paid: 39.5 }) === '$39.50', off.words.paidOf({ points: 300, paid: 10 }))

  // The server. A new account
  const before = { members: tables[T.members].length, mail: mail.length }
  const noa = await signIn('noa', 'noa@elsewhere.test')
  const noaRow = rowFor('noa@elsewhere.test')
  check('someone new is given an account with no points, and no reason for any', noa.body.status === 'member' && noa.body.member.tier === 'standard' && noa.body.member.points === 0 && tables[T.members].length === before.members + 1 && noaRow.fields[M.points] === 0 && !(M.reason in noaRow.fields), JSON.stringify([noa.body.member, noaRow.fields[M.points], noaRow.fields[M.reason]]))
  const noaWelcome = newsTo('noa@elsewhere.test')
  check('their welcome says their account is made and where their card is, and nothing of points', noaWelcome.length === 1 && noaWelcome[0].subject === 'Welcome to Shrug.VIP' && noaWelcome[0].text.includes('Your account is made.') && noaWelcome[0].text.includes('Your card and what you order are kept in .VIP, for you to see any time.') && !POINT.test(noaWelcome[0].text) && !POINT.test(shownIn(noaWelcome[0].html)), noaWelcome[0]?.text)

  // Someone on the list, whose row has points from before
  const pat = rec(T.members, { [M.name]: 'Pat Example', [M.email]: 'pat@example.test', [M.role]: ['Founder'], [M.points]: 5000, [M.number]: 31, [M.since]: '2025', [M.shipTo]: 'Pat Example\n1 Example Street\nSan Francisco, CA 94103' })
  await signIn('pat', 'pat@example.test')
  const patWelcome = newsTo('pat@example.test')
  check('someone on the list with points on their row from before is welcomed without a word of them', patWelcome.length === 1 && patWelcome[0].text.includes("You're on Shrug's list, and your account is ready.") && !POINT.test(patWelcome[0].text) && !POINT.test(shownIn(patWelcome[0].html)), patWelcome[0]?.text)
  const tome = rec(T.products, { [P.name]: 'Tome', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 400, [P.postage]: 5, [P.needsAddress]: true, [P.place]: 40 })
  const seat = rec(T.products, { [P.name]: 'Workspace, Graphite', [P.kind]: 'Chair', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 10000, [P.floor]: 450, [P.postage]: 70, [P.msrp]: 1200, [P.place]: 41 })
  const had = { orders: tables[T.orders].length, intents: intents.size }
  check('points are not taken off a price: a payment that asks to use some is not begun, and an order that asks to pay with them alone is not placed', (await call('pat', 'pay', 'POST', { product: tome.id, points: 100 })).body.error === 'points' && (await call('pat', 'order', 'POST', { product: tome.id, points: 400 })).body.error === 'points' && (await call('pat', 'pay', 'POST', { product: seat.id, points: 5500 })).body.error === 'points' && tables[T.orders].length === had.orders && intents.size === had.intents && pat.fields[M.points] === 5000)
  const seatPay = await call('pat', 'pay', 'POST', { product: seat.id, points: 0 })
  const seatIntent = intents.get(seatPay.body.payment)
  check('a member pays the member’s price and the postage, in dollars: $1,000 and $70, whatever points their row has', seatPay.body.ok && seatPay.body.cents === 107000 && seatIntent.amount === 107000 && seatIntent.metadata.points === '0', JSON.stringify(seatPay.body))
  Object.assign(seatIntent, { status: 'succeeded', amount_received: 107000 })
  const seatPaid = await call('pat', 'order', 'POST', { payment: seatIntent.id })
  check('paid, the chair is theirs and nothing is awarded for it: the order says no points, and their row in Airtable is as it was', seatPaid.body.ok && seatPaid.body.order.status === 'Paid' && seatPaid.body.order.paid === 1070 && seatPaid.body.order.points === 0 && seatPaid.body.awarded === 0 && pat.fields[M.points] === 5000 && tables[T.orders].at(-1).fields[F.order.points] === 0, JSON.stringify(seatPaid.body))
  const seatReceipt = receipt(seatPaid.body.order)
  check('its receipt says what was paid in dollars, and nothing of points spent or given', seatReceipt.subject === 'Workspace, Graphite is yours' && seatReceipt.text.includes('Paid: $1,070') && !POINT.test(seatReceipt.text) && !POINT.test(shownIn(seatReceipt.html)), seatReceipt.text)
  const patStore = (await call('pat', 'store', 'GET')).body
  check('the store they are sent prices the chair as it is priced, with its MSRP beside it; nothing in it is a sum of points to use', patStore.status === 'member' && patStore.products.find((p) => p.name === 'Workspace, Graphite')?.points === 10000 && patStore.products.find((p) => p.name === 'Workspace, Graphite').msrp === 1200 && patStore.orders.some((o) => o.reference === seatPaid.body.order.reference && o.points === 0))

  // A visitor buys: the account their payment makes has none
  const guestPay = await call('hal', 'pay', 'POST', { product: tome.id, email: 'hal@example.test', shipTo: 'Hal Example\n4 Example Lane\nAustin, TX 78701' })
  const guestIntent = intents.get(guestPay.body.payment)
  Object.assign(guestIntent, { status: 'succeeded', amount_received: guestPay.body.cents })
  const guestOrder = await call('hal', 'order', 'POST', { payment: guestPay.body.payment })
  const hal = rowFor('hal@example.test')
  const halReceipt = receipt(guestOrder.body.order)
  check('a visitor’s payment makes an account with no points, and the receipt that tells them of it says nothing of any', guestPay.body.cents === 4500 && guestOrder.body.ok && guestOrder.body.account === 'new' && guestOrder.body.points === 0 && guestOrder.body.awarded === 0 && hal.fields[M.points] === 0 && halReceipt.text.includes('You have an account now.') && halReceipt.text.includes('It uses this email address. Log in with it, and this order is waiting in .VIP for you.') && !POINT.test(halReceipt.text), halReceipt.text)

  // The Library: one book for anyone, one for members
  const file = (name) => [{ url: `https://files.example.test/${name}.pdf`, filename: `${name}.pdf`, type: 'application/pdf' }]
  const asked0 = rec(T.products, { [P.name]: 'Frequently Asked', [P.kind]: 'Document', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 0, [P.group]: 'Library', [P.file]: file('faq'), [P.place]: 50 })
  const words10 = rec(T.products, { [P.name]: 'In Their Words', [P.kind]: 'Document', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 10, [P.group]: 'Library', [P.file]: file('words'), [P.place]: 51 })
  const library = (store) => (store.updates ?? []).filter((u) => u.group === 'Library').map((u) => `${u.name}:${u.state}${u.members ? ':members' : ''}:${u.points}`).join('|')
  const aVisitor = (await call('nobody', 'store', 'GET')).body
  const noaStore = (await call('noa', 'store', 'GET')).body
  check('a visitor is told the Library’s books: the free one open, and the one with a price locked and for members, with no figure of points', aVisitor.status === 'visitor' && library(aVisitor) === 'Frequently Asked:open:0|In Their Words:locked:members:0', library(aVisitor))
  check('a member, with no Role and no points, is told the same book is open to them', noaStore.status === 'member' && library(noaStore) === 'Frequently Asked:open:0|In Their Words:open:members:0', library(noaStore))
  const handed = await call('noa', 'file', 'GET', null, `?product=${words10.id}&view=1`)
  check('and is handed it; a visitor is not', handed.status === 200 && String(handed.body).startsWith('%PDF') && (await call('nobody', 'file', 'GET', null, `?product=${words10.id}`)).body.error === 'anon')
  const stock = { orders: tables[T.orders].length, intents: intents.size }
  check('it is not unlocked with points, and it is not sold for dollars: no order is made of it, and no payment begun', (await call('noa', 'order', 'POST', { product: words10.id, points: 10 })).body.error === 'already' && (await call('noa', 'order', 'POST', { product: words10.id })).body.error === 'already' && (await call('noa', 'pay', 'POST', { product: words10.id, points: 0 })).body.error === 'already' && (await call('pat', 'order', 'POST', { product: words10.id, points: 10 })).body.error === 'already' && tables[T.orders].length === stock.orders && intents.size === stock.intents && pat.fields[M.points] === 5000)
  // An update with a price, for the LPs of Shrug 1 (Lee is one, and has not unlocked this one)
  const sixth = rec(T.products, { [P.name]: 'Shrug 6 LP Update', [P.kind]: 'Document', [P.status]: 'Available', [P.visibleTo]: ['Shrug 1 LPs'], [P.listed]: true, [P.points]: 10, [P.file]: file('u6'), [P.place]: 52 })
  const leeSixth = (await call('lee', 'store', 'GET')).body.updates.find((u) => u.id === sixth.id)
  check('an update that had a price is open to the LPs it was written for, with nothing to unlock, and they are handed it', leeSixth?.state === 'open' && leeSixth.points === 0 && (await call('lee', 'file', 'GET', null, `?product=${sixth.id}&view=1`)).status === 200 && (await call('lee', 'order', 'POST', { product: sixth.id, points: 10 })).body.error === 'already', JSON.stringify(leeSixth))

  // The emails, as they are written with the switch off
  const mails = { ...Object.fromEntries(Object.entries(ORDERS).map(([name, data]) => [name, off.write.orderEmail({ ...data, site: SITE })])), sent: off.write.dispatchedEmail({ order: anOrder({ productName: 'Workspace, Matte Leather' }), thing: { kind: 'Chair' }, shipTo: HOME, site: SITE }), welcome: off.write.welcomeEmail({ points: 200, site: SITE, stop: STOP }), 'welcome, on the list': off.write.welcomeEmail({ listed: true, lp: true, points: 12000, site: SITE, stop: STOP }), 'a referral used': off.write.referralEmail({ site: SITE, stop: STOP }), ready: off.write.readyEmail({ order: anOrder({ status: 'Ready' }), thing: { kind: 'Book' }, site: SITE }), update: off.write.updateEmail({ name: 'Update 2', forWhom: 'Shrug 2 LPs', site: SITE }), answers: off.write.answersEmail({ site: SITE }), photo: off.write.photoEmail({ site: SITE, stop: STOP }), code: off.write.codeEmail({ code: '123456' }) }
  check('not one email the store writes says points: not in its subject, its words, what it shows or the line a mail program shows of it', said(every(mails, (m) => ![m.subject, m.text, shownIn(m.html), preheaderOf(m.html)].some((part) => POINT.test(part)))) === '', said(every(mails, (m) => ![m.subject, m.text, shownIn(m.html), preheaderOf(m.html)].some((part) => POINT.test(part)))))
  check('a receipt for an order that used points and dollars, from when there were points, says the dollars; one that awarded some says nothing of it; and one that took points alone does not say it was free', mails['a chair, for points and money, which awards points'].text.includes('Paid: $570') && !mails['a chair, for points and money, which awards points'].text.includes('earned') && !/Paid:/.test(mails['a book for points alone'].text) && mails['something that cost nothing'].text.includes('Paid: Free'), mails['a book for points alone'].text)
  const riv = rec(T.members, { [M.name]: 'Riv Example', [M.email]: 'riv@example.test', [M.points]: 1200, [M.reason]: 'the intro to Ada', [M.notified]: 900 })
  const quiet = mail.length
  check('the email that says points were given is not sent, whatever a row’s balance has risen to, and nothing is noted on the row', (await off.send.sendPoints(riv)) === 'nothing' && off.send.pointsOwed(riv) === null && mail.length === quiet && riv.fields[M.notified] === 900, String(riv.fields[M.notified]))
  const stopping = await call('anyone', 'emails', 'GET', null, `?e=${off.stop.stopToken('riv@example.test')}`)
  check('the page that stops the news says it is the news that stops, and nothing of points', stopping.status === 200 && stopping.body.includes('News from Shrug.VIP will stop coming to r•••••@example.test.') && !POINT.test(stopping.body.replace(/<style>[\s\S]*?<\/style>/, '')), stopping.body.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '))
  serving = api
}

// The desktop's own site serves all of this from one file (the repository's api/[name].ts, README.md there),
// which names each file here: one it does not name would answer "not found" on the site.
{
  const one = resolve(here, '../../api/[name].ts')
  if (existsSync(one)) {
    const written = readFileSync(one, 'utf8')
    const files = readdirSync(resolve(here, '../api')).filter((file) => file.endsWith('.ts')).map((file) => file.slice(0, -3))
    const listed = /Object\.entries\(\{([^}]*)\}\)/.exec(written)?.[1].split(',').map((name) => name.trim()).filter(Boolean) ?? []
    const missing = files.filter((name) => !listed.includes(name) || !written.includes(`import * as ${name} from '../store/api/${name}.js'`))
    check('the site’s one server file names every file of the server, and nothing else', files.length > 0 && missing.length === 0 && listed.length === files.length, `not named: ${missing.join(', ')}; named: ${listed.length} of ${files.length}`)
  }
}

rmSync(out, { recursive: true, force: true })
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
