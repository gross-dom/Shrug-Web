// ModRetro (Dom, 30 Nov): a small shop, set out as the art's is in Own. On today's desk under ModRetro's own
// logo; a shelf of eleven of ModRetro's own things with Shrug's book about the Chromatic seventh among them, which
// opens here on the store's own page for it and is bought there as art is; each of ModRetro's opens here on a page
// of its own, set out as a book Shrug loves is in Read, with how ModRetro's own description of it begins, and one
// button, "Go to ModRetro", the way to its page on modretro.com (Dom, 2 Dec), with no price said; each page has an address, which a reload and a link
// opened in a tab of its own come back to; a small button to what people have said about it, in Hall of Fame;
// and none of it in 2002. (A phone has ModRetro as an app of its own since 3 Dec: phone-more.cjs.) (What this window was until then, a feed of posts set out after X's own,
// is Hall of Fame's now, for the whole portfolio: halloffame.cjs.)
//   node modretro.cjs http://127.0.0.1:4273/
const path = require('path')
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  const W = '.wf[data-app="modretro"]'
  const H = '.wf[data-app="halloffame"]'
  const R = '.wf[data-app="books"]'
  /** What ModRetro sells, as Shrug saved it from ModRetro's own shop (src/data/modretro-shop.ts). */
  const WARES = require('../../src/data/modretro-shop.json')
  /** What a ware is, in a word, as its tile says it: a Chromatic and an M64 are each a console. */
  const kindOf = (ware) => (ware.kind === 'Chromatic' || ware.kind === 'M64' ? 'Console' : ware.kind)
  /** Hall of Fame's posts about ModRetro, in the order it keeps them (src/data/halloffame.ts): the ones about
   * it among the posts that were the Portfolio conversation, then the ones among what was Creator Brands, and
   * then the ones Shrug had saved for this window that are not already among them. */
  const SAVED = [...require('../../src/data/halloffame.json'), ...require('../../src/data/halloffame-brands.json').filter((thing) => thing.id)]
  const ABOUT_MODRETRO = [...SAVED.filter((post) => post.about === 'ModRetro'), ...require('../../src/data/modretro.json').filter((post) => !SAVED.some((had) => had.id === post.id))].map((post) => post.id)

  // ---- on today's desk, and not in the Dock
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForSelector('.desk__item', { timeout: 20000 })
  await p.waitForTimeout(800)
  const desk = await p.evaluate(() => {
    const item = document.querySelector('[data-desk="modretro"]')
    const at = (id) => { const r = document.querySelector(`[data-desk="${id}"]`)?.getBoundingClientRect(); return r ? { left: Math.round(r.left), top: Math.round(r.top) } : null }
    return { there: !!item, at: at('modretro'), photobooth: at('photobooth'), halloffame: at('halloffame'), apps: at('apps'), name: item?.textContent.trim() ?? null, logo: item?.querySelector('image')?.getAttribute('href') ?? null, dock: !!document.querySelector('.dock [data-dock-app="modretro"]') }
  })
  // (it stands up the left now, the first of the three over Apps: Dom, 2 Dec; what the column does on a short desk is desk-apps')
  const upTheLeft = !!(desk.at && desk.photobooth && desk.halloffame && desk.apps) && [desk.photobooth, desk.halloffame, desk.apps].every((other) => Math.abs(other.left - desk.at.left) <= 1) && desk.at.top < desk.photobooth.top && desk.photobooth.top < desk.halloffame.top && desk.halloffame.top < desk.apps.top
  check('today’s desk has it on it as Chromatic (Dom, 9 Dec: “Update ModRetro app to be called Chromatic and use the attached image”), up the left over Photo Booth, Hall of Fame and Apps, under the picture of the Chromatic he sent; it is not in the Dock', desk.there && upTheLeft && desk.name === 'Chromatic' && desk.logo === '/icons/chromatic.webp' && !desk.dock, JSON.stringify(desk))
  await p.locator('[data-desk="modretro"]').dblclick()
  await p.waitForSelector(`${W}[data-open] .md-tile`, { timeout: 20000 })
  await p.waitForTimeout(900)
  const opened = await p.evaluate((W) => ({ dock: !!document.querySelector('.dock [data-dock-app="modretro"]'), name: document.querySelector(W).getAttribute('aria-label'), feed: document.querySelectorAll(`${W} .mr-post, ${W} .mr-tabs`).length }), W)
  check('opened from its icon, its window is ModRetro; like the desk’s other apps it stays out of the Dock; and it is a shop now, with no post in it', !opened.dock && opened.name === 'Chromatic' && opened.feed === 0, JSON.stringify(opened))

  // ---- its bar
  /** What its bar says: its name (starred when the shelf is showing) or, in its place on the book's page, the way
   * back; the button to Hall of Fame; and a balance, if there were one (points were taken out of the product on
   * 1 Dec, and there is none anywhere). */
  const bar = () =>
    p.evaluate((W) => {
      const w = document.querySelector(W)
      const name = w.querySelector('.storebar__name')
      const back = w.querySelector('.storebar .storeback')
      const hall = w.querySelector('.md-hall')
      const wallet = w.querySelector('.storebar__wallet')
      const h = hall.getBoundingClientRect()
      const b = w.querySelector('.storebar').getBoundingClientRect()
      return {
        name: name ? `${name.textContent.trim()}${name.getAttribute('aria-current') ? '*' : ''}` : null,
        // (the way back, as it is read out and as it is seen: "Back to ModRetro", of which "Back to" is for a reader alone)
        back: back ? `${back.textContent.trim()}${back.tagName === 'BUTTON' ? '' : ', not a button'}` : null,
        backSeen: back ? [...back.childNodes].filter((node) => node.nodeType === 3).map((node) => node.textContent).join('').trim() : null,
        backFirst: back ? back === w.querySelector('.storebar').firstElementChild : null,
        logo: name?.querySelector('img')?.getAttribute('src') ?? null,
        left: name ? Math.round(name.getBoundingClientRect().left - w.getBoundingClientRect().left) : null,
        says: w.querySelector('.storebar__says')?.textContent.trim() ?? null,
        hall: hall.textContent.trim(),
        small: `${Math.round(h.height)} high, ${getComputedStyle(hall).fontSize}`,
        atEnd: h.left > b.left + b.width / 2 && h.right <= b.right + 1,
        wallet: wallet?.textContent.trim() ?? null,
        label: wallet?.getAttribute('aria-label') ?? null,
        after: wallet ? wallet.getBoundingClientRect().left >= h.right : null,
        shelf: !w.querySelector('.md').hidden,
        page: w.querySelector('.md-page') ? !w.querySelector('.md-page').hidden : false,
      }
    }, W)
  let b = await bar()
  check('its name is at the window’s top left, set as Own sets its own, with no logo before it (Dom, 2 Dec: “Remove the icon here”), and nothing is said in the bar’s middle', b.name === 'Chromatic*' && b.logo === null && b.left < 140 && b.says === '', JSON.stringify(b))
  check('at the bar’s end is a small button, “Visit in the Hall of Fame”', b.hall === 'Visit in the Hall of Fame' && b.atEnd && /^(2\d|30) high, 1[12]px$/.test(b.small), JSON.stringify({ hall: b.hall, small: b.small, atEnd: b.atEnd }))
  check('a visitor has no balance there, and on the shelf, which is its front, there is no way back: the name stands there', b.wallet === null && b.back === null, JSON.stringify({ wallet: b.wallet, back: b.back }))

  // ---- the shelf
  // (a picture is asked for as it comes near: the shelf is drawn to its foot and back, so that each has been)
  await p.locator(`${W} .md`).evaluate(async (md) => { md.scrollTop = md.scrollHeight; await Promise.all([...md.querySelectorAll('img')].map((img) => img.complete || new Promise((done) => { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); setTimeout(done, 8000) }))); md.scrollTop = 0 })
  await p.waitForTimeout(300)
  const shelfNow = () =>
    p.evaluate((W) => {
      const w = document.querySelector(W)
      const md = w.querySelector('.md')
      return {
        tiles: [...w.querySelectorAll('.md-shelf > li > .md-tile')].map((tile) => {
          const img = tile.querySelector('.md-pic img')
          const pic = tile.querySelector('.md-pic').getBoundingClientRect()
          return { is: tile.tagName.toLowerCase(), ware: tile.dataset.ware, name: tile.querySelector('.md-cap b').textContent.trim(), kind: tile.querySelector('.md-cap small').textContent.trim(), says: tile.textContent.replace(/\s+/g, ' ').trim(), src: img?.getAttribute('src') ?? null, loaded: !!img && img.complete && img.naturalWidth > 0, to: tile.getAttribute('href'), tab: tile.getAttribute('target'), rel: tile.getAttribute('rel'), top: Math.round(pic.top), left: Math.round(pic.left), wide: Math.round(pic.width), tall: Math.round(pic.height) }
        }),
        words: md.innerText,
        over: md.scrollWidth - md.clientWidth,
        ground: getComputedStyle(md).backgroundColor,
        foot: [...md.querySelectorAll('.md-foot a')].map((a) => `${a.textContent.replace(/\s+/g, ' ').trim()}>${a.href}>${a.target}>${a.rel}`),
      }
    }, W)
  const shelf = await shelfNow()
  // (Dom, 2 Dec: "Move the Chromatic book to 7th position within the ModRetro app". It was the first)
  const book = shelf.tiles[6]
  const theirs = shelf.tiles.filter((tile, i) => i !== 6)
  check('the shelf is twelve things: eleven of ModRetro’s own, in the order Shrug saved them, with Shrug’s book about the Chromatic seventh, after six of them', WARES.length === 11 && shelf.tiles.length === WARES.length + 1 && book?.ware === 'book' && theirs.every((tile, i) => tile.ware === WARES[i].handle), JSON.stringify(shelf.tiles.map((tile) => tile.ware)))
  // (the keyboard goes along the shelf in the order it is read: row by row, left to right, the book seventh)
  await p.locator(`${W} .md-tile`).first().focus()
  const along = [await p.evaluate(() => document.activeElement?.dataset?.ware ?? null)]
  for (let i = 0; i < shelf.tiles.length - 1; i++) { await p.keyboard.press('Tab'); along.push(await p.evaluate(() => document.activeElement?.dataset?.ware ?? null)) }
  const read = [...shelf.tiles].sort((a, z) => a.top - z.top || a.left - z.left).map((tile) => tile.ware)
  check('the keyboard goes along the shelf as it is read, row by row and left to right, and comes to the book seventh', along.join() === read.join() && along[6] === 'book', JSON.stringify({ along, read }))
  await p.locator(`${W} .md`).evaluate((md) => (md.scrollTop = 0))
  check('the book is a button (it opens here), under its name and what it is, a book from Shrug, with its own photograph', book?.is === 'button' && book.to === null && book.name === 'Chromatic' && book.kind === 'Book · From Shrug' && book.loaded && /^\/vip\/store\/pictures\/chromatic-/.test(book.src ?? ''), JSON.stringify(book))
  // (what is ModRetro's is said as the book's tile says what is Shrug's, "Book · From Shrug". What said that a
  // tile left the site, the arrow and "modretro.com", is the button's on its page now: Dom, 2 Dec)
  check('each of ModRetro’s has its picture, its name as ModRetro has it, what kind of thing it is, and that it is from ModRetro, with nothing on it that says it leaves the site', theirs.every((tile, i) => tile.loaded && tile.src === WARES[i].picture && tile.name === WARES[i].name && tile.kind === `${kindOf(WARES[i])} · From ModRetro` && !/modretro\.com|new tab/i.test(tile.says)) && ['Console', 'Controller', 'Game', 'Accessory', 'Headphones'].every((kind) => theirs.some((tile) => tile.kind.startsWith(kind))), JSON.stringify(theirs.filter((tile, i) => !(tile.loaded && tile.src === WARES[i].picture && tile.name === WARES[i].name && tile.kind === `${kindOf(WARES[i])} · From ModRetro`))))
  // (Dom, 2 Dec: "Create product 'landing' page for ModRetro products like we do for third-party Books. (Which then click 'out' to the Modretro store.")
  check('each is a link to the desk’s own address for its page in this window, `?open=modretro&at=` and its name on modretro.com, and not to modretro.com: it opens here, in this tab', theirs.every((tile, i) => tile.is === 'a' && tile.to === `${new URL(BASE).origin}/?open=modretro&at=${WARES[i].handle}` && tile.tab === null) && new Set(theirs.map((tile) => tile.to)).size === WARES.length, JSON.stringify(theirs.map((tile) => [tile.to, tile.tab])))
  check('no price is said anywhere on the shelf: ModRetro’s are ModRetro’s to say, and the book’s is on its own page', !/[$€£]\s?\d|\bUSD\b|\bprice|\bpoints?\b/i.test(shelf.words), shelf.words.replace(/\s*\n\s*/g, ' | '))
  const rows = [...new Set(shelf.tiles.map((tile) => tile.top))].map((top) => shelf.tiles.filter((tile) => tile.top === top).length)
  check('they are set out as the art is: four to a row on a dark ground, every tile a square of one size, and nothing runs off the window’s side', rows.join() === '4,4,4' && shelf.tiles.every((tile) => Math.abs(tile.wide - tile.tall) <= 1 && Math.abs(tile.wide - shelf.tiles[0].wide) <= 1 && tile.wide >= 180) && shelf.ground === 'rgb(12, 12, 13)' && shelf.over <= 0, JSON.stringify({ rows, wide: shelf.tiles[0]?.wide, ground: shelf.ground, over: shelf.over }))
  check('under them is the way to everything else, at modretro.com, in a tab of its own', shelf.foot.length === 1 && /^Everything else is at modretro\.com, opens in a new tab>https:\/\/modretro\.com\/>_blank>.*\bnoopener\b/.test(shelf.foot[0]), shelf.foot.join(' | '))

  // ---- one of ModRetro's own: a page of its own in the window (Dom, 2 Dec), set out as the page of a book Shrug
  //      loves is in Read (store-window.cjs, "a book that is somebody else's"), whose one button is the way out
  /** ModRetro's own page for a thing, as it stands in the window: what it says and how, its picture against the
   * window, the button and where it leads, how it is drawn, and what else is on the page. */
  const warePage = () =>
    p.evaluate((W) => {
      const w = document.querySelector(W)
      const page = w.querySelector('.md-ware')
      if (!page) return null
      const win = w.querySelector('.storewin__body').getBoundingClientRect()
      const fig = page.querySelector('.md-ware__media')
      const img = fig?.querySelector('img')
      const f = fig.getBoundingClientRect()
      const h1 = page.querySelector('h1')
      const under = h1?.nextElementSibling
      const col = page.querySelector('.md-ware__col').getBoundingClientRect()
      const go = page.querySelector('a.md-ware__go')
      const g = go.getBoundingClientRect()
      const set = getComputedStyle(go)
      // (what is seen: the page's words less those for a screen reader alone, which are put out of the way for the moment it is read)
      const heard = page.innerText.replace(/\s*\n\s*/g, ' | ')
      const alone = [...page.querySelectorAll('.sr-only')]
      alone.forEach((el) => (el.style.display = 'none'))
      const seen = page.innerText.replace(/\s*\n\s*/g, ' | ')
      alone.forEach((el) => (el.style.display = ''))
      return {
        named: page.getAttribute('aria-label'),
        name: h1?.textContent ?? null,
        nameType: h1 ? `${getComputedStyle(h1).fontSize} ${getComputedStyle(h1).fontWeight}` : null,
        under: under?.textContent ?? null,
        about: page.querySelector('.md-ware__about')?.textContent ?? null,
        abouts: page.querySelectorAll('.md-ware__about').length,
        aboutAt: (() => { const a = page.querySelector('.md-ware__about'); const n = page.querySelector('.md-ware__name'); if (!a || !n) return null; const r = a.getBoundingClientRect(); return { under: r.top >= n.getBoundingClientRect().bottom, over: r.bottom <= g.top, type: `${getComputedStyle(a).fontSize}/${getComputedStyle(a).lineHeight}` } })(),
        says: seen,
        heard,
        src: img?.getAttribute('src') ?? null,
        alt: img?.getAttribute('alt') ?? null,
        loaded: !!img && img.complete && img.naturalWidth > 0,
        // (the picture at the left, the words at its right, as a book's page in Read has them)
        left: f.left < col.left && f.right <= col.left - 30,
        large: Math.round(f.width) >= Math.round(win.width * 0.5) && f.height >= win.height * 0.8,
        turns: page.querySelectorAll('.ui-dots, .ui-round, [aria-label*="picture" i]').length,
        go: { says: go.textContent.trim(), to: go.href, tab: go.target, rel: go.rel.split(/\s+/).sort().join(' '), tall: Math.round(g.height), type: set.fontSize, wide: Math.round(g.width), word: (() => { const t = [...go.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); const r = document.createRange(); r.selectNodeContents(t); return r.getBoundingClientRect().width })(), pad: [set.paddingLeft, set.paddingRight].join(' '), room: Math.round(col.width), atLeft: Math.abs(g.left - col.left) <= 1, bg: set.backgroundColor, words: set.color, image: set.backgroundImage },
        // (anything else that can be pressed on the page, and anything of a price)
        others: page.querySelectorAll('button, a, input, select').length - 1,
        money: /[$€£]\s?\d|\bUSD\b|\bprice|\bpoints?\b|shipping|sold out|pre-order/i.test(page.innerText),
        ground: getComputedStyle(page).backgroundColor,
        over: page.scrollHeight - page.clientHeight,
        within: f.top >= win.top - 1 && f.bottom <= win.bottom + 1 && g.bottom <= win.bottom + 1,
        keyboard: page.contains(document.activeElement) ? (document.activeElement === page ? 'the page' : document.activeElement.textContent.trim()) : null,
        shelf: !w.querySelector('.md').hidden,
      }
    }, W)
  const M64 = WARES.find((ware) => ware.handle === 'm64')
  const tail = () => { const u = new URL(p.url()); return u.search }
  await p.locator(`${W} .md-tile[data-ware="m64"]`).click()
  await p.waitForSelector(`${W} .md-ware`, { timeout: 20000 })
  await p.waitForTimeout(600)
  let ware = await warePage()
  b = await bar()
  check('one of ModRetro’s, pressed, opens its own page in the window, in this tab: the shelf is put away under it, and nothing opens on modretro.com', !!ware && !ware.shelf && t.ctx.pages().length === 1 && ware.named === M64.name, JSON.stringify({ named: ware?.named, shelf: ware?.shelf, tabs: t.ctx.pages().length }))
  check('its page has its picture, large, at the left (the one it has, so nothing to turn through), and at the right its name, and under it what it is and that it is from ModRetro, as its tile said', ware.loaded && ware.src === M64.picture && ware.alt === M64.name && ware.left && ware.large && ware.turns === 0 && ware.name === M64.name && ware.nameType === '30px 600' && ware.under === `${kindOf(M64)} · From ModRetro`, JSON.stringify(ware))
  // (Dom, 2 Dec: "Add simple product descriptions from ModRetro into the product view page of the products within the
  // ModRetro app". What is kept is how ModRetro's own description begins, read from its shop by
  // tools/modretro-products.mjs: whole sentences, one or two, in its words, with no markup left in them)
  const opening = (ware) => !!ware.about && /[.!?][”’")]*$/.test(ware.about) && ware.about.length <= 260 && !/[<>]|&[a-z#0-9]+;|\s{2}/i.test(ware.about) && ware.about === ware.about.trim()
  check('every one of ModRetro’s things kept has the opening of ModRetro’s own description of it: whole sentences, one or two, no longer than about two hundred and twenty letters, with no markup', WARES.every(opening), JSON.stringify(WARES.filter((one) => !opening(one)).map((one) => [one.handle, one.about])))
  check('under what it is, the page says that, word for word as it was kept, as a loved book’s page sets the words about it (15 on 24); then one button, “Go to ModRetro”, and nothing else: no price', ware.about === M64.about && ware.abouts === 1 && ware.aboutAt?.under && ware.aboutAt.over && ware.aboutAt.type === '15px/24px' && ware.says === `${M64.name} | ${kindOf(M64)} · From ModRetro | ${M64.about} | Go to ModRetro` && ware.others === 0 && !ware.money, JSON.stringify({ says: ware.says, aboutAt: ware.aboutAt }))
  check('the button opens the thing’s own page on modretro.com in a tab of its own, with no way back to this one, and says so to a screen reader as “Go to Amazon” does, “(opens in a new tab)”', ware.go.to === M64.url && ware.go.tab === '_blank' && ware.go.rel === 'noopener noreferrer' && ware.heard === `${M64.name} | ${kindOf(M64)} · From ModRetro | ${M64.about} | Go to ModRetro | (opens in a new tab)`, JSON.stringify({ go: ware.go, heard: ware.heard }))
  // (the button is Read's "Go to Amazon": store/src/app.css, .ui-btn.plain and .ui-btn.out, on the store's dark page)
  // (Dom, 2 Dec, of Own's button: "match this Buy button from Apple. Do this everywhere")
  check('it is the plain white button “Go to Amazon” is, at its measures, Apple’s Buy button’s: solid white with near-black words, no glass, 36 tall, 16 of room at each side of its words and no wider, in 14px type, at the column’s left', ware.go.bg === 'rgb(255, 255, 255)' && ware.go.words === 'rgb(20, 20, 20)' && ware.go.image === 'none' && A.applesBuy(ware.go) && ware.go.wide < ware.go.room / 2 && ware.go.atLeft, JSON.stringify(ware.go))
  {
    // (Dom, 2 Dec: "Left align the arrow so that it matches with the left alignment of Own on the previous screen and
    // correct this throughout the apps")
    const inside = await A.barStart(p, W)
    await p.locator(`${W} .storeback`).click()
    await p.waitForTimeout(400)
    const front = await A.barStart(p, W)
    check('the way back’s chevron begins exactly where the name “ModRetro” begins on the shelf, to within half a pixel; the button is still 32 tall', front.name !== null && inside.chevron !== null && Math.abs(inside.chevron - front.name) <= 0.5 && inside.back.tall >= 28, JSON.stringify({ front, inside }))
    await p.locator(`${W} .md-tile[data-ware="m64"]`).click()
    await p.waitForTimeout(450)
  }
  check('the page is on the store’s dark ground and fits the window, nothing scrolled', ware.ground === 'rgb(12, 12, 13)' && ware.over <= 0 && ware.within, JSON.stringify({ ground: ware.ground, over: ware.over, within: ware.within }))
  check('the bar has the one way back, “‹ ModRetro”, read out as “Back to ModRetro”, where the name stood, and “Visit in the Hall of Fame” where it was', b.name === null && b.back === 'Back to Chromatic' && b.backSeen === 'Chromatic' && b.backFirst === true && b.hall === 'Visit in the Hall of Fame' && b.atEnd, JSON.stringify(b))
  check('the address names the page: `?open=modretro&at=m64`', /[?&]open=modretro&at=m64$/.test(tail()), tail())
  // (pressed, the button asks the browser for a tab of its own: the tab is stood in for, so that nothing here depends on ModRetro's site)
  await t.ctx.route('https://modretro.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>ModRetro</title>' }))
  const [tab] = await Promise.all([t.ctx.waitForEvent('page', { timeout: 10000 }), p.locator(`${W} a.md-ware__go`).click()])
  await tab.waitForLoadState('load').catch(() => {})
  const outside = { at: tab.url(), opener: await tab.evaluate(() => window.opener === null) }
  await tab.close()
  await t.ctx.unroute('https://modretro.com/**')
  check('pressed, it opens one tab, on that page of modretro.com, with no way back to the desk; the desk is still on the page', outside.at === M64.url && outside.opener && !!(await warePage()) && /[?&]at=m64$/.test(tail()), JSON.stringify(outside))
  // Each of the eleven: its own page, with its own name, kind and button
  const every = []
  for (const one of WARES) {
    await p.locator(`${W} .storeback`).click()
    await p.waitForTimeout(250)
    await p.locator(`${W} .md-tile[data-ware="${one.handle}"]`).click()
    await p.waitForTimeout(450)
    const seen = await warePage()
    every.push({ handle: one.handle, ok: !!seen && seen.name === one.name && seen.under === `${kindOf(one)} · From ModRetro` && seen.src === one.picture && seen.about === (one.about ?? null) && seen.abouts === (one.about ? 1 : 0) && seen.go.says === 'Go to ModRetro (opens in a new tab)' && seen.go.to === one.url && seen.others === 0 && !seen.money && seen.over <= 0 && seen.within && tail().endsWith(`&at=${one.handle}`), seen: seen && { name: seen.name, under: seen.under, about: seen.about, to: seen.go.to, over: seen.over, within: seen.within } })
  }
  check('each of the eleven opens on its own page, with its own picture, its name, what it is, how ModRetro’s description of it begins (none where none was kept), and its own button to its page on modretro.com, at its own address; each fits the window', every.length === 11 && every.every((one) => one.ok), JSON.stringify(every.filter((one) => !one.ok)))
  // The way back, by the keyboard: the shelf, with the keyboard on the tile the page was opened from
  await p.locator(`${W} .storeback`).focus()
  await p.keyboard.press('Enter')
  await p.waitForTimeout(500)
  b = await bar()
  const after = await p.evaluate(() => document.activeElement?.dataset?.ware ?? null)
  check('the way back (by the keyboard here) puts the shelf there again, the name back in the bar, the keyboard on the tile it was opened from, and the address back to the window’s own', b.shelf && !b.page && b.name === 'Chromatic*' && b.back === null && after === WARES[WARES.length - 1].handle && /[?&]open=modretro$/.test(tail()), JSON.stringify({ name: b.name, shelf: b.shelf, after, at: tail() }))

  // ---- the book: the store's own page for it, in the window
  const f = p.frameLocator(`${W} iframe.storewin__frame`)
  /** Where the frame is, what its page has along its foot, and whether it is taller or wider than the window gives it. */
  const inFrame = () =>
    p.evaluate((W) => {
      const frame = document.querySelector(`${W} iframe.storewin__frame`)
      const d = frame.contentDocument
      const s = d.scrollingElement
      const r = frame.getBoundingClientRect()
      const w = document.querySelector(W).getBoundingClientRect()
      return { title: frame.title, path: frame.contentWindow.location.pathname, search: frame.contentWindow.location.search, over: s.scrollHeight - frame.contentWindow.innerHeight, wide: s.scrollWidth - frame.contentWindow.innerWidth, rail: d.querySelectorAll('.ui-rail').length, all: [...d.querySelectorAll('a, button')].filter((el) => /view all/i.test(el.textContent)).length, own: !!d.querySelector('.ui-top'), within: r.left >= w.left - 1 && r.right <= w.right + 1 && r.bottom <= w.bottom + 1 && r.width > 600 && r.height > 400 }
    }, W)
  // (a list to choose from, the country at checkout, is said as the one that is chosen: lib.cjs, `said`)
  const words = (sel = '.ui-col') => f.locator(sel).first().evaluate(A.said)
  await p.locator(`${W} .md-tile[data-ware="book"]`).click()
  await f.locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(600)
  let at = await inFrame()
  b = await bar()
  let page = await words()
  const BOOK_AT = '?k=books&p=chromatic&solo=ModRetro'
  check('the book opens inside the window, in a frame, on the store’s own page for it: that book, in the store’s room of books, told whose window it is in; the shelf is put away under it', at.path === '/vip/store/' && at.search === BOOK_AT && at.title === 'Chromatic, the book' && at.within && !b.shelf && b.page, JSON.stringify({ at, b: { name: b.name, shelf: b.shelf, page: b.page } }))
  // (Dom, 1 Dec: "Simple back button within all stores. Niv didn't know that clicking the name would take him back. We have it inside Books but not ModRetro. Unify.")
  check('on the book’s page the bar’s left is the way back, where the name stood: a button that says where it leads, “ModRetro”, after a chevron, and is read out as “Back to ModRetro”; the name is not there to be the way back', b.name === null && b.back === 'Back to Chromatic' && b.backSeen === 'Chromatic' && b.backFirst === true, JSON.stringify({ name: b.name, back: b.back, seen: b.backSeen, first: b.backFirst }))
  check('the page is that book’s: its name, what it costs in dollars with its postage, and the button that buys it', /^Chromatic \|/.test(page) && /\| \$45 · Available now \| Buy$/.test(page), page)
  {
    // (the copies' slider is on the book's page here too, as in Read: Dom, 2 Dec, "Max is enterprise, which changes the
    // button to contact us. Max is 20 books". store-window.cjs holds it count by count)
    const thumb = f.locator('.ui-slide__thumb')
    const read = async () => ({ text: await thumb.getAttribute('aria-valuetext'), row: (await f.locator('.ui-own__says').first().innerText()).replace(/\s+/g, ' ').trim(), button: (await f.locator('.ui-own .ui-btn').first().innerText()).trim() })
    const first = await read()
    await thumb.focus(); await thumb.press('ArrowRight'); await p.waitForTimeout(200)
    const second = await read()
    await thumb.press('End'); await p.waitForTimeout(300)
    const last = await read()
    await thumb.press('Home'); await p.waitForTimeout(300)
    check('its slider counts copies here too: one, $45; two, $85; at twenty “20 or more copies” and “Contact us”; and back at one', first.text === '1 copy, $45' && second.text === '2 copies, $85' && second.row === '$85 · 2 copies' && last.text === '20 or more copies' && last.row === '20 or more copies' && last.button === 'Contact us' && (await thumb.getAttribute('aria-valuetext')) === '1 copy, $45', JSON.stringify({ first, second, last }))
    await f.locator('body').evaluate(() => document.activeElement?.blur())
  }
  const others = (await f.locator('body').innerText()).replace(/\s*\n\s*/g, ' | ')
  check('it has no row of Read’s other books along its foot and no “View all”: there is one thing of Shrug’s here', at.rail === 0 && at.all === 0 && !/Build the Future|What is Shrug|In Plain Sight|WS Catalog|Zero to One/.test(others), JSON.stringify({ rail: at.rail, all: at.all, others: others.slice(0, 200) }))
  check('the book’s page fits its window, and has no bar of its own', at.over <= 0 && at.wide <= 0 && !at.own, JSON.stringify(at))
  // (by the keyboard: it is a button like any other, Tab comes to it and Enter presses it)
  await p.locator(`${W} .storeback`).focus()
  await p.keyboard.press('Enter')
  await p.waitForTimeout(500)
  b = await bar()
  check('the way back, pressed (by the keyboard here), puts the shelf there again with everything on it, and the name is back in the bar with no way back beside it', b.shelf && !b.page && b.name === 'Chromatic*' && b.back === null && (await shelfNow()).tiles.length === WARES.length + 1, JSON.stringify({ name: b.name, shelf: b.shelf, page: b.page }))
  await p.locator(`${W} .md-tile[data-ware="book"]`).click()
  await f.locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(600)
  at = await inFrame()
  check('and the book, opened again, is its page again', at.search === BOOK_AT && !(await bar()).shelf && /^Chromatic \|/.test(await words()), JSON.stringify(at))

  // ---- a member: the book bought here through to its receipt, as art is in Own. (Their balance was in the bar
  //      over its checkout until points were taken out of the product: Dom, 1 Dec, "Remove points within the
  //      product entirely". There is no balance now, no points off a price and no word of them.)
  // (Log In, from the desk's menu bar, as someone new: an email, the six digits its inbox was sent, a number, six
  // digits, a name. Every address is proved before a number is asked: Dom, 1 Dec. store-window.cjs)
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('riley@example.test')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  await p.keyboard.type('4155550134')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  await p.keyboard.type('Riley Chen')
  await p.locator('.account__go').click()
  await p.waitForTimeout(1500)
  b = await bar()
  at = await inFrame()
  page = await words()
  check('logged in, the bar has no balance, on the book’s page as on the shelf', b.wallet === null && b.hall === 'Visit in the Hall of Fame', JSON.stringify(b))
  check('…and they are still on the book, at its price: nothing is taken off it for points, and nothing on the page says the word', at.search === BOOK_AT && /\| \$45 · Available now \| Buy$/.test(page) && !/points?\b|\bpts\b/i.test(page), page)
  // (bought as anything is since Dom's third list of 2 Dec: "Buy" puts it in the cart, and .VIP opens on the cart.
  // stripe-checkout.cjs holds the cart part by part)
  const cart = await A.buy(f)
  await p.waitForTimeout(800)
  // (its button says “Added” until the pointer comes back over it, and .VIP is in front of it: Dom, 9 Dec)
  at = await inFrame()
  page = await words()
  const bookRow = await f.locator('.ui-own').first().evaluate(A.row)
  check('“Buy” puts the book in the cart (and .VIP, opened from the count on its icon, is the cart); the book’s page in ModRetro’s window is as it was, its row saying “Added” (Dom, 9 Dec), nothing to fill in, no code, and nothing of points', (await p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app)) === 'myvip' && bookRow.button === 'Added' && !bookRow.pays && (await f.locator('section.ui-col input, .co-code, .co-head').count()) === 0 && !/points?\b|\bpts\b/i.test(page), JSON.stringify(bookRow))
  check('the book’s page still fits the window, and is still that book’s in ModRetro’s window', at.over <= 0 && at.wide <= 0 && at.search === BOOK_AT && at.rail === 0, JSON.stringify(at))
  const overCheckout = await p.evaluate((W) => ({ hall: document.querySelector(W).querySelectorAll('.md-hall').length, back: document.querySelector(W).querySelector('.storebar .storeback')?.textContent.trim() ?? null }), W)
  check('ModRetro’s bar keeps “Visit in the Hall of Fame” and its way back: there is no checkout in its window any more (the cart is .VIP’s)', overCheckout.hall === 1 && overCheckout.back === 'Back to Chromatic', JSON.stringify(overCheckout))
  await A.toCheckout(cart)
  const co = await cart.locator('.cx').evaluate(A.checkout)
  check('with nowhere on file to send it, the cart asks where it goes, a part to each field, and its one button says what will be paid', co.button.says === 'Pay $45.00' && co.fields.map((x) => x.name).join() === 'email,name,country,address-line1,address-line2,city,postal-code,state,cardnumber,exp-date,cvc', JSON.stringify({ button: co.button, fields: co.fields.map((x) => x.name) }))
  const receipt = await A.card(cart)
  b = await bar()
  check('bought: the receipt says it is theirs, what it is and what was paid, in dollars, and nothing of points spent or given', /It’s yours\./.test(receipt) && /Chromatic \| \$45\.00/.test(receipt) && /Ship to \| Riley Chen/.test(receipt) && !/points?\b|\bpts\b|earned/i.test(receipt) && b.wallet === null, JSON.stringify({ receipt, wallet: b.wallet }))
  check('the receipt has one button, “Go to my VIP”; ModRetro’s own way back is still its bar’s, by name (and not to Read, whose book it is)', /\| Go to my VIP$/.test(receipt) && b.back === 'Back to Chromatic', JSON.stringify({ receipt, back: b.back }))
  await p.locator('.wf[data-app="myvip"] button[aria-label^="Close"]').click({ force: true })
  await p.waitForTimeout(700)
  await p.locator(`${W} .storeback`).click()
  await p.waitForTimeout(800)
  b = await bar()
  check('…and it is the shelf again, with no balance in its bar', b.shelf && !b.page && b.name === 'Chromatic*' && b.wallet === null, JSON.stringify({ name: b.name, shelf: b.shelf, page: b.page }))
  // (it is the one store's book, sold from two windows: Read, which has it too, was told)
  // (Read opens on Home, its books as photographs with nothing written on them: how a book stands is said on
  // Catalog, the other of its Book Store's two faces. Dom, 1 Dec)
  await p.locator('.dock [data-dock-app="books"]').click()
  await p.waitForSelector(`${R}[data-open] button.bk-photo`, { timeout: 20000 })
  await p.locator(`${R} .ss-window__bar [role="tab"]`, { hasText: 'Catalog' }).click()
  await p.waitForSelector(`${R} .bk-open`, { timeout: 20000 })
  await p.waitForTimeout(700)
  const inRead = await p.locator(`${R} .bk-open`).first().evaluate((el) => `${el.querySelector(':scope > b').textContent}: ${el.querySelector('.bk-tab')?.textContent.trim() ?? ''}`)
  check('bought here, it is theirs in Read as well: its cover there says they own it', inRead === 'Chromatic: You own this', inRead)
  await p.locator(`${R} button[aria-label^="Close"]`).click()
  await p.waitForTimeout(600)

  // ---- "Visit in the Hall of Fame"
  /** Hall of Fame, as it stands: whether it is in front, its tab, which company is chosen in the list beside its posts and seen there, whose the head over the posts says they are, and the posts showing. */
  const hall = () => p.evaluate((H) => { const w = document.querySelector(H); const list = w.querySelector('.mr-side .mr-trends'); const on = [...list.querySelectorAll('button[aria-current="true"]')]; const box = w.querySelector('.mrwin__body').getBoundingClientRect(); return { front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, tab: w.querySelector('.mr-tabs [aria-selected="true"]')?.textContent.trim() ?? null, chosen: on.map((row) => row.querySelector('b').textContent.trim()).join(), seen: on.every((row) => { const r = row.getBoundingClientRect(); return r.top >= box.top - 1 && r.bottom <= box.bottom + 1 }), lit: on.map((row) => `${getComputedStyle(row).backgroundColor} ${getComputedStyle(row.querySelector('svg.mr-trends__on')).color}`).join(), head: getComputedStyle(w.querySelector('.mr-head')).display !== 'none' ? w.querySelector('.mr-head__who b').textContent : null, ids: [...w.querySelectorAll('#mr-posts .mr-post')].map((post) => post.dataset.post ?? post.dataset.said), shop: !!document.querySelector('.wf[data-app="modretro"][data-open]') } }, H)
  await p.locator(`${W} .md-hall`).click()
  await p.waitForSelector(`${H}[data-open] .mr-post`, { timeout: 20000 })
  await p.waitForTimeout(900)
  let h = await hall()
  check('“Visit in the Hall of Fame” opens Hall of Fame in front, with ModRetro’s own window left open behind it', h.front === 'halloffame' && h.shop, JSON.stringify({ front: h.front, shop: h.shop }))
  // (the row of pills is gone: Dom, 1 Dec. The company chosen has a white tick in the Companies list, and is named over
  // the posts. Dom, 2 Dec: "Remove the white background, just use a white check")
  check('it is narrowed to ModRetro: on For You, with ModRetro the one chosen in the Companies list, its white tick in sight in the window, named over the posts, and every post shown one about ModRetro, all of them', h.tab === 'For You' && h.chosen === 'ModRetro' && h.seen && h.lit === 'rgba(0, 0, 0, 0) rgb(231, 233, 234)' && h.head === 'ModRetro' && ABOUT_MODRETRO.length >= 40 && h.ids.join() === ABOUT_MODRETRO.join(), JSON.stringify({ tab: h.tab, chosen: h.chosen, seen: h.seen, lit: h.lit, head: h.head, shown: h.ids.length, of: ABOUT_MODRETRO.length }))
  // Left on something else there, and asked for again from here, it is ModRetro's posts again
  // (the last company of the list, and then the window drawn to its foot, so that ModRetro's row is out of sight; and then the other tab)
  await p.locator(`${H} .mr-side .mr-trends li:last-child button`).click()
  await p.waitForTimeout(300)
  await p.locator(`${H} .mr-side .mr-trends button[data-company=""]`).click()
  await p.waitForTimeout(300)
  await p.locator(`${H} .mr`).evaluate((el) => (el.scrollTop = el.scrollHeight))
  const all = (await hall()).ids.length
  await p.locator(`${H} .mr-tabs [role=tab]`, { hasText: 'Portfolio' }).click()
  await p.waitForTimeout(300)
  const elsewhere = await hall()
  await p.locator('[data-desk="modretro"]').dblclick()
  await p.waitForTimeout(600)
  const back = await p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app ?? null)
  await p.locator(`${W} .md-hall`).click()
  await p.waitForTimeout(900)
  h = await hall()
  check('with Hall of Fame left on something else (every company, the window drawn to its foot, and then its Portfolio tab), the button brings it back in front on ModRetro’s posts, with ModRetro’s row chosen and drawn back into sight', all > ABOUT_MODRETRO.length && elsewhere.tab === 'Portfolio' && elsewhere.chosen === 'All' && back === 'modretro' && h.front === 'halloffame' && h.tab === 'For You' && h.chosen === 'ModRetro' && h.seen && h.head === 'ModRetro' && h.ids.join() === ABOUT_MODRETRO.join(), JSON.stringify({ all, elsewhere: [elsewhere.tab, elsewhere.chosen], back, front: h.front, tab: h.tab, chosen: h.chosen, seen: h.seen, shown: h.ids.length }))

  // ---- axe, and nothing wrong
  await p.locator('[data-desk="modretro"]').dblclick()
  await p.waitForTimeout(600)
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') }).catch(() => p.addScriptTag({ path: path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js') }))
  const scan = await p.evaluate(async (W) => { const r = await window.axe.run(document.querySelector(W), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`) }, W)
  check('axe finds nothing wrong with the window', scan.length === 0, scan.join(' | '))
  await p.locator(`${W} .md-tile[data-ware="chromatic-case"]`).click()
  await p.waitForSelector(`${W} .md-ware`, { timeout: 20000 })
  await p.waitForTimeout(400)
  const onWare = await p.evaluate(async (W) => { const r = await window.axe.run(document.querySelector(W), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`) }, W)
  check('…nor with it on one of ModRetro’s own pages', onWare.length === 0, onWare.join(' | '))
  check('nothing went wrong', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- the shelf is reached from the keyboard: the book and every link, in their order
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=modretro' })
  p = t.page
  await p.waitForSelector(`${W}[data-open] .md-tile`, { timeout: 20000 })
  await p.waitForTimeout(900)
  await p.locator(`${W} .md-hall`).focus()
  const keyed = []
  for (let i = 0; i < WARES.length + 2; i++) {
    await p.keyboard.press('Tab')
    keyed.push(await p.evaluate(() => { const el = document.activeElement; const r = el.getBoundingClientRect(); const w = el.closest('.wf')?.getBoundingClientRect(); return { on: el.dataset?.ware ?? (el.closest('.md-foot') ? 'foot' : el.className), seen: !!w && r.top >= w.top && r.bottom <= w.bottom + 1 } }))
  }
  // (the book is seventh on the shelf since Dom's note of 2 Dec, and seventh to the keyboard)
  const order = [...WARES.slice(0, 6).map((ware) => ware.handle), 'book', ...WARES.slice(6).map((ware) => ware.handle), 'foot']
  check('Tab goes on from the bar’s button to six of ModRetro’s in their order, then the book, then the rest of ModRetro’s, then the way to everything else, each brought into sight as it is reached', keyed.map((k) => k.on).join() === order.join() && keyed.every((k) => k.seen), JSON.stringify(keyed.filter((k, i) => !k.seen || k.on !== order[i])))
  await p.locator(`${W} .md-tile[data-ware="book"]`).focus()
  await p.keyboard.press('Enter')
  await p.frameLocator(`${W} iframe.storewin__frame`).locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 })
  check('and Return on the book opens its page', (await p.evaluate((W) => document.querySelector(`${W} iframe.storewin__frame`).contentWindow.location.search, W)) === BOOK_AT)
  await p.locator(`${W} .storeback`).click()
  await p.waitForTimeout(400)
  await p.locator(`${W} .md-tile[data-ware="tetris"]`).focus()
  await p.keyboard.press('Enter')
  await p.waitForSelector(`${W} .md-ware`, { timeout: 20000 })
  await p.waitForTimeout(300)
  const onPage = await p.evaluate(() => (document.activeElement?.classList.contains('md-ware') ? 'the page' : document.activeElement?.textContent.trim() ?? null))
  await p.keyboard.press('Tab')
  const nextKey = await p.evaluate(() => document.activeElement?.textContent.trim() ?? null)
  check('Return on one of ModRetro’s opens its page with the keyboard brought to it, and Tab goes on to its button', onPage === 'the page' && nextKey === 'Go to ModRetro (opens in a new tab)', JSON.stringify({ onPage, nextKey }))
  await t.ctx.close()

  // ---- a page's address: a link to it, a reload, a link opened in a tab of its own
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=modretro&at=rayman' })
  p = t.page
  await p.waitForSelector(`${W}[data-open] .md-ware`, { timeout: 20000 })
  await p.waitForTimeout(900)
  const RAYMAN = WARES.find((one) => one.handle === 'rayman')
  const linked = await p.evaluate((W) => ({ front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, name: document.querySelector(`${W} .md-ware h1`)?.textContent ?? null, shelf: !document.querySelector(`${W} .md`).hidden, at: location.search }), W)
  check('an address that names one of ModRetro’s, `?open=modretro&at=rayman`, opens the window in front on that thing’s page', linked.front === 'modretro' && linked.name === RAYMAN.name && !linked.shelf && /[?&]open=modretro&at=rayman$/.test(linked.at), JSON.stringify(linked))
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector(`${W}[data-open] .md-ware`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  const reloaded = await p.evaluate((W) => ({ front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, name: document.querySelector(`${W} .md-ware h1`)?.textContent ?? null, at: location.search }), W)
  check('a reload comes back to it: the window in front, on the same page, at the same address', reloaded.front === 'modretro' && reloaded.name === RAYMAN.name && /[?&]open=modretro&at=rayman$/.test(reloaded.at), JSON.stringify(reloaded))
  // (a tile's link, opened in a tab of its own: with a key held, as a Mac opens one)
  await p.locator(`${W} .storeback`).click()
  await p.waitForTimeout(400)
  const [own] = await Promise.all([t.ctx.waitForEvent('page', { timeout: 10000 }), p.locator(`${W} .md-tile[data-ware="porta-pro"]`).click({ modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'] })])
  await own.waitForLoadState('load')
  await own.waitForFunction(() => !document.getElementById('boot') && !!document.querySelector('.os[data-booted]'), null, { timeout: 30000 })
  await own.waitForSelector(`${W}[data-open] .md-ware`, { timeout: 20000 }).catch(() => {})
  await own.waitForTimeout(900)
  const PORTA = WARES.find((one) => one.handle === 'porta-pro')
  const there = await own.evaluate((W) => ({ path: location.pathname, at: location.search, front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, name: document.querySelector(`${W} .md-ware h1`)?.textContent ?? null }), W)
  const here = await p.evaluate((W) => ({ shelf: !document.querySelector(`${W} .md`).hidden, at: location.search }), W)
  check('a tile’s link opened in a tab of its own lands on the desk with ModRetro in front on that thing’s page; this tab stays on the shelf', there.front === 'modretro' && there.name === PORTA.name && /^\?open=modretro&at=porta-pro$/.test(there.at) && here.shelf && /[?&]open=modretro$/.test(here.at), JSON.stringify({ there, here }))
  await own.close()
  // (closed, it opens on its shelf: what it does when opened again is the window's, wm.ts; here only that it is not left on the page)
  check('nothing went wrong', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- a narrow window has them three to a row
  t = await A.open(browser, { device: 'narrow', base: BASE, query: 'still&empty&open=modretro' })
  p = t.page
  await p.waitForSelector(`${W}[data-open] .md-tile`, { timeout: 20000 })
  await p.waitForTimeout(900)
  const narrow = await p.evaluate((W) => { const w = document.querySelector(W); const win = w.getBoundingClientRect(); const md = w.querySelector('.md'); const tops = [...w.querySelectorAll('.md-tile .md-pic')].map((pic) => Math.round(pic.getBoundingClientRect().top)); const hall = w.querySelector('.md-hall').getBoundingClientRect(); const name = w.querySelector('.storebar__name').getBoundingClientRect(); return { win: Math.round(win.width), row: tops.filter((top) => top === tops[0]).length, over: md.scrollWidth - md.clientWidth, hall: hall.right <= win.right + 1 && hall.left >= name.right, within: [...w.querySelectorAll('.md-tile')].every((tile) => { const r = tile.getBoundingClientRect(); return r.left >= win.left && r.right <= win.right + 1 }) } }, W)
  check('in a narrow window they are three to a row, none past its side, and the bar still has its name and its button whole', narrow.win < 860 && narrow.row === 3 && narrow.over <= 0 && narrow.within && narrow.hall, JSON.stringify(narrow))
  await t.ctx.close()

  // ---- 2002 has none of it
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002' })
  p = t.page
  await p.waitForSelector('.desk__item', { timeout: 20000 })
  await p.waitForTimeout(800)
  const then = await p.evaluate(() => ({ desk: [...document.querySelectorAll('.desk__item')].some((el) => /ModRetro|Chromatic/.test(el.textContent)), dock: !!document.querySelector('.dock [data-dock-app="modretro"]') }))
  check('in 2002 it is not on the desk nor in the Dock', !then.desk && !then.dock, JSON.stringify(then))
  await t.ctx.close()
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&open=modretro' })
  p = t.page
  await p.waitForSelector(`${W}[data-open] .notyet__box`, { timeout: 20000 })
  await p.waitForTimeout(600)
  const notYet = await p.evaluate((W) => ({ says: document.querySelector(`${W} .notyet__box`).textContent.replace(/\s+/g, ' ').trim(), tiles: document.querySelectorAll(`${W} .md-tile`).length }), W)
  check('asked for by an address in 2002, it says it is not available then, with the way back to today, and has nothing on a shelf', /^!?\s*Chromatic is not available in 2002\.\s*To use it, go back to today\.\s*Back to Today$/.test(notYet.says) && notYet.tiles === 0, JSON.stringify(notYet))
  await p.locator(`${W} .notyet__box button`).click()
  // (the book is on the shelf once the store has said what it sells)
  await p.waitForSelector(`${W}[data-open] .md-tile[data-ware="book"]`, { timeout: 20000 }).catch(() => {})
  const today = await p.evaluate((W) => ({ era: document.querySelector('.os').dataset.era ?? null, tiles: document.querySelectorAll(`${W} .md-tile`).length }), W)
  check('and its button puts the desk back to today with ModRetro open on its shelf', today.era === null && today.tiles === WARES.length + 1, JSON.stringify(today))
  await t.ctx.close()

  // ---- and a phone has its own (Dom, 3 Dec: "Add ModRetro… on the second page"): the address opens the phone's
  // ModRetro, which is the phone's own screens and none of this window (phone-more.cjs looks inside it)
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still&open=modretro' })
  p = t.page
  await p.waitForSelector('.sb-slot[data-front] .ios-screen', { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(600)
  const phone = await p.evaluate(() => ({ front: document.querySelector('.sb-slot[data-front]')?.getAttribute('data-app') ?? null, window: !!document.querySelector('.mdwin, .md-tile, .mrwin'), shelf: document.querySelectorAll('.sb-slot[data-front] .mdi .st-card').length }))
  check('on a phone the address opens ModRetro, the phone’s own app, on its shelf, and nothing of the desk’s window', phone.front === 'modretro' && !phone.window && phone.shelf === WARES.length + 1, JSON.stringify(phone))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
