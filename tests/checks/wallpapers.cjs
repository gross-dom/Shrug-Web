// The desk's wallpapers: the picture on the desk, the next one each visit, and Wallpapers, an app of its own since
// 8 Dec (Dom: "Can we build wallpapers as a standalone app, instead of being a folder"): out on the desk among the
// apps, a window in the stores' frame (one bar with its name, every section under a title, the pictures as tiles),
// one picture opened as the whole window, with Set as Wallpaper in the bar, its name and which of how many at its
// foot, and, where the picture is of something a store sells, the one button that leads there ("If an image is
// linked to a product, there should be a singular CTA on the fullscreen page where they can navigate to that
// product"); what it leads to is set in Settings, "Links to". Nothing is offered to download. And the Company
// Wallpapers (Dom, 1 Dec): their section, and the one a desk is given when someone logs in with an address at that
// company. And the phone's Wallpapers ("This app needs to work on iPhone too"): the same shelves, a picture on a
// screen of its own that swipes, and the same button; nothing there to put on the Home Screen. (Dom's three sections
// of pictures are held by desk-apps.cjs. src/apps/Wallpapers.tsx, src/phone/apps/Wallpapers.tsx, src/os/walls.ts)
//   node wallpapers.cjs http://127.0.0.1:4273/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

/** The shelves, in Dom’s order (2 Dec), with how many each has. */
const SHELVES = [['founders-and-quotes', 'Founders and Quotes', 13], ['tech-history', 'Tech History', 17], ['shrug-vault', 'Shrug Vault', 9], ['colorways', 'Colorways', 5], ['company-wallpapers', 'Company Wallpapers', 5]]
/** A wallpaper the desk wears, as opposed to the small copy a tile (and the app’s own icon) is drawn from. */
const LARGE = (path) => (/^\/wallpapers\//.test(path) && !/-small\.webp$/.test(path)) || path === '/wallpaper.webp'

;(async () => {
  const browser = await A.launch()
  const W = '.wf[data-app="wallpapers"]'
  /** The wallpaper on the desk: the layer on top, by its name, and the picture it is drawn from. */
  const onDesk = (p) => p.evaluate(() => { const top = [...document.querySelectorAll('.os__picture')].pop(); return top ? { id: top.dataset.wallpaper, picture: getComputedStyle(top).backgroundImage.replace(/^url\("[^"]*?(\/[^/"]+(?:\/[^/"]+)?)"\)$/, '$1'), layers: document.querySelectorAll('.os__picture').length } : null })
  /** The picture open as the whole window: what it says it is, and what is at its foot and in the bar. */
  const shown = (p) => p.evaluate((W) => { const s = document.querySelector(`${W} .wp-show`); const img = s?.querySelector('.wp-show__pic img'); const set = document.querySelector(`${W} .storebar button.wp-set`); return s ? { says: s.getAttribute('aria-label'), name: s.querySelector('.wp-show__name h2')?.textContent.trim(), count: s.querySelector('.wp-show__count')?.textContent.replace(/\s+/g, ' ').trim(), src: img?.getAttribute('src'), wide: img?.naturalWidth ?? 0, alt: img?.alt, own: s.querySelector('.wp-own__says')?.textContent.replace(/\s+/g, ' ').trim() ?? null, go: s.querySelector('button.wp-go') ? `${s.querySelector('button.wp-go').textContent.trim()}:${s.querySelector('button.wp-go').getAttribute('aria-label')}` : null, set: set ? `${set.textContent.trim()}:${set.getAttribute('aria-pressed')}` : null, back: document.querySelector(`${W} .storebar .storeback`)?.textContent.trim() ?? null, keys: document.activeElement === s, files: document.querySelectorAll(`${W} a[download]`).length } : null }, W)
  /** Waits for the open picture to be drawn. */
  const drawn = (p) => p.locator(`${W} .wp-show__pic img`).evaluate((img) => (img.complete && img.naturalWidth > 0) || new Promise((done) => { img.addEventListener('load', done, { once: true }); setTimeout(done, 8000) })).catch(() => {})

  // ---- the desk as a visit finds it, held still
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1800)
  const first = await onDesk(p)
  check('a visit begins on the first wallpaper, the picture the site has always had', first?.id === 'indigo' && /\/wallpaper\.webp$/.test(first.picture) && first.layers === 1, JSON.stringify(first))
  const desk = await p.evaluate(() => [...document.querySelectorAll('.desk__item')].map((i) => i.getAttribute('aria-label')))
  const icon = await p.evaluate(() => { const el = document.querySelector('[data-desk="wallpapers"]'); return el ? { app: !!el.querySelector('svg.app-icon'), picture: el.querySelector('svg.app-icon image')?.getAttribute('href') ?? null, folder: !!el.querySelector('.folder-icon') || el.hasAttribute('data-folder') } : null })
  // (Updates and Investor Portal were ahead of it in the line until 30 Nov, when Dom put them in the Bench, where Apps is now: the
  // folder that stands by itself in the desk’s corner, after everything in the line. The one-pager is in Apps since 2 Dec: Dom.
  // Wallpapers was a folder, the last of the files in the line, until 8 Dec: it is the first of the apps there now, where it stood)
  check('Wallpapers is out on the desk as an app, with the app’s icon (a wallpaper on its tile) and not a folder’s: the first of the apps in the line, after Portfolio, where the folder stood; Updates, Investor Portal and the one-pager are not out on the desk, and Apps, which they are in, is by itself after the line', !!icon && icon.app && icon.picture === '/wallpapers/indigo-small.webp' && !icon.folder && desk.filter((name) => /^(Updates|Investor Portal|Portfolio|One-pager|Wallpapers|Bench|Apps),/.test(name)).join(' | ') === 'Portfolio, desktop icon | Wallpapers, desktop icon | Apps, desktop icon' && desk.join(' | ') === [...A.DESK.map(([, says]) => says), ...A.UP_LEFT.map(([, says]) => says), A.APPS[1]].join(' | '), JSON.stringify({ icon, desk }))
  check('it is not in the Dock, as it comes', (await p.locator('.dock [data-dock-app="wallpapers"]').count()) === 0)

  // ---- it opens a window in the stores’ frame: the bar, and the shelves
  await p.locator('[data-desk="wallpapers"]').dblclick()
  await p.waitForSelector(`${W}[data-open] .wp-tile`, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(1200)
  const lib = await p.evaluate((W) => {
    const w = document.querySelector(W)
    const ways = [...(w?.querySelectorAll('.wp-shelf[data-section="colorways"] .wp-tile') ?? [])]
    return {
      front: document.querySelector('.wf[data-active]')?.dataset.app,
      title: document.title,
      win: w?.querySelector('.storewin.wpwin') ? 'storewin' : null,
      bar: w?.querySelector('.storebar .storebar__name')?.textContent.trim(),
      end: [...(w?.querySelectorAll('.storebar .wp-end > *') ?? [])].map((el) => `${el.className}:${el.getAttribute('role')}:${el.textContent.trim()}`),
      heads: [...(w?.querySelectorAll('.wp-page > .wp-shelf') ?? [])].map((s) => `${s.dataset.section}:${s.querySelector('h2.wp-head')?.textContent.trim()}:${s.querySelectorAll('ul.wp-grid button.wp-tile').length}`),
      names: ways.map((tile) => tile.querySelector('.wp-tile__name')?.firstChild?.textContent),
      keys: ways.map((tile) => tile.dataset.wall),
      pictures: ways.filter((tile) => /^\/wallpapers\/[a-z]+-small\.webp$/.test(tile.querySelector('.wp-tile__pic img')?.getAttribute('src') ?? '')).length,
      on: [...(w?.querySelectorAll('.wp-tile[data-on]') ?? [])].map((tile) => `${tile.dataset.wall}:${tile.querySelector('.wp-tile__on')?.textContent.trim()}:${tile.querySelector('.wp-tile__name')?.textContent.replace(/\s+/g, ' ').trim()}`),
      auto: w?.querySelector('.wp-auto')?.getAttribute('aria-checked'),
      old: w?.querySelectorAll('.walls-photo, .walls-tile, .walls__head, .walls__grid, .walls-auto, .walls-act, .walls-room, .walls-foot, .vip-look, .vip__head, .vip__title, .vip-tile__cap').length ?? -1,
    }
  }, W)
  check('a double-click on it opens the Wallpapers window, in front, in the stores’ frame: their bar, with its name at the head', lib.front === 'wallpapers' && lib.title === 'Wallpapers · Shrug' && lib.win === 'storewin' && lib.bar === 'Wallpapers' && lib.old === 0, JSON.stringify({ front: lib.front, title: lib.title, win: lib.win, bar: lib.bar, old: lib.old }))
  // (Dom, 2 Dec: "Remove subtitle underneath Wallpapers". It said "Each visit opens on the next one. Open one to keep it on the desktop.")
  check('the bar has Change Each Visit at its end, a switch; and there is no line under the name', lib.end.length === 1 && lib.end[0] === 'wp-auto:switch:Change Each Visit' && !/Each visit opens on the next one/.test(await p.locator(W).innerText()), JSON.stringify(lib.end))
  check('the shelves are in Dom’s order (2 Dec), each under its title with no count: Founders and Quotes, Tech History, Shrug Vault, Colorways, and Company Wallpapers last', lib.heads.join(' | ') === SHELVES.map(([id, title, n]) => `${id}:${title}:${n}`).join(' | '), lib.heads.join(' | '))
  check('Colorways has the five wallpapers, each with its picture and its name, each known by its own name', lib.names.join(' | ') === 'Indigo | Dusk | Ember | Lagoon | Graphite' && lib.keys.join() === 'indigo,dusk,ember,lagoon,graphite' && lib.pictures === 5, JSON.stringify({ names: lib.names, keys: lib.keys, pictures: lib.pictures }))
  check('the one on the desk says so, and the desk is set to change each visit', lib.on.length === 1 && /^indigo:On the Desktop:Indigo, from Colorways, on the desktop now\. Open it\.$/.test(lib.on[0]) && lib.auto === 'true', JSON.stringify({ on: lib.on, auto: lib.auto }))

  // ---- one opened as the whole window: what it is, and what can be done with it
  await p.locator(`${W} .wp-tile[data-wall="lagoon"]`).click()
  await p.waitForTimeout(700)
  await drawn(p)
  const look = await shown(p)
  check('a tile opens its wallpaper as the whole window: it says which it is, of which shelf and of how many, and has the keyboard', !!look && look.says === 'Lagoon, from Colorways. 4 of 5.' && look.name === 'Lagoon' && look.count === 'Colorways · 4 of 5' && look.src === '/wallpapers/lagoon.webp' && look.keys && (await p.locator(`${W} .wp-page`).isHidden()), JSON.stringify(look))
  check('the bar has the way back to the tiles and Set as Wallpaper; nothing in it is offered to download (Dom, 30 Nov); a colorway is of nothing a store sells, so there is no button at its foot', !!look && look.back === 'Back to Wallpapers' && look.set === 'Set as Wallpaper:false' && look.files === 0 && look.own === null && look.go === null && (await p.locator(`${W} .wp-auto`).count()) === 0, JSON.stringify(look))

  // ---- put on the desk, it stays there
  await p.locator(`${W} button.wp-set`).click()
  await p.waitForTimeout(2600)
  const set = { desk: await onDesk(p), act: (await p.locator(`${W} button.wp-set`).innerText()).trim(), pressed: await p.locator(`${W} button.wp-set`).getAttribute('aria-pressed'), kept: await p.evaluate(() => sessionStorage.getItem('shrug:wallpaper')) }
  check('Set as Wallpaper puts it on the desk (the one before it gone from under it), says so, and the desk stops changing each visit', set.desk?.id === 'lagoon' && /\/wallpapers\/lagoon\.webp$/.test(set.desk.picture) && set.desk.layers === 1 && set.act === 'On the Desktop' && set.pressed === 'true' && set.kept === '{"at":3,"auto":false,"picked":null}', JSON.stringify(set))
  await p.keyboard.press('ArrowRight')
  await p.waitForTimeout(400)
  const stepped = await p.locator(`${W} .wp-show`).getAttribute('aria-label')
  await p.keyboard.press('ArrowRight')
  await p.waitForTimeout(400)
  const across = await shown(p)
  await p.keyboard.press('ArrowLeft')
  await p.keyboard.press('ArrowLeft')
  await p.waitForTimeout(400)
  const backAgain = await p.locator(`${W} .wp-show`).getAttribute('aria-label')
  check('the arrows step through them, on from one shelf into the next: after Graphite, the last of the colorways, is Ramp, the first of the companies’; and back', stepped === 'Graphite, from Colorways. 5 of 5.' && across?.says === 'Ramp, from Company Wallpapers. 1 of 5.' && across.count === 'Company Wallpapers · 1 of 5' && across.set === 'Set as Wallpaper:false' && backAgain === 'Lagoon, from Colorways. 4 of 5.', JSON.stringify({ stepped, across, backAgain }))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(500)
  const back = await p.evaluate((W) => ({ look: !!document.querySelector(`${W} .wp-show`), tile: document.activeElement?.dataset.wall, on: [...document.querySelectorAll(`${W} .wp-tile[data-on]`)].map((b) => b.dataset.wall), auto: document.querySelector(`${W} .wp-auto`)?.getAttribute('aria-checked'), bar: document.querySelector(`${W} .storebar__name`)?.textContent.trim() }), W)
  check('Escape goes back to the tiles, the keyboard on the tile that was open, which is the one on the desk; Change Each Visit is off', !back.look && back.tile === 'lagoon' && back.on.join() === 'lagoon' && back.auto === 'false' && back.bar === 'Wallpapers', JSON.stringify(back))
  // (round: on from the last of all is the first, and back from the first is the last)
  await p.locator(`${W} .wp-tile[data-wall="company-wallpapers/founders-fund"]`).click()
  await p.waitForTimeout(500)
  await p.locator(`${W} .wp-round.next`).click()
  await p.waitForTimeout(400)
  const round = await p.locator(`${W} .wp-show`).getAttribute('aria-label')
  await p.locator(`${W} .wp-round.prev`).click()
  await p.waitForTimeout(400)
  const roundBack = await p.locator(`${W} .wp-show`).getAttribute('aria-label')
  const arrows = await p.evaluate((W) => [...document.querySelectorAll(`${W} .wp-show .wp-round`)].map((b) => `${b.className}:${b.getAttribute('aria-label')}`).join(' | '), W)
  check('the round arrows at its sides go round: on from Founders Fund, the last of all, is the first of Founders and Quotes, and back again', round === 'Marc Andreessen, from Founders and Quotes. 1 of 13.' && roundBack === 'Founders Fund, from Company Wallpapers. 5 of 5.' && arrows === 'wp-round prev:Previous wallpaper | wp-round next:Next wallpaper', JSON.stringify({ round, roundBack, arrows }))
  await p.locator(`${W} .storeback`).click()
  await p.waitForTimeout(500)
  check('the way back in the bar goes back to the tiles, the keyboard on the one that was open', (await p.locator(`${W} .wp-show`).count()) === 0 && (await p.evaluate(() => document.activeElement?.dataset.wall)) === 'company-wallpapers/founders-fund')
  const view = () => p.evaluate(() => [...document.querySelectorAll('[data-menu="view"] [data-menu-item]')].map((i) => i.textContent.trim() + (i.getAttribute('aria-checked') === 'true' ? ' ✓' : '')))
  const menu = await view()
  check('the View menu has Next Wallpaper and Change Each Visit (off, now that one was chosen)', menu.join(' | ') === 'Next Wallpaper | Change Each Visit', menu.join(' | '))

  // ---- a reload comes back to it
  await p.reload()
  await p.waitForTimeout(2500)
  const again = { desk: await onDesk(p), kept: await p.evaluate(() => sessionStorage.getItem('shrug:wallpaper')) }
  check('a reload comes back to the wallpaper that was chosen', again.desk?.id === 'lagoon' && again.kept === '{"at":3,"auto":false,"picked":null}', JSON.stringify(again))
  check('no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- a picture of something a store sells leads to it (Dom, 8 Dec). The site is built with each picture of Founders
  // and Quotes leading to Build the Future, the book they are spreads of, in Read; and four of the Vault’s to Workspace
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=wallpapers' })
  p = t.page
  await p.waitForSelector(`${W}[data-open] .wp-tile`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(1200)
  await p.locator(`${W} .wp-tile[data-wall="founders-and-quotes/steve-jobs"]`).click()
  await p.waitForSelector(`${W} .wp-show button.wp-go`, { timeout: 15000 }).catch(() => {})
  await drawn(p)
  const jobs = await shown(p)
  check('a picture of Founders and Quotes has, at its foot, what it is of, Build the Future in Read, and the one button, View', !!jobs && jobs.says === 'Steve Jobs, from Founders and Quotes. 3 of 13.' && jobs.count === 'Founders and Quotes · 3 of 13' && jobs.own === 'Build the Future · Read' && jobs.go === 'View:View Build the Future in Read' && jobs.set === 'Set as Wallpaper:false' && /^Steve Jobs: “You have to be burning with an idea/.test(jobs.alt ?? ''), JSON.stringify(jobs))
  await p.locator(`${W} button.wp-go`).click()
  await p.waitForFunction(() => document.querySelector('.wf[data-active]')?.dataset.app === 'books' && /[?&]open=books&at=build-the-future$/.test(location.search), null, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(800)
  const read = await p.evaluate(() => ({ front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, at: location.search, back: document.querySelector('.wf[data-app="books"] .storeback')?.textContent.trim() ?? null, still: !!document.querySelector('.wf[data-app="wallpapers"][data-open]') }))
  check('View opens Read in front, on that book’s own page (the address names it); Wallpapers stays open behind it', read.front === 'books' && /[?&]open=books&at=build-the-future$/.test(read.at) && read.back === 'Back to Book Store' && read.still, JSON.stringify(read))
  // (back to Wallpapers, brought to the front by its icon on the desk: the picture is open in it still)
  await p.evaluate(() => document.querySelector('[data-desk="wallpapers"]').click())
  await p.waitForTimeout(600)
  await p.evaluate(() => document.querySelector('.wf[data-app="wallpapers"] .wp-show')?.focus())
  await p.keyboard.press('Escape')
  await p.waitForTimeout(400)
  await p.locator(`${W} .wp-tile[data-wall="shrug-vault/the-yellow-chair"]`).click()
  await p.waitForSelector(`${W} .wp-show button.wp-go`, { timeout: 15000 }).catch(() => {})
  const chair = await shown(p)
  await p.locator(`${W} .wp-round.prev`).click()
  await p.waitForTimeout(500)
  const talk = await shown(p)
  await p.locator(`${W} .wp-round.next`).click()
  await p.locator(`${W} .wp-round.next`).click()
  await p.waitForTimeout(500)
  const wall = await shown(p)
  check('a picture of the Vault that is of the chairs has Workspace, in WS; one of the Vault that is of nothing sold has no button', !!chair && chair.says === 'The Yellow Chair, from Shrug Vault. 7 of 9.' && chair.own === 'Workspace · WS' && chair.go === 'View:View Workspace in WS' && talk?.says === 'Five Chairs at Night, from Shrug Vault. 6 of 9.' && talk.own === 'Workspace · WS' && wall?.says === 'The Talk Wall, from Shrug Vault. 8 of 9.' && wall.own === null && wall.go === null, JSON.stringify({ chair, talk, wall }))
  await p.locator(`${W} .wp-round.prev`).click()
  await p.waitForSelector(`${W} .wp-show button.wp-go`, { timeout: 8000 }).catch(() => {})
  await p.locator(`${W} button.wp-go`).click()
  await p.waitForFunction(() => document.querySelector('.wf[data-active]')?.dataset.app === 'workspace', null, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(800)
  const ws = await p.evaluate(() => ({ front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, at: location.search }))
  check('its View opens WS in front, on its front', ws.front === 'workspace' && /[?&]open=workspace/.test(ws.at), JSON.stringify(ws))
  check('no errors', A.realErrors(t.errors.filter((e) => !/requestfailed/.test(e))).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- each visit shows the next one. (A visit is a page opened afresh in the same browser; `?still`, which
  // the rest of these checks are held by, keeps the wallpaper where it was)
  t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  const visit = async (query = 'empty') => {
    const page = await t.ctx.newPage()
    const asked = []
    page.on('request', (r) => { const path = new URL(r.url()).pathname; if (/^\/wallpapers\/[a-z]+\.webp$/.test(path) || path === '/wallpaper.webp') asked.push(path) })
    page.on('pageerror', (e) => t.errors.push('pageerror: ' + String(e)))
    await page.goto(`${BASE}?${query}`, { waitUntil: 'load' })
    await page.waitForTimeout(1800)
    return { page, asked, desk: await onDesk(page) }
  }
  const one = await visit()
  const two = await visit()
  check('the first visit is on the first wallpaper; the next visit is on the next', one.desk?.id === 'indigo' && two.desk?.id === 'dusk', JSON.stringify([one.desk, two.desk]))
  check('a visit asks for its own wallpaper and no other: nothing is shown first and then changed', one.asked.join() === '/wallpaper.webp' && two.asked.join() === '/wallpapers/dusk.webp' && two.desk.layers === 1, JSON.stringify([one.asked, two.asked]))
  const early = await two.page.evaluate(() => [...document.querySelectorAll('link[rel="preload"][as="image"]')].filter((l) => !l.media || matchMedia(l.media).matches).map((l) => l.getAttribute('href')))
  check('and asks for it at once, from the head of the page', early.join() === '/wallpapers/dusk.webp', early.join())
  await two.page.reload({ waitUntil: 'load' })
  await two.page.waitForTimeout(1800)
  const reloaded = await onDesk(two.page)
  check('a reload is the same visit: the same wallpaper', reloaded?.id === 'dusk', JSON.stringify(reloaded))
  const held = await visit('still&empty')
  const three = await visit()
  check('held still, a visit keeps the wallpaper where it was; the visit after it moves on from there', held.desk?.id === 'dusk' && three.desk?.id === 'ember', JSON.stringify([held.desk, three.desk]))
  // one put there by hand stays from visit to visit; the switch sets the desk going again
  await three.page.locator('[data-desk="wallpapers"]').dblclick()
  await three.page.waitForTimeout(900)
  await three.page.locator(`${W} .wp-tile[data-wall="indigo"]`).click()
  await three.page.waitForTimeout(400)
  await three.page.locator(`${W} button.wp-set`).click()
  await three.page.waitForTimeout(2400)
  const four = await visit()
  const five = await visit()
  check('one put on the desk by hand stays, visit after visit', (await onDesk(three.page))?.id === 'indigo' && four.desk?.id === 'indigo' && five.desk?.id === 'indigo', JSON.stringify([four.desk, five.desk]))
  await five.page.locator('[data-desk="wallpapers"]').dblclick()
  await five.page.waitForTimeout(900)
  const sw = five.page.locator(`${W} .wp-auto`)
  const was = { says: (await sw.innerText()).trim(), on: await sw.getAttribute('aria-checked') }
  await sw.click()
  await five.page.waitForTimeout(300)
  const six = await visit()
  check('Change Each Visit, in the window’s bar, sets the desk going again from it', was.says === 'Change Each Visit' && was.on === 'false' && (await sw.getAttribute('aria-checked')) === 'true' && (await onDesk(five.page))?.id === 'indigo' && six.desk?.id === 'dusk', JSON.stringify({ was, six: six.desk }))
  check('no errors', A.realErrors(t.errors.filter((e) => !/requestfailed/.test(e))).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- Company Wallpapers (Dom, 1 Dec): a shelf of the window, the last of them, with one wallpaper for each of
  // Ramp, OpenAI, Anthropic, Anduril and Founders Fund. (Each is a stand-in until Shrug supplies the company’s
  // picture: its name in the site’s type on a plain dark ground, or, for Anduril, the wordmark the repository
  // already has. src/data/company-wallpapers.ts names the companies and their addresses.)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1800)
  const COMPANIES = [['ramp', 'Ramp'], ['openai', 'OpenAI'], ['anthropic', 'Anthropic'], ['anduril', 'Anduril'], ['founders-fund', 'Founders Fund']]
  /** Opens Wallpapers from the desk; and puts its window away. */
  const library = async () => { await p.locator('[data-desk="wallpapers"]').dblclick(); await p.waitForSelector(`${W}[data-open] .wp-tile`, { timeout: 15000 }); await p.waitForTimeout(900) }
  const shut = async () => { await p.locator(`${W} button[aria-label^="Close"]`).click(); await p.waitForTimeout(500) }
  /** Waits until the desk is wearing a wallpaper, by its name among the desk’s pictures (one fades in over the last once it has arrived). */
  const wears = (id) => p.waitForFunction((id) => { const all = document.querySelectorAll('.os__picture'); return all.length === 1 && all[0].dataset.wallpaper === id }, id, { timeout: 15000 }).catch(() => {})
  const kept = () => p.evaluate(() => localStorage.getItem('shrug:wallpaper'))
  await library()
  const section = await p.evaluate(async (W) => {
    const w = document.querySelector(W)
    const shelf = w.querySelector('.wp-shelf[data-section="company-wallpapers"]')
    const tiles = [...shelf.querySelectorAll('.wp-tile')]
    // (a tile’s picture is asked for as it nears the window’s foot: the shelf is brought into view, and each is waited for)
    shelf.scrollIntoView({ block: 'center' })
    await Promise.all(tiles.map((tile) => { const img = tile.querySelector('img'); return img.complete && img.naturalWidth ? null : new Promise((done) => { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); setTimeout(done, 8000) }) }))
    return {
      last: [...w.querySelectorAll('.wp-shelf')].pop().dataset.section,
      head: shelf.querySelector('h2.wp-head')?.textContent.trim(),
      tiles: tiles.map((tile) => `${tile.dataset.wall}:${tile.querySelector('.wp-tile__name').firstChild.textContent.trim()}`).join(' | '),
      pictures: tiles.map((tile) => { const img = tile.querySelector('img'); return `${img.getAttribute('src')}:${img.naturalWidth}` }).join(' | '),
      says: tiles[0].querySelector('.wp-tile__name').textContent.replace(/\s+/g, ' ').trim(),
      marked: shelf.querySelectorAll('.wp-tile[data-on]').length,
      ways: [...w.querySelectorAll('.wp-tile[data-on]')].map((b) => b.dataset.wall).join(),
    }
  }, W)
  check('Company Wallpapers is the last shelf, and has Ramp, OpenAI, Anthropic, Anduril and Founders Fund, in that order, each with its name and its picture; none of them is on the desk, which is on a colorway still', section.last === 'company-wallpapers' && section.head === 'Company Wallpapers' && section.tiles === COMPANIES.map(([id, name]) => `company-wallpapers/${id}:${name}`).join(' | ') && section.pictures === COMPANIES.map(([id]) => `/wallpapers/sections/company-wallpapers/${id}-small.webp:640`).join(' | ') && section.says === 'Ramp, from Company Wallpapers. Open it.' && section.marked === 0 && section.ways === 'indigo', JSON.stringify(section))
  const opened = []
  for (const [id, name] of COMPANIES) {
    await p.locator(`${W} .wp-tile[data-wall="company-wallpapers/${id}"]`).click()
    await p.waitForSelector(`${W} .wp-show .wp-show__pic img`, { timeout: 8000 })
    await drawn(p)
    const big = await shown(p)
    await p.locator(`${W} button.wp-set`).click()
    await wears(`company-wallpapers/${id}`)
    const put = { desk: await onDesk(p), set: (await shown(p))?.set }
    await p.keyboard.press('Escape')
    await p.waitForTimeout(350)
    const grid = await p.evaluate((W) => ({ look: !!document.querySelector(`${W} .wp-show`), marked: [...document.querySelectorAll(`${W} .wp-tile[data-on]`)].map((tile) => tile.dataset.wall).join() }), W)
    opened.push({ id, name, big, put, grid })
  }
  const n = (id) => COMPANIES.findIndex(([c]) => c === id) + 1
  const large = opened.filter(({ id, name, big }) => !!big && big.says === `${name}, from Company Wallpapers. ${n(id)} of 5.` && big.name === name && big.count === `Company Wallpapers · ${n(id)} of 5` && big.src === `/wallpapers/sections/company-wallpapers/${id}.webp` && big.wide >= 1200 && big.alt === name && big.files === 0 && big.keys && big.set === 'Set as Wallpaper:false' && big.own === null)
  check('each of the five opens as the whole window: which of its shelf it is and its name, its own picture, the keyboard on it, Set as Wallpaper, no button to a store and nothing to download', large.length === 5, JSON.stringify(opened.filter((o) => !large.includes(o)).map((o) => o.big)))
  const worn = opened.filter(({ id, put, grid }) => put.desk?.id === `company-wallpapers/${id}` && put.desk.picture === `/company-wallpapers/${id}.webp` && put.desk.layers === 1 && put.set === 'On the Desktop:true' && !grid.look && grid.marked === `company-wallpapers/${id}`)
  check('and each can be set: it is on the desk, its button says so, and back at the tiles its tile is the one marked and no colorway is', worn.length === 5, JSON.stringify(opened.filter((o) => !worn.includes(o)).map((o) => ({ put: o.put, grid: o.grid }))))
  // (nothing chosen by hand from here: the desk is told to change each visit again, and is back on its colorway)
  await p.locator(`${W} .wp-auto`).click()
  await wears('indigo')
  await shut()
  check('Change Each Visit takes the company’s wallpaper off the desk again: the colorway it was on is back', (await onDesk(p))?.id === 'indigo' && (await kept()) === '{"at":0,"auto":true,"picked":null}', JSON.stringify({ desk: await onDesk(p), kept: await kept() }))

  // ---- the default by email (Dom, 1 Dec: "company wallpapers that we can default to if a user logs in/ signs-up
  // with a company email"). Someone who logs in with an address at one of those companies finds its wallpaper on
  // their desk; anyone else’s desk is as it was; a wallpaper chosen by hand is kept; and logging out takes off
  // what logging in put there. (The demo logs anyone in: any six digits but 000000. One account to a number.)
  const logIn = async (email, phone, name) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account input[type=email]').fill(email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    // (every address is proved by its inbox before a number is asked for, at a company on Shrug’s list or not:
    // Dom, 1 Dec. account.cjs, access.cjs)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(name); await p.locator('.account__go').click(); await p.waitForTimeout(1800)
  }
  /** (someone who has been here before: their email, and the code) */
  const logInAgain = async (email) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account input[type=email]').fill(email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1800)
  }
  const logOut = async () => {
    if (!(await p.locator('.account').count())) await p.locator('.menubar__login').click()
    await p.locator('.account__row', { hasText: 'Log Out' }).click()
    await p.waitForTimeout(1000)
  }
  const bar = () => p.evaluate(() => [...document.querySelector('.menubar__login').childNodes].filter((node) => node.nodeType === 3).map((node) => node.textContent).join('').trim())

  await logIn('casey@ramp.com', '4155550141', 'Casey Park')
  await wears('company-wallpapers/ramp')
  const ramp = { bar: await bar(), desk: await onDesk(p), kept: await kept() }
  check('someone who signs up with an address at Ramp finds Ramp’s wallpaper on their desk, in the colorway’s place', ramp.bar === 'Casey' && ramp.desk?.id === 'company-wallpapers/ramp' && ramp.desk.picture === '/company-wallpapers/ramp.webp' && ramp.desk.layers === 1, JSON.stringify(ramp))
  // (who they are, as this browser keeps it: a phone is shown the same person, further down)
  const casey = await p.evaluate(() => ({ account: localStorage.getItem('shrug:account-demo.v2'), store: localStorage.getItem('shrugdemo.v1') }))
  if (await p.locator('.account').count()) await p.keyboard.press('Escape')
  await library()
  const given = await p.evaluate((W) => ({ marked: [...document.querySelectorAll(`${W} .wp-tile[data-on]`)].map((tile) => tile.querySelector('.wp-tile__name').textContent.replace(/\s+/g, ' ').trim()).join(' | '), keys: [...document.querySelectorAll(`${W} .wp-tile[data-on]`)].map((tile) => tile.dataset.wall).join(), auto: document.querySelector(`${W} .wp-auto`).getAttribute('aria-checked') }), W)
  check('the Wallpapers window says so: Ramp’s tile is the one on the desktop, and the desk is not changing each visit', given.marked === 'Ramp, from Company Wallpapers, on the desktop now. Open it.' && given.keys === 'company-wallpapers/ramp' && given.auto === 'false', JSON.stringify(given))
  await shut()
  const wanted = []
  // (what the desk wears: the small copy of Indigo that the Wallpapers icon is drawn from is not a wallpaper on the desk)
  p.on('request', (r) => { const path = new URL(r.url()).pathname; if (LARGE(path)) wanted.push(path) })
  await p.reload({ waitUntil: 'load' })
  await p.waitForTimeout(2500)
  const ahead = await p.evaluate(() => [...document.querySelectorAll('link[rel="preload"][as="image"]')].filter((l) => !l.media || matchMedia(l.media).matches).map((l) => l.getAttribute('href')).join())
  check('a reload keeps it, and asks for it at once and for no other: no colorway is shown first', (await onDesk(p))?.id === 'company-wallpapers/ramp' && (await onDesk(p)).layers === 1 && ahead === '/wallpapers/sections/company-wallpapers/ramp.webp' && wanted.join() === '/wallpapers/sections/company-wallpapers/ramp.webp' && (await bar()) === 'Casey', JSON.stringify({ desk: await onDesk(p), ahead, wanted }))
  await logOut()
  await wears('indigo')
  check('logged out, the desk goes back to what it was doing: the colorway it was on, changing each visit', (await bar()) === 'Log In' && (await onDesk(p))?.id === 'indigo' && (await kept()) === '{"at":0,"auto":true,"picked":null}', JSON.stringify({ desk: await onDesk(p), kept: await kept() }))

  await logIn('riley@example.test', '4155550142', 'Riley Chen')
  await p.waitForTimeout(1500)
  check('someone with an address anywhere else is given nothing: their desk is as it was', (await bar()) === 'Riley' && (await onDesk(p))?.id === 'indigo' && (await kept()) === '{"at":0,"auto":true,"picked":null}', JSON.stringify({ desk: await onDesk(p), kept: await kept() }))
  await logOut()

  // (the company is known by what follows the @, in whatever case it is typed)
  await logIn('Lee@FoundersFund.com', '4155550143', 'Lee Moreno')
  await wears('company-wallpapers/founders-fund')
  const fund = await onDesk(p)
  if (await p.locator('.account').count()) await p.keyboard.press('Escape')
  await library()
  await p.locator(`${W} .wp-tile[data-wall="ember"]`).click()
  await p.waitForTimeout(400)
  await p.locator(`${W} button.wp-set`).click()
  await wears('ember')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  await shut()
  const chose = await onDesk(p)
  await logOut()
  await p.waitForTimeout(1500)
  check('an address at Founders Fund has Founders Fund’s; and a wallpaper they then choose by hand takes its place and is kept when they log out', fund?.id === 'company-wallpapers/founders-fund' && chose?.id === 'ember' && (await bar()) === 'Log In' && (await onDesk(p))?.id === 'ember' && (await kept()) === '{"at":2,"auto":false,"picked":null}', JSON.stringify({ fund, chose, desk: await onDesk(p), kept: await kept() }))
  await logInAgain('casey@ramp.com')
  await p.waitForTimeout(1500)
  const theirs = { bar: await bar(), desk: await onDesk(p) }
  await logOut()
  await p.waitForTimeout(1200)
  check('a desk that wears a wallpaper chosen by hand keeps it when someone at Ramp logs in, and when they log out', theirs.bar === 'Casey' && theirs.desk?.id === 'ember' && (await onDesk(p))?.id === 'ember' && (await kept()) === '{"at":2,"auto":false,"picked":null}', JSON.stringify({ theirs, desk: await onDesk(p), kept: await kept() }))
  check('no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- Settings, Wallpapers, a picture: "Links to", what it leads to (Dom, 8 Dec). A chooser of the stores’
  // things, each under its store, and None; what is chosen is what the button at the picture’s foot leads to.
  // (team@example.com is one of Shrug’s team in the demo, who has Settings)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1500)
  const S = '.wf[data-app="admin"]'
  const ITEM = `${S} [data-sets-pane="item"]`
  const LIST = (id) => `${S} [data-sets-list="${id}"]`
  await logIn('team@example.com', '4155550161', 'Tess Team')
  if (!(await p.locator('.account').count())) await p.locator('.menubar__login').click()
  await p.waitForTimeout(350)
  await p.locator('.account__row', { hasText: 'Open Settings' }).click()
  await p.waitForSelector(`${S}[data-open] [data-sets-pane="apps"]`, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(900)
  await p.locator(`${S} [data-sets-go="wallpapers"]`).click(); await p.waitForTimeout(500)
  // (the pictures are listed inside their sections: the first, Founders and Quotes, is opened out, and its first picture opened)
  await p.locator(`${LIST('wallpapers.sections')} [data-sets-item] [data-sets-fold]`).first().click()
  await p.waitForSelector(LIST('wallpapers.pictures'), { timeout: 5000 }).catch(() => {})
  await p.waitForTimeout(300)
  await p.locator(`${LIST('wallpapers.pictures')} [data-sets-item] .sets-item__open`).first().click()
  await p.waitForSelector(`${ITEM} [data-sets-field="product"]`, { timeout: 8000 }).catch(() => {})
  // (what the stores sell is asked for as the field is drawn)
  await p.waitForFunction((ITEM) => !!document.querySelector(`${ITEM} [data-sets-field="product"] optgroup[label="Read"]`), ITEM, { timeout: 30000 }).catch(() => {})
  const links = await p.evaluate((ITEM) => {
    const sel = document.querySelector(`${ITEM} [data-sets-field="product"]`)
    if (!sel) return null
    const row = sel.closest('.sets-field')
    return {
      title: document.querySelector(`${ITEM} [data-sets-field="title"]`)?.value,
      tag: sel.tagName,
      name: row?.querySelector('.sets-row__name')?.textContent.trim(),
      labelled: document.getElementById(sel.getAttribute('aria-labelledby'))?.textContent.trim(),
      value: sel.value,
      says: row?.querySelector('.sets-pop__says')?.textContent.trim(),
      first: sel.options[0] ? `${sel.options[0].value}:${sel.options[0].textContent}` : null,
      groups: [...sel.querySelectorAll('optgroup')].map((g) => ({ store: g.label, names: [...g.querySelectorAll('option')].map((o) => o.value) })),
      loose: [...sel.children].filter((el) => el.tagName === 'OPTION').map((o) => o.textContent),
    }
  }, ITEM)
  const group = (store) => links?.groups.find((g) => g.store === store)?.names ?? []
  check('Settings: a picture of Wallpapers has “Links to”, a chooser and not words to type, set as it was built: Marc Andreessen, of Founders and Quotes, is of Build the Future', !!links && links.title === 'Marc Andreessen' && links.tag === 'SELECT' && links.name === 'Links to' && links.labelled === 'Links to' && links.value === 'Build the Future' && links.says === 'Build the Future', JSON.stringify(links))
  check('…it offers None first, and then the stores’ things, each under its store: Read’s books, Own’s pieces, and WS, the chairs as a whole first', !!links && links.first === ':None' && links.loose.join() === 'None' && links.groups.map((g) => g.store).join() === 'Read,Own,WS' && group('Read').includes('Build the Future') && group('Read').includes('Chromatic') && group('Own').length > 0 && group('WS')[0] === 'Workspace' && group('WS').length > 1, JSON.stringify(links?.groups.map((g) => `${g.store}: ${g.names.slice(0, 4).join(', ')} (${g.names.length})`)))
  await p.locator(`${ITEM} [data-sets-field="product"]`).selectOption('')
  await p.waitForTimeout(400)
  const none = await p.evaluate((ITEM) => document.querySelector(`${ITEM} [data-sets-field="product"]`)?.closest('.sets-pop')?.querySelector('.sets-pop__says')?.textContent.trim(), ITEM)
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForTimeout(400)
  await p.locator(`${S} [data-sets-unsaved] button`, { hasText: 'Save' }).click(); await p.waitForTimeout(1200)
  const stored = await p.evaluate(() => localStorage.getItem('shrug:content.v1'))
  const saved = JSON.parse(stored || 'null')?.saved?.['wallpapers.pictures'] ?? []
  check('…set to None and saved, it is kept so', none === 'None' && saved.find((one) => one.title === 'Marc Andreessen')?.product === '' && saved.find((one) => one.title === 'Steve Jobs')?.product === 'Build the Future', JSON.stringify({ none, marc: saved.find((one) => one.title === 'Marc Andreessen')?.product }))
  check('Settings: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()
  // (a visitor is shown what was saved: that picture has no button now, and the one after it still has)
  t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  await t.ctx.addInitScript((value) => { if (!localStorage.getItem('shrug:content.v1')) localStorage.setItem('shrug:content.v1', value) }, stored)
  p = t.page
  await p.goto(`${BASE}?still&empty&open=wallpapers`, { waitUntil: 'load', timeout: 90000 })
  await p.waitForSelector(`${W}[data-open] .wp-tile`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(1200)
  await p.locator(`${W} .wp-tile[data-wall="founders-and-quotes/marc-andreessen"]`).click()
  await p.waitForTimeout(400)
  await p.locator(`${W} .wp-round.next`).click()
  await p.waitForSelector(`${W} .wp-show button.wp-go`, { timeout: 15000 }).catch(() => {})
  const naval = await shown(p)
  await p.locator(`${W} .wp-round.prev`).click()
  await p.waitForTimeout(600)
  const marc = await shown(p)
  check('…and in Wallpapers that picture has no button now, while the next of its shelf still leads to Build the Future', marc?.says === 'Marc Andreessen, from Founders and Quotes. 1 of 13.' && marc.own === null && marc.go === null && naval?.says === 'Naval Ravikant, from Founders and Quotes. 2 of 13.' && naval.own === 'Build the Future · Read', JSON.stringify({ marc, naval }))
  check('no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- a link opens the window
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&open=wallpapers' })
  p = t.page
  await p.waitForTimeout(2500)
  const linked = await p.evaluate(() => ({ front: document.querySelector('.wf[data-active]')?.dataset.app, address: location.search }))
  check('?open=wallpapers opens the Wallpapers window', linked.front === 'wallpapers' && /open=wallpapers/.test(linked.address), JSON.stringify(linked))
  await t.ctx.close()

  // ---- the phone. Its Home Screen alone fetches none of the desktop’s wallpapers: the Wallpapers icon, on the second
  // page, is drawn from the small copy of Indigo, and that is all
  t = await A.open(browser, { device: 'iphone', base: BASE, goto: false })
  p = t.page
  let fetched = []
  p.on('request', (r) => { const path = new URL(r.url()).pathname; if (/^\/wallpapers\//.test(path) || path === '/wallpaper.webp') fetched.push(path) })
  await p.goto(`${BASE}?still`)
  await p.waitForTimeout(3500)
  const home = await p.evaluate(() => ({ app: document.querySelector('.sb-slot[data-front]')?.dataset.app ?? null, windows: document.querySelectorAll('.wf').length, second: [...document.querySelectorAll('.sb-page[data-page="1"] .sb-grid > .sb-icon')].map((i) => i.getAttribute('aria-label')) }))
  check('on a phone, the Home Screen’s second page has Wallpapers, the last of its six', home.app === null && home.windows === 0 && home.second.length === 6 && /^Wallpapers/.test(home.second[5] ?? ''), JSON.stringify(home))
  check('and the Home Screen fetches none of the desktop’s wallpapers (the icon’s small picture apart)', fetched.filter((path) => path !== '/wallpapers/indigo-small.webp').length === 0, fetched.join(' '))
  check('no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ?open=wallpapers opens the phone’s Wallpapers (it opened nothing, before it was an app)
  t = await A.open(browser, { device: 'iphone', base: BASE, goto: false })
  p = t.page
  fetched = []
  p.on('request', (r) => { const path = new URL(r.url()).pathname; if (/^\/wallpapers\//.test(path) || path === '/wallpaper.webp') fetched.push(path) })
  await p.goto(`${BASE}?still&open=wallpapers`)
  const APP = '.sb-slot[data-front][data-app="wallpapers"]'
  await p.waitForSelector(`${APP} .wpi .wpi-tile`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(1500)
  const shelves = await p.evaluate((APP) => {
    const s = document.querySelector(`${APP} .wpi`)
    return s ? {
      title: s.querySelector('.ios-large')?.textContent.trim(),
      heads: [...s.querySelectorAll('section[data-section]')].map((sec) => `${sec.dataset.section}:${sec.querySelector('h2.st-sub')?.textContent.trim()}:${sec.querySelectorAll('button.wpi-tile[data-wall]').length}`),
      first: s.querySelector('button.wpi-tile')?.dataset.wall,
      set: /Set as Wallpaper/.test(s.textContent),
    } : null
  }, APP)
  check('on a phone ?open=wallpapers opens Wallpapers: its large title, then the same shelves as the desk’s, in the same order, the same pictures in each', !!shelves && shelves.title === 'Wallpapers' && shelves.heads.join(' | ') === SHELVES.map(([id, title, n]) => `${id}:${title}:${n}`).join(' | ') && shelves.first === 'founders-and-quotes/marc-andreessen' && !shelves.set, JSON.stringify(shelves))
  check('and fetches no wallpaper the size of a desk to show them: only their small copies', fetched.filter(LARGE).length === 0, fetched.filter(LARGE).join(' '))
  const phoneShow = (p) => p.evaluate(() => { const s = [...document.querySelectorAll('.sb-slot[data-front] .wpi-show')].pop(); return s ? { tone: s.dataset.tone, wall: s.querySelector('.wpi-stage')?.dataset.wall, count: s.querySelector('.wpi-foot__count')?.textContent.replace(/\s+/g, ' ').trim(), alt: s.querySelector('.wpi-stage img')?.alt ?? null, own: s.querySelector('.wpi-own__says')?.textContent.replace(/\s+/g, ' ').trim() ?? null, go: s.querySelector('button.wpi-go') ? `${s.querySelector('button.wpi-go').textContent.trim()}:${s.querySelector('button.wpi-go').getAttribute('aria-label')}` : null, arrows: [...s.querySelectorAll('.wpi-round')].map((b) => b.getAttribute('aria-label')).join(), set: /Set as Wallpaper/.test(s.textContent) } : null })
  await p.locator(`${APP} button.wpi-tile[data-wall="founders-and-quotes/steve-jobs"]`).tap()
  await p.waitForSelector(`${APP} .wpi-show .wpi-go`, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(700)
  const big = await phoneShow(p)
  check('a tile opens its picture on a dark screen of its own, with its shelf and which of how many, the arrows, and what it is of with the one button, View; and nothing to put on the Home Screen', !!big && big.tone === 'dark' && big.wall === 'founders-and-quotes/steve-jobs' && big.count === 'Founders and Quotes · 3 of 13' && big.own === 'Build the Future · Read' && big.go === 'View:View Build the Future in Read' && big.arrows === 'Previous wallpaper,Next wallpaper' && !big.set && (await A.state(p)).place?.stack.join() === 'w:founders-and-quotes/steve-jobs', JSON.stringify(big))
  await p.locator(`${APP} .wpi-show .wpi-round.next`).tap()
  await p.waitForTimeout(500)
  const next = await phoneShow(p)
  const stage = await p.locator(`${APP} .wpi-show .wpi-stage`).boundingBox()
  const picBox = await p.locator(`${APP} .wpi-show .wpi-stage__pic`).first().boundingBox()
  const arrowBoxes = [await p.locator(`${APP} .wpi-show .wpi-round.prev`).boundingBox(), await p.locator(`${APP} .wpi-show .wpi-round.next`).boundingBox()]
  check('the arrows stand under the picture, one each side of the count, and never over it', !!picBox && arrowBoxes.every((b) => !!b && b.y >= picBox.y + picBox.height - 1) && arrowBoxes[0].x < arrowBoxes[1].x, JSON.stringify({ picture: picBox && [Math.round(picBox.y), Math.round(picBox.y + picBox.height)], arrows: arrowBoxes.map((b) => b && [Math.round(b.x), Math.round(b.y)]) }))
  const swipe = async (dx) => {
    const y = Math.round(stage.y + stage.height / 2)
    const x0 = Math.round(stage.x + stage.width / 2 - dx / 2)
    const pt = (x) => [{ x, y, id: 1, radiusX: 12, radiusY: 12, force: 1 }]
    await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x0) })
    for (let i = 1; i <= 8; i++) { await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(Math.round(x0 + (dx * i) / 8)) }); await p.waitForTimeout(25) }
    await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await p.waitForTimeout(500)
  }
  await swipe(-160)
  const swiped = await phoneShow(p)
  await swipe(160)
  const swipedBack = await phoneShow(p)
  check('the arrow steps on, and a swipe to the left steps on, and to the right back', next?.wall === 'founders-and-quotes/jessica-livingston' && next.count === 'Founders and Quotes · 4 of 13' && swiped?.wall === 'founders-and-quotes/paul-graham' && swiped.count === 'Founders and Quotes · 5 of 13' && swipedBack?.wall === 'founders-and-quotes/jessica-livingston', JSON.stringify({ next: next?.wall, swiped: swiped?.wall, swipedBack: swipedBack?.wall }))
  for (let i = 0; i < 4; i++) { await p.locator(`${APP} .wpi-show .wpi-round.prev`).tap(); await p.waitForTimeout(250) }
  await p.waitForTimeout(300)
  const wrapped = await phoneShow(p)
  check('back from the first of all is the last of all, Founders Fund, which leads to no store', wrapped?.wall === 'company-wallpapers/founders-fund' && wrapped.count === 'Company Wallpapers · 5 of 5' && wrapped.own === null && wrapped.go === null, JSON.stringify(wrapped))
  await A.at(p, 'wallpapers', ['w:indigo'])
  const way = await phoneShow(p)
  await A.at(p, 'wallpapers', ['w:shrug-vault/the-yellow-chair'])
  await p.waitForSelector(`${APP} .wpi-show .wpi-go`, { timeout: 10000 }).catch(() => {})
  const vault = await phoneShow(p)
  check('a colorway has no button; a picture of the Vault’s chairs has Workspace, in WS', way?.wall === 'indigo' && way.count === 'Colorways · 1 of 5' && way.own === null && way.go === null && vault?.wall === 'shrug-vault/the-yellow-chair' && vault.own === 'Workspace · WS' && vault.go === 'View:View Workspace in WS', JSON.stringify({ way, vault }))
  await p.locator(`${APP} .wpi-show .wpi-go`).tap()
  await p.waitForTimeout(1800)
  const chairs = await A.state(p)
  check('its View opens WS', chairs.front === 'workspace' && chairs.place?.app === 'workspace', JSON.stringify(chairs))
  await A.at(p, 'wallpapers', ['w:founders-and-quotes/steve-jobs'])
  await p.waitForSelector('.sb-slot[data-front][data-app="wallpapers"] .wpi-show .wpi-go', { timeout: 10000 }).catch(() => {})
  await p.locator('.sb-slot[data-front][data-app="wallpapers"] .wpi-show .wpi-go').tap()
  await p.waitForTimeout(2000)
  const book = await A.state(p)
  const bookPage = await p.evaluate(() => document.querySelector('.sb-slot[data-front]')?.textContent.includes('Build the Future'))
  check('and Build the Future’s View opens Read on that book’s own page', book.front === 'books' && book.place?.app === 'books' && book.place.stack.join() === 'b:build-the-future' && bookPage, JSON.stringify({ book, bookPage }))
  check('no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- a phone on its side: the picture is clear of its own words (they were printed straight across it: there is no
  // room under a picture there, and they stand beside it)
  t = await A.open(browser, { device: 'iphone-land', base: BASE, query: 'still&open=wallpapers' })
  p = t.page
  await p.waitForSelector(`${APP} button.wpi-tile`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  await p.locator(`${APP} button.wpi-tile[data-wall="founders-and-quotes/marc-andreessen"]`).tap()
  await p.waitForSelector(`${APP} .wpi-show .wpi-go`, { timeout: 15000 }).catch(() => {})
  await p.waitForFunction((sel) => { const i = document.querySelector(sel); return !!i && i.complete && i.naturalWidth > 0 }, `${APP} .wpi-show .wpi-stage__pic`, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(700)
  const lain = await p.evaluate((APP) => {
    const box = (q) => { const r = document.querySelector(`${APP} .wpi-show ${q}`)?.getBoundingClientRect(); return r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null }
    const says = document.querySelector(`${APP} .wpi-show .wpi-own__says`)
    return { picture: box('.wpi-stage__pic'), words: [box('.wpi-foot__count'), box('.wpi-own__says'), box('.wpi-go'), box('.wpi-round.prev'), box('.wpi-round.next'), box('.ios-bar button')], cut: says ? says.scrollWidth > says.clientWidth : null, screen: [innerWidth, innerHeight] }
  }, APP)
  const [l0, t0, r0, b0] = lain.picture ?? [0, 0, 0, 0]
  check('a phone on its side: the picture is whole on the screen, and its caption, the arrows, what it is of and View all stand clear of it', !!lain.picture && l0 >= 0 && t0 >= 0 && r0 <= lain.screen[0] && b0 <= lain.screen[1] && b0 - t0 > 200 && Math.abs((r0 - l0) / (b0 - t0) - 16 / 9) < 0.03 && lain.words.every((w) => !!w && (w[0] >= r0 || w[2] <= l0 || w[1] >= b0 || w[3] <= t0) && w[0] >= 0 && w[1] >= 0 && w[2] <= lain.screen[0] && w[3] <= lain.screen[1]) && lain.cut === false, JSON.stringify(lain))
  await t.ctx.close()

  // ---- the company’s wallpaper is the desktop’s: the same person on a phone (logged in, as this browser keeps
  // them) is shown the phone’s own wallpaper, none of the desk’s is fetched, and nothing is put by for the desk
  t = await A.open(browser, { device: 'iphone', base: BASE, goto: false })
  p = t.page
  await t.ctx.addInitScript((casey) => { if (!localStorage.getItem('shrug:account-demo.v2')) { localStorage.setItem('shrug:account-demo.v2', casey.account); if (casey.store) localStorage.setItem('shrugdemo.v1', casey.store) } }, casey)
  const pocket = []
  p.on('request', (r) => { const path = new URL(r.url()).pathname; if (LARGE(path)) pocket.push(path) })
  await p.goto(`${BASE}?still&open=vip`)
  // (the phone’s .VIP opens on its store since 3 Dec: someone it knows has Settings in its bar, where a visitor has Log In)
  await p.waitForSelector('.sb-slot[data-front][data-app="myvip"] .ios-bar button', { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(2500)
  const handheld = await p.evaluate(() => ({ app: document.querySelector('.sb-slot[data-front]')?.dataset.app ?? null, member: !!document.querySelector('.sb-slot[data-front][data-app="myvip"] .ios-bar button[aria-label="Your account"]') && !document.querySelector('.sb-slot[data-front][data-app="myvip"] .ios-bar button[aria-label="Log In"]'), kept: localStorage.getItem('shrug:wallpaper'), tab: sessionStorage.getItem('shrug:wallpaper') }))
  check('on a phone, someone at Ramp who is logged in is not given it: .VIP knows them, none of the desktop’s wallpapers is fetched, and nothing is kept for the desk', handheld.app === 'myvip' && handheld.member && pocket.length === 0 && handheld.kept === null && handheld.tab === '{"at":0,"auto":true,"picked":null}', JSON.stringify({ handheld, pocket }))
  check('no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'ALL PASS')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
