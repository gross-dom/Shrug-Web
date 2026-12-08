// .VIP tailored to a whitelisted domain (Dom, 9 Dec: "Can you build the capability for specific views in the VIP
// app to work for the whitelisted domains? Loosely there should be some logic to include chairs that match the
// brand colours, artwork that's relevant to the team/members/company, and the same for books both ours and
// external."). The rule is store/shared/views.ts (`tailor`), and has its own tests (store/tests/views.mjs); the
// form is in src/apps/settings-domains.tsx, and the shelves in src/apps/MyVip.tsx and src/phone/apps/MyVip.tsx.
//
// Held here, in the demo (which keeps the whitelist in this browser; the real site keeps it in Airtable's
// Domains): a whitelist entry's form has "First in .VIP" under it, with the company, its brand colours and
// keywords, and what they put first shown as it is typed, each thing with why; a colour that is not one is said
// so and cannot be saved; a product is picked by hand and taken out again; it is saved with the form and kept;
// and .VIP, given an address at that domain in Email or Code, says it in its bar and shows no shelf (since Dom's
// notes of 8 Dec .VIP shows no products: "No longer browse products inside the VIP app"; until then it put those
// things first there, books in Read and in Own the chairs in the brand colours, then the art).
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
  check('a whitelist entry’s form has “First in .VIP” under it: Company (read from the domain where it is left empty), Brand Colours and Keywords, with one line on what they do; the entry’s own fields are as they were', at.head === 'First in .VIP' && at.names === 'Company | Brand Colours | Keywords' && at.company === '' && at.companyHint === 'Foundersfund' && at.colours === '' && at.words === '' && at.entry === 'Domain or Email | Its people are | Whitelisted | Note' && at.note === 'Its people see these first in .VIP: chairs nearest the brand colours, and art and books that mention the company or a keyword.', JSON.stringify(at))
  check('with nothing written of it, nothing is put first, and it says so; nothing is to be saved', at.first.length === 0 && at.none === 'Nothing yet.' && at.dots.length === 0 && !at.ready, JSON.stringify(at))
  await fill(p, 'colours', '#000000, #FFF')
  at = await view(p)
  check('brand colours typed as hex are shown as dots, each ringed (a white one is seen), and put first the chair nearest each, in the colours’ order, each said to be there for its colour', at.dots.join(' | ') === 'rgb(0, 0, 0) | rgb(255, 255, 255)' && at.ringed && JSON.stringify(at.first) === JSON.stringify(['Matte Leather / Chair · Brand colour', 'Supersonic / Chair · Brand colour']) && at.problem === null && at.ready && at.said === '1 change not saved', JSON.stringify(at))
  await fill(p, 'colours', '#000000, black')
  at = await view(p)
  check('a colour that is not a hex code is said so under the field, and the form cannot be saved', at.problem === 'Write each colour as a hex code, like #ff302c. Six at most.' && !at.ready, JSON.stringify(at))
  await fill(p, 'colours', '#000000, #ffffff')
  await fill(p, 'company', 'Founders Fund')
  await fill(p, 'words', 'Peter Thiel')
  at = await view(p)
  const book = at.first.find((row) => /^Zero to One \//.test(row))
  check('a keyword puts first the book that is written of with it (“Peter Thiel”: Zero to One), said to be relevant; the list is named for the company as written', book === 'Zero to One / Book · Relevant' && at.label === 'First in .VIP for Founders Fund' && at.first.slice(0, 2).join(' | ') === 'Matte Leather / Chair · Brand colour | Supersonic / Chair · Brand colour' && at.problem === null && at.ready, JSON.stringify(at))
  const matched = at.first.length

  // ---- Picked by hand
  const add = p.locator(`${PANE} [data-sets-view-add]`)
  const groups = await p.evaluate((PANE) => [...document.querySelectorAll(`${PANE} [data-sets-view-add] optgroup`)].map((g) => `${g.label}:${g.children.length > 0}`).join(' | '), PANE)
  const art = await p.evaluate((PANE) => { const o = document.querySelector(`${PANE} [data-sets-view-add] optgroup[label="Art"] option`); return o ? { id: o.value, name: o.textContent.trim() } : null }, PANE)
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
  check('Save says so, and the form holds what was saved', at.said === 'Saved' && !at.ready && at.company === 'Founders Fund' && at.colours === '#000000, #ffffff' && at.words === 'Peter Thiel' && saved.length === matched + 1, JSON.stringify(at))
  await p.reload(); await p.waitForTimeout(1800)
  await settings(p)
  await openRow(p, 'foundersfund.com')
  at = await view(p)
  check('a reload keeps it', at.company === 'Founders Fund' && at.colours === '#000000, #ffffff' && at.words === 'Peter Thiel' && JSON.stringify(at.first) === JSON.stringify(saved) && !at.ready, JSON.stringify(at))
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
  check('no errors on the desk', t.errors.length === 0, t.errors.slice(0, 3).join(' | '))
  void kept
  void logOut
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
