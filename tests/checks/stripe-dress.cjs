// The live cart's card form is Stripe's own (Link Authentication, Address and Payment Elements), dressed as the
// cart's own fields are from what the page itself draws (store/src/Pay.tsx, `dressOf`; store/src/Cart.tsx,
// StripeFields). This checks what Stripe is handed, in both looks: a box that can be seen.
//
// Dom, 8 Dec, of the cart in light mode: "The boxes here aren't easily viewed on light mode. Please improve, match
// to styling elsewhere and ensure that this visual bug doesn't show anywhere else in the product." The cart's
// fields are clear and square, and it is the group they are in that is filled and rounded; Stripe was being given
// the field's own (the page's white, and no corners), so its boxes had no edge at all.
//
// Stripe's script is stood in for (nothing is fetched from Stripe): the stand-in keeps what `elements()` was given.
// The build is one that asks the server (VITE_ACCOUNT=live), with a stand-in for the server that has a key.
//   node stripe-dress.cjs http://127.0.0.1:4275/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const thing = (more) => ({ status: 'Available', visibleTo: ['Everyone'], floor: null, postage: null, description: '', picture: null, pictures: [], hasFile: false, options: [], editionOf: null, left: null, limited: false, needsAddress: true, shipsIn: null, ...more })
const PRODUCTS = [
  thing({ id: 'art-2', name: 'Becoming Steve Jobs, Acrylic', kind: 'Art', points: 1500, place: 1, material: 'Acrylic', size: '11 × 17 inches' }),
  thing({ id: 'art-2-framed', name: 'Becoming Steve Jobs, Museum', kind: 'Art', points: 3400, place: 2, material: 'Museum', size: '11 × 17 inches' }),
]
const PRICES = Object.fromEntries(PRODUCTS.map((p) => [p.id, { cents: p.points * 10, over: 0, name: 'Price', domain: null, logIn: false, less: false }]))

/** Stripe's script, stood in for: it keeps what it was asked to make, and how it was told to dress it. */
const STRIPE = `
window.__stripe = { key: null, options: null, made: [], updates: [] }
window.Stripe = (key) => {
  window.__stripe.key = key
  return {
    elements: (options) => {
      window.__stripe.options = options
      return {
        create: (kind) => {
          window.__stripe.made.push(kind)
          return { on() {}, mount(el) { el.setAttribute('data-standin', kind) }, destroy() {} }
        },
        update: (more) => window.__stripe.updates.push(more),
        submit: async () => ({}),
      }
    },
    confirmPayment: async () => ({}),
  }
}
`

/** How light a colour is, 0 to 1, from `#rrggbb` or `rgb(r, g, b)`. */
const light = (colour) => {
  const hex = /^#([0-9a-f]{6})$/i.exec(colour)
  const [r, g, b] = hex ? [0, 2, 4].map((n) => parseInt(hex[1].slice(n, n + 2), 16)) : (/rgba?\(([^)]+)\)/.exec(colour)?.[1] ?? '0,0,0').split(/[\s,/]+/).map(Number)
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

;(async () => {
  const browser = await A.launch()
  const seen = {}
  for (const look of ['light', 'dark']) {
    const t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
    await t.ctx.route('**/api/**', (route) => {
      const name = new URL(route.request().url()).pathname.split('/').pop()
      const json = (answer) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'cache-control': 'no-store' }, body: JSON.stringify(answer) })
      return name === 'store' ? json({ status: 'visitor', products: PRODUCTS, updates: [], stripeKey: 'pk_test_standin', promos: true, prices: PRICES, listing: null, hidden: [] }) : json({})
    })
    await t.ctx.route('https://js.stripe.com/**', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: STRIPE }))
    await t.page.addInitScript((look) => {
      localStorage.setItem('shrug:appearance.v1', look)
      localStorage.setItem('shrug:cart.v1', JSON.stringify([{ product: 'art-2', count: 1 }]))
    }, look)
    await t.page.goto(`${BASE}?still&empty&open=vip&at=cart`, { waitUntil: 'load', timeout: 90000 })
    const cart = A.cartOf(t.page)
    // (.VIP opens on the cart page; Stripe's fields are on Check Out's form, a step of its own since Dom's notes of 8 Dec)
    await cart.locator('.cx-item').first().waitFor({ timeout: 30000 })
    await A.toCheckout(cart)
    await cart.locator('.cx-stripe[data-standin]').first().waitFor({ timeout: 20000 }).catch(() => {})
    const now = await cart.locator('.cx').evaluate((cx) => {
      const kept = window.__stripe ?? null
      const ground = (() => { for (let at = cx; at; at = at.parentElement) { const c = getComputedStyle(at).backgroundColor; if (!/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(c)) return c } return 'rgb(255, 255, 255)' })()
      const probe = cx.querySelector('.cx-probe')
      const group = probe?.querySelector('.cx-group')
      return {
        look: document.documentElement.getAttribute('data-look') ?? 'dark',
        key: kept?.key ?? null,
        made: kept?.made ?? [],
        dress: kept?.options?.appearance ?? null,
        ground,
        group: group ? { ground: getComputedStyle(group).backgroundColor, corner: getComputedStyle(group).borderTopLeftRadius } : null,
        // (the probe is out of sight and out of reach: nothing of it is seen, read out or tabbed to)
        probe: probe ? { hidden: probe.getAttribute('aria-hidden'), wide: Math.round(probe.getBoundingClientRect().width), tab: probe.querySelector('input')?.tabIndex } : null,
        said: [...cx.querySelectorAll('.cx-said')].filter((el) => !el.closest('.cx-probe')).map((el) => el.textContent.trim()),
      }
    })
    seen[look] = now
    const dress = now.dress ?? { variables: {}, rules: {} }
    const fill = dress.variables?.colorBackground ?? ''
    const apart = Math.abs(light(fill || '#000000') - light(now.ground))
    const edged = (rule) => !!rule && rule.boxShadow !== 'none' && !!rule.boxShadow
    check(`${look}: the cart’s card form is Stripe’s three pieces (email, where it goes, the card), made with the store’s key, and nothing is said to have gone wrong`, now.look === look && now.key === 'pk_test_standin' && now.made.join(' | ') === 'linkAuthentication | address | payment' && now.said.length === 0, JSON.stringify({ look: now.look, key: now.key, made: now.made, said: now.said }))
    check(`${look}: Stripe’s fields are given the ground of the cart’s own boxes, not the page’s: a box that is seen on the page (or else an edge round it)`, !!fill && !!now.group && Math.abs(light(fill) - light(now.group.ground)) < 0.005 && (apart >= 0.04 || edged(dress.rules?.['.Input'])), JSON.stringify({ fill, group: now.group?.ground, page: now.ground, apart: Number(apart.toFixed(3)), edge: dress.rules?.['.Input']?.boxShadow }))
    check(`${look}: …with the boxes’ round corners, 12px, the same room between two side by side as between two rows, and the ways to pay (Card and the rest) are boxes of the same ground`, dress.variables?.borderRadius === '12px' && dress.variables?.gridColumnSpacing === '12px' && dress.variables?.gridRowSpacing === '12px' && now.group?.corner === '12px' && dress.rules?.['.Tab, .Block, .PickerItem']?.backgroundColor === fill, JSON.stringify({ corner: dress.variables?.borderRadius, tab: dress.rules?.['.Tab, .Block, .PickerItem'] }))
    check(`${look}: Stripe starts from its ${look === 'light' ? 'pale' : 'dark'} dress, with ink that is read on the field (4.5:1 or better) and labels over the fields`, dress.theme === (look === 'light' ? 'stripe' : 'night') && dress.labels === 'above' && (() => { const a = light(dress.variables?.colorText ?? '#888888'); const b = light(fill || '#888888'); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5 })(), JSON.stringify({ theme: dress.theme, ink: dress.variables?.colorText, fill }))
    check(`${look}: the field the dress is read from is out of sight, hidden from a screen reader and not tabbed to`, now.probe?.hidden === 'true' && now.probe.wide <= 1 && now.probe.tab === -1, JSON.stringify(now.probe))
    // (the window turned to the other look with the cart open: Stripe's pieces are dressed again)
    const other = look === 'light' ? 'dark' : 'light'
    const turned = await cart.locator('.cx').evaluate(async (cx, other) => {
      if (other === 'light') document.documentElement.setAttribute('data-look', 'light')
      else document.documentElement.removeAttribute('data-look')
      await new Promise((done) => setTimeout(done, 200))
      const last = window.__stripe?.updates.filter((more) => more.appearance).pop()?.appearance ?? null
      return last ? { theme: last.theme, fill: last.variables?.colorBackground, group: getComputedStyle(cx.querySelector('.cx-probe .cx-group')).backgroundColor } : null
    }, other)
    check(`${look}: turned ${other} with the cart open, Stripe’s pieces are dressed again as the page now is`, !!turned && turned.theme === (other === 'light' ? 'stripe' : 'night') && Math.abs(light(turned.fill) - light(turned.group)) < 0.005 && turned.fill !== fill, JSON.stringify(turned))
    const wrong = A.wrong ? A.wrong(t).filter((e) => !/\/api\//.test(e)) : []
    check(`${look}: nothing went wrong on the page`, wrong.length === 0, wrong.slice(0, 3).join(' | '))
    await t.ctx.close()
  }
  check('light: the fill is the store’s light field grey on white (#e8e8ed on #ffffff), as the cart’s own boxes are', seen.light?.dress?.variables?.colorBackground === '#e8e8ed' && /255, 255, 255/.test(seen.light?.ground ?? ''), JSON.stringify({ fill: seen.light?.dress?.variables?.colorBackground, page: seen.light?.ground }))
  check('the two looks are dressed differently: the dark cart’s fields are dark, the light cart’s pale', light(seen.dark?.dress?.variables?.colorBackground ?? '#ffffff') < 0.3 && light(seen.light?.dress?.variables?.colorBackground ?? '#000000') > 0.7, JSON.stringify([seen.dark?.dress?.variables?.colorBackground, seen.light?.dress?.variables?.colorBackground]))

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})()
