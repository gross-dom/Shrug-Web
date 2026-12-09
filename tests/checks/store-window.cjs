// The stores, as windows of the desktop: Own (the art), Read (the books) and My VIP (what is a member's:
// their card, orders and address). Each shows the store's own pages in a frame, for its own
// room; one login and one address do for all of them.
// (My VIP's window became a store itself on 1 Dec, Dom: "My VIP becomes an app that gives a personalised
// browsing experience for all products sold within the ShrugOS… Put a settings cog top right inside My VIP for
// the existing page". That store is held in myvip.cjs. What is held here of My VIP is the existing page, the
// store's own page for what is a member's, which is behind its cog now: `yoursOf`, below, goes there.)
// (Points were taken out of the product on 1 Dec, Dom: "Remove points within the product entirely". Nothing
// here has a balance, a figure of points, their coin or the word; what held those holds that they are gone.
// The same day: one way back in every store's bar, "Simple back button within all stores", and a link of a
// store's pages opened in a tab of its own lands on the desk, which is held at the foot of this file.) Workspace, which sells the chair, has its
// own check (workspace.cjs). (The site is built as a demo until the store's server is live: nothing is sent
// or charged, any six digits but 000000 are right, and an address beginning "lp" is on the list.)
// (Own was ArtStore and Read was Books until Dom renamed them, 30 Nov; the desk of 2002 keeps the old names.
// Their ids, `store` and `books`, are as they were.)
// (Own's front has no names written on it, and a piece's page has a slider, VIP | Acrylic | Museum, where the
// switch between its two ways was: Dom, 1 Dec, evening. Museum is the framed piece, which was "Framed Wood".
// On 2 Dec its line came back over its size, and the switch, Acrylic | Museum, over the slider, the two one control;
// the slider, the piece's words and the row under it share one right edge, 388 from the column's left; the plain white button is at Apple's Buy
// measures wherever it is drawn; a store's back chevron begins where its name begins; Gallery's wall is darker.)
// (Read's Book Store has two faces, chosen by one control of two parts in the middle of its bar: Dom, 1 Dec,
// "Book Store to have Home toggle (our books without titles like in the ArtStore) + Catalog. Catalog = Images
// w/ info beneath… This design system is consistent throughout the product", and "Increase size of Books we
// love title". Home, which it opens on, is Shrug's four books as their photographs with nothing written on
// them; Catalog is the shelf Read opened on until then, under two titles of one size. What held that shelf
// holds it on Catalog; Home, the control, its keyboard, the way back to the face a book was opened from and
// the address of each are held with it.)
//   node store-window.cjs http://127.0.0.1:4273/
const A = require('./lib.cjs')
const INK = require('./ink.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  const WIN = (app) => `.wf[data-app="${app}"]`
  const frameOf = (p, app) => p.frameLocator(`${WIN(app)} iframe.storewin__frame`)
  /** What a store's bar says: its name (starred when it is on its front) or, off its front, the way back that
   * stands in its place, as it is read out; its line; and a balance, if there were one (there is none). */
  const bar = (p, app) =>
    p.evaluate((W) => {
      const w = document.querySelector(W)
      const name = w.querySelector('.storebar__name')
      return {
        name: name ? `${name.textContent.trim()}${name.getAttribute('aria-current') ? '*' : ''}` : null,
        back: w.querySelector('.storeback')?.textContent.trim() ?? null,
        says: w.querySelector('.storebar__says')?.textContent.trim() ?? null,
        wallet: w.querySelector('.storebar__wallet')?.textContent.trim() ?? null,
        label: w.querySelector('.storebar__wallet')?.getAttribute('aria-label') ?? null,
      }
    }, WIN(app))
  /** The product's button, back to its own word after “Added”, which it says once the thing is in the cart (Dom, 8 Dec:
   * nothing opens, and the page that put it there says so at its own button: Product.tsx) until the pointer comes back
   * over it (Dom, 9 Dec): lib.cjs, `unAdded`. */
  const unAdded = A.unAdded
  /** Where the frame is, and whether what it shows is taller or wider than the window gives it. */
  const inFrame = (p, app) =>
    p.evaluate((W) => {
      const f = document.querySelector(`${W} iframe.storewin__frame`)
      const s = f.contentDocument.scrollingElement
      return { path: f.contentWindow.location.pathname, search: f.contentWindow.location.search, over: s.scrollHeight - f.contentWindow.innerHeight, wide: s.scrollWidth - f.contentWindow.innerWidth }
    }, WIN(app))
  const sizeOf = (p, app) => p.evaluate((W) => { const r = document.querySelector(W).getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}` }, WIN(app))
  const front = (p) => p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app ?? null)
  const openApp = async (p, app) => {
    await p.locator(`.dock [data-dock-app="${app}"]`).click()
    await p.waitForSelector(`${WIN(app)}[data-open]`, { timeout: 20000 })
    await p.waitForTimeout(500)
  }
  // (a list to choose from, the country at checkout, is said as the one that is chosen: lib.cjs, `said`)
  const words = (f, sel = '.ui-col') => f.locator(sel).first().evaluate(A.said)
  /** Checkout, as it stands in a store's frame: its parts, its one sum, its buttons and its fields (lib.cjs, `checkout`). */
  /** Log In, from the desk's menu bar, as someone new: an email, the six digits its inbox was sent (every address
   * is proved before a number is asked: Dom, 1 Dec), a number, six digits, a name. */
  const logInNew = async (p, email, phone, name) => {
    if (!(await p.locator('.account').count())) await p.locator('.menubar__login').click()
    await p.locator('.account input[type=email]').fill(email)
    await p.keyboard.press('Enter')
    await p.waitForTimeout(900)
    await p.keyboard.type('246810')
    await p.waitForTimeout(1500)
    await p.keyboard.type(phone)
    await p.keyboard.press('Enter')
    await p.waitForTimeout(900)
    await p.keyboard.type('246810')
    await p.waitForTimeout(1500)
    await p.keyboard.type(name)
    await p.locator('.account__go').click()
    await p.waitForTimeout(1500)
  }
  /** …and as someone on the list: their inbox, then a number, then the name Shrug has for them. */
  const logInLP = async (p, email, phone) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account input[type=email]').fill(email)
    await p.keyboard.press('Enter')
    await p.waitForTimeout(900)
    await p.keyboard.type('246810')
    await p.waitForTimeout(1500)
    await p.keyboard.type(phone)
    await p.keyboard.press('Enter')
    await p.waitForTimeout(900)
    await p.keyboard.type('246810')
    await p.waitForTimeout(1500)
    await p.locator('.account__go').click()
    await p.waitForTimeout(1500)
  }
  /** What the desk's own sheet says of whoever is logged in, row by row. */
  const sheet = async (p) => {
    if (!(await p.locator('.account').count())) await p.locator('.menubar__login').click()
    await p.waitForTimeout(400)
    const rows = await p.evaluate(() => [...document.querySelectorAll('.account__row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()).join(' | '))
    await p.keyboard.press('Escape')
    await p.waitForTimeout(300)
    return rows
  }
  /** My VIP's frame, on My VIP's own page: there is no pack to open any more (Dom, 26 Nov), so this is where
   * it opens for anyone logged in. Says whether anything of a pack is in it. */
  const home0 = async (p) => {
    const f = frameOf(p, 'myvip')
    await f.locator('.mc').first().waitFor({ timeout: 20000 })
    await p.waitForTimeout(600)
    return f.locator('body').evaluate(() => ({ pack: !!document.querySelector('#stage, #pack, #ripBtn'), fields: document.querySelectorAll('#email, #code').length }))
  }
  /** The name on a member's card, against its window (ink.cjs; the section at the foot of this file says what is held, and why):
   * whether its ink is 14 clear of the window's line at its left and under it, no nearer at its right, and its lines apart. */
  const ROOM = 14
  const clear = (m, lines) => !!m && m.face === 'Oswald' && m.left >= ROOM - 2 && m.left <= ROOM + 2 && m.under >= ROOM - 1.5 && m.under <= ROOM + 1 && m.right >= ROOM - 2 && m.over >= ROOM && (m.between === null || m.between >= m.size * 0.07) && (lines === undefined || m.lines.length === lines)
  const roomOf = (m) => (m ? `${m.lines.join(' / ')} at ${m.size}: left ${m.left}, right ${m.right}, under ${m.under}, between ${m.between ?? 'n/a'}` : 'no card')
  /** Whether every way to pay is in sight in the column they are in: none of them under its foot, to be scrolled to. */
  const paysInSight = (f) =>
    f.locator('.ui-col').first().evaluate((col) => {
      const c = col.getBoundingClientRect()
      const buttons = [...col.querySelectorAll('.ui-btn')].filter((b) => b.getClientRects().length > 0)
      return buttons.length > 0 && buttons.every((b) => { const r = b.getBoundingClientRect(); return r.top >= c.top - 1 && r.bottom <= c.bottom + 1 })
    })

  /** The books that are somebody else's, which Shrug likes and shows after its own (Dom, 1 Dec: "we want to link
   * out to Amazon links for a handful of the books that we've shot that we love"): each, and who it is by. */
  const LOVED = [['Zero to One', 'Peter Thiel with Blake Masters', '0804139296'], ['The Almanack of Naval Ravikant', 'Eric Jorgenson', '1544514212'], ['The Anthology of Balaji', 'Eric Jorgenson', '1544542917'], ['Read Write Own', 'Chris Dixon', '0593731387'], ['The Messy Middle', 'Scott Belsky', '0735218072'], ['Secrets of Sand Hill Road', 'Scott Kupor', '059308358X'], ['Measure What Matters', 'John Doerr', '0525536221'], ['The Beginning of Infinity', 'David Deutsch', '0143121359'], ['The Everything Store', 'Brad Stone', '0316219266'], ['Who Is Michael Ovitz?', 'Michael Ovitz', '1591845548'], ['Runnin’ Down a Dream', 'Bill Gurley', '0593799666'], ['Life at the Speed of Play', 'Mark Pincus', '0063352575'], ['Incorruptible', 'Eric Ries', 'B0FWZZBPZB'],
    // (the twenty-eight of Dom's folder of 3 Dec. The 1% Diary is not sold on Amazon, and so has no number: "Check for Amazon links - if they
    // don't exist… you can just avoid adding any button")
    ['Breakfast with Pops', 'Adam Draper and William Henry Draper III', 'B0CW1GLH1X'], ['What You Do Is Who You Are', 'Ben Horowitz', '0062871331'], ['The Hard Thing About Hard Things', 'Ben Horowitz', '0062273205'], ['Pattern Breakers', 'Mike Maples, Jr. and Peter Ziebelman', '1541704355'], ['The Power Law', 'Sebastian Mallaby', '052555999X'], ['Return to the Little Kingdom', 'Michael Moritz', '1590202813'], ['Jony Ive', 'Leander Kahney', '159184617X'], ['The Book of Elon', 'Eric Jorgenson', '1544550758'], ['Steve Jobs', 'Walter Isaacson', '1451648537'], ['Shop Different', 'Ron Johnson with Zander Nethercutt', '0063456958'], ['Built to Grow', 'Stephanie Friedman', '195395362X'], ['High Growth Handbook', 'Elad Gil', '1732265100'], ['The Singularity Is Near', 'Ray Kurzweil', '0143037889'], ['The Score Takes Care of Itself', 'Bill Walsh with Steve Jamison and Craig Walsh', '1591843472'], ['The Launch Pad', 'Randall Stross', '1591846587'], ['The Diversity Myth', 'David O. Sacks and Peter A. Thiel', '0945999763'], ['Unicorn Team', 'Jen Kem', '1401980279'], ['How to Create a Mind', 'Ray Kurzweil', '0143124048'], ['Cinema Speculation', 'Quentin Tarantino', '0063112582'], ['Founders at Work', 'Jessica Livingston', '1430210788'], ['The 1% Diary', 'The Diary Of A CEO', ''], ['The Book With No Pictures', 'B.J. Novak', '0803741715'], ['#GIRLBOSS', 'Sophia Amoruso', '039916927X'], ['Virgil Abloh: Figures of Speech', 'Virgil Abloh', '1636810748'], ['The Lean Startup', 'Eric Ries', '0307887898'], ['So Good They Can’t Ignore You', 'Cal Newport', '1455509124'], ['The Creative Act', 'Rick Rubin', '0593652886'], ['Steve Jobs in Exile', 'Geoffrey Cain', '0593716698']]
  /** The books of theirs that have a second photograph (the folder of 3 Dec had one more of each), and the one with no line and no way out. */
  const TWO_SHOTS = ['Zero to One', 'Read Write Own', 'Built to Grow']
  const NO_AMAZON = ['The 1% Diary']
  /** What each one's page says of it under who it is by (Dom, 1 Dec: "use the short description of the book found on
   * Amazon"): the store's own lines, read from where it keeps them (store/shared/loved.ts), by the name each book
   * is kept under there ("the-messy-middle"). */
  const LOVED_LINES = A.kept('loved', 'LOVED_LINES')
  const lovedId = (name) => name.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  /** Shrug's own four, and what each one's page says of it (Dom, 1 Dec; store/shared/books.ts): by its name, and where its page is. */
  const OURS = [['Chromatic', 'chromatic'], ['Build the Future', 'build-the-future'], ['In Plain Sight', 'in-plain-sight'], ['WS Catalog', 'catalog']]
  const BOOK_LINES = A.kept('books', 'BOOK_LINES')
  /** Read's Book Store on Catalog, as its two shelves stand: the title over the first list and the books of that list, the title after it, and the books of the list under that. Of each book: its name, the line under it, what its cover is marked with, where it is in its list, and what is on its cover. Of each title: what it says, what it is, how large it is set, and whether it names its list. */
  const bookStore = (p) =>
    p.evaluate((W) => {
      const w = document.querySelector(W)
      const lists = [...w.querySelectorAll('ol.bk-shelf')]
      const said = (ol) => [...(ol?.querySelectorAll('.bk-open') ?? [])].map((el) => ({ name: el.querySelector(':scope > b').textContent, under: el.querySelector(':scope > small').textContent, tab: el.querySelector('.bk-tab')?.textContent.trim() ?? null, nth: el.querySelector('.sr-only')?.textContent.replace(/\s+/g, ' ').trim() ?? null, cover: el.querySelector('.bk-cover img') ? 'a photograph' : (el.querySelector('.bk-drawn')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null), photo: el.querySelector('.bk-cover img') ? (el.querySelector('.bk-cover img').currentSrc || el.querySelector('.bk-cover img').src).split('/').pop().replace(/(-s|-l)?\.webp$/, '') : null, ships: !!el.querySelector('.bk-ships') }))
      const title = (id, list) => { const head = w.querySelector(`#${id}`); const set = head ? getComputedStyle(head) : null; return head ? { says: head.textContent.trim(), is: head.tagName, size: set.fontSize, weight: set.fontWeight, family: set.fontFamily.split(',')[0].replace(/["']/g, ''), names: list?.getAttribute('aria-labelledby') === id, over: !!list && list.getBoundingClientRect().top >= head.getBoundingClientRect().bottom } : null }
      const first = title('bk-ours', lists[0])
      const head = w.querySelector('#bk-loved')
      return { face: w.querySelector('.bk-main')?.dataset.face ?? null, lists: lists.length, ours: said(lists[0]), theirs: said(lists[1]), first, head: head ? { ...title('bk-loved', lists[1]), after: !!(lists[0].compareDocumentPosition(head) & 4) && !!lists[1] && !!(head.compareDocumentPosition(lists[1]) & 4) && head.getBoundingClientRect().top >= lists[0].getBoundingClientRect().bottom && lists[1].getBoundingClientRect().top >= head.getBoundingClientRect().bottom } : null, name: [...w.querySelectorAll('.bk-open > b')].map((b) => getComputedStyle(b).fontSize)[0] ?? null }
    }, WIN('books'))
  /** Read's Book Store on Home, the face it opens on: what its list is called, every word written in it (there are
   * none), and of each book on it: the name it is read out by, what is written on it, what marks it (a tab, a name,
   * a line: none), whether its photograph has arrived and which it is, whether its tile is the photograph's own
   * shape, and where the tile is and how large. Null where the Book Store is not on Home. */
  const homeOf = (p) =>
    p.evaluate(async (W) => {
      const w = document.querySelector(W)
      const list = w.querySelector('.bk-main[data-face="home"] ol.bk-home')
      if (!list) return null
      const tiles = [...list.querySelectorAll('button.bk-photo')]
      tiles.forEach((tile) => { const img = tile.querySelector('img'); if (img) img.loading = 'eager' })
      await Promise.all(tiles.map((tile) => { const img = tile.querySelector('img'); return !img || img.complete ? null : new Promise((done) => { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); setTimeout(done, 8000) }) }))
      return { named: list.getAttribute('aria-label'), written: list.innerText.replace(/\s+/g, ' ').trim(), others: w.querySelectorAll('.bk-main :is(.bk-open, .bk-tab, .bk-head, .bk-ships)').length, books: tiles.map((tile) => { const img = tile.querySelector('img'); const r = tile.getBoundingClientRect(); return { name: tile.getAttribute('aria-label'), says: tile.innerText.trim(), marks: tile.querySelectorAll('.bk-tab, b, small, .bk-drawn').length, alt: img?.getAttribute('alt') ?? null, there: !!img && img.complete && img.naturalWidth > 300, src: img ? (img.currentSrc || img.src).split('/').pop().replace(/(-s|-l)?\.webp$/, '') : null, own: !!img && Math.abs(r.width / r.height - img.naturalWidth / img.naturalHeight) < 0.02, wide: Math.round(r.width), tall: Math.round(r.height), top: Math.round(r.top), round: getComputedStyle(tile).borderTopLeftRadius } }) }
    }, WIN('books'))
  /** The control in the middle of Read's bar, if it is there: what it is called, its parts (the one picked starred),
   * which of them the Tab key stops on, which has the keyboard, how far its middle is from the window's and from
   * the bar's, how it is drawn (the track, a part, the lit segment, and whether that is under the part picked),
   * and what the part picked says it changes: the panel, what that is, whether the part names it, and its face. */
  const partsOf = (p) =>
    p.evaluate((W) => {
      const w = document.querySelector(W)
      const list = w.querySelector('.ss-window__bar [role="tablist"]')
      if (!list) return null
      const tabs = [...list.querySelectorAll('[role="tab"]')]
      const on = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true')
      const lit = list.querySelector('.storeparts__lit')
      const r = list.getBoundingClientRect()
      const wr = w.getBoundingClientRect()
      const br = w.querySelector('.ss-window__bar').getBoundingClientRect()
      const set = getComputedStyle(list)
      const panel = on ? document.getElementById(on.getAttribute('aria-controls')) : null
      return { named: list.getAttribute('aria-label'), says: tabs.map((tab) => `${tab.textContent.trim()}${tab === on ? '*' : ''}`).join(' | '), stops: tabs.filter((tab) => tab.tabIndex === 0).map((tab) => tab.textContent.trim()).join(' | '), keyboard: tabs.includes(document.activeElement) ? document.activeElement.textContent.trim() : null, middle: Math.round((r.left + r.right) / 2 - (wr.left + wr.right) / 2), level: Math.round((r.top + r.bottom) / 2 - (br.top + br.bottom) / 2), track: `${set.backgroundColor} ${set.borderTopLeftRadius}`, part: `${Math.round(tabs[0].getBoundingClientRect().height)} ${getComputedStyle(tabs[0]).fontSize}`, lit: lit ? `${getComputedStyle(lit).backgroundColor} ${getComputedStyle(lit).borderTopLeftRadius}` : null, under: lit && on ? Math.round(lit.getBoundingClientRect().left - on.getBoundingClientRect().left) : null, panel: panel ? { is: panel.getAttribute('role'), named: panel.getAttribute('aria-labelledby') === on.id, face: panel.dataset.face ?? null, here: w.contains(panel) && !panel.closest('[hidden]') } : null }
    }, WIN('books'))
  /** Turns Read's Book Store to one of its two faces, by its control. */
  const toFace = async (p, face) => {
    await p.locator(`${WIN('books')} .ss-window__bar [role="tab"][data-part="${face}"]`).click()
    await p.waitForSelector(`${WIN('books')} .bk-main[data-face="${face}"] ${face === 'home' ? 'button.bk-photo' : '.bk-open'}`, { timeout: 20000 })
    await p.waitForTimeout(450)
  }
  /** Whether the second list is the forty-one, in their order, each with who it is by under its name, its place among the forty-one said, and nothing on its cover of how it stands. */
  const lovedAll = (store) => store.theirs.length === LOVED.length && LOVED.every(([name, by], i) => store.theirs[i].name === name && store.theirs[i].under === by && store.theirs[i].nth === `${i + 1} of ${LOVED.length}` && store.theirs[i].tab === null && !store.theirs[i].ships)
  /** The page of a book that is somebody else's, in the frame: what its column says, who it is by, the link where its button would be, and whether anything of a price or an order is on it. */
  const theirPage = (frame) =>
    frame.locator('.ui-col').first().evaluate((col) => {
      const a = col.querySelector('a.ui-btn')
      const u = a ? new URL(a.href) : null
      const under = col.querySelector('.ui-name h1')?.nextElementSibling
      // (what the book is, under who it is by: its words, and how they are set)
      const about = col.querySelector('.ui-name .ui-about')
      const set = about ? getComputedStyle(about) : null
      const tall = about ? about.getBoundingClientRect().height / parseFloat(set.lineHeight) : 0
      const rest = about ? col.innerText.replace(about.innerText, '') : col.innerText
      return { says: col.innerText.replace(/\s*\n\s*/g, ' | '), name: col.querySelector('.ui-name h1')?.textContent ?? null, by: under?.matches('.ui-by') ? under.textContent : null, about: about ? { says: about.textContent, is: about.tagName, after: about.previousElementSibling?.matches('.ui-by') ? 'by' : (about.previousElementSibling?.tagName ?? null), type: set.fontSize, lead: +(parseFloat(set.lineHeight) / parseFloat(set.fontSize)).toFixed(2), lines: Math.round(tall), perLine: Math.round(about.textContent.length / Math.max(1, Math.round(tall))) } : null, link: a ? { says: a.textContent.trim(), site: `${u.protocol}//${u.hostname}${u.pathname}`, asks: u.search, tab: a.target, rel: a.rel.split(/\s+/).sort().join(' ') } : null, others: col.querySelectorAll('button, .ui-btn:not(a), input, select, textarea').length, sums: col.querySelectorAll('.ui-card.rows, .ui-own, .ui-qty, .ui-promo, .ui-range, .ui-badge, .co-sum').length, money: /\$\d|\bpoints?\b|shipping|pre-order|sold out|free\b/i.test(rest) }
    })
  /** Whether that page is the book's, with the way to Amazon and nothing of a price: its name, "by" whoever under it, what the book is (its line, where the store has one), and one link, "Go to Amazon" (Dom, 2 Dec; it was "Purchase on Amazon"), which opens in a tab of its own, with no way back to this page, on the book's own page on Amazon (amazon.com/dp/ and Amazon's number for it: Dom, 1 Dec. It was a search of Amazon's books until then). */
  const elsewhere = (page, name, by) => { const said = LOVED_LINES[lovedId(name)]; const dp = LOVED.find(([book]) => book === name)?.[2]; return !!page && !!dp && page.name === name && page.by === `by ${by}` && !!page.link && page.link.says === 'Go to Amazon (opens in a new tab)' && page.link.site === `https://www.amazon.com/dp/${dp}` && page.link.asks === '' && page.link.tab === '_blank' && page.link.rel === 'noopener noreferrer' && page.others === 0 && page.sums === 0 && !page.money && (page.about?.says ?? '') === (said ?? '') && page.says === [name, `by ${by}`, ...(said ? [said] : []), 'Go to Amazon', '(opens in a new tab)'].join(' | ') }
  /** A book's photograph on its own page, against the tile it is in: which it is, whether it has arrived, whether it fills the tile from edge to edge, whether the tile's height at least is filled, whether the book's cover (the box the store keeps for it) is whole in the tile, and whether the photograph's own light is behind it. */
  const lovedShot = (frame) =>
    frame.locator('.ui-media').evaluate((fig) => {
      const img = fig.querySelector('.ui-media-pic')
      const t = fig.getBoundingClientRect()
      const r = img.getBoundingClientRect()
      const cs = getComputedStyle(img)
      const n = (name) => parseFloat(cs.getPropertyValue(name))
      const box = { left: r.left + (n('--cx') - n('--bw') / 2) * r.width, right: r.left + (n('--cx') + n('--bw') / 2) * r.width, top: r.top + (n('--cy') - n('--bh') / 2) * r.height, foot: r.top + (n('--cy') + n('--bh') / 2) * r.height }
      return { src: (img.currentSrc || img.src).split('/').pop().replace(/(-s|-l)?\.webp$/, ''), loaded: img.complete && img.naturalWidth > 300, about: img.classList.contains('about'), tile: `${Math.round(t.width)}x${Math.round(t.height)}`, fills: r.left <= t.left + 0.5 && r.right >= t.right - 0.5 && r.top <= t.top + 0.5 && r.bottom >= t.bottom - 0.5, tall: r.top <= t.top + 0.5 && r.bottom >= t.bottom - 0.5, spare: Math.round(Math.max(0, r.left - t.left)), whole: box.left >= t.left + 4 && box.top >= t.top + 4 && box.right <= t.right - 4 && box.foot <= t.bottom - 4, unstretched: Math.abs(r.width / r.height - img.naturalWidth / img.naturalHeight) < 0.01, soft: !!fig.querySelector('.ui-media-bg'), dots: fig.querySelectorAll('.ui-dots button').length }
    })
  /** The row at the foot of a piece's page: its price and how it stands at the left, and its button at the right. */
  const ownRow = (frame) => frame.locator('.ui-own').evaluate((row) => { const b = row.querySelector('.ui-btn'); const says = row.querySelector('.ui-own__says'); const r = row.getBoundingClientRect(); const br = b.getBoundingClientRect(); const sr = says.getBoundingClientRect(); const word = document.createRange(); word.selectNodeContents(b); return { says: says.innerText.replace(/\s+/g, ' ').trim(), button: b.textContent.trim(), tall: Math.round(br.height), wide: Math.round(br.width), word: word.getBoundingClientRect().width, pad: [getComputedStyle(b).paddingLeft, getComputedStyle(b).paddingRight].join(' '), type: getComputedStyle(b).fontSize, atRight: Math.abs(r.right - br.right) <= 1, atLeft: Math.abs(sr.left - r.left) <= 1, beside: sr.right <= br.left && Math.abs((sr.top + sr.bottom) / 2 - (br.top + br.bottom) / 2) <= 2, room: Math.round(r.width), firm: +getComputedStyle(says.querySelector('b') ?? says).fontWeight, ink: getComputedStyle(says.querySelector('b') ?? says).color, quiet: getComputedStyle(says.querySelector('span') ?? says).color, look: { bg: getComputedStyle(b).backgroundColor, image: getComputedStyle(b).backgroundImage, words: getComputedStyle(b).color, glass: getComputedStyle(b).backdropFilter, light: document.documentElement.getAttribute('data-look') === 'light' } } })

  /** The way to Amazon on a book's page, as it is drawn: its words, how tall it is and in what type, how wide against the column, where it stands in the column, and its colors, with whether the page is drawn light. */
  const outButton = (frame) => frame.locator('.ui-col a.ui-btn').evaluate((b) => { const col = b.closest('.ui-col'); const r = b.getBoundingClientRect(); const c = col.getBoundingClientRect(); const pad = parseFloat(getComputedStyle(col).paddingLeft) || 0; const set = getComputedStyle(b); const word = document.createRange(); word.selectNodeContents(b.childNodes[0]); return { says: b.childNodes[0].textContent.trim(), plain: b.classList.contains('plain'), tall: Math.round(r.height), type: set.fontSize, wide: Math.round(r.width), word: word.getBoundingClientRect().width, pad: [set.paddingLeft, set.paddingRight].join(' '), room: Math.round(c.width), atLeft: Math.abs(r.left - (c.left + pad)) <= 1, look: { bg: set.backgroundColor, image: set.backgroundImage, words: set.color, glass: set.backdropFilter, light: document.documentElement.getAttribute('data-look') === 'light' } } })

  /** The way back in a store's bar, pressed. */
  const goBack = (p, app) => p.locator(`${WIN(app)} .storeback`).click()
  /** My VIP, on what is a member's: their card, orders and address, the store's own page in a frame. It is
   * behind My VIP's cog since the window became a store itself (Dom, 1 Dec; myvip.cjs holds the store): the
   * window is opened if it is not, and someone logged in presses the cog. Someone who is not has no cog (Dom, 2
   * Dec: "The cog should only show if they're logged in"), and is sent to that page as a store's receipt sends
   * them, by its address (`?open=vip&at=settings`). Where the window is on that page already, it is left there. */
  const yoursOf = async (p) => {
    const M = WIN('myvip')
    if (!(await p.locator(`${M}[data-open]`).count())) await openApp(p, 'myvip')
    await p.waitForSelector(`${M} .mv-hello, ${M} .mv-cart, ${M} .storeback`, { timeout: 20000 })
    if (await p.locator(`${M} .mv-cog`).count()) await p.locator(`${M} .mv-cog`).click()
    else if (!(await p.locator(`${M} .storeback`).count())) await p.evaluate(() => window.shrugDesk.open('yours'))
    await p.waitForSelector(`${M} iframe.storewin__frame`, { timeout: 20000 })
    await p.waitForTimeout(400)
  }

  // ================= Own (the art), to a visitor: six pieces, in dollars, and nothing else of the store's
  let t = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' }))
  let p = t.page
  await p.waitForTimeout(1600)
  await openApp(p, 'store')
  let f = frameOf(p, 'store')
  await f.locator('.ui-prod').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(400)
  let b = await bar(p, 'store')
  let at = await inFrame(p, 'store')
  const named = (p, app) => p.locator(WIN(app)).getAttribute('aria-label')
  check('Own opens 1120 by 720 on its own room of the store: its name in the bar and on its window, no line of words in the bar’s middle (the control of its three faces is there, held below), and no balance for a visitor', (await sizeOf(p, 'store')) === '1120x720' && b.name === 'Own*' && (await named(p, 'store')) === 'Own' && b.says === null && b.wallet === null && at.path === '/vip/store/' && at.search === '?k=art', JSON.stringify({ b, at, named: await named(p, 'store') }))
  const art = await f.locator('body').evaluate(() => ({ own: !!document.querySelector('.ui-top'), demo: !!document.querySelector('.demo'), pack: !!document.querySelector('#stage'), names: [...document.querySelectorAll('.ui-prod')].map((el) => el.getAttribute('aria-label') ?? ''), written: [...document.querySelectorAll('.ui-prod')].map((el) => el.innerText.replace(/\s+/g, ' ').trim()), caps: document.querySelectorAll('.ui-prod-cap').length, tips: document.querySelectorAll('.ui-prod[title], .ui-prod [title]').length, flush: [...document.querySelectorAll('.ui-prod')].every((el) => { const a = el.getBoundingClientRect(); const b = el.querySelector('.ui-prod-pic').getBoundingClientRect(); return Math.abs(a.height - b.height) < 1 && Math.abs(a.width - b.width) < 1 }) }))
  const PIECES = ['America Must Win', 'Becoming Steve Jobs', 'Outatime', 'Return of the Jedi', 'Tesla Flying', 'An Extraordinary Life']
  /** …and the new pieces after them (store/shared/new-art.ts: Dom, 1 Dec, late), and the one of them in the .VIP Private Collection, which is not sold (store/shared/collection.ts) */
  const ALL_ART = [...PIECES, ...Object.values(A.kept('new-art', 'NEW_ART'))]
  const PRIVATE_PIECE = A.kept('collection', 'PRIVATE_COLLECTION').piece
  // (No price is said on the shelf, Dom 27 Nov: a piece says its price on its own page, which is looked at below)
  // (Each piece is sold two ways, on acrylic and framed, each a product: the shelf shows a piece once. And nothing
  // is said of how many there are or are left: Dom, 30 Nov, "Remove 50 of 50 left from ArtStore completely")
  const linked = []
  for (const name of ALL_ART) linked.push(await f.getByRole('link', { name, exact: true }).count())
  check('it opens straight on its pieces, the six and then the twenty-nine that came after them (Dom, 1 Dec, late), with no pack before them, each once: each is a link that a screen reader is told is its piece, by the names Shrug gives them (the sixth is An Extraordinary Life since 1 Dec; it went by its number until then), with nothing said of how many there are or are left, of a price, or of which way it is made', !art.pack && art.names.length === ALL_ART.length && ALL_ART.every((name, i) => art.names[i] === name) && linked.every((n) => n === 1) && art.names.every((n) => !/\$\d/.test(n) && !/left|edition|acrylic|framed|museum/i.test(n)), JSON.stringify({ names: art.names, linked }))
  // (Dom, 1 Dec, evening: "Remove names from front page of Art store". Each had its name under it until then)
  check('no name is written on Own’s front: a tile is its artwork and nothing else, with nothing written under it or over it and no tooltip, and the link is its picture and no taller', art.written.length === ALL_ART.length && art.written.every((said) => said === '') && art.caps === 0 && art.tips === 0 && art.flush, JSON.stringify({ written: art.written, caps: art.caps, tips: art.tips, flush: art.flush }))
  // All six have their pictures (five Dom's photographs of 26 Nov, the sixth his two of 1 Dec). On the shelf each piece is its artwork, flat and
  // whole, and never its photograph as an object on white (Dom, 30 Nov: "Use full image on the view all ArtStore
  // page. No renders out there"): the tile is the artwork's own shape, so nothing of it is cut off and nothing
  // is left round it, and the tiles of a row are one height
  const artShelf = await f.locator('.ui-prod').evaluateAll((tiles) => tiles.map((tile) => { const img = tile.querySelector('.ui-prod-pic img'); const box = tile.querySelector('.ui-prod-pic').getBoundingClientRect(); return img ? { src: (img.currentSrc || img.src).split('/').pop().replace(/(-s|-l)?\.webp$/, ''), loaded: img.complete && img.naturalWidth > 300, whole: Math.abs(box.width / box.height - img.naturalWidth / img.naturalHeight) < 0.03, top: Math.round(box.top), tall: Math.round(box.height), left: Math.round(box.left), right: Math.round(box.right) } : null }))
  check('each piece has its artwork on the shelf (not the photograph of the piece on white, nor of it framed), each whole in a tile of its own shape; each new piece the first of its files, its artwork', artShelf.length === ALL_ART.length && artShelf.slice(6).every((x, i) => x && x.src === `art-${ALL_ART[i + 6].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}-1`) && artShelf.slice(0, 5).every((x) => x && /^art-[a-z-]+-3$/.test(x.src) && x.whole && x.loaded) && !!artShelf[5] && artShelf[5].src === 'art-an-extraordinary-life-1' && artShelf[5].whole && artShelf[5].loaded && new Set(artShelf.map((x) => x.src)).size === ALL_ART.length, JSON.stringify(artShelf))
  check('the tiles of a row are one height, and no two pieces are the same shape for it', artShelf.slice(0, 5).every((x) => artShelf.filter((y) => y && y.top === x.top).every((y) => Math.abs(y.tall - x.tall) <= 2)) && new Set(artShelf.slice(0, 5).map((x) => x.top)).size >= 2, JSON.stringify(artShelf))
  {
    // (the room the names took is the pictures': a row begins as far under the one over it as a tile is from the one beside it)
    const first = artShelf.filter((x) => x.top === artShelf[0].top)
    const next = artShelf.find((x) => x.top > artShelf[0].top)
    const down = next ? next.top - (artShelf[0].top + artShelf[0].tall) : null
    const across = first.length > 1 ? first[1].left - first[0].right : null
    // (Own opens one piece to a row since 9 Dec, each the window's full width, so a row has no air along it: the rows
    // stand the air of a row apart, Mosaic.tsx's 20)
    check('with no names between them the rows stand as near each other as the tiles of a row do', down !== null && Math.abs(down - (across ?? 20)) <= 1 && down <= 24, JSON.stringify({ down, across }))
  }

  // ---- a piece's page (Dom, 1 Dec, evening): its size under its name, and a slider, VIP | Acrylic | Museum, where
  // the switch between its two ways was. "Use a scrolling bar (acrylic, museum) inside the product checkout page,
  // drag the bar like a volume slider. Moving from left to right changes all three photos. You hit the middle for
  // acrylic, and the end at museum. 0-$500 is the rough scale so you hit the $150 early-ish, and the price goes
  // above the slider when it 'locks' onto a price point. Buy button appears once they've slid to a price. Replace
  // size for description. Remove description. Keep the photo switchers. Only when you hover over it do the arrows
  // appear. VIP | Acrylic | Museum. Starts on the first image and the slider"
  /** What the store says is in each piece (store/shared/art.ts): its page in Own does not say it any more. */
  const ART_LINES = A.kept('art', 'ART_LINES')
  /** A piece's page, as it stands: its slider (what it is to a screen reader; the stop it is on; how far along its
   * travel the thumb is, from 0 to 1; how it is drawn; the price over the thumb and where that is; the words
   * under it and where each stands), the row under the slider and its button, what is under the piece's name,
   * everything its column says, and its pictures: each stop's layer, how much of it is seen and which picture it
   * is, with the dots and the arrows there are. */
  const pieceNow = (frame) =>
    frame.locator('.ui-main').evaluate((main) => {
      const col = main.querySelector('.ui-col')
      const slide = col.querySelector('.ui-slide')
      const run = slide.querySelector('.ui-slide__run').getBoundingClientRect()
      const thumbEl = slide.querySelector('.ui-slide__thumb')
      const thumb = thumbEl.getBoundingClientRect()
      const track = slide.querySelector('.ui-slide__track').getBoundingClientRect()
      const fill = slide.querySelector('.ui-slide__fill').getBoundingClientRect()
      const priceEl = slide.querySelector('.ui-slide__price')
      const price = priceEl?.getBoundingClientRect()
      const mid = (r) => (r.left + r.right) / 2
      const travel = run.width - thumb.width
      const along = (x) => +((x - run.left - thumb.width / 2) / travel).toFixed(3)
      const own = col.querySelector('.ui-own')
      const fig = main.querySelector('.ui-media')
      return {
        is: thumbEl.getAttribute('role'), named: thumbEl.getAttribute('aria-label'), range: `${thumbEl.getAttribute('aria-valuemin')}-${thumbEl.getAttribute('aria-valuemax')}`, now: thumbEl.getAttribute('aria-valuenow'), text: thumbEl.getAttribute('aria-valuetext'), tab: thumbEl.tabIndex,
        on: slide.dataset.on ?? null, held: slide.hasAttribute('data-held'), at: along(mid(thumb)), top: Math.round(slide.getBoundingClientRect().top),
        thumb: { wide: Math.round(thumb.width), tall: Math.round(thumb.height), round: getComputedStyle(thumbEl).borderTopLeftRadius, inside: thumb.left >= run.left - 0.5 && thumb.right <= run.right + 0.5, moves: getComputedStyle(thumbEl).transitionDuration },
        track: { tall: Math.round(track.height), wide: Math.round(track.width), share: +(track.width / col.clientWidth).toFixed(3), clear: Math.round(col.getBoundingClientRect().right - track.right), filled: Math.round(fill.right - mid(thumb)) },
        said: [...col.querySelectorAll('.ui-name > .ui-said, .ui-name > .ui-size')].map((el) => { const r = el.getBoundingClientRect(); const ink = document.createRange(); ink.selectNodeContents(el); return { box: Math.round(r.right - track.right), ink: Math.round(ink.getBoundingClientRect().right - track.right) } }),
        price: priceEl ? { says: priceEl.textContent, type: getComputedStyle(priceEl).fontSize, off: Math.round(mid(price) - mid(thumb)), over: price.bottom <= thumb.top + 1, inside: price.left >= run.left - 0.5 && price.right <= run.right + 0.5, rises: getComputedStyle(priceEl).animationName } : null,
        words: [...slide.querySelectorAll('.ui-slide__words span')].map((el) => { const r = el.getBoundingClientRect(); return { says: el.textContent, left: Math.round(r.left - run.left), right: Math.round(run.right - r.right), mid: along(mid(r)), lit: el.classList.contains('on'), under: r.top >= track.bottom } }),
        row: own ? { says: own.querySelector('.ui-own__says')?.innerText.replace(/\s+/g, ' ').trim() ?? null, button: own.querySelector('.ui-btn')?.textContent.trim() ?? null, under: own.getBoundingClientRect().top >= slide.getBoundingClientRect().bottom, left: Math.round(own.getBoundingClientRect().left - track.left), right: Math.round(own.getBoundingClientRect().right - track.right), end: own.querySelector('.ui-btn') ? Math.round(own.querySelector('.ui-btn').getBoundingClientRect().right - track.right) : null, below: Math.round(own.getBoundingClientRect().top - slide.querySelector('.ui-slide__words').getBoundingClientRect().bottom) } : null,
        ways: [...col.querySelectorAll('.ui-ways button')].map((el) => `${el.textContent}${el.getAttribute('aria-pressed') === 'true' ? '*' : ''}`).join(','),
        waysAre: col.querySelector('.ui-ways') ? `${col.querySelector('.ui-ways').getAttribute('role')}: ${col.querySelector('.ui-ways').getAttribute('aria-label')}` : null,
        waysOver: col.querySelector('.ui-ways') ? col.querySelector('.ui-ways').getBoundingClientRect().bottom <= slide.getBoundingClientRect().top && col.querySelector('.ui-ways').getBoundingClientRect().top >= col.querySelector('.ui-name').getBoundingClientRect().bottom : null,
        buttons: col.querySelectorAll('.ui-btn').length,
        name: col.querySelector('.ui-name h1')?.textContent ?? null,
        under: [...col.querySelectorAll('.ui-name p')].map((el) => el.textContent),
        says: col.innerText.replace(/\s*\n\s*/g, ' | '),
        old: col.querySelectorAll('.ui-facts').length,
        layers: [...fig.querySelectorAll('.ui-media-layer')].map((layer) => { const img = layer.querySelector('.ui-media-pic'); return { stop: layer.dataset.stop, on: layer.hasAttribute('data-on'), seen: +(+getComputedStyle(layer).opacity).toFixed(2), src: img ? (img.currentSrc || img.src).split('/').pop().replace(/(-s|-l)?\.webp$/, '') : null, alt: img?.alt ?? null, read: layer.getAttribute('aria-hidden') !== 'true', white: !!layer.querySelector('.ui-media-ground'), dim: !!layer.querySelector('.ui-media-bg') } }),
        dots: fig.querySelectorAll('.ui-dots button').length,
        arrows: fig.querySelectorAll('.ui-round').length,
        search: location.search,
      }
    })
  const near = (a, b, by = 0.012) => Math.abs(a - b) <= by
  await f.locator('.ui-prod').nth(2).click()
  await f.locator('.ui-slide').waitFor({ timeout: 20000 })
  await p.waitForTimeout(700)
  // (where a pointer is put to have the thumb so far along its travel: the thumb is 22 across and stays inside its track)
  const runAt = await f.locator('.ui-slide__run').boundingBox()
  const xAt = (at) => runAt.x + 11 + at * (runAt.width - 22)
  const yAt = runAt.y + runAt.height / 2
  const opens = await pieceNow(f)
  check('a piece’s page opens at the slider’s left end, VIP, on the artwork itself ("Starts on the first image and the slider"): whole, on a ground of its own colours (itself, out of focus), and the one picture there is there, with no dots and no arrows', opens.on === 'VIP' && opens.at === 0 && !opens.held && opens.layers.length === 3 && opens.layers[0].stop === 'VIP' && opens.layers[0].on && opens.layers[0].seen === 1 && /^art-outatime-3$/.test(opens.layers[0].src) && opens.layers[0].dim && !opens.layers[0].white && opens.layers[1].seen === 0 && opens.layers[2].seen === 0 && opens.dots === 0 && opens.arrows === 0 && opens.search === '?k=art&p=art-3', JSON.stringify({ on: opens.on, at: opens.at, layers: opens.layers, dots: opens.dots, arrows: opens.arrows, search: opens.search }))
  check('there nothing is priced and there is no button: the page says the piece’s name, its line, its size, the switch’s two ways and the slider’s three words, and no more', opens.price === null && opens.buttons === 0 && opens.row?.button === null && opens.says === `Outatime | ${ART_LINES.outatime} | 11 × 17 inches | Acrylic | Museum | VIP | Acrylic | Museum` && !/\$\d|\bOwn\b|Available|Ships/.test(opens.says), JSON.stringify({ price: opens.price, buttons: opens.buttons, says: opens.says }))
  // (Dom, 2 Dec: "Re-add the description for this product. (Some products are going to have descriptions)", with his
  // example, "Celebrating Steve on a scatter of photographs, washed in deep blue with a flash of red. 11 × 17 inches".
  // From the evening of 1 Dec until then it said its size alone: "Replace size for description. Remove description")
  check('under its name is its line, word for word as the store keeps it (store/shared/art.ts), and its size under that; no rows for what it is made of and its size', opens.name === 'Outatime' && opens.under.join(' / ') === `${ART_LINES.outatime} / 11 × 17 inches` && opens.old === 0 && !/material|framed wood/i.test(opens.says) && (await f.locator('.ui-name p').evaluateAll((els) => els.every((el) => el.classList.contains('t-words')))), JSON.stringify({ under: opens.under, old: opens.old, says: opens.says }))
  // (Dom, 2 Dec: "Reduce the width of the scroller so that there’s more space to the right of it")
  check('the slider is drawn as a Mac’s volume slider is: a thin track 388 wide, a little short of the column with clear room at its right, 4 tall, with a round thumb 22 across that stays inside it, and the track filled behind the thumb and no further', opens.thumb.wide === 22 && opens.thumb.tall === 22 && parseFloat(opens.thumb.round) >= 11 && opens.thumb.inside && opens.track.tall === 4 && opens.track.wide === 388 && opens.track.clear >= 10 && Math.abs(opens.track.filled) <= 1, JSON.stringify({ thumb: opens.thumb, track: opens.track }))
  // (Dom, 2 Dec, looking at the page: "The right alignment of the textbox containing the product description needs to be
  // locked, and the slider should match, as should the right side of the own button")
  check('the piece’s words and its size are in a box that ends where the track ends, and no word of them runs past it', opens.said.length === 2 && opens.said.every((one) => one.box === 0 && one.ink <= 0), JSON.stringify(opens.said))
  // ---- the switch over the slider (Dom, 2 Dec: "Re-add the acrylic/Framed Wood toggle (switching Framed Wood for
  // Museum)"): one control with the slider, seen twice
  check('over the slider, under the piece’s size, is the switch between its two ways, Acrylic | Museum, a group of two buttons of its own name; at VIP neither is chosen', opens.ways === 'Acrylic,Museum' && opens.waysAre === 'group: Acrylic or Museum' && opens.waysOver, JSON.stringify({ ways: opens.ways, are: opens.waysAre, over: opens.waysOver }))
  {
    await f.locator('.ui-ways button', { hasText: 'Museum' }).click()
    await p.waitForTimeout(700)
    const toMuseum = await pieceNow(f)
    await f.locator('.ui-ways button', { hasText: 'Acrylic' }).click()
    await p.waitForTimeout(700)
    const toAcrylic = await pieceNow(f)
    check('pressed, Museum takes the thumb to Museum as if it had been slid there: its price over the thumb, its line and Own under the slider, the framed piece’s address, its pictures; and Acrylic takes it back to Acrylic. The switch lights the way the thumb is on', toMuseum.on === 'Museum' && toMuseum.at === 1 && toMuseum.price?.says === '$340' && toMuseum.row?.says === '$340 · Ships in 2–3 weeks' && toMuseum.row?.button === 'Own' && toMuseum.search === '?k=art&p=art-3-framed' && toMuseum.layers[2].on && toMuseum.layers[2].seen === 1 && toMuseum.ways === 'Acrylic,Museum*' && toMuseum.text === 'Museum, $340' && toAcrylic.on === 'Acrylic' && near(toAcrylic.at, 0.3, 0.002) && toAcrylic.price?.says === '$150' && toAcrylic.row?.says === '$150 · Available now' && toAcrylic.search === '?k=art&p=art-3' && toAcrylic.ways === 'Acrylic*,Museum' && toAcrylic.text === 'Acrylic, $150', JSON.stringify({ museum: [toMuseum.on, toMuseum.at, toMuseum.price?.says, toMuseum.row, toMuseum.search, toMuseum.ways, toMuseum.text], acrylic: [toAcrylic.on, toAcrylic.at, toAcrylic.price?.says, toAcrylic.row, toAcrylic.search, toAcrylic.ways, toAcrylic.text] }))
    // (by the keyboard: Tab is on the switch's buttons, and Space presses one; the slider's own keys move the switch)
    await f.locator('.ui-ways button', { hasText: 'Acrylic' }).focus()
    await p.keyboard.press('Tab')
    const tabbed = await f.locator('body').evaluate(() => document.activeElement?.textContent ?? null)
    await p.keyboard.press('Space')
    await p.waitForTimeout(700)
    const spaced = await pieceNow(f)
    const thumb = f.locator('.ui-slide__thumb')
    await thumb.focus()
    const keyed = []
    for (const key of ['Home', 'ArrowRight', 'End', 'ArrowLeft', 'Home']) { await thumb.press(key); await p.waitForTimeout(400); const now = await pieceNow(f); keyed.push(`${key}: ${now.on} [${now.ways}]`) }
    check('by the keyboard: Tab goes from Acrylic to Museum on the switch and Space presses it, which takes the slider to Museum; and the slider’s own keys move the switch, which lights nothing at VIP', tabbed === 'Museum' && spaced.on === 'Museum' && spaced.ways === 'Acrylic,Museum*' && keyed.join(' | ') === 'Home: VIP [Acrylic,Museum] | ArrowRight: Acrylic [Acrylic*,Museum] | End: Museum [Acrylic,Museum*] | ArrowLeft: Acrylic [Acrylic*,Museum] | Home: VIP [Acrylic,Museum]', JSON.stringify({ tabbed, spaced: [spaced.on, spaced.ways], keyed }))
    check('…each keeps its own role and name: the slider is still the one slider, “How it is made”, and the switch is buttons, which say whether each is pressed and announce nothing of their own', (await f.locator('[role="slider"]').count()) === 1 && (await f.locator('.ui-ways [aria-live], .ui-slide [aria-live]').count()) === 0 && (await f.locator('.ui-ways button[aria-pressed]').count()) === 2, '')
    await f.locator('body').evaluate(() => document.activeElement?.blur())
    await p.waitForTimeout(300)
  }
  // (the track is a scale of money, $0 to $500: on acrylic, at $150, is 30% along; Museum is at its end whatever
  // it costs: it is $340, Dom, 1 Dec, "Museum costs $340", which is not where $340 falls. store/shared/slide.ts,
  // store/src/demo.ts)
  check('under it are its three words, VIP at its left end, Acrylic 30% along (where $150 falls from $0 to $500), and Museum at its right end; no dollars are printed on the track', opens.words.map((w) => w.says).join(' | ') === 'VIP | Acrylic | Museum' && opens.words.every((w) => w.under) && opens.words[0].left === 0 && near(opens.words[1].mid, 0.3) && opens.words[2].right === 0 && opens.words[0].lit && !opens.words[1].lit && !opens.words[2].lit, JSON.stringify(opens.words))
  check('to a screen reader it is a slider the keyboard can be put on, called “How it is made”, with three stops, whose value is said in words: VIP', opens.is === 'slider' && opens.named === 'How it is made' && opens.range === '0-2' && opens.now === '0' && opens.text === 'VIP' && opens.tab === 0, JSON.stringify({ is: opens.is, named: opens.named, range: opens.range, now: opens.now, text: opens.text, tab: opens.tab }))
  // ---- dragged: the picture crosses with the thumb, and near a stop the thumb is caught by it
  await p.mouse.move(xAt(0), yAt)
  await p.mouse.down()
  await p.mouse.move(xAt(0.15), yAt, { steps: 6 })
  await p.waitForTimeout(300)
  const crossing = await pieceNow(f)
  check('dragged, the thumb is under the pointer, and the picture crosses with it: half way from VIP to Acrylic the piece on acrylic is half in over the artwork, a cross tied to how far the thumb has travelled and not a jump', crossing.held && crossing.on === null && near(crossing.at, 0.15) && crossing.layers[0].seen === 1 && near(crossing.layers[1].seen, 0.5, 0.04) && /^art-outatime-4$/.test(crossing.layers[1].src) && crossing.layers[2].seen === 0, JSON.stringify({ at: crossing.at, held: crossing.held, layers: crossing.layers }))
  check('between two stops there is no price and no button, the picture has no dots or arrows of its own, and the slider says it is between VIP and Acrylic', crossing.price === null && crossing.buttons === 0 && crossing.dots === 0 && crossing.arrows === 0 && crossing.text === 'Between VIP and Acrylic', JSON.stringify({ price: crossing.price, buttons: crossing.buttons, dots: crossing.dots, text: crossing.text }))
  await p.mouse.move(xAt(0.3) - 9, yAt, { steps: 6 })
  await p.waitForTimeout(450)
  const caught = await pieceNow(f)
  check('dragged near Acrylic the thumb is caught by it: with the pointer still 9 short, the thumb is on the stop, 30% along', caught.held && caught.on === 'Acrylic' && near(caught.at, 0.3, 0.002) && caught.words[1].lit && !caught.words[0].lit, JSON.stringify({ at: caught.at, on: caught.on, held: caught.held }))
  check('locked there, the price stands over the thumb, $150, its middle over the thumb’s, and the button is under the slider, “Own”; a screen reader is told “Acrylic, $150”', caught.price?.says === '$150' && caught.price.over && Math.abs(caught.price.off) <= 1 && caught.price.inside && caught.row?.button === 'Own' && caught.row.under && caught.buttons === 1 && caught.text === 'Acrylic, $150' && caught.now === '1', JSON.stringify({ price: caught.price, row: caught.row, text: caught.text }))
  check('…and the picture is the acrylic one: the photograph of the piece on acrylic (Dom’s, 8 Dec: “prioritise real product photography”), whole on its studio’s own ground, and that alone (a stop shows only its own pictures: with one, there are no dots)', caught.layers[1].on && caught.layers[1].seen === 1 && /^art-outatime-4$/.test(caught.layers[1].src) && caught.layers[1].white && !caught.layers[1].dim && caught.layers[1].read && !caught.layers[0].read && caught.layers[2].seen === 0 && caught.dots === 0, JSON.stringify({ layers: caught.layers, dots: caught.dots }))
  check('the slider has not moved for the price and the button coming: their room was kept', caught.top === opens.top && crossing.top === opens.top, JSON.stringify([opens.top, crossing.top, caught.top]))
  check('the switch goes with the hand that drags: between VIP and Acrylic it lights neither way, caught by Acrylic it lights Acrylic', crossing.ways === 'Acrylic,Museum' && caught.ways === 'Acrylic*,Museum', JSON.stringify([crossing.ways, caught.ways]))
  // (Dom, 2 Dec: "Slightly decrease the size of the hovering price above the scroller": it was 17)
  check('the price over the thumb is a little smaller than it was: 15px, the size of the line under the name', caught.price?.type === '15px', JSON.stringify(caught.price))
  await p.mouse.move(xAt(0.3) + 40, yAt, { steps: 5 })
  await p.waitForTimeout(300)
  const cameAway = await pieceNow(f)
  check('it gives: dragged on, the thumb comes away from the stop and is under the pointer again, and the price and the button go', cameAway.held && cameAway.on === null && near(cameAway.at, 0.3 + 40 / (runAt.width - 22)) && cameAway.price === null && cameAway.buttons === 0 && cameAway.top === opens.top, JSON.stringify({ at: cameAway.at, on: cameAway.on, price: cameAway.price, buttons: cameAway.buttons }))
  await p.mouse.up()
  await p.waitForTimeout(700)
  const settled = await pieceNow(f)
  check('let go between two stops it settles on the nearer: here back on Acrylic, with its price and its button', !settled.held && settled.on === 'Acrylic' && near(settled.at, 0.3, 0.002) && settled.price?.says === '$150' && settled.row?.button === 'Own' && settled.layers[1].seen === 1 && settled.layers[2].seen === 0, JSON.stringify({ at: settled.at, on: settled.on, price: settled.price, layers: settled.layers }))
  // ---- its pictures at a stop: "Keep the photo switchers. Only when you hover over it do the arrows appear"
  const artShot = () => f.locator('.ui-media').evaluate((fig) => { const layer = fig.querySelector('.ui-media-layer[data-on]') ?? fig; const img = layer.querySelector('.ui-media-pic'); const a = fig.getBoundingClientRect(); const b = img.getBoundingClientRect(); return { stop: layer.dataset.stop ?? null, src: (img.currentSrc || img.src).split('/').pop().replace(/(-s|-l)?\.webp$/, ''), whole: b.width <= a.width + 1 && b.height <= a.height + 1 && Math.abs(b.width / b.height - img.naturalWidth / img.naturalHeight) < 0.02, fills: Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1, dim: !!layer.querySelector('.ui-media-bg'), ground: !!layer.querySelector('.ui-media-ground'), dots: fig.querySelectorAll('.ui-dots button').length, at: fig.querySelector('.ui-dots')?.getAttribute('aria-label') ?? '' } })
  const seenOf = (sel) => f.locator(sel).first().evaluate((el) => +getComputedStyle(el).opacity)
  // (no picture of a piece is shown twice. Dom, 8 Dec: "Many products… show the same image multiple times at
  // different views… Please fix and improve for all products, even if that means just showing the product
  // once/twice". Until then Acrylic had three: the shot on white, a close crop of that same shot, and the artwork
  // over again. The arrows and the dots, which a stop with several pictures has, are held below, at An
  // Extraordinary Life's Museum)
  const shotOne = await artShot()
  check('at Acrylic its picture is the photograph of the piece on acrylic, whole and in its own shape on its studio’s ground (nothing dim round it), and that alone: no close crop of it after it, and not the artwork again, which is VIP’s. With the one picture there are no arrows and no dots', shotOne.stop === 'Acrylic' && /^art-outatime-4$/.test(shotOne.src) && shotOne.whole && shotOne.ground && !shotOne.dim && shotOne.dots === 0 && (await f.locator('.ui-media .ui-round').count()) === 0, JSON.stringify(shotOne))
  // (Dom, 1 Dec: "make the button smaller"; and, 30 Nov, "Own today + on the left 'Price (dot) Available now'";
  // and 1 Dec, late: "The button should be own, rather than own today and it should match the simple white button
  // we've got elsewhere… keep the price and available now styling next to the newly coloured simple white button
  // (same size)". The white button is WS's Learn More over a dark color, which this store's pages have drawn on
  // a dark color: store/src/app.css, .ui-btn.plain)
  const ownsRow = await ownRow(f)
  // (Dom, 2 Dec: "Change the size of the spacing within the Own button as well as the width to match this Buy button
  // from Apple. Do this everywhere": Apple's Buy is 36 tall with 16 of room each side of its word, no wider)
  check('its button, "Own", is at the measures of Apple’s Buy button: 36 tall, 16 of room at each side of its word and no wider than that, in our 14px type; at the row’s right, with its price and how it stands, “$150 · Available now”, at its left, as the line was before the slider: the price firm, the rest quiet, in the middle of the button’s height', ownsRow.button === 'Own' && ownsRow.says === '$150 · Available now' && ownsRow.firm >= 600 && ownsRow.quiet !== ownsRow.ink && A.applesBuy(ownsRow) && ownsRow.wide < ownsRow.room / 2 && ownsRow.atRight && ownsRow.atLeft && ownsRow.beside, JSON.stringify(ownsRow))
  {
    // (Dom, 2 Dec: "bring the Own button in line with it. Slightly increase the spacing between the bottom of
    // Acrylic/Museum and the top of the Own button")
    const row = (await pieceNow(f)).row
    check('the row under the slider is exactly as wide as the slider: it begins at the track’s left and Own’s right edge is on the track’s right end; and it stands 23 under the stops’ words, 8 more than the column’s gap', row.left === 0 && row.right === 0 && row.end === 0 && row.below === 23, JSON.stringify(row))
  }
  // (the desk here is in its light appearance, the one it has until someone chooses dark, and Own follows it: the button is the white one turned over. Both are held below, “Own, light and dark”)
  check('…and it is the plain button the desk has elsewhere (WS’s Learn More): on a dark page solid white with near-black words, and on a white page, as here, the same turned over, near-black with white words; no glass behind it either way', (ownsRow.look.light ? ownsRow.look.bg === 'rgb(20, 20, 20)' && ownsRow.look.words === 'rgb(255, 255, 255)' : ownsRow.look.bg === 'rgb(255, 255, 255)' && ownsRow.look.words === 'rgb(20, 20, 20)') && ownsRow.look.glass === 'none' && ownsRow.look.image === 'none', JSON.stringify(ownsRow.look))
  // ---- the keys: from stop to stop, and to the ends
  {
    const thumb = f.locator('.ui-slide__thumb')
    await thumb.focus()
    const keyed = []
    for (const key of ['Home', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'End', 'Home', 'End', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) { await thumb.press(key); await p.waitForTimeout(350); const now = await pieceNow(f); keyed.push(`${key}: ${now.text}${now.buttons ? ' +' : ''}`) }
    check('the arrow keys step it from stop to stop and no further than its ends, and Home and End take it to them: its value is said in words at each, and its button is there at each stop but VIP', keyed.join(' | ') === 'Home: VIP | ArrowRight: Acrylic, $150 + | ArrowRight: Museum, $340 + | ArrowRight: Museum, $340 + | ArrowLeft: Acrylic, $150 + | End: Museum, $340 + | Home: VIP | End: Museum, $340 + | ArrowLeft: Acrylic, $150 + | ArrowLeft: VIP | ArrowLeft: VIP', keyed.join(' | '))
  }
  // ---- Museum: the framed piece, the product that was "Framed Wood" (it is still art-N-framed), at the track's end
  await p.mouse.click(xAt(0.9), yAt)
  await p.waitForTimeout(700)
  const museum = await pieceNow(f)
  check('a press on the track takes the thumb there, and let go it settles on the nearer stop: pressed near its end it is on Museum, at the track’s end, the framed piece, at its own price, $340, over the thumb and not past the end of the track; the button is under the slider, and a screen reader is told “Museum, $340”', !museum.held && museum.on === 'Museum' && museum.at === 1 && museum.price?.says === '$340' && museum.price.over && museum.price.inside && museum.row?.button === 'Own' && museum.text === 'Museum, $340' && museum.now === '2' && museum.words[2].lit && museum.top === opens.top, JSON.stringify({ on: museum.on, at: museum.at, price: museum.price, row: museum.row, text: museum.text }))
  check('on a way’s stop the page is that way’s, a product of its own: its address in the frame is the framed one’s there, and the piece’s own at Acrylic and at VIP', museum.search === '?k=art&p=art-3-framed' && settled.search === '?k=art&p=art-3' && opens.search === '?k=art&p=art-3' && museum.name === 'Outatime', JSON.stringify([opens.search, settled.search, museum.search]))
  // (Outatime has no photograph of it framed yet: store/src/pictures.ts, PIECES)
  check('Outatime has no photograph of it framed, so at Museum its picture is the artwork and nothing else: not the piece on acrylic under another name', museum.layers[2].on && museum.layers[2].seen === 1 && /^art-outatime-3$/.test(museum.layers[2].src) && !museum.layers[2].white && museum.layers[2].alt === 'Outatime: the artwork' && museum.dots === 0 && museum.arrows === 0, JSON.stringify({ layers: museum.layers, dots: museum.dots }))
  await p.mouse.move(xAt(1), yAt)
  await p.mouse.down()
  await p.mouse.move(xAt(0.65), yAt, { steps: 6 })
  await p.waitForTimeout(300)
  const between = await pieceNow(f)
  check('mid-way between Acrylic and Museum the picture is mid-way from the one stop’s to the other’s, with no price and no button', between.held && between.on === null && near(between.at, 0.65) && between.layers[1].seen === 1 && near(between.layers[2].seen, 0.5, 0.04) && between.price === null && between.buttons === 0 && between.text === 'Between Acrylic and Museum', JSON.stringify({ at: between.at, layers: between.layers, text: between.text }))
  await p.mouse.move(xAt(0.6), yAt, { steps: 3 })
  await p.mouse.up()
  await p.waitForTimeout(700)
  const nearer = await pieceNow(f)
  await p.mouse.move(xAt(0.3), yAt)
  await p.mouse.down()
  await p.mouse.move(xAt(0.1), yAt, { steps: 5 })
  await p.mouse.up()
  await p.waitForTimeout(700)
  const start = await pieceNow(f)
  check('let go nearer Acrylic than Museum it settles on Acrylic, and the page is the acrylic one’s again; let go nearer VIP it goes back to VIP, where nothing is priced and there is no button', nearer.on === 'Acrylic' && nearer.price?.says === '$150' && nearer.search === '?k=art&p=art-3' && start.on === 'VIP' && start.at === 0 && start.price === null && start.buttons === 0 && start.layers[0].seen === 1 && start.layers[1].seen === 0, JSON.stringify({ nearer: [nearer.on, nearer.search], start: [start.on, start.at, start.price, start.buttons] }))
  {
    // (one drag, end to end and back, without letting go: the page is turned to each way as the thumb reaches its stop)
    await p.mouse.move(xAt(0), yAt)
    await p.mouse.down()
    await p.mouse.move(xAt(1), yAt, { steps: 12 })
    await p.waitForTimeout(400)
    const through = await pieceNow(f)
    await p.mouse.move(xAt(0.3), yAt, { steps: 10 })
    await p.waitForTimeout(400)
    const held = await pieceNow(f)
    await p.mouse.up()
    await p.waitForTimeout(400)
    check('dragged from one end to the other without letting go, the page is each stop’s as the thumb reaches it: at the end the framed piece’s, $340 with its button and its own address, and dragged back to Acrylic, still held, the acrylic piece’s', through.held && through.on === 'Museum' && through.price?.says === '$340' && through.row?.button === 'Own' && through.search === '?k=art&p=art-3-framed' && through.layers[2].seen === 1 && held.held && held.on === 'Acrylic' && held.price?.says === '$150' && held.search === '?k=art&p=art-3' && held.layers[2].seen === 0 && (await pieceNow(f)).on === 'Acrylic', JSON.stringify({ through: [through.held, through.on, through.price?.says, through.search], held: [held.held, held.on, held.price?.says, held.search] }))
  }
  // ---- the button puts in the cart the way the slider is on (Dom's third list of 2 Dec: "clicking 'Own'… adds it to
  // cart within the VIP app"): the cart's line says which, and its price. The cart is emptied and .VIP closed after
  const wayPaidFor = async () => {
    const cart = await A.buy(f)
    const line = (await cart.locator('.cx').evaluate(A.checkout)).lines.at(-1)
    await p.evaluate(() => localStorage.removeItem('shrug:cart.v1'))
    await p.locator(`${WIN('myvip')} button[aria-label^="Close"]`).click({ force: true })
    await p.waitForTimeout(600)
    await unAdded(f)
    return `${line.name} | ${line.which} | ${line.price}`
  }
  await A.slideTo(f, 'Museum')
  const museumOut = await wayPaidFor()
  const cameBack = await pieceNow(f)
  await A.slideTo(f, 'Acrylic')
  const acrylicOut = await wayPaidFor()
  check('on Museum the button puts the framed piece in the cart, as the cart’s line says under the piece’s name, “Museum”, at $340; and on Acrylic the acrylic piece, at $150', museumOut === 'Outatime | Museum | $340.00' && acrylicOut === 'Outatime | Acrylic | $150.00', JSON.stringify({ museumOut, acrylicOut }))
  check('the piece’s page is as it was, the slider where it was left, with its price and its button', cameBack.on === 'Museum' && cameBack.price?.says === '$340' && cameBack.row?.button === 'Own', JSON.stringify({ on: cameBack.on, price: cameBack.price }))
  const railNow = await f.locator('.ui-rail ol a').evaluateAll((all) => all.map((a) => ({ name: a.textContent.replace(/\s+/g, ' ').trim(), on: a.hasAttribute('aria-current'), pic: (a.querySelector('img')?.currentSrc || a.querySelector('img')?.src || '').split('/').pop().replace(/(-s|-l)?\.webp$/, '') })))
  check('along the foot each piece is there once, by its artwork and still by its name (it is how one is told from another there), and the one open is marked whichever stop the slider is on', railNow.length === ALL_ART.length && railNow.map((r) => r.name).join(' | ') === ALL_ART.join(' | ') && railNow.filter((r) => r.on).map((r) => r.name).join() === 'Outatime' && railNow.slice(0, 5).every((r) => /-3$/.test(r.pic)), JSON.stringify(railNow))
  // (Dom, 1 Dec: "Simple back button within all stores. Niv didn't know that clicking the name would take him back.")
  b = await bar(p, 'store')
  check('on a piece’s page the bar’s left is the way back, “‹ Own”, where the name stood on the shelf: the name is not there to be the way back', b.name === null && b.back === 'Back to Own', JSON.stringify(b))
  const ownInside = await A.barStart(p, WIN('store'))
  await goBack(p, 'store')
  await f.locator('.ui-prod').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(250)
  b = await bar(p, 'store')
  check('pressed, it is the shelf again, and on the shelf there is no way back: the name stands there', b.name === 'Own*' && b.back === null, JSON.stringify(b))
  // (Dom, 2 Dec: "Left align the arrow so that it matches with the left alignment of Own on the previous screen and
  // correct this throughout the apps". Its box hangs out to the left of where the name's begins, so that the target
  // is as large as it was)
  const ownFront = await A.barStart(p, WIN('store'))
  check('the back button’s chevron begins exactly where the name “Own” begins on the shelf, to within half a pixel; the button is still 32 tall, its box hanging to the left of the chevron', ownFront.name !== null && ownInside.chevron !== null && Math.abs(ownInside.chevron - ownFront.name) <= 0.5 && ownInside.back.tall >= 28 && ownInside.back.left < ownInside.chevron, JSON.stringify({ front: ownFront, inside: ownInside }))
  check('nothing in it is a book or a chair, nothing is priced in points, and the pages have no bar of their own', !art.own && !art.demo && art.names.every((n) => !/points|chair|workspace|chromatic|catalog/i.test(n)), JSON.stringify(art))
  check('its front is not wider than its window', at.wide <= 0, JSON.stringify(at))

  const fits = []
  // (the six: the new pieces, which are their artwork alone and have no size said, are held at the foot of this file)
  for (let i = 0; i < PIECES.length; i++) {
    await f.locator('.ui-prod').nth(i).click()
    await f.locator('.ui-slide').waitFor({ timeout: 20000 })
    await p.waitForTimeout(450)
    const here = await inFrame(p, 'store')
    const first = await pieceNow(f)
    await A.slideTo(f, 'Acrylic')
    await p.waitForTimeout(400)
    const there = await inFrame(p, 'store')
    const acrylic = await pieceNow(f)
    await A.slideTo(f, 'Museum')
    await p.waitForTimeout(400)
    const framed = await pieceNow(f)
    fits.push({ framedSays: framed.layers[2].alt, p: here.search, over: Math.max(here.over, there.over), wide: Math.max(here.wide, there.wide), opens: first.on, quiet: first.buttons === 0 && first.price === null, says: acrylic.row?.button, line: acrylic.row?.says, price: acrylic.price?.says, front: (await bar(p, 'store')).back, name: first.name, under: first.under, told: first.says, stops: first.words.map((w) => w.says).join(' | '), museum: `${framed.price?.says} ${framed.search}`, museumLine: framed.row?.says, museumSays: framed.row?.button, shots: [first, acrylic, framed].map((now, n) => `${now.layers[n].src}${now.layers[n].white ? ' on its ground' : ''} x${Math.max(1, now.dots)}`) })
    await goBack(p, 'store')
    await f.locator('.ui-prod').first().waitFor({ timeout: 20000 })
    await p.waitForTimeout(250)
  }
  check('no piece scrolls at the window\'s size, at VIP or with its price and its button showing; each has an address of its own in the frame, and the way back in the bar, “‹ Own”, leads back to all six', fits.every((v) => v.over <= 0 && v.wide <= 0 && /^\?k=art&p=art-\d$/.test(v.p) && v.front === 'Back to Own'), JSON.stringify(fits))
  check('every piece opens at VIP with nothing priced and no button, and has the slider with its three stops', fits.length === 6 && fits.every((v) => v.opens === 'VIP' && v.quiet && v.stops === 'VIP | Acrylic | Museum'), JSON.stringify(fits.map((v) => [v.name, v.opens, v.quiet, v.stops])))
  check('a visitor can buy any of them: slid to Acrylic, $150 is over the thumb and under the slider it says “$150 · Available now” beside the button, “Own”, with nothing added for shipping; slid to Museum it is $340, the framed piece’s own page, and the line says “$340 · Ships in 2–3 weeks” where it said Available now (Dom, 1 Dec, late: “Ships in 2-3 weeks on all Museum products”), with the dash Read’s pre-orders have', fits.every((v, i) => v.says === 'Own' && v.line === '$150 · Available now' && v.price === '$150' && v.museum === `$340 ?k=art&p=art-${i + 1}-framed` && v.museumLine === '$340 · Ships in 2–3 weeks' && v.museumSays === 'Own'), JSON.stringify(fits.map((v) => [v.says, v.line, v.price, v.museum, v.museumLine])))
  // (each had a line under its name saying what is in it, Dom's words of 1 and 2 Dec, until the evening of 1 Dec:
  // "Replace size for description. Remove description"; and has again since 2 Dec, "Re-add the description")
  check('each of the six pieces says under its name its own line, as the store keeps it, and its size under that, 11 × 17 inches; no other piece’s line', fits.length === 6 && fits.every((v) => v.under.length === 2 && v.under[0] === ART_LINES[v.name.toLowerCase()] && v.under[1] === '11 × 17 inches' && Object.values(ART_LINES).filter((line) => v.told.includes(line)).length === 1) && new Set(fits.map((v) => v.name)).size === 6 && fits[5].name === 'An Extraordinary Life' && Object.keys(ART_LINES).length === 6, JSON.stringify(fits.map((v) => [v.name, v.under])))
  // What each stop shows (store/src/pictures.ts, PIECES): at VIP the artwork; at Acrylic the piece on acrylic, where
  // it has been photographed so (the studio's photograph of it where there is one, Dom's of 8 Dec; else the made
  // picture on white, which America Must Win and Return of the Jedi still have); at Museum the piece framed, where it has been
  // (Becoming Steve Jobs and Tesla Flying, once each, on a shelf; An Extraordinary Life twice, on the shelf and on
  // a wall: Dom's photographs of 1 Dec). Each stop shows its own and nothing of another's, so that no picture of a
  // piece is seen twice (Dom, 8 Dec); a stop with no photograph of its own shows the artwork and nothing else:
  // never the piece on acrylic under Museum, nor a frame under Acrylic
  check('each of the first five shows at Acrylic the piece on acrylic, whole on a ground of its own, and that alone: its real photograph where it has one (Becoming Steve Jobs, Outatime and Tesla Flying: Dom, 8 Dec, “prioritise real product photography”), and the made picture on white where it has none yet (America Must Win, Return of the Jedi: “If we don’t yet have a real photo, skip this step”); at VIP the artwork alone', fits.slice(0, 5).every((v) => /^art-[a-z-]+-3 x1$/.test(v.shots[0])) && fits.slice(0, 5).map((v) => v.shots[1]).join(' | ') === 'art-america-must-win-1 on its ground x1 | art-becoming-steve-jobs-5 on its ground x1 | art-outatime-4 on its ground x1 | art-return-of-the-jedi-1 on its ground x1 | art-tesla-flying-5 on its ground x1', JSON.stringify(fits.slice(0, 5).map((v) => v.shots)))
  check('Becoming Steve Jobs and Tesla Flying each have a photograph of them framed, on a shelf: at Museum it is that photograph, alone (the artwork is not shown after it), and it says what it shows', [1, 4].every((i) => fits[i].shots[2] === `${fits[i].shots[0].replace(/-3 x1$/, '')}-4 x1` && fits[i].framedSays === `${fits[i].name}, framed, on a shelf`) && fits[1].name === 'Becoming Steve Jobs' && fits[4].name === 'Tesla Flying', JSON.stringify([1, 4].map((i) => [fits[i].name, fits[i].shots[2], fits[i].framedSays])))
  check('America Must Win, Outatime and Return of the Jedi have no photograph of them framed, so at Museum each shows its artwork and nothing else, as at VIP: not the piece on acrylic under another name', [0, 2, 3].every((i) => fits[i].shots[2] === fits[i].shots[0] && fits[i].framedSays === `${fits[i].name}: the artwork`), JSON.stringify([0, 2, 3].map((i) => [fits[i].name, fits[i].shots[2], fits[i].framedSays])))
  check('An Extraordinary Life shows the artwork alone at VIP, at Acrylic its photograph on acrylic, alone (Dom’s of 8 Dec: until then it had none, and showed the artwork there), and at Museum the piece framed, the first of two', fits[5].shots.join(' | ') === 'art-an-extraordinary-life-1 x1 | art-an-extraordinary-life-4 on its ground x1 | art-an-extraordinary-life-2 x2', fits[5].shots.join(' | '))
  {
    await f.locator('.ui-prod').nth(5).click()
    await A.slideTo(f, 'Museum')
    await p.waitForTimeout(500)
    const framedOne = await pieceNow(f)
    // ---- a stop with several pictures: "Keep the photo switchers. Only when you hover over it do the arrows appear"
    await p.mouse.move(xAt(0.3), yAt + 70)
    await p.waitForTimeout(400)
    const arrowAway = await seenOf('.ui-media .ui-round.next')
    await f.locator('.ui-media').hover({ position: { x: 60, y: 60 } })
    await p.waitForTimeout(400)
    const arrowOver = await seenOf('.ui-media .ui-round.next')
    check('the arrow at the picture’s side is not seen until the pointer is over the picture; the dots under the picture are there all the while', arrowAway === 0 && arrowOver === 1 && (await seenOf('.ui-dots')) === 1 && (await f.locator('.ui-media .ui-round').count()) === 1, JSON.stringify({ arrowAway, arrowOver }))
    await p.mouse.move(xAt(0.3), yAt + 70)
    await p.waitForTimeout(400)
    await f.locator('.ui-slide__thumb').focus()
    let keyOn = null
    for (let n = 0; n < 6 && keyOn !== 'Next picture'; n++) { await p.keyboard.press('Shift+Tab'); keyOn = await f.locator('body').evaluate(() => document.activeElement?.getAttribute('aria-label') ?? null) }
    await p.waitForTimeout(400)
    check('…or the keyboard is on it: reached with the keyboard, with the pointer elsewhere, the arrow is seen', keyOn === 'Next picture' && (await seenOf('.ui-media .ui-round.next')) === 1, JSON.stringify({ keyOn, seen: await seenOf('.ui-media .ui-round.next') }))
    await f.locator('.ui-media .next').click(); await p.waitForTimeout(500)
    const second = await artShot()
    const secondSays = (await pieceNow(f)).layers[2].alt
    const onward = await f.locator('.ui-media .ui-round.next').count()
    // (the one on the shelf leads, as the other two pieces' are of the same shelf; the one on a plain wall, the
    // piece by itself with wall all round it, fills the tile. The artwork, which is VIP's, is not shown after them)
    check('its framed photographs say what they show, on a shelf and then on a wall, which fills the tile; they are the stop’s two, and the artwork is not shown again after them', framedOne.layers[2].alt === 'An Extraordinary Life, framed, on a shelf' && framedOne.layers[2].dim && framedOne.dots === 2 && second.stop === 'Museum' && second.src === 'art-an-extraordinary-life-3' && second.fills && !second.dim && secondSays === 'An Extraordinary Life, framed, on a wall' && /^Picture 2 of 2$/.test(second.at) && onward === 0, JSON.stringify({ alt: framedOne.layers[2].alt, dots: framedOne.dots, second, secondSays, onward }))
    await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(400)
    check('with the keyboard off the slider the arrow keys turn the pictures, as they did', /^Picture 1 of 2$/.test((await artShot()).at) && (await pieceNow(f)).on === 'Museum', JSON.stringify(await artShot()))
    await goBack(p, 'store')
    await f.locator('.ui-prod').first().waitFor({ timeout: 20000 })
    await p.waitForTimeout(250)
  }

  // ---- logging in while a piece is being looked at: still on it, no pack over it, and the price is theirs
  await f.locator('.ui-prod').first().click()
  await A.slideTo(f, 'Acrylic')
  const kept = await inFrame(p, 'store')
  await logInNew(p, 'riley@example.test', '4155550134', 'Riley Chen')
  let after = await inFrame(p, 'store')
  b = await bar(p, 'store')
  let sums = await words(f)
  check('logged in from a piece, they are still on it, with no pack over what they were doing; there is no balance in the bar, for a member either, and nothing stands where it was', after.path === '/vip/store/' && after.search === kept.search && b.wallet === null && b.label === null && b.back === 'Back to Own' && (await p.locator(`${WIN('store')} .storebar button`).count()) === 1, JSON.stringify({ kept, after, b }))
  check('…and the piece still says its price and its button, its slider where it was left, on Acrylic, and nothing of points', sums === ['America Must Win', ART_LINES['america must win'], '11 × 17 inches', 'Acrylic', 'Museum', '$150', 'VIP', 'Acrylic', 'Museum', '$150 · Available now', 'Own'].join(' | ') && (await f.locator('.ui-slide').getAttribute('data-on')) === 'Acrylic' && !/points?\b|\bpts\b/i.test(sums), sums)
  check('the desk\'s sheet has no row for points: it begins with the way to .VIP', /^Open .VIP \|/.test(await sheet(p)) && !/points?\b|\bpts\b/i.test(await sheet(p)), await sheet(p))

  // ---- they buy it: "Own" puts the piece in the cart and opens .VIP on it (Dom's third list of 2 Dec: "clicking 'Own'
  // or 'Buy' adds it to cart within the VIP app"), whose form asks where it goes, and it is theirs. (stripe-checkout.cjs
  // holds the cart at length)
  const winsBefore = await p.locator('.wf[data-open]').count()
  const tabsBefore = p.context().pages().length
  const cart = await A.buy(f)
  await p.waitForTimeout(600)
  at = await inFrame(p, 'store')
  sums = await words(f)
  const stillOwn = await f.locator('.ui-own').first().evaluate(A.row)
  check('“Own” puts the piece in the cart, and .VIP, opened from the count on its icon (Dom, 8 Dec), is the cart, in front (a window of the desk’s, no tab of the browser’s); the piece’s page behind is as it was, its row saying “Added” still, as the pointer has not come back over it (Dom, 9 Dec), no field, no code, and nothing at all of points', (await front(p)) === 'myvip' && (await p.locator('.wf[data-open]').count()) === winsBefore + 1 && p.context().pages().length === tabsBefore && stillOwn.button === 'Added' && !stillOwn.pays && at.over <= 0 && at.wide <= 0 && (await f.locator('.co-head, .co-code, .ui-promo, section.ui-col input:not([type=range])').count()) === 0 && !/points?\b|\bpts\b|code or referral/i.test(sums), JSON.stringify({ stillOwn, at }))
  const bagged = (await cart.locator('.cx').evaluate(A.checkout)).lines
  await A.toCheckout(cart)
  let co = { ...(await cart.locator('.cx').evaluate(A.checkout)), lines: bagged }
  const shipping = co.fields.filter((x) => !['email', 'cardnumber', 'exp-date', 'cvc'].includes(x.name))
  check('the cart begins with their email, and with nowhere on file asks where it goes a part at a time, under their own name to begin with, in the United States until they say otherwise; its one button says what will be paid', co.fields[0].has === 'riley@example.test' && shipping.map((x) => x.name).join() === 'name,country,address-line1,address-line2,city,postal-code,state' && shipping[0].has === 'Riley Chen' && shipping[1].has === 'United States' && co.button.says === 'Pay $150.00' && co.lines.map((l) => `${l.name} ${l.which}`).join() === 'America Must Win Acrylic', JSON.stringify({ fields: co.fields, button: co.button }))
  check('each of its address fields tells the browser which part of a shipping address it is, so that an address the browser has saved fills them all at once', shipping.map((x) => `${x.name}=${x.remembers}`).join(' | ') === 'name=shipping name | country=shipping country | address-line1=shipping address-line1 | address-line2=shipping address-line2 | city=shipping address-level2 | postal-code=shipping postal-code | state=shipping address-level1', JSON.stringify(shipping.map((x) => x.remembers)))
  // (a ZIP code that cannot be one, first: the button sleeps until the address can be one)
  for (const [field, typed] of [['address-line1', A.ADDRESS.line1], ['city', A.ADDRESS.city], ['postal-code', '9411']]) await cart.locator(`.cx-pay input[name="${field}"]`).fill(typed)
  await cart.locator('.cx-pay select[name="state"]').selectOption(A.ADDRESS.state)
  await p.waitForTimeout(200)
  const asleep = (await cart.locator('.cx').evaluate(A.checkout)).button.asleep
  await cart.locator('.cx-pay input[name="postal-code"]').fill('94110')
  await p.waitForTimeout(200)
  co = await cart.locator('.cx').evaluate(A.checkout)
  check('a ZIP code that cannot be one is not taken: Pay sleeps until it is one', asleep && !co.button.asleep, JSON.stringify({ asleep, button: co.button }))
  await cart.locator('.cx-go').click()
  await cart.locator('.cx-done').waitFor({ timeout: 20000 })
  await p.waitForTimeout(1200)
  co = await cart.locator('.cx').evaluate(A.checkout)
  const receipt = `${co.receipt.head} | ${co.receipt.words} | ${co.receipt.rows.map((r) => r.join(' | ')).join(' | ')}`
  check('paid there, the cart says it is theirs, which way it is made, and what was paid, in dollars, with no number of an edition and nothing of points spent or given', /It’s yours\./.test(receipt) && /America Must Win, Acrylic \| \$150\.00/.test(receipt) && /Ship to \| Riley Chen, San Francisco/.test(receipt) && !/No\. \d+ of|Edition/.test(receipt) && !/points?\b|\bpts\b|earned/i.test(receipt), receipt)
  // (Dom, 2 Dec: "Once checkout is completed, they can then return to the VIP experience 'Go to my VIP'": the one button)
  check('the receipt has one button under it, “Go to my VIP”; the piece’s page behind has no receipt of its own', JSON.stringify(co.receipt.buttons) === '["Go to my VIP"]' && (await f.locator('section.ui-col[aria-label="Receipt"]').count()) === 0, JSON.stringify(co.receipt.buttons))

  // ---- .VIP, asked for from the desk (as a store's pages ask for it: App.tsx, `go`), opens on what is theirs: there is no pack to open first
  await p.evaluate(() => window.shrugDesk.open('yours'))
  await p.waitForSelector(`${WIN('myvip')}[data-open] iframe.storewin__frame`, { timeout: 20000 })
  let v = frameOf(p, 'myvip')
  const straight = await home0(p)
  at = await inFrame(p, 'myvip')
  b = await bar(p, 'myvip')
  check('.VIP comes to the front on what is theirs, the page behind its cog, with no pack to open first: no strip, no email or code asked for, and the bar has the way back to .VIP at its left and nothing in its middle (it has no middle since 8 Dec)', (await front(p)) === 'myvip' && at.path === '/vip/store/' && at.search === '?k=yours' && !straight.pack && straight.fields === 0 && !b.says && b.name === null && b.back === 'Back to .VIP', JSON.stringify({ at, straight, b }))
  // The card on it, pressed, is the card's own page: their card, at once, with nothing to tear; and the way back
  await v.locator('a.mc-link').click()
  await v.locator('#stage[data-view="card"]').waitFor({ timeout: 20000 })
  await p.waitForTimeout(1200)
  at = await inFrame(p, 'myvip')
  const onCard = await v.locator('body').evaluate(() => ({ view: document.querySelector('#stage').dataset.view, mode: document.querySelector('#stage').dataset.mode, rip: !!document.querySelector('#ripBtn'), skip: /skip to your card/i.test(document.body.innerText), fields: document.querySelectorAll('#email, #code').length }))
  const doorsNow = await p.locator(`${WIN('myvip')} .myvip__door`).count()
  check('its card, pressed, is the card’s own page: their card at once, with no strip to tear and nothing to skip, and no doors to the stores over it', at.path === '/vip/' && onCard.view === 'card' && !onCard.rip && !onCard.skip && onCard.fields === 0 && doorsNow === 0, JSON.stringify({ at, onCard, doorsNow }))
  check('the card fits its window', at.over <= 0 && at.wide <= 0, JSON.stringify(at))
  // (the one way back every store's bar has: Dom, 1 Dec)
  b = await bar(p, 'myvip')
  check('over the card’s own page .VIP’s bar has the way back at its left, to the page the card is on: “‹ Settings”', b.name === null && b.back === 'Back to Settings', JSON.stringify(b))
  await goBack(p, 'myvip')
  await v.locator('.mc').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(600)
  at = await inFrame(p, 'myvip')
  b = await bar(p, 'myvip')
  check('pressed, it is the page for what is theirs again, with the way back to .VIP’s store in the bar', at.path === '/vip/store/' && at.search === '?k=yours' && b.name === null && b.back === 'Back to .VIP' && (await p.locator(`${WIN('myvip')} .myvip__door`).count()) === 0, JSON.stringify({ at, b }))
  await v.locator('a.mc-link').click()
  await v.locator('#stage[data-view="card"]').waitFor({ timeout: 20000 })
  await p.waitForTimeout(1200)
  const go = (await v.locator('a.go').innerText()).trim()
  check('and the way on from it is back into .VIP (not a store)', go === 'Back to .VIP', go)
  await v.locator('a.go').click()
  await v.locator('.mc').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(600)
  at = await inFrame(p, 'myvip')
  b = await bar(p, 'myvip')
  let home = await words(v, 'body')
  const doors = (await p.locator(`${WIN('myvip')} .myvip__door b`).allInnerTexts()).join(' | ')
  check('.VIP: their card, what they have, the order from Own and the address they typed there', at.path === '/vip/store/' && at.search === '?k=yours' && !b.says && (await v.locator('.mc.m-standard').count()) === 1 && /America Must Win/.test(home) && /1 Example St/.test(home), JSON.stringify({ at, b, home: home.slice(0, 500) }))
  // (it had a Balance at a glance, and a Points section that said how their points came and went, until 1 Dec)
  check('…and nothing of points: no Balance among what it says at a glance, no Points section, and the emails are “New arrivals”', /^(?:.*\| )?VIP \| Member \| Member since \| \d{4} \| Purchases \| 1 \|/.test(home) && !/Account \||Card \||Investments \|/.test(home) && !/Balance|awarded/i.test(home) && !/points?\b|\bpts\b/i.test(home) && /\| Emails \| New arrivals \|/.test(home) && (await v.locator('.ui-toggle').getAttribute('aria-label')) === 'Emails about new arrivals' && (await v.locator('.pm, .pts-n').count()) === 0, home.slice(0, 700))
  const vip = await v.locator('body').evaluate(() => ({ how: [...document.querySelectorAll('.ui-how h3, .ui-how b, .ui-how dt')].map((x) => x.textContent.trim()).join(' | '), out: [...document.querySelectorAll('button, a')].filter((x) => /sign out|log out/i.test(x.textContent)).length, total: document.querySelector('.mc')?.textContent.replace(/\s+/g, ' ') ?? '' }))
  const mark = await p.evaluate((W) => ({ mark: document.querySelector(`${W} .storeback`).textContent.trim(), left: Math.round(document.querySelector(`${W} .storeback`).getBoundingClientRect().left - document.querySelector(W).getBoundingClientRect().left), wallet: document.querySelectorAll(`${W} .storebar__wallet`).length }), WIN('myvip'))
  check('the way back to .VIP’s store is at the window’s top left, where a store’s name stands, with no balance beside it; the page has no section on how points work; the card, which has no number, prints the year they joined where its points were, MEMBER SINCE over the year, and says it once (not again in its band); and Log Out is not in it', mark.mark === 'Back to .VIP' && mark.left < 140 && mark.wallet === 0 && !/How points work|More details soon/.test(home) && !/Spend/.test(home) && /^\s*VIP\s*Riley Chen\s*Member\s*Member since\s*\d{4}\s*Series 01\s*1 of 1\s*$/i.test(vip.total) && !/POINTS/i.test(vip.total) && vip.out === 0, JSON.stringify({ mark, vip: { out: vip.out, total: vip.total.slice(0, 120) }, how: home.slice(home.indexOf('How points work'), home.indexOf('How points work') + 110) }))
  {
    // (the same in .VIP: its chevron, behind the cog, begins where its name begins on its store's face)
    const vipInside = await A.barStart(p, WIN('myvip'))
    await goBack(p, 'myvip')
    await p.waitForSelector(`${WIN('myvip')} .storebar__name`, { timeout: 20000 })
    await p.waitForTimeout(300)
    const vipFront = await A.barStart(p, WIN('myvip'))
    check('…and its chevron begins exactly where .VIP’s name begins on its own face, to within half a pixel, as Own’s does', vipFront.name !== null && vipInside.chevron !== null && Math.abs(vipInside.chevron - vipFront.name) <= 0.5 && vipInside.back.tall >= 28, JSON.stringify({ front: vipFront, inside: vipInside }))
  }
  // (three doors to the stores stood along its head until 1 Dec: the three parts of My VIP's own store are the
  // doors now, and a thing pressed there opens its store on it. myvip.cjs)
  check('no doors to the stores stand along its head any more', doors === '', doors)
  check('.VIP is not wider than its window', at.wide <= 0, JSON.stringify(at))

  // ---- Read, from the Dock: four books, and the address is not asked for again
  await p.locator('.dock [data-dock-app="books"]').click()
  await p.waitForSelector(`${WIN('books')}[data-open] button.bk-photo`, { timeout: 20000 })
  await p.waitForTimeout(500)
  const shelf = async () => (await p.locator(`${WIN('books')} .bk-open`).evaluateAll((els) => els.map((el) => `${el.querySelector(':scope > b').textContent}${el.querySelector('.bk-tab') ? `: ${el.querySelector('.bk-tab').textContent.trim()}` : ''}`))).join(' | ')
  check('Read opens in front, at 1120 by 720, with its name on the window and in its bar', (await front(p)) === 'books' && (await sizeOf(p, 'books')) === '1120x720' && (await named(p, 'books')) === 'Read' && (await p.locator(`${WIN('books')} .bkbar__title`).innerText()) === 'Read', JSON.stringify({ front: await front(p), size: await sizeOf(p, 'books'), named: await named(p, 'books'), title: await p.locator(`${WIN('books')} .bkbar__title`).innerText() }))
  // (Dom, 1 Dec: 'Left align "Read" and match styling to other apps'. It was small, in the middle of the bar)
  const readFront = await A.barStart(p, WIN('books'))
  const readName = await p.evaluate(({ R, O }) => { const of = (W, sel) => { const w = document.querySelector(W); const n = w?.querySelector(sel); if (!n) return null; const cs = getComputedStyle(n); return { left: Math.round(n.getBoundingClientRect().left - w.getBoundingClientRect().left + parseFloat(cs.paddingLeft)), size: cs.fontSize, weight: cs.fontWeight, family: cs.fontFamily.split(',')[0] } }; return { read: of(R, '.bkbar__title[data-name]'), own: of(O, '.storebar__name') } }, { R: WIN('books'), O: WIN('store') })
  check('Read’s name is at the left of its bar, after the window’s lights, in the letters the other stores’ names are in: 17px, bold', !!readName.read && readName.read.left < 110 && readName.read.size === '17px' && readName.read.weight === '700' && (!readName.own || (readName.own.left === readName.read.left && readName.own.size === readName.read.size && readName.own.weight === readName.read.weight && readName.own.family === readName.read.family)), JSON.stringify(readName))
  // ---- The Book Store's two faces (Dom, 1 Dec: "Book Store to have Home toggle (our books without titles like in
  // the ArtStore) + Catalog. Catalog = Images w/ info beneath. Home/Other = No images -> Beautiful photos that you
  // need to click in. This design system is consistent throughout the product"). Read opens on Home.
  const tail = (page) => page.url().replace(/^https?:\/\/[^/]+/, '')
  let parts = await partsOf(p)
  // (the control is My VIP's, made every store's: apps/storefront.tsx, StoreParts. Since 2 Dec it is Apple's glass
  // control (Dom: "Use the glass style switcher within apps that Apple has, rather than solid opacity throughout
  // apps"): a capsule of clear glass, the chosen part a lighter capsule of glass that slides to it, parts 28 high at 13)
  const readGlass = await p.locator(`${WIN('books')} .ss-window__bar .storeparts`).evaluate(A.glass)
  check('in the middle of Read’s bar is one control of two parts, Home and Catalog, with Home picked: in the middle of the window and of the bar’s height, drawn as .VIP’s control of three is, with its chosen capsule under Home', !!parts && parts.named === 'What the Book Store shows' && parts.says === 'Home* | Catalog' && Math.abs(parts.middle) <= 1 && Math.abs(parts.level) <= 1 && parts.part === '28 13px' && parts.under === 0, JSON.stringify(parts))
  const readInk = await p.evaluate((W) => { const w = document.querySelector(`${W} .ss-window`); return { look: w.dataset.look ?? null, words: getComputedStyle(w).color } }, WIN('books'))
  check('…and it is Apple’s glass control, not a solid grey one: a capsule of clear glass (what is behind it blurred and saturated through it), a bright hairline rim and a soft shadow; the chosen part, Home, a lighter capsule of glass under it, which slides; the words not chosen at 4.5:1 or better on it over black, over white and over a bright picture, and the chosen one too (Read follows the desk’s light and dark as Own does, since Dom’s note of 3 Dec: its words are the window’s)', A.isGlass(readGlass) && readGlass.chosen === 'Home' && readGlass.ink === readInk.words && (readInk.look === 'light' ? readInk.words === 'rgb(29, 29, 31)' : readInk.words === 'rgb(255, 255, 255)'), JSON.stringify({ readGlass, readInk }))
  check('it is a list of tabs with one stop for the Tab key, the part that is picked, and what it changes is the Book Store under it: a panel that part names', !!parts && parts.stops === 'Home' && parts.panel?.is === 'tabpanel' && parts.panel.named && parts.panel.here && parts.panel.face === 'home', JSON.stringify(parts))
  let onHome = await homeOf(p)
  // (Dom, 2 Dec: "Home tab should include images from all of the books (including the ones we love from others),
  // displayed how we currently have it". It was Shrug's own four alone)
  check('Home is every book, each named to a screen reader, in a list called “Books”: Shrug’s own four first, Chromatic, Build the Future, In Plain Sight and WS Catalog, and after them the forty-one it loves, in Catalog’s order', !!onHome && onHome.named === 'Books' && onHome.books.map((b) => b.name).join(' | ') === [...OURS, ...LOVED].map(([name]) => name).join(' | '), JSON.stringify(onHome?.books.map((b) => b.name)))
  const homeFirst = onHome
  check('no word is written on a book there or under it: no name, no price, no “Pre-order” and no line of who made it, and nothing else of a shelf is on Home', !!onHome && onHome.written === '' && onHome.books.every((b) => b.says === '' && b.marks === 0) && onHome.others === 0, JSON.stringify({ written: onHome?.written, others: onHome?.others, books: onHome?.books.map((b) => [b.name, b.says, b.marks]) }))
  // (each is whole, in a tile of its own shape, the tiles of a row one height, as Own's front sets its art out;
  // and they are large: the smallest is some 370 high in the window as it opens)
  const rows = onHome ? [...new Set(onHome.books.map((b) => b.top))].map((top) => onHome.books.filter((b) => b.top === top)) : []
  check('each is the book’s own photograph, whole, in a tile of the photograph’s own shape rounded as Own’s are; the tiles of a row are one height, and they are of Own’s front’s measures (Dom, 3 Dec: “can match closely with the ArtStore”), none less than 200 high', !!onHome && onHome.books.length === OURS.length + LOVED.length && onHome.books.every((b, i) => b.there && b.own && b.round === '20px' && b.tall >= 200 && (i >= OURS.length || b.src === ['chromatic-4', 'build-the-future-1', 'shrug-2027-1', 'ws-catalog-5'][i]) && b.alt === '') && rows.length >= 1 && rows.every((row) => row.every((b) => Math.abs(b.tall - row[0].tall) <= 1)), JSON.stringify(onHome?.books.map((b) => [b.name, b.src, b.there, b.own, `${b.wide}x${b.tall}`, b.top])))
  // (Dom, 3 Dec: "Remove Library from Read and keep this to books only (remove the left container, can match closely with the ArtStore)")
  const room = await p.evaluate((W) => { const w = document.querySelector(W); const m = w.querySelector('.bk-main'); const wr = w.getBoundingClientRect(); const mr = m.getBoundingClientRect(); return { side: w.querySelectorAll('.bk-side, nav').length, library: /Library/.test(w.innerText), pad: `${getComputedStyle(m).paddingLeft} ${getComputedStyle(m).paddingRight}`, whole: Math.round(mr.left - wr.left) === 0 && Math.round(wr.right - mr.right) === 0 } }, WIN('books'))
  check('Read is books only: no sidebar and no Library, nothing in the window says Library, and the Book Store is the whole window under the bar, its books 28 in from either side as Own’s pieces are; the desk’s address is Read’s own, with nothing after it', room.side === 0 && !room.library && room.pad === '28px 28px' && room.whole && /[?&]open=books$/.test(tail(p)), JSON.stringify({ room, at: tail(p) }))
  // The keyboard: Left and Right along the two, Home and End to their ends, and what it lands on is picked
  await p.locator(`${WIN('books')} .ss-window__bar [role="tab"][aria-selected="true"]`).focus()
  const keyed = []
  for (const key of ['ArrowRight', 'ArrowRight', 'End', 'Home', 'ArrowLeft']) {
    await p.keyboard.press(key)
    await p.waitForTimeout(450)
    const now = await partsOf(p)
    keyed.push(`${key}: ${now?.says} (${now?.keyboard}, ${now?.stops}, ${now?.panel?.face}, ${now?.under})`)
  }
  check('with the keyboard on it, Right picks Catalog and Right again comes round to Home, End picks Catalog and Home picks Home, and Left from Home goes round to Catalog: the part picked has the keyboard and the one stop, the lit segment is under it, and the Book Store shows that face', keyed.join(' / ') === 'ArrowRight: Home | Catalog* (Catalog, Catalog, catalog, 0) / ArrowRight: Home* | Catalog (Home, Home, home, 0) / End: Home | Catalog* (Catalog, Catalog, catalog, 0) / Home: Home* | Catalog (Home, Home, home, 0) / ArrowLeft: Home | Catalog* (Catalog, Catalog, catalog, 0)', keyed.join(' / '))
  // (Catalog goes by `all` in an address, and not by the word on the control: `catalog` is a book, WS Catalog,
  // whose page `?open=books&at=catalog` is and stays. src/os/doors.ts, BOOK_CATALOG)
  check('on Catalog the desk’s address names it, ?open=books&at=all, and Home is not there any more', /[?&]open=books&at=all$/.test(tail(p)) && (await homeOf(p)) === null && (await p.locator(`${WIN('books')} button.bk-photo`).count()) === 0, tail(p))
  await toFace(p, 'home')
  // A book pressed on Home opens on its own page, with no control in the bar there; the way back leads to Home
  await p.locator(`${WIN('books')} button.bk-photo[aria-label="Chromatic"]`).click()
  await frameOf(p, 'books').locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(500)
  const fromHome = { at: (await inFrame(p, 'books')).search, back: (await bar(p, 'books')).back, parts: await partsOf(p), address: tail(p) }
  check('a book pressed on Home opens on its own page in the same window, with the way back to the Book Store in the bar and no control there; the address names the book', fromHome.at === '?k=books&p=chromatic' && fromHome.back === 'Back to Book Store' && fromHome.parts === null && /[?&]open=books&at=chromatic$/.test(fromHome.address), JSON.stringify(fromHome))
  await goBack(p, 'books')
  await p.waitForTimeout(500)
  parts = await partsOf(p)
  onHome = await homeOf(p)
  check('the way back from it leads to Home, the face it was opened from, with the control in the bar again', parts?.says === 'Home* | Catalog' && onHome?.books.length === OURS.length + LOVED.length && /[?&]open=books$/.test(tail(p)), JSON.stringify({ parts: parts?.says, home: onHome?.books.length, at: tail(p) }))
  // (and so does a book Shrug loves: its page is the one Catalog opens, with "Go to Amazon")
  const lovedName = LOVED[2][0]
  await p.locator(`${WIN('books')} button.bk-photo[aria-label="${lovedName}"]`).click()
  await frameOf(p, 'books').locator(`.ui-media-pic[src*="loved-${lovedId(lovedName)}-"]`).waitFor({ timeout: 20000 })
  await p.waitForTimeout(500)
  const lovedFromHome = { at: (await inFrame(p, 'books')).search, back: (await bar(p, 'books')).back, title: (await p.locator(`${WIN('books')} .bkbar__title`).innerText()).trim(), go: await frameOf(p, 'books').getByText('Go to Amazon').count() }
  await goBack(p, 'books')
  await p.waitForTimeout(500)
  const backHome = { parts: (await partsOf(p))?.says, home: (await homeOf(p))?.books.length, at: tail(p) }
  check('a book Shrug loves, pressed on Home, opens on its own page, “Go to Amazon” on it; and the way back leads to Home', lovedFromHome.at === `?k=books&p=loved-${lovedId(lovedName)}` && lovedFromHome.back === 'Back to Book Store' && lovedFromHome.title === lovedName && lovedFromHome.go >= 1 && backHome.parts === 'Home* | Catalog' && backHome.home === OURS.length + LOVED.length && /[?&]open=books$/.test(backHome.at), JSON.stringify({ lovedFromHome, backHome }))
  // ---- Catalog: everything that can be had, each a cover with what is known of it beneath
  await toFace(p, 'catalog')
  let store = await bookStore(p)
  // (four of them since 1 Dec, when Dom took one out: "Remove 'What is Shrug' book from Book store")
  check('on Catalog Shrug’s four books are the first list, under a title that names it, “Books from Shrug”, with no price on the shelf, and the two to come marked Pre-order at the cover’s corner; What is Shrug? is not on the shelf', store.face === 'catalog' && store.first?.says === 'Books from Shrug' && store.first.is === 'H2' && store.first.names && store.first.over && store.ours.map((b) => `${b.name}${b.tab ? `: ${b.tab}` : ''}`).join(' | ') === 'Chromatic | Build the Future: Pre-order | In Plain Sight: Pre-order | WS Catalog' && store.ours.every((b, i) => b.under === 'Made by Shrug' && b.nth === `${i + 1} of 4`) && !/What is Shrug/i.test(JSON.stringify(store)), JSON.stringify({ first: store.first, ours: store.ours }))
  // (Dom, 1 Dec: "We should prioritise ours at the top, but also share theirs")
  check('after them, under a heading of their own, "Books we love", is a second list, which the heading names: forty-one books that are somebody else’s, each with who it is by under its name where Shrug’s say "Made by Shrug", and none with a tab on its cover or a day it ships', store.lists === 2 && store.head?.says === 'Books we love' && store.head.is === 'H2' && store.head.after && store.head.names && lovedAll(store), JSON.stringify({ head: store.head, theirs: store.theirs.map((b) => [b.name, b.under, b.nth, b.tab]) }))
  // (Dom, 1 Dec: "Increase size of Books we love title". It was a small grey label, 13px. And 2 Dec: "Match this font to
  // the one we're using elsewhere throughout the product": the two were a serif. They are Inter now, bold, at the 34px
  // he asked for the day before)
  check('“Books we love” is a title of the page and not a small label: set as “Books from Shrug” over Shrug’s own shelf is, in the product’s own letters, Inter, 34px and bold, larger than a book’s name under its cover', !!store.head && !!store.first && store.head.size === '34px' && store.head.weight === '700' && store.head.family === 'Inter Variable' && store.head.size === store.first.size && store.head.weight === store.first.weight && store.head.family === store.first.family && parseFloat(store.head.size) > parseFloat(store.name), JSON.stringify({ loved: store.head, ours: store.first, name: store.name }))
  const serifs = await p.evaluate((W) => [...document.querySelectorAll(`${W} .bk-main *, ${W} .bkbar *`)].filter((el) => el.childElementCount === 0 && el.textContent.trim() && !el.closest('.bk-drawn') && /serif|New York|Georgia|Palatino|Iowan/i.test(getComputedStyle(el).fontFamily.split(',')[0])).map((el) => el.textContent.trim().slice(0, 30)), WIN('books'))
  check('no words of the Book Store are in a serif', serifs.length === 0, JSON.stringify({ serifs }))
  check('on Home each book Shrug loves is the photograph Catalog has for it', homeFirst.books.slice(OURS.length).every((b, i) => !!b.src && b.src === store.theirs[i]?.photo) && homeFirst.books.slice(0, OURS.length).every((b, i) => b.src === store.ours[i]?.photo), JSON.stringify(homeFirst.books.map((b, i) => [b.src, [...store.ours, ...store.theirs][i]?.photo])))
  check('each book of theirs is under Shrug’s own photograph of it (Dom, 1 Dec): none has a cover drawn from its title', store.theirs.length === LOVED.length && store.theirs.every((b) => b.cover === 'a photograph'), JSON.stringify(store.theirs.map((b) => b.cover)))
  const cover = await p.evaluate((W) => { const o = document.querySelector(`${W} .bk-open`); const c = o.querySelector('.bk-cover').getBoundingClientRect(); const tab = document.querySelector(`${W} .bk-tab`).getBoundingClientRect(); const tc = document.querySelector(`${W} .bk-tab`).closest('.bk-cover').getBoundingClientRect(); return { wide: Math.round(c.width), by: o.querySelector(':scope > small').textContent, head: document.querySelector(`${W} .bk-head`).textContent.trim(), pills: document.querySelectorAll(`${W} .bk-pill`).length, tabRight: Math.round(tc.right - tab.right), tabTop: Math.round(tab.top - tc.top) } }, WIN('books'))
  check('the covers are of Own’s Catalog’s size, some 190 wide or more, each says Made by Shrug, the shelf has no line under its title, and the tab is at the cover’s top right', cover.wide >= 190 && cover.by === 'Made by Shrug' && cover.head === 'Books from Shrug' && cover.pills === 0 && cover.tabRight <= 16 && cover.tabTop <= 16, JSON.stringify(cover))
  const catalogTiles = await p.evaluate((W) => { const c = document.querySelector(`${W} .bk-cover`); const r = c.getBoundingClientRect(); const name = document.querySelector(`${W} .bk-open > b`); return { shape: Math.round((r.width / r.height) * 100) / 100, round: getComputedStyle(c).borderRadius, name: `${getComputedStyle(name).fontSize} ${getComputedStyle(name).fontWeight}`, side: document.querySelectorAll(`${W} .bk-side`).length } }, WIN('books'))
  // (Own’s Catalog, store/src/app.css: tiles four by five, rounded 20, the name under each at 15 and medium)
  check('Catalog’s tiles are Own’s Catalog’s: four by five, rounded 20, the name under each at 15px and medium; and there is no sidebar', catalogTiles.shape === 0.8 && catalogTiles.round === '20px' && catalogTiles.name === '15px 500' && catalogTiles.side === 0, JSON.stringify(catalogTiles))
  await p.locator(`${WIN('books')} .bk-open`, { hasText: 'WS Catalog' }).click()
  let k = frameOf(p, 'books')
  await k.locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(500)
  at = await inFrame(p, 'books')
  const head = await p.evaluate((W) => ({ title: document.querySelector(`${W} .bkbar__title`).textContent, back: document.querySelector(`${W} button.bkbar__back`)?.textContent.trim() ?? null, shelf: document.querySelector(`${W} .bk`).hidden }), WIN('books'))
  check('a book opens on the store\'s own page for it, in the same window, under its name, with a way back', at.path === '/vip/store/' && at.search === '?k=books&p=catalog' && head.title === 'WS Catalog' && head.back === 'Back to Book Store' && head.shelf, JSON.stringify({ at, head }))
  check('a book\'s page fits the window', at.over <= 0 && at.wide <= 0, JSON.stringify(at))
  // (the book whose name in the store is "catalog": its address is its own, and is not Catalog's, which is `all`)
  check('on a book’s page the Book Store’s control is not in the bar, and the address names the book, ?open=books&at=catalog', (await partsOf(p)) === null && /[?&]open=books&at=catalog$/.test(tail(p)), tail(p))
  const others = await k.locator('.ui-rail a, .ui-rail button').evaluateAll((els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()).join(' | '))
  check('what is along its foot is the other books, and nothing of another store', /Chromatic/.test(others) && !/Art No|America Must Win|Workspace/.test(others), others)
  // (a book of Shrug's is set out as a piece is, since Dom's second page of 2 Dec: its name, its words and Own's row,
  // which says what will be paid, the book and its postage, and turns into the two ways to pay where it is)
  const bookPage = await words(k)
  let bookRow = await k.locator('.ui-own').first().evaluate(A.row)
  check('a book of Shrug’s in stock is its name, its words and the row: what will be paid with its postage, $105, and that it is available, with “Buy” on the plain white button; no quantity and no table of sums', /^WS Catalog \| .+ \| \$105 · Available now \| Buy$/.test(bookPage) && bookRow.says === '$105 · Available now' && bookRow.button === 'Buy' && bookRow.plain && (await k.locator('.ui-qty, .ui-card.rows').count()) === 0 && !/points?\b/i.test(bookPage), bookPage)
  // "Buy" puts it in the cart and opens .VIP on it (Dom's third list of 2 Dec): the cart begins with their email, and
  // the address they have on file, a part to each field
  const bookCart = await A.buy(k)
  await p.waitForTimeout(600)
  bookRow = await k.locator('.ui-own').first().evaluate(A.row)
  // (the cart page first, with its sums, then Check Out, the form: Dom, 8 Dec)
  const bookSums = (await bookCart.locator('.cx').evaluate(A.checkout)).sums
  await A.toCheckout(bookCart)
  const bookCo = { ...(await bookCart.locator('.cx').evaluate(A.checkout)), sums: bookSums }
  const bookAsks = bookCo.fields.filter((x) => !['cardnumber', 'exp-date', 'cvc'].includes(x.name)).map((x) => x.has).join(' | ')
  check('“Buy” puts the book in the cart, and .VIP, opened from the count on its icon, is the cart; the book’s row is as it was, its button saying “Added” still (the pointer has not come back over it: Dom, 9 Dec), with nothing to fill in', (await front(p)) === 'myvip' && bookRow.button === 'Added' && !bookRow.pays && (await k.locator('section.ui-col input').count()) === 0, JSON.stringify(bookRow))
  check('the cart begins with their email and the address they have on file, for $105 ($100 and $5 to send it)', bookAsks === 'riley@example.test | Riley Chen | United States | 1 Example St |  | San Francisco | 94110 | California' && bookCo.button.says === 'Pay $105.00' && bookCo.sums.Shipping === '$5.00', JSON.stringify({ bookAsks, button: bookCo.button }))
  await A.card(bookCart)
  // (.VIP, which the cart is in, goes back to the page behind its cog, where it was; and Read is brought to the front)
  await p.evaluate(() => window.shrugDesk.open('yours'))
  await p.waitForTimeout(600)
  await openApp(p, 'books')
  await p.waitForTimeout(900)
  await p.locator(`${WIN('books')} button.bkbar__back`).click()
  await p.waitForTimeout(700)
  const mine = await p.evaluate((W) => ({ shelf: !document.querySelector(`${W} .bk`).hidden }), WIN('books'))
  check('bought, and back at the shelf: the book says they own it', mine.shelf && /WS Catalog: You own this/.test(await shelf()), JSON.stringify({ mine, shelf: await shelf() }))
  parts = await partsOf(p)
  check('the way back from a book opened on Catalog leads to Catalog, the face it was opened from: the control is in the bar again with Catalog picked, and the address is Catalog’s', parts?.says === 'Home | Catalog*' && parts.panel?.face === 'catalog' && /[?&]open=books&at=all$/.test(tail(p)), JSON.stringify({ parts: parts?.says, at: tail(p) }))
  // (Home says nothing of how a book stands, to them either: what they own is marked on Catalog and on the book's page)
  await toFace(p, 'home')
  onHome = await homeOf(p)
  check('on Home the book they bought is its photograph still, with nothing written on it', onHome?.books.length === OURS.length + LOVED.length && onHome.written === '' && onHome.books.every((b) => b.marks === 0), JSON.stringify({ written: onHome?.written }))
  await toFace(p, 'catalog')
  // ---- a book that is somebody else's (Dom, 1 Dec: "they should have a 'Purchase on Amazon' button that takes
  // them to the Amazon link for the product"). It opens its page as any book does; it has no price here and
  // cannot be ordered here, and where a book of Shrug's has its button it has the way to Amazon, in a tab of its
  // own: the book's own page there, by Amazon's number for it (Dom, 1 Dec; until then it was a search of Amazon's
  // books for its name and who it is by). The link is read, not followed: nothing here depends on Amazon.
  await p.locator(`${WIN('books')} .bk-open`, { hasText: 'Zero to One' }).click()
  await k.locator('.ui-col a.ui-btn', { hasText: 'Go to Amazon' }).waitFor({ timeout: 20000 })
  await p.waitForTimeout(500)
  at = await inFrame(p, 'books')
  let theirs = await theirPage(k)
  const theirHead = await p.evaluate((W) => ({ title: document.querySelector(`${W} .bkbar__title`).textContent, back: document.querySelector(`${W} button.bkbar__back`)?.textContent.trim() ?? null, shelf: document.querySelector(`${W} .bk`).hidden }), WIN('books'))
  const readInside = await A.barStart(p, WIN('books'))
  check('Read’s way back, “‹ Book Store”, has its chevron begin exactly where “Read” begins on its shelf, to within half a pixel, as Own’s does (Dom, 2 Dec: "Left align the arrow… throughout the apps")', readFront.name !== null && readInside.chevron !== null && Math.abs(readInside.chevron - readFront.name) <= 0.5 && readInside.back.tall >= 28, JSON.stringify({ front: readFront, inside: readInside }))
  check('a book of theirs opens its own page in the same window, as a book of Shrug’s does: under its name, with the way back to the Book Store, and it fits the window', at.path === '/vip/store/' && at.search === '?k=books&p=loved-zero-to-one' && theirHead.title === 'Zero to One' && theirHead.back === 'Back to Book Store' && theirHead.shelf && at.over <= 0 && at.wide <= 0, JSON.stringify({ at, theirHead }))
  check('its page says who it is by under its name, then what the book is, and where the button would be has a link, "Go to Amazon", which opens in a tab of its own with no way back to this page, on the book’s own page on Amazon', elsewhere(theirs, 'Zero to One', 'Peter Thiel with Blake Masters'), JSON.stringify(theirs))
  // (Dom, 2 Dec: "Grey Purchase on Amazon needs to be a better looking colour (white). Called Go to Amazon. Smaller
  // button". It is the button Own's is, store/src/app.css .ui-btn.plain, at Own's size, .ui-btn.out)
  const amazonButton = await outButton(k)
  check('“Go to Amazon” is the plain button Own’s “Own” is, at its measures, Apple’s Buy button’s: 36 tall, 16 of room at each side of its words and no wider, in 14px type, at the column’s left; on a dark page solid white with near-black words, on a white page the same turned over; no glass behind it either way', amazonButton.says === 'Go to Amazon' && amazonButton.plain && A.applesBuy(amazonButton) && amazonButton.wide < amazonButton.room / 2 && amazonButton.atLeft && (amazonButton.look.light ? amazonButton.look.bg === 'rgb(20, 20, 20)' && amazonButton.look.words === 'rgb(255, 255, 255)' : amazonButton.look.bg === 'rgb(255, 255, 255)' && amazonButton.look.words === 'rgb(20, 20, 20)') && amazonButton.look.glass === 'none' && amazonButton.look.image === 'none', JSON.stringify(amazonButton))
  // (Dom, 1 Dec: "Use a full screen photo for the preview + use the short description of the book found on Amazon")
  check('what the book is, under who it is by, is its own line from Amazon, word for word as the store keeps it (store/shared/loved.ts), set as a paragraph to read and not a caption: the page’s own 15px, well leaded, some fifty characters to a line', !!LOVED_LINES['zero-to-one'] && theirs.about?.says === LOVED_LINES['zero-to-one'] && theirs.about.is === 'P' && theirs.about.after === 'by' && theirs.about.type === '15px' && theirs.about.lead >= 1.5 && theirs.about.lines >= 3 && theirs.about.perLine >= 35 && theirs.about.perLine <= 62, JSON.stringify(theirs.about))
  // Its photograph fills the tile. Shrug's photographs of these books are upright, and the tile is not: the
  // photograph is drawn across the whole tile, about the book, and cut at its head and foot. It is never drawn
  // so large that the book's cover is cut: a cover that is most of its photograph (some of them, at this
  // size of window) is as large as leaves it whole, the tile's height filled, and what the tile has to spare at
  // its sides is the photograph's own light, out of focus, which its sides fade into
  const lovedShots = []
  for (const [name] of LOVED) {
    await k.locator(`.ui-rail ol a[href$="at=loved-${lovedId(name)}"]`).evaluate((a) => a.click())
    await k.locator(`.ui-media-pic[src*="loved-${lovedId(name)}-"]`).waitFor({ timeout: 20000 })
    await k.locator('.ui-media-pic').evaluate((img) => img.complete || new Promise((done) => { img.addEventListener('load', done, { once: true }); setTimeout(done, 8000) }))
    await p.waitForTimeout(350)
    lovedShots.push({ name, ...(await lovedShot(k)), line: (await k.locator('.ui-name .ui-about').count()) ? await k.locator('.ui-name .ui-about').innerText() : null, over: (await inFrame(p, 'books')).over })
  }
  check('each of the forty-one books’ pages has Shrug’s photograph of it, in its own shape, with the book’s cover whole in the tile and room about it: one picture, but for the three that have a second (Zero to One, Read Write Own and Built to Grow), which have a dot for each', lovedShots.length === LOVED.length && LOVED.length === 41 && lovedShots.every((x) => x.src === `loved-${lovedId(x.name)}-1` && x.loaded && x.about && x.whole && x.unstretched && x.dots === (TWO_SHOTS.includes(x.name) ? 2 : 0)), JSON.stringify(lovedShots.filter((x) => !(x.loaded && x.about && x.whole && x.unstretched)).map((x) => [x.name, x.src, x.loaded, x.whole])))
  check('the photograph fills the tile from edge to edge wherever the cover leaves it room to (most of them, in the window as it opens), and is never small on a dim ground: where it cannot, the tile’s height is filled and the photograph’s own light is at its sides', lovedShots.filter((x) => x.fills).length >= 10 && lovedShots.every((x) => x.fills || (x.tall && x.soft && x.spare > 0 && x.spare < 90)), JSON.stringify(lovedShots.map((x) => [x.name, x.tile, x.fills ? 'fills' : `spare ${x.spare}`])))
  check('and each page says that book’s own line, word for word as the store keeps it, and still fits the window; The 1% Diary, which has no page on Amazon to take one from, says none', lovedShots.every((x) => (NO_AMAZON.includes(x.name) ? !LOVED_LINES[lovedId(x.name)] && x.line === null : !!LOVED_LINES[lovedId(x.name)] && x.line === LOVED_LINES[lovedId(x.name)]) && x.over <= 0), JSON.stringify(lovedShots.filter((x) => x.line !== (LOVED_LINES[lovedId(x.name)] ?? null) || x.over > 0).map((x) => [x.name, x.over, x.line])))
  // (Dom, 3 Dec: "Check for Amazon links - if they don't exist (like for the Virgil one) you can just avoid adding any button". The Virgil Abloh
  // book turned out to have a page; The 1% Diary has none)
  await k.locator('.ui-rail ol a[href$="at=loved-the-1-diary"]').evaluate((a) => a.click())
  await k.locator('.ui-media-pic[src*="loved-the-1-diary-"]').waitFor({ timeout: 20000 })
  await p.waitForTimeout(350)
  const noWayOut = await theirPage(k)
  check('a book with no page on Amazon has no button at all: its page is its photograph, its name and who it is by, with no link, nothing to press and nothing of a price', noWayOut.name === 'The 1% Diary' && noWayOut.by === 'by The Diary Of A CEO' && noWayOut.link === null && noWayOut.about === null && noWayOut.others === 0 && noWayOut.sums === 0 && !noWayOut.money && noWayOut.says === 'The 1% Diary | by The Diary Of A CEO', JSON.stringify(noWayOut))
  await k.locator('.ui-rail ol a[href$="at=loved-virgil-abloh-figures-of-speech"]').evaluate((a) => a.click())
  await k.locator('.ui-media-pic[src*="loved-virgil-abloh-figures-of-speech-"]').waitFor({ timeout: 20000 })
  await p.waitForTimeout(350)
  check('the Virgil Abloh book, which Amazon does have, has the way to its page there as the others do', elsewhere(await theirPage(k), 'Virgil Abloh: Figures of Speech', 'Virgil Abloh'), JSON.stringify(await theirPage(k)))
  check('nothing of a price or an order is on it, for a member with an address on file either: no price, no sums, no points, no quantity, no field for a code, and nothing to press but the link', theirs.sums === 0 && theirs.others === 0 && !theirs.money && (await k.locator('.ui-col .ui-item, .ui-col .co-head').count()) === 0, JSON.stringify(theirs))
  await p.locator(`${WIN('books')} button.bkbar__back`).click()
  await p.waitForTimeout(600)
  store = await bookStore(p)
  check('back at the shelf, the book they looked at is as it was: nothing says it is theirs, or anything else of how it stands', lovedAll(store) && store.ours.find((b) => b.name === 'WS Catalog')?.tab === 'You own this', JSON.stringify(store.theirs.slice(0, 2)))
  // ---- a book's page in the store: its pictures, and the arrows over them
  // (the Library and its reader were here until Dom's note of 3 Dec, "Remove Library from Read": the desk's Read has
  // neither. The phone's Read keeps its Library, and its checks hold it: phone-native, phone-apps)
  parts = await partsOf(p)
  check('back at the Book Store from a book’s page, it is on the face it was left on, Catalog, with its control in the bar and its address', parts?.says === 'Home | Catalog*' && parts.panel?.face === 'catalog' && /[?&]open=books&at=all$/.test(tail(p)), JSON.stringify({ parts: parts?.says, at: tail(p) }))
  // (The shelf is drawn afresh. Each of the forty-one has had its own page open by now, with a
  // larger size of its photograph than its cover wants: the browser begins to ask for that size again and gives
  // it up for the cover's own, which `A.wrong` does not count as something gone wrong. What is held here is that
  // nothing is missing for it: every cover on the shelf has its photograph)
  const covers = await p.evaluate(async (W) => { const all = [...document.querySelectorAll(`${W} .bk-shelf .bk-cover img`)]; for (const img of all) { img.scrollIntoView({ block: 'center' }); if (!img.complete) await new Promise((done) => { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); setTimeout(done, 6000) }) } document.querySelector(`${W} .bk-shelf .bk-cover`)?.scrollIntoView({ block: 'center' }); return all.map((img) => ({ src: (img.currentSrc || img.src).split('/').pop(), there: img.complete && img.naturalWidth > 100 })) }, WIN('books'))
  await p.waitForTimeout(300)
  check('back at the Book Store, after each book’s page, every cover on the shelf has its photograph: Shrug’s own that have one, and each of the forty-one', covers.length >= 15 && covers.every((c) => c.there) && covers.filter((c) => /^loved-/.test(c.src)).length === LOVED.length, JSON.stringify(covers.filter((c) => !c.there)))
  await p.locator(`${WIN('books')} .bk-open`, { hasText: 'Chromatic' }).click()
  k = frameOf(p, 'books')
  await k.locator('.ui-media-pic').first().waitFor({ timeout: 20000 }); await p.waitForTimeout(500)
  const arrows = () => k.locator('body').evaluate(() => ({ at: document.querySelector('.ui-dots')?.getAttribute('aria-label') ?? '', prev: document.querySelectorAll('.ui-media .ui-round.prev, .up-media .ui-round.prev').length, next: document.querySelectorAll('.ui-media .ui-round.next, .up-media .ui-round.next').length }))
  let shotAt = await arrows()
  const shotsAll = Number(/of (\d+)/.exec(shotAt.at)?.[1] ?? 0)
  check('on a book’s first picture there is no arrow back (it could be taken for the way back to the shelf), only the one on', shotsAll >= 2 && /^Picture 1 of/.test(shotAt.at) && shotAt.prev === 0 && shotAt.next === 1, JSON.stringify(shotAt))
  // (Dom's "Only when you hover over it do the arrows appear", 1 Dec, evening, was said of Own: a piece's page)
  await p.mouse.move(8, 400); await p.waitForTimeout(300)
  check('a book’s arrow is in sight without the pointer over its picture, as it was: it is a piece’s, in Own, that waits for the pointer', (await k.locator('.ui-media .ui-round.next').evaluate((el) => +getComputedStyle(el).opacity)) === 1)
  await k.locator('.ui-round.next').first().click(); await p.waitForTimeout(300)
  shotAt = await arrows()
  check('from the second picture on there is one', /^Picture 2 of/.test(shotAt.at) && shotAt.prev === 1, JSON.stringify(shotAt))
  for (let n = 2; n < shotsAll; n++) { await k.locator('.ui-round.next').first().click(); await p.waitForTimeout(200) }
  shotAt = await arrows()
  check('and on its last picture there is no arrow on', shotAt.at === `Picture ${shotsAll} of ${shotsAll}` && shotAt.prev === 1 && shotAt.next === 0, JSON.stringify(shotAt))
  // How many of a book: the slider, since Dom's third list of 2 Dec ("The slider that we have inside ArtStore to choose
  // the type of art piece can function as a quantity slider within the books app. Max is enterprise, which changes the
  // button to contact us. Max is 20 books", and "the price can go down"). It opens at one copy, and its row says what
  // one copy comes to, with its postage. (There is no picker or table of sums, as since his second page of 2 Dec)
  const oneOf = await k.locator('.ui-own').first().evaluate(A.row)
  check('a book’s page has no picker and no table of sums, and its row says what one copy comes to with its postage, $45, and that it is available', (await k.locator('.ui-qty, .ui-card.rows').count()) === 0 && oneOf.says === '$45 · Available now' && oneOf.button === 'Buy', JSON.stringify(oneOf))
  {
    /** The copies' slider on a book's page, and the row under it. */
    const copiesNow = () =>
      k.locator('.ui-col').first().evaluate((col) => {
        const slide = col.querySelector('.ui-slide')
        if (!slide) return null
        const thumb = slide.querySelector('[role=slider]')
        const own = col.querySelector('.ui-own')
        const name = col.querySelector('.ui-name').getBoundingClientRect()
        const at = (el) => { const r = el.getBoundingClientRect(); return `${Math.round(r.top * 2) / 2}+${Math.round(r.height * 2) / 2}` }
        return {
          named: thumb.getAttribute('aria-label'), range: `${thumb.getAttribute('aria-valuemin')}-${thumb.getAttribute('aria-valuemax')}`, now: +thumb.getAttribute('aria-valuenow'), text: thumb.getAttribute('aria-valuetext'),
          // (it is the track and the thumb alone: no price over the thumb, no words under the track, no beads on it)
          plain: slide.classList.contains('ui-slide--plain'), over: slide.querySelector('.ui-slide__over, .ui-slide__price')?.textContent ?? null, words: [...slide.querySelectorAll('.ui-slide__words span')].map((el) => el.textContent).join(' | '), beads: slide.querySelectorAll('.ui-slide__track i').length, tall: Math.round(slide.getBoundingClientRect().height),
          between: slide.getBoundingClientRect().top >= name.bottom && !!own && own.getBoundingClientRect().top >= slide.getBoundingClientRect().bottom,
          row: own?.querySelector('.ui-own__says')?.innerText.replace(/\s+/g, ' ').trim() ?? null, button: own?.querySelector('.ui-btn')?.textContent.trim() ?? null,
          // (the row's words are whole, none under its button)
          whole: (() => { const says = own?.querySelector('.ui-own__says'); return !says || says.scrollWidth <= says.clientWidth + 1 })(),
          // (where everything stands: the panel, its name, the slider and the row; and the row's button in it)
          place: [col, col.querySelector('.ui-name'), slide, own].map((el) => (el ? at(el) : '-')).join(' ') + ` scrolls:${col.scrollHeight > col.clientHeight}`, buttonTop: own?.querySelector('.ui-btn') ? Math.round(own.querySelector('.ui-btn').getBoundingClientRect().top - own.getBoundingClientRect().top) : null,
          // (the ring: only while the keyboard has it, and whole inside the panel, which cuts whatever is past its edge)
          ringed: slide.hasAttribute('data-keyed') && getComputedStyle(thumb).outlineStyle !== 'none', ringRoom: Math.round((thumb.getBoundingClientRect().left - col.getBoundingClientRect().left) * 2) / 2,
        }
      })
    // (the table the store's rules keep, read from where it is kept: a PLACEHOLDER until Dom gives the numbers)
    const RULES = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'store', 'shared', 'rules.ts'), 'utf8')
    const STEPS = [...RULES.slice(RULES.indexOf('export const COPY_STEPS'), RULES.indexOf('export const offFor')).matchAll(/\{ from: (\d+), off: ([\d.]+) \}/g)].map((m) => ({ from: +m[1], off: +m[2] }))
    const offAt = (n) => STEPS.reduce((off, step) => (n >= step.from ? step.off : off), 0)
    const dollars = (cents) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`
    const opens = await copiesNow()
    // (Dom, 3 Dec, of the slider as it was, with "1 · $45" over its thumb and "1 5 10 Enterprise" under its track: "Simply
    // this massively. It's just a standard quantity selection slider without any of the bottom labels (or top labels)")
    check('between its words and its row is a plain slider, counting copies: “How many copies”, twenty stops from one, at one to begin with; it is the track and the thumb and nothing else, no words under it, nothing over the thumb and no beads, 28 tall; read out as “1 copy, $45”', !!opens && opens.named === 'How many copies' && opens.range === '0-19' && opens.now === 0 && opens.text === '1 copy, $45' && opens.plain && opens.over === null && opens.words === '' && opens.beads === 0 && opens.tall === 28 && opens.between, JSON.stringify({ opens, STEPS }))
    const thumb = k.locator('.ui-slide__thumb')
    // ("This slider is cut off on the left": the ring a press left round the thumb, which the panel's edge cut. A press
    // of the pointer leaves no ring; the keyboard's ring is whole, the panel having room for it at its side)
    const run0 = await k.locator('.ui-slide__run').boundingBox()
    await p.mouse.click(run0.x + 11, run0.y + run0.height / 2); await p.waitForTimeout(300)
    const pressed = await copiesNow()
    await thumb.press('ArrowRight'); await thumb.press('ArrowLeft'); await p.waitForTimeout(350)
    const keyedAtOne = await copiesNow()
    check('pressed with the pointer the thumb has the keys and no ring; moved by a key it is ringed, and at one copy, at the panel’s left, the ring is whole: the panel has 6 of room there for its 5', pressed.now === 0 && !pressed.ringed && (await thumb.evaluate((el) => el === document.activeElement)) && keyedAtOne.now === 0 && keyedAtOne.ringed && keyedAtOne.ringRoom >= 5, JSON.stringify({ pressed: [pressed.ringed, pressed.ringRoom], keyed: [keyedAtOne.ringed, keyedAtOne.ringRoom] }))
    await thumb.focus()
    const said = []
    for (let n = 2; n <= 19; n++) { await thumb.press('ArrowRight'); await p.waitForTimeout(120); said.push(await copiesNow()) }
    // (what one copy is and what the post is, from one copy and two: the rest are held to the table)
    const two = said[0]
    const each1 = 4000
    const post = 500
    const expected = (n) => n * Math.round((each1 * (1 - offAt(n))) / 10) * 10 + post
    const wrong = said.map((x, i) => ({ n: i + 2, x })).filter(({ n, x }) => x.text !== `${n} copies, ${dollars(expected(n))}` || x.over !== null || x.row !== `${dollars(expected(n))} · ${n} copies` || !x.whole || x.button !== 'Buy')
    check('the right arrow counts up a copy at a time to nineteen, and what they come to goes down by the table, postage once: two are $85; from 5 each is 5% less, from 10, 10% less (the placeholder table, store/shared/rules.ts); the row says what will be paid and how many, "$271 · 7 copies", where at one copy it says how it stands; the row’s words are whole at every count, none under its button', two?.text === '2 copies, $85' && two?.row === '$85 · 2 copies' && wrong.length === 0 && said[5].row === `${dollars(expected(7))} · 7 copies`, JSON.stringify({ two: two?.text, wrong: wrong.slice(0, 3), seven: said[5]?.row }))
    await thumb.press('ArrowRight'); await p.waitForTimeout(400)
    const twenty = await copiesNow()
    check('at twenty the row has no price: it says “20 or more copies”, and its button is “Contact us”; read out as “20 or more copies”', twenty.text === '20 or more copies' && twenty.over === null && twenty.row === '20 or more copies' && twenty.button === 'Contact us' && !/\$/.test(twenty.row), JSON.stringify(twenty))
    // (Page Up and Page Down go five at a time, and Home and End to the ends)
    const keyed = []
    for (const key of ['Home', 'PageUp', 'PageUp', 'PageDown', 'End', 'PageDown', 'Home', 'PageDown']) { await thumb.press(key); await p.waitForTimeout(150); keyed.push(`${key}: ${(await copiesNow()).now + 1}`) }
    check('Page Up and Page Down go five copies at a time, Home and End to one and to twenty, and no further than either', keyed.join(' | ') === 'Home: 1 | PageUp: 6 | PageUp: 11 | PageDown: 6 | End: 20 | PageDown: 15 | Home: 1 | PageDown: 1', keyed.join(' | '))
    // …and by the pointer: a press on the track takes it to the count there, and it can be dragged
    const box = await k.locator('.ui-slide__run').boundingBox()
    const xOf = (n) => box.x + 11 + ((n - 1) / 19) * (box.width - 22)
    await p.mouse.click(xOf(20), box.y + box.height / 2); await p.waitForTimeout(400)
    const pressedEnd = await copiesNow()
    await p.mouse.move(xOf(20), box.y + box.height / 2)
    await p.mouse.down()
    await p.mouse.move(xOf(3), box.y + box.height / 2, { steps: 8 })
    await p.mouse.up()
    await p.waitForTimeout(400)
    const draggedTo = await copiesNow()
    check('by the pointer: pressed at its end it is twenty, “Contact us”; dragged back to the third stop it is three copies, $125, with Buy', pressedEnd.now === 19 && pressedEnd.button === 'Contact us' && draggedTo.now === 2 && draggedTo.text === '3 copies, $125' && draggedTo.row === '$125 · 3 copies' && draggedTo.button === 'Buy', JSON.stringify({ pressedEnd, draggedTo }))
    // ("Contact us" begins the store's request, the Private Collection's, for so many copies of this book: an address,
    // typed where the row's words and button were; then thanks, where its words were, Dom, 3 Dec: "Requested. We'll
    // write to you about it. → Thanks. We'll be in touch!"; in the demo nothing is sent, and its one line of notes says so)
    await thumb.focus(); await thumb.press('End'); await p.waitForTimeout(300)
    await k.locator('.ui-own--bulk .ui-btn').click(); await p.waitForTimeout(400)
    const bulkNow = () => k.locator('.ui-col').first().evaluate((col) => { const row = col.querySelector('.ui-own--bulk'); const field = row?.querySelector('.ui-ask input[type=email]'); return { field: field ? { in: 'the row', tall: Math.round(field.getBoundingClientRect().height), focused: document.activeElement === field, named: field.getAttribute('aria-label'), invalid: field.getAttribute('aria-invalid') === 'true' } : null, says: row?.querySelector('.ui-own__says')?.innerText.replace(/\s+/g, ' ').trim() ?? null, note: row?.querySelector('.ui-ask__note')?.innerText.replace(/\s+/g, ' ').trim() ?? null, alert: row?.querySelector('.ui-ask__note [role=alert]')?.textContent.trim() ?? null, button: row?.querySelector('.ui-btn')?.textContent.trim() ?? null, under: col.querySelectorAll('.ui-ask__done, .ui-ask__said').length } })
    const asked = await bulkNow()
    const stood = [(await copiesNow()).place]
    let mistyped = null
    let requested = null
    if (asked.field) {
      await k.locator('.ui-own--bulk .ui-ask input[type=email]').fill('nope')
      await k.locator('.ui-own--bulk .ui-ask input[type=email]').press('Enter'); await p.waitForTimeout(300)
      mistyped = await bulkNow()
      stood.push((await copiesNow()).place)
      await k.locator('.ui-own--bulk .ui-ask input[type=email]').fill('sam@example.com')
      await k.locator('.ui-own--bulk .ui-ask input[type=email]').press('Enter')
    } else {
      // (someone the desk knows is asked to confirm the address it has)
      await k.locator('.ui-own--bulk .ui-btn').click()
    }
    await k.locator('.ui-own--bulk .ui-own__thanks').waitFor({ timeout: 10000 }).catch(() => {})
    await p.waitForTimeout(300)
    requested = await bulkNow()
    stood.push((await copiesNow()).place)
    check('“Contact us” begins the store’s request for twenty or more copies: an address is asked for in the row itself, a field 36 tall where its words and button were, named “Email”, with the keys (or the one the desk knows is confirmed); what is not an address is said in the row’s line of notes, and nothing is put under the row for it', (asked.field ? asked.field.tall === 36 && asked.field.focused && asked.field.named === 'Email' && asked.says === null && asked.button === null && mistyped?.field?.invalid === true && mistyped.alert === 'That isn’t an email address.' : /^Contact us as /.test(asked.button ?? '')) && asked.under === 0 && requested.under === 0, JSON.stringify({ asked, mistyped }))
    check('…and then it says “Thanks. We’ll be in touch!” where the row’s words were, once, and in the demo that nothing was sent; the button rests as Requested', requested.says === 'Thanks. We’ll be in touch!' && requested.note === 'Demo: nothing was sent.' && requested.button === 'Requested' && requested.field === null, JSON.stringify(requested))
    // ("The right sided panel shouldn't move up/down based on selections": Dom, 3 Dec. The panel, its name, the slider
    // and the row stand where they stood at one copy, at every count, at twenty, while an address is typed, when it is
    // not one, and once it is asked; and the panel never has to be scrolled)
    const places = [...new Set([opens, ...said, twenty, pressedEnd, draggedTo].map((x) => x.place).concat(stood))]
    check('nothing in the panel moves, whatever is picked: the panel, the book’s name, the slider and the row stand in one place at every count from one to twenty, while an address is typed for twenty or more, when it is not one, and once it is asked; the row’s button is in one place too', places.length === 1 && /scrolls:false$/.test(places[0]) && new Set([opens, ...said, twenty].map((x) => x.buttonTop)).size === 1, JSON.stringify(places))
    // (the count is handed on to the cart: stripe-checkout.cjs holds three copies going in as three, at the sum the
    // row said. The slider is left at one copy here)
    await thumb.focus(); await thumb.press('Home'); await p.waitForTimeout(300)
  }
  await p.locator(`${WIN('books')} button.bkbar__back`).click(); await p.waitForTimeout(500)
  home = await words(v, 'body')
  check('the book is in .VIP\'s orders at once, beside the piece from Own', /WS Catalog/.test(home) && /America Must Win/.test(home), home.slice(home.indexOf('Purchase history'), home.indexOf('Purchase history') + 260))

  // ---- closed and opened again: at its beginning (Dom, 2 Dec: "Reopening an app after closing it should open at the
  // beginning step"), which for someone logged in is its store on Read; and after a reload, what is theirs is still
  // behind the cog. (It came back where it was left, behind the cog, until then)
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await p.waitForTimeout(500)
  await p.locator(`${WIN('myvip')} button[aria-label^="Close"]`).click()
  await p.waitForTimeout(600)
  await p.locator('.menubar__login').click()
  await p.locator('.account__row', { hasText: 'Open .VIP' }).click()
  await p.waitForTimeout(900)
  const begun = await p.evaluate((M) => ({ face: document.querySelector(`${M} [data-face]`)?.dataset.face ?? null, frames: document.querySelectorAll(`${M} iframe`).length }), WIN('myvip'))
  // (its beginning has been the welcome page since Dom's notes of 8 Dec, the cart being empty: "Landing page (nothing
  // in cart) is just Welcome to .VIP". Until then it was its store, on Read)
  check('closed and opened again from the desk\'s sheet: .VIP is in front, at its beginning, the welcome page, the cart being empty (no longer behind the cog where it was left), and the sheet is put away', (await front(p)) === 'myvip' && (await p.locator('.account').count()) === 0 && begun.face === 'welcome' && begun.frames === 0, JSON.stringify({ front: await front(p), begun }))
  check('nothing went wrong on the way', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await p.reload({ waitUntil: 'load' })
  await p.waitForTimeout(1800)
  await yoursOf(p)
  v = frameOf(p, 'myvip')
  await v.locator('.mc').first().waitFor({ timeout: 20000 })
  at = await inFrame(p, 'myvip')
  check('after a reload they are still logged in, and what is theirs is behind .VIP’s cog as it was', at.path === '/vip/store/' && (await p.locator('.menubar__login').innerText()).trim() !== 'Log In', JSON.stringify(at))
  await t.ctx.close()

  // ================= My VIP, to a visitor, and to someone who logs in there
  t = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' }))
  p = t.page
  await p.waitForTimeout(1600)
  await yoursOf(p)
  v = frameOf(p, 'myvip')
  await v.locator('.ui-door').waitFor({ timeout: 20000 })
  const door = await words(v, '.ui-door')
  check('a visitor who goes behind .VIP’s cog is asked to log in for what is theirs, as that page always asked', (await sizeOf(p, 'myvip')) === '1120x720' && /Log in to see .VIP/.test(door) && (await p.locator(`${WIN('myvip')} .myvip__door`).count()) === 0 && (await bar(p, 'myvip')).wallet === null && (await bar(p, 'myvip')).back === 'Back to .VIP', door)
  await v.locator('.ui-door .ui-btn').click()
  await p.waitForTimeout(500)
  check('its Log In lets down the desk\'s own sheet, with the keyboard in it', (await p.locator('.account').count()) === 1 && (await p.evaluate(() => document.activeElement?.type)) === 'email', '')
  await logInNew(p, 'sam@example.test', '4155550135', 'Sam Okafor')
  const samHome = await home0(p)
  at = await inFrame(p, 'myvip')
  b = await bar(p, 'myvip')
  home = await words(v, 'body')
  check('logged in there, and named, the frame shows what is theirs at once, with no pack before it: their card with their name on it, and nothing bought yet', at.path === '/vip/store/' && at.search === '?k=yours' && !samHome.pack && !b.says && b.wallet === null && !/Balance|points?\b|\bpts\b/i.test(home) && /SAM OKAFOR/i.test(home), JSON.stringify({ at, samHome, b, home: home.slice(0, 300) }))
  // (…and the name on it stands clear of the card's window, here in the desk's window as on the store's own page: Dom, 1 Dec)
  const samCard = await p.frames().find((fr) => /\/vip\/store\//.test(fr.url()))?.evaluate(INK.room, ['.mc .mc-win', '.mc .mc-win b'])
  check('the name on their card, in the desk’s .VIP window, stands 14 clear of the dashed line of its window at its left and under it, its two lines apart', clear(samCard, 2) && samCard.lines.join(' / ') === 'SAM / OKAFOR', roomOf(samCard))
  // the stores are their own windows: opened now, Own is the six pieces
  await openApp(p, 'store')
  f = frameOf(p, 'store')
  await f.locator('.ui-prod').first().waitFor({ timeout: 20000 })
  at = await inFrame(p, 'store')
  check('a store opened then is the store, with no balance in its bar', at.path === '/vip/store/' && at.search === '?k=art' && (await bar(p, 'store')).wallet === null && (await bar(p, 'store')).name === 'Own*' && (await f.locator('#stage').count()) === 0, JSON.stringify(at))
  // logging out from the desk: every window is a visitor's again
  await p.locator('.menubar__login').click()
  await p.locator('.account__row', { hasText: 'Log Out' }).click()
  await p.waitForTimeout(1500)
  check('logged out from the desk: the stores have no balance, as they had none; .VIP is the welcome page again (Dom, 8 Dec), and the page behind its cog is the door again', (await bar(p, 'store')).wallet === null && (await bar(p, 'myvip')).wallet === null && (await p.locator(`${WIN('myvip')} .mv-hello`).count()) === 1 && (await v.locator('.ui-door').count()) === 1, JSON.stringify({ store: await bar(p, 'store'), myvip: await bar(p, 'myvip') }))
  check('nothing went wrong on the way (.VIP)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= Own, for someone who has asked for less motion: nothing moves but the thumb itself
  t = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty', reducedMotion: true }))
  p = t.page
  await p.waitForTimeout(1600)
  await openApp(p, 'store')
  f = frameOf(p, 'store')
  await f.locator('.ui-prod').first().waitFor({ timeout: 20000 })
  await f.locator('.ui-prod').nth(2).click()
  await f.locator('.ui-slide').waitFor({ timeout: 20000 })
  await p.waitForTimeout(700)
  {
    const box = await f.locator('.ui-slide__run').boundingBox()
    const x = (at) => box.x + 11 + at * (box.width - 22)
    const y = box.y + box.height / 2
    await p.mouse.move(x(0), y)
    await p.mouse.down()
    await p.mouse.move(x(0.15), y, { steps: 5 })
    await p.waitForTimeout(250)
    const midway = await pieceNow(f)
    await p.mouse.move(x(0.3), y, { steps: 5 })
    await p.waitForTimeout(250)
    const locked = await pieceNow(f)
    await p.mouse.up()
    await p.waitForTimeout(250)
    check('dragged half way to Acrylic the thumb is under the pointer and the picture is still the artwork, whole, with none of the next showing through it: there is no crossing', midway.held && near(midway.at, 0.15) && midway.layers.map((layer) => layer.seen).join() === '1,0,0', JSON.stringify({ at: midway.at, layers: midway.layers.map((layer) => layer.seen) }))
    check('the picture is the stop’s when the thumb locks on it, and the price is over the thumb at once, with nothing rising or sliding: no animation on it, and none on the thumb', locked.on === 'Acrylic' && locked.layers.map((layer) => layer.seen).join() === '1,1,0' && locked.price?.says === '$150' && locked.price.rises === 'none' && /^0s/.test(locked.thumb.moves) && locked.row?.button === 'Own', JSON.stringify({ on: locked.on, layers: locked.layers.map((layer) => layer.seen), price: locked.price, thumb: locked.thumb.moves }))
  }
  check('nothing went wrong on the way (Own, with less motion)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= Read, to a visitor
  t = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' }))
  p = t.page
  await p.waitForTimeout(1600)
  await openApp(p, 'books')
  await p.waitForSelector(`${WIN('books')} button.bk-photo`, { timeout: 20000 })
  await p.waitForTimeout(400)
  onHome = await homeOf(p)
  check('a visitor to Read sees Home first, as anyone does: every book as its photograph, Shrug’s four and then the forty-one it loves, each named to a screen reader and none with a word written on it, with the control over them on Home', (await partsOf(p))?.says === 'Home* | Catalog' && onHome?.books.map((b) => b.name).join(' | ') === [...OURS, ...LOVED].map(([name]) => name).join(' | ') && onHome.written === '' && onHome.books.every((b) => b.there && b.marks === 0), JSON.stringify({ parts: (await partsOf(p))?.says, books: onHome?.books.map((b) => [b.name, b.there, b.marks]), written: onHome?.written }))
  await toFace(p, 'catalog')
  store = await bookStore(p)
  check('on Catalog a visitor to Read sees Shrug’s four books, and after them, under "Books we love", the forty-one that are somebody else’s, each with who it is by: forty-five in all', store.ours.length === 4 && (await p.locator(`${WIN('books')} .bk-open`).first().innerText()).replace(/\s*\n\s*/g, ' | ').startsWith('Chromatic | Made by Shrug') && store.head?.says === 'Books we love' && store.head.after && lovedAll(store) && (await p.locator(`${WIN('books')} .bk-open`).count()) === 45, JSON.stringify({ ours: store.ours.map((b) => b.name), head: store.head, theirs: store.theirs.map((b) => [b.name, b.under]) }))
  // ---- one of theirs, to a visitor: its page, and the way to Amazon; nothing asks them to log in, there being nothing here to buy
  await p.locator(`${WIN('books')} .bk-open`, { hasText: 'The Almanack of Naval Ravikant' }).click()
  k = frameOf(p, 'books')
  await k.locator('.ui-col a.ui-btn', { hasText: 'Go to Amazon' }).waitFor({ timeout: 20000 })
  await p.waitForTimeout(500)
  at = await inFrame(p, 'books')
  theirs = await theirPage(k)
  check('a book of theirs opens for a visitor on its own page, which fits the window: who it is by, what the book is, and "Go to Amazon", a link to the book’s own page on Amazon, in a tab of its own', at.search === '?k=books&p=loved-the-almanack-of-naval-ravikant' && at.over <= 0 && at.wide <= 0 && elsewhere(theirs, 'The Almanack of Naval Ravikant', 'Eric Jorgenson'), JSON.stringify({ at, theirs }))
  check('it has no price, no sums and no field for a code, and nothing on it asks a visitor to log in', theirs.sums === 0 && theirs.others === 0 && !theirs.money && !/log in|sign in/i.test(theirs.says) && (await p.locator('.account').count()) === 0, JSON.stringify(theirs))
  const lovedRail = await k.locator('.ui-rail ol a').evaluateAll((all) => all.map((a) => `${a.textContent.replace(/\s+/g, ' ').trim()}${a.hasAttribute('aria-current') ? '*' : ''}`))
  check('along its foot are the forty-five books, Shrug’s four first, with nothing under the name of one of theirs (not that it is to be pre-ordered, having no price), and the one open marked', lovedRail.length === 45 && lovedRail.slice(0, 4).join(' | ') === 'Chromatic | Build the Future | In Plain Sight | WS Catalog' && lovedRail.slice(4).join(' | ') === LOVED.map(([name]) => `${name}${name === 'The Almanack of Naval Ravikant' ? '*' : ''}`).join(' | '), lovedRail.join(' | '))
  await p.locator(`${WIN('books')} button.bkbar__back`).click()
  await p.waitForTimeout(600)
  check('to a visitor Read is books only too: no sidebar and no Library', (await p.locator(`${WIN('books')} .bk-side`).count()) === 0 && !/Library/.test(await p.locator(WIN('books')).innerText()), '')
  await p.locator(`${WIN('books')} .bk-open`, { hasText: 'Build the Future' }).click()
  k = frameOf(p, 'books')
  await k.locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(400)
  const pre = await words(k)
  check('a book to come is a pre-order, priced in dollars with its $5 shipping, $50, which a visitor can place; its row says when it is sent, in two to three weeks, no day having been named for it (and not that it is "reserved": it is paid for), with “Pre-order” on its button', /^Pre-order \| Build the Future \| .+ \| \$50 · Ships in 2–3 weeks \| Pre-order$/.test(pre) && !/Reserve a copy/.test(pre), pre)
  await k.locator('.ui-link', { hasText: /View all|All/ }).first().click().catch(() => {})
  await p.waitForTimeout(600)
  const back = await p.evaluate((W) => !document.querySelector(`${W} .bk`).hidden, WIN('books'))
  check('"View all" on a book\'s page comes back to the shelf', back, '')
  // ---- Shrug's four books, each on its own page (Dom, 1 Dec): what each is, in a line of Shrug's own (store/
  // shared/books.ts), and Build the Future's photographs: its cover on a grey ground, which leads, and four spreads
  const ours = []
  for (const [name, id] of OURS) {
    await p.locator(`${WIN('books')} .bk-open`, { hasText: name }).first().click()
    await k.locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 })
    await k.locator('.ui-media-pic').first().evaluate((img) => img.complete || new Promise((done) => { img.addEventListener('load', done, { once: true }); setTimeout(done, 8000) })).catch(() => {})
    await p.waitForTimeout(450)
    const here = await inFrame(p, 'books')
    const shot = await k.locator('.ui-media').evaluate((fig) => { const img = fig.querySelector('.ui-media-pic'); const ground = fig.querySelector('.ui-media-ground'); const a = fig.getBoundingClientRect(); const b = img?.getBoundingClientRect(); return { src: img ? (img.currentSrc || img.src).split('/').pop().replace(/(-s|-l)?\.webp$/, '') : null, loaded: !!img && img.complete && img.naturalWidth > 300, whole: !!b && b.left >= a.left - 1 && b.right <= a.right + 1 && b.top >= a.top - 1 && b.bottom <= a.bottom + 1, ground: ground ? getComputedStyle(ground).backgroundColor : null, dim: !!fig.querySelector('.ui-media-bg'), alt: img?.alt ?? null, at: fig.querySelector('.ui-dots')?.getAttribute('aria-label') ?? null, dots: fig.querySelectorAll('.ui-dots button').length } })
    ours.push({ name, search: here.search, over: here.over, wide: here.wide, title: (await k.locator('.ui-name h1').innerText()).trim(), words: await k.locator('.ui-name p').allInnerTexts(), shot })
    await p.locator(`${WIN('books')} button.bkbar__back`).click()
    await p.waitForTimeout(450)
  }
  check('each of Shrug’s four books opens on its own page, which fits the window, and says under its name what the book is: Shrug’s own line for it, word for word as the store keeps it, and no stand-in for a line still to be written', ours.length === 4 && ours.every((b, i) => b.search === `?k=books&p=${OURS[i][1]}` && b.title === b.name && b.over <= 0 && b.wide <= 0 && !!BOOK_LINES[b.name.toLowerCase()] && b.words.length === 1 && b.words[0] === BOOK_LINES[b.name.toLowerCase()] && !/write-up|goes here|lorem/i.test(b.words.join(' '))) && new Set(ours.map((b) => b.words[0])).size === 4, JSON.stringify(ours.map((b) => [b.name, b.search, b.over, b.words])))
  const btf = ours.find((b) => b.name === 'Build the Future')?.shot
  // (its cover is a book in the middle of a plain grey ground: the photograph fills its place edge to edge, so the book is as large as the place allows, with no ground painted round it and nothing dim behind it)
  check('Build the Future’s page opens on the photograph of its cover, which fills its place with nothing dim round it, and has five pictures: the cover and four of its spreads', !!btf && btf.src === 'build-the-future-1' && btf.loaded && btf.whole && btf.ground === null && !btf.dim && btf.dots === 5 && btf.at === 'Picture 1 of 5' && /cover/i.test(btf.alt ?? ''), JSON.stringify(btf))
  // (the book Dom took out of the Book Store on 1 Dec: an address that was sent to someone while it was on the
  // shelf still opens the store, on the books that are there. Opened by itself, a page of a store's lands on the
  // desk now, with that store's window open: here Read, on its shelf, since the book is not there to open on)
  const gone = await t.ctx.newPage()
  const goneErrors = []
  gone.on('pageerror', (e) => goneErrors.push(String(e)))
  await gone.goto(new URL('vip/store/?k=books&p=what-is-shrug', BASE).href, { waitUntil: 'load' })
  await gone.waitForSelector(`${WIN('books')}[data-open] button.bk-photo`, { timeout: 30000 }).catch(() => {})
  await gone.waitForTimeout(2500)
  // (Read opens on Home, which is every book by its photograph: Shrug's four that are, and the forty-one it loves.
  // Catalog, a press away, is everything there is with what is known of it)
  const landed = await gone.evaluate((W) => { const w = document.querySelector(W); return { at: location.pathname + location.search, front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, names: [...(w?.querySelectorAll('button.bk-photo') ?? [])].map((el) => el.getAttribute('aria-label')), page: !!w && w.querySelector('.bk').hidden, back: w?.querySelector('.storeback')?.textContent ?? null, says: (w?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 160) } }, WIN('books'))
  await gone.locator(`${WIN('books')} .ss-window__bar [role="tab"][data-part="catalog"]`).click().catch(() => {})
  await gone.waitForSelector(`${WIN('books')} .bk-open`, { timeout: 20000 }).catch(() => {})
  landed.all = await gone.locator(`${WIN('books')} .bk-open > b`).allInnerTexts()
  await gone.close()
  check('What is Shrug? is on no shelf, and the address its page had lands on the desk, in Read, on the books that are: the forty-five on Home and on Catalog, Shrug’s four first, with no page of a book that is not there, no way back in the bar, and nothing gone wrong', landed.at === '/?open=books' && landed.front === 'books' && landed.names.length === 45 && landed.names.slice(0, 4).join(' | ') === 'Chromatic | Build the Future | In Plain Sight | WS Catalog' && !landed.names.some((name) => /What is Shrug/i.test(name)) && landed.all.length === 45 && landed.all.slice(0, 4).join(' | ') === 'Chromatic | Build the Future | In Plain Sight | WS Catalog' && !landed.all.some((name) => /What is Shrug/i.test(name)) && !landed.page && landed.back === null && !/What is Shrug|not found|error|undefined/i.test(landed.says) && goneErrors.length === 0, JSON.stringify({ ...landed, all: landed.all.slice(0, 6), goneErrors }))
  // ---- an address of the Library's, sent before it went (Dom, 3 Dec): it opens Read, on its books, with nothing gone wrong
  const was = await t.ctx.newPage()
  const wasErrors = []
  was.on('pageerror', (e) => wasErrors.push(String(e)))
  await was.goto(new URL('?still&empty&open=books&at=library:in-their-words', BASE).href, { waitUntil: 'load' })
  await was.waitForSelector(`${WIN('books')}[data-open] button.bk-photo`, { timeout: 30000 }).catch(() => {})
  await was.waitForTimeout(1500)
  const fromLibrary = await was.evaluate((W) => { const w = document.querySelector(W); return { front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, books: w?.querySelectorAll('button.bk-photo').length ?? 0, library: /Library|In Their Words/.test(w?.innerText ?? ''), reader: !!w?.querySelector('.rd'), at: location.search } }, WIN('books'))
  await was.close()
  check('an address of the Library’s that was sent before it went, ?open=books&at=library:in-their-words, opens Read in front on Home, its forty-five books, with no reader, no word of the Library, and nothing gone wrong', fromLibrary.front === 'books' && fromLibrary.books === 45 && !fromLibrary.library && !fromLibrary.reader && wasErrors.length === 0, JSON.stringify({ fromLibrary, wasErrors }))
  check('nothing went wrong on the way (Read)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= an LP: every piece at the window's size, checkout with a code, and the window's least
  //      (the demo's LP has 8,400 points on their account, from when there were points: none of it is anywhere)
  t = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' }))
  p = t.page
  await p.waitForTimeout(1600)
  await logInLP(p, 'lp@example.test', '4155550177')
  await openApp(p, 'store')
  f = frameOf(p, 'store')
  await f.locator('.ui-prod').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(500)
  b = await bar(p, 'store')
  at = await inFrame(p, 'store')
  check('an LP: Own opens on the pieces (no pack first), with no balance in the bar: whatever points their account has are nowhere', at.path === '/vip/store/' && b.wallet === null && b.name === 'Own*' && !/8,400/.test(await p.locator(WIN('store')).innerText()), JSON.stringify({ at, b }))
  const count = await f.locator('.ui-prod').count()
  const lpFits = []
  // (the six: every piece that is sold has the one page, and the new ones are held at the foot of this file)
  for (let i = 0; i < PIECES.length; i++) {
    await f.locator('.ui-prod').nth(i).click()
    await A.slideTo(f, 'Acrylic')
    await p.waitForTimeout(450)
    const here = await inFrame(p, 'store')
    lpFits.push({ p: here.search, over: here.over, wide: here.wide, says: (await f.locator('.ui-col .ui-btn').first().innerText()).replace(/\s+/g, ' ').trim() })
    await goBack(p, 'store')
    await f.locator('.ui-prod').first().waitFor({ timeout: 20000 })
    await p.waitForTimeout(250)
  }
  check('an LP: no piece scrolls at the window\'s size, and each says Own', count === ALL_ART.length && lpFits.length === PIECES.length && lpFits.every((x) => x.over <= 0 && x.wide <= 0) && lpFits.every((x) => x.says === 'Own'), JSON.stringify(lpFits))
  // an LP at checkout: it is anyone's checkout. (Until 1 Dec their points covered a piece whole, and there was
  // a slider to ease them off: it came to $0, with one button to confirm and no way to pay)
  await f.locator('.ui-prod').nth(3).click()
  await A.slideTo(f, 'Acrylic')
  const lpCart = await A.buy(f)
  await p.waitForTimeout(600)
  const free = await words(f)
  const lpRow = await f.locator('.ui-own').first().evaluate(A.row)
  const lpCo = await lpCart.locator('.cx').evaluate(A.checkout)
  // (no code or referral email is entered at all since Dom's second page of 2 Dec: "Fine to kill the add a code thingy
  // entirely". The store's rules and server keep them, and store/tests/run.mjs holds them there)
  check('an LP pays what a piece costs, as anyone does: “Own” puts it in the cart at $150, with nothing taken off for points, no slider, and no line for a code or a referral email', lpRow.button === 'Added' && !lpRow.pays && /\| \$150 · Available now \| Added \| Added to your cart in \.VIP$/.test(free) && lpCo.lines.at(-1)?.price === '$150.00' && !/points?\b|\bpts\b|code or referral/i.test(JSON.stringify(lpCo)), JSON.stringify({ free: free.slice(-120), lines: lpCo.lines }))
  await p.evaluate(() => localStorage.removeItem('shrug:cart.v1'))
  await p.locator(`${WIN('myvip')} button[aria-label^="Close"]`).click({ force: true }); await p.waitForTimeout(600)
  check('with the cart closed, Own’s bar still has the way back to the shelf, “‹ Own”', (await bar(p, 'store')).back === 'Back to Own' && (await bar(p, 'store')).name === null, JSON.stringify(await bar(p, 'store')))
  await goBack(p, 'store')
  await f.locator('.ui-prod').first().waitFor({ timeout: 20000 })
  const grip = await p.evaluate((W) => { const g = document.querySelector(`${W} .wf__grip[data-edge="se"]`)?.getBoundingClientRect(); return g ? { x: g.left + g.width / 2, y: g.top + g.height / 2 } : null }, WIN('store'))
  if (grip) {
    await p.mouse.move(grip.x, grip.y)
    await p.mouse.down()
    await p.mouse.move(grip.x - 500, grip.y - 400, { steps: 8 })
    await p.mouse.up()
    await p.waitForTimeout(500)
    at = await inFrame(p, 'store')
    check('made as small as it goes, Own is 960 by 640, and the store is not wider than it', (await sizeOf(p, 'store')) === '960x640' && at.wide <= 0, JSON.stringify({ size: await sizeOf(p, 'store'), at }))
    // (in the smallest window there is, the row with Own is whole in sight in the piece's column)
    await f.locator('.ui-prod').first().click()
    await A.slideTo(f, 'Acrylic')
    await p.waitForTimeout(800)
    const small = await f.locator('.ui-own').first().evaluate((row) => { const r = row.getBoundingClientRect(); const c = row.closest('.ui-col').getBoundingClientRect(); return { inView: r.top >= c.top - 1 && r.bottom <= c.bottom + 1 && r.bottom <= innerHeight, own: row.querySelector('.ui-btn')?.textContent.trim() } })
    check('in that smallest window, the row with “Own” is whole in sight in the piece’s column', small.own === 'Own' && small.inView, JSON.stringify(small))
  } else check('made as small as it goes, Own is 960 by 640', false, 'no corner to drag was found')

  // ---- an LP in Read: the Book Store and nothing else (Dom, 3 Dec: "Remove Library from Read and keep this to books
  //      only"). Until then the Library was here, its two books for members theirs to read
  await openApp(p, 'books')
  await p.waitForSelector(`${WIN('books')} :is(.bk-open, button.bk-photo)`, { timeout: 20000 })
  await p.waitForTimeout(400)
  check('to an LP Read is books only, as it is to anyone: no sidebar, no Library, and no balance in its bar; and the desk’s sheet has no row for points', (await p.locator(`${WIN('books')} .bk-side`).count()) === 0 && !/Library/.test(await p.locator(WIN('books')).innerText()) && (await bar(p, 'books')).wallet === null && !/points?\b|\bpts\b|8,4\d0/i.test(await sheet(p)), JSON.stringify({ wallet: (await bar(p, 'books')).wallet, sheet: await sheet(p) }))
  // nothing was ordered for it: My VIP has no purchase of it, and nothing of points
  await yoursOf(p)
  v = frameOf(p, 'myvip')
  await v.locator('.mc').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(700)
  home = await words(v, 'body')
  check('.VIP has nothing of it, there being nothing bought: no purchase, no Balance, no Points section; and their card, a gold one with a number, prints the number where its points were, MEMBER NO. over 003, and says it once (not again beside GOLD VIP)', !/In Their Words|Unlocked/.test(home) && !/Balance|points?\b|\bpts\b|8,4\d0/i.test(home) && /\| Purchases \| 0 \|/.test(home) && /^GOLD VIP [A-Z ]+ LP MEMBER SINCE 2021 MEMBER NO\. 003 SERIES 01 1 OF 1$/i.test((await v.locator('.mc').first().innerText()).replace(/\s+/g, ' ').trim()), JSON.stringify({ card: (await v.locator('.mc').first().innerText()).replace(/\s+/g, ' ').trim(), home: home.slice(0, 300) }))
  await p.reload({ waitUntil: 'load' })
  await p.waitForTimeout(1800)
  await openApp(p, 'books')
  await p.waitForSelector(`${WIN('books')} :is(.bk-open, button.bk-photo)`, { timeout: 20000 })
  await p.waitForTimeout(600)
  check('after a reload, still logged in, Read is books only as it was: no Library, and no balance in its bar', (await p.locator(`${WIN('books')} .bk-side`).count()) === 0 && !/Library/.test(await p.locator(WIN('books')).innerText()) && (await bar(p, 'books')).wallet === null, JSON.stringify({ wallet: (await bar(p, 'books')).wallet }))
  // ---- an LP's order, paid by card: at the piece's price, with no code or referral row (none is entered any more:
  // Dom, 2 Dec, "Fine to kill the add a code thingy entirely". store/tests/run.mjs holds codes on the server)
  await openApp(p, 'store')
  f = frameOf(p, 'store')
  await f.locator('.ui-prod').first().waitFor({ timeout: 20000 })
  await f.locator('.ui-prod').nth(3).click()
  await A.slideTo(f, 'Acrylic')
  // (nowhere on file: the cart asks where it goes, beginning under their own name, and says what it will charge)
  const lpPayCart = await A.buy(f)
  await A.toCheckout(lpPayCart)
  const lpAsks = await lpPayCart.locator('.cx').evaluate(A.checkout)
  check('with nowhere on file to send it, the cart asks where it goes, beginning under their own name, and is for the piece’s price, $150', lpAsks.button.says === 'Pay $150.00' && lpAsks.fields.find((x) => x.name === 'name')?.has === 'Jordan Avery' && lpAsks.fields.find((x) => x.name === 'address-line1')?.has === '', JSON.stringify(lpAsks.fields.slice(0, 4)))
  await A.address(lpPayCart)
  await A.card(lpPayCart)
  const lpReceipt = (await lpPayCart.locator('.cx').evaluate(A.checkout)).receipt
  const lpPaid = `${lpReceipt.head} | ${lpReceipt.rows.map((r) => r.join(' | ')).join(' | ')}`
  check('the LP’s order is at the piece’s price, $150, paid in dollars, with no row for a code or a referral, and nothing of points', /It’s yours\./.test(lpPaid) && /\| Paid \| \$150\.00 \| Ship to \|/.test(lpPaid) && !/\| (Code|Referred by) \|/.test(lpPaid) && !/points?\b|\bpts\b/i.test(lpPaid), lpPaid)
  check('nothing went wrong on the way (an LP)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= a visitor buys in Own: nothing is asked at checkout, Stripe's page asks the email, and the payment makes their account
  t = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' }))
  p = t.page
  await p.waitForTimeout(1600)
  await openApp(p, 'store')
  f = frameOf(p, 'store')
  await f.locator('.ui-prod').first().waitFor({ timeout: 20000 })
  await f.locator('.ui-prod').nth(1).click()
  // (the framed one this time: it is "Museum" wherever it is named, on the order too. Dom, 1 Dec, evening; it was
  // "Framed Wood" for a day before)
  await A.slideTo(f, 'Museum')
  await p.waitForTimeout(400)
  at = await inFrame(p, 'store')
  const framedOut = await words(f)
  const visRow = await f.locator('.ui-own').first().evaluate(A.row)
  check('the framed one’s page says which way it is made, "Museum", with its price, $340, in its row, and says "Framed Wood" nowhere', /^Becoming Steve Jobs \|/.test(framedOut) && visRow.says === '$340 · Ships in 2–3 weeks' && !/Framed/.test(framedOut), framedOut)
  // (a visitor is asked nothing on the piece's page: Dom, 2 Dec, "Remove your name and email for the receipt on this
  // page. We can ask in the next step". The cart is that step, and asks them as Stripe's page does)
  const visCart = await A.buy(f)
  await A.toCheckout(visCart)
  at = await inFrame(p, 'store')
  const visAsks = await visCart.locator('.cx').evaluate(A.checkout)
  check('a visitor is asked nothing on the piece’s page; the cart begins with nothing of theirs (no email, no name), for the price, $340', (await f.locator('section.ui-col input:not([type=range]), .ui-pair').count()) === 0 && at.over <= 0 && at.wide <= 0 && visAsks.fields[0].has === '' && visAsks.fields.find((x) => x.name === 'name').has === '' && visAsks.button.says === 'Pay $340.00', JSON.stringify(visAsks.fields.slice(0, 2)))
  // Paid by card in the cart, under the name and the email given there
  await A.address(visCart, { name: 'Casey Morgan' })
  await A.card(visCart, 'casey@example.test')
  await p.waitForTimeout(1500)
  const visCo = await visCart.locator('.cx').evaluate(A.checkout)
  const paid = `${visCo.receipt.head} | ${visCo.receipt.words} | ${visCo.receipt.rows.map((r) => r.join(' | ')).join(' | ')}`
  const deskBar = (await p.locator('.menubar__login').innerText()).replace(/\s+/g, ' ').trim()
  check('paid, it is theirs, with the receipt on its way to the email given in the cart; the one way on is “Go to my VIP” (the phone number the old receipt asked for is not asked here: .VIP has the way to add one)', /It’s yours\./.test(paid) && /casey@example\.test/.test(paid) && JSON.stringify(visCo.receipt.buttons) === '["Go to my VIP"]', paid)
  check('…and the desk knows them at once, by the name they gave there: their payment made them an account, and the menu bar is theirs', /Casey/.test(deskBar), deskBar)
  check('the order goes where the cart was told, and is of the framed one by its whole name, "Becoming Steve Jobs, Museum", at $340', /Ship to \| Casey Morgan/.test(paid) && /Becoming Steve Jobs, Museum \| \$340\.00/.test(paid) && !/Framed/.test(paid), paid)
  await visCart.locator('.cx-vip').click()
  await p.waitForTimeout(1500)
  // (it showed .VIP viewing as the address that paid until 8 Dec, when .VIP stopped showing the stores’ things: what
  // is theirs is behind its cog now, and their payment has logged them in to it)
  const viewing = await p.evaluate((W) => ({ face: document.querySelector(`${W} [data-face]`)?.dataset.face ?? null, back: document.querySelector(`${W} .storeback`)?.textContent.trim() ?? null }), WIN('myvip'))
  check('“Go to my VIP” is .VIP, in front, on what is theirs behind its cog, with the way back to .VIP', (await front(p)) === 'myvip' && viewing.face === 'settings' && viewing.back === 'Back to .VIP', JSON.stringify(viewing))
  await p.evaluate(() => window.shrugDesk.open('yours'))
  await p.waitForSelector(`${WIN('myvip')} .mv-settings:not([hidden]) iframe.storewin__frame`, { timeout: 20000 })
  await p.waitForTimeout(2500)
  v = p.frameLocator(`${WIN('myvip')} .mv-settings iframe.storewin__frame`)
  await v.locator('.mc').first().waitFor({ timeout: 20000 })
  home = await words(v, 'body')
  check('behind .VIP’s cog the order is theirs, and their card has the name they gave at checkout, whole', /Becoming Steve Jobs/.test(home) && /CASEY\s+MORGAN/i.test(home), home.slice(0, 300))
  // the card's own page, from the card: a scroll down from it goes back to the rest of My VIP
  await v.locator('a.mc-link').click()
  await v.locator('#stage[data-view="card"]').waitFor({ timeout: 20000 })
  await p.waitForTimeout(1200)
  const box = await p.locator(`${WIN('myvip')} iframe`).boundingBox()
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, 60); await p.waitForTimeout(60) }
  await v.locator('.mc').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(600)
  at = await inFrame(p, 'myvip')
  home = await words(v, 'body')
  check('a scroll down from the card goes on to the rest of .VIP, where the order is', at.path === '/vip/store/' && at.search === '?k=yours' && /Becoming Steve Jobs/.test(home) && /Purchases \| 1/.test(home), JSON.stringify({ at, home: home.slice(0, 400) }))
  await p.mouse.wheel(0, 500); await p.waitForTimeout(500)
  const scrolled = await v.locator('.ui-page').evaluate((el) => ({ top: Math.round(el.scrollTop), room: el.scrollHeight - el.clientHeight }))
  check('and .VIP’s own page scrolls under the wheel', scrolled.room <= 0 || scrolled.top > 0, JSON.stringify(scrolled))
  check('nothing went wrong on the way (a visitor buys)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= The name on a member's card stands clear of the card's window (Dom, 1 Dec)
  // "please fix the spacing on this card!": in My VIP the name sat on the dashed line under it (4 off it, where the
  // window itself is 14 in from the card's edge), the two lines of a name stood on one another, and a long single
  // name ran out through the line at its right. The rule now, wherever the card is drawn and whichever card it
  // is: the name's ink is as far from the window's line as the window is from the card's edge, 14, at its left
  // and under it, and no nearer than that at its right; the lines of a name stand apart; and a long name is set
  // smaller, whole. It is ink that is measured (ink.cjs), in the card's own pixels: a letter starts anything up
  // to 3 in from where its box does (a W nothing, a P the most), and a round one hangs a little under the line it
  // stands on, so 14 is held to within 2 at the left and 1.5 under.
  // (Each card, with a name on two lines, a long one on one, and a long double-barrelled one, is put straight into
  // the demo's own storage, where the store's demo keeps who is signed in: nobody can log in to a silver or a
  // black card in the demo, and the desk's demo makes an LP's gold.)
  const signedIn = (stock, name) => ({ pick: { standard: 'standard', gold: 'lp', black: 'black', silver: 'founder' }[stock], session: { member: { name, first: name.split(/\s+/)[0] ?? '', roles: stock === 'standard' ? [] : stock === 'gold' ? ['LP'] : ['Founder'], tier: stock, points: 8100, number: stock === 'standard' ? '' : '014', since: 2026 }, seen: 8100, emails: true, email: 'card@example.test' } })
  const cards = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const cp = await cards.newPage()
  for (const stock of ['standard', 'silver', 'gold', 'black']) {
    const seen = {}
    for (const name of ['Sam Okafor', 'Bartholomew', 'Wilhelmina Montgomery-Whitworth', ...(stock === 'standard' ? [''] : [])]) {
      await cp.addInitScript((kept) => window.localStorage.setItem('shrugdemo.v1', JSON.stringify(kept)), signedIn(stock, name))
      // My VIP's own page, where the card is small. (On the store's own site, by its own address for My VIP: a
      // page of one of the desk's rooms, ?k=yours, opened by itself goes to the desk now, where nobody can be
      // logged in to a silver or a black card)
      await cp.goto(new URL('vip/store/?s=yours', BASE).href, { waitUntil: 'load' })
      await cp.locator(`.mc.m-${stock}`).waitFor({ timeout: 20000 })
      await cp.evaluate(() => document.fonts.ready)
      await cp.waitForTimeout(400)
      const small = await cp.evaluate(INK.room, ['.mc .mc-win', '.mc .mc-win b'])
      // (what the card is called, at its top right and beside "Card": its words as they are written, how far they stand from SHRUG, and whether they are on one line inside the card)
      const smallLabel = await cp.evaluate(() => { const top = document.querySelector('.mc .mc-top'); const says = top.querySelector('small'); const mark = top.querySelector('svg'); const s = says.getBoundingClientRect(); const m = mark.getBoundingClientRect(); const c = document.querySelector('.mc').getBoundingClientRect(); const stat = [...document.querySelectorAll('.ui-stats > div')].find((d) => d.querySelector('dt')?.textContent.trim() === 'VIP'); return { says: says.textContent.trim(), caps: getComputedStyle(says).textTransform, clear: Math.round(s.left - m.right), oneLine: (() => { const range = document.createRange(); range.selectNodeContents(says); return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size === 1 })(), inside: s.right <= c.right - 8, stat: stat?.querySelector('dd')?.textContent.trim() ?? null, foot: [...document.querySelectorAll('.mc .mc-pts > div > *')].map((el) => el.textContent.trim()), footClear: document.querySelector('.mc .mc-pts b').getBoundingClientRect().right <= document.querySelector('.mc .mc-pts i').getBoundingClientRect().left, band: document.querySelector('.mc .mc-band small').textContent.trim(), all: document.querySelector('.mc').innerText, page: document.body.innerText } })
      // …and the card's own page, where it is large (the window's line is 1.5, drawn inside its edge, on a metal card)
      await cp.goto(new URL('vip/', BASE).href, { waitUntil: 'load' })
      await cp.locator('#stage[data-view="card"] .card').first().waitFor({ timeout: 20000 })
      await cp.evaluate(() => document.fonts.ready)
      await cp.waitForTimeout(1200)
      const large = await cp.evaluate(INK.room, ['.card .card-art', '#cardName', 1.5])
      const largeLabel = await cp.evaluate(() => { const head = document.querySelector('.card:not(.card-back) .card-head') ?? document.querySelector('.card .card-head'); const says = head.querySelector('.card-micro'); const mark = head.querySelector('.card-brand'); const s = says.getBoundingClientRect(); const m = mark.getBoundingClientRect(); const h = head.getBoundingClientRect(); return { says: says.textContent.trim(), caps: getComputedStyle(says).textTransform, clear: Math.round(s.left - m.right), oneLine: (() => { const range = document.createRange(); range.selectNodeContents(says); return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size === 1 })(), inside: s.right <= h.right + 0.5, foot: [head.closest('.card').querySelector('.card-foot .card-micro').textContent.trim(), head.closest('.card').querySelector('.card-num').textContent.trim()], footClear: head.closest('.card').querySelector('.card-num').getBoundingClientRect().right <= head.closest('.card').querySelector('.card-ser').getBoundingClientRect().left, band: head.closest('.card').querySelector('.card-band .card-since')?.textContent.trim() ?? '', all: head.closest('.card').innerText, page: document.body.innerText } })
      seen[name || '(no name yet)'] = { small, large, smallLabel, largeLabel }
    }
    const two = seen['Sam Okafor']
    // What the card is called, at its top right (Dom, 1 Dec: 'Change "Standard" top right to "VIP"', and 'Change to
    // SILVER VIP and GOLD VIP on the gold one'; the black card by the same rule). The fixture's metal cards have a
    // number: it followed the card's name there, "Gold VIP · No. 014", until the number went to the card's foot
    // (below), where it is said once. The tier itself, and which stock the card is drawn on, are as they were
    const CALLED = { standard: 'VIP', silver: 'Silver VIP', gold: 'Gold VIP', black: 'Black VIP' }[stock]
    const labelled = CALLED
    const labels = Object.values(seen)
    // What the card prints large at its foot. It was TOTAL POINTS over every point they had been awarded, until
    // points were taken out of the product (Dom, 1 Dec). In their place is what the card already knew that is
    // worth the size (the lead's choice): the member's number, MEMBER NO. over 014, where they have one, and the
    // year they joined, MEMBER SINCE over 2026, where they have none, which is the standard card. Whichever it
    // is, the card says it once: a number at the foot is not beside the card's name too, and a year at the foot
    // is not in the band too
    const FOOT = stock === 'standard' ? 'Member since | 2026' : 'Member No. | 014'
    const BAND = stock === 'standard' ? '' : 'Member since 2026'
    const NO_POINTS = /points?\b|\bpts\b/i
    check(`the ${stock} card prints ${stock === 'standard' ? 'the year they joined, MEMBER SINCE over 2026,' : 'the member’s number, MEMBER NO. over 014,'} at its foot, where TOTAL POINTS and the figure were, in .VIP and on the card’s own page, clear of SERIES 01 beside it`, labels.every((x) => x.smallLabel.foot.join(' | ') === FOOT && x.largeLabel.foot.join(' | ') === FOOT && x.smallLabel.footClear && x.largeLabel.footClear), JSON.stringify(labels.map((x) => [x.smallLabel.foot, x.largeLabel.foot, x.smallLabel.footClear, x.largeLabel.footClear])))
    check(`…and says it once: ${stock === 'standard' ? 'its band says Member, and not the year again' : 'its band still says when they joined, and no number follows the card’s name at its top right'}`, labels.every((x) => x.smallLabel.band === BAND && x.largeLabel.band === BAND && !/No\./.test(x.smallLabel.says) && !/No\./.test(x.largeLabel.says)), JSON.stringify(labels.map((x) => [x.smallLabel.band, x.largeLabel.band, x.smallLabel.says])))
    check(`nothing on the ${stock} card says points, and nor does either page it is on: .VIP’s (the store’s own site: no balance in its bar, none at a glance, no Points section) or the card’s own (no figure stuck on the card, and no button in its demo’s bar that adds any)`, labels.every((x) => !NO_POINTS.test(x.smallLabel.all) && !NO_POINTS.test(x.largeLabel.all) && !NO_POINTS.test(x.smallLabel.page) && !/Balance/.test(x.smallLabel.page) && !NO_POINTS.test(x.largeLabel.page)), JSON.stringify(labels.map((x) => [NO_POINTS.exec(x.smallLabel.page)?.[0] ?? null, NO_POINTS.exec(x.largeLabel.page)?.[0] ?? null])))
    check(`the ${stock} card says ${CALLED.toUpperCase()} at its top right, in capitals, in .VIP and on the card’s own page; it does not say “${stock === 'standard' ? 'Standard' : stock[0].toUpperCase() + stock.slice(1)}” alone`, labels.every((x) => x.smallLabel.says === labelled && x.smallLabel.caps === 'uppercase' && x.largeLabel.says === labelled && x.largeLabel.caps === 'uppercase'), JSON.stringify(labels.map((x) => [x.smallLabel.says, x.largeLabel.says])))
    check(`…on one line, inside the card, and clear of SHRUG at its left: at least 10 from it, at both sizes the card is drawn`, labels.every((x) => x.smallLabel.oneLine && x.smallLabel.inside && x.smallLabel.clear >= 10 && x.largeLabel.oneLine && x.largeLabel.inside && x.largeLabel.clear >= 10), JSON.stringify(labels.map((x) => [x.smallLabel, x.largeLabel].map((l) => `${l.clear}${l.oneLine ? '' : ', on two lines'}${l.inside ? '' : ', past the edge'}`))))
    // (Dom, 3 Dec: "Merge Account + Card, call it VIP". The tile called VIP says who they are and, where the card is
    // not the standard one, which it is: it was two tiles, Account and Card, the second saying what the card says)
    const TILE = { standard: 'Member', silver: 'Founder · Silver', gold: 'LP · Gold', black: 'Founder · Black' }[stock]
    check(`and among .VIP’s tiles, the one called VIP says who they are${stock === 'standard' ? '' : ' and which card they have'}: ${TILE}`, labels.every((x) => x.smallLabel.stat === TILE), JSON.stringify(labels.map((x) => x.smallLabel.stat)))
    const long = seen['Bartholomew']
    const longer = seen['Wilhelmina Montgomery-Whitworth']
    check(`the ${stock} card, in .VIP: a name on two lines stands 14 clear of its window’s line at its left and under it, at its full size, with its two lines apart`, clear(two.small, 2) && two.small.size === 60, roomOf(two.small))
    check(`the ${stock} card, in .VIP: a long single name is set smaller, whole and on one line, inside the line at its right and as clear at its left and under it`, clear(long.small, 1) && long.small.size < 60 && long.small.size >= 30, roomOf(long.small))
    check(`the ${stock} card, in .VIP: a long double-barrelled name is broken at its space and its hyphen, never inside a word, and stands as clear`, clear(longer.small, 3) && longer.small.lines.join(' ') === 'WILHELMINA MONTGOMERY- WHITWORTH', roomOf(longer.small))
    check(`the ${stock} card, on the card’s own page: the same names stand as clear of its window’s line there`, clear(two.large, 2) && clear(long.large, 1) && clear(longer.large), [two.large, long.large, longer.large].map(roomOf).join(' | '))
    if (stock === 'standard') check('a card with no name yet has the card’s own two lines there, "Your name" over "here", as clear of the window’s line as a name is', clear(seen['(no name yet)'].small, 2) && seen['(no name yet)'].small.lines.join(' / ') === 'YOUR NAME / HERE' && clear(seen['(no name yet)'].large, 2), `${roomOf(seen['(no name yet)'].small)} | ${roomOf(seen['(no name yet)'].large)}`)
  }
  await cards.close()

  // ================= A link of a store's pages, opened in a tab or a window of its own, lands on the desk
  // (Dom, 1 Dec: "Right clicking Becoming Steve Jobs and open in new window shows an old version of the product".
  // The stores' pages are in a frame, and a link in them led, in a tab of its own, to the store's stand-alone
  // site: a bar of its own, Store and My VIP, which is like nothing else here. A link there now carries the
  // address of ShrugOS itself with that store's window open on that very thing (/?open=artstore&at=art-2), and a
  // page of a store's opened by itself goes to the same place. A plain press is answered in the frame, as ever.)
  {
    t = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' }))
    p = t.page
    await p.waitForTimeout(1600)
    /** Where a tab is once it has landed: its address, the window in front, where that window's frame is, the thing's name on its page, and the bar's way back. */
    const landedIn = async (tab, app) => {
      await tab.waitForLoadState('load').catch(() => {})
      await tab.waitForSelector(`${WIN(app)}[data-open] iframe.storewin__frame`, { timeout: 30000 }).catch(() => {})
      await tab.frameLocator(`${WIN(app)} iframe.storewin__frame`).locator('.ui-col h1, .mc, #stage[data-view="card"]').first().waitFor({ timeout: 20000 }).catch(() => {})
      await tab.waitForTimeout(1500)
      return tab.evaluate((W) => { const w = document.querySelector(W); const fr = w?.querySelector('iframe.storewin__frame'); let inside = null; try { inside = fr ? { at: fr.contentWindow.location.pathname + fr.contentWindow.location.search, title: fr.contentDocument.querySelector('.ui-col h1')?.textContent.trim() ?? null, slid: fr.contentDocument.querySelector('.ui-slide')?.dataset.on ?? null, own: !!fr.contentDocument.querySelector('.ui-top'), framed: fr.contentWindow.parent !== fr.contentWindow } : null } catch { inside = null } return { at: location.pathname + location.search, desk: !!document.querySelector('.dock'), standsAlone: !!document.querySelector('.ui-top, .up-top'), front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, inside, back: w?.querySelector('.storeback')?.textContent.trim() ?? null } }, WIN(app))
    }
    /** A link, pressed as someone opens one in a tab of its own (with the key held that does it): where the tab lands. */
    const inOwnTab = async (link, app) => {
      const [tab] = await Promise.all([t.ctx.waitForEvent('page', { timeout: 15000 }).catch(() => null), link.click({ modifiers: ['ControlOrMeta'] })])
      if (!tab) return null
      const where = await landedIn(tab, app)
      await tab.close().catch(() => {})
      return where
    }
    const onDesk = (where, app, at, page, back) => !!where && where.at === at && where.desk && !where.standsAlone && where.front === app && where.inside?.at === page && where.inside.framed && !where.inside.own && where.back === back

    // ---- Own: a piece on the shelf, the row along a piece's foot, and "View all"
    await openApp(p, 'store')
    f = frameOf(p, 'store')
    await f.locator('.ui-prod').first().waitFor({ timeout: 20000 })
    await p.waitForTimeout(400)
    const tiles = await f.locator('.ui-prod').evaluateAll((all) => all.map((a) => a.getAttribute('href')))
    check('each piece on Own’s shelf is a link that carries the desk’s own address for it, Own open on that piece: none carries the address of the page in the frame', tiles.length === ALL_ART.length && tiles.every((href, i) => href === `/?open=artstore&at=art-${i + 1}`), tiles.join(' | '))
    let tabs = t.ctx.pages().length
    let where = await inOwnTab(f.locator('.ui-prod').nth(1), 'store')
    check('Becoming Steve Jobs, opened in a tab of its own, lands on the desk with Own in front on that very piece: its page in the window’s frame, the way back to the shelf in the bar, and nothing of the store’s stand-alone site', onDesk(where, 'store', '/?open=artstore&at=art-2', '/vip/store/?k=art&p=art-2', 'Back to Own') && where.inside.title === 'Becoming Steve Jobs' && where.inside.slid === 'VIP', JSON.stringify(where))
    at = await inFrame(p, 'store')
    check('the window it was opened from is where it was: still on its shelf, and no tab is left open', at.search === '?k=art' && (await bar(p, 'store')).name === 'Own*' && t.ctx.pages().length === tabs, JSON.stringify({ at, tabs: t.ctx.pages().length }))
    await f.locator('.ui-prod').nth(1).click()
    await f.locator('.ui-slide').waitFor({ timeout: 20000 })
    await p.waitForTimeout(500)
    at = await inFrame(p, 'store')
    check('a plain press on the same link behaves exactly as it did: the piece opens in the frame, in this window, and no tab opens', at.path === '/vip/store/' && at.search === '?k=art&p=art-2' && (await bar(p, 'store')).back === 'Back to Own' && t.ctx.pages().length === tabs && (await front(p)) === 'store', JSON.stringify({ at, tabs: t.ctx.pages().length }))
    check('the desk’s own address names the piece too, while it is the window in front: the link in the address bar opens where they are', /[?&]open=artstore&at=art-2$/.test(await p.evaluate(() => location.search)), await p.evaluate(() => location.search))
    const foot = await f.locator('.ui-rail a').evaluateAll((all) => all.map((a) => `${a.textContent.replace(/\s+/g, ' ').trim()}>${a.getAttribute('href')}`))
    check('along a piece’s foot each piece is a link to the desk’s address for it, and “View all” to Own on its shelf', foot.length === ALL_ART.length + 1 && foot.slice(0, ALL_ART.length).every((link, i) => link.endsWith(`>/?open=artstore&at=art-${i + 1}`)) && foot[ALL_ART.length] === 'View all>/?open=artstore', foot.join(' | '))
    where = await inOwnTab(f.locator('.ui-rail ol a').nth(4), 'store')
    check('a piece along the foot, opened in a tab of its own, lands on the desk with Own open on it', onDesk(where, 'store', '/?open=artstore&at=art-5', '/vip/store/?k=art&p=art-5', 'Back to Own') && where.inside.title === 'Tesla Flying', JSON.stringify(where))
    {
      const [tab] = await Promise.all([t.ctx.waitForEvent('page', { timeout: 15000 }).catch(() => null), f.locator('.ui-rail > a.ui-link').click({ modifiers: ['ControlOrMeta'] })])
      await tab?.waitForSelector(`${WIN('store')}[data-open] iframe.storewin__frame`, { timeout: 30000 }).catch(() => {})
      await tab?.frameLocator(`${WIN('store')} iframe.storewin__frame`).locator('.ui-prod').first().waitFor({ timeout: 20000 }).catch(() => {})
      await tab?.waitForTimeout(1200)
      const all = tab ? await tab.evaluate((W) => ({ at: location.pathname + location.search, front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, frame: document.querySelector(`${W} iframe`)?.contentWindow.location.search ?? null, name: document.querySelector(`${W} .storebar__name`)?.textContent.trim() ?? null, back: document.querySelector(`${W} .storeback`)?.textContent ?? null }), WIN('store')) : null
      await tab?.close().catch(() => {})
      check('“View all”, opened in a tab of its own, lands on the desk with Own open on its shelf', !!all && all.at === '/?open=artstore' && all.front === 'store' && all.frame === '?k=art' && all.name === 'Own' && all.back === null, JSON.stringify(all))
    }
    // (the page in the frame, by its own address: one kept from before, or the frame itself opened by itself)
    const alone = await t.ctx.newPage()
    await alone.goto(new URL('vip/store/?k=art&p=art-3-framed', BASE).href, { waitUntil: 'load' })
    where = await landedIn(alone, 'store')
    // (a piece's own address opens its page at VIP; the address of its framed one, which names that way, opens it with the slider on Museum)
    check('the address of a piece’s page in the frame, opened by itself, goes to the desk too: Own in front on that piece, the framed one as it was asked for, its slider on Museum, and not the store’s stand-alone site', onDesk(where, 'store', '/?open=artstore&at=art-3-framed', '/vip/store/?k=art&p=art-3-framed', 'Back to Own') && where.inside.title === 'Outatime' && where.inside.slid === 'Museum', JSON.stringify(where))
    await alone.goto(new URL('vip/store/', BASE).href, { waitUntil: 'load' })
    await alone.locator('.ui-top').waitFor({ timeout: 20000 }).catch(() => {})
    await alone.waitForTimeout(600)
    const whole = await alone.evaluate(() => ({ at: location.pathname + location.search, bar: !!document.querySelector('.ui-top'), tiles: document.querySelectorAll('.ui-prod').length, desk: !!document.querySelector('.dock'), says: document.querySelector('.ui-top')?.innerText.replace(/\s+/g, ' ').trim() ?? null }))
    check('the store with no room named is its own site still, as it was: its bar, Store and .VIP, and everything on one shelf (with no balance in the bar, and nothing in it that says points)', whole.at === '/vip/store/' && whole.bar && !whole.desk && whole.tiles > 20 && /Store .VIP/.test(whole.says ?? '') && !/points?\b|\bpts\b/i.test(whole.says ?? ''), JSON.stringify(whole))
    await alone.close()

    // ---- Read: a book along the foot of a book's page
    await openApp(p, 'books')
    await p.waitForSelector(`${WIN('books')} button.bk-photo`, { timeout: 20000 })
    await p.locator(`${WIN('books')} button.bk-photo[aria-label="Chromatic"]`).click()
    k = frameOf(p, 'books')
    await k.locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 })
    await p.waitForTimeout(500)
    const bookFoot = await k.locator('.ui-rail a').evaluateAll((all) => all.map((a) => a.getAttribute('href')))
    check('along a book’s foot each book is a link to the desk’s address for it, Read open on that book, and “View all” to Read', bookFoot.length === 46 && bookFoot[0] === '/?open=books&at=chromatic' && bookFoot[3] === '/?open=books&at=catalog' && bookFoot.slice(0, 45).every((href) => /^\/\?open=books&at=[a-z0-9-]+$/.test(href)) && bookFoot[45] === '/?open=books', bookFoot.slice(0, 5).concat(bookFoot.slice(-1)).join(' | '))
    where = await inOwnTab(k.locator('.ui-rail ol a').nth(3), 'books')
    check('WS Catalog, opened from there in a tab of its own, lands on the desk with Read in front on that book’s page, and the way back to the Book Store in its bar', onDesk(where, 'books', '/?open=books&at=catalog', '/vip/store/?k=books&p=catalog', 'Back to Book Store') && where.inside.title === 'WS Catalog', JSON.stringify(where))
    // ---- Read's Catalog has an address of its own, `all` (`catalog` being that book's): a link to it opens Read on Catalog
    const linked = await t.ctx.newPage()
    await linked.goto(new URL('?still&empty&open=books&at=all', BASE).href, { waitUntil: 'load' })
    await linked.waitForSelector(`${WIN('books')}[data-open] .bk-open`, { timeout: 30000 }).catch(() => {})
    await linked.waitForTimeout(1500)
    const onCatalog = { at: tail(linked), front: await front(linked), parts: (await partsOf(linked))?.says ?? null, books: await linked.locator(`${WIN('books')} .bk-open`).count(), page: await linked.evaluate((W) => document.querySelector(`${W} .bk`)?.hidden ?? null, WIN('books')), back: await linked.locator(`${WIN('books')} .storeback`).count() }
    await linked.close()
    check('an address that names Catalog, ?open=books&at=all, opens Read in front on Catalog: the forty-five books on its two shelves, the control with Catalog picked, no book’s page and no way back in the bar; and the address stays as it was', onCatalog.at === '/?still&empty&open=books&at=all' && onCatalog.front === 'books' && onCatalog.parts === 'Home | Catalog*' && onCatalog.books === 45 && onCatalog.page === false && onCatalog.back === 0, JSON.stringify(onCatalog))

    // ---- My VIP: the card, and the way on from the card's own page
    await logInNew(p, 'tab@example.test', '4155550150', 'Toni Abbot')
    await yoursOf(p)
    v = frameOf(p, 'myvip')
    await v.locator('.mc').first().waitFor({ timeout: 20000 })
    await p.waitForTimeout(600)
    check('the card on .VIP’s page is a link that carries the desk’s address for .VIP on the card’s own page', (await v.locator('a.mc-link').getAttribute('href')) === '/?open=vip&at=card', String(await v.locator('a.mc-link').getAttribute('href')))
    {
      const [tab] = await Promise.all([t.ctx.waitForEvent('page', { timeout: 15000 }).catch(() => null), v.locator('a.mc-link').click({ modifiers: ['ControlOrMeta'] })])
      await tab?.waitForSelector(`${WIN('myvip')}[data-open] iframe.storewin__frame`, { timeout: 30000 }).catch(() => {})
      await tab?.frameLocator(`${WIN('myvip')} iframe.storewin__frame`).locator('#stage[data-view="card"]').waitFor({ timeout: 20000 }).catch(() => {})
      await tab?.waitForTimeout(1500)
      const card = tab ? await tab.evaluate((W) => { const fr = document.querySelector(`${W} iframe`); return { at: location.pathname + location.search, front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, frame: fr?.contentWindow.location.pathname ?? null, view: fr?.contentDocument.querySelector('#stage')?.dataset.view ?? null, demo: !!fr?.contentDocument.querySelector('.demo-bar'), back: document.querySelector(`${W} .storeback`)?.textContent ?? null, on: fr?.contentDocument.querySelector('a.go')?.getAttribute('href') ?? null } }, WIN('myvip')) : null
      await tab?.close().catch(() => {})
      check('opened in a tab of its own it lands on the desk with .VIP in front on the card’s page, their card on it and the way back in the bar; and the way on from the card carries the desk’s address for .VIP on what is theirs, the page behind its cog', !!card && card.at === '/?open=vip&at=card' && card.front === 'myvip' && card.frame === '/vip/' && card.view === 'card' && !card.demo && card.back === 'Back to Settings' && card.on === '../?open=vip&at=settings', JSON.stringify(card))
    }
    at = await inFrame(p, 'myvip')
    check('and the window it was opened from is still on .VIP’s own page', at.path === '/vip/store/' && at.search === '?k=yours', JSON.stringify(at))
    const mine = await t.ctx.newPage()
    await mine.goto(new URL('vip/store/?k=yours', BASE).href, { waitUntil: 'load' })
    await mine.waitForSelector(`${WIN('myvip')}[data-open] iframe.storewin__frame`, { timeout: 30000 }).catch(() => {})
    await mine.waitForTimeout(1500)
    const myvip = await mine.evaluate((W) => ({ at: location.pathname + location.search, front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, frame: document.querySelector(`${W} iframe`)?.contentWindow.location.search ?? null }), WIN('myvip'))
    await mine.close()
    check('the page for what is theirs, opened by itself by the address it has in the frame, goes to the desk with .VIP open on that page, behind its cog', myvip.at === '/?open=vip&at=settings' && myvip.front === 'myvip' && myvip.frame === '?k=yours', JSON.stringify(myvip))
    check('nothing went wrong on the way (links in tabs of their own)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
    await t.ctx.close()

    // ---- on a phone the same addresses land in the phone's own app for the thing
    for (const [tail, app, stack, says] of [['?open=artstore&at=art-2', 'store', 'p:art-2', 'Becoming Steve Jobs'], ['?open=books&at=catalog', 'books', 'b:catalog', 'WS Catalog'], ['vip/store/?k=art&p=art-4', 'store', 'p:art-4', 'Return of the Jedi']]) {
      const ph = await A.open(browser, { device: 'iphone', base: BASE, goto: false })
      await ph.page.goto(new URL(tail, BASE).href, { waitUntil: 'load' })
      await ph.page.waitForSelector(`.sb-slot[data-front][data-app="${app}"]`, { timeout: 30000 }).catch(() => {})
      await ph.page.waitForTimeout(2500)
      const state = await A.state(ph.page)
      const seen = await ph.page.evaluate(() => (document.querySelector('.sb-slot[data-front]')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 400))
      check(`on a phone ${tail} lands in the phone’s own app for it, unlocked, on that thing’s own screen, with the way back to the app’s front`, !state.locked && state.front === app && state.place?.app === app && state.place.stack.join() === stack && seen.includes(says) && !(await ph.page.locator('.ui-top, .up-top').count()), JSON.stringify({ state, seen: seen.slice(0, 120) }))
      await ph.ctx.close()
    }
    // (a phone's Book Store is one shelf with everything on it, and has no control: the address of the desk's
    // Catalog lands on it, and on no book's screen)
    {
      const ph = await A.open(browser, { device: 'iphone', base: BASE, goto: false })
      await ph.page.goto(new URL('?open=books&at=all', BASE).href, { waitUntil: 'load' })
      await ph.page.waitForSelector('.sb-slot[data-front][data-app="books"]', { timeout: 30000 }).catch(() => {})
      await ph.page.waitForTimeout(2500)
      const state = await A.state(ph.page)
      const seen = await ph.page.evaluate(() => (document.querySelector('.sb-slot[data-front]')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 400))
      check('on a phone ?open=books&at=all lands in the phone’s Read, unlocked, on its Book Store’s shelf, where everything is: no book’s screen is opened for it, and the phone has no Home and Catalog to choose between', !state.locked && state.front === 'books' && state.place?.app === 'books' && state.place.stack.join() === '' && /Book Store/.test(seen) && /Chromatic/.test(seen) && /Books we love/.test(seen) && (await ph.page.locator('.sb-slot[data-front] [role="tab"]', { hasText: /^(Home|Catalog)$/ }).count()) === 0, JSON.stringify({ state, seen: seen.slice(0, 160) }))
      await ph.ctx.close()
    }
  }

  // ==== Own's faces: Cinematic | Gallery | Catalog (Dom, 1 Dec, late: "At the top of the 'Own' app in the nav, we
  // should have a centre aligned Cinematic | Gallery | Catalog. Cinematic shows the products as they are now without
  // titles. Gallery shows them as framed art on a wall. Catalog shows just the products that are in-stock and
  // available to buy with the titles"; and "This design system is consistent throughout the product")
  {
    /** Every piece Own has, in its order: the six, and then the new ones (store/shared/new-art.ts, NEW_ART). */
    const OWN = [...PIECES, ...Object.values(A.kept('new-art', 'NEW_ART'))]
    /** The piece that is not for sale (store/shared/collection.ts, PRIVATE_COLLECTION): in Cinematic and Gallery, not in Catalog. */
    const PRIVATE = A.kept('collection', 'PRIVATE_COLLECTION').piece
    // (in the desk's dark appearance, where Own and My VIP are both the stores' black window: light is held below)
    const ft = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, goto: false }))
    await ft.ctx.addInitScript(() => localStorage.setItem('shrug:appearance.v1', 'dark'))
    await ft.page.goto(BASE + '?still&empty', { waitUntil: 'load' })
    const fp = ft.page
    await fp.waitForTimeout(1600)
    await openApp(fp, 'store')
    const ff = frameOf(fp, 'store')
    await ff.locator('.ui-prod').first().waitFor({ timeout: 20000 })
    await fp.waitForTimeout(600)
    /** The control in Own's bar, and My VIP's, as they are drawn. */
    const segOf = (page, sel) =>
      page.evaluate((S) => {
        const seg = document.querySelector(S)
        if (!seg) return null
        const win = seg.closest('.wf').getBoundingClientRect()
        const r = seg.getBoundingClientRect()
        const lit = seg.querySelector('.storeparts__lit')
        const css = (el) => { const s = getComputedStyle(el); return `${s.backgroundColor} ${s.borderRadius} ${s.fontSize} ${s.fontWeight}` }
        return {
          is: seg.getAttribute('role'), named: seg.getAttribute('aria-label'), cls: seg.classList.contains('storeparts'),
          tabs: [...seg.querySelectorAll('[role=tab]')].map((b) => `${b.textContent.trim()}${b.getAttribute('aria-selected') === 'true' ? '*' : ''}`).join(' | '),
          mid: Math.round((r.left + r.right) / 2 - (win.left + win.right) / 2), tall: Math.round(r.height),
          track: css(seg), lit: lit ? getComputedStyle(lit).backgroundColor : null, label: css(seg.querySelector('[role=tab]')),
          stops: [...seg.querySelectorAll('[role=tab]')].map((b) => b.tabIndex).join(','),
        }
      }, sel)
    const own = await segOf(fp, `${WIN('store')} .storebar [role=tablist]`)
    check('Own’s bar has one control of three parts in the middle of the window: Cinematic, Gallery and Catalog, as tabs, Cinematic picked to begin with, the keyboard given only the picked one', own?.is === 'tablist' && own.tabs === 'Cinematic* | Gallery | Catalog' && Math.abs(own.mid) <= 2 && own.stops === '0,-1,-1', JSON.stringify(own))
    // (the same control as Read's Home | Catalog: the same element and the same rules, read off both. It was .VIP's
    // Read | Write | Own until 8 Dec, when .VIP stopped showing the stores' things: Dom, "No longer browse products
    // inside the VIP app")
    await openApp(fp, 'books')
    await fp.waitForSelector(`${WIN('books')} .ss-window__bar [role=tablist]`, { timeout: 20000 })
    const theirs = await segOf(fp, `${WIN('books')} .ss-window__bar [role=tablist]`)
    check('it is Read’s control of parts, the same element drawn by the same rules: its track, its lit part, its words and its height', own.cls && theirs?.cls && own.track === theirs.track && own.lit === theirs.lit && own.label === theirs.label && own.tall === theirs.tall, JSON.stringify({ own, theirs }))
    {
      // (Dom, 2 Dec: "Use the glass style switcher within apps that Apple has, rather than solid opacity throughout apps")
      const readGlass = await fp.locator(`${WIN('books')} .ss-window__bar [role=tablist]`).evaluate(A.glass)
      check('Read’s control is Apple’s glass control: clear glass with its rim and shadow, the chosen part, Home, a lighter capsule of glass under it that slides, and every word on it at 4.5:1 over black, white and a bright picture', A.isGlass(readGlass) && readGlass.chosen === 'Home', JSON.stringify(readGlass))
    }
    // (Own brought to the front again from the Dock)
    await openApp(fp, 'store')
    // ---- Cinematic: the front as it was, every piece, nothing written
    const cine = await ff.locator('body').evaluate(() => ({ names: [...document.querySelectorAll('.ui-shop.art.bare .ui-prod')].map((el) => el.getAttribute('aria-label')), written: [...document.querySelectorAll('.ui-prod')].map((el) => el.innerText.trim()).join(''), srcs: [...document.querySelectorAll('.ui-prod img')].map((img) => img.getAttribute('src')), asked: [...document.querySelectorAll('.ui-prod img')].map((img) => (img.loading === 'lazy' ? 'l' : img.getAttribute('fetchpriority') === 'high' ? 'F' : 'e')).join('') }))
    check(`Cinematic is the front as it was: all ${OWN.length} pieces, the six first in their order and then the new ones, as their artworks, with nothing written on them; the first nine pictures are fetched at once, the first three ahead of anything else (Dom, 8 Dec: “Improve loading time… for Own app”), and each of the rest as it comes into sight`, cine.names.join('|') === OWN.join('|') && cine.written === '' && /^F{3}e{6}l+$/.test(cine.asked), JSON.stringify({ asked: cine.asked, names: cine.names }))
    // ---- the keys, as a Mac's control has them: the arrows go along it, and what they land on is picked
    await fp.locator(`${WIN('store')} [role=tab][aria-selected=true]`).focus()
    await fp.keyboard.press('ArrowRight')
    await fp.waitForTimeout(900)
    let after = await segOf(fp, `${WIN('store')} .storebar [role=tablist]`)
    const focused = await fp.evaluate(() => document.activeElement?.textContent?.trim() ?? null)
    check('the Right arrow on it picks Gallery and the keyboard goes with it, and the desk’s address says so: ?open=artstore&at=gallery', after.tabs === 'Cinematic | Gallery* | Catalog' && focused === 'Gallery' && after.stops === '-1,0,-1' && new URL(fp.url()).search.includes('open=artstore&at=gallery'), JSON.stringify({ after, focused, url: fp.url() }))
    // ---- Gallery: one wall, hung salon-style after Apple's Photo Wall (Dom, 2 Dec: "Same scrolling functionality, but
    // we should mirror the style that Apple has inside Wallpapers/Screensavers called "Photo Wall""; his videos show
    // the pieces in two loose rows, of different sizes, in three kinds of frame, the wall drifting slowly sideways).
    // Until then they hung in one line, framed alike, and nothing moved by itself
    await ff.locator('.ui-wall .ui-hung').first().waitFor({ timeout: 10000 })
    await fp.waitForTimeout(900)
    const wallOf = () =>
      ff.locator('.ui-wall').evaluate((wall) => {
        const row = wall.querySelector('.ui-wall__row')
        const box = row.getBoundingClientRect()
        const mid = (box.left + box.right) / 2
        const hung = [...row.querySelectorAll('.ui-hung')]
        const pieces = hung.map((li) => {
          const a = li.querySelector('a')
          const img = li.querySelector('img')
          const r = img.getBoundingClientRect()
          const frame = getComputedStyle(li.querySelector('.ui-hung__frame'))
          const mat = getComputedStyle(li.querySelector('.ui-hung__mat'))
          const lr = li.getBoundingClientRect()
          // (where it hangs, in heights of the wall, measured from the wall's own start: the same on every visit)
          const H = row.clientHeight
          return { name: a.getAttribute('aria-label'), written: a.innerText.trim(), src: img.getAttribute('src'), lazy: img.loading === 'lazy', tall: Math.round(r.height), shape: +(r.width / r.height).toFixed(2), file: img.naturalWidth ? +(img.naturalWidth / img.naturalHeight).toFixed(2) : null, fit: getComputedStyle(img).objectFit, kind: li.dataset.frame, row: li.dataset.row, frame: `${frame.backgroundImage.slice(0, 40)} ${frame.paddingTop}`, mat: `${mat.backgroundColor} ${mat.paddingTop}`, matPad: parseFloat(mat.paddingTop), shadow: frame.boxShadow, off: Math.round((lr.left + lr.right) / 2 - mid), top: Math.round(lr.top), at: { x: +((lr.left - box.left + row.scrollLeft) / H).toFixed(3), y: +((lr.top - box.top) / H).toFixed(3), w: +(lr.width / H).toFixed(3), h: +(lr.height / H).toFixed(3) }, box: { left: lr.left, right: lr.right, top: lr.top, bottom: lr.bottom }, inside: lr.top >= box.top && lr.bottom <= box.bottom, edge: Math.round(lr.left - box.left), seen: lr.left >= box.left - 1 && lr.right <= box.right + 1, stop: a.tabIndex }
        })
        const near = pieces.map((x, n) => [Math.abs(x.off), n]).sort((p, q) => p[0] - q[0])[0]
        return { pieces, wide: Math.round(box.width), most: Math.round(row.scrollWidth - row.clientWidth), left: Math.round(row.scrollLeft), exact: row.scrollLeft, centred: pieces.map((x, n) => (Math.abs(x.off) <= 2 ? n : -1)).filter((n) => n >= 0), nearest: near ? { n: near[1], off: near[0] } : null, drifting: row.hasAttribute('data-drifting'), focus: document.activeElement?.getAttribute('aria-label') ?? null, wall: getComputedStyle(wall).backgroundColor, overflowY: row.scrollHeight - row.clientHeight, persp: [...wall.querySelectorAll('*')].some((el) => getComputedStyle(el).perspective !== 'none' || /matrix3d|rotate/.test(getComputedStyle(el).transform)) }
      })
    let wall = await wallOf()
    const loaded = wall.pieces.filter((x) => x.file !== null)
    const firstHang = wall.pieces.map((x) => x.at)
    {
      const ps = wall.pieces
      const rows = new Set(ps.map((x) => x.row))
      const sizes = new Set(ps.map((x) => Math.round(x.at.h * 50)))
      // (no two frames touch: between any two there is air)
      let overlap = 0
      let tight = Infinity
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i].box
        const b = ps[j].box
        const apartX = Math.max(b.left - a.right, a.left - b.right)
        const apartY = Math.max(b.top - a.bottom, a.top - b.bottom)
        if (apartX < 0 && apartY < 0) overlap++
        else tight = Math.min(tight, Math.max(apartX, apartY))
      }
      const pairs = ps.filter((x) => x.row === 'top').length
      check(`Gallery is one wall with every piece on it once, in the store’s order, each named to assistive tech and none named in writing: ${OWN.length}`, ps.map((x) => x.name).join('|') === OWN.join('|') && ps.every((x) => x.written === '' && x.lazy) && wall.overflowY <= 0, JSON.stringify(ps.map((x) => x.name)))
      check('it is hung salon-style, as Apple’s Photo Wall is: in two loose rows (pieces one over another, and large ones that take both rows), of three sizes or more, their tops not on one line, every frame within the wall’s height, none touching another, with air between them', rows.has('top') && rows.has('foot') && rows.has('both') && pairs >= 5 && ps.filter((x) => x.row === 'foot').length === pairs && sizes.size >= 3 && new Set(ps.map((x) => Math.round(x.at.y * 100))).size >= 5 && ps.every((x) => x.inside) && overlap === 0 && tight >= 30, JSON.stringify({ rows: [...rows], pairs, sizes: [...sizes], overlap, tight, hang: ps.slice(0, 8).map((x) => [x.row, x.at]) }))
      check('three kinds of frame are given out in turn, as in the videos: a dark red-brown wood straight on the picture (no mat), black with a wide white mat, pale wood with a mat; each throws a small shadow on the wall', ps.every((x, i) => x.kind === ['wood', 'black', 'pale'][i % 3]) && new Set(ps.map((x) => x.frame.split(' ').slice(0, 6).join(' '))).size >= 3 && ps.filter((x) => x.kind === 'wood').every((x) => x.matPad === 0) && ps.filter((x) => x.kind !== 'wood').every((x) => x.matPad > 0) && ps.filter((x) => x.kind === 'black').every((x) => x.matPad > ps.find((y) => y.kind === 'pale').matPad) && ps.every((x) => /\d+px \d+px/.test(x.shadow)), JSON.stringify(ps.slice(0, 3).map((x) => [x.kind, x.frame, x.matPad])))
      check('each is its artwork, the file the front shows, whole at its own proportions, upright or lying, never cropped; nothing on the wall is drawn in perspective or turned', ps.every((x, i) => x.src === cine.srcs[i]) && loaded.length >= 2 && loaded.every((x) => Math.abs(x.shape - x.file) <= 0.02 && x.fit === 'contain') && loaded.some((x) => x.file > 1.1) && loaded.some((x) => x.file < 0.9) && !wall.persp, JSON.stringify(loaded.map((x) => [x.name, x.shape, x.file])))
    }
    // (it opened with half a window of bare wall before the first piece, to stand it in the middle, until the lead's
    // look at it beside Dom's videos, where the wall is full: it opens full now)
    {
      const air = Math.round(wall.pieces.reduce((least, x) => Math.min(least, x.edge), Infinity) + wall.exact)
      const reach = Math.max(...wall.pieces.filter((x) => x.box.left < wall.pieces[0].box.left - wall.pieces[0].edge + wall.wide).map((x) => x.edge + (x.box.right - x.box.left)))
      check('it opens full, as a wall is: at its beginning (it has begun to drift from there), the first frame a frame’s air in from the window’s left edge and frames on across the whole window to its right one; the keyboard is given the first piece', wall.exact < 40 && air >= 20 && air <= 0.12 * wall.wide && reach >= wall.wide - 0.12 * wall.wide && wall.pieces.filter((x) => x.seen).length >= 4 && wall.pieces.map((x) => x.stop).filter((s) => s === 0).length === 1 && wall.pieces[0].stop === 0, JSON.stringify({ left: wall.exact, air, reach, wide: wall.wide, seen: wall.pieces.filter((x) => x.seen).length, stops: wall.pieces.map((x) => x.stop) }))
    }
    // (the drift: while nobody touches it, the wall goes along by itself, a few pixels a second, as the screen saver does)
    const driftFrom = await wallOf()
    await fp.waitForTimeout(2500)
    const driftTo = await wallOf()
    const drift = (driftTo.exact - driftFrom.exact) / 2.5
    check('while nobody touches it, the wall drifts slowly sideways by itself: a few pixels a second', driftFrom.drifting && drift >= 4 && drift <= 20, JSON.stringify({ from: driftFrom.exact, to: driftTo.exact, perSecond: drift }))
    // the keys: piece to piece, and to the ends
    await ff.locator('.ui-hung a[tabindex="0"]').focus()
    await fp.keyboard.press('ArrowRight')
    await fp.waitForTimeout(900)
    wall = await wallOf()
    const right = { seen: wall.pieces[1].seen, focus: wall.focus }
    await fp.keyboard.press('End')
    await fp.waitForTimeout(1400)
    wall = await wallOf()
    const end = { seen: wall.pieces[OWN.length - 1].seen, atEnd: wall.most - wall.left <= 1, focus: wall.focus }
    // (back along it to a piece in the middle of the wall: that one can stand in the middle of the window)
    const MID = Math.floor(OWN.length / 2)
    for (let n = OWN.length - 1; n > MID; n--) { await fp.keyboard.press('ArrowLeft'); await fp.waitForTimeout(250) }
    await fp.waitForTimeout(1200)
    wall = await wallOf()
    const middle = { centred: wall.centred, focus: wall.focus }
    await fp.keyboard.press('Home')
    await fp.waitForTimeout(1400)
    wall = await wallOf()
    const home = { seen: wall.pieces[0].seen, left: wall.left, focus: wall.focus }
    check('the arrow keys go along it piece to piece, in the order they are seen (down a pair, then on), and Home and End to its ends: each time the piece the keyboard is on is brought into sight, whole, and to the middle of the window where the wall’s ends allow it (a piece in the middle of the wall is in the middle of the window; at Home and End the wall is at its beginning and its end)', right.seen && right.focus === OWN[1] && end.seen && end.atEnd && end.focus === OWN[OWN.length - 1] && middle.centred.includes(MID) && middle.focus === OWN[MID] && home.seen && home.left === 0 && home.focus === OWN[0], JSON.stringify({ right, end, middle, home }))
    {
      // (the first key stopped the drift for good)
      const a = await wallOf()
      await fp.waitForTimeout(2000)
      const b = await wallOf()
      check('…and the first key stopped the drift, for good: the wall stays where the keyboard put it', !a.drifting && Math.abs(b.exact - a.exact) < 1, JSON.stringify({ was: a.exact, now: b.exact, drifting: a.drifting }))
    }
    // a wheel, or a trackpad, walks along it, and it settles on a piece
    const wbox = await ff.locator('.ui-wall').boundingBox()
    await fp.mouse.move(wbox.x + wbox.width / 2, wbox.y + 40)
    await fp.mouse.wheel(0, 260)
    await fp.waitForTimeout(1400)
    wall = await wallOf()
    const wheeled = { left: wall.left, centred: wall.centred }
    check('a wheel’s scroll down walks along the wall, and when it stops the wall settles with a piece in the middle', wheeled.left > 0 && wheeled.centred.length > 0 && Math.max(...wheeled.centred) > 0, JSON.stringify(wheeled))
    // dragged
    await fp.mouse.move(wbox.x + wbox.width * 0.7, wbox.y + 40)
    await fp.mouse.down()
    await fp.mouse.move(wbox.x + wbox.width * 0.2, wbox.y + 40, { steps: 8 })
    await fp.mouse.up()
    await fp.waitForTimeout(1400)
    wall = await wallOf()
    const dragged = { left: wall.left, centred: wall.centred, search: (await inFrame(fp, 'store')).search }
    check('dragged, it follows the hand, settles on a piece, and the drag is not taken for a press on one', dragged.left > wheeled.left && dragged.centred.length > 0 && Math.max(...dragged.centred) > Math.max(...wheeled.centred) && dragged.search === '?k=art', JSON.stringify(dragged))
    // pressing a piece opens its page; back from it, the wall is where it was
    const pressed = wall.pieces[wall.centred[0]].name
    await ff.locator(`.ui-hung a[aria-label="${pressed}"]`).click()
    await ff.locator('.ui-slide, .ui-col').first().waitFor({ timeout: 10000 })
    await fp.waitForTimeout(700)
    const onPiece = { name: await ff.locator('.ui-name h1').textContent().catch(() => null), seg: await fp.locator(`${WIN('store')} .storebar [role=tablist]`).count(), back: (await bar(fp, 'store')).back }
    check('pressing a piece on the wall opens its page; off the front the bar has the way back and no control', onPiece.name === pressed && onPiece.seg === 0 && onPiece.back === 'Back to Own', JSON.stringify(onPiece))
    await goBack(fp, 'store')
    await ff.locator('.ui-wall .ui-hung').first().waitFor({ timeout: 10000 })
    await fp.waitForTimeout(900)
    wall = await wallOf()
    after = await segOf(fp, `${WIN('store')} .storebar [role=tablist]`)
    check('back from it, Own is on Gallery again, settled where it was, and the address says Gallery', after?.tabs === 'Cinematic | Gallery* | Catalog' && wall.centred.some((n) => wall.pieces[n]?.name === pressed) && new URL(fp.url()).search.includes('at=gallery'), JSON.stringify({ tabs: after?.tabs, centred: wall.centred.map((n) => wall.pieces[n]?.name), url: fp.url() }))
    check('…hung exactly as it was the first time: every piece in the same place on the wall, at the same size', JSON.stringify(wall.pieces.map((x) => x.at)) === JSON.stringify(firstHang), JSON.stringify({ first: firstHang.slice(0, 4), now: wall.pieces.slice(0, 4).map((x) => x.at) }))
    // ---- Catalog: what can be bought now, with titles
    await fp.locator(`${WIN('store')} [role=tab]:has-text("Catalog")`).click()
    await ff.locator('.ui-shop.catalog').waitFor({ timeout: 10000 })
    await fp.waitForTimeout(600)
    const cat = await ff.locator('.ui-shop.catalog').evaluate((list) => ({ items: [...list.querySelectorAll('.ui-prod')].map((a) => ({ cap: a.querySelector('.ui-prod-cap')?.innerText.trim() ?? null, img: !!a.querySelector('img'), asked: a.querySelector('img')?.loading === 'lazy' ? 'l' : 'e' })), cols: getComputedStyle(list).gridTemplateColumns.split(' ').length }))
    const forSale = OWN.filter((name) => name !== PRIVATE)
    check(`Catalog is a grid of the pieces that can be bought now, each its picture with its title under it and nothing else, no price: ${forSale.length}, without the one in the .VIP Private Collection, ${PRIVATE}`, cat.items.map((x) => x.cap).join('|') === forSale.join('|') && cat.items.every((x) => x.img && !/\$/.test(x.cap)) && /^e{9}l+$/.test(cat.items.map((x) => x.asked).join('')) && cat.cols >= 3 && !cat.items.some((x) => x.cap === PRIVATE), JSON.stringify(cat))
    check('and the address says Catalog', new URL(fp.url()).search.includes('open=artstore&at=catalog'), fp.url())
    // (Dom, 2 Dec: "Changes to Catalog within the Art Store. Images on the first page should be full screen within
    // their frame. Clicking on them brings up full screen preview images of the product inside the app (slideshow
    // with arrows to navigate), with an own button bottom right that adds it to cart in .VIP")
    const fills = await ff.locator('.ui-shop.catalog .ui-prod-pic').evaluateAll((tiles) => tiles.slice(0, 8).map((tile) => { const img = tile.querySelector('img'); const a = tile.getBoundingClientRect(); const b = img.getBoundingClientRect(); return { fit: getComputedStyle(img).objectFit, edge: Math.max(Math.abs(a.left - b.left), Math.abs(a.right - b.right), Math.abs(a.top - b.top), Math.abs(a.bottom - b.bottom)) } }))
    check('each picture in Catalog fills its tile edge to edge: no margin round it and nothing letterboxed (cut about its middle where its shape is not the tile’s)', fills.length === 8 && fills.every((x) => x.fit === 'cover' && x.edge <= 1), JSON.stringify(fills))
    {
      /** The slideshow as it stands: its name, which picture of how many, the picture, its arrows, its row and button, where the bar's way back is, and where the frame is. */
      const showNow = async () => ({
        ...(await ff.locator('body').evaluate(() => {
          const show = document.querySelector('.ui-show')
          if (!show) return { show: false }
          const img = show.querySelector('.ui-show__pic img')
          const pic = show.querySelector('.ui-show__pic').getBoundingClientRect()
          const r = img?.getBoundingClientRect()
          const b = show.querySelector('.ui-own .ui-btn')
          const br = b.getBoundingClientRect()
          const word = document.createRange()
          word.selectNodeContents(b)
          const sr = show.getBoundingClientRect()
          const set = getComputedStyle(b)
          return { show: true, pale: show.hasAttribute('data-pale'), whole: !!img && getComputedStyle(img).objectFit === 'contain', ground: getComputedStyle(show).backgroundColor, name: show.querySelector('h1')?.textContent ?? null, count: show.querySelector('.ui-show__count')?.textContent ?? null, src: img ? img.getAttribute('src').split('/').pop().replace(/(-s|-l)?\.webp$/, '') : null, alt: img?.alt ?? null, covers: !!img && getComputedStyle(img).objectFit === 'cover', edges: [pic.left, pic.top, innerWidth - pic.right, innerHeight - pic.bottom, r ? Math.abs(r.left - pic.left) + Math.abs(r.top - pic.top) + Math.abs(r.right - pic.right) + Math.abs(r.bottom - pic.bottom) : 99].map((x) => Math.round(Math.abs(x))), over: (() => { const inPic = (el) => { const e = el.getBoundingClientRect(); return e.left >= pic.left && e.right <= pic.right && e.top >= pic.top && e.bottom <= pic.bottom }; return inPic(show.querySelector('h1')) && inPic(b) && inPic(show.querySelector('.ui-own__says')) })(), ink: getComputedStyle(show.querySelector('h1')).color, arrows: [...show.querySelectorAll('.ui-round')].map((x) => x.getAttribute('aria-label')).join(' | '), says: show.querySelector('.ui-own__says')?.innerText.replace(/\s+/g, ' ').trim() ?? null, button: { says: b.textContent.trim(), plain: b.classList.contains('plain'), tall: Math.round(br.height), wide: Math.round(br.width), word: word.getBoundingClientRect().width, pad: [set.paddingLeft, set.paddingRight].join(' '), type: set.fontSize, fill: set.backgroundColor, ink: set.color, corner: br.right >= sr.right - 40 && br.bottom >= sr.bottom - 60 }, keyboard: show.contains(document.activeElement) }
        })),
        back: (await bar(fp, 'store')).back,
        frame: (await inFrame(fp, 'store')).search,
        address: new URL(fp.url()).search,
        // (the window: whether it is marked as showing pictures, and where its bar and its pages stand in it)
        win: await fp.evaluate((W) => { const w = document.querySelector(`${W} .ss-window`); const barEl = w.querySelector('.ss-window__bar'); const fr = w.querySelector('iframe').getBoundingClientRect(); const wr = w.getBoundingClientRect(); const br = barEl.getBoundingClientRect(); return { show: w.hasAttribute('data-show'), pagesFrom: Math.round(fr.top - wr.top), pagesTall: Math.round(wr.height - fr.height), barOver: br.top <= fr.top + 1 && br.bottom > fr.top + 1, barGround: getComputedStyle(barEl).backgroundColor, backInk: getComputedStyle(barEl.querySelector('.storeback') ?? barEl).color, lights: barEl.querySelectorAll('.ss-window__dot, .wf__light').length } }, WIN('store')),
      })
      await ff.locator('.ui-display').evaluate((el) => (el.scrollTop = 120))
      const was = await ff.locator('.ui-display').evaluate((el) => el.scrollTop)
      // (pressed where it stands, without the page being scrolled to bring it whole into sight first)
      await ff.locator('.ui-shop.catalog .ui-prod').nth(1).evaluate((a) => a.click())
      await ff.locator('.ui-show').waitFor({ timeout: 10000 })
      await fp.waitForTimeout(600)
      const opened = await showNow()
      check('a press on a piece in Catalog opens its pictures as a slideshow, not its page: its name, the first of its two pictures, an arrow to the next, and the keyboard in it', opened.show && opened.name === forSale[1] && opened.count === '1 of 2' && opened.arrows === 'Next picture' && opened.keyboard && (await ff.locator('.ui-slide').count()) === 0, JSON.stringify(opened))
      // (Dom, 3 Dec: "This should be full screen (aka apple tv style). The labels can go over the top of it")
      check('the picture is the whole window, as on an Apple TV: it covers the pages from edge to edge with no margin round it, cut to the window’s shape, and the pages are the window’s full height, the bar over the picture’s head, clear, with the way back in white', opened.covers && opened.edges.every((x) => x <= 1) && opened.win.show && opened.win.pagesFrom === 0 && opened.win.pagesTall === 0 && opened.win.barOver && /rgba\(0, 0, 0, 0\)|transparent/.test(opened.win.barGround) && opened.win.backInk === 'rgb(255, 255, 255)', JSON.stringify({ covers: opened.covers, edges: opened.edges, win: opened.win }))
      check('…and its labels are over the picture, in white: its name, its price and how it stands, and View', opened.over && opened.ink === 'rgb(255, 255, 255)', JSON.stringify({ over: opened.over, ink: opened.ink }))
      check('…the bar has the way back, “‹ Own”, and the slideshow has an address of its own: ?open=artstore&at=show-art-2', opened.back === 'Back to Own' && opened.frame === '?k=art&p=show-art-2' && opened.address.includes('open=artstore&at=show-art-2'), JSON.stringify({ back: opened.back, frame: opened.frame, address: opened.address }))
      check('at its foot, at the right, are its price and how it stands, set as a piece’s row is, “$150 · Available now”, and View (Dom, 8 Dec: “This button should be ‘view’”), the plain white button at Apple’s Buy measures, in the bottom right corner', opened.says === '$150 · Available now' && opened.button.says === 'View' && opened.button.plain && A.applesBuy(opened.button) && opened.button.corner, JSON.stringify({ says: opened.says, button: opened.button }))
      await ff.locator('.ui-show .ui-round.next').click()
      await fp.waitForTimeout(400)
      const second = await showNow()
      await fp.keyboard.press('ArrowRight')
      await fp.waitForTimeout(400)
      const third = await showNow()
      await fp.keyboard.press('ArrowRight')
      await fp.waitForTimeout(300)
      const stays = await showNow()
      await fp.keyboard.press('ArrowLeft')
      await fp.waitForTimeout(400)
      const backOne = await showNow()
      check('the arrow and the left and right keys go through its pictures, each a different one, and no further than its ends: the first has no way back, the last no way on', second.count === '2 of 2' && second.arrows === 'Previous picture' && third.count === '2 of 2' && third.src === second.src && stays.count === '2 of 2' && backOne.count === '1 of 2' && backOne.arrows === 'Next picture' && opened.src !== second.src, JSON.stringify([opened.src, second.src, third.src, stays.count, backOne.count]))
      // (Dom, 8 Dec: "Many products, including "Becoming Steve Jobs" show the same image multiple times at different
      // views. Full screen should include the the full screen museum view of this product and should not
      // duplicate." And later that day: "To be clear, images in catalog > full screen should only be full screen
      // ones (1 and 3 for Becoming Steve Jobs), so don't add the white background studio shots here (and remove
      // all existing ones)." Its two are the artwork and the piece framed, on its shelf; the piece on acrylic,
      // which is a studio photograph on a plain ground, is on the piece's page and not here)
      check('its pictures are the two that fill the screen, each once: the artwork, and the piece framed (the museum view), which is the last; the photograph of it on acrylic, on the studio’s plain ground, is not among them', /^art-becoming-steve-jobs-3$/.test(opened.src) && /^art-becoming-steve-jobs-4$/.test(second.src) && /framed/.test(second.alt ?? ''), JSON.stringify([opened.src, second.src, second.alt]))
      check('both cover the window, their words in white and View the white button: neither is a picture set whole on a pale ground', !opened.pale && !second.pale && !opened.whole && !second.whole && opened.covers && second.covers && opened.ink === 'rgb(255, 255, 255)' && second.ink === 'rgb(255, 255, 255)' && second.button.says === 'View', JSON.stringify({ opened: { pale: opened.pale, covers: opened.covers, ink: opened.ink }, second: { pale: second.pale, covers: second.covers, ink: second.ink } }))
      // "View" opens the piece's page, on Acrylic, which is the thing the slideshow's price is of (Dom, 8 Dec:
      // "This button should be 'view' and should take the user to the product page with acrylic auto selected").
      // Nothing is put in the cart by it: Own, on that page, is what does that
      await ff.locator('body').evaluate(() => localStorage.removeItem('shrug:cart.v1'))
      await ff.locator('.ui-show .ui-own .ui-btn').click()
      await ff.locator('.ui-slide').waitFor({ timeout: 20000 }).catch(() => {})
      await fp.waitForTimeout(900)
      const cart = await ff.locator('body').evaluate(() => JSON.parse(localStorage.getItem('shrug:cart.v1') ?? '[]'))
      const viewed = (await ff.locator('.ui-slide').count()) ? await pieceNow(ff) : null
      const viewedAt = { front: await front(fp), show: await ff.locator('.ui-show').count(), frame: (await inFrame(fp, 'store')).search, address: new URL(fp.url()).search, back: (await bar(fp, 'store')).back }
      check('View opens that piece’s page, with Acrylic chosen on its slider: its name, the piece on acrylic as its picture, “$150” over the thumb, and Own in its row', !!viewed && viewed.name === forSale[1] && viewed.on === 'Acrylic' && viewed.price?.says === '$150' && viewed.row?.button === 'Own' && viewed.layers[1].on && /^art-becoming-steve-jobs-5$/.test(viewed.layers[1].src) && viewedAt.show === 0, JSON.stringify(viewed && { name: viewed.name, on: viewed.on, price: viewed.price?.says, row: viewed.row, layer: viewed.layers[1], show: viewedAt.show }))
      check('…in Own’s own window, which stays in front, at the piece’s address (?open=artstore&at=art-2); and nothing has been put in the cart', viewedAt.front === 'store' && viewedAt.frame === '?k=art&p=art-2' && viewedAt.address.includes('open=artstore&at=art-2') && !viewedAt.address.includes('show-') && cart.length === 0, JSON.stringify({ viewedAt, cart }))
      // (a piece opened the other way, from Cinematic or Gallery, begins where it always has, on VIP: it is View
      // that names Acrylic. That is this file's first block's; here the way back from the page is the bar's)
      await goBack(fp, 'store')
      await ff.locator('.ui-shop.catalog').waitFor({ timeout: 10000 }).catch(() => {})
      await fp.waitForTimeout(500)
      const afterView = { tabs: (await segOf(fp, `${WIN('store')} .storebar [role=tablist]`))?.tabs ?? null, address: new URL(fp.url()).search, show: await ff.locator('.ui-show').count() }
      check('the way back from that page, “‹ Own”, is Own on Catalog again, the slideshow put away', afterView.tabs === 'Cinematic | Gallery | Catalog*' && afterView.address.includes('at=catalog') && afterView.show === 0, JSON.stringify(afterView))
      await ff.locator('.ui-display').evaluate((el) => (el.scrollTop = 120))
      await ff.locator('.ui-shop.catalog .ui-prod').nth(1).evaluate((a) => a.click())
      await ff.locator('.ui-show').waitFor({ timeout: 10000 })
      await fp.waitForTimeout(500)
      // Escape, and the way back in the bar, put it away: Catalog, where it was
      if (await ff.locator('.ui-show').count()) {
        await ff.locator('.ui-show').focus()
        await fp.keyboard.press('Escape')
      }
      await ff.locator('.ui-shop.catalog').waitFor({ timeout: 10000 })
      await fp.waitForTimeout(500)
      const closed = { top: await ff.locator('.ui-display').evaluate((el) => el.scrollTop), tabs: (await segOf(fp, `${WIN('store')} .storebar [role=tablist]`))?.tabs ?? null, address: new URL(fp.url()).search }
      check('Escape puts it away: Own is on Catalog again, scrolled where it was, and the address says Catalog', closed.tabs === 'Cinematic | Gallery | Catalog*' && Math.abs(closed.top - was) <= 2 && was > 0 && closed.address.includes('at=catalog'), JSON.stringify({ was, closed }))
      // (every piece's slideshow, gone through to its end: "remove all existing ones". The pieces with a
      // photograph of them framed have it after the artwork, An Extraordinary Life both of its; the rest have
      // the artwork alone, and so no arrows)
      const shows = []
      for (let i = 0; i < forSale.length; i++) {
        await ff.locator('.ui-shop.catalog .ui-prod').nth(i).evaluate((a) => a.click())
        await ff.locator('.ui-show').waitFor({ timeout: 10000 })
        await fp.waitForTimeout(200)
        const seen = []
        for (let n = 0; n < 5; n++) {
          const now = await ff.locator('.ui-show').evaluate((show) => { const img = show.querySelector('.ui-show__pic img'); return { name: show.querySelector('h1')?.textContent ?? null, src: img ? img.getAttribute('src').split('/').pop().replace(/(-s|-l)?\.webp$/, '') : null, plain: show.hasAttribute('data-pale') || (!!img && getComputedStyle(img).objectFit !== 'cover'), next: !!show.querySelector('.ui-round.next') } })
          seen.push(now)
          if (!now.next) break
          await ff.locator('.ui-show').focus()
          await fp.keyboard.press('ArrowRight')
          await fp.waitForTimeout(200)
        }
        shows.push({ name: seen[0].name, srcs: seen.map((x) => x.src), plain: seen.some((x) => x.plain) })
        await ff.locator('.ui-show').focus()
        await fp.keyboard.press('Escape')
        await ff.locator('.ui-shop.catalog').waitFor({ timeout: 10000 })
      }
      const several = shows.filter((x) => x.srcs.length > 1).map((x) => `${x.name}: ${x.srcs.join(', ')}`)
      check(`every one of the ${forSale.length} pieces’ slideshows has only pictures that fill the screen: none is a studio photograph set whole on a plain ground, and none is shown twice`, shows.length === forSale.length && shows.every((x, i) => x.name === forSale[i] && x.srcs.length >= 1 && !x.plain && new Set(x.srcs).size === x.srcs.length), JSON.stringify(shows.filter((x) => x.plain || !x.srcs.length).map((x) => [x.name, x.srcs])))
      check('the three pieces photographed framed have that after the artwork (An Extraordinary Life on a shelf and then on a wall), and every other piece has its artwork alone', several.join(' | ') === 'Becoming Steve Jobs: art-becoming-steve-jobs-3, art-becoming-steve-jobs-4 | Tesla Flying: art-tesla-flying-3, art-tesla-flying-4 | An Extraordinary Life: art-an-extraordinary-life-1, art-an-extraordinary-life-2, art-an-extraordinary-life-3', several.join(' | '))
      await ff.locator('.ui-shop.catalog .ui-prod').nth(1).click()
      await ff.locator('.ui-show').waitFor({ timeout: 10000 })
      await goBack(fp, 'store')
      await ff.locator('.ui-shop.catalog').waitFor({ timeout: 10000 })
      await fp.waitForTimeout(400)
      check('…and so does the way back in the bar, “‹ Own”', (await segOf(fp, `${WIN('store')} .storebar [role=tablist]`))?.tabs === 'Cinematic | Gallery | Catalog*' && (await ff.locator('.ui-show').count()) === 0, '')
      const winAfter = await fp.evaluate((W) => { const w = document.querySelector(`${W} .ss-window`); const barEl = w.querySelector('.ss-window__bar'); return { show: w.hasAttribute('data-show'), pagesFrom: Math.round(w.querySelector('iframe').getBoundingClientRect().top - w.getBoundingClientRect().top), barGround: getComputedStyle(barEl).backgroundColor } }, WIN('store'))
      check('back on Catalog the window is as it was: its bar over its pages, 60 tall, on the window’s own ground', !winAfter.show && winAfter.pagesFrom === 60 && !/rgba\(0, 0, 0, 0\)|transparent/.test(winAfter.barGround), JSON.stringify(winAfter))
    }
    check('nothing went wrong on the way (Own’s faces)', A.wrong(ft).length === 0, A.wrong(ft).join(' | '))
    await ft.ctx.close()
    // ---- an address that names a face opens Own on it
    const at = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'open=artstore&at=catalog' }))
    await at.page.waitForSelector(`${WIN('store')}[data-open] iframe.storewin__frame`, { timeout: 30000 })
    await frameOf(at.page, 'store').locator('.ui-shop.catalog .ui-prod').first().waitFor({ timeout: 20000 }).catch(() => {})
    const opened = await segOf(at.page, `${WIN('store')} .storebar [role=tablist]`)
    check('an address that names a face, ?open=artstore&at=catalog, opens Own on it', opened?.tabs === 'Cinematic | Gallery | Catalog*' && (await frameOf(at.page, 'store').locator('.ui-shop.catalog .ui-prod').count()) === forSale.length, JSON.stringify(opened))
    await at.ctx.close()
    // ---- a slideshow's address, opened by itself (a reload stays on it), and back from it to Catalog
    const shown = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'open=artstore&at=show-art-3' }))
    const sf = frameOf(shown.page, 'store')
    await sf.locator('.ui-show').waitFor({ timeout: 30000 }).catch(() => {})
    await shown.page.waitForTimeout(600)
    const reloaded = { name: await sf.locator('.ui-show h1').textContent().catch(() => null), back: (await bar(shown.page, 'store')).back }
    await goBack(shown.page, 'store')
    await sf.locator('.ui-shop.catalog').waitFor({ timeout: 10000 }).catch(() => {})
    await shown.page.waitForTimeout(400)
    const thence = (await segOf(shown.page, `${WIN('store')} .storebar [role=tablist]`))?.tabs ?? null
    check('the address of a slideshow, ?open=artstore&at=show-art-3, opens Own on it, and its way back goes to Catalog', reloaded.name === forSale[2] && reloaded.back === 'Back to Own' && thence === 'Cinematic | Gallery | Catalog*', JSON.stringify({ reloaded, thence }))
    check('nothing went wrong on the way (a slideshow’s address)', A.wrong(shown).length === 0, A.wrong(shown).join(' | '))
    await shown.ctx.close()
  }
  // ==== end of Own's faces

  // ==== Own, light and dark (Dom, 1 Dec, late: "This app needs to work in dark and light mode, with light mode
  // showing the app with a white background style"): it follows the desk's appearance. Its bar, its three faces, a
  // piece's page and its checkout, each as the page draws it: the colours are read off the page.
  // (Since 8 Dec its front's three faces do not: Dom, "Own (cinematic) should be dark background only, gallery should
  // be white background, catalog should be dark background. This should not be affected by light/dark modes". Each
  // face, its window and its bar are on their own ground in both looks; a piece's page and the cart still follow)
  {
    const lookOf = async (look) => {
      const lt = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, goto: false }))
      await lt.ctx.addInitScript((l) => localStorage.setItem('shrug:appearance.v1', l), look)
      const lp = lt.page
      await lp.goto(BASE + '?still&empty&open=artstore', { waitUntil: 'load' })
      const lf = frameOf(lp, 'store')
      await lf.locator('.ui-prod').first().waitFor({ timeout: 30000 })
      await lp.waitForTimeout(700)
      const colour = (el) => (el ? getComputedStyle(el).color : null)
      const ground = (el) => (el ? getComputedStyle(el).backgroundColor : null)
      const barGlass = await lp.locator(`${WIN('store')} .storeparts`).evaluate(A.glass)
      // (the window and its bar, its name, the control's words and the zoom's or the play's ink, on the face it is on)
      const winOf = () => lp.evaluate((W) => { const w = document.querySelector(`${W}.ss-window, ${W} .ss-window`); const end = w.querySelector('.ownzoom, .storebar__play'); return { look: w.getAttribute('data-look'), win: getComputedStyle(w).backgroundColor, bar: getComputedStyle(w.querySelector('.ss-window__bar')).backgroundColor, name: getComputedStyle(w.querySelector('.storebar__name')).color, lit: getComputedStyle(w.querySelector('.storeparts__lit')).backgroundColor, tab: getComputedStyle(w.querySelector('.storeparts button')).color, end: end ? getComputedStyle(end).color : null } }, WIN('store'))
      const win = await winOf()
      const page = (sel) => lf.locator('body').evaluate((body, S) => { const html = document.documentElement; const ui = document.querySelector('.ui'); const el = document.querySelector(S); return { look: html.getAttribute('data-look'), ground: getComputedStyle(ui).backgroundColor, words: getComputedStyle(ui).color, el: el ? { ground: getComputedStyle(el).backgroundColor, image: getComputedStyle(el).backgroundImage.slice(0, 60), words: getComputedStyle(el).color } : null } }, sel)
      const cinematic = await page('.ui-prod-pic')
      await lp.locator(`${WIN('store')} [role=tab]`, { hasText: 'Gallery' }).click()
      await lf.locator('.ui-wall .ui-hung').first().waitFor({ timeout: 10000 })
      await lp.waitForTimeout(500)
      const gallery = await page('.ui-wall')
      const galleryWin = await winOf()
      const galleryGlass = await lp.locator(`${WIN('store')} .storeparts`).evaluate(A.glass)
      await lp.locator(`${WIN('store')} [role=tab]`, { hasText: 'Catalog' }).click()
      await lf.locator('.ui-shop.catalog').waitFor({ timeout: 10000 })
      await lp.waitForTimeout(400)
      const catalog = await page('.ui-prod-cap b')
      const catalogWin = await winOf()
      // (a press in Catalog opens a slideshow since 2 Dec: a piece's page is reached from Cinematic)
      await lp.locator(`${WIN('store')} [role=tab]`, { hasText: 'Cinematic' }).click()
      await lp.waitForTimeout(400)
      await lf.locator('.ui-prod').first().click()
      await lf.locator('.ui-slide').waitFor({ timeout: 10000 })
      await A.slideTo(lf, 'Museum')
      await lp.waitForTimeout(500)
      const piece = { ...(await page('.ui-name h1')), words: await lf.locator('.ui-slide__words').evaluate((el) => getComputedStyle(el).color), row: await ownRow(lf), rail: await lf.locator('.ui-rail').evaluate((el) => getComputedStyle(el.querySelector('a span:last-child')).color), ways: await lf.locator('.ui-ways').evaluate(A.glass) }
      const lcart = await A.buy(lf)
      await A.toCheckout(lcart)
      await lp.waitForTimeout(500)
      const checkout = await lcart.locator('body').evaluate(() => { const ui = document.querySelector('.ui'); return { ground: getComputedStyle(ui).backgroundColor, el: { ground: getComputedStyle(document.querySelector('.cx-group')).backgroundColor, words: getComputedStyle(document.querySelector('.cx-head')).color } } })
      const wrong = A.wrong(lt)
      await lt.ctx.close()
      return { win, barGlass, galleryWin, galleryGlass, catalogWin, cinematic, gallery, catalog, piece, checkout, wrong }
    }
    const dark = await lookOf('dark')
    const light = await lookOf('light')
    const WHITE = 'rgb(255, 255, 255)'
    const INKY = (c) => { const [r, g, b] = c.match(/\d+/g).map(Number); return r < 120 && g < 120 && b < 120 }
    const PALE = (c) => { const [r, g, b] = c.match(/\d+/g).map(Number); return r > 200 && g > 200 && b > 200 }
    check('dark, Own is as it was drawn: its window and bar black, its words light; the pages in its frame are not told to be light', dark.win.look === 'dark' && dark.win.win === 'rgb(12, 12, 13)' && dark.win.bar === 'rgb(12, 12, 13)' && PALE(dark.win.name) && dark.cinematic.look === null && dark.cinematic.ground === 'rgb(12, 12, 13)' && PALE(dark.cinematic.words), JSON.stringify({ win: dark.win, cinematic: dark.cinematic }))
    // (Dom, 8 Dec: "Own (cinematic) should be dark background only, gallery should be white background, catalog should be dark background. This should not be affected by light/dark modes")
    const blackWin = (w) => w.look === 'dark' && w.win === 'rgb(12, 12, 13)' && w.bar === 'rgb(12, 12, 13)' && PALE(w.name) && PALE(w.tab) && !!w.end && !INKY(w.end)
    const whiteWin = (w) => w.look === 'light' && w.win === WHITE && w.bar === WHITE && INKY(w.name) && INKY(w.tab) && !!w.end && INKY(w.end)
    check('the faces’ grounds do not follow the desk’s look: Cinematic and Catalog are black, their window and bar black with light words (the zoom too), in the light look as in the dark', blackWin(light.win) && blackWin(light.catalogWin) && blackWin(dark.win) && blackWin(dark.catalogWin), JSON.stringify({ light: [light.win, light.catalogWin], dark: [dark.win, dark.catalogWin] }))
    check('…and Gallery is white, its window and bar white with dark words (the play too) and the control of three parts in its light dress, in the dark look as in the light', whiteWin(light.galleryWin) && whiteWin(dark.galleryWin), JSON.stringify({ light: light.galleryWin, dark: dark.galleryWin }))
    // (Dom, 2 Dec: "Use the glass style switcher within apps that Apple has, rather than solid opacity throughout apps")
    check('the control of three parts is Apple’s glass on every face: on a black face a smoked clear glass with white words, on Gallery’s white a pale clear glass with near-black words; the chosen part a lighter capsule of glass that slides under it; every word at 4.5:1 over black, white and a bright picture', A.isGlass(dark.barGlass) && A.isGlass(light.barGlass) && A.isGlass(dark.galleryGlass) && A.isGlass(light.galleryGlass) && dark.barGlass.ink === 'rgb(255, 255, 255)' && light.barGlass.ink === 'rgb(255, 255, 255)' && INKY(light.galleryGlass.ink) && INKY(dark.galleryGlass.ink) && light.barGlass.track === dark.barGlass.track && light.galleryGlass.track !== light.barGlass.track, JSON.stringify({ dark: dark.barGlass, light: light.barGlass, gallery: light.galleryGlass }))
    check('the pages in its frame are on the same grounds in both looks: Cinematic black with light words, Gallery’s wall a wall’s white (as in Dom’s videos of Apple’s Photo Wall, the faintest warmth in it, with a soft fall of light down it), Catalog black with its titles light', [light, dark].every((l) => l.cinematic.look === null && l.cinematic.ground === 'rgb(12, 12, 13)' && PALE(l.cinematic.words) && l.gallery.look === 'light' && /^linear-gradient\(rgb\(253, 252, 250\)/.test(l.gallery.el.image) && l.catalog.look === null && PALE(l.catalog.el.words)), JSON.stringify({ light: [light.cinematic, light.gallery.el, light.catalog.el], dark: [dark.cinematic, dark.gallery.el, dark.catalog.el] }))
    check('light, a piece’s page is white with its name, the slider’s words, its line and the row along its foot in dark words; its button is the white button turned over, near-black with white words, and the line beside it still says “$340 · Ships in 2–3 weeks”, the price firm and the rest quiet', light.piece.ground === WHITE && INKY(light.piece.el.words) && INKY(light.piece.words) && INKY(light.piece.rail) && light.piece.row.look.bg === 'rgb(20, 20, 20)' && light.piece.row.look.words === WHITE && light.piece.row.says === '$340 · Ships in 2–3 weeks' && light.piece.row.quiet !== light.piece.row.ink && light.piece.row.tall === dark.piece.row.tall, JSON.stringify({ light: light.piece, dark: dark.piece.row }))
    check('dark, the same page is as it was, its button white with near-black words', dark.piece.ground === 'rgb(12, 12, 13)' && dark.piece.row.look.bg === WHITE && dark.piece.row.says === '$340 · Ships in 2–3 weeks', JSON.stringify(dark.piece.row))
    check('the button is at Apple’s Buy measures in both, 36 tall with 16 at each side of its word', A.applesBuy(dark.piece.row) && A.applesBuy(light.piece.row), JSON.stringify([dark.piece.row, light.piece.row]))
    check('the switch over the slider, Acrylic | Museum, is the same glass in each: its chosen way, Museum, a lighter capsule of glass that slides to it; white words in dark and near-black in light, every one at 4.5:1 over black, white and a bright picture', A.isGlass(dark.piece.ways) && A.isGlass(light.piece.ways) && dark.piece.ways.chosen === 'Museum' && light.piece.ways.chosen === 'Museum' && dark.piece.ways.ink === 'rgb(255, 255, 255)' && INKY(light.piece.ways.ink) && dark.piece.ways.track === dark.barGlass.track && light.piece.ways.track === light.galleryGlass.track, JSON.stringify({ dark: dark.piece.ways, light: light.piece.ways }))
    check('light, the cart Own’s button opens in .VIP is on white, its headings in dark words; dark, on black in light words', light.checkout.ground === WHITE && INKY(light.checkout.el.words) && dark.checkout.ground === 'rgb(12, 12, 13)' && PALE(dark.checkout.el.words), JSON.stringify({ light: light.checkout, dark: dark.checkout }))
    check('nothing went wrong on the way (Own, light and dark)', !dark.wrong.length && !light.wrong.length, [...dark.wrong, ...light.wrong].join(' | '))
  }
  // ==== end of Own, light and dark

  // ==== Own, 8 Dec: the zoom of its grids, its photographs square, and Gallery's play (Dom: "Add a Zoom in/out volume
  // bar in Own app on the top right that allows users to scroll out and see multiple products and scroll in to see 2x
  // products (or there abouts) on a row", "Remove rounded edges from Own photos", "Add a simple play button on
  // Gallery, that enables full screen playback")
  {
    const zt = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=artstore' }))
    const zp = zt.page
    const zf = frameOf(zp, 'store')
    // (Messages' replies come down at the screen's top right, over Own's bar where its zoom is: not what is held here)
    await zp.addStyleTag({ content: '.notify { display: none !important; }' })
    await zf.locator('.ui-prod').first().waitFor({ timeout: 30000 })
    await zp.waitForTimeout(700)
    /** How many tiles stand on each row of the face's grid, the last (which may be short) left out. */
    const rows = () => zf.locator('.ui-shop').evaluate((ol) => { const tops = new Map(); for (const li of ol.children) { const t = Math.round(li.getBoundingClientRect().top); tops.set(t, (tops.get(t) ?? 0) + 1) } return [...tops.values()].slice(0, -1) })
    const mean = (r) => r.reduce((a, b) => a + b, 0) / Math.max(1, r.length)
    const zoom = zp.locator(`${WIN('store')} .ownzoom input`)
    const said = async () => ({ name: await zoom.getAttribute('aria-label'), text: await zoom.getAttribute('aria-valuetext'), value: Number(await zoom.inputValue()) })
    const placed = await zp.evaluate((W) => { const w = document.querySelector(W); const bar = w.querySelector('.ss-window__bar').getBoundingClientRect(); const z = w.querySelector('.ownzoom')?.getBoundingClientRect(); const parts = w.querySelector('.storeparts').getBoundingClientRect(); const glyphs = [...(w.querySelectorAll('.ownzoom svg') ?? [])].map((g) => Math.round(g.getBoundingClientRect().width)); return z ? { right: Math.round(bar.right - z.right), afterParts: z.left > parts.right, inBar: z.top >= bar.top && z.bottom <= bar.bottom, glyphs } : null }, WIN('store'))
    check('Own’s bar has the zoom at its right on Cinematic, after the control of three parts: a slider with a smaller picture at its left end and a larger at its right, as the Mac’s Photos has', !!placed && placed.right < 60 && placed.afterParts && placed.inBar && placed.glyphs.length === 2 && placed.glyphs[0] < placed.glyphs[1], JSON.stringify(placed))
    /** Cinematic's tiles have come to rest (Mosaic.tsx glides them). */
    const settled = async () => (await zp.waitForTimeout(120), await zf.locator('.ui-mosaic:not([data-zooming])').waitFor({ timeout: 5000 }).catch(() => {}))
    /** How much narrower than the window each of the first tiles is. */
    const short = () => zf.locator('.ui-shop').evaluate((ol) => { const w = ol.getBoundingClientRect().width; return [...ol.children].slice(0, 6).map((li) => Math.round(w - li.getBoundingClientRect().width)) })
    const first = { rows: await rows(), said: await said(), short: await short() }
    await zoom.focus()
    await zp.keyboard.press('Home')
    await settled()
    const cinOut = { rows: await rows(), said: await said() }
    await zp.keyboard.press('End')
    await settled()
    const cinIn = { rows: await rows(), said: await said(), short: await short() }
    check('Cinematic opens all the way in, one piece on a row, each the full width of the window (Dom, 9 Dec: "should start with the images being full width"), and the zoom says so; all the way out, many (about eight); back in, full width again', first.said.name === 'Zoom' && first.said.value === 100 && first.said.text === '1 on a row' && first.rows.length > 1 && first.rows.every((n) => n === 1) && first.short.every((d) => Math.abs(d) <= 1) && cinOut.said.value === 0 && cinOut.said.text === '8 on a row' && mean(cinOut.rows) >= 6 && cinIn.said.value === 100 && cinIn.short.every((d) => Math.abs(d) <= 1), JSON.stringify({ first, cinOut, cinIn }))
    // ---- fluid (Dom, 9 Dec: "The zoom in/out on cinematic needs to be more fluid"): the knob dragged from in to out,
    // every frame of the tiles is watched. A tile never jumps (no frame moves or sizes one by more than a fifth of the
    // window's width), the slider stands at many places and not at a few steps, and nothing but the tiles is laid out
    await zf.locator('.ui-shop').evaluate((ol) => {
      const seen = (window.__frames = [])
      const tiles = [...ol.children]
      const look = () => {
        seen.push(tiles.map((li) => { const r = li.getBoundingClientRect(); return [r.left, r.top, r.width] }))
        if (seen.length < 400) requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    const knob = await zoom.boundingBox()
    const values = new Set()
    await zp.mouse.move(knob.x + knob.width - 3, knob.y + knob.height / 2)
    await zp.mouse.down()
    for (let n = 1; n <= 40; n++) {
      await zp.mouse.move(knob.x + knob.width - 3 - (knob.width - 6) * (n / 40), knob.y + knob.height / 2)
      values.add(await zoom.inputValue())
      await zp.waitForTimeout(16)
    }
    await zp.mouse.up()
    await settled()
    const glide = await zf.locator('.ui-shop').evaluate((ol) => {
      const seen = window.__frames
      const wide = ol.getBoundingClientRect().width
      let most = 0
      let between = 0
      // (a tile on the screen in both frames: one far off it, above the piece the zoom is about, goes a long way at
      // once, as it should, and is not seen)
      const shown = (r) => r[1] < innerHeight && r[1] + 40 > 0
      for (let f = 1; f < seen.length; f++)
        seen[f].forEach((now, t) => {
          const was = seen[f - 1][t]
          if (!shown(now) || !shown(was)) return
          const by = Math.max(Math.abs(now[0] - was[0]), Math.abs(now[1] - was[1]), Math.abs(now[2] - was[2]))
          most = Math.max(most, by)
          if (by > 0.5) between++
        })
      return { frames: seen.length, most: Math.round(most), share: Math.round((most / wide) * 100) / 100, between }
    })
    const outAgain = await said()
    check('…and it is fluid: dragged from in to out, the knob stands at many places, not steps, and the pieces glide there: no tile on the screen moves or changes size by more than three tenths of the window in any frame (a row’s worth at once was what it did), and they are seen in between', values.size >= 20 && outAgain.value < 2 && glide.frames > 30 && glide.share <= 0.3 && glide.between > 50, JSON.stringify({ values: values.size, outAgain, glide }))
    // (a pinch, which a Mac's trackpad gives as the wheel with Control held, zooms too: it moves the slider in the bar)
    const over = await zf.locator('.ui-mosaic').boundingBox()
    await zp.mouse.move(over.x + over.width / 2, Math.min(over.y + 200, over.y + over.height / 2))
    await zp.keyboard.down('Control')
    for (let n = 0; n < 8; n++) (await zp.mouse.wheel(0, -20), await zp.waitForTimeout(20))
    await zp.keyboard.up('Control')
    await settled()
    const pinched = await said()
    check('a pinch (the wheel with Control held) over the pieces zooms in: the slider in the bar follows it', pinched.value > outAgain.value + 30, JSON.stringify({ outAgain, pinched }))
    await zp.locator(`${WIN('store')} [role=tab]`, { hasText: 'Catalog' }).click()
    await zf.locator('.ui-shop.catalog').waitFor({ timeout: 10000 })
    await zp.waitForTimeout(600)
    const catFirst = { rows: await rows(), said: await said() }
    await zoom.focus()
    await zp.keyboard.press('Home')
    await zp.waitForTimeout(600)
    const catOut = await rows()
    await zoom.focus()
    await zp.keyboard.press('End')
    await zp.waitForTimeout(600)
    const catIn = await rows()
    // (pressed half way along its track, it goes there; and an arrow key moves it one step, not a whole column)
    const track = await zoom.boundingBox()
    await zp.mouse.click(track.x + track.width / 2, track.y + track.height / 2)
    await zp.waitForTimeout(600)
    const catMid = { rows: await rows(), said: await said() }
    await zp.keyboard.press('ArrowLeft')
    await zp.waitForTimeout(400)
    const stepped = await said()
    check('Catalog has its own zoom, opening at four on a row as before (Cinematic’s is not it): eight on every row all the way out, two all the way in; pressed half way along its track it goes there (four on a row), and an arrow key moves it a step at a time', catFirst.said.text === '4 on a row' && catFirst.rows.every((n) => n === 4) && catOut.length > 1 && catOut.every((n) => n === 8) && catIn.length > 1 && catIn.every((n) => n === 2) && Math.abs(catMid.said.value - 50) <= 4 && catMid.rows.every((n) => n === 4) && stepped.value === catMid.said.value - 1, JSON.stringify({ catFirst, catOut, catIn, catMid, stepped }))
    // (kept: the window is opened afresh, on Catalog, and it is where it was left)
    await zp.reload({ waitUntil: 'load' })
    await zp.goto(BASE + '?still&empty&open=artstore&at=catalog', { waitUntil: 'load' })
    await zf.locator('.ui-shop.catalog .ui-prod').first().waitFor({ timeout: 30000 })
    await zp.waitForTimeout(700)
    const kept = { rows: await rows(), said: await said() }
    check('…and where it is set is kept: after a reload it is where it was left, and Catalog is set out so', kept.said.value === stepped.value && kept.rows.every((n) => n === Math.round(8 * Math.pow(0.25, stepped.value / 100))), JSON.stringify({ kept, stepped }))
    await zp.locator(`${WIN('store')} [role=tab]`, { hasText: 'Cinematic' }).click()
    await zf.locator('.ui-mosaic .ui-prod').first().waitFor({ timeout: 10000 })
    await zp.waitForTimeout(600)
    const cinAgain = await said()
    check('…and Cinematic’s is not kept: it opens full width again, each time', cinAgain.value === 100 && cinAgain.text === '1 on a row', JSON.stringify(cinAgain))
    // ---- square corners: every photograph of a piece, and only those
    const radius = (sel) => zf.locator(sel).first().evaluate((el) => getComputedStyle(el).borderTopLeftRadius).catch(() => null)
    const catalogTile = await radius('.ui-prod-pic')
    await zp.locator(`${WIN('store')} [role=tab]`, { hasText: 'Gallery' }).click()
    await zf.locator('.ui-wall .ui-hung').first().waitFor({ timeout: 10000 })
    await zp.waitForTimeout(500)
    const frame = await radius('.ui-hung a')
    const onGallery = await zp.evaluate((W) => ({ zoom: document.querySelectorAll(`${W} .ownzoom`).length, play: document.querySelector(`${W} .storebar__play`)?.getAttribute('aria-label') ?? null }), WIN('store'))
    check('Gallery’s wall is not a grid, so it has no zoom: its play stands there instead', onGallery.zoom === 0 && onGallery.play === 'Play', JSON.stringify(onGallery))
    await zp.locator(`${WIN('store')} [role=tab]`, { hasText: 'Cinematic' }).click()
    await zp.waitForTimeout(500)
    const cinematicTile = await radius('.ui-prod-pic')
    await zf.locator('.ui-prod').first().click()
    await zf.locator('.ui-name h1').waitFor({ timeout: 20000 })
    await zp.waitForTimeout(700)
    const page = { media: await radius('.ui-media'), thumb: await radius('.ui-rail .ui-thumb'), ways: await radius('.ui-ways'), row: await radius('.ui-rail ol a'), zoom: await zp.locator(`${WIN('store')} .ownzoom`).count() }
    check('Own’s photographs have square corners: Cinematic’s tiles and Catalog’s, Gallery’s frames, a piece’s picture on its page and the small pictures along its foot; its switch and the row a small picture stands in keep their round ones, and a piece’s page has no zoom', [catalogTile, frame, cinematicTile, page.media, page.thumb].every((r) => r === '0px') && parseFloat(page.ways) > 8 && parseFloat(page.row) > 8 && page.zoom === 0, JSON.stringify({ catalogTile, frame, cinematicTile, page }))
    // ---- Gallery's play
    await zp.goto(BASE + '?still&empty&open=artstore&at=gallery', { waitUntil: 'load' })
    await zf.locator('.ui-wall .ui-hung').first().waitFor({ timeout: 30000 })
    await zp.waitForTimeout(700)
    const onWall = await zf.locator('.ui-wall .ui-hung').count()
    // (walked along the wall a little first, by the keyboard: the play begins there, and is put away where it got to)
    await zf.locator('.ui-wall__row a[tabindex="0"]').focus()
    for (let n = 0; n < 5; n++) (await zp.keyboard.press('ArrowRight'), await zp.waitForTimeout(150))
    await zp.waitForTimeout(600)
    const walked = Number(await zf.locator('.ui-wall__row').getAttribute('data-at'))
    await zp.locator(`${WIN('store')} .storebar__play`).click()
    await zf.locator('.ui-wall[data-playing] .ui-hung').first().waitFor({ timeout: 10000 })
    await zp.waitForTimeout(600)
    const playing = () => zp.evaluate((W) => {
      const f = document.querySelector(`${W} iframe.storewin__frame`)
      const d = f.contentDocument
      const wall = d.querySelector('.ui-wall')
      const row = d.querySelector('.ui-wall__row')
      const hung = [...d.querySelectorAll('.ui-wall__track .ui-hung')]
      const seen = hung.filter((li) => { const r = li.getBoundingClientRect(); return r.right > 0 && r.left < row.clientWidth })
      return { full: document.fullscreenElement === f, show: !!document.querySelector(`${W} .ss-window[data-show], ${W}.ss-window[data-show]`), playing: !!wall?.hasAttribute('data-playing'), tall: Math.round(row?.getBoundingClientRect().height ?? 0), screen: innerHeight, x: hung[0] ? hung[0].getBoundingClientRect().left : null, frames: [...new Set(hung.map((li) => li.dataset.frame))].sort().join(), seen: seen.length, links: wall?.querySelectorAll('a').length ?? null, slides: d.querySelectorAll('.ui-show').length, button: wall?.querySelector('.ui-wall__stop')?.getAttribute('aria-label') ?? null, wall: !!wall }
    }, WIN('store'))
    const p0 = await playing()
    await zp.waitForTimeout(2000)
    const p1 = await playing()
    const went = p0.x - p1.x
    check('Gallery’s play puts the wall itself full screen (Dom, 9 Dec: "should play the gallery (the screen we\'re looking at) full screen, rather than the full screen images"): the same framed pieces, filling the screen’s height, no slideshow, nothing to press on it but its Pause', (p0.full || p0.show) && p0.playing && p0.slides === 0 && p0.links === 0 && p0.frames === 'black,pale,wood' && p0.seen >= 3 && (!p0.full || Math.abs(p0.tall - p0.screen) <= 2) && p0.button === 'Pause' && onWall > 0, JSON.stringify({ p0, onWall }))
    check('…and it goes by on its own, gently: some tens of pixels a second', went > 20 && went < 300, JSON.stringify({ x0: p0.x, x1: p1.x, went }))
    await zf.locator('.ui-wall__stop').click()
    await zp.waitForTimeout(1200)
    const p2 = await playing()
    const barPaused = await zp.evaluate((W) => ({ play: document.querySelector(`${W} .storebar__play`)?.getAttribute('aria-label') ?? null, on: document.querySelector(`${W} .storeparts [aria-selected=true]`)?.textContent ?? null }), WIN('store'))
    const still = await zf.locator('.ui-wall__row').evaluate((row) => ({ left: Math.round(row.scrollLeft), at: Number(row.dataset.at), drifting: row.hasAttribute('data-drifting') }))
    check('its Pause puts it away: out of full screen, back on Gallery’s wall in the window where the play had got to (it began at the piece the window was at, and went on a little), still, with its play button', !p2.full && !p2.show && !p2.playing && p2.wall && barPaused.play === 'Play' && barPaused.on === 'Gallery' && !still.drifting && walked === 5 && still.at >= walked && still.at <= walked + 3 && still.left > 0, JSON.stringify({ p2, barPaused, walked, still }))
    await zp.locator(`${WIN('store')} .storebar__play`).click()
    await zf.locator('.ui-wall[data-playing]').waitFor({ timeout: 10000 })
    await zp.waitForTimeout(800)
    await zp.keyboard.press('Escape')
    await zp.waitForTimeout(1200)
    const p4 = await playing()
    const barAfter = await zp.evaluate((W) => ({ play: !!document.querySelector(`${W} .storebar__play`), on: document.querySelector(`${W} .storeparts [aria-selected=true]`)?.textContent ?? null }), WIN('store'))
    check('Escape puts it away too: out of full screen, back on Gallery’s wall, with its play button', !p4.full && !p4.show && !p4.playing && p4.wall && barAfter.play && barAfter.on === 'Gallery', JSON.stringify({ p4, barAfter }))
    check('nothing went wrong on the way (Own’s zoom, corners and play)', !A.wrong(zt).length, A.wrong(zt).join(' | '))
    await zt.ctx.close()
  }

  // ==== "Added" sticks (Dom, 9 Dec: "The 'added' button should stick until I re-hover over the button. It should also
  // change colour to an 'added' state (opacity change)"): a piece's Own, pressed, says "Added" at half strength until
  // the pointer leaves it and comes back over it, or the keyboard leaves it and comes back to it. In both looks
  for (const look of ['dark', 'light']) {
    const at = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
    await at.ctx.addInitScript((l) => localStorage.setItem('shrug:appearance.v1', l), look)
    const ap = at.page
    await ap.goto(BASE + '?still&empty&open=artstore&at=show-art-3', { waitUntil: 'load' })
    const af = frameOf(ap, 'store')
    await af.locator('.ui-show .ui-btn').first().click({ timeout: 30000 })
    const own = af.locator('.ui-own .ui-btn').first()
    await own.waitFor({ timeout: 20000 })
    await ap.waitForTimeout(600)
    const btn = () => own.evaluate((b) => ({ says: b.textContent.trim(), added: b.hasAttribute('data-added'), opacity: Math.round(Number(getComputedStyle(b).opacity) * 100) / 100, page: document.documentElement.dataset.look ?? 'dark' }))
    const before = await btn()
    await own.click()
    await ap.waitForTimeout(400)
    const pressed = await btn()
    await af.locator('.ui-name h1').hover()
    await ap.waitForTimeout(2600)
    const away = await btn()
    await own.hover()
    await ap.waitForTimeout(500)
    const back = await btn()
    check(`(${look}) Own, pressed, says “Added” at half strength, and still does seconds later with the pointer gone from it; the pointer back over it, it is Own again, at full strength`, before.page === look && before.says === 'Own' && before.opacity === 1 && pressed.says === 'Added' && pressed.added && away.says === 'Added' && away.added && away.opacity === 0.5 && back.says === 'Own' && !back.added && back.opacity === 1, JSON.stringify({ before, pressed, away, back }))
    // (by the keyboard: pressed with Enter, it says Added; Tab away and back to it, and it is Own again)
    await own.focus()
    await ap.keyboard.press('Enter')
    await ap.waitForTimeout(300)
    const keyed = await btn()
    await ap.keyboard.press('Tab')
    await ap.waitForTimeout(200)
    const tabbed = await btn()
    await ap.keyboard.press('Shift+Tab')
    await ap.waitForTimeout(400)
    const returned = await btn()
    check(`(${look}) …and by the keyboard: Added until the keyboard leaves the button and comes back to it`, keyed.says === 'Added' && tabbed.says === 'Added' && returned.says === 'Own', JSON.stringify({ keyed, tabbed, returned }))
    check(`(${look}) nothing went wrong on the way (Added)`, !A.wrong(at).length, A.wrong(at).join(' | '))
    await at.ctx.close()
  }

  // ==== Gallery's drift (Dom, 2 Dec, after Apple's Photo Wall): none for someone who has asked for less motion, and
  // none while Own's window is not the one in front
  {
    const ofWall = (frame) => frame.locator('.ui-wall__row').evaluate((row) => ({ left: row.scrollLeft, drifting: row.hasAttribute('data-drifting') }))
    const calm = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=artstore&at=gallery', reducedMotion: true })
    const cf = frameOf(calm.page, 'store')
    await cf.locator('.ui-wall .ui-hung').first().waitFor({ timeout: 30000 })
    await calm.page.waitForTimeout(800)
    const c0 = await ofWall(cf)
    await calm.page.waitForTimeout(2500)
    const c1 = await ofWall(cf)
    check('Gallery does not drift for someone who has asked for less motion', !c0.drifting && Math.abs(c1.left - c0.left) < 1, JSON.stringify({ c0, c1 }))
    await calm.ctx.close()
    const moving = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=artstore&at=gallery' })
    const mf = frameOf(moving.page, 'store')
    await mf.locator('.ui-wall .ui-hung').first().waitFor({ timeout: 30000 })
    await moving.page.waitForTimeout(800)
    // (another window brought in front, from the Dock, by the keyboard-free way: Notes)
    await moving.page.locator('.dock [data-dock-app="faqs"], .dock [data-dock-app="notes"]').first().click()
    await moving.page.waitForTimeout(800)
    const b0 = await ofWall(mf)
    await moving.page.waitForTimeout(2500)
    const b1 = await ofWall(mf)
    const front = await moving.page.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app ?? null)
    check('…and none while Own’s window is behind another: it waits, and goes on when Own is in front again', front !== 'store' && b0.drifting && Math.abs(b1.left - b0.left) < 1, JSON.stringify({ front, b0, b1 }))
    await moving.page.locator('.dock [data-dock-app="store"]').click()
    await moving.page.waitForTimeout(2500)
    const b2 = await ofWall(mf)
    check('…brought to the front again, it drifts on from where it was', b2.left - b1.left >= 8, JSON.stringify({ b1, b2 }))
    await moving.ctx.close()
  }

  // ==== The .VIP Private Collection (Dom, 1 Dec, late: "Inside 'Own' add: .VIP (dot) Private Collection (Request)
  // <- Instead of price/available now/own. For one product so that we can see how it looks. They will need to add
  // their email to do this"): one piece (store/shared/collection.ts), not sold
  {
    const KEPT = A.kept('collection', 'PRIVATE_COLLECTION')
    /** Own, opened on the piece in the collection, for whoever `before` makes the desk know (nobody, by default). */
    // (`given`: an address given to .VIP's Email or Code first, in the same page, which opens Own (Dom, 8 Dec): it is kept in memory for the page's life
    // and nowhere else, os/forwhom.ts. It was put in the tab's storage here until Dom's note of 2 Dec, "Hard refresh
    // should clear who I'm viewing as")
    const keptPage = async (before, given) => {
      const kt = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, goto: false }))
      if (before) await kt.ctx.addInitScript(before)
      const posted = []
      kt.page.on('request', (r) => r.method() === 'POST' && posted.push(r.url()))
      if (given) {
        await kt.page.goto(BASE + '?still&empty&open=vip', { waitUntil: 'load' })
        await kt.page.locator(`${WIN('myvip')} .mv-eoc`).click()
        await kt.page.locator(`${WIN('myvip')} .mv-eoc__sheet input`).fill(given)
        await kt.page.keyboard.press('Enter')
        await kt.page.waitForSelector(`${WIN('store')}[data-open]`, { timeout: 20000 })
        await openApp(kt.page, 'store')
      } else await kt.page.goto(BASE + '?still&empty&open=artstore', { waitUntil: 'load' })
      const kf = frameOf(kt.page, 'store')
      await kf.locator('.ui-prod').first().waitFor({ timeout: 30000 })
      await kf.locator(`.ui-prod[aria-label="${KEPT.piece}"]`).click()
      await kf.locator('.ui-name h1').waitFor({ timeout: 20000 })
      await kt.page.waitForTimeout(600)
      return { kt, kp: kt.page, kf, posted }
    }
    const keptNow = (kf) =>
      kf.locator('.ui-col').evaluate((col) => {
        const row = col.querySelector('.ui-own')
        const b = row?.querySelector('.ui-btn')
        const field = col.querySelector('.ui-ask input')
        return {
          name: col.querySelector('.ui-name h1')?.textContent ?? null, says: row?.querySelector('.ui-own__says')?.innerText.replace(/\s+/g, ' ').trim() ?? null, firm: row?.querySelector('.ui-own__says b')?.textContent ?? null,
          button: b ? `${b.textContent.trim()}${b.disabled ? ' (cannot be pressed)' : ''}` : null, plain: !!b?.classList.contains('plain'), tall: b ? Math.round(b.getBoundingClientRect().height) : null,
          size: b ? (() => { const r = document.createRange(); r.selectNodeContents(b); const set = getComputedStyle(b); return { tall: Math.round(b.getBoundingClientRect().height), wide: Math.round(b.getBoundingClientRect().width), word: r.getBoundingClientRect().width, pad: [set.paddingLeft, set.paddingRight].join(' '), type: set.fontSize } })() : null,
          slider: col.querySelectorAll('.ui-slide').length, priced: /\$\d/.test(col.innerText), own: [...col.querySelectorAll('.ui-btn')].some((x) => x.textContent.trim() === 'Own'),
          // (the field is in the row itself, where its words and button were; what is wrong, and that the demo sent nothing, in the row's line of notes)
          field: field ? { label: field.getAttribute('aria-label'), shown: field.getAttribute('placeholder'), type: field.type, focused: document.activeElement === field, invalid: field.getAttribute('aria-invalid'), go: field.parentElement.querySelector('.ui-ask__go')?.disabled ?? null, inRow: !!field.closest('.ui-own'), tall: Math.round(field.getBoundingClientRect().height) } : null,
          told: row?.querySelector('.ui-ask__note [role=alert]')?.textContent.trim() || '',
          note: row?.querySelector('.ui-ask__note')?.innerText.replace(/\s+/g, ' ').trim() ?? '',
          thanks: row?.querySelector('.ui-own__thanks')?.textContent.trim() ?? '',
          under: col.querySelectorAll('.ui-ask__done, .ui-ask__said').length,
          // (where the panel, the name and the row stand)
          place: [col, col.querySelector('.ui-name'), row].map((el) => { if (!el) return '-'; const r = el.getBoundingClientRect(); return `${Math.round(r.top * 2) / 2}+${Math.round(r.height * 2) / 2}` }).join(' ') + ` scrolls:${col.scrollHeight > col.clientHeight}`,
          pictures: document.querySelectorAll('.ui-media .ui-media-pic').length,
        }
      })
    if (KEPT.piece) {
      // someone the desk does not know
      let { kt, kp, kf, posted } = await keptPage()
      const first = await keptNow(kf)
      check(`${KEPT.piece} is in the .VIP Private Collection: its page has its pictures and its name, no slider and nothing priced, and where the price, how it stands and Own would be, “.VIP Private Collection” (“.VIP” firm) and Request, the same plain button at the same size, Apple’s Buy button’s`, first.name === KEPT.piece && first.slider === 0 && !first.priced && !first.own && first.says === '.VIP Private Collection' && first.firm === '.VIP' && first.button === 'Request' && first.plain && A.applesBuy(first.size) && first.pictures >= 1, JSON.stringify(first))
      await kf.locator('.ui-own .ui-btn').click()
      await kp.waitForTimeout(400)
      const asked = await keptNow(kf)
      check('to someone the desk does not know, Request asks for an email in the row itself, where its words and its button were: one field at the button’s height, 36, named “Email” and saying so until it is typed in, the keyboard in it, a round arrow that cannot be pressed until something is typed; it is not Log In', !!asked.field && asked.field.inRow && asked.field.tall === 36 && asked.field.label === 'Email' && asked.field.shown === 'Email' && asked.field.type === 'email' && asked.field.focused && asked.field.go === true && asked.says === null && asked.button === null && (await kp.locator('.account').count()) === 0, JSON.stringify(asked))
      await kp.keyboard.type('not an address')
      await kp.keyboard.press('Enter')
      await kp.waitForTimeout(400)
      const wrong = await keptNow(kf)
      check('what is not an address is said to be so, in the row’s line of notes, and nothing is sent', wrong.told === 'That isn’t an email address.' && wrong.field?.invalid === 'true' && wrong.thanks === '', JSON.stringify(wrong))
      await kf.locator('.ui-ask input').fill('casey@example.test')
      await kp.keyboard.press('Enter')
      await kf.locator('.ui-own__thanks').waitFor({ timeout: 10000 })
      await kp.waitForTimeout(300)
      const done = await keptNow(kf)
      // (Dom, 3 Dec: "Requested. We'll write to you about it. → Thanks. We'll be in touch!")
      check('an address, and Return: where the row’s words were it says “Thanks. We’ll be in touch!”, and in the demo, in its line of notes, that nothing was sent; the button rests as Requested; nothing was posted anywhere', done.says === 'Thanks. We’ll be in touch!' && done.thanks === 'Thanks. We’ll be in touch!' && done.note === 'Demo: nothing was sent.' && done.button === 'Requested (cannot be pressed)' && !done.field && posted.filter((u) => /\/api\/message/.test(u)).length === 0, JSON.stringify({ done, posted }))
      // (Dom, 3 Dec: "The right sided panel shouldn't move up/down based on selections")
      check('nothing in the panel moved for any of it: the panel, the piece’s name and the row stand where they stood before Request was pressed, while the address is typed, when it is not one and once it is asked; nothing is put under the row, and the panel never scrolls', new Set([first, asked, wrong, done].map((x) => x.place)).size === 1 && /scrolls:false$/.test(first.place) && [first, asked, wrong, done].every((x) => x.under === 0), JSON.stringify([first, asked, wrong, done].map((x) => x.place)))
      await goBack(kp, 'store')
      await kf.locator(`.ui-prod[aria-label="${KEPT.piece}"]`).click()
      await kf.locator('.ui-name h1').waitFor({ timeout: 20000 })
      await kp.waitForTimeout(500)
      const again = await keptNow(kf)
      check('come back to it in the same visit, its button still rests as Requested, and the thanks are not said again: the row says the collection’s name', again.button === 'Requested (cannot be pressed)' && again.thanks === '' && again.says === '.VIP Private Collection' && again.note === '', JSON.stringify(again))
      check('nothing went wrong on the way (a request from someone the desk did not know)', A.wrong(kt).length === 0, A.wrong(kt).join(' | '))
      await kt.ctx.close()
      // someone who gave My VIP their address this visit (os/forwhom.ts): asked nothing more
      ;({ kt, kp, kf, posted } = await keptPage(null, 'riley@example.test'))
      await kf.locator('.ui-own .ui-btn').click()
      await kp.waitForTimeout(400)
      const known = await keptNow(kf)
      check('to someone who gave .VIP their address this visit, Request asks nothing more: the button is “Request as riley@example.test”, to confirm, and there is no field', known.button === 'Request as riley@example.test' && !known.field, JSON.stringify(known))
      await kf.locator('.ui-own .ui-btn').click()
      await kf.locator('.ui-own__thanks').waitFor({ timeout: 10000 })
      const sure = await keptNow(kf)
      check('…and confirmed, it is requested, as before', sure.thanks === 'Thanks. We’ll be in touch!' && sure.note === 'Demo: nothing was sent.' && sure.button === 'Requested (cannot be pressed)' && posted.filter((u) => /\/api\/message/.test(u)).length === 0, JSON.stringify(sure))
      check('nothing went wrong on the way (a request from someone known)', A.wrong(kt).length === 0, A.wrong(kt).join(' | '))
      await kt.ctx.close()
    }
  }
  // ==== end of the .VIP Private Collection

  // ==== The new pieces (Dom, 1 Dec, late: "Here are the new images to upload to the ArtStore as Products. Use very
  // basic names for now and no descriptions"): each its artwork alone, sold as the six are (the lead's reading:
  // Acrylic $150, Museum $340), with no size said, since none has been given
  {
    const NEW = Object.values(A.kept('new-art', 'NEW_ART'))
    const KEPT = A.kept('collection', 'PRIVATE_COLLECTION').piece
    const slugOf = (name) => `art-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`
    const nt = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' }))
    const np = nt.page
    await np.waitForTimeout(1600)
    await openApp(np, 'store')
    const nf = frameOf(np, 'store')
    await nf.locator('.ui-prod').first().waitFor({ timeout: 20000 })
    const seen = []
    for (const name of NEW) {
      if (name === KEPT) continue
      await nf.locator(`.ui-prod[aria-label="${name}"]`).click()
      await nf.locator('.ui-slide').waitFor({ timeout: 20000 })
      await np.waitForTimeout(300)
      const first = await pieceNow(nf)
      await A.slideTo(nf, 'Acrylic')
      await np.waitForTimeout(300)
      const acrylic = await pieceNow(nf)
      await A.slideTo(nf, 'Museum')
      await np.waitForTimeout(300)
      const museum = await pieceNow(nf)
      seen.push({ name, title: first.name, under: first.under.join(' / '), stops: first.words.map((w) => w.says).join(' | '), acrylic: `${acrylic.price?.says} ${acrylic.row?.says} ${acrylic.row?.button}`, museum: `${museum.price?.says} ${museum.row?.says} ${museum.row?.button}`, layers: first.layers.map((l) => l.src), alt: first.layers[0].alt, fits: (await inFrame(np, 'store')).over <= 0 })
      await goBack(np, 'store')
      await nf.locator('.ui-prod').first().waitFor({ timeout: 20000 })
    }
    check(`the ${NEW.length} new pieces follow the six, each under its plain name; every one that is sold opens on its name and nothing under it (no line, and no size: none has been given), with the slider, VIP | Acrylic | Museum`, NEW.length === 29 && seen.length === NEW.filter((n) => n !== KEPT).length && seen.every((v) => v.title === v.name && v.under === '' && v.stops === 'VIP | Acrylic | Museum' && v.fits), JSON.stringify(seen.map((v) => [v.name, v.title, v.under, v.stops])))
    check('each is sold as the six are: Acrylic at $150, available now, and Museum at $340, shipping in 2–3 weeks, each with Own', seen.every((v) => v.acrylic === '$150 $150 · Available now Own' && v.museum === '$340 $340 · Ships in 2–3 weeks Own'), JSON.stringify(seen.map((v) => [v.name, v.acrylic, v.museum])))
    check('each is its artwork at VIP and at Museum (its first file, named for it, said to be the artwork: none has been photographed framed), and at Acrylic the photograph of it on acrylic, its second file (Dom’s, 8 Dec)', seen.every((v) => v.layers.length === 3 && v.layers[0] === `${slugOf(v.name)}-1` && v.layers[1] === `${slugOf(v.name)}-2` && v.layers[2] === `${slugOf(v.name)}-1` && v.alt === `${v.name}: the artwork`), JSON.stringify(seen.map((v) => [v.name, v.layers])))
    check('nothing went wrong on the way (the new pieces)', A.wrong(nt).length === 0, A.wrong(nt).join(' | '))
    await nt.ctx.close()
  }
  // ==== end of the new pieces

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
