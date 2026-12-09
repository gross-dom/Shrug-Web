// Change Era (Beta): the desk as 2002 would have drawn it (src/os/era.ts, src/styles/era-2002.css). The way to
// it and back, that it is kept, what wears it so far (the menu bar and its menus, the Dock, the desk's icons,
// a window's lights, and Portfolio as the Finder's window), that today's desk is untouched by it, that a phone
// has none of it, and that what it draws can be read (axe, over the desk and the window). And the way out of it
// that is not a button (src/os/EraReboot.tsx, src/os/EraPops.tsx): the script on that year's desk, what it plays
// when it is opened (a Terminal, the outbreak of copies and windows, a freeze, the panel, a start-up), that it
// ends on today's desk with the page loaded again, that it can be left, and that nothing in it moves for
// someone who has asked for less motion. And the year across the rest of the desk (era-2002-windows.css,
// era-2002-apps.css): the bar every window wears, the browser's bars round what would have been a page, each
// application after the one it would have been, the player Spotify is drawn as, what is left out on the
// desk, and the sheet to log in. And what a pass over every window and flow found (29 Nov): the Dock ending
// in the Trash, an icon put in the Dock keeping what it is that year, the Window menu naming every window,
// one appearance, a clock without a date, a desk that wears that year's own picture and no other,
// a message being written as the one chosen, the assistant's way back clear of the bar, a search field that
// shows it has the keyboard, and the screen saver as that year had one. And the icons of that year, which are
// that system's own pictures and not tiles (os/icons-2002.tsx, public/icons/2002), as is the picture on the desk. And what Dom's pictures of that system's own showed (29 Nov): the
// Dock's pane flat and close-set, the Finder's window with its count under the toolbar, a window that is not in
// front seen through at its bar, and Shrug's mark in blue gel where that system had its X.
// And the desk of 30 Nov as that year has it (Dom): Bench, the folder by itself in the desk's corner, with Updates,
// Investor Portal, QuickTime Player and Weather in it and not out on the desk; and no Hall of Fame or Notepad,
// which are today's alone. That year keeps the names ArtStore, Books and Jukebox, and its weather note.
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
  check('the sheet has Change Era under Appearance, marked (Beta), and not pressed', way.says === 'Change Era (Beta)' && way.pressed === 'false' && way.after, JSON.stringify(way))
  // (Dom, 30 Nov: "can just look like the other buttons in that menu (like Open my VIP and just put beta in brackets after)")
  const row = await p.evaluate(() => { const b = document.querySelector('.account__era'); const s = getComputedStyle(b); return { row: b.classList.contains('account__row'), height: s.height, fill: s.backgroundColor, size: s.fontSize, parts: b.children.length } })
  check('it is a row of the sheet’s menu like the others: their height and size, no fill of its own, no badge or picture in it', row.row && row.height === '28px' && row.size === '13px' && /rgba\(0, 0, 0, 0\)|transparent/.test(row.fill) && row.parts === 0, JSON.stringify(row))
  await p.locator('.account__era').click()
  await p.waitForTimeout(700)
  const then = await desk(p)
  check('pressed, the desk is 2002’s, and light whatever the appearance: a striped menu bar 22 high with black words, asked for in Lucida Grande', then.era === '2002' && then.theme === 'light' && then.bar === 22 && then.barStripes && then.barInk === 'rgb(0, 0, 0)' && then.font === 'Lucida Grande', JSON.stringify(then))
  check('its Dock is a square pane against the foot of the screen, its desk’s names are bold, and its wallpaper is that system’s own desktop picture', then.shelfRadius === '0px' && then.shelfFoot === 0 && Number(then.nameWeight) >= 700 && then.picture === '10-2-jaguar.jpg', JSON.stringify(then))
  check('a window’s lights are 14 across', then.light === 14, String(then.light))
  const said = await p.evaluate(() => { const b = document.querySelector('.account__era'); return { says: b.textContent.replace(/\s+/g, ' ').trim(), pressed: b.getAttribute('aria-pressed') } })
  check('the row now says the way back', said.says === 'Back to Today' && said.pressed === 'true', JSON.stringify(said))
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
      stripes: ['.ss-window__bar .lead', '.ss-window__bar .tools', '.pf__chips', '.pf__foot'].every((sel) => /repeating-linear-gradient/.test(cs(sel)?.backgroundImage ?? '')),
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


  // ---- every window wears the year: a bar across its head, 22 high, its name in the middle and the lights in it.
  //      What would have been a page then is in a browser's window; the rest are the system's own
  const PAGES = { artstore: 'artstore', books: 'books', workspace: 'workspace', myvip: 'myvip', weather: 'weather', arcade: 'arcade' }
  // (Bench is the folder in the desk's corner, with what is no longer out on the desk in it; Hall of Fame and
  // Notepad (which was Write until 1 Dec) are today's alone, as ModRetro is, and say so there: Dom, 30 Nov)
  const NATIVE = ['messages', 'notes', 'about', 'terminal', 'mail', 'wallpapers', 'updates', 'portal', 'preview', 'quicktime', 'photobooth', 'youtube', 'modretro', 'investors', 'spotify', 'trash', 'bench', 'halloffame', 'notepad', 'write']
  const frames = {}
  const looks = {}
  const later = {}
  const scans = []
  for (const app of [...NATIVE, ...Object.keys(PAGES)]) {
    t = await A.open(browser, { device: 'desktop', base: BASE, query: `still&empty&era=2002&open=${app}` })
    p = t.page
    // (Accredited Investors Only needs no account since the evening of 1 Dec: its window opens for a visitor, as the others do)
    await p.waitForSelector('.wf[data-open] .wf__title', { timeout: 20000 })
    await p.waitForTimeout(1300)
    frames[app] = await p.evaluate(() => {
      const w = document.querySelector('.wf[data-open]')
      const r = w.getBoundingClientRect()
      const title = w.querySelector('.wf__title')
      const tr = title.getBoundingClientRect()
      const name = title.querySelector('span').getBoundingClientRect()
      const lights = w.querySelector('.wf__lights').getBoundingClientRect()
      const content = w.querySelector('.wf__content').getBoundingClientRect()
      const bars = w.querySelector('.wf__browser')
      return {
        titled: w.dataset.titled,
        name: title.textContent.trim(),
        label: w.getAttribute('aria-label'),
        high: Math.round(tr.height),
        across: Math.round(tr.width) === Math.round(r.width) && Math.round(tr.top) === Math.round(r.top),
        centred: Math.abs(name.left + name.width / 2 - (r.left + r.width / 2)) < 2,
        ground: /repeating-linear-gradient/.test(getComputedStyle(title).backgroundImage),
        lights: [Math.round(lights.top - tr.top), Math.round(lights.left - tr.left), Math.round(lights.height)].join(),
        under: Math.round(content.top - tr.bottom),
        foot: Math.round(r.bottom - content.bottom),
        kitLights: [...w.querySelectorAll('.ss-window__lights')].filter((el) => el.offsetWidth > 0 && getComputedStyle(el).visibility !== 'hidden').length,
        tools: bars ? [...bars.querySelectorAll('.wf__browser-tool')].map((el) => el.textContent.trim()).join() : null,
        url: bars?.querySelector('.wf__browser-url')?.textContent.trim() ?? null,
        from: w.querySelector('.wf__browser-foot')?.textContent.trim() ?? null,
        hidden: bars ? bars.getAttribute('aria-hidden') === 'true' && !bars.querySelector('button, a, input') : null,
        host: location.host,
      }
    })
    frames[app].errors = A.realErrors(t.errors).length
    await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') }).catch(() => p.addScriptTag({ path: path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js') }))
    const found = await p.evaluate(async () => { const r = await window.axe.run(document.querySelector('.os'), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`) })
    if (found.length) scans.push(`${app}: ${found.join(' | ')}`)
    const css = (sel, prop) => p.evaluate(([sel, prop]) => { const el = document.querySelector(`.wf[data-open] ${sel}`); return el ? getComputedStyle(el)[prop] : null }, [sel, prop])
    if (app === 'notes') {
      // (it is dragged by its bar)
      const bar = await p.locator('.wf[data-open] .wf__title').boundingBox()
      const was = await p.locator('.wf[data-open]').boundingBox()
      await p.mouse.move(bar.x + bar.width / 2 + 90, bar.y + 10)
      await p.mouse.down()
      await p.mouse.move(bar.x + bar.width / 2 + 150, bar.y + 50, { steps: 6 })
      await p.mouse.up()
      await p.waitForTimeout(400)
      const is = await p.locator('.wf[data-open]').boundingBox()
      looks.dragged = [Math.round(is.x - was.x), Math.round(is.y - was.y)].join()
      looks.notes = { head: await css('.side-label', 'height'), picked: await css('.faq-row[aria-current="true"]', 'backgroundColor'), title: await css('.faq__title', 'fontFamily'), ...(await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); const bar = w.querySelector('.ss-window__bar'); const side = w.querySelector('.ss-window__side').getBoundingClientRect(); const body = w.querySelector('.faq__body').getBoundingClientRect(); const note = w.querySelector('.faq__note'); const band = getComputedStyle(note, '::before'); const ask = bar.querySelector('.faq-ask'); return { keys: [...bar.querySelectorAll('.faq-help__key small')].map((k) => k.textContent).join(), ask: ask?.querySelector('small')?.textContent ?? null, field: !!ask?.querySelector('input') && !w.querySelector('.ss-window__side input'), askRight: !!ask && ask.getBoundingClientRect().left > bar.getBoundingClientRect().left + bar.getBoundingClientRect().width / 2, drawer: side.left >= body.right - 1, band: `${band.height} ${/linear-gradient/.test(band.backgroundImage)}`, icon: /help-viewer\.png/.test(getComputedStyle(w.querySelector('.faq__title')).backgroundImage), previews: [...w.querySelectorAll('.faq-row .ss-row__preview')].filter((el) => el.offsetHeight > 0).length, named: [...bar.querySelectorAll('.ss-window__title, .ss-window__heading')].filter((el) => el.offsetWidth > 0).length } })) }
      await p.locator('.wf[data-open] .search input').first().focus()
      await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab'); await p.waitForTimeout(200)
      looks.notes.glow = await p.evaluate(() => getComputedStyle(document.querySelector('.wf[data-open] .search')).boxShadow)
    }
    if (app === 'messages') looks.messages = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); const text = w.querySelector('.ss-bubble__text'); const rows = [...w.querySelectorAll('.conv')]; const stamp = w.querySelector('.chat-stamp'); return { ink: getComputedStyle(text).color, face: getComputedStyle(text).fontFamily.split(',')[0].replace(/["']/g, ''), picked: getComputedStyle(rows[0]).backgroundColor, second: getComputedStyle(rows[1]).backgroundColor, corner: getComputedStyle(w.querySelector('.conv .ss-avatar, .conv .shrug-avatar')).borderRadius, metal: [w.querySelector('.wf__title'), w.querySelector('.wf__content > .ss-window')].map((e) => /repeating-linear-gradient/.test(getComputedStyle(e).backgroundImage) && /linear-gradient\(to right, rgb\(185, 185, 185\)/.test(getComputedStyle(e).backgroundImage)).join(), list: /repeating-linear-gradient/.test(getComputedStyle(w.querySelector('.conv-list')).backgroundImage), end: (() => { const row = rows[1].getBoundingClientRect(); const pic = rows[1].querySelector('.ss-avatar, .shrug-avatar, .chat-face').getBoundingClientRect(); const name = rows[1].querySelector('.ss-row__title').getBoundingClientRect(); return pic.left > name.left && row.right - pic.right < 12 && pic.top >= row.top && pic.bottom <= row.bottom })(), search: !!w.querySelector('.chat-side__top')?.offsetWidth, said: (() => { const sc = getComputedStyle(w.querySelector('.chat__scroll')); return `${sc.backgroundColor} ${/inset/.test(sc.boxShadow)}` })(), keys: [...w.querySelectorAll('.im-pencil, .chat-info .tool__cap, .composer__plus')].map((k) => `${getComputedStyle(k).height} ${getComputedStyle(k).borderTopLeftRadius}`).join(), service: [...stamp.querySelectorAll('b')].filter((b) => b.offsetWidth > 0).map((b) => b.textContent).join() } })
    if (app === 'about') looks.about = { bar: await css('.ss-window__bar', 'display'), face: (await css('.about__name', 'fontFamily')).split(',')[0].replace(/["']/g, ''), serif: /serif$/.test((await css('.about__name', 'fontFamily')).trim()) && !/sans-serif$/.test((await css('.about__name', 'fontFamily')).trim()), card: await css('.about__facts', 'backgroundColor') }
    if (app === 'terminal') looks.terminal = { ground: await css('.term__body', 'backgroundColor'), ink: await css('.term__then', 'color'), face: (await css('.term__then', 'fontFamily')).split(',')[0].replace(/["']/g, ''), size: await css('.term__then', 'fontSize'), lines: await p.evaluate(() => [...document.querySelectorAll('.wf[data-open] .term__log > *')].slice(0, 3).map((el) => el.textContent)), entry: await p.evaluate(() => document.querySelector('.wf[data-open] .term__entry span')?.textContent ?? null) }
    if (app === 'wallpapers')
      looks.wallpapers = await p.evaluate(() => {
        const w = document.querySelector('.wf[data-open]')
        return { todays: !!w.querySelector('.vip__browse, .walls__grid, .walls-auto, .wp-page, .wp-tile, .wp-auto'), pane: !!w.querySelector('.dp, .dp-strip, .dp-tools'), says: w.querySelector('.notyet__what')?.textContent.trim(), small: w.querySelector('.notyet__small')?.textContent.trim(), back: w.querySelector('.notyet__box button')?.textContent.trim() }
      })
    // (what is today's alone: its window in 2002 says it is not there, and has nothing of today's in it)
    if (app === 'modretro' || app === 'halloffame' || app === 'notepad' || app === 'write') later[app] = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); return { what: w.querySelector('.notyet__what')?.textContent.trim() ?? null, small: w.querySelector('.notyet__small')?.textContent.trim() ?? null, back: w.querySelector('.notyet__box button')?.textContent.trim() ?? null, todays: !!w.querySelector('.mdwin, .md-shelf, .md-tile, .hfwin, .mr-chips, .mr-post, .pgwin, .pg-side, .pg-row, iframe') } })
    // (the folder in the desk's corner: what is in it, as that year draws it, and that one click opens a thing in it)
    if (app === 'bench') {
      looks.bench = await p.evaluate(() => {
        const w = document.querySelector('.wf[data-open]')
        const of = (svg) => (svg && svg.dataset.own && svg.querySelector('image') && !svg.querySelector('path, rect, circle, ellipse, linearGradient') ? svg.dataset.own : null)
        const items = [...w.querySelectorAll('.bench__item')]
        const lock = w.querySelector('.bench__item[data-bench="updates"] svg[data-own] image[data-lock]')
        const folder = w.querySelector('.bench__item[data-bench="updates"] svg')?.getBoundingClientRect()
        const lr = lock?.getBoundingClientRect()
        return { says: items.map((b) => `${b.dataset.bench}=${b.getAttribute('aria-label')}`).join(' | '), names: items.map((b) => b.querySelector('.bench__name').textContent.replace(/\s+/g, ' ').trim()).join(' | '), own: Object.fromEntries(items.map((b) => [b.dataset.bench, of(b.querySelector('.bench__icon svg'))])), sizes: [...new Set(items.map((b) => Math.round(b.querySelector('.bench__icon svg').getBoundingClientRect().width)))], lock: lock ? { file: lock.getAttribute('href').split('/').pop(), lowerLeft: lr.left - folder.left < 4 && folder.bottom - lr.bottom < 4 && lr.width < folder.width * 0.6 } : null, foot: w.querySelector('.portal__foot')?.textContent.replace(/\s+/g, ' ').trim() ?? null, inside: items.every((b) => { const r = b.getBoundingClientRect(); const o = w.getBoundingClientRect(); return r.left >= o.left && r.right <= o.right && r.bottom <= o.bottom }) }
      })
      await p.locator('.wf[data-open] .bench__item[data-bench="weather"]').click()
      await p.waitForSelector('.wf[data-open][data-app="weather"] .wf__title', { timeout: 8000 }).catch(() => {})
      await p.waitForTimeout(600)
      looks.bench.opened = await p.evaluate(() => { const w = document.querySelector('.wf[data-active]'); return { front: w?.dataset.app ?? null, titled: w?.dataset.titled ?? null, era: document.querySelector('.os').dataset.era ?? null, still: !!document.querySelector('.wf[data-open][data-app="bench"]') } })
    }
    if (app === 'updates') looks.updates = { button: [await css('.v-btn--pill', 'height'), await css('.v-btn--pill', 'borderRadius')].join(), second: await css('.upd-row:nth-child(2)', 'backgroundColor') }
    if (app === 'quicktime') looks.quicktime = { metal: /185, 185, 185/.test(await css('.wf__title', 'backgroundImage')) && /185, 185, 185/.test(await css('.wf__content > .ss-window', 'backgroundImage')), display: /223, 230, 203/.test(await css('.qt-lcd', 'backgroundImage')) }
    if (app === 'preview') looks.preview = { page: await css('.pv-main', 'backgroundColor'), keys: await css('.v-tb', 'height') }
    if (app === 'spotify') {
      const read = () => p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); return { player: !!w.querySelector('.tn'), todays: !!w.querySelector('.sp-now, .sp-main'), keys: [...w.querySelectorAll('.tn-keys button')].map((b) => b.getAttribute('aria-label')).join(), source: [...w.querySelectorAll('.tn-source button')].map((b) => b.textContent.trim()), rows: w.querySelectorAll('.tn-rows li .tn-row:not(.head)').length, on: w.querySelector('.tn-row.on span:nth-child(2)')?.textContent ?? null, says: w.querySelector('.tn-lcd b')?.textContent ?? null, metal: /185, 185, 185/.test(getComputedStyle(w.querySelector('.wf__title')).backgroundImage), host: !!w.querySelector('.tn-side .sp-host'), line: !!w.querySelector('.tn-line input[type="range"]') } })
      const first = await read()
      await p.locator('.wf[data-open] .tn-rows li:nth-child(3) .tn-row').click()
      await p.waitForTimeout(500)
      const picked = await read()
      await p.locator('.wf[data-open] .tn-source button').nth(1).click()
      await p.waitForTimeout(400)
      const other = await read()
      await p.locator('.wf[data-open] .tn-search input').fill('zzzz')
      await p.waitForTimeout(300)
      const none = await p.evaluate(() => ({ rows: document.querySelectorAll('.wf[data-open] .tn-rows li .tn-row:not(.head)').length, says: document.querySelector('.wf[data-open] .tn-none')?.textContent ?? null }))
      looks.spotify = { first, picked: { on: picked.on, says: picked.says }, other: { rows: other.rows, current: await p.evaluate(() => document.querySelector('.wf[data-open] .tn-source button[aria-current="true"]')?.textContent.trim()) }, none }
    }
    if (app === 'artstore') looks.desk = await p.evaluate(() => { const note = getComputedStyle(document.querySelector('.sf')); return { note: note.backgroundColor, corner: note.borderTopLeftRadius, face: note.fontFamily.split(',')[0].replace(/["']/g, ''), print: !!document.querySelector('.aw'), page: getComputedStyle(document.querySelector('.wf[data-open] .wf__content > .ss-window')).fontFamily === getComputedStyle(document.querySelector('.wf[data-open] .wf__title')).fontFamily } })
    // (the stores as that year had them: a page of tables on the same catalogue, and an order form on the page)
    const es = () => p.evaluate(() => {
      const w = document.querySelector('.wf[data-open]')
      const link = w.querySelector('.es-item .es-link')
      return { page: !!w.querySelector('.es'), frame: !!w.querySelector('iframe'), face: getComputedStyle(w.querySelector('.es')).fontFamily.split(',')[0], tabs: [...w.querySelectorAll('.es-tab')].map((b) => b.textContent.trim() + (b.getAttribute('aria-current') ? '*' : '')).join(), items: w.querySelectorAll('.es-item').length, across: w.querySelector('.es-grid tr')?.children.length ?? 0, side: w.querySelectorAll('.es-side li').length, money: /\$\d/.test(w.querySelector('.es-main').textContent), names: [...w.querySelectorAll('.es-item .es-link')].map((el) => el.textContent), hows: [...w.querySelectorAll('.es-item__how')].map((el) => el.textContent), link: link ? `${getComputedStyle(link).textDecorationLine} ${getComputedStyle(link).color}` : null, round: [...w.querySelectorAll('.es *')].filter((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius) > 0 && el.tagName !== 'circle').length }
    })
    const product = () => p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); return { name: w.querySelector('.es-page h1')?.textContent ?? null, price: w.querySelector('.es-price')?.textContent ?? null, stands: [...w.querySelectorAll('.es-facts tr')].find((tr) => tr.querySelector('th')?.textContent.trim() === 'Availability')?.querySelector('td')?.textContent ?? null, ships: [...w.querySelectorAll('.es-facts tr')].find((tr) => tr.querySelector('th')?.textContent.trim() === 'Shipping')?.querySelector('td')?.textContent ?? null, order: w.querySelector('.es-order .es-btn')?.textContent.trim() ?? null, says: w.querySelector('.es-order small')?.textContent ?? null, pay: !!w.querySelector('iframe, input, form'), told: w.querySelector('.es-page__about > p:not(.es-order)')?.textContent ?? '', crumbs: w.querySelector('.es-crumbs').textContent.replace(/\s+/g, ' ').trim() } })
    if (app === 'artstore') {
      const shelf = await es()
      await p.locator('.wf[data-open] .es-item').first().click()
      await p.waitForTimeout(400)
      const page = await product()
      // (a piece is sold two ways, on acrylic and framed, which is called Museum since 1 Dec: in 2002 the way is still chosen from a menu on its page)
      const made = () => p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); const menu = w.querySelector('#es-way'); return { size: [...w.querySelectorAll('.es-facts tr')].find((tr) => tr.querySelector('th')?.textContent.trim() === 'Size')?.querySelector('td')?.textContent ?? null, label: w.querySelector('label[for="es-way"]')?.textContent ?? null, ways: [...(menu?.options ?? [])].map((o) => `${o.textContent}${o.selected ? '*' : ''}`).join(), price: w.querySelector('.es-price')?.textContent ?? null, name: w.querySelector('.es-page h1')?.textContent ?? null, pic: (w.querySelector('.es-pic--large img')?.src ?? '').split('/').pop() } })
      page.made = await made()
      await p.locator('.wf[data-open] #es-way').selectOption({ label: 'Museum' })
      await p.waitForTimeout(300)
      page.framed = await made()
      await p.locator('.wf[data-open] #es-way').selectOption({ label: 'Acrylic' })
      await p.waitForTimeout(300)
      // (ordering is on the page, in 2002: Dom, 30 Nov, "Allow the checkout inside … rather than jumping back to the modern version")
      await p.locator('.wf[data-open] .es-order .es-btn').click()
      await p.waitForTimeout(700)
      const form = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); const f = w.querySelector('.es-form'); return { era: document.querySelector('.os').dataset.era ?? null, open: w.dataset.app, head: f?.querySelector('h1')?.textContent.replace(/\s+/g, ' ').trim() ?? null, parts: [...(f?.querySelectorAll('h2') ?? [])].map((h) => h.textContent.trim()), rows: [...(f?.querySelectorAll('.es-cart tbody tr') ?? [])].map((tr) => [...tr.children].map((c) => c.textContent.replace(/\s+/g, ' ').trim()).join(' ')), fields: [...(f?.querySelectorAll('input, textarea') ?? [])].map((i) => i.name || i.id || i.getAttribute('aria-label')), promo: { says: f?.querySelector('.es-promo .ui-promo__in')?.placeholder ?? null, go: f?.querySelector('.es-promo .ui-promo__go')?.textContent.trim() ?? null, field: f?.querySelector('.es-promo .ui-promo__in') ? getComputedStyle(f.querySelector('.es-promo .ui-promo__in')).borderRadius : null, button: f?.querySelector('.es-promo .ui-promo__go') ? getComputedStyle(f.querySelector('.es-promo .ui-promo__go')).backgroundColor : null }, pay: f?.querySelector('.es-pay .ui-btn')?.textContent.trim() ?? null, wallet: !!f?.querySelector('.es-pay .ui-btn.sec') || /Apple Pay/.test(f?.textContent ?? ''), demo: f?.querySelector('.es-pay .es-note')?.textContent ?? null, crumbs: w.querySelector('.es-crumbs').textContent.replace(/\s+/g, ' ').trim(), frame: !!w.querySelector('iframe'), face: getComputedStyle(f).fontFamily.split(',')[0], button: getComputedStyle(f.querySelector('.es-pay .ui-btn')).backgroundColor, field: getComputedStyle(f.querySelector('#es-order-name')).borderRadius } })
      // (a referral email entered on the form, and taken back again: an address works as a code does where the store
      // keeps it, and any other is refused. Dom, 2 Dec)
      const cart = () => p.evaluate(() => { const f = document.querySelector('.wf[data-open] .es-form'); return { rows: [...f.querySelectorAll('.es-cart tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent.replace(/\s+/g, ' ').trim()).join(' ')).join(' | '), pay: f.querySelector('.es-pay .ui-btn')?.textContent.trim() ?? null, said: f.querySelector('.es-promo [role="alert"]')?.textContent ?? null, on: f.querySelector('.es-promo.is-on span')?.textContent.replace(/\s+/g, ' ').trim() ?? null, undo: f.querySelector('.es-promo.is-on .ui-promo__go')?.textContent.trim() ?? null } })
      const enter = async (typed) => { await p.locator('.wf[data-open] .es-promo .ui-promo__in').fill(typed); await p.locator('.wf[data-open] .es-promo .ui-promo__go').click(); await p.waitForTimeout(800); return cart() }
      const coupon = { strange: await enter('someone@example.com'), referred: await enter('Friend@Example.com') }
      await p.locator('.wf[data-open] .es-promo .ui-promo__go').click()
      await p.waitForTimeout(400)
      coupon.takenBack = await cart()
      const said = []
      const press = async () => { await p.locator('.wf[data-open] .es-pay .ui-btn').click(); await p.waitForTimeout(400); return p.evaluate(() => document.querySelector('.wf[data-open] .es-said')?.textContent ?? null) }
      said.push(await press())
      await p.locator('#es-order-name').fill('Robin Vale')
      said.push(await press())
      await p.locator('#es-order-email').fill('robin@example.test')
      said.push(await press())
      await p.locator('.wf[data-open] textarea.es-input').fill('Robin Vale\n12 Hill Street\nSan Francisco, CA 94110')
      await p.locator('.wf[data-open] .es-pay .ui-btn').click()
      await p.waitForSelector('.wf[data-open] .es-form[data-at="done"]', { timeout: 10000 })
      const done = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); const f = w.querySelector('.es-form'); return { era: document.querySelector('.os').dataset.era ?? null, head: f.querySelector('h1').textContent, facts: [...f.querySelectorAll('.es-facts tr')].map((tr) => [...tr.children].map((c) => c.textContent.replace(/\s+/g, ' ').trim()).join(' ')), says: f.textContent.replace(/\s+/g, ' '), keys: [...f.querySelectorAll('.es-order .es-btn')].map((b) => b.textContent.trim()).join() } })
      await p.locator('.wf[data-open] .es-form .es-btn', { hasText: 'Continue shopping' }).click()
      await p.waitForTimeout(500)
      const after = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); return { shelf: w.querySelectorAll('.es-item').length, form: !!w.querySelector('.es-form'), first: w.querySelector('.es-item__how')?.textContent ?? null } })
      looks.art = { shelf, page, form, coupon, said, done, after }
    }
    if (app === 'books') looks.books = await es()
    if (app === 'workspace') {
      const shelf = await es()
      await p.locator('.wf[data-open] .es-side .es-link').nth(1).click()
      await p.waitForTimeout(400)
      const page = await product()
      // (a visitor can order a chair, now that it has a price for them: Dom, 1 Dec. The form is looked at, and not sent)
      await p.locator('.wf[data-open] .es-order .es-btn').click()
      await p.waitForTimeout(700)
      const form = await p.evaluate(() => { const f = document.querySelector('.wf[data-open] .es-form'); return f ? { era: document.querySelector('.os').dataset.era ?? null, parts: [...f.querySelectorAll('h2')].map((h) => h.textContent.trim()).join(' | '), rows: [...f.querySelectorAll('.es-cart tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent.replace(/\s+/g, ' ').trim()).join(' ')).join(' | '), pay: f.querySelector('.es-pay .ui-btn')?.textContent.trim() ?? null, points: !!f.querySelector('.es-input--points'), struck: f.querySelectorAll('s').length, account: !!document.querySelector('.account') } : { account: !!document.querySelector('.account') } })
      looks.chairs = { shelf, page, form }
    }
    if (app === 'myvip') looks.yours = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); return { head: w.querySelector('.es h1').textContent, says: w.querySelector('.es-main p').textContent, button: w.querySelector('.es-main .es-btn')?.textContent.trim() ?? null, tabs: [...w.querySelectorAll('.es-tab')].map((b) => b.textContent.trim() + (b.getAttribute('aria-current') ? '*' : '')).join(), frame: !!w.querySelector('iframe') } })
    if (app === 'weather') {
      await p.waitForFunction(() => document.querySelectorAll('.wf[data-open] .es-table .es-price').length >= 4, null, { timeout: 15000 }).catch(() => {})
      looks.weather = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); return { places: [...w.querySelectorAll('.es-table tbody th')].map((th) => th.textContent.trim()), heads: [...w.querySelectorAll('.es-table thead th')].map((th) => th.textContent.trim()).join(), now: [...w.querySelectorAll('.es-table .es-price')].map((td) => td.textContent.trim()), skies: w.querySelectorAll('.es-table .es-sky').length, foot: w.querySelector('.es-foot').textContent.replace(/\s+/g, ' ').trim(), glass: !!w.querySelector('.wx, canvas, .weather'), lines: [...w.querySelectorAll('.es-table tbody tr')].map((tr) => [...tr.children].filter((c) => !c.matches('.es-price')).map((c) => { const walk = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let n; let last = null; while ((n = walk.nextNode())) if (n.textContent.trim()) last = n; if (!last) return null; const r = document.createRange(); r.selectNodeContents(last); return Math.round(r.getBoundingClientRect().bottom) }).filter((y) => y !== null)) } })
    }
    if (app === 'mail') {
      // (Mail asks for its password in that year too, before it shows anything: lib.cjs, unlockMail)
      await A.unlockMail(p)
      const inbox = await p.evaluate(() => {
        const w = document.querySelector('.wf[data-open]')
        const r = (el) => el.getBoundingClientRect()
        const tools = [...w.querySelectorAll('.m2-tool')]
        return {
          todays: !!w.querySelector('.mailwin, .sh, .mail, .es'),
          tools: tools.map((b) => `${b.textContent.trim()}${b.getAttribute('aria-disabled') === 'true' ? '-' : ''}`).join(),
          pictures: tools.every((b) => { const img = b.querySelector('img'); return img.complete && img.naturalWidth > 0 && /\/icons\/2002\/mail-/.test(img.src) }),
          named: tools.every((b) => r(b.lastElementChild).top >= r(b.querySelector('img')).bottom - 1),
          line: new Set(tools.map((b) => Math.round(r(b.querySelector('img')).bottom))).size,
          bar: `${Math.round(r(w.querySelector('.m2-tools')).height)} ${/rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(w.querySelector('.m2-tools')).backgroundColor)}`,
          field: Math.round(r(w.querySelector('.m2-search .search')).right) > Math.round(r(tools[tools.length - 1]).right) && Math.round(r(w.querySelector('.m2-search .search')).right) <= Math.round(r(w.querySelector('.m2-tools')).right),
          search: w.querySelector('.m2-search small')?.textContent ?? null,
          status: w.querySelector('.m2-status')?.textContent ?? null,
          heads: [...w.querySelectorAll('.m2-list thead th')].map((th) => th.textContent.trim()).join(),
          sorted: w.querySelector('.m2-list th[aria-sort]')?.textContent.trim() ?? null,
          rows: w.querySelectorAll('.m2-list tbody tr').length,
          row: Math.round(r(w.querySelector('.m2-list tbody tr')).height),
          kept: w.querySelectorAll('.m2-list tbody .m2-dot img').length,
          boxes: [...w.querySelectorAll('.m2-drawer li')].map((li) => li.textContent.trim()).join(),
          drawer: Math.round(r(w.querySelector('.m2-drawer')).left) >= Math.round(r(w.querySelector('.m2-main')).right) - 1 && Math.round(r(w.querySelector('.m2-drawer')).right) === Math.round(r(w).right),
          sunk: getComputedStyle(w.querySelector('.m2-drawer ul')).backgroundColor,
          chosen: w.querySelector('.m2-drawer [aria-current="true"]')?.textContent.trim() ?? null,
          read: w.querySelector('.m2-read').children.length,
          under: Math.round(r(w.querySelector('.m2-read')).top) > Math.round(r(w.querySelector('.m2-list')).bottom),
        }
      })
      // (one that is for someone logged in asks for a log in; another opens under the table to its emails)
      const rows = p.locator('.wf[data-open] .m2-list tbody tr')
      await rows.filter({ has: p.locator('.m2-dot img') }).first().locator('.m2-row').click()
      await p.waitForSelector('.account input[type=email]', { timeout: 8000 }).catch(() => {})
      const asks = await p.evaluate(() => !!document.querySelector('.account input[type=email]') && !document.querySelector('.wf[data-open] .m2-mail'))
      await p.keyboard.press('Escape')
      await p.waitForTimeout(500)
      await rows.filter({ hasNot: p.locator('.m2-dot img') }).first().locator('.m2-row').click()
      await p.waitForTimeout(400)
      const message = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); return { picked: getComputedStyle(w.querySelector('.m2-list tr[data-picked] td')).backgroundColor, rows: w.querySelectorAll('.m2-list tbody tr').length, emails: w.querySelectorAll('.m2-read .m2-mail').length, headers: [...(w.querySelector('.m2-mail dl')?.querySelectorAll('dt') ?? [])].map((dt) => dt.textContent).join(''), sent: w.querySelector('.m2-mail dd:nth-of-type(3)')?.textContent ?? null, ledTo: !!w.querySelector('.m2-read .m2-led')?.textContent.trim() } })
      // (a mailbox: the bar is named for it, and the table has what is in it; a search that finds nothing says so)
      await p.locator('.wf[data-open] .m2-drawer button', { hasText: 'Hires' }).click()
      await p.waitForTimeout(300)
      const box = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); return { bar: w.querySelector('.wf__title').textContent.trim(), rows: w.querySelectorAll('.m2-list tbody tr').length, status: w.querySelector('.m2-status').textContent, search: w.querySelector('.m2-search small').textContent, read: w.querySelector('.m2-read').children.length } })
      await p.locator('.wf[data-open] .m2-search input').fill('nothing says this')
      await p.waitForTimeout(250)
      const none = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); return `${w.querySelectorAll('.m2-list tbody tr').length} ${w.querySelector('.m2-status').textContent}` })
      await p.locator('.wf[data-open] .m2-search input').fill('')
      // (Get Mail looks again; Mailboxes puts the drawer away; a thing that cannot be done does nothing)
      await p.locator('.wf[data-open] .m2-tool', { hasText: 'Get Mail' }).click()
      await p.locator('.wf[data-open] .m2-tool', { hasText: 'Delete' }).click({ force: true })
      await p.locator('.wf[data-open] .m2-tool', { hasText: 'Mailboxes' }).click()
      await p.waitForTimeout(250)
      const after = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); return { looked: w.querySelector('.m2-status').textContent, drawer: !!w.querySelector('.m2-drawer'), rows: w.querySelectorAll('.m2-list tbody tr').length, wide: Math.round(w.querySelector('.m2-main').getBoundingClientRect().right) === Math.round(w.getBoundingClientRect().right) } })
      // (and Compose goes where a message to Shrug is written: today's desk)
      await p.locator('.wf[data-open] .m2-tool', { hasText: 'Compose' }).click()
      await p.waitForTimeout(1200)
      const today = await p.evaluate(() => ({ era: document.querySelector('.os').dataset.era ?? null, mail: !!document.querySelector('.wf[data-app="mail"][data-open]'), then: !!document.querySelector('.m2') }))
      looks.mail = { inbox, asks, message, box, none, after, today }
    }
    if (app === 'photobooth') looks.booth = await p.evaluate(() => document.querySelector('.wf[data-open] .notyet__box')?.textContent.replace(/\s+/g, ' ').trim() ?? null)
    if (app === 'youtube') {
      const box = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); return { what: w.querySelector('.notyet__what')?.textContent ?? null, small: w.querySelector('.notyet__small')?.textContent ?? null, button: w.querySelector('.notyet__box button')?.textContent.trim() ?? null, player: !!w.querySelector('iframe, .ytwin, .yt') } })
      await p.locator('.wf[data-open] .notyet__box button').click()
      await p.waitForTimeout(1200)
      looks.youtube = { box, today: await p.evaluate(() => ({ era: document.querySelector('.os').dataset.era ?? null, open: document.querySelector('.wf[data-open]')?.dataset.app ?? null, box: !!document.querySelector('.notyet__box') })) }
    }
    await t.ctx.close()
  }
  const all = Object.entries(frames)
  const off = (test) => all.filter(([, f]) => !test(f)).map(([app, f]) => `${app} ${JSON.stringify(f)}`).join(' ; ')
  // (Terminal's bar names the program and the terminal it is on, as that system's did: the app is still Case Studies.
  //  And Mail's names the mailbox that is open, as that system's did)
  const framed = (f) => f.high === 22 && f.across && f.centred && (f.name === f.label || (f.label === 'Case Studies' && f.name === 'Terminal — ttyp1') || (f.label === 'Mail' && f.name === 'In')) && f.lights === '4,8,14' && f.kitLights === 0 && f.errors === 0
  check('in 2002 each of the twenty-six other windows (Write, of 1 Dec, among them: asked for there it says it is today’s) has a bar across its head, 22 high, with its own name in the middle and the three lights in it, 14 across; the lights the kit left room for are gone; and nothing goes wrong opening any', all.length === 26 && all.every(([, f]) => framed(f)), off(framed))
  check('the bar is on the stripes, or on brushed metal where the application was (QuickTime Player, and the player Spotify is drawn as)', all.every(([app, f]) => f.ground) && looks.quicktime.metal && looks.spotify.first.metal, JSON.stringify({ quicktime: looks.quicktime, spotify: looks.spotify.first.metal }))
  const native = (f) => f.titled === 'native' && f.under === 1 && f.foot === 0 && f.tools === null
  check('twenty are the system’s own windows: what they hold starts under the bar, and they have no browser’s bars', NATIVE.length === 20 && NATIVE.every((app) => native(frames[app])), NATIVE.filter((app) => !native(frames[app])).map((app) => `${app} ${JSON.stringify(frames[app])}`).join(' ; '))
  const paged = (app) => { const f = frames[app]; return f.titled === 'web' && f.tools === 'Back,Forward,Stop,Refresh,Home' && f.url === `@http://${f.host}/${PAGES[app]}` && f.from === 'Internet zone' && f.under === 69 && f.foot === 17 && f.hidden }
  check('six would have been pages, and are in a browser’s window: five things it could be told to do, the line with the address this site answers to for that window, the page, and at the foot where it is from. The bars are a picture: nothing in them can be pressed, and they are kept from assistive technology', Object.keys(PAGES).every(paged), Object.keys(PAGES).filter((app) => !paged(app)).map((app) => `${app} ${JSON.stringify(frames[app])}`).join(' ; '))
  check('a window is dragged by its bar', looks.dragged === '60,40', looks.dragged)
  check('axe finds nothing wrong with any of them as 2002 draws them', scans.length === 0, scans.join(' || '))
  check('Group Chat is drawn after iChat: what is said in black Helvetica in gel balloons, the chosen one of the people on blue, a person’s picture a small square, and no service of another year named over the day', looks.messages.ink === 'rgb(0, 0, 0)' && looks.messages.face === 'Helvetica' && looks.messages.picked === 'rgb(47, 104, 207)' && looks.messages.corner === '2px' && !/iMessage/.test(looks.messages.service) && looks.messages.service.length > 0, JSON.stringify(looks.messages))
  check('and after iChat as it was (Dom’s picture of it, 30 Nov): its bar and its frame are brushed metal; the people are a list sunk in the metal, white and pale blue by turns, each with their picture at the row’s end, and no field to search by; what is said is on white sunk in the metal; and its buttons are small and square', looks.messages.metal === 'true,true' && looks.messages.list && /rgba\(0, 0, 0, 0\)|transparent/.test(looks.messages.second) && looks.messages.end && !looks.messages.search && looks.messages.said === 'rgb(255, 255, 255) true' && looks.messages.keys === '20px 3px,20px 3px,20px 3px', JSON.stringify(looks.messages))
  check('FAQs is a list beside a page: the chosen question on blue, the page in the system’s face', looks.notes.head === '18px' && looks.notes.picked === 'rgb(47, 104, 207)' && /Lucida Grande/.test(looks.notes.title), JSON.stringify(looks.notes))
  check('and it is set out as that system’s Help Viewer was: Back and the way to the questions at the bar’s left, each with its name under it; the field to ask in at the bar’s right (and not over the list) with “Ask a Question” under it; no name in the bar; the page with a band of blue across its head and the viewer’s own picture beside the question; and the questions in a drawer at the window’s right, a line each', looks.notes.keys === 'Back,Questions' && looks.notes.ask === 'Ask a Question' && looks.notes.field && looks.notes.askRight && looks.notes.named === 0 && looks.notes.band === '18px true' && looks.notes.icon && looks.notes.drawer && looks.notes.previews === 0, JSON.stringify(looks.notes))
  check('About Shrug is drawn after About This Mac: no bar of its own, its name large in a serif, what is known of it as plain lines and not on a card', looks.about.bar === 'none' && looks.about.face === 'Apple Garamond' && looks.about.serif && /rgba\(0, 0, 0, 0\)|transparent/.test(looks.about.card), JSON.stringify(looks.about))
  check('Case Studies is the Terminal of the time: black Monaco at ten on white', looks.terminal.ground === 'rgb(255, 255, 255)' && looks.terminal.ink === 'rgb(0, 0, 0)' && looks.terminal.face === 'Monaco' && looks.terminal.size === '10px', JSON.stringify(looks.terminal))
  check('and it begins as that system’s did (Dom’s picture of one, 30 Nov): the day and time of the last login on ttyp1, “Welcome to Darwin!”, and what is typed after the shell’s own prompt, the machine and the place in brackets and then who is asking', /^Last login: [A-Z][a-z]{2} [A-Z][a-z]{2} [ \d]\d \d\d:\d\d:\d\d on ttyp1$/.test(looks.terminal.lines[0] ?? '') && looks.terminal.lines[1] === 'Welcome to Darwin!' && looks.terminal.lines[2] === '[shrug:~/case-studies] guest% ls', JSON.stringify(looks.terminal))
  check('there is no Wallpapers in 2002 (Dom, 30 Nov): asked for by an address there, its window says so as that system said such things, with the way back to today, and has nothing of today’s window or of a pane for choosing a picture', !looks.wallpapers.todays && !looks.wallpapers.pane && looks.wallpapers.says === 'Wallpapers is not available in 2002.' && looks.wallpapers.small === 'To use it, go back to today.' && looks.wallpapers.back === 'Back to Today', JSON.stringify(looks.wallpapers))
  check('nor are ModRetro, Hall of Fame, Notepad or Write (which is Apple’s Pages, of 1 Dec) there, which are today’s alone (Dom, 30 Nov): asked for by an address in 2002, each says so the same way, with no year to wait for, the way back to today, and nothing of today’s window', [['modretro', 'Chromatic'], ['halloffame', 'Hall of Fame'], ['notepad', 'Notepad'], ['write', 'Write']].every(([app, name]) => later[app] && later[app].what === `${name} is not available in 2002.` && later[app].small === 'To use it, go back to today.' && later[app].back === 'Back to Today' && !later[app].todays), JSON.stringify(later))
  const bench = looks.bench
  check('Bench, the folder in the desk’s corner (Dom, 30 Nov), has in it what is no longer out on the desk: QuickTime Player, Updates (which says it is locked, to someone who is not an LP), Weather and Investor Portal, in that order, their names under them, all inside the window, and “4 items” said', bench.says === `${A.IN_BENCH.map(([id, name]) => `${id}=${name}${id === 'updates' ? ', locked' : ''}`).join(' | ')}` && bench.names === A.IN_BENCH.map(([, name]) => name).join(' | ') && bench.foot === '4 items' && bench.inside, JSON.stringify(bench))
  check('each of the four is that system’s own picture, all one size: QuickTime Player, the Documents folder for Updates with that system’s padlock at its lower left, Network Utility for the forecast, and a plain folder', JSON.stringify(bench.own) === JSON.stringify({ quicktime: 'quicktime-player', updates: 'folder-documents', weather: 'network-utility-cut', portal: 'folder' }) && bench.lock?.file === 'emblem-lock.png' && bench.lock.lowerLeft && bench.sizes.length === 1, JSON.stringify({ own: bench.own, lock: bench.lock, sizes: bench.sizes }))
  check('one click on a thing in it opens that thing, in 2002 still: Weather is the forecast page in a browser’s window, in front, and the folder stays open behind it', bench.opened.front === 'weather' && bench.opened.titled === 'web' && bench.opened.era === '2002' && bench.opened.still, JSON.stringify(bench.opened))
  check('Updates is a list on white and pale blue with a gel button 20 high; Preview has its page on grey and gel buttons 22 high', looks.updates.button === '20px,10px' && looks.updates.second === 'rgb(237, 243, 254)' && looks.preview.page === 'rgb(143, 143, 143)' && looks.preview.keys === '22px', JSON.stringify({ wallpapers: looks.wallpapers, updates: looks.updates, preview: looks.preview }))
  check('QuickTime Player is brushed metal with a pale green display', looks.quicktime.metal && looks.quicktime.display, JSON.stringify(looks.quicktime))
  const sp = looks.spotify
  check('Spotify, which is six years off, is Jukebox there, a player of the year: three round buttons, a display with what is playing and a line to drag, Source with the three lists and the playlists, the list’s episodes one to a line, and Spotify’s own player in its pane; none of today’s window', frames.spotify.name === 'Jukebox' && sp.first.player && !sp.first.todays && sp.first.keys === 'Previous episode,Play,Next episode' && sp.first.source.length === 5 && sp.first.source[0] === 'Tech' && sp.first.rows === 11 && !!sp.first.says && sp.first.host && sp.first.line, JSON.stringify(sp.first))
  check('an episode pressed there is the one in the display; another list pressed in Source is the one shown; and a search that finds nothing says so', !!sp.picked.on && sp.picked.says === sp.picked.on && sp.other.current === 'Culture' && sp.other.rows === 10 && sp.none.rows === 0 && /Nothing in the room/.test(sp.none.says ?? ''), JSON.stringify({ picked: sp.picked, other: sp.other, none: sp.none }))
  check('what is left out on the desk is a yellow note in Helvetica (the clock), and ArtStore’s widget is not on it (Dom, 30 Nov); a page in the browser keeps its own face', looks.desk.note === 'rgb(253, 244, 140)' && looks.desk.corner === '0px' && looks.desk.face === 'Helvetica' && looks.desk.print === false && !looks.desk.page, JSON.stringify(looks.desk))

  // ---- the stores as that year had them, the account, the forecast, and what was not there yet
  const art = looks.art
  check('ArtStore is a shop on the web of 2002: a page of its own in Verdana and no frame from today’s store, a tab for each shop with its own joined to the page, a list down its left, its six pieces three across in a ruled grid, their names blue underlined links, nothing in it rounded, and no price on the shelf', art.shelf.page && !art.shelf.frame && art.shelf.face === 'Verdana' && art.shelf.tabs === 'ArtStore*,Books,Workspace,Your Account' && art.shelf.items === 6 && art.shelf.across === 3 && art.shelf.side === 6 && art.shelf.names[0] === 'America Must Win' && art.shelf.hows.every((how) => how === 'In stock') && art.shelf.link === 'underline rgb(0, 0, 204)' && art.shelf.round === 0 && !art.shelf.money, JSON.stringify(art.shelf))
  check('a piece’s own page has its price and how it stands, with nothing for shipping and nothing of how many are left (Dom, 30 Nov), and a button to order it', art.page.name === 'America Must Win' && art.page.price === '$150' && art.page.ships === null && art.page.stands === 'In stock' && art.page.order === 'Order now »' && art.page.crumbs === 'ArtStore > America Must Win', JSON.stringify(art.page))
  // (the framed one is "Museum": Dom, 1 Dec, evening. It was "Framed Wood" for a day. 2002 has the name and none of
  // the slider that today's page has: design there is paused)
  check('it is sold two ways, each a product: a menu on its page, on acrylic to begin with at $150; Museum, the framed one, is the same piece at $340', art.page.made.label === 'Made' && art.page.made.ways === 'Acrylic*,Museum' && art.page.made.price === '$150' && art.page.framed.ways === 'Acrylic,Museum*' && art.page.framed.price === '$340' && art.page.framed.name === 'America Must Win' && art.page.framed.pic === art.page.made.pic, JSON.stringify({ made: art.page.made, framed: art.page.framed }))
  // (Dom, 1 Dec: "Add size to the ArtStore details area (11x17 inches). Write a brief description about the contents of the art")
  check('its page says how large it is, 11 × 17 inches whichever way it is made, and in one line what is in the piece, which is not a stand-in for a line still to be written', art.page.made.size === '11 × 17 inches' && art.page.framed.size === '11 × 17 inches' && art.page.told === 'A red and blue collage built around Scale AI’s Washington Post ad of January 2025: “America must win the AI War.”' && !/write-up|goes here/i.test(art.page.told), JSON.stringify({ size: [art.page.made.size, art.page.framed.size], told: art.page.told }))
  check('pressed, it is an order form on the same page, in 2002 still (Dom, 30 Nov: checkout inside the 2002 shops): the order in a table, which way it is made in its name, and the total, with no shipping; then, numbered, who it is for, where it goes and how it is paid', art.form.era === '2002' && art.form.open === 'store' && art.form.head === 'Order Form ArtStore' && art.form.parts.join(' | ') === '1. Your order | 2. Your details | 3. Ship to | 4. Payment' && art.form.rows.join(' | ') === 'America Must Win, Acrylic 1 $150 | Total $150' && art.form.crumbs === 'ArtStore > America Must Win > Order Form' && !art.form.frame, JSON.stringify(art.form))
  // (under the order is the field for a code or a referral email, as a form of that year asked for a coupon: Dom, 1 Dec)
  check('it is a form of that year: Verdana, square white fields, a grey bevelled button that says what is to be paid, and a card the one way to pay (no wallet of a later year); under the order it asks for a code or a referral email, in a square field with a grey button of its own; the demo says nothing is charged', art.form.face === 'Verdana' && art.form.field === '0px' && art.form.button === 'rgb(212, 208, 200)' && art.form.pay === 'Pay $150' && !art.form.wallet && art.form.fields.join() === 'promo,es-order-name,es-order-email,Ship to' && art.form.promo.says === 'Enter code or referral email' && art.form.promo.go === 'Apply' && art.form.promo.field === '0px' && art.form.promo.button === 'rgb(212, 208, 200)' && /^Demo: no card is asked for/.test(art.form.demo ?? ''), JSON.stringify(art.form))
  check('an email address the store does not keep, entered there, is refused, and the order is as it was; the one it does keep takes its 10% off, as a code does: the order’s table says who referred them and what that took off, and the button what is now to be paid; Remove puts it all back', art.coupon.strange.said === 'That isn’t a referral email we know.' && art.coupon.strange.on === null && art.coupon.strange.rows === 'America Must Win, Acrylic 1 $150 | Total $150' && art.coupon.referred.on === 'Referred by friend@example.com · 10% off' && art.coupon.referred.undo === 'Remove' &&art.coupon.referred.rows === 'America Must Win, Acrylic 1 $150 | Referred by friend@example.com (10% off) −$15 | Total $135' && art.coupon.referred.pay === 'Pay $135' && art.coupon.takenBack.on === null && art.coupon.takenBack.rows === 'America Must Win, Acrylic 1 $150 | Total $150' && art.coupon.takenBack.pay === 'Pay $150', JSON.stringify(art.coupon))
  check('pressed with nothing typed it says what is missing, in the order the form asks: a name, then an email, then where to send it', art.said.join(' | ') === 'Add your name first. | Add your email for the receipt first. | Add where to send it first.', art.said.join(' | '))
  check('filled in and paid, the page says thank you, still in 2002, with the order’s number, what it was and which way made, what was paid and where it goes', art.done.era === '2002' && /^Thank you\. Your order has been placed\./.test(art.done.head) && /^Order number SV-[A-Z0-9]{6}$/.test(art.done.facts[0]) && art.done.facts.slice(1).join(' | ') === 'Item America Must Win, Acrylic | Paid $150 | Ship to Robin Vale 12 Hill Street San Francisco, CA 94110' && /receipt is on its way to robin@example\.test/.test(art.done.says) && art.done.keys === 'Continue shopping »,Your Account »', JSON.stringify(art.done))
  check('Continue shopping is the shelf again: the six pieces, each once, and nothing counted down', art.after.shelf === 6 && !art.after.form && art.after.first === 'In stock', JSON.stringify(art.after))
  // (the thirteen books that are somebody else's, which today's Book Store has after Shrug's own, were all written
  // after 2002, and are not on that year's shelf: Dom's note of 1 Dec, as built)
  // (four of them since 1 Dec, when Dom took one out of the Book Store: "Remove 'What is Shrug' book from Book store".
  // It is gone from this year's shelf as it is from today's: the two are the one catalogue)
  check('Books has its four the same way, the two to be pre-ordered saying so; What is Shrug? is not among them, and nor are the books of other people’s that today’s shelf has after them', looks.books.items === 4 && looks.books.side === 4 && looks.books.names.join(' | ') === 'Chromatic | Build the Future | In Plain Sight | WS Catalog' && !looks.books.names.some((name) => /What is Shrug/i.test(name)) && looks.books.tabs === 'ArtStore,Books*,Workspace,Your Account' && looks.books.hows.filter((how) => /^Pre-order\. Ships in/.test(how)).length === 2 && !looks.books.money, JSON.stringify({ books: [looks.books.items, looks.books.side, looks.books.names, looks.books.hows] }))
  // (a chair has a price for someone who is not logged in since 1 Dec, its MSRP: until then a visitor was told "Log in to see the price")
  check('Workspace has the chair in its twenty-four colours, with no price on the shelf, and a colour’s page has its own line and, for a visitor, what it costs someone who is not logged in: $1,300 for a painted chair, $70 to send it, and a button to order it, with nothing said of logging in', looks.chairs.shelf.items === 24 && looks.chairs.shelf.names[0] === 'Matte Leather' && !looks.chairs.shelf.money && looks.chairs.page.name === 'Scuderia Red' && looks.chairs.page.price === '$1,300' && looks.chairs.page.ships === '$70' && looks.chairs.page.order === 'Order now »' && looks.chairs.page.says === null && /racing red/.test(looks.chairs.page.told) && !looks.chairs.page.pay, JSON.stringify({ chairs: [looks.chairs.shelf.items, looks.chairs.page] }))
  check('ordered by a visitor, it is the order form of that year at that price, with nothing asked first: the chair at $1,300, $70 to send it and $1,370 to pay, who it is for and where it goes; no points, and no member’s price in it', looks.chairs.form.era === '2002' && !looks.chairs.form.account && looks.chairs.form.parts === '1. Your order | 2. Your details | 3. Ship to | 4. Payment' && looks.chairs.form.rows === 'Scuderia Red 1 $1,300 | Shipping $70 | Total $1,370' && looks.chairs.form.pay === 'Pay $1,370' && !looks.chairs.form.points && looks.chairs.form.struck === 0, JSON.stringify(looks.chairs.form))
  check('My VIP is Your Account, a page in the same manner: with nobody logged in it asks for a log in', looks.yours.head === 'Your Account' && /^Log in to see your orders\.$/.test(looks.yours.says.trim()) && looks.yours.button === 'Log In' && looks.yours.tabs === 'ArtStore,Books,Workspace,Your Account*' && !looks.yours.frame, JSON.stringify(looks.yours))
  const wx = looks.weather
  check('Weather is a forecast page: the four places down a table with the time there, what it is now, the sky in a word with a small picture, the high and the low; the services that make the forecasts named at its foot; none of today’s window', wx.places.join() === 'San Francisco,Los Angeles,New York,London' && wx.heads === 'Place,Local time,Now,Sky,High,Low' && wx.now.length === 4 && wx.now.every((t) => /^-?\d+°[FC]$/.test(t)) && wx.skies === 4 && /National Weather Service/.test(wx.foot) && /MET Norway/.test(wx.foot) && !wx.glass, JSON.stringify(wx))
  check('each place’s row is read across on one line: the sky’s word stands level with the time and the temperatures (Dom, 30 Nov)', wx.lines.length === 4 && wx.lines.every((row) => row.length >= 5 && Math.max(...row) - Math.min(...row) <= 1), JSON.stringify(wx.lines))
  check('what was not there yet says so, as that system said such things: YouTube and Photo Booth are not available in 2002 and arrive in 2005, with nothing of either in the window; Back to Today puts today’s desk back with it open', looks.youtube.box.what === 'YouTube is not available in 2002.' && /It arrives in 2005\./.test(looks.youtube.box.small) && looks.youtube.box.button === 'Back to Today' && !looks.youtube.box.player && /^!\s*Photo Booth is not available in 2002\.\s*It arrives in 2005\./.test(looks.booth ?? '') && looks.youtube.today.era === null && looks.youtube.today.open === 'youtube' && !looks.youtube.today.box, JSON.stringify({ youtube: looks.youtube, booth: looks.booth }))

  const ml = looks.mail
  check('Mail is that system’s own Mail, and none of today’s window nor a page in a browser: a toolbar 58 high on the stripes with a picture of that program’s own for each thing it does, on one line, its name under it; what cannot be done here (Delete, Reply, Reply All, Forward, Junk) dimmed; the field to search by at the bar’s other end with what it searches under it', !ml.inbox.todays && ml.inbox.tools === 'Delete-,Reply-,Reply All-,Forward-,Compose,Mailboxes,Get Mail,Junk-' && ml.inbox.pictures && ml.inbox.named && ml.inbox.line === 1 && ml.inbox.bar === '58 true' && ml.inbox.field && ml.inbox.search === 'Search “In”', JSON.stringify(ml.inbox))
  check('under it a line says how many messages there are; its twenty exchanges are in a table (who from, about what, when received, and in that order), a row 17 high, the seven for someone logged in marked with that system’s padlock; and nothing is shown under the table until one is chosen', ml.inbox.status === '20 messages' && ml.inbox.heads === ',From,Subject,Date Received' && ml.inbox.sorted === 'Date Received' && ml.inbox.rows === 20 && ml.inbox.row === 17 && ml.inbox.kept === 7 && ml.inbox.read === 0 && ml.inbox.under, JSON.stringify(ml.inbox))
  check('its mailboxes are in a drawer at the window’s right, a white list sunk in the stripes: In, and one for each kind of thing an exchange led to; In is the one chosen', ml.inbox.boxes === 'In,Investments,Intros,Hires,Drops' && ml.inbox.drawer && ml.inbox.sunk === 'rgb(255, 255, 255)' && ml.inbox.chosen === 'In', JSON.stringify(ml.inbox))
  check('one that is for someone logged in asks for a log in; another is chosen on blue and opens under the table, the table staying: what came of it, then each email under From, Subject, Date and To, the date as that program wrote one', ml.asks && ml.message.picked === 'rgb(47, 104, 207)' && ml.message.rows === 20 && ml.message.emails >= 1 && ml.message.headers === 'From:Subject:Date:To:' && /^[A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2}, \d{4} \d{1,2}:\d\d:\d\d [AP]M$/.test(ml.message.sent ?? '') && ml.message.ledTo, JSON.stringify({ asks: ml.asks, message: ml.message }))
  check('a mailbox chosen in the drawer names the window’s bar and the field’s search, and the table has what is in it (three hires), with nothing open; a search that finds nothing says so', ml.box.bar === 'Hires' && ml.box.rows === 3 && ml.box.status === '3 messages' && ml.box.search === 'Search “Hires”' && ml.box.read === 0 && ml.none === '0 0 messages found in “Hires”', JSON.stringify({ box: ml.box, none: ml.none }))
  check('Get Mail looks again and says when; Mailboxes puts the drawer away and the messages take its room; a dimmed thing does nothing; and Compose goes to today’s Mail, where a message to Shrug is written', /^3 messages — No new mail\. Last checked at \d{1,2}:\d\d [AP]M$/.test(ml.after.looked) && !ml.after.drawer && ml.after.rows === 3 && ml.after.wide && ml.today.era === null && ml.today.mail && !ml.today.then, JSON.stringify({ after: ml.after, today: ml.today }))

  // (and logged in, Your Account has who they are and what they have ordered. It had their points too, until
  // points were taken out of the product: Dom, 1 Dec, "Remove points within the product entirely")
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&open=myvip' })
  p = t.page
  await p.waitForSelector('.wf[data-open] .es-main .es-btn', { timeout: 20000 })
  await p.waitForTimeout(600)
  await p.locator('.wf[data-open] .es-main .es-btn').click()
  await p.waitForSelector('.account input[type=email]', { timeout: 8000 })
  await p.locator('.account input[type=email]').fill('robin@example.test')
  await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  // (the six digits their inbox was sent, before a number is asked: Dom, 1 Dec)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.keyboard.type('4155550177'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.keyboard.type('Robin'); await p.locator('.account__go').click(); await p.waitForTimeout(2000)
  const mine = await p.evaluate(() => { const w = document.querySelector('.wf[data-open][data-app="myvip"]'); return { facts: [...w.querySelectorAll('.es-facts tr')].map((tr) => tr.textContent.replace(/\s+/g, ' ').trim()), orders: w.querySelector('.es h2 + *')?.textContent ?? null, keys: [...w.querySelectorAll('.es-order .es-btn')].map((b) => b.textContent.trim()).join() } })
  check('logged in, it has their name, their address and no row for points, that nothing is ordered yet, and the ways to today’s My VIP and out', mine.facts.join(' | ') === 'NameRobin | Emailrobin@example.test' && /not ordered anything yet/.test(mine.orders ?? '') && mine.keys === 'My VIP today »,Log Out', JSON.stringify(mine))
  await t.ctx.close()

  // ---- today's Spotify is as it was, and the sheet to log in wears the year too
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=spotify' })
  p = t.page
  await p.waitForSelector('.wf[data-open] .sp-now', { timeout: 20000 })
  const todays = await p.evaluate(() => ({ player: !!document.querySelector('.tn'), title: !!document.querySelector('.wf__title'), bars: !!document.querySelector('.wf__browser'), titled: document.querySelector('.wf[data-open]').dataset.titled ?? null }))
  check('today, Spotify is today’s window, and no window has the year’s bar or a browser’s', !todays.player && !todays.title && !todays.bars && todays.titled === null, JSON.stringify(todays))
  await t.ctx.close()
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002' })
  p = t.page
  await p.waitForSelector('.menubar__login', { timeout: 20000 })
  await p.waitForTimeout(900)
  await p.locator('.menubar__login').click()
  await p.waitForSelector('.account__go', { timeout: 8000 })
  await p.waitForTimeout(400)
  const sheet = await p.evaluate(() => { const a = getComputedStyle(document.querySelector('.account')); const go = getComputedStyle(document.querySelector('.account__go')); const field = getComputedStyle(document.querySelector('.account__field input')); return { stripes: /repeating-linear-gradient/.test(a.backgroundImage), glass: a.backdropFilter, corner: a.borderTopLeftRadius, go: go.height, field: field.height, looks: getComputedStyle(document.querySelector('.account__looks')).display, era: !!document.querySelector('.account__era')?.offsetWidth, cards: getComputedStyle(document.querySelector('.notify') ?? document.body).display } })
  check('the sheet to log in is on the stripes, square at its head, with a field 22 high and a button 20 high and no glass; it does not offer light and dark (that year had one appearance) and keeps the way back to today; and no card arrives at the screen’s corner', sheet.stripes && /none/.test(sheet.glass) && sheet.corner === '0px' && sheet.go === '20px' && sheet.field === '22px' && sheet.looks === 'none' && sheet.era && (sheet.cards === 'none' || !sheet.cards), JSON.stringify(sheet))
  // (it is set out as that system set out a pane that asked who you were: Dom's picture of the Internet pane's "Set up your iTools account", 30 Nov)
  const iTools = await p.evaluate(() => { const f = document.querySelector('.account__field'); const name = f.querySelector('span'); const input = f.querySelector('input'); const go = document.querySelector('.account__go'); const a = document.querySelector('.account').getBoundingClientRect(); const n = name.getBoundingClientRect(); const i = input.getBoundingClientRect(); const g = go.getBoundingClientRect(); return { name: name.textContent + getComputedStyle(name, '::after').content.replace(/"/g, ''), left: n.width > 20 && n.right <= i.left && Math.abs(n.top + n.height / 2 - (i.top + i.height / 2)) < 6, waiting: getComputedStyle(input, '::placeholder').color, small: g.width < a.width / 2, right: Math.abs(g.right - i.right) <= 1 && g.top >= i.bottom } })
  check('what it asks for is named at the field’s left with a colon, nothing waits inside the field, and the button that goes on is small, at the right, under it', iTools.name === 'Email address:' && iTools.left && /rgba\(0, 0, 0, 0\)|transparent/.test(iTools.waiting) && iTools.small && iTools.right, JSON.stringify(iTools))
  await t.ctx.close()

  // ---- what a pass over every window and flow found (29 Nov)
  // The Dock: it ends in the Trash, after its line; the Trash opens an empty window and is in no other year
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&open=arcade' })
  p = t.page
  await p.waitForSelector('.wf[data-open][data-app="arcade"] .wf__title', { timeout: 20000 })
  await p.waitForTimeout(1200)
  const dockOf = () => p.evaluate(() => [...document.querySelectorAll('.dock [data-dock-item], .dock .dock__rule')].map((el) => (el.classList.contains('dock__rule') ? '|' : `${el.dataset.dockApp ?? 'link'}=${el.querySelector('.dock__label')?.textContent.trim()}`)).join(' '))
  const dock1 = await dockOf()
  check('the Dock of 2002 ends as that Dock did: a line, and after it the way to its maker’s place on the web and the Trash. A window open from the desk (the game) is before the line under its own name, with the mark of something running', / arcade=Arcade \| link=shrug\.vc trash=Trash$/.test(dock1) && (await p.evaluate(() => document.querySelector('.dock [data-dock-app="arcade"]').dataset.open === 'true')), dock1)
  const clock = await p.evaluate(() => document.querySelector('.menubar__clock')?.textContent ?? '')
  check('the clock at the bar’s end is a day and a time, and no date, as it was', /(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s*\d{1,2}:\d{2}\s?[AP]M$/.test(clock.trim()) && !/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/.test(clock), clock.trim().slice(-24))
  await p.locator('.dock [data-dock-app="trash"]').click()
  await p.waitForSelector('.wf[data-open][data-app="trash"] .wf__title', { timeout: 8000 })
  await p.waitForTimeout(700)
  const trash = await p.evaluate(() => { const w = document.querySelector('.wf[data-open][data-app="trash"]'); const item = document.querySelector('.dock [data-dock-app="trash"]'); return { title: w.querySelector('.wf__title').textContent.trim(), foot: w.querySelector('.portal__foot')?.textContent ?? null, says: w.querySelector('[role="group"]')?.getAttribute('aria-label') ?? null, open: item.dataset.open ?? null, name: item.getAttribute('aria-label') } })
  check('the Trash opens as a folder with nothing in it, and says so; its icon in the Dock has a name and the mark of something open', trash.title === 'Trash' && trash.foot === '0 items' && trash.says === 'Trash: no items' && trash.open === 'true' && /^Trash/.test(trash.name), JSON.stringify(trash))
  // (the Window menu names every window that is open, the desk's among them, by its name that year)
  await p.locator('.menubar__menu', { hasText: 'Window' }).click()
  await p.waitForTimeout(350)
  const windowMenu = await p.evaluate(() => [...document.querySelectorAll('.menu[data-show] .menu__item')].map((i) => i.textContent.trim()))
  await p.keyboard.press('Escape'); await p.waitForTimeout(250)
  check('the Window menu names every window that is open, those from the desk too', windowMenu.includes('Arcade') && windowMenu.includes('Trash'), windowMenu.join('|'))
  // (one appearance: the Shrug menu offers no light and dark that year, and keeps the way back)
  await p.locator('.menubar__menu').first().click()
  await p.waitForTimeout(350)
  const shrugMenu = await p.evaluate(() => [...document.querySelectorAll('.menu[data-show] .menu__item, .menu[data-show] .menu__heading')].map((i) => i.textContent.trim()))
  check('the Shrug menu offers no Light or Dark in 2002 (that year had one appearance), and has the way back to today', !shrugMenu.some((m) => /^(Light|Dark|Appearance)$/.test(m)) && shrugMenu.includes('Back to Today'), shrugMenu.join('|'))
  await p.locator('.menu[data-show] .menu__item', { hasText: 'Back to Today' }).click()
  await p.waitForTimeout(1100)
  const noTrash = await p.evaluate(() => ({ open: [...document.querySelectorAll('.wf[data-open]')].map((w) => w.dataset.app).join(), dock: !!document.querySelector('.dock [data-dock-app="trash"]'), rule: document.querySelectorAll('.dock .dock__rule').length }))
  check('back today, the Trash is not in the Dock and its window is put away', !noTrash.open.split(',').includes('trash') && !noTrash.dock, JSON.stringify(noTrash))
  await p.locator('.menubar__menu').first().click()
  await p.waitForTimeout(350)
  const todayMenu = await p.evaluate(() => [...document.querySelectorAll('.menu[data-show] .menu__item')].map((i) => i.textContent.trim()))
  check('and today’s Shrug menu has Light and Dark as it had', todayMenu.includes('Light') && todayMenu.includes('Dark'), todayMenu.join('|'))
  check('nothing went wrong in that', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=trash' })
  p = t.page
  await p.waitForSelector('.dock [data-dock-item]', { timeout: 20000 })
  await p.waitForTimeout(1500)
  check('asked for by its name today, no Trash opens', await p.evaluate(() => !document.querySelector('.wf[data-open][data-app="trash"]')))
  await t.ctx.close()

  // An icon dragged from that year's desk into the Dock is in the Dock what it was on the desk
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002' })
  p = t.page
  await p.waitForSelector('[data-desk="photobooth"]', { timeout: 20000 })
  await p.waitForTimeout(1500)
  const from = await p.locator('[data-desk="photobooth"]').boundingBox()
  const shelf = await p.locator('.dock__shelf').boundingBox()
  await p.mouse.move(from.x + from.width / 2, from.y + 20)
  await p.mouse.down()
  await p.mouse.move(from.x, from.y + 120, { steps: 5 })
  await p.mouse.move(shelf.x + shelf.width / 2, shelf.y + 30, { steps: 12 })
  await p.mouse.up()
  await p.waitForTimeout(900)
  const dragged = await p.evaluate(() => [...document.querySelectorAll('.dock [data-dock-item]')].map((el) => `${el.dataset.dockApp}=${el.querySelector('.dock__label')?.textContent.trim()}`).join(' '))
  check('the game, dragged from the desk into the Dock, is the game there: its own name and icon, and not what stands in its place today', / arcade=Arcade /.test(` ${dragged} `) && !/photobooth|Photo Booth/.test(dragged) && (await p.evaluate(() => !document.querySelector('[data-desk="photobooth"]'))), dragged)
  await p.locator('.dock [data-dock-app="arcade"]').click({ button: 'right' })
  await p.waitForSelector('.dock-menu', { timeout: 6000 })
  await p.waitForTimeout(300)
  const dockMenu = await p.evaluate(() => ({ name: document.querySelector('.dock-menu').getAttribute('aria-label'), items: [...document.querySelectorAll('.dock-menu__item')].map((i) => i.textContent.trim()) }))
  await p.locator('.dock-menu__item', { hasText: 'Remove from Dock' }).click().catch(() => {})
  await p.waitForTimeout(900)
  const takenOut = await p.evaluate(() => ({ dock: !!document.querySelector('.dock [data-dock-app="arcade"]'), desk: !!document.querySelector('[data-desk="photobooth"]') }))
  check('its menu there is under its own name and can take it out of the Dock again, back to the desk', dockMenu.name === 'Arcade' && dockMenu.items.includes('Remove from Dock') && !takenOut.dock && takenOut.desk, JSON.stringify({ dockMenu, takenOut }))
  await t.ctx.close()

  // The icons of that year are that system's own pictures (os/icons-2002.tsx, public/icons/2002), wherever an icon is
  // (the Bench is open here too: Updates, Investor Portal and QuickTime Player are in it and not out on the desk. Dom, 30 Nov)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&open=preview,weather,arcade,portfolio,bench' })
  p = t.page
  await p.waitForSelector('.wf[data-open][data-app="finder"]', { timeout: 20000 })
  await p.waitForSelector('.wf[data-open][data-app="bench"] .bench__item', { timeout: 20000 })
  await p.waitForSelector('.dock [data-dock-app="weather"]', { timeout: 20000 })
  await p.waitForTimeout(1500)
  const own = await p.evaluate(async () => {
    const of = (svg) => (svg && svg.dataset.own && svg.querySelector('image') && !svg.querySelector('path, rect, circle, ellipse, linearGradient') ? svg.dataset.own : null)
    const dock = Object.fromEntries([...document.querySelectorAll('.dock [data-dock-item]')].map((el) => [el.dataset.dockApp ?? 'link', of(el.querySelector('svg'))]))
    const desk = Object.fromEntries([...document.querySelectorAll('[data-desk]')].map((el) => [el.dataset.desk, of(el.querySelector('.desk__icon svg'))]))
    const bench = Object.fromEntries([...document.querySelectorAll('.wf[data-app="bench"] .bench__item')].map((el) => [el.dataset.bench, of(el.querySelector('.bench__icon svg'))]))
    // (what the desk has, by name and in its order: the line down its right, and then the folder that is by itself in its corner)
    const named = [...document.querySelectorAll('[data-desk]')].map((el) => `${el.querySelector('.desk__name').textContent.replace(/\s+/g, ' ').trim()}${el.closest('.desk-free') && el.closest('.desk__cell').hasAttribute('data-corner') ? ' (in the corner)' : el.closest('.desk') ? '' : ' (?)'}`)
    const corner = (() => { const r = document.querySelector('[data-desk="bench"]').getBoundingClientRect(); const shelf = document.querySelector('.dock__shelf').getBoundingClientRect(); const line = Math.max(...[...document.querySelectorAll('.desk [data-desk]')].map((el) => el.getBoundingClientRect().bottom)); return { right: Math.round(innerWidth - r.right), foot: Math.round(innerHeight - r.bottom), clearOfDock: r.left >= shelf.right, underLine: r.top >= line } })()
    const files = [...new Set([...document.querySelectorAll('svg[data-own] image')].map((i) => i.getAttribute('href')))]
    const got = await Promise.all(files.map(async (f) => { const r = await fetch(f); const b = await r.blob(); return r.ok && /image\/png/.test(b.type) && b.size > 2000 ? null : `${f} ${r.status}` }))
    const names = [...document.querySelectorAll('[data-desk] .desk__name')].map((n) => { const range = document.createRange(); range.selectNodeContents(n); const q = range.getBoundingClientRect(); return Math.round(Math.min(q.left, innerWidth - q.right)) })
    const sizes = [...document.querySelectorAll('[data-desk] .desk__icon svg[data-own]')].map((el) => Math.round(el.getBoundingClientRect().width))
    const each = Object.fromEntries([...document.querySelectorAll('[data-desk]')].map((el) => [el.dataset.desk, Math.round(el.querySelector('.desk__icon svg[data-own]')?.getBoundingClientRect().width ?? 0)]))
    // (the locked folder is in the Bench: its padlock is looked for there)
    const lock = document.querySelector('.bench__item[data-bench="updates"] svg[data-own] image[data-lock]')
    const folder = document.querySelector('.bench__item[data-bench="updates"] svg').getBoundingClientRect()
    const lr = lock?.getBoundingClientRect()
    return { dock, desk, bench, named, corner, files: files.length, missing: got.filter(Boolean), names: Math.min(...names), sizes: [...new Set(sizes)], each, lock: lock ? { file: lock.getAttribute('href').split('/').pop(), lowerLeft: lr.left - folder.left < 4 && folder.bottom - lr.bottom < 4 && lr.width < folder.width * 0.6 } : null, shadow: getComputedStyle(document.querySelector('.dock [data-dock-app="finder"] svg')).filter, drawn: document.querySelectorAll('svg[data-thing]').length, proxy: getComputedStyle(document.querySelector('.wf[data-app="finder"] .ss-window__bar .heading'), '::before').backgroundImage.split('/').pop() }
  })
  const DOCK_OWN = { finder: 'finder-128', messages: 'ichat', notes: 'help-viewer', terminal: 'terminal', mail: 'mail', workspace: 'internet-explorer-cut', store: 'iphoto', books: 'address-book', myvip: 'system-preferences', preview: 'preview', weather: 'network-utility-cut', arcade: 'chess', link: 'web-location', trash: 'trash-empty' }
  const DESK_OWN = { investors: 'setup-assistant', portfolio: 'hard-disk', 'one-pager': 'doc-pdf', photobooth: 'chess', spotify: 'itunes-3-cut', bench: 'folder' }
  const BENCH_OWN = { quicktime: 'quicktime-player', updates: 'folder-documents', weather: 'network-utility-cut', portal: 'folder' }
  const differs = (want, got) => Object.keys({ ...want, ...got }).filter((k) => want[k] !== got[k]).map((k) => `${k}: ${got[k]} (wanted ${want[k]})`)
  check('in 2002 every icon in the Dock is that system’s own picture and nothing drawn here: the Finder’s face for Portfolio, iChat, Help Viewer, Terminal, Mail, Internet Explorer for Workspace, iPhoto for ArtStore, Address Book for Books, System Preferences for My VIP; Preview, Network Utility for the forecast and Chess for the game while they are open; the “@” on its spring; and the Trash', differs(DOCK_OWN, own.dock).length === 0, differs(DOCK_OWN, own.dock).join(' ; ') || JSON.stringify(own.dock))
  check('so is every icon on the desk: the assistant’s tuxedo, the disk for Portfolio, a PDF for the one-pager, Chess, iTunes for the Jukebox, and a plain folder for Bench; and no Wallpapers, YouTube, ModRetro, Hall of Fame, Notepad or Write, which that year’s desk does not have', differs(DESK_OWN, own.desk).length === 0, differs(DESK_OWN, own.desk).join(' ; ') || JSON.stringify(own.desk))
  check('and so is what is in the Bench: QuickTime Player, the Documents folder for Updates with that system’s padlock at its lower left, Network Utility for the forecast, and a plain folder for Investor Portal', differs(BENCH_OWN, own.bench).length === 0 && own.lock?.file === 'emblem-lock.png' && own.lock.lowerLeft, (differs(BENCH_OWN, own.bench).join(' ; ') || JSON.stringify(own.bench)) + ' ' + JSON.stringify(own.lock))
  // (Dom, 30 Nov: Updates, Investor Portal, QuickTime Player and Weather are in the Bench, which is by itself at the desk's bottom right)
  check('that year’s desk has, down its right, Accredited Investors Only, Portfolio, One-pager, Arcade and Jukebox, under the names they had then; and by itself in its bottom right corner, beside the Dock and under the line, the Bench', own.named.join(' | ') === 'Accredited Investors Only | Portfolio | One-pager | Arcade | Jukebox | Bench (in the corner)' && own.corner.right <= 16 && own.corner.foot <= 16 && own.corner.clearOfDock && own.corner.underLine, JSON.stringify({ named: own.named, corner: own.corner }))
  check('each of those pictures is there to be had (a PNG, answered), nothing of the kind is drawn here any more, the Dock adds no shadow to an icon that has its own, and the small folder in Portfolio’s bar is that system’s', own.files >= 20 && own.missing.length === 0 && own.drawn === 0 && own.shadow === 'none' && /^folder\.png/.test(own.proxy), JSON.stringify({ files: own.files, missing: own.missing, drawn: own.drawn, shadow: own.shadow, proxy: own.proxy }))
  // (the Bench is on the desk as the others are, though not in their line: it is held to their size)
  check('and on the desk they are all one size, the Bench in its corner as the five in the line', own.sizes.length === 1, JSON.stringify({ sizes: own.sizes, each: own.each }))
  check('every name under an icon on the desk is whole and clear of the screen’s edge (they are bold that year, and wider)', own.names >= 6, `nearest ${own.names}px`)
  const web = await p.evaluate(() => { const el = document.querySelector('.dock [data-dock-link]'); const file = getComputedStyle(document.querySelector('.era-file__icon')); return { tag: el.tagName, href: el.getAttribute('href'), target: el.target, rel: el.rel, says: el.getAttribute('aria-label'), label: el.querySelector('.dock__label').textContent.trim(), wide: Math.round(el.getBoundingClientRect().width), file: file.backgroundImage.split('/').pop().replace(/["')]/g, ''), prompt: getComputedStyle(document.querySelector('.era-file__prompt')).display, name: (() => { const n = getComputedStyle(document.querySelector('.era-file__name')); return `${n.color} ${n.fontWeight} ${n.textShadow === 'none' ? 'flat' : 'shadowed'}` })() } })
  check('the “@” on its spring is a link to Shrug’s place on the web, in a tab of its own, and says so; and the script’s own file is that system’s picture of a file that is run, its name under it white, bold and shadowed as the desk’s other names are', web.name === 'rgb(255, 255, 255) 700 shadowed' && web.tag === 'A' && web.href === 'https://www.shrug.vc/' && web.target === '_blank' && /noopener/.test(web.rel) && web.says === 'shrug.vc: Shrug’s place on the web, opens in a new tab' && web.label === 'shrug.vc' && web.wide === 56 && web.file === 'doc-exec.png' && web.prompt === 'none', JSON.stringify(web))
  check('nothing went wrong in that', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=portfolio' })
  p = t.page
  await p.waitForSelector('.wf[data-open][data-app="finder"]', { timeout: 20000 })
  await p.waitForTimeout(1200)
  const tiles = await p.evaluate(() => ({ own: document.querySelectorAll('svg[data-own]').length, icons: document.querySelectorAll('.dock svg.app-icon').length, picture: getComputedStyle([...document.querySelectorAll('.os__picture')].pop()).backgroundImage }))
  check('today none of that system’s pictures is on the desk: the Dock’s tiles and the wallpaper are as they were', tiles.own === 0 && tiles.icons >= A.DOCK.length && !/jaguar/.test(tiles.picture), JSON.stringify({ own: tiles.own, icons: tiles.icons }))
  await t.ctx.close()

  // That year's desk wears its own picture and no other (Dom, 30 Nov: "Remove Wallpapers app from 2002 desktop.
  // Lock it to the one we have there right now"): whatever today's desk has been given, and whatever an
  // earlier visit kept for that year
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=wallpapers', goto: false })
  p = t.page
  await p.addInitScript(() => { try { window.localStorage.setItem('shrug:era.picture.v1', 'own'); window.localStorage.setItem('shrug:wallpaper', JSON.stringify({ at: 2, auto: false, picked: null })) } catch {} })
  await p.goto(`${BASE}?still&empty&open=wallpapers`, { waitUntil: 'load' })
  await p.waitForSelector('.wf[data-open][data-app="wallpapers"] .wp-tile', { timeout: 20000 })
  await p.waitForTimeout(900)
  const picture = () => p.evaluate(() => getComputedStyle([...document.querySelectorAll('.os__picture')].pop()).backgroundImage.split('/').pop().replace(/["')]/g, ''))
  const today = { desk: await picture(), icon: await p.locator('[data-desk="wallpapers"]').count() }
  await p.goto(`${BASE}?still&empty&era=2002`, { waitUntil: 'load' })
  await p.waitForSelector('.os[data-era="2002"] .dock', { timeout: 20000 })
  await p.waitForTimeout(1200)
  const locked = { desk: await picture(), icon: await p.locator('[data-desk="wallpapers"]').count(), own: await p.evaluate(() => document.querySelector('.os').hasAttribute('data-era-own')), open: await p.locator('.wf[data-open][data-app="wallpapers"]').count(), view: await p.evaluate(() => [...document.querySelectorAll('.menubar [role="menuitem"], .menubar button')].some((b) => /Next Wallpaper/.test(b.textContent))) }
  check('today the desk has Wallpapers (an app since 8 Dec) and wears what was chosen; in 2002 there is no Wallpapers on the desk, and the desk wears that system’s own picture whatever today’s wears and whatever an earlier visit kept for that year', today.icon === 1 && !/jaguar/.test(today.desk) && locked.icon === 0 && /10-2-jaguar/.test(locked.desk) && !locked.own && !locked.view, JSON.stringify({ today, locked }))
  check('nothing went wrong in that', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // Group Chat: what is written in, and a message being written
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&open=chat' })
  p = t.page
  await p.waitForSelector('.wf[data-open] .conv', { timeout: 20000 })
  await p.waitForTimeout(1200)
  await p.locator('.wf[data-open] .conv-list .conv').nth(1).click()
  await p.waitForTimeout(700)
  const field = await p.evaluate(() => { const i = document.querySelector('.wf[data-open] .composer__input'); return { placeholder: i?.getAttribute('placeholder') ?? null, label: i?.getAttribute('aria-label') ?? null } })
  check('the field a message is written in says “Message” (iMessage is of a later year)', field.placeholder === 'Message' && !/iMessage/.test(`${field.placeholder} ${field.label}`), JSON.stringify(field))
  // (Group Chat has no field to search by in 2002, iChat having had none: the glow is looked for in FAQs' field, above)
  check('a search field with the keyboard has the blue glow round it', /0px 0px 0px 3px/.test(looks.notes.glow ?? ''), (looks.notes.glow ?? '').slice(0, 160))
  await p.locator('.wf[data-open] .im-pencil').click()
  await p.waitForTimeout(800)
  const writing = await p.evaluate(() => { const blue = (el) => getComputedStyle(el).backgroundColor === 'rgb(47, 104, 207)'; const w = document.querySelector('.wf[data-open]'); return { draft: blue(w.querySelector('.conv-write .conv')), others: [...w.querySelectorAll('.conv-list .conv')].filter(blue).length, cards: [...w.querySelectorAll('.im-opt')].map((c) => getComputedStyle(c).borderTopLeftRadius).join() } })
  check('while a message to Shrug is being written it is the one row that is chosen, and what it can be about is offered on square cards', writing.draft && writing.others === 0 && writing.cards.split(',').every((r) => r === '0px') && writing.cards.length > 0, JSON.stringify(writing))
  await t.ctx.close()

  // Accredited Investors Only: its way back is whole, under the bar
  // (it needs no account, in that year as in this: Dom, 1 Dec, evening. Asked for by an address with nobody logged
  // in, it opens. 2002 is paused, and this is the least that keeps its assistant by today's rule)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&open=investors' })
  p = t.page
  await p.waitForSelector('.wf[data-open] .inv-go', { timeout: 20000 })
  await p.waitForTimeout(500)
  const door = await p.evaluate(() => ({ win: document.querySelectorAll('.wf[data-app="investors"][data-open]').length, sheet: document.querySelectorAll('.account').length }))
  check('asked for with nobody logged in, the assistant opens: no Log In is let down for it', door.win === 1 && door.sheet === 0, JSON.stringify(door))
  await p.waitForTimeout(700)
  await p.locator('.wf[data-open] .inv-go').click()
  await p.waitForSelector('.wf[data-open] .inv-keys', { timeout: 8000 })
  await p.waitForTimeout(900)
  // (it is set out after that system's Setup Assistant: Dom's pictures of it, 30 Nov)
  const assistant = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); const r = w.getBoundingClientRect(); const h = w.querySelector('.inv h1'); const hs = getComputedStyle(h); const hr = h.getBoundingClientRect(); const keys = [...w.querySelectorAll('.inv-keys > *')]; const kr = keys.map((k) => k.getBoundingClientRect()); const first = w.querySelector('.inv-choice'); const go = getComputedStyle(keys[keys.length - 1]); return { title: `${hs.fontSize} ${hs.fontWeight} ${hs.textAlign}`, titleMid: Math.round(hr.left + hr.width / 2 - (r.left + r.width / 2)), keys: keys.map((k) => k.textContent.trim()).join(' | '), side: kr.length === 2 && Math.abs(kr[0].top - kr[1].top) < 1 && kr[1].left > kr[0].right, keysMid: kr.length === 2 ? Math.round((kr[0].left + kr[1].right) / 2 - (r.left + r.width / 2)) : null, foot: kr.length ? Math.round(r.bottom - kr[0].bottom) : null, key: `${go.height} ${go.borderTopLeftRadius}`, back: !!w.querySelector('.inv-back'), steps: !!w.querySelector('.inv-steps[role="img"]') && w.querySelector('.inv-top').getBoundingClientRect().width <= 1, choice: first ? `${getComputedStyle(first).borderTopLeftRadius} ${getComputedStyle(first).backgroundColor}` : null } })
  check('the assistant is set out as that system’s Setup Assistant was: a large light title in the middle near the window’s head, and at the foot, side by side in the middle, Go Back and Continue, two small gel buttons; nothing at its head (how far along is still said to whoever is read it)', assistant.title === '30px 400 center' && Math.abs(assistant.titleMid) <= 1 && assistant.keys === 'Go Back | Continue' && assistant.side && Math.abs(assistant.keysMid) <= 1 && assistant.foot >= 20 && assistant.foot <= 44 && assistant.key === '20px 10px' && !assistant.back && assistant.steps, JSON.stringify(assistant))
  check('its answers are that year’s boxes to tick and not pills', /^0px rgba\(0, 0, 0, 0\)$/.test(assistant.choice ?? ''), assistant.choice ?? '')
  // (its first question is whether they have invested with Shrug before: No leads to the questions that end in its form)
  await p.locator('.wf[data-open] .inv-choice', { hasText: 'No' }).click()
  await p.locator('.wf[data-open] .inv-keys .inv-go:not(.inv-go--back)').click(); await p.waitForTimeout(700)
  await p.locator('.wf[data-open] .inv-keys .inv-go--back').click(); await p.waitForTimeout(700)
  const wentBack = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); return { head: w.querySelector('.inv h1').textContent, kept: [...w.querySelectorAll('.inv-choice[aria-checked="true"]')].length } })
  check('Go Back is the question before, still answered', wentBack.head === 'Have you invested with Shrug previously?' && wentBack.kept === 1, JSON.stringify(wentBack))
  for (let i = 0; i < 5; i++) { if (i) await p.locator('.wf[data-open] .inv-choice').first().click(); await p.locator('.wf[data-open] .inv-keys .inv-go:not(.inv-go--back)').click(); await p.waitForTimeout(700) }
  const form = await p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); const fields = [...w.querySelectorAll('.inv-field')]; return { head: w.querySelector('.inv h1').textContent, names: fields.map((f) => f.querySelector('span').textContent.replace(/\s+/g, ' ').trim()).join(' | '), left: fields.every((f) => { const s = f.querySelector('span').getBoundingClientRect(); const i = f.querySelector('input, textarea').getBoundingClientRect(); return s.right <= i.left && getComputedStyle(f.querySelector('span')).textAlign === 'right' }), waiting: fields.map((f) => f.querySelector('input, textarea').getAttribute('placeholder')).filter(Boolean).length } })
  check('its form has each field named at its left with a colon, what may be left empty saying so under its name, and no words waiting inside a field', form.head === 'Anything we should know?' && form.names === 'Note:(optional)' && form.left && form.waiting === 0, JSON.stringify(form))
  // (the last question is where to write back, there as today: a real email address, and a name. Dom, 1 Dec)
  await p.locator('.wf[data-open] .inv-keys .inv-go:not(.inv-go--back)').click(); await p.waitForTimeout(700)
  const reach = () => p.evaluate(() => { const w = document.querySelector('.wf[data-open]'); const fields = [...w.querySelectorAll('.inv-field')]; const input = w.querySelector('input[type=email]'); const says = w.querySelector('.inv-wrong'); const go = w.querySelector('.inv-keys .inv-go:not(.inv-go--back)'); return { head: w.querySelector('.inv h1').textContent, names: fields.map((f) => f.querySelector('span').textContent.replace(/\s+/g, ' ').trim()).join(' | '), keys: [...w.querySelectorAll('.inv-keys > *')].map((k) => k.textContent.trim()).join(' | '), waits: go.getAttribute('aria-disabled') === 'true', says: says.textContent, under: says.textContent === '' || (says.getBoundingClientRect().top >= input.getBoundingClientRect().bottom - 1 && says.getBoundingClientRect().left >= input.getBoundingClientRect().left - 1), inWindow: says.getBoundingClientRect().right <= w.getBoundingClientRect().right } })
  const empty = await reach()
  await p.locator('.wf[data-open] input[type=email]').fill('pat@example.com')
  await p.locator('.wf[data-open] input[type=text]').focus()
  await p.waitForTimeout(300)
  const refused = await reach()
  await p.locator('.wf[data-open] input[type=email]').fill('pat@shrug.vip')
  await p.waitForTimeout(300)
  const taken = await reach()
  check('its last question is the same as today’s, in that year’s form: an email address and a name that may be left empty, with Go Back and Submit; Submit waits for a real address, an example one is refused in words under its field, and a real one is taken', empty.head === 'Where can we reach you?' && empty.names === 'Email: | Name:(optional)' && empty.keys === 'Go Back | Submit' && empty.waits && empty.says === '' && refused.says === 'That’s an example address. Enter one we can reach you at.' && refused.under && refused.inWindow && refused.waits && taken.says === '' && !taken.waits, JSON.stringify({ empty, refused, taken }))
  await t.ctx.close()

  // The screen saver: black, no sky and no clock, what somebody said in the year's face, somewhere new each time
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002' })
  p = t.page
  await p.waitForSelector('.menubar__menu', { timeout: 20000 })
  await p.waitForTimeout(900)
  await p.locator('.menubar__menu').first().click()
  await p.waitForTimeout(350)
  await p.locator('.menu[data-show] .menu__item', { hasText: 'Start Screen Saver' }).click()
  await p.waitForSelector('.saver[data-on]', { timeout: 8000 })
  await p.waitForTimeout(1600)
  const saver = await p.evaluate(() => { const s = document.querySelector('.saver[data-on]'); const cs = (sel) => getComputedStyle(s.querySelector(sel)); const said = s.querySelector('.saver__said, .saver__name').getBoundingClientRect(); const hint = s.querySelector('.saver__hint').getBoundingClientRect(); return { ground: getComputedStyle(s).backgroundColor, sky: cs('.saver__sky').display, clock: cs('.saver__clock').display, face: cs('.saver__name').fontFamily.split(',')[0].replace(/"/g, ''), mark: getComputedStyle(s.querySelector('.saver__foot'), '::before').content, inside: said.left >= 0 && said.right <= innerWidth && said.top >= 0 && said.bottom <= innerHeight, hint: `${Math.round(hint.width)}x${Math.round(hint.height)}`, told: s.getAttribute('aria-describedby') === 'saver-hint' } })
  check('in 2002 the screen saver is black with no sky and no clock: Shrug’s mark, what somebody said and who they are, in the year’s face, on the screen; how to wake it is kept for whoever cannot see it', saver.ground === 'rgb(0, 0, 0)' && saver.sky === 'none' && saver.clock === 'none' && saver.face === 'Lucida Grande' && /ツ/.test(saver.mark) && saver.inside && saver.hint === '1x1' && saver.told, JSON.stringify(saver))
  await p.keyboard.press('a')
  await p.waitForTimeout(900)
  check('a key wakes it', await p.evaluate(() => !document.querySelector('.saver[data-on]')))
  check('nothing went wrong in that', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForSelector('.menubar__menu', { timeout: 20000 })
  await p.waitForTimeout(900)
  await p.locator('.menubar__menu').first().click()
  await p.waitForTimeout(350)
  await p.locator('.menu[data-show] .menu__item', { hasText: 'Start Screen Saver' }).click()
  await p.waitForSelector('.saver[data-on]', { timeout: 8000 })
  await p.waitForTimeout(900)
  // (today’s has the reel of Wallpapers’ pictures where the sky was, since 8 Dec: os/Reel.tsx; 2002 keeps the sky)
  const saverNow = await p.evaluate(() => { const s = document.querySelector('.saver[data-on]'); return { sky: getComputedStyle(s.querySelector('.reel, .saver__sky')).display, reel: s.querySelectorAll('.reel').length, clock: getComputedStyle(s.querySelector('.saver__clock')).display, mark: getComputedStyle(s.querySelector('.saver__foot'), '::before').content, moved: getComputedStyle(s.querySelector('.saver__foot')).transform } })
  check('today’s screen saver is today’s still: its reel of pictures, its clock, and nothing moved', saverNow.reel === 1 && saverNow.sky !== 'none' && saverNow.clock !== 'none' && saverNow.mark === 'none' && saverNow.moved === 'none', JSON.stringify(saverNow))
  await t.ctx.close()

  // ---- measured against Dom's pictures of that system's own (29 Nov): the Dock's pane, the Finder's window,
  // a window that is not the one in front, and the window that says what this is
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&open=portfolio,faqs,trash' })
  p = t.page
  await p.waitForSelector('.wf[data-open][data-app="trash"] .wf__title', { timeout: 20000 })
  await p.waitForTimeout(1500)
  const pane = await p.evaluate(() => { const shelf = document.querySelector('.dock__shelf'); const s = getComputedStyle(shelf); const item = document.querySelector('.dock [data-dock-app="finder"]').getBoundingClientRect(); const rule = document.querySelector('.dock .dock__rule').getBoundingClientRect(); const b = shelf.getBoundingClientRect(); return { picture: s.backgroundImage, colour: s.backgroundColor, blur: s.backdropFilter ?? s.webkitBackdropFilter ?? 'none', high: Math.round(b.height), item: Math.round(item.width), icon: Math.round(item.height), rule: Math.round(rule.height), ruleFoot: Math.round(innerHeight - rule.bottom), foot: Math.round(b.bottom - item.bottom) } })
  check('the Dock’s pane is flat white at two fifths with nothing drawn on it and nothing blurred behind it (that Dock had lost its stripes), 66 high for icons of 50 standing 56 apart and 8 from the foot; and the line before the Trash parts the pane from head to foot', pane.picture === 'none' && pane.colour === 'rgba(255, 255, 255, 0.4)' && pane.blur === 'none' && pane.high === 66 && pane.icon === 50 && pane.item === 56 && pane.foot === 8 && pane.rule >= 65 && pane.ruleFoot === 0, JSON.stringify(pane))
  const windows = await p.evaluate(() => {
    const win = (app) => document.querySelector(`.wf[data-app="${app}"]`)
    const cs = (el, pseudo) => getComputedStyle(el, pseudo)
    const f = win('finder')
    const lead = f.querySelector('.ss-window__bar .lead')
    const parts = [...f.querySelectorAll('.tool__cap--set .tool__part')].filter((el) => el.offsetWidth > 0)
    const foot = f.querySelector('.pf__foot').getBoundingClientRect()
    const count = f.querySelector('.pf__count').getBoundingClientRect()
    const fr = f.getBoundingClientRect()
    const n = win('notes')
    const tr = win('trash')
    return {
      // the Finder's window (it is behind the others here: what does not change with that is measured)
      lozenge: `${cs(lead, '::after').width} ${cs(lead, '::after').height}`,
      glass: cs(f.querySelector('.search__glass')).display,
      path: cs(f.querySelector('.pf__path')).display,
      countOver: Math.round(f.querySelector('.pf__chips').getBoundingClientRect().top - foot.bottom),
      countUnder: Math.round(foot.top - f.querySelector('.ss-window__bar .tools').getBoundingClientRect().bottom),
      countMid: Math.abs(Math.round(count.left + count.width / 2 - (fr.left + fr.width / 2))),
      grip: cs(f.querySelector('.pf__main'), '::after').width,
      parts: parts.length,
      // what is not in front
      behindLead: /rgba\(255, 255, 255, 0\.66\)/.test(cs(lead).backgroundImage),
      behindName: cs(f.querySelector('.ss-window__bar .heading')).color,
      behindTools: [...f.querySelectorAll('.ss-window__bar .tools > *')].map((el) => cs(el).opacity).join(),
      behindOn: parts.map((el) => (/127, 176, 240/.test(cs(el).backgroundImage) ? 'blue' : cs(el).backgroundImage === 'none' ? 'clear' : 'grey')).join(),
      behindTitle: /rgba\(255, 255, 255, 0\.66\)/.test(cs(n.querySelector('.wf__title')).backgroundImage),
      frontTitle: /0\.66\)/.test(cs(tr.querySelector('.wf__title')).backgroundImage),
      // a folder's window, and one that is no folder
      folderLozenge: cs(tr.querySelector('.wf__title'), '::after').width,
      plainLozenge: cs(n.querySelector('.wf__title'), '::after').content,
      folderCount: Math.round(tr.querySelector('.portal__empty').getBoundingClientRect().top - tr.querySelector('.portal__foot').getBoundingClientRect().bottom),
      row: cs(tr.querySelector('.wf__title')).boxShadow !== 'none',
    }
  })
  check('the Finder’s window has, at the far end of its bar, the small clear button a window with a toolbar had; its field to search is plain, with what it is for under it; and the line that counts what is in it is under the toolbar and over the verticals, the count in its middle, with no path beside it, and the three strokes at the window’s own corner', windows.lozenge === '20px 10px' && windows.glass === 'none' && windows.path === 'none' && windows.countUnder >= 0 && windows.countUnder <= 2 && windows.countOver === 0 && windows.countMid <= 2 && windows.grip === '12px' && windows.parts === 2, JSON.stringify(windows))
  check('a window that is not the one in front has a bar that can be seen through, its name grey, what is in its toolbar faded and nothing in it blue; the one in front has a bar that cannot', windows.behindLead && windows.behindTitle && !windows.frontTitle && windows.behindName === 'rgb(122, 122, 122)' && windows.behindTools.split(',').every((o) => o === '0.55') && !/blue/.test(windows.behindOn), JSON.stringify(windows))
  check('a folder’s window (the Trash) has that button too and counts what is in it at its head; a window that is no folder (FAQs) has no such button; and the row under a bar is the bar’s, so nothing behind shows in it', windows.folderLozenge === '20px' && windows.plainLozenge === 'none' && windows.folderCount === 0 && windows.row, JSON.stringify(windows))
  // (brought to the front, the way it is looked at is the one blue part of two)
  await p.locator('.dock [data-dock-app="finder"]').click()
  await p.waitForSelector('.wf[data-app="finder"][data-active]', { timeout: 8000 })
  await p.mouse.move(600, 120)
  await p.waitForTimeout(600)
  const front = await p.evaluate(() => { const f = document.querySelector('.wf[data-app="finder"]'); const cs = (el) => getComputedStyle(el); return { on: [...f.querySelectorAll('.tool__cap--set .tool__part')].filter((el) => el.offsetWidth > 0).map((el) => (el.getAttribute('aria-pressed') === 'true' ? 'on:' : 'off:') + (/127, 176, 240/.test(cs(el).backgroundImage) ? 'blue' : cs(el).backgroundImage === 'none' ? 'clear' : 'other')).join(), lead: /0\.66\)/.test(cs(f.querySelector('.ss-window__bar .lead')).backgroundImage), tools: cs(f.querySelector('.ss-window__bar .tools > *')).opacity } })
  check('in front, of the two ways it can be looked at the one it is in is blue and the other clear, and its bar is whole again', front.on === 'on:blue,off:clear' && !front.lead && front.tools === '1', JSON.stringify(front))
  check('nothing went wrong in that', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()
  for (const year of ['2002', 'now']) {
    t = await A.open(browser, { device: 'desktop', base: BASE, query: `still&empty&era=${year}&open=about` })
    p = t.page
    await p.waitForSelector('.wf[data-open][data-app="about"] .about__icon', { timeout: 20000 })
    await p.waitForTimeout(900)
    const about = await p.evaluate(() => { const icon = document.querySelector('.wf[data-app="about"] .about__icon'); const mark = getComputedStyle(icon, '::before'); const r = icon.getBoundingClientRect(); const w = icon.closest('.wf').getBoundingClientRect(); return { mark: mark.content, tile: getComputedStyle(icon.querySelector('svg')).display, clip: mark.backgroundClip ?? mark.webkitBackgroundClip, inside: r.left >= w.left && r.right <= w.right } })
    if (year === '2002') check('in 2002 the window that says what this is has Shrug’s mark at its head in blue gel, where that system’s had its X, and not today’s black tile', /ツ/.test(about.mark) && about.tile === 'none' && about.clip === 'text' && about.inside, JSON.stringify(about))
    else check('today it has the tile it had', about.mark === 'none' && about.tile !== 'none', JSON.stringify(about))
    await t.ctx.close()
  }

  // ---- a window put away stands in that Dock by itself, before the Trash (Dom's picture of that desk, 29 Nov)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&open=faqs' })
  p = t.page
  await p.waitForSelector('.wf[data-open][data-app="notes"] .wf__title', { timeout: 20000 })
  await p.waitForTimeout(1500)
  await p.locator('.wf[data-app="notes"] .wf__title').click({ position: { x: 200, y: 10 } })
  const dockNow = () => p.evaluate(() => [...document.querySelectorAll('.dock [data-dock-item], .dock .dock__rule')].map((el) => (el.classList.contains('dock__rule') ? '|' : el.dataset.dockMin ? `away:${el.dataset.dockMin}` : (el.dataset.dockApp ?? 'link'))).join(' '))
  await p.locator('.wf[data-app="notes"] .wf__light[data-kind="min"]').click()
  await p.waitForSelector('[data-dock-min="notes"]', { timeout: 8000 })
  await p.waitForTimeout(1200)
  const put = await p.evaluate(() => { const el = document.querySelector('[data-dock-min="notes"]'); const win = el.querySelector('.dock__thumb-window').getBoundingClientRect(); const app = el.querySelector('.dock__thumb-app svg'); const a = app.getBoundingClientRect(); const r = el.getBoundingClientRect(); return { says: el.getAttribute('aria-label'), label: el.querySelector('.dock__label').textContent.trim(), window: win.width > 30 && win.height > 28, badge: app.hasAttribute('data-own') && a.width >= 22 && a.width <= 30 && a.right <= r.right + 3 && a.bottom <= r.bottom + 2, mark: document.querySelector('.dock [data-dock-app="notes"]').dataset.open ?? null, hidden: !document.querySelector('.wf[data-app="notes"][data-open]:not([data-min])') || getComputedStyle(document.querySelector('.wf[data-app="notes"]')).visibility === 'hidden' || getComputedStyle(document.querySelector('.wf[data-app="notes"]')).opacity === '0', keys: document.activeElement?.dataset.dockMin ?? null } })
  const dockPut = await dockNow()
  check('a window put away in 2002 stands in the Dock by itself, after the line and the “@” and before the Trash: a small window with its application’s icon at its corner, under the window’s name, and it says what it is. Its application keeps the mark of something open, and with no other window open the keyboard goes to where the window went', /\| link away:notes trash$/.test(dockPut) && put.says === 'FAQs, a window put away. Bring it back' && put.label === 'FAQs' && put.window && put.badge && put.mark === 'true' && put.keys === 'notes', JSON.stringify({ dockPut, put }))
  await p.locator('[data-dock-min="notes"]').click()
  await p.waitForTimeout(1300)
  const brought = await p.evaluate(() => ({ away: document.querySelectorAll('[data-dock-min]').length, front: document.querySelector('.wf[data-active]')?.dataset.app ?? null }))
  check('pressed, the window comes back in front and its place in the Dock is gone', brought.away === 0 && brought.front === 'notes' && /\| link trash$/.test(await dockNow()), JSON.stringify(brought))
  await p.locator('.wf[data-app="notes"] .wf__light[data-kind="min"]').click()
  await p.waitForSelector('[data-dock-min="notes"]', { timeout: 8000 })
  await p.locator('.dock [data-dock-app="notes"]').click()
  await p.waitForTimeout(1300)
  check('its application’s own icon brings it back too', await p.evaluate(() => document.querySelectorAll('[data-dock-min]').length === 0 && document.querySelector('.wf[data-active]')?.dataset.app === 'notes'))
  const menu2002 = await (async () => { await p.locator('.menubar__menu').nth(1).click(); await p.waitForTimeout(350); const m = await p.evaluate(() => { const s = getComputedStyle(document.querySelector('.menu[data-show]')); return { corner: s.borderRadius, blur: s.backdropFilter ?? 'none', row: Math.round(document.querySelector('.menu[data-show] .menu__item').getBoundingClientRect().height) } }); await p.keyboard.press('Escape'); return m })()
  check('a menu of that year is square at its foot as at its head, rows of 19, the desk behind it not softened', menu2002.corner === '0px' && menu2002.blur === 'none' && menu2002.row === 19, JSON.stringify(menu2002))
  check('nothing went wrong in that', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=faqs' })
  p = t.page
  await p.waitForSelector('.wf[data-open][data-app="notes"]', { timeout: 20000 })
  await p.waitForTimeout(1200)
  await p.locator('.wf[data-app="notes"] .wf__light[data-kind="min"]').click()
  await p.waitForTimeout(1200)
  const awayToday = await p.evaluate(() => ({ away: document.querySelectorAll('[data-dock-min]').length, items: document.querySelectorAll('.dock [data-dock-item]').length }))
  await p.locator('.dock [data-dock-app="notes"]').click()
  await p.waitForTimeout(1200)
  check('today a window put away goes into its own icon as it did, and comes back from it', awayToday.away === 0 && awayToday.items === A.DOCK.length && (await p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app === 'notes')), JSON.stringify(awayToday))
  await t.ctx.close()

  // ---- Someone logged in orders in 2002 (Dom, 30 Nov): a book three times over, which is then
  // in Your Account; a chair at its member's price to the address on file; and My VIP itself is still today's
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&open=books' })
  p = t.page
  await p.waitForSelector('.wf[data-open] .es-item', { timeout: 20000 })
  await p.waitForTimeout(600)
  await p.locator('.menubar__login').click()
  await p.waitForSelector('.account input[type=email]', { timeout: 8000 })
  await p.locator('.account input[type=email]').fill('lp@example.test')
  await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  // (the six digits their inbox was sent log nobody in: a number and its six digits do, and then the name Shrug
  // has for them is theirs to keep. Dom, 1 Dec. The desk's word that Updates is unlocked is let go by itself)
  await p.keyboard.type('246810'); await p.waitForTimeout(1800)
  await p.keyboard.type('4155550178'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1800)
  await p.locator('.account__go').click(); await p.waitForTimeout(800)
  await p.waitForSelector('.desk-note', { state: 'detached', timeout: 9000 }).catch(() => {})
  // (their menu is a menu let down from the bar, as that system's were)
  await p.locator('.menubar button').filter({ hasText: /Jordan/ }).first().click(); await p.waitForTimeout(500)
  const theirs = await p.evaluate(() => { const a = document.querySelector('.account'); const s = getComputedStyle(a); const bar = document.querySelector('.menubar').getBoundingClientRect(); const rows = [...a.querySelectorAll('.account__row')]; const open = rows.find((r) => /Open My VIP/.test(r.textContent)); const still = a.querySelector('.account__row--still'); const r = open.getBoundingClientRect(); const box = a.getBoundingClientRect(); return { corner: s.borderBottomLeftRadius, stripes: /repeating-linear-gradient/.test(s.backgroundImage), hangs: Math.round(box.top - bar.bottom), row: getComputedStyle(open).height, size: getComputedStyle(open).fontSize, across: Math.round(r.width) === Math.round(box.width), grey: still ? getComputedStyle(still).color : null, rule: getComputedStyle(a.querySelector('hr')).backgroundColor, rows: rows.map((x) => x.firstChild?.textContent?.trim()).join(' | ') } })
  await p.locator('.account__row', { hasText: 'Open My VIP' }).hover(); await p.waitForTimeout(150)
  const under = await p.evaluate(() => { const r = [...document.querySelectorAll('.account__row')].find((x) => /Open My VIP/.test(x.textContent)); const s = getComputedStyle(r); return `${/linear-gradient\(.*rgb\(63, 113, 216\)/.test(s.backgroundImage) ? 'blue' : s.backgroundColor} ${s.color} ${s.borderTopLeftRadius}` })
  // (its first row was their points, in grey, which could not be pressed: it went with points, and every row left is one to press)
  check('someone logged in has a menu let down from the bar as that system’s were: on the menu’s stripes, square, hung from the bar, its rows 19 high at 14 and as wide as the menu, the one under the pointer blue from edge to edge with white words, its groups parted by a gap and no line; it has no row for points', theirs.corner === '0px' && theirs.stripes && theirs.hangs === 0 && theirs.row === '19px' && theirs.size === '14px' && theirs.across && theirs.grey === null && /rgba\(0, 0, 0, 0\)|transparent/.test(theirs.rule) && under === 'blue rgb(255, 255, 255) 0px' && /^Open My VIP \| Open Updates \| (Add a Phone Number… \| )?Edit Name and Picture… \| My Profile \| Back to Today \| Log Out$/.test(theirs.rows), JSON.stringify({ theirs, under }))
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  const FRONT = '.wf[data-open][data-active]'
  const cart = () => p.evaluate((FRONT) => { const f = document.querySelector(`${FRONT} .es-form`); return { parts: [...f.querySelectorAll('h2')].map((h) => h.textContent.trim()).join(' | '), rows: [...f.querySelectorAll('.es-cart tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent.replace(/\s+/g, ' ').trim()).join(' ')).join(' | '), points: f.querySelector('.es-input--points')?.value ?? null, pay: f.querySelector('.es-pay .ui-btn')?.textContent.trim() ?? null, go: f.querySelector(':scope > .es-order .es-btn')?.textContent.trim() ?? null, to: f.querySelector('.es-lines')?.textContent.replace(/\s+/g, ' ').trim() ?? null, area: !!f.querySelector('textarea') } }, FRONT)
  await p.locator(`${FRONT} .es-item`).first().click(); await p.waitForTimeout(400)
  const counts = await p.evaluate((FRONT) => [...document.querySelectorAll(`${FRONT} #es-count option`)].length, FRONT)
  await p.locator('#es-count').selectOption('3')
  await p.locator(`${FRONT} .es-order .es-btn`).click(); await p.waitForTimeout(700)
  const three = await cart()
  // (as many as the store's rules let one order have: nineteen since 2 Dec, the twentieth being a business's order. store/shared/rules.ts, MOST_AT_ONCE)
  check('a book’s page has a quantity, one to nineteen; three of it ordered is an order form for three, at three times its price with the postage once, and all of it to pay', counts === 19 && three.parts === '1. Your order | 2. Ship to | 3. Payment' && three.rows === 'Chromatic 3 $120 | Shipping $5 | Total $125' && three.pay === 'Pay $125' && three.area, JSON.stringify({ counts, three }))
  // (the form had a row for their points, with a field to say how many to use, until 1 Dec)
  check('the form has no row for points and nowhere to type a number of them, whatever their account has: nothing on it says the word', three.points === null && (await p.locator('.es-input--points').count()) === 0 && !/points?\b/i.test(three.rows) && !/points?\b|\bpts\b/i.test(await p.locator(`${FRONT} .es-form`).innerText()), three.rows)
  await p.locator(`${FRONT} textarea.es-input`).fill('Jordan Avery\n1 Market Street\nSan Francisco, CA 94105')
  await p.locator(`${FRONT} .es-pay .ui-btn`).click()
  await p.waitForSelector(`${FRONT} .es-form[data-at="done"]`, { timeout: 10000 })
  const bought = await p.evaluate((FRONT) => [...document.querySelectorAll(`${FRONT} .es-form .es-facts tr`)].map((tr) => [...tr.children].map((c) => c.textContent.replace(/\s+/g, ' ').trim()).join(' ')).slice(1).join(' | '), FRONT)
  await p.locator(`${FRONT} .es-form .es-btn`, { hasText: 'Your Account' }).click(); await p.waitForTimeout(1000)
  const account = await p.evaluate((FRONT) => { const w = document.querySelector(FRONT); return { app: w.dataset.app, era: document.querySelector('.os').dataset.era ?? null, points: w.querySelector('.es-facts .es-price')?.textContent ?? null, order: [...(w.querySelector('.es-table tbody tr')?.children ?? [])].map((c) => c.textContent.replace(/\s+/g, ' ').trim()).join(' ') } }, FRONT)
  check('paid, it is theirs: three of the book for $125, to the address typed; Your Account, in 2002 still, has the order, and no row for points', bought === 'Item Chromatic, Quantity: 3 | Paid $125 | Ship to Jordan Avery 1 Market Street San Francisco, CA 94105' && account.app === 'myvip' && account.era === '2002' && account.points === null && /^SV-[A-Z0-9]{6} Chromatic, Quantity: 3 /.test(account.order), JSON.stringify({ bought, account }))
  await p.locator(`${FRONT} .es-tab`, { hasText: 'Workspace' }).click(); await p.waitForTimeout(1300)
  await p.locator(`${FRONT} .es-item`).first().click(); await p.waitForTimeout(400)
  const chairPage = await p.evaluate((FRONT) => { const w = document.querySelector(FRONT); return { name: w.querySelector('.es-page h1')?.textContent, price: w.querySelector('.es-price')?.textContent, order: w.querySelector('.es-order .es-btn')?.textContent.trim() } }, FRONT)
  await p.locator(`${FRONT} .es-order .es-btn`).click(); await p.waitForTimeout(700)
  const chair = await cart()
  await p.locator(`${FRONT} .es-form .es-link`, { hasText: 'Change this address' }).click(); await p.waitForTimeout(300)
  const changing = await p.evaluate((FRONT) => { const f = document.querySelector(`${FRONT} .es-form`); return { area: f.querySelector('textarea')?.value.replace(/\n/g, ' / ') ?? null, keys: [...f.querySelectorAll('textarea ~ .es-btn')].map((b) => b.textContent.trim()).join() } }, FRONT)
  // (Dom, 1 Dec: Matte Leather is "$1,200 logged out, $1,000 logged in and has a minimum cap of $500 using points".
  // The cap was what points could not take it under; with points gone nothing is taken off it)
  const listed = await p.evaluate((FRONT) => [...document.querySelectorAll(`${FRONT} .es-form .es-cart tbody tr s`)].filter((el) => /line-through/.test(getComputedStyle(el).textDecorationLine)).map((el) => el.textContent).join(), FRONT)
  check('a chair, for someone logged in, has the member’s price and is ordered the same way: the price it is to someone who is not logged in under it as its list price, struck through; no row of points; the address on file to send it to (theirs to change there), and the member’s price and the postage to pay', chairPage.name === 'Matte Leather' && chairPage.price === '$1,000' && chairPage.order === 'Order now »' && chair.parts === '1. Your order | 2. Ship to | 3. Payment' && chair.rows === 'Matte Leather 1 $1,000 | List price (your price is the members’) $1,200 | Shipping $70 | Total $1,070' && listed === '$1,200' && chair.points === null && chair.pay === 'Pay $1,070' && chair.to === 'Jordan Avery 1 Market Street San Francisco, CA 94105' && !chair.area && changing.area === 'Jordan Avery / 1 Market Street / San Francisco, CA 94105' && changing.keys === 'Save Address,Cancel', JSON.stringify({ chairPage, chair, changing }))
  // ("Keep My VIP redirecting")
  await p.locator(`${FRONT} .es-tab`, { hasText: 'Your Account' }).click(); await p.waitForTimeout(900)
  await p.locator(`${FRONT} .es-btn`, { hasText: 'My VIP today' }).click(); await p.waitForTimeout(1600)
  const vipToday = await p.evaluate(() => ({ era: document.querySelector('.os').dataset.era ?? null, open: document.querySelector('.wf[data-open][data-active]')?.dataset.app ?? null, es: !!document.querySelector('.wf[data-open][data-active] .es') }))
  check('My VIP itself is still today’s: its button puts today’s desk back, with My VIP open', vipToday.era === null && vipToday.open === 'myvip' && !vipToday.es, JSON.stringify(vipToday))
  check('nothing went wrong in that', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- A window opens a step from the last, as that system's did (Dom, 30 Nov: "Some of the apps loaded as
  // overlapped (on top of one another)"), and a shop's page is not the size of the screen
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002' })
  p = t.page
  await p.waitForSelector('.dock [data-dock-app="store"]', { timeout: 20000 })
  await p.waitForTimeout(800)
  const PILE = ['finder', 'messages', 'notes', 'terminal', 'mail', 'workspace', 'store', 'books', 'myvip']
  for (const id of PILE) { await p.locator(`.dock [data-dock-app="${id}"]`).click(); await p.waitForTimeout(650) }
  const pile = await p.evaluate(() => { const bars = [...document.querySelectorAll('.wf[data-open]')].map((w) => { const r = w.getBoundingClientRect(); return { id: w.dataset.app, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), z: Number(getComputedStyle(w).zIndex) } }).sort((a, b) => a.z - b.z); const icons = Math.min(...[...document.querySelectorAll('.desk__item')].map((e) => e.getBoundingClientRect().left)); const note = document.querySelector('.sf').getBoundingClientRect().right; return { bars, icons: Math.round(icons), note: Math.round(note), wide: window.innerWidth, tall: window.innerHeight } })
  const steps = pile.bars.slice(1).map((b, i) => `${b.x - pile.bars[i].x},${b.y - pile.bars[i].y}`)
  check('nine windows opened one after another: no two at the same place', new Set(pile.bars.map((b) => `${b.x},${b.y}`)).size === 9, JSON.stringify(pile.bars))
  check('the first four are a pile, each 22 down and 22 across from the one before, begun at the top beside the note', steps.slice(0, 3).every((s) => s === '22,22') && pile.bars[0].x >= pile.note && pile.bars[0].x <= pile.note + 30 && pile.bars[0].y < 50, JSON.stringify({ steps, first: pile.bars[0], note: pile.note }))
  check('every one of them is clear of the desk’s icons and of the note, and none is the size of the screen', pile.bars.every((b) => b.x >= pile.note && b.x + b.w <= pile.icons && b.w <= pile.wide * 0.72 && b.h <= pile.tall * 0.76), JSON.stringify(pile))
  const bar = (b) => ({ x: b.x, y: b.y, w: b.w, h: 22 })
  const covered = pile.bars.filter((b, i) => pile.bars.slice(i + 1).some((over) => over.x <= bar(b).x && over.y <= bar(b).y && over.x + over.w >= bar(b).x + bar(b).w && over.y + over.h >= bar(b).y + 22))
  check('and every window’s title bar can still be seen in part, so each can be reached', covered.length === 0, covered.map((b) => b.id).join())
  const shop = pile.bars.find((b) => b.id === 'store')
  check('a shop’s page is a browser window of that year, 860 by 640 where the desk has room', shop.w === 860 && shop.h === 640, JSON.stringify(shop))
  // (and back in today's desk such a window is the shop's own again, never so small)
  await p.locator('.menubar__menu').first().click(); await p.waitForTimeout(300)
  await p.locator('.menu[data-show] .menu__item', { hasText: 'Back to Today' }).click(); await p.waitForTimeout(900)
  const grown = await p.evaluate(() => { const r = document.querySelector('.wf[data-app="store"]').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), wide: window.innerWidth } })
  check('back in today’s desk the shop’s window is at least its own least size again, and on the screen', grown.w >= 960 && grown.h >= 640 && grown.right <= grown.wide, JSON.stringify(grown))
  check('nothing went wrong in that', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'ALL PASS')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
