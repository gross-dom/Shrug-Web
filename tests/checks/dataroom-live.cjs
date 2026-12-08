// The dataroom as the real site is built (VITE_ACCOUNT=live, VITE_DATAROOM=1), against a stand-in for its server
// that answers as store/api does where DATAROOM=1: nobody is told anything until they are in (every door but
// the open ones answers 401), an address that is not invited is sent nothing and told it has asked for access,
// one that is invited is emailed six digits, and whoever is in is told their desk with who they are. The demo's
// side of the same is dataroom.cjs; the server's own doors, store/tests/dataroom.mjs.
//
// Held here: on load the page shows the logged-out screen with no desk under it, and what the server refuses
// while nobody is in breaks nothing; Log In sends the address once, and where the server answers that it is not
// invited the button becomes Requested Access with no code asked for (Dom, 8 Dec); a reload is the first screen
// again; a wrong code is said to be wrong; someone taken off the list while their code was on its way is told
// they have asked; someone invited is let in, nobody is asked for a phone number though the server says theirs
// is missing, what is published is asked for again once they are in, their desk is without the apps the server
// hides from them and has their folder, and its PDF is read from the server as theirs; Log Out tells the
// server, and is the logged-out screen again.
//   node dataroom-live.cjs http://127.0.0.1:4386/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = '.wf[data-app="room"]'
const P = '.wf[data-app="preview"]'

/** A PDF of one page that says a word, with its table of where things are worked out. */
function pdfOf(word) {
  const stream = `BT /F1 28 Tf 72 700 Td (${word}) Tj ET`
  const parts = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${stream.length}>>\nstream\n${stream}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
  ]
  let out = '%PDF-1.4\n'
  const at = []
  parts.forEach((part, i) => {
    at.push(out.length)
    out += `${i + 1} 0 obj\n${part}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${parts.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${parts.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

const OPEN = ['start', 'verify', 'store', 'signout', 'dataroom', 'event', 'emails', 'stripe']
const FOLDER = { name: 'For Morgan', readme: 'Morgan, this folder is yours.\n\nThe deck is in it. Ask us anything.', files: [{ id: 'attDeck00000000001', name: 'Deck.pdf', size: 120000 }] }
const MEMBER = { id: 'rec1', name: 'Morgan Member', first: 'Morgan', email: 'invited@example.com', points: 0, roles: [], funds: [], picture: null, tier: '', number: '', since: null, reason: null, emails: false, shipTo: '' }

/** Someone invited when their six digits are sent, and taken off the list before they come back. */
const LATE = 'late@example.com'
/** One of the team whom the server lets in by the address alone (store/api/start.ts, NO_CODE_FOR: for the days
 * the code's email cannot reach them. Dom, 8 Dec: "Just allow [one of the team's addresses] so that he can log in
 * using that email (which he owns)"). */
const NAMED = 'named@example.com'

/** The stand-in for the dataroom's server. */
function server() {
  const s = { in: false, started: [], requests: [], asked: [] }
  s.route = async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const name = url.pathname.split('/').pop()
    const json = (answer, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'cache-control': 'no-store' }, body: JSON.stringify(answer) }).catch(() => {})
    const body = () => { try { return JSON.parse(request.postData() || '{}') } catch { return {} } }
    s.asked.push({ name, method: request.method(), in: s.in, query: url.search })
    // (the gate: api/[name].ts, `mayAsk`)
    if (!s.in && !OPEN.includes(name)) return json({ error: 'anon' }, 401)
    if (name === 'store') {
      if (s.in) return json({ status: 'member', member: MEMBER, needs: { phone: true, profile: false }, via: 'inbox', orders: [], products: [], updates: [], stripeKey: '', promos: true, prices: {}, listing: null, hidden: ['mail', 'investors'], dataroom: { folder: FOLDER } })
      return json({ status: 'visitor', locked: true, products: [], updates: [], hidden: [] })
    }
    // (api/start.ts: six digits to someone invited; anyone else has asked for access, and is sent nothing)
    if (name === 'start') {
      const email = String(body().email ?? '').toLowerCase()
      s.started.push(email)
      if (email === NAMED) return (s.in = true), json({ ok: true, step: 'in', status: 'member', dataroom: { folder: null } })
      if (email === MEMBER.email || email === LATE) return json({ ok: true, step: 'inbox', resendIn: 30 })
      if (!s.requests.includes(email)) s.requests.push(email)
      return json({ ok: true, step: 'requested' })
    }
    if (name === 'verify') {
      const asked = body()
      if (asked.code === '000000') return json({ error: 'wrong', left: 4 }, 400)
      if (asked.email === MEMBER.email) return (s.in = true), json({ ok: true, status: 'member', made: false, dataroom: { folder: FOLDER } })
      if (asked.email === LATE) return s.requests.push(LATE), json({ ok: true, step: 'requested' })
      return json({ error: 'expired' }, 400)
    }
    if (name === 'dataroom' && request.method() === 'POST') return json({ error: 'forbidden' }, 403)
    if (name === 'dataroom') {
      if (!s.in) return json({ error: 'anon' }, 401)
      if (url.searchParams.get('file') !== FOLDER.files[0].id) return json({ error: 'no-file' }, 404)
      return route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'cache-control': 'private, no-store' }, body: pdfOf('Deck') }).catch(() => {})
    }
    if (name === 'signout') return (s.in = false), json({ ok: true })
    return json({})
  }
  s.while = (inside) => s.asked.filter((one) => one.in === inside)
  return s
}

;(async () => {
  const browser = await A.launch()
  const api = server()
  const t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  const p = t.page
  await t.ctx.route('**/api/**', api.route)

  const lock = () =>
    p.evaluate(() => {
      const el = document.querySelector('.lock:not([data-out])')
      const text = (q) => el?.querySelector(q)?.textContent.trim() ?? null
      return { there: !!el, desk: document.querySelectorAll('.os__desk, .dock, .menubar, .wf, .ph, [data-desk]').length, name: text('.lock__name'), hint: text('.lock__hint'), bad: !!el?.querySelector('.lock__hint[data-bad]'), said: text('.lock__said'), field: el?.querySelector('.lock__field input')?.getAttribute('placeholder') ?? null, typed: el?.querySelector('.lock__field input')?.value ?? null, code: !!el?.querySelector('.lock__code'), ask: text('.lock__ask'), askOff: el?.querySelector('.lock__ask')?.disabled ?? null, note: text('.lock__note') }
    })
  const prove = async (email, code = '123456') => {
    await p.locator('.lock__field input[type=email]').fill(email)
    await p.keyboard.press('Enter')
    await p.waitForSelector('.lock__code', { timeout: 8000 })
    await p.waitForTimeout(350)
    await p.keyboard.type(code)
    await p.waitForTimeout(1300)
  }

  // ---- On load
  await p.goto(BASE, { waitUntil: 'load', timeout: 90000 })
  await p.waitForSelector('.lock', { timeout: 20000 })
  await p.waitForTimeout(1500)
  let s = await lock()
  check('on load there is the logged-out screen, with no desk under it, and no word of a demo', s.there && s.name === 'Shrug VIP' && s.field === 'Email' && s.ask === 'Request Access' && s.desk === 0 && s.note === null, JSON.stringify(s))
  check('the page has asked the server who is here', api.asked.some((one) => one.name === 'store'))
  // What the page says of itself to whoever is sent a link to it, or comes crawling: its name, and not to list it
  const head = await p.evaluate(() => {
    const of = (q) => document.head.querySelector(q)?.getAttribute('content') ?? null
    return { robots: of('meta[name="robots"]'), title: of('meta[property="og:title"]'), says: of('meta[name="description"]') ?? of('meta[property="og:description"]'), picture: of('meta[property="og:image"]'), h1: document.querySelector('header.sr-only h1')?.textContent ?? null }
  })
  check('the page asks not to be listed, a link to it unfolds into its name alone, and its heading is the dataroom’s', /noindex/.test(head.robots ?? '') && head.title === 'Shrug Dataroom' && head.says === null && head.picture === null && head.h1 === 'Shrug Dataroom', JSON.stringify(head))
  const shut = api.while(false).filter((one) => !OPEN.includes(one.name)).map((one) => one.name)
  check('whatever the server refused while nobody was in has broken nothing: the screen is there to log in at', s.there && s.field === 'Email', `refused: ${[...new Set(shut)].join(' ') || 'nothing asked'}`)

  // ---- An address that is not invited: Log In becomes Requested Access
  await p.locator('.lock__ask').click()
  await p.waitForTimeout(250)
  await p.locator('.lock__field input[type=email]').fill('Stranger@Example.com')
  await p.waitForTimeout(150)
  s = await lock()
  check('Request Access pressed and an address typed: the button is Log In, and the server has not been sent anything yet', s.ask === 'Log In' && api.started.length === 0, JSON.stringify({ ask: s.ask, started: api.started }))
  await p.locator('.lock__ask').click()
  await p.waitForTimeout(1200)
  s = await lock()
  check('Log In sends the address once; the server answers that it is not invited, and the button is Requested Access, with no code asked for', api.started.join() === 'stranger@example.com' && api.requests.join() === 'stranger@example.com' && s.ask === 'Requested Access' && s.askOff === true && s.hint === '' && !s.code && !s.bad && s.name === 'Shrug VIP' && s.desk === 0, JSON.stringify({ s, started: api.started }))
  check('…nothing else was asked of the server for it: no code, and nothing put to the list’s own door', !api.asked.some((one) => one.name === 'verify' || (one.name === 'dataroom' && one.method === 'POST')))
  await p.keyboard.press('Enter')
  await p.waitForTimeout(500)
  check('Return on an address that has asked sends nothing again', api.started.length === 1, api.started.join())
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector('.lock', { timeout: 20000 })
  await p.waitForTimeout(1500)
  s = await lock()
  check('a reload is the first screen again, with no desk', s.field === 'Email' && s.typed === '' && s.name === 'Shrug VIP' && s.ask === 'Request Access' && s.desk === 0, JSON.stringify(s))

  // ---- Six digits: taken off the list while they were on their way, and a wrong code
  await prove(LATE)
  s = await lock()
  check('a right code from someone taken off the list since it was sent lets nobody in: the button says they have asked', s.field === 'Email' && s.typed === LATE && s.ask === 'Requested Access' && s.hint === '' && s.desk === 0 && api.in === false, JSON.stringify(s))
  await prove(MEMBER.email, '000000')
  s = await lock()
  check('a wrong code is said to be wrong, as the server says it', s.code && s.bad && /Four tries left/.test(s.hint ?? ''), JSON.stringify({ hint: s.hint, bad: s.bad }))

  // ---- Someone invited
  const before = api.asked.length
  await p.keyboard.type('123456')
  await p.waitForTimeout(1300)
  await p.waitForSelector('.dock', { timeout: 20000 })
  await p.waitForSelector('.lock', { state: 'detached', timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(2200)
  check('someone invited is let in: the screen lifts off, and the desk is there', (await p.locator('.lock').count()) === 0 && (await p.locator('.dock').count()) === 1)
  check('nobody is asked for a phone number, though the server says theirs is missing', (await p.locator('.account').count()) === 0)
  const since = api.asked.slice(before).filter((one) => one.in)
  check('once in, what is published is asked for again', since.some((one) => one.name === 'content'), [...new Set(since.map((one) => one.name))].join(' '))
  await A.apps(p)
  const reach = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-dock-app]')].map((el) => el.dataset.dockApp).concat([...document.querySelectorAll('[data-desk]')].map((el) => el.dataset.desk), [...document.querySelectorAll('.appsp__app[data-apps]')].map((el) => el.dataset.apps)))])
  await A.appsAway(p)
  check('their desk is without the apps the server hides from them, and has their folder under its name', !reach.includes('mail') && !reach.includes('investors') && reach.includes('messages') && (await p.locator('[data-desk="room"]').textContent()).trim() === 'For Morgan', reach.join(' '))
  await p.locator('[data-desk="room"]').dblclick({ timeout: 4000 }).catch(() => p.locator('[data-desk="room"]').dispatchEvent('dblclick'))
  await p.waitForSelector(`${W}[data-open]`, { timeout: 8000 })
  await p.waitForTimeout(600)
  const items = await p.evaluate((W) => [...document.querySelectorAll(`${W} .bench__item`)].map((b) => b.querySelector('.bench__name').textContent).join(' | '), W)
  check('the folder has its README and its PDF', items === 'README | Deck.pdf', items)
  await p.locator(`${W} [data-room="${FOLDER.files[0].id}"]`).click()
  await p.waitForSelector(`${P}[data-open]`, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(2500)
  const pdf = await p.evaluate((P) => { const w = document.querySelector(P); return { open: !!w?.hasAttribute('data-open'), text: (w?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 120) } }, P)
  const read = api.asked.find((one) => one.name === 'dataroom' && one.method === 'GET' && one.in)
  check('its PDF is read from the server as theirs, and opens in Preview', pdf.open && /Deck\.pdf/.test(pdf.text) && /1 page/.test(pdf.text) && !!read && /file=attDeck00000000001/.test(read.query) && /view=1/.test(read.query) && !/as=/.test(read.query), JSON.stringify({ pdf, read }))

  // ---- Log Out
  const outs = api.asked.filter((one) => one.name === 'signout').length
  await p.evaluate(() => { try { localStorage.setItem('shrug:check-kept', '1') } catch {} })
  await p.locator('.menubar__login').click()
  await p.locator('.account__row', { hasText: 'Log Out' }).click()
  await p.waitForSelector('.lock:not([data-out]) .lock__field input[type=email]', { timeout: 15000 })
  await p.waitForTimeout(900)
  s = await lock()
  const kept = await p.evaluate(() => { try { return localStorage.getItem('shrug:check-kept') } catch { return 'unreadable' } })
  check('Log Out tells the server, forgets what this browser kept, and is the logged-out screen again', api.in === false && api.asked.filter((one) => one.name === 'signout').length === outs + 1 && kept === null && s.there && s.name === 'Shrug VIP' && s.ask === 'Request Access' && s.desk === 0, JSON.stringify({ s, kept, in: api.in }))

  // ---- Someone the server lets in by the address alone: no six digits are asked of them
  const verifies = api.asked.filter((one) => one.name === 'verify').length
  await p.locator('.lock__field input[type=email]').fill(NAMED)
  await p.keyboard.press('Enter')
  await p.waitForSelector('.dock', { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(1200)
  s = await lock()
  check('an address the server lets in by itself is in at once: the six digits are never asked for, nothing is sent to be checked, and the desk is there', !s.there && s.desk > 0 && api.in === true && api.started.at(-1) === NAMED && api.asked.filter((one) => one.name === 'verify').length === verifies && (await p.locator('.lock__code').count()) === 0, JSON.stringify({ s, started: api.started.at(-1) }))

  // (a browser says of every 401 that a resource failed to load: that is the gate, answering as it should)
  const errors = A.realErrors(t.errors).filter((said) => !/status of 40[01]/.test(said))
  check('nothing went wrong on the page', errors.length === 0, errors.slice(0, 4).join(' ; ').slice(0, 500))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e)
  process.exit(1)
})
