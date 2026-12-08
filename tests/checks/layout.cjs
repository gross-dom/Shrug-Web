// The icons can be dragged (src/os/layout.ts): about the desk, from the desk into the Dock, along the Dock, and
// out of the Dock onto the desk. A file or a folder stays on the desk, and the Dock's first icon stays put, as
// the Finder's does on a Mac. A press that became a drag opens nothing. Where everything is is kept for whoever
// is logged in, in their browser; a visitor's desk is as it comes each time. One icon is never in the line: the
// Bench folder, which stood by itself in the desk's bottom right corner until it was dragged out of it (Dom, 30 Nov),
// and whose place Apps took on 1 Dec: it is dragged about the same way. And an icon stays where it is put, and no other
// icon on the desk moves for it (Dom, 8 Dec: "There's some funky behaviour when I move apps around where everything
// re-designs. Can we not have that behaviour and just let people move apps to wherever they want"): the first time
// anything is moved, every icon is given the place it is drawn at, and the line down the right is laid out afresh no more.
//   node layout.cjs http://127.0.0.1:4273/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1800)
  /** Where everything is: the Dock's apps in order, the line of icons down the right, and the icons that are out of
   * the line: those that have a place of their own, and Apps, which is in the desk's corner until it has one (`corner`). */
  const state = () =>
    p.evaluate(() => ({
      dock: [...document.querySelectorAll('.dock [data-dock-item]')].map((b) => b.dataset.dockApp).join(' '),
      line: [...document.querySelectorAll('.desk .desk__item')].map((b) => b.dataset.desk).join(' '),
      // (the three that stand up the left over Apps where they have no place of their own are `up`, from the top down)
      up: [...document.querySelectorAll('.desk-free [data-column] .desk__item')].map((b) => b.dataset.desk).join(' '),
      free: [...document.querySelectorAll('.desk-free .desk__cell:not([data-column]) .desk__item')].map((b) => { const r = b.getBoundingClientRect(); return { id: b.dataset.desk, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), corner: b.closest('.desk__cell').hasAttribute('data-corner') } }),
      open: [...document.querySelectorAll('.wf[data-open]')].map((w) => w.dataset.app).sort().join(' '),
    }))
  const center = async (sel) => { const r = await p.locator(sel).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }
  const dragTo = async (sel, x, y) => {
    // (Word of a reply comes down in the screen's top right corner, over the icons at the head of the desk's line,
    // and is gone in a few seconds: Dom, 1 Dec. An icon is not taken hold of through it: the drag waits until the
    // icon is what is there to be pressed. With the pointer on the icon, none comes down on it)
    await p.waitForFunction((sel) => { const el = document.querySelector(sel); const r = el?.getBoundingClientRect(); return !!r && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) }, sel, { timeout: 15000 })
    const c = await center(sel)
    await p.mouse.move(c.x, c.y)
    await p.mouse.down()
    await p.mouse.move(c.x + 10, c.y + 10, { steps: 3 })
    await p.mouse.move(x, y, { steps: 12 })
    await p.mouse.up()
    await p.waitForTimeout(500)
  }
  const near = (icon, x, y) => !!icon && Math.abs(icon.x - x) <= 40 && Math.abs(icon.y - y) <= 60
  const DOCK = A.DOCK_IDS.join(' ')
  const LINE = A.DESK.map(([id]) => id).join(' ')
  // (as it comes, nothing has a place of its own, and one icon is out of the line all the same: Apps (the Bench folder, until 1 Dec),
  // by itself in the desk's bottom right corner. Dom, 30 Nov)
  const VIEW = p.viewportSize()
  const bench = (s) => s.free.find((i) => i.id === 'apps')
  // (the bottom left since 2 Dec: Dom, "Can you put the Apps app in the other bottom corner?")
  const cornered = (s) => !!bench(s) && bench(s).corner && bench(s).x < 110 && bench(s).y > VIEW.height - 110
  const UP = A.UP_LEFT.map(([id]) => id).join(' ')
  const asItComes = (s) => s.dock === DOCK && s.line === LINE && s.up === UP && s.free.length === 1 && cornered(s)

  // ---- as it comes
  let s = await state()
  check('as it comes: the Dock’s apps in their order, the desk’s icons in a line down the right, and none with a place of its own: Apps alone is out of the line, in the desk’s bottom left corner', asItComes(s), JSON.stringify(s))

  // ---- about the desk
  // (Hall of Fame, out of the column up the left: Song, which was dragged here until 2 Dec, is in Apps)
  await dragTo('[data-desk="halloffame"]', 600, 300)
  s = await state()
  check('an icon dragged about the desk stays where it is put, and leaves the line', near(s.free.find((i) => i.id === 'halloffame'), 600, 300) && !/halloffame/.test(s.line + ' ' + s.up) && s.dock === DOCK, JSON.stringify(s))
  check('the drag opened nothing', s.open === '', s.open)
  // (Portfolio, the desk's disk, which stays on the desk as a folder does. Updates was the folder here until it went into the
  // Bench, which is Apps now (Dom, 30 Nov); and then Wallpapers, until it became an app on 8 Dec)
  await dragTo('[data-desk="portfolio"]', 300, 420)
  s = await state()
  check('a folder can be put anywhere on the desk too', near(s.free.find((i) => i.id === 'portfolio'), 300, 420) && !/portfolio/.test(s.line), JSON.stringify(s.free))
  await p.locator('[data-desk="halloffame"]').dblclick()
  await p.waitForTimeout(900)
  check('an icon that has been moved still opens on a double-click', /halloffame/.test((await state()).open), (await state()).open)
  await p.locator('.wf[data-app="halloffame"] button[aria-label^="Close"]').click()
  await p.waitForTimeout(500)

  // ---- Apps, out of its corner, as the Bench folder was (Dom, 30 Nov and 1 Dec)
  const lineWas = s.line
  await dragTo('[data-desk="apps"]', 520, 560)
  s = await state()
  check('Apps can be dragged out of its corner to a place of its own, like any icon, and stays there', near(bench(s), 520, 560) && !bench(s).corner && s.line === lineWas && s.dock === DOCK, JSON.stringify(s))
  check('that drag opened nothing either', s.open === '', s.open)
  await p.locator('[data-desk="apps"]').dblclick()
  await p.waitForTimeout(900)
  check('and from there it still opens on a double-click: its panel is let down, and no window', (await p.locator(A.APPS_PANEL).count()) === 1 && (await state()).open === '', (await state()).open)
  await A.appsAway(p)
  await p.waitForTimeout(300)

  // ---- from the desk into the Dock
  const mail = await center('.dock [data-dock-app="mail"]')
  await dragTo('[data-desk="youtube"]', mail.x - 30, mail.y)
  s = await state()
  check('an app’s icon dropped on the Dock goes into it, where it was dropped, and leaves the desk', /notes youtube mail/.test(s.dock) && !/youtube/.test(s.line) && !s.free.some((i) => i.id === 'youtube'), JSON.stringify(s))
  const name = await p.evaluate(() => document.querySelector('.dock [data-dock-app="youtube"]').getAttribute('aria-label'))
  check('in the Dock it is an app as the others are, under its name', /^YouTube/.test(name ?? ''), String(name))
  const finder = await center('.dock [data-dock-app="finder"]')
  // (Wallpapers was a folder on the desk until 8 Dec, and stayed there: it is an app now, out on the desk as it comes, and
  // goes into the Dock as any app does, and out of it again)
  await dragTo('[data-desk="wallpapers"]', finder.x + 60, finder.y)
  const walled = await state()
  const inDock = await p.evaluate(() => document.querySelector('.dock [data-dock-app="wallpapers"]')?.getAttribute('aria-label') ?? null)
  await dragTo('.dock [data-dock-app="wallpapers"]', 760, 600)
  s = await state()
  check('Wallpapers, an app since 8 Dec, dropped on the Dock goes into it under its name and leaves the desk; dragged up out of it, it is on the desk where it was let go', walled.dock.split(' ').includes('wallpapers') && walled.dock.split(' ').length === s.dock.split(' ').length + 1 && !/wallpapers/.test(walled.line) && !walled.free.some((i) => i.id === 'wallpapers') && /^Wallpapers/.test(inDock ?? '') && !/wallpapers/.test(s.dock) && near(s.free.find((i) => i.id === 'wallpapers'), 760, 600), JSON.stringify({ walled, inDock, s }))
  // (a folder: Portfolio, the desk's own. The one-pager, the desk's file, is in Apps since 2 Dec: Dom. It is put back where it was after)
  await dragTo('[data-desk="portfolio"]', finder.x + 60, finder.y)
  s = await state()
  check('a folder does not go into the Dock: dropped there, it stays on the desk', !/portfolio/.test(s.dock) && (/portfolio/.test(s.line) || s.free.some((i) => i.id === 'portfolio')), JSON.stringify(s))
  await dragTo('[data-desk="portfolio"]', 300, 420)
  // (nor does Apps: it stays on the desk, as the files and folders do. It is left on the desk over the Dock, where it was let go)
  const dockWas = s.dock
  const shelfTop = (await p.locator('.dock__shelf').boundingBox()).y
  const books = await center('.dock [data-dock-app="books"]')
  await dragTo('[data-desk="apps"]', books.x - 30, books.y)
  s = await state()
  check('nor does Apps, which is the desk’s own: dropped on the Dock, it stays on the desk, over the Dock where it was let go', s.dock === dockWas && !/bench|apps/.test(s.dock) && !!bench(s) && !bench(s).corner && Math.abs(bench(s).x - (books.x - 30)) <= 40 && bench(s).y < shelfTop, JSON.stringify({ ...s, shelfTop }))
  // (and let go of on another icon, it is put beside it, on nothing, and the other is where it was: there is no line to
  // join once anything has been moved. Dom, 8 Dec. Until then it went back to its corner)
  const portfolioWas = await center('[data-desk="portfolio"]')
  await dragTo('[data-desk="apps"]', portfolioWas.x, portfolioWas.y + 10)
  s = await state()
  const lies = await p.evaluate(() => { const me = document.querySelector('[data-desk="apps"]').getBoundingClientRect(); return [...document.querySelectorAll('.desk-free [data-desk]')].filter((el) => el.dataset.desk !== 'apps').filter((el) => { const r = el.getBoundingClientRect(); return me.left < r.right && me.right > r.left && me.top < r.bottom && me.bottom > r.top }).map((el) => el.dataset.desk) })
  const portfolioNow = await center('[data-desk="portfolio"]')
  check('let go of on another icon, Apps is put beside it and lies on nothing, and the other has not moved', !!bench(s) && !bench(s).corner && lies.length === 0 && Math.hypot(bench(s).x - portfolioWas.x, bench(s).y - portfolioWas.y) < 200 && portfolioNow.x === portfolioWas.x && portfolioNow.y === portfolioWas.y && s.line === '', JSON.stringify({ s, lies, portfolioWas, portfolioNow }))

  // ---- along the Dock, and out of it
  const last = await center('.dock [data-dock-app="myvip"]')
  await dragTo('.dock [data-dock-app="messages"]', last.x + 40, last.y)
  s = await state()
  check('a Dock icon dragged along the Dock takes the place it is dropped at', /myvip messages$/.test(s.dock) && s.dock.split(' ').length === A.DOCK_IDS.length + 1, s.dock)
  await dragTo('.dock [data-dock-app="notes"]', 420, 520)
  s = await state()
  check('dragged up out of the Dock, an app is out on the desk where it was let go', !/notes/.test(s.dock) && near(s.free.find((i) => i.id === 'notes'), 420, 520), JSON.stringify(s))
  await dragTo('.dock [data-dock-app="finder"]', 500, 300)
  s = await state()
  check('the Dock’s first icon stays put, as the Finder’s does', /^finder /.test(s.dock) && !s.free.some((i) => i.id === 'finder'), s.dock)
  check('none of that opened a window', s.open === '', s.open)
  await p.locator('[data-desk="notes"]').dblclick()
  await p.waitForTimeout(900)
  check('an app out on the desk opens from there', /notes/.test((await state()).open), (await state()).open)
  await p.locator('.wf[data-app="notes"] button[aria-label^="Close"]').click()
  await p.waitForTimeout(400)

  // ---- a visitor's arrangement lasts as long as the page is open
  const arranged = await state()
  await p.reload({ waitUntil: 'load' })
  await p.waitForTimeout(1800)
  s = await state()
  check('a visitor’s desk is as it comes again after a reload: nothing is kept for nobody', asItComes(s), JSON.stringify(s))

  // ---- logged in, it is kept
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('riley@example.test')
  await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  // (the six digits their inbox was sent, before a number is asked: Dom, 1 Dec. account.cjs holds the steps)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.keyboard.type('4155550134'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.locator('.account input[type=text]').fill('Riley Chen'); await p.locator('.account__go').click(); await p.waitForTimeout(1800)
  await dragTo('[data-desk="halloffame"]', 640, 260)
  const mail2 = await center('.dock [data-dock-app="mail"]')
  await dragTo('[data-desk="photobooth"]', mail2.x - 30, mail2.y)
  await dragTo('.dock [data-dock-app="workspace"]', 380, 480)
  await dragTo('[data-desk="apps"]', 860, 520)
  const mine = await state()
  check('logged in, the same drags work', /notes photobooth mail/.test(mine.dock) && !/workspace/.test(mine.dock) && near(mine.free.find((i) => i.id === 'halloffame'), 640, 260) && near(mine.free.find((i) => i.id === 'workspace'), 380, 480) && near(bench(mine), 860, 520) && !bench(mine).corner, JSON.stringify(mine))
  await p.reload({ waitUntil: 'load' })
  await p.waitForTimeout(2200)
  s = await state()
  check('after a reload their desk is as they left it: the Dock, and each icon where it was put, Apps among them', s.dock === mine.dock && s.line === mine.line && near(s.free.find((i) => i.id === 'halloffame'), 640, 260) && near(s.free.find((i) => i.id === 'workspace'), 380, 480) && near(bench(s), 860, 520) && !bench(s).corner, JSON.stringify({ before: mine, after: s }))
  // A desk kept before 2 Dec: Case Studies in the Dock, where it came, and Notepad dragged in after .VIP; the
  // one-pager and Notepad's neighbour Write on the desk, Write put somewhere of its own. The first three are in Apps
  // now (Dom, 2 Dec): none of them is drawn in the Dock or on the desk, and everything else is where it was kept.
  // Write went into Apps with them, and is out on the desk again since 7 Dec (Dom: "Write should be on the
  // desktop"): it is where this desk had put it
  const keptThen = { dock: ['finder', 'messages', 'notes', 'terminal', 'mail', 'store', 'books', 'myvip', 'notepad'], desk: ['investors', 'portfolio', 'one-pager', 'wallpapers', 'photobooth', 'spotify', 'youtube', 'modretro', 'halloffame', 'workspace', 'write', 'apps'], at: { workspace: { r: 960, t: 440 }, write: { r: 700, t: 300 } } }
  await p.evaluate((kept) => localStorage.setItem('shrug:layout.v1:riley@example.test', JSON.stringify(kept)), keptThen)
  await p.reload({ waitUntil: 'load' })
  await p.waitForTimeout(2200)
  s = await state()
  check('a desk kept before 2 Dec, with Case Studies in its Dock and Notepad dragged in, and the one-pager and Write on it: none of the first three is in the Dock or on the desk (they are in Apps), Write is where it was put, and the rest is as it was kept (Song, which is in Apps since that evening, is let go of too; ModRetro, Photo Booth and Hall of Fame, which had no place of their own, stand up the left; and Netflix, which came on 3 Dec, is put after YouTube, where a new desk has it, and Figma, which came on 8 Dec, after Netflix)', s.dock === 'finder messages notes mail store books myvip' && s.line === 'investors portfolio wallpapers youtube netflix figma' && s.up === UP && s.free.map((i) => i.id).sort().join(' ') === 'apps workspace write' && near(s.free.find((i) => i.id === 'write'), 694, 344) && cornered(s), JSON.stringify(s))
  // a window that opens keeps clear of the line of icons that is still down the right
  await p.locator('.dock [data-dock-app="mail"]').click()
  await p.waitForSelector('.wf[data-app="mail"][data-open]', { timeout: 15000 })
  await p.waitForTimeout(700)
  const clear = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="mail"]').getBoundingClientRect(); return [...document.querySelectorAll('.desk .desk__item')].every((i) => { const r = i.getBoundingClientRect(); return r.left >= w.right - 1 || r.right <= w.left + 1 || r.top >= w.bottom - 1 || r.bottom <= w.top + 1 }) })
  check('a window that opens keeps clear of the icons still in the line down the right', clear, '')
  await p.locator('.wf[data-app="mail"] button[aria-label^="Close"]').click()
  await p.waitForTimeout(400)
  // logged out, the desk is as it comes; logged in again, theirs is back
  await p.locator('.menubar__login').click()
  await p.locator('.account__row', { hasText: 'Log Out' }).click()
  await p.waitForTimeout(1200)
  s = await state()
  check('logged out, the desk is as it comes, Apps back in its corner', asItComes(s), JSON.stringify(s))
  check('nothing went wrong on the way', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  void arranged
  await t.ctx.close()

  // ---- An icon stays where it is put, and nothing else on the desk moves for it (Dom, 8 Dec). On a desk 1440 across, and
  // on a laptop's, where the line down the right is in two lines: until 8 Dec, one taken out of it laid the rest out afresh
  // in one. Every icon's box is compared before and after each drag, the first ever among them
  for (const device of ['desktop', 'laptop']) {
    t = await A.open(browser, { device, base: BASE, query: 'still&empty' })
    p = t.page
    await p.waitForTimeout(1800)
    const boxes = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.desk [data-desk], .desk-free [data-desk]')].map((el) => { const r = el.getBoundingClientRect(); return [el.dataset.desk, [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]] })))
    const view = p.viewportSize()
    const steps = [
      ['the first drag ever: Netflix out of the line to the middle of the desk', 'netflix', '[data-desk="netflix"]', { x: 700, y: 300 }],
      ['Photo Booth off the column up the left', 'photobooth', '[data-desk="photobooth"]', { x: 560, y: 420 }],
      ['Netflix let go of on the head of the line (Portfolio)', 'netflix', '[data-desk="netflix"]', async () => center('[data-desk="portfolio"]')],
      ['Mail out of the Dock onto the desk', 'mail', '.dock [data-dock-app="mail"]', { x: 820, y: 220 }],
      ['YouTube from the line into the Dock', 'youtube', '[data-desk="youtube"]', async () => { const m = await center('.dock [data-dock-app="notes"]'); return { x: m.x + 20, y: m.y } }],
      ['Apps out of its corner', 'apps', '[data-desk="apps"]', { x: 420, y: 260 }],
    ]
    for (const [what, id, sel, to] of steps) {
      const was = await boxes()
      const at = typeof to === 'function' ? await to() : to
      await dragTo(sel, at.x, at.y)
      const now = await boxes()
      const moved = Object.keys(was).filter((other) => other !== id && other in now && JSON.stringify(was[other]) !== JSON.stringify(now[other])).map((other) => `${other} ${was[other]} -> ${now[other]}`)
      const gone = Object.keys(was).filter((other) => other !== id && !(other in now))
      check(`${device}: ${what}: no other icon on the desk has moved, and none has gone`, moved.length === 0 && gone.length === 0, JSON.stringify({ moved, gone, it: now[id] ?? null }))
    }
    const youtube = await p.evaluate(() => !!document.querySelector('.dock [data-dock-app="youtube"]') && !document.querySelector('[data-desk="youtube"]'))
    check(`${device}: (YouTube is in the Dock, and off the desk)`, youtube)
    // (the screen made smaller: every icon still on it, its name above the screen's foot)
    await p.setViewportSize({ width: 820, height: 560 })
    await p.waitForTimeout(600)
    const onScreen = await p.evaluate(() => [...document.querySelectorAll('.desk [data-desk], .desk-free [data-desk]')].filter((el) => { const r = el.getBoundingClientRect(); return r.left < 0 || r.top < 28 || r.right > innerWidth || r.bottom > innerHeight }).map((el) => el.dataset.desk))
    check(`${device}: the screen made smaller, every icon is still on it`, onScreen.length === 0, onScreen.join(' '))
    await p.setViewportSize({ width: view.width, height: view.height })
    await p.waitForTimeout(400)
    check(`${device}: nothing went wrong on the way (an icon stays where it is put)`, A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
    await t.ctx.close()
  }

  // ---- Carried as a Mac carries an icon to its Dock (Dom, 2 Dec: "Dropping an app into the tray doesn't work
  // properly. The icons should move around it as you move past them and it should be raised/shown in front of the
  // tray rather than behind"; src/os/carry.ts). Whatever is carried is in front of everything for the whole of the
  // drag, what is pressed at its middle included: the Dock's tray and an open window. Over the Dock, or a little
  // above it, the Dock's icons part where it would land, the tray grows by one icon and its air and stays in the
  // middle, and the gap follows the pointer; carried away, the gap closes. Let go, it is put exactly where the gap
  // was. Taken out of the Dock, its place is the gap at once, and the same parting follows it along the Dock. With
  // less motion nothing slides. Logged in, each is kept over a reload
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1800)
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('sam@example.test')
  await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.keyboard.type('4155550135'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.locator('.account input[type=text]').fill('Sam Ortiz'); await p.locator('.account__go').click(); await p.waitForTimeout(1800)
  // (a window open, which the icon is carried over on its way)
  await p.locator('.dock [data-dock-app="finder"]').click()
  await p.waitForSelector('.wf[data-app="finder"][data-open]', { timeout: 15000 })
  await p.waitForTimeout(900)
  /** The Dock as it is drawn while something is carried: its kept icons, the gap if one is open (`_`), the tray's
   * width and how far its middle is from the screen's, the open gap's box, and what is carried and what is pressed
   * at the carried picture's middle. */
  const carriedNow = () => p.evaluate(() => {
    const shelf = document.querySelector('.dock__shelf')
    const r = shelf.getBoundingClientRect()
    const order = [...shelf.children].filter((el) => (el.matches('.dock__gap') && el.getBoundingClientRect().width > 1) || (el.matches('[data-dock-item]:not([data-guest]):not([data-away])'))).map((el) => (el.matches('.dock__gap') ? '_' : el.dataset.dockApp)).join(' ')
    const gap = shelf.querySelector('.dock__gap[data-open]')?.getBoundingClientRect() ?? null
    const ghost = document.querySelector('.carried')
    const g = ghost?.getBoundingClientRect()
    const hit = g ? document.elementFromPoint(g.left + g.width / 2, g.top + Math.min(g.height, 64) / 2) : null
    return { order, wide: Math.round(r.width), off: Math.round(r.left + r.width / 2 - innerWidth / 2), gap: gap ? { left: Math.round(gap.left), wide: Math.round(gap.width), mid: Math.round(gap.left + gap.width / 2) } : null, carried: ghost?.dataset.carried ?? null, front: !!hit && !!ghost && ghost.contains(hit) }
  })
  const at = async (sel) => { const r = await p.locator(sel).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }
  // (the pointer away from the Dock first, where it would swell its icons, so that each is measured at its own size)
  const away_ = async () => { await p.mouse.move(700, 120); await p.waitForTimeout(600) }
  const KEPT = 'finder messages notes mail workspace store books myvip'
  await away_()
  const rest = await carriedNow()
  // From the desk's line: Hall of Fame, over the open window, over the Dock between Mail and WS, along it, away
  const hall = await at('[data-desk="halloffame"] .desk__icon')
  const mailAt = await at('.dock [data-dock-app="mail"]')
  const wsAt = await at('.dock [data-dock-app="workspace"]')
  const bookAt = await at('.dock [data-dock-app="books"]')
  await p.mouse.move(hall.x, hall.y)
  await p.mouse.down()
  await p.mouse.move(hall.x - 30, hall.y + 10, { steps: 4 })
  const onDesk = await carriedNow()
  const win = await p.locator('.wf[data-app="finder"]').boundingBox()
  await p.mouse.move(win.x + win.width / 2, win.y + win.height / 2, { steps: 12 })
  const onWindow = await carriedNow()
  const between = (mailAt.x + wsAt.x) / 2
  await p.mouse.move(between, mailAt.y - 4, { steps: 16 })
  await p.waitForTimeout(450)
  const overDock = await carriedNow()
  check('an icon carried from the desk is in front of everything for the whole of the drag: on the desk, over an open window and over the Dock’s tray, it is what is pressed at its middle', onDesk.carried === 'halloffame' && onDesk.front && onWindow.front && overDock.front, JSON.stringify({ desk: onDesk.front, window: onWindow.front, dock: overDock.front }))
  check('over the Dock, its icons part where it would land, between Mail and WS: the gap is one icon and its air wide (66), under the pointer, the tray is that much wider and still in the middle of the screen', overDock.order === 'finder messages notes mail _ workspace store books myvip' && overDock.gap?.wide === 66 && Math.abs(overDock.gap.mid - between) <= 33 && overDock.wide === rest.wide + 66 && Math.abs(overDock.off) <= 1, JSON.stringify({ rest: rest.wide, overDock }))
  // (over Read's left half: the gap opens before it)
  await p.mouse.move(bookAt.x - 20, bookAt.y - 4, { steps: 12 })
  await p.waitForTimeout(450)
  const along = await carriedNow()
  check('carried along the Dock, the gap follows the pointer: past Own and the store, it is before Read, under the pointer, and the tray is still one icon wider and in the middle', along.order === 'finder messages notes mail workspace store _ books myvip' && Math.abs(along.gap.mid - (bookAt.x - 20)) <= 33 && along.wide === rest.wide + 66 && Math.abs(along.off) <= 1, JSON.stringify(along))
  await p.mouse.move(bookAt.x, bookAt.y - 240, { steps: 10 })
  await p.waitForTimeout(450)
  const away = await carriedNow()
  check('carried away from the Dock again, the gap closes and the tray is as it was; it is still carried, in front', away.order === KEPT && away.gap === null && away.wide === rest.wide && away.front, JSON.stringify(away))
  await p.mouse.move(between, mailAt.y - 4, { steps: 12 })
  await p.waitForTimeout(450)
  const gapWas = (await carriedNow()).gap
  await p.mouse.up()
  await p.waitForTimeout(700)
  const landed = await p.evaluate(() => { const el = document.querySelector('.dock [data-dock-app="halloffame"]'); const r = el?.getBoundingClientRect(); return { left: r ? Math.round(r.left) : null, ghost: document.querySelectorAll('.carried').length, gaps: document.querySelectorAll('.dock__gap').length, desk: !!document.querySelector('[data-desk="halloffame"]'), order: [...document.querySelectorAll('.dock [data-dock-item]:not([data-guest])')].map((b) => b.dataset.dockApp).join(' ') } })
  check('let go, it is put in the gap, exactly where the gap was (its place in the Dock is where the gap stood), and leaves the desk; nothing carried is left over', landed.order === 'finder messages notes mail halloffame workspace store books myvip' && !!gapWas && Math.abs(landed.left - gapWas.left) <= 1 && landed.ghost === 0 && landed.gaps === 0 && !landed.desk, JSON.stringify({ gapWas, landed }))
  // Along the Dock itself: Messages, taken out of its place and put between Read and .VIP
  await away_()
  const before = await carriedNow()
  const msg = await at('.dock [data-dock-app="messages"]')
  await p.mouse.move(msg.x, msg.y)
  await p.mouse.down()
  await p.mouse.move(msg.x + 8, msg.y - 2, { steps: 2 })
  const lifted = await carriedNow()
  check('taken out of the Dock, its place is the gap at once: nothing else moves, the tray is as wide as it was, and it is in front of the tray', lifted.carried === 'messages' && lifted.order === 'finder _ notes mail halloffame workspace store books myvip' && lifted.wide === before.wide && lifted.front, JSON.stringify({ before: before.wide, lifted }))
  const vipAt = await at('.dock [data-dock-app="myvip"]')
  const readAt = await at('.dock [data-dock-app="books"]')
  // (over Read's right half: the gap opens after it, before .VIP)
  const mid = readAt.x + 20 + 0 * vipAt.x
  await p.mouse.move(mid, msg.y - 6, { steps: 20 })
  await p.waitForTimeout(450)
  const moving = await carriedNow()
  check('carried along the Dock, the same parting follows it: the gap is between Read and .VIP, and the tray as wide as with it in its place', moving.order === 'finder notes mail halloffame workspace store books _ myvip' && moving.wide === before.wide && moving.front, JSON.stringify(moving))
  const gapThen = moving.gap
  await p.mouse.up()
  await p.waitForTimeout(700)
  const moved = await p.evaluate(() => { const r = document.querySelector('.dock [data-dock-app="messages"]').getBoundingClientRect(); return { left: Math.round(r.left), order: [...document.querySelectorAll('.dock [data-dock-item]:not([data-guest])')].map((b) => b.dataset.dockApp).join(' ') } })
  check('let go, it takes that place, exactly where the gap was', moved.order === 'finder notes mail halloffame workspace store books messages myvip' && Math.abs(moved.left - gapThen.left) <= 1, JSON.stringify({ gapThen, moved }))
  const keptNow = (await state()).dock
  await p.reload({ waitUntil: 'load' })
  await p.waitForTimeout(2200)
  check('after a reload, both are as they were put: their Dock is kept', (await state()).dock === keptNow && keptNow === 'finder notes mail halloffame workspace store books messages myvip', `${keptNow} / ${(await state()).dock}`)
  check('nothing went wrong on the way (carried)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // With less motion: the gap opens and moves at once, with nothing sliding, and the icon is put at once
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty', reducedMotion: true })
  p = t.page
  await p.waitForTimeout(1800)
  const yt = await at('[data-desk="youtube"] .desk__icon')
  const mail3 = await at('.dock [data-dock-app="mail"]')
  await p.mouse.move(yt.x, yt.y)
  await p.mouse.down()
  await p.mouse.move(yt.x - 20, yt.y + 10, { steps: 3 })
  await p.mouse.move(mail3.x - 30, mail3.y - 4, { steps: 10 })
  await p.waitForTimeout(40)
  const still = await p.evaluate(() => { const gap = document.querySelector('.dock__gap[data-open]'); return { wide: gap ? Math.round(gap.getBoundingClientRect().width) : null, ease: gap ? getComputedStyle(gap).transitionDuration : null } })
  await p.mouse.up()
  await p.waitForTimeout(120)
  const putNow = await p.evaluate(() => ({ dock: [...document.querySelectorAll('.dock [data-dock-item]:not([data-guest])')].map((b) => b.dataset.dockApp).join(' '), ghost: document.querySelectorAll('.carried').length }))
  check('with less motion the gap is open at once, with nothing sliding, and let go the icon is in its place at once', still.wide === 66 && still.ease === '0s' && putNow.dock === 'finder messages notes youtube mail workspace store books myvip' && putNow.ghost === 0, JSON.stringify({ still, putNow }))
  await t.ctx.close()

  // A file stays on the desk: carried over the Dock it is in front of it, and the Dock does not part for it
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1800)
  // (Portfolio, the desk's disk: Wallpapers was the folder carried here until it became an app, on 8 Dec)
  const walls = await at('[data-desk="portfolio"] .desk__icon')
  const mail4 = await at('.dock [data-dock-app="mail"]')
  await p.mouse.move(walls.x, walls.y)
  await p.mouse.down()
  await p.mouse.move(walls.x - 20, walls.y + 10, { steps: 3 })
  await p.mouse.move(mail4.x, mail4.y - 4, { steps: 14 })
  await p.waitForTimeout(400)
  const folder = await carriedNow()
  await p.mouse.up()
  await p.waitForTimeout(600)
  check('a folder carried over the Dock is in front of it, and the Dock does not part for it: a folder stays on the desk', folder.front && folder.gap === null && folder.order === KEPT && (await state()).dock === DOCK, JSON.stringify(folder))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
