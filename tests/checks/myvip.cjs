// My VIP, the desk's window (Dom, 1 Dec: "My VIP becomes an app that gives a personalised browsing experience
// for all products sold within the ShrugOS. First step is enter your email in a classic apple way, and then
// the Read / Write / Own are more like toggles at the top of the screen that change the contents of My VIP…
// Special pricing that's attached to the domain. Some of these are going to be locked behind the log-in flow.
// Put a settings cog top right inside My VIP for the existing page"). And Dom's page of 2 Dec: the first pane
// after Family's "Get Started" ("VIP Logo (Word Logo from App Icon) / Title: Enter your email / Email in box
// styled like this… Simple outline when completing… Continue pops up once entered"), "Never let them view this
// experience without an email", no "Picked for" head, the cog for someone logged in only, Read and Own as
// pictures alone ("displayed like 'home' in books. 'Cinematic' style"), "Viewing as" whole where there is room
// and short where there is not, "Reset View", the address kept over a close, and a thing's page and its checkout
// inside .VIP's own window.
//
// What is held here: the pane (its parts in order and their measures, the outline while it has the keyboard,
// Continue absent until there is an address and then 24 under the field at its size, Return, an address that is
// not one; the three apps, each opening its own window with .VIP left on its pane); no way in without an address;
// the store, with no head, its three parts, and Read and Own as pictures alone, named to a reader, locks seen;
// "Viewing as", whole and short, for a listed domain and an unlisted one, its smaller arrow, and Reset View; the
// cog for a member only; a book and a piece opened inside .VIP, the price agreeing with Read's and Own's own pages,
// checkout through to "It's yours" inside it, the address and a reload; the address kept over a close; what they
// own, last; the keyboard; less motion; Write with essays; and axe over each face, on the light desk and the dark.
// (The page behind the cog, a member's card and orders, is held in store-window.cjs and access.cjs, as it was.
// The rule a price goes by is held in store/tests/run.mjs. Closing and opening again in reopen.cjs too.)
// The site is built as a demo: nothing is sent, any six digits but 000000 are right, and the listed domains
// are samples (ramp.com, foundersfund.com among them), none with a share of its own.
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
/** The store has its pictures, for whoever is looking now, and no part of it is still on its way out. */
const settled = async (p) => {
  await p.waitForSelector(`${WIN} #mv-panel :is(.mv-home:not([aria-busy]), .mv-shelf)`, { timeout: 20000 })
  await p.waitForFunction((W) => !document.querySelector(`${W} [data-leave]`) && !document.querySelector(`${W} [data-enter]`) && !document.querySelector(`${W} #mv-panel [aria-busy], ${W} .mv-parts[aria-busy]`), WIN, { timeout: 20000 })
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
/** "Viewing as", at the bar's right end: what it says, and its popover, where it is down. */
const viewing = (p) =>
  p.evaluate((W) => {
    const b = document.querySelector(`${W} button.mv-as`)
    const pop = document.querySelector(`${W} .mv-pop`)
    const input = pop?.querySelector('input')
    const go = pop?.querySelector('.mv-pop__go')
    const ring = go?.querySelector('.mv-pop__ring')
    const box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] }
    return {
      says: b ? b.textContent.replace(/\s+/g, ' ').trim() : null,
      who: b?.querySelector('.mv-as__who')?.textContent ?? null,
      label: b?.getAttribute('aria-label') ?? null,
      title: b?.getAttribute('title') ?? null,
      expanded: b?.getAttribute('aria-expanded') ?? null,
      cut: b ? b.querySelector('.mv-as__who').scrollWidth > b.querySelector('.mv-as__who').clientWidth + 1 : null,
      pop: pop ? { role: pop.getAttribute('role'), field: input?.value ?? null, label: pop.querySelector(`label[for="${input?.id}"]`)?.textContent ?? null, has: !!input && document.activeElement === input, onPop: document.activeElement === pop, ring: input ? getComputedStyle(input).boxShadow : null, asleep: go?.disabled ?? null, target: go ? box(go) : null, arrow: ring ? box(ring) : null, ways: [...pop.querySelectorAll('.mv-pop__way')].map((w) => w.textContent.trim()).join(' | '), note: pop.querySelector('.mv-pop__note')?.textContent ?? null, told: pop.querySelector('[role="alert"]')?.textContent ?? null } : null,
    }
  }, WIN)
/** Gives another address by "Viewing as": pressed, typed over, Return. */
const switchTo = async (p, address) => {
  await p.locator(`${WIN} button.mv-as`).click()
  await p.waitForSelector(`${WIN} .mv-pop input`, { timeout: 5000 })
  // (pressed by the pointer the popover has nothing chosen in its field: the field is pressed into and typed over)
  await p.locator(`${WIN} .mv-pop input`).fill(address)
  await p.keyboard.press('Enter')
  await settled(p)
}
const give = async (p, address) => {
  await field(p).fill(address)
  await p.keyboard.press('Enter')
  await settled(p)
}
/** What the window is: its face, its bar, and its pictures with what each is called. */
const look = (p) =>
  p.evaluate((W) => {
    const w = document.querySelector(W)
    const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : null)
    return {
      face: w.querySelector('[data-face]')?.dataset.face ?? null,
      name: text(w.querySelector('.storebar__name')),
      back: text(w.querySelector('.storeback')),
      tabs: [...w.querySelectorAll('.mv-seg [role="tab"]')].map((t) => `${t.textContent.trim()}${t.getAttribute('aria-selected') === 'true' ? '*' : ''}`).join(' | '),
      as: !!w.querySelector('button.mv-as'),
      cog: w.querySelector('.mv-cog')?.getAttribute('aria-label') ?? null,
      head: w.querySelectorAll('.mv-who, .mv-key').length,
      frames: w.querySelectorAll('iframe').length,
      part: w.querySelector('#mv-panel')?.dataset.part ?? null,
      headings: [...w.querySelectorAll('#mv-panel h2')].map((h) => h.textContent).join(' | '),
      shelves: [...w.querySelectorAll('#mv-panel .mv-home, #mv-panel .mv-shelf')].map((s) => ({
        id: s.dataset.shelf,
        label: s.getAttribute('aria-label'),
        title: text(s.querySelector('h2')),
        none: text(s.querySelector('.mv-none')),
        things: [...s.querySelectorAll('.mv-thing')].map((li) => {
          const b = li.querySelector('.mv-open')
          // (what is written on the tile outside its picture, and what is drawn over the picture but the lock)
          const copy = b.cloneNode(true)
          copy.querySelectorAll('.mv-pic, .sr-only').forEach((x) => x.remove())
          return {
            key: li.dataset.thing,
            label: b.getAttribute('aria-label'),
            name: (b.getAttribute('aria-label') ?? text(b.querySelector(':scope > b')) ?? '').split(', ')[0],
            by: text(b.querySelector(':scope > small')),
            written: copy.textContent.replace(/\s+/g, ' ').trim(),
            marks: li.querySelectorAll('.mv-pic > :not(img):not(.mv-drawn):not(.mv-sheet):not(.mv-locked)').length,
            mine: li.hasAttribute('data-owned'),
            locked: !!li.querySelector('.mv-locked svg'),
            drawn: !!li.querySelector('.mv-pic img, .mv-pic .mv-drawn, .mv-pic .mv-sheet'),
          }
        }),
      })),
    }
  }, WIN)
const shelfOf = (l, id) => l.shelves.find((s) => s.id === id) ?? { things: [] }
const names = (l, id) => shelfOf(l, id).things.map((t) => t.name).join(' | ')
/** Where a store's frame is: in its own window, or the one inside .VIP. */
const inFrame = (p, app) => p.evaluate((W) => { const f = document.querySelector(`${W} iframe.storewin__frame`); return f ? f.contentWindow.location.pathname + f.contentWindow.location.search : null }, W(app))
const frameAt = async (p, app, want) => {
  await p.waitForFunction(([W, want]) => { const f = document.querySelector(`${W} iframe.storewin__frame`); try { return !!f && f.contentWindow.location.pathname + f.contentWindow.location.search === want && !!f.contentDocument.querySelector('main') } catch { return false } }, [W(app), want], { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  return inFrame(p, app)
}
const close = async (p, app) => {
  await p.locator(`${W(app)} button[aria-label^="Close"]`).click({ force: true })
  await p.waitForTimeout(450)
}
const kept = (p) => p.evaluate(() => Object.keys(sessionStorage).filter((k) => /myvip/.test(k)).map((k) => sessionStorage.getItem(k)).join())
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
const logOut = async (p) => {
  await p.locator('.menubar__login').click()
  await p.locator('.account__row', { hasText: 'Log Out' }).click()
  await p.waitForTimeout(900)
}
/** The pane, measured: its parts in order, the field, the logo, the title, and Continue where it is. */
const paneOf = (p) =>
  p.evaluate((W) => {
    const w = document.querySelector(W)
    const a = w.querySelector('.mv-ask')
    if (!a) return null
    const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom } }
    const input = a.querySelector('input')
    const s = getComputedStyle(input)
    const go = a.querySelector('.mv-ask__go')
    const f = box(input)
    const win = box(w)
    const mark = a.querySelector('.mv-ask__mark')
    const h1 = a.querySelector('h1')
    return {
      order: [...a.children].map((el) => el.getAttribute('class')?.split(' ')[0] || el.tagName.toLowerCase()).join(' > '),
      apps: [...a.querySelectorAll('.mv-ask__app')].map((b) => ({ part: b.dataset.part, said: b.textContent.trim(), drawn: !!b.querySelector('.mv-ask__icon svg.app-icon'), box: (() => { const r = b.querySelector('.mv-ask__icon').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.top)] })() })),
      mark: mark ? { w: Math.round(box(mark).w), path: !!mark.querySelector('path'), label: mark.getAttribute('aria-label'), ink: getComputedStyle(mark).color } : null,
      head: h1?.textContent ?? null,
      headType: h1 ? `${getComputedStyle(h1).fontSize} ${getComputedStyle(h1).fontWeight}` : null,
      lines: [...a.querySelectorAll('p')].map((el) => el.textContent),
      fields: a.querySelectorAll('input, textarea, select').length,
      label: a.querySelector(`label[for="${input.id}"]`)?.textContent ?? null,
      placeholder: input.placeholder,
      placeholderSize: getComputedStyle(input, '::placeholder').fontSize,
      type: input.type,
      buttons: [...a.querySelectorAll('button:not(.mv-ask__app)')].map((b) => b.textContent.trim()).join(' | '),
      has: document.activeElement === input,
      field: { w: Math.round(f.w), h: Math.round(f.h), y: Math.round(f.y), radius: s.borderTopLeftRadius, border: s.borderTopWidth, ground: s.backgroundColor, ink: s.color, from: s.paddingLeft, outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`, outlined: s.outlineStyle !== 'none' && s.outlineWidth !== '0px' && !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(s.outlineColor) },
      centred: Math.abs(f.x + f.w / 2 - (win.x + win.w / 2)) <= 1,
      go: go ? { w: Math.round(box(go).w), h: Math.round(box(go).h), under: Math.round(box(go).y - f.b), x: Math.round(box(go).x - f.x), radius: getComputedStyle(go).borderTopLeftRadius, ground: getComputedStyle(go).backgroundColor, ink: getComputedStyle(go).color, type: getComputedStyle(go).type ?? go.type, anim: getComputedStyle(go).animationName } : null,
      ground: getComputedStyle(w.querySelector('.ss-window')).backgroundColor,
    }
  }, WIN)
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
/** The figures a store's page shows for a thing, as dollars, in the order it shows them. */
const figures = async (frame) => ((await frame.locator('main').innerText().catch(() => '')).match(/\$[\d,]+(?:\.\d\d)?/g) ?? []).join(' ')

const BOOKS = 'Chromatic | Build the Future | In Plain Sight | WS Catalog'
const LIBRARY = 'Frequently Asked | In Their Words | The Portfolio'
const LOVED = 'Zero to One | The Almanack of Naval Ravikant | The Anthology of Balaji | Read Write Own | The Messy Middle | Secrets of Sand Hill Road | Measure What Matters | The Beginning of Infinity | The Everything Store | Who Is Michael Ovitz? | Runnin’ Down a Dream | Life at the Speed of Play | Incorruptible'
const ART = ['America Must Win', 'Becoming Steve Jobs', 'Outatime', 'Return of the Jedi', 'Tesla Flying', 'An Extraordinary Life', ...Object.values(A.kept('new-art', 'NEW_ART'))].join(' | ')
// (the six, and the twenty-nine that came after them: store/shared/new-art.ts, Dom, 1 Dec, late)
const ART_N = ART.split(' | ').length

;(async () => {
  const browser = await A.launch()

  // ================= Someone not logged in, with no address: the pane
  let t = A.keeping(await A.open(browser, { device: DESK, base: BASE, query: 'still&empty' }))
  let p = t.page
  // (what the page asks of the network from here on: an address given to .VIP is sent nowhere)
  const asked = []
  p.on('request', (r) => asked.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`))
  await p.waitForSelector('.dock [data-dock-app="myvip"]', { timeout: 30000 })
  const dockSays = await p.locator('.dock [data-dock-app="myvip"]').evaluate((el) => `${el.getAttribute('aria-label') ?? ''} ${el.textContent ?? ''}`)
  await openVip(p)
  let l = await look(p)
  let pane = await paneOf(p)
  check('its line in the Dock says what it is now: “The store, picked for you”', /The store, picked for you/.test(dockSays), dockSays)
  check('for someone not logged in who has given no address, .VIP opens at the stores’ size on one pane: its name in the bar, and no three parts, no “Viewing as”, no cog and no page of the store behind it', (await sizeOf(p, 'myvip')) === '1120x720' && l.face === 'ask' && l.name === '.VIP' && l.tabs === '' && !l.as && l.cog === null && l.frames === 0 && l.head === 0, JSON.stringify({ size: await sizeOf(p, 'myvip'), face: l.face, name: l.name, tabs: l.tabs, cog: l.cog, frames: l.frames }))
  // (Dom, 2 Dec: "Remove .VIP title / Remove subtitle / Remove Not Now / Organised like this: VIP Logo (Word Logo
  // from App Icon) / Title: Enter your email / Email in box styled like this")
  check('the pane is, from the top: the three apps, Read, Write and Own; the VIP word logo; “Enter your email”; the field; and the room Continue comes into: no subtitle, no “Not Now”, nothing else', pane.order === 'mv-ask__apps > mv-ask__mark > h1 > mv-ask__field > mv-ask__next' && pane.head === 'Enter your email' && pane.lines.length === 0 && pane.buttons === '' && pane.fields === 1 && pane.label === 'Email' && pane.type === 'email' && pane.apps.map((x) => `${x.part}:${x.said}`).join(' | ') === 'read:Read | write:Write | own:Own' && pane.apps.every((x) => x.drawn && x.box[0] === 64 && x.box[1] === 64 && x.box[2] === pane.apps[0].box[2]), JSON.stringify(pane))
  // (the measures are Family's "Get Started", read off Dom's pictures, which are at twice the size)
  check('the word logo is the letters on .VIP’s app icon, drawn in the page’s ink, 58 across, and is called .VIP; the title is 17 and semibold', !!pane.mark && pane.mark.path && pane.mark.w === 58 && pane.mark.label === '.VIP' && pane.headType === '17px 600', JSON.stringify({ mark: pane.mark, head: pane.headType }))
  check('the field is 380 by 48 with corners of 16, in the middle of the window, a soft filled ground and no border, “Email” in grey in it at its text size, its words 16 in, and it has the keyboard', pane.field.w === 380 && pane.field.h === 48 && pane.field.radius === '16px' && pane.field.border === '0px' && pane.field.ground !== 'rgba(0, 0, 0, 0)' && pane.field.ground !== pane.ground && pane.placeholder === 'Email' && pane.field.from === '16px' && pane.centred && pane.has, JSON.stringify(pane.field))
  check('while it has the keyboard it wears a plain outline of 2 round it, at its corners', pane.field.outlined && / 2px /.test(pane.field.outline), pane.field.outline)
  await p.locator(`${WIN} .mv-ask h1`).click()
  await p.waitForTimeout(150)
  const rest = await paneOf(p)
  check('…and at rest, without the keyboard, none: only its ground', !rest.field.outlined && rest.field.border === '0px', rest.field.outline)
  check('Continue is not there before an address is typed', pane.go === null && rest.go === null)
  await axe(p, 'the pane, empty (light desk)')
  // ---- typing: Continue comes once it is an address
  await field(p).fill('sam')
  let typed = await paneOf(p)
  await field(p).fill('sam@ramp')
  const notYet = await paneOf(p)
  await field(p).fill('sam@ramp.com')
  await p.waitForTimeout(400)
  const whole = await paneOf(p)
  check('something that is not yet an address brings no Continue (“sam”, “sam@ramp”)', typed.go === null && notYet.go === null, JSON.stringify({ typed: typed.go, notYet: notYet.go }))
  check('once what is typed is an address, Continue comes in under the field, 24 under it, the field’s width, height and corners, with a short ease; and the field has not moved', !!whole.go && whole.go.w === 380 && whole.go.h === 48 && whole.go.under === 24 && whole.go.x === 0 && whole.go.radius === '16px' && whole.go.anim === 'mv-ask-go' && whole.field.y === pane.field.y, JSON.stringify({ go: whole.go, was: pane.field.y, now: whole.field.y }))
  check('on the light desk the window is white, the field the store’s palest grey, and Continue the plain button turned over: near-black with white words', whole.ground === 'rgb(255, 255, 255)' && whole.field.ground === 'rgb(245, 245, 247)' && whole.go.ground === 'rgb(20, 20, 20)' && whole.go.ink === 'rgb(255, 255, 255)', JSON.stringify({ ground: whole.ground, field: whole.field.ground, go: whole.go }))
  await axe(p, 'the pane, with an address and Continue (light desk)')
  // ---- an address that is not one, and an empty field, by Return
  await field(p).fill('sam@')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(250)
  let told = await p.evaluate((W) => { const a = document.querySelector(`${W} .mv-ask`); const say = a?.querySelector('[role="alert"]'); const input = a?.querySelector('input'); return { says: say?.textContent ?? null, invalid: input?.getAttribute('aria-invalid'), described: !!say && (input?.getAttribute('aria-describedby') ?? '').split(' ').includes(say.id), has: document.activeElement === input } }, WIN)
  check('Return on something that is not an address says so in a plain line under the field, to a reader too, and goes nowhere: “That doesn’t look like an email address.”', told.says === 'That doesn’t look like an email address.' && told.invalid === 'true' && told.described && told.has && (await look(p)).face === 'ask', JSON.stringify(told))
  await field(p).fill('')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(200)
  check('Return on an empty field asks for one: “Enter your email address.”', (await p.evaluate((W) => document.querySelector(`${W} .mv-ask [role="alert"]`)?.textContent ?? null, WIN)) === 'Enter your email address.')
  // ---- the three apps: each opens its own window; .VIP stays on its pane behind
  for (const [part, app] of [['read', 'books'], ['write', 'write'], ['own', 'store']]) {
    await p.locator(`${WIN} .mv-ask__app[data-part="${part}"]`).click()
    await p.waitForSelector(`${W(app)}[data-open]`, { timeout: 15000 })
    await p.waitForTimeout(600)
    const behind = await look(p)
    check(`“${part === 'read' ? 'Read' : part === 'write' ? 'Write' : 'Own'}” on the pane opens that app, in front, in a window of its own; .VIP stays open on its pane behind it`, (await front(p)) === app && behind.face === 'ask' && (await p.locator(`${WIN}[data-open]`).count()) === 1, JSON.stringify({ front: await front(p), face: behind.face }))
    await close(p, app)
  }
  // (an address that names a part, or a thing, is no way in without an address either)
  await p.goto(BASE + '?still&empty&open=vip&at=own', { waitUntil: 'load' })
  await p.waitForSelector(`${WIN}[data-open] .mv-ask`, { timeout: 30000 })
  await p.goto(BASE + '?still&empty&open=vip&at=art-2', { waitUntil: 'load' })
  await p.waitForSelector(`${WIN}[data-open] .mv-ask`, { timeout: 30000 })
  await p.waitForTimeout(1500)
  l = await look(p)
  check('there is no way in without an address: an address that names a part (`at=own`) or a piece (`at=art-2`) is the pane, and nothing is kept', l.face === 'ask' && l.frames === 0 && (await kept(p)) === '', JSON.stringify({ face: l.face, frames: l.frames }))

  // ================= An address given, at a domain that is not on the list
  await field(p).fill('Pat@Example.com')
  await p.locator(`${WIN} .mv-ask__go`).click()
  // (an address that names a piece, given before the address, is answered once there is one)
  await p.waitForSelector(`${WIN} [data-face="thing"]`, { timeout: 15000 }).catch(() => {})
  let at = await frameAt(p, 'myvip', '/vip/store/?k=art&p=art-2&solo=.VIP')
  check('Continue gives it, and a piece the address named is opened as soon as there is an address: its page, inside .VIP', at === '/vip/store/?k=art&p=art-2&solo=.VIP', String(at))
  await p.locator(`${WIN} .storeback`).click()
  await settled(p)
  l = await look(p)
  let va = await viewing(p)
  const bar = await p.evaluate((W) => {
    const w = document.querySelector(W).getBoundingClientRect()
    const seg = document.querySelector(`${W} .mv-seg`)
    const s = seg.getBoundingClientRect()
    const a = document.querySelector(`${W} button.mv-as`).getBoundingClientRect()
    return { middle: Math.abs(s.x + s.width / 2 - (w.x + w.width / 2)) <= 1, top: Math.round(s.y + s.height / 2 - w.y), asRight: Math.round(w.right - a.right), asTop: Math.round(a.y + a.height / 2 - w.y), clear: a.left > s.right }
  }, WIN)
  check('given, .VIP is the store, with Read, Write and Own in the middle of its bar, and at its right “Viewing as pat@example.com”, whole, in small letters', l.face === 'store' && l.tabs === 'Read | Write | Own*' && bar.middle && bar.top === 30 && va.says === 'Viewing as pat@example.com' && va.label === 'Viewing as pat@example.com' && !va.cut && bar.asTop === 30 && bar.clear, JSON.stringify({ tabs: l.tabs, bar, va }))
  // (Dom, 2 Dec: "Remove this entire section"; "The cog should only show if they're logged in")
  check('there is no head over the pictures, “Picked for” and its Log In are gone; and for someone not logged in there is no cog: “Viewing as” is the last thing in the bar, 28 from the window’s edge', l.head === 0 && l.cog === null && bar.asRight === 28, JSON.stringify({ head: l.head, cog: l.cog, asRight: bar.asRight }))
  // ---- Own: the art, as Own's Cinematic shows it
  l = await look(p)
  const tiles = await p.evaluate((W) => {
    const s = document.querySelector(`${W} #mv-panel .mv-home`)
    const mv = document.querySelector(`${W} .mv`)
    const r = s.getBoundingClientRect()
    const items = [...s.querySelectorAll('.mv-thing')].map((li) => li.querySelector('.mv-pic').getBoundingClientRect())
    const rows = {}
    for (const b of items) (rows[Math.round(b.top)] ??= []).push(Math.round(b.height))
    const full = Object.values(rows).slice(0, -1)
    return { rows: Object.keys(rows).length, even: full.every((hs) => Math.max(...hs) - Math.min(...hs) <= 1), inside: items.every((b) => b.left >= r.left - 1 && b.right <= r.right + 1), sideways: mv.scrollWidth > mv.clientWidth + 1, radius: getComputedStyle(s.querySelector('.mv-pic')).borderTopLeftRadius, tall: Math.round(items[0].height) }
  }, WIN)
  const art = shelfOf(l, 'art').things
  check('Own is the art as Own’s Cinematic front shows it: the pictures alone, large, each whole in a tile of its shape, the tiles of a row one height, rounded 20, wrapping into rows inside the window; no heading over them', l.part === 'own' && art.length === ART_N && ART_N === 35 && names(l, 'art') === ART && art.every((x) => x.drawn && x.written === '' && x.marks === 0) && l.headings === '' && tiles.rows > 1 && tiles.even && tiles.inside && !tiles.sideways && tiles.radius === '20px' && tiles.tall >= 200, JSON.stringify({ tiles, first: art[0] }))
  const rocket = art.find((x) => x.name === 'Rocket Launch')
  check('nothing is written on a piece or under it, and each is named to a reader by its name and what is known of it: Rocket Launch, “.VIP Private Collection”; an address at an unlisted domain has no price and no lock on the art', !!rocket && rocket.label === 'Rocket Launch, .VIP Private Collection' && art.every((x) => !x.locked && !/\$/.test(x.label)), JSON.stringify(rocket))
  await axe(p, 'the store, Own, for an address (light desk)')
  // ---- Read: the books, as Read's Home shows its own
  await pick(p, 'read')
  l = await look(p)
  check('Read is the books as Read’s Home shows its own, the pictures alone: Shrug’s four, then the three of the Library, then the thirteen it loves, with no heading over any and nothing written on or under them', l.part === 'read' && l.shelves.map((s) => `${s.label}:${s.things.length}`).join(' | ') === 'Books from Shrug:4 | Library:3 | Books we love:13' && names(l, 'ours') === BOOKS && names(l, 'library') === LIBRARY && names(l, 'loved') === LOVED && l.headings === '' && l.shelves.every((s) => s.things.every((x) => x.drawn && x.written === '' && x.marks === 0)), JSON.stringify(l.shelves.map((s) => `${s.label}:${s.things.map((x) => x.written || x.name).join(',')}`)))
  check('each is named to a reader with what is known of it: a book of Shrug’s that can be pre-ordered says so, and when it is sent; one it loves who it is by', shelfOf(l, 'ours').things[1].label === 'Build the Future, Made by Shrug, Pre-order, Ships in 2–3 weeks' && shelfOf(l, 'ours').things[0].label === 'Chromatic, Made by Shrug' && shelfOf(l, 'loved').things[0].label === 'Zero to One, by Peter Thiel with Blake Masters, bought on Amazon', JSON.stringify([shelfOf(l, 'ours').things[0].label, shelfOf(l, 'ours').things[1].label, shelfOf(l, 'loved').things[0].label]))
  check('a book of the Library that is for members still has its lock seen on its picture, and says what unlocks it; the one that is anyone’s has none', shelfOf(l, 'library').things.map((x) => `${x.locked}/${x.label}`).join(' | ') === 'false/Frequently Asked, in the Library, read here, Preview | true/In Their Words, in the Library, read here, Log in to read | true/The Portfolio, in the Library, read here, Log in to read', JSON.stringify(shelfOf(l, 'library').things.map((x) => [x.locked, x.label])))
  await axe(p, 'the store, Read, for an address (light desk)')

  // ---- a book inside .VIP: its page, the price as Read's own page has it, and its address
  await thing(p, 'chromatic').click()
  at = await frameAt(p, 'myvip', '/vip/store/?k=books&p=chromatic&solo=.VIP')
  l = await look(p)
  const vipFrame = p.frameLocator(`${WIN} iframe.storewin__frame`)
  const bookInVip = await figures(vipFrame)
  const bookWords = (await vipFrame.locator('main').innerText().catch(() => '')).replace(/\s+/g, ' ')
  // (a book's page in Own's style since Dom's second page of 2 Dec: "The button is broken here", of the same page in
  // .VIP, cut off at the window's foot. With no quantity and no table of sums it fits, its row whole in sight)
  const vipBook = await vipFrame.locator('section.ui-col').first().evaluate((col) => { const c = col.getBoundingClientRect(); const row = col.querySelector('.ui-own--turns')?.getBoundingClientRect(); return { row: col.querySelector('.ui-own__says')?.innerText.replace(/\s+/g, ' ').trim() ?? null, button: col.querySelector('.ui-own__face .ui-btn')?.textContent.trim() ?? null, inSight: !!row && row.top >= c.top - 1 && row.bottom <= c.bottom + 1 && row.bottom <= innerHeight, over: col.scrollHeight - col.clientHeight, slab: col.querySelectorAll('.ui-qty, .ui-card.rows').length } })
  check('a book’s page inside .VIP is set out as Own’s are: its row, “$45 · Available now” with “Buy”, whole in sight with nothing to scroll, and no quantity or table of sums', vipBook.row === '$45 · Available now' && vipBook.button === 'Buy' && vipBook.inSight && vipBook.over <= 1 && vipBook.slab === 0, JSON.stringify(vipBook))
  check('a book of Shrug’s pressed opens its page inside .VIP, in .VIP’s own window and nowhere else: the store’s page for it in a frame, with no row of other books along its foot, and Read is not opened', (await front(p)) === 'myvip' && at === '/vip/store/?k=books&p=chromatic&solo=.VIP' && l.face === 'thing' && (await p.locator(`${W('books')}[data-open]`).count()) === 0 && (await vipFrame.locator('.ui-rail').count()) === 0 && /Chromatic/.test(bookWords), JSON.stringify({ front: await front(p), at, face: l.face }))
  check('on a thing’s page the bar’s head is the way back, “‹ .VIP”, and the three parts and “Viewing as” give way to it; the desk’s address names the book', l.back === 'Back to .VIP' && l.name === null && l.tabs === '' && !l.as && (await p.evaluate(() => location.search)).includes('open=vip&at=chromatic'), JSON.stringify({ back: l.back, tabs: l.tabs, as: l.as, search: await p.evaluate(() => location.search) }))
  await axe(p, 'a book’s page inside .VIP (light desk)')
  await p.locator(`${WIN} .storeback`).click()
  await settled(p)
  l = await look(p)
  check('the way back is .VIP on the part it was on, Read, with “Viewing as” again', l.face === 'store' && l.tabs === 'Read* | Write | Own' && l.as, JSON.stringify({ face: l.face, tabs: l.tabs }))
  // (the same page in Read's own window, for the same address: the figures are the same)
  await p.goto(BASE + '?still&empty&open=books&at=chromatic', { waitUntil: 'load' })
  await frameAt(p, 'books', '/vip/store/?k=books&p=chromatic')
  const bookInRead = await figures(p.frameLocator(`${W('books')} iframe.storewin__frame`))
  check('the price on the book’s page inside .VIP is the one Read’s own page shows the same visitor ($45 with its shipping, in Own’s row, since 2 Dec)', bookInVip !== '' && bookInVip === bookInRead && bookInVip === '$45', `${bookInVip} / ${bookInRead}`)
  await close(p, 'books')
  // ---- a book it loves: its page inside, with "Go to Amazon"
  await openVip(p)
  await settled(p)
  await thing(p, 'loved-zero-to-one').click()
  await frameAt(p, 'myvip', '/vip/store/?k=books&p=loved-zero-to-one&solo=.VIP')
  const amazon = await vipFrame.locator('a.ui-btn', { hasText: 'Go to Amazon' }).count()
  check('a book it loves opens its page inside .VIP too, with “Go to Amazon”', amazon === 1 && (await front(p)) === 'myvip', String(amazon))
  await p.locator(`${WIN} .storeback`).click()
  await settled(p)
  // ---- a book of the Library still opens in Read's reader: it is no page of the store
  await thing(p, 'library:frequently-asked').click()
  await p.waitForSelector(`${W('books')} .ss-window[data-reading]`, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(500)
  const reading = await p.evaluate((W) => ({ reading: document.querySelector(`${W} .ss-window`)?.hasAttribute('data-reading') ?? false, says: document.querySelector(`${W} .ss-window__bar`)?.textContent.replace(/\s+/g, ' ').trim() ?? '' }), W('books'))
  check('a book of the Library that is anyone’s opens Read on it, in the reader, as it did', (await front(p)) === 'books' && reading.reading && /Frequently Asked/.test(reading.says), JSON.stringify(reading))
  await close(p, 'books')

  // ---- a piece inside .VIP: its page, its address, a reload, a link opened by itself, and checkout to "It's yours"
  await openVip(p)
  await pick(p, 'own')
  await thing(p, 'art-2').click()
  at = await frameAt(p, 'myvip', '/vip/store/?k=art&p=art-2&solo=.VIP')
  check('a piece pressed opens its page inside .VIP, and Own is not opened; the address names it, `?open=vip&at=art-2`', at === '/vip/store/?k=art&p=art-2&solo=.VIP' && (await p.locator(`${W('store')}[data-open]`).count()) === 0 && (await p.evaluate(() => location.search)).includes('open=vip&at=art-2'), JSON.stringify({ at, search: await p.evaluate(() => location.search) }))
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector(`${WIN}[data-open]`, { timeout: 30000 })
  at = await frameAt(p, 'myvip', '/vip/store/?k=art&p=art-2&solo=.VIP')
  l = await look(p)
  check('loaded again, it is still on that piece’s page inside .VIP, with the way back', at === '/vip/store/?k=art&p=art-2&solo=.VIP' && l.face === 'thing' && l.back === 'Back to .VIP', JSON.stringify({ at, face: l.face }))
  // (a link of the page, opened in a window of its own, lands on the desk at the same place: store/src/desk.ts, onDesk)
  const link = await vipFrame.locator('a[href*="open="]').first().getAttribute('href').catch(() => null)
  const alone = await t.ctx.newPage()
  await alone.goto(BASE.replace(/\/$/, '') + '/vip/store/?k=art&p=art-2&solo=.VIP', { waitUntil: 'load' })
  await alone.waitForURL(/open=vip&at=art-2/, { timeout: 20000 }).catch(() => {})
  const landed = alone.url()
  await alone.close()
  check('the page opened by itself, as “open in new window” would, lands on the desk with .VIP open on that piece (`?open=vip&at=art-2`); a link on it says the same', /[?&]open=vip&at=art-2/.test(landed) && (link === null || /open=vip&at=/.test(link)), JSON.stringify({ landed, link }))
  // the price, as Own's own page has it
  await A.slideTo(vipFrame, 'Acrylic')
  const pieceInVip = await figures(vipFrame)
  await p.goto(BASE + '?still&empty&open=artstore&at=art-2', { waitUntil: 'load' })
  await frameAt(p, 'store', '/vip/store/?k=art&p=art-2')
  const ownFrame = p.frameLocator(`${W('store')} iframe.storewin__frame`)
  await A.slideTo(ownFrame, 'Acrylic')
  const pieceInOwn = await figures(ownFrame)
  check('the price on the piece’s page inside .VIP is the one Own’s own page shows the same visitor', pieceInVip !== '' && pieceInVip === pieceInOwn, `${pieceInVip} / ${pieceInOwn}`)
  await close(p, 'store')
  await p.goto(BASE + '?still&empty&open=vip', { waitUntil: 'load' })
  await p.waitForSelector(`${WIN}[data-open] #mv-panel`, { timeout: 30000 })
  await settled(p)

  // ================= "Viewing as": whole, short, its popover, and Reset View
  await p.locator(`${WIN} button.mv-as`).click()
  await p.waitForSelector(`${WIN} .mv-pop input`, { timeout: 5000 })
  await p.waitForTimeout(200)
  va = await viewing(p)
  // (Dom, 2 Dec: "Don't highlight on click". Until then the address was chosen, in the field's heavy blue ring)
  check('“Viewing as”, pressed with the pointer, lets a popover down under it: a field named Email with the address in it, nothing of it chosen and no ring round it, the keyboard on the popover itself; under it “Reset View”, and in the demo one line that nothing is sent', va.expanded === 'true' && va.pop?.role === 'dialog' && va.pop.label === 'Email' && va.pop.field === 'pat@example.com' && !va.pop.has && va.pop.onPop && va.pop.ring === 'none' && va.pop.asleep === false && va.pop.ways === 'Reset View' && va.pop.note === 'Demo: nothing is sent.', JSON.stringify(va))
  const popRing = await p.evaluate((W) => { const pop = document.querySelector(`${W} .mv-pop`); const s = getComputedStyle(pop); return `${s.outlineStyle} ${s.outlineWidth}` }, WIN)
  check('…and the popover, with the keyboard, shows no ring of its own', /^none |0px$/.test(popRing), popRing)
  await p.locator(`${WIN} .mv-pop input`).click()
  const pressedIn = await viewing(p)
  check('the field pressed has the keyboard, and its ordinary ring', pressedIn.pop?.has && pressedIn.pop.ring !== 'none', JSON.stringify(pressedIn.pop))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(250)
  // (from the keyboard: Return on "Viewing as" lets it down with the keyboard in the field, its caret at the end, nothing chosen)
  await p.keyboard.press('Enter')
  await p.waitForSelector(`${WIN} .mv-pop input`, { timeout: 5000 })
  await p.waitForTimeout(200)
  const byKeys = await viewing(p)
  await p.keyboard.type('x')
  const typedOn = (await viewing(p)).pop?.field
  await p.keyboard.press('Backspace')
  check('let down from the keyboard (Return on it), the keyboard is in the field, with its ring, and the caret at the end of the address with nothing chosen: what is typed goes on after it', byKeys.pop?.has && byKeys.pop.ring !== 'none' && byKeys.pop.field === 'pat@example.com' && typedOn === 'pat@example.comx', JSON.stringify({ pop: byKeys.pop, typedOn }))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(250)
  await p.keyboard.press('Space')
  await p.waitForSelector(`${WIN} .mv-pop input`, { timeout: 5000 })
  await p.waitForTimeout(200)
  const bySpace = await viewing(p)
  check('and so does the space bar on it', bySpace.pop?.has && bySpace.pop.field === 'pat@example.com', JSON.stringify(bySpace.pop))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(250)
  await p.locator(`${WIN} button.mv-as`).click()
  await p.waitForSelector(`${WIN} .mv-pop input`, { timeout: 5000 })
  await p.waitForTimeout(200)
  // (Dom, 2 Dec: "Make this arrow button smaller")
  check('its round arrow is smaller, a ring of 20 where it was 24, and still a target of 28', JSON.stringify(va.pop.arrow) === '[20,20]' && JSON.stringify(va.pop.target) === '[28,28]', JSON.stringify({ ring: va.pop.arrow, target: va.pop.target }))
  await axe(p, 'the popover of “Viewing as” (light desk)')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(250)
  check('Escape puts it away, and the keyboard is back on “Viewing as”', (await viewing(p)).pop === null && (await p.evaluate((W) => document.activeElement === document.querySelector(`${W} button.mv-as`), WIN)))
  await p.locator(`${WIN} button.mv-as`).click()
  await p.waitForSelector(`${WIN} .mv-pop input`, { timeout: 5000 })
  await p.locator(`${WIN} .mv-seg`).click({ position: { x: 2, y: 2 } }).catch(() => {})
  await p.waitForTimeout(250)
  check('and so does a press anywhere else', (await viewing(p)).pop === null)
  await p.locator(`${WIN} button.mv-as`).click()
  await p.waitForSelector(`${WIN} .mv-pop input`, { timeout: 5000 })
  await p.locator(`${WIN} .mv-pop input`).fill('pat@example')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(200)
  va = await viewing(p)
  check('something that is not an address leaves the arrow asleep, and Return says so under the field', va.pop?.asleep === true && va.pop.told === 'That doesn’t look like an email address.', JSON.stringify(va.pop))
  await p.keyboard.press('Escape')
  // whole at full width, for a listed domain; short where the window is narrow (Dom, 2 Dec: "Full width this should
  // be viewable / Collapsed screen it should be trae @ founders fund")
  await p.evaluate(() => (window.__stayed = true))
  const MID = 'trae.stephens@foundersfund.com'
  const LONG = 'a.very.long.address.for.the.checks@a-long-domain-name.example.com'
  await switchTo(p, MID)
  va = await viewing(p)
  check('another address given there: the store is picked for it with nothing loaded again, and at the window’s full width the whole address is shown, never cut', va.says === `Viewing as ${MID}` && va.who === MID && !va.cut && (await p.evaluate(() => window.__stayed === true)), JSON.stringify(va))
  const resize = (wide) => p.evaluate(([W, wide]) => { const w = document.querySelector(W); w.dataset.was ??= `${w.style.width}|${w.style.height}`; if (wide) { const [a, b] = w.dataset.was.split('|'); w.style.width = a; w.style.height = b; delete w.dataset.was } else { w.style.width = '960px'; w.style.height = '640px' } }, [WIN, wide])
  const clear = () => p.evaluate((W) => { const w = document.querySelector(W).getBoundingClientRect(); const s = document.querySelector(`${W} .mv-seg`).getBoundingClientRect(); const a = document.querySelector(`${W} button.mv-as`).getBoundingClientRect(); return { middle: Math.abs(s.x + s.width / 2 - (w.x + w.width / 2)) <= 1, gap: Math.round(a.left - s.right), right: Math.round(w.right - a.right) } }, WIN)
  await resize(false)
  await p.waitForTimeout(400)
  va = await viewing(p)
  let room = await clear()
  check('narrowed to the window’s smallest (960 across), where the whole of it has no room, it is said short, as Dom wrote it: what is before the @, “ @ ”, and the name of the company on Shrug’s list (“trae.stephens @ Founders Fund”), measured and not by a fixed width; the whole address is still what it is called, and its title; it keeps clear of the three parts', va.who === 'trae.stephens @ Founders Fund' && va.label === `Viewing as ${MID}` && va.title === `Viewing as ${MID}` && room.middle && room.gap >= 16, JSON.stringify({ va, room }))
  await switchTo(p, LONG)
  va = await viewing(p)
  room = await clear()
  check('…and for a domain not on the list, the domain without its ending (“… @ a-long-domain-name.example”), cut at its end if even that has no room, and never under the three parts', va.who === 'a.very.long.address.for.the.checks @ a-long-domain-name.example' && va.label === `Viewing as ${LONG}` && room.gap >= 16, JSON.stringify({ va, room }))
  await switchTo(p, MID)
  await resize(true)
  await p.waitForTimeout(400)
  va = await viewing(p)
  check('with the room back, the address is whole again', va.who === MID && !va.cut, JSON.stringify(va))
  check('nothing of any address was sent anywhere: no request the page made carries one or its domain', !asked.some((r) => /foundersfund|pat%40|pat@|trae|a-long-domain/i.test(r)), asked.filter((r) => /foundersfund|pat|trae/i.test(r)).join(' / ').slice(0, 300))
  // the address is kept for the visit, and over a close (Dom, 2 Dec: "This is the only app with this interaction")
  await switchTo(p, 'sam@ramp.com')
  await pick(p, 'own')
  await close(p, 'myvip')
  await openVip(p)
  await settled(p)
  l = await look(p)
  check('closed and opened again, .VIP is still viewing as that address, on its beginning, Read, and not on the pane', l.face === 'store' && l.tabs === 'Read* | Write | Own' && (await viewing(p)).says === 'Viewing as sam@ramp.com', JSON.stringify({ face: l.face, tabs: l.tabs }))
  await p.locator('.menubar__login').click()
  await p.waitForSelector('.account input[type=email]', { timeout: 5000 })
  const offered = await p.locator('.account input[type=email]').inputValue()
  await p.keyboard.press('Escape')
  await p.waitForTimeout(300)
  check('giving it was not logging in: the bar still says Log In, and Log In has that address in its field to go on with', (await p.locator('.menubar__login').innerText()).trim() === 'Log In' && offered === 'sam@ramp.com', offered)
  // Reset View, for someone not logged in: the pane again (Dom, 2 Dec: "return them to the add email page")
  await p.locator(`${WIN} button.mv-as`).click()
  await p.waitForSelector(`${WIN} .mv-pop input`, { timeout: 5000 })
  await p.locator(`${WIN} .mv-pop__way`, { hasText: 'Reset View' }).click()
  await p.waitForSelector(`${WIN} .mv-ask input`, { timeout: 10000 })
  await p.waitForTimeout(400)
  pane = await paneOf(p)
  check('“Reset View” forgets the address: the window is the pane again, its field empty with the keyboard in it, and nothing of the address is kept', pane.field && (await field(p).inputValue()) === '' && pane.has && (await kept(p)) === '' && (await look(p)).face === 'ask', JSON.stringify({ has: pane.has, kept: await kept(p) }))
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
  const sheet = await p.evaluate(() => ({ lead: document.querySelector('.account__lead')?.textContent ?? null, field: document.querySelector('.account input[type=email]')?.value ?? null }))
  check('a book for members, pressed by someone not logged in, is not opened: Log In is let down, saying “Log in to read “In Their Words”. It opens once you’re in.”, with their address in its field', sheet.lead === 'Log in to read “In Their Words”. It opens once you’re in.' && sheet.field === 'robin@example.com' && (await p.locator(`${W('books')}[data-open]`).count()) === 0, JSON.stringify(sheet))
  await finishLogIn(p, '415 555 0162', 'Robin Vale')
  await p.waitForSelector(`${W('books')} .ss-window[data-reading]`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(700)
  const opened = await p.evaluate((W) => ({ reading: document.querySelector(`${W} .ss-window`)?.hasAttribute('data-reading') ?? false, says: document.querySelector(`${W} .ss-window__bar`)?.textContent.replace(/\s+/g, ' ').trim() ?? '' }), W('books'))
  check('once they are in, Read opens in front on that book, in the reader, with nothing more asked', (await front(p)) === 'books' && opened.reading && /In Their Words/.test(opened.says), JSON.stringify(opened))
  await close(p, 'books')

  // ================= A member: never the pane; their own address; the cog; what they own, last
  await p.locator('.dock [data-dock-app="myvip"]').click()
  await settled(p)
  l = await look(p)
  check('someone logged in is never shown the pane: .VIP is the store, viewing as their own address, with no head, and the cog at the bar’s right', l.face === 'store' && l.head === 0 && /^Settings/.test(l.cog ?? '') && (await viewing(p)).says === 'Viewing as robin@example.com', JSON.stringify({ face: l.face, cog: l.cog }))
  await p.locator(`${WIN} button.mv-as`).click()
  await p.waitForSelector(`${WIN} .mv-pop input`, { timeout: 5000 })
  va = await viewing(p)
  await p.keyboard.press('Escape')
  check('as themselves there is no “Reset View”: they cannot be without an address, and they are their own', va.pop?.ways === '' && va.pop.field === 'robin@example.com', JSON.stringify(va.pop))
  await pick(p, 'read')
  l = await look(p)
  check('and a book for members is theirs to read: it is named Members, and has no lock', shelfOf(l, 'library').things.map((x) => `${x.locked}/${x.label}`).join(' | ') === 'false/Frequently Asked, in the Library, read here, Preview | false/In Their Words, in the Library, read here, Members | false/The Portfolio, in the Library, read here, Members', JSON.stringify(shelfOf(l, 'library').things.map((x) => x.label)))
  // looking as another, and back by Reset View
  await switchTo(p, 'kit@openai.com')
  l = await look(p)
  check('logged in, they may type another address: the store is as that address would see it, and the bar says so; they are still logged in as themselves', (await viewing(p)).says === 'Viewing as kit@openai.com' && shelfOf(l, 'library').things.filter((x) => x.locked).length === 2 && /Robin/.test(await p.locator('.menubar__login').innerText()), JSON.stringify(shelfOf(l, 'library').things.map((x) => x.locked)))
  await axe(p, 'the store, Read, for someone logged in looking as another address (light desk)')
  await pick(p, 'own')
  await thing(p, 'art-2').click()
  at = await frameAt(p, 'myvip', '/vip/store/?k=art&p=art-2&solo=.VIP')
  check('what they can buy is still theirs alone: a piece pressed opens its page inside .VIP, for them as they are, and Log In is not let down', at === '/vip/store/?k=art&p=art-2&solo=.VIP' && (await p.locator('.account').count()) === 0, String(at))
  await p.locator(`${WIN} .storeback`).click()
  await settled(p)
  await close(p, 'myvip')
  await openVip(p)
  await settled(p)
  check('closed and opened again, they are still looking as that address', (await viewing(p)).says === 'Viewing as kit@openai.com')
  await p.locator(`${WIN} button.mv-as`).click()
  await p.waitForSelector(`${WIN} .mv-pop input`, { timeout: 5000 })
  va = await viewing(p)
  check('its popover, looking as somebody else, has that address in its field and “Reset View” under it', va.pop?.field === 'kit@openai.com' && va.pop.ways === 'Reset View', JSON.stringify(va.pop))
  await p.locator(`${WIN} .mv-pop__way`, { hasText: 'Reset View' }).click()
  await settled(p)
  l = await look(p)
  check('“Reset View”, for someone logged in, is themselves again, not the pane: their own address in the bar', l.face === 'store' && (await viewing(p)).says === 'Viewing as robin@example.com', JSON.stringify({ face: l.face }))
  // (three orders are put in the demo's store for them, as it keeps them: a piece bought framed, a chair
  // bought, and a book pre-ordered. Buying each through its checkout is held in store-window.cjs and workspace.cjs)
  await p.evaluate(() => {
    const order = (n, productId, productName, status, paid) => ({ id: `demo-fixture-${n}`, reference: `SV-FIXTR${n}`, status, productId, productName, option: '', number: '', points: 0, paid, placed: new Date(Date.now() - 86400000 * n).toISOString(), who: 'robin@example.com' })
    localStorage.setItem('shrugdemo.store.v3', JSON.stringify({ orders: [order(1, 'art-3-framed', 'Outatime, Framed Wood', 'Paid', 220), order(2, 'chair-solar-orange', 'Workspace, Solar Orange', 'Paid', 1170), order(3, 'build-the-future', 'Build the Future', 'Pre-order', 50)], left: {}, shipTos: {}, scene: 'normal' }))
  })
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector('.dock [data-dock-app="myvip"]', { timeout: 30000 })
  if (!(await p.locator(`${WIN}[data-open]`).count())) await openVip(p)
  await settled(p)
  await pick(p, 'own')
  l = await look(p)
  const theirs = shelfOf(l, 'art').things
  check('what they own comes last: Outatime, bought framed, is the last of the pieces, and is named “You own this” to a reader; nothing is written on it', theirs.map((x) => x.name).join(' | ') === [...ART.split(' | ').filter((n) => n !== 'Outatime'), 'Outatime'].join(' | ') && theirs[ART_N - 1].label === 'Outatime, You own this' && theirs[ART_N - 1].mine && theirs[ART_N - 1].written === '' && theirs.slice(0, ART_N - 1).every((x) => !x.mine), JSON.stringify(theirs.slice(-2)))
  await pick(p, 'read')
  l = await look(p)
  const ours = shelfOf(l, 'ours').things
  check('a book they have pre-ordered is last of Shrug’s four, named “Pre-ordered”', ours.map((x) => x.name).join(' | ') === 'Chromatic | In Plain Sight | WS Catalog | Build the Future' && ours[3].mine && /Pre-ordered/.test(ours[3].label), JSON.stringify(ours.map((x) => x.label)))
  await axe(p, 'the store, Read, for a member: what is theirs')
  // ---- the cog, for a member: what My VIP was, the card's page behind it, and the ways back
  await p.locator(`${WIN} .mv-cog`).click()
  const v = p.frameLocator(`${WIN} iframe.storewin__frame`)
  await v.locator('.mc').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(600)
  l = await look(p)
  const home = await v.locator('main').evaluate(A.said)
  check('the cog opens what .VIP was: their card, their account, what they have bought, their address, emails and support, in the store’s own frame; “‹ .VIP” leads back', l.face === 'settings' && (await inFrame(p, 'myvip')) === '/vip/store/?k=yours' && l.back === 'Back to .VIP' && /ROBIN/i.test(home) && /Purchase history \| Outatime, Museum/.test(home) && /Shipping address/.test(home) && /Contact Support/.test(home), home.slice(0, 400))
  await v.locator('a.mc-link').click()
  await v.locator('#stage[data-view="card"]').waitFor({ timeout: 20000 })
  await p.waitForTimeout(900)
  l = await look(p)
  check('the card on it, pressed, is the card’s own page; the way back says “‹ Settings”, and the desk’s address names the card', (await inFrame(p, 'myvip')) === '/vip/' && l.back === 'Back to Settings' && (await p.evaluate(() => location.search)).includes('open=vip&at=card'), JSON.stringify({ at: await inFrame(p, 'myvip'), back: l.back }))
  await p.locator(`${WIN} .storeback`).click()
  await v.locator('.mc').first().waitFor({ timeout: 20000 })
  await p.waitForTimeout(500)
  await p.locator(`${WIN} .storeback`).click()
  await settled(p)
  l = await look(p)
  check('and back twice, the store, on the part it was left on', l.face === 'store' && l.tabs === 'Read* | Write | Own')
  await p.evaluate(() => window.shrugDesk.open('yours'))
  await p.waitForTimeout(700)
  l = await look(p)
  check('asked for from a store’s receipt, .VIP comes to the front on the page behind the cog', (await front(p)) === 'myvip' && l.face === 'settings' && (await inFrame(p, 'myvip')) === '/vip/store/?k=yours', JSON.stringify({ face: l.face }))
  await p.locator(`${WIN} .storeback`).click()
  await settled(p)
  // ---- logged out: nobody, and the address is forgotten with them
  await logOut(p)
  await p.waitForSelector(`${WIN} .mv-ask input`, { timeout: 10000 })
  check('logged out, .VIP is the pane again, with nothing kept', (await look(p)).face === 'ask' && (await kept(p)) === '' && (await field(p).inputValue()) === '')
  // (the page behind the cog still answers its address for someone not logged in, as it always did)
  await p.goto(BASE + '?still&empty&open=vip&at=settings', { waitUntil: 'load' })
  await p.frameLocator(`${WIN} iframe.storewin__frame`).locator('.ui-door').waitFor({ timeout: 20000 })
  const door = await p.frameLocator(`${WIN} iframe.storewin__frame`).locator('.ui-door').evaluate(A.said)
  check('with no cog for them, the page behind it is not reachable from the store; its address still answers, asking them to log in', /Log in to see .VIP/.test(door) && (await look(p)).back === 'Back to .VIP', door)
  check('nothing went wrong on the way (a member)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= The keyboard, through all of it
  t = A.keeping(await A.open(browser, { device: DESK, base: BASE, query: 'still&empty&open=vip' }))
  p = t.page
  await p.waitForSelector(`${WIN}[data-open] .mv-ask input`, { timeout: 30000 })
  await p.waitForTimeout(900)
  const has = () => p.evaluate((W) => { const el = document.activeElement; const w = document.querySelector(W); if (!el || !w.contains(el)) return `outside:${el?.className ?? ''}`; return el.matches('.mv-ask input') ? 'field' : el.matches('.mv-ask__go') ? 'continue' : el.matches('.mv-ask__app') ? `app:${el.dataset.part}` : el.matches('[role="tab"]') ? `tab:${el.textContent.trim()}` : el.matches('.mv-cog') ? 'cog' : el.matches('button.mv-as') ? 'as' : el.matches('.mv-pop input') ? 'pop-field' : el.matches('.storeback') ? 'back' : el.matches('.mv') ? 'store' : el.matches('.mv-open') ? `thing:${el.closest('.mv-thing').dataset.thing}` : el.matches('.mv-door') ? 'door' : el.className || el.tagName }, WIN)
  const keys = [await has()]
  await p.keyboard.press('Shift+Tab'); keys.push(await has())
  await p.keyboard.press('Tab'); keys.push(await has())
  await p.keyboard.type('kit@example.com')
  await p.waitForTimeout(300)
  await p.keyboard.press('Tab'); keys.push(await has())
  check('the pane, by the keyboard: the field has it as the window opens; Shift+Tab goes back to the apps; with an address in the field, Tab goes to Continue', keys.join(' > ') === 'field > app:own > field > continue', keys.join(' > '))
  await p.keyboard.press('Enter')
  await settled(p)
  const trail = [await has()]
  const ring = await p.evaluate((W) => getComputedStyle(document.querySelector(`${W} .mv`)).outlineStyle, WIN)
  await p.keyboard.press('Tab'); trail.push(await has())
  await p.keyboard.press('Tab'); trail.push(await has())
  check('Return on Continue gives the address, and the store has the keyboard; Tab then goes to the first of the pictures', trail.join(' > ') === 'store > thing:chromatic > thing:build-the-future' && ring === 'none', JSON.stringify({ trail, ring }))
  const outline = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle} ${s.outlineWidth}` })
  check('what has the keyboard wears the stores’ ring, two wide', outline === 'solid 2px', outline)
  await p.keyboard.press('Enter')
  await frameAt(p, 'myvip', '/vip/store/?k=books&p=build-the-future&solo=.VIP')
  await p.waitForTimeout(300)
  const onBack = await has()
  await p.keyboard.press('Enter')
  await settled(p)
  check('Return on a picture opens its page inside .VIP, and the way back has the keyboard; Return on it is the store again', onBack === 'back' && (await look(p)).face === 'store', onBack)
  await p.locator(`${WIN} #mv-panel .mv-open`).first().focus()
  await p.keyboard.press('Shift+Tab'); const onAs = await has()
  await p.keyboard.press('Shift+Tab'); const onTab = await has()
  check('Shift+Tab from the pictures goes back up to “Viewing as” (there is no cog, for someone not logged in), and then to the three parts, which are one stop: the lit one', onAs === 'as' && onTab === 'tab:Read', `${onAs} > ${onTab}`)
  const along = []
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End']) {
    await p.keyboard.press(key)
    await p.waitForTimeout(420)
    along.push(`${await has()}=${(await look(p)).part}`)
  }
  check('Left and Right go along the three parts and round their ends, Home and End to the first and the last, and what the keyboard lands on is the part that is shown', along.join(' > ') === 'tab:Write=write > tab:Own=own > tab:Read=read > tab:Own=own > tab:Read=read > tab:Own=own', along.join(' > '))
  await settled(p)
  await p.keyboard.press('Tab'); const toAs = await has()
  await p.keyboard.press('Enter'); await p.waitForTimeout(250); const inPop = await has()
  await p.keyboard.press('Escape'); await p.waitForTimeout(250); const outOfPop = await has()
  check('Tab from the parts is “Viewing as”; Return on it lets the popover down with the keyboard in its field, and Escape puts it away and gives the keyboard back', toAs === 'as' && inPop === 'pop-field' && outOfPop === 'as', `${toAs} > ${inPop} > ${outOfPop}`)
  check('nothing went wrong on the way (the keyboard)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= For someone who has asked for less motion, nothing moves
  t = await A.open(browser, { device: DESK, base: BASE, query: 'still&empty&open=vip', reducedMotion: true })
  p = t.page
  await p.waitForSelector(`${WIN}[data-open] .mv-ask`, { timeout: 30000 })
  await field(p).fill('kit@example.com')
  const still = await p.evaluate((W) => getComputedStyle(document.querySelector(`${W} .mv-ask__go`)).animationName, WIN)
  await p.keyboard.press('Enter')
  await settled(p)
  await p.locator(`${WIN} .mv-seg [data-part="own"]`).click()
  const quiet = await p.evaluate((W) => { const w = document.querySelector(W); return { parts: w.querySelectorAll('.mv-part').length, leaving: w.querySelectorAll('[data-leave], [data-enter]').length, lit: getComputedStyle(w.querySelector('.mv-seg__lit')).transitionDuration, part: w.querySelector('#mv-panel')?.dataset.part } }, WIN)
  check('with less motion asked for, Continue is simply there, with no ease; a part pressed is there at once, and the control’s lit part does not slide', still === 'none' && quiet.parts === 1 && quiet.leaving === 0 && quiet.lit === '0s' && quiet.part === 'own', JSON.stringify({ still, quiet }))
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
  await give(p, 'kit@example.com')
  l = await look(p)
  check('an address that names a part of .VIP (`?open=vip&at=write`) opens the store on that part once there is an address; with essays, Write holds each by its page, its name, who wrote it and its date, and still offers Write', l.tabs === 'Read | Write* | Own' && l.shelves.length === 1 && l.shelves[0].things.map((x) => `${x.name}/${x.by}`).join(' | ') === 'Tech Cultural Infrastructure/Niv · Aug 14, 2026 | A First Essay/A Writer · Dec 1, 2026 | A Second Essay/Another Writer · Nov 20, 2026' && l.shelves[0].none === null && (await p.locator(`${WIN} #mv-panel .mv-door`).count()) === 1, JSON.stringify(l.shelves))
  await axe(p, 'the store, Write, with essays (light desk)')
  await thing(p, 'a-second-essay').click()
  await p.waitForSelector(`${W('write')}[data-open]`, { timeout: 15000 })
  await p.waitForTimeout(900)
  const essay = await p.evaluate((W) => document.querySelector(W)?.innerText.replace(/\s+/g, ' ') ?? '', W('write'))
  check('an essay pressed opens Write, in front, on that essay', (await front(p)) === 'write' && /A Second Essay/.test(essay) && /Another\./.test(essay), essay.slice(0, 200))
  check('nothing went wrong on the way (essays)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= Checkout inside .VIP, to "It's yours" (in a visit of its own: paying makes the visitor an account)
  t = A.keeping(await A.open(browser, { device: DESK, base: BASE, query: 'still&empty&open=vip' }))
  p = t.page
  await p.waitForSelector(`${WIN}[data-open] .mv-ask input`, { timeout: 30000 })
  await give(p, 'pat@example.com')
  const payFrame = p.frameLocator(`${WIN} iframe.storewin__frame`)
  await p.goto(BASE + '?still&empty&open=vip&at=art-2', { waitUntil: 'load' })
  await frameAt(p, 'myvip', '/vip/store/?k=art&p=art-2&solo=.VIP')
  await A.slideTo(payFrame, 'Acrylic')
  await A.buy(payFrame)
  await payFrame.locator('.ui-own--turns[data-paying]').waitFor({ timeout: 20000 })
  await p.waitForTimeout(500)
  check('on a piece’s page inside .VIP, “Own” turns its row into the two ways to pay there, inside .VIP (no checkout page), and Own is not opened', (await front(p)) === 'myvip' && (await payFrame.locator('.ui-own--turns[data-paying] .pay-by-card').count()) === 1 && (await payFrame.locator('section[aria-label="Checkout"]').count()) === 0 && (await p.locator(`${W('store')}[data-open]`).count()) === 0)
  // (what checkout asks of a visitor is checkout's own, and is held in store-window.cjs and stripe-checkout.cjs:
  // here it is paid by card, in the window that opens for it, and seen through to its end)
  await A.address(payFrame)
  await A.card(payFrame, 'pat@example.com')
  await payFrame.locator('.ui-check').waitFor({ timeout: 30000 }).catch(() => {})
  await p.waitForTimeout(900)
  const yours = (await payFrame.locator('main').innerText().catch(() => '')).replace(/\s+/g, ' ')
  check('…and is carried through to “It’s yours” there, without leaving .VIP’s window', /It[’']s yours/.test(yours) && (await front(p)) === 'myvip' && (await p.locator(`${W('store')}[data-open]`).count()) === 0, yours.slice(0, 200))
  await axe(p, 'a piece bought inside .VIP (light desk)')
  check('nothing went wrong on the way (checkout)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= The dark desk: .VIP is the stores' black, as Dom's pictures have it
  t = A.keeping(await A.open(browser, { device: DESK, base: BASE, query: 'still&empty&open=vip', goto: false, colorScheme: 'dark' }))
  p = t.page
  await p.addInitScript(() => localStorage.setItem('shrug:appearance.v1', 'dark'))
  await p.goto(BASE + '?still&empty&open=vip', { waitUntil: 'load' })
  await p.waitForSelector(`${WIN}[data-open] .mv-ask`, { timeout: 30000 })
  await p.waitForTimeout(700)
  await field(p).fill('kit@ramp.com')
  await p.waitForTimeout(400)
  const dark = await paneOf(p)
  check('on the dark desk the window is the stores’ black, the field the store’s dark grey with “Email” in a lighter grey, the outline white, and Continue the plain white button with near-black words', dark.ground === 'rgb(12, 12, 13)' && dark.field.ground === 'rgb(34, 34, 38)' && /rgb\(245, 245, 247\)/.test(dark.field.outline) && dark.go?.ground === 'rgb(255, 255, 255)' && dark.go.ink === 'rgb(20, 20, 20)' && dark.mark?.ink === 'rgb(245, 245, 247)', JSON.stringify({ ground: dark.ground, field: dark.field, go: dark.go, mark: dark.mark }))
  await axe(p, 'the pane, with Continue (dark desk)')
  await p.keyboard.press('Enter')
  await settled(p)
  await axe(p, 'the store, Read, for an address at a listed domain (dark desk)')
  await p.locator(`${WIN} button.mv-as`).click()
  await p.waitForSelector(`${WIN} .mv-pop input`, { timeout: 5000 })
  await axe(p, 'the popover of “Viewing as” (dark desk)')
  await p.keyboard.press('Escape')
  await pick(p, 'own')
  await axe(p, 'the store, Own (dark desk)')
  await thing(p, 'art-1').click()
  await frameAt(p, 'myvip', '/vip/store/?k=art&p=art-1&solo=.VIP')
  const darkPage = await p.frameLocator(`${WIN} iframe.storewin__frame`).locator('html').evaluate((h) => ({ look: h.dataset.look ?? null, ground: getComputedStyle(document.body).backgroundColor }))
  check('a piece’s page inside .VIP on the dark desk is dressed dark, as the window is', darkPage.look !== 'light', JSON.stringify(darkPage))
  await axe(p, 'a piece’s page inside .VIP (dark desk)')
  await pick(p, 'write').catch(async () => {
    await p.locator(`${WIN} .storeback`).click()
    await settled(p)
    await pick(p, 'write')
  })
  await axe(p, 'the store, Write (dark desk)')
  check('nothing went wrong on the way (the dark desk)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  // ================= The light desk: a piece's page inside is dressed light, as the window is
  t = A.keeping(await A.open(browser, { device: DESK, base: BASE, query: 'still&empty', goto: false }))
  p = t.page
  await p.addInitScript(() => localStorage.setItem('shrug:appearance.v1', 'light'))
  await p.goto(BASE + '?still&empty&open=vip', { waitUntil: 'load' })
  await p.waitForSelector(`${WIN}[data-open] .mv-ask`, { timeout: 30000 })
  await give(p, 'kit@example.com')
  await pick(p, 'own')
  await thing(p, 'art-1').click()
  await frameAt(p, 'myvip', '/vip/store/?k=art&p=art-1&solo=.VIP')
  const lightPage = await p.frameLocator(`${WIN} iframe.storewin__frame`).locator('html').evaluate((h) => ({ look: h.dataset.look ?? null, ground: getComputedStyle(document.body).backgroundColor }))
  const lightBar = await p.evaluate((W) => ({ ground: getComputedStyle(document.querySelector(`${W} .ss-window`)).backgroundColor, back: getComputedStyle(document.querySelector(`${W} .storeback`)).color }), WIN)
  check('on the light desk a piece’s page inside .VIP is dressed light, on the window’s white', lightPage.look === 'light' && lightBar.ground === 'rgb(255, 255, 255)', JSON.stringify({ lightPage, lightBar }))
  check('nothing went wrong on the way (the light desk)', A.wrong(t).length === 0, A.wrong(t).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : `\nall passed (axe over ${axed} views)`)
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
