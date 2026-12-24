// The apps out on the desk, and what else step 5 of design/v1 added: the Film, which QuickTime Player opens;
// Photo Booth; Song (which was Spotify); YouTube; the sections of pictures in Wallpapers; a message to Shrug, in
// Messages; and Weather. And Apps (Dom, 1 Dec; the Bench folder, from 30 Nov until then), in the desk's corner, which QuickTime Player
// and Weather open from now, with Updates and Investor Portal.
// (What goes in several of them has not been supplied yet: the films, the episodes, the videos and the
// photographs are stand-ins or templated, as src/data says of each, and that is what these hold them to.)
//   node desk-apps.cjs http://127.0.0.1:4273/
const { chromium } = require('playwright')
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  const front = (p) => p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app ?? null)
  const dock = (p) => p.evaluate(() => [...document.querySelector('.dock__shelf').children].map((el) => (el.classList.contains('dock__rule') ? '|' : `${el.dataset.dockApp}${el.hasAttribute('data-open') ? '*' : ''}`)).join(' '))
  const sizeOf = (p, app) => p.evaluate((app) => { const r = document.querySelector(`.wf[data-app="${app}"]`).getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}` }, app)
  const openFromDesk = async (p, id, app = id) => {
    await p.locator(`[data-desk="${id}"]`).dblclick()
    await p.waitForSelector(`.wf[data-app="${app}"][data-open]`, { timeout: 15000 })
    await p.waitForTimeout(700)
  }
  /** Opens one of those kept in Apps and not out on the desk or in the Dock (lib.cjs): the panel, then its icon there. */
  const openFromBench = async (p, id) => {
    await A.fromApps(p, id)
    await p.waitForSelector(`.wf[data-app="${id}"][data-open]`, { timeout: 15000 })
    await p.waitForTimeout(700)
  }
  const close = async (p, app) => { await p.locator(`.wf[data-app="${app}"] button[aria-label^="Close"]`).click(); await p.waitForTimeout(500) }

  // ---- the desk
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1600)
  // (30 Nov, Dom: ten in the line down the right. Updates, Investor Portal, QuickTime and Weather are not out on
  // the desk any more: they are in Apps (a folder, Bench, until 1 Dec), which stands by itself in the desk's bottom left corner (the right until 2 Dec) and
  // is not one of the line. So the line is measured without it, and Apps where it stands)
  const desk = await p.evaluate(() => { const items = [...document.querySelectorAll('.desk .desk__item')]; const rects = items.map((i) => i.getBoundingClientRect()); const dockTop = document.querySelector('.dock__shelf').getBoundingClientRect().top; return { ids: items.map((i) => i.dataset.desk).join(' '), says: items.map((i) => i.getAttribute('aria-label')).join(' | '), clear: rects.every((r) => r.bottom <= dockTop), drawn: items.every((i) => !!i.querySelector('svg')) } })
  // (the one-pager and Notepad are in Apps since 2 Dec, and not out on the desk: Dom. Write was with them until 7 Dec,
  // and is the last of the line now: "Write should be on the desktop")
  // (Song is in Apps since the evening of 2 Dec, and ModRetro, Photo Booth and Hall of Fame stand up the left over Apps: Dom)
  check('the desk has, down its right side: Accredited Investors Only, Portfolio, Wallpapers, YouTube, Netflix, Figma, Write', desk.ids === A.DESK.map(([id]) => id).join(' ') && desk.says === A.DESK.map(([, says]) => says).join(' | '), desk.says)
  const corner = await p.evaluate(([bench, inBench]) => { const b = document.querySelector(`[data-desk="${bench}"]`); return { says: b?.getAttribute('aria-label') ?? null, name: b?.querySelector('.desk__name')?.textContent ?? null, drawn: !!b?.querySelector('.desk__icon svg'), alone: !!b && !b.closest('.desk') && !!b.closest('.desk-free') && b.closest('.desk__cell').hasAttribute('data-corner'), all: [...document.querySelectorAll('.desk__item')].map((i) => i.dataset.desk).join(' '), out: inBench.filter((id) => document.querySelector(`[data-desk="${id}"]`)).join(' ') } }, [A.APPS[0], A.IN_APPS.map(([id]) => id)])
  check('and, not in the line: Apps, under its name, with the three that stand over it. Updates, Investor Portal, QuickTime and Weather, Case Studies, Notepad, the one-pager and Song are not out on the desk (they are in it)', corner.says === A.APPS[1] && corner.name === 'Apps' && corner.drawn && corner.alone && corner.all === [...A.DESK.map(([id]) => id), ...A.UP_LEFT.map(([id]) => id), A.APPS[0]].join(' ') && corner.out === '', JSON.stringify(corner))
  // (27 Nov: nothing on the desk is ever drawn smaller, or brought closer together. There are seven of them in the
  // line now (the one-pager and Notepad went into Apps on 2 Dec, and that evening Song too, and ModRetro, Photo
  // Booth and Hall of Fame went up the left; Netflix came on 3 Dec, Write came back out on 7 Dec, and Figma came on
  // 8 Dec), which is one line on a screen 900 tall, two on a short one, and three on the shortest.
  // On a screen too short for that they are in as many lines as it takes, as even as can be made.
  // The first of them, Accredited Investors Only, has its name on two lines, so its place in the line is a line
  // of its name taller: how far apart they are is measured from the second to the third.
  // Apps is in its corner whatever the screen: the bottom left since 2 Dec (Dom: "Can you put the Apps app in the
  // other bottom corner?"), beside the Dock, never on it, and nothing of the line over it)
  const laid = () => p.evaluate(() => {
    const rects = [...document.querySelectorAll('.desk .desk__item')].map((i) => i.getBoundingClientRect())
    const dock = document.querySelector('.dock__shelf').getBoundingClientRect()
    const lefts = [...new Set(rects.map((r) => Math.round(r.left)))]
    const folder = document.querySelector('[data-desk="apps"]')
    const b = folder.getBoundingClientRect()
    // (the icons over Apps: those of the line that it stands under)
    const over = rects.filter((r) => r.left < b.right && b.left < r.right)
    return {
      lines: lefts.length,
      each: lefts.map((l) => rects.filter((r) => Math.round(r.left) === l).length).join('+'),
      clear: rects.every((r) => r.bottom <= dock.top && r.left >= 0),
      firstRight: rects[0].left >= Math.max(...rects.map((r) => r.left)) - 1,
      first: Math.round(rects[1].top - rects[0].top),
      // (two after the first in one line: the first's name is on two lines)
      pitch: (() => { const i = rects.findIndex((r, n) => n > 0 && rects[n + 1] && Math.round(rects[n + 1].left) === Math.round(r.left)); return i < 0 ? null : Math.round(rects[i + 1].top - rects[i].top) })(),
      // (each of a second line on the row of the one beside it in the first)
      onRows: (() => { const cols = lefts.map((l) => rects.filter((r) => Math.round(r.left) === l)); return cols.length < 2 || cols[1].every((r, n) => Math.abs(r.top - cols[0][n].top) <= 1) })(),
      icon: Math.round(document.querySelector('.desk .desk__icon').getBoundingClientRect().height),
      named: [...document.querySelectorAll('.desk .desk__name')].every((n) => n.getBoundingClientRect().height >= 14),
      bench: {
        right: Math.round(innerWidth - b.right),
        left: Math.round(b.left),
        bottom: Math.round(innerHeight - b.bottom),
        // beside the Dock: level with it, and to its right
        level: b.bottom > dock.top && b.top < dock.bottom,
        beside: Math.round(b.left - dock.right),
        besideLeft: Math.round(dock.left - b.right),
        onDock: b.left < dock.right && dock.left < b.right && b.top < dock.bottom && dock.top < b.bottom,
        // how far under the lowest icon over it, and whether any icon of the line is within 12 of it
        under: over.length ? Math.round(b.top - Math.max(...over.map((r) => r.bottom))) : null,
        touches: rects.some((r) => r.left - 12 < b.right && b.left < r.right + 12 && r.top - 12 < b.bottom && b.top < r.bottom + 12),
        icon: Math.round(folder.querySelector('.desk__icon').getBoundingClientRect().height),
        named: folder.querySelector('.desk__name').getBoundingClientRect().height >= 14,
      },
      // The three up the left over Apps, from the top down: each one's middle across, its top, which column it is in,
      // and whether any of them, or Apps, is on the art's widget or another of them
      up: (() => {
        const els = [...document.querySelectorAll('.desk-free [data-column] .desk__item')]
        const rs = els.map((el) => el.getBoundingClientRect())
        const widget = document.querySelector('.aw')
        const w = widget && widget.getClientRects().length ? widget.getBoundingClientRect() : null
        const all = [...rs, b]
        const on = (x, y) => x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom
        const order = els.map((el, i) => ({ id: el.dataset.desk, mid: Math.round(rs[i].left + rs[i].width / 2), top: Math.round(rs[i].top), left: Math.round(rs[i].left), bottom: Math.round(innerHeight - rs[i].bottom) })).sort((x, y) => x.left - y.left || x.top - y.top)
        return { order, apps: { mid: Math.round(b.left + b.width / 2), top: Math.round(b.top) }, widget: !!w, onWidget: !!w && all.some((r) => on(r, w)), onEachOther: all.some((x, i) => all.some((y, j) => i < j && on(x, y))), underBar: all.every((r) => r.top >= 34) }
      })(),
    }
  })
  /** The three up the left in one column over Apps, from the top ModRetro, Photo Booth and Hall of Fame: each on Apps'
   * own middle, at the line's own spacing (96 from one's top to the next), the last 96 over Apps; on nothing. */
  const upOver = (l) => l.up.order.map((x) => x.id).join(' ') === A.UP_LEFT.map(([id]) => id).join(' ') && l.up.order.every((x) => x.mid === l.up.apps.mid) && l.up.order.every((x, i) => (l.up.order[i + 1]?.top ?? l.up.apps.top) - x.top === 96) && !l.up.onWidget && !l.up.onEachOther && l.up.underBar
  /** Apps where it belongs: in the bottom left corner under its name, as far from the left edge and the foot as it
   * stood from the right and the foot until 2 Dec (10 and 10), beside the Dock and not on it, and with nothing of the
   * line over it or near it (the line is down the right). */
  const inCorner = (b) => b.left === 10 && b.bottom === 10 && b.level && b.besideLeft > 0 && !b.onDock && b.under === null && !b.touches && b.named
  const tall = await laid()
  check('they are in one line on a 1440 by 900 screen, each with its icon, clear of the Dock', desk.clear && desk.drawn && tall.lines === 1 && tall.each === '7' && tall.firstRight && tall.pitch === 96 && tall.icon === 61 && tall.clear, JSON.stringify({ desk, tall }))
  check('the first of them, whose name is on two lines, has a line of its name more under it than the others have', tall.first === 111 && tall.named, JSON.stringify({ first: tall.first, pitch: tall.pitch }))
  check('Apps is in the bottom left corner of the desk, 10 from the left edge and 10 from the foot, beside the Dock and not on it, and nothing of the line is over it', inCorner(tall.bench), JSON.stringify(tall.bench))
  check('up the left over it, in one column on its middle, at the line’s spacing: from the top ModRetro, Photo Booth and Hall of Fame, Hall of Fame 96 over Apps; none on another, nor on the art’s widget over them', upOver(tall), JSON.stringify(tall.up))
  check('and it is drawn the size the icons of the line are: nothing on the desk is larger or smaller than the rest', tall.bench.icon === tall.icon, JSON.stringify({ bench: tall.bench.icon, line: tall.icon }))
  await p.setViewportSize({ width: 1440, height: 1300 })
  await p.waitForTimeout(500)
  const single = await laid()
  check('on a tall screen they are one line', single.lines === 1 && single.each === '7' && single.pitch === 96 && single.icon === 61 && single.named && single.clear, JSON.stringify(single))
  check('…and Apps is still in its corner at the left, touching nothing, with the three in their column over it', inCorner(single.bench) && upOver(single), JSON.stringify({ bench: single.bench, up: single.up }))
  await p.setViewportSize({ width: 1280, height: 600 })
  await p.waitForTimeout(500)
  const short = await laid()
  // (seven since Figma came, Dom, 8 Dec: 600 high has room for four down the side, and the other three go into a
  // second line)
  check('on a short screen the icons are the size and as far apart as they always are, in as many lines as it takes and as even as can be made (four and three), the first still at the right, each with its name, none under the Dock', short.lines === 2 && short.each === '4+3' && short.onRows && short.pitch === 96 && short.icon === 61 && short.firstRight && short.named && short.clear, JSON.stringify({ short }))
  check('…and Apps is in its corner at the left, beside the Dock, touching nothing, the three in their column over it (the art’s widget is not shown on a screen this short)', inCorner(short.bench) && upOver(short), JSON.stringify({ bench: short.bench, up: short.up }))
  await p.setViewportSize({ width: 1280, height: 500 })
  await p.waitForTimeout(500)
  const shortest = await laid()
  check('and on the shortest they are still that size, in as many lines as it takes and as even as can be made (three, two and two, the others on the first’s rows), none under the Dock', shortest.lines === 3 && shortest.each === '3+2+2' && shortest.clear && shortest.firstRight && shortest.onRows && shortest.icon === 61, JSON.stringify(shortest))
  check('…with Apps still in its corner, beside the Dock, touching neither', inCorner(shortest.bench), JSON.stringify(shortest.bench))
  // 1280 by 660 shows the art's widget, 205 square since 3 Dec (between its small size and its large one: Dom), and has
  // the height under it for all three over Apps (with the widget at 246, 2 Dec, it had room for two)
  await p.setViewportSize({ width: 1280, height: 660 })
  await p.waitForTimeout(500)
  const short660 = await laid()
  check('on a short screen with the art’s widget (1280 by 660), the three stand in their one column over Apps, under the widget and on nothing', inCorner(short660.bench) && upOver(short660) && short660.up.widget, JSON.stringify({ bench: short660.bench, up: short660.up }))
  // Where the column has not the height under the art's widget for all three, the rest stand in a second column to the
  // right of the first, filled from the foot, rather than smaller or on the widget: 1280 by 641, the shortest screen
  // that shows the widget, has room over Apps for two
  await p.setViewportSize({ width: 1280, height: 641 })
  await p.waitForTimeout(500)
  const two = await laid()
  const second = two.up.order
  check('on a screen with the art’s widget and not the height for the three over Apps (1280 by 641), Hall of Fame and Photo Booth stand over Apps and ModRetro beside it in a second column, filled from the foot: at Apps’ foot, a place and the line’s air to its right; nothing on the widget or on another', second.map((x) => x.id).join(' ') === 'photobooth halloffame modretro' && second[0].mid === two.up.apps.mid && second[1].mid === two.up.apps.mid && second[2].left === 110 && second[2].bottom === 10 && two.up.widget && !two.up.onWidget && !two.up.onEachOther, JSON.stringify(two.up))
  // (a narrow screen: the Dock, which is in the middle, comes nearly to the desk's sides, and there is less
  // beside it than Apps is wide)
  await p.setViewportSize({ width: A.DEVICES.narrow.w, height: A.DEVICES.narrow.h })
  await p.waitForTimeout(500)
  const narrow = await laid()
  check('on a narrow screen (760 by 600), where there is not the room beside the Dock, Apps is still not on the Dock or under it, and still clear of the line', !narrow.bench.onDock && !narrow.bench.touches && narrow.bench.named && narrow.clear, JSON.stringify(narrow))
  await p.setViewportSize({ width: 1440, height: 900 })
  await p.waitForTimeout(500)

  // ---- Apps (Dom, 1 Dec; it took the place of the Bench folder of 30 Nov): a panel over the desk and no window,
  //      with the eight in it set out by name as icons with their names under them. Each opens, with one click,
  //      what it opened when it was out on the desk, and the panel goes (desk-extras.cjs holds its field, its
  //      keys and its measures)
  await A.apps(p)
  const B = A.APPS_PANEL
  const folder = await p.evaluate((B) => { const w = document.querySelector(B); const items = [...w.querySelectorAll('button.appsp__app')]; return { role: w.getAttribute('role'), label: w.getAttribute('aria-label'), page: document.title, windows: document.querySelectorAll('.wf[data-open]').length, list: w.querySelector('.appsp__grid')?.getAttribute('aria-label') ?? null, ids: items.map((b) => b.dataset.apps).join(' '), names: items.map((b) => b.querySelector('.appsp__name').textContent).join(' | '), says: items.map((b) => b.getAttribute('aria-label')).join(' | '), drawn: items.every((b) => !!b.querySelector('.appsp__icon svg')), across: new Set(items.map((b) => Math.round(b.getBoundingClientRect().top))).size, shown: items.every((b) => { const r = b.getBoundingClientRect(); const o = w.getBoundingClientRect(); return r.left >= o.left && r.right <= o.right && r.top >= o.top && r.bottom <= o.bottom }) } }, B)
  check('a double-click on Apps lets it down, a panel under that name and no window: its eight icons, each under its name, in the order of their names (Case Studies, Investor Portal, Notepad, One-pager, QuickTime Player, Song, Updates, Weather), in two lines: seven along the first, and Weather under them', folder.role === 'dialog' && folder.label === 'Apps' && folder.windows === 0 && folder.page === 'Shrug' && folder.list === 'Apps' && folder.ids === A.IN_APPS.map(([id]) => id).join(' ') && folder.names === A.IN_APPS.map(([, name]) => name).join(' | ') && folder.drawn && folder.across === 2 && folder.shown, JSON.stringify(folder))
  check('each says its name, and Updates that it is locked, for someone who is not one of Shrug’s LPs', folder.says === A.IN_APPS.map(([id, name]) => (id === 'updates' ? `${name}, locked` : name)).join(' | '), folder.says)
  check('Apps is not in the Dock while it is up', (await dock(p)) === A.DOCK_IDS.join(' '), await dock(p))
  // (QuickTime Player's icon in it, looked at while the panel is up: it is checked with the player, below)
  const qtInApps = await p.evaluate((sel) => document.querySelector(`${sel} image`)?.getAttribute('href') ?? null, A.inApps('quicktime'))
  const opened = []
  // (the one-pager is a document: it opens in Preview, as it did from its file on the desk)
  const windowOf = (id) => (id === 'one-pager' ? 'preview' : id)
  for (const [id] of A.IN_APPS) {
    await A.fromApps(p, id)
    await p.waitForSelector(`.wf[data-app="${windowOf(id)}"][data-open]`, { timeout: 15000 }).catch(() => {})
    await p.waitForTimeout(700)
    opened.push(`${id}: ${(await front(p)) === windowOf(id) && (await p.locator(B).count()) === 0 ? await p.evaluate((id) => document.querySelector(`.wf[data-app="${id}"]`).getAttribute('aria-label'), windowOf(id)) : 'not opened'}`)
    if ((await front(p)) === windowOf(id)) await close(p, windowOf(id))
  }
  check('one click on each of the eight opens its own window, in front, and the panel goes: Case Studies, Investor Portal, Notepad, the one-pager in Preview, QuickTime Player, Song, Updates and Weather', opened.join(' | ') === A.IN_APPS.map(([id, name]) => `${id}: ${id === 'one-pager' ? 'Preview' : name}`).join(' | ') && (await front(p)) === null, opened.join(' | '))

  // (Case Studies and Notepad, which were in the Dock or out on the desk until 2 Dec, and Write, which is out on the
  // desk again since 7 Dec and is opened from there, stand in the Dock after
  // its rule while they are open, as any app does that is not kept there, and leave it when they are closed)
  const guests = []
  for (const id of ['terminal', 'notepad', 'write', 'spotify']) {
    await openFromBench(p, id)
    guests.push(`${id}: ${await dock(p)}`)
    await close(p, id)
    guests.push(`${id} closed: ${await dock(p)}`)
  }
  check('Case Studies, Notepad and Song, opened from Apps, and Write, opened from the desk, are in the Dock after its rule while they are open, with the mark of something running, and leave it when closed', guests.join(' / ') === ['terminal', 'notepad', 'write', 'spotify'].map((id) => `${id}: ${A.DOCK_IDS.join(' ')} | ${id}* / ${id} closed: ${A.DOCK_IDS.join(' ')}`).join(' / '), guests.join(' / '))

  // ---- QuickTime Player, under its own icon, which is in Apps now and not out on the desk (Dom, 30 Nov and 1 Dec)
  await openFromBench(p, 'quicktime')
  const qt = (p) => p.evaluate(() => { const w = document.querySelector('.wf[data-app="quicktime"]'); const q = w.querySelector('.qt'); return { status: q.dataset.status, name: w.querySelector('.qt-name').textContent, lcd: w.querySelector('.qt-lcd').innerText.replace(/\s+/g, ' ').trim(), play: w.querySelector('.qt-b.play').getAttribute('aria-label'), big: !!w.querySelector('.qt-big'), over: w.querySelector('.qt-over')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null, list: [...w.querySelectorAll('.qt-list button')].map((b) => `${b.innerText.replace(/\s+/g, ' ').trim()}${b.getAttribute('aria-current') ? '*' : ''}`).join(' | '), lab: w.querySelector('.qt-well .lab')?.textContent ?? null, fits: q.scrollHeight <= q.clientHeight } })
  let q = await qt(p)
  check('its icon in Apps opens QuickTime Player: 748 across, in front, on its poster, the film’s name in its bar, and nothing written over the picture', (await sizeOf(p, 'quicktime')).startsWith('748x') && (await front(p)) === 'quicktime' && q.status === 'poster' && q.name === 'Film' && q.big && q.lab === null && q.fits, JSON.stringify(q))
  const qtIcon = await p.evaluate((bench) => ({ bench, mid: (() => { const b = document.querySelector('.qt-big').getBoundingClientRect(); const g = document.querySelector('.qt-big svg').getBoundingClientRect(); return Math.round(Math.abs(g.left + g.width / 2 - (b.left + b.width / 2)) + Math.abs(g.top + g.height / 2 - (b.top + b.height / 2))) })(), grips: document.querySelectorAll('.wf[data-app="quicktime"] [data-edge], .wf[data-app="quicktime"] .wf__edge, .wf[data-app="quicktime"] [class*="grip"]').length }), qtInApps)
  check('its icon is the one Dom supplied, and the large Play is in the middle of its ring', qtIcon.bench === '/icons/quicktime.webp' && qtIcon.mid <= 1, JSON.stringify(qtIcon))
  check('its window can be made larger', qtIcon.grips >= 4, JSON.stringify(qtIcon))
  check('its clock is at nothing of five minutes, and its list has the Film, picked, and the Study', q.lcd === '0:00 5:00' && q.list === 'Film 5:00* | Study 0:40' && q.play === 'Play', JSON.stringify(q))
  check('QuickTime Player is in the Dock while it is open, after the rule', new RegExp(`^${A.DOCK_IDS.join(' ')} \\| quicktime\\*$`).test(await dock(p)), await dock(p))
  await p.locator('.qt-big').click()
  await p.waitForTimeout(2300)
  q = await qt(p)
  check('Play: it plays, the clock runs, and the button is Pause', q.status === 'playing' && /^0:0[1-3] 5:00$/.test(q.lcd) && q.play === 'Pause' && !q.big && q.lab === null, JSON.stringify(q))
  await p.locator('.qt-b.play').click()
  await p.waitForTimeout(300)
  const held = (await qt(p)).lcd
  await p.waitForTimeout(1200)
  q = await qt(p)
  check('Pause: it stops where it is', q.status === 'paused' && q.lcd === held && q.play === 'Play', JSON.stringify(q))
  // to the end: the track is pressed at its far end
  const track = await p.evaluate(() => { const r = document.querySelector('.qt-track').getBoundingClientRect(); return { x: r.right - 1, y: r.top + r.height / 2 } })
  await p.mouse.click(track.x, track.y)
  await p.locator('.qt-b.play').click()
  await p.waitForTimeout(1800)
  q = await qt(p)
  check('at its end: Replay, and the next, which plays by itself after a count', q.status === 'ended' && /^Film \/ Replay \/ Next: Study, 0:40 \/ Study plays in [345] seconds\.$/.test(q.over ?? ''), String(q.over))
  await p.waitForTimeout(5600)
  q = await qt(p)
  check('…and then the Study is playing', q.name === 'Study' && q.status === 'playing' && q.list === 'Film 5:00 | Study 0:40*', JSON.stringify(q))
  // minimized, it stops
  await p.locator('.wf[data-app="quicktime"] button[aria-label^="Minimize"]').click().catch(() => {})
  await p.keyboard.press('Escape')
  await p.waitForTimeout(700)
  const wasMin = await p.evaluate(() => document.querySelector('.wf[data-app="quicktime"]').hasAttribute('data-min') || getComputedStyle(document.querySelector('.wf[data-app="quicktime"]')).visibility === 'hidden')
  if (!wasMin) await close(p, 'quicktime')
  await p.waitForTimeout(700)
  q = await qt(p)
  check('put away, it stops playing', q.status !== 'playing', JSON.stringify({ status: q.status, wasMin }))
  if (wasMin) { await p.locator('[data-dock-app="quicktime"]').click(); await p.waitForTimeout(600); await close(p, 'quicktime') }
  check('closed, it leaves the Dock', (await dock(p)) === A.DOCK_IDS.join(' '), await dock(p))
  check('and Apps, which went as the player opened, has left nothing of itself on the desk but its icon in the corner', (await p.locator('.wf[data-open]').count()) === 0 && (await p.locator(A.APPS_PANEL).count()) === 0 && (await p.locator(`[data-desk="${A.APPS[0]}"]`).count()) === 1, String(await p.locator('.wf[data-open]').count()))

  // ---- Song, which was Spotify (Dom, 30 Nov: "New names for apps: Song (Spotify), Own (Art), Read (Books)").
  //      The name is the app's on the desk: what is in it is laid out as Spotify is (Dom's screenshots of it
  //      are the look), and it plays through Spotify's own player, which is still called Spotify's
  // (it is in Apps since the evening of 2 Dec: Dom, "Please put Spotify inside the Apps folder". Its name there is read first)
  await A.apps(p)
  const songInApps = await p.locator(`${A.inApps('spotify')} .appsp__name`).textContent()
  await openFromBench(p, 'spotify')
  const S = '.wf[data-app="spotify"]'
  const named = await p.evaluate((S) => ({ icon: document.querySelector('[data-desk="spotify"] .desk__name')?.textContent ?? null, window: document.querySelector(S).getAttribute('aria-label'), lights: [...document.querySelectorAll(`${S} .wf__light`)].map((b) => b.getAttribute('aria-label')).join(' | '), page: document.title, menu: document.querySelector('.menubar .menubar__title[aria-label="Song menu"]')?.textContent.trim() ?? null, items: [...document.querySelectorAll('.menubar .menu__item')].map((b) => b.textContent.trim()).filter((x) => /Song|Spotify|Jukebox/.test(x)).join(' | '), bar: document.querySelector('.menubar').textContent }), S)
  check('it is called Song wherever the desk names it: under its icon in Apps (and it is not out on the desk), on its window and its three lights, in the page’s title, at the head of the menu bar and in the menus there (Hide Song, Quit Song, and Song among the windows); nothing in the menu bar says Spotify', named.icon === null && songInApps === 'Song' && named.window === 'Song' && named.lights === 'Close Song | Minimize Song | Zoom Song' && named.page === 'Song · Shrug' && named.menu === 'Song' && named.items === 'Hide Song | Quit Song | Song' && !/Spotify/.test(named.bar), JSON.stringify({ ...named, bar: undefined }))
  const sp = () =>
    p.evaluate((S) => {
      const w = document.querySelector(S)
      const dark = (el) => { const m = /rgba?\((\d+), (\d+), (\d+)/.exec(getComputedStyle(el).backgroundColor); return !!m && +m[1] < 40 && +m[2] < 40 && +m[3] < 40 }
      const lines = (el) => el?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null
      return {
        view: w.querySelector('.sp-main').getAttribute('aria-label'),
        lib: [...w.querySelectorAll('.sp-lib .sp-item')].map((b) => `${b.innerText.replace(/\s*\n\s*/g, '/')}${b.getAttribute('aria-current') ? '*' : ''}`),
        home: w.querySelector('.spbar__home').getAttribute('aria-current'),
        search: w.querySelector('.sp-search input').placeholder,
        back: w.querySelector('.spbar__nav button[aria-label="Back"]').getAttribute('aria-disabled'),
        tiles: w.querySelectorAll('.sp-tiles > li').length,
        sects: [...w.querySelectorAll('.sp-sect')].map((x) => x.innerText.replace(/\s*\n\s*/g, '/')).join(' | '),
        cards: w.querySelectorAll('.sp-card').length,
        rows: w.querySelectorAll('button.sp-row').length,
        on: [...w.querySelectorAll('button.sp-row')].findIndex((r) => r.classList.contains('on')),
        eq: !!w.querySelector('.sp-row.on .sp-eq'),
        hero: lines(w.querySelector('.sp-hero')),
        said: w.querySelector('.sp-main').innerText,
        what: lines(w.querySelector('.sp-what')),
        keys: [...w.querySelectorAll('.sp-keys button')].map((b) => b.getAttribute('aria-label')).join(', '),
        line: lines(w.querySelector('.sp-line')),
        side: !w.querySelector('.sp-side').hasAttribute('data-shut'),
        about: lines(w.querySelector('.sp-about')),
        players: [...w.querySelectorAll('.sp-side iframe')].map((f) => f.src),
        inFoot: w.querySelectorAll('.sp-now iframe').length,
        panels: dark(w.querySelector('.sp-lib')) && dark(w.querySelector('.sp-main')) && dark(w.querySelector('.sp-side')) && dark(w.querySelector('.sp-now')),
      }
    }, S)
  /** What Spotify's player (a stand-in: lib.cjs) has been told to do, and where it is. */
  const player = () => p.evaluate(() => (window.__spotify ? { uri: window.__spotify.uri, paused: window.__spotify.paused, at: window.__spotify.at, calls: window.__spotify.calls.join(', ') } : null))
  let so = await sp()
  check('Song opens on Home: the way back and on, Home and one long search field along its head', so.view === 'Home' && so.home === 'page' && so.search === 'What do you want to play?' && so.back === 'true', JSON.stringify(so))
  check('it is dark panels on black: Your Library (the three playlists of podcasts under the names Dom gave them, then each playlist of songs under Spotify’s name for it), the main pane, the Now playing view, and the bar at the foot', so.panels && so.lib.join(' | ') === 'Tech/Podcasts • 11 episodes | Culture/Podcasts • 10 episodes | Infrastructure/Podcasts • 10 episodes | Lalala/Playlist | portugal/Playlist', JSON.stringify(so.lib))
  check('Home has its tiles and its sections, one for each list of podcasts and one for the playlists, each with Show all; the first episode is set out in the bar at the foot under its own title and show (it does not say Nothing playing, Plays through Spotify, or anything of previews)', so.tiles === 8 && so.sects === 'Podcasts/Tech/Show all | Podcasts/Culture/Show all | Podcasts/Infrastructure/Show all | From the team/Playlists/Show all' && so.cards === 2 && /^69\. Niv Dror .* \/ Non-Technical$/.test(so.what) && !/Nothing playing|Plays through Spotify|[Pp]review/.test(so.what + so.said), JSON.stringify({ tiles: so.tiles, sects: so.sects, what: so.what }))
  let pl = await player()
  check('Spotify’s own player for that episode is in the Now playing view (and not in the bar), by the episode’s link with no "si" on it, not yet playing; under it, what the episode is', so.side && so.players.length === 1 && so.players[0].includes('/embed/episode/4HK2X8EhWMW9PuyEWdf90F') && !/[?&]si=/.test(so.players[0]) && so.inFoot === 0 && pl?.uri === 'spotify:episode:4HK2X8EhWMW9PuyEWdf90F' && pl.paused && /Non-Technical \/ May 2022 • 39 min$/.test(so.about), JSON.stringify({ players: so.players, pl, about: so.about }))
  check('the bar at the foot is the buttons that play it, as Spotify’s bar has them (shuffle, the one before, play, the one after, repeat), over a line of where the episode is', so.keys === 'Shuffle, Previous episode, Play, Next episode, Repeat' && /^0:00 \/ /.test(so.line), JSON.stringify({ keys: so.keys, line: so.line }))
  // How it is drawn (Dom's screenshots of Spotify's bar, 26 Nov): each button 32 across with a picture of 16
  // in it, play in a white disc, 8 between them and 8 more at each side of the disc; the type is DM Sans
  const drawn = await p.evaluate(async (S) => {
    const w = document.querySelector(S)
    await document.fonts.ready
    const keys = [...w.querySelectorAll('.sp-keys button')].map((b) => b.getBoundingClientRect())
    const k = w.getBoundingClientRect().width / w.offsetWidth || 1
    return {
      sizes: keys.map((r) => `${Math.round(r.width / k)}x${Math.round(r.height / k)}`).join(' '),
      gaps: keys.slice(1).map((r, i) => Math.round((r.left - keys[i].right) / k)).join(' '),
      pictures: [...w.querySelectorAll('.sp-keys button svg')].map((g) => Math.round(g.getBoundingClientRect().width / k)).join(' '),
      disc: getComputedStyle(w.querySelector('.sp-go')).backgroundColor,
      face: getComputedStyle(w.querySelector('.spwin') ?? w).fontFamily.split(',')[0].replace(/["']/g, '').trim(),
      has: document.fonts.check('16px "DM Sans"'),
      bar: Math.round(w.querySelector('.sp-now').getBoundingClientRect().height / k),
      // (no volume: Spotify's embedded player cannot be told how loud to be, so no slider is drawn for it)
      sliders: [...w.querySelectorAll('.sp-now input[type="range"], .sp-now [role="slider"]')].map((x) => x.getAttribute('aria-label')).join(', '),
      loud: w.querySelectorAll('.sp-now [aria-label*="olume" i], .sp-now [aria-label*="mute" i]').length,
    }
  }, S)
  check('its buttons are Spotify’s sizes (32 across, pictures of 16, the white disc, 8 between and 16 beside the disc), in a bar of 88; the window is set in DM Sans', drawn.sizes === '32x32 32x32 32x32 32x32 32x32' && drawn.gaps === '8 16 16 8' && drawn.pictures === '16 16 16 16 16' && drawn.disc === 'rgb(255, 255, 255)' && drawn.bar === 88 && drawn.face === 'DM Sans' && drawn.has, JSON.stringify(drawn))
  check('the bar has one line to drag, the episode’s, and no volume slider (Spotify’s player cannot be told how loud to be: nothing is drawn that would do nothing)', drawn.sliders === 'Where the episode is' && drawn.loud === 0, JSON.stringify(drawn))
  // Under the pointer: a button of the bar says what it does, a row lightens and its number gives way to the play button
  await p.locator(`${S} .sp-keys button[aria-label="Shuffle"]`).hover()
  await p.waitForTimeout(700)
  const tip = await p.evaluate((S) => { const st = getComputedStyle(document.querySelector(`${S} .sp-keys button[aria-label="Shuffle"]`), '::before'); return { says: st.content, shown: st.opacity } }, S)
  check('a button of the bar says what it does when the pointer rests on it, as Spotify’s do', tip.says === '"Enable shuffle"' && tip.shown === '1', JSON.stringify(tip))
  await p.locator(`${S} button.sp-row`).nth(1).hover()
  await p.waitForTimeout(250)
  const over = await p.evaluate((S) => {
    const row = document.querySelectorAll(`${S} button.sp-row`)[1]
    const alpha = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c); const parts = m ? m[1].split(/[,/ ]+/).filter(Boolean) : []; return parts.length > 3 ? parseFloat(parts[3]) : 1 }
    return { ground: alpha(getComputedStyle(row).backgroundColor), number: getComputedStyle(row.querySelector('.num .n')).visibility, play: getComputedStyle(row.querySelector('.num .sp-g')).display, under: getComputedStyle(row.querySelector('.t span')).color }
  }, S)
  check('a row under the pointer lightens, its number gives way to the play button, and what is said under its title goes white', over.ground > 0.05 && over.ground < 0.3 && over.number === 'hidden' && over.play === 'block' && over.under === 'rgb(255, 255, 255)', JSON.stringify(over))
  await p.mouse.move(8, 8)
  await p.locator(`${S} .sp-go`).click()
  await p.waitForTimeout(900)
  pl = await player()
  so = await sp()
  check('Play plays Spotify’s player: the button is Pause, and the line moves along with the episode, whose length it now says', pl.calls === 'toggle' && !pl.paused && pl.at > 0 && /Pause/.test(so.keys) && /^0:0[1-9] \/ 10:00$/.test(so.line), JSON.stringify({ pl, keys: so.keys, line: so.line }))
  await p.locator(`${S} .sp-line input`).focus()
  await p.keyboard.press('ArrowRight')
  await p.waitForTimeout(300)
  check('on the line, the right arrow moves the episode on five seconds, as it does Spotify’s', /seek ([5-9]|1\d)\b/.test((await player()).calls), (await player()).calls)
  await p.locator(`${S} .sp-keys button[aria-label="Next episode"]`).click()
  await p.waitForTimeout(700)
  pl = await player()
  so = await sp()
  check('Next episode gives the player the episode after it in its list, and plays on', pl.uri === 'spotify:episode:5rRgN3DwsHNjZpGrdInLYw' && !pl.paused && /load spotify:episode:5rRgN3DwsHNjZpGrdInLYw, play$/.test(pl.calls) && /^Talking Startup Investing .* \/ HyperChange$/.test(so.what), JSON.stringify({ pl, what: so.what }))
  await p.locator(`${S} .sp-end button`).click()
  await p.waitForTimeout(300)
  so = await sp()
  check('the switch at the bar’s right puts the Now playing view away; the episode plays on behind it', !so.side && so.players.length === 1 && !(await player()).paused, JSON.stringify({ side: so.side, players: so.players.length }))
  await p.locator(`${S} .sp-end button`).click()
  await p.waitForTimeout(300)
  await p.locator(`${S} .sp-go`).click()
  await p.waitForTimeout(300)
  check('and brings it back; Pause pauses', (await sp()).side && (await player()).paused, JSON.stringify(await player()))
  // Previous, as Spotify's is: well into an episode it is back to its start; at its start, the one before
  const key = (name) => p.locator(`${S} .sp-keys button[aria-label^="${name}"]`)
  await p.locator(`${S} .sp-line input`).focus()
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('ArrowRight')
  await p.waitForTimeout(250)
  await key('Previous').click()
  await p.waitForTimeout(300)
  pl = await player()
  check('Previous, well into an episode, goes back to its start', pl.uri === 'spotify:episode:5rRgN3DwsHNjZpGrdInLYw' && /seek 0$/.test(pl.calls) && pl.at === 0, JSON.stringify(pl))
  await key('Previous').click()
  await p.waitForTimeout(400)
  pl = await player()
  check('and from its start, to the episode before (which is not played: this one was paused); at the first of a list there is none before', pl.uri === 'spotify:episode:4HK2X8EhWMW9PuyEWdf90F' && pl.paused && (await key('Previous').getAttribute('aria-disabled')) === 'true', JSON.stringify(pl))
  // Shuffle: Next takes the others of the list in no order, each once; Previous goes back the way it came
  await key('Shuffle').click()
  const taken = []
  for (let i = 0; i < 10; i++) {
    await key('Next').click()
    await p.waitForTimeout(160)
    taken.push((await player()).uri)
  }
  check('Shuffle on (green, with its dot), Next goes through the other ten of the list once each, in no fixed order', (await key('Shuffle').getAttribute('aria-pressed')) === 'true' && new Set(taken).size === 10 && !taken.includes('spotify:episode:4HK2X8EhWMW9PuyEWdf90F') && taken.every((u) => /^spotify:episode:/.test(u)), JSON.stringify(taken))
  await key('Previous').click()
  await p.waitForTimeout(300)
  check('and Previous goes back to the one that was played before', (await player()).uri === taken[8], JSON.stringify({ at: (await player()).uri, was: taken[8] }))
  await key('Shuffle').click()
  // Repeat, and what follows an episode that has played to its end
  await p.locator(`${S} button.sp-row`).first().click()
  await p.waitForTimeout(500)
  await key('Repeat').click()
  await key('Repeat').click()
  const one = await key('Repeat').getAttribute('aria-label')
  await p.locator(`${S} .sp-line input`).focus()
  await p.keyboard.press('End')
  await p.waitForTimeout(1300)
  pl = await player()
  check('Repeat pressed twice is the one episode: played to its end, it starts again', one === 'Repeat: this episode' && pl.uri === 'spotify:episode:4HK2X8EhWMW9PuyEWdf90F' && !pl.paused && pl.at < 30000 && /seek 599, load spotify:episode:4HK2X8EhWMW9PuyEWdf90F, play$/.test(pl.calls), JSON.stringify(pl))
  await key('Repeat').click()
  await p.locator(`${S} .sp-line input`).focus()
  await p.keyboard.press('End')
  await p.waitForTimeout(1300)
  pl = await player()
  check('Repeat off (pressed a third time), an episode that ends is followed by the next in its list, which plays', (await key('Repeat').getAttribute('aria-pressed')) === 'false' && pl.uri === 'spotify:episode:5rRgN3DwsHNjZpGrdInLYw' && !pl.paused && /load spotify:episode:5rRgN3DwsHNjZpGrdInLYw, play$/.test(pl.calls), JSON.stringify(pl))
  // the chips over Your Library filter the library, one kind at a time
  await p.locator(`${S} .sp-lib .sp-chips button`, { hasText: 'Playlists' }).click()
  await p.waitForTimeout(250)
  let lib = await sp()
  check('the Playlists chip over Your Library leaves only the playlists there, and the main pane is as it was', lib.lib.length === 2 && lib.lib.every((l) => /\/Playlist$/.test(l)) && lib.view === 'Home', JSON.stringify(lib.lib))
  await p.locator(`${S} .sp-lib .sp-chips button.x`).click()
  await p.locator(`${S} .sp-lib .sp-chips button`, { hasText: 'Podcasts' }).click()
  await p.waitForTimeout(250)
  lib = await sp()
  check('the Podcasts chip leaves only the lists of podcasts; its x has everything back', lib.lib.length === 3 && lib.lib.every((l) => /\/Podcasts • \d+ episodes$/.test(l)), JSON.stringify(lib.lib))
  await p.locator(`${S} .sp-lib .sp-chips button.x`).click()
  await p.waitForTimeout(250)
  await p.locator(`${S} .sp-home .sp-chips button`, { hasText: 'Playlists' }).click()
  await p.waitForTimeout(250)
  check('the chips over Home filter Home: Playlists shows the playlists alone', (await sp()).sects === 'From the team/Playlists/Show all' && (await sp()).lib.length === 5, (await sp()).sects)
  await p.locator(`${S} .sp-home .sp-chips button`, { hasText: 'All' }).click()
  await p.waitForTimeout(250)
  await p.locator(`${S} .sp-lib .sp-item`).first().click()
  await p.waitForTimeout(400)
  so = await sp()
  check('a list of podcasts, from the library: its page under its name, its eleven episodes in a table, and the way back lit', so.view === 'Tech' && so.hero === 'Podcasts / Tech / Shrug • 11 episodes' && so.rows === 11 && so.back === null && /\*$/.test(so.lib[0]), JSON.stringify(so))
  const table = await p.evaluate((S) => ({ head: [...document.querySelectorAll(`${S} .sp-row.head > span`)].map((x) => x.textContent.trim()).join('|'), row: document.querySelector(`${S} button.sp-row`).innerText.replace(/\s*\n\s*/g, ' / ') }), S)
  check('the table: each episode’s number, its title over its show, when it came out and how long it is, as Spotify has them', table.head === '#||Title|Released|' && /^1 \/ 69\. Niv Dror \(Founder & Managing Partner, Shrug Capital\) has “no problem” with cartoon fish \/ Non-Technical \/ May 2022 \/ 39 min$/.test(table.row), JSON.stringify(table))
  await p.locator(`${S} button.sp-row`).nth(2).click()
  await p.waitForTimeout(600)
  so = await sp()
  pl = await player()
  check('an episode picked plays: it is marked in the table, named in the bar at the foot, and the one Spotify’s player has', so.on === 2 && so.eq && /^Consumer Social, .* \/ Village Global Podcast$/.test(so.what) && pl.uri === 'spotify:episode:2IFu3Y5z2WfjZVieQc8a72' && !pl.paused && so.players.length === 1, JSON.stringify({ on: so.on, eq: so.eq, what: so.what, pl }))
  await p.locator(`${S} .sp-go`).click()
  await p.locator(`${S} .sp-lib .sp-item`).nth(4).click()
  await p.waitForTimeout(600)
  so = await sp()
  const listFrame = await p.evaluate((S) => document.querySelector(`${S} .sp-main iframe`)?.src ?? '', S)
  check('a playlist of songs is the main pane’s: its page under Spotify’s name for it, with Spotify’s own player, which brings its tracks; nothing is said of previews', so.hero === 'Public Playlist / portugal' && listFrame.includes('/embed/playlist/2UDAoEBddY0XvO9oXcI87S') && !/[Pp]review/.test(so.said) && /\*$/.test(so.lib[4]), JSON.stringify({ hero: so.hero, listFrame }))
  await p.locator(`${S} .spbar__nav button[aria-label="Back"]`).click()
  await p.waitForTimeout(300)
  check('Back goes to where it was: the list of podcasts', (await sp()).view === 'Tech', (await sp()).view)
  await p.locator(`${S} .sp-search input`).fill('zzzz')
  await p.waitForTimeout(300)
  const nothing = await p.locator(`${S} .sp-none`).first().innerText()
  check('the search field searches the room, and says when nothing in it is called that', (await sp()).rows === 0 && nothing === 'Nothing in the room is called that.', nothing)
  await p.locator(`${S} .sp-search input`).fill('nvidia')
  await p.waitForTimeout(300)
  check('and finds an episode by its title, whichever list it is in', (await sp()).rows === 1 && /Nvidia Part I/.test((await sp()).said), String((await sp()).rows))
  await close(p, 'spotify')
  check('closed, the player is let go of', (await player())?.calls.endsWith('destroy'), JSON.stringify(await player()))

  // ---- YouTube: its watch page
  await openFromDesk(p, 'youtube')
  const Y = '.wf[data-app="youtube"]'
  const yt = () =>
    p.evaluate((Y) => {
      const w = document.querySelector(Y)
      const r = w.querySelector('.yt-player').getBoundingClientRect()
      return {
        mark: w.querySelector('.ytbar__mark svg')?.getAttribute('aria-label'),
        word: (w.querySelector('.ytbar__mark svg')?.querySelectorAll('path').length ?? 0) === 3 && !w.querySelector('.ytbar__mark b'),
        search: w.querySelector('.yt-search input').getAttribute('aria-label'),
        menu: !!w.querySelector('.ytbar__menu'),
        field: w.querySelector('.yt-search input').placeholder,
        items: w.querySelectorAll('.yt-item').length,
        on: [...w.querySelectorAll('.yt-item')].findIndex((i) => i.classList.contains('on')),
        head: w.querySelector('.yt-list header')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null,
        h1: w.querySelector('.yt-col h1')?.textContent,
        under: w.querySelector('.yt-under').innerText.replace(/\s*\n\s*/g, ' / '),
        why: w.querySelector('.yt-why')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null,
        stills: [...w.querySelectorAll('.yt-item .yt-th img')].slice(0, 2).map((i) => i.getAttribute('src')).join(' '),
        second: w.querySelectorAll('.yt-item')[1]?.querySelector('.w').innerText.replace(/\s*\n\s*/g, ' / '),
        player: w.querySelector('.yt-player iframe')?.src ?? null,
        frames: w.querySelectorAll('iframe').length,
        ratio: Math.round((r.width / r.height) * 100) / 100,
        radius: getComputedStyle(w.querySelector('.yt-player')).borderRadius,
        still: !!w.querySelector('.yt-item .yt-th'),
      }
    }, Y)
  /** YouTube's player (a stand-in) says something to the page, as the real one does. */
  const says = (told) => p.evaluate(([Y, told]) => { const f = document.querySelector(`${Y} .yt-player iframe`); window.dispatchEvent(new MessageEvent('message', { origin: 'https://www.youtube-nocookie.com', source: f.contentWindow, data: JSON.stringify(told) })) }, [Y, told])
  let yo = await yt()
  check('YouTube opens 1100 by 664 as its watch page: YouTube’s own logo (its mark and its word, drawn) and one field along the head, with no menu button, the rounded player sixteen by nine, and the list of twenty-two at the right, the first picked, with Play all at its head', (await sizeOf(p, 'youtube')) === '1100x664' && yo.mark === 'YouTube' && yo.word && !yo.menu && yo.field === 'Search this playlist' && yo.search === 'Search Daily Inspiration' && yo.items === 22 && yo.on === 0 && yo.head === 'Daily Inspiration / Shrug · 1 / 22 / Play all' && yo.ratio === 1.78 && yo.radius === '12px' && yo.still, JSON.stringify(yo))
  check('each video is under its own title and channel, as YouTube has them, with its still from YouTube by its id; nothing is said of why it is here until someone has written it', yo.h1 === 'Steve Jobs introduces iPhone in 2007' && /^J \/ John Schroter \/ Daily Inspiration · 1 \/ 22/.test(yo.under) && yo.second === 'Jensen Huang-The First Six Months of NVIDIA / Entrepreneurship.org' && yo.why === null && yo.stills === 'https://i.ytimg.com/vi/MnrJzXM7a6o/mqdefault.jpg https://i.ytimg.com/vi/yU3GUHDf0mk/mqdefault.jpg', JSON.stringify({ h1: yo.h1, under: yo.under, second: yo.second, why: yo.why, stills: yo.stills }))
  check('it plays as the window opens, in YouTube’s own player, with its sound off', yo.frames === 1 && /^https:\/\/www\.youtube-nocookie\.com\/embed\/MnrJzXM7a6o\?autoplay=1&mute=1&/.test(yo.player), String(yo.player))
  await p.locator(`${Y} .yt-item`).nth(3).click()
  await p.waitForTimeout(300)
  yo = await yt()
  check('a video picked in the list is the one shown, and plays with its sound', yo.on === 3 && yo.head === 'Daily Inspiration / Shrug · 4 / 22 / Play all' && yo.frames === 1 && /^https:\/\/www\.youtube-nocookie\.com\/embed\/oXsQ4NMQ6B8\?autoplay=1&rel=0/.test(yo.player) && yo.h1 === 'Raf Simons Autumn/Winter 2001-2002 "Riot! Riot! Riot!"', JSON.stringify({ on: yo.on, head: yo.head, player: yo.player, h1: yo.h1 }))
  // the player says a video has ended: the next one in the list begins
  await says({ event: 'onStateChange', info: 0 })
  await p.waitForTimeout(400)
  yo = await yt()
  check('when a video ends the next begins, as a playlist does', yo.on === 4 && /\/embed\/aayZ9ybDTBw\?/.test(yo.player) && yo.h1 === 'Inspiration: Jay-Z & Timbaland in the Studio', JSON.stringify({ on: yo.on, player: yo.player, h1: yo.h1 }))
  await p.locator(`${Y} .yt-list header .yt-pill`).click()
  await p.waitForTimeout(400)
  yo = await yt()
  check('Play all starts the list from its top, with its sound', yo.on === 0 && /\/embed\/MnrJzXM7a6o\?autoplay=1&rel=0/.test(yo.player), JSON.stringify({ on: yo.on, player: yo.player }))
  await p.locator(`${Y} .yt-search input`).fill('zzzz')
  await p.waitForTimeout(300)
  check('the field searches this playlist, as it says, and says when nothing in it is called that', (await p.locator(`${Y} .yt-item`).count()) === 0 && (await p.locator(`${Y} .yt-none`).innerText()) === 'Nothing in the list is called that.', '')
  await p.locator(`${Y} .yt-search input`).fill('bowie')
  await p.waitForTimeout(300)
  check('and finds a video by its title', (await p.locator(`${Y} .yt-item`).count()) === 1, String(await p.locator(`${Y} .yt-item`).count()))
  await p.locator(`${Y} .yt-search button[aria-label="Clear"]`).click()
  await p.waitForTimeout(200)
  // Share says "Link copied" where it is: it is as wide as that from the start, so it stays under the pointer, and its row
  // has room for it with the list beside it, on this desk and on a laptop's (it went to a line of its own, at the far
  // left, as its words changed; on a laptop's desk it was there from the start). Held for every channel in the list
  for (const [w, h] of [[1280, 720], [1440, 900]]) {
    const at = await A.open(browser, { device: { w, h, dpr: 1 }, base: BASE, query: 'still&empty&open=youtube' })
    await at.page.waitForSelector(`${Y}[data-open] .yt-share`, { timeout: 20000 })
    await at.page.waitForTimeout(700)
    await at.page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text) => void (window.__copied = text) } }))
    const row = () => at.page.evaluate((Y) => { const w = document.querySelector(Y); const mid = (el) => { const r = el.getBoundingClientRect(); return Math.round(r.top + r.height / 2) }; const s = w.querySelector('.yt-share'); const r = s.getBoundingClientRect(); return { level: Math.max(...[...w.querySelectorAll('.yt-face, .yt-chan, .yt-acts > *')].map((el) => Math.abs(mid(el) - mid(s)))), box: [r.x, r.y, r.width, r.height].map(Math.round).join(), name: s.getAttribute('aria-label'), in: r.right <= w.querySelector('.yt-under').getBoundingClientRect().right + 1 } }, Y)
    const off = []
    const list = await at.page.locator(`${Y} .yt-item`).count()
    for (let i = 0; i < list; i++) {
      await at.page.locator(`${Y} .yt-item`).nth(i).click()
      await at.page.waitForTimeout(60)
      const r = await row()
      if (r.level > 2 || !r.in) off.push(`${i + 1}: ${JSON.stringify(r)}`)
    }
    const was = await row()
    await at.page.locator(`${Y} .yt-share`).click()
    await at.page.waitForTimeout(200)
    const now = await row()
    check(`YouTube’s Share is in its row at ${w} by ${h}, for every video of the list, and says “Link copied” without moving`, list === 22 && off.length === 0 && was.name === 'Share' && now.name === 'Link copied' && now.box === was.box && /watch\?v=/.test(await at.page.evaluate(() => window.__copied ?? '')), JSON.stringify({ was, now, off: off.slice(0, 3) }))
    await at.ctx.close()
  }
  await p.locator(`${Y} .yt-pill`, { hasText: 'Theater mode' }).click()
  await p.waitForTimeout(300)
  const theater = await p.evaluate((Y) => { const w = document.querySelector(Y); return { named: (() => { const h = w.querySelector('.yt-col h1').getBoundingClientRect(); const c = w.querySelector('.yt-col').getBoundingClientRect(); return h.bottom <= c.bottom + 1 })(), list: !!w.querySelector('.yt-list'), says: [...w.querySelectorAll('.yt-pill')].map((b) => b.textContent.trim()).find((x) => /view|mode/i.test(x)), wide: Math.round(w.querySelector('.yt-player').getBoundingClientRect().width) } }, Y)
  check('Theater mode puts the list away and gives the player the window, as wide as leaves the video’s name in sight under it', !theater.list && theater.says === 'Default view' && theater.wide > 760 && theater.named, JSON.stringify(theater))
  await p.locator(`${Y} .yt-col`).focus()
  await p.keyboard.press('t')
  await p.waitForTimeout(300)
  check('T, as on YouTube, brings the list back', (await p.locator(`${Y} .yt-list`).count()) === 1)
  await close(p, 'youtube')

  // ---- Wallpapers: Dom's sections of pictures, before the colorways (30 Nov: "to be uploaded into sections
  //      within the Wallpaper app"). They stand where the design's twenty photographs were to go. (After the
  //      colorways is Company Wallpapers, of 1 Dec, with five: wallpapers.cjs holds that section and what it is for)
  await openFromDesk(p, 'wallpapers')
  const WP = '.wf[data-app="wallpapers"]'
  const onTheDesk = () => p.evaluate(() => getComputedStyle([...document.querySelectorAll('.os__picture')].pop()).backgroundImage.replace(/^url\(["']?|["']?\)$/g, '').replace(location.origin, ''))
  // (an app of its own since 8 Dec, in the stores' frame: each section a shelf under its title, with no count; and the
  // colorways are a shelf of them, the fourth: os/walls.ts)
  const wp = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="wallpapers"]'); return { heads: [...w.querySelectorAll('.wp-shelf h2.wp-head')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()).join(' | '), ways: w.querySelectorAll('.wp-shelf[data-section="colorways"] .wp-tile').length, photos: w.querySelectorAll('.wp-shelf:not([data-section="colorways"]) .wp-tile').length, sections: [...w.querySelectorAll('.wp-shelf:not([data-section="colorways"])')].map((g) => `${g.dataset.section}:${g.querySelectorAll('.wp-tile').length}`).join(' '), named: [...w.querySelectorAll('.wp-shelf:not([data-section="colorways"]) .wp-tile__name')].every((b) => b.firstChild.textContent.trim().length > 2), marked: w.querySelectorAll('.wp-shelf:not([data-section="colorways"]) .wp-tile[data-on]').length, across: (() => { const tiles = [...w.querySelectorAll('.wp-tile')].slice(0, 5).map((t) => Math.round(t.getBoundingClientRect().top)); return tiles.filter((y) => y === tiles[0]).length })() } })
  check('Wallpapers has Dom’s sections by his names and in his order (2 Dec): Founders and Quotes (thirteen), Tech History (seventeen), Shrug Vault (nine), then the five colorways, and Company Wallpapers (five) last; four across, each picture named, none of them on the desk', wp.heads === 'Founders and Quotes | Tech History | Shrug Vault | Colorways | Company Wallpapers' && wp.ways === 5 && wp.photos === 44 && wp.sections === 'founders-and-quotes:13 tech-history:17 shrug-vault:9 company-wallpapers:5' && wp.named && wp.marked === 0 && wp.across === 4, JSON.stringify(wp))
  await p.locator(`${WP} .wp-tile[data-wall="founders-and-quotes/steve-jobs"]`).click()
  await p.waitForSelector(`${WP} .wp-show .wp-show__pic img`, { timeout: 8000 })
  await p.locator(`${WP} .wp-show .wp-show__pic img`).evaluate((img) => img.complete || new Promise((done) => { img.addEventListener('load', done, { once: true }); setTimeout(done, 8000) }))
  const big = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="wallpapers"] .wp-show'); const img = w.querySelector('.wp-show__pic img'); return { name: w.getAttribute('aria-label'), foot: w.querySelector('.wp-show__foot').innerText.replace(/\s*\n\s*/g, ' / '), src: img.getAttribute('src'), loaded: img.naturalWidth > 600, alt: img.alt, files: document.querySelectorAll('.wf[data-app="wallpapers"] a[download]').length, set: document.querySelector('.wf[data-app="wallpapers"] .storebar button.wp-set')?.textContent.trim() } })
  // (no size under its name since 8 Dec; where it is of something a store sells, the foot has that, and View: wallpapers.cjs)
  check('one opens as the whole window: which of its section it is and its name, and Set as Wallpaper in the bar, with nothing to download (Dom, 30 Nov); and someone told it and not shown it is told the words printed on it', big.name === 'Steve Jobs, from Founders and Quotes. 3 of 13.' && /^Steve Jobs \/ Founders and Quotes · 3 of 13( \/ |$)/.test(big.foot) && !/3840/.test(big.foot) && big.src === '/wallpapers/sections/founders-and-quotes/steve-jobs.webp' && big.loaded && /^Steve Jobs: “You have to be burning with an idea/.test(big.alt) && big.files === 0 && big.set === 'Set as Wallpaper', JSON.stringify(big))
  const before = await onTheDesk()
  await p.locator(`${WP} button.wp-set`).click()
  await p.waitForFunction(() => /steve-jobs\.webp/.test(getComputedStyle([...document.querySelectorAll('.os__picture')].pop()).backgroundImage), null, { timeout: 15000 }).catch(() => {})
  const put = { desk: await onTheDesk(), says: await p.locator(`${WP} button.wp-set`).textContent(), kept: await p.evaluate(() => JSON.parse(localStorage.getItem('shrug:wallpaper') ?? 'null')?.picked?.id ?? null) }
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  const marked = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="wallpapers"]'); return { photos: [...w.querySelectorAll('.wp-tile[data-on]')].map((t) => t.dataset.wall).join(), auto: w.querySelector('.wp-auto')?.getAttribute('aria-checked') } })
  check('set as the wallpaper it is on the desk and stays there: its button says so, the desk stops changing each visit, its tile is the one marked and no colorway is', /^\/wallpaper/.test(before) && !/sections/.test(before) && put.desk === '/wallpapers/sections/founders-and-quotes/steve-jobs.webp' && put.says.trim() === 'On the Desktop' && marked.auto === 'false' && put.kept === 'founders-and-quotes/steve-jobs' && marked.photos === 'founders-and-quotes/steve-jobs', JSON.stringify({ before, put, marked }))
  // (Change Each Visit is the colorways': switched on, the desk goes back to them)
  await p.locator(`${WP} .wp-auto`).click()
  await p.waitForFunction(() => !/sections/.test(getComputedStyle([...document.querySelectorAll('.os__picture')].pop()).backgroundImage), null, { timeout: 15000 }).catch(() => {})
  const back = { desk: await onTheDesk(), marked: await p.evaluate(() => [...document.querySelectorAll('.wf[data-app="wallpapers"] .wp-tile[data-on]')].map((t) => t.dataset.wall).join()) }
  check('and told to change each visit again, the desk goes back to its colorways', back.desk === before && back.marked === 'indigo', JSON.stringify(back))
  await close(p, 'wallpapers')

  // ---- a message to Shrug, in Messages
  await p.click('.dock [data-dock-app="messages"]')
  await p.waitForSelector('.wf[data-app="messages"][data-open] .im-pencil', { timeout: 15000 })
  await p.waitForTimeout(500)
  await p.locator('.im-pencil').click()
  await p.waitForTimeout(400)
  const M = '.wf[data-app="messages"]'
  const pickS = await p.evaluate((M) => { const w = document.querySelector(M); return { to: w.querySelector('.im-to')?.innerText.replace(/\s+/g, ' '), head: w.querySelector('.im-pick h2')?.textContent, opts: [...w.querySelectorAll('.im-opt b')].map((b) => b.textContent).join(' | '), field: w.querySelector('.im-field textarea').placeholder, off: w.querySelector('.im-field textarea').disabled, row: w.querySelector('.conv-write .conv')?.innerText.replace(/\s*\n\s*/g, ' / '), picked: w.querySelectorAll('.conv-write .conv[aria-current]').length, pencil: w.querySelector('.im-pencil').getAttribute('aria-pressed'), pencilIn: !!w.querySelector('.ss-window__main .im-pencil') && !w.querySelector('.ss-window__side .im-pencil'), x: w.querySelector('.conv-write__x')?.getAttribute('aria-label'), plus: w.querySelectorAll('.im-field .plus').length, side: (() => { const a = w.querySelector('.ss-window__side').getBoundingClientRect(); const o = w.getBoundingClientRect(); return [Math.round(a.left - o.left), Math.round(a.top - o.top), Math.round(o.bottom - a.bottom)].join(',') })(), level: (() => { const n = w.querySelector('.conv-write .conv .ss-row__lead').getBoundingClientRect(); const c = w.querySelector('.conv-list .conv .ss-row__lead').getBoundingClientRect(); return `${Math.round(n.left - c.left)},${Math.round(n.width - c.width)}` })() } }, M)
  check('Messages is two panes side by side: the list’s pane runs to the window’s own edges, with nothing floating', pickS.side === '0,0,0', pickS.side)
  check('the pencil, at the head of the conversation’s pane, starts a message whose only recipient is Shrug: New Message is a row at the head of the list as the others are (the same face, in line with theirs), with an x to put it away', pickS.to === 'To: Shrug' && pickS.pencilIn && pickS.row === 'New Message' && pickS.picked === 1 && pickS.pencil === 'true' && pickS.level === '0,0' && pickS.x === 'Discard the new message', JSON.stringify(pickS))
  check('a subject can be picked, of three, or it is simply typed: the field is open, and there is no plus until a message is begun', pickS.head === 'What’s this about?' && pickS.opts === 'Add a testimonial | Request an intro | Request a meeting' && pickS.field === 'Pick a subject to chat, or start typing' && !pickS.off && pickS.plus === 0, JSON.stringify(pickS))
  await p.locator(`${M} .im-field textarea`).fill('Hello Shrug.')
  await p.waitForTimeout(200)
  const typing = await p.evaluate((M) => ({ plus: document.querySelectorAll(`${M} .im-field .plus`).length, send: document.querySelector(`${M} .im-field .send`)?.getAttribute('aria-disabled') ?? 'ready' }), M)
  check('typing begins a message: the plus and Send are there, it can be sent as it is, and the offer of subjects is gone', typing.plus === 1 && typing.send === 'ready' && (await p.locator(`${M} .im-pick`).count()) === 0, JSON.stringify(typing))
  // another conversation is looked at: the new message stays at the head of the list, with what was typed in it
  await p.locator(`${M} .conv-list .conv`).first().click()
  await p.waitForTimeout(400)
  const kept = await p.evaluate((M) => ({ row: document.querySelector(`${M} .conv-write .conv`)?.innerText.trim(), x: !!document.querySelector(`${M} .conv-write__x`), write: document.querySelectorAll(`${M} .chat-write`).length }), M)
  await p.locator(`${M} .conv-write .conv`).click()
  await p.waitForTimeout(300)
  check('the new message stays in the list while another conversation is looked at, with its x, and has what was typed when it is come back to', kept.row === 'New Message' && kept.x && kept.write === 0 && (await p.locator(`${M} .im-field textarea`).inputValue()) === 'Hello Shrug.', JSON.stringify(kept))
  await p.locator(`${M} .conv-write__x`).click()
  await p.waitForTimeout(300)
  const away0 = await p.locator(`${M} .conv-write`).count()
  await p.locator('.im-pencil').click()
  await p.waitForTimeout(300)
  check('its x puts it away, and what was typed with it: the pencil starts another, empty, with the subjects offered', away0 === 0 && (await p.locator(`${M} .im-field textarea`).inputValue()) === '' && (await p.locator(`${M} .im-opt`).count()) === 3, String(away0))
  await p.locator(`${M} .im-opt`).nth(1).click()
  await p.waitForTimeout(300)
  const intro = await p.evaluate((M) => { const w = document.querySelector(M); return { head: w.querySelector('.im-form header b').textContent, labels: [...w.querySelectorAll('.im-form .im-lbl > span')].map((s) => s.textContent).join(' | '), small: w.querySelector('.im-form small').textContent, ask: w.querySelector('.im-field textarea').placeholder, send: w.querySelector('.im-field .send')?.getAttribute('aria-disabled') } }, M)
  check('Request an intro asks for a name and who, and to say why in the message', intro.head === 'Request an intro' && intro.labels === 'Your name | Who do you want to meet?' && intro.small === 'Tell us why you want the intro in your message.' && intro.ask === 'Why you’d like to meet them' && intro.send === 'true', JSON.stringify(intro))
  await p.locator(`${M} .im-link`).click()
  await p.locator(`${M} .im-opt`).nth(2).click()
  await p.waitForTimeout(300)
  const meet = await p.evaluate((M) => { const w = document.querySelector(M); return { head: w.querySelector('.im-form header b').textContent, labels: [...w.querySelectorAll('.im-form .im-lbl > span, .im-form .im-lbl__text')].map((s) => s.textContent).join(' | '), small: w.querySelector('.im-form small').textContent, add: w.querySelector('.im-file--add').textContent.trim() } }, M)
  check('Change subject goes back; Request a meeting asks for a name, an email and files, ten of 25 MB each', meet.head === 'Request a meeting' && meet.labels === 'Your name | Email | Files, such as a deck' && meet.small === 'Up to ten files, 25 MB each.' && meet.add === 'Add files', JSON.stringify(meet))
  await p.locator(`${M} .im-form input[type=file], ${M} .im-field input[type=file]`).first().setInputFiles({ name: 'Deck.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(4200, 1) })
  await p.locator(`${M} .im-lbl input`).first().fill('Riley Chen')
  await p.locator(`${M} .im-lbl input[type=email]`).fill('riley@example.test')
  await p.locator(`${M} .im-field textarea`).fill('We are building a thing.')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(350)
  const sending = await p.evaluate((M) => document.querySelector(`${M} .im-stat`)?.textContent.trim(), M)
  await p.waitForTimeout(1500)
  const gone = await p.evaluate((M) => { const w = document.querySelector(M); return { sub: w.querySelector('.im-sub')?.textContent, me: w.querySelector('.im-me')?.textContent, att: w.querySelector('.im-att')?.innerText.replace(/\s*\n\s*/g, ' / '), stat: w.querySelector('.im-stat')?.innerText.replace(/\s+/g, ' ').trim(), again: !!w.querySelector('.im-stat.bad button'), row: w.querySelector('.conv-write .conv')?.innerText.replace(/\s*\n\s*/g, ' / '), note: w.querySelector('.im-note')?.textContent ?? null, more: w.querySelector('.im-pick h2')?.textContent ?? null, room: (() => { const last = w.querySelector('.im-note')?.getBoundingClientRect(); const pick = w.querySelector('.im-pick h2')?.getBoundingClientRect(); return last && pick ? Math.round(pick.top - last.bottom) : null })() } }, M)
  check('sent, it is in the conversation under its subject, with its file, and says Sending… while it goes', sending === 'Sending…' && gone.sub === 'Request a meeting' && gone.me === 'We are building a thing.' && /^Deck\.pdf \/ 4 KB$/.test(gone.att ?? ''), JSON.stringify({ sending, gone }))
  check('in the demo, which has no inbox to take it, it is shown as Delivered and says under it that nothing was sent (a live site with no inbox says Not Delivered)', gone.stat === 'Delivered' && !gone.again && gone.row === 'Shrug / You: Request a meeting' && gone.note === 'Demo: nothing was sent.', JSON.stringify(gone))
  check('after it the subjects are offered again, as "More to say?", set well clear of what was sent', gone.more === 'More to say?' && gone.room >= 36, JSON.stringify({ more: gone.more, room: gone.room }))
  // another conversation is a press away, and the message to Shrug is kept
  await p.locator(`${M} .conv-list .conv`).first().click()
  await p.waitForTimeout(500)
  const away = await p.evaluate((M) => ({ write: document.querySelectorAll(`${M} .chat-write`).length, row: !!document.querySelector(`${M} .conv-write .conv`), pencil: document.querySelector(`${M} .im-pencil`).getAttribute('aria-pressed') }), M)
  check('a conversation picked from the list is shown in its place; the message to Shrug stays at the head of the list', away.write === 0 && away.row && away.pencil === 'false', JSON.stringify(away))
  check('nothing went wrong on the way', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()
  await browser.close()

  // ---- Photo Booth, with a camera that the browser makes up (and says yes to) for the purpose
  const booth = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })
  t = await A.open(booth, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await openFromDesk(p, 'photobooth')
  const pb = (p) =>
    p.evaluate(() => {
      const w = document.querySelector('.wf[data-app="photobooth"]')
      const b = w.querySelector('.pb')
      return {
        stage: b.dataset.stage,
        msg: w.querySelector('.pb-msg')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null,
        shutter: w.querySelector('.pb-shutter')?.getAttribute('aria-label') ?? null,
        ctl: [...w.querySelectorAll('.pb-ctl button')].map((x) => (x.getAttribute('aria-label') ?? x.textContent.trim()) + (x.getAttribute('aria-pressed') === 'true' ? '*' : '') + (x.disabled || x.getAttribute('aria-disabled') === 'true' ? ' (off)' : '')).join(' | '),
        strip: w.querySelector('.pb-strip')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null,
        wall: w.querySelectorAll('.pb-th').length,
        toast: w.querySelector('.pb-toast')?.textContent ?? null,
        order: [...b.children].map((c) => c.className.split(' ')[0]).join(' '),
        cam: !!w.querySelector('video.pb-cam'),
        // (whether anything where the picture is asks to be logged in to, as its door did)
        door: /log in/i.test(w.querySelector('.pb-view').innerText),
        zoom: w.querySelectorAll('.pb-zoom li').length,
      }
    })
  /** The desk's Log In sheet, if it is down: what it says it is for. */
  const sheet = (p) => p.evaluate(() => ({ head: document.querySelector('.account__head')?.textContent ?? null, lead: document.querySelector('.account__lead')?.textContent ?? null }))
  /** Someone new logs in, in the sheet: an email, the six digits its inbox was sent (every address is proved
   * before a number is asked: Dom, 1 Dec), a number, its code, and a name. */
  const logIn = async (p, email = 'riley@example.test', phone = '4155550134', name = 'Riley Chen') => {
    await p.locator('.account input[type=email]').fill(email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(name); await p.locator('.account__go').click(); await p.waitForTimeout(1800)
  }
  /** Someone who has been here before logs in again: their email, and the code. */
  const logInAgain = async (p, email) => {
    await p.locator('.account input[type=email]').fill(email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1800)
  }
  /** Someone on Shrug's list logs in, in the sheet (in the demo an address that begins "lp" is on it, an LP): the
   * six digits their inbox was sent, a number, its six digits, and the name Shrug has for them, as it is written in. */
  const logInListed = async (p, email = 'lp@example.test', phone = '4155550191') => {
    await p.locator('.account input[type=email]').fill(email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.locator('.account__go').click(); await p.waitForTimeout(1800)
  }
  const logOut = async (p) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account__row', { hasText: 'Log Out' }).click()
    await p.waitForTimeout(1000)
  }
  const zoomWall = (p) => p.locator('.pb-seg button[aria-label="The Zoom wall"]')
  let b = await pb(p)
  // (Dom, 30 Nov: "Photo Booth shows camera on load but to click the camera/take a photo they need to log in".
  // It had a door for a visitor, "Log in to use Photo Booth", and the camera was not asked for until they were in)
  check('Photo Booth opens 780 by 660, with no door: a visitor is asked for the camera straight away, as anyone is, and told what happens next and that nothing is saved or posted', (await sizeOf(p, 'photobooth')) === '780x660' && b.stage === 'ask' && b.msg === 'Photo Booth would like to use your camera / Your browser will ask next. Nothing is saved or posted until you choose to. / Allow Camera' && !b.door && !b.cam && b.shutter === 'Take photo, unavailable' && (await sheet(p)).head === null, JSON.stringify(b))
  check('it is laid out as the Mac’s: the picture, the strip under it, and one bar with the view’s switch, the shutter and Effects', b.order === 'pb-view pb-strip pb-ctl' && /^The Zoom wall \| One photo\* \| A film: not in this booth \(off\) \| Take photo, unavailable \(off\)/.test(b.ctl), JSON.stringify({ order: b.order, ctl: b.ctl }))
  check('with nothing posted yet the wall says so', b.strip === 'No photos yet. Take one and be first on the wall.' && b.wall === 0, String(b.strip))
  // The first button of the switch was four to a sheet. It is Zoom's mark now, and opens the Zoom wall, which is
  // for someone with an account (Dom: "You need an account to view these")
  await zoomWall(p).click()
  await p.waitForTimeout(500)
  const zoomDoor = { ...(await sheet(p)), ...(await pb(p)), mark: await p.evaluate(() => document.querySelectorAll('.pb-seg button[aria-label="The Zoom wall"] svg path').length) }
  check('The Zoom wall, pressed by a visitor, lets down the desk’s Log In sheet, which says what for, and shows nothing of the wall; its button is Zoom’s mark, drawn', zoomDoor.head === 'Log in to use Photo Booth' && zoomDoor.lead === 'Log in or sign up to get started.' && zoomDoor.stage === 'ask' && zoomDoor.zoom === 0 && zoomDoor.mark === 2, JSON.stringify(zoomDoor))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(500)
  await p.locator('.pb-msg .pb-btn').click()
  await p.waitForSelector('.pb[data-stage="live"] video.pb-cam', { timeout: 15000 })
  await p.waitForTimeout(800)
  b = await pb(p)
  const mirror = await p.evaluate(() => getComputedStyle(document.querySelector('.pb-cam')).transform)
  check('allowed, the camera is live for a visitor as for anyone, shown as a mirror shows it, with the shutter and Effects', (await sheet(p)).head === null && b.stage === 'live' && b.cam && /\| Take photo \| Effects$/.test(b.ctl) && /^matrix\(-1, 0, 0, 1/.test(mirror), JSON.stringify({ b, mirror }))
  // Taking a photo is what asks a visitor to log in
  await p.locator('.pb-shutter').click()
  await p.waitForTimeout(500)
  const asked = { ...(await sheet(p)), ...(await pb(p)), counting: await p.locator('.pb-ctl--count, .pb-count').count(), photos: await p.locator('.pb-photo').count() }
  check('the shutter, pressed by a visitor, takes no photo and counts nothing down: it lets down Log In, which says it is to use Photo Booth, and the camera stays as it was', asked.head === 'Log in to use Photo Booth' && asked.lead === 'Log in or sign up to get started.' && asked.stage === 'live' && asked.cam && asked.counting === 0 && asked.photos === 0, JSON.stringify(asked))
  await logIn(p)
  b = await pb(p)
  check('logged in from there, they are at the camera, which was not put away, and no photo was taken meanwhile: the shutter is theirs to press', (await sheet(p)).head === null && b.stage === 'live' && b.cam && b.shutter === 'Take photo' && b.wall === 0 && (await p.locator('.pb-photo').count()) === 0, JSON.stringify(b))
  await p.locator('.pb-ctl .pb-btn', { hasText: 'Effects' }).click()
  await p.waitForTimeout(500)
  const fx = await p.evaluate(() => { const g = document.querySelector('.pb-fx'); return { names: [...g.querySelectorAll('small')].map((s) => s.textContent).join(' '), on: g.querySelector('.on small')?.textContent, role: g.getAttribute('role'), live: g.querySelectorAll('video').length } })
  check('Effects is nine, each the camera seen through it, Normal in the middle and picked', fx.names === 'Mono Sepia Cool Pop Normal Negative Warm Faded Night' && fx.on === 'Normal' && fx.role === 'radiogroup' && fx.live === 9, JSON.stringify(fx))
  await p.locator('.pb-fx button', { hasText: 'Sepia' }).click()
  await p.waitForSelector('.pb[data-stage="live"] video.pb-cam', { timeout: 8000 })
  check('one picked is what the camera is seen through', /sepia/.test(await p.evaluate(() => document.querySelector('.pb-cam').style.filter)))
  await p.locator('.pb-shutter').click()
  await p.waitForTimeout(400)
  const counting = await p.evaluate(() => ({ mid: (() => { const b = document.querySelector('.pb-ctl--count .pb-shutter').getBoundingClientRect(); const g = document.querySelector('.pb-ctl--count .pb-shutter svg').getBoundingClientRect(); return Math.round(Math.abs(g.left + g.width / 2 - (b.left + b.width / 2)) + Math.abs(g.top + g.height / 2 - (b.top + b.height / 2))) })(), stage: document.querySelector('.pb').dataset.stage, n: document.querySelector('.pb-count')?.innerText.replace(/\s+/g, ' '), on: document.querySelector('.pb-count b.on')?.textContent, shutter: document.querySelector('.pb-shutter')?.getAttribute('aria-label'), bar: getComputedStyle(document.querySelector('.pb-ctl')).backgroundColor }))
  const red = /rgb\((\d+), (\d+), (\d+)\)/.exec(counting.bar)
  check('the shutter counts down from three: the bar turns red and counts, and the camera in it (in the middle of its ring) cancels', counting.stage === 'count' && counting.n === '3 2 1' && counting.on === '3' && counting.shutter === 'Cancel' && counting.mid <= 1 && !!red && +red[1] > 180 && +red[2] < 110 && +red[3] < 110, JSON.stringify(counting))
  await p.waitForSelector('.pb[data-stage="review"] img.pb-photo', { timeout: 10000 })
  await p.waitForTimeout(500)
  b = await pb(p)
  const shot = await p.evaluate(() => { const img = document.querySelector('.pb-photo'); return { jpeg: img.src.startsWith('data:image/jpeg'), w: img.naturalWidth } })
  check('then the photo, to look at: Retake, Post to the Wall, and Share (not Save)', b.stage === 'review' && b.ctl === 'Retake | Post to the Wall | Share this photo' && shot.jpeg && shot.w > 300, JSON.stringify({ b, shot }))
  const postingSays = await p.evaluate(() => document.querySelector('.wf[data-app="photobooth"] .pb-line')?.textContent ?? null)
  // (Dom's words for it are "Posting shares this photo and your name with everyone." Since 1 Dec that is so at once
  // only for someone on Shrug's list, further on; for anyone else it is so once the photo has been approved)
  check('and what posting does is said under it, in Dom’s words, and when: once Shrug has approved it, for someone who is not on Shrug’s list', postingSays === 'Posting shares this photo and your name with everyone, once Shrug has approved it.', String(postingSays))
  // Share hands the photo on: to the system's own share sheet where there is one (stood in for here, since a
  // browser with no screen has none to show), and otherwise to the clipboard, or failing both to a file
  await p.evaluate(() => { window.__shared = null; navigator.canShare = () => true; navigator.share = async (data) => { window.__shared = { name: data.files?.[0]?.name, type: data.files?.[0]?.type, size: data.files?.[0]?.size } } })
  await p.locator('.pb-ctl .pb-share').click()
  await p.waitForTimeout(900)
  const handed = await p.evaluate(() => window.__shared)
  check('Share hands the photo itself to the system’s share sheet, as a picture file', !!handed && /^Photo Booth \d{4}-\d\d-\d\d\.jpg$/.test(handed.name ?? '') && handed.type === 'image/jpeg' && handed.size > 5000, JSON.stringify(handed))
  await p.evaluate(() => { navigator.canShare = undefined; navigator.clipboard.write = () => Promise.reject(new Error('no clipboard')) })
  const [saved] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.locator('.pb-ctl .pb-share').click()])
  await p.waitForTimeout(300)
  const said = await p.evaluate(() => document.querySelector('.pb-toast')?.textContent ?? null)
  check('with no share sheet and no clipboard to take it, it is a file to keep, and the booth says so', !!saved && /^Photo Booth \d{4}-\d\d-\d\d\.jpg$/.test(saved.suggestedFilename()) && said === 'Saved to your downloads.', JSON.stringify({ file: saved?.suggestedFilename(), said }))
  await p.locator('.pb-btn--post').click()
  await p.waitForTimeout(1200)
  b = await pb(p)
  /** The photo at the strip's end, the newest: whether it is marked as waiting, how (`shown`: the words are there to be
   * read, all of them, across the foot of the picture and inside it), and what the demo has kept of it. */
  const newest = (p) =>
    p.evaluate(() => {
      const th = [...document.querySelectorAll('.pb-th')].at(-1)
      const mark = th?.querySelector('.pb-th__wait')
      const kept = JSON.parse(localStorage.getItem('shrug:wall-demo.v1') ?? '[]')[0] ?? {}
      return { name: th?.querySelector('small')?.textContent.trim(), fresh: th?.classList.contains('new'), marked: th?.classList.contains('waiting'), tag: mark?.textContent.trim() ?? null, shown: mark ? (() => { const m = mark.getBoundingClientRect(); const pic = th.querySelector('img').getBoundingClientRect(); return +getComputedStyle(mark).opacity === 1 && mark.scrollWidth <= mark.clientWidth && m.height >= 11 && m.left >= pic.left - 0.5 && m.right <= pic.right + 0.5 && m.top >= pic.top && Math.abs(m.bottom - pic.bottom) <= 0.5 })() : null, faint: th ? +getComputedStyle(th.querySelector('img')).opacity : null, says: th?.querySelector('button')?.getAttribute('aria-label'), state: kept.state ?? null, by: kept.by ?? null }
    })
  const first = await newest(p)
  // (Dom, 1 Dec: "Photos taken using the Photo Booth will show up for them next to the existing photos but won't show
  // for everyone until we've checked the image and approved it." A photo went straight to the wall until then.
  // Riley is a member and no more: not on Shrug's list)
  check('Post to the Wall, from someone who is not on Shrug’s list: the photo is in the strip for them, a little faint and marked "Awaiting approval" along its foot, kept as waiting, and the booth says only they can see it until Shrug approves it', b.wall === 1 && first.marked && first.tag === 'Awaiting approval' && first.shown === true && first.faint < 1 && first.fresh && first.state === 'waiting' && first.by === 'riley@example.test' && b.toast === 'Posted. Only you can see it until Shrug approves it.' && /^Your photo, \w+ \d{1,2}, \d{4}, awaiting approval: only you can see it$/.test(first.says ?? ''), JSON.stringify({ b, first }))
  await p.locator('.pb-th button').first().click()
  await p.waitForTimeout(500)
  b = await pb(p)
  const meta = await p.evaluate(() => document.querySelector('.pb-meta')?.innerText.replace(/\s*\n\s*/g, ' / '))
  const bar = await p.evaluate(() => { const ctl = document.querySelector('.pb-ctl').getBoundingClientRect(); const cam = document.querySelector('.pb-shutter.back').getBoundingClientRect(); const share = document.querySelector('.pb-ctl .pb-share').getBoundingClientRect(); return { camMid: Math.round(Math.abs(cam.left + cam.width / 2 - (ctl.left + ctl.width / 2))), shareRight: Math.round(ctl.right - share.right), x: document.querySelector('.pb-th.on .pb-th__x')?.getAttribute('aria-label') } })
  check('a photo opens large, with who took it and when, and, of one that is waiting, that it is awaiting approval; the camera’s button is in the middle of the bar, Share at its right (no Save), and its own taker has an x on it in the strip (and no Flag: that is for someone else’s)', b.stage === 'large' && /Riley Chen \/ \w+ \d{1,2}, \d{4} · Awaiting approval$/.test(meta ?? '') && b.ctl === 'Back to the camera | Share this photo' && bar.camMid <= 1 && bar.shareRight <= 24 && bar.x === 'Remove this photo', JSON.stringify({ b, meta, bar }))
  await p.locator('.pb-shutter.back').click()
  await p.waitForTimeout(500)
  check('the camera’s button goes back to the camera', (await pb(p)).stage === 'live', (await pb(p)).stage)
  await p.locator('.pb-th button').first().click()
  await p.waitForTimeout(400)
  await p.locator('.pb-th__x').click()
  await p.waitForTimeout(600)
  b = await pb(p)
  check('the x takes it away, waiting or not: it is its taker’s to remove', b.wall === 0 && b.toast === 'Removed.' && (await p.evaluate(() => JSON.parse(localStorage.getItem('shrug:wall-demo.v1') ?? '[]').length)) === 0, JSON.stringify(b))
  // (four to a sheet is not taken any more: its button is the Zoom wall's. One photo at a time. Dom, 30 Nov)
  if (b.stage !== 'live') { await p.locator('.pb-shutter.back').click().catch(() => {}); await p.waitForTimeout(600) }
  b = await pb(p)
  check('the switch at the left of the bar is the Zoom wall or one photo, and one photo is what is picked; a film is not taken here, and says so', /^The Zoom wall \| One photo\* \| A film: not in this booth \(off\) \| Take photo \| Effects$/.test(b.ctl), b.ctl)
  await p.locator('.pb-shutter').click()
  await p.waitForSelector('.pb[data-stage="review"] img.pb-photo', { timeout: 30000 })
  await p.waitForTimeout(400)
  const again = await p.evaluate(() => { const img = document.querySelector('.pb-photo'); return { w: img.naturalWidth, h: img.naturalHeight, n: document.querySelectorAll('.pb-photo').length } })
  const fourUp = await p.locator('.pb [aria-label*="four to a sheet" i], .pb [aria-label*="four photos" i]').count()
  check('the shutter takes a photo, one, as it did the first: nothing in the booth offers four to a sheet', again.n === 1 && again.w > 300 && again.h > 300 && Math.abs(again.w - shot.w) <= 2 && fourUp === 0, JSON.stringify({ again, first: shot, fourUp }))
  // (this one is posted, and waits: once it is approved there is something on the wall for a visitor to look at, and
  // for someone else to flag)
  await p.locator('.pb-btn--post').click(); await p.waitForTimeout(1000)
  // logging out leaves the camera where it is: it is anyone's. What is a member's is taking a photo. And a photo
  // that is waiting is its taker's alone: a visitor is not shown it
  await logOut(p)
  b = await pb(p)
  check('logged out, the camera is still there (there is no door to be put back at); the photo that was posted is waiting, and a visitor is not shown it: the wall says it has no photos yet', b.stage === 'live' && b.cam && !b.door && b.wall === 0 && b.strip === 'No photos yet. Take one and be first on the wall.', JSON.stringify(b))
  // …nor is anyone else who is logged in (from the shutter, which asks a visitor to)
  await p.locator('.pb-shutter').click()
  await p.waitForTimeout(400)
  await logIn(p, 'sam@example.test', '4155550177', 'Sam Okafor')
  b = await pb(p)
  check('someone else, logged in, is not shown it either: until Shrug approves it, it is nobody’s to see but its taker’s', b.wall === 0 && b.strip === 'No photos yet. Take one and be first on the wall.', JSON.stringify(b))
  await logOut(p)
  // its taker, back again, still has it, marked; and loses sight of it by logging out, wherever they were looking
  await p.locator('.pb-shutter').click()
  await p.waitForTimeout(400)
  await logInAgain(p, 'riley@example.test')
  const waits = await newest(p)
  b = await pb(p)
  check('its taker, logged in again, still has it in the strip, marked as it was', b.wall === 1 && waits.marked && waits.tag === 'Awaiting approval' && waits.shown === true && waits.state === 'waiting', JSON.stringify({ wall: b.wall, waits }))
  await p.locator('.pb-th button').first().click(); await p.waitForTimeout(400)
  await logOut(p)
  b = await pb(p)
  check('logged out with that photo open, they are back at the camera and the wall is empty: nobody is left looking at a photo that is not theirs to see', b.stage === 'live' && b.cam && b.wall === 0 && (await p.locator('.pb-photo').count()) === 0, JSON.stringify(b))
  // Approving is Shrug's to do, on the real server, which is not built. The demo's stand-in for it is an address
  // that says ?approve: whatever is waiting in this browser is approved as the wall is read (src/os/wall.ts).
  // Nothing in the page leads to it
  /** The page loaded again at an address, with Photo Booth open on it (and, if asked, its camera allowed again). */
  const loadAgain = async (query, camera = false) => {
    await p.goto(`${BASE}?${query}`, { waitUntil: 'load' })
    await p.waitForTimeout(1600)
    if (!(await p.locator('.wf[data-app="photobooth"][data-open]').count())) await openFromDesk(p, 'photobooth')
    if (!camera) return
    await p.locator('.pb-msg .pb-btn').click()
    await p.waitForSelector('.pb[data-stage="live"] video.pb-cam', { timeout: 15000 })
    await p.waitForTimeout(600)
  }
  const leads = await p.evaluate(() => [...document.querySelectorAll('a, button')].filter((el) => /approv/i.test(`${el.textContent} ${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('href') ?? ''}`)).length)
  await loadAgain('still&empty&approve')
  const passed = await newest(p)
  b = await pb(p)
  check('approved (in the demo, by an address that says ?approve, which stands in for Shrug and which nothing in the page leads to), it is on the wall for everyone: a visitor is shown it under its taker’s name, with nothing marked on it', leads === 0 && b.wall === 1 && passed.marked === false && passed.tag === null && passed.faint === 1 && passed.state === 'public' && /Riley Chen$/.test(passed.name ?? '') && /^A photo by Riley Chen, \w+ \d{1,2}, \d{4}$/.test(passed.says ?? ''), JSON.stringify({ leads, wall: b.wall, passed }))
  await loadAgain('still&empty', true)
  b = await pb(p)
  check('…and it stays approved: at the plain address again it is still on the wall, for a visitor', b.stage === 'live' && b.wall === 1 && (await newest(p)).state === 'public', JSON.stringify(b))
  await p.locator('.pb-th button').first().click(); await p.waitForTimeout(400)
  const looking = await pb(p)
  await p.locator('.pb-shutter.back').click(); await p.waitForTimeout(400)
  b = await pb(p)
  check('a visitor can look at the wall, and the camera’s button there leads back to the camera', looking.stage === 'large' && b.stage === 'live' && b.cam && !b.door, JSON.stringify({ looking: looking.stage, then: b.stage }))
  // someone else, logged in (from the shutter, which asks a visitor to), is shown it now that it is public, and
  // cannot remove it: they can flag it for Shrug to look at, and are not shown it again. It stays on the wall: its
  // taker, and anyone else, still has it
  await p.locator('.pb-shutter').click()
  await p.waitForTimeout(400)
  await logInAgain(p, 'sam@example.test')
  await p.locator('.pb-th button').first().click(); await p.waitForTimeout(400)
  const theirs = await pb(p)
  const noX = await p.locator('.pb-th__x').count()
  check('someone else, logged in, is not offered the x on another person’s photo: only its taker removes it', noX === 0 && theirs.wall === 1, JSON.stringify({ noX, wall: theirs.wall }))
  await p.locator('.pb-ctl .pb-btn', { hasText: 'Flag' }).click(); await p.waitForTimeout(500)
  b = await pb(p)
  check('they can flag it, for Shrug to look at: they are not shown it again, and the booth says so', /^Flag this photo as not right for the wall \| Back to the camera \| Share this photo$/.test(theirs.ctl) && b.wall === 0 && b.toast === 'Flagged for Shrug to look at. You won’t be shown it again.', JSON.stringify({ theirs: theirs.ctl, wall: b.wall, toast: b.toast }))
  await logOut(p)
  await p.locator('.pb-shutter').click()
  await p.waitForTimeout(400)
  await logInAgain(p, 'riley@example.test')
  const mine = await p.evaluate(() => { const th = document.querySelector('.pb-th'); return { n: document.querySelectorAll('.pb-th').length, tag: th?.querySelector('.pb-th__wait')?.textContent.trim() ?? null, says: th?.querySelector('button')?.getAttribute('aria-label') ?? null } })
  check('a flag takes nothing off the wall: the photo is still there for its taker (and for everyone else), as it was', mine.n === 1 && mine.tag === null && /^A photo by Riley Chen, /.test(mine.says ?? '') && !/flagged/i.test(mine.says ?? ''), JSON.stringify(mine))

  // The Zoom wall (Dom, 30 Nov): screenshots of calls, where the camera's picture is. Shrug's own have not been
  // supplied, so each is a place kept for one, a black square ("Just use placeholder black squares for the Zoom
  // images for now"); the plus at the bar's right adds one of a person's own, which this browser keeps. One that is
  // added goes as a photo does (Dom, 1 Dec: "their photos/uploads"): from someone who is not on Shrug's list it
  // waits for approval, where they alone see it, marked
  const zw = (p) =>
    p.evaluate(async () => {
      const z = document.querySelector('.wf[data-app="photobooth"] .pb-zoom')
      if (!z) return null
      const cells = [...z.querySelectorAll('li')]
      const rects = cells.map((c) => c.getBoundingClientRect())
      const own = z.querySelector('li[data-zoom="added"] img')
      if (own && !own.complete) await new Promise((done) => { own.addEventListener('load', done, { once: true }); setTimeout(done, 5000) })
      const ctl = document.querySelector('.pb-ctl').getBoundingClientRect()
      const mid = (sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r ? r.left + r.width / 2 : NaN }
      return {
        says: `${z.getAttribute('role')}: ${z.getAttribute('aria-label')}`,
        kinds: cells.map((c) => c.dataset.zoom).join(' '),
        black: cells.filter((c) => c.dataset.zoom === 'blank').every((c) => getComputedStyle(c).backgroundColor === 'rgb(0, 0, 0)' && !c.querySelector('img')),
        kept: [...new Set(cells.filter((c) => c.dataset.zoom === 'blank').map((c) => c.querySelector('[role="img"]')?.getAttribute('aria-label') ?? null))].join(' | '),
        square: rects.every((r) => r.width > 120 && Math.abs(r.width - r.height) <= 1 && Math.abs(r.width - rects[0].width) <= 1),
        across: rects.filter((r) => Math.abs(r.top - rects[0].top) < 1).length,
        over: (() => { const v = document.querySelector('.pb-view').getBoundingClientRect(); const r = z.getBoundingClientRect(); return Math.round(Math.abs(r.left - v.left) + Math.abs(r.top - v.top) + Math.abs(r.right - v.right) + Math.abs(r.bottom - v.bottom)) })(),
        camMid: Math.round(Math.abs(mid('.pb-shutter.back') - (ctl.left + ctl.width / 2))),
        plusRight: Math.round(ctl.right - (document.querySelector('.pb-ctl button[aria-label^="Add a Zoom"]')?.getBoundingClientRect().right ?? NaN)),
        asks: document.querySelector('.pb-ctl input[type="file"]')?.accept ?? null,
        own: own ? { first: cells[0].dataset.zoom === 'added', alt: own.alt, jpeg: own.src.startsWith('data:image/jpeg'), w: own.naturalWidth, h: own.naturalHeight, bytes: own.src.length, x: cells[0].querySelector('.pb-th__x')?.getAttribute('aria-label') ?? null, mark: cells[0].querySelector('.pb-wait')?.textContent.trim() ?? null, faint: +getComputedStyle(own).opacity < 1, state: (JSON.parse(localStorage.getItem('shrug:zoom-demo.v1') ?? '[]')[0] ?? {}).state ?? null } : null,
        stored: (JSON.parse(localStorage.getItem('shrug:zoom-demo.v1') ?? '[]') ?? []).length,
        toast: document.querySelector('.pb-toast')?.textContent ?? null,
      }
    })
  const BLANKS = Array(12).fill('blank').join(' ')
  await zoomWall(p).click()
  await p.waitForTimeout(600)
  b = await pb(p)
  let z = await zw(p)
  check('for someone logged in, The Zoom wall is shown where the camera’s picture was: twelve black squares, four across, each a place kept for a screenshot of Shrug’s (none has been supplied), and nothing of anyone’s yet', b.stage === 'zoom' && !b.cam && !!z && z.says === 'region: The Zoom wall' && z.kinds === BLANKS && z.black && z.kept === 'A place kept for a Zoom screenshot' && z.square && z.across === 4 && z.over === 0 && z.own === null, JSON.stringify({ stage: b.stage, z }))
  check('its bar: the switch says the Zoom wall is what is shown, the camera’s button in the middle goes back to the camera, and at the right is a plus, to add a screenshot of one’s own', b.ctl === 'The Zoom wall* | One photo | A film: not in this booth (off) | Back to the camera | Add a Zoom screenshot of your own' && !!z && z.camMid <= 1 && z.plusRight <= 24 && z.asks === 'image/*', JSON.stringify({ ctl: b.ctl, camMid: z?.camMid, plusRight: z?.plusRight, asks: z?.asks }))
  // (a screenshot, made up for the purpose as the camera is: a picture 1600 by 900, which the browser draws)
  const screenshot = Buffer.from((await p.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 1600, height: 900 }); const g = c.getContext('2d'); g.fillStyle = '#1f6fe0'; g.fillRect(0, 0, 1600, 900); g.fillStyle = '#fff'; g.fillRect(120, 120, 640, 360); return c.toDataURL('image/png') })).split(',')[1], 'base64')
  const [chooser] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.locator('.pb-ctl button[aria-label="Add a Zoom screenshot of your own"]').click()])
  if (chooser) await chooser.setFiles({ name: 'Zoom call.png', mimeType: 'image/png', buffer: screenshot })
  await p.waitForSelector('.pb-zoom li[data-zoom="added"]', { timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(300)
  z = await zw(p)
  check('the plus asks for one picture from their computer, and the one chosen is on the wall for them at once: the first square, before the twelve kept for Shrug’s, a square as they are; from someone who is not on Shrug’s list it waits, a little faint and marked "Awaiting approval", and the booth says only they can see it until Shrug approves it', !!chooser && !chooser.isMultiple() && !!z?.own && z.kinds === `added ${BLANKS}` && z.own.first && z.own.alt === 'A Zoom screenshot you added, awaiting approval' && z.own.mark === 'Awaiting approval' && z.own.faint && z.own.state === 'waiting' && z.square && z.across === 4 && z.toast === 'Added. Only you can see it until Shrug approves it.', JSON.stringify(z))
  check('it is kept as a JPEG no larger than a wall needs (1600 by 900 is made 1280 by 720), and whoever added it has an x on it', !!z?.own && z.own.jpeg && z.own.w === 1280 && z.own.h === 720 && z.own.x === 'Remove this screenshot' && z.stored === 1, JSON.stringify(z?.own))
  await p.locator('.pb-ctl input[type="file"]').setInputFiles({ name: 'Notes.txt', mimeType: 'text/plain', buffer: Buffer.from('Not a picture.') })
  await p.waitForTimeout(400)
  z = await zw(p)
  check('a file that is not a picture is not added, and the booth says what to choose', !!z && z.kinds === `added ${BLANKS}` && z.stored === 1 && z.toast === 'Choose a picture: a screenshot of a Zoom call.', JSON.stringify({ kinds: z?.kinds, toast: z?.toast }))
  // it is this browser's to keep: the page is loaded again, and it is still there
  const added = z?.own?.bytes
  await p.reload({ waitUntil: 'load' })
  await p.waitForTimeout(1600)
  if (!(await p.locator('.wf[data-app="photobooth"][data-open]').count())) await openFromDesk(p, 'photobooth')
  await zoomWall(p).click()
  await p.waitForTimeout(600)
  b = await pb(p)
  z = await zw(p)
  check('it is kept in this browser: with the page loaded again, it is still the first square of the Zoom wall, the same picture, with its x, and still waiting', b.stage === 'zoom' && !!z?.own && z.kinds === `added ${BLANKS}` && z.own.first && z.own.jpeg && z.own.w === 1280 && z.own.h === 720 && z.own.bytes === added && z.own.x === 'Remove this screenshot' && z.own.mark === 'Awaiting approval' && z.own.state === 'waiting', JSON.stringify(z))
  await p.locator('.pb-seg button[aria-label="One photo"]').click()
  await p.waitForTimeout(400)
  b = await pb(p)
  check('One photo, in the switch, goes back from the Zoom wall to the camera (which is asked for again: the page was loaded again)', b.stage === 'ask' && b.zoom === 0 && /^The Zoom wall \| One photo\* /.test(b.ctl), JSON.stringify(b))
  // The Zoom wall is a member's: whoever logs out while it is showing is back at the camera
  await zoomWall(p).click()
  await p.waitForTimeout(500)
  await logOut(p)
  b = await pb(p)
  check('logged out with the Zoom wall showing, it is put away: they are back at the camera', b.stage === 'ask' && b.zoom === 0 && !b.door, JSON.stringify(b))
  // someone else is not shown what is waiting: their Zoom wall is the twelve places kept for Shrug's
  await zoomWall(p).click()
  await p.waitForTimeout(400)
  await logInAgain(p, 'sam@example.test')
  await zoomWall(p).click()
  await p.waitForTimeout(600)
  z = await zw(p)
  check('someone else, logged in, is not shown a screenshot that is waiting: their Zoom wall is the twelve places kept for Shrug’s, though it is still kept', !!z && z.kinds === BLANKS && z.own === null && z.stored === 1, JSON.stringify({ kinds: z?.kinds, stored: z?.stored }))
  // approved (the demo's stand-in again: an address that says ?approve), they are shown it, and cannot take it off
  await loadAgain('still&empty&approve')
  await zoomWall(p).click()
  await p.waitForTimeout(600)
  z = await zw(p)
  check('approved, it is on the Zoom wall for someone else: said to be Riley’s, with nothing marked on it, and they are not offered its x: only whoever added it removes it', !!z?.own && z.kinds === `added ${BLANKS}` && z.own.alt === 'A Zoom screenshot added by Riley Chen' && z.own.mark === null && !z.own.faint && z.own.state === 'public' && z.own.x === null, JSON.stringify(z?.own ?? z))
  await loadAgain('still&empty')
  await logOut(p)
  await zoomWall(p).click()
  await p.waitForTimeout(400)
  await logInAgain(p, 'riley@example.test')
  await zoomWall(p).click()
  await p.waitForTimeout(600)
  await p.locator('.pb-zoom li[data-zoom="added"] .pb-th__x').click()
  await p.waitForTimeout(500)
  z = await zw(p)
  check('its x, for whoever added it, takes it off again: the wall is the twelve places kept for Shrug’s, the booth says so, and nothing of it is kept', !!z && z.kinds === BLANKS && z.own === null && z.stored === 0 && z.toast === 'Removed from the Zoom wall.', JSON.stringify(z))
  await p.locator('.pb-shutter.back').click()
  await p.waitForTimeout(400)
  check('and the camera’s button, in the middle of its bar, goes back to the camera', (await pb(p)).stage === 'ask' && (await pb(p)).zoom === 0, (await pb(p)).stage)
  // ---- Someone on Shrug's list (Dom, 1 Dec: "If an account is whitelisted, their photos/uploads should
  // automatically upload publicly for people to see"): what they post is public at once, with no waiting
  await logOut(p)
  await p.locator('.pb-msg .pb-btn').click()
  await p.waitForSelector('.pb[data-stage="live"] video.pb-cam', { timeout: 15000 })
  await p.waitForTimeout(600)
  await p.locator('.pb-shutter').click()
  await p.waitForTimeout(400)
  await logInListed(p)
  await p.locator('.pb-shutter').click()
  await p.waitForSelector('.pb[data-stage="review"] img.pb-photo', { timeout: 30000 })
  await p.waitForTimeout(400)
  const listedSays = await p.evaluate(() => document.querySelector('.wf[data-app="photobooth"] .pb-line')?.textContent ?? null)
  await p.locator('.pb-btn--post').click()
  await p.waitForTimeout(1200)
  b = await pb(p)
  const listed = await newest(p)
  check('someone on Shrug’s list is told, in Dom’s words, that posting shares the photo and their name with everyone, and it does at once: it is on the wall beside the other with nothing marked on it, kept as public, and the booth says it is on the wall', listedSays === 'Posting shares this photo and your name with everyone.' && b.wall === 2 && listed.marked === false && listed.tag === null && listed.faint === 1 && listed.state === 'public' && listed.by === 'lp@example.test' && /Jordan Avery$/.test(listed.name ?? '') && /^A photo by Jordan Avery, /.test(listed.says ?? '') && b.toast === 'Posted. It’s on the wall.', JSON.stringify({ listedSays, wall: b.wall, listed, toast: b.toast }))
  await zoomWall(p).click()
  await p.waitForTimeout(600)
  await p.locator('.pb-ctl input[type="file"]').setInputFiles({ name: 'Zoom call.png', mimeType: 'image/png', buffer: screenshot })
  await p.waitForSelector('.pb-zoom li[data-zoom="added"]', { timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(300)
  z = await zw(p)
  check('a screenshot they add is on the Zoom wall at once too: the first square, said to be theirs by name, with nothing marked on it, kept as public, and the booth says it was added', !!z?.own && z.kinds === `added ${BLANKS}` && z.own.alt === 'A Zoom screenshot added by Jordan Avery' && z.own.mark === null && !z.own.faint && z.own.state === 'public' && z.own.x === 'Remove this screenshot' && z.toast === 'Added to the Zoom wall.', JSON.stringify(z?.own ?? z))
  await logOut(p)
  b = await pb(p)
  check('with them logged out, a visitor is shown their photo on the wall straight away, beside the one that was approved', b.stage === 'live' && b.cam && b.wall === 2, JSON.stringify(b))
  await zoomWall(p).click()
  await p.waitForTimeout(400)
  await logInAgain(p, 'sam@example.test')
  await zoomWall(p).click()
  await p.waitForTimeout(600)
  z = await zw(p)
  check('…and someone else, logged in, is shown their screenshot on the Zoom wall straight away, with no x on it', !!z?.own && z.kinds === `added ${BLANKS}` && z.own.alt === 'A Zoom screenshot added by Jordan Avery' && z.own.mark === null && z.own.x === null, JSON.stringify(z?.own ?? z))
  check('nothing went wrong on the way (Photo Booth)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()
  await booth.close()

  // without a camera to give, it says the camera is off, and the wall still works
  const none = await chromium.launch()
  t = await A.open(none, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await openFromDesk(p, 'photobooth')
  await p.locator('.pb-msg .pb-btn').click()
  await p.waitForSelector('.pb[data-stage="refused"]', { timeout: 15000 })
  b = await pb(p)
  check('refused the camera, it says the camera is off and how to turn it on, with Try Again', b.msg === 'The camera is off / Turn it on for this site in your browser’s settings, then try again. The wall below still works without it. / Try Again', String(b.msg))
  // (a visitor, here: nobody has to be logged in to be asked for the camera. With no camera there is nothing to
  // take a photo with, so the shutter is off, and asks nobody to log in)
  await p.locator('.pb-shutter').click({ force: true })
  await p.waitForTimeout(400)
  check('with no camera the shutter is off: pressed, it does nothing, and does not ask a visitor to log in', b.shutter === 'Take photo, unavailable' && / \| Take photo, unavailable \(off\)$/.test(b.ctl) && (await sheet(p)).head === null && (await pb(p)).stage === 'refused', JSON.stringify({ ctl: b.ctl, sheet: await sheet(p) }))
  await t.ctx.close()
  await none.close()

  // ---- Weather: the Mac's own, opened from Apps (the forecast is the checks' stand-in for the National
  // Weather Service's: lib.cjs). It opened from the San Francisco widget on the desk, which is gone from today's
  // desk (Dom, 30 Nov: "the Weather widget (now just a weather app)"): the art's widget is where that one stood
  const WT = '.wf[data-app="weather"]'
  const skies = await A.launch()
  const openWeather = async (weather, more = {}) => {
    const w = await A.open(skies, { device: 'desktop', base: BASE, query: 'empty', locale: 'en-US', timezoneId: 'America/Los_Angeles', weather, ...more })
    await w.page.waitForSelector(`[data-desk="${A.APPS[0]}"]`, { timeout: 20000 })
    await w.page.waitForTimeout(900)
    // (what is asked of the Norwegian service, London's, is listened for from here: its forecast is asked for
    // as the window opens, for its card among the places, and not when the card is pressed)
    w.met = []
    w.page.on('request', (r) => /api\.met\.no/.test(r.url()) && w.met.push({ url: r.url(), agent: Object.keys(r.headers()).filter((h) => !/^(accept|accept-language|accept-encoding|referer|origin|user-agent|sec-|connection|host|pragma|cache-control)/i.test(h)) }))
    await A.fromApps(w.page, 'weather')
    await w.page.waitForSelector(`${WT}[data-open] .wt-msg, ${WT}[data-open] .wt-col`, { timeout: 15000 })
    await w.page.waitForTimeout(1200)
    return w
  }
  const wt = (p) => p.evaluate((WT) => {
    const w = document.querySelector(WT)
    const text = (sel, from = w) => from.querySelector(sel)?.textContent.replace(/\s+/g, ' ').trim() ?? null
    const tile = (name) => [...w.querySelectorAll('.wt-tile')].find((x) => (x.getAttribute('aria-label') ?? '').startsWith(name))
    const feel = tile('Feels like')
    const app = w.querySelector('.wt-app')
    const dock = document.querySelector('.dock__shelf').getBoundingClientRect()
    const box = w.getBoundingClientRect()
    return {
      kind: app.dataset.kind,
      light: app.dataset.light,
      sky: !!w.querySelector('.wt-sky'),
      clouds: w.querySelectorAll('.wt-sky .wt-cloud').length,
      drift: [...w.querySelectorAll('.wt-sky .wt-cloud')].some((c) => getComputedStyle(c).animationName !== 'none'),
      canvas: !!w.querySelector('.wt-sky canvas'),
      place: text('.wt-head h1'),
      temp: text('.wt-temp'),
      feels: text('.wt-feel'),
      range: text('.wt-range'),
      ink: getComputedStyle(w.querySelector('.wt-temp') ?? app).color,
      tiles: [...w.querySelectorAll('.wt-tile')].map((x) => (x.getAttribute('aria-label') ?? '').replace(/^The moon: .*/, 'The moon').replace(/^Sunrise$/, 'Sunset')).join(' | '),
      feel: feel ? { big: text('.wt-big', feel), mid: text('.wt-mid', feel), gap: text('.wt-gap', feel), says: text('p', feel) } : null,
      rain: text('.wt-big', tile('Chance of rain') ?? w),
      humid: text('.wt-big', tile('Humidity') ?? w),
      places: [...w.querySelectorAll('.wt-card')].map((c) => `${c.querySelector('.wt-card__top')?.firstElementChild?.firstChild?.textContent.trim() ?? c.textContent.trim().slice(0, 14)}${c.getAttribute('aria-current') ? '*' : ''}`).join(' | '),
      none: text('.wt-none'),
      msg: w.querySelector('.wt-msg')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null,
      wide: w.querySelector('.wt').scrollWidth - w.querySelector('.wt').clientWidth,
      clear: box.bottom <= dock.top + 1 && box.top >= 24,
      hours: [...w.querySelectorAll('.wt-hours li')].slice(0, 4).map((li) => li.textContent.replace(/\s+/g, ' ').trim()).join(' | '),
      spilt: [...w.querySelectorAll('.wt-tile')].filter((x) => x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1).map((x) => x.getAttribute('aria-label')).join(' | '),
    }
  }, WT)
  /** Whether what falls in the sky is moving: its canvas drawn differently a little later. */
  const falling = async (p) => {
    const shot = () => p.evaluate((WT) => document.querySelector(`${WT} .wt-sky canvas`)?.toDataURL() ?? null, WT)
    const a = await shot(); await p.waitForTimeout(400); const b = await shot()
    return { drawn: !!a && a.length > 2000, moves: !!a && a !== b }
  }
  let w = await openWeather()
  p = w.page
  let s = await wt(p)
  // (the forecast has been answered by now, which is what the widget waited for before it was drawn)
  const widgets = await p.evaluate(() => { const art = document.querySelector('.aw')?.getBoundingClientRect(); return { weather: document.querySelectorAll('.sf').length, said: [...document.querySelectorAll('.os__windows *')].some((el) => !el.closest('.wf') && !el.children.length && /San Francisco/.test(el.textContent)), art: art ? `${Math.round(art.left)},${Math.round(art.top)}` : null } })
  check('today’s desk has no weather widget: nothing on it says San Francisco but the Weather window, and the art’s widget is in the corner where the weather’s was (18 from the left, 46 from the top)', widgets.weather === 0 && !widgets.said && widgets.art === '18,46', JSON.stringify(widgets))
  check('its icon in Apps opens Weather: the window is the sky of the place, clear of the menu bar and the Dock, with the place’s name, its temperature large, how it feels, and the day’s high and low', (await front(p)) === 'weather' && s.sky && s.clear && s.place === 'San Francisco' && /^58°/.test(s.temp ?? '') && /Feels Like: 58°/.test(s.feels ?? '') && /^H:\d+° L:\d+°$/.test(s.range ?? '') && s.ink === 'rgb(255, 255, 255)', JSON.stringify({ place: s.place, temp: s.temp, feels: s.feels, range: s.range, ink: s.ink, clear: s.clear }))
  check('a mostly cloudy sky is clouds, and they drift', s.kind === 'cloud' && s.clouds >= 2 && s.drift && !s.canvas, JSON.stringify({ kind: s.kind, light: s.light, clouds: s.clouds, drift: s.drift, canvas: s.canvas }))
  check('under them, tiles: Feels Like first, then the wind, the hours ahead, humidity, rain, the week, the moon and the sun', s.tiles === 'Feels like | Wind | The hours ahead | Humidity | Chance of rain | Day by day | The moon | Sunset', s.tiles)
  check('Feels Like says what it feels like and what it is: at 58 with a breeze, the same', !!s.feel && s.feel.big === '58°' && s.feel.mid === 'Actual: 58°' && s.feel.gap === '=' && s.feel.says === 'Similar to the actual temperature.', JSON.stringify(s.feel))
  check('humidity and the chance of rain are the Service’s own numbers', s.humid === '76%' && s.rain === '10%', `${s.humid} ${s.rain}`)
  check('nothing in a tile is cut off, and the window does not scroll sideways', s.spilt === '' && s.wide <= 0, JSON.stringify({ spilt: s.spilt, wide: s.wide }))
  check('the places are down its left, the one shown picked: three in the United States, and London', /^San Francisco\* \| Los Angeles \| New York \| London$/.test(s.places), s.places)
  await p.locator(`${WT} .wt-seg button[aria-label*="ain"]`).first().click(); await p.waitForTimeout(300)
  const asRain = (await wt(p)).hours
  check('the hours ahead can be read as the chance of rain', /\d+%/.test(asRain), asRain)
  await p.locator(`${WT} .wt-card`, { hasText: 'New York' }).click(); await p.waitForTimeout(700)
  s = await wt(p)
  check('another place, picked, is shown', s.place === 'New York' && /New York\*/.test(s.places), JSON.stringify({ place: s.place, places: s.places }))
  // London (Dom, 27 Nov) is not the Weather Service's to forecast: it is the Norwegian Meteorological Institute's,
  // in Celsius, asked for once, and said to be theirs with the licence it is given under
  const metAsked = w.met
  await p.locator(`${WT} .wt-card`, { hasText: 'London' }).click(); await p.waitForTimeout(900)
  s = await wt(p)
  const foot = await p.evaluate((WT) => ({ says: document.querySelector(`${WT} .wt-foot`)?.textContent.replace(/\s+/g, ' ').trim() ?? '', links: [...document.querySelectorAll(`${WT} .wt-foot a`)].map((a) => a.getAttribute('href')).join(' | ') }), WT)
  check('London is shown from another service’s forecast, its Celsius put into Fahrenheit (9 is 48), with the tiles the others have', s.place === 'London' && /London\*/.test(s.places) && /^48°/.test(s.temp ?? '') && /^H:\d+° L:\d+°$/.test(s.range ?? '') && /Feels like \| Wind \| The hours ahead/.test(s.tiles) && s.humid === '81%' && s.spilt === '', JSON.stringify({ place: s.place, temp: s.temp, range: s.range, tiles: s.tiles, humid: s.humid, spilt: s.spilt }))
  check('and its foot says whose the data is and under what licence, as their terms ask', /^Data from MET Norway/.test(foot.says) && /CC BY 4\.0/.test(foot.says) && /api\.met\.no\/doc\/License/.test(foot.links), JSON.stringify(foot))
  await p.locator(`${WT} .wt-card`, { hasText: 'New York' }).click(); await p.waitForTimeout(500)
  await p.locator(`${WT} .wt-card`, { hasText: 'London' }).click(); await p.waitForTimeout(700)
  const london = metAsked.filter((r) => /lat=51\.5074&lon=-0\.1278/.test(r.url))
  check('it is asked as their terms ask of a small site: the place to four decimals, nothing added to the request, once, and not again while its answer is good', london.length === 1 && metAsked.every((r) => /\/weatherapi\/locationforecast\/2\.0\/complete\?lat=-?\d+\.\d{4}&lon=-?\d+\.\d{4}$/.test(r.url) && r.agent.length === 0), JSON.stringify(metAsked))
  await p.locator(`${WT} .wt-card`, { hasText: 'New York' }).click(); await p.waitForTimeout(500)
  await p.locator(`${WT} .wt-find input`).fill('los'); await p.waitForTimeout(250)
  const found = (await wt(p)).places
  await p.locator(`${WT} .wt-find input`).fill('zzz'); await p.waitForTimeout(250)
  s = await wt(p)
  check('the field over them finds a place by name, and says so when none is called that', found === 'Los Angeles' && s.places === '' && s.none === 'No place here is called that.', JSON.stringify({ found, places: s.places, none: s.none }))
  await p.locator(`${WT} .wt-find input`).fill('')
  const clear = await p.evaluate((WT) => { const f = document.querySelector(`${WT} .wt-fold`).getBoundingClientRect(); const i = document.querySelector(`${WT} .wt-find`).getBoundingClientRect(); return Math.round(i.top - f.bottom) }, WT)
  check('the round button at the sidebar’s head is clear of the search field under it (they do not touch)', clear >= 8 && clear <= 14, String(clear))
  await p.locator(`${WT} .wt-fold`).click(); await p.waitForTimeout(300)
  check('the button at its head puts the places away, and brings them back', (await p.locator(`${WT} .wt-side`).count()) === 0 && (await p.locator(`${WT} .wt-fold`).getAttribute('aria-label')) === 'Show the places')
  check('nothing went wrong on the way (Weather)', A.realErrors(w.errors).length === 0, A.realErrors(w.errors).join(' | '))
  await w.ctx.close()
  // cold and windy, in the rain: it feels colder than it is, and the rain falls
  w = await openWeather({ temperature: 44, windSpeed: '15 mph', shortForecast: 'Rain Showers' })
  p = w.page
  s = await wt(p)
  let fall = await falling(p)
  check('at 44 in a 15 mph wind it feels like 37 (the Service’s wind chill): seven lower, and it says the wind is why', /Feels Like: 37°/.test(s.feels ?? '') && !!s.feel && s.feel.big === '37°' && s.feel.mid === 'Actual: 44°' && s.feel.gap === '↓7°' && s.feel.says === 'Wind is making it feel colder.', JSON.stringify({ feels: s.feels, feel: s.feel }))
  check('in rain the sky is rain, and it falls', s.kind === 'rain' && s.canvas && fall.drawn && fall.moves, JSON.stringify({ kind: s.kind, ...fall }))
  await w.ctx.close()
  // for someone who has asked for less motion, the sky is still
  w = await openWeather({ shortForecast: 'Rain Showers' }, { reducedMotion: true })
  p = w.page
  s = await wt(p)
  fall = await falling(p)
  check('with less motion asked for, the sky is the same sky, and nothing in it moves', s.kind === 'rain' && !s.drift && !fall.moves, JSON.stringify({ kind: s.kind, drift: s.drift, ...fall }))
  await w.ctx.close()
  // the Service does not answer: it says so, and offers to ask again
  w = await openWeather('down')
  p = w.page
  s = await wt(p)
  check('with no answer from the Service it says the forecast didn’t arrive, with Try Again, and shows no weather it was not told', /^San Francisco \/ The forecast didn’t arrive\. \/ Try Again$/.test(s.msg ?? '') && s.tiles === '' && s.temp === null, JSON.stringify({ msg: s.msg, tiles: s.tiles, temp: s.temp }))
  await w.ctx.close()
  await skies.close()

  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
