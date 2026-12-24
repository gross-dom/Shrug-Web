// Mail (design/v1, "Mail"): email exchanges (the Human Studio's forty-six since 23 Dec: Niv's seven, and the Hall
// of Fame's thirty-nine; until then twenty templated ones), in a window drawn after Superhuman as it
// is (Dom's screenshots of it are the look) and driven as Superhuman is. Its keys move about, open, search and
// ask for the command palette. What can be done here is real and kept in the browser: Mark Done (and a Done
// split), Star, Mark Unread, Share (a link to the conversation). An email in a conversation opens and closes.
// The keys that would send, snooze or delete say that is not here. Reply opens Messages.
// Since Dom's list of 2 Dec: it asks for a password before it shows anything ("Superhuman app should be password
// protected"), held below with the checks' own password (lib.cjs, MAIL_LOCK: the site's is in no file); and its
// splits are All | Niv’s Emails | Hall of Fame. Since 8 Dec, Shrug's team can turn the password off in Settings
// ("Mail has a password. Add an option to remove it."), and then it opens with no door.
//   node mail.cjs http://127.0.0.1:4273/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  const M = '.wf[data-app="mail"]'
  // (`mail=open`: none is locked, so that what the inbox does is gone through as a visitor. The
  // locked ones, and what a visitor is shown of them, are investors.cjs's)
  const t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&mail=open' })
  const p = t.page
  await p.waitForTimeout(1600)
  const front = () => p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app ?? null)
  const inbox = () =>
    p.evaluate((M) => {
      const w = document.querySelector(M)
      const rows = [...w.querySelectorAll('.ml-row')]
      return { rows: rows.length, on: rows.findIndex((r) => r.classList.contains('on')), tabs: [...w.querySelectorAll('.ml-tabs button[role="tab"]')].map((b) => `${b.firstChild.textContent.trim()} ${b.querySelector('small').textContent}${b.classList.contains('on') ? '*' : ''}`).join(' | '), place: (() => { const h = w.querySelector('.ml-tabs--place h2'); return h ? `${h.firstChild.textContent.trim()} ${h.querySelector('small').textContent}` : null })(), pill: w.querySelector('.mlbar__pill')?.textContent.trim() ?? null, thread: !!w.querySelector('.ml-thread'), zero: !!w.querySelector('.ml-zero'), said: w.querySelector('.ml-said')?.textContent ?? null, pal: w.querySelectorAll('.ml-pal').length, held: document.activeElement?.className ?? '' }
    }, M)
  const key = async (k, wait = 180) => { await p.keyboard.press(k); await p.waitForTimeout(wait) }

  // ---- in the Dock, after Case Studies; opened, the inbox
  const dock = await p.evaluate(() => [...document.querySelectorAll('.dock [data-dock-item]')].map((b) => b.dataset.dockApp).join(' '))
  // (Case Studies stood before it until 2 Dec, when it went into Apps: Dom, "Put Case Studies within the Apps app")
  check('Mail is in the Dock after Notes, before WS and the stores', /notes mail workspace store books myvip$/.test(dock), dock)
  await p.click('.dock [data-dock-app="mail"]')
  await A.unlockMail(p)
  await p.waitForSelector(`${M}[data-open] .ml-row`, { timeout: 15000 })
  await p.waitForTimeout(600)
  const size = await p.evaluate((M) => { const r = document.querySelector(M).getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}` }, M)
  let s = await inbox()
  check('it opens 1180 by 740 on its inbox: forty-six rows, the first picked, and the keyboard in the window', size === '1180x740' && s.rows === 46 && s.on === 0 && /\bml\b/.test(s.held) && (await front()) === 'mail', JSON.stringify({ size, s }))
  // (Dom, 2 Dec: "The new category names inside the Superhuman app are: All | Niv’s Emails | Hall of Fame". Until then
  // they were All, Investments, Intros, Hires and Drops. The Hall of Fame's came on 23 Dec, with Niv's own)
  check('its splits are along the top, each with its count, All picked: All, Niv’s Emails and Hall of Fame; and no Done split, nothing being done yet', s.tabs === 'All 46* | Niv’s Emails 7 | Hall of Fame 39', s.tabs)
  const near = await p.evaluate((M) => { const b = document.querySelector(`${M} .ml-tabs button`); const r = document.createRange(); r.selectNodeContents(b.firstChild); return Math.round(b.querySelector('small').getBoundingClientRect().left - r.getBoundingClientRect().right) }, M)
  check('a count sits close against its split’s name', near >= 2 && near <= 6, String(near))
  const row = await p.evaluate((M) => {
    const w = document.querySelector(M)
    const rows = [...w.querySelectorAll('.ml-row')]
    const r = rows[1]
    const list = w.querySelector('.ml-list')
    return {
      h: Math.round(r.getBoundingClientRect().height),
      parts: [...r.children].map((c) => c.className || c.tagName).join(' '),
      chip: r.querySelector('.ml-chip').textContent,
      chipIs: r.querySelector('.ml-chip').className,
      chipIn: r.querySelector('.ml-chip').parentElement.className,
      date: r.querySelector('.d').textContent,
      month: [...list.querySelectorAll('.ml-row')].find((x) => x.id === 'mail-letter2')?.querySelector('.d').textContent ?? null,
      firstHead: getComputedStyle(rows[0], '::before').content,
      acts: rows[0].querySelectorAll('.ml-acts svg').length,
      tips: [...rows[0].querySelectorAll('.ml-acts [data-tip]')].map((x) => x.dataset.tip).join(' | '),
      hand: getComputedStyle(rows[1]).cursor,
      groups: rows.map((x) => x.dataset.group).filter(Boolean).join(' | '),
      wide: list.scrollWidth - list.clientWidth,
      pill: w.querySelector('.mlbar__pill').textContent.trim(),
      rail: w.querySelectorAll('.ml-rail button').length,
      pane: w.querySelector('.ml-pane').getAttribute('aria-label'),
      who: w.querySelector('.ml-pane .ml-who')?.textContent.trim().length > 0,
      readonly: w.querySelector('.ml-readonly').textContent.trim(),
      light: (() => { let el = w.querySelector('.ml-list'); while (el && /^rgba\(0, 0, 0, 0\)$|^transparent$/.test(getComputedStyle(el).backgroundColor)) el = el.parentElement; return el ? getComputedStyle(el).backgroundColor : '' })(),
    }
  }, M)
  check('its bar is one long pill that says where this is; under it the list, with no rail of icons beside it, and a pane about whoever the row is from', row.pill === 'All (46) - Mail' && row.rail === 0 && row.pane === 'About the sender' && row.who, JSON.stringify(row))
  check('a row is one line: who, a tag for what it is about before the subject and first line, and the day as Superhuman writes it; where no more than its month is known, the month alone', row.h >= 28 && row.h <= 40 && /^B s d$/.test(row.parts) && row.chip === 'introductions' && /\btopic\b/.test(row.chipIs) && row.chipIn === 's' && row.date === 'APR 22' && row.month === 'FEB' && row.wide <= 0, JSON.stringify(row))
  // (they go back to 1985: a year is the heading, over the first of them too, since a row has the day alone)
  check('the rows are under a heading for each year, the first of them too, and the row it is on offers Mark Done and the command palette (no clock)', /^2024 \| 2022 \| 2021( \| \d{4})+ \| 1985$/.test(row.groups) && row.groups.split(' | ').length === 19 && row.firstHead === '"2024"' && row.acts === 2 && row.tips === 'Mark Done | Mail Command', JSON.stringify({ groups: row.groups, firstHead: row.firstHead, acts: row.acts, tips: row.tips }))
  check('a row shows the pointing hand', row.hand === 'pointer', row.hand)
  check('it is light, as Superhuman is, and its pane says which key writes to Shrug', /^rgb\(2[45]\d, 2[45]\d, 2[45]\d\)$/.test(row.light) && /^C\s*writes to Shrug$/.test(row.readonly), JSON.stringify({ light: row.light, readonly: row.readonly }))

  // ---- moving about, as in Superhuman
  await key('j'); await key('j')
  s = await inbox()
  await key('k')
  check('J and K move down and up the rows', s.on === 2 && (await inbox()).on === 1)
  await key('ArrowDown')
  check('so do the arrows', (await inbox()).on === 2)
  await key('Tab')
  s = await inbox()
  const tagged = await p.evaluate((M) => [...document.querySelectorAll(`${M} .ml-row`)].map((r) => r.querySelector('.ml-chip')?.textContent ?? null), M)
  check('Tab goes to the next split: Niv’s Emails, and its seven, each with its tag', s.tabs.includes('Niv’s Emails 7*') && s.rows === 7 && s.on === 0 && tagged.join(' ') === 'investing introductions writing product investing product investing', JSON.stringify({ tabs: s.tabs, tagged }))
  check('the address names the split: ?open=mail&at=nivs-emails', /[?&]open=mail&at=nivs-emails$/.test(new URL(p.url()).search), new URL(p.url()).search)
  await key('Tab')
  s = await inbox()
  const fameNone = await p.evaluate((M) => document.querySelector(`${M} .ml-none`)?.textContent.trim() ?? null, M)
  check('Tab again goes to Hall of Fame, and its thirty-nine', s.tabs.includes('Hall of Fame 39*') && s.rows === 39 && fameNone === null && /at=hall-of-fame$/.test(new URL(p.url()).search), JSON.stringify({ tabs: s.tabs, rows: s.rows, fameNone }))
  await key('Tab')
  check('and Tab from the last goes round to All', (await inbox()).tabs.includes('All 46*'))
  await key('Tab')
  await key('Shift+Tab')
  check('Shift Tab goes back', (await inbox()).tabs.includes('All 46*') && (await inbox()).rows === 46)
  await key('g'); await key('i')
  check('G then I goes to the inbox', (await inbox()).on === 0 && (await inbox()).tabs.includes('All 46*'))

  // ---- what is not here says so, and changes nothing
  const refused = []
  for (const [k, says] of [['h', 'Nothing is snoozed.'], ['#', 'Nothing is deleted.'], ['f', 'Nothing is forwarded.'], ['Shift+M', 'Nothing is muted.']]) {
    await key(k, 250)
    const now = await inbox()
    refused.push({ k, ok: now.said === `Not here. ${says}` && now.rows === 46, said: now.said })
  }
  check('H, #, F and Shift M each say that is not here, and nothing changes', refused.every((r) => r.ok), JSON.stringify(refused.filter((r) => !r.ok)))
  await key('g'); await key('d', 250)
  check('G then D (Drafts) says what there is here', /inbox, Done and Starred here/.test((await inbox()).said ?? ''), String((await inbox()).said))

  // ---- what can be done here is real: Mark Done, Star, Mark Unread
  await key('g'); await key('i', 250)
  const firstId = await p.evaluate((M) => document.querySelector(`${M} .ml-row.on`).id, M)
  await key('e', 300)
  s = await inbox()
  check('E marks the conversation done: it leaves the inbox, and Done is not put among the splits along the top (it is gone to with G then E)', s.rows === 45 && /All 45\*/.test(s.tabs) && !/Done/.test(s.tabs) && s.place === null && s.said === 'Marked Done. Z brings it back.' && !(await p.evaluate(([M, id]) => !!document.querySelector(`${M} #${id}`), [M, firstId])), JSON.stringify(s))
  await key('g'); await key('e', 300)
  s = await inbox()
  const back = await p.evaluate((M) => document.querySelector(`${M} .ml-tabs__back`)?.getAttribute('aria-label'), M)
  check('G then E goes to Done, which has it: the bar says Done in the splits’ place, with the way back to the inbox, and the window’s title says so too', s.rows === 1 && s.tabs === '' && s.place === 'Done 1' && back === 'Back to the inbox' && /^Done \(1\) - Mail$/.test(s.pill ?? '') && (await p.evaluate(([M, id]) => !!document.querySelector(`${M} #${id}`), [M, firstId])), JSON.stringify({ ...s, back }))
  await p.locator(`${M} .ml-tabs__back`).click(); await p.waitForTimeout(250)
  s = await inbox()
  check('its back arrow is the inbox again', s.rows === 45 && /All 45\*/.test(s.tabs) && s.place === null, JSON.stringify(s))
  await key('z', 300)
  s = await inbox()
  check('Z brings it back to the inbox', s.rows === 46 && /All 46\*/.test(s.tabs) && !/Done/.test(s.tabs) && s.said === 'Moved back to the inbox.', JSON.stringify(s))
  await key('s', 250)
  s = await inbox()
  const starred = await p.evaluate((M) => ({ star: !!document.querySelector(`${M} .ml-row.on .ml-star`), tabs: [...document.querySelectorAll(`${M} .ml-tabs button`)].map((b) => b.firstChild.textContent.trim()).join(' ') }), M)
  check('S stars the conversation: a star on its row, and a Starred split', starred.star && / Starred$/.test(starred.tabs) && s.said === 'Starred.', JSON.stringify({ starred, said: s.said }))
  await key('s', 250)
  check('S again takes the star off, and the split goes', !(await p.evaluate((M) => !!document.querySelector(`${M} .ml-row.on .ml-star`), M)) && !/Starred/.test((await inbox()).tabs), (await inbox()).tabs)
  await key('u', 250)
  check('U marks it unread: its row is heavier, with a dot', await p.evaluate((M) => { const r = document.querySelector(`${M} .ml-row.on`); return r.classList.contains('unread') && !!r.querySelector('.ml-dot') }, M))
  await key('Shift+U', 250)
  check('Shift U marks it read again', !(await p.evaluate((M) => document.querySelector(`${M} .ml-row.on`).classList.contains('unread'), M)))
  // (kept in the browser: a reload has them)
  await key('j'); await key('e', 300)
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1600)
  await p.click('.dock [data-dock-app="mail"]'); await A.unlockMail(p); await p.waitForSelector(`${M}[data-open] .ml-row`, { timeout: 15000 }); await p.waitForTimeout(500)
  s = await inbox()
  check('what was marked done is still done after a reload', s.rows === 45 && !/Done/.test(s.tabs), s.tabs)
  await key('g'); await key('e', 300)
  check('and is in Done', (await inbox()).place === 'Done 1', JSON.stringify(await inbox()))
  await key('Shift+E', 300)
  s = await inbox()
  check('Shift E, in Done, puts it back: with nothing left in it, Done gives way to the inbox', s.rows === 46 && s.place === null && /All 46\*/.test(s.tabs), JSON.stringify(s))

  // ---- done from inside a conversation: on to the next one, not back to the list
  await key('g'); await key('i', 250)
  const order = await p.evaluate((M) => [...document.querySelectorAll(`${M} .ml-row`)].slice(0, 4).map((r) => r.querySelector('.s em').textContent), M)
  await key('Enter', 400)
  const openedOn = await p.evaluate((M) => document.querySelector(`${M} .ml-col h1`)?.textContent, M)
  await key('e', 400)
  let on = await p.evaluate((M) => ({ thread: !!document.querySelector(`${M} .ml-thread`), head: document.querySelector(`${M} .ml-col h1`)?.textContent ?? null, said: document.querySelector(`${M} .ml-said`)?.textContent ?? null }), M)
  check('E inside a conversation marks it done and goes straight on to the next one, as Superhuman does (not back to the list)', openedOn === order[0] && on.thread && on.head === order[1] && on.said === 'Marked Done. Z brings it back.', JSON.stringify({ order, openedOn, on }))
  await p.locator(`${M} .ml-does button[aria-label="Mark done"]`).click(); await p.waitForTimeout(400)
  on = await p.evaluate((M) => ({ thread: !!document.querySelector(`${M} .ml-thread`), head: document.querySelector(`${M} .ml-col h1`)?.textContent ?? null }), M)
  check('and so does its Mark Done button', on.thread && on.head === order[2], JSON.stringify(on))
  await key('Escape', 300)
  s = await inbox()
  check('back in the list, the two are gone from it and it is on the one that was open', s.rows === 44 && !s.thread && (await p.evaluate((M) => document.querySelector(`${M} .ml-row.on .s em`)?.textContent, M)) === order[2], JSON.stringify(s))
  await key('g'); await key('e', 300)
  await key('Shift+E', 300); await key('Shift+E', 300)
  await key('g'); await key('i', 250)
  s = await inbox()
  check('(both put back)', s.rows === 46, JSON.stringify(s))

  // ---- the row under the pointer is the row it is on, at once
  const rowBox = await p.locator(`${M} .ml-row`).nth(5).boundingBox()
  await p.mouse.move(rowBox.x + 260, rowBox.y + rowBox.height / 2, { steps: 3 }); await p.waitForTimeout(120)
  const swept = await p.evaluate((M) => { const rows = [...document.querySelectorAll(`${M} .ml-row`)]; const lit = (r) => getComputedStyle(r).backgroundColor !== 'rgba(0, 0, 0, 0)'; return { on: rows.findIndex((r) => r.classList.contains('on')), hovered: rows.findIndex((r) => r.matches(':hover')), keys: document.querySelector(`${M} .ml`).hasAttribute('data-keys'), acts: !!rows[5].querySelector('.ml-acts') } }, M)
  check('the pointer over a row makes it the row Mail is on (lit by the pointer itself, with what can be done to it at its end)', swept.on === 5 && swept.hovered === 5 && !swept.keys && swept.acts, JSON.stringify(swept))
  await key('j', 200)
  const byKeys = await p.evaluate((M) => { const rows = [...document.querySelectorAll(`${M} .ml-row`)]; return { on: rows.findIndex((r) => r.classList.contains('on')), keys: document.querySelector(`${M} .ml`).hasAttribute('data-keys'), under: getComputedStyle(rows[5]).backgroundColor } }, M)
  check('a key takes the list back from the pointer: J moves on, and the row the pointer is lying on is not lit', byKeys.on === 6 && byKeys.keys && byKeys.under === 'rgba(0, 0, 0, 0)', JSON.stringify(byKeys))
  await p.mouse.move(8, 8); await p.waitForTimeout(100)
  await key('g'); await key('i', 250)

  // ---- a conversation
  await key('j'); await key('Enter', 400)
  const thread = await p.evaluate((M) => {
    const w = document.querySelector(M)
    return {
      head: w.querySelector('.ml-col h1')?.textContent,
      led: [...(w.querySelector('.ml-led')?.children ?? [])].map((c) => c.textContent.trim()).join(' / '),
      folded: w.querySelectorAll('.ml-msg.fold').length,
      open: w.querySelectorAll('article.ml-msg').length,
      does: [...w.querySelectorAll('.ml-does button')].map((b) => b.getAttribute('aria-label') ?? b.textContent.trim()).join(' | '),
      back: w.querySelector('.ml-back')?.getAttribute('aria-label'),
      pane: w.querySelector('.ml-pane').getAttribute('aria-label'),
      pill: w.querySelector('.mlbar__pill').textContent.trim(),
      reply: w.querySelector('.ml-reply')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null,
      banner: /These twenty are for reading/.test(w.innerText),
    }
  }, M)
  // (none of the real ones says what it led to, so no line is under its subject: that line is still Settings' to give one of Niv's)
  check('Return opens the one it is on: a column with its subject, and no line under it of what it led to, nothing being said of that', thread.head === order[1] && thread.led === '' && thread.back === 'Back to inbox', JSON.stringify(thread))
  check('its one email is open, a card of its own; over it Share, Mark done, the command palette and the way on (no clock); and the pane is still about the sender', thread.folded === 0 && thread.open === 1 && thread.does === 'Share | Mark done | Command | Previous conversation | Next conversation' && thread.pane === 'About the sender', JSON.stringify(thread))
  check('nothing is written along its foot: no banner under the conversation (a reply is R, or the arrow on an email)', thread.reply === null && !thread.banner, JSON.stringify({ reply: thread.reply, banner: thread.banner }))
  // (one with four emails: Steve Jobs and Bruce Chizen's, "Recruiting", of May 2005)
  await key('Escape', 300)
  const four = await p.evaluate((M) => { const rows = [...document.querySelectorAll(`${M} .ml-row`)]; const at = rows.findIndex((r) => r.id === 'mail-letter51'); rows[at]?.scrollIntoView({ block: 'center' }); return at }, M)
  await p.locator(`${M} #mail-letter51`).click(); await p.waitForTimeout(400)
  await p.mouse.move(8, 8); await p.waitForTimeout(100)
  const long = await p.evaluate((M) => { const w = document.querySelector(M); return { head: w.querySelector('.ml-col h1')?.textContent, folded: w.querySelectorAll('.ml-msg.fold').length, open: w.querySelectorAll('article.ml-msg').length, sent: [...w.querySelectorAll('.ml-msg time')].map((x) => x.textContent).join(' | '), who: w.querySelector('article.ml-msg header b')?.textContent } }, M)
  check('in one with four emails, the earlier three are a line each and the newest is open; each says when it was sent in its own words, and the open one who it was from and to', four > 0 && long.head === 'Recruiting' && long.folded === 3 && long.open === 1 && long.sent === 'May 26, 2005 | May 26, 2005, 4:15 PM | May 26, 2005, 6:27 PM | May 27, 2005, 8:53 PM' && long.who === 'Bruce Chizen to Steve Jobs', JSON.stringify({ four, long }))
  await p.locator(`${M} .ml-msg.fold`).first().click()
  await p.waitForTimeout(200)
  check('an earlier email opens out when it is pressed', (await p.evaluate((M) => ({ closed: document.querySelectorAll(`${M} .ml-msg.fold`).length, open: document.querySelectorAll(`${M} article.ml-msg`).length }), M)).open === 2)
  await p.locator(`${M} article.ml-msg .ml-fold`).first().click()
  await p.waitForTimeout(200)
  check('and an open email closes to its line again when its head is pressed', (await p.evaluate((M) => document.querySelectorAll(`${M} article.ml-msg`).length, M)) === 1)
  // Share: a link that opens this conversation on the desk
  await t.ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  await p.locator(`${M} .ml-does .t`).click()
  await p.waitForTimeout(350)
  const shared = { said: (await inbox()).said, link: await p.evaluate(() => navigator.clipboard.readText().catch(() => '')), at: new URL(p.url()).searchParams.get('at') }
  check('Share copies a link to this conversation, which the address names', shared.said === 'Link copied. It opens this conversation here.' && /[?&]open=mail/.test(shared.link) && /[?&]at=letter51\b/.test(shared.link) && shared.at === 'letter51', JSON.stringify(shared))
  const tip = await p.evaluate((M) => { const b = document.querySelector(`${M} .ml-does .t`); return { tip: b.dataset.tip, keys: b.dataset.keys, hand: getComputedStyle(b).cursor } }, M)
  check('what can be pressed there says what it is and its key, and shows the pointing hand', tip.tip === 'Share Conversation' && tip.keys === '⌘ S' && tip.hand === 'pointer', JSON.stringify(tip))
  await key('j', 300)
  const next = await p.evaluate((M) => document.querySelector(`${M} .ml-col h1`)?.textContent, M)
  check('J goes on to the next conversation', !!next && next !== long.head, String(next))
  await p.locator(`${M} .ml-does button[aria-label="Command"]`).click()
  await p.waitForTimeout(300)
  check('the lightning bolt over a conversation opens Mail Command', (await inbox()).pal === 1)
  await key('Escape', 250)
  await key('Escape', 300)
  s = await inbox()
  check('Escape goes back to the inbox, on the row that was open', !s.thread && s.on === four + 1, JSON.stringify({ four, on: s.on, thread: s.thread }))

  // ---- the command palette
  await key('Control+k', 350)
  const pal = await p.evaluate((M) => { const el = document.querySelector(`${M} .ml-pal`); return { role: el?.getAttribute('role'), name: el?.getAttribute('aria-label'), held: document.activeElement?.getAttribute('role'), list: [...el.querySelectorAll('li')].map((li) => `${li.querySelector('span').textContent} ${[...li.querySelectorAll('kbd')].map((k) => k.textContent).join('')}${li.classList.contains('on') ? '*' : ''}`) } }, M)
  check('Command K opens the palette, the keyboard in its field, on what can be done here: Mark Done, Star, Mark Unread, Search, Write to Shrug', pal.role === 'dialog' && pal.name === 'Command' && pal.held === 'combobox' && pal.list.join(' | ') === 'Mark Done E* | Star S | Mark Unread U | Search Mail / | Write to Shrug C', pal.list.join(' | '))
  await p.keyboard.type('star')
  await p.waitForTimeout(250)
  const found = await p.evaluate((M) => [...document.querySelectorAll(`${M} .ml-pal li`)].map((li) => li.querySelector('span')?.textContent).join(' | '), M)
  await key('Enter', 300)
  s = await inbox()
  check('typed into, it finds commands by name, and only ones that can be done here; run, it is done', /^Star \| Go to Starred$/.test(found) && s.pal === 0 && s.said === 'Starred.', JSON.stringify({ found, said: s.said }))
  await key('s', 250)
  check('and the keyboard is back in the window', /\bml\b/.test(s.held), s.held)

  // ---- search
  await key('/', 300)
  // (before anything is typed its pane offers what would find something: the tags most of them carry, and the people most are with)
  const tips = await p.evaluate((M) => [...document.querySelectorAll(`${M} .ml-tips > div`)].map((d) => `${d.querySelector('dt').textContent.trim()}: ${d.querySelector('dd').textContent.trim()}`), M)
  check('its pane offers words that find something: four tags, and four of the people', tips.length === 8 && tips.slice(0, 4).every((tip) => /^([a-z]+): tagged \1$/.test(tip)) && tips[0] === 'founding: tagged founding' && tips.slice(4).every((tip) => /^[a-z ]+: with [A-Z]/.test(tip)) && tips.includes('steve jobs: with Steve Jobs'), tips.join(' | '))
  await p.keyboard.type('anduril')
  await p.waitForTimeout(250)
  s = await inbox()
  check('/ searches Mail as it is typed', s.rows === 2 && (await p.evaluate(() => document.activeElement?.closest('label')?.textContent.trim())) === 'Search Mail', JSON.stringify(s))
  // (every word of an email is looked through, not its row alone: these three are in the body of one whose subject is "subletter")
  await p.keyboard.press('Control+a'); await p.keyboard.type('bed and breakfast')
  await p.waitForTimeout(250)
  const inBody = await p.evaluate((M) => [...document.querySelectorAll(`${M} .ml-row`)].map((r) => `${r.id}: ${r.querySelector('.s em').textContent}`).join(' | '), M)
  check('it looks through every word of an email, not its row alone', inBody === 'mail-letter1: subletter', inBody)
  await p.keyboard.press('Control+a'); await p.keyboard.type('zzqx')
  await p.waitForTimeout(250)
  const none = await p.evaluate((M) => document.querySelector(`${M} .ml-none`)?.textContent.trim() ?? null, M)
  check('and says so in one line when nothing has the words', none === 'Nothing in Mail says “zzqx”.', String(none))
  await key('Escape', 250)
  check('Escape ends the search, and all forty-six are back', (await inbox()).rows === 46)

  // ---- every key, on one sheet
  await key('?', 300)
  const sheet = await p.evaluate((M) => { const el = document.querySelector(`${M} .ml-sheet`); return { name: el?.getAttribute('aria-label'), groups: [...el.querySelectorAll('h3')].map((h) => h.textContent).join(' | '), lines: el.querySelectorAll('li').length, f6: /F6/.test(el.textContent) } }, M)
  check('? opens every key Mail answers to, in its groups, with the way out of the window', sheet.name === 'Keyboard shortcuts' && sheet.groups === 'Move about | In a conversation | Yours to do | Find and ask | Not here' && sheet.lines >= 45 && sheet.f6, JSON.stringify(sheet))
  await key('Escape', 250)

  // ---- the easter egg
  await key('Control+Shift+E', 400)
  const zero = await p.evaluate((M) => {
    const w = document.querySelector(M)
    const z = w.querySelector('.ml-zero')
    const pic = w.querySelector('.ml-photo')?.getBoundingClientRect()
    const win = w.getBoundingClientRect()
    return { head: z?.querySelector('.ml-hit b')?.textContent.trim(), line: z?.querySelector('.ml-hit span')?.textContent ?? '', back: z?.querySelector('.ml-hit button')?.textContent.replace(/\s+/g, ' ').trim(), rows: w.querySelectorAll('.ml-row').length, pic: !!pic && pic.width >= win.width - 2 && pic.height >= win.height - 2 }
  }, M)
  check('Command Shift E is Inbox Zero: a picture the whole window over, a line from the testimonials at its foot, and the way back', zero.head === 'You’ve hit Inbox Zero!' && zero.pic && /responsive/.test(zero.line) && !/\[/.test(zero.line) && zero.back === 'Press Z to bring them back' && zero.rows === 0, JSON.stringify(zero))
  await key('z', 300)
  check('Z brings all forty-six back: nothing was archived', (await inbox()).rows === 46 && !(await inbox()).zero)

  // ---- Writing to Shrug, from here
  const letter = () => p.evaluate((M) => {
    const w = document.querySelector(M)
    const c = w.querySelector('.ml-compose')
    if (!c) return null
    const f = [...c.querySelectorAll('input')]
    return {
      head: c.querySelector('h1').textContent.trim(),
      to: c.querySelector('output').textContent.replace(/\s+/g, ' ').trim(),
      from: f[0].value,
      fromType: f[0].type,
      subject: f[1].value,
      text: c.querySelector('textarea').value,
      send: c.querySelector('.ml-send').textContent.trim(),
      off: c.querySelector('.ml-send').getAttribute('aria-disabled') === 'true',
      says: c.querySelector('.ml-says').textContent.trim(),
      on: document.activeElement === f[0] ? 'from' : document.activeElement === c.querySelector('textarea') ? 'text' : document.activeElement?.tagName ?? '',
      pane: !!w.querySelector('.ml-pane, aside.ml-side'),
      title: w.querySelector('.ss-window__title, .ss-titlebar')?.textContent.trim() ?? '',
    }
  }, M)
  await key('Enter', 300)
  const about = await p.evaluate((M) => document.querySelector(`${M} .ml-thread .ml-head h1`)?.textContent.trim() ?? '', M)
  await key('r', 500)
  let l = await letter()
  check('R in a conversation writes back here, in Mail: a new message to Shrug at its address, with the conversation’s subject (and one Re:)', (await front()) === 'mail' && !!l && l.head === 'New Message' && l.to === 'Shrug hello@shrug.vc' && about.length > 0 && l.subject === (/^re:/i.test(about) ? about : `Re: ${about}`) && l.fromType === 'email', JSON.stringify({ about, l }))
  check('nobody logged in, it asks where to reply to first, and Send waits for an address and something written', !!l && l.from === '' && l.on === 'from' && l.send === 'Send' && l.off, JSON.stringify(l))
  await p.locator(`${M} .ml-compose .ml-send`).click({ force: true }); await p.waitForTimeout(200)
  l = await letter()
  check('Send, with no address, says what is missing and sends nothing', !!l && l.says === 'Add your email, so Shrug can reply.', l?.says)
  await p.locator(`${M} .ml-compose input[type=email]`).fill('sam@example.test')
  await p.locator(`${M} .ml-compose textarea`).fill('A question about the fund.')
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  check('Escape puts it by: back in the conversation, nothing lost', !(await letter()) && (await inbox()).thread)
  await key('Escape', 300)
  await key('c', 400)
  l = await letter()
  check('C writes to Shrug from anywhere, and what was being written is still there', !!l && l.from === 'sam@example.test' && l.text === 'A question about the fund.' && !l.off, JSON.stringify(l))
  await p.keyboard.press('Control+Enter'); await p.waitForTimeout(1500)
  s = await inbox()
  check('Command Return sends it: in the demo it is shown as sent, and says nothing was', !(await letter()) && s.said === 'Message sent. (Demo: nothing was sent.)', s.said)
  await p.locator(`${M} button[aria-label="New message to Shrug"]`).click(); await p.waitForTimeout(400)
  l = await letter()
  check('the pen in the bar writes another, which starts empty', !!l && l.text === '' && l.subject === '', JSON.stringify(l))
  await p.locator(`${M} .ml-compose textarea`).fill('x')
  await p.locator(`${M} .ml-compose .ml-bin`).click(); await p.waitForTimeout(300)
  await key('c', 400)
  l = await letter()
  check('the bin discards what was written', !!l && l.from === '' && l.text === '', JSON.stringify(l))
  await p.keyboard.press('Escape'); await p.waitForTimeout(200)
  check('nothing went wrong on the way', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- the lock (Dom, 2 Dec: "Superhuman app should be password protected"). The checks hand the page a lock of
  // their own (lib.cjs, MAIL_LOCK), so that the site's password is needed by nothing here
  const u = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=mail' })
  const q = u.page
  await q.waitForSelector(`${M}[data-open] .ml-gate input`, { timeout: 15000 })
  await q.waitForTimeout(400)
  const gate = () =>
    q.evaluate((M) => {
      const w = document.querySelector(M)
      const g = w?.querySelector('.ml-gate')
      const input = g?.querySelector('input')
      return { there: !!g, head: g?.querySelector('h1')?.textContent ?? null, type: input?.type ?? null, value: input?.value ?? null, typing: !!input && document.activeElement === input, go: g?.querySelector('.ml-gate__go')?.textContent.trim() ?? null, said: g?.querySelector('[role="alert"]')?.textContent ?? null, mail: !!w?.querySelector('.ml, .m2'), words: w?.innerText ?? '' }
    }, M)
  let lock = await gate()
  check('opened, Mail shows nothing of itself: one quiet page in its window, “Mail is locked”, a field for the password with its letters hidden and the keyboard in it, and Unlock; not a sender, a subject or a split', lock.there && lock.head === 'Mail is locked' && lock.type === 'password' && lock.typing && lock.go === 'Unlock' && !lock.mail && !/Trae Stephens|Niv’s Emails|Hall of Fame|Anduril|investing/.test(lock.words), JSON.stringify({ ...lock, words: lock.words.slice(0, 120) }))
  await q.addScriptTag({ path: require.resolve('axe-core/axe.min.js') }).catch(() => q.addScriptTag({ path: require('path').join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js') }))
  const lockScan = await q.evaluate(async (M) => (await window.axe.run(document.querySelector(M), { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`), M)
  check('axe finds nothing wrong with the locked page', lockScan.length === 0, lockScan.join(' | '))
  await q.keyboard.type('not the password')
  await q.locator(`${M} .ml-gate__eye`).click()
  const shown = (await gate()).type
  await q.locator(`${M} .ml-gate__eye`).click()
  check('the eye at the field’s end shows what was typed, and hides it again', shown === 'text' && (await gate()).type === 'password')
  await q.keyboard.press('Enter')
  await q.waitForTimeout(500)
  lock = await gate()
  check('a wrong password says so in one plain line, empties the field and keeps the keyboard in it; Mail stays locked, with no count of tries and no hint', lock.there && !lock.mail && lock.said === 'That password isn’t right.' && lock.value === '' && lock.typing && !/tries|attempt|hint/i.test(lock.words), JSON.stringify({ said: lock.said, value: lock.value, typing: lock.typing }))
  await q.keyboard.type(A.MAIL_LOCK.password)
  await q.keyboard.press('Enter')
  await q.waitForSelector(`${M} .ml-row`, { timeout: 10000 }).catch(() => {})
  await q.waitForTimeout(400)
  lock = await gate()
  check('the right one, with Return, shows Mail: its inbox, and the lock page gone', !lock.there && lock.mail && (await q.locator(`${M} .ml-row`).count()) === 46, JSON.stringify({ there: lock.there, mail: lock.mail }))
  const stored = await q.evaluate((pw) => { const all = []; for (const store of [localStorage, sessionStorage]) for (let i = 0; i < store.length; i++) { const k = store.key(i); all.push(`${k}=${store.getItem(k)}`) } return { keys: all.map((x) => x.split('=')[0]).join(' '), password: all.some((x) => x.includes(pw)), unlocked: all.some((x) => /unlock|mail-?lock|mail\.lock|locked/i.test(x.split('=')[0])) } }, A.MAIL_LOCK.password)
  check('neither the password nor being let in is written to the browser’s storage', !stored.password && !stored.unlocked, JSON.stringify(stored))
  // (closed and opened again it does not ask again: being let in is the visitor's for the page's life)
  await q.locator(`${M} button[aria-label^="Close"]`).click({ force: true })
  await q.waitForTimeout(700)
  await q.click('.dock [data-dock-app="mail"]')
  await q.waitForSelector(`${M}[data-open] :is(.ml-gate, .ml)`, { timeout: 10000 })
  await q.waitForTimeout(400)
  lock = await gate()
  check('closed and opened again, Mail does not ask again', !lock.there && lock.mail, JSON.stringify({ there: lock.there }))
  // (a reload asks again: nothing of being let in was kept)
  await q.reload({ waitUntil: 'load' })
  await q.waitForSelector(`${M}[data-open] .ml-gate input`, { timeout: 15000 }).catch(() => {})
  lock = await gate()
  check('a reload asks again', lock.there && !lock.mail, JSON.stringify({ there: lock.there }))
  // (with another window in front of it, that one is in front after a reload too, and the address is still that one's: the
  // locked page's field took the keyboard as it was drawn, and Mail came forward with it, over whatever was in front.
  // Brought forward by the person, Mail has the keyboard in the field)
  await q.click('.dock [data-dock-app="finder"]')
  await q.waitForSelector('.wf[data-app="finder"][data-active]', { timeout: 10000 })
  await q.waitForTimeout(600)
  await q.reload({ waitUntil: 'load' })
  await q.waitForSelector(`${M}[data-open] .ml-gate input`, { timeout: 15000 })
  await q.waitForTimeout(900)
  const behind = { ...(await gate()), front: await q.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app ?? null), at: new URL(q.url()).search }
  await q.click('.dock [data-dock-app="mail"]')
  await q.waitForTimeout(500)
  const forward = { ...(await gate()), front: await q.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app ?? null) }
  check('a reload with Portfolio in front of Mail leaves Portfolio in front, the address its own and the keyboard not in Mail’s field; brought forward from the Dock, Mail has the keyboard in it', behind.there && behind.front === 'finder' && !behind.typing && /open=portfolio/.test(behind.at) && forward.front === 'mail' && forward.typing, JSON.stringify({ front: behind.front, typing: behind.typing, at: behind.at, then: forward.front, thenTyping: forward.typing }))
  // (an address that names a conversation is answered once it is unlocked)
  await q.goto(`${BASE}?still&empty&mail=open&open=mail&at=letter72`, { waitUntil: 'load' })
  await q.waitForSelector(`${M}[data-open] .ml-gate input`, { timeout: 15000 })
  const before = await gate()
  await A.unlockMail(q)
  await q.waitForTimeout(400)
  const named = await q.evaluate((M) => document.querySelector(`${M} .ml-thread .ml-head h1`)?.textContent.trim() ?? null, M)
  check('an address that names a conversation asks first, showing nothing of it, and once unlocked opens on that conversation', before.there && !/Chromatic/.test(before.words) && named === 'Palmer, Casey and the Chromatic · Excerpt' && /at=letter72/.test(q.url()), JSON.stringify({ named, at: new URL(q.url()).search }))
  // (and one that names a split opens on it)
  await q.goto(`${BASE}?still&empty&open=mail&at=hall-of-fame`, { waitUntil: 'load' })
  await A.unlockMail(q)
  await q.waitForTimeout(400)
  const onFame = await q.evaluate((M) => ({ tab: document.querySelector(`${M} .ml-tabs [aria-selected="true"]`)?.firstChild.textContent.trim() ?? null, rows: document.querySelectorAll(`${M} .ml-row`).length, first: document.querySelector(`${M} .ml-row b`)?.textContent.trim() ?? null }), M)
  check('?open=mail&at=hall-of-fame opens Mail on Hall of Fame, and its thirty-nine', onFame.tab === 'Hall of Fame' && onFame.rows === 39 && onFame.first === 'Satya Nadella', JSON.stringify(onFame))
  check('nothing went wrong on the way (the lock)', A.realErrors(u.errors).length === 0, A.realErrors(u.errors).join(' | '))
  await u.ctx.close()

  // ---- the password, turned off by Shrug's team in Settings (Dom, 8 Dec: "Mail has a password. Add an option to remove
  // it."; settings-items.cjs turns it off): saved so, Mail opens straight on its inbox, with no door
  const off = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  await off.ctx.addInitScript(() => { if (!localStorage.getItem('shrug:content.v1')) localStorage.setItem('shrug:content.v1', JSON.stringify({ saved: { 'mail.options': [{ id: 'mail', shown: true, asks: false }] }, versions: { 'mail.options': 1 }, history: [] })) })
  await off.page.goto(`${BASE}?still&empty&open=mail`, { waitUntil: 'load', timeout: 90000 })
  await off.page.waitForSelector(`${M}[data-open] :is(.ml-gate, .ml)`, { timeout: 15000 })
  await off.page.waitForTimeout(500)
  const noDoor = await off.page.evaluate((M) => ({ gate: !!document.querySelector(`${M} .ml-gate`), rows: document.querySelectorAll(`${M} .ml-row`).length }), M)
  check('with the password turned off in Settings, Mail opens straight on its inbox: no door', !noDoor.gate && noDoor.rows === 46, JSON.stringify(noDoor))
  check('nothing went wrong on the way (no password)', A.realErrors(off.errors).length === 0, A.realErrors(off.errors).join(' | '))
  await off.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
