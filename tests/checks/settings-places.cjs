// Public Apps and Hidden Apps (Dom, 7 Dec: "Separate apps in the left side section by Public Apps + Hidden Apps, with
// anything that's not currently on the desktop added to the Hidden Apps section. Niv and team users should be able
// to drag/drop apps in and out of this folder at will, which will change the category that the apps end up in.
// Write should be on the desktop." And: "If I drag an app into Apps currently, it bugs and lays on top of the app
// above it."). Where an app's icon is, out (in the Dock or on the desktop) or in Apps, is what Shrug's team sets in
// Settings, for everybody: src/os/settings.ts (`placeOf`), store/shared/settings.ts (Place), src/os/layout.ts.
//
// Held here: Settings' sidebar lists the apps in the two parts, as they come (Write is out); a row dragged from one
// part to the other moves the app, at once on the desk of whoever moved it and nowhere else until it is saved; an
// app's own pane has the same choice as a pop-up; Save keeps it and History says it, and Put Back stages the
// reverse; what is saved is everybody's desk; an Editor may move an app too; on the desk, an app's icon let go of on
// Apps goes into Apps for one of the team and goes back where it was for anyone else; one of the team carries an app
// out of Apps' panel onto the desk; and an icon let go of on another that stands somewhere of its own is put beside
// it, never on it. Moved into Apps or out of it on the desk, Settings is not opened (Dom, 8 Dec: "If I drag something
// out of the Apps folder it shouldn't force load settings"): the desk says so once, in the corner where a notification
// lands, and pressed, that opens Settings with the move waiting; and no other icon on the desk moves for it.
//   node settings-places.cjs http://127.0.0.1:4306/
const A = require('./lib.cjs')
const path = require('path')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = '.wf[data-app="admin"]'
/** Where the demo keeps what was saved (src/os/settings.ts). */
const KEPT = 'shrug:settings.v1'
const TEAM = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }
const MEMBER = { email: 'member@example.com', name: 'Morgan Member', phone: '4155550162' }
const EDITOR = { email: 'team.editor@example.com', name: 'Eddie Editor', phone: '4155550165' }
const PUBLIC = 'Portfolio | Group Chat | Notes | Mail | WS | Own | Read | .VIP | Accredited Investors Only | Wallpapers | Photo Booth | YouTube | Netflix | Figma | Chromatic | Hall of Fame | Write'
const HIDDEN = 'QuickTime Player | Updates | Weather | Investor Portal | Case Studies | Notepad | Song'
const AXE = (() => {
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()

;(async () => {
  const browser = await A.launch()
  const kept = (p) => p.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEPT)
  const logIn = async (p, who) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account input[type=email]').fill(who.email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(who.phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    if (who.name) await p.keyboard.type(who.name)
    await p.locator('.account__go').click(); await p.waitForTimeout(1300)
  }
  const fromSheet = async (p) => {
    await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
    await p.locator('.account__row', { hasText: 'Open Settings' }).click()
    await p.waitForSelector(`${W}[data-open] [data-sets-pane="apps"]`, { timeout: 15000 })
    await p.waitForTimeout(900)
  }
  /** The sidebar's two parts: each one's heading, and its apps by name, in order. */
  const parts = (p) => p.evaluate((W) => Object.fromEntries([...document.querySelectorAll(`${W} [data-sets-part]`)].map((part) => [part.dataset.setsPart, { head: part.querySelector('.side-label').textContent.trim(), apps: [...part.querySelectorAll('[data-sets-go] .side-item__name')].map((el) => el.textContent.trim()).join(' | ') }])), W)
  /** The Apps pane's two boxes, in the same way. */
  const boxes = (p) => p.evaluate((W) => Object.fromEntries([...document.querySelectorAll(`${W} [data-sets-pane="apps"] [data-sets-placed]`)].map((box) => [box.dataset.setsPlaced, [...box.querySelectorAll('[data-sets-app] .sets-row__name')].map((el) => el.textContent.trim()).join(' | ')])), W)
  /** What is out on the desk and in the Dock, by id. */
  const out = (p) => p.evaluate(() => ({ desk: [...document.querySelectorAll('.desk [data-desk], .desk-free [data-desk]')].map((el) => el.dataset.desk), dock: [...document.querySelectorAll('.dock [data-dock-app]')].map((el) => el.dataset.dockApp) }))
  /** What Apps holds, by id: its panel is let down, read, and put away. */
  const inApps = async (p) => {
    await A.apps(p)
    const ids = await p.evaluate(() => [...document.querySelectorAll('.appsp__panel .appsp__app')].map((el) => el.dataset.apps))
    await A.appsAway(p); await p.waitForTimeout(250)
    return ids
  }
  const unsavedBar = (p) => p.evaluate((W) => { const bar = document.querySelector(`${W} [data-sets-unsaved]`); return bar ? `${bar.querySelector('.sets-unsaved__says').textContent.trim()} [${[...bar.querySelectorAll('button')].map((b) => b.textContent.trim()).join(' | ')}]` : null }, W)
  const history = (p) => p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-pane="history"] [data-sets-change]`)].map((row) => `${row.querySelector('.sets-change__what').textContent.trim()} / ${row.querySelector('.sets-change__who').textContent.trim().replace(/ · .*$/, '')} / ${row.querySelector('button').disabled ? 'no' : 'Put Back'}`), W)
  const pane = async (p, id) => { await p.locator(`${W} [data-sets-go="${id}"]`).click(); await p.waitForTimeout(400) }
  const axe = async (p) => {
    await p.addScriptTag({ path: AXE }).catch(() => {})
    return p.evaluate(async (W) => { const r = await window.axe.run(document.querySelector(W), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((node) => node.target.join(' ')).join(' ; ')}`) }, W)
  }
  /** An icon's box on the desk. */
  const boxOf = (p, id) => p.evaluate((id) => { const r = document.querySelector(`[data-desk="${id}"]`)?.getBoundingClientRect(); return r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null }, id)
  /** An icon on the desk carried by the mouse to a point, and let go of there. */
  const carry = async (p, from, x, y) => {
    const b = await p.locator(from).first().boundingBox()
    const c = { x: b.x + b.width / 2, y: b.y + b.height / 2 }
    await p.mouse.move(c.x, c.y)
    await p.mouse.down()
    await p.mouse.move(c.x + 10, c.y + 10, { steps: 3 })
    await p.mouse.move(x, y, { steps: 14 })
    await p.waitForTimeout(150)
    await p.mouse.up()
    await p.waitForTimeout(700)
  }
  const middle = async (p, sel) => { const b = await p.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
  /** The other icons on the desk that one lies on, by id. */
  const liesOn = (p, id) => p.evaluate((id) => { const me = document.querySelector(`[data-desk="${id}"]`)?.getBoundingClientRect(); if (!me) return ['(not on the desk)']; return [...document.querySelectorAll('.desk [data-desk], .desk-free [data-desk]')].filter((el) => el.dataset.desk !== id).filter((el) => { const r = el.getBoundingClientRect(); return me.left < r.right && me.right > r.left && me.top < r.bottom && me.bottom > r.top }).map((el) => el.dataset.desk) }, id)
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  /** Every icon on the desk, by id: where it is drawn. */
  const spots = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.desk [data-desk], .desk-free [data-desk]')].map((el) => { const r = el.getBoundingClientRect(); return [el.dataset.desk, [Math.round(r.left), Math.round(r.top)]] })))
  /** The icons that are somewhere else than they were, but for the ones named. */
  const shifted = (was, now, ...but) => Object.keys(was).filter((id) => !but.includes(id) && id in now && !same(was[id], now[id])).map((id) => `${id} ${was[id]} -> ${now[id]}`)
  /** What the desk says in its corner of a move into Apps or out of it. */
  const note = (p) => p.evaluate(() => { const n = document.querySelector('.desk-note[data-moved]'); if (!n) return null; const b = n.querySelector('b').textContent; return `${n.dataset.moved}: ${b} | ${n.querySelector('[role="status"]').textContent.slice(b.length).trim()}` })
  const posted = (p) => {
    const seen = []
    p.on('request', (r) => (r.method() !== 'GET' || /\/api\//.test(new URL(r.url()).pathname)) && seen.push(`${r.method()} ${r.url().slice(0, 90)}`))
    return seen
  }

  // ---- As it comes: a visitor's desk, and what Apps holds
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1500)
  let desk = await out(p)
  let held = await inApps(p)
  check('as it comes, Write is out on the desktop, at the foot of the line down the right', desk.desk.includes('write') && !desk.dock.includes('write') && same(desk.desk.slice(0, 7), ['investors', 'portfolio', 'wallpapers', 'youtube', 'netflix', 'figma', 'write']), JSON.stringify(desk.desk))
  check('…and Apps holds the seven that come in it and the one-pager, and not Write', same([...held].sort(), ['notepad', 'one-pager', 'portal', 'quicktime', 'spotify', 'terminal', 'updates', 'weather']), JSON.stringify(held))
  // (someone who is not of the team lets Write go on Apps: it is not theirs to put there)
  let apps = await middle(p, '[data-desk="apps"] .desk__icon')
  const before = await boxOf(p, 'write')
  await carry(p, '[data-desk="write"] .desk__icon', apps.x, apps.y)
  let after = await boxOf(p, 'write')
  check('a visitor lets Write go on Apps: it goes back where it was, and lies on nothing', !!after && Math.abs(after.x - before.x) < 2 && Math.abs(after.y - before.y) < 2 && (await liesOn(p, 'write')).length === 0 && !(await inApps(p)).includes('write'), JSON.stringify({ before, after }))
  // (and lets YouTube go on Hall of Fame, which stands up the left: it is put beside it)
  const hall = await middle(p, '[data-desk="halloffame"] .desk__icon')
  await carry(p, '[data-desk="youtube"] .desk__icon', hall.x, hall.y)
  let on = await liesOn(p, 'youtube')
  after = await boxOf(p, 'youtube')
  check('an icon let go of on one that stands somewhere of its own is put beside it, on nothing', on.length === 0 && !!after && Math.hypot(after.x + after.w / 2 - hall.x, after.y + after.h / 2 - hall.y) < 260, JSON.stringify({ on, after, hall }))
  // (and low, by Apps, where it used to be kept up off the Dock and onto whatever was there)
  await carry(p, '[data-desk="netflix"] .desk__icon', apps.x + 6, apps.y - 70)
  on = await liesOn(p, 'netflix')
  check('…and one let go of just over Apps lies on neither Apps nor the icon above it', on.length === 0, JSON.stringify({ on, at: await boxOf(p, 'netflix') }))
  check('a visitor: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ---- The team: Settings' two parts
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  const sent = posted(p)
  await logIn(p, TEAM)
  await fromSheet(p)
  let two = await parts(p)
  check('Settings’ sidebar lists the apps in two parts, Public Apps and Hidden Apps, each with how many', two.desk?.head === 'Public Apps17' && two.apps?.head === 'Hidden Apps7', JSON.stringify([two.desk?.head, two.apps?.head]))
  check('…Public Apps are those in the Dock or on the desktop, Write among them; Hidden Apps those in Apps', two.desk.apps === PUBLIC && two.apps.apps === HIDDEN, JSON.stringify(two))
  let box = await boxes(p)
  check('…and the Apps pane has the same two, each app with who sees it', box.desk === PUBLIC && box.apps === HIDDEN && (await p.locator(`${W} [data-sets-pane="apps"] select[data-sees]`).count()) === 24, JSON.stringify(box))
  check('the window with its two parts passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))

  // (a row dragged from Hidden Apps to Public Apps)
  // (let go of on the last row under Public Apps, which is in view with it: a list that scrolls under a held mouse would have another row dragged)
  await p.locator(`${W} [data-sets-go="weather"]`).scrollIntoViewIfNeeded()
  await p.locator(`${W} [data-sets-go="weather"]`).dragTo(p.locator(`${W} [data-sets-part="desk"] [data-sets-go="write"]`)); await p.waitForTimeout(600)
  two = await parts(p)
  desk = await out(p)
  check('Weather’s row dragged to Public Apps is under Public Apps, and marked as changed', two.desk.apps === `${PUBLIC} | Weather` && !two.apps.apps.includes('Weather') && two.desk.head === 'Public Apps18' && (await p.locator(`${W} [data-sets-go="weather"][data-sets-drafted]`).count()) === 1, JSON.stringify(two))
  check('…at once Weather is out on the desktop, after Write, and no longer in Apps', desk.desk.includes('weather') && desk.desk.indexOf('weather') === desk.desk.indexOf('write') + 1 && !(await inApps(p)).includes('weather'), JSON.stringify(desk.desk))
  check('…it is one change not saved, kept nowhere and sent nowhere', (await unsavedBar(p)) === '1 change not saved [Discard | Save]' && (await kept(p)) === null && sent.length === 0, JSON.stringify({ bar: await unsavedBar(p), sent }))
  // (an app's own pane: the same choice as a pop-up)
  await pane(p, 'halloffame')
  const pop = await p.evaluate((W) => { const el = document.querySelector(`${W} [data-sets-pane="halloffame"] select[data-place="halloffame"]`); return el ? { label: el.getAttribute('aria-label'), value: el.value, choices: [...el.options].map((o) => o.textContent.trim()), disabled: el.disabled } : null }, W)
  check('an app’s own pane says where it is, as a pop-up of the two', pop?.label === 'Where Hall of Fame is' && pop.value === 'desk' && same(pop.choices, ['Public Apps', 'Hidden Apps']) && !pop.disabled, JSON.stringify(pop))
  await p.locator(`${W} select[data-place="halloffame"]`).selectOption('apps'); await p.waitForTimeout(500)
  two = await parts(p)
  desk = await out(p)
  held = await inApps(p)
  check('Hall of Fame set to Hidden Apps is under Hidden Apps, off the desktop and in Apps', two.apps.apps.includes('Hall of Fame') && !two.desk.apps.includes('Hall of Fame') && !desk.desk.includes('halloffame') && held.includes('halloffame'), JSON.stringify({ desk: desk.desk, held }))
  check('the app’s pane passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  check('…two changes are not saved', (await unsavedBar(p)) === '2 changes not saved [Discard | Save]')

  // ---- Save, and History
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(900)
  let stored = await kept(p)
  check('Save keeps where they are: only the two that are not where they come', (await unsavedBar(p)) === null && same(stored?.place, { halloffame: 'apps', weather: 'desk' }) && same(stored.sees, {}), JSON.stringify(stored?.place))
  check('…in the demo it is kept in the browser: nothing was sent anywhere', sent.length === 0, sent.join(' | '))
  await pane(p, 'history')
  let past = await history(p)
  check('History says each move in words, under who made it', same([...past].sort(), ['Hall of Fame Public Apps → Hidden Apps / Tess Team / Put Back', 'Weather Hidden Apps → Public Apps / Tess Team / Put Back']), JSON.stringify(past))
  check('History passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  await p.locator(`${W} [data-sets-pane="history"] [data-sets-change="halloffame"] button`).click(); await p.waitForTimeout(500)
  check('Put Back stages the reverse: Hall of Fame is out again, as one change not saved', (await out(p)).desk.includes('halloffame') && (await unsavedBar(p)) === '1 change not saved [Discard | Save]')
  await p.locator(`${W} [data-sets-discard]`).click(); await p.waitForTimeout(500)
  check('…and Discard forgets it', !(await out(p)).desk.includes('halloffame') && (await unsavedBar(p)) === null)

  // ---- On the desk: one of the team lets an app go on Apps, and carries one out of it
  apps = await middle(p, '[data-desk="apps"] .desk__icon')
  await p.locator(`${W} button[aria-label^="Close"]`).click(); await p.waitForTimeout(600)
  check('(Settings is shut, for the desk to be worked)', (await p.locator(`${W}[data-open]`).count()) === 0)
  let was = await spots(p)
  await carry(p, '[data-desk="write"] .desk__icon', apps.x, apps.y)
  let moved = shifted(was, await spots(p), 'write')
  const into = await note(p)
  desk = await out(p)
  held = await inApps(p)
  check('one of the team lets Write go on Apps: it is in Apps, and off the desktop, and no other icon on the desk has moved', !desk.desk.includes('write') && held.includes('write') && moved.length === 0, JSON.stringify({ desk: desk.desk, held, moved }))
  check('…Settings is not opened for it (Dom, 8 Dec): the desk says, once, in its corner, that it is in Apps for them until it is saved in Settings', (await p.locator(`${W}[data-open]`).count()) === 0 && into === 'write: Write is in Apps | Only for you for now. Save it in Settings to move it for everyone.', JSON.stringify({ into }))
  await p.locator('.desk-note[data-moved]').click()
  await p.waitForSelector(`${W}[data-open] [data-sets-unsaved]`, { timeout: 15000 }); await p.waitForTimeout(600)
  check('…pressed, the note opens Settings, with the move waiting to be saved', (await p.locator(`${W}[data-open]`).count()) === 1 && (await unsavedBar(p)) === '1 change not saved [Discard | Save]' && (await parts(p)).apps.apps.includes('Write') && (await note(p)) === null, JSON.stringify(await unsavedBar(p)))
  await p.locator(`${W} [data-sets-discard]`).click(); await p.waitForTimeout(500)
  check('…Discard puts it back out', (await out(p)).desk.includes('write'))
  // (out of Apps: Settings shut, its panel let down, Song pressed and carried out onto the desk)
  await p.locator(`${W} button[aria-label^="Close"]`).click(); await p.waitForTimeout(600)
  was = await spots(p)
  await A.apps(p)
  await p.waitForSelector('.appsp__panel .appsp__app[data-apps="spotify"]', { timeout: 8000 })
  await p.waitForTimeout(400)
  await carry(p, '.appsp__panel .appsp__app[data-apps="spotify"]', 520, 200)
  desk = await out(p)
  const song = await boxOf(p, 'spotify')
  moved = shifted(was, await spots(p), 'spotify')
  check('one of the team carries Song out of Apps: the panel goes, and Song is on the desktop where it was let go of, and no other icon on the desk has moved', (await p.locator('.appsp__panel').count()) === 0 && desk.desk.includes('spotify') && !!song && Math.abs(song.x + song.w / 2 - 520) < 60 && Math.abs(song.y + song.h / 2 - 200) < 60 && moved.length === 0, JSON.stringify({ song, desk: desk.desk, moved }))
  const outOf = await note(p)
  check('…Settings is not opened for it (Dom, 8 Dec: "If I drag something out of the Apps folder it shouldn’t force load settings"): the desk says, once, that it is out of Apps on their desk until it is saved in Settings', (await p.locator(`${W}[data-open]`).count()) === 0 && outOf === 'spotify: Song is out of Apps | On your desk for now. Save it in Settings to move it for everyone.', JSON.stringify({ outOf }))
  await p.waitForTimeout(7000)
  check('…the note goes by itself, and Settings stays shut', (await note(p)) === null && (await p.locator(`${W}[data-open]`).count()) === 0 && !!(await boxOf(p, 'spotify')))
  await fromSheet(p)
  check('…opened, Settings has it as a move waiting to be saved, under Public Apps', (await unsavedBar(p)) === '1 change not saved [Discard | Save]' && (await parts(p)).desk.apps.includes('Song'), JSON.stringify(await unsavedBar(p)))
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(900)
  stored = await kept(p)
  check('…and saved, it is kept with the rest', same(stored?.place, { halloffame: 'apps', weather: 'desk', spotify: 'desk' }), JSON.stringify(stored?.place))
  // (Dom, 9 Dec: "The notification should have an X to close". The desk's own notes have the X a message's has)
  await p.locator(`${W} button[aria-label^="Close"]`).click(); await p.waitForTimeout(600)
  await carry(p, '[data-desk="write"] .desk__icon', apps.x, apps.y)
  await p.waitForSelector('.desk-note[data-moved]', { timeout: 5000 })
  const x = p.locator('.desk-note-box .notify__close')
  await p.mouse.move(700, 500); await p.waitForTimeout(350)
  const xBefore = await x.evaluate((el) => getComputedStyle(el).opacity)
  await p.locator('.desk-note[data-moved]').hover(); await p.waitForTimeout(400)
  const xShown = await x.evaluate((el) => { const r = el.getBoundingClientRect(); const n = document.querySelector('.desk-note[data-moved]').getBoundingClientRect(); return { opacity: getComputedStyle(el).opacity, label: el.getAttribute('aria-label'), w: Math.round(r.width), corner: Math.abs(r.left + r.width / 2 - n.left) <= 8 && Math.abs(r.top + r.height / 2 - n.top) <= 8 } })
  await x.click(); await p.waitForTimeout(300)
  check('a note on the desk has an X to close it, as a message’s has: at its top left corner, there under the pointer; pressed, the note is gone at once, Settings is not opened, and the move stands', xBefore === '0' && xShown.opacity === '1' && xShown.label === 'Close' && xShown.w === 21 && xShown.corner && (await note(p)) === null && (await p.locator(`${W}[data-open]`).count()) === 0 && (await inApps(p)).includes('write'), JSON.stringify({ xBefore, xShown }))
  check('the team: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ---- Everybody's desk: a visitor, in a browser that has what was saved
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await t.ctx.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value) }, [KEPT, JSON.stringify(stored)])
  await p.goto(`${BASE}?still&empty`, { waitUntil: 'load', timeout: 90000 }); await p.waitForTimeout(1500)
  desk = await out(p)
  held = await inApps(p)
  check('a visitor’s desk has it as saved: Weather and Song out, Hall of Fame in Apps', desk.desk.includes('weather') && desk.desk.includes('spotify') && !desk.desk.includes('halloffame') && held.includes('halloffame') && !held.includes('weather') && !held.includes('spotify'), JSON.stringify({ desk: desk.desk, held }))
  // (a member carries nothing out of Apps: it opens what is pressed)
  await logIn(p, MEMBER)
  await A.apps(p)
  await p.waitForSelector('.appsp__panel .appsp__app[data-apps="halloffame"]', { timeout: 8000 })
  await p.waitForTimeout(400)
  await carry(p, '.appsp__panel .appsp__app[data-apps="halloffame"]', 520, 300)
  const tried = { desk: (await out(p)).desk, panel: await p.locator('.appsp__panel').count(), open: await p.evaluate(() => [...document.querySelectorAll('.wf[data-open]')].map((el) => el.dataset.app)), held: await inApps(p) }
  check('a member cannot carry an app out of Apps: it is not on the desktop, and is still in Apps', !tried.desk.includes('halloffame') && tried.held.includes('halloffame'), JSON.stringify(tried))
  await t.ctx.close()

  // ---- An Editor: who sees an app is not theirs, and where it is, is
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await t.ctx.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value) }, [KEPT, JSON.stringify(stored)])
  await p.goto(`${BASE}?still&empty`, { waitUntil: 'load', timeout: 90000 }); await p.waitForTimeout(1500)
  await logIn(p, EDITOR)
  await fromSheet(p)
  await pane(p, 'notepad')
  check('an Editor: who sees Notepad is not theirs to change, and where it is, is', (await p.locator(`${W} select[data-sees="notepad"]`).isDisabled()) && (await p.locator(`${W} select[data-place="notepad"]`).isEnabled()))
  await p.locator(`${W} select[data-place="notepad"]`).selectOption('desk'); await p.waitForTimeout(400)
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(900)
  stored = await kept(p)
  await pane(p, 'history')
  past = await history(p)
  check('…their move is saved, under their name', stored?.place?.notepad === 'desk' && past[0] === 'Notepad Hidden Apps → Public Apps / Eddie Editor / Put Back' && (await out(p)).desk.includes('notepad'), JSON.stringify({ place: stored?.place, past: past[0] }))
  check('an Editor: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
