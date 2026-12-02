// Folders made on the desk (Dom, 2 Dec, evening: "Add create folder functionality on desktop with the ability to name
// it, and then allow users to drag/drop files into these folders (should save on front-end even without an account)").
// After a Mac: a right click on the bare desk (or the desk's own menu in the bar, or the menu key on an icon) offers
// New Folder; it comes where it was asked for, named "untitled folder" with the name chosen to be typed over; Return
// keeps a name, Escape the one it had, and an empty name is "untitled folder". Its own menu has Rename and Delete
// Folder (what was in it goes back on the desk). An icon carried over it lights it, and let go there goes in: from the
// desk or the Dock; not Apps, nor another folder. It opens as Apps does, headed by its name, with what is in it; an
// icon carried out of that panel comes out. A visitor's folders, their names, places and contents are kept in the
// browser over a reload, the rest of a visitor's arrangement as before is not; a member's are part of their layout.
// axe is clean over the menu, the name field and the panel, light and dark. (src/os/layout.ts, Surface.tsx, carry.ts,
// desk-things.tsx, DeskMenu.tsx, apps/Apps.tsx)
//   node desk-folders.cjs http://127.0.0.1:4315/
const A = require('./lib.cjs')
const path = require('path')
const BASE = process.argv[2] || A.BASE
const AXE = (() => {
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', 'axe', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  let t
  let p
  const axe = async (name, scope) => {
    await p.addScriptTag({ path: AXE }).catch(() => {})
    const res = await p.evaluate(async (scope) => {
      const r = await window.axe.run(document.querySelector(scope), { resultTypes: ['violations'] })
      return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`)
    }, scope)
    check(`axe finds nothing wrong with ${name}`, res.length === 0, res.join(' | '))
  }
  const at = async (sel) => { const r = await p.locator(sel).first().boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }
  /** The desk's folders as the page has them, and as the browser keeps a visitor's. */
  const folders = () => p.evaluate(() => ({
    drawn: [...document.querySelectorAll('.desk__item[data-folder]')].map((el) => ({ id: el.dataset.folder, says: el.getAttribute('aria-label'), name: el.querySelector('.desk__name')?.textContent ?? null, x: Math.round(el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2), y: Math.round(el.getBoundingClientRect().top), inLine: !!el.closest('.desk') })),
    kept: JSON.parse(localStorage.getItem('shrug:folders.v1') ?? 'null'),
    desk: [...document.querySelectorAll('[data-desk]')].map((el) => el.dataset.desk),
    dock: [...document.querySelectorAll('.dock [data-dock-item]:not([data-guest])')].map((el) => el.dataset.dockApp).join(' '),
  }))
  const carry = async (from, to, before) => {
    const a = await at(from)
    const b = typeof to === 'string' ? await at(to) : to
    await p.mouse.move(a.x, a.y)
    await p.mouse.down()
    await p.mouse.move(a.x - 20, a.y + 15, { steps: 4 })
    await p.mouse.move(b.x, b.y, { steps: 16 })
    await p.waitForTimeout(300)
    const mid = before ? await before() : null
    await p.mouse.up()
    await p.waitForTimeout(700)
    return mid
  }
  const lit = () => p.evaluate(() => [...document.querySelectorAll('.desk__item[data-drop-target]')].map((el) => el.dataset.folder).join(' '))
  const away = async () => { await p.mouse.move(700, 120); await p.waitForTimeout(300) }

  for (const look of ['light', 'dark']) {
    t = await A.open(browser, { device: 'desktop', base: BASE, goto: false, colorScheme: look })
    p = t.page
    await p.addInitScript((look) => { try { localStorage.setItem('shrug:appearance.v1', look) } catch {} }, look)
    await p.goto(`${BASE}?still&empty`, { waitUntil: 'load' })
    await p.waitForSelector('[data-desk="apps"]', { timeout: 20000 })
    await p.waitForTimeout(1500)
    const first = look === 'light'

    // ---- Made with a right click on the bare desk
    await p.mouse.click(700, 420, { button: 'right' })
    await p.waitForSelector('.desk-menu', { timeout: 5000 })
    const menu = await p.evaluate(() => { const m = document.querySelector('.desk-menu'); return { role: m.getAttribute('role'), named: m.getAttribute('aria-label'), items: [...m.querySelectorAll('[role="menuitem"]')].map((b) => b.textContent).join(' | '), keys: document.activeElement?.textContent ?? null } })
    check(`${look}: a right click on the bare desk lets the desk’s menu down where it was pressed: a menu, with New Folder, and the keyboard on it`, menu.role === 'menu' && menu.items === 'New Folder' && menu.keys === 'New Folder', JSON.stringify(menu))
    await axe(`${look}: the desk’s menu`, '.desk-menu')
    await p.keyboard.press('Enter')
    await p.waitForSelector('.desk__rename', { timeout: 5000 })
    const field = await p.evaluate(() => { const f = document.querySelector('.desk__rename'); return { value: f.value, chosen: f.selectionStart === 0 && f.selectionEnd === f.value.length, focused: document.activeElement === f, label: f.getAttribute('aria-label'), type: f.type } })
    check(`${look}: New Folder makes one where the desk was pressed, named “untitled folder”, its name a labelled field with the words chosen, to be typed over`, field.value === 'untitled folder' && field.chosen && field.focused && field.label === 'Folder name' && field.type === 'text', JSON.stringify(field))
    await axe(`${look}: a folder’s name field`, '.desk-free')
    await p.keyboard.type('Reading')
    await p.keyboard.press('Enter')
    await p.waitForTimeout(400)
    let f = await folders()
    const made = f.drawn[0]
    check(`${look}: Return keeps the name: a folder under it, a button named for it and “folder”, its icon’s middle where the desk was pressed, and the keyboard on it`, f.drawn.length === 1 && made.says === 'Reading, folder' && made.name === 'Reading' && Math.abs(made.x - 700) <= 2 && !made.inLine && (await p.evaluate(() => document.activeElement?.dataset?.folder ?? null)) === made.id, JSON.stringify(f.drawn))
    const reading = `[data-folder="${made.id}"]`

    // ---- Its own menu from the keyboard: Rename (Escape keeps the name, Return takes the new, an empty one is "untitled folder")
    await p.locator(reading).focus()
    await p.keyboard.press('Shift+F10')
    await p.waitForSelector('.desk-menu', { timeout: 5000 })
    const own = await p.evaluate(() => [...document.querySelectorAll('.desk-menu [role="menuitem"]')].map((b) => b.textContent).join(' | '))
    check(`${look}: the menu key on the folder lets its own menu down: Open, Rename, Delete Folder, and New Folder`, own === 'Open | Rename | Delete Folder | New Folder', own)
    await p.keyboard.press('ArrowDown')
    await p.keyboard.press('Enter')
    await p.waitForSelector('.desk__rename', { timeout: 5000 })
    await p.keyboard.type('Books')
    await p.keyboard.press('Escape')
    await p.waitForTimeout(300)
    const kept = (await folders()).drawn[0].name
    await p.locator(reading).focus()
    await p.keyboard.press('Shift+F10')
    await p.locator('.desk-menu [role="menuitem"]', { hasText: 'Rename' }).click()
    await p.keyboard.press('Backspace')
    await p.keyboard.press('Enter')
    await p.waitForTimeout(300)
    const emptied = (await folders()).drawn[0].name
    await p.locator(reading).click({ button: 'right' })
    await p.locator('.desk-menu [role="menuitem"]', { hasText: 'Rename' }).click()
    await p.keyboard.type('Papers')
    await p.keyboard.press('Enter')
    await p.waitForTimeout(300)
    const renamed = (await folders()).drawn[0]
    check(`${look}: Rename makes its name a field again: Escape keeps the name it had, an empty name is “untitled folder”, and Return keeps what was typed`, kept === 'Reading' && emptied === 'untitled folder' && renamed.name === 'Papers' && renamed.says === 'Papers, folder', JSON.stringify({ kept, emptied, renamed: renamed.name }))

    // ---- From the desk's own menu in the bar: a second one, at the end of the line down the right
    if (first) {
      await p.locator('[data-menu-title="app"]').click()
      await p.locator('[data-menu="app"] [data-menu-item]', { hasText: 'New Folder' }).click()
      await p.waitForSelector('.desk__rename', { timeout: 5000 })
      await p.keyboard.press('Enter')
      await p.waitForTimeout(300)
      f = await folders()
      check('the desk’s own menu in the bar has New Folder too (with no window open): another, “untitled folder”, at the end of the line down the right; names may repeat', f.drawn.length === 2 && f.drawn.some((d) => d.name === 'untitled folder' && d.inLine) && f.desk.indexOf(f.drawn.find((d) => d.inLine).id) === f.desk.indexOf('youtube') + 1, JSON.stringify(f))
    }
    await away()

    // ---- Put in: from the line (lit while it is over it), and from the Dock; not Apps, nor another folder
    const inLight = await carry('[data-desk="youtube"] .desk__icon', `${reading} .desk__icon`, lit)
    f = await folders()
    check(`${look}: YouTube carried from the line over the folder lights it, and let go there goes in: it is not on the desk any more`, inLight === made.id && !f.desk.includes('youtube') && (await lit()) === '', JSON.stringify({ inLight, desk: f.desk }))
    await away()
    const fromDock = await carry('.dock [data-dock-app="mail"]', `${reading} .desk__icon`, lit)
    f = await folders()
    check(`${look}: Mail carried out of the Dock onto it goes in too, and leaves the Dock`, fromDock === made.id && !/mail/.test(f.dock), JSON.stringify({ fromDock, dock: f.dock }))
    await away()
    const appsLit = await carry('[data-desk="apps"] .desk__icon', `${reading} .desk__icon`, lit)
    f = await folders()
    check(`${look}: Apps carried over it does not light it, and is not taken in: it is on the desk`, appsLit === '' && f.desk.includes('apps'), JSON.stringify({ appsLit }))
    await away()
    if (first) {
      const other = (await folders()).drawn.find((d) => d.id !== made.id)
      const folderLit = await carry(`[data-folder="${other.id}"] .desk__icon`, `${reading} .desk__icon`, lit)
      f = await folders()
      check('nor is another folder: carried over it, it is not lit, and the folder is still on the desk', folderLit === '' && f.desk.includes(other.id), JSON.stringify({ folderLit }))
      // (and carried off it again, to a place of its own)
      await carry(`[data-folder="${other.id}"] .desk__icon`, { x: 960, y: 300 })
      await away()
    }

    // ---- Opened: Apps' panel, headed by its name, with what is in it; one pressed opens and the panel goes
    await p.locator(`${reading}`).dblclick()
    await p.waitForSelector('[data-folder-panel] .appsp__app', { timeout: 5000 })
    const panel = await p.evaluate(() => { const w = document.querySelector('[data-folder-panel] .appsp__panel'); const head = document.getElementById(w.getAttribute('aria-labelledby')); return { role: w.getAttribute('role'), named: head?.textContent ?? null, items: [...w.querySelectorAll('.appsp__app')].map((b) => b.getAttribute('aria-label')).join(' | '), keys: document.activeElement?.dataset?.apps ?? null } })
    check(`${look}: opened, it is Apps’ panel over the desk, a dialog named for it (Papers), with what is in it as icons in the order put there, YouTube and Mail, and the keyboard on the first`, panel.role === 'dialog' && panel.named === 'Papers' && panel.items === 'YouTube | Mail' && panel.keys === 'youtube', JSON.stringify(panel))
    await axe(`${look}: a folder’s panel`, '[data-folder-panel]')
    await p.locator('[data-folder-panel] .appsp__app[data-apps="youtube"]').click()
    await p.waitForSelector('.wf[data-app="youtube"][data-open]', { timeout: 15000 })
    await p.waitForTimeout(600)
    check(`${look}: YouTube pressed in it opens, in front, and the panel goes`, (await p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app)) === 'youtube' && (await p.locator('[data-folder-panel]').count()) === 0)
    await p.locator('.wf[data-app="youtube"] button[aria-label^="Close"]').click()
    await p.waitForTimeout(500)

    // ---- Carried out of the panel onto the desk: the panel goes as the carry begins, and it is out of the folder
    await p.locator(`${reading}`).dblclick()
    await p.waitForSelector('[data-folder-panel] .appsp__app[data-apps="mail"]', { timeout: 5000 })
    const gone = await carry('[data-folder-panel] .appsp__app[data-apps="mail"] .appsp__icon', { x: 640, y: 300 }, () => p.locator('[data-folder-panel]').count())
    f = await folders()
    const mail = await p.evaluate(() => { const r = document.querySelector('.desk-free [data-desk="mail"]')?.getBoundingClientRect(); return r ? { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) } : null })
    check(`${look}: Mail carried out of the panel: the panel goes as the carry begins, and Mail is on the desk where it was let go, out of the folder`, gone === 0 && !!mail && Math.abs(mail.x - 640) <= 40 && Math.abs(mail.y - 300) <= 50, JSON.stringify({ gone, mail }))
    await away()

    // ---- Kept, for a visitor: over a reload the folders are where they were, named, with what is in them
    const before = await folders()
    await p.reload({ waitUntil: 'load' })
    await p.waitForSelector('[data-desk="apps"]', { timeout: 20000 })
    await p.waitForTimeout(1500)
    const after = await folders()
    check(`${look}: for a visitor, after a reload, the folders are as they were: their names, their places, and YouTube still in Papers and not on the desk (the rest of a visitor’s arrangement is as it comes, as before: Mail is back in the Dock)`, JSON.stringify(after.drawn) === JSON.stringify(before.drawn) && !after.desk.includes('youtube') && after.kept.folders.find((k) => k.id === made.id)?.items.join(' ') === 'youtube' && /mail/.test(after.dock), JSON.stringify({ before: before.drawn, after: after.drawn, kept: after.kept }))

    // ---- Deleted: what was in it goes back on the desk, in the line; nothing is lost
    await p.locator(reading).click({ button: 'right' })
    await p.locator('.desk-menu [role="menuitem"]', { hasText: 'Delete Folder' }).click()
    await p.waitForTimeout(500)
    f = await folders()
    check(`${look}: Delete Folder takes the folder away, and YouTube, which was in it, is back on the desk, in the line`, !f.drawn.some((d) => d.id === made.id) && (await p.locator('.desk [data-desk="youtube"]').count()) === 1, JSON.stringify(f))
    // (an empty folder's panel says so, quietly)
    if (first) {
      const other = f.drawn[0]
      await p.locator(`[data-folder="${other.id}"]`).dblclick()
      await p.waitForSelector('[data-folder-panel]', { timeout: 5000 })
      const empty = await p.evaluate(() => document.querySelector('[data-folder-panel] .appsp__none')?.textContent ?? null)
      check('an empty folder’s panel says that it is empty, and no more', empty === 'This folder is empty.', String(empty))
      await p.keyboard.press('Escape')
      await p.waitForTimeout(300)
    }
    check(`${look}: nothing went wrong on the way`, A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
    await t.ctx.close()
  }

  // ---- Kept, for a member: their folders are part of the layout they keep
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1800)
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('sam@example.com')
  await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.keyboard.type('4155550136'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.locator('.account input[type=text]').fill('Sam Ortiz'); await p.locator('.account__go').click(); await p.waitForTimeout(1800)
  await p.mouse.click(760, 360, { button: 'right' })
  await p.locator('.desk-menu [role="menuitem"]', { hasText: 'New Folder' }).click()
  await p.waitForSelector('.desk__rename', { timeout: 5000 })
  await p.keyboard.type('Mine')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(300)
  const mine = (await folders()).drawn.find((d) => d.name === 'Mine')
  await carry('[data-desk="photobooth"] .desk__icon', `[data-folder="${mine.id}"] .desk__icon`)
  const mineThen = await folders()
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector('[data-desk="apps"]', { timeout: 20000 })
  await p.waitForTimeout(2000)
  const mineNow = await folders()
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('shrug:layout.v1:sam@example.com') ?? 'null')?.folders ?? null)
  check('for a member, a folder made and an icon put in it are kept with their layout: after a reload it is there, where it was, with Photo Booth in it and Photo Booth not on the desk', !!mine && JSON.stringify(mineNow.drawn) === JSON.stringify(mineThen.drawn) && !mineNow.desk.includes('photobooth') && stored?.find((s) => s.id === mine.id)?.items.join(' ') === 'photobooth', JSON.stringify({ mineThen: mineThen.drawn, mineNow: mineNow.drawn, stored }))
  await p.locator('.menubar__login').click()
  await p.locator('.account__row', { hasText: 'Log Out' }).click()
  await p.waitForTimeout(1200)
  const out = await folders()
  check('logged out, the member’s folder is not on the desk, which is as it comes with this browser’s own folders, and Photo Booth is back up the left', !out.drawn.some((d) => d.name === 'Mine') && out.desk.includes('photobooth'), JSON.stringify(out.drawn))
  check('nothing went wrong on the way (a member)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
