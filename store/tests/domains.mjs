// The whitelist's domains from Settings (api/domains.ts; what a whitelisted domain is, shared/domains.ts),
// checked by themselves: the door is run as Vercel would run it, with a stand-in where Airtable is. Held here:
// reading is the team's and changing an Owner's, and everybody else is refused alike; the list is every row
// that has a domain, on or off, by name; a domain added is a row that is on, written in small letters without
// its @, with the Role chosen (Investor where none is); one that is listed already, on or off, is not listed
// twice, and a mailbox anyone can have an address at is never listed; a row's domain, Role, note and switch
// are changed, and nothing else of it; no row is ever deleted; and what is switched off lists nobody, by the
// rule the server places an address by.
//   node tests/domains.mjs
import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-domains-'))
await build({ entryPoints: ['api/domains.ts', 'api/_lib/domains.ts', 'api/_lib/session.ts', 'api/_lib/airtable.ts', 'shared/domains.ts'].map((from) => resolve(here, '..', from)), outdir: out, outbase: resolve(here, '..'), bundle: true, splitting: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' }, banner: { js: "import { createRequire as madeRequire } from 'node:module'; const require = madeRequire(import.meta.url);" } })
const made = (name) => import(pathToFileURL(join(out, `${name}.mjs`)).href)
Object.assign(process.env, { AIRTABLE_TOKEN: 'test', SESSION_SECRET: 'a-test-secret', TZ: 'UTC' })
process.env.AIRTABLE_KEEP_SECONDS = '0'
const api = await made('api/domains')
const { byDomain, domainsNow } = await made('api/_lib/domains')
const { sessionCookie } = await made('api/_lib/session')
const { T, F } = await made('api/_lib/airtable')
const S = await made('shared/domains')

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
const asked = []
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  const method = init.method ?? 'GET'
  if (url.host !== 'api.airtable.com') throw new Error(`unexpected request to ${url.host}`)
  const [, , , table, id] = url.pathname.split('/')
  const name = Object.keys(T).find((key) => T[key] === table) ?? table
  asked.push(`${method} ${name}`)
  const rows = tables[table]
  if (!rows) return answer({ error: 'NOT_FOUND' }, 404)
  if (method === 'GET' && id) {
    const row = rows.find((r) => r.id === id)
    return row ? answer(row) : answer({ error: 'NOT_FOUND' }, 404)
  }
  if (method === 'GET') return answer({ records: rows })
  if (method === 'DELETE') throw new Error('a row was deleted')
  const body = JSON.parse(init.body)
  // (a box that is not ticked is a field that is not there, as Airtable gives a row back)
  const kept = (fields) => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== false && value !== ''))
  if (method === 'POST') return answer({ records: body.records.map((r) => rec(table, kept(r.fields))) })
  if (method === 'PATCH')
    return answer({
      records: body.records.map((r) => {
        const row = rows.find((x) => x.id === r.id)
        for (const [field, value] of Object.entries(r.fields)) {
          if (value === false || value === '' || value === null) delete row.fields[field]
          else row.fields[field] = value
        }
        return row
      }),
    })
  throw new Error(`unexpected ${method}`)
}
const M = F.member
const D = F.domain
const proved = new Date(now - 30 * 864e5).toISOString()
rec(T.members, { [M.name]: 'Olive Owner', [M.email]: 'olive@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Ed Editor', [M.email]: 'ed@example.test', [M.role]: ['Team'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Otto Example', [M.email]: 'otto@example.test', [M.role]: ['Owner'] })
rec(T.members, { [M.name]: 'Lee Example', [M.email]: 'lee@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 1'], [M.confirmed]: proved })
rec(T.members, { [M.email]: 'morgan@example.test', [M.displayName]: 'Morgan Member' })
rec(T.members, { [M.name]: 'Bea Blocked', [M.email]: 'bea@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.blocked, { [F.blocked.entry]: 'bea@example.test' })
const ramp = rec(T.domains, { [D.domain]: 'ramp.com', [D.role]: 'Founder', [D.active]: true, [D.note]: 'Portfolio' })
const fund = rec(T.domains, { [D.domain]: '@FoundersFund.com', [D.active]: true })
const off = rec(T.domains, { [D.domain]: 'anduril.com', [D.role]: 'Investor' })
rec(T.domains, { [D.note]: 'A row with no domain' })

// ---- Asking
let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`)
}
const cookieOf = (email) => sessionCookie(email, 'text').split(';')[0]
const WHO = { olive: cookieOf('olive@example.test'), ed: cookieOf('ed@example.test'), otto: cookieOf('otto@example.test'), lp: cookieOf('lee@example.test'), member: cookieOf('morgan@example.test'), blocked: cookieOf('bea@example.test'), gone: cookieOf('nobody@example.test'), forged: 'shrug_session=bm90LWEtc2Vzc2lvbg.forged' }
const NOBODY_ELSE = [null, 'forged', 'gone', 'member', 'lp', 'otto', 'blocked']
async function ask(who, body) {
  const said = []
  const loud = console.error
  console.error = (...words) => said.push(words.map(String).join(' '))
  try {
    const request = new Request('https://store.test/api/domains', { method: body ? 'POST' : 'GET', headers: { ...(who ? { cookie: WHO[who] } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })
    const res = await (body ? api.POST(request) : api.GET(request))
    const text = await res.text()
    return { status: res.status, text, body: JSON.parse(text), said }
  } finally {
    console.error = loud
  }
}
const before = () => JSON.stringify(tables[T.domains])
const shown = (answered) => answered.body.domains.map((each) => `${each.domain}:${each.role}:${each.active ? 'on' : 'off'}`).join(' | ')

// ---- What a whitelisted domain is
check('a domain is read as it follows the @, in small letters; what is not one is not', S.domainIn(' @Ramp.com ') === 'ramp.com' && S.domainIn('mail.ramp.co.uk') === 'mail.ramp.co.uk' && [' ', 'ramp', 'ramp.', '.com', 'sam@ramp.com', 'ramp .com', 'https://ramp.com', 'ramp.com/x', '-ramp.com', 7, null, `${'a'.repeat(S.MOST_DOMAIN)}.com`].every((not) => S.domainIn(not) === null))
check('one whole address is read in small letters; what is not one is not, and a domain alone is no address', S.addressIn(' Sam@Ramp.com ') === 'sam@ramp.com' && S.addressIn('pat.lee+vip@mail.ramp.co.uk') === 'pat.lee+vip@mail.ramp.co.uk' && ['ramp.com', '@ramp.com', 'sam@', 'sam@ramp', 'sam@@ramp.com', 'sam@x@ramp.com', 'sam lee@ramp.com', 'sam@ramp .com', `${'a'.repeat(65)}@ramp.com`, '', 7, null].every((not) => S.addressIn(not) === null))
check('what can be listed is one address, or a domain; and which of the two a row is, is told by its @', S.listedIn(' Sam@Ramp.com ') === 'sam@ramp.com' && S.listedIn('@Ramp.com') === 'ramp.com' && S.listedIn('sam@ramp') === null && S.listedIn('ramp') === null && S.isAddressListed('sam@ramp.com') && !S.isAddressListed('ramp.com') && !S.isAddressListed('@ramp.com') && S.sameDomain(' SAM@ramp.com', 'sam@ramp.com') && !S.sameDomain('sam@ramp.com', 'ramp.com'))
check('two are the same domain however each is written', S.sameDomain('@Ramp.com', ' ramp.com') && !S.sameDomain('ramp.com', 'notramp.com'))
check('a mailbox anyone can have an address at is one', S.isPublicMail('gmail.com') && S.isPublicMail('@Outlook.com') && S.isPublicMail('icloud.com') && !S.isPublicMail('ramp.com'))
check('its people are made Investors or Founders, and nothing else', S.DOMAIN_MADE.join() === 'Investor,Founder' && S.domainRoleIn('Founder') === 'Founder' && S.domainRoleIn('LP') === null && S.domainRoleIn('Team') === null && S.domainRoleIn('') === null && S.domainRoleOf('') === 'Investor' && S.domainRoleOf('founder') === 'Founder')
check('a note is one line; one too long is not a note', S.domainNoteIn('  Portfolio \n company ') === 'Portfolio company' && S.domainNoteIn('') === '' && S.domainNoteIn(7) === null && S.domainNoteIn('a'.repeat(S.MOST_DOMAIN_NOTE + 1)) === null)

// ---- Who is answered
const start = before()
const refusals = []
for (const who of NOBODY_ELSE) refusals.push({ who, read: await ask(who), write: await ask(who, { op: 'add', domain: 'stripe.com' }) })
check('a visitor, a forged or stale session, a member, an LP, an Owner who is not on the team and someone blocked are each refused, to read and to change, alike', refusals.every((r) => r.read.status === 403 && r.write.status === 403 && r.read.text === refusals[0].read.text && r.write.text === refusals[0].read.text), JSON.stringify(refusals.map((r) => [r.who, r.read.status, r.write.status])))
let got = await ask('ed')
check('an Editor reads the whitelist, and is told that changing it is not theirs', got.status === 200 && !got.body.owner && shown(got) === 'anduril.com:Investor:off | foundersfund.com:Investor:on | ramp.com:Founder:on', got.text)
const edits = [await ask('ed', { op: 'add', domain: 'stripe.com' }), await ask('ed', { op: 'update', id: ramp.id, active: false }), await ask('ed', { op: 'update', id: ramp.id, role: 'Investor' })]
check('…and an Editor’s change is refused as an Owner’s to make', edits.every((r) => r.status === 403 && r.body.error === 'owner'), JSON.stringify(edits.map((r) => r.text)))
check('nothing was changed for any of them', before() === start)

// ---- The list
got = await ask('olive')
check('an Owner is given every row that has a domain, on or off, by name, each as the rule reads it (no Role said is Investor)', got.status === 200 && got.body.owner === true && shown(got) === 'anduril.com:Investor:off | foundersfund.com:Investor:on | ramp.com:Founder:on', got.text)
check('…with its note, and its row’s id', JSON.stringify(got.body.domains.at(-1)) === JSON.stringify({ id: ramp.id, domain: 'ramp.com', role: 'Founder', active: true, note: 'Portfolio' }), JSON.stringify(got.body.domains.at(-1)))

// ---- A domain added
let added = await ask('olive', { op: 'add', domain: ' @Stripe.com ', role: 'Founder', note: ' Portfolio  company ' })
const stripe = tables[T.domains].at(-1)
check('a domain added is a row that is on: in small letters without its @, with the Role chosen and its note on one line', added.status === 200 && stripe.fields[D.domain] === 'stripe.com' && stripe.fields[D.role] === 'Founder' && stripe.fields[D.active] === true && stripe.fields[D.note] === 'Portfolio company' && JSON.stringify(added.body.domain) === JSON.stringify({ id: stripe.id, domain: 'stripe.com', role: 'Founder', active: true, note: 'Portfolio company' }), added.text)
added = await ask('olive', { op: 'add', domain: 'openai.com' })
const openai = tables[T.domains].at(-1)
check('with no Role chosen its people are Investors, and it has no note', added.status === 200 && openai.fields[D.role] === 'Investor' && !(D.note in openai.fields) && added.body.domain.note === '')
check('by the rule the server places an address by, someone at it is on the list from then, as its row says', JSON.stringify(await byDomain('sam@stripe.com')) === '{"roles":["Founder"],"funds":[]}' && JSON.stringify(await byDomain('sam@openai.com')) === '{"roles":["Investor"],"funds":[]}' && (await byDomain('sam@mail.stripe.com')) === null)
const count = tables[T.domains].length
const taken = [await ask('olive', { op: 'add', domain: 'RAMP.com' }), await ask('olive', { op: 'add', domain: '@anduril.com' }), await ask('olive', { op: 'add', domain: 'foundersfund.com' })]
check('one that is listed already, on or off, however it is written, is not listed twice: the answer names the row it is', taken.every((r) => r.status === 409 && r.body.error === 'taken') && taken[0].body.id === ramp.id && taken[1].body.id === off.id && taken[2].body.id === fund.id && tables[T.domains].length === count, JSON.stringify(taken.map((r) => r.text)))
const open = [await ask('olive', { op: 'add', domain: 'gmail.com' }), await ask('olive', { op: 'add', domain: '@Outlook.com' })]
check('a mailbox anyone can have an address at is never listed', open.every((r) => r.status === 400 && r.body.error === 'public') && tables[T.domains].length === count)
const wrong = [await ask('olive', { op: 'add', domain: 'ramp' }), await ask('olive', { op: 'add', domain: 'sam@ramp' }), await ask('olive', { op: 'add' }), await ask('olive', { op: 'add', domain: 'figma.com', role: 'LP' }), await ask('olive', { op: 'add', domain: 'figma.com', role: 'Team' }), await ask('olive', { op: 'add', domain: 'figma.com', note: 'a'.repeat(S.MOST_DOMAIN_NOTE + 1) })]
check('what is neither a domain nor an address, a Role a domain cannot give (no domain makes an LP, or one of the team) and a note too long are each refused, and no row is made', wrong.map((r) => `${r.status} ${r.body.error}`).join(' | ') === '400 domain | 400 domain | 400 domain | 400 role | 400 role | 400 note' && tables[T.domains].length === count, JSON.stringify(wrong.map((r) => r.text)))

// ---- A row changed
let saved = await ask('olive', { op: 'update', id: ramp.id, active: false })
check('switched off, the row stays in Airtable with its box unticked, and lists nobody', saved.status === 200 && saved.body.domain.active === false && tables[T.domains].includes(ramp) && ramp.fields[D.active] !== true && (await byDomain('sam@ramp.com')) === null && !(await domainsNow()).some((each) => each.domain === 'ramp.com'), saved.text)
saved = await ask('olive', { op: 'update', id: ramp.id, active: true, role: 'Investor', note: '' })
check('switched on again, with its people made Investors and its note taken out', saved.status === 200 && ramp.fields[D.active] === true && ramp.fields[D.role] === 'Investor' && saved.body.domain.note === '' && JSON.stringify(await byDomain('sam@ramp.com')) === '{"roles":["Investor"],"funds":[]}', saved.text)
saved = await ask('olive', { op: 'update', id: off.id, active: true })
check('one that was off in Airtable is switched on from here', saved.status === 200 && off.fields[D.active] === true && saved.body.domain.active === true)
saved = await ask('olive', { op: 'update', id: stripe.id, domain: '@Stripe.Dev' })
check('a row’s domain is changed, in small letters without its @; kept as it is, it is not taken by itself', saved.status === 200 && stripe.fields[D.domain] === 'stripe.dev' && (await ask('olive', { op: 'update', id: stripe.id, domain: 'stripe.dev', note: 'kept' })).status === 200 && stripe.fields[D.note] === 'kept')
const clash = [await ask('olive', { op: 'update', id: stripe.id, domain: 'ramp.com' }), await ask('olive', { op: 'update', id: stripe.id, domain: 'gmail.com' }), await ask('olive', { op: 'update', id: stripe.id, domain: 'not a domain' }), await ask('olive', { op: 'update', id: stripe.id, role: 'LP' }), await ask('olive', { op: 'update', id: stripe.id, active: 'yes' })]
check('it is not given another row’s domain, a public mailbox, what is not a domain, a Role a domain cannot give, or a switch that is not on or off; and nothing of it is changed', clash.map((r) => `${r.status} ${r.body.error}`).join(' | ') === '409 taken | 400 public | 400 domain | 400 role | 400 asked' && stripe.fields[D.domain] === 'stripe.dev' && stripe.fields[D.role] === 'Founder' && stripe.fields[D.active] === true, JSON.stringify(clash.map((r) => r.text)))
const patched = asked.filter((line) => line === 'PATCH domains').length
saved = await ask('olive', { op: 'update', id: stripe.id })
check('nothing asked for is nothing written', saved.status === 200 && asked.filter((line) => line === 'PATCH domains').length === patched)
const others = [await ask('olive', { op: 'update', id: 'rec00000000000000', active: false }), await ask('olive', { op: 'update', id: 'not-an-id', active: false }), await ask('olive', { op: 'update', active: false })]
check('a row that is not there, and an id that is not one, are “gone”', others.every((r) => r.status === 404 && r.body.error === 'gone'))
const what = [await ask('olive', { op: 'delete', id: ramp.id }), await ask('olive', { op: 'remove', id: ramp.id }), await ask('olive', {})]
check('there is no deleting: an op it does not know is refused, and every row is still there', what.every((r) => r.status === 400 && r.body.error === 'asked') && [ramp, fund, off, stripe, openai].every((each) => tables[T.domains].includes(each)) && tables[T.domains].length === count)

// ---- One address (Dom, 9 Dec: "Change to Domain or Email … add functionality for specific email addresses")
added = await ask('olive', { op: 'add', domain: ' Pat@Gmail.com ', role: 'Founder', note: 'Angel' })
const pat = tables[T.domains].at(-1)
check('one address is added as a domain is: a row that is on, the whole address in small letters where a domain’s has the domain; and one at a mailbox anyone can have an address at is taken, being one person’s', added.status === 200 && tables[T.domains].length === count + 1 && pat.fields[D.domain] === 'pat@gmail.com' && pat.fields[D.role] === 'Founder' && pat.fields[D.active] === true && JSON.stringify(added.body.domain) === JSON.stringify({ id: pat.id, domain: 'pat@gmail.com', role: 'Founder', active: true, note: 'Angel' }), added.text)
check('it lists that address, as its row says, and no other at its domain', JSON.stringify(await byDomain('PAT@gmail.com')) === '{"roles":["Founder"],"funds":[]}' && (await byDomain('pat2@gmail.com')) === null && (await byDomain('pat@googlemail.com')) === null && (await byDomain('xpat@gmail.com')) === null)
added = await ask('olive', { op: 'add', domain: 'sam@ramp.com', role: 'Founder' })
const sam = tables[T.domains].at(-1)
check('an address at a domain that is listed too goes by its own row; the rest of the domain by the domain’s', added.status === 200 && sam.fields[D.domain] === 'sam@ramp.com' && JSON.stringify(await byDomain('sam@ramp.com')) === '{"roles":["Founder"],"funds":[]}' && JSON.stringify(await byDomain('kit@ramp.com')) === '{"roles":["Investor"],"funds":[]}')
const twice = [await ask('olive', { op: 'add', domain: 'SAM@Ramp.com' }), await ask('olive', { op: 'update', id: pat.id, domain: 'sam@ramp.com' }), await ask('olive', { op: 'add', domain: 'sam@ramp' }), await ask('olive', { op: 'add', domain: 'sam@x@ramp.com' }), await ask('olive', { op: 'update', id: pat.id, domain: 'pat lee@gmail.com' })]
check('an address is not listed twice, however it is written, and what is not a whole address is refused', twice.map((r) => `${r.status} ${r.body.error}`).join(' | ') === '409 taken | 409 taken | 400 domain | 400 domain | 400 domain' && twice[0].body.id === sam.id && tables[T.domains].length === count + 2 && pat.fields[D.domain] === 'pat@gmail.com', JSON.stringify(twice.map((r) => r.text)))
saved = await ask('olive', { op: 'update', id: sam.id, active: false })
check('switched off, an address’s row lists nobody: they go by their domain again, where that is listed', saved.status === 200 && sam.fields[D.active] !== true && JSON.stringify(await byDomain('sam@ramp.com')) === '{"roles":["Investor"],"funds":[]}')
saved = await ask('olive', { op: 'update', id: pat.id, domain: 'Pat@Proton.me', role: 'Investor' })
check('a row’s address is changed as its domain is; and a row may be turned from an address to a domain', saved.status === 200 && pat.fields[D.domain] === 'pat@proton.me' && (await byDomain('pat@gmail.com')) === null && JSON.stringify(await byDomain('pat@proton.me')) === '{"roles":["Investor"],"funds":[]}' && (await ask('olive', { op: 'update', id: pat.id, domain: 'proton.me' })).body.error === 'public' && (await ask('olive', { op: 'update', id: pat.id, domain: 'figma.com' })).status === 200 && pat.fields[D.domain] === 'figma.com' && JSON.stringify(await byDomain('anyone@figma.com')) === '{"roles":["Investor"],"funds":[]}', saved.text)

got = await ask('ed')
check('the list as it stands, to whoever of the team reads it next', shown(got) === 'anduril.com:Investor:on | figma.com:Investor:on | foundersfund.com:Investor:on | openai.com:Investor:on | ramp.com:Investor:on | sam@ramp.com:Founder:off | stripe.dev:Founder:on', shown(got))

console.log(failed ? `\n${failed} failed` : '\nall passed')
rmSync(out, { recursive: true, force: true })
process.exit(failed ? 1 : 0)
