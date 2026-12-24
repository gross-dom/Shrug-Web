// What Niv's notes of 27 Nov put on the desk: the art's widget, which is the way into Own (ArtStore, until 30
// Nov); Portfolio as a folder there as well as in the Dock; an icon let go of over the line of icons going into
// the line; the way to ask about becoming an LP, in the locked folder; and a card that is not preceded by the
// way to sign in. And what Dom's of 30 Nov put there: the Bench, a folder by itself in the desk's corner (Apps, since 1 Dec), with
// what left the desk in it (QuickTime Player, Updates, Weather, Investor Portal); and Notepad, a notebook of pages
// (it was called Write until 1 Dec). And Dom's of 1 Dec: Apps, in the Bench's place, and Write, which is Apple's Pages.
//   node desk-extras.cjs http://127.0.0.1:4273/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  const box = (p, sel) => p.evaluate((sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) } : null }, sel)
  const line = (p) => p.evaluate(() => ({ line: [...document.querySelectorAll('.desk .desk__item')].map((i) => i.dataset.desk).join(' '), free: [...document.querySelectorAll('.desk-free .desk__item[data-placed]')].map((i) => i.dataset.desk).join(' '), corner: [...document.querySelectorAll('.desk-free .desk__cell[data-corner] .desk__item')].map((i) => i.dataset.desk).join(' '), dock: [...document.querySelectorAll('.dock__shelf [data-dock-app]')].map((i) => i.dataset.dockApp).join(' '), over: (() => { const rs = [...document.querySelectorAll('.desk__item')].map((i) => i.getBoundingClientRect()); let n = 0; for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) if (rs[a].left < rs[b].right - 1 && rs[b].left < rs[a].right - 1 && rs[a].top < rs[b].bottom - 1 && rs[b].top < rs[a].bottom - 1) n++; return n })() }))

  // ---- the art's widget (a desk that is not asked to keep still: it turns)
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'empty' })
  let p = t.page
  await p.waitForSelector('.aw', { timeout: 20000 })
  await p.waitForFunction(() => [...document.querySelectorAll('.aw__pic')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {})
  const sf = await box(p, '.sf')
  const aw = await box(p, '.aw')
  const first = await p.evaluate(() => { const w = document.querySelector('.aw'); const pics = [...w.querySelectorAll('.aw__pic')]; return { label: w.getAttribute('aria-label'), name: w.querySelector('.aw__says b').textContent, sub: w.querySelector('.aw__says small').textContent, order: [...w.querySelector('.aw__says').children].map((c) => c.tagName).join(' '), fills: pics.every((i) => getComputedStyle(i).objectFit === 'cover' && Math.round(i.getBoundingClientRect().width) === Math.round(w.getBoundingClientRect().width) && Math.round(i.getBoundingClientRect().height) === Math.round(w.getBoundingClientRect().height)), ink: getComputedStyle(w.querySelector('.aw__says b')).color, size: parseFloat(getComputedStyle(w.querySelector('.aw__says b')).fontSize), from: parseFloat(getComputedStyle(w.querySelector('.aw__says small')).fontSize), round: getComputedStyle(w).borderTopLeftRadius, sharp: pics.every((i) => i.sizes === '205px' && /-s\.webp \d+w, .+\.webp \d+w/.test(i.srcset)), pics: pics.length, on: pics.filter((i) => getComputedStyle(i).opacity === '1').length, loaded: pics.every((i) => i.complete && i.naturalWidth > 0), files: pics.map((i) => i.getAttribute('src').split('/').pop()).join(' ') } })
  // (San Francisco's widget stood over it until 30 Nov, when Dom took the weather off today's desk, "now just a
  // weather app", which opens from Apps: the art's widget is at the head of the desk in its place, 46 down
  // and 18 in. And ArtStore is Own. It was half as big again on the evening of 2 Dec, Dom: "Please make the Art
  // widget 1.5x bigger", 246 square where it had been 164; and since 3 Dec it is between the two, "somewhere in the
  // middle size wise of small + large": 205 square, a quarter bigger than 164, its corners 30 where they were 24, its
  // words 14.375 and 19.375 where they were 11.5 and 15.5; its picture asked for at the size it is drawn, from the sizes there are)
  check('San Francisco’s widget is gone from the desk, and in its place at the desk’s top left is the art’s, between its small size and its large one (205 square, a quarter bigger than 164, its corners and words with it): the art, one piece at a time, drawn as a News widget is: the artwork fills it, and over its foot in white is Own with the piece’s name under it, larger', sf === null && !!aw && aw.x === 18 && aw.y === 46 && aw.w === 205 && aw.h === 205 && first.round === '30px' && first.from === 14.375 && first.size === 19.375 && first.sharp && first.pics === 3 && first.on === 1 && first.loaded && first.fills && first.order === 'SMALL B' && first.ink === 'rgb(255, 255, 255)' && first.name === 'America Must Win' && first.sub === 'Own' && /^Own: America Must Win, one of 35 pieces\. Opens Own$/.test(first.label) && /^art-america-must-win-3-s\.webp /.test(first.files), JSON.stringify({ sf, aw, first }))
  await p.waitForFunction(() => document.querySelector('.aw__says b')?.textContent !== 'America Must Win', null, { timeout: 12000 }).catch(() => {})
  await p.waitForTimeout(1400)
  const turned = await p.evaluate(() => ({ name: document.querySelector('.aw__says b').textContent, on: [...document.querySelectorAll('.aw__pic')].map((i) => getComputedStyle(i).opacity).join(' ') }))
  // (it holds three pictures at a time, the one before, the one showing and the next, since there are thirty-five pieces: Dom's new ones of 1 Dec, late)
  check('it turns to the next piece by itself, the one before going as it comes', turned.name === 'Becoming Steve Jobs' && turned.on === '0 1 0', JSON.stringify(turned))
  await p.locator('.aw').click()
  await p.waitForSelector('.wf[data-app="store"][data-open] iframe', { timeout: 20000 })
  await p.waitForFunction(() => /[?&]p=/.test(document.querySelector('.wf[data-app="store"] iframe')?.contentWindow?.location.search ?? ''), null, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(900)
  const opened = await p.evaluate(() => { const f = document.querySelector('.wf[data-app="store"] iframe'); return { search: f.contentWindow.location.search, title: f.contentDocument.querySelector('.ui-col h1, .ui-col .t-title')?.textContent ?? '', front: document.querySelector('.wf[data-active]')?.dataset.app, named: document.querySelector('.menubar__menu[data-strong] .menubar__title')?.textContent } })
  check('pressed, it opens Own on the piece that was showing', opened.front === 'store' && opened.named === 'Own' && /^\?k=art&p=art-2$/.test(opened.search) && opened.title === 'Becoming Steve Jobs', JSON.stringify(opened))
  // (Own's window is drawn 1120 across. A desk 1440 across has 1113 between the widget, 205 square since 3 Dec,
  // and the line of icons. With six in the line the window lay against it and over the widget's edge, a quarter of it.
  // With seven (Figma after Netflix, 8 Dec) the line is taller, and the place beside the widget, which lies a little
  // over the line, no longer covers less of what is kept on the desk than the place in the middle (src/os/wm.ts,
  // `cleared`): the window opens in the middle, over 63px of the widget's 205, near a third of it, and not over it)
  const clear = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="store"]').getBoundingClientRect(); const a = document.querySelector('.aw').getBoundingClientRect(); const over = Math.max(0, Math.min(w.right, a.right) - Math.max(w.left, a.left)) * Math.max(0, Math.min(w.bottom, a.bottom) - Math.max(w.top, a.top)); return { share: Math.round((over / (a.width * a.height)) * 100), wide: Math.round(w.width) } })
  check('the window opens beside it: on no more than its edge (a third of it at most)', clear.share <= 33 && clear.wide === 1120, JSON.stringify(clear))
  check('nothing went wrong on the way', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- Portfolio, a folder on the desk; and an icon let go of over the line
  const LINE = A.DESK.map(([id]) => id).join(' ')
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForSelector('[data-desk="portfolio"]', { timeout: 20000 })
  await p.waitForTimeout(800)
  let now = await line(p)
  // (the line begins with Accredited Investors Only since Updates went into the Bench, where Apps is now: the one icon
  // out of the line, in the desk's corner: Dom, 30 Nov)
  check('Portfolio is a folder on the desk, after Accredited Investors Only, as well as an icon in the Dock', now.line === LINE && /^investors portfolio /.test(now.line) && now.free === '' && now.corner === 'apps' && /^finder /.test(now.dock) && (await p.locator('[data-desk="portfolio"]').getAttribute('aria-label')) === 'Portfolio, desktop icon', JSON.stringify(now))
  await p.locator('[data-desk="portfolio"]').dblclick()
  await p.waitForSelector('.wf[data-app="finder"][data-open]', { timeout: 15000 })
  await p.waitForTimeout(700)
  check('opened, it is the portfolio’s own window', (await p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app)) === 'finder')
  await p.locator('.wf[data-app="finder"] button[aria-label^="Close"]').click()
  await p.waitForTimeout(500)
  // (Notes, out of the Dock and let go of over YouTube in the line: Song is in Apps since 2 Dec. Until 8 Dec it went into
  // the line there and the line made room for it; since then it is put beside YouTube and nothing else on the desk moves:
  // Dom, 8 Dec, "just let people move apps to wherever they want")
  /** Every icon on the desk, by id: where it is drawn. */
  const spots = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.desk [data-desk], .desk-free [data-desk]')].map((el) => { const r = el.getBoundingClientRect(); return [el.dataset.desk, `${Math.round(r.left)},${Math.round(r.top)}`] })))
  const shifted = (was, now, id) => Object.keys(was).filter((other) => other !== id && was[other] !== now[other]).map((other) => `${other} ${was[other]} -> ${now[other]}`)
  let was = await spots(p)
  const from = await box(p, '.dock__shelf [data-dock-app="notes"]')
  const onto = await box(p, '[data-desk="youtube"]')
  await p.mouse.move(from.x + from.w / 2, from.y + from.h / 2)
  await p.mouse.down()
  await p.mouse.move(from.x + from.w / 2, from.y - 60, { steps: 4 })
  await p.mouse.move(onto.x + onto.w / 2, onto.y + onto.h / 2 + 12, { steps: 8 })
  await p.mouse.up()
  await p.waitForTimeout(700)
  now = await line(p)
  let notes = await box(p, '[data-desk="notes"]')
  let moved = shifted(was, await spots(p), 'notes')
  check('an app let go of over the line of icons is put beside the one it was let go of over: nothing lies on anything, and no other icon on the desk has moved', !!notes && Math.hypot(notes.x - onto.x, notes.y - onto.y) < 200 && now.over === 0 && moved.length === 0 && !/notes/.test(now.dock), JSON.stringify({ now, notes, moved }))
  // (and on, to the middle of the desk: where it was put)
  was = await spots(p)
  await p.mouse.move(notes.x + notes.w / 2, notes.y + notes.h / 2)
  await p.mouse.down()
  await p.mouse.move(700, 400, { steps: 8 })
  await p.mouse.up()
  await p.waitForTimeout(600)
  now = await line(p)
  notes = await box(p, '[data-desk="notes"]')
  moved = shifted(was, await spots(p), 'notes')
  check('let go of anywhere else, it is where it was put, and nothing else has moved', !!notes && Math.abs(notes.x + notes.w / 2 - 700) <= 30 && Math.abs(notes.y + notes.h / 2 - 400) <= 40 && now.over === 0 && moved.length === 0, JSON.stringify({ now, notes, moved }))
  // (and back over the head of the line, Accredited Investors Only: beside it, and it stays where it is)
  was = await spots(p)
  const head = await box(p, '[data-desk="investors"]')
  const put = await box(p, '[data-desk="notes"]')
  await p.mouse.move(put.x + put.w / 2, put.y + put.h / 2)
  await p.mouse.down()
  await p.mouse.move(put.x + 120, put.y, { steps: 4 })
  await p.mouse.move(head.x + head.w / 2, head.y + 6, { steps: 8 })
  await p.mouse.up()
  await p.waitForTimeout(600)
  now = await line(p)
  notes = await box(p, '[data-desk="notes"]')
  moved = shifted(was, await spots(p), 'notes')
  check('and let go of over the head of the line, it is beside Accredited Investors Only, which stays where it is, as does everything else', !!notes && Math.hypot(notes.x - head.x, notes.y - head.y) < 200 && now.over === 0 && moved.length === 0, JSON.stringify({ now, notes, moved }))

  // ---- the Updates folder, to someone who is not an LP: the way to ask about becoming one. It opens
  // Accredited Investors Only (Dom, 27 Nov: it opened a message to Shrug in Messages), which needs no account
  // (1 Dec, evening: the flow "does not require log-in to use". For a day before that a visitor who pressed it
  // was asked to log in, and it opened once they were in)
  await p.goto(new URL('?still&empty&open=updates', BASE).href)
  await p.waitForSelector('.wf[data-app="updates"][data-open] .upd-note', { timeout: 20000 })
  await p.waitForTimeout(600)
  const locked = await p.evaluate(() => [...document.querySelectorAll('.wf[data-app="updates"] .upd-note button')].map((b) => b.textContent.trim()).join(' | '))
  check('under its list the folder has, beside Log In, the way to ask about becoming an LP', locked === 'Log In | Enquire about becoming an LP', locked)
  await p.locator('.updates__enquire').click()
  await p.waitForSelector('.wf[data-app="investors"][data-open] .inv-page', { timeout: 15000 })
  await p.waitForTimeout(900)
  const asking = await p.evaluate(() => ({ front: document.querySelector('.wf[data-active]')?.dataset.app, head: document.querySelector('.wf[data-app="investors"] .inv-page h1')?.textContent ?? '', sheet: !!document.querySelector('.account'), bar: [...document.querySelector('.menubar__login').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim(), messages: !!document.querySelector('.wf[data-app="messages"] .im-to') }))
  check('pressed by a visitor, it opens Accredited Investors Only, in front, on its first page: no Log In is let down, nobody is logged in, and no message to Shrug is begun', asking.front === 'investors' && asking.head === 'Accredited Investors Only' && !asking.sheet && asking.bar === 'Log In' && !asking.messages, JSON.stringify(asking))
  check('nothing went wrong on the way', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- Apps (Dom, 1 Dec: "Apps (preview) app is a new app which looks like a search screen for apps. Add in the
  // apps that we currently have inside Bench"). After macOS 26's Apps: a sheet of glass in the middle of the
  // screen, a field to search at its head and the apps under it. It stands by itself in the desk's bottom right
  // corner, out of the line, where the Bench folder stood from 30 Nov ("move Quicktime, Updates, the Weather
  // widget (now just a weather app), Investor Portal inside a folder on the bottom right of the desktop called
  // 'Bench'"), and holds those four; none of them is out on the desk
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForSelector('[data-desk="apps"]', { timeout: 20000 })
  await p.waitForTimeout(1200)
  const B = A.APPS_PANEL
  const IN = A.IN_APPS.map(([id]) => id)
  /** Apps on the desk: what it says, where it is, how the line beside it is shared out, and what it lies on. */
  const bench = (p) => p.evaluate(() => {
    const b = document.querySelector('[data-desk="apps"]')
    const r = b.getBoundingClientRect()
    const on = (o) => r.left < o.right - 1 && o.left < r.right - 1 && r.top < o.bottom - 1 && o.top < r.bottom - 1
    const rest = [...document.querySelectorAll('.desk .desk__item')].map((i) => i.getBoundingClientRect())
    const lefts = [...new Set(rest.map((o) => Math.round(o.left)))].sort((x, y) => y - x)
    const icon = b.querySelector('.desk__icon svg.app-icon')
    return { says: b.getAttribute('aria-label'), name: b.querySelector('.desk__name').textContent, folder: !!b.querySelector('.desk__icon svg.folder-icon'), tile: icon?.querySelector('linearGradient stop')?.getAttribute('stop-color') ?? null, field: icon ? [...icon.querySelectorAll('rect')].filter((x) => Number(x.getAttribute('width')) > 40).map((x) => x.getAttribute('fill')).join() : null, squares: icon ? [...icon.querySelectorAll('rect')].filter((x) => Number(x.getAttribute('width')) === 15).map((x) => x.getAttribute('fill')).join(' ') : null, glass: icon ? icon.querySelectorAll('circle').length : 0, pictures: icon ? icon.querySelectorAll('image').length : -1, lock: !!b.querySelector('[data-lock]'), tip: !!b.closest('.desk__cell').querySelector('.desk__tip'), inLine: !!b.closest('.desk'), apart: !!b.closest('.desk-free'), corner: b.closest('.desk__cell').hasAttribute('data-corner'), placed: b.hasAttribute('data-placed'), right: Math.round(innerWidth - r.right), left: Math.round(r.left), foot: Math.round(innerHeight - r.bottom), lines: lefts.map((l) => rest.filter((o) => Math.round(o.left) === l).length).join('+'), onLine: rest.filter(on).length, onDock: on(document.querySelector('.dock__shelf').getBoundingClientRect()), dock: document.querySelectorAll('.dock [data-dock-app="apps"], .dock [data-dock-app="bench"]').length, benches: document.querySelectorAll('[data-desk="bench"]').length }
  })
  let corner = await bench(p)
  check('Apps is on the desk, under its name, where the Bench folder was, and there is no Bench any more; it is not in the Dock, and has no lock on it', corner.says === A.APPS[1] && corner.name === 'Apps' && corner.benches === 0 && !corner.lock && !corner.tip && corner.dock === 0, JSON.stringify(corner))
  // (macOS 26's Apps icon, as Apple's Mac User Guide for that system draws it in the Dock: a white tile, a grey
  // search field with its magnifying glass across its head, and six apps under it in two rows. Drawn here)
  check('its icon is drawn after macOS 26’s: a white tile, a grey search field with a magnifying glass across its head, and under it six apps in two rows, orange, pink and green over lilac, blue and grey; it is no folder, and no picture from a file', !corner.folder && corner.tile === '#ffffff' && corner.field === '#a6a6a6' && corner.glass === 1 && corner.squares === '#f5953f #ee5aa9 #4fcf9f #c892f8 #69b9f9 #a9a9a9' && corner.pictures === 0, JSON.stringify({ tile: corner.tile, field: corner.field, squares: corner.squares, glass: corner.glass }))
  // (the bottom left since 2 Dec, Dom: "Can you put the Apps app in the other bottom corner?". It was at the bottom
  // right, ten from the right edge and the foot: it is as far from the left)
  check('it is by itself in the desk’s bottom left corner, ten from the desk’s left edge and from its foot: out of the line of icons, and on none of them, nor on the Dock', !corner.inLine && corner.apart && corner.corner && !corner.placed && corner.left === 10 && corner.foot === 10 && corner.onLine === 0 && !corner.onDock, JSON.stringify(corner))
  const out = await p.evaluate((IN) => IN.filter((id) => document.querySelector(`[data-desk="${id}"], .dock [data-dock-app="${id}"]`)), IN)
  check('QuickTime Player, Updates, Weather and Investor Portal, and Case Studies, Notepad, the one-pager and Song, are not out on the desk, nor in the Dock: the line is the seven that are (Write the last of them since 7 Dec)', out.length === 0 && (await line(p)).line === LINE, out.join(' '))
  // (the room kept at the desk's foot is the corner icon's: the line ends over it, in as many lines as the desk's height takes)
  const sized = []
  for (const [w, h] of [[1440, 900], [1280, 720], [1920, 1200], [1280, 600], [1100, 520]]) {
    await p.setViewportSize({ width: w, height: h })
    await p.waitForTimeout(400)
    const c = await bench(p)
    sized.push(`${w}x${h} ${c.lines} ${c.corner && c.left === 10 && c.foot === 10 && !c.onLine && !c.onDock ? 'clear' : JSON.stringify(c)}`)
  }
  check('at each size of desk it is in that corner, at the left, and clear of the line of seven down the right (Netflix after YouTube since 3 Dec, Write after it since 7 Dec, Figma after Netflix since 8 Dec): one line, two where the desk is too short for seven (four and three), and three where it is too short for four (three, two and two), shared out as evenly as can be, the longer line first', sized.join(' | ') === '1440x900 7 clear | 1280x720 4+3 clear | 1920x1200 7 clear | 1280x600 4+3 clear | 1100x520 3+2+2 clear', sized.join(' | '))
  // (a desk narrower than the Dock and Apps side by side: 760 across, the narrowest computer these checks
  // have. Apps is beside the Dock, not on it)
  await p.setViewportSize({ width: A.DEVICES.narrow.w, height: A.DEVICES.narrow.h })
  await p.waitForTimeout(400)
  corner = await bench(p)
  check('on a narrow desk too, 760 across, Apps is clear of the Dock and of the line', corner.onLine === 0 && !corner.onDock, JSON.stringify(corner))
  await p.locator('[data-desk="apps"]').dblclick()
  await p.waitForSelector(B, { timeout: 8000 })
  await p.waitForTimeout(300)
  const small = await p.evaluate((B) => { const r = document.querySelector(B).getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(innerWidth - r.right), wide: Math.round(r.width), inside: r.top >= 28 && r.bottom <= innerHeight } }, B)
  check('and let down there, the panel is as wide as that desk has room for, sixteen from either edge, and wholly on it', small.left === 16 && small.right === 16 && small.wide === A.DEVICES.narrow.w - 32 && small.inside, JSON.stringify(small))
  await A.appsAway(p)
  await p.setViewportSize({ width: A.DEVICES.desktop.w, height: A.DEVICES.desktop.h })
  await p.waitForTimeout(400)

  // one click picks it, as it picks any icon on the desk; a double-click lets the panel down
  // (it is still picked from the double-click above, and a picked icon opens at the next click: a press on the
  // bare desk lets go of it first)
  await p.mouse.click(700, 420)
  await p.waitForTimeout(200)
  await p.locator('[data-desk="apps"]').click()
  await p.waitForTimeout(300)
  const picked = await p.evaluate((B) => ({ picked: document.querySelector('[data-desk="apps"]').hasAttribute('data-picked'), open: document.querySelectorAll('.wf[data-open]').length, panel: document.querySelectorAll(B).length }), B)
  check('one click picks it, and opens nothing', picked.picked && picked.open === 0 && picked.panel === 0, JSON.stringify(picked))
  await p.mouse.click(700, 420)
  await p.waitForTimeout(200)
  const tabWas = await p.title()
  await p.locator('[data-desk="apps"]').dblclick()
  await p.waitForSelector(`${B} .appsp__app`, { timeout: 15000 })
  await p.waitForTimeout(500)
  /** The panel: what it is to assistive tech, where it is and how it is drawn, its field, and the apps in it. */
  const panel = () => p.evaluate((B) => {
    const w = document.querySelector(B)
    if (!w) return null
    const r = w.getBoundingClientRect()
    const cs = getComputedStyle(w)
    const field = w.querySelector('.appsp__field')
    const head = w.querySelector('.appsp__head').getBoundingClientRect()
    const items = [...w.querySelectorAll('.appsp__grid button.appsp__app')]
    const tops = items.map((i) => Math.round(i.getBoundingClientRect().top))
    const lefts = items.map((i) => i.getBoundingClientRect().left)
    const on = document.activeElement
    return {
      role: w.getAttribute('role'), modal: w.getAttribute('aria-modal'), named: w.getAttribute('aria-label'), lights: w.querySelectorAll('.wf__light, .ss-window__lights').length, inWindow: !!w.closest('.wf'),
      windows: document.querySelectorAll('.wf[data-open]').length, tab: document.title, menu: document.querySelector('.menubar__menu[data-strong] .menubar__title')?.textContent,
      wide: Math.round(r.width), tall: Math.round(r.height), left: Math.round(r.left), right: Math.round(innerWidth - r.right), top: Math.round(r.top), round: cs.borderTopLeftRadius, glass: cs.backdropFilter || cs.webkitBackdropFilter, ground: cs.backgroundColor, ink: cs.color,
      head: Math.round(head.height), field: { role: field.getAttribute('role'), says: field.getAttribute('aria-label'), empty: field.placeholder, has: field.value, type: getComputedStyle(field).fontSize, starts: Math.round(field.getBoundingClientRect().left - r.left), lists: field.getAttribute('aria-controls') === w.querySelector('.appsp__grid').id },
      caret: on === field ? 'field' : on?.dataset?.apps ?? on?.className ?? null, inside: w.contains(on),
      list: w.querySelector('.appsp__grid').getAttribute('aria-label'), ids: items.map((i) => i.dataset.apps).join(' '), names: items.map((i) => i.querySelector('.appsp__name').textContent).join(' | '), says: items.map((i) => i.getAttribute('aria-label')).join(' | '),
      drawn: items.map((i) => (i.querySelector('.appsp__icon svg.folder-icon') ? 'folder' : i.dataset.apps === 'one-pager' && i.querySelector('.appsp__icon svg.app-icon') ? 'file' : i.querySelector('.appsp__icon svg.app-icon') ? 'app' : 'nothing')).join(' '), locks: items.filter((i) => i.querySelector('[data-lock]')).map((i) => i.dataset.apps).join(' '),
      under: items.every((i) => i.querySelector('.appsp__name').getBoundingClientRect().top >= i.querySelector('.appsp__icon').getBoundingClientRect().bottom), oneLine: tops.every((y) => y === tops[0]), rows: [...new Set(tops)].map((y) => tops.filter((top) => top === y).length).join(' '), firstUnder: items.length > 7 && Math.round(lefts[7]) === Math.round(lefts[0]), apart: lefts.slice(1).map((x, n) => x - lefts[n]).filter((_, n) => tops[n + 1] === tops[n]), icon: items[0] ? Math.round(items[0].querySelector('.appsp__icon').getBoundingClientRect().width) : 0, type: items[0] ? getComputedStyle(items[0].querySelector('.appsp__name')).fontSize : null,
      cut: items.filter((i) => { const n = i.querySelector('.appsp__name'); const words = document.createRange(); words.selectNodeContents(n); return n.scrollWidth > n.clientWidth + 1 || i.clientWidth - 2 - words.getBoundingClientRect().width < 3 }).map((i) => i.dataset.apps).join(' '),
      top1: items.filter((i) => i.hasAttribute('data-top')).map((i) => i.dataset.apps).join(' '), none: w.querySelector('.appsp__none')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null, said: w.querySelector('[role="status"]')?.textContent.trim() ?? null, links: w.querySelectorAll('a').length,
    }
  }, B)
  let pn = await panel()
  check('a double-click lets Apps down: a panel over the desk and no window, as a Mac’s is. It has no lights and is in no window; no window is open; the menu bar and the tab still say what they said', !!pn && !pn.inWindow && pn.lights === 0 && pn.windows === 0 && pn.tab === tabWas && pn.menu === 'Shrug', JSON.stringify(pn && { windows: pn.windows, tab: pn.tab, menu: pn.menu }))
  check('to assistive tech it is a dialog named Apps, with a search field named Search apps, which says Applications while it is empty, as a Mac’s does, and names the list it searches; the caret is in the field at once', pn.role === 'dialog' && pn.modal === 'true' && pn.named === 'Apps' && pn.field.role === 'searchbox' && pn.field.says === 'Search apps' && pn.field.empty === 'Applications' && pn.field.has === '' && pn.field.lists && pn.caret === 'field', JSON.stringify(pn.field))
  // (macOS 26's own measures, read off the picture in Apple's guide: styles/desk/apps-panel.css says how)
  check('it is drawn to macOS 26’s measures: 821 across, in the middle of the screen, its top a sixth of the way down it, corners of 26, a head 54 tall whose words are set 26 and begin 58 in; it is glass, and as tall as what it holds', pn.wide === 821 && Math.abs(pn.left - pn.right) <= 1 && pn.top === 151 && pn.round === '26px' && pn.head === 54 && pn.field.type === '26px' && pn.field.starts === 58 && /blur\(40px\)/.test(pn.glass) && /saturate/.test(pn.glass) && /rgba\(255, 255, 255, 0\.6/.test(pn.ground) && pn.tall < 562, JSON.stringify({ wide: pn.wide, left: pn.left, right: pn.right, top: pn.top, round: pn.round, head: pn.head, glass: pn.glass, ground: pn.ground, tall: pn.tall }))
  // (Write was in it too from 2 Dec to 7 Dec, and is out on the desk again: Dom, "Write should be on the desktop")
  // (Case Studies, Notepad, the one-pager and Write are in it since 2 Dec, with the four that were in the Bench: Dom,
  // "Move Write app to inside the Apps folder", "Put Case Studies within the Apps app", "Put One-Pager within the Apps
  // app", "Put Notepad within the Apps app". Seven fit along a line of it; the eighth begins the next, under the first)
  // (and Song since that evening: "Please put Spotify inside the Apps folder")
  check('in it are the eight, in a list named Apps, set out by name as a Mac sets them out: Case Studies, Investor Portal, Notepad, the One-pager, QuickTime Player, Song, Updates and Weather, seven along a line and Weather under the first, each its icon, 59 across, over its name, set 13, and a seventh of the panel’s width from the next (111 and a half); no name is cut short, nor within three points of being (a sharper screen sets the same words a little wider)', pn.ids === IN.join(' ') && pn.ids === 'terminal portal notepad one-pager quicktime spotify updates weather' && pn.names === A.IN_APPS.map(([, name]) => name).join(' | ') && pn.list === 'Apps' && pn.under && pn.rows === '7 1' && pn.firstUnder && pn.apart.length === 6 && pn.apart.every((d) => d > 111 && d < 112) && pn.icon === 59 && pn.type === '13px' && pn.cut === '' && pn.links === 0, JSON.stringify({ ids: pn.ids, names: pn.names, rows: pn.rows, apart: pn.apart, icon: pn.icon, cut: pn.cut }))
  check('the apps are under their own icons, the two folders are folders and the one-pager is the page it was on the desk; Updates, which is locked to a visitor, has its lock and says so', pn.drawn === 'app folder app file app app folder app' && pn.locks === 'updates' && pn.says === 'Case Studies | Investor Portal | Notepad | One-pager | QuickTime Player | Song | Updates, locked | Weather' && pn.said === '8 apps.', JSON.stringify({ drawn: pn.drawn, locks: pn.locks, says: pn.says, said: pn.said }))

  // typing narrows them as it is typed, and Return opens the first
  await p.keyboard.type('we')
  await p.waitForTimeout(250)
  pn = await panel()
  check('typing narrows them as it is typed: “we” leaves Weather, marked as what Return opens, and says so', pn.field.has === 'we' && pn.ids === 'weather' && pn.top1 === 'weather' && pn.said === '1 app. Return opens Weather.' && pn.caret === 'field', JSON.stringify({ ids: pn.ids, top: pn.top1, said: pn.said }))
  await p.keyboard.press('Enter')
  await p.waitForSelector('.wf[data-app="weather"][data-open]', { timeout: 15000 })
  await p.waitForTimeout(900)
  /** What is in front, how it is named, what is open, and whether Apps is still up. */
  const front = () => p.evaluate((B) => ({ front: document.querySelector('.wf[data-active]')?.dataset.app, tab: document.title, menu: document.querySelector('.menubar__menu[data-strong] .menubar__title')?.textContent, open: [...document.querySelectorAll('.wf[data-open]')].map((w) => w.dataset.app).sort().join(' '), sheet: document.querySelectorAll('.account').length, panel: document.querySelectorAll(B).length, keys: document.activeElement?.closest('.wf')?.dataset.app ?? null }), B)
  const shut = async (id) => { await p.locator(`.wf[data-app="${id}"] button[aria-label^="Close"]`).click(); await p.waitForTimeout(500) }
  let got = await front()
  const sky = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="weather"]'); return { app: !!w.querySelector('.wt-app'), says: w.innerText.replace(/\s+/g, ' ').slice(0, 60), widget: document.querySelectorAll('.sf').length } })
  check('Return opens it: Weather, in front, with the keyboard, the forecast with San Francisco’s first; Apps has gone, and still no widget is on the desk', got.front === 'weather' && got.menu === 'Weather' && /^Weather · /.test(got.tab) && got.open === 'weather' && got.panel === 0 && got.keys === 'weather' && sky.app && /^San Francisco .*58°/.test(sky.says) && sky.widget === 0, JSON.stringify({ got, sky }))
  await shut('weather')

  // found by another word for it, whatever the case; and what is said when nothing is found
  await A.apps(p)
  await p.keyboard.type('  FILM')
  await p.waitForTimeout(250)
  pn = await panel()
  check('an app is found by another word an address knows it by, whatever the case and the spaces about it: “FILM” finds QuickTime Player', pn.ids === 'quicktime' && pn.top1 === 'quicktime', pn.ids)
  await p.locator(`${B} .appsp__field`).fill('zebra')
  await p.waitForTimeout(250)
  pn = await panel()
  check('a search that finds nothing says so, as the site’s other searches do, and Return opens nothing', pn.ids === '' && pn.none === 'No Results for “zebra” / Check the spelling or try a new search.' && pn.said === 'No apps for zebra.', JSON.stringify({ none: pn.none, said: pn.said }))
  await p.keyboard.press('Enter')
  await p.waitForTimeout(300)
  check('…and the panel stays up', (await front()).panel === 1 && (await front()).open === '')
  await p.locator(`${B} .appsp__field`).fill('')
  await p.waitForTimeout(250)

  // the arrows move among them, Tab stays in the panel, and Return opens the one the keyboard is on
  const walk = []
  for (const key of ['ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'End', 'Home', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Tab', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight']) { await p.keyboard.press(key); walk.push((await panel()).caret) }
  check('the arrows move among them: down from the field to the first, along the line and back, End and Home to its ends, down to the line under and up again, and up into the field from the first line; Tab goes from the field to the first and Shift Tab back, round from the field to the last and on to the field, and never out of the panel', walk.join(' ') === 'terminal portal notepad portal weather terminal weather terminal field terminal field weather field terminal portal notepad one-pager quicktime' && (await panel()).inside, walk.join(' '))
  await p.keyboard.press('Enter')
  await p.waitForSelector('.wf[data-app="quicktime"][data-open]', { timeout: 15000 })
  await p.waitForTimeout(900)
  got = await front()
  const film = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="quicktime"]'); const list = [...w.querySelectorAll('.qt-list button')]; return { name: w.querySelector('.qt-name')?.textContent, first: list[0]?.innerText.replace(/\s+/g, ' ').trim(), on: list.findIndex((b) => b.getAttribute('aria-current')), big: w.querySelector('.qt-big')?.getAttribute('aria-label') } })
  check('Return on an app opens it: QuickTime Player, in front, on its first film, which waits to be played; Apps has gone', got.front === 'quicktime' && got.menu === 'QuickTime Player' && /^QuickTime Player · /.test(got.tab) && got.open === 'quicktime' && got.panel === 0 && !!film.name && film.on === 0 && film.first.startsWith(film.name) && film.big === `Play ${film.name}`, JSON.stringify({ got, film }))
  await shut('quicktime')
  // (a letter typed with the keyboard on an app is meant for the search)
  await A.apps(p)
  await p.keyboard.press('ArrowDown')
  await p.keyboard.type('up')
  await p.waitForTimeout(250)
  pn = await panel()
  check('a letter typed with the keyboard on an app goes to the field, and is searched for', pn.caret === 'field' && pn.field.has === 'up' && pn.ids === 'updates', JSON.stringify({ caret: pn.caret, has: pn.field.has, ids: pn.ids }))
  await A.appsAway(p)
  // (its icon is still picked, and a picked icon on the desk opens at the first click of a double-click: the
  // second, which lands beside the panel that the first let down, does not put it away again)
  const still = await p.evaluate(() => document.querySelector('[data-desk="apps"]').hasAttribute('data-picked'))
  await p.locator('[data-desk="apps"]').dblclick()
  await p.waitForTimeout(500)
  check('a double-click on its icon while the icon is still picked lets the panel down, and it stays down', still && (await p.locator(B).count()) === 1 && (await panel()).caret === 'field', JSON.stringify({ still }))

  // each opens, with one click, what it opened from the Bench; the panel goes as it does
  const opens = async (id) => {
    await A.fromApps(p, id)
    await p.waitForSelector(`.wf[data-app="${id}"][data-open]`, { timeout: 15000 })
    await p.waitForTimeout(900)
    return front()
  }
  got = await opens('portal')
  const empty = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="portal"]'); return { bar: w.querySelector('.ss-window__title')?.textContent, foot: w.querySelector('.portal__foot')?.textContent, things: w.querySelector('.portal__empty')?.children.length } })
  check('pressed with the pointer, Investor Portal opens from it, in front: the folder with nothing in it; Apps has gone', got.front === 'portal' && got.menu === 'Investor Portal' && got.open === 'portal' && got.panel === 0 && empty.bar === 'Investor Portal' && empty.foot === '0 items' && empty.things === 0, JSON.stringify({ got, empty }))
  await shut('portal')
  // (Updates, to a visitor, as its icon on the desk had it: with an update that is for everyone, its window opens,
  // and the way in is under its list. Only a folder with nothing in it that anyone may read lets Log In down at once)
  got = await opens('updates')
  const anyone = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="updates"]'); return { rows: [...w.querySelectorAll('.upd-row')].map((r) => r.dataset.state).join(' '), ways: [...w.querySelectorAll('.upd-note button')].map((b) => b.textContent.trim()).join(' | ') } })
  check('Updates opens from it for a visitor as it did from the desk: in front, the update that is for everyone to read and the rest locked, and Log In under them', got.front === 'updates' && got.menu === 'Updates' && got.open === 'updates' && got.panel === 0 && got.sheet === 0 && anyone.rows === 'open closed closed closed closed' && anyone.ways === 'Log In | Enquire about becoming an LP', JSON.stringify({ got, anyone }))
  await p.locator('.wf[data-app="updates"] .upd-note .v-btn').click()
  await p.waitForTimeout(400)
  const asked = await p.evaluate(() => ({ head: document.querySelector('.account__head')?.textContent, lead: document.querySelector('.account__lead')?.textContent }))
  check('and its Log In lets the sheet down, which says it is for Updates', asked.head === 'Log in to open Updates' && asked.lead === 'Updates is for Shrug’s LPs. Log in with your LP email.', JSON.stringify(asked))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  await shut('updates')

  // put away: by Escape, which gives the keyboard back; and by a press anywhere else, which presses nothing else
  await p.locator('[data-desk="apps"]').focus()
  await p.keyboard.press('Enter')
  await p.waitForSelector(B, { timeout: 8000 })
  await p.waitForTimeout(300)
  const byKey = (await panel()).caret
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  const given = await p.evaluate((B) => ({ panel: document.querySelectorAll(B).length, on: document.activeElement?.dataset?.desk ?? null, open: document.querySelectorAll('.wf[data-open]').length }), B)
  check('opened from the keyboard, with Return on its icon, the caret is in its field; Escape puts it away, and the keyboard is back on its icon', byKey === 'field' && given.panel === 0 && given.on === 'apps' && given.open === 0, JSON.stringify({ byKey, given }))
  await A.apps(p)
  const dockIcon = await box(p, '.dock [data-dock-app="notes"]')
  await p.mouse.click(dockIcon.x + dockIcon.w / 2, dockIcon.y + dockIcon.h / 2)
  await p.waitForTimeout(600)
  got = await front()
  check('a press anywhere else puts it away and does nothing more: pressed over an icon in the Dock, the panel goes and that app does not open', got.panel === 0 && got.open === '', JSON.stringify(got))
  check('put away, Apps is where it was, in the corner', (await bench(p)).corner && (await line(p)).corner === 'apps')

  // every way that led to the Bench leads to it: the Go menu, an address that names it by either name
  await p.locator('[data-menu-title="go"]').click()
  await p.waitForTimeout(250)
  const go = await p.evaluate(() => [...document.querySelectorAll('[data-menu="go"] [data-menu-item] .menu__label')].map((el) => el.textContent))
  await p.locator('[data-menu="go"] [data-menu-item]', { hasText: /^Apps$/ }).click()
  await p.waitForSelector(B, { timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(300)
  pn = await panel()
  check('the Go menu has Apps, after the one-pager, and it lets the panel down with the caret in its field', go.slice(-2).join(' | ') === 'One-pager | Apps' && !!pn && pn.caret === 'field', JSON.stringify({ go, caret: pn?.caret }))
  await A.appsAway(p)
  check('nothing went wrong on the way (Apps)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()
  for (const named of ['apps', 'bench', 'launchpad', 'Applications']) {
    t = await A.open(browser, { device: 'desktop', base: BASE, query: `still&empty&open=${named}` })
    p = t.page
    await p.waitForSelector(B, { timeout: 15000 }).catch(() => {})
    await p.waitForTimeout(500)
    pn = await panel()
    check(`an address that asks for “${named}” lets Apps down as the visit begins, with the caret in its field${named === 'bench' ? ': there is no Bench window' : ''}`, !!pn && pn.caret === 'field' && pn.windows === 0 && pn.ids === IN.join(' '), JSON.stringify(pn && { caret: pn.caret, windows: pn.windows, ids: pn.ids }))
    await t.ctx.close()
  }
  // the desk's dark appearance: the same glass, darkened, with white words
  t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  p = t.page
  await p.addInitScript(() => { try { localStorage.setItem('shrug:appearance.v1', 'dark') } catch {} })
  await p.goto(`${BASE}?still&empty&open=apps`, { waitUntil: 'load' })
  await p.waitForSelector(B, { timeout: 15000 })
  await p.waitForTimeout(500)
  pn = await panel()
  check('with the desk dark it is the same glass, darkened, and its words are white', /blur\(40px\)/.test(pn.glass) && /rgba\(34, 34, 38, 0\.6\)/.test(pn.ground) && /rgba\(255, 255, 255, 0\.94\)/.test(pn.ink) && pn.wide === 821, JSON.stringify({ glass: pn.glass, ground: pn.ground, ink: pn.ink }))
  check('nothing went wrong on the way (Apps, by its addresses and dark)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- Notepad (it was called Write until Dom's of 1 Dec, "Change Notion app name (Write) to Notepad". Dom, 30 Nov: "Make a blank app called Write (Notion logo)", and then "Add a Notion app with a simple
  // list of pages on the left (I will link to these later, just do templates for now)"; and on 1 Dec: "Match the
  // design of Notion exactly to the real product, and add this page alongside the current template ones"): on the
  // desk and not in the Dock; a list of pages down the left, and the one that is open beside it, set out to
  // Notion's own measures. The first page is Shrug's own, as tools/write-pages.mjs read it from Notion and saved
  // it; the pages after it are templates
  const FAQS = require('../../src/data/write-pages.json')[0]
  // (and after it, every page Shrug's Backend page in Notion links to, as the tool saved them: Dom, 3 Dec. The site
  //  reads those again each day, api/notepad-pages.js; the build these checks run has no such address, and keeps
  //  the saved ones. A page with no picture of its own has Notion's grey page for one in the list)
  const OWN = require('../../src/data/write-pages.json')
  const ROWS = [...OWN.map((page) => page.title), '[Memo]', '[List]', '[Checklist]', '[Notes]', '[Letter]']
  /** The names of Shrug's own pages that have these words, in their name or in what they say (whatever the case). */
  const ownWith = (q) => OWN.filter((page) => [page.title, ...page.blocks.flatMap((block) => (block.kind === 'bullets' ? block.items : block.kind === 'todos' ? block.items.map((item) => item.text) : 'text' in block ? [block.text] : []))].map((words) => (typeof words === 'string' ? words : words.map((run) => run.t).join(''))).join(' ').replace(/\s+/g, ' ').toLowerCase().includes(q)).map((page) => page.title)
  /** A line's words as the tool saved them, with nothing marked; and the runs of the page that are marked some way. */
  const plain = (words) => (typeof words === 'string' ? words : words.map((run) => run.t).join(''))
  const marked = (pick) => FAQS.blocks.flatMap((block) => (block.kind === 'bullets' ? block.items : [block.text])).flatMap((words) => (typeof words === 'string' ? [] : words.filter(pick)))
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForSelector('[data-desk="apps"]', { timeout: 20000 })
  await p.waitForTimeout(1200)
  const N = '.wf[data-app="notepad"]'
  // (in Apps since 2 Dec, and not on the desk: Dom, "Put Notepad within the Apps app")
  await A.apps(p)
  const mark = await p.evaluate(() => { const ids = [...document.querySelectorAll('.appsp__app')].map((i) => i.dataset.apps); const b = document.querySelector('.appsp__app[data-apps="notepad"]'); const paths = [...b.querySelectorAll('.appsp__icon svg.app-icon path')]; return { before: ids[ids.indexOf('notepad') - 1], after: ids[ids.indexOf('notepad') + 1], says: b.getAttribute('aria-label'), name: b.querySelector('.appsp__name').textContent, desk: document.querySelectorAll('[data-desk="notepad"]').length, tile: paths[paths.length - 2]?.getAttribute('fill'), ink: paths[paths.length - 1]?.getAttribute('fill'), drawn: (paths[paths.length - 1]?.getAttribute('d') ?? '').slice(0, 22), dock: document.querySelectorAll('.dock [data-dock-app="notepad"]').length } })
  // (Notion's mark, as the Simple Icons set publishes its outline: black, on a white tile)
  check('Notepad is in Apps, by its name between Investor Portal and the One-pager, under Notion’s mark: black on a white tile. It is not on the desk, nor in the Dock', mark.before === 'portal' && mark.after === 'one-pager' && mark.says === 'Notepad' && mark.name === 'Notepad' && mark.desk === 0 && mark.tile === '#fff' && mark.ink === '#111' && mark.drawn.startsWith('M4.459 4.208c.746.606') && mark.dock === 0, JSON.stringify(mark))
  await p.locator(A.inApps('notepad')).click()
  await p.waitForSelector(`${N}[data-open] .pg-row`, { timeout: 15000 })
  await p.waitForTimeout(800)
  /** The Notepad window: its list of pages (the open one starred), and the page beside it. */
  const pages = (p) => p.evaluate((N) => {
    const w = document.querySelector(N)
    const side = w.querySelector('nav.pg-side')
    const page = w.querySelector('article.pg')
    const rows = [...side.querySelectorAll('.pg-pages button.pg-row')]
    const icon = page.querySelector('.pg-icon')?.textContent ?? ''
    /** What something says to someone reading it: without what is only said aloud. */
    const says = (el) => { const copy = el.cloneNode(true); copy.querySelectorAll('.sr-only').forEach((s) => s.remove()); return copy.textContent }
    const out = w.querySelector('.pg-out')
    return { front: document.querySelector('.wf[data-active]')?.dataset.app, tab: document.title, menu: document.querySelector('.menubar__menu[data-strong] .menubar__title')?.textContent, win: !!w.querySelector('.pgwin'), side: side.getAttribute('aria-label'), left: side.getBoundingClientRect().right <= page.getBoundingClientRect().left + 1, space: `${side.querySelector('.pg-space__name')?.textContent}:${side.querySelectorAll('.pg-space :is(button, a, [tabindex], [role])').length}`, field: `${side.querySelector('.pg-search input')?.type}:${side.querySelector('.pg-search input')?.getAttribute('aria-label')}:${side.querySelector('.pg-search input')?.placeholder}`, heading: side.querySelector('.pg-label')?.textContent, rows: rows.map((r) => `${r.querySelector('.pg-row__name').textContent}${r.getAttribute('aria-current') === 'page' ? '*' : ''}`), pictures: rows.every((r) => r.querySelector('.pg-row__icon')?.textContent.trim().length > 0 || !!r.querySelector('.pg-row__icon svg.pg-glyph')), none: side.querySelector('.pg-none')?.textContent.trim() ?? null, said: side.querySelector('.pg-none')?.getAttribute('role') ?? null, crumb: w.querySelector('.pg-crumb__name')?.textContent, crumbIcon: w.querySelector('.pg-crumb__icon')?.textContent, named: page.getAttribute('aria-label'), icon, title: page.querySelector('h1.pg-title')?.textContent, lines: [...page.querySelectorAll('.pg-h, .pg-p:not([data-empty]), .pg-quote, .pg-list li, .pg-todos li')].map((el) => says(el).trim()), blocks: [...page.querySelectorAll('.pg-blocks > *')].map((el) => (el.matches('.pg-list') ? [...el.querySelectorAll('li')].map(says) : el.matches('.pg-p') ? says(el) : `(a ${el.className})`)), bold: [...page.querySelectorAll('.pg-blocks strong')].map((el) => `${el.textContent}:${getComputedStyle(el).fontWeight}`), italic: [...page.querySelectorAll('.pg-blocks em')].map((el) => `${el.textContent}:${getComputedStyle(el).fontStyle}`), leads: [...page.querySelectorAll('.pg-blocks a')].map((a) => ({ t: says(a), to: a.getAttribute('href'), tab: a.target, rel: a.rel, aloud: a.querySelector('.sr-only')?.textContent ?? '' })), out: out ? { to: out.getAttribute('href'), tab: out.target, rel: out.rel, says: says(out), aloud: out.querySelector('.sr-only')?.textContent ?? '' } : null, rest: page.querySelector('.pg-page').innerText.replace(icon, '').replace(/\[[^\[\]]*\]/g, '').trim(), boxes: [...page.querySelectorAll('.pg-todos .pg-box')].map((b) => b.getAttribute('aria-label')).join(' | '), typed: w.querySelectorAll('input, textarea, select, [contenteditable]').length, links: w.querySelectorAll('a').length, go: [...w.querySelectorAll('a')].every((a) => /^https?:\/\/\S+$/.test(a.getAttribute('href') ?? '')) }
  }, N)
  let pg = await pages(p)
  check('opened, it is a window in front, named Notepad in the menu bar and in the tab', pg.front === 'notepad' && pg.win && pg.menu === 'Notepad' && /^Notepad · /.test(pg.tab), JSON.stringify({ front: pg.front, menu: pg.menu, tab: pg.tab }))
  check('down its left, under Shrug’s name (a name: there is nothing there to press) and a row to search from, is the list of pages: FAQs, which is Shrug’s own, and after it the templates Memo, List, Checklist, Notes and Letter, each with its small picture', pg.side === 'Pages' && pg.left && pg.space === 'Shrug:0' && pg.field === 'text:Search the pages:Search' && pg.heading === 'Pages' && pg.rows.map((r) => r.replace('*', '')).join(' | ') === ROWS.join(' | ') && pg.pictures && pg.none === null, JSON.stringify({ side: pg.side, left: pg.left, space: pg.space, field: pg.field, heading: pg.heading, rows: pg.rows, pictures: pg.pictures, none: pg.none }))
  check('the first of them, Shrug’s own, is open beside the list: marked in it as the one that is open, named in the window’s bar beside its picture, and its picture and its title over what it says', pg.rows.join(' | ') === [`${ROWS[0]}*`, ...ROWS.slice(1)].join(' | ') && FAQS.title === 'FAQs' && pg.crumb === 'FAQs' && pg.crumbIcon === FAQS.icon && pg.named === 'FAQs' && pg.icon === FAQS.icon && pg.title === 'FAQs', JSON.stringify({ rows: pg.rows, crumb: pg.crumb, crumbIcon: pg.crumbIcon, icon: pg.icon, title: pg.title }))
  // what the page says: every block the tool saved, as it saved it
  // (a line broken in the middle of a sentence, as text pasted into Notion from a document is, runs on here: the
  // page sets its own lines. A break after a sentence's end, and a line left empty, are the writer's, and are kept)
  const runOn = (words) => (typeof words === 'string' ? [{ t: words }] : words).map((run) => run.t.replace(/([^.?!:;\n])\n(?=\S)/g, '$1 ')).join('')
  const saved = FAQS.blocks.map((block) => (block.kind === 'bullets' ? block.items.map(runOn) : block.kind === 'text' ? runOn(block.text) : `(a ${block.kind})`))
  const asSaved = FAQS.blocks.flatMap((block) => (block.kind === 'bullets' ? block.items.map(plain) : block.kind === 'text' ? [plain(block.text)] : []))
  const flat = (blocks) => blocks.flat().filter((b) => typeof b === 'string')
  check('what it says is what the page says in Notion, as the tool saved it (src/data/write-pages.json): every block in the page’s own order, a line of words for a line of words and a list for a list, word for word. A line left empty there is left empty here, and a line that ends with its sentence ends here; a line broken in the middle of a sentence runs on, with a space where the break was', saved.length > 0 && JSON.stringify(pg.blocks) === JSON.stringify(saved) && pg.blocks[0] === 'Why is it called Shrug V? ' && pg.blocks.some((b) => Array.isArray(b)) && pg.blocks.some((b) => b === '') && pg.blocks.some((b) => typeof b === 'string' && b.includes('\n')) && asSaved.some((b) => /[^.?!:;\n]\n\S/.test(b)) && !flat(pg.blocks).some((b) => /[^.?!:;\n]\n\S/.test(b)) && flat(pg.blocks).map((b) => b.replace(/\s+/g, ' ')).join('|') === asSaved.map((b) => b.replace(/\s+/g, ' ')).join('|'), JSON.stringify({ shown: pg.blocks.length, saved: saved.length, first: pg.blocks[0], differs: pg.blocks.findIndex((b, i) => JSON.stringify(b) !== JSON.stringify(saved[i])), kept: flat(pg.blocks).filter((b) => b.includes('\n')).length, ranOn: asSaved.filter((b) => /[^.?!:;\n]\n\S/.test(b)).length }))
  const [bold, italic, leads] = [marked((run) => run.b), marked((run) => run.i), marked((run) => run.to)]
  check('what is bold there is bold here (each question, in Notion’s own semibold), what is italic is italic, and the words that lead somewhere lead where they lead there, each in a tab of its own and said to', bold.length > 0 && pg.bold.join(' | ') === bold.map((run) => `${run.t}:600`).join(' | ') && italic.length > 0 && pg.italic.join(' | ') === italic.map((run) => `${run.t}:italic`).join(' | ') && leads.length > 0 && JSON.stringify(pg.leads.map((a) => [a.t, a.to])) === JSON.stringify(leads.map((run) => [run.t, run.to])) && pg.leads.every((a) => a.tab === '_blank' && /noopener/.test(a.rel) && a.aloud === ', opens in a new tab'), JSON.stringify({ bold: pg.bold.length, italic: pg.italic, leads: pg.leads }))
  check('the way to where the page is kept is at the right of the bar: Open in Notion, to the address it is published at, in a tab of its own; and every link in the window has somewhere to go', pg.out?.to === FAQS.link && /^https:\/\/\S+\.notion\.site\/\S+$/.test(FAQS.link) && pg.out.says === 'Open in Notion' && pg.out.tab === '_blank' && /noopener/.test(pg.out.rel) && pg.out.aloud === ', opens in a new tab' && pg.links === leads.length + 1 && pg.go, JSON.stringify({ out: pg.out, links: pg.links, go: pg.go }))
  // Notion's own measures, as they were read off the page Notion publishes and out of Notion's own code for its
  // sidebar (src/styles/desk/pages.css says which is which)
  const set = await p.evaluate((N) => {
    const w = document.querySelector(N)
    const of = (sel) => w.querySelector(sel)
    const cs = (sel) => getComputedStyle(of(sel))
    const box = (sel) => of(sel).getBoundingClientRect()
    const [pane, col, bar] = [of('article.pg'), box('.pg-col'), box('.ss-window__main > .ss-window__bar')]
    const row = of('.pg-pages .pg-row:not([aria-current])')
    return { side: `${Math.round(box('.ss-window__side').width)} ${cs('.ss-window__side').backgroundColor}`, head: `${Math.round(box('.pg-space').height)} ${cs('.pg-space__name').fontSize} ${cs('.pg-space__name').fontWeight}`, row: `${Math.round(row.getBoundingClientRect().height)} ${Math.round(row.getBoundingClientRect().width)} ${getComputedStyle(row).borderRadius} ${getComputedStyle(row).fontSize} ${getComputedStyle(row).fontWeight} ${getComputedStyle(row).color}`, open: `${cs('.pg-row[aria-current]').color} ${cs('.pg-row[aria-current]').backgroundColor}`, bar: `${Math.round(bar.height)} ${cs('.ss-window__main > .ss-window__bar').backgroundColor} ${cs('.ss-window__main > .ss-window__bar').borderBottomWidth}`, crumb: `${cs('.pg-crumb__name').fontSize} ${cs('.pg-crumb__name').fontWeight} ${Math.round(box('.pg-crumb').left - bar.left)}`, room: pane.clientWidth, col: Math.round(col.width), either: `${Math.round(col.left - pane.getBoundingClientRect().left)} ${Math.round(pane.getBoundingClientRect().left + pane.clientWidth - col.right)}`, icon: `${Math.round(box('.pg-icon').width)} ${Math.round(box('.pg-icon').height)} ${Math.round(box('.pg-icon').top - bar.bottom)} ${Math.round(box('.pg-icon').left - col.left)}`, title: `${cs('.pg-title').fontSize} ${cs('.pg-title').fontWeight} ${cs('.pg-title').lineHeight} ${Math.round(box('.pg-title').top - box('.pg-icon').bottom)}`, line: `${cs('.pg-p').fontSize} ${cs('.pg-p').lineHeight} ${Math.round(box('.pg-p').height)} ${cs('.pg-p').paddingLeft} ${Math.round(box('.pg-p').top - box('.pg-title').bottom)}`, list: [...w.querySelectorAll('.pg-list')[0].querySelectorAll('li')].slice(0, 3).map((li) => Math.round(li.getBoundingClientRect().top)).map((y, i, all) => (i ? y - all[i - 1] : 0)).join(' '), ink: `${cs('.pg-title').color} ${cs('.pg-p').color} ${cs('.pgwin__body').backgroundColor}`, family: cs('.pg-p').fontFamily.split(',')[0], lead: `${cs('.pg-link__words').opacity} ${cs('.pg-link__words').textDecorationLine} ${cs('.pg-link__words').color}` }
  }, N)
  check('it is set out to Notion’s own measures. The sidebar is 240 across on Notion’s pale ground, headed by a name 32 tall in 14 medium; a page’s row in it is 30 tall and 224 across with its corners 6, its name 14 and medium in Notion’s grey, and the open one’s is in its ink on its hover', set.side === '240 rgb(249, 248, 247)' && set.head === '32 14px 500' && set.row === '30 224 6px 14px 500 rgb(95, 94, 89)' && set.open === 'rgb(44, 44, 43) rgba(33, 27, 23, 0.05)', JSON.stringify({ side: set.side, head: set.head, row: set.row, open: set.open }))
  check('the bar over the page is 44 tall, the page’s own white with no rule under it, and the page’s name in it is 14, 12 in from its left', set.bar === '44 rgb(255, 255, 255) 0px' && set.crumb === '14px 400 12', JSON.stringify({ bar: set.bar, crumb: set.crumb }))
  check('the page’s column is 720 across where there is room for it, and never less than 96 from either side; its picture is 78 square, 96 under the bar and 8 in; its title 40 and bold on 48, 12 under the picture; a line of words 16 on 24 with 8 round it, so 40 tall, the first of them 16 under the title; a list’s lines 30 apart; words that lead somewhere the same ink let through seven tenths, over a line; all in Notion’s ink on white, in the type Notion asks for', set.lead === '0.7 underline rgb(44, 44, 43)' && set.col === Math.min(720, set.room - 192) && set.either.split(' ').every((n) => Number(n) >= 96) && set.icon === '78 78 96 8' && set.title === '40px 700 48px 12' && set.line === '16px 24px 40 8px 16' && set.list === '0 30 30' && set.ink === 'rgb(44, 44, 43) rgb(44, 44, 43) rgb(255, 255, 255)' && set.family === 'ui-sans-serif', JSON.stringify(set))
  // the keyboard: from the search, down the list
  await p.locator(`${N} .pg-search input`).focus()
  const at = () => p.evaluate(() => `${document.activeElement?.className}:${document.activeElement?.querySelector?.('.pg-row__name')?.textContent ?? ''}`)
  await p.keyboard.press('Tab')
  const tabbed = [await at()]
  await p.keyboard.press('Tab')
  tabbed.push(await at())
  await p.keyboard.press('Enter')
  await p.waitForTimeout(300)
  pg = await pages(p)
  check('the list is reached from the keyboard: Tab goes from the search to the first page’s row and on down the list, and Return opens the page it is on', tabbed.join(' | ') === `pg-row:FAQs | pg-row:${ROWS[1]}` && pg.title === ROWS[1] && pg.rows.filter((r) => r.endsWith('*')).join() === `${ROWS[1]}*`, JSON.stringify({ tabbed, title: pg.title }))
  // every template in turn: choosing it shows it and marks it, and all that it says is still to be written
  const each = []
  for (const name of ['[List]', '[Checklist]', '[Notes]', '[Letter]', '[Memo]']) {
    await p.locator(`${N} .pg-row`, { hasText: name }).click()
    await p.waitForTimeout(300)
    const one = await pages(p)
    each.push({ name, shown: one.title === name && one.crumb === name && one.named === name, marked: one.rows.filter((r) => r.endsWith('*')).join() === `${name}*`, lines: one.lines.length, template: /^\[[^\[\]]+\]$/.test(one.title ?? '') && one.lines.length > 0 && one.lines.every((l) => /^\[[^\[\]]+\]$/.test(l)) && one.rest === '', boxes: one.boxes, links: one.links, out: one.out })
  }
  pg = await pages(p)
  await p.locator(`${N} .pg-row`, { hasText: 'FAQs' }).click()
  await p.waitForTimeout(300)
  const back = await pages(p)
  check('choosing another page shows it in the first one’s place, and marks it, and no other, as the one that is open; and Shrug’s own comes back the same way', each.every((one) => one.shown && one.marked) && back.title === 'FAQs' && back.crumb === 'FAQs' && back.rows.filter((r) => r.endsWith('*')).join() === 'FAQs*' && JSON.stringify(back.blocks) === JSON.stringify(saved), JSON.stringify(each))
  check('the pages after Shrug’s own are templates: the name of each and every line of it is in square brackets, still to be written', each.every((one) => one.template), JSON.stringify(each))
  check('a checklist’s boxes say which are done; nothing in the window is typed into but the search; and a template is kept nowhere and leads nowhere: with one open there is no link in the window', each.find((one) => one.name === '[Checklist]').boxes === 'Done | To do | To do' && pg.typed === 1 && each.every((one) => one.links === 0 && one.out === null), JSON.stringify({ boxes: each.find((one) => one.name === '[Checklist]').boxes, typed: pg.typed, links: each.map((one) => one.links) }))
  // the search: by a page's name, and by what it says
  await p.locator(`${N} .pg-row`, { hasText: '[Checklist]' }).click()
  await p.locator(`${N} .pg-search input`).fill('letter')
  await p.waitForTimeout(300)
  pg = await pages(p)
  check('the search row narrows the list to the pages that have what is typed, in a name or in a word (Shrug’s page has a newsletter in it); the page that is open stays open', pg.rows.join(' | ') === [...ownWith('letter'), '[Letter]'].join(' | ') && ownWith('letter')[0] === 'FAQs' && pg.title === '[Checklist]' && pg.none === null, JSON.stringify({ rows: pg.rows, title: pg.title }))
  await p.locator(`${N} .pg-search input`).fill('  SECTION ')
  await p.waitForTimeout(300)
  pg = await pages(p)
  check('it looks in what a page says as well as its name, whatever the case and the spaces about it', pg.rows.join(' | ') === [...ownWith('section'), '[Notes]'].join(' | ') && ownWith('section')[0] === 'FAQs', pg.rows.join(' | '))
  await p.locator(`${N} .pg-search input`).fill('built up a strong reputation')
  await p.waitForTimeout(300)
  pg = await pages(p)
  check('and across a line that breaks in the middle of a sentence, as some of the lines of Shrug’s page do: the break is read as a space', pg.rows.join(' | ') === 'FAQs' && FAQS.blocks.some((block) => block.kind === 'text' && plain(block.text).includes('built up a\nstrong reputation')), pg.rows.join(' | '))
  await p.locator(`${N} .pg-search input`).fill('zebra')
  await p.waitForTimeout(300)
  pg = await pages(p)
  check('when nothing matches, the list is empty and says so, to be heard too: No pages for “zebra”', pg.rows.length === 0 && pg.none === 'No pages for “zebra”' && pg.said === 'status' && pg.title === '[Checklist]', JSON.stringify({ rows: pg.rows, none: pg.none, said: pg.said }))
  await p.locator(`${N} .pg-search input`).fill('')
  await p.waitForTimeout(300)
  pg = await pages(p)
  check('cleared, the list is whole again, with the open page marked in it', pg.rows.join(' | ') === ROWS.map((name) => (name === '[Checklist]' ? `${name}*` : name)).join(' | ') && pg.none === null, pg.rows.join(' | '))
  // dark: the desk's appearance is kept in the browser, so it is set there and the window opened again. Its greys
  // are Notion's own, but for the two that are too pale to read on Notion's grounds (a section's label, and in
  // the light a to-do that is done): how well each reads is worked out here as axe works it out
  await p.evaluate(() => localStorage.setItem('shrug:appearance.v1', 'dark'))
  await p.goto(`${BASE}?still&empty&open=notepad`, { waitUntil: 'load' })
  await p.waitForSelector(`${N}[data-open] .pg-row`, { timeout: 20000 })
  await p.waitForTimeout(800)
  const reads = (p) => p.evaluate((N) => {
    const w = document.querySelector(N)
    const rgb = (c) => c.match(/[\d.]+/g).map(Number)
    const lum = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
    /** How well one colour reads on another, the first let through as much as it is (a link here is seven tenths there). */
    const ratio = (ink, ground, through = 1) => { const [a, b] = [rgb(ink).slice(0, 3).map((v, i) => v * through + rgb(ground)[i] * (1 - through)), rgb(ground)].map(lum).sort((x, y) => y - x); return Math.round(((a + 0.05) / (b + 0.05)) * 100) / 100 }
    const cs = (sel) => (w.querySelector(sel) ? getComputedStyle(w.querySelector(sel)) : null)
    const [side, page] = [cs('.ss-window__side').backgroundColor, cs('.pgwin__body').backgroundColor]
    return { theme: document.querySelector('.os').dataset.theme, side, page, bar: cs('.ss-window__main > .ss-window__bar').backgroundColor, ink: cs('.pg-title').color, label: ratio(cs('.pg-label').color, side), row: ratio(cs('.pg-pages .pg-row:not([aria-current])').color, side), search: ratio(getComputedStyle(w.querySelector('.pg-search input'), '::placeholder').color, side), words: ratio(cs('.pg-title').color, page), lead: cs('.pg-link__words') ? ratio(cs('.pg-link__words').color, page, Number(cs('.pg-link__words').opacity)) : null, done: cs('.pg-todos li[data-done] > span:last-child') ? ratio(cs('.pg-todos li[data-done] > span:last-child').color, page) : null }
  }, N)
  const dark = await reads(p)
  await p.locator(`${N} .pg-row`, { hasText: '[Checklist]' }).click()
  await p.waitForTimeout(300)
  const darkDone = (await reads(p)).done
  check('with the desk dark it is Notion’s own dark: the page and the bar over it on #191919, the sidebar on #202020, the words Notion’s pale ink; and every grey in it reads at 4.5 to 1 and over on its ground (a section’s label, a row, the search’s own word, a link, a to-do that is done)', dark.theme === 'dark' && dark.page === 'rgb(25, 25, 25)' && dark.bar === 'rgb(25, 25, 25)' && dark.side === 'rgb(32, 32, 32)' && dark.ink === 'rgb(240, 239, 237)' && [dark.label, dark.row, dark.search, dark.words, dark.lead, darkDone].every((n) => n >= 4.5), JSON.stringify({ ...dark, done: darkDone }))
  check('nothing went wrong on the way (Notepad)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- Write (Dom, 1 Dec: "New app called Write which is the actual mac app 'Pages' to contain Essays, change the
  // background app colour to blue"). On the desk beside Notepad, under Pages' icon on blue. Its window is Pages'
  // own, as Apple's Pages User Guide for Mac draws it: the toolbar across its head, a white US Letter page on
  // Pages' grey with real page breaks, the Format sidebar at its right, the word count at its foot. Shrug has
  // supplied no essays yet, so it opens on a blank document a visitor can really write in, kept in their browser
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForSelector('[data-desk="apps"]', { timeout: 20000 })
  await p.waitForTimeout(1000)
  const WR = '.wf[data-app="write"]'
  // (out on the desk again since 7 Dec, the last of the line: Dom, "Write should be on the desktop". It was in Apps
  // from 2 Dec, "Move Write app to inside the Apps folder")
  const pen = await p.evaluate(() => { const ids = [...document.querySelectorAll('.desk .desk__item')].map((i) => i.dataset.desk); const b = document.querySelector('[data-desk="write"]'); const svg = b.querySelector('.desk__icon svg.app-icon'); return { before: ids[ids.indexOf('write') - 1], last: ids[ids.length - 1], says: b.getAttribute('aria-label'), name: b.querySelector('.desk__name').textContent, ground: [...svg.querySelectorAll('linearGradient')][0] ? [...[...svg.querySelectorAll('linearGradient')][0].querySelectorAll('stop')].map((s) => s.getAttribute('stop-color')).join(' ') : null, pen: svg.querySelectorAll('path[data-pen]').length, line: svg.querySelectorAll('rect[data-line]').length, pictures: svg.querySelectorAll('image').length, dock: document.querySelectorAll('.dock [data-dock-app="write"]').length } })
  check('Write is out on the desk, the last of the line, after Figma (which came after Netflix on 8 Dec), under Pages’ icon as macOS draws it now, a pen laid over the line it has drawn, on a blue ground where Pages’ is orange; it is drawn here and is no picture from a file, and it is not in the Dock', pen.before === 'figma' && pen.last === 'write' && pen.says === 'Write, desktop icon' && pen.name === 'Write' && pen.ground === '#2f8dff #0a3db8' && pen.pen === 1 && pen.line === 1 && pen.pictures === 0 && pen.dock === 0, JSON.stringify(pen))
  await A.apps(p)
  const tucked = await p.evaluate(() => [...document.querySelectorAll('.appsp__app')].map((i) => i.dataset.apps))
  check('and it is not in Apps', tucked.length === 8 && !tucked.includes('write'), tucked.join(' '))
  await A.appsAway(p)
  await A.fromApps(p, 'write')
  // (with an essay in its list, the Manifesto, it opens on the list: Dom, 2 Dec. A blank document is begun there)
  await p.waitForSelector(`${WR}[data-open] .wr-list`, { timeout: 15000 })
  await p.waitForTimeout(900)
  /** Write's window: how it is named, its toolbar, its page, its sidebar, its word count, and where the caret is. */
  const write = () => p.evaluate((WR) => {
    const w = document.querySelector(WR)
    const box = (el) => { const r = el?.getBoundingClientRect(); return r ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : null }
    const o = w.getBoundingClientRect()
    const tools = [...w.querySelectorAll('.wr-tools .wr-tool')]
    const text = w.querySelector('.wr-text')
    const doc = w.querySelector('.wr-doc')
    const zoom = doc ? doc.getBoundingClientRect().width / 612 : 0
    const sheets = [...w.querySelectorAll('.wr-sheet')].map((s) => s.getBoundingClientRect())
    const lines = text ? [...text.querySelectorAll('p')].flatMap((el) => { const range = document.createRange(); range.selectNodeContents(el); return [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0) }) : []
    const side = w.querySelector('.wr-side')
    return {
      front: document.querySelector('.wf[data-active]')?.dataset.app, tab: document.title, menu: document.querySelector('.menubar__menu[data-strong] .menubar__title')?.textContent, menus: [...document.querySelectorAll('.menubar [data-menu-title]')].map((b) => b.dataset.menuTitle).join(' '),
      name: w.querySelector('.wr-name')?.textContent.trim() ?? null, bar: Math.round(w.querySelector('.ss-window__bar').getBoundingClientRect().height), barGround: getComputedStyle(w.querySelector('.ss-window__bar')).backgroundColor, lights: Math.round(w.querySelector('.wf__lights .wf__light').getBoundingClientRect().top + w.querySelector('.wf__lights .wf__light').getBoundingClientRect().height / 2 - o.top),
      tools: tools.map((b) => `${b.querySelector('.wr-tool__name').textContent.trim()}${b.getAttribute('aria-disabled') === 'true' ? '-' : ''}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`).join(' | '), glyphs: tools.every((b) => !!b.querySelector('.wr-tool__glyph svg, .wr-tool__glyph select')), named: tools.every((b) => { const g = b.querySelector('.wr-tool__glyph').getBoundingClientRect(); const n = b.querySelector('.wr-tool__name').getBoundingClientRect(); return n.top >= g.bottom - 1 && getComputedStyle(b.querySelector('.wr-tool__name')).fontSize === '11px' }), zoomed: w.querySelector('.wr-zoom')?.value ?? null,
      ground: getComputedStyle(w.querySelector('.wr-canvas') ?? w).backgroundColor, bodyGround: getComputedStyle(w.querySelector('.wrwin__body')).backgroundColor, pages: sheets.length, sheet: sheets[0] ? { w: Math.round(sheets[0].width / zoom), h: Math.round(sheets[0].height / zoom), white: getComputedStyle(w.querySelector('.wr-sheet')).backgroundColor } : null, gap: sheets[1] ? Math.round((sheets[1].top - sheets[0].bottom) / zoom) : null, zoom: Math.round(zoom * 100),
      margins: text && sheets[0] ? { left: Math.round((text.getBoundingClientRect().left - sheets[0].left) / zoom), top: Math.round((text.getBoundingClientRect().top - sheets[0].top) / zoom), wide: Math.round(text.getBoundingClientRect().width / zoom) } : null,
      // (every line of words, and where it lies on its page: none is in the margin at a page's head or foot, nor between two pages)
      lines: lines.length, astray: lines.filter((r) => !sheets.some((s) => r.top >= s.top + 72 * zoom - 2 && r.bottom <= s.bottom - 72 * zoom + 2)).length, onPages: [...new Set(lines.map((r) => sheets.findIndex((s) => r.top >= s.top && r.bottom <= s.bottom) + 1))].join(' '),
      role: text?.getAttribute('role'), editable: text?.isContentEditable ?? null, says: text?.getAttribute('aria-label'), caret: document.activeElement === text, html: text?.innerHTML ?? null, words: text?.innerText.trim() ?? null,
      blocks: text ? [...text.children].map((el) => (el.hasAttribute('data-break') ? 'break' : `${el.getAttribute('data-style')}${el.getAttribute('data-align') ? '/' + el.getAttribute('data-align') : ''}${el.getAttribute('data-size') ? '@' + el.getAttribute('data-size') : ''}`)).join(' ') : null,
      first: text?.firstElementChild ? { size: getComputedStyle(text.firstElementChild).fontSize, weight: getComputedStyle(text.firstElementChild).fontWeight, align: getComputedStyle(text.firstElementChild).textAlign, face: getComputedStyle(text.firstElementChild).fontFamily.split(',')[0].replace(/"/g, '') } : null,
      side: side ? { says: side.getAttribute('aria-label'), head: side.querySelector('.wr-side__head').textContent, wide: Math.round(side.getBoundingClientRect().width), right: Math.round(o.right - side.getBoundingClientRect().right), style: side.querySelector('.wr-style')?.getAttribute('aria-label') ?? null, tabs: [...side.querySelectorAll('.wr-tabs__tab')].map((el) => `${el.textContent.trim()}${el.getAttribute('aria-current') ? '*' : ''}${el.getAttribute('aria-disabled') === 'true' ? '-' : ''}`).join(' | '), size: side.querySelector('[data-size-field]')?.value ?? null, marks: [...side.querySelectorAll('.wr-seg--marks .wr-seg__key')].map((el) => `${el.getAttribute('aria-label')}${el.getAttribute('aria-pressed') === 'true' ? '*' : ''}`).join(' | '), aligns: [...side.querySelectorAll('.wr-seg--align .wr-seg__key')].map((el) => `${el.getAttribute('aria-label')}${el.getAttribute('aria-pressed') === 'true' ? '*' : ''}`).join(' | '), off: [...side.querySelectorAll('[aria-disabled="true"]')].map((el) => el.getAttribute('aria-label') ?? el.textContent.trim()).join(' | '), facts: [...side.querySelectorAll('.wr-facts dt')].map((el) => `${el.textContent}: ${el.nextElementSibling.textContent}`).join(' | ') } : null,
      count: w.querySelector('[data-count]')?.innerText.replace(/\s+/g, ' ').trim() ?? null, countAt: (() => { const c = box(w.querySelector('[data-count]')); const g = box(w.querySelector('.wr-canvas')); return c && g ? { middle: Math.abs(c.x + c.w / 2 - (g.x + g.w / 2)) <= 12, foot: g.y + g.h - (c.y + c.h) } : null })(),
      // (an essay is a tile with nothing written under it, named by its title and who wrote it: it is listed here [by that name])
      list: w.querySelector('.wr-list') ? [...w.querySelectorAll('.wr-shelf')].map((s) => `${s.getAttribute('aria-label')}: ${[...s.querySelectorAll('.wr-file, .wr-essay__open')].map((f) => (f.classList.contains('wr-essay__open') ? `[${f.getAttribute('aria-label')}]` : `${f.querySelector('.wr-file__name').textContent}${f.querySelector('.wr-file__date') ? ' (' + f.querySelector('.wr-file__date').textContent + ')' : ''}`)).join(', ')}`).join(' / ') : null,
    }
  }, WR)
  let wr = await write()
  // (this screen's bar is another than a document's: its lights were a document's 13 down it, and its name 19)
  const headed = await p.evaluate((WR) => { const w = document.querySelector(WR); const mid = (s) => { const r = w.querySelector(s).getBoundingClientRect(); return r.top + r.height / 2 - w.getBoundingClientRect().top }; return { lights: mid('.wf__lights .wf__light'), name: mid('.wr-name') } }, WR)
  check('on the list, the window’s three lights and its name are on one line', Math.abs(headed.lights - headed.name) <= 1, JSON.stringify(headed))
  // (Dom, 2 Dec: "Improve the display of Essays inside the write app (5 essays across, similar design to the books app
  // 'catalog' without the title". Until then an essay was a small page over its title and its date, beside New Document)
  check('opened, it is on the list of documents: under “Essays”, the Manifesto as a tile named “Tech Cultural Infrastructure, by Niv”; and under that, New Document', wr.front === 'write' && wr.list === 'Essays: [Tech Cultural Infrastructure, by Niv] / New: New Document', JSON.stringify({ front: wr.front, list: wr.list }))
  /** The catalog of essays: its tiles, how wide each is against the row, what is written in a tile apart from its page, and whether its page is drawn whole and sharp. */
  const catalog = () => p.evaluate((WR) => { const w = document.querySelector(WR); const ul = w.querySelector('.wr-catalog'); if (!ul) return null; const row = ul.getBoundingClientRect(); const cols = getComputedStyle(ul).gridTemplateColumns.split(' ').length; return { cols, row: Math.round(row.width), tiles: [...ul.querySelectorAll('li')].map((li) => { const tile = li.querySelector('.wr-essay'); const r = tile.getBoundingClientRect(); const page = tile.querySelector('.wr-essay__page'); const open = tile.querySelector('.wr-essay__open'); const head = page.querySelector('[data-style="title"]'); return { wide: Math.round(r.width), tall: Math.round(r.height), left: Math.round(r.left - row.left), named: open?.getAttribute('aria-label') ?? null, tip: open?.getAttribute('title') ?? null, written: [...li.querySelectorAll('*')].filter((el) => !el.closest('.wr-essay__page') && el.childElementCount === 0 && el.textContent.trim()).length, under: li.getBoundingClientRect().bottom - r.bottom, head: head?.textContent ?? null, headSize: head ? Math.round(head.getBoundingClientRect().height) : 0, zoom: Number(getComputedStyle(page).zoom), whole: Math.abs(page.getBoundingClientRect().width - r.width) <= 2, ground: getComputedStyle(tile).backgroundColor, round: getComputedStyle(tile).borderTopLeftRadius } }) } }, WR)
  let cat = await catalog()
  check('the essays are a catalog, as Read’s is: five to a row at the window’s usual size, each tile its first page, large (some 200 across), white, rounded as a cover, its page drawn whole to the tile’s width, with nothing written under it', !!cat && cat.cols === 5 && cat.tiles.length === 1 && cat.tiles[0].wide >= 196 && Math.abs(cat.tiles[0].tall / cat.tiles[0].wide - 792 / 612) < 0.02 && cat.tiles[0].written === 0 && cat.tiles[0].under <= 1 && cat.tiles[0].whole && cat.tiles[0].head === 'Tech Cultural Infrastructure' && cat.tiles[0].ground === 'rgb(255, 255, 255)' && cat.tiles[0].round === '6px', JSON.stringify(cat))
  check('one essay is one tile at the head of a row made for five, not stretched across it', !!cat && cat.tiles[0].left === 0 && cat.tiles[0].wide < cat.row / 4, JSON.stringify(cat))
  check('a tile is named for a screen reader by its title and who wrote it, and shows its title under the pointer', !!cat && cat.tiles[0].named === 'Tech Cultural Infrastructure, by Niv' && cat.tiles[0].tip === 'Tech Cultural Infrastructure', JSON.stringify(cat?.tiles[0]))
  await p.locator(`${WR} .wr-file[data-file="new"]`).click()
  await p.waitForSelector(`${WR} .wr-text`, { timeout: 8000 })
  await p.waitForTimeout(900)
  wr = await write()
  check('it is a window in front, named Write in the menu bar and in the tab, with a File menu as Pages has; New Document there begins a new blank document, “Untitled”, with the caret on its page', wr.front === 'write' && wr.menu === 'Write' && /^Write · /.test(wr.tab) && wr.menus === 'mark app file go window' && wr.name === 'Untitled' && wr.list === null && wr.role === 'textbox' && wr.editable && wr.says === 'Untitled, the document' && wr.caret && wr.words === '', JSON.stringify({ front: wr.front, menu: wr.menu, tab: wr.tab, menus: wr.menus, name: wr.name, caret: wr.caret }))
  // (Pages' own measures, read off the pictures in Apple's Pages User Guide for Mac: styles/desk/essays.css says which)
  check('its head is Pages’ own: 70 tall on Pages’ pale grey, the lights 13 down it, and the toolbar’s buttons each under its glyph with its name set 11, in one row: View, Zoom, Add Page, Insert, Table, Chart, Text, Shape, Media, Comment, Share, Format and Document. What this page cannot do (a table, a chart, a text box, a shape, a picture, a comment, sharing) is dim and says it is unavailable, and Format is on', wr.bar === 70 && wr.barGround === 'rgb(249, 249, 249)' && wr.lights === 13 && wr.tools === 'View | Zoom | Add Page | Insert | Table- | Chart- | Text- | Shape- | Media- | Comment- | Share- | Format* | Document' && wr.glyphs && wr.named, JSON.stringify({ bar: wr.bar, ground: wr.barGround, lights: wr.lights, tools: wr.tools, glyphs: wr.glyphs, named: wr.named }))
  // The toolbar spaced as Pages' own (Dom, 3 Dec: "Improve the spacing here to match", his Pages beside ours). Measured
  // from the window's top left, as his picture was (its pixels halved): the lights and the document's name 13 down,
  // the glyphs 39 and the names 60, the band's foot at 70; View's glyph 28 in; and the buttons one row, every
  // neighbour as far from the next, from the band's left inset to its right (12 each), never closer than Pages' 20
  // between one name and the next; Zoom's box 61 by 20, outlined, rounded 5 and not filled; a hairline halfway
  // between Format and Document. In a window as narrow as Dom's Pages (706), the same, and Add Page, which has no
  // room there, is in Insert's menu, as Pages moves what has no room into a menu
  const toolbar = () => p.evaluate((WR) => {
    const w = document.querySelector(WR)
    const o = w.getBoundingClientRect()
    const mid = (r) => Math.round((r.top + r.height / 2 - o.top) * 2) / 2
    const bar = w.querySelector('.ss-window__bar').getBoundingClientRect()
    const row = w.querySelector('.wr-tools')
    const tools = [...row.querySelectorAll('.wr-tool')].map((t) => t.getBoundingClientRect())
    const names = [...row.querySelectorAll('.wr-tool__name')].map((n) => { const range = document.createRange(); range.selectNodeContents(n); return range.getBoundingClientRect() })
    const gaps = tools.slice(1).map((r, i) => r.left - tools[i].right)
    const zoom = w.querySelector('.wr-zoom')
    const zs = getComputedStyle(zoom)
    const rule = getComputedStyle(w.querySelector('[data-tool="document"]'), '::before')
    const fmt = w.querySelector('[data-tool="format"]').getBoundingClientRect()
    const doc = w.querySelector('[data-tool="document"]').getBoundingClientRect()
    return {
      wide: Math.round(o.width),
      lights: mid(w.querySelector('.wf__lights .wf__light').getBoundingClientRect()), name: mid(w.querySelector('.wr-name').getBoundingClientRect()),
      glyphs: [...new Set([...row.querySelectorAll('.wr-tool__glyph')].map((g) => mid(g.getBoundingClientRect())))].join(), names: [...new Set([...row.querySelectorAll('.wr-tool__name')].map((n) => mid(n.getBoundingClientRect())))].join(), foot: Math.round(bar.bottom - o.top),
      view: Math.round(w.querySelector('[data-tool="view"] .wr-tool__glyph').getBoundingClientRect().left + 16 - o.left),
      left: Math.round(tools[0].left - o.left), right: Math.round(o.right - tools[tools.length - 1].right),
      even: Math.max(...gaps) - Math.min(...gaps) <= 1, least: Math.round(Math.min(...names.slice(1).map((r, i) => r.left - names[i].right)) * 10) / 10,
      oneRow: new Set(tools.map((r) => Math.round(r.top))).size === 1,
      tools: [...row.querySelectorAll('.wr-tool__name')].map((n) => n.textContent.trim()).join(' '),
      zoom: { w: Math.round(zoom.getBoundingClientRect().width), h: Math.round(zoom.getBoundingClientRect().height), round: zs.borderTopLeftRadius, fill: zs.backgroundColor, ring: /inset/.test(zs.boxShadow) },
      rule: rule.content !== 'none' && rule.width === '1px' && Math.abs(fmt.right + (doc.left - fmt.right) / 2 - (doc.left + parseFloat(rule.left))) <= 1,
    }
  }, WR)
  const usualBar = await toolbar()
  const pagesLike = (t) => t.lights === 13 && t.name === 13 && t.glyphs === '39' && t.names === '60' && t.foot === 70 && t.view === 28 && t.left === 12 && t.right === 12 && t.even && t.least >= 20 && t.oneRow && t.zoom.w === 61 && t.zoom.h === 20 && t.zoom.round === '5px' && t.zoom.fill === 'rgba(0, 0, 0, 0)' && t.zoom.ring && t.rule
  check(`the toolbar is spaced as Pages’ own: at its usual width (${usualBar.wide}) the lights and the name 13 down, the glyphs 39 and their names 60, the band’s foot at 70; one row from 12 in at the left to 12 in at the right, every neighbour as far from the next and no two names closer than 20; Zoom’s box 61 by 20, outlined, rounded 5, not filled; a hairline halfway between Format and Document`, pagesLike(usualBar) && usualBar.tools === 'View Zoom Add Page Insert Table Chart Text Shape Media Comment Share Format Document', JSON.stringify(usualBar))
  await p.evaluate((WR) => { const w = document.querySelector(WR); w.dataset.was = w.style.width; w.style.width = '706px' }, WR)
  await p.waitForTimeout(500)
  const narrowBar = await toolbar()
  await p.locator(`${WR} [data-tool="insert"]`).click()
  await p.waitForTimeout(250)
  const insertMenu = await p.evaluate((WR) => [...document.querySelectorAll(`${WR} .wr-menu [role^="menuitem"]`)].map((b) => b.textContent.trim()).join(' | '), WR)
  await p.keyboard.press('Escape')
  check('in a window as narrow as Dom’s Pages (706) it is still that: one even row edge to edge, no two names closer than 20; Add Page, with no room in it, is the first thing in Insert’s menu', pagesLike(narrowBar) && narrowBar.tools === 'View Zoom Insert Table Chart Text Shape Media Comment Share Format Document' && insertMenu === 'Add Page | Page Break | Date & Time', JSON.stringify({ narrowBar, insertMenu }))
  await p.evaluate((WR) => { const w = document.querySelector(WR); w.style.width = w.dataset.was }, WR)
  await p.waitForTimeout(500)
  check('and at its usual width again, Add Page is back in the row', (await toolbar()).tools === usualBar.tools)
  check('under it is one white page on Pages’ grey: US Letter, 612 by 792 points, shown at Pages’ 125%, with an inch of margin, so the words are set 468 across', wr.bodyGround === 'rgb(236, 236, 236)' && wr.pages === 1 && wr.sheet.w === 612 && wr.sheet.h === 792 && wr.sheet.white === 'rgb(255, 255, 255)' && wr.zoom === 125 && wr.zoomed === '125' && wr.margins.left === 72 && wr.margins.top === 72 && wr.margins.wide === 468, JSON.stringify({ ground: wr.bodyGround, sheet: wr.sheet, zoom: wr.zoom, margins: wr.margins }))
  check('at its right is the Format sidebar, 262 across: “Text” at its head, the paragraph’s style (Body), Style, Layout and More, the font, the size (11 pt), bold, italic, underline and strikethrough, and the four alignments, the left one on. What cannot work here is dim and says it is unavailable: Layout and More, the font and typeface, the character styles, the colour, the indents, the spacing and the lists', wr.side.says === 'Format' && wr.side.head === 'Text' && wr.side.wide === 262 && wr.side.right === 0 && wr.side.style === 'Paragraph style: Body' && wr.side.tabs === 'Style* | Layout- | More-' && wr.side.size === '11 pt' && wr.side.marks === 'Bold | Italic | Underline | Strikethrough' && wr.side.aligns === 'Align left* | Align center | Align right | Justify' && wr.side.off === 'Layout | More | Font: Helvetica Neue | Typeface: Regular | Advanced options | Character style: None | Text color: black | Decrease indent | Increase indent | Line spacing: 1.0 | Bullets and lists: None', JSON.stringify(wr.side))
  check('and at the foot of the page’s ground, in its middle, the word count: 0 words', wr.count === '0 words' && wr.countAt.middle && wr.countAt.foot >= 0 && wr.countAt.foot <= 40, JSON.stringify({ count: wr.count, at: wr.countAt }))

  // a visitor can really write in it: a title, then body text under it, which a new paragraph after a title is
  await p.locator(`${WR} .wr-style`).click()
  await p.waitForTimeout(250)
  const styles = await p.evaluate((WR) => { const m = document.querySelector(`${WR} .wr-menu`); return { says: m?.getAttribute('aria-label'), items: [...(m?.querySelectorAll('[role="menuitemradio"]') ?? [])].map((b) => `${b.getAttribute('aria-label')}${b.getAttribute('aria-checked') === 'true' ? '*' : ''}:${getComputedStyle(b.querySelector('[data-style]')).fontSize}`).join(' | ') } }, WR)
  check('the paragraph’s style lets down Pages’ list of them, each set in its own look, the one in use ticked: Title, Subtitle, Heading, Heading 2, Body and Caption', styles.says === 'Paragraph Styles' && styles.items === 'Title:30px | Subtitle:21px | Heading:18px | Heading 2:16px | Body*:12px | Caption:12px', JSON.stringify(styles))
  await p.locator(`${WR} .wr-menu [data-choice="title"]`).click()
  await p.keyboard.type('[A sample title]')
  await p.keyboard.press('Enter')
  await p.keyboard.type('[One two three.] ')
  await p.waitForTimeout(600)
  wr = await write()
  check('Title chosen, what is typed is a title, 30 points and bold in Helvetica Neue, and the keyboard is back on the page for it; Return after it begins a paragraph of body text; the count says six words', wr.blocks === 'title body' && wr.first.size === '30px' && wr.first.weight === '700' && wr.first.face === 'Helvetica Neue' && wr.words.replace(/\s+/g, ' ') === '[A sample title] [One two three.]' && wr.count === '6 words' && wr.caret && wr.side.style === 'Paragraph style: Body', JSON.stringify({ blocks: wr.blocks, first: wr.first, words: wr.words, count: wr.count, style: wr.side.style }))
  // the marks: bold, by its key in the sidebar, for what is typed next; and by the keyboard's own
  await p.locator(`${WR} [data-key="bold"]`).click()
  await p.keyboard.type('[bold]')
  await p.locator(`${WR} [data-key="bold"]`).click()
  await p.locator(`${WR} [data-key="italic"]`).click()
  await p.keyboard.type('[italic]')
  await p.locator(`${WR} [data-key="italic"]`).click()
  await p.locator(`${WR} [data-key="underline"]`).click()
  await p.keyboard.type('[underlined]')
  await p.waitForTimeout(300)
  wr = await write()
  check('Bold, Italic and Underline each mark what is typed after they are pressed, and say they are on while they are', /<b>\[bold\]<\/b>/.test(wr.html) && /<i>\[italic\]<\/i>/.test(wr.html) && /<u>\[underlined\]<\/u>/.test(wr.html) && wr.side.marks === 'Bold | Italic | Underline* | Strikethrough', JSON.stringify({ html: wr.html.slice(0, 300), marks: wr.side.marks }))
  await p.locator(`${WR} [data-key="underline"]`).click()
  // the alignment, and the size of the words, of the paragraph the caret is in
  await p.locator(`${WR} [data-key="center"]`).click()
  await p.locator(`${WR} [data-size-step="up"]`).click()
  await p.locator(`${WR} [data-size-step="up"]`).click()
  await p.waitForTimeout(300)
  wr = await write()
  check('Align center centres the paragraph the caret is in, and says it is on; the size’s arrows make its words a point larger at each press, 13 from 11, and the field says so', wr.blocks === 'title body/center@13' && wr.side.aligns === 'Align left | Align center* | Align right | Justify' && wr.side.size === '13 pt' && (await p.evaluate((WR) => { const el = document.querySelector(`${WR} .wr-text`).children[1]; return `${getComputedStyle(el).textAlign} ${getComputedStyle(el).fontSize}` }, WR)) === 'center 13px', JSON.stringify({ blocks: wr.blocks, aligns: wr.side.aligns, size: wr.side.size }))
  await p.locator(`${WR} [data-size-field]`).fill('24')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(300)
  wr = await write()
  check('a size typed into the field and entered is the paragraph’s size', wr.blocks === 'title body/center@24' && wr.side.size === '24 pt', JSON.stringify({ blocks: wr.blocks, size: wr.side.size }))
  await p.locator(`${WR} [data-key="left"]`).click()
  await p.locator(`${WR} .wr-style`).click()
  await p.locator(`${WR} .wr-menu [data-choice="body"]`).click()
  await p.waitForTimeout(300)
  wr = await write()
  check('Align left puts it back, and its style chosen again makes it that style’s size once more', wr.blocks === 'title body' && wr.side.size === '11 pt', JSON.stringify({ blocks: wr.blocks, size: wr.side.size }))

  // real page breaks: Add Page begins a new page, and words that run past a page's foot go on at the head of the next
  await p.locator(`${WR} [data-tool="add"]`).click()
  await p.waitForTimeout(500)
  await p.keyboard.type('[On the second page]')
  await p.waitForTimeout(500)
  wr = await write()
  check('Add Page begins a new page: a second white page under the first, fourteen points of the grey between them, and what is typed next is at its head, an inch down it', wr.pages === 2 && wr.gap === 14 && wr.blocks === 'title body break body' && wr.onPages === '1 2' && wr.astray === 0 && wr.caret, JSON.stringify({ pages: wr.pages, gap: wr.gap, blocks: wr.blocks, on: wr.onPages, astray: wr.astray }))
  for (let i = 0; i < 44; i++) { await p.keyboard.press('Enter'); await p.keyboard.type(`[Line ${i + 2}]`) }
  await p.waitForTimeout(700)
  wr = await write()
  check('words that run past the foot of a page go on at the head of the next, as a word processor sets them: three pages now, and no line of them is in a page’s margin or in the grey between two pages', wr.pages === 3 && wr.onPages === '1 2 3' && wr.astray === 0 && wr.lines >= 46, JSON.stringify({ pages: wr.pages, on: wr.onPages, astray: wr.astray, lines: wr.lines }))
  await p.locator(`${WR} [data-tool="insert"]`).click()
  await p.waitForTimeout(250)
  const insert = await p.evaluate((WR) => [...document.querySelectorAll(`${WR} .wr-menu [role="menuitem"]`)].map((b) => b.textContent.trim()).join(' | '), WR)
  await p.locator(`${WR} .wr-menu [data-choice="break"]`).click()
  await p.waitForTimeout(500)
  await p.keyboard.type('[After a page break]')
  await p.waitForTimeout(500)
  wr = await write()
  check('Insert offers what can be put in here, a page break and the date; a page break put in where the caret is begins a fourth page', insert === 'Page Break | Date & Time' && wr.pages === 4 && wr.onPages === '1 2 3 4' && wr.astray === 0 && /break body$/.test(wr.blocks), JSON.stringify({ insert, pages: wr.pages, on: wr.onPages, astray: wr.astray }))
  // the zoom, the word count and the two sidebars
  await p.locator(`${WR} .wr-zoom`).selectOption('75')
  await p.waitForTimeout(500)
  wr = await write()
  check('Zoom draws the pages smaller or larger, and they are still US Letter with their words where they were: at 75% still four pages, and no line astray', wr.zoom === 75 && wr.sheet.w === 612 && wr.sheet.h === 792 && wr.pages === 4 && wr.astray === 0, JSON.stringify({ zoom: wr.zoom, sheet: wr.sheet, pages: wr.pages, astray: wr.astray }))
  await p.locator(`${WR} .wr-zoom`).selectOption('125')
  await p.locator(`${WR} [data-tool="view"]`).click()
  await p.waitForTimeout(250)
  await p.locator(`${WR} .wr-menu [data-choice="count"]`).click()
  await p.waitForTimeout(300)
  const hidden = (await write()).count
  await p.locator(`${WR} [data-tool="view"]`).click()
  await p.waitForTimeout(250)
  const offer = await p.locator(`${WR} .wr-menu [data-choice="count"]`).innerText()
  await p.locator(`${WR} .wr-menu [data-choice="count"]`).click()
  await p.waitForTimeout(300)
  wr = await write()
  check('View hides the word count and shows it again, as Pages’ View does; shown, it counts the words that have been typed', hidden === null && offer.trim() === 'Show Word Count' && /^\d+ words$/.test(wr.count) && Number(wr.count.split(' ')[0]) === (wr.words.match(/\S+/g) ?? []).length, JSON.stringify({ hidden, offer, count: wr.count }))
  await p.locator(`${WR} [data-tool="document"]`).click()
  await p.waitForTimeout(300)
  wr = await write()
  check('Document shows the document’s own sidebar in Format’s place: its paper, its margins, how many pages it has, and where it is kept', wr.side.says === 'Document' && wr.side.head === 'Document' && wr.side.facts === 'Paper Size: US Letter, 8.5 × 11 inches | Page Orientation: Portrait | Document Margins: 1 inch at the top, the bottom, the left and the right | Pages: 4 | Kept: In this browser, and nowhere else' && /Format \| Document\*$/.test(wr.tools), JSON.stringify(wr.side))
  await p.locator(`${WR} [data-tool="document"]`).click()
  await p.waitForTimeout(300)
  const wide = await write()
  await p.locator(`${WR} [data-tool="format"]`).click()
  await p.waitForTimeout(300)
  check('pressed again it puts the sidebar away, and the page has the window’s width; Format brings its sidebar back', wide.side === null && (await write()).side?.says === 'Format')

  // kept in the visitor's own browser: over a reload it is as it was left
  const typed = (await write()).html
  await p.waitForTimeout(700)
  await p.reload({ waitUntil: 'load' })
  // (after a reload Write is on its list, which has the essay; the document is there, under In This Browser)
  await p.waitForSelector(`${WR}[data-open] .wr-list`, { timeout: 20000 })
  await p.locator(`${WR} .wr-file[data-file^="doc:"]`).first().click()
  await p.waitForSelector(`${WR} .wr-text`, { timeout: 8000 })
  await p.waitForTimeout(1200)
  wr = await write()
  check('what was typed is kept in the visitor’s own browser: after a reload the document is in Write’s list, and opened it is the same document, every word, style and page break as it was left, on its four pages', wr.name === 'Untitled' && wr.html === typed && wr.pages === 4 && wr.astray === 0 && /^\[A sample title\]/.test(wr.words), JSON.stringify({ name: wr.name, same: wr.html === typed, pages: wr.pages }))
  // (the Manifesto's pictures, which its page in the list shows, are fetched from the site as any picture is: they are not counted)
  const kept = await p.evaluate(() => { const k = JSON.parse(localStorage.getItem('shrug:write.v1') ?? 'null'); return k ? { docs: k.docs.map((d) => d.name).join(), open: k.docs.some((d) => d.id === k.open), sent: performance.getEntriesByType('resource').filter((r) => /write|essay|doc/i.test(new URL(r.name).pathname) && !/\.(js|css|webp)$/.test(new URL(r.name).pathname)).length } : null })
  check('it is kept there and nowhere else: one document, Untitled, in the browser’s own storage, and nothing of it sent anywhere', !!kept && kept.docs === 'Untitled' && kept.open && kept.sent === 0, JSON.stringify(kept))

  // a way to start another, and to come back to one: the File menu, as Pages has, and the list of documents
  await p.locator('[data-menu-title="file"]').click()
  await p.waitForTimeout(250)
  const file = await p.evaluate(() => [...document.querySelectorAll('[data-menu="file"] [data-menu-item] .menu__label')].map((el) => el.textContent).join(' | '))
  await p.locator('[data-menu="file"] [data-menu-item]', { hasText: 'New' }).click()
  await p.waitForSelector(`${WR} .wr-text`, { timeout: 8000 })
  await p.waitForTimeout(600)
  wr = await write()
  check('the File menu has New and Open…; New begins another blank document, “Untitled 2”, of one page, with nothing in it', file === 'New | Open…' && wr.name === 'Untitled 2' && wr.words === '' && wr.pages === 1 && wr.blocks === 'body', JSON.stringify({ file, name: wr.name, pages: wr.pages }))
  await p.locator(`${WR} .wr-text`).click()
  await p.keyboard.type('[A second sample document]')
  await p.waitForTimeout(700)
  await p.locator(`${WR} [data-back]`).click()
  await p.waitForSelector(`${WR} .wr-list`, { timeout: 8000 })
  await p.waitForTimeout(500)
  wr = await write()
  const tiles = await p.evaluate((WR) => [...document.querySelectorAll(`${WR} .wr-file`)].map((f) => { const th = f.querySelector('.wr-thumb'); const r = th.getBoundingClientRect(); return { name: f.querySelector('.wr-file__name').textContent, says: [...f.children].filter((el) => !el.classList.contains('wr-thumb')).map((el) => el.textContent).join(''), named: f.getAttribute('aria-label'), thumb: `${Math.round(r.width)}x${Math.round(r.height)}`, page: !!th.querySelector('.wr-thumb__page'), words: th.querySelector('.wr-thumb__page')?.textContent.slice(0, 16) ?? '', under: f.querySelector('.wr-file__name').getBoundingClientRect().top >= r.bottom } }), WR)
  const today = await p.evaluate(() => new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date()))
  check('“Documents”, at the window’s head, leads to the list of them: the essays’ catalog, and under it, under “In This Browser”, New Document and then the visitor’s own, the one last changed first, each the first page of the document, small, over its name and the day it was changed, which are what it says of itself', wr.list === `Essays: [Tech Cultural Infrastructure, by Niv] / In This Browser: New Document, Untitled 2 (${today}), Untitled (${today})` && tiles.length === 3 && tiles.every((x) => x.thumb === '88x114' && x.under) && tiles[1].page && tiles[1].words === '[A second sample' && tiles[2].words === '[A sample title]' && tiles[1].says === `Untitled 2, ${today}` && tiles[1].named === null, JSON.stringify({ list: wr.list, tiles }))
  await p.locator(`${WR} .wr-file[data-file^="doc:"]`).nth(1).click()
  await p.waitForSelector(`${WR} .wr-text`, { timeout: 8000 })
  await p.waitForTimeout(600)
  wr = await write()
  check('a document pressed there opens: the first one comes back as it was left, on its four pages', wr.name === 'Untitled' && wr.html === typed && wr.pages === 4, JSON.stringify({ name: wr.name, pages: wr.pages }))
  await p.locator('[data-menu-title="file"]').click()
  await p.waitForTimeout(250)
  await p.locator('[data-menu="file"] [data-menu-item]', { hasText: 'Open' }).click()
  await p.waitForSelector(`${WR} .wr-list`, { timeout: 8000 })
  await p.locator(`${WR} .wr-file[data-file="new"]`).click()
  await p.waitForSelector(`${WR} .wr-text`, { timeout: 8000 })
  await p.waitForTimeout(500)
  wr = await write()
  check('Open…, in the File menu, leads to the same list, and New Document there begins a third', wr.name === 'Untitled 3' && wr.words === '', wr.name)
  check('nothing went wrong on the way (Write)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- Essays. An essay is data (src/data/essays.ts). The list that is shipped has one, the Manifesto (below); here
  // the page is handed another before it starts, a sample whose every word is in square brackets (nothing on the
  // site hands it any), to hold how an essay is listed and drawn to what the data says, every kind of thing in it
  const SAMPLE = { id: 'sample', title: '[Sample essay]', subtitle: '[A line under its title]', by: '[Author]', date: '2026-11-30', body: [{ kind: 'paragraph', text: '[A first paragraph.]' }, { kind: 'heading', text: '[A heading]' }, ...Array.from({ length: 14 }, (_, i) => ({ kind: 'paragraph', text: `[Paragraph ${i + 2}.] ${'[sample words] '.repeat(60)}` })), { kind: 'subheading', text: '[A smaller heading]' }, { kind: 'quote', text: '[A quotation.]', by: '[Who said it]' }, { kind: 'picture', src: 'og.png', alt: '[A sample picture]', wide: 1200, tall: 630, caption: '[A line under the picture]' }] }
  t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  p = t.page
  await p.addInitScript((essay) => { window.__shrugEssays = [essay] }, SAMPLE)
  await p.goto(`${BASE}?still&empty&open=write`, { waitUntil: 'load' })
  await p.waitForSelector(`${WR}[data-open] .wr-list`, { timeout: 20000 })
  await p.waitForTimeout(900)
  wr = await write()
  cat = await catalog()
  check('with essays in the data, Write opens on the list: under “Essays”, each essay a tile of the catalog, in the data’s order (the Manifesto, and the sample after it), side by side in one row, each named, each its first page with nothing under it, and one size', wr.front === 'write' && wr.name === 'Write' && wr.list === 'Essays: [Tech Cultural Infrastructure, by Niv], [[Sample essay], by [Author]] / New: New Document' && !!cat && cat.tiles.length === 2 && cat.tiles[1].head === '[Sample essay]' && cat.tiles[1].left > cat.tiles[0].left + cat.tiles[0].wide && cat.tiles.every((x) => x.written === 0 && x.wide === cat.tiles[0].wide), JSON.stringify({ list: wr.list, cat }))
  // (as the window narrows the row has fewer, and never smaller tiles than five across at its usual size have)
  const usual = cat?.tiles[0].wide ?? 0
  const narrowed = []
  for (const wide of [950, 800, 600]) {
    await p.evaluate(([WR, wide]) => (document.querySelector(`${WR} .wr-list`).style.maxWidth = `${wide}px`), [WR, wide])
    await p.waitForTimeout(400)
    const now = await catalog()
    narrowed.push({ wide, cols: now?.cols, tile: now?.tiles[0].wide })
  }
  await p.evaluate((WR) => (document.querySelector(`${WR} .wr-list`).style.maxWidth = ''), WR)
  await p.waitForTimeout(400)
  check('as the window narrows, the row has fewer tiles in it and no tile is smaller than at its usual size', narrowed.every((x) => x.cols < 5 && x.tile >= usual - 12), JSON.stringify({ usual, narrowed }))
  await p.locator(`${WR} [data-file="essay:sample"]`).click()
  await p.waitForSelector(`${WR} .wr-text`, { timeout: 8000 })
  await p.waitForFunction((WR) => [...document.querySelectorAll(`${WR} .wr-text img`)].every((img) => img.complete), WR, { timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(900)
  wr = await write()
  const drawn = await p.evaluate((WR) => { const tx = document.querySelector(`${WR} .wr-text`); const img = tx.querySelector('img'); const sheets = [...document.querySelectorAll(`${WR} .wr-sheet`)].map((s) => s.getBoundingClientRect()); const r = img.getBoundingClientRect(); return { kinds: [...tx.children].map((el) => (el.hasAttribute('data-quote') ? 'quote' : el.hasAttribute('data-picture') ? 'picture' : el.hasAttribute('data-byline') ? 'byline' : el.getAttribute('data-style'))).join(' ').replace(/(body ){14}/, 'body×14 '), by: tx.querySelector('[data-byline]').textContent, quote: tx.querySelector('[data-quote]').textContent, alt: img.alt, under: tx.querySelector('.wr-under').textContent, whole: sheets.some((s) => r.top >= s.top + 2 && r.bottom <= s.bottom - 2), loaded: img.naturalWidth > 0 } }, WR)
  check('pressed, the essay opens as a Pages document, named in the window’s head, to be read and not written in: its title, the line under it, who wrote it and the day, and its body in the data’s order, headings, paragraphs, a quotation with who said it and a picture with what it shows and the line under it', wr.name === '[Sample essay]' && wr.role === 'article' && wr.editable === false && wr.says === '[Sample essay]' && drawn.kinds === 'title subtitle byline body heading body×14 heading2 quote picture' && drawn.by === 'by [Author] · Nov 30, 2026' && drawn.quote === '[A quotation.][Who said it]' && drawn.alt === '[A sample picture]' && drawn.under === '[A line under the picture]' && drawn.loaded, JSON.stringify({ name: wr.name, role: wr.role, drawn }))
  check('it is set on US Letter pages with real page breaks: its words run to several pages, no line of them in a margin or between two pages, and its picture is whole on one page', wr.pages >= 3 && wr.astray === 0 && wr.sheet.w === 612 && wr.sheet.h === 792 && drawn.whole && Number(wr.count.replace(/\D/g, '')) > 1500, JSON.stringify({ pages: wr.pages, astray: wr.astray, whole: drawn.whole, count: wr.count }))
  check('an essay is not to be changed: Add Page and Insert are dim with the rest, and so are the sidebar’s style, marks and alignments', /^View \| Zoom \| Add Page- \| Insert- \|/.test(wr.tools) && /Bold \| Italic \| Underline \| Strikethrough \| /.test(wr.side.off) && /Align left/.test(wr.side.off) && /Paragraph style: Body|Body/.test(wr.side.off), JSON.stringify({ tools: wr.tools, off: wr.side.off }))
  await p.locator(`${WR} [data-back]`).click()
  await p.waitForSelector(`${WR} .wr-list`, { timeout: 8000 })
  check('“Documents” leads back to the list', (await write()).list === 'Essays: [Tech Cultural Infrastructure, by Niv], [[Sample essay], by [Author]] / New: New Document')
  check('nothing went wrong on the way (Write, with a sample essay)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- The Manifesto (Dom, 2 Dec: "Add this to Essays"): "Tech Cultural Infrastructure", by Niv, word for word from
  // its reading edition (src/data/manifesto.ts): its three parts, each section under its small heading, its pulled
  // quotations, its photographs with their captions, and nothing of the printed edition's furniture
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=write' })
  p = t.page
  await p.waitForSelector(`${WR}[data-open] .wr-list`, { timeout: 20000 })
  await p.waitForTimeout(700)
  const shelf = await p.evaluate((WR) => { const f = document.querySelector(`${WR} [data-file="essay:tech-cultural-infrastructure"]`); return f ? { says: f.getAttribute('aria-label'), first: f.closest('ul').querySelector('[data-file]') === f } : null }, WR)
  check('Write opens on its list, and the Manifesto is in it, the first of the essays, named by its own title and who wrote it', !!shelf && shelf.first && shelf.says === 'Tech Cultural Infrastructure, by Niv', JSON.stringify(shelf))
  await p.locator(`${WR} [data-file="essay:tech-cultural-infrastructure"]`).click()
  await p.waitForSelector(`${WR} .wr-text`, { timeout: 8000 })
  await p.waitForFunction((WR) => [...document.querySelectorAll(`${WR} .wr-text img`)].every((img) => img.complete), WR, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(1200)
  wr = await write()
  const essay = await p.evaluate((WR) => {
    const tx = document.querySelector(`${WR} .wr-text`)
    const sheets = [...document.querySelectorAll(`${WR} .wr-sheet`)].map((s) => s.getBoundingClientRect())
    const plain = [...tx.children].filter((el) => el.getAttribute('data-style') === 'body' && !el.hasAttribute('data-quote') && !el.hasAttribute('data-picture') && !el.hasAttribute('data-deck'))
    const imgs = [...tx.querySelectorAll('img')]
    const firstSection = tx.querySelector('[data-style="heading2"]')
    return {
      title: tx.querySelector('[data-style="title"]')?.textContent, subtitle: tx.querySelector('[data-style="subtitle"]')?.textContent, by: tx.querySelector('[data-byline]')?.textContent,
      parts: [...tx.querySelectorAll('[data-style="heading"]')].map((h) => `${h.previousElementSibling?.textContent}: ${h.textContent} / ${h.nextElementSibling?.hasAttribute('data-deck') ? h.nextElementSibling.textContent : '?'}`),
      sections: tx.querySelectorAll('[data-style="heading2"]').length, overs: tx.querySelectorAll('[data-over]').length, firstSection: `${firstSection?.previousElementSibling?.textContent}: ${firstSection?.textContent}`,
      paragraphs: plain.length, first: plain[0]?.textContent, last: plain.at(-1)?.textContent,
      quotes: tx.querySelectorAll('[data-quote]').length, premise: [...tx.querySelectorAll('[data-quote]')].find((q) => q.querySelector('.wr-label')?.textContent === 'THE PREMISE')?.firstChild?.textContent ?? null,
      pictures: imgs.length, loaded: imgs.every((i) => i.naturalWidth > 0), alts: imgs.every((i) => i.alt.length > 20), local: imgs.every((i) => new URL(i.src).origin === location.origin && /\/essays\/tech-cultural-infrastructure\/[a-z]+\.webp$/.test(new URL(i.src).pathname)),
      whole: imgs.every((i) => { const r = i.getBoundingClientRect(); return sheets.some((s) => r.top >= s.top + 2 && r.bottom <= s.bottom - 2) }),
      captions: [...tx.querySelectorAll('.wr-under')].map((c) => c.textContent),
      all: tx.innerText,
    }
  }, WR)
  check('it opens as a Pages document of its own, to be read: its title, “Tech Cultural Infrastructure”, the line under it, “The physical identity layer tech never built.”, and “by Niv” with the day', wr.name === 'Tech Cultural Infrastructure' && wr.editable === false && essay.title === 'Tech Cultural Infrastructure' && essay.subtitle === 'The physical identity layer tech never built.' && essay.by === 'by Niv · Aug 14, 2026', JSON.stringify({ name: wr.name, title: essay.title, subtitle: essay.subtitle, by: essay.by }))
  check('its three parts, in order, each its number in small capitals over its heading and its own sentence under it', essay.parts.join(' | ') === 'PART I: The Gap / Culture does not spread through infrastructure alone. It moves through symbols. | PART II: The Pro Athletes of Tech / The work is elite. The culture around it should feel that way. | PART III: What Happened to Our Symbols? / Artifacts make eras memorable - and the future feel close enough to join.', essay.parts.join(' | '))
  check('its twelve sections, each its small heading over its heading, the first “THE PHYSICAL IDENTITY LAYER” over “The physical identity layer tech never built”', essay.sections === 12 && essay.overs === 15 && essay.firstSection === 'THE PHYSICAL IDENTITY LAYER: The physical identity layer tech never built', JSON.stringify({ sections: essay.sections, overs: essay.overs, first: essay.firstSection }))
  check('its paragraphs as it breaks them, thirty, from the first (“I\'ve spent over a decade inside the industry…”) to the last (“The heroes are real, and the stories haven\'t been told.”), its hyphens and quotation marks as it prints them', essay.paragraphs === 30 && essay.first === "I've spent over a decade inside the industry - celebrating launches, investing early, writing about products, builders, and trends before they were well understood. One thing has become clear: culture doesn't spread through LP letters and blog posts - it spreads with movements, and movements need symbols." && essay.last === "The heroes are real, and the stories haven't been told.", JSON.stringify({ paragraphs: essay.paragraphs, first: essay.first, last: essay.last }))
  check('its pulled quotations are quotations, nine of them, each set apart, and those set with a small line in capitals have it: “THE PREMISE” under “Culture doesn\'t spread through LP letters and blog posts…”', essay.quotes === 9 && essay.premise === "Culture doesn't spread through LP letters and blog posts - it spreads with movements, and movements need symbols.", JSON.stringify({ quotes: essay.quotes, premise: essay.premise }))
  check('its eleven photographs, the edition’s own, from the site itself, each whole on a page with what it shows said, and the six that stand with a line of the essay’s have that line under them', essay.pictures === 11 && essay.loaded && essay.alts && essay.local && essay.whole && essay.captions.join(' | ') === 'Objects people frame, gift, collect, and remember. | Products can carry stories into the room. | The people become legible when their stories have a physical form. | The message becomes an object, and the object becomes a signal. | Culture is learned through the things we hold close. | A symbol on the wall becomes part of a childhood.', JSON.stringify({ pictures: essay.pictures, loaded: essay.loaded, alts: essay.alts, local: essay.local, whole: essay.whole, captions: essay.captions }))
  check('and nothing of the printed edition: no “An essay by”, no “A reading edition”, no contents, no line about what the edition does, no colophon, no page numbers', !/essay by|reading edition|contents|a map of the essay|this edition|copyedited|image sources|designed from/i.test(essay.all) && !/^\s*\d{1,2}\s*$/m.test(essay.all), essay.all.slice(0, 120))
  check('it is set on US Letter pages, many of them, no line of it in a margin or between two pages', wr.pages >= 10 && wr.astray === 0 && Number(wr.count.replace(/\D/g, '')) > 1300, JSON.stringify({ pages: wr.pages, astray: wr.astray, count: wr.count }))
  check('nothing went wrong on the way (Write, the Manifesto)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()
  // the desk's dark appearance: Pages' window as that system darkens it, the page still white
  t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  p = t.page
  await p.addInitScript(() => { try { localStorage.setItem('shrug:appearance.v1', 'dark') } catch {} })
  await p.goto(`${BASE}?still&empty&open=write`, { waitUntil: 'load' })
  // (on its list, and then the Manifesto: Dom's own screenshots are of the dark desk)
  await p.waitForSelector(`${WR}[data-open] .wr-list`, { timeout: 20000 })
  await p.waitForTimeout(500)
  // (the catalog on the dark desk: the list's ground darkens, and the page in a tile is still white, as paper is)
  const darkCat = await catalog()
  check('with the desk dark, the essays’ catalog is five across still, each tile its white page', !!darkCat && darkCat.cols === 5 && darkCat.tiles[0].ground === 'rgb(255, 255, 255)' && darkCat.tiles[0].written === 0, JSON.stringify(darkCat))
  await p.locator(`${WR} [data-file="essay:tech-cultural-infrastructure"]`).click()
  await p.waitForSelector(`${WR} .wr-text`, { timeout: 8000 })
  await p.waitForTimeout(900)
  wr = await write()
  check('with the desk dark, Write’s window is dark as Pages’ is, its toolbar and the ground the page lies on, and the page is still white, as paper is', wr.barGround === 'rgb(46, 46, 48)' && wr.bodyGround === 'rgb(30, 30, 32)' && wr.sheet.white === 'rgb(255, 255, 255)' && wr.bar === 70, JSON.stringify({ bar: wr.barGround, ground: wr.bodyGround, sheet: wr.sheet }))
  const darkBar = await toolbar()
  check('with the desk dark the toolbar is spaced the same, Zoom’s box outlined and not filled', pagesLike(darkBar), JSON.stringify(darkBar))
  for (const [named, app] of [['write', 'write'], ['pages', 'write'], ['essays', 'write'], ['notepad', 'notepad'], ['notion', 'notepad']]) {
    await p.goto(`${BASE}?still&empty&open=${named}`, { waitUntil: 'load' })
    await p.waitForSelector(`.wf[data-app="${app}"][data-open]`, { timeout: 20000 }).catch(() => {})
    await p.waitForTimeout(500)
    const got = await p.evaluate(() => ({ front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, menu: document.querySelector('.menubar__menu[data-strong] .menubar__title')?.textContent }))
    check(`an address that asks for “${named}” opens ${app === 'write' ? 'Write' : 'Notepad'}`, got.front === app && got.menu === (app === 'write' ? 'Write' : 'Notepad'), JSON.stringify(got))
  }
  check('nothing went wrong on the way (Write, dark, and by its addresses)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()


  // ---- someone logged in opens their card for the first time: the card, with no way to sign in before it
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForSelector('.menubar__login', { timeout: 20000 })
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('quinn.card@example.com')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  // (the six digits their inbox was sent, before a number is asked: Dom, 1 Dec)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  await p.keyboard.type('4155550137')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  await p.keyboard.type('Quinn Card')
  await p.locator('.account__go').click()
  await p.waitForTimeout(1500)
  // (the card's own page, as this browser has never had it: every frame of it is looked at as it is drawn)
  const card = await t.ctx.newPage()
  await card.addInitScript(() => {
    window.__seen = { strip: 0, card: 0, frames: 0 }
    const look = () => {
      const rig = document.getElementById('rig') || document.querySelector('.rig')
      const slot = document.getElementById('cardslot') || document.querySelector('.cardslot')
      const shown = (el) => !!el && !el.hidden && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
      if (document.body) {
        window.__seen.frames++
        if (shown(rig) && document.getElementById('page')?.dataset.ready === 'on') window.__seen.strip++
        if (shown(slot)) window.__seen.card++
      }
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  await card.goto(new URL('vip/', BASE).href)
  await card.waitForFunction(() => window.__seen && window.__seen.card > 5, null, { timeout: 20000 }).catch(() => {})
  await card.waitForTimeout(600)
  const seen = await card.evaluate(() => ({ ...window.__seen, view: document.getElementById('page')?.dataset.view }))
  check('their card is what the card’s page shows them, the first time too: the way to sign in is never drawn before it', seen.view === 'card' && seen.card > 5 && seen.strip === 0, JSON.stringify(seen))
  // (and nobody logged in is still shown the way to sign in)
  const anon = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const visitor = await anon.newPage()
  await visitor.goto(new URL('vip/', BASE).href)
  await visitor.waitForTimeout(2500)
  const strip = await visitor.evaluate(() => ({ view: document.getElementById('page')?.dataset.view, rig: !(document.getElementById('rig') || document.querySelector('.rig'))?.hidden, says: document.getElementById('tearBtn')?.innerText.replace(/\s+/g, ' ').trim() ?? '' }))
  check('nobody logged in is shown the way to sign in, as before', strip.view === 'pack' && strip.rig && /sign in/i.test(strip.says), JSON.stringify(strip))
  await anon.close()
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
