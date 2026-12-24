// .VIP, since Dom's notes of 8 Dec: "Multiple changes to VIP app. No longer browse products inside the VIP app.
// Landing page (nothing in cart) is just Welcome to .VIP. Visit our stores to get started. (three apps displayed
// below). No email/continue button here. Email goes into the top right where the card button is, and has the same
// functionality/design to the log in top right on the desktop. It becomes Email or Code. Adding Email or Code shows
// the 'Viewing as' but instead of that it just shows the Email or the Code with a dropdown, like we have it now. If
// you do this on the cart page, it will automatically change the prices. If you do it on the general viewer page, it
// pops open the 'own' store. If you add something to your cart from anywhere, a notification button pops up on the
// VIP app icon instead of opening the app. Clicking on this loads a singular 'cart' page, with larger image visuals
// like a beautifully designed cart page. At the bottom of this page is Check Out with Apple Pay and Check Out
// buttons. Check out takes you to the previously designed right side of the page (with checkout information), Apple
// Pay just verifies and checks out on this page."
//
// What is held here, on the desk: the welcome page (its words, the three stores, each opening its window, and no
// field); Email or Code in the bar (as Log In's sheet: its field with the keyboard, Escape, what is wrong with what
// was typed; an email on the welcome page opens Own and the bar then says it, with Clear; a code and an email each
// reprice the cart where it is); the count on .VIP's icon (nothing opens on adding; in the Dock, on the desk and in
// Apps; gone when emptied and when paid); the cart page (its head, each thing with its picture large, the sums, and
// Apple's Check Out with Apple Pay beside Check Out); Check Out's form as a step of its own with "‹ Cart" back; paid
// by card there; Apple Pay paying on the cart page itself; axe on the light desk and the dark.
// Since Dom's note of 9 Dec: the welcome page's stores are Read, Own and Write ("This should be read/own/write, as
// before"); "Email or Code" is a grey button ("should match the grey background that we had before so that it's
// obviously a button"); the cart page has no sentence of its total, its pictures whole and smaller, three things and
// its buttons in sight at the window's first size, a page that scrolls under the wheel and the trackpad, and the Apple
// Pay button beside Check Out in a browser without Apple Pay too ("Remove 'Your cart total is $390.00.' The items and
// the button should fit on one page. The check out with apple button is missing currently. The full image should show
// rather than a crop. The image is a bit too big currently and the scroll is broken"); and no cog: what was behind it
// is My Profile, under "Edit Name and Picture…" in the menu under their name ("design it as a simple modal like how
// we designed 'about shrug'").
// And on the phone: the welcome page, Email or Code, "Add to Cart" opening nothing, the count on the Home Screen, the
// cart page and Check Out's screen with its way back.
// (My Profile's orders are held in store-window.cjs and access.cjs. The rule a price goes by, and a cart begun
// with a code, in store/tests/run.mjs. The form itself in stripe-checkout.cjs.)
//   node myvip.cjs http://127.0.0.1:4325/
const A = require('./lib.cjs')
const path = require('path')
const AXE = (() => {
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', 'axe', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const WIN = '.wf[data-app="myvip"]'
const DESK = { w: 1440, h: 900 }
const front = (p) => p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app ?? null)
const sizeOf = (p) => p.evaluate((W) => { const r = document.querySelector(W).getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}` }, WIN)
const cartCount = (p) => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('shrug:cart.v1') ?? '[]').reduce((n, line) => n + line.count, 0) } catch { return -1 } })
const openVip = async (p) => {
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await p.waitForSelector(`${WIN}[data-open]`, { timeout: 20000 })
  await p.waitForTimeout(600)
}
/** .VIP's window as it is: which face, its bar, and the welcome page's parts. */
const look = (p) =>
  p.evaluate((W) => {
    const w = document.querySelector(W)
    const hello = w.querySelector('.mv-hello')
    return {
      // (the face and step are on the window itself, inside the frame the desk keeps it in)
      face: w.querySelector('.myvip')?.dataset.face ?? null,
      step: w.querySelector('.myvip')?.dataset.step ?? null,
      name: w.querySelector('.storebar__name')?.textContent ?? null,
      back: w.querySelector('.storebar .storeback')?.textContent.trim() ?? null,
      eoc: w.querySelector('.mv-eoc')?.textContent.trim() ?? null,
      eocLabel: w.querySelector('.mv-eoc')?.getAttribute('aria-label') ?? null,
      chevron: !!w.querySelector('.mv-eoc svg'),
      cog: w.querySelector('.mv-cog')?.getAttribute('aria-label') ?? null,
      head: hello?.querySelector('h1')?.textContent ?? null,
      lead: hello?.querySelector('.mv-ask__lead')?.textContent ?? null,
      apps: [...(hello?.querySelectorAll('.mv-hello__app') ?? [])].map((b) => `${b.dataset.app}:${b.textContent.trim()}:${b.querySelector('svg, img') ? 'icon' : 'none'}`),
      // (a field in the window, outside Email or Code's own sheet; and a Continue)
      fields: [...w.querySelectorAll('input')].filter((i) => !i.closest('.mv-eoc__sheet')).length,
      continues: [...w.querySelectorAll('button')].filter((b) => !b.closest('.mv-eoc__sheet') && /^Continue$/.test(b.textContent.trim())).length,
      frames: w.querySelectorAll('iframe').length,
      sheet: w.querySelector('.mv-eoc__sheet') ? { head: w.querySelector('.mv-eoc__sheet h2')?.textContent, placeholder: w.querySelector('.mv-eoc__sheet input')?.placeholder, has: w.querySelector('.mv-eoc__sheet input')?.value, focused: document.activeElement === w.querySelector('.mv-eoc__sheet input'), said: w.querySelector('.mv-eoc__sheet .account__said')?.textContent ?? null, clear: !!w.querySelector('.mv-eoc__sheet .account__link'), glass: getComputedStyle(w.querySelector('.mv-eoc__sheet')).backdropFilter } : null,
    }
  }, WIN)
/** Email or Code: its sheet let down, what is typed, and Return. */
const give = async (p, typed) => {
  if (!(await p.locator(`${WIN} .mv-eoc__sheet`).count())) await p.locator(`${WIN} .mv-eoc`).click()
  await p.locator(`${WIN} .mv-eoc__sheet input`).fill(typed)
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
}
/** The count on .VIP's icon in the Dock, as drawn and as said. */
const dockBadge = (p) => p.evaluate(() => { const el = document.querySelector('.dock [data-dock-app="myvip"]'); return { shown: el?.querySelector('.dock__badge')?.textContent ?? null, says: el?.getAttribute('aria-label') ?? null } })
/** A piece's page in Own, on Acrylic, and its button pressed. */
const addPiece = async (p, id = 'art-2') => {
  await p.goto(`${BASE}?still&empty&open=artstore&at=${id}`, { waitUntil: 'load' })
  const f = p.frameLocator('.wf[data-app="store"] iframe.storewin__frame')
  await A.slideTo(f, 'Acrylic')
  const before = await cartCount(p)
  await f.locator('.ui-own .ui-btn').first().click()
  await p.waitForFunction((had) => JSON.parse(localStorage.getItem('shrug:cart.v1') ?? '[]').reduce((n, line) => n + line.count, 0) > had, before, { timeout: 10000 })
  await p.waitForTimeout(400)
  return f
}
/** Waits for Email or Code's sheet to have come down whole: it fades in, and anything read of its words on the way
 * (their contrast, by axe) is read through the fade. */
const sheetDown = (p) => p.waitForFunction((sel) => { const el = document.querySelector(sel); return !!el && Number(getComputedStyle(el).opacity) === 1 && el.getAnimations({ subtree: true }).every((a) => a.playState !== 'running') }, `${WIN} .mv-eoc__sheet`, { timeout: 5000 }).catch(() => {})
let axed = 0
const axe = async (p, name, scope = WIN) => {
  await p.addScriptTag({ path: AXE }).catch(() => {})
  const res = await p.evaluate(async (scope) => {
    const r = await window.axe.run(document.querySelector(scope), { resultTypes: ['violations'] })
    return r.violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ').slice(0, 90) + ' :: ' + (n.any[0]?.message || n.none[0]?.message || '').slice(0, 110)) }))
  }, scope)
  axed++
  check(`axe: ${name}`, res.length === 0, JSON.stringify(res))
}
/** The same in the cart's frame. */
const axeCart = async (p, name) => {
  const frame = p.frames().find((f) => f !== p.mainFrame() && /s=cart/.test(f.url()))
  if (!frame) return check(`axe: ${name}`, false, 'no cart frame')
  await frame.addScriptTag({ path: AXE }).catch(() => {})
  const res = await frame.evaluate(async () => {
    const r = await window.axe.run(document.querySelector('main') ?? document.body, { resultTypes: ['violations'] })
    return r.violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ').slice(0, 90) + ' :: ' + (n.any[0]?.message || n.none[0]?.message || '').slice(0, 110)) }))
  })
  axed++
  check(`axe: ${name}`, res.length === 0, JSON.stringify(res))
}

;(async () => {
  const browser = await A.launch()

  // ================= The welcome page: someone not logged in, nothing in the cart
  let t = A.keeping(await A.open(browser, { device: DESK, base: BASE, query: 'still&empty' }))
  let p = t.page
  const asked = []
  p.on('request', (r) => r.method() !== 'GET' && asked.push(`${r.method()} ${r.url()}`))
  await p.waitForSelector('.dock [data-dock-app="myvip"]', { timeout: 30000 })
  await openVip(p)
  let l = await look(p)
  check('with nothing in the cart .VIP is the welcome page, at the stores’ size: “Welcome to .VIP” and “Visit our stores to get started.”', l.face === 'welcome' && l.head === 'Welcome to .VIP' && l.lead === 'Visit our stores to get started.' && (await sizeOf(p)) === '1120x720', JSON.stringify({ l, size: await sizeOf(p) }))
  check('under them the three stores, each by its icon and name: Read, Own and Write, in that order (Dom, 9 Dec: "This should be read/own/write, as before")', l.apps.join() === 'books:Read:icon,store:Own:icon,write:Write:icon', l.apps.join())
  check('no field and no Continue on it (Dom: "No email/continue button here"), nothing in a frame, and nothing of the shelves .VIP had', l.fields === 0 && l.continues === 0 && l.frames === 0 && (await p.locator(`${WIN} :is(.mv-seg, .mv-thing, .mv-as, #mv-panel)`).count()) === 0, JSON.stringify(l))
  check('its bar: its name at the left, and at the right “Email or Code”, with no chevron while nothing is given; no cog for someone not logged in', l.name === '.VIP' && l.eoc === 'Email or Code' && !l.chevron && l.cog === null, JSON.stringify(l))
  const eocGrey = await p.evaluate((W) => { const b = document.querySelector(`${W} .mv-eoc`); const set = getComputedStyle(b); const r = b.getBoundingClientRect(); return { bg: set.backgroundColor, radius: parseFloat(set.borderRadius), tall: Math.round(r.height) } }, WIN)
  check('“Email or Code” is a button that looks like one: grey, rounded, as it was (Dom, 9 Dec: "should match the grey background that we had before so that it’s obviously a button")', /^rgba\(118, 118, 128, 0\.1[0-9]*\)$/.test(eocGrey.bg) && eocGrey.radius >= 6, JSON.stringify(eocGrey))
  await axe(p, 'the welcome page (light desk)')
  for (const [id, name] of [['books', 'Read'], ['store', 'Own'], ['write', 'Write']]) {
    await p.locator(`${WIN} .mv-hello__app[data-app="${id}"]`).click()
    await p.waitForSelector(`.wf[data-app="${id}"][data-open]`, { timeout: 20000 })
    await p.waitForTimeout(500)
    check(`${name}, pressed, opens its own window in front; .VIP stays open behind it`, (await front(p)) === id && (await p.locator(`${WIN}[data-open]`).count()) === 1, await front(p))
    await p.locator(`.wf[data-app="${id}"] button[aria-label^="Close"]`).click({ force: true })
    await p.waitForTimeout(500)
    await openVip(p)
  }

  // ---- Email or Code: as Log In at the menu bar's right
  await p.locator(`${WIN} .mv-eoc`).click()
  await p.waitForSelector(`${WIN} .mv-eoc__sheet`, { timeout: 5000 })
  l = await look(p)
  const login = await p.evaluate(() => getComputedStyle(document.querySelector('.menubar__login') ?? document.body).fontSize)
  check('pressed, “Email or Code” lets down a sheet of the desk’s glass, as Log In’s: its head, one field with the keyboard in it, and Continue', l.sheet?.head === 'Email or Code' && l.sheet.placeholder === 'Email or code' && l.sheet.focused && /blur/.test(l.sheet.glass ?? '') && (await p.locator(`${WIN} .mv-eoc__sheet .account__go`).textContent()) === 'Continue', JSON.stringify({ sheet: l.sheet, login }))
  await sheetDown(p)
  await axe(p, 'Email or Code, let down (light desk)')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  check('Escape puts it away, and the keyboard is on the bar’s words again', (await p.locator(`${WIN} .mv-eoc__sheet`).count()) === 0 && (await p.evaluate(() => document.activeElement?.classList.contains('mv-eoc'))), '')
  await give(p, 'hello there')
  l = await look(p)
  check('what is neither an email nor a code is said so, in the sheet, and nothing is given', /doesn’t look like an email address or a code/.test(l.sheet?.said ?? '') && l.eoc === 'Email or Code', JSON.stringify(l.sheet))
  await give(p, 'NOPE99')
  l = await look(p)
  check('a code that is not Shrug’s is said so, in checkout’s own words', !!l.sheet?.said && l.eoc === 'Email or Code', JSON.stringify(l.sheet))
  await give(p, 'kit@example.com')
  await p.waitForTimeout(800)
  l = await look(p)
  check('an email given on the welcome page opens Own, in front (Dom: "If you do it on the general viewer page, it pops open the \'own\' store")', (await front(p)) === 'store', await front(p))
  await p.locator(`.wf[data-app="store"] button[aria-label^="Close"]`).click({ force: true })
  await p.waitForTimeout(500)
  await openVip(p)
  l = await look(p)
  check('…and .VIP’s bar says the email itself, with a chevron, in the place of “Email or Code” (no “Viewing as”)', l.eoc === 'kit@example.com' && l.chevron && l.eocLabel === 'Email or Code: kit@example.com' && !/Viewing as/.test(await p.locator(WIN).innerText()), JSON.stringify(l))
  await p.locator(`${WIN} .mv-eoc`).click()
  l = await look(p)
  check('pressed, its sheet has the email in the field to change, and Clear', l.sheet?.has === 'kit@example.com' && l.sheet.clear, JSON.stringify(l.sheet))
  await p.locator(`${WIN} .mv-eoc__sheet .account__link`).click()
  await p.waitForTimeout(400)
  l = await look(p)
  check('Clear forgets it: the bar says “Email or Code” again', l.eoc === 'Email or Code' && !l.chevron && (await p.evaluate(() => Object.keys(sessionStorage).filter((k) => /whom|forwhom/i.test(k)).map((k) => sessionStorage.getItem(k)).join()).then((kept) => !/kit@example\.com/.test(kept))), JSON.stringify(l))
  check('nothing was sent anywhere by it', !asked.some((a) => /example\.com/.test(a)), asked.join(' | '))

  // ================= Adding to the cart opens nothing: the count is on .VIP's icon
  await p.locator(`${WIN} button[aria-label^="Close"]`).click({ force: true })
  await p.waitForTimeout(500)
  let f = await addPiece(p)
  let badge = await dockBadge(p)
  const added = await f.locator('.ui-own .ui-btn').first().textContent()
  check('“Own” puts the piece in the cart and opens nothing: Own stays in front and .VIP is not opened (Dom: "instead of opening the app")', (await front(p)) === 'store' && (await p.locator(`${WIN}[data-open]`).count()) === 0, await front(p))
  check('a red count comes up on .VIP’s icon in the Dock, “1”, and its name says it', badge.shown === '1' && /1 in your cart/.test(badge.says ?? ''), JSON.stringify(badge))
  const red = await p.evaluate(() => getComputedStyle(document.querySelector('.dock [data-dock-app="myvip"] .dock__badge')).backgroundColor)
  check('…red, as Messages’ count is', /^rgb\((2[0-5]\d|1[5-9]\d), \d{1,2}, \d{1,2}\)$/.test(red), red)
  check('the button says it is in for a moment (“Added”), quietly, where it was pressed', added?.trim() === 'Added', added)
  await addPiece(p, 'art-1')
  badge = await dockBadge(p)
  check('another thing makes it “2”', badge.shown === '2', JSON.stringify(badge))
  await axe(p, 'the Dock with the count', '.dock')

  // ================= The cart page
  await openVip(p)
  const cart = A.cartOf(p)
  await cart.locator('.cx-item').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(600)
  let co = await cart.locator('.cx').evaluate(A.checkout)
  l = await look(p)
  check('opened from its icon, .VIP is the one cart page, with no sentence of its total over it (Dom, 9 Dec: "Remove \"Your cart total is $390.00.\"")', l.face === 'cart' && l.step === 'bag' && co.step === 'bag' && co.head === null && !/Your cart total/.test(await cart.locator('.cx').innerText()), JSON.stringify({ face: l.face, step: co.step, head: co.head }))
  check('each thing with its picture (120 wide where the window has room: Dom, 9 Dec, "Increase the size of the product image somewhere between what we had before and this"; it was 200, then 72), its name, which one, how many and its price', co.lines.length === 2 && co.lines.every((x) => x.picture && x.pictureWide === 120 && x.name && x.price) && co.lines.some((x) => x.which === 'Acrylic'), JSON.stringify(co.lines))
  // (Dom, 9 Dec, of the cart: "remove the background grey from the product image, make the layout work (centre align
  // or similar), check out should be a blue button on light mode. Pay with Apple should be black, and may need an
  // outline on dark mode")
  const set = async () => cart.locator('.cx').evaluate((cx) => {
    const box = (el) => { const r = el.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) } }
    const list = box(cx.querySelector('.cx-bag')); const go = { ...box(cx.querySelector('.cx-bag__go')), left: box(cx.querySelector('.cx-bag__go').firstElementChild).left, right: box(cx.querySelector('.cx-bag__go').lastElementChild).right }; const sums = box(cx.querySelector('.cx-bag__sums'))
    const name = box(cx.querySelector('.cx-item__name')); const price = box(cx.querySelector('.cx-item__end'))
    const sumRow = cx.querySelector('.cx-bag__sums > div') || cx.querySelector('.cx-bag__sums')
    const apple = cx.querySelector('.cx-bag__go .pay-apple'); const out = cx.querySelector('.cx-checkout')
    const last = [...cx.children].filter((el) => !el.classList.contains('sr')).pop()
    return {
      grounds: [...cx.querySelectorAll('.cx-item__pic')].map((el) => getComputedStyle(el).backgroundColor),
      room: [cx.clientWidth, cx.clientHeight], scrolls: cx.scrollHeight > cx.clientHeight + 1,
      list, go, sums, name, price, sumRow: box(sumRow),
      above: list.top - cx.getBoundingClientRect().top, below: cx.getBoundingClientRect().bottom - box(last).bottom,
      mid: Math.round((list.left + list.right) / 2 - (cx.getBoundingClientRect().left + cx.clientWidth / 2)),
      out: { ground: getComputedStyle(out).backgroundColor, ink: getComputedStyle(out).color },
      apple: { ground: getComputedStyle(apple).backgroundColor, on: apple.dataset.on, rim: getComputedStyle(apple).outlineStyle === 'none' ? 'none' : `${getComputedStyle(apple).outlineWidth} ${getComputedStyle(apple).outlineColor}` },
    }
  })
  const lit = await set()
  check('…no grey square behind a picture ("remove the background grey from the product image")', lit.grounds.length === 2 && lit.grounds.every((g) => g === 'rgba(0, 0, 0, 0)'), lit.grounds.join(' | '))
  check('…the cart is one column in the middle of the window, as much room over it as under it, nothing to scroll ("make the layout work (centre align or similar)")', Math.abs(lit.mid) <= 1 && !lit.scrolls && Math.abs(lit.above - lit.below) <= 6 && lit.list.right - lit.list.left <= 640, JSON.stringify({ mid: lit.mid, above: lit.above, below: lit.below, room: lit.room, list: lit.list }))
  check('…the sums and the two buttons stand under the names, from the names’ left edge to the prices’ right', Math.abs(lit.go.left - lit.name.left) <= 1 && Math.abs(lit.go.right - lit.price.right) <= 1 && Math.abs(lit.sums.right - lit.price.right) <= 1 && Math.abs(lit.sumRow.left - lit.name.left) <= 1, JSON.stringify({ go: lit.go, sums: lit.sums, sumRow: lit.sumRow, name: lit.name, price: lit.price }))
  check('…Check Out is blue with white letters on the light desk ("check out should be a blue button on light mode"), and Apple Pay black with no outline there', lit.out.ground === 'rgb(0, 113, 227)' && lit.out.ink === 'rgb(255, 255, 255)' && lit.apple.ground === 'rgb(0, 0, 0)' && lit.apple.on === 'light' && lit.apple.rim === 'none', JSON.stringify({ out: lit.out, apple: lit.apple }))
  const whole = await cart.locator('.cx-item__pic img').evaluateAll((all) => all.map((img) => { const box = img.parentElement.getBoundingClientRect(); const r = img.getBoundingClientRect(); return { fit: getComputedStyle(img).objectFit, inside: r.left >= box.left - 0.5 && r.right <= box.right + 0.5 && r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5 } }))
  check('…each picture whole, inside its square, never cropped to fill it ("The full image should show rather than a crop")', whole.length === 2 && whole.every((x) => x.fit === 'contain' && x.inside), JSON.stringify(whole))
  check('at its foot Apple’s own “Check Out with Apple Pay” and “Check Out”, side by side', co.goes.join() === 'Apple Pay check-out,Check Out' && (await cart.locator('.cx-bag__go .pay-apple').getAttribute('aria-label')) === 'Check Out with Apple Pay', co.goes.join())
  // (in Chromium, which has no Apple Pay, Apple's script hides its own element and its mark is an image only Safari
  // has: the button was an empty capsule, or nothing. It is drawn by the store there, Apple's logo and "Pay")
  const applePay = await cart.locator('.cx-bag__go .pay-apple').evaluate((el) => { const r = el.getBoundingClientRect(); const logo = el.querySelector('.pay-apple__logo')?.getBoundingClientRect(); return { is: el.dataset.is, says: el.querySelector('.pay-apple__drawn') ? [getComputedStyle(el.querySelector('.pay-apple__drawn'), '::before').content, getComputedStyle(el.querySelector('.pay-apple__drawn'), '::after').content].join(' ') : '', named: el.getAttribute('aria-label'), logo: logo ? Math.round(logo.height) : 0, shown: r.width > 100 && r.height === 44 && getComputedStyle(el).visibility === 'visible', ground: getComputedStyle(el).backgroundColor } })
  check('…the Apple Pay button is there and says so in a browser that has no Apple Pay: Apple’s logo and “Pay” after “Check out with”, black on the light page (Dom, 9 Dec: "The check out with apple button is missing currently")', applePay.is === 'drawn' && applePay.says === '"Check out with" "Pay"' && applePay.named === 'Check Out with Apple Pay' && applePay.logo >= 14 && applePay.shown && applePay.ground === 'rgb(0, 0, 0)', JSON.stringify(applePay))
  const sideBySide = await cart.locator('.cx-bag__go').evaluate((el) => { const [a, b] = [...el.children].map((c) => c.getBoundingClientRect()); return Math.abs(a.top - b.top) < 2 && Math.abs(a.width - b.width) < 4 && Math.abs(a.height - b.height) < 4 })
  check('…the same size, at the same height', sideBySide, '')
  check('no form on it, and no way to pay by card there', (await cart.locator('.cx-pay').count()) === 0 && (await cart.locator('.cx-go').count()) === 0, '')
  await axe(p, 'the cart page (light desk)')
  await axeCart(p, 'the cart page, inside (light desk)')

  // ---- Email or Code on the cart page: the prices change where they are
  const total = (c) => c.sums['Total'] ?? c.sums['Total due'] ?? null
  const before = total(co)
  await give(p, 'VIP10')
  await p.waitForTimeout(800)
  co = await cart.locator('.cx').evaluate(A.checkout)
  l = await look(p)
  check('a code given on the cart page changes its prices at once: each line struck through at its price and at 10% off beside it, a Code line in the sums, and a smaller total', co.lines.every((x) => x.was && x.price !== x.was) && Object.keys(co.sums).some((k) => /Code VIP10/.test(k)) && total(co) !== before && l.face === 'cart' && (await front(p)) === 'myvip', JSON.stringify({ sums: co.sums, lines: co.lines, before }))
  check('…and the bar says the code, with its chevron', l.eoc === 'VIP10' && l.chevron, JSON.stringify(l))
  await p.locator(`${WIN} .mv-eoc`).click()
  await p.locator(`${WIN} .mv-eoc__sheet .account__link`).click()
  await p.waitForTimeout(800)
  co = await cart.locator('.cx').evaluate(A.checkout)
  check('cleared, the prices are as they were', total(co) === before && co.lines.every((x) => !x.was), JSON.stringify(co.sums))
  await give(p, 'friend@example.com')
  await p.waitForTimeout(800)
  co = await cart.locator('.cx').evaluate(A.checkout)
  l = await look(p)
  check('an email given on the cart page reprices it as well (here one the store keeps as a referral, 10% off), and the bar says the email; Own is not opened', total(co) !== before && co.lines.every((x) => x.was) && l.eoc === 'friend@example.com' && (await front(p)) === 'myvip', JSON.stringify({ sums: co.sums, eoc: l.eoc }))
  const coded = total(co)

  // ---- Check Out: the form, as a step of its own, with the way back
  await cart.locator('.cx-checkout').click()
  await cart.locator('.cx-pay').waitFor({ timeout: 10000 })
  await p.waitForTimeout(400)
  co = await cart.locator('.cx').evaluate(A.checkout)
  l = await look(p)
  check('Check Out is the form that was the cart’s right side, a step of its own: Apple Pay first, then the fields, and its one button to pay', co.step === 'checkout' && co.fields.some((x) => x.name === 'email') && co.apple?.first && /^Pay \$/.test(co.button?.says ?? '') && co.lines.length === 0, JSON.stringify({ step: co.step, button: co.button, apple: co.apple }))
  check('…with “‹ Cart” at the bar’s left for the way back, and Email or Code still at its right', l.step === 'checkout' && /Cart/.test(l.back ?? '') && l.eoc === 'friend@example.com', JSON.stringify(l))
  check('…and what it asks to pay is the repriced total', co.button?.says === `Pay ${coded}`, JSON.stringify({ button: co.button?.says, coded }))
  await axe(p, 'Check Out’s step (light desk)')
  await p.locator(`${WIN} .storebar .storeback`).click()
  await cart.locator('.cx--bag').waitFor({ timeout: 10000 })
  l = await look(p)
  check('“‹ Cart” leads back to the cart page as it was', l.step === 'bag' && (await cart.locator('.cx-item').count()) === 2 && l.name === '.VIP', JSON.stringify(l))
  await cart.locator('.cx-checkout').click()
  const receipt = await A.card(cart)
  check('paid by card there, the receipt says it is theirs', /It’s yours/.test(receipt), receipt)
  await p.waitForTimeout(600)
  badge = await dockBadge(p)
  check('paid, the count on .VIP’s icon has gone, and .VIP shows the receipt where the cart was', badge.shown === null && !/in your cart/.test(badge.says ?? '') && (await look(p)).face === 'cart', JSON.stringify(badge))
  await p.locator(`${WIN} button[aria-label^="Close"]`).click({ force: true })
  await p.waitForTimeout(600)
  await openVip(p)
  check('closed and opened again, with the cart empty, it is the welcome page', (await look(p)).face === 'welcome', (await look(p)).face)

  // ---- Apple Pay pays on the cart page itself
  await p.locator(`${WIN} button[aria-label^="Close"]`).click({ force: true })
  await addPiece(p, 'art-3')
  await A.openCart(p)
  await cart.locator('.cx-bag__go .pay-apple').click()
  await cart.locator('.cx-done').waitFor({ timeout: 20000 })
  co = await cart.locator('.cx').evaluate(A.checkout)
  check('“Check Out with Apple Pay” pays on the cart page itself (Dom: "Apple Pay just verifies and checks out on this page"): no form is shown, and the receipt is where the cart was', co.receipt && /It’s yours/.test(co.receipt.head ?? '') && (await cart.locator('.cx-pay').count()) === 0 && (await look(p)).step !== 'checkout', JSON.stringify(co.receipt))
  check('…and the count has gone', (await dockBadge(p)).shown === null, '')

  // ---- Emptied: the count goes, and the cart page is the welcome page again
  await p.locator(`${WIN} button[aria-label^="Close"]`).click({ force: true })
  await addPiece(p, 'art-2')
  await A.openCart(p)
  await cart.locator('.cx-remove').first().click()
  await p.waitForTimeout(900)
  check('a cart emptied by Remove is the welcome page again, and the count has gone', (await look(p)).face === 'welcome' && (await dockBadge(p)).shown === null, JSON.stringify(await dockBadge(p)))
  check('nothing went wrong on the way', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= The count on its icon in Apps, where Settings puts .VIP there (out of Apps it is the Dock's, above)
  for (const [where, sel] of [['apps', '.appsp__app[data-apps="myvip"] .appsp__badge']]) {
    t = A.keeping(await A.open(browser, { device: DESK, base: BASE, goto: false }))
    p = t.page
    await t.ctx.addInitScript((where) => { if (!localStorage.getItem('shrug:settings.v1')) localStorage.setItem('shrug:settings.v1', JSON.stringify({ place: { myvip: where }, sees: {} })) }, where)
    await p.goto(`${BASE}?still&empty`, { waitUntil: 'load' })
    await p.waitForSelector('.dock', { timeout: 30000 })
    await addPiece(p)
    if (where === 'apps') await A.apps(p)
    const shown = await p.locator(sel).textContent().catch(() => null)
    check(`with .VIP ${where === 'desk' ? 'out on the desk' : 'in Apps'}, its icon there has the count too`, shown === '1', String(shown))
    await p.evaluate(() => localStorage.setItem('shrug:cart.v1', '[]'))
    await p.goto(`${BASE}?still`, { waitUntil: 'load' })
    await p.waitForSelector('.dock', { timeout: 30000 })
    if (where === 'apps') await A.apps(p)
    check(`…and with the cart empty, none`, (await p.locator(sel).count()) === 0, '')
    await t.ctx.close()
  }

  // ================= The cart at .VIP's first size on a smaller screen: three things and both buttons in sight; more,
  // and the page scrolls under the wheel and under a trackpad's many small steps, to its foot (Dom, 9 Dec: "The items
  // and the button should fit on one page… the scroll is broken")
  const THREE = [{ product: 'art-2', count: 1 }, { product: 'in-plain-sight', count: 1 }, { product: 'chair-matte-black', count: 1 }]
  const SIX = [...THREE, { product: 'art-2-framed', count: 1 }, { product: 'chair-scuderia-red', count: 1 }, { product: 'chair-solar-orange', count: 1 }]
  for (const [lines, size] of [[THREE, { w: 1120, h: 720 }], [SIX, { w: 1120, h: 720 }], [SIX, { w: 900, h: 560 }]]) {
    t = A.keeping(await A.open(browser, { device: size, base: BASE, goto: false }))
    p = t.page
    await p.addInitScript((cart) => { if (!sessionStorage.getItem('seeded')) (localStorage.setItem('shrug:cart.v1', cart), sessionStorage.setItem('seeded', '1')) }, JSON.stringify(lines))
    await p.goto(`${BASE}?still&empty`, { waitUntil: 'load' })
    await p.waitForSelector('.dock', { timeout: 30000 })
    await A.openCart(p)
    await p.waitForTimeout(900)
    const inside = p.frames().find((fr) => /s=cart/.test(fr.url()))
    const sight = await inside.evaluate(() => { const go = document.querySelector('.cx-bag__go').getBoundingClientRect(); const c = document.querySelector('.cx'); return { lines: document.querySelectorAll('.cx-item').length, goBottom: Math.round(go.bottom), room: innerHeight, scrolls: c.scrollHeight > c.clientHeight } })
    if (lines.length === 3) {
      check(`three things in the cart at ${size.w} by ${size.h}: they and both buttons are in sight in .VIP’s window as it opens, with nothing to scroll to reach them`, sight.lines === 3 && sight.goBottom <= sight.room, JSON.stringify(sight))
    } else {
      const box = await p.locator(`${WIN} .mv-cart`).boundingBox()
      await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await p.mouse.wheel(0, 240)
      await p.waitForTimeout(400)
      const wheel = await inside.evaluate(() => document.querySelector('.cx').scrollTop)
      for (let i = 0; i < 60; i++) await p.mouse.wheel(0, 8)
      await p.waitForTimeout(400)
      const pad = await inside.evaluate(() => document.querySelector('.cx').scrollTop)
      for (let i = 0; i < 12; i++) await p.mouse.wheel(0, 240)
      await p.waitForTimeout(500)
      const end = await inside.evaluate(() => { const c = document.querySelector('.cx'); const go = document.querySelector('.cx-bag__go').getBoundingClientRect(); return { top: Math.round(c.scrollTop), most: c.scrollHeight - c.clientHeight, goInSight: go.bottom <= innerHeight && go.top >= 0 } })
      check(`six things at ${size.w} by ${size.h}: the cart scrolls under the wheel, and under a trackpad’s small steps, down to its foot, where both buttons are in sight`, sight.scrolls && wheel >= 200 && pad > wheel && end.top >= end.most - 1 && end.goInSight, JSON.stringify({ sight, wheel, pad, end }))
    }
    check(`nothing went wrong on the way (the cart at ${size.w} by ${size.h})`, A.wrong(t).length === 0, A.wrong(t).join(' | '))
    await t.ctx.close()
  }

  // ================= A member: no cog; My Profile, from the menu under their name
  t = A.keeping(await A.open(browser, { device: DESK, base: BASE, query: 'still&empty' }))
  p = t.page
  await p.waitForSelector('.menubar__login', { timeout: 30000 })
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('robin@example.com')
  await p.locator('.account input[type=email]').press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  await p.keyboard.type('415 555 0162')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  await p.keyboard.type('Robin Vale')
  await p.locator('.account__go').click()
  await p.waitForTimeout(1500)
  await openVip(p)
  l = await look(p)
  check('logged in, .VIP is the welcome page too, with Email or Code at the bar’s right, and no cog (Dom, 9 Dec: "Remove the cog from My VIP")', l.face === 'welcome' && l.eoc === 'Email or Code' && l.cog === null && (await p.locator(`${WIN} .mv-end > *`).count()) === 1, JSON.stringify(l))
  await p.locator('.menubar__login').click()
  await p.waitForSelector('.account__menu', { timeout: 10000 })
  const rows = await p.locator('.account__menu .account__row').allInnerTexts()
  check('the menu under their name has “My Profile” directly below “Edit Name and Picture…” ("put it into the dropdown below dom -> below ‘edit name and picture’, call it ‘My Profile’")', rows.indexOf('My Profile') === rows.indexOf('Edit Name and Picture…') + 1 && rows.indexOf('My Profile') > 0, rows.join(' | '))
  const mine = await A.profile(p)
  const pw = await p.evaluate((W) => { const w = document.querySelector(W); const r = w.getBoundingClientRect(); const about = document.querySelector('.wf[data-app="about"]'); return { size: `${Math.round(r.width)}x${Math.round(r.height)}`, front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, frames: w.querySelectorAll('iframe').length, face: !!w.querySelector('.profile__face .face'), cards: w.querySelectorAll('.about__facts').length, centred: getComputedStyle(w.querySelector('.about__body')).textAlign, resizable: !!w.querySelector('[data-edge], .wf__edge') } }, A.PROFILE)
  check('pressed, it is My Profile, a small window in front as About Shrug is, centred, with nothing in a frame: their picture, their name, what kind of member, then About’s sunken cards: Email and Member since, Orders, and Shipping Address (Dom: "design it as a simple modal like how we designed ‘about shrug’")', pw.front === 'profile' && /^3(5[6-9]|6[0-2])x4(7[4-9]|8[0-2])$/.test(pw.size) && pw.frames === 0 && pw.face && pw.cards === 3 && pw.centred === 'center' && /^Robin Vale \| Member \| Email \| robin@example\.com \| Member since \| \d{4} \| Orders \| None yet \| Shipping Address \| None yet \| Add$/.test(mine), JSON.stringify({ pw, mine }))
  await axe(p, 'My Profile (light desk)', A.PROFILE)
  // (the editor is taller than what it takes the place of, at the foot of a window of one size: its buttons were 25px
  // past the window's edge, with nothing to say so; what was typed was centred, and its lines, and the hint's, ran
  // together on one, where the address once saved is three lines from the left)
  for (const [w, h] of [[1440, 900], [1280, 720]]) {
    await p.setViewportSize({ width: w, height: h })
    await p.waitForTimeout(500)
    await p.locator(`${A.PROFILE} .profile__to`).click()
    await p.waitForTimeout(400)
    const edit = await p.evaluate((W) => {
      const body = document.querySelector(`${W} .profile__body`).getBoundingClientRect()
      const card = document.querySelector(`${W} .profile__ship`).getBoundingClientRect()
      const buttons = [...document.querySelectorAll(`${W} .profile__acts button`)].map((b) => { const r = b.getBoundingClientRect(); return { says: b.textContent.trim(), under: Math.round(r.bottom - Math.min(body.bottom, innerHeight)), hit: b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) } })
      const field = getComputedStyle(document.querySelector(`${W} textarea`))
      return { cardUnder: Math.round(card.bottom - body.bottom), cardOver: Math.round(body.top - card.top), buttons, align: field.textAlign, breaks: field.whiteSpace, hint: document.querySelector(`${W} textarea`).placeholder }
    }, A.PROFILE)
    check(`Add opens the address’s editor whole at ${w} by ${h}, Cancel and Save in sight with nothing scrolled by hand; what is typed, and the hint, are lines one under another from the left, as the saved address is`, edit.cardUnder <= 0 && edit.cardOver <= 0 && edit.buttons.map((b) => b.says).join() === 'Cancel,Save' && edit.buttons.every((b) => b.under <= 0 && b.hit) && /^(left|start)$/.test(edit.align) && edit.breaks === 'pre-wrap' && edit.hint.split('\n').length === 3, JSON.stringify(edit))
    await p.locator(`${A.PROFILE} .profile__acts .about__link[data-quiet]`).click()
  }
  await p.setViewportSize({ width: DESK.w, height: DESK.h })
  await p.waitForTimeout(400)
  // (its address changed in its place, as the page behind the cog changed it)
  await p.locator(`${A.PROFILE} .profile__to`).click()
  await p.locator(`${A.PROFILE} textarea`).fill('Robin Vale\n1 Example St\nSan Francisco, CA 94110')
  await p.locator(`${A.PROFILE} .profile__acts .about__link:not([data-quiet])`).click()
  await p.waitForFunction((W) => /1 Example St/.test(document.querySelector(W)?.innerText ?? '') && !document.querySelector(`${W} textarea`), A.PROFILE, { timeout: 10000 }).catch(() => {})
  const shipTo = await p.locator(`${A.PROFILE} .profile__ship`).innerText()
  check('its shipping address is changed in its place: Add, typed, Save, and it says it, with Change', /Robin Vale\s+1 Example St\s+San Francisco, CA 94110\s+Change/.test(shipTo), shipTo)
  await p.locator(`${A.PROFILE} button[aria-label^="Close"]`).click({ force: true })
  await p.waitForTimeout(400)
  // ---- A chair in a member's cart, and a code. What is struck through is the chair's MSRP, whatever a code takes off:
  // it was struck at $1,170 with VIP10, its MSRP less the code's tenth, which the chair never cost anybody
  const chairs = async (count) => {
    await p.evaluate((count) => localStorage.setItem('shrug:cart.v1', JSON.stringify(count ? [{ product: 'chair-scuderia-red', count }] : [])), count)
    await p.goto(`${BASE}?still&empty`, { waitUntil: 'load' })
    await p.waitForSelector('.dock', { timeout: 30000 })
    if (!count) return
    await A.openCart(p)
    await A.cartOf(p).locator('.cx-item').first().waitFor({ timeout: 20000 })
    await p.waitForTimeout(800)
  }
  const chair = async () => { const c = await A.cartOf(p).locator('.cx').evaluate(A.checkout); return `${/\$[\d,.]+/.exec(c.lines[0].was ?? '')?.[0] ?? null} ${c.lines[0].price}, of ${c.sums.Subtotal}` }
  await chairs(1)
  const plainChair = await chair()
  await give(p, 'VIP10')
  await p.waitForTimeout(800)
  const codedChair = await chair()
  await chairs(2)
  if ((await look(p)).eoc !== 'VIP10') await give(p, 'VIP10')
  await p.waitForTimeout(800)
  const twoChairs = await chair()
  check('a member’s chair in the cart is $1,100, its MSRP, $1,300, struck through; with a code it is $990, and what is struck through is still the MSRP; two are twice both', plainChair === '$1,300.00 $1,100.00, of $1,100.00' && codedChair === '$1,300.00 $990.00, of $1,100.00' && twoChairs === '$2,600.00 $1,980.00, of $2,200.00', JSON.stringify({ plainChair, codedChair, twoChairs }))
  await chairs(0)
  // (the addresses that led behind the cog lead to My Profile)
  await p.goto(`${BASE}?still&empty&open=vip&at=settings`, { waitUntil: 'load' })
  await p.waitForSelector(`${A.PROFILE}[data-open]`, { timeout: 30000 }).catch(() => {})
  await p.waitForTimeout(1200)
  const linked = await p.evaluate((W) => ({ front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, vip: document.querySelector(`${W} .myvip`)?.dataset.face ?? null }), WIN)
  check('an address that asked for what was behind the cog (?open=vip&at=settings) opens My Profile, in front of .VIP’s front', linked.front === 'profile' && linked.vip === 'welcome', JSON.stringify(linked))
  await p.locator('.menubar__login').click()
  await p.locator('.account__row', { hasText: 'Log Out' }).click()
  await p.waitForTimeout(1200)
  check('logged out, My Profile goes with them', (await p.locator(`${A.PROFILE}[data-open]`).count()) === 0, '')
  await p.evaluate(() => { for (const s of [sessionStorage, localStorage]) for (const k of Object.keys(s)) if (/promo|forwhom|code/i.test(k)) s.removeItem(k) })
  await chairs(1)
  const visitors = await chair()
  await give(p, 'VIP10')
  await p.waitForTimeout(800)
  const visitorsCoded = await chair()
  check('a visitor’s chair is its MSRP, $1,300, with nothing struck through; with a code it is $1,170, the $1,300 struck through beside it', visitors === 'null $1,300.00, of $1,300.00' && visitorsCoded === '$1,300.00 $1,170.00, of $1,300.00', JSON.stringify({ visitors, visitorsCoded }))
  check('nothing went wrong on the way (a member)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= The dark desk
  t = A.keeping(await A.open(browser, { device: DESK, base: BASE, goto: false, colorScheme: 'dark' }))
  p = t.page
  await p.addInitScript(() => localStorage.setItem('shrug:appearance.v1', 'dark'))
  await p.goto(`${BASE}?still&empty`, { waitUntil: 'load' })
  await p.waitForSelector('.dock', { timeout: 30000 })
  await openVip(p)
  const eocDark = await p.evaluate((W) => getComputedStyle(document.querySelector(`${W} .mv-eoc`)).backgroundColor, WIN)
  check('on the dark desk too “Email or Code” is grey', /^rgba\(118, 118, 128, 0\.2[0-9]*\)$/.test(eocDark), eocDark)
  await axe(p, 'the welcome page (dark desk)')
  await p.locator(`${WIN} .mv-eoc`).click()
  await sheetDown(p)
  await axe(p, 'Email or Code, let down (dark desk)')
  await p.keyboard.press('Escape')
  await p.locator(`${WIN} button[aria-label^="Close"]`).click({ force: true })
  await addPiece(p)
  await A.openCart(p)
  await p.waitForTimeout(600)
  const dark = await A.cartOf(p).locator('html').evaluate((h) => ({ look: h.dataset.look ?? null, ground: getComputedStyle(document.body).backgroundColor }))
  check('on the dark desk the cart page is dressed dark, as the window is', dark.look !== 'light' && /^rgb\((\d|[1-3]\d), /.test(dark.ground), JSON.stringify(dark))
  const dim = await A.cartOf(p).locator('.cx').evaluate((cx) => { const apple = cx.querySelector('.cx-bag__go .pay-apple'); const out = cx.querySelector('.cx-checkout'); const set = getComputedStyle(apple); return { grounds: [...cx.querySelectorAll('.cx-item__pic')].map((el) => getComputedStyle(el).backgroundColor), out: getComputedStyle(out).backgroundColor, apple: { ground: set.backgroundColor, on: apple.dataset.on, rim: set.outlineStyle === 'none' ? 'none' : `${set.outlineWidth} ${set.outlineStyle} ${set.outlineColor}`, inset: set.outlineOffset } } })
  check('…there Apple Pay is black still, with a pale hairline round it so it is not lost on the dark page (Dom, 9 Dec: "Pay with Apple should be black, and may need an outline on dark mode"), Check Out blue, and no grey square behind the picture', dim.apple.ground === 'rgb(0, 0, 0)' && dim.apple.on === 'dark' && /^1px solid rgba\(255, 255, 255, 0\.4\d*\)$/.test(dim.apple.rim) && dim.apple.inset === '-1px' && dim.out === 'rgb(0, 113, 227)' && dim.grounds.length > 0 && dim.grounds.every((g) => g === 'rgba(0, 0, 0, 0)'), JSON.stringify(dim))
  await axeCart(p, 'the cart page, inside (dark desk)')
  check('nothing went wrong on the way (the dark desk)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= The phone
  t = A.keeping(await A.open(browser, { device: 'iphone', base: BASE, query: 'still&empty' }))
  p = t.page
  const top = (app) => `.sb-slot[data-app="${app}"][data-front]`
  await A.unlock(p)
  await A.at(p, 'myvip', [])
  const ph = () => p.evaluate((sel) => { /* (the screen on top, not the one under it) */ const el = document.querySelector(`${sel} .ios-page[data-pos="top"]`) ?? document.querySelector(sel); return { head: el?.querySelector('.vx-hello .lt-head')?.textContent ?? null, lead: el?.querySelector('.vx-hello .lt-lead')?.textContent ?? null, apps: [...(el?.querySelectorAll('.vx-hello__app') ?? [])].map((b) => b.dataset.app), fields: [...(el?.querySelectorAll('input') ?? [])].filter((i) => !i.closest('.vx-eoc__card')).length, eoc: el?.querySelector('.vx-eoc')?.textContent.trim() ?? null, items: el?.querySelectorAll('.cx-item').length ?? 0, goes: [...(el?.querySelectorAll('.cx-bag__go > *') ?? [])].map((x) => x.getAttribute('aria-label') ?? x.textContent.trim()), form: !!el?.querySelector('.cx-pay'), title: el?.querySelector('.ios-large')?.textContent ?? null } }, top('myvip'))
  let s = await ph()
  check('on the phone, with nothing in the cart, .VIP is the welcome page: the words, the three stores, and no field', s.head === 'Welcome to .VIP' && s.lead === 'Visit our stores to get started.' && s.apps.join() === 'books,store,write' && s.fields === 0 && s.eoc === 'Email or Code', JSON.stringify(s))
  await p.locator(`${top('myvip')} .vx-eoc`).tap()
  await p.waitForTimeout(500)
  check('its bar’s “Email or Code”, pressed, lets down a card with one field and Continue', (await p.locator(`${top('myvip')} .vx-eoc__card input`).count()) === 1 && (await p.locator(`${top('myvip')} .vx-eoc__card .lt-go`).textContent()) === 'Continue', '')
  await p.locator(`${top('myvip')} .vx-eoc__veil`).tap({ force: true })
  await p.waitForTimeout(300)
  await p.locator(`${top('myvip')} .vx-hello__app[data-app="store"]`).tap()
  await p.waitForTimeout(1300)
  check('Own, pressed there, opens Own', (await A.state(p)).place?.app === 'store', JSON.stringify((await A.state(p)).place))
  await A.at(p, 'store', ['p:art-2'])
  await p.waitForTimeout(600)
  // (the phone's piece: its way, Acrylic, then Buy, and the tray: phone-native.cjs)
  await p.locator(`${top('store')} .pd-ways button`, { hasText: 'Acrylic' }).tap()
  await p.waitForTimeout(500)
  await p.locator(`${top('store')} .pd-buy__go`).tap()
  await p.waitForTimeout(1100)
  const byCard = p.locator('.ios-tray .pay-by-card')
  const cardSays = (await byCard.textContent().catch(() => null))?.trim()
  await byCard.tap()
  await p.waitForTimeout(300)
  const saysNow = (await byCard.textContent().catch(() => ''))?.trim()
  await p.waitForTimeout(1500)
  let st = await A.state(p)
  check('the tray’s second button is “Add to Cart”; pressed, it says “Added”, the thing is in the cart, and the tray goes, leaving them on the piece: .VIP is not opened', cardSays === 'Add to Cart' && saysNow === 'Added' && (await cartCount(p)) === 1 && st.place?.app === 'store' && st.place?.sheet === null, JSON.stringify({ cardSays, saysNow, place: st.place }))
  await A.at(p, null, [])
  await p.waitForTimeout(600)
  const home = await p.evaluate(() => { const icon = [...document.querySelectorAll('.sb-icon')].find((b) => /^\.VIP/.test(b.getAttribute('aria-label') ?? '')); return { badge: icon?.querySelector('.sb-badge')?.textContent ?? null, says: icon?.getAttribute('aria-label') ?? null } })
  check('on the Home Screen .VIP’s icon has the count, “1”, and its name says it', home.badge === '1' && /1 in your cart/.test(home.says ?? ''), JSON.stringify(home))
  await A.at(p, 'myvip', [])
  await p.waitForTimeout(900)
  s = await ph()
  check('.VIP is then the cart page: the piece, and at its foot Check Out with Apple Pay and Check Out', s.items === 1 && s.goes.join() === 'Check Out with Apple Pay,Check Out' && !s.form, JSON.stringify(s))
  await p.locator(`${top('myvip')} .cx-checkout`).tap()
  await p.waitForTimeout(1300)
  st = await A.state(p)
  s = await ph()
  check('Check Out is the form, a screen of its own over the cart, named Checkout, with “Cart” for its way back', st.place?.stack?.join() === 'cart' && s.form && s.title === 'Checkout' && (await p.locator(`${top('myvip')} .ios-bar button[aria-label="Cart"]`).count()) === 1, JSON.stringify({ stack: st.place?.stack, s }))
  // (the same form: a field left wrong is said to be, there too)
  const mail = p.locator(`${top('myvip')} .cx-pay input[name="email"]`)
  await mail.fill('nope')
  await mail.blur()
  await p.waitForTimeout(300)
  const nope = { marked: await mail.getAttribute('aria-invalid'), said: (await p.locator(`${top('myvip')} .cx-pay .cx-said`).textContent({ timeout: 2000 }).catch(() => null))?.trim() ?? null }
  await mail.fill('nope@example.com')
  await p.waitForTimeout(200)
  check('an email that cannot be one, left there, is marked, and the form says so in the Log In sheet’s words; put right, neither', nope.marked === 'true' && nope.said === 'That doesn’t look like an email address.' && (await mail.getAttribute('aria-invalid')) === null && (await p.locator(`${top('myvip')} .cx-pay .cx-said`).count()) === 0, JSON.stringify(nope))
  await p.locator(`${top('myvip')} .ios-bar button[aria-label="Cart"]`).tap()
  await p.waitForTimeout(1300)
  s = await ph()
  check('…which leads back to the cart page', (await A.state(p)).place?.stack?.length === 0 && s.items === 1, JSON.stringify(s))
  await p.locator(`${top('myvip')} .cx-remove`).first().tap()
  await p.waitForTimeout(900)
  s = await ph()
  await A.at(p, null, [])
  await p.waitForTimeout(500)
  check('emptied, .VIP is the welcome page again and the Home Screen’s count has gone', s.head === 'Welcome to .VIP' && (await p.locator('.sb-icon[aria-label^=".VIP"] .sb-badge').count()) === 0, JSON.stringify(s))
  check('nothing went wrong on the way (the phone)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ---- .VIP's bar with an address in it, its card with replies landing, and how many of a thing (the phones' two sizes)
  for (const device of ['iphone', 'se3']) {
    t = A.keeping(await A.open(browser, { device, base: BASE, query: 'still&empty' }))
    p = t.page
    await A.unlock(p)
    await A.at(p, 'myvip', [])
    const mine = `${top('myvip')} .ios-page[data-pos="top"]`
    // Email or Code open: a reply lands every few seconds, and the first to land anywhere but in Messages drops a banner.
    // None does over the card (README: "No notification drops over a tray or a sheet"): a press on the field through one
    // opened Messages. Once the card is closed one may
    if (device === 'iphone') {
      // (one that is up already as the card is let down goes, as it does for a sheet)
      const early = await p.waitForSelector('.sb-banner', { timeout: 30000 }).then(() => true).catch(() => false)
      await p.locator(`${mine} .vx-eoc`).evaluate((el) => el.click())
      await p.waitForTimeout(900)
      check('a banner that is up as Email or Code is let down goes, as it does for a tray', early && (await p.locator('.sb-banner').count()) === 0 && (await p.locator(`${mine} .vx-eoc__card input`).count()) === 1, JSON.stringify({ early }))
      await p.evaluate(() => { window.__dropped = 0; new MutationObserver(() => { if (document.querySelector('.sb-banner')) window.__dropped++ }).observe(document.querySelector('.ph'), { childList: true, subtree: true }) })
      const field = p.locator(`${mine} .vx-eoc__card input`)
      const landed = () => p.evaluate(() => Number(document.querySelector('.sb-dock .sb-icon[aria-label^="Messages"] .sb-badge')?.textContent ?? 0))
      const from = await landed()
      await p.waitForTimeout(24000)
      const to = await landed()
      await field.tap()
      await p.waitForTimeout(500)
      const over = await p.evaluate(() => window.__dropped)
      check('while Email or Code is open no notification drops over its field, though replies land (longer than the least time between two), and a press on the field is the field’s', over === 0 && to > from && (await field.evaluate((el) => el === document.activeElement)) && (await A.state(p)).place?.app === 'myvip', JSON.stringify({ over, from, to }))
      await p.locator(`${mine} .vx-eoc__veil`).tap({ position: { x: 20, y: 600 } })
      const later = await p.waitForSelector('.sb-banner', { timeout: 30000 }).then(() => true).catch(() => false)
      check('…and once it is closed, the next reply to land drops one', later, '')
    }
    // An address given is cut short inside its capsule, with the chevron after it, and the capsule keeps off Back, the
    // title and their picture; the title is whole
    await p.addStyleTag({ content: '.sb-banner{display:none!important}' })
    const give = async (email) => {
      await p.locator(`${mine} .vx-eoc`).tap()
      await p.waitForTimeout(400)
      await p.locator(`${mine} .vx-eoc__card input`).fill(email)
      await p.locator(`${mine} .vx-eoc__card .lt-go`).tap()
      await p.waitForTimeout(1500)
      await A.at(p, 'myvip', [])
      await p.waitForTimeout(500)
    }
    const barNow = () => p.evaluate((sel) => {
      const bar = document.querySelector(`${sel} .ios-bar`); const at = (q) => { const r = bar.querySelector(q)?.getBoundingClientRect(); return r ? [Math.round(r.left), Math.round(r.right)] : null }
      const name = bar.querySelector('.ios-bar__heading'); const text = bar.querySelector('.vx-eoc__text')
      return { back: at('.ios-bar__side button'), title: at('.ios-bar__heading'), capsule: at('.vx-eoc'), text: at('.vx-eoc__text'), chevron: at('.vx-eoc svg'), me: at('.shop-ios__me'), whole: name.scrollWidth <= name.clientWidth, cut: text.scrollWidth > text.clientWidth && getComputedStyle(text).textOverflow === 'ellipsis' }
    }, mine)
    const kept = (b) => !!b.chevron && b.whole && b.back[1] <= b.title[0] && b.title[1] <= b.capsule[0] && b.text[0] >= b.capsule[0] + 10 && b.text[1] <= b.chevron[0] && b.chevron[1] <= b.capsule[1] - 8 && (!b.me || b.capsule[1] <= b.me[0])
    await give('sam@example.com')
    const short = await barNow()
    check(`${device}: an address given is in its capsule whole where there is room, the chevron after it`, kept(short) && !short.cut, JSON.stringify(short))
    await give('alexandra.montgomery@venture.example.com')
    const long = await barNow()
    check(`${device}: a long one is cut short inside its capsule, the chevron after it, and “.VIP” is whole`, kept(long) && long.cut, JSON.stringify(long))
    // (and logged in, with their picture at the bar's end: another's address, one's own being nobody else to view as)
    await p.locator(`${mine} .vx-eoc`).tap()
    await p.waitForTimeout(400)
    await p.locator(`${mine} .vx-eoc__more button`, { hasText: 'Log In' }).tap()
    await p.waitForTimeout(1100)
    const head = () => p.locator('.ios-cover .lt-head').innerText({ timeout: 1000 }).catch(() => '')
    for (let i = 0, was = null; i < 60; i++) {
      const now = await head()
      if (!now) break
      if (now !== was) {
        was = now
        await p.waitForTimeout(350)
        if (/^(Enter the code|Check your inbox)$/.test(now)) await p.keyboard.type('246810')
        else { await p.locator('.ios-cover .lt-field input').fill(/name/i.test(now) ? 'Riley Example' : /^Welcome/.test(now) ? 'riley@example.com' : '4155550161'); await p.locator('.ios-cover .lt-go').tap() }
      }
      await p.waitForTimeout(250)
    }
    await p.waitForTimeout(900)
    await give('alexandra.montgomery@venture.example.com')
    const theirs = await barNow()
    check(`${device}: logged in, it keeps off their picture too, and “.VIP” is whole`, !!theirs.me && kept(theirs) && theirs.cut, JSON.stringify(theirs))
    // How many of a thing: a menu to look at, its number on the middle of its line and a chevron after it, 44 to the touch
    // (a code that is none: what is said of it is in Log In's own red, on the same white)
    await p.locator(`${mine} .vx-eoc`).tap()
    await p.locator(`${mine} .vx-eoc__card input`).fill('NOPE99')
    await p.keyboard.press('Enter')
    await p.waitForSelector(`${mine} .vx-eoc__card .lt-said`, { timeout: 10000 }).catch(() => {})
    const no = await p.evaluate((sel) => { const el = document.querySelector(`${sel} .vx-eoc__card .lt-said`); return el && { says: el.textContent, ink: getComputedStyle(el).color } }, mine)
    check(`${device}: a code that is none is said to be in the dark red Log In’s own error is in (it was a pale pink, 2.8 to 1 on the card’s white)`, !!no && no.ink === 'rgb(215, 0, 21)', JSON.stringify(no))
    const ways = await A.pressed(p, `${mine} .vx-eoc__more button`)
    check(`${device}: under the field, Clear (and Log In, for a visitor) take a press 44 tall`, A.fingers(ways), JSON.stringify(ways))
    await p.locator(`${mine} .vx-eoc__veil`).tap({ position: { x: 20, y: 600 } })
    // Where their things are sent, being typed: Cancel and Save, drawn 36 tall
    await A.at(p, 'myvip', ['settings'])
    await p.locator(`${mine} .vp-row`, { hasText: /(Add|Change)$/ }).first().tap()
    await p.waitForSelector(`${mine} .vp-edit textarea`)
    await p.locator(`${mine} .vp-edit`).evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await p.waitForTimeout(300)
    const acts = await A.pressed(p, `${mine} .vp-edit__acts button`)
    check(`${device}: My Profile’s address, being typed, has its Cancel and Save 44 tall to the touch`, acts.length === 2 && A.fingers(acts), JSON.stringify(acts))
    // A chair whose price is brought down, over its MSRP struck through: Remove is at the right all the same, on the line
    // of what is paid, as on a line with one figure (it wrapped under the price, and stood between it and "VIP price")
    await p.evaluate(() => localStorage.setItem('shrug:cart.v1', JSON.stringify([{ product: 'chair-scuderia-red', count: 1 }, { product: 'chromatic', count: 1 }])))
    await p.reload()
    await A.at(p, 'myvip', [])
    await p.waitForSelector(`${mine} .cx-item__price s`, { timeout: 15000 }).catch(() => {})
    await p.waitForTimeout(500)
    const ends = await p.evaluate((sel) => [...document.querySelectorAll(`${sel} .cx-item`)].map((el) => { const at = (q) => el.querySelector(q)?.getBoundingClientRect(); const row = el.getBoundingClientRect(), gone = at('.cx-remove'), paid = at('.cx-item__price b'), named = at('.cx-item__named'); return { was: el.querySelector('.cx-item__price s')?.textContent ?? null, right: Math.round(row.right - gone.right), line: Math.round((gone.top + gone.bottom) / 2 - (paid.top + paid.bottom) / 2), under: named ? named.top >= paid.bottom : null } }), mine)
    check(`${device}: a member’s chair, $1,300 struck through and $1,100, has Remove at the right, on the line of what is paid, as a line with one figure has; and “VIP price” is right under the price`, ends.length === 2 && ends[0].was?.includes('$1,300.00') && ends[1].was === null && ends[0].under === true && ends.every((x) => x.right === 0 && Math.abs(x.line) <= 2), JSON.stringify(ends))
    const gone = await A.pressed(p, `${mine} .cx-remove`)
    check(`${device}: …and Remove takes a press 44 tall`, A.fingers(gone), JSON.stringify(gone))
    await p.evaluate(() => localStorage.setItem('shrug:cart.v1', JSON.stringify([{ product: 'chromatic', count: 1 }])))
    await p.reload()
    await A.at(p, 'myvip', [])
    await p.waitForSelector(`${mine} .cx-item__qty select`, { timeout: 15000 }).catch(() => {})
    const many = await p.evaluate((sel) => { const el = document.querySelector(`${sel} .cx-item__qty select`); if (!el) return null; const c = getComputedStyle(el); const r = el.getBoundingClientRect(); const up = parseFloat(c.borderTopWidth), down = parseFloat(c.borderBottomWidth); return { w: Math.round(r.width), h: Math.round(r.height), drawn: Math.round(r.height - up - down), line: c.lineHeight, chevron: c.backgroundImage.startsWith('url("data:image/svg'), room: parseFloat(c.paddingRight), own: c.appearance } }, mine)
    check(`${device}: on the cart how many is a menu to look at: its number on the middle of its line, a chevron after it, and 44 to the touch`, !!many && many.chevron && many.room >= 24 && many.line === `${many.drawn}px` && many.h >= 44 && many.w >= 44 && many.own === 'none', JSON.stringify(many))
    check(`nothing went wrong on the way (${device}, the bar and the cart)`, A.wrong(t).length === 0, A.wrong(t).join(' | '))
    await t.ctx.close()
  }

  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : `\nall passed (axe over ${axed} views)`)
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
