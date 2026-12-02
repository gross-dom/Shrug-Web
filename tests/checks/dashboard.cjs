// The Dashboard, and what is counted for it (Dom, 1 Dec: "How are we tracking people using the product? What
// are they doing? How do we look at this? Can we build a basic dashboard for tracking all the important
// product bits?").
//
// What people do is counted by one function at the one place each thing happens (src/os/track.ts; the list of
// what is counted is store/shared/events.ts). In the demo the count is kept in the browser that did it and
// goes nowhere; the Dashboard (src/apps/Dashboard.tsx) shows it, to Shrug's team and to nobody else. In the
// demo the team is an address that begins "team".
//
// Held here: the Dashboard is not on the desk, in the Dock or in any menu, and its address is turned away
// politely, for a visitor and for a member; it opens for the team, from their account's sheet and by its
// address; what is done on the desk (and on a phone) is counted, and the Dashboard shows the count as it
// grows; an order is counted from the store's own record of it; nothing counted holds an address, a name or
// anything typed, and nothing is sent anywhere; a browser that asks not to be tracked has nothing recorded;
// with ?sample every card has its figures and its charts are drawn, labelled as sample and kept nowhere, and
// the range switch changes them; the window passes axe, light and dark, and is worked from the keyboard.
// (This is the window, and the demo. On the real site the figures are the server's: who it answers, and that
// its sums are the page's own, is held by store/tests/dashboard.mjs.)
//   node dashboard.cjs http://127.0.0.1:4306/
const A = require('./lib.cjs')
const path = require('path')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const WIN = (app) => `.wf[data-app="${app}"]`
const D = WIN('dashboard')
/** Where the demo keeps what it has counted (src/os/track.ts). */
const KEPT = 'shrug:events.v1'
const TEAM = { email: 'team@example.com', name: 'Tess Team', phone: '4155550151' }
const MEMBER = { email: 'member@example.com', name: 'Morgan Member', phone: '4155550152' }
const SAYS = 'This browser’s own activity. The live site will show everyone’s.'
const AXE = (() => {
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()

;(async () => {
  const browser = await A.launch()
  /** What this browser has counted, as it is kept. */
  const kept = (p) => p.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]'), KEPT)
  /** How many of them are one event, saying this. */
  const of = (events, name, says = {}) => events.filter((e) => e.event === name && Object.entries(says).every(([k, v]) => (k in e ? e[k] : (e.props ?? {})[k]) === v)).length
  /** A figure as a number: the first there is in what a card says ("$1,660" is 1660; "703 things counted in 7 days" is 703). */
  const n = (text) => Number((String(text ?? '').match(/\d[\d,]*(\.\d+)?/) ?? ['x'])[0].replace(/,/g, ''))
  /** Every figure the Dashboard shows, by its card and its name. */
  const figures = (p) => p.evaluate((D) => Object.fromEntries([...document.querySelectorAll(`${D} [data-figure]`)].map((el) => [`${el.closest('[data-card]').dataset.card}/${el.dataset.figure}`, (el.querySelector('b') ?? el).textContent.trim()])), D)
  /** What its charts have drawn. */
  const drawn = (p) =>
    p.evaluate((D) => {
      const count = (card, sel) => document.querySelectorAll(`${D} [data-card="${card}"] ${sel}`).length
      return { desktop: count('visits', '[data-bar="desktop"]'), phone: count('visits', '[data-bar="phone"]'), places: count('visits', 'svg rect[fill="transparent"]'), apps: count('apps', '[data-bar]'), members: count('accounts', '.dash-ranked [data-bar]'), store: count('store', '[data-bar]'), survey: count('survey', '[data-bar]'), lines: [...document.querySelectorAll(`${D} [data-line]`)].filter((line) => (line.getAttribute('d') || '').split('L').length > 5).length, legend: [...document.querySelectorAll(`${D} .dash-legend li`)].map((li) => li.textContent.trim()).join(' | ') }
    }, D)
  const sheetRows = async (p) => {
    await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
    const rows = await p.evaluate(() => [...document.querySelectorAll('.account__row')].map((r) => r.firstChild.textContent.trim()).join(' | '))
    await p.keyboard.press('Escape'); await p.waitForTimeout(300)
    return rows
  }
  /** Logs in with an address nobody has: its inbox's six digits (every address is proved before a number is asked:
   * Dom, 1 Dec), a number, six digits, a name. */
  const logIn = async (p, who) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account input[type=email]').fill(who.email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(who.phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(who.name)
    await p.locator('.account__go').click(); await p.waitForTimeout(1300)
  }
  const fromSheet = async (p) => {
    await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
    await p.locator('.account__row', { hasText: 'Open Dashboard' }).click()
    await p.waitForSelector(`${D}[data-open] .dash-grid`, { timeout: 15000 })
    await p.waitForTimeout(900)
  }
  /** Where the Dashboard is on the desk for whoever is here: its icon, its place in the Dock, its icon in Apps (or in 2002's Bench), its name in a menu, its window. */
  const whereabouts = (p) =>
    p.evaluate((D) => ({
      desk: document.querySelectorAll('[data-desk="dashboard"]').length,
      dock: document.querySelectorAll('.dock [data-dock-app="dashboard"], .dock [data-dock-min="dashboard"]').length,
      bench: document.querySelectorAll('[data-bench="dashboard"], [data-apps="dashboard"]').length,
      menus: [...document.querySelectorAll('.menubar .menu__label, .account__row')].filter((el) => /dashboard/i.test(el.textContent)).length,
      open: !!document.querySelector(`${D}[data-open]`),
      drawn: document.querySelectorAll(`${D} .dash-grid, ${D} [data-figure]`).length,
    }), D)
  const nowhere = (w) => w.desk === 0 && w.dock === 0 && w.bench === 0 && w.menus === 0 && !w.open && w.drawn === 0
  const note = (p) => p.evaluate(() => document.querySelector('[data-turned-away="dashboard"] [role="status"]')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null)
  /** Whether what was counted says who did it: an address, a name, a number, or anything it has no place for. */
  const personal = (events, words) => {
    // (the time apart, which is a long number and could hold any short one by chance)
    const text = JSON.stringify(events.map(({ at, ...rest }) => rest))
    const keys = new Set(['event', 'at', 'level', 'layout', 'props'])
    const odd = events.filter((e) => Object.keys(e).some((k) => !keys.has(k)) || !Number.isFinite(e.at) || !['visitor', 'member', 'whitelisted', 'lp'].includes(e.level) || !['desktop', 'phone'].includes(e.layout) || Object.values(e.props ?? {}).some((v) => !['string', 'number', 'boolean'].includes(typeof v) || (typeof v === 'string' && !/^[a-z0-9]{1,12}$/.test(v))))
    return { odd: odd.length, found: ['@', ...words].filter((word) => text.toLowerCase().includes(word.toLowerCase())) }
  }
  const axe = async (p) => {
    await p.addScriptTag({ path: AXE }).catch(() => {})
    return p.evaluate(async (D) => { const r = await window.axe.run(document.querySelector(D), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((node) => node.target.join(' ')).join(' ; ')}`) }, D)
  }
  /** Everything a page asked of anywhere that was not just reading the site's own files. */
  const posted = (p) => {
    const seen = []
    p.on('request', (r) => (r.method() !== 'GET' || /\/api\//.test(new URL(r.url()).pathname)) && seen.push(`${r.method()} ${r.url().slice(0, 90)}`))
    return seen
  }

  // ======== a visitor
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1800)
  let where = await whereabouts(p)
  check('a visitor: the Dashboard is nowhere to be found: no icon on the desk, none in the Dock, none in Apps, no item in any menu, and its window is shut and empty', nowhere(where), JSON.stringify(where))
  let events = await kept(p)
  check('a visitor: the visit is counted as it begins, once: on the desktop, in today’s dress, by a visitor', of(events, 'visit') === 1 && of(events, 'visit', { layout: 'desktop', level: 'visitor', era: 'now' }) === 1, JSON.stringify(events))
  await p.locator('.dock [data-dock-app="finder"]').click(); await p.waitForTimeout(900)
  await p.locator('.dock [data-dock-app="notes"]').click(); await p.waitForTimeout(900)
  await p.locator('.dock [data-dock-app="finder"]').click(); await p.waitForTimeout(600)
  events = await kept(p)
  check('a visitor: each app opened is counted, by which it was; one already open and only brought to the front is not counted again', of(events, 'app_opened') === 2 && of(events, 'app_opened', { app: 'finder' }) === 1 && of(events, 'app_opened', { app: 'notes' }) === 1, JSON.stringify(events.filter((e) => e.event === 'app_opened')))
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(2200)
  events = await kept(p)
  check('a visitor: a reload is the same visit, and the windows it brings back were not opened again: nothing more is counted', of(events, 'visit') === 1 && of(events, 'app_opened') === 2, JSON.stringify(events.map((e) => e.event)))
  await p.goto(`${BASE}?still&empty&open=dashboard`, { waitUntil: 'load' }); await p.waitForTimeout(2600)
  where = await whereabouts(p)
  let said = await note(p)
  check('a visitor: asked for by its address (?open=dashboard), it does not open, and a note in the corner of the screen says whose it is, politely', nowhere(where) && said === 'Dashboard is Shrug’s own / It opens for Shrug’s team.', JSON.stringify({ where, said }))
  check('a visitor: …and nothing else comes of it: Log In is not let down, and no other window opens in its place', (await p.locator('.account').count()) === 0 && (await p.locator('.wf[data-open]').count()) === 0, String(await p.locator('.wf[data-open]').count()))
  events = await kept(p)
  check('a visitor: coming to the site again by an address is a visit begun, and the Dashboard that did not open is not an app opened', of(events, 'visit') === 2 && of(events, 'app_opened', { app: 'dashboard' }) === 0, JSON.stringify(events.map((e) => e.event)))
  await p.waitForTimeout(5200)
  check('a visitor: the note goes by itself', (await note(p)) === null, String(await note(p)))
  await t.ctx.close()

  // ======== a member
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await logIn(p, MEMBER)
  let rows = await sheetRows(p)
  where = await whereabouts(p)
  check('a member: logged in, the Dashboard is still nowhere: their sheet has no row for it', nowhere(where) && rows === 'Open My VIP | Edit Name and Picture… | Change Era (Beta) | Log Out', JSON.stringify({ where, rows }))
  events = await kept(p)
  check('a member: Log In begun is counted once, while they were a visitor, and the account made is counted as a member’s', of(events, 'login_begun') === 1 && of(events, 'login_begun', { level: 'visitor' }) === 1 && of(events, 'account_made') === 1 && of(events, 'account_made', { level: 'member' }) === 1 && of(events, 'logged_in') === 0, JSON.stringify(events.map((e) => `${e.event}:${e.level}`)))
  await p.goto(`${BASE}?still&empty&open=dashboard`, { waitUntil: 'load' }); await p.waitForTimeout(2600)
  where = await whereabouts(p)
  said = await note(p)
  check('a member: its address is turned away for them as it is for a visitor, with the same note', nowhere(where) && said === 'Dashboard is Shrug’s own / It opens for Shrug’s team.', JSON.stringify({ where, said }))
  // (logged out, and in again: an account that exists is logged in to, not made)
  await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
  await p.locator('.account__row', { hasText: 'Log Out' }).click(); await p.waitForTimeout(900)
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill(MEMBER.email)
  await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1800)
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  events = await kept(p)
  check('a member: logging in again to the account they have is counted as a log-in, not as another account made', of(events, 'logged_in') === 1 && of(events, 'logged_in', { level: 'member' }) === 1 && of(events, 'account_made') === 1 && of(events, 'login_begun') === 2, JSON.stringify(events.map((e) => `${e.event}:${e.level}`)))
  let about = personal(events, ['member@', 'example.com', 'Morgan', '4155550152', '5550152'])
  check('a member: nothing counted says who they are: no address, no name, no number, and nothing an event has no place for', about.odd === 0 && about.found.length === 0, JSON.stringify(about))
  await t.ctx.close()

  // ======== the team
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  const asked = posted(p)
  await p.waitForTimeout(1600)
  await logIn(p, TEAM)
  rows = await sheetRows(p)
  where = await whereabouts(p)
  check('the team (in the demo, an address that begins “team”): their sheet has Open Dashboard, under Open My VIP; it is still not on the desk, in the Dock or in Apps', rows === 'Open My VIP | Open Dashboard | Edit Name and Picture… | Change Era (Beta) | Log Out' && where.desk === 0 && where.dock === 0 && where.bench === 0 && !where.open, JSON.stringify({ rows, where }))
  await fromSheet(p)
  let head = await p.evaluate((D) => ({ title: document.querySelector(`${D} .ss-window__title`)?.textContent.trim(), says: document.querySelector(`${D} .dash-says`)?.textContent.trim(), range: [...document.querySelectorAll(`${D} .dash-range button`)].map((b) => `${b.textContent.trim()}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`).join(' | '), cards: [...document.querySelectorAll(`${D} [data-card] h2`)].map((h) => h.textContent.trim()).join(' | '), front: document.querySelector('.wf[data-active]')?.dataset.app }), D)
  check('the team: Open Dashboard opens it, in front; its first line says in plain words whose figures these are, so that nobody takes them for the site’s', head.title === 'Dashboard' && head.front === 'dashboard' && head.says === SAYS, JSON.stringify(head))
  check('the team: it has a switch for the range (today, seven days, thirty), on seven days to begin with, and a card for each thing it counts', head.range === 'Today | 7 days* | 30 days' && head.cards === 'Visits | Apps opened | Accounts made | The store | Latest | Codes and referrals | Investor questions | Updates opened | Photos', JSON.stringify(head))
  const docked = await p.evaluate(() => { const icon = document.querySelector('.dock [data-dock-app="dashboard"]'); return icon ? { guest: icon.hasAttribute('data-guest'), open: icon.hasAttribute('data-open'), says: icon.getAttribute('aria-label') } : null })
  check('the team: while it is open it is in the Dock as Preview is, after the rule', !!docked && docked.guest && docked.open && docked.says === 'Dashboard: What people do here, counted', JSON.stringify(docked))
  let fig = await figures(p)
  let empty = await p.evaluate((D) => [...document.querySelectorAll(`${D} .dash-empty`)].map((el) => `${el.closest('[data-card]').dataset.card}: ${el.textContent.trim()}`), D)
  check('the team: it counts this browser’s own: one visit, none on a phone, one account made (their own), one member', fig['visits/visits'] === '1' && fig['visits/phone'] === '0' && fig['accounts/made'] === '1' && fig['accounts/member'] === '1' && fig['accounts/whitelisted'] === '0' && fig['accounts/lp'] === '0', JSON.stringify(fig))
  check('the team: opening the Dashboard is not itself counted, so no app has been opened yet; and where there is nothing yet a card says what will appear in it, and no figure is made up', fig['apps/apps'] === '0' && fig['store/dollars'] === '$0' && fig['store/orders'] === '0' && fig['updates/updates'] === '0' && empty.some((e) => e === 'apps: The apps people open will be listed here, the most opened first.') && empty.some((e) => /^store: Chairs, art and books will each have a line here/.test(e)), JSON.stringify({ fig, empty }))

  // ---- what is done on the desk is counted, and the Dashboard counts it as it happens
  await p.locator('.dock [data-dock-app="finder"]').click(); await p.waitForTimeout(900)
  await p.locator('.dock [data-dock-app="notes"]').click(); await p.waitForTimeout(1100)
  fig = await figures(p)
  let latest = await p.evaluate((D) => [...document.querySelectorAll(`${D} .dash-events li`)].map((li) => li.innerText.replace(/\s*\n\s*/g, ' / ')), D)
  check('the team: two apps opened on the desk, and the Dashboard, still open behind them, has counted both, each by name with its bar', fig['apps/apps'] === '2' && fig['apps/finder'] === '1' && fig['apps/notes'] === '1' && (await drawn(p)).apps === 2, JSON.stringify(fig))
  check('the team: the latest of what was done is listed newest first: what it was, when, at what level and on which layout', /^Opened Notes \/ \d{1,2}:\d\d [AP]M · Member · Desktop$/.test(latest[0] ?? '') && /^Opened Portfolio \//.test(latest[1] ?? '') && latest.some((l) => /^Made an account \//.test(l)) && latest.some((l) => /^A visit began \/ .* · Visitor · Desktop$/.test(l)), JSON.stringify(latest))
  // (a product looked at in Own, its checkout begun, and it bought)
  await p.locator('.dock [data-dock-app="store"]').click()
  const f = p.frameLocator(`${WIN('store')} iframe.storewin__frame`)
  await f.locator('.ui-prod').first().waitFor({ timeout: 30000 })
  await p.waitForTimeout(600)
  await f.locator('.ui-prod').first().click()
  // (a piece's page opens with its slider at VIP and no button: it is taken to Acrylic, which is the same product
  // as the page opened on, so nothing more is counted as looked at. store-window.cjs holds the slider)
  await A.slideTo(f, 'Acrylic')
  await p.waitForTimeout(900)
  events = await kept(p)
  fig = await figures(p)
  check('the team: a piece looked at in Own is counted as art looked at, and the store’s card has a line for it', of(events, 'product_viewed') === 1 && of(events, 'product_viewed', { kind: 'art', layout: 'desktop' }) === 1 && fig['store/art-viewed'] === '1' && fig['store/art-checkout'] === '0' && fig['store/all-viewed'] === '1', JSON.stringify({ viewed: events.filter((e) => e.event === 'product_viewed'), fig }))
  await f.locator('.ui-col .ui-btn').first().click()
  await f.locator('.pay-ways .ui-btn', { hasText: /^Pay with card$/ }).waitFor({ timeout: 20000 })
  await p.waitForTimeout(700)
  events = await kept(p)
  fig = await figures(p)
  check('the team: its checkout begun is counted, though nothing has been ordered', of(events, 'checkout_begun') === 1 && of(events, 'checkout_begun', { kind: 'art' }) === 1 && of(events, 'order_placed') === 0 && fig['store/art-checkout'] === '1' && fig['store/art-ordered'] === '0', JSON.stringify({ begun: events.filter((e) => e.event === 'checkout_begun'), fig }))
  // (where it goes is typed a part at a time at the card step, since 1 Dec: lib.cjs, `address` and `card`)
  await A.address(f, { name: 'Tess Team' })
  await A.card(f)
  await p.waitForTimeout(900)
  await f.locator('.pay-go').click()
  await f.locator('.ui-check').waitFor({ timeout: 20000 })
  await p.waitForTimeout(1800)
  events = await kept(p)
  fig = await figures(p)
  const order = events.find((e) => e.event === 'order_placed')
  // (an order said the points it used, 200 of a new account's here, and was $130 for it, until points were taken
  // out of the product: Dom, 1 Dec. It is paid in full now, and says no points)
  check('the team: the order is counted once: art, the dollars paid, no points (nothing uses any), and that no code or referral was entered', of(events, 'order_placed') === 1 && order.props.kind === 'art' && order.props.dollars === 150 && order.props.points === 0 && order.props.promo === 'none' && of(events, 'book_unlocked') === 0, JSON.stringify(order))
  check('the team: the store’s card counts it from the store’s own record of the order: one ordered and $150 taken, on art’s line and in all; the card is money and orders, with no figure of points and no column for them', fig['store/art-ordered'] === '1' && fig['store/art-dollars'] === '$150' && !('store/art-points' in fig) && fig['store/dollars'] === '$150' && !('store/points' in fig) && !('store/all-points' in fig) && fig['store/orders'] === '1' && fig['store/book-ordered'] === '0' && fig['promos/codes'] === '0' && fig['promos/referrals'] === '0', JSON.stringify(fig))
  let bars = await drawn(p)
  check('the team: the charts are drawn from the count: a column for the visit, a bar for each of art’s three steps, a bar for the one level that has a member', bars.desktop === 1 && bars.phone === 0 && bars.places === 7 && bars.store === 3 && bars.members === 1 && bars.legend === 'Desktop | Phone', JSON.stringify(bars))
  // (a reload: the order is not counted a second time)
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(2600)
  await p.locator(`${D}[data-open] .dash-grid`).waitFor({ timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(1200)
  events = await kept(p)
  fig = await figures(p)
  check('the team: after a reload the Dashboard is back as it was left, for the team; the order is still counted once, and the visit is the same visit', of(events, 'order_placed') === 1 && of(events, 'visit') === 1 && fig['store/orders'] === '1' && fig['visits/visits'] === '1', JSON.stringify({ orders: of(events, 'order_placed'), visits: of(events, 'visit'), fig }))

  // ---- nothing personal in it, and nothing sent
  about = personal(events, ['team@', 'example.com', 'Tess', '4155550151', '5550151', 'Example St', 'San Francisco', '94110'])
  check('the team: nothing counted says who did it: no address, no name, no number, nothing typed at checkout; only an event, a time, a level, a layout and a few words from short lists', about.odd === 0 && about.found.length === 0 && events.length > 8, JSON.stringify({ about, events: events.length }))
  check('the team: and none of it was sent anywhere: the page posted nothing, and asked nothing of a server', asked.length === 0, asked.join(' ; '))

  // ---- the keyboard
  await p.locator(`${D} .dash-range button`).first().focus()
  await p.keyboard.press('Enter'); await p.waitForTimeout(400)
  let keyed = await p.evaluate((D) => ({ pressed: document.querySelector(`${D} .dash-range button[aria-pressed="true"]`)?.textContent.trim(), places: document.querySelectorAll(`${D} [data-card="visits"] svg rect[fill="transparent"]`).length, visits: document.querySelector(`${D} [data-figure="visits"]`)?.textContent.trim() }), D)
  check('the keyboard: Enter on Today chooses it, and the visits are drawn by the hour, twenty-four of them', keyed.pressed === 'Today' && keyed.places === 24 && keyed.visits === '1', JSON.stringify(keyed))
  await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Space'); await p.waitForTimeout(400)
  await p.keyboard.press('Tab'); await p.waitForTimeout(200)
  keyed = await p.evaluate((D) => ({ pressed: document.querySelector(`${D} .dash-range button[aria-pressed="true"]`)?.textContent.trim(), places: document.querySelectorAll(`${D} [data-card="visits"] svg rect[fill="transparent"]`).length, on: document.activeElement?.className, says: document.activeElement?.getAttribute('aria-label'), ring: getComputedStyle(document.activeElement).outlineStyle }), D)
  check('the keyboard: Tab goes along the switch, Space on 30 days chooses it (thirty columns), and the next Tab is on the chart of visits, which says what it is and shows where the keyboard is', keyed.pressed === '30 days' && keyed.places === 30 && /dash-plot/.test(keyed.on ?? '') && keyed.says === 'Visits by the day, on the desktop and on a phone. The arrow keys read each one.' && keyed.ring !== 'none', JSON.stringify(keyed))
  const before = await p.locator(`${D} [data-card="visits"] .dash-sub`).innerText()
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(250)
  const today = await p.locator(`${D} [data-card="visits"] .dash-sub`).innerText()
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(250)
  const yesterday = await p.locator(`${D} [data-card="visits"] .dash-sub`).innerText()
  check('the keyboard: the arrow keys read the chart a day at a time, in the line over it: today’s one visit, then the day before with none', /^0 on a phone, 0%$/.test(before) && /^\w+day, \w+ \d{1,2}: 1 visit, 0 on a phone$/.test(today) && /^\w+day, \w+ \d{1,2}: 0 visits, 0 on a phone$/.test(yesterday) && today !== yesterday, JSON.stringify({ before, today, yesterday }))
  const table = await p.evaluate((D) => { const t = document.querySelector(`${D} [data-card="visits"] table`); return { caption: t?.querySelector('caption')?.textContent, rows: t?.querySelectorAll('tbody tr').length, last: [...(t?.querySelectorAll('tbody tr:last-child th, tbody tr:last-child td') ?? [])].map((c) => c.textContent).slice(1).join(',') } }, D)
  check('and the chart’s figures are written out as a table for whoever is not looking at the picture: a row to a day, the desktop’s and the phone’s', table.rows === 30 && table.last === '1,0' && /^Visits by the day/.test(table.caption ?? ''), JSON.stringify(table))
  await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Enter'); await p.waitForTimeout(400)

  // ---- axe, on this browser's own figures: light, then dark
  let scan = await axe(p)
  check('axe finds nothing wrong with the window, light', scan.length === 0, scan.join(' | '))
  await p.evaluate(() => localStorage.setItem('shrug:appearance.v1', 'dark'))
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(2400)
  await p.locator(`${D}[data-open] .dash-grid`).waitFor({ timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(900)
  scan = await axe(p)
  check('axe finds nothing wrong with it dark either', (await p.locator('.os[data-theme="dark"]').count()) === 1 && scan.length === 0, scan.join(' | '))
  await p.evaluate(() => localStorage.setItem('shrug:appearance.v1', 'light'))

  // ======== with ?sample: full, and labelled as sample
  const mine = (await kept(p)).length
  await p.goto(`${BASE}?still&empty&sample&open=dashboard`, { waitUntil: 'load' })
  await p.waitForSelector(`${D}[data-open] .dash-grid`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(1500)
  head = await p.evaluate((D) => ({ open: !!document.querySelector(`${D}[data-open]`), says: document.querySelector(`${D} .dash-says`)?.textContent.trim(), marked: document.querySelector(`${D} .dash__scroll`)?.hasAttribute('data-sample') }), D)
  check('the team: its address (?open=dashboard) opens it for them', head.open, JSON.stringify(head))
  check('?sample: the window says at its head that these are sample figures, made up, and no longer says they are this browser’s own', head.says === 'Sample data. Made up, to show the Dashboard full. None of these numbers is real.' && head.marked, JSON.stringify(head))
  const week = await figures(p)
  const weekBars = await drawn(p)
  check('?sample: on seven days, as it opens, it has visits, apps opened and accounts made to show', n(week['visits/visits']) > 20 && n(week['visits/phone']) > 0 && n(week['apps/apps']) > 20 && n(week['accounts/made']) > 0 && n(week['accounts/member']) > 0, JSON.stringify(week))
  const cards = { visits: ['visits', 'phone'], apps: ['apps'], accounts: ['made', 'member', 'whitelisted', 'lp'], store: ['dollars', 'orders', 'chair-viewed', 'chair-checkout', 'chair-ordered', 'chair-dollars', 'art-viewed', 'art-checkout', 'art-ordered', 'art-dollars', 'book-viewed', 'book-checkout', 'book-ordered', 'book-dollars', 'all-viewed', 'all-checkout', 'all-ordered', 'all-dollars'], promos: ['codes', 'referrals'], survey: ['begun', 'sent'], updates: ['updates'], photos: ['posted', 'waiting'], latest: ['events'] }
  check('?sample: the charts are drawn: seven days of visits in columns, the desktop’s and the phone’s, with a legend; a bar for each of five apps and each of three levels; bars along the store’s three steps; the two lines', weekBars.places === 7 && weekBars.desktop >= 6 && weekBars.phone >= 6 && weekBars.apps === 5 && weekBars.members === 3 && weekBars.store >= 6 && weekBars.lines === 2 && weekBars.legend === 'Desktop | Phone', JSON.stringify(weekBars))
  const list = await p.evaluate((D) => ({ apps: [...document.querySelectorAll(`${D} [data-card="apps"] .dash-ranked b`)].map((b) => Number(b.textContent.replace(/\D/g, ''))), latest: document.querySelectorAll(`${D} .dash-events li`).length, more: document.querySelector(`${D} [data-card="apps"] .dash-more`)?.textContent.trim() }), D)
  check('?sample: the apps are listed most opened first, with the rest summed under them, and the latest things done are listed', list.apps.length === 5 && list.apps.every((count, i) => i === 0 || count <= list.apps[i - 1]) && /^and \d+ others, opened [\d,]+ times$/.test(list.more ?? '') && list.latest === 6, JSON.stringify(list))
  await p.locator(`${D} .dash-range button`, { hasText: '30 days' }).click(); await p.waitForTimeout(600)
  const month = await figures(p)
  const monthBars = await drawn(p)
  const lacking = Object.entries(cards).flatMap(([card, names]) => names.filter((name) => !(n(month[`${card}/${name}`]) > 0)).map((name) => `${card}/${name}=${month[`${card}/${name}`]}`))
  check('?sample: over thirty days every card has its figures: visits and how many on a phone, apps opened, accounts made and the members at each level, the store’s three steps for chairs, art and books with the dollars taken, codes and referrals, the investor questions begun and sent, updates, photos and how many await approval, and how much was counted', lacking.length === 0 && Object.keys(month).length >= 35, lacking.join(', ') || String(Object.keys(month).length))
  // (it had a figure of points used and a column of them in the store's table, and "Library books unlocked" under
  // Updates opened, until points were taken out of the product: Dom, 1 Dec. A book unlocked is no longer a thing
  // that happens, and is not counted; money and orders are)
  const dashSays = (await p.locator(D).innerText()).replace(/\s+/g, ' ')
  const storeHeads = (await p.locator(`${D} [data-card="store"] thead th`).allInnerTexts()).map((x) => x.trim()).join(' | ')
  check('?sample: nothing in the Dashboard says points, or that a Library book was unlocked: the store’s card is what was taken and how many orders, its table ends at Taken, and under “Updates opened” it says where they are opened from', !/points?\b|\bpts\b|unlock/i.test(dashSays) && storeHeads === 'Looked at | Checkout begun | Ordered | Taken' && /From the Updates folder/.test(dashSays) && (await p.locator(`${D} [data-figure$="points"]`).count()) === 0, JSON.stringify({ storeHeads, says: (/.{0,40}(points?\b|unlock).{0,40}/i.exec(dashSays) ?? [''])[0] }))
  await p.locator(`${D} .dash-range button`, { hasText: 'Today' }).click(); await p.waitForTimeout(600)
  const day = await figures(p)
  const dayBars = await drawn(p)
  const grows = (name) => n(month[name]) > n(week[name]) && n(week[name]) >= n(day[name])
  check('?sample: the range switch changes every card: thirty days hold more than seven, and seven no fewer than today, of visits, apps opened, accounts made, things looked at, dollars taken and updates opened', ['visits/visits', 'apps/apps', 'accounts/made', 'store/all-viewed', 'store/dollars', 'updates/updates', 'latest/events'].every(grows) && n(week['visits/visits']) > n(day['visits/visits']), JSON.stringify(['visits/visits', 'apps/apps', 'accounts/made', 'store/all-viewed', 'store/dollars', 'updates/updates'].map((name) => `${name}: ${day[name]} / ${week[name]} / ${month[name]}`)))
  check('?sample: …and the chart with them: thirty columns for thirty days, twenty-four places for the hours of today; the members there are now are the same whatever the range', monthBars.places === 30 && monthBars.desktop >= 29 && monthBars.phone >= 25 && monthBars.store === 9 && dayBars.places === 24 && month['accounts/member'] === week['accounts/member'] && day['accounts/lp'] === week['accounts/lp'], JSON.stringify({ monthBars, dayBars }))
  check('?sample: the sample is kept nowhere: what this browser has really counted is as it was, but for this visit', (await kept(p)).length === mine + 1 && of(await kept(p), 'visit') === 2, `${mine} then ${(await kept(p)).length}`)
  await p.locator(`${D} .dash-range button`, { hasText: '30 days' }).click(); await p.waitForTimeout(500)
  scan = await axe(p)
  check('axe finds nothing wrong with the window when it is full, light', scan.length === 0, scan.join(' | '))
  await p.evaluate(() => localStorage.setItem('shrug:appearance.v1', 'dark'))
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector(`${D}[data-open] .dash-grid`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(1500)
  scan = await axe(p)
  check('…or dark', (await p.locator('.os[data-theme="dark"]').count()) === 1 && scan.length === 0, scan.join(' | '))
  const fits = await p.evaluate((D) => { const s = document.querySelector(`${D} .dash__scroll`); return { over: s.scrollHeight - s.clientHeight, wide: s.scrollWidth - s.clientWidth } }, D)
  check('at the size it opens on a 1440 by 900 screen, all of it is on one screen: nothing to scroll to', fits.over <= 0 && fits.wide <= 0, JSON.stringify(fits))
  await p.evaluate(() => localStorage.setItem('shrug:appearance.v1', 'light'))

  // ---- in 2002 there is no Dashboard; and it is put away when the team logs out
  await p.goto(`${BASE}?still&empty&era=2002&open=dashboard`, { waitUntil: 'load' }); await p.waitForTimeout(2600)
  const then = await p.evaluate((D) => ({ says: document.querySelector(`${D}[data-open] .notyet__what`)?.textContent ?? null, figures: document.querySelectorAll(`${D} [data-figure]`).length, dock: document.querySelectorAll('.dock [data-dock-app="dashboard"]').length }), D)
  check('in 2002 (Change Era) it is not available, and says so as every window that is today’s alone does', then.says === 'Dashboard is not available in 2002.' && then.figures === 0 && then.dock === 0, JSON.stringify(then))
  await p.goto(`${BASE}?still&empty&open=dashboard`, { waitUntil: 'load' })
  await p.waitForSelector(`${D}[data-open] .dash-grid`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
  await p.locator('.account__row', { hasText: 'Log Out' }).click(); await p.waitForTimeout(1400)
  where = await whereabouts(p)
  check('the team: when they log out the Dashboard is put away: it is not left open for whoever is at the desk next', nowhere(where), JSON.stringify(where))
  check('nothing went wrong on the page along the way', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ======== a browser that asks not to be tracked: nothing is recorded
  for (const [name, set] of [
    ['Do Not Track', () => Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1', configurable: true })],
    ['the Global Privacy Control', () => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true, configurable: true })],
  ]) {
    t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty', goto: false })
    p = t.page
    await t.ctx.addInitScript(set)
    await p.goto(`${BASE}?still&empty`, { waitUntil: 'load' }); await p.waitForTimeout(1600)
    await p.locator('.dock [data-dock-app="finder"]').click(); await p.waitForTimeout(700)
    await logIn(p, TEAM)
    await fromSheet(p)
    const stored = await p.evaluate((key) => localStorage.getItem(key), KEPT)
    fig = await figures(p)
    const says = await p.locator(`${D} .dash-says`).innerText()
    check(`a browser that says ${name}: a visit, an app opened and an account made, and nothing at all is recorded`, stored === null, String(stored).slice(0, 120))
    check(`a browser that says ${name}: the Dashboard has nothing to count, and says why`, fig['visits/visits'] === '0' && fig['apps/apps'] === '0' && fig['accounts/made'] === '0' && says === `${SAYS} This browser asks not to be tracked, so nothing is being recorded in it.`, JSON.stringify({ says, fig }))
    await t.ctx.close()
  }

  // ======== a phone: counted as a phone's, and it has no Dashboard
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still' })
  p = t.page
  await A.unlock(p)
  await p.locator('.sb-dock .sb-icon[aria-label^="Notes"]').tap(); await p.waitForTimeout(1300)
  await A.at(p, null, [])
  await p.locator('.sb-search').tap(); await p.waitForTimeout(900)
  await p.locator('.spot-input').fill('var'); await p.waitForTimeout(300)
  await p.locator('.spot-input').fill('varda'); await p.waitForTimeout(500)
  events = await kept(p)
  check('a phone: the visit is counted as a phone’s, and so is an app opened there by its icon', of(events, 'visit') === 1 && of(events, 'visit', { layout: 'phone', era: 'now' }) === 1 && of(events, 'app_opened') === 1 && of(events, 'app_opened', { app: 'notes', layout: 'phone' }) === 1, JSON.stringify(events))
  check('a phone: a search made there is counted once, however much is typed, and not a letter of what was searched for is kept', of(events, 'search_made') === 1 && !JSON.stringify(events).toLowerCase().includes('var'), JSON.stringify(events.filter((e) => e.event === 'search_made')))
  await p.goto(`${BASE}?still&open=dashboard`, { waitUntil: 'load' }); await p.waitForTimeout(2500)
  const phone = await p.evaluate(() => ({ layout: document.querySelector('.ph') ? 'phone' : 'desk', app: history.state?.shrug?.app ?? null, dash: document.querySelectorAll('[data-figure], .dash-grid').length }))
  check('a phone: its address names nothing there: the phone has no Dashboard, and the visit begins as any does', phone.layout === 'phone' && phone.app === null && phone.dash === 0, JSON.stringify(phone))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})()
