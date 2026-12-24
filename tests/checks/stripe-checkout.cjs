// The cart, which is the checkout (store/src/Cart.tsx, store/src/cart.ts, the cart's state in src/apps/MyVip.tsx;
// Dom's third list of 2 Dec): "Commerce should now happen exclusively in the VIP app. Keep existing pages as they
// are, but clicking 'Own' or 'Buy' adds it to cart within the VIP app… which is a simple, reskinned version of Stripe
// checkout… Make sure we're copying the fields from Stripe checkout exactly. Once checkout is completed, they can then
// return to the VIP experience 'Go to my VIP'." / "Remove 'Nothing was taken.' after 'The payment wasn’t
// completed.'" / "If payment wasn't completed and I go back/forward, it should reset the view."
//
// Since Dom's notes of 8 Dec the button opens nothing ("If you add something to your cart from anywhere, a
// notification button pops up on the VIP app icon instead of opening the app"): the cart is .VIP's one page while
// there is anything in it, and "Check out takes you to the previously designed right side of the page (with checkout
// information)", the form, as a step of its own. (myvip.cjs holds the count on the icon and the cart page's parts.)
//
// (The file keeps its name, from when it held Stripe's hosted page in a window of its own: the cart replaced it.)
// What it holds:
// - each kind of page's button (a piece in Own, a book of Shrug's in Read, ModRetro's Chromatic book, a chair in WS)
//   puts its thing in the cart and opens nothing, the page behind left as it was; .VIP, opened from its icon, is the
//   cart; and nothing on a product's page turns into ways to pay any more;
// - things from different stores in one cart, a Qty changed, one removed, and the sums;
// - Check Out's form: its fields in Stripe's order, with Stripe's labels, placeholders and groups (`FORM`, below: a
//   change to it is a deliberate one), dark and light; the one button asleep until the form is whole; Stripe's test
//   card in it, typed over, and nothing of a card in any storage after paying; no Link, no "Save my information", no
//   Stripe mark; "‹ Cart" in .VIP's bar back to the cart;
// - Pay, and Apple Pay, each to one receipt for the whole cart, the cart empty after, and "Go to my VIP" what is theirs;
// - an old message gone after leaving the form and coming back; no "Nothing was taken." anywhere; the cart kept over
//   closing .VIP, which opens again on the cart page; axe.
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
/** .VIP's bar and window: the face it is on (welcome, cart, settings), the cart's step, the way back, Email or Code,
 * and the count on its icon in the Dock. */
const barOf = (p) =>
  p.evaluate((W) => {
    const w = document.querySelector(W)
    const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : null)
    return { face: w?.querySelector('.myvip')?.getAttribute('data-face') ?? null, step: w?.querySelector('.myvip')?.getAttribute('data-step') ?? null, back: text(w?.querySelector('.mvbar .storeback')), eoc: text(w?.querySelector('.mv-eoc')), count: text(document.querySelector('.dock [data-dock-app="myvip"] .dock__badge')) }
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
  await own.locator('.ui-own .ui-btn').first().click()
  await p.waitForSelector('.dock [data-dock-app="myvip"] .dock__badge', { timeout: 10000 })
  let fr = await front(p)
  check('Own puts the piece in the cart and opens nothing: Own stays in front, and .VIP’s icon counts it', fr.app === 'store' && (await p.locator(`${VIP}[data-open]`).count()) === 0 && (await barOf(p)).count === '1', JSON.stringify(fr))
  await A.openCart(p)
  let cart = cartOf(t)
  await p.waitForTimeout(500)
  fr = await front(p)
  let bar = await barOf(p)
  let c = await read(t)
  check('.VIP, opened from its icon, is the cart, with nobody known: no address asked first; the piece in it, Museum, at $340', fr.app === 'myvip' && bar.face === 'cart' && bar.step === 'bag' && c.step === 'bag' && JSON.stringify(c.lines.map((l) => [l.name, l.which, l.qty, l.price])) === JSON.stringify([['Becoming Steve Jobs', 'Museum', 'Qty 1', '$340.00']]) && c.lines[0].picture, JSON.stringify({ fr, bar, lines: c.lines }))
  check('.VIP’s bar on the cart has no way back (the cart is its front), and Email or Code at its right', bar.back === null && bar.eoc === 'Email or Code', JSON.stringify(bar))
  await A.toCheckout(cart)
  await p.waitForTimeout(300)
  c = await read(t)
  bar = await barOf(p)
  check('Check Out is the form, a step of its own, with “‹ Cart” in .VIP’s bar for the way back', c.step === 'checkout' && bar.step === 'checkout' && /Cart/.test(bar.back ?? ''), JSON.stringify(bar))
  row = await own.locator('.ui-own').first().evaluate(A.row)
  // (its button still says "Added": since 9 Dec it stays so until the pointer comes back over it)
  check('the piece’s page behind is where it was, as it was: its row has not turned into anything, and its button still says “Added”', row.says === '$340 · Ships in 2–3 weeks' && row.button === 'Added' && !row.pays && (await own.locator('.pay-ways, .co-head').count()) === 0, JSON.stringify(row))
  // (gone through and typed in nowhere, nothing is said: an empty field nobody has typed in is not a mistake)
  for (const field of ['email', 'name', 'postal-code', 'cvc']) (await cart.locator(`.cx-pay input[name="${field}"]`).focus(), await cart.locator(`.cx-pay input[name="${field}"]`).blur())
  check('fields gone through with nothing typed in them are not said to be wrong', (await cart.locator('.cx-pay [aria-invalid]').count()) === 0 && (await read(t)).said === null, '')
  check('with nobody known, Email begins empty', c.fields.find((f) => f.name === 'email')?.has === '', JSON.stringify(c.fields[0]))
  check('the form is the one column (the summary is the cart page’s, before it)', c.lines.length === 0 && (await cart.locator('.cx-pay').count()) === 1 && (await cart.locator('.cx-bag').count()) === 0, String(c.columns))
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
  await axeIn(await cartFrame(t), 'Check Out, dark, a piece in the cart, nothing typed')
  await axeOn(p, '.VIP’s window on Check Out, dark', VIP)
  await p.locator(`${VIP} .mvbar .storeback`).click()
  await cart.locator('.cx--bag').waitFor({ timeout: 10000 })
  check('“‹ Cart” is the cart page again', (await barOf(p)).step === 'bag', '')
  await axeIn(await cartFrame(t), 'the cart page, dark')

  // A book of Shrug's in Read (a pre-order), ModRetro's Chromatic book, and a chair in WS: each into the same cart
  await goTo(t, 'open=books&at=in-plain-sight')
  const read_ = frameOf(p, 'books')
  await read_.locator('.ui-own .ui-btn').first().waitFor({ timeout: 30000 })
  row = await read_.locator('.ui-own').first().evaluate(A.row)
  await A.buy(read_)
  fr = await front(p)
  c = await read(t)
  check('a book of Shrug’s in Read: Pre-order puts it in the same cart, with the piece from Own (.VIP opened from its icon)', row.button === 'Pre-order' && !row.pays && fr.app === 'myvip' && c.lines.map((l) => l.name).join(' | ') === 'Becoming Steve Jobs | In Plain Sight', JSON.stringify({ row, lines: c.lines }))
  await goTo(t, 'open=modretro')
  await p.locator('.wf[data-app="modretro"] .md-tile[data-ware="book"]').click()
  const md = frameOf(p, 'modretro')
  await md.locator('.ui-own .ui-btn').first().waitFor({ timeout: 30000 })
  row = await md.locator('.ui-own').first().evaluate(A.row)
  await A.buy(md)
  fr = await front(p)
  c = await read(t)
  check('ModRetro’s Chromatic book: Buy puts it in the cart', row.button === 'Buy' && fr.app === 'myvip' && c.lines.map((l) => l.name).join(' | ') === 'Becoming Steve Jobs | In Plain Sight | Chromatic', JSON.stringify({ row, lines: c.lines.map((l) => l.name) }))
  await goTo(t, 'open=workspace&at=chair-scuderia-red')
  const ws = frameOf(p, 'workspace', '.wx-buy iframe')
  await ws.locator('.ui-own .ui-btn').first().waitFor({ timeout: 30000 })
  row = await ws.locator('.ui-own').first().evaluate(A.row)
  await A.buy(ws)
  fr = await front(p)
  c = await read(t)
  check('a chair in WS: Buy puts it in the cart (at its price for a visitor, its MSRP)', row.button === 'Buy' && !row.pays && fr.app === 'myvip' && c.lines.at(-1)?.name === 'Workspace, Scuderia Red' && c.lines.at(-1)?.price === '$1,300.00', JSON.stringify({ row, line: c.lines.at(-1) }))
  check('four things from four places in one cart, each with its picture and its price ($340, $55, $40, $1,300); Subtotal, Shipping and Total add them up, the total stronger; and no sentence of the total over them (Dom, 9 Dec: "Remove \"Your cart total is $390.00.\"")', c.lines.length === 4 && c.lines.every((l) => l.picture) && c.sums.Subtotal === '$1,735.00' && c.sums.Shipping === '$80.00' && c.sums['Total'] === '$1,815.00' && c.totalStronger && c.head === null && !/Your cart total/.test(await cart.locator('.cx').innerText()), JSON.stringify({ lines: c.lines.map((l) => [l.name, l.price]), sums: c.sums, head: c.head }))
  // Qty: a book can be had several at once; one taken out. (Apple's bag has a list for how many)
  const howMany = async (name, n) => {
    await cart.locator('.cx-item', { hasText: name }).locator('.cx-item__qty select').selectOption(String(n))
    await p.waitForTimeout(300)
  }
  await howMany('In Plain Sight', 2)
  c = await read(t)
  const plain = c.lines.find((l) => l.name === 'In Plain Sight')
  check('the list on a book makes it Qty 2, at twice its price, and the sums follow; a piece and a chair have the list too', plain.qty === 'Qty 2' && plain.price === '$110.00' && c.sums.Subtotal === '$1,790.00' && c.sums['Total'] === '$1,870.00' && c.lines[0].most > 1 && c.lines.at(-1).most > 1 && (await inCart(p)).find((l) => l.product === 'in-plain-sight')?.count === 2, JSON.stringify({ plain, sums: c.sums }))
  // (Dom, 3 Dec, of a piece's line in the cart: "Quantity should be editable here". A piece, and a chair, can be had
  // several at once: the pieces are posted together, and each chair is sent on its own: store/shared/rules.ts, `ordersMany`)
  await howMany('Becoming Steve Jobs', 2)
  c = await read(t)
  const piece = c.lines[0]
  check('two of a piece are twice its price ($680), and the sums follow; what it costs to send does not change', piece.qty === 'Qty 2' && piece.price === '$680.00' && c.sums.Subtotal === '$2,130.00' && c.sums.Shipping === '$80.00' && c.sums['Total'] === '$2,210.00' && (await inCart(p))[0]?.count === 2, JSON.stringify({ piece, sums: c.sums }))
  await howMany('Becoming Steve Jobs', 1)
  await howMany('Workspace', 2)
  c = await read(t)
  const seat = c.lines.at(-1)
  check('back to one piece; two chairs are twice its price ($2,600), and each chair’s shipping is charged ($80 becomes $150)', c.lines[0].qty === 'Qty 1' && c.lines[0].price === '$340.00' && seat.qty === 'Qty 2' && seat.price === '$2,600.00' && c.sums.Subtotal === '$3,090.00' && c.sums.Shipping === '$150.00' && c.sums['Total'] === '$3,240.00', JSON.stringify({ first: c.lines[0], seat, sums: c.sums }))
  await howMany('Workspace', 1)
  await cart.locator('.cx-item', { hasText: 'Chromatic' }).locator('.cx-remove').click()
  await cart.locator('.cx-item', { hasText: 'Workspace' }).locator('.cx-remove').click()
  await p.waitForTimeout(300)
  c = await read(t)
  bar = await barOf(p)
  check('Remove takes a line out, and the sums follow it: Becoming Steve Jobs at $340 and two of In Plain Sight at $110, $5 to send, $455 in all; the icon’s count says 3', c.lines.map((l) => l.name).join(' | ') === 'Becoming Steve Jobs | In Plain Sight' && c.sums.Subtotal === '$450.00' && c.sums.Shipping === '$5.00' && c.sums['Total'] === '$455.00' && (await inCart(p)).length === 2 && bar.count === '3', JSON.stringify({ sums: c.sums, bar }))
  // Check Out: asleep until whole, the test card typed over, and paid
  await A.toCheckout(cart)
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
  check('the button sleeps until the form is whole (an email alone is not enough; with the address it wakes), and sleeps again while the card cannot be a card; the test card can be typed over; it says what the cart page said', sleeping && awake && typedOver && !c.button.asleep && c.button.says === 'Pay $455.00' && c.fields.find((f) => f.name === 'cardnumber').has === '5555 5555 5555 4444', JSON.stringify({ sleeping, awake, typedOver, button: c.button }))
  // Asleep, the button says why (it only went gray: someone with a typing mistake could not tell what was wrong). A field
  // is marked once it has been typed in and left, with one line under the button in the words the site has for the same
  // mistake elsewhere: the Log In sheet's for an email, the address's own (store/shared/address.ts) for a ZIP, and
  // Stripe's for a card. Nothing while it is first typed; and gone as soon as it is right
  const flaw = () => cart.locator('.cx-pay').evaluate((pay) => { const bad = [...pay.querySelectorAll('[aria-invalid="true"]')]; const said = pay.querySelector('.cx-said:not(.cx-probe *)'); return { marked: bad.map((el) => el.name).join(), red: bad.every((el) => /inset/.test(getComputedStyle(el).boxShadow)), says: said?.textContent.trim() ?? null, named: bad[0]?.getAttribute('aria-describedby') === said?.id, asleep: pay.querySelector('.cx-go').disabled, go: Math.round(pay.querySelector('.cx-go').getBoundingClientRect().top) } })
  const clean = await flaw()
  check('a form that is whole has no field marked and nothing said', clean.marked === '' && clean.says === null && !clean.asleep, JSON.stringify(clean))
  for (const [field, typed, says, right] of [
    ['email', 'zzz', 'That doesn’t look like an email address.', 'payer@example.test'],
    ['postal-code', '9', 'A US ZIP code is five digits, or nine.', '94110'],
    ['cardnumber', '4242', 'Your card number is incomplete.', '5555555555554444'],
    ['cardnumber', '4242424242424241', 'Your card number is invalid.', '5555555555554444'],
    ['exp-date', '01 / 20', 'Your card’s expiration date is in the past.', '12 / 40'],
    ['cvc', '1', 'Your card’s security code is incomplete.', '123'],
  ]) {
    const at = cart.locator(`.cx-pay input[name="${field}"]`)
    await at.fill(typed)
    await p.waitForTimeout(120)
    const typing = await flaw()
    await at.blur()
    await p.waitForTimeout(120)
    const gone = await flaw()
    await at.fill(right)
    await p.waitForTimeout(120)
    const mended = await flaw()
    // (a field left once, as the first three were as the form was filled in above, is said to be wrong as it is typed too)
    const again = !['exp-date', 'cvc'].includes(field)
    check(`${field} as “${typed}”, left: that field alone is marked in red, and one line under the button says “${says}”; nothing over it moves${again ? '' : ', nothing is said while it is first typed'}, and it is gone as soon as it is right`, (again || (typing.marked === '' && typing.says === null)) && typing.asleep && gone.marked === field && gone.red && gone.named && gone.says === says && gone.asleep && gone.go === mended.go && mended.marked === '' && mended.says === null && !mended.asleep, JSON.stringify({ typing, gone, mended }))
  }
  await cart.locator('.cx-pay input[name="email"]').fill('zzz')
  await axeIn(await cartFrame(t), 'Check Out, dark, with a field said to be wrong')
  await cart.locator('.cx-pay input[name="email"]').fill('payer@example.test')
  await axeIn(await cartFrame(t), 'Check Out, dark, two things in the cart, the form whole')
  await cart.locator('.cx-go').click()
  await cart.locator('.cx-done').waitFor({ timeout: 20000 })
  await p.waitForTimeout(500)
  c = await read(t)
  check('Pay: one receipt for the whole cart, “It’s yours.”, each thing and what was paid, where it ships, and the one button, “Go to my VIP”', c.receipt?.head === 'It’s yours.' && c.receipt.rows.slice(0, 2).map((r) => r.join(' ')).join(' | ') === 'Becoming Steve Jobs, Museum $340.00 | In Plain Sight, Quantity: 2 $115.00' && c.receipt.rows.some(([k, v]) => k === 'Paid' && v === '$455.00') && c.receipt.rows.some(([k, v]) => k === 'Ship to' && v === 'Riley Chen, San Francisco') && JSON.stringify(c.receipt.buttons) === '["Go to my VIP"]' && (await cart.locator('.cx-check, .ui-check').count()) === 1, JSON.stringify(c.receipt))
  const orders = await p.evaluate(() => JSON.parse(localStorage.getItem('shrugdemo.store.v3') ?? '{}').orders ?? [])
  check('the demo placed an order for each line, the cart is empty, and the count on .VIP’s icon has gone', orders.length === 2 && (await inCart(p)).length === 0 && (await barOf(p)).count === null, JSON.stringify(orders.map((o) => o.productName)))
  const kept = await stored(p)
  check('nothing of the card is in any of the browser’s storages after paying, the desk’s or a frame’s', !/4242|5555 ?5555|4444|\b123\b/.test(kept.replace(/"ts":\d+|\d{10,}/g, '')), kept.match(/.{0,40}(4242|5555|4444).{0,40}/)?.[0])
  await axeIn(await cartFrame(t), 'the receipt, dark')
  await cart.locator('.cx-vip').click()
  await p.waitForTimeout(1200)
  bar = await barOf(p)
  fr = await front(p)
  check('“Go to my VIP” is what is theirs, My Profile, in front (their payment made them an account, and they are logged in to it); .VIP behind it is at its front, its welcome page', fr.app === 'profile' && bar.face === 'welcome', JSON.stringify({ fr, bar }))
  check('nothing went wrong on the way (dark)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ---- Light, someone who gave .VIP an address: an error, leaving the form and coming back, closing .VIP, and Apple
  // Pay on the form
  t = await desk(browser, 'light', 'open=artstore&at=art-2')
  p = t.page
  cart = cartOf(t)
  await p.waitForSelector('.dock [data-dock-app="myvip"]', { timeout: 30000 })
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await p.waitForSelector(`${VIP}[data-open] .mv-eoc`, { timeout: 20000 })
  await p.locator(`${VIP} .mv-eoc`).click()
  await p.locator(`${VIP} .mv-eoc__sheet input`).fill('sam@example.com')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(1500)
  const piecePage = frameOf(p, 'store')
  await A.slideTo(piecePage, 'Acrylic')
  await A.buy(piecePage)
  await p.waitForTimeout(600)
  c = await read(t)
  bar = await barOf(p)
  check('given an address in Email or Code, the piece on Acrylic in the cart: the cart page, at $150, and the bar says the address', bar.face === 'cart' && bar.eoc === 'sam@example.com' && c.lines.map((l) => `${l.name} ${l.which} ${l.price}`).join() === 'Becoming Steve Jobs Acrylic $150.00', JSON.stringify({ lines: c.lines, bar }))
  await A.toCheckout(cart)
  c = await read(t)
  // (Dom, 3 Dec: "The email shouldn't be taken from viewing as - again as it may not be theirs, so just keep this field
  // empty". Until then Email began with the address .VIP was given)
  check('Email begins empty for someone not logged in, whoever .VIP is viewing as: the address given to it is not put in it', c.fields.find((f) => f.name === 'email').has === '', JSON.stringify(c.fields.find((f) => f.name === 'email')))
  await cart.locator('input[name="email"]').fill('sam@example.com')
  check('light: the form on white, its one button near-black (the plain button turned over) once it is whole, dark words on pale fields', c.button.asleep && /rgb\(232, 232, 237\)/.test(c.button.ground), JSON.stringify(c.button))
  await A.address(cart, { name: 'Sam Example' })
  await p.waitForTimeout(200)
  c = await read(t)
  check('…and awake, near-black with white words', !c.button.asleep && c.button.ground === 'rgb(20, 20, 20)' && c.button.ink === 'rgb(255, 255, 255)', JSON.stringify(c.button))
  await axeIn(await cartFrame(t), 'Check Out, light')
  await cart.locator('.cx-pay input[name="email"]').fill('zzz')
  await cart.locator('.cx-pay input[name="email"]').blur()
  await axeIn(await cartFrame(t), 'Check Out, light, with a field said to be wrong')
  await cart.locator('.cx-pay input[name="email"]').fill('sam@example.com')
  // The payment does not go through (the demo's "declined"): one plain line under the button
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shrugdemo.store.v3') ?? '{}'); localStorage.setItem('shrugdemo.store.v3', JSON.stringify({ orders: [], left: {}, shipTos: {}, ...s, scene: 'declined' })) })
  await cart.locator('.cx-go').click()
  await cart.locator('.cx-said').waitFor({ timeout: 20000 })
  c = await read(t)
  check('a payment that does not go through says so under the button, “The payment wasn’t completed.”, and no more; the cart is kept', c.said === 'The payment wasn’t completed.' && (await inCart(p)).length === 1, JSON.stringify({ said: c.said }))
  await axeIn(await cartFrame(t), 'Check Out, light, with the payment not completed')
  // Back to the cart, and on to Check Out again: fresh, with no old message
  await p.locator(`${VIP} .mvbar .storeback`).click()
  await cart.locator('.cx--bag').waitFor({ timeout: 10000 })
  c = await read(t)
  check('“‹ Cart” leads back to the cart page, with no old message on it', c.step === 'bag' && c.said === null && c.lines.length === 1, JSON.stringify({ said: c.said }))
  await axeOn(p, '.VIP’s window on the cart, with an address given, light', VIP)
  await A.toCheckout(cart)
  c = await read(t)
  // (what was typed is kept, as a form left and come back to keeps it: only the message is gone)
  check('Check Out again has no old message, and what was typed is still there', c.said === null && c.fields.find((f) => f.name === 'email')?.has === 'sam@example.com', JSON.stringify({ said: c.said, button: c.button }))
  // Closed with its red light, .VIP opens again on the cart page; the cart is kept
  await p.locator(`${VIP} button[aria-label^="Close"]`).click({ force: true })
  await p.waitForTimeout(600)
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await p.waitForSelector(`${VIP}[data-open]`, { timeout: 20000 })
  await cart.locator('.cx-item').first().waitFor({ timeout: 20000 })
  bar = await barOf(p)
  check('closed and opened again, .VIP opens on the cart page, not half way through the form; the cart is kept', bar.face === 'cart' && bar.step === 'bag' && (await inCart(p)).length === 1, JSON.stringify(bar))
  const anywhere = await p.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll('iframe')].map((f) => { try { return f.contentDocument.body.innerText } catch { return '' } })].join(' '))
  check('“Nothing was taken.” is nowhere', !/Nothing was taken/.test(anywhere), '')
  // Apple Pay, on the form: a moment, then the receipt, with the address typed in Email
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('shrugdemo.store.v3') ?? '{}'); localStorage.setItem('shrugdemo.store.v3', JSON.stringify({ ...s, scene: 'normal' })) })
  await A.toCheckout(cart)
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
  check('Apple Pay on the form: “Paying with Apple Pay…” for a moment, then one receipt, “It’s yours.”, its receipt to the address typed in Email; the cart empty', moment === 'Paying with Apple Pay…' && c.receipt?.head === 'It’s yours.' && /sam\.paid@example\.com/.test(c.receipt.words) && (await inCart(p)).length === 0 && JSON.stringify(c.receipt.buttons) === '["Go to my VIP"]', JSON.stringify({ moment, receipt: c.receipt }))
  await cart.locator('.cx-vip').click()
  await p.waitForTimeout(1200)
  bar = await barOf(p)
  check('“Go to my VIP”: what is theirs, My Profile, in front; no count on .VIP’s icon', (await front(p)).app === 'profile' && bar.face === 'welcome' && bar.count === null, JSON.stringify(bar))
  const paidAs = await p.evaluate(() => JSON.parse(localStorage.getItem('shrugdemo.v1') ?? '{}').session ?? null)
  check('the account the demo’s Apple Pay made is under the name typed in the form and the address typed in Email, not its sample person’s', paidAs?.member?.name === 'Sam Example' && paidAs?.email === 'sam.paid@example.com' && /Sam/.test(await p.locator('.menubar__login').innerText()) && !/Sample/.test(await p.locator('.menubar__login').innerText()), JSON.stringify({ name: paidAs?.member?.name, email: paidAs?.email }))
  check('nothing went wrong on the way (light)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ---- A book's copies (its slider, since Dom's third list of 2 Dec; store-window.cjs holds the slider itself): the
  // count goes into the cart with the book, at the sum its row said
  t = await desk(browser, 'dark', 'open=books&at=in-plain-sight')
  p = t.page
  cart = cartOf(t)
  const many = frameOf(p, 'books')
  await many.locator('.ui-slide__thumb').waitFor({ timeout: 30000 })
  await many.locator('.ui-slide__thumb').focus()
  for (let n = 1; n < 5; n++) { await many.locator('.ui-slide__thumb').press('ArrowRight'); await p.waitForTimeout(120) }
  row = await many.locator('.ui-own').first().evaluate(A.row)
  // (Dom, 3 Dec: "a standard quantity selection slider without any of the bottom labels (or top labels)". The row says
  // what is due and how many copies that is for; its words are whole)
  const rowWhole = await many.locator('.ui-own .ui-own__says').first().evaluate((says) => ({ whole: says.scrollWidth <= says.clientWidth + 1, each: !!says.closest('.ui-own').querySelector('.ui-own__each') }))
  check('its row at five copies says what is due and how many copies that is for, whole, and nothing more', /^\$[\d,.]+ · 5 copies$/.test(row.says ?? '') && rowWhole.whole && !rowWhole.each, JSON.stringify({ says: row.says, rowWhole }))
  await A.buy(many)
  await p.waitForTimeout(500)
  c = await read(t)
  const rowSum = /^\$([\d,]+(?:\.\d\d)?)/.exec(row.says ?? '')?.[1] ?? ''
  const asDue = rowSum ? `$${rowSum.includes('.') ? rowSum : rowSum + '.00'}` : null
  check('a book at five copies on its slider: Pre-order puts five in the cart as one line, Qty 5, and what is due is the sum its row said (each copy at the lower price for five, its postage once)', row.button === 'Pre-order' && c.lines.length === 1 && c.lines[0].qty === 'Qty 5' && (await inCart(p))[0]?.count === 5 && !!asDue && c.sums['Total'] === asDue, JSON.stringify({ row: row.says, line: c.lines[0], sums: c.sums }))
  await t.ctx.close()

  // ---- Empty (the store's own page: .VIP shows its welcome page instead), and narrow
  t = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, goto: false }))
  p = t.page
  await p.goto(BASE + 'vip/store/?s=cart', { waitUntil: 'load' })
  await p.locator('.cx').first().waitFor({ timeout: 30000 })
  c = await p.locator('.cx').evaluate(A.checkout)
  check('an empty cart says “Your cart is empty.” and has no form', c.empty === 'Your cart is empty.' && c.fields.length === 0 && c.button === null, JSON.stringify(c))
  await t.ctx.close()
  t = A.keeping(await A.open(browser, { device: 'iphone', base: BASE, goto: false }))
  p = t.page
  await p.goto(BASE + 'vip/store/', { waitUntil: 'load' })
  await p.evaluate(() => localStorage.setItem('shrug:cart.v1', JSON.stringify([{ product: 'art-2-framed', count: 1 }])))
  await p.goto(BASE + 'vip/store/?s=cart', { waitUntil: 'load' })
  await p.locator('.cx-item').first().waitFor({ timeout: 30000 })
  c = await p.locator('.cx').evaluate(A.checkout)
  const narrow = await p.locator('.cx-bag__go').evaluate((el) => { const [a, b] = [...el.children].map((x) => x.getBoundingClientRect()); return b.top >= a.bottom - 1 })
  check('where it is narrow (the store’s own page on a phone), the cart page is one column, its two buttons one over the other', c.lines.length === 1 && narrow, JSON.stringify({ lines: c.lines.length, narrow }))
  await p.locator('.cx-checkout').click()
  await p.locator('.cx-pay').waitFor({ timeout: 10000 })
  check('…and the store’s own page, with no window round it, has its own “‹ Cart” on the form, which leads back', (await p.locator('.cx-back').textContent())?.trim() === '‹ Cart', '')
  await p.locator('.cx-back').click()
  await p.locator('.cx--bag').waitFor({ timeout: 10000 })
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
