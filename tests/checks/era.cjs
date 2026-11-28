// Change Era (Beta): the desk as 2002 would have drawn it (src/os/era.ts, src/styles/era-2002.css). The way to
// it and back, that it is kept, what wears it so far (the menu bar and its menus, the Dock, the desk's icons,
// a window's lights, and Portfolio as the Finder's window), that today's desk is untouched by it, that a phone
// has none of it, and that what it draws can be read (axe, over the desk and the window). And the way out of it
// that is not a button (src/os/EraReboot.tsx, src/os/EraPops.tsx): the script on that year's desk, what it plays
// when it is opened (a Terminal, the outbreak of copies and windows, a freeze, the panel, a start-up), that it
// ends on today's desk with the page loaded again, that it can be left, and that nothing in it moves for
// someone who has asked for less motion.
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
  check('and today’s desk has no script on it', await p.evaluate(() => !document.querySelector('.era-file')))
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

  // ---- the script that should not be opened: on that year's desk, clear of what else is there
  const file = await p.evaluate(() => {
    const f = document.querySelector('.era-file')
    if (!f) return null
    const r = f.getBoundingClientRect()
    const hits = [...document.querySelectorAll('.desk__cell, .sf, .aw, .dock__shelf, .menubar')].filter((el) => { const o = el.getBoundingClientRect(); return o.width > 0 && r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top }).map((el) => el.className.split(' ')[0])
    return { name: f.querySelector('.era-file__name').textContent, says: f.getAttribute('aria-label'), inside: r.left >= 0 && r.top >= 22 && r.right <= innerWidth && r.bottom <= innerHeight, hits }
  })
  check('in 2002 the desk has one more thing on it: a script named do_not_open.command, clear of the widgets, the icons, the bar and the Dock', !!file && file.name === 'do_not_open.command' && /script/.test(file.says) && file.inside && file.hits.length === 0, JSON.stringify(file))
  await p.locator('.era-file').click()
  await p.waitForTimeout(300)
  const one = await p.evaluate(() => ({ picked: document.querySelector('.era-file').hasAttribute('data-picked'), show: !!document.querySelector('.era-show') }))
  check('a click of the mouse picks it, as it does a desk’s icon, and opens nothing', one.picked && !one.show, JSON.stringify(one))

  // ---- the next click opens it. What it plays, watched from start to the page loading again
  await p.evaluate(() => { window.__before = true })
  await p.locator('.era-file').click()
  const seen = { phases: [], pops: 0, kinds: new Set(), copies: 0, skip: false, typed: '', says: new Set(), sick: new Set(), bounce: 0, bands: 0, panic: '', lang: 0, boot: '', bar: 0, pictures: 0, front: 0 }
  let again = false
  for (const until = Date.now() + 40000; Date.now() < until; ) {
    let s = null
    try {
      s = await p.evaluate(() => {
        const show = document.querySelector('.era-show')
        const pops = [...document.querySelectorAll('.era-pops > .era-pop')]
        return {
          before: !!window.__before,
          phase: show?.dataset.phase ?? null,
          pops: pops.length,
          kinds: pops.map((el) => el.className.split(' ').pop().replace('era-pop--', '')),
          copies: document.querySelectorAll('.era-file--copy').length,
          skip: !!document.activeElement?.classList.contains('era-skip'),
          typed: document.querySelector('.era-term pre')?.textContent ?? '',
          says: show?.querySelector('[role="status"]')?.textContent ?? '',
          sick: document.querySelector('.os')?.dataset.sick ?? null,
          bounce: document.querySelector('.dock__item')?.getAnimations().filter((a) => a.playState === 'running').length ?? 0,
          bands: document.querySelectorAll('.era-garbage i').length,
          panic: document.querySelector('.era-panic p')?.textContent ?? '',
          lang: document.querySelectorAll('.era-panic p[lang]').length,
          boot: document.querySelector('.era-boot pre')?.textContent ?? '',
          bar: parseFloat(document.querySelector('.era-starting__bar i')?.style.width ?? '0'),
          pictures: [...document.querySelectorAll('.era-pop img')].filter((img) => img.complete && img.naturalWidth > 0).length,
          // (the windows that are not in front have their lights out)
          front: pops.filter((el) => { const light = el.querySelector('.era-lights i'); return light && /212, 64, 47/.test(getComputedStyle(light).backgroundImage) }).length,
        }
      })
    } catch {
      // (the page is loading again)
    }
    if (s && !s.before) { again = true; break }
    if (s && s.phase) {
      if (seen.phases[seen.phases.length - 1] !== s.phase) seen.phases.push(s.phase)
      seen.pops = Math.max(seen.pops, s.pops)
      s.kinds.forEach((k) => seen.kinds.add(k))
      seen.copies = Math.max(seen.copies, s.copies)
      seen.skip = seen.skip || s.skip
      if (s.typed.length > seen.typed.length) seen.typed = s.typed
      if (s.says) seen.says.add(s.says)
      if (s.sick) seen.sick.add(s.sick)
      if (s.phase === 'outbreak') seen.bounce = Math.max(seen.bounce, s.bounce)
      if (s.phase === 'freeze') seen.frozen = Math.max(seen.frozen ?? 0, s.bounce)
      seen.bands = Math.max(seen.bands, s.bands)
      seen.panic = s.panic || seen.panic
      seen.lang = Math.max(seen.lang, s.lang)
      if (s.boot.length > seen.boot.length) seen.boot = s.boot
      seen.bar = Math.max(seen.bar, s.bar)
      seen.pictures = Math.max(seen.pictures, s.pictures)
      if (s.pops > 3) seen.front = Math.max(seen.front, s.front)
    }
    await p.waitForTimeout(40)
  }
  const kinds = [...seen.kinds]
  check('opened, it plays in order: a Terminal, the outbreak, a freeze, the panel, the screen out, a start-up, and the panel that starts the desk', seen.phases.join() === 'terminal,outbreak,freeze,panic,black,boot,starting', seen.phases.join())
  check('the Terminal types the script’s name, looks around, and turns to errors; the keyboard is on Skip', /you% \.\/do_not_open\.command/.test(seen.typed) && /this will do nicely/.test(seen.typed) && /Bus error/.test(seen.typed) && /Segmentation fault/.test(seen.typed) && /fork: Resource temporarily unavailable/.test(seen.typed) && seen.skip, JSON.stringify({ typed: seen.typed.length, skip: seen.skip }))
  check('it copies itself over the desk, forty times and more, and the Dock’s icons bounce for attention until everything stops', seen.copies >= 40 && seen.bounce > 0 && seen.frozen === 0, JSON.stringify({ copies: seen.copies, bounce: seen.bounce, frozen: seen.frozen }))
  check('windows open faster than they could be closed, each of its own kind: the system’s boxes, Copy, Force Quit, a bomb, a green Terminal, a note, Terminals that print, and six advertisements with their pictures', seen.pops >= 27 && ['term', 'alert', 'copy', 'force', 'bomb', 'hack', 'sticky', 'spew', 'winner', 'chair', 'ram', 'message', 'punch', 'wallpapers'].every((k) => kinds.includes(k)) && seen.pictures >= 5, JSON.stringify({ pops: seen.pops, kinds, pictures: seen.pictures }))
  check('only the window in front has its lights lit', seen.front === 1, String(seen.front))
  check('the desk says it is ill through the outbreak, the freeze and the panel; at the freeze bands of the screen are no longer the screen', ['outbreak', 'freeze', 'panic'].every((k) => seen.sick.has(k)) && seen.bands === 4, JSON.stringify({ sick: [...seen.sick], bands: seen.bands }))
  check('the panel says in four languages that the desktop must restart, and that it will by itself; the start-up finds the year and removes it; the bar fills; and each part is said for someone who cannot see it', /needs to restart/.test(seen.panic) && /by itself/.test(seen.panic) && seen.lang === 4 && /boot -v/.test(seen.boot) && /The year 2002 was found and removed/.test(seen.boot) && /Starting today’s desktop/.test(seen.boot) && seen.bar === 100 && seen.says.size === 6, JSON.stringify({ panic: seen.panic, lang: seen.lang, boot: seen.boot.length, bar: seen.bar, says: seen.says.size }))
  check('and then the page is loaded again', again)
  await p.waitForSelector('.menubar', { timeout: 20000 })
  await p.waitForTimeout(1200)
  const after = await p.evaluate(() => ({ era: document.querySelector('.os').dataset.era ?? null, sick: document.querySelector('.os').dataset.sick ?? null, kept: localStorage.getItem('shrug:era.v1'), search: location.search, file: !!document.querySelector('.era-file'), show: !!document.querySelector('.era-show'), stripes: /repeating-linear-gradient/.test(getComputedStyle(document.querySelector('.menubar')).backgroundImage) }))
  check('as today’s desk: no era on it or in the address, the year kept is today’s, and no script', after.era === null && after.sick === null && after.kept === 'now' && after.search === '?still&empty' && !after.file && !after.show && !after.stripes, JSON.stringify(after))
  check('nothing went wrong in it', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- it can be left: by the keyboard it is opened at once, and Escape puts today's desk back with no restart
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002' })
  p = t.page
  await p.waitForSelector('.era-file', { timeout: 20000 })
  await p.waitForTimeout(800)
  await p.evaluate(() => { window.__before = true })
  await p.locator('.era-file').focus()
  await p.keyboard.press('Enter')
  // (each part of it is brief where the desk is held still: it is waited for frame by frame)
  await p.waitForFunction(() => document.querySelector('.era-show')?.dataset.phase === 'outbreak' && document.querySelectorAll('.era-file--copy').length > 3, null, { polling: 'raf', timeout: 15000 })
  const mid = await p.evaluate(() => ({ sick: document.querySelector('.os').dataset.sick ?? null, copies: document.querySelectorAll('.era-file--copy').length, pointer: getComputedStyle(document.querySelector('.menubar')).cursor }))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(500)
  const left = await p.evaluate(() => ({ before: !!window.__before, era: document.querySelector('.os').dataset.era ?? null, sick: document.querySelector('.os').dataset.sick ?? null, show: !!document.querySelector('.era-show'), file: !!document.querySelector('.era-file'), copies: document.querySelectorAll('.era-file--copy').length, search: location.search, bounce: document.querySelector('.dock__item').getAnimations().length, pointer: getComputedStyle(document.querySelector('.menubar')).cursor }))
  check('Enter on it opens it at once; Escape, part-way through the outbreak, leaves it: today’s desk, the page not loaded again, no copies, nothing bouncing, the pointer back', mid.sick === 'outbreak' && mid.copies > 3 && mid.pointer === 'none' && left.before && left.era === null && left.sick === null && !left.show && !left.file && left.copies === 0 && left.search === '?still&empty' && left.bounce === 0 && left.pointer !== 'none', JSON.stringify({ mid, left }))
  await t.ctx.close()

  // ---- someone who has asked for less motion is shown the same windows with nothing in them moving. Skip leaves it
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002', reducedMotion: true })
  p = t.page
  await p.waitForSelector('.era-file', { timeout: 20000 })
  await p.waitForTimeout(800)
  await p.locator('.era-file').dblclick()
  const less = await p.evaluate(async () => {
    for (const until = Date.now() + 15000; Date.now() < until && !(document.querySelector('.era-show')?.dataset.phase === 'outbreak' && document.querySelectorAll('.era-pops > .era-pop').length > 12); ) await new Promise((r) => requestAnimationFrame(r))
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const moving = document.getAnimations().filter((a) => { const el = a.effect?.target; return el && (el.closest('.era-show') || el.closest('.dock') || el.closest('.era-file--copy')) })
    return { phase: document.querySelector('.era-show')?.dataset.phase ?? null, pops: document.querySelectorAll('.era-pops > .era-pop').length, moving: moving.length, what: moving.slice(0, 4).map((a) => a.animationName ?? a.transitionProperty ?? '?') }
  })
  check('with less motion asked for, the same windows open and nothing in them moves: nothing bounces, runs, turns or blinks', less.phase === 'outbreak' && less.pops > 12 && less.moving === 0, JSON.stringify(less))
  await p.locator('.era-skip').click()
  await p.waitForTimeout(400)
  const skipped = await p.evaluate(() => ({ era: document.querySelector('.os').dataset.era ?? null, show: !!document.querySelector('.era-show') }))
  check('Skip leaves it too', skipped.era === null && !skipped.show, JSON.stringify(skipped))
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
