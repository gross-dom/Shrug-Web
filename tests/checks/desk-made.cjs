// What Shrug's team does from the desk itself, and the names and icons it gives the apps (Dom, 9 Dec). The desk's
// Save (src/os/saving.ts): the last thing in the bare desk's menu for the team, off while nothing is changed, and
// Settings' own Save when it is pressed, said in the corner. An app's name and icon (Settings' Names and Icons,
// src/apps/settings-looks.tsx, src/os/looks.ts): in the Dock, the menu bar, the window, the page's title, under its
// icon on the desk and on the phone's Home Screen, back as built when cleared, and not in 2002. And Create App
// (src/os/MadeSheet.tsx, src/os/made.ts, src/apps/Made.tsx): the team's alone, its sheet and its keyboard, a link that
// is a page on the web and nothing else, saved as it is made and nothing else with it, in the middle of the desk, opened
// as Notes is with its note, its name and icon in the Dock, the menu bar and the title, changed and deleted from its own
// menu, kept where it is put, seen by a visitor, and not on a phone or in 2002.
//   node desk-made.cjs http://127.0.0.1:4360/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = '.wf[data-app="admin"]'
const KEPT = 'shrug:content.v1'
const TEAM = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }
const SHEET = '[data-made-sheet]'
const MADE = '[data-desk^="made-"]'
// (a place on the bare desk, clear of the icons, the widget and the middle where a made app stands)
const BARE = { x: 420, y: 640 }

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
  const pane = async (p, id) => { await p.locator(`${W} [data-sets-go="${id}"]`).click(); await p.waitForTimeout(500) }
  /** The desk's menu, opened with a right click where it is asked: what is in it, and which are off. */
  const menuAt = async (p, at) => {
    if (typeof at === 'string') await p.locator(at).first().click({ button: 'right' })
    else await p.mouse.click(at.x, at.y, { button: 'right' })
    await p.waitForTimeout(400)
    return p.evaluate(() => [...document.querySelectorAll('.desk-menu [role=menuitem]')].map((b) => b.textContent.trim() + (b.getAttribute('aria-disabled') === 'true' ? ' (off)' : '')))
  }
  const choose = async (p, label) => { await p.locator('.desk-menu [role=menuitem]', { hasText: label }).click(); await p.waitForTimeout(500) }
  const away = async (p) => { await p.keyboard.press('Escape'); await p.waitForTimeout(300) }
  /** Where an app's name and icon are shown on the desk. */
  const shown = (p, id) => p.evaluate((id) => {
    const dock = document.querySelector(`.dock [data-dock-app="${id}"]`)
    const strong = document.querySelector('.menubar__menu[data-strong] .menubar__title')
    return {
      dock: dock?.getAttribute('aria-label')?.split(':')[0] ?? null,
      dockPicture: !!dock?.querySelector('image[href^="data:"]'),
      bar: strong?.textContent.trim() ?? null,
      title: document.title,
    }
  }, id)
  const png = async (p, colour) => Buffer.from((await p.evaluate((colour) => { const c = Object.assign(document.createElement('canvas'), { width: 300, height: 300 }); const g = c.getContext('2d'); g.fillStyle = colour; g.fillRect(0, 0, 300, 300); g.fillStyle = '#fff'; g.fillRect(90, 90, 120, 120); return c.toDataURL('image/png') }, colour)).split(',')[1], 'base64')

  const t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  const p = t.page
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))

  // ---- a visitor: none of it
  // (once the desk is up: the boot screen is over it at first)
  await p.waitForFunction(() => !document.querySelector('.boot') && !!document.querySelector('.desk .desk__item'), null, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(500)
  let menu = await menuAt(p, BARE)
  check('a visitor’s desk menu has no Create App and no Save', menu.length > 0 && !menu.some((m) => /Create App|Save/.test(m)), menu.join(' | '))
  await away(p)
  await logIn(p, TEAM)

  // ---- A: the desk's Save
  menu = await menuAt(p, BARE)
  check('the team’s desk menu: Create App right after New Folder, and Save last, off while nothing is changed', menu[0] === 'New Folder' && menu[1] === 'Create App' && menu[menu.length - 1] === 'Save (off)', menu.join(' | '))
  const off = await p.evaluate(() => { const b = [...document.querySelectorAll('.desk-menu [role=menuitem]')].pop(); return { tab: b.tabIndex, focused: document.activeElement === b } })
  await p.keyboard.press('ArrowUp'); await p.waitForTimeout(100)
  const up = await p.evaluate(() => document.activeElement?.textContent.trim())
  check('…Save, off, is not taken by the keyboard: out of Tab’s way, and passed over by the arrows', off.tab === -1 && !off.focused && up !== 'Save', JSON.stringify({ off, up }))
  await p.locator('.desk-menu [role=menuitem]', { hasText: 'Save' }).click({ force: true }); await p.waitForTimeout(400)
  check('…and pressed while it is off, it does nothing', !(await p.locator('[data-desk-saved]').count()))
  await away(p)

  // ---- B: a name and an icon, set in Settings
  await fromSheet(p)
  await pane(p, 'notes')
  check('an app’s pane in Settings starts with its Name, the built name as its placeholder, and its Icon', (await p.locator(`${W} [data-sets-look="name"]`).getAttribute('placeholder')) === 'Notes' && (await p.locator(`${W} [data-sets-look-icon]`).count()) === 1)
  await p.locator(`${W} [data-sets-look="name"]`).fill('Answers')
  await p.locator(`${W} [data-sets-look-file]`).setInputFiles({ name: 'answers.png', mimeType: 'image/png', buffer: await png(p, '#c2185b') })
  await p.waitForFunction(() => document.querySelector('[data-sets-look-icon]')?.dataset.setsLookIcon === 'set', null, { timeout: 8000 }).catch(() => {})
  await pane(p, 'youtube')
  await p.locator(`${W} [data-sets-look="name"]`).fill('Videos'); await p.waitForTimeout(400)
  const side = await p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-go]`)].map((b) => b.textContent.trim()), W)
  check('Settings’ own list calls them by their new names', side.includes('Answers') && side.includes('Videos') && !side.includes('YouTube'), side.join(', '))
  check('…on the desk, the icon is called by its new name', /^Videos,/.test((await p.locator('[data-desk="youtube"]').getAttribute('aria-label')) ?? ''))
  let at = await shown(p, 'notes')
  check('…in the Dock, the new name and the picture', at.dock === 'Answers' && at.dockPicture, JSON.stringify(at))

  // ---- A: Save, from the desk
  menu = await menuAt(p, { x: 1300, y: 700 })
  check('changed, the desk’s Save is on', menu[menu.length - 1] === 'Save', menu.join(' | '))
  await choose(p, 'Save')
  await p.waitForSelector('[data-desk-saved]', { timeout: 8000 }).catch(() => {})
  const note = await p.evaluate(() => { const n = document.querySelector('[data-desk-saved]'); return n ? { ok: n.dataset.deskSaved, says: n.textContent.trim() } : null })
  let k = await kept(p)
  const looks = (k?.saved?.['apps.looks'] ?? [])
  check('pressed, it is saved, as Settings’ Save would, and the desk says so, quietly: Saved', note?.ok === 'ok' && note.says === 'Saved' && looks.find((i) => i.id === 'notes')?.name === 'Answers' && looks.find((i) => i.id === 'youtube')?.name === 'Videos' && /^data:image\//.test(looks.find((i) => i.id === 'notes')?.icon ?? ''), JSON.stringify({ note, looks: looks.filter((i) => i.name).map((i) => `${i.id}=${i.name}`) }))
  check('…Settings has nothing left to save', !(await p.locator(`${W} [data-sets-unsaved]`).count()))
  menu = await menuAt(p, { x: 1300, y: 700 })
  check('…and the desk’s Save is off again', menu[menu.length - 1] === 'Save (off)', menu.join(' | '))
  await away(p)

  // ---- B: opened, under its new name
  await p.locator(`${W} button[aria-label^="Close"]`).first().click(); await p.waitForTimeout(500)
  await p.locator('.dock [data-dock-app="notes"]').click(); await p.waitForTimeout(1200)
  at = await shown(p, 'notes')
  const title = await p.evaluate(() => document.querySelector('.wf[data-app="notes"]')?.innerText.includes('Answers'))
  check('opened, it is Answers in the menu bar, the window and the page’s title', at.bar === 'Answers' && title && /Answers/.test(at.title), JSON.stringify({ ...at, title }))
  await p.locator('.wf[data-app="notes"] button[aria-label^="Close"]').first().click(); await p.waitForTimeout(500)

  // ---- B: Reset, and an empty name, give back what it was built as
  await fromSheet(p)
  await pane(p, 'notes')
  await p.locator(`${W} [data-sets-look="reset"]`).click()
  await p.locator(`${W} [data-sets-look="name"]`).fill(''); await p.waitForTimeout(400)
  at = await shown(p, 'notes')
  check('Reset, and the name emptied: the built name and icon again, in the Dock and in Settings', at.dock === 'Notes' && !at.dockPicture && (await p.locator(`${W} [data-sets-look-icon]`).getAttribute('data-sets-look-icon')) === 'own', JSON.stringify(at))

  // ---- C: Create App
  // (Settings has a change not saved, in another list: Create App saves its own list and not that)
  await p.locator(`${W} [data-sets-look="name"]`).fill('Not yet'); await p.waitForTimeout(300)
  await p.locator(`${W} button[aria-label^="Close"]`).first().click(); await p.waitForTimeout(500)
  await menuAt(p, BARE)
  await choose(p, 'Create App')
  let sheet = await p.evaluate((SHEET) => ({ open: !!document.querySelector(SHEET), focus: document.activeElement?.dataset.madeField ?? null, go: document.querySelector('[data-made-go]')?.disabled ?? null, fields: [...document.querySelectorAll('[data-made-field]')].map((f) => f.dataset.madeField).join(' ') }), SHEET)
  check('Create App opens its sheet: Name, Description and Link, the keyboard in Name, and Create off with no name', sheet.open && sheet.focus === 'name' && sheet.go === true && sheet.fields === 'name description link', JSON.stringify(sheet))
  for (let i = 0; i < 9; i++) await p.keyboard.press('Tab')
  check('…the keyboard stays in the sheet', await p.evaluate((SHEET) => !!document.activeElement?.closest(SHEET), SHEET))
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  check('…Escape puts it away, and nothing is made', !(await p.locator(SHEET).count()) && !(await p.locator(MADE).count()))
  await menuAt(p, BARE)
  await choose(p, 'Create App')
  await p.locator('[data-made-file]').setInputFiles({ name: 'fund.png', mimeType: 'image/png', buffer: await png(p, '#e65100') })
  await p.waitForSelector(`${SHEET} [data-made-icon] image[href^="data:"]`, { timeout: 8000 }).catch(() => {})
  await p.locator('[data-made-field=name]').fill('Fund III')
  check('…with a name, Create is on', (await p.locator('[data-made-go]').isDisabled()) === false)
  await p.locator('[data-made-field=description]').fill('Our third fund.\n\nAsk us about it.')
  await p.locator('[data-made-field=link]').fill('javascript:alert(1)')
  await p.locator('[data-made-field=link]').press('Enter'); await p.waitForTimeout(500)
  const said = await p.locator('[data-made-said]').textContent().catch(() => null)
  check('a link that is not a page on the web is refused, in words, and nothing is made', (await p.locator(SHEET).count()) === 1 && /address on the web/.test(said ?? '') && !(await p.locator(MADE).count()), said ?? '')
  await p.locator('[data-made-field=link]').fill('example.com/fund')
  await p.locator('[data-made-field=link]').press('Enter')
  await p.waitForSelector(MADE, { timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(800)
  k = await kept(p)
  const made = k?.saved?.['apps.made'] ?? []
  check('Return creates it, and it is saved as it is made, its link as an address on the web', !(await p.locator(SHEET).count()) && made.length === 1 && made[0].name === 'Fund III' && made[0].link === 'https://example.com/fund' && /^data:image\//.test(made[0].icon), JSON.stringify(made.map((m) => ({ ...m, icon: (m.icon ?? '').slice(0, 15) }))))
  menu = await menuAt(p, BARE)
  check('…and only its own list is: Settings’ other change is still not saved, and the desk’s Save is on for it', !(k?.saved?.['apps.looks'] ?? []).some((i) => i.name === 'Not yet') && menu[menu.length - 1] === 'Save', menu.join(' | '))
  await away(p)
  const box = await p.locator(MADE).first().boundingBox()
  const VIEW = p.viewportSize()
  const mid = box && { x: Math.round(box.x + box.width / 2 - VIEW.width / 2), y: Math.round(box.y + box.height / 2 - VIEW.height / 2) }
  check('it stands in the middle of the desk, called by its name, its own picture its icon', !!mid && Math.abs(mid.x) <= 60 && Math.abs(mid.y) <= 80 && /^Fund III,/.test((await p.locator(MADE).getAttribute('aria-label')) ?? '') && (await p.locator(`${MADE} image[href^="data:"]`).count()) === 1, JSON.stringify(mid))

  // ---- C: opened, as Notes is
  await p.locator(MADE).dblclick(); await p.waitForTimeout(1200)
  const win = await p.evaluate(() => {
    const w = document.querySelector('.wf[data-app="made"][data-open]')
    const a = w?.querySelector('a[data-made-link]')
    return w && { notes: w.querySelector('.faq__note') !== null, heading: w.querySelector('h2')?.textContent.trim(), words: w.querySelector('[data-made]')?.innerText ?? '', href: a?.getAttribute('href'), target: a?.getAttribute('target'), rel: a?.getAttribute('rel') }
  })
  check('opened, it is a Notes window with one note: its name, its description and its link', !!win && win.notes && win.heading === 'Fund III' && /Our third fund\./.test(win.words) && /Ask us about it\./.test(win.words) && win.href === 'https://example.com/fund', JSON.stringify(win))
  check('…the link opens in a new tab, and gives that page nothing of this one', win?.target === '_blank' && win?.rel === 'noopener noreferrer', JSON.stringify(win))
  at = await shown(p, 'made')
  check('…its name in the Dock, with its picture, in the menu bar and in the page’s title', at.dock === 'Fund III' && at.dockPicture && at.bar === 'Fund III' && /Fund III/.test(at.title), JSON.stringify(at))
  await p.locator('.wf[data-app="made"] button[aria-label^="Close"]').first().click(); await p.waitForTimeout(600)

  // ---- C: its own menu, Edit App
  menu = await menuAt(p, MADE)
  check('its own menu, for the team: Open, Edit App, Delete App', menu.slice(0, 3).join(' | ') === 'Open | Edit App | Delete App', menu.join(' | '))
  await choose(p, 'Edit App')
  sheet = await p.evaluate(() => ({ name: document.querySelector('[data-made-field=name]')?.value, link: document.querySelector('[data-made-field=link]')?.value, go: document.querySelector('[data-made-go]')?.textContent.trim() }))
  check('Edit App is the same sheet, filled in', sheet.name === 'Fund III' && sheet.link === 'https://example.com/fund', JSON.stringify(sheet))
  await p.locator('[data-made-field=name]').fill('Fund IV')
  await p.locator('[data-made-field=name]').press('Enter')
  await p.waitForTimeout(900)
  k = await kept(p)
  check('…changed, it is saved, and the desk calls it by its new name', (k?.saved?.['apps.made'] ?? [])[0]?.name === 'Fund IV' && /^Fund IV,/.test((await p.locator(MADE).getAttribute('aria-label')) ?? ''), JSON.stringify((k?.saved?.['apps.made'] ?? []).map((m) => m.name)))

  // ---- C: kept where it is put
  const from = await p.locator(MADE).boundingBox()
  await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await p.mouse.down()
  await p.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 10, { steps: 3 })
  await p.mouse.move(from.x + from.width / 2 - 200, from.y + from.height / 2 + 60, { steps: 12 })
  await p.mouse.up(); await p.waitForTimeout(600)
  const moved = await p.locator(MADE).boundingBox()
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(2000)
  const still = await p.locator(MADE).boundingBox()
  check('dragged, it goes where it is put, and is there after a reload', !!moved && !!still && moved.x < from.x - 120 && Math.abs(still.x - moved.x) <= 8 && Math.abs(still.y - moved.y) <= 8, JSON.stringify({ from: from && Math.round(from.x), moved: moved && Math.round(moved.x), still: still && Math.round(still.x) }))

  // ---- what others see: a visitor, a phone, 2002
  k = await kept(p)
  const as = async (device, query) => {
    const o = await A.open(browser, { device, base: BASE, query, goto: false })
    await o.page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEPT, JSON.stringify(k)])
    await o.page.goto(`${BASE}?${query}`, { waitUntil: 'load' }); await o.page.waitForTimeout(2200)
    return o
  }
  let o = await as('desktop', 'still&empty')
  const visitor = await o.page.evaluate((MADE) => ({ made: document.querySelector(MADE)?.getAttribute('aria-label') ?? null, youtube: document.querySelector('[data-desk="youtube"]')?.getAttribute('aria-label') ?? null }), MADE)
  check('a visitor is shown what was saved: the app made, and the name given', /^Fund IV,/.test(visitor.made ?? '') && /^Videos,/.test(visitor.youtube ?? ''), JSON.stringify(visitor))
  menu = await menuAt(o.page, MADE)
  check('…its menu, for a visitor, has no Edit App or Delete App', menu.includes('Open') && !menu.some((m) => /Edit App|Delete App/.test(m)), menu.join(' | '))
  await o.page.keyboard.press('Escape')
  await o.page.locator(MADE).dblclick(); await o.page.waitForTimeout(1200)
  check('…and opens it', (await o.page.locator('.wf[data-app="made"][data-open] a[data-made-link]').count()) === 1)
  await o.ctx.close()
  o = await as('iphone', 'still')
  const phone = await o.page.evaluate(() => document.body.innerText)
  check('on a phone, the name given is on the Home Screen, and the app made on the desk is not there', /Videos/.test(phone) && !/Fund IV/.test(phone))
  await o.ctx.close()
  o = await as('desktop', 'still&empty&era=2002')
  const then = await o.page.evaluate((MADE) => ({ era: document.querySelector('.os')?.dataset.era, made: document.querySelectorAll(MADE).length, youtube: document.querySelector('[data-desk="youtube"]')?.getAttribute('aria-label') ?? null, pictures: document.querySelectorAll('.desk image[href^="data:"], .dock image[href^="data:"]').length }), MADE)
  check('in 2002, none of it: no app made on the desk, no name or picture given', then.era === '2002' && then.made === 0 && !/Videos/.test(then.youtube ?? '') && then.pictures === 0, JSON.stringify(then))
  await o.ctx.close()

  // ---- C: Delete App
  // (Dom, 11 Dec: "Yes delete app should confirm". It asks, and deletes nothing until it is answered)
  await menuAt(p, MADE)
  await choose(p, 'Delete App')
  await p.waitForTimeout(500)
  const ask = await p.evaluate(() => {
    const box = document.querySelector('[data-made-ask] [role="alertdialog"]')
    return box ? { title: box.querySelector('h2')?.textContent?.trim(), words: box.querySelector('p')?.textContent?.trim(), buttons: [...box.querySelectorAll('button')].map((b) => b.textContent.trim()), focus: document.activeElement?.textContent?.trim(), icon: !!box.querySelector('.app-icon') } : null
  })
  check('Delete App asks first: the app’s icon and name, Cancel and Delete, with Cancel under the keyboard', !!ask && /^Delete “.+”\?$/.test(ask.title ?? '') && ask.buttons.join(' | ') === 'Cancel | Delete' && ask.focus === 'Cancel' && ask.icon, JSON.stringify(ask))
  k = await kept(p)
  check('…and nothing is deleted while it asks', (await p.locator(MADE).count()) === 1 && (k?.saved?.['apps.made'] ?? []).length === 1, JSON.stringify(k?.saved?.['apps.made']?.length))
  await p.keyboard.press('Enter')
  await p.waitForTimeout(500)
  k = await kept(p)
  check('Return on Cancel puts the question away and keeps the app', !(await p.locator('[data-made-ask]').count()) && (await p.locator(MADE).count()) === 1 && (k?.saved?.['apps.made'] ?? []).length === 1)
  await menuAt(p, MADE)
  await choose(p, 'Delete App')
  await p.waitForTimeout(400)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(400)
  check('…and so does Escape', !(await p.locator('[data-made-ask]').count()) && (await p.locator(MADE).count()) === 1)
  await menuAt(p, MADE)
  await choose(p, 'Delete App')
  await p.waitForTimeout(400)
  await p.locator('[data-made-ask-yes]').click()
  await p.waitForTimeout(800)
  k = await kept(p)
  check('Delete takes it off the desk, saved', !(await p.locator(MADE).count()) && (k?.saved?.['apps.made'] ?? []).length === 0, JSON.stringify(k?.saved?.['apps.made']))

  check('nothing went wrong on the page', errors.length === 0, errors.join(' | '))
  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})()
