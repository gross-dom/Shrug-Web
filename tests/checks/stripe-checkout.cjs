// Checkout as one page, and the card paid on Stripe's own page in a window of its own (store/src/Pay.tsx,
// store/src/stripe.tsx: Dom, 2 Dec). "Remove your name and email for the receipt on this page" and "Rework the price /
// code email display so that it's small and subtile, similar to the $340 · Ships in 2–3 weeks / own display": the
// page has nothing to fill in, its sum is that one quiet line, and a code is a line to press that opens a small field.
// "Pay with Apple Pay / Pay with card should be on one line, and we should be using Apple Design system for the Pay
// with apple pay button… use dark/light mode": the two side by side, as wide and as tall as each other, Apple's own
// button black on a pale page and white on a dark one, and where Apple's script cannot be had a button of its shape
// that says it in words. "Once the user clicks 'pay with card' we should pop open a Stripe checkout page. The screen
// on the right will show a 'Complete on Stripe' page… and wait for completion before showing the It's yours payment
// completed step": the window is opened in the press itself, the column waits with its two ways out, and the window
// closing itself once it is paid brings "It's yours", once. A window closed without paying, and one the browser would
// not open, are held too; and the receipt, with no buttons under it, runs to its foot in the smallest window.
//
// The checks never reach Apple or Stripe. Apple's script is answered by the checks' stand-in for it (lib.cjs,
// `APPLE_PAY`), or not at all; the window is the demo's own stand-in for Stripe's page, which says so.
//   node stripe-checkout.cjs http://127.0.0.1:4312/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const WIN = '.wf[data-app="store"]'
/** The desk, light or dark, open on Becoming Steve Jobs at Museum ($340), in Own. */
async function openAt(browser, look, applePay) {
  const t = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, goto: false, applePay }))
  t.apple = []
  t.page.on('request', (r) => r.url().includes('applepay.cdn-apple.com') && t.apple.push(r.url()))
  await t.page.addInitScript((look) => localStorage.setItem('shrug:appearance.v1', look), look)
  await t.page.goto(BASE + '?still&empty&open=artstore&at=art-2-framed', { waitUntil: 'load', timeout: 90000 })
  await t.page.waitForSelector(`${WIN}[data-open]`, { timeout: 30000 })
  t.f = t.page.frameLocator(`${WIN} iframe.storewin__frame`)
  await t.f.locator('.ui-own .ui-btn').waitFor({ timeout: 30000 })
  await t.page.waitForTimeout(800)
  return t
}
const checkoutOf = (t) => t.f.locator('.ui-col.co').evaluate(A.checkout)
/** Keeps what `window.open` is asked in the store's frame, and lets a check make the browser refuse it. */
const spyOnOpen = (t) =>
  t.f.locator('body').evaluate(() => {
    if (window.__opened) return
    const real = window.open
    window.__opened = []
    window.__refuse = false
    window.open = function (...asked) {
      window.__opened.push(asked)
      return window.__refuse ? null : real.apply(this, asked)
    }
  })
const opened = (t) => t.f.locator('body').evaluate(() => window.__opened)
/** The two ways side by side: one line, each as wide and as tall as the other, with the same corners. */
const sideBySide = (pays) => pays.length === 2 && Math.abs(pays[0].top - pays[1].top) <= 1 && Math.abs(pays[0].wide - pays[1].wide) <= 1 && pays[0].tall === pays[1].tall && pays[0].round === pays[1].round && pays[0].left < pays[1].left

;(async () => {
  const browser = await A.launch()

  // ---- On a dark desk, as a visitor: Apple's script is the checks' stand-in
  let t = await openAt(browser, 'dark')
  let p = t.page
  let f = t.f
  const own = await f.locator('.ui-own__says').evaluate((el) => ({ says: el.innerText.replace(/\s+/g, ' ').trim(), size: getComputedStyle(el).fontSize, grey: getComputedStyle(el.querySelector('span')).color, firm: getComputedStyle(el.querySelector('b')).color }))
  check('Apple’s script is not fetched on a piece’s page, before checkout', t.apple.length === 0, t.apple.join())
  await f.locator('.ui-own .ui-btn').click()
  await f.locator('.co-head').waitFor({ timeout: 20000 })
  await f.locator('.pay-ways .pay-apple').waitFor({ timeout: 20000 })
  await p.waitForTimeout(600)
  let co = await checkoutOf(t)
  const line = await f.locator('.co-line > .ui-own__says').evaluate((el) => ({ size: getComputedStyle(el).fontSize, grey: getComputedStyle(el.querySelector('span')).color, firm: getComputedStyle(el.querySelector('b')).color }))
  check('checkout is one page with nothing to fill in: what it is, the sum, the line for a code, and the two ways to pay; no name, no email, no field', co.parts === 'heading > what it is > the sum > code > Apple Pay > Pay with card' && co.down && co.inputs === 0 && co.heading === 'Checkout', JSON.stringify({ parts: co.parts, inputs: co.inputs }))
  check('the sum is one quiet line, as the piece’s own page says its price (“$340 · Ships in 2–3 weeks”), in the same type and the same greys; no “Total” and no table of sums', co.line === '$340 · Ships in 2–3 weeks' && co.line === own.says && line.size === own.size && line.grey === own.grey && line.firm === own.firm && co.rows === 0 && (await f.locator('.co-total').count()) === 0, JSON.stringify({ co: co.line, own, line }))
  check('a code is a line to press, “Add a code or referral email”, and no field until it is pressed', co.code?.says === 'Add a code or referral email' && !co.code.open, JSON.stringify(co.code))
  check('Apple Pay and “Pay with card” are on one line, Apple Pay at the left, as wide and as tall as each other with the same corners (40 tall, round), Apple Pay being Apple’s own button', sideBySide(co.pays) && co.pays[0].apple && co.pays[0].says === 'Pay with Apple Pay' && co.pays[1].says === 'Pay with card' && co.pays[0].tall === 40 && co.pays[0].round === 20, JSON.stringify(co.pays))
  const apple = await f.locator('apple-pay-button').evaluate((el) => ({ style: el.getAttribute('buttonstyle'), type: el.getAttribute('type'), locale: el.getAttribute('locale'), wide: el.getBoundingClientRect().width, tall: el.getBoundingClientRect().height, h: getComputedStyle(el).getPropertyValue('--apple-pay-button-height').trim(), r: getComputedStyle(el).getPropertyValue('--apple-pay-button-border-radius').trim(), drawn: el.querySelectorAll('svg, img').length }))
  check('on the dark desk Apple’s button is white, type “pay”, in US English, told its height and corners by Apple’s own properties, at least Apple’s least size (140 by 30), and nothing of the mark is drawn by the store', apple.style === 'white' && apple.type === 'pay' && apple.locale === 'en-US' && apple.wide >= 140 && apple.tall >= 30 && apple.h === '40px' && (apple.r === 'calc(40px / 2)' || parseFloat(apple.r) === 20) && apple.drawn === 0, JSON.stringify(apple))
  check('Apple’s script is fetched once checkout is drawn, from Apple', t.apple.length >= 1 && t.apple.every((u) => u.startsWith('https://applepay.cdn-apple.com/jsapi/')), t.apple.join())
  check('“Pay with card” is the lesser of the two on a dark page: Apple’s is white, and it is not', co.pays[1].ground !== 'rgb(255, 255, 255)', co.pays[1].ground)

  // A code, opened, refused, applied and removed
  await f.locator('.co-code__add').click()
  co = await checkoutOf(t)
  check('pressed, the line opens one small field in its place, with the keyboard in it', co.code.open && co.code.field.tall <= 34 && co.keyboard === 'promo' && co.inputs === 1, JSON.stringify(co.code))
  await f.locator('.co-code__in').fill('NOPE')
  await f.locator('.co-code__in').press('Enter')
  await f.locator('.co-code__said').waitFor({ timeout: 10000 })
  co = await checkoutOf(t)
  check('Return applies what is typed; a code the store does not know is said to be so, under it, and the sum is as it was', co.code.told === 'That isn’t a code we know.' && co.code.field.bad && co.sum === '$340', JSON.stringify(co.code))
  await f.locator('.co-code__in').fill('VIP10')
  await f.locator('.co-code__in').press('Enter')
  await f.locator('.co-code.is-on').waitFor({ timeout: 10000 })
  co = await checkoutOf(t)
  check('a code the store knows: the line says what it did, the code and what it took off, with a quiet Remove, and the sum is the new price', co.code.says === 'Code VIP10 · −$34 | Remove' && co.sum === '$306' && co.line === '$306 · Ships in 2–3 weeks' && co.inputs === 0, JSON.stringify({ code: co.code, line: co.line }))
  await f.locator('.co-code.is-on .co-text').click()
  await f.locator('.co-code__add').waitFor({ timeout: 10000 })
  co = await checkoutOf(t)
  check('Remove takes it off: the price as it was, and the line to press again', co.sum === '$340' && co.code.says === 'Add a code or referral email', JSON.stringify(co.code))

  // "Pay with card": the window, opened in the press
  await spyOnOpen(t)
  let win = await A.byCard(f)
  const asked = await opened(t)
  co = await checkoutOf(t)
  check('“Pay with card” opens a window in the press itself, with nothing in it yet, named so that a second press finds the same one, about 500 by 760 in the middle of the screen', asked.length === 1 && asked[0][0] === '' && asked[0][1] === 'shrug-stripe' && /popup=yes/.test(asked[0][2]) && /width=500/.test(asked[0][2]) && /height=760/.test(asked[0][2]) && /left=\d+/.test(asked[0][2]) && /top=\d+/.test(asked[0][2]), JSON.stringify(asked))
  await win.waitForURL(/\?checkout=cs_demo_/, { timeout: 15000 })
  await win.locator('.sx .ui-btn').waitFor({ timeout: 15000 })
  check('the column waits in checkout’s place: “Complete on Stripe”, the one line, a quiet spinner, “Open the window again” and “Cancel”; the arrow beside the heading is Cancel too', co.step === 'waiting' && co.heading === 'Complete on Stripe' && co.back === 'Cancel, and back to checkout' && co.parts === 'heading > what to do > spinner > Open the window again > Cancel' && co.waits === 'Finish paying in the window that opened. This page moves on once you have. | Open the window again | Cancel', JSON.stringify({ parts: co.parts, waits: co.waits, back: co.back }))
  const page = await win.evaluate(() => ({ first: document.querySelector('.sx > p')?.textContent, what: document.querySelector('.sx-what')?.innerText.replace(/\s+/g, ' '), asks: [...document.querySelectorAll('input, select')].map((el) => el.name), buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()), drawn: document.querySelectorAll('img, svg').length, ground: getComputedStyle(document.querySelector('.sx')).backgroundColor, stripe: /stripe\.com/.test(document.documentElement.innerHTML) }))
  check('the window is the demo’s stand-in for Stripe’s page, and says so in its first line, that no card is asked for and nothing is charged; it says what is paid for and what it comes to, asks an email and where it goes, and has one button, “Pay $340”', page.first === 'This is the demo’s stand-in for Stripe’s checkout page. No card is asked for, and nothing is charged.' && page.what === 'Becoming Steve Jobs, Museum $340' && page.asks.join() === 'email,name,address-line1,address-line2,city,state,postal-code,country' && page.buttons.join() === 'Pay $340', JSON.stringify(page))
  check('…in the store’s own look, dark as the desk is, with nothing of Stripe’s drawn: no logo, no picture, nothing from Stripe', page.ground === 'rgb(12, 12, 13)' && page.drawn === 0 && !page.stripe, JSON.stringify(page))
  const pages = p.context().pages().length
  await f.locator('.pay-waiting .ui-btn', { hasText: 'Open the window again' }).click()
  await p.waitForTimeout(500)
  check('“Open the window again” brings the same window forward: no second one', p.context().pages().length === pages && !win.isClosed() && (await opened(t)).length === 1, String(p.context().pages().length))
  await f.locator('.pay-cancel').click()
  await p.waitForTimeout(600)
  co = await checkoutOf(t)
  check('“Cancel” closes the window and checkout is the two ways again, saying nothing, with the keyboard on “Pay with card”', win.isClosed() && co.step === 'ways' && co.missed === null && co.keyboard === 'Pay with card' && co.sum === '$340', JSON.stringify({ closed: win.isClosed(), step: co.step, missed: co.missed, keyboard: co.keyboard }))

  // The window closed by whoever is paying, without paying
  win = await A.byCard(f)
  await win.locator('.sx .ui-btn').waitFor({ timeout: 15000 })
  await win.close()
  await f.locator('.pay-missed').waitFor({ timeout: 10000 })
  co = await checkoutOf(t)
  check('the window closed without paying: the column goes back to checkout, and says, quietly, that the payment was not completed', co.step === 'ways' && co.missed === 'The payment wasn’t completed. Nothing was taken.' && co.parts === 'heading > what it is > the sum > code > not completed > Apple Pay > Pay with card' && (await f.locator('.ui-check').count()) === 0, JSON.stringify({ step: co.step, missed: co.missed, parts: co.parts }))
  const missedInk = await f.locator('.pay-missed').evaluate((el) => getComputedStyle(el).color)
  check('…in the quiet grey, not the red of something gone wrong', missedInk === line.grey, missedInk)

  // The arrow beside the heading is Cancel
  win = await A.byCard(f)
  await f.locator('.co-head .ui-round').click()
  await p.waitForTimeout(600)
  co = await checkoutOf(t)
  check('the arrow beside “Complete on Stripe” does what Cancel does: the window is closed, and checkout is as it was', win.isClosed() && co.step === 'ways' && co.heading === 'Checkout' && co.missed === null, JSON.stringify({ closed: win.isClosed(), step: co.step }))

  // Paid: the window closes itself, and "It's yours", once
  await A.address(f)
  win = await A.card(f, 'riley@example.test')
  await f.locator('.ui-check').waitFor({ timeout: 20000 })
  await p.waitForTimeout(1200)
  const receipt = await f.locator('section.ui-col[aria-label="Receipt"]').evaluate((col) => ({ said: col.innerText.replace(/\s*\n\s*/g, ' | '), checks: col.querySelectorAll('.ui-check').length, heads: [...col.querySelectorAll('h1')].map((h) => h.textContent), links: [...col.querySelectorAll('a.ui-btn, .ui-btn')].map((b) => b.textContent.trim()) }))
  const orders = await f.locator('body').evaluate(() => JSON.parse(localStorage.getItem('shrugdemo.store.v3') ?? '{}').orders?.length ?? 0)
  check('paid on the stand-in for Stripe’s page, the window closes itself, and the column shows “It’s yours.”, once: one order, sent where that page was told', win.isClosed() && receipt.checks === 1 && receipt.heads.join() === 'It’s yours.' && orders === 1 && /Ship to \| Riley Chen, San Francisco/.test(receipt.said), JSON.stringify({ receipt: receipt.said.slice(0, 300), orders }))
  check('the receipt has no “Back to Own” and no “View in .VIP”: the window’s own back button is the way back', !/Back to Own|View in \.VIP/.test(receipt.said) && receipt.links.join() === 'Text Me a Code', receipt.links.join())
  check('the payment made them an account, and they are asked only for a number: “Please add your phone number for order updates.”', receipt.said.includes('You have an account now. | Please add your phone number for order updates.') && !receipt.said.includes('It uses the email you just checked out with'), receipt.said)
  check('the window is gone, and no other is left open', p.context().pages().length === 1, String(p.context().pages().length))

  // The smallest window: the receipt scrolls to its foot, clear of the row along the window's foot
  const grip = await p.evaluate((W) => { const g = document.querySelector(`${W} .wf__grip[data-edge="se"]`)?.getBoundingClientRect(); return g ? { x: g.left + g.width / 2, y: g.top + g.height / 2 } : null }, WIN)
  await p.mouse.move(grip.x, grip.y)
  await p.mouse.down()
  await p.mouse.move(grip.x - 600, grip.y - 500, { steps: 8 })
  await p.mouse.up()
  await p.waitForTimeout(600)
  const size = await p.evaluate((W) => { const r = document.querySelector(W).getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}` }, WIN)
  await f.locator('section.ui-col[aria-label="Receipt"]').evaluate((col) => col.scrollTo({ top: col.scrollHeight }))
  await p.waitForTimeout(500)
  const foot = await f.locator('section.ui-col[aria-label="Receipt"]').evaluate((col) => { const c = col.getBoundingClientRect(); const last = [...col.children].pop().getBoundingClientRect(); const rail = document.querySelector('.ui-rail')?.getBoundingClientRect(); return { over: col.scrollHeight - col.clientHeight, at: Math.round(col.scrollTop), colFoot: Math.round(c.bottom), lastFoot: Math.round(last.bottom), rail: Math.round(rail?.top ?? 0), lastTop: Math.round(last.top) } })
  check('in the smallest window (960 by 640) the receipt scrolls to its foot: its last line is whole, clear of the row along the window’s foot by the column’s own margin', size === '960x640' && foot.over > 0 && Math.abs(foot.at - foot.over) <= 1 && foot.lastFoot <= foot.colFoot - 16 && foot.colFoot <= foot.rail + 1 && foot.lastTop >= 0, JSON.stringify({ size, foot }))
  check('nothing went wrong on the way', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ---- On a light desk: Apple's button is black; a window the browser will not open
  t = await openAt(browser, 'light')
  p = t.page
  f = t.f
  await f.locator('.ui-own .ui-btn').click()
  await f.locator('.pay-ways .pay-apple').waitFor({ timeout: 20000 })
  await p.waitForTimeout(600)
  co = await checkoutOf(t)
  check('on a light desk the two are the same: on one line, as wide and as tall, with the same corners; Apple’s is black, and “Pay with card” is not', sideBySide(co.pays) && co.pays[0].apple && co.pays[0].style === 'black' && (await f.locator('apple-pay-button').getAttribute('buttonstyle')) === 'black' && co.pays[1].ground !== 'rgb(0, 0, 0)' && co.pays[1].ink !== 'rgb(255, 255, 255)', JSON.stringify(co.pays))
  await spyOnOpen(t)
  await f.locator('body').evaluate(() => (window.__refuse = true))
  await f.locator('.pay-ways .pay-by-card').click()
  await f.locator('.pay-waiting[data-at="blocked"]').waitFor({ timeout: 10000 })
  co = await checkoutOf(t)
  check('where the browser will not open the window, the column says so, with a button that opens it, and Cancel', co.step === 'waiting' && co.heading === 'Complete on Stripe' && co.waits === 'Your browser didn’t open the window to pay in. | Open the window | Cancel', co.waits)
  await f.locator('body').evaluate(() => (window.__refuse = false))
  const popup = p.context().waitForEvent('page', { timeout: 15000 })
  await f.locator('.pay-waiting .ui-btn', { hasText: /^Open the window$/ }).click()
  win = await popup
  await win.waitForURL(/\?checkout=cs_demo_/, { timeout: 15000 })
  await win.locator('.sx .ui-btn').waitFor({ timeout: 15000 })
  co = await checkoutOf(t)
  const lit = await win.evaluate(() => getComputedStyle(document.querySelector('.sx')).backgroundColor)
  check('…which, pressed, opens it on the stand-in for Stripe’s page (light, as the desk is), and the column waits for it', co.step === 'waiting' && co.waits.startsWith('Finish paying in the window that opened.') && lit === 'rgb(255, 255, 255)', JSON.stringify({ waits: co.waits, lit }))
  await f.locator('.pay-cancel').click()
  await p.waitForTimeout(500)
  await f.locator('.pay-ways apple-pay-button').click()
  await f.locator('.ui-check').waitFor({ timeout: 20000 })
  check('Apple Pay is still the demo’s stand-in for a wallet: pressed, the order is placed as the wallet would place it', /It’s yours\./.test(await f.locator('section.ui-col[aria-label="Receipt"]').innerText()) && win.isClosed())
  check('nothing went wrong on the way', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ---- Apple's script cannot be had: a button of its shape and colour, in words
  for (const look of ['dark', 'light']) {
    t = await openAt(browser, look, false)
    await t.ctx.route('https://applepay.cdn-apple.com/**', (route) => route.abort('blockedbyclient'))
    p = t.page
    f = t.f
    await f.locator('.ui-own .ui-btn').click()
    await f.locator('.pay-apple--words', { hasText: 'Pay with Apple Pay' }).waitFor({ timeout: 20000 })
    co = await checkoutOf(t)
    const words = await f.locator('.pay-apple--words').evaluate((b) => ({ drawn: b.querySelectorAll('svg, img').length, text: b.textContent }))
    const dark = look === 'dark'
    check(`where Apple’s script cannot be had (${look} desk), Apple Pay is a button of the same shape, ${dark ? 'white with black' : 'black with white'} words, “Pay with Apple Pay”, and no mark drawn; beside “Pay with card”, as wide and as tall`, sideBySide(co.pays) && !co.pays[0].apple && co.pays[0].says === 'Pay with Apple Pay' && co.pays[0].ground === (dark ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)') && co.pays[0].ink === (dark ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)') && words.drawn === 0 && (await f.locator('apple-pay-button').count()) === 0, JSON.stringify(co.pays))
    await t.ctx.close()
  }

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
