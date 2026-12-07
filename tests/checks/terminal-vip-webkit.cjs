// Fixer T's screens in WebKit (Safari's engine): the phone, which has no Terminal now, and its Dock; and the
// desktop's Dock, and the desktop terminal's click.
//   node terminal-vip-webkit.cjs [base]
const wk = require('./webkit.cjs')
const path = require('path')
const BASE = process.argv[2] || 'http://127.0.0.1:5173/'
const out = (n) => path.join(__dirname, '..', 'audit', 'shots', `wk-${n}.png`)
;(async () => {
  let b = await wk.start({ width: 447, height: 800 })
  await b.go(BASE + '?phone=hand&still&open=case-studies')
  await b.js(`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(String(e.message))); return 1`)
  await wk.sleep(5000)
  const at = async (app, stack, sheet = null, wait = 1300) => {
    await b.js(`const [app, stack, sheet] = arguments; const cur = history.state?.shrug ?? { app: null, stacks: {}, sheet: null }; const state = { shrug: { app, stacks: app ? { ...cur.stacks, [app]: stack } : cur.stacks, sheet }, n: (history.state?.n ?? 0) + 1 }; history.pushState(state, ''); window.dispatchEvent(new PopStateEvent('popstate', { state })); return 1`, [app, stack, sheet])
    await wk.sleep(wait)
  }
  // The phone has no Terminal any more (Dom, 3 Dec: Case Studies is not on the phone): its address opens no app
  // there, and nothing of the Terminal is drawn
  await b.shot(out('term-y'))
  const none = await b.js(`return { front: document.querySelector('.sb-slot[data-front]')?.dataset.app ?? null, terminal: document.querySelectorAll('.term__log, .term-ios-screen, .term-ios-key').length, asked: /[?&]open=/.test(location.search) }`)
  console.log('terminal:', JSON.stringify(none))
  if (none.front !== null || none.terminal !== 0) throw new Error('the phone has drawn a Terminal, or opened an app, from Case Studies’ address: ' + JSON.stringify(none))
  // The Home Screen: VIP is the fourth thing in the Dock, drawn as an app is, and a link (nothing is pressed
  // here: it would leave for the points site)
  await at(null, []); await b.shot(out('vip-home'))
  console.log('dock:', JSON.stringify(await b.js(`return [...document.querySelectorAll('.sb-dock > .sb-icon')].map((el) => ({ tag: el.tagName, name: el.getAttribute('aria-label'), href: el.getAttribute('href'), target: el.target || null, rel: el.rel || null, tile: Math.round(el.querySelector('.sb-icon__tile').getBoundingClientRect().width) }))`)))
  console.log('phone page errors:', JSON.stringify((await b.js('return window.__errs || []')) || []))
  await b.end()

  b = await wk.start({ width: 1280, height: 800 })
  await b.go(BASE + '?still&open=case-studies')
  await b.js(`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(String(e.message))); return 1`)
  await wk.sleep(5000)
  await b.js(`document.querySelector('[data-dock-app="terminal"]')?.click(); return 1`); await wk.sleep(800)
  await b.js(`document.activeElement?.blur(); return 1`)
  // a real click in the empty part of the terminal
  const r = await b.js(`const el = document.querySelector('.wf[data-app="terminal"] .term__screen'); const r = el.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height * 0.8)]`)
  await b.clickAt ? b.clickAt(r[0], r[1]) : b.js(`document.elementFromPoint(arguments[0], arguments[1]).click(); return 1`, r)
  await wk.sleep(400)
  console.log('desktop: after a click in the terminal the caret is in', await b.js(`return document.activeElement?.className`))
  await b.shot(out('desktop'))
  console.log('desktop dock:', JSON.stringify(await b.js(`return [...document.querySelectorAll('.dock [data-dock-item]')].map((el) => ({ tag: el.tagName, name: el.getAttribute('aria-label'), href: el.getAttribute('href'), target: el.target || null, rel: el.rel || null, icon: Math.round(el.querySelector('.dock__icon').getBoundingClientRect().width) }))`)))
  console.log('desktop: windows open', await b.js(`return [...document.querySelectorAll('.wf[data-app]')].map((w) => w.dataset.app).join()`))
  console.log('desktop page errors:', JSON.stringify((await b.js('return window.__errs || []')) || []))
  await b.end()
})().catch((e) => { console.error('FAILED', e.message); process.exit(1) })
