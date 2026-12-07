// The dataroom (Dom, 7 Dec: "the front end on load will bring up that logged out screen … email verification
// code, the 6-digit code … The people who don't have accounts will see a request access button … We may build a
// folder specific to who they are so that they can log in, access the folder. Maybe it's a README, or maybe it
// contains a PDF that's specific to them"). The screen is src/os/Lock.tsx; the folder, src/apps/Room.tsx; what
// the words mean, store/shared/dataroom.ts.
//
// Held here, in the demo built as the dataroom (VITE_DATAROOM=1; the demo keeps its list in this browser, with
// invited@example.com invited, guest@example.com invited and unnamed, and team@example.com Shrug's team; the
// real one keeps it in Airtable's Dataroom, through store/api/dataroom.ts): on load there is the logged-out
// screen, with the clock, and nothing of the desk under it; an address is proved by six digits before anything
// is said about it; a wrong code is said to be wrong and the next one typed takes its place; an address that is
// not invited is offered Request Access, and a request is kept through a reload; someone invited is let in, and
// their desk is theirs: without the apps taken off it, with the folder made for them, its README and its PDF;
// Log Out is the logged-out screen again; someone invited with no name is asked it once; the team gets in, with
// Settings; and a phone has the same screen, its Home Screen after it, and the folder there as Files.
//   node dataroom.cjs http://127.0.0.1:4384/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = '.wf[data-app="room"]'
const P = '.wf[data-app="preview"]'

;(async () => {
  const browser = await A.launch()

  /** What the logged-out screen is showing. */
  const lock = (p) =>
    p.evaluate(() => {
      const el = document.querySelector('.lock:not([data-out])')
      const text = (q) => el?.querySelector(q)?.textContent.trim() ?? null
      return {
        there: !!el,
        desk: document.querySelectorAll('.os__desk, .dock, .menubar, .wf, .ph, [data-desk]').length,
        time: text('.saver__time'),
        date: text('.saver__date'),
        name: text('.lock__name'),
        hint: text('.lock__hint'),
        bad: !!el?.querySelector('.lock__hint[data-bad]'),
        said: text('.lock__said'),
        field: el?.querySelector('.lock__field input')?.getAttribute('placeholder') ?? null,
        boxes: el ? [...el.querySelectorAll('.lock__boxes span')].map((s) => s.textContent).join('') : null,
        code: !!el?.querySelector('.lock__code'),
        ask: text('.lock__ask'),
        links: el ? [...el.querySelectorAll('.lock__link')].map((b) => b.textContent.trim().replace(/\s*\(.*\)$/, '')).join(' | ') : null,
        button: text('.lock__button'),
      }
    })
  /** An address, and six digits for it. */
  const prove = async (p, email, code = '123456') => {
    await p.locator('.lock__field input[type=email]').fill(email)
    await p.keyboard.press('Enter')
    await p.waitForSelector('.lock__code', { timeout: 8000 })
    await p.waitForTimeout(350)
    await p.keyboard.type(code)
    await p.waitForTimeout(1300)
  }
  /** Every app there is a way to from the desk: in the Dock, out on the desk, and in Apps. */
  const reach = async (p) => {
    await A.apps(p)
    const ids = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-dock-app]')].map((el) => el.dataset.dockApp).concat([...document.querySelectorAll('[data-desk]')].map((el) => el.dataset.desk), [...document.querySelectorAll('.appsp__app[data-apps]')].map((el) => el.dataset.apps)))])
    await A.appsAway(p)
    return ids
  }
  /** The name in the bar, beside their picture; and the rows of their sheet. */
  const bar = (p) => p.evaluate(() => [...document.querySelector('.menubar__login').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim())
  const sheet = async (p) => {
    await p.locator('.menubar__login').click()
    await p.waitForTimeout(300)
    const rows = await p.evaluate(() => [...document.querySelectorAll('.account__row')].map((r) => r.firstChild.textContent.trim()))
    await p.keyboard.press('Escape')
    await p.waitForTimeout(200)
    return rows
  }
  const logOut = async (p) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account__row', { hasText: 'Log Out' }).click()
    await p.waitForSelector('.lock:not([data-out]) .lock__field input[type=email]', { timeout: 15000 })
    await p.waitForTimeout(700)
  }

  // ---- On load: the logged-out screen, and nothing else
  const t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  const p = t.page
  await p.goto(BASE, { waitUntil: 'load', timeout: 90000 })
  await p.waitForSelector('.lock', { timeout: 20000 })
  await p.waitForTimeout(900)
  let s = await lock(p)
  check('on load there is the logged-out screen: the day and the time, "Dataroom" under the picture, one field for an email, and Request Access at its foot', s.there && /^\d{1,2}:\d{2}$/.test(s.time ?? '') && /\w+, \w+ \d+/.test(s.date ?? '') && s.name === 'Dataroom' && s.field === 'Email' && s.hint === 'Enter your email to log in.' && s.ask === 'Request Access', JSON.stringify(s))
  check('nothing of the desk is under it: no Dock, no menu bar, no icon and no window', s.desk === 0, `${s.desk}`)
  check('the field is the one being typed into', await p.evaluate(() => document.activeElement === document.querySelector('.lock__field input')))

  await p.locator('.lock__ask').click()
  await p.waitForTimeout(250)
  s = await lock(p)
  check('Request Access asks for an email to request it with, and offers Log In in its place', s.hint === 'Enter your email to request access.' && s.ask === 'Log In', JSON.stringify({ hint: s.hint, ask: s.ask }))

  // ---- An address nobody invited: proved first, then offered the request
  await p.locator('.lock__field input[type=email]').fill('stranger@example.com')
  await p.keyboard.press('Enter')
  await p.waitForSelector('.lock__code', { timeout: 8000 })
  await p.waitForTimeout(350)
  s = await lock(p)
  check('an address is asked for six digits before anything is said about it: the address under the picture, six boxes, Send Again and Use Another Email', s.code && s.name === 'stranger@example.com' && s.boxes === '' && s.hint === 'Enter the six-digit code we emailed you.' && /^Send Again/.test(s.links ?? '') && /Use Another Email$/.test(s.links ?? '') && s.ask === null, JSON.stringify(s))
  await p.keyboard.type('000000')
  await p.waitForTimeout(1100)
  s = await lock(p)
  check('a wrong code is said to be wrong, and nobody is let in', s.code && s.bad && s.desk === 0, JSON.stringify({ hint: s.hint, bad: s.bad, desk: s.desk }))
  await p.keyboard.type('123456')
  await p.waitForTimeout(1300)
  s = await lock(p)
  check('the next six typed take its place; proved, the address is told it has no access yet and is offered Request Access, with a name and a note', s.said === 'This email doesn’t have access yet.' && s.button === 'Request Access' && s.desk === 0, JSON.stringify(s))
  check('Request Access waits for a name', await p.locator('.lock__button').isDisabled())
  await p.locator('.lock__field input[placeholder="Your name"]').fill('Sam Example')
  await p.locator('.lock__field input[placeholder^="Add a note"]').fill('We met last week')
  await p.locator('.lock__button').click()
  await p.waitForTimeout(1100)
  s = await lock(p)
  check('sent, it says so, and where the request is', s.said === 'Request sent.' && s.hint === 'Your request is with Shrug’s team.' && s.desk === 0, JSON.stringify(s))
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector('.lock', { timeout: 20000 })
  await p.waitForTimeout(1300)
  s = await lock(p)
  check('a reload keeps it: the request is still with the team, and there is still no desk', s.said === 'Request sent.' && s.desk === 0, JSON.stringify(s))
  await p.locator('.lock__link', { hasText: 'Use Another Email' }).click()
  await p.waitForSelector('.lock__field input[type=email]', { timeout: 8000 })
  await p.waitForTimeout(500)
  s = await lock(p)
  check('Use Another Email is the first screen again', s.field === 'Email' && s.name === 'Dataroom' && s.ask === 'Request Access', JSON.stringify(s))

  // ---- Someone invited: in, and the desk is theirs
  await prove(p, 'invited@example.com')
  await p.waitForSelector('.dock', { timeout: 20000 })
  await p.waitForSelector('.lock', { state: 'detached', timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(1500)
  check('someone invited is let in by their six digits: the screen lifts off, and the desk is there', (await p.locator('.lock').count()) === 0 && (await p.locator('.dock').count()) === 1)
  const riley = await reach(p)
  check('their desk is without the apps taken off it for them (Mail and Accredited Investors)', !riley.includes('mail') && !riley.includes('investors') && riley.includes('messages'), riley.join(' '))
  const icon = await p.evaluate(() => { const el = document.querySelector('[data-desk="room"]'); return el ? el.textContent.trim() : null })
  check('and it has the folder made for them, under the name it was given', icon === 'For Riley', String(icon))
  check('the bar has their first name', (await bar(p)) === 'Riley', await bar(p))

  await p.locator('[data-desk="room"]').dblclick({ timeout: 4000 }).catch(() => p.locator('[data-desk="room"]').dispatchEvent('dblclick'))
  await p.waitForSelector(`${W}[data-open]`, { timeout: 8000 })
  await p.waitForTimeout(700)
  const inside = await p.evaluate((W) => { const w = document.querySelector(W); return { title: w.querySelector('.wf__title, .window__title, [data-window-title]')?.textContent.trim() ?? null, label: w.querySelector('.bench__items')?.getAttribute('aria-label'), items: [...w.querySelectorAll('.bench__item')].map((b) => `${b.dataset.room}:${b.querySelector('.bench__name').textContent}`).join(' | '), foot: w.querySelector('.portal__foot')?.textContent.trim() } }, W)
  check('opened, the folder has its README and its PDF, and says how many', inside.label === 'In For Riley' && inside.items === 'readme:README | demo-overview:Example Overview.pdf' && inside.foot === '2 items', JSON.stringify(inside))
  await p.locator(`${W} [data-room="readme"]`).click()
  await p.waitForTimeout(400)
  const readme = await p.evaluate((W) => { const w = document.querySelector(W); return { there: !!w.querySelector('[data-room-readme]'), title: w.querySelector('.room__title')?.textContent, words: w.querySelector('.room__words')?.textContent.trim().length ?? 0, foot: w.querySelector('.portal__foot')?.textContent.trim() } }, W)
  check('the README is read in the folder’s own window', readme.there && readme.title === 'README' && readme.words > 20 && readme.foot === 'README', JSON.stringify(readme))
  await p.locator(`${W} .room__back`).click()
  await p.waitForTimeout(300)
  check('and Back is the folder again', (await p.locator(`${W} .bench__item`).count()) === 2 && (await p.locator(`${W} [data-room-readme]`).count()) === 0)
  await p.locator(`${W} [data-room="demo-overview"]`).click()
  await p.waitForSelector(`${P}[data-open]`, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(1800)
  const pdf = await p.evaluate((P) => { const w = document.querySelector(P); return { open: !!w?.hasAttribute('data-open'), text: (w?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 160) } }, P)
  check('the PDF opens in Preview, under its name', pdf.open && /Example Overview/.test(pdf.text), JSON.stringify(pdf))

  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector('.dock', { timeout: 20000 })
  await p.waitForTimeout(1600)
  check('a reload keeps them in: the desk, with the folder, and no logged-out screen left over it', (await p.locator('.lock:not([data-out])').count()) === 0 && (await p.locator('[data-desk="room"]').count()) === 1)

  // ---- Log Out: the logged-out screen again
  await logOut(p)
  s = await lock(p)
  check('Log Out is the logged-out screen again, with nothing of the desk under it', s.there && s.name === 'Dataroom' && s.desk === 0, JSON.stringify(s))

  // ---- Invited, and no name yet: asked once
  await prove(p, 'guest@example.com')
  s = await lock(p)
  check('someone invited whose name is not known is asked it, before the desk', s.there && s.field === 'Your name' && s.hint === 'What should we call you?' && s.desk === 0, JSON.stringify(s))
  await p.locator('.lock__field input[placeholder="Your name"]').fill('Gale Guest')
  await p.keyboard.press('Enter')
  await p.waitForSelector('.dock', { timeout: 20000 })
  await p.waitForTimeout(1800)
  const guest = await reach(p)
  check('named, they are in: a desk with every app a member has, and no folder, since none was made for them', (await p.locator('.lock:not([data-out])').count()) === 0 && !guest.includes('room') && guest.includes('messages') && (await bar(p)) === 'Gale', guest.join(' '))
  check('what was taken off one person’s desk is still on another’s', guest.includes('investors') && guest.includes('mail'), guest.join(' '))
  const guestRows = await sheet(p)
  await logOut(p)

  // ---- Shrug's team
  await prove(p, 'team@example.com')
  if (await p.locator('.lock:not([data-out]) .lock__field input[placeholder="Your name"]').count()) {
    await p.locator('.lock__field input[placeholder="Your name"]').fill('Tess Team')
    await p.keyboard.press('Enter')
  }
  await p.waitForSelector('.dock', { timeout: 20000 })
  await p.waitForTimeout(1800)
  const teamRows = await sheet(p)
  check('Shrug’s team gets in with six digits too, and has Settings in their sheet', (await p.locator('.lock:not([data-out])').count()) === 0 && teamRows.includes('Open Settings'), teamRows.join(' | '))
  check('nobody else was given Settings', !guestRows.includes('Open Settings') && guestRows.includes('Log Out'), guestRows.join(' | '))

  const errors = A.realErrors ? A.realErrors(t.errors) : t.errors
  check('nothing went wrong on the page', errors.length === 0, errors.slice(0, 4).join(' ; ').slice(0, 500))
  await t.ctx.close()

  // ---- A phone
  const f = await A.open(browser, { device: 'iphone', base: BASE, goto: false })
  const q = f.page
  await q.goto(BASE, { waitUntil: 'load', timeout: 90000 })
  await q.waitForSelector('.lock', { timeout: 20000 })
  await q.waitForTimeout(900)
  s = await lock(q)
  const fits = await q.evaluate(() => { const r = (el) => el?.getBoundingClientRect(); const mid = r(document.querySelector('.lock__who')); const ask = r(document.querySelector('.lock__ask')); return { wide: document.documentElement.scrollWidth <= window.innerWidth, inside: !!mid && mid.left >= 0 && mid.right <= window.innerWidth, apart: !!mid && !!ask && ask.top >= mid.bottom, onScreen: !!ask && ask.bottom <= window.innerHeight } })
  check('a phone has the same screen on load, and nothing of the phone under it', s.there && s.name === 'Dataroom' && s.field === 'Email' && s.ask === 'Request Access' && s.desk === 0, JSON.stringify(s))
  check('it fits the phone: nothing wider than the screen, and Request Access clear of the field and on the screen', fits.wide && fits.inside && fits.apart && fits.onScreen, JSON.stringify(fits))
  await prove(q, 'invited@example.com')
  await q.waitForSelector('.ph', { timeout: 20000 })
  await q.waitForTimeout(2200)
  const home = await q.evaluate(() => ({ lock: document.querySelectorAll('.lock:not([data-out])').length, phone: !!document.querySelector('.ph'), locked: !!document.querySelector('.sb-lock:not([data-leaving])'), apps: [...document.querySelectorAll('[data-app-icon], .sb-icon[data-app]')].map((el) => el.dataset.appIcon ?? el.dataset.app) }))
  check('six digits, and the phone is there at its Home Screen: it does not ask to be opened a second time', home.lock === 0 && home.phone && !home.locked, JSON.stringify(home).slice(0, 300))
  // ---- Their folder, on the phone: Files
  const files = q.locator('.sb-icon', { hasText: 'Files' })
  check('whoever has a folder has Files on their Home Screen', (await files.count()) === 1)
  await files.click()
  await q.waitForTimeout(1500)
  const front = () => q.evaluate(() => { const el = document.querySelector('.sb-slot[data-front]'); return { app: el?.getAttribute('data-app') ?? null, rows: [...(el?.querySelectorAll('.ios-cell') ?? [])].map((c) => c.querySelector('.ios-cell__title')?.textContent.trim()).join(' | '), text: (el?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 400) } })
  let at = await front()
  check('opened, it is their folder under its name, with its README and its PDF', at.app === 'room' && /For Riley/.test(at.text) && at.rows === 'README | Example Overview.pdf' && /2 items/.test(at.text), JSON.stringify(at))
  await q.locator('.sb-slot[data-front] .ios-cell', { hasText: 'README' }).click()
  await q.waitForTimeout(1100)
  const words = await q.evaluate(() => { const els = [...document.querySelectorAll('.sb-slot[data-front] [data-room-readme]')]; const el = els[els.length - 1]; const r = el?.getBoundingClientRect(); return { words: el?.textContent.trim().length ?? 0, fits: !!r && r.left >= 0 && r.right <= window.innerWidth + 1 } })
  check('the README is a page to read, as wide as the phone', words.words > 20 && words.fits, JSON.stringify(words))
  await A.at(q, 'room', [])
  await q.locator('.sb-slot[data-front] .ios-cell', { hasText: 'Example Overview.pdf' }).click()
  await q.waitForTimeout(3200)
  const read = await q.evaluate(() => { const el = document.querySelector('.sb-slot[data-front]'); return { pages: el?.querySelectorAll('canvas, .pp-page, .op-page, [data-page]').length ?? 0, text: (el?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 200) } })
  check('the PDF is read in the phone’s own reader', read.pages > 0, JSON.stringify(read))
  await f.ctx.close()

  // ---- and someone with no folder has no Files
  const g = await A.open(browser, { device: 'iphone', base: BASE, goto: false })
  await g.page.goto(BASE, { waitUntil: 'load', timeout: 90000 })
  await g.page.waitForSelector('.lock', { timeout: 20000 })
  await g.page.waitForTimeout(700)
  await prove(g.page, 'guest@example.com')
  await g.page.locator('.lock__field input[placeholder="Your name"]').fill('Gale Guest')
  await g.page.keyboard.press('Enter')
  await g.page.waitForSelector('.ph', { timeout: 20000 })
  await g.page.waitForTimeout(2200)
  check('someone with no folder has no Files on theirs', (await g.page.locator('.sb-icon', { hasText: 'Files' }).count()) === 0 && (await g.page.locator('.sb-icon').count()) > 4)
  await g.ctx.close()

  const phoneErrors = A.realErrors ? A.realErrors(f.errors) : f.errors
  check('nothing went wrong on the phone', phoneErrors.length === 0, phoneErrors.slice(0, 4).join(' ; ').slice(0, 500))

  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e)
  process.exit(1)
})
