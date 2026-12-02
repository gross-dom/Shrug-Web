// Workspace: the studio (design/v1-workspace, the 25 Nov redraw of its colors, and Dom's notes after testing).
// It opens on the color selector: a slab for each of the eight colors, and one for the sixteen more, which
// are a grid of four by four. A color picked floods the window and is the studio's; the chair turns, and a
// photograph of it fills the window; who owns one is under the colors; BTS is a wall of how it is made, with a
// viewer over the whole window; the studio's button, "Learn More", opens the chair's own page, the store's
// page for it, dark as Own's is, where it is bought, through to the receipt, which says what was earned. A
// chair has two prices (Dom, 1 Dec): what it costs someone who is not logged in, its MSRP, which a visitor is
// shown and can buy it at, and a member's, the VIP price, which a member is shown under the MSRP struck
// through. The Dock's icon takes the color and keeps it.
// (The 3D is drawn where the browser can; the demo shows templated owners and film tiles.)
// (Notable Owners is a document, which the bar's pill and the line under a color's dots open in Preview, in front,
// with WS left as it was behind: Dom, 1 Dec. It was a page of six cards in this window. preview.cjs holds the document.)
//   node workspace.cjs http://127.0.0.1:4273/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  const W = '.wf[data-app="workspace"]'
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1600)
  const studio = () =>
    p.evaluate((W) => {
      const w = document.querySelector(W)
      const win = w.querySelector('.ss-window')
      const inside = (el) => el.getBoundingClientRect().left >= win.getBoundingClientRect().left && el.getBoundingClientRect().right <= win.getBoundingClientRect().right
      return {
        view: w.querySelector('.wx-buy:not([hidden])') ? 'buy' : w.querySelector('.fl.st') ? 'studio' : w.querySelector('.wx-first') ? 'first' : w.querySelector('.ow') ? 'owners' : w.querySelector('.bts') ? 'bts' : '?',
        ground: getComputedStyle(win).backgroundColor,
        image: getComputedStyle(win).backgroundImage.slice(0, 15),
        ink: getComputedStyle(win).color,
        word: w.querySelector('.fl-word')?.innerText.replace(/\s+/g, ' ') ?? null,
        name: w.querySelector('.fl-info h2')?.textContent ?? null,
        tags: [...w.querySelectorAll('.st-tag')].map((x) => x.textContent).join(' | '),
        buy: w.querySelector('.fl-buy')?.innerText.replace(/\s*\n\s*/g, ' / ').trim() ?? null,
        on: w.querySelector('.fl-dot.on')?.getAttribute('aria-label') ?? null,
        dots: w.querySelectorAll('.fl-dot').length,
        still: /\/workspace\/chairs\/[a-z-]+\.webp$/.test(w.querySelector('img.st-still')?.getAttribute('src') ?? ''),
        drawn: !!w.querySelector('.st-table[data-3d]'),
        turn: w.querySelector('.st-turn')?.textContent ?? null,
        wordSize: parseFloat(getComputedStyle(w.querySelector('.fl-word') ?? w).fontSize),
        wordFits: [...w.querySelectorAll('.fl-word > span')].every(inside),
        // (the bar's way back, as it is read out: "Back to Scuderia Red". It is the one every store's bar has,
        // storefront.tsx's StoreBack, and what is seen of it is a chevron and where it leads)
        back: w.querySelector('.wxbar .storeback')?.textContent.trim() ?? null,
        backFirst: w.querySelector('.wxbar .storeback') ? w.querySelector('.wxbar .storeback') === w.querySelector('.wxbar').firstElementChild : null,
        home: w.querySelector('.wxbar__home')?.getAttribute('aria-label') ?? null,
        pills: [...w.querySelectorAll('.wxbar .pill')].map((x) => `${x.textContent.trim()}${x.getAttribute('aria-pressed') === 'true' ? '*' : ''}`).join(' | '),
        wallet: w.querySelector('.wxbar__wallet')?.textContent.trim() ?? null,
      }
    }, W)
  const inFrame = () =>
    p.evaluate((W) => {
      const f = document.querySelector(`${W} .wx-buy iframe`)
      const s = f.contentDocument.scrollingElement
      return { path: f.contentWindow.location.pathname, search: f.contentWindow.location.search, over: s.scrollHeight - f.contentWindow.innerHeight, wide: s.scrollWidth - f.contentWindow.innerWidth }
    }, W)
  const f = p.frameLocator(`${W} .wx-buy iframe`)
  /** The store's page in the window: its ground, what its column says, and the name at its head. */
  const page = () => p.evaluate((W) => { const fr = document.querySelector(`${W} .wx-buy iframe`); const d = fr.contentDocument; const avg = (c) => { const m = /rgba?\((\d+), (\d+), (\d+)/.exec(c); return m ? `${m[1]},${m[2]},${m[3]}` : c }; return { tint: d.documentElement.dataset.tint ?? null, ground: avg(getComputedStyle(d.body).backgroundColor), col: (() => { const col = d.querySelector('.ui-col'); let said = col.innerText; for (const list of col.querySelectorAll('select')) said = said.replace(list.innerText, list.selectedOptions[0]?.textContent ?? ''); return said.replace(/\s*\n\s*/g, ' | ') })(), title: d.querySelector('.ui-col h1, .ui-col .t-title')?.textContent.trim() } }, W)
  /** How level the studio's button is with what is at the other side of the foot: the middle of the block that
   * is the color's name, any line under it and its tags, and the middle of the button, in px. */
  const level = () => p.evaluate((W) => { const w = document.querySelector(W); const parts = [...w.querySelector('.fl-info').children].map((el) => el.getBoundingClientRect()); const top = Math.min(...parts.map((r) => r.top)); const foot = Math.max(...parts.map((r) => r.bottom)); const b = w.querySelector('.fl-btn').getBoundingClientRect(); const info = w.querySelector('.fl-info').getBoundingClientRect(); return { name: w.querySelector('.fl-info h2').textContent, block: +((top + foot) / 2).toFixed(1), button: +((b.top + b.bottom) / 2).toFixed(1), off: +Math.abs((top + foot) / 2 - (b.top + b.bottom) / 2).toFixed(1), tall: Math.round(foot - top), sides: info.right < b.left } }, W)
  /** The row at the foot of a chair's page: what it comes to and how it stands at its left, and its button at its right. */
  const ownRow = (frame = f) => frame.locator('.ui-own').evaluate((row) => { const b = row.querySelector('.ui-btn'); const says = row.querySelector('.ui-own__says'); const r = row.getBoundingClientRect(); const br = b.getBoundingClientRect(); const sr = says.getBoundingClientRect(); const word = document.createRange(); word.selectNodeContents(b); return { says: says.innerText.replace(/\s+/g, ' ').trim(), button: b.textContent.trim(), word: word.getBoundingClientRect().width, pad: [getComputedStyle(b).paddingLeft, getComputedStyle(b).paddingRight].join(' '), tall: Math.round(br.height), wide: Math.round(br.width), type: getComputedStyle(b).fontSize, atRight: Math.abs(r.right - br.right) <= 1, atLeft: Math.abs(sr.left - r.left) <= 1, beside: sr.right <= br.left && Math.abs((sr.top + sr.bottom) / 2 - (br.top + br.bottom) / 2) <= 2, room: Math.round(r.width) } })
  /** A small button, as Own’s “Own” is: at the measures of Apple’s Buy button (36 tall, 16 of room at each side of its
   * word, no wider: Dom, 2 Dec, lib.cjs `applesBuy`), in 14px type, and no wider than a part of its row. */
  const small = (row) => A.applesBuy(row) && row.wide < row.room / 2 && row.atRight && row.atLeft && row.beside
  /** Checkout, as it stands in the frame: its parts from its head down, its one sum and what that is made of, the points (of which there are none now), the field for a code, the buttons that pay and whether each is in sight, the address on file or the fields for one, and where the keyboard is (lib.cjs, `checkout`). */
  const checkoutOf = (frame = f) => frame.locator('.ui-col.co').evaluate(A.checkout)
  /** What a visitor is asked at checkout's head, their name and their email: whether each is whole in sight under the heading that stays at the column's head, whether they are side by side, and which of them the keyboard is in. */
  const askedFirst = (frame = f) => frame.locator('.ui-col.co').evaluate((col) => { const head = col.querySelector('.co-head').getBoundingClientRect(); const c = col.getBoundingClientRect(); const seen = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return r.top >= head.bottom - 1 && r.bottom <= c.bottom + 1 }; const name = col.querySelector('.ui-pair input:not([type=email])'); const email = col.querySelector('.ui-pair input[type=email]'); const [n, e] = [name, email].map((el) => el?.getBoundingClientRect()); const on = document.activeElement; return { name: seen(name), email: seen(email), beside: n && e ? Math.round(n.top) === Math.round(e.top) && n.right <= e.left : null, keyboard: on === name ? 'name' : on === email ? 'email' : null } })
  const logIn = async (email, phone, name) => {
    await p.locator('.account input[type=email]').fill(email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    // (every address is proved by its inbox's six digits before a number is asked: Dom, 1 Dec. account.cjs holds the steps)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(name); await p.locator('.account__go').click(); await p.waitForTimeout(1900)
  }

  // ---- in the Dock between Mail and the stores; opened, a slab for each color
  const dock = await p.evaluate(() => [...document.querySelectorAll('.dock [data-dock-item]')].map((b) => b.dataset.dockApp).join(' '))
  check('WS (Workspace, until 1 Dec) is in the Dock between Mail and Own', /mail workspace store books myvip$/.test(dock), dock)
  // (its mark, W/S, is drawn and not set as type: an icon is a picture all through. It is Workspace's own outline, data/ws-mark.ts)
  const iconBefore = await p.evaluate(() => { const svg = document.querySelector('.dock [data-dock-app="workspace"] svg'); return !!svg.querySelector('path[data-mark]') && !svg.querySelector('text') })
  await p.click('.dock [data-dock-app="workspace"]')
  await p.waitForSelector(`${W}[data-open] .fl-slab`, { timeout: 15000 })
  await p.waitForTimeout(600)
  const first = await p.evaluate((W) => { const w = document.querySelector(W); const r = w.getBoundingClientRect(); return { size: `${Math.round(r.width)}x${Math.round(r.height)}`, head: w.querySelector('.fl-head h1').innerText.replace(/\s*\n\s*/g, ' / '), lines: Math.round(w.querySelector('.fl-head h1').getBoundingClientRect().height / parseFloat(getComputedStyle(w.querySelector('.fl-head h1')).lineHeight)), sub: !!w.querySelector('.fl-head p'), slabs: [...w.querySelectorAll('.fl-slab')].map((s) => `${s.querySelector('b').textContent}: ${s.querySelector('small').textContent}`), mark: !!w.querySelector('.wxbar svg.mk path') && w.querySelector('.wxbar__home').innerText.trim(), says: w.querySelector('.wxbar__home').getAttribute('aria-label'), money: /\$\d/.test(w.innerText), own: /your own/i.test(w.innerText) } }, W)
  check('it opens 1100 by 720, its mark drawn in its bar and on its icon, and no name written beside the mark, which is its name (the app is called WS, and says so to assistive tech: Dom, 1 Dec), on the color selector, under "Your new daily driver" on two lines with nothing under it: a slab for each of the eight colors, each available now, and one for the sixteen more ("Custom Coloring", made to order); there is no "Your own"', first.size === '1100x720' && first.head === 'Your new daily driver' && first.lines === 2 && !first.sub && first.mark === '' && first.says === 'WS: all the colors' && iconBefore && first.slabs.join(' | ') === 'Matte Leather: Available now | Scuderia Red: Available now | Solar Orange: Available now | Alexandrite: Available now | Illusion Blue: Available now | Supersonic: Available now | Pearl Lavender: Available now | Mantis Green: Available now | Custom Coloring: Made to Order' && !first.own, JSON.stringify(first))
  check('no price is on the slabs for a visitor', !first.money, '')
  // The mark is Workspace's own outline, the one at the head of workspace.vip, in place of the W/S the site had
  // set in its own Inter (Dom, 1 Dec: "use the attached icon for the WS app… Keep it to the same size as the
  // existing WS name"). It is as tall as that lettering's capitals were, which in the bar is 12.5, and 27 wide;
  // the Dock's icon carries the same outline
  const mark = await p.evaluate((W) => { const mk = document.querySelector(`${W} .wxbar svg.mk`); const r = mk.getBoundingClientRect(); const path = mk.querySelector('path'); const [, , wide, tall] = mk.getAttribute('viewBox').split(' ').map(Number); const icon = document.querySelector('.dock [data-dock-app="workspace"] svg'); const on = icon.querySelector('path[data-mark]'); const o = on.getBoundingClientRect(); const i = icon.getBoundingClientRect(); return { wide: r.width, tall: r.height, shape: +(wide / tall).toFixed(2), drawn: +(path.getBoundingClientRect().width / path.getBoundingClientRect().height).toFixed(1), outline: path.getAttribute('d').length > 200 && !mk.querySelector('text'), hidden: mk.getAttribute('aria-hidden') === 'true', icon: { same: on.getAttribute('d') === path.getAttribute('d'), shape: +(o.width / o.height).toFixed(1), inside: o.left >= i.left && o.right <= i.right && o.top >= i.top && o.bottom <= i.bottom, middle: Math.abs((o.left + o.right) / 2 - (i.left + i.right) / 2) <= 1, wide: +(o.width / i.width).toFixed(2) } } }, W)
  check('the mark in the bar, W/S, is Workspace’s own outline: 27 by 12.5, an outline 2.15 times as wide as it is tall and not letters set in type, and said to nobody (the button it is on says WS)', mark.wide === 27 && mark.tall === 12.5 && mark.shape === 2.15 && mark.drawn === 2.2 && mark.outline && mark.hidden, JSON.stringify(mark))
  check('the Dock’s icon carries the same outline, in the middle of the icon and a little over half its width', mark.icon.same && mark.icon.shape === 2.2 && mark.icon.inside && mark.icon.middle && mark.icon.wide > 0.5 && mark.icon.wide < 0.62, JSON.stringify(mark.icon))
  // (each slab holds its chair before it is pointed at, so that nothing is fetched, and nothing waited for, when it is)
  await p.waitForFunction((W) => [...document.querySelectorAll(`${W} .fl-slab img.ch`)].every((img) => img.complete), W, { timeout: 8000 }).catch(() => {})
  const held = await p.evaluate((W) => [...document.querySelectorAll(`${W} .fl-slab:not(.more)`)].map((s) => { const img = s.querySelector('img.ch'); return !!img && img.complete && img.naturalWidth > 0 && getComputedStyle(img).opacity === '0' }), W)
  check('each of the eight slabs holds its chair, loaded and unseen, before it is pointed at', held.length === 8 && held.every(Boolean), JSON.stringify(held))
  const asked = []
  const chairAsked = (r) => /\/workspace\/chairs\//.test(r.url()) && asked.push(r.url())
  p.on('request', chairAsked)
  await p.locator(`${W} .fl-slab`).nth(2).hover()
  const atOnce = await p.evaluate((W) => { const img = document.querySelector(`${W} .fl-slab.big img.ch`); return { there: !!img, seen: !!img && getComputedStyle(img).opacity, moving: !!img && img.getAnimations().length } }, W)
  check('pointed at, the chair is there at once: whole, with nothing fading it in and nothing fetched', atOnce.there && atOnce.seen === '1' && atOnce.moving === 0 && !asked.length, JSON.stringify({ atOnce, asked }))
  p.off('request', chairAsked)
  await p.waitForTimeout(600)
  const hover = await p.evaluate((W) => { const slabs = [...document.querySelectorAll(`${W} .fl-slab`)].map((s) => s.getBoundingClientRect().width); return { wider: slabs[2] > slabs[0] * 1.8, chair: (() => { const img = document.querySelector(`${W} .fl-slab.big img.ch`); return !!img && img.complete && img.naturalWidth > 0 && /\/workspace\/chairs\/solar-orange\.webp$/.test(img.currentSrc) })(), others: [...document.querySelectorAll(`${W} .fl-slab:not(.big) img.ch`)].every((img) => getComputedStyle(img).opacity === '0') } }, W)
  check('pointed at, a slab widens and shows the chair in its color, and no other slab shows one', hover.wider && hover.chair && hover.others, JSON.stringify(hover))

  // ---- a color picked: the studio
  await p.locator(`${W} .fl-slab`).nth(1).click()
  await p.waitForSelector(`${W} .fl.st`, { timeout: 8000 })
  await p.waitForTimeout(2600)
  let s = await studio()
  check('a color picked floods the window: the studio is that color, its name huge behind the chair, words that read on it', s.view === 'studio' && s.ground === 'rgb(255, 48, 44)' && s.ink === 'rgb(20, 20, 20)' && (s.word ?? '').toLowerCase() === 'scuderia red' && s.name === 'Scuderia Red' && s.dots === 9 && s.on === 'Scuderia Red', JSON.stringify(s))
  check('the name is set at 176, whole, inside the window', s.wordSize === 176 && s.wordFits, JSON.stringify({ size: s.wordSize, fits: s.wordFits }))
  const words = await p.evaluate((W) => document.querySelector(`${W} .fl.st`).innerText.replace(/\s*\n\s*/g, ' | '), W)
  // (Dom, 1 Dec: "Change 'buy' to 'Learn More'". It says so to everyone: a visitor was asked to "Log in to
  // enquire" until a chair had a price for them too)
  check('the studio’s button says "Learn More" to a visitor, with nothing written under it and no price beside the chair; its finish and how it is had are said in two tags', s.tags === 'High gloss | Available now' && s.buy === 'Learn More' && !/\$\d/.test(words) && !/enquire/i.test(words), JSON.stringify({ tags: s.tags, buy: s.buy }))
  // (Dom, 1 Dec: "centre align the 'buy' button with the titles on the left")
  const levels = { plain: await level() }
  check('the button is level with the name and its tags at the other side of the foot: the middle of the one is within 1px of the middle of the other', levels.plain.name === 'Scuderia Red' && levels.plain.sides && levels.plain.off <= 1, JSON.stringify(levels.plain))
  check('nothing in the studio says the chair is a drawing, or that points bring a price down', !/drawn model|drawing, not a photograph|points bring it down|Points can take/i.test(words), words)
  check('the chair is there: a still of it at once (the 3D chair’s own picture, in this color), and the 3D chair over it where the browser can draw one', s.still && (s.drawn ? s.turn === 'Drag to turn · 0°' : true), JSON.stringify({ still: s.still, drawn: s.drawn, turn: s.turn }))
  if (s.drawn) {
    const table = await p.evaluate((W) => { const r = document.querySelector(`${W} .st-table`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }, W)
    await p.mouse.move(table.x, table.y)
    await p.mouse.down()
    await p.mouse.move(table.x + 90, table.y, { steps: 6 })
    await p.mouse.up()
    await p.waitForTimeout(500)
    const turned = (await studio()).turn
    check('a drag turns it, and the studio says how far', /^Drag to turn · (?!0°)\d+°$/.test(turned ?? ''), String(turned))
  }
  const icon = await p.evaluate(() => document.querySelector('.dock [data-dock-app="workspace"] svg stop:last-child')?.getAttribute('stop-color'))
  check('the Dock’s icon takes the color picked', icon === '#ff302c', String(icon))
  const tray = await p.evaluate((W) => { const d = document.querySelector(`${W} .fl-dock`).getBoundingClientRect(); const b = document.querySelector(`${W} .fl-btn`); return { tall: Math.round(d.height), dots: [...document.querySelectorAll(`${W} .fl-dot`)].map((x) => x.getAttribute('aria-label')).join(' | '), hand: getComputedStyle(b).cursor } }, W)
  check('the tray of colors is 70 tall: the eight, and the way to the sixteen more', tray.tall === 70 && tray.dots === 'Matte Leather | Scuderia Red | Solar Orange | Alexandrite | Illusion Blue | Supersonic | Pearl Lavender | Mantis Green | More colors', JSON.stringify(tray))
  check('the button shows the pointing hand', tray.hand === 'pointer', tray.hand)

  // ---- its gallery: Shrug's photographs of the chair in this color, a slide each beside the 3D chair. A slide
  // is a landscape photograph (it fills the window), two upright ones side by side (they fill it between
  // them) or one upright one (whole, inside it). Every color with one opens on its landscape render on a
  // backdrop of its color (Dom, 27 Nov: the upright render is not in the gallery); Scuderia Red's three
  // landscape photographs come after it
  const shots = await p.evaluate((W) => [...document.querySelectorAll(`${W} .st-shots .st-shot`)].map((b) => `${b.getAttribute('aria-label')}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`).join(' | '), W)
  check('beside the chair are its pictures: the 3D chair, which is on show, and the slides of its gallery in this color', shots === 'The chair in 3D* | Photograph 1 of 4 | Photograph 2 of 4 | Photograph 3 of 4 | Photograph 4 of 4', shots)
  /** The photograph on show: how it is laid out, and each picture in it, measured against the window. */
  const photoAt = () => p.evaluate((W) => { const ph = document.querySelector(`${W} .st-photo`); const win = document.querySelector(`${W} .ss-window`).getBoundingClientRect(); const r = ph?.getBoundingClientRect(); const pics = [...(ph?.querySelectorAll('.st-photo__pic') ?? [])]; const back = ph?.querySelector('.st-photo__back'); const shade = ph?.querySelector('.st-photo__shade')?.getBoundingClientRect(); const foot = document.querySelector(`${W} .st-foot`)?.getBoundingClientRect(); return { fit: ph?.dataset.fit, fills: !!r && Math.abs(r.left - win.left) <= 1 && Math.abs(r.right - win.right) <= 1 && Math.abs(r.top - win.top) <= 1 && Math.abs(r.bottom - win.bottom) <= 1, pics: pics.map((x) => { const b = x.getBoundingClientRect(); return { left: Math.round(b.left - win.left), right: Math.round(win.right - b.right), top: Math.round(b.top - win.top), tall: Math.round(b.height), fit: getComputedStyle(x).objectFit, file: x.currentSrc.split('/').slice(-2).join('/') } }), winTall: Math.round(win.height), gap: pics.length === 2 ? Math.round(pics[1].getBoundingClientRect().left - pics[0].getBoundingClientRect().right) : null, behind: !!back && getComputedStyle(back).display !== 'none', loaded: pics.length > 0 && pics.every((x) => x.complete && x.naturalWidth > 0), alt: pics.map((x) => x.alt).join(' | '), shade: !!shade && shade.bottom >= win.bottom - 1 && shade.height > 60, on: document.querySelector(`${W} .st-shot[aria-pressed="true"]`)?.getAttribute('aria-label'), ink: getComputedStyle(document.querySelector(`${W} .ss-window`)).color } }, W)
  await p.locator(`${W} .st-shot[aria-label="Photograph 3 of 4"]`).click()
  // (it pushes in over the chair, and the words turn white once it has covered the window)
  await p.waitForTimeout(1500)
  let photo = await photoAt()
  check('a landscape photograph fills the window, edge to edge, with nothing dim round it and a shade at the foot for the words, which are white on it; it is Shrug’s own file, and says what it shows', photo.fills && photo.fit === 'fill' && photo.pics.length === 1 && photo.pics[0].left === 0 && photo.pics[0].right === 0 && photo.pics[0].tall === photo.winTall && photo.pics[0].fit === 'cover' && !photo.behind && photo.loaded && /^gallery\/02__5F4A0487-copy(-[sm]\.webp|\.jpg)$/.test(photo.pics[0].file) && photo.alt === 'Scuderia Red Workspace chair, base being spray-painted' && photo.shade && photo.on === 'Photograph 3 of 4' && photo.ink === 'rgb(255, 255, 255)', JSON.stringify(photo))
  await p.locator(`${W} .st-shot[aria-label="Photograph 1 of 4"]`).click()
  await p.waitForTimeout(1500)
  photo = await photoAt()
  check('the first is the render of the chair on a backdrop of its color: a landscape that fills the window, edge to edge, and says what it shows', photo.fills && photo.fit === 'fill' && photo.pics.length === 1 && photo.pics[0].left === 0 && photo.pics[0].right === 0 && photo.pics[0].fit === 'cover' && !photo.behind && photo.loaded && /^lead\/landscape(-[sm]\.webp|\.jpg)$/.test(photo.pics[0].file) && photo.alt === 'Scuderia Red Workspace chair, three-quarter view from behind, on a matching backdrop' && photo.on === 'Photograph 1 of 4', JSON.stringify(photo))
  await p.locator(`${W} .st-shot[aria-label="The chair in 3D"]`).click()
  await p.waitForTimeout(1200)
  check('and the 3D chair comes back when it is picked', (await p.locator(`${W} .st-photo`).count()) === 0 && (await studio()).still)
  await p.locator(`${W} .fl-dot[aria-label="Solar Orange"]`).click()
  await p.waitForTimeout(700)
  check('every color has a gallery of its own: Solar Orange’s landscape render and three photographs are beside its chair, and no upright render', (await p.locator(`${W} .st-shots .st-shot`).count()) === 5 && (await studio()).name === 'Solar Orange', '')
  await p.locator(`${W} .fl-dot[aria-label="Scuderia Red"]`).click()
  await p.waitForTimeout(700)

  // ---- who owns one, under the colors
  const owned = await p.evaluate((W) => { const o = document.querySelector(`${W} .fl-owners`); if (!o) return null; const d = document.querySelector(`${W} .fl-dock`).getBoundingClientRect(); return { says: o.innerText.replace(/\s+/g, ' ').trim(), faces: o.querySelectorAll('i, img, .face, span[aria-hidden]').length, under: o.getBoundingClientRect().top >= d.bottom - 2 } }, W)
  check('under the colors is who owns one, on the way to buying it: in words alone, with no dots of color before them', !!owned && /^Notable Owners: .+ and \d+ more$/.test(owned.says) && owned.under && owned.faces === 0, JSON.stringify(owned))
  // (Notable Owners is a document, and opens in Preview: Dom, 1 Dec, "Notable owners button in WS opens the Notable
  // owners PDF in a preview style app, rather than the current web-page that shows up". The page of six cards that
  // was in this window is gone. What the document is, page by page, is held in preview.cjs)
  const DECK = require('../../src/data/notable-owners.json')
  const PAGES = DECK.pages.filter((page) => !DECK.leftOut.includes(page.n)).length
  const PV = '.wf[data-app="preview"]'
  /** Preview, if it is open: the window in front, the document's name and what its bar says of it, how many pages it has, and anything that asks for a log-in. */
  const inPreview = async () => {
    await p.waitForSelector(`${PV}[data-open] .pv-pages .pv-page`, { timeout: 20000 }).catch(() => {})
    await p.waitForTimeout(900)
    return p.evaluate((PV) => { const w = document.querySelector(PV); return w?.hasAttribute('data-open') ? { front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, name: w.querySelector('.pvbar__title b')?.textContent ?? null, says: w.querySelector('.pvbar__sub')?.textContent.trim() ?? null, pages: w.querySelectorAll('.pv-pages .pv-page').length, asks: w.querySelectorAll('.v-empty').length + document.querySelectorAll('.account').length } : null }, PV)
  }
  await p.locator(`${W} .fl-owners`).click()
  let deck = await inPreview()
  s = await studio()
  check('pressed, it opens Notable Owners, the document, in Preview, in front: every page of it, with nobody asked to log in; WS is behind it as it was, in the studio of the color being looked at, with no page of cards in it', deck?.front === 'preview' && deck.name === 'Notable Owners.pdf' && deck.says === `Page 1 of ${PAGES}` && deck.pages === PAGES && PAGES >= 60 && deck.asks === 0 && s.view === 'studio' && s.name === 'Scuderia Red' && s.back === 'Back to WS' && (await p.locator(`${W} .ow, ${W} .ow-card`).count()) === 0, JSON.stringify({ deck, view: s.view, name: s.name, back: s.back }))
  await p.locator(`${PV} .wf__light[data-kind="close"]`).click({ force: true })
  await p.waitForTimeout(800)
  const pill = () => p.locator(`${W} .wxbar .pill`, { hasText: 'Notable Owners' })
  check('Preview closed, WS is in front again, in that studio; its bar has Catalog, BTS and Notable Owners, and Notable Owners is a plain button: it says nothing of being pressed, as a pill that turns the window to a view of its own does', (await p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app ?? null)) === 'workspace' && (await studio()).view === 'studio' && (await studio()).pills === 'Catalog | BTS | Notable Owners' && (await pill().getAttribute('aria-pressed')) === null && (await p.locator(`${W} .wxbar .pill`, { hasText: 'BTS' }).getAttribute('aria-pressed')) === 'false', JSON.stringify({ pills: (await studio()).pills, pressed: await pill().getAttribute('aria-pressed') }))
  await pill().click()
  deck = await inPreview()
  s = await studio()
  check('the pill opens the same document in Preview, in front, on its first page, and leaves WS behind it as it was: the same studio, the same color, and the pill still not pressed in', deck?.front === 'preview' && deck.name === 'Notable Owners.pdf' && deck.says === `Page 1 of ${PAGES}` && deck.pages === PAGES && deck.asks === 0 && s.view === 'studio' && s.name === 'Scuderia Red' && s.pills === 'Catalog | BTS | Notable Owners' && (await pill().getAttribute('aria-pressed')) === null, JSON.stringify({ deck, view: s.view, name: s.name, pills: s.pills }))
  await p.locator(`${PV} .wf__light[data-kind="close"]`).click({ force: true })
  await p.waitForTimeout(800)
  s = await studio()
  check('and with Preview closed again it is the chair, in the color it was', s.view === 'studio' && s.name === 'Scuderia Red', JSON.stringify({ view: s.view, name: s.name, back: s.back }))
  // (Dom, 1 Dec: "Simple back button within all stores. Niv didn't know that clicking the name would take him back…
  // Unify." In a color's studio the only way back to the colors was Workspace's name itself)
  check('in a color’s studio the bar’s left is the way back to the colors, “‹ WS”, where the W/S mark stands on the colors: the name is not there to be the way back', s.back === 'Back to WS' && s.backFirst === true && s.home === null, JSON.stringify({ back: s.back, first: s.backFirst, home: s.home }))
  const wsInside = await A.barStart(p, W)
  await p.locator(`${W} .wxbar .storeback`).focus()
  await p.keyboard.press('Enter')
  await p.waitForTimeout(700)
  s = await studio()
  check('pressed (by the keyboard here), it is the colors again, which are its front: its W/S mark is in the bar (read out as WS), and no way back', s.view === 'first' && s.back === null && s.home === 'WS: all the colors', JSON.stringify({ view: s.view, back: s.back, home: s.home }))
  // (Dom, 2 Dec: "Left align the arrow so that it matches with the left alignment of Own on the previous screen and
  // correct this throughout the apps": WS's name is its mark)
  const wsFront = await A.barStart(p, W)
  check('the way back’s chevron, in the studio, begins exactly where the W/S mark begins on the colors, to within half a pixel; the button is still 32 tall', wsFront.name !== null && wsInside.chevron !== null && Math.abs(wsInside.chevron - wsFront.name) <= 0.5 && wsInside.back.tall >= 28, JSON.stringify({ front: wsFront, inside: wsInside }))
  await p.locator(`${W} .fl-slab`, { hasText: 'Scuderia Red' }).click()
  await p.waitForSelector(`${W} .fl.st .fl-btn`, { timeout: 15000 })
  await p.waitForTimeout(1200)
  s = await studio()

  // ---- BTS: how it is made, as a wall
  await p.locator(`${W} .wxbar .pill`, { hasText: 'BTS' }).click()
  await p.waitForTimeout(900)
  // (the photographs further down the wall are fetched as they are come to: the wall is gone down a screen at a
  // time, as someone reading it goes, and then back to its head)
  for (let y = 0; y <= 2800; y += 350) { await p.evaluate(([W, y]) => { document.querySelector(`${W} .bts`).scrollTop = y }, [W, y]); await p.waitForTimeout(300) }
  await p.waitForTimeout(700)
  await p.evaluate((W) => { document.querySelector(`${W} .bts`).scrollTop = 0 }, W); await p.waitForTimeout(400)
  const wall = await p.evaluate((W) => {
    const w = document.querySelector(W)
    const tiles = [...w.querySelectorAll('.bts-tile')]
    const box = w.querySelector('.bts-wall')
    const tops = new Set(tiles.map((x) => Math.round(x.getBoundingClientRect().left)))
    const heights = new Set(tiles.map((x) => Math.round(x.getBoundingClientRect().height / 20)))
    return { seen: [...w.querySelectorAll('.bts h1, .bts h2, .bts > p, .bts header p')].filter((e) => !e.classList.contains('sr-only') && getComputedStyle(e).position !== 'absolute').map((e) => e.textContent.trim()), tiles: tiles.length, photos: tiles.filter((x) => x.querySelector('img')).length, films: tiles.filter((x) => x.querySelector('.bts-play')).length, says: w.querySelectorAll('.bts-says').length, named: new Set(tiles.map((x) => x.querySelector('button').getAttribute('aria-label')).filter((n) => /^Open: .{20,}/.test(n ?? ''))).size, whole: tiles.filter((x) => { const i = x.querySelector('img'); const r = x.querySelector('.bts-pic').getBoundingClientRect(); return i && i.naturalWidth > 0 && Math.abs(i.naturalWidth / i.naturalHeight - r.width / r.height) < 0.02 }).length, files: new Set(tiles.map((x) => (x.querySelector('img')?.currentSrc ?? '').replace(/^.*\/bts\/(\d\d).*$/, '$1'))).size, columns: tops.size, heights: heights.size, display: getComputedStyle(box).display, loaded: [...w.querySelectorAll('.bts-tile img')].every((i) => i.complete && i.naturalWidth > 0) }
  }, W)
  s = await studio()
  // (Dom, 27 Nov: fourteen photographs of the chairs being made, and no films. Nothing is written on the wall;
  // what each shows is said to someone who cannot see it)
  check('BTS is in the bar, and opens a wall of how a chair is made: fourteen photographs, each its own and whole at its own shape, no films, with no title over it and no line under any; each is named by what it shows', s.view === 'bts' && s.pills === 'Catalog | BTS* | Notable Owners' && wall.tiles === 14 && wall.photos === 14 && wall.films === 0 && wall.says === 0 && wall.files === 14 && wall.whole === 14 && wall.named === 14 && wall.loaded && wall.seen.length === 0, JSON.stringify({ s: s.pills, wall }))
  check('it is laid out as a wall: columns of pictures of different heights', wall.display !== 'grid' && wall.columns >= 3 && wall.heights >= 2, JSON.stringify(wall))
  // (scrolled down first: the viewer is the window's, wherever the wall has been scrolled to)
  await p.evaluate((W) => { document.querySelector(`${W} .bts`).scrollTop = 300 }, W)
  await p.waitForTimeout(300)
  await p.locator(`${W} .bts-tile button:has(img)`).nth(2).click()
  await p.waitForTimeout(600)
  const look = await p.evaluate((W) => { const d = document.querySelector(`${W} .bts-look`); const win = document.querySelector(`${W} .ss-window`).getBoundingClientRect(); const r = d?.getBoundingClientRect(); const img = d?.querySelector('img')?.getBoundingClientRect(); const x = d?.querySelector('.wx-x')?.getBoundingClientRect(); return { role: d?.getAttribute('role'), named: !!d?.getAttribute('aria-label'), covers: !!r && Math.abs(r.left - win.left) <= 1 && Math.abs(r.top - win.top) <= 1 && Math.abs(r.right - win.right) <= 1 && Math.abs(r.bottom - win.bottom) <= 1, whole: !!img && img.top >= win.top && img.bottom <= win.bottom && img.left >= win.left && img.right <= win.right && img.height > 200, words: d?.innerText.trim() ?? null, buttons: [...(d?.querySelectorAll('button') ?? [])].map((b) => b.getAttribute('aria-label')).join(' | '), xTopRight: !!x && win.right - x.right <= 24 && x.top - win.top <= 24, held: !!d?.contains(document.activeElement), outside: r ? { x: r.left + 14, y: r.top + r.height / 2 } : null } }, W)
  check('a picture opens large over the whole window, wherever the wall was scrolled to, and is shown whole', look.role === 'dialog' && look.named && look.covers && look.whole && look.held, JSON.stringify(look))
  check('the viewer has no words and no Done: only a small x at its top right', look.words === '' && look.buttons === 'Close' && look.xTopRight, JSON.stringify({ words: look.words, buttons: look.buttons, x: look.xTopRight }))
  await p.mouse.click(look.outside.x, look.outside.y)
  await p.waitForTimeout(300)
  check('a press beside the picture puts it away, and Workspace is still open on the wall', (await p.locator(`${W} .bts-look`).count()) === 0 && (await studio()).view === 'bts', '')
  await p.locator(`${W} .bts-tile button:has(img)`).first().click()
  await p.waitForTimeout(400)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  check('so does Escape', (await p.locator(`${W} .bts-look`).count()) === 0, '')
  check('BTS has a Back to the color too', (await studio()).back === 'Back to Scuderia Red', String((await studio()).back))
  await p.locator(`${W} .wxbar__back`).click()
  await p.waitForTimeout(500)

  // ---- the chair's own page, to a visitor (Dom, 1 Dec): "Learn More" opens it, and it says what the chair costs
  // someone who is not logged in, its MSRP, at which they can buy it; that members pay less, with the way to that
  // price; and at its foot what it comes to and how it stands, beside a small button
  await p.locator(`${W} .fl-btn`).click()
  await f.locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(900)
  s = await studio()
  let at = await inFrame()
  let pg = await page()
  check('"Learn More" opens the chair’s own page inside Workspace, for a visitor too: no other window, nothing asked first, a Back to the color, and no balance in the bar', s.view === 'buy' && (await p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app)) === 'workspace' && at.path === '/vip/store/' && at.search === '?k=chairs&p=chair-scuderia-red' && s.back === 'Back to Scuderia Red' && s.wallet === null && (await p.locator('.account').count()) === 0, JSON.stringify({ view: s.view, at, back: s.back, wallet: s.wallet }))
  check('a visitor is shown its price, the MSRP: $1,300 for a painted chair, $70 to send it, $1,370 in all', /\| Price \| \$1,300 \| Shipping \| \$70 \| Total \| \$1,370 \|/.test(pg.col) && pg.title === 'Scuderia Red', pg.col)
  check('nothing of a member’s price is on a visitor’s page: no MSRP struck through, no VIP price, no points, and not the figure a member pays', (await f.locator('.ui-card.rows dt').allInnerTexts()).join(' | ') === 'Price | Shipping | Total' && !/\| MSRP \||\| VIP price \||points/i.test(pg.col) && (await f.locator('.ui-card.rows .msrp, .ui-card.rows s').count()) === 0 && !/1,100|1,150/.test(await f.locator('body').innerText()), pg.col)
  check('under the sums it says that members pay less, with the way to that price: "Log in for the VIP price"; nothing asks them to "enquire"', (await f.locator('.ui-vip').innerText()).replace(/\s+/g, ' ').trim() === 'Members pay less. Log in for the VIP price' && (await f.locator('.ui-vip button').innerText()).trim() === 'Log in for the VIP price' && !/enquire/i.test(pg.col), pg.col)
  // (the way in is a button drawn as a link, in the line it is in: nothing of the browser's own grey button, its
  // ground or its border, is left on it)
  const way = await f.locator('.ui-vip').evaluate((line) => { const b = line.querySelector('button'); const cs = getComputedStyle(b); const l = getComputedStyle(line); return { ground: cs.backgroundColor, border: cs.borderTopWidth, type: cs.fontSize, lineType: l.fontSize, hand: cs.cursor, tall: Math.round(b.getBoundingClientRect().height), oneLine: Math.abs(b.getBoundingClientRect().bottom - line.getBoundingClientRect().bottom) <= 16 } })
  check('the way to the VIP price is drawn as a link in the line that says so, in the line’s own size of type: it has no ground and no border of its own, as the browser’s own grey button has', /rgba\(0, 0, 0, 0\)|transparent/.test(way.ground) && way.border === '0px' && way.type === way.lineType, JSON.stringify(way))
  let row = await ownRow()
  check('at the foot of the page is a row: what it comes to and that it is available now at its left, "$1,370 · Available now", and a small button, "Buy", at its right (36 tall, as Own’s is)', row.says === '$1,370 · Available now' && row.button === 'Buy' && small(row) && /\| \$1,370 · Available now \| Buy$/.test(pg.col), JSON.stringify(row))
  check('the chair’s page fits the window, for a visitor', at.over <= 0 && at.wide <= 0, JSON.stringify(at))
  // Its checkout (Dom, 1 Dec: "We don't need a reminder of the product at the top of the checkout area on the WS
  // chair checkout page"; and, of this very screen, later that day: "this can be simplified on the final purchase
  // screen. Total price using X points = price. Enter code can therefore be a little more prominent. And purchase
  // buttons in a smaller, luxury way that matches with the ArtStore checkout… apple pay streamlines this (using
  // their saved address) so use ordering logic to improve this flow"). For a visitor: their name and their email,
  // the one sum, the field for a code, and the two ways to pay (Dom, 1 Dec, late: "the main page with Pay with
  // Apple button and pay with card"; where it goes and the card are the card step's)
  await f.locator('.ui-own .ui-btn').click()
  await f.locator('.pay-ways .ui-btn', { hasText: /^Pay with card$/ }).waitFor({ timeout: 20000 })
  await p.waitForTimeout(1200)
  let co = await checkoutOf()
  let head1 = await askedFirst()
  pg = await page()
  at = await inFrame()
  check('a visitor’s checkout has no reminder of the chair at its head: it asks their name and their email, side by side, says the one sum it comes to, then has the field for a code and the two ways to pay, Apple Pay and “Pay with card”, with nothing more to fill in; the keyboard is in the first thing asked, their name', co.parts === 'heading > name and email > the sum > code > Pay with Apple Pay > Pay with card' && co.fields.length === 0 && co.down && head1.beside === true && head1.keyboard === 'name' && (await f.locator('.ui-item').count()) === 0, JSON.stringify({ parts: co.parts, head1 }))
  // (the measure the lead set for it, 1 Dec: "a visitor sees at least down to Apple Pay". The address was asked at
  // its head until then: Apple Pay brings its own, so the quick way is first and the fields are under it)
  check('as it opens, what a visitor is asked at its head is in sight under the heading, with the sum, the field for a code and both ways to pay under it, and nothing scrolled away', head1.name && head1.email && co.pays.map((b) => b.says).join(' | ') === 'Pay with Apple Pay | Pay with card' && co.pays.every((b) => b.seen) && co.scrolled === 0 && co.over <= 0, JSON.stringify({ head1, pays: co.pays, scrolled: co.scrolled, over: co.over }))
  check('its sum is the visitor’s: one line, “Total”, $1,370, and under it what that is made of, the price, $1,300, and the $70 that sends it; no points and no member’s price; and it fits the window', co.rows === 0 && co.total === 'Total' && co.sum === '$1,370' && co.made === 'Price $1,300 · Shipping $70' && co.points === null && /^Checkout \| Your name \| Email for the receipt \| Total \| \$1,370 \| Price \$1,300 · Shipping \$70 \| Code or referral email \| Apply \| Pay with Apple Pay \| Pay with card$/.test(pg.col) && !/MSRP|VIP price|points/i.test(pg.col) && at.over <= 0 && at.wide <= 0, pg.col)
  check('the buttons that pay are small ones, as the chair’s own “Buy” is: 40 tall, in 14px type; and the field for a code is plainly a field, 40 tall with a line round it, and Apply beside it', co.pays.length === 2 && co.pays.every((b) => b.tall === 40 && b.type === '14px') && co.code?.tall === 40 && co.code.edged && co.code.apply === 'Apply' && co.code.beside, JSON.stringify({ pays: co.pays, code: co.code }))
  await f.locator('.co-head a[aria-label="Back to Scuderia Red"]').click()
  await f.locator('.ui-vip button').waitFor({ timeout: 20000 })
  await p.waitForTimeout(400)

  // ---- the way to the VIP price: the desk's Log In, over the chair's page, and a member's page after it
  await f.locator('.ui-vip button').click()
  await p.waitForTimeout(500)
  const sheet = await p.evaluate(() => ({ up: !!document.querySelector('.account'), head: document.querySelector('.account__head')?.textContent ?? null, lead: document.querySelector('.account__lead')?.textContent ?? null, keyboard: document.activeElement?.type ?? null }))
  check('"Log in for the VIP price" lets down the desk’s own Log In over the chair’s page, with the keyboard in it', sheet.up && sheet.keyboard === 'email' && (await studio()).view === 'buy', JSON.stringify(sheet))
  // (the sheet says what it was let down for: not "to enquire", as it did when a chair had no price for a visitor at all)
  check('and the sheet does not ask them to log in "to enquire": they have been told the price, and it is the VIP price they are logging in for, which is what the sheet is headed', sheet.head === 'Log in for the VIP price' && !/enquire/i.test(`${sheet.head} ${sheet.lead}`), JSON.stringify(sheet))
  await logIn('riley@example.test', '4155550134', 'Riley Chen')
  await f.locator('.ui-card.rows .msrp').waitFor({ timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(600)
  s = await studio()
  at = await inFrame()
  pg = await page()
  check('logged in from there, they are still on the chair’s page; there is no balance in the bar, for a member either', s.view === 'buy' && at.search === '?k=chairs&p=chair-scuderia-red' && s.back === 'Back to Scuderia Red' && s.wallet === null && (await p.locator('.account').count()) === 0, JSON.stringify({ view: s.view, at, back: s.back, wallet: s.wallet }))
  // (Dom, 1 Dec: "Add MSRP above to show the price that they would have been paying if they were logged out")
  check('and the page is a member’s now: the MSRP, $1,300, over the VIP price, $1,100; $70 sends it, and it comes to $1,170. Nothing is taken off for points, and nothing on the page says the word', /\| MSRP \| \$1,300 \| VIP price \| \$1,100 \| Shipping \| \$70 \| Total \| \$1,170 \| \$1,170 · Available now \| Buy$/.test(pg.col) && !/\| Price \|/.test(pg.col) && !/points?\b|\bpts\b/i.test(pg.col), pg.col)
  const msrp = await f.locator('.ui-card.rows').first().evaluate((dl) => { const rows = [...dl.children]; const row = dl.querySelector('.msrp'); const s = row?.querySelector('s'); const vip = rows.find((d) => /^VIP price/.test(d.textContent)); return { struck: !!s && /line-through/.test(getComputedStyle(s).textDecorationLine), says: s?.textContent ?? null, over: !!row && !!vip && rows.indexOf(row) === rows.indexOf(vip) - 1 && row.getBoundingClientRect().bottom <= vip.getBoundingClientRect().top + 1, quiet: !!row && !!vip && parseFloat(getComputedStyle(row.querySelector('dd')).fontSize) < parseFloat(getComputedStyle(vip.querySelector('dd')).fontSize), vip: vip?.querySelector('s') ? 'struck' : 'plain' } })
  check('the MSRP is struck through, in smaller type, in the row above the VIP price, which is not struck', msrp.struck && msrp.says === '$1,300' && msrp.over && msrp.quiet && msrp.vip === 'plain', JSON.stringify(msrp))
  check('a member is not told that members pay less, nor asked to log in for anything', (await f.locator('.ui-vip').count()) === 0 && !/Members pay less|Log in/i.test(pg.col), pg.col)
  await p.locator(`${W} .wxbar__back`).click()
  await p.waitForFunction((W) => !!document.querySelector(`${W} .fl.st .fl-btn`), W, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(700)
  s = await studio()
  check('back in the studio, logged in, the button says "Learn More" still, with nothing written beside it, not the price, which is on the chair’s own page', s.view === 'studio' && s.name === 'Scuderia Red' && s.buy === 'Learn More' && !/\$\d/.test(await p.evaluate((W) => document.querySelector(`${W} .fl.st`).innerText, W)), JSON.stringify({ view: s.view, name: s.name, buy: s.buy }))
  await p.locator(`${W} .fl-dot[aria-label="Matte Leather"]`).click()
  await p.waitForTimeout(700)
  s = await studio()
  check('Matte Leather is available now, and its price is not said here either: the same button', s.name === 'Matte Leather' && s.tags === 'Matte | Available now' && s.buy === 'Learn More', JSON.stringify({ tags: s.tags, buy: s.buy }))

  // ---- the sixteen more: a grid of four by four over the window
  await p.locator(`${W} .fl-dot.more`).click()
  await p.waitForSelector(`${W} .mc-sheet`, { timeout: 8000 })
  await p.waitForTimeout(400)
  const more = await p.evaluate((W) => { const w = document.querySelector(W); const sheet = w.querySelector('.wx-more .mc-sheet'); const sw = [...w.querySelectorAll('.mc-swatch')]; const rows = new Set(sw.map((x) => Math.round(x.getBoundingClientRect().top))); const cols = new Set(sw.map((x) => Math.round(x.getBoundingClientRect().left))); const box = sheet.getBoundingClientRect(); const tops = sw.map((x) => x.getBoundingClientRect().top); const feet = sw.map((x) => x.getBoundingClientRect().bottom); return { role: sheet.getAttribute('role'), names: sw.map((x) => x.textContent.trim()), rows: rows.size, cols: cols.size, text: sheet.innerText, x: !!sheet.querySelector('.wx-x'), fills: Math.min(...tops) - box.top <= 16 && box.bottom - Math.max(...feet) <= 16, colored: sw.every((x) => getComputedStyle(x).backgroundImage !== 'none' || getComputedStyle(x).backgroundColor !== 'rgba(0, 0, 0, 0)') } }, W)
  check('the last dot lets down a sheet over the window: sixteen more colors, four by four, each a slab of its color with its own name on it', more.role === 'dialog' && more.names.length === 16 && more.rows === 4 && more.cols === 4 && more.x && more.colored && more.names.join(' | ') === 'Neutron Star | Gummi Berry | Luxury Bronze | Smurf | Nuclear Pink | Championship Green | Interstellar Black | Proton Sparkle | Reserve Green | Nuclear Green | Nuclear Violet | Dazzling Pink | Palleon Panther | Giallo Yellow | Manhattan Blue | Fractured Love', JSON.stringify(more.names))
  check('the colors fill the sheet, from its top to its foot, and nothing is written over them ("More colors", "16 more, each made to order")', more.fills && !/More colors|each made to order/i.test(more.text), JSON.stringify({ fills: more.fills, text: more.text.slice(0, 80) }))
  check('the sheet has no "Notable Owners:" (nor "Owned by") and no "Your own" in it', !/Owned by|Notable Owners:|Your own/i.test(more.text), more.text.slice(0, 200))
  await p.locator(`${W} .mc-swatch`, { hasText: 'Championship Green' }).click()
  await p.waitForFunction((W) => getComputedStyle(document.querySelector(`${W} .ss-window`)).backgroundColor === 'rgb(35, 134, 247)', W, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(500)
  s = await studio()
  const moreIn = await p.evaluate((W) => { const w = document.querySelector(W); const o = w.querySelector('button.fl-owners'); const tags = w.querySelector('.st-tags').getBoundingClientRect(); const win = w.querySelector('.ss-window').getBoundingClientRect(); return { owners: !!o && o.getClientRects().length > 0 && getComputedStyle(o).visibility !== 'hidden', tagsLeft: Math.round(tags.left - win.left), tagsFoot: Math.round(win.bottom - tags.bottom), own: /your own/i.test(w.innerText), dots: [...w.querySelectorAll('.fl-dot')].map((d) => d.getAttribute('aria-label') + (d.classList.contains('on') ? '*' : '')).join(' | ') } }, W)
  check('one picked, the studio is in it: its name, its finish and "Made to Order · 2–3 weeks" at the bottom left, the same button, "Learn More", and no "Owned by" (nor "Your own")', s.view === 'studio' && s.name === 'Championship Green' && s.ground === 'rgb(11, 157, 110)' && s.tags === 'Metallic | Made to Order · 2–3 weeks' && !moreIn.owners && !moreIn.own && moreIn.tagsLeft < 80 && moreIn.tagsFoot < 90 && s.buy === 'Learn More', JSON.stringify({ s: { name: s.name, ground: s.ground, tags: s.tags, buy: s.buy }, moreIn }))
  check('and it is added to the tray, where it stays for the visit, with the way to the sixteen still at the tray’s end', moreIn.dots === 'Matte Leather | Scuderia Red | Solar Orange | Alexandrite | Illusion Blue | Supersonic | Pearl Lavender | Mantis Green | Championship Green* | More colors', moreIn.dots)

  // ---- buying, in this window: the store's own page for that chair, dark as Own's is (Dom, 27 Nov), through to the receipt
  await p.locator(`${W} .fl-dot[aria-label="Championship Green"]`).click()
  await p.waitForFunction((W) => getComputedStyle(document.querySelector(`${W} .ss-window`)).backgroundColor === 'rgb(11, 157, 110)', W, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(500)
  s = await studio()
  check('a long name is set smaller, so that it does not run off the window', s.name === 'Championship Green' && s.wordSize < 176 && s.wordSize > 100 && s.wordFits && s.tags === 'Metallic | Made to Order · 2–3 weeks', JSON.stringify({ size: s.wordSize, fits: s.wordFits, tags: s.tags }))
  levels.long = await level()
  await p.locator(`${W} .fl-btn`).click()
  await f.locator('.ui-col h1', { hasText: 'Championship Green' }).waitFor({ timeout: 20000 })
  await f.locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(900)
  s = await studio()
  at = await inFrame()
  pg = await page()
  check('"Learn More" opens the store’s page for that chair inside Workspace: no other window, a Back to the color at the bar’s left, and no balance in the bar', s.view === 'buy' && (await p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app)) === 'workspace' && at.path === '/vip/store/' && at.search === '?k=chairs&p=chair-championship-green' && s.back === 'Back to Championship Green' && s.backFirst === true && s.wallet === null, JSON.stringify({ view: s.view, at, back: s.back, wallet: s.wallet }))
  check('the page is dark, as Own’s is: not drawn in the chair’s color but on the store’s own ground, and so is the window round it; and the chair is called by its color: "Championship Green", not "Workspace, …", with no "Chair" over it', pg.tint === null && pg.ground === '12,12,13' && s.ground === 'rgb(12, 12, 13)' && pg.title === 'Championship Green' && !/^Chair \|/.test(pg.col) && !/Workspace,/.test(pg.col), JSON.stringify(pg))
  check('it is priced in dollars, as a member is: the MSRP, $1,300, over the VIP price, $1,100, which every color but Matte Leather is; with the $70 that sends it, $1,170. There is no row of points and no slider', /\| MSRP \| \$1,300 \| VIP price \| \$1,100 \| Shipping \| \$70 \| Total \| \$1,170 \|/.test(pg.col) && !/points?\b|\bpts\b/i.test(pg.col) && (await f.locator('.ui-range, .pm').count()) === 0, pg.col)
  // (Dom, 1 Dec: "Make the checkout button small to match with the checkout button in the ArtStore")
  row = await ownRow()
  check('at its foot is the row: what it comes to, with the shipping on, at the left, and the small button, "Buy", at the right; the button no longer carries the figure', /^\$1,170 · /.test(row.says) && row.button === 'Buy' && small(row) && !/Buy for/.test(pg.col), JSON.stringify(row))
  // (the row says how the chair stands, and of one of the sixteen more it says what the studio has just said of it)
  check('the row does not say that a color made to order is "Available now": it says what the studio they came from says, "Made to Order · 2–3 weeks"', !/Available now/.test(row.says) && / · Made to Order · 2–3 weeks$/.test(row.says), row.says)
  check('the chair’s page fits the window', at.over <= 0 && at.wide <= 0, JSON.stringify(at))
  // Its pictures are the renders of the chair on a backdrop of its color, and nothing else (Dom, 27 Nov): the
  // landscape first, which fills the panel and is cut to its middle where the panel is another shape, as
  // Own's pictures made to fill are. (Championship Green has a landscape render and no upright one)
  await f.locator('.ui-media-pic').evaluate((img) => img.complete || new Promise((done) => { img.addEventListener('load', done, { once: true }); setTimeout(done, 8000) }))
  const media = await f.locator('.ui-media').evaluate((fig) => { const img = fig.querySelector('.ui-media-pic'); const a = fig.getBoundingClientRect(); const b = img.getBoundingClientRect(); const ground = fig.querySelector('.ui-media-ground'); return { src: img.currentSrc.split('/').slice(-2).join('/'), loaded: img.complete && img.naturalWidth >= 200, within: b.left >= a.left - 1 && b.right <= a.right + 1 && b.top >= a.top - 1 && b.bottom <= a.bottom + 1, tall: Math.abs(a.height - b.height) < 2, fit: getComputedStyle(img).objectFit, behind: !!fig.querySelector('.ui-media-bg'), ground: !!ground && /linear-gradient/.test(getComputedStyle(ground).backgroundImage) && Math.abs(ground.getBoundingClientRect().width - a.width) < 1, dots: fig.querySelectorAll('.ui-dots button').length, alt: img.alt, cover: Math.abs(a.left - b.left) < 2 && Math.abs(a.right - b.right) < 2 && Math.abs(a.top - b.top) < 2 && Math.abs(a.bottom - b.bottom) < 2, middle: getComputedStyle(img).objectPosition } })
  check('the chair’s picture is its landscape render, filling its panel edge to edge and cut to its middle, with nothing dim round it; it is the only one, and says what it shows', /^lead\/landscape(-[sm]\.webp|\.jpg)$/.test(media.src) && media.loaded && media.cover && media.fit === 'cover' && media.middle === '50% 50%' && !media.behind && !media.ground && media.dots === 0 && media.alt === 'Championship Green Workspace chair, three-quarter view from behind, on a matching backdrop', JSON.stringify(media))
  const rail = await f.locator('.ui-rail a, .ui-rail button').evaluateAll((els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()).join(' | '))
  const gaps = await f.locator('.ui-rail li').evaluateAll((els) => els.slice(0, 6).map((el, i, all) => (i ? Math.round(el.getBoundingClientRect().left - all[i - 1].getBoundingClientRect().right) : 99)))
  check('along its foot are the chair’s other colors, with room between them, and nothing of another store', /Scuderia Red/.test(rail) && /Mantis Green/.test(rail) && !/Art No|America Must Win|Chromatic/.test(rail) && gaps.every((g) => g >= 6), JSON.stringify({ rail: rail.slice(0, 160), gaps }))
  await f.locator('.ui-own .ui-btn').click()
  await f.locator('.pay-ways .ui-btn', { hasText: /^Pay with card$/ }).waitFor({ timeout: 20000 })
  await p.waitForTimeout(1200)
  pg = await page()
  co = await checkoutOf()
  at = await inFrame()
  // (Dom, 1 Dec: "We don't need a reminder of the product at the top of the checkout area on the WS chair
  // checkout page"; and the final purchase screen made simpler, later that day)
  check('checkout is dark too, and has no reminder of the chair at its head: the one sum it comes to, the field for a code, and the two ways to pay, Apple Pay and “Pay with card”, and nothing to fill in', pg.ground === '12,12,13' && co.parts === 'heading > the sum > code > Pay with Apple Pay > Pay with card' && co.down && (await f.locator('.ui-item').count()) === 0 && !/Championship Green|Workspace,/.test(pg.col) && (await f.locator('.co-head a[aria-label="Back to Championship Green"]').count()) === 1, JSON.stringify({ parts: co.parts, col: pg.col }))
  // (the address was asked at its head, with the keyboard in it, until 1 Dec. Apple Pay brings its own: the quick
  // way is first now and asks for nothing, so the keyboard is not put in a field it may never need)
  check('as it opens, the sum, the field for a code and both ways to pay are in sight under its heading, with nothing scrolled away; the keyboard is put nowhere', co.pays.every((b) => b.seen) && co.scrolled === 0 && co.keyboard === null && co.fields.length === 0, JSON.stringify({ pays: co.pays, scrolled: co.scrolled, keyboard: co.keyboard }))
  check('its sum is one line, “Total”, $1,170, with no row of points or slider over it, and what it is made of under it: the VIP price, $1,100, and the $70 that sends it. The MSRP, struck through on the chair’s own page, is not said again here; and it fits the window', co.rows === 0 && co.total === 'Total' && co.sum === '$1,170' && co.made === 'VIP price $1,100 · Shipping $70' && co.points === null && !co.slider && co.pointsTall === 0 && /^Checkout \| Total \| \$1,170 \| VIP price \$1,100 · Shipping \$70 \| Code or referral email \| Apply \| Pay with Apple Pay \| Pay with card$/.test(pg.col) && !/points?\b|\bpts\b/i.test(pg.col) && !/MSRP/.test(pg.col) && (await f.locator('.ui-col s').count()) === 0 && at.over <= 0 && at.wide <= 0, pg.col)
  // The card step, dark as the page is: the demo's stand-ins for Stripe's email, address and card, in that order
  await A.byCard(f)
  await p.waitForTimeout(600)
  co = await checkoutOf()
  pg = await page()
  check('“Pay with card” turns the same dark column to the card step, the way back beside its heading: the email (theirs), with nowhere on file the fields for where it goes, the card, and one button that says what it will charge, asleep until all of it is given', pg.ground === '12,12,13' && co.step === 'card' && co.heading === 'Pay with card' && co.back === 'Back to the ways to pay' && co.parts === 'heading > email > address fields > card > Pay $1,170' && co.asks[0]?.has === 'riley@example.test' && co.pays.length === 1 && co.pays[0].off, JSON.stringify({ parts: co.parts, asks: co.asks, pays: co.pays }))
  check('where it goes is asked a part at a time, each field telling the browser which part of a shipping address it is: whoever it is for, the street, an apartment or suite, the city, the state, the ZIP code and the country', co.fields.map((x) => `${x.said}=${x.fills}`).join(' | ') === 'Full name=shipping name | Street address=shipping address-line1 | Apartment, suite (optional)=shipping address-line2 | City=shipping address-level2 | State=shipping address-level1 | ZIP code=shipping postal-code | Country=shipping country' && co.fields[6].has === 'United States' && (await f.locator('.ui-col textarea').count()) === 0, JSON.stringify(co.fields.map((x) => [x.said, x.fills, x.has])))
  await A.address(f)
  await p.waitForTimeout(900)
  co = await checkoutOf()
  const paying = { button: co.pays[co.pays.length - 1], asked: await f.locator('.co-addr').count(), typed: co.fields.map((x) => x.has).join(' | '), told: co.told }
  check('with the address typed, a part to each field, the card’s button under the card is in sight and says what will be paid, $1,170; the address is asked for in the one place, and nothing is said to be wrong with it', paying.button.says === 'Pay $1,170' && paying.button.seen && paying.asked === 1 && paying.typed === 'Riley Chen | 1 Example St |  | San Francisco | CA | 94110 | United States' && paying.told === null, JSON.stringify(paying))
  await A.card(f)
  await f.locator('.pay-go', { hasText: /^Pay \$/ }).click()
  await f.locator('.ui-check, .ui-earned').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(1200)
  pg = await page()
  s = await studio()
  // (a chair awarded 200 points, and its receipt said so, until points were taken out of the product: Dom, 1 Dec)
  check('bought: the receipt is dark too, and says nothing was earned: buying a chair awards nothing, and no line of the receipt is about points', pg.ground === '12,12,13' && /It’s yours\./.test(pg.col) && !/earned|points?\b|\bpts\b/i.test(pg.col) && (await f.locator('.ui-earned, .pm').count()) === 0, pg.col.slice(0, 500))
  check('the receipt names the chair by its color, and says what was paid, in dollars', /Item \| Championship Green \| Paid \| \$1,170 \| Ship to \|/.test(pg.col), pg.col.slice(0, 500))
  check('there is no balance in the bar after it, as there was none before', s.wallet === null, String(s.wallet))
  const after = await p.evaluate((W) => { const d = document.querySelector(`${W} .wx-buy iframe`).contentDocument; return { yours: [...d.querySelectorAll('.ui-media *, .ui-shot *, figure *')].filter((e) => /^Yours$/.test(e.textContent.trim())).length, drawing: /A drawing, not a photograph/i.test(d.body.innerText) } }, W)
  check('nothing over the picture says "Yours", or that it is a drawing', after.yours === 0 && !after.drawing, JSON.stringify(after))
  // the row along the foot stays where it was scrolled to when one of it is picked, as a shelf is browsed (Dom, 27 Nov)
  const railBefore = await f.locator('.ui-rail ol').evaluate((ol) => { ol.scrollLeft = 520; return ol.scrollLeft })
  const mid = await f.locator('.ui-rail ol').evaluate((ol) => { const box = ol.getBoundingClientRect(); const a = [...ol.querySelectorAll('a')].find((x) => { const r = x.getBoundingClientRect(); return r.left > box.left + 200 && r.right < box.right - 20 && !x.hasAttribute('aria-current') }); return a?.querySelector('span:last-child')?.firstChild?.textContent?.trim() ?? null })
  await f.locator('.ui-rail ol a', { hasText: mid ?? '—' }).first().click()
  await p.waitForTimeout(1200)
  const railAfter = await f.locator('.ui-rail ol').evaluate((ol) => ({ at: ol.scrollLeft, on: ol.querySelector('a[aria-current]')?.textContent ?? '' }))
  check('a chair picked along the foot opens, and the row stays where it was scrolled to, as a shelf is when one browses along it', railBefore > 0 && !!mid && Math.abs(railAfter.at - railBefore) <= 2 && railAfter.on.includes(mid), JSON.stringify({ railBefore, railAfter, mid }))
  await f.locator('.ui-rail ol').evaluate((ol) => { ol.scrollLeft = 0 })
  await p.waitForTimeout(300)
  // Matte Leather, the one chair at another price (Dom, 1 Dec: "Leather Black chair is $1,200 logged out, $1,000
  // logged in"), picked along the foot; and its checkout, now that there is somewhere on file to send a chair
  await f.locator('.ui-rail a', { hasText: 'Matte Leather' }).first().click()
  await f.locator('.ui-col h1', { hasText: 'Matte Leather' }).waitFor({ timeout: 20000 })
  await p.waitForTimeout(900)
  pg = await page()
  row = await ownRow()
  check('Matte Leather is $1,200 struck over a VIP price of $1,000: with the shipping it comes to $1,070, which the row at the foot says beside the small button', /\| MSRP \| \$1,200 \| VIP price \| \$1,000 \| Shipping \| \$70 \| Total \| \$1,070 \| \$1,070 · Available now \| Buy$/.test(pg.col) && row.says === '$1,070 · Available now' && row.button === 'Buy' && small(row), pg.col)
  await f.locator('.ui-own .ui-btn').click()
  await f.locator('.pay-ways .ui-btn', { hasText: /^Pay with card$/ }).waitFor({ timeout: 20000 })
  await p.waitForTimeout(900)
  pg = await page()
  co = await checkoutOf()
  at = await inFrame()
  check('with an address on file a chair’s checkout is the same two ways, and asks nothing of where it goes; and there is still no reminder of the chair', co.parts === 'heading > the sum > code > Pay with Apple Pay > Pay with card' && co.down && co.onFile === null && co.fields.length === 0 && (await f.locator('.ui-col textarea').count()) === 0 && (await f.locator('.ui-item').count()) === 0, JSON.stringify({ parts: co.parts, col: pg.col }))
  // (the measure the lead set for it, 1 Dec: "with a 1440x900 screen and the chair's window at its usual size, a
  // member with an address on file sees the whole checkout (the sum, the code, both ways to pay; and, until 1 Dec, their points) without
  // scrolling")
  check('…and the whole of it is in sight in the window as it opens, with nothing to scroll: the one sum, “Total”, $1,070, with the VIP price and the shipping under it; the field for a code; and both ways to pay, small ones. There is no row of points and no slider', co.over <= 0 && co.scrolled === 0 && at.over <= 0 && co.rows === 0 && co.total === 'Total' && co.sum === '$1,070' && co.made === 'VIP price $1,000 · Shipping $70' && co.points === null && !co.slider && co.code?.tall === 40 && co.pays.map((b) => b.says).join(' | ') === 'Pay with Apple Pay | Pay with card' && co.pays.every((b) => b.seen && b.tall === 40 && b.type === '14px') && /^Checkout \| Total \| \$1,070 \| VIP price \$1,000 · Shipping \$70 \| Code or referral email \| Apply \| Pay with Apple Pay \| Pay with card$/.test(pg.col), JSON.stringify({ over: co.over, total: co.total, sum: co.sum, made: co.made, pays: co.pays, col: pg.col }))
  // (at the card step where it goes begins with the address on file, to be changed there)
  await A.byCard(f)
  await p.waitForTimeout(500)
  co = await checkoutOf()
  check('…and its card step begins with the address on file, a part to each field, and the button says the member’s price, $1,070', co.fields.map((x) => x.has).join(' | ') === 'Riley Chen | 1 Example St |  | San Francisco | CA | 94110 | United States' && co.pays[0]?.says === 'Pay $1,070', JSON.stringify({ fields: co.fields.map((x) => x.has), pays: co.pays }))
  await f.locator('.co-head button[aria-label="Back to the ways to pay"]').click()
  await p.waitForTimeout(400)
  await f.locator('.co-head a[aria-label="Back to Matte Leather"]').click()
  await f.locator('.ui-own .ui-btn').waitFor({ timeout: 20000 })
  await p.waitForTimeout(300)
  // another color picked along the foot is the studio's color too; the page stays dark
  await f.locator('.ui-rail a', { hasText: 'Solar Orange' }).first().click()
  await p.waitForTimeout(1200)
  at = await inFrame()
  pg = await page()
  check('another color picked along the foot: the page is that chair’s, and still dark', /p=chair-solar-orange/.test(at.search) && !/[?&]c=/.test(at.search) && pg.ground === '12,12,13' && pg.title === 'Solar Orange', JSON.stringify({ at, pg: { ground: pg.ground, title: pg.title } }))
  await p.locator(`${W} .wxbar__back`).click()
  // (the cove eases to the color, and the 3D chair is drawn again meanwhile, which a machine with no GPU is slow at)
  await p.waitForFunction((W) => getComputedStyle(document.querySelector(`${W} .ss-window`)).backgroundColor === 'rgb(255, 121, 0)', W, { timeout: 15000 }).catch(() => {})
  s = await studio()
  check('Back comes to the chair in it', s.view === 'studio' && s.name === 'Solar Orange' && s.ground === 'rgb(255, 121, 0)', JSON.stringify({ view: s.view, name: s.name, ground: s.ground }))

  // ---- a color-shifting paint
  await p.locator(`${W} .fl-dot[aria-label="Alexandrite"]`).click()
  await p.waitForTimeout(900)
  s = await studio()
  levels.lined = await level()
  // (a name on one line over its tags is 66 tall, a name on two lines 100, and one with a line under it 94: the
  // button is lifted off the foot by what each takes, measured)
  check('the button is level with the name and tags where they are taller, too: under a name on two lines (Championship Green), and under one with a line beneath it (Alexandrite, "Turn it to see it shift.")', levels.long.name === 'Championship Green' && levels.long.off <= 1 && levels.lined.name === 'Alexandrite' && levels.lined.off <= 1, JSON.stringify({ long: levels.long, lined: levels.lined }))
  check('Alexandrite is color-shifting: the cove is its colors, and it says to turn it', s.image === 'linear-gradient' && s.tags === 'Color-shifting | Available now' && /Turn it to see it shift\.$/.test(await p.locator(`${W} .fl-info p`).innerText()), JSON.stringify(s))
  check('nothing went wrong on the way', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))

  // ---- a gallery with upright photographs in it: two side by side are one slide
  // (one upright photograph by itself is shown whole inside the window, on a blur of itself: none of the
  // twenty-four has one since Dazzling Pink's photographs became the Luxury Pink set, all landscapes, on 27 Nov)
  const fromSheet = async (name) => {
    await p.locator(`${W} .fl-dot.more`).click()
    await p.waitForSelector(`${W} .mc-sheet`, { timeout: 8000 })
    await p.waitForTimeout(400)
    await p.locator(`${W} .mc-swatch`, { hasText: name }).click()
    await p.waitForTimeout(1500)
  }
  const strip = () => p.evaluate((W) => [...document.querySelectorAll(`${W} .st-shots .st-shot`)].map((b) => b.getAttribute('aria-label')).join(' | '), W)
  await fromSheet('Giallo Yellow')
  check('Giallo Yellow has its landscape render, two landscape photographs and a pair of upright ones: its gallery is four slides', (await strip()) === 'The chair in 3D | Photograph 1 of 5 | Photograph 2 of 5 | Photograph 3 of 5 | Photographs 4 and 5 of 5', await strip())
  await p.locator(`${W} .st-shot[aria-label="Photographs 4 and 5 of 5"]`).click()
  await p.waitForTimeout(1500)
  photo = await photoAt()
  check('two upright photographs are one slide: side by side and a hair apart, they fill the window between them, with nothing dim round them', photo.fills && photo.fit === 'pair' && photo.pics.length === 2 && photo.pics[0].left === 0 && photo.pics[1].right === 0 && photo.winTall > 0 && photo.pics.every((x) => x.tall === photo.winTall && x.fit === 'cover') && photo.gap >= 1 && photo.gap <= 5 && !photo.behind && photo.loaded && /pair-left/.test(photo.pics[0].file) && /pair-right/.test(photo.pics[1].file) && photo.alt === 'Giallo Yellow Workspace chair, outdoors | Giallo Yellow Workspace chair, outdoors', JSON.stringify(photo))
  await p.locator(`${W} .st-shot[aria-label="The chair in 3D"]`).click()
  await p.waitForTimeout(1100)
  await fromSheet('Interstellar Black')
  check('Interstellar Black’s gallery is its landscape render and one pair, and that is all there is beside its chair', (await strip()) === 'The chair in 3D | Photograph 1 of 3 | Photographs 2 and 3 of 3', await strip())
  // (and back to Alexandrite, which is the color the visit is left in)
  await p.locator(`${W} .fl-dot[aria-label="Alexandrite"]`).click()
  await p.waitForTimeout(900)
  check('nothing went wrong among the photographs', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))

  // ---- a window of another size: the type, the tray and the chair are as large for it as they are when it opens
  const sized = () => p.evaluate((W) => { const w = document.querySelector(W); const px = (sel, prop = 'fontSize') => parseFloat(getComputedStyle(w.querySelector(sel))[prop]); const win = w.querySelector('.ss-window').getBoundingClientRect(); return { win: `${Math.round(win.width)}x${Math.round(win.height)}`, name: px('.fl-info h2'), dot: Math.round(w.querySelector('.fl-dot:not(.on)').getBoundingClientRect().width), tray: Math.round(w.querySelector('.fl-dock').getBoundingClientRect().height), dots: w.querySelectorAll('.fl-dot').length, chair: Math.round(w.querySelector('.st-table').getBoundingClientRect().height), btn: Math.round(w.querySelector('.fl-btn').getBoundingClientRect().height) } }, W)
  const asOpened = await sized()
  const drag = async (dx, dy) => { const g = await p.locator(`${W} .wf__grip[data-edge="se"]`).boundingBox(); const x = g.x + g.width / 2; const y = g.y + g.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2, { steps: 3 }); await p.mouse.move(x + dx, y + dy, { steps: 3 }); await p.mouse.up(); await p.waitForTimeout(700) }
  await drag(-200, -100)
  const smaller = await sized()
  check('the window opens with the color’s name at 34, dots of 36 in a tray 70 tall, and the chair 470 tall', asOpened.win === '1100x720' && asOpened.name === 34 && asOpened.dot === 36 && asOpened.tray === 70 && asOpened.chair === 470 && asOpened.btn === 50, JSON.stringify(asOpened))
  // (the dots are drawn as large as lets all of them in: of the three sizes they come in, the largest in the window as
  // it opens, and the next one down in the smaller window, where the eleven colors this visit has put on the tray and
  // the way to the rest would not all go in beside a button that says "Learn More", which is wider than "Buy" was)
  check('dragged smaller, its type and its tray are smaller with it, the dots a size down so that every color on the tray is still on it (the chair keeps the height it has room for)', smaller.win === '900x620' && smaller.name < 29 && smaller.name > 26 && smaller.dot === 25 && smaller.dots === asOpened.dots && asOpened.dots === 12 && smaller.tray < 60 && smaller.btn < 44 && smaller.chair >= 440, JSON.stringify(smaller))
  await drag(200, 100)
  check('and dragged back, they are as they were', JSON.stringify(await sized()) === JSON.stringify(asOpened), JSON.stringify(await sized()))

  // ---- closed and opened again, it is on the color selector; and the next visit keeps the color for the Dock
  await p.locator(`${W} button[aria-label^="Close"]`).click()
  await p.waitForTimeout(600)
  await p.click('.dock [data-dock-app="workspace"]')
  await p.waitForSelector(`${W}[data-open] .fl-slab`, { timeout: 15000 })
  await p.waitForTimeout(500)
  check('opened again, it is on the color selector, not where it was left', (await studio()).view === 'first', (await studio()).view)
  await p.reload({ waitUntil: 'load' })
  await p.waitForTimeout(1800)
  const kept = await p.evaluate(() => document.querySelector('.dock [data-dock-app="workspace"] svg stop:last-child')?.getAttribute('stop-color'))
  check('on the next visit the Dock’s icon is still in the color picked (Alexandrite: its shifting colors, the last of them here)', kept === '#b47e62', String(kept))
  await p.click('.dock [data-dock-app="myvip"]')
  // (what is theirs is behind My VIP's cog since its window became a store itself: Dom, 1 Dec; myvip.cjs)
  await p.waitForSelector('.wf[data-app="myvip"][data-open] .mv-cog, .wf[data-app="myvip"][data-open] .storeback', { timeout: 20000 })
  if (await p.locator('.wf[data-app="myvip"] .mv-cog').count()) await p.click('.wf[data-app="myvip"] .mv-cog')
  await p.waitForSelector('.wf[data-app="myvip"][data-open] iframe.storewin__frame', { timeout: 20000 })
  const v = p.frameLocator('.wf[data-app="myvip"] iframe.storewin__frame')
  await v.locator('.mc').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(600)
  const mine = (await v.locator('body').innerText()).replace(/\s*\n\s*/g, ' | ')
  check('the chair is in .VIP, among their purchases at what was paid for it, and nothing there says it earned anything: no points awarded, and no balance', /Purchase history \| Workspace, Championship Green \| [^|]+ \| Ordered \| \$1,170 \|/.test(mine) && !/Awarded|Balance|points?\b|\bpts\b|\+200/i.test(mine), mine.slice(mine.indexOf('Purchase history'), mine.indexOf('Purchase history') + 420))
  // ---- loaded again, the studio's tray is the eight: what was added to it on the last visit is not on it (Dom, 27 Nov)
  await p.click('.dock [data-dock-app="workspace"]')
  await p.waitForSelector(`${W}[data-open] .fl-slab`, { timeout: 15000 })
  await p.waitForTimeout(500)
  await p.locator(`${W} .fl-slab`).nth(1).click()
  await p.waitForSelector(`${W} .fl-dock .fl-dot`, { timeout: 15000 })
  await p.waitForTimeout(900)
  const again = await p.evaluate((W) => [...document.querySelectorAll(`${W} .fl-dot`)].map((x) => x.getAttribute('aria-label')).join(' | '), W)
  check('loaded again, a color picked from the eight opens the studio on the eight: the colors added last visit are in the grid, not on the tray', again === 'Matte Leather | Scuderia Red | Solar Orange | Alexandrite | Illusion Blue | Supersonic | Pearl Lavender | Mantis Green | More colors' && (await p.evaluate(() => window.localStorage.getItem('shrug:workspace.bar.v1'))) === null, again)
  await p.locator(`${W} button[aria-label^="Close"]`).click()
  await p.waitForTimeout(600)
  check('nothing went wrong on the way (after the reload)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- the push (Niv, 27 Nov): on a desk that is not asked to keep still, the chair's photographs come in by
  // themselves after it has been looked at a while, each pushing the last off, until a picture is picked
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'empty' })
  p = t.page
  await p.waitForSelector('.dock [data-dock-app="workspace"]', { timeout: 20000 })
  await p.click('.dock [data-dock-app="workspace"]')
  await p.waitForSelector(`${W}[data-open] .fl-slab`, { timeout: 15000 })
  await p.waitForTimeout(600)
  await p.locator(`${W} .fl-slab`).nth(2).click()
  await p.waitForSelector(`${W} .fl.st`, { timeout: 8000 })
  const onStage = () => p.evaluate((W) => ({ on: document.querySelector(`${W} .st-shot[aria-pressed="true"]`)?.getAttribute('aria-label') ?? null, photo: document.querySelector(`${W} .fl`).hasAttribute('data-photo'), next: document.querySelector(`${W} .st-shot[data-next]`)?.getAttribute('aria-label') ?? null, ready: [...document.querySelectorAll(`${W} .st-photo[data-ahead] .st-photo__pic`)].every((i) => i.complete && i.naturalWidth > 0), layers: [...document.querySelectorAll(`${W} .st-photo`)].map((l) => (l.dataset.enter ? `in ${l.dataset.enter}` : l.dataset.leave ? `out ${l.dataset.leave}` : l.hasAttribute('data-ahead') ? 'ahead' : 'on')).join(' | ') }), W)
  await p.waitForTimeout(3000)
  let stageNow = await onStage()
  check('to begin with it is the chair in 3D, with its first photograph marked as the one that comes next and held ready, out of sight', stageNow.on === 'The chair in 3D' && !stageNow.photo && stageNow.next === 'Photograph 1 of 4' && stageNow.layers === 'ahead' && stageNow.ready, JSON.stringify(stageNow))
  await p.waitForSelector(`${W} .st-photo[data-enter]`, { timeout: 12000 })
  stageNow = await onStage()
  const moving = await p.evaluate((W) => { const l = document.querySelector(`${W} .st-photo[data-enter]`); const win = document.querySelector(`${W} .ss-window`).getBoundingClientRect(); return { left: Math.round(l.getBoundingClientRect().left - win.left), chair: getComputedStyle(document.querySelector(`${W} .st-table`)).visibility } }, W)
  check('after a while its first photograph pushes in from the right, over the chair, which is still there under it as it comes', stageNow.on === 'Photograph 1 of 4' && /^in 1/.test(stageNow.layers) && !stageNow.photo && moving.left > 0 && moving.chair === 'visible', JSON.stringify({ stageNow, moving }))
  await p.waitForTimeout(1100)
  stageNow = await onStage()
  check('it fills the window, and the next is marked in its turn', stageNow.on === 'Photograph 1 of 4' && stageNow.photo && stageNow.next === 'Photograph 2 of 4' && /^on/.test(stageNow.layers), JSON.stringify(stageNow))
  await p.waitForFunction((W) => document.querySelector(`${W} .st-shot[aria-pressed="true"]`)?.getAttribute('aria-label') === 'Photograph 2 of 4', W, { timeout: 9000 }).catch(() => {})
  stageNow = await onStage()
  check('and the next pushes that one off, the two going as one', stageNow.on === 'Photograph 2 of 4' && /out 1/.test(stageNow.layers) && /in 1/.test(stageNow.layers), JSON.stringify(stageNow))
  await p.waitForTimeout(900)
  await p.locator(`${W} .st-shot[aria-label="The chair in 3D"]`).click()
  await p.waitForTimeout(11000)
  stageNow = await onStage()
  check('a picture picked, nothing comes in by itself again: the chair, asked for, is still there a long while after', stageNow.on === 'The chair in 3D' && !stageNow.photo && stageNow.next === null && stageNow.layers === '', JSON.stringify(stageNow))
  check('nothing went wrong on the way (the push)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- the page a chair is bought on has one picture, the landscape (Dom, 30 Nov: "Remove the portrait second
  //      photo from every single colourway in the checkout page within the WS app. So just one image - the
  //      landscape one"). Scuderia Red had its upright after it; Smurf and Dazzling Pink have the landscapes
  //      Dom sent that day (Dazzling Pink had three upright studio shots, and no landscape of its own)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  const bought = {}
  const landed = {}
  const NAMED = { 'scuderia-red': 'Scuderia Red', smurf: 'Smurf', 'dazzling-pink': 'Dazzling Pink' }
  for (const color of ['scuderia-red', 'smurf', 'dazzling-pink']) {
    // (by the address the desk has for that chair, which is what a link of the store's pages carries and where
    // one opened in a tab of its own lands: Workspace, on the page the chair is bought on. The page by itself,
    // /vip/store/?k=chairs&p=…, was looked at here until 1 Dec; opened so it goes to this address)
    await p.goto(`${BASE}vip/store/?k=chairs&p=chair-${color}`)
    await p.waitForSelector(`${W}[data-open] .wx-buy iframe`, { timeout: 30000 })
    const page = p.frameLocator(`${W} .wx-buy iframe`)
    await page.locator('.ui-media-pic').first().waitFor({ timeout: 20000 })
    await page.locator('.ui-media-pic').first().evaluate((img) => img.complete || new Promise((done) => { img.addEventListener('load', done, { once: true }); setTimeout(done, 8000) }))
    await p.waitForTimeout(600)
    landed[color] = { at: await p.evaluate(() => location.pathname + location.search), front: await p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app ?? null), frame: (await inFrame()).search, back: (await studio()).back }
    bought[color] = await page.locator('body').evaluate(() => { const pics = [...document.querySelectorAll('.ui-media .ui-media-pic')]; const img = pics[0]; return { says: document.querySelector('.ui-col').innerText.replace(/\s*\n\s*/g, ' | '), pictures: pics.length, dots: document.querySelectorAll('.ui-dots button').length, arrows: document.querySelectorAll('.ui-media [aria-label="Next picture"], .ui-media [aria-label="Previous picture"]').length, src: img.currentSrc.split('/').slice(-3).join('/'), wide: img.naturalWidth > img.naturalHeight, loaded: img.naturalWidth >= 200, fit: getComputedStyle(img).objectFit } })
  }
  const alone = (color) => { const b = bought[color]; return b.pictures === 1 && b.dots === 0 && b.arrows === 0 && new RegExp(`^${color}/lead/landscape(-[sm]\\.webp|\\.jpg)$`).test(b.src) && b.wide && b.loaded && b.fit === 'cover' }
  check('the page a chair is bought on has one picture and no more, its landscape, filling its panel: Scuderia Red (which had its upright after it), Smurf and Dazzling Pink (whose landscapes are the ones Dom sent on 30 Nov)', ['scuderia-red', 'smurf', 'dazzling-pink'].every(alone), JSON.stringify(Object.fromEntries(Object.entries(bought).map(([color, b]) => [color, { ...b, says: undefined }]))))
  // (Dom, 1 Dec: a store's page opened in a window of its own "shows an old version of the product". It lands on the desk now)
  check('the address of a chair’s page in the frame, opened by itself, lands on the desk with Workspace in front on the page that chair is bought on, in that chair’s color with the way back to its studio; the desk’s address names the chair', ['scuderia-red', 'smurf', 'dazzling-pink'].every((color) => landed[color].at === `/?open=workspace&at=chair-${color}` && landed[color].front === 'workspace' && landed[color].frame === `?k=chairs&p=chair-${color}` && landed[color].back === `Back to ${NAMED[color]}`), JSON.stringify(landed))
  // (nobody is logged in here: the page is a visitor's)
  check('there too a visitor is shown what each of them costs someone who is not logged in, $1,300, of the eight and of the sixteen alike, with the way to the VIP price and the small button', ['scuderia-red', 'smurf', 'dazzling-pink'].every((color) => /\| Price \| \$1,300 \| Shipping \| \$70 \| Total \| \$1,370 \| Members pay less\. Log in for the VIP price \| \$1,370 · [^|]+ \| Buy$/.test(bought[color].says) && !/\| MSRP \||\| VIP price \||enquire|1,100/i.test(bought[color].says)), JSON.stringify(Object.fromEntries(Object.entries(bought).map(([color, b]) => [color, b.says]))))
  await t.ctx.close()

  // ---- a visitor buys a chair (Dom, 1 Dec): at its MSRP, which for Matte Leather is $1,200. The payment makes
  //      their account, as with anything a visitor buys, and from then on a chair is at the VIP price for them
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await p.click('.dock [data-dock-app="workspace"]')
  await p.waitForSelector(`${W}[data-open] .fl-slab`, { timeout: 15000 })
  await p.waitForTimeout(600)
  await p.locator(`${W} .fl-slab`).first().click()
  await p.waitForSelector(`${W} .fl.st`, { timeout: 8000 })
  await p.waitForTimeout(2000)
  // (the button and the name and tags are as large as the window makes them: they are level in a smaller window too)
  const levelOpened = await level()
  await drag(-200, -100)
  const levelSmaller = await level()
  await drag(200, 100)
  check('in a window dragged smaller, where the button, the name and the tags are all smaller, the button is still level with them: their middles within 1px', levelOpened.name === 'Matte Leather' && levelOpened.off <= 1 && levelSmaller.off <= 1 && levelSmaller.tall < levelOpened.tall, JSON.stringify({ levelOpened, levelSmaller }))
  await p.locator(`${W} .fl-btn`).click()
  const g = p.frameLocator(`${W} .wx-buy iframe`)
  await g.locator('.ui-col .ui-btn').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(900)
  let seen = await page()
  let foot = await ownRow(g)
  check('Matte Leather, to a visitor, is $1,200, its MSRP: $70 to send it, $1,270 in all, said again at the foot beside the small button, with the way to the VIP price over it', /^Matte Leather \|.*\| Price \| \$1,200 \| Shipping \| \$70 \| Total \| \$1,270 \| Members pay less\. Log in for the VIP price \| \$1,270 · Available now \| Buy$/.test(seen.col) && foot.says === '$1,270 · Available now' && foot.button === 'Buy' && small(foot) && !/1,000|1,050|\| MSRP \||\| VIP price \|/.test(seen.col), seen.col)
  await g.locator('.ui-own .ui-btn').click()
  await g.locator('.pay-ways .ui-btn', { hasText: /^Pay with card$/ }).waitFor({ timeout: 20000 })
  await p.waitForTimeout(900)
  const asks = { ...(await checkoutOf(g)), ...(await askedFirst(g)) }
  check('its checkout asks a visitor their name, with their email beside it, before the sum; then the two ways to pay', asks.parts === 'heading > name and email > the sum > code > Pay with Apple Pay > Pay with card' && asks.down && asks.beside === true, JSON.stringify({ parts: asks.parts, beside: asks.beside }))
  await g.locator('.ui-pair input').first().fill('Casey Morgan')
  await g.locator('input.ui-in[type=email]').fill('casey@example.test')
  // (who the parcel is for is the name they gave at the head, until the address is given one of its own)
  await A.byCard(g)
  const forWhom = await g.locator('.co-addr input[name="name"]').inputValue()
  await A.address(g, { name: forWhom })
  await A.card(g)
  await p.waitForTimeout(600)
  const toPay = (await g.locator('.pay-go').innerText()).trim()
  await g.locator('.pay-go').click()
  await g.locator('.ui-check').waitFor({ timeout: 20000 })
  await p.waitForTimeout(1500)
  seen = await page()
  const deskBar = (await p.locator('.menubar__login').innerText()).replace(/\s+/g, ' ').trim()
  check('a visitor pays the MSRP and nothing less: the card’s button says $1,270, and the receipt says it was paid, for Matte Leather, and where it is going, under the name they gave at checkout’s head', forWhom === 'Casey Morgan' && toPay === 'Pay $1,270' && /^It’s yours\./.test(seen.col) && /Item \| Matte Leather \| Paid \| \$1,270 \| Ship to \| Casey Morgan/.test(seen.col), JSON.stringify({ toPay, col: seen.col.slice(0, 400) }))
  check('the payment makes their account, as with anything a visitor buys: the page says so and asks for a number, and the desk knows them by the name they gave; the account begins with no points and the chair awards none, so nothing is said of any and the bar has no balance', !/earned|points?\b|\bpts\b/i.test(seen.col) && /You have an account now\./.test(seen.col) && /casey@example\.test/.test(seen.col) && /Casey/.test(deskBar) && (await studio()).wallet === null, JSON.stringify({ deskBar, wallet: (await studio()).wallet, col: seen.col.slice(-260) }))
  await g.locator('.ui-link, button', { hasText: 'Not now' }).first().click()
  await p.waitForTimeout(700)
  await g.locator('.ui-rail a', { hasText: 'Scuderia Red' }).first().click()
  await g.locator('.ui-col h1', { hasText: 'Scuderia Red' }).waitFor({ timeout: 20000 })
  await p.waitForTimeout(900)
  seen = await page()
  check('with an account, the next chair they look at is at the VIP price: $1,300 struck over $1,100, $1,170 with the shipping, nothing taken off for points, and nothing asking them to log in', /\| MSRP \| \$1,300 \| VIP price \| \$1,100 \| Shipping \| \$70 \| Total \| \$1,170 \| \$1,170 · Available now \| Buy$/.test(seen.col) && !/points?\b|\bpts\b/i.test(seen.col) && (await g.locator('.ui-vip').count()) === 0, seen.col)
  await p.click('.dock [data-dock-app="myvip"]')
  // (what is theirs is behind My VIP's cog since its window became a store itself: Dom, 1 Dec; myvip.cjs)
  await p.waitForSelector('.wf[data-app="myvip"][data-open] .mv-cog, .wf[data-app="myvip"][data-open] .storeback', { timeout: 20000 })
  if (await p.locator('.wf[data-app="myvip"] .mv-cog').count()) await p.click('.wf[data-app="myvip"] .mv-cog')
  await p.waitForSelector('.wf[data-app="myvip"][data-open] iframe.storewin__frame', { timeout: 20000 })
  const theirs = p.frameLocator('.wf[data-app="myvip"] iframe.storewin__frame')
  await theirs.locator('.mc').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(700)
  const had = (await theirs.locator('body').innerText()).replace(/\s*\n\s*/g, ' | ')
  check('the chair is in their .VIP at what they paid, $1,270, with the address they gave, and nothing of points awarded or a balance', /Purchase history \| Workspace, Matte Leather \| [^|]+ \| [^|]+ \| \$1,270 \|/.test(had) && !/Awarded|Balance|points?\b|\bpts\b|\+200/i.test(had) && /1 Example St/.test(had), had.slice(had.indexOf('Purchase history'), had.indexOf('Purchase history') + 300))
  check('nothing went wrong on the way (a visitor buys a chair)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
