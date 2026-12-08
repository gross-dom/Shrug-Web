// Loading, on a build that asks the server (VITE_ACCOUNT=live): what the desk was told as it opened is what its
// windows are first drawn from (Dom, 8 Dec: "Improve loading time and loading state for Own app and anything else
// with a reasonable loading time"). The server is stood in for here, and can be made slow.
//
// The desk asks /api/store once as it opens, to find out who is logged in, and the answer is the whole catalogue
// (os/account.ts, `storeTold`). So:
//   - a window opened before that answer has come waits in its own layout: Own as its tiles, any other room of
//     the store's pages as one quiet ring;
//   - a window opened after it is drawn at once, however slow the store is by then: Own's pages in their frame
//     (os/shop.ts, `lastAnswer`), and the desk's own shelves (Read's), which ask nothing more within the half
//     minute and ask again, behind what they show, after it;
//   - the same for someone logged in, whose answer is theirs.
//   node loading-live.cjs http://127.0.0.1:4275/
const path = require('path')
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

/** Put at the head of a page of the store as it is served: keeps what a waiting front was, each time one is drawn. */
const WATCH = () => {
  window.__waits = []
  const seen = (node) => {
    if (!(node instanceof Element)) return
    const main = node.matches('.ui-waits') ? node : node.querySelector('.ui-waits')
    if (!main) return
    window.__waits.push({ cls: main.className, busy: main.getAttribute('aria-busy'), label: main.getAttribute('aria-label'), tiles: main.querySelectorAll('ol.ui-shop > li').length, grounds: main.querySelectorAll('.ui-prod-pic').length, imgs: main.querySelectorAll('img').length, ring: main.querySelectorAll('.ui-wait').length, look: document.documentElement.getAttribute('data-look') })
  }
  new MutationObserver((records) => records.forEach((record) => (record.addedNodes.forEach(seen), record.removedNodes.forEach(seen)))).observe(document, { childList: true, subtree: true })
}

// ---- What the stand-in has on its shelves: seven pieces, each two ways, and six books
const PIECES = ['America Must Win', 'Becoming Steve Jobs', 'Outatime', 'Return of the Jedi', 'Tesla Flying', 'An Extraordinary Life', 'Sam Altman']
const BOOKS = [
  ['chromatic', 'Chromatic', 400],
  ['build-the-future', 'Build the Future', 450],
  ['in-plain-sight', 'In Plain Sight', 550],
  ['catalog', 'WS Catalog', 1000],
  ['loved-zero-to-one', 'Zero to One', null, 'Peter Thiel with Blake Masters', 'https://www.amazon.com/dp/0804139296'],
  ['loved-the-almanack-of-naval-ravikant', 'The Almanack of Naval Ravikant', null, 'Eric Jorgenson', 'https://www.amazon.com/dp/1544514212'],
]
const thing = (more) => ({ status: 'Available', visibleTo: ['Everyone'], floor: null, postage: null, description: '', picture: null, pictures: [], hasFile: false, options: [], editionOf: null, left: null, limited: false, needsAddress: true, shipsIn: null, ...more })
const PRODUCTS = [
  ...BOOKS.map(([id, name, points, by, link], place) => thing({ id, name, kind: 'Book', points, postage: points ? 5 : null, place, ...(by ? { by, link } : {}) })),
  ...PIECES.flatMap((name, n) => [
    thing({ id: `art-${n + 1}`, name: `${name}, Acrylic`, kind: 'Art', points: 1500, place: 10 + n * 2, material: 'Acrylic', size: '11 × 17 inches' }),
    thing({ id: `art-${n + 1}-framed`, name: `${name}, Museum`, kind: 'Art', points: 3400, place: 11 + n * 2, material: 'Museum', size: '11 × 17 inches' }),
  ]),
]
const PRICES = Object.fromEntries(PRODUCTS.map((p) => [p.id, { cents: p.points === null ? null : p.points * 10, over: 0, name: 'Price', domain: null, logIn: false, less: false }]))
const MEMBER = { id: 'rec1', name: 'Morgan Member', first: 'Morgan', email: 'morgan@example.com', points: 0, roles: [], funds: [], picture: null, tier: '', number: '', since: null, reason: null, emails: false, shipTo: '' }

/** The stand-in for the server: who is logged in, how long the store's answer is held back, and who asked it. */
function server() {
  const s = { member: false, slow: 0, asked: [], page: null }
  s.route = async (route) => {
    const request = route.request()
    const name = new URL(request.url()).pathname.split('/').pop()
    const json = (answer) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'cache-control': 'no-store' }, body: JSON.stringify(answer) })
    if (name !== 'store') return json({})
    const one = { by: s.page && request.frame() === s.page.mainFrame() ? 'desk' : 'frame', answered: false }
    s.asked.push(one)
    const member = s.member
    if (s.slow) await new Promise((done) => setTimeout(done, s.slow))
    one.answered = true
    const shelves = { products: PRODUCTS, updates: [], stripeKey: '', promos: true, prices: PRICES, listing: null, hidden: [] }
    return json(member ? { status: 'member', member: MEMBER, needs: { phone: false, profile: false }, via: 'inbox', orders: [], ...shelves } : { status: 'visitor', ...shelves }).catch(() => {})
  }
  s.by = (who) => s.asked.filter((one) => one.by === who).length
  s.waiting = () => s.asked.filter((one) => !one.answered).length
  return s
}

;(async () => {
  const browser = await A.launch()
  const WIN = (app) => `.wf[data-app="${app}"]`
  const frameIn = async (p, app) => (await p.waitForSelector(`${WIN(app)} iframe.storewin__frame`, { timeout: 20000 })).contentFrame()
  /** A browser on the live build, with the stand-in where its server is. */
  const open = async (api) => {
    const t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
    api.page = t.page
    await t.ctx.route('**/api/**', api.route)
    await t.ctx.route(/\/vip\/store\/\?/, async (route) => {
      if (route.request().resourceType() !== 'document') return route.continue()
      const response = await route.fetch()
      await route.fulfill({ response, body: (await response.text()).replace('<head>', `<head><script>(${WATCH})()</script>`) })
    })
    await t.page.goto(`${BASE}?still&empty`, { waitUntil: 'load', timeout: 90000 })
    return t
  }
  const close = async (p, app) => {
    await p.locator(`${WIN(app)} [data-kind="close"]`).click()
    await p.waitForSelector(WIN(app), { state: 'detached', timeout: 10000 }).catch(() => {})
  }
  const tiles = (f) => f.locator('ol.ui-shop > li img').count()
  /** (a refusal by the stand-in, or an ask it was still holding when the browser was closed, is the check's doing) */
  const real = (t) => A.wrong(t).filter((e) => !/\/api\//.test(e))

  // ======== opened before the store has answered anyone: Own waits as its own tiles
  let api = server()
  api.slow = 3000
  let t = await open(api)
  let p = t.page
  await p.locator('.dock [data-dock-app="store"]').click()
  let f = await frameIn(p, 'store')
  await f.waitForSelector('.ui-waits', { timeout: 15000 })
  await p.waitForTimeout(350)
  const waits = await f.evaluate(() => {
    const main = document.querySelector('.ui-waits')
    const first = main?.querySelector('.ui-prod-pic')
    return main && { cls: main.className, busy: main.getAttribute('aria-busy'), label: main.getAttribute('aria-label'), tiles: main.querySelectorAll('ol.ui-shop > li').length, imgs: main.querySelectorAll('img').length, words: main.innerText.trim(), look: document.documentElement.getAttribute('data-look'), ground: getComputedStyle(document.documentElement).backgroundColor, tile: first && getComputedStyle(first).backgroundColor, tall: first && Math.round(first.getBoundingClientRect().height), moving: first && getComputedStyle(first).animationName }
  })
  await p.screenshot({ path: path.join(A.OUT, 'loading-own-waits.png') })
  // (Dom, 8 Dec: Own’s Cinematic is “dark background only”, whatever the desk’s mode, so its waiting front is dark too)
  check('with the store slow to answer, Own opened at once waits as its own front: six tiles of its shelf on Cinematic’s dark ground, with no picture and no word', !!waits && /\bui-display\b/.test(waits.cls) && waits.tiles === 6 && waits.imgs === 0 && waits.words === '' && waits.look === null && waits.ground === 'rgb(12, 12, 13)', JSON.stringify(waits))
  check('each tile is a ground of its own at a tile’s size, breathing, and the window says “Opening Own” to a screen reader, as busy', !!waits && waits.tall > 100 && !/rgba\(0, 0, 0, 0\)|transparent/.test(waits.tile) && waits.moving === 'waits' && waits.busy === 'true' && waits.label === 'Opening Own', JSON.stringify(waits))
  check('the store was asked twice by then, by the desk as it opened and by Own’s pages, and has answered neither', api.by('desk') === 1 && api.by('frame') === 1 && api.waiting() === 2, `${api.by('desk')} desk, ${api.by('frame')} frame, ${api.waiting()} waiting`)
  await f.waitForSelector('ol.ui-shop > li img', { timeout: 20000 })
  await p.waitForTimeout(600)
  check('when it answers, the shelf takes the place of the tiles: seven pieces, and nothing left waiting', (await f.locator('.ui-waits').count()) === 0 && (await f.locator('ol.ui-shop > li').count()) === 7 && (await tiles(f)) === 7, `${await f.locator('ol.ui-shop > li').count()} tiles`)

  // ======== Read, opened next: the desk was told as it opened, and the shelf is drawn from that, asking nothing
  api.slow = 5000
  const before = api.asked.length
  await p.locator('.dock [data-dock-app="books"]').click()
  const shelfIn = await p.waitForSelector(`${WIN('books')} button.bk-photo img`, { timeout: 2500 }).then(() => true, () => false)
  await p.waitForTimeout(700)
  check('Read’s shelf is there at once, though the store would now take five seconds to answer', shelfIn && (await p.locator(`${WIN('books')} button.bk-photo`).count()) >= 4, `${await p.locator(`${WIN('books')} button.bk-photo`).count()} covers`)
  check('and nothing more was asked of the store for it: what the desk was told within the half minute is the answer', api.asked.length === before, `${api.asked.length - before} more`)

  // ======== Own, opened again: drawn from what the desk was told, while its own ask is still out
  await close(p, 'books')
  await close(p, 'store')
  await p.locator('.dock [data-dock-app="store"]').click()
  f = await frameIn(p, 'store')
  const drawn = await f.waitForSelector('ol.ui-shop > li img', { timeout: 2500 }).then(() => true, () => false)
  const again = await f.evaluate(() => ({ waits: window.__waits.length, tiles: document.querySelectorAll('ol.ui-shop > li').length }))
  check('Own, opened again with the store slow, is drawn at once from what the desk has, and never waits', drawn && again.waits === 0 && again.tiles === 7, JSON.stringify(again))
  check('its pages ask the store themselves all the same, to be sure of what they show, and that ask is still out', api.by('frame') === 2 && api.waiting() === 1, `${api.by('frame')} by frames, ${api.waiting()} waiting`)
  check('nothing went wrong on the way', real(t).length === 0, real(t).join(' | ').slice(0, 500))
  await t.ctx.close()

  // ======== told a while ago: the shelf is drawn from it all the same, and the store is asked behind it
  api = server()
  t = await open(api)
  p = t.page
  await p.waitForTimeout(1500)
  check('(the desk asks the store once as it opens, and nothing else does)', api.asked.length === 1 && api.by('desk') === 1 && api.waiting() === 0, `${api.asked.length}`)
  await p.evaluate(() => {
    // (a minute goes by)
    const now = Date.now.bind(Date)
    Date.now = () => now() + 60_000
  })
  api.slow = 4000
  await p.locator('.dock [data-dock-app="books"]').click()
  const stale = await p.waitForSelector(`${WIN('books')} button.bk-photo img`, { timeout: 2500 }).then(() => true, () => false)
  await p.waitForTimeout(500)
  check('a minute on, Read’s shelf is still there at once, drawn from what the desk was told', stale && (await p.locator(`${WIN('books')} button.bk-photo`).count()) >= 4)
  check('and the store is asked again behind it, once, since that was a while ago', api.by('desk') === 2 && api.waiting() === 1, `${api.by('desk')} by the desk, ${api.waiting()} waiting`)
  await p.waitForTimeout(4200)
  check('when that answer comes the shelf is as it was: nothing blinks out', api.waiting() === 0 && (await p.locator(`${WIN('books')} button.bk-photo img`).count()) >= 4 && (await p.locator(`${WIN('books')} [data-shop-down], ${WIN('books')} .fl-down`).count()) === 0)

  // ======== another room's pages, opened before anything is known: one quiet ring
  await t.ctx.close()
  api = server()
  api.slow = 3000
  t = await open(api)
  p = t.page
  await p.evaluate(() => {
    const frame = document.createElement('iframe')
    frame.id = 'loading-probe'
    frame.src = '/vip/store/?k=books'
    frame.style.cssText = 'position:fixed;left:0;top:0;width:960px;height:600px;z-index:99999;border:0'
    document.body.append(frame)
  })
  f = await (await p.waitForSelector('#loading-probe')).contentFrame()
  await f.waitForSelector('.ui-waits', { timeout: 15000 })
  const ring = await f.evaluate(() => {
    const main = document.querySelector('.ui-waits')
    return { cls: main.className, busy: main.getAttribute('aria-busy'), label: main.getAttribute('aria-label'), tiles: main.querySelectorAll('ol.ui-shop > li').length, ring: main.querySelectorAll('.ui-wait').length, words: main.innerText.trim() }
  })
  check('a room that is not Own’s front waits as one ring in the middle, with no word, and says “Opening Read” as busy', /\bui-waiting\b/.test(ring.cls) && !/\bui-door\b/.test(ring.cls) && ring.ring === 1 && ring.tiles === 0 && ring.words === '' && ring.busy === 'true' && ring.label === 'Opening Read', JSON.stringify(ring))
  await t.ctx.close()

  // ======== someone logged in: the answer the desk was told is theirs, and their windows are drawn from it
  api = server()
  api.member = true
  t = await open(api)
  p = t.page
  await p.waitForTimeout(1500)
  const who = await p.evaluate(() => {
    const had = window.shrugDesk.had()
    return had ? `${had.status}: ${had.member?.email}, ${had.products.length}` : null
  })
  check('logged in, the desk has their answer from the one ask it made as it opened', who === `member: ${MEMBER.email}, ${PRODUCTS.length}` && api.asked.length === 1, String(who))
  api.slow = 5000
  await p.locator('.dock [data-dock-app="store"]').click()
  f = await frameIn(p, 'store')
  const theirs = await f.waitForSelector('ol.ui-shop > li img', { timeout: 2500 }).then(() => true, () => false)
  check('Own is drawn from it at once, with the store slow, and never waits', theirs && (await f.evaluate(() => window.__waits.length)) === 0 && (await f.locator('ol.ui-shop > li').count()) === 7)
  await p.locator('.dock [data-dock-app="books"]').click()
  const shelf = await p.waitForSelector(`${WIN('books')} button.bk-photo img`, { timeout: 2500 }).then(() => true, () => false)
  check('and Read’s shelf too, asking nothing: the store was asked once by the desk and once by Own’s pages', shelf && api.by('desk') === 1 && api.by('frame') === 1, `${api.by('desk')} desk, ${api.by('frame')} frame`)
  check('nothing went wrong on the way', real(t).length === 0, real(t).join(' | ').slice(0, 500))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
