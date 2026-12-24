// Settings, its second part: what an app shows (Dom's voice note of 4 Dec, and his note of 6 Dec: "Niv needs to
// be able to add/change/delete/re-arrange/and view by tomorrow, and have his changes impact the actual
// website"). An app's things are lists (src/os/content.ts; what a list is, store/shared/content.ts and
// store/shared/lists; an app's half of each, src/content); the window's part is src/apps/settings-items.tsx.
//
// Held here, on Notes' questions, which stand for every list (each is edited by the same form, drawn from its
// own fields): an app's pane lists its things as the app has them; one can be changed, added, hidden, removed
// and moved (by its arrows, and by dragging), and each change is drawn at once in the real app beside the
// window, for whoever made it, and kept nowhere until it is saved; what does not fit a field is said under it
// as it is typed, and is not saved; Discard forgets everything; Save keeps it and writes History, which says
// what changed in words; what is saved is what a visitor is then shown, without what is hidden; Put Back
// stages the list as it was before a save; what an app shows is an Editor's to change as well as an Owner's;
// an app with no list says so; and every list there is has both its halves, and is read from its app, drawn
// back over it and read again without losing anything. And Mail's (Dom, 8 Dec): a Password switch that, off, lets
// Mail open with no door; an exchange's emails as a list of their own, Email 1, 2, 3, added to, moved and deleted
// as any list's things are; the fields of an exchange that are for one shelf alone; and what an empty field shows.
// (This is the demo: what is saved is kept in the browser that saved it. On the real site it is the server's
// to keep: settings-live.cjs holds that, on a live build, and store/tests/content.mjs holds the server.)
//   node settings-items.cjs http://127.0.0.1:4306/
const A = require('./lib.cjs')
const path = require('path')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const WIN = (app) => `.wf[data-app="${app}"]`
const W = WIN('admin')
const LIST = 'notes.questions'
const BOX = `${W} [data-sets-list="${LIST}"]`
const ITEM = `${W} [data-sets-pane="item"]`
/** The question asked before anything is deleted. */
const ASK = `${W} [data-sets-ask]`
/** Where the demo keeps what was saved (src/os/content.ts). */
const KEPT = 'shrug:content.v1'
const TEAM = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }
/** One of the team who is not an Owner: in the demo, an address that begins "team.editor" (os/account.ts). */
const EDITOR = { email: 'team.editor@example.com', name: 'Eddie Editor', phone: '4155550165' }
const AXE = (() => {
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()

/** A PDF of one page, made here for the purpose (as settings-uploads.cjs makes one): a dark ground, a light band, and a line of words. */
function aPdf(words) {
  const stream = `0.08 0.1 0.2 rg 0 0 612 792 re f 0.95 0.8 0.3 rg 60 360 492 120 re f BT /F1 36 Tf 0 0 0 rg 90 405 Td (${words}) Tj ET`
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  let out = '%PDF-1.4\n'
  const at = []
  objects.forEach((body, i) => {
    at.push(out.length)
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

;(async () => {
  const browser = await A.launch()
  const kept = (p) => p.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEPT)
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
  const fromSheet = async (p) => {
    await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
    await p.locator('.account__row', { hasText: 'Open Settings' }).click()
    await p.waitForSelector(`${W}[data-open] [data-sets-pane="apps"]`, { timeout: 15000 })
    await p.waitForTimeout(900)
  }
  const pane = async (p, id) => { await p.locator(`${W} [data-sets-go="${id}"]`).click(); await p.waitForTimeout(400) }
  /** The list as Settings has it: each row's id, its title, and whether it says it is hidden. */
  const rows = (p) => p.evaluate((BOX) => [...document.querySelectorAll(`${BOX} [data-sets-item]`)].map((row) => ({ id: row.dataset.setsItem, title: row.querySelector('.sets-item__title').textContent.trim(), hidden: row.dataset.hidden !== undefined, changed: row.dataset.changed !== undefined })), BOX)
  const titles = async (p) => (await rows(p)).map((row) => row.title)
  /** The questions as Notes itself lists them, in its own window. */
  const inNotes = (p) => p.evaluate((N) => [...document.querySelectorAll(`${N} .faq-row`)].map((row) => (row.querySelector('.ss-row__title') ?? row).textContent.trim()), WIN('notes'))
  const unsavedBar = (p) => p.evaluate((W) => { const bar = document.querySelector(`${W} [data-sets-unsaved]`); return bar ? `${bar.querySelector('.sets-unsaved__says').textContent.trim()} [${[...bar.querySelectorAll('button')].map((b) => b.textContent.trim()).join(' | ')}]` : null }, W)
  const open = async (p, id) => { await p.locator(`${BOX} [data-sets-item="${id}"] .sets-item__open`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing="${id}"]`, { timeout: 5000 }); await p.waitForTimeout(250) }
  const back = async (p) => { await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(BOX, { timeout: 5000 }); await p.waitForTimeout(250) }
  const type = async (p, field, words) => { await p.locator(`${ITEM} [data-sets-field="${field}"]`).fill(words); await p.waitForTimeout(450) }
  const saves = (p) => p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-pane="history"] [data-sets-saved]`)].map((row) => `${row.querySelector('.sets-change__what').textContent.trim()} / ${row.querySelector('.sets-change__who').textContent.trim().replace(/ · .*$/, '')} / ${row.querySelector('button').disabled ? 'not theirs' : 'Put Back'}`), W)
  const axe = async (p) => {
    await p.addScriptTag({ path: AXE }).catch(() => {})
    return p.evaluate(async (W) => { const r = await window.axe.run(document.querySelector(W), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((node) => node.target.join(' ')).join(' ; ')}`) }, W)
  }
  /** Everything a page asked of anywhere that was not just reading the site's own files. */
  const posted = (p) => {
    const seen = []
    p.on('request', (r) => (r.method() !== 'GET' || /\/api\//.test(new URL(r.url()).pathname)) && seen.push(`${r.method()} ${r.url().slice(0, 90)}`))
    return seen
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  /** The question on the screen, if one is being asked: its words, its buttons, and where the keys are. */
  const asking = (p) => p.evaluate((ASK) => { const box = document.querySelector(`${ASK} .sets-ask__box`); return box ? { role: box.getAttribute('role'), title: box.querySelector('.sets-ask__title').textContent.trim(), words: box.querySelector('.sets-ask__words').textContent.trim(), buttons: [...box.querySelectorAll('button')].map((b) => b.textContent.trim()), focus: document.activeElement?.textContent.trim() ?? null } : null }, ASK)
  /** The rows that are ticked, in the list's order, and what the list's head says and offers while they are. */
  const ticked = (p) => p.evaluate((BOX) => ({ ids: [...document.querySelectorAll(`${BOX} [data-sets-item][data-picked]`)].map((row) => row.dataset.setsItem), boxes: [...document.querySelectorAll(`${BOX} [data-sets-pick][aria-checked="true"]`)].length, count: document.querySelector(`${BOX} [data-sets-count]`).textContent.trim(), buttons: [...document.querySelectorAll(`${BOX} .sets-items__head button`)].map((b) => b.textContent.trim()) }), BOX)
  const tick = async (p, id, keys) => { await p.locator(`${BOX} [data-sets-item="${id}"] [data-sets-pick]`).click(keys ? { modifiers: keys } : undefined); await p.waitForTimeout(250) }

  // ---- Every list there is: both halves, and nothing lost between an app and Settings
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1500)
  const halves = await p.evaluate(() => window.__shrugLists.halves())
  check(`every list the server knows (${halves.length}) has its desk half: what it holds as built, and how it is drawn`, halves.length >= 2 && halves.every((half) => half.desk), JSON.stringify(halves.filter((half) => !half.desk)))
  const trips = await p.evaluate(() => window.__shrugLists.roundTrips())
  check('each is read from its app, drawn back over it, and read again as it was: nothing an app has is lost in Settings', trips.length === halves.length && trips.every((trip) => trip.same), JSON.stringify(trips.filter((trip) => !trip.same).map((trip) => trip.id)))
  check('…every thing in each has an id of its own, and each list as built is one its own limits would keep', trips.every((trip) => trip.ids && trip.fits === true), JSON.stringify(trips.filter((trip) => !trip.ids || trip.fits !== true)))
  // (but Photo Booth's two walls, which hold Shrug's own pictures, and Shrug has put none there yet: settings-uploads.cjs fills them;
  // and the apps made on the desk, of which there are none until one is: desk-made.cjs makes one)
  const EMPTY_AS_BUILT = ['photobooth.wall', 'photobooth.zoom', 'apps.made']
  check('…and none is empty, but the two that Shrug has not filled yet and the apps made on the desk', trips.every((trip) => trip.items > 0 || EMPTY_AS_BUILT.includes(trip.id)) && EMPTY_AS_BUILT.every((id) => trips.some((trip) => trip.id === id)), JSON.stringify(trips.map((trip) => [trip.id, trip.items])))
  await t.ctx.close()

  // ---- The team: an app's pane lists what the app shows
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  const sent = posted(p)
  await logIn(p, TEAM)
  await fromSheet(p)
  await pane(p, 'notes')
  await p.locator(`${W} [data-sets-pane="notes"] [data-sets-open]`).click(); await p.waitForTimeout(1200)
  await p.locator(`${W} .ss-window__heading`).click(); await p.waitForTimeout(300)
  const built = await rows(p)
  const notes = await inNotes(p)
  check('Notes’ pane lists its notes inside their category, which is open as it is the only one: as many as Notes has, in Notes’ order, under the list’s name with a way to add one', built.length > 3 && same(built.map((row) => row.title), notes) && (await p.locator(`${BOX} .sets-items__sub`).textContent()).trim() === 'Notes' && Number(await p.locator(`${BOX} [data-sets-count]`).textContent()) === built.length && (await p.locator(`${BOX} [data-sets-add]`).textContent()).trim() === 'Add note', JSON.stringify({ settings: built.map((row) => row.title).slice(0, 3), notes: notes.slice(0, 3), n: [built.length, notes.length] }))
  check('…none is marked as changed or hidden, and nothing is unsaved', built.every((row) => !row.changed && !row.hidden) && (await unsavedBar(p)) === null)
  check('the pane passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))

  // ---- Changing one
  const first = built[0]
  await open(p, first.id)
  let form = await p.evaluate((ITEM) => ({ h: document.querySelector(`${ITEM} h2`).textContent.trim(), fields: [...document.querySelectorAll(`${ITEM} [data-sets-field]`)].map((el) => el.dataset.setsField), question: document.querySelector(`${ITEM} [data-sets-field="question"]`).value, shown: document.querySelector(`${ITEM} [data-sets-field="shown"]`).getAttribute('aria-checked'), remove: document.querySelector(`${ITEM} [data-sets-remove]`).textContent.trim(), lede: document.querySelector(`${ITEM} .sets-lede`).textContent.trim() }), ITEM)
  check('a note opens as a form of its own fields: its title, the category it is shown in, what it says, whether it is shown, and a way to be rid of it', form.h === first.title && same(form.fields, ['question', 'folder', 'answer', 'shown']) && form.question === first.title && form.shown === 'true' && form.remove === 'Delete note…' && /^One note in Notes\./.test(form.lede), JSON.stringify(form))
  check('the form passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  await type(p, 'question', 'What is Shrug, in a line?')
  check('a change is drawn at once in Notes itself, beside the window', (await inNotes(p))[0] === 'What is Shrug, in a line?' && (await p.locator(`${ITEM} h2`).textContent()).trim() === 'What is Shrug, in a line?', JSON.stringify((await inNotes(p)).slice(0, 2)))
  check('…it is kept nowhere and sent nowhere: the window says one change is not saved', (await kept(p)) === null && sent.length === 0 && (await unsavedBar(p)) === '1 change not saved [Discard | Save]', JSON.stringify({ kept: await kept(p), sent, bar: await unsavedBar(p) }))
  await back(p)
  let now = await rows(p)
  check('…and its row is marked as changed, as is Notes in the sidebar', now[0].title === 'What is Shrug, in a line?' && now[0].changed && now.slice(1).every((row) => !row.changed) && (await p.locator(`${W} [data-sets-go="notes"][data-sets-drafted]`).count()) === 1, JSON.stringify(now.slice(0, 2)))

  // ---- What does not fit
  await open(p, first.id)
  await type(p, 'question', 'x'.repeat(141))
  let under = await p.evaluate((ITEM) => document.querySelector(`${ITEM} [role="alert"]`)?.textContent.trim() ?? null, ITEM)
  check('words past a field’s limit are said to be, under the field, as they are typed', /is too long: 141 characters, and it can be 140/.test(under ?? ''), String(under))
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(700)
  let said = await p.evaluate((W) => document.querySelector(`${W} [data-sets-said]`)?.textContent.trim() ?? null, W)
  check('…and are not saved: Save says what is wrong, and nothing is kept', /^Notes: “Title” is too long/.test(said ?? '') && (await kept(p)) === null, JSON.stringify({ said, kept: await kept(p) }))
  await type(p, 'question', '')
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(700)
  said = await p.evaluate((W) => document.querySelector(`${W} [data-sets-said]`)?.textContent.trim() ?? null, W)
  check('nor is a question with no words, which Notes could not list', /^Notes: “Title” is needed\./.test(said ?? '') && (await kept(p)) === null, String(said))

  // ---- Discard
  await p.locator(`${W} [data-sets-discard]`).click(); await p.waitForTimeout(700)
  await pane(p, 'notes')
  check('Discard forgets it all: the list is as it was, and so is Notes', same(await rows(p), built) && same(await inNotes(p), notes) && (await unsavedBar(p)) === null && (await p.locator(`${W} [data-sets-go="notes"][data-sets-drafted]`).count()) === 0, JSON.stringify((await titles(p)).slice(0, 2)))

  // ---- Change, add, hide, remove, move
  await open(p, first.id)
  await type(p, 'question', 'What is Shrug, in a line?')
  await type(p, 'answer', 'A first paragraph.\n\nAnd a second.')
  await back(p)
  await p.locator(`${BOX} [data-sets-add]`).click(); await p.waitForSelector(ITEM, { timeout: 5000 }); await p.waitForTimeout(300)
  form = await p.evaluate((ITEM) => ({ h: document.querySelector(`${ITEM} h2`).textContent.trim(), id: document.querySelector(ITEM).dataset.setsEditing, question: document.querySelector(`${ITEM} [data-sets-field="question"]`).value, lede: document.querySelector(`${ITEM} .sets-lede`).textContent.trim() }), ITEM)
  check('Add note opens a new one, empty, with an id of its own', form.h === 'New note' && form.question === '' && /^A new note in Notes\./.test(form.lede) && /^[A-Za-z0-9][A-Za-z0-9_.:-]{3,63}$/.test(form.id) && !built.some((row) => row.id === form.id), JSON.stringify(form))
  const added = form.id
  await type(p, 'question', 'Is this question new?')
  await type(p, 'answer', 'It is.')
  await back(p)
  now = await rows(p)
  check('…it is last in the list, and in Notes', now.length === built.length + 1 && now.at(-1).id === added && now.at(-1).title === 'Is this question new?' && (await inNotes(p)).at(-1) === 'Is this question new?', JSON.stringify(now.at(-1)))
  // (moved by its arrow, one place; and the second question dragged above the first)
  await p.locator(`${BOX} [data-sets-item="${added}"] [data-sets-up]`).click(); await p.waitForTimeout(450)
  now = await rows(p)
  check('its up arrow moves it one place, in the list and in Notes', now.at(-2).id === added && (await inNotes(p)).at(-2) === 'Is this question new?', JSON.stringify(now.slice(-2).map((row) => row.id)))
  // (both rows in view before the drag begins: a page that scrolls under a held mouse would have another row dragged)
  await p.locator(`${BOX} [data-sets-item="${first.id}"]`).scrollIntoViewIfNeeded(); await p.waitForTimeout(300)
  const second = built[1]
  await p.locator(`${BOX} [data-sets-item="${second.id}"] .sets-item__grip`).dragTo(p.locator(`${BOX} [data-sets-item="${first.id}"]`), { targetPosition: { x: 80, y: 4 } }); await p.waitForTimeout(600)
  now = await rows(p)
  check('a row dragged above the first is first, in the list and in Notes', now[0].id === second.id && now[1].id === first.id && (await inNotes(p))[0] === second.title && (await inNotes(p))[1] === 'What is Shrug, in a line?', JSON.stringify(now.slice(0, 3).map((row) => row.id)))
  check('…the first row has no way up, and the last no way down', (await p.locator(`${BOX} [data-sets-item="${second.id}"] [data-sets-up]`).isDisabled()) && (await p.locator(`${BOX} [data-sets-item="${now.at(-1).id}"] [data-sets-down]`).isDisabled()) && (await p.locator(`${BOX} [data-sets-item="${first.id}"] [data-sets-up]`).isEnabled()))
  const hidden = built[2]
  await open(p, hidden.id)
  await p.locator(`${ITEM} [data-sets-field="shown"]`).click(); await p.waitForTimeout(450)
  await back(p)
  now = await rows(p)
  check('one switched off is still in the list, marked Hidden, and is out of Notes', now.find((row) => row.id === hidden.id)?.hidden === true && (await p.locator(`${BOX} [data-sets-item="${hidden.id}"] .sets-item__says`).textContent()).trim() === 'Hidden' && !(await inNotes(p)).includes(hidden.title), JSON.stringify(now.find((row) => row.id === hidden.id)))
  const removed = built[3]
  await open(p, removed.id)
  // (deleting is asked about first: Cancel leaves it as it was, and it is Cancel the keys begin on)
  await p.locator(`${ITEM} [data-sets-remove]`).click(); await p.waitForSelector(ASK, { timeout: 5000 }); await p.waitForTimeout(300)
  let asked = await asking(p)
  check('Delete, in a thing’s own pane, asks first, by its name, with Cancel where the keys begin', asked?.title === `Delete “${removed.title}”?` && same(asked.buttons, ['Cancel', 'Delete']) && asked.focus === 'Cancel' && asked.role === 'alertdialog' && /History can put the list back/.test(asked.words), JSON.stringify(asked))
  check('…and the question passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  await p.locator(`${ASK} [data-sets-ask-no]`).click(); await p.waitForTimeout(350)
  check('…Cancel leaves it there, still open, and nothing more is unsaved', (await asking(p)) === null && (await p.locator(`${ITEM}[data-sets-editing="${removed.id}"]`).count()) === 1 && (await unsavedBar(p)) === '4 changes not saved [Discard | Save]', JSON.stringify(await unsavedBar(p)))
  await p.locator(`${ITEM} [data-sets-remove]`).click(); await p.waitForSelector(ASK, { timeout: 5000 }); await p.waitForTimeout(250)
  await p.locator(`${ASK} [data-sets-ask-yes]`).click(); await p.waitForSelector(BOX, { timeout: 5000 }); await p.waitForTimeout(450)
  now = await rows(p)
  check('one deleted is out of the list, and out of Notes', !now.some((row) => row.id === removed.id) && now.length === built.length && !(await inNotes(p)).includes(removed.title), JSON.stringify(now.map((row) => row.id)))
  const staged = now
  const expected = staged.filter((row) => !row.hidden).map((row) => row.title)
  check('Notes shows exactly what is staged: the new one, the changed one, the new order, without the hidden one or the deleted one', same(await inNotes(p), expected) && expected.length === built.length - 1, JSON.stringify({ notes: await inNotes(p), expected }))
  check('…five changes are not saved, none of them kept or sent anywhere', (await unsavedBar(p)) === '5 changes not saved [Discard | Save]' && (await kept(p)) === null && sent.length === 0, JSON.stringify({ bar: await unsavedBar(p), sent }))

  // ---- Save
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(900)
  let stored = await kept(p)
  check('Save keeps it: the list whole, in its order, with the hidden one, as version 1; and nothing is left unsaved', (await unsavedBar(p)) === null && stored?.versions?.[LIST] === 1 && same(stored.saved[LIST].map((item) => item.id), staged.map((row) => row.id)) && stored.saved[LIST].find((item) => item.id === hidden.id).shown === false && stored.saved[LIST][1].answer === 'A first paragraph.\n\nAnd a second.', JSON.stringify(stored?.versions))
  check('…the rows are no longer marked as changed, and Notes still shows it', (await rows(p)).every((row) => !row.changed) && same(await inNotes(p), expected))
  check('…in the demo it is kept in the browser: nothing was sent anywhere', sent.length === 0, sent.join(' | '))
  await pane(p, 'history')
  let past = await saves(p)
  // (a line to each thing, in the list's own order; then what was removed; then that the order changed)
  const what = [...staged.flatMap((row) => (row.id === added ? ['Added “Is this question new?”'] : row.id === first.id ? ['Changed “What is Shrug, in a line?”'] : row.id === hidden.id ? [`Hid “${hidden.title}”`] : [])), `Removed “${removed.title}”`, 'Re-arranged']
  check('History has the save under who made it, saying what changed in words', past.length === 1 && past[0] === `Notes: ${what.slice(0, 2).join(', ')} and 3 more / Tess Team / Put Back` && same(stored.history[0].what, what) && what.length === 5, JSON.stringify({ past, what: stored.history[0]?.what }))
  check('History passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))

  // ---- It holds: for the team after a reload, and for a visitor
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1800)
  await fromSheet(p)
  await pane(p, 'notes')
  await p.locator(`${W} [data-sets-pane="notes"] [data-sets-open]`).click(); await p.waitForTimeout(1200)
  await p.locator(`${W} .ss-window__heading`).click(); await p.waitForTimeout(300)
  check('after a reload the team’s list is the saved one, with the hidden one still marked, and Notes shows it', same((await rows(p)).map((row) => [row.id, row.hidden]), staged.map((row) => [row.id, row.hidden])) && same(await inNotes(p), expected), JSON.stringify((await rows(p)).slice(0, 3)))
  check('the team: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  const v = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  await v.ctx.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value) }, [KEPT, JSON.stringify(stored)])
  await v.page.goto(`${BASE}?still&empty&open=notes`, { waitUntil: 'load', timeout: 90000 })
  await v.page.waitForTimeout(2200)
  const seen = await inNotes(v.page)
  check('a visitor’s Notes is the saved list: the new question, the changed one, in the saved order', same(seen, expected) && seen.includes('Is this question new?'), JSON.stringify(seen.slice(0, 3)))
  check('…with nothing of the hidden one or the deleted one, and no Settings', !seen.includes(hidden.title) && !seen.includes(removed.title) && (await v.page.locator(W).count()) === 0)
  await v.page.locator(`${WIN('notes')} .faq-row`, { hasText: 'What is Shrug, in a line?' }).click(); await v.page.waitForTimeout(500)
  const answer = await v.page.evaluate((N) => [...document.querySelectorAll(`${N} .faq__answer p, ${N} .faq__answer`)].map((el) => el.textContent.trim()).filter(Boolean), WIN('notes'))
  check('…and the changed answer is what a visitor reads, in its two paragraphs', answer.some((words) => /A first paragraph\./.test(words)) && answer.some((words) => /And a second\./.test(words)), JSON.stringify(answer.slice(0, 3)))
  check('a visitor: no errors on the console', A.wrong(v).length === 0, A.wrong(v).slice(0, 4).join(' | '))
  await v.ctx.close()

  // ---- Put Back
  await pane(p, 'history')
  await p.locator(`${W} [data-sets-pane="history"] [data-sets-saved] button`).first().click(); await p.waitForTimeout(700)
  check('Put Back stages the list as it was before the save: it is not saved until Save', /changes not saved \[Discard \| Save\]$/.test((await unsavedBar(p)) ?? '') && (await kept(p)).versions[LIST] === 1, String(await unsavedBar(p)))
  await pane(p, 'notes')
  check('…the list and Notes are as they were built, for whoever put it back', same((await rows(p)).map((row) => [row.id, row.title, row.hidden]), built.map((row) => [row.id, row.title, row.hidden])) && same(await inNotes(p), notes), JSON.stringify((await titles(p)).slice(0, 2)))
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(900)
  stored = await kept(p)
  await pane(p, 'history')
  past = await saves(p)
  check('…and saved, it is one more line of History: nothing is taken out of it', stored.versions[LIST] === 2 && past.length === 2 && /Removed “Is this question new\?”/.test(stored.history[0].what.join(' ')) && same(stored.saved[LIST].map((item) => item.id), built.map((row) => row.id)), JSON.stringify({ past, v: stored.versions }))
  await t.ctx.close()

  // ---- An Editor
  t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  p = t.page
  await t.ctx.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value) }, [KEPT, JSON.stringify(stored)])
  await p.goto(`${BASE}?still&empty`, { waitUntil: 'load', timeout: 90000 }); await p.waitForTimeout(1500)
  await logIn(p, EDITOR)
  await fromSheet(p)
  await pane(p, 'notes')
  check('an Editor: who sees Notes is not theirs to change, and what Notes shows is: the list is there, with its Add', (await p.locator(`${W} select[data-sees="notes"]`).isDisabled()) && (await rows(p)).length === built.length && (await p.locator(`${BOX} [data-sets-add]`).isEnabled()), JSON.stringify((await rows(p)).length))
  await open(p, built[1].id)
  await type(p, 'question', 'An Editor’s question?')
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(900)
  stored = await kept(p)
  check('an Editor: a change of theirs is saved, under their name', stored.versions[LIST] === 3 && stored.saved[LIST][1].question === 'An Editor’s question?' && stored.history[0].by === 'Eddie Editor' && same(stored.history[0].what, ['Changed “An Editor’s question?”']), JSON.stringify(stored.history[0]))
  await pane(p, 'history')
  past = await saves(p)
  check('an Editor: putting a list back is theirs too', past.length === 3 && past.every((row) => / \/ Put Back$/.test(row)), JSON.stringify(past))
  // ---- An app with no list
  // (the Investor Portal: WS, Own, Read and .VIP have their products here since 7 Dec, settings-products.cjs,
  // and Updates its documents since 8 Dec, settings-documents.cjs)
  await pane(p, 'portal')
  const none = await p.evaluate((W) => ({ says: document.querySelector(`${W} [data-sets-pane="portal"] [data-sets-nothing]`)?.textContent.trim() ?? null, lists: document.querySelectorAll(`${W} [data-sets-pane="portal"] [data-sets-list]`).length }), W)
  check('an app whose things cannot be changed in Settings yet says so, and has no list', /^What Investor Portal shows cannot be changed here yet\.$/.test(none.says ?? '') && none.lists === 0, JSON.stringify(none))
  // ---- A list that cannot be added to, and a field that is said and not set (Hall of Fame's posts)
  await pane(p, 'halloffame')
  const POSTS = `${W} [data-sets-list="halloffame.posts"]`
  // (since 7 Dec a post is added by its link, “+ Add Tweet…”, and not typed in: settings-importers.cjs holds that)
  check('a list whose things are made elsewhere has no way to type one in: Hall of Fame lists its posts, with “+ Add Tweet…” and no plain Add', (await p.locator(`${POSTS} [data-sets-item]`).count()) > 50 && (await p.locator(`${POSTS} [data-sets-add]`).count()) === 0 && (await p.locator(`${POSTS} [data-sets-import="tweet"]`).count()) === 1, String(await p.locator(`${POSTS} [data-sets-item]`).count()))
  const counts = await p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-list="halloffame.categories"] [data-sets-item] .sets-item__line`)].map((el) => el.textContent.trim()).filter((line) => /^\d/.test(line)), W)
  check('each company says how many posts are filed under it, in that word: “42 posts”, “1 post” (it said “42 portfolio”, the name of the list they are in: the pass of 24 Dec)', counts.length > 5 && counts.every((line) => /^\d+ posts?\b/.test(line)) && counts.some((line) => /^\d+ posts\b/.test(line)) && !counts.some((line) => /portfolio/i.test(line)), counts.slice(0, 6).join(' | '))
  await p.locator(`${POSTS} [data-sets-item] .sets-item__open`).first().click(); await p.waitForTimeout(500)
  const post = await p.evaluate((ITEM) => ['about', 'by', 'words'].map((id) => { const el = document.querySelector(`${ITEM} [data-sets-field="${id}"]`); return el ? { tag: el.tagName.toLowerCase(), fixed: el.hasAttribute('data-sets-fixed'), says: (el.tagName === 'SELECT' ? el.value : el.textContent).trim() } : null }), ITEM)
  check('…a post says who posted it and how it begins, and neither can be typed over; what it is filed under can be chosen', post[0]?.tag === 'select' && !post[0].fixed && post[1]?.tag === 'span' && post[1].fixed && post[1].says.length > 0 && post[2]?.tag === 'span' && post[2].fixed && post[2].says.length > 0, JSON.stringify(post))
  check('…and its form passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  // ---- An app with two lists
  await pane(p, 'finder')
  const two = await p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-pane="finder"] [data-sets-list]`)].map((list) => ({ id: list.getAttribute('data-sets-list'), rows: list.querySelectorAll('[data-sets-item]').length, add: list.querySelectorAll('[data-sets-add]').length })), W)
  check('an app with two lists has both in its pane: the portfolio’s verticals, each holding its companies, and then every company in one list; both can be added to', two.length === 2 && two[0].id === 'finder.verticals' && two[0].rows > 5 && two[0].add === 1 && two[1].id === 'finder.companies' && two[1].rows > 50 && two[1].add === 1, JSON.stringify(two))
  check('an Editor: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ---- The list's own controls, the same in every app's list: a tick and an x to each row, several moved or
  // deleted at once, and a question before anything goes (Dom, 7 Dec)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await logIn(p, TEAM)
  await fromSheet(p)
  await pane(p, 'notes')
  await p.locator(`${W} [data-sets-pane="notes"] [data-sets-open]`).click(); await p.waitForTimeout(1200)
  await p.locator(`${W} .ss-window__heading`).click(); await p.waitForTimeout(300)
  const fresh = await rows(p)
  check('(Notes is open beside Settings, showing the list as built)', same(await inNotes(p), fresh.map((row) => row.title)))
  const shape = await p.evaluate((BOX) => { const all = [...document.querySelectorAll(`${BOX} [data-sets-item]`)]; return { rows: all.length, picks: all.filter((row) => row.querySelector('[data-sets-pick][role="checkbox"][aria-checked="false"]')).length, xs: all.filter((row) => /^Delete “.+”$/.test(row.querySelector('[data-sets-x]')?.getAttribute('aria-label') ?? '')).length, arrows: document.querySelectorAll(`${BOX} .sets-item__more, ${BOX} .lucide-chevron-right`).length } }, BOX)
  check('every row has a tick to select it and an x to delete it, each read out by the row’s name; and none has the arrow that pointed right', shape.rows === fresh.length && shape.picks === shape.rows && shape.xs === shape.rows && shape.arrows === 0, JSON.stringify(shape))
  // (one, by its x)
  await p.locator(`${BOX} [data-sets-item="${fresh[1].id}"] [data-sets-x]`).click(); await p.waitForSelector(ASK, { timeout: 5000 }); await p.waitForTimeout(300)
  asked = await asking(p)
  check('a row’s x asks first, by the row’s name', asked?.title === `Delete “${fresh[1].title}”?` && same(asked.buttons, ['Cancel', 'Delete']) && asked.focus === 'Cancel', JSON.stringify(asked))
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  check('…Escape is Cancel: the row is still there, and nothing is unsaved', (await asking(p)) === null && same((await rows(p)).map((row) => row.id), fresh.map((row) => row.id)) && (await unsavedBar(p)) === null)
  await p.locator(`${BOX} [data-sets-item="${fresh[1].id}"] [data-sets-x]`).click(); await p.waitForSelector(ASK, { timeout: 5000 }); await p.waitForTimeout(250)
  await p.locator(`${ASK} [data-sets-ask-yes]`).click(); await p.waitForTimeout(450)
  let left = await rows(p)
  check('…Delete takes it out of the list and out of Notes, as one change not saved', left.length === fresh.length - 1 && !left.some((row) => row.id === fresh[1].id) && !(await inNotes(p)).includes(fresh[1].title) && (await unsavedBar(p)) === '1 change not saved [Discard | Save]', JSON.stringify(await unsavedBar(p)))
  // (several: a tick, then a run with Shift, all of them, none)
  await tick(p, left[1].id)
  let picks = await ticked(p)
  check('a tick selects its row: the list’s head counts it, and offers Select All, Deselect and Delete… where Add was', same(picks.ids, [left[1].id]) && picks.boxes === 1 && picks.count === `1 of ${left.length} selected` && same(picks.buttons, ['Select All', 'Deselect', 'Delete…']), JSON.stringify(picks))
  await tick(p, left[3].id, ['Shift'])
  picks = await ticked(p)
  check('…with Shift, a second tick takes every row between', same(picks.ids, [left[1].id, left[2].id, left[3].id]) && picks.count === `3 of ${left.length} selected`, JSON.stringify(picks))
  await p.locator(`${BOX} [data-sets-item="${left[5].id}"] .sets-item__open`).click({ modifiers: ['ControlOrMeta'] }); await p.waitForTimeout(250)
  picks = await ticked(p)
  check('…and a row clicked with Command held is ticked, not opened', picks.ids.length === 4 && picks.ids.includes(left[5].id) && (await p.locator(ITEM).count()) === 0, JSON.stringify(picks))
  await p.locator(`${BOX} [data-sets-all]`).click(); await p.waitForTimeout(250)
  picks = await ticked(p)
  check('Select All ticks every row, and is then not offered', picks.ids.length === left.length && same(picks.buttons, ['Deselect', 'Delete…']), JSON.stringify(picks.buttons))
  await p.locator(`${BOX} [data-sets-none]`).click(); await p.waitForTimeout(250)
  picks = await ticked(p)
  // (Import PDF… was beside it until 8 Dec: Dom, "Remove Import PDF")
  check('Deselect unticks them all, and Add is back', picks.ids.length === 0 && picks.count === String(left.length) && same(picks.buttons, ['Add note']), JSON.stringify(picks))
  // (several moved together: the third and the fifth, taken hold of by one of them, dropped above the first)
  await tick(p, left[2].id)
  await tick(p, left[4].id)
  await p.locator(`${BOX} [data-sets-item="${left[0].id}"]`).scrollIntoViewIfNeeded(); await p.waitForTimeout(300)
  await p.locator(`${BOX} [data-sets-item="${left[4].id}"] .sets-item__grip`).dragTo(p.locator(`${BOX} [data-sets-item="${left[0].id}"]`), { targetPosition: { x: 80, y: 4 } }); await p.waitForTimeout(600)
  let moved = await rows(p)
  const wanted = [left[2].id, left[4].id, ...left.filter((row, i) => i !== 2 && i !== 4).map((row) => row.id)]
  check('ticked rows dragged by one of them move together, in their own order, to where they are dropped; in the list and in Notes', same(moved.map((row) => row.id), wanted) && same((await inNotes(p)).slice(0, 3), [left[2].title, left[4].title, left[0].title]), JSON.stringify(moved.slice(0, 4).map((row) => row.id)))
  picks = await ticked(p)
  check('…and they are still ticked', same(picks.ids, [left[2].id, left[4].id]), JSON.stringify(picks.ids))
  // (several deleted together: by the button, and by the Delete key)
  await p.locator(`${BOX} [data-sets-remove-picked]`).click(); await p.waitForSelector(ASK, { timeout: 5000 }); await p.waitForTimeout(300)
  asked = await asking(p)
  check('Delete…, with two ticked, asks about both by their number and the list’s name', asked?.title === 'Delete 2 from Notes?' && same(asked.buttons, ['Cancel', 'Delete']), JSON.stringify(asked))
  await p.locator(`${ASK} [data-sets-ask-no]`).click(); await p.waitForTimeout(300)
  check('…Cancel keeps both, still ticked', (await rows(p)).length === left.length && (await ticked(p)).ids.length === 2)
  await p.locator(`${BOX} [data-sets-item="${left[2].id}"] [data-sets-pick]`).focus()
  await p.keyboard.press('Delete'); await p.waitForSelector(ASK, { timeout: 5000 }); await p.waitForTimeout(300)
  asked = await asking(p)
  check('the Delete key, with rows ticked, asks the same', asked?.title === 'Delete 2 from Notes?', JSON.stringify(asked))
  await p.locator(`${ASK} [data-sets-ask-yes]`).click(); await p.waitForTimeout(450)
  moved = await rows(p)
  check('…and Delete takes both out, in the list and in Notes, with nothing left ticked', moved.length === left.length - 2 && !moved.some((row) => row.id === left[2].id || row.id === left[4].id) && !(await inNotes(p)).includes(left[2].title) && (await ticked(p)).ids.length === 0 && same(await inNotes(p), moved.filter((row) => !row.hidden).map((row) => row.title)), JSON.stringify(moved.map((row) => row.id)))
  await tick(p, moved[0].id)
  await p.keyboard.press('Escape'); await p.waitForTimeout(250)
  check('Escape, with a row ticked and no question asked, unticks it', (await ticked(p)).ids.length === 0 && (await rows(p)).length === moved.length)
  check('the list with its ticks passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  await p.locator(`${W} [data-sets-discard]`).click(); await p.waitForTimeout(500)
  check('Discard puts every row back', same((await rows(p)).map((row) => row.id), fresh.map((row) => row.id)) && (await unsavedBar(p)) === null, JSON.stringify((await rows(p)).length))
  check('the list’s controls: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ---- Write: an essay is a PDF (Dom, 8 Dec: "write contains PDFs so this should be a PDF uploader rather than a
  // full editing system"). The form has no body to type; a new essay is listed in Write once its PDF is chosen, its
  // cover that PDF's first page, and opens in Preview; the Manifesto, which the site was built with, opens as it did
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await logIn(p, TEAM)
  await fromSheet(p)
  await pane(p, 'write')
  await p.locator(`${W} [data-sets-pane="write"] [data-sets-open]`).click(); await p.waitForTimeout(1500)
  // (Write opens over Settings' bar: Settings is brought to the front as a press anywhere on it brings it)
  await p.evaluate((W) => document.querySelector(W).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), W); await p.waitForTimeout(300)
  const ESSAYS = `${W} [data-sets-list="write.essays"]`
  const tiles = (p) => p.evaluate(() => [...document.querySelectorAll('.wf[data-app="write"] .wr-catalog .wr-essay')].map((tile) => { const img = tile.querySelector('img.wr-essay__cover'); return { file: tile.querySelector('.wr-essay__open').dataset.file, says: tile.querySelector('.wr-essay__open').getAttribute('aria-label'), pdf: tile.dataset.pdf !== undefined, cover: img ? img.src.slice(0, 15) : null, drawn: img?.naturalWidth ?? 0 } }))
  const essayRows = await p.evaluate((BOX) => [...document.querySelectorAll(`${BOX} [data-sets-item]`)].map((row) => ({ id: row.dataset.setsItem, title: row.querySelector('.sets-item__title').textContent.trim() })), ESSAYS)
  const asBuilt = await tiles(p)
  check('Write’s pane lists its essays as Write does: the Manifesto, which the site was built with', essayRows.length === 1 && essayRows[0].title === 'Tech Cultural Infrastructure' && asBuilt.length === 1 && asBuilt[0].file === 'essay:tech-cultural-infrastructure' && !asBuilt[0].pdf, JSON.stringify({ essayRows, asBuilt }))
  await p.locator(`${ESSAYS} [data-sets-item="${essayRows[0].id}"] .sets-item__open`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing]`, { timeout: 5000 }); await p.waitForTimeout(300)
  const essayForm = await p.evaluate((ITEM) => ({ fields: [...document.querySelectorAll(`${ITEM} [data-sets-field]`)].map((el) => el.dataset.setsField), choose: document.querySelector(`${ITEM} [data-sets-choose="pdf"]`)?.textContent.trim() ?? null, accept: document.querySelector(`${ITEM} [data-sets-file="pdf"]`)?.getAttribute('accept') ?? null, long: document.querySelectorAll(`${ITEM} textarea`).length }), ITEM)
  check('an essay’s form is a PDF uploader: Title, By, Date, PDF (Choose PDF…) and Cover, and no Body or Subtitle to type', same(essayForm.fields.filter((id) => id !== 'shown'), ['title', 'by', 'date', 'pdf', 'cover']) && essayForm.choose === 'Choose PDF…' && essayForm.accept === 'application/pdf,.pdf' && essayForm.long === 0, JSON.stringify(essayForm))
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(ESSAYS, { timeout: 5000 }); await p.waitForTimeout(400)
  await p.locator(`${ESSAYS} [data-sets-add]`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing]`, { timeout: 5000 }); await p.waitForTimeout(300)
  const essayId = await p.locator(`${ITEM}[data-sets-editing]`).getAttribute('data-sets-editing')
  await type(p, 'title', 'Notes on Taste')
  await type(p, 'by', 'A Writer')
  await type(p, 'date', '2026-12-05')
  const pdfHint = await p.evaluate((ITEM) => document.querySelector(`${ITEM} [data-sets-field="pdf"]`)?.closest('.sets-field')?.querySelector('.sets-field__under')?.textContent.trim() ?? null, ITEM)
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(ESSAYS, { timeout: 5000 }); await p.waitForTimeout(400)
  const noPdf = await tiles(p)
  check('a new essay with no PDF yet is not in Write, and its PDF field says so, briefly', noPdf.length === 1 && pdfHint === 'A new essay is listed once it has its PDF.', JSON.stringify({ noPdf, pdfHint }))
  await p.locator(`${ESSAYS} [data-sets-item="${essayId}"] .sets-item__open`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing="${essayId}"]`, { timeout: 5000 }); await p.waitForTimeout(300)
  await p.locator(`${ITEM} [data-sets-file="pdf"]`).setInputFiles({ name: 'Notes on Taste.pdf', mimeType: 'application/pdf', buffer: aPdf('Notes on Taste') })
  await p.waitForFunction((ITEM) => /is uploaded/.test(document.querySelector(`${ITEM} [data-sets-upload-said]`)?.textContent ?? ''), ITEM, { timeout: 15000 }).catch(() => {})
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForTimeout(400)
  await p.waitForFunction(() => [...document.querySelectorAll('.wf[data-app="write"] .wr-essay[data-pdf] img.wr-essay__cover')].some((img) => img.naturalWidth > 0), null, { timeout: 30000 }).catch(() => {})
  const withPdf = await tiles(p)
  const newEssay = withPdf.find((tile) => tile.file === `essay:${essayId}`)
  check('with its PDF chosen it is in Write’s catalog as the others are, its cover the PDF’s first page, drawn here', withPdf.length === 2 && withPdf[0].file === 'essay:tech-cultural-infrastructure' && !!newEssay && newEssay.pdf && newEssay.cover === 'data:image/jpeg' && newEssay.drawn > 0 && newEssay.says === 'Notes on Taste, by A Writer', JSON.stringify(withPdf))
  await p.evaluate((id) => document.querySelector(`.wf[data-app="write"] .wr-essay__open[data-file="essay:${id}"]`).click(), essayId)
  await p.waitForSelector('.wf[data-app="preview"][data-open] .pv-canvas[data-drawn]', { timeout: 30000 }).catch(() => {})
  const read = await p.evaluate(() => ({ open: !!document.querySelector('.wf[data-app="preview"][data-open]'), name: document.querySelector('.wf[data-app="preview"] .pvbar__title')?.textContent.trim() ?? null, pages: document.querySelectorAll('.wf[data-app="preview"] .pv-canvas[data-drawn]').length, front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, write: !!document.querySelector('.wf[data-app="write"] .wr-catalog') }))
  check('…pressed, it opens as a PDF in Preview, in the site, which draws its page; Write stays on its catalog behind it', read.open && read.pages === 1 && /Notes on Taste/.test(read.name ?? '') && read.front === 'preview' && read.write, JSON.stringify(read))
  await p.evaluate(() => document.querySelector('.wf[data-app="write"] .wr-essay__open[data-file="essay:tech-cultural-infrastructure"]').click()); await p.waitForTimeout(1200)
  const manifesto = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="write"]'); return { title: w?.querySelector('.wr-text [data-style="title"]')?.textContent.trim() ?? null, byline: w?.querySelector('.wr-text [data-byline]')?.textContent.trim() ?? null, paragraphs: w?.querySelectorAll('.wr-text [data-style="body"]').length ?? 0 } })
  check('the Manifesto still opens as it did: in Write, a Pages document of its own words', manifesto.title === 'Tech Cultural Infrastructure' && /^by Niv · /.test(manifesto.byline ?? '') && manifesto.paragraphs > 20, JSON.stringify(manifesto))
  await p.evaluate((W) => document.querySelector(W).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), W); await p.waitForTimeout(300)
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(1200)
  stored = await kept(p)
  const savedEssays = stored?.saved?.['write.essays'] ?? []
  check('Save keeps the essays: the Manifesto with no PDF and no body, the new one with its PDF kept in this browser', savedEssays.length === 2 && savedEssays[0].pdf === '' && !('body' in savedEssays[0]) && savedEssays[1].title === 'Notes on Taste' && /^data:application\/pdf;base64,/.test(savedEssays[1].pdf), JSON.stringify(savedEssays.map((item) => ({ ...item, pdf: item.pdf.slice(0, 30) }))))
  check('Write’s essays: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ---- Notepad: its pages, renamed and added to by a Notion link (Dom, 8 Dec: "I should be able to add Notion URLs
  // here, and change their names in the sidebar"). The demo has no server to read an added page from Notion: the
  // page says where it is read, and nothing is asked of anyone. settings-items-live.cjs reads one, from a stand-in
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  const notepadSent = posted(p)
  await logIn(p, TEAM)
  await fromSheet(p)
  await pane(p, 'notepad')
  await p.locator(`${W} [data-sets-pane="notepad"] [data-sets-open]`).click(); await p.waitForTimeout(1500)
  await p.evaluate((W) => document.querySelector(W).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), W); await p.waitForTimeout(300)
  const PAGES_BOX = `${W} [data-sets-list="notepad.pages"]`
  const sidebar = (p) => p.evaluate(() => [...document.querySelectorAll('.wf[data-app="notepad"] .pg-pages .pg-row__name')].map((el) => el.textContent.trim()))
  const pageRows = await p.evaluate((BOX) => [...document.querySelectorAll(`${BOX} [data-sets-item]`)].map((row) => ({ id: row.dataset.setsItem, title: row.querySelector('.sets-item__title').textContent.trim() })), PAGES_BOX)
  const sideBuilt = await sidebar(p)
  check('Notepad’s pane lists its pages in the sidebar’s order, by the names the sidebar has, and can be added to', pageRows.length > 3 && same(pageRows.map((row) => row.title), sideBuilt) && pageRows[0].title === 'FAQs' && (await p.locator(`${PAGES_BOX} [data-sets-add]`).count()) === 1, JSON.stringify({ pageRows: pageRows.map((row) => row.title), sideBuilt }))
  await p.locator(`${PAGES_BOX} [data-sets-item="${pageRows[0].id}"] .sets-item__open`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing]`, { timeout: 5000 }); await p.waitForTimeout(300)
  const pageForm = await p.evaluate((ITEM) => Object.fromEntries([...document.querySelectorAll(`${ITEM} [data-sets-field]`)].filter((el) => el.dataset.setsField !== 'shown').map((el) => [el.dataset.setsField, el.value])), ITEM)
  check('a page’s form is its Name and its Notion link', same(Object.keys(pageForm), ['name', 'link']) && pageForm.name === 'FAQs' && /^https:\/\/\S+\.notion\.site\/FAQs-[0-9a-f]{32}$/.test(pageForm.link), JSON.stringify(pageForm))
  await type(p, 'name', 'Questions, answered')
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(PAGES_BOX, { timeout: 5000 }); await p.waitForTimeout(500)
  let side = await sidebar(p)
  check('renamed, the page is called so in Notepad’s sidebar at once, where it was', side[0] === 'Questions, answered' && same(side.slice(1), sideBuilt.slice(1)), JSON.stringify(side))
  await p.locator(`${PAGES_BOX} [data-sets-add]`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing]`, { timeout: 5000 }); await p.waitForTimeout(300)
  const pageId = await p.locator(`${ITEM}[data-sets-editing]`).getAttribute('data-sets-editing')
  await type(p, 'link', 'https://example.com/A-Page-Of-Ours-0123456789abcdef0123456789abcdef')
  const wrongLink = await p.evaluate((ITEM) => document.querySelector(`${ITEM} [data-sets-field="link"]`)?.closest('.sets-field')?.querySelector('.sets-field__under[data-problem]')?.textContent.trim() ?? null, ITEM)
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(PAGES_BOX, { timeout: 5000 }); await p.waitForTimeout(400)
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(900)
  let notSaved = await p.evaluate((W) => document.querySelector(`${W} [data-sets-said]`)?.textContent.trim() ?? null, W)
  check('a link that is not a Notion page’s is refused: said under the field as it is typed, and not saved', /^“Notion link” is a page’s address on Notion/.test(wrongLink ?? '') && /“Notion link” is a page’s address on Notion/.test(notSaved ?? '') && !(await kept(p))?.saved?.['notepad.pages'], JSON.stringify({ wrongLink, notSaved }))
  await p.locator(`${PAGES_BOX} [data-sets-item="${pageId}"] .sets-item__open`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing="${pageId}"]`, { timeout: 5000 }); await p.waitForTimeout(300)
  const OURS = 'https://example.notion.site/A-Page-Of-Ours-0123456789abcdef0123456789abcdef'
  await type(p, 'link', OURS)
  await type(p, 'name', 'Our Page')
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(PAGES_BOX, { timeout: 5000 }); await p.waitForTimeout(500)
  side = await sidebar(p)
  check('a page added by its Notion link is listed in Notepad’s sidebar, under its name, last', side.length === sideBuilt.length + 1 && side.at(-1) === 'Our Page', JSON.stringify(side))
  await p.evaluate(() => [...document.querySelectorAll('.wf[data-app="notepad"] .pg-pages .pg-row')].at(-1).click()); await p.waitForTimeout(500)
  const ours = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="notepad"]'); return { title: w.querySelector('h1.pg-title')?.textContent.trim() ?? null, says: w.querySelector('.pg-blocks')?.textContent.trim() ?? null, out: w.querySelector('.pg-out')?.getAttribute('href') ?? null } })
  check('…opened in the demo, which has no server to read it, it says plainly where it is read, with the way to it on Notion; nothing is asked of anyone', ours.title === 'Our Page' && ours.says === 'On the real site this page is read from Notion.' && ours.out === OURS && !notepadSent.some((one) => /\/api\/notion/.test(one)), JSON.stringify({ ours, sent: notepadSent }))
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(1200)
  stored = await kept(p)
  const savedPages = stored?.saved?.['notepad.pages'] ?? []
  check('Save keeps the pages: the one renamed under its new name, the one added with its link', savedPages[0]?.name === 'Questions, answered' && savedPages.at(-1)?.link === OURS && savedPages.at(-1)?.name === 'Our Page' && savedPages.length === pageRows.length + 1, JSON.stringify(savedPages.map((item) => [item.id, item.name])))
  check('Notepad’s pages: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ---- Accredited Investors Only: its first page and first question are each a list of things for someone (Dom,
  // 7 Dec: "First and last questions should be specific to logged in/logged out/etc."). As built each has one, for
  // Everyone; one added for Logged in is what someone logged in is asked, at once. Its last question and last page
  // are one each (Dom, 8 Dec: "we should just have a single answer that's editable"): a box of fields, with no
  // rows, no Add and nobody to choose
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await logIn(p, TEAM)
  await fromSheet(p)
  await pane(p, 'investors')
  await p.locator(`${W} [data-sets-pane="investors"] [data-sets-open]`).click(); await p.waitForTimeout(1200)
  await p.locator(`${W} .ss-window__heading`).click(); await p.waitForTimeout(300)
  const FIRST = `${W} [data-sets-list="investors.first"]`
  const invLists = await p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-list^="investors."]`)].map((box) => `${box.querySelector('.sets-sub').textContent.trim()}: ${[...box.querySelectorAll('[data-sets-item]')].map((row) => `${row.querySelector('.sets-item__title').textContent.trim()} (${row.querySelector('.sets-item__line')?.textContent.trim() ?? ''})`).join(', ')}`), W)
  const named = await p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-list^="investors."] .sets-sub, ${W} [data-sets-single^="investors."] .sets-sub`)].map((head) => head.textContent.trim()), W)
  const lines = await p.evaluate((W) => ['intro', 'first'].map((id) => [...document.querySelectorAll(`${W} [data-sets-list="investors.${id}"] [data-sets-item] .sets-item__line`)].map((line) => line.textContent.trim()).join()), W)
  const ofEveryone = same(lines, ['Everyone', 'Everyone'])
  check('its pane has them in the order they are asked: the first page, the first question, the two lists of questions, the last question and the last page; the first page and the first question each have one, for Everyone, which its row says', same(named, ['First page', 'First question', 'Questions: not invested before', 'Questions: invested before', 'Last question', 'Last page']) && ofEveryone && invLists[1] === 'First question: Have you invested with Shrug previously? (Everyone)', JSON.stringify({ named, invLists }))
  const singles = await p.evaluate((W) => ['last', 'done'].map((id) => { const box = document.querySelector(`${W} [data-sets-single="investors.${id}"]`); return { fields: [...(box?.querySelectorAll('[data-sets-field]') ?? [])].map((el) => `${el.dataset.setsField}=${el.value ?? ''}`), rows: box?.querySelectorAll('[data-sets-item], [data-sets-add]').length ?? -1, list: !!document.querySelector(`${W} [data-sets-list="investors.${id}"]`) } }), W)
  check('the last question and the last page are one each: a box of its fields (the question and its line; the title, the words and the button), with no rows, no Add and nobody to choose', same(singles[0].fields, ['title=Where can we reach you?', 'says=We’ll write back to this address.']) && same(singles[1].fields, ['title=Thank you, we’ll be in touch.', 'says=Head to Updates to learn more about Shrug.', 'go=Open Updates']) && singles.every((one) => one.rows === 0 && !one.list), JSON.stringify(singles))
  const invNotes = await p.evaluate((W) => ['intro', 'first'].map((id) => document.querySelector(`${W} [data-sets-list="investors.${id}"] .sets-note`)?.textContent.trim() ?? ''), W)
  check('the first page has no words under it, and the first question’s end at who each answer is for (Dom, 8 Dec)', invNotes[0] === '' && /for someone who has not\.$/.test(invNotes[1]), JSON.stringify(invNotes))
  await p.locator(`${FIRST} [data-sets-add]`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing]`, { timeout: 5000 }); await p.waitForTimeout(300)
  const begun = await p.evaluate((ITEM) => Object.fromEntries([...document.querySelectorAll(`${ITEM} [data-sets-field]`)].map((el) => [el.dataset.setsField, el.value ?? el.textContent])), ITEM)
  check('Add first question opens a new one, for Everyone, its two answers Yes and No to begin with', begun.who === 'everyone' && begun.yes === 'Yes' && begun.no === 'No' && begun.title === '', JSON.stringify(begun))
  await p.locator(`${ITEM} select[data-sets-field="who"]`).selectOption('member'); await p.waitForTimeout(300)
  await type(p, 'title', 'A check’s first question for the logged in')
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(FIRST, { timeout: 5000 })
  await p.waitForTimeout(600)
  const inWin = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="investors"]'); return w?.querySelector('.inv-page h1')?.textContent ?? null })
  await p.locator('.wf[data-app="investors"] .inv-go').evaluate((button) => button.click()); await p.waitForTimeout(700)
  const firstAsked = await p.evaluate(() => document.querySelector('.wf[data-app="investors"] .inv-page h1')?.textContent ?? null)
  const firstRows = await p.evaluate((FIRST) => [...document.querySelectorAll(`${FIRST} [data-sets-item]`)].map((row) => row.querySelector('.sets-item__line')?.textContent.trim()), FIRST)
  check('one added for Logged in says so under it, and is at once what the team member at the window, who is logged in, is asked first', same(firstRows, ['Everyone', 'Logged in']) && inWin === 'Accredited Investors Only' && firstAsked === 'A check’s first question for the logged in', JSON.stringify({ firstRows, inWin, firstAsked }))
  check('…and the investors’ pane passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  check('Accredited Investors Only’s lists: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ---- Mail (Dom, 8 Dec): its password can be turned off ("Mail has a password. Add an option to remove it."); an
  // exchange's emails are a list of their own, a row each, Email 1, 2, 3 ("Break this out into individual emails …
  // Email 1, 2, 3 etc. Simplify."), headed Email Contents ("Change "Emails" to "Email Contents""); and an empty field
  // shows, in grey, what goes there, in the words of the template's "Intro: [Founder] and [Investor]". Two of
  // the exchanges are gone through: letter71, the newest, of Niv's Emails; and letter9, of Hall of Fame, four emails long
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await logIn(p, TEAM)
  await fromSheet(p)
  await pane(p, 'mail')
  const MAILW = WIN('mail')
  const XS = `${W} [data-sets-list="mail.exchanges"]`
  const EMAILS = `${ITEM} [data-sets-list="mail.emails"]`
  const formOf = (p) => p.evaluate((ITEM) => ({ h: document.querySelector(`${ITEM} h2`)?.textContent.trim(), fields: [...document.querySelectorAll(`${ITEM} [data-sets-field]`)].filter((el) => !el.closest('[data-sets-list]')).map((el) => el.dataset.setsField), values: Object.fromEntries([...document.querySelectorAll(`${ITEM} [data-sets-field]`)].filter((el) => !el.closest('[data-sets-list]')).map((el) => [el.dataset.setsField, el.getAttribute('role') === 'switch' ? el.getAttribute('aria-checked') : (el.value ?? el.textContent)])), holders: Object.fromEntries([...document.querySelectorAll(`${ITEM} [data-sets-field][placeholder]`)].map((el) => [el.dataset.setsField, el.placeholder])), contents: document.querySelector(`${ITEM} [data-sets-list="mail.emails"] .sets-sub`)?.textContent.trim() ?? null }), ITEM)
  const emailRows = (p) => p.evaluate((EMAILS) => [...document.querySelectorAll(`${EMAILS} [data-sets-item]`)].map((row) => `${row.querySelector('.sets-item__title').textContent.trim()} / ${row.querySelector('.sets-item__line')?.textContent.trim() ?? ''}`), EMAILS)
  const single = await p.evaluate((W) => { const box = document.querySelector(`${W} [data-sets-single="mail.options"]`); const sw = box?.querySelector('[data-sets-field="asks"]'); return box ? { head: box.querySelector('.sets-sub').textContent.trim(), name: sw.closest('.sets-row').querySelector('.sets-row__name').firstChild.textContent.trim(), hint: box.querySelector('.sets-field__under')?.textContent.trim(), on: sw.getAttribute('aria-checked'), rows: box.querySelectorAll('[data-sets-item]').length } : null }, W)
  check('Mail’s pane has a box of its own, Password, with one switch, Ask for a password, on as built, and no row to open, add or hide', single?.head === 'Password' && single.name === 'Ask for a password' && single.hint === 'Off, Mail opens without one.' && single.on === 'true' && single.rows === 0, JSON.stringify(single))
  const xRows = await p.evaluate((XS) => [...document.querySelectorAll(`${XS} > .sets-box > [data-sets-item]`)].map((row) => `${row.querySelector('.sets-item__title').textContent.trim()} / ${row.querySelector('.sets-item__line')?.textContent.trim() ?? ''}`), XS)
  const xEmails = xRows.reduce((sum, row) => sum + Number(/ \/ (\d+) emails?$/.exec(row)?.[1]), 0)
  check('…and its exchanges, forty-six, each saying how many emails it holds, sixty-three in all', xRows.length === 46 && xRows[0] === 'Bringing Anduril to a wider audience · Excerpt / 1 email' && xRows.includes('Snapchat offer · Excerpt / 4 emails') && xEmails === 63, JSON.stringify([xRows.length, xEmails, ...xRows.slice(0, 2)]))
  const openX = async (id) => { await p.locator(`${XS} [data-sets-item="${id}"] .sets-item__open`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing="${id}"]`, { timeout: 5000 }); await p.waitForTimeout(300) }
  await openX('letter71')
  let mform = await formOf(p)
  check('an exchange’s pane reads simply: Subject, From, First line, Under, Date, Tag, Led to, What happened, the lock, Who was in it; where it was made public is for Hall of Fame, and is not there', same(mform.fields, ['subject', 'from', 'first', 'shelf', 'date', 'topic', 'led', 'ledTo', 'locked', 'people', 'shown']) && mform.h === 'Bringing Anduril to a wider audience · Excerpt' && mform.values.topic === 'Investing', JSON.stringify(mform))
  // (what it led to is said of none of the real ones: said of this one for a moment, and taken out again)
  await type(p, 'ledTo', 'They met.')
  await p.locator(`${ITEM} select[data-sets-field="shelf"]`).selectOption('fame'); await p.waitForTimeout(400)
  mform = await formOf(p)
  check('…filed under Hall of Fame, it asks where it was made public; what it led to stays while it still holds words, so nothing is lost out of sight', same(mform.fields, ['subject', 'from', 'first', 'shelf', 'date', 'topic', 'ledTo', 'source', 'sourceLink', 'locked', 'people', 'shown']), JSON.stringify(mform.fields))
  await p.locator(`${ITEM} select[data-sets-field="shelf"]`).selectOption('niv'); await p.waitForTimeout(400)
  await type(p, 'ledTo', '')
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(XS, { timeout: 5000 }); await p.waitForTimeout(300)
  await openX('letter9')
  mform = await formOf(p)
  check('…then an exchange’s Email Contents: Email 1 to Email 4, oldest first, each with who it is from under it', mform.contents === 'Email Contents' && same(await emailRows(p), ['Email 1 / Mark Zuckerberg', 'Email 2 / David Ebersman', 'Email 3 / Chris Cox', 'Email 4 / Mark Zuckerberg']), JSON.stringify({ contents: mform.contents, rows: await emailRows(p) }))
  await p.locator(`${EMAILS} [data-sets-item="letter9.3"] .sets-item__open`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing="letter9.3"]`, { timeout: 5000 }); await p.waitForTimeout(300)
  mform = await formOf(p)
  check('an email opens as a pane of its own, called by its place: From, To, Sent, and the email itself, its paragraphs a blank line apart', mform.h === 'Email 3' && same(mform.fields, ['exchange', 'from', 'to', 'at', 'body', 'shown']) && mform.values.from === 'Chris Cox' && mform.values.to === 'Mark Zuckerberg' && mform.values.at === '8:22 AM' && /^I would definitely try to do this at \$6b\.[^\n]+\n\nOn cash: [^\n]+\n\nOn internal equity: [^\n]+$/.test(mform.values.body) && mform.values.exchange === 'letter9', JSON.stringify(mform))
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing="letter9"]`, { timeout: 5000 }); await p.waitForTimeout(300)
  // A new email: Add email, at the foot, Email 5, its empty fields showing what goes there
  await p.locator(`${EMAILS} [data-sets-add]`).click(); await p.waitForTimeout(500)
  mform = await formOf(p)
  const BODY = '[The email, as written. Addresses and personal details are removed.]\n\n[Second paragraph.]'
  check('Add email opens a new one, Email 5, empty, each field showing in grey what goes there, in the words of the template’s first exchange', mform.h === 'Email 5' && mform.values.from === '' && mform.values.body === '' && mform.holders.from === 'Niv' && mform.holders.to === '[Founder], [Founder 01]' && mform.holders.at === '2026-11-18 09:14' && mform.holders.body === BODY && mform.values.exchange === 'letter9', JSON.stringify(mform))
  // (the grey words of an email, and of who was in an exchange, are lines: real line breaks, which Safari draws as lines too)
  check('…the grey words of the email itself are its two paragraphs, a blank line apart', /\n\n/.test(mform.holders.body), JSON.stringify(mform.holders.body))
  const bodyLines = await p.evaluate((ITEM) => getComputedStyle(document.querySelector(`${ITEM} textarea[data-sets-field="body"]`)).whiteSpace, ITEM)
  check('…and they are drawn as lines, not run together (base.css unsets a textarea’s own way)', bodyLines === 'pre-wrap', bodyLines)
  await type(p, 'from', 'Sam')
  await type(p, 'body', 'A new email.\n\nIts second paragraph.')
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing="letter9"]`, { timeout: 5000 }); await p.waitForTimeout(300)
  check('…it is the fifth row, Email 5, from Sam', same(await emailRows(p), ['Email 1 / Mark Zuckerberg', 'Email 2 / David Ebersman', 'Email 3 / Chris Cox', 'Email 4 / Mark Zuckerberg', 'Email 5 / Sam']), JSON.stringify(await emailRows(p)))
  // In Mail, at once
  await p.locator(`${ITEM} .sets-btn`, { hasText: 'Open Mail' }).click()
  await A.unlockMail(p)
  await p.waitForSelector(`${MAILW} #mail-letter9`, { timeout: 10000 })
  await p.locator(`${MAILW} #mail-letter9`).click(); await p.waitForTimeout(800)
  const inMail = () => p.evaluate((M) => [...document.querySelectorAll(`${M} .ml-msgs .ml-msg`)].map((one) => one.textContent.replace(/\s+/g, ' ').trim()), MAILW)
  let mthread = await inMail()
  check('the new email is in Mail at once, the last of the conversation’s five', mthread.length === 5 && /^Sam/.test(mthread[4]) && /A new email\./.test(mthread[4]), JSON.stringify(mthread.map((one) => one.slice(0, 40))))
  // (Mail closed again, so that Settings is in front)
  await p.locator(`${MAILW} .wf__light[data-kind="close"]`).click(); await p.waitForTimeout(700)
  await p.locator(`${EMAILS} [data-sets-item="letter9.4"] [data-sets-down]`).click(); await p.waitForTimeout(600)
  check('its arrows move an email: the rows are numbered again by their place', same(await emailRows(p), ['Email 1 / Mark Zuckerberg', 'Email 2 / David Ebersman', 'Email 3 / Chris Cox', 'Email 4 / Sam', 'Email 5 / Mark Zuckerberg']), JSON.stringify(await emailRows(p)))
  await p.locator(`${EMAILS} [data-sets-item="letter9.1"] [data-sets-x]`).click(); await p.waitForTimeout(300)
  const askedX = await asking(p)
  await p.locator(`${ASK} [data-sets-ask-yes]`).click(); await p.waitForTimeout(500)
  check('its x deletes an email, asked first by its place; the rest are numbered again', askedX?.title === 'Delete “Email 1”?' && same(await emailRows(p), ['Email 1 / David Ebersman', 'Email 2 / Chris Cox', 'Email 3 / Sam', 'Email 4 / Mark Zuckerberg']), JSON.stringify({ askedX, rows: await emailRows(p) }))
  // The password, off
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(XS, { timeout: 5000 }); await p.waitForTimeout(300)
  await p.locator(`${W} [data-sets-single="mail.options"] [data-sets-field="asks"]`).click(); await p.waitForTimeout(400)
  check('the Password switch, turned off, is a change waiting to be saved', (await p.locator(`${W} [data-sets-single="mail.options"] [data-sets-field="asks"]`).getAttribute('aria-checked')) === 'false' && /changes? not saved/.test((await unsavedBar(p)) ?? ''), String(await unsavedBar(p)))
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(900)
  const keptMail = await kept(p)
  check('Save keeps both lists and the switch: each email its own thing, filed under its exchange', keptMail?.saved?.['mail.options']?.[0]?.asks === false && keptMail.saved['mail.emails'].filter((one) => one.exchange === 'letter9').map((one) => one.from).join() === 'David Ebersman,Chris Cox,Sam,Mark Zuckerberg' && !('mail.exchanges' in keptMail.saved), JSON.stringify(keptMail?.saved?.['mail.options']))
  await pane(p, 'history'); await p.waitForTimeout(300)
  const mailPast = await saves(p)
  check('History says what changed in words: an email by its place and who it is from, and the password', mailPast.some((line) => /^Mail Email Contents: .*Added “Email 3” \(Sam\)/.test(line) && /Removed “Email 1” \(Mark Zuckerberg\)/.test(line)) && mailPast.some((line) => /^Mail Password: Changed “Password”/.test(line)), JSON.stringify(mailPast))
  check('Mail’s lists: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()
  // What was saved is what a visitor has: Mail opens with no password, on the inbox
  t = await A.open(browser, { device: 'desktop', base: BASE, goto: false, mailLocked: ['letter9'] })
  await t.ctx.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value) }, [KEPT, JSON.stringify(keptMail)])
  p = t.page
  await p.goto(`${BASE}?still&empty&open=mail`, { waitUntil: 'load', timeout: 90000 })
  await p.waitForSelector(`${MAILW}[data-open] :is(.ml-gate, .ml)`, { timeout: 15000 }); await p.waitForTimeout(600)
  const door = await p.evaluate((M) => ({ gate: !!document.querySelector(`${M} .ml-gate`), rows: document.querySelectorAll(`${M} .ml-row`).length }), MAILW)
  check('a visitor, with the password turned off: Mail opens straight on its inbox, with no door', !door.gate && door.rows === 46, JSON.stringify(door))
  // (that exchange is handed to this page as locked, for whoever is logged in: logged in, it is read)
  check('…where that exchange, saved emails and all, is still the one with a lock', (await p.evaluate((M) => [...document.querySelectorAll(`${M} .ml-row.locked`)].map((row) => row.id).join(), MAILW)) === 'mail-letter9')
  await logIn(p, TEAM)
  await p.locator(`${MAILW} #mail-letter9`).click(); await p.waitForTimeout(800)
  mthread = await inMail()
  check('…and, logged in (it is locked), the conversation is its saved emails, in their order', mthread.length === 4 && /^Sam/.test(mthread[2]) && /A new email\./.test(mthread[2]), JSON.stringify(mthread.map((one) => one.slice(0, 40))))
  check('a visitor’s Mail: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
