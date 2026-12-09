// Loading: what a window shows while it waits, and what it no longer waits for (Dom, 8 Dec: "Improve loading
// time and loading state for Own app and anything else with a reasonable loading time").
//
// Own's window is the store's own pages in a frame (apps/storefront.tsx). What is held here, on the demo:
//   - the desk fetches what those pages are made of once, when it is idle (os/warm.ts), and never for someone
//     who has asked their browser to save data;
//   - a light window never has a dark page in it: the page is dressed before its script has been fetched
//     (store/index.html), and a room drawn in a chair's color is that color from the first;
//   - while the store has not answered, Own waits as its own tiles, empty (store/src/App.tsx, `Waiting`), and any
//     other room as one quiet ring; where the desk has the answer already, nothing waits at all;
//   - the first row of pictures is asked for at once and ahead of the rest, the first screen at once, the rest
//     as they come near; a picture comes in as it arrives and one that has not arrived is not half drawn
//     (store/src/pictures.ts, `arriving`), in the store's pages and on the desk's own shelves alike.
// What the live site adds (the answer the desk was told as it opened) is held in loading-live.cjs.
//   node loading.cjs http://127.0.0.1:4273/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

/** Run in a page of the store before anything of its own (put at the head of the page as it is served: a frame's
 * first document is an empty one, and a script given to the browser to run first is run in that): keeps what a
 * waiting front was, each time one is drawn. */
const WATCH = () => {
  window.__waits = []
  const seen = (node) => {
    if (!(node instanceof Element)) return
    const main = node.matches('.ui-waits') ? node : node.querySelector('.ui-waits')
    if (!main) return
    window.__waits.push({ cls: main.className, busy: main.getAttribute('aria-busy'), label: main.getAttribute('aria-label'), tiles: main.querySelectorAll('ol.ui-shop > li').length, grounds: main.querySelectorAll('.ui-prod-pic').length, imgs: main.querySelectorAll('img').length, ring: main.querySelectorAll('.ui-wait').length, look: document.documentElement.getAttribute('data-look') })
  }
  // (one drawn and taken away again before this is told of it is in what was taken away)
  new MutationObserver((records) => records.forEach((record) => (record.addedNodes.forEach(seen), record.removedNodes.forEach(seen)))).observe(document, { childList: true, subtree: true })
}

;(async () => {
  const browser = await A.launch()
  const WIN = (app) => `.wf[data-app="${app}"]`
  const FRAME = (app) => `${WIN(app)} iframe.storewin__frame`
  const frameIn = async (p, app) => (await p.waitForSelector(FRAME(app), { timeout: 20000 })).contentFrame()
  /** The page as it is dressed: its look, its ground, and whether anything is drawn in it. */
  const dressed = (f) => f.evaluate(() => ({ look: document.documentElement.getAttribute('data-look'), ground: getComputedStyle(document.documentElement).backgroundColor, drawn: document.getElementById('root')?.childElementCount ?? 0, tint: document.documentElement.getAttribute('data-tint'), own: document.documentElement.style.background }))
  /** A room's pictures: how each is asked for, whether it has arrived, and whether it shows. */
  const pictures = (f, within = 'body') =>
    f.evaluate((within) => [...document.querySelectorAll(`${within} img[data-arrives]`)].map((img) => ({ loading: img.loading, first: img.getAttribute('fetchpriority'), there: img.complete && img.naturalWidth > 0, marked: img.getAttribute('data-in'), shows: Number(getComputedStyle(img).opacity) })), within)
  /** No picture that has arrived is unseen, and none that has not is half drawn. */
  const sound = (list) => list.every((pic) => (pic.marked !== null ? pic.shows === 1 : !pic.there && pic.shows === 0))
  const say = (list) => `${list.length}: ${list.filter((pic) => pic.marked !== null).length} in, ${list.filter((pic) => pic.marked === null).length} to come`

  // ======== the desk fetches what the store's pages are made of, once, when it is idle
  const fetched = []
  const held = { script: null, picture: null, which: '' }
  const open = async (before = null) => {
    const t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
    if (before) await t.ctx.addInitScript(before)
    t.page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.pathname.startsWith('/vip/store/') && !/\.(webp|jpe?g|png|avif|svg)$/.test(url.pathname)) fetched.push({ by: request.frame() === t.page.mainFrame() ? 'desk' : 'frame', as: request.resourceType(), what: url.pathname.replace(/-[\w-]{8}\.(js|css|woff2?)$/, '.$1') + url.search })
    })
    // (a frame's script, and one picture, can be held back: what the window is before either has come)
    await t.ctx.route(/\/vip\/store\/assets\/[^/]+\.js(\?.*)?$/, async (route) => {
      if (route.request().resourceType() === 'script' && held.script) await held.script
      await route.continue()
    })
    // (a page of the store, in a frame: the watch is put at its head. A second frame's script is the browser's
    // already, and is not asked for: a probe's page names it by an address of its own, so that it is, and can be held)
    await t.ctx.route(/\/vip\/store\/\?/, async (route) => {
      if (route.request().resourceType() !== 'document') return route.continue()
      const response = await route.fetch()
      const probe = /[?&]probe=(\d+)/.exec(route.request().url())
      const page = (await response.text()).replace('<head>', `<head><script>(${WATCH})()</script>`)
      await route.fulfill({ response, body: probe ? page.replace(/(\/vip\/store\/assets\/[^"]+\.js)"/, `$1?probe=${probe[1]}"`) : page })
    })
    await t.ctx.route('**/*.webp', async (route) => {
      if (held.picture && held.which && route.request().url().includes(held.which)) await held.picture
      await route.continue()
    })
    await t.page.goto(`${BASE}?still&empty`, { waitUntil: 'load', timeout: 90000 })
    return t
  }
  let t = await open()
  let p = t.page
  await p.waitForTimeout(7000)
  const byDesk = fetched.filter((each) => each.by === 'desk')
  const kinds = byDesk.map((each) => each.what.replace(/^\/vip\/store\//, '') || 'page').sort()
  check('with the desk up and idle, it has fetched the store’s page, its script, its stylesheet and its three weights of type, each once and nothing else', byDesk.every((each) => each.as === 'fetch') && kinds.join(' ') === 'assets/index.css assets/index.js assets/inter-latin-400-normal.woff2 assets/inter-latin-500-normal.woff2 assets/inter-latin-600-normal.woff2 page', kinds.join(' ') || 'nothing')
  check('no frame of the store was opened for it', fetched.every((each) => each.by === 'desk') && (await p.locator('iframe').count()) === 0)

  // ======== Own, opened with nothing known: it waits as its own tiles, and is dark from the first (the desk is in its
  // light look, but Own's front opens on Cinematic, which is dark in either: Dom, 8 Dec, "This should not be affected
  // by light/dark modes")
  fetched.length = 0
  let release
  held.script = new Promise((done) => (release = done))
  await p.locator('.dock [data-dock-app="store"]').click()
  let f = await frameIn(p, 'store')
  await f.waitForFunction(() => document.body && document.getElementById('root'), null, { timeout: 20000 })
  await p.waitForTimeout(600)
  const early = await dressed(f)
  check('before its script has come, Own’s page is Cinematic’s dark already, on its black, with nothing drawn in it', early.look === null && early.ground === 'rgb(12, 12, 13)' && early.drawn === 0, JSON.stringify(early))
  release()
  held.script = null
  await f.waitForSelector('ol.ui-shop > li img', { timeout: 20000 })
  await p.waitForTimeout(1200)
  const settled = await dressed(f)
  check('and it is dressed the same once it has: nothing changes colour as the page arrives', settled.look === early.look && settled.ground === early.ground && settled.drawn > 0, JSON.stringify(settled))
  const waited = await f.evaluate(() => window.__waits)
  const first = waited[0]
  check('with nothing known of the store, Own waited as its own front: six tiles of its shelf, empty, no picture and no words', waited.length >= 1 && /\bui-display\b/.test(first.cls) && first.tiles === 6 && first.grounds === 6 && first.imgs === 0 && first.ring === 0, JSON.stringify(first ?? null))
  check('it said so to a screen reader, “Opening Own”, as busy, and was Cinematic’s dark as it waited', !!first && first.busy === 'true' && first.label === 'Opening Own' && first.look === null, JSON.stringify(first ?? null))
  check('and nothing of it is left once the shelf is drawn', (await f.locator('.ui-waits').count()) === 0 && (await f.locator('ol.ui-shop > li').count()) > 6)
  const asked = fetched.filter((each) => each.by === 'frame').map((each) => `${each.as} ${each.what.replace(/^\/vip\/store\//, '')}`)
  check('the frame asked for its page and for what the page names; the desk fetched nothing more', asked.includes('document ?k=art') && asked.includes('script assets/index.js') && asked.includes('stylesheet assets/index.css') && !fetched.some((each) => each.by === 'desk'), asked.join(', '))

  // ======== its pictures: the first row first, the first screen at once, the rest as they come near
  let pics = await pictures(f)
  check('the first three pictures are asked for at once and ahead of the rest, the next six at once, and every other as it comes near', pics.length > 9 && pics.slice(0, 3).every((pic) => pic.loading === 'eager' && pic.first === 'high') && pics.slice(3, 9).every((pic) => pic.loading === 'eager' && pic.first === null) && pics.slice(9).every((pic) => pic.loading === 'lazy' && pic.first === null), pics.map((pic) => `${pic.loading[0]}${pic.first ? '!' : ''}`).join(''))
  check('the first screen’s pictures have arrived and show whole', pics.slice(0, 9).every((pic) => pic.there && pic.marked !== null && pic.shows === 1), say(pics.slice(0, 9)))
  check('no picture that has arrived is unseen, and none still to come is half drawn', sound(pics), say(pics))
  await f.evaluate(() => document.querySelector('ol.ui-shop > li:last-child').scrollIntoView())
  // (Cinematic opens one picture to a row, the window's whole width (Dom, 9 Dec: "should start with the images being full
  // width"), so at the foot of the shelf it is the last picture that is on the screen, and the one before it near)
  await f.waitForFunction(() => [...document.querySelectorAll('img[data-arrives]')].slice(-1).every((img) => img.hasAttribute('data-in')), null, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(500)
  pics = await pictures(f)
  check('at the foot of the shelf its last picture has arrived and shows whole, and the same holds of every other', pics.slice(-1).every((pic) => pic.there && pic.marked !== null && pic.shows === 1) && sound(pics), say(pics))

  // ======== a picture that is slow: its tile stands on its own ground, and the picture comes in when it arrives
  await p.locator(`${WIN('store')} [data-kind="close"]`).click()
  await p.waitForSelector(WIN('store'), { state: 'detached', timeout: 10000 }).catch(() => {})
  held.picture = new Promise((done) => (release = done))
  held.which = await (async () => {
    // (the second tile's picture, by the name of its file)
    await p.locator('.dock [data-dock-app="store"]').click()
    const g = await frameIn(p, 'store')
    await g.waitForSelector('ol.ui-shop > li img', { timeout: 20000 })
    const src = await g.evaluate(() => document.querySelectorAll('ol.ui-shop > li img')[1].currentSrc)
    await p.locator(`${WIN('store')} [data-kind="close"]`).click()
    await p.waitForSelector(WIN('store'), { state: 'detached', timeout: 10000 }).catch(() => {})
    return new URL(src).pathname.split('/').pop().replace(/-\d+\.webp$/, '-')
  })()
  // (a browser that has a picture already shows it at once: this one is asked for afresh)
  await t.ctx.close()
  t = await open()
  p = t.page
  await p.locator('.dock [data-dock-app="store"]').click()
  f = await frameIn(p, 'store')
  await f.waitForSelector('ol.ui-shop > li img', { timeout: 20000 })
  await p.waitForTimeout(1500)
  const slow = await f.evaluate(() => {
    const tile = document.querySelectorAll('ol.ui-shop > li')[1]
    const img = tile.querySelector('img')
    const ground = tile.querySelector('.ui-prod-pic')
    return { marked: img.getAttribute('data-in'), shows: Number(getComputedStyle(img).opacity), there: img.complete && img.naturalWidth > 0, ground: getComputedStyle(ground).backgroundColor, tall: Math.round(ground.getBoundingClientRect().height), others: [...document.querySelectorAll('ol.ui-shop > li img')].slice(0, 3).map((each) => each.getAttribute('data-in')) }
  })
  check('a picture that has not arrived is not drawn at all: its tile is its own ground, at its own size, and its neighbours are in', slow.marked === null && slow.shows === 0 && !slow.there && slow.tall > 100 && !/rgba\(0, 0, 0, 0\)|transparent/.test(slow.ground) && slow.others[0] !== null && slow.others[2] !== null, `${held.which} ${JSON.stringify(slow)}`)
  release()
  held.picture = null
  await f.waitForFunction(() => document.querySelectorAll('ol.ui-shop > li img')[1].hasAttribute('data-in'), null, { timeout: 20000 }).catch(() => {})
  const coming = await f.evaluate(() => {
    const img = document.querySelectorAll('ol.ui-shop > li img')[1]
    return { marked: img.getAttribute('data-in'), moving: getComputedStyle(img).animationName }
  })
  await p.waitForTimeout(600)
  const come = await f.evaluate(() => Number(getComputedStyle(document.querySelectorAll('ol.ui-shop > li img')[1]).opacity))
  check('when it arrives it comes in, and is whole within the half second', coming.marked === '' && coming.moving === 'arrives' && come === 1, `${JSON.stringify(coming)} then ${come}`)
  const hadAtOnce = await f.evaluate(() => {
    const img = document.querySelectorAll('ol.ui-shop > li img')[0]
    return { marked: img.getAttribute('data-in'), moving: getComputedStyle(img).animationName }
  })
  check('(a picture is marked one way or the other: come in, or had already; only one that came in is moved)', ['', 'had'].includes(hadAtOnce.marked) && (hadAtOnce.marked === 'had' ? hadAtOnce.moving === 'none' : hadAtOnce.moving === 'arrives'), JSON.stringify(hadAtOnce))

  // ======== where the desk has the store's answer already, Own does not wait at all
  await p.locator(`${WIN('store')} [data-kind="close"]`).click()
  await p.waitForSelector(WIN('store'), { state: 'detached', timeout: 10000 }).catch(() => {})
  await p.locator('.dock [data-dock-app="books"]').click()
  await p.waitForSelector(`${WIN('books')} button.bk-photo img`, { timeout: 20000 })
  await p.waitForTimeout(1200)
  const has = await p.evaluate(() => {
    const had = window.shrugDesk.had()
    return had ? `${had.status}, ${had.products.length}` : null
  })
  check('Read asked the store for its shelf, and the desk has the answer from then on', has !== null && /^(visitor|member), \d{2,}$/.test(has), String(has))
  let shelf = await pictures(p, WIN('books'))
  check('Read’s covers come in the same way: each has arrived and shows whole, or is still to come and is not drawn', shelf.length >= 4 && sound(shelf) && shelf.some((pic) => pic.marked !== null), say(shelf))
  await p.locator('.dock [data-dock-app="store"]').click()
  f = await frameIn(p, 'store')
  await f.waitForSelector('ol.ui-shop > li img', { timeout: 20000 })
  await p.waitForTimeout(900)
  const again = await f.evaluate(() => ({ waits: window.__waits.length, tiles: document.querySelectorAll('ol.ui-shop > li').length }))
  check('Own, opened after it, is drawn from that answer: its shelf is there and it never waited', again.waits === 0 && again.tiles > 6, JSON.stringify(again))
  const given = await f.evaluate(() => {
    // (what a page is given is its own copy: nothing it does to it is done to the desk's)
    const mine = window.parent.shrugDesk.had()
    return mine !== window.parent.shrugDesk.had() || typeof mine.products[0].id === 'string'
  })
  check('(the desk hands the answer over whole)', given === true)

  // ======== every room is dressed before its script has come as it is after: Read's, and one in a chair's color
  /** A room's pages in a frame of the check's own, with their script held: how they are dressed before it, and after. */
  let probes = 0
  const probe = async (query) => {
    held.script = new Promise((done) => (release = done))
    await p.evaluate((query) => {
      const frame = document.createElement('iframe')
      frame.id = 'loading-probe'
      frame.src = `/vip/store/?${query}`
      frame.style.cssText = 'position:fixed;left:0;top:0;width:480px;height:320px;z-index:99999;border:0'
      document.body.append(frame)
    }, `${query}&probe=${++probes}`)
    const g = await (await p.waitForSelector('#loading-probe')).contentFrame()
    await g.waitForFunction(() => document.body && document.getElementById('root'), null, { timeout: 20000 })
    await p.waitForTimeout(500)
    const before = await dressed(g)
    release()
    held.script = null
    await g.waitForFunction(() => document.getElementById('root').childElementCount > 0, null, { timeout: 20000 }).catch(() => {})
    await p.waitForTimeout(900)
    const after = await dressed(g)
    const waits = await g.evaluate(() => window.__waits)
    await p.evaluate(() => document.getElementById('loading-probe').remove())
    return { before, after, waits }
  }
  const book = await probe('k=books')
  check('Read’s pages are dressed before their script has come as they are after: the same look on the same ground', book.before.drawn === 0 && book.after.drawn > 0 && book.before.look === book.after.look && book.before.ground === book.after.ground, `${JSON.stringify(book.before)} then ${JSON.stringify(book.after)}`)
  check('and with the desk’s answer in hand they did not wait', book.waits.length === 0, JSON.stringify(book.waits))
  const chair = await probe('k=chairs&c=1e5bff')
  check('a room asked for in a color is that color before its script has come', chair.before.drawn === 0 && chair.before.ground === 'rgb(30, 91, 255)' && chair.before.tint === null, JSON.stringify(chair.before))
  check('and the same color after, kept by the page’s own rule and no longer by what was put on it', chair.after.ground === 'rgb(30, 91, 255)' && chair.after.tint !== null && chair.after.own === '', JSON.stringify(chair.after))

  // ======== ModRetro's book, on the desk's own shelf
  await p.locator(`${WIN('store')} [data-kind="close"]`).click()
  await p.locator('[data-desk="modretro"]').dblclick()
  await p.waitForSelector(`${WIN('modretro')} img[data-arrives]`, { timeout: 20000 })
  await p.waitForTimeout(1500)
  shelf = await pictures(p, WIN('modretro'))
  check('ModRetro’s book comes in the same way', shelf.length >= 1 && sound(shelf) && shelf.every((pic) => pic.marked !== null), say(shelf))

  check('nothing went wrong on the way', A.wrong(t).length === 0, A.wrong(t).join(' | ').slice(0, 600))
  await t.ctx.close()

  // ======== someone who has asked their browser to save data is fetched nothing ahead
  fetched.length = 0
  t = await open(() => {
    Object.defineProperty(Navigator.prototype, 'connection', { configurable: true, get: () => ({ saveData: true, effectiveType: '4g', addEventListener() {}, removeEventListener() {} }) })
  })
  p = t.page
  await p.waitForTimeout(7000)
  check('with Save Data on, the desk fetches nothing of the store ahead of its being opened', fetched.length === 0, fetched.map((each) => each.what).join(' '))
  await p.locator('.dock [data-dock-app="store"]').click()
  f = await frameIn(p, 'store')
  await f.waitForSelector('ol.ui-shop > li img', { timeout: 20000 })
  check('and Own opens as it always did, fetching what it wants then', fetched.some((each) => each.by === 'frame' && each.as === 'script') && !fetched.some((each) => each.by === 'desk'))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
