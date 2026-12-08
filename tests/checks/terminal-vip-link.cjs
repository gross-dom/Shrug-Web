// VIP's checks, run by terminal-vip.cjs (which hands over its helpers). On the desktop VIP is the store, in a
// window (design/v1): these hold to it opening that window by every route there is besides the Dock's own icon
// (which desktop-flow.cjs presses) and an address (addresses.cjs), and to nothing there being a link away. On
// a phone VIP is nowhere an app, and no longer a link to the old points site: where it was are the three stores
// (`SITE.stores` in src/data/site.ts), each a link to the store's own page, in a tab of its own. And they hold to how
// Wallpapers is drawn (in the stores' frame since 8 Dec: it was laid out with the classes VIP's window once had), and
// Updates.

exports.vipChecks = async ({ A, browser, BASE, check, shot, arrived }) => {
  /** Own (ArtStore until 30 Nov), as the store's own page: where a link to the store leads. */
  const POINTS = A.storeAt(BASE, 'store')
  /** A link as these checks ask of one: where it goes, that it opens a tab that cannot reach back, and what it says. */
  const linkOf = (a) => ({ tag: a.tagName, href: a.getAttribute('href'), target: a.target, rel: a.rel, says: (a.getAttribute('aria-label') ?? a.textContent).replace(/\s+/g, ' ').trim() })
  const leaves = (l) => !!l && l.tag === 'A' && l.href === POINTS && l.target === '_blank' && /\bnoreferrer\b/.test(l.rel)
  const noVip = (p) => p.evaluate(() => document.querySelectorAll('.wf[data-app="photos"], .wf[data-app="vip"], .sb-slot[data-app="photos"], .sb-slot[data-app="vip"], [data-dock-app="photos"]').length === 0)

  // ================= the desktop: where VIP was a link there are windows now. The drops lead to Own (which was
  // ArtStore until Dom renamed it, 30 Nov, as Books is Read); VIP by name is My VIP
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still' })
  let p = t.page
  await arrived(p)
  await p.waitForSelector('.wf[data-app="messages"] .conv', { timeout: 15000 })
  await p.waitForTimeout(1200)
  const S = '.wf[data-app="store"]'
  /** The store's window: whether it is open and in front, and where its frame is. */
  const store = (p) => p.evaluate((S) => { const w = document.querySelector(S); const f = w?.querySelector('iframe'); let path = null; try { path = f?.contentWindow?.location?.pathname ?? null } catch {} return { open: !!w?.hasAttribute('data-open'), front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, path } }, S)
  const shut = async (p) => { await p.locator(`${S} .wf__light[data-kind="close"]`).click(); await p.waitForTimeout(500) }
  const tabs = () => t.ctx.pages().length

  // What the page says it holds, to someone who is told it and not shown it
  const heading = await p.locator('header.sr-only h1').innerText()
  check('desktop: the page’s own heading names what is on it, and the drops are not', heading === 'Shrug: what people say, the portfolio and FAQs', heading)

  // The conversation that pointed at VIP is one of the group chats now (Dom, 30 Nov: what people posted about
  // Shrug's drops, src/data/rooms.ts): nothing in it is a way to the store
  await p.locator('.wf[data-app="messages"] [data-conversation="drops"]').click()
  await p.waitForTimeout(600)
  const egg = await p.evaluate(() => ({ name: document.querySelector('.wf[data-app="messages"] .chat-id__name span')?.textContent, ways: document.querySelectorAll('.wf[data-app="messages"] .chat__thread button.chat-link').length, said: document.querySelectorAll('.wf[data-app="messages"] .chat__thread .ss-bubble').length }))
  check('desktop: the Drops conversation is a group chat now, and nothing in it is a way to the store', egg.name === 'Drops' && egg.ways === 0 && egg.said >= 60 && (await noVip(p)), JSON.stringify(egg))
  const before = tabs()
  let now = await store(p)

  // About Shrug has two rows that open windows, Portfolio and Testimonials (Dom's third round took Backs,
  // Group Chat, Verticals and Drops out of it); neither is a link
  await p.click('[data-menu-title="mark"]')
  await p.locator('[data-menu="mark"] .menu__item', { hasText: 'About Shrug' }).click()
  await p.waitForSelector('.wf[data-app="about"] .about__fact', { timeout: 8000 })
  await p.waitForTimeout(700)
  const about = await p.evaluate(() => [...document.querySelectorAll('.wf[data-app="about"] button.about__fact, .wf[data-app="about"] a.about__fact')].map((el) => ({ tag: el.tagName, label: el.firstElementChild.textContent.trim(), says: el.lastElementChild.textContent.trim(), tall: Math.round(el.getBoundingClientRect().height), ink: getComputedStyle(el).color, line: getComputedStyle(el).textDecorationLine })))
  const facts = await p.evaluate(() => document.querySelector('.wf[data-app="about"]').innerText.replace(/\s*\n\s*/g, ' | '))
  check('desktop: About Shrug has two rows that open windows, Portfolio (100+ Companies) and Testimonials (how many), and nothing of Backs, Group Chat, Verticals or Drops', about.map((row) => `${row.tag} ${row.label} ${row.says}`).join(' | ') === `BUTTON Portfolio 100+ Companies | BUTTON Testimonials 80` && !/Backs|Group Chat|Verticals|Drops/.test(facts) && /Fund \| V( \||$)/.test(facts), JSON.stringify({ about: about.map((row) => `${row.tag} ${row.label} ${row.says}`), facts }))
  check('desktop: the two rows are drawn alike: the same ink, no underline', about.length === 2 && about[0].ink === about[1].ink && about.every((row) => row.line === 'none'), JSON.stringify(about.map((row) => [row.label, row.tall, row.ink, row.line])))
  await p.locator('.wf[data-app="about"] button.about__fact', { hasText: 'Testimonials' }).click()
  await p.waitForTimeout(1200)
  check('desktop: Testimonials opens the group chat, and no tab', (await p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app)) === 'messages' && tabs() === before, '')
  await p.locator('.wf[data-app="messages"] button[aria-label^="Close"]').click().catch(() => {})
  await p.waitForTimeout(400)
  // (Own is opened from the Dock for what follows: the menus list its window while it is open)
  await p.locator('.dock [data-dock-app="store"]').click()
  await p.waitForTimeout(1500)
  now = await store(p)
  check('desktop: Own opens from the Dock, and no tab', now.open && now.front === 'store' && tabs() === before, JSON.stringify(now))

  // The menus: the Go menu has it with the Dock's apps, the Window menu lists its window while it is open
  const menus = {}
  for (const id of ['app', 'go', 'view', 'window']) {
    const title = p.locator(`[data-menu-title="${id}"]`)
    if (!(await title.count())) { menus[id] = null; continue }
    await title.click(); await p.waitForTimeout(250)
    menus[id] = await p.evaluate((id) => [...document.querySelectorAll(`[data-menu="${id}"] [data-menu-item]`)].map((el) => `${el.tagName === 'A' ? 'link' : 'item'} ${el.querySelector('.menu__label').textContent.trim()}`), id)
    await p.keyboard.press('Escape'); await p.waitForTimeout(200)
  }
  const links = Object.values(menus).flat().filter((item) => item && /^link .*VIP|Photos|Videos/.test(item))
  // (under the names they have on today's desk, and not under the ones they had: Dom, 30 Nov)
  const old = Object.values(menus).flat().filter((item) => item && /ArtStore|\bBooks\b/.test(item))
  check('desktop: in the menus the stores are apps like the others: Own, Read and .VIP in the Go menu, in the Dock’s order, Own in the Window menu while open and in the menu under its own name, and nowhere a link or either of their old names', menus.go.join(' | ') === [...A.DOCK.map(([, name]) => `item ${name}`), 'item One-pager', 'item Apps'].join(' | ') && ['item Own', 'item Read', 'item .VIP'].every((item) => menus.go.includes(item)) && menus.window.includes('item Own') && menus.app.join(' | ') === 'item Hide Own | item Quit Own' && links.length === 0 && old.length === 0, JSON.stringify(menus))
  await shut(p)
  await p.click('[data-menu-title="go"]'); await p.waitForTimeout(250)
  await p.locator('[data-menu="go"] [data-menu-item]').filter({ has: p.locator('.menu__label', { hasText: /^Own$/ }) }).click()
  await p.waitForTimeout(1500)
  now = await store(p)
  check('desktop: the Go menu’s Own opens the window', now.open && now.front === 'store', JSON.stringify(now))
  await p.click('[data-menu-title="go"]'); await p.waitForTimeout(250)
  await p.locator('[data-menu="go"] [data-menu-item]', { hasText: '.VIP' }).click()
  await p.waitForTimeout(1500)
  // (it was a store itself from 1 Dec, its three parts the doors to the stores; since Dom's notes of 8 Dec it shows no
  // things: with nothing in the cart it is the welcome page, its three stores under it, and an address given in Email
  // or Code there opens Own, "If you do this on the general viewer page, it pops open the 'own' store". myvip.cjs holds it)
  const mine = await p.evaluate(() => ({ front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, doors: document.querySelectorAll('.wf[data-app="myvip"] .myvip__door').length, face: document.querySelector('.wf[data-app="myvip"] [data-face]')?.dataset.face ?? null, stores: [...document.querySelectorAll('.wf[data-app="myvip"] .mv-hello__app')].map((b) => b.dataset.app).join() }))
  await p.locator('.wf[data-app="myvip"] .mv-eoc').click()
  await p.locator('.wf[data-app="myvip"] .mv-eoc__sheet input').fill('kit@example.com')
  await p.locator('.wf[data-app="myvip"] .mv-eoc__sheet input').press('Enter')
  await p.waitForTimeout(1200)
  mine.then = await p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app ?? null)
  check('desktop: the Go menu’s .VIP opens its window, the welcome page with its three stores, Own, Read and WS; an address given in its Email or Code opens Own; no doors to the stores stand along its head', mine.front === 'myvip' && mine.face === 'welcome' && mine.doors === 0 && mine.stores === 'store,books,workspace' && mine.then === 'store', JSON.stringify(mine))
  // (closed by its own light, wherever Own has come to stand over it)
  await p.evaluate(() => document.querySelector('.wf[data-app="myvip"] .wf__light[data-kind="close"]')?.click()); await p.waitForTimeout(500)

  // A desk kept by the site as it was long ago, with a window it no longer has (a tab left open over a change,
  // then reloaded): the windows the site has come back, the store among them, and nothing comes back for the other
  await p.evaluate(() => {
    const kept = JSON.parse(sessionStorage.getItem('shrug:desk'))
    const like = Object.values(kept.windows.wins)[0]
    kept.windows.wins.photos = { ...like, minimized: false }
    kept.windows.order = [...kept.windows.order, 'photos']
    kept.photos = { filter: 'video' }
    sessionStorage.setItem('shrug:desk', JSON.stringify(kept))
    // (so that leaving the page does not write the desk over what was just put there)
    window.addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true)
  })
  await p.reload({ waitUntil: 'load' })
  await arrived(p)
  await p.waitForTimeout(1800)
  const back = await p.evaluate(() => ({ open: [...document.querySelectorAll('.wf[data-app][data-open]')].map((w) => w.dataset.app).sort().join(), front: document.querySelector('.wf[data-active]')?.dataset.app ?? null }))
  check('desktop: a reload of a desk kept with a window the site no longer has brings back the others, the store among them', back.open === 'about,store' && (await noVip(p)) && !!back.front, JSON.stringify(back))
  check('desktop: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ================= Wallpapers, in the stores' frame (it was laid out with the classes VIP's window had, until 8 Dec)
  // (What it does is in wallpapers.cjs. This is how it is drawn: the stores' bar, a shelf's title of Read's one size, the
  // tiles at the colorways' size, and one picture as the whole window, with the bar over its head: styles/desk/wallpapers.css)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=wallpapers' })
  p = t.page
  await arrived(p)
  const W = '.wf[data-app="wallpapers"]'
  await p.waitForSelector(`${W} .wp-tile`, { timeout: 15000 })
  await p.waitForTimeout(1500)
  await p.waitForFunction((W) => { const img = document.querySelector(`${W} .wp-tile .wp-tile__pic img`); return !!img && img.complete && img.naturalWidth > 0 }, W, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(400)
  const walls = await p.evaluate((W) => {
    const w = document.querySelector(W)
    const cs = (el) => getComputedStyle(typeof el === 'string' ? w.querySelector(el) : el)
    const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) } }
    const page = w.querySelector('.wp-page')
    const head = w.querySelector('.wp-shelf .wp-head')
    const first = w.querySelector('.wp-shelf .wp-tile')
    const pic = first.querySelector('.wp-tile__pic')
    const img = pic.querySelector('img')
    const name = first.querySelector('.wp-tile__name')
    const row = [...w.querySelectorAll('.wp-shelf')][0].querySelectorAll('.wp-tile')
    return {
      page: { scrolls: cs(page).overflowY, wide: page.scrollWidth <= page.clientWidth, pad: cs(page).padding, ground: cs(page).backgroundColor },
      bar: { name: `${cs('.storebar__name').fontSize} ${cs('.storebar__name').fontWeight}`, barAt: box(w.querySelector('.ss-window__bar')), pageAt: box(page) },
      head: { size: `${cs(head).fontSize} ${cs(head).fontWeight}`, under: cs(head).paddingBottom, line: cs(head).borderBottomWidth, at: box(head), grid: box(head.nextElementSibling) },
      tiles: [...row].slice(0, 6).map((tile) => box(tile.querySelector('.wp-tile__pic'))),
      pic: { ...box(pic), shape: +(pic.getBoundingClientRect().width / pic.getBoundingClientRect().height).toFixed(2), radius: cs(pic).borderRadius, clip: cs(pic).overflow },
      img: { ...box(img), fit: cs(img).objectFit, loaded: img.complete && img.naturalWidth > 0 },
      name: { ...box(name), size: `${cs(name).fontSize} ${cs(name).fontWeight}` },
    }
  }, W)
  check('Wallpapers: under the stores’ bar (its name at 17 bold), a page on a ground of its own that scrolls down and never sideways, 28 in from either side', walls.bar.name === '17px 700' && walls.page.scrolls === 'auto' && walls.page.wide && walls.page.pad === '8px 28px 32px' && walls.bar.pageAt.y >= walls.bar.barAt.b - 1, JSON.stringify({ page: walls.page, bar: walls.bar }))
  // (Dom, 2 Dec: "Remove subtitle underneath Wallpapers". It said "Each visit opens on the next one. Open one to keep it on the desktop.")
  check('Wallpapers: each shelf’s title is Read’s one size, 34 bold, over a hairline 18 under it, and the tiles 22 under that', walls.head.size === '34px 700' && walls.head.under === '18px' && walls.head.line === '1px' && walls.head.grid.y - walls.head.at.b === 0 && walls.tiles[0].y - walls.head.at.b === 22, JSON.stringify(walls.head))
  const across = walls.tiles.filter((tile) => tile.y === walls.tiles[0].y)
  check('Wallpapers: the tiles are rounded pictures the shape of a screen, at the colorways’ size (228 at the least), side by side with 18 between', Math.abs(walls.pic.shape - 1.78) <= 0.02 && walls.pic.radius === '14px' && walls.pic.clip === 'hidden' && across.length >= 3 && across.every((tile) => tile.w >= 228) && across.slice(1).every((tile, i) => tile.x - across[i].r === 18), JSON.stringify({ pic: walls.pic, across }))
  check('Wallpapers: a tile’s picture fills it, cut to cover, and its name is under it', walls.img.loaded && walls.img.fit === 'cover' && walls.img.x === walls.pic.x && walls.img.y === walls.pic.y && walls.img.w === walls.pic.w && walls.img.h === walls.pic.h && walls.name.y >= walls.pic.b + 10 && walls.name.size === '15px 500', JSON.stringify({ img: walls.img, name: walls.name }))
  await shot(p, 'wallpapers-tiles')
  await p.locator(`${W} .wp-tile[data-wall="dusk"]`).click()
  await p.waitForSelector(`${W} .wp-show .wp-show__pic img`, { timeout: 8000 })
  await p.waitForFunction((W) => { const i = document.querySelector(`${W} .wp-show__pic img`); return i.complete && i.naturalWidth > 0 }, W, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(600)
  const room = await p.evaluate((W) => {
    const w = document.querySelector(W)
    const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) } }
    const show = w.querySelector('.wp-show')
    const img = show.querySelector('.wp-show__pic img')
    const foot = show.querySelector('.wp-show__foot')
    return {
      ground: getComputedStyle(show).backgroundColor,
      ink: getComputedStyle(show).color,
      show: box(show),
      win: box(w.querySelector('.ss-window')),
      bar: { ...box(w.querySelector('.ss-window__bar')), set: box(w.querySelector('.storebar .wp-set')), back: box(w.querySelector('.storebar .storeback')) },
      page: getComputedStyle(w.querySelector('.wp-page')).display,
      img: { ...box(img), fit: getComputedStyle(img).objectFit, loaded: img.complete && img.naturalWidth > 0 },
      rounds: [...show.querySelectorAll('.wp-round')].map((b) => ({ ...box(b), radius: getComputedStyle(b).borderRadius, side: b.classList.contains('prev') ? 'prev' : 'next' })),
      foot: box(foot),
      name: `${getComputedStyle(show.querySelector('.wp-show__name h2')).fontSize} ${getComputedStyle(show.querySelector('.wp-show__name h2')).fontWeight}`,
    }
  }, W)
  check('Wallpapers: one opened is the whole window, black under its picture, the tiles put away, and the bar over the picture’s head with the way back and Set as Wallpaper in it', room.ground === 'rgb(0, 0, 0)' && room.ink === 'rgb(255, 255, 255)' && room.page === 'none' && room.show.y <= room.bar.y + 1 && room.show.x === room.win.x && room.show.w === room.win.w && room.show.b === room.win.b && room.bar.set.b <= room.bar.b && room.bar.back.b <= room.bar.b, JSON.stringify({ show: room.show, win: room.win, bar: room.bar }))
  check('Wallpapers: the picture covers it from edge to edge', room.img.loaded && room.img.fit === 'cover' && room.img.x === room.show.x && room.img.y === room.show.y && room.img.w === room.show.w && room.img.h === room.show.h, JSON.stringify(room.img))
  const prev = room.rounds.find((b) => b.side === 'prev')
  const next = room.rounds.find((b) => b.side === 'next')
  check('Wallpapers: a round arrow at each side, 44 across and half way down, 20 in; its name (24, semibold) and which of how many at the foot’s left, 28 in and 24 up', room.rounds.length === 2 && room.rounds.every((b) => b.w === 44 && b.h === 44 && b.radius === '50%' && Math.abs(b.y + b.h / 2 - (room.show.y + room.show.h / 2)) <= 2) && prev.x - room.show.x === 20 && room.show.r - next.r === 20 && room.foot.x - room.show.x === 28 && room.show.b - room.foot.b === 24 && room.name === '24px 600', JSON.stringify({ rounds: room.rounds, foot: room.foot, name: room.name }))
  await shot(p, 'wallpapers-one-open')
  check('Wallpapers: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // A narrow window: nothing runs off its side
  t = await A.open(browser, { device: 'narrow', base: BASE, query: 'still&empty&open=wallpapers' })
  p = t.page
  await arrived(p)
  await p.waitForSelector(`${W} .wp-tile`, { timeout: 15000 })
  await p.waitForTimeout(1500)
  const slim = await p.evaluate((W) => { const w = document.querySelector(W); const page = w.querySelector('.wp-page'); const b = page.getBoundingClientRect(); return { wide: Math.round(w.getBoundingClientRect().width), fits: page.scrollWidth <= page.clientWidth, tiles: [...w.querySelectorAll('.wp-tile')].every((tile) => { const r = tile.getBoundingClientRect(); return r.left >= b.left && r.right <= b.right }), bar: [...w.querySelectorAll('.storebar > *')].every((el) => { const r = el.getBoundingClientRect(); return r.right <= w.getBoundingClientRect().right }) } }, W)
  check('Wallpapers, on a small screen: nothing runs off the side of the window', slim.fits && slim.tiles && slim.bar, JSON.stringify(slim))
  await t.ctx.close()

  // Updates (the folder for Shrug's LPs) was laid out with the library's classes too. It is a Finder's list now
  // (design/v1, "Updates"): a bar with its name and whose it is, the documents under Funds and SPVs, and a foot
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=updates' })
  p = t.page
  await arrived(p)
  const U = '.wf[data-app="updates"]'
  await p.waitForSelector(`${U} .updbar`, { timeout: 15000 })
  await p.waitForTimeout(1200)
  const laid = (p) => p.evaluate((U) => {
    const w = document.querySelector(U)
    const cs = (sel) => getComputedStyle(w.querySelector(sel))
    const box = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) } }
    const win = box(w)
    const bar = box(w.querySelector('.ss-window__bar'))
    const inside = [...w.querySelectorAll('.updbar > *, .v-empty > *, .upd-row, .upd-note, .upd-foot')].every((el) => { const b = box(el); return b.x >= win.x && b.r <= win.r && b.b <= win.b })
    const list = w.querySelector('.upd-list')
    return { size: `${win.w}x${win.h}`, bar: bar.h, title: `${w.querySelector('.updbar__title').textContent} ${cs('.updbar__title').fontSize} ${cs('.updbar__title').fontWeight}`, chip: w.querySelector('.updbar .v-chip')?.textContent.trim() ?? null, chipAt: w.querySelector('.updbar .v-chip') ? win.r - box(w.querySelector('.updbar .v-chip')).r : null, kept: w.querySelectorAll('.upd-row .upd-kept').length, note: w.querySelector('.upd-note p')?.textContent.trim() ?? null, ways: [...w.querySelectorAll('.upd-note button')].map((b) => b.textContent.trim()).join(' | '), old: w.querySelectorAll('.vip__title, .vip__body, .updates__list').length, said: w.querySelector('.v-empty h3')?.textContent ?? null, tells: w.querySelector('.v-empty p')?.textContent ?? null, rows: w.querySelectorAll('.upd-row').length, heads: [...w.querySelectorAll('.upd h2')].map((h) => h.textContent).join(), row: w.querySelector('.upd-row') ? box(w.querySelector('.upd-row')).h : null, foot: w.querySelector('.upd-foot') ? win.b - box(w.querySelector('.upd-foot')).b : null, scrolls: list ? list.scrollHeight > list.clientHeight : null, inside }
  }, U)
  // (To someone not logged in it is no longer one line and a lock, Dom 27 Nov: the updates are listed, the one
  // written for everyone theirs to open, each of the four for a fund's LPs kept with "LPs only" (30 Nov: the
  // general Shrug Capital Update is the one for everyone, and Updates 1 to 4 are each their own fund's); and under
  // them what the locks mean, with the two ways past them. No chip says Locked, one of the five being open)
  const locked = await laid(p)
  check('Updates, to a visitor: 760 by 540 under a bar 52 tall, with its name at the left of it; the five updates in rows 50 tall, four of them kept for LPs; and under them the line that says what the locks mean, with Log In and the way to enquire', locked.size === '760x540' && locked.bar === 52 && locked.title === 'Updates 13px 700' && locked.chip === null && locked.said === null && locked.rows === 5 && locked.row === 50 && locked.kept === 4 && /^Updates with a lock are for Shrug LPs only\. Log in with your LP email to open yours\.$/.test(locked.note ?? '') && /^Log In \| Enquire/.test(locked.ways) && locked.old === 0 && locked.scrolls === false && locked.inside, JSON.stringify(locked))
  await shot(p, 'updates-locked')
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('lp@example.test')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  // (an address on the list: the six digits are the ones to its inbox, which log nobody in; the sheet then asks
  // for a number, and that number's six digits are what log them in: Dom, 1 Dec. Then the name Shrug has for
  // them, as it is written in; and the desk's word that Updates is unlocked is let go by itself)
  await p.keyboard.type('246810')
  await p.waitForSelector('.account input[type=tel]', { timeout: 8000 })
  await p.keyboard.type('4155550176')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForSelector(`${U} .updbar .v-chip--blue`, { timeout: 8000 })
  await p.waitForTimeout(400)
  await p.locator('.account__go').click()
  await p.waitForSelector('.desk-note', { state: 'detached', timeout: 9000 }).catch(() => {})
  await p.waitForTimeout(1200)
  const opened = await laid(p)
  check('Updates, logged in as an LP: the same bar, saying whose it is at its right; the five updates in rows 50 tall, none kept from them by that line; and its foot along the bottom of the window, nothing scrolling', opened.bar === 52 && opened.chip === 'LP · Shrug 2, 4' && opened.chipAt === 14 && opened.rows === 5 && opened.row === 50 && opened.kept === 0 && opened.note === null && opened.foot === 0 && opened.scrolls === false && opened.said === null && opened.inside, JSON.stringify(opened))
  await shot(p, 'updates-lp')
  check('Updates: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ================= the iPhone
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still&open=chat&at=drops' })
  p = t.page
  await arrived(p)
  const front = '.sb-slot[data-front]'
  await p.waitForSelector(`${front} .chat__thread .ss-bubble`, { timeout: 15000 })
  await p.waitForTimeout(1000)
  const said = await p.evaluate((front) => ({ name: document.querySelector(`${front} .msg-head__name`)?.textContent.trim(), ways: document.querySelectorAll(`${front} .chat__thread button.chat-link`).length, said: document.querySelectorAll(`${front} .chat__thread .ss-bubble`).length }), front)
  // (it was a short thread whose link opened ArtStore: it is one of the group chats now, Dom, 30 Nov)
  check('phone: the Drops conversation is a group chat now, and nothing in it is a way to the store; no app opens by VIP’s old name', said.name === 'Drops' && said.ways === 0 && said.said >= 60 && (await noVip(p)), JSON.stringify(said))
  // The Home Screen: the Dock's four are apps, as the others are (Contacts went to the second page with Dom's phone pass of 3 Dec)
  await A.at(p, null, [])
  const dock = await p.evaluate(() => { const items = [...document.querySelectorAll('.sb-dock > .sb-icon')]; const tile = (el) => { const r = el.querySelector('.sb-icon__tile').getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } }; return { names: items.map((el) => `${el.tagName === 'A' ? 'link' : 'app'} ${el.getAttribute('aria-label').replace(/, \d+ unread$/, '')}`), tiles: items.map(tile), full: document.querySelector('.sb-dock').hasAttribute('data-full'), named: getComputedStyle(items.at(-1).querySelector('.sb-icon__name')).display } })
  const gaps = dock.tiles.slice(1).map((tile, i) => tile.x - dock.tiles[i].x)
  check('phone: the Dock is Messages, Notes, WS and .VIP (Dom, 3 Dec), each an app and none a link out', dock.names.join(' | ') === 'app Messages | app Notes | app WS | app .VIP', dock.names.join(' | '))
  check('phone: its tile is the size of theirs, on their line and as far from the last of them as they are from each other, the four from end to end of the Dock', dock.full && dock.tiles.every((tile) => tile.w === dock.tiles[0].w && tile.h === dock.tiles[0].h && tile.y === dock.tiles[0].y) && Math.max(...gaps) - Math.min(...gaps) <= 1 && dock.named === 'none', JSON.stringify(dock.tiles))
  await shot(p, 'vip-phone-home')
  check('phone: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()
}
