// axe over fixer T's screens on both layouts: node terminal-vip-axe.cjs [base]
// The terminal; where VIP is (a link in the phone's Dock; the Drops conversation, a group chat; on the desktop the
// stores' windows, Own, Read and My VIP (Own and Read were ArtStore and Books until 30 Nov), their bars and
// the store's own pages in their frames, to a visitor and to a member, and the ways to them); Log In, which is
// dark glass now; the two windows laid out with the classes VIP's old window had, Wallpapers and Updates, with
// Preview, where a document opens; Mail; the desk's other apps (Song, YouTube, Photo Booth with its Zoom wall,
// Write, Photographs, a message to Shrug); the Bench folder in the desk's corner and what opens from it
// (QuickTime Player, Investor Portal; Weather and Updates are come to by their addresses); and Workspace, in
// every one of its colors, with its photographs, BTS, Notable Owners and the chair's page.
const A = require('./lib.cjs')
const path = require('path')
const AXE = (() => {
  // axe-core where it is installed (npm install --no-save axe-core), or beside these checks
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', 'axe', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()
const BASE = process.argv[2] || 'http://127.0.0.1:5173/'
let bad = 0
const run = async (page, name, scope) => {
  await page.addScriptTag({ path: AXE }).catch(() => {})
  const res = await page.evaluate(async (scope) => {
    const r = await window.axe.run(document.querySelector(scope), { resultTypes: ['violations'] })
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ').slice(0, 90) + ' :: ' + (n.any[0]?.message || n.none[0]?.message || '').slice(0, 110)) }))
  }, scope)
  // Known and accepted on the phone: iOS blue text contrast
  const real = res.filter((v) => !(v.id === 'color-contrast' && v.nodes.every((n) => /0a84ff|#007aff|0, 122, 255|10, 132, 255/i.test(n))))
  if (real.length) bad += real.length
  console.log((real.length ? 'FAIL ' : 'ok   ') + name + (res.length ? '  ' + JSON.stringify(real.length ? real : res.map((v) => v.id)) : ''))
}
/** The same over a page held in a frame (the store's, in its window): axe is put into the frame itself. */
const runIn = async (frame, name) => {
  await frame.addScriptTag({ path: AXE }).catch(() => {})
  const res = await frame.evaluate(async () => {
    const r = await window.axe.run(document, { resultTypes: ['violations'] })
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ').slice(0, 90) + ' :: ' + (n.any[0]?.message || n.none[0]?.message || '').slice(0, 110)) }))
  })
  if (res.length) bad += res.length
  console.log((res.length ? 'FAIL ' : 'ok   ') + name + (res.length ? '  ' + JSON.stringify(res) : ''))
}
const arrived = (p) => p.waitForFunction(() => !document.getElementById('boot') && !!document.querySelector('.os[data-booted]'), null, { timeout: 30000 })
;(async () => {
  const browser = await A.launch()
  // ---- phone
  let t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still&open=case-studies', reducedMotion: true })
  let p = t.page
  await arrived(p); await p.waitForTimeout(1200)
  const front = '.sb-slot[data-front]'
  await run(p, 'phone terminal, question waiting', front)
  await p.locator(front + ' .term-ios-key', { hasText: /^y$/ }).tap(); await p.waitForTimeout(500)
  await run(p, 'phone terminal, after y', front)
  await p.locator(front + ' .term-ios-key', { hasText: 'help' }).tap(); await p.waitForTimeout(300)
  await run(p, 'phone terminal, after help', front)
  await p.locator(front + ' .term__input').fill('open vip'); await p.locator(front + ' .term__input').press('Enter'); await p.waitForTimeout(500)
  await run(p, 'phone terminal, the link to VIP handed over', front)
  await A.at(p, 'messages', ['c:drops']); await run(p, 'phone, the Drops conversation', front)
  await A.at(p, null, []); await run(p, 'phone Home Screen, VIP in its Dock', '.sb-home')
  await t.ctx.close()
  // ---- desktop
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&open=case-studies', reducedMotion: true })
  p = t.page
  await arrived(p); await p.waitForTimeout(1500)
  await run(p, 'desktop Dock, the stores in it', '.dock')
  await p.locator('.wf[data-app="terminal"] .term__input').click()
  // (`open vip` is last: it opens My VIP's window, which takes the keyboard with it)
  for (const text of ['y', 'help', 'nonsense', 'n', 'open vip']) { await p.keyboard.type(text); await p.keyboard.press('Enter') }
  await p.waitForTimeout(300)
  await run(p, 'desktop terminal, used', '.wf[data-app="terminal"]')
  const F = (app) => p.frameLocator(`.wf[data-app="${app}"] iframe.storewin__frame`)
  /** The page a store's window holds in its frame. */
  const inside = async (app) => (await (await p.$(`.wf[data-app="${app}"] iframe.storewin__frame`)).contentFrame())
  // My VIP, opened by the terminal, to a visitor: its bar, the doors, and the store's door in its frame
  await F('myvip').locator('.ui-door').waitFor({ timeout: 20000 }); await p.waitForTimeout(400)
  await run(p, 'desktop My VIP, the window, its bar and the doors to the stores', '.wf[data-app="myvip"]')
  await runIn(await inside('myvip'), 'desktop My VIP, for a visitor, in its frame')
  // Own, to a visitor: the six pieces, and one of them
  await p.click('[data-dock-app="store"]')
  await F('store').locator('.ui-prod').first().waitFor({ timeout: 20000 }); await p.waitForTimeout(400)
  await run(p, 'desktop Own, the window and its bar', '.wf[data-app="store"]')
  await runIn(await inside('store'), 'desktop Own, the six pieces in its frame')
  await F('store').locator('.ui-prod').first().click(); await F('store').locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 }); await p.waitForTimeout(400)
  await runIn(await inside('store'), 'desktop Own, a piece')
  await F('store').locator('.ui-col .ui-btn').first().click(); await F('store').locator('input.ui-in[type=email]').waitFor({ timeout: 20000 }); await p.waitForTimeout(400)
  await runIn(await inside('store'), 'desktop Own, a visitor\'s checkout')
  // Read, to a visitor: the shelf, the Library (where a document that costs points asks before it opens: Dom, 30 Nov), and a book's own page
  await p.click('[data-dock-app="books"]')
  await p.waitForSelector('.wf[data-app="books"][data-open] .bk-open', { timeout: 20000 }); await p.waitForTimeout(400)
  await run(p, 'desktop Read, the shelf', '.wf[data-app="books"]')
  await p.locator('.wf[data-app="books"] .bk-side button', { hasText: 'Library' }).click(); await p.waitForTimeout(300)
  await run(p, 'desktop Read, the Library for a visitor', '.wf[data-app="books"]')
  await p.locator('.wf[data-app="books"] .bk-open[data-reading="locked"]').first().click(); await p.waitForSelector('.wf[data-app="books"] .bk-ask', { timeout: 8000 }); await p.waitForTimeout(300)
  await run(p, 'desktop Read, a document that costs points asked for by a visitor', '.wf[data-app="books"]')
  await p.locator('.wf[data-app="books"] .bk-ask__no').click(); await p.waitForTimeout(300)
  await p.locator('.wf[data-app="books"] .bk-side button', { hasText: 'Book Store' }).click(); await p.waitForTimeout(300)
  await p.locator('.wf[data-app="books"] .bk-open').nth(1).click(); await F('books').locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 }); await p.waitForTimeout(400)
  await run(p, 'desktop Read, the window with a book open', '.wf[data-app="books"]')
  await runIn(await inside('books'), 'desktop Read, a book to pre-order, in its frame')
  await p.click('[data-menu-title="go"]'); await p.waitForTimeout(300)
  await run(p, 'desktop Go menu, the stores in it', '[data-menu="go"]')
  await p.keyboard.press('Escape'); await p.waitForTimeout(200)
  // Log In: each of its steps, on dark glass; then, logged in, the account's rows
  await p.locator('.menubar__login').click(); await p.waitForTimeout(400)
  await run(p, 'desktop Log In, the email', '.account')
  await p.locator('.account input[type=email]').fill('riley@example.test'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await run(p, 'desktop Log In, the phone number', '.account')
  await p.keyboard.type('4155550134'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await run(p, 'desktop Log In, the six digits', '.account')
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await run(p, 'desktop Log In, a name and a picture', '.account')
  await p.locator('.account input[type=text]').fill('Riley Chen'); await p.locator('.account__go').click(); await p.waitForTimeout(1800)
  await p.locator('.menubar__login').click(); await p.waitForTimeout(400)
  await run(p, 'desktop, the account\'s sheet', '.account')
  await run(p, 'desktop menu bar, logged in', '.menubar')
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  // A member: a book's page with their points on it, and Own's bar with their balance
  await runIn(await inside('books'), 'desktop Read, a book, for a member')
  await run(p, 'desktop Read, the bar with a balance', '.wf[data-app="books"]')
  await p.click('[data-dock-app="store"]'); await p.waitForTimeout(500)
  await run(p, 'desktop Own, the bar with a balance', '.wf[data-app="store"]')
  await p.locator('.wf[data-app="store"] .storebar__name').click(); await F('store').locator('.ui-prod').first().waitFor({ timeout: 20000 })
  await F('store').locator('.ui-prod').nth(2).click(); await F('store').locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 }); await p.waitForTimeout(500)
  await runIn(await inside('store'), 'desktop Own, a piece, for a member, with points to use')
  await F('store').locator('.ui-col .ui-btn').first().click(); await F('store').locator('.ui-btn', { hasText: 'Pay with card' }).waitFor({ timeout: 20000 }); await p.waitForTimeout(400)
  await runIn(await inside('store'), 'desktop Own, a member\'s checkout')
  // My VIP, to a member: home (there is no pack to open), then the card's own page from the card on it, and home again
  await p.click('[data-dock-app="myvip"]'); await F('myvip').locator('.mc').first().waitFor({ timeout: 20000 }); await p.waitForTimeout(600)
  await runIn(await inside('myvip'), 'desktop My VIP, a member\'s home')
  await run(p, 'desktop My VIP, the window with the doors, for a member', '.wf[data-app="myvip"]')
  await F('myvip').locator('a.mc-link').click(); await F('myvip').locator('#stage[data-view="card"]').waitFor({ timeout: 20000 }); await p.waitForTimeout(1500)
  await runIn(await inside('myvip'), 'desktop My VIP, the card')
  await run(p, 'desktop My VIP, the window while the card is up', '.wf[data-app="myvip"]')
  await F('myvip').locator('a.go').click(); await F('myvip').locator('.mc').first().waitFor({ timeout: 20000 }); await p.waitForTimeout(600)
  await p.click('[data-dock-app="messages"]'); await p.waitForTimeout(500)
  await p.locator('.wf[data-app="messages"] [data-conversation="drops"]').click(); await p.waitForTimeout(500)
  await run(p, 'desktop, the Drops conversation', '.wf[data-app="messages"]')
  await t.ctx.close()
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=about', reducedMotion: true })
  p = t.page
  await arrived(p); await p.waitForTimeout(1500)
  await run(p, 'desktop About Shrug, its Drops row', '.wf[data-app="about"]')
  await t.ctx.close()
  // Mail: its inbox, a conversation, the command palette, the sheet of its keys, and Inbox Zero. (None of it
  // locked, `mail=open`, so that the first row opens: the locked rows are looked at further down)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=mail&mail=open', reducedMotion: true })
  p = t.page
  await arrived(p); await p.waitForSelector('.wf[data-app="mail"] .ml-row', { timeout: 15000 }); await p.waitForTimeout(800)
  await run(p, 'desktop Mail, the inbox', '.wf[data-app="mail"]')
  await p.locator('.wf[data-app="mail"] .ml').focus()
  await p.keyboard.press('Enter'); await p.waitForTimeout(400)
  await run(p, 'desktop Mail, a conversation', '.wf[data-app="mail"]')
  await p.keyboard.press('Control+k'); await p.waitForTimeout(400)
  await run(p, 'desktop Mail, the command palette', '.wf[data-app="mail"]')
  await p.keyboard.press('Escape'); await p.keyboard.press('?'); await p.waitForTimeout(400)
  await run(p, 'desktop Mail, the sheet of its keys', '.wf[data-app="mail"]')
  await p.keyboard.press('Escape'); await p.keyboard.press('Control+Shift+E'); await p.waitForTimeout(500)
  await run(p, 'desktop Mail, Inbox Zero', '.wf[data-app="mail"]')
  // a new message to Shrug, written here: empty, and with what is missing said
  await p.keyboard.press('z'); await p.waitForTimeout(300)
  await p.keyboard.press('c'); await p.waitForSelector('.wf[data-app="mail"] .ml-compose', { timeout: 8000 }); await p.waitForTimeout(400)
  await run(p, 'desktop Mail, a new message to Shrug', '.wf[data-app="mail"]')
  await p.locator('.wf[data-app="mail"] .ml-compose .ml-send').click({ force: true }); await p.waitForTimeout(300)
  await run(p, 'desktop Mail, a new message with its address still to add', '.wf[data-app="mail"]')
  await t.ctx.close()
  // The windows laid out with VIP's classes
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=wallpapers,updates', reducedMotion: true })
  p = t.page
  await arrived(p); await p.waitForTimeout(1500)
  await run(p, 'desktop Updates, locked', '.wf[data-app="updates"]')
  await p.locator('.menubar__login').click(); await p.locator('.account input[type=email]').fill('lp@example.test'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(2000); await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  await run(p, 'desktop Updates, its documents', '.wf[data-app="updates"]')
  // A document, opened: Preview, with a private document's pages; the same in full screen; and one that is not theirs
  await p.locator('.wf[data-app="updates"] .upd-row[data-doc="update-2"] button').click()
  await p.waitForSelector('.wf[data-app="preview"] .pv-canvas[data-drawn]', { timeout: 30000 }); await p.waitForTimeout(500)
  await run(p, 'desktop Updates, a row picked', '.wf[data-app="updates"]')
  await run(p, 'desktop Preview, a private document', '.wf[data-app="preview"]')
  await p.locator('.wf[data-app="preview"] .pvbar button[aria-label="Full Screen"]').click(); await p.waitForTimeout(600)
  await run(p, 'desktop Preview, full screen', '.pv-full')
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  // (the row is behind Preview's window by now: it is opened as two clicks on it would open it)
  await p.evaluate(() => document.querySelector('.wf[data-app="updates"] .upd-row[data-doc="update-3"]').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))); await p.waitForTimeout(700)
  await run(p, 'desktop Preview, a document that is not theirs', '.wf[data-app="preview"]')
  await p.evaluate(() => document.querySelector('[data-desk="one-pager"]').click()); await p.waitForSelector('.wf[data-app="preview"] .pv-pages .op', { timeout: 15000 }); await p.waitForTimeout(500)
  await run(p, 'desktop Preview, the one-pager', '.wf[data-app="preview"]')
  await run(p, 'desktop Dock, Preview in it after the rule', '.dock')
  await p.locator('.wf[data-app="preview"] button[aria-label^="Close"]').click(); await p.waitForTimeout(500)
  // (Wallpapers is brought to the front by its folder on the desk: where its bar is depends on what else is open, and may be under another window)
  await p.evaluate(() => document.querySelector('[data-desk="wallpapers"]').click()); await p.waitForTimeout(600)
  await run(p, 'desktop Wallpapers', '.wf[data-app="wallpapers"]')
  await p.locator('.wf[data-app="wallpapers"] .walls-tile').first().click(); await p.waitForTimeout(700)
  await run(p, 'desktop Wallpapers, one open large', '.wf[data-app="wallpapers"]')
  await t.ctx.close()
  // The desk's other apps (design/v1): Song, YouTube, Photographs, a message to Shrug, Photo Booth; and Write,
  // of 30 Nov. QuickTime Player is opened from the Bench, the folder in the desk's corner, where it is kept now
  // with Updates, Weather and Investor Portal (Dom, 30 Nov)
  const W = (app) => `.wf[data-app="${app}"]`
  const fresh = async (query) => {
    t = await A.open(browser, { device: 'desktop', base: BASE, query: `still&empty${query}`, reducedMotion: true })
    p = t.page
    await arrived(p); await p.waitForTimeout(1500)
  }
  const fromDesk = async (id, app = id) => {
    await p.locator(`[data-desk="${id}"]`).dblclick()
    await p.waitForSelector(`${W(app)}[data-open]`, { timeout: 15000 }); await p.waitForTimeout(700)
  }
  /** One of the four in the Bench, opened from the folder's window: a double-click on the folder, then a click on its icon there. */
  const fromBench = async (id) => {
    await A.fromBench(p, id)
    await p.waitForSelector(`${W(id)}[data-open]`, { timeout: 15000 }); await p.waitForTimeout(700)
  }
  await fresh('')
  await run(p, 'desktop, the desk\'s icons', '.desk')
  await run(p, 'desktop, the Bench folder in the desk\'s corner', '.desk-free')
  await fromBench('quicktime')
  await run(p, 'desktop QuickTime Player, on its poster', W('quicktime'))
  await p.locator('.qt-big').click(); await p.waitForTimeout(1200)
  await run(p, 'desktop QuickTime Player, playing', W('quicktime'))
  await run(p, 'desktop Dock, QuickTime Player in it after the rule', '.dock')
  await p.locator(`${W('quicktime')} button[aria-label^="Close"]`).click(); await p.waitForTimeout(400)
  // (the folder's own window, which is left in front: its four, and how many it says there are)
  await run(p, 'desktop Bench, the folder with its four, Updates locked', W('bench'))
  await p.locator(`${W('bench')} button[aria-label^="Close"]`).click(); await p.waitForTimeout(400)
  await fromDesk('spotify')
  await run(p, 'desktop Song, Home', W('spotify'))
  await p.locator(`${W('spotify')} .sp-lib .sp-item`).first().click(); await p.waitForTimeout(400)
  await run(p, 'desktop Song, the podcasts', W('spotify'))
  await p.locator(`${W('spotify')} button.sp-row`).first().click(); await p.waitForTimeout(400)
  await run(p, 'desktop Song, an episode picked', W('spotify'))
  await p.locator(`${W('spotify')} .sp-lib .sp-item`).nth(1).click(); await p.waitForTimeout(400)
  await run(p, 'desktop Song, a playlist', W('spotify'))
  await p.locator(`${W('spotify')} .sp-search input`).fill('zzzz'); await p.waitForTimeout(300)
  await run(p, 'desktop Song, a search that finds nothing', W('spotify'))
  await p.locator(`${W('spotify')} button[aria-label^="Close"]`).click(); await p.waitForTimeout(400)
  await fromDesk('youtube')
  await run(p, 'desktop YouTube', W('youtube'))
  await p.locator(`${W('youtube')} .yt-item`).nth(2).click(); await p.waitForTimeout(400)
  await run(p, 'desktop YouTube, another video picked', W('youtube'))
  await p.locator(`${W('youtube')} .yt-search input`).fill('zzzz'); await p.waitForTimeout(300)
  await run(p, 'desktop YouTube, a search that finds nothing', W('youtube'))
  await p.locator(`${W('youtube')} button[aria-label^="Close"]`).click(); await p.waitForTimeout(400)
  // (Photo Booth has no door now: a visitor is asked for the camera straight away, as a member was. What needs
  // an account asks for one: the Zoom wall, at the bottom left, lets down Log In for a visitor. Dom, 30 Nov)
  // (A photo and a Zoom screenshot of the member who logs in below, each still waiting for Shrug to approve it, are
  // put in this browser's walls first, as the demo keeps them (src/os/wall.ts), so that what marks them as waiting
  // is looked over too: Dom, 1 Dec. They are pale, which is the hardest ground for the mark's white words)
  await p.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 320, height: 200 })
    const g = c.getContext('2d')
    g.fillStyle = '#dfe7f2'
    g.fillRect(0, 0, 320, 200)
    const theirs = { src: c.toDataURL('image/jpeg', 0.8), name: 'Riley Chen', picture: null, by: 'riley@example.test', at: new Date().toISOString(), state: 'waiting' }
    localStorage.setItem('shrug:wall-demo.v1', JSON.stringify([{ id: 'p-axe', ...theirs }]))
    localStorage.setItem('shrug:zoom-demo.v1', JSON.stringify([{ id: 'z-axe', ...theirs }]))
  })
  await fromDesk('photobooth')
  await run(p, 'desktop Photo Booth, asking a visitor for the camera', W('photobooth'))
  await p.locator(`${W('photobooth')} .pb-seg button[aria-label="The Zoom wall"]`).click(); await p.waitForSelector('.account input[type=email]', { timeout: 8000 }); await p.waitForTimeout(400)
  await run(p, 'desktop Log In, asked for by Photo Booth', '.account')
  await p.locator('.account input[type=email]').fill('riley@example.test'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('4155550134'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.locator('.account input[type=text]').fill('Riley Chen'); await p.locator('.account__go').click(); await p.waitForTimeout(1800)
  await p.waitForSelector(`${W('photobooth')} .pb-th.waiting .pb-th__wait`, { timeout: 8000 })
  await run(p, 'desktop Photo Booth, asking a member for the camera, a photo of theirs awaiting approval in the strip', W('photobooth'))
  await p.locator(`${W('photobooth')} .pb-th button`).first().click(); await p.waitForSelector(`${W('photobooth')} .pb[data-stage="large"] .pb-meta`, { timeout: 8000 }); await p.waitForTimeout(400)
  await run(p, 'desktop Photo Booth, their photo that is awaiting approval, open', W('photobooth'))
  await p.locator(`${W('photobooth')} .pb-shutter.back`).click(); await p.waitForTimeout(400)
  await p.locator(`${W('photobooth')} .pb-seg button[aria-label="The Zoom wall"]`).click(); await p.waitForSelector(`${W('photobooth')} .pb-zoom li[data-waiting] .pb-wait`, { timeout: 8000 }); await p.waitForTimeout(500)
  await run(p, 'desktop Photo Booth, the Zoom wall, a screenshot of theirs awaiting approval on it', W('photobooth'))
  await p.locator(`${W('photobooth')} .pb-shutter.back`).click(); await p.waitForSelector(`${W('photobooth')} .pb-msg .pb-btn`, { timeout: 8000 }); await p.waitForTimeout(300)
  await p.locator(`${W('photobooth')} .pb-msg .pb-btn`).click(); await p.waitForTimeout(1500)
  await run(p, 'desktop Photo Booth, after the camera is asked for', W('photobooth'))
  await p.locator(`${W('photobooth')} button[aria-label^="Close"]`).click(); await p.waitForTimeout(400)
  // Write, the notebook of pages that came to the desk on 30 Nov, as it opens from there. (ModRetro's shelf and
  // Hall of Fame, which came with it, are looked over by their own checks: modretro.cjs, halloffame.cjs)
  // The page that is open first is Shrug's own, read from Notion: its lines, its lists and its links (Dom, 1 Dec).
  // Then a template with what Shrug's page has none of (a heading, a box ticked and its words struck through),
  // and the list when a search finds nothing
  await fromDesk('write')
  await p.waitForSelector(`${W('write')} .pg-side .pg-row`, { timeout: 15000 }); await p.waitForTimeout(500)
  await run(p, 'desktop Write, Shrug’s own page open beside its list', W('write'))
  await p.locator(`${W('write')} .pg-row`, { hasText: '[Checklist]' }).click(); await p.waitForTimeout(400)
  await run(p, 'desktop Write, a checklist with a box ticked', W('write'))
  await p.locator(`${W('write')} .pg-search input`).fill('zebra'); await p.waitForTimeout(400)
  await run(p, 'desktop Write, a search that finds no page', W('write'))
  await p.locator(`${W('write')} button[aria-label^="Close"]`).click(); await p.waitForTimeout(400)
  await fromDesk('wallpapers')
  await run(p, 'desktop Wallpapers, with its sections of pictures', W('wallpapers'))
  await p.locator(`${W('wallpapers')} .walls-photo`).first().click(); await p.waitForTimeout(700)
  await run(p, 'desktop Wallpapers, a picture of a section open large', W('wallpapers'))
  await t.ctx.close()
  // Write again with the desk dark: Notion's own dark is another set of greys on other grounds. (The desk's
  // appearance is kept in the browser: it is set there, and the window opened again)
  await fresh('')
  await p.evaluate(() => localStorage.setItem('shrug:appearance.v1', 'dark'))
  await p.goto(`${BASE}?still&empty&open=write`, { waitUntil: 'load' })
  await arrived(p); await p.waitForSelector(`${W('write')}[data-open] .pg-side .pg-row`, { timeout: 15000 }); await p.waitForTimeout(700)
  await run(p, 'desktop Write, dark: Shrug’s own page open beside its list', W('write'))
  await p.locator(`${W('write')} .pg-row`, { hasText: '[Checklist]' }).click(); await p.waitForTimeout(400)
  await p.locator(`${W('write')} .pg-search input`).fill('zebra'); await p.waitForTimeout(400)
  await run(p, 'desktop Write, dark: a checklist with a box ticked, and a search that finds no page', W('write'))
  await t.ctx.close()
  await fresh('&open=messages')
  await p.waitForSelector(`${W('messages')}[data-open] .im-pencil`, { timeout: 15000 })
  await p.locator('.im-pencil').click(); await p.waitForTimeout(400)
  await run(p, 'desktop Messages, a message to Shrug: its subjects', W('messages'))
  await p.locator(`${W('messages')} .im-opt`).nth(2).click(); await p.waitForTimeout(400)
  await run(p, 'desktop Messages, a message to Shrug: a meeting asked for', W('messages'))
  await t.ctx.close()
  // Weather: the place it opens on, and another picked with the places put away
  await fresh('&open=weather')
  await p.waitForSelector(`${W('weather')}[data-open] .wt-col`, { timeout: 15000 }); await p.waitForTimeout(900)
  await run(p, 'desktop Weather, San Francisco', W('weather'))
  await p.locator(`${W('weather')} .wt-card`).nth(2).click(); await p.waitForTimeout(600)
  await p.locator(`${W('weather')} .wt-fold`).click(); await p.waitForTimeout(300)
  await run(p, 'desktop Weather, another place, with the places put away', W('weather'))
  await t.ctx.close()
  // Workspace: its slabs; the studio in every color, to a visitor; a photograph on the stage; the sixteen more
  // colors and one of them; BTS and a picture of it open large; Notable Owners; and, logged in, the price and the chair's own page
  await fresh('&open=workspace')
  await p.waitForSelector(`${W('workspace')}[data-open] .fl-slab`, { timeout: 15000 }); await p.waitForTimeout(600)
  await run(p, 'desktop Workspace, the slabs', W('workspace'))
  await run(p, 'desktop Dock, Workspace in it', '.dock')
  await p.locator(`${W('workspace')} .fl-slab`).first().click()
  await p.waitForSelector(`${W('workspace')} .fl.st`, { timeout: 8000 }); await p.waitForTimeout(2600)
  await run(p, 'desktop Workspace, the studio in Matte Leather', W('workspace'))
  await p.locator(`${W('workspace')} .st-shot`).nth(1).click(); await p.waitForTimeout(700)
  await run(p, 'desktop Workspace, a photograph of the chair on the stage', W('workspace'))
  for (const name of ['Scuderia Red', 'Solar Orange', 'Alexandrite', 'Illusion Blue', 'Supersonic', 'Pearl Lavender', 'Mantis Green']) {
    await p.locator(`${W('workspace')} .fl-dot[aria-label="${name}"]`).click(); await p.waitForTimeout(700)
    await run(p, `desktop Workspace, the studio in ${name}`, W('workspace'))
  }
  await p.locator(`${W('workspace')} .fl-dot.more`).click(); await p.waitForSelector(`${W('workspace')} .mc-sheet`, { timeout: 8000 }); await p.waitForTimeout(500)
  await run(p, 'desktop Workspace, the sixteen more colors, four by four', W('workspace'))
  await p.locator(`${W('workspace')} .mc-swatch`, { hasText: 'Neutron Star' }).click(); await p.waitForTimeout(900)
  await run(p, 'desktop Workspace, the studio in one of the sixteen (Neutron Star)', W('workspace'))
  await p.locator(`${W('workspace')} .wxbar .pill`, { hasText: 'BTS' }).click(); await p.waitForTimeout(900)
  await run(p, 'desktop Workspace, BTS', W('workspace'))
  await p.locator(`${W('workspace')} .bts-tile button`).first().click(); await p.waitForTimeout(500)
  await run(p, 'desktop Workspace, a picture from BTS open large', W('workspace'))
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  if (await p.locator(`${W('workspace')} .wxbar .pill`, { hasText: 'Notable Owners' }).count()) {
    await p.locator(`${W('workspace')} .wxbar .pill`, { hasText: 'Notable Owners' }).click(); await p.waitForTimeout(500)
    await run(p, 'desktop Workspace, Notable Owners', W('workspace'))
  }
  await p.locator(`${W('workspace')} .wxbar__back`).click(); await p.waitForTimeout(500)
  await p.locator(`${W('workspace')} .fl-dot[aria-label="Matte Leather"]`).click(); await p.waitForTimeout(700)
  await p.locator(`${W('workspace')} .fl-btn`).click(); await p.waitForTimeout(500)
  await run(p, 'desktop Log In, asked for by a chair\'s price', '.account')
  await p.locator('.account input[type=email]').fill('riley@example.test'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('4155550134'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.locator('.account input[type=text]').fill('Riley Chen'); await p.locator('.account__go').click(); await p.waitForTimeout(1900)
  await run(p, 'desktop Workspace, Matte Leather with its price', W('workspace'))
  await p.locator(`${W('workspace')} .fl-btn`).click()
  await p.frameLocator(`${W('workspace')} .wx-buy iframe`).locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 }); await p.waitForTimeout(700)
  await run(p, 'desktop Workspace, buying: the window and its bar', W('workspace'))
  await runIn(await (await p.$(`${W('workspace')} .wx-buy iframe`)).contentFrame(), 'desktop Workspace, the chair\'s own page in its frame')
  await t.ctx.close()
  t = await A.open(browser, { device: 'ipad-land', base: BASE, query: 'still&open=wallpapers,case-studies', reducedMotion: true })
  p = t.page
  await arrived(p); await p.waitForTimeout(1500)
  await run(p, 'desktop (touch) terminal with its keys', '.wf[data-app="terminal"]')
  await run(p, 'desktop (touch) Wallpapers', '.wf[data-app="wallpapers"]')
  await run(p, 'desktop (touch) Dock, VIP a link in it', '.dock')
  await t.ctx.close()
  // What Dom's notes of 27 Nov added: Accredited Investors Only (each kind of page it has), Investor Portal
  // (in the Bench since 30 Nov), the desk's line of icons (ten of them now), a locked exchange in Mail, and
  // Workspace's catalogue
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty', reducedMotion: true })
  p = t.page
  await arrived(p); await p.waitForTimeout(1500)
  const I = W('investors')
  // (it needs an account, Dom, 1 Dec: asked for by a visitor, Log In is let down for it, and it opens once they are in)
  await p.locator('[data-desk="investors"]').dblclick(); await p.waitForSelector('.account input[type=email]', { timeout: 8000 }); await p.waitForTimeout(400)
  await run(p, 'desktop Log In, asked for by Accredited Investors Only', '.account')
  await p.locator('.account input[type=email]').fill('pat@example.com'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('4155550193'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.keyboard.type('Pat Example'); await p.locator('.account__go').click()
  await p.waitForSelector(`${I}[data-open] .inv-page`, { timeout: 15000 }); await p.waitForTimeout(600)
  await run(p, 'desktop Accredited Investors Only, its first page', I)
  await p.locator(`${I} .inv-go`).click(); await p.waitForTimeout(500)
  // (its first question, answered No: that answer leads to the questions that end in its fields)
  await p.locator(`${I} .inv-choice`, { hasText: 'No' }).click(); await p.waitForTimeout(200)
  await run(p, 'desktop Accredited Investors Only, a question with one chosen', I)
  for (let n = 0; n < 4; n++) { await p.locator(`${I} .inv-go`).click(); await p.waitForTimeout(500); await p.locator(`${I} .inv-choice`).first().click() }
  await p.locator(`${I} .inv-go`).click(); await p.waitForTimeout(500)
  await run(p, 'desktop Accredited Investors Only, its fields', I)
  await p.locator(`${I} textarea`).fill('A note.'); await p.locator(`${I} .inv-go`).click(); await p.waitForSelector(`${I} .inv-page[data-kind="done"]`, { timeout: 8000 }); await p.waitForTimeout(200)
  await run(p, 'desktop Accredited Investors Only, its last page', I)
  // (which opens the Updates folder by itself after a moment, and puts the questions away)
  await p.waitForSelector(`${W('updates')}[data-open] .upd-row`, { timeout: 10000 }); await p.waitForTimeout(700)
  await run(p, 'desktop Updates, as the questions leave a member in it', W('updates'))
  await p.locator(`${W('updates')} button[aria-label^="Close"]`).click(); await p.waitForTimeout(400)
  await fromBench('portal')
  await run(p, 'desktop Investor Portal, empty', W('portal'))
  await p.locator(`${W('portal')} button[aria-label^="Close"]`).click(); await p.waitForTimeout(400)
  await p.locator(`${W('bench')} button[aria-label^="Close"]`).click(); await p.waitForTimeout(400)
  await run(p, 'desktop the line of ten icons', '.desk')
  await run(p, 'desktop the Bench by itself in the corner', '.desk-free')
  await t.ctx.close()
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=mail', reducedMotion: true })
  p = t.page
  await arrived(p); await p.waitForSelector(`${W('mail')}[data-open] .ml-row`, { timeout: 20000 }); await p.waitForTimeout(800)
  await run(p, 'desktop Mail, with its locked rows', W('mail'))
  await p.locator(`${W('mail')} .ml-row.locked`).first().click(); await p.waitForTimeout(800); await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  await run(p, 'desktop Mail, a locked exchange asked for', W('mail'))
  await t.ctx.close()
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=workspace', reducedMotion: true })
  p = t.page
  await arrived(p); await p.waitForSelector(`${W('workspace')}[data-open] .fl-slab`, { timeout: 20000 }); await p.waitForTimeout(800)
  await p.locator(`${W('workspace')} .wxbar .pill`, { hasText: 'Catalog' }).click(); await p.waitForTimeout(1500)
  await run(p, 'desktop Workspace, the catalogue', W('workspace'))
  await t.ctx.close()
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still&open=workspace', reducedMotion: true })
  p = t.page
  await p.waitForTimeout(3000)
  await p.locator('.sb-slot[data-front] .wsp-chip', { hasText: 'Catalog' }).tap(); await p.waitForTimeout(1500)
  await run(p, 'phone Workspace, the catalogue', '.sb-slot[data-front]')
  await t.ctx.close()
  await browser.close()
  console.log(bad ? `${bad} violations` : 'no violations')
  process.exit(bad ? 1 : 0)
})()
