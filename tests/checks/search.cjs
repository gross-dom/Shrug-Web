// S2: Home Screen search. What it puts first for the site's own nouns and for what a founder types, what is left to
// press when it finds nothing, where the field sits with no Dock under it, the clear button's reach, and what the
// field and its list say to a screen reader.
//   node search.cjs [base]
const A = require('./lib.cjs')
const BASE = process.argv[2] || process.env.BASE || 'http://127.0.0.1:5173/'
let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail ? '  ' + detail : ''))
}
const home = async (t) => {
  await A.unlock(t.page)
  for (let i = 0; i < 3 && !(await t.page.$('.sb-home:not([data-locked])')); i++) { await t.page.waitForTimeout(1200); if (await t.page.$('.sb-lock:not([data-leaving])')) await A.unlock(t.page).catch(() => {}) }
}
const openSearch = async (t) => { await t.page.locator('.sb-search').click(); await t.page.waitForSelector('.spot-input'); await t.sleep(500) }
const type = async (t, text) => { await t.page.fill('.spot-input', text); await t.sleep(250) }
const read = (page) =>
  page.evaluate(() => {
    const row = (r) => ({ title: r.querySelector('.spot-row__title')?.textContent.trim(), sub: r.querySelector('.spot-row__sub')?.textContent.trim() ?? '', tag: r.tagName, href: r.getAttribute('href'), target: r.getAttribute('target') })
    const top = document.querySelector('.spot [data-top]')
    return {
      top: top ? row(top) : null,
      groups: [...document.querySelectorAll('.spot-group')].map((g) => ({ name: g.getAttribute('aria-label'), rows: [...g.querySelectorAll('.spot-row')].map(row) })),
      none: document.querySelector('.spot-none')?.textContent.trim() ?? null,
      status: document.querySelector('.spot [role="status"]')?.textContent.trim() ?? null,
    }
  })
const titles = (r) => r.groups.flatMap((g) => g.rows.map((x) => x.title))

;(async () => {
  const browser = await A.launch()
  let t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still' })
  await home(t)
  await openSearch(t)

  // ---- UX-13: what comes first ----
  const firsts = [
    ['portfolio', 'Contacts'], ['Portfolio', 'Contacts'], ['companies', 'Contacts'], ['contacts', 'Contacts'], ['faqs', 'Notes'], ['faq', 'Notes'], ['questions', 'Notes'],
    ['chat', 'Messages'], ['group chat', 'Messages'], ['testimonials', 'Testimonials'], ['drops', 'Own'], ['merch', 'Own'], ['vip', '.VIP'], ['VIP', '.VIP'], ['my vip', '.VIP'], ['.vip', '.VIP'], ['updates', 'Updates'], ['ws', 'WS'], ['WS', 'WS'], ['workspace', 'WS'], ['Workspace', 'WS'], ['chair', 'WS'], ['essays', 'Write'], ['inbox', 'Mail'],
    // ArtStore is Own and Books is Read (Dom, 30 Nov), and Workspace is WS (1 Dec): each is found by its new name, and
    // still by the one it had; Notes, which the desk called FAQs until then, is still found by that too
    ['own', 'Own'], ['Own', 'Own'], ['artstore', 'Own'], ['ArtStore', 'Own'], ['art store', 'Own'], ['read', 'Read'], ['Read', 'Read'], ['books', 'Read'], ['Books', 'Read'], ['book', 'Read'], ['library', 'Read'],
    ['one-pager', 'One-pager'], ['one pager', 'One-pager'], ['onepager', 'One-pager'], ['deck', 'One-pager'],
    ['contact', 'Get in Touch'], ['email', 'Get in Touch'], ['reach', 'Get in Touch'], ['pitch', 'Get in Touch'], ['apply', 'Get in Touch'], ['intro', 'Get in Touch'],
    ['varda', 'Varda'], ['kevin', 'Kevin Olusola'],
    // Shrug itself, by its name, by a word for who is behind it or by a partner's name: its own card in Contacts
    ['shrug', 'Shrug Capital'], ['Shrug Capital', 'Shrug Capital'], ['about', 'Shrug Capital'], ['about shrug', 'Shrug Capital'], ['team', 'Shrug Capital'], ['who', 'Shrug Capital'], ['partners', 'Shrug Capital'],
    ['niv', 'Shrug Capital'], ['niv dror', 'Shrug Capital'], ['dom santry', 'Shrug Capital'], ['santry', 'Shrug Capital'],
    // a question is found by its own words: the one the desktop's menu leads to (What is Shrug.VIP?, Dom, 2 Dec) as any other
    ['what is shrug.vip', 'What is Shrug.VIP?'], ['What is Shrug.VIP?', 'What is Shrug.VIP?'], ['shrug.vip', 'What is Shrug.VIP?'], ['what is', 'What is Shrug.VIP?'],
    // …and "new" finds the one on what drops next, which has the word (it is no longer the way to a note on what is new: see below)
    ['new', 'How will I know when something new drops?'], ['who’s it for', 'Who’s it for?'], ['building something', 'I’m building something. How do I tell you about it?'],
  ]
  for (const [q, want] of firsts) {
    await type(t, q)
    const r = await read(t.page)
    check(`"${q}" -> Top Hit ${want}`, r.top?.title === want, `got ${r.top?.title ?? 'none'} · ${r.status}`)
  }
  // "points" was a word for My VIP, whose line said them, until points were taken out of the product (Dom, 1 Dec:
  // "Remove points within the product entirely"). It is no word for it now, nor is "balance", and nothing that is
  // found for either is My VIP or says points
  for (const q of ['points', 'balance']) {
    await type(t, q)
    const r = await read(t.page)
    const all = [r.top, ...r.groups.flatMap((g) => g.rows)].filter(Boolean)
    check(`"${q}" does not find .VIP: there are no points in the product, and nothing found says them`, !all.some((row) => row.title === '.VIP' || /\bpoints\b|\bpts\b|balance/i.test(`${row.title} ${row.sub}`)), all.map((row) => `${row.title} (${row.sub})`).join(' / ').slice(0, 300) || (r.none ?? ''))
  }
  // What is new. "what's new", "new" and "shrug v" were set aside for the question that says what is different about
  // the fund, which was put first for them. The FAQs are Dom's ten about Shrug.VIP now (2 Dec) and none of them is that
  // question, so no words are set aside for a question any more (src/phone/Spotlight.tsx): they find what has them and
  // no more. Nothing has "what's new" or "shrug v", and what is left to press is what is left whenever nothing is found
  for (const q of ["what's new", 'what’s new', 'whats new', 'shrug v']) {
    await type(t, q)
    const r = await read(t.page)
    const all = [r.top?.title, ...titles(r)].filter(Boolean)
    check(`"${q}" finds no note on what is new: the FAQs have none now, and nothing else has the words`, r.top === null && /^No Results/.test(r.none ?? '') && all.join(' | ') === 'One-pager | Ask in Messages' && !all.some((title) => /different about|Shrug V\b|What’s New/i.test(title)), `${r.top?.title ?? 'no top hit'} · ${all.join('/')} · ${r.none}`)
  }
  // The phone has no Settings app: nothing of one is found, by its name or by what it used to hold
  for (const q of ['settings', 'privacy', 'notifications', 'auto-lock', 'haptics']) {
    await type(t, q)
    const found = await read(t.page)
    const all = [found.top?.title, ...titles(found)].filter(Boolean)
    check(`"${q}" finds nothing of Settings: the phone has none`, !all.some((title) => /^(Settings|Shrug Capital|About|Notifications|Display & Brightness|Sounds & Haptics|Privacy & Security)$/.test(title)), all.join('/').slice(0, 120))
  }
  // the other name is said under the app's own
  await type(t, 'portfolio')
  let r = await read(t.page)
  check('"portfolio": Contacts says it is the Portfolio', /Portfolio/.test(r.top?.sub || ''), r.top?.sub)
  check('"portfolio": Apps and Top Hit come before what is in Messages', r.groups[0]?.name === 'Top Hit' && r.groups.findIndex((g) => g.name === 'Messages') > 0, r.groups.map((g) => g.name).join(' > '))
  await type(t, 'shrug')
  r = await read(t.page)
  check('"shrug": Shrug’s own card, called what Contacts calls it, with the questions about Shrug still listed', r.top?.sub === 'My Card' && r.top?.tag === 'BUTTON' && titles(r).includes('What is Shrug.VIP?') && titles(r).includes('How do Shrug and VIP fit together?'), `${r.top?.sub} · ${titles(r).slice(0, 8).join('/')}`)
  await type(t, 'dom')
  r = await read(t.page)
  check('"dom": found by a partner’s name, the card says who the partners are', r.top?.title === 'Shrug Capital' && r.top?.sub === 'Niv Dror, Dom Santry', JSON.stringify(r.top))
  // Shrug's card does not take over what only begins like the words for it; and "what", which begins the words for
  // what is new, finds the questions that begin with it, the first of them first
  await type(t, 'sh')
  r = await read(t.page)
  check('"sh": two letters are not yet Shrug’s card', !!r.top && r.top.title !== 'Shrug Capital', r.top?.title)
  await type(t, 'what')
  r = await read(t.page)
  check('"what": the conversation that begins with it (What Intelligence Doesn’t Buy, in Messages since 3 Dec), then the questions that do, and no note on what is new', r.top?.title === 'What Intelligence Doesn’t Buy' && titles(r).includes('What is Shrug.VIP?') && titles(r).includes('What is Workspace?') && ![r.top?.title, ...titles(r)].some((title) => /different about|Shrug V\b/.test(title ?? '')), `${r.top?.title} · ${titles(r).slice(0, 6).join('/')}`)
  // the portfolio's own rule for a short search holds here: a company is found by what begins with it, not by
  // where the letters fall inside a word ("ai" is in Luminai, and in the Mountain water of Liquid Death's line)
  await type(t, 'ai')
  r = await read(t.page)
  const ai = [r.top?.title, ...(r.groups.find((g) => g.name === 'Contacts')?.rows.map((x) => x.title) ?? [])]
  check('"ai": the companies found are the name that begins with it and the AI vertical, not Luminai or Liquid Death', ai.includes('Aidaly') && ai.includes('PlaygroundAI') && ai.includes('Outtake') && !ai.includes('Luminai') && !ai.includes('Liquid Death'), ai.join('/'))
  await type(t, 'testimonials')
  r = await read(t.page)
  check('"testimonials": the conversation of that name first, and Messages listed', r.top?.title === 'Testimonials' && [r.top?.title, ...titles(r)].includes('Messages'), `${r.top?.title} · ${titles(r).slice(0, 6).join('/')}`)
  await A.shot(t.page, 'fix-s2-search-shrug')
  await type(t, 'drops')
  r = await read(t.page)
  // Own (ArtStore until 30 Nov) is what VIP was: found first by its names and by the site's word for what it is about, as the app it is
  // on the Home Screen. The drops themselves were what VIP's old app held, and with that gone there is no list of them to find
  check('"drops": Own first, the phone’s own app (no link out), with what it sells under its name', r.top?.title === 'Own' && r.top.tag === 'BUTTON' && r.top.href === null && r.top.sub === 'Art for your walls', JSON.stringify(r.top))
  check('"drops": no drop is listed, and no group of them; the conversation of that name is under Messages', !r.groups.some((g) => g.name === 'VIP' || g.name === 'ArtStore' || g.name === 'Own') && !titles(r).some((title) => /Billboards|Deep Tech Mat|Shrug Calendar|VC Puzzle/.test(title)) && r.groups.find((g) => g.name === 'Messages')?.rows.some((x) => x.title === 'Drops'), r.groups.map((g) => g.name + ':' + g.rows.map((x) => x.title).join('/')).join(' '))
  // (Creator Brands and Portfolio were conversations in Messages too, until Dom's note of 1 Dec: their posts are in
  // the desktop's Hall of Fame now, and the phone finds no conversation of either name. "creator" was held to find
  // the first of them as its top hit; "portfolio" finds Contacts, as it always has)
  for (const q of ['creator', 'creator brands', 'portfolio']) {
    await type(t, q)
    r = await read(t.page)
    check(`"${q}" finds no conversation called Creator Brands or Portfolio: Messages has Testimonials and Drops`, r.top?.title !== 'Creator Brands' && !(r.groups.find((g) => g.name === 'Messages')?.rows ?? []).some((x) => /^(Creator Brands|Portfolio)$/.test(x.title)), r.groups.map((g) => g.name + ':' + g.rows.map((x) => x.title).join('/')).join(' ').slice(0, 200))
  }
  // The two stores that were renamed on 30 Nov (Dom: ArtStore is Own, Books is Read) are found by the name each
  // has now and by the one it had. What is found is the one app, under its new name and with the desk's line
  // for it under that; the old name is nowhere in what is listed
  for (const [q, title, sub] of [['own', 'Own', 'Art for your walls'], ['artstore', 'Own', 'Art for your walls'], ['read', 'Read', 'Books from Shrug'], ['books', 'Read', 'Books from Shrug']]) {
    await type(t, q)
    r = await read(t.page)
    const all = [r.top?.title, ...titles(r)].filter(Boolean)
    check(`"${q}": ${title} first, the phone’s own app (no link out), with what it is under its name, and nothing listed as ArtStore or Books`, r.top?.title === title && r.top.tag === 'BUTTON' && r.top.href === null && r.top.sub === sub && all.filter((found) => found === title).length === 1 && !all.some((found) => /^(ArtStore|Art Store|Books)$/.test(found)), `${JSON.stringify(r.top)} · ${all.join('/').slice(0, 120)}`)
  }
  await type(t, 'deep')
  r = await read(t.page)
  check('"deep": the companies of that vertical, and no drop of that name', titles(r).includes('Varda') && !titles(r).includes('Deep Tech Mat') && r.top?.title !== 'Deep Tech Mat', `${r.top?.title ?? 'no top'} · ${titles(r).join('/').slice(0, 120)}`)
  for (const q of ['photos', 'videos', 'albums']) {
    await type(t, q)
    r = await read(t.page)
    // (the stores by the names they have now, Own and Read, and by the ones they had)
    check(`"${q}": neither VIP nor a store is found by what VIP's app held`, !['VIP', 'Own', 'Read', 'ArtStore', 'Books', 'Workspace', 'WS'].includes(r.top?.title) && !titles(r).some((title) => ['VIP', 'Own', 'Read', 'ArtStore', 'Books', 'Workspace', 'WS'].includes(title)), `${r.top?.title ?? 'no top'} · ${titles(r).join('/').slice(0, 80)}`)
  }
  await type(t, 'appl')
  r = await read(t.page)
  check('"appl": the way to Shrug is listed', [r.top?.title, ...titles(r)].includes('Get in Touch'))
  await type(t, 'app')
  r = await read(t.page)
  check('"app": it is not', ![r.top?.title, ...titles(r)].includes('Get in Touch'))
  // the way to Shrug is the way there is: with no address to write to yet, the one-pager, which is an app of
  // the phone's own (27 Nov), so it is something to press and not a link out
  await type(t, 'contact')
  r = await read(t.page)
  check('"contact": Get in Touch leads to the way there is (today the one-pager, the phone’s own app: no link out)', r.top?.title === 'Get in Touch' && r.top?.sub === 'Start with the one-pager' && r.top?.tag === 'BUTTON' && r.top?.href === null, JSON.stringify(r.top))
  await A.shot(t.page, 'fix-s2-search-contact')

  // ---- UX-13: nothing found ----
  await type(t, 'zzzz')
  r = await read(t.page)
  const instead = r.groups.flatMap((g) => g.rows)
  check('"zzzz": No Results, and two things to press', /No Results/.test(r.none || '') && instead.length === 2 && instead[0].title === 'One-pager' && instead[0].tag === 'BUTTON' && instead[0].href === null && instead[1].title === 'Ask in Messages', JSON.stringify({ none: r.none, instead }))
  check('…said to a screen reader in a few words', r.status === 'No results for zzzz', r.status)
  await A.shot(t.page, 'fix-s2-search-none')
  await t.page.locator('.spot-row', { hasText: 'Ask in Messages' }).click(); await t.sleep(1200)
  let s = await A.state(t.page)
  check('"Ask in Messages" opens Testimonials', s.place?.app === 'messages' && s.place.stack.join() === 'c:group', JSON.stringify(s.place))
  await A.at(t.page, null, [])

  // ---- Return ----
  await openSearch(t)
  await type(t, 'varda')
  await t.page.keyboard.press('Enter'); await t.sleep(1300)
  s = await A.state(t.page)
  check('Return with results opens the first (Varda, at its card in Contacts)', s.place?.app === 'finder' && s.place.stack.join() === 'co:Varda' && s.place.sheet === null, JSON.stringify(s.place))
  await A.at(t.page, null, [])
  await openSearch(t)
  await type(t, 'shrug')
  await t.page.keyboard.press('Enter'); await t.sleep(1300)
  s = await A.state(t.page)
  const mine = await t.page.locator('.sb-slot[data-front] .ios-page[data-pos="top"] .contact-head__name').innerText().catch(() => '')
  check('Return on "shrug" opens Shrug’s own card in Contacts', s.place?.app === 'finder' && s.place.stack.join() === 'me' && mine.trim() === 'Shrug Capital', `${JSON.stringify(s.place)} ${mine}`)
  await A.at(t.page, null, [])
  await openSearch(t)
  // (a question found and pressed opens as its note. This was held with "what's new", which led to the question on what
  // is different about Shrug V; that question is not among Dom's ten of 2 Dec, and "new" finds the one that has the word)
  await type(t, 'new')
  await t.page.locator('.spot [data-top]').click(); await t.sleep(1300)
  s = await A.state(t.page)
  const note = await t.page.locator('.sb-slot[data-front] .ios-page[data-pos="top"] .notes-note__title').innerText().catch(() => '')
  // (it is the sixth of the nine, `n:5`: it was the seventh of ten until the question about points went, on 1 Dec)
  check('"new", pressed, opens the note of the question that has the word: How will I know when something new drops?', s.place?.app === 'notes' && s.place.stack.join() === 'f:faqs,n:5' && note.trim() === 'How will I know when something new drops?', `${JSON.stringify(s.place)} ${note}`)
  await A.at(t.page, null, [])
  await openSearch(t)
  await type(t, "what's new")
  await t.page.keyboard.press('Enter'); await t.sleep(400)
  s = await A.state(t.page)
  check('"what\'s new" and Return: there is no note on what is new to open, so nothing opens and search stays up with the two ways on', (s.place?.app ?? null) === null && !!(await t.page.$('.spot:not([data-leaving]) .spot-none')) && (await t.page.locator('.spot-row').count()) === 2, JSON.stringify(s.place))
  await type(t, 'zzzz')
  await t.page.keyboard.press('Enter'); await t.sleep(400)
  check('Return with nothing found changes nothing', !!(await t.page.$('.spot:not([data-leaving]) .spot-none')))
  await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('ArrowDown'); await t.sleep(150)
  const onAsk = await t.page.evaluate(() => document.querySelector('[data-spot-item][data-active]')?.textContent.trim())
  check('…the arrows reach the two rows', /Ask in Messages/.test(onAsk || ''), onAsk)
  // Return on a link: a tab of its own, and search closes behind it
  await type(t, 'one-pager')
  // (the one-pager and My VIP are apps of the phone's own since 27 Nov: Return opens the app, and no tab)
  {
    const tabs = t.ctx.pages().length
    await t.page.keyboard.press('Enter')
    await t.sleep(1500)
    check('Return on the one-pager opens it on the phone, the app, in no tab of its own', t.ctx.pages().length === tabs && (await A.state(t.page)).place?.app === 'preview' && (await t.page.locator('.sb-slot[data-front][data-app="preview"] .pp-page').count()) === 2, JSON.stringify((await A.state(t.page)).place))
    check('…search is closed behind it', !(await t.page.$('.spot:not([data-leaving])')))
    await A.at(t.page, null, [])
    await openSearch(t)
    await type(t, 'vip')
    await t.page.keyboard.press('Enter')
    await t.sleep(1500)
    check('Return on "vip" opens .VIP, the app, in no tab of its own; search closes', t.ctx.pages().length === tabs && !(await t.page.$('.spot:not([data-leaving])')) && (await A.state(t.page)).place?.app === 'myvip', JSON.stringify({ tabs: t.ctx.pages().length - tabs, place: (await A.state(t.page)).place }))
    await A.at(t.page, null, [])
    // (and the two stores asked for by their old names open as the apps they are now: Own, and Read on its Book Store)
    for (const [q, app, title, heading] of [['artstore', 'store', 'Own', 'Own'], ['books', 'books', 'Read', 'Book Store']]) {
      await openSearch(t)
      await type(t, q)
      await t.page.keyboard.press('Enter')
      await t.sleep(1500)
      const opened = { tabs: t.ctx.pages().length - tabs, place: (await A.state(t.page)).place, heading: await t.page.locator(`.sb-slot[data-front][data-app="${app}"] .ios-page[data-pos="top"] .ios-large`).innerText().catch(() => null) }
      check(`Return on "${q}" opens ${title}, the app, in no tab of its own; search closes`, opened.tabs === 0 && !(await t.page.$('.spot:not([data-leaving])')) && opened.place?.app === app && opened.place.stack.length === 0 && opened.heading === heading, JSON.stringify(opened))
      await A.at(t.page, null, [])
    }
  }

  // ---- AX-11: what the field and the list say ----
  await openSearch(t)
  let ax = await t.page.evaluate(() => {
    const input = document.querySelector('.spot-input')
    const list = document.getElementById(input.getAttribute('aria-controls'))
    const items = [...document.querySelectorAll('[data-spot-item]')]
    return { role: input.getAttribute('role'), expanded: input.getAttribute('aria-expanded'), auto: input.getAttribute('aria-autocomplete'), list: list?.getAttribute('role'), label: list?.getAttribute('aria-label'), options: items.length, allOptions: items.every((i) => i.getAttribute('role') === 'option' && list.contains(i)), tabbable: items.filter((i) => i.tabIndex >= 0).length, live: document.querySelectorAll('.spot-scroll [aria-live]').length, groups: [...list.querySelectorAll('[role="group"]')].map((g) => g.getAttribute('aria-label')) }
  })
  // (twelve before anything is typed: the eight apps suggested, two rows of four as Dom asked on 30 Nov, and four things to try)
  check('AX-11 the field is a combobox with a listbox of options', ax.role === 'combobox' && ax.expanded === 'true' && ax.auto === 'list' && ax.list === 'listbox' && ax.options === 12 && ax.allOptions && ax.tabbable === 0, JSON.stringify(ax))
  await type(t, 'drops')
  await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('ArrowDown'); await t.sleep(150)
  ax = await t.page.evaluate(() => {
    const input = document.querySelector('.spot-input')
    const on = document.getElementById(input.getAttribute('aria-activedescendant') || '')
    return { on: on?.textContent.trim().slice(0, 30), role: on?.getAttribute('role'), selected: on?.getAttribute('aria-selected'), others: [...document.querySelectorAll('[role="option"][aria-selected="true"]')].length, focus: document.activeElement === input, status: document.querySelector('.spot [role="status"]').textContent.trim(), live: document.querySelectorAll('.spot-scroll [aria-live]').length, label: document.getElementById('spot-list').getAttribute('aria-label') }
  })
  check('AX-11 the arrows name the option they are on; the keyboard stays in the field', ax.role === 'option' && ax.selected === 'true' && ax.others === 1 && ax.focus, JSON.stringify(ax))
  check('…and what is announced is how many were found, not the list', /^\d+ results?$/.test(ax.status) && ax.live === 0 && ax.label === 'Results', JSON.stringify(ax))
  // Tab from the field goes to the buttons beside it, not into the list
  await t.page.keyboard.press('Tab'); const tab1 = await t.page.evaluate(() => document.activeElement.className)
  await t.page.keyboard.press('Tab'); const tab2 = await t.page.evaluate(() => document.activeElement.className)
  check('Tab leaves the list alone: Clear, then Close', /spot-field__clear/.test(tab1) && /spot-close/.test(tab2), tab1 + ' > ' + tab2)

  // ---- PH-12: the clear button ----
  await t.page.locator('.spot-input').focus()
  const reach = await t.page.evaluate(() => {
    const c = document.querySelector('.spot-field__clear').getBoundingClientRect()
    const hit = (x, y) => document.elementFromPoint(x, y)?.className ?? ''
    return { w: Math.round(c.width), left: hit(c.left - 9, c.top + c.height / 2), up: hit(c.left + c.width / 2, c.top - 9), down: hit(c.left + c.width / 2, c.bottom + 9) }
  })
  check('PH-12 the clear button answers a finger 9px off it on every side (44 across)', [reach.left, reach.up, reach.down].every((c) => /spot-field__clear/.test(c)), JSON.stringify(reach))
  await t.page.locator('.spot-field__clear').click(); await t.sleep(200)
  check('…and clearing keeps the caret in the field', await t.page.evaluate(() => document.activeElement === document.querySelector('.spot-input') && document.querySelector('.spot-input').value === ''))
  check('no errors', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // ---- PH-9: where the field sits with no Dock under it ----
  for (const [w, h, most] of [[568, 270, 32], [667, 325, 32], [760, 340, 32], [932, 430, 32], [320, 329, 32]]) {
    t = await A.open(browser, { device: { w, h, touch: true, dpr: 1 }, base: BASE, query: 'still&phone=hand' })
    await home(t)
    await A.at(t.page, null, [])
    await t.page.evaluate(() => document.querySelector('.sb-search').click()); await t.sleep(700)
    const m = await t.page.evaluate(() => {
      const f = document.querySelector('.spot-foot').getBoundingClientRect(), sc = document.querySelector('.spot-scroll').getBoundingClientRect(), bar = document.querySelector('.sb-homebar')?.getBoundingClientRect()
      return { under: Math.round(innerHeight - f.bottom), list: Math.round(sc.height), bar: bar ? Math.round(innerHeight - bar.top) : 0 }
    })
    // (On a finger's phone the field sits on search's own keyboard, which lies along the foot: what is under the field is the keyboard)
    const keys = await t.page.evaluate(() => { const k = document.querySelector('.kb')?.getBoundingClientRect(); const f = document.querySelector('.spot-foot').getBoundingClientRect(); return k ? { gap: Math.round(k.top - f.bottom), foot: Math.round(innerHeight - k.bottom) } : null })
    check(`PH-9 ${w}x${h}: the field sits on the keyboard at the foot (${m.under}px under it), ${m.list}px of results over it`, !!keys && keys.gap >= 6 && keys.gap <= 14 && keys.foot === 0 && m.list >= 30, JSON.stringify({ ...m, keys }))
    if (w === 667 || w === 320) await A.shot(t.page, `fix-s2-search-${w}x${h}`)
    await t.ctx.close()
  }
  // upright with room: still just above the Dock, where the Search pill is
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still' })
  await home(t)
  const pill = await t.page.evaluate(() => Math.round(document.querySelector('.sb-search').getBoundingClientRect().bottom))
  await openSearch(t)
  const field = await t.page.evaluate(() => Math.round(document.querySelector('.spot-foot').getBoundingClientRect().bottom))
  const kbTop = await t.page.evaluate(() => Math.round(document.querySelector('.kb').getBoundingClientRect().top))
  check('upright: the field sits on the keyboard, lower than half way down the screen, with the keyboard along the foot', kbTop - field >= 6 && kbTop - field <= 14 && field > 760 / 2, `${field} over ${kbTop} (the pill was at ${pill})`)
  await t.ctx.close()

  // ---- A short search finds what a word begins with, among people and questions as among companies ----
  // (With motion turned down the conversation is all there at once: everyone has replied, and can be found)
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still', reducedMotion: true })
  await home(t)
  await openSearch(t)
  await type(t, 'ai')
  let found = await read(t.page)
  const rows = [found.top, ...found.groups.flatMap((g) => g.rows)].filter(Boolean)
  // a word begins at the start, after anything that is not a letter or a figure, and at a capital inside a name run together (PlaygroundAI)
  const begun = (text) => /(^|[^a-z0-9])ai/i.test(text) || /[a-z]AI/.test(text)
  const inside = rows.filter((x) => !begun(`${x.title} ${x.sub}`)).map((x) => `${x.title} (${x.sub.slice(0, 40)})`)
  const people = found.groups.find((g) => g.name === 'Messages')?.rows.map((x) => x.title) ?? []
  check('"ai": nothing is found by letters inside a word: not the Chainsmokers, not a Co-Chair', rows.length > 3 && inside.length === 0 && !people.includes('Alex Pall') && !people.includes('Steve Pagliuca'), inside.join(' / ') || people.join('/'))
  check('"ai": a person is found by a word that begins with it (Mem.ai)', people.includes('Dennis Xu & Kevin Moody'), people.join('/'))
  await type(t, 'chainsmokers')
  found = await read(t.page)
  check('"chainsmokers": a longer search still finds it anywhere', [found.top?.title, ...titles(found)].includes('Alex Pall'), [found.top?.title, ...titles(found)].join('/'))
  // a question's title runs to a second line before it is cut short
  await type(t, 'building')
  await t.sleep(200)
  const long = await t.page.evaluate(() => [...document.querySelectorAll('.spot-row__title')].map((el) => ({ says: el.textContent.trim(), lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)), cut: el.scrollHeight > el.clientHeight + 1 || getComputedStyle(el).whiteSpace === 'nowrap' })).filter((x) => /building something/.test(x.says)))
  check('"building": a long question is set on two lines, whole', long.length === 1 && long[0].says === 'I’m building something. How do I tell you about it?' && long[0].lines === 2 && !long[0].cut, JSON.stringify(long))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'search: all ok')
  process.exit(failed ? 1 : 0)
})()
