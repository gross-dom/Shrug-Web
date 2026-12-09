// Figma (Dom, 8 Dec: "New app: Figma. Clone Figma presentation mode, with a home button and view that lets the user
// see multiple documents for viewing"; 9 Dec: "Please get Figma app design perfect", with six pictures of Figma's
// desktop app). A window of the desk (src/apps/Figma.tsx), its icon out on the desk after Netflix's: Figma's mark, on
// a white tile, as it is in Dom's Dock. Figma's dark home: the rail, the pills, the prompt, the tabs and filters, and
// the cards (hovered, the blue ring and the star), whose controls that would need a Figma account do nothing; Figma's
// opening (its mark and a thin bar) before a document; its bar, pager and Restart, which fade when the pointer is still. Along its top Figma's tab row, the home button first and a tab for each document
// that is open; its home a grid of the documents, the first slide and the name of each; a document opened is in
// presentation mode, its name in the middle of a dark bar, the slide on black, the pill "‹ 1 / N ›" at the foot and
// Restart with R at the bottom right. The arrows, the keys and a click on the slide's halves step; R restarts; the
// expand icon takes the whole screen; the home button goes back. The documents are Settings': a name and a PDF.
// Here: the icon, the home and what in it does nothing, a card hovered, Figma's opening, the bar fading, stepping every way, Restart, full screen, the tabs and the home button, what a
// visitor has viewed, a document added in Settings and saved, 2002, a phone, and axe.
//   node figma.cjs http://127.0.0.1:4713/
const A = require('./lib.cjs')
const path = require('path')
const AXE = (() => {
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const F = '.wf[data-app="figma"]'
const S = '.wf[data-app="admin"]'
const ITEM = `${S} [data-sets-pane="item"]`
const KEPT = 'shrug:content.v1'
const TEAM = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }

/** A PDF of two landscape pages, made here: a dark ground, a band, and a line of words on each. */
function aDeck(words) {
  const page = (n) => `0.08 0.1 0.2 rg 0 0 960 540 re f 0.95 0.8 0.3 rg 80 220 800 100 re f BT /F1 40 Tf 0 0 0 rg 110 255 Td (${words} ${n}) Tj ET`
  const streams = [page(1), page(2)]
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 960 540] /Contents 5 0 R /Resources << /Font << /F1 7 0 R >> >> >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 960 540] /Contents 6 0 R /Resources << /Font << /F1 7 0 R >> >> >>', ...streams.map((s) => `<< /Length ${s.length} >>\nstream\n${s}\nendstream`), '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  let out = '%PDF-1.4\n'
  const at = []
  objects.forEach((body, i) => {
    at.push(out.length)
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

;(async () => {
  const browser = await A.launch()
  const axe = async (p, root) => {
    await p.addScriptTag({ path: AXE }).catch(() => {})
    // (Figma's controls that do nothing here are inactive, and hidden from a screen reader: WCAG asks no contrast of
    // an inactive control's text, and Figma's own blue and gray are kept)
    return p.evaluate(async (root) => { const r = await window.axe.run({ include: [[root]], exclude: [[`${root} [aria-hidden="true"]`]] }, { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((node) => node.target.join(' ')).join(' ; ')}`) }, root)
  }
  /** What the window shows. */
  const state = (p) =>
    p.evaluate((F) => {
      const w = document.querySelector(F)
      const text = (el) => el?.textContent.replace(/\s+/g, ' ').trim() ?? null
      const slide = w?.querySelector('.fgslide')
      const r = slide?.getBoundingClientRect()
      const room = w?.querySelector('.fgpres__room')?.getBoundingClientRect()
      const img = slide?.querySelector('img')
      return {
        open: !!w?.matches('[data-open]'),
        home: !!w?.querySelector('.fghome:not([hidden])'),
        cards: [...(w?.querySelectorAll('.fgcard') ?? [])].map((c) => ({ id: c.dataset.doc, name: text(c.querySelector('.fgcard__name')), when: text(c.querySelector('.fgcard__when')), drawn: c.querySelector('img')?.naturalWidth ?? 0 })),
        tabs: [...(w?.querySelectorAll('.fgtab') ?? [])].map((t) => `${text(t.querySelector('.fgtab__name'))}${t.hasAttribute('data-on') ? '*' : ''}`),
        homeOn: w?.querySelector('[data-figma-home]')?.getAttribute('aria-current') === 'page',
        bar: text(w?.querySelector('.fgpres__name')),
        at: text(w?.querySelector('[data-figma-at]'))?.replace(/^Slide /, '') ?? null,
        slide: slide ? Number(slide.dataset.slide) : null,
        w: r ? Math.round(r.width) : 0,
        h: r ? Math.round(r.height) : 0,
        fits: !!r && !!room && r.left >= room.left - 1 && r.right <= room.right + 1 && r.top >= room.top - 1 && r.bottom <= room.bottom + 1,
        fills: !!r && !!room && (Math.abs(r.width - (room.width - 48)) < 3 || Math.abs(r.height - (room.height - 70)) < 3),
        pic: img ? img.naturalWidth : slide?.querySelector('canvas[data-drawn]') ? -1 : 0,
        restart: text(w?.querySelector('[data-figma-restart]')),
        full: !!document.querySelector('.fgfull'),
        focus: document.activeElement?.className ?? null,
      }
    }, F)

  // ---- On the desk
  const t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still' })
  const p = t.page
  await p.waitForSelector('[data-desk="figma"]', { timeout: 20000 }).catch(() => {})
  const desk = await p.evaluate(() => {
    const order = [...document.querySelectorAll('[data-desk]')].map((el) => el.dataset.desk)
    const icon = document.querySelector('[data-desk="figma"]')
    return { order, name: icon?.textContent.trim() ?? null, mark: !!icon?.querySelector('svg [data-figma] path[fill="#a259ff"]') && icon.querySelectorAll('svg [data-figma] path').length === 5, tile: icon?.querySelector('svg.app-icon > path')?.getAttribute('fill') ?? null }
  })
  check('Figma is on the desk, after Netflix, under its name, with Figma’s mark (its five shapes) on a white tile, as in Dom’s Dock', desk.order.indexOf('figma') === desk.order.indexOf('netflix') + 1 && /Figma/.test(desk.name ?? '') && desk.mark && desk.tile === '#ffffff', JSON.stringify(desk))
  await p.dblclick('[data-desk="figma"] .desk__icon')
  await p.waitForSelector(`${F}[data-open] .fgcard img`, { timeout: 20000 }).catch(() => {})
  await p.waitForFunction((F) => document.querySelector(`${F} .fgcard img`)?.naturalWidth > 0, F, { timeout: 20000 }).catch(() => {})
  let s = await state(p)
  check('opened, it is on its home: the home button is the tab in front, there are no other tabs, and its documents are cards, each its first slide and its name', s.open && s.home && s.homeOn && s.tabs.length === 0 && s.cards.length === 1 && s.cards[0].name === 'Notable Owners' && s.cards[0].drawn > 0, JSON.stringify(s))
  check('…nothing is said of when a document was viewed until this visitor has viewed it', s.cards[0].when === null, JSON.stringify(s.cards[0]))
  const look = await p.evaluate((F) => {
    const w = document.querySelector(F)
    const text = (sel) => [...w.querySelectorAll(sel)].map((el) => el.textContent.replace(/\s+/g, ' ').trim())
    const bg = (sel) => getComputedStyle(w.querySelector(sel)).backgroundColor
    return {
      rail: text('.fgrail__list .fgrail__item').join(),
      here: w.querySelector('.fgrail__item[aria-current="page"]')?.textContent.trim(),
      team: text('.fgrail__team').join(),
      search: text('.fgrail__search').join(),
      plan: text('.fgrail__plan').join(),
      starred: text('.fgrail__starred, .fgrail > .fgrail__item').join(),
      upgrade: text('.fgrail__upgrade').join(),
      head: text('.fgmain__head').join(),
      pills: text('.fgpills__one').join(),
      idea: text('.fgidea__head').join(),
      tabs: text('.fgfiles__tab').join(),
      on: text('.fgfiles__tab[data-on]').join(),
      picks: text('.fgfiles__pick').join(),
      ground: bg('.fgwin__body'),
      row: bg('.ss-window__bar'),
      homeTab: bg('[data-figma-home]'),
      lights: w.style.getPropertyValue('--lights-y'),
      bar: w.querySelector('.ss-window__bar').offsetHeight,
      railW: w.querySelector('.fgrail').offsetWidth,
      font: getComputedStyle(w.querySelector('.fgcard__name')).fontSize,
    }
  }, F)
  check('the home is Figma’s Recents, in its dark: the rail (Shrug, Free; Search; Recents here, Drafts, Community, All folders, Resources, Trash; the plan; Starred, Team folder; Upgrade)', look.rail === 'Recents,Drafts,Community,All folders,Resources,Trash' && look.here === 'Recents' && look.team === 'SShrugFree' && look.search === 'Search' && look.plan === 'See what’s includedYour plan and usage' && look.starred === 'Starred,Team folder' && look.upgrade === 'Upgrade' && look.railW === 241, JSON.stringify(look))
  check('…the pills Design, FigJam, Slides, Make, Spec, More; the prompt; the tabs Recently viewed (on), Shared files, Shared folders; the filters', look.head === 'Recents' && look.pills === 'Design,FigJam,Slides,Make,Spec,More' && /^Describe your idea and make it come to life AI$/.test(look.idea) && look.tabs === 'Recently viewed,Shared files,Shared folders' && look.on === 'Recently viewed' && look.picks === 'SShrug,All files', JSON.stringify(look))
  check('…in Figma’s colours and measures: #2c2c2c ground, the tab row #383838 with the tab in front #2c2c2c, 38 high, the lights 19 in, the type 11', look.ground === 'rgb(44, 44, 44)' && look.row === 'rgb(56, 56, 56)' && look.homeTab === 'rgb(44, 44, 44)' && look.bar === 38 && look.lights === '19px' && look.font === '11px', JSON.stringify(look))
  // (Messages opens itself on the desk a moment in: it is not counted)
  const shape = (F) => ({ body: document.querySelector(`${F} .fgwin__body`).innerHTML, wins: [...document.querySelectorAll('.wf[data-open]')].map((w) => w.dataset.app).filter((app) => app !== 'messages').join() })
  const before = await p.evaluate(shape, F)
  for (const sel of ['.fgrail__item:not([aria-current])', '.fgrail__search', '.fgpills__one', '.fgidea__go', '.fgfiles__tab:not([data-on])', '.fgfiles__pick', '.fgrail__upgrade', '.fgrail__plan']) await p.click(`${F} ${sel}`)
  const after = await p.evaluate(shape, F)
  check('…what would need a Figma account looks right and does nothing: pressed, nothing changes and nothing opens', after.body === before.body && after.wins === before.wins && after.wins === 'figma', JSON.stringify({ before: before.wins, after: after.wins, same: after.body === before.body }))
  await p.hover(`${F} .fgcard`)
  await p.waitForTimeout(300)
  const hover = await p.evaluate((F) => ({ ring: getComputedStyle(document.querySelector(`${F} .fgcard`), '::after').boxShadow, star: getComputedStyle(document.querySelector(`${F} .fgcard__star`)).opacity, kind: !!document.querySelector(`${F} .fgcard .fgcard__kind`) }), F)
  check('a card hovered has Figma’s blue ring and its star; its foot has the play mark of a prototype', /rgb\(12, 140, 234\).*2px/.test(hover.ring) && hover.star === '1' && hover.kind, JSON.stringify(hover))
  check('the home passes axe', (await axe(p, F)).length === 0, (await axe(p, F)).join(' | '))

  // ---- A document: Figma's opening, then presentation mode
  await p.click(`${F} .fgcard[data-doc="notable-owners"]`)
  const opening = await p.evaluate((F) => { const o = document.querySelector(`${F} .fgopen`); return o ? { mark: !!o.querySelector('.fgopen__mark'), bar: Math.round(o.querySelector('.fgopen__bar').getBoundingClientRect().width), ground: getComputedStyle(o).backgroundColor, slide: !!document.querySelector(`${F} .fgslide`) } : null }, F)
  check('pressed, Figma’s opening first: black, its small mark and a thin bar, no slide yet', !!opening && opening.mark && opening.bar === 180 && opening.ground === 'rgb(0, 0, 0)' && !opening.slide, JSON.stringify(opening))
  await p.waitForFunction((F) => document.querySelector(`${F} .fgslide img`)?.naturalWidth > 0, F, { timeout: 20000 }).catch(() => {})
  s = await state(p)
  check('then it is open in a tab of its own, in front, in presentation mode: its name in the middle of the bar, slide 1 of 70 on black, as large as fits, the pill at the foot, and Restart with R', !s.home && !s.homeOn && s.tabs.join() === 'Notable Owners*' && s.bar === 'Notable Owners' && s.at === '1 / 70' && s.slide === 1 && s.pic > 0 && s.fits && s.fills && s.restart === 'Restart R', JSON.stringify(s))
  const ink = await p.evaluate((F) => {
    const q = (sel) => document.querySelector(`${F} ${sel}`)
    const bar = q('.fgpres__bar')
    const name = q('.fgpres__name').getBoundingClientRect()
    const b = bar.getBoundingClientRect()
    return { stage: getComputedStyle(q('.fgstage')).backgroundColor, bar: getComputedStyle(bar).backgroundColor, high: Math.round(b.height), tabs: getComputedStyle(q('.ss-window__bar')).backgroundColor, tab: getComputedStyle(q('.fgtab[data-on]')).backgroundColor, mark: bar.querySelectorAll('svg path[fill="#a259ff"]').length, share: q('.fgpres__share')?.textContent.trim(), shareBg: getComputedStyle(q('.fgpres__share')).backgroundColor, middle: Math.abs(name.left + name.width / 2 - (b.left + b.width / 2)) < 2, expand: !!q('[data-figma-expand]'), pill: Math.round(q('.fgpill').getBoundingClientRect().height), tabMark: !!q('.fgtab[data-on] .fgtab__mark') }
  }, F)
  check('…the slide on black, under Figma’s bar: its mark, the name in the middle, Share prototype in Figma’s blue, expand; the pager 40 high', ink.stage === 'rgb(0, 0, 0)' && ink.bar === 'rgb(44, 44, 44)' && ink.high === 48 && ink.tabs === 'rgb(56, 56, 56)' && ink.tab === 'rgb(44, 44, 44)' && ink.mark === 1 && ink.share === 'Share prototype' && ink.shareBg === 'rgb(12, 140, 234)' && ink.middle && ink.expand && ink.pill === 40 && ink.tabMark, JSON.stringify(ink))
  check('…and the keyboard is on it', /fgpres/.test(s.focus ?? ''), s.focus)
  const at = async () => (await state(p)).at
  const seen = []
  await p.keyboard.press('ArrowRight'); seen.push(await at())
  await p.keyboard.press(' '); seen.push(await at())
  await p.keyboard.press('ArrowDown'); seen.push(await at())
  await p.keyboard.press('PageDown'); seen.push(await at())
  await p.keyboard.press('Shift+Space'); seen.push(await at())
  await p.keyboard.press('ArrowLeft'); seen.push(await at())
  await p.keyboard.press('ArrowUp'); seen.push(await at())
  await p.keyboard.press('PageUp'); seen.push(await at())
  await p.keyboard.press('ArrowLeft'); seen.push(await at())
  check('the keys step as Figma’s do: → Space ↓ Page Down on, Shift-Space ← ↑ Page Up back, and nothing before the first', seen.join(' | ') === '2 / 70 | 3 / 70 | 4 / 70 | 5 / 70 | 4 / 70 | 3 / 70 | 2 / 70 | 1 / 70 | 1 / 70', seen.join(' | '))
  await p.keyboard.press('End')
  const end = await at()
  await p.keyboard.press('ArrowRight')
  const past = await at()
  const nextOff = await p.locator(`${F} .fgpill button[aria-label="Next"]`).getAttribute('aria-disabled')
  await p.keyboard.press('r')
  const r = await at()
  check('End goes to the last, and nothing is after it (Next is off there); R restarts at the first', end === '70 / 70' && past === '70 / 70' && nextOff === 'true' && r === '1 / 70', JSON.stringify({ end, past, nextOff, r }))
  const pill = []
  await p.click(`${F} .fgpill button[aria-label="Next"]`); pill.push(await at())
  await p.click(`${F} .fgpill button[aria-label="Next"]`); pill.push(await at())
  await p.click(`${F} .fgpill button[aria-label="Previous"]`); pill.push(await at())
  const box = await p.locator(`${F} .fgslide`).boundingBox()
  await p.mouse.click(box.x + box.width * 0.8, box.y + box.height / 2); pill.push(await at())
  await p.mouse.click(box.x + box.width * 0.8, box.y + box.height / 2); pill.push(await at())
  await p.mouse.click(box.x + box.width * 0.2, box.y + box.height / 2); pill.push(await at())
  check('the pill’s arrows step, and so does a click on the slide: its right half on, its left half back', pill.join(' | ') === '2 / 70 | 3 / 70 | 2 / 70 | 3 / 70 | 4 / 70 | 3 / 70', pill.join(' | '))
  await p.click(`${F} [data-figma-restart]`)
  check('Restart goes back to the first slide', (await at()) === '1 / 70', await at())
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight')
  // ---- The bar, the pager and Restart fade when the pointer is still, and come back when it moves
  // (the pointer left on the slide: over the bar, the pager or Restart they stay)
  await p.mouse.move(box.x + 8, box.y + 8)
  await p.waitForTimeout(3300)
  const quiet = await p.evaluate((F) => ({ chrome: document.querySelector(`${F} .fgpres`)?.dataset.chrome, bar: getComputedStyle(document.querySelector(`${F} .fgpres__bar`)).opacity, pill: getComputedStyle(document.querySelector(`${F} .fgpill`)).opacity, restart: getComputedStyle(document.querySelector(`${F} .fgrestart`)).opacity, slide: !!document.querySelector(`${F} .fgslide`) }), F)
  const still = await at()
  await p.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2 + 10)
  await p.mouse.move(box.x + box.width / 2 + 30, box.y + box.height / 2 + 20)
  await p.waitForTimeout(450)
  const back = await p.evaluate((F) => ({ chrome: document.querySelector(`${F} .fgpres`)?.dataset.chrome, bar: getComputedStyle(document.querySelector(`${F} .fgpres__bar`)).opacity, pill: getComputedStyle(document.querySelector(`${F} .fgpill`)).opacity }), F)
  check('left still a moment, the bar, the pager and Restart fade, leaving the slide on black (the keys still step); a move of the pointer brings them back', quiet.chrome === 'hidden' && quiet.bar === '0' && quiet.pill === '0' && quiet.restart === '0' && quiet.slide && still === '3 / 70' && back.chrome === 'shown' && back.bar === '1' && back.pill === '1', JSON.stringify({ quiet, still, back }))
  check('presentation mode passes axe', (await axe(p, F)).length === 0, (await axe(p, F)).join(' | '))

  // ---- Full screen
  const small = await state(p)
  await p.click(`${F} [data-figma-expand]`)
  await p.waitForTimeout(900)
  const full = await p.evaluate(() => { const el = document.querySelector('.fgfull'); const slide = el?.querySelector('.fgslide'); const r = slide?.getBoundingClientRect(); return el ? { w: Math.round(r?.width ?? 0), cover: el.getBoundingClientRect().width === innerWidth && el.getBoundingClientRect().height === innerHeight, at: el.querySelector('[data-figma-at]')?.textContent.replace(/^Slide /, '').trim(), slide: Number(slide?.dataset.slide) } : null })
  await p.keyboard.press('ArrowRight')
  const fullNext = await p.evaluate(() => document.querySelector('.fgfull [data-figma-at]')?.textContent.replace(/^Slide /, '').trim() ?? null)
  check('the expand icon has the slide take the whole screen, larger, at the slide it was on, and the keys still step', !!full && full.cover && full.w > small.w && full.at === '3 / 70' && full.slide === 3 && fullNext === '4 / 70', JSON.stringify({ full, fullNext, was: small.w }))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(600)
  s = await state(p)
  check('…Escape comes back to the window, at the same slide', !s.full && s.at === '4 / 70' && s.bar === 'Notable Owners', JSON.stringify(s))
  await p.click(`${F} [data-figma-expand]`); await p.waitForTimeout(700)
  await p.click('.fgfull .fgstage__leave'); await p.waitForTimeout(600)
  check('…and so does its own icon, at the top right', !(await state(p)).full)

  // ---- Home, and the tab
  await p.click(`${F} [data-figma-home]`)
  await p.waitForTimeout(400)
  s = await state(p)
  check('the home button goes back to the home; the document stays open in its tab, and its card says it was viewed just now', s.home && s.homeOn && s.tabs.join() === 'Notable Owners' && s.cards[0].when === 'Viewed just now', JSON.stringify(s))
  await p.click(`${F} .fgtab__name`)
  const again = await p.evaluate((F) => !!document.querySelector(`${F} .fgopen`), F)
  await p.waitForTimeout(500)
  check('…its tab goes back to it, straight (no opening this time), at the slide it was left on', !again && (await at()) === '4 / 70', JSON.stringify({ again, at: await at() }))
  await p.click(`${F} .fgtab__shut`)
  await p.waitForTimeout(400)
  s = await state(p)
  check('its cross shuts it: back on the home, with no tab', s.home && s.tabs.length === 0, JSON.stringify(s))
  check('no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ---- A document added in Settings: a name and a PDF
  const team = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  const q = team.page
  await q.locator('.menubar__login').click()
  await q.locator('.account input[type=email]').fill(TEAM.email)
  await q.keyboard.press('Enter'); await q.waitForTimeout(900)
  await q.keyboard.type('246810'); await q.waitForTimeout(1500)
  await q.keyboard.type(TEAM.phone); await q.keyboard.press('Enter'); await q.waitForTimeout(900)
  await q.keyboard.type('246810'); await q.waitForTimeout(1500)
  await q.keyboard.type(TEAM.name)
  await q.locator('.account__go').click(); await q.waitForTimeout(1300)
  await q.locator('.menubar__login').click(); await q.waitForTimeout(350)
  await q.locator('.account__row', { hasText: 'Open Settings' }).click()
  await q.waitForSelector(`${S}[data-open] [data-sets-pane="apps"]`, { timeout: 15000 })
  await q.waitForTimeout(600)
  const listed = await q.evaluate((S) => ({ apps: !!document.querySelector(`${S} [data-sets-pane="apps"] [data-sets-app="figma"], ${S} [data-sets-pane="apps"] [data-sets-go="figma"]`) || [...document.querySelectorAll(`${S} [data-sets-pane="apps"] *`)].some((el) => el.children.length === 0 && el.textContent.trim() === 'Figma'), side: !!document.querySelector(`${S} [data-sets-go="figma"]`) }), S)
  check('Figma is one of the apps in Settings, in the list down the left and in Apps', listed.apps && listed.side, JSON.stringify(listed))
  await q.locator(`${S} [data-sets-go="figma"]`).click(); await q.waitForTimeout(500)
  const LIST = `${S} [data-sets-list="figma.documents"]`
  const rows = await q.evaluate((LIST) => [...document.querySelectorAll(`${LIST} [data-sets-item]`)].map((row) => row.querySelector('.sets-item__title').textContent.trim()), LIST)
  check('its pane has its documents, Notable Owners in it as built', rows.join() === 'Notable Owners', JSON.stringify(rows))
  await q.locator(`${LIST} [data-sets-add]`).click(); await q.waitForSelector(ITEM, { timeout: 5000 }); await q.waitForTimeout(300)
  await q.locator(`${ITEM} [data-sets-field="name"]`).fill('Field Deck'); await q.waitForTimeout(200)
  check('…a new document has a PDF field, with Choose PDF…', (await q.locator(`${ITEM} [data-sets-file="pdf"]`).getAttribute('accept')) === 'application/pdf,.pdf' && /Choose PDF/.test((await q.locator(`${ITEM} [data-sets-choose]`).first().textContent()) ?? ''))
  await q.locator(`${ITEM} [data-sets-file="pdf"]`).setInputFiles({ name: 'Field Deck.pdf', mimeType: 'application/pdf', buffer: aDeck('Field Deck') })
  await q.waitForFunction((ITEM) => /is uploaded/.test(document.querySelector(`${ITEM} [data-sets-upload-said]`)?.textContent ?? ''), ITEM, { timeout: 15000 }).catch(() => {})
  await q.locator(`${ITEM} .sets-back`).click(); await q.waitForTimeout(400)
  await q.locator(`${S} [data-sets-unsaved] button`, { hasText: 'Save' }).click(); await q.waitForTimeout(1200)
  const stored = await q.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEPT)
  const saved = stored?.saved?.['figma.documents'] ?? []
  check('Save keeps the list, the PDF in this browser', saved.length === 2 && saved[1].name === 'Field Deck' && /^data:application\/pdf;base64,/.test(saved[1].pdf ?? ''), JSON.stringify(saved.map((one) => ({ ...one, pdf: String(one.pdf).slice(0, 30) }))))
  check('the team: no errors on the console', A.wrong(team).length === 0, A.wrong(team).slice(0, 4).join(' | '))
  await team.ctx.close()

  const v = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  await v.ctx.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value) }, [KEPT, JSON.stringify(stored)])
  const u = v.page
  await u.goto(`${BASE}?still&empty&open=figma`, { waitUntil: 'load', timeout: 90000 })
  await u.waitForFunction((F) => [...document.querySelectorAll(`${F} .fgcard`)].some((c) => c.dataset.doc && c.querySelector('img[data-cover]')?.naturalWidth > 0), F, { timeout: 30000 }).catch(() => {})
  s = await state(u)
  const added = s.cards.find((c) => c.name === 'Field Deck')
  check('a visitor’s Figma has the document added, after Notable Owners, its card its PDF’s first page', s.cards.map((c) => c.name).join() === 'Notable Owners,Field Deck' && !!added && added.drawn > 0, JSON.stringify(s.cards))
  await u.click(`${F} .fgcard[data-doc="${added?.id}"]`)
  await u.waitForSelector(`${F} .fgslide canvas[data-drawn]`, { timeout: 30000 }).catch(() => {})
  s = await state(u)
  check('…opened, its pages are its slides: slide 1 of 2, drawn, as large as fits', s.at === '1 / 2' && s.bar === 'Field Deck' && s.pic === -1 && s.fits && s.fills && s.tabs.join() === 'Field Deck*', JSON.stringify(s))
  await u.keyboard.press('ArrowRight'); await u.waitForTimeout(300)
  check('…and it steps', (await state(u)).at === '2 / 2')
  check('a visitor: no errors on the console', A.wrong(v).length === 0, A.wrong(v).slice(0, 4).join(' | '))
  await v.ctx.close()

  // ---- 2002, and a phone
  const then = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&era=2002&open=figma' })
  await then.page.waitForTimeout(1500)
  const old = await then.page.evaluate((F) => ({ icon: !!document.querySelector('[data-desk="figma"]'), says: document.querySelector(`${F} .notyet__what`)?.textContent ?? null }), F)
  check('2002 has no Figma on its desk, and asked for by an address it says it is not there yet', !old.icon && (old.says === null || old.says === 'Figma is not available in 2002.'), JSON.stringify(old))
  await then.ctx.close()
  const ph = await A.open(browser, { device: 'iphone', base: BASE, query: 'still&open=figma' })
  await ph.page.waitForTimeout(1500)
  const phone = await ph.page.evaluate(() => ({ layout: document.querySelector('.ph') ? 'phone' : 'desk', figma: !!document.querySelector('.fgwin, [data-app="figma"]') }))
  check('a phone has no Figma: it is the desktop’s alone', phone.layout === 'phone' && !phone.figma, JSON.stringify(phone))
  await ph.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})()
