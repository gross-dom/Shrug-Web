// Settings → .VIP: no products, and the whitelist's domains (Dom, 8 Dec: "Changes to products/product prices
// should be made in the respective apps, so remove products from here and point to those apps with an
// explainer. This is where changes to whitelisted domains/specific views should be made. AKA what
// @foundersfund.com domains and @ramp.com domains are made. This should link to Airtable.").
// The window's part is src/apps/settings-domains.tsx; what a whitelisted domain is, store/shared/domains.ts.
//
// Held here, in the demo (which keeps what is saved in this browser; the real site keeps it in Airtable's
// Domains, through store/api/domains.ts): .VIP's pane has no products, and points to WS, Own and Read, each of
// which opens that app's pane, where its products are; the whitelist is listed by name, each with what its
// people are made and a switch; a domain is added, as Investors or Founders, and someone who then logs in at
// it is that; one listed already, a public mailbox and what is not a domain are refused in words; a domain
// switched off lists nobody, and stays in the list; a row's form changes what its people are made; a reload
// keeps it; and an Editor reads the whitelist and can change none of it.
//   node settings-domains.cjs http://127.0.0.1:4306/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = '.wf[data-app="admin"]'
const VIP = `${W} [data-sets-pane="myvip"]`
const BOX = `${W} [data-sets-domains]`
const PANE = `${W} [data-sets-pane="domain"]`
const OWNER = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }
const EDITOR = { email: 'team.editor@example.com', name: 'Eddie Editor', phone: '4155550163' }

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
  /** What the account's sheet says someone is. */
  const whoIs = async (p) => {
    await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
    const who = await p.evaluate(() => [...document.querySelectorAll('.account__who b, .account__who small')].map((el) => el.textContent).join(' / '))
    await p.keyboard.press('Escape'); await p.waitForTimeout(300)
    return who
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
  /** The whitelist as Settings lists it: each domain, what its people are made, and whether it is on. */
  const listed = (p) => p.evaluate((BOX) => [...document.querySelectorAll(`${BOX} [data-sets-domain]`)].map((row) => `${row.querySelector('.sets-item__title').textContent.trim()} / ${row.querySelector('[data-sets-domain-made]').textContent.trim()} / ${row.querySelector('[data-sets-domain-on]').getAttribute('aria-checked') === 'true' ? 'on' : 'off'}`), BOX)
  const form = (p) => p.evaluate((PANE) => ({ title: document.querySelector(`${PANE} .sets-h`)?.textContent.trim() ?? null, problem: document.querySelector(`${PANE} [data-problem]`)?.textContent.trim() ?? null, said: document.querySelector(`${PANE} .sets-prod__said`)?.textContent.trim() ?? null, save: document.querySelector(`${PANE} [data-sets-domain-save]`)?.textContent.trim() ?? null, ready: document.querySelector(`${PANE} [data-sets-domain-save]`)?.disabled === false, locked: [...document.querySelectorAll(`${PANE} input, ${PANE} select, ${PANE} [role=switch]`)].every((el) => el.disabled), wallpaper: document.querySelector(`${PANE} [data-sets-domain-wallpaper]`)?.textContent.trim() ?? null, names: [...(document.querySelector(`${PANE} .sets-box`)?.querySelectorAll('.sets-field__name, .sets-row__name') ?? [])].map((el) => el.textContent.trim()).join(' | '), made: document.querySelector(`${PANE} .sets-pop__says`)?.textContent.trim() ?? null, placeholder: document.querySelector(`${PANE} [data-sets-field="domain"]`)?.placeholder ?? null, under: (() => { const h = document.querySelector(`${PANE} .sets-h`)?.getBoundingClientRect(); const b = document.querySelector(`${PANE} .sets-box`)?.getBoundingClientRect(); return h && b ? Math.round(b.top - h.bottom) : null })() }), PANE)
  const type = async (p, domain) => { await p.locator(`${PANE} [data-sets-field="domain"]`).fill(domain); await p.waitForTimeout(200) }

  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1200)
  await logIn(p, OWNER)
  await settings(p)

  // ---- No products here
  const pane = await p.evaluate((VIP) => ({ products: !!document.querySelector(`${VIP} [data-sets-products]`), nothing: !!document.querySelector(`${VIP} [data-sets-nothing]`), sellers: [...document.querySelectorAll(`${VIP} [data-sets-sold-in] [data-sets-seller]`)].map((el) => el.textContent.trim()), says: document.querySelector(`${VIP} [data-sets-sold-in] .sets-note`)?.textContent.trim() ?? null }), VIP)
  check('.VIP’s pane lists no products: it says they are changed in the app that sells them, and names WS, Own and Read', !pane.products && !pane.nothing && pane.sellers.join(' | ') === 'WS | Own | Read' && pane.says === 'Products and their prices are changed in the app that sells them.', JSON.stringify(pane))
  await p.locator(`${VIP} [data-sets-seller="store"]`).click()
  await p.waitForSelector(`${W} [data-sets-pane="store"] [data-sets-products]`, { timeout: 8000 }).catch(() => {})
  const there = await p.evaluate((W) => ({ pane: !!document.querySelector(`${W} [data-sets-pane="store"]`), products: !!document.querySelector(`${W} [data-sets-pane="store"] [data-sets-products]`) }), W)
  check('each opens that app’s pane, where its products are', there.pane && there.products, JSON.stringify(there))
  await p.locator(`${W} [data-sets-go="myvip"]`).click()
  await p.waitForSelector(`${BOX} [data-sets-domain]`, { timeout: 8000 })

  // ---- The whitelist
  const first = await listed(p)
  const box = await p.evaluate((BOX) => ({ head: document.querySelector(`${BOX} .sets-sub`).textContent.trim(), count: document.querySelector(`${BOX} [data-sets-count]`).textContent.trim(), add: document.querySelector(`${BOX} [data-sets-add-domain]`).disabled, note: document.querySelector(`${BOX} [data-sets-domains-note]`).textContent.trim() }), BOX)
  check('the whitelist’s domains are listed by name, each with what its people are made and a switch that is on', JSON.stringify(first) === JSON.stringify(['anduril.com / Investors / on', 'anthropic.com / Investors / on', 'foundersfund.com / Investors / on', 'openai.com / Investors / on', 'ramp.com / Investors / on']), JSON.stringify(first))
  check('the box says what it is, how many are on, and where they are kept; an Owner can add one', box.head === 'Whitelisted domains and emails' && box.count === '5' && box.add === false && /whitelisted\. Kept in Airtable \(Domains\)\.$/.test(box.note), JSON.stringify(box))

  // ---- A domain added
  const addSays = await p.evaluate((BOX) => document.querySelector(`${BOX} [data-sets-add-domain]`).textContent.trim(), BOX)
  await p.locator(`${BOX} [data-sets-add-domain]`).click()
  await p.waitForSelector(PANE, { timeout: 5000 })
  let at = await form(p)
  // (Dom, 9 Dec, of this form: "Change to Domain or Email (and improve spacing below the title) + add functionality for specific email addresses")
  check('“Add Domain or Email…” opens an empty form, “New Domain or Email”: its first field is “Domain or Email”, with nothing to add yet and nothing said against it; and its box stands clear of the title, 14 under it', addSays === 'Add Domain or Email…' && at.title === 'New Domain or Email' && at.names === 'Domain or Email | Its people are | Note' && at.placeholder === 'ramp.com or sam@ramp.com' && at.problem === null && at.save === 'Add' && !at.ready && at.under === 14, JSON.stringify(at))
  const refused = []
  for (const typed of ['stripe', 'sam@stripe', 'sam lee@stripe.com', 'gmail.com', '@Ramp.com']) { await type(p, typed); at = await form(p); refused.push(`${at.problem} ${at.ready ? 'ready' : 'held'}`) }
  check('what is neither a domain nor a whole address, a public mailbox and one that is listed already are each refused in words, and cannot be added', JSON.stringify(refused) === JSON.stringify(['Write a domain as it follows the @, like ramp.com, or a whole email address. held', 'Write a domain as it follows the @, like ramp.com, or a whole email address. held', 'Write a domain as it follows the @, like ramp.com, or a whole email address. held', 'That is a public email provider: anyone can have an address there. held', 'That is on the list already. held']), JSON.stringify(refused))
  await type(p, '@Stripe.com')
  await p.locator(`${PANE} [data-sets-field="role"]`).selectOption('Founder')
  await p.locator(`${PANE} [data-sets-field="note"]`).fill('Portfolio')
  at = await form(p)
  check('a domain typed with its @ and in capitals is one: nothing is said against it, and it can be added', at.title === 'New Domain or Email' && at.made === 'Founders' && at.problem === null && at.ready, JSON.stringify(at))
  await p.locator(`${PANE} [data-sets-domain-save]`).click()
  await p.waitForSelector(`${BOX} [data-sets-domain="stripe.com"]`, { timeout: 5000 }).catch(() => {})
  let now = await listed(p)
  check('added, it is in the list, in its place by name, with its people made Founders, and on', now.length === 6 && now[5] === 'stripe.com / Founders / on' && (await p.evaluate((BOX) => document.querySelector(`${BOX} [data-sets-count]`).textContent.trim(), BOX)) === '6', JSON.stringify(now))

  // ---- One address added
  await p.locator(`${BOX} [data-sets-add-domain]`).click()
  await p.waitForSelector(PANE, { timeout: 5000 })
  await type(p, ' Pat@Gmail.com ')
  at = await form(p)
  check('one whole address can be typed where a domain can, at a public mailbox too (it is one person’s): the form speaks of one person, “This person is”, “Investor”, and it can be added', at.problem === null && at.ready && at.names === 'Domain or Email | This person is | Note' && at.made === 'Investor', JSON.stringify(at))
  await p.locator(`${PANE} [data-sets-field="role"]`).selectOption('Founder')
  await p.locator(`${PANE} [data-sets-domain-save]`).click()
  await p.waitForSelector(`${BOX} [data-sets-domain="pat@gmail.com"]`, { timeout: 5000 }).catch(() => {})
  now = await listed(p)
  check('added, the address is in the list in small letters, in its place by name, as one Founder, and on', now.length === 7 && now[4] === 'pat@gmail.com / Founder / on' && (await p.evaluate((BOX) => document.querySelector(`${BOX} [data-sets-count]`).textContent.trim(), BOX)) === '7', JSON.stringify(now))
  await p.locator(`${BOX} [data-sets-add-domain]`).click()
  await p.waitForSelector(PANE, { timeout: 5000 })
  await type(p, 'PAT@gmail.com')
  at = await form(p)
  check('…and is not listed twice', at.problem === 'That is on the list already.' && !at.ready, JSON.stringify(at))
  await p.locator(`${PANE} .sets-back`).click()
  await p.waitForSelector(BOX, { timeout: 5000 })

  // ---- A row's form, and its switch
  await p.locator(`${BOX} [data-sets-domain="ramp.com"] .sets-row__open`).click()
  await p.waitForSelector(PANE, { timeout: 5000 })
  at = await form(p)
  check('a row opens its form: the domain, what its people are made, the switch and a note; and, for a company that has one, the wallpaper its people start on', at.title === 'ramp.com' && at.save === 'Save' && !at.ready && at.wallpaper === 'Their desktop starts on the Ramp wallpaper.', JSON.stringify(at))
  // (the demo's note is the one at the foot of every pane: the form had the same words again above it, the pass of 24 Dec)
  const notes = ((await p.locator(W).textContent()).match(/This is the demo: what you save is kept in this browser/g) || []).length
  check('…and the demo says once where a save goes', notes === 1, String(notes))
  await p.locator(`${PANE} [data-sets-field="role"]`).selectOption('Founder')
  at = await form(p)
  check('a change is counted, and Save is ready', at.said === '1 change not saved' && at.ready, JSON.stringify(at))
  await p.locator(`${PANE} [data-sets-domain-save]`).click(); await p.waitForTimeout(500)
  at = await form(p)
  check('Save says so', at.said === 'Saved' && !at.ready, JSON.stringify(at))
  await p.locator(`${PANE} .sets-back`).click()
  await p.waitForSelector(BOX, { timeout: 5000 })
  await p.locator(`${BOX} [data-sets-domain="openai.com"] [data-sets-domain-on]`).click(); await p.waitForTimeout(500)
  now = await listed(p)
  const offRow = await p.evaluate((BOX) => ({ says: document.querySelector(`${BOX} [data-sets-domain="openai.com"] .sets-item__says`)?.textContent.trim() ?? null, count: document.querySelector(`${BOX} [data-sets-count]`).textContent.trim() }), BOX)
  check('a row’s switch takes its domain off the whitelist at once: it stays in the list, marked Off, and is no longer counted', now.join(' | ') === 'anduril.com / Investors / on | anthropic.com / Investors / on | foundersfund.com / Investors / on | openai.com / Investors / off | pat@gmail.com / Founder / on | ramp.com / Founders / on | stripe.com / Founders / on' && offRow.says === 'Off' && offRow.count === '6', `${now.join(' | ')} ${JSON.stringify(offRow)}`)

  // ---- Kept
  await p.reload(); await p.waitForTimeout(1800)
  await settings(p)
  const again = await listed(p)
  check('after a reload the whitelist is as it was saved', JSON.stringify(again) === JSON.stringify(now), JSON.stringify(again))
  check('nothing went wrong on the page (an Owner)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' ; '))

  // ---- What it does: who someone is, by their address
  await logOut(p)
  await logIn(p, { email: 'sam@stripe.com', name: 'Sam Example', phone: '4155550171' })
  const atAdded = await whoIs(p)
  await logOut(p)
  await logIn(p, { email: 'riley@ramp.com', name: 'Riley Example', phone: '4155550172' })
  const atChanged = await whoIs(p)
  await logOut(p)
  await logIn(p, { email: 'jo@openai.com', name: 'Jo Example', phone: '4155550173' })
  const atOff = await whoIs(p)
  check('someone who logs in at the domain that was added is a Founder; at the one that was changed, a Founder; and at the one switched off, a member like any other', atAdded === 'Sam Example / Founder' && atChanged === 'Riley Example / Founder' && atOff === 'Jo Example / Member', JSON.stringify({ atAdded, atChanged, atOff }))
  await logOut(p)
  await logIn(p, { email: 'pat@gmail.com', name: 'Pat Example', phone: '4155550174' })
  const atAddress = await whoIs(p)
  await logOut(p)
  await logIn(p, { email: 'pat2@gmail.com', name: 'Not Pat', phone: '4155550175' })
  const atMailbox = await whoIs(p)
  check('someone who logs in with the one address that was added is a Founder; anyone else at its mailbox is a member like any other', atAddress === 'Pat Example / Founder' && atMailbox === 'Not Pat / Member', JSON.stringify({ atAddress, atMailbox }))
  await t.ctx.close()

  // ---- An Editor
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1200)
  await logIn(p, EDITOR)
  await settings(p)
  const theirs = await p.evaluate((BOX) => ({ rows: document.querySelectorAll(`${BOX} [data-sets-domain]`).length, switches: [...document.querySelectorAll(`${BOX} [data-sets-domain-on]`)].every((el) => el.disabled), add: document.querySelector(`${BOX} [data-sets-add-domain]`).disabled, note: document.querySelector(`${BOX} [data-sets-domains-note]`).textContent.trim() }), BOX)
  check('an Editor reads the whitelist and can change none of it: every switch and “Add Domain or Email…” are held, and the box says whose it is', theirs.rows === 5 && theirs.switches && theirs.add && /Only an Owner can change these\.$/.test(theirs.note), JSON.stringify(theirs))
  await p.locator(`${BOX} [data-sets-domain="ramp.com"] .sets-row__open`).click()
  await p.waitForSelector(PANE, { timeout: 5000 })
  at = await form(p)
  check('…and a row’s form is theirs to read: every field is held, and it says so', at.locked && !at.ready && at.said === 'Only an Owner can change the whitelist.', JSON.stringify(at))
  check('nothing went wrong on the page (an Editor)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' ; '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
