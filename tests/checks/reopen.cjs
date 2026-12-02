// A window that was closed opens again at its beginning (Dom, 2 Dec: "Reopening an app after closing it should
// open at the beginning step"). Closing ends what a window was doing: opened again by a way in that names only the
// app (its icon in the Dock or on the desk), it is where a first visit finds it, and the address names the app and
// no place in it. What is NOT closing keeps the place: a window put in the Dock and brought back, and a reload with
// the window open. And a way in that names a place (the art's widget on the desk, Read asked for a book of its
// Library by .VIP) still goes there after a close. What is the visitor's own is kept through it: a document they
// wrote in Write. And .VIP is the one window that keeps more: the address it is viewing as (Dom, 2 Dec: "Closing the
// app and re-opening it should keep them 'viewing' as the email user… This is the only app with this interaction").
// (The mechanism is one rule: src/os/reopen.ts.)
//   node reopen.cjs http://127.0.0.1:4341/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = (app) => `.wf[data-app="${app}"]`
/** What the address says: the app it names and the place in it. */
const where = (p) => p.evaluate(() => { const q = new URLSearchParams(location.search); return { open: q.get('open'), at: q.get('at') } })
const said = (w) => `${w.open}${w.at ? '@' + w.at : ''}`
/** Closed by its red light, and gone. */
const shut = async (p, app) => {
  await p.locator(`${W(app)} .wf__light[data-kind="close"]`).click({ force: true })
  await p.waitForFunction((S) => !document.querySelector(`${S}[data-open]`), W(app), { timeout: 8000 })
  await p.waitForTimeout(400)
}
const opened = async (p, app, ms = 900) => {
  await p.waitForSelector(`${W(app)}[data-open]`, { timeout: 20000 })
  await p.waitForTimeout(ms)
}
/** Opened by its Dock icon. */
const dock = async (p, app, ms) => {
  await p.locator(`.dock [data-dock-app="${app}"]`).click()
  await opened(p, app, ms)
}
/** Opened from Apps, where Case Studies, Notepad, Write and the one-pager are since 2 Dec (Dom). */
const apps = async (p, app, ms) => {
  await A.fromApps(p, app)
  await opened(p, app, ms)
}
/** Opened by its icon on the desk. */
const desk = async (p, app, ms) => {
  await p.locator(`[data-desk="${app}"]`).dblclick()
  await opened(p, app, ms)
}
const frameSearch = (p, app) => p.evaluate((S) => { try { return document.querySelector(`${S} iframe`)?.contentWindow?.location.search ?? null } catch { return null } }, W(app))

;(async () => {
  const browser = await A.launch()
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForSelector('.dock [data-dock-app="notes"]', { timeout: 20000 })
  await p.waitForTimeout(1200)

  // ---- Notes: a question and a search; then minimized and brought back; a reload; closed and opened again
  await dock(p, 'notes')
  await p.locator(`${W('notes')} .faq-row`).nth(3).click()
  await p.waitForTimeout(400)
  const notesIn = await where(p)
  await p.locator(`${W('notes')} .wf__light[data-kind="min"]`).click()
  await p.waitForTimeout(600)
  await p.locator('.dock [data-dock-app="notes"]').click()
  await p.waitForTimeout(900)
  const notesBack = { ...(await where(p)), on: await p.evaluate((S) => [...document.querySelectorAll(`${S} .faq-row`)].findIndex((r) => r.hasAttribute('aria-current')), W('notes')) }
  check('Notes on its fourth question, put in the Dock and brought back from its icon, is still on it: minimizing is not closing', said(notesIn) === 'faqs@4' && said(notesBack) === 'faqs@4' && notesBack.on === 3, JSON.stringify({ notesIn, notesBack }))
  await p.reload({ waitUntil: 'load' })
  await opened(p, 'notes', 1400)
  const notesReloaded = { ...(await where(p)), on: await p.evaluate((S) => [...document.querySelectorAll(`${S} .faq-row`)].findIndex((r) => r.hasAttribute('aria-current')), W('notes')) }
  check('a reload with it open brings it back on the same question: a reload is not closing', said(notesReloaded) === 'faqs@4' && notesReloaded.on === 3, JSON.stringify(notesReloaded))
  await p.locator(`${W('notes')} .side__top input`).fill('fund')
  await p.waitForTimeout(300)
  await shut(p, 'notes')
  await dock(p, 'notes')
  const notesAgain = { ...(await where(p)), on: await p.evaluate((S) => [...document.querySelectorAll(`${S} .faq-row`)].findIndex((r) => r.hasAttribute('aria-current')), W('notes')), search: await p.locator(`${W('notes')} .side__top input`).inputValue() }
  check('closed and opened again from the Dock, Notes is at its beginning: the first question, no search, and the address names Notes and no question', said(notesAgain) === 'faqs' && notesAgain.on === 0 && notesAgain.search === '', JSON.stringify(notesAgain))
  await shut(p, 'notes')

  // ---- Portfolio: a company picked
  await dock(p, 'finder')
  await p.locator(`${W('finder')} [data-company]`).nth(2).click()
  await p.waitForTimeout(400)
  const pfIn = await where(p)
  await shut(p, 'finder')
  await dock(p, 'finder')
  // (a Portfolio window just opened has its first company lit for the keyboard, as a Finder window does, and the address names none)
  const pfAgain = { ...(await where(p)), lit: await p.evaluate((S) => [...document.querySelectorAll(`${S} .pf-file[data-company]`)].findIndex((f) => f.getAttribute('aria-selected') === 'true'), W('finder')) }
  check('Portfolio with a company picked, closed and opened again, is on every company with none picked: the address names none, and the first is lit as on a first visit', /^portfolio@/.test(said(pfIn)) && said(pfAgain) === 'portfolio' && pfAgain.lit === 0, JSON.stringify({ pfIn, pfAgain }))
  await shut(p, 'finder')

  // ---- Case Studies: something typed in it
  await apps(p, 'terminal')
  const termFirst = await p.evaluate((S) => document.querySelector(`${S} .term__log`).innerText, W('terminal'))
  await p.locator(`${W('terminal')} input`).first().fill('help')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(500)
  const termIn = await p.evaluate((S) => document.querySelector(`${S} .term__log`).innerText, W('terminal'))
  await shut(p, 'terminal')
  await apps(p, 'terminal')
  const termAgain = await p.evaluate((S) => document.querySelector(`${S} .term__log`).innerText, W('terminal'))
  check('Case Studies with something typed in it, closed and opened again, is a fresh prompt with its opening lines', termIn !== termFirst && termAgain === termFirst, JSON.stringify({ first: termFirst.length, typed: termIn.length, again: termAgain.length }))
  await shut(p, 'terminal')

  // ---- Mail: a conversation open (let in by its password first, lib.cjs; closed, it does not ask again)
  await dock(p, 'mail')
  await A.unlockMail(p)
  await p.locator(`${W('mail')} .ml-row`).first().click()
  await p.waitForTimeout(700)
  const mailIn = await where(p)
  await shut(p, 'mail')
  await dock(p, 'mail')
  const mailAgain = { ...(await where(p)), rows: await p.locator(`${W('mail')} .ml-row`).count(), reading: await p.locator(`${W('mail')} article.ml-msg`).count(), asks: await p.locator(`${W('mail')} .ml-gate`).count() }
  check('Mail with a conversation open, closed and opened again, is on its inbox with nothing open, and does not ask for its password again', /^mail@/.test(said(mailIn)) && said(mailAgain) === 'mail' && mailAgain.rows > 0 && mailAgain.reading === 0 && mailAgain.asks === 0, JSON.stringify({ mailIn, mailAgain }))
  await shut(p, 'mail')

  // ---- Read: Catalog
  await dock(p, 'books', 1500)
  await p.locator(`${W('books')} .ss-window__bar [role="tab"]`, { hasText: 'Catalog' }).click()
  await p.waitForTimeout(600)
  const readIn = await where(p)
  await shut(p, 'books')
  await dock(p, 'books', 1500)
  const readAgain = { ...(await where(p)), tab: await p.evaluate((S) => document.querySelector(`${S} .ss-window__bar [role="tab"][aria-selected="true"]`)?.textContent ?? null, W('books')) }
  check('Read on its Catalog, closed and opened again, is on the Book Store’s Home', said(readIn) === 'books@all' && said(readAgain) === 'books' && readAgain.tab === 'Home', JSON.stringify({ readIn, readAgain }))
  await shut(p, 'books')

  // ---- Own: a piece, and Gallery; and the art's widget, a way in that names a piece, after a close
  await dock(p, 'store', 1500)
  await p.waitForFunction((S) => !!document.querySelector(`${S} iframe`)?.contentDocument?.querySelector('.ui-prod'), W('store'), { timeout: 20000 })
  await p.evaluate((S) => document.querySelector(`${S} iframe`).contentDocument.querySelector('.ui-prod').click(), W('store'))
  await p.waitForFunction((S) => /[?&]p=/.test(document.querySelector(`${S} iframe`)?.contentWindow?.location.search ?? ''), W('store'), { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(1200)
  const ownPiece = await where(p)
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/before-reopen-own-on-a-piece.png` })
  await shut(p, 'store')
  await dock(p, 'store', 2000)
  await p.waitForFunction((S) => !!document.querySelector(`${S} iframe`)?.contentDocument?.querySelector('.ui-prod'), W('store'), { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(800)
  const ownAgain = { ...(await where(p)), face: await p.evaluate((S) => document.querySelector(`${S} .own-faces [aria-selected="true"]`)?.dataset.part ?? null, W('store')), frame: await frameSearch(p, 'store') }
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/after-reopen-own-at-its-front.png` })
  check('Own on a piece, closed and opened again from the Dock, is on its front, Cinematic, and the address names Own and no piece', /^artstore@art-/.test(said(ownPiece)) && said(ownAgain) === 'artstore' && ownAgain.face === 'cinematic' && ownAgain.frame === '?k=art', JSON.stringify({ ownPiece, ownAgain }))
  await p.locator(`${W('store')} .own-faces [data-part="gallery"]`).click()
  await p.waitForTimeout(600)
  const ownFace = await where(p)
  await shut(p, 'store')
  await dock(p, 'store', 1500)
  const ownFront = { ...(await where(p)), face: await p.evaluate((S) => document.querySelector(`${S} .own-faces [aria-selected="true"]`)?.dataset.part ?? null, W('store')) }
  check('Own on Gallery, closed and opened again, is on Cinematic', said(ownFace) === 'artstore@gallery' && said(ownFront) === 'artstore' && ownFront.face === 'cinematic', JSON.stringify({ ownFace, ownFront }))
  await shut(p, 'store')
  const piece = await p.evaluate(() => document.querySelector('.aw__says b')?.textContent ?? null)
  await p.locator('.aw').click()
  await opened(p, 'store', 600)
  await p.waitForFunction((S) => /[?&]p=/.test(document.querySelector(`${S} iframe`)?.contentWindow?.location.search ?? ''), W('store'), { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(700)
  const byWidget = { ...(await where(p)), frame: await frameSearch(p, 'store'), title: await p.evaluate((S) => document.querySelector(`${S} iframe`)?.contentDocument?.querySelector('.ui-col h1, .ui-col .t-title')?.textContent ?? '', W('store')) }
  check('after Own was closed, the art’s widget, which names a piece, still opens Own on that piece', /^artstore@art-/.test(said(byWidget)) && /[?&]p=art-/.test(byWidget.frame ?? '') && byWidget.title === piece, JSON.stringify({ piece, byWidget }))
  await shut(p, 'store')

  // ---- WS: a color's studio
  await dock(p, 'workspace', 1500)
  await p.locator(`${W('workspace')} .fl-slab`).nth(1).click()
  await p.waitForTimeout(1200)
  const wsIn = await p.evaluate((S) => ({ back: !!document.querySelector(`${S} .wxbar__back`), home: !!document.querySelector(`${S} .wxbar__home`) }), W('workspace'))
  await shut(p, 'workspace')
  await dock(p, 'workspace', 1500)
  const wsAgain = { ...(await where(p)), back: await p.locator(`${W('workspace')} .wxbar__back`).count(), slabs: await p.locator(`${W('workspace')} .fl-slab`).count() }
  check('WS in a color’s studio, closed and opened again, is on the colors', wsIn.back && said(wsAgain) === 'workspace' && wsAgain.back === 0 && wsAgain.slabs > 0, JSON.stringify({ wsIn, wsAgain }))
  await shut(p, 'workspace')

  // ---- ModRetro: its book's page
  await desk(p, 'modretro', 1500)
  await p.locator(`${W('modretro')} .md-tile[data-ware="book"]`).click()
  await p.waitForTimeout(1500)
  const mdIn = await where(p)
  await shut(p, 'modretro')
  await desk(p, 'modretro', 1200)
  const mdAgain = { ...(await where(p)), shelf: await p.evaluate((S) => { const el = document.querySelector(`${S} .md`); return !!el && !el.hidden }, W('modretro')), back: await p.locator(`${W('modretro')} .storeback`).count() }
  check('ModRetro on its book’s page, closed and opened again, is on its front', /^modretro@/.test(said(mdIn)) && said(mdAgain) === 'modretro' && mdAgain.shelf && mdAgain.back === 0, JSON.stringify({ mdIn, mdAgain }))
  await shut(p, 'modretro')

  // ---- Hall of Fame: Portfolio, one company, a search
  await desk(p, 'halloffame', 1500)
  await p.locator(`${W('halloffame')} #mr-tab-portfolio`).click()
  await p.waitForTimeout(300)
  await p.locator(`${W('halloffame')} .mr-side .mr-trends button[data-company="Hadrian"]`).click()
  await p.waitForTimeout(300)
  await p.locator(`${W('halloffame')} .mr-search input`).fill('the')
  await p.waitForTimeout(300)
  await shut(p, 'halloffame')
  await desk(p, 'halloffame', 1500)
  const hall = await p.evaluate((S) => ({ tab: document.querySelector(`${S} [role="tab"][aria-selected="true"]`)?.id ?? null, company: document.querySelector(`${S} .mr-trends button[aria-current="true"]`)?.dataset.company ?? null, search: document.querySelector(`${S} .mr-search input`)?.value ?? null, top: document.querySelector(`${S} .mr`)?.scrollTop ?? null }), W('halloffame'))
  check('Hall of Fame on Portfolio, one company and a search, closed and opened again, is on For You, every company, the top of the feed and no search', hall.tab === 'mr-tab-foryou' && hall.company === '' && hall.search === '' && hall.top === 0, JSON.stringify(hall))
  await shut(p, 'halloffame')

  // ---- Write: a document typed; closed and opened again it is on its list, as a first visit is, and the typed one is
  // kept there. (With an essay in it, the Manifesto, Write opens on its list: Dom, 2 Dec. A document is begun there)
  await apps(p, 'write', 1200)
  await p.locator(`${W('write')} .wr-file[data-file="new"]`).click()
  await p.waitForSelector(`${W('write')} .wr-text`, { timeout: 8000 })
  await p.locator(`${W('write')} .wr-text`).click()
  await p.keyboard.type('[A line of my own.]')
  await p.waitForTimeout(700)
  await shut(p, 'write')
  await apps(p, 'write', 1200)
  const wrAgain = await p.evaluate((S) => ({ text: !!document.querySelector(`${S} .wr-sheet`), list: [...document.querySelectorAll(`${S} .wr-file .wr-file__name, ${S} .wr-essay__open`)].map((f) => f.getAttribute('aria-label') ?? f.textContent).join(' | '), kept: (JSON.parse(localStorage.getItem('shrug:write.v1') ?? 'null')?.docs ?? []).map((d) => d.html).join(' ') }), W('write'))
  check('Write with a document typed in, closed and opened again, is on its list of documents, as a first visit is: the essay, and the document they wrote, which is kept', !wrAgain.text && /^Tech Cultural Infrastructure, by Niv \| New Document \| Untitled$/.test(wrAgain.list) && /A line of my own/.test(wrAgain.kept), JSON.stringify(wrAgain))
  await shut(p, 'write')

  // ---- Preview: Notable Owners from WS, closed, opened again by name (Case Studies' `open preview`): the one-pager
  await dock(p, 'workspace', 1500)
  await p.locator(`${W('workspace')} .fl-slab`).nth(1).click()
  await p.waitForTimeout(1200)
  await p.locator(`${W('workspace')} .fl-owners`).click()
  await opened(p, 'preview', 1200)
  const pvIn = await where(p)
  await shut(p, 'preview')
  await shut(p, 'workspace')
  await apps(p, 'terminal')
  await p.locator(`${W('terminal')} input`).first().fill('open preview')
  await p.keyboard.press('Enter')
  await opened(p, 'preview', 1200)
  const pvAgain = { ...(await where(p)), name: await p.evaluate((S) => document.querySelector(`${S} .pvbar__title b`)?.textContent ?? null, W('preview')) }
  check('Preview with Notable Owners open, closed and opened again by its name, has put the document away: it has the one-pager, and the address names no document', said(pvIn) === 'preview@notable-owners' && said(pvAgain) === 'preview' && pvAgain.name === 'One-pager.pdf', JSON.stringify({ pvIn, pvAgain }))
  await shut(p, 'preview')
  await shut(p, 'terminal')

  // ---- Accredited Investors Only: a step in; then all the way through
  const I = W('investors')
  const kind = () => p.evaluate((I) => document.querySelector(`${I} .inv-page`)?.dataset.kind ?? null, I)
  const go = async () => { await p.locator(`${I} .inv-go`).click(); await p.waitForTimeout(650) }
  const chose = async (text) => { await p.locator(`${I} .inv-choice`, { hasText: text }).first().click(); await p.waitForTimeout(950) }
  await desk(p, 'investors')
  await go()
  await chose('Yes')
  const invIn = await kind()
  await shut(p, 'investors')
  await desk(p, 'investors')
  const invAgain = await kind()
  check('Accredited Investors Only a question in, closed and opened again, is on its first page', invIn !== 'intro' && invAgain === 'intro', JSON.stringify({ invIn, invAgain }))
  await go()
  await chose('No')
  await p.locator(`${I} .inv-choice`, { hasText: 'Becoming an LP' }).first().click()
  await p.waitForTimeout(150)
  await go()
  await chose('Yes')
  await chose('$100,000 to $250,000')
  await chose('A few times a year')
  await go()
  await p.locator(`${I} input[type=email]`).fill('pat@shrug.vip')
  await p.locator(`${I} input[type=text]`).fill('Pat Example')
  await go()
  await p.waitForSelector(`${I} .inv-page[data-kind="done"]`, { timeout: 8000 }).catch(() => {})
  const sent = await kind()
  await shut(p, 'investors')
  await desk(p, 'investors')
  const sentAgain = await kind()
  await go()
  const cleared = await p.evaluate((I) => [...document.querySelectorAll(`${I} .inv-choice`)].filter((c) => c.getAttribute('aria-checked') === 'true').length, I)
  check('sent, closed and opened again, it is on its first page with every answer cleared, so that it can be gone through again', sent === 'done' && sentAgain === 'intro' && cleared === 0, JSON.stringify({ sent, sentAgain, cleared }))
  await shut(p, 'investors')
  check('nothing went wrong on the way (a visitor)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- .VIP, for a visitor who gave an address: still viewing as it, on Read, its beginning (Dom, 2 Dec)
  // (Read's Home has every book's photograph since 2 Dec: a window closed while one far down it is still on its way
  // has the browser give that request up, which is not something gone wrong. lib.cjs, keeping)
  t = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' }))
  p = t.page
  await p.waitForSelector('.dock [data-dock-app="myvip"]', { timeout: 20000 })
  await p.waitForTimeout(1200)
  const V = W('myvip')
  // (and how "Viewing as" stands: the address in it seen, and clear of the cog. Dom, 2 Dec: "There's a bug… when I view
  // the store and then X out of the app": opened again it was squeezed to its two words, the cog over its end)
  const vipNow = (p) => p.evaluate((V) => { const b = document.querySelector(`${V} button.mv-as`); const who = b?.querySelector('.mv-as__who'); const a = b?.getBoundingClientRect(); const c = document.querySelector(`${V} .mv-cog`)?.getBoundingClientRect(); return { face: document.querySelector(`${V} [data-face]`)?.dataset.face ?? null, part: document.querySelector(`${V} .mv-seg [aria-selected="true"]`)?.dataset.part ?? null, as: b?.getAttribute('aria-label') ?? null, shown: who ? (who.clientWidth >= who.scrollWidth ? who.textContent : '(cut)') : null, clear: !c || (!!a && a.right <= c.left), pane: document.querySelectorAll(`${V} .mv-ask`).length, frames: document.querySelectorAll(`${V} iframe`).length } }, V)
  /** The welcome sheet an address given brings, put away (Dom, 2 Dec: "You're now viewing … VIP Store"). */
  const welcomed = async (p) => {
    await p.waitForTimeout(400)
    if (await p.locator(`${V} .mv-welcome`).count()) await p.locator(`${V} .mv-welcome button`).click()
    await p.waitForTimeout(300)
  }
  await dock(p, 'myvip', 1200)
  await p.locator(`${V} .mv-ask input`).fill('pat@ramp.com')
  await p.keyboard.press('Enter')
  await p.waitForSelector(`${V} #mv-panel .mv-home`, { timeout: 20000 })
  await welcomed(p)
  await p.locator(`${V} .mv-seg [data-part="own"]`).click()
  await p.waitForTimeout(700)
  const vipIn = await where(p)
  // (and on a piece's page inside it)
  await p.locator(`${V} #mv-panel .mv-thing[data-thing="art-2"] .mv-open`).click()
  await p.waitForSelector(`${V} .mv-inside iframe`, { timeout: 20000 })
  await p.waitForTimeout(1200)
  const pieceIn = await where(p)
  await shut(p, 'myvip')
  await dock(p, 'myvip', 1200)
  await p.waitForSelector(`${V} #mv-panel .mv-home`, { timeout: 20000 })
  const vipAgain = { ...(await where(p)), ...(await vipNow(p)) }
  check('.VIP, given an address by someone not logged in, on Own and then on a piece’s page inside it, closed and opened again from the Dock, is still viewing as that address, on its beginning, Read, and not on its pane or the piece; the address names .VIP and no part', said(vipIn) === 'vip@own' && said(pieceIn) === 'vip@art-2' && said(vipAgain) === 'vip' && vipAgain.face === 'store' && vipAgain.part === 'read' && vipAgain.as === 'Viewing as pat@ramp.com' && vipAgain.pane === 0 && vipAgain.frames === 0, JSON.stringify({ vipIn, pieceIn, vipAgain }))
  check('…and its “Viewing as” shows the address whole, as before the close: not squeezed to its two words', vipAgain.shown === 'pat@ramp.com', JSON.stringify(vipAgain))
  // (a reload is not closing, and is not this: it forgets who .VIP was viewing as. Dom, 2 Dec: "Hard refresh should
  // clear who I'm viewing as in the VIP store")
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector(`${V}[data-open] .mv-ask input`, { timeout: 30000 })
  await p.waitForTimeout(600)
  const reloaded = { ...(await vipNow(p)), stored: await p.evaluate(() => [sessionStorage, localStorage].flatMap((s) => Object.keys(s).filter((k) => /pat@ramp\.com/.test(s.getItem(k) ?? ''))).join()) }
  check('a reload with .VIP open brings the window back on its pane: who it was viewing as is forgotten, and kept in no storage', reloaded.face === 'ask' && reloaded.pane === 1 && reloaded.stored === '', JSON.stringify(reloaded))
  await shut(p, 'myvip')

  // ---- .VIP, for a member looking as another address: still looking as it, on Read (an address that has room to be
  // whole in the bar, with the cog beside it, only where the bar is measured right after the window is opened again)
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('riley@shrug.vip')
  await p.locator('.account input[type=email]').press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  await p.keyboard.type('415 555 0163')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  if (await p.locator('.account__go').count()) {
    await p.keyboard.type('Riley Example')
    await p.locator('.account__go').click()
    await p.waitForTimeout(1500)
  }
  await dock(p, 'myvip', 1200)
  await p.waitForSelector(`${V} #mv-panel .mv-home`, { timeout: 20000 })
  await p.locator(`${V} .mv-seg [data-part="own"]`).click()
  await p.waitForTimeout(500)
  await p.locator(`${V} button.mv-as`).click()
  await p.waitForSelector(`${V} .mv-pop input`, { timeout: 5000 })
  // (pressed by the pointer, nothing in the field is chosen: it is pressed into and typed over. Dom, 2 Dec)
  await p.locator(`${V} .mv-pop input`).fill('trae.stephens@foundersfund.com')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(1500)
  await welcomed(p)
  const memberIn = { ...(await where(p)), as: await p.evaluate((V) => document.querySelector(`${V} button.mv-as`)?.getAttribute('aria-label') ?? null, V) }
  await shut(p, 'myvip')
  await dock(p, 'myvip', 1500)
  await p.waitForSelector(`${V} #mv-panel .mv-home`, { timeout: 20000 })
  const memberAgain = { ...(await where(p)), ...(await vipNow(p)) }
  check('.VIP, for a member on Own looking as another address, closed and opened again, is on Read, still looking as that address', said(memberIn) === 'vip@own' && memberIn.as === 'Viewing as trae.stephens@foundersfund.com' && said(memberAgain) === 'vip' && memberAgain.part === 'read' && memberAgain.as === 'Viewing as trae.stephens@foundersfund.com' && memberAgain.pane === 0 && memberAgain.shown === 'trae.stephens@foundersfund.com' && memberAgain.clear, JSON.stringify({ memberIn, memberAgain }))
  check('…its “Viewing as” shows the address whole, and the cog stands beside it, not on it', memberAgain.shown === 'trae.stephens@foundersfund.com' && memberAgain.clear, JSON.stringify(memberAgain))
  // (and a way in that names a place goes there after a close: a book of the Library pressed in .VIP opens Read on it)
  const libraryBook = `${V} #mv-panel .mv-thing[data-thing="library:frequently-asked"] .mv-open`
  await p.locator(libraryBook).click()
  await opened(p, 'books', 1500)
  const bookIn = await p.evaluate((S) => document.querySelector(`${S} .ss-window`)?.hasAttribute('data-reading') ?? false, W('books'))
  await shut(p, 'books')
  await p.locator(libraryBook).click()
  await opened(p, 'books', 1500)
  const bookAgain = await p.evaluate((S) => document.querySelector(`${S} .ss-window`)?.hasAttribute('data-reading') ?? false, W('books'))
  check('a book of the Library pressed in .VIP opens Read on it, in the reader, and again after Read was closed: a way in that names a place is not reopening', bookIn && bookAgain, JSON.stringify({ bookIn, bookAgain }))
  await shut(p, 'books')
  // (and a reload, for someone logged in: themselves again, not the address they were looking as)
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector(`${V}[data-open] #mv-panel`, { timeout: 30000 })
  await p.waitForTimeout(900)
  const memberReloaded = await vipNow(p)
  check('a reload, for a member looking as another address: .VIP is theirs again, viewing as themselves', memberReloaded.as === 'Viewing as riley@shrug.vip' && memberReloaded.pane === 0, JSON.stringify(memberReloaded))
  check('nothing went wrong on the way (.VIP)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
