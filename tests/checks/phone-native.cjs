// The phone's own apps for what the desk has as windows (Dom, 27 Nov): Workspace, Read, Own, My VIP, the
// one-pager and Updates, and the Log In tray, checkout and My VIP's sheet they share. Each is a screen of the
// phone's own (no frame); nothing opens a tab.
// (Points were taken out of the product on 1 Dec, Dom: "Remove points within the product entirely". Where this
// held a balance in a bar, points put towards a price, a slider to ease them off, a row of them on a receipt or
// in an account, and a Library book unlocked with them, it holds that there are none: a price is what is paid,
// and a Library book that cost points is for whoever is logged in.)
// (Read was Books and Own was ArtStore until 30 Nov, when Dom gave them their new names: the addresses that
// ask for them, `books` and `artstore`, are as they were, and `read` and `own` ask for them too.)
//   node phone-native.cjs [base url]
const { chromium } = require('playwright')
const path = require('path')
const INK = require('./ink.cjs')
// (for the store's own lines, read from where it keeps them: `kept`)
const A = require('./lib.cjs')
const base = process.argv[2] || 'http://127.0.0.1:5173/'
/** Shrug's faces, by name, as the rules shared by the demo and the server keep them: the set a new account's picture is chosen from. */
const FACE_IDS = [...require('fs').readFileSync(path.join(__dirname, '../../store/shared/faces.ts'), 'utf8').matchAll(/id: '(face-[a-z0-9-]+)'/g)].map((m) => m[1])
;(async () => {
  // (the chair is drawn in 3D where the browser can: a software one will do)
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  let failed = 0
  const say = (ok, what, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? `  (${detail})` : ''}`) }
  const errors = []
  const ctx = await browser.newContext({ viewport: { width: 393, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  await A.applePay(ctx)
  const page = await ctx.newPage()
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  const sleep = (ms) => page.waitForTimeout(ms)
  const st = () => page.evaluate(() => history.state?.shrug)
  const shot = (name) => page.screenshot({ path: path.join(__dirname, '..', 'audit', 'shots', `native-${name}.png`) })
  const front = (id) => `.sb-slot[data-front][data-app="${id}"]`
  const top = (id) => `${front(id)} .ios-page[data-pos="top"]`
  const frameOf = () => page.frames().filter((f) => /\/vip\//.test(f.url())).pop()
  const arrive = async (word) => { await page.goto(`${base}?still&open=${word}`); await sleep(2800) }
  const bar = (id) => page.evaluate((sel) => [...document.querySelectorAll(`${sel} .ios-bar button`)].map((b) => b.getAttribute('aria-label')), top(id))
  const tabs = () => ctx.pages().length
  /** The Library in Read, as its shelf stands: each book's name, what its tile says of it (that it is a preview, or for members). (A tile has no button of its own since 3 Dec: the tile is what is pressed.) */
  const inLibrary = () => page.evaluate((sel) => [...document.querySelectorAll(`${sel} .st-card`)].map((card) => `${card.querySelector('.st-card__name')?.textContent}: ${card.querySelector('.st-card__note')?.textContent ?? 'nothing'}`), top('books'))
  /** The sheet the Library asks in before a book that is for members is opened by a visitor (it asked what a book cost in points, until 1 Dec), or null when it is not up: what it is called, what it says (and what it says went wrong), its buttons and whether the first of them can be pressed, whether it stands at the screen's foot, for each button whether a finger on it lands on it (`over`: 'clear', or what of the screen is over it), and what of the screen behind it a finger could still press (`behind`). */
  const ask = () => page.evaluate((sel) => {
    const el = document.querySelector(`${sel} .bkp-ask`)
    if (!el) return null
    const panel = el.querySelector('.bkp-ask__sheet')?.getBoundingClientRect()
    const screen = document.querySelector(sel).getBoundingClientRect()
    const over = (button) => { const r = button.getBoundingClientRect(); const other = [[0.5, 0.5], [0.2, 0.3], [0.8, 0.3], [0.2, 0.7], [0.8, 0.7]].map(([x, y]) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)).find((hit) => !hit || !button.contains(hit)); return other === undefined ? 'clear' : `under ${other?.closest('.ios-foot, .ios-bar, .sb-homebar')?.className.split(' ')[0] ?? other?.className ?? 'nothing'}${other?.closest('button') ? ` (${other.closest('button').textContent.trim()})` : ''}` }
    return { label: el.getAttribute('aria-label'), dialog: el.getAttribute('role') === 'dialog' && el.getAttribute('aria-modal') === 'true', head: el.querySelector('h2')?.textContent, says: [...el.querySelectorAll('p:not([role="alert"])')].map((p) => p.textContent.trim()).join(' '), alert: el.querySelector('[role="alert"]')?.textContent ?? null, buttons: [...el.querySelectorAll('button')].map((b) => b.textContent.trim()), cannot: el.querySelector('.bkp-ask__go')?.disabled ?? null, foot: !!panel && panel.bottom <= screen.bottom && panel.top > screen.top + screen.height / 2 && panel.left - screen.left >= 6 && screen.right - panel.right >= 6, over: [...el.querySelectorAll('button')].map(over), behind: [...document.querySelectorAll(`${sel} :is(button, a[href], input)`)].filter((other) => !el.contains(other) && other.getBoundingClientRect().width > 0 && other.contains(document.elementFromPoint(other.getBoundingClientRect().left + other.getBoundingClientRect().width / 2, other.getBoundingClientRect().top + other.getBoundingClientRect().height / 2))).map((other) => other.getAttribute('aria-label') ?? other.textContent.trim()) }
  }, top('books'))
  /** Logs in through the phone's Log In, which is up over the whole screen (a tray at its foot until 3 Dec), typing as a person would: into whatever has the keyboard.
   * An address, six digits wherever they are asked for (from an inbox, which every address is proved by before a
   * number is asked: Dom, 1 Dec; and by text), a number where one is asked for, and a name the first time (and
   * no picture: Dom, 1 Dec, "Remove emojis from sign up flow"). Gives back what each step was headed, and whether one field kept the keyboard through every step that
   * is typed. */
  const logIn = async (email, name, phone = '4155550134') => {
    const head = () => page.locator('.ios-cover .lt-head').innerText().catch(() => '')
    const next = async (was) => { for (let i = 0; i < 50; i++) { await sleep(150); const now = await head(); if (now !== was) { await sleep(350); return head() } } return was }
    const typing = () => page.evaluate(() => { const el = document.activeElement; window.__field ??= el; return el?.tagName === 'INPUT' && !!el.closest('.lt-field') && el === window.__field })
    await page.evaluate(() => delete window.__field)
    const steps = [await head()]
    let kept = await typing()
    // (at the name: how many faces were in the tray, and what its button said)
    let faces = null
    let go = null
    await page.keyboard.type(email); await page.locator('.ios-cover .lt-go').tap()
    let at = await next(steps[0])
    for (let i = 0; i < 8 && at; i++) {
      steps.push(at)
      kept = kept && (await typing())
      if (/^(Enter the code|Check your inbox)$/.test(at)) await page.keyboard.type('246810')
      else if (/name/i.test(at)) { faces = await page.locator('.ios-cover .lt-faces, .ios-cover [role=radio]').count(); go = (await page.locator('.ios-cover .lt-go').innerText()).trim(); await page.locator('.ios-cover .lt-field input').fill(name); await page.locator('.ios-cover .lt-go').tap() }
      else { await page.keyboard.type(phone); await page.locator('.ios-cover .lt-go').tap() }
      at = await next(at)
    }
    await sleep(700)
    return Object.assign(steps.slice(1), { kept, first: steps[0], faces, go })
  }

  /** Logs out, by way of .VIP, which is where an account is kept on the phone: their own picture at the end of its bar, and Log Out. */
  const logOut = async () => { await arrive('vip'); await page.locator(`${top('myvip')} .ios-bar button[aria-label="Your account"]`).tap(); await sleep(1000); await page.locator('.ios-cover .lt-out').tap(); await sleep(1800) }

  await page.goto(base + '?reset&still'); await sleep(1500)

  // ---- Workspace: the colors, a studio in one of them, its pictures, the sixteen more, owners, and the chair's two
  // prices (Dom, 1 Dec): what it costs someone who is not logged in, its MSRP, at which a visitor buys it, and a member's ----
  await arrive('workspace')
  let s = await st()
  const first = await page.evaluate((sel) => ({ head: document.querySelector(`${sel} .wsp-head`)?.textContent, slabs: [...document.querySelectorAll(`${sel} .wsp-slab b`)].map((b) => b.textContent), chairs: [...document.querySelectorAll(`${sel} .wsp-slab__chair`)].filter((img) => img.complete && img.naturalWidth > 0).length, chips: [...document.querySelectorAll(`${sel} .wsp-chip`)].map((b) => b.textContent), frames: document.querySelectorAll(`${sel} iframe`).length }), top('workspace'))
  say(s?.app === 'workspace' && first.head === 'Your new daily driver' && first.slabs.length === 9 && first.slabs[0] === 'Matte Leather' && first.slabs[8] === 'Custom Coloring' && first.chairs === 8 && first.frames === 0, 'WS opens on the colors, as the desk’s does: its headline, a slab for each of the eight with its chair on it, and one for the sixteen more. It is the phone’s own, not the store’s page in a frame', JSON.stringify(first))
  say((await bar('workspace')).join() === 'Home Screen', 'its bar has the way back to the Home Screen and no more: Log In is not offered in it (Dom, 3 Dec, of the phone: "Log in shouldn’t show on every page, just inside the VIP app")', (await bar('workspace')).join())
  // (W/S in the bar is Workspace's own outline, as on the desk, and not letters set in type: Dom, 1 Dec. It is as tall
  // as the lettering it took the place of, 12.5, and a picture: what is said of the screen is its name)
  const mark = await page.evaluate((sel) => { const m = document.querySelector(`${sel} .wsp-mark svg`); const r = m?.getBoundingClientRect(); const [, , wide, tall] = (m?.getAttribute('viewBox') ?? '').split(' ').map(Number); return m && r ? { tall: r.height, wide: Math.round(r.width), shape: +(wide / tall).toFixed(2), d: m.querySelector('path')?.getAttribute('d') ?? '', type: m.querySelectorAll('text').length, bar: !!m.closest('.ios-bar'), hidden: m.closest('[aria-hidden]')?.getAttribute('aria-hidden') === 'true' } : null }, top('workspace'))
  say(!!mark && mark.tall === 12.5 && mark.wide === 27 && mark.shape === 2.15 && mark.d.length > 200 && mark.type === 0 && mark.bar && mark.hidden, 'the mark in its bar, W/S, is Workspace’s own outline: 12.5 tall and 27 wide, an outline 2.15 times as wide as it is tall, with no letters set in type, and said to nobody', JSON.stringify({ ...mark, d: mark?.d.slice(0, 30) }))
  await page.locator(`${top('workspace')} .wsp-slab`, { hasText: 'Scuderia Red' }).tap()
  await page.waitForSelector(`${top('workspace')} .wsp-table[data-3d]`, { timeout: 15000 }).catch(() => {})
  await sleep(900)
  s = await st()
  const studio = await page.evaluate((sel) => { const el = document.querySelector(sel); const st = el?.querySelector('.wsp-st'); const stage = el?.querySelector('.wsp-stage')?.getBoundingClientRect(); const foot = el?.querySelector('.wsp-foot')?.getBoundingClientRect(); return el && st && stage && foot ? { name: el.querySelector('.wsp-info h3')?.textContent, ground: getComputedStyle(st).backgroundColor, word: el.querySelector('.wsp-word')?.textContent, three: el.querySelector('.wsp-table')?.hasAttribute('data-3d'), still: !!el.querySelector('.wsp-still'), shots: el.querySelectorAll('.wsp-shot').length, dots: el.querySelectorAll('.wsp-dot').length, on: el.querySelector('.wsp-dot.on')?.getAttribute('aria-label'), buy: el.querySelector('.wsp-buy')?.textContent.trim(), fits: Math.round(foot.bottom) <= window.innerHeight + 1 && stage.height > 200, tags: [...el.querySelectorAll('.wsp-tag')].map((t) => t.textContent) } : null }, top('workspace'))
  say(s?.stacks?.workspace?.join() === 'studio' && !!studio && studio.name === 'Scuderia Red' && studio.ground === 'rgb(255, 48, 44)' && /SCUDERIA/i.test(studio.word) && studio.still && studio.shots >= 2 && studio.dots === 9 && studio.on === 'Scuderia Red' && studio.fits && studio.tags.join() === 'High gloss,Available now', 'a color picked is a screen of its own, flooded with it: its name behind the chair, the chair, its pictures in a row, its name and how it is had, and the colors in a row of dots', JSON.stringify(studio))
  say(!!studio && (studio.three === true || studio.still), 'the chair is drawn in 3D where the browser can, and its still stands in until then', String(studio?.three))
  // (a visitor was asked to "Log in to enquire" until a chair had a price for them too: Dom, 1 Dec)
  say(!!studio && studio.buy === 'Buy' && !/\$\d|enquire/i.test(await page.locator(`${top('workspace')} .wsp-foot`).innerText()), 'a visitor is not asked to log in to enquire: the one button is Buy, the chair being in stock, with no price written beside the chair', studio?.buy)
  // A visitor buys it at its MSRP: checkout's tray, over the studio, with nothing asked of them (Dom, 3 Dec: "we don't need name/email") and no points
  await page.locator(`${top('workspace')} .wsp-btn`).tap(); await sleep(1100)
  s = await st()
  // (where the browser has no Apple Pay, as this one has not, the button is drawn by the site: Apple's mark and "Pay" in
  // the middle of it. The rules that draw it were on the desk alone, and the phone's was a black bar with no words and the
  // mark in its corner. The words are read out of the desk's own sheet, so that the two stay the same)
  const DESK_PAY = require('fs').readFileSync(path.join(__dirname, '../../store/src/app.css'), 'utf8')
  const DRAWN = [/pay-apple__drawn\[data-with\]::before \{\s*content: '([^']+)'/, /pay-apple__drawn::after \{\s*content: '([^']+)'/].map((of) => DESK_PAY.match(of)?.[1])
  const drawnPay = (within) => page.evaluate((within) => {
    const el = document.querySelector(`${within} .pay-apple`); const set = el?.querySelector('.pay-apple__drawn'); if (!set) return null
    const said = (part) => { const c = getComputedStyle(set, part).content; return c === 'none' || c === 'normal' ? '' : c.replace(/^"|"$/g, '') }
    const b = el.getBoundingClientRect(), w = set.getBoundingClientRect(), m = set.querySelector('svg').getBoundingClientRect()
    return { with: said('::before'), pay: said('::after'), off: [(w.left + w.right - b.left - b.right) / 2, (w.top + w.bottom - b.top - b.bottom) / 2].map(Math.round), wide: Math.round(w.width), inside: w.left > b.left && w.right < b.right, mark: Math.round(m.width) }
  }, within)
  const drawnWell = (d, withWords) => !!d && DRAWN.every(Boolean) && d.with === (withWords ? DRAWN[0] : '') && d.pay === DRAWN[1] && d.off.every((n) => Math.abs(n) <= 1) && d.inside && d.wide > (withWords ? 150 : 40) && d.mark >= 12
  /** Checkout's tray, as it stands for a chair: what it is of, its price, the points put towards it, its rows, what is struck through, the total and the ways to pay. */
  const chairTray = () => page.evaluate(() => { const tray = document.querySelector('.ios-sheet.ios-tray'); return { label: tray?.getAttribute('aria-label'), item: tray?.querySelector('.co-what b')?.textContent, price: tray?.querySelector('.co-price')?.textContent, fields: [...(tray?.querySelectorAll('.co-fields input') ?? [])].map((i) => i.placeholder), points: tray?.querySelector('.co-points__said b')?.textContent.replace(/\s+/g, ' ').trim() ?? null, rows: [...(tray?.querySelectorAll('.co-rows .co-row') ?? [])].map((r) => `${r.querySelector('dt')?.textContent}: ${r.querySelector('dd')?.textContent}`), struck: [...(tray?.querySelectorAll('.co-rows s') ?? [])].filter((x) => /line-through/.test(getComputedStyle(x).textDecorationLine)).map((x) => x.textContent), total: tray?.querySelector('.co-total dd')?.textContent, ways: [...(tray?.querySelectorAll('.co-pay .ui-btn, .co-pay .pay-apple') ?? [])].map((b) => (b.matches('.pay-apple') ? b.getAttribute('aria-label') : b.textContent)), frames: document.querySelectorAll('.sb-slot[data-front] iframe').length } })
  const visiting = await chairTray()
  const trayPay = await drawnPay('.ios-tray')
  say(drawnWell(trayPay, false), 'in the tray, where the browser has no Apple Pay, its button is drawn with Apple’s mark and “Pay” in the middle of it, as the desk’s is', JSON.stringify(trayPay))
  say(s?.stacks?.workspace?.join() === 'studio' && s?.sheet === 'checkout' && visiting.label === 'Checkout' && visiting.item === 'Workspace, Scuderia Red' && visiting.price === '$1,300' && visiting.fields.length === 0 && visiting.points === null && visiting.rows.join(' | ') === 'Shipping: $70 | Total: $1,370' && visiting.struck.length === 0 && visiting.ways.join() === 'Pay with Apple Pay,Add to Cart' && visiting.frames === 0, 'Buy brings checkout up over the studio for a visitor, with nothing asked first, and no name or email asked in it (Dom, 3 Dec: “we don’t need name/email”): the chair at what it costs someone who is not logged in, $1,300, $70 to send it, $1,370 in all, and the ways to pay; nothing of points or of a member’s price is in it', JSON.stringify(visiting))
  await page.locator('.ios-sheet.ios-tray button[aria-label="Close"]').tap(); await sleep(900)
  await shot('workspace-studio')
  // A photograph on the stage, and back to the chair by a swipe
  await page.locator(`${top('workspace')} .wsp-shot`).nth(1).tap(); await sleep(900)
  const photo = await page.evaluate((sel) => { const el = document.querySelector(sel); const pic = el?.querySelector('.wsp-photo:not([data-leave]) .wsp-photo__pic'); return { on: el?.querySelector('.wsp-stage')?.hasAttribute('data-shot'), alt: pic?.getAttribute('alt'), loaded: !!pic && pic.complete && pic.naturalWidth > 0, pressed: el?.querySelectorAll('.wsp-shot')[1]?.getAttribute('aria-pressed') } }, top('workspace'))
  say(photo.on && /Scuderia Red/.test(photo.alt ?? '') && photo.pressed === 'true', 'a picture picked covers the stage: a photograph of the chair in that color, named for what it shows', JSON.stringify(photo))
  {
    const box = await page.locator(`${top('workspace')} .wsp-photo`).first().boundingBox()
    await page.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); const fire = (type, cx) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: cx, clientY: y })); fire('pointerdown', x); fire('pointerup', x + 120) }, [box.x + 80, box.y + box.height / 2])
    await sleep(900)
    say((await page.locator(`${top('workspace')} .wsp-shot`).first().getAttribute('aria-pressed')) === 'true' && !(await page.locator(`${top('workspace')} .wsp-stage`).getAttribute('data-shot')), 'a swipe back along the first photograph is the chair again')
  }
  // Another color, from the dots; and one of the sixteen more, from the sheet
  await page.locator(`${top('workspace')} .wsp-dot[aria-label="Supersonic"]`).tap(); await sleep(900)
  // (the screen takes the color a moment after the name does, and on a busy machine a longer moment: it is waited for)
  await page.waitForFunction((sel) => getComputedStyle(document.querySelector(`${sel} .wsp-st`)).backgroundColor === 'rgb(255, 255, 255)', top('workspace'), { timeout: 5000 }).catch(() => {})
  const white = await page.evaluate((sel) => ({ name: document.querySelector(`${sel} .wsp-info h3`)?.textContent, ground: getComputedStyle(document.querySelector(`${sel} .wsp-st`)).backgroundColor, ink: getComputedStyle(document.querySelector(`${sel} .wsp-st`)).color }), top('workspace'))
  say(white.name === 'Supersonic' && white.ground === 'rgb(255, 255, 255)' && white.ink === 'rgb(20, 20, 20)', 'a dot changes the color where it stands: the screen is in it, in words that can be read on it', JSON.stringify(white))
  const dots = await A.pressed(page, `${top('workspace')} .wsp-dot`)
  say(dots.length >= 5 && A.fingers(dots), 'the colors in the row, drawn 38 across, are 44 to the touch', JSON.stringify(dots))
  await page.locator(`${top('workspace')} .wsp-dot--more`).tap(); await sleep(900)
  const more = await page.evaluate(() => ({ sheet: document.querySelector('.ios-sheet.wsp-more')?.getAttribute('aria-label'), swatches: [...document.querySelectorAll('.wsp-swatch')].map((b) => b.textContent) }))
  say(more.sheet === 'More colors' && more.swatches.length === 16 && more.swatches.includes('Manhattan Blue'), 'the last dot brings the sixteen more up in a sheet, each a slab of its color with its name', JSON.stringify(more).slice(0, 160))
  // (a name on a paint that shifts is read on every color under it: Reserve Green's was near-black on dark green, 1.6 to 1.
  // Read off the picture of the slab with its name taken out, along the line the name is on)
  const names = await page.evaluate(() => [...document.querySelectorAll('.wsp-swatch')].map((el) => { const r = el.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(el); const w = range.getBoundingClientRect(); return { name: el.textContent, ink: getComputedStyle(el).color, shifts: getComputedStyle(el).backgroundImage !== 'none', slab: [r.left, r.top, r.width, r.height], words: [w.left - r.left, w.top - r.top, w.width, w.height] } }))
  await page.addStyleTag({ content: '.wsp-swatch[data-bare]{color:transparent!important}' })
  for (const one of names.filter((x) => x.shifts)) {
    const slab = page.locator('.wsp-swatch', { hasText: one.name })
    await slab.evaluate((el) => el.setAttribute('data-bare', ''))
    const png = (await slab.screenshot()).toString('base64')
    await slab.evaluate((el) => el.removeAttribute('data-bare'))
    one.worst = await page.evaluate(async ([png, [x, y, w, h], ink, wide]) => {
      const img = new Image(); img.src = `data:image/png;base64,${png}`; await img.decode()
      const k = img.width / wide; const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0)
      const light = ([r, gr, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(gr) + 0.0722 * f(b) + 0.05 }
      const on = light(ink.match(/\d+/g).map(Number)); const px = g.getImageData(Math.round(x * k), Math.round(y * k), Math.round(w * k), Math.round(h * k)).data
      let worst = 99; for (let i = 0; i < px.length; i += 4) { const l = light(px.subarray(i, i + 3)); worst = Math.min(worst, Math.max(on, l) / Math.min(on, l)) }
      return +worst.toFixed(2)
    }, [png, one.words, one.ink, one.slab[2]])
  }
  const reserve = names.find((x) => x.name === 'Reserve Green')
  say(!!reserve && reserve.ink === 'rgb(255, 255, 255)' && names.filter((x) => x.shifts).every((x) => x.worst >= 4.5), 'each name on a paint that shifts is read at 4.5 to 1 or better on every color under it, Reserve Green’s among them, in white', names.filter((x) => x.shifts).map((x) => `${x.name} ${x.worst}`).join(', '))
  await page.locator('.wsp-swatch', { hasText: 'Championship Green' }).tap(); await sleep(1400)
  const made = await page.evaluate((sel) => ({ name: document.querySelector(`${sel} .wsp-info h3`)?.textContent, tags: [...document.querySelectorAll(`${sel} .wsp-tag`)].map((t) => t.textContent).join(), dots: document.querySelectorAll(`${sel} .wsp-dot`).length, sheet: document.querySelectorAll('.ios-sheet:not([data-closing])').length }), top('workspace'))
  say(made.name === 'Championship Green' && /Made to Order/.test(made.tags) && made.dots === 10 && made.sheet === 0, 'one picked there is the studio’s, made to order, and is added to the row of dots', JSON.stringify(made))
  say((await page.locator(`${top('workspace')} .wsp-buy`).innerText()).trim() === 'Order', 'a color that is made to order has Order for its button, for a visitor too')
  // Log In is in .VIP's bar (in Email or Code's card, since Dom's notes of 8 Dec), and in no other (Dom, 3 Dec, of the phone: "Log in shouldn't show on every page, just inside
  // the VIP app… Log in experience should be a full screen experience to make it more seamless that takes the user back
  // to the screen they were initially at"). .VIP is an app of the phone's now ("Create the VIP app for iOS")
  await arrive('vip')
  const pane = await page.evaluate((sel) => ({ head: document.querySelector(`${sel} .vx-hello .lt-head`)?.textContent, lead: document.querySelector(`${sel} .vx-hello .lt-lead`)?.textContent, fields: document.querySelectorAll(`${sel} input`).length, parts: document.querySelectorAll(`${sel} .vx-parts`).length }), top('myvip'))
  say((await st())?.app === 'myvip' && pane.head === 'Welcome to .VIP' && pane.lead === 'Visit our stores to get started.' && pane.fields === 0 && pane.parts === 0 && (await bar('myvip')).join() === 'Home Screen,Email or Code', '.VIP, to a visitor with nothing in the cart, is the welcome page, with no field (Dom, 8 Dec); its bar has the way back to the Home Screen and Email or Code', JSON.stringify({ pane, bar: await bar('myvip') }))
  // (Log In is in Email or Code's card: the bar has room for one button of words)
  await page.locator(`${top('myvip')} .vx-eoc`).tap(); await sleep(500)
  await page.locator(`${top('myvip')} .vx-eoc__more button`, { hasText: 'Log In' }).tap(); await sleep(1100)
  const asked = await page.evaluate(() => { const cover = document.querySelector('.ios-sheet.ios-cover'); const panel = cover?.querySelector('.ios-sheet__panel')?.getBoundingClientRect(); const stage = document.querySelector('.ph')?.getBoundingClientRect(); return { sheet: cover?.getAttribute('aria-label'), detent: cover?.getAttribute('data-detent'), head: cover?.querySelector('.lt-head')?.textContent, lead: cover?.querySelector('.lt-lead')?.textContent, ready: document.activeElement?.tagName === 'INPUT' && !!document.activeElement.closest('.lt-field'), asks: document.activeElement?.getAttribute('inputmode'), covers: !!panel && !!stage && Math.abs(panel.left - stage.left) <= 1 && Math.abs(panel.top - stage.top) <= 1 && Math.abs(panel.right - stage.right) <= 1 && Math.abs(panel.bottom - stage.bottom) <= 1, close: !!cover?.querySelector('button[aria-label="Close"]'), trays: document.querySelectorAll('.ios-sheet.ios-tray').length, state: history.state?.shrug?.sheet } })
  say(asked.sheet === 'Log in' && asked.detent === 'full' && asked.head === 'Welcome to Shrug VIP' && !/enquire/i.test(`${asked.head} ${asked.lead ?? ''}`) && asked.ready && asked.asks === 'email' && asked.covers && asked.close && asked.trays === 0 && asked.state === 'login', 'Log In, in .VIP’s bar, brings up the phone’s own Log In over the whole screen, from edge to edge, with its field ready to type in and an x to put it away; it is no tray at the screen’s foot any more, and nothing in it says "to enquire"', JSON.stringify(asked))
  const before = tabs()
  const steps = await logIn('pat.phone@example.com', 'Pat Phone')
  s = await st()
  const backIn = await page.evaluate((sel) => ({ sheets: document.querySelectorAll('.ios-sheet:not([data-closing])').length, head: document.querySelector(`${sel} .vx-hello .lt-head`)?.textContent ?? null }), top('myvip'))
  say(steps.join(' > ') === 'Check your inbox > Email confirmed > Enter the code > What’s your name?' && backIn.sheets === 0 && tabs() === before && s?.sheet === null && s?.app === 'myvip' && s?.stacks?.myvip?.length === 0, 'an address nobody has is asked for the six digits its inbox was sent, then a number and its six digits, and a name, all on that one screen, which then goes: nobody is sent to another page, and they are back on the screen they asked from, .VIP’s', JSON.stringify({ steps: steps.join(' > '), app: s?.app, backIn }))
  say(backIn.head === 'Welcome to .VIP' && (await bar('myvip')).join() === 'Home Screen,Email or Code,Your account', 'logged in, .VIP’s bar has their picture at its end, after Email or Code, which is their account; no cog (Dom, 9 Dec: "Remove the cog from My VIP")', JSON.stringify({ backIn, bar: await bar('myvip') }))
  // (Dom, 1 Dec: "Remove emojis from sign up flow. Just have them enter a name and randomly choose an emoji")
  const given = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('shrug:account-demo.v2')).rows).find((r) => r.name === 'Pat Phone')?.picture ?? null)
  say(steps.faces === 0 && steps.go === 'Done' && FACE_IDS.includes(given?.face), 'the name is the last thing asked, and its button says Done: no faces are shown, and the account is made with one of Shrug’s faces chosen for them', JSON.stringify({ faces: steps.faces, go: steps.go, given }))
  say(steps.kept, 'one field has the keyboard from the address to the name: it is never put away between steps, so the keyboard never drops')
  // (back to the chair: WS is come to again, and the color picked from the sixteen more again, the row of dots being the eight on every load)
  await arrive('workspace')
  await page.locator(`${top('workspace')} .wsp-slab`, { hasText: 'Scuderia Red' }).tap()
  await page.waitForSelector(`${top('workspace')} .wsp-table[data-3d]`, { timeout: 15000 }).catch(() => {})
  await sleep(900)
  await page.locator(`${top('workspace')} .wsp-dot--more`).tap(); await sleep(900)
  await page.locator('.wsp-swatch', { hasText: 'Championship Green' }).tap(); await sleep(1400)
  const priced = await page.evaluate((sel) => ({ buy: document.querySelector(`${sel} .wsp-buy`)?.textContent.replace(/\s+/g, ' ').trim(), sheet: document.querySelectorAll('.ios-sheet:not([data-closing])').length }), top('workspace'))
  say(priced.buy === 'Order' && priced.sheet === 0 && (await page.locator(`${top('workspace')} .wsp-info h3`).textContent()) === 'Championship Green' && (await bar('workspace')).join() === 'Colors', 'logged in, the chair has its button and no price beside it (that is on the next screen: Dom, 30 Nov); the bar has the way back to the colors and no more: no balance at its end, nothing in its place, and no Log In (Dom, 1 Dec: points are out of the product)', JSON.stringify({ buy: priced.buy, bar: await bar('workspace') }))
  // Buying is checkout's tray, up over the studio: nobody leaves the chair to buy it
  await page.locator(`${top('workspace')} .wsp-btn`).tap(); await sleep(1100)
  s = await st()
  const buying = await chairTray()
  // (Dom, 1 Dec: "Add MSRP above to show the price that they would have been paying if they were logged out")
  say(s?.stacks?.workspace?.join() === 'studio' && s?.sheet === 'checkout' && buying.label === 'Checkout' && buying.item === 'Workspace, Championship Green' && buying.price === '$1,100' && buying.fields.length === 0 && buying.points === null && buying.rows.join(' | ') === 'MSRP: $1,300 | VIP price: $1,100 | Shipping: $70 | Total: $1,170' && buying.struck.join() === '$1,300' && buying.total === '$1,170' && buying.ways.join() === 'Pay with Apple Pay,Add to Cart' && buying.frames === 0 && tabs() === before, 'the button brings checkout up over the studio, a tray of the phone’s own, and it is a member’s now: the chair at the VIP price, $1,100, with the MSRP, $1,300, struck through over it; $70 to send it; $1,170 in all, which is the two added and nothing taken off; and the ways to pay', JSON.stringify(buying))
  // (the tray had the points they would use and a slider to ease them off, which took a new account's 200 off this: $1,150)
  say((await page.locator('.ios-tray :is(.co-points, .co-range)').count()) === 0 && !/points?\b|\bpts\b/i.test(await page.locator('.ios-sheet.ios-tray').innerText()), 'a member’s checkout has no line of points and no slider, and nothing in it says the word', (await page.locator('.ios-sheet.ios-tray').innerText()).replace(/\s+/g, ' ').slice(0, 200))
  await page.locator('.ios-sheet.ios-tray button[aria-label="Close"]').tap(); await sleep(900)
  s = await st()
  say(s?.stacks?.workspace?.join() === 'studio' && s?.sheet === null && (await page.locator('.ios-sheet:not([data-closing])').count()) === 0, 'put away by its x, they are on the chair they were on')
  await page.locator(`${top('workspace')} .ios-bar button[aria-label="Colors"]`).tap(); await sleep(900)
  const chips = await page.locator(`${top('workspace')} .wsp-chip`).allTextContents()
  if (chips.includes('Notable Owners')) {
    await page.locator(`${top('workspace')} .wsp-chip`, { hasText: 'Notable Owners' }).tap(); await sleep(900)
    say((await st())?.stacks?.workspace?.join() === 'owners' && (await page.locator(`${top('workspace')} .pp-page`).count()) >= 2, 'Notable Owners, from the colors, is the document itself, its pages in the reader')
    await page.goBack(); await sleep(800)
  }
  if (chips.includes('BTS')) {
    await page.locator(`${top('workspace')} .wsp-chip`, { hasText: 'BTS' }).tap(); await sleep(900)
    const wall = await page.locator(`${top('workspace')} .wsp-tile`).count()
    await page.locator(`${top('workspace')} .wsp-tile button`).first().tap(); await sleep(500)
    const look = await page.locator(`${top('workspace')} .wsp-look`).count()
    await page.locator(`${top('workspace')} .wsp-look__x`).tap(); await sleep(400)
    say((await st())?.stacks?.workspace?.join() === 'bts' && wall >= 1 && look === 1 && (await page.locator(`${top('workspace')} .wsp-look`).count()) === 0, 'BTS is a wall of pictures; one pressed is shown large, and put away by its x', `${wall} tiles`)
    await page.goBack(); await sleep(800)
  }

  // (loaded again, the studio's row of dots is the eight and the way to the rest: what was added to it on the
  // last visit is not in it. Dom, 27 Nov: kept from visit to visit, the row opened with too many)
  await arrive('workspace')
  await page.locator(`${top('workspace')} .wsp-slab`, { hasText: 'Solar Orange' }).tap(); await sleep(1400)
  const again = await page.evaluate((sel) => [...document.querySelectorAll(`${sel} .wsp-dot`)].map((d) => d.getAttribute('aria-label')), top('workspace'))
  // (Matte Leather is the one chair at another price: "$1,200 logged out, $1,000 logged in", Dom, 1 Dec)
  await page.locator(`${top('workspace')} .wsp-dot[aria-label="Matte Leather"]`).tap(); await sleep(900)
  await page.locator(`${top('workspace')} .wsp-btn`).tap(); await sleep(1100)
  const matte = await chairTray()
  await page.locator('.ios-sheet.ios-tray button[aria-label="Close"]').tap(); await sleep(900)
  say(matte.item === 'Workspace, Matte Leather' && matte.price === '$1,000' && matte.rows.join(' | ') === 'MSRP: $1,200 | VIP price: $1,000 | Shipping: $70 | Total: $1,070' && matte.struck.join() === '$1,200' && matte.points === null, 'Matte Leather is $1,000 to a member, under $1,200 struck through: with the shipping, $1,070, and no points off it', JSON.stringify(matte))
  say(again.length === 9 && again[8] === 'More colors' && !again.includes('Championship Green'), 'loaded again, a color picked from the eight opens the studio on the eight: what was added last visit is not in the row', again.join())

  // ---- Read (Books until 30 Nov; its two places are still Book Store and Library): the shelf, a book's page, the Library and the reader ----
  await arrive('books')
  const shelf = await page.evaluate((sel) => { const cards = [...document.querySelectorAll(`${sel} .st-card`)].map((c) => c.getBoundingClientRect()); const screen = document.querySelector(sel).getBoundingClientRect(); const sub = document.querySelector(`${sel} .st-sub`); return { title: document.querySelector(`${sel} .ios-large`)?.textContent, sub: sub?.textContent ?? null, between: !!sub && cards.length > 4 && cards[3].bottom <= sub.getBoundingClientRect().top && sub.getBoundingClientRect().bottom <= cards[4].top, books: [...document.querySelectorAll(`${sel} .st-card__name`)].map((b) => b.textContent), covers: document.querySelectorAll(`${sel} .st-card__pic > :is(img, .st-cover)`).length, buttons: [...document.querySelectorAll(`${sel} .st-card__go`)].map((b) => b.textContent), notes: [...document.querySelectorAll(`${sel} .st-card__note, ${sel} .st-card__under`)].map((b) => b.textContent), tall: [...new Set(cards.map((c) => Math.round(c.height)))], rows: [...new Set(cards.map((c) => Math.round(c.top)))].map((y) => cards.filter((c) => Math.round(c.top) === y).map((c) => Math.round(c.height))), two: cards.length >= 2 && Math.abs(cards[0].top - cards[1].top) < 1 && cards[1].left > cards[0].right && cards[0].width < screen.width / 2, tabs: [...document.querySelectorAll(`${sel} .bkp-tabs [role=tab]`)].map((t) => `${t.textContent}:${t.getAttribute('aria-selected')}`), named: document.querySelector(`${sel} .bkp-tabs`)?.getAttribute('aria-label'), ground: getComputedStyle(document.querySelector(sel).querySelector('.ios-screen')).backgroundColor, frames: document.querySelectorAll('.sb-slot[data-front] iframe').length } }, top('books'))
  // (Shrug's four, and after them the forty-one it likes, which are somebody else's and are bought on Amazon: Dom, 1 Dec.
  // There were five of Shrug's until that day, when he took What is Shrug? out of the Book Store)
  const LOVED = ['Zero to One', 'The Almanack of Naval Ravikant', 'The Anthology of Balaji', 'Read Write Own', 'The Messy Middle', 'Secrets of Sand Hill Road', 'Measure What Matters', 'The Beginning of Infinity', 'The Everything Store', 'Who Is Michael Ovitz?', 'Runnin’ Down a Dream', 'Life at the Speed of Play', 'Incorruptible', 'Breakfast with Pops', 'What You Do Is Who You Are', 'The Hard Thing About Hard Things', 'Pattern Breakers', 'The Power Law', 'Return to the Little Kingdom', 'Jony Ive', 'The Book of Elon', 'Steve Jobs', 'Shop Different', 'Built to Grow', 'High Growth Handbook', 'The Singularity Is Near', 'The Score Takes Care of Itself', 'The Launch Pad', 'The Diversity Myth', 'Unicorn Team', 'How to Create a Mind', 'Cinema Speculation', 'Founders at Work', 'The 1% Diary', 'The Book With No Pictures', '#GIRLBOSS', 'Virgil Abloh: Figures of Speech', 'The Lean Startup', 'So Good They Can’t Ignore You', 'The Creative Act', 'Steve Jobs in Exile']
  say(shelf.title === 'Book Store' && shelf.books.length === 45 && shelf.books.slice(0, 4).join(' | ') === 'Chromatic | Build the Future | In Plain Sight | WS Catalog' && !shelf.books.some((name) => /What is Shrug/i.test(name)) && shelf.books.slice(4).join(' | ') === LOVED.join(' | ') && shelf.sub === 'Books we love' && shelf.between && shelf.covers === 45 && shelf.two && shelf.buttons.length === 0 && shelf.tabs.join() === 'Book Store:true,Library:false' && shelf.named === 'Read' && shelf.ground === 'rgb(242, 242, 247)' && shelf.frames === 0, 'Read opens on the Book Store, set out as Apple’s store sets a shelf out: on pale gray, forty-five books two to a row, each a white card with its cover (its photograph, or its title drawn), and its name, with no button on it (Dom, 3 Dec: “Remove buy buttons from thumbnails… and remove ‘view’ buttons too”), the card being what is pressed; Shrug’s four first (What is Shrug? is not among them), and after them, under “Books we love” as on the desk, the forty-one that are somebody else’s; and at the foot the two places it has, Book Store and Library as they were, the pair of them named Read', JSON.stringify(shelf))
  // (a name that takes two lines, as some of the forty-one do, makes its row the taller: the two tiles of a row are still one height)
  say(shelf.notes.length === 0 && shelf.rows.map((row) => row.length).join('') === '2'.repeat(22) + '1' && shelf.rows.every((row) => new Set(row).size === 1) && new Set(shelf.rows.slice(0, 2).flat()).size === 1, 'no tile says that it is a pre-order or when it ships (the book’s own page does), so every tile is a cover and a name, and the two tiles of a row are one height, as Shrug’s own are all of them (Dom, 30 Nov). Each part of the shelf is two to a row: Shrug’s four in two rows, and the forty-one under their heading with the last of them by itself', JSON.stringify({ notes: shelf.notes, rows: shelf.rows }))
  await page.locator(`${top('books')} .st-card`).first().tap(); await sleep(1400)
  s = await st()
  const book = await page.evaluate((sel) => { const card = document.querySelector(`${sel} .pd-slide`); const g = card?.getBoundingClientRect(); const screen = document.querySelector(sel)?.getBoundingClientRect(); return { name: document.querySelector(`${sel} .ios-large`)?.textContent, says: document.querySelector(`${sel} .ios-large-sub`)?.textContent, qty: !!document.querySelector(`${sel} .pd-stepper`), facts: document.querySelector(`${sel} .pd-info`)?.innerText.replace(/\s+/g, ' ').trim(), under: document.querySelector(`${sel} .pd-buy__price small`)?.textContent ?? null, gap: (() => { const h = document.querySelector(`${sel} .ios-large`)?.getBoundingClientRect(); const b = document.querySelector(`${sel} .ios-bar button`)?.getBoundingClientRect(); return h && b ? Math.round(h.top - b.bottom) : null })(), price: document.querySelector(`${sel} .pd-buy__price b`)?.textContent, go: document.querySelector(`${sel} .pd-buy__go`)?.textContent, card: !!g && !!screen && g.left - screen.left >= 12 && g.width < screen.width - 24 && g.width > g.height * 1.2 && parseFloat(getComputedStyle(card).borderTopLeftRadius) >= 16, frames: document.querySelectorAll('.sb-slot[data-front] iframe').length } }, top('books'))
  say(/^b:/.test(s?.stacks?.books?.[0] ?? '') && book.name === shelf.books[0] && /^\$\d+/.test(book.says ?? '') && /^\$\d+/.test(book.price ?? '') && !!book.go && book.card && book.frames === 0, 'a book opens on its own page, a screen of the phone’s: its name and what it costs at the head, its pictures in a card with rounded corners set in from the edges and wider than it is tall, and the one button at the foot', JSON.stringify(book))
  say(!book.qty && !/shipping|quantity/i.test(`${book.facts} ${book.under ?? ''}`) && book.gap >= 8, 'the page is the book and what is said of it: nothing of shipping and no quantity on it (those are checkout’s), and its name stands clear of the bar’s arrow (Dom, 30 Nov)', JSON.stringify({ qty: book.qty, facts: book.facts, under: book.under, gap: book.gap }))
  await page.locator(`${top('books')} .pd-buy__go`).tap(); await sleep(1100)
  const one = await page.evaluate(() => { const el = document.querySelector('.ios-sheet.ios-tray'); return { n: el?.querySelector('.pd-qty output')?.textContent, price: el?.querySelector('.co-price')?.textContent, rows: [...(el?.querySelectorAll('.co-rows .co-row') ?? [])].map((r) => r.textContent.replace(/\s+/g, ' ').trim()).join(' | '), fewer: el?.querySelector('.pd-stepper button[aria-label="One fewer"]')?.disabled } })
  await page.locator('.ios-tray .pd-stepper button[aria-label="One more"]').tap(); await sleep(500)
  const two = await page.evaluate(() => { const el = document.querySelector('.ios-sheet.ios-tray'); return { n: el?.querySelector('.pd-qty output')?.textContent, price: el?.querySelector('.co-price')?.textContent, what: el?.querySelector('.co-what small')?.textContent, rows: [...(el?.querySelectorAll('.co-rows .co-row') ?? [])].map((r) => r.textContent.replace(/\s+/g, ' ').trim()).join(' | ') } })
  // (what is checked is that one more adds one book's price and no more shipping; and, nothing being taken off for points, what the two come to)
  const totalOf = (rows) => Number(/Total\s?\$(\d+)/.exec(rows)?.[1] ?? NaN)
  say(one.n === '1' && one.fewer === true && one.price === '$40' && /Shipping\s?\$5/.test(one.rows) && two.n === '2' && two.price === '$80' && /2 × \$40/.test(two.what ?? '') && /Shipping\s?\$5/.test(two.rows) && totalOf(two.rows) - totalOf(one.rows) === 40 && totalOf(one.rows) === 45 && totalOf(two.rows) === 85 && !/points?\b/i.test(`${one.rows} ${two.rows}`), 'Buy brings checkout up, and it is there that how many is asked and what shipping costs is said: one to begin with, $45 with its shipping, and one more is the lot’s price with the shipping once, $85; no row of it is of points', JSON.stringify({ one, two }))
  await page.goBack(); await sleep(900)
  await page.goBack(); await sleep(900)
  // A book that is somebody else's (Dom, 1 Dec: "they should have a 'Purchase on Amazon' button that takes them to the
  // Amazon link for the product"): its page is the phone's own, with who it is by where a book of Shrug's has its
  // price, and one way on, Go to Amazon, which is a link to the book's own page there, in a tab of its own. It was a
  // button in a bar across the screen's foot until 3 Dec ("Fix the Go to Amazon button to just be a small button
  // rather than being inside a container"); it is a small button under what is said of the book. (Nothing here
  // depends on Amazon: the link is read, and not followed.)
  /** The page of a book that is open, as it stands. */
  const bookPage = () => page.evaluate((sel) => { const el = document.querySelector(sel); return { stack: history.state?.shrug?.stacks?.books?.join(), name: el?.querySelector('.ios-large')?.textContent, says: el?.querySelector('.ios-large-sub')?.textContent, foot: el?.querySelector('.pd-buy')?.innerText.replace(/\s*\n\s*/g, ' | ') ?? null, out: (() => { const a = el?.querySelector('a.pd-out'); const r = a?.getBoundingClientRect(); const screen = el?.getBoundingClientRect(); return a && r && screen ? { text: a.textContent.trim(), href: a.getAttribute('href'), target: a.target, rel: a.rel, tall: Math.round(r.height), wide: Math.round(r.width), small: r.width < screen.width / 2, inWords: !!a.closest('.pd-info') } : null })(), go: el?.querySelector('.pd-buy__go')?.textContent, goTall: el?.querySelector('.pd-buy__go') ? Math.round(el.querySelector('.pd-buy__go').getBoundingClientRect().height) : null, goBg: el?.querySelector('.pd-buy__go') ? getComputedStyle(el.querySelector('.pd-buy__go')).backgroundColor : null, cannot: el?.querySelector('.pd-buy__go')?.disabled, cover: el?.querySelector('.pd-slide')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null, photo: el?.querySelector('.pd-slide img')?.currentSrc ?? null, facts: el?.querySelector('.pd-info')?.innerText.trim(), qty: el?.querySelectorAll('.pd-stepper, .pd-figures, .pd-ways').length, frames: document.querySelectorAll('.sb-slot[data-front] iframe').length } }, top('books'))
  /** Whether a book's way on is a link to the book's own page on Amazon (amazon.com/dp/ and Amazon's number for the
   * book: Dom, 1 Dec; it was a search of Amazon's books until then), which opens in a tab of its own, with no way back to this page. */
  const toAmazon = (out, dp) => { if (!out?.href) return false; const u = new URL(out.href); return `${u.protocol}//${u.hostname}${u.pathname}` === `https://www.amazon.com/dp/${dp}` && u.search === '' && out.target === '_blank' && /noopener/.test(out.rel ?? '') && /noreferrer/.test(out.rel ?? '') }
  /** What each of those books' pages says of it (Dom, 1 Dec: "use the short description of the book found on Amazon"): the store's own lines, read from where it keeps them (store/shared/loved.ts). */
  const LOVED_LINES = A.kept('loved', 'LOVED_LINES')
  await page.locator(`${top('books')} .st-card`, { hasText: 'Zero to One' }).tap(); await sleep(1400)
  const theirs = await bookPage()
  say(theirs.stack === 'b:loved-zero-to-one' && theirs.name === 'Zero to One' && theirs.says === 'by Peter Thiel with Blake Masters' && theirs.out?.text === 'Go to Amazon' && theirs.foot === null && theirs.go == null && theirs.out.small && theirs.out.tall <= 40 && theirs.out.inWords && theirs.frames === 0, 'a book of theirs opens on its own page, a screen of the phone’s: its name, who it is by where a book of Shrug’s has its price, and one way on, Go to Amazon (Dom, 2 Dec; it was “Purchase on Amazon”), a small button under what is said of the book: there is no bar across the foot of the screen with a button in it any more (Dom, 3 Dec)', JSON.stringify(theirs))
  say(!/\$\d|points|shipping|pre-order|sold out/i.test(`${theirs.says} ${theirs.foot} ${theirs.facts}`) && theirs.qty === 0 && /\/pictures\/loved-zero-to-one-1(-s|-l)?\.webp$/.test(theirs.photo ?? '') && !theirs.cover, 'nothing on it is of a price or an order, for someone logged in either; its picture is Shrug’s own photograph of the book (Dom, 1 Dec), and nothing is drawn in a photograph’s place', JSON.stringify(theirs))
  s = await st()
  // (the page the phone draws for a book has always said what the book is, where there is something to say: Shrug's
  // own say theirs there. A book of theirs says its line the same way, in the phone's own type)
  const about = await page.evaluate((sel) => { const el = document.querySelector(`${sel} .pd-words`); return el ? { says: el.textContent, is: el.tagName, type: parseFloat(getComputedStyle(el).fontSize), inside: el.getBoundingClientRect().right <= document.querySelector(sel).getBoundingClientRect().right } : null }, top('books'))
  say(!!LOVED_LINES['zero-to-one'] && about?.says === LOVED_LINES['zero-to-one'] && about.is === 'P' && about.type >= 15 && about.inside, 'under its picture the page says what the book is: its own line from Amazon, word for word as the store keeps it, as a paragraph in the phone’s reading type', JSON.stringify(about))
  say(toAmazon(theirs.out, '0804139296') && tabs() === before && s?.sheet === null && s?.stacks?.books?.join() === 'b:loved-zero-to-one' && (await page.locator('.ios-sheet:not([data-closing])').count()) === 0, 'it is a link to the book’s own page on Amazon, which opens in a tab of its own with no way back from there to this page; no checkout comes up for it', JSON.stringify(theirs.out))
  await page.goBack(); await sleep(900)
  await page.locator(`${top('books')} .bkp-tabs [role=tab]`, { hasText: 'Library' }).tap(); await sleep(600)
  const library = await page.evaluate((sel) => ({ title: document.querySelector(`${sel} .ios-large`)?.textContent, books: document.querySelectorAll(`${sel} .st-card`).length, app: history.state?.shrug?.app }), top('books'))
  say(library.title === 'Library' && library.app === 'books', 'Library is the other place, in the same screen', JSON.stringify(library))
  // (two of its books cost points to open, 10 and 20, from 30 Nov until points were taken out of the product on
  // 1 Dec, and were for whoever was logged in, their tiles saying Members, until 3 Dec, Dom, of that lock: "Remove
  // this. We're keeping all PDFs public at launch". All three are anyone's to read now, and say Preview)
  say((await inLibrary()).join(' | ') === 'Frequently Asked: Preview | In Their Words: Preview | The Portfolio: Preview' && (await page.locator(`${top('books')} .st-card__go`).count()) === 0, 'each of its three books says on its tile what it is, a preview, which anyone reads: none says Members (Dom, 3 Dec: “We’re keeping all PDFs public at launch”), none has a button of its own (Dom, 3 Dec: “Same with Read in the Library”), and none says a number of points', (await inLibrary()).join(' | '))
  if (library.books > 0) {
    // (the one that costs nothing: it opens as every book of the Library did)
    await page.locator(`${top('books')} .st-card`, { hasText: 'Frequently Asked' }).tap(); await sleep(1400)
    const read = async () => page.locator(`${top('books')} .rd`).getAttribute('aria-label')
    const one = await read()
    const box = await page.locator(`${top('books')} .bkp-pages`).boundingBox()
    await page.touchscreen.tap(box.x + box.width * 0.86, box.y + box.height * 0.5); await sleep(700)
    const two = await read()
    await page.evaluate(([x, y]) => { const el = document.querySelector('.bkp-pages'); const fire = (type, cx) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 9, pointerType: 'touch', clientX: cx, clientY: y })); fire('pointerdown', x); fire('pointerup', x + 140) }, [box.x + 100, box.y + box.height / 2])
    await sleep(700)
    const back = await read()
    say(/^Frequently Asked: page 1 of \d+$/.test(one ?? '') && /page 2 of \d+$/.test(two ?? '') && back === one, 'a book of the Library that costs nothing opens in the reader, a page to the screen: a tap at its side turns on, and a swipe turns back', [one, two, back].join(' | '))
    say((await bar('books')).join() === 'Library,Contents,Text size: medium. Change it' || (await bar('books')).filter(Boolean).length >= 2, 'its bar has the way back, the contents and the size of the letters', (await bar('books')).join())
    await shot('books-reader')
  }

  // ---- Own (ArtStore until 30 Nov): the shelf, a piece's page, and buying it without leaving the page ----
  await arrive('artstore')
  await page.waitForSelector(`${top('store')} .st-card img[data-in]`, { timeout: 10000 }).catch(() => {})
  // (the cards further down fetch their pictures as they come near: the shelf is drawn down and back, so that each has)
  await page.evaluate(async (sel) => { const scroll = document.querySelector(`${sel} .ios-screen__scroll`); for (const y of [500, 1100, 1700, 2300, 2900, 0]) { scroll?.scrollTo(0, y); await new Promise((r) => setTimeout(r, 300)) } }, top('store'))
  await page.waitForFunction((sel) => document.querySelectorAll(`${sel} .st-card__pic img[data-in]`).length >= 5, top('store'), { timeout: 10000 }).catch(() => {})
  const art = await page.evaluate((sel) => { const scroll = document.querySelector(`${sel} .ios-screen__scroll`); scroll?.scrollTo(0, 240); const moved = scroll?.scrollTop; scroll?.scrollTo(0, 0); const cards = [...document.querySelectorAll(`${sel} .st-card`)].map((c) => c.getBoundingClientRect()); const screen = document.querySelector(sel).getBoundingClientRect(); return { title: document.querySelector(`${sel} .ios-large`)?.textContent, pieces: [...document.querySelectorAll(`${sel} .st-card__name`)].map((b) => b.textContent), prices: [...document.querySelectorAll(`${sel} .st-card__price`)].map((b) => b.textContent), buttons: [...document.querySelectorAll(`${sel} .st-card__go`)].map((b) => b.textContent), single: cards.length >= 2 && cards[1].top >= cards[0].bottom && cards.every((c) => Math.abs(c.left - cards[0].left) < 1 && c.width > screen.width - 40), white: getComputedStyle(document.querySelector(`${sel} .st-card`)).backgroundColor, scrolls: !!scroll && scroll.scrollHeight > scroll.clientHeight && moved === 240, frames: document.querySelectorAll('.sb-slot[data-front] iframe').length, ground: getComputedStyle(document.querySelector(sel).querySelector('.ios-screen')).backgroundColor, notes: [...document.querySelectorAll(`${sel} .st-card__note`)].map((b) => b.textContent), pics: [...document.querySelectorAll(`${sel} .st-card`)].slice(0, 5).map((card) => { const img = card.querySelector('.st-card__pic img'); const box = card.querySelector('.st-card__pic').getBoundingClientRect(); const c = card.getBoundingClientRect(); return { src: (img?.currentSrc || img?.src || '').split('/').pop().replace(/(-s|-l)?\.webp$/, ''), flush: Math.abs(box.left - c.left) < 1 && Math.abs(box.right - c.right) < 1 && Math.abs(box.top - c.top) < 1, whole: !!img && img.naturalWidth > 0 && Math.abs(box.width / box.height - img.naturalWidth / img.naturalHeight) < 0.03 } }) } }, top('store'))
  say(art.title === 'Own' && art.pieces.length === 35 && art.pieces[0] === 'America Must Win' && art.prices.length === 0 && art.buttons.length === 0 && art.single && art.white === 'rgb(255, 255, 255)' && art.scrolls && art.frames === 0 && art.ground === 'rgb(242, 242, 247)', 'Own is a shelf of the phone’s own, under its new name (Dom, 30 Nov: it was ArtStore), set out as Apple’s store sets one out: on pale gray, its pieces in single file (the six, and the twenty-nine after them), each once (though sold two ways), each a white card with its picture and its name, with no button on it (Dom, 3 Dec: “Remove buy buttons from thumbnails of products inside ArtStore”) and no price; and it scrolls', JSON.stringify(art))
  say(art.pics.every((pic) => /^art-[a-z-]+-3$/.test(pic.src) && pic.flush && pic.whole) && art.notes.length === 0, 'a piece’s card is its artwork, flat and whole, the card’s width across and in the artwork’s own shape (Dom, 30 Nov: "Use full image on the view all ArtStore page. No renders out there"), and nothing says how many are left', JSON.stringify({ pics: art.pics, notes: art.notes }))
  // (Dom, 8 Dec: "Remove rounded edges from Own photos": a piece's card on Own's shelf is its artwork to the card's top and sides, so the card is square with it. Read's cards keep their round corners)
  const corners = await page.evaluate(([own, read]) => ({ own: [...document.querySelectorAll(`${own} .st-card`)].slice(0, 3).map((c) => getComputedStyle(c).borderTopLeftRadius), read: [...document.querySelectorAll(`${read} .st-card`)].slice(0, 1).map((c) => getComputedStyle(c).borderTopLeftRadius) }), [top('store'), top('books')])
  say(corners.own.length === 3 && corners.own.every((r) => r === '0px') && corners.read.every((r) => r !== '0px'), 'a piece’s card on Own’s shelf has square corners, as its artwork has; the other stores’ cards keep theirs', JSON.stringify(corners))
  say((await bar('store')).join() === 'Home Screen', 'its bar has the way back to the Home Screen and no more: someone logged in has no balance at its end, and nothing in its place (Dom, 1 Dec)', (await bar('store')).join())
  await page.locator(`${top('store')} .st-card`).first().tap(); await sleep(1300)
  s = await st()
  /** Where a piece's photographs, the first card of them and its switch stand, how far the middle of what its foot says is from the middle of the room it has beside the button, and whether any of the next card shows. */
  const stands = () => page.evaluate((sel) => { const el = document.querySelector(sel); const box = (q) => { const r = el.querySelector(q)?.getBoundingClientRect(); return r ? [r.left, r.top, r.width, r.height].map(Math.round).join() : null }; const price = el.querySelector('.pd-buy__price'); const range = document.createRange(); range.selectNodeContents(price); const ink = range.getBoundingClientRect(); const room = price.getBoundingClientRect(); const slides = [...el.querySelectorAll('.pd-slide')].map((one) => one.getBoundingClientRect()); const screen = el.getBoundingClientRect(); return { gallery: box('.pd-gallery'), card: box('.pd-slide'), ways: box('.pd-ways'), off: +((ink.left + ink.right) / 2 - (room.left + room.right) / 2).toFixed(1), set: getComputedStyle(price).textAlign, peeks: slides.length > 1 && slides[1].left < screen.right - 0.5 } }, top('store'))
  const onAcrylic = await stands()
  const piece = await page.evaluate((sel) => { const el = document.querySelector(sel); const card = el?.querySelector('.pd-slide'); const g = card?.getBoundingClientRect(); const next = el?.querySelectorAll('.pd-slide')[1]?.getBoundingClientRect(); const screen = el?.getBoundingClientRect(); const dots = el?.querySelector('.pd-dots')?.getBoundingClientRect(); const buy = el?.querySelector('.pd-buy')?.getBoundingClientRect(); return { name: el?.querySelector('.ios-large')?.textContent, says: el?.querySelector('.ios-large-sub')?.textContent, slides: el?.querySelectorAll('.pd-slide').length, card: !!g && !!screen && g.left - screen.left >= 12 && g.width < screen.width - 24 && g.width > g.height * 1.2 && g.height < screen.height * 0.45 && getComputedStyle(card).borderTopLeftRadius === '0px', peeks: !!next && !!screen && next.left < screen.right && next.left > g.right, under: !!dots && !!g && dots.top >= g.bottom, arrows: el?.querySelectorAll('.pd-gallery :is(.ui-round, [aria-label*="Next"], [aria-label*="Previous"])').length, price: el?.querySelector('.pd-buy__price b')?.textContent, oneLine: (el?.querySelector('.pd-buy__price b')?.getBoundingClientRect().height ?? 99) < 30, go: el?.querySelector('.pd-buy__go')?.textContent, foot: !!buy && !!screen && buy.bottom <= screen.bottom && buy.top > screen.bottom - 130, first: { soft: card?.hasAttribute('data-soft'), ground: !!card?.querySelector('.pd-slide__ground'), src: (card?.querySelector('img[data-over]')?.currentSrc || '').split('/').pop().replace(/(-s|-l)?\.webp$/, '') }, ways: [...(el?.querySelectorAll('.pd-ways button') ?? [])].map((b) => `${b.textContent}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`), facts: [...(el?.querySelectorAll('.pd-facts > div') ?? [])].map((d) => `${d.querySelector('dt')?.textContent}: ${d.querySelector('dd')?.textContent}`), words: [...(el?.querySelectorAll('.pd-info .pd-words') ?? [])].map((w) => w.textContent), figures: el?.querySelectorAll('.pd-figures').length } }, top('store'))
  say(/^p:/.test(s?.stacks?.store?.[0] ?? '') && piece.name === 'America Must Win' && piece.says === '$150' && piece.slides === 2 && piece.card && !piece.peeks && piece.under && piece.arrows === 0 && piece.price === '$150 · Available now' && piece.oneLine && piece.go === 'Own' && piece.foot, 'a piece opens on its own page: its name and price at the head; its photographs in a card with square corners (Dom, 8 Dec: "Remove rounded edges from Own photos"), set in from the edges, wider than it is tall and under half the screen, one to the screen with the next waiting off it (a piece sold two ways keeps every card the page’s width, so that its switch moves nothing: 3 Dec); the dots that say which beneath the card, and no arrows over it; floating at the foot, its price and that it is available now, on one line, and the one button, Own (Dom, 1 Dec, late: "The button should be own, rather than own today")', JSON.stringify(piece))
  // (Dom, 8 Dec: "Many products… show the same image multiple times at different views… Please fix and improve for all
  // products, even if that means just showing the product once/twice". On acrylic it had three: the artwork, the piece
  // on acrylic, and a close crop of that same photograph. It has the two now, each once)
  // (the second is not fetched until it is turned to, so the two are told apart by what each says it shows)
  const acrylicTwo = await page.evaluate((sel) => [...document.querySelectorAll(`${sel} .pd-slide`)].map((slide) => (slide.getAttribute('aria-label') ?? '').replace(/\. See it whole$/, '')), top('store'))
  say(acrylicTwo.length === 2 && acrylicTwo[0] === 'America Must Win: the artwork' && acrylicTwo[1] === 'America Must Win, on acrylic', 'on acrylic it has two photographs, each once: the artwork, and the piece on acrylic (not a close crop of that same photograph after it)', JSON.stringify(acrylicTwo))
  say(piece.first.soft && piece.first.ground && /-3$/.test(piece.first.src), 'its first photograph is the artwork itself, whole in the card on a ground of its own colours (Dom, 30 Nov: "Use the coloured backgrounds with the gradient as the primary photo")', JSON.stringify(piece.first))
  // (the framed one is "Museum", Dom, 1 Dec, evening: it was "Framed Wood" for a day. Every piece is 11 by 17 inches.
  // The desk's page for a piece has a slider where its switch was; the phone's keeps its switch and its layout)
  say(piece.ways.join() === 'Acrylic*,Museum' && piece.facts.join(' | ') === 'Material: Acrylic | Size: 11 × 17 inches' && piece.figures === 0, 'it is sold two ways, on acrylic to begin with, or framed, which is called Museum; what it is made of and how large it is are said small under it, and nothing of an edition or of how many are left', JSON.stringify({ ways: piece.ways, facts: piece.facts, figures: piece.figures }))
  // (Dom, 1 Dec: "Write a brief description about the contents of the art". Until then every piece said "A one-line write-up goes here.")
  say(piece.words.length === 1 && piece.words[0] === 'A red and blue collage built around Scale AI’s Washington Post ad of January 2025: “America must win the AI War.”' && !/write-up|goes here/i.test(piece.words[0]), 'under its photographs is one line that says what is in the piece, in Dom’s words (2 Dec); not a stand-in for a line still to be written', JSON.stringify(piece.words))
  await page.locator(`${top('store')} .pd-ways button`, { hasText: 'Museum' }).tap(); await sleep(500)
  const framed = await page.evaluate((sel) => { const el = document.querySelector(sel); return { name: el?.querySelector('.ios-large')?.textContent, says: el?.querySelector('.ios-large-sub')?.textContent, price: el?.querySelector('.pd-buy__price b')?.textContent, ways: [...(el?.querySelectorAll('.pd-ways button') ?? [])].map((b) => `${b.textContent}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`), facts: [...(el?.querySelectorAll('.pd-facts > div') ?? [])].map((d) => `${d.querySelector('dt')?.textContent}: ${d.querySelector('dd')?.textContent}`), words: [...(el?.querySelectorAll('.pd-info .pd-words') ?? [])].map((w) => w.textContent), slides: el?.querySelectorAll('.pd-slide').length, first: (el?.querySelector('.pd-slide img[data-over]')?.currentSrc || '').split('/').pop().replace(/(-s|-l)?\.webp$/, '') } }, top('store'))
  const onMuseum = await stands()
  await page.locator(`${top('store')} .pd-ways button`, { hasText: 'Acrylic' }).tap(); await sleep(500)
  say(framed.name === 'America Must Win' && framed.says === '$340' && framed.price === '$340 · Ships in 2–3 weeks' && framed.ways.join() === 'Acrylic,Museum*' && framed.facts.join(' | ') === 'Material: Museum | Size: 11 × 17 inches' && framed.words.join() === piece.words.join() && framed.slides === 1 && framed.first === 'art-america-must-win-3' && (await page.evaluate((sel) => document.querySelectorAll(`${sel} .pd-slide`).length, top('store'))) === 2 && /^p:/.test((await st())?.stacks?.store?.[0] ?? '') && (await page.evaluate((sel) => document.querySelector(`${sel} .pd-buy__price b`)?.textContent, top('store'))) === '$150 · Available now', 'Museum turns the same page to the framed one, a product of its own at $340, the same size, with the same line about it, saying at its foot that it ships in 2–3 weeks where Acrylic says it is available now (Dom, 1 Dec, late), and with its own photographs: the artwork alone, there being no photograph of this piece framed (the piece on acrylic is not shown as the framed one); Acrylic turns it back, to its two', JSON.stringify(framed))
  // (Dom, 3 Dec: "Size of image + toggles shouldn't change when I tap between Acrylic and Museum inside ArtStore, even if
  // there's just one image it should fit the frame"; and "Centre align available now / ships in 2-3 weeks inside the button")
  say(!!onAcrylic.gallery && onAcrylic.gallery === onMuseum.gallery && onAcrylic.card === onMuseum.card && onAcrylic.ways === onMuseum.ways && !onAcrylic.peeks && !onMuseum.peeks, 'turned from Acrylic to Museum, nothing on the page moves or changes size: its photographs stand where they stood, the one photograph of the framed piece in a card the size the three had, and the switch where it was', JSON.stringify({ onAcrylic, onMuseum }))
  say(onAcrylic.set === 'center' && Math.abs(onAcrylic.off) <= 1.5 && Math.abs(onMuseum.off) <= 1.5, 'what the foot says, "$150 · Available now" and "$340 · Ships in 2–3 weeks", is set in the middle of the room beside the button, whichever it says', JSON.stringify({ acrylic: onAcrylic.off, museum: onMuseum.off, set: onAcrylic.set }))
  const turns = await A.pressed(page, `${top('store')} .pd-ways button`)
  say(turns.length === 2 && A.fingers(turns), 'Acrylic and Museum, drawn 38 tall in their capsule, take a press 44 tall', JSON.stringify(turns))
  await page.locator(`${top('store')} .pd-slide`).first().tap(); await sleep(600)
  const whole = await page.evaluate((sel) => { const el = document.querySelector(`${sel} .pd-whole`); const r = el?.getBoundingClientRect(); const screen = document.querySelector(sel)?.getBoundingClientRect(); const pic = el?.querySelector('img')?.getBoundingClientRect(); const bar = document.querySelector(`${sel} .ios-bar button`); const buy = document.querySelector(`${sel} .pd-buy`)?.getBoundingClientRect(); const at = bar?.getBoundingClientRect(); return { up: !!el, covers: !!r && !!screen && Math.abs(r.height - screen.height) < 1 && Math.abs(r.width - screen.width) < 1, label: el?.getAttribute('aria-label'), ground: el ? getComputedStyle(el).backgroundColor : null, page: getComputedStyle(document.querySelector(`${sel} .ios-screen`)).getPropertyValue('--page').trim(), back: bar?.getAttribute('aria-label'), between: !!pic && !!at && !!buy && pic.top >= at.bottom && pic.bottom <= buy.top, x: !!el?.querySelector('.pd-whole__close') } }, top('store'))
  await page.locator(`${top('store')} .ios-bar button[aria-label="Back to the page"]`).tap(); await sleep(500)
  const stillThere = await st()
  say(whole.up && whole.covers && /whole/.test(whole.label ?? '') && whole.ground === 'rgb(255, 255, 255)' && whole.page === '#ffffff' && whole.back === 'Back to the page' && whole.between && !whole.x && (await page.locator(`${top('store')} .pd-whole`).count()) === 0 && /^p:/.test(stillThere?.stacks?.store?.[0] ?? ''), 'a press on a photograph shows it whole, on white to the screen’s every edge (Dom, 30 Nov: "not black with gradient"), between the bar and the foot; the bar’s own arrow puts it away, and the page is still there', JSON.stringify(whole))
  // The browser's own Back (Safari's swipe from the edge, Android's button) closes the picture too, and only the picture:
  // it was no step in the history, and Back went to the shelf
  const pics = () => page.locator(`${top('store')} .pd-whole`).count()
  await page.locator(`${top('store')} .pd-slide`).first().tap(); await sleep(600)
  const seenWhole = await pics()
  await page.goBack(); await sleep(600)
  const backed = { pics: await pics(), stack: (await st())?.stacks?.store ?? [] }
  await page.goForward(); await sleep(600)
  const forth = await pics()
  // (and checkout, let up over the picture from the button under it and closed, leaves the picture up, as it was)
  await page.locator(`${top('store')} .pd-buy__go`).tap(); await sleep(1100)
  const trayUp = { sheet: (await st())?.sheet, pics: await pics() }
  await page.goBack(); await sleep(800)
  const trayGone = { sheet: (await st())?.sheet, pics: await pics() }
  await page.locator(`${top('store')} .ios-bar button[aria-label="Back to the page"]`).tap(); await sleep(600)
  const arrowed = { pics: await pics(), sheet: (await st())?.sheet, stack: (await st())?.stacks?.store ?? [] }
  say(seenWhole === 1 && backed.pics === 0 && /^p:/.test(backed.stack[0] ?? '') && forth === 1, 'the browser’s Back closes a picture shown whole and leaves the piece’s page as it was; Forward shows it again', JSON.stringify({ seenWhole, backed, forth }))
  say(trayUp.sheet === 'checkout' && trayUp.pics === 1 && trayGone.pics === 1 && arrowed.pics === 0 && !arrowed.sheet && /^p:/.test(arrowed.stack[0] ?? ''), 'checkout let up over the picture goes back to the picture, and the arrow from there to the page', JSON.stringify({ trayUp, trayGone, arrowed }))
  await page.locator(`${top('store')} .pd-buy__go`).tap(); await sleep(1100)
  s = await st()
  const tray = await page.evaluate(() => { const el = document.querySelector('.ios-sheet.ios-tray'); return { label: el?.getAttribute('aria-label'), item: el?.querySelector('.co-what b')?.textContent, edition: el?.querySelector('.co-what small')?.textContent, points: el?.querySelector('.co-points__said b')?.textContent.replace(/\s+/g, ' ').trim() ?? null, slider: !!el?.querySelector('.co-range'), says: el?.innerText.replace(/\s+/g, ' ') ?? '', total: el?.querySelector('.co-total dd')?.textContent ?? null, price: el?.querySelector('.co-price')?.textContent, rows: el?.querySelectorAll('.co-rows .co-row').length, fields: el?.querySelectorAll('input, textarea').length, parts: [...(el?.querySelector('.co')?.children ?? [])].map((part) => part.className.split(' ')[0]), ways: [...(el?.querySelectorAll('.co-pay .ui-btn, .co-pay .pay-apple') ?? [])].map((b) => (b.matches('.pay-apple') ? b.getAttribute('aria-label') : b.textContent)) } })
  say(s?.sheet === 'checkout' && /^p:/.test(s?.stacks?.store?.[0] ?? '') && tray.label === 'Checkout' && tray.item === 'America Must Win' && tray.edition === 'Acrylic' && tray.points === null && !tray.slider && !/points?\b|\bpts\b/i.test(tray.says) && tray.price === '$150' && tray.total === null && tray.rows === 0 && tray.fields === 0 && tray.parts.join() === 'co-item,co-pay' && tray.ways.join() === 'Pay with Apple Pay,Add to Cart' && (await page.evaluate(() => !/Shipping\s*\$/.test(document.querySelector('.ios-sheet.ios-tray')?.textContent ?? ''))), 'Own brings checkout up over the page, a tray of three things (Dom, 3 Dec: “the tray should be checkout/product/apple pay + pay with card buttons”): its name, Checkout; the piece, which way it is made and its price, $150; and Apple Pay and Add to Cart (Dom, 8 Dec: what is not paid for at once goes in the cart). No sum is drawn under the piece, there being nothing to add to its price (no shipping) and nothing to take off it (no points: the tray has no line of them and no slider, and nothing in it says the word), and nothing is asked of them in it', JSON.stringify(tray))
  // (no code or referral email is asked in the tray since Dom's second page of 2 Dec: "Fine to kill the add a code thingy
  // entirely". The store's rules and server keep them: store/tests/run.mjs)
  say((await page.locator('.ios-tray :is(.co-promo, .ui-promo, input[name="promo"])').count()) === 0 && !/code or referral/i.test(await page.locator('.ios-tray').innerText()), 'there is no field for a code or a referral email in the tray', '')
  // (the tray had a slider, which eased their points off the total and put them back: with it at nought the total was
  // the whole price. There is nothing to ease off now, and the whole price is what the total is)
  say((await page.locator('.ios-tray :is(.co-range, .co-points)').count()) === 0 && (await page.evaluate(() => document.querySelector('.ios-tray .co-price')?.textContent)) === '$150', 'there is nothing in the tray to put points towards the piece with, and what it costs is the whole price', await page.evaluate(() => document.querySelector('.ios-tray .co-price')?.textContent))
  // "Add to Cart" (Dom, 8 Dec: "If you add something to your cart from anywhere, a notification button pops up on the
  // VIP app icon instead of opening the app"; until then "Pay with card" opened .VIP on its checkout): the thing goes
  // in the cart, the button says so, and the tray goes, leaving them on the piece. No tab opens and .VIP is not opened
  const cardSays = (await page.locator('.ios-tray .pay-by-card').textContent())?.trim()
  await page.locator('.ios-tray .pay-by-card').tap(); await sleep(250)
  const saysNow = (await page.locator('.ios-tray .pay-by-card').textContent().catch(() => ''))?.trim()
  await sleep(1500)
  s = await st()
  say(cardSays === 'Add to Cart' && saysNow === 'Added' && s?.app === 'store' && /^p:/.test(s?.stacks?.store?.[0] ?? '') && s?.sheet === null && tabs() === before && (await page.evaluate(() => JSON.parse(localStorage.getItem('shrug:cart.v1') ?? '[]').length)) === 1, '“Add to Cart” in the tray puts the piece in the cart and says “Added”; the tray goes and they are on the piece: .VIP is not opened, and no tab', JSON.stringify({ cardSays, saysNow, app: s?.app, sheet: s?.sheet }))
  // (and the piece's own button at the page's foot says so, quieter, until the page is left: a phone has no hover to put
  // it back. Dom, 9 Dec: "The 'added' button should stick until I re-hover… change colour to an 'added' state (opacity change)")
  const footAdded = await page.evaluate((sel) => { const b = document.querySelector(`${sel} .pd-buy__go`); return b ? { says: b.textContent.trim(), added: b.hasAttribute('data-added'), opacity: Number(getComputedStyle(b).opacity) } : null }, top('store'))
  say(footAdded?.says === 'Added' && footAdded.added && Math.abs(footAdded.opacity - 0.6) < 0.05, 'the piece’s own button says “Added” after it, at three fifths strength, while they are on its page', JSON.stringify(footAdded))
  say((await bar('store')).join() === 'Own,Cart, 1 item', 'the store’s bar ends in the cart now, a bag with how many things are in it, for as long as something is', (await bar('store')).join())
  await page.locator(`${top('store')} .ios-bar button[aria-label="Cart, 1 item"]`).tap(); await sleep(1300)
  s = await st()
  const bagged = await page.evaluate((sel) => { const el = document.querySelector(sel); return { items: [...(el?.querySelectorAll('.cx-item__name') ?? [])].map((b) => b.textContent), goes: [...(el?.querySelectorAll('.cx-bag__go > *') ?? [])].map((x) => x.getAttribute('aria-label') ?? x.textContent.trim()), form: !!el?.querySelector('.cx-pay') } }, top('myvip'))
  say(s?.app === 'myvip' && s?.stacks?.myvip?.length === 0 && bagged.items.join() === 'America Must Win' && bagged.goes.join() === 'Check Out with Apple Pay,Check Out' && !bagged.form, 'the cart’s button opens .VIP on its cart page: the piece, and Check Out with Apple Pay and Check Out at its foot', JSON.stringify({ stack: s?.stacks?.myvip, bagged }))
  const bagPay = await drawnPay(top('myvip'))
  say(drawnWell(bagPay, true), 'on the cart it says “Check out with”, Apple’s mark and “Pay”, in the middle, as the desk’s does', JSON.stringify(bagPay))
  await page.locator(`${top('myvip')} .cx-checkout`).tap(); await sleep(1300)
  s = await st()
  const carding = await page.evaluate((sel) => { const el = document.querySelector(sel); return { title: el?.querySelector('.ios-large')?.textContent, email: el?.querySelector('input[name="email"]')?.value, name: el?.querySelector('input[name="name"]')?.value, pay: el?.querySelector('.cx-go')?.textContent.trim(), apple: el?.querySelectorAll('.pay-apple').length, switches: el?.querySelectorAll('[role=tablist]').length, logins: [...(el?.querySelectorAll('button') ?? [])].filter((b) => /^log in$/i.test(b.textContent.trim())).length, frames: el?.querySelectorAll('iframe').length, sheets: document.querySelectorAll('.ios-sheet:not([data-closing])').length } }, top('myvip'))
  say(s?.app === 'myvip' && s?.stacks?.myvip?.join() === 'cart' && s?.sheet === null && carding.title === 'Checkout' && /@/.test(carding.email ?? '') && carding.name === 'Pat Phone' && carding.pay === 'Pay $150.00' && carding.sheets === 0 && carding.frames === 0, 'Check Out is the form, a screen of the phone’s own, in no tab and no frame: their email and their name already in it, and its button to pay $150', JSON.stringify({ stack: s?.stacks?.myvip, carding }))
  const formPay = await drawnPay(top('myvip'))
  say(drawnWell(formPay, false), 'at the head of Checkout it is Apple’s mark and “Pay” again, in the middle', JSON.stringify(formPay))
  say(carding.apple >= 1 && carding.switches === 0 && carding.logins === 0 && (await bar('myvip')).join() === 'Cart', 'that form keeps Apple Pay as its simple way to pay (Dom, 3 Dec); nothing on it asks them to log in; its bar is the one way back, to the cart', JSON.stringify({ carding, bar: await bar('myvip') }))
  await page.locator(`${top('myvip')} .ios-bar button[aria-label="Cart"]`).tap(); await sleep(1300)
  // (taken out of the cart again, so that what follows is bought by itself, with Apple Pay, in the tray)
  await page.locator(`${top('myvip')} .cx-remove`).first().tap(); await sleep(800)
  await arrive('own')
  await page.locator(`${top('store')} .st-card`, { hasText: 'America Must Win' }).first().tap(); await sleep(1300)
  say((await st())?.app === 'store' && (await bar('store')).join() === 'Own' && (await page.evaluate(() => JSON.parse(localStorage.getItem('shrug:cart.v1') ?? '[]').length)) === 0, 'emptied, the cart’s button has gone from the store’s bar', (await bar('store')).join())
  {
    const thumb = page.locator(`${top('store')} .ui-slide__thumb`)
    if (await thumb.count()) { await thumb.focus(); await thumb.press('Home'); await thumb.press('ArrowRight'); await sleep(400) }
  }
  await page.locator(`${top('store')} .pd-buy__go`).tap(); await sleep(1100)
  await page.locator('.ios-tray .co-pay .pay-apple').first().tap()
  await page.waitForSelector('.ios-tray .co[data-at="done"]', { timeout: 8000 }).catch(() => {}); await sleep(600)
  s = await st()
  const receipt = await page.evaluate(() => { const el = document.querySelector('.ios-sheet.ios-tray'); return { head: el?.querySelector('.co-head')?.textContent, rows: [...(el?.querySelectorAll('.co-row') ?? [])].map((r) => `${r.querySelector('dt')?.textContent}: ${r.querySelector('dd')?.textContent}`), next: [...(el?.querySelectorAll('.co > .ui-btn') ?? [])].map((b) => b.textContent) } })
  say(s?.sheet === 'checkout' && receipt.head === 'It’s yours.' && receipt.rows.some((r) => /^Reference: SV-/.test(r)) && receipt.rows.includes('Item: America Must Win, Acrylic') && !receipt.rows.some((r) => /^Edition/.test(r)) && receipt.rows.includes('Paid: $150') && !receipt.rows.some((r) => /points?\b|\bpts\b/i.test(r)) && receipt.rows.some((r) => /^Ship to: Pat Phone/.test(r)) && receipt.next.join() === 'Done,View in .VIP' && tabs() === before, 'paid, the same tray is the receipt: its reference, what was paid, which is dollars and nothing else ($150), where it is going, and the two ways on', JSON.stringify(receipt))
  await page.locator('.ios-tray .ui-btn', { hasText: 'View in .VIP' }).tap(); await sleep(1300)
  s = await st()
  const sheet = await page.evaluate(() => { const el = document.querySelector('.ios-sheet.vp-sheet'); return { label: el?.getAttribute('aria-label'), detent: el?.getAttribute('data-detent'), card: !!el?.querySelector('.mc.m-standard'), name: el?.querySelector('.mc-win b')?.textContent, bought: [...(el?.querySelectorAll('.vp-group .vp-row .vp-who b') ?? [])].map((b) => b.textContent), doors: el?.querySelectorAll('nav[aria-label="Our Shops"]').length } })
  say(s?.app === 'store' && s?.sheet === 'vip' && sheet.label === '.VIP' && sheet.detent === 'large' && sheet.card && sheet.name === 'Pat Phone' && sheet.bought.includes('America Must Win, Acrylic') && sheet.doors === 0, '.VIP comes up over the store as a sheet: their card with their name on it, and the piece they have just bought in their purchases. They are still in Own', JSON.stringify(sheet))
  await page.locator('.vp-sheet .vp-done').tap(); await sleep(900)
  s = await st()
  const after = await page.evaluate((sel) => ({ owned: document.querySelector(`${sel} .ios-large-sub`)?.textContent, name: document.querySelector(`${sel} .ios-large`)?.textContent }), top('store'))
  say(s?.sheet === null && /^p:/.test(s?.stacks?.store?.[0] ?? '') && after.name === 'America Must Win' && /You own this/.test(after.owned ?? '') && (await bar('store')).join() === 'Own', 'Done puts it away, and they are on the piece they were on, which says it is theirs; the bar has the way back to the shelf, by its name (Own), and nothing after it: no balance', JSON.stringify({ after, bar: await bar('store') }))
  await shot('artstore-piece')

  // ---- .VIP, the app: since Dom's notes of 8 Dec ("No longer browse products inside the VIP app. Landing page (nothing
  // in cart) is just Welcome to .VIP. Visit our stores to get started. (three apps displayed below)") its front, with
  // nothing in the cart, is the welcome page, for someone logged in too; in My Profile what is theirs: their card,
  // what they have bought, their address. (myvip.cjs holds the cart page and Check Out) ----
  await arrive('vip')
  const mine = await page.evaluate((sel) => { const el = document.querySelector(sel); return { head: el?.querySelector('.vx-hello .lt-head')?.textContent ?? null, apps: [...(el?.querySelectorAll('.vx-hello__app') ?? [])].map((b) => b.dataset.app), parts: el?.querySelectorAll('.vx-parts, #vx-panel').length, frames: document.querySelectorAll('.sb-slot[data-front] iframe').length } }, top('myvip'))
  say(mine.head === 'Welcome to .VIP' && mine.apps.join() === 'books,store,write' && mine.parts === 0 && mine.frames === 0 && (await bar('myvip')).join() === 'Home Screen,Email or Code,Your account', '.VIP is an app of the phone’s own, in no frame: with nothing in the cart, its front is the welcome page and the three stores, Read, Own and Write (Dom, 9 Dec: "This should be read/own/write, as before"), with no shelves; in its bar Email or Code and their picture, and no cog', JSON.stringify({ mine, bar: await bar('myvip') }))
  await page.locator(`${top('myvip')} .vx-hello__app[data-app="books"]`).tap(); await sleep(1300)
  s = await st()
  say(s?.app === 'books', 'Read, pressed there, opens Read', JSON.stringify(s?.app))
  await arrive('vip')
  // (what is theirs is My Profile, in their account under Name and Picture: there is no cog in .VIP's bar since Dom, 9 Dec)
  await page.locator(`${top('myvip')} .ios-bar button[aria-label="Your account"]`).tap(); await sleep(1000)
  await page.locator('.ios-cover .lt-row', { hasText: 'My Profile' }).tap(); await sleep(1500)
  s = await st()
  const yours = await page.evaluate((sel) => { const el = document.querySelector(sel); return { title: el?.querySelector('.ios-large')?.textContent, card: !!el?.querySelector('.vp .mc'), stats: [...(el?.querySelectorAll('.vp-stats dt') ?? [])].map((d) => d.textContent), doors: el?.querySelectorAll('nav[aria-label="Our Shops"]').length, heads: [...(el?.querySelectorAll('.vp-sect') ?? [])].map((h) => h.firstChild?.textContent), bought: [...(el?.querySelectorAll('ol.vp-group .vp-row .vp-who b') ?? [])].map((b) => b.textContent), ground: getComputedStyle(el.querySelector('.ios-screen')).backgroundColor, frames: document.querySelectorAll('.sb-slot[data-front] iframe').length } }, top('myvip'))
  say(s?.stacks?.myvip?.join() === 'settings' && yours.title === 'My Profile' && yours.card && yours.stats.join() === 'VIP,Member since,Purchases' && yours.doors === 0 && yours.heads.includes('Purchase history') && yours.heads.includes('Shipping address') && !yours.heads.includes('Our Shops') && yours.bought.includes('America Must Win, Acrylic') && yours.ground === 'rgb(0, 0, 0)' && yours.frames === 0 && (await bar('myvip')).join() === '.VIP,Your account', 'My Profile opens what is theirs, a screen of its own on black: their card, their account at a glance (with no Balance in it: Dom, 1 Dec), what they have bought, the piece among it, and their address. The three doors to the stores are not on it any more (the switch at the app’s front is those); its bar has the way back to .VIP, and ends in their own picture, which is their account', JSON.stringify({ stack: s?.stacks?.myvip, yours, bar: await bar('myvip') }))
  // Nothing of points is left in it (Dom, 1 Dec: "Remove points within the product entirely"): no section for them,
  // no line that says what they are for, and the emails it offers are about new arrivals. The card printed "Total
  // points" over their balance at its foot; it prints the year they joined there, a new member having no number
  // (store-window.cjs holds the four cards, and that one with a number prints "Member No." over it)
  {
    const plain = await page.evaluate((sel) => { const el = document.querySelector(`${sel} .vp`); const foot = el?.querySelector('.mc .mc-pts > div'); return { says: (el?.innerText.match(/[^\n]*(points?\b|\bpts\b|balance)[^\n]*/gi) ?? []).join(' | '), heads: [...(el?.querySelectorAll('.vp-sect') ?? [])].map((h) => h.firstChild?.textContent), fine: el?.querySelectorAll('.vp-fine').length, foot: foot ? `${foot.querySelector('small')?.textContent}: ${foot.querySelector('b')?.textContent}` : null, band: el?.querySelector('.mc .mc-band small')?.textContent, card: el?.querySelector('.mc')?.getAttribute('aria-label'), emails: [...(el?.querySelectorAll('.vp-row') ?? [])].map((r) => r.innerText.replace(/\s+/g, ' ').trim()).find((t) => /^Emails/.test(t)) ?? null } }, top('myvip'))
    const year = String(new Date().getFullYear())
    say(plain.says === '' && !plain.heads.some((h) => /points/i.test(h ?? '')) && plain.fine === 0, 'nothing in My Profile says points or a balance: it has no section for them and no line about what they are for', JSON.stringify({ says: plain.says, heads: plain.heads }))
    say(plain.foot === `Member since: ${year}` && plain.band === '' && plain.card === `Your card: Pat Phone, Member, Member since ${year}`, 'their card prints the year they joined at its foot, where their points were, once (the band over it no longer says it too), and is read out so', JSON.stringify(plain))
    say(plain.emails === 'Emails New arrivals', 'the emails it offers are about new arrivals, and no longer about points', String(plain.emails))
  }
  // The name on the card stands clear of the card's window (Dom, 1 Dec: "please fix the spacing on this card!"; on the
  // store's page it sat on the dashed line under it). Its ink is as far from the window's line as the window is from
  // the card's edge, 14, at its left and under it, and no nearer at its right; and its two lines stand apart, where
  // they stood on one another. (Measured as ink, in the card's own pixels: ink.cjs. store-window.cjs holds every card
  // and the long names; this is the phone's own drawing of it)
  await page.evaluate(() => document.fonts.ready)
  const named = await page.evaluate(INK.room, [`${top('myvip')} .vp .mc .mc-win`, `${top('myvip')} .vp .mc .mc-win b`])
  say(!!named && named.lines.join(' / ') === 'PAT / PHONE' && named.size === 60 && named.left >= 12 && named.left <= 16 && named.under >= 12.5 && named.under <= 15 && named.right >= 12 && named.between >= 4, 'the name on their card, on two lines at its full size, stands 14 clear of the dashed line of its window at its left and under it, and its lines stand apart', JSON.stringify(named))
  // (a door on that screen led to each store, and the Library was come to through Read's: Read is come to by its address)
  await arrive('read')
  // (they were in Read with no points left, the piece having taken them, and a book of the Library that cost some
  // could not be unlocked: its button could not be pressed. A book of the Library that is for members opens for
  // whoever is logged in now, whatever they have bought, and nothing is asked)
  await page.locator(`${top('books')} .bkp-tabs [role=tab]`, { hasText: 'Library' }).tap(); await sleep(600)
  await page.locator(`${top('books')} .st-card`, { hasText: 'In Their Words' }).tap(); await sleep(1400)
  {
    const open = { stack: (await st())?.stacks?.books?.join(), asked: await ask(), reading: await page.locator(`${top('books')} .rd`).getAttribute('aria-label', { timeout: 1500 }).catch(() => null), sheets: await page.locator('.ios-sheet:not([data-closing])').count() }
    say(open.stack === 'r:in their words' && open.asked === null && /^In Their Words: page 1 of \d+$/.test(open.reading ?? '') && open.sheets === 0, 'a book of the Library opens for someone logged in when it is pressed, as it does for anyone, in the reader at its first page: no sheet asks them anything, and nothing is taken for it', JSON.stringify(open))
  }
  await arrive('vip')
  // (their account, from their picture at the end of .VIP's bar, has My Profile under Name and Picture, as the desk's
  // menu under their name has: Dom, 9 Dec, "put it into the dropdown below dom -> below 'edit name and picture', call
  // it 'My Profile'". It was behind a cog in .VIP's bar until then)
  await page.locator(`${top('myvip')} .ios-bar button[aria-label="Your account"]`).tap(); await sleep(1000)
  const rowsFirst = await page.evaluate(() => [...document.querySelectorAll('.ios-cover .lt-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()).join(' | '))
  await shot('vip-account')
  await page.locator('.ios-cover .lt-row', { hasText: 'My Profile' }).tap(); await sleep(1500)
  await shot('vip-myprofile')
  s = await st()
  const profile = await page.evaluate((sel) => ({ title: document.querySelector(`${sel} .ios-large`)?.textContent ?? null, sheets: document.querySelectorAll('.ios-sheet:not([data-closing])').length, card: !!document.querySelector(`${sel} .mc`) }), top('myvip'))
  say(rowsFirst === 'Name and Picture | My Profile' && s?.app === 'myvip' && s?.stacks?.myvip?.join() === 'settings' && profile.title === 'My Profile' && profile.sheets === 0 && profile.card, 'their account has My Profile under Name and Picture, and it is .VIP’s screen of what is theirs, called My Profile: their card, what they have, their address', JSON.stringify({ rowsFirst, stack: s?.stacks?.myvip, profile }))
  await page.locator(`${top('myvip')} .ios-bar button[aria-label="Your account"]`).tap(); await sleep(1000)
  const account = await page.evaluate(() => { const el = document.querySelector('.ios-sheet.ios-cover'); return { label: el?.getAttribute('aria-label'), detent: el?.getAttribute('data-detent'), dark: el?.classList.contains('ios-cover--dark'), who: el?.querySelector('.lt-who b')?.textContent, rows: [...(el?.querySelectorAll('.lt-row') ?? [])].map((r) => r.textContent.replace(/\s+/g, ' ').trim()), out: el?.querySelector('.lt-out')?.textContent } })
  say(account.label === 'Your account' && account.detent === 'full' && account.dark && account.who === 'Pat Phone' && account.rows.join(' | ') === 'Name and Picture | My Profile' && !/points?\b|\bpts\b|\$\d/i.test(account.rows.join(' ')) && account.out === 'Log Out', 'their account is the whole screen too, dark over the dark screen it is asked from: who they are, their name and picture to change, My Profile, and Log Out; it has no row for points (it was its first, "Points 0 pts · $0"), and no way to Updates', JSON.stringify(account))
  // (the faces are still theirs to change afterwards: Name and Picture is the name, and then the faces)
  await page.locator('.ios-cover .lt-row', { hasText: 'Name and Picture' }).tap(); await sleep(700)
  const renaming = (await page.locator('.ios-cover .lt-head').innerText()).trim()
  await page.locator('.ios-cover .lt-go').tap(); await sleep(900)
  const picking = await page.evaluate(() => ({ head: document.querySelector('.ios-cover .lt-head')?.textContent, faces: document.querySelectorAll('.ios-cover .lt-faces [role=radio]').length, picked: document.querySelectorAll('.ios-cover .lt-faces [aria-checked=true]').length }))
  say(renaming === 'Your name' && picking.head === 'Pick a picture' && picking.faces === FACE_IDS.length + 1 && picking.picked === 1, 'Name and Picture is their name and then the faces, with the one they were given picked, and a photo of their own', JSON.stringify({ renaming, ...picking }))
  await page.locator('.ios-cover .lt-go').tap(); await sleep(900)
  await page.locator('.ios-cover .lt-out').tap(); await sleep(1800)
  s = await st()
  const out = await page.evaluate((sel) => ({ head: document.querySelector(`${sel} .vx-hello .lt-head`)?.textContent, doors: document.querySelectorAll(`${sel} .vp-door`).length, sheets: document.querySelectorAll('.ios-sheet:not([data-closing])').length }), top('myvip'))
  say(s?.app === 'myvip' && s?.stacks?.myvip?.length === 0 && s?.sheet === null && out.sheets === 0 && out.head === 'Welcome to .VIP' && (await bar('myvip')).join() === 'Home Screen,Email or Code', 'logged out there, the screen that was theirs goes with their account’s, and .VIP is at its front again as a visitor has it: the welcome page, and Email or Code in its bar (Log In is in its card)', JSON.stringify({ out, stack: s?.stacks?.myvip, bar: await bar('myvip') }))

  // ---- A visitor buys: the payment makes their account, and they are asked for a number ----
  // (asked for by its new name this time, which an address may use since 30 Nov)
  await arrive('own')
  {
    const named = await page.evaluate((sel) => ({ app: history.state?.shrug?.app, title: document.querySelector(`${sel} .ios-large`)?.textContent, tab: document.title, address: new URLSearchParams(location.search).get('open') }), top('store'))
    say(named.app === 'store' && named.title === 'Own' && named.tab === 'Own · Shrug' && named.address === 'artstore', 'an address that asks for `own` opens Own, which is what the tab is called, and is written the one way it always was (`artstore`)', JSON.stringify(named))
  }
  await page.locator(`${top('store')} .st-card`).nth(2).tap(); await sleep(1300)
  // (the framed one this time: it is "Museum" wherever it is named, on the order too. Dom, 1 Dec, evening)
  await page.locator(`${top('store')} .pd-ways button`, { hasText: 'Museum' }).tap(); await sleep(500)
  await page.locator(`${top('store')} .pd-buy__go`).tap(); await sleep(1100)
  const guest = await page.evaluate(() => { const el = document.querySelector('.ios-sheet.ios-tray'); return { item: el?.querySelector('.co-what b')?.textContent, way: el?.querySelector('.co-what small')?.textContent, fields: el?.querySelectorAll('input, textarea').length, points: !!el?.querySelector('.co-points'), price: el?.querySelector('.co-price')?.textContent, ways: [...(el?.querySelectorAll('.pay-ways > *') ?? [])].map((b) => b.getAttribute('aria-label') ?? b.textContent.trim()) } })
  say(guest.fields === 0 && !guest.points && guest.item === 'Outatime' && guest.way === 'Museum' && guest.price === '$340' && guest.ways.join() === 'Pay with Apple Pay,Add to Cart', 'nobody logged in can buy what is paid for with money: checkout says the piece and which way it is made, Museum, at $340, and has Apple Pay and Add to Cart; it asks them nothing, no name and no email (Dom, 3 Dec: "Apple Pay should go straight to checkout (we don’t need name/email)")', JSON.stringify(guest))
  await page.locator('.ios-tray .co-pay .pay-apple').first().tap()
  await page.waitForSelector('.ios-tray .co[data-at="done"]', { timeout: 8000 }).catch(() => {}); await sleep(700)
  const made1 = await page.evaluate(() => { const el = document.querySelector('.ios-sheet.ios-tray'); return { head: el?.querySelector('.co-head')?.textContent, rows: [...(el?.querySelectorAll('.co-row') ?? [])].map((r) => `${r.querySelector('dt')?.textContent}: ${r.querySelector('dd')?.textContent}`), says: [...(el?.querySelectorAll('.co-words') ?? [])].map((w) => w.textContent).join(' | '), next: [...(el?.querySelectorAll('.co > :is(.ui-btn, .ui-link)') ?? [])].map((b) => b.textContent) } })
  say(made1.head === 'It’s yours.' && /You have an account now/.test(made1.says) && made1.next.join() === 'Add Phone Number,Not now' && !/points?\b|\bpts\b/i.test(`${made1.says} ${made1.rows.join(' ')}`) && !(await bar('store')).some((label) => /balance|points|Log In/i.test(label ?? '')), 'paid with Apple Pay, which says who they are and where the piece goes, they are told they have an account, under the email it gave, and asked for a phone number; nothing there says points, and the bar, which no longer says Log In, has no balance', JSON.stringify({ made1, bar: await bar('store') }))
  say(made1.rows.includes('Item: Outatime, Museum') && made1.rows.includes('Paid: $340') && !made1.rows.some((row) => /Framed/.test(row)), 'the order is of the framed one by its whole name, "Outatime, Museum", at $340', JSON.stringify(made1.rows))
  await page.locator('.ios-tray .ui-btn', { hasText: 'Add Phone Number' }).tap(); await sleep(1100)
  const number = await page.evaluate(() => { const el = document.querySelector('.ios-sheet.ios-cover'); return { head: el?.querySelector('.lt-head')?.textContent, asks: document.activeElement?.getAttribute('inputmode') } })
  say(number.head === 'Add your number' && number.asks === 'tel', 'the way on is Log In, over the whole screen, at the number: its field ready, asking for figures', JSON.stringify(number))
  await page.locator('.ios-sheet.ios-cover button[aria-label="Close"]').tap(); await sleep(800)
  // (logged out again, for what follows)
  await logOut()

  // ---- Read's Library: its three books are anyone's to read (Dom, 3 Dec, of the lock In Their Words and The
  // Portfolio had: "Remove this. We're keeping all PDFs public at launch". From 30 Nov they cost 10 and 20 points to
  // open, "Some digital books / PDFs are 5,10,20 points inside that part of the books app", and from 1 Dec, with
  // points out of the product, they were for someone logged in: a visitor who pressed one was asked to log in, in a
  // sheet. The rule is still the store's, store/shared/rules.ts `forMembers`, for a Library row that has Points;
  // the demo has none now, so that sheet is not come to here). Nobody is logged in ----
  {
    const LIBRARY = 'Frequently Asked: Preview | In Their Words: Preview | The Portfolio: Preview'
    const book = (name) => page.locator(`${top('books')} .st-card`, { hasText: name })
    const reading = () => page.locator(`${top('books')} .rd`).getAttribute('aria-label', { timeout: 1500 }).catch(() => null)
    // (and Read asked for by its new name)
    await arrive('read')
    const named = await page.evaluate((sel) => ({ app: history.state?.shrug?.app, title: document.querySelector(`${sel} .ios-large`)?.textContent, tab: document.title, address: new URLSearchParams(location.search).get('open') }), top('books'))
    // (a book that is somebody else's, to a visitor: there is nothing here to buy, so nothing asks them to log in)
    await book('Incorruptible').tap(); await sleep(1400)
    const visited = await bookPage()
    say(visited.stack === 'b:loved-incorruptible' && visited.name === 'Incorruptible' && visited.says === 'by Eric Ries' && visited.out?.text === 'Go to Amazon' && visited.foot === null && toAmazon(visited.out, 'B0FWZZBPZB') && (await st())?.sheet === null && (await page.locator('.ios-sheet:not([data-closing])').count()) === 0 && (await bar('books')).join() === 'Book Store', 'a visitor is shown a book of theirs the same way: who it is by, and the one small button, a link to the book’s own page on Amazon in a tab of its own; nothing asks them to log in, in the bar or anywhere else, and there is no checkout', JSON.stringify({ visited, bar: await bar('books') }))
    await page.goBack(); await sleep(900)
    say(named.app === 'books' && named.title === 'Book Store' && named.tab === 'Read · Shrug' && named.address === 'books', 'an address that asks for `read` opens Read, which is what the tab is called, on its Book Store, and is written the one way it always was (`books`)', JSON.stringify(named))
    await page.locator(`${top('books')} .bkp-tabs [role=tab]`, { hasText: 'Library' }).tap(); await sleep(600)
    const tall = await page.evaluate((sel) => [...new Set([...document.querySelectorAll(`${sel} .st-card`)].map((card) => Math.round(card.getBoundingClientRect().height)))], top('books'))
    say((await inLibrary()).join(' | ') === LIBRARY && tall.length === 1 && (await bar('books')).join() === 'Home Screen', 'a visitor is shown the Library as anyone is, each of its three books a preview: no tile says Members or a number of points, and the tiles are all the one height', JSON.stringify({ shelf: await inLibrary(), tall }))
    // Each opens for a visitor, and nothing is asked: no sheet about logging in, and not the phone's Log In
    for (const name of ['Frequently Asked', 'In Their Words', 'The Portfolio']) {
      await book(name).tap(); await sleep(1400)
      s = await st()
      const open = { stack: s?.stacks?.books?.join(), reading: await reading(), sheet: s?.sheet ?? null, asked: await ask(), sheets: await page.locator('.bkp-ask, .ios-sheet:not([data-closing])').count() }
      say(open.stack === `r:${name.toLowerCase()}` && new RegExp(`^${name}: page 1 of \\d+$`).test(open.reading ?? '') && open.sheet === null && open.asked === null && open.sheets === 0, `${name} opens in the reader for a visitor, at its first page: nobody is asked to log in, and no sheet comes up`, JSON.stringify(open))
      await page.goBack(); await sleep(900)
    }
    say((await page.locator(`${top('books')} .ios-large`).textContent()) === 'Library' && (await inLibrary()).join(' | ') === LIBRARY && (await bar('books')).join() === 'Home Screen' && (await st())?.sheet === null, 'back in the Library its tiles say what they said, and the bar has the way to the Home Screen: reading one changed nothing, and nobody was logged in', JSON.stringify({ shelf: await inLibrary(), bar: await bar('books') }))
  }

  // ---- The one-pager: an app, the document itself ----
  await page.goto(base + '?still'); await sleep(1500); await page.keyboard.press('Enter'); await sleep(1100)
  const was = tabs()
  // (while the Home Screen is up: Workspace's icon on it carries the outline its bar has, W/S as Workspace draws it)
  const onIcon = await page.evaluate(() => { const icon = [...document.querySelectorAll('.sb-icon')].find((b) => /^WS\b/.test(b.getAttribute('aria-label') ?? '')); const m = icon?.querySelector('path[data-mark]'); const r = m?.getBoundingClientRect(); const box = icon?.querySelector('svg')?.getBoundingClientRect(); return m && r && box ? { d: m.getAttribute('d'), type: icon.querySelectorAll('text').length, shape: +(r.width / r.height).toFixed(1), inside: r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom, middle: Math.abs((r.left + r.right) / 2 - (box.left + box.right) / 2) <= 1 } : null })
  say(!!onIcon && !!mark && onIcon.d === mark.d && onIcon.type === 0 && onIcon.shape === 2.2 && onIcon.inside && onIcon.middle, 'WS’s icon on the Home Screen carries the same outline as its bar, drawn and not set as type, in the middle of the icon', JSON.stringify({ ...onIcon, d: onIcon?.d.slice(0, 30) }))
  await page.locator('.sb-icon[aria-label^="One-pager"]').first().tap(); await sleep(1800)
  s = await st()
  const paper = await page.evaluate((sel) => ({ pages: document.querySelectorAll(`${sel} .pp-page`).length, wide: Math.round(document.querySelector(`${sel} .pp-page`)?.getBoundingClientRect().width ?? 0), heading: document.querySelector(`${sel} .op h1`)?.textContent, says: document.querySelector(`${sel} .ios-bar__sub`)?.textContent }), top('preview'))
  say(s?.app === 'preview' && tabs() === was && paper.pages === 2 && paper.wide > 340 && paper.wide <= 393 && !!paper.heading && paper.says === 'Page 1 of 2', 'the one-pager opens in the phone, in no tab of its own: its two pages, one under the other, as wide as the screen', JSON.stringify(paper))
  say((await bar('preview')).join() === 'Home Screen,Save One-pager.pdf', 'its bar has the way back to the Home Screen, and the way to save the file', (await bar('preview')).join())
  {
    const box = await page.locator(`${top('preview')} .pp-main`).boundingBox()
    await page.touchscreen.tap(box.x + 120, box.y + 160); await sleep(110); await page.touchscreen.tap(box.x + 120, box.y + 160); await sleep(700)
    const near = await page.evaluate((sel) => ({ zoomed: document.querySelector(`${sel} .pp-main`)?.hasAttribute('data-zoomed'), wide: Math.round(document.querySelector(`${sel} .pp-page`)?.getBoundingClientRect().width ?? 0) }), top('preview'))
    await page.touchscreen.tap(box.x + 120, box.y + 160); await sleep(110); await page.touchscreen.tap(box.x + 120, box.y + 160); await sleep(700)
    const fitted = await page.evaluate((sel) => Math.round(document.querySelector(`${sel} .pp-page`)?.getBoundingClientRect().width ?? 0), top('preview'))
    say(near.zoomed && near.wide > paper.wide * 2 && fitted === paper.wide, 'a double tap brings a page up close, and another puts it back', JSON.stringify({ near, fitted }))
  }
  await shot('one-pager')

  // ---- Updates: what anyone is shown of it, and an LP's own documents ----
  await arrive('updates')
  const locked = await page.evaluate((sel) => ({ title: document.querySelector(`${sel} .ios-large`)?.textContent, rows: [...document.querySelectorAll(`${sel} .upp-row`)].map((r) => `${r.querySelector('.ios-cell__title')?.textContent}:${r.querySelector('.ios-cell__value')?.textContent ?? 'open'}`).join(' | '), foot: document.querySelector(`${sel} .ios-section__footer`)?.textContent ?? '', ways: [...document.querySelectorAll(`${sel} .upp-locked button`)].map((b) => b.textContent), bar: [...document.querySelectorAll(`${sel} .ios-bar button`)].map((b) => b.getAttribute('aria-label')) }), top('updates'))
  say(locked.title === 'Updates' && locked.rows === 'Shrug Capital Update:open | Update 1:LPs only | Update 2:LPs only | Update 3:LPs only | Update 4:LPs only' && /Updates with a lock are for Shrug LPs only\./.test(locked.foot) && locked.ways.join() === 'Log In,Enquire about becoming an LP' && !locked.bar.includes('Log In'), 'Updates opens for anyone (Dom, 27 Nov): the update that is for everyone to read, first (30 Nov: the general Shrug Capital Update), each fund’s named and locked, and under them Log In and the way to ask about becoming an LP: Log In is where the locks are, and not in its bar (Dom, 3 Dec: “Log in shouldn’t show on every page”)', JSON.stringify(locked))
  // The line under the list speaks of a lock: every row it is true of has one, and no other. And each row's day is on one
  // line, year and all, at both widths
  const rowsNow = () => page.evaluate((sel) => [...document.querySelectorAll(`${sel} .upp-row`)].map((r) => ({ lock: !!r.querySelector('.ios-cell__value svg'), day: Math.round((r.querySelector('.upp-said > span:last-child')?.getBoundingClientRect().height ?? 0) / 20), lines: Math.round((r.querySelector('.ios-cell__subtitle')?.getBoundingClientRect().height ?? 0) / 20) })), top('updates'))
  const wide = await rowsNow()
  await page.setViewportSize({ width: 375, height: 667 }); await sleep(500)
  const narrow = await rowsNow()
  await page.setViewportSize({ width: 393, height: 760 }); await sleep(500)
  say([wide, narrow].every((rows) => rows.map((r) => r.lock).join() === 'false,true,true,true,true' && rows.every((r) => r.day === 1 && r.lines === 1)), 'each of the four kept for LPs has the lock the line under them speaks of, and the one for everyone has none; who it is for and its day are on one line, at 393 across and at 375', JSON.stringify({ wide, narrow }))
  await page.locator(`${top('updates')} .upp-locked .pp-go`).tap(); await sleep(1000)
  say((await page.locator('.ios-cover .lt-head').innerText()) === 'Log in to open Updates' && (await page.locator('.ios-sheet.ios-cover:not(.ios-cover--dark)').count()) === 1, 'Log In there brings Log In up over the whole screen, saying so, pale over a pale app')
  // (a number of their own: the one above is on the other account by now, and a number is one account's)
  const lp = await logIn('lp@example.com', 'Jordan Avery', '4155550177')
  const folder = await page.evaluate((sel) => ({ sub: document.querySelector(`${sel} .ios-large-sub`)?.textContent, groups: [...document.querySelectorAll(`${sel} .ios-section__header`)].map((h) => h.textContent), rows: [...document.querySelectorAll(`${sel} .upp-row .ios-cell__title`)].map((t) => t.textContent), acts: [...document.querySelectorAll(`${sel} .upp-act`)].map((t) => t.textContent) }), top('updates'))
  say(lp.join(' > ') === 'Check your inbox > Email confirmed > Enter the code > What’s your name?' && lp.kept && (await page.locator('.ios-sheet:not([data-closing])').count()) === 0, 'an address on the list is confirmed by its inbox, asked for a number to use from then on (and the six digits texted to it), and a name, on the same screen and in the same field', lp.join(' > '))
  say(/^LP · /.test(folder.sub ?? '') && folder.groups.join() === 'Funds' && folder.rows.join() === 'Shrug Capital Update,Update 1,Update 2,Update 3,Update 4' && folder.acts.join() === 'Request,Request', 'an LP is shown the five: the one for everyone and their own two funds’ to open, the other two funds’ to ask for', JSON.stringify(folder).slice(0, 300))
  await page.locator(`${top('updates')} .upp-row`, { hasText: 'Update 2' }).tap()
  await page.waitForSelector(`${top('updates')} .pp-page canvas[data-drawn]`, { timeout: 15000 }).catch(() => {})
  await sleep(600)
  s = await st()
  const doc = await page.evaluate((sel) => ({ pages: document.querySelectorAll(`${sel} .pp-page`).length, drawn: document.querySelectorAll(`${sel} .pp-page canvas[data-drawn]`).length, whose: document.querySelector(`${sel} .pp-for`)?.textContent }), top('updates'))
  say(/^d:/.test(s?.stacks?.updates?.[0] ?? '') && doc.pages >= 1 && doc.drawn >= 1 && /Private · Prepared for Jordan Avery/.test(doc.whose ?? ''), 'one opens in the same reader: its pages drawn, and whose it is under them', JSON.stringify(doc))
  await shot('updates-document')

  // ---- WS on its side: the color picked is in sight in its row (it began 90 along, the row being beside the stage and not
  // at the screen's edge, and nothing in it looked chosen) ----
  const side = await A.open(browser, { device: 'iphone-land', base, query: 'still' })
  await A.unlock(side.page)
  await A.at(side.page, 'workspace', [], null, 900)
  await side.page.locator('.wsp-slab', { hasText: 'Matte Leather' }).tap(); await side.page.waitForTimeout(2000)
  const chosenDot = await side.page.evaluate(() => { const row = document.querySelector('.wsp-dots').getBoundingClientRect(), on = document.querySelector('.wsp-dot.on').getBoundingClientRect(); return { row: [Math.round(row.left), Math.round(row.right)], on: [Math.round(on.left), Math.round(on.right)], name: document.querySelector('.wsp-dot.on').getAttribute('aria-label') } })
  say(chosenDot.name === 'Matte Leather' && chosenDot.on[0] >= chosenDot.row[0] && chosenDot.on[1] <= chosenDot.row[1], 'on its side, WS’s row of colors has the one picked in sight', JSON.stringify(chosenDot))
  await side.ctx.close()

  const seen = [...new Set(errors)].filter((e) => !/Failed to load resource|\[vite\]|GPU stall|WebGL|GL Driver/i.test(e))
  say(seen.length === 0, seen.length ? 'console errors: ' + seen.slice(0, 6).join(' | ') : 'no console errors')
  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'ALL PASS')
  process.exit(failed ? 1 : 0)
})().catch((e) => { console.error('FAILED', e.message.split('\n').slice(0, 8).join('\n')); process.exit(1) })
