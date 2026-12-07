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
  check('…and says that products are kept in Airtable, both ways, and that hidden ones stay there; the old “cannot be changed here” is gone', /^Products are kept in Airtable\. A change here is saved there, and a change there shows here\. Hidden products stay in Airtable\./.test(notes.kept) && !notes.nothing, JSON.stringify(notes))
  check('WS’s pane passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  await pane(p, 'store')
  const art = await rows(p, 'store')
  await pane(p, 'books')
  const books = await rows(p, 'books')
  await pane(p, 'myvip')
  const vip = await rows(p, 'myvip')
  const newButtons = await p.locator(`${BOX('myvip')} [data-sets-new-product]`).allTextContents()
  check('Own lists its art, Read its books, and .VIP both, with a New for each kind', art.length > 20 && books.length > 20 && vip.length === art.length + books.length && same(newButtons.map((b) => b.trim()), ['New piece', 'New book']), JSON.stringify([art.length, books.length, vip.length, newButtons]))

  // ---- A chair's form, and a change saved at once
  await pane(p, 'workspace')
  await open(p, 'workspace', CHAIR)
  const form = { name: await field(p, 'name').inputValue(), status: await field(p, 'status').inputValue(), price: await field(p, 'vipPrice').inputValue(), msrp: await field(p, 'msrp').inputValue(), options: await p.locator(`${FORM} [data-sets-option-add]`).count(), colour: await field(p, 'colour').count(), finish: await field(p, 'finish').count(), add: await p.locator(`${FORM} [data-sets-picture-add]`).count() }
  check('a chair opens to its fields: its name, its status as a choice, its prices, its variations, its colour and finish, and its pictures', form.name === 'Workspace, Matte Leather' && form.status === 'Available' && form.price === '1000' && form.msrp === '1200' && form.options === 1 && form.colour === 1 && form.finish === 1 && form.add === 1, JSON.stringify(form))
  check('…and says where it is kept', /Products are kept in Airtable/.test(await p.locator(`${FORM} .sets-lede`).textContent()))
  check('the form passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  await field(p, 'description').fill('A solid black, with a leather seat. Changed in Settings.')
  await field(p, 'vipPrice').fill('990')
  await p.locator(`${FORM} [data-sets-option-add]`).click(); await p.waitForTimeout(200)
  await p.locator(`${FORM} [data-sets-option="0"]`).fill('Tall')
  await field(p, 'colour').fill('#141414')
  await p.waitForTimeout(300)
  check('what is changed and not saved is said beside its Save, and the window’s own Unsaved bar is not used', /^4 changes not saved$/.test((await said(p)) ?? '') && (await p.locator(`${W} [data-sets-unsaved]`).count()) === 0, String(await said(p)))
  await field(p, 'colour').fill('black'); await p.waitForTimeout(250)
  check('a colour that is not one is said to be wrong under it, and cannot be saved', /six figures after #/.test(await p.locator(`${FORM} .sets-field__under[data-problem]`).first().textContent()) && (await p.locator(`${FORM} [data-sets-product-save]`).isDisabled()))
  await field(p, 'colour').fill('')
  await save(p)
  let stored = await kept(p)
  const edit = stored?.changed?.[CHAIR]?.fields
  check('Save saves it at once, and says so', (await said(p)) === 'Saved' && edit?.description === 'A solid black, with a leather seat. Changed in Settings.' && edit.vipPrice === 990 && same(edit.options, ['Tall']), JSON.stringify(edit))
  check('…and nothing was sent anywhere: the demo keeps it in this browser, and says so', sent.length === 0 && /This is the demo: what you save is kept in this browser/.test(await p.locator(`${FORM}`).textContent()), sent.join(' | '))
  await back(p, 'workspace')
  chairs = await rows(p, 'workspace')
  check('the list says the new price', chairs[0].line.startsWith('$990'), chairs[0].line)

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

  // ---- A picture from the computer
  await p.locator(`${FORM} [data-sets-picture-file]`).setInputFiles({ name: 'front.png', mimeType: 'image/png', buffer: PNG })
  await p.waitForTimeout(1500)
  stored = await kept(p)
  check('a picture is added from the computer, made a JPEG, and leads: Use Airtable pictures is on', (await p.locator(`${FORM} [data-sets-picture]`).count()) === 1 && stored.changed[CHAIR].pictures.length === 1 && /^data:image\/jpeg/.test(stored.changed[CHAIR].pictures[0].url) && stored.changed[CHAIR].fields.usePictures === true && (await said(p)) === 'Picture added', JSON.stringify([await said(p), stored.changed[CHAIR].pictures.length]))
  await p.locator(`${FORM} [data-sets-picture-x="0"]`).click(); await p.waitForSelector(ASK, { timeout: 5000 }); await p.waitForTimeout(200)
  await p.locator(`${ASK} [data-sets-ask-yes]`).click(); await p.waitForTimeout(600)
  check('…and removed, asked first', (await p.locator(`${FORM} [data-sets-picture]`).count()) === 0 && (await kept(p)).changed[CHAIR].pictures.length === 0)
  await back(p, 'workspace')

  // ---- A new product
  await pane(p, 'store')
  const before = (await rows(p, 'store')).length
  await p.locator(`${BOX('store')} [data-sets-new-product="Art"]`).click(); await p.waitForSelector(`${FORM}[data-sets-editing="new"]`, { timeout: 5000 })
  check('New product opens an empty form, which cannot be saved without a name', (await field(p, 'name').inputValue()) === '' && (await p.locator(`${FORM} [data-sets-product-save]`).isDisabled()))
  await field(p, 'name').fill('A New Piece, Acrylic')
  await field(p, 'material').fill('Acrylic')
  await save(p)
  stored = await kept(p)
  const made = stored.made.at(-1)
  check('…and saved, it is made, of Own’s kind, hidden until it is shown', made?.kind === 'Art' && made.fields.name === 'A New Piece, Acrylic' && made.fields.status === 'Hidden' && made.fields.material === 'Acrylic' && /hidden until you show it/.test((await said(p)) ?? ''), JSON.stringify(made))
  await back(p, 'store')
  const after = await rows(p, 'store')
  check('…and is at the foot of the list, saying Hidden', after.length === before + 1 && after.at(-1).title === 'A New Piece, Acrylic' && after.at(-1).hidden, JSON.stringify(after.at(-1)))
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
  check('an Editor: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
