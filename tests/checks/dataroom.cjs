// The dataroom (Dom, 7 Dec: "the front end on load will bring up that logged out screen … email verification
// code, the 6-digit code … The people who don't have accounts will see a request access button … We may build a
// folder specific to who they are so that they can log in, access the folder. Maybe it's a README, or maybe it
// contains a PDF that's specific to them"). The screen is src/os/Lock.tsx; the folder, src/apps/Room.tsx; what
// the words mean, store/shared/dataroom.ts.
//
// Held here, in the demo built as the dataroom (VITE_DATAROOM=1; the demo keeps its list in this browser, with
// invited@example.com invited, guest@example.com invited and unnamed, and team@example.com Shrug's team; the
// real one keeps it in Airtable's Dataroom, through store/api/dataroom.ts): on load there is the logged-out
// screen, laid out as a Mac's is (the clock at a Mac's size; low on the screen Shrug's picture, small, "Shrug VIP"
// and the field: Dom, 9 Dec, "The profile image is smaller, and further down the page"), and nothing of the desk
// under it; the one button under the field says Request Access until a whole address is typed, Log In then, and Requested Access
// once an address that is not invited has been sent, which is on the list as a request from then (Dom, 8 Dec:
// "If I click 'Enquire' it shouldn't change to Log In. It should just change if I complete an email address. We
// need the Log In to change to Requested access if the email isn't whitelisted"); someone invited is asked for
// six digits, a wrong code is said to be wrong and the next one typed takes its place; they are let in, and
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
        // (the line under the button is there only with something to say)
        hintShown: !!el?.querySelector('.lock__hint') && el.querySelector('.lock__hint').getClientRects().length > 0,
        status: text('[role=status]'),
        bad: !!el?.querySelector('.lock__hint[data-bad]'),
        said: text('.lock__said'),
        field: el?.querySelector('.lock__field input')?.getAttribute('placeholder') ?? null,
        boxes: el ? [...el.querySelectorAll('.lock__boxes span')].map((s) => s.textContent).join('') : null,
        code: !!el?.querySelector('.lock__code'),
        ask: text('.lock__ask'),
        links: el ? [...el.querySelectorAll('.lock__link')].map((b) => b.textContent.trim().replace(/\s*\(.*\)$/, '')).join(' | ') : null,
        askOff: el?.querySelector('.lock__ask')?.disabled ?? null,
        arrow: !!el?.querySelector('.lock__go[data-on]'),
        typed: el?.querySelector('.lock__field input')?.value ?? null,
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
  check('on load there is the logged-out screen: the day and the time, "Shrug VIP" under the picture, one field for an email, Request Access under it, and no line of explaining', s.there && /^\d{1,2}:\d{2}$/.test(s.time ?? '') && /\w+, \w+ \d+/.test(s.date ?? '') && s.name === 'Shrug VIP' && s.field === 'Email' && s.hint === '' && !s.hintShown && s.ask === 'Request Access' && s.askOff === false, JSON.stringify(s))
  check('nothing of the desk is under it: no Dock, no menu bar, no icon and no window', s.desk === 0, `${s.desk}`)
  check('the field is the one being typed into', await p.evaluate(() => document.activeElement === document.querySelector('.lock__field input')))
  // (Dom, 8 Dec, with a picture of a Mac's lock screen: its numerals stand about a sixteenth of the screen's width tall)
  const look = await p.evaluate(() => {
    const time = document.querySelector('.lock .saver__time')
    const saver = 0.115 * window.innerWidth
    const face = document.querySelector('.lock__face')
    const disc = face?.querySelector('svg circle')
    const stops = [...(face?.querySelectorAll('svg linearGradient stop') ?? [])].map((stop) => stop.getAttribute('stop-color'))
    const mark = face?.querySelector('svg path')
    const input = document.querySelector('.lock__field input')
    const at = input.getBoundingClientRect()
    const style = getComputedStyle(input)
    // (where the word Email is drawn: a line of the same type, set the same way, measured)
    const probe = document.createElement('span')
    probe.textContent = 'Email'
    probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${style.font};letter-spacing:${style.letterSpacing}`
    document.body.append(probe)
    const word = probe.getBoundingClientRect().width
    probe.remove()
    const inner = { left: at.left + parseFloat(style.paddingLeft), right: at.right - parseFloat(style.paddingRight) }
    return {
      size: parseFloat(getComputedStyle(time).fontSize),
      want: Math.min(0.086 * window.innerWidth, 0.155 * window.innerHeight),
      saver,
      discFill: disc?.getAttribute('fill') ?? null,
      stops,
      markFill: mark?.getAttribute('fill') ?? null,
      markWide: mark ? mark.getBoundingClientRect().width / face.getBoundingClientRect().width : 0,
      faceWide: face?.getBoundingClientRect().width ?? 0,
      faceWant: Math.round(Math.min(64, Math.max(44, window.innerHeight * 0.051))),
      // (where each thing stands, as hundredths of the screen's height: Dom's picture of a Mac's, 9 Dec)
      down: Object.fromEntries(['.lock__face', '.lock__name', '.lock__field input', '.lock__ask'].map((q) => { const b = document.querySelector(q).getBoundingClientRect(); return [q.replace('.lock__', '').replace(' input', ''), { mid: ((b.top + b.bottom) / 2 / window.innerHeight) * 100, top: b.top, bottom: b.bottom, off: Math.abs((b.left + b.right) / 2 - window.innerWidth / 2) }] })),
      tall: window.innerHeight,
      fieldTall: at.height,
      align: style.textAlign,
      pads: [style.paddingLeft, style.paddingRight],
      // how far the middle of where the word can be set is from the middle of the field, and of the screen
      off: Math.abs((inner.left + inner.right) / 2 - (at.left + at.right) / 2),
      offScreen: Math.abs((at.left + at.right) / 2 - window.innerWidth / 2),
      fits: word < inner.right - inner.left,
    }
  })
  check('the time is at the size a Mac’s lock screen sets it: about three quarters of the screen saver’s', Math.abs(look.size - look.want) < 1 && look.size < look.saver * 0.8 && look.size > look.saver * 0.7, JSON.stringify({ size: look.size, want: look.want, saver: look.saver }))
  const blue = (hex) => { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? ''); return !!m && parseInt(m[3], 16) > parseInt(m[1], 16) + 60 && parseInt(m[3], 16) > parseInt(m[2], 16) }
  check('the picture is Shrug’s: the wordmark, white, across a disc that runs from one blue to another', look.faceWide === look.faceWant && /^url\(#/.test(look.discFill ?? '') && look.stops.length >= 2 && look.stops.every(blue) && new Set(look.stops).size === look.stops.length && look.markFill === '#fff' && look.markWide > 0.5 && look.markWide < 0.8, JSON.stringify(look))
  // (Dom, 9 Dec, with Apple's picture of a Mac's: "The profile image is smaller, and further down the page. Please match closely")
  const near = (got, want, by) => Math.abs(got - want) <= by
  check('it is laid out as a Mac’s is: the picture small, a twentieth of the screen’s height across and four fifths of the way down, the name under it, the field at nine tenths, each in the middle of the screen', look.faceWide <= 64 && near(look.faceWide / look.tall, 0.051, 0.004) && near(look.down.face.mid, 80, 1.2) && near(look.down.name.mid, 85.6, 1.2) && near(look.down.field.mid, 90, 1.2) && near(look.fieldTall / look.tall, 0.032, 0.004) && Object.values(look.down).every((one) => one.off < 1), JSON.stringify({ face: look.faceWide, tall: look.tall, down: look.down, fieldTall: look.fieldTall }))
  check('the one button is under the field, where a Mac writes what its password is for, and on the screen', look.down.ask.top >= look.down.field.bottom + 6 && look.down.ask.top <= look.down.field.bottom + 20 && look.down.ask.bottom < look.tall - 8, JSON.stringify(look.down))
  check('Email is set in the middle of its field, and the field in the middle of the screen', look.align === 'center' && look.pads[0] === look.pads[1] && look.off < 0.5 && look.offScreen < 1 && look.fits, JSON.stringify({ align: look.align, pads: look.pads, off: look.off, offScreen: look.offScreen }))

  // ---- The one button: Request Access, until a whole address is typed
  await p.locator('.lock__ask').click()
  await p.waitForTimeout(250)
  s = await lock(p)
  check('pressed with nothing typed, Request Access stays Request Access: it asks for an email to request it with, and the field is being typed into', s.ask === 'Request Access' && s.hint === 'Enter your email to request access.' && s.hintShown && (await p.evaluate(() => document.activeElement === document.querySelector('.lock__field input'))), JSON.stringify({ hint: s.hint, ask: s.ask }))
  const said = []
  for (const typed of ['stranger', 'stranger@', 'stranger@example', 'stranger@example.c']) {
    await p.locator('.lock__field input[type=email]').fill(typed)
    await p.waitForTimeout(80)
    said.push((await lock(p)).ask)
  }
  check('it does not change while an address is half typed', said.every((word) => word === 'Request Access'), said.join(' | '))
  await p.keyboard.press('Enter')
  await p.waitForTimeout(500)
  s = await lock(p)
  check('Return on half an address sends nothing, and says it is not one', s.bad && s.hint === 'That doesn’t look like an email address.' && s.ask === 'Request Access' && !s.code, JSON.stringify({ hint: s.hint, ask: s.ask }))
  await p.locator('.lock__field input[type=email]').fill('stranger@example.com')
  await p.waitForTimeout(120)
  s = await lock(p)
  check('a whole address turns it into Log In, and brings the arrow up in the field', s.ask === 'Log In' && s.askOff === false && s.arrow && !s.bad, JSON.stringify({ ask: s.ask, arrow: s.arrow, hint: s.hint }))

  // ---- An address nobody invited: Log In becomes Requested Access
  const KEPT = 'shrug:dataroom-demo.v1'
  const listed = (email) => p.evaluate(({ key, email }) => (JSON.parse(window.localStorage.getItem(key) ?? '[]') ?? []).filter((one) => one.email === email).map((one) => one.access), { key: KEPT, email })
  check('nothing is on the list for it until it is sent', (await listed('stranger@example.com')).length === 0)
  await p.locator('.lock__ask').click()
  await p.waitForTimeout(1100)
  s = await lock(p)
  check('sent, an address that is not invited is asked for no code: Log In has become Requested Access, which cannot be pressed, and that is all that is said (a screen reader is told where the request is)', s.ask === 'Requested Access' && s.askOff === true && s.hint === '' && !s.hintShown && s.status === 'Access requested. Your request is with Shrug’s team.' && !s.bad && !s.code && !s.arrow && s.typed === 'stranger@example.com' && s.name === 'Shrug VIP' && s.desk === 0, JSON.stringify(s))
  check('…and it is on the list as a request, for the team to see', (await listed('stranger@example.com')).join() === 'Requested', (await listed('stranger@example.com')).join())
  await p.locator('.lock__field input[type=email]').fill('stranger@example.co')
  await p.waitForTimeout(120)
  const other = (await lock(p)).ask
  await p.locator('.lock__field input[type=email]').fill('')
  await p.waitForTimeout(120)
  const none = (await lock(p)).ask
  await p.locator('.lock__field input[type=email]').fill('Stranger@Example.com')
  await p.waitForTimeout(120)
  s = await lock(p)
  check('another address in the field is Log In again, an empty field Request Access, and the one that has asked Requested Access still', other === 'Log In' && none === 'Request Access' && s.ask === 'Requested Access', [other, none, s.ask].join(' | '))
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector('.lock', { timeout: 20000 })
  await p.waitForTimeout(1300)
  s = await lock(p)
  check('a reload is the first screen again, with no desk', s.field === 'Email' && s.typed === '' && s.name === 'Shrug VIP' && s.ask === 'Request Access' && s.desk === 0, JSON.stringify(s))
  await p.locator('.lock__field input[type=email]').fill('stranger@example.com')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(1100)
  s = await lock(p)
  check('typed again and sent with Return, it is told the same, and is on the list once', s.ask === 'Requested Access' && (await listed('stranger@example.com')).join() === 'Requested', JSON.stringify({ ask: s.ask, listed: await listed('stranger@example.com') }))
  await p.locator('.lock__field input[type=email]').fill('waiting@example.com')
  await p.locator('.lock__ask').click()
  await p.waitForTimeout(1100)
  s = await lock(p)
  check('someone who had asked before is told so too', s.ask === 'Requested Access' && !s.code && (await listed('waiting@example.com')).join() === 'Requested', JSON.stringify({ ask: s.ask }))

  // ---- Someone invited: six digits first
  await p.locator('.lock__field input[type=email]').fill('invited@example.com')
  await p.waitForTimeout(120)
  await p.locator('.lock__ask').click()
  await p.waitForSelector('.lock__code', { timeout: 8000 })
  await p.waitForTimeout(350)
  s = await lock(p)
  check('someone invited is asked for six digits by Log In: the address under the picture, six boxes, Send Again and Use Another Email, and no button at the foot', s.code && s.name === 'invited@example.com' && s.boxes === '' && s.hint === 'Enter the six-digit code we emailed you.' && /^Send Again/.test(s.links ?? '') && /Use Another Email$/.test(s.links ?? '') && s.ask === null, JSON.stringify(s))
  // (put in as it is copied from the email, which writes it with a space: "000 000". Dom, 8 Dec: "Copying the code
  // (6 digits) from email confirmation pasted only 5 digits": the field took six characters and no more)
  await p.keyboard.insertText('000 000')
  await p.waitForTimeout(60)
  const pasted = (await lock(p)).boxes
  await p.waitForTimeout(1100)
  s = await lock(p)
  check('six digits pasted as the email writes them, with a space between, all arrive', pasted === '000000', String(pasted))
  check('a wrong code is said to be wrong, and nobody is let in', s.code && s.bad && s.desk === 0, JSON.stringify({ hint: s.hint, bad: s.bad, desk: s.desk }))
  await p.locator('.lock__link', { hasText: 'Use Another Email' }).click()
  await p.waitForSelector('.lock__field input[type=email]', { timeout: 8000 })
  await p.waitForTimeout(400)
  s = await lock(p)
  check('Use Another Email is the first screen again, with the address still in its field', s.field === 'Email' && s.name === 'Shrug VIP' && s.typed === 'invited@example.com' && s.ask === 'Log In', JSON.stringify(s))

  // ---- Someone invited: in, and the desk is theirs
  await prove(p, 'invited@example.com')
  await p.waitForSelector('.dock', { timeout: 20000 })
  await p.waitForSelector('.lock', { state: 'detached', timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(1500)
  check('someone invited is let in by their six digits: the screen lifts off, and the desk is there', (await p.locator('.lock').count()) === 0 && (await p.locator('.dock').count()) === 1)
  // (their address, Return and a code are typing, and not going about by the keyboard: os/focus.ts)
  const arrived = await p.evaluate(() => { const w = document.querySelector('.wf[data-active]'); const drawn = (el) => !!el && getComputedStyle(el, '::after').content !== 'none'; return { front: w?.dataset.app ?? null, has: !!w?.contains(document.activeElement), ring: drawn(w) || drawn(w?.querySelector('.chat__pane:has(> .chat__scroll:focus-visible)')) } })
  check('the window in front has the keyboard and no ring round it: nobody has moved about by the keyboard yet', arrived.front === 'messages' && arrived.has && !arrived.ring, JSON.stringify(arrived))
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

  // (Dom, 9 Dec: "threw me out of the ShrugOS and into the logged out screen again briefly before reloading into
  // the experience". A page that loads again for someone who is in (a reload, or the page loading itself again
  // for a new build) drew the logged-out screen, their name on it, until the server had said who they are. It
  // now waits without it: the logged-out screen is never drawn for them. What is counted is every time one is.)
  await p.addInitScript(() => {
    window.__locks = 0
    window.__waits = 0
    const look = () => { if (document.querySelector('.lock')) window.__locks++; if (document.querySelector('[data-lock-back]')) window.__waits++ }
    new MutationObserver(look).observe(document, { childList: true, subtree: true })
  })
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector('.dock', { timeout: 20000 })
  await p.waitForTimeout(1600)
  const cameBack = await p.evaluate(() => ({ locks: window.__locks, waits: window.__waits, left: document.querySelectorAll('.lock, [data-lock-back]').length, was: localStorage.getItem('shrug:room.in') }))
  check('a reload keeps them in: the desk, with the folder, and no logged-out screen left over it', (await p.locator('.lock:not([data-out])').count()) === 0 && (await p.locator('[data-desk="room"]').count()) === 1)
  check('…and the logged-out screen is not drawn on the way, not for a moment: the page knows they were in, and waits for the server’s word with nothing over the desk but, if it is long, a spinner', cameBack.locks === 0 && cameBack.left === 0 && cameBack.was === '1', JSON.stringify(cameBack))

  // ---- Log Out: the logged-out screen again
  await logOut(p)
  s = await lock(p)
  check('Log Out is the logged-out screen again, with nothing of the desk under it', s.there && s.name === 'Shrug VIP' && s.ask === 'Request Access' && s.desk === 0, JSON.stringify(s))
  // (the mark that someone was in lets nobody in: it only keeps the logged-out screen from being drawn while the
  // server is asked. Left behind by mistake, the server says nobody is here, and the screen comes, the mark gone)
  const markOut = await p.evaluate(() => localStorage.getItem('shrug:room.in'))
  await p.evaluate(() => localStorage.setItem('shrug:room.in', '1'))
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector('.lock:not([data-out]) .lock__field input[type=email]', { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  s = await lock(p)
  const markLeft = await p.evaluate(() => localStorage.getItem('shrug:room.in'))
  check('…and the mark that they were in went with them; one left behind by mistake lets nobody in: the logged-out screen comes, with nothing of the desk, and the mark is taken away', markOut === null && s.there && s.ask === 'Request Access' && s.desk === 0 && markLeft === null, JSON.stringify({ markOut, markLeft, there: s.there, desk: s.desk }))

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
  const fits = await q.evaluate(() => { const r = (el) => el?.getBoundingClientRect(); const mid = r(document.querySelector('.lock__who')); const ask = r(document.querySelector('.lock__ask')); const input = document.querySelector('.lock__field input'); const field = r(input); const clock = r(document.querySelector('.lock .saver__time')); return { wide: document.documentElement.scrollWidth <= window.innerWidth, inside: !!mid && mid.left >= 0 && mid.right <= window.innerWidth, apart: !!field && !!ask && ask.top >= field.bottom + 6, onScreen: !!ask && ask.bottom <= window.innerHeight, clear: !!mid && !!clock && mid.top > clock.bottom, type: parseFloat(getComputedStyle(input).fontSize), press: [field?.height ?? 0, ask?.height ?? 0] } })
  check('a phone has the same screen on load, and nothing of the phone under it', s.there && s.name === 'Shrug VIP' && s.field === 'Email' && s.ask === 'Request Access' && s.desk === 0, JSON.stringify(s))
  check('it fits the phone: nothing wider than the screen, the picture and its field low on it and clear of the clock, Request Access under the field and on the screen', fits.wide && fits.inside && fits.apart && fits.onScreen && fits.clear, JSON.stringify(fits))
  check('…with a field a finger can press, set at sixteen so that an iPhone does not zoom in on it', fits.type === 16 && fits.press[0] >= 36 && fits.press[1] >= 32, JSON.stringify(fits))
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
