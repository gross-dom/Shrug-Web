// The Terminal and .VIP in WebKit (Safari's engine), beside what terminal-vip.cjs holds of them in Chromium.
// Case Studies is the desk's alone (Dom, 3 Dec, the mobile pass): the desk's Terminal is typed into with real keys
// and pressed with a real pointer here, and on the phone its address opens no app and nothing of it is drawn.
// .VIP is an app in both Docks and nowhere a link to the points site: pressed, it opens (its window on the desk,
// the app on the phone) and the page stays where it is.
//   node terminal-vip-webkit.cjs [base]  ->  tests/audit/shots/wk-*.png
const wk = require('./webkit.cjs')
const path = require('path')
const BASE = process.argv[2] || 'http://127.0.0.1:5173/'
const out = (n) => path.join(__dirname, '..', 'audit', 'shots', `wk-${n}.png`)
// The keys that are not letters, as WebDriver sends them
const KEY = { enter: '\uE007', tab: '\uE004', escape: '\uE00C', up: '\uE013', down: '\uE015' }
let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail && (!ok || process.env.VERBOSE) ? '  ' + String(detail).slice(0, 400) : ''))
}
/** Waits for the page to say so (a script that gives back something true), and says whether it did. */
const until = async (b, script, ms = 30000) => {
  const end = Date.now() + ms
  while (Date.now() < end) {
    if (await b.js(script).catch(() => false)) return true
    await wk.sleep(250)
  }
  return false
}
const listen = (b) => b.js(`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(String(e.message))); window.addEventListener('unhandledrejection', (e) => window.__errs.push(String(e.reason))); return 1`)
const errors = async (b) => (await b.js('return window.__errs || []')) || []
/** A press of the real pointer at a point. (The client presses the middle of what a selector finds, or drags from
 * one point to another: a drag that goes nowhere is a press where it is.) */
const press = (b, x, y) => b.drag([x, y], [x, y], 0)

;(async () => {
  // ---------------------------------------------------------------- the desk: the Terminal
  let b = await wk.start({ width: 1280, height: 800 })
  await b.go(BASE + '?still&open=case-studies')
  await listen(b)
  const T = '.wf[data-app="terminal"]'
  check('desk: the address opens Case Studies in its window', await until(b, `return !document.getElementById('boot') && !!document.querySelector('.os[data-booted]') && !!document.querySelector('${T}[data-open] .term__input')`))
  await wk.sleep(1200)
  const lines = () => b.js(`return [...document.querySelectorAll('${T} .term__log > *')].map((e) => e.textContent)`)
  const line = () => b.js(`return document.querySelector('${T} .term__input').value`)
  const inLine = () => b.js(`return !!document.activeElement?.closest('${T}') && document.activeElement.classList.contains('term__input')`)
  const active = () => b.js(`return document.querySelector('.wf[data-active]')?.dataset.app ?? null`)
  /** Types a line and sends it, as a person at a keyboard does. */
  const type = async (text, wait = 300) => { await b.type(text + KEY.enter); await wk.sleep(wait) }

  // The Dock before the pointer has been near it (an icon under the pointer swells): every icon is a button of
  // the one size, .VIP's among them, and nothing in it is a link. Case Studies is kept in Apps, so while its
  // window is open it stands after the Dock's line, as anything open and not kept there does
  const dock = await b.js(`return { items: [...document.querySelectorAll('.dock [data-dock-item]')].map((el) => ({ tag: el.tagName, app: el.dataset.dockApp ?? null, name: el.getAttribute('aria-label'), href: el.getAttribute('href'), guest: el.hasAttribute('data-guest'), icon: Math.round(el.querySelector('.dock__icon').getBoundingClientRect().width) })), links: document.querySelectorAll('.dock a').length }`)
  const vipIcon = dock.items.find((item) => item.app === 'myvip')
  check('desk: every icon in the Dock is a button and none a link, .VIP’s with them and drawn at their size', dock.links === 0 && dock.items.every((item) => item.tag === 'BUTTON' && item.href === null && item.icon === dock.items[0].icon) && !!vipIcon && /^\.VIP: /.test(vipIcon.name) && !vipIcon.guest, JSON.stringify(dock))
  check('desk: Case Studies is in the Dock while it is open, after the icons that are kept there', dock.items.at(-1).app === 'terminal' && dock.items.at(-1).guest && /^Case Studies: /.test(dock.items.at(-1).name), JSON.stringify(dock.items.at(-1)))

  const opened = await lines()
  check('desk: opens on the listing, the refusal and the question, in front and with the caret in its line', opened.length === 5 && /  alt\/  lula\/$/.test(opened[1]) && !/\.rules/.test(opened[1]) && /permission denied/.test(opened[3]) && /request access\? \(y\/n\)/.test(opened[4]) && (await inLine()) && (await active()) === 'terminal', JSON.stringify(opened))
  const look = await b.js(`const w = document.querySelector('${T}'); return { keys: getComputedStyle(w.querySelector('.term__keys')).display, coarse: matchMedia('(any-pointer: coarse)').matches, title: getComputedStyle(w.querySelector('.ss-term__title')).color, type: w.querySelector('.term__input').type }`)
  check('desk: no keys to tap with a mouse, a plain text field, and the title a grey that reads (AX-15)', look.keys === 'none' && !look.coarse && look.type === 'text' && look.title === 'rgb(142, 142, 147)', JSON.stringify(look))

  // A press anywhere in the terminal types into it: the caret is taken away, and the pointer pressed in the empty
  // part under the line (a real press: the page is told of it as it is of a person's, and it lands on the screen itself)
  await b.js(`document.activeElement?.blur(); window.__presses = []; document.querySelector('${T} .term__screen').addEventListener('click', (e) => window.__presses.push({ real: e.isTrusted, on: e.target.className }), true); return 1`)
  const blurred = !(await inLine())
  const empty = await b.js(`const s = document.querySelector('${T} .term__screen'); const r = s.getBoundingClientRect(); const e = s.querySelector('.term__entry').getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round((e.bottom + r.bottom) / 2), Math.round(r.bottom - e.bottom)]`)
  await press(b, empty[0], empty[1])
  await wk.sleep(400)
  const presses = await b.js('return window.__presses')
  check('desk: a press in the empty part of the terminal puts the caret in the line', blurred && empty[2] > 40 && presses.length === 1 && presses[0].real && /\bterm__screen\b/.test(presses[0].on) && (await inLine()), JSON.stringify({ blurred, empty, presses, caret: await b.js('return document.activeElement?.className') }))
  // (whatever became of the press, what follows is typed into the line)
  await b.js(`document.querySelector('${T} .term__input').focus({ preventScroll: true }); return 1`)

  // Typed with real keys: Return sends the line (the form has no button to send it)
  await type('y')
  let said = await lines()
  const links = await b.js(`return [...document.querySelectorAll('${T} .term__link')].map((a) => ({ tag: a.tagName, text: a.childNodes[0].textContent, href: a.getAttribute('href'), target: a.target || null, rel: a.rel || null }))`)
  check('y and Return: the line is sent and emptied, and the answer is the two that are public and the one-pager (UX-3)', said[5] === '> y' && said[6] === 'two are public:' && /^the rest aren’t\. start with the one-pager:$/.test(said[9]) && (await line()) === '' && (await inLine()), JSON.stringify(said.slice(5)))
  check('y: the two public case studies are links to their pages, each in a tab of its own, and the one-pager a line to press that goes nowhere else', links.length === 3 && links[0].tag === 'A' && links[0].text === 'alt/' && /shrug\.notion\.site\/Alt-/.test(links[0].href) && links[1].tag === 'A' && links[1].text === 'lula/' && /shrug\.notion\.site\/Lula-/.test(links[1].href) && links.slice(0, 2).every((l) => l.target === '_blank' && /\bnoopener\b/.test(l.rel)) && links[2].tag === 'BUTTON' && links[2].text === 'read the one-pager' && links[2].href === null, JSON.stringify(links))
  await b.shot(out('term-y'))
  await type('n')
  said = (await lines()).slice(-2)
  check('n: back to a question (DK-2)', /they’ll be here/.test(said[0]) && /\(y\/n\)/.test(said[1]), JSON.stringify(said))

  // Tab finishes the word being typed and keeps the keyboard; with nothing typed it is the page's own key
  const tab = async (text) => { await b.type(text + KEY.tab); await wk.sleep(200); return line() }
  const before = (await lines()).length
  const done = [await tab('cat va'), await tab('')]
  check('Tab: finishes a directory, then the file in it, and the caret stays in the line', done.join('|') === 'cat varda/|cat varda/README ' && (await inLine()), done.join('|'))
  await b.type(KEY.escape)
  await wk.sleep(150)
  check('Escape empties the line: nothing is sent, and the caret stays', (await line()) === '' && (await lines()).length === before && (await inLine()), `${JSON.stringify(await line())}, ${(await lines()).length} lines where there were ${before}`)
  const several = [await tab('cat s'), await tab('')]
  check('Tab, several it could be: as far as they agree, and again lists them under a line left as it was', several.join('|') === 'cat super|cat super' && (await lines()).length === before + 1 && (await lines()).at(-1) === 'superplastic/  superhuman/' && (await inLine()), several.join('|') + ' // ' + (await lines()).at(-1))
  await b.type(KEY.escape)
  await wk.sleep(150)

  // Up and Down walk what was typed
  await b.type('half' + KEY.up)
  await wk.sleep(150)
  const walked = [await line()]
  await b.type(KEY.up)
  await wk.sleep(150)
  walked.push(await line())
  await b.type(KEY.down + KEY.down)
  await wk.sleep(150)
  walked.push(await line())
  check('ArrowUp recalls what was typed, ArrowDown comes back to the line', walked.join('|') === 'n|y|half', walked.join('|'))
  await b.type(KEY.escape)
  await type('y')
  await b.type(KEY.escape)
  await wk.sleep(300)
  check('Escape on an empty line: back to the question', /request access\? \(y\/n\)/.test((await lines()).at(-1)), (await lines()).at(-1))

  // a line has a sensible length, typed a key at a time (MK-17)
  await b.type('a'.repeat(130))
  await wk.sleep(300)
  const held = (await line()).length
  await type('')
  const echoed = (await lines()).at(-3)
  check('a line is no longer than 120 characters (MK-17)', held === 120 && echoed.length === 122 && /^command not found: a+$/.test((await lines()).at(-2)), `${held} held, ${echoed.length} echoed`)

  // the time in San Francisco, as this engine writes a date
  await type('date')
  check('date: the day and the time in San Francisco, in the terminal’s lower case', /^[a-z]{3} [a-z]{3} \d{1,2}, \d{1,2}:\d{2}( [ap]m)? in san francisco\.$/.test((await lines()).at(-1)), (await lines()).at(-1))

  // More said than the window holds: the line being typed is kept in view, as a terminal keeps it
  await type('help')
  await type('neofetch')
  const scrolled = await b.js(`const s = document.querySelector('${T} .term__screen'); const r = s.getBoundingClientRect(); const e = s.querySelector('.term__entry').getBoundingClientRect(); return { over: Math.round(s.scrollHeight - s.clientHeight), top: Math.round(s.scrollTop), entry: [Math.round(e.top), Math.round(e.bottom)], screen: [Math.round(r.top), Math.round(r.bottom)] }`)
  check('new output keeps the line being typed in view', scrolled.over > 100 && Math.abs(scrolled.top - scrolled.over) <= 1 && scrolled.entry[0] >= scrolled.screen[0] && scrolled.entry[1] <= scrolled.screen[1], JSON.stringify(scrolled))
  await b.shot(out('term-desktop'))

  // open <app>, and the way back by the Dock (a real press on Case Studies' icon there)
  await type('open portfolio', 900)
  const toPortfolio = { said: (await lines()).at(-1), front: await active() }
  await b.tap('[data-dock-app="terminal"]')
  await wk.sleep(700)
  check('open portfolio: says so and the Portfolio window comes to the front; Case Studies’ icon in the Dock brings the terminal back with the caret in its line', toPortfolio.said === 'opening portfolio.' && toPortfolio.front === 'finder' && (await active()) === 'terminal' && (await inLine()), JSON.stringify(toPortfolio) + ' then ' + (await active()))

  // Tab with nothing typed is the page's own: the keyboard is never held in the terminal
  await b.type(KEY.tab)
  await wk.sleep(300)
  const movedOn = !(await inLine())
  await b.tap('[data-dock-app="terminal"]')
  await wk.sleep(700)
  check('Tab with nothing typed moves the keyboard on, and the Dock’s icon gives it back', movedOn && (await inLine()), String(movedOn))
  await type('clear')
  check('clear: back to how it opened', (await lines()).length === 5 && /request access\? \(y\/n\)/.test((await lines()).at(-1)), String((await lines()).length))

  // .VIP, by its icon in the Dock (a real press): its window opens in front, on the pane that asks someone the desk
  // does not know for an address (myvip.cjs), with no page of the store's in it; nothing leaves for anywhere else
  await b.tap('[data-dock-app="myvip"]')
  const vipOpen = await until(b, `return !!document.querySelector('.wf[data-app="myvip"][data-open] [data-face]')`, 15000)
  await wk.sleep(900)
  const vip = await b.js(`const w = document.querySelector('.wf[data-app="myvip"]'); return { active: document.querySelector('.wf[data-active]')?.dataset.app ?? null, face: w?.querySelector('[data-face]')?.dataset.face ?? null, frames: w?.querySelectorAll('iframe').length ?? null, href: location.href, terminal: !!document.querySelector('${T}[data-open]'), old: document.querySelectorAll('.wf[data-app="photos"], .wf[data-app="vip"], [data-dock-app="photos"]').length }`)
  check('desk: .VIP’s icon in the Dock opens .VIP’s window in front, asking for an address; the page stays and the terminal is still open behind it', vipOpen && vip.active === 'myvip' && vip.face === 'ask' && vip.frames === 0 && vip.href.startsWith(BASE) && vip.terminal && vip.old === 0, JSON.stringify(vip))
  await b.shot(out('vip-desktop'))
  let errs = await errors(b)
  check('desk: no errors', errs.length === 0, errs.slice(0, 3).join(' | '))
  await b.end()

  // ---------------------------------------------------------------- the phone: no Terminal, and .VIP in the Dock
  b = await wk.start({ width: 447, height: 800 })
  await b.go(BASE + '?phone=hand&still&open=case-studies')
  await listen(b)
  check('phone: the address arrives on the Lock Screen', await until(b, `return !document.getElementById('boot') && !!document.querySelector('.sb-lock__hint')`))
  await wk.sleep(1500)
  await b.js(`document.querySelector('.sb-lock__hint').click(); return 1`)
  await wk.sleep(1500)
  const phone = await b.js(`return { app: history.state?.shrug?.app ?? null, front: document.querySelector('.sb-slot[data-front]')?.dataset.app ?? null, locked: document.querySelectorAll('.sb-lock').length, term: document.querySelectorAll('.term__log, .term__input, .term__key').length, icons: [...document.querySelectorAll('.sb-icon')].map((i) => i.getAttribute('aria-label') ?? '') }`)
  check('phone: Case Studies is not on the phone (Dom, 3 Dec): its address opens no app, nothing of the Terminal is drawn, and no icon on the Home Screen is named for it', phone.app === null && phone.front === null && phone.locked === 0 && phone.term === 0 && phone.icons.length >= 8 && !phone.icons.some((label) => /case studies|terminal/i.test(label)), JSON.stringify(phone))
  // The Home Screen: .VIP is the fourth thing in the Dock, an app as the other three are
  const home = await b.js(`const items = [...document.querySelectorAll('.sb-dock > .sb-icon')]; return { names: items.map((el) => (el.tagName === 'A' ? 'link ' : 'app ') + el.getAttribute('aria-label').replace(/, \\d+ unread$/, '')), tiles: items.map((el) => { const r = el.querySelector('.sb-icon__tile').getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } }), links: document.querySelectorAll('.sb-dock a').length, full: document.querySelector('.sb-dock').hasAttribute('data-full') }`)
  const gaps = home.tiles.slice(1).map((tile, i) => tile.x - home.tiles[i].x)
  check('phone: the Dock is Messages, Notes, WS and .VIP (Dom, 3 Dec), each an app and none a link out', home.names.join(' | ') === 'app Messages | app Notes | app WS | app .VIP' && home.links === 0, home.names.join(' | '))
  check('phone: .VIP’s tile is the size of theirs, on their line and as far from the last of them as they are from each other', home.full && home.tiles.every((tile) => tile.w === home.tiles[0].w && tile.h === home.tiles[0].h && tile.y === home.tiles[0].y) && Math.max(...gaps) - Math.min(...gaps) <= 1, JSON.stringify(home.tiles))
  await b.shot(out('vip-home'))
  // (pressed, it is the app that opens: there is nowhere for it to leave to any more)
  await b.tap('.sb-dock > .sb-icon', 3)
  const appOpen = await until(b, `return document.querySelector('.sb-slot[data-front]')?.dataset.app === 'myvip'`, 15000)
  await wk.sleep(1200)
  const tapped = await b.js(`return { app: history.state?.shrug?.app ?? null, front: document.querySelector('.sb-slot[data-front]')?.dataset.app ?? null, frames: document.querySelectorAll('.sb-slot[data-front] iframe').length, href: location.href }`)
  check('phone: .VIP pressed in the Dock opens the app, and the page stays', appOpen && tapped.app === 'myvip' && tapped.front === 'myvip' && tapped.frames === 0 && tapped.href.startsWith(BASE), JSON.stringify(tapped))
  await b.shot(out('vip-phone'))
  errs = await errors(b)
  check('phone: no errors', errs.length === 0, errs.slice(0, 3).join(' | '))
  await b.end()

  console.log(failed ? `${failed} FAILED` : 'ALL PASS')
  process.exit(failed ? 1 : 0)
})().catch((e) => { console.error('FAILED', e.message); process.exit(1) })
