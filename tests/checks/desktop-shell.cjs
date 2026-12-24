// The desktop shell's fixes, checked: the screen saver, windows, the menu bar, the Dock, the desk's icons, news of a reply.
//   node desktop-shell.cjs [base] [only: saver|windows|touch|menus|keys|news]
// Exits non-zero if any check fails.
const { A, mid, tap, tapAt, swipe, press, windows, win, until, pick, openMenu, menuItem } = require('./touch-kit.cjs')
const path = require('path')
const BASE = process.argv[2] || process.env.BASE || 'http://127.0.0.1:5173/'
const only = process.argv[3]
const OUT = A.OUT
require('fs').mkdirSync(OUT, { recursive: true })

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail ? '  ' + String(detail).slice(0, 360) : ''))
}

let browser
const fresh = async (device, query = 'still', opts = {}) => {
  const t = await A.open(browser, { device, base: BASE, query, ...opts })
  await t.page.waitForFunction(() => !document.getElementById('boot') && !!document.querySelector('.os[data-booted]'), null, { timeout: 30000 })
  await t.page.waitForTimeout(opts.settle ?? 900)
  return t
}
const saverOn = (page) => page.evaluate(() => !!document.querySelector('.saver')?.hasAttribute('data-on'))
const focusIs = (page) =>
  page.evaluate(() => {
    const el = document.activeElement
    if (!el || el === document.body) return 'BODY'
    const w = el.closest('.wf')
    return (w ? `wf:${w.dataset.app}` : el.closest('.dock') ? `dock:${el.dataset.dockApp ?? 'link'}` : el.closest('.menubar') ? `menubar:${el.dataset.menuTitle ?? 'item'}` : el.closest('.desk') ? 'desk' : el.classList.contains('saver') ? 'saver' : el.tagName) + (el.closest('[inert]') ? ' (inert)' : '')
  })
const rects = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.wf[data-open]')].map((w) => { const r = w.getBoundingClientRect(); return [w.dataset.app, [r.x, r.y, r.width, r.height].map(Math.round).join(',')] })))
/** Chooses a menu item with the mouse. */
const choose = async (page, menu, label) => {
  await page.click(`[data-menu-title="${menu}"]`)
  await page.waitForTimeout(260)
  const item = page.locator(`[data-menu="${menu}"] [data-menu-item]`, { hasText: label }).first()
  await item.click()
  await page.waitForTimeout(350)
}
/** Chooses a menu item with the keyboard: the title focused, Enter, arrows to the item, Enter. */
const chooseByKeys = async (page, menu, label) => {
  await page.focus(`[data-menu-title="${menu}"]`)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(260)
  for (let i = 0; i < 20; i++) {
    const at = await page.evaluate(() => document.activeElement?.textContent?.trim())
    if (at === label) break
    await page.keyboard.press('ArrowDown')
  }
  await page.keyboard.press('Enter')
  await page.waitForTimeout(450)
}

const parts = {
  // ---- The screen saver ----
  async saver() {
    // Any key wakes it, and that key does nothing else
    for (const k of ['a', 'Shift', 'Enter', 'Space', 'Escape', 'Tab', 'ArrowDown']) {
      const t = await fresh('desktop', 'still&saver', { settle: 1300 })
      const before = await saverOn(t.page)
      await t.page.keyboard.press(k)
      await t.page.waitForTimeout(250)
      const typed = await t.page.evaluate(() => [...document.querySelectorAll('.wf input, .wf textarea')].map((f) => f.value).join(''))
      check(`saver: "${k}" wakes it and does nothing else`, before && !(await saverOn(t.page)) && typed === '', `before ${before}, typed "${typed}"`)
      await t.ctx.close()
    }
    let t = await fresh('desktop', 'still&saver', { settle: 1300 })
    await t.page.keyboard.press('Control+b')
    await t.page.keyboard.press('Alt+b')
    await t.page.waitForTimeout(200)
    check('saver: a key held with Ctrl or Alt is left alone (it stays on)', await saverOn(t.page))
    const state = await t.page.evaluate(() => {
      const s = document.querySelector('.saver')
      return { role: s.getAttribute('role'), name: s.getAttribute('aria-label'), desk: document.querySelector('.os__desk')?.hasAttribute('inert'), focus: document.activeElement === s, time: s.querySelector('.saver__time').textContent, reel: s.querySelector('.reel')?.dataset.reel ?? null, count: +(s.querySelector('.reel')?.dataset.count ?? 0), lit: s.querySelectorAll('.reel .reel__slide[data-front][data-lit]').length, kind: s.querySelector('.reel .reel__slide[data-front]')?.dataset.kind ?? null, sky: s.querySelectorAll('.saver__sky').length, who: s.querySelectorAll('.saver__who, .saver__said, .saver__name, .saver__role').length, foot: [...s.querySelector('.saver__foot').children].map((el) => el.className).join() + (s.querySelector('.saver__foot').hasAttribute('data-plain') ? ' plain' : ''), hint: s.querySelector('.saver__hint').textContent, hintOpacity: getComputedStyle(s.querySelector('.saver__hint')).opacity, title: document.title }
    })
    check('saver: a dialog with a name, holding the keyboard, the desk inert under it', state.role === 'dialog' && state.name === 'Screen saver' && state.desk === true && state.focus, JSON.stringify(state))
    check('saver: the clock has no AM or PM', /^\d{1,2}:\d{2}$/.test(state.time), state.time)
    // (since 8 Dec today's turns through the skies and Wallpapers' pictures behind its clock, os/Reel.tsx, in place of the
    // dark sky; and the people from the group chat no longer pass by with what they said. 2002's keeps both: era.cjs)
    check('saver: behind its clock, the skies and Wallpapers’ pictures in turn, one in front and lit; no dark sky, no one passing by with what they said, and only the hint at its foot', !!state.reel && state.count > 1 && state.lit === 1 && /^(sky|picture)$/.test(state.kind ?? '') && state.sky === 0 && state.who === 0 && state.foot === 'saver__hint plain', JSON.stringify(state))
    // (85% since 8 Dec, with a soft shadow: it stands over the reel’s pictures now, which may be pale there; styles/reel.css)
    check('saver: hint for a mouse and keys, at 85% over the reel’s pictures', state.hint === 'Move, click or press a key to wake' && state.hintOpacity === '0.85', state.hint + ' ' + state.hintOpacity)
    check('saver: the title is the site\'s own while it is on', state.title === 'Shrug', state.title)
    await t.page.screenshot({ path: path.join(OUT, 'saver-on.png') })
    await t.ctx.close()

    // Nothing of the reel is drawn, or fetched, until it first comes on (os/Reel.tsx: "a screen that has never been up
    // (the screen saver, most visits) has fetched nothing at all"); then it comes on with a slide there at once, and
    // woken and started again it is on the same one
    t = await fresh('desktop', 'still', { settle: 7000 })
    const fetched = []
    t.page.on('request', (r) => { const path = new URL(r.url()).pathname; if (/^\/lock\//.test(path) || /^\/wallpapers\/sections\//.test(path)) fetched.push(path) })
    const reel = () => t.page.evaluate(() => { const el = document.querySelector('.saver .reel'); return el ? { at: el.dataset.reel, slides: el.querySelectorAll('.reel__slide').length, lit: el.querySelectorAll('.reel__slide[data-front][data-lit]').length, who: document.querySelectorAll('.saver__who').length, opacity: Math.round(+getComputedStyle(document.querySelector('.saver')).opacity * 100) / 100 } : null })
    const unseen = { reel: await reel(), had: await t.page.evaluate(() => performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname).filter((path) => /^\/lock\//.test(path))) }
    check('saver: seven seconds into a visit, before it has come on, its reel is there with nothing drawn in it, and nothing of it has been fetched', !!unseen.reel && unseen.reel.slides === 0 && unseen.had.length === 0 && fetched.length === 0, JSON.stringify({ unseen, fetched }))
    await choose(t.page, 'mark', 'Start Screen Saver')
    await t.page.waitForFunction(() => !!document.querySelector('.saver[data-on] .reel .reel__slide[data-front][data-lit]'), null, { timeout: 10000 }).catch(() => {})
    // (it fades up over 1.2 seconds)
    await t.page.waitForTimeout(1400)
    const up = await reel()
    check('…started, it comes on with a slide in front and lit at once, and no one passing by', (await saverOn(t.page)) && !!up?.at && up.lit === 1 && up.who === 0 && up.opacity > 0.9 && fetched.length > 0, JSON.stringify({ up, fetched: fetched.slice(0, 4) }))
    await t.page.keyboard.press('a')
    await t.page.waitForTimeout(600)
    const woken = { ...(await reel()), on: await saverOn(t.page) }
    await choose(t.page, 'mark', 'Start Screen Saver')
    await t.page.waitForTimeout(1500)
    const upAgain = await reel()
    check('…woken, it is off; started again, it is on with the slide it was woken on, lit', !woken.on && (await saverOn(t.page)) && upAgain?.at === woken.at && upAgain.lit === 1 && upAgain.opacity > 0.9, JSON.stringify({ woken, upAgain }))
    await t.ctx.close()

    // Started from the menu with the keyboard, woken with a key: the keyboard is somewhere real
    t = await fresh('desktop', 'still')
    await chooseByKeys(t.page, 'mark', 'Start Screen Saver')
    await t.page.waitForTimeout(700)
    const started = await saverOn(t.page)
    await t.page.keyboard.press('a')
    await t.page.waitForTimeout(400)
    const after = await focusIs(t.page)
    check('saver: from the menu by keyboard, then a key -> awake, focus in the window in front', started && !(await saverOn(t.page)) && after === 'wf:messages', `started ${started}, focus ${after}`)
    check('…and the desk is live again', !(await t.page.evaluate(() => document.querySelector('.os__desk').hasAttribute('inert'))))
    await t.ctx.close()

    // It waits for the conversation: not on while replies arrive; on once they are paused and the desk is still
    t = await fresh('desktop', 'idle=4', { settle: 0 })
    await t.page.waitForTimeout(11000)
    const mid1 = { on: await saverOn(t.page), replies: await t.page.evaluate(() => document.querySelectorAll('.chat__thread [data-person]:not([data-typing])').length) }
    check('saver: with a 4s wait, still off 11s in while the conversation arrives', !mid1.on, JSON.stringify(mid1))
    await choose(t.page, 'mark', 'Pause Replies')
    await t.page.mouse.move(700, 500)
    await t.page.waitForTimeout(6500)
    check('…and on once the replies are paused and nothing has moved for the wait', await saverOn(t.page))
    await t.ctx.close()

    // Never, chosen from the menu, is kept; ?idle still wins
    t = await fresh('desktop', 'still')
    const radios = async () => t.page.evaluate(() => [...document.querySelectorAll('[data-menu="mark"] [role="menuitemradio"]')].map((r) => `${r.getAttribute('aria-label')}=${r.getAttribute('aria-checked')}`).join(' | '))
    const first = await radios()
    await choose(t.page, 'mark', 'Never')
    const kept = await t.page.evaluate(() => { try { return localStorage.getItem('shrug:saver') } catch { return 'no storage' } })
    await t.page.reload()
    await t.page.waitForFunction(() => !document.getElementById('boot') && !!document.querySelector('.os[data-booted]'))
    await t.page.waitForTimeout(600)
    const second = await radios()
    check('saver: the mark\'s menu offers After 2½ Minutes / Never, and Never is kept', /After 2½ Minutes=true/.test(first) && /Never=false/.test(first) && kept === 'never' && /Never=true/.test(second), `${first} -> ${kept} -> ${second}`)
    await t.page.goto(BASE + '?still&idle=3')
    await t.page.waitForFunction(() => !document.getElementById('boot') && !!document.querySelector('.os[data-booted]'))
    await choose(t.page, 'mark', 'Pause Replies')
    await t.page.waitForTimeout(4600)
    check('saver: ?idle= still starts it, whatever was chosen', await saverOn(t.page), await radios())
    await t.ctx.close()
  },

  // ---- Windows ----
  async windows() {
    // Shrink and grow back: windows return to where they were put
    let t = await fresh('desktop', 'still&open=portfolio,faqs')
    await t.page.waitForTimeout(700)
    const drag = async (id, dx, dy) => {
      const b = await t.page.evaluate((id) => { const r = document.querySelector(`.wf[data-app="${id}"] .ss-window__bar, .wf[data-app="${id}"] .ss-window__side-top`).getBoundingClientRect(); return { x: r.x + r.width - 30, y: r.y + 8 } }, id)
      await t.page.mouse.move(b.x, b.y)
      await t.page.mouse.down()
      await t.page.mouse.move(b.x + dx, b.y + dy, { steps: 6 })
      await t.page.mouse.up()
      await t.page.waitForTimeout(200)
    }
    await drag('notes', 240, 170)
    await drag('finder', 180, 120)
    const before = await rects(t.page)
    await t.page.setViewportSize({ width: 760, height: 480 })
    await t.page.waitForTimeout(500)
    const small = await t.page.evaluate(() => [...document.querySelectorAll('.wf[data-open]')].every((w) => { const r = w.getBoundingClientRect(); return r.left >= 0 && r.top >= 28 && r.right <= innerWidth && r.bottom <= innerHeight - 82 + 1 }))
    await t.page.setViewportSize({ width: 1440, height: 900 })
    await t.page.waitForTimeout(500)
    const back = await rects(t.page)
    check('windows: all on the desk when the browser shrinks', small, JSON.stringify(before))
    check('windows: back where they were put when it grows again', JSON.stringify(before) === JSON.stringify(back), JSON.stringify(before) + ' -> ' + JSON.stringify(back))
    await t.ctx.close()

    // Small desks: a margin all round
    for (const [w, h] of [[760, 600], [900, 480], [853, 480], [1024, 576], [1280, 500]]) {
      t = await fresh({ w, h, dpr: 1 }, 'still&open=portfolio,faqs,case-studies,wallpapers,settings')
      await t.page.waitForTimeout(600)
      const tight = await t.page.evaluate(() => [...document.querySelectorAll('.wf[data-open]')].map((el) => { const r = el.getBoundingClientRect(); return { id: el.dataset.app, l: Math.round(r.left), t: Math.round(r.top - 28), r: Math.round(innerWidth - r.right), b: Math.round(innerHeight - 82 - r.bottom) } }).filter((m) => m.l < 8 || m.t < 8 || m.r < 8 || m.b < 8))
      check(`windows: at ${w}x${h} every window opens at least 8px from each edge`, tight.length === 0, JSON.stringify(tight))
      if (w === 760) await t.page.screenshot({ path: path.join(OUT, 'small-760x600.png') })
      await t.ctx.close()
    }

    // A big desk: a new window lands beside what is open, not on the same pile
    for (const device of ['fhd', 'ultrawide', 'uhd']) {
      t = await fresh(device, 'still')
      const open = async (id) => { await t.page.click(`[data-dock-app="${id}"]`); await t.page.waitForTimeout(650) }
      await open('finder')
      await open('notes')
      const r = await t.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.wf[data-open]')].map((w) => { const b = w.getBoundingClientRect(); return [w.dataset.app, { x: b.x, y: b.y, w: b.width, h: b.height }] })))
      const shared = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
      const worst = Math.max(shared(r.finder, r.messages) / (r.finder.w * r.finder.h), shared(r.notes, r.messages) / (r.notes.w * r.notes.h), shared(r.notes, r.finder) / (r.notes.w * r.notes.h))
      // (72% while the desk had two icons to keep clear of. With the Wallpapers folder there are three, and a window
      // that keeps clear of the taller column sits a little further over its neighbour: 77% on the smallest of these desks)
      check(`windows: on ${device} no new window opens on the same pile (at most 80% of it over another; they used to be 90% and more)`, worst <= 0.8, `worst overlap ${(worst * 100).toFixed(0)}% ` + JSON.stringify(await rects(t.page)))
      if (device === 'fhd') await t.page.screenshot({ path: path.join(OUT, 'big-fhd.png') })
      await t.ctx.close()
    }
    // A laptop keeps its nudged pile, wholly on the desk
    t = await fresh('laptop', 'still&open=portfolio,faqs,wallpapers')
    await t.page.waitForTimeout(500)
    check('windows: on a laptop all open on the desk', await t.page.evaluate(() => [...document.querySelectorAll('.wf[data-open]')].every((w) => { const r = w.getBoundingClientRect(); return r.left >= 8 && r.top >= 36 && r.right <= innerWidth - 8 && r.bottom <= innerHeight - 90 })), JSON.stringify(await rects(t.page)))
    await t.ctx.close()

    // How much of a window lies on something that sits on the desk, in px²
    const lying = (page, id, on) => page.evaluate(([id, on]) => { const a = document.querySelector(`.wf[data-app="${id}"]`).getBoundingClientRect(); return [...document.querySelectorAll(on)].filter((el) => el.getClientRects().length).map((el) => { const b = el.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))) }) }, [id, on])
    // A new window keeps off the widget in the desk's corner, as it keeps off the icons: beside it or under it
    // (the widget in that corner is the art's now, 46 down and 18 in, where San Francisco's was: the weather is
    // an app in Apps, and today's desk has no widget for it. Dom, 30 Nov and 1 Dec. 205 square since 3 Dec,
    // between its small size and its large one: Dom, "somewhere in the middle size wise of small + large")
    for (const [w, h] of [[1440, 900], [1280, 720], [1920, 1080]]) {
      t = await fresh({ w, h, dpr: 1 }, 'still')
      const on = (await lying(t.page, 'messages', '.aw'))[0] ? ['messages'] : []
      const widget = await t.page.evaluate(() => { const el = document.querySelector('.aw'); const r = el?.getClientRects().length ? el.getBoundingClientRect() : null; return { art: r ? [r.left, r.top, r.width, r.height].map(Math.round).join() : null, weather: document.querySelectorAll('.sf').length } })
      // (the Dock's three other apps of that size: the stores in the Dock (Own, Read, My VIP) open windows as wide as the store was drawn, which store-window.cjs looks at.
      // Wallpapers was here while it was a folder's window; since 8 Dec it is an app drawn as wide as the stores, 1120 across, and like Own's its window lies over the widget's edge: desk-extras.cjs)
      for (const id of ['finder', 'notes', 'terminal']) {
        // (Case Studies is in Apps since 2 Dec: Dom)
        if (id === 'terminal') await A.fromApps(t.page, 'terminal')
        else await t.page.click(`[data-dock-app="${id}"]`)
        await t.page.waitForTimeout(650)
        if ((await lying(t.page, id, '.aw'))[0]) on.push(id)
      }
      check(`windows: at ${w}x${h} no window opens over the widget in the desk's corner, which is the art's, where San Francisco's was`, widget.art === '18,46,205,205' && widget.weather === 0 && on.length === 0, `over it: ${on.join(', ') || 'none'} ${JSON.stringify(widget)} ` + JSON.stringify(await rects(t.page)))
      await t.ctx.close()
    }
    // And off the icons up the left (ModRetro, Photo Booth, Hall of Fame and Apps), as it keeps off the line down the
    // right, on a desk 1440 across and wider: every window opened there with the conversation open, which is what puts
    // a window against the desk's left edge. (Until 24 Dec one that opened there under the widget covered all three.)
    // On a laptop's desk nothing has moved: there these two were clear already
    for (const [w, h] of [[1440, 900], [1920, 1080], [1280, 720]]) {
      const on = []
      const at = {}
      for (const id of w === 1280 ? ['notes', 'about'] : ['notes', 'about', 'finder', 'terminal', 'portal', 'updates', 'investors']) {
        t = await fresh({ w, h, dpr: 1 }, 'still')
        if (id === 'about') await choose(t.page, 'mark', 'About Shrug')
        else if (['notes', 'finder'].includes(id)) await t.page.click(`[data-dock-app="${id}"]`)
        else await A.fromApps(t.page, id)
        await t.page.waitForTimeout(700)
        const over = await lying(t.page, id, '.desk-free .desk__item, .desk .desk__item')
        if (over.length < 11 || over.some((v) => v > 0)) on.push(id)
        at[id] = Object.values(await t.page.evaluate((id) => { const r = document.querySelector(`.wf[data-app="${id}"]`).getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round) }, id)).join()
        if (id === 'notes') await t.page.screenshot({ path: path.join(OUT, `left-${w}.png`) })
        await t.ctx.close()
      }
      check(`windows: at ${w}x${h} a window opened beside the conversation lies on none of the desk's icons, up the left or down the right`, on.length === 0, `on them: ${on.join(', ') || 'none'} ${JSON.stringify(at)}`)
    }
    // A small desk: the conversation, which opens by itself, opens narrower rather than on the desk's icons, its list still beside it
    // (the icons are never drawn smaller, so on a desk too short for one line of the eight they are in two, or
    // three. Where that leaves less beside them than the conversation's list needs, it opens at that least
    // width against the desk's far side, and lies on the nearest of their lines: the line at the desk's edge,
    // which is the first of them, is always clear)
    // (the icons here are the eight in the line. Apps is not in it: it is by itself in the desk's
    // bottom left corner (the right until 2 Dec), beside the Dock, and the conversation is never on it: where it would
    // be, it opens shorter, ending over it. Dom, 30 Nov and 2 Dec)
    for (const [w, h] of [[760, 600], [900, 650], [1000, 700]]) {
      t = await fresh({ w, h, dpr: 1 }, 'still')
      const over = await lying(t.page, 'messages', '.desk .desk__item')
      const bench = await lying(t.page, 'messages', '.desk-free [data-desk="apps"]')
      const chat = await t.page.evaluate(() => { const el = document.querySelector('.wf[data-app="messages"]'); const side = el.querySelector('.chat-side'); const lefts = [...document.querySelectorAll('.desk .desk__item')].map((i) => Math.round(i.getBoundingClientRect().left)); const left = Math.min(...lefts); return { wide: Math.round(el.getBoundingClientRect().width), list: !!side && side.getBoundingClientRect().width > 120, room: Math.round(left - 12 - 8), edge: lefts.map((l) => l === Math.max(...lefts)) } })
      if (chat.room >= 560) check(`windows: at ${w}x${h} the conversation opens beside the desk's icons, not on them nor on Apps in its corner, and keeps its list`, over.length === A.DESK.length && over.every((v) => v === 0) && bench.length === 1 && bench[0] === 0 && chat.wide >= 560 && chat.list, JSON.stringify({ over, bench, ...chat }) + ' ' + JSON.stringify(await rects(t.page)))
      else check(`windows: at ${w}x${h}, with ${chat.room}px beside the desk's lines of icons, the conversation opens at its least width, clear of the line at the desk's edge and of Apps in its corner, and keeps its list`, over.length === A.DESK.length && over.every((v, i) => !chat.edge[i] || v === 0) && bench.length === 1 && bench[0] === 0 && chat.wide === 560 && chat.list, JSON.stringify({ over, bench, ...chat }) + ' ' + JSON.stringify(await rects(t.page)))
      await t.ctx.close()
    }

    // Bring All to Front brings forward what is on the desk: a window put away in the Dock stays there
    t = await fresh('desktop', 'still&open=portfolio,faqs')
    await t.page.waitForTimeout(500)
    await t.page.click('.wf[data-app="notes"] .wf__light[data-kind="min"]')
    await t.page.waitForTimeout(700)
    await choose(t.page, 'window', 'Bring All to Front')
    await t.page.waitForTimeout(400)
    const all = await windows(t.page)
    const brief = (w) => Object.entries(w).filter(([, v]) => v.open).map(([id, v]) => `${id}${v.min ? ' (in the Dock)' : ''}${v.active ? ' (in front)' : ''}`).join(', ')
    check('windows: Bring All to Front leaves a minimized window in the Dock', all.notes.min && !all.finder.min && !all.messages.min && (all.finder.active || all.messages.active), brief(all))
    await t.page.click('[data-dock-app="notes"]')
    await t.page.waitForTimeout(700)
    const back2 = await windows(t.page)
    check('…where its icon still brings it back', !back2.notes.min && back2.notes.active, brief(back2))
    await t.ctx.close()

    // Alt and the arrows move the window in front; with Shift they size it
    t = await fresh('desktop', 'still')
    await t.page.evaluate(() => document.querySelector('.wf[data-app="messages"]').focus())
    const a = (await rects(t.page)).messages
    await t.page.keyboard.press('Alt+ArrowRight')
    await t.page.keyboard.press('Alt+ArrowDown')
    const b = (await rects(t.page)).messages
    await t.page.keyboard.press('Alt+Shift+ArrowLeft')
    await t.page.keyboard.press('Alt+Shift+ArrowUp')
    const c = (await rects(t.page)).messages
    const [ax, ay, aw, ah] = a.split(',').map(Number), [bx, by, bw, bh] = b.split(',').map(Number), [cx, cy, cw, ch] = c.split(',').map(Number)
    check('keys: Alt+arrows move the window, Alt+Shift+arrows size it', bx === ax + 24 && by === ay + 24 && bw === aw && cw === bw - 24 && ch === bh - 24 && cx === bx && cy === by, `${a} -> ${b} -> ${c}`)
    await t.ctx.close()
  },

  // ---- A finger ----
  async touch() {
    // The waking tap presses nothing under it
    let t = await fresh('ipad-land', 'still&idle=3', { settle: 300 })
    const light = await mid(t.page, '.wf[data-app="messages"] .wf__light[data-kind="close"]')
    await choosePause(t)
    await until(t.page, () => !!document.querySelector('.saver')?.hasAttribute('data-on'), null, 9000)
    await t.page.waitForTimeout(700)
    const wasOn = await saverOn(t.page)
    const hint = await t.page.evaluate(() => document.querySelector('.saver__hint').textContent)
    await tapAt(t.page, light.x, light.y)
    await t.page.waitForTimeout(700)
    const w1 = await win(t.page, 'messages')
    check('touch: the tap that wakes the saver does not close the window under it', wasOn && !(await saverOn(t.page)) && w1.open, `on before ${wasOn}, messages open ${w1.open}`)
    check('touch: the saver says "Tap to wake"', hint === 'Tap to wake', hint)
    await until(t.page, () => !!document.querySelector('.saver')?.hasAttribute('data-on'), null, 9000)
    await t.page.waitForTimeout(700)
    const dockIcon = await mid(t.page, '[data-dock-app="mail"]')
    await tapAt(t.page, dockIcon.x, dockIcon.y)
    await t.page.waitForTimeout(700)
    check('touch: nor does it open the app whose icon was under it', !(await saverOn(t.page)) && !!!(await win(t.page, 'mail'))?.open)
    // the next tap is an ordinary one
    await tapAt(t.page, dockIcon.x, dockIcon.y)
    await t.page.waitForTimeout(700)
    check('touch: the tap after that is an ordinary tap', !!(await win(t.page, 'mail'))?.open)
    await t.ctx.close()

    // Sizes for a finger
    t = await fresh('ipad-land', 'still')
    const sizes = await t.page.evaluate(() => {
      const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] }
      const hit = (sel) => { const el = document.querySelector(sel); const r = el.getBoundingClientRect(); const s = getComputedStyle(el, '::after'); return [Math.round(r.width - parseFloat(s.left) - parseFloat(s.right)), Math.round(r.height - parseFloat(s.top) - parseFloat(s.bottom))] }
      return { light: box('.wf__light'), lightHit: hit('.wf__light'), e: box('.wf__grip[data-edge="e"]'), s: box('.wf__grip[data-edge="s"]'), se: box('.wf__grip[data-edge="se"]'), titleHit: hit('.menubar__title'), touchAction: getComputedStyle(document.querySelector('.os__windows')).touchAction }
    })
    check('touch: lights 18px with a 44px-tall press; grips 24px bands and 44px corners; menu titles 30px or more to press', sizes.light.join() === '18,18' && sizes.lightHit[1] >= 44 && sizes.e[0] === 24 && sizes.s[1] === 24 && sizes.se.join() === '44,44' && sizes.titleHit[1] >= 30, JSON.stringify(sizes))
    check('touch: a double tap is never a zoom (touch-action: manipulation)', sizes.touchAction === 'manipulation', sizes.touchAction)
    await openMenu(t.page, 'window')
    const row = await t.page.evaluate(() => Math.round(document.querySelector('[data-menu="window"] [data-menu-item]').getBoundingClientRect().height))
    check('touch: menu rows are 38px', row === 38, row)
    await t.page.screenshot({ path: path.join(OUT, 'touch-menu.png') })
    // a tap elsewhere puts the menu away and does nothing else
    const other = await mid(t.page, '[data-dock-app="mail"]')
    await tapAt(t.page, other.x, other.y)
    await t.page.waitForTimeout(600)
    const afterTap = { menu: await t.page.evaluate(() => document.querySelector('.menubar').hasAttribute('data-open')), opened: !!(await win(t.page, 'mail'))?.open }
    check('touch: with a menu open, a tap elsewhere closes it and presses nothing', !afterTap.menu && !afterTap.opened, JSON.stringify(afterTap))
    await tapAt(t.page, other.x, other.y)
    await t.page.waitForTimeout(700)
    check('…and the next tap opens what it is on', !!(await win(t.page, 'mail'))?.open)
    // The same of Own (ArtStore until 30 Nov), in the Dock where VIP was a link: it is an app now, and under an open menu a tap on it opens nothing
    await openMenu(t.page, 'window')
    const vip = await mid(t.page, '.dock [data-dock-app="store"]')
    await tapAt(t.page, vip.x, vip.y)
    await t.page.waitForTimeout(300)
    check('touch: with a menu open, a tap on Own in the Dock closes the menu and opens nothing', !(await win(t.page, 'store'))?.open && !(await t.page.evaluate(() => document.querySelector('.menubar').hasAttribute('data-open'))))
    const tabsBefore = t.ctx.pages().length
    await tapAt(t.page, vip.x, vip.y)
    await t.page.waitForTimeout(700)
    check('…and the next tap opens it: the store, in a window of this desk, and no tab', !!(await win(t.page, 'store'))?.open && t.ctx.pages().length === tabsBefore)

    await t.ctx.close()

    // Resizing with a finger: from just inside and just outside an edge, and from a corner
    t = await fresh('ipad-land', 'still')
    let m = await win(t.page, 'messages')
    await swipe(t, [m.x + m.w + 8, m.y + m.h / 2], [m.x + m.w + 68, m.y + m.h / 2])
    await t.page.waitForTimeout(300)
    const m2 = await win(t.page, 'messages')
    await swipe(t, [m2.x + m2.w - 5, m2.y + m2.h / 2], [m2.x + m2.w - 65, m2.y + m2.h / 2])
    await t.page.waitForTimeout(300)
    const m3 = await win(t.page, 'messages')
    await swipe(t, [m3.x + m3.w - 14, m3.y + m3.h - 14], [m3.x + m3.w - 54, m3.y + m3.h - 54])
    await t.page.waitForTimeout(300)
    const m4 = await win(t.page, 'messages')
    check('touch: a finger resizes from 8px outside an edge, 5px inside it, and 14px inside a corner', m2.w === m.w + 60 && m3.w === m2.w - 60 && m4.w === m3.w - 40 && m4.h === m3.h - 40, `${m.w}x${m.h} -> ${m2.w} -> ${m3.w} -> ${m4.w}x${m4.h}`)

    // A finger that comes down just beside the lights is given to the nearest light by the browser:
    // if it then moves, it is dragging the window, and nothing closes, hides or zooms
    const d0 = await win(t.page, 'messages')
    await swipe(t, [d0.x + 110, d0.y + 14], [d0.x + 110 - 70, d0.y + 14 + 50])
    await t.page.waitForTimeout(400)
    const d1 = await win(t.page, 'messages')
    check('touch: a finger beside the lights that moves drags the window (and presses no light)', d1.open && !d1.min && !d1.tile && d1.x === d0.x - 70 && d1.y === d0.y + 50, `${d0.x},${d0.y} -> ${d1.x},${d1.y} open ${d1.open} tile ${d1.tile}`)

    // Holding the green light shows the ways to tile; a drag to within 24px of a side tiles
    const green = await mid(t.page, '.wf[data-app="messages"] .wf__light[data-kind="zoom"]')
    await press(t, green.x, green.y, 900)
    await t.page.waitForTimeout(400)
    const held = { menu: await t.page.evaluate(() => !!document.querySelector('.wf[data-app="messages"] .tile-menu[data-show]')), tile: (await win(t.page, 'messages')).tile }
    check('touch: holding the green light shows Move & Resize and does not zoom', held.menu && !held.tile, JSON.stringify(held))
    await t.page.screenshot({ path: path.join(OUT, 'touch-tiles.png') })
    await tap(t.page, '.wf[data-app="messages"] .tile-menu__option[aria-label="Left"]')
    await t.page.waitForTimeout(600)
    check('…and a choice from it tiles the window', (await win(t.page, 'messages')).tile === 'left')
    await tap(t.page, '.wf[data-app="messages"] .wf__light[data-kind="zoom"]')
    await t.page.waitForTimeout(600)
    const untiled = await win(t.page, 'messages')
    const bar = await mid(t.page, '.wf[data-app="messages"] .ss-window__side-top')
    await swipe(t, [bar.x + 60, bar.y - 8], [14, bar.y + 60], { steps: 14, ms: 320, holdEnd: 200 })
    await t.page.waitForTimeout(700)
    check('touch: dragging a window to within 24px of a side tiles it there', (await win(t.page, 'messages')).tile === 'left', `was tile=${untiled.tile}, now ${(await win(t.page, 'messages')).tile}`)
    await t.ctx.close()

    // An upright iPad: the opening window leaves the icons clear
    for (const [w, h] of [[820, 1180], [768, 1024], [810, 1080], [834, 1194]]) {
      t = await fresh({ w, h, dpr: 1, touch: true, mouse: true }, 'still')
      // (the desk's eight icons are in as many lines as each of these is tall enough for, which leaves the conversation a little
      // less than its least width beside them on the narrowest: it lies on the edge of their line there, and on
      // no icon's picture or name. Those of Apps, in its corner, and of the three up the left over it are counted with
      // them: eight of each. Where it would lie on those up the left it opens beside them: os/wm.ts, offCorner)
      const over = await t.page.evaluate(() => { const a = document.querySelector('.wf[data-app="messages"]').getBoundingClientRect(); return [...document.querySelectorAll('.desk__icon, .desk__name')].map((el) => { const b = el.getBoundingClientRect(); return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) }) })
      check(`touch: at ${w}x${h} the opening window covers no desktop icon's picture or name, those of Apps among them`, over.length === (A.DESK.length + A.UP_LEFT.length + 1) * 2 && over.every((v) => v === 0), JSON.stringify(over) + ' ' + JSON.stringify(await rects(t.page)))
      if (w === 768) await t.page.screenshot({ path: path.join(OUT, 'ipad-768.png') })
      await t.ctx.close()
    }
  },

  // ---- The menu bar, the Dock, the desk ----
  async menus() {
    let t = await fresh('desktop', 'still&open=portfolio')
    await t.page.waitForTimeout(500)
    const names = await t.page.evaluate(() => ({
      titles: [...document.querySelectorAll('.menubar__title')].map((b) => b.getAttribute('aria-label')),
      app: document.querySelector('[data-menu-title="app"]').textContent.trim(),
      mark: [...document.querySelectorAll('[data-menu="mark"] [data-menu-item], [data-menu="mark"] .menu__heading')].map((i) => i.textContent.trim()),
      window: [...document.querySelectorAll('[data-menu="window"] [data-menu-item]')].map((i) => i.textContent.trim()),
      go: [...document.querySelectorAll('[data-menu="go"] [data-menu-item]')].map((i) => i.getAttribute('aria-label') ?? i.textContent.trim()),
      dock: [...document.querySelectorAll('.dock [data-dock-item]')].map((i) => i.getAttribute('aria-label')),
      dockLinks: document.querySelectorAll('.dock a').length,
      dockIds: [...document.querySelectorAll('.dock [data-dock-app]')].map((i) => i.dataset.dockApp),
      desk: [...document.querySelectorAll('.desk__item')].map((i) => i.getAttribute('aria-label')),
      deskInMain: !!document.querySelector('main .desk'),
      benchInMain: !!document.querySelector('main .desk-free [data-desk="apps"]'),
      out: [...document.querySelectorAll('[data-desk]')].map((i) => i.dataset.desk),
      title: document.title,
      lights: [...document.querySelectorAll('.wf[data-app="finder"] .wf__light')].map((b) => b.getAttribute('aria-label')),
    }))
    check('menus: Pause Replies is in the mark\'s menu with Portfolio in front', names.app === 'Portfolio' && names.mark.includes('Pause Replies') && names.mark.includes('Screen Saver') && names.mark.includes('Never'), JSON.stringify(names.mark))
    // (ArtStore and Books are Own and Read on today's desk: Dom, 30 Nov. Neither old name is left in the Dock or the Go menu)
    check('copy: "Minimize", "Group Chat", Notes with "Questions about Shrug" under it (it was FAQs until 1 Dec), Own, Read and .VIP in the Dock and the Go menu, and the One-pager in the Go menu, which is no link now: it opens in Preview', names.window.includes('Minimize') && !names.window.includes('Minimise') && names.go.includes('Group Chat') && names.go.includes('One-pager') && !names.go.some((n) => /opens in a new tab/.test(n)) && names.dock.includes('Notes: Questions about Shrug') && names.go.includes('Notes') && !names.go.includes('FAQs') && names.go.includes('WS') && !names.go.includes('Workspace') && names.lights.includes('Minimize Portfolio') && ['Own', 'Read', '.VIP'].every((n) => names.go.includes(n)) && names.dock.includes('Own: Art for your walls') && ![...names.go, ...names.dock].some((n) => /ArtStore|^Books\b/.test(n)) && !names.go.some((n) => /^VIP,/.test(n)) && names.dock.join(' | ') === A.DOCK.map(([, name, line]) => `${name}: ${line}`).join(' | '), JSON.stringify({ w: names.window, go: names.go, dock: names.dock, lights: names.lights }))
    // (the four in the line down the right, the three up the left (Dom, 2 Dec, evening), then Apps, which is by itself in the desk's corner, where the Bench
    // folder was until 1 Dec. Updates, the folder that is locked, is in it, with Investor Portal, QuickTime
    // Player and Weather, and since 2 Dec Case Studies, Notepad, the one-pager and Write: none of them is out on the
    // desk, nor in the Dock. Dom, 30 Nov, 1 and 2 Dec)
    check('desk: icons are named "…, desktop icon", the four in the line, the three up the left and then Apps, they sit inside main, and nothing in the Dock is a link', names.desk.join(' | ') === [...A.DESK.map(([, says]) => says), ...A.UP_LEFT.map(([, says]) => says), A.APPS[1]].join(' | ') && names.deskInMain && names.benchInMain && names.dockLinks === 0 && !A.IN_APPS.some(([id]) => names.out.includes(id) || names.dockIds.includes(id)), JSON.stringify(names.desk))
    await t.page.dblclick(`[data-desk="${A.APPS[0]}"]`)
    await t.page.waitForSelector(`${A.APPS_PANEL} .appsp__app`, { timeout: 8000 }).catch(() => {})
    await t.page.waitForTimeout(600)
    const inApps = await t.page.evaluate((sel) => { const w = document.querySelector(sel); const apps = w ? [...w.querySelectorAll('.appsp__app')] : []; return w ? { front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, role: w.getAttribute('role'), name: w.getAttribute('aria-label'), field: w.querySelector('input')?.getAttribute('aria-label') ?? null, caret: document.activeElement === w.querySelector('input'), says: apps.map((b) => b.getAttribute('aria-label')), ids: apps.map((b) => b.dataset.apps), lock: !!w.querySelector('.appsp__app[data-apps="updates"] [data-lock]'), locks: w.querySelectorAll('.appsp__app [data-lock]').length, title: document.title } : null }, A.APPS_PANEL)
    check('desk: Apps is let down over the desk, a dialog of that name and no window (the one in front, and the tab, are as they were), with a field to search in which the caret is, and the eight in it, each a button named for what it opens; the locked folder, Updates, says it is locked and is the one that wears a padlock', !!inApps && inApps.front === 'finder' && inApps.role === 'dialog' && inApps.name === 'Apps' && inApps.field === 'Search apps' && inApps.caret && inApps.title === 'Portfolio · Shrug' && inApps.ids.join() === A.IN_APPS.map(([id]) => id).join() && inApps.says.join(' | ') === A.IN_APPS.map(([id, name]) => (id === 'updates' ? `${name}, locked` : name)).join(' | ') && inApps.lock && inApps.locks === 1, JSON.stringify(inApps))
    await A.appsAway(t.page)
    check('desk: put away with Escape, the keyboard is back on its icon', (await t.page.evaluate(() => document.activeElement?.dataset?.desk ?? null)) === 'apps')
    check('title: names the window in front', names.title === 'Portfolio · Shrug', names.title)
    // The item under About Shrug is the first of the FAQs' questions, in its own words (Dom, 2 Dec: "Update this based
    // on the new FAQ items (What is Shrug.VIP?)"). It was "What’s New in Shrug V", and led to a question on the fund
    // that the FAQs, which are his ten about Shrug.VIP now, no longer have
    check('menus: What is Shrug.VIP? is in the mark\'s menu, straight under About Shrug, where What’s New in Shrug V was', names.mark[0] === 'About Shrug' && names.mark[1] === 'What is Shrug.VIP?' && !names.mark.some((n) => /What[’']s New|Shrug V\b/.test(n)), JSON.stringify(names.mark.slice(0, 3)))
    await t.ctx.close()

    // What is Shrug.VIP? opens the FAQs on the question of that name, whatever they were on
    const faqs = (page) => page.evaluate(() => {
      const w = document.querySelector('.wf[data-app="notes"][data-open]')
      return { front: document.querySelector('.wf[data-active]')?.getAttribute('data-app') ?? null, open: [...document.querySelectorAll('.wf[data-open]')].map((win) => win.dataset.app), title: w?.querySelector('.faq__title')?.textContent.trim() ?? null, meta: w?.querySelector('.faq__meta')?.textContent.trim() ?? null, row: w?.querySelector('.faq-row[aria-current] .ss-row__title')?.textContent.trim() ?? null, rows: w?.querySelectorAll('.faq-row').length ?? 0, search: w?.querySelector('.search__input')?.value ?? null, items: [...document.querySelectorAll('[data-menu] [data-menu-item]')].map((i) => i.textContent.trim()) }
    })
    t = await fresh('desktop', 'still&open=faqs')
    // (words that only the seventh answer has, of the nine there are since the one about points went on 1 Dec: the
    // window follows the search to it, and the first question is left out)
    await t.page.locator('.wf[data-app="notes"] .search__input').fill('venture firm')
    await t.page.waitForTimeout(300)
    const looking = await faqs(t.page)
    await choose(t.page, 'mark', 'What is Shrug.VIP?')
    await t.page.waitForTimeout(400)
    let news = await faqs(t.page)
    check('menus: What is Shrug.VIP? shows the FAQ of that name, the first of them, and lets go of a search that left it out', looking.title === 'Who’s behind this?' && looking.rows === 1 && news.front === 'notes' && news.title === 'What is Shrug.VIP?' && news.row === 'What is Shrug.VIP?' && news.meta === 'Question 1 of 9' && news.rows === 9 && news.search === '', JSON.stringify([looking, news].map(({ items, ...rest }) => rest)))
    check('menus: What’s New in Shrug V is nowhere: no menu has an item of that name, or one that names Shrug V', news.items.length > 12 && news.items.filter((n) => n === 'What is Shrug.VIP?').length === 1 && news.items.includes('About Shrug') && news.items.includes('Next Question') && !news.items.some((n) => /What[’']s New|Shrug V\b/.test(n)), JSON.stringify(news.items.filter((n) => /New|Shrug/.test(n))))
    await t.ctx.close()
    // By keyboard, on a bare desk. (The FAQs open on their first question when nothing has been picked, and it is the
    // first that the item leads to: so that this says something, they are left on the seventh and put away first,
    // which leaves the desk bare again)
    t = await fresh('desktop', 'still&empty')
    await t.page.click('[data-dock-app="notes"]')
    await t.page.waitForTimeout(700)
    await t.page.locator('.wf[data-app="notes"] .faq-row').nth(6).click()
    await t.page.waitForTimeout(300)
    const left = await faqs(t.page)
    await t.page.click('.wf[data-app="notes"] .wf__light[data-kind="close"]')
    await t.page.waitForTimeout(700)
    const bare = await faqs(t.page)
    await chooseByKeys(t.page, 'mark', 'What is Shrug.VIP?')
    await t.page.waitForTimeout(500)
    news = await faqs(t.page)
    check('menus: chosen by keyboard on a bare desk, it opens the Notes window on it and the keyboard goes into the window', left.title === 'Who’s behind this?' && bare.open.length === 0 && news.front === 'notes' && news.open.join() === 'notes' && news.title === 'What is Shrug.VIP?' && news.meta === 'Question 1 of 9' && (await focusIs(t.page)) === 'wf:notes', `${JSON.stringify([left, bare, news].map(({ items, ...rest }) => rest))} focus ${await focusIs(t.page)}`)
    await t.ctx.close()

    // The mark shrugs when the desk has nothing to give: its arms lift once for a command the terminal does
    // not know, and once for a search of the portfolio that comes up empty
    const mark = () =>
      t.page.evaluate(() => {
        const m = document.querySelector('[data-menu-mark]')
        const arms = [...m.querySelectorAll('.menubar__arm')]
        return { text: m.textContent, times: Number(m.getAttribute('data-shrug') ?? 0), arms: arms.length, lifting: arms.filter((a) => a.getAnimations().some((x) => x.animationName === 'mark-shrug')).length, on: document.body.innerText.split(m.textContent).length - 1 }
      })
    const typeIn = async (text) => {
      await t.page.locator('.wf[data-app="terminal"] .term__input').click()
      await t.page.keyboard.type(text)
      await t.page.keyboard.press('Enter')
      await t.page.waitForTimeout(120)
    }
    t = await fresh('desktop', 'still&open=portfolio,case-studies')
    const rest = await mark()
    await typeIn('ls')
    const known = await mark()
    await typeIn('frobnicate')
    const lost = await mark()
    await t.page.waitForTimeout(900)
    const down = await mark()
    check('mark: at rest, and after a command the terminal knows, it does not move', rest.arms === 2 && rest.times === 0 && rest.lifting === 0 && known.times === 0 && known.lifting === 0, JSON.stringify([rest, known]))
    check('mark: a command not found lifts both its arms, once, and they come back down', lost.times === 1 && lost.lifting === 2 && down.times === 1 && down.lifting === 0, JSON.stringify([lost, down]))
    check('mark: it is the same emoticon throughout, and still only in the menu bar', /ツ/.test(rest.text) && [rest, lost, down].every((m) => m.text === rest.text && m.on === 1), JSON.stringify(lost))
    await t.page.click('[data-dock-app="finder"]')
    await t.page.waitForTimeout(500)
    const search = t.page.locator('.wf[data-app="finder"] .search__input')
    await search.click()
    await search.pressSequentially('var')
    await t.page.waitForTimeout(200)
    const some = await mark()
    await search.pressSequentially('zz')
    await t.page.waitForTimeout(200)
    const empty = await mark()
    check('mark: a search of the portfolio that finds nothing lifts them again, once however much more is typed', some.times === 1 && empty.times === 2 && empty.lifting === 2 && !!(await t.page.$('.wf[data-app="finder"] .pf__none')), JSON.stringify([some, empty]))
    await t.ctx.close()
    // With less motion asked for, the arms stay down
    t = await fresh('desktop', 'still&open=case-studies', { reducedMotion: true })
    await typeIn('frobnicate')
    const still = await mark()
    const anim = await t.page.evaluate(() => [...document.querySelectorAll('.menubar__arm')].map((a) => getComputedStyle(a).animationName).join())
    check('mark: no lift with reduced motion', still.times === 1 && still.lifting === 0 && anim === 'none,none', `${JSON.stringify(still)} ${anim}`)
    await t.ctx.close()

    // One click picks a desktop icon; the next opens it, however long after
    t = await fresh('desktop', 'still&empty')
    const none = await t.page.evaluate(() => ({ labels: [...document.querySelectorAll('.menubar__title')].map((b) => b.getAttribute('aria-label')), title: document.title }))
    check('menus: with no window open the titles\' names are all different, one "Shrug menu"', new Set(none.labels).size === none.labels.length && none.labels.filter((l) => l === 'Shrug menu').length === 1, JSON.stringify(none.labels))
    check('title: the bare desk is the site\'s own', none.title === 'Shrug', none.title)
    // (Wallpapers, which is in the line: a folder until 8 Dec, an app since. Apps, in the desk's corner, is let down by a double-click above)
    await t.page.click('[data-desk="wallpapers"]')
    await t.page.waitForTimeout(1600)
    const one = !!(await win(t.page, 'wallpapers'))?.open
    await t.page.click('[data-desk="wallpapers"]')
    await t.page.waitForTimeout(700)
    const two = !!(await win(t.page, 'wallpapers'))?.open
    check('desk: one click picks the icon, a second, later click opens it', !one && two, `after one: ${one}, after two: ${two}`)
    check('desk: and the keyboard goes into the window', (await focusIs(t.page)) === 'wf:wallpapers', await focusIs(t.page))
    await t.ctx.close()
    t = await fresh('desktop', 'still&empty')
    await t.page.dblclick('[data-desk="wallpapers"]')
    await t.page.waitForTimeout(700)
    check('desk: a double-click opens it once', !!(await win(t.page, 'wallpapers'))?.open)
    await t.page.keyboard.press('Escape')
    await t.ctx.close()
    t = await fresh('desktop', 'still&empty')
    await t.page.focus('[data-desk="wallpapers"]')
    await t.page.keyboard.press('Enter')
    await t.page.waitForTimeout(700)
    check('desk: Enter on the icon opens it and moves the keyboard into the window', !!(await win(t.page, 'wallpapers'))?.open && (await focusIs(t.page)) === 'wf:wallpapers', await focusIs(t.page))
    await t.ctx.close()

    // A menu open: a click elsewhere puts it away and presses nothing
    t = await fresh('desktop', 'still')
    await t.page.click('[data-menu-title="go"]')
    await t.page.waitForTimeout(250)
    await t.page.click('[data-dock-app="mail"]', { force: true })
    await t.page.waitForTimeout(500)
    check('menus: with one open, a click on the Dock only closes it', !(await t.page.evaluate(() => document.querySelector('.menubar').hasAttribute('data-open'))) && !!!(await win(t.page, 'mail'))?.open)
    // (and so with Own there: the click that puts the menu away does not open it)
    await t.page.click('[data-menu-title="go"]')
    await t.page.waitForTimeout(250)
    await t.page.click('.dock [data-dock-app="store"]', { force: true })
    await t.page.waitForTimeout(400)
    check('menus: with one open, a click on Own in the Dock only closes it too: no window opens', !(await win(t.page, 'store'))?.open && !(await t.page.evaluate(() => document.querySelector('.menubar').hasAttribute('data-open'))))
    // the Dock's name shows under a resting pointer only where a pointer can rest
    const hoverRule = await t.page.evaluate(() => {
      const found = []
      const walk = (rules, media) => { for (const r of rules) { if (r.selectorText) { if (r.selectorText.includes('.dock__item:hover .dock__label')) found.push(media || 'no media') } else if (r.cssRules) walk(r.cssRules, r.media ? r.media.mediaText : media) } }
      for (const sheet of document.styleSheets) { try { walk(sheet.cssRules, '') } catch {} }
      return found
    })
    check('dock: its name on hover only under (hover: hover)', hoverRule.length > 0 && hoverRule.every((m) => /hover:\s*hover/.test(m)), JSON.stringify(hoverRule))
    // …and not while a window is being dragged across it: the pointer is carrying something, not resting
    const grab = await t.page.evaluate(() => { const r = document.querySelector('.wf[data-app="messages"] .ss-window__bar, .wf[data-app="messages"] .ss-window__side-top').getBoundingClientRect(); return { x: r.x + r.width - 30, y: r.y + 8 } })
    const icon = await mid(t.page, '[data-dock-app="mail"]')
    const named = () => t.page.evaluate(() => getComputedStyle(document.querySelector('[data-dock-app="mail"] .dock__label')).opacity)
    await t.page.mouse.move(grab.x, grab.y)
    await t.page.mouse.down()
    await t.page.mouse.move(grab.x + 20, grab.y + 40, { steps: 4 })
    await t.page.mouse.move(icon.x, icon.y, { steps: 10 })
    await t.page.waitForTimeout(400)
    const carried = { over: await t.page.evaluate(() => document.querySelector('.dock__item:hover')?.dataset.dockApp ?? null), name: await named() }
    await t.page.mouse.up()
    await t.page.mouse.move(icon.x + 2, icon.y + 2)
    await t.page.waitForTimeout(400)
    const rested = await named()
    check('dock: no name comes up under a window being dragged across it; let go, the pointer resting there has it', carried.over === 'mail' && carried.name === '0' && rested === '1', JSON.stringify({ carried, rested }))
    // One name at a time: Escape gives the keyboard back to the icon whose menu was open, which has its name up for it;
    // pointed at another, that one's is the name shown, and there are not two
    await t.page.click('[data-dock-app="finder"]', { button: 'right' })
    await t.page.waitForSelector('.dock-menu', { timeout: 5000 })
    await t.page.keyboard.press('Escape')
    await t.page.waitForTimeout(300)
    const shownNames = () => t.page.evaluate(() => [...document.querySelectorAll('.dock__label')].filter((el) => getComputedStyle(el).opacity !== '0').map((el) => el.textContent.trim()).join())
    const ws = await mid(t.page, '[data-dock-app="workspace"]')
    await t.page.mouse.move(ws.x, ws.y, { steps: 6 })
    await t.page.waitForTimeout(400)
    const pointed = await shownNames()
    await t.page.mouse.move(700, 500)
    await t.page.waitForTimeout(500)
    const stays = await shownNames()
    check('dock: after an icon’s menu and Escape, pointing at another icon shows that one’s name alone; with the pointer gone, the icon that has the keyboard has its name', pointed === 'WS' && stays === 'Portfolio', JSON.stringify({ pointed, stays }))
    await t.ctx.close()

    // A window that opens for the first time cuts no icon's name: .VIP, 1120 across, came up 19 over the line down the right
    // of a desk 1440 across. It stops short of the line, a little over the edge of the art's widget; at 1280 it is where it was
    for (const [device, at] of [['desktop', null], ['laptop', '102,42,962,561']]) {
      t = await fresh(device, 'still&empty')
      await t.page.click('[data-dock-app="myvip"]')
      await t.page.waitForTimeout(1300)
      const vip = await t.page.evaluate(() => { const box = (s) => document.querySelector(s).getBoundingClientRect(); const w = box('.wf[data-app="myvip"]'); const a = box('.aw'); return { at: [w.left, w.top, w.width, w.height].map(Math.round).join(), right: w.right, icons: Math.min(...[...document.querySelectorAll('.desk .desk__item')].map((el) => el.getBoundingClientRect().left)), widget: Math.max(0, Math.round(a.right - w.left)) } })
      check(`desk: at ${device}, .VIP opens clear of the line of icons${at ? ', where it always has' : ', on no more than the edge of the art’s widget'}`, vip.right <= vip.icons - 8 && (at ? vip.at === at : vip.widget <= 24), JSON.stringify(vip))
      await t.ctx.close()
    }

    // The ring is for a keyboard. A window opened by a link has none, wherever in it the site puts the keyboard, until a key
    // that moves about is pressed (os/focus.ts)
    const ringed = (page, app) => page.evaluate((app) => { const w = document.querySelector(`.wf[data-app="${app}"]`); const on = document.activeElement; const drawn = (el, part) => { const s = getComputedStyle(el, part); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 && (!part || s.content !== 'none')) || (/inset/.test(s.boxShadow) && (!part || s.content !== 'none')) }; return { inIt: !!w && w.contains(on), ring: !!w && (drawn(w, '::after') || (on !== w && w.contains(on) && drawn(on))) } }, app)
    t = await fresh('desktop', 'still&open=updates', { settle: 2000 })
    await t.page.waitForSelector('.wf[data-app="updates"] .upd', { timeout: 10000 })
    // (the list may come after the window has taken the keyboard: it is given it, as it is where it comes first)
    await t.page.evaluate(() => document.querySelector('.wf[data-app="updates"] .upd').focus())
    const linked = await ringed(t.page, 'updates')
    await t.page.keyboard.press('Shift+Tab')
    await t.page.keyboard.press('Tab')
    const tabbed = { on: await t.page.evaluate(() => document.activeElement.className), ...(await ringed(t.page, 'updates')) }
    check('focus: Updates opened by a link has no ring round its list; come to with Tab, it has', linked.inIt && !linked.ring && tabbed.on === 'upd' && tabbed.ring, JSON.stringify({ linked, tabbed }))
    await t.ctx.close()
    // (nor is typing a use of the keyboard to go anywhere: what opens on Return at the end of an address wears none; F6, which does, brings it)
    t = await fresh('desktop', 'still&empty')
    await t.page.click('[data-dock-app="myvip"]')
    await t.page.waitForTimeout(1200)
    await t.page.click('.wf[data-app="myvip"] .mv-eoc')
    await t.page.waitForSelector('.mv-eoc__sheet input', { timeout: 5000 })
    await t.page.keyboard.type('riley@example.com')
    await t.page.keyboard.press('Enter')
    await t.page.waitForSelector('.wf[data-app="store"][data-active]', { timeout: 10000 }).catch(() => {})
    await t.page.waitForTimeout(1200)
    const typed = await ringed(t.page, 'store')
    for (let i = 0; i < 3; i++) await t.page.keyboard.press('F6')
    const moved = await ringed(t.page, 'store')
    check('focus: Own, opened by an address typed in .VIP’s Email or Code and Return, has the keyboard and no ring; come to with F6, it has', typed.inIt && !typed.ring && moved.inIt && moved.ring, JSON.stringify({ typed, moved }))
    await t.ctx.close()

    // With less motion asked for, the Dock does not swell
    t = await fresh('desktop', 'still', { reducedMotion: true })
    const d = await mid(t.page, '[data-dock-app="notes"]')
    await t.page.mouse.move(d.x - 40, d.y)
    await t.page.mouse.move(d.x, d.y, { steps: 5 })
    await t.page.waitForTimeout(300)
    check('dock: no swell under the pointer with reduced motion', (await mid(t.page, '[data-dock-app="notes"]')).w === d.w, `${d.w} -> ${(await mid(t.page, '[data-dock-app="notes"]')).w}`)
    await t.ctx.close()
  },

  // ---- Where the keyboard goes ----
  async keys() {
    let t = await fresh('desktop', 'still')
    for (const label of ['Left Half', 'Fill', 'Right Half']) {
      await chooseByKeys(t.page, 'window', label)
      check(`focus: after Window > ${label} by keyboard, the window in front has it`, (await focusIs(t.page)) === 'wf:messages', await focusIs(t.page))
    }
    await chooseByKeys(t.page, 'window', 'Minimize')
    await t.page.waitForTimeout(300)
    check('focus: after minimizing the only window, its Dock icon has it', (await focusIs(t.page)) === 'dock:messages', await focusIs(t.page))
    await t.page.keyboard.press('Enter')
    await t.page.waitForTimeout(700)
    check('…and Enter there brings the window back with the keyboard in it', (await win(t.page, 'messages')).open && !(await win(t.page, 'messages')).min && (await focusIs(t.page)) === 'wf:messages', await focusIs(t.page))
    await t.page.focus('.wf[data-app="messages"] .wf__light[data-kind="close"]')
    await t.page.keyboard.press('Enter')
    await t.page.waitForTimeout(600)
    check('focus: after the last window closes, its Dock icon has it', (await focusIs(t.page)) === 'dock:messages', await focusIs(t.page))
    await t.ctx.close()

    // F6 steps between the menu bar, the window in front and the Dock
    t = await fresh('desktop', 'still&open=portfolio')
    await t.page.waitForTimeout(400)
    await t.page.evaluate(() => document.querySelector('.wf[data-active]').focus())
    const seen = [await focusIs(t.page)]
    for (let i = 0; i < 3; i++) { await t.page.keyboard.press('F6'); seen.push(await focusIs(t.page)) }
    await t.page.keyboard.press('Shift+F6')
    seen.push(await focusIs(t.page))
    check('keys: F6 goes window -> Dock -> menu bar -> window; Shift+F6 back', seen[0] === 'wf:finder' && /^dock:/.test(seen[1]) && /^menubar:/.test(seen[2]) && seen[3] === 'wf:finder' && /^menubar:/.test(seen[4]), seen.join(' > '))

    // The window the keyboard comes to says so: a ring round its frame, which a press with the mouse does not draw
    const ring = () => t.page.evaluate(() => { const w = document.querySelector('.wf[data-active]'); const cs = getComputedStyle(w, '::after'); return { on: document.activeElement === w, drawn: cs.content !== 'none' && cs.outlineStyle === 'solid', width: cs.content !== 'none' ? cs.outlineWidth : null } })
    await t.page.keyboard.press('F6')
    const byKey = await ring()
    // (on to the Dock, and back to the window by a press on its title bar)
    await t.page.keyboard.press('F6')
    await t.page.mouse.click(...(await t.page.evaluate(() => { const r = document.querySelector('.wf[data-active] .ss-window__bar, .wf[data-active] .ss-window__side-top').getBoundingClientRect(); return [r.x + r.width - 30, r.y + 8] })))
    await t.page.waitForTimeout(200)
    const byMouse = await ring()
    check('keys: the window F6 comes to wears a ring round its frame; come to with the mouse it wears none', byKey.on && byKey.drawn && byKey.width === '3px' && byMouse.on && !byMouse.drawn, JSON.stringify({ byKey, byMouse }))

    // Along the Dock with the arrows, as along a Mac's: they stop at its ends, and Home and End go to them
    await t.page.evaluate(() => document.querySelector('.wf[data-active]').focus())
    await t.page.keyboard.press('F6')
    const along = [await focusIs(t.page)]
    for (const k of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'End', 'ArrowRight', 'Home', 'ArrowLeft']) { await t.page.keyboard.press(k); along.push(await focusIs(t.page)) }
    check('keys: the arrows go along the Dock, Home and End to its ends, and it does not wrap', along.join(' ') === `dock:finder dock:messages dock:notes dock:messages dock:${A.DOCK_IDS.at(-1)} dock:${A.DOCK_IDS.at(-1)} dock:finder dock:finder`, along.join(' > '))

    // Select All keeps to the window in front
    await t.page.evaluate(() => document.querySelector('.wf[data-active]').focus())
    await t.page.keyboard.press('Control+a')
    const sel = await t.page.evaluate(() => { const s = getSelection(); const r = s.rangeCount ? s.getRangeAt(0) : null; return { inFront: !!r && !!document.querySelector('.wf[data-active] .wf__content')?.contains(r.commonAncestorContainer), chars: s.toString().length, all: document.querySelector('.os').innerText.length } })
    check('keys: Select All takes the window in front only', sel.inFront && sel.chars > 0 && sel.chars < sel.all, JSON.stringify(sel))
    await t.ctx.close()
  },

  // ---- News of a reply ----
  async news() {
    // Where one lands: the screen's top right corner, as a Mac's do, 16 in from the edge and just under the menu
    // bar, over the desk's icons, whatever the desk's size and however many lines of icons it has. (Dom, 1 Dec:
    // "Notifications should be in the top right of the screen". It kept to the left of the icons until then, so
    // that the wider they stood the further in it came down)
    for (const [w, h] of [[1440, 900], [1280, 720], [1100, 700], [1920, 1080], [900, 650]]) {
      const t = await fresh({ w, h, dpr: 1 }, 'still')
      const at = await t.page.evaluate(() => { const r = document.querySelector('.notify').getBoundingClientRect(); const icons = [...document.querySelectorAll('.desk__item')].map((icon) => icon.getBoundingClientRect()); return { left: Math.round(r.left), wide: Math.round(r.width), right: Math.round(innerWidth - r.right), top: Math.round(r.top), bar: Math.round(document.querySelector('.menubar').getBoundingClientRect().bottom), over: icons.filter((icon) => icon.left < r.right && icon.right > r.left && icon.top < r.top + 80 && icon.bottom > r.top).length } })
      check(`news: at ${w}x${h} it lands in the screen's top right corner: 16 from the right edge and 10 under the menu bar, 352 wide, over the desk's icons and not beside them`, at.right === 16 && at.wide === 352 && at.left >= 8 && at.top === at.bar + 10 && at.over >= 1, JSON.stringify(at))
      await t.ctx.close()
    }

    // Replies landing with another window in front. None drops in where the pointer is resting: it would take a press
    // meant for what was there
    const t = await fresh('desktop', 'open=portfolio', { settle: 0 })
    const p = t.page
    // (the pointer is put there before the first reply can land, a couple of seconds into the visit)
    const land = await p.evaluate(() => { const r = document.querySelector('.notify').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 40 } })
    await p.mouse.move(land.x - 6, land.y)
    await p.mouse.move(land.x, land.y)
    // Each one that drops in, and when
    await p.evaluate(() => {
      window.__news = []
      const seen = () => {
        const name = document.querySelector('.notify__card:not([data-leaving]) .notify__name')?.textContent
        if (name && window.__news.at(-1)?.name !== name) window.__news.push({ name, at: performance.now() })
      }
      new MutationObserver(seen).observe(document.querySelector('.notify'), { childList: true, subtree: true })
      seen()
    })
    const landed = () => p.evaluate(() => document.querySelectorAll('.wf[data-app="messages"] .chat__thread [data-person]:not([data-typing])').length)
    await until(p, () => document.querySelectorAll('.wf[data-app="messages"] .chat__thread [data-person]:not([data-typing])').length >= 4, null, 25000)
    const under = { replies: await landed(), news: await p.evaluate(() => window.__news.length), front: await p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app) }
    check('news: with the pointer resting where it would land, none drops in', under.front === 'finder' && under.replies >= 4 && under.news === 0, JSON.stringify(under))
    // …and the first reply after the pointer has left brings one
    await p.mouse.move(land.x - 320, land.y + 380, { steps: 4 })
    const came = await until(p, () => window.__news.length === 1, null, 6000)
    check('…and the first reply after the pointer has left brings one', came, JSON.stringify(await p.evaluate(() => window.__news)))
    // It is over the desk's icons now, in the corner: the icon at the head of the line is under it while it is up
    await p.waitForTimeout(520)
    const corner = await p.evaluate(() => {
      const card = document.querySelector('.notify__card')?.getBoundingClientRect()
      const icon = [...document.querySelectorAll('.desk__item')].map((el) => ({ el, r: el.getBoundingClientRect() })).sort((a, b) => a.r.top - b.r.top || b.r.right - a.r.right)[0]
      const at = { x: icon.r.left + icon.r.width / 2, y: icon.r.top + 30 }
      return card ? { right: Math.round(innerWidth - card.right), top: Math.round(card.top), bar: Math.round(document.querySelector('.menubar').getBoundingClientRect().bottom), icon: icon.el.dataset.desk, at, mid: { x: card.left + card.width / 2, y: card.top + card.height / 2 }, onIcon: !!document.elementFromPoint(at.x, at.y)?.closest('.notify__card') } : null
    })
    check('news: the one that came is in the screen’s top right corner, 16 from its edge and 10 under the menu bar, and the first of the desk’s icons is under it', !!corner && corner.right === 16 && corner.top === corner.bar + 10 && corner.onIcon, JSON.stringify(corner))
    // The menu bar's Log In sheet comes down in that same corner: while it is down the news is not drawn, behind
    // it or through it, and the sheet is what a press there reaches
    await p.locator('.menubar__login').click()
    await p.waitForTimeout(350)
    const sheeted = await p.evaluate((mid) => { const card = document.querySelector('.notify__card'); const sheet = document.querySelector('.account')?.getBoundingClientRect(); return { sheet: !!sheet, card: !!card, drawn: card ? getComputedStyle(card).visibility : null, crossed: !!sheet && mid.x > sheet.left && mid.x < sheet.right && mid.y > sheet.top && mid.y < sheet.bottom, reached: !!document.elementFromPoint(mid.x, mid.y)?.closest('.account') } }, corner?.mid ?? { x: 0, y: 0 })
    check('news: with the menu bar’s Log In sheet down in that corner, the news is not drawn on it or behind it: the sheet is what is there', sheeted.sheet && sheeted.card && sheeted.drawn === 'hidden' && sheeted.crossed && sheeted.reached, JSON.stringify(sheeted))
    await p.keyboard.press('Escape')
    await p.waitForTimeout(300)
    const again = await p.evaluate(() => ({ sheet: !!document.querySelector('.account'), drawn: document.querySelector('.notify__card') ? getComputedStyle(document.querySelector('.notify__card')).visibility : 'gone' }))
    check('…and with the sheet put away it is there again, if it has not gone meanwhile', !again.sheet && again.drawn !== 'hidden', JSON.stringify(again))
    // Once it has gone, the icon that was under it is pressed as it was before: the corner keeps nothing over it
    const gone = await until(p, () => !document.querySelector('.notify__card'), null, 9000)
    const free = await p.evaluate((at) => document.elementFromPoint(at.x, at.y)?.closest('.desk__item')?.dataset.desk ?? null, corner?.at ?? { x: 0, y: 0 })
    if (corner) await p.mouse.click(corner.at.x, corner.at.y)
    await p.waitForTimeout(250)
    const picked = await p.evaluate(() => [...document.querySelectorAll('.desk__item[data-picked]')].map((el) => el.dataset.desk).join(' '))
    check('news: once it has gone, the icon that was under it can be used again: a press there picks the icon', gone && !!corner && free === corner.icon && picked === corner.icon, JSON.stringify({ gone, free, picked, icon: corner?.icon }))
    // (the pointer is taken out of the corner again, where it would keep the next one from landing)
    await p.mouse.move(land.x - 320, land.y + 380, { steps: 4 })
    // Seldom: the next is half a minute on, however many replies land meanwhile
    const next = await until(p, () => window.__news.length >= 2, null, 40000)
    const told = await p.evaluate(() => window.__news.map((n) => Math.round(n.at)))
    const apart = told.length >= 2 ? (told[1] - told[0]) / 1000 : 0
    check('news: the next one comes half a minute after, not sooner', next && apart >= 29.5 && apart <= 34 && (await landed()) - under.replies >= 15, `${apart.toFixed(1)}s apart, ${(await landed()) - under.replies} replies on`)
    check('news: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).slice(0, 2).join(' | '))
    await t.ctx.close()
  },
}

/** Pauses the replies with a finger, so that a short ?idle is not held off by the conversation. */
async function choosePause(t) {
  await pick(t.page, 'mark', 'Pause Replies')
}

;(async () => {
  browser = await A.launch()
  for (const [name, run] of Object.entries(parts)) {
    if (only && only !== name) continue
    try {
      await run()
    } catch (e) {
      check(`${name}: ran to the end`, false, e.stack?.split('\n').slice(0, 3).join(' | '))
    }
  }
  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'ALL PASS')
  process.exit(failed ? 1 : 0)
})()
