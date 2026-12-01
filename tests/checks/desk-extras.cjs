// What Niv's notes of 27 Nov put on the desk: the art's widget, which is the way into Own (ArtStore, until 30
// Nov); Portfolio as a folder there as well as in the Dock; an icon let go of over the line of icons going into
// the line; the way to ask about becoming an LP, in the locked folder; and a card that is not preceded by the
// way to sign in. And what Dom's of 30 Nov put there: the Bench, a folder by itself in the desk's corner, with
// what left the desk in it (QuickTime Player, Updates, Weather, Investor Portal); and Write, a notebook of pages.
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
  const first = await p.evaluate(() => { const w = document.querySelector('.aw'); const pics = [...w.querySelectorAll('.aw__pic')]; return { label: w.getAttribute('aria-label'), name: w.querySelector('.aw__says b').textContent, sub: w.querySelector('.aw__says small').textContent, order: [...w.querySelector('.aw__says').children].map((c) => c.tagName).join(' '), fills: pics.every((i) => getComputedStyle(i).objectFit === 'cover' && Math.round(i.getBoundingClientRect().width) === Math.round(w.getBoundingClientRect().width) && Math.round(i.getBoundingClientRect().height) === Math.round(w.getBoundingClientRect().height)), ink: getComputedStyle(w.querySelector('.aw__says b')).color, size: parseFloat(getComputedStyle(w.querySelector('.aw__says b')).fontSize), pics: pics.length, on: pics.filter((i) => getComputedStyle(i).opacity === '1').length, loaded: pics.every((i) => i.complete && i.naturalWidth > 0), files: pics.map((i) => i.getAttribute('src').split('/').pop()).join(' ') } })
  // (San Francisco's widget stood over it until 30 Nov, when Dom took the weather off today's desk, "now just a
  // weather app", which opens from the Bench: the art's widget is at the head of the desk in its place, 46 down
  // and 18 in, the size it was. And ArtStore is Own)
  check('San Francisco’s widget is gone from the desk, and in its place at the desk’s top left is the art’s, the size it was: the art, one piece at a time, drawn as a News widget is: the artwork fills it, and over its foot in white is Own with the piece’s name under it, larger', sf === null && !!aw && aw.x === 18 && aw.y === 46 && aw.w === 164 && aw.h === 164 && first.pics === 5 && first.on === 1 && first.loaded && first.fills && first.order === 'SMALL B' && first.ink === 'rgb(255, 255, 255)' && first.size >= 15 && first.name === 'America Must Win' && first.sub === 'Own' && /^Own: America Must Win, one of 5 pieces\. Opens Own$/.test(first.label) && /^art-america-must-win-3-s\.webp /.test(first.files), JSON.stringify({ sf, aw, first }))
  await p.waitForFunction(() => document.querySelector('.aw__says b')?.textContent !== 'America Must Win', null, { timeout: 12000 }).catch(() => {})
  await p.waitForTimeout(1400)
  const turned = await p.evaluate(() => ({ name: document.querySelector('.aw__says b').textContent, on: [...document.querySelectorAll('.aw__pic')].map((i) => getComputedStyle(i).opacity).join(' ') }))
  check('it turns to the next piece by itself, the one before going as it comes', turned.name === 'Becoming Steve Jobs' && turned.on === '0 1 0 0 0', JSON.stringify(turned))
  await p.locator('.aw').click()
  await p.waitForSelector('.wf[data-app="store"][data-open] iframe', { timeout: 20000 })
  await p.waitForFunction(() => /[?&]p=/.test(document.querySelector('.wf[data-app="store"] iframe')?.contentWindow?.location.search ?? ''), null, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(900)
  const opened = await p.evaluate(() => { const f = document.querySelector('.wf[data-app="store"] iframe'); return { search: f.contentWindow.location.search, title: f.contentDocument.querySelector('.ui-col h1, .ui-col .t-title')?.textContent ?? '', front: document.querySelector('.wf[data-active]')?.dataset.app, named: document.querySelector('.menubar__menu[data-strong] .menubar__title')?.textContent } })
  check('pressed, it opens Own on the piece that was showing', opened.front === 'store' && opened.named === 'Own' && /^\?k=art&p=art-2$/.test(opened.search) && opened.title === 'Becoming Steve Jobs', JSON.stringify(opened))
  // (Own's window is drawn 1120 across. With the desk's icons in two lines, a desk 1440 across has 1030
  // between the widget and the icons, so the window lies on the edge of each: a sliver of the widget, not it)
  const clear = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="store"]').getBoundingClientRect(); const a = document.querySelector('.aw').getBoundingClientRect(); const over = Math.max(0, Math.min(w.right, a.right) - Math.max(w.left, a.left)) * Math.max(0, Math.min(w.bottom, a.bottom) - Math.max(w.top, a.top)); return { share: Math.round((over / (a.width * a.height)) * 100), wide: Math.round(w.width) } })
  check('the window opens beside it: on no more than its edge (a fifth of it at most)', clear.share <= 20 && clear.wide === 1120, JSON.stringify(clear))
  check('nothing went wrong on the way', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- Portfolio, a folder on the desk; and an icon let go of over the line
  const LINE = A.DESK.map(([id]) => id).join(' ')
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForSelector('[data-desk="portfolio"]', { timeout: 20000 })
  await p.waitForTimeout(800)
  let now = await line(p)
  // (the line begins with Accredited Investors Only since Updates went into the Bench, which is the one icon
  // out of the line, in the desk's corner: Dom, 30 Nov)
  check('Portfolio is a folder on the desk, after Accredited Investors Only, as well as an icon in the Dock', now.line === LINE && /^investors portfolio /.test(now.line) && now.free === '' && now.corner === 'bench' && /^finder /.test(now.dock) && (await p.locator('[data-desk="portfolio"]').getAttribute('aria-label')) === 'Portfolio, desktop icon', JSON.stringify(now))
  await p.locator('[data-desk="portfolio"]').dblclick()
  await p.waitForSelector('.wf[data-app="finder"][data-open]', { timeout: 15000 })
  await p.waitForTimeout(700)
  check('opened, it is the portfolio’s own window', (await p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app)) === 'finder')
  await p.locator('.wf[data-app="finder"] button[aria-label^="Close"]').click()
  await p.waitForTimeout(500)
  // (Notes, out of the Dock and let go of over Spotify in the line)
  const from = await box(p, '.dock__shelf [data-dock-app="notes"]')
  const onto = await box(p, '[data-desk="spotify"]')
  await p.mouse.move(from.x + from.w / 2, from.y + from.h / 2)
  await p.mouse.down()
  await p.mouse.move(from.x + from.w / 2, from.y - 60, { steps: 4 })
  await p.mouse.move(onto.x + onto.w / 2, onto.y + onto.h / 2 + 12, { steps: 8 })
  await p.mouse.up()
  await p.waitForTimeout(700)
  now = await line(p)
  check('an app let go of over the line of icons goes into the line there, beside the one it was let go of over: nothing lies on anything', /spotify notes|notes spotify/.test(now.line) && now.free === '' && now.corner === 'bench' && now.over === 0 && !/notes/.test(now.dock), JSON.stringify(now))
  // (and out of the line, to the middle of the desk: where it was put)
  const notes = await box(p, '[data-desk="notes"]')
  await p.mouse.move(notes.x + notes.w / 2, notes.y + notes.h / 2)
  await p.mouse.down()
  await p.mouse.move(700, 400, { steps: 8 })
  await p.mouse.up()
  await p.waitForTimeout(600)
  now = await line(p)
  check('let go of anywhere else, it is where it was put', now.free === 'notes' && now.corner === 'bench' && !/notes/.test(now.line) && now.over === 0, JSON.stringify(now))
  // (and back onto the line, above Accredited Investors Only: the head of it)
  const head = await box(p, '[data-desk="investors"]')
  const put = await box(p, '[data-desk="notes"]')
  await p.mouse.move(put.x + put.w / 2, put.y + put.h / 2)
  await p.mouse.down()
  await p.mouse.move(put.x + 120, put.y, { steps: 4 })
  await p.mouse.move(head.x + head.w / 2, head.y + 6, { steps: 8 })
  await p.mouse.up()
  await p.waitForTimeout(600)
  now = await line(p)
  check('and back over the head of the line, it is the first in it', /^notes investors /.test(now.line) && now.free === '' && now.corner === 'bench' && now.over === 0, JSON.stringify(now))

  // ---- the Updates folder, to someone who is not an LP: the way to ask about becoming one. It opens
  // Accredited Investors Only (Dom, 27 Nov: it opened a message to Shrug in Messages)
  await p.goto(new URL('?still&empty&open=updates', BASE).href)
  await p.waitForSelector('.wf[data-app="updates"][data-open] .upd-note', { timeout: 20000 })
  await p.waitForTimeout(600)
  const locked = await p.evaluate(() => [...document.querySelectorAll('.wf[data-app="updates"] .upd-note button')].map((b) => b.textContent.trim()).join(' | '))
  check('under its list the folder has, beside Log In, the way to ask about becoming an LP', locked === 'Log In | Enquire about becoming an LP', locked)
  await p.locator('.updates__enquire').click()
  await p.waitForSelector('.wf[data-app="investors"][data-open] .inv-page', { timeout: 15000 })
  await p.waitForTimeout(900)
  const asking = await p.evaluate(() => ({ front: document.querySelector('.wf[data-active]')?.dataset.app, head: document.querySelector('.wf[data-app="investors"] .inv-page h1')?.textContent ?? '', messages: !!document.querySelector('.wf[data-app="messages"] .im-to') }))
  check('pressed, it opens Accredited Investors Only, in front, on its first page; no message to Shrug is begun', asking.front === 'investors' && asking.head === 'Accredited Investors Only' && !asking.messages, JSON.stringify(asking))
  check('nothing went wrong on the way', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- the Bench (Dom, 30 Nov: "move Quicktime, Updates, the Weather widget (now just a weather app), Investor
  // Portal inside a folder on the bottom right of the desktop called 'Bench'"): a folder by itself in the desk's
  // bottom right corner, out of the line, with those four in it; none of them is out on the desk any more
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForSelector('[data-desk="bench"]', { timeout: 20000 })
  await p.waitForTimeout(1200)
  const B = '.wf[data-app="bench"]'
  const IN = A.IN_BENCH.map(([id]) => id)
  /** The Bench on the desk: what it says, where it is, how the line beside it is shared out, and what it lies on. */
  const bench = (p) => p.evaluate(() => {
    const b = document.querySelector('[data-desk="bench"]')
    const r = b.getBoundingClientRect()
    const on = (o) => r.left < o.right - 1 && o.left < r.right - 1 && r.top < o.bottom - 1 && o.top < r.bottom - 1
    const rest = [...document.querySelectorAll('.desk .desk__item')].map((i) => i.getBoundingClientRect())
    const lefts = [...new Set(rest.map((o) => Math.round(o.left)))].sort((x, y) => y - x)
    return { says: b.getAttribute('aria-label'), name: b.querySelector('.desk__name').textContent, folder: !!b.querySelector('.desk__icon svg.folder-icon'), lock: !!b.querySelector('[data-lock]'), tip: !!b.closest('.desk__cell').querySelector('.desk__tip'), inLine: !!b.closest('.desk'), apart: !!b.closest('.desk-free'), corner: b.closest('.desk__cell').hasAttribute('data-corner'), placed: b.hasAttribute('data-placed'), right: Math.round(innerWidth - r.right), foot: Math.round(innerHeight - r.bottom), lines: lefts.map((l) => rest.filter((o) => Math.round(o.left) === l).length).join('+'), onLine: rest.filter(on).length, onDock: on(document.querySelector('.dock__shelf').getBoundingClientRect()), dock: document.querySelectorAll('.dock [data-dock-app="bench"]').length }
  })
  let corner = await bench(p)
  check('the Bench is on the desk: a folder, under its name, with no lock on it; it is not in the Dock', corner.says === A.BENCH[1] && corner.name === 'Bench' && corner.folder && !corner.lock && !corner.tip && corner.dock === 0, JSON.stringify(corner))
  check('it is by itself in the desk’s bottom right corner, ten from the desk’s right edge and from its foot: out of the line of icons, and on none of them, nor on the Dock', !corner.inLine && corner.apart && corner.corner && !corner.placed && corner.right === 10 && corner.foot === 10 && corner.onLine === 0 && !corner.onDock, JSON.stringify(corner))
  const out = await p.evaluate((IN) => IN.filter((id) => document.querySelector(`[data-desk="${id}"], .dock [data-dock-app="${id}"]`)), IN)
  check('QuickTime Player, Updates, Weather and Investor Portal are not out on the desk any more, nor in the Dock: the line is the ten that are left', out.length === 0 && (await line(p)).line === LINE, out.join(' '))
  // (the room kept at the desk's foot is the Bench's: the line ends over it, in as many lines as the desk's height takes)
  const sized = []
  for (const [w, h] of [[1440, 900], [1280, 720], [1920, 1200], [1280, 600], [1100, 520]]) {
    await p.setViewportSize({ width: w, height: h })
    await p.waitForTimeout(400)
    const c = await bench(p)
    sized.push(`${w}x${h} ${c.lines} ${c.corner && c.right === 10 && c.foot === 10 && !c.onLine && !c.onDock ? 'clear' : JSON.stringify(c)}`)
  }
  check('at each size of desk it is in that corner, and the line ends clear of it: five and five at 1440 by 900 and at 1280 by 720, one line of ten on a tall desk, and three lines and four on short ones', sized.join(' | ') === '1440x900 5+5 clear | 1280x720 5+5 clear | 1920x1200 10 clear | 1280x600 4+3+3 clear | 1100x520 3+3+2+2 clear', sized.join(' | '))
  // (a desk narrower than the Dock and the Bench side by side: 760 across, the narrowest computer these checks
  // have. The Bench is beside the Dock, not on it)
  await p.setViewportSize({ width: A.DEVICES.narrow.w, height: A.DEVICES.narrow.h })
  await p.waitForTimeout(400)
  corner = await bench(p)
  check('on a narrow desk too, 760 across, the Bench is clear of the Dock and of the line', corner.onLine === 0 && !corner.onDock, JSON.stringify(corner))
  await p.setViewportSize({ width: A.DEVICES.desktop.w, height: A.DEVICES.desktop.h })
  await p.waitForTimeout(400)

  // one click picks it, as it picks any icon on the desk; a double-click opens it, as a folder opens on a Mac
  await p.locator('[data-desk="bench"]').click()
  await p.waitForTimeout(300)
  const picked = await p.evaluate(() => ({ picked: document.querySelector('[data-desk="bench"]').hasAttribute('data-picked'), open: document.querySelectorAll('.wf[data-open]').length }))
  check('one click picks it, and opens nothing', picked.picked && picked.open === 0, JSON.stringify(picked))
  await p.mouse.click(700, 420)
  await p.waitForTimeout(200)
  await p.locator('[data-desk="bench"]').dblclick()
  await p.waitForSelector(`${B}[data-open] .bench__item`, { timeout: 15000 })
  await p.waitForTimeout(700)
  const folder = await p.evaluate((B) => {
    const w = document.querySelector(B)
    const items = [...w.querySelectorAll('.bench__items button.bench__item')]
    const tops = items.map((i) => Math.round(i.getBoundingClientRect().top))
    const lefts = items.map((i) => Math.round(i.getBoundingClientRect().left))
    return { front: document.querySelector('.wf[data-active]')?.dataset.app, tab: document.title, menu: document.querySelector('.menubar__menu[data-strong] .menubar__title')?.textContent, bar: w.querySelector('.ss-window__title')?.textContent, list: w.querySelector('.bench__items').getAttribute('aria-label'), ids: items.map((i) => i.dataset.bench).join(' '), names: items.map((i) => i.querySelector('.bench__name').textContent).join(' | '), says: items.map((i) => i.getAttribute('aria-label')).join(' | '), drawn: items.map((i) => (i.querySelector('.bench__icon svg.folder-icon') ? 'folder' : i.querySelector('.bench__icon svg.app-icon') ? 'app' : 'nothing')).join(' '), locks: items.filter((i) => i.querySelector('[data-lock]')).map((i) => i.dataset.bench).join(' '), under: items.every((i) => i.querySelector('.bench__name').getBoundingClientRect().top >= i.querySelector('.bench__icon').getBoundingClientRect().bottom), inOrder: tops.every((y) => y === tops[0]) && lefts.every((x, n) => n === 0 || x > lefts[n - 1]), foot: w.querySelector('.portal__foot')?.textContent.trim(), links: w.querySelectorAll('a').length }
  }, B)
  check('a double-click opens it: a window in front, named Bench in its bar, in the menu bar and in the tab', folder.front === 'bench' && folder.bar === 'Bench' && folder.menu === 'Bench' && /^Bench · /.test(folder.tab), JSON.stringify(folder))
  check('in it are the four, as icons with their names under them, in their order along one line: QuickTime Player, Updates, Weather and Investor Portal', folder.ids === IN.join(' ') && folder.names === A.IN_BENCH.map(([, name]) => name).join(' | ') && folder.list === 'In Bench' && folder.under && folder.inOrder, JSON.stringify(folder))
  check('the two apps are under their own icons and the two folders are folders; Updates, which is locked to a visitor, has its lock and says so', folder.drawn === 'app folder app folder' && folder.locks === 'updates' && folder.says === 'QuickTime Player | Updates, locked | Weather | Investor Portal', JSON.stringify({ drawn: folder.drawn, locks: folder.locks, says: folder.says }))
  check('its foot says how many things are in it: 4 items', folder.foot === '4 items' && folder.links === 0, String(folder.foot))

  // each opens, with one click, what it opened when it was out on the desk; the Bench stays open behind it
  /** One of the four, opened from the Bench: which window is in front, how it is named, and what is open. */
  const opens = async (id) => {
    await A.fromBench(p, id)
    await p.waitForSelector(`.wf[data-app="${id}"][data-open]`, { timeout: 15000 })
    await p.waitForTimeout(900)
    return p.evaluate(() => ({ front: document.querySelector('.wf[data-active]')?.dataset.app, tab: document.title, menu: document.querySelector('.menubar__menu[data-strong] .menubar__title')?.textContent, open: [...document.querySelectorAll('.wf[data-open]')].map((w) => w.dataset.app).sort().join(' '), sheet: document.querySelectorAll('.account').length }))
  }
  const shut = async (id) => { await p.locator(`.wf[data-app="${id}"] button[aria-label^="Close"]`).click(); await p.waitForTimeout(500) }
  let got = await opens('quicktime')
  const film = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="quicktime"]'); const list = [...w.querySelectorAll('.qt-list button')]; return { name: w.querySelector('.qt-name')?.textContent, first: list[0]?.innerText.replace(/\s+/g, ' ').trim(), on: list.findIndex((b) => b.getAttribute('aria-current')), big: w.querySelector('.qt-big')?.getAttribute('aria-label') } })
  check('QuickTime Player opens from it, in front, on its first film, which waits to be played', got.front === 'quicktime' && got.menu === 'QuickTime Player' && /^QuickTime Player · /.test(got.tab) && got.open === 'bench quicktime' && !!film.name && film.on === 0 && film.first.startsWith(film.name) && film.big === `Play ${film.name}`, JSON.stringify({ got, film }))
  await shut('quicktime')
  got = await opens('weather')
  const sky = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="weather"]'); return { app: !!w.querySelector('.wt-app'), says: w.innerText.replace(/\s+/g, ' ').slice(0, 60), widget: document.querySelectorAll('.sf').length } })
  check('Weather opens from it, in front: the forecast, San Francisco’s first; and still no widget is on the desk', got.front === 'weather' && got.menu === 'Weather' && /^Weather · /.test(got.tab) && got.open === 'bench weather' && sky.app && /^San Francisco .*58°/.test(sky.says) && sky.widget === 0, JSON.stringify({ got, sky }))
  await shut('weather')
  got = await opens('portal')
  const empty = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="portal"]'); return { bar: w.querySelector('.ss-window__title')?.textContent, foot: w.querySelector('.portal__foot')?.textContent, things: w.querySelector('.portal__empty')?.children.length } })
  check('Investor Portal opens from it, in front: the folder with nothing in it', got.front === 'portal' && got.menu === 'Investor Portal' && got.open === 'bench portal' && empty.bar === 'Investor Portal' && empty.foot === '0 items' && empty.things === 0, JSON.stringify({ got, empty }))
  await shut('portal')
  // (Updates, to a visitor, as its icon on the desk had it: with an update that is for everyone, its window opens,
  // and the way in is under its list. Only a folder with nothing in it that anyone may read lets Log In down at once)
  got = await opens('updates')
  const anyone = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="updates"]'); return { rows: [...w.querySelectorAll('.upd-row')].map((r) => r.dataset.state).join(' '), ways: [...w.querySelectorAll('.upd-note button')].map((b) => b.textContent.trim()).join(' | ') } })
  check('Updates opens from it for a visitor as it did from the desk: in front, the update that is for everyone to read and the rest locked, and Log In under them', got.front === 'updates' && got.menu === 'Updates' && got.open === 'bench updates' && got.sheet === 0 && anyone.rows === 'closed closed closed open' && anyone.ways === 'Log In | Enquire about becoming an LP', JSON.stringify({ got, anyone }))
  await p.locator('.wf[data-app="updates"] .upd-note .v-btn').click()
  await p.waitForTimeout(400)
  const asked = await p.evaluate(() => ({ head: document.querySelector('.account__head')?.textContent, lead: document.querySelector('.account__lead')?.textContent }))
  check('and its Log In lets the sheet down, which says it is for Updates', asked.head === 'Log in to open Updates' && asked.lead === 'Updates is for Shrug’s LPs. Log in with your LP email.', JSON.stringify(asked))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  await shut('updates')
  await shut('bench')
  check('closed, the Bench’s window is gone and its folder is where it was, in the corner', (await p.locator('.wf[data-open]').count()) === 0 && (await bench(p)).corner && (await line(p)).corner === 'bench')
  check('nothing went wrong on the way (the Bench)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- Write (Dom, 30 Nov: "Make a blank app called Write (Notion logo)", and then "Add a Notion app with a simple
  // list of pages on the left (I will link to these later, just do templates for now)"): on the desk and not in
  // the Dock; a list of pages down the left, and the one that is open beside it. The pages are templates
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForSelector('[data-desk="write"]', { timeout: 20000 })
  await p.waitForTimeout(1200)
  const N = '.wf[data-app="write"]'
  const mark = await p.evaluate(() => { const ids = [...document.querySelectorAll('.desk .desk__item')].map((i) => i.dataset.desk); const b = document.querySelector('[data-desk="write"]'); const paths = [...b.querySelectorAll('.desk__icon svg.app-icon path')]; return { before: ids[ids.indexOf('write') - 1], last: ids[ids.length - 1], says: b.getAttribute('aria-label'), name: b.querySelector('.desk__name').textContent, tile: paths[paths.length - 2]?.getAttribute('fill'), ink: paths[paths.length - 1]?.getAttribute('fill'), drawn: (paths[paths.length - 1]?.getAttribute('d') ?? '').slice(0, 22), dock: document.querySelectorAll('.dock [data-dock-app="write"]').length } })
  // (Notion's mark, as the Simple Icons set publishes its outline: black, on a white tile)
  check('Write is on the desk, after Hall of Fame and the last of the line, under Notion’s mark: black on a white tile. It is not in the Dock', mark.before === 'halloffame' && mark.last === 'write' && mark.says === 'Write, desktop icon' && mark.name === 'Write' && mark.tile === '#fff' && mark.ink === '#111' && mark.drawn.startsWith('M4.459 4.208c.746.606') && mark.dock === 0, JSON.stringify(mark))
  await p.locator('[data-desk="write"]').dblclick()
  await p.waitForSelector(`${N}[data-open] .pg-row`, { timeout: 15000 })
  await p.waitForTimeout(800)
  /** The Write window: its list of pages (the open one starred), and the page beside it. */
  const pages = (p) => p.evaluate((N) => {
    const w = document.querySelector(N)
    const side = w.querySelector('nav.pg-side')
    const page = w.querySelector('article.pg')
    const rows = [...side.querySelectorAll('.pg-pages button.pg-row')]
    const icon = page.querySelector('.pg-icon')?.textContent ?? ''
    return { front: document.querySelector('.wf[data-active]')?.dataset.app, tab: document.title, menu: document.querySelector('.menubar__menu[data-strong] .menubar__title')?.textContent, win: !!w.querySelector('.pgwin'), side: side.getAttribute('aria-label'), left: side.getBoundingClientRect().right <= page.getBoundingClientRect().left + 1, field: `${side.querySelector('.pg-search input')?.type}:${side.querySelector('.pg-search input')?.getAttribute('aria-label')}:${side.querySelector('.pg-search input')?.placeholder}`, heading: side.querySelector('.pg-label')?.textContent, rows: rows.map((r) => `${r.querySelector('.pg-row__name').textContent}${r.getAttribute('aria-current') === 'page' ? '*' : ''}`), pictures: rows.every((r) => r.querySelector('.pg-row__icon')?.textContent.trim().length > 0), none: side.querySelector('.pg-none')?.textContent.trim() ?? null, said: side.querySelector('.pg-none')?.getAttribute('role') ?? null, crumb: w.querySelector('.pg-crumb b')?.textContent, named: page.getAttribute('aria-label'), title: page.querySelector('h1.pg-title')?.textContent, lines: [...page.querySelectorAll('.pg-h, .pg-p, .pg-quote, .pg-list li, .pg-todos li')].map((el) => el.textContent.trim()), rest: page.querySelector('.pg-page').innerText.replace(icon, '').replace(/\[[^\[\]]*\]/g, '').trim(), boxes: [...page.querySelectorAll('.pg-todos .pg-box')].map((b) => b.getAttribute('aria-label')).join(' | '), typed: w.querySelectorAll('input, textarea, select, [contenteditable]').length, links: w.querySelectorAll('a').length }
  }, N)
  let pg = await pages(p)
  check('opened, it is a window in front, named Write in the menu bar and in the tab', pg.front === 'write' && pg.win && pg.menu === 'Write' && /^Write · /.test(pg.tab), JSON.stringify({ front: pg.front, menu: pg.menu, tab: pg.tab }))
  check('down its left is the list of pages, under a field to search them: Memo, List, Checklist, Notes and Letter, each with its small picture', pg.side === 'Pages' && pg.left && pg.field === 'text:Search the pages:Search' && pg.heading === 'Pages' && pg.rows.map((r) => r.replace('*', '')).join(' | ') === '[Memo] | [List] | [Checklist] | [Notes] | [Letter]' && pg.pictures && pg.none === null, JSON.stringify(pg))
  check('the first of them is open beside the list: marked in it as the one that is open, named in the window’s bar, and its title over what it says', pg.rows.join(' | ') === '[Memo]* | [List] | [Checklist] | [Notes] | [Letter]' && pg.crumb === '[Memo]' && pg.named === '[Memo]' && pg.title === '[Memo]' && pg.lines.length === 5 && pg.lines[0] === '[A paragraph that says what this page is about.]', JSON.stringify({ rows: pg.rows, crumb: pg.crumb, title: pg.title, lines: pg.lines }))
  // every page in turn: choosing it shows it and marks it, and all that it says is still to be written
  const each = []
  for (const name of ['[List]', '[Checklist]', '[Notes]', '[Letter]', '[Memo]']) {
    await p.locator(`${N} .pg-row`, { hasText: name }).click()
    await p.waitForTimeout(300)
    const one = await pages(p)
    each.push({ name, shown: one.title === name && one.crumb === name && one.named === name, marked: one.rows.filter((r) => r.endsWith('*')).join() === `${name}*`, lines: one.lines.length, template: /^\[[^\[\]]+\]$/.test(one.title ?? '') && one.lines.length > 0 && one.lines.every((l) => /^\[[^\[\]]+\]$/.test(l)) && one.rest === '', boxes: one.boxes })
  }
  check('choosing another page shows it in the first one’s place, and marks it, and no other, as the one that is open', each.every((one) => one.shown && one.marked), JSON.stringify(each))
  check('the pages are templates: the name of each and every line of it is in square brackets, still to be written', each.every((one) => one.template), JSON.stringify(each))
  pg = await pages(p)
  check('a checklist’s boxes say which are done; nothing in the window is typed into but the search, and no page links anywhere yet', each.find((one) => one.name === '[Checklist]').boxes === 'Done | To do | To do' && pg.typed === 1 && pg.links === 0, JSON.stringify({ boxes: each.find((one) => one.name === '[Checklist]').boxes, typed: pg.typed, links: pg.links }))
  // the search: by a page's name, and by what it says
  await p.locator(`${N} .pg-row`, { hasText: '[Checklist]' }).click()
  await p.locator(`${N} .pg-search input`).fill('letter')
  await p.waitForTimeout(300)
  pg = await pages(p)
  check('the search field narrows the list to the pages that have what is typed; the page that is open stays open', pg.rows.join(' | ') === '[Letter]' && pg.title === '[Checklist]' && pg.none === null, JSON.stringify({ rows: pg.rows, title: pg.title }))
  await p.locator(`${N} .pg-search input`).fill('  SECTION ')
  await p.waitForTimeout(300)
  pg = await pages(p)
  check('it looks in what a page says as well as its name, whatever the case and the spaces about it', pg.rows.join(' | ') === '[Notes]', pg.rows.join(' | '))
  await p.locator(`${N} .pg-search input`).fill('zebra')
  await p.waitForTimeout(300)
  pg = await pages(p)
  check('when nothing matches, the list is empty and says so, to be heard too: No pages for “zebra”', pg.rows.length === 0 && pg.none === 'No pages for “zebra”' && pg.said === 'status' && pg.title === '[Checklist]', JSON.stringify({ rows: pg.rows, none: pg.none, said: pg.said }))
  await p.locator(`${N} .pg-search input`).fill('')
  await p.waitForTimeout(300)
  pg = await pages(p)
  check('cleared, the list is whole again, with the open page marked in it', pg.rows.join(' | ') === '[Memo] | [List] | [Checklist]* | [Notes] | [Letter]' && pg.none === null, pg.rows.join(' | '))
  check('nothing went wrong on the way (Write)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- someone logged in opens their card for the first time: the card, with no way to sign in before it
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForSelector('.menubar__login', { timeout: 20000 })
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('quinn.card@example.com')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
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
