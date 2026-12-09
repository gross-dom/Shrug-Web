// Settings (Dom's voice note of 4 Dec, and his answers of 5 Dec to the scope written from it): where Shrug's team
// sets what the site shows. This is its first part, the highest level he named: who sees each app ("I could
// choose to turn off the visibility of mod retro. I could choose to show visibility for photo booth, Hall of
// Fame, etc."). The window is src/apps/Settings.tsx; what is set, and the rule read from it, is
// src/os/settings.ts.
//
// Held here: Settings is Shrug's own (nowhere for a visitor or a member, and its addresses are turned away
// politely; `?open=settings` is still About Shrug); the team opens it from their account's sheet; it lists every
// app with who sees it; a change is drawn at once on the desk of whoever made it and is kept nowhere until it is
// saved ("As long as it can be previewed live, a save can publish"); Discard forgets it; View desk as shows the
// desk as each level would have it; Save keeps it and writes History, and Put Back stages the reverse; what is
// saved is what a visitor, a member, a listed member and an LP are then shown, each by their level, in the
// Dock, on the desk, in Apps, in the Go menu and by an app's address, and on the phone's Home Screen; a window
// open when its app is hidden is put away; nothing is sent anywhere; the window passes axe, light and dark, and
// is worked from the keyboard.
// Who sees an app is an Owner's to change (Dom, 5 Dec: two roles). One of the team who is not an Owner, an
// Editor, opens Settings and reads it, looks at the desk as each level has it, and changes nothing there.
// (This is the demo: what is saved is kept in the browser that saved it, and an Editor is an address that begins
// "team.editor". On the real site it is the server's to keep, and the server's to say who is an Owner:
// settings-live.cjs holds that, on a live build.)
//   node settings.cjs http://127.0.0.1:4306/
const A = require('./lib.cjs')
const path = require('path')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const WIN = (app) => `.wf[data-app="${app}"]`
const W = WIN('admin')
/** Where the demo keeps what was saved (src/os/settings.ts). */
const KEPT = 'shrug:settings.v1'
const TEAM = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }
const MEMBER = { email: 'member@example.com', name: 'Morgan Member', phone: '4155550162' }
const LISTED = { email: 'listed@ramp.com', name: 'Lee Listed', phone: '4155550163' }
const LP = { email: 'lp@example.com', name: null, phone: '4155550164' }
/** One of the team who is not an Owner: in the demo, an address that begins "team.editor" (os/account.ts). */
const EDITOR = { email: 'team.editor@example.com', name: 'Eddie Editor', phone: '4155550165' }
/** The apps Settings lists, in its order, by name: those that are out (in the Dock or on the desktop), and then
 *  those in Apps (settings-places.cjs has the moving of one from the one part to the other). */
const PUBLIC = 'Portfolio | Group Chat | Notes | Mail | WS | Own | Read | .VIP | Accredited Investors Only | Wallpapers | Photo Booth | YouTube | Netflix | Figma | Chromatic | Hall of Fame | Write'
const HIDDEN = 'QuickTime Player | Updates | Weather | Investor Portal | Case Studies | Notepad | Song'
const LISTS = `${PUBLIC} | ${HIDDEN}`
const OWN = 'Settings is Shrug’s own / It opens for Shrug’s team.'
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
  const sheetRows = async (p) => {
    await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
    const rows = await p.evaluate(() => [...document.querySelectorAll('.account__row')].map((r) => r.firstChild.textContent.trim()).join(' | '))
    await p.keyboard.press('Escape'); await p.waitForTimeout(300)
    return rows
  }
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
  /** Where Settings is on the desk for whoever is here. */
  const whereabouts = (p) =>
    p.evaluate((W) => ({
      desk: document.querySelectorAll('[data-desk="admin"]').length,
      dock: document.querySelectorAll('.dock [data-dock-app="admin"], .dock [data-dock-min="admin"]').length,
      apps: document.querySelectorAll('[data-bench="admin"], [data-apps="admin"]').length,
      rows: [...document.querySelectorAll('.account__row')].filter((el) => /settings/i.test(el.textContent)).length,
      open: !!document.querySelector(`${W}[data-open]`),
      drawn: document.querySelectorAll(`${W} [data-sets-pane], ${W} select`).length,
    }), W)
  const nowhere = (w) => w.desk === 0 && w.dock === 0 && w.apps === 0 && w.rows === 0 && !w.open && w.drawn === 0
  const note = (p, id) => p.evaluate((id) => document.querySelector(`[data-turned-away="${id}"] [role="status"]`)?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null, id)
  /** What is there for whoever is here: the Dock's apps, the desk's icons, the windows open. */
  const there = (p) => p.evaluate(() => ({ dock: [...document.querySelectorAll('.dock [data-dock-app]:not([data-guest])')].map((e) => e.dataset.dockApp), desk: [...document.querySelectorAll('[data-desk]')].map((e) => e.dataset.desk), open: [...document.querySelectorAll('.wf[data-open]')].map((e) => e.dataset.app) }))
  const has = (w, ...ids) => ids.every((id) => w.dock.includes(id) || w.desk.includes(id))
  const lacks = (w, ...ids) => ids.every((id) => !w.dock.includes(id) && !w.desk.includes(id))
  /** The names in the Go menu, and the menu put away again. */
  const goMenu = async (p) => {
    await p.locator('[data-menu-title="go"]').click(); await p.waitForTimeout(350)
    const names = await p.evaluate(() => [...document.querySelectorAll('[data-menu="go"] .menu__label')].map((el) => el.textContent.trim()))
    await p.keyboard.press('Escape'); await p.waitForTimeout(250)
    return names
  }
  const inApps = async (p, ...ids) => {
    await A.apps(p)
    const found = await p.evaluate((ids) => ids.filter((id) => document.querySelector(`.appsp__panel .appsp__app[data-apps="${id}"]`)), ids)
    await A.appsAway(p)
    return found
  }
  const unsavedBar = (p) => p.evaluate((W) => { const bar = document.querySelector(`${W} [data-sets-unsaved]`); return bar ? `${bar.querySelector('.sets-unsaved__says').textContent.trim()} [${[...bar.querySelectorAll('button')].map((b) => b.textContent.trim()).join(' | ')}]` : null }, W)
  const set = async (p, app, to) => { await p.locator(`${W} select[data-sees="${app}"]`).selectOption(to); await p.waitForTimeout(450) }
  const viewAs = async (p, as) => { await p.locator(`${W} select[data-sets-as]`).selectOption(as); await p.waitForTimeout(500) }
  const pane = async (p, id) => { await p.locator(`${W} [data-sets-go="${id}"]`).click(); await p.waitForTimeout(400) }
  const history = (p) => p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-pane="history"] [data-sets-change]`)].map((row) => `${row.querySelector('.sets-change__what').textContent.trim()} / ${row.querySelector('.sets-change__who').textContent.trim().replace(/ · .*$/, '')} / ${row.querySelector('button').disabled ? 'as it was' : 'Put Back'}`), W)
  const axe = async (p) => {
    await p.addScriptTag({ path: AXE }).catch(() => {})
    return p.evaluate(async (W) => { const r = await window.axe.run(document.querySelector(W), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((node) => node.target.join(' ')).join(' ; ')}`) }, W)
  }
  /** Everything a page asked of anywhere that was not just reading the site's own files. */
  const posted = (p) => {
    const seen = []
    p.on('request', (r) => (r.method() !== 'GET' || /\/api\//.test(new URL(r.url()).pathname)) && seen.push(`${r.method()} ${r.url().slice(0, 90)}`))
    return seen
  }
  /** A browser that has this saved in it already, as one Shrug's team saved in would. */
  const withSaved = async (device, sees, query = 'still&empty') => {
    const t = await A.open(browser, { device, base: BASE, goto: false })
    await t.ctx.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value) }, [KEPT, JSON.stringify({ sees, history: [] })])
    await t.page.goto(`${BASE}?${query}`, { waitUntil: 'load', timeout: 90000 })
    await t.page.waitForTimeout(1800)
    return t
  }

  // ======== a visitor
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1800)
  let where = await whereabouts(p)
  check('a visitor: Settings is nowhere to be found: no icon on the desk, none in the Dock, none in Apps, and its window is shut and empty', nowhere(where), JSON.stringify(where))
  const first = await there(p)
  check('a visitor: with nothing set, every app is where it always was: the Dock’s eight, the desk’s icons and the art’s widget', (await p.locator('button.aw').count()) === 1 && A.DOCK_IDS.every((id) => first.dock.includes(id)) && ['modretro', 'photobooth', 'halloffame', 'youtube', 'netflix', 'investors', 'wallpapers', 'apps'].every((id) => first.desk.includes(id)) && (await kept(p)) === null, JSON.stringify(first))
  for (const address of ['team-settings', 'admin']) {
    await p.goto(`${BASE}?still&empty&open=${address}`, { waitUntil: 'load' }); await p.waitForTimeout(2600)
    where = await whereabouts(p)
    const said = await note(p, 'admin')
    check(`a visitor: asked for by its address (?open=${address}), it does not open, and a note says whose it is, politely; Log In is not let down and nothing opens in its place`, nowhere(where) && said === OWN && (await p.locator('.account').count()) === 0 && (await p.locator('.wf[data-open]').count()) === 0, JSON.stringify({ where, said }))
  }
  await p.goto(`${BASE}?still&empty&open=settings`, { waitUntil: 'load' }); await p.waitForTimeout(2600)
  let open = (await there(p)).open
  check('a visitor: ?open=settings is still About Shrug, as it was before there was a Settings', open.join() === 'about' && nowhere({ ...(await whereabouts(p)), open: false }), open.join())
  await t.ctx.close()

  // ======== a member
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await logIn(p, MEMBER)
  let rows = await sheetRows(p)
  where = await whereabouts(p)
  check('a member: logged in, Settings is still nowhere: their sheet has no row for it', nowhere(where) && rows === 'Open .VIP | Edit Name and Picture… | My Profile | Change Era (Beta) | Log Out', JSON.stringify({ where, rows }))
  await p.goto(`${BASE}?still&empty&open=team-settings`, { waitUntil: 'load' }); await p.waitForTimeout(2600)
  where = await whereabouts(p)
  check('a member: its address is turned away for them as it is for a visitor, with the same note', nowhere(where) && (await note(p, 'admin')) === OWN, JSON.stringify({ where, said: await note(p, 'admin') }))
  await t.ctx.close()

  // ======== the team
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  const asked = posted(p)
  await p.waitForTimeout(1600)
  await logIn(p, TEAM)
  rows = await sheetRows(p)
  where = await whereabouts(p)
  check('the team (in the demo, an address that begins “team”): their sheet has Open Settings, under Open Dashboard; it is not on the desk, in the Dock or in Apps', rows === 'Open .VIP | Open Dashboard | Open Settings | Edit Name and Picture… | My Profile | Change Era (Beta) | Log Out' && where.desk === 0 && where.dock === 0 && where.apps === 0 && !where.open, JSON.stringify({ rows, where }))
  await fromSheet(p)
  let head = await p.evaluate((W) => ({
    title: document.querySelector(`${W} .ss-window__heading`)?.textContent.trim(),
    front: document.querySelector('.wf[data-active]')?.dataset.app,
    side: [...document.querySelectorAll(`${W} .sets__list .side-label, ${W} .sets__list [data-sets-go]`)].map((el) => (el.matches('[data-sets-go]') ? el.querySelector('.side-item__name').textContent.trim() : `[${el.querySelector('span').textContent.trim()}]`)).join(' | '),
    current: document.querySelector(`${W} [data-sets-go][aria-current]`)?.dataset.setsGo,
    pane: document.querySelector(`${W} [data-sets-pane] h2`)?.textContent.trim(),
    rows: [...document.querySelectorAll(`${W} [data-sets-app]`)].map((row) => row.querySelector('.sets-row__name').textContent.trim()).join(' | '),
    sees: [...new Set([...document.querySelectorAll(`${W} [data-sets-app] select`)].map((s) => s.value))].join(),
    says: [...new Set([...document.querySelectorAll(`${W} [data-sets-app] .sets-pop__says`)].map((s) => s.textContent.trim()))].join(),
    choices: [...document.querySelectorAll(`${W} select[data-sees="finder"] option`)].map((o) => o.textContent.trim()).join(' | '),
    as: [...document.querySelectorAll(`${W} select[data-sets-as] option`)].map((o) => `${o.textContent.trim()}${o.selected ? '*' : ''}`).join(' | '),
    demo: document.querySelector(`${W} .sets-demo`)?.textContent.trim(),
  }), W)
  check('the team: Open Settings opens it, in front, on Apps; down its side are a field to search, Apps and History, then every app, under Public Apps or Hidden Apps, and then Dataroom Access', head.title === 'Settings' && head.front === 'admin' && head.current === 'apps' && head.pane === 'Apps' && head.side === `[Site] | Apps | History | [Public Apps] | ${PUBLIC} | [Hidden Apps] | ${HIDDEN} | [Dataroom Access] | People | Requests` && (await p.locator(`${W} .sets__search input`).count()) === 1, JSON.stringify(head))
  check('the team: the pane lists every app with who sees it, each for Everyone to begin with; the choices are Everyone, Logged in, Whitelisted, LPs, Team only and No one', head.rows === LISTS && head.sees === 'everyone' && head.says === 'Everyone' && head.choices === 'Everyone | Logged in | Whitelisted | LPs | Team only | No one', JSON.stringify(head))
  check('the team: the window’s bar has View desk as, on Myself, with a visitor, logged in, whitelisted and an LP to choose; and the demo says in plain words where a save goes', head.as === 'Myself* | A visitor | Logged in | Whitelisted | An LP' && head.demo === 'This is the demo: what you save is kept in this browser, and goes nowhere else.', JSON.stringify(head))
  const docked = await p.evaluate(() => { const icon = document.querySelector('.dock [data-dock-app="admin"]'); return icon ? { guest: icon.hasAttribute('data-guest'), says: icon.getAttribute('aria-label') } : null })
  check('the team: while it is open it is in the Dock as Preview is, after the rule', !!docked && docked.guest && docked.says === 'Settings: What the site shows, and to whom', JSON.stringify(docked))

  // ---- a change is drawn at once, and kept nowhere until it is saved
  await set(p, 'modretro', 'nobody')
  let now = await there(p)
  let bar = await unsavedBar(p)
  let row = await p.evaluate((W) => ({ changed: document.querySelector(`${W} [data-sets-app="modretro"] .sets-pop`)?.hasAttribute('data-changed'), says: document.querySelector(`${W} [data-sets-app="modretro"] .sets-pop__says`)?.textContent.trim(), side: document.querySelector(`${W} [data-sets-go="modretro"] .side-item__count`)?.textContent.trim() }), W)
  check('the team: ModRetro set for No one: its icon leaves their own desk at once, with nothing else moved', lacks(now, 'modretro') && first.desk.filter((id) => id !== 'modretro').every((id) => now.desk.includes(id)), JSON.stringify(now))
  check('the team: …the row says so in the accent, the list at the side says “No one” beside it, and a bar at the window’s foot says 1 change is not saved, with Discard and Save', row.changed === true && row.says === 'No one' && row.side === 'No one' && bar === '1 change not saved [Discard | Save]', JSON.stringify({ row, bar }))
  check('the team: …and nothing is kept yet: the change is theirs alone until it is saved', (await kept(p)) === null)
  await p.goto(`${BASE}?still&empty&open=modretro`, { waitUntil: 'load' }); await p.waitForTimeout(2400)
  check('the team: a reload forgets a change that was not saved: ModRetro is back, and opens by its address', (await there(p)).open.includes('modretro') && (await kept(p)) === null, JSON.stringify(await there(p)))
  await p.goto(`${BASE}?still&empty`, { waitUntil: 'load' }); await p.waitForTimeout(2200)
  await fromSheet(p)
  await set(p, 'modretro', 'nobody')
  await p.locator(`${W} [data-sets-discard]`).click(); await p.waitForTimeout(450)
  now = await there(p)
  check('the team: Discard puts it back: the icon is on the desk again, the row says Everyone and the bar is gone', has(now, 'modretro') && (await unsavedBar(p)) === null && (await p.locator(`${W} select[data-sees="modretro"]`).inputValue()) === 'everyone', JSON.stringify(now))

  // ---- the desk as each level would have it
  await set(p, 'modretro', 'nobody')
  await set(p, 'notes', 'members')
  await set(p, 'halloffame', 'whitelisted')
  await set(p, 'store', 'lps')
  await set(p, 'youtube', 'team')
  now = await there(p)
  check('the team: five changes not saved; as themselves the team is shown every app but the one that is for no one', (await unsavedBar(p)) === '5 changes not saved [Discard | Save]' && lacks(now, 'modretro') && has(now, 'notes', 'halloffame', 'store', 'youtube'), JSON.stringify(now))
  const AS = [
    ['visitor', 'A visitor', [], ['modretro', 'notes', 'halloffame', 'store', 'youtube']],
    ['member', 'Logged in', ['notes'], ['modretro', 'halloffame', 'store', 'youtube']],
    ['whitelisted', 'Whitelisted', ['notes', 'halloffame'], ['modretro', 'store', 'youtube']],
    ['lp', 'An LP', ['notes', 'halloffame', 'store'], ['modretro', 'youtube']],
  ]
  for (const [level, says, shown, hid] of AS) {
    await viewAs(p, level)
    now = await there(p)
    check(`the team: View desk as ${says}: the desk beside the window is as theirs would be (${shown.length ? shown.join(', ') + ' there' : 'none of the five there'}; ${hid.join(', ')} not), and Settings stays open`, has(now, ...shown) && lacks(now, ...hid) && now.open.includes('admin'), JSON.stringify(now))
  }
  await viewAs(p, 'visitor')
  const menu = await goMenu(p)
  const panel = await inApps(p, 'spotify', 'terminal', 'notepad')
  await p.locator(`${W}`).click({ position: { x: 300, y: 12 } }).catch(() => {}); await p.waitForTimeout(200)
  check('the team: as a visitor, what is hidden is out of the Go menu too (Notes, Own), and what was left alone is still in Apps', !menu.includes('Notes') && !menu.includes('Own') && menu.includes('Portfolio') && panel.length === 3, JSON.stringify({ menu, panel }))
  await pane(p, 'notes')
  let app = await p.evaluate((W) => ({ name: document.querySelector(`${W} [data-sets-pane="notes"] h2`)?.textContent.trim(), sees: document.querySelector(`${W} [data-sets-pane="notes"] select`)?.value, note: document.querySelector(`${W} [data-sets-pane="notes"] .sets-note`)?.textContent.trim(), says: document.querySelector(`${W} [data-sets-pane="notes"] .sets-row:has([data-sets-open]) .sets-row__name`)?.textContent.trim(), button: document.querySelector(`${W} [data-sets-pane="notes"] [data-sets-open]`)?.textContent.trim(), off: document.querySelector(`${W} [data-sets-pane="notes"] [data-sets-open]`)?.disabled }), W)
  check('the team: an app’s own pane says what it is and who sees it, and that the rules inside the app are not Settings’ to change; looked at as a visitor, Notes is not there to open', app.name === 'Notes' && app.sees === 'members' && app.note === 'This is a global change. Individual apps already have their own rules around visibility.' && app.says === 'Not on the desk as it stands' && app.button === 'Open Notes' && app.off === true, JSON.stringify(app))
  await viewAs(p, '')
  await p.locator(`${W} [data-sets-pane="notes"] [data-sets-open]`).click(); await p.waitForTimeout(1100)
  check('the team: as themselves again, Open Notes opens it', (await there(p)).open.includes('notes'), JSON.stringify((await there(p)).open))
  await p.locator(`${W} .ss-window__heading`).click(); await p.waitForTimeout(300)
  await viewAs(p, 'visitor')
  now = await there(p)
  check('the team: a window open when its app is hidden is put away: looked at as a visitor, Notes’ window is shut', !now.open.includes('notes') && now.open.includes('admin'), JSON.stringify(now.open))
  await p.goto(`${BASE}?still&empty`, { waitUntil: 'load' }); await p.waitForTimeout(2200)
  await fromSheet(p)

  // ---- Save, History and Put Back
  await set(p, 'modretro', 'nobody')
  await set(p, 'notes', 'members')
  await viewAs(p, 'visitor')
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(500)
  let saved = await kept(p)
  check('the team: Save keeps both changes (in the demo, in this browser), the bar goes, and looking as a visitor is as it was left', (await unsavedBar(p)) === null && JSON.stringify(saved?.sees) === JSON.stringify({ notes: 'members', modretro: 'nobody' }) && saved.history.length === 2 && lacks(await there(p), 'notes', 'modretro'), JSON.stringify(saved))
  check('the team: each change is written down with who saved it and when, and with nothing else of theirs: no address, no number', saved.history.every((c) => c.by === 'Tess Team' && Number.isFinite(c.at) && Object.keys(c).sort().join() === 'app,at,by,from,id,to') && !/@|4155550161/.test(JSON.stringify(saved)), JSON.stringify(saved.history))
  await pane(p, 'history')
  let list = await history(p)
  check('the team: History lists them, the newest first, each with what it was, what it became and who saved it; either can be put back', list.join(' || ') === 'Notes Everyone → Logged in / Tess Team / Put Back || Chromatic Everyone → No one / Tess Team / Put Back', list.join(' || '))
  await p.locator(`${W} [data-sets-change="modretro"] button`).click(); await p.waitForTimeout(450)
  list = await history(p)
  check('the team: Put Back on ModRetro stages the reverse like any change: 1 change not saved, its row in History now “as it was”, and nothing kept until Save', (await unsavedBar(p)) === '1 change not saved [Discard | Save]' && list[1] === 'Chromatic Everyone → No one / Tess Team / as it was' && JSON.stringify((await kept(p)).sees) === JSON.stringify({ notes: 'members', modretro: 'nobody' }), list.join(' || '))
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(500)
  saved = await kept(p)
  list = await history(p)
  check('the team: saved, ModRetro is for everyone again and History has the putting back at its head', JSON.stringify(saved.sees) === JSON.stringify({ notes: 'members' }) && list.length === 3 && list[0] === 'Chromatic No one → Everyone / Tess Team / Put Back', list.join(' || '))
  // (closing Settings ends looking as someone else)
  await p.locator(`${W} .wf__light[data-kind="close"]`).click(); await p.waitForTimeout(700)
  now = await there(p)
  check('the team: Settings closed, they are looking as themselves again: Notes, which is for whoever is logged in, is in their Dock', !now.open.includes('admin') && has(now, 'notes', 'modretro'), JSON.stringify(now))
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(2200)
  await fromSheet(p)
  await pane(p, 'history')
  check('the team: a reload keeps what was saved, and its History', (await p.locator(`${W} select[data-sets-as]`).inputValue()) === '' && (await history(p)).length === 3 && (await p.locator(`${W} [data-sets-go="notes"] .side-item__count`).textContent()) === 'Logged in', (await history(p)).join(' || '))

  // ---- the search, and the keyboard
  await p.locator(`${W} .sets__search input`).fill('hall'); await p.waitForTimeout(350)
  let found = await p.evaluate((W) => [...document.querySelectorAll(`${W} .sets__list [data-sets-go]`)].map((el) => el.querySelector('.side-item__name').textContent.trim()).join(' | '), W)
  await p.locator(`${W} .sets__search input`).fill('zzz'); await p.waitForTimeout(350)
  const none = await p.evaluate((W) => document.querySelector(`${W} .sets__list .side-empty`)?.textContent.trim(), W)
  await p.locator(`${W} .sets__search input`).fill(''); await p.waitForTimeout(350)
  check('the team: the field finds an app by its name, and says so when there is none', found === 'Hall of Fame' && none === 'No app called “zzz”', JSON.stringify({ found, none }))
  await pane(p, 'apps')
  await p.locator(`${W} select[data-sees="weather"]`).focus()
  const ring = await p.evaluate((W) => getComputedStyle(document.querySelector(`${W} [data-sets-app="weather"] .sets-pop`)).outlineStyle, W)
  await p.locator(`${W} select[data-sees="weather"]`).selectOption('team'); await p.waitForTimeout(400)
  await p.locator(`${W} [data-sets-discard]`).focus()
  await p.keyboard.press('Enter'); await p.waitForTimeout(400)
  check('the team: it is worked from the keyboard: a control that has the focus is ringed, and Discard is pressed with Return', (await unsavedBar(p)) === null && (await p.locator(`${W} select[data-sees="weather"]`).inputValue()) === 'everyone', JSON.stringify({ ring, bar: await unsavedBar(p) }))

  // ---- axe: light, then dark, each with a change not saved (so that its bar and the accent are looked at too)
  await set(p, 'weather', 'team')
  let scan = await axe(p)
  check('axe finds nothing wrong with the window', scan.length === 0, scan.join(' | '))
  await pane(p, 'history')
  scan = await axe(p)
  check('…or with History', scan.length === 0, scan.join(' | '))
  await p.evaluate(() => localStorage.setItem('shrug:appearance.v1', 'dark'))
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(2200)
  await fromSheet(p)
  await set(p, 'weather', 'team')
  scan = await axe(p)
  check('…or dark, with a change not saved', (await p.locator('.os[data-theme="dark"]').count()) === 1 && scan.length === 0, scan.join(' | '))
  check('nothing was sent anywhere by any of it: the demo keeps it in the browser', asked.length === 0, asked.join(' | '))
  check('no errors on the console', t.errors.length === 0, t.errors.slice(0, 4).join(' | '))
  await t.ctx.close()

  // ======== what is saved is what everybody is shown, each by their level
  const SEES = { notes: 'members', halloffame: 'whitelisted', store: 'lps', youtube: 'team', modretro: 'nobody', spotify: 'nobody' }
  const FIVE = ['notes', 'halloffame', 'store', 'youtube', 'modretro']
  t = await withSaved('desktop', SEES)
  p = t.page
  now = await there(p)
  check('a visitor, where that is saved: none of the five is in the Dock or on the desk, and the rest are', lacks(now, ...FIVE) && has(now, 'finder', 'messages', 'mail', 'workspace', 'books', 'myvip', 'photobooth', 'netflix'), JSON.stringify(now))
  check('a visitor: Song, which is for no one, is out of Apps, and the Go menu has no Notes or Own', (await inApps(p, 'spotify', 'notepad')).join() === 'notepad' && !(await goMenu(p)).some((name) => name === 'Notes' || name === 'Own'), JSON.stringify(await goMenu(p)))
  check('a visitor: the art’s widget, which is the way into Own, is off the desk with it', (await p.locator('button.aw').count()) === 0, String(await p.locator('button.aw').count()))
  for (const id of ['notes', 'modretro']) {
    await p.goto(`${BASE}?still&empty&open=${id}`, { waitUntil: 'load' }); await p.waitForTimeout(2600)
    const name = id === 'notes' ? 'Notes' : 'Chromatic'
    const said = await note(p, id)
    check(`a visitor: ${name} asked for by its address does not open; a note says it is not available, and nothing else comes of it`, said === `${name} is not available / It is not open just now.` && (await p.locator('.wf[data-open]').count()) === 0 && (await p.locator('.account').count()) === 0, String(said))
  }
  await p.goto(`${BASE}?still&empty`, { waitUntil: 'load' }); await p.waitForTimeout(2000)
  await logIn(p, MEMBER)
  now = await there(p)
  check('a member, logged in: Notes is there for them now; what is for the list, for LPs, for the team and for no one is not', has(now, 'notes') && lacks(now, 'halloffame', 'store', 'youtube', 'modretro'), JSON.stringify(now))
  await t.ctx.close()
  t = await withSaved('desktop', SEES)
  p = t.page
  await logIn(p, LISTED)
  now = await there(p)
  check('a member on Shrug’s list: Notes and Hall of Fame are there; Own (for LPs), YouTube (the team’s) and ModRetro (no one’s) are not', has(now, 'notes', 'halloffame') && lacks(now, 'store', 'youtube', 'modretro'), JSON.stringify(now))
  await t.ctx.close()
  t = await withSaved('desktop', SEES)
  p = t.page
  await logIn(p, LP)
  now = await there(p)
  check('an LP: Notes, Hall of Fame and Own are there; YouTube and ModRetro are not', has(now, 'notes', 'halloffame', 'store') && lacks(now, 'youtube', 'modretro'), JSON.stringify(now))
  await t.ctx.close()
  t = await withSaved('desktop', SEES)
  p = t.page
  await logIn(p, TEAM)
  now = await there(p)
  check('the team: everything but what is for no one, YouTube among it', has(now, 'notes', 'halloffame', 'store', 'youtube') && lacks(now, 'modretro'), JSON.stringify(now))
  await p.goto(`${BASE}?still&empty&open=modretro`, { waitUntil: 'load' }); await p.waitForTimeout(2600)
  check('the team: an app that is for no one does not open for them either, by its address', (await note(p, 'modretro')) === 'Chromatic is not available / It is not open just now.' && !(await there(p)).open.includes('modretro'), String(await note(p, 'modretro')))
  await t.ctx.close()

  // ---- what a browser has kept is read with care
  t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  await t.ctx.addInitScript((key) => localStorage.setItem(key, '{"sees":{"notes":"everybody","nosuchapp":"nobody","admin":"nobody","about":"nobody","mail":"nobody"},"history":[{"id":1},"x",null]}'), KEPT)
  p = t.page
  await p.goto(`${BASE}?still&empty`, { waitUntil: 'load', timeout: 90000 }); await p.waitForTimeout(1800)
  now = await there(p)
  check('what is kept is read with care: a choice that is not one, an app that is not one, and one that is not Settings’ to hide are passed over; what is sound in it holds (Mail, for no one)', has(now, 'notes', 'finder') && lacks(now, 'mail') && t.errors.length === 0, JSON.stringify({ now, errors: t.errors.slice(0, 3) }))
  await t.ctx.close()
  t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  await t.ctx.addInitScript((key) => localStorage.setItem(key, 'not json {'), KEPT)
  p = t.page
  await p.goto(`${BASE}?still&empty`, { waitUntil: 'load', timeout: 90000 }); await p.waitForTimeout(1800)
  now = await there(p)
  check('…and what is not sound at all is as nothing set: every app is there', A.DOCK_IDS.every((id) => now.dock.includes(id)) && t.errors.length === 0, JSON.stringify(now))
  await t.ctx.close()

  // ======== an Editor: one of the team who is not an Owner
  t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  await t.ctx.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value) }, [KEPT, JSON.stringify({ sees: { notes: 'members', modretro: 'nobody' }, history: [{ id: 'a1', at: Date.now() - 3600e3, by: 'Tess Team', app: 'modretro', from: 'everyone', to: 'nobody' }] })])
  p = t.page
  await p.goto(`${BASE}?still&empty`, { waitUntil: 'load', timeout: 90000 }); await p.waitForTimeout(1800)
  await logIn(p, EDITOR)
  rows = await sheetRows(p)
  check('an Editor (in the demo, an address that begins “team.editor”): one of the team, with Open Settings on their sheet', /Open Dashboard \| Open Settings/.test(rows), rows)
  await fromSheet(p)
  const locked = await p.evaluate((W) => ({ selects: [...document.querySelectorAll(`${W} select[data-sees]`)].map((s) => s.disabled), marked: document.querySelectorAll(`${W} .sets-pop[data-locked]`).length, lede: document.querySelector(`${W} .sets-lede`).textContent, set: [document.querySelector(`${W} select[data-sees="modretro"]`).value, document.querySelector(`${W} select[data-sees="notes"]`).value].join() }), W)
  check('an Editor: Settings opens and shows what is set; who sees an app is not theirs to change, and the window says whose it is', locked.selects.length === 24 && locked.selects.every(Boolean) && locked.marked === 24 && locked.set === 'nobody,members' && /Only an Owner can change who sees an app\.$/.test(locked.lede), JSON.stringify(locked))
  // (a control made to work all the same, as by somebody at the page's own controls: nothing is changed by it)
  await p.evaluate((W) => { const select = document.querySelector(`${W} select[data-sees="modretro"]`); select.disabled = false; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'everyone'); select.dispatchEvent(new Event('change', { bubbles: true })) }, W)
  await p.waitForTimeout(500)
  now = await there(p)
  check('an Editor: a control forced to work changes nothing: nothing is unsaved, the desk is as it was, and what is kept is as it was', (await unsavedBar(p)) === null && lacks(now, 'modretro') && JSON.stringify((await kept(p))?.sees) === JSON.stringify({ notes: 'members', modretro: 'nobody' }), JSON.stringify({ bar: await unsavedBar(p), kept: (await kept(p))?.sees }))
  await viewAs(p, 'visitor')
  now = await there(p)
  check('an Editor: View desk as is theirs to use: as a visitor, Notes (for whoever is logged in) leaves the desk beside the window', lacks(now, 'notes', 'modretro') && now.open.includes('admin'), JSON.stringify(now))
  await viewAs(p, '')
  now = await there(p)
  check('…and as themselves it is back', has(now, 'notes') && lacks(now, 'modretro'), JSON.stringify(now))
  await pane(p, 'history')
  const past = await p.evaluate((W) => ({ rows: [...document.querySelectorAll(`${W} [data-sets-pane="history"] [data-sets-change]`)].map((row) => `${row.querySelector('.sets-change__what').textContent.trim()} / ${row.querySelector('.sets-change__who').textContent.trim().replace(/ · .*$/, '')} / ${row.querySelector('button').disabled ? 'not theirs' : 'Put Back'}`), lede: document.querySelector(`${W} [data-sets-pane="history"] .sets-lede`).textContent }), W)
  check('an Editor: History is theirs to read, and putting back who sees an app is not theirs (what an app shows is: settings-items.cjs)', past.rows.join(' || ') === 'Chromatic Everyone → No one / Tess Team / not theirs' && past.lede === 'Every saved change, the newest first. Put Back sets a thing as it was before the change; it is saved like any other.', JSON.stringify(past))
  check('an Editor: the window passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  check('an Editor: no errors on the console', t.errors.length === 0, t.errors.slice(0, 4).join(' | '))
  await t.ctx.close()

  // ======== the phone
  t = await withSaved('iphone', { notes: 'nobody', workspace: 'members' }, 'still')
  p = t.page
  await A.unlock(p)
  let home = await p.evaluate(() => [...document.querySelectorAll('.sb-home .sb-icon')].map((el) => el.getAttribute('aria-label')))
  check('the phone, a visitor: Notes (for no one) and WS (for whoever is logged in) are off the Home Screen and out of its Dock; the others are there', !home.some((label) => /^(Notes|WS)\b/.test(label)) && home.some((label) => /^Messages/.test(label)) && home.some((label) => /^Own/.test(label)), JSON.stringify(home))
  await A.at(p, 'notes', [])
  let state = await A.state(p)
  check('the phone: a step of the browser’s into Notes lands on the Home Screen, not in it', (await p.locator('.sb-slot[data-app="notes"][data-front]').count()) === 0 && state.place?.app === null, JSON.stringify(state.place))
  await t.ctx.close()
  t = await withSaved('iphone', { notes: 'nobody' }, 'still&open=notes')
  p = t.page
  await p.waitForTimeout(800)
  state = await A.state(p)
  check('the phone: a link to Notes (?open=notes) does not arrive in it', (await p.locator('.sb-slot[data-app="notes"][data-front]').count()) === 0 && !state.place?.app, JSON.stringify(state.place))
  check('the phone: no errors on the console', t.errors.length === 0, t.errors.slice(0, 4).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
