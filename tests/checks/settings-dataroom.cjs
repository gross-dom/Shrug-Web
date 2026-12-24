// Settings → Dataroom Access: who may log in to the dataroom, and the desk each is given (Dom, 7 Dec: "a new
// section on the left called 'Dataroom Access' - where we can add new desktop experiences that are tailored to
// the user (and view the desktop as them)"). The window's part is src/apps/settings-dataroom.tsx; the list's
// words, store/shared/dataroom.ts; how it is kept, src/os/dataroom.ts.
//
// Held here, in the demo (which keeps the list in this browser; the real site keeps it in Airtable, through
// store/api/dataroom.ts): the sidebar has the section, with People and Requests (and how many are waiting);
// People lists the demo's invited people; an address added is a row, and added again opens that row rather than
// making another; a person's name, access, an app left off their desk, their folder's name and README are kept
// at once and are there after a reload; a PDF is added to their folder and taken out; Copy Invitation says so;
// Requests shows who is waiting with what they wrote, and Approve moves them to People, invited; and the desk
// looked at as someone who has apps left off it lacks those apps, until Stop Viewing, or until Settings is closed.
//   node settings-dataroom.cjs http://127.0.0.1:4390/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = '.wf[data-app="admin"]'
const SIDE = `${W} [data-sets-room]`
const PEOPLE = `${W} [data-sets-pane="people"]`
const REQUESTS = `${W} [data-sets-pane="requests"]`
const PERSON = `${W} [data-sets-pane="person"]`
const ASK = `${W} [data-sets-ask]`
const TEAM = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }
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
  }
  const go = async (p, room) => { await p.locator(`${W} [data-sets-go="${room}"]`).click(); await p.waitForTimeout(400) }
  /** People as the pane lists them: each one's name (or address), and how they stand. */
  const listed = (p) => p.evaluate((PEOPLE) => [...document.querySelectorAll(`${PEOPLE} [data-sets-person]`)].map((row) => `${row.querySelector('.sets-item__title').textContent.trim()} / ${row.querySelector('[data-sets-person-access]').textContent.trim()}`), PEOPLE)
  const openPerson = async (p, email) => { await p.locator(`${PEOPLE} [data-sets-person="${email}"] .sets-row__open`).click(); await p.waitForSelector(PERSON, { timeout: 5000 }); await p.waitForTimeout(300) }
  const add = async (p, email) => { await p.locator(`${PEOPLE} [data-sets-room-add]`).fill(email); await p.locator(`${PEOPLE} [data-sets-room-add-go]`).click(); await p.waitForTimeout(500) }
  /** A person's pane as it stands. */
  const person = (p) => p.evaluate((PERSON) => ({ id: document.querySelector(PERSON)?.dataset.setsEditing ?? null, title: document.querySelector(`${PERSON} .sets-h`)?.textContent.trim() ?? null, name: document.querySelector(`${PERSON} [data-sets-field="name"]`)?.value ?? null, email: document.querySelector(`${PERSON} [data-sets-field="email"]`)?.value ?? null, access: document.querySelector(`${PERSON} [data-sets-access-says]`)?.textContent.trim() ?? null, off: [...document.querySelectorAll(`${PERSON} [data-sets-room-app][aria-checked="false"]`)].map((el) => el.dataset.setsRoomApp), folder: document.querySelector(`${PERSON} [data-sets-field="folder"]`)?.value ?? null, unnamed: document.querySelector(`${PERSON} [data-sets-field="folder"]`)?.placeholder ?? null, readme: document.querySelector(`${PERSON} [data-sets-field="readme"]`)?.value ?? null, files: [...document.querySelectorAll(`${PERSON} [data-sets-room-file]`)].map((el) => el.dataset.setsRoomFile), said: [...document.querySelectorAll(`${PERSON} [data-sets-room-said]`)].map((el) => `${el.dataset.setsRoomSaid}: ${el.textContent.trim()}`), problems: [...document.querySelectorAll(`${PERSON} [data-problem]`)].map((el) => el.textContent.trim()) }), PERSON)
  const there = (p) => p.evaluate(() => ({ dock: [...document.querySelectorAll('.dock [data-dock-app]:not([data-guest])')].map((e) => e.dataset.dockApp), desk: [...document.querySelectorAll('[data-desk]')].map((e) => e.dataset.desk), open: [...document.querySelectorAll('.wf[data-open]')].map((e) => e.dataset.app) }))
  const has = (w, ...ids) => ids.every((id) => w.dock.includes(id) || w.desk.includes(id))
  const lacks = (w, ...ids) => ids.every((id) => !w.dock.includes(id) && !w.desk.includes(id))
  const viewingAs = (p) => p.evaluate((W) => document.querySelector(`${W} .sets-as .sets-pop__says`)?.textContent.trim() ?? null, W)

  const t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  const p = t.page
  await t.ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin }).catch(() => {})
  await p.waitForTimeout(1200)
  await logIn(p, TEAM)
  await settings(p)

  // ---- The sidebar
  await p.waitForSelector(`${SIDE} [data-sets-requests-count]`, { timeout: 8000 }).catch(() => {})
  const side = await p.evaluate((SIDE) => ({ head: document.querySelector(`${SIDE} .side-label`)?.textContent.trim() ?? null, rows: [...document.querySelectorAll(`${SIDE} [data-sets-go]`)].map((el) => el.querySelector('.side-item__name').textContent.trim()), waiting: document.querySelector(`${SIDE} [data-sets-requests-count]`)?.textContent.trim() ?? null }), SIDE)
  check('the sidebar has Dataroom Access, with People and Requests, and how many requests are waiting', side.head === 'Dataroom Access' && side.rows.join(' | ') === 'People | Requests' && side.waiting === '1', JSON.stringify(side))

  // ---- People
  await go(p, 'people')
  await p.waitForSelector(`${PEOPLE} [data-sets-person]`, { timeout: 8000 })
  const first = await listed(p)
  check('People lists the demo’s invited people, by name or by address, each with how they stand; not who is waiting', JSON.stringify(first) === JSON.stringify(['guest@example.com / Invited', 'Riley Example / Invited']), JSON.stringify(first))
  await add(p, 'bad')
  const bad = await p.evaluate((PEOPLE) => ({ said: document.querySelector(`${PEOPLE} .sets-note[data-problem]`)?.textContent.trim() ?? null, rows: document.querySelectorAll(`${PEOPLE} [data-sets-person]`).length }), PEOPLE)
  check('what is not an address is refused in the site’s own line under the field, as every other form here says it (it was the browser’s own bubble: the pass of 24 Dec), and nobody is added', bad.said === 'That doesn’t look like an email address.' && bad.rows === 2, JSON.stringify(bad))
  await add(p, 'sam@example.com')
  let now = await listed(p)
  check('an address added is a row of its own, invited', now.length === 3 && now.includes('sam@example.com / Invited') && (await p.locator(`${PEOPLE} [data-sets-room-add]`).inputValue()) === '', JSON.stringify(now))
  const samId = await p.evaluate(() => JSON.parse(localStorage.getItem('shrug:dataroom-demo.v1')).find((one) => one.email === 'sam@example.com')?.id)
  await add(p, 'Sam@Example.com')
  await p.waitForSelector(PERSON, { timeout: 5000 }).catch(() => {})
  let at = await person(p)
  check('the same address added again opens that person, and makes no second row', at.id === samId && at.email === 'sam@example.com', JSON.stringify(at))
  await p.locator(`${PERSON} .sets-back`).click(); await p.waitForSelector(PEOPLE, { timeout: 5000 })
  now = await listed(p)
  check('…and the list still has them once', now.filter((row) => row.startsWith('sam@example.com')).length === 1 && now.length === 3, JSON.stringify(now))

  // ---- A person: kept at once
  await openPerson(p, 'sam@example.com')
  at = await person(p)
  check('their pane has their address, an empty name, Invited, every app on their desk, and a folder named as one is that has no name', at.title === 'sam@example.com' && at.email === 'sam@example.com' && at.name === '' && at.access === 'Invited' && at.off.length === 0 && at.folder === '' && at.unnamed === 'Your Folder' && at.files.length === 0, JSON.stringify(at))
  await p.locator(`${PERSON} [data-sets-field="name"]`).fill('Sam Example'); await p.keyboard.press('Enter'); await p.waitForTimeout(400)
  at = await person(p)
  check('a name typed is kept on Enter: the pane is called by it', at.title === 'Sam Example' && at.name === 'Sam Example', JSON.stringify(at))
  await p.locator(`${PERSON} [data-sets-field="access"]`).click(); await p.waitForTimeout(400)
  const offNow = (await person(p)).access
  await p.locator(`${PERSON} [data-sets-field="access"]`).click(); await p.waitForTimeout(400)
  const onAgain = (await person(p)).access
  check('access switched off says Off, and on again says Invited', offNow === 'Off' && onAgain === 'Invited', JSON.stringify({ offNow, onAgain }))
  await p.locator(`${PERSON} [data-sets-room-app="investors"]`).click(); await p.waitForTimeout(400)
  await p.locator(`${PERSON} [data-sets-field="folder"]`).fill('For Sam'); await p.keyboard.press('Tab'); await p.waitForTimeout(400)
  await p.locator(`${PERSON} [data-sets-field="readme"]`).fill('Read this first.\n\nThen the PDF.'); await p.keyboard.press('Tab'); await p.waitForTimeout(400)
  at = await person(p)
  check('an app unticked is left off their desk; the folder’s name and README are kept when they are left', JSON.stringify(at.off) === '["investors"]' && at.folder === 'For Sam' && at.readme === 'Read this first.\n\nThen the PDF.' && at.problems.length === 0, JSON.stringify(at))

  // ---- Their folder's PDFs
  await p.locator(`${PERSON} [data-sets-file="room"]`).setInputFiles({ name: 'Notes for Sam.pdf', mimeType: 'application/pdf', buffer: PDF })
  await p.waitForSelector(`${PERSON} [data-sets-room-file="Notes for Sam.pdf"]`, { timeout: 8000 }).catch(() => {})
  at = await person(p)
  check('a PDF added is in their folder', JSON.stringify(at.files) === '["Notes for Sam.pdf"]', JSON.stringify(at))
  await p.locator(`${PERSON} [data-sets-file="room"]`).setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a pdf') })
  await p.waitForTimeout(500)
  at = await person(p)
  check('a file that is not a PDF is not added, and it says why', at.files.length === 1 && at.problems.includes('That is not a PDF.'), JSON.stringify(at))
  await p.locator(`${PERSON} [data-sets-room-file="Notes for Sam.pdf"] [data-sets-x]`).click()
  await p.waitForSelector(`${ASK} .sets-ask__box`, { timeout: 4000 })
  await p.locator(`${ASK} [data-sets-ask-yes]`).click(); await p.waitForTimeout(500)
  at = await person(p)
  check('its × asks first, and takes it out', at.files.length === 0, JSON.stringify(at))

  // ---- The invitation
  await p.locator(`${PERSON} [data-sets-copy-invite]`).click(); await p.waitForTimeout(400)
  at = await person(p)
  const mail = await p.locator(`${PERSON} [data-sets-invite]`).count()
  check('Copy Invitation says Copied.; the demo emails nothing, so there is no Email Invitation', at.said.includes('invite: Copied.') && mail === 0, JSON.stringify({ said: at.said, mail }))

  // ---- Kept
  await p.reload(); await p.waitForTimeout(1800)
  await settings(p)
  await go(p, 'people')
  await p.waitForSelector(`${PEOPLE} [data-sets-person]`, { timeout: 8000 })
  now = await listed(p)
  await openPerson(p, 'sam@example.com')
  at = await person(p)
  check('after a reload they are as they were left: their name, Invited, investors off their desk, their folder’s name and README', now.includes('Sam Example / Invited') && at.name === 'Sam Example' && at.access === 'Invited' && JSON.stringify(at.off) === '["investors"]' && at.folder === 'For Sam' && at.readme === 'Read this first.\n\nThen the PDF.', JSON.stringify({ now, at }))

  // ---- Requests
  await go(p, 'requests')
  await p.waitForSelector(`${REQUESTS} [data-sets-request]`, { timeout: 8000 }).catch(() => {})
  const waiting = await p.evaluate((REQUESTS) => [...document.querySelectorAll(`${REQUESTS} [data-sets-request]`)].map((row) => ({ email: row.dataset.setsRequest, title: row.querySelector('.sets-item__title').textContent.trim(), line: row.querySelector('.sets-item__line').textContent.trim(), note: row.querySelector('[data-sets-request-note]')?.textContent.trim() ?? null })), REQUESTS)
  check('Requests shows who is waiting: their name, address, when they asked and what they wrote', waiting.length === 1 && waiting[0].email === 'waiting@example.com' && waiting[0].title === 'Casey Example' && /^waiting@example\.com · Asked Dec 6, 2026$/.test(waiting[0].line) && waiting[0].note === 'An example note, written with the request.', JSON.stringify(waiting))
  await p.locator(`${REQUESTS} [data-sets-request="waiting@example.com"] [data-sets-approve]`).click()
  await p.waitForSelector(PERSON, { timeout: 5000 }).catch(() => {})
  at = await person(p)
  check('Approve invites them, and opens them to send the invitation', at.title === 'Casey Example' && at.access === 'Invited' && at.said.some((line) => /^invite: Approved\./.test(line)), JSON.stringify(at))
  await go(p, 'requests')
  const none = await p.evaluate((REQUESTS) => document.querySelector(`${REQUESTS} [data-sets-no-requests]`)?.textContent.trim() ?? null, REQUESTS)
  const count = await p.locator(`${SIDE} [data-sets-requests-count]`).count()
  await go(p, 'people')
  now = await listed(p)
  check('…then Requests says No requests., the sidebar counts none, and People has them, Invited', none === 'No requests.' && count === 0 && now.includes('Casey Example / Invited'), JSON.stringify({ none, count, now }))

  // ---- The desk as theirs
  const before = await there(p)
  await openPerson(p, 'invited@example.com')
  await p.locator(`${PERSON} [data-sets-view-as-them]`).click(); await p.waitForTimeout(600)
  let desk = await there(p)
  const says = await viewingAs(p)
  const button = await p.locator(`${PERSON} [data-sets-view-as-them]`).textContent()
  check('View Desktop as Them: the desk beside the window lacks the apps left off theirs (Investors, Mail), Settings stays open, and the window’s bar says whose desk it is', has(before, 'investors') && lacks(desk, 'investors', 'mail') && desk.open.includes('admin') && says === 'Riley Example' && button.trim() === 'Stop Viewing', JSON.stringify({ before, desk, says, button }))
  // (their folder is on the desk as it will be on theirs, and opens: os/room-folder.ts, apps/Room.tsx)
  const theirs = await p.evaluate(() => document.querySelector('[data-desk="room"]')?.textContent.trim() ?? null)
  await p.locator('[data-desk="room"]').dblclick({ timeout: 4000 }).catch(() => p.locator('[data-desk="room"]').dispatchEvent('dblclick'))
  await p.waitForTimeout(900)
  const folder = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="room"][data-open]'); return w ? [...w.querySelectorAll('.bench__item .bench__name')].map((n) => n.textContent).join(' | ') : null })
  check('and it has the folder made for them, under its name, which opens on what is in it', !before.desk.includes('room') && theirs === 'For Riley' && folder === 'README | Example Overview.pdf', JSON.stringify({ theirs, folder }))
  await p.locator(`${PERSON} [data-sets-view-as-them]`).click(); await p.waitForTimeout(600)
  desk = await there(p)
  check('Stop Viewing brings them back, and the bar says Myself', has(desk, 'investors') && (await viewingAs(p)) === 'Myself', JSON.stringify(desk))
  check('and the folder goes with it, its window too', !desk.desk.includes('room') && !desk.open.includes('room'), JSON.stringify(desk))
  await p.locator(`${PERSON} [data-sets-view-as-them]`).click(); await p.waitForTimeout(600)
  await p.locator(`${W} select[data-sets-as]`).selectOption(''); await p.waitForTimeout(500)
  desk = await there(p)
  check('choosing Myself in the bar stops it too', has(desk, 'investors') && (await viewingAs(p)) === 'Myself' && (await p.locator(`${PERSON} [data-sets-view-as-them]`).textContent()).trim() === 'View Desktop as Them', JSON.stringify(desk))
  await p.locator(`${PERSON} [data-sets-view-as-them]`).click(); await p.waitForTimeout(600)
  const viewing = await there(p)
  await p.locator(`${W} .wf__light[data-kind="close"]`).click(); await p.waitForTimeout(700)
  desk = await there(p)
  check('closing Settings brings them back', lacks(viewing, 'investors') && has(desk, 'investors') && !desk.open.includes('admin'), JSON.stringify({ viewing, desk }))

  const errors = A.realErrors(t.errors)
  check('nothing went wrong on the page', errors.length === 0, errors.join(' ; '))
  await t.ctx.close()
  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
