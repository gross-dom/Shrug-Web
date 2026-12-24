// Inside each iPhone app, as a phone in the hand (touch, 393x760). Prints PASS/FAIL per check.
//   node phone-apps.cjs [base url] [only: contacts|notes|vip|owners|settings|messages|write|mail]
const { chromium } = require('playwright')
const path = require('path')
const base = process.argv[2] || 'http://127.0.0.1:5173/'
const only = process.argv[3]
const out = path.join(__dirname, '..', 'audit', 'shots')
const { MAIL_LOCK, MAIL_LOCKED, pressed, fingers } = require('./lib.cjs')
;(async () => {
  const browser = await chromium.launch()
  const W = 393, H = 760
  let failed = 0
  const say = (ok, what, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? `  (${detail})` : ''}`) }
  const errors = []
  const open = async (query) => {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'])
    // (Mail's lock takes the checks' own password, never the site's, and the exchanges the checks have for someone
    // logged in: lib.cjs, MAIL_LOCK and MAIL_LOCKED)
    await ctx.addInitScript(([hash, locked]) => { window.__shrugMailLock = { hash, locked } }, [MAIL_LOCK.hash, MAIL_LOCKED])
    const page = await ctx.newPage()
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(base + '?' + query)
    await page.waitForSelector('.sb-slot[data-front] .ios-page[data-pos="top"] .ios-screen, .sb-slot[data-front] .ios-screen:not(.ios-page .ios-screen)', { timeout: 15000 })
    await page.waitForTimeout(900)
    const app = page.locator('.sb-slot[data-front]')
    // The screen on top of the app in front
    const top = app.locator('.ios-page[data-pos="top"]')
    return { ctx, page, sleep: (ms) => page.waitForTimeout(ms), app, top, st: () => page.evaluate(() => history.state?.shrug), title: () => top.evaluate((el) => { const h = el.querySelector('.ios-large, .ios-bar__name'); if (!h) return null; const sub = h.querySelector('.ios-bar__sub'); return (sub ? h.textContent.slice(0, h.textContent.length - sub.textContent.length) : h.textContent).trim() }).catch(() => null) }
  }
  const run = async (name, fn) => {
    if (only && only !== name) return
    try { await fn() } catch (e) { say(false, `${name}: the walk-through stopped`, e.message.split('\n')[0].slice(0, 160)) }
  }

  // ---- Contacts (the portfolio) ----
  await run('contacts', async () => {
    const { ctx, page, sleep, app, top, st, title } = await open('open=contacts')
    let s = await st()
    say(s.stacks.finder.length === 0 && (await title()) === 'Contacts', 'Contacts opens on its list', `[${s.stacks.finder.join()}] "${await title()}"`)
    const me = (await top.locator('.contacts-me').textContent()).replace(/\s+/g, ' ').trim()
    say(me === 'Shrug Capital, My Card' && (await top.locator('.contacts-me svg').count()) === 1, "at its head is Shrug's own card, as My Card is", me)
    // A section to a vertical, where Contacts has one to a letter
    const heads = await top.locator('.contacts-letter').allTextContents()
    say(heads.join(' | ') === 'AI | Climate and energy | Consumer | Creator | Deep tech | Enterprise | Fintech | Health | Marketplaces | Products | “Social is Hard” — Evan | Web3 | Other', 'there is a section to a vertical, in the order of their names as Contacts files everything, with Other last', heads.join(' | '))
    const rows = await top.locator('.contacts-section .contacts-row').evaluateAll((els) => els.map((el) => ({ name: el.querySelector('.contacts-row__name').textContent, logo: !!el.querySelector('.contact-face'), round: getComputedStyle(el.querySelector('.contact-face')).borderRadius === '50%', h: Math.round(el.getBoundingClientRect().height) })))
    say(rows.length === 79 && rows.every((r) => r.logo && r.round && r.h === 60) && (await top.locator('.contacts-count').textContent()) === '79 Companies', 'every company is a row 60 points tall with its own logo in a round face, and the list counts them at its foot', `${rows.length} rows, ${await top.locator('.contacts-count').textContent()}`)
    const deep = await top.locator('.contacts-section', { has: page.locator('.contacts-letter', { hasText: 'Deep tech' }) }).locator('.contacts-row__name').allTextContents()
    say(deep.join(', ') === 'Varda, Hadrian, Senra, Antares, Anduril, AMCA, Merlin Labs, Galvanick, Enigma', "inside a vertical the companies keep Shrug's order", deep.join(', '))
    const atoms = await top.locator('.contacts-row', { has: page.locator('.contacts-row__name', { hasText: /^Atoms$/ }) }).locator('.contacts-row__where').allTextContents()
    say(atoms.length === 2 && atoms.every((w) => /atoms\.co/.test(w)) && atoms[0] !== atoms[1], 'the two companies called Atoms each say which they are, by their address', atoms.join(' | '))
    // The index of letters down the edge is the verticals'
    const rail = await top.locator('.contacts-index__letter').evaluateAll((els) => els.map((el) => ({ letter: el.textContent, pressed: el.tagName === 'BUTTON', says: el.getAttribute('aria-label') })))
    say(rail.map((l) => l.letter).join('') === 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#' && rail.filter((l) => l.pressed).map((l) => l.letter).join('') === 'ACDEFHMPSW#', 'the index has every letter and #, and the ones a vertical is filed under are buttons', rail.filter((l) => l.pressed).map((l) => l.letter).join(''))
    say(rail.find((l) => l.letter === 'C').says === 'C: Climate and energy, Consumer, Creator' && rail.find((l) => l.letter === '#').says === 'Everything else: Other', 'a letter says which verticals are under it', `${rail.find((l) => l.letter === 'C').says} / ${rail.find((l) => l.letter === '#').says}`)
    // …and brings its vertical up under the bar
    const atTop = () => page.evaluate(() => { const sc = document.querySelector('.sb-slot[data-front] .ios-page[data-pos="top"] [data-scroller]'); const line = sc.getBoundingClientRect().top + parseFloat(getComputedStyle(sc).paddingTop); const all = [...sc.querySelectorAll('.contacts-section')]; const sec = all.find((x) => Math.abs(x.getBoundingClientRect().top - line) < 1.5); const stuck = [...sc.querySelectorAll('.contacts-letter')].find((h) => Math.abs(h.getBoundingClientRect().top - line) < 1.5); return { section: sec?.querySelector('.contacts-letter').textContent ?? null, stuck: stuck?.textContent ?? null } })
    const press = async (letter) => { const b = await top.locator(`.contacts-index__letter[data-letter="${letter}"]`).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(250) }
    await press('F')
    let at = await atTop()
    say(at.section === 'Fintech' && at.stuck === 'Fintech', "a letter pressed brings its vertical's heading to the top of the list, under the bar", JSON.stringify(at))
    await press('G')
    at = await atTop()
    say(at.section === 'Health', 'a letter with nothing under it brings up the next that has, as Contacts does', JSON.stringify(at))
    // (a browser that hands a tap to the nearest thing that can be pressed must not answer I as H, which is beside it)
    await press('I')
    at = await atTop()
    say(at.section === 'Marketplaces', 'and the letter after one that is a button is still its own', JSON.stringify(at))
    await press('C')
    await top.locator('[data-scroller]').evaluate((el) => (el.scrollTop += 120)); await sleep(250)
    at = await atTop()
    say(at.stuck === 'Climate and energy', "a vertical's heading stays under the bar while its companies pass", JSON.stringify(at))
    await page.screenshot({ path: path.join(out, 'apps-contacts.png') })
    // A company opens as a contact's card does: a screen pushed over the list
    await press('H')
    const before = await top.locator('[data-scroller]').evaluate((el) => Math.round(el.scrollTop))
    await top.locator('.contacts-row[data-company="Eight Sleep"]').tap(); await sleep(1100)
    s = await st()
    const card = await top.evaluate((el) => {
      const screen = el.querySelector('.ios-screen'); const face = el.querySelector('.contact-head .contact-face'); const act = el.querySelector('.contact-act')
      return { name: el.querySelector('.contact-head__name')?.textContent, face: !!face?.querySelector('img'), faceRound: face ? getComputedStyle(face).borderRadius === '50%' : false, faceWide: face ? Math.round(face.getBoundingClientRect().width) : 0, page: getComputedStyle(screen).backgroundColor, tone: screen.dataset.tone, ink: getComputedStyle(el.querySelector('.contact-head__name')).color,
        acts: [...el.querySelectorAll('.contact-act')].map((a) => `${a.tagName.toLowerCase()} ${a.textContent.trim()}${a.getAttribute('href') ? ' ' + a.getAttribute('href') + ' ' + a.target + ' ' + a.rel : ''}`), actRound: act ? getComputedStyle(act).borderRadius === '50%' && Math.round(act.getBoundingClientRect().width) === 64 : false,
        fields: [...el.querySelectorAll('.contact-field')].map((f) => `${f.querySelector('dt').textContent}: ${f.querySelector('dd').textContent}`), back: !!el.querySelector('button[aria-label="Back"]') }
    })
    say(s.stacks.finder.join() === 'co:Eight Sleep' && s.sheet === null && card.name === 'Eight Sleep' && card.face && card.faceRound && card.back, "a row opens the company's card: its logo in a round face and its name under it, with Back to the list", JSON.stringify({ stack: s.stacks.finder, name: card.name, face: card.faceWide }))
    // The card is a page in the colour of its picture, as a contact's is, with white words on it
    say(card.tone === 'dark' && card.ink === 'rgb(255, 255, 255)' && !/^rgb\((0, 0, 0|255, 255, 255|242, 242, 247)\)$/.test(card.page), 'the card is in a colour of its own, taken from the logo, with its words in white', `${card.page} ${card.ink}`)
    say(card.acts.length === 3 && /^a Website, opens in a new tab https?:\/\/(www\.)?eightsleep\.com\/? _blank noopener$/.test(card.acts[0]) && card.acts[1] === 'button Matteo Franceschetti in Testimonials' && card.acts[2] === 'button Share' && card.actRound, 'what can be done from it, on round buttons: its website, in a tab of its own, what its founder said, and passing it on', card.acts.join(' | '))
    say(card.fields.length === 4 && /^website: eightsleep\.com, opens in a new tab$/.test(card.fields[0]) && card.fields[1] === 'vertical: Health' && /^about: .{10,}/.test(card.fields[2]) && card.fields[3] === 'in testimonials: Matteo Franceschetti', 'and what it knows: the site, the vertical, what the company does, and who speaks for it in the conversation', card.fields.join(' | '))
    await page.screenshot({ path: path.join(out, 'apps-company.png') })
    await page.goBack(); await sleep(900)
    s = await st()
    say(s.stacks.finder.length === 0 && (await top.locator('[data-scroller]').evaluate((el) => Math.round(el.scrollTop))) === before, "the browser's back returns to the list, where it was")
    // Shrug's own card
    await top.locator('[data-scroller]').evaluate((el) => (el.scrollTop = 0)); await sleep(200)
    await top.locator('.contacts-me').tap(); await sleep(1100)
    s = await st()
    const mine = await top.evaluate((el) => ({ name: el.querySelector('.contact-head__name')?.textContent, fields: [...el.querySelectorAll('.contact-field')].map((f) => `${f.querySelector('dt').textContent}: ${f.querySelector('dd').textContent}`), acts: [...el.querySelectorAll('.contact-act')].map((a) => a.textContent.trim()) }))
    say(s.stacks.finder.join() === 'me' && mine.name === 'Shrug Capital' && mine.fields.some((f) => /^started: 2017$/.test(f)) && mine.fields.some((f) => /^partners: /.test(f)) && mine.fields.some((f) => /^portfolio: 79 companies in 13 verticals$/.test(f)) && mine.acts.join() === 'One-pager,Share', "My Card is Shrug's: who it is, as About Shrug says it on the desktop, and the one-pager (the phone's own app: nothing opens a tab)", mine.fields.map((f) => f.slice(0, 26)).join(' | '))
    await top.locator('button[aria-label="Back"]').first().tap(); await sleep(900)
    // Search, at the foot of the list (the list is part-way down it when the search begins)
    const scrolledTo = (y) => top.locator('[data-scroller]').evaluate((el, y) => { if (y !== null) el.scrollTop = y; return Math.round(el.scrollTop) }, y)
    await scrolledTo(1400); await sleep(250)
    await top.locator('.ios-search__input').tap(); await sleep(300)
    await page.keyboard.type('space'); await sleep(500)
    const found = await top.locator('.contacts-row').evaluateAll((els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()))
    say(found.length > 0 && found.length < 79 && found.some((t) => /^Varda, Deep tech$/.test(t)) && (await top.locator('.contacts-index').count()) === 0 && (await top.locator('.contacts-me').count()) === 0, 'search finds a company by what it does, says which vertical it is in, and the index gives way', found.join(' | ').slice(0, 120))
    say((await scrolledTo(null)) === 0, 'what it finds begins at its top', String(await scrolledTo(null)))
    await top.locator('button[aria-label="Cancel"]').tap(); await sleep(500)
    say((await top.locator('.contacts-row').count()) === 79 && (await top.locator('.contacts-index').count()) === 1 && (await top.locator('.ios-search__input').inputValue()) === '', 'Cancel brings the whole list back')
    say((await scrolledTo(null)) === 1400, 'where it was when the search began', String(await scrolledTo(null)))
    const left = await app.evaluate((el) => ({ tabs: el.querySelectorAll('.ios-tabs, [role="tablist"]').length, cards: el.querySelectorAll('.wallet-card, .wallet-slot').length }))
    say(left.tabs === 0 && left.cards === 0, 'the list is all there is: no tabs, and nothing of the Wallet', JSON.stringify(left))
    // The way out: Back, in the corner where Contacts has one
    const way = top.locator('.ios-bar__side:not(.ios-bar__side--end) button')
    say((await way.count()) === 1 && (await way.getAttribute('aria-label')) === 'Home Screen', 'the list has Back in its corner, named for where it leads', await way.getAttribute('aria-label').catch(() => 'none'))
    await way.tap(); await sleep(900)
    say((await st()).app === null, 'which is the Home Screen')
    await ctx.close()
  })

  // ---- Notes (the FAQs) ----
  await run('notes', async () => {
    const { ctx, page, sleep, app, top, st, title } = await open('open=faqs')
    let s = await st()
    say(s.stacks.notes.join() === 'f:faqs' && (await title()) === 'FAQs', 'Notes opens inside the FAQs folder', `${s.stacks.notes.join()} "${await title()}"`)
    const text = await top.innerText()
    // (Dom's about Shrug.VIP, of 2 Dec, in his order: tests/checks/faqs-words.cjs has them as he wrote them.
    // Nine of his ten: the one about points went with points on 1 Dec)
    const questions = require('./faqs-words.cjs').FAQS.map((faq) => faq.question)
    const listed = await top.locator('.notes-row .ios-cell__title').allTextContents()
    say(questions.length === 9 && listed.join(' | ') === questions.join(' | ') && questions.every((q) => text.includes(q)) && /\b9 Notes/.test(text) && !/points?\b/i.test(listed.join(' ')), 'the nine questions are listed, Dom’s about Shrug.VIP in his order with none of them about points, and counted under the title', listed.join(' | '))
    say(/Today/.test(text) && /Previous 7 Days/.test(text), 'grouped by when they were edited, as Notes groups them')
    const heading = await top.locator('.notes-group__header').first().evaluate((el) => { const cs = getComputedStyle(el); return `${cs.fontSize}/${cs.lineHeight} ${cs.fontWeight}` })
    say(heading === '20px/25px 700', 'under headings set in 20 points, as Notes sets them', heading)
    await page.screenshot({ path: path.join(out, 'apps-notes.png') })
    await top.getByText('Where do the products come from?').first().tap(); await sleep(1000)
    s = await st()
    say(s.stacks.notes.join() === 'f:faqs,n:3', 'a question opens as a note', s.stacks.notes.join())
    // (the dates the questions are filed under are dressing: a question's page shows none, as Notes shows none at rest)
    const page4 = await top.evaluate((el) => { const t = el.querySelector('.notes-note__title').getBoundingClientRect(); const b = el.querySelector('.notes-note__body').getBoundingClientRect(); const back = el.querySelector('.ios-bar button').getBoundingClientRect(); return { date: el.querySelectorAll('.notes-note__date').length, title: Math.round(t.left), body: Math.round(b.left), right: Math.round(innerWidth - b.right), under: Math.round(t.top - back.bottom) } })
    say(page4.date === 0 && (await top.getByText(/ at \d+:\d\d/).count()) === 0, 'with no date over its title', JSON.stringify(page4))
    say(page4.title === 26 && page4.body === 26 && page4.right === 26 && page4.under >= 8, 'its words 26 points in from either edge, and clear of the bar', JSON.stringify(page4))
    await page.screenshot({ path: path.join(out, 'apps-note.png') })
    await top.locator('button[aria-label="Back"]').first().tap(); await sleep(900)
    say((await st()).stacks.notes.join() === 'f:faqs', 'Back returns to the list')
    await top.locator('input[aria-label*="Search" i]').fill('fit together'); await sleep(600)
    const found = await top.innerText()
    say(found.includes('How do Shrug and VIP fit together?') && !found.includes('What is Shrug.VIP?') && (await top.locator('.notes-row').count()) === 1, 'search narrows the list')
    // What is typed is compared as a reader would compare it: a plain mark finds a curled one, whatever the capitals
    // ("you're" is in two of Dom's answers, set "you’re", and twice in the second of them)
    await top.locator('input[aria-label*="Search" i]').fill("YOU'RE"); await sleep(600)
    const plain = await top.evaluate((el) => ({ rows: [...el.querySelectorAll('.notes-row .ios-cell__title')].map((r) => r.textContent), marked: el.querySelector('.notes-hit')?.textContent ?? null }))
    say(plain.rows.join(' | ') === 'Who’s it for? | How will I know when something new drops?' && plain.marked === 'you’re', 'a plain apostrophe finds the curled one the notes are set with, and capitals make no difference', JSON.stringify(plain))
    // Opened from what was found, the note shows where (marked by the browser itself, where it can do that)
    await top.locator('.notes-row', { hasText: 'Who’s it for?' }).tap(); await sleep(1100)
    const hits = await page.evaluate(() => { if (!globalThis.CSS?.highlights) return 'cannot'; const marks = CSS.highlights.get('notes-hit'); return marks ? [...marks].map((r) => r.toString()) : [] })
    say((await st()).stacks.notes.join() === 'f:faqs,n:1' && (hits === 'cannot' || (hits.length === 2 && hits.every((h) => h === 'you’re'))), 'and a note opened from what was found has every place it was found in marked', JSON.stringify(hits))
    await top.locator('button[aria-label="Back"]').first().tap(); await sleep(900)
    await top.locator('input[aria-label*="Search" i]').fill(''); await sleep(400)
    await top.locator('button[aria-label="Back"]').first().tap(); await sleep(900)
    s = await st()
    say(s.stacks.notes.length === 0 && (await title()) === 'Folders', 'Back again leads out to Folders', `"${await title()}"`)
    await page.screenshot({ path: path.join(out, 'apps-folders.png') })
    // A note of the visitor's own
    await top.locator('button[aria-label="New Note"]').first().tap(); await sleep(1100)
    s = await st()
    say(s.stacks.notes.length === 2 && s.stacks.notes[0] === 'f:notes' && s.stacks.notes[1].startsWith('u:'), 'New Note starts a note in the Notes folder', s.stacks.notes.join())
    await page.keyboard.type('A note of my own'); await sleep(300)
    say((await page.locator('.sb-slot[data-front] .ios-page[data-pos="top"] .notes-note__date', { hasText: / at \d+:\d\d/ }).count()) === 1, 'which has when it was last touched over its title, as the questions do not')
    await page.screenshot({ path: path.join(out, 'apps-own-note.png') })
    await page.locator('.sb-slot[data-front] .ios-page[data-pos="top"] button[aria-label="Done"]').first().tap().catch(() => {}); await sleep(500)
    await page.locator('.sb-slot[data-front] .ios-page[data-pos="top"] button[aria-label="Back"]').first().tap(); await sleep(900)
    const mine = await page.locator('.sb-slot[data-front] .ios-page[data-pos="top"]').innerText()
    say(mine.includes('A note of my own') && /1 Note\b/.test(mine), 'and it is kept in that folder', mine.replace(/\s+/g, ' ').slice(0, 80))
    await ctx.close()
  })

  // ---- VIP: My VIP is an app of the phone's now (27 Nov), and an address that names it arrives in it. The old
  // VIP app's other name (`photos`) still names nothing ----
  await run('vip', async () => {
    const fresh = async (tail) => {
      const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
      const page = await ctx.newPage()
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
      page.on('pageerror', (e) => errors.push(String(e)))
      await page.goto(base + tail); await page.waitForTimeout(2200)
      return { ctx, page, sleep: (ms) => page.waitForTimeout(ms) }
    }
    const where = (page) => page.evaluate(() => ({ locked: !!document.querySelector('.sb-lock:not([data-leaving])'), app: history.state?.shrug?.app ?? null, front: document.querySelector('.sb-slot[data-front]')?.getAttribute('data-app') ?? null, slots: [...document.querySelectorAll('.sb-slot')].map((el) => el.dataset.app).join(), address: location.search + location.hash }))
    // An address that asks for .VIP arrives in it, the phone open, and is written the one way. (.VIP has addresses
    // inside it since 3 Dec, when it became an app with a checkout and things' pages in it: `at=cart`, `at=settings`,
    // `at=<thing>`. A part of its front, `at=own`, is its front; what is not a thing of the store's, `at=billboards`,
    // is told so on a page with the way back, as a store tells it, and was dropped from the address until then)
    for (const tail of ['?open=vip', '?OPEN=VIP&at=own', '#vip']) {
      const { ctx, page } = await fresh(tail)
      const at = await where(page)
      say(!at.locked && at.app === 'myvip' && at.front === 'myvip' && at.slots === 'myvip' && at.address === '?open=vip', `${tail} opens .VIP, the phone’s own app, and the address says only that`, JSON.stringify(at))
      await ctx.close()
    }
    {
      const { ctx, page } = await fresh('?open=vip&at=billboards')
      await page.waitForTimeout(1200)
      const at = await where(page)
      const told = await page.evaluate(() => { const el = document.querySelector('.sb-slot[data-front][data-app="myvip"] .ios-page[data-pos="top"]'); return { says: el?.querySelector('.st-none')?.textContent ?? null, back: el?.querySelector('.ios-bar button')?.getAttribute('aria-label') ?? null } })
      await page.locator('.sb-slot[data-front][data-app="myvip"] .ios-page[data-pos="top"] .ios-bar button').first().tap(); await page.waitForTimeout(900)
      const after = await where(page)
      say(!at.locked && at.app === 'myvip' && told.says === 'That is not in the store just now.' && told.back === '.VIP' && after.app === 'myvip' && after.address === '?open=vip', '?open=vip&at=billboards, which names nothing the store has, opens .VIP on a page that says so, with the way back to .VIP’s front', JSON.stringify({ at, told, after }))
      await ctx.close()
    }
    // The old app's other name (an old link) asks for nothing the phone has: the visit begins as any visit
    // does, on the Lock Screen
    {
      const { ctx, page } = await fresh('?open=photos')
      const at = await where(page)
      say(at.locked && at.app === null && at.front === null && at.slots === '', '?open=photos opens no app: the phone is on its Lock Screen, as on any visit', JSON.stringify(at))
      await ctx.close()
    }
    // Named with an app the phone has, that app is what opens
    {
      const { ctx, page } = await fresh('?open=vip,faqs')
      const at = await where(page)
      say(!at.locked && at.front === 'notes' && at.slots === 'notes' && at.address === '?open=faqs', '?open=vip,faqs opens Notes, and the address says only that', JSON.stringify(at))
      await ctx.close()
    }
    {
      const { ctx, page, sleep } = await fresh('?open=photos')
      await page.keyboard.press('Enter'); await sleep(1100)
      let at = await where(page)
      say(!at.locked && at.app === null && at.address === '', 'opened, it is the Home Screen, and the address has let go of the word', JSON.stringify(at))
      // A step in the browser's history that names the app (one written by the site as it was, in a tab left open)
      await page.evaluate(() => { const state = { shrug: { app: 'photos', stacks: { photos: ['m:0'] }, sheet: null }, n: (history.state?.n ?? 0) + 1 }; history.pushState(state, ''); window.dispatchEvent(new PopStateEvent('popstate', { state })) })
      await sleep(900)
      at = await page.evaluate(() => ({ front: document.querySelector('.sb-slot[data-front]')?.getAttribute('data-app') ?? null, slots: document.querySelectorAll('.sb-slot').length, home: !!document.querySelector('.sb-home:not([inert])'), title: document.title }))
      say(at.front === null && at.slots === 0 && at.home && at.title === 'Shrug', 'a step in history that names the old VIP app is the Home Screen: there is no such app to show', JSON.stringify(at))
      // The App Switcher has nothing of it, and search offers the apps of the Dock and the first page, and the one
      // that has no icon there (Updates); Notes is a press away in the Dock and the second page's five a swipe away,
      // and all are found by name (Dom, 3 Dec: the Dock and the row of four are his). The two stores among them go by
      // their new names (Dom, 30 Nov: ArtStore is Own, Books is Read)
      await page.locator('.sb-search').tap(); await sleep(800)
      const offered = await page.locator('.ph .spot-apps .spot-app__name').allTextContents()
      const rows = await page.locator('.ph .spot-apps .spot-app').evaluateAll((els) => new Set(els.map((el) => Math.round(el.getBoundingClientRect().top))).size)
      say(offered.join(' | ') === 'Messages | WS | .VIP | Read | Write | Own | One-pager | Updates' && rows === 2, 'search suggests eight apps in two rows (Dom, 30 Nov: "2 rows of apps is fine"): the Dock\'s but Notes, the row of four, and Updates, which has no icon', JSON.stringify({ offered, rows }))
      await ctx.close()
    }
  })

  // (Case Studies, the terminal, was an app here until 3 Dec: Dom, "Remove the Case Studies app". That it is gone
  // from the phone, and where an address that names it lands, is held by phone-shell.cjs, Q)

  // ---- WS's Notable Owners: the document itself (Dom, 3 Dec: "Notable Owners should load the PDF in a new window") ----
  await run('owners', async () => {
    const { ctx, page, sleep, top, st } = await open('open=workspace')
    const DECK = require('../../src/data/notable-owners.json')
    const pages = DECK.pages.filter((pg) => !(DECK.leftOut ?? []).includes(pg.n)).length
    await top.locator('.wsp-chip', { hasText: 'Notable Owners' }).tap(); await sleep(1200)
    const seen = () => top.evaluate((el) => ({ title: el.querySelector('.ios-bar__heading')?.textContent ?? el.querySelector('h2')?.textContent, sub: el.querySelector('.ios-bar__sub')?.textContent ?? null, pages: el.querySelectorAll('.pp-page').length, back: el.querySelector('.ios-bar__side button')?.getAttribute('aria-label'), cards: el.querySelectorAll('.wsp-card').length, fetched: [...el.querySelectorAll('.pp-page img')].filter((i) => i.currentSrc || i.getAttribute('src')).length }))
    let d = await seen()
    let s = await st()
    say(s.app === 'workspace' && s.stacks.workspace.join() === 'owners' && d.title === 'Notable Owners' && d.pages === pages && d.cards === 0, `Notable Owners, pressed on WS's first screen, brings the document itself up in front, every page of it (${pages}), as a screen of its own over WS: no cards`, JSON.stringify(d))
    say(d.sub === `Page 1 of ${pages}` && d.back === 'WS', 'its bar says which page is showing, and its way back is to WS', JSON.stringify(d))
    say(d.fetched > 0 && d.fetched < pages, 'its pages are fetched as they come into view, not all at once', `${d.fetched} of ${pages}`)
    await top.locator('.pp-main').evaluate((el) => (el.scrollTop = el.scrollHeight / 2)); await sleep(700)
    d = await seen()
    say(/^Page (3[0-9]|[2-4][0-9]) of /.test(d.sub ?? ''), 'scrolled half way down, it says so', d.sub)
    await top.locator('.ios-bar button[aria-label="WS"]').tap(); await sleep(1000)
    s = await st()
    say(s.stacks.workspace.length === 0 && (await top.locator('.wsp-first, .wsp-slabs').count()) >= 1, 'Back is WS, as it was', JSON.stringify(s.stacks.workspace))
    // the line under a color that names two owners leads to the same place, with the way back to that color
    await top.locator('.wsp-slab').first().tap(); await sleep(1600)
    const color = await top.evaluate((el) => el.querySelector('h2')?.textContent ?? '')
    const line = top.locator('.wsp-owners')
    if (await line.count()) {
      await line.tap(); await sleep(1200)
      d = await seen()
      s = await st()
      say(s.stacks.workspace.join() === 'studio,owners' && d.title === 'Notable Owners' && d.pages === pages && d.back === color, 'the line under a color that names two owners opens the same document, with the way back to that color', JSON.stringify({ stack: s.stacks.workspace, back: d.back, color }))
      await page.screenshot({ path: path.join(out, 'apps-owners.png') })
    } else say(false, 'no line naming owners under the first color')
    await ctx.close()
  })

  // ---- Write: Pages for iPhone (Dom, 3 Dec: Write is in the row of four) ----
  await run('write', async () => {
    const { ctx, page, sleep, top, st, title } = await open('open=write')
    const ESSAY = 'tech-cultural-infrastructure'
    let s = await st()
    const files = await top.locator('.wrp-file').evaluateAll((els) => els.map((el) => ({ file: el.dataset.file, name: el.querySelector('.wrp-file__name')?.textContent, date: el.querySelector('.wrp-file__date')?.textContent, said: [...el.children].filter((c) => c.getAttribute('aria-hidden') !== 'true').map((c) => c.textContent).join('').replace(/\s+/g, ' ').trim(), page: el.querySelector('.wrp-thumb__page')?.textContent ?? '', hidden: el.querySelector('.wrp-thumb')?.getAttribute('aria-hidden'), w: el.querySelector('.wrp-thumb').getBoundingClientRect().width, h: el.querySelector('.wrp-thumb').getBoundingClientRect().height })))
    say(s.stacks.write.length === 0 && (await title()) === 'Write' && files.length >= 1 && files[0].file === `essay:${ESSAY}`, "Write opens on its documents, Shrug's essays, the desk's first first", JSON.stringify(files.map((f) => f.file)))
    const f = files[0] ?? {}
    say(f.name === 'Tech Cultural Infrastructure' && f.date === 'Aug 14, 2026' && /^Tech Cultural Infrastructure, by Niv, Aug 14, 2026$/.test(f.said), 'each is named, with its day under its name, and is read as its name, who wrote it and its day', JSON.stringify({ name: f.name, date: f.date, said: f.said }))
    say(/^Tech Cultural Infrastructure\s*The physical identity layer tech never built\./.test(f.page) && f.hidden === 'true' && Math.abs(f.h / f.w - 792 / 612) < 0.02, 'over its name is its first page, small, a US Letter page with the head of the essay on it (a picture of it, not read out)', `${f.w.toFixed(0)}x${f.h.toFixed(0)} "${f.page.slice(0, 60)}"`)
    await top.locator(`.wrp-file[data-file="essay:${ESSAY}"]`).tap(); await sleep(900)
    s = await st()
    const read = await top.evaluate((el) => ({ h: el.querySelector('.ios-large')?.textContent, sub: el.querySelector('.wrp-subtitle')?.textContent, by: el.querySelector('.wrp-byline')?.textContent, parts: [...el.querySelectorAll('h3')].map((h) => h.textContent), sections: el.querySelectorAll('h4').length, paras: el.querySelectorAll('.wrp-body').length, pics: el.querySelectorAll('.wrp-picture img').length, alts: [...el.querySelectorAll('.wrp-picture img')].every((i) => i.alt.length > 10), quotes: el.querySelectorAll('blockquote').length, back: el.querySelector('.ios-bar__side button')?.getAttribute('aria-label'), editable: el.querySelectorAll('[contenteditable], input, textarea').length, wide: el.querySelector('.wrp-essay').getBoundingClientRect().width, size: parseFloat(getComputedStyle(el.querySelector('.wrp-body')).fontSize), keyboard: el.querySelector('[data-scroller]').tabIndex }))
    const ESSAYS = (() => { const src = require('fs').readFileSync(path.join(__dirname, '..', '..', 'src', 'data', 'manifesto.ts'), 'utf8'); return { paras: (src.match(/kind: 'paragraph'/g) ?? []).length, pics: (src.match(/kind: 'picture'/g) ?? []).length, quotes: (src.match(/kind: 'quote'/g) ?? []).length, parts: (src.match(/kind: 'heading'/g) ?? []).length, sections: (src.match(/kind: 'subheading'/g) ?? []).length } })()
    say(s.stacks.write.join() === `e:${ESSAY}` && read.h === 'Tech Cultural Infrastructure' && read.sub === 'The physical identity layer tech never built.' && read.by === 'by Niv · Aug 14, 2026', 'pressed, the essay opens to read over the list, its title the screen\'s, its line and who wrote it and when under it', JSON.stringify({ stack: s.stacks.write, h: read.h, by: read.by }))
    say(read.paras === ESSAYS.paras && read.pics === ESSAYS.pics && read.quotes === ESSAYS.quotes && read.parts.length === ESSAYS.parts && read.sections === ESSAYS.sections && read.alts, 'every paragraph, picture (each with its words for who cannot see it), pulled quotation, part and section of the essay is there, as the desk has them', JSON.stringify({ read, ESSAYS }))
    say(read.parts[0] === 'PART I: The Gap', "a part's small line over its heading is read with it", read.parts[0])
    say(read.wide >= 393 - 2 && read.size >= 16 && read.editable === 0 && read.keyboard === 0, 'its words run the width of the screen at a size a phone is read at, nothing on it pretends to be written in, and the page takes the keyboard to be scrolled', JSON.stringify({ wide: read.wide, size: read.size, editable: read.editable }))
    say(read.back === 'Write', 'its way back is to Write', read.back)
    // as it is read, its title goes up into the bar
    await top.locator('[data-scroller]').evaluate((el) => (el.scrollTop = 1200)); await sleep(500)
    say((await top.evaluate((el) => el.closest('.ios-screen, .ios-page').querySelector('.ios-screen')?.hasAttribute('data-folded'))) === true, 'scrolled, its title is the bar\'s')
    await page.screenshot({ path: path.join(out, 'apps-write.png') })
    // the address names the essay, and one opened with it lands there, over the list
    const address = await page.evaluate(() => location.search)
    say(new URLSearchParams(address).get('open') === 'write' && new URLSearchParams(address).get('at') === ESSAY, 'the address names the essay open', address)
    await top.locator('.ios-bar button[aria-label="Write"]').tap(); await sleep(800)
    s = await st()
    say(s.stacks.write.length === 0 && (await title()) === 'Write' && new URLSearchParams(await page.evaluate(() => location.search)).get('at') === null, 'Back is the list, and the address names Write alone', JSON.stringify(s.stacks.write))
    await ctx.close()
    const again = await open(`open=write&at=${ESSAY}`)
    s = await again.st()
    say(s.app === 'write' && s.stacks.write.join() === `e:${ESSAY}` && (await again.top.locator('.ios-large').textContent()) === 'Tech Cultural Infrastructure', 'an address that names an essay opens it on the phone, over the list', JSON.stringify(s.stacks.write))
    await again.top.locator('.ios-bar button[aria-label="Write"]').tap(); await again.sleep(800)
    say((await again.st()).stacks.write.length === 0, '…and Back from it is the list of them')
    await again.ctx.close()
    const none = await open('open=write&at=no-such-essay')
    s = await none.st()
    say(s.app === 'write' && s.stacks.write.length === 0, 'an address naming an essay there is none of opens the list', JSON.stringify(s.stacks.write))
    await none.ctx.close()
  })

  // ---- Mail: behind its lock, then as the iPhone's Mail shows mail (Dom, 3 Dec: Mail is on the second page) ----
  await run('mail', async () => {
    const { ctx, page, sleep, app, top, st, title } = await open('open=mail')
    // The emails as the site has them (src/data/mail-letters.ts, a list and nothing else), and in the order All has them
    const LETTERS = new Function(require('fs').readFileSync(path.join(__dirname, '..', '..', 'src', 'data', 'mail-letters.ts'), 'utf8').replace(/^import type .*$/m, '').replace('export const LETTERS: Exchange[] =', 'return'))()
    const letter = (id) => LETTERS.find((x) => x.id === id)
    const newest = [...LETTERS].sort((a, b) => b.date.localeCompare(a.date)).map((x) => x.id)
    const shelf = (name) => newest.filter((id) => letter(id).shelf === name)
    // (what would give Mail away behind its lock: a subject, or a first line. The shortest, "brian", are words anything may have)
    const telling = LETTERS.flatMap((x) => [x.subject, x.first]).filter((words) => words.length > 15)
    const field = app.locator('.mlp-gate__field input')
    const gate = () => app.evaluate((el, telling) => ({ heading: el.querySelector('h2')?.textContent, field: !!el.querySelector('.mlp-gate__field input'), type: el.querySelector('.mlp-gate__field input')?.type, focused: document.activeElement === el.querySelector('.mlp-gate__field input'), value: el.querySelector('.mlp-gate__field input')?.value, said: el.querySelector('.mlp-gate__said')?.textContent, rows: document.querySelectorAll('.mlp-row').length, words: telling.some((words) => document.querySelector('.ph').textContent.includes(words)) }), telling)
    let g = await gate()
    say(g.heading === 'Mail is locked' && g.field && g.type === 'password' && g.rows === 0 && !g.words, 'Mail opens on its lock, one field for the password, and nothing of the mail is on the page', JSON.stringify(g))
    say(g.focused, 'the field has the keyboard as the lock comes up (as an iPhone app asks for a passcode, the keyboard is up)', JSON.stringify(g))
    await field.fill('not-it'); await page.keyboard.press('Enter'); await sleep(700)
    g = await gate()
    say(g.said === 'That password isn’t right.' && g.value === '' && g.focused && g.rows === 0, 'a wrong password is said to be wrong in one line, the field emptied with the keyboard still in it, and Mail stays locked', JSON.stringify(g))
    await field.fill(MAIL_LOCK.password); await page.keyboard.press('Enter'); await sleep(1000)
    const list = () => top.evaluate((el) => ({ tabs: [...el.querySelectorAll('.mlp-seg [role="tab"]')].map((t) => t.textContent.replace(', ', ' ')), on: el.querySelector('.mlp-seg [aria-selected="true"]')?.textContent.replace(/, \d+$/, ''), rows: [...el.querySelectorAll('.mlp-row')].map((r) => ({ id: r.dataset.exchange, shut: r.hasAttribute('data-shut'), first: r.querySelector('.mlp-row__first')?.textContent ?? '', said: r.textContent })) }))
    let l = await list()
    say(l.tabs.join(' | ') === 'All 46 | Niv’s Emails 7 | Hall of Fame 39' && l.on === 'All', 'the right one opens the list: the three splits, as the desk has them, with their counts, as a segmented control; All is the one it is on', l.tabs.join(' | '))
    say(l.rows.length === 46 && l.rows[0].id === 'letter71' && l.rows.map((r) => r.id).join() === newest.join(), 'All lists the forty-six, newest first', `${l.rows.length}: ${l.rows.slice(0, 3).map((r) => r.id).join(', ')}`)
    const segs = await pressed(page, '.mlp-seg [role="tab"]')
    const seg = await top.locator('.mlp-seg [role="tab"][data-on]').evaluate((el) => getComputedStyle(el, '::before').height)
    say(segs.length === 3 && fingers(segs) && seg === '32px', 'each split takes a press 44 tall, though its pane is drawn 32', JSON.stringify({ segs, seg }))
    const shut = l.rows.filter((r) => r.shut)
    say(shut.map((r) => r.id).join() === MAIL_LOCKED.join() && shut.every((r) => r.first === `${letter(r.id).topic.toLowerCase()}Log in to read` && r.said.includes(letter(r.id).from) && r.said.includes(letter(r.id).subject) && !r.said.includes(letter(r.id).first) && /Locked/.test(r.said)) && l.rows.filter((r) => !r.shut).every((r) => r.first === `${letter(r.id).topic.toLowerCase()}${letter(r.id).first}`), 'the desk\'s rule holds: to someone not logged in, the exchanges kept for someone who is are a row with a lock, who, the subject and what it is about and no more, said as locked; the rest have their first line', `${shut.length} locked`)
    await top.locator('.mlp-seg [role="tab"]', { hasText: 'Niv’s Emails' }).tap(); await sleep(400)
    l = await list()
    say(l.on === 'Niv’s Emails' && l.rows.length === 7 && l.rows.map((r) => r.id).join() === shelf('niv').join() && new URLSearchParams(await page.evaluate(() => location.search)).get('at') === 'nivs-emails', 'a split pressed is the one the list is on, and the address says it, as the desk\'s does', `${l.on} ${await page.evaluate(() => location.search)}`)
    await top.locator('.mlp-seg [role="tab"]', { hasText: 'Hall of Fame' }).tap(); await sleep(400)
    l = await list()
    say(l.on === 'Hall of Fame' && l.rows.length === 39 && l.rows.map((r) => r.id).join() === shelf('fame').join() && (await top.locator('.ios-empty').count()) === 0, 'Hall of Fame has its thirty-nine, newest first, and none of Niv’s', `${l.on} ${l.rows.length}`)
    await top.locator('.mlp-seg [role="tab"]', { hasText: /^All/ }).tap(); await sleep(400)
    // a conversation, opened to read
    const row = await top.locator('.mlp-row[data-exchange="letter9"]').evaluate((el) => ({ from: el.querySelector('.mlp-row__from')?.textContent, day: el.querySelector('.mlp-row__day')?.textContent, topic: el.querySelector('.mlp-chip.mlp-chip--topic')?.textContent }))
    await top.locator('.mlp-row[data-exchange="letter9"]').tap(); await sleep(900)
    let s = await st()
    const read = await top.evaluate((el) => ({ h: el.querySelector('h2')?.textContent, emails: el.querySelectorAll('.mlp-email').length, who: [...el.querySelectorAll('.mlp-email b')].map((b) => b.textContent), when: [...el.querySelectorAll('.mlp-email time')].map((t) => t.textContent), back: el.querySelector('.ios-bar__side button')?.getAttribute('aria-label'), tools: [...el.querySelectorAll('.ios-foot button')].map((b) => b.getAttribute('aria-label')) }))
    say(row.from === 'Mark Zuckerberg' && row.day === 'Oct 31, 2013' && row.topic === 'deals', 'a row says who it is from, its day (with its year, where that is not this one) and, on its tag, what it is about', JSON.stringify(row))
    say(s.stacks.mail.join() === 'm:letter9' && read.h === 'Snapchat offer · Excerpt' && read.emails === 4 && read.who.join(' | ') === 'Mark Zuckerberg | David Ebersman | Chris Cox | Mark Zuckerberg' && read.when.join(' | ') === 'October 31, 2013 | 6:35 AM | 8:22 AM | 8:33 AM', 'a row pressed opens its conversation over the list: its subject, and its four emails, oldest first, each with when it was sent as written', JSON.stringify(read))
    say(read.back === 'Mail' && read.tools.join(' | ') === 'Mark Done | Star | Mark Unread | Share Conversation', 'its way back is to Mail, and at its foot is what is the visitor\'s to do with it, as on the desk: Done, Star, Unread, Share', JSON.stringify(read))
    say(new URLSearchParams(await page.evaluate(() => location.search)).get('at') === 'letter9', 'the address names the conversation open')
    await page.screenshot({ path: path.join(out, 'apps-mail.png') })
    await top.locator('.ios-foot button[aria-label="Star"]').tap(); await sleep(300)
    await top.locator('.ios-foot button[aria-label="Mark Done"]').tap(); await sleep(300)
    await top.locator('.ios-bar button[aria-label="Mail"]').tap(); await sleep(800)
    l = await list()
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('shrug:mail.v1') ?? '{}'))
    say(l.rows.length === 45 && !l.rows.some((r) => r.id === 'letter9') && l.tabs.some((t) => /^Starred 1$/.test(t)) && kept.done?.includes('letter9') && kept.starred?.includes('letter9'), 'starred and marked done, it leaves the inbox, Starred is beside the splits, and both are kept in this browser, as the desk keeps them', JSON.stringify({ tabs: l.tabs, kept }))
    await top.locator('.ios-bar button[aria-label="More"]').tap(); await sleep(400)
    await page.locator('[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]', { hasText: 'Done (1)' }).first().tap(); await sleep(500)
    l = await list()
    say((await title()) === 'Done' && l.rows.map((r) => r.id).join() === 'letter9', 'Done is gone to from the More menu, and has it', `${await title()} ${l.rows.map((r) => r.id)}`)
    await top.locator('.mlp-row[data-exchange="letter9"]').tap(); await sleep(800)
    await top.locator('.ios-foot button[aria-label="Mark Not Done"]').tap(); await sleep(300)
    // (Done has nothing left in it: the way back is to Mail's inbox)
    say((await top.locator('.ios-bar__side button').first().getAttribute('aria-label')) === 'Mail', 'with the last of Done back in the inbox, the way back is to Mail')
    await top.locator('.ios-bar__side button').first().tap(); await sleep(800)
    l = await list()
    say((await title()) === 'Mail' && l.on === 'All' && l.rows.length === 46 && l.rows.some((r) => r.id === 'letter9'), 'marked not done, it is back in the inbox, and with nothing left in Done the list is the inbox again', `${await title()} ${l.on} ${l.rows.length}`)
    // one that is for someone logged in: asked for, Log In comes up over it, and nothing of it is shown
    await top.locator('.mlp-row[data-exchange="letter71"]').tap(); await sleep(1000)
    s = await st()
    const kept1 = await top.evaluate((el, first) => ({ go: el.querySelector('.mlp-shut__go')?.textContent, emails: el.querySelectorAll('.mlp-email').length, words: el.textContent.includes(first) }), letter('letter71').emails[0].body[0])
    say(s.stacks.mail.join() === 'm:letter71' && s.sheet === 'login' && kept1.go === 'Log In to Read' && kept1.emails === 0 && !kept1.words, 'one kept for someone logged in, opened by someone who is not, asks them to log in, and shows none of what it says', JSON.stringify({ stack: s.stacks.mail, sheet: s.sheet, ...kept1 }))
    await ctx.close()
    // an address that names a conversation: the lock first (being let in is for the page's life), then the conversation
    const again = await open('open=mail&at=letter73')
    say((await again.app.locator('.mlp-gate__field input').count()) === 1 && (await again.app.locator('.mlp-email').count()) === 0, 'a new visit asks again: an address that names a conversation comes to the lock first')
    await again.app.locator('.mlp-gate__field input').fill(MAIL_LOCK.password); await again.page.keyboard.press('Enter'); await again.sleep(1000)
    s = await again.st()
    say(s.stacks.mail.join() === 'm:letter73' && (await again.top.locator('h2').textContent()) === 'An Opal for Ashton · Excerpt', '…and once it is opened, the conversation the address named', JSON.stringify(s.stacks.mail))
    await again.ctx.close()
  })

  // ---- Settings: the phone has no such app ----
  await run('settings', async () => {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
    const page = await ctx.newPage()
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(String(e)))
    const sleep = (ms) => page.waitForTimeout(ms)
    // An address that names it (a link made on the desktop, an old one) arrives on the Home Screen, open
    await page.goto(base + '?open=settings'); await sleep(2200)
    const at = await page.evaluate(() => ({ locked: !!document.querySelector('.sb-lock:not([data-leaving])'), app: history.state?.shrug?.app ?? null, front: document.querySelector('.sb-slot[data-front]')?.getAttribute('data-app') ?? null, icons: [...document.querySelectorAll('.sb-home .sb-icon__name')].map((el) => el.textContent.trim()) }))
    say(!at.locked && at.app === null && at.front === null, 'an address that asks for Settings opens the phone on its Home Screen: there is no such app', JSON.stringify({ locked: at.locked, app: at.app }))
    say(!at.icons.some((name) => /Settings/.test(name)) && !at.icons.some((name) => /^VIP/.test(name)) && ['WS', 'Own', 'Read', '.VIP'].every((store) => at.icons.includes(store)) && !at.icons.includes('Case Studies') && !at.icons.includes('Workspace') && !at.icons.some((name) => /^(ArtStore|Books)$/.test(name)), 'and the Home Screen has no Settings icon among its apps (nor Case Studies, since 3 Dec: the three stores and .VIP are there, Own and Read by the names Dom gave them on 30 Nov and no longer as ArtStore and Books)', at.icons.join(' | '))
    await page.locator('.sb-search').tap(); await sleep(800)
    await page.locator('.ph input[aria-label*="Search" i]').last().fill('settings'); await sleep(700)
    const hits = await page.locator('.ph .spot-row').allTextContents()
    say(!hits.some((t) => /Settings|Notifications|Auto-Lock/.test(t)), 'nor does search find one', hits.join(' | ').slice(0, 120))
    await ctx.close()
  })

  // ---- Messages: details ----
  await run('messages', async () => {
    // a link that names the chat arrives in the conversation itself
    const { ctx, page, sleep, app, st } = await open('open=chat')
    await sleep(900)
    await app.locator('button[aria-haspopup="dialog"]').first().tap(); await sleep(900)
    say((await st()).sheet === 'details', 'the conversation’s name opens its details')
    await app.getByRole('switch', { name: /Pause Replies/i }).tap(); await sleep(300)
    const before = await app.locator('.chat__thread [data-person]').count()
    await sleep(4200)
    const after = await app.locator('.chat__thread [data-person]').count()
    say(before === after, 'Pause Replies holds the conversation', `${before} then ${after}`)
    await app.getByText('Show Every Reply').first().tap(); await sleep(900)
    const all = await page.locator('.sb-slot[data-front] .chat__thread [data-person]').count()
    say(all === 80, 'Show Every Reply brings in all eighty', `${all}`)
    await ctx.close()
    // The same from the conversation itself: the pill at its head, while replies are still coming
    {
      const { ctx, page, sleep, app } = await open('open=chat')
      await page.waitForFunction(() => document.querySelectorAll('.sb-slot[data-front] .chat__thread [data-person]:not([data-typing])').length >= 2, null, { timeout: 20000 })
      const pill = app.locator('.chat__all[data-show]')
      say((await pill.count()) === 1 && /Load all 80 replies/.test(await pill.textContent()), 'while replies are still coming the conversation offers them all at once', await pill.textContent().catch(() => 'no pill'))
      // The thread keeps room for the offer at its head: it is over nothing where the thread begins, and takes a finger's 44 points
      const offer = await page.evaluate(() => { const q = (s) => document.querySelector(`.sb-slot[data-front] ${s}`); const p = q('.chat__all'); const r = p.getBoundingClientRect(); const more = getComputedStyle(p, '::after'); return { foot: Math.round(r.bottom), tall: Math.round(r.height), press: Math.round(r.height - parseFloat(more.top) - parseFloat(more.bottom)), stamp: Math.round(q('.chat-stamp').getBoundingClientRect().top + q('.chat__scroll').scrollTop) } })
      say(offer.stamp >= offer.foot + 8 && offer.tall === 36 && offer.press === 44, 'the offer is over none of the thread where the thread begins, and is 44 points under a finger', JSON.stringify(offer))
      // (where a reply is on the screen: the room the thread kept for the offer is not given back under the reader)
      const place = () => page.evaluate(() => { const el = document.querySelector('.sb-slot[data-front] .chat__thread [data-person="1"]'); return el ? Math.round(el.getBoundingClientRect().top) : null })
      const before = await place()
      await pill.tap(); await sleep(900)
      const after = await page.evaluate(() => { const el = document.querySelector('.sb-slot[data-front] .chat__scroll'); return { people: document.querySelectorAll('.sb-slot[data-front] .chat__thread [data-person]').length, top: Math.round(el.scrollTop), room: el.scrollHeight - el.clientHeight, pill: !!document.querySelector('.sb-slot[data-front] .chat__all[data-show]'), latest: document.querySelector('.sb-slot[data-front] .chat__new[data-show]')?.textContent.trim() ?? null } })
      say(after.people === 80 && !after.pill, 'pressed, everyone has replied and the offer goes', JSON.stringify(after))
      const now = await place()
      say(before !== null && Math.abs(now - before) < 6 && after.room - after.top > 400 && /^\d+ new$/.test(after.latest || ''), 'the reader is left where they were, to read on down, with the way to the newest offered', JSON.stringify({ before, now, ...after }))
      // A message of the visitor's own goes, and says so
      await app.locator('input[aria-label="iMessage"]').fill('thanks all')
      await app.locator('button[aria-label="Send"]').tap(); await sleep(1300)
      const sent = await page.evaluate(() => { const rows = [...document.querySelectorAll('.sb-slot[data-front] .chat__thread > *')]; const at = rows.findIndex((el) => el.textContent.includes('thanks all')); return { under: at >= 0 ? rows[at + 1]?.textContent.trim() : null, last: at === rows.length - 2, failed: document.querySelectorAll('.sb-slot[data-front] .chat-undelivered').length } })
      say(sent.under === 'Delivered' && sent.last && sent.failed === 0, 'a message typed into it is sent to the end of the conversation and marked Delivered', JSON.stringify(sent))
      await ctx.close()
    }
  })

  const seen = [...new Set(errors)].filter((e) => !/Failed to load resource|\[vite\]/.test(e))
  say(seen.length === 0, seen.length ? 'console errors: ' + seen.slice(0, 6).join(' | ') : 'no console errors')
  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'ALL PASS')
  process.exit(failed ? 1 : 0)
})().catch((e) => { console.error('FAILED', e.message.split('\n').slice(0, 8).join('\n')); process.exit(1) })
