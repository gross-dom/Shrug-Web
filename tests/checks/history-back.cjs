// Settings → History: Put Back on what Airtable keeps, and Show Earlier (Dom, 11 Dec: "I assume Niv is going to
// break/delete/edit things by accident without having backup - so can we please make sure that we can revert
// accidental changes and that we're tracking change history accurately?"). The pane is HistoryPane in
// src/apps/Settings.tsx; Put Back and the earlier pages, src/os/history.ts; what the demo keeps of each change,
// src/os/noted.ts.
//
// Held here, in the demo: a product changed is a line in History with Put Back, and Put Back sets the product as
// it was, in its form and in what is kept, with a "Put back: …" line of its own at History's head, which can be
// put back in its turn; a run of quick edits shown as one line is put back as one, to what was there before the
// first; the same for a document of Updates and a whitelisted domain; a thing added has no Put Back; and Show
// Earlier is not there when there is nothing earlier. (This is the demo: what is changed is kept in this browser.
// On the real site the server puts it back, store/api/history.ts, and store/tests holds it.)
//   node history-back.cjs http://127.0.0.1:4714/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = '.wf[data-app="admin"]'
const HIST = `${W} [data-sets-pane="history"]`
const BOX = (app) => `${W} [data-sets-products="${app}"]`
const FORM = `${W} [data-sets-pane="product"]`
const DOCS = `${W} [data-sets-documents]`
const DOC = `${W} [data-sets-pane="document"]`
/** Where the demo keeps what was saved of the products (store/src/product-edits.ts). */
const KEPT = 'shrugdemo.products.v1'
const TEAM = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }
const CHAIR = 'chair-matte-black'

;(async () => {
  const browser = await A.launch()
  const t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  const logIn = async (who) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account input[type=email]').fill(who.email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(who.phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    if (who.name) await p.keyboard.type(who.name)
    await p.locator('.account__go').click(); await p.waitForTimeout(1300)
  }
  const go = async (id, ready) => { await p.locator(`${W} [data-sets-go="${id}"]`).click(); await p.waitForSelector(ready, { timeout: 15000 }); await p.waitForTimeout(350) }
  const history = async () => {
    await go('history', HIST)
    return p.evaluate((HIST) => [...document.querySelectorAll(`${HIST} .sets-row[data-sets-noted]`)].map((row) => ({ app: row.dataset.setsNoted, what: row.querySelector('.sets-change__what').textContent.replace(/\s+/g, ' ').trim(), back: row.querySelector('[data-sets-back]')?.textContent.trim() ?? null, id: row.querySelector('[data-sets-back]')?.dataset.setsBack ?? null })), HIST)
  }
  const putBack = async (row) => { await p.locator(`${HIST} [data-sets-back="${row.id}"]`).click(); await p.waitForTimeout(900) }
  const said = () => p.evaluate((W) => document.querySelector(`${W} [data-sets-said]`)?.textContent.trim() ?? null, W)
  const chair = async () => {
    await go('workspace', `${BOX('workspace')} .sets-box`)
    await p.locator(`${BOX('workspace')} [data-sets-product="${CHAIR}"] .sets-item__open`).click()
    await p.waitForSelector(`${FORM}[data-sets-editing="${CHAIR}"]`, { timeout: 5000 }); await p.waitForTimeout(250)
  }
  const describe = async (words) => {
    await chair()
    await p.locator(`${FORM} [data-sets-product-field="description"]`).fill(words)
    await p.locator(`${FORM} [data-sets-product-save]`).click(); await p.waitForTimeout(700)
  }
  const described = async () => (await chair(), p.locator(`${FORM} [data-sets-product-field="description"]`).inputValue())

  await logIn(TEAM)
  await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
  await p.locator('.account__row', { hasText: 'Open Settings' }).click()
  await p.waitForSelector(`${W}[data-open] [data-sets-pane="apps"]`, { timeout: 15000 }); await p.waitForTimeout(900)

  // ---- Nothing earlier: no Show Earlier
  await go('history', HIST)
  check('History with nothing earlier has no Show Earlier', (await p.locator(`${HIST} [data-sets-earlier]`).count()) === 0)

  // ---- A product changed, and put back
  const first = await described()
  await describe('Changed by accident, and not meant to be.')
  let lines = await history()
  check('a chair’s description changed is History’s first line, with Put Back', lines[0]?.app === 'workspace' && /^WS “Workspace, Matte Leather”: Description changed$/.test(lines[0].what) && lines[0].back === 'Put Back', JSON.stringify(lines[0]))
  await A.shot(p, 'history-back-1-line')
  await putBack(lines[0])
  lines = await history()
  check('Put Back writes a line of its own at History’s head, “Put back: …”, which can be put back in its turn', lines[0]?.app === 'workspace' && lines[0].what === 'WS Put back: “Workspace, Matte Leather”: Description changed' && lines[0].back === 'Put Back' && lines[1]?.what === 'WS “Workspace, Matte Leather”: Description changed', JSON.stringify(lines.slice(0, 2)))
  check('…with nothing said: it was put back', (await said()) === null, String(await said()))
  await A.shot(p, 'history-back-2-put-back')
  check('…and the chair is as it was, in its form', (await described()) === first, await described())
  const kept = await p.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEPT)
  check('…and in what the demo keeps', kept?.changed?.[CHAIR]?.fields?.description === first, JSON.stringify(kept?.changed?.[CHAIR]?.fields?.description))
  lines = await history()
  await putBack(lines[0])
  check('putting back the put back brings the change again', (await described()) === 'Changed by accident, and not meant to be.', await described())

  // ---- A run of quick edits, put back as one
  await describe('A first quick edit of this description, in a hurry.')
  await describe('A second quick edit of this description, in a hurry.')
  await describe('A third quick edit of this description, in a hurry.')
  lines = await history()
  const runs = [lines[0]]
  check('three quick edits of the same thing are one line', lines[0]?.what === 'WS “Workspace, Matte Leather”: Description changed' && /^WS Put back: /.test(lines[1]?.what ?? ''), JSON.stringify(lines.slice(0, 4).map((line) => line.what)))
  await putBack(lines[0])
  check('…and Put Back puts back all three: the chair is as it was before the first of them', (await described()) === 'Changed by accident, and not meant to be.', await described())
  // (and as it first was, for what follows)
  lines = await history()
  await putBack(lines.find((line) => line.what === 'WS “Workspace, Matte Leather”: Description changed' && line.id !== runs[0].id))
  check('…and an earlier line, put back, sets it as it was before that one', (await described()) === first, await described())

  // ---- A document of Updates
  await go('updates', `${DOCS} [data-sets-document]`)
  const doc = await p.evaluate((DOCS) => { const row = document.querySelector(`${DOCS} [data-sets-document]`); return { id: row.dataset.setsDocument, name: row.querySelector('.sets-item__title').textContent.trim() } }, DOCS)
  await p.locator(`${DOCS} [data-sets-document="${doc.id}"] .sets-item__open`).click()
  await p.waitForSelector(`${DOC}[data-sets-editing="${doc.id}"]`, { timeout: 5000 }); await p.waitForTimeout(250)
  await p.locator(`${DOC} [data-sets-field="name"]`).fill('Renamed by Accident')
  await p.locator(`${DOC} [data-sets-document-save]`).click(); await p.waitForTimeout(700)
  lines = await history()
  check('a document renamed is a line of Updates’, with Put Back', lines[0]?.app === 'updates' && lines[0].what === (doc.name.length <= 30 ? `Updates “${doc.name}”: Name ${doc.name} → Renamed by Accident` : `Updates “${doc.name}”: Name changed`) && lines[0].back === 'Put Back', JSON.stringify({ doc, line: lines[0] }))
  await putBack(lines[0])
  lines = await history()
  await go('updates', `${DOCS} [data-sets-document]`)
  const named = await p.evaluate(([DOCS, id]) => document.querySelector(`${DOCS} [data-sets-document="${id}"] .sets-item__title`)?.textContent.trim(), [DOCS, doc.id])
  check('…put back, Updates lists it by its name again, and History says so at its head', named === doc.name && lines[0]?.app === 'updates' && /^Updates Put back: “/.test(lines[0].what), JSON.stringify({ named, line: lines[0] }))

  // ---- A whitelisted domain, switched off and put back (the whitelist is an Owner's)
  await go('myvip', `${W} [data-sets-domain]`)
  const domain = await p.evaluate((W) => document.querySelector(`${W} [data-sets-domain]`).dataset.setsDomain, W)
  await p.locator(`${W} [data-sets-domain="${domain}"] [data-sets-domain-on]`).click(); await p.waitForTimeout(800)
  lines = await history()
  check('a domain switched off is a line of .VIP’s, with Put Back', lines[0]?.app === 'myvip' && lines[0].what === `.VIP “${domain}” switched off` && lines[0].back === 'Put Back', JSON.stringify(lines[0]))
  await putBack(lines[0])
  await go('myvip', `${W} [data-sets-domain]`)
  const on = await p.locator(`${W} [data-sets-domain="${domain}"] [data-sets-domain-on]`).getAttribute('aria-checked')
  check('…put back, it is whitelisted again', on === 'true', String(on))

  // ---- A thing added has nothing to put back
  await go('people', `${W} [data-sets-room-add]`)
  await p.locator(`${W} [data-sets-room-add]`).fill('sam@example.com')
  await p.locator(`${W} [data-sets-room-add-go]`).click(); await p.waitForTimeout(800)
  lines = await history()
  check('someone added to the dataroom’s list is a line, under Dataroom Access, and has no Put Back', lines[0]?.app === 'dataroom' && /^Dataroom Access “s•••••@example\.com” invited$/.test(lines[0].what) && lines[0].back === null, JSON.stringify(lines[0]))
  await A.shot(p, 'history-back-3-kinds')
  check('still no Show Earlier: there is nothing earlier', (await p.locator(`${HIST} [data-sets-earlier]`).count()) === 0)
  check('an Owner: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  const stored = await p.evaluate(() => Object.fromEntries(['shrug:noted.v1', 'shrug:noted-back.v1', 'shrug:domains-demo.v1'].map((key) => [key, localStorage.getItem(key)])))
  await t.ctx.close()

  // ---- An Editor, in a browser that has the same History, and as many lines as come at once (200): the
  // whitelist is an Owner's to put back; and Show Earlier is there, and in the demo there is nothing earlier
  const lines200 = JSON.parse(stored['shrug:noted.v1'])
  const day = Date.parse('2026-12-01T12:00:00Z')
  while (lines200.length < 200) lines200.push({ id: `nold${lines200.length}`, at: day - lines200.length * 3600e3, by: 'Tess Team', app: 'books', what: `“A Book ${lines200.length}” hidden` })
  const e = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty', goto: false })
  await e.ctx.addInitScript((kept) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [key, value] of Object.entries(kept)) if (value) localStorage.setItem(key, value) } }, { ...stored, 'shrug:noted.v1': JSON.stringify(lines200) })
  await e.page.goto(`${BASE}?still&empty`, { waitUntil: 'load', timeout: 90000 })
  p = e.page
  await logIn({ email: 'team.editor@example.com', name: 'Eddie Editor', phone: '4155550165' })
  await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
  await p.locator('.account__row', { hasText: 'Open Settings' }).click()
  await p.waitForSelector(`${W}[data-open] [data-sets-pane="apps"]`, { timeout: 15000 }); await p.waitForTimeout(900)
  lines = await history()
  const vip = lines.find((line) => line.what === `.VIP “${domain}” switched off`)
  await putBack(vip)
  check('an Editor’s Put Back of the whitelist says, in few words, that it is an Owner’s', (await said()) === 'Only an Owner can put this back.', String(await said()))
  await p.locator(`${W} [data-sets-discard]`).click(); await p.waitForTimeout(300)
  check('…and OK puts that away', (await said()) === null, String(await said()))
  await p.locator(`${HIST} [data-sets-earlier]`).scrollIntoViewIfNeeded().catch(() => {})
  const earlier = await p.evaluate((HIST) => { const button = document.querySelector(`${HIST} [data-sets-earlier]`); const box = document.querySelector(`${HIST} .sets-box`); return button ? { words: button.textContent.trim(), under: button.getBoundingClientRect().top > box.getBoundingClientRect().bottom } : null }, HIST)
  check('History as long as it comes has Show Earlier, a button under the list', earlier?.words === 'Show Earlier' && earlier.under, JSON.stringify(earlier))
  await A.shot(p, 'history-back-4-earlier')
  const before = (await history()).length
  await p.locator(`${HIST} [data-sets-earlier]`).click(); await p.waitForTimeout(600)
  check('…and in the demo there is nothing earlier: it goes, and the list is as it was', (await p.locator(`${HIST} [data-sets-earlier]`).count()) === 0 && (await history()).length === before, String(before))
  check('an Editor: no errors on the console', A.wrong(e).length === 0, A.wrong(e).slice(0, 4).join(' | '))
  await e.ctx.close()
  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all passed')
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
