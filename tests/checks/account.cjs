// Log In, at the right of the menu bar: the one sheet (design/v1, SignIn-*), and the Updates folder, which is
// locked to everyone but Shrug's LPs. (It was always out on the desk until 30 Nov, when Dom put it in the Bench,
// the folder in the desk's corner: that is where it is opened from here, and where its lock is.) (The site is
// built as a demo until the store's server is live: a stand-in in the browser answers by the server's own rules.
// Nothing is sent, any six digits but 000000 are right, an address beginning "lp" is on the list as an LP, and
// one at a domain the demo has listed is on the list in no fund. See src/os/account.ts, and docs/access.md
// for what each level may open, which access.cjs holds.)
//   node account.cjs http://127.0.0.1:4273/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  const W = '.wf[data-app="updates"]'
  const B = '.wf[data-app="bench"]'
  const desk = (p) => p.evaluate(() => [...document.querySelectorAll('.desk__item')].map((i) => i.dataset.desk).join(' '))
  /** What Log In says in the bar: its words, without the picture beside them (an emoji or an initial, which is not read out). */
  const bar = (p) => p.evaluate(() => [...document.querySelector('.menubar__login').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim())
  const head = (p) => p.locator('.account__head').innerText()
  const lead = (p) => p.locator('.account__lead').first().innerText()
  /** The Bench's window: opened from its folder in the desk's corner, if it is not open; and put away again. */
  const bench = async (p) => { if (!(await p.locator(`${B}[data-open]`).count())) { await p.locator('[data-desk="bench"]').dblclick(); await p.waitForSelector(`${B}[data-open] .bench__item`, { timeout: 15000 }); await p.waitForTimeout(500) } }
  const away = async (p) => { if (await p.locator(`${B}[data-open]`).count()) { await p.locator(`${B} button[aria-label^="Close"]`).click(); await p.waitForTimeout(400) } }
  /** The Updates folder, where it is: in the Bench. Whether it has its lock there, and what it says of itself. */
  const locked = async (p) => { await bench(p); return p.evaluate((B) => { const u = document.querySelector(`${B} .bench__item[data-bench="updates"]`); return { lock: !!u.querySelector('[data-lock]'), says: u.getAttribute('aria-label') } }, B) }
  const boxes = (p) => p.evaluate(() => [...document.querySelectorAll('.account__boxes span')].map((s) => s.textContent).join(''))

  // ---- a visitor: Log In is in the bar, and the folder is in the Bench, locked
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1600)
  check('a visitor: the bar says Log In, after the menus and before the clock', (await bar(p)) === 'Log In' && (await p.evaluate(() => { const s = document.querySelector('.menubar__status'); return s.firstElementChild.classList.contains('menubar__account') && s.lastElementChild.classList.contains('menubar__clock') })))
  // (Updates was the first of them until 30 Nov: it is in the Bench now, the folder by itself after the line)
  check('the desk has Accredited Investors Only first, then Portfolio, the one-pager, Wallpapers and the rest, in their order, and after them the Bench; Updates is not out on the desk', (await desk(p)) === [...A.DESK.map(([id]) => id), A.BENCH[0]].join(' ') && (await p.locator('[data-desk="updates"]').count()) === 0, await desk(p))
  let folder = await locked(p)
  check('in the Bench, the Updates folder is locked, and says so', folder.lock && folder.says === 'Updates, locked', JSON.stringify(folder))
  // (on the desk, picked, it had a line under it that said who it was for. In the Bench it has its lock and its
  // name, and its own window says who the locks are for: the next checks. The Bench is anyone's to open)
  const drawn = await p.evaluate((B) => { const u = document.querySelector(`${B} .bench__item[data-bench="updates"]`); const lock = u.querySelector('[data-lock]').getBoundingClientRect(); const icon = u.querySelector('.bench__icon').getBoundingClientRect(); const b = document.querySelector('[data-desk="bench"]'); return { lock: [Math.round(lock.width), Math.round(lock.height)], on: lock.left >= icon.left - 1 && lock.right <= icon.right + 1 && lock.top >= icon.top - 1 && lock.bottom <= icon.bottom + 1, name: u.querySelector('.bench__name').textContent, under: u.querySelector('.bench__name').getBoundingClientRect().top >= icon.bottom, bench: b.getAttribute('aria-label'), benchLock: !!b.querySelector('[data-lock]'), benchTip: !!b.closest('.desk__cell').querySelector('.desk__tip') } }, B)
  check('its lock is drawn on its folder there, with its name under it; the Bench itself has no lock, and no line about who it is for', drawn.lock[0] >= 12 && drawn.lock[1] >= 12 && drawn.on && drawn.name === 'Updates' && drawn.under && drawn.bench === A.BENCH[1] && !drawn.benchLock && !drawn.benchTip, JSON.stringify(drawn))

  // ---- opened by a visitor, the folder opens (Dom, 27 Nov: one update is for everyone; 30 Nov: it is the
  // general Shrug Capital Update, and Updates 1 to 4 are each their own fund's): that one to read, first, the
  // rest named and locked, and under them what the locks mean and the two ways past them. Log In there lets
  // the sheet down, which says what for
  await A.fromBench(p, 'updates')
  await p.waitForSelector(`${W}[data-open] .upd-row`, { timeout: 15000 })
  await p.waitForTimeout(500)
  const anyone = await p.evaluate((W) => { const w = document.querySelector(W); return { rows: [...w.querySelectorAll('.upd-row')].map((r) => `${r.querySelector('b').textContent}:${r.dataset.state}:${r.querySelector('.s').textContent.trim()}`).join(' | '), note: w.querySelector('.upd-note p')?.textContent.trim(), ways: [...w.querySelectorAll('.upd-note button')].map((b) => b.textContent.trim()).join(' | '), chip: w.querySelector('.updbar .v-chip')?.textContent.trim() ?? null, foot: w.querySelector('.upd-foot')?.innerText.replace(/\s*\n\s*/g, ' / '), sheet: document.querySelectorAll('.account').length } }, W)
  check('opened by a visitor, it opens: the update that is for everyone to read, first, and each fund’s by name, with a lock', anyone.rows === 'Shrug Capital Update:open:Open | Update 1:closed:LPs only | Update 2:closed:LPs only | Update 3:closed:LPs only | Update 4:closed:LPs only' && anyone.sheet === 0, anyone.rows)
  check('under them it says what the locks mean, with Log In and the way to ask about becoming an LP; its foot names nobody', anyone.note === 'Updates with a lock are for Shrug LPs only. Log in with your LP email to open yours.' && anyone.ways === 'Log In | Enquire about becoming an LP' && anyone.chip === null && anyone.foot === '5 documents / Opens in Preview', JSON.stringify(anyone))
  await p.locator(`${W} .upd-note .v-btn`).click()
  await p.waitForTimeout(400)
  check('Log In there lets the sheet down, which says what it was opened for', (await head(p)) === 'Log in to open Updates' && (await lead(p)) === 'Updates is for Shrug’s LPs. Log in with your LP email.')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  await p.locator(`${W} button[aria-label^="Close"]`).click()
  await p.waitForTimeout(500)
  await away(p)

  // ---- the sheet: an email first
  await p.locator('.menubar__login').click()
  await p.waitForTimeout(300)
  const sheet = await p.evaluate(() => { const a = document.querySelector('.account'); const r = a.getBoundingClientRect(); return { role: a.getAttribute('role'), name: a.getAttribute('aria-label'), head: a.querySelector('.account__head').textContent, focus: document.activeElement?.type, inside: r.right <= innerWidth && r.left >= 0, wide: a.scrollWidth <= a.clientWidth, width: Math.round(r.width), expanded: document.querySelector('.menubar__login').getAttribute('aria-expanded'), go: a.querySelector('.account__go').disabled } })
  check('Log In lets down a sheet: a dialog with a name, 300 across, the keyboard in its field, all of it on the screen', sheet.role === 'dialog' && sheet.name === 'Log in' && sheet.head === 'Welcome to Shrug VIP' && sheet.focus === 'email' && sheet.inside && sheet.wide && sheet.width === 300 && sheet.expanded === 'true' && sheet.go, JSON.stringify(sheet))
  const looks = async (p) => p.evaluate(() => ({ group: document.querySelector('.account__looks')?.getAttribute('aria-label'), on: [...document.querySelectorAll('.account__seg button')].map((b) => `${b.textContent.trim()}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`).join(' | '), theme: document.querySelector('.os').dataset.theme, sheet: (() => { const m = /rgba?\((\d+), (\d+), (\d+)/.exec(getComputedStyle(document.querySelector('.account')).backgroundColor); return m ? (+m[1] + +m[2] + +m[3]) / 3 : null })(), ink: (() => { const m = /rgba?\((\d+), (\d+), (\d+)/.exec(getComputedStyle(document.querySelector('.account__head')).color); return m ? (+m[1] + +m[2] + +m[3]) / 3 : null })() }))
  let look = await looks(p)
  check('the sheet has Appearance, Light or Dark: light to begin with, and the sheet is pale glass with dark words', look.group === 'Appearance' && look.on === 'Light* | Dark' && look.theme === 'light' && look.sheet > 200 && look.ink < 80, JSON.stringify(look))
  await p.locator('.account__seg button', { hasText: 'Dark' }).click()
  await p.waitForTimeout(250)
  look = await looks(p)
  check('Dark: the desk is dark, and the sheet is dark glass with white words', look.on === 'Light | Dark*' && look.theme === 'dark' && look.sheet < 90 && look.ink > 200, JSON.stringify(look))
  await p.keyboard.press('Escape')
  await p.locator('.dock [data-dock-app="notes"]').click()
  await p.waitForSelector('.wf[data-app="notes"][data-open]', { timeout: 15000 })
  await p.waitForTimeout(700)
  const darkWin = await p.evaluate(() => { const avg = (c) => { const m = /rgba?\((\d+), (\d+), (\d+)/.exec(c); return m ? (+m[1] + +m[2] + +m[3]) / 3 : null }; const w = document.querySelector('.wf[data-app="notes"] .ss-window'); let el = w.querySelector('.ss-window__body'); while (el && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(el).backgroundColor)) el = el.parentElement; return { ground: avg(getComputedStyle(el).backgroundColor), ink: avg(getComputedStyle(w.querySelector('h1, h2, .ss-window__heading') ?? w).color) } })
  check('a window that is a Mac’s own follows it: Notes is dark, with light words', darkWin.ground < 70 && darkWin.ink > 190, JSON.stringify(darkWin))
  await p.locator('.wf[data-app="notes"] button[aria-label^="Close"]').click()
  await p.waitForTimeout(400)
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1600)
  check('the appearance is kept: after a reload the desk is still dark', (await p.evaluate(() => document.querySelector('.os').dataset.theme)) === 'dark')
  await p.locator('.menubar__menu').first().click(); await p.waitForTimeout(300)
  const inMenu = await p.evaluate(() => [...document.querySelectorAll('.menu[data-show] .menu__item')].filter((i) => /^(Light|Dark)$/.test(i.textContent.trim())).map((i) => `${i.textContent.trim()}${i.getAttribute('aria-checked') === 'true' || i.querySelector('.menu__tick svg') ? '*' : ''}`).join(' | '))
  check('the Shrug menu has the same choice, with the one it is on ticked', inMenu === 'Light | Dark*', inMenu)
  await p.locator('.menu[data-show] .menu__item', { hasText: /^Light$/ }).click(); await p.waitForTimeout(300)
  check('Light, from the menu: the desk is light again', (await p.evaluate(() => document.querySelector('.os').dataset.theme)) === 'light')
  await p.locator('.menubar__login').click()
  await p.waitForSelector('.account', { timeout: 15000 })
  await p.waitForTimeout(300)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  check('Escape puts it away and the keyboard goes back to Log In', (await p.locator('.account').count()) === 0 && (await p.evaluate(() => document.activeElement?.classList.contains('menubar__login'))))
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('not an address')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(800)
  check('something that is not an address is not taken', /doesn’t look like an email/.test(await p.locator('.account__said').innerText()) && (await head(p)) === 'Welcome to Shrug VIP')

  // ---- someone new: straight to a phone number, and six digits by text
  await p.locator('.account input[type=email]').fill('riley@example.test')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  const number = await p.evaluate(() => ({ head: document.querySelector('.account__head').textContent, lead: document.querySelector('.account__lead')?.textContent.trim() ?? '', focus: document.activeElement?.type, go: document.querySelector('.account__go').textContent.trim(), off: document.querySelector('.account__go').disabled, back: [...document.querySelectorAll('.account__link')].map((l) => l.textContent.trim()).join('|') }))
  check('an address nobody has goes straight to a phone number, and says what it is for', number.head === 'What’s your number?' && number.lead === 'We’ll text you a code to use for logging in.' && number.focus === 'tel' && number.go === 'Text Me a Code' && number.off && number.back === 'Use a different email', JSON.stringify(number))
  await p.keyboard.type('4155550134')
  check('a number is set out as it is typed', (await p.locator('.account input[type=tel]').inputValue()) === '+1 (415) 555 0134')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  const code = await p.evaluate(() => { const f = document.querySelector('.account__code input'); return { head: document.querySelector('.account__head').textContent, lead: document.querySelector('.account__lead').textContent, focus: document.activeElement === f, mode: f.getAttribute('autocomplete'), boxes: document.querySelectorAll('.account__boxes span').length, wait: document.querySelector('.account__wait')?.textContent ?? '' } })
  check('then six digits: texted to the number, six boxes, the keyboard in them, a code from the phone is taken, and when another can be sent', code.head === 'Enter the code' && code.lead === 'Texted to +1 (415) 555 0134.' && code.focus && code.mode === 'one-time-code' && code.boxes === 6 && /^Send it again in 0:\d\d$/.test(code.wait), JSON.stringify(code))
  await p.keyboard.type('00a0 00')
  check('only digits are taken', (await boxes(p)) === '00000')
  await p.keyboard.type('0')
  await p.waitForTimeout(1100)
  const wrong = await p.evaluate(() => ({ said: document.querySelector('.account__said')?.textContent ?? '', bad: document.querySelector('.account__code').hasAttribute('data-bad'), links: [...document.querySelectorAll('.account__link')].map((l) => l.textContent.trim()).join('|') }))
  check('a wrong code says so and how many tries are left, stays in its boxes, and a new one can be sent', wrong.said === 'That code isn’t right. Four tries left.' && wrong.bad && (await boxes(p)) === '000000' && wrong.links === 'Send a new code' && (await bar(p)) === 'Log In', JSON.stringify(wrong))

  // ---- the right code, and then a name and a picture
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  const mine = await p.evaluate(() => ({ head: document.querySelector('.account__head').textContent, name: document.querySelector('.account input[type=text]').value, done: document.querySelector('.account__go').disabled, faces: document.querySelectorAll('.account__faces [role=radio]').length, picked: document.querySelectorAll('.account__faces [aria-checked=true]').length, upload: document.querySelector('.account__faces [data-upload]')?.getAttribute('aria-label') }))
  check('the right code, typed over the wrong one: then it asks their name, with a face offered and a photo of their own to upload', mine.head === 'What’s your name?' && mine.name === '' && mine.done && mine.faces === 12 && mine.picked === 1 && mine.upload === 'Upload a photo', JSON.stringify(mine))
  // (the card is printed with this name, so the first time it is asked it is not skipped)
  await p.keyboard.press('Escape'); await p.waitForTimeout(250)
  await p.mouse.click(700, 600); await p.waitForTimeout(250)
  check('the first time, the name is not skipped: Escape, and a click on the desk, leave it there', (await p.locator('.account').count()) === 1 && (await head(p)) === 'What’s your name?')
  await p.locator('.account input[type=text]').click()
  await p.keyboard.type('Riley Chen')
  await p.locator('.account__faces [role=radio]').nth(2).click()
  await p.locator('.account__go').click()
  await p.waitForTimeout(1100)
  const inBar = { text: await bar(p), ...(await p.evaluate(() => ({ face: !!document.querySelector('.menubar__login .face--emoji[aria-hidden]'), sheet: document.querySelectorAll('.account').length }))) }
  check('Done: the bar has their picture and first name, and the sheet is away', inBar.text === 'Riley' && inBar.face && inBar.sheet === 0, JSON.stringify(inBar))

  // ---- logged in and not an LP: the folder still has its lock, and what is locked in it is still locked
  folder = await locked(p)
  check('logged in and not an LP, the folder is still locked', folder.lock && folder.says === 'Updates, locked', JSON.stringify(folder))
  await A.fromBench(p, 'updates')
  await p.waitForTimeout(900)
  const standard = await p.evaluate((W) => { const w = document.querySelector(W); return { open: w.hasAttribute('data-open'), rows: [...w.querySelectorAll('.upd-row')].map((r) => `${r.querySelector('b').textContent}:${r.dataset.state}`).join(' | '), note: w.querySelector('.upd-note p')?.textContent.trim(), ways: [...w.querySelectorAll('.upd-note button')].map((b) => b.textContent.trim()).join(' | '), foot: w.querySelector('.upd-foot')?.innerText.replace(/\s*\n\s*/g, ' / '), title: document.title } }, W)
  check('opened, it shows them the update that is for everyone and the rest locked, with the way to ask about becoming an LP and no Log In', standard.open && standard.rows === 'Shrug Capital Update:open | Update 1:closed | Update 2:closed | Update 3:closed | Update 4:closed' && standard.note === 'Updates with a lock are for Shrug LPs only.' && standard.ways === 'Enquire about becoming an LP' && /^5 documents · Prepared for /.test(standard.foot) && /^Updates/.test(standard.title), JSON.stringify(standard))

  // ---- the account sheet
  await p.locator('.menubar__login').click()
  await p.waitForTimeout(300)
  let acct = await p.evaluate(() => ({ name: document.querySelector('.account').getAttribute('aria-label'), who: [...document.querySelectorAll('.account__who b, .account__who small')].map((el) => el.textContent).join(' / '), rows: [...document.querySelectorAll('.account__row')].map((r) => r.firstChild.textContent.trim()), points: document.querySelector('.account__row small').textContent, links: document.querySelectorAll('.account a').length }))
  check('logged in, the sheet has who they are, their points, My VIP (a row that opens its window: nothing here is a link), their name and picture, and Log Out', acct.name === 'Your account' && acct.who === 'Riley Chen / Member' && acct.rows.join(' | ') === 'Points | Open My VIP | Edit Name and Picture… | Change Era (Beta) | Log Out' && /^200 pts · \$20/.test(acct.points) && acct.links === 0, JSON.stringify(acct))
  await p.keyboard.press('Escape')

  // ---- a reload keeps them in; Log Out; and the next time they are texted at the number they gave
  await p.reload({ waitUntil: 'load' })
  await p.waitForTimeout(2200)
  check('a reload: still logged in', (await bar(p)).trim() === 'Riley')
  await p.locator('.menubar__login').click()
  await p.locator('.account__row', { hasText: 'Log Out' }).click()
  await p.waitForTimeout(900)
  check('Log Out: the bar says Log In, and the folder’s window is gone', (await bar(p)) === 'Log In' && (await p.evaluate((W) => !document.querySelector(`${W}[data-open]`), W)))
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('riley@example.test')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  check('the next time, they are texted at their number, and told only where it ends', (await head(p)) === 'Enter the code' && (await lead(p)) === 'Texted to your number ending in 34.')
  await p.keyboard.type('135790')
  await p.waitForTimeout(1500)
  check('and the code alone lets them in: nothing more is asked', (await bar(p)).trim() === 'Riley' && (await p.locator('.account').count()) === 0)
  check('nothing went wrong on the way', t.errors.length === 0, t.errors.join(' | '))
  await t.ctx.close()

  // ---- someone on the list: their inbox first, then a number, then their folder
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('lp@example.test')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  check('an address on the list is confirmed by its inbox first, most of it hidden', (await head(p)) === 'Check your inbox' && (await lead(p)) === 'We emailed six digits to l•••••@example.test to confirm it’s you.')
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  check('then a phone number, for next time', (await head(p)) === 'Email confirmed' && /how you’ll log in next time/.test(await lead(p)) && (await p.evaluate(() => document.activeElement?.type)) === 'tel')
  await p.keyboard.type('4155550177')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  check('then their name, with the one Shrug has for them written in', (await head(p)) === 'What’s your name?' && (await p.locator('.account input[type=text]').inputValue()) === 'Jordan Avery')
  await p.locator('.account__go').click()
  await p.waitForTimeout(1100)
  const lp = await p.evaluate(() => ({ bar: [...document.querySelector('.menubar__login').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim(), note: document.querySelector('.desk-note')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? '', picked: [...document.querySelectorAll('.desk__item[data-picked]')].map((i) => i.dataset.desk).join(' '), win: document.querySelectorAll('.wf[data-open]').length }))
  // (the folder that is picked is the Bench, which Updates is in: Dom, 30 Nov. Whether Updates has lost its lock
  // is looked at in the Bench, below, once the note has been pressed)
  // (two: the updates of the two funds they are in. The Shrug Capital Update was anyone's before they logged in, and is not counted)
  check('an LP is in: the desk says Updates is unlocked, and how many documents were written for their funds; the Bench, which it is in, is picked, and nothing opens by itself', lp.bar === 'Jordan' && lp.note === 'Updates is unlocked / Two documents written for your funds.' && lp.picked === 'bench' && lp.win === 0, JSON.stringify(lp))
  // The note is said where a Mac's notifications are, in the screen's top right corner (Dom, 1 Dec: it stood to the
  // left of the desk's icons until then), and it has that corner first: word of a reply that arrived while it is up
  // would come down under it, one under the other, and not over it
  const corner = await p.evaluate(() => { const note = document.querySelector('.desk-note')?.getBoundingClientRect(); const news = document.querySelector('.notify')?.getBoundingClientRect(); const bar = document.querySelector('.menubar').getBoundingClientRect().bottom; return note && news ? { right: Math.round(innerWidth - note.right), top: Math.round(note.top - bar), wide: Math.round(note.width), under: Math.round(news.top - note.bottom), level: Math.round(Math.abs(news.left - note.left) + Math.abs(news.right - note.right)), icons: [...document.querySelectorAll('.desk__item')].filter((icon) => { const r = icon.getBoundingClientRect(); return r.left < note.right && r.right > note.left && r.top < note.bottom && r.bottom > note.top }).length } : null })
  check('the note is in the screen’s top right corner, 16 from its right edge and 10 under the menu bar, over the desk’s icons and as wide as a notification; one that arrived now would come down 10 under it, in line with it', !!corner && corner.right === 16 && corner.top === 10 && corner.wide === 352 && corner.under === 10 && corner.level === 0 && corner.icons >= 1, JSON.stringify(corner))
  await p.locator('.desk-note').click()
  await p.waitForTimeout(900)
  const win = await p.evaluate((W) => { const w = document.querySelector(W); return { front: document.querySelector('.wf[data-active]')?.dataset.app, title: document.title, rows: [...w.querySelectorAll('.upd-row')].map((r) => `${r.querySelector('b').textContent} / ${r.querySelector('.s').textContent.trim()}`), chip: w.querySelector('.updbar .v-chip')?.textContent.trim(), foot: w.querySelector('.upd-foot')?.innerText.replace(/\s*\n\s*/g, ' / '), menu: document.querySelector('.menubar__menu[data-strong] .menubar__title')?.textContent, note: document.querySelectorAll('.desk-note').length } }, W)
  check('pressed, the note opens the folder, in front, named in the bar and in the tab', win.front === 'updates' && /^Updates/.test(win.title) && win.menu === 'Updates' && win.note === 0, JSON.stringify(win))
  // (what is in the folder, and what a document does when it is opened, is preview.cjs's)
  check('it holds what this LP, who is in Shrug 2 and 4, is shown: the one for everyone and the updates written for their two funds to open, and the other funds’ to ask for', win.rows.join(' | ') === 'Shrug Capital Update / Open | Update 1 / Request | Update 2 / Open | Update 3 / Request | Update 4 / Open', win.rows.join(' | '))
  check('its bar says whose it is, and its foot who it was prepared for and where a document opens', win.chip === 'LP · Shrug 2, 4' && win.foot === '5 documents · Prepared for Jordan Avery / Opens in Preview', JSON.stringify({ chip: win.chip, foot: win.foot }))
  folder = await locked(p)
  check('in the Bench, an LP’s Updates folder has lost its lock, and no longer says it is locked', !folder.lock && folder.says === 'Updates', JSON.stringify(folder))
  check('neither the folder nor the Bench is in the Dock', (await p.evaluate(() => document.querySelectorAll('.dock [data-dock-app="updates"], .dock [data-dock-app="bench"]').length)) === 0)
  await p.locator('.menubar__login').click()
  await p.waitForTimeout(300)
  acct = await p.evaluate(() => ({ who: [...document.querySelectorAll('.account__who b, .account__who small')].map((el) => el.textContent).join(' / '), rows: [...document.querySelectorAll('.account__row')].map((r) => r.firstChild.textContent.trim()), points: document.querySelector('.account__row small').textContent }))
  check('an LP’s sheet says which funds, and has the way to Updates', acct.who === 'Jordan Avery / LP · Shrug 2, Shrug 4' && acct.rows.join(' | ') === 'Points | Open My VIP | Open Updates | Edit Name and Picture… | Change Era (Beta) | Log Out' && /^8,400 pts · \$840/.test(acct.points), JSON.stringify(acct))
  check('nothing went wrong on the way', t.errors.length === 0, t.errors.join(' | '))
  await t.ctx.close()

  // ---- someone at a listed domain (Dom, 1 Dec: "We do want the ability to whitelist entire email handles
  // (...@ramp.com)"; the demo's five domains are samples, store/shared/sample.ts): on the list at once, in no fund.
  // Their address is proved by its inbox first, as anyone's on the list is
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await p.locator('.menubar__login').click()
  // (an address that only looks like one at a listed domain is anybody's: it is asked for a number, as someone new is)
  const near = []
  for (const address of ['casey@notramp.com', 'casey@mail.ramp.com', 'casey@ramp.com.example.com']) {
    await p.locator('.account input[type=email]').fill(address)
    await p.keyboard.press('Enter')
    await p.waitForTimeout(900)
    near.push(await head(p))
    await p.locator('.account__link', { hasText: 'Use a different email' }).click()
    await p.waitForTimeout(300)
  }
  check('an address at a name that only ends or begins as a listed domain does, or at a part of one, is not on the list: it is asked for a phone number, as someone new is', near.join(' | ') === 'What’s your number? | What’s your number? | What’s your number?', near.join(' | '))
  await p.locator('.account input[type=email]').fill('Casey@Ramp.com')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  // (the sheet says the address back as it was typed; the domain is read without regard to capitals)
  check('an address at a listed domain, capitals or none, is confirmed by its inbox first', (await head(p)) === 'Check your inbox' && (await lead(p)) === 'We emailed six digits to C•••••@Ramp.com to confirm it’s you.', `${await head(p)} / ${await lead(p)}`)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  check('then a phone number, for next time', (await head(p)) === 'Email confirmed' && (await p.evaluate(() => document.activeElement?.type)) === 'tel')
  await p.keyboard.type('4155550166')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  check('then their name, which is theirs to give: Shrug has none for them', (await head(p)) === 'What’s your name?' && (await p.locator('.account input[type=text]').inputValue()) === '')
  await p.keyboard.type('Casey Sample')
  await p.locator('.account__go').click()
  await p.waitForTimeout(1100)
  const listed = await p.evaluate(() => ({ bar: [...document.querySelector('.menubar__login').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim(), note: document.querySelectorAll('.desk-note').length, win: document.querySelectorAll('.wf[data-open]').length }))
  check('they are in, and nothing says a folder is unlocked: they are in no fund', listed.bar === 'Casey' && listed.note === 0 && listed.win === 0, JSON.stringify(listed))
  await p.locator('.menubar__login').click()
  await p.waitForTimeout(300)
  acct = await p.evaluate(() => ({ who: [...document.querySelectorAll('.account__who b, .account__who small')].map((el) => el.textContent).join(' / '), rows: [...document.querySelectorAll('.account__row')].map((r) => r.firstChild.textContent.trim()), points: document.querySelector('.account__row small').textContent }))
  check('their sheet says what they are on the list as, Investor, with no fund; they begin with what any account does; and it has no way to Updates', acct.who === 'Casey Sample / Investor' && acct.rows.join(' | ') === 'Points | Open My VIP | Edit Name and Picture… | Change Era (Beta) | Log Out' && /^200 pts · \$20/.test(acct.points), JSON.stringify(acct))
  await p.keyboard.press('Escape')
  folder = await locked(p)
  await A.fromBench(p, 'updates')
  await p.waitForSelector(`${W}[data-open] .upd-row`, { timeout: 15000 })
  await p.waitForTimeout(600)
  const theirs = await p.evaluate((W) => { const w = document.querySelector(W); return { rows: [...w.querySelectorAll('.upd-row')].map((r) => `${r.querySelector('b').textContent}:${r.dataset.state}`).join(' | '), note: w.querySelector('.upd-note p')?.textContent.trim(), ways: [...w.querySelectorAll('.upd-note button')].map((b) => b.textContent.trim()).join(' | '), chip: w.querySelector('.updbar .v-chip')?.textContent.trim() ?? null } }, W)
  check('on the list and not an LP, the Updates folder is as a member’s: locked in the Bench, the Shrug Capital Update to read and each fund’s update locked, with the way to ask about becoming an LP', folder.lock && folder.says === 'Updates, locked' && theirs.rows === 'Shrug Capital Update:open | Update 1:closed | Update 2:closed | Update 3:closed | Update 4:closed' && theirs.note === 'Updates with a lock are for Shrug LPs only.' && theirs.ways === 'Enquire about becoming an LP' && theirs.chip === null, JSON.stringify({ folder, theirs }))
  check('nothing went wrong on the way (a listed domain)', t.errors.length === 0, t.errors.join(' | '))
  await t.ctx.close()

  // ---- too many tries
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('sam@example.test')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('4155550155')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  for (let i = 0; i < 5; i++) {
    await p.keyboard.type('000000')
    await p.waitForTimeout(1000)
  }
  const paused = await p.evaluate(() => ({ head: document.querySelector('.account__head').textContent, lead: document.querySelector('.account__lead').textContent, go: document.querySelector('.account__go').textContent.trim(), off: document.querySelector('.account__go').disabled, help: document.querySelector('.account__link')?.textContent.trim() }))
  check('five wrong codes: too many tries, with how long until another, and a way to ask Shrug', paused.head === 'Too many tries' && /new codes are paused for this number/.test(paused.lead) && /^Try again in 0:\d\d$/.test(paused.go) && paused.off && paused.help === 'Message Shrug for help', JSON.stringify(paused))
  await t.ctx.close()

  // ---- arriving by a personal link: the email is already confirmed, and only a number is asked for
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&login=link' })
  p = t.page
  await p.waitForTimeout(2000)
  const linked = await p.evaluate(() => ({ head: document.querySelector('.account__head')?.textContent ?? '', lead: document.querySelector('.account__lead')?.textContent ?? '', focus: document.activeElement?.type, address: location.search, bar: [...document.querySelector('.menubar__login').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim() }))
  check('a personal link: the sheet is down, welcomes them by name and asks only for a number; the address no longer says so', linked.head === 'Welcome, Jordan' && /^Your link confirmed lp@example\.com\. Add a phone number to finish\./.test(linked.lead) && linked.focus === 'tel' && !/login/i.test(linked.address) && linked.bar === 'Jordan', JSON.stringify(linked))
  await t.ctx.close()

  // ---- asked for by its address without logging in: what anyone is shown of it, and the way in under that
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&open=updates' })
  await t.page.waitForTimeout(2000)
  const byAddress = await t.page.evaluate((W) => ({ rows: [...document.querySelectorAll(`${W} .upd-row`)].map((r) => r.dataset.state).join(' '), note: document.querySelector(`${W} .upd-note p`)?.textContent.trim() ?? '', ways: [...document.querySelectorAll(`${W} .upd-note button`)].map((b) => b.textContent.trim()).join(' | ') }), W)
  check('opened by its address by a visitor, the folder has the update for everyone and the rest locked, with Log In under them', byAddress.rows === 'open closed closed closed closed' && /^Updates with a lock are for Shrug LPs only\./.test(byAddress.note) && byAddress.ways === 'Log In | Enquire about becoming an LP', JSON.stringify(byAddress))
  await t.page.locator(`${W} .upd-note .v-btn`).click()
  await t.page.waitForTimeout(400)
  check('which lets down the sheet, for Updates', (await head(t.page)) === 'Log in to open Updates')
  await t.ctx.close()

  // ---- a phone has neither
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still' })
  await t.page.waitForTimeout(1500)
  check('a phone has no Log In and no folder: neither the Bench nor Updates is on a desk there', (await t.page.locator('.menubar__login, [data-desk="updates"], [data-desk="bench"]').count()) === 0)
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all passed')
  process.exit(failed ? 1 : 0)
})()
