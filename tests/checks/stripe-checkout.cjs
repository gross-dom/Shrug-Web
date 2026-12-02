// Paying for a piece or a book where it is: no checkout page (store/src/Product.tsx, store/src/Pay.tsx,
// store/src/stripe.tsx: Dom, 2 Dec, second page). "Instead of moving to this page, can we build it so that after I
// click 'own' that space animates simply into the two buttons above, using a simple sliding motion and then I can
// just click on one of them within the same page — removing the 'checkout' step in the process? Fine to kill the
// add a code thingy entirely." So the row under a piece's slider (and under a book's words) turns into Apple Pay and
// "Pay with card", in place, with one short slide, and nothing else on the page moves; Escape, or another way of the
// piece, turns it back. "Pay with card" opens Stripe's page in a window of its own while the column waits, "Complete
// on Stripe"; the window's stand-in shows what is bought, with its picture ("This should include the image of the
// product at the top"). Apple Pay is Apple's own button, type plain ("The simple 'plain' option here will work"),
// and pressing it does something in the demo ("Add a demo experience for 'pay with apple pay' even if it just goes
// to the success screen"): it takes a moment, as a wallet would, and is "It's yours." A book of Shrug's is set out as
// a piece is ("just show pre-order / title / description / and then show $60 (.) Ships in 2-3 weeks (pre-order) and
// use the same styling as in the ArtStore"), and its row turns the same way. And the receipt, with no buttons under
// it, runs to its foot in the smallest window.
//
// The checks never reach Apple or Stripe. Apple's script is answered by the checks' stand-in for it (lib.cjs,
// `APPLE_PAY`), which behaves as awkwardly as Apple's own was seen to (it hides itself from the keyboard and from a
// reader, and a click on it goes no further than it), or is not answered at all; the window is the demo's own
// stand-in for Stripe's page, which says so.
//   node stripe-checkout.cjs http://127.0.0.1:4312/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const WIN = '.wf[data-app="store"]'
/** The desk, light or dark, open in Own on Becoming Steve Jobs at Museum ($340), or wherever `at` says. */
async function openAt(browser, look, opts = {}) {
  const t = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, goto: false, applePay: opts.applePay, reducedMotion: opts.reducedMotion }))
  t.apple = []
  t.page.on('request', (r) => r.url().includes('applepay.cdn-apple.com') && t.apple.push(r.url()))
  await t.page.addInitScript((look) => localStorage.setItem('shrug:appearance.v1', look), look)
  await t.page.goto(BASE + `?still&empty&${opts.at ?? 'open=artstore&at=art-2-framed'}`, { waitUntil: 'load', timeout: 90000 })
  const app = opts.app ?? 'store'
  await t.page.waitForSelector(`.wf[data-app="${app}"][data-open]`, { timeout: 30000 })
  t.f = t.page.frameLocator(`.wf[data-app="${app}"] iframe.storewin__frame`)
  await t.f.locator('.ui-own .ui-btn').first().waitFor({ timeout: 30000 })
  await t.page.waitForTimeout(900)
  return t
}
const rowOf = (f) => f.locator('.ui-own--turns').evaluate(A.row)
/** Where each thing on a product's page stands: what must not move when its row turns. */
const placesOf = (f) => f.locator('section.ui-col').first().evaluate((col) => [...col.querySelectorAll('.ui-name h1, .ui-name .ui-said, .ui-ways, .ui-slide, .ui-own--turns')].map((el) => { const r = el.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)}x${Math.round(r.height)}` }).join(' '))
/** Keeps what `window.open` is asked in the store's frame, and lets a check make the browser refuse it. */
const spyOnOpen = (f) =>
  f.locator('body').evaluate(() => {
    if (window.__opened) return
    const real = window.open
    window.__opened = []
    window.__refuse = false
    window.open = function (...asked) {
      window.__opened.push(asked)
      return window.__refuse ? null : real.apply(this, asked)
    }
  })
const opened = (f) => f.locator('body').evaluate(() => window.__opened)
/** The two ways side by side, filling the row: one line, as wide and as tall as each other, the same corners. */
const filling = (row) => row.ways.length === 2 && Math.abs(row.ways[0].top - row.ways[1].top) <= 1 && Math.abs(row.ways[0].wide - row.ways[1].wide) <= 1 && row.ways[0].tall === row.ways[1].tall && row.ways[0].round === row.ways[1].round && row.ways[0].left === row.left && Math.abs(row.ways[1].left + row.ways[1].wide - (row.left + row.wide)) <= 1
const receiptOf = (f) => f.locator('section.ui-col[aria-label="Receipt"]').evaluate((col) => ({ said: col.innerText.replace(/\s*\n\s*/g, ' | '), checks: col.querySelectorAll('.ui-check').length, heads: [...col.querySelectorAll('h1')].map((h) => h.textContent), buttons: [...col.querySelectorAll('.ui-btn')].map((b) => b.textContent.trim()) }))
const ordersIn = (f) => f.locator('body').evaluate(() => JSON.parse(localStorage.getItem('shrugdemo.store.v3') ?? '{}').orders?.length ?? 0)

;(async () => {
  const browser = await A.launch()

  // ---- A piece, on a dark desk, as a visitor: Apple's script is the checks' stand-in
  let t = await openAt(browser, 'dark')
  let p = t.page
  let f = t.f
  let row = await rowOf(f)
  const before = await placesOf(f)
  check('a piece’s row says its price and how it stands, with Own beside it, the plain white button; nothing of a checkout page is anywhere', !row.paying && row.face?.says === '$340 · Ships in 2–3 weeks' && row.face.button === 'Own' && row.face.plain && row.face.showing && !row.showing && (await f.locator('.co-head, .co-code, .ui-promo').count()) === 0, JSON.stringify(row.face))
  check('Apple’s script is had from Apple, once a page can be paid for (and never from anywhere else)', t.apple.length >= 1 && t.apple.every((u) => u.startsWith('https://applepay.cdn-apple.com/jsapi/')), t.apple.join())
  // Own pressed: the row turns, with one short slide, into the two ways
  await f.locator('.ui-own__face .ui-btn').click()
  await p.waitForTimeout(110)
  const sliding = await f.locator('.ui-own--turns').evaluate((el) => { const of = (s) => { const c = getComputedStyle(el.querySelector(s)); return { t: c.transform, o: Number(c.opacity), d: c.transitionDuration } }; return { face: of('.ui-own__face'), pay: of('.ui-own__pay'), moving: el.querySelector('.ui-own__face').getAnimations().length > 0 && el.querySelector('.ui-own__pay').getAnimations().length > 0 } })
  check('pressed, the price line and Own slide out to the left as the two ways slide in from the right, over the same ground, in a quarter of a second', sliding.moving && sliding.face.o < 1 && sliding.pay.o > 0 && /0\.25s/.test(sliding.face.d) && /0\.25s/.test(sliding.pay.d), JSON.stringify(sliding))
  await p.waitForTimeout(600)
  row = await rowOf(f)
  const after = await placesOf(f)
  check('…and the row is the two ways: Apple Pay at the left, “Pay with card” at the right, on one line, as wide and as tall as each other with the same corners, filling the row', row.paying && row.showing && !row.face.showing && filling(row) && row.ways.map((w) => w.says).join(' | ') === 'Pay with Apple Pay | Pay with card' && row.ways[0].tall === 36, JSON.stringify(row))
  check('nothing else on the page moved: the name, the words, the switch, the slider and the row itself are where they were, the row as tall as it was', after === before, JSON.stringify({ before, after }))
  check('the keyboard is on the first of the two, Apple Pay; the price line and Own, out of sight, cannot be reached', row.keyboard === 'Pay with Apple Pay' && !row.hiddenReached && (await f.locator('.ui-own__face[inert]').count()) === 1, JSON.stringify({ keyboard: row.keyboard }))
  check('Apple Pay is Apple’s own element, type plain, white on the dark page, inside a button of ours named “Pay with Apple Pay” that is in the tab order once; Apple’s element is not', row.ways[0].apple && row.ways[0].type === 'plain' && row.ways[0].style === 'white' && row.ways[0].role === 'button' && row.ways[0].stop === 0 && (await f.locator('apple-pay-button').evaluate((el) => el.tabIndex === -1 && el.getAttribute('aria-hidden') === 'true')), JSON.stringify(row.ways[0]))
  check('there is no code or referral email to add, here or anywhere on the page', (await f.locator('.co-code, .ui-promo, input[name="promo"]').count()) === 0 && !/code or referral/i.test(await f.locator('body').innerText()))
  // Escape turns it back; and another way of the piece does too
  await p.keyboard.press('Escape')
  await p.waitForTimeout(500)
  row = await rowOf(f)
  check('Escape turns the row back, sliding the other way: the price line and Own, with the keyboard on Own', !row.paying && row.face.showing && !row.showing && row.keyboard === 'Own' && (await placesOf(f)) === before, JSON.stringify({ paying: row.paying, keyboard: row.keyboard }))
  await f.locator('.ui-own__face .ui-btn').click()
  await p.waitForTimeout(500)
  await f.locator('.ui-ways button', { hasText: 'Acrylic' }).click()
  await p.waitForTimeout(700)
  row = await rowOf(f)
  check('another way of the piece chosen (Acrylic, on the switch) turns the row back, to that way’s price and Own', !row.paying && row.face.says === '$150 · Available now' && row.face.button === 'Own', JSON.stringify(row.face))
  await f.locator('.ui-ways button', { hasText: 'Museum' }).click()
  await p.waitForTimeout(700)
  await f.locator('.ui-own__face .ui-btn').click()
  await p.waitForTimeout(500)

  // "Pay with card": the window, opened in the press, and the column waiting on it
  await spyOnOpen(f)
  let win = await A.byCard(f)
  const asked = await opened(f)
  let co = await f.locator('.ui-col.co').evaluate(A.checkout)
  check('“Pay with card” opens a window in the press itself, with nothing in it yet, named so that a second press finds the same one, about 500 by 760 in the middle of the screen', asked.length === 1 && asked[0][0] === '' && asked[0][1] === 'shrug-stripe' && /popup=yes/.test(asked[0][2]) && /width=500/.test(asked[0][2]) && /height=760/.test(asked[0][2]), JSON.stringify(asked))
  await win.waitForURL(/\?checkout=cs_demo_/, { timeout: 15000 })
  await win.locator('.sx .ui-btn').waitFor({ timeout: 15000 })
  check('the column waits on it: “Complete on Stripe”, the one line, a quiet spinner, “Open the window again” and “Cancel”; the arrow beside the heading is Cancel too', co.step === 'waiting' && co.heading === 'Complete on Stripe' && co.back === 'Cancel, and back to Becoming Steve Jobs' && co.parts === 'heading > what to do > spinner > Open the window again > Cancel', JSON.stringify({ parts: co.parts, back: co.back }))
  const page = await win.evaluate(() => { const what = document.querySelector('.sx-what'); const img = what?.querySelector('.ui-thumb img'); return { first: document.querySelector('.sx > p')?.textContent, name: what?.querySelector('h1')?.textContent, sub: what?.querySelector('.sx-names .t-2')?.textContent ?? null, sum: what?.querySelector('.sx-sum')?.textContent, picture: !!img && img.complete && img.naturalWidth > 0, round: img ? getComputedStyle(img.parentElement).borderRadius : null, firstOnPage: what === document.querySelector('.sx > p')?.nextElementSibling, asks: [...document.querySelectorAll('input, select')].map((el) => el.name), buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()), ground: getComputedStyle(document.querySelector('.sx')).backgroundColor, logos: document.querySelectorAll('svg').length } })
  check('the window is the demo’s stand-in for Stripe’s page and says so first; under that, what is bought as the checkout page drew it: the piece’s small picture, rounded, its name, which way it is made under the name, and the price at the row’s right', page.first === 'This is the demo’s stand-in for Stripe’s checkout page. No card is asked for, and nothing is charged.' && page.firstOnPage && page.picture && page.round === '14px' && page.name === 'Becoming Steve Jobs' && page.sub === 'Museum' && page.sum === '$340', JSON.stringify(page))
  check('…then the email and where it goes, and its one button, “Pay $340”, in the store’s own dark look, with nothing of Stripe’s drawn', page.asks.join() === 'email,name,address-line1,address-line2,city,state,postal-code,country' && page.buttons.join() === 'Pay $340' && page.ground === 'rgb(12, 12, 13)' && page.logos === 0, JSON.stringify(page))
  await f.locator('.pay-cancel').click()
  await p.waitForTimeout(600)
  row = await rowOf(f)
  check('“Cancel” closes the window, and the page is the piece’s again with the two ways still in its row, saying nothing, the keyboard on “Pay with card”', win.isClosed() && row.paying && row.showing && row.missed === null && row.keyboard === 'Pay with card', JSON.stringify({ closed: win.isClosed(), paying: row.paying, keyboard: row.keyboard }))
  win = await A.byCard(f)
  await win.locator('.sx .ui-btn').waitFor({ timeout: 15000 })
  await win.close()
  await f.locator('.pay-missed').waitFor({ timeout: 10000 })
  row = await rowOf(f)
  const missedInk = await f.locator('.pay-missed').evaluate((el) => getComputedStyle(el).color)
  const grey = await f.locator('.ui-name .ui-said').evaluate((el) => getComputedStyle(el).color)
  check('the window closed without paying: the piece’s page again, the two ways in its row, and under them, quietly, that the payment was not completed', row.paying && row.missed === 'The payment wasn’t completed. Nothing was taken.' && missedInk === grey && (await f.locator('.ui-check').count()) === 0, JSON.stringify({ missed: row.missed, missedInk, grey }))
  // paid by card: the window closes itself, and "It's yours", once
  await A.address(f)
  win = await A.card(f, 'riley@example.test')
  await f.locator('.ui-check').waitFor({ timeout: 20000 })
  await p.waitForTimeout(1200)
  let receipt = await receiptOf(f)
  check('paid on the stand-in for Stripe’s page, the window closes itself, and the column shows “It’s yours.”, once: one order, sent where that page was told', win.isClosed() && receipt.checks === 1 && receipt.heads.join() === 'It’s yours.' && (await ordersIn(f)) === 1 && /Ship to \| Riley Chen, San Francisco/.test(receipt.said), receipt.said.slice(0, 300))
  check('the receipt has no buttons under it but the way to add a number: the window’s own back button is the way back', !/Back to Own|View in \.VIP/.test(receipt.said) && receipt.buttons.join() === 'Text Me a Code', receipt.buttons.join())
  // The smallest window: the receipt scrolls to its foot, clear of the row along the window's foot
  const grip = await p.evaluate((W) => { const g = document.querySelector(`${W} .wf__grip[data-edge="se"]`)?.getBoundingClientRect(); return g ? { x: g.left + g.width / 2, y: g.top + g.height / 2 } : null }, WIN)
  await p.mouse.move(grip.x, grip.y)
  await p.mouse.down()
  await p.mouse.move(grip.x - 600, grip.y - 500, { steps: 8 })
  await p.mouse.up()
  await p.waitForTimeout(600)
  await f.locator('section.ui-col[aria-label="Receipt"]').evaluate((col) => col.scrollTo({ top: col.scrollHeight }))
  await p.waitForTimeout(500)
  const foot = await f.locator('section.ui-col[aria-label="Receipt"]').evaluate((col) => { const c = col.getBoundingClientRect(); const last = [...col.children].pop().getBoundingClientRect(); const rail = document.querySelector('.ui-rail')?.getBoundingClientRect(); return { over: col.scrollHeight - col.clientHeight, at: Math.round(col.scrollTop), colFoot: Math.round(c.bottom), lastFoot: Math.round(last.bottom), rail: Math.round(rail?.top ?? 0) } })
  check('in the smallest window the receipt scrolls to its foot: its last line is whole, clear of the row along the window’s foot', foot.over > 0 && Math.abs(foot.at - foot.over) <= 1 && foot.lastFoot <= foot.colFoot - 16 && foot.colFoot <= foot.rail + 1, JSON.stringify(foot))
  check('nothing went wrong on the way', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ---- On a light desk: Apple's button is black, and a press on it reaches us though it goes no further than Apple's element
  t = await openAt(browser, 'light')
  p = t.page
  f = t.f
  await A.buy(f)
  await p.waitForTimeout(500)
  row = await rowOf(f)
  check('on a light desk the two are the same: one line, filling the row; Apple’s is black, type plain, and “Pay with card” is not black', filling(row) && row.ways[0].apple && row.ways[0].type === 'plain' && row.ways[0].style === 'black' && row.ways[1].ground !== 'rgb(0, 0, 0)', JSON.stringify(row.ways))
  const box = await f.locator('.ui-own__pay .pay-apple').boundingBox()
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await p.waitForTimeout(250)
  row = await rowOf(f)
  check('a press in the middle of Apple’s button reaches us (Apple’s element, as the stand-in for it does, lets no click go past it): the two ways give way, in the same row, to a quiet line and a spinner, “Paying with Apple Pay…”', row.paysLine === 'Paying with Apple Pay…' && (await f.locator('.ui-own__pay .pay-paying .pay-spin').count()) === 1 && (await f.locator('.ui-check').count()) === 0, JSON.stringify(row))
  await f.locator('.ui-check').waitFor({ timeout: 20000 })
  await p.waitForTimeout(900)
  receipt = await receiptOf(f)
  check('…and after a moment, as a wallet’s sheet would take, “It’s yours.”, once, sent to the address the demo’s wallet gives, with nothing of Apple’s sheet drawn', receipt.checks === 1 && receipt.heads.join() === 'It’s yours.' && (await ordersIn(f)) === 1 && /Ship to \| Sample Member, San Francisco/.test(receipt.said), receipt.said.slice(0, 300))
  check('nothing went wrong on the way', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ---- With the keyboard, and less motion asked for: Return on Apple's button; and a window the browser will not open
  t = await openAt(browser, 'dark', { reducedMotion: true })
  p = t.page
  f = t.f
  await f.locator('.ui-own__face .ui-btn').focus()
  await p.keyboard.press('Enter')
  await p.waitForTimeout(80)
  const still = await f.locator('.ui-own--turns').evaluate((el) => ({ d: getComputedStyle(el.querySelector('.ui-own__pay')).transitionDuration, t: getComputedStyle(el.querySelector('.ui-own__pay')).transform, o: getComputedStyle(el.querySelector('.ui-own__pay')).opacity }))
  row = await rowOf(f)
  check('where less motion is asked for, Return on Own gives way to the two ways at once, with no slide, and the keyboard is on Apple Pay', row.paying && /^0s/.test(still.d) && still.t === 'none' && still.o === '1' && row.keyboard === 'Pay with Apple Pay', JSON.stringify({ still, keyboard: row.keyboard }))
  await spyOnOpen(f)
  await f.locator('body').evaluate(() => (window.__refuse = true))
  await f.locator('.ui-own__pay .pay-by-card').click()
  await f.locator('.pay-waiting[data-at="blocked"]').waitFor({ timeout: 10000 })
  co = await f.locator('.ui-col.co').evaluate(A.checkout)
  check('where the browser will not open the window, the column says so, with a button that opens it, and Cancel', co.heading === 'Complete on Stripe' && co.waits === 'Your browser didn’t open the window to pay in. | Open the window | Cancel', co.waits)
  await f.locator('.pay-cancel').click()
  await p.waitForTimeout(400)
  await f.locator('.ui-own__pay .pay-apple').focus()
  await p.keyboard.press('Enter')
  await f.locator('.ui-check').waitFor({ timeout: 20000 })
  check('Return on Apple’s button pays, as a press does', (await receiptOf(f)).heads.join() === 'It’s yours.')
  await t.ctx.close()

  // ---- Apple's script cannot be had: a button of its shape and colour, saying "Apple Pay"
  for (const look of ['dark', 'light']) {
    t = await openAt(browser, look, { applePay: 'down' })
    p = t.page
    f = t.f
    await A.buy(f)
    await f.locator('.ui-own__pay .pay-apple[data-is="words"]').waitFor({ timeout: 20000 })
    await p.waitForTimeout(500)
    row = await rowOf(f)
    const dark = look === 'dark'
    check(`where Apple’s script cannot be had (${look} desk), Apple Pay is a button of the same shape, ${dark ? 'white with black' : 'black with white'} words, “Apple Pay”, named “Pay with Apple Pay”, with no mark drawn, beside “Pay with card” and filling the row with it`, filling(row) && !row.ways[0].apple && row.ways[0].words === 'Apple Pay' && row.ways[0].says === 'Pay with Apple Pay' && row.ways[0].ground === (dark ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)') && row.ways[0].ink === (dark ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)') && (await f.locator('.ui-own__pay .pay-apple svg, .ui-own__pay .pay-apple img').count()) === 0, JSON.stringify(row.ways))
    await f.locator('.ui-own__pay .pay-apple').click()
    await f.locator('.ui-check').waitFor({ timeout: 20000 })
    check(`…and pressed (${look}), it pays as Apple’s does`, (await receiptOf(f)).heads.join() === 'It’s yours.')
    await t.ctx.close()
  }

  // ---- A book of Shrug's, set out as a piece is: a pre-order, and one in stock
  const bookOf = (f) => f.locator('section.ui-col').first().evaluate((col) => { const c = col.getBoundingClientRect(); const r = (s) => col.querySelector(s)?.getBoundingClientRect() ?? null; const rowBox = r('.ui-own--turns'); const words = r('.ui-name .ui-said'); return { said: col.innerText.replace(/\s*\n\s*/g, ' | '), parts: [...col.children].map((el) => el.className.split(' ')[0]).join(' > '), picker: col.querySelectorAll('.ui-qty, .ui-card.rows, .co-total').length, words: words ? Math.round(words.right) : null, wordsMax: col.querySelector('.ui-name .ui-said') ? getComputedStyle(col.querySelector('.ui-name .ui-said')).maxWidth : null, rowRight: rowBox ? Math.round(rowBox.right) : null, rowWide: rowBox ? Math.round(rowBox.width) : null, measure: getComputedStyle(col).getPropertyValue('--ui-measure').trim(), inSight: !!rowBox && rowBox.bottom <= c.bottom + 1 && rowBox.top >= c.top - 1, over: col.scrollHeight - col.clientHeight } })
  t = await openAt(browser, 'dark', { at: 'open=books&at=in-plain-sight', app: 'books' })
  p = t.page
  f = t.f
  let book = await bookOf(f)
  row = await rowOf(f)
  check('a book of Shrug’s to be pre-ordered is its tag, its name, its words and Own’s row, and nothing else: no quantity, no table of price, shipping and total, no line of its own for when it ships', book.said === 'Pre-order | In Plain Sight | A book exploring the founders and companies pushing boundaries in tech, culture and beyond: the people building what comes next, in plain sight. | $60 · Ships in 2–3 weeks | Pre-order' && book.picker === 0, JSON.stringify(book))
  check('its row says what will be paid, the book and its shipping, $60, and when it ships, in Own’s type and greys, with “Pre-order” on the plain white button', row.face.says === '$60 · Ships in 2–3 weeks' && row.face.button === 'Pre-order' && row.face.plain, JSON.stringify(row.face))
  check('its words and its row end on the page’s one measure, as a piece’s do', book.measure === '388px' && book.rowWide === 388 && book.wordsMax === 'min(100%, 388px)' && book.words <= book.rowRight, JSON.stringify(book))
  check('the whole of it is in sight in Read’s window as it opens, the row and its button too: nothing to scroll', book.inSight && book.over <= 1, JSON.stringify(book))
  await A.buy(f)
  await p.waitForTimeout(500)
  row = await rowOf(f)
  check('“Pre-order” turns its row into the two ways, as Own does', row.paying && filling(row) && row.keyboard === 'Pay with Apple Pay', JSON.stringify(row))
  win = await A.byCard(f)
  await win.locator('.sx .ui-btn').waitFor({ timeout: 15000 })
  const bookWin = await win.evaluate(() => ({ name: document.querySelector('.sx-what h1')?.textContent, sub: document.querySelector('.sx-names .t-2')?.textContent ?? null, picture: !!document.querySelector('.sx-what .ui-thumb img'), pay: document.querySelector('.sx .ui-btn')?.textContent.trim() }))
  check('Stripe’s page for it (its stand-in) shows the book’s picture and name, and is for $60', bookWin.name === 'In Plain Sight' && bookWin.sub === null && bookWin.picture && bookWin.pay === 'Pay $60', JSON.stringify(bookWin))
  await f.locator('.pay-cancel').click()
  await p.waitForTimeout(400)
  // the smallest window: the row is reached by scrolling to the column's foot
  const grip2 = await p.evaluate(() => { const g = document.querySelector('.wf[data-app="books"] .wf__grip[data-edge="se"]')?.getBoundingClientRect(); return g ? { x: g.left + g.width / 2, y: g.top + g.height / 2 } : null })
  await p.keyboard.press('Escape')
  await p.mouse.move(grip2.x, grip2.y)
  await p.mouse.down()
  await p.mouse.move(grip2.x - 600, grip2.y - 500, { steps: 8 })
  await p.mouse.up()
  await p.waitForTimeout(600)
  await f.locator('section.ui-col').first().evaluate((col) => col.scrollTo({ top: col.scrollHeight }))
  await p.waitForTimeout(300)
  book = await bookOf(f)
  check('in Read’s smallest window its row is whole at the column’s foot, scrolled to where it must be', book.inSight, JSON.stringify(book))
  check('nothing went wrong on the way (a book)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()
  t = await openAt(browser, 'light', { at: 'open=books&at=chromatic', app: 'books' })
  f = t.f
  book = await bookOf(f)
  row = await rowOf(f)
  check('a book in stock (Chromatic) is the same: its name, its words and the row, “$45 · Available now”, with “Buy” on the plain button (on a light desk, the same button turned over); no picker and no table', /^Chromatic \| .+ \| \$45 · Available now \| Buy$/.test(book.said) && book.picker === 0 && row.face.button === 'Buy' && row.face.plain, book.said)
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
