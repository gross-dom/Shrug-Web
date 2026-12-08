// Settings on a live build (VITE_ACCOUNT=live), where what is set is the server's to keep (store/api/settings.ts)
// and not the browser's. The other check of Settings, settings.cjs, is of the demo. This one runs the desk as
// the real site builds it, with a stand-in where the server is: every request to /api is answered here, in the
// check, as the server answers (store/tests/settings.mjs holds what the server itself does). Nothing leaves
// the machine.
//
// Held here: a visitor's desk hides what the server says is not there for them, in the Dock, on the desk and by
// an app's address, and the list is kept so that a reload draws the desk as it was before the server answers;
// a member's desk follows what the server says of them; Settings opens for the team and for nobody else; it
// shows what the server says is set, and its History; who sees an app is an Owner's to change, and an
// Editor's controls are not theirs to work; an Owner's change is drawn on their own desk at once and sent
// nowhere until Save; Save sends exactly the changes, and what comes back is what is shown; a save the server
// did not keep is said plainly (somebody else saved first, with what stands shown and the change still in hand;
// not an Owner; nowhere to keep it; no answer), and nothing is lost by it.
//
// (Mail is not among the apps looked for: the live site leaves it out until it has a real exchange in it,
// src/os/held.ts, whatever Settings says.)
//
// It wants a live build, which `npm run build` does not make:
//   VITE_ACCOUNT=live npx vite build --outDir /tmp/shrug-live --emptyOutDir
//   node tests/checks/serve.cjs /tmp/shrug-live 4307 &
//   node tests/checks/settings-live.cjs http://127.0.0.1:4307/
const A = require('./lib.cjs')
const BASE = process.argv[2] || 'http://127.0.0.1:4307/'

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = '.wf[data-app="admin"]'
const HID = 'shrug:hidden.v1'
/** The apps Settings lists, in its order (store/shared/settings.ts). */
const SETTABLE = ['finder', 'messages', 'notes', 'mail', 'workspace', 'store', 'books', 'myvip', 'investors', 'wallpapers', 'photobooth', 'youtube', 'netflix', 'figma', 'modretro', 'halloffame', 'write', 'quicktime', 'updates', 'weather', 'portal', 'terminal', 'notepad', 'spotify']
/** The rule, as the server has it: whether an app set so is there for them. */
const thereFor = (sees, whose) => (sees === 'everyone' ? true : sees === 'nobody' ? false : whose === 'team' ? true : sees === 'team' ? false : sees === 'lps' ? whose === 'lp' : sees === 'whitelisted' ? whose === 'lp' || whose === 'whitelisted' : whose !== 'visitor')

const PEOPLE = {
  owner: { name: 'Olive Owner', email: 'olive@example.com', roles: ['Team'], whose: 'team', owner: true },
  editor: { name: 'Ed Editor', email: 'ed@example.com', roles: ['Team'], whose: 'team' },
  member: { name: 'Morgan Member', email: 'morgan@example.com', roles: [], whose: 'member' },
}

/** The stand-in for the server: who is signed in, what is set, its History, and how it is to answer a save. */
function server() {
  const s = {
    who: null,
    sees: {},
    history: [],
    kept: true,
    /** How a save is answered: 'keep' (as the server does), or a refusal to hand back. */
    save: 'keep',
    /** How long the store's answer is held back, in ms. */
    slow: 0,
    /** Every request made of /api, in order. */
    asked: [],
    made: 0,
  }
  const hidden = () => SETTABLE.filter((id) => !thereFor(s.sees[id] ?? 'everyone', s.who ? PEOPLE[s.who].whose : 'visitor'))
  const inOrder = (sees) => Object.fromEntries(SETTABLE.filter((id) => sees[id] && sees[id] !== 'everyone').map((id) => [id, sees[id]]))
  const told = (more = {}) => ({ sees: inOrder(s.sees), history: s.history, owner: !!PEOPLE[s.who]?.owner, kept: s.kept, ...more })
  s.route = async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const name = url.pathname.split('/').pop()
    const body = request.postData()
    s.asked.push({ method: request.method(), name, body: body ? JSON.parse(body) : undefined })
    const json = (status, answer) => route.fulfill({ status, contentType: 'application/json', headers: { 'cache-control': 'no-store' }, body: JSON.stringify(answer) })
    if (name === 'store') {
      if (s.slow) await new Promise((done) => setTimeout(done, s.slow))
      const one = PEOPLE[s.who]
      if (!one) return json(200, { status: 'visitor', products: [], updates: [], stripeKey: '', promos: true, hidden: hidden() })
      return json(200, { status: 'member', member: { id: 'rec1', name: one.name, first: one.name.split(' ')[0], email: one.email, points: 0, roles: one.roles, funds: [], picture: null }, needs: { phone: false, profile: false }, via: 'text', products: [], updates: [], orders: [], stripeKey: '', promos: true, hidden: hidden(), ...(one.owner ? { owner: true } : {}) })
    }
    if (name === 'settings') {
      if (PEOPLE[s.who]?.whose !== 'team') return json(403, { error: 'forbidden' })
      if (request.method() === 'GET') return json(200, told())
      if (s.save === 'owner') return json(403, { error: 'owner' })
      if (s.save === 'unkept') return json(503, { error: 'unkept' })
      if (s.save === 'down') return route.abort()
      const changes = JSON.parse(body).changes
      // (made from what no longer stands: nothing is kept, and what stands is handed back)
      if (changes.some((change) => (s.sees[change.app] ?? 'everyone') !== change.from)) return json(409, told({ error: 'changed' }))
      const at = Date.now()
      for (const change of changes) s.sees[change.app] = change.to
      s.history = [...changes.map((change) => ({ id: `${++s.made}-${change.app}`, at, by: PEOPLE[s.who].name, ...change })), ...s.history]
      return json(200, told({ ok: true }))
    }
    // (events, the walls, and whatever else the desk asks of its server: answered with nothing)
    return json(200, {})
  }
  return s
}

;(async () => {
  const browser = await A.launch()
  /** A browser on the live build, with the stand-in where its server is. */
  const open = async (api, query = 'still&empty', before = null) => {
    const t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
    await t.ctx.route('**/api/**', api.route)
    if (before) await t.ctx.addInitScript(before.script, before.value)
    await t.page.goto(`${BASE}?${query}`, { waitUntil: 'load', timeout: 90000 })
    await t.page.waitForTimeout(2000)
    return t
  }
  const there = (p) => p.evaluate(() => ({ dock: [...document.querySelectorAll('.dock [data-dock-app]:not([data-guest])')].map((e) => e.dataset.dockApp), desk: [...document.querySelectorAll('[data-desk]')].map((e) => e.dataset.desk), open: [...document.querySelectorAll('.wf[data-open]')].map((e) => e.dataset.app) }))
  const has = (w, ...ids) => ids.every((id) => w.dock.includes(id) || w.desk.includes(id))
  const lacks = (w, ...ids) => ids.every((id) => !w.dock.includes(id) && !w.desk.includes(id))
  const note = (p, id) => p.evaluate((id) => document.querySelector(`[data-turned-away="${id}"] [role="status"]`)?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null, id)
  const reload = async (p, query = 'still&empty') => { await p.goto(`${BASE}?${query}`, { waitUntil: 'load', timeout: 90000 }); await p.waitForTimeout(2000) }
  const openSettings = async (p) => { await reload(p, 'still&empty&open=team-settings'); await p.waitForSelector(`${W}[data-open] [data-sets-pane="apps"]`, { timeout: 15000 }); await p.waitForTimeout(900) }
  const says = (p, app) => p.evaluate(([W, app]) => document.querySelector(`${W} [data-sets-app="${app}"] .sets-pop__says`)?.textContent.trim() ?? null, [W, app])
  const set = async (p, app, to) => { await p.locator(`${W} select[data-sees="${app}"]`).selectOption(to); await p.waitForTimeout(450) }
  const bar = (p) => p.evaluate((W) => { const b = document.querySelector(`${W} [data-sets-unsaved]`); return b ? `${b.querySelector('.sets-unsaved__says').textContent.replace(/\s+/g, ' ').trim()} [${[...b.querySelectorAll('button')].map((x) => x.textContent.trim()).join(' | ')}]` : null }, W)
  const history = async (p) => { await p.locator(`${W} [data-sets-go="history"]`).click(); await p.waitForTimeout(400); const rows = await p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-pane="history"] [data-sets-change]`)].map((row) => `${row.querySelector('.sets-change__what').textContent.trim()} / ${row.querySelector('.sets-change__who').textContent.trim().replace(/ · .*$/, '')} / ${row.querySelector('button').disabled ? 'no' : 'Put Back'}`), W); await p.locator(`${W} [data-sets-go="apps"]`).click(); await p.waitForTimeout(400); return rows }
  const saves = (api) => api.asked.filter((a) => a.name === 'settings' && a.method === 'POST')
  /** (a refusal by the stand-in is a failed request to the browser, and says so on its console: that is the check's doing) */
  const real = (errors) => errors.filter((e) => !/Failed to load resource|requestfailed: .*\/api\/settings/.test(e))

  // ======== a visitor
  let api = server()
  api.sees = { notes: 'members', youtube: 'team', modretro: 'nobody' }
  let t = await open(api)
  let p = t.page
  let now = await there(p)
  check('a visitor: what the server says is not there for a visitor is not in the Dock or on the desk, and the rest is', lacks(now, 'notes', 'youtube', 'modretro') && has(now, 'finder', 'messages', 'photobooth', 'netflix'), JSON.stringify(now))
  check('…the server was asked who is here, and not for Settings', api.asked.some((a) => a.name === 'store') && !api.asked.some((a) => a.name === 'settings'), JSON.stringify(api.asked.map((a) => `${a.method} ${a.name}`)))
  check('…and the list is kept in the browser', JSON.stringify(await p.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), HID)) === JSON.stringify(['notes', 'youtube', 'modretro']), await p.evaluate((key) => localStorage.getItem(key), HID))
  await reload(p, 'still&empty&open=modretro')
  check('a visitor: an app that is not there for them does not open by its address; a note says it is not available', (await note(p, 'modretro')) === 'Chromatic is not available / It is not open just now.' && !(await there(p)).open.includes('modretro'), String(await note(p, 'modretro')))
  await reload(p, 'still&empty&open=team-settings')
  check('a visitor: Settings is not theirs, and its address is turned away', !(await there(p)).open.includes('admin') && /Settings is Shrug’s own/.test(String(await note(p, 'admin'))), String(await note(p, 'admin')))
  // (the server slow to answer: the desk is drawn from the list kept)
  api.slow = 4000
  await p.goto(`${BASE}?still&empty`, { waitUntil: 'load', timeout: 90000 }); await p.waitForTimeout(1500)
  now = await there(p)
  check('a reload, before the server has answered: the desk is drawn as it was, without what was not there', lacks(now, 'notes', 'youtube', 'modretro') && has(now, 'finder', 'messages', 'netflix'), JSON.stringify(now))
  api.slow = 0
  await p.waitForTimeout(3500)
  // (the team saves, somewhere else: Notes is for everyone now. The next load has it)
  api.sees = { youtube: 'team', modretro: 'nobody' }
  await reload(p)
  now = await there(p)
  check('what the team has saved since is the visitor’s desk at the next load', has(now, 'notes') && lacks(now, 'youtube', 'modretro'), JSON.stringify(now))
  check('a visitor: no errors on the console', real(t.errors).length === 0, real(t.errors).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ======== a member
  api = server()
  api.sees = { notes: 'members', halloffame: 'whitelisted', modretro: 'nobody' }
  api.who = 'member'
  t = await open(api)
  p = t.page
  now = await there(p)
  check('a member: what is for whoever is logged in is there; what is for the list, and for no one, is not', has(now, 'notes') && lacks(now, 'halloffame', 'modretro'), JSON.stringify(now))
  await reload(p, 'still&empty&open=team-settings')
  check('a member: Settings is not theirs either, and the server is not asked for it', !(await there(p)).open.includes('admin') && !api.asked.some((a) => a.name === 'settings'), JSON.stringify(api.asked.map((a) => `${a.method} ${a.name}`)))
  await t.ctx.close()

  // ======== an Editor: one of the team who is not an Owner
  api = server()
  api.sees = { notes: 'members', modretro: 'nobody' }
  api.history = [{ id: '1-modretro', at: Date.now() - 3600e3, by: 'Olive Owner', app: 'modretro', from: 'everyone', to: 'nobody' }]
  api.who = 'editor'
  t = await open(api)
  p = t.page
  now = await there(p)
  check('an Editor: the desk has everything but what is for no one', has(now, 'notes', 'youtube') && lacks(now, 'modretro'), JSON.stringify(now))
  await openSettings(p)
  check('an Editor: Settings opens, and shows what the server says is set', (await says(p, 'modretro')) === 'No one' && (await says(p, 'notes')) === 'Logged in' && (await says(p, 'netflix')) === 'Everyone' && api.asked.some((a) => a.name === 'settings' && a.method === 'GET'), JSON.stringify([await says(p, 'modretro'), await says(p, 'notes')]))
  const locked = await p.evaluate((W) => ({ selects: [...document.querySelectorAll(`${W} select[data-sees]`)].map((s) => s.disabled), lede: document.querySelector(`${W} .sets-lede`).textContent, demo: document.querySelector(`${W} .sets-demo`)?.textContent ?? null }), W)
  check('an Editor: who sees an app is not theirs to change, and the window says whose it is', locked.selects.length === SETTABLE.length && locked.selects.every(Boolean) && /Only an Owner can change who sees an app/.test(locked.lede), JSON.stringify(locked))
  check('…and nothing in it speaks of a demo', locked.demo === null, String(locked.demo))
  let rows = await history(p)
  check('an Editor: History is the server’s, and Put Back is not theirs', rows.join(' || ') === 'Chromatic Everyone → No one / Olive Owner / no', rows.join(' || '))
  check('an Editor: nothing was sent to be saved', saves(api).length === 0, JSON.stringify(saves(api)))
  check('an Editor: no errors on the console', real(t.errors).length === 0, real(t.errors).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ======== an Owner
  api = server()
  api.sees = { notes: 'members', modretro: 'nobody' }
  api.who = 'owner'
  t = await open(api)
  p = t.page
  await openSettings(p)
  const free = await p.evaluate((W) => [...document.querySelectorAll(`${W} select[data-sees]`)].every((s) => !s.disabled), W)
  check('an Owner: the controls are theirs to work', free && (await says(p, 'modretro')) === 'No one', String(free))
  await set(p, 'modretro', 'everyone')
  now = await there(p)
  check('an Owner: a change is drawn on their own desk at once, and sent nowhere', has(now, 'modretro') && saves(api).length === 0 && (await bar(p)) === '1 change not saved [Discard | Save]', JSON.stringify([await bar(p), saves(api)]))
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(900)
  check('an Owner: Save sends the server exactly the change, with what it was made from', saves(api).length === 1 && JSON.stringify(saves(api)[0].body) === JSON.stringify({ changes: [{ app: 'modretro', from: 'nobody', to: 'everyone' }] }), JSON.stringify(saves(api)))
  rows = await history(p)
  check('…what the server kept is what is shown: nothing left unsaved, and History has it under their name', (await bar(p)) === null && (await says(p, 'modretro')) === 'Everyone' && rows[0] === 'Chromatic No one → Everyone / Olive Owner / Put Back', JSON.stringify([await bar(p), rows]))

  // ---- somebody else saved first
  await set(p, 'notes', 'nobody')
  // (another Owner, on another machine, has set Notes for the list since this window read it; and Netflix for no one)
  api.sees = { ...api.sees, notes: 'whitelisted', netflix: 'nobody' }
  api.history = [{ id: '9-notes', at: Date.now(), by: 'Una', app: 'notes', from: 'members', to: 'whitelisted' }, ...api.history]
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(900)
  let said = await bar(p)
  check('a save made from what somebody else has saved over is not kept: the window says so, and the change is still in hand', /^Someone else saved a change while you were here\. It is shown now\. Check yours, then save again\. 1 change not saved \[Discard \| Save\]$/.test(String(said)) && api.sees.notes === 'whitelisted', String(said))
  check('…what stands is shown: the other’s Netflix, gone from the desk, and their line in History', (await says(p, 'netflix')) === 'No one' && lacks(await there(p), 'netflix') && (await history(p))[0] === 'Notes Logged in → Whitelisted / Una / Put Back', JSON.stringify([await says(p, 'netflix'), (await history(p))[0]]))
  check('…and their own change is still drawn, on their own desk', (await says(p, 'notes')) === 'No one' && lacks(await there(p), 'notes'), String(await says(p, 'notes')))
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(900)
  check('saved again, it is made from what stands, and is kept', JSON.stringify(saves(api).at(-1).body) === JSON.stringify({ changes: [{ app: 'notes', from: 'whitelisted', to: 'nobody' }] }) && (await bar(p)) === null && api.sees.notes === 'nobody', JSON.stringify([saves(api).at(-1).body, await bar(p)]))

  // ---- a save the server does not keep, for other reasons
  for (const [how, wants] of [['owner', 'Only an Owner can change who sees an app.'], ['unkept', 'There is nowhere to keep a change yet.'], ['down', 'That didn’t save. Try again.']]) {
    api.save = how
    await set(p, 'weather', 'nobody')
    await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(900)
    said = await bar(p)
    check(`a save the server ${how === 'down' ? 'does not answer' : `refuses (${how})`}: “${wants}”, and the change is still in hand`, said === `${wants} 1 change not saved [Discard | Save]` && !('weather' in api.sees), String(said))
    await p.locator(`${W} [data-sets-discard]`).click(); await p.waitForTimeout(400)
    check('…Discard forgets the change and what was said of it', (await bar(p)) === null && (await says(p, 'weather')) === 'Everyone', String(await bar(p)))
  }
  api.save = 'keep'
  check('an Owner: no errors on the console but the refusals the check itself made', real(t.errors).length === 0, real(t.errors).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ======== nowhere to keep it (the server has no database)
  api = server()
  api.kept = false
  api.who = 'owner'
  t = await open(api)
  p = t.page
  await openSettings(p)
  const nowhere = await p.evaluate((W) => document.querySelector(`${W} .sets-demo`)?.textContent ?? null, W)
  check('with nowhere for the server to keep a change, the window says so', nowhere === 'There is nowhere to keep a change yet: the site’s database has not been set up.', String(nowhere))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
