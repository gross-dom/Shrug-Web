// My VIP, the desk's window (Dom, 1 Dec: "My VIP becomes an app that gives a personalised browsing experience
// for all products sold within the ShrugOS. First step is enter your email in a classic apple way, and then
// the Read / Write / Own are more like toggles at the top of the screen that change the contents of My VIP…
// Special pricing that's attached to the domain. Some of these are going to be locked behind the log-in flow.
// Put a settings cog top right inside My VIP for the existing page").
//
// What is held here: the pane for someone the desk does not know (its field, its arrow, an address that is
// not one, Not Now); the store, its three parts and what each holds, by count and by name, and that one part
// gives way to the next by moving; a thing pressed opening its own store on it; the head that says who it is
// picked for; a listed domain's price, shown and named and not theirs to pay until they log in; the lock on
// what needs logging in, and where it leads once they are in; what they own, marked and last; the cog, the
// page behind it and the ways back; the keyboard through all of it; and axe over each face, on the light desk
// and the dark. (The page behind the cog, a member's card and orders, is held in store-window.cjs and
// access.cjs, as it was. The rule a price goes by is held in store/tests/run.mjs.)
// The site is built as a demo: nothing is sent, any six digits but 000000 are right, and the listed domains
// are samples (ramp.com is one), none with a share of its own.
//   node myvip.cjs http://127.0.0.1:4325/
const A = require('./lib.cjs')
const path = require('path')
const AXE = (() => {
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', 'axe', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = (app) => `.wf[data-app="${app}"]`
const WIN = W('myvip')
const DESK = { w: 1440, h: 900 }
const front = (p) => p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app ?? null)
const sizeOf = (p, app) => p.evaluate((W) => { const r = document.querySelector(W).getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}` }, W(app))
const openVip = async (p) => {
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await p.waitForSelector(`${WIN}[data-open]`, { timeout: 20000 })
  await p.waitForTimeout(500)
}
/** The store has its shelves, for whoever is looking now, and no part of it is still on its way out. */
const settled = async (p) => {
  await p.waitForSelector(`${WIN} #mv-panel .mv-shelf`, { timeout: 20000 })
  await p.waitForFunction((W) => !document.querySelector(`${W} [data-leave]`) && !document.querySelector(`${W} [data-enter]`) && !document.querySelector(`${W} #mv-panel [aria-busy]`), WIN, { timeout: 20000 })
  await p.waitForTimeout(200)
}
const pick = async (p, part) => {
  await p.locator(`${WIN} .mv-seg [data-part="${part}"]`).click()
  await p.waitForSelector(`${WIN} #mv-panel[data-part="${part}"]`, { timeout: 10000 })
  await settled(p)
}
const thing = (p, key) => p.locator(`${WIN} #mv-panel .mv-thing[data-thing="${key}"] .mv-open`)
/** The pane's field. */
const field = (p) => p.locator(`${WIN} .mv-ask input`)
const give = async (p, address) => {
  await field(p).fill(address)
  await p.keyboard.press('Enter')
  await settled(p)
}
/** What the window is: its face, its bar, its head, and its shelves with everything on them. */
const look = (p) =>
  p.evaluate((W) => {
    const w = document.querySelector(W)
    const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : null)
    /** (what is read out only is left out of what a thing is seen to say) */
    const seen = (el) => {
      if (!el) return null
      const copy = el.cloneNode(true)
      copy.querySelectorAll('.sr-only').forEach((x) => x.remove())
      return copy.textContent.replace(/\s+/g, ' ').trim()
    }
    const who = w.querySelector('.mv-who')
    return {
      face: w.querySelector('[data-face]')?.dataset.face ?? null,
      name: text(w.querySelector('.storebar__name')),
      back: text(w.querySelector('.storeback')),
      tabs: [...w.querySelectorAll('.mv-seg [role="tab"]')].map((t) => `${t.textContent.trim()}${t.getAttribute('aria-selected') === 'true' ? '*' : ''}`).join(' | '),
      cog: w.querySelector('.mv-cog')?.getAttribute('aria-label') ?? null,
      frames: w.querySelectorAll('iframe').length,
      who: who ? { label: text(who.querySelector('small')), name: text(who.querySelector('h1')), says: text(who.querySelector('p')), keys: [...who.querySelectorAll('button')].map((b) => b.textContent.trim()).join(' | ') } : null,
      part: w.querySelector('#mv-panel')?.dataset.part ?? null,
      shelves: [...w.querySelectorAll('#mv-panel .mv-shelf')].map((s) => ({
        id: s.dataset.shelf,
        title: text(s.querySelector('h2')),
        note: text(s.querySelector('header p')),
        none: text(s.querySelector('.mv-none')),
        things: [...s.querySelectorAll('.mv-thing')].map((li) => ({
          key: li.dataset.thing,
          name: text(li.querySelector('.mv-open > b')),
          by: text(li.querySelector('.mv-open > small:not(.mv-ships)')),
          ships: text(li.querySelector('.mv-ships')),
          tab: text(li.querySelector('.mv-tab')),
          mine: li.hasAttribute('data-owned'),
          price: li.querySelector('.mv-price') ? [seen(li.querySelector('.mv-price b')), seen(li.querySelector('.mv-price s')), seen(li.querySelector('.mv-price em'))].join(' / ') : null,
          lock: seen(li.querySelector('.mv-lock')),
          locked: !!li.querySelector('.mv-locked svg'),
          drawn: !!li.querySelector('.mv-pic img, .mv-pic .mv-drawn, .mv-pic .mv-sheet'),
          says: text(li.querySelector('.mv-open')),
        })),
      })),
    }
  }, WIN)
const shelfOf = (l, id) => l.shelves.find((s) => s.id === id) ?? { things: [] }
const names = (l, id) => shelfOf(l, id).things.map((t) => t.name).join(' | ')
/** Where a store's frame is. */
const inFrame = (p, app) => p.evaluate((W) => { const f = document.querySelector(`${W} iframe.storewin__frame`); return f ? f.contentWindow.location.pathname + f.contentWindow.location.search : null }, W(app))
const frameAt = async (p, app, want) => {
  await p.waitForFunction(([W, want]) => { const f = document.querySelector(`${W} iframe.storewin__frame`); try { return !!f && f.contentWindow.location.pathname + f.contentWindow.location.search === want } catch { return false } }, [W(app), want], { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(700)
  return inFrame(p, app)
}
const close = async (p, app) => {
  await p.locator(`${W(app)} button[aria-label^="Close"]`).click({ force: true })
  await p.waitForTimeout(450)
}
/** Log In, once the sheet is down with an address in its field: its inbox's six digits, a number, its six
 * digits, and a name (someone the demo's list has a name for is not asked). */
const finishLogIn = async (p, phone, name) => {
  await p.locator('.account input[type=email]').press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  await p.keyboard.type(phone)
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  await p.keyboard.type('246810')
  await p.waitForTimeout(1500)
  if (name) {
    await p.keyboard.type(name)
    await p.locator('.account__go').click()
    await p.waitForTimeout(1500)
  }
}
const logInFromBar = async (p, email, phone, name) => {
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill(email)
  await finishLogIn(p, phone, name)
}
const logOut = async (p) => {
  await p.locator('.menubar__login').click()
  await p.locator('.account__row', { hasText: 'Log Out' }).click()
  await p.waitForTimeout(900)
}
let axed = 0
const axe = async (p, name, scope = WIN) => {
  await p.addScriptTag({ path: AXE }).catch(() => {})
  const res = await p.evaluate(async (scope) => {
    const r = await window.axe.run(document.querySelector(scope), { resultTypes: ['violations'] })
    return r.violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ').slice(0, 90) + ' :: ' + (n.any[0]?.message || n.none[0]?.message || '').slice(0, 110)) }))
  }, scope)
  axed++
  check(`axe: ${name}`, res.length === 0, JSON.stringify(res))
}

const BOOKS = 'Chromatic | Build the Future | In Plain Sight | WS Catalog'
const LIBRARY = 'Frequently Asked | In Their Words | The Portfolio'
const LOVED = 'Zero to One | The Almanack of Naval Ravikant | The Anthology of Balaji | Read Write Own | The Messy Middle | Secrets of Sand Hill Road | Measure What Matters | The Beginning of Infinity | The Everything Store | Who Is Michael Ovitz? | Runnin’ Down a Dream | Life at the Speed of Play | Incorruptible'
const ART = 'America Must Win | Becoming Steve Jobs | Outatime | Return of the Jedi | Tesla Flying | An Extraordinary Life'
const EIGHT = 'Matte Leather | Scuderia Red | Solar Orange | Alexandrite | Illusion Blue | Supersonic | Pearl Lavender | Mantis Green'

;(async () => {
  const browser = await A.launch()

  // ================= Someone the desk does not know: the pane
  let t = A.keeping(await A.open(browser, { device: DESK, base: BASE, query: 'still&empty' }))
  let p = t.page
  // (what the page asks of the network from here on: an address given to My VIP is sent nowhere)
  const asked = []
  p.on('request', (r) => asked.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`))
  await p.waitForSelector('.dock [data-dock-app="myvip"]', { timeout: 30000 })
  const dockSays = await p.locator('.dock [data-dock-app="myvip"]').evaluate((el) => `${el.getAttribute('aria-label') ?? ''} ${el.textContent ?? ''}`)
  await openVip(p)
  let l = await look(p)
  const pane = await p.evaluate((W) => {
    const w = document.querySelector(W)
    const a = w.querySelector('.mv-ask')
    const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom } }
    const input = a.querySelector('input')
    const go = a.querySelector('.mv-ask__go')
    const win = box(w)
    const f = box(input)
    const g = box(go)
    return {
      mark: !!a.querySelector('.mv-ask__mark svg'),
      order: [...a.children].map((el) => el.className || el.tagName.toLowerCase()).join(' > '),
      head: a.querySelector('h1').textContent,
      lines: [...a.querySelectorAll('p')].map((el) => el.textContent),
      fields: a.querySelectorAll('input, textarea, select').length,
      label: a.querySelector(`label[for="${input.id}"]`)?.textContent ?? null,
      type: input.type,
      buttons: [...a.querySelectorAll('button')].map((b) => `${b.getAttribute('aria-label') ?? b.textContent.trim()}${b.disabled ? '-' : ''}`).join(' | '),
      links: a.querySelectorAll('a').length,
      has: document.activeElement === input,
      field: { w: Math.round(f.w), h: Math.round(f.h), radius: getComputedStyle(input).borderTopLeftRadius, from: getComputedStyle(input).textAlign },
      arrow: { w: Math.round(g.w), h: Math.round(g.h), round: getComputedStyle(go).borderTopLeftRadius, inside: g.x > f.x && g.r < f.r && g.y > f.y && g.b < f.b, fromRight: Math.round(f.r - g.r), middle: Math.abs(g.y + g.h / 2 - (f.y + f.h / 2)) <= 1, drawn: !!go.querySelector('svg') },
      centred: Math.abs(f.x + f.w / 2 - (win.x + win.w / 2)) <= 1,
      later: { size: getComputedStyle(a.querySelector('.mv-ask__later')).fontSize, under: box(a.querySelector('.mv-ask__later')).y > f.b },
    }
  }, WIN)
  check('its line in the Dock says what it is now: “The store, picked for you”', /The store, picked for you/.test(dockSays), dockSays)
  check('for someone the desk does not know, My VIP opens at the stores’ size on one pane: its name in the bar, and no three parts, no cog and no page of the store behind it', (await sizeOf(p, 'myvip')) === '1120x720' && l.face === 'ask' && l.name === 'My VIP' && l.tabs === '' && l.cog === null && l.frames === 0 && l.who === null, JSON.stringify({ size: await sizeOf(p, 'myvip'), face: l.face, name: l.name, tabs: l.tabs, cog: l.cog, frames: l.frames }))
  check('the pane is set out as Apple asks for an Apple Account: its mark, “My VIP”, one line that says what the address is for and that it is no log-in, one field named Email, and a small “Not Now”: nothing else', pane.mark && pane.head === 'My VIP' && pane.lines.length === 1 && /^Enter your email to see Shrug’s store picked for you\. It doesn’t log you in\.$/.test(pane.lines[0]) && pane.fields === 1 && pane.label === 'Email' && pane.type === 'email' && pane.buttons === 'Continue- | Not Now' && pane.links === 0 && /^mv-ask__mark > h1 > p > mv-ask__field > mv-ask__later$/.test(pane.order), JSON.stringify(pane))
  check('the field is 360 by 56 with corners of 12, in the middle of the window, and has the keyboard, and what is typed in it begins at its left; the round arrow is 32 across, inside the field at its right end, in the middle of its height, and asleep while there is no address', pane.field.w === 360 && pane.field.h === 56 && pane.field.radius === '12px' && pane.field.from === 'left' && pane.centred && pane.has && pane.arrow.w === 32 && pane.arrow.h === 32 && pane.arrow.round === '50%' && pane.arrow.inside && pane.arrow.fromRight === 12 && pane.arrow.middle && pane.arrow.drawn && pane.later.under, JSON.stringify(pane))
  await axe(p, 'the pane, for someone unknown (light desk)')

  // ---- an address that is not one
  await field(p).fill('sam')
  const asleep = await p.locator(`${WIN} .mv-ask__go`).isDisabled()
  await p.keyboard.press('Enter')
  await p.waitForTimeout(250)
  let told = await p.evaluate((W) => { const a = document.querySelector(`${W} .mv-ask`); const say = a?.querySelector('[role="alert"]'); const input = a?.querySelector('input'); return { says: say?.textContent ?? null, invalid: input?.getAttribute('aria-invalid'), described: !!say && (input?.getAttribute('aria-describedby') ?? '').split(' ').includes(say.id), has: document.activeElement === input } }, WIN)
  check('something that is not an address leaves the arrow asleep, and Return says so under the field, to a reader too, and goes nowhere: “That doesn’t look like an email address.”', asleep && told.says === 'That doesn’t look like an email address.' && told.invalid === 'true' && told.described && told.has && (await look(p)).face === 'ask', JSON.stringify({ asleep, told }))
  await field(p).fill('sam@ramp')
  const still = await p.locator(`${WIN} .mv-ask__go`).isDisabled()
  told = await p.evaluate((W) => document.querySelector(`${W} .mv-ask [role="alert"]`)?.textContent ?? null, WIN)
  await field(p).fill('sam@ramp.com')
  const woke = !(await p.locator(`${WIN} .mv-ask__go`).isDisabled())
  check('typing again takes what was said away; an address with no dot after its @ is not one yet; a well formed one wakes the arrow', still && told === null && woke, JSON.stringify({ still, told, woke }))
  await axe(p, 'the pane, with an address in its field')
  await field(p).fill('')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(200)
  check('Return on an empty field asks for one: “Enter your email address.”', (await p.evaluate((W) => document.querySelector(`${W} .mv-ask [role="alert"]`)?.textContent ?? null, WIN)) === 'Enter your email address.')

  // ---- Not Now: the store, as a visitor
  await p.locator(`${WIN} .mv-ask__later`).click()
  await settled(p)
  l = await look(p)
  const bar = await p.evaluate((W) => {
    const w = document.querySelector(W).getBoundingClientRect()
    const seg = document.querySelector(`${W} .mv-seg`)
    const s = seg.getBoundingClientRect()
    const cog = document.querySelector(`${W} .mv-cog`).getBoundingClientRect()
    const lit = seg.querySelector('.mv-seg__lit').getBoundingClientRect()
    const on = seg.querySelector('[aria-selected="true"]').getBoundingClientRect()
    return { role: seg.getAttribute('role'), middle: Math.abs(s.x + s.width / 2 - (w.x + w.width / 2)) <= 1, top: Math.round(s.y + s.height / 2 - w.y), parts: [...seg.querySelectorAll('[role="tab"]')].map((b) => Math.round(b.getBoundingClientRect().width)), one: seg.querySelectorAll('.mv-seg__lit').length, litOn: Math.abs(lit.x - on.x) <= 1 && Math.abs(lit.width - on.width) <= 1, cogRight: Math.round(w.right - cog.right), cogTop: Math.round(cog.y + cog.height / 2 - w.y), controls: document.querySelector(`${W} [role="tabpanel"]`)?.getAttribute('aria-labelledby') }
  }, WIN)
  check('Not Now puts the pane away for the visit: the window is the store, with Read, Write and Own in the middle of its bar as one control of three equal parts (Read lit, at its front), and a cog at the bar’s right', l.face === 'store' && l.name === 'My VIP' && l.tabs === 'Read* | Write | Own' && bar.role === 'tablist' && bar.middle && bar.top === 30 && new Set(bar.parts).size === 1 && bar.one === 1 && bar.litOn && /^Settings/.test(l.cog ?? '') && bar.cogRight === 28 && bar.cogTop === 30 && bar.controls === 'mv-tab-read', JSON.stringify({ l: { face: l.face, tabs: l.tabs, cog: l.cog }, bar }))
  check('its head says who it is picked for: a visitor, with the way to give an address after all', !!l.who && l.who.label === 'Picked for' && l.who.name === 'A visitor' && l.who.says === 'Enter your email to have My VIP picked for you.' && l.who.keys === 'Enter Email', JSON.stringify(l.who))
  check('Read holds the books, twenty of them on three shelves: Shrug’s four first, then the three of the Library, then the thirteen it loves, each by its cover, its name and who it is by', l.part === 'read' && l.shelves.map((s) => `${s.title}:${s.things.length}`).join(' | ') === 'Books from Shrug:4 | Library:3 | Books we love:13' && names(l, 'ours') === BOOKS && names(l, 'library') === LIBRARY && names(l, 'loved') === LOVED && l.shelves.every((s) => s.things.every((x) => x.drawn && x.by)) && shelfOf(l, 'ours').things.every((x) => x.by === 'Made by Shrug') && shelfOf(l, 'loved').things[0].by === 'Peter Thiel with Blake Masters' && shelfOf(l, 'library').note === 'Read here, on screen.' && shelfOf(l, 'loved').note === 'Bought on Amazon.', JSON.stringify(l.shelves.map((s) => `${s.title}:${s.things.map((x) => x.name).join(',')}`)))
  check('a book that can be pre-ordered says so on its cover, and when it is sent; one that is simply for sale says nothing, and no price is on any of them (a price is on a thing’s own page)', shelfOf(l, 'ours').things.map((x) => `${x.tab ?? ''}/${x.ships ?? ''}`).join(' | ') === '/ | Pre-order/Ships in 2–3 weeks | Pre-order/Ships in 2–3 weeks | /' && l.shelves.every((s) => s.things.every((x) => x.price === null)) && shelfOf(l, 'loved').things.every((x) => !x.tab && !x.lock), JSON.stringify(shelfOf(l, 'ours').things.map((x) => [x.tab, x.ships, x.price])))
  check('a book of the Library that is for members has a lock on it and says what unlocks it, “Log in to read”; the one that is anyone’s says Preview and has none', shelfOf(l, 'library').things.map((x) => `${x.tab ?? ''}/${x.lock ?? ''}/${x.locked}`).join(' | ') === 'Preview//false | /Log in to read/true | /Log in to read/true', JSON.stringify(shelfOf(l, 'library').things.map((x) => [x.tab, x.lock, x.locked])))
  await axe(p, 'the store, Read, for a visitor (light desk)')

  // ---- one part gives way to the next by moving; nothing blinks
  await p.locator(`${WIN} .mv-seg [data-part="own"]`).click()
  const mid = await p.evaluate((W) => { const w = document.querySelector(W); const gone = w.querySelector('.mv-part[data-leave]'); const come = w.querySelector('.mv-part[data-enter]'); return { gone: gone ? { hidden: gone.getAttribute('aria-hidden'), inert: gone.hasAttribute('inert'), anim: getComputedStyle(gone).animationName, shelves: gone.querySelectorAll('.mv-shelf').length } : null, come: come ? { part: come.dataset.part, anim: getComputedStyle(come).animationName, dur: getComputedStyle(come).animationDuration } : null, lit: getComputedStyle(w.querySelector('.mv-seg__lit')).transitionProperty } }, WIN)
  await settled(p)
  l = await look(p)
  const after = await p.evaluate((W) => ({ parts: document.querySelectorAll(`${W} .mv-part`).length, top: document.querySelector(`${W} .mv`).scrollTop }), WIN)
  check('pressed, Own takes Read’s place by moving, not by a blink: for a quarter of a second the two are both there, Read going one way, out of reach of a reader and the keyboard, and Own coming from the other, and the lit part of the control slides across; then there is only Own', !!mid.gone && mid.gone.hidden === 'true' && mid.gone.inert && mid.gone.anim === 'mv-out' && mid.gone.shelves === 3 && mid.come?.part === 'own' && mid.come.anim === 'mv-in' && mid.come.dur === '0.26s' && /transform/.test(mid.lit) && after.parts === 1 && after.top === 0 && l.tabs === 'Read | Write | Own*', JSON.stringify({ mid, after, tabs: l.tabs }))
  check('Own holds the products: the six art pieces, each once, by its artwork and its name; and the chair in its twenty-four colors, the eight of the studio first, each on its color with how it is to be had', l.part === 'own' && l.shelves.map((s) => `${s.title}:${s.things.length}`).join(' | ') === 'Art:6 | The Workspace chair:24' && names(l, 'art') === ART && names(l, 'chairs').startsWith(EIGHT + ' | ') && shelfOf(l, 'chairs').things.slice(0, 8).every((x) => x.by === 'Available now') && shelfOf(l, 'chairs').things.slice(8).every((x) => x.by === 'Made to Order') && l.shelves.every((s) => s.things.every((x) => x.drawn)) && shelfOf(l, 'art').things.every((x) => !/Acrylic|Framed|Museum/.test(x.name)), JSON.stringify(l.shelves.map((s) => `${s.title}:${s.things.map((x) => x.name).join(',')}`)))
  const grounds = await p.evaluate((W) => [...document.querySelectorAll(`${W} [data-shelf="chairs"] .mv-thing`)].slice(0, 3).map((li) => getComputedStyle(li.querySelector('.mv-pic')).backgroundColor + ' ' + (li.querySelector('.mv-pic img')?.getAttribute('src') ?? '')), WIN)
  check('a chair stands on its own color, as WS’s slabs have it: Matte Leather on its black, Scuderia Red on its red, Solar Orange on its orange', grounds.join(' | ') === 'rgb(20, 20, 20) /workspace/chairs/matte-black.webp | rgb(255, 48, 44) /workspace/chairs/scuderia-red.webp | rgb(255, 121, 0) /workspace/chairs/solar-orange.webp', grounds.join(' | '))
  check('a visitor is shown no price here, and no lock; they are told once, over the chairs, that members pay less, with the way to log in for that price', l.shelves.every((s) => s.things.every((x) => x.price === null && x.lock === null && !x.locked)) && shelfOf(l, 'chairs').note === 'Members pay less. Log in for the VIP price' && shelfOf(l, 'art').note === null, JSON.stringify({ chairs: shelfOf(l, 'chairs').note, art: shelfOf(l, 'art').note }))
  await axe(p, 'the store, Own, for a visitor (light desk)')
  await p.locator(`${WIN} [data-shelf="chairs"] .mv-link`).click()
  await p.waitForSelector('.account', { timeout: 5000 })
  const vipSheet = await p.evaluate(() => ({ head: document.querySelector('.account__head')?.textContent ?? null, field: document.querySelector('.account input[type=email]')?.value ?? null }))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  check('that way lets Log In down, saying what for (“Log in for the VIP price”), with nothing in its field: they gave no address', vipSheet.head === 'Log in for the VIP price' && vipSheet.field === '', JSON.stringify(vipSheet))

  // ---- Write: no essay has been supplied, and it says so
  await pick(p, 'write')
  l = await look(p)
  const offer = await p.evaluate((W) => [...document.querySelectorAll(`${W} #mv-panel .mv-door`)].map((b) => b.textContent.replace(/\s+/g, ' ').trim()).join(' | '), WIN)
  check('Write holds the essays, and none has been supplied: it says so in one line, and offers Write itself', l.part === 'write' && l.tabs === 'Read | Write* | Own' && l.shelves.length === 1 && l.shelves[0].title === 'Essays' && l.shelves[0].things.length === 0 && l.shelves[0].none === 'No essays yet. When Shrug publishes one, it will be here to read.' && offer === 'Open WriteEssays, and a page to write on', JSON.stringify({ shelves: l.shelves, offer }))
  await axe(p, 'the store, Write, with no essays (light desk)')
  await p.locator(`${WIN} #mv-panel .mv-door`).click()
  await p.waitForSelector(`${W('write')}[data-open]`, { timeout: 15000 })
  await p.waitForTimeout(600)
  check('the offer opens Write, in front, in a window of its own', (await front(p)) === 'write', String(await front(p)))
  await close(p, 'write')

  // ---- a thing pressed opens its own store on it; My VIP has no checkout of its own
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await pick(p, 'own')
  await thing(p, 'art-2').click()
  let at = await frameAt(p, 'store', '/vip/store/?k=art&p=art-2')
  check('a piece pressed opens Own, in front, on that piece’s own page, and the desk’s address names it; nothing is bought in My VIP, which has no checkout', (await front(p)) === 'store' && at === '/vip/store/?k=art&p=art-2' && (await p.evaluate(() => location.search)).includes('open=artstore&at=art-2') && (await p.locator(`${WIN} iframe, ${WIN} [aria-label="Checkout"]`).count()) === 0, JSON.stringify({ front: await front(p), at, search: await p.evaluate(() => location.search) }))
  await close(p, 'store')
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await p.waitForTimeout(400)
  await thing(p, 'chair-scuderia-red').click()
  at = await frameAt(p, 'workspace', '/vip/store/?k=chairs&p=chair-scuderia-red')
  const chairPage = await p.frameLocator(`${W('workspace')} iframe.storewin__frame`).locator('body').innerText().catch(() => '')
  check('a chair pressed opens WS, in front, on the page that chair is bought on; a visitor is shown its MSRP there, $1,300, and not what a member pays', (await front(p)) === 'workspace' && at === '/vip/store/?k=chairs&p=chair-scuderia-red' && /\$1,300/.test(chairPage) && !/\$1,100/.test(chairPage), JSON.stringify({ front: await front(p), at, page: chairPage.replace(/\s+/g, ' ').slice(0, 200) }))
  await close(p, 'workspace')
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await pick(p, 'read')
  await thing(p, 'chromatic').click()
  at = await frameAt(p, 'books', '/vip/store/?k=books&p=chromatic')
  check('a book of Shrug’s pressed opens Read, in front, on that book’s own page in the Book Store', (await front(p)) === 'books' && at === '/vip/store/?k=books&p=chromatic', JSON.stringify({ front: await front(p), at }))
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await p.waitForTimeout(400)
  await thing(p, 'loved-zero-to-one').click()
  at = await frameAt(p, 'books', '/vip/store/?k=books&p=loved-zero-to-one')
  check('a book it loves opens Read on that book’s page, where it is bought on Amazon', (await front(p)) === 'books' && at === '/vip/store/?k=books&p=loved-zero-to-one', JSON.stringify({ front: await front(p), at }))
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await p.waitForTimeout(400)
  await thing(p, 'library:frequently-asked').click()
  await p.waitForSelector(`${W('books')} .ss-window[data-reading]`, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(500)
  const reading = await p.evaluate((W) => ({ reading: document.querySelector(`${W} .ss-window`)?.hasAttribute('data-reading') ?? false, says: document.querySelector(`${W} .ss-window__bar`)?.textContent.replace(/\s+/g, ' ').trim() ?? '' }), W('books'))
  check('a book of the Library that is anyone’s opens Read on that book, in the reader', (await front(p)) === 'books' && reading.reading && /Frequently Asked/.test(reading.says), JSON.stringify(reading))
  await close(p, 'books')

  // ---- the cog, for a visitor: the page that asks them to log in, and the way back
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await p.waitForTimeout(400)
  await p.locator(`${WIN} .mv-cog`).click()
  await p.frameLocator(`${WIN} iframe.storewin__frame`).locator('.ui-door').waitFor({ timeout: 20000 })
  await p.waitForTimeout(400)
  l = await look(p)
  const door = await p.frameLocator(`${WIN} iframe.storewin__frame`).locator('.ui-door').evaluate(A.said)
  check('the cog opens what My VIP was: the store’s own page for what is a member’s, in its frame, which asks a visitor to log in as it always did; the bar’s head is the way back, “‹ My VIP”, and the three parts and the cog are put away', l.face === 'settings' && (await inFrame(p, 'myvip')) === '/vip/store/?k=yours' && /Log in to see My VIP/.test(door) && l.back === 'Back to My VIP' && l.name === null && l.tabs === '' && l.cog === null && (await p.evaluate(() => location.search)).includes('open=vip&at=settings'), JSON.stringify({ face: l.face, at: await inFrame(p, 'myvip'), door, back: l.back, search: await p.evaluate(() => location.search) }))
  await axe(p, 'behind the cog, for a visitor: the window and its bar (light desk)')
  await p.locator(`${WIN} .storeback`).click()
  await settled(p)
  l = await look(p)
  check('the way back leads to the store, on the part it was left on', l.face === 'store' && l.tabs === 'Read* | Write | Own' && l.back === null && l.name === 'My VIP', JSON.stringify({ face: l.face, tabs: l.tabs }))

  // ================= An address given: at a domain that is not on the list
  await p.locator(`${WIN} .mv-who button`, { hasText: 'Enter Email' }).click()
  await p.waitForSelector(`${WIN} .mv-ask input`, { timeout: 5000 })
  await p.waitForTimeout(300)
  check('“Enter Email” in the head brings the pane back, its field with the keyboard', (await look(p)).face === 'ask' && (await p.evaluate((W) => document.activeElement === document.querySelector(`${W} .mv-ask input`), WIN)))
  await field(p).fill('Pat@Example.com')
  await p.locator(`${WIN} .mv-ask__go`).click()
  await settled(p)
  l = await look(p)
  check('an address given with the arrow: the store is picked for it, and its head says so, the address in small letters, that they are not logged in, and the ways to log in and to say it is not them', l.face === 'store' && l.who?.name === 'pat@example.com' && l.who.says === 'Not logged in. Log in for the VIP price, and for what is kept for members.' && l.who.keys === 'Log In | Not you?', JSON.stringify(l.who))
  await pick(p, 'own')
  l = await look(p)
  check('an address at a domain that is not on the list is shown what a visitor is: no price, no lock, and that members pay less', l.shelves.every((s) => s.things.every((x) => x.price === null && x.lock === null)) && shelfOf(l, 'chairs').note === 'Members pay less. Log in for the VIP price')
  // (it is kept for the visit: loaded again, the window is the store, for the same address)
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector('.dock [data-dock-app="myvip"]', { timeout: 30000 })
  if (!(await p.locator(`${WIN}[data-open]`).count())) await openVip(p)
  await settled(p)
  l = await look(p)
  check('the address is kept for the visit: with the page loaded again, My VIP is the store, picked for the same address, and the pane is not shown', l.face === 'store' && l.who?.name === 'pat@example.com', JSON.stringify(l.who))
  await p.locator(`${WIN} .mv-who button`, { hasText: 'Log In' }).click()
  await p.waitForSelector('.account input[type=email]', { timeout: 5000 })
  const offered = await p.locator('.account input[type=email]').inputValue()
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  check('giving it was not logging in: the bar still says Log In; and Log In, let down from the head, has that address in its field to go on with', (await p.locator('.menubar__login').innerText()).trim() === 'Log In' && offered === 'pat@example.com', offered)
  await p.locator(`${WIN} .mv-who button`, { hasText: 'Not you?' }).click()
  await p.waitForSelector(`${WIN} .mv-ask input`, { timeout: 5000 })
  const forgot = await p.evaluate(() => ({ kept: Object.keys(sessionStorage).filter((k) => /myvip/.test(k)).map((k) => sessionStorage.getItem(k)).join(), field: document.querySelector('.wf[data-app="myvip"] .mv-ask input').value }))
  await p.locator('.menubar__login').click()
  await p.waitForSelector('.account input[type=email]', { timeout: 5000 })
  const offeredNow = await p.locator('.account input[type=email]').inputValue()
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  check('“Not you?” forgets it: the pane is back with an empty field, nothing of the address is kept, and Log In is not offered it', forgot.kept === '' && forgot.field === '' && offeredNow === '', JSON.stringify({ forgot, offeredNow }))

  // ================= An address at a domain on Shrug's list
  await p.locator(`${WIN} .mv-ask input`).click()
  await give(p, 'sam@ramp.com')
  l = await look(p)
  check('an address at a listed domain: the head says the address, the domain, and what it brings: “ramp.com is on Shrug’s list. Log in to join it, and to buy at the price for ramp.com.”', l.who?.name === 'sam@ramp.com' && l.who.says === 'ramp.com is on Shrug’s list. Log in to join it, and to buy at the price for ramp.com.' && l.who.keys === 'Log In | Not you?', JSON.stringify(l.who))
  check('nothing of the address was sent anywhere: no request the page made since it opened carries it or its domain', !asked.some((r) => /ramp\.com|sam%40|pat%40|example\.com\b.*pat/i.test(r)), asked.filter((r) => /ramp|sam%40/i.test(r)).join(' / ').slice(0, 300))
  await pick(p, 'own')
  l = await look(p)
  const chairs = shelfOf(l, 'chairs').things
  check('every chair shows the price its domain brings, named for the domain, under what it costs someone not logged in: Matte Leather $1,000 under $1,200, any other $1,100 under $1,300, “Price for ramp.com”', chairs.length === 24 && chairs[0].price === '$1,000 / $1,200 / Price for ramp.com' && chairs.slice(1).every((x) => x.price === '$1,100 / $1,300 / Price for ramp.com'), JSON.stringify(chairs.slice(0, 3).map((x) => x.price)))
  check('…and says it cannot be paid as they are: a lock, and “Log in to buy at this price”, on each; it is read out with the chair, “in place of” what it would have cost; nothing is said over the chairs of members paying less', chairs.every((x) => x.lock === 'Log in to buy at this price' && x.locked) && chairs[1].says === 'Scuderia Red, Available now. $1,100 in place of $1,300, Price for ramp.com. Log in to buy at this price. 2 of 24' && shelfOf(l, 'chairs').note === null, JSON.stringify({ says: chairs[1].says, note: shelfOf(l, 'chairs').note }))
  const lockLines = await p.evaluate((W) => [...document.querySelectorAll(`${W} [data-shelf="chairs"] .mv-lock`)].map((el) => Math.round(el.getBoundingClientRect().height)), WIN)
  check('what a chair says under its lock is on one line, in the window as it opens', lockLines.length === 24 && lockLines.every((h) => h <= 18), [...new Set(lockLines)].join())
  check('the art, which has one price for everyone, shows none and has no lock: the domain brings nothing on it', shelfOf(l, 'art').things.every((x) => x.price === null && x.lock === null && !x.locked))
  await axe(p, 'the store, Own, for an address at a listed domain: prices and locks (light desk)')
  await pick(p, 'read')
  l = await look(p)
  check('nor do the books; the Library’s two for members are still locked, there being nobody logged in', l.shelves.every((s) => s.things.every((x) => x.price === null)) && shelfOf(l, 'library').things.map((x) => x.lock ?? '').join(' | ') === ' | Log in to read | Log in to read')

  // ---- that price is not theirs to pay: the store's own page charges whoever is really logged in
  await p.goto(BASE + '?still&empty&open=workspace&at=chair-scuderia-red', { waitUntil: 'load' })
  at = await frameAt(p, 'workspace', '/vip/store/?k=chairs&p=chair-scuderia-red')
  const asVisitor = (await p.frameLocator(`${W('workspace')} iframe.storewin__frame`).locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ')
  check('the chair’s own page, in WS, knows nothing of the address they typed: it shows what a visitor pays, $1,300, with the way to log in for the VIP price, and $1,100 is nowhere on it', at === '/vip/store/?k=chairs&p=chair-scuderia-red' && /\$1,300/.test(asVisitor) && !/\$1,100/.test(asVisitor) && /Log in for the VIP price/.test(asVisitor) && !/ramp\.com/.test(asVisitor), asVisitor.slice(0, 260))
  await close(p, 'workspace')

  // ---- the lock, pressed: Log In comes down with their address in it, and the thing is gone on to once they are in
  await openVip(p)
  await settled(p)
  await pick(p, 'own')
  await thing(p, 'chair-scuderia-red').click()
  await p.waitForSelector('.account input[type=email]', { timeout: 5000 })
  let sheet = await p.evaluate(() => ({ lead: document.querySelector('.account__lead')?.textContent ?? null, field: document.querySelector('.account input[type=email]')?.value ?? null }))
  check('a chair at its domain’s price, pressed, is not opened: Log In is let down, saying what for, with their address already in its field', (await front(p)) === 'myvip' && (await p.locator(`${W('workspace')}[data-open]`).count()) === 0 && sheet.lead === 'Log in to buy Workspace, Scuderia Red at the price for ramp.com. It opens once you’re in.' && sheet.field === 'sam@ramp.com', JSON.stringify(sheet))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(500)
  check('put away without logging in, nothing is opened, and they are where they were', (await front(p)) === 'myvip' && (await p.locator(`${W('workspace')}[data-open]`).count()) === 0 && (await p.locator('.menubar__login').innerText()).trim() === 'Log In')
  await thing(p, 'chair-scuderia-red').click()
  await p.waitForSelector('.account input[type=email]', { timeout: 5000 })
  await finishLogIn(p, '415 555 0161', 'Sam Okafor')
  at = await frameAt(p, 'workspace', '/vip/store/?k=chairs&p=chair-scuderia-red')
  await p.waitForTimeout(900)
  const asMember = (await p.frameLocator(`${W('workspace')} iframe.storewin__frame`).locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ')
  check('logged in from there (their inbox, a number, a name), they are taken on to the chair: WS in front on its page, at the price they were shown, $1,100 under $1,300, theirs to pay now', (await front(p)) === 'workspace' && at === '/vip/store/?k=chairs&p=chair-scuderia-red' && /\$1,100/.test(asMember) && /\$1,300/.test(asMember) && (await p.locator('.menubar__login').innerText()).trim() !== 'Log In' && (await p.locator('.account').count()) === 0, JSON.stringify({ front: await front(p), at, page: asMember.slice(0, 220) }))
  await close(p, 'workspace')
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await settled(p)
  l = await look(p)
  const mine = shelfOf(l, 'chairs').things
  check('logged in, and on the list for their domain, My VIP is picked for them by name: the head says who, and that ramp.com is on the list and what it brings them; the price for ramp.com is on each chair with no lock', l.who?.name === 'Sam Okafor' && l.who.says === 'ramp.com is on Shrug’s list. You’re on it as an Investor, with the price for ramp.com.' && l.who.keys === '' && mine[1].price === '$1,100 / $1,300 / Price for ramp.com' && mine.every((x) => x.lock === null && !x.locked) && shelfOf(l, 'chairs').note === null, JSON.stringify({ who: l.who, chair: mine[1] }))
  await pick(p, 'read')
  l = await look(p)
  check('and a book for members is theirs to read: it says Members, and has no lock', shelfOf(l, 'library').things.map((x) => `${x.tab ?? ''}/${x.lock ?? ''}/${x.locked}`).join(' | ') === 'Preview//false | Members//false | Members//false', JSON.stringify(shelfOf(l, 'library').things.map((x) => [x.tab, x.lock])))
  await axe(p, 'the store, Read, for someone logged in (light desk)')

  // ---- logged out: nobody the desk knows, and the address is forgotten with them
  await logOut(p)
  await p.waitForSelector(`${WIN} .mv-ask input`, { timeout: 10000 })
  const out = await p.evaluate(() => ({ kept: Object.keys(sessionStorage).filter((k) => /myvip/.test(k)).length, field: document.querySelector('.wf[data-app="myvip"] .mv-ask input').value }))
  check('logged out, My VIP is the pane again, and the address they gave before is not kept', (await look(p)).face === 'ask' && out.kept === 0 && out.field === '', JSON.stringify(out))
  check('nothing went wrong on the way', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= A book of the Library that is for members: the lock, and where it leads
  t = A.keeping(await A.open(browser, { device: DESK, base: BASE, query: 'still&empty' }))
  p = t.page
  await p.waitForSelector('.dock [data-dock-app="myvip"]', { timeout: 30000 })
  await openVip(p)
  await give(p, 'robin@example.com')
  await thing(p, 'library:in-their-words').click()
  await p.waitForSelector('.account input[type=email]', { timeout: 5000 })
  sheet = await p.evaluate(() => ({ lead: document.querySelector('.account__lead')?.textContent ?? null, field: document.querySelector('.account input[type=email]')?.value ?? null }))
  check('a book for members, pressed by someone not logged in, is not opened: Log In is let down, saying “Log in to read “In Their Words”. It opens once you’re in.”, with their address in its field', sheet.lead === 'Log in to read “In Their Words”. It opens once you’re in.' && sheet.field === 'robin@example.com' && (await p.locator(`${W('books')}[data-open]`).count()) === 0, JSON.stringify(sheet))
  await finishLogIn(p, '415 555 0162', 'Robin Vale')
  await p.waitForSelector(`${W('books')} .ss-window[data-reading]`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(700)
  const opened = await p.evaluate((W) => ({ reading: document.querySelector(`${W} .ss-window`)?.hasAttribute('data-reading') ?? false, says: document.querySelector(`${W} .ss-window__bar`)?.textContent.replace(/\s+/g, ' ').trim() ?? '', ask: document.querySelectorAll(`${W} .bk-ask`).length }), W('books'))
  check('once they are in, Read opens in front on that book, in the reader, with nothing more asked', (await front(p)) === 'books' && opened.reading && /In Their Words/.test(opened.says) && opened.ask === 0, JSON.stringify(opened))
  await close(p, 'books')

  // ================= A member: never the pane; the VIP price; what they own, marked and last; the cog
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await settled(p)
  l = await look(p)
  check('someone logged in is never shown the pane: My VIP is the store, picked for them by name, with their address under it and nothing to press in its head', l.face === 'store' && l.who?.name === 'Robin Vale' && l.who.says === 'robin@example.com' && l.who.keys === '', JSON.stringify(l.who))
  await pick(p, 'own')
  l = await look(p)
  check('a member is shown the VIP price on each chair, under its MSRP, with no lock: theirs to pay; and nothing over the chairs', shelfOf(l, 'chairs').things[0].price === '$1,000 / $1,200 / VIP price' && shelfOf(l, 'chairs').things.slice(1).every((x) => x.price === '$1,100 / $1,300 / VIP price' && !x.lock) && shelfOf(l, 'chairs').note === null && shelfOf(l, 'art').things.every((x) => x.price === null), JSON.stringify(shelfOf(l, 'chairs').things.slice(0, 2).map((x) => x.price)))
  // (three orders are put in the demo's store for them, as it keeps them: a piece bought framed, a chair
  // bought, and a book pre-ordered. Buying each through its checkout is held in store-window.cjs and workspace.cjs)
  await p.evaluate(() => {
    const order = (n, productId, productName, status, paid) => ({ id: `demo-fixture-${n}`, reference: `SV-FIXTR${n}`, status, productId, productName, option: '', number: '', points: 0, paid, placed: new Date(Date.now() - 86400000 * n).toISOString(), who: 'robin@example.com' })
    // (the framed piece was bought when it was called Framed Wood: what was bought is shown under its name now, Museum)
    localStorage.setItem('shrugdemo.store.v3', JSON.stringify({ orders: [order(1, 'art-3-framed', 'Outatime, Framed Wood', 'Paid', 220), order(2, 'chair-solar-orange', 'Workspace, Solar Orange', 'Paid', 1170), order(3, 'build-the-future', 'Build the Future', 'Pre-order', 50)], left: {}, shipTos: {}, scene: 'normal' }))
  })
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector('.dock [data-dock-app="myvip"]', { timeout: 30000 })
  if (!(await p.locator(`${WIN}[data-open]`).count())) await openVip(p)
  await settled(p)
  await pick(p, 'own')
  l = await look(p)
  const art = shelfOf(l, 'art').things
  const seats = shelfOf(l, 'chairs').things
  check('what they own is marked and comes last on its shelf: Outatime, bought framed, is the last of the six pieces and says “You own this”; Solar Orange is the last of the chairs and says the same, with no price on it', art.map((x) => x.name).join(' | ') === 'America Must Win | Becoming Steve Jobs | Return of the Jedi | Tesla Flying | An Extraordinary Life | Outatime' && art[5].tab === 'You own this' && art[5].mine && art.slice(0, 5).every((x) => !x.mine && !x.tab) && seats.length === 24 && seats[23].name === 'Solar Orange' && seats[23].tab === 'You own this' && seats[23].price === null && seats.slice(0, 23).every((x) => !x.mine && x.price) && seats.slice(0, 7).map((x) => x.name).join(' | ') === EIGHT.replace(' | Solar Orange', ''), JSON.stringify({ art: art.map((x) => [x.name, x.tab]), last: seats[23] }))
  await pick(p, 'read')
  l = await look(p)
  const ours = shelfOf(l, 'ours').things
  check('a book they have pre-ordered is last of Shrug’s four, and says “Pre-ordered”; the one still to pre-order says so', ours.map((x) => `${x.name}:${x.tab ?? ''}`).join(' | ') === 'Chromatic: | In Plain Sight:Pre-order | WS Catalog: | Build the Future:Pre-ordered' && ours[3].mine, JSON.stringify(ours.map((x) => [x.name, x.tab])))
  await axe(p, 'the store, Own, for a member: prices, and what is theirs', WIN)

  // ---- the cog, for a member: what My VIP was, the card's page behind it, and the ways back
  await p.locator(`${WIN} .mv-cog`).click()
  const v = p.frameLocator(`${WIN} iframe.storewin__frame`)
  await v.locator('.mc').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(600)
  l = await look(p)
  const home = await v.locator('main').evaluate(A.said)
  check('the cog opens what My VIP was, unchanged: their card, their account at a glance, what they have bought, their address, emails and support, in the store’s own frame; “‹ My VIP” leads back', l.face === 'settings' && (await inFrame(p, 'myvip')) === '/vip/store/?k=yours' && l.back === 'Back to My VIP' && /ROBIN/i.test(home) && /Account \| Member \| Card \| VIP \|/.test(home) && /Purchase history \| Outatime, Museum/.test(home) && /Workspace, Solar Orange/.test(home) && /Shipping address/.test(home) && /Emails \| New arrivals/.test(home) && /Contact Support/.test(home) && (await p.locator(`${WIN} .myvip__door`).count()) === 0, home.slice(0, 500))
  await v.locator('a.mc-link').click()
  await v.locator('#stage[data-view="card"]').waitFor({ timeout: 20000 })
  await p.waitForTimeout(900)
  l = await look(p)
  check('the card on it, pressed, is the card’s own page; the way back from there says where it leads, “‹ Settings”, and the desk’s address names the card', (await inFrame(p, 'myvip')) === '/vip/' && l.back === 'Back to Settings' && (await p.evaluate(() => location.search)).includes('open=vip&at=card'), JSON.stringify({ at: await inFrame(p, 'myvip'), back: l.back }))
  await p.locator(`${WIN} .storeback`).click()
  await v.locator('.mc').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(500)
  l = await look(p)
  check('pressed, it is the page behind the cog again, with “‹ My VIP” in the bar', (await inFrame(p, 'myvip')) === '/vip/store/?k=yours' && l.back === 'Back to My VIP' && l.face === 'settings')
  await p.locator(`${WIN} .storeback`).click()
  await settled(p)
  l = await look(p)
  check('and pressed again, the store, on the part it was left on', l.face === 'store' && l.tabs === 'Read* | Write | Own')
  // (a store's receipt leads to what is theirs, where the order is: "View in My VIP". It asks the desk for My
  // VIP as any of the store's pages does)
  await p.evaluate(() => window.shrugDesk.open('yours'))
  await p.waitForTimeout(700)
  l = await look(p)
  check('asked for from a store’s receipt (“View in My VIP”), My VIP comes to the front on what is theirs, the page behind the cog, where the order is', (await front(p)) === 'myvip' && l.face === 'settings' && (await inFrame(p, 'myvip')) === '/vip/store/?k=yours', JSON.stringify({ face: l.face, at: await inFrame(p, 'myvip') }))
  await p.locator(`${WIN} .storeback`).click()
  await settled(p)
  check('nothing went wrong on the way (a member)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= The keyboard, through all of it
  t = A.keeping(await A.open(browser, { device: DESK, base: BASE, query: 'still&empty&open=vip' }))
  p = t.page
  await p.waitForSelector(`${WIN}[data-open] .mv-ask input`, { timeout: 30000 })
  await p.waitForTimeout(900)
  const has = () => p.evaluate((W) => { const el = document.activeElement; const w = document.querySelector(W); if (!el || !w.contains(el)) return `outside:${el?.className ?? ''}`; return el.matches('.mv-ask input') ? 'field' : el.matches('.mv-ask__go') ? 'arrow' : el.matches('.mv-ask__later') ? 'not-now' : el.matches('[role="tab"]') ? `tab:${el.textContent.trim()}` : el.matches('.mv-cog') ? 'cog' : el.matches('.storeback') ? 'back' : el.matches('.mv') ? 'store' : el.matches('.mv-who button') ? `head:${el.textContent.trim()}` : el.matches('.mv-open') ? `thing:${el.closest('.mv-thing').dataset.thing}` : el.matches('.mv-link') ? 'link' : el.matches('.mv-door') ? 'door' : el.className || el.tagName }, WIN)
  const keys = [await has()]
  await p.keyboard.press('Tab'); keys.push(await has())
  await p.keyboard.press('Shift+Tab'); keys.push(await has())
  await p.keyboard.type('kit@ramp.com')
  await p.keyboard.press('Tab'); keys.push(await has())
  await p.keyboard.press('Tab'); keys.push(await has())
  check('the pane, by the keyboard: the field has it as the window opens; with nothing typed, Tab passes the sleeping arrow to Not Now; with an address in the field, Tab goes to the arrow and then to Not Now', keys.join(' > ') === 'field > not-now > field > arrow > not-now', keys.join(' > '))
  await p.keyboard.press('Shift+Tab')
  await p.keyboard.press('Enter')
  await settled(p)
  const trail = [await has()]
  const ring = await p.evaluate((W) => getComputedStyle(document.querySelector(`${W} .mv`)).outlineStyle, WIN)
  await p.keyboard.press('Tab'); trail.push(await has())
  await p.keyboard.press('Tab'); trail.push(await has())
  await p.keyboard.press('Tab'); trail.push(await has())
  check('Return on the arrow gives the address, and the store has the keyboard, as it has when the window opens on it; Tab then goes to the head’s Log In, to Not you?, and on to the first thing on the shelves', trail.join(' > ') === 'store > head:Log In > head:Not you? > thing:chromatic' && ring === 'none', JSON.stringify({ trail, ring }))
  const outline = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}` })
  check('what has the keyboard wears the stores’ ring: two of white', outline === 'solid 2px rgb(255, 255, 255)', outline)
  for (let n = 0; n < 2; n++) await p.keyboard.press('Shift+Tab')
  await p.keyboard.press('Shift+Tab'); const onCog = await has()
  await p.keyboard.press('Shift+Tab'); const onTab = await has()
  check('Shift+Tab from the store goes back up to the cog, and then to the three parts, which are one stop: the lit one', onCog === 'cog' && onTab === 'tab:Read', `${onCog} > ${onTab}`)
  const along = []
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End']) {
    await p.keyboard.press(key)
    await p.waitForTimeout(420)
    along.push(`${await has()}=${(await look(p)).part}`)
  }
  check('Left and Right go along the three parts and round their ends, Home and End to the first and the last, and what the keyboard lands on is the part that is shown', along.join(' > ') === 'tab:Write=write > tab:Own=own > tab:Read=read > tab:Own=own > tab:Read=read > tab:Own=own', along.join(' > '))
  await settled(p)
  await p.keyboard.press('Tab'); const fromTabs = await has()
  await p.keyboard.press('Enter')
  await p.frameLocator(`${WIN} iframe.storewin__frame`).locator('.ui-door').waitFor({ timeout: 20000 })
  await p.waitForTimeout(500)
  const behind = await has()
  await p.keyboard.press('Enter')
  await settled(p)
  const backOn = await has()
  check('Tab from the parts is the cog; Return on it opens the page behind it, and the way back has the keyboard; Return on that is the store again, on the part it was left on, and the cog has the keyboard', fromTabs === 'cog' && behind === 'back' && backOn === 'cog' && (await look(p)).tabs === 'Read | Write | Own*', `${fromTabs} > ${behind} > ${backOn}`)
  // (on from the cog: the head's two keys, then the first of the art)
  for (let n = 0; n < 3; n++) await p.keyboard.press('Tab')
  const onPiece = await has()
  await p.keyboard.press('Enter')
  at = await frameAt(p, 'store', '/vip/store/?k=art&p=art-1')
  check('and Return on a thing opens its store on it: the first piece, in Own', onPiece === 'thing:art-1' && (await front(p)) === 'store' && at === '/vip/store/?k=art&p=art-1', `${onPiece} > ${await front(p)} ${at}`)
  check('nothing went wrong on the way (the keyboard)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= For someone who has asked for less motion, nothing moves
  t = await A.open(browser, { device: DESK, base: BASE, query: 'still&empty&open=vip', reducedMotion: true })
  p = t.page
  await p.waitForSelector(`${WIN}[data-open] .mv-ask`, { timeout: 30000 })
  await p.locator(`${WIN} .mv-ask__later`).click()
  await settled(p)
  await p.locator(`${WIN} .mv-seg [data-part="own"]`).click()
  const quiet = await p.evaluate((W) => { const w = document.querySelector(W); return { parts: w.querySelectorAll('.mv-part').length, leaving: w.querySelectorAll('[data-leave], [data-enter]').length, lit: getComputedStyle(w.querySelector('.mv-seg__lit')).transitionDuration, part: w.querySelector('#mv-panel')?.dataset.part } }, WIN)
  check('with less motion asked for, a part pressed is there at once: the one it takes the place of is not kept to move away, and the control’s lit part does not slide', quiet.parts === 1 && quiet.leaving === 0 && quiet.lit === '0s' && quiet.part === 'own', JSON.stringify(quiet))
  await t.ctx.close()

  // ================= Write, with essays (handed to the page as the checks hand them: data/essays.ts)
  t = A.keeping(await A.open(browser, { device: DESK, base: BASE, query: 'still&empty&open=vip&at=write', goto: false }))
  p = t.page
  await p.addInitScript(() => {
    window.__shrugEssays = [
      { id: 'a-first-essay', title: 'A First Essay', subtitle: 'For the checks', by: 'A Writer', date: '2026-12-01', body: [{ kind: 'paragraph', text: 'One paragraph, for the checks.' }] },
      { id: 'a-second-essay', title: 'A Second Essay', by: 'Another Writer', date: '2026-11-20', body: [{ kind: 'paragraph', text: 'Another.' }] },
    ]
  })
  await p.goto(BASE + '?still&empty&open=vip&at=write', { waitUntil: 'load' })
  await p.waitForSelector(`${WIN}[data-open] .mv-ask`, { timeout: 30000 })
  await p.locator(`${WIN} .mv-ask__later`).click()
  await settled(p)
  l = await look(p)
  check('an address that names a part of My VIP (`?open=vip&at=write`) opens the store on that part, after the pane; with essays, Write holds each by its page, its name, who wrote it and its date, and still offers Write', l.tabs === 'Read | Write* | Own' && l.shelves.length === 1 && l.shelves[0].things.map((x) => `${x.name}/${x.by}`).join(' | ') === 'A First Essay/A Writer · Dec 1, 2026 | A Second Essay/Another Writer · Nov 20, 2026' && l.shelves[0].none === null && l.shelves[0].things.every((x) => x.drawn) && (await p.locator(`${WIN} #mv-panel .mv-door`).count()) === 1, JSON.stringify(l.shelves))
  await axe(p, 'the store, Write, with essays (light desk)')
  await thing(p, 'a-second-essay').click()
  await p.waitForSelector(`${W('write')}[data-open]`, { timeout: 15000 })
  await p.waitForTimeout(900)
  const essay = await p.evaluate((W) => document.querySelector(W)?.innerText.replace(/\s+/g, ' ') ?? '', W('write'))
  check('an essay pressed opens Write, in front, on that essay', (await front(p)) === 'write' && /A Second Essay/.test(essay) && /Another\./.test(essay) && !/One paragraph, for the checks/.test(essay), essay.slice(0, 200))
  check('nothing went wrong on the way (essays)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= The dark desk: My VIP is the stores' black in light and dark alike, as Own and Read are
  t = A.keeping(await A.open(browser, { device: DESK, base: BASE, query: 'still&empty&open=vip', goto: false, colorScheme: 'dark' }))
  p = t.page
  await p.addInitScript(() => localStorage.setItem('shrug:appearance.v1', 'dark'))
  await p.goto(BASE + '?still&empty&open=vip', { waitUntil: 'load' })
  await p.waitForSelector(`${WIN}[data-open] .mv-ask`, { timeout: 30000 })
  await p.waitForTimeout(700)
  const dark = await p.evaluate((W) => ({ theme: document.querySelector('.os')?.dataset.theme ?? null, ground: getComputedStyle(document.querySelector(`${W} .ss-window`)).backgroundColor, ink: getComputedStyle(document.querySelector(`${W} .mv-ask h1`)).color }), WIN)
  check('on the dark desk the window is the same black, with the same white words', dark.theme === 'dark' && dark.ground === 'rgb(12, 12, 13)' && dark.ink === 'rgb(245, 245, 247)', JSON.stringify(dark))
  await axe(p, 'the pane (dark desk)')
  await give(p, 'kit@ramp.com')
  await axe(p, 'the store, Read, for an address at a listed domain (dark desk)')
  await pick(p, 'own')
  await axe(p, 'the store, Own, prices and locks (dark desk)')
  await pick(p, 'write')
  await axe(p, 'the store, Write (dark desk)')
  await p.locator(`${WIN} .mv-cog`).click()
  await p.frameLocator(`${WIN} iframe.storewin__frame`).locator('.ui-door').waitFor({ timeout: 20000 })
  await p.waitForTimeout(400)
  await axe(p, 'behind the cog (dark desk)')
  check('nothing went wrong on the way (the dark desk)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : `\nall passed (axe over ${axed} views)`)
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
