// The address follows the visitor, and a reload brings the desktop back.
//   node place.cjs [base]
// On both layouts the address names where the visitor is (`?open=portfolio&at=varda`), a link copied from
// it opens there, Share passes that link on, and whatever else the address carries is left alone. On the
// desktop a reload brings back the windows as they were left; a visit beginning does not.
const A = require('./lib.cjs')
const BASE = process.argv[2] || process.env.BASE || 'http://127.0.0.1:5173/'

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail ? '  ' + detail : ''))
}
const tail = (page) => page.url().slice(BASE.length - 1)
const settle = (page, ms = 700) => page.waitForTimeout(ms)
const arrived = (page) => page.waitForFunction(() => !document.getElementById('boot') && !!document.querySelector('.os[data-booted]'), null, { timeout: 20000 })
const windows = (page) =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('.wf')]
        .filter((w) => w.hasAttribute('data-open'))
        .map((w) => {
          const r = w.getBoundingClientRect()
          return [w.getAttribute('data-app'), { min: w.hasAttribute('data-min'), active: w.hasAttribute('data-active'), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }]
        }),
    ),
  )

;(async () => {
  const browser = await A.launch()

  // ---- The iPhone ----
  let t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still' })
  await arrived(t.page)
  await A.unlock(t.page)
  check('phone, Home Screen: the address names no app', tail(t.page) === '/?still', tail(t.page))
  // (Contacts is on the Home Screen's second page since 3 Dec: Dom. The pages are swiped to it first)
  await t.page.locator('.sb-pages').evaluate((el) => (el.scrollLeft = el.clientWidth)); await settle(t.page, 700)
  await t.page.locator('.sb-page[data-page="1"] .sb-icon[aria-label^="Contacts"]').tap()
  await settle(t.page, 1100)
  check('phone, Contacts: ?open=portfolio, the other switch kept', tail(t.page) === '/?still&open=portfolio', tail(t.page))
  // The index brings up a vertical without leaving the list: the address names a company, when one is open
  await t.page.locator('.sb-slot[data-front] .contacts-index__letter[data-letter="H"]').tap(); await settle(t.page, 500)
  let s = await A.state(t.page)
  check('phone, a vertical brought up by its letter: the address is the portfolio still', s.place?.stack.length === 0 && tail(t.page) === '/?still&open=portfolio', `${tail(t.page)} ${JSON.stringify(s.place)}`)
  await t.page.locator('.sb-slot[data-front] .contacts-row[data-company="Eight Sleep"]').tap(); await settle(t.page, 1000)
  s = await A.state(t.page)
  check('phone, a company open: &at=eight-sleep', s.place?.stack.join() === 'co:Eight Sleep' && s.place?.sheet === null && tail(t.page) === '/?still&open=portfolio&at=eight-sleep', `${tail(t.page)} ${JSON.stringify(s.place)}`)
  await t.page.goBack(); await settle(t.page, 900)
  s = await A.state(t.page)
  check('phone, Back: the address goes back with it, to the list', tail(t.page) === '/?still&open=portfolio' && s.place?.app === 'finder' && s.place.stack.length === 0, `${tail(t.page)} ${JSON.stringify(s.place)}`)
  // Shrug's own card is what the desktop keeps in About Shrug: the two have one address
  await t.page.locator('.sb-slot[data-front] .ios-page[data-pos="top"] [data-scroller]').evaluate((el) => (el.scrollTop = 0)); await settle(t.page, 200)
  await t.page.locator('.sb-slot[data-front] .contacts-me').tap(); await settle(t.page, 1000)
  s = await A.state(t.page)
  check('phone, My Card: the address is About Shrug’s', s.place?.stack.join() === 'me' && tail(t.page) === '/?still&open=about', `${tail(t.page)} ${JSON.stringify(s.place)}`)
  await t.page.goBack(); await settle(t.page, 900)
  await t.page.goBack(); await settle(t.page, 900)
  check('phone, Back to the Home Screen: no app named', tail(t.page) === '/?still', tail(t.page))
  await t.page.goForward(); await settle(t.page, 900)
  check('phone, Forward: the app named again', tail(t.page) === '/?still&open=portfolio', tail(t.page))
  // An app opened at a place of its own (the conversation, out of the widget) and sent home leaves no step behind it:
  // the phone is back on the Home Screen's own step, at the Home Screen's address
  await t.page.goBack(); await settle(t.page, 900)
  const homeStep = (await A.state(t.page)).n
  await t.page.locator('.sb-widget--wide').tap(); await settle(t.page, 1300)
  s = await A.state(t.page)
  check('phone, the conversation out of the widget: ?open=chat, a step on', tail(t.page) === '/?still&open=chat' && s.place?.stack.join() === 'c:group' && s.n === homeStep + 1, `${tail(t.page)} step ${s.n}`)
  await t.page.evaluate(() => document.querySelector('.sb-homebar .sr-only')?.click()); await settle(t.page, 1100)
  s = await A.state(t.page)
  check('phone, sent home from there: the plain address, on the step the Home Screen was on', tail(t.page) === '/?still' && s.place?.app === null && s.n === homeStep, `${tail(t.page)} step ${s.n} (the Home Screen was on ${homeStep})`)
  check('phone: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // A link opens where it says
  for (const [link, app, stack, sheet] of [
    ['?open=portfolio&at=eight-sleep', 'finder', 'co:Eight Sleep', null],
    ['?open=portfolio&at=atoms-atoms-co', 'finder', 'co:Atoms (atoms.co)', null],
    ['?open=faqs&at=4', 'notes', 'f:faqs,n:3', null],
    ['?open=chat&at=drops', 'messages', 'c:drops', null],
    // (Portfolio and Creator Brands are conversations no longer: Dom, 1 Dec. Their posts are in the desktop's Hall of
    // Fame, which a phone has not got, so on a phone a link that still names one is a link to Messages: Testimonials)
    ['?open=chat&at=portfolio', 'messages', 'c:group', null],
    ['?open=chat&at=creators', 'messages', 'c:group', null],
    ['?open=chat', 'messages', 'c:group', null],
    ['?open=faqs&at=99', 'notes', 'f:faqs', null],
    ['?open=portfolio&at=nobody', 'finder', '', null],
  ]) {
    t = await A.open(browser, { device: 'iphone', base: BASE, query: link.slice(1) })
    await arrived(t.page)
    await settle(t.page, 900)
    s = await A.state(t.page)
    check(`phone link ${link} opens there, unlocked`, !s.locked && s.place?.app === app && s.place.stack.join() === stack && (s.place.sheet ?? null) === sheet, JSON.stringify(s.place))
    await t.ctx.close()
  }

  // The other switches stay; a path that names an app becomes the query; Share passes on the place alone
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'phone=hand&draft&open=faqs&at=2' })
  await arrived(t.page)
  await settle(t.page, 900)
  check('phone: other switches are left as they were', tail(t.page) === '/?phone=hand&draft&open=faqs&at=2', tail(t.page))
  const link = await t.page.evaluate(async () => {
    const button = [...document.querySelectorAll('.ios-page[data-pos="top"] button')].find((b) => /share/i.test(b.getAttribute('aria-label') || ''))
    if (!button) return 'no share button'
    button.click()
    await new Promise((r) => setTimeout(r, 500))
    return navigator.clipboard.readText().catch((e) => 'clipboard: ' + e.message)
  })
  check('phone, Share on a question: a link to that question and nothing else of this page', /\/\?open=faqs&at=2$/.test(link) && !/draft|phone/.test(link), link)
  await t.ctx.close()
  t = await A.open(browser, { device: 'iphone', base: BASE, goto: false })
  await t.page.goto(BASE + 'portfolio')
  await arrived(t.page)
  await settle(t.page, 900)
  check('phone, /portfolio: the address becomes /?open=portfolio', tail(t.page) === '/?open=portfolio', tail(t.page))
  await t.ctx.close()

  // ---- The desktop ----
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still' })
  await arrived(t.page)
  await settle(t.page, 1500)
  check('desktop as a visit finds it: the plain address', tail(t.page) === '/?still', tail(t.page))
  await t.page.click('[data-dock-app="finder"]'); await settle(t.page, 900)
  check('desktop, Portfolio in front: ?open=portfolio', tail(t.page) === '/?still&open=portfolio', tail(t.page))
  await t.page.click('.wf[data-app="finder"] [data-company="Eight Sleep"]'); await settle(t.page, 500)
  check('desktop, a company picked: &at=eight-sleep', tail(t.page) === '/?still&open=portfolio&at=eight-sleep', tail(t.page))
  await t.page.click('[data-dock-app="notes"]'); await settle(t.page, 900)
  await t.page.locator('.wf[data-app="notes"] .faq-row').nth(2).click(); await settle(t.page, 500)
  check('desktop, the third question: ?open=faqs&at=3', tail(t.page) === '/?still&open=faqs&at=3', tail(t.page))
  // Put FAQs in the Dock, move the Portfolio window, then reload. (FAQs first, while it is in front and its lights
  // can be pressed: it opens under the desk's icons now, and the Portfolio window, once moved, lies over them)
  await t.page.click('.wf[data-app="notes"] .wf__light[data-kind="min"]'); await settle(t.page, 900)
  await t.page.click('[data-dock-app="finder"]'); await settle(t.page, 600)
  const bar = await t.page.locator('.wf[data-app="finder"]').boundingBox()
  await t.page.mouse.move(bar.x + bar.width / 2, bar.y + 14)
  await t.page.mouse.down()
  await t.page.mouse.move(bar.x + bar.width / 2 - 180, bar.y + 14 + 90, { steps: 8 })
  await t.page.mouse.up()
  await settle(t.page, 500)
  const before = await windows(t.page)
  const addressBefore = tail(t.page)
  await settle(t.page, 600)
  await t.page.reload()
  await arrived(t.page)
  await settle(t.page, 1600)
  const after = await windows(t.page)
  const near = (a, b) => !!a && !!b && Math.abs(a.x - b.x) <= 2 && Math.abs(a.y - b.y) <= 2 && Math.abs(a.w - b.w) <= 2 && Math.abs(a.h - b.h) <= 2
  check('desktop, reload: the same windows are open', Object.keys(after).sort().join() === Object.keys(before).sort().join() && Object.keys(before).length === 3, `${Object.keys(before).sort()} -> ${Object.keys(after).sort()}`)
  check('desktop, reload: Portfolio is where it was put', near(before.finder, after.finder), `${JSON.stringify(before.finder)} -> ${JSON.stringify(after.finder)}`)
  check('desktop, reload: Notes is still in the Dock, Portfolio still in front', after.notes?.min === true && after.finder?.active === true, JSON.stringify(after))
  const showing = await t.page.evaluate(() => ({ picked: document.querySelector('.wf[data-app="finder"] [data-company][aria-selected="true"]')?.getAttribute('data-company') ?? null, question: document.querySelector('.wf[data-app="notes"] .faq__title')?.textContent ?? null }))
  check('desktop, reload: the company picked and the question shown are the same', showing.picked === 'Eight Sleep' && showing.question === 'What do Silver, Gold and Black cards mean?', JSON.stringify(showing))
  check('desktop, reload: the address is the same', tail(t.page) === addressBefore, `${addressBefore} -> ${tail(t.page)}`)
  // A visit beginning (the address gone to afresh) does not bring that desk back
  await t.page.goto(BASE + '?still')
  await arrived(t.page)
  await settle(t.page, 1500)
  const fresh = await windows(t.page)
  check('desktop, a visit beginning: the conversation alone, as ever', Object.keys(fresh).join() === 'messages', Object.keys(fresh).join())
  // Every window closed, then a reload: an empty desk, not the conversation opened again
  await t.page.click('.wf[data-app="messages"] .wf__light[data-kind="close"]', { force: true })
  await settle(t.page, 1000)
  await t.page.reload()
  await arrived(t.page)
  await settle(t.page, 1600)
  check('desktop, everything closed, reload: an empty desk', Object.keys(await windows(t.page)).length === 0, Object.keys(await windows(t.page)).join())
  check('desktop: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // A link opens where it says on the desktop too
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&open=portfolio&at=eight-sleep' })
  await arrived(t.page)
  await settle(t.page, 1500)
  const linked = await t.page.evaluate(() => ({ front: document.querySelector('.wf[data-active]')?.getAttribute('data-app') ?? null, picked: document.querySelector('.wf[data-app="finder"] [data-company][aria-selected="true"]')?.getAttribute('data-company') ?? null }))
  check('desktop link ?open=portfolio&at=eight-sleep: Portfolio in front with Eight Sleep picked', linked.front === 'finder' && linked.picked === 'Eight Sleep', JSON.stringify(linked))
  await t.ctx.close()

  // ---- Read's Book Store has two faces (Dom, 1 Dec: "Book Store to have Home toggle… + Catalog"). Home is its
  // front, and is not said; Catalog goes by a name of its own, `all`. (Not `catalog`, the word on its control:
  // the store has a book under that name, WS Catalog, and `?open=books&at=catalog` is that book's page.)
  const READ = '.wf[data-app="books"]'
  const face = (page) => page.evaluate((W) => ({ front: document.querySelector('.wf[data-active]')?.getAttribute('data-app') ?? null, face: document.querySelector(`${W} .bk-main`)?.getAttribute('data-face') ?? null, picked: document.querySelector(`${W} .ss-window__bar [role="tab"][aria-selected="true"]`)?.textContent ?? null, book: document.querySelector(`${W} .bk`)?.hidden ? (document.querySelector(`${W} .bkbar__title`)?.textContent ?? '') : null }), READ)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  await arrived(t.page)
  await settle(t.page, 1500)
  await t.page.click('[data-dock-app="books"]')
  await t.page.waitForSelector(`${READ}[data-open] button.bk-photo`, { timeout: 20000 }); await settle(t.page, 900)
  check('desktop, Read in front on Home, its front: ?open=books', tail(t.page) === '/?still&empty&open=books' && (await face(t.page)).face === 'home', `${tail(t.page)} ${JSON.stringify(await face(t.page))}`)
  await t.page.locator(`${READ} .ss-window__bar [role="tab"]`, { hasText: 'Catalog' }).click(); await settle(t.page, 700)
  check('desktop, Read turned to Catalog: &at=all', tail(t.page) === '/?still&empty&open=books&at=all' && (await face(t.page)).face === 'catalog', `${tail(t.page)} ${JSON.stringify(await face(t.page))}`)
  await t.page.locator(`${READ} .ss-window__bar [role="tab"]`, { hasText: 'Home' }).click(); await settle(t.page, 700)
  check('desktop, Read turned back to Home: ?open=books', tail(t.page) === '/?still&empty&open=books' && (await face(t.page)).face === 'home', tail(t.page))
  check('desktop, Read: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()
  for (const [query, want] of [['still&empty&open=books&at=all', { front: 'books', face: 'catalog', picked: 'Catalog', book: null }], ['still&empty&open=books&at=catalog', { front: 'books', face: 'home', picked: null, book: 'WS Catalog' }], ['still&empty&open=books', { front: 'books', face: 'home', picked: 'Home', book: null }]]) {
    t = await A.open(browser, { device: 'desktop', base: BASE, query })
    await arrived(t.page)
    await t.page.waitForSelector(`${READ}[data-open] :is(.bk-open, button.bk-photo, iframe)`, { timeout: 20000 }).catch(() => {})
    await settle(t.page, 2500)
    const got = await face(t.page)
    check(`desktop link ?${query.replace('still&empty&', '')}: ${want.book ? `Read in front on that book’s page, ${want.book}` : `Read in front on ${want.picked}`}, and the address stays`, JSON.stringify(got) === JSON.stringify(want) && tail(t.page) === `/?${query}`, `${tail(t.page)} ${JSON.stringify(got)}`)
    await t.ctx.close()
  }
  // (a phone's Book Store is one shelf with everything on it: the address of the desk's Catalog is its front)
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'open=books&at=all' })
  await arrived(t.page)
  await settle(t.page, 1500)
  const onPhone = await A.state(t.page)
  check('phone link ?open=books&at=all: Read, on its Book Store, with no book’s screen opened for it; the address is Read’s own', !onPhone.locked && onPhone.place?.app === 'books' && onPhone.place.stack.join() === '' && tail(t.page) === '/?open=books', `${tail(t.page)} ${JSON.stringify(onPhone.place)}`)
  await t.ctx.close()

  // ---- ModRetro's own things each have a page in its window (Dom, 2 Dec), and the page an address:
  // `?open=modretro&at=` and the thing's name on modretro.com. (The phone has no ModRetro: modretro.cjs)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=modretro&at=m64' })
  await arrived(t.page)
  await t.page.waitForSelector('.wf[data-app="modretro"][data-open] .md-ware', { timeout: 20000 }).catch(() => {})
  await settle(t.page, 1500)
  const ware = await t.page.evaluate(() => ({ front: document.querySelector('.wf[data-active]')?.getAttribute('data-app') ?? null, page: document.querySelector('.wf[data-app="modretro"] .md-ware h1')?.textContent ?? null }))
  check('desktop link ?open=modretro&at=m64: ModRetro in front on the M64’s page, and the address stays', ware.front === 'modretro' && ware.page === 'M64' && tail(t.page) === '/?still&empty&open=modretro&at=m64', `${tail(t.page)} ${JSON.stringify(ware)}`)
  await t.page.locator('.wf[data-app="modretro"] .storeback').click(); await settle(t.page, 700)
  check('desktop, ModRetro back on its shelf: ?open=modretro', tail(t.page) === '/?still&empty&open=modretro', tail(t.page))
  await t.page.locator('.wf[data-app="modretro"] .md-tile[data-ware="croc"]').click(); await settle(t.page, 700)
  check('desktop, ModRetro on another of its own: &at=croc', tail(t.page) === '/?still&empty&open=modretro&at=croc', tail(t.page))
  check('desktop, ModRetro: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // ---- The app is called Chromatic since 9 Dec: a link that says so opens it, as one that says `modretro`, its name in
  // an address before and since, always has
  for (const name of ['chromatic', 'modretro']) {
    t = await A.open(browser, { device: 'desktop', base: BASE, query: `still&empty&open=${name}` })
    await arrived(t.page)
    await settle(t.page, 1500)
    const app = await t.page.evaluate(() => document.querySelector('.wf[data-active]')?.getAttribute('data-app') ?? null)
    check(`desktop link ?open=${name}: Chromatic in front`, app === 'modretro' && tail(t.page) === '/?still&empty&open=modretro', `${tail(t.page)} ${app}`)
    await t.ctx.close()
  }

  // ---- A video and a company's posts have addresses, which the phone has always kept: a link that names one opens the
  // desk's window on it, the address goes on naming it, and a reload comes back to it
  const tube = (page) => page.evaluate(() => ({ front: document.querySelector('.wf[data-active]')?.getAttribute('data-app') ?? null, title: document.querySelector('.wf[data-app="youtube"] .yt-col h1')?.textContent ?? null, row: document.querySelector('.wf[data-app="youtube"] .yt-item[aria-current] b')?.textContent ?? null, plays: document.querySelector('.wf[data-app="youtube"] iframe')?.getAttribute('src')?.match(/embed\/([\w-]+)/)?.[1] ?? null }))
  const hall = (page) => page.evaluate(() => { const w = document.querySelector('.wf[data-app="halloffame"]'); return { front: document.querySelector('.wf[data-active]')?.getAttribute('data-app') ?? null, whose: w?.querySelector('.mr-head__who b')?.textContent ?? null, says: w?.querySelector('.mr-head__who span')?.textContent ?? null, posts: w?.querySelectorAll('.mr-things article').length ?? 0, picked: w?.querySelector('.mr-side .mr-trends [aria-current]')?.getAttribute('data-company') ?? null } })
  const onJayZ = (y) => y.front === 'youtube' && /Jay-Z & Timbaland/.test(y.title ?? '') && y.row === y.title && y.plays === 'aayZ9ybDTBw'
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=youtube&at=aayZ9ybDTBw' })
  await arrived(t.page)
  await settle(t.page, 1800)
  let y = await tube(t.page)
  check('desktop link ?open=youtube&at=aayZ9ybDTBw: YouTube in front on that video, its row the one marked, and the address stays', onJayZ(y) && tail(t.page) === '/?still&empty&open=youtube&at=aayZ9ybDTBw', `${tail(t.page)} ${JSON.stringify(y)}`)
  await t.page.reload(); await arrived(t.page); await settle(t.page, 1800)
  y = await tube(t.page)
  check('desktop, reload: still on that video', onJayZ(y) && tail(t.page) === '/?still&empty&open=youtube&at=aayZ9ybDTBw', `${tail(t.page)} ${JSON.stringify(y)}`)
  await t.page.locator('.wf[data-app="youtube"] .yt-item').nth(1).click(); await settle(t.page, 700)
  check('desktop, another video picked: the address names it', tail(t.page) === '/?still&empty&open=youtube&at=yU3GUHDf0mk', tail(t.page))
  await t.page.locator('.wf[data-app="youtube"] .wf__light[data-kind="close"]').click({ force: true }); await settle(t.page, 900)
  await t.page.click('[data-desk="youtube"]'); await t.page.keyboard.press('Enter'); await settle(t.page, 1500)
  y = await tube(t.page)
  check('desktop, closed and opened again: YouTube on the first of its list, and the plain address', y.front === 'youtube' && y.plays === 'MnrJzXM7a6o' && tail(t.page) === '/?still&empty&open=youtube', `${tail(t.page)} ${JSON.stringify(y)}`)
  check('desktop, YouTube: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=hall-of-fame&at=eight-sleep' })
  await arrived(t.page)
  await settle(t.page, 1800)
  let h = await hall(t.page)
  const onSleep = (f) => f.front === 'halloffame' && f.whose === 'Eight Sleep' && f.picked === 'Eight Sleep' && f.posts > 0 && parseInt(f.says, 10) === f.posts
  check('desktop link ?open=hall-of-fame&at=eight-sleep: Hall of Fame in front on Eight Sleep’s posts and no one else’s, its row the one ticked, and the address stays', onSleep(h) && tail(t.page) === '/?still&empty&open=hall-of-fame&at=eight-sleep', `${tail(t.page)} ${JSON.stringify(h)}`)
  await t.page.reload(); await arrived(t.page); await settle(t.page, 1800)
  h = await hall(t.page)
  check('desktop, reload: still on that company', onSleep(h) && tail(t.page) === '/?still&empty&open=hall-of-fame&at=eight-sleep', `${tail(t.page)} ${JSON.stringify(h)}`)
  await t.page.locator('.wf[data-app="halloffame"] .mr-head__back').click(); await settle(t.page, 700)
  check('desktop, back to every company: ?open=hall-of-fame', tail(t.page) === '/?still&empty&open=hall-of-fame', tail(t.page))
  check('desktop, Hall of Fame: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()
  // (one that names nothing there opens the window on its front, and the address says no more than that)
  for (const [app, at] of [['youtube', 'nothing'], ['hall-of-fame', 'nobody']]) {
    t = await A.open(browser, { device: 'desktop', base: BASE, query: `still&empty&open=${app}&at=${at}` })
    await arrived(t.page)
    await settle(t.page, 1500)
    check(`desktop link ?open=${app}&at=${at}: its front, at its plain address`, tail(t.page) === `/?still&empty&open=${app}` && (app === 'youtube' ? (await tube(t.page)).plays === 'MnrJzXM7a6o' : (await hall(t.page)).whose === 'All companies'), tail(t.page))
    await t.ctx.close()
  }

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'place: all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => { console.error('FAILED', e.message.split('\n').slice(0, 4).join('\n')); process.exit(1) })
