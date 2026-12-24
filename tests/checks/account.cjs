// Log In, at the right of the menu bar: the one sheet (design/v1, SignIn-*), and the Updates folder, which is
// locked to everyone but Shrug's LPs. (It was always out on the desk until 30 Nov, when Dom put it in the Bench, a folder whose place Apps took on 1 Dec;
// the folder in the desk's corner: that is where it is opened from here, and where its lock is.) (The site is
// built as a demo until the store's server is live: a stand-in in the browser answers by the server's own rules.
// Nothing is sent, any six digits but 000000 are right, an address beginning "lp" is on the list as an LP, and
// one at a domain the demo has listed is on the list in no fund. See src/os/account.ts, and docs/access.md
// for what each level may open, which access.cjs holds.)
// How someone logs in is held here (Dom, 1 Dec): every address is proved by six digits to its inbox before any
// number is asked; that logs nobody in, on the list or not; a number and its six digits finish it; the sheet put
// away part-way leaves the bar saying Log In; a number that is on another account is refused in so many words
// and nobody is logged in; a number that is lost is got round by email; a personal link stands for the inbox's
// code and no more; and a phone's tray has the same steps.
//   node account.cjs http://127.0.0.1:4273/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE
/** Shrug's faces, by name, as the rules shared by the demo and the server keep them: the set a new account's picture is chosen from. */
const FACE_IDS = [...require('fs').readFileSync(require('path').join(__dirname, '../../store/shared/faces.ts'), 'utf8').matchAll(/id: '(face-[a-z0-9-]+)'/g)].map((m) => m[1])

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  const W = '.wf[data-app="updates"]'
  const B = A.APPS_PANEL
  const desk = (p) => p.evaluate(() => [...document.querySelectorAll('.desk__item')].map((i) => i.dataset.desk).join(' '))
  /** What Log In says in the bar: its words, without the picture beside them (an emoji or an initial, which is not read out). */
  const bar = (p) => p.evaluate(() => [...document.querySelector('.menubar__login').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim())
  const head = (p) => p.locator('.account__head').innerText()
  const lead = (p) => p.locator('.account__lead').first().innerText()
  /** Apps: let down from its icon in the desk's corner, if it is not up; and put away again (it is over everything while it is up). */
  const bench = (p) => A.apps(p)
  const away = (p) => A.appsAway(p)
  /** The Updates folder, where it is: in Apps. Whether it has its lock there, and what it says of itself. (Apps is put away again once it has been looked at.) */
  const locked = async (p) => { await bench(p); const got = await p.evaluate((B) => { const u = document.querySelector(`${B} .appsp__app[data-apps="updates"]`); return { lock: !!u.querySelector('[data-lock]'), says: u.getAttribute('aria-label') } }, B); await away(p); return got }
  const boxes = (p) => p.evaluate(() => [...document.querySelectorAll('.account__boxes span')].map((s) => s.textContent).join(''))

  // ---- a visitor: Log In is in the bar, and the folder is in Apps, locked
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1600)
  check('a visitor: the bar says Log In, after the menus and before the clock', (await bar(p)) === 'Log In' && (await p.evaluate(() => { const s = document.querySelector('.menubar__status'); return s.firstElementChild.classList.contains('menubar__account') && s.lastElementChild.classList.contains('menubar__clock') })))
  // (Updates was the first of them until 30 Nov: it is in Apps now, which is by itself after the line, where the Bench folder was)
  check('the desk has Accredited Investors Only first, then Portfolio, Wallpapers and the rest, in their order, then the three up the left and Apps under them; Updates is not out on the desk', (await desk(p)) === [...A.DESK.map(([id]) => id), ...A.UP_LEFT.map(([id]) => id), A.APPS[0]].join(' ') && (await p.locator('[data-desk="updates"]').count()) === 0, await desk(p))
  let folder = await locked(p)
  check('in Apps, the Updates folder is locked, and says so', folder.lock && folder.says === 'Updates, locked', JSON.stringify(folder))
  // (on the desk, picked, it had a line under it that said who it was for. In Apps it has its lock and its
  // name, and its own window says who the locks are for: the next checks. Apps is anyone's to open)
  await bench(p)
  const drawn = await p.evaluate((B) => { const u = document.querySelector(`${B} .appsp__app[data-apps="updates"]`); const lock = u.querySelector('[data-lock]').getBoundingClientRect(); const icon = u.querySelector('.appsp__icon').getBoundingClientRect(); const b = document.querySelector('[data-desk="apps"]'); return { lock: [Math.round(lock.width), Math.round(lock.height)], on: lock.left >= icon.left - 1 && lock.right <= icon.right + 1 && lock.top >= icon.top - 1 && lock.bottom <= icon.bottom + 1, name: u.querySelector('.appsp__name').textContent, under: u.querySelector('.appsp__name').getBoundingClientRect().top >= icon.bottom, bench: b.getAttribute('aria-label'), benchLock: !!b.querySelector('[data-lock]'), benchTip: !!b.closest('.desk__cell').querySelector('.desk__tip') } }, B)
  check('its lock is drawn on its folder there, with its name under it; Apps itself has no lock, and no line about who it is for', drawn.lock[0] >= 12 && drawn.lock[1] >= 12 && drawn.on && drawn.name === 'Updates' && drawn.under && drawn.bench === A.APPS[1] && !drawn.benchLock && !drawn.benchTip, JSON.stringify(drawn))

  // ---- opened by a visitor, the folder opens (Dom, 27 Nov: one update is for everyone; 30 Nov: it is the
  // general Shrug Capital Update, and Updates 1 to 4 are each their own fund's): that one to read, first, the
  // rest named and locked, and under them what the locks mean and the two ways past them. Log In there lets
  // the sheet down, which says what for
  await A.fromApps(p, 'updates')
  await p.waitForSelector(`${W}[data-open] .upd-row`, { timeout: 15000 })
  await p.waitForTimeout(500)
  const anyone = await p.evaluate((W) => { const w = document.querySelector(W); return { rows: [...w.querySelectorAll('.upd-row')].map((r) => `${r.querySelector('b').textContent}:${r.dataset.state}:${r.querySelector('.s').textContent.trim()}`).join(' | '), note: w.querySelector('.upd-note p')?.textContent.trim(), ways: [...w.querySelectorAll('.upd-note button')].map((b) => b.textContent.trim()).join(' | '), chip: w.querySelector('.updbar .v-chip')?.textContent.trim() ?? null, foot: w.querySelector('.upd-foot')?.innerText.replace(/\s*\n\s*/g, ' / '), sheet: document.querySelectorAll('.account').length } }, W)
  check('opened by a visitor, it opens: the update that is for everyone to read, first, and each fund’s by name, with a lock', anyone.rows === 'Shrug Capital Update:open:Open | Update 1:closed:LPs only | Update 2:closed:LPs only | Update 3:closed:LPs only | Update 4:closed:LPs only' && anyone.sheet === 0, anyone.rows)
  check('under them it says what the locks mean, with Log In and the way to ask about becoming an LP; its foot names nobody', anyone.note === 'Updates with a lock are for Shrug LPs only. Log in with your LP email to open yours.' && anyone.ways === 'Log In | Enquire about becoming an LP' && anyone.chip === null && anyone.foot === '5 documents / Opens in Preview', JSON.stringify(anyone))
  // (a locked row that is picked has its name as white on the blue as its other words: it kept the grey it has unpicked)
  await p.locator(`${W} .upd-row[data-state="closed"] small`).nth(1).click()
  const lit = await p.evaluate(async (W) => {
    const os = document.querySelector('.os')
    const was = os.getAttribute('data-theme')
    const got = []
    for (const theme of ['light', 'dark']) {
      os.setAttribute('data-theme', theme)
      await new Promise((done) => setTimeout(done, 300))
      const row = document.querySelector(`${W} .upd-row.on`)
      const other = document.querySelector(`${W} .upd-row[data-state="closed"]:not(.on)`)
      got.push({ theme, words: [...row.querySelectorAll('b, small, .d, .t')].map((el) => getComputedStyle(el).color), other: getComputedStyle(other.querySelector('b')).color })
    }
    os.setAttribute('data-theme', was)
    return got
  }, W)
  check('a locked row that is picked has every word on it white, its name too, light and dark; one that is not keeps its name in the second ink', lit.every((one) => one.words.length === 4 && one.words.every((c) => c === 'rgb(255, 255, 255)') && one.other !== 'rgb(255, 255, 255)'), JSON.stringify(lit))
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

  // ---- someone new (Dom, 1 Dec: "On non-whitelisted emails, we jump straight to this step. We should still verify
  // their email to prove that they are the person that owns that email"): the six digits their inbox was sent
  // before any number is asked, and those log nobody in. Then a number, and six digits by text
  await p.locator('.account input[type=email]').fill('riley@example.test')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  const inbox = await p.evaluate(() => { const f = document.querySelector('.account__code input'); return { head: document.querySelector('.account__head').textContent, lead: document.querySelector('.account__lead')?.textContent.trim() ?? '', focus: !!f && document.activeElement === f, mode: f?.getAttribute('autocomplete'), boxes: document.querySelectorAll('.account__boxes span').length, number: document.querySelectorAll('.account input[type=tel]').length, back: [...document.querySelectorAll('.account__link')].map((l) => l.textContent.trim()).join('|') } })
  check('an address nobody has is asked for the six digits its inbox was sent before any number, most of the address hidden; and may go back to give another', inbox.head === 'Check your inbox' && inbox.lead === 'We emailed six digits to r•••••@example.test to confirm it’s you.' && inbox.focus && inbox.mode === 'one-time-code' && inbox.boxes === 6 && inbox.number === 0 && inbox.back === 'Use a different email', JSON.stringify(inbox))
  await p.keyboard.type('000000')
  await p.waitForTimeout(1100)
  check('a wrong code from an inbox says so, and proves nothing: no number is asked for', (await p.locator('.account__said').innerText()) === 'That code isn’t right. Four tries left.' && (await head(p)) === 'Check your inbox' && (await bar(p)) === 'Log In')
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  /** What the demo keeps of who is logged in, and of how many accounts there are (src/os/account.ts). */
  const kept = (p) => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shrug:account-demo.v2') ?? 'null'); return { in: s?.in ?? null, rows: Object.keys(s?.rows ?? {}).length } })
  const number = await p.evaluate(() => ({ head: document.querySelector('.account__head').textContent, lead: document.querySelector('.account__lead')?.textContent.trim() ?? '', focus: document.activeElement?.type, go: document.querySelector('.account__go').textContent.trim(), off: document.querySelector('.account__go').disabled, back: [...document.querySelectorAll('.account__link')].map((l) => l.textContent.trim()).join('|') }))
  check('the right one confirms the address, and then a phone number is asked for, to finish: it says what the number is for', number.head === 'Email confirmed' && number.lead === 'Add a phone number to finish. It’s how you’ll log in next time, with a texted code.' && number.focus === 'tel' && number.go === 'Text Me a Code' && number.off && number.back === 'Use a different email', JSON.stringify(number))
  let demo = await kept(p)
  check('nobody is logged in by it: the bar still says Log In, and no account has been made', (await bar(p)) === 'Log In' && demo.in === null && demo.rows === 0, `${await bar(p)} ${JSON.stringify(demo)}`)
  // (put away part-way, they are logged out; and beginning again with the same address begins with its inbox again)
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  const away1 = { sheet: await p.locator('.account').count(), bar: await bar(p) }
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1800)
  demo = await kept(p)
  check('the sheet put away part-way leaves them logged out: the bar says Log In, and still does after a reload', away1.sheet === 0 && away1.bar === 'Log In' && (await bar(p)) === 'Log In' && demo.in === null && demo.rows === 0, JSON.stringify({ away1, demo }))
  await p.locator('.menubar__login').click()
  await p.waitForTimeout(300)
  const again = await head(p)
  await p.locator('.account input[type=email]').fill('riley@example.test')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  check('let down again it begins again, with the email; and the same address is asked for its inbox’s six digits again', again === 'Welcome to Shrug VIP' && (await head(p)) === 'Check your inbox', `${again} > ${await head(p)}`)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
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
  check('a wrong code says so and how many tries are left, stays in its boxes, and a new one can be sent', wrong.said === 'That code isn’t right. Four tries left.' && wrong.bad && (await boxes(p)) === '000000' && wrong.links === 'Send a new code|Use a different email' && (await bar(p)) === 'Log In', JSON.stringify(wrong))

  // ---- the right code, and then a name, and nothing after it (Dom, 1 Dec: "Remove emojis from sign up flow.
  // Just have them enter a name and randomly choose an emoji")
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  const mine = await p.evaluate(() => ({ head: document.querySelector('.account__head').textContent, name: document.querySelector('.account input[type=text]').value, done: document.querySelector('.account__go').disabled, go: document.querySelector('.account__go').textContent, faces: document.querySelectorAll('.account__faces, .account [role=radio], .account .face').length, says: document.querySelector('.account').innerText }))
  check('the right code, typed over the wrong one: then it asks their name and nothing else: no faces, no photo to upload, and not a word of choosing a picture', mine.head === 'What’s your name?' && mine.name === '' && mine.done && mine.go === 'Done' && mine.faces === 0 && !/picture|emoji|photo|choose/i.test(mine.says), JSON.stringify(mine))
  // (the card is printed with this name, so the first time it is asked it is not skipped)
  await p.keyboard.press('Escape'); await p.waitForTimeout(250)
  await p.mouse.click(700, 600); await p.waitForTimeout(250)
  check('the first time, the name is not skipped: Escape, and a click on the desk, leave it there', (await p.locator('.account').count()) === 1 && (await head(p)) === 'What’s your name?')
  await p.locator('.account input[type=text]').click()
  await p.keyboard.type('Riley Chen')
  await p.locator('.account__go').click()
  await p.waitForTimeout(1100)
  const inBar = { text: await bar(p), ...(await p.evaluate(() => ({ face: !!document.querySelector('.menubar__login .face--emoji[aria-hidden]'), sheet: document.querySelectorAll('.account').length, picture: Object.values(JSON.parse(localStorage.getItem('shrug:account-demo.v2')).rows).find((r) => r.name === 'Riley Chen')?.picture ?? null }))) }
  check('Done: the account is made with one of Shrug’s faces, chosen for them; the bar has it and their first name, and the sheet is away', inBar.text === 'Riley' && inBar.face && inBar.sheet === 0 && FACE_IDS.includes(inBar.picture?.face), JSON.stringify(inBar))
  // (the faces are still theirs to change, afterwards: "Edit Name and Picture…" is the same sheet with them in it)
  await p.locator('.menubar__login').click(); await p.waitForTimeout(500)
  await p.locator('.account__row', { hasText: 'Edit Name and Picture' }).click(); await p.waitForTimeout(500)
  const editor = await p.evaluate(() => ({ head: document.querySelector('.account__head')?.textContent, name: document.querySelector('.account input[type=text]')?.value, faces: document.querySelectorAll('.account__faces [role=radio]').length, picked: document.querySelector('.account__faces [aria-checked=true]')?.getAttribute('aria-label'), upload: document.querySelector('.account__faces [data-upload]')?.getAttribute('aria-label') }))
  check('and Edit Name and Picture… has their name, the faces with the one they were given picked, and a photo of their own to upload', editor.head === 'Name and picture' && editor.name === 'Riley Chen' && editor.faces === FACE_IDS.length + 1 && !!editor.picked && editor.upload === 'Upload a photo', JSON.stringify(editor))
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)

  // ---- logged in and not an LP: the folder still has its lock, and what is locked in it is still locked
  folder = await locked(p)
  check('logged in and not an LP, the folder is still locked', folder.lock && folder.says === 'Updates, locked', JSON.stringify(folder))
  await A.fromApps(p, 'updates')
  await p.waitForTimeout(900)
  const standard = await p.evaluate((W) => { const w = document.querySelector(W); return { open: w.hasAttribute('data-open'), rows: [...w.querySelectorAll('.upd-row')].map((r) => `${r.querySelector('b').textContent}:${r.dataset.state}`).join(' | '), note: w.querySelector('.upd-note p')?.textContent.trim(), ways: [...w.querySelectorAll('.upd-note button')].map((b) => b.textContent.trim()).join(' | '), foot: w.querySelector('.upd-foot')?.innerText.replace(/\s*\n\s*/g, ' / '), title: document.title } }, W)
  check('opened, it shows them the update that is for everyone and the rest locked, with the way to ask about becoming an LP and no Log In', standard.open && standard.rows === 'Shrug Capital Update:open | Update 1:closed | Update 2:closed | Update 3:closed | Update 4:closed' && standard.note === 'Updates with a lock are for Shrug LPs only.' && standard.ways === 'Enquire about becoming an LP' && /^5 documents · Prepared for /.test(standard.foot) && /^Updates/.test(standard.title), JSON.stringify(standard))

  // ---- the account sheet
  await p.locator('.menubar__login').click()
  await p.waitForTimeout(300)
  let acct = await p.evaluate(() => ({ name: document.querySelector('.account').getAttribute('aria-label'), who: [...document.querySelectorAll('.account__who b, .account__who small')].map((el) => el.textContent).join(' / '), rows: [...document.querySelectorAll('.account__row')].map((r) => r.firstChild.textContent.trim()), says: document.querySelector('.account__menu').innerText.replace(/\s+/g, ' '), links: document.querySelectorAll('.account a').length }))
  // (its first row was their points, "200 pts · $20", until points were taken out of the product: Dom, 1 Dec)
  check('logged in, the sheet has who they are, .VIP (a row that opens its window: nothing here is a link), their name and picture, and Log Out; it has no row for points, and nothing in it says them', acct.name === 'Your account' && acct.who === 'Riley Chen / Member' && acct.rows.join(' | ') === 'Open .VIP | Edit Name and Picture… | My Profile | Change Era (Beta) | Log Out' && !/points?\b|\bpts\b|\$\d/i.test(acct.says) && acct.links === 0, JSON.stringify(acct))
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
  check('under the six boxes is the way to have the code by email in place of the text, for a number that is lost, and the way back to another address', (await p.evaluate(() => [...document.querySelectorAll('.account__link')].map((l) => l.textContent.trim()).join('|'))) === 'Email me a code|Use a different email')
  await p.keyboard.type('135790')
  await p.waitForTimeout(1500)
  check('and the code alone lets them in: nothing more is asked', (await bar(p)).trim() === 'Riley' && (await p.locator('.account').count()) === 0)
  check('nothing went wrong on the way', t.errors.length === 0, t.errors.join(' | '))
  await t.ctx.close()

  // ---- someone on the list: their inbox first, then a number, and only then their folder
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
  check('then a phone number, to finish, and for next time', (await head(p)) === 'Email confirmed' && (await lead(p)) === 'Add a phone number to finish. It’s how you’ll log in next time, with a texted code.' && (await p.evaluate(() => document.activeElement?.type)) === 'tel')
  // (Dom, 1 Dec: "I was still considered logged in even though my phone number was registered with another
  // account". Until then an address on the list was logged in by its inbox's code, and asked for a number after.
  // Now nobody is logged in between the two codes: put away here, the bar says Log In and their folder keeps its lock)
  const notYet = { bar: await bar(p), ...(await kept(p)), note: await p.locator('.desk-note').count() }
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  folder = await locked(p)
  check('an address on the list is not logged in until its number is proved: with its inbox’s six digits right, the bar says Log In and nothing says a folder is unlocked; and with the sheet put away there, it still says Log In and their Updates folder still has its lock', notYet.bar === 'Log In' && notYet.in === null && notYet.rows === 0 && notYet.note === 0 && (await bar(p)) === 'Log In' && folder.lock && folder.says === 'Updates, locked', JSON.stringify({ notYet, folder }))
  await away(p)
  // (let down again, it is where it was put away: at the number, with the keyboard in its field. Dom, 2 Dec)
  await p.locator('.menubar__login').click()
  await p.waitForTimeout(400)
  check('let down again, the sheet is where it was put away, at the number, with the keyboard in its field', (await head(p)) === 'Email confirmed' && (await p.evaluate(() => document.activeElement?.type)) === 'tel', await head(p))
  await p.keyboard.type('4155550177')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  check('then their name, with the one Shrug has for them written in', (await head(p)) === 'What’s your name?' && (await p.locator('.account input[type=text]').inputValue()) === 'Jordan Avery')
  await p.locator('.account__go').click()
  await p.waitForTimeout(1100)
  const lp = await p.evaluate(() => ({ bar: [...document.querySelector('.menubar__login').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim(), note: document.querySelector('.desk-note')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? '', picked: [...document.querySelectorAll('.desk__item[data-picked]')].map((i) => i.dataset.desk).join(' '), win: document.querySelectorAll('.wf[data-open]').length }))
  // (what is picked is Apps, which Updates is in: Dom, 30 Nov and 1 Dec. Whether Updates has lost its lock
  // is looked at in Apps, below, once the note has been pressed)
  // (two: the updates of the two funds they are in. The Shrug Capital Update was anyone's before they logged in, and is not counted)
  check('an LP is in: the desk says Updates is unlocked, and how many documents were written for their funds; Apps, which it is in, is picked, and nothing opens by itself', lp.bar === 'Jordan' && lp.note === 'Updates is unlocked / Two documents written for your funds.' && lp.picked === 'apps' && lp.win === 0 && (await p.locator(A.APPS_PANEL).count()) === 0, JSON.stringify(lp))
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
  check('in Apps, an LP’s Updates folder has lost its lock, and no longer says it is locked', !folder.lock && folder.says === 'Updates', JSON.stringify(folder))
  check('neither the folder nor Apps is in the Dock', (await p.evaluate(() => document.querySelectorAll('.dock [data-dock-app="updates"], .dock [data-dock-app="apps"], .dock [data-dock-app="bench"]').length)) === 0)
  await p.locator('.menubar__login').click()
  await p.waitForTimeout(300)
  acct = await p.evaluate(() => ({ who: [...document.querySelectorAll('.account__who b, .account__who small')].map((el) => el.textContent).join(' / '), rows: [...document.querySelectorAll('.account__row')].map((r) => r.firstChild.textContent.trim()), says: document.querySelector('.account__menu').innerText.replace(/\s+/g, ' ') }))
  check('an LP’s sheet says which funds, and has the way to Updates', acct.who === 'Jordan Avery / LP · Shrug 2, Shrug 4' && acct.rows.join(' | ') === 'Open .VIP | Open Updates | Edit Name and Picture… | My Profile | Change Era (Beta) | Log Out' && !/points?\b|\bpts\b|8,400/i.test(acct.says), JSON.stringify(acct))
  check('nothing went wrong on the way', t.errors.length === 0, t.errors.join(' | '))
  await t.ctx.close()

  // ---- someone at a listed domain (Dom, 1 Dec: "We do want the ability to whitelist entire email handles
  // (...@ramp.com)"; the demo's five domains are samples, store/shared/sample.ts): on the list at once, in no fund.
  // Their address is proved by its inbox first, as every address is
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await p.locator('.menubar__login').click()
  // (every address is asked the same thing first, on the list or not, so the sheet says nothing of which it is
  // until the address is proved. One that only looks like an address at a listed domain is anybody's: the
  // account it makes is a member's)
  const near = []
  for (const address of ['casey@notramp.com', 'casey@ramp.com.example.com', 'casey@mail.ramp.com']) {
    await p.locator('.account input[type=email]').fill(address)
    await p.keyboard.press('Enter')
    await p.waitForTimeout(900)
    near.push(await head(p))
    if (address === 'casey@mail.ramp.com') break
    await p.locator('.account__link', { hasText: 'Use a different email' }).click()
    await p.waitForTimeout(300)
  }
  check('an address at a name that only ends or begins as a listed domain does, or at a part of one, is asked what every address is: the six digits its inbox was sent', near.join(' | ') === 'Check your inbox | Check your inbox | Check your inbox', near.join(' | '))
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  await p.keyboard.type('4155550165')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  await p.keyboard.type('Casey Near')
  await p.locator('.account__go').click()
  await p.waitForTimeout(1100)
  await p.locator('.menubar__login').click()
  await p.waitForTimeout(300)
  const nearWho = await p.evaluate(() => [...document.querySelectorAll('.account__who b, .account__who small')].map((el) => el.textContent).join(' / '))
  check('and is not on the list: the account one of them makes, at a part of a listed domain, is a member’s', nearWho === 'Casey Near / Member', nearWho)
  await p.locator('.account__row', { hasText: 'Log Out' }).click()
  await p.waitForTimeout(900)
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('Casey@Ramp.com')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  // (the sheet says the address back as it was typed; the domain is read without regard to capitals)
  check('an address at a listed domain, capitals or none, is confirmed by its inbox first', (await head(p)) === 'Check your inbox' && (await lead(p)) === 'We emailed six digits to C•••••@Ramp.com to confirm it’s you.', `${await head(p)} / ${await lead(p)}`)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  check('then a phone number, to finish', (await head(p)) === 'Email confirmed' && (await p.evaluate(() => document.activeElement?.type)) === 'tel' && (await bar(p)) === 'Log In')

  // ---- one number, one account (Dom, 1 Dec: "I was still considered logged in even though my phone number was
  // registered with another account"). Given the number the other account has, it is texted as any number is;
  // the refusal comes once its six digits are right, in so many words, and nobody is logged in
  await p.keyboard.type('4155550165')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  const texted = { head: await head(p), lead: await lead(p) }
  await p.keyboard.type('000000')
  await p.waitForTimeout(1100)
  const guessed = await p.locator('.account__said').innerText()
  check('a number that is on another account is texted as any number is, and a wrong code for it is only a wrong code: nothing says whose number it is before its six digits are right', texted.head === 'Enter the code' && texted.lead === 'Texted to +1 (415) 555 0165.' && guessed === 'That code isn’t right. Four tries left.', JSON.stringify({ texted, guessed }))
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  const refused = await p.evaluate(() => ({ head: document.querySelector('.account__head')?.textContent ?? '', said: document.querySelector('.account__said')?.textContent ?? '', alert: document.querySelector('.account__said')?.getAttribute('role'), field: document.querySelector('.account input[type=tel]')?.value ?? null, focus: document.activeElement?.type, go: document.querySelector('.account__go')?.disabled, back: [...document.querySelectorAll('.account__link')].map((l) => l.textContent.trim()).join('|') }))
  check('once they are right it is refused in so many words, at the number, which is still in its field to be changed, with the way to another email still there', refused.head === 'Email confirmed' && refused.said === 'That number is on another account. Use a different number, or log in with that account’s email.' && refused.alert === 'alert' && refused.field === '+1 (415) 555 0165' && refused.focus === 'tel' && refused.go === false && refused.back === 'Use a different email', JSON.stringify(refused))
  demo = await kept(p)
  const refusedTo = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('shrug:account-demo.v2')).rows).join())
  check('and nobody is logged in: not to the address that gave it, for which no account is made, and not to the account the number is on', (await bar(p)) === 'Log In' && demo.in === null && refusedTo === 'casey@mail.ramp.com' && (await p.locator('.desk-note').count()) === 0, JSON.stringify({ bar: await bar(p), demo, refusedTo }))
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1800)
  check('put away there, and after a reload, the bar still says Log In', (await bar(p)) === 'Log In' && (await kept(p)).in === null)
  // (a different number finishes it. Begun again, the address is asked for its inbox's six digits again)
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('Casey@Ramp.com')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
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
  acct = await p.evaluate(() => ({ who: [...document.querySelectorAll('.account__who b, .account__who small')].map((el) => el.textContent).join(' / '), rows: [...document.querySelectorAll('.account__row')].map((r) => r.firstChild.textContent.trim()), says: document.querySelector('.account__menu').innerText.replace(/\s+/g, ' ') }))
  check('their sheet says what they are on the list as, Investor, with no fund; it has no row for points, as nobody’s has; and it has no way to Updates', acct.who === 'Casey Sample / Investor' && acct.rows.join(' | ') === 'Open .VIP | Edit Name and Picture… | My Profile | Change Era (Beta) | Log Out' && !/points?\b|\bpts\b/i.test(acct.says), JSON.stringify(acct))
  await p.keyboard.press('Escape')
  folder = await locked(p)
  await A.fromApps(p, 'updates')
  await p.waitForSelector(`${W}[data-open] .upd-row`, { timeout: 15000 })
  await p.waitForTimeout(600)
  const theirs = await p.evaluate((W) => { const w = document.querySelector(W); return { rows: [...w.querySelectorAll('.upd-row')].map((r) => `${r.querySelector('b').textContent}:${r.dataset.state}`).join(' | '), note: w.querySelector('.upd-note p')?.textContent.trim(), ways: [...w.querySelectorAll('.upd-note button')].map((b) => b.textContent.trim()).join(' | '), chip: w.querySelector('.updbar .v-chip')?.textContent.trim() ?? null } }, W)
  check('on the list and not an LP, the Updates folder is as a member’s: locked in Apps, the Shrug Capital Update to read and each fund’s update locked, with the way to ask about becoming an LP', folder.lock && folder.says === 'Updates, locked' && theirs.rows === 'Shrug Capital Update:open | Update 1:closed | Update 2:closed | Update 3:closed | Update 4:closed' && theirs.note === 'Updates with a lock are for Shrug LPs only.' && theirs.ways === 'Enquire about becoming an LP' && theirs.chip === null, JSON.stringify({ folder, theirs }))
  check('nothing went wrong on the way (a listed domain)', t.errors.length === 0, t.errors.join(' | '))
  await t.ctx.close()

  // ---- a number that is lost: someone whose account has a number is texted there, and under the six boxes is
  // the way to have the code by email in its place. That logs them in, as it always did (their account has a
  // number: it is a first log-in that a number finishes), and they may then give a new number, which another
  // account's number is not
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  /** Someone new makes an account, in the sheet: their inbox's six digits, a number, its six digits, a name. Then Log Out. */
  const joinAndLeave = async (email, phone, name) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account input[type=email]').fill(email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(name); await p.locator('.account__go').click(); await p.waitForTimeout(1100)
    await p.locator('.menubar__login').click()
    await p.locator('.account__row', { hasText: 'Log Out' }).click(); await p.waitForTimeout(900)
  }
  await joinAndLeave('ada@example.test', '4155550181', 'Ada Okoro')
  await joinAndLeave('ben@example.test', '4155550182', 'Ben Adeyemi')
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('ada@example.test')
  await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  const lostAt = `${await head(p)} / ${await lead(p)}`
  await p.locator('.account__link', { hasText: 'Email me a code' }).click(); await p.waitForTimeout(900)
  check('texted at a number they no longer have, they ask for the code by email, and are sent six digits at their address', lostAt === 'Enter the code / Texted to your number ending in 81.' && (await head(p)) === 'Check your inbox' && (await lead(p)) === 'We emailed six digits to a•••••@example.test to confirm it’s you.' && (await bar(p)) === 'Log In', `${lostAt} > ${await head(p)} / ${await lead(p)}`)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  const lost = await p.evaluate(() => ({ head: document.querySelector('.account__head')?.textContent ?? '', lead: document.querySelector('.account__lead')?.textContent ?? '', focus: document.activeElement?.type, back: [...document.querySelectorAll('.account__link')].map((l) => l.textContent.trim()).join('|') }))
  check('a lost number still gets in by email: the inbox’s six digits log them in, their account having a number, and the sheet offers them a new one', (await bar(p)) === 'Ada' && (await kept(p)).in === 'ada@example.test' && lost.head === 'A new number' && lost.lead === 'Add a phone number. It’s how you’ll log in next time, with a texted code.' && lost.focus === 'tel' && lost.back === '', JSON.stringify({ bar: await bar(p), lost }))
  await p.keyboard.type('4155550182'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  const kept2 = await p.evaluate(() => JSON.parse(localStorage.getItem('shrug:account-demo.v2')).rows['ada@example.test'].phone)
  check('a new number that is on another account is refused there too, in the same words; they stay logged in, with the number they had', (await head(p)) === 'A new number' && (await p.locator('.account__said').innerText()) === 'That number is on another account. Use a different number, or log in with that account’s email.' && (await bar(p)) === 'Ada' && kept2 === '+14155550181', JSON.stringify({ head: await head(p), bar: await bar(p), kept2 }))
  await p.locator('.account input[type=tel]').fill('')
  await p.keyboard.type('4155550183'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  const moved = { sheet: await p.locator('.account').count(), bar: await bar(p), phone: await p.evaluate(() => JSON.parse(localStorage.getItem('shrug:account-demo.v2')).rows['ada@example.test'].phone) }
  await p.locator('.menubar__login').click()
  await p.locator('.account__row', { hasText: 'Log Out' }).click(); await p.waitForTimeout(900)
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('ada@example.test')
  await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  check('a number of their own is theirs once its six digits are right, and the sheet goes; the next time they are texted there', moved.sheet === 0 && moved.bar === 'Ada' && moved.phone === '+14155550183' && (await lead(p)) === 'Texted to your number ending in 83.', JSON.stringify({ moved, lead: await lead(p) }))
  check('nothing went wrong on the way (a lost number)', t.errors.length === 0, t.errors.join(' | '))
  await t.ctx.close()

  // ---- too many tries
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('sam@example.test')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  await p.keyboard.type('4155550155')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  for (let i = 0; i < 5; i++) {
    await p.keyboard.type('000000')
    await p.waitForTimeout(1000)
  }
  const paused = await p.evaluate(() => ({ head: document.querySelector('.account__head').textContent, lead: document.querySelector('.account__lead').textContent, go: document.querySelector('.account__go').textContent.trim(), off: document.querySelector('.account__go').disabled, help: document.querySelector('.account__link')?.textContent.trim(), links: [...document.querySelectorAll('.account__link')].map((l) => l.textContent.trim()).join('|') }))
  check('five wrong codes: too many tries, with how long until another, and a way to ask Shrug; and the way back to give another address', paused.head === 'Too many tries' && /new codes are paused for this number/.test(paused.lead) && /^Try again in 0:\d\d$/.test(paused.go) && paused.off && paused.help === 'Message Shrug for help' && paused.links === 'Message Shrug for help|Use a different email', JSON.stringify(paused))
  // (put away there and let down again, it is still paused, as long as it was: the pause is a moment on the clock)
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  await p.locator('.menubar__login').click(); await p.waitForTimeout(400)
  const stillPaused = { head: await head(p), go: await p.locator('.account__go').innerText() }
  await p.locator('.account__link', { hasText: 'Use a different email' }).click(); await p.waitForTimeout(400)
  const fromPause = { head: await head(p), field: await p.locator('.account input[type=email]').inputValue() }
  check('put away while paused and let down again, it is still paused; and its way back is to the address, which is still given', stillPaused.head === 'Too many tries' && /^Try again in 0:\d\d$/.test(stillPaused.go) && fromPause.head === 'Welcome to Shrug VIP' && fromPause.field === 'sam@example.test', JSON.stringify({ stillPaused, fromPause }))
  await t.ctx.close()

  // ---- the sheet keeps its place (Dom, 2 Dec: "If I tap away on the enter phone number step of this flow, and
  // re-click on log in // it should take me back to that step of the process rather than having to restart
  // entirely"): put away part of the way through, by a press outside it, by Escape or by Log In in the bar, and let
  // down again, it is on the step it was on, what was typed still in its field, with the keyboard there and no
  // old error; each step after the address has the way back to it; and a reload begins again
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  /** The sheet as it stands: its head, what is in its field, whether the keyboard is in that field, anything it says is wrong, and its links. */
  const where = () => p.evaluate(() => { const a = document.querySelector('.account'); if (!a) return null; const f = a.querySelector('.account__code input, input[type=email], input[type=tel]'); return { head: a.querySelector('.account__head')?.textContent ?? null, field: f?.value ?? null, typing: !!f && document.activeElement === f, said: a.querySelector('.account__said')?.textContent ?? null, wait: a.querySelector('.account__wait')?.textContent ?? null, links: [...a.querySelectorAll('.account__link')].map((l) => l.textContent.trim()).join('|') } })
  const putAway = { outside: async () => p.mouse.click(700, 600), escape: async () => p.keyboard.press('Escape'), bar: async () => p.locator('.menubar__login').click() }
  /** Puts the sheet away one way, and lets it down again from the bar: what it was before, and what it is after. */
  const awayAndBack = async (how) => { const before = await where(); await putAway[how](); await p.waitForTimeout(350); const gone = (await p.locator('.account').count()) === 0; await p.locator('.menubar__login').click(); await p.waitForTimeout(450); return { how, gone, before, after: await where() } }
  const same = (r) => r.gone && !!r.after && r.after.head === r.before.head && r.after.field === r.before.field && r.after.typing
  await p.locator('.menubar__login').click(); await p.waitForTimeout(300)
  await p.keyboard.type('kim@example.test')
  const atEmail = await awayAndBack('escape')
  check('put away at the address with one typed (Escape), and let down again: the address is still in its field, with the keyboard', same(atEmail) && atEmail.after.head === 'Welcome to Shrug VIP' && atEmail.after.field === 'kim@example.test', JSON.stringify(atEmail))
  // (the keyboard goes on from the end of what is there, and nothing of it is chosen: a key typed adds to it)
  await p.keyboard.type('x'); const added = (await where()).field; await p.keyboard.press('Backspace')
  check('…and the caret is at its end, nothing chosen: what is typed next goes on after it', added === 'kim@example.testx', added)
  await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('24')
  const atInbox = await awayAndBack('outside')
  check('put away at the inbox’s six digits with two typed (a press outside it), and let down again: “Check your inbox”, the two digits still in the boxes, the keyboard in them, and the way back to another address', same(atInbox) && atInbox.after.head === 'Check your inbox' && atInbox.after.field === '24' && atInbox.after.links.split('|').includes('Use a different email'), JSON.stringify(atInbox))
  // (any six digits but 000000 are right in the demo: the two typed are taken back, and the wrong six typed)
  await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace')
  await p.keyboard.type('000000'); await p.waitForTimeout(1100)
  const wrongThere = (await where()).said
  const afterWrong = await awayAndBack('bar')
  check('a wrong code, then put away (Log In in the bar) and let down again: still “Check your inbox”, with the keyboard in the boxes, and nothing said of the wrong one and nothing left of it', /isn’t right/.test(wrongThere ?? '') && afterWrong.gone && afterWrong.after?.head === 'Check your inbox' && afterWrong.after.typing && afterWrong.after.said === null && afterWrong.after.field === '', JSON.stringify({ wrongThere, afterWrong }))
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.keyboard.type('415555')
  const atNumber = await awayAndBack('outside')
  check('put away at the number, part typed (a press outside it), and let down again: “Email confirmed”, the number as far as it went, the keyboard in its field, and the way back to another address', same(atNumber) && atNumber.after.head === 'Email confirmed' && atNumber.after.field === '+1 (415) 555' && atNumber.after.links === 'Use a different email', JSON.stringify(atNumber))
  await p.keyboard.type('0134')
  const numberDone = (await where()).field
  check('…and what is typed next goes on at its end', numberDone === '+1 (415) 555 0134', numberDone)
  const byEscape = await awayAndBack('escape')
  const byBar = await awayAndBack('bar')
  check('the same at the number by Escape, and by Log In in the bar', same(byEscape) && same(byBar) && byBar.after.field === '+1 (415) 555 0134', JSON.stringify({ byEscape, byBar }))
  await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('1')
  const atText = await awayAndBack('escape')
  check('put away at the texted six digits (Escape), and let down again: “Enter the code”, still to the number given, the digit in the boxes, when another can be sent, and the way back to another address', same(atText) && atText.after.head === 'Enter the code' && atText.after.field === '1' && /^Send it again in 0:\d\d$/.test(atText.after.wait ?? '') && atText.after.links === 'Use a different email' && (await lead(p)) === 'Texted to +1 (415) 555 0134.', JSON.stringify(atText))
  await p.locator('.account__link', { hasText: 'Use a different email' }).click(); await p.waitForTimeout(400)
  const backToAddress = await where()
  check('its way back is to the address, which is still given, with the keyboard in it', backToAddress?.head === 'Welcome to Shrug VIP' && backToAddress.field === 'kim@example.test' && backToAddress.typing, JSON.stringify(backToAddress))
  check('none of it logged anyone in', (await bar(p)) === 'Log In' && (await kept(p)).in === null)
  // (kept for the page's life alone: a reload begins again)
  await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  const beforeReload = await head(p)
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1800)
  await p.locator('.menubar__login').click(); await p.waitForTimeout(450)
  const reloaded = await where()
  check('put away at the number and the page reloaded, the sheet begins again at the address, with nothing in its field', beforeReload === 'Email confirmed' && reloaded?.head === 'Welcome to Shrug VIP' && reloaded.field === '' && reloaded.typing, JSON.stringify({ beforeReload, reloaded }))
  // (logged in all the way, nothing of it is kept: logged out again, the sheet begins at the address)
  await p.keyboard.type('kim@example.test'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.keyboard.type('4155550191'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.keyboard.type('Kim Lee'); await p.locator('.account__go').click(); await p.waitForTimeout(1100)
  await p.locator('.menubar__login').click(); await p.waitForTimeout(300)
  await p.locator('.account__row', { hasText: 'Log Out' }).click(); await p.waitForTimeout(900)
  await p.locator('.menubar__login').click(); await p.waitForTimeout(450)
  const afterOut = await where()
  check('logged in and out again, the sheet begins at the address', (await bar(p)) === 'Log In' && afterOut?.head === 'Welcome to Shrug VIP' && afterOut.field === '', JSON.stringify(afterOut))
  check('nothing went wrong on the way (the sheet kept)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- arriving by a personal link: the link has proved the email, as six digits from its inbox would, so only a
  // number is asked for. Nobody is logged in by the link (Dom, 1 Dec: a first log-in is finished by the number;
  // until then the link logged its LP in at once, and welcomed them by name)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&login=link' })
  p = t.page
  await p.waitForTimeout(2000)
  const linked = await p.evaluate(() => ({ head: document.querySelector('.account__head')?.textContent ?? '', lead: document.querySelector('.account__lead')?.textContent ?? '', focus: document.activeElement?.type, address: location.search, back: [...document.querySelectorAll('.account__link')].map((l) => l.textContent.trim()).join('|'), bar: [...document.querySelector('.menubar__login').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim() }))
  check('a personal link: the sheet is down, welcomes them, says which address the link confirmed and asks only for a number; the address no longer says so; and nobody is logged in yet', linked.head === 'Welcome' && linked.lead === 'Your link confirmed lp@example.com. Add a phone number to finish. It’s how you’ll log in next time.' && linked.focus === 'tel' && linked.back === 'Use a different email' && !/login/i.test(linked.address) && linked.bar === 'Log In' && (await kept(p)).in === null, JSON.stringify(linked))
  await p.keyboard.type('4155550178'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  const linkedText = `${await head(p)} / ${await lead(p)} / ${await bar(p)}`
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  check('the number’s six digits log them in, with no code to their inbox: then their name, with the one Shrug has for them written in', linkedText === 'Enter the code / Texted to +1 (415) 555 0178. / Log In' && (await head(p)) === 'What’s your name?' && (await p.locator('.account input[type=text]').inputValue()) === 'Jordan Avery' && (await kept(p)).in === 'lp@example.com', `${linkedText} > ${await head(p)}`)
  await p.locator('.account__go').click(); await p.waitForTimeout(1100)
  const linkedIn = { bar: await bar(p), note: (await p.locator('.desk-note').innerText({ timeout: 3000 }).catch(() => '')).replace(/\s*\n\s*/g, ' / ') }
  check('and they are in, as the LP: the desk says their folder is unlocked', linkedIn.bar === 'Jordan' && linkedIn.note === 'Updates is unlocked / Two documents written for your funds.', JSON.stringify(linkedIn))
  await t.ctx.close()

  // ---- a phone: the same steps, on its Log In, which is up over the whole screen since 3 Dec (phone-native.cjs holds
  // that screen itself, and that one field keeps the keyboard through them). Its Log In is asked for from Updates there,
  // under the list: the bar has no Log In any more (Dom, 3 Dec, the mobile pass). An account is in this browser already,
  // with a number: the number an LP's address then gives
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still&open=updates', goto: false })
  await t.ctx.addInitScript(() => { if (!localStorage.getItem('shrug:account-demo.v2')) localStorage.setItem('shrug:account-demo.v2', JSON.stringify({ rows: { 'sam@example.test': { email: 'sam@example.test', listed: false, confirmed: true, phone: '+14155550172', shrugName: '', name: 'Sam Okafor', picture: null, points: 200, roles: [], funds: [] } }, in: null, via: 'text', wrong: 0, pausedUntil: 0 })) })
  p = t.page
  await p.goto(`${BASE}?still&open=updates`, { waitUntil: 'load', timeout: 90000 })
  const top = '.sb-slot[data-front][data-app="updates"]'
  await p.waitForSelector(`${top} .upp-row`, { timeout: 20000 })
  await p.waitForTimeout(900)
  await p.locator(`${top} .upp-locked .pp-go`).tap(); await p.waitForTimeout(900)
  const tray = () => p.evaluate(() => { const el = document.querySelector('.ios-sheet.ios-cover'); const f = el?.querySelector('.lt-field input'); return { head: el?.querySelector('.lt-head')?.textContent ?? null, lead: el?.querySelector('.lt-lead')?.textContent ?? null, said: el?.querySelector('.lt-said')?.textContent ?? null, links: [...(el?.querySelectorAll('.lt-link') ?? [])].map((l) => l.textContent.trim()).join('|'), asks: f?.getAttribute('inputmode') ?? null, typing: !!f && document.activeElement === f, field: f?.value ?? null } })
  /** Waits for the tray's head to change from what it was, and for the step to settle. */
  const stepFrom = async (was) => { for (let i = 0; i < 50; i++) { await p.waitForTimeout(150); if ((await tray()).head !== was) break } await p.waitForTimeout(450); return tray() }
  await p.keyboard.type('lp@example.com'); await p.locator('.ios-cover .lt-go').tap()
  let step = await stepFrom('Log in to open Updates')
  check('a phone: an address is asked for the six digits its inbox was sent, on Log In’s own screen, with the way to another address', step.head === 'Check your inbox' && step.lead === 'We emailed six digits to l•••••@example.com to confirm it’s you.' && step.asks === 'numeric' && step.typing && /(^|\|)Use a different email$/.test(step.links), JSON.stringify(step))
  await p.keyboard.type('246810')
  step = await stepFrom('Check your inbox')
  const rowsOf = () => p.evaluate((top) => [...document.querySelectorAll(`${top} .upp-row`)].map((r) => `${r.querySelector('.ios-cell__title')?.textContent}:${r.querySelector('.ios-cell__value')?.textContent ?? r.querySelector('.upp-act')?.textContent ?? 'open'}`).join(' | '), top)
  check('a phone: then a number, to finish, in the same field; nobody is logged in yet, and the folder behind it is as a visitor’s', step.head === 'Email confirmed' && step.lead === 'Add a phone number to finish. It’s how you’ll log in next time, with a texted code.' && step.asks === 'tel' && step.typing && step.links === 'Use a different email' && (await kept(p)).in === null && (await rowsOf()) === 'Shrug Capital Update:open | Update 1:LPs only | Update 2:LPs only | Update 3:LPs only | Update 4:LPs only', JSON.stringify({ step, rows: await rowsOf() }))
  await p.keyboard.type('4155550172'); await p.locator('.ios-cover .lt-go').tap()
  step = await stepFrom('Email confirmed')
  const textedTo = step.lead
  await p.keyboard.type('246810')
  for (let i = 0; i < 40 && !(await tray()).said; i++) await p.waitForTimeout(150)
  await p.waitForTimeout(450)
  step = await tray()
  check('a phone: a number that is on another account is refused in the same words, at the number, which is still in the field with the keyboard; and nobody is logged in', textedTo === 'Texted to +1 (415) 555 0172.' && step.head === 'Email confirmed' && step.said === 'That number is on another account. Use a different number, or log in with that account’s email.' && step.asks === 'tel' && step.typing && step.field === '+1 (415) 555 0172' && step.links === 'Use a different email' && (await kept(p)).in === null && (await rowsOf()) === 'Shrug Capital Update:open | Update 1:LPs only | Update 2:LPs only | Update 3:LPs only | Update 4:LPs only', JSON.stringify({ textedTo, step }))
  await p.locator('.ios-cover .lt-field input').fill('')
  await p.keyboard.type('4155550173'); await p.locator('.ios-cover .lt-go').tap()
  step = await stepFrom('Email confirmed')
  await p.keyboard.type('246810')
  step = await stepFrom('Enter the code')
  check('a phone: a number of their own finishes it: they are logged in, and asked their name', step.head === 'What’s your name?' && (await kept(p)).in === 'lp@example.com', JSON.stringify(step))
  check('nothing went wrong on the way (a phone)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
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
  check('a phone has no Log In and no folder: neither Apps nor Updates is on a desk there', (await t.page.locator('.menubar__login, [data-desk="updates"], [data-desk="apps"], [data-desk="bench"]').count()) === 0)
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all passed')
  process.exit(failed ? 1 : 0)
})()
