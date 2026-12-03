// The cart, which is the checkout (store/src/Cart.tsx, store/src/cart.ts, the cart's state in src/apps/MyVip.tsx;
// Dom's third list of 2 Dec): "Commerce should now happen exclusively in the VIP app. Keep existing pages as they
// are, but clicking 'Own' or 'Buy' adds it to cart within the VIP app. This should automatically open the VIP app
// 'cart', which is a simple, reskinned version of Stripe checkout… This bypasses the 'enter your email' stage of the
// VIP app, and auto selects the email address as part of the checkout experience. Make sure we're copying the fields
// from Stripe checkout exactly. Once checkout is completed, they can then return to the VIP experience 'Go to my VIP'
// which is viewing as the email they just gave us." / "Remove 'Nothing was taken.' after 'The payment wasn’t
// completed.'" / "If payment wasn't completed and I go back/forward, it should reset the view."
//
// (The file keeps its name, from when it held Stripe's hosted page in a window of its own: the cart replaced it.)
// What it holds:
// - each kind of page's button (a piece in Own, a book of Shrug's in Read, ModRetro's Chromatic book, a chair in WS,
//   a piece's page inside .VIP) puts its thing in the cart and opens .VIP, in front, on the cart, with nobody known,
//   the page behind left as it was; and nothing on a product's page turns into ways to pay any more;
// - things from different stores in one cart, a Qty changed, one removed, and the sums;
// - the form's fields in Stripe's order, with Stripe's labels, placeholders and groups (`FORM`, below: a change to it
//   is a deliberate one), dark and light; the one button asleep until the form is whole; Stripe's test card in it,
//   typed over, and nothing of a card in any storage after paying; no Link, no "Save my information", no Stripe mark;
// - Pay, and Apple Pay, each to one receipt for the whole cart, the cart empty after, and "Go to my VIP" viewing as
//   the address that paid; Email begun with an address .VIP knows;
// - the cart's button in .VIP's bar, with how many; an old message gone after leaving the cart and coming back; no
//   "Nothing was taken." anywhere; the cart kept over closing .VIP, which opens again at its beginning; axe.
// The checks never reach Apple or Stripe: Apple's script is the checks' stand-in for it (lib.cjs, `APPLE_PAY`).
//   node stripe-checkout.cjs http://127.0.0.1:4312/
const A = require('./lib.cjs')
const path = require('path')
const BASE = process.argv[2] || A.BASE
const AXE = (() => {
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', 'axe', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail && !ok ? `  (${detail})` : ''}`)
}

/** The cart's form, as Stripe Checkout sets it out for a posted thing paid by card: each field's name (as the page
 * names it), what it is to a reader, its placeholder (none for a select: what it begins on), and which group it is in
 * (fields of one group share one rounded box). Held here, so that a change to the form is a deliberate one. */
const FORM = [
  ['email', 'Email', 'email@example.com', 'email'],
  ['name', 'Full name', 'Full name', 'address'],
  ['country', 'Country or region', null, 'address'],
  ['address-line1', 'Address', 'Address', 'address'],
  ['address-line2', 'Address line 2', 'Address line 2', 'address'],
  ['city', 'City', 'City', 'address'],
  ['postal-code', 'ZIP', 'ZIP', 'address'],
  ['state', 'State', null, 'address'],
  ['cardnumber', 'Card number', '1234 1234 1234 1234', 'card'],
  ['exp-date', 'Expiration date', 'MM / YY', 'card'],
  ['cvc', 'Security code', 'CVC', 'card'],
]
/** The headings and labels over the form's groups, in their order. */
const HEADS = ['Shipping information', 'Email', 'Shipping address', 'Payment details', 'Card information']
/** …and where the billing is not the shipping: the card's holder, and the billing country and ZIP. */
const BILLING = [
  ['ccname', 'Cardholder name', 'Full name on card'],
  ['billing-country', 'Country or region', null],
  ['billing-postal-code', 'ZIP', 'ZIP'],
]

const VIP = '.wf[data-app="myvip"]'
/** The desk, light or dark, opened at an address (`at`), with whatever the session already says. */
async function desk(browser, look, at, before) {
  const t = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, goto: false }))
  await t.page.addInitScript((look) => localStorage.setItem('shrug:appearance.v1', look), look)
  if (before) await t.page.addInitScript(before)
  await t.page.goto(BASE + `?still&empty&${at}`, { waitUntil: 'load', timeout: 90000 })
  return t
}
/** Goes to another address on the same desk (the cart, kept in this browser, is kept). */
const goTo = async (t, at) => {
  await t.page.goto(BASE + `?still&empty&${at}`, { waitUntil: 'load', timeout: 90000 })
}
const frameOf = (p, app, inside = 'iframe.storewin__frame') => p.frameLocator(`.wf[data-app="${app}"] ${inside}`)
/** Which window is in front, and the desk's address. */
const front = (p) => p.evaluate(() => ({ app: document.querySelector('.wf[data-active]')?.getAttribute('data-app') ?? null, at: location.search }))
/** .VIP's bar: the way back, the cart's button and what it says, "Viewing as", and the face it is on. */
const barOf = (p) =>
  p.evaluate((W) => {
    const w = document.querySelector(W)
    const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : null)
    return { face: w?.querySelector('.myvip')?.getAttribute('data-face') ?? null, back: text(w?.querySelector('.mvbar .storeback')), cart: w?.querySelector('.mv-cart-btn')?.getAttribute('aria-label') ?? null, count: text(w?.querySelector('.mv-cart-btn')), as: text(w?.querySelector('.mv-as__who')), beside: (() => { const c = w?.querySelector('.mv-cart-btn'); const v = w?.querySelector('.mv-as'); return !!c && !!v && c.parentElement === v.closest('.mv-end') && c.getBoundingClientRect().right <= v.getBoundingClientRect().left })(), tab: text(w?.querySelector('[role=tab][aria-selected=true]')) }
  }, VIP)
const cartOf = (t) => A.cartOf(t.page)
const read = (t) => cartOf(t).locator('.cx').evaluate(A.checkout)
const inCart = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('shrug:cart.v1') ?? '[]'))
/** Everything kept in the browser's storages, the desk's and each frame's, as one text. */
const stored = (p) => p.evaluate(() => { const all = (s) => Object.keys(s).map((k) => `${k}=${s.getItem(k)}`).join('\n'); const frames = [...document.querySelectorAll('iframe')].map((f) => { try { return all(f.contentWindow.localStorage) + all(f.contentWindow.sessionStorage) } catch { return '' } }); return [all(localStorage), all(sessionStorage), ...frames].join('\n') })
const axeIn = async (frame, name) => {
  await frame.addScriptTag({ path: AXE }).catch(() => {})
  const res = await frame.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`))
  check(`axe: ${name}`, res.length === 0, res.join(' | '))
}
const axeOn = async (p, name, scope) => {
  await p.addScriptTag({ path: AXE }).catch(() => {})
  const res = await p.evaluate(async (scope) => (await window.axe.run(document.querySelector(scope), { resultTypes: ['violations'] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`), scope)
  check(`axe: ${name}`, res.length === 0, res.join(' | '))
}
/** The cart's frame, once its page is there. */
const cartFrame = async (t) => {
  const page = t.page.frames().find((f) => f.url().includes('s=cart'))
  return page
}

;(async () => {
  const browser = await A.launch()

  // ---- Dark, nobody known: each kind of page's button
  let t = await desk(browser, 'dark', 'open=artstore&at=art-2-framed')
  let p = t.page
  const own = frameOf(p, 'store')
  await own.locator('.ui-own .ui-btn').first().waitFor({ timeout: 30000 })
  await p.waitForTimeout(900)
  let row = await own.locator('.ui-own').first().evaluate(A.row)
  check('a piece’s page is as it was: its price and how it stands, “Own” on the plain white button, and no way to pay in it', row.says === '$340 · Ships in 2–3 weeks' && row.button === 'Own' && row.plain && !row.pays, JSON.stringify(row))
  let cart = await A.buy(own)
  await p.waitForTimeout(700)
  let fr = await front(p)
  let bar = await barOf(p)
  let c = await read(t)
  check('Own puts the piece in the cart and opens .VIP in front, on its cart, at the desk’s address `?open=vip&at=cart`, with nobody known: no address asked first', fr.app === 'myvip' && /[?&]open=vip&at=cart$/.test(fr.at) && bar.face === 'cart' && (await p.locator(`${VIP} .mv-ask`).count()) === 0 && JSON.stringify(c.lines.map((l) => [l.name, l.which, l.qty, l.price])) === JSON.stringify([['Becoming Steve Jobs', 'Museum', 'Qty 1', '$340.00']]) && c.lines[0].picture, JSON.stringify({ fr, bar, lines: c.lines }))
  check('.VIP’s bar on the cart has its one way back, “‹ .VIP”', bar.back === 'Back to .VIP', JSON.stringify(bar))
  row = await own.locator('.ui-own').first().evaluate(A.row)
  check('the piece’s page behind is where it was, as it was: its row has not turned into anything', row.says === '$340 · Ships in 2–3 weeks' && row.button === 'Own' && !row.pays && (await own.locator('.pay-ways, .co-head').count()) === 0, JSON.stringify(row))
  check('with nobody known, Email begins empty', c.fields.find((f) => f.name === 'email')?.has === '', JSON.stringify(c.fields[0]))
  check('the cart is the page that pays: Stripe’s two columns, the summary at the left and the form at the right', c.columns === 'side by side', String(c.columns))
  // The form, in Stripe's order
  check('the form begins with Apple Pay, Apple’s plain button in a button of ours, as wide as the form, and then a hairline with “Or pay with card”', c.apple?.says === 'Pay with Apple Pay' && c.apple.type === 'plain' && c.apple.first && Math.abs(c.apple.wide - c.apple.formWide) <= 1 && c.or === 'Or pay with card', JSON.stringify({ apple: c.apple, or: c.or }))
  check('its headings and labels are Stripe’s, in Stripe’s order: Shipping information, Email, Shipping address, Payment details, Card information', JSON.stringify(c.heads) === JSON.stringify(HEADS), JSON.stringify(c.heads))
  const fields = c.fields.map((f) => [f.name, f.label, f.placeholder])
  check('its fields are Stripe’s, in Stripe’s order, with Stripe’s labels and placeholders (held in this check)', JSON.stringify(fields) === JSON.stringify(FORM.map(([n, l, ph]) => [n, l, ph])), JSON.stringify(fields))
  const box = (name) => c.fields.find((f) => f.name === name)?.box
  check('grouped as Stripe groups them: Email alone, the address in one box, the card in one box; ZIP beside State, and MM / YY beside CVC', FORM.every(([n, , , g]) => FORM.filter(([, , , h]) => h === g).every(([m]) => box(m) === box(n))) && new Set(['email', 'name', 'cardnumber'].map(box)).size === 3 && JSON.stringify(c.fields.find((f) => f.name === 'postal-code').beside) === '["postal-code","state"]' && JSON.stringify(c.fields.find((f) => f.name === 'exp-date').beside) === '["exp-date","cvc"]', JSON.stringify(c.fields.map((f) => [f.name, f.box])))
  check('Country or region is a list, the United States first; State a list of the states', c.fields.find((f) => f.name === 'country').first === 'United States' && c.fields.find((f) => f.name === 'country').has === 'United States' && c.fields.find((f) => f.name === 'state').first === 'Alabama', JSON.stringify(c.fields.filter((f) => !f.placeholder)))
  check('the card begins with Stripe’s public test card, and the browser is asked to remember none of it', c.fields.find((f) => f.name === 'cardnumber').has === '4242 4242 4242 4242' && /^12 \/ \d\d$/.test(c.fields.find((f) => f.name === 'exp-date').has) && c.fields.find((f) => f.name === 'cvc').has === '123' && ['cardnumber', 'exp-date', 'cvc'].every((n) => c.fields.find((f) => f.name === n).remembers === 'off'), JSON.stringify(c.fields.slice(-3)))
  check('“Billing info is same as shipping”, checked', c.same?.says === 'Billing info is same as shipping' && c.same.checked, JSON.stringify(c.same))
  check('one button, “Pay $340.00”, asleep while the form is not whole; under it, quietly, that the demo charges nothing and keeps no card', c.button?.says === 'Pay $340.00' && c.button.asleep && c.demo === 'Demo: nothing is charged, and card details are not kept.', JSON.stringify({ button: c.button, demo: c.demo }))
  check('it is Shrug’s page: no Link, no “Save my information”, no “Powered by Stripe”, nothing of Stripe’s own', !c.marks && !c.stripe, '')
  await cart.locator('.cx-check input').uncheck()
  c = await read(t)
  check('unchecked, the billing is asked as Stripe asks it: Cardholder name (“Full name on card”), and Country or region with ZIP', JSON.stringify(c.fields.slice(-3).map((f) => [f.name, f.label, f.placeholder])) === JSON.stringify(BILLING) && c.heads.includes('Cardholder name'), JSON.stringify(c.fields.slice(-3)))
  await cart.locator('.cx-check input').check()
  await axeIn(await cartFrame(t), 'the cart, dark, a piece in it, nothing typed')
  await axeOn(p, '.VIP’s window on the cart, dark', VIP)

  // A book of Shrug's in Read (a pre-order), ModRetro's Chromatic book, and a chair in WS: each into the same cart
  await goTo(t, 'open=books&at=in-plain-sight')
  const read_ = frameOf(p, 'books')
  await read_.locator('.ui-own .ui-btn').first().waitFor({ timeout: 30000 })
  row = await read_.locator('.ui-own').first().evaluate(A.row)
  cart = await A.buy(read_)
  fr = await front(p)
  c = await read(t)
  check('a book of Shrug’s in Read: Pre-order puts it in the same cart, with the piece from Own, and opens .VIP on it', row.button === 'Pre-order' && !row.pays && fr.app === 'myvip' && c.lines.map((l) => l.name).join(' | ') === 'Becoming Steve Jobs | In Plain Sight', JSON.stringify({ row, lines: c.lines }))
  await goTo(t, 'open=modretro')
  await p.locator('.wf[data-app="modretro"] .md-tile[data-ware="book"]').click()
  const md = frameOf(p, 'modretro')
  await md.locator('.ui-own .ui-btn').first().waitFor({ timeout: 30000 })
  row = await md.locator('.ui-own').first().evaluate(A.row)
  cart = await A.buy(md)
  fr = await front(p)
  c = await read(t)
  check('ModRetro’s Chromatic book: Buy puts it in the cart, and opens .VIP on it', row.button === 'Buy' && fr.app === 'myvip' && c.lines.map((l) => l.name).join(' | ') === 'Becoming Steve Jobs | In Plain Sight | Chromatic', JSON.stringify({ row, lines: c.lines.map((l) => l.name) }))
  await goTo(t, 'open=workspace&at=chair-scuderia-red')
  const ws = frameOf(p, 'workspace', '.wx-buy iframe')
  await ws.locator('.ui-own .ui-btn').first().waitFor({ timeout: 30000 })
  row = await ws.locator('.ui-own').first().evaluate(A.row)
  cart = await A.buy(ws)
  fr = await front(p)
  c = await read(t)
  check('a chair in WS: Buy puts it in the cart (at its price for a visitor, its MSRP), and opens .VIP on it', row.button === 'Buy' && !row.pays && fr.app === 'myvip' && c.lines.at(-1)?.name === 'Workspace, Scuderia Red' && c.lines.at(-1)?.price === '$1,300.00', JSON.stringify({ row, line: c.lines.at(-1) }))
  check('four things from four places in one cart, each with its picture and its price ($340, $55, $40, $1,300); Subtotal, Shipping and Total due add them up, the total stronger', c.lines.length === 4 && c.lines.every((l) => l.picture) && c.sums.Subtotal === '$1,735.00' && c.sums.Shipping === '$80.00' && c.sums['Total due'] === '$1,815.00' && c.totalStronger && c.button.says === 'Pay $1,815.00', JSON.stringify({ lines: c.lines.map((l) => [l.name, l.price]), sums: c.sums }))
  // Qty: a book can be had several at once; one taken out
  await cart.locator('.cx-line', { hasText: 'In Plain Sight' }).locator('button[aria-label^="One more"]').click()
  await p.waitForTimeout(300)
  c = await read(t)
  const plain = c.lines.find((l) => l.name === 'In Plain Sight')
  check('“+” on a book makes it Qty 2, at twice its price, and the sums follow; a piece’s “+” and a chair’s are awake too', plain.qty === 'Qty 2' && plain.price === '$110.00' && c.sums.Subtotal === '$1,790.00' && c.sums['Total due'] === '$1,870.00' && c.lines[0].more && c.lines.at(-1).more && (await inCart(p)).find((l) => l.product === 'in-plain-sight')?.count === 2, JSON.stringify({ plain, sums: c.sums }))
  // (Dom, 3 Dec, of a piece's line in the cart: "Quantity should be editable here". A piece, and a chair, can be had
  // several at once: the pieces are posted together, and each chair is sent on its own: store/shared/rules.ts, `ordersMany`)
  await cart.locator('.cx-line', { hasText: 'Becoming Steve Jobs' }).locator('button[aria-label^="One more"]').click()
  await p.waitForTimeout(300)
  c = await read(t)
  const piece = c.lines[0]
  check('“+” on a piece makes it Qty 2, at twice its price ($680), and the sums follow; what it costs to send does not change', piece.qty === 'Qty 2' && piece.price === '$680.00' && piece.fewer && c.sums.Subtotal === '$2,130.00' && c.sums.Shipping === '$80.00' && c.sums['Total due'] === '$2,210.00' && (await inCart(p))[0]?.count === 2, JSON.stringify({ piece, sums: c.sums }))
  await cart.locator('.cx-line', { hasText: 'Becoming Steve Jobs' }).locator('button[aria-label^="One fewer"]').click()
  await cart.locator('.cx-line', { hasText: 'Workspace' }).locator('button[aria-label^="One more"]').click()
  await p.waitForTimeout(300)
  c = await read(t)
  const seat = c.lines.at(-1)
  check('“−” takes the piece back to one; “+” on a chair makes it Qty 2 at twice its price ($2,600), and each chair’s shipping is charged ($80 becomes $150)', c.lines[0].qty === 'Qty 1' && c.lines[0].price === '$340.00' && !c.lines[0].fewer && seat.qty === 'Qty 2' && seat.price === '$2,600.00' && c.sums.Subtotal === '$3,090.00' && c.sums.Shipping === '$150.00' && c.sums['Total due'] === '$3,240.00', JSON.stringify({ first: c.lines[0], seat, sums: c.sums }))
  await cart.locator('.cx-line', { hasText: 'Workspace' }).locator('button[aria-label^="One fewer"]').click()
  await p.waitForTimeout(300)
  await cart.locator('.cx-line', { hasText: 'Chromatic' }).locator('.cx-remove').click()
  await cart.locator('.cx-line', { hasText: 'Workspace' }).locator('.cx-remove').click()
  await p.waitForTimeout(300)
  c = await read(t)
  bar = await barOf(p)
  check('Remove takes a line out, and the sums follow it: Becoming Steve Jobs at $340 and two of In Plain Sight at $110, $5 to send, $455 due', c.lines.map((l) => l.name).join(' | ') === 'Becoming Steve Jobs | In Plain Sight' && c.sums.Subtotal === '$450.00' && c.sums.Shipping === '$5.00' && c.sums['Total due'] === '$455.00' && (await inCart(p)).length === 2, JSON.stringify(c.sums))
  // The cart's button, in the bar, while there is anything in the cart: on the pane (nobody known), and back again
  await cart.locator('body').evaluate(() => 0)
  await p.locator(`${VIP} .mvbar .storeback`).click()
  await p.waitForTimeout(500)
  bar = await barOf(p)
  check('“‹ .VIP” leads to where .VIP otherwise is (for nobody known, its pane), and the bar has the cart’s button there, with how many things are in it: 3', bar.face === 'ask' && bar.cart === 'Cart, 3 items' && bar.count === '3', JSON.stringify(bar))
  await p.locator(`${VIP} .mv-cart-btn`).click()
  await cart.locator('.cx-line').first().waitFor({ timeout: 20000 })
  check('the cart’s button opens the cart', (await barOf(p)).face === 'cart', '')
  // Asleep until whole, the test card typed over, and paid
  await cart.locator('input[name="email"]').fill('payer@example.test')
  await p.waitForTimeout(150)
  const sleeping = (await read(t)).button.asleep
  await A.address(cart)
  await p.waitForTimeout(150)
  const awake = !(await read(t)).button.asleep
  await cart.locator('input[name="cardnumber"]').fill('4000 12')
  await p.waitForTimeout(150)
  const typedOver = (await read(t)).button.asleep
  await cart.locator('input[name="cardnumber"]').fill('5555555555554444')
  await p.waitForTimeout(150)
  c = await read(t)
  check('the button sleeps until the form is whole (an email alone is not enough; with the address it wakes), and sleeps again while the card cannot be a card; the test card can be typed over', sleeping && awake && typedOver && !c.button.asleep && c.fields.find((f) => f.name === 'cardnumber').has === '5555 5555 5555 4444', JSON.stringify({ sleeping, awake, typedOver, button: c.button }))
  await axeIn(await cartFrame(t), 'the cart, dark, two things in it, the form whole')
  await cart.locator('.cx-go').click()
  await cart.locator('.cx-done').waitFor({ timeout: 20000 })
  await p.waitForTimeout(500)
  c = await read(t)
  check('Pay: one receipt for the whole cart, “It’s yours.”, each thing and what was paid, where it ships, and the one button, “Go to my VIP”', c.receipt?.head === 'It’s yours.' && c.receipt.rows.slice(0, 2).map((r) => r.join(' ')).join(' | ') === 'Becoming Steve Jobs, Museum $340.00 | In Plain Sight, Quantity: 2 $115.00' && c.receipt.rows.some(([k, v]) => k === 'Paid' && v === '$455.00') && c.receipt.rows.some(([k, v]) => k === 'Ship to' && v === 'Riley Chen, San Francisco') && JSON.stringify(c.receipt.buttons) === '["Go to my VIP"]' && (await cart.locator('.cx-check, .ui-check').count()) === 1, JSON.stringify(c.receipt))
  const orders = await p.evaluate(() => JSON.parse(localStorage.getItem('shrugdemo.store.v3') ?? '{}').orders ?? [])
  check('the demo placed an order for each line, and the cart is empty', orders.length === 2 && (await inCart(p)).length === 0 && (await barOf(p)).cart === null, JSON.stringify(orders.map((o) => o.productName)))
  const kept = await stored(p)
  check('nothing of the card is in any of the browser’s storages after paying, the desk’s or a frame’s', !/4242|5555 ?5555|4444|\b123\b/.test(kept.replace(/"ts":\d+|\d{10,}/g, '')), kept.match(/.{0,40}(4242|5555|4444).{0,40}/)?.[0])
  await axeIn(await cartFrame(t), 'the receipt, dark')
  await cart.locator('.cx-vip').click()
  await p.waitForTimeout(1200)
  bar = await barOf(p)
  fr = await front(p)
  check('“Go to my VIP” is .VIP on its Read part, viewing as the address that paid (their payment made them an account, and they are logged in to it)', fr.app === 'myvip' && bar.face === 'store' && bar.tab === 'Read' && bar.as === 'payer@example.test', JSON.stringify({ fr, bar }))
  check('nothing went wrong on the way (dark)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ---- Light, someone who gave .VIP an address: a piece's page inside .VIP, an error, leaving and coming back,
  // closing .VIP, and Apple Pay
  // (an address is given on .VIP's pane, in this page's life: none is kept over a load since 2 Dec, "Hard refresh
  // should clear who I'm viewing as". The piece the address named opens once one is given: the welcome that stood
  // over it went on 3 Dec)
  t = await desk(browser, 'light', 'open=vip&at=art-2')
  p = t.page
  await p.locator(`${VIP} .mv-ask input`).first().waitFor({ timeout: 30000 })
  await p.locator(`${VIP} .mv-ask input`).first().fill('sam@example.com')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(300)
  const inside = p.frameLocator(`${VIP} .mv-inside iframe.storewin__frame`)
  await inside.locator('.ui-slide__thumb').waitFor({ timeout: 30000 })
  await A.slideTo(inside, 'Acrylic')
  cart = await A.buy(inside)
  await p.waitForTimeout(600)
  c = await read(t)
  bar = await barOf(p)
  check('a piece’s page inside .VIP: Own puts it in the cart, and .VIP turns to its cart', bar.face === 'cart' && c.lines.map((l) => `${l.name} ${l.which} ${l.price}`).join() === 'Becoming Steve Jobs Acrylic $150.00', JSON.stringify(c.lines))
  // (Dom, 3 Dec: "The email shouldn't be taken from viewing as - again as it may not be theirs, so just keep this field
  // empty". Until then Email began with the address .VIP was given)
  check('Email begins empty for someone not logged in, whoever .VIP is viewing as: the address given to it is not put in it', c.fields.find((f) => f.name === 'email').has === '' && (await barOf(p)).face === 'cart', JSON.stringify(c.fields.find((f) => f.name === 'email')))
  await cart.locator('input[name="email"]').fill('sam@example.com')
  check('light: the form on white, its one button near-black (the plain button turned over) once it is whole, dark words on pale fields', c.button.asleep && /rgb\(232, 232, 237\)/.test(c.button.ground), JSON.stringify(c.button))
  await A.address(cart, { name: 'Sam Example' })
  await p.waitForTimeout(200)
  c = await read(t)
  check('…and awake, near-black with white words', !c.button.asleep && c.button.ground === 'rgb(20, 20, 20)' && c.button.ink === 'rgb(255, 255, 255)', JSON.stringify(c.button))
  await axeIn(await cartFrame(t), 'the cart, light')
  // The payment does not go through (the demo's "declined"): one plain line under the button
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shrugdemo.store.v3') ?? '{}'); localStorage.setItem('shrugdemo.store.v3', JSON.stringify({ orders: [], left: {}, shipTos: {}, ...s, scene: 'declined' })) })
  await cart.locator('.cx-go').click()
  await cart.locator('.cx-said').waitFor({ timeout: 20000 })
  c = await read(t)
  check('a payment that does not go through says so under the button, “The payment wasn’t completed.”, and no more; the lines stay', c.said === 'The payment wasn’t completed.' && c.lines.length === 1, JSON.stringify({ said: c.said }))
  await axeIn(await cartFrame(t), 'the cart, light, with the payment not completed')
  // Back to .VIP, and to the cart again by its button: fresh, with no old message
  await p.locator(`${VIP} .mvbar .storeback`).click()
  await p.waitForTimeout(600)
  bar = await barOf(p)
  check('“‹ .VIP” leads back to the piece’s page inside .VIP, where they came from', bar.face === 'thing', JSON.stringify(bar))
  await p.locator(`${VIP} .mvbar .storeback`).click()
  await p.waitForTimeout(800)
  bar = await barOf(p)
  check('on .VIP’s store, the cart’s button is beside “Viewing as”, with how many: 1', bar.face === 'store' && bar.cart === 'Cart, 1 item' && bar.count === '1' && bar.beside && bar.as === 'sam@example.com', JSON.stringify(bar))
  await axeOn(p, '.VIP’s bar with the cart’s button, light', VIP)
  await p.locator(`${VIP} .mv-cart-btn`).click()
  await cart.locator('.cx-line').first().waitFor({ timeout: 20000 })
  c = await read(t)
  check('come back to, the cart is fresh: no old message, nothing half done; its line is kept, and Email is empty again', c.said === null && c.lines.length === 1 && c.button.asleep && c.fields.find((f) => f.name === 'email').has === '', JSON.stringify({ said: c.said, button: c.button }))
  // Closed with its red light, .VIP opens again at its beginning; the cart is kept
  await p.locator(`${VIP} button[aria-label^="Close"]`).click({ force: true })
  await p.waitForTimeout(600)
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await p.waitForSelector(`${VIP}[data-open]`, { timeout: 20000 })
  await p.waitForTimeout(1200)
  bar = await barOf(p)
  check('closed and opened again, .VIP opens at its beginning (its store, viewing as the address it was given), not on the cart; the cart is kept, and its button says so', bar.face === 'store' && bar.cart === 'Cart, 1 item' && (await inCart(p)).length === 1, JSON.stringify(bar))
  const anywhere = await p.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll('iframe')].map((f) => { try { return f.contentDocument.body.innerText } catch { return '' } })].join(' '))
  check('“Nothing was taken.” is nowhere', !/Nothing was taken/.test(anywhere), '')
  // Apple Pay: a moment, then the receipt, with the address typed in Email
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shrugdemo.store.v3') ?? '{}'); localStorage.setItem('shrugdemo.store.v3', JSON.stringify({ ...s, scene: 'normal' })) })
  await p.locator(`${VIP} .mv-cart-btn`).click()
  await cart.locator('.cx-line').first().waitFor({ timeout: 20000 })
  // (Dom, 3 Dec: "Sample member is shown after checking out on a product - instead we should take the first/second
  // name they added during checkout": the demo's wallet takes the name typed in the form, and its sample person's
  // only where none was typed)
  await cart.locator('input[name="email"]').fill('sam.paid@example.com')
  await cart.locator('.cx-pay input[name="name"]').fill('Sam Example')
  await cart.locator('.cx-pay .pay-apple').click()
  await p.waitForTimeout(250)
  const moment = (await read(t)).paying
  await cart.locator('.cx-done').waitFor({ timeout: 20000 })
  c = await read(t)
  check('Apple Pay: “Paying with Apple Pay…” for a moment, then one receipt, “It’s yours.”, its receipt to the address typed in Email; the cart empty', moment === 'Paying with Apple Pay…' && c.receipt?.head === 'It’s yours.' && /sam\.paid@example\.com/.test(c.receipt.words) && (await inCart(p)).length === 0 && JSON.stringify(c.receipt.buttons) === '["Go to my VIP"]', JSON.stringify({ moment, receipt: c.receipt }))
  await cart.locator('.cx-vip').click()
  await p.waitForTimeout(1200)
  bar = await barOf(p)
  check('“Go to my VIP”: .VIP on Read, viewing as the address that paid', bar.face === 'store' && bar.tab === 'Read' && bar.as === 'sam.paid@example.com' && bar.cart === null, JSON.stringify(bar))
  const paidAs = await p.evaluate(() => JSON.parse(localStorage.getItem('shrugdemo.v1') ?? '{}').session ?? null)
  check('the account the demo’s Apple Pay made is under the name typed in the form and the address typed in Email, not its sample person’s', paidAs?.member?.name === 'Sam Example' && paidAs?.email === 'sam.paid@example.com' && /Sam/.test(await p.locator('.menubar__login').innerText()) && !/Sample/.test(await p.locator('.menubar__login').innerText()), JSON.stringify({ name: paidAs?.member?.name, email: paidAs?.email }))
  // Someone logged in now, they can still reset the view (Dom, 3 Dec: "I should be able to reset this view, even when
  // logged in"): the pane again, and they are still logged in
  await p.locator(`${VIP} button.mv-as`).click()
  await p.locator(`${VIP} .mv-pop__way`, { hasText: 'Reset View' }).click()
  await p.locator(`${VIP} .mv-ask input`).first().waitFor({ timeout: 10000 })
  check('logged in by their payment, “Reset View” is still theirs: the pane again, and they are still logged in', (await barOf(p)).face === 'ask' && /Sam/.test(await p.locator('.menubar__login').innerText()), JSON.stringify(await barOf(p)))
  check('nothing went wrong on the way (light)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ---- A book's copies (its slider, since Dom's third list of 2 Dec; store-window.cjs holds the slider itself): the
  // count goes into the cart with the book, at the sum its row said
  t = await desk(browser, 'dark', 'open=books&at=in-plain-sight')
  p = t.page
  const many = frameOf(p, 'books')
  await many.locator('.ui-slide__thumb').waitFor({ timeout: 30000 })
  await many.locator('.ui-slide__thumb').focus()
  for (let n = 1; n < 5; n++) { await many.locator('.ui-slide__thumb').press('ArrowRight'); await p.waitForTimeout(120) }
  row = await many.locator('.ui-own').first().evaluate(A.row)
  // (Dom, 3 Dec: "a standard quantity selection slider without any of the bottom labels (or top labels)". The row says
  // what is due and how many copies that is for; its words are whole)
  const rowWhole = await many.locator('.ui-own .ui-own__says').first().evaluate((says) => ({ whole: says.scrollWidth <= says.clientWidth + 1, each: !!says.closest('.ui-own').querySelector('.ui-own__each') }))
  check('its row at five copies says what is due and how many copies that is for, whole, and nothing more', /^\$[\d,.]+ · 5 copies$/.test(row.says ?? '') && rowWhole.whole && !rowWhole.each, JSON.stringify({ says: row.says, rowWhole }))
  cart = await A.buy(many)
  await p.waitForTimeout(500)
  c = await read(t)
  const rowSum = /^\$([\d,]+(?:\.\d\d)?)/.exec(row.says ?? '')?.[1] ?? ''
  const asDue = rowSum ? `$${rowSum.includes('.') ? rowSum : rowSum + '.00'}` : null
  check('a book at five copies on its slider: Pre-order puts five in the cart as one line, Qty 5, and what is due is the sum its row said (each copy at the lower price for five, its postage once)', row.button === 'Pre-order' && c.lines.length === 1 && c.lines[0].qty === 'Qty 5' && (await inCart(p))[0]?.count === 5 && !!asDue && c.sums['Total due'] === asDue, JSON.stringify({ row: row.says, line: c.lines[0], sums: c.sums }))
  await t.ctx.close()

  // ---- Empty, and narrow
  t = await desk(browser, 'dark', 'open=vip&at=cart')
  p = t.page
  await cartOf(t).locator('.cx').waitFor({ timeout: 30000 })
  c = await read(t)
  check('an empty cart says “Your cart is empty.” and has no form', c.empty === 'Your cart is empty.' && c.fields.length === 0 && c.button === null, JSON.stringify(c))
  await t.ctx.close()
  t = A.keeping(await A.open(browser, { device: 'iphone', base: BASE, goto: false }))
  p = t.page
  await p.goto(BASE + 'vip/store/', { waitUntil: 'load' })
  await p.evaluate(() => localStorage.setItem('shrug:cart.v1', JSON.stringify([{ product: 'art-2-framed', count: 1 }])))
  await p.goto(BASE + 'vip/store/?s=cart', { waitUntil: 'load' })
  await p.locator('.cx-line').first().waitFor({ timeout: 30000 })
  c = await p.locator('.cx').evaluate(A.checkout)
  check('where it is narrow (the store’s own page on a phone), it is one column, the summary first', c.columns === 'summary first' && c.lines.length === 1, String(c.columns))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
