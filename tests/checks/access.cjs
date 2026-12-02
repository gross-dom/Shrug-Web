// Who may open what (docs/access.md): the table there, held, a level at a time. There are four levels (Dom,
// 1 Dec: "Non-logged in, logged in and not whitelisted, whitelisted"; an LP is whitelisted, and in a fund):
//   a visitor      nobody logged in
//   a member       logged in; anyone can make an account
//   listed         on Shrug's list (a Role), and not an LP. In the demo, an address at a listed domain
//   an LP          on the list with the Role LP: in the demo, in Shrug 2 and Shrug 4
// The site is built as a demo: each level has an address that reaches it (LEVELS, below, and the table in
// docs/access.md), nothing is sent, and any six digits but 000000 are a right code. Each level is logged in
// as, on a desk of its own, and everything the table names is tried: what opens, what asks them to log in,
// and what is named and kept shut. Where this and the table disagree, one of them is wrong.
//   node access.cjs http://127.0.0.1:4273/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const WIN = (app) => `.wf[data-app="${app}"]`
const U = WIN('updates')
const P = WIN('preview')
const I = WIN('investors')

/** The demo's address for each level, and what logging in with it asks for. Every address is proved by its inbox
 * before a number is asked of it, whoever's it is, and nobody is logged in until that number's six digits are right
 * (Dom, 1 Dec: until then an address nobody had went straight to a number, and one on the list was logged in by its
 * inbox alone). `listed`: on Shrug's list, a person's address or one at a listed domain. */
const LEVELS = {
  visitor: null,
  member: { email: 'member@example.com', listed: false, name: 'Morgan Member', phone: '4155550141' },
  listed: { email: 'listed@ramp.com', listed: true, name: 'Lee Listed', phone: '4155550142' },
  // (Shrug has a name for the demo's LP, which is written in for them)
  lp: { email: 'lp@example.com', listed: true, name: null, phone: '4155550143' },
}

/** What the table says of each level. A row here is a row there. */
// (Points were taken out of the product on 1 Dec, Dom: "Remove points within the product entirely". The table had
// a row for what each level has of them, and what they took off a chair; it has neither now. What a level pays
// is its price and the shipping, a Library book that cost points is for whoever is logged in, and the account
// sheet has no row for them.)
const TABLE = {
  visitor: {
    says: 'a visitor',
    bar: 'Log In',
    who: null,
    sheet: null,
    bench: 'Updates, locked',
    updates: 'Shrug Capital Update:open | Update 1:closed | Update 2:closed | Update 3:closed | Update 4:closed',
    note: 'Updates with a lock are for Shrug LPs only. Log in with your LP email to open yours.',
    ways: 'Log In | Enquire about becoming an LP',
    chip: null,
    investors: 'open',
    mailLocked: 7,
    mailOpened: 'Log in to read this',
    // (a painted chair, Scuderia Red: what its own page says it costs, and what it comes to with the $70 that sends it)
    chair: 'Price | $1,300',
    chairComes: '$1,370',
    // (and at its checkout, with the demo's referral email entered, friend@example.com: 10% comes off what this level
    // pays, and what it comes to with the $70)
    referred: '−$130',
    referredComes: '$1,240',
    zoom: 'Log in to use Photo Booth',
    // (a book of the Library that is for members: what its dialog offers a visitor, or that it opens)
    library: 'Log In',
    card: null,
    foot: null,
    // (.VIP's store: who it is "Viewing as", at its bar's right (a visitor gives it an address: there is no way in
    // without one, Dom, 2 Dec); and how a Library book for members stands, as it is named to a reader)
    vipWho: 'Viewing as visitor@example.com',
    vipLibrary: 'Log in to read',
  },
  member: {
    says: 'a member',
    bar: 'Morgan',
    who: 'Morgan Member / Member',
    sheet: 'Open .VIP | Edit Name and Picture… | Change Era (Beta) | Log Out',
    bench: 'Updates, locked',
    updates: 'Shrug Capital Update:open | Update 1:closed | Update 2:closed | Update 3:closed | Update 4:closed',
    note: 'Updates with a lock are for Shrug LPs only.',
    ways: 'Enquire about becoming an LP',
    chip: null,
    investors: 'open',
    mailLocked: 0,
    mailOpened: 'open',
    chair: 'MSRP | $1,300 | VIP price | $1,100',
    chairComes: '$1,170',
    referred: '−$110',
    referredComes: '$1,060',
    zoom: 'open',
    library: 'open',
    card: 'standard',
    // (what their card prints large at its foot, where its points were: the year they joined, having no number)
    foot: 'MEMBER SINCE 2026',
    vipWho: 'Viewing as member@example.com',
    vipLibrary: 'Members',
  },
  listed: {
    says: 'someone on Shrug’s list who is not an LP',
    bar: 'Lee',
    who: 'Lee Listed / Investor',
    sheet: 'Open .VIP | Edit Name and Picture… | Change Era (Beta) | Log Out',
    bench: 'Updates, locked',
    updates: 'Shrug Capital Update:open | Update 1:closed | Update 2:closed | Update 3:closed | Update 4:closed',
    note: 'Updates with a lock are for Shrug LPs only.',
    ways: 'Enquire about becoming an LP',
    chip: null,
    investors: 'open',
    mailLocked: 0,
    mailOpened: 'open',
    chair: 'MSRP | $1,300 | VIP price | $1,100',
    chairComes: '$1,170',
    referred: '−$110',
    referredComes: '$1,060',
    zoom: 'open',
    library: 'open',
    card: 'silver',
    // (an account listed by its domain has no number until Shrug gives it one)
    foot: 'MEMBER SINCE 2026',
    // (their price is named for the domain that brings it: in the demo, where no domain has a share of its own, it
    // is the member's price)
    vipWho: 'Viewing as listed@ramp.com',
    vipLibrary: 'Members',
  },
  lp: {
    says: 'an LP of Shrug 2 and Shrug 4',
    bar: 'Jordan',
    who: 'Jordan Avery / LP · Shrug 2, Shrug 4',
    sheet: 'Open .VIP | Open Updates | Edit Name and Picture… | Change Era (Beta) | Log Out',
    bench: 'Updates',
    updates: 'Shrug Capital Update:open | Update 1:request | Update 2:open | Update 3:request | Update 4:open',
    note: null,
    ways: '',
    chip: 'LP · Shrug 2, 4',
    investors: 'open',
    mailLocked: 0,
    mailOpened: 'open',
    chair: 'MSRP | $1,300 | VIP price | $1,100',
    // (the demo's LP has 8,400 points on their account, from when there were points: they take nothing off)
    chairComes: '$1,170',
    referred: '−$110',
    referredComes: '$1,060',
    zoom: 'open',
    library: 'open',
    card: 'gold',
    // (the demo's LP has a number)
    foot: 'MEMBER NO. 003',
    vipWho: 'Viewing as lp@example.com',
    vipLibrary: 'Members',
  },
}

;(async () => {
  const browser = await A.launch()
  const bar = (p) => p.evaluate(() => [...document.querySelector('.menubar__login').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim())
  const sheet = (p) => p.evaluate(() => ({ head: document.querySelector('.account__head')?.textContent ?? null, lead: document.querySelector('.account__lead')?.textContent ?? null }))
  /** Puts a window away by its red light, wherever it is in the pile. */
  const close = async (p, app) => {
    if (!(await p.locator(`${WIN(app)}[data-open]`).count())) return
    await p.evaluate((sel) => document.querySelector(`${sel} button[aria-label^="Close"]`)?.click(), WIN(app))
    await p.waitForTimeout(450)
  }
  /** Opens something on the desk as two clicks on its icon do, though a window lies over the icon. */
  const fromDesk = (p, id) => p.locator(`[data-desk="${id}"]`).dblclick({ timeout: 4000 }).catch(() => p.locator(`[data-desk="${id}"]`).dispatchEvent('dblclick'))
  const fromDock = (p, id) => p.locator(`.dock [data-dock-app="${id}"]`).click()
  /** The pages of the store that a window holds, once they have something in them. */
  const inFrame = async (p, app, has) => {
    await p.waitForSelector(`${WIN(app)}[data-open] iframe`, { timeout: 20000 })
    await p.waitForFunction(({ sel, has }) => !!document.querySelector(`${sel} iframe`)?.contentDocument?.querySelector(has), { sel: WIN(app), has }, { timeout: 25000 }).catch(() => {})
    await p.waitForTimeout(700)
  }
  const logIn = async (p, who) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account input[type=email]').fill(who.email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    const steps = [(await sheet(p)).head]
    // (the inbox's six digits; and what the bar says once they are right, which is that nobody is logged in yet)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500); steps.push(`${(await sheet(p)).head} (${await bar(p)})`)
    await p.keyboard.type(who.phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    steps.push((await sheet(p)).head)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    steps.push((await sheet(p)).head)
    if (who.name) await p.keyboard.type(who.name)
    await p.locator('.account__go').click(); await p.waitForTimeout(1300)
    return steps.join(' > ')
  }

  for (const [level, who] of Object.entries(LEVELS)) {
    const T = TABLE[level]
    const t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
    const p = t.page
    await p.waitForTimeout(1600)

    // ---- getting to the level: the address the demo has for it, and what it is asked for
    if (who) {
      const steps = await logIn(p, who)
      check(`${T.says}: the demo’s address for it (${who.email}) logs in as every address does, ${who.listed ? 'on the list or not' : 'one nobody has included'}: its inbox’s six digits first, which log nobody in, then a number and its six digits, and then their name`, steps === 'Check your inbox > Email confirmed (Log In) > Enter the code > What’s your name?', steps)
    }
    // (an LP who has just logged in is told their folder is unlocked: the note goes by itself, and is in the way of nothing here)
    check(`${T.says}: the menu bar says ${who ? 'who they are' : 'Log In'}`, (await bar(p)) === T.bar, await bar(p))
    if (who) {
      await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
      const acct = await p.evaluate(() => ({ who: [...document.querySelectorAll('.account__who b, .account__who small')].map((el) => el.textContent).join(' / '), rows: [...document.querySelectorAll('.account__row')].map((r) => r.firstChild.textContent.trim()).join(' | '), says: document.querySelector('.account__menu')?.innerText.replace(/\s+/g, ' ') ?? '' }))
      check(`${T.says}: their sheet says what they are (${T.who.split(' / ')[1]}), with no row for points${level === 'lp' ? ', and the way to Updates' : ' and none for Updates'}`, acct.who === T.who && acct.rows === T.sheet && !/points?\b|\bpts\b|\$\d/i.test(acct.says), JSON.stringify(acct))
      await p.keyboard.press('Escape'); await p.waitForTimeout(300)
    }

    // ---- Updates: the folder in Apps (the Bench folder, until 1 Dec), what is in it for them, and what each row does
    await A.apps(p)
    const bench = await p.evaluate((sel) => { const u = document.querySelector(sel); return { says: u.getAttribute('aria-label'), lock: !!u.querySelector('[data-lock]') } }, A.inApps('updates'))
    check(`${T.says}: in Apps, the Updates folder ${level === 'lp' ? 'has no lock' : 'has its lock, and says it is locked'}`, bench.says === T.bench && bench.lock === (level !== 'lp'), JSON.stringify(bench))
    await A.fromApps(p, 'updates')
    await p.waitForSelector(`${U}[data-open] .upd-row`, { timeout: 15000 })
    await p.waitForTimeout(600)
    const folder = await p.evaluate((U) => { const w = document.querySelector(U); return { rows: [...w.querySelectorAll('.upd-row')].map((r) => `${r.querySelector('b').textContent}:${r.dataset.state}`).join(' | '), buttons: [...w.querySelectorAll('.upd-row')].map((r) => r.querySelector('.s button')?.textContent.trim() ?? '-').join(' | '), note: w.querySelector('.upd-note p')?.textContent.trim() ?? null, ways: [...w.querySelectorAll('.upd-note button')].map((b) => b.textContent.trim()).join(' | '), chip: w.querySelector('.updbar .v-chip')?.textContent.trim() ?? null } }, U)
    check(`${T.says}: the folder opens, with the Shrug Capital Update first, which is theirs to read, and ${level === 'lp' ? 'their two funds’ updates to open and the other two funds’ to ask for' : 'each fund’s update named and locked'}`, folder.rows === T.updates && folder.buttons === (level === 'lp' ? 'Open | Request | Open | Request | Open' : 'Open | - | - | - | -'), JSON.stringify({ rows: folder.rows, buttons: folder.buttons }))
    check(`${T.says}: under the list ${level === 'lp' ? 'nothing is said of locks, and its bar says which funds they are in' : level === 'visitor' ? 'it says who the locks are for, with Log In and the way to ask about becoming an LP' : 'it says who the locks are for, with the way to ask about becoming an LP and no Log In'}`, folder.note === T.note && folder.ways === T.ways && folder.chip === T.chip, JSON.stringify({ note: folder.note, ways: folder.ways, chip: folder.chip }))
    // (the one that is for everyone, read)
    await p.locator(`${U} .upd-row[data-doc="update-capital"] button`).click()
    await p.waitForSelector(`${P}[data-open] .pv-canvas[data-drawn]`, { timeout: 30000 }).catch(() => {})
    await p.waitForTimeout(700)
    const general = await p.evaluate((P) => { const w = document.querySelector(P); return { name: w?.querySelector('.pvbar__title b')?.textContent ?? null, tag: w?.querySelector('.pvbar__private')?.textContent.trim() ?? null, drawn: w?.querySelectorAll('.pv-canvas[data-drawn]').length ?? 0, forWhom: w?.querySelector('.pv-for')?.textContent ?? null, asked: document.querySelectorAll('.account').length } }, P)
    check(`${T.says}: the Shrug Capital Update opens in Preview, its pages drawn; it is nobody’s in particular, so it is not tagged Private and has no name under it`, general.name === 'Shrug Capital Update.pdf' && general.tag === null && general.drawn >= 1 && general.forWhom === null && general.asked === 0, JSON.stringify(general))
    await close(p, 'preview')
    if (level === 'lp') {
      // (their own fund's: private, and theirs)
      await p.locator(`${U} .upd-row[data-doc="update-4"] button`).click()
      await p.waitForFunction((P) => document.querySelector(`${P} .pvbar__title b`)?.textContent === 'Update 4.pdf' && !!document.querySelector(`${P} .pv-canvas[data-drawn]`), P, { timeout: 30000 }).catch(() => {})
      await p.waitForTimeout(700)
      const own = await p.evaluate((P) => { const w = document.querySelector(P); return { name: w.querySelector('.pvbar__title b')?.textContent, tag: w.querySelector('.pvbar__private')?.textContent.trim() ?? null, drawn: w.querySelectorAll('.pv-canvas[data-drawn]').length, forWhom: w.querySelector('.pv-for')?.textContent ?? null } }, P)
      check('an LP of Shrug 2 and Shrug 4: Update 4, written for Shrug 4’s LPs, opens for them, tagged Private, with their name under its pages', own.name === 'Update 4.pdf' && own.tag === 'Private' && own.drawn >= 1 && own.forWhom === 'Prepared for Jordan Avery', JSON.stringify(own))
      await close(p, 'preview')
      // (another fund's: not shown, and asked for)
      await p.locator(`${U} .upd-row[data-doc="update-1"] button`).click()
      await p.waitForTimeout(1300)
      const other = await p.evaluate(({ U, P }) => ({ row: document.querySelector(`${U} .upd-row[data-doc="update-1"] .s`).textContent.trim(), state: document.querySelector(`${U} .upd-row[data-doc="update-1"]`).dataset.state, pages: document.querySelectorAll(`${P}[data-open] .pv-page`).length }), { U, P })
      check('an LP of Shrug 2 and Shrug 4: Update 1, written for Shrug 1’s LPs, is not theirs to read; Request asks Shrug for it, and its row then says Requested', other.row === 'Requested' && other.state === 'requested' && other.pages === 0, JSON.stringify(other))
    } else {
      // (a locked one has nothing to press: two clicks on its row open nothing)
      await p.evaluate((U) => document.querySelector(`${U} .upd-row[data-doc="update-4"]`).dispatchEvent(new MouseEvent('dblclick', { bubbles: true })), U)
      await p.waitForTimeout(700)
      const shut = await p.evaluate(({ U, P }) => ({ says: document.querySelector(`${U} .upd-row[data-doc="update-4"] .s`).textContent.trim(), sub: document.querySelector(`${U} .upd-row[data-doc="update-4"] small`).textContent, preview: !!document.querySelector(`${P}[data-open]`), sheet: document.querySelectorAll('.account').length }), { U, P })
      check(`${T.says}: Update 4, written for Shrug 4’s LPs, is named and kept shut: “LPs only”, nothing to press, and two clicks on it open nothing (it was the one for everyone until 1 Dec)`, shut.says === 'LPs only' && shut.sub === 'Written for Shrug 4 LPs' && !shut.preview && shut.sheet === 0, JSON.stringify(shut))
    }
    await close(p, 'updates')

    // ---- Investor Portal: an empty folder, for anyone
    await A.fromApps(p, 'portal')
    await p.waitForSelector(`${WIN('portal')}[data-open]`, { timeout: 15000 }).catch(() => {})
    await p.waitForTimeout(500)
    const portal = await p.evaluate((W) => ({ open: !!document.querySelector(`${W}[data-open]`), foot: document.querySelector(`${W} .portal__foot`)?.textContent ?? null, sheet: document.querySelectorAll('.account').length }), WIN('portal'))
    check(`${T.says}: Investor Portal opens, as it does for anyone: a folder with nothing in it`, portal.open && portal.foot === '0 items' && portal.sheet === 0, JSON.stringify(portal))
    await close(p, 'portal')

    // ---- Accredited Investors Only: it needs no account (Dom, 1 Dec, evening: the flow "requires a real email at
    // the end of the survey and does not require log-in to use"). It opens at every level, a visitor's as well; and
    // its last question, where Shrug can write back, has what their account has for it written in: nothing for a
    // visitor. An address that is not a real one is refused there, the demo's own sample addresses among them
    await fromDesk(p, 'investors')
    await p.waitForTimeout(1100)
    const door = await p.evaluate((I) => ({ open: !!document.querySelector(`${I}[data-open]`), head: document.querySelector(`${I}[data-open] .inv-page h1`)?.textContent ?? null, sheet: document.querySelector('.account__head')?.textContent ?? null }), I)
    check(`${T.says}: Accredited Investors Only opens, on its first page, with no Log In let down for it`, T.investors === 'open' && door.open && door.head === 'Accredited Investors Only' && door.sheet === null && (await bar(p)) === T.bar, JSON.stringify(door))
    await p.locator(`${I} .inv-go`).click(); await p.waitForTimeout(650)
    const first = await p.evaluate((I) => ({ head: document.querySelector(`${I} .inv-page h1`)?.textContent, choices: [...document.querySelectorAll(`${I} .inv-choice`)].map((c) => c.textContent).join(' | ') }), I)
    check(`${T.says}: its first question is the same for every level: “Have you invested with Shrug previously?”, Yes or No`, first.head === 'Have you invested with Shrug previously?' && first.choices === 'Yes | No', JSON.stringify(first))
    // (on to its last question by the shorter way: Yes, and the first answer to each of the four that follow)
    const chose = async () => { await p.locator(`${I} .inv-choice`).first().click(); await p.waitForTimeout(950) }
    const ticked = async () => { await p.locator(`${I} .inv-choice`).first().click(); await p.waitForTimeout(150); await p.locator(`${I} .inv-go`).click(); await p.waitForTimeout(650) }
    await chose(); await chose(); await ticked(); await ticked(); await chose()
    const last = await p.evaluate((I) => ({ head: document.querySelector(`${I} .inv-page h1`)?.textContent ?? null, email: document.querySelector(`${I} input[type=email]`)?.value ?? null, name: document.querySelector(`${I} input[type=text]`)?.value ?? null, wrong: document.querySelector(`${I} .inv-wrong`)?.textContent ?? null, go: document.querySelector(`${I} .inv-go`)?.textContent.trim() ?? null, ready: document.querySelector(`${I} .inv-go`)?.getAttribute('aria-disabled') !== 'true' }), I)
    // (member@example.com and lp@example.com are example addresses, and are told so; listed@ramp.com is at a real domain)
    const sample = !!who && /@example\.com$/.test(who.email)
    check(`${T.says}: its last question is where Shrug can write back, with ${who ? 'their own address and name written in' : 'the address and the name empty'}; Submit ${who && !sample ? 'is ready' : 'waits for a real address'}${sample ? ', and the demo’s sample address is told it is an example' : ''}`, last.head === 'Where can we reach you?' && last.go === 'Submit' && last.email === (who?.email ?? '') && last.name === (who ? (who.name ?? 'Jordan Avery') : '') && last.wrong === (sample ? 'That’s an example address. Enter one we can reach you at.' : '') && last.ready === (!!who && !sample), JSON.stringify(last))
    await p.locator(`${I} input[type=email]`).fill('reach.me@shrug.vip'); await p.waitForTimeout(250)
    const real = await p.evaluate((I) => ({ wrong: document.querySelector(`${I} .inv-wrong`)?.textContent ?? null, ready: document.querySelector(`${I} .inv-go`)?.getAttribute('aria-disabled') !== 'true' }), I)
    check(`${T.says}: a real address typed there, nothing is said against it and Submit is ready; nobody has been asked to log in`, real.wrong === '' && real.ready && (await p.locator('.account').count()) === 0 && (await bar(p)) === T.bar, JSON.stringify(real))
    await close(p, 'investors')

    // ---- Mail: the seven exchanges that are for someone logged in
    await fromDock(p, 'mail')
    await p.waitForSelector(`${WIN('mail')}[data-open] .ml-row`, { timeout: 20000 })
    await p.waitForTimeout(800)
    const rows = await p.evaluate((M) => ({ all: document.querySelectorAll(`${M} .ml-row`).length, locked: document.querySelectorAll(`${M} .ml-row.locked`).length }), WIN('mail'))
    check(`${T.says}: Mail lists its twenty exchanges, ${T.mailLocked ? 'seven of them with a lock' : 'none of them with a lock'}`, rows.all === 20 && rows.locked === T.mailLocked, JSON.stringify(rows))
    // (one of the seven: the first of the exchanges about an investment)
    await p.locator(`${WIN('mail')} .ml-row`, { has: p.locator('.ml-chip', { hasText: /^investment$/i }) }).first().click()
    await p.waitForTimeout(900)
    const letter = await p.evaluate((M) => ({ thread: document.querySelectorAll(`${M} .ml-thread .ml-col`).length, shut: document.querySelectorAll(`${M} .ml-shut__in`).length, sheet: document.querySelector('.account__head')?.textContent ?? null }), WIN('mail'))
    if (who) check(`${T.says}: one of the seven opens, and is there to read`, letter.thread >= 1 && letter.shut === 0 && letter.sheet === null, JSON.stringify(letter))
    else {
      check('a visitor: one of the seven, opened, shows none of its emails and lets Log In down, which says what for', letter.thread === 0 && letter.shut === 1 && letter.sheet === T.mailOpened, JSON.stringify(letter))
      await p.keyboard.press('Escape'); await p.waitForTimeout(400)
    }
    await close(p, 'mail')

    // ---- Workspace: a chair has two prices (Dom, 1 Dec: "$1,200 logged out, $1,000 logged in… All of the other chairs
    // are $1,300 logged out, $1,100 logged in"): what it costs someone who is not logged in, its MSRP, and a
    // member's, the VIP price. Every level is shown the chair, and its button, "Learn More", opens the chair's own
    // page for every level; what that page says it costs is the level's. (Workspace's own check, workspace.cjs,
    // holds the page and its checkout at length; this holds what each level is shown, as the table has it)
    await fromDock(p, 'workspace')
    await p.waitForSelector(`${WIN('workspace')}[data-open] .fl-slab`, { timeout: 30000 })
    await p.waitForTimeout(600)
    // (a color picked: Scuderia Red, a painted chair, in its studio, where the button is)
    await p.locator(`${WIN('workspace')} .fl-slab`).nth(1).click()
    await p.waitForSelector(`${WIN('workspace')} .fl.st`, { timeout: 8000 })
    await p.waitForFunction((W) => { const b = document.querySelector(`${W} .fl-buy .fl-btn`); return !!b && !/One moment/.test(b.textContent) }, WIN('workspace'), { timeout: 20000 }).catch(() => {})
    await p.waitForTimeout(600)
    const chair = await p.evaluate((W) => ({ button: document.querySelector(`${W} .fl-buy .fl-btn`)?.textContent.trim() ?? null, priced: /\$\s?\d/.test(document.querySelector(W).innerText) }), WIN('workspace'))
    check(`${T.says}: the chair is shown, with the one button, “Learn More”, and no price said beside the chair itself`, chair.button === 'Learn More' && !chair.priced, JSON.stringify(chair))
    await p.locator(`${WIN('workspace')} .fl-buy .fl-btn`).click()
    await inFrame(p, 'workspace', '.ui-own .ui-btn')
    await p.waitForTimeout(600)
    const page = await p.evaluate((W) => { const d = document.querySelector(`${W} iframe`)?.contentDocument; const col = d?.querySelector('.ui-col'); const struck = [...(col?.querySelectorAll('.ui-card.rows s') ?? [])]; const own = col?.querySelector('.ui-own .ui-btn'); return { says: col?.innerText.replace(/\s*\n\s*/g, ' | ') ?? '', struck: struck.filter((x) => /line-through/.test(d.defaultView.getComputedStyle(x).textDecorationLine)).map((x) => x.textContent).join(), vip: col?.querySelector('.ui-vip')?.innerText.replace(/\s+/g, ' ').trim() ?? null, foot: col?.querySelector('.ui-own__says')?.innerText.replace(/\s+/g, ' ').trim() ?? null, button: own ? `${own.textContent.trim()}${own.disabled ? ' (cannot be pressed)' : ''}` : null } }, WIN('workspace'))
    if (who) {
      check(`${T.says}: its own page, where it is bought, says what it costs someone logged in, the same for every level that is: the VIP price, $1,100 for a painted chair, under its MSRP, $1,300, struck through; nothing on it asks them to log in`, page.says.includes(`| ${T.chair} |`) && page.struck === '$1,300' && page.vip === null && !/\| Price \||Log in|enquire/i.test(page.says), page.says)
      check(`${T.says}: nothing is taken off it for points, whatever their account has: with the $70 that sends it, it comes to ${T.chairComes}, which is said again beside the button, “Buy”, and no row of the page says points`, !/points?\b|\bpts\b/i.test(page.says) && page.says.includes(`| ${T.chair} | Shipping | $70 | Total | ${T.chairComes} |`) && page.foot === `${T.chairComes} · Available now` && page.button === 'Buy', JSON.stringify(page))
    } else {
      check('a visitor: its own page says what it costs someone who is not logged in, its MSRP: $1,300 for a painted chair and $70 to send it, $1,370, which they can buy it at; nothing of a member’s price or of points is on it', page.says.includes(`| ${T.chair} | Shipping | $70 | Total | ${T.chairComes} |`) && page.struck === '' && !/\| MSRP \||\| VIP price \||points|1,100|enquire/i.test(page.says) && page.foot === `${T.chairComes} · Available now` && page.button === 'Buy', JSON.stringify(page))
      check('a visitor: it says that members pay less, with the way to that price, “Log in for the VIP price”', page.vip === 'Members pay less. Log in for the VIP price', String(page.vip))
      await p.frameLocator(`${WIN('workspace')} iframe`).locator('.ui-vip button').click(); await p.waitForTimeout(500)
      check('a visitor: pressed, it lets Log In down', (await p.locator('.account input[type=email]').count()) === 1 && (await sheet(p)).head !== null, JSON.stringify(await sheet(p)))
      await p.keyboard.press('Escape'); await p.waitForTimeout(400)
    }
    // ---- A code or a referral email at checkout ("Enter code or referral email": Dom, 1 Dec). It is every level's
    // to enter, and takes its share off what that level pays. An email address works as a code does where the
    // store keeps it (Dom, 2 Dec: the demo keeps one, friend@example.com, for 10% off), and any other is refused.
    // (store-window.cjs holds the field at length, and an order placed with one; this holds each level's sums)
    {
      const co = p.frameLocator(`${WIN('workspace')} iframe`)
      await co.locator('.ui-own .ui-btn').click()
      await co.locator('.co-code__add').waitFor({ timeout: 20000 })
      await p.waitForTimeout(500)
      // (the line for a code is pressed to open its field: Dom, 2 Dec, "small and subtile")
      await co.locator('.co-code__add').click()
      await co.locator('.co-code__in').fill('someone@example.com')
      await co.locator('.co-code__in').press('Enter')
      await co.locator('.co-code__said').waitFor({ timeout: 10000 }).catch(() => {})
      const refusedAs = (await co.locator('.co-code__said').count()) ? await co.locator('.co-code__said').textContent() : null
      await co.locator('.co-code__in').fill('friend@example.com')
      await co.locator('.co-code__in').press('Enter')
      await co.locator('.co-code.is-on').waitFor({ timeout: 10000 }).catch(() => {})
      await p.waitForTimeout(500)
      const sums = await co.locator('.ui-col').first().evaluate(A.said)
      // Checkout comes to one quiet line since 2 Dec, with what the sum is made of said quietly under it (this
      // level's price, and the shipping) and, under that, the referral and what it took off. (No row of points is
      // over it, at any level.)
      const price = T.chair.split(' | ').slice(-2).join(' ')
      const comesTo = `| ${price} · Shipping $70 | Referred by friend@example.com · ${T.referred} | Remove |`
      check(`${T.says}: at the chair’s checkout an email address the store does not keep is refused, and the one it does takes its 10% off what they pay, ${T.referred.slice(1)} here: the line under the sum says who referred them and what that took off, with no points at any level, and with the $70 that sends it, it comes to ${T.referredComes}`, refusedAs === 'That isn’t a referral email we know.' && sums.includes(`| ${T.referredComes} · `) && sums.includes(comesTo) && !/points?\b|\bpts\b/i.test(sums) && !/\| MSRP \|/.test(sums), sums)
    }
    await close(p, 'workspace')

    // ---- Photo Booth: the Zoom wall is for someone logged in. (The camera is anyone's to turn on, and taking
    // a photo is for someone logged in: desk-apps.cjs holds those, with a camera to hand. Photo Booth is being
    // changed by other work, 1 Dec: if who may open what in it changes, this block and its two rows in
    // docs/access.md are what to bring up to date)
    await fromDesk(p, 'photobooth')
    await p.waitForSelector(`${WIN('photobooth')}[data-open] .pb-seg`, { timeout: 15000 })
    await p.waitForTimeout(700)
    await p.locator(`${WIN('photobooth')} .pb-seg button[aria-label="The Zoom wall"]`).click()
    await p.waitForTimeout(900)
    const zoom = await p.evaluate((W) => ({ wall: !!document.querySelector(`${W} .pb-zoom`), sheet: document.querySelector('.account__head')?.textContent ?? null }), WIN('photobooth'))
    if (who) check(`${T.says}: Photo Booth’s Zoom wall opens`, zoom.wall && zoom.sheet === null, JSON.stringify(zoom))
    else {
      check('a visitor: Photo Booth opens, and its Zoom wall does not: Log In is let down, which says what for', !zoom.wall && zoom.sheet === T.zoom, JSON.stringify(zoom))
      await p.keyboard.press('Escape'); await p.waitForTimeout(400)
    }
    await close(p, 'photobooth')

    // ---- Read: a book of the Library that is for members (Dom, 1 Dec: "Some of these are going to be locked behind
    //      the log-in flow". Until points were taken out of the product it cost 10 of them to open)
    await fromDock(p, 'books')
    await p.waitForSelector(`${WIN('books')}[data-open] .bk-side`, { timeout: 20000 })
    await p.locator(`${WIN('books')} .bk-side button`, { hasText: 'Library' }).click()
    await p.waitForFunction((W) => !!document.querySelector(`${W} .bk-open[data-members]`), WIN('books'), { timeout: 20000 }).catch(() => {})
    await p.waitForTimeout(500)
    const shelf = await p.evaluate((W) => [...document.querySelectorAll(`${W} .bk-shelf .bk-open`)].map((b) => `${b.querySelector('b').textContent}:${b.querySelector('.bk-tab')?.textContent.trim()}`).join(' | '), WIN('books'))
    await p.locator(`${WIN('books')} .bk-open[data-members]`).first().click()
    await p.waitForTimeout(900)
    // (a visitor is asked to log in, in a dialog whose heading says what for; anyone logged in has the book open in the reader)
    const ask = await p.evaluate((W) => ({ says: document.querySelector(`${W} .bk-ask__box h2`)?.textContent.trim() ?? null, go: document.querySelector(`${W} .bk-ask__go`)?.textContent.trim() ?? null, reading: document.querySelector(`${W} .rd`) ? (document.querySelector(`${W} .rdbar__title`)?.textContent ?? '') : null }), WIN('books'))
    const SHELF = 'Frequently Asked:Preview | In Their Words:Members | The Portfolio:Members'
    if (who) check(`${T.says}: the Library says which books are for members, to anyone; one of them, pressed by someone logged in, opens in the reader with nothing asked`, shelf === SHELF && T.library === 'open' && ask.says === null && ask.reading === 'In Their Words', JSON.stringify({ shelf, ask }))
    else check('a visitor: the Library says which books are for members, to anyone; one of them asks a visitor to log in to read it, and does not open', shelf === SHELF && ask.go === T.library && ask.says === 'Log in to read “In Their Words”.' && ask.reading === null, JSON.stringify({ shelf, ask }))
    if (who) await p.keyboard.press('Escape')
    else await p.locator(`${WIN('books')} .bk-ask__no`).click()
    await p.waitForTimeout(300)
    await close(p, 'books')

    // ---- WS: Notable Owners, a document that opens in Preview, is anyone's (Dom, 1 Dec: "Notable owners button in
    //      WS opens the Notable owners PDF in a preview style app". preview.cjs holds what the document is)
    await fromDock(p, 'workspace')
    await p.waitForSelector(`${WIN('workspace')}[data-open] .wxbar .pill`, { timeout: 20000 })
    await p.waitForTimeout(600)
    await p.locator(`${WIN('workspace')} .wxbar .pill`, { hasText: 'Notable Owners' }).click()
    await p.waitForSelector(`${P}[data-open] .pv-pages .pv-picture`, { timeout: 20000 }).catch(() => {})
    await p.waitForTimeout(900)
    const deck = await p.evaluate((P) => { const w = document.querySelector(P); return { front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, name: w?.querySelector('.pvbar__title b')?.textContent ?? null, tag: w?.querySelector('.pvbar__private')?.textContent.trim() ?? null, pages: w?.querySelectorAll('.pv-pages .pv-page').length ?? 0, asks: (w?.querySelectorAll('.v-empty').length ?? 0) + document.querySelectorAll('.account').length } }, P)
    check(`${T.says}: WS’s Notable Owners opens in Preview, in front, every page of it, with no Private tag on it and nothing asked of them`, deck.front === 'preview' && deck.name === 'Notable Owners.pdf' && deck.tag === null && deck.pages >= 60 && deck.asks === 0, JSON.stringify(deck))
    await close(p, 'preview')
    await close(p, 'workspace')

    // ---- My VIP: a store picked for whoever is looking (myvip.cjs holds it in full); behind its cog, a card,
    // which is a member's (and nobody has points)
    await fromDock(p, 'myvip')
    const M = WIN('myvip')
    await p.waitForSelector(`${M}[data-open] .mv-ask, ${M}[data-open] #mv-panel`, { timeout: 20000 })
    const asks = await p.locator(`${M} .mv-ask`).count()
    if (who) check(`${T.says}: .VIP opens on its store, and never on the pane that asks for an address`, asks === 0, String(asks))
    else {
      check('a visitor: .VIP opens on one pane that asks for an email address, which is no log-in, and there is no way past it without one', asks === 1 && (await p.locator(`${M} .mv-ask input[type=email]`).count()) === 1 && (await p.locator(`${M} .mv-ask__later, ${M} .mv-seg`).count()) === 0, String(asks))
      await p.locator(`${M} .mv-ask input`).fill('visitor@example.com')
      await p.keyboard.press('Enter')
    }
    /** (its shelves are drawn, for whoever is looking now, and no part is still on its way out) */
    const drawn = async () => {
      await p.waitForSelector(`${M} #mv-panel .mv-home`, { timeout: 20000 })
      await p.waitForFunction((M) => !document.querySelector(`${M} [data-leave]`) && !document.querySelector(`${M} [data-enter]`) && !document.querySelector(`${M} #mv-panel [aria-busy], ${M} .mv-parts[aria-busy]`), M, { timeout: 20000 })
      await p.waitForTimeout(200)
    }
    await drawn()
    const picked = await p.evaluate((M) => document.querySelector(`${M} button.mv-as`)?.getAttribute('aria-label') ?? null, M)
    await p.locator(`${M} .mv-seg [data-part="own"]`).click()
    await p.waitForSelector(`${M} #mv-panel[data-part="own"]`, { timeout: 10000 })
    await drawn()
    // (Own is the art alone since Dom's note of 2 Dec, "remove Workspace": no chair. The art has one price for
    // everyone, so it carries none for anybody, and no lock; and it is the pictures alone, with nothing written)
    const own = await p.evaluate((M) => ({ shelves: [...document.querySelectorAll(`${M} #mv-panel .mv-home`)].map((s) => s.dataset.shelf).join(), things: document.querySelectorAll(`${M} #mv-panel .mv-thing`).length, priced: [...document.querySelectorAll(`${M} #mv-panel .mv-open`)].filter((b) => /\$/.test(b.getAttribute('aria-label') ?? '')).length + document.querySelectorAll(`${M} #mv-panel .mv-locked`).length, note: document.querySelectorAll(`${M} #mv-panel h2, ${M} #mv-panel header p`).length }), M)
    const seat = own.shelves === 'art' && own.things === 35 && own.priced === 0 && own.note === 0
    await p.locator(`${M} .mv-seg [data-part="read"]`).click()
    await p.waitForSelector(`${M} #mv-panel[data-part="read"]`, { timeout: 10000 })
    await drawn()
    const members = await p.evaluate((M) => (document.querySelector(`${M} #mv-panel .mv-thing[data-thing="library:in-their-words"] .mv-open`)?.getAttribute('aria-label') ?? '').split(', ').pop(), M)
    check(`${T.says}: .VIP’s store says who it is picked for (“${T.vipWho}”); its Own is the art alone, thirty-five pieces, with no chair, no price and no lock; and a Library book for members says “${T.vipLibrary}”`, picked === T.vipWho && seat && members === T.vipLibrary, JSON.stringify({ picked, own, members }))
    // (the cog is for someone logged in, Dom, 2 Dec; the page behind it still answers a visitor who is sent there,
    // as a store's receipt sends them)
    const cogs = await p.locator(`${M} .mv-cog`).count()
    if (who) await p.locator(`${M} .mv-cog`).click()
    else {
      check('a visitor: .VIP has no cog', cogs === 0, String(cogs))
      await p.evaluate(() => window.shrugDesk.open('yours'))
    }
    await inFrame(p, 'myvip', 'main, .ui-page, body > *')
    await p.waitForTimeout(900)
    const vip = await p.evaluate((W) => { const d = document.querySelector(`${W} iframe`)?.contentDocument; const words = d?.body.innerText.replace(/\s+/g, ' ') ?? ''; const card = d?.querySelector('[class*="m-gold"], [class*="m-silver"], [class*="m-black"], [class*="m-standard"]'); return { words: words.slice(0, 400), stock: card ? (/m-(gold|silver|black|standard)/.exec(card.className)?.[1] ?? null) : null, front: document.querySelector('.wf[data-active]')?.dataset.app } }, WIN('myvip'))
    if (who) check(`${T.says}: behind .VIP’s cog is their card, on ${T.card === 'standard' ? 'the standard stock' : T.card}, which prints ${T.foot} at its foot where its points were; nothing there is a balance or says points`, vip.stock === T.card && vip.words.includes(T.foot) && !/points?\b|\bpts\b|Balance/i.test(vip.words), JSON.stringify(vip))
    else check('a visitor: behind .VIP’s cog there is no card: it asks them to log in for what is theirs, and says nothing of points', vip.stock === null && /log in/i.test(vip.words) && !/points?\b|\bpts\b/i.test(vip.words), JSON.stringify(vip))
    await close(p, 'myvip')

    check(`${T.says}: nothing went wrong on the way`, A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
    await t.ctx.close()
  }

  // ---- a phone: Updates there is the same folder, by the same rule (the phone has no Accredited Investors Only)
  for (const level of ['visitor', 'lp']) {
    const T = TABLE[level]
    const t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still&open=updates' })
    const p = t.page
    const top = '.sb-slot[data-front][data-app="updates"]'
    await p.waitForSelector(`${top} .upp-row`, { timeout: 20000 })
    await p.waitForTimeout(900)
    if (level === 'lp') {
      // (the phone's own Log In, a tray: it is followed by what its head says, a step at a time, as phone-native.cjs follows it)
      await p.locator(`${top} .ios-bar button[aria-label="Log In"]`).tap(); await p.waitForTimeout(900)
      const head = () => p.locator('.ios-tray .lt-head').innerText().catch(() => '')
      const next = async (was) => { for (let i = 0; i < 50; i++) { await p.waitForTimeout(150); const now = await head(); if (now !== was) { await p.waitForTimeout(350); return head() } } return was }
      const first = await head()
      await p.keyboard.type(LEVELS.lp.email); await p.locator('.ios-tray .lt-go').tap()
      let at = await next(first)
      for (let i = 0; i < 8 && at; i++) {
        if (/^(Enter the code|Check your inbox)$/.test(at)) await p.keyboard.type('246810')
        else if (/name/i.test(at)) { await p.locator('.ios-tray .lt-field input').fill('Jordan Avery'); await p.locator('.ios-tray .lt-go').tap() }
        else { await p.keyboard.type('4155550144'); await p.locator('.ios-tray .lt-go').tap() }
        at = await next(at)
      }
      await p.waitForTimeout(900)
    }
    const rows = await p.evaluate((top) => [...document.querySelectorAll(`${top} .upp-row`)].map((r) => `${r.querySelector('.ios-cell__title')?.textContent}:${r.querySelector('.ios-cell__value')?.textContent ?? r.querySelector('.upp-act')?.textContent ?? 'open'}`).join(' | '), top)
    check(`a phone, ${T.says}: Updates lists the same five, the Shrug Capital Update first and theirs to open, ${level === 'lp' ? 'their funds’ to open and the others’ to ask for' : 'each fund’s named and kept for its LPs'}`, rows === (level === 'lp' ? 'Shrug Capital Update:open | Update 1:Request | Update 2:open | Update 3:Request | Update 4:open' : 'Shrug Capital Update:open | Update 1:LPs only | Update 2:LPs only | Update 3:LPs only | Update 4:LPs only'), rows)
    await t.ctx.close()
  }

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
