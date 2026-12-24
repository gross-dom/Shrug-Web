// Fixer P's checks: Portfolio / Finder / Contacts, FAQs / Notes, and the desktop's search field.
//   node portfolio-faqs.cjs [base]        (base defaults to the dev server; the main session runs it on :4173)
// Exits non-zero if anything fails. Findings covered are named beside each check.
const A = require('./lib.cjs')
// Dom's about Shrug.VIP (2 Dec), as a reader is shown them, and the two links his answers have. Nine of his
// ten: his fourth, "What are points, and what can I do with them?", went with points on 1 Dec ("Remove points
// within the product entirely"), and the second and seventh answers lost their few words about points
const { FAQS: DOMS, LINKS } = require('./faqs-words.cjs')
const BASE = process.argv[2] || process.env.BASE || 'http://127.0.0.1:5173/'

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  (' + detail + ')' : ''))
}
const up = (page) => page.waitForFunction(() => !document.getElementById('boot') && !!document.querySelector('.os[data-booted]'), null, { timeout: 30000 })
const focusOf = (page) => page.evaluate(() => {
  const el = document.activeElement
  return el ? `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}${el.getAttribute('data-company') ? `[${el.getAttribute('data-company')}]` : ''}` : 'none'
})
const PENDING = 'Shrug hasn’t written this one down yet.'
const BRACKET = '[Shrug’s answer goes here'

;(async () => {
  const browser = await A.launch()
  const desk = async (query, device = 'laptop') => {
    const t = await A.open(browser, { device, base: BASE, query: 'still&' + query })
    await up(t.page)
    await t.sleep(1300)
    return t
  }

  // ---------- The desktop's Portfolio ----------
  {
    const t = await desk('open=portfolio')
    const win = t.page.locator('.wf[data-app="finder"]')
    const field = win.locator('.search__input')
    const tabs = []
    t.ctx.on('page', (p) => tabs.push(p))

    // DK-10: the search field hands over to the keyboard
    await field.click()
    await field.pressSequentially('liquid')
    await t.sleep(200)
    await field.press('ArrowDown')
    check('DK-10 Portfolio: ArrowDown in the search goes to the first result', (await focusOf(t.page)) === 'button.pf-file[Liquid Death]', await focusOf(t.page))
    await field.focus()
    await field.press('Enter')
    check('DK-10 Portfolio: Return in the search goes to the first result', (await focusOf(t.page)) === 'button.pf-file[Liquid Death]', await focusOf(t.page))
    await field.focus()
    await field.press('Escape')
    check('DK-10 Portfolio: Escape empties the search and keeps the caret in it', (await field.inputValue()) === '' && (await focusOf(t.page)) === 'input.search__input', `${await field.inputValue()} | ${await focusOf(t.page)}`)
    await field.pressSequentially('zzzz')
    await t.sleep(200)
    const none = (await win.locator('.pf__none').innerText()).replace(/\s+/g, ' ').trim()
    check('UX-19 Portfolio: an empty search says "No Results for “x”" and what to try', none === 'No Results for “zzzz” Check the spelling or try a new search.', none)
    await win.locator('.search__clear').click()
    check('DK-10 / tb-10 Portfolio: the clear button empties the search and the caret stays in the field', (await field.inputValue()) === '' && (await focusOf(t.page)) === 'input.search__input', `${await field.inputValue()} | ${await focusOf(t.page)}`)

    // UX-16 / DK-13: a company with no site has no website area: nothing is said where its link would be
    await field.fill('yolo')
    await t.sleep(250)
    const fate = win.locator('.pf-preview .pf-preview__fate')
    const shown = await win.locator('.pf-preview .pf-preview__name').innerText().catch(() => '')
    check('UX-16 Portfolio: a company with no site has nothing where its link would be', shown === 'YOLO' && (await fate.count()) === 0 && (await win.locator('.pf-preview__visit').count()) === 0 && !/website/i.test(await win.locator('.pf-preview').innerText()), `${shown} | ${await win.locator('.pf-preview').innerText()}`)
    await win.locator('[data-company="YOLO"]').dblclick()
    await t.sleep(150)
    const said = await win.locator('.pf__foot [role="status"].sr-only').innerText().catch(() => '')
    check('DK-13 Portfolio: a double-click on it opens no tab and says nothing', said.trim() === '' && tabs.length === 0, `said "${said}" | tabs ${tabs.length}`)
    await win.locator('[data-company="YOLO"]').focus()
    await t.page.keyboard.press('Enter')
    await t.sleep(150)
    check('DK-13 Portfolio: nor does Return on it', tabs.length === 0 && (await win.locator('.pf-preview .pf-preview__name').innerText()) === 'YOLO')

    // A short search finds what begins with it, not what has it somewhere inside ("AI" is in "Mountain")
    const found = async (q) => {
      await field.fill(q)
      await t.sleep(250)
      return win.locator('.pf-file[data-company]').evaluateAll((els) => els.map((el) => el.getAttribute('data-company')))
    }
    const ai = await found('AI')
    check('Portfolio: "AI" finds the AI vertical and the name that begins with it, and no longer Liquid Death for its Mountain water', ai.join() === 'Aidaly,Outtake,Superhuman,Sauron,Voiceflow,DoNotPay,PlaygroundAI', ai.join(', '))
    const pay = await found('pay')
    check('Portfolio: a short search still finds a word inside a name that runs its words together', pay.join() === 'MoonPay,DoNotPay', pay.join(', '))
    const web = await found('web')
    check('Portfolio: …and every company of a vertical by the start of its name', ['RTFKT', 'MoonPay', 'OnCyber', 'Thirdweb', 'Crossmint', 'Layer2', 'Hang'].every((name) => web.includes(name)), web.join(', '))
    const inside = await found('ount')
    check('Portfolio: a longer search matches inside words, as it did', inside.join() === 'Liquid Death', inside.join(', '))

    // The two companies called Atoms
    await field.fill('atoms')
    await t.sleep(250)
    const hosts = await win.locator('.pf-file .pf-file__host').allInnerTexts()
    check('DK-13 Portfolio: the two called Atoms are told apart by their addresses', hosts.join() === 'atoms.co,atoms.com', hosts.join())
    check('DK-13 Portfolio: only namesakes carry an address under the name', (await (async () => { await field.fill('varda'); await t.sleep(200); return win.locator('.pf-file .pf-file__host').count() })()) === 0)

    // UX-26, AX-22: the link out, and the heading
    const visit = win.locator('.pf-preview .pf-preview__visit')
    const link = await visit.evaluate((a) => ({ rel: a.rel, target: a.target, href: a.getAttribute('href'), says: a.textContent }))
    check('UX-26 Portfolio: a company link is rel="noopener" (its site sees where the visit came from)', link.rel === 'noopener' && link.target === '_blank', JSON.stringify(link))
    check('UX-19 Portfolio: the link says it opens in a new tab', /, opens in a new tab$/.test(link.says), link.says)
    check('AX-22 Portfolio: the preview heading is an h2', (await win.locator('.pf-preview__name').evaluate((h) => h.tagName)) === 'H2')
    await win.locator('[data-company="Varda"]').dblclick()
    await t.sleep(600)
    check('Portfolio: a double-click on a company with a site still opens it in a new tab', tabs.length === 1, String(tabs.length))
    for (const p of tabs) await p.close().catch(() => {})

    // AX-15: greys that can be read
    const greys = await t.page.evaluate(() => {
      const c = (sel) => { const el = document.querySelector(sel); return el ? getComputedStyle(el).color : null }
      return { count: c('.wf[data-app="finder"] .side-item__count') }
    })
    check('AX-15 Portfolio: sidebar counts are the readable grey', greys.count === 'rgb(99, 100, 107)', greys.count)

    // DK-9: as List on a laptop shows names in full
    await field.fill('')
    await win.locator('[aria-label="as List"]').click()
    await t.sleep(300)
    const list = async () => t.page.evaluate(() => {
      const w = document.querySelector('.wf[data-app="finder"]')
      const cut = (el) => el.scrollWidth > el.clientWidth + 1
      const names = [...w.querySelectorAll('.pf-row:not(.pf-row--head) .pf-row__name > span:not(.logo):not(.pf-row__host)')]
      const cells = [...w.querySelectorAll('.pf-row:not(.pf-row--head) > span')]
      const preview = w.querySelector('.pf-preview')
      const foot = w.querySelector('.pf__foot-visit, .pf__foot-fate')
      const second = w.querySelector('.pf-row[aria-selected="true"] > span:nth-child(2)')
      return {
        rows: names.length,
        namesCut: names.filter(cut).map((n) => n.textContent),
        titled: cells.every((c) => (c.getAttribute('title') ?? '') !== '' || c.textContent.trim() === ''),
        preview: !!preview && getComputedStyle(preview).display !== 'none',
        foot: !!foot && getComputedStyle(foot).display !== 'none' ? foot.textContent : null,
        second: second ? getComputedStyle(second).color : null,
        width: w.getBoundingClientRect().width,
      }
    })
    let l = await list()
    check('DK-9 Portfolio as List at 1280x720: every name in full', l.rows === 79 && l.namesCut.length === 0, `${l.rows} rows, cut: ${l.namesCut.join(', ') || 'none'} (window ${Math.round(l.width)})`)
    check('DK-9 Portfolio as List at 1280x720: the preview stands down and its link is in the foot', !l.preview && /Visit varda\.com/.test(l.foot ?? ''), `preview ${l.preview} | foot ${l.foot}`)
    check('DK-9 Portfolio as List: every cell carries its words in full as a title', l.titled)
    check('AX-15 Portfolio as List: the selected row\'s second line is white', l.second === 'rgb(255, 255, 255)', l.second)
    await win.locator('[data-company="YOLO"]').click()
    await t.sleep(150)
    l = await list()
    check('UX-16 Portfolio as List: a company with no site has nothing in the foot either', l.foot === null, String(l.foot))
    // The columns: what a company does is different on every line and is what the list is read for, so it has the most
    // room; its vertical, one of a dozen short things said over and over, has what all but the two longest need, and
    // more only once About has all it wants. (Which verticals are cut short, and how many Abouts)
    const columns = (page) => page.evaluate(() => {
      const w = document.querySelector('.wf[data-app="finder"]')
      const cut = (el) => el.scrollWidth > el.clientWidth + 1
      const rows = [...w.querySelectorAll('.pf-row:not(.pf-row--head)')]
      const wide = (el) => Math.round(el.getBoundingClientRect().width)
      return { rows: rows.length, verticals: [...new Set(rows.filter((row) => cut(row.children[1])).map((row) => row.children[1].textContent.trim()))], abouts: rows.filter((row) => cut(row.children[2])).length, name: wide(rows[0].children[0]), vertical: wide(rows[0].children[1]), about: wide(rows[0].children[2]) }
    })
    const LONG = ['Climate and energy', '“Social is Hard” — Evan']
    let c = await columns(t.page)
    check('Portfolio as List at 1280x720: About has the most room, under a third of its lines are cut, and only the two longest verticals are', c.rows === 79 && c.abouts < 27 && c.about > c.name && c.about > c.vertical * 2 && c.verticals.every((v) => LONG.includes(v)), JSON.stringify(c))
    await t.ctx.close()

    for (const [device, wantPreview] of [['desktop', false], ['fhd', true]]) {
      const d = await desk('open=portfolio', device)
      const w = d.page.locator('.wf[data-app="finder"]')
      await w.locator('[aria-label="as List"]').click()
      await d.sleep(300)
      const r = await d.page.evaluate(() => {
        const w = document.querySelector('.wf[data-app="finder"]')
        const names = [...w.querySelectorAll('.pf-row:not(.pf-row--head) .pf-row__name > span:not(.logo):not(.pf-row__host)')]
        const preview = w.querySelector('.pf-preview')
        return { cut: names.filter((el) => el.scrollWidth > el.clientWidth + 1).length, preview: !!preview && getComputedStyle(preview).display !== 'none', width: Math.round(w.getBoundingClientRect().width) }
      })
      check(`DK-9 Portfolio as List on ${device}: names in full, preview ${wantPreview ? 'kept' : 'stood down'}`, r.cut === 0 && r.preview === wantPreview, JSON.stringify(r))
      c = await columns(d.page)
      if (device === 'desktop') {
        check('Portfolio as List on desktop: at the size it opens, what every company does is said in full, and all but the longest vertical', c.abouts === 0 && c.verticals.every((v) => v === LONG[1]) && c.vertical > 112, JSON.stringify(c))
        // Behind another window, what is picked in it is grey: the blue is the window in front's
        const picked = () => d.page.evaluate(() => { const row = document.querySelector('.wf[data-app="finder"] .pf-row[aria-selected="true"]'); return { ground: getComputedStyle(row).backgroundColor, words: getComputedStyle(row.children[0]).color, name: getComputedStyle(row.querySelector('.pf-row__name > span:not(.logo):not(.pf-row__host)')).color, second: getComputedStyle(row.children[1]).color } })
        const front = await picked()
        await d.page.click('[data-dock-app="messages"]')
        await d.sleep(500)
        const behind = await picked()
        check('Portfolio as List: behind another window the row picked is grey with dark words, not blue with white', front.second === 'rgb(255, 255, 255)' && behind.ground === 'rgb(220, 220, 225)' && behind.words === 'rgb(29, 29, 31)' && behind.second === 'rgb(85, 86, 92)', JSON.stringify({ front, behind }))
        // (and on a dark desk the grey is a dark one with white words, the one Notes has: it was the light desk's, the
        // brightest thing on a dark one)
        const dark = async (on) => { await d.page.evaluate((on) => document.querySelector('.os').setAttribute('data-theme', on ? 'dark' : 'light'), on); await d.sleep(400) }
        await dark(true)
        const night = await picked()
        check('Portfolio as List: and on a dark desk it is dark grey with white words', night.ground === 'rgb(70, 70, 70)' && night.words === 'rgb(255, 255, 255)' && night.name === night.words && night.second === 'rgb(198, 198, 203)', JSON.stringify(night))
        await dark(false)
        await d.page.click('[data-dock-app="finder"]')
        await d.sleep(500)
        await w.locator('[aria-label="as Icons"]').click()
        await d.sleep(300)
        const name = () => d.page.evaluate(() => getComputedStyle(document.querySelector('.wf[data-app="finder"] .pf-file[aria-selected="true"] .pf-file__name')).backgroundColor)
        const tileFront = await name()
        await d.page.click('[data-dock-app="messages"]')
        await d.sleep(500)
        const tileBehind = await name()
        check('Portfolio as Icons: and so is the name under the company picked', tileBehind === 'rgb(220, 220, 225)' && tileFront !== tileBehind, `${tileFront} -> ${tileBehind}`)
        await dark(true)
        const tileNight = await name()
        check('Portfolio as Icons: and dark grey on a dark desk', tileNight === 'rgb(70, 70, 70)', tileNight)
        await dark(false)
      }
      await d.ctx.close()
    }
  }

  // ---------- The desktop's FAQs ----------
  {
    const t = await desk('open=faqs')
    const win = t.page.locator('.wf[data-app="notes"]')
    const field = win.locator('.search__input')
    const body = async () => (await win.locator('.faq__note').innerText()).replace(/\s+/g, ' ')
    const text = await body()
    // Every question has Shrug's answer now: nothing is on its way, and nothing is left for the editor to fill in
    check('UX-4 FAQs: a question is answered in Shrug’s own words, with nothing left to come', text.includes(DOMS[0].answer) && /^Shrug\.VIP is a love letter /.test(DOMS[0].answer) && !/Firstly, welcome!/.test(text) && !text.includes(PENDING) && !(await win.innerText()).includes(BRACKET) && (await win.locator('.faq__pending, .faq__todo, .faq__way').count()) === 0, text.slice(0, 140))
    const previews = await win.locator('.faq-row .ss-row__preview').allInnerTexts()
    check('UX-4 FAQs: each row says how its answer begins', previews.length === 9 && previews.every((p) => p.trim().length > 12 && p.trim() !== 'Answer on its way'), previews.map((p) => p.trim().slice(0, 18)).join(' | '))
    check('AX-15 FAQs: "Question 1 of 9" is the readable grey', /^Question 1 of 9$/.test((await win.locator('.faq__meta').innerText()).trim()) && (await win.locator('.faq__meta').evaluate((el) => getComputedStyle(el).color)) === 'rgb(99, 100, 107)', await win.locator('.faq__meta').innerText())
    // The nine are Dom's (his message of 2 Dec, less the one about points), to the letter and in his order: each question in the list and over its
    // answer, and each answer as he wrote it. (Until then the FAQs were the fund's ten, and one of those answers had two
    // lists and words crossed out. None of Dom's has either, so what is held here is that every word of his is drawn and
    // nothing else is: a link is its words, with none of the marks it is written with.)
    const drawn = []
    for (let i = 0; i < DOMS.length; i++) {
      await win.locator('.faq-row').nth(i).click()
      await t.sleep(200)
      drawn.push(await win.evaluate((w) => {
        const said = (el) => { const copy = el.cloneNode(true); copy.querySelectorAll('.sr-only').forEach((s) => s.remove()); return copy.textContent }
        return { row: w.querySelector('.faq-row[aria-current] .ss-row__title').textContent, question: w.querySelector('.faq__title').textContent, answer: [...w.querySelectorAll('.faq__note .answer > *')].map(said).join('\n'), meta: w.querySelector('.faq__meta').textContent.trim(), links: [...w.querySelectorAll('.faq__note .answer__link')].map(said), marks: /[\[\]~*]/.test(w.querySelector('.faq__note').textContent) }
      }))
    }
    const off = drawn.map((d, i) => (d.row === DOMS[i].question && d.question === DOMS[i].question && d.answer === DOMS[i].answer && d.meta === `Question ${i + 1} of 9` && !d.marks ? null : `${i + 1}: ${JSON.stringify(d)}`)).filter(Boolean)
    check('FAQs: the nine questions are Dom’s about Shrug.VIP, in his order, each with his answer to the letter', DOMS.length === 9 && (await win.locator('.faq-row').count()) === 9 && off.length === 0, off.join(' | ').slice(0, 500))
    // (Dom, 1 Dec: "Remove points within the product entirely". His question about points is not among them, and
    // not one question or answer says the word)
    check('FAQs: none of them is about points, and nothing in the window says the word', !drawn.some((d) => /points?\b|\bpts\b/i.test(`${d.row} ${d.question} ${d.answer}`)) && !/points?\b|\bpts\b/i.test(await win.innerText()) && !DOMS.some((d) => /points/i.test(d.question + d.answer)), drawn.filter((d) => /points?\b/i.test(`${d.row} ${d.answer}`)).map((d) => d.row).join(' | '))
    check('FAQs: the answers have two links and no more: “WS Store” in the fifth, “shrug.vc” in the seventh', drawn.every((d, i) => d.links.join('+') === (LINKS[i]?.says ?? '')), JSON.stringify(drawn.map((d) => d.links)))
    // …and the line under each question in the list is how its answer begins, in the same words: a link's words, without its marks
    const lines = (await win.locator('.faq-row .ss-row__preview').allInnerTexts()).map((line) => line.replace(/\s+/g, ' ').trim())
    check('FAQs: …and the line under a question has the answer’s words, a link as its words and without the marks', lines.length === 9 && lines.every((line, i) => line === DOMS[i].answer) && / in the WS Store\.$/.test(lines[4]) && / here: shrug\.vc\.$/.test(lines[6]), lines.filter((line, i) => line !== DOMS[i].answer).join(' | ').slice(0, 300))
    // The link Dom wrote goes to the address he gave it, in a tab of its own, and says so. (The tab is answered here, so
    // that nothing of this run reaches the site it names.)
    await win.locator('.faq-row').nth(6).click()
    await t.sleep(250)
    const out = await win.locator('.faq__note a.answer__link').first().evaluate((a) => ({ href: a.getAttribute('href'), target: a.target, rel: a.rel, says: a.textContent }))
    check('FAQs: a link out of an answer opens in a new tab, and says so', out.href === LINKS[6].href && out.target === '_blank' && out.rel === 'noreferrer' && /^shrug\.vc, opens in a new tab$/.test(out.says), JSON.stringify(out))
    await t.ctx.route(/^https?:\/\/shrug\.vc(\/|$)/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>shrug.vc (stand-in)</title>' }))
    const [tab] = await Promise.all([t.ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null), win.locator('.faq__note a.answer__link').first().click()])
    await tab?.waitForLoadState('domcontentloaded').catch(() => {})
    const went = { to: tab?.url() ?? null, tabs: t.ctx.pages().length, here: (await win.locator('.faq__title').innerText()).trim(), opener: tab ? await tab.evaluate(() => window.opener === null).catch(() => null) : null }
    check('FAQs: pressed, “shrug.vc” opens http://shrug.vc in a tab of its own, which is handed nothing of this page, and the question stays as it was', went.to === 'http://shrug.vc/' && went.tabs === 2 && went.opener === true && went.here === DOMS[6].question, JSON.stringify(went))
    await tab?.close().catch(() => {})
    await win.locator('.faq-row').first().click()
    await t.sleep(200)

    // The list follows the note. Previous from the first question goes round to the last, which is below the fold of a
    // window this size: its row comes into sight, by the list's own scrolling, and the keyboard stays where it was
    const inList = () => t.page.evaluate(() => {
      const list = document.querySelector('.wf[data-app="notes"] .side__list'); const box = list.getBoundingClientRect()
      const row = list.querySelector('[aria-current]'); const r = row.getBoundingClientRect()
      return { note: document.querySelector('.wf[data-app="notes"] .faq__meta').textContent.trim(), row: [...list.querySelectorAll('.faq-row')].indexOf(row) + 1, seen: r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5, scrolls: list.scrollHeight > list.clientHeight + 20, top: Math.round(list.scrollTop), on: document.activeElement?.getAttribute('aria-label'), desk: document.querySelector('.os').scrollTop + document.scrollingElement.scrollTop }
    })
    await win.locator('[aria-label="Previous question"]').click()
    await t.sleep(350)
    const last = await inList()
    check('FAQs: Previous from the first question goes round to the last, and the list goes with it', last.note === 'Question 9 of 9' && last.row === 9 && last.scrolls && last.seen && last.top > 0 && last.on === 'Previous question' && last.desk === 0, JSON.stringify(last))
    await win.locator('[aria-label="Next question"]').click()
    await t.sleep(350)
    const firstAgain = await inList()
    check('FAQs: and Next from the last, back to the first', firstAgain.note === 'Question 1 of 9' && firstAgain.row === 1 && firstAgain.seen && firstAgain.top === 0, JSON.stringify(firstAgain))
    // Its rows are even: the same space between a question and how its answer begins, whether the question is one line or two
    const spaces = await t.page.evaluate(() => [...document.querySelectorAll('.wf[data-app="notes"] .faq-row')].map((row) => {
      const title = row.querySelector('.ss-row__title'); const range = document.createRange(); range.selectNodeContents(title)
      const words = range.getBoundingClientRect(); const begins = row.querySelector('.ss-row__preview').getBoundingClientRect(); const r = row.getBoundingClientRect()
      return { lines: Math.round(words.height / parseFloat(getComputedStyle(title).lineHeight)), between: Math.round((begins.top - words.bottom) * 10) / 10, over: Math.round((words.top - r.top) * 10) / 10, under: Math.round((r.bottom - begins.bottom) * 10) / 10 }
    }))
    const spread = (key) => Math.max(...spaces.map((s) => s[key])) - Math.min(...spaces.map((s) => s[key]))
    check('FAQs: the rows are even, whether a question takes one line or two', spaces.length === 9 && new Set(spaces.map((s) => s.lines)).size > 1 && spread('between') <= 1 && spread('over') <= 1 && spread('under') <= 1, JSON.stringify(spaces.map((s) => [s.lines, s.over, s.between, s.under])))

    // DK-10: the window follows the search
    await field.click()
    // (words that only the seventh answer has: the first question, which is open, is not among what is found)
    await field.pressSequentially('venture firm')
    await t.sleep(300)
    check('DK-10 FAQs: the window follows the search as it is typed', (await win.locator('.faq__title').innerText()).trim() === 'Who’s behind this?' && (await win.locator('.faq-row').count()) === 1, await win.locator('.faq__title').innerText())
    await field.press('Enter')
    check('DK-10 FAQs: Return goes to the first question found', /faq-row/.test(await t.page.evaluate(() => document.activeElement?.className ?? '')), await focusOf(t.page))
    await field.focus()
    await field.press('ArrowDown')
    check('DK-10 FAQs: so does ArrowDown', /faq-row/.test(await t.page.evaluate(() => document.activeElement?.className ?? '')), await focusOf(t.page))
    // Next question still goes where it says while a search is in
    await win.locator('[aria-label="Next question"]').click()
    await t.sleep(200)
    check('DK-10 FAQs: Next still steps on while a search is in the field', (await win.locator('.faq__title').innerText()).trim() === 'How do Shrug and VIP fit together?', await win.locator('.faq__title').innerText())
    await field.focus()
    await field.press('Escape')
    check('DK-10 FAQs: Escape empties the search and keeps the caret in it', (await field.inputValue()) === '' && (await focusOf(t.page)) === 'input.search__input', await focusOf(t.page))
    await field.pressSequentially('zzzz')
    await t.sleep(200)
    const none = (await win.locator('.side-empty').innerText()).replace(/\s+/g, ' ').trim()
    check('UX-19 FAQs: an empty search says "No Results for “x”" and what to try', none === 'No Results for “zzzz” Check the spelling or try a new search.', none)
    await win.locator('.search__clear').click()
    check('DK-10 / tb-10 FAQs: the clear button keeps the caret in the field', (await field.inputValue()) === '' && (await focusOf(t.page)) === 'input.search__input', await focusOf(t.page))
    // A link in an answer to one of the site's own apps opens the app, in front: "WS Store", in the fifth answer, is
    // Workspace. It is a button, with no address of its own, and nothing opens in a tab
    await win.locator('.faq-row').nth(4).click()
    await t.sleep(250)
    const ws = await win.locator('.faq__note button.answer__link').evaluate((b) => ({ says: b.textContent, href: b.getAttribute('href'), type: b.type, before: !!document.querySelector('.wf[data-app="workspace"][data-open]') }))
    await win.locator('.faq__note button.answer__link').click()
    await t.sleep(900)
    const app = await t.page.evaluate(() => ({ front: document.querySelector('.wf[data-active]')?.getAttribute('data-app') ?? null, open: !!document.querySelector('.wf[data-app="workspace"][data-open]') }))
    check('FAQs: a link in an answer to one of the site’s own apps opens the app: “WS Store” opens Workspace, in front', ws.says === LINKS[4].says && ws.href === null && ws.type === 'button' && !ws.before && app.front === LINKS[4].app && app.open && t.ctx.pages().length === 1, JSON.stringify({ ws, app, tabs: t.ctx.pages().length }))
    // …which leaves this window behind it: the question picked in its list is grey there, not the blue of the window in front
    const behind = await t.page.evaluate(() => { const row = document.querySelector('.wf[data-app="notes"] .faq-row[data-selected]'); return row ? { ground: getComputedStyle(row).backgroundColor, words: getComputedStyle(row.querySelector('.ss-row__title')).color } : null })
    check('FAQs: behind another window the question picked is grey with dark words', !!behind && behind.ground === 'rgb(220, 220, 225)' && behind.words === 'rgb(29, 29, 31)', JSON.stringify(behind))
    check('FAQs: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 200))
    await t.ctx.close()

    // The editor's view has nothing left to show here: an answered question reads the same
    const d = await desk('open=faqs&draft')
    const dw = d.page.locator('.wf[data-app="notes"]')
    const dt = (await dw.locator('.faq__note').innerText()).replace(/\s+/g, ' ')
    check('UX-4 FAQs with ?draft: an answered question reads the same, with no note for the editor', dt.includes(DOMS[0].question) && dt.includes(DOMS[0].answer) && !dt.includes(BRACKET) && (await dw.locator('.faq__todo').count()) === 0, dt.slice(0, 120))
    await d.ctx.close()
  }

  // ---------- RS-10: logos that do not arrive ----------
  for (const device of ['laptop', 'iphone']) {
    const t = await A.open(browser, { device, base: BASE, query: 'still' + (device === 'laptop' ? '&open=portfolio' : ''), goto: false })
    await t.page.route('**/logos/**', (route) => route.abort())
    await t.page.goto(BASE + '?still' + (device === 'laptop' ? '&open=portfolio' : ''))
    if (device === 'iphone') {
      await A.unlock(t.page)
      await A.at(t.page, 'finder', [])
    } else {
      await up(t.page)
      await t.sleep(1500)
    }
    const scope = device === 'laptop' ? '.wf[data-app="finder"]' : '.sb-slot[data-front]'
    // (a company's logo is a tile in the desktop's window, and a round face in Contacts on the phone)
    const LOGO = device === 'laptop' ? '.logo' : '.contacts-row .contact-face'
    // go down the whole folder a screen at a time, so that each lazy picture is asked for
    const walk = () => t.page.evaluate(async ([scope, LOGO]) => {
      let box = document.querySelector(`${scope} ${LOGO}`)?.parentElement
      while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
      if (!box) return
      for (let y = 0; y <= box.scrollHeight; y += Math.max(120, box.clientHeight - 60)) {
        box.scrollTop = y
        await new Promise((r) => setTimeout(r, 220))
      }
      await new Promise((r) => setTimeout(r, 700))
    }, [scope, LOGO])
    await walk()
    const state = () => t.page.evaluate(([scope, LOGO]) => {
      const logos = [...document.querySelectorAll(`${scope} ${LOGO}`)]
      const imgs = logos.map((l) => l.querySelector('img')).filter(Boolean)
      return { logos: logos.length, broken: imgs.filter((i) => i.complete && i.naturalWidth === 0).length, letters: logos.filter((l) => l.hasAttribute('data-empty') && l.textContent.trim().length === 1).length, drawn: imgs.filter((i) => i.complete && i.naturalWidth > 0).length }
    }, [scope, LOGO])
    let s = await state()
    check(`RS-10 ${device}: logos that fail are letter tiles, never a broken picture`, s.broken === 0 && s.letters === s.logos, JSON.stringify(s))
    await t.page.unroute('**/logos/**')
    await t.page.evaluate(() => window.dispatchEvent(new Event('online')))
    await walk()
    s = await state()
    check(`RS-10 ${device}: back online they are asked for again and arrive`, s.broken === 0 && s.drawn >= 71 && s.letters <= 12, JSON.stringify(s))
    await t.ctx.close()
  }

  // ---------- Touch sizes on the desktop (tb-8, tb-9) ----------
  {
    const t = await desk('open=portfolio', 'ipad-land')
    const win = t.page.locator('.wf[data-app="finder"]')
    await win.locator('.search__input').fill('a')
    await win.locator('[aria-label="as List"]').tap()
    await t.sleep(300)
    const sizes = await t.page.evaluate(() => {
      const w = document.querySelector('.wf[data-app="finder"]')
      const box = (sel) => { const r = w.querySelector(sel)?.getBoundingClientRect(); return r ? [Math.round(r.width), Math.round(r.height)] : null }
      const clear = w.querySelector('.search__clear').getBoundingClientRect()
      // 14px to the left of, and above, the clear button's middle: still the button, by its wider touch area
      const hit = (dx, dy) => document.elementFromPoint(clear.left + clear.width / 2 + dx, clear.top + clear.height / 2 + dy)?.closest('.search__clear') !== null && document.elementFromPoint(clear.left + clear.width / 2 + dx, clear.top + clear.height / 2 + dy)?.className.includes('search__clear')
      return { part: box('.tool__part'), row: box('.pf-row:not(.pf-row--head)'), side: box('.side-item'), foot: box('.pf__foot-visit'), clearHit: [hit(-14, 0), hit(0, -14), hit(14, 0), hit(0, 14)], any: matchMedia('(any-pointer: coarse)').matches }
    })
    check('tb-8 touch: toolbar buttons 40x36, list rows and sidebar rows 36 tall', sizes.part?.[0] >= 40 && sizes.part?.[1] >= 36 && sizes.row?.[1] >= 36 && sizes.side?.[1] >= 36, JSON.stringify(sizes))
    check('tb-8 touch: the clear button takes a press 14px from its middle', sizes.clearHit.filter(Boolean).length >= 3, JSON.stringify(sizes.clearHit))
    check('tb-8 touch: the foot\'s link is 36 tall', sizes.foot?.[1] >= 36, JSON.stringify(sizes.foot))
    // tb-10: a finger on the clear button leaves the caret in the field
    const field = win.locator('.search__input')
    await field.tap()
    await win.locator('.search__clear').tap()
    await t.sleep(150)
    check('tb-10 touch: a finger on the clear button leaves the caret in the field', (await field.inputValue()) === '' && (await focusOf(t.page)) === 'input.search__input', await focusOf(t.page))
    await win.locator('[aria-label="as Icons"]').tap()
    await field.fill('varda')
    await t.sleep(250)
    const visit = await win.locator('.pf-preview__visit').boundingBox()
    check('tb-8 touch: Visit is 36 tall', Math.round(visit.height) >= 36, JSON.stringify(visit))
    await t.ctx.close()
  }

  // ---------- The phone ----------
  {
    const t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still' })
    await A.unlock(t.page)
    const front = '.sb-slot[data-front] .ios-page[data-pos="top"]'

    // UX-4 / AX-23: Notes
    await A.at(t.page, 'notes', ['f:faqs'])
    const rows = await t.page.locator(`${front} .notes-row`).evaluateAll((els) => els.map((el) => ({ seen: el.innerText.replace(/\s+/g, ' ').trim(), read: el.textContent.replace(/\s+/g, ' ').trim() })))
    check('UX-4 Notes: each question\'s row says how its answer begins', rows.length === 9 && rows.every((r) => !/Answer on its way|No additional text/.test(r.seen) && r.seen.length > 40), rows[0]?.seen)
    check('AX-23 Notes: a row\'s parts are set apart for a screen reader', rows.every((r) => /\?\s?, [^,]+, .{12,}$/.test(r.read)), rows[0]?.read)
    // (the second question: its answer is the longest of the nine)
    await A.at(t.page, 'notes', ['f:faqs', 'n:1'])
    const note = (await t.page.locator(`${front} .notes-note`).innerText()).replace(/\s+/g, ' ')
    check('UX-4 Notes: a question is answered in Shrug’s own words, with nothing left to come', note.includes('Who’s it for?') && note.includes(DOMS[1].answer) && note.length > 200 && !note.includes(PENDING) && !note.includes(BRACKET) && (await t.page.locator(`${front} .notes-slot, ${front} .notes-way`).count()) === 0 && (await t.page.locator(`${front} .notes-note .answer > p`).count()) >= 1, note.slice(0, 160))
    // The nine are Dom's there too (his message of 2 Dec, less the one about points), to the letter and in his order: each as a row of the list, and
    // each as a note with his answer. (The fund's ten, which they replace, had lists and words crossed out; none of his
    // has, so what is held is that every word of his is drawn and nothing else: a link is its words, without its marks.)
    const listed = await (async () => { await A.at(t.page, 'notes', ['f:faqs']); return t.page.locator(`${front} .notes-row .ios-cell__title`).allTextContents() })()
    const read = []
    for (let i = 0; i < DOMS.length; i++) {
      await A.at(t.page, 'notes', ['f:faqs', `n:${i}`], null, 500)
      read.push(await t.page.locator(`${front} .notes-note`).evaluate((n) => {
        const said = (el) => { const copy = el.cloneNode(true); copy.querySelectorAll('.sr-only').forEach((s) => s.remove()); return copy.textContent }
        return { question: n.querySelector('.notes-note__title').textContent, answer: [...n.querySelectorAll('.notes-note__body > *')].map(said).join('\n'), links: [...n.querySelectorAll('.answer__link')].map(said), marks: /[\[\]~*]/.test(n.textContent) }
      }))
    }
    const astray = read.map((r, i) => (listed[i] === DOMS[i].question && r.question === DOMS[i].question && r.answer === DOMS[i].answer && !r.marks ? null : `${i + 1}: ${listed[i]} ${JSON.stringify(r)}`)).filter(Boolean)
    check('Notes: the nine questions are Dom’s about Shrug.VIP, in his order, each with his answer to the letter', listed.length === 9 && read.length === 9 && astray.length === 0, astray.join(' | ').slice(0, 500))
    check('Notes: none of them is about points, and no question or answer says the word', !listed.some((q) => /points?\b/i.test(q)) && !read.some((r) => /points?\b|\bpts\b/i.test(`${r.question} ${r.answer}`)), listed.filter((q) => /points?\b/i.test(q)).join(' | '))
    check('Notes: the answers have two links and no more: “WS Store” in the fifth, “shrug.vc” in the seventh', read.every((r, i) => r.links.join('+') === (LINKS[i]?.says ?? '')), JSON.stringify(read.map((r) => r.links)))
    await A.at(t.page, 'notes', ['f:faqs', 'n:6'])
    const out = await t.page.locator(`${front} .notes-note a.answer__link`).first().evaluate((a) => ({ href: a.getAttribute('href'), target: a.target, rel: a.rel, says: a.textContent }))
    check('Notes: a link out of an answer opens in a new tab, and says so', out.href === LINKS[6].href && out.target === '_blank' && out.rel === 'noreferrer' && /^shrug\.vc, opens in a new tab$/.test(out.says), JSON.stringify(out))
    // (the tab is answered here, so that nothing of this run reaches the site it names)
    await t.ctx.route(/^https?:\/\/shrug\.vc(\/|$)/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>shrug.vc (stand-in)</title>' }))
    const [tab] = await Promise.all([t.ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null), t.page.locator(`${front} .notes-note a.answer__link`).first().tap()])
    await tab?.waitForLoadState('domcontentloaded').catch(() => {})
    const went = { to: tab?.url() ?? null, tabs: t.ctx.pages().length, here: (await A.state(t.page)).place?.stack?.join() ?? null }
    check('Notes: tapped, “shrug.vc” opens http://shrug.vc in a tab of its own, and the note stays as it was', went.to === 'http://shrug.vc/' && went.tabs === 2 && went.here === 'f:faqs,n:6', JSON.stringify(went))
    await tab?.close().catch(() => {})
    await t.page.bringToFront()
    await A.at(t.page, 'notes', ['f:faqs', 'n:4'])
    const ws = await t.page.locator(`${front} .notes-note button.answer__link`).evaluate((b) => ({ says: b.textContent, href: b.getAttribute('href'), h: Math.round(b.getBoundingClientRect().height) }))
    await t.page.locator(`${front} .notes-note button.answer__link`).tap()
    await t.sleep(1100)
    const wsPlace = (await A.state(t.page)).place
    check('Notes: a link in an answer to one of the site’s own apps opens the app: “WS Store” opens Workspace', ws.says === LINKS[4].says && ws.href === null && wsPlace?.app === LINKS[4].app && (await t.page.locator('.sb-slot[data-front][data-app="workspace"]').count()) === 1 && t.ctx.pages().length === 1, JSON.stringify({ ws, place: wsPlace, tabs: t.ctx.pages().length }))

    // UX-16: Contacts, a company with no site
    await A.at(t.page, 'finder', ['co:YOLO'])
    const fate = t.page.locator(`${front} .contact-field__none`)
    const site = await t.page.evaluate((front) => { const top = [...document.querySelectorAll(front)].pop(); return { acts: [...top.querySelectorAll('.contact-act')].map((a) => a.textContent.trim()), words: top.querySelector('.contact-list')?.innerText ?? '' } }, front)
    check('UX-16 Contacts: a company with no site has no website button and no website row: nothing is said in their place', (await fate.count()) === 0 && site.acts.join() === 'Share' && !/website/i.test(site.words) && (await t.page.locator(`${front} .contact-field a`).count()) === 0, JSON.stringify(site))
    await t.page.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }) })
    const shareAndRead = async (by = '.ios-bar [aria-label="Share"]') => {
      await t.page.evaluate(() => navigator.clipboard.writeText('—'))
      await t.page.locator(`${front} ${by}`).tap()
      await t.sleep(300)
      return t.page.evaluate(() => navigator.clipboard.readText())
    }
    let sent = await shareAndRead()
    check('UX-16 Contacts: Share on it sends its name with no address', sent === 'YOLO', sent)
    check('UX-16 Contacts: and says "Copied", not "Link copied"', (await t.page.locator(`${front} [role="status"]`).first().innerText().catch(() => '')) === 'Copied')
    await A.at(t.page, 'finder', ['co:HQ Trivia'])
    sent = await shareAndRead()
    check('UX-16 Contacts: one with a line sends the name and the line, no address', sent === 'HQ Trivia: A live gameshow that anyone can win', sent)
    await A.at(t.page, 'finder', ['co:Varda'])
    sent = await shareAndRead()
    check('Contacts: Share on a company with a site still sends its address', /varda\.com/.test(sent), sent)
    sent = await shareAndRead('.contact-act:has-text("share")')
    const row = await shareAndRead('.contact-row')
    check('Contacts: the share button on the card and its Share Contact row send the same', /varda\.com/.test(sent) && row === sent, `${sent} | ${row}`)
    // Under that row: Shrug's rule for an introduction, as the FAQs say it and not retyped
    const under = await t.page.evaluate((front) => {
      const row = document.querySelector(`${front} .contact-row`)
      const foot = row.closest('.ios-section').querySelector('.ios-section__footer')
      return { says: foot?.textContent ?? null, below: !!foot && foot.getBoundingClientRect().top >= row.getBoundingClientRect().bottom, footers: document.querySelectorAll(`${front} .ios-section__footer`).length }
    }, front)
    check('Contacts: nothing is said under Share Contact', under.says === null, String(under.says))
    const open = await t.page.locator(`${front} a.contact-act`).evaluate((a) => ({ rel: a.rel, target: a.target, says: a.textContent }))
    const link = await t.page.locator(`${front} .contact-field a`).evaluate((a) => ({ rel: a.rel, target: a.target, says: a.textContent }))
    check('UX-26 Contacts: a company link is rel="noopener" and says it opens in a new tab', [open, link].every((l) => l.rel === 'noopener' && l.target === '_blank' && /, opens in a new tab$/.test(l.says)), JSON.stringify([open, link]))
    const info = (await t.page.locator(`${front} .contact-fields`).first().innerText()).replace(/\s+/g, ' ').trim()
    check('Contacts: a company\'s card says its site, its vertical and what it does, and nothing of folders or tags', /^website varda\.com/.test(info) && /vertical Deep tech/.test(info) && /about Space factories/.test(info) && !/Tags|Kind|Where/.test(info), info)
    const set = await t.page.evaluate((front) => ['.contact-field__value', '.contact-row'].map((sel) => { const cs = getComputedStyle(document.querySelector(`${front} ${sel}`)); return `${cs.fontSize}/${cs.lineHeight}` }), front)
    check('Contacts: what a card knows, and Share Contact, are set in 17 points, as a contact\'s card sets them', set.join() === '17px/22px,17px/22px', set.join())

    // UX-19: Contacts, an empty search
    await A.at(t.page, 'finder', [])
    await t.page.locator(`${front} .ios-search__input`).tap()
    await t.sleep(400)
    await t.page.keyboard.type('zzzz')
    await t.sleep(300)
    const empty = (await t.page.locator('.sb-slot[data-front] .ios-page[data-pos="top"] .ios-empty').innerText()).replace(/\s+/g, ' ').trim()
    check('UX-19 Contacts: an empty search says "No Results for “x”" and what to try', empty === 'No Results for “zzzz” Check the spelling or try a new search.', empty)
    await t.page.locator(`${front} .ios-search__input`).fill('AI')
    await t.sleep(300)
    const ai = await t.page.locator(`${front} .contacts-row`).evaluateAll((els) => els.map((el) => el.getAttribute('data-company')))
    check('Contacts: "AI" finds the AI vertical and the name that begins with it there too, and not Liquid Death', ai.join() === 'Aidaly,Outtake,Superhuman,Sauron,Voiceflow,DoNotPay,PlaygroundAI', ai.join(', '))
    await t.page.locator('.sb-slot[data-front] .ios-page[data-pos="top"] [aria-label="Cancel"]').tap()
    await t.sleep(300)
    // The list is all there is: nothing of Files or of the Wallet is left (no tabs, no Recents, Shared or Browse, no cards)
    const left = await t.page.evaluate(() => { const app = document.querySelector('.sb-slot[data-front]'); return { tabs: app.querySelectorAll('.ios-tabs, [role="tablist"]').length, words: /Recents|Shared|Browse|Recently Deleted/.test(app.textContent), cards: app.querySelectorAll('.wallet-slot, .wallet-card').length, sections: app.querySelectorAll('.contacts-section').length } })
    check('Contacts: the list is all there is: no tabs, no Recents, Shared or Browse, no cards', left.tabs === 0 && !left.words && left.cards === 0 && left.sections === 13, JSON.stringify(left))
    check('phone: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 200))
    await t.ctx.close()

    // The rule under a vertical's name is drawn, on a screen with one dot to a point as on one with more (it
    // was half a point too low for a browser that draws to whole points: outside its band, which cut it off).
    // Looked for in the picture itself: the two points over the heading's foot, down the middle of the screen
    const inkDown = async (page, x, y, tall) => {
      const shot = (await page.screenshot({ clip: { x, y, width: 1, height: tall } })).toString('base64')
      return page.evaluate(async (shot) => {
        const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(shot), (c) => c.charCodeAt(0))], { type: 'image/png' }))
        const ink = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
        ink.drawImage(bitmap, 0, 0)
        const { data } = ink.getImageData(0, 0, 1, bitmap.height)
        return Array.from({ length: bitmap.height }, (_, i) => data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2])
      }, shot)
    }
    for (const dpr of [1, 2, 3]) {
      const r = await A.open(browser, { device: { w: 402, h: 874, touch: true, dpr }, base: BASE, query: 'still' })
      await A.unlock(r.page)
      await r.page.addStyleTag({ content: '.sb-banner{display:none!important}' })
      await A.at(r.page, 'finder', [])
      for (const scrolled of [0, 437]) {
        await r.page.locator(`${front} [data-scroller]`).evaluate((el, top) => (el.scrollTop = top), scrolled)
        await r.sleep(250)
        const foot = await r.page.evaluate((front) => { const all = [...document.querySelectorAll(`${front} .contacts-letter`)]; return Math.round((all.find((h) => h.getBoundingClientRect().bottom > 80) ?? all[0]).getBoundingClientRect().bottom) }, front)
        const down = await inkDown(r.page, 200, foot - 2, 2)
        check(`Contacts at ${dpr}x: the rule under a vertical's name is drawn${scrolled ? ' while the name is held under the bar' : ''}`, down.some((sum) => sum < 735), JSON.stringify(down))
      }
      await r.ctx.close()
    }

    // A logo that is slow in coming: its row is the company's initial until it arrives, not an empty disc.
    // (The logos are held back here until they are let go, so that what is seen first does not depend on a clock)
    {
      let letGo
      const held = new Promise((done) => (letGo = done))
      const s = await A.open(browser, { device: 'iphone', base: BASE, query: 'still', goto: false })
      await s.page.route('**/logos/**', async (route) => { await held; await route.continue().catch(() => {}) })
      await s.page.goto(BASE + '?still')
      await A.unlock(s.page)
      await A.at(s.page, 'finder', [])
      await s.sleep(500)
      const faces = () => s.page.evaluate((front) => [...document.querySelectorAll(`${front} .contacts-section .contacts-row`)].slice(0, 6).map((row) => { const face = row.querySelector('.contact-face'); return { name: row.dataset.company, letter: face.hasAttribute('data-empty') ? face.textContent.trim() : null, seen: getComputedStyle(face).color !== 'rgba(0, 0, 0, 0)', coming: !!face.querySelector('img') } }), front)
      const waiting = await faces()
      check('Contacts on a slow line: a row whose logo has not arrived is the company\'s initial', waiting.length === 6 && waiting.every((f) => f.coming && f.seen && f.letter === f.name.trim()[0].toUpperCase()), JSON.stringify(waiting.map((f) => `${f.name}: ${f.letter}`)))
      letGo()
      await s.page.waitForFunction((front) => [...document.querySelectorAll(`${front} .contacts-section .contacts-row`)].slice(0, 6).every((row) => !row.querySelector('.contact-face').hasAttribute('data-empty')), front, { timeout: 15000 }).catch(() => {})
      const arrived = await faces()
      check('Contacts on a slow line: and its logo once that has', arrived.every((f) => f.letter === null && f.coming), JSON.stringify(arrived.map((f) => `${f.name}: ${f.letter}`)))
      await s.ctx.close()
    }

    // The editor's view has nothing left to show in Notes: an answered question reads the same
    const d = await A.open(browser, { device: 'iphone', base: BASE, query: 'still&draft' })
    await A.unlock(d.page)
    await A.at(d.page, 'notes', ['f:faqs', 'n:1'])
    const dn = (await d.page.locator(`${front} .notes-note`).innerText()).replace(/\s+/g, ' ')
    check('UX-4 Notes with ?draft: an answered question reads the same, with no note for the editor', dn.length > 200 && dn.includes(DOMS[1].question) && dn.includes(DOMS[1].answer) && !dn.includes(BRACKET) && (await d.page.locator(`${front} .notes-slot`).count()) === 0, dn.slice(0, 120))
    await d.ctx.close()

    // PH-7: the narrowest phone
    const n = await A.open(browser, { device: 'fold', base: BASE, query: 'still' })
    await A.unlock(n.page)
    await A.at(n.page, 'notes', [])
    const ph = await n.page.locator(`${front} .ios-search__input`).evaluate((i) => ({ overflow: getComputedStyle(i).textOverflow, placeholder: getComputedStyle(i, '::placeholder').textOverflow, w: Math.round(i.getBoundingClientRect().width) }))
    check('PH-7 Notes at 280 wide: a placeholder that does not fit ends in an ellipsis', ph.overflow === 'ellipsis' && ph.placeholder === 'ellipsis', JSON.stringify(ph))
    await n.ctx.close()
  }

  // ---------- The chaos tester's findings (MK-7, MK-11, MK-15, MK-17) ----------
  {
    const front = '.sb-slot[data-front] .ios-page[data-pos="top"]'
    const sheet = '.sb-slot[data-front] .ios-sheet'
    const t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still' })
    await A.unlock(t.page)
    await A.at(t.page, 'notes', [])

    // MK-17: new folders are numbered; MK-11: a name stops at a hundred characters
    const newFolder = async (typed) => {
      await t.page.locator(`${front} [aria-label="New Folder"]`).tap()
      await t.page.waitForSelector(`${sheet} .notes-name__input`, { timeout: 5000 })
      await t.sleep(450)
      const offered = await t.page.locator(`${sheet} .notes-name__input`).inputValue()
      if (typed !== undefined) await t.page.locator(`${sheet} .notes-name__input`).fill(typed)
      const kept = await t.page.locator(`${sheet} .notes-name__input`).inputValue()
      await t.page.locator(`${sheet} [aria-label="Done"]`).tap()
      await t.sleep(900)
      return { offered, kept }
    }
    const first = await newFolder()
    const second = await newFolder()
    const third = await newFolder()
    check('MK-17 Notes: new folders are offered New Folder, New Folder 2, New Folder 3', [first.offered, second.offered, third.offered].join() === 'New Folder,New Folder 2,New Folder 3', [first.offered, second.offered, third.offered].join())
    const long = await newFolder('Questions for the Shrug partners about how early and how much and what happens after the check and how to get in front of them and what drops are and what VIP is')
    check('MK-11 Notes: a folder\'s name stops at a hundred characters', long.kept.length === 100, String(long.kept.length))
    const rows = await t.page.locator(`${front} .notes-folder`).evaluateAll((els) => els.map((el) => ({ name: el.querySelector('.ios-cell__title').textContent.slice(0, 24), h: Math.round(el.getBoundingClientRect().height), lines: Math.round(el.querySelector('.ios-cell__title').getBoundingClientRect().height / parseFloat(getComputedStyle(el.querySelector('.ios-cell__title')).lineHeight)) })))
    check('MK-11 Notes: a long name is two lines in the list, with the rest cut', rows.length === 6 && rows[5].lines === 2 && rows.slice(0, 5).every((r) => r.lines === 1), JSON.stringify(rows.map((r) => r.lines)))
    await t.page.screenshot({ path: require('path').join(A.OUT, 'fixP-mk-folders.png') })

    // MK-17: what is typed is set in its own direction
    await t.page.locator(`${front} [aria-label="New Note"]`).tap()
    await t.sleep(900)
    const title = t.page.locator(`${front} textarea[aria-label="Title"]`)
    const body = t.page.locator(`${front} textarea[aria-label="Note"]`)
    await title.fill('Ask about drops')
    await body.fill('שלום לכולם')
    await t.sleep(200)
    const dirs = await t.page.evaluate((front) => ({ title: document.querySelector(`${front} textarea[aria-label="Title"]`)?.dir, body: document.querySelector(`${front} textarea[aria-label="Note"]`)?.dir, bodyDir: getComputedStyle(document.querySelector(`${front} textarea[aria-label="Note"]`)).direction }), front)
    check('MK-17 Notes: a note\'s title and body are dir="auto" (Hebrew is set right to left)', dirs.title === 'auto' && dirs.body === 'auto' && dirs.bodyDir === 'rtl', JSON.stringify(dirs))

    // MK-7: a reload brings the visitor's notes and folders back, with the place
    const before = await A.state(t.page)
    await t.page.reload({ waitUntil: 'load' })
    await t.page.waitForFunction(() => !document.getElementById('boot') && !!document.querySelector('.os[data-booted]'), null, { timeout: 30000 })
    await t.sleep(1200)
    const after = await A.state(t.page)
    const back = await t.page.evaluate((front) => ({ title: document.querySelector(`${front} textarea[aria-label="Title"]`)?.value ?? null, body: document.querySelector(`${front} textarea[aria-label="Note"]`)?.value ?? null }), front)
    check('MK-7 Notes: after a reload the note that was open is there, with its words', !after.locked && JSON.stringify(after.place) === JSON.stringify(before.place) && back.title === 'Ask about drops' && back.body === 'שלום לכולם', JSON.stringify({ place: after.place, back }))
    await A.at(t.page, 'notes', [])
    const names = await t.page.locator(`${front} .notes-folder .ios-cell__title`).allInnerTexts()
    check('MK-7 Notes: and so are the folders that were made', names.length === 6 && names[2] === 'New Folder' && names[3] === 'New Folder 2', names.map((n) => n.slice(0, 14)).join(' | '))
    const counts = await t.page.locator(`${front} .notes-folder .ios-cell__value`).allInnerTexts()
    check('MK-7 Notes: the Notes folder still counts its one note', counts[1]?.trim() === '1', counts.join())

    // MK-7: something that is no longer there shows what it was in, and the phone steps back to it
    for (const [stack, lands, says] of [
      [['f:notes', 'u:zz9'], 'f:notes', 'Notes'],
      [['f:u999'], '', 'Folders'],
      [['f:u999', 'u:zz9'], '', 'Folders'],
      [['f:faqs', 'n:99'], 'f:faqs', 'FAQs'],
      [['x:what'], '', 'Folders'],
    ]) {
      await A.at(t.page, 'notes', stack, null, 1500)
      const s = await A.state(t.page)
      const shown = await t.page.evaluate((front) => {
        const page = document.querySelector(front)
        return { title: (page?.querySelector('.ios-large, .ios-bar__title')?.textContent ?? '').trim(), empty: !!page?.querySelector('.ios-empty'), pages: document.querySelectorAll('.sb-slot[data-front] .ios-page').length }
      }, front)
      check(`MK-7 Notes: ${stack.join(' > ')} (gone) lands on ${says}`, s.place?.app === 'notes' && s.place.stack.join() === lands && shown.title.startsWith(says), JSON.stringify({ stack: s.place?.stack, shown }))
    }
    check('MK: no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
    await t.ctx.close()

    // MK-7: a page that may not keep anything carries on without
    const r = await A.open(browser, { device: 'iphone', base: BASE, query: 'still', goto: false })
    await r.page.addInitScript(() => {
      const refuse = () => { throw new DOMException('refused', 'SecurityError') }
      Storage.prototype.getItem = refuse
      Storage.prototype.setItem = refuse
    })
    await r.page.goto(BASE + '?still')
    await A.unlock(r.page)
    await A.at(r.page, 'notes', ['f:notes'])
    await r.page.locator(`${front} [aria-label="New Note"]`).tap()
    await r.sleep(900)
    await r.page.locator(`${front} textarea[aria-label="Title"]`).fill('Kept in memory')
    await A.at(r.page, 'notes', ['f:notes'])
    const mem = await r.page.locator(`${front} .notes-row`).allInnerTexts()
    check('MK-7 Notes: with storage refused, notes still work for as long as the page does', mem.length === 1 && /Kept in memory/.test(mem[0]) && A.realErrors(r.errors).length === 0, mem.join(' | ').replace(/\s+/g, ' ') + ' ' + A.realErrors(r.errors).join(' | ').slice(0, 200))
    await r.ctx.close()

    // MK-15: Escape in search, with a keyboard (the iPhone in its frame on a computer)
    const k = await A.open(browser, { device: { w: 600, h: 900, dpr: 1 }, base: BASE, query: 'still' })
    await A.unlock(k.page)
    const where = () => k.page.evaluate((front) => {
      const page = document.querySelector(front)
      const field = page?.querySelector('.ios-search__input')
      return { rows: page?.querySelectorAll('.contacts-row').length ?? 0, value: field?.value ?? null, focused: !!field && document.activeElement === field }
    }, front)
    await A.at(k.page, 'finder', [])
    await k.page.locator(`${front} .ios-search__input`).click()
    await k.sleep(400)
    await k.page.keyboard.type('varda')
    await k.sleep(200)
    const steps = [await where()]
    for (let i = 0; i < 3; i++) {
      await k.page.keyboard.press('Escape')
      await k.sleep(700)
      steps.push({ ...(await where()), stack: (await A.state(k.page)).place?.stack?.join() ?? null, app: (await A.state(k.page)).place?.app ?? null })
    }
    check('MK-15 Contacts: Escape empties the search, and the whole list is back', steps[0].rows === 1 && steps[1].rows === 79 && steps[1].value === '' && steps[1].focused, JSON.stringify([steps[0], steps[1]]))
    check('MK-15 Contacts: then lets go of the field', steps[2].app === 'finder' && !steps[2].focused, JSON.stringify(steps[2]))
    check('MK-15 Contacts: and only then leaves the app', steps[3].app === null, JSON.stringify(steps[3]))

    await A.at(k.page, 'notes', ['f:faqs'])
    await k.page.locator(`${front} .ios-search__input`).click()
    await k.page.keyboard.type('chair')
    await k.sleep(300)
    const nwhere = async () => ({ ...(await k.page.evaluate((front) => { const f = document.querySelector(`${front} .ios-search__input`); return { value: f?.value ?? null, focused: !!f && document.activeElement === f } }, front)), stack: (await A.state(k.page)).place?.stack?.join() ?? null })
    const n = []
    for (let i = 0; i < 3; i++) {
      await k.page.keyboard.press('Escape')
      await k.sleep(700)
      n.push(await nwhere())
    }
    check('MK-15 Notes: Escape empties the search, then lets go, then goes Back', n[0].value === '' && n[0].focused && !n[1].focused && n[1].stack === 'f:faqs' && n[2].stack === '', JSON.stringify(n))
    await k.ctx.close()

    // An answer longer than its page can be read to its end from the keyboard: the page of a note takes the keyboard
    // itself, and is named by its question (an answer may have nothing in it to press, so nothing else in it could).
    // Dom's of 2 Dec are short, and none runs past the page on a laptop: this is looked at where the longest of
    // them does, on a screen short enough that its window is too (900 by 480), and on a small phone (320 by 440).
    // (Both were 20 taller until 3 Dec, when that question became "Who’s it for?" (Dom) and its title a line shorter:
    // the answer's words are the same, and these are the sizes it runs past its page at by more than a line again)
    // (That answer lost its words about points on 1 Dec and is a line shorter for it: it runs 34 past its page
    // there, where it ran more, so what is asked is that it runs past by more than a line, 20)
    {
      const w = await A.open(browser, { device: { w: 900, h: 480, dpr: 1 }, base: BASE, query: 'still&open=faqs' })
      await up(w.page)
      await w.sleep(1300)
      // (the second question: by its row in the window's list, or, where a window this small is in its narrow form with
      // the list under the answer, by Next in its bar. It is narrow here since 3 Dec: with Netflix the desk's line is
      // five, which takes a second line on a desk this short, and the window is given less of it)
      const second = w.page.locator('.wf[data-app="notes"] .faq-row').nth(1)
      if (await second.isVisible()) await second.click()
      else await w.page.locator('.wf[data-app="notes"] button[aria-label="Next question"]').click()
      await w.sleep(300)
      const pane = w.page.locator('.wf[data-app="notes"] .faq__body')
      const said = await pane.evaluate((el) => ({ tab: el.tabIndex, role: el.getAttribute('role'), name: document.getElementById(el.getAttribute('aria-labelledby') || '')?.textContent?.trim() ?? null, scrolls: el.scrollHeight > el.clientHeight + 20 }))
      await pane.focus()
      await w.page.keyboard.press('End')
      await w.sleep(500)
      const read = await pane.evaluate((el) => ({ top: Math.round(el.scrollTop), end: el.scrollHeight - el.clientHeight, ring: el.matches(':focus-visible') ? getComputedStyle(el).outlineStyle : 'none' }))
      check('the desktop: the page of an answer longer than it takes the keyboard, is named by its question, and End reads it to its foot', said.tab === 0 && said.role === 'group' && said.name === 'Who’s it for?' && said.scrolls && read.top > 20 && Math.abs(read.top - read.end) <= 2 && read.ring === 'solid', JSON.stringify({ said, read }))
      await w.ctx.close()

      const ph = await A.open(browser, { device: { w: 320, h: 440, dpr: 1 }, base: BASE, query: 'still' })
      await A.unlock(ph.page)
      await A.at(ph.page, 'notes', ['f:faqs', 'n:1'])
      const page = ph.page.locator(`${front} [data-scroller]`)
      const psaid = await page.evaluate((el) => ({ tab: el.tabIndex, role: el.getAttribute('role'), name: document.getElementById(el.getAttribute('aria-labelledby') || '')?.textContent?.trim() ?? null, scrolls: el.scrollHeight > el.clientHeight + 40 }))
      await ph.page.keyboard.press('Tab')
      const onPage = await page.evaluate((el) => document.activeElement === el)
      await ph.page.keyboard.press('End')
      await ph.sleep(500)
      const pread = await page.evaluate((el) => ({ top: Math.round(el.scrollTop), end: el.scrollHeight - el.clientHeight }))
      check('the phone: a question\'s note takes Tab first, is named by its question, and End reads it to its foot', psaid.tab === 0 && psaid.role === 'group' && psaid.name === 'Who’s it for?' && psaid.scrolls && onPage && pread.top > 40 && Math.abs(pread.top - pread.end) <= 2, JSON.stringify({ psaid, onPage, pread }))
      // a note of the visitor's own has a field in it, which is what takes the keyboard there
      await A.at(ph.page, 'notes', [])
      await ph.page.locator(`${front} button[aria-label="New Note"]`).first().click()
      await ph.sleep(900)
      const own = await ph.page.locator(`${front} [data-scroller]`).evaluate((el) => ({ tab: el.getAttribute('tabindex'), field: !!el.querySelector('textarea, [contenteditable]') }))
      check('…and a note of the visitor\'s own keeps the keyboard in its field, not on its page', own.tab === null && own.field, JSON.stringify(own))
      await ph.ctx.close()
    }

    // MK-17: the desktop's search field is dir="auto" too
    const d = await A.open(browser, { device: 'laptop', base: BASE, query: 'still&open=portfolio' })
    await up(d.page)
    await d.sleep(1200)
    check('MK-17 the desktop\'s search field is dir="auto"', (await d.page.locator('.wf[data-app="finder"] .search__input').getAttribute('dir')) === 'auto')
    await d.page.locator('.wf[data-app="finder"] .search__input').fill('x'.repeat(300))
    await d.sleep(200)
    const cutTo = (await d.page.locator('.wf[data-app="finder"] .pf__none b').innerText()).length
    check('MK-6 a long word searched for is said back cut short', cutTo < 70, String(cutTo))
    await d.ctx.close()
  }

  // ---------- Founders and their companies lead to each other; a link opens one reply; searches fold ----------
  {
    // A link to a company far down the list: it is selected and in sight, and its preview has the way to what its founder said
    const t = await desk('open=portfolio&at=living-carbon')
    const p = t.page
    const win = p.locator('.wf[data-app="finder"]')
    const seen = await p.evaluate(() => { const box = document.querySelector('.wf[data-app="finder"] .pf__icons'); const tile = box.querySelector('[data-company="Living Carbon"]'); const b = box.getBoundingClientRect(), r = tile.getBoundingClientRect(); return { selected: tile.getAttribute('aria-selected'), inSight: r.top >= b.top && r.bottom <= b.bottom } })
    check('a company a link names is selected and brought into sight in the window', seen.selected === 'true' && seen.inSight, JSON.stringify(seen))
    const voices = await win.locator('.pf-preview__voice-text').allInnerTexts()
    check('its preview has the way to what its founder said', voices.length === 1 && voices[0].replace(/\s+/g, ' ') === 'Maddie Hall in Testimonials', voices.join(' | ').replace(/\s+/g, ' '))
    await win.locator('[data-company="Hadrian"]').click()
    await t.sleep(200)
    check('a company nobody in the conversation speaks for has no such row', (await win.locator('.pf-preview__voice').count()) === 0)
    await win.locator('[data-company="Lula"]').click()
    await t.sleep(200)
    // (Lula had two founders in the conversation until 27 Nov, when one's reply was taken out: no company has two now)
    check('a company has a row for each of its founders in the conversation: Lula, one', (await win.locator('.pf-preview__voice-text b').allInnerTexts()).join() === 'Matthew Vega-Sanz')
    await win.locator('[data-company="Living Carbon"]').click()
    await win.locator('.pf-preview__voice').click()
    await t.sleep(2600)
    const at = await p.evaluate(() => { const sc = document.querySelector('.wf[data-app="messages"] .chat__scroll'); const b = sc?.querySelector('[data-person="5"]'); if (!sc || !b) return null; const r = sc.getBoundingClientRect(), q = b.getBoundingClientRect(); return { inSight: q.top >= r.top && q.top < r.bottom - 40, front: [...document.querySelectorAll('.wf[data-app]')].filter((w) => !w.hasAttribute('inert') && getComputedStyle(w).visibility !== 'hidden').sort((x, y) => Number(getComputedStyle(y).zIndex || 0) - Number(getComputedStyle(x).zIndex || 0))[0]?.dataset.app } })
    check('pressed, the conversation comes to the front at her reply', !!at && at.inSight && at.front === 'messages', JSON.stringify(at))
    // (Meanwhile the Portfolio window is left searching for something else, in another vertical)
    await p.click('[data-dock-app="finder"]')
    await t.sleep(500)
    await win.locator('.side-item', { hasText: 'Web3' }).click()
    await win.locator('.search__input').fill('rtfkt')
    await t.sleep(200)
    await p.click('[data-dock-app="messages"]')
    await t.sleep(500)
    // Her card in the details: the way back to the company, and a link to the reply
    await p.locator('.wf[data-app="messages"] button', { hasText: 'Details' }).first().click()
    await t.sleep(500)
    await p.locator('[data-person-row="5"]').click()
    await t.sleep(300)
    const rows = await p.locator('.details .details__row').allInnerTexts()
    check('her card: Show in Testimonials, Copy Link to Reply, and her company in the Portfolio', rows.map((r) => r.trim()).join(' | ') === 'Show in Testimonials | Copy Link to Reply | Show Living Carbon in Portfolio', rows.join(' | '))
    await p.locator('.details__row', { hasText: 'Copy Link to Reply' }).click()
    await t.sleep(200)
    const copied = await p.evaluate(() => navigator.clipboard.readText()).catch(() => '')
    check('Copy Link to Reply copies a link that names her, and says so', /[?&]open=chat&at=maddie-hall$/.test(copied) && !/still/.test(copied) && /Link Copied/.test(await p.locator('.details').innerText()), copied)
    // (Someone whose company is not in the portfolio has no such row)
    await p.locator('.details__back').click()
    await t.sleep(200)
    await p.locator('[data-person-row="0"]').click()
    await t.sleep(300)
    check('someone whose company is not in the portfolio has no row for one', !(await p.locator('.details .details__row').allInnerTexts()).some((r) => /Portfolio/.test(r)))
    await p.locator('.details__back').click()
    await t.sleep(200)
    await p.locator('[data-person-row="5"]').click()
    await t.sleep(300)
    // The window was searching for something else, in another vertical: it gives way to show the company
    await p.locator('.details__row', { hasText: 'in Portfolio' }).click()
    await t.sleep(900)
    const shown = await p.evaluate(() => ({ name: document.querySelector('.wf[data-app="finder"] .pf-preview__name')?.textContent, query: document.querySelector('.wf[data-app="finder"] .search__input').value, heading: document.querySelector('.wf[data-app="finder"] .heading')?.textContent }))
    check('Show … in Portfolio shows the company whatever the window was showing: the search is over, and the vertical gives way to All', shown.name === 'Living Carbon' && shown.query === '' && shown.heading === 'All', JSON.stringify(shown))
    // Searches read past the apostrophe a keyboard types and the accents nobody does
    await win.locator('.search__input').fill('world’s')
    await t.sleep(200)
    const curly = await win.locator('[data-company]').count()
    await win.locator('.search__input').fill("world's")
    await t.sleep(200)
    const straight = await win.locator('[data-company]').count()
    check('the portfolio’s search finds a typeset apostrophe typed plain', curly > 0 && straight === curly, `${curly} ${straight}`)
    check('no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
    await t.ctx.close()

    // A link to one reply opens the conversation at it, before anyone has replied
    const l = await A.open(browser, { device: 'laptop', base: BASE, query: 'open=chat&at=tony-hawk' })
    await up(l.page)
    await l.sleep(4500)
    const landed = await l.page.evaluate(() => { const sc = document.querySelector('.wf[data-app="messages"] .chat__scroll'); const who = [...sc.querySelectorAll('[data-person]')]; const b = who.find((el) => /skateboarder/i.test(el.closest('.chat__scroll').querySelector(`[data-person="${el.dataset.person}"]`)?.previousElementSibling?.textContent ?? '')) ; const all = who.length; const names = [...sc.querySelectorAll('*')].filter((el) => el.children.length === 0 && /^Tony Hawk/.test(el.textContent)); const r = sc.getBoundingClientRect(); const n = names[0]?.getBoundingClientRect(); return { all, named: names.length, inSight: !!n && n.top >= r.top && n.top < r.bottom - 60 } })
    check('a link to one person’s reply brings everyone in and opens the conversation at what they said', landed.all === 80 && landed.named >= 1 && landed.inSight, JSON.stringify(landed))
    await l.ctx.close()
  }

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'ALL PASS')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
