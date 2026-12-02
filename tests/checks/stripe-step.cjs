// Checkout's card step as Stripe's own (store/src/Pay.tsx: Dom, 1 Dec, late, "If the user chooses pay with card we
// should use a Stripe Optimised Checkout Suite (within the product)"). The checks cannot reach Stripe, so Stripe's
// script is answered here by a stand-in (`FAKE`, below), served to this check alone in place of js.stripe.com/v3/:
// a `window.Stripe` that keeps what it is asked for and draws a plain box for each piece. What is held is what the
// page asks of Stripe, and what it does with Stripe's answers: the three pieces, in Stripe's order, on a group of
// their own in deferred mode; their dress, read from the page; the button asleep until Stripe says each piece is
// complete; `elements.submit()` when it is pressed, and then, in the demo, nothing confirmed and the demo's order
// placed; and, where Stripe's script cannot be fetched, the step saying so with a way to try again while Apple Pay
// is as it was. What Stripe itself draws, and how a real card is taken, is not held here (nor can it be).
//
// It needs a demo build that is given a publishable key, which is what makes the demo show Stripe's step:
//   VITE_STRIPE_PUBLISHABLE_KEY=pk_test_standin npm run build
// (any key-shaped word will do: the stand-in takes it, and nothing is sent anywhere). Against a build with no key
// there is no Stripe step to hold, and it says so and stops.
//   node stripe-step.cjs http://127.0.0.1:4273/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

/** Stripe's script, as this check has it. Each piece is a box with a field in it; typing in the field says the
 * piece is complete (`change`, with `complete`), as Stripe's own does once what is in it is whole. */
const FAKE = `
window.__stripe = { keys: [], groups: [], submits: 0, confirms: 0 }
window.Stripe = function (key) {
  window.__stripe.keys.push(key)
  return {
    elements(options) {
      const group = { options, pieces: [], updates: [] }
      window.__stripe.groups.push(group)
      return {
        create(type, opts) {
          const handlers = {}
          const piece = { type, opts, mounted: false }
          group.pieces.push(piece)
          return {
            on(name, fn) { handlers[name] = fn },
            mount(box) {
              piece.mounted = true
              const field = document.createElement('input')
              field.className = 'fake-stripe fake-stripe--' + type
              field.setAttribute('aria-label', 'Stripe ' + type)
              field.addEventListener('input', () => handlers.change && handlers.change({ complete: field.value.length > 2, value: type === 'linkAuthentication' ? { email: field.value } : type === 'address' ? { name: 'Sam Stripe', address: { line1: field.value, line2: null, city: 'Boston', state: 'MA', postal_code: '02108', country: 'US' } } : {} }))
              box.append(field)
              setTimeout(() => handlers.ready && handlers.ready({ availablePaymentMethods: null }), 150)
            },
            focus() {},
            update() {},
            destroy() {},
          }
        },
        update(o) { group.updates.push(o) },
        async submit() { window.__stripe.submits++; return {} },
      }
    },
    async confirmPayment() { window.__stripe.confirms++; return { error: { message: 'not here' } } },
  }
}
`

;(async () => {
  const browser = await A.launch()
  const t = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' }))
  const p = t.page
  let reachable = true
  await p.context().route('https://js.stripe.com/**', (route) => (reachable ? route.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE }) : route.abort('internetdisconnected')))
  await p.waitForTimeout(1600)
  await p.locator('.dock [data-dock-app="store"]').click()
  await p.waitForSelector('.wf[data-app="store"][data-open]', { timeout: 20000 })
  const f = p.frameLocator('.wf[data-app="store"] iframe.storewin__frame')
  const stripe = () => f.locator('body').evaluate(() => JSON.parse(JSON.stringify(window.__stripe ?? null)))
  await f.locator('.ui-prod').first().click()
  await A.slideTo(f, 'Acrylic')
  await f.locator('.ui-own .ui-btn').click()
  await f.locator('.pay-ways .ui-btn', { hasText: /^Pay with card$/ }).waitFor({ timeout: 20000 })
  await f.locator('.ui-pair input').first().fill('Sam Stripe')
  await f.locator('.ui-pair input').nth(1).fill('sam@example.test')
  const ways = await f.locator('.ui-col.co').evaluate(A.checkout)
  check('given a key, the demo’s first page is still the two ways, Apple Pay being the demo’s stand-in (a wallet is finished only by a payment a server has begun) and nothing of Stripe’s drawn there', ways.parts === 'heading > what it is > name and email > the sum > code > Pay with Apple Pay > Pay with card' && (await f.locator('.pay-express').count()) === 0, ways.parts)
  await A.byCard(f)
  if (await f.locator('.pay-step[data-stand-in]').count()) {
    console.log('SKIP  this build has no publishable key: there is no Stripe step to hold (see the head of this file)')
    await browser.close()
    return
  }
  await f.locator('.fake-stripe--payment').waitFor({ timeout: 20000 })
  await p.waitForTimeout(400)
  let s = await stripe()
  const group = s.groups.at(-1)
  const card = await f.locator('.ui-col.co').evaluate(A.checkout)
  const field = await f.locator('.ui-col.co').evaluate(() => { const probe = document.querySelector('.pay-probe input'); const cs = getComputedStyle(probe); return { radius: cs.borderTopLeftRadius } })
  check('“Pay with card” opens Stripe’s card step in the same column: one group of Stripe’s pieces, in its deferred mode, for what is to be paid in dollars ($150), with the key the build was given', s.keys.length === 1 && /^pk_test_/.test(s.keys[0]) && s.groups.length === 1 && group.options.mode === 'payment' && group.options.amount === 15000 && group.options.currency === 'usd' && card.step === 'card' && card.heading === 'Pay with card', JSON.stringify({ keys: s.keys.length, options: { mode: group.options.mode, amount: group.options.amount, currency: group.options.currency } }))
  check('its pieces are Stripe’s own, in Stripe’s order: Link’s email (with the email they gave), the address in shipping mode (under the name they gave), and the card; the card’s wallets are left to the first page', group.pieces.map((x) => x.type).join() === 'linkAuthentication,address,payment' && group.pieces.every((x) => x.mounted) && group.pieces[0].opts.defaultValues.email === 'sam@example.test' && group.pieces[1].opts.mode === 'shipping' && group.pieces[1].opts.defaultValues?.name === 'Sam Stripe' && group.pieces[2].opts.wallets.applePay === 'never', JSON.stringify(group.pieces.map((x) => [x.type, x.opts])))
  const look = group.options.appearance
  // (Own is white unless the desk is dark, since Dom's list of 1 Dec: the dress is read from the page, so it is Stripe's light one here. The dark one is held below)
  const lit = (h) => { const n = parseInt(h.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 }
  check('they are dressed from the page: Stripe’s light dress on the white store, with dark ink on a pale field, labels that float in the field, the field’s own ground and corners, the store’s type, and no border or second box round a field', look.theme === 'stripe' && look.labels === 'floating' && /^#[0-9a-f]{6}$/.test(look.variables.colorBackground) && lit(look.variables.colorBackground) > 0.8 && lit(look.variables.colorText) < 0.2 && look.variables.borderRadius === field.radius && /Inter/.test(look.variables.fontFamily) && look.rules['.Input'].border === 'none' && look.rules['.Input'].boxShadow === 'none' && /^#[0-9a-f]{6}$/.test(look.variables.colorText) && /^#[0-9a-f]{6}$/.test(look.variables.colorDanger), JSON.stringify(look.variables))
  check('the step’s parts stand in that order, and the one button says what it will charge, asleep until Stripe says every piece is complete; the demo says Stripe checks the card and nothing more', card.parts === 'heading > email > address > card > Pay $150' && card.down && card.pays.length === 1 && card.pays[0].off && /Stripe checks the card/.test(card.demo ?? ''), JSON.stringify({ parts: card.parts, pays: card.pays, demo: card.demo }))
  await f.locator('.fake-stripe--linkAuthentication').fill('sam.card@example.test')
  await f.locator('.fake-stripe--address').fill('5 Example Row')
  await p.waitForTimeout(200)
  const twoOf = (await f.locator('.ui-col.co').evaluate(A.checkout)).pays[0]
  await f.locator('.fake-stripe--payment').fill('4242')
  await p.waitForTimeout(200)
  const all = (await f.locator('.ui-col.co').evaluate(A.checkout)).pays[0]
  check('with two of the three complete it is still asleep; with the card complete too, it wakes', twoOf.off && !all.off && all.says === 'Pay $150', JSON.stringify({ twoOf, all }))
  // Back and on again: the pieces are kept as they were, and not made again
  await f.locator('.co-head button[aria-label="Back to the ways to pay"]').click()
  await p.waitForTimeout(300)
  const back = await f.locator('.ui-col.co').evaluate(A.checkout)
  await A.byCard(f)
  await p.waitForTimeout(300)
  s = await stripe()
  check('Back is the two ways, with the sum as it was; on again, Stripe’s pieces are the same ones, with what was in them', back.step === 'ways' && back.sum === '$150' && s.groups.length === 1 && s.groups[0].pieces.length === 3 && (await f.locator('.fake-stripe--payment').inputValue()) === '4242' && !(await f.locator('.ui-col.co').evaluate(A.checkout)).pays[0].off, JSON.stringify({ back: back.step, groups: s.groups.length }))
  await f.locator('.pay-go').click()
  await f.locator('.ui-check').waitFor({ timeout: 20000 })
  await p.waitForTimeout(900)
  s = await stripe()
  const receipt = await f.locator('.ui-col').first().evaluate(A.said)
  check('pressed, Stripe is asked to look the step over (`elements.submit()`) once, and nothing is confirmed or charged; the demo places its order, sent where Stripe’s address said, and the receipt goes to the email in Stripe’s field', s.submits === 1 && s.confirms === 0 && /It’s yours\./.test(receipt) && /Ship to \| Sam Stripe, Boston/.test(receipt) && /sam\.card@example\.test/.test(receipt), JSON.stringify({ submits: s.submits, confirms: s.confirms, receipt: receipt.slice(0, 400) }))
  check('nothing went wrong on the way', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // Stripe's script cannot be had (blocked, or offline): the step says so, plainly, with a way to try again; Apple Pay is as it was
  // (on a dark desk, so that the dark dress is held too)
  const u = A.keeping(await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty', goto: false }))
  const q = u.page
  await q.addInitScript(() => localStorage.setItem('shrug:appearance.v1', 'dark'))
  await q.goto(BASE + '?still&empty', { waitUntil: 'load', timeout: 90000 })
  reachable = false
  await q.context().route('https://js.stripe.com/**', (route) => (reachable ? route.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE }) : route.abort('internetdisconnected')))
  await q.waitForTimeout(1600)
  await q.locator('.dock [data-dock-app="store"]').click()
  await q.waitForSelector('.wf[data-app="store"][data-open]', { timeout: 20000 })
  const g = q.frameLocator('.wf[data-app="store"] iframe.storewin__frame')
  await g.locator('.ui-prod').first().click()
  await A.slideTo(g, 'Acrylic')
  await g.locator('.ui-own .ui-btn').click()
  await g.locator('.ui-pair input').first().fill('Sam Stripe')
  await g.locator('.ui-pair input').nth(1).fill('sam@example.test')
  await A.byCard(g)
  await g.locator('.pay-failed').waitFor({ timeout: 20000 })
  const said = await g.locator('.pay-step').evaluate(A.said)
  check('with Stripe’s script out of reach, the card step says so plainly, with “Try again”, and no button that pays', said === 'The card form didn’t load. Check your connection and try again. | Try again' && (await g.locator('.pay-go').count()) === 0, said)
  await g.locator('.co-head button[aria-label="Back to the ways to pay"]').click()
  const quick = await g.locator('.pay-ways .ui-btn').allInnerTexts()
  check('…and the first page is as it was: Apple Pay and “Pay with card”', quick.join(' | ') === 'Pay with Apple Pay | Pay with card', quick.join(' | '))
  reachable = true
  await A.byCard(g)
  await g.locator('.pay-step .ui-btn', { hasText: 'Try again' }).click()
  await g.locator('.fake-stripe--payment').waitFor({ timeout: 20000 })
  check('once it can be had, “Try again” brings Stripe’s pieces', (await g.locator('.fake-stripe').count()) === 3 && (await g.locator('.pay-failed').count()) === 0, String(await g.locator('.fake-stripe').count()))
  await q.waitForTimeout(400)
  const night = (await g.locator('body').evaluate(() => JSON.parse(JSON.stringify(window.__stripe ?? null)))).groups.at(-1).options.appearance
  check('on a dark desk the same step wears Stripe’s dark dress, on the dark store’s own field', night.theme === 'night' && night.labels === 'floating' && night.variables.colorBackground === '#222226' && lit(night.variables.colorText) > 0.8 && night.rules['.Input'].border === 'none', JSON.stringify(night.variables))
  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
