// Settings: the store's products (Dom, 7 Dec: "WS — Obviously we need chair colours, variations, descriptions,
// pricing, images, variations, etc. This should update the Airtable and visa-versa — the two should be linked.
// Same with Own and Read and VIP."). The pane is src/apps/settings-products.tsx; what it reads and saves through,
// src/os/products.ts; what can be edited, store/shared/products.ts.
//
// Held here, in the demo: WS, Own, Read and .VIP each list their products in their pane, in the rows an app's
// lists have, and say that products are kept in Airtable; a product opens to a form of its fields, and a change
// is saved at once with the form's own Save, not with the window's; a price is an Owner's to change, and not an
// Editor's; a product is hidden and shown, never deleted, and asked about first; a new one is made of its
// store's kind, hidden; a picture is added from the computer; and what is saved is kept, read again after a
// reload. (This is the demo: what is saved is kept in this browser. On the real site it is Airtable's, through
// the server: store/tests/products.mjs holds the server.)
//   node settings-products.cjs http://127.0.0.1:4350/
const A = require('./lib.cjs')
const path = require('path')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = '.wf[data-app="admin"]'
const BOX = (app) => `${W} [data-sets-products="${app}"]`
const FORM = `${W} [data-sets-pane="product"]`
const ASK = `${W} [data-sets-ask]`
/** Where the demo keeps what was saved of the products (store/src/product-edits.ts). */
const KEPT = 'shrugdemo.products.v1'
const TEAM = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }
const EDITOR = { email: 'team.editor@example.com', name: 'Eddie Editor', phone: '4155550165' }
const CHAIR = 'chair-matte-black'
/** A picture, as small as one can be: one pixel. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const AXE = (() => {
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()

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
  const pane = async (p, id) => { await p.locator(`${W} [data-sets-go="${id}"]`).click(); await p.waitForSelector(`${BOX(id)} .sets-box`, { timeout: 15000 }); await p.waitForTimeout(300) }
  /** An app's products as its pane lists them: each row's id, its title, the line under it, and whether it says Hidden. */
  const rows = (p, app) => p.evaluate((BOX) => [...document.querySelectorAll(`${BOX} [data-sets-product]`)].map((row) => ({ id: row.dataset.setsProduct, title: row.querySelector('.sets-item__title').textContent.trim(), line: row.querySelector('.sets-item__line').textContent.trim(), hidden: row.dataset.hidden !== undefined, sameRow: row.classList.contains('sets-row') && row.classList.contains('sets-item') })), BOX(app))
  const open = async (p, app, id) => { await p.locator(`${BOX(app)} [data-sets-product="${id}"] .sets-item__open`).click(); await p.waitForSelector(`${FORM}[data-sets-editing="${id}"]`, { timeout: 5000 }); await p.waitForTimeout(250) }
  const field = (p, id) => p.locator(`${FORM} [data-sets-product-field="${id}"]`)
  const said = (p) => p.evaluate((FORM) => document.querySelector(`${FORM} .sets-prod__said`)?.textContent.trim() ?? null, FORM)
  const save = async (p) => { await p.locator(`${FORM} [data-sets-product-save]`).click(); await p.waitForTimeout(700) }
  const back = async (p, app) => { await p.locator(`${FORM} .sets-back`).click(); await p.waitForSelector(`${BOX(app)} .sets-box`, { timeout: 5000 }); await p.waitForTimeout(250) }
  const axe = async (p) => {
    await p.addScriptTag({ path: AXE }).catch(() => {})
    return p.evaluate(async (W) => { const r = await window.axe.run(document.querySelector(W), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((node) => node.target.join(' ')).join(' ; ')}`) }, W)
  }
  const posted = (p) => {
    const seen = []
    p.on('request', (r) => (r.method() !== 'GET' || /\/api\//.test(new URL(r.url()).pathname)) && seen.push(`${r.method()} ${r.url().slice(0, 90)}`))
    return seen
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

  // ---- An Owner of the team: each store's pane lists its products
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  const sent = posted(p)
  await logIn(p, TEAM)
  await fromSheet(p)
  await pane(p, 'workspace')
  let chairs = await rows(p, 'workspace')
  check('WS’s pane lists its chairs, every color, in the rows an app’s lists have', chairs.length === 24 && chairs.every((row) => row.sameRow && /^Workspace, /.test(row.title)) && chairs[0].id === CHAIR && chairs[0].title === 'Workspace, Matte Leather', JSON.stringify(chairs.slice(0, 2)))
  check('…each with its price under its name', chairs[0].line.startsWith('$1,000') && chairs.every((row) => /^\$/.test(row.line)), JSON.stringify(chairs.slice(0, 3).map((row) => row.line)))
  const notes = await p.evaluate((W) => ({ kept: document.querySelector(`${W} [data-sets-kept-there]`)?.textContent.trim() ?? '', nothing: !!document.querySelector(`${W} [data-sets-nothing]`), unsaved: !!document.querySelector(`${W} [data-sets-unsaved]`) }), W)
  check('…and says that products are kept in Airtable, both ways, that the order is the one WS shows its colours in and how it is changed, and that hidden ones stay there; the note that WS kept its own order is gone', /^Products are kept in Airtable\. A change here is saved there, and a change there shows here\. Drag a row, or use its arrows, to change the order WS shows its colours in: Priority are the colours it opens on, and Secondary the more\. Drag a colour into the other group, or tick it and Move to, to move it there: it is saved as you do\. A row’s x hides its product: hidden products stay in Airtable\./.test(notes.kept) && !notes.nothing && !/its own order/.test(notes.kept), JSON.stringify(notes))
  // (Dom, 8 Dec: "Break out products into Priority 8 and Secondary 16")
  const groupsOf = (p, app) => p.evaluate((BOX) => [...document.querySelectorAll(`${BOX} [data-sets-group]`)].map((box) => ({ key: box.dataset.setsGroup, head: `${box.querySelector('.sets-sub').textContent.trim()} ${box.querySelector('[data-sets-count]').textContent.trim()}`, ids: [...box.querySelectorAll('[data-sets-product]')].map((row) => row.dataset.setsProduct) })), BOX(app))
  let groups = await groupsOf(p, 'workspace')
  check('WS’s chairs are in two groups, each headed with its name and how many it has: Priority 8, the colours the studio opens on, and Secondary 16', same(groups.map((g) => g.head), ['Priority 8', 'Secondary 16']) && groups[0].ids[0] === CHAIR && groups[0].ids[7] === 'chair-mantis-green' && groups[1].ids[0] === 'chair-neutron-star', JSON.stringify(groups.map((g) => [g.head, g.ids.slice(0, 2)])))
  check('WS’s pane passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  await pane(p, 'store')
  const art = await rows(p, 'store')
  await pane(p, 'books')
  const books = await rows(p, 'books')
  // (Dom, 8 Dec: "Changes to products/product prices should be made in the apps they are sold in": .VIP's pane has
  // none of them, and settings-domains.cjs holds what it has instead)
  await p.locator(`${W} [data-sets-go="myvip"]`).click(); await p.waitForSelector(`${W} [data-sets-pane="myvip"]`, { timeout: 15000 }); await p.waitForTimeout(400)
  const vip = await p.locator(`${W} [data-sets-product]`).count()
  check('Own lists its art and Read its books, each where it is sold; .VIP’s pane lists no product', art.length > 20 && books.length > 20 && vip === 0, JSON.stringify([art.length, books.length, vip]))
  // (Dom, 8 Dec: "Read should split categories into Shrug's and Third Party")
  await pane(p, 'books')
  const shelves = await groupsOf(p, 'books')
  const linked = await p.evaluate((BOX) => [...document.querySelectorAll(`${BOX} [data-sets-group="shrugs"] [data-sets-product]`)].length, BOX('books'))
  check('Read’s books are in two boxes, Shrug’s and Third Party, each headed with how many it has, and every book is in one of them', shelves.length === 2 && /^Shrug’s \d+$/.test(shelves[0].head) && /^Third Party \d+$/.test(shelves[1].head) && shelves[0].ids.length > 0 && shelves[1].ids.length > 0 && shelves[0].ids.length + shelves[1].ids.length === books.length && linked === shelves[0].ids.length, JSON.stringify(shelves.map((g) => [g.head, g.ids.slice(0, 2)])))
  await p.locator(`${BOX('books')} [data-sets-group="third"] [data-sets-new-product]`).click(); await p.waitForSelector(`${FORM}[data-sets-editing="new"]`, { timeout: 5000 }); await p.waitForTimeout(300)
  const asksLink = await p.evaluate((FORM) => { const link = document.querySelector(`${FORM} [data-sets-product-field="link"]`); return { focused: document.activeElement === link, required: link?.getAttribute('aria-required'), under: link?.closest('.sets-field')?.querySelector('.sets-field__under')?.textContent.trim() } }, FORM)
  await field(p, 'name').fill('A Book of Somebody Else’s')
  const lockedWithout = await p.locator(`${FORM} [data-sets-product-save]`).isDisabled()
  await field(p, 'link').fill('https://example.com/a-book')
  check('a new book made from Third Party asks for its Link first: it is focused, said to be needed, and the book is not saved without one', asksLink.focused && asksLink.required === 'true' && /bought elsewhere/.test(asksLink.under ?? '') && lockedWithout && !(await p.locator(`${FORM} [data-sets-product-save]`).isDisabled()), JSON.stringify({ ...asksLink, lockedWithout }))
  await save(p)
  await back(p, 'books')
  const shelvedNow = await groupsOf(p, 'books')
  check('…and saved, it is in Third Party, at its foot', shelvedNow[1].ids.length === shelves[1].ids.length + 1 && shelvedNow[0].ids.length === shelves[0].ids.length && (await rows(p, 'books')).at(-1).title === 'A Book of Somebody Else’s', JSON.stringify(shelvedNow.map((g) => g.head)))

  // ---- A chair's form, and a change saved at once
  await pane(p, 'workspace')
  await open(p, 'workspace', CHAIR)
  const form = { name: await field(p, 'name').inputValue(), status: await field(p, 'status').inputValue(), price: await field(p, 'vipPrice').inputValue(), msrp: await field(p, 'msrp').inputValue(), quantity: await field(p, 'left').count(), colour: await field(p, 'colour').count(), finish: await field(p, 'finish').count(), add: await p.locator(`${FORM} [data-sets-picture-add]`).count() }
  check('a chair opens to its fields: its name, its status as a choice, its quantity, its prices, its colour and finish, and its images', form.name === 'Workspace, Matte Leather' && form.status === 'Available' && form.price === '1000' && form.msrp === '1200' && form.quantity === 1 && form.colour === 1 && form.finish === 1 && form.add === 1, JSON.stringify(form))
  // (Dom, 8 Dec: "Remove variations", "Remove "Ships in"… Remove details. Remove Edition. Add Quantity", and of Own and Read "Remove mentions of Points for now")
  const gone = await p.evaluate((FORM) => ({ fields: ['points', 'options', 'shipsIn', 'shipsOn', 'material', 'size', 'editionOf', 'limited', 'collection'].filter((key) => document.querySelector(`${FORM} [data-sets-product-field="${key}"]`)), boxes: [...document.querySelectorAll(`${FORM} .sets-prod__sub`)].map((h) => h.textContent.trim()), points: /points/i.test([...document.querySelectorAll(`${FORM} .sets-field__name, ${FORM} .sets-row__name, ${FORM} .sets-note, ${FORM} .sets-lede`)].map((el) => el.textContent).join(' ')), floor: [...document.querySelectorAll(`${FORM} .sets-field`)].find((el) => el.querySelector('[data-sets-product-field="floor"]'))?.querySelector('.sets-field__under')?.textContent.trim(), quantity: [...document.querySelectorAll(`${FORM} .sets-field`)].find((el) => el.querySelector('[data-sets-product-field="left"]'))?.textContent.trim(), statuses: [...document.querySelectorAll(`${FORM} [data-sets-product-field="status"] option`)].map((o) => `${o.value}=${o.textContent.trim()}`) }), FORM)
  check('…and none of Points, variations, Ships in, the details or the edition: the boxes are Price, Colour and Images (Pictures, until 8 Dec); Floor says it is “after using points”, and nothing else says points', gone.fields.length === 0 && same(gone.boxes, ['Price', 'Colour', 'Images']) && !gone.points && gone.floor === 'The least that is paid in dollars after using points.', JSON.stringify(gone))
  check('Quantity is in stock, empty for no limit; and a chair stands Available or On Demand', /^Quantity/.test(gone.quantity ?? '') && /How many are in stock\. Empty: no limit\./.test(gone.quantity ?? '') && same(gone.statuses, ['Available=Available', 'On Demand=On Demand - Ships in 2-3 weeks']), JSON.stringify(gone))
  check('…and says where it is kept', /Products are kept in Airtable/.test(await p.locator(`${FORM} .sets-lede`).textContent()))
  check('the form passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  await field(p, 'description').fill('A solid black, with a leather seat. Changed in Settings.')
  await field(p, 'vipPrice').fill('990')
  await field(p, 'left').fill('3')
  await field(p, 'colour').fill('#141414')
  await p.waitForTimeout(300)
  check('what is changed and not saved is said beside its Save, and the window’s own Unsaved bar is not used', /^4 changes not saved$/.test((await said(p)) ?? '') && (await p.locator(`${W} [data-sets-unsaved]`).count()) === 0, String(await said(p)))
  await field(p, 'colour').fill('black'); await p.waitForTimeout(250)
  check('a colour that is not one is said to be wrong under it, and cannot be saved', /six figures after #/.test(await p.locator(`${FORM} .sets-field__under[data-problem]`).first().textContent()) && (await p.locator(`${FORM} [data-sets-product-save]`).isDisabled()))
  await field(p, 'colour').fill('')
  await save(p)
  let stored = await kept(p)
  const edit = stored?.changed?.[CHAIR]?.fields
  check('Save saves it at once, and says so', (await said(p)) === 'Saved' && edit?.description === 'A solid black, with a leather seat. Changed in Settings.' && edit.vipPrice === 990 && edit.left === 3, JSON.stringify(edit))
  // (once: the note at the foot of every pane. The form had the same words again above it: the pass of 24 Dec)
  const demoSays = ((await p.locator(W).textContent()).match(/This is the demo: what you save is kept in this browser/g) || []).length
  check('…and nothing was sent anywhere: the demo keeps it in this browser, and says so, once', sent.length === 0 && demoSays === 1, `${sent.join(' | ')} said ${demoSays}`)
  await back(p, 'workspace')
  chairs = await rows(p, 'workspace')
  check('the list says the new price, how it stands and how many are in stock', chairs[0].line === '$990 · Available · 3 in stock', chairs[0].line)

  // ---- Hidden, not deleted
  await open(p, 'workspace', CHAIR)
  await p.locator(`${FORM} [data-sets-product-hide="hide"]`).click(); await p.waitForSelector(ASK, { timeout: 5000 }); await p.waitForTimeout(250)
  const asked = await p.evaluate((ASK) => ({ title: document.querySelector(`${ASK} .sets-ask__title`).textContent.trim(), words: document.querySelector(`${ASK} .sets-ask__words`).textContent.trim() }), ASK)
  check('Hide… asks first, and says a hidden product stays in Airtable', asked.title === 'Hide “Workspace, Matte Leather”?' && /Hidden products stay in Airtable/.test(asked.words), JSON.stringify(asked))
  await p.locator(`${ASK} [data-sets-ask-yes]`).click(); await p.waitForTimeout(700)
  stored = await kept(p)
  check('…and it is hidden: Status is Hidden, and it is kept', stored.changed[CHAIR].fields.status === 'Hidden' && (await field(p, 'status').inputValue()) === 'Hidden' && /Hidden/.test((await said(p)) ?? ''), JSON.stringify(stored.changed[CHAIR].fields.status))
  await back(p, 'workspace')
  chairs = await rows(p, 'workspace')
  check('…the list still has it, saying Hidden', chairs.length === 24 && chairs[0].hidden && chairs[0].id === CHAIR)
  await open(p, 'workspace', CHAIR)
  await p.locator(`${FORM} [data-sets-product-hide="show"]`).click(); await p.waitForTimeout(700)
  check('Show on the Site shows it again', (await kept(p)).changed[CHAIR].fields.status === 'Available' && (await field(p, 'status').inputValue()) === 'Available')

  // ---- Images (Dom, 8 Dec: "Rename Pictures to Images", and "show the images the site actually shows"): the
  // chair's are the site's own until the first change, which copies them into Airtable and makes the change there
  const imagesNow = () => p.evaluate((FORM) => ({ from: document.querySelector(`${FORM} [data-sets-pictures]`)?.dataset.setsPictures ?? null, shown: [...document.querySelectorAll(`${FORM} [data-sets-picture] img`)].map((img) => img.getAttribute('src')), drawn: [...document.querySelectorAll(`${FORM} [data-sets-picture] img`)].every((img) => img.complete && img.naturalWidth > 0), note: document.querySelector(`${FORM} [data-sets-pictures-note]`)?.textContent.trim() ?? '', add: document.querySelector(`${FORM} [data-sets-picture-add]`)?.textContent.trim(), toggle: [...document.querySelectorAll(`${FORM} .sets-field__name, ${FORM} .sets-row__name`)].map((el) => el.textContent.trim()).filter((t) => /Airtable/.test(t)) }), FORM)
  await p.waitForTimeout(800)
  const site = await imagesNow()
  check('a chair’s Images are the images the site shows of it, in order: the photographs kept with the site that WS shows beside it, drawn, and none of them Airtable’s yet', site.from === 'site' && site.shown.length > 1 && site.shown.every((src) => src.startsWith('/vip/store/pictures/workspace/matte-black/')) && site.drawn && /^These are the images the site shows, in order\./.test(site.note) && /3D view and the picture it is bought by/.test(site.note) && site.add === 'Add Image…' && same(site.toggle, ['Use Airtable images']), JSON.stringify({ ...site, shown: site.shown.length }))
  await p.locator(`${FORM} [data-sets-picture-file]`).setInputFiles({ name: 'front.png', mimeType: 'image/png', buffer: PNG })
  await p.waitForTimeout(1500)
  stored = await kept(p)
  let pics = stored.changed[CHAIR].pictures
  let images = await imagesNow()
  check('an image is added from the computer: first the site’s are copied into Airtable, in their order, and “Use Airtable images” turned on; then the new one, made a JPEG, after them; and it says so', images.from === 'airtable' && images.shown.length === site.shown.length + 1 && pics.length === site.shown.length + 1 && pics.slice(0, -1).every((one, n) => one.url.endsWith(site.shown[n].replace(/-s\.webp$/, '').replace(/\.jpg$/, '')) || one.small === site.shown[n]) && /^data:image\/jpeg/.test(pics.at(-1).url) && stored.changed[CHAIR].fields.usePictures === true && (await said(p)) === 'Image added. Its images are kept in Airtable now, and “Use Airtable images” is on.', JSON.stringify({ said: await said(p), n: pics.length, first: pics[0]?.url, from: images.from }))
  await p.locator(`${FORM} [data-sets-picture-x="${site.shown.length}"]`).click(); await p.waitForSelector(ASK, { timeout: 5000 }); await p.waitForTimeout(200)
  check('…an image is removed, asked first', (await p.locator(`${ASK} .sets-ask__title`).textContent()).trim() === 'Remove this image?')
  await p.locator(`${ASK} [data-sets-ask-yes]`).click(); await p.waitForTimeout(600)
  pics = (await kept(p)).changed[CHAIR].pictures
  check('…and it is gone, and the site’s are as they were', (await p.locator(`${FORM} [data-sets-picture]`).count()) === site.shown.length && pics.length === site.shown.length && pics.every((one) => one.url.startsWith('/vip/store/pictures/workspace/matte-black/')), JSON.stringify(pics.map((one) => one.name)))
  const firstTwo = pics.slice(0, 2).map((one) => one.id)
  await p.locator(`${FORM} [aria-label="Move image 1 later"]`).click(); await p.waitForTimeout(600)
  pics = (await kept(p)).changed[CHAIR].pictures
  check('…and one is moved: its arrow puts it after the next', same(pics.slice(0, 2).map((one) => one.id), [firstTwo[1], firstTwo[0]]), JSON.stringify(pics.slice(0, 2).map((one) => one.name)))
  await back(p, 'workspace')
  // (and a book's are its own, the site's until they are changed)
  await pane(p, 'books')
  await open(p, 'books', 'build-the-future')
  images = await imagesNow()
  check('a book’s Images are the site’s photographs of it too, and there is no 3D view to speak of', images.from === 'site' && images.shown.length > 1 && images.shown[0].includes('/vip/store/pictures/build-the-future-1') && !/3D/.test(images.note), JSON.stringify({ ...images, shown: images.shown.slice(0, 2) }))
  await back(p, 'books')
  await pane(p, 'workspace')

  // ---- How a chair stands (Dom, 8 Dec: "Available means now, On Demand means 2-3 weeks"): one of the sixteen more is made on demand
  await open(p, 'workspace', 'chair-smurf')
  check('one of the sixteen more colours opens On Demand', (await field(p, 'status').inputValue()) === 'On Demand', await field(p, 'status').inputValue())
  await field(p, 'status').selectOption('Available'); await p.waitForTimeout(200)
  await save(p)
  let smurf = (await kept(p)).changed['chair-smurf']?.fields
  check('…chosen Available, it is saved Available with Ships in empty, and its group is written with it, so that its row says how it stands', smurf?.status === 'Available' && smurf.shipsIn === '' && smurf.section === 'Secondary' && (await field(p, 'status').inputValue()) === 'Available', JSON.stringify(smurf && { status: smurf.status, shipsIn: smurf.shipsIn, section: smurf.section }))
  await field(p, 'status').selectOption('On Demand'); await p.waitForTimeout(200)
  await save(p)
  smurf = (await kept(p)).changed['chair-smurf']?.fields
  check('…and On Demand is Available with Ships in “2–3 weeks”', smurf?.status === 'Available' && smurf.shipsIn === '2–3 weeks' && (await field(p, 'status').inputValue()) === 'On Demand', JSON.stringify(smurf && { status: smurf.status, shipsIn: smurf.shipsIn }))
  await back(p, 'workspace')

  // ---- A colour moved from one group into the other (Dom, 8 Dec: "I should be able to move colours between
  // Priority 8 and Secondary 16"), by Move to, by its arrows and by dragging; and WS shows its colours so
  await pane(p, 'workspace')
  const WSB = BOX('workspace')
  const wsSaid = () => p.evaluate((BOX) => document.querySelector(`${BOX} [data-sets-products-said]`)?.textContent.trim() ?? null, WSB)
  const STAR = 'chair-neutron-star'
  await p.locator(`${WSB} [data-sets-product="${STAR}"] [data-sets-pick]`).click(); await p.waitForTimeout(250)
  const offered = await p.evaluate((BOX) => [...document.querySelectorAll(`${BOX} [data-sets-group="Secondary"] .sets-items__head button`)].map((b) => b.textContent.trim()), WSB)
  await p.locator(`${WSB} [data-sets-move-to="Priority"]`).click(); await p.waitForTimeout(900)
  groups = await groupsOf(p, 'workspace')
  stored = await kept(p)
  const star = stored.changed[STAR]?.fields
  check('a colour ticked in Secondary is offered Move to Priority, and moved, it is at the end of Priority: its group is saved with the order, and it stands as it did, On Demand', same(offered, ['Select All', 'Deselect', 'Move to Priority', 'Hide…']) && same(groups.map((g) => g.head), ['Priority 9', 'Secondary 15']) && groups[0].ids[8] === STAR && star?.section === 'Priority' && star.shipsIn === '2–3 weeks' && same(stored.order.filter((id) => id.startsWith('chair-')), [...groups[0].ids, ...groups[1].ids]) && (await wsSaid()) === '“Workspace, Neutron Star” is in Priority now. The new order is saved.', JSON.stringify({ offered, heads: groups.map((g) => g.head), star: star && { section: star.section, shipsIn: star.shipsIn }, said: await wsSaid() }))
  const firstMore = groups[1].ids[0]
  await p.locator(`${WSB} [data-sets-product="${firstMore}"] [data-sets-up]`).click(); await p.waitForTimeout(900)
  groups = await groupsOf(p, 'workspace')
  check('the up arrow of the first of Secondary moves it to the end of Priority', same(groups.map((g) => g.head), ['Priority 10', 'Secondary 14']) && groups[0].ids[9] === firstMore && (await kept(p)).changed[firstMore]?.fields.section === 'Priority', JSON.stringify(groups.map((g) => [g.head, g.ids.slice(-2)])))
  await p.locator(`${WSB} [data-sets-product="${firstMore}"] [data-sets-down]`).click(); await p.waitForTimeout(900)
  groups = await groupsOf(p, 'workspace')
  check('…and the down arrow of the last of Priority moves it back, to the head of Secondary', same(groups.map((g) => g.head), ['Priority 9', 'Secondary 15']) && groups[1].ids[0] === firstMore && (await kept(p)).changed[firstMore]?.fields.section === 'Secondary', JSON.stringify(groups.map((g) => [g.head, g.ids.slice(0, 2)])))
  // (WS, opened, shows Neutron Star among the colours it opens on, last of them)
  await p.click('.dock [data-dock-app="workspace"]')
  await p.waitForSelector('.wf[data-app="workspace"][data-open] .fl-slab', { timeout: 15000 }); await p.waitForTimeout(800)
  const slabs = await p.evaluate(() => [...document.querySelectorAll('.wf[data-app="workspace"] .fl-slab:not(.more)')].map((s) => s.querySelector('b')?.textContent.trim()))
  check('WS opens on the colours of Priority, in their order: Neutron Star is the ninth', slabs.length === 9 && slabs[0] === 'Matte Leather' && slabs[8] === 'Neutron Star', JSON.stringify(slabs))
  await p.locator('.wf[data-app="workspace"] .wf__light[data-kind="close"]').click(); await p.waitForTimeout(600)
  await p.locator(`${WSB} [data-sets-product="${STAR}"] .sets-prod__face`).dragTo(p.locator(`${WSB} [data-sets-product="${firstMore}"]`), { targetPosition: { x: 120, y: 4 } }); await p.waitForTimeout(900)
  groups = await groupsOf(p, 'workspace')
  check('a colour dragged from Priority into Secondary is put where it is dropped, and its group saved', same(groups.map((g) => g.head), ['Priority 8', 'Secondary 16']) && groups[1].ids[0] === STAR && groups[1].ids[1] === firstMore && (await kept(p)).changed[STAR]?.fields.section === 'Secondary', JSON.stringify(groups.map((g) => [g.head, g.ids.slice(0, 2)])))
  check('the groups pass axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))

  // ---- A new product
  await pane(p, 'store')
  const before = (await rows(p, 'store')).length
  await p.locator(`${BOX('store')} [data-sets-new-product="Art"]`).click(); await p.waitForSelector(`${FORM}[data-sets-editing="new"]`, { timeout: 5000 })
  check('New product opens an empty form, which cannot be saved without a name', (await field(p, 'name').inputValue()) === '' && (await p.locator(`${FORM} [data-sets-product-save]`).isDisabled()))
  await field(p, 'name').fill('A New Piece, Acrylic')
  await field(p, 'description').fill('Acrylic')
  await save(p)
  stored = await kept(p)
  const made = stored.made.at(-1)
  check('…and saved, it is made, of Own’s kind, hidden until it is shown', made?.kind === 'Art' && made.fields.name === 'A New Piece, Acrylic' && made.fields.status === 'Hidden' && made.fields.description === 'Acrylic' && /hidden until you show it/.test((await said(p)) ?? ''), JSON.stringify(made))
  await back(p, 'store')
  const after = await rows(p, 'store')
  check('…and is at the foot of the list, saying Hidden', after.length === before + 1 && after.at(-1).title === 'A New Piece, Acrylic' && after.at(-1).hidden, JSON.stringify(after.at(-1)))

  // ---- The pictures in a list (Dom, 9 Dec, of Read's list in Settings: "These images don't load."). Airtable
  // holds no picture of those books: the list drew Airtable's alone, and so an empty square. It draws what the
  // book's own pages show, which is the site's photograph where Airtable has none. (Each is fetched as its row
  // comes into view: the rows are brought into view, one after another, and then looked at.)
  await pane(p, 'books')
  const faces = await p.evaluate(async (BOX) => {
    const out = []
    for (const row of document.querySelectorAll(`${BOX} [data-sets-product]`)) {
      row.scrollIntoView({ block: 'center' })
      await new Promise((done) => setTimeout(done, 60))
      const img = row.querySelector('.sets-prod__face img')
      if (img && !img.complete) await new Promise((done) => { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); setTimeout(done, 5000) })
      out.push({ id: row.dataset.setsProduct, title: row.querySelector('.sets-item__title').textContent.trim(), shrugs: !!row.closest('[data-sets-group="shrugs"]'), has: !!img, drawn: !!img && img.complete && img.naturalWidth > 0, from: img?.getAttribute('src') ?? null })
    }
    return out
  }, BOX('books'))
  const bare = faces.filter((face) => !face.drawn && face.title !== 'A Book of Somebody Else’s')
  check('every book in Read’s list has its picture, drawn: Shrug’s and the others’ alike, each the photograph its own page shows', faces.length > 10 && bare.length === 0 && faces.filter((face) => face.shrugs).every((face) => face.drawn && /^\/|^https?:|^data:|^blob:/.test(face.from ?? '')), JSON.stringify({ books: faces.length, bare: bare.map((face) => face.title).slice(0, 8), first: faces[0] }))
  const newBook = faces.find((face) => face.title === 'A Book of Somebody Else’s')
  check('…and a book that has none yet has an empty square, and no broken picture', !!newBook && !newBook.has, JSON.stringify(newBook ?? null))
  await pane(p, 'store')
  const artFaces = await p.evaluate(async (BOX) => {
    const out = []
    for (const row of document.querySelectorAll(`${BOX} [data-sets-product]`)) {
      row.scrollIntoView({ block: 'center' })
      await new Promise((done) => setTimeout(done, 60))
      const img = row.querySelector('.sets-prod__face img')
      if (img && !img.complete) await new Promise((done) => { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); setTimeout(done, 5000) })
      out.push({ title: row.querySelector('.sets-item__title').textContent.trim(), drawn: !!img && img.complete && img.naturalWidth > 0 })
    }
    return out
  }, BOX('store'))
  check('Own’s pieces have theirs too', artFaces.length > 3 && artFaces.filter((face) => face.title !== 'A New Piece, Acrylic').every((face) => face.drawn), JSON.stringify(artFaces.filter((face) => !face.drawn).map((face) => face.title)))

  // ---- History (Dom, 9 Dec: "History didn't show the change I made (hiding items in 'read')"). A product is
  // Airtable's, changed as soon as it is changed here, and History listed only what Settings itself keeps. It
  // lists what was done to a product too, in a line: whose app, what, who and when.
  await pane(p, 'books')
  const aBook = (await rows(p, 'books')).find((row) => !row.hidden && row.title !== 'A Book of Somebody Else’s')
  await p.locator(`${BOX('books')} [data-sets-product="${aBook.id}"] [data-sets-x]`).click()
  await p.waitForSelector(`${ASK} [data-sets-ask-yes]`, { timeout: 5000 })
  await p.locator(`${ASK} [data-sets-ask-yes]`).click()
  await p.waitForTimeout(800)
  const bookHidden = (await rows(p, 'books')).find((row) => row.id === aBook.id)?.hidden
  await p.locator(`${W} [data-sets-go="history"]`).click()
  await p.waitForSelector(`${W} [data-sets-pane="history"]`, { timeout: 5000 })
  await p.waitForTimeout(400)
  const noted = await p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-pane="history"] .sets-row[data-sets-noted]`)].map((row) => ({ app: row.dataset.setsNoted, what: row.querySelector('.sets-change__what').textContent.replace(/\s+/g, ' ').trim(), who: row.querySelector('.sets-change__who').textContent.trim(), button: !!row.querySelector('button'), icon: !!row.querySelector('.sets-row__icon svg, .sets-row__icon img') })), W)
  const says = (app, like) => noted.some((row) => row.app === app && like.test(row.what))
  check('a book hidden in Read’s list is in History, at its head: “Read”, its name, “hidden”, who did it and when', bookHidden === true && noted[0]?.app === 'books' && noted[0].what === `Read “${aBook.title}” hidden` && /^Tess Team · \w{3} \d{1,2}, \d{1,2}:\d{2} [AP]M$/.test(noted[0].who), JSON.stringify({ bookHidden, aBook, first: noted[0] }))
  check('…and so is the rest of what was done to the products here: a book and a piece added, a chair changed, hidden and shown, its images added, removed and re-arranged, and the colours re-arranged', says('books', /^Read “A Book of Somebody Else’s” added$/) && says('store', /^Own “A New Piece, Acrylic” added$/) && says('workspace', /^WS “[^”]+” hidden$/) && says('workspace', /^WS “[^”]+” shown$/) && says('workspace', /^WS “[^”]+”: .+ changed$|^WS “[^”]+”: .+ → .+$/) && says('workspace', /^WS “[^”]+”: image added$/) && says('workspace', /^WS “[^”]+”: image removed$/) && says('workspace', /^WS “[^”]+”: images re-arranged$/) && says('workspace', /^WS Products re-arranged$/), JSON.stringify(noted.map((row) => row.what)))
  // (since 11 Dec a line can be put back from History, where it kept what it changed: one that added a product has
  // nothing to put back. history-back.cjs holds Put Back itself)
  check('…each with its app’s icon and by whom, and a Put Back on each but those that added a product', noted.length >= 8 && noted.every((row) => row.icon && /^Tess Team · /.test(row.who) && row.button === !/” added$/.test(row.what)), JSON.stringify(noted.filter((row) => !row.icon || row.button === /” added$/.test(row.what)).slice(0, 3)))
  check('…and the same thing done again and again at once is one line, not many', noted.filter((row) => row.what === 'WS Products re-arranged').length === 1, `${noted.filter((row) => row.what === 'WS Products re-arranged').length}`)
  // (and it is shown again, from its form, so that what follows finds Read as it was)
  await pane(p, 'books')
  await open(p, 'books', aBook.id)
  await p.locator(`${FORM} [data-sets-product-hide="show"]`).click()
  await p.waitForTimeout(800)
  await back(p, 'books')
  check('an Owner: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))

  // ---- Kept: read again after a reload
  await p.reload(); await p.waitForTimeout(2500)
  await fromSheet(p)
  await pane(p, 'workspace')
  await open(p, 'workspace', CHAIR)
  check('after a reload, what was saved is what the form shows', (await field(p, 'description').inputValue()) === 'A solid black, with a leather seat. Changed in Settings.' && (await field(p, 'vipPrice').inputValue()) === '990', await field(p, 'description').inputValue())
  await t.ctx.close()

  // ---- An Editor: words, not prices
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await logIn(p, EDITOR)
  await fromSheet(p)
  await pane(p, 'books')
  const book = (await rows(p, 'books'))[0]
  await open(p, 'books', book.id)
  const locked = { price: await field(p, 'vipPrice').isDisabled(), msrp: await field(p, 'msrp').isDisabled(), words: await field(p, 'description').isDisabled(), status: await field(p, 'status').isDisabled() }
  check('an Editor: a price is not theirs to change, and the form says it is an Owner’s; words and status are', locked.price && locked.msrp && !locked.words && !locked.status && /Only an Owner can change what a product costs/.test(await p.locator(FORM).textContent()), JSON.stringify(locked))
  await field(p, 'description').fill('An Editor’s words.')
  await save(p)
  check('…and a change of theirs is saved', (await said(p)) === 'Saved' && (await kept(p)).changed[book.id].fields.description === 'An Editor’s words.')

  // ---- The list's controls, as every list's in Settings has them (Dom, 7 Dec: the controls "should also be a
  // blanket improvement across each of the apps inside settings"): a tick to each row, an x that hides (a product
  // is never deleted from here), several at once, and another order, which is saved as it is made
  await back(p, 'books')
  // (on Own's, which is one list: Read's is in two, Shrug's and Third Party)
  await pane(p, 'store')
  const LISTED = BOX('store')
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const order = async () => (await rows(p, 'store')).map((row) => row.id)
  const head = () => p.evaluate((BOX) => ({ count: document.querySelector(`${BOX} [data-sets-count]`).textContent.trim(), buttons: [...document.querySelectorAll(`${BOX} .sets-items__head button`)].map((b) => b.textContent.trim()), ticked: [...document.querySelectorAll(`${BOX} [data-sets-product][data-picked]`)].map((row) => row.dataset.setsProduct) }), LISTED)
  const listSaid = () => p.evaluate((BOX) => document.querySelector(`${BOX} [data-sets-products-said]`)?.textContent.trim() ?? null, LISTED)
  const tickRow = async (id, keys) => { await p.locator(`${LISTED} [data-sets-product="${id}"] [data-sets-pick]`).click(keys ? { modifiers: keys } : undefined); await p.waitForTimeout(250) }
  const was = await order()
  const shape = await p.evaluate((BOX) => { const all = [...document.querySelectorAll(`${BOX} [data-sets-product]`)]; return { rows: all.length, picks: all.filter((row) => row.querySelector('[data-sets-pick][role="checkbox"]')).length, moves: all.filter((row) => row.querySelector('[data-sets-up]') && row.querySelector('[data-sets-down]')).length, xs: all.filter((row) => /^Hide “/.test(row.querySelector('[data-sets-x]')?.getAttribute('aria-label') ?? '')).length, off: all.filter((row) => row.dataset.hidden !== undefined).length, right: document.querySelectorAll(`${BOX} .sets-prod__more`).length } }, LISTED)
  check('every product has a tick and arrows to move it, each one that is on the site an x to hide it, and none has the arrow that pointed right', shape.rows === was.length && shape.picks === shape.rows && shape.moves === shape.rows && shape.xs === shape.rows - shape.off && shape.right === 0, JSON.stringify(shape))
  await tickRow(was[1])
  let h = await head()
  check('a tick selects its row: the list’s head counts it, and offers Select All, Deselect and Hide… where New was', eq(h.ticked, [was[1]]) && h.count === `1 of ${was.length} selected` && eq(h.buttons, ['Select All', 'Deselect', 'Hide…']), JSON.stringify(h))
  await tickRow(was[3], ['Shift'])
  h = await head()
  check('…with Shift, a second tick takes every row between', eq(h.ticked, [was[1], was[2], was[3]]) && h.count === `3 of ${was.length} selected`, JSON.stringify(h))
  check('the list with its ticks passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  await tickRow(was[3])
  await p.locator(`${LISTED} [data-sets-hide-picked]`).click(); await p.waitForSelector(ASK, { timeout: 5000 }); await p.waitForTimeout(250)
  let asks = await p.evaluate((ASK) => ({ title: document.querySelector(`${ASK} .sets-ask__title`).textContent.trim(), words: document.querySelector(`${ASK} .sets-ask__words`).textContent.trim() }), ASK)
  check('Hide…, with two ticked, asks about both by their number, and says they stay in Airtable', asks.title === 'Hide 2 products?' && /^They are taken off the site at once\. Hidden products stay in Airtable/.test(asks.words), JSON.stringify(asks))
  await p.locator(`${ASK} [data-sets-ask-yes]`).click(); await p.waitForTimeout(1200)
  let listed = await rows(p, 'store')
  let store = await kept(p)
  check('…and both are hidden, kept, and said to be; nothing is ticked any more', listed.length === was.length && listed[1].hidden && listed[2].hidden && !listed[0].hidden && !listed[3].hidden && store.changed[was[1]].fields.status === 'Hidden' && store.changed[was[2]].fields.status === 'Hidden' && (await listSaid()) === '2 hidden. They stay in Airtable.' && (await head()).ticked.length === 0, JSON.stringify({ said: await listSaid(), hidden: listed.filter((row) => row.hidden).map((row) => row.id) }))
  await tickRow(was[1]); await tickRow(was[2])
  h = await head()
  check('hidden ones ticked are offered Show, and no Hide…', eq(h.buttons, ['Select All', 'Deselect', 'Show']), JSON.stringify(h.buttons))
  await p.locator(`${LISTED} [data-sets-show-picked]`).click(); await p.waitForTimeout(1200)
  listed = await rows(p, 'store')
  check('…which shows them on the site again', listed.every((row, i) => !row.hidden || !was.slice(1, 3).includes(row.id)) && (await kept(p)).changed[was[1]].fields.status === 'Available' && (await listSaid()) === '2 shown on the site.', JSON.stringify({ said: await listSaid() }))
  await p.locator(`${LISTED} [data-sets-product="${was[0]}"] [data-sets-x]`).click(); await p.waitForSelector(ASK, { timeout: 5000 }); await p.waitForTimeout(250)
  asks = await p.evaluate((ASK) => ({ title: document.querySelector(`${ASK} .sets-ask__title`).textContent.trim(), buttons: [...document.querySelectorAll(`${ASK} button`)].map((b) => b.textContent.trim()) }), ASK)
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  check('a row’s x asks before it hides its product, by its name; Escape leaves it as it was', asks.title === `Hide “${listed[0].title}”?` && eq(asks.buttons, ['Cancel', 'Hide']) && (await p.locator(ASK).count()) === 0 && !(await rows(p, 'store'))[0].hidden, JSON.stringify(asks))
  // Another order: an arrow, one place; and a row dragged
  await p.locator(`${LISTED} [data-sets-product="${was[0]}"] [data-sets-down]`).click(); await p.waitForTimeout(900)
  let now = await order()
  store = await kept(p)
  check('a row’s down arrow moves it one place, and the order is saved as it is made', eq(now, [was[1], was[0], ...was.slice(2)]) && eq(store.order.filter((id) => was.includes(id)), now) && (await listSaid()) === 'The new order is saved.', JSON.stringify({ now: now.slice(0, 3), said: await listSaid() }))
  await p.locator(`${LISTED} [data-sets-product="${was[2]}"] .sets-prod__face`).dragTo(p.locator(`${LISTED} [data-sets-product="${was[1]}"]`), { targetPosition: { x: 120, y: 4 } }); await p.waitForTimeout(900)
  now = await order()
  check('a row dragged above another is put there', eq(now, [was[2], was[1], was[0], ...was.slice(3)]), JSON.stringify(now.slice(0, 4)))
  await tickRow(was[0]); await tickRow(was[4])
  await p.locator(`${LISTED} [data-sets-product="${was[4]}"] .sets-prod__face`).dragTo(p.locator(`${LISTED} [data-sets-product="${was[2]}"]`), { targetPosition: { x: 120, y: 4 } }); await p.waitForTimeout(900)
  now = await order()
  check('ticked rows are dragged together, in the order they were in', eq(now, [was[0], was[4], was[2], was[1], was[3], ...was.slice(5)]), JSON.stringify(now.slice(0, 6)))
  await p.keyboard.press('Escape'); await p.waitForTimeout(200)
  await p.reload(); await p.waitForTimeout(2500)
  await fromSheet(p)
  await pane(p, 'store')
  check('after a reload, the order is as it was left', eq(await order(), now), JSON.stringify((await order()).slice(0, 5)))
  check('an Editor: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
