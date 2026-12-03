// The desk's wallpapers: the picture on the desk, the next one each visit, and the Wallpapers folder on the desk
// (a photo library of them: one opened large can be put on the desk; nothing is offered to download). And the
// Company Wallpapers (Dom, 1 Dec): their section of the window, and the one a desk is given when someone logs
// in with an address at that company. (Dom's three sections of pictures are held by desk-apps.cjs.)
//   node wallpapers.cjs http://127.0.0.1:4273/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  const W = '.wf[data-app="wallpapers"]'
  /** The wallpaper on the desk: the layer on top, by its name, and the picture it is drawn from. */
  const onDesk = (p) => p.evaluate(() => { const top = [...document.querySelectorAll('.os__picture')].pop(); return top ? { id: top.dataset.wallpaper, picture: getComputedStyle(top).backgroundImage.replace(/^url\("[^"]*?(\/[^/"]+(?:\/[^/"]+)?)"\)$/, '$1'), layers: document.querySelectorAll('.os__picture').length } : null })

  // ---- the desk as a visit finds it, held still
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1800)
  const first = await onDesk(p)
  check('a visit begins on the first wallpaper, the picture the site has always had', first?.id === 'indigo' && /\/wallpaper\.webp$/.test(first.picture) && first.layers === 1, JSON.stringify(first))
  const desk = await p.evaluate(() => [...document.querySelectorAll('.desk__item')].map((i) => i.getAttribute('aria-label')))
  // (Updates and Investor Portal were ahead of it in the line until 30 Nov, when Dom put them in the Bench, where Apps is now: the
  // folder that stands by itself in the desk's corner, after everything in the line)
  // (the one-pager, which was between them, is in Apps since 2 Dec: Dom)
  check('the desk has a Wallpapers folder, the last of the files in its line: after Portfolio, and before the apps; Updates, Investor Portal and the one-pager are not out on the desk, and Apps, which they are in, is by itself after the line', desk.filter((name) => /^(Updates|Investor Portal|Portfolio|One-pager|Wallpapers|Bench|Apps),/.test(name)).join(' | ') === 'Portfolio, desktop icon | Wallpapers, desktop icon | Apps, desktop icon' && desk.join(' | ') === [...A.DESK.map(([, says]) => says), ...A.UP_LEFT.map(([, says]) => says), A.APPS[1]].join(' | '), desk.join(' | '))
  check('it is not in the Dock', (await p.locator('.dock [data-dock-app="wallpapers"]').count()) === 0)

  // ---- the folder opens a photo library of them
  await p.locator('[data-desk="wallpapers"]').dblclick()
  await p.waitForTimeout(1200)
  const lib = await p.evaluate((W) => {
    const w = document.querySelector(W)
    const tiles = [...(w?.querySelectorAll('.walls-tile') ?? [])]
    return {
      front: document.querySelector('.wf[data-active]')?.dataset.app,
      title: document.title,
      heading: w?.querySelector('.vip__title')?.textContent,
      underHeading: [...(w?.querySelectorAll('.vip__head > :not(.vip__title)') ?? [])].map((el) => el.textContent.trim()),
      names: tiles.map((tile) => tile.querySelector('.vip-tile__cap b')?.firstChild?.textContent),
      pictures: tiles.filter((tile) => /^\/wallpapers\/[a-z]+-small\.webp$/.test(tile.querySelector('img')?.getAttribute('src') ?? '') && tile.querySelector('img').naturalWidth > 0).length,
      on: tiles.filter((tile) => tile.hasAttribute('data-on')).map((tile) => tile.textContent.replace(/\s+/g, ' ').trim()),
      auto: w?.querySelector('.walls-auto')?.getAttribute('aria-checked'),
      menus: [...document.querySelectorAll('.menubar [data-menu-title]')].map((m) => m.textContent.trim()),
    }
  }, W)
  check('a double-click on it opens the Wallpapers window, in front', lib.front === 'wallpapers' && lib.heading === 'Wallpapers' && lib.title === 'Wallpapers · Shrug', JSON.stringify({ front: lib.front, heading: lib.heading, title: lib.title }))
  // (Dom, 2 Dec: "Remove subtitle underneath Wallpapers". It said "Each visit opens on the next one. Open one to keep it on the desktop.")
  check('under its heading there is no line: the first of its sections comes next', lib.underHeading.length === 0 && !/Each visit opens on the next one/.test(await p.locator(W).innerText()), JSON.stringify(lib.underHeading))
  check('it has the five wallpapers, each with its picture and its name', lib.names.join(' | ') === 'Indigo | Dusk | Ember | Lagoon | Graphite' && lib.pictures === 5, JSON.stringify({ names: lib.names, pictures: lib.pictures }))
  check('the one on the desk says so, and the desk is set to change each visit', lib.on.length === 1 && /^Indigo, wallpaper, on the desktop now\. Open it\. ?On the Desktop$/.test(lib.on[0]) && lib.auto === 'true', JSON.stringify({ on: lib.on, auto: lib.auto }))

  // ---- one opened large: what it is, and what can be done with it
  await p.locator(`${W} .walls-tile`).nth(3).click()
  await p.waitForTimeout(700)
  const look = await p.evaluate((W) => { const l = document.querySelector(`${W} .vip-look`); return l ? { says: l.getAttribute('aria-label'), picture: l.querySelector('img.vip-look__media')?.getAttribute('src'), acts: [...l.querySelectorAll('.walls-act')].map((a) => a.textContent.replace(/\s+/g, ' ').trim()), on: document.activeElement?.getAttribute('aria-label'), href: l.querySelector('a.walls-act')?.getAttribute('href'), as: l.querySelector('a.walls-act')?.getAttribute('download') } : null }, W)
  check('a tile opens its wallpaper large, says which it is and how big, and has the keyboard', !!look && look.says === 'Lagoon wallpaper, 3840 by 2160 pixels. 4 of 5.' && look.picture === '/wallpapers/lagoon.webp' && look.on === 'Close', JSON.stringify(look))
  check('it can be put on the desk, and nothing in it is offered to download (Dom, 30 Nov)', !!look && look.acts.join(' | ') === 'Set as Wallpaper' && look.href === undefined && look.as === undefined && (await p.locator(`${W} a[download]`).count()) === 0, JSON.stringify(look?.acts))

  // ---- put on the desk, it stays there
  await p.locator(`${W} button.walls-act`).click()
  await p.waitForTimeout(2600)
  const set = { desk: await onDesk(p), act: await p.locator(`${W} button.walls-act`).innerText(), pressed: await p.locator(`${W} button.walls-act`).getAttribute('aria-pressed'), auto: await p.locator(`${W} .walls-auto`).getAttribute('aria-checked') }
  check('Set as Wallpaper puts it on the desk (the one before it gone from under it), says so, and the desk stops changing each visit', set.desk?.id === 'lagoon' && /\/wallpapers\/lagoon\.webp$/.test(set.desk.picture) && set.desk.layers === 1 && set.act.trim() === 'On the Desktop' && set.pressed === 'true' && set.auto === 'false', JSON.stringify(set))
  await p.keyboard.press('ArrowRight')
  await p.waitForTimeout(400)
  const stepped = await p.locator(`${W} .vip-look`).getAttribute('aria-label')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(500)
  const back = await p.evaluate((W) => ({ look: !!document.querySelector(`${W} .vip-look`), tile: document.activeElement?.dataset.tile, on: [...document.querySelectorAll(`${W} .walls-tile[data-on] .vip-tile__cap b`)].map((b) => b.firstChild.textContent) }), W)
  check('the arrows step through them; Escape goes back to the grid, the keyboard on the tile that was open', /^Graphite wallpaper.* 5 of 5\.$/.test(stepped || '') && !back.look && back.tile === '4' && back.on.join() === 'Lagoon', JSON.stringify({ stepped, back }))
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
  await three.page.locator(`${W} .walls-tile`).nth(0).click()
  await three.page.waitForTimeout(400)
  await three.page.locator(`${W} button.walls-act`).click()
  await three.page.waitForTimeout(2400)
  const four = await visit()
  const five = await visit()
  check('one put on the desk by hand stays, visit after visit', (await onDesk(three.page))?.id === 'indigo' && four.desk?.id === 'indigo' && five.desk?.id === 'indigo', JSON.stringify([four.desk, five.desk]))
  await five.page.locator('[data-desk="wallpapers"]').dblclick()
  await five.page.waitForTimeout(900)
  const sw = five.page.locator(`${W} .walls-auto`)
  const was = { says: (await sw.innerText()).trim(), on: await sw.getAttribute('aria-checked') }
  await sw.click()
  await five.page.waitForTimeout(300)
  const six = await visit()
  check('Change Each Visit, in the window\'s bar, sets the desk going again from it', was.says === 'Change Each Visit' && was.on === 'false' && (await sw.getAttribute('aria-checked')) === 'true' && (await onDesk(five.page))?.id === 'indigo' && six.desk?.id === 'dusk', JSON.stringify({ was, six: six.desk }))
  check('no errors', A.realErrors(t.errors.filter((e) => !/requestfailed/.test(e))).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- Company Wallpapers (Dom, 1 Dec): a section of the window, first after the colorways, with one wallpaper
  // for each of Ramp, OpenAI, Anthropic, Anduril and Founders Fund. (Each is a stand-in until Shrug supplies the
  // company's picture: its name in the site's type on a plain dark ground, or, for Anduril, the wordmark the
  // repository already has. src/data/company-wallpapers.ts names the companies and their addresses.)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1800)
  const COMPANIES = [['ramp', 'Ramp'], ['openai', 'OpenAI'], ['anthropic', 'Anthropic'], ['anduril', 'Anduril'], ['founders-fund', 'Founders Fund']]
  /** Opens the Wallpapers folder; and puts its window away. */
  const library = async () => { await p.locator('[data-desk="wallpapers"]').dblclick(); await p.waitForSelector(`${W}[data-open] .walls-photo`, { timeout: 15000 }); await p.waitForTimeout(900) }
  const shut = async () => { await p.locator(`${W} button[aria-label^="Close"]`).click(); await p.waitForTimeout(500) }
  /** Waits until the desk is wearing a wallpaper, by its name among the desk's pictures (one fades in over the last once it has arrived). */
  const wears = (id) => p.waitForFunction((id) => { const all = document.querySelectorAll('.os__picture'); return all.length === 1 && all[0].dataset.wallpaper === id }, id, { timeout: 15000 }).catch(() => {})
  const kept = () => p.evaluate(() => localStorage.getItem('shrug:wallpaper'))
  await library()
  const section = await p.evaluate(async (W) => {
    const w = document.querySelector(W)
    const grid = w.querySelector('.walls__grid--photos[data-section="company-wallpapers"]')
    const tiles = [...grid.querySelectorAll('.walls-photo')]
    // (a tile's picture is asked for as it nears the window's foot: the section is brought into view, and each is waited for)
    grid.scrollIntoView({ block: 'center' })
    await Promise.all(tiles.map((tile) => { const img = tile.querySelector('img'); return img.complete && img.naturalWidth ? null : new Promise((done) => { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); setTimeout(done, 8000) }) }))
    return {
      heads: [...w.querySelectorAll('.walls__head')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()).join(' | '),
      first: w.querySelector('.walls__grid--photos').dataset.section,
      last: [...w.querySelectorAll('.walls__grid')].pop().dataset.section,
      under: grid.previousElementSibling?.textContent.replace(/\s+/g, ' ').trim(),
      tiles: tiles.map((tile) => `${tile.dataset.photo}:${tile.querySelector('.vip-tile__cap b').firstChild.textContent.trim()}`).join(' | '),
      pictures: tiles.map((tile) => { const img = tile.querySelector('img'); return `${img.getAttribute('src')}:${img.naturalWidth}` }).join(' | '),
      says: tiles[0].querySelector('.vip-tile__cap b').textContent.replace(/\s+/g, ' ').trim(),
      marked: w.querySelectorAll('.walls-photo[data-on]').length,
      ways: [...w.querySelectorAll('.walls-tile[data-on] .vip-tile__cap b')].map((b) => b.firstChild.textContent).join(),
    }
  }, W)
  check('the window is set out in Dom’s order (2 Dec): Founders and Quotes, Tech History, Shrug Vault, the colorways, and Company Wallpapers last of all', section.heads === 'Founders and Quotes 13 | Tech History 17 | Shrug Vault 9 | Colorways 5 | Company Wallpapers 5' && section.first === 'founders-and-quotes' && section.last === 'company-wallpapers' && section.under === 'Company Wallpapers 5', JSON.stringify({ heads: section.heads, first: section.first, last: section.last }))
  check('it has Ramp, OpenAI, Anthropic, Anduril and Founders Fund, in that order, each with its name and its picture; none of them is on the desk, which is on a colorway still', section.tiles === COMPANIES.map(([id, name]) => `company-wallpapers/${id}:${name}`).join(' | ') && section.pictures === COMPANIES.map(([id]) => `/wallpapers/sections/company-wallpapers/${id}-small.webp:640`).join(' | ') && section.says === 'Ramp, from Company Wallpapers. Open it.' && section.marked === 0 && section.ways === 'Indigo', JSON.stringify(section))
  const opened = []
  for (const [id, name] of COMPANIES) {
    await p.locator(`${W} .walls-photo[data-photo="company-wallpapers/${id}"]`).click()
    await p.waitForSelector(`${W} .walls-room .vip-look__media`, { timeout: 8000 })
    await p.locator(`${W} .walls-room .vip-look__media`).evaluate((img) => (img.complete && img.naturalWidth > 0) || new Promise((done) => { img.addEventListener('load', done, { once: true }); setTimeout(done, 8000) }))
    const big = await p.evaluate((W) => { const l = document.querySelector(`${W} .walls-room`); const img = l.querySelector('.vip-look__media'); return { says: l.getAttribute('aria-label'), title: l.querySelector('.vip-look__title').innerText.replace(/\s*\n\s*/g, ' / '), foot: l.querySelector('.walls-foot').innerText.replace(/\s*\n\s*/g, ' / '), src: img.getAttribute('src'), wide: img.naturalWidth, alt: img.alt, files: l.querySelectorAll('a[download]').length, on: document.activeElement?.getAttribute('aria-label') } }, W)
    await p.locator(`${W} .walls-foot button.walls-act`).click()
    await wears(`company-wallpapers/${id}`)
    const put = { desk: await onDesk(p), says: (await p.locator(`${W} .walls-foot button.walls-act`).innerText()).trim(), pressed: await p.locator(`${W} .walls-foot button.walls-act`).getAttribute('aria-pressed') }
    await p.keyboard.press('Escape')
    await p.waitForTimeout(350)
    const grid = await p.evaluate((W) => ({ look: !!document.querySelector(`${W} .vip-look`), marked: [...document.querySelectorAll(`${W} .walls-photo[data-on]`)].map((tile) => tile.dataset.photo).join(), ways: document.querySelectorAll(`${W} .walls-tile[data-on]`).length }), W)
    opened.push({ id, name, big, put, grid })
  }
  const n = (id) => COMPANIES.findIndex(([c]) => c === id) + 1
  const shown = opened.filter(({ id, name, big }) => big.says === `${name}, from Company Wallpapers. ${n(id)} of 5.` && big.title === `Company Wallpapers / ${n(id)} of 5` && new RegExp(`^${name} / \\d+ × \\d+ / Set as Wallpaper$`).test(big.foot) && big.src === `/wallpapers/sections/company-wallpapers/${id}.webp` && big.wide >= 1200 && big.alt === name && big.files === 0 && big.on === 'Close')
  check('each of the five opens large: which of its section it is, its name and its size, its own picture, the keyboard on Close, Set as Wallpaper, and nothing to download', shown.length === 5, JSON.stringify(opened.filter((o) => !shown.includes(o)).map((o) => o.big)))
  const worn = opened.filter(({ id, put, grid }) => put.desk?.id === `company-wallpapers/${id}` && put.desk.picture === `/company-wallpapers/${id}.webp` && put.desk.layers === 1 && put.says === 'On the Desktop' && put.pressed === 'true' && !grid.look && grid.marked === `company-wallpapers/${id}` && grid.ways === 0)
  check('and each can be set: it is on the desk, its button says so, and back at the grid its tile is the one marked and no colorway is', worn.length === 5, JSON.stringify(opened.filter((o) => !worn.includes(o)).map((o) => ({ put: o.put, grid: o.grid }))))
  // (nothing chosen by hand from here: the desk is told to change each visit again, and is back on its colorway)
  await p.locator(`${W} .walls-auto`).click()
  await wears('indigo')
  await shut()
  check('Change Each Visit takes the company’s wallpaper off the desk again: the colorway it was on is back', (await onDesk(p))?.id === 'indigo' && (await kept()) === '{"at":0,"auto":true,"picked":null}', JSON.stringify({ desk: await onDesk(p), kept: await kept() }))

  // ---- the default by email (Dom, 1 Dec: "company wallpapers that we can default to if a user logs in/ signs-up
  // with a company email"). Someone who logs in with an address at one of those companies finds its wallpaper on
  // their desk; anyone else's desk is as it was; a wallpaper chosen by hand is kept; and logging out takes off
  // what logging in put there. (The demo logs anyone in: any six digits but 000000. One account to a number.)
  const logIn = async (email, phone, name) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account input[type=email]').fill(email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    // (every address is proved by its inbox before a number is asked for, at a company on Shrug's list or not:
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
  const given = await p.evaluate((W) => ({ marked: [...document.querySelectorAll(`${W} .walls-photo[data-on]`)].map((tile) => tile.textContent.replace(/\s+/g, ' ').trim()).join(' | '), ways: document.querySelectorAll(`${W} .walls-tile[data-on]`).length, auto: document.querySelector(`${W} .walls-auto`).getAttribute('aria-checked') }), W)
  check('the Wallpapers window says so: Ramp’s tile is the one on the desktop, and the desk is not changing each visit', /^Ramp, from Company Wallpapers, on the desktop now\. Open it\. ?On the Desktop$/.test(given.marked) && given.ways === 0 && given.auto === 'false', JSON.stringify(given))
  await shut()
  const wanted = []
  p.on('request', (r) => { const path = new URL(r.url()).pathname; if (/^\/wallpapers\//.test(path) || path === '/wallpaper.webp') wanted.push(path) })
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
  await p.locator(`${W} .walls-tile`).nth(2).click()
  await p.waitForTimeout(400)
  await p.locator(`${W} button.walls-act`).click()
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

  // ---- a link opens the folder; a phone has no such thing and fetches none of the pictures
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&open=wallpapers' })
  p = t.page
  await p.waitForTimeout(2500)
  const linked = await p.evaluate(() => ({ front: document.querySelector('.wf[data-active]')?.dataset.app, address: location.search }))
  check('?open=wallpapers opens the Wallpapers window', linked.front === 'wallpapers' && /open=wallpapers/.test(linked.address), JSON.stringify(linked))
  await t.ctx.close()

  t = await A.open(browser, { device: 'iphone', base: BASE, goto: false })
  p = t.page
  const fetched = []
  p.on('request', (r) => { const path = new URL(r.url()).pathname; if (/^\/wallpapers\//.test(path) || path === '/wallpaper.webp') fetched.push(path) })
  await p.goto(`${BASE}?still&open=wallpapers`)
  await p.waitForTimeout(4000)
  const phone = await p.evaluate(() => ({ home: !!document.querySelector('.sb-home:not([data-locked])'), app: document.querySelector('.sb-slot[data-front]')?.dataset.app ?? null, windows: document.querySelectorAll('.wf').length }))
  check('on a phone the link opens no app: the Home Screen, unlocked', phone.home && phone.app === null && phone.windows === 0, JSON.stringify(phone))
  check('and a phone fetches none of the desktop’s wallpapers', fetched.length === 0, fetched.join(' '))
  check('no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- the company's wallpaper is the desktop's: the same person on a phone (logged in, as this browser keeps
  // them) is shown the phone's own wallpaper, none of the desk's is fetched, and nothing is put by for the desk
  t = await A.open(browser, { device: 'iphone', base: BASE, goto: false })
  p = t.page
  await t.ctx.addInitScript((casey) => { if (!localStorage.getItem('shrug:account-demo.v2')) { localStorage.setItem('shrug:account-demo.v2', casey.account); if (casey.store) localStorage.setItem('shrugdemo.v1', casey.store) } }, casey)
  const pocket = []
  p.on('request', (r) => { const path = new URL(r.url()).pathname; if (/^\/wallpapers\//.test(path) || path === '/wallpaper.webp') pocket.push(path) })
  await p.goto(`${BASE}?still&open=vip`)
  // (the phone's .VIP opens on its store since 3 Dec: someone it knows has Settings in its bar, where a visitor has Log In)
  await p.waitForSelector('.sb-slot[data-front][data-app="myvip"] .ios-bar button', { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(2500)
  const handheld = await p.evaluate(() => ({ app: document.querySelector('.sb-slot[data-front]')?.dataset.app ?? null, member: !!document.querySelector('.sb-slot[data-front][data-app="myvip"] .ios-bar button[aria-label^="Settings"]') && !document.querySelector('.sb-slot[data-front][data-app="myvip"] .ios-bar button[aria-label="Log In"]'), kept: localStorage.getItem('shrug:wallpaper'), tab: sessionStorage.getItem('shrug:wallpaper') }))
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
