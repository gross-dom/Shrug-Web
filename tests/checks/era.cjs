// Change Era (Beta): the desk as 2002 would have drawn it (src/os/era.ts, src/styles/era-2002.css). The way to
// it and back, that it is kept, what wears it so far (the menu bar and its menus, the Dock, the desk's icons,
// a window's lights, and Portfolio as the Finder's window), that today's desk is untouched by it, that a phone
// has none of it, and that what it draws can be read (axe, over the desk and the window).
//   node era.cjs http://127.0.0.1:4273/
const path = require('path')
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  const W = '.wf[data-app="finder"]'
  /** What the desk is drawn as, measured. */
  const desk = (p) =>
    p.evaluate((W) => {
      const os = document.querySelector('.os')
      const bar = document.querySelector('.menubar')
      const shelf = document.querySelector('.dock__shelf')
      const light = document.querySelector(`${W} .wf__light`)
      const name = document.querySelector('.desk__name')
      const cs = (el) => (el ? getComputedStyle(el) : null)
      return {
        era: os.dataset.era ?? null,
        theme: os.dataset.theme,
        bar: bar ? Math.round(bar.getBoundingClientRect().height) : null,
        barStripes: /repeating-linear-gradient/.test(cs(bar)?.backgroundImage ?? ''),
        barInk: cs(bar)?.color,
        font: cs(bar)?.fontFamily.split(',')[0].replace(/["']/g, ''),
        shelfRadius: cs(shelf)?.borderTopLeftRadius,
        shelfFoot: shelf ? Math.round(innerHeight - shelf.getBoundingClientRect().bottom) : null,
        light: light ? Math.round(light.getBoundingClientRect().width) : null,
        nameWeight: cs(name)?.fontWeight,
        picture: cs([...document.querySelectorAll('.os__picture')].pop())?.backgroundImage.replace(/^url\("?|"?\)$/g, '').split('/').pop(),
      }
    }, W)

  // ---- today's desk has none of it; the sheet at the bar's right has the way to it
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=portfolio' })
  let p = t.page
  await p.waitForSelector(`${W} .pf-file`, { timeout: 20000 })
  await p.waitForTimeout(900)
  const now = await desk(p)
  check('as it comes, the desk is today’s: no era on it, its menu bar not striped, its Dock round and clear of the screen’s foot', now.era === null && !now.barStripes && now.shelfRadius !== '0px' && now.shelfFoot > 0, JSON.stringify(now))
  const side = await p.evaluate((W) => ({ side: !!document.querySelector(`${W} .ss-window__side`)?.offsetWidth, chips: !!document.querySelector(`${W} .pf__chips`)?.offsetWidth }), W)
  await p.locator('.menubar__login').click()
  await p.waitForSelector('.account__era', { timeout: 8000 })
  const way = await p.evaluate(() => { const b = document.querySelector('.account__era'); return { says: b.textContent.replace(/\s+/g, ' ').trim(), pressed: b.getAttribute('aria-pressed'), after: !!(b.previousElementSibling?.matches('.account__looks')) } })
  check('the sheet has Change Era under Appearance, marked Beta, and not pressed', way.says === 'Change Era Beta' && way.pressed === 'false' && way.after, JSON.stringify(way))
  await p.locator('.account__era').click()
  await p.waitForTimeout(700)
  const then = await desk(p)
  check('pressed, the desk is 2002’s, and light whatever the appearance: a striped menu bar 22 high with black words, asked for in Lucida Grande', then.era === '2002' && then.theme === 'light' && then.bar === 22 && then.barStripes && then.barInk === 'rgb(0, 0, 0)' && then.font === 'Lucida Grande', JSON.stringify(then))
  check('its Dock is a square pane against the foot of the screen, its desk’s names are bold, and its wallpaper is the era’s own drawing', then.shelfRadius === '0px' && then.shelfFoot === 0 && Number(then.nameWeight) >= 700 && then.picture === 'era-2002.webp', JSON.stringify(then))
  check('a window’s lights are 14 across', then.light === 14, String(then.light))
  const said = await p.evaluate(() => { const b = document.querySelector('.account__era'); return { says: b.textContent.replace(/\s+/g, ' ').trim(), pressed: b.getAttribute('aria-pressed') } })
  check('the button now says the way back', said.says === 'Back to Today It is 2002' && said.pressed === 'true', JSON.stringify(said))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(400)

  // ---- Portfolio is the Finder's window: no list down its side, the verticals a row of small buttons
  const finder = await p.evaluate((W) => {
    const w = document.querySelector(W)
    const cs = (sel) => { const el = w.querySelector(sel); return el ? getComputedStyle(el) : null }
    const box = (sel) => { const el = w.querySelector(sel); return el ? el.getBoundingClientRect() : null }
    const lead = box('.ss-window__bar .lead')
    const head = box('.ss-window__bar .heading')
    const win = w.getBoundingClientRect()
    return {
      side: !!w.querySelector('.ss-window__side')?.offsetWidth,
      chips: [...w.querySelectorAll('.pf__chips .chip')].filter((c) => c.offsetWidth > 0).length,
      chipTall: Math.round(box('.pf__chips .chip')?.height ?? 0),
      title: Math.round(lead?.height ?? 0),
      centred: !!head && Math.abs(head.left + head.width / 2 - (win.left + win.width / 2)) < 12,
      stripes: /repeating-linear-gradient/.test(getComputedStyle(w.querySelector('.ss-window')).backgroundImage),
      ground: cs('.pf__main')?.backgroundColor,
      files: w.querySelectorAll('.pf-file').length,
      foot: Math.round(box('.pf__foot')?.height ?? 0),
      inside: [...w.querySelectorAll('.tools > *, .pf__chips .chip, .pf__foot > *')].every((el) => { const r = el.getBoundingClientRect(); return r.width === 0 || (r.left >= win.left - 1 && r.right <= win.right + 1) }),
    }
  }, W)
  check('today it has its verticals down its side; in 2002 it has none, and they are a row of small buttons 17 high', side.side && !side.chips && !finder.side && finder.chips >= 10 && finder.chipTall === 17, JSON.stringify({ side, finder }))
  check('its bar is 22 high with its name in the middle, on stripes; what is in it is on white, and nothing runs out of the window', finder.title >= 22 && finder.title <= 23 && finder.centred && finder.stripes && finder.ground === 'rgb(255, 255, 255)' && finder.files > 20 && finder.foot >= 20 && finder.foot <= 21 && finder.inside, JSON.stringify(finder))
  await p.locator(`${W} .pf__chips .chip`).nth(1).click()
  await p.waitForTimeout(500)
  const picked = await p.evaluate((W) => ({ on: [...document.querySelectorAll(`${W} .pf__chips .chip[aria-pressed="true"]`)].map((c) => c.textContent.trim()).join(), files: document.querySelectorAll(`${W} .pf-file`).length, title: document.querySelector(`${W} .ss-window__bar .heading`)?.textContent.trim() }), W)
  check('a vertical pressed there is the one shown, and the bar is named for it', picked.on.length > 0 && picked.files > 0 && picked.files < finder.files && picked.title === picked.on, JSON.stringify(picked))
  await p.locator(`${W} .pf-file`).first().click()
  await p.waitForTimeout(400)
  const chosen = await p.evaluate((W) => { const f = document.querySelector(`${W} .pf-file[aria-selected="true"] .pf-file__name`); return f ? { bg: getComputedStyle(f).backgroundColor, ink: getComputedStyle(f).color } : null }, W)
  check('a file picked has its name on pale blue, in black', !!chosen && chosen.bg === 'rgb(199, 220, 250)' && chosen.ink === 'rgb(0, 0, 0)', JSON.stringify(chosen))

  // ---- a menu: striped, its groups parted by a gap; the Shrug menu has the way back
  await p.locator('.menubar__menu').first().click()
  await p.waitForTimeout(400)
  const menu = await p.evaluate(() => { const m = document.querySelector('.menu[data-show]'); const item = m.querySelector('.menu__item'); const rule = m.querySelector('.menu__rule'); return { stripes: /repeating-linear-gradient/.test(getComputedStyle(m).backgroundImage), row: Math.round(item.getBoundingClientRect().height), rule: rule ? getComputedStyle(rule).backgroundColor : null, back: [...m.querySelectorAll('.menu__item')].map((i) => i.textContent.trim()).filter((x) => /Era|Today/.test(x)).join() } })
  check('a menu is striped, a row of it 19 high, its groups parted by a gap and no line; the Shrug menu has Back to Today', menu.stripes && menu.row === 19 && /rgba\(0, 0, 0, 0\)|transparent/.test(menu.rule ?? '') && menu.back === 'Back to Today', JSON.stringify(menu))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)

  // ---- what it draws can be read
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') }).catch(() => p.addScriptTag({ path: path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js') }))
  const axe = await p.evaluate(async () => { const r = await window.axe.run(document.querySelector('.os'), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' ; ')}`) })
  check('axe finds nothing wrong with the desk and the window in 2002', axe.length === 0, axe.join(' | '))

  // ---- it is kept; the menu's way back puts today's desk back, whole
  await p.reload({ waitUntil: 'load' })
  await p.waitForTimeout(1800)
  const kept = await desk(p)
  check('it is kept: after a reload the desk is still 2002’s', kept.era === '2002' && kept.bar === 22, JSON.stringify(kept))
  await p.locator('.menubar__menu').first().click()
  await p.waitForTimeout(300)
  await p.locator('.menu[data-show] .menu__item', { hasText: 'Back to Today' }).click()
  await p.waitForTimeout(700)
  const back = await desk(p)
  check('Back to Today, in the Shrug menu, puts today’s desk back as it was', back.era === null && back.bar === now.bar && !back.barStripes && back.shelfRadius === now.shelfRadius && back.shelfFoot === now.shelfFoot && back.picture === now.picture && back.light === now.light, JSON.stringify({ back, now }))
  check('nothing went wrong on the way', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- an address can ask for it, for that visit; and a phone has none of it
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002' })
  p = t.page
  await p.waitForTimeout(1500)
  const asked = await p.evaluate(() => ({ era: document.querySelector('.os').dataset.era ?? null, kept: localStorage.getItem('shrug:era.v1') }))
  check('?era=2002 in the address shows it for that visit, and keeps nothing', asked.era === '2002' && asked.kept === null, JSON.stringify(asked))
  await t.ctx.close()
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still&era=2002' })
  p = t.page
  await p.waitForTimeout(2500)
  const phone = await p.evaluate(() => ({ era: document.querySelector('.os')?.dataset.era ?? null, button: !!document.querySelector('.account__era') }))
  check('a phone is drawn as it always is: no era on it', phone.era === null, JSON.stringify(phone))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'ALL PASS')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
