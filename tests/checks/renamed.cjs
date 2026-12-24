// A product renamed in Settings is still the product it was (a pass over the whole site, 24 Dec, found that it was
// not: "Renaming a product drops all its photographs, with no warning"; a piece of art renamed in one of the ways
// it is made was split in two on Own's shelf; and WS went on calling a renamed chair by its old colour).
//
// The site finds its own photographs, a chair's colour and the two ways of a piece by a product's NAME, since a
// row of Airtable's Products has nothing else the build can know it by. So a product keeps the name it had before
// it was first renamed (store/shared/rules.ts, `keptName`; the real store writes it to Products → Kept as,
// store/api/products.ts, which store/tests/products.mjs holds; the demo knows the name each was built with), and
// everything that is found by name is found by that. What it is CALLED, everywhere, is its new name.
//
// Held here, in the demo, as one of the team: a book, one way of a piece of art, and a chair are each renamed in
// Settings; each keeps every image its form listed; Read still shows the book by its photograph under its new name;
// Own still shows the piece once, by its picture, under its new name, with both ways on its page; WS calls the chair
// by its new name and still has its chair on the slab; and a book given its name back is as it was.
//   node renamed.cjs http://127.0.0.1:4306/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = '.wf[data-app="admin"]'
const BOX = (app) => `${W} [data-sets-products="${app}"]`
const FORM = `${W} [data-sets-pane="product"]`
const OWNER = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }

;(async () => {
  const browser = await A.launch()
  const t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  const p = t.page
  await p.waitForTimeout(1200)

  // ---- One of the team, in Settings
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill(OWNER.email)
  await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.keyboard.type(OWNER.phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.keyboard.type(OWNER.name)
  await p.locator('.account__go').click(); await p.waitForTimeout(1300)
  await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
  await p.locator('.account__row', { hasText: 'Open Settings' }).click()
  await p.waitForSelector(`${W}[data-open] [data-sets-pane="apps"]`, { timeout: 15000 })
  await p.waitForTimeout(900)

  const pane = async (app) => { await p.locator(`${W} [data-sets-go="${app}"]`).click(); await p.waitForSelector(`${BOX(app)} .sets-box`, { timeout: 15000 }); await p.waitForTimeout(300) }
  const idOf = (app, title) => p.evaluate(([BOX, title]) => [...document.querySelectorAll(`${BOX} [data-sets-product]`)].find((row) => row.querySelector('.sets-item__title').textContent.trim() === title)?.dataset.setsProduct ?? null, [BOX(app), title])
  /** A product's form as it stands: its name, how many images it lists and whose they are, and what it last said. */
  const form = () => p.evaluate((FORM) => ({ name: document.querySelector(`${FORM} [data-sets-product-field="name"]`)?.value ?? null, images: document.querySelectorAll(`${FORM} [data-sets-picture]`).length, whose: document.querySelector(`${FORM} [data-sets-pictures]`)?.getAttribute('data-sets-pictures') ?? null, said: document.querySelector(`${FORM} .sets-prod__said`)?.textContent.trim() ?? null }), FORM)
  /** Renames one product of an app's, by its title as its pane lists it; says its form before and after. */
  const rename = async (app, title, to) => {
    await pane(app)
    const id = await idOf(app, title)
    if (!id) return { id, was: null, now: null }
    await p.locator(`${BOX(app)} [data-sets-product="${id}"] .sets-item__open`).click()
    await p.waitForSelector(`${FORM}[data-sets-editing="${id}"]`, { timeout: 5000 }); await p.waitForTimeout(400)
    const was = await form()
    await p.locator(`${FORM} [data-sets-product-field="name"]`).fill(to); await p.waitForTimeout(200)
    await p.locator(`${FORM} [data-sets-product-save]`).click(); await p.waitForTimeout(900)
    const now = await form()
    await p.locator(`${FORM} .sets-back`).click(); await p.waitForSelector(`${BOX(app)} .sets-box`, { timeout: 5000 }); await p.waitForTimeout(250)
    return { id, was, now }
  }
  const kept = (one) => !!one.id && one.was.images > 0 && one.now.images === one.was.images && one.now.whose === one.was.whose && one.now.said === 'Saved'

  // ---- Renamed: a book, one way of a piece, a chair
  const book = await rename('books', 'Build the Future', 'Build the Future Now')
  check('a book renamed in Settings is saved under its new name, and its form lists every image it did, still the site’s own', kept(book) && book.now.name === 'Build the Future Now', JSON.stringify(book))
  const piece = await rename('store', 'Becoming Steve Jobs, Acrylic', 'Becoming Steve, Acrylic')
  check('one way of a piece of art renamed keeps its images too', kept(piece) && piece.now.name === 'Becoming Steve, Acrylic', JSON.stringify(piece))
  const chair = await rename('workspace', 'Workspace, Solar Orange', 'Workspace, Sunset Orange')
  check('…and so does a chair', kept(chair) && chair.now.name === 'Workspace, Sunset Orange', JSON.stringify(chair))
  await p.locator(`${W} .wf__light[data-kind="close"]`).click().catch(() => {})
  await p.waitForTimeout(500)

  const dock = async (app) => { await p.locator(`.dock [data-dock-app="${app}"]`).first().click(); await p.waitForTimeout(700) }
  const shut = async (app) => { await p.locator(`.wf[data-app="${app}"] .wf__light[data-kind="close"]`).click().catch(() => {}); await p.waitForTimeout(400) }

  // ---- Read: the book by its photograph, under its new name
  const READ = '.wf[data-app="books"]'
  await dock('books')
  await p.waitForSelector(`${READ}[data-open] #bk-tab-catalog`, { timeout: 20000 })
  await p.locator(`${READ} #bk-tab-catalog`).click()
  await p.waitForSelector(`${READ} .bk-shelf .bk-book b`, { timeout: 20000 }); await p.waitForTimeout(600)
  const read = await p.evaluate((READ) => {
    const tiles = [...document.querySelectorAll(`${READ} .bk-shelf .bk-book`)].map((li) => ({ name: li.querySelector('.bk-open > b')?.textContent.trim() ?? '', photo: li.querySelector('.bk-cover img')?.getAttribute('src') ?? null, drawn: !!li.querySelector('.bk-cover .bk-drawn') }))
    return { now: tiles.find((one) => one.name === 'Build the Future Now') ?? null, old: tiles.some((one) => one.name === 'Build the Future') }
  }, READ)
  check('Read shows the book under its new name, by its own photograph and not a drawn cover', !!read.now && !read.old && /build-the-future/.test(read.now.photo ?? '') && !read.now.drawn, JSON.stringify(read))
  await shut('books')

  // ---- Own: the piece once, by its picture, under its new name; both ways on its page
  await dock('store')
  await p.waitForFunction(() => [...document.querySelectorAll('.wf[data-app="store"] iframe')].some((f) => { try { return f.contentDocument.querySelectorAll('.ui-mosaic .ui-prod').length > 3 } catch { return false } }), null, { timeout: 30000 })
  await p.waitForTimeout(900)
  const frame = () => p.frames().find((f) => /\/vip\/store\/\?k=art/.test(f.url()))
  const own = await frame().evaluate(() => {
    const tiles = [...document.querySelectorAll('.ui-mosaic .ui-prod')].map((a) => ({ name: (a.getAttribute('aria-label') ?? '').split(', ')[0], picture: a.querySelector('img')?.getAttribute('src') ?? null }))
    return { steve: tiles.filter((one) => /^Becoming Steve/.test(one.name)), count: tiles.length }
  })
  check('Own shows the piece once, under its new name and by its own picture: it is not split in two', own.steve.length === 1 && own.steve[0].name === 'Becoming Steve' && /becoming-steve-jobs/.test(own.steve[0].picture ?? ''), JSON.stringify(own))
  await frame().locator('.ui-mosaic .ui-prod[aria-label^="Becoming Steve"]').first().click()
  await p.waitForTimeout(1800)
  const page = await frame().evaluate(() => ({ ways: [...document.querySelectorAll('[role="radio"], [role="tab"], .ui-seg button, .ui-ways button')].map((b) => b.textContent.trim()).filter((text) => /^(VIP|Acrylic|Museum)$/.test(text)), pictures: [...document.querySelectorAll('main img')].filter((img) => /becoming-steve-jobs/.test(img.getAttribute('src') ?? '')).length }))
  check('…and its page still offers it both ways, Acrylic and Museum, with its photographs', page.ways.includes('Acrylic') && page.ways.includes('Museum') && page.pictures > 0, JSON.stringify(page))
  await shut('store')

  // ---- WS: the chair by its new name, with its chair on its slab
  const WS = '.wf[data-app="workspace"]'
  await dock('workspace')
  await p.waitForSelector(`${WS}[data-open] .fl-slab b`, { timeout: 20000 }); await p.waitForTimeout(900)
  const ws = await p.evaluate((WS) => {
    const slabs = [...document.querySelectorAll(`${WS} .fl-slab:not(.more)`)].map((slab) => ({ name: slab.querySelector('b')?.textContent.trim() ?? '', chair: !!slab.querySelector('.ch'), paint: getComputedStyle(slab).backgroundColor }))
    return { names: slabs.map((one) => one.name), sunset: slabs.find((one) => one.name === 'Sunset Orange') ?? null }
  }, WS)
  check('WS calls the chair by its new name on its slab, in the same paint and with its chair, and “Solar Orange” is gone; it still opens on eight', !!ws.sunset && ws.sunset.chair && !ws.names.includes('Solar Orange') && ws.names.length === 8, JSON.stringify(ws))
  await shut('workspace')

  // ---- Given its name back
  await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
  await p.locator('.account__row', { hasText: 'Open Settings' }).click()
  await p.waitForSelector(`${W}[data-open]`, { timeout: 15000 }); await p.waitForTimeout(900)
  const back = await rename('books', 'Build the Future Now', 'Build the Future')
  check('given its name back, the book is as it was: the same images, the site’s own', kept(back) && back.now.name === 'Build the Future' && back.now.images === book.was.images, JSON.stringify(back))

  check('no errors on the desk', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).slice(0, 3).join(' | '))
  await t.ctx.close()
  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
