// The stores tailored to a whitelisted domain (Dom, 9 Dec: "Can you build the capability for specific views in the
// VIP app to work for the whitelisted domains? Loosely there should be some logic to include chairs that match the
// brand colours, artwork that's relevant to the team/members/company, and the same for books both ours and
// external."; and 23 Dec, once .VIP had stopped showing products, of whether that order should be the stores':
// "Apply in stores"). The rule is store/shared/views.ts (`tailor`, `shelfFirst`), and has its own tests (store/
// tests/views.mjs); the form is in src/apps/settings-domains.tsx; the shelves read it in src/os/shop.ts
// (`useShelf`), Own's pages are handed it by the desk (src/apps/storefront.tsx), and WS puts the chairs among the
// colours it opens on (src/data/workspace.ts, `paintsOf`).
//
// Held here, in the demo (which keeps the whitelist in this browser; the real site keeps it in Airtable's
// Domains): a whitelist entry's form has "Shown First" under it, with the company, its brand colours and
// keywords, and what they put first shown as it is typed, each thing with why; a colour that is not one is said
// so and cannot be saved; a product is picked by hand and taken out again; it is saved with the form and kept;
// .VIP, given an address at that domain in Email or Code, says it in its bar and shows no shelf (since Dom's
// notes of 8 Dec .VIP shows no products: "No longer browse products inside the VIP app"); and for a visitor who
// gives .VIP an address at that domain the stores put those things first, each its own: WS opens on the chairs in
// the brand colours, and on as many colours as it always does; Own's first piece is the one picked, in a window
// that was already open and is left scrolled where it was; Read's shelves begin with the books found, Shrug's own
// still before the ones it loves; and in each store everything else follows as it did, with nothing taken away.
//   node vip-views.cjs http://127.0.0.1:4306/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = '.wf[data-app="admin"]'
const BOX = `${W} [data-sets-domains]`
const PANE = `${W} [data-sets-pane="domain"]`
const WIN = '.wf[data-app="myvip"]'
const OWNER = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }
const KEPT = 'shrug:domains-demo.v1'

;(async () => {
  const browser = await A.launch()
  const logIn = async (p, who) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account input[type=email]').fill(who.email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(who.phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    if (who.name) await p.keyboard.type(who.name)
    await p.locator('.account__go').click(); await p.waitForTimeout(1300)
  }
  const logOut = async (p) => {
    await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
    await p.locator('.account__row', { hasText: 'Log Out' }).click()
    await p.waitForTimeout(900)
  }
  const settings = async (p) => {
    await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
    await p.locator('.account__row', { hasText: 'Open Settings' }).click()
    await p.waitForSelector(`${W}[data-open] [data-sets-pane="apps"]`, { timeout: 15000 })
    await p.waitForTimeout(700)
    await p.locator(`${W} [data-sets-go="myvip"]`).click()
    await p.waitForSelector(`${BOX} [data-sets-domain]`, { timeout: 8000 })
    await p.waitForTimeout(300)
  }
  const openRow = async (p, domain) => {
    await p.locator(`${BOX} [data-sets-domain="${domain}"] .sets-row__open`).click()
    await p.waitForSelector(`${PANE} [data-sets-view]`, { timeout: 5000 })
    // (what it puts first is worked out of the store, which is read once)
    await p.waitForFunction((PANE) => !/Reading/.test(document.querySelector(`${PANE} [data-sets-view-none]`)?.textContent ?? ''), PANE, { timeout: 20000 })
    await p.waitForTimeout(200)
  }
  /** The view's part of an entry's form, as it stands. */
  const view = (p) =>
    p.evaluate((PANE) => {
      const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : null)
      const box = document.querySelector(`${PANE} [data-sets-view]`)
      const value = (name) => document.querySelector(`${PANE} [data-sets-field="${name}"]`)?.value ?? null
      return {
        head: text(document.querySelector(`${PANE} .sets-view__head .sets-sub`)),
        names: [...box.querySelectorAll('.sets-field__name')].map(text).join(' | '),
        company: value('company'),
        companyHint: document.querySelector(`${PANE} [data-sets-field="company"]`)?.placeholder ?? null,
        colours: value('colours'),
        words: value('words'),
        dots: [...document.querySelectorAll(`${PANE} [data-sets-view-colours] i`)].map((i) => getComputedStyle(i).backgroundColor),
        // (each has a ring round it, so that a white one is seen on the white box)
        ringed: [...document.querySelectorAll(`${PANE} [data-sets-view-colours] i`)].every((i) => getComputedStyle(i).boxShadow !== 'none'),
        problem: text(box.querySelector('[data-problem]')),
        label: document.querySelector(`${PANE} [data-sets-view-first]`)?.getAttribute('aria-label') ?? null,
        first: [...document.querySelectorAll(`${PANE} [data-sets-first]`)].map((row) => `${text(row.querySelector('.sets-item__title'))} / ${text(row.querySelector('[data-sets-first-why]'))}${row.querySelector('[data-sets-first-x]') ? ' / x' : ''}`),
        none: text(document.querySelector(`${PANE} [data-sets-view-none]`)),
        note: text(document.querySelector(`${PANE} [data-sets-view-note]`)),
        said: text(document.querySelector(`${PANE} .sets-prod__said`)),
        ready: document.querySelector(`${PANE} [data-sets-domain-save]`)?.disabled === false,
        // (the first box is the entry's own: its fields are as they were)
        entry: [...document.querySelector(`${PANE} .sets-box`).querySelectorAll('.sets-field__name, .sets-row__name')].map(text).join(' | '),
      }
    }, PANE)
  const fill = async (p, name, typed) => { await p.locator(`${PANE} [data-sets-field="${name}"]`).fill(typed); await p.waitForTimeout(250) }

  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1200)
  await logIn(p, OWNER)
  await settings(p)

  // ---- The form
  await openRow(p, 'foundersfund.com')
  let at = await view(p)
  check('a whitelist entry’s form has “Shown First” under it: Company (read from the domain where it is left empty), Brand Colours and Keywords, with one line on what they do; the entry’s own fields are as they were', at.head === 'Shown First' && at.names === 'Company | Brand Colours | Keywords' && at.company === '' && at.companyHint === 'Foundersfund' && at.colours === '' && at.words === '' && at.entry === 'Domain or Email | Its people are | Whitelisted | Note' && at.note === 'Its people see these first in WS, Own and Read: chairs nearest the brand colours, and art and books that mention the company or a keyword.', JSON.stringify(at))
  check('with nothing written of it, nothing is put first, and it says so; nothing is to be saved', at.first.length === 0 && at.none === 'Nothing yet.' && at.dots.length === 0 && !at.ready, JSON.stringify(at))
  await fill(p, 'colours', '#000000, #FFF')
  at = await view(p)
  check('brand colours typed as hex are shown as dots, each ringed (a white one is seen), and put first the chair nearest each, in the colours’ order, each said to be there for its colour', at.dots.join(' | ') === 'rgb(0, 0, 0) | rgb(255, 255, 255)' && at.ringed && JSON.stringify(at.first) === JSON.stringify(['Matte Leather / Chair · Brand colour', 'Supersonic / Chair · Brand colour']) && at.problem === null && at.ready && at.said === '1 change not saved', JSON.stringify(at))
  await fill(p, 'colours', '#000000, black')
  at = await view(p)
  check('a colour that is not a hex code is said so under the field, and the form cannot be saved', at.problem === 'Write each colour as a hex code, like #ff302c. Six at most.' && !at.ready, JSON.stringify(at))
  await fill(p, 'colours', '#000000, #ffffff')
  await fill(p, 'company', 'Founders Fund')
  // (two keywords: one finds the book that leads the books Shrug loves as it is, the other one further along)
  await fill(p, 'words', 'Peter Thiel, Balaji')
  at = await view(p)
  const book = at.first.find((row) => /^Zero to One \//.test(row))
  check('a keyword puts first the book that is written of with it (“Peter Thiel”: Zero to One; “Balaji”: The Anthology of Balaji), said to be relevant; the list is named for the company as written', book === 'Zero to One / Book · Relevant' && at.first.includes('The Anthology of Balaji / Book · Relevant') && at.label === 'Shown first for Founders Fund' && at.first.slice(0, 2).join(' | ') === 'Matte Leather / Chair · Brand colour | Supersonic / Chair · Brand colour' && at.problem === null && at.ready, JSON.stringify(at))
  const matched = at.first.length

  // ---- Picked by hand
  const add = p.locator(`${PANE} [data-sets-view-add]`)
  const groups = await p.evaluate((PANE) => [...document.querySelectorAll(`${PANE} [data-sets-view-add] optgroup`)].map((g) => `${g.label}:${g.children.length > 0}`).join(' | '), PANE)
  // (a piece well along Own's shelf: one that is first already would say nothing of the order it is given)
  const art = await p.evaluate((PANE) => { const all = [...document.querySelectorAll(`${PANE} [data-sets-view-add] optgroup[label="Art"] option`)]; const o = all[Math.min(7, all.length - 1)]; return o ? { id: o.value, name: o.textContent.trim() } : null }, PANE)
  await add.selectOption(art.id); await p.waitForTimeout(300)
  at = await view(p)
  const picked = at.first.find((row) => row.startsWith(`${art.name} /`))
  check('“Add Product…” offers the store’s chairs, art and books; one picked is put first among its kind, said to be picked, with an x to take it out', groups === 'Chairs:true | Art:true | Books:true' && picked === `${art.name} / Art · Picked / x` && at.first.length === matched + 1 && at.first.filter((row) => / \/ x$/.test(row)).length === 1, JSON.stringify({ groups, art, first: at.first }))
  const offered = await p.evaluate(([PANE, id]) => [...document.querySelectorAll(`${PANE} [data-sets-view-add] option`)].some((o) => o.value === id), [PANE, art.id])
  await p.locator(`${PANE} [data-sets-first="${art.id}"] [data-sets-first-x]`).click(); await p.waitForTimeout(300)
  at = await view(p)
  check('…it is no longer offered while it is picked; and its x takes it out again', !offered && at.first.length === matched && !at.first.some((row) => row.startsWith(`${art.name} /`)), JSON.stringify(at.first))
  await add.selectOption(art.id); await p.waitForTimeout(300)

  // ---- Saved, and kept
  await p.locator(`${PANE} [data-sets-domain-save]`).click(); await p.waitForTimeout(600)
  at = await view(p)
  const saved = at.first
  check('Save says so, and the form holds what was saved', at.said === 'Saved' && !at.ready && at.company === 'Founders Fund' && at.colours === '#000000, #ffffff' && at.words === 'Peter Thiel, Balaji' && saved.length === matched + 1, JSON.stringify(at))
  await p.reload(); await p.waitForTimeout(1800)
  await settings(p)
  await openRow(p, 'foundersfund.com')
  at = await view(p)
  check('a reload keeps it', at.company === 'Founders Fund' && at.colours === '#000000, #ffffff' && at.words === 'Peter Thiel, Balaji' && JSON.stringify(at.first) === JSON.stringify(saved) && !at.ready, JSON.stringify(at))
  await openRowBack(p)
  await openRow(p, 'ramp.com')
  at = await view(p)
  check('another entry’s view is its own: nothing written of it', at.company === '' && at.companyHint === 'Ramp' && at.colours === '' && at.words === '' && !at.first.some((row) => / \/ x$/.test(row)), JSON.stringify(at))
  const kept = await p.evaluate((KEPT) => window.localStorage.getItem(KEPT), KEPT)
  await p.locator(`${W} .wf__light[data-kind="close"]`).click().catch(() => {})
  await p.waitForTimeout(500)

  // ---- .VIP, for an address at that domain. Since Dom's notes of 8 Dec ("No longer browse products inside the VIP
  // app") .VIP has no shelves, so nothing is put first in it: the view is kept, and is had by the rule and the form
  // above. What is held of .VIP here is that an address at the domain, given in Email or Code, is taken, the bar says
  // it, and no shelf is drawn for it.
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await p.waitForSelector(`${WIN}[data-open] .mv-eoc`, { timeout: 20000 })
  await p.locator(`${WIN} .mv-eoc`).click()
  await p.locator(`${WIN} .mv-eoc__sheet input`).fill('sam@foundersfund.com')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(1200)
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await p.waitForTimeout(800)
  const bar = await p.evaluate((W) => ({ says: document.querySelector(`${W} .mv-eoc`)?.textContent.trim() ?? null, shelves: document.querySelectorAll(`${W} :is(#mv-panel, [data-shelf], .mv-thing)`).length }), WIN)
  check('given in .VIP’s Email or Code, an address at the domain is what its bar says; .VIP shows no shelf for it (Dom, 8 Dec: no products in .VIP)', bar.says === 'sam@foundersfund.com' && bar.shelves === 0, JSON.stringify(bar))
  await p.locator(`${WIN} .wf__light[data-kind="close"]`).click().catch(() => {})
  await p.waitForTimeout(400)

  // ---- The stores, for a visitor who gives .VIP an address at that domain (Dom, 23 Dec: "Apply in stores"). What
  // the entry puts first is read from the form as it was saved: the chairs lead WS, the art Own, the books Read
  const firstOf = (kind) => saved.filter((row) => row.split(' / ')[1].startsWith(`${kind} ·`)).map((row) => row.split(' / ')[0])
  const first = { chairs: firstOf('Chair'), art: firstOf('Art'), books: firstOf('Book') }
  await logOut(p)
  const dock = async (app) => { await p.locator(`.dock [data-dock-app="${app}"]`).first().click(); await p.waitForTimeout(600) }
  const shut = async (app) => { await p.locator(`.wf[data-app="${app}"] .wf__light[data-kind="close"]`).click().catch(() => {}); await p.waitForTimeout(400) }
  const WS = '.wf[data-app="workspace"]'
  const READ = '.wf[data-app="books"]'
  /** WS's opening row: the colours it opens on, by name, and how many are in the slab of the more. */
  const slabs = async () => {
    await p.waitForSelector(`${WS}[data-open] .fl-slab b`, { timeout: 20000 })
    await p.waitForTimeout(900)
    return p.evaluate((WS) => ({ names: [...document.querySelectorAll(`${WS} .fl-slab:not(.more) b`)].map((b) => b.textContent.trim()), more: document.querySelectorAll(`${WS} .fl-slab.more .fl-mosaic i`).length, broken: [...document.querySelectorAll(`${WS} .fl-slab:not(.more) b`)].filter((b) => { const r = document.createRange(); r.selectNodeContents(b); return r.getClientRects().length > b.textContent.trim().split(/\s+/).length }).map((b) => b.textContent.trim()) }), WS)
  }
  /** Read's Catalog: its two shelves, Shrug's own and the ones it loves, each by its books' names. */
  const shelves = async () => {
    await p.waitForSelector(`${READ}[data-open] #bk-tab-catalog`, { timeout: 20000 })
    await p.locator(`${READ} #bk-tab-catalog`).click()
    await p.waitForSelector(`${READ} .bk-shelf .bk-book b`, { timeout: 20000 })
    await p.waitForTimeout(500)
    return p.evaluate((READ) => Object.fromEntries(['bk-ours', 'bk-loved'].map((id) => [id, [...document.querySelectorAll(`${READ} .bk-shelf[aria-labelledby="${id}"] .bk-book b`)].map((b) => b.textContent.trim())])), READ)
  }
  const ownFrame = () => p.frames().find((f) => /\/vip\/store\/\?k=art/.test(f.url()))
  /** Own's Cinematic: its pieces by name, in their order, and how far down it is scrolled. */
  const pieces = async () => {
    await p.waitForFunction(() => [...document.querySelectorAll('.wf[data-app="store"] iframe')].some((f) => { try { return f.contentDocument.querySelectorAll('.ui-mosaic .ui-prod').length > 3 } catch { return false } }), null, { timeout: 30000 })
    await p.waitForTimeout(900)
    return ownFrame().evaluate(() => ({ names: [...document.querySelectorAll('.ui-mosaic .ui-prod')].map((a) => (a.getAttribute('aria-label') ?? '').split(', ')[0]), top: Math.round(document.querySelector('.ui-display')?.scrollTop ?? -1), firstTop: Math.round(document.querySelector('.ui-mosaic > li')?.getBoundingClientRect().top ?? -1) }))
  }
  const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort())
  const without = (list, names) => list.filter((name) => !names.includes(name))

  await dock('workspace')
  const wsWas = await slabs()
  await shut('workspace')
  await dock('books')
  const readWas = await shelves()
  await shut('books')
  await dock('store')
  const ownWas = await pieces()
  check('with no address given, the stores are as they are for anyone: WS opens on its eight, and none of what the entry puts first leads Own or the books Read loves', wsWas.names.length === 8 && wsWas.names.join(' | ') !== [...first.chairs, ...without(wsWas.names, first.chairs)].join(' | ') && ownWas.names[0] !== first.art[0] && ownWas.top === 0 && readWas['bk-loved'].slice(0, 2).join(' | ') !== first.books.filter((name) => readWas['bk-loved'].includes(name)).slice(0, 2).join(' | '), JSON.stringify({ first, ws: wsWas, own: ownWas.names.slice(0, 4), loved: readWas['bk-loved'].slice(0, 4) }))

  // (Own's window is left open while the address is given: it is told, and is not opened again)
  await dock('myvip')
  await p.waitForSelector(`${WIN}[data-open] .mv-eoc`, { timeout: 20000 })
  await p.locator(`${WIN} .mv-eoc`).click()
  await p.locator(`${WIN} .mv-eoc__sheet input`).fill('sam@foundersfund.com')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(1500)
  await shut('myvip')
  await p.waitForTimeout(1500)
  const ownNow = await pieces()
  check('Own, already open, puts the piece picked for the company first, and the rest follow as they did: nothing taken away, and its window is left scrolled where it was, with that piece at its head', ownNow.names[0] === first.art[0] && same(ownNow.names, ownWas.names) && JSON.stringify(without(ownNow.names, first.art)) === JSON.stringify(without(ownWas.names, first.art)) && ownNow.top === 0 && ownNow.firstTop === ownWas.firstTop, JSON.stringify({ art: first.art, was: ownWas.names.slice(0, 4), now: ownNow.names.slice(0, 4), top: ownNow.top, firstTop: [ownWas.firstTop, ownNow.firstTop] }))
  await shut('store')

  await dock('workspace')
  const wsNow = await slabs()
  const all = (ws) => ws.names.length + ws.more
  check('WS opens on the chairs in the company’s colours, in the colours’ order, then its usual ones; on as many as it always does (eight), the last of them gone to the more; and every colour is still there', wsNow.names.slice(0, first.chairs.length).join(' | ') === first.chairs.join(' | ') && wsNow.names.length === wsWas.names.length && JSON.stringify(without(wsNow.names, first.chairs)) === JSON.stringify(without(wsWas.names, first.chairs).slice(0, wsNow.names.length - first.chairs.length)) && all(wsNow) === all(wsWas), JSON.stringify({ chairs: first.chairs, was: wsWas, now: wsNow }))
  check('…and each colour’s name is whole on its slab: no word is broken across lines', wsNow.broken.length === 0 && wsWas.broken.length === 0, JSON.stringify({ was: wsWas.broken, now: wsNow.broken }))
  await shut('workspace')

  await dock('books')
  const readNow = await shelves()
  const lead = (shelf) => first.books.filter((name) => readWas[shelf].includes(name))
  const led = (shelf) => readNow[shelf].slice(0, lead(shelf).length).join(' | ') === lead(shelf).join(' | ') && same(readNow[shelf], readWas[shelf]) && JSON.stringify(without(readNow[shelf], first.books)) === JSON.stringify(without(readWas[shelf], first.books))
  check('Read’s shelves each begin with the books found for the company, in their order, and the rest follow as they did; Shrug’s own books are still before the ones it loves', lead('bk-loved').length >= 2 && led('bk-loved') && led('bk-ours') && readNow['bk-loved'].join(' | ') !== readWas['bk-loved'].join(' | '), JSON.stringify({ books: first.books, lovedWas: readWas['bk-loved'].slice(0, 4), lovedNow: readNow['bk-loved'].slice(0, 4), oursWas: readWas['bk-ours'], oursNow: readNow['bk-ours'] }))
  await shut('books')

  check('no errors on the desk', t.errors.length === 0, t.errors.slice(0, 3).join(' | '))
  void kept
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : '\nall passed')
  process.exit(failed ? 1 : 0)

  async function openRowBack(page) {
    await page.locator(`${PANE} .sets-back`).click()
    await page.waitForSelector(BOX, { timeout: 5000 })
    await page.waitForTimeout(200)
  }
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
