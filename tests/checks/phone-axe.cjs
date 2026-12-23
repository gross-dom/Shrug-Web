// An accessibility pass over every iPhone screen with axe: names, roles, ARIA and contrast.
//   node phone-axe.cjs [base url]
const { chromium } = require('playwright')
const path = require('path')
const AXE = (() => {
  // axe-core where it is installed (npm install --no-save axe-core), or beside these checks
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', 'axe', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()
const base = process.argv[2] || 'http://127.0.0.1:5173/'
;(async () => {
  const browser = await chromium.launch()
  const found = new Map()
  const ctx = await browser.newContext({ viewport: { width: 393, height: 760 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  // (Apple's script for its Apple Pay button is the checks' stand-in for it, and is never fetched from Apple: lib.cjs, `applePay`)
  await require('./lib.cjs').applePay(ctx)
  // (Mail's lock takes the checks' own password, never the site's, and the exchanges the checks have for someone logged
  // in: lib.cjs, MAIL_LOCK and MAIL_LOCKED)
  await ctx.addInitScript(([hash, locked]) => { window.__shrugMailLock = { hash, locked } }, [require('./lib.cjs').MAIL_LOCK.hash, require('./lib.cjs').MAIL_LOCKED])
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const sleep = (ms) => page.waitForTimeout(ms)
  await page.goto(base); await sleep(2500)
  await page.addScriptTag({ path: AXE })
  let screens = 0
  const run = async (where) => {
    screens++
    const result = await page.evaluate(async () => {
      const r = await window.axe.run(document.querySelector('.ph'), { resultTypes: ['violations'], rules: { region: { enabled: false }, 'page-has-heading-one': { enabled: false }, 'landmark-one-main': { enabled: false } } })
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => ({ html: n.html.slice(0, 150), cls: (n.html.match(/class="([^"]*)"/) || [])[1] || n.html.slice(0, 40), why: (n.any[0] || n.all[0] || n.none[0] || {}).message })) }))
    })
    for (const v of result) {
      if (!found.has(v.id)) found.set(v.id, { ...v, nodes: [], where: [] })
      found.get(v.id).where.push(where)
      found.get(v.id).nodes.push(...v.nodes.map((n) => ({ ...n, where })))
    }
  }
  const at = async (app, stack, sheet = null) => {
    await page.evaluate(([app, stack, sheet]) => {
      const cur = history.state?.shrug ?? { app: null, stacks: {}, sheet: null }
      const state = { shrug: { app, stacks: app ? { ...cur.stacks, [app]: stack } : cur.stacks, sheet }, n: (history.state?.n ?? 0) + 1 }
      history.pushState(state, '')
      window.dispatchEvent(new PopStateEvent('popstate', { state }))
    }, [app, stack, sheet])
    await sleep(700)
  }
  const top = () => page.locator('.sb-slot[data-front] .ios-page[data-pos="top"]')
  await run('lock')
  await page.locator('.sb-lock__hint').tap(); await sleep(800)
  await run('home')
  await page.locator('.sb-search').tap(); await sleep(700); await run('search')
  await page.locator('.ph input[aria-label*="Search" i]').last().fill('an'); await sleep(600); await run('search results')
  await page.keyboard.press('Escape'); await sleep(300); await page.keyboard.press('Escape'); await sleep(500)
  for (const [where, app, stack, sheet] of [
    ['messages', 'messages', []], ['conversation', 'messages', ['c:group']], ['details', 'messages', ['c:group'], 'details'], ['group chat', 'messages', ['c:drops']], ['portfolio folder', null, [], 'folder:portfolio'], ['faqs folder', null, [], 'folder:faqs'],
    ['contacts', 'finder', []], ['company', 'finder', ['co:Varda']], ['company with no site', 'finder', ['co:HQ Trivia']], ['my card', 'finder', ['me']],
    ['notes list', 'notes', ['f:faqs']], ['note', 'notes', ['f:faqs', 'n:4']], ['note with a link to one of the site’s apps (WS Store)', 'notes', ['f:faqs', 'n:4']], ['note with a link out (shrug.vc)', 'notes', ['f:faqs', 'n:6']], ['folders', 'notes', []], ['new folder', 'notes', [], 'new-folder'], ['notes folder', 'notes', ['f:notes']],
    // (Case Studies was looked at here until 3 Dec, when it left the phone: Dom)
    // (the phone's own apps for the stores, the one-pager and Updates, since 27 Nov: every screen of them is
    // the phone's own now, with no frame, so all of them are looked at here)
    ['workspace: the colors', 'workspace', []], ['workspace: a studio', 'workspace', ['studio']], ['workspace: the sixteen more', 'workspace', [], 'more'], ['workspace: owners', 'workspace', ['owners']], ['workspace: BTS', 'workspace', ['bts']],
    ['books: the shelf', 'books', []], ['books: a book', 'books', ['b:chromatic']], ['books: a book that is somebody else’s, with the way to Amazon', 'books', ['b:loved-zero-to-one']], ['books: the reader', 'books', ['r:frequently asked']], ['artstore', 'store', []], ['artstore: a piece', 'store', ['p:art-1']], ['my vip', 'myvip', []], ['the one-pager', 'preview', []], ['write: the essays', 'write', []], ['write: an essay', 'write', ['e:tech-cultural-infrastructure']], ['updates, locked', 'updates', []], ['log in', 'updates', [], 'login'],
  ]) { await at(app, stack, sheet ?? null); if (app === 'workspace' || app === 'preview') await sleep(900); await run(where) }
  // Screens reached by their own controls
  const must = async (what, step) => { try { await step() } catch (e) { errors.push(`could not reach ${what}: ${e.message.split('\n')[0]}`) } }
  // Contacts' search: with the field taken up, with companies found, and with none; and the list part-way down, a heading stuck under the bar
  await at('finder', [])
  await must('contacts scrolled', async () => { await top().locator('.contacts-index__letter[data-letter="M"]').tap({ timeout: 8000 }); await sleep(400) }); await run('contacts part-way down')
  await must('contacts search', async () => { await top().locator('.ios-search__input').tap({ timeout: 8000 }); await sleep(500) }); await run('contacts search')
  await must('contacts search results', async () => { await top().locator('.ios-search__input').fill('an', { timeout: 8000 }); await sleep(500) }); await run('contacts search results')
  await must('contacts search with nothing found', async () => { await top().locator('.ios-search__input').fill('zzzz', { timeout: 8000 }); await sleep(500) }); await run('contacts search, nothing found')
  await must('contacts search ending', async () => { await top().locator('button[aria-label="Cancel"]').tap({ timeout: 8000 }); await sleep(500) })
  // What search finds for "vip": My VIP, the app
  await at(null, [])
  await must('search, VIP found', async () => { await page.locator('.sb-search').tap({ timeout: 8000 }); await sleep(700); await page.locator('.ph input[aria-label*="Search" i]').last().fill('vip', { timeout: 8000 }); await sleep(600); if (!(await page.locator('.ph button[data-top]').count())) throw new Error('.VIP was not found as an app') }); await run('search, VIP found')
  await page.keyboard.press('Escape'); await sleep(300); await page.keyboard.press('Escape'); await sleep(500)
  // The longest of the group chats
  await at('messages', ['c:drops']); await run('the Drops conversation')
  // A message of the visitor's own, delivered
  await at('messages', ['c:drops'])
  await must('a sent message', async () => { await top().locator('input[aria-label="iMessage"]').fill('Hello', { timeout: 8000 }); await page.keyboard.press('Enter'); await sleep(1500); if (!(await top().locator('.chat-sent').count())) throw new Error('no Delivered receipt') }); await run('a sent message')
  await at('notes', ['f:faqs']); await top().locator('button[aria-label="More"]').first().tap(); await sleep(500); await run('notes menu'); await page.keyboard.press('Escape'); await sleep(300)
  await top().locator('input[aria-label*="Search" i]').fill('drop'); await sleep(500); await run('notes search')
  await at('notes', []); await top().locator('button[aria-label="New Note"]').first().tap(); await sleep(900); await page.keyboard.type('Mine'); await run('own note')
  // Mail (since 3 Dec): its lock, a wrong password said, then the list, a conversation, and one that is for someone
  // logged in, with Log In over it (before anyone is logged in, below)
  await at('mail', []); await sleep(500); await run('mail: locked')
  await must('mail: a wrong password', async () => { await top().locator('.mlp-gate__field input').fill('not-it', { timeout: 8000 }); await page.keyboard.press('Enter'); await sleep(700) }); await run('mail: a wrong password')
  await must('mail: unlocked', async () => { await top().locator('.mlp-gate__field input').fill(require('./lib.cjs').MAIL_LOCK.password, { timeout: 8000 }); await page.keyboard.press('Enter'); await sleep(1000) }); await run('mail: the list')
  // (an exchange Mail does not have comes up as the list, so each is seen to be there first; letter9 has four emails)
  await at('mail', ['m:letter9']); await sleep(500); await must('mail: a conversation', () => top().locator('.mlp-email').nth(3).waitFor({ timeout: 8000 })); await run('mail: a conversation')
  await at('mail', ['m:letter71']); await sleep(500); await must('mail: one for someone logged in', () => top().locator('.mlp-shut__go').waitFor({ timeout: 8000 })); await run('mail: one for someone logged in')
  await at('mail', ['m:letter71'], 'login'); await sleep(700); await run('mail: log in, over it')
  await at('mail', []); await sleep(400)
  // A chair, which a visitor is shown at its MSRP and can buy (Dom, 1 Dec): checkout's tray, over its studio
  await at('workspace', ['studio']); await sleep(900)
  await must('checkout for a chair', async () => { await top().locator('.wsp-btn').tap({ timeout: 8000 }); await sleep(1000); if (!(await page.locator('.ios-tray .co-fields input').count())) throw new Error('checkout did not come up for a visitor') }); await run('checkout for a chair, nobody logged in')
  await must('that tray put away', async () => { await page.locator('.ios-sheet.ios-tray button[aria-label="Close"]').tap({ timeout: 8000 }); await sleep(700) })
  // Buying, as a visitor and then as the member the payment makes: a photograph whole, checkout's tray, the
  // receipt, the tray that asks for a number, My VIP as a sheet and as a screen, and the account's tray
  await at('store', ['p:art-1']); await sleep(600)
  await must('a photograph, whole', async () => { await top().locator('.pd-slide').first().tap({ timeout: 8000 }); await sleep(500) }); await run('artstore: a photograph whole')
  await must('the photograph put away', async () => { await top().locator('.ios-bar button[aria-label="Back to the page"]').tap({ timeout: 8000 }); await sleep(400) })
  await must('checkout', async () => { await top().locator('.pd-buy__go').tap({ timeout: 8000 }); await sleep(900) }); await run('checkout, nobody logged in')
  await must('a purchase', async () => { await page.locator('.ios-tray .co-fields input').first().fill('Axe Guest', { timeout: 8000 }); await page.locator('.ios-tray .co-fields input').nth(1).fill('axe.guest@example.com'); await page.locator('.ios-tray .co-pay .pay-apple').first().tap(); await page.waitForSelector('.ios-tray .co[data-at="done"]', { timeout: 8000 }) }); await sleep(500); await run('the receipt')
  await must('the number asked for', async () => { await page.locator('.ios-tray .ui-btn', { hasText: 'Add Phone Number' }).tap({ timeout: 8000 }); await sleep(900) }); await run('log in: a number')
  await must('that tray put away', async () => { await page.locator('.ios-sheet.ios-tray button[aria-label="Close"]').tap({ timeout: 8000 }); await sleep(700) })
  await must('checkout, logged in', async () => { await at('store', ['p:art-2']); await sleep(500); await top().locator('.pd-buy__go').tap({ timeout: 8000 }); await sleep(900) }); await run('checkout, logged in')
  await at('store', ['p:art-2'], 'vip'); await sleep(500); await run('my vip, over a store')
  await at('myvip', []); await sleep(500); await run('my vip, logged in')
  // (a member's checkout for a chair has the MSRP struck through over the VIP price)
  await at('workspace', ['studio']); await sleep(900)
  await must('checkout for a chair, logged in', async () => { await top().locator('.wsp-btn').tap({ timeout: 8000 }); await sleep(1000); if (!(await page.locator('.ios-tray .co-rows s').count())) throw new Error('no MSRP is struck through in it') }); await run('checkout for a chair, logged in: the MSRP struck over the VIP price')
  await must('that tray put away', async () => { await page.locator('.ios-sheet.ios-tray button[aria-label="Close"]').tap({ timeout: 8000 }); await sleep(700) })
  await at('myvip', [], 'login'); await sleep(600); await run('the account')
  await must('a name to change', async () => { await page.locator('.ios-tray .lt-row', { hasText: 'Name and Picture' }).tap({ timeout: 8000 }); await sleep(600) }); await run('log in: a name')
  await must('a picture to change', async () => { await page.locator('.ios-tray .lt-go').tap({ timeout: 8000 }); await sleep(900) }); await run('log in: a picture')
  await browser.close()
  console.log(`${screens} screens looked at${errors.length ? '; page errors: ' + [...new Set(errors)].slice(0, 4).join(' | ') : ''}`)
  if (!found.size) return console.log('no violations')
  for (const v of [...found.values()].sort((a, b) => (a.impact < b.impact ? -1 : 1))) {
    console.log(`\n[${v.impact}] ${v.id}: ${v.help}\n   on: ${[...new Set(v.where)].join(', ')}`)
    const seen = new Map()
    for (const n of v.nodes) { const k = n.cls + ' | ' + (n.why || '').replace(/Element has insufficient color contrast of ([\d.]+) \(foreground color: (#\w+), background color: (#\w+), font size: [\d.]+pt \((\d+(?:\.\d+)?px)\), font weight: (\w+)\)\. Expected contrast ratio of ([\d.:]+)/, '$1 ($2 on $3, $4 $5) needs $6'); if (!seen.has(k)) seen.set(k, new Set()); seen.get(k).add(n.where) }
    for (const [k, w] of seen) console.log(`   - ${k.slice(0, 200)}   [${[...w].join(',')}]`)
  }
})().catch((e) => { console.error('FAILED', e.message.split('\n').slice(0, 6).join('\n')); process.exit(1) })
