// Folders made on the desk (Dom, 2 Dec, evening: "Add create folder functionality on desktop with the ability to name
// it, and then allow users to drag/drop files into these folders (should save on front-end even without an account)").
// After a Mac: a right click on the bare desk (or the desk's own menu in the bar, or the menu key on an icon) offers
// New Folder; it comes where it was asked for, named "untitled folder" with the name chosen to be typed over; Return
// keeps a name, Escape the one it had, and an empty name is "untitled folder". Its own menu has Rename and Delete
// Folder (what was in it goes back on the desk). An icon carried over it lights it, and let go there goes in: from the
// desk or the Dock; not Apps, nor another folder. It opens in a window in Portfolio's design, the Finder's (Dom, 3 Dec:
// "Clicking on a folder in the desktop should open the folder app (aka portfolio style design), rather than the finder
// app"; it was a panel like Apps' until then): titled with its name, what is in it each its icon over its name, the
// keyboard on the first; a click picks one, a double-click or Return opens it and the window stays; an empty one shows
// nothing, no words. One carried out of the window comes out of the folder, onto the desk or into the Dock; one let go
// in the window stays; one carried in from the desk and let go in the window goes in. Renamed while it is open, the
// window takes the new name; deleted, it closes. Its sidebar has the desk's folders, Back and Forward walk those it has
// shown, and closed it opens again at its beginning. It comes back over a reload. A visitor's folders, their names,
// places and contents are kept in the browser over a reload, the rest of a visitor's arrangement as before is not; a
// member's are part of their layout. axe is clean over the menu, the name field and the window, light and dark.
// Portfolio's and Wallpapers' own folders open what they always did. (src/os/layout.ts, Surface.tsx, carry.ts,
// desk-things.tsx, DeskMenu.tsx, folder-window.ts, apps/Finder.tsx)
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
  const FW = '.wf[data-app="folder"]'
  /** The folder's window as it is drawn: what it is called, what is in it, what has the keyboard. */
  const win = () => p.evaluate((FW) => {
    const w = document.querySelector(`${FW}[data-open]`)
    if (!w) return null
    const list = w.querySelector('[role="listbox"]')
    return {
      named: w.getAttribute('aria-label'), heading: w.querySelector('.heading')?.textContent ?? null, close: w.querySelector('.wf__light[data-kind="close"]')?.getAttribute('aria-label') ?? null,
      design: !!w.querySelector('.ss-window.app.pf[data-side="floating"] .pf__main .pf__icons'),
      list: list ? { role: list.getAttribute('role'), named: list.getAttribute('aria-label') } : null,
      items: [...w.querySelectorAll('.pf-file')].map((b) => `${b.getAttribute('role')}:${b.querySelector('.pf-file__name')?.textContent}`).join(' | '),
      picked: [...w.querySelectorAll('.pf-file[aria-selected="true"]')].map((b) => b.dataset.thing).join(' '),
      keys: document.activeElement?.dataset?.thing ?? null,
      side: [...w.querySelectorAll('.side-item')].map((b) => `${b.querySelector('.side-item__name')?.textContent}${b.getAttribute('aria-current') ? '*' : ''}`).join(' | '),
      back: w.querySelector('[aria-label="Back"]')?.getAttribute('aria-disabled') !== 'true', forward: w.querySelector('[aria-label="Forward"]')?.getAttribute('aria-disabled') !== 'true',
      words: w.querySelector('.pf__main')?.textContent.trim() ?? null, foot: w.querySelector('.pf__foot')?.textContent.trim() ?? null,
      front: document.querySelector('.wf[data-active]')?.dataset.app ?? null,
      portfolio: !!document.querySelector('.wf[data-app="finder"][data-open]'),
      lit: w.hasAttribute('data-drop-target'),
    }
  }, FW)
  /** A folder opened from the keyboard on its icon (which may be under the window by now). */
  const openFolder = async (sel) => {
    await p.locator(sel).focus()
    await p.keyboard.press('Enter')
    await p.waitForSelector(`${FW}[data-open]`, { timeout: 5000 })
    await p.waitForTimeout(700)
  }
  /** A place on the bare desk, clear of the windows, the icons, the widget and the Dock. */
  const bare = () => p.evaluate(() => {
    for (const [x, y] of [[640, 300], [560, 640], [980, 640], [380, 420], [1100, 300], [760, 160]]) {
      const hit = document.elementFromPoint(x, y)
      if (hit && !hit.closest('.wf, .desk__item, .dock, .aw, .menubar')) return { x, y }
    }
    return null
  })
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
    // (and, under a rule, a Mac's next two: Dom, 3 Dec, "Add Get Info (About Shrug) and Change Wallpaper options to right click")
    // (and under them Organise Desktop: Dom, 8 Dec)
    check(`${look}: a right click on the bare desk lets the desk’s menu down where it was pressed: a menu, with New Folder, Get Info, Change Wallpaper and Organise Desktop, and the keyboard on its first`, menu.role === 'menu' && menu.items === 'New Folder | Get Info | Change Wallpaper | Organise Desktop' && menu.keys === 'New Folder', JSON.stringify(menu))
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

    // ---- From the desk's own menu in the bar: a second one, at the end of the line down the right. (Since a folder was
    // made, every icon on the desk has a place of its own and there is no line to join: it is in the first place down
    // the right that nothing is on, and nothing else moves. Dom, 8 Dec. That is under Write, the last of the line, where
    // there is room for it above the desk's foot; where the line fills its column, as the seven do on a desk 900 high
    // since Figma came, it is the head of the next column to the left: src/os/layout.ts, `freeSpots`)
    if (first) {
      const before = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-desk]')].map((el) => { const r = el.getBoundingClientRect(); return [el.dataset.desk, `${Math.round(r.left)},${Math.round(r.top)}`] })))
      await p.locator('[data-menu-title="app"]').click()
      await p.locator('[data-menu="app"] [data-menu-item]', { hasText: 'New Folder' }).click()
      await p.waitForSelector('.desk__rename', { timeout: 5000 })
      await p.keyboard.press('Enter')
      await p.waitForTimeout(300)
      f = await folders()
      const second = f.drawn.find((d) => d.name === 'untitled folder')
      const placed = await p.evaluate(([id, last, head, before]) => { const a = document.querySelector(`[data-desk="${id}"]`)?.getBoundingClientRect(); const w = document.querySelector(`[data-desk="${last}"]`).getBoundingClientRect(); const h = document.querySelector(`[data-desk="${head}"]`).getBoundingClientRect(); /* (room under the last: an icon 88 high, 4 clear of it on a grid of 4, over the 116 kept at the desk’s foot) */ const room = w.bottom + 8 + 88 <= innerHeight - 116; return a ? { room, under: Math.abs(a.left - w.left) <= 1 && a.top >= w.bottom && a.top - w.bottom < 24, next: Math.abs(h.left - a.left - 100) <= 1 && Math.abs(a.top - h.top) <= 4, moved: Object.entries(before).filter(([k, v]) => { const r = document.querySelector(`[data-desk="${k}"]`)?.getBoundingClientRect(); return !r || `${Math.round(r.left)},${Math.round(r.top)}` !== v }).map(([k]) => k) } : null }, [second?.id, A.DESK[A.DESK.length - 1][0], A.DESK[0][0], before])
      check('the desk’s own menu in the bar has New Folder too (with no window open): another, “untitled folder”, in the first place down the right that nothing is on (under the last of the line where there is room for it, and otherwise at the head of the next column to the left), and nothing else moved; names may repeat', f.drawn.length === 2 && !!second && !second.inLine && !!placed && (placed.room ? placed.under : placed.next) && placed.moved.length === 0, JSON.stringify({ drawn: f.drawn, placed }))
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

    // ---- Opened: a window in Portfolio's design (the Finder's), titled with its name, with what is in it; not Portfolio
    await p.locator(`${reading}`).dblclick()
    await p.waitForSelector(`${FW}[data-open] .pf-file`, { timeout: 5000 })
    await p.waitForTimeout(700)
    let w = await win()
    check(`${look}: opened (a double-click on its icon), it is a window in Portfolio’s own design (the Finder’s: its floating sidebar, its tall bar, its icons), in front, named Papers in its frame, its head and its lights, and Portfolio is not opened`, !!w && w.design && w.named === 'Papers' && w.heading === 'Papers' && w.close === 'Close Papers' && w.front === 'folder' && !w.portfolio, JSON.stringify(w))
    check(`${look}: what is in it is a list named for it of YouTube and Mail, in the order they were put in, each its icon over its name, the first selected with the keyboard on it; the desk’s folders down its sidebar, Papers the one shown`, w.list?.role === 'listbox' && w.list.named === 'Papers' && w.items === 'option:YouTube | option:Mail' && w.picked === 'youtube' && w.keys === 'youtube' && /^(untitled folder \| )?Papers\*( \| untitled folder)?$/.test(w.side), JSON.stringify(w))
    await axe(`${look}: a folder’s window`, FW)

    // ---- Picked and opened as the Finder's are: a click picks, a double-click or Return opens, and the window stays
    await p.keyboard.press('ArrowRight')
    const arrowed = (await win()).picked
    await p.keyboard.press('Home')
    await p.keyboard.press('Enter')
    await p.waitForSelector('.wf[data-app="youtube"][data-open]', { timeout: 15000 })
    await p.waitForTimeout(600)
    w = await win()
    check(`${look}: the arrows walk what is in it (→ Mail), Home goes back to YouTube, and Return opens it, in front; the folder’s window stays open`, arrowed === 'mail' && w?.front === 'youtube' && !!w, JSON.stringify({ arrowed, w }))
    await p.locator('.wf[data-app="youtube"] button[aria-label^="Close"]').click()
    await p.waitForTimeout(600)
    await p.locator(`${FW} [data-thing="mail"]`).click()
    await p.waitForTimeout(400)
    const clicked = await win()
    await p.locator(`${FW} [data-thing="youtube"]`).dblclick()
    await p.waitForSelector('.wf[data-app="youtube"][data-open]', { timeout: 15000 })
    await p.waitForTimeout(600)
    check(`${look}: a click on Mail picks it and opens nothing; a double-click on YouTube opens it, in front`, clicked.picked === 'mail' && clicked.front === 'folder' && (await win())?.front === 'youtube', JSON.stringify(clicked))
    await p.locator('.wf[data-app="youtube"] button[aria-label^="Close"]').click()
    await p.waitForTimeout(600)

    // ---- Renamed while it is open: the window takes the new name
    await p.locator(reading).focus()
    await p.keyboard.press('Shift+F10')
    await p.locator('.desk-menu [role="menuitem"]', { hasText: 'Rename' }).click()
    await p.waitForSelector('.desk__rename', { timeout: 5000 })
    await p.keyboard.type('Letters')
    await p.keyboard.press('Enter')
    await p.waitForTimeout(400)
    w = await win()
    check(`${look}: renamed Letters from the desk’s menu while it is open, the window is called Letters, in its frame, its head and its lights`, w?.named === 'Letters' && w.heading === 'Letters' && w.close === 'Close Letters' && /Letters\*/.test(w.side), JSON.stringify(w))
    await p.locator(reading).focus()
    await p.keyboard.press('Shift+F10')
    await p.locator('.desk-menu [role="menuitem"]', { hasText: 'Rename' }).click()
    await p.waitForSelector('.desk__rename', { timeout: 5000 })
    await p.keyboard.type('Papers')
    await p.keyboard.press('Enter')
    await p.waitForTimeout(400)

    // ---- The desk's other folders down the sidebar; Back and Forward; and closed, it opens again at its beginning
    if (first) {
      await p.locator(`${FW} .side-item`, { hasText: 'untitled folder' }).click()
      await p.waitForTimeout(500)
      const empty = await win()
      check('the other folder pressed in the sidebar is shown in the same window: called “untitled folder”, and empty it shows nothing at all, no words (only its name at its foot, where the path is), as Dom’s picture of an empty folder; Back is lit', empty?.named === 'untitled folder' && empty.items === '' && empty.list === null && empty.words === '' && empty.foot === 'untitled folder' && empty.back && !empty.forward, JSON.stringify(empty))
      await axe('an empty folder’s window', FW)
      await p.locator(`${FW} [aria-label="Back"]`).click()
      await p.waitForTimeout(400)
      const back = await win()
      check('Back shows Papers again, and Forward is lit', back?.named === 'Papers' && back.items === 'option:YouTube | option:Mail' && !back.back && back.forward, JSON.stringify(back))
      await p.locator(`${FW} [data-thing="mail"]`).click()
      await p.locator(`${FW} .wf__light[data-kind="close"]`).click()
      await p.waitForTimeout(800)
      await openFolder(reading)
      const again = await win()
      check('closed and opened again it begins again (os/reopen.ts): on Papers with nothing behind it or ahead, the first thing selected', again?.named === 'Papers' && !again.back && !again.forward && again.picked === 'youtube' && again.keys === 'youtube', JSON.stringify(again))
    }

    // ---- Carried out of the window: it comes out of the folder, and the window stays. Let go in the window, it stays in
    const inside = await p.evaluate((FW) => { const r = document.querySelector(`${FW} .pf__icons`).getBoundingClientRect(); return { x: Math.round(r.right - 40), y: Math.round(r.bottom - 30) } }, FW)
    await carry(`${FW} [data-thing="youtube"] .pf-file__icon`, inside)
    w = await win()
    f = await folders()
    check(`${look}: YouTube carried about inside the window and let go there stays in the folder`, w?.items === 'option:YouTube | option:Mail' && !f.desk.includes('youtube'), JSON.stringify({ w, desk: f.desk }))
    const spot = await bare()
    const during = await carry(`${FW} [data-thing="mail"] .pf-file__icon`, spot, () => p.locator(`${FW}[data-open]`).count())
    f = await folders()
    w = await win()
    const mail = await p.evaluate(() => { const r = document.querySelector('.desk-free [data-desk="mail"]')?.getBoundingClientRect(); return r ? { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) } : null })
    check(`${look}: Mail carried out of the window onto the bare desk is on the desk where it was let go, out of the folder; the window stayed open all the while, and shows YouTube alone`, during === 1 && !!spot && !!mail && Math.abs(mail.x - spot.x) <= 40 && Math.abs(mail.y - spot.y) <= 50 && w?.items === 'option:YouTube', JSON.stringify({ spot, during, mail, w }))
    await away()

    // ---- Carried in from the desk and let go in the window: it goes in, as onto the folder's icon
    const into = await p.evaluate((FW) => { const r = document.querySelector(`${FW} .pf__main`).getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height - 40) } }, FW)
    const winLit = await carry('.desk-free [data-desk="mail"] .desk__icon', into, () => win().then((x) => x?.lit))
    f = await folders()
    w = await win()
    check(`${look}: Mail carried from the desk over the open window lights it, and let go there goes into the folder: in the window, and off the desk`, winLit === true && w?.items === 'option:YouTube | option:Mail' && !f.desk.includes('mail') && (await p.evaluate(() => !document.querySelector('[data-drop-target]'))), JSON.stringify({ winLit, w, desk: f.desk }))
    await away()
    // (and out of it again into the Dock, as from the panel before)
    const dockAt = await p.evaluate(() => { const r = document.querySelector('.dock [data-dock-app="messages"]').getBoundingClientRect(); return { x: Math.round(r.right + 4), y: Math.round(r.top + r.height / 2) } })
    await carry(`${FW} [data-thing="mail"] .pf-file__icon`, dockAt)
    f = await folders()
    check(`${look}: Mail carried out of the window into the Dock is in the Dock, out of the folder`, /mail/.test(f.dock) && (await win())?.items === 'option:YouTube', JSON.stringify({ dock: f.dock }))
    await away()

    // ---- Kept, for a visitor: over a reload the folders are where they were, named, with what is in them
    const before = await folders()
    await p.reload({ waitUntil: 'load' })
    await p.waitForSelector('[data-desk="apps"]', { timeout: 20000 })
    await p.waitForTimeout(1500)
    const after = await folders()
    check(`${look}: for a visitor, after a reload, the folders are as they were: their names, their places, and YouTube still in Papers and not on the desk (the rest of a visitor’s arrangement is as it comes, as before: Mail is in the Dock)`, JSON.stringify(after.drawn) === JSON.stringify(before.drawn) && !after.desk.includes('youtube') && after.kept.folders.find((k) => k.id === made.id)?.items.join(' ') === 'youtube' && /mail/.test(after.dock), JSON.stringify({ before: before.drawn, after: after.drawn, kept: after.kept }))
    w = await win()
    check(`${look}: and the folder’s window is back as it was left, open on Papers`, w?.named === 'Papers' && w.items === 'option:YouTube', JSON.stringify(w))

    // ---- Deleted: the window closes; what was in it goes back on the desk, in the line; nothing is lost
    await p.locator(reading).focus()
    await p.keyboard.press('Shift+F10')
    await p.locator('.desk-menu [role="menuitem"]', { hasText: 'Delete Folder' }).click()
    await p.waitForTimeout(900)
    f = await folders()
    // (in the first place down the right that nothing is on, since everything on the desk has a place of its own: Dom, 8 Dec)
    const back = await p.evaluate(() => { const me = document.querySelector('[data-desk="youtube"]')?.getBoundingClientRect(); return me ? [...document.querySelectorAll('[data-desk]')].filter((el) => el.dataset.desk !== 'youtube').filter((el) => { const r = el.getBoundingClientRect(); return me.left < r.right && me.right > r.left && me.top < r.bottom && me.bottom > r.top }).map((el) => el.dataset.desk) : null })
    check(`${look}: Delete Folder while its window is open closes the window, takes the folder away, and YouTube, which was in it, is back on the desk, down the right, on nothing`, (await p.locator(`${FW}[data-open]`).count()) === 0 && !f.drawn.some((d) => d.id === made.id) && Array.isArray(back) && back.length === 0, JSON.stringify({ f, back }))
    // (and the desk's own folders open what they always did: Portfolio the Finder on the portfolio, Wallpapers its window)
    if (first) {
      await p.locator('[data-desk="portfolio"]').focus()
      await p.keyboard.press('Enter')
      await p.waitForSelector('.wf[data-app="finder"][data-open]', { timeout: 10000 })
      await p.locator('[data-desk="wallpapers"]').focus()
      await p.keyboard.press('Enter')
      await p.waitForSelector('.wf[data-app="wallpapers"][data-open]', { timeout: 10000 })
      await p.waitForTimeout(600)
      check('Portfolio’s own folder on the desk still opens Portfolio, and Wallpapers’ its own window; neither is a folder’s window', (await p.locator(`${FW}[data-open]`).count()) === 0)
    }
    check(`${look}: nothing went wrong on the way`, A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
    await t.ctx.close()
  }

  // ---- The bare desk's menu, under New Folder: Get Info, which is About Shrug, and Change Wallpaper, which is Wallpapers
  // (Dom, 3 Dec: "Add Get Info (About Shrug) and Change Wallpaper options to right click")
  t = await A.open(browser, { device: 'desktop', base: BASE, goto: false, colorScheme: 'dark' })
  p = t.page
  await p.goto(`${BASE}?still&empty`, { waitUntil: 'load' })
  await p.waitForSelector('[data-desk="apps"]', { timeout: 20000 })
  await p.waitForTimeout(1500)
  /** Every icon on the desk, by id: where it is drawn. */
  const deskAt = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.desk [data-desk], .desk-free [data-desk]')].map((el) => { const r = el.getBoundingClientRect(); return [el.dataset.desk, `${Math.round(r.left)},${Math.round(r.top)}`] })))
  const asCame = await deskAt()
  const inFront = () => p.evaluate(() => ({ app: document.querySelector('.wf[data-active]')?.dataset.app ?? null, menu: document.querySelectorAll('.desk-menu').length }))
  await p.mouse.click(700, 420, { button: 'right' })
  await p.waitForSelector('.desk-menu', { timeout: 5000 })
  const ruled = await p.evaluate(() => [...document.querySelector('.desk-menu').children].map((el) => (el.getAttribute('role') === 'separator' ? '—' : el.textContent)).join(' | '))
  await p.keyboard.press('ArrowDown')
  const second = await p.evaluate(() => document.activeElement?.textContent ?? null)
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  const info = await inFront()
  check('the bare desk’s menu has a rule under New Folder, then Get Info and Change Wallpaper, and under Change Wallpaper, Organise Desktop; the arrow goes to Get Info, and Enter on it opens About Shrug in front and puts the menu away', ruled === 'New Folder | — | Get Info | Change Wallpaper | Organise Desktop' && second === 'Get Info' && info.app === 'about' && info.menu === 0 && (await p.locator('.wf[data-app="about"][data-open]').count()) === 1, JSON.stringify({ ruled, second, info }))
  await p.locator('.wf[data-app="about"] button[aria-label^="Close"]').click({ force: true })
  await p.waitForTimeout(600)
  await p.mouse.click(700, 420, { button: 'right' })
  await p.locator('.desk-menu [role="menuitem"]', { hasText: 'Change Wallpaper' }).click()
  await p.waitForTimeout(900)
  const paper = await inFront()
  check('Change Wallpaper opens Wallpapers in front and puts the menu away', paper.app === 'wallpapers' && paper.menu === 0 && (await p.locator('.wf[data-app="wallpapers"][data-open]').count()) === 1, JSON.stringify(paper))
  // (an icon's own menu is as it was: these two are the desk's)
  await p.locator('.wf[data-app="wallpapers"] button[aria-label^="Close"]').click({ force: true })
  await p.waitForTimeout(600)
  await p.locator('[data-desk="apps"]').click({ button: 'right' })
  await p.waitForSelector('.desk-menu', { timeout: 5000 })
  const onIcon = await p.evaluate(() => [...document.querySelectorAll('.desk-menu [role="menuitem"]')].map((b) => b.textContent).join(' | '))
  check('an icon’s own menu does not have them: Open, and New Folder', onIcon === 'Open | New Folder', onIcon)
  await p.keyboard.press('Escape')
  await away()

  // ---- Organise Desktop (Dom, 8 Dec: "Add 'Organise Desktop' inside the right click desktop options below Change Wallpaper
  // which organises the apps"): the desk moved about (a folder made, Write put in it, Netflix, Apps and Photo Booth dragged
  // about, Mail taken out of the Dock), then put back as it comes: every icon where it came, what has come out onto the
  // desk after the line's own, then the folder; nothing taken off the desk, the Dock as it is, the folder still holding Write
  await p.mouse.click(640, 300, { button: 'right' })
  await p.locator('.desk-menu [role="menuitem"]', { hasText: 'New Folder' }).click()
  await p.waitForSelector('.desk__rename', { timeout: 5000 })
  await p.keyboard.type('Kept')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(300)
  const kept = (await folders()).drawn.find((d) => d.name === 'Kept')
  await carry('[data-desk="write"] .desk__icon', `[data-folder="${kept.id}"] .desk__icon`)
  await carry('[data-desk="netflix"] .desk__icon', { x: 900, y: 520 })
  await carry('[data-desk="apps"] .desk__icon', { x: 420, y: 360 })
  await carry('[data-desk="photobooth"] .desk__icon', { x: 1000, y: 260 })
  await carry('.dock [data-dock-app="mail"]', { x: 560, y: 560 })
  await away()
  const moved = await deskAt()
  const dockThen = (await folders()).dock
  const spot = await bare()
  await p.mouse.click(spot.x, spot.y, { button: 'right' })
  await p.waitForSelector('.desk-menu', { timeout: 5000 })
  await p.locator('.desk-menu [role="menuitem"]', { hasText: 'Organise Desktop' }).click()
  await p.waitForTimeout(700)
  const tidy = await deskAt()
  const tidied = await folders()
  // (what stands out of the line, Apps in its corner and the three up the left over it, is where it came. The line itself is
  // laid out as the desk lays out so many (src/os/wm.ts, `deskRows` and `deskPlaces`): after Organise it holds eight, the
  // seven it came with but Write, which is in the folder, and Mail and the folder, which have come onto the desk; and
  // where a column takes seven, eight are two columns shared out evenly, four and four, as seven are four and three on a
  // desk 720 high. So its head is where it came, and it runs down the right and on into the column beside it)
  const line = await p.evaluate(() => [...document.querySelectorAll('.desk [data-desk]')].map((el) => { const r = el.getBoundingClientRect(); return { id: el.dataset.desk, x: Math.round(r.left), y: Math.round(r.top) } }))
  const apart = Object.keys(asCame).filter((id) => !line.some((one) => one.id === id) && id !== 'write')
  const same = apart.filter((id) => tidy[id] !== asCame[id]).map((id) => `${id} ${asCame[id]} -> ${tidy[id]}`)
  const columns = [...new Set(line.map((one) => one.x))].sort((a, b) => b - a).map((x) => line.filter((one) => one.x === x))
  const counts = columns.map((c) => c.length)
  const even = Math.max(...counts) - Math.min(...counts) <= 1 && counts.every((n, i) => i === 0 || n <= counts[i - 1])
  const inTurn = columns.flat().map((one) => one.id).join(' ') === line.map((one) => one.id).join(' ') && columns.every((c) => c.every((one, i) => i === 0 || one.y > c[i - 1].y))
  const headed = columns.length > 0 && tidy[columns[0][0].id] === asCame[columns[0][0].id] && columns[0][0].x === line[0].x && columns.every((c) => Math.abs(c[0].y - columns[0][0].y) <= 1)
  const order = line.map((one) => one.id).join(' ')
  check('the desk moved about first: Netflix, Apps and Photo Booth are not where they came, and Mail is on the desk', moved.netflix !== asCame.netflix && moved.apps !== asCame.apps && moved.photobooth !== asCame.photobooth && !!moved.mail, JSON.stringify(moved))
  check('Organise Desktop puts every icon back where it came, Apps in its corner and the three up the left over it; the line is laid out afresh down the right from where its head came, eight of them in two columns of four, the right one first', apart.length === 4 && same.length === 0 && (await p.locator('.desk-free .desk__cell[data-corner="left"] [data-desk="apps"]').count()) === 1 && headed && even && inTurn && counts.join('+') === '4+4', `${same.join(' | ')} ${JSON.stringify({ apart, counts, headed, inTurn })}`)
  check('…and what has come onto the desk since is in the line down the right after its own, where Write stood, then the folder; nothing is taken off the desk', order === `${A.DESK.map(([id]) => id).filter((id) => id !== 'write').join(' ')} mail ${kept.id}`, JSON.stringify({ order }))
  check('…the Dock is as it was, and the folder still holds Write', tidied.dock === dockThen && !/mail/.test(tidied.dock) && JSON.stringify(tidied.kept?.folders?.find((k) => k.id === kept.id)?.items) === '["write"]' && !tidied.desk.includes('write'), JSON.stringify({ dock: tidied.dock, dockThen, kept: tidied.kept }))
  // (and the next drag leaves the rest where Organise Desktop put them)
  const tidyNow = await deskAt()
  await carry('[data-desk="youtube"] .desk__icon', { x: 860, y: 300 })
  const after = await deskAt()
  const shifted = Object.keys(tidyNow).filter((id) => id !== 'youtube' && after[id] !== tidyNow[id])
  check('…and after it, an icon dragged moves nothing else', shifted.length === 0, shifted.join(' '))
  check('nothing went wrong on the way (the desk’s menu)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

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
