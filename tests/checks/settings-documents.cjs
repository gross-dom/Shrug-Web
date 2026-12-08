// Settings → Updates: its documents, and who is shown each (Dom, 8 Dec: "there is an uploader inside updates
// with the files + their visibility. People in Airtable should have the following roles. They may have multiple
// roles, so build it in the simplest way possible … The file type is likely to be a document, such as a PDF.").
// The window's part is src/apps/settings-documents.tsx; what a document and a role are, store/shared/documents.ts.
//
// Held here, in the demo (which keeps what is saved in this browser; the real site keeps it in Airtable, through
// store/api/documents.ts): Updates' pane lists the documents Updates has, each with who is shown it; a PDF from
// the computer is a document at once, named after its file, first in the list, and shown to nobody; its form
// has a switch for each role and one for everyone; ticked for a role, it is in the Updates of someone who holds
// that role, and of nobody else; its name can be changed; removed, it is in nobody's Updates and can be shown
// again; and a file that is not a PDF is refused in words.
//   node settings-documents.cjs http://127.0.0.1:4306/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = '.wf[data-app="admin"]'
const U = '.wf[data-app="updates"]'
const BOX = `${W} [data-sets-documents]`
const PANE = `${W} [data-sets-pane="document"]`
const ASK = `${W} [data-sets-ask]`
/** The demo's team is "Admin" among the roles, and its LP (Shrug 2 and Shrug 4) holds "Shrug II" and "Shrug IV" (src/os/account.ts). */
const TEAM = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }
const LP = { email: 'lp@example.com', name: 'Jordan Avery', phone: '4155550177' }
// (the fourth fund once: Dom, 8 Dec, "Shrug IIII and IV is one fund. It's called Shrug IV")
const ROLES = ['Admin', 'Key People', 'Shrug I', 'Shrug II', 'Shrug III', 'Shrug IV', 'LP Updates', 'SPVs', 'Shrug Family', 'Non Shrug']
/** A PDF small enough to write here: one empty page. */
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n')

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
  const settings = async (p) => {
    await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
    await p.locator('.account__row', { hasText: 'Open Settings' }).click()
    await p.waitForSelector(`${W}[data-open] [data-sets-pane="apps"]`, { timeout: 15000 })
    await p.waitForTimeout(700)
    await p.locator(`${W} [data-sets-go="updates"]`).click()
    await p.waitForSelector(`${BOX} [data-sets-document]`, { timeout: 8000 })
    await p.waitForTimeout(300)
  }
  /** The documents as Settings lists them: each one's name, who it says is shown it, and what else its row says. */
  const listed = (p) => p.evaluate((BOX) => [...document.querySelectorAll(`${BOX} [data-sets-document]`)].map((row) => `${row.querySelector('.sets-item__title').textContent.trim()} / ${row.querySelector('[data-sets-seen-by]').textContent.trim()}${row.dataset.hidden !== undefined ? ' / hidden' : ''}`), BOX)
  /** The documents as the Updates window lists them, with how each stands. */
  const inUpdates = async (p) => {
    if (!(await p.locator(`${U}[data-open]`).count())) await A.fromApps(p, 'updates')
    await p.waitForSelector(`${U}[data-open] .upd-row`, { timeout: 8000 }).catch(() => {})
    await p.waitForTimeout(700)
    const rows = await p.evaluate((U) => [...document.querySelectorAll(`${U} .upd-row`)].map((r) => `${r.querySelector('b').textContent}:${r.dataset.state}`).join(' | '), U)
    // (put away again, so that Settings is in front for what is done next)
    await p.locator(`${U} .wf__lights button`).first().click().catch(() => {})
    await p.waitForTimeout(400)
    return rows
  }
  /** The switches of a document's form: which are on. */
  const on = (p) => p.evaluate((PANE) => [...document.querySelectorAll(`${PANE} [data-sets-role][aria-checked="true"]`)].map((el) => el.dataset.setsRole), PANE)
  const save = async (p) => { await p.locator(`${PANE} [data-sets-document-save]`).click(); await p.waitForTimeout(600) }
  const back = async (p) => { await p.locator(`${PANE} .sets-back`).click(); await p.waitForSelector(BOX, { timeout: 5000 }); await p.waitForTimeout(300) }

  const t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  const p = t.page
  await p.waitForTimeout(1200)
  await logIn(p, TEAM)
  await settings(p)

  // ---- The list
  const first = await listed(p)
  check('Updates’ pane lists the documents Updates has, in its order, each with who is shown it', JSON.stringify(first) === JSON.stringify(['Shrug Capital Update / Everyone', 'Update 1 / Shrug 1 LPs', 'Update 2 / Shrug 2 LPs', 'Update 3 / Shrug 3 LPs', 'Update 4 / Shrug 4 LPs']), JSON.stringify(first))
  const pane = await p.evaluate((W) => ({ nothing: !!document.querySelector(`${W} [data-sets-nothing]`), add: document.querySelector(`${W} [data-sets-add-document]`)?.textContent.trim() ?? null, count: document.querySelector(`${W} [data-sets-documents] [data-sets-count]`)?.textContent.trim() }), W)
  check('it no longer says they are edited in Airtable: there is a button to add a PDF, and how many there are', !pane.nothing && pane.add === 'Add PDF…' && pane.count === '5', JSON.stringify(pane))

  // ---- A file that is not a PDF
  await p.locator(`${BOX} [data-sets-file="document"]`).setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a pdf') })
  await p.waitForTimeout(500)
  const refused = await p.evaluate((BOX) => ({ says: document.querySelector(`${BOX} [data-sets-adding] .sets-items__adding-says`)?.textContent.trim() ?? null, why: [...document.querySelectorAll(`${BOX} [data-sets-adding] [data-problem]`)].map((el) => el.textContent.trim()), rows: document.querySelectorAll(`${BOX} [data-sets-document]`).length }), BOX)
  check('a file that is not a PDF is not added, and it says why', refused.rows === 5 && refused.says === 'Nothing was added.' && refused.why.length === 1 && /notes\.txt: That is not a PDF\./.test(refused.why[0]), JSON.stringify(refused))
  await p.locator(`${BOX} .sets-items__ok`).click(); await p.waitForTimeout(200)

  // ---- A PDF from the computer
  await p.locator(`${BOX} [data-sets-file="document"]`).setInputFiles({ name: 'Shrug-II_Q4 update.pdf', mimeType: 'application/pdf', buffer: PDF })
  await p.waitForSelector(PANE, { timeout: 8000 })
  await p.waitForTimeout(400)
  const made = await p.evaluate((PANE) => ({ title: document.querySelector(`${PANE} .sets-h`).textContent.trim(), name: document.querySelector(`${PANE} [data-sets-field="name"]`).value, file: document.querySelector(`${PANE} [data-sets-document-file]`).textContent.trim(), group: document.querySelector(`${PANE} [data-sets-field="group"]`).value, said: document.querySelector(`${PANE} [data-sets-document-said]`)?.textContent.trim() ?? null, roles: [...document.querySelectorAll(`${PANE} [data-sets-role]`)].map((el) => el.dataset.setsRole), on: document.querySelectorAll(`${PANE} [data-sets-role][aria-checked="true"]`).length, save: document.querySelector(`${PANE} [data-sets-document-save]`).disabled }), PANE)
  check('a PDF added is a document at once, named after its file and filed under Funds, and its form opens to say who it is for', made.title === 'Shrug II Q4 update' && made.name === 'Shrug II Q4 update' && made.file === 'Shrug-II_Q4 update.pdf' && made.group === 'Funds' && made.said === 'Added. Choose who sees it, then Save.', JSON.stringify(made))
  check('its form has a switch for each role, as Dom listed them, and one for everyone; none is on, and there is nothing to save yet', JSON.stringify(made.roles) === JSON.stringify([...ROLES, 'Public']) && made.on === 0 && made.save === true, JSON.stringify(made.roles))
  let shown = await inUpdates(p)
  check('ticked for nobody, it is in nobody’s Updates: not the team’s own', shown === 'Shrug Capital Update:open | Update 1:closed | Update 2:closed | Update 3:closed | Update 4:closed', shown)

  // ---- Who sees it
  await p.locator(`${PANE} [data-sets-role="Shrug II"]`).click()
  await p.locator(`${PANE} [data-sets-role="Key People"]`).click()
  await p.waitForTimeout(200)
  const unsaved = await p.evaluate((PANE) => ({ said: document.querySelector(`${PANE} .sets-prod__said`).textContent.trim(), save: document.querySelector(`${PANE} [data-sets-document-save]`).disabled }), PANE)
  check('two roles switched on are one change not saved, and Save is ready', unsaved.said === '1 change not saved' && unsaved.save === false, JSON.stringify(unsaved))
  await save(p)
  const saved = await p.evaluate((PANE) => document.querySelector(`${PANE} [data-sets-document-said]`)?.textContent.trim() ?? null, PANE)
  check('Save keeps them: the form says so, and the two are on', saved === 'Saved' && JSON.stringify(await on(p)) === JSON.stringify(['Key People', 'Shrug II']), `${saved} ${JSON.stringify(await on(p))}`)
  shown = await inUpdates(p)
  check('someone who holds neither role is still not shown it (the demo’s team is “Admin”)', !/Shrug II Q4 update/.test(shown), shown)
  await p.locator(`${PANE} [data-sets-role="Admin"]`).click()
  await save(p)
  shown = await inUpdates(p)
  check('ticked for a role they hold, it is theirs, first in the list, and open to read', shown === 'Shrug II Q4 update:open | Shrug Capital Update:open | Update 1:closed | Update 2:closed | Update 3:closed | Update 4:closed', shown)

  // ---- Its name, and the list
  await p.locator(`${PANE} [data-sets-field="name"]`).fill('')
  await p.waitForTimeout(200)
  const unnamed = await p.evaluate((PANE) => ({ problem: document.querySelector(`${PANE} [data-problem]`)?.textContent.trim() ?? null, save: document.querySelector(`${PANE} [data-sets-document-save]`).disabled }), PANE)
  check('a document needs a name: without one it says so, and is not saved', unnamed.problem === 'A document needs a name.' && unnamed.save === true, JSON.stringify(unnamed))
  await p.locator(`${PANE} [data-sets-field="name"]`).fill('Shrug II, Q4 2026')
  await save(p)
  await back(p)
  const second = await listed(p)
  check('back in the list it is first, under its new name, with who is shown it', second.length === 6 && second[0] === 'Shrug II, Q4 2026 / Admin, Key People, Shrug II', JSON.stringify(second))

  // ---- Kept, and someone else's
  await p.reload(); await p.waitForTimeout(1800)
  await settings(p)
  const again = await listed(p)
  check('after a reload it is as it was saved', again[0] === 'Shrug II, Q4 2026 / Admin, Key People, Shrug II' && again.length === 6, JSON.stringify(again))

  // ---- Removed, and shown again
  await p.locator(`${BOX} [data-sets-document]`).first().locator('[data-sets-x]').click()
  await p.waitForSelector(`${ASK} .sets-ask__box`, { timeout: 4000 })
  const asked = await p.evaluate((ASK) => ({ title: document.querySelector(`${ASK} .sets-ask__title`).textContent.trim(), words: document.querySelector(`${ASK} .sets-ask__words`).textContent.trim() }), ASK)
  check('its × asks first, and says that it stays in Airtable', asked.title === 'Remove “Shrug II, Q4 2026” from Updates?' && /stays in Airtable, hidden/.test(asked.words), JSON.stringify(asked))
  await p.locator(`${ASK} button`, { hasText: 'Remove' }).click()
  await p.waitForTimeout(500)
  const hidden = await listed(p)
  shown = await inUpdates(p)
  check('removed, its row says Hidden with a way to show it, and it is in nobody’s Updates', hidden[0] === 'Shrug II, Q4 2026 / Admin, Key People, Shrug II / hidden' && !/Shrug II, Q4 2026/.test(shown), `${JSON.stringify(hidden[0])} ${shown}`)
  await p.locator(`${BOX} [data-sets-document-show]`).click()
  await p.waitForTimeout(500)
  shown = await inUpdates(p)
  check('Show puts it back', /^Shrug II, Q4 2026:open/.test(shown) && !/hidden/.test((await listed(p))[0]), shown)

  // ---- Somebody who holds another of its roles, and somebody who holds none
  const errors = A.realErrors(t.errors)
  check('nothing went wrong on the page', errors.length === 0, errors.join(' ; '))
  await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
  await p.locator('.account__row', { hasText: /Log Out/i }).click().catch(() => {})
  await p.waitForTimeout(900)
  shown = await inUpdates(p)
  check('logged out, a visitor is not shown it at all', shown === 'Shrug Capital Update:open | Update 1:closed | Update 2:closed | Update 3:closed | Update 4:closed', shown)
  await logIn(p, LP)
  shown = await inUpdates(p)
  check('the demo’s LP, who holds “Shrug II”, is shown it, open, beside what was theirs already', /^Shrug II, Q4 2026:open \| Shrug Capital Update:open/.test(shown) && /Update 2:open/.test(shown) && /Update 1:request/.test(shown), shown)

  await t.ctx.close()
  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
