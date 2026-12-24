// Fixer M: every Messages fix, on both layouts. Exits non-zero if one fails.
//   node messages.cjs [base]        (default http://127.0.0.1:5173/; the production build is :4173)
//   node messages.cjs [base] desk|phone|keep|photo    (one part only)
const A = require('./lib.cjs')
const path = require('path')
const fs = require('fs')
const BASE = process.argv[2] && /^https?:/.test(process.argv[2]) ? process.argv[2] : process.env.BASE || 'http://127.0.0.1:5173/'
const ONLY = process.argv.slice(2).find((a) => !/^https?:/.test(a))
const OUT = A.OUT
fs.mkdirSync(OUT, { recursive: true })

let failed = 0
const say = (ok, name, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail && !ok ? `  (${detail})` : ''}`)
}
const W = '.wf[data-app="messages"]'
const F = '.sb-slot[data-front]'
const pick = async (page, id, label) => {
  await page.locator(`[data-menu-title="${id}"]`).click()
  await page.waitForTimeout(200)
  await page.locator(`[data-menu="${id}"] [data-menu-item]`, { hasText: label }).first().click()
  await page.waitForTimeout(650)
}
const active = (page) => page.evaluate(() => `${document.activeElement?.tagName.toLowerCase()}.${String(document.activeElement?.className || '').split(' ')[0]}`)
const replies = (page, root) => page.evaluate((root) => document.querySelectorAll(`${root} .chat__thread [data-person]:not([data-typing])`).length, root)


// What the browser's file picker is asked for, when `press` is made. (The test browser is told to hand the
// picker over when the first listener for it is added, and that takes it a moment: a key pressed in the same
// breath can arrive first, and the picker then opens where nothing can see it.)
async function picking(page, press) {
  const asked = page.waitForEvent('filechooser', { timeout: 4000 }).catch(() => null)
  await page.waitForTimeout(250)
  await press()
  return asked
}

async function desk(browser) {
  // ---- a message of the visitor's own: it goes as any message does, and the keyboard is where it should be
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still' })
  let p = t.page
  await p.waitForSelector(`${W} .composer__input`, { timeout: 20000 })
  await p.waitForFunction((W) => document.querySelectorAll(`${W} .chat__thread [data-person]`).length >= 1, W, { timeout: 30000 })

  // AX-8 / AX-22: whose bubble is whose; the dots are a picture with a name; the log is silent with a status line beside it
  const dots = await p.evaluate((W) => { const d = document.querySelector(`${W} .ss-bubble__dots`); return d ? { role: d.getAttribute('role'), label: d.getAttribute('aria-label') } : null }, W)
  say(!dots || (dots.role === 'img' && /is typing$/.test(dots.label)), 'AX-8/22 typing dots are a picture named "… is typing"', JSON.stringify(dots))
  await p.waitForFunction((W) => document.querySelectorAll(`${W} .chat__thread [data-person]:not([data-typing])`).length >= 2, W, { timeout: 30000 })
  const tree = await p.evaluate((W) => {
    const bubbles = [...document.querySelectorAll(`${W} .chat__thread .ss-bubble`)]
    return {
      mine: bubbles.filter((b) => b.parentElement.dataset.from === 'me').map((b) => `${b.getAttribute('role')}:${b.getAttribute('aria-label')}`),
      theirs: bubbles.filter((b) => b.dataset.person !== undefined).map((b) => `${b.getAttribute('role')}:${b.getAttribute('aria-label')}`),
      who: [...document.querySelectorAll(`${W} .chat-who`)].every((w) => w.getAttribute('aria-hidden') === 'true'),
      log: document.querySelector(`${W} .chat__scroll`).getAttribute('aria-live'),
      status: !!document.querySelector(`${W} .chat__pane > [role="status"]`),
      dir: [...document.querySelectorAll(`${W} .ss-bubble__text`)].every((x) => x.getAttribute('dir') === 'auto'),
      strays: document.querySelectorAll(`${W} .ss-bubble__text[role], ${W} .ss-bubble__text[aria-label]`).length,
      initials: [...document.querySelectorAll(`${W} .ss-avatar`)].every((a) => a.getAttribute('aria-hidden') === 'true' || a.closest('[aria-hidden="true"]')),
    }
  }, W)
  say(tree.mine.every((m) => m === 'group:Shrug') && tree.theirs[0] === 'group:Kevin Olusola, 1/5 of Pentatonix' && tree.who, 'AX-8 each bubble is a group named for who is speaking; the line over it is for the eye only', JSON.stringify(tree))
  say(tree.log === 'off' && tree.status, 'AX-8 the log stays silent, with a status line beside it')
  say(tree.strays === 0, 'AX-22 words that grew out of the dots are words, not a picture', String(tree.strays))
  const firstTold = await p.evaluate((W) => document.querySelector(`${W} .chat__pane > [role="status"]`).textContent.trim(), W)
  say(firstTold === 'Kevin Olusola replied.', 'AX-8 the first reply is said, and not each one after it', firstTold)
  say(tree.dir, 'MK-17 every bubble finds its own text direction')
  say(tree.initials, 'AX-23 initials are never read out before a name')
  say((await p.getAttribute(`${W} .composer__input`, 'dir')) === 'auto', 'MK-17 the message field finds its own direction')
  // Shrug's own question says Delivered as a message of the visitor's does: a moment after its bubble has landed
  const asked = await p.evaluate((W) => { const r = document.querySelector(`${W} .chat__thread .ss-receipt`); return r ? { under: r.previousElementSibling?.querySelector('.ss-bubble')?.getAttribute('aria-label'), says: r.textContent.trim(), waits: r.classList.contains('chat-sent'), by: getComputedStyle(r).animationDelay } : null }, W)
  say(!!asked && asked.under === 'Shrug' && asked.says === 'Delivered' && asked.waits && asked.by === '0.7s', 'under Shrug’s question, "Delivered" waits for the bubble to land, as it does under the visitor’s', JSON.stringify(asked))
  // The offer of every reply has room of its own at the head of the thread: the day over the first message starts under it
  const offer = await p.evaluate((W) => { const pill = document.querySelector(`${W} .chat__all[data-show]`); const day = document.querySelector(`${W} .chat-stamp`); if (!pill || !day) return null; const cs = getComputedStyle(pill); return { says: pill.textContent.trim(), clear: Math.round(day.getBoundingClientRect().top - pill.getBoundingClientRect().bottom), glass: cs.backdropFilter || cs.webkitBackdropFilter } }, W)
  say(!!offer && /^Load all 80 replies$/.test(offer.says) && offer.clear >= 8 && /blur/.test(offer.glass), 'the offer of every reply sits clear above the day the conversation begins with, on glass of its own', JSON.stringify(offer))
  // nothing moves under the checks that follow
  await pick(p, 'view', 'Pause Replies')
  // Paused, the head of the thread says so, where that offer was, and whoever was writing holds still
  const held = await p.evaluate((W) => { const pill = document.querySelector(`${W} .chat__all--paused`); return { shown: pill?.hasAttribute('data-show'), says: pill?.textContent.replace(/\s+/g, ' ').trim(), name: pill?.getAttribute('aria-label'), offer: !!document.querySelector(`${W} .chat__all:not(.chat__all--paused)[data-show]`), dots: [...document.querySelectorAll(`${W} .ss-bubble__dots i`)].map((d) => getComputedStyle(d).animationPlayState) } }, W)
  say(held.shown && /^Replies paused\s?·\s?Resume$/.test(held.says || '') && held.name === 'Replies paused. Resume' && !held.offer && held.dots.every((s) => s === 'paused'), 'paused: the head of the thread says "Replies paused · Resume" in place of the offer, and the dots hold still', JSON.stringify(held))

  // tb-10 / AX-7: sending leaves the caret in the field, by Return and by the button
  await p.fill(`${W} .composer__input`, 'hello from a visitor')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  say((await active(p)) === 'input.composer__input', 'AX-7 after Return the caret is in the field', await active(p))
  await p.fill(`${W} .composer__input`, 'and again')
  await p.click(`${W} .composer__send`)
  await p.waitForTimeout(900)
  say((await active(p)) === 'input.composer__input', 'tb-10 the send button does not take the caret', await active(p))
  const told = await p.evaluate((W) => document.querySelector(`${W} .chat__pane > [role="status"]`).textContent.trim(), W)
  say(/^Delivered\.\s?$/.test(told), 'AX-s a message that has gone is said in the status line', told)

  // UX-2 (as it is now): a message of the visitor's own is delivered, as any message is. "Delivered" is under the
  // last one sent and nowhere else; nothing says it did not go, and there is nothing to press to be told why
  const sent = await p.evaluate((W) => {
    const rows = [...document.querySelectorAll(`${W} .chat__thread > *`)]
    const mine = rows.filter((r) => r.querySelector('.ss-bubble[aria-label="You"]'))
    const last = rows.findIndex((r) => r.textContent.includes('and again'))
    return { mine: mine.map((r) => r.querySelector('.ss-bubble__text').textContent), from: mine.every((r) => r.dataset.from === 'me'), under: rows[last + 1]?.textContent.trim(), receipts: rows.filter((r) => r.textContent.trim() === 'Delivered').length, failed: document.querySelectorAll(`${W} .chat-failed, ${W} .chat-undelivered, ${W} .chat-why, ${W} [data-failed]`).length }
  }, W)
  say(sent.mine.join('|') === 'hello from a visitor|and again' && sent.from && sent.under === 'Delivered' && sent.receipts === 1 && sent.failed === 0, 'UX-2 a message of the visitor’s own is delivered: "Delivered" under the last one sent, and nothing that says it did not go', JSON.stringify(sent))
  await p.screenshot({ path: path.join(OUT, 'desk-delivered.png') })

  // tb-6: what is typed and not sent is kept with its conversation
  await p.fill(`${W} .composer__input`, 'half a thought')
  await p.click(`${W} [data-conversation="drops"]`)
  await p.waitForTimeout(500)
  const inMom = await p.inputValue(`${W} .composer__input`)
  await p.click(`${W} [data-conversation="group"]`)
  await p.waitForTimeout(500)
  say(inMom === '' && (await p.inputValue(`${W} .composer__input`)) === 'half a thought', 'tb-6 a draft stays with its conversation', `${inMom} / ${await p.inputValue(`${W} .composer__input`)}`)
  await p.fill(`${W} .composer__input`, '')

  // The sidebar's rows, to Messages' own measures (Dom's screenshots of it, 26 Nov): each 80 tall, 10 in from the
  // sidebar's edges; the face 40 across at the middle of the row's height, 28 from the sidebar's edge; the name
  // 74 in, 16 down; a hairline under each row from where its words begin, which the picked row and the row over
  // it do without
  const rowsAre = await p.evaluate((W) => {
    const side = document.querySelector(`${W} .chat-side`).getBoundingClientRect()
    const rows = [...document.querySelectorAll(`${W} .conv-list > .conv`)]
    const line = (r) => { const cs = getComputedStyle(r, '::after'); return cs.content !== 'none' && cs.content !== 'normal' }
    return rows.map((r, i) => {
      const b = r.getBoundingClientRect()
      const face = r.querySelector('.ss-row__lead > *').getBoundingClientRect()
      const name = r.querySelector('.ss-row__title').getBoundingClientRect()
      return { h: Math.round(b.height), in: Math.round(b.left - side.left), out: Math.round(side.right - b.right), face: [Math.round(face.left - side.left), Math.round(face.width), Math.round(face.top + face.height / 2 - b.top)], name: [Math.round(name.left - side.left), Math.round(name.top - b.top)], line: line(r), picked: r.hasAttribute('data-selected'), beforePicked: !!rows[i + 1]?.hasAttribute('data-selected'), last: i === rows.length - 1 }
    })
  }, W)
  say(rowsAre.length >= 2 && rowsAre.every((r) => r.h === 80 && r.in === 10 && r.out === 10 && r.face[0] === 28 && r.face[1] === 40 && Math.abs(r.face[2] - 40) <= 1 && r.name[0] === 74 && r.name[1] === 16), 'the sidebar’s rows are to Messages’ own measures: 80 tall, the face 28 in and at the middle, the name 74 in and 16 down', JSON.stringify(rowsAre.slice(0, 2)))
  say(rowsAre.every((r) => r.line === !(r.picked || r.beforePicked || r.last)), 'a hairline is under each row, but for the picked one, the one over it, and the last', JSON.stringify(rowsAre.map((r) => [r.line, r.picked, r.beforePicked, r.last])))

  // AX-11 / AX-5: the list says which row is active, and shows it
  await p.focus(`${W} .conv-list`)
  await p.keyboard.press('ArrowDown')
  await p.waitForTimeout(400)
  const list = await p.evaluate((W) => { const l = document.querySelector(`${W} .conv-list`); const sel = l.querySelector('.conv[data-selected]'); return { ad: l.getAttribute('aria-activedescendant'), id: sel?.id, role: sel?.getAttribute('role'), ring: sel && getComputedStyle(sel).boxShadow } }, W)
  say(!!list.ad && list.ad === list.id && list.role === 'option', 'AX-11 the list points at its active row', JSON.stringify(list))
  say(/inset/.test(list.ring) && /255, 255, 255/.test(list.ring), 'AX-5 the active row is ringed in white inside its blue', list.ring)
  await p.keyboard.press('ArrowUp')
  await p.waitForTimeout(300)

  // DK-5 / AX-22: search is of everyone in the conversation. Who has replied is found by what they said too; who has
  // not yet, by who they are alone, and is marked so. Nothing found is said outside the list
  const found = () => p.evaluate((W) => [...document.querySelectorAll(`${W} .conv-list [data-row]`)].map((row) => ({ row: row.dataset.row, yet: row.hasAttribute('data-yet'), said: row.querySelector('.ss-row__preview')?.textContent.trim() })), W)
  await p.fill(`${W} .search__input`, 'maggie norris')
  await p.waitForTimeout(400)
  const yet = await found()
  say(yet.length === 1 && yet[0].row === 'p:79' && yet[0].yet && yet[0].said === 'Hasn’t replied yet', 'DK-5 someone who has not replied yet is found by name, marked "Hasn’t replied yet"', JSON.stringify(yet))
  await p.fill(`${W} .search__input`, 'sounding board')
  await p.waitForTimeout(400)
  const none = await p.evaluate((W) => { const l = document.querySelector(`${W} .conv-list`); const n = document.querySelector(`${W} .conv-none`); return { rows: l.querySelectorAll('[data-row]').length, strays: [...l.children].filter((c) => !c.matches('[role="option"], [role="group"]')).length, none: n?.textContent.trim(), role: n?.getAttribute('role'), inList: !!l.querySelector('.conv-none, .side-empty') } }, W)
  say(none.rows === 0 && none.none === 'No Results', 'DK-5 …and not by what they have yet to say', JSON.stringify(none))
  say(none.role === 'status' && !none.inList && none.strays === 0, 'AX-22 "No Results" is a status outside the listbox', JSON.stringify(none))
  await p.fill(`${W} .search__input`, 'pentatonix')
  await p.waitForTimeout(400)
  say((await p.locator(`${W} [data-row="p:0"]`).count()) === 1, 'DK-5 someone who has replied is found')
  // typed in capitals, with a keyboard's apostrophe: the reply is set with a typographer's
  await p.fill(`${W} .search__input`, 'THEY\'RE THE BEST')
  await p.waitForTimeout(400)
  const typed = await found()
  say(typed.length === 1 && typed[0].row === 'p:0' && !typed[0].yet && /^They’re the best/.test(typed[0].said || ''), 'DK-5 …by what they said, whichever apostrophe and case it is typed in', JSON.stringify(typed))
  // DK-10: Return opens the first thing found; the down arrow goes into the list
  await p.fill(`${W} .search__input`, 'drops')
  await p.waitForTimeout(300)
  await p.keyboard.press('Enter')
  await p.waitForTimeout(500)
  say((await p.textContent(`${W} .chat-id__name span`)) === 'Drops', 'DK-10 Return in the search opens the first conversation found', await p.textContent(`${W} .chat-id__name span`))
  await p.keyboard.press('ArrowDown')
  await p.waitForTimeout(300)
  say((await active(p)) === 'div.conv-list', 'DK-10 the down arrow goes into the list', await active(p))
  // (UX-19 held here that a link in a message leaves in a tab of its own and says so. The messages that had links
  // in them were posts, in the Portfolio conversation, and are in the Hall of Fame now, where halloffame.cjs holds
  // where each link leads. No conversation that is left has a link in it: Dom, 1 Dec)
  await p.fill(`${W} .search__input`, '')
  await p.waitForTimeout(300)

  // ---- The conversations (Dom, 1 Dec: "Remove Creator Brands and Portfolio // Collapse into just one group chat
  // and only use messages that were actually sent to Niv via text"): Testimonials, and Drops beside it. Creator
  // Brands and Portfolio were posts, not texts, and are the Hall of Fame's Portfolio tab now (halloffame.cjs)
  const eggs = await p.evaluate((W) => [...document.querySelectorAll(`${W} .conv`)].map((row) => ({ id: row.getAttribute('data-conversation'), name: row.querySelector('.ss-row__title').textContent.replace(/, unread$/, ''), when: row.querySelector('.ss-row__meta')?.textContent.trim(), said: row.querySelector('.ss-row__preview')?.textContent.trim(), faces: row.querySelectorAll('.chat-faces img').length })), W)
  say(eggs.map((e) => e.name).join(' | ') === 'Testimonials | What Intelligence Doesn’t Buy | Drops' && eggs.map((e) => e.id).join() === 'group,intelligence,drops', 'the list is three conversations, Testimonials, What Intelligence Doesn’t Buy (Dom, 3 Dec: “New iMessage thread”) and Drops, the newest spoken in first: Creator Brands and Portfolio are conversations no longer, and none of the old threads is there', eggs.map((e) => e.name).join(' | '))
  say(eggs.slice(1).every((e) => e.faces === 3 && /^[A-Z][\w’'.-]*: \S/.test(e.said) && e.when), 'the group chat has its people’s faces gathered as its picture, and its row says who spoke last and what they said', JSON.stringify(eggs.slice(1)))
  // (nor are the two found by looking for them: a search finds conversations and people, and they are neither.
  // What it does find for "portfolio" is whoever says the word in Testimonials, as it always has)
  const lookedFor = []
  for (const words of ['creator brands', 'Portfolio', 'About Varda', 'About W']) {
    await p.fill(`${W} .search__input`, words)
    await p.waitForTimeout(350)
    lookedFor.push(await p.evaluate((W) => ({ rooms: [...document.querySelectorAll(`${W} .conv[data-conversation]`)].map((row) => row.getAttribute('data-conversation')).filter((id) => id !== 'group' && id !== 'drops' && id !== 'intelligence'), named: [...document.querySelectorAll(`${W} .conv .ss-row__title`)].map((title) => title.textContent).filter((name) => /^(Creator Brands|Portfolio)$/.test(name)) }), W))
  }
  say(lookedFor.every((found) => found.rooms.length === 0 && found.named.length === 0), 'looked for by name or by what was said in them, neither is found: Messages has no conversation called Creator Brands or Portfolio', JSON.stringify(lookedFor))
  await p.fill(`${W} .search__input`, '')
  await p.waitForTimeout(300)
  /** What a group chat shows, read once it is open. */
  const room = (id) => p.evaluate(async ({ W, id }) => {
    const sc = document.querySelector(`${W} .chat__scroll`)
    const rows = [...document.querySelectorAll(`${W} .chat__thread > *`)]
    const text = (el) => el?.textContent.replace(/\s+/g, ' ').trim() ?? null
    const faces = [...document.querySelectorAll(`${W} .chat__thread .ss-bubble__avatar .ss-avatar img, ${W} .chat__thread .chat-re__face img`)]
    const who = rows.filter((r) => r.classList.contains('chat-who')).map(text)
    const before = document.querySelectorAll(`${W} .chat__thread .ss-bubble`).length
    await new Promise((done) => setTimeout(done, 1600))
    return {
      id, top: sc.scrollTop, tall: sc.scrollHeight > sc.clientHeight * 3, note: text(rows[0]), parts: rows.filter((r) => r.classList.contains('chat-part')).map(text), who, lines: new Set([...document.querySelectorAll(`${W} .chat__thread [data-line]`)].map((el) => el.getAttribute('data-line'))).size,
      bubbles: before, still: document.querySelectorAll(`${W} .chat__thread .ss-bubble`).length === before && !document.querySelector(`${W} .chat__thread .ss-bubble[data-typing]`), mine: document.querySelectorAll(`${W} .chat__thread .ss-bubble-row[data-from="me"]`).length,
      faces: faces.length, facesSrc: faces.every((img) => /^\/rooms\//.test(img.getAttribute('src'))), shots: document.querySelectorAll(`${W} .chat__thread .chat-shot`).length, lazy: [...document.querySelectorAll(`${W} .chat__thread img.chat-shot`)].every((img) => img.loading === 'lazy' && img.getAttribute('width') && img.getAttribute('height')),
      answers: document.querySelectorAll(`${W} .chat__thread .ss-bubble[data-re], ${W} .chat__thread .chat-shots[data-re]:not([data-re="through"])`).length, shown: [...document.querySelectorAll(`${W} .chat__thread .chat-re`)].map((r) => `${text(r.querySelector('.chat-re__who'))}: ${text(r.querySelector('.chat-re__text')).slice(0, 28)}`),
      latest: !!document.querySelector(`${W} .chat__new[data-show]`), all: !!document.querySelector(`${W} .chat__all[data-show]`), field: !!document.querySelector(`${W} .composer__input`), bold: document.querySelectorAll(`${W} .chat__thread .chat-at`).length,
      // (the picture beside a message that was a post on X leads to it there: Dom, 4 Dec)
      faceLinks: [...document.querySelectorAll(`${W} .chat__thread .ss-bubble__avatar a.chat-face-link`)].map((link) => ({ to: link.getAttribute('href'), tab: link.getAttribute('target'), rel: link.getAttribute('rel'), says: link.getAttribute('aria-label'), shown: link.closest('[aria-hidden="true"]') === null, face: !!link.querySelector('.ss-avatar') })),
      plainFaces: [...document.querySelectorAll(`${W} .chat__thread .ss-bubble__avatar`)].filter((face) => face.querySelector('.ss-avatar') && !face.querySelector('a')).length,
    }
  }, { W, id })
  await p.click(`${W} [data-conversation="drops"]`)
  await p.waitForTimeout(900)
  const drops = await room('drops')
  say(drops.top === 0 && drops.tall && drops.note === 'You named the conversation “Drops”.' && drops.still && drops.latest && !drops.all && drops.field, 'Drops does not play: it is all there from the start, begun at its top with the way to the newest offered, nothing being typed and nothing still to come', JSON.stringify({ top: drops.top, tall: drops.tall, note: drops.note, still: drops.still, latest: drops.latest, all: drops.all }))
  say(drops.parts.join(' | ') === 'Demo Day Socks | VC Puzzle | Shrug Calendar 2020 | Shrug Calendar 2021 | Alt x Shrug | Billboards | Atoms x MKBHD | Deep Tech Mat', 'it goes through the drops in the order Dom gave: the Demo Day socks, the VC Puzzle, the calendars, Alt, the billboards, Atoms and the Deep Tech Mat', drops.parts.join(' | '))
  // (Dom, 2 Dec: “Drops doesn’t include the responses to the Deep Tech Mat”: it had eight of the page’s photographs)
  const mat = await p.evaluate((W) => { const pics = [...document.querySelectorAll(`${W} .chat__thread img.chat-shot`)].map((img) => img.getAttribute('src') ?? '').filter((src) => /^\/rooms\/drops\/mat-\d{3}\.webp$/.test(src)); const said = [...document.querySelectorAll(`${W} .chat__thread .ss-bubble`)].map((b) => b.textContent.trim()); return { photos: pics.length, each: new Set(pics).size, first: pics[0] ?? null, heading: said.includes('Unauthorized Uses'), named: [...document.querySelectorAll(`${W} .chat__thread img.chat-shot`)].filter((img) => /mat-\d{3}\.webp$/.test(img.getAttribute('src') ?? '')).every((img) => (img.getAttribute('alt') ?? '').length > 12) } }, W)
  say(mat.photos === 34 && mat.each === 34 && mat.first === '/rooms/drops/mat-001.webp' && mat.heading && mat.named, 'the Deep Tech Mat has every photograph its page on shrug.vc has, thirty-four of them, each said in words for someone who cannot see it: the mat itself first, and then, under Shrug’s own heading for them, “Unauthorized Uses”, what people did with theirs', JSON.stringify(mat))
  say(drops.lines >= 90 && drops.who[0] === 'VC Starter Kit' && drops.who.includes('Garry Tan') && drops.who.includes('Casey Neistat') && !drops.who.some((w) => /@|Daniel Ek/.test(w)) && drops.faces >= 60 && drops.facesSrc && drops.shots >= 50 && drops.lazy && drops.bold >= 60, 'what people posted about them is set out as messages: each under its sender’s name with their picture beside it (no handles, and no Daniel Ek), the photographs they posted in it, and the names they called out in bold', JSON.stringify({ lines: drops.lines, first: drops.who[0], faces: drops.faces, shots: drops.shots, lazy: drops.lazy, bold: drops.bold }))
  say(drops.mine >= 8 && drops.answers >= 10 && drops.shown.some((r) => /^Anil Dash: A book club/.test(r)), 'Shrug’s own posts are its own bubbles, on the right; an answer has a line down its side from what it answers, and where that is not just above it, it is shown over the answer, faint, with who said it', JSON.stringify({ mine: drops.mine, answers: drops.answers, shown: drops.shown }))
  say(drops.faceLinks.length === 2 && drops.faceLinks.every((f) => /^https:\/\/x\.com\/\w+\/status\/\d+$/.test(f.to) && f.tab === '_blank' && f.shown && f.face) && drops.plainFaces >= 60, 'in Drops the picture beside each of the two messages that were posts on X leads to that post; the rest, which were sent to Shrug and kept as screenshots, are pictures and nothing more', JSON.stringify({ links: drops.faceLinks, plain: drops.plainFaces }))
  // ---- What Intelligence Doesn’t Buy (Dom, 3 Dec: “New iMessage thread… Show Sarah’s tweet as the first message in
  // the group chat and it the replies should be embedded as it would be seen in iMessage”): Sarah Guo’s post, and
  // under it what people answered, each an answer to it as Messages sets a reply
  await p.click(`${W} [data-conversation="intelligence"]`)
  await p.waitForTimeout(900)
  const guo = await room('intelligence')
  const guoTop = await p.evaluate((W) => { const text = (el) => el?.textContent.replace(/\s+/g, ' ').trim() ?? null; const first = document.querySelector(`${W} .chat__thread [data-line="0"]`); const card = first?.querySelector('a.chat-card'); const lines = [...document.querySelectorAll(`${W} .chat__thread [data-line]`)]; return { first: text(card?.querySelector('.chat-card__text'))?.slice(0, 90), firstRe: first?.hasAttribute('data-re') || !!first?.querySelector('[data-re]'), order: lines[0] === first } }, W)
  say(guo.top === 0 && guo.note === 'You named the conversation “What Intelligence Doesn’t Buy”.' && guo.still && guo.field && guo.who[0] === 'Sarah Guo' && guoTop.order && /^One of the most valuable skills in the age of superintelligence/.test(guoTop.first ?? '') && !guoTop.firstRe, 'What Intelligence Doesn’t Buy opens at its top, all there and nothing typing: the first message is Sarah Guo’s post, under her name, and it answers nothing', JSON.stringify({ top: guo.top, note: guo.note, still: guo.still, who: guo.who[0], ...guoTop }))
  say(guo.lines === 48 && guo.answers === 47 && guo.shown.length >= 3 && guo.shown.some((r) => /^Sarah Guo: One of the most valuable/.test(r)) && guo.mine === 0 && guo.parts.length === 0, 'every one of the forty-seven others is an answer, as Messages sets a reply: a line down its side from what it answers, and where the thread comes back to her post after an answer to an answer, her post again over it, faint, with her name; nobody in it is Shrug, and it has no headings', JSON.stringify({ lines: guo.lines, answers: guo.answers, shown: guo.shown.slice(0, 6), mine: guo.mine, parts: guo.parts }))
  say(guo.who.includes('Scott Belsky') && guo.who.includes('Dick Costolo') && !guo.who.some((w) => /@/.test(w)) && guo.faces >= 44 && guo.facesSrc, 'each is under its sender’s name, with no handle, and their picture beside it', JSON.stringify({ who: guo.who.slice(0, 8), faces: guo.faces }))
  // (X's feed gives a long post only as far as its first 280 letters or so: the whole of each of the fourteen here is kept in tools/rooms/whole.json)
  const guoWhole = await p.evaluate((W) => { const said = [...document.querySelectorAll(`${W} .chat__thread [data-line]`)].map((el) => (el.querySelector('.ss-bubble__text')?.textContent ?? '').trim()); return { longest: Math.max(0, ...said.map((t) => t.length)), over: said.filter((t) => t.length > 300).length, cut: said.filter((t) => / …$/.test(t)).length } }, W)
  say(guoWhole.over === 11 && guoWhole.longest > 1400 && guoWhole.cut === 0, 'the answers are as they were, each all there to its last word: eleven of them run past what X’s feed gives of a long post, and none is cut off with “ …”', JSON.stringify(guoWhole))
  // ---- Dom, 4 Dec: “Change this first message from the full text to the embedded preview of the Tweet. The replies
  // should stay as they are! Clicking view will load in external browser x.com. Clicking on the photos inside the
  // iMessage app should load their reply within x.com.”
  const POST = 'https://x.com/saranormous/status/2127977232203469110'
  const card = await p.evaluate((W) => {
    const text = (el) => el?.textContent.replace(/\s+/g, ' ').trim() ?? null
    const row = document.querySelector(`${W} .chat__thread [data-line="0"]`)
    const a = row?.querySelector('a.chat-card')
    const words = a?.querySelector('.chat-card__text')
    const box = a?.getBoundingClientRect()
    const pane = document.querySelector(`${W} .chat__scroll`).getBoundingClientRect()
    const view = a?.querySelector('.chat-card__view')
    return {
      to: a?.getAttribute('href') ?? null, tab: a?.getAttribute('target') ?? null, rel: a?.getAttribute('rel') ?? null, bubble: !!row?.querySelector('.ss-bubble') || !!document.querySelector(`${W} .chat__thread .ss-bubble[data-line="0"]`),
      who: text(a?.querySelector('.chat-card__head b')), at: text(a?.querySelector('.chat-card__at')), mark: !!a?.querySelector('.chat-card__head svg[aria-hidden]'),
      words: text(words), letters: (words?.textContent ?? '').length, clipped: words ? words.scrollHeight > words.clientHeight + 1 : null,
      site: text(a?.querySelector('.chat-card__site')), view: text(view), viewInk: view ? `${getComputedStyle(view).color} on ${getComputedStyle(view).backgroundColor}` : null, says: text(a),
      w: box ? Math.round(box.width) : 0, h: box ? Math.round(box.height) : 0, inside: !!box && box.left >= pane.left && box.right <= pane.right, ground: a ? getComputedStyle(a).backgroundColor : null,
      whole: [...document.querySelectorAll(`${W} .chat__thread .chat-re__text`)].some((re) => /^One of the most valuable skills/.test(re.textContent.trim())),
    }
  }, W)
  say(card.to === POST && card.tab === '_blank' && /noreferrer/.test(card.rel ?? '') && !card.bubble && card.who === 'Sarah Guo' && card.at === '@saranormous' && card.mark, 'her post is not a bubble of its whole words any more: it is the card Messages makes of a link, with X’s mark, her name and her name on X, and the whole card is a link to the post on x.com, in a new tab', JSON.stringify({ to: card.to, tab: card.tab, rel: card.rel, bubble: card.bubble, who: card.who, at: card.at, mark: card.mark }))
  say(card.words === 'One of the most valuable skills in the age of superintelligence will be understanding which problems are actually intelligence-bounded. A surprising number of problems in the world (most) aren’t! …' && card.letters <= 282 && card.clipped === false, 'the card has the first of her words, her opening paragraph whole, and “ …” for the rest; all of that is shown, none of it cut off by the card', JSON.stringify({ words: card.words, letters: card.letters, clipped: card.clipped }))
  say(card.site === 'x.com' && card.view === 'View' && card.viewInk === 'rgb(255, 255, 255) on rgb(10, 103, 214)' && /opens in a new tab$/.test(card.says ?? '') && card.w <= 340 && card.w >= 240 && card.h < 320 && card.inside, 'at its foot it says where it is, x.com, and View, white on blue; it is no wider than a picture in a message, and tells assistive tech that it opens in a new tab', JSON.stringify({ site: card.site, view: card.view, ink: card.viewInk, says: (card.says ?? '').slice(-40), w: card.w, h: card.h, inside: card.inside }))
  say(card.whole, 'the replies are as they were: where her post is shown again over an answer, faint, it is her words', JSON.stringify({ whole: card.whole }))
  say(guo.faceLinks.length === 48 && new Set(guo.faceLinks.map((f) => f.to)).size === 48 && guo.faceLinks.every((f) => /^https:\/\/x\.com\/\w+\/status\/\d+$/.test(f.to) && f.tab === '_blank' && /noreferrer/.test(f.rel ?? '') && f.shown && f.face) && guo.plainFaces === 0 && guo.faceLinks[0].to === POST && guo.faceLinks[0].says === 'Sarah Guo’s post on X, opens in a new tab' && guo.faceLinks[1].to === 'https://x.com/jaykreps/status/2128158240093749449' && guo.faceLinks[1].says === 'Jay Kreps’s reply on X, opens in a new tab', 'the picture beside every message is a link to that message on x.com, in a new tab: forty-eight of them, each to its own, hers to her post and Jay Kreps’s to his reply, and each says so to assistive tech', JSON.stringify({ n: guo.faceLinks.length, plain: guo.plainFaces, first: guo.faceLinks[0], second: guo.faceLinks[1] }))
  // (pressed, each opens x.com in another tab of the browser, and Messages stays as it was. x.com is answered here, so that nothing is asked of it)
  await p.context().route(/^https:\/\/x\.com\//, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>x</title>' }))
  const out = async (selector) => { const [tab] = await Promise.all([p.context().waitForEvent('page', { timeout: 8000 }).catch(() => null), p.click(selector)]); if (!tab) return null; await tab.waitForLoadState('domcontentloaded').catch(() => {}); const to = tab.url(); await tab.close(); return to }
  const viewed = await out(`${W} .chat__thread a.chat-card .chat-card__view`)
  const faced = await out(`${W} .chat__thread [data-line="1"]`).catch(() => null)
  const face1 = await out(`${W} .chat__thread .ss-bubble-row:has(> .ss-bubble[data-line="1"]) a.chat-face-link`)
  const after = await p.evaluate((W) => ({ open: !!document.querySelector(`${W}[data-open]`), room: document.querySelector(`${W} .conv[data-selected]`)?.getAttribute('data-conversation') ?? null, card: !!document.querySelector(`${W} .chat__thread a.chat-card`) }), W)
  await p.context().unroute(/^https:\/\/x\.com\//)
  say(viewed === POST && face1 === 'https://x.com/jaykreps/status/2128158240093749449' && faced === null && after.open && after.room === 'intelligence' && after.card, 'View opens her post on x.com in another tab; Jay Kreps’s picture opens his reply there; a press on his words opens nothing; and Messages is as it was, on the conversation', JSON.stringify({ viewed, face1, words: faced, after }))
  await p.click(`${W} [data-conversation="drops"]`)
  await p.waitForTimeout(900)
  // (Creator Brands and Portfolio had sections of their own here: each sender's name said which brand or company
  // they spoke about, and a video in a message played in its place. Those were posts, and are held where they are
  // now, in halloffame.cjs. Drops has no video in it)
  // A conversation left for another is where it was left when it is come back to (Dom, 1 Dec: "If I scroll to the
  // bottom of this and then click on another message chat and return - we should still be on the bottom —
  // rather than scrolled back to the top"). By the wheel, as a hand does it
  const placeOf = () => p.evaluate((W) => { const s = document.querySelector(`${W} .chat__scroll`); return { top: Math.round(s.scrollTop), toEnd: Math.round(s.scrollHeight - s.scrollTop - s.clientHeight) } }, W)
  const overThread = async () => { const box = await p.locator(`${W} .chat__scroll`).boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2) }
  await overThread()
  for (let i = 0; i < 60; i++) { await p.mouse.wheel(0, 2400); await p.waitForTimeout(25) }
  await p.waitForTimeout(700)
  const atEnd = await placeOf()
  await p.click(`${W} [data-conversation="group"]`); await p.waitForTimeout(900)
  await p.click(`${W} [data-conversation="drops"]`); await p.waitForTimeout(900)
  const backAtEnd = await placeOf()
  await overThread()
  for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, -600); await p.waitForTimeout(40) }
  await p.waitForTimeout(700)
  const partWay = await placeOf()
  await p.click(`${W} [data-conversation="group"]`); await p.waitForTimeout(900)
  await p.click(`${W} [data-conversation="drops"]`); await p.waitForTimeout(900)
  const backPartWay = await placeOf()
  say(atEnd.top > 3000 && atEnd.toEnd < 4 && backAtEnd.toEnd < 4 && partWay.toEnd > 1500 && Math.abs(backPartWay.top - partWay.top) < 8, 'a conversation left for another is where it was left when it is come back to: left at its end, it is at its end again, and not back at its top; left part-way up, it is there again', JSON.stringify({ atEnd, backAtEnd, partWay, backPartWay }))
  // Written in, its row says what the visitor wrote, and when
  await p.fill(`${W} .composer__input`, 'thank you!')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  const wrote = await p.evaluate((W) => ({ rows: [...document.querySelectorAll(`${W} .conv`)].map((row) => ({ name: row.querySelector('.ss-row__title').textContent, when: row.querySelector('.ss-row__meta')?.textContent.trim(), said: row.querySelector('.ss-row__preview')?.textContent.trim() })), now: [0, 60_000].map((ago) => new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(Date.now() - ago)) }), W)
  // (with three group chats, the one written in moved to the head of the others. There is one now, under Testimonials)
  say(wrote.rows.map((r) => r.name).join(' | ') === 'Testimonials | Drops | What Intelligence Doesn’t Buy' && wrote.rows[1].said === 'thank you!' && wrote.now.includes(wrote.rows[1].when), 'a conversation written in says in its row what was written and the time', JSON.stringify(wrote))
  await p.click(`${W} [data-conversation="group"]`)
  await p.waitForTimeout(500)

  // The + is the browser's own file picker, from the keyboard too: what is picked waits in the field and goes
  // into the conversation with the words, each file a bubble of its own. (Nothing is sent anywhere: chat.ts)
  await p.focus(`${W} .composer__plus`)
  const picker = await picking(p, () => p.keyboard.press('Enter'))
  await p.waitForTimeout(300)
  const plus = { name: await p.getAttribute(`${W} .composer__plus`, 'aria-label'), menus: await p.locator(`${W} [role="menu"]`).count(), many: !!picker && picker.isMultiple() }
  say(!!picker && plus.many && plus.name === 'Add files' && plus.menus === 0, 'the + asks the browser for files, any number of them; no menu of apps opens', JSON.stringify(plus))
  if (picker) {
    await picker.setFiles([{ name: 'deck.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(2048, 1) }, { name: 'dot.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') }])
    await p.waitForTimeout(400)
    const waiting = await p.evaluate((W) => ({ files: [...document.querySelectorAll(`${W} .composer__file`)].map((x) => (x.querySelector('img') ? 'picture' : x.textContent.trim())), ready: !!document.querySelector(`${W} .composer__send[data-ready]`), hint: document.querySelector(`${W} .composer__input`).placeholder, drops: [...document.querySelectorAll(`${W} .composer__file-drop`)].map((x) => x.getAttribute('aria-label')), on: document.activeElement?.className }), W)
    say(waiting.files.length === 2 && /^deck\.pdf2 KB$/.test(waiting.files[0]) && waiting.files[1] === 'picture' && waiting.ready && waiting.hint === 'Add comment or Send' && waiting.drops.join() === 'Remove deck.pdf,Remove dot.png' && /composer__input/.test(waiting.on), 'what was picked waits in the field (a file by its name and size, a picture as itself), each with a way back out; the caret is in the field', JSON.stringify(waiting))
    await p.click(`${W} .composer__file-drop >> nth=0`)
    await p.waitForTimeout(200)
    const before = await p.locator(`${W} .ss-bubble[data-file]`).count()
    await p.fill(`${W} .composer__input`, 'here it is')
    await p.keyboard.press('Enter')
    await p.waitForTimeout(1300)
    const went = await p.evaluate((W) => { const mine = [...document.querySelectorAll(`${W} .chat__thread [data-from="me"] > .ss-bubble`)].slice(-2); return { last: mine.map((b) => (b.querySelector('img.chat-pic') ? 'picture' : b.textContent.trim())), files: document.querySelectorAll(`${W} .ss-bubble[data-file]`).length, waiting: document.querySelectorAll(`${W} .composer__file`).length, field: document.querySelector(`${W} .composer__field`).offsetHeight, value: document.querySelector(`${W} .composer__input`).value } }, W)
    say(before === 0 && went.files === 1 && went.last.join(' | ') === 'picture | here it is' && went.waiting === 0 && went.value === '' && went.field <= 40, 'a file taken back out does not go; the picture goes as a bubble of its own ahead of the words, and the field is as it was', JSON.stringify({ before, went }))
  }

  // AX-7 / AX-23: details take the keyboard in and give it back; ninety people are one stop
  await p.click(`${W} .chat-id`)
  await p.waitForTimeout(500)
  const det = await p.evaluate((W) => { const d = document.querySelector(`${W} .chat-details`); return { in: d.contains(document.activeElement), on: document.activeElement?.textContent.trim(), stops: d.querySelectorAll('.details__person[tabindex="0"]').length, people: d.querySelectorAll('.details__person').length, name: document.querySelector(`${W} .chat-id`).getAttribute('aria-label'), dialog: d.getAttribute('aria-label') } }, W)
  say(det.in && det.on === 'Pause Replies', 'AX-7 details take the keyboard in, on their first control', JSON.stringify(det))
  say(det.stops === 1 && det.people === 80, 'AX-7 eighty people are one Tab stop', `${det.stops} of ${det.people}`)
  say(det.name === 'Testimonials. Details' && det.dialog === 'Testimonials details', 'AX-23 one name for Details', `${det.name} / ${det.dialog}`)
  await p.focus(`${W} .details__person[tabindex="0"]`)
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown')
  say((await p.evaluate(() => document.activeElement?.getAttribute('data-person-row'))) === '2', 'AX-7 the arrows walk the people')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(450)
  say((await active(p)) === 'button.chat-id', 'AX-7 Escape closes details and the keyboard goes back to the name', await active(p))

  // AX-10: the thread shows where the keyboard is; the pill hands the keyboard to the thread
  await p.focus(`${W} .composer__plus`)
  // back through whatever can be pressed inside the thread, to the thread itself
  for (let i = 0; i < 8 && (await active(p)) !== 'div.chat__scroll'; i++) await p.keyboard.press('Shift+Tab')
  await p.waitForTimeout(200)
  const ring = await p.evaluate((W) => ({ on: document.activeElement?.className, shadow: getComputedStyle(document.querySelector(`${W} .chat__pane`), '::after').boxShadow }), W)
  say(ring.on === 'chat__scroll' && /inset/.test(ring.shadow), 'AX-10 the thread is ringed when it has the keyboard', JSON.stringify(ring))

  // DK-4: a message sent after scrolling back comes into view
  await pick(p, 'view', 'Show Every Reply')
  await p.waitForTimeout(1200)
  const allTold = await p.evaluate((W) => document.querySelector(`${W} .chat__pane > [role="status"]`).textContent.trim(), W)
  say(allTold === 'All 80 have replied.', 'AX-8 …and that everyone has', allTold)
  await p.evaluate((W) => { const s = document.querySelector(`${W} .chat__scroll`); s.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: -900 })); s.scrollTop = 600 }, W)
  await p.waitForTimeout(500)
  say((await p.locator(`${W} .chat__new[data-show]`).count()) === 1, 'DK-4 (setup) scrolled back: the pill shows')
  await p.fill(`${W} .composer__input`, 'sent from far up')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(1400)
  const seen = await p.evaluate((W) => { const s = document.querySelector(`${W} .chat__scroll`); const b = [...document.querySelectorAll(`${W} .ss-bubble[aria-label="You"]`)].pop().getBoundingClientRect(); const r = s.getBoundingClientRect(); return { inView: b.top >= r.top && b.bottom <= r.bottom + 1, fromEnd: Math.round(s.scrollHeight - s.scrollTop - s.clientHeight), pill: !!document.querySelector(`${W} .chat__new[data-show]`) } }, W)
  say(seen.inView && !seen.pill, 'DK-4 a message sent after scrolling back comes into view', JSON.stringify(seen))
  // AX-10: pressing the pill puts the keyboard on the thread
  await p.evaluate((W) => { const s = document.querySelector(`${W} .chat__scroll`); s.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: -900 })); s.scrollTop = 600 }, W)
  await p.waitForTimeout(500)
  await p.focus(`${W} .chat__new`)
  await p.keyboard.press('Enter')
  await p.waitForTimeout(900)
  say((await active(p)) === 'div.chat__scroll', 'AX-10 the pill hands the keyboard to the thread', await active(p))

  // UX-23 (as it is now): the last reply is the end of the conversation. Shrug says nothing after it: no shrug, no
  // "anyway.", no bubbles that lead somewhere else
  const end = await p.evaluate((W) => {
    const rows = [...document.querySelectorAll(`${W} .chat__thread > *`)]
    const shrugs = rows.filter((r) => r.querySelector('.ss-bubble[aria-label="Shrug"]')).map((r) => r.textContent.trim())
    const lastReply = rows.map((r, i) => (r.querySelector('[data-person]') ? i : -1)).filter((i) => i >= 0).pop()
    return { shrugs, links: document.querySelectorAll(`${W} .chat__thread .chat-link`).length, people: document.querySelectorAll(`${W} .chat__thread [data-person]`).length, after: rows.slice(lastReply + 1).map((r) => r.textContent.trim()), mark: /ツ/.test(document.querySelector(`${W} .chat__thread`).textContent) }
  }, W)
  say(end.people === 80 && end.shrugs.join(' | ') === 'ok be honest. | what’s it actually like working with us?' && end.links === 0 && !end.mark && end.after.every((x) => /^(sent from far up|Delivered)$/.test(x)), 'UX-23 the last reply is the end of it: Shrug says nothing after it, and nothing in it leads elsewhere', JSON.stringify(end))
  say(A.realErrors(t.errors).length === 0, 'desktop: no console errors', A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // ---- while the replies are still coming: Resume, someone found before they have replied, and what the details start
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still' })
  p = t.page
  await p.waitForSelector(`${W} .composer__input`, { timeout: 20000 })
  await p.waitForFunction((W) => document.querySelectorAll(`${W} .chat__thread [data-person]:not([data-typing])`).length >= 2, W, { timeout: 30000 })
  await pick(p, 'view', 'Pause Replies')
  const stopped = await replies(p, W)
  await p.click(`${W} .chat__all--paused`)
  const went = await p.waitForFunction(([W, n]) => document.querySelectorAll(`${W} .chat__thread [data-person]:not([data-typing])`).length > n, [W, stopped], { timeout: 15000 }).then(() => true, () => false)
  const resumed = await p.evaluate((W) => ({ paused: !!document.querySelector(`${W} .chat__all--paused[data-show]`), offer: !!document.querySelector(`${W} .chat__all:not(.chat__all--paused)[data-show]`), menu: [...document.querySelectorAll('[data-menu="view"] [data-menu-item]')].map((i) => i.textContent.trim()).find((x) => /Replies$/.test(x)) }), W)
  say(went && !resumed.paused && resumed.offer && resumed.menu === 'Pause Replies' && (await active(p)) === 'div.chat__scroll', 'paused: Resume there sets the replies going again, with the keyboard on the thread', JSON.stringify({ went, ...resumed, on: await active(p) }))
  // someone still to reply, come to with the arrows from the search: picked out, and the conversation left to play
  await p.fill(`${W} .search__input`, 'aidaly')
  await p.waitForTimeout(400)
  await p.keyboard.press('ArrowDown')
  await p.waitForTimeout(400)
  const passed = await p.evaluate((W) => ({ people: document.querySelectorAll(`${W} .chat__thread [data-person]`).length, row: document.querySelector(`${W} .conv[data-selected]`)?.dataset.row, yet: document.querySelector(`${W} .conv[data-selected]`)?.hasAttribute('data-yet') }), W)
  say(passed.row === 'p:79' && passed.yet && passed.people < 80, 'DK-5 the arrows pass over someone still to reply without hurrying anyone', JSON.stringify(passed))
  // …and pressed: every reply is brought in, and theirs is gone to
  await p.keyboard.press('Enter')
  await p.waitForTimeout(1600)
  const brought = await p.evaluate((W) => { const s = document.querySelector(`${W} .chat__scroll`).getBoundingClientRect(); const b = document.querySelector(`${W} .chat__thread [data-person="79"]`)?.getBoundingClientRect(); const row = document.querySelector(`${W} [data-row="p:79"]`); return { people: document.querySelectorAll(`${W} .chat__thread [data-person]:not([data-typing])`).length, inView: !!b && b.top >= s.top - 2 && b.bottom <= s.bottom + 2, yet: row?.hasAttribute('data-yet'), said: row?.querySelector('.ss-row__preview')?.textContent.trim() } }, W)
  say(brought.people === 80 && brought.inView && !brought.yet && brought.said === 'Founder of Aidaly', 'DK-5 pressed, everyone’s replies are brought in and theirs is gone to', JSON.stringify(brought))
  await p.fill(`${W} .search__input`, '')
  // The details close on what changes the thread under them, so that it is seen
  await p.click(`${W} .chat-id`)
  await p.waitForTimeout(500)
  await p.locator(`${W} .details__row`, { hasText: 'Play From the Start' }).click()
  await p.waitForTimeout(700)
  const again = await p.evaluate((W) => ({ details: !!document.querySelector(`${W} .chat-details[data-show]`), people: document.querySelectorAll(`${W} .chat__thread [data-person]:not([data-typing])`).length }), W)
  say(!again.details && again.people === 0 && (await active(p)) === 'button.chat-id', 'Play From the Start in the details starts over and closes them, the keyboard back on the name', JSON.stringify({ ...again, on: await active(p) }))
  await p.click(`${W} .chat-id`)
  await p.waitForTimeout(500)
  await p.locator(`${W} .details__row`, { hasText: 'Show Every Reply' }).click()
  await p.waitForTimeout(900)
  const every = await p.evaluate((W) => ({ details: !!document.querySelector(`${W} .chat-details[data-show]`), people: document.querySelectorAll(`${W} .chat__thread [data-person]:not([data-typing])`).length }), W)
  say(!every.details && every.people === 80, 'Show Every Reply there brings everyone in and closes them too', JSON.stringify(every))
  say(A.realErrors(t.errors).length === 0, 'desktop (while replies come): no console errors', A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // ---- DK-16: replies that land where nobody can see them are new
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still' })
  p = t.page
  await p.waitForSelector(`${W} .composer__input`, { timeout: 20000 })
  await p.waitForFunction((W) => document.querySelectorAll(`${W} .chat__thread [data-person]:not([data-typing])`).length >= 1, W, { timeout: 30000 })
  await p.locator('.dock__item[data-dock-app="finder"]').click()
  await p.waitForTimeout(700)
  // (behind another window, what is picked in its list is grey: the blue is the window in front's)
  const dim = await p.evaluate((W) => getComputedStyle(document.querySelector(`${W} .conv[data-selected]`)).backgroundColor, W)
  say(dim === 'rgb(220, 220, 225)', 'behind another window, the conversation picked in the list is grey, not blue', dim)
  const night = await p.evaluate(async (W) => { const os = document.querySelector('.os'); const was = os.getAttribute('data-theme'); os.setAttribute('data-theme', 'dark'); await new Promise((done) => setTimeout(done, 400)); const row = document.querySelector(`${W} .conv[data-selected]`); const got = `${getComputedStyle(row).backgroundColor} ${getComputedStyle(row.querySelector('.ss-row__title')).color}`; os.setAttribute('data-theme', was); return got }, W)
  say(night === 'rgb(70, 70, 70) rgb(255, 255, 255)', 'and on a dark desk it is a dark grey with white words, as Notes’ is, not the light one', night)
  const beside = await replies(p, W)
  await p.waitForFunction(([W, n]) => document.querySelectorAll(`${W} .chat__thread [data-person]:not([data-typing])`).length >= n + 2, [W, beside], { timeout: 30000 })
  say(!(await p.locator('.dock__badge').count()), 'DK-16 a window in front that leaves the chat in sight: nothing is new', await p.locator('.dock__badge').count() ? await p.textContent('.dock__badge') : '')
  await pick(p, 'window', 'Fill')
  const covered = await replies(p, W)
  await p.waitForFunction(([W, n]) => document.querySelectorAll(`${W} .chat__thread [data-person]:not([data-typing])`).length >= n + 2, [W, covered], { timeout: 30000 })
  const badge = (await p.locator('.dock__badge').count()) ? Number(await p.textContent('.dock__badge')) : 0
  say(badge >= 2, 'DK-16 wholly covered by another window: the Dock counts what comes in', String(badge))
  await t.ctx.close()

  // ---- DK-8: half a small screen keeps the list; narrower, the list is a pane of its own
  t = await A.open(browser, { device: 'laptop', base: BASE, query: 'still' })
  p = t.page
  await p.waitForSelector(`${W} .composer__input`, { timeout: 20000 })
  await pick(p, 'window', 'Left Half')
  const half = await p.evaluate((W) => { const w = document.querySelector(W).getBoundingClientRect(); const s = document.querySelector(`${W} .chat-side`); const r = s.getBoundingClientRect(); return { width: Math.round(w.width), side: Math.round(r.width), rows: s.querySelectorAll('.conv').length, search: !!s.querySelector('.search__input'), back: getComputedStyle(document.querySelector(`${W} .chat-back`)).display, pane: Math.round(document.querySelector(`${W} .chat__pane`).getBoundingClientRect().width) } }, W)
  say(half.width < 640 && half.side > 150 && half.rows === 3 && half.search && half.back === 'none' && half.pane > 300, 'DK-8 tiled to half of 1280 the chat keeps its list and search', JSON.stringify(half))
  await p.screenshot({ path: path.join(OUT, 'desk-half.png') })
  await t.ctx.close()
  t = await A.open(browser, { device: { w: 900, h: 700, dpr: 1 }, base: BASE, query: 'still' })
  p = t.page
  await p.waitForSelector(`${W} .composer__input`, { timeout: 20000 })
  await pick(p, 'window', 'Left Half')
  const folded = await p.evaluate((W) => ({ width: Math.round(document.querySelector(W).getBoundingClientRect().width), side: getComputedStyle(document.querySelector(`${W} .ss-window__side`)).display, back: getComputedStyle(document.querySelector(`${W} .chat-back`)).display, label: document.querySelector(`${W} .chat-back`).getAttribute('aria-label') }), W)
  say(folded.width < 560 && folded.side === 'none' && folded.back !== 'none' && folded.label === 'Conversations', 'DK-8 folded (under 560): the conversation, with the way to the list in its bar', JSON.stringify(folded))
  await p.click(`${W} .chat-back`)
  await p.waitForTimeout(400)
  const listing = await p.evaluate((W) => ({ side: getComputedStyle(document.querySelector(`${W} .ss-window__side`)).display, main: getComputedStyle(document.querySelector(`${W} .ss-window__main`)).display, rows: document.querySelectorAll(`${W} .conv`).length, wide: Math.round(document.querySelector(`${W} .chat-side`).getBoundingClientRect().width) }), W)
  say(listing.side !== 'none' && listing.main === 'none' && listing.rows === 3 && listing.wide > 350, 'DK-8 the list is a pane of its own', JSON.stringify(listing))
  await p.screenshot({ path: path.join(OUT, 'desk-folded-list.png') })
  await p.click(`${W} [data-conversation="drops"]`)
  await p.waitForTimeout(400)
  const back = await p.evaluate((W) => ({ main: getComputedStyle(document.querySelector(`${W} .ss-window__main`)).display, name: document.querySelector(`${W} .chat-id__name span`).textContent }), W)
  say(back.main !== 'none' && back.name === 'Drops', 'DK-8 picking a conversation goes to it', JSON.stringify(back))
  say(A.realErrors(t.errors).length === 0, 'narrow desktop: no console errors', A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // ---- tb-8 / tb-9: finger sizes where there is a touch screen
  t = await A.open(browser, { device: 'ipad-land', base: BASE, query: 'still' })
  p = t.page
  await p.waitForSelector(`${W} .composer__input`, { timeout: 20000 })
  await p.fill(`${W} .composer__input`, 'x')
  await p.waitForTimeout(500)
  const sizes = await p.evaluate((W) => {
    const box = (sel) => { const r = document.querySelector(`${W} ${sel}`).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] }
    const hit = (sel) => { const el = document.querySelector(`${W} ${sel}`); const r = el.getBoundingClientRect(); const a = getComputedStyle(el, '::after'); const grow = a.content !== 'none' ? -parseFloat(a.top) - parseFloat(a.bottom) : 0; return Math.round(r.height + grow) }
    return { coarse: matchMedia('(any-pointer: coarse)').matches, plus: box('.composer__plus'), send: hit('.composer__send'), pill: Math.round(parseFloat(getComputedStyle(document.querySelector(`${W} .chat__new`)).height)) }
  }, W)
  say(sizes.coarse && sizes.plus[0] >= 36 && sizes.plus[1] >= 36 && sizes.send >= 36 && sizes.pill >= 36, 'tb-8/9 on a touch screen the +, send and the pill are 36px or more', JSON.stringify(sizes))
  await t.ctx.close()

  // ---- tb-6: what is typed and not sent goes with the visitor across a change of layout
  t = await A.open(browser, { device: 'ipad-land', base: BASE, query: 'still' })
  p = t.page
  await p.waitForSelector(`${W} .composer__input`, { timeout: 20000 })
  await p.fill(`${W} .composer__input`, 'half a thought')
  await p.evaluate(() => document.activeElement?.blur())
  await p.setViewportSize({ width: 600, height: 900 })
  await p.waitForSelector(`${F} .msg-field__input`, { timeout: 20000 })
  await p.waitForTimeout(900)
  const onPhone = await p.inputValue(`${F} .ios-page[data-pos="top"] .msg-field__input`)
  await p.setViewportSize({ width: 1180, height: 820 })
  await p.waitForSelector(`${W} .composer__input`, { timeout: 20000 })
  await p.waitForTimeout(700)
  say(onPhone === 'half a thought' && (await p.inputValue(`${W} .composer__input`)) === 'half a thought', 'tb-6 a draft goes with the visitor to the iPhone and back', `${onPhone} / ${await p.inputValue(`${W} .composer__input`)}`)
  await t.ctx.close()

  // ---- AX-14: under reduced motion the conversation is whole, read from its top, and none of it is new
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still', reducedMotion: true })
  p = t.page
  await p.waitForSelector(`${W} .composer__input`, { timeout: 20000 })
  await p.waitForTimeout(1200)
  const whole = await p.evaluate((W) => { const s = document.querySelector(`${W} .chat__scroll`); return { replies: document.querySelectorAll(`${W} .chat__thread [data-person]`).length, top: s.scrollTop, pill: document.querySelector(`${W} .chat__new[data-show]`)?.textContent.trim(), badge: document.querySelector('.dock__badge')?.textContent ?? null, next: !!document.querySelector(`${W} .chat__thread .chat-link`), all: !!document.querySelector(`${W} .chat__all[data-show]`) } }, W)
  say(whole.replies === 80 && whole.top === 0 && whole.pill === 'Latest' && whole.badge === null && !whole.next && !whole.all, 'AX-14 reduced motion: all eighty, from the top, "Latest" offered, nothing unread and nothing left to load', JSON.stringify(whole))
  // With every reply drawn: a phrase quoted in the middle of a sentence has a mark at each end that faces it.
  // (The reply written in Japanese, where a quotation stood hard against the words round it, was taken out
  // on 27 Nov: this is the one quoted phrase that is left)
  const quoted = await p.evaluate((W) => [...document.querySelectorAll(`${W} .chat__thread .ss-bubble__text`)].map((b) => b.textContent).find((text) => text.includes('value-add')) ?? '', W)
  say(quoted.includes('“value-add”') && !quoted.includes('”value') && !quoted.includes('"'), 'a quoted phrase opens with an opening mark and closes with a closing one', quoted.slice(Math.max(0, quoted.indexOf('value-add') - 30), quoted.indexOf('value-add') + 40))
  await t.ctx.close()
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still', reducedMotion: true })
  p = t.page
  await A.unlock(p)
  await p.waitForTimeout(600)
  const homeBadge = await p.evaluate(() => document.querySelector('.sb-dock .sb-badge')?.textContent ?? null)
  await A.at(p, 'messages', ['c:group'])
  await p.waitForTimeout(600)
  const there = await p.evaluate((F) => { const s = document.querySelector(`${F} .chat__scroll`); return { top: s.scrollTop, pill: document.querySelector(`${F} .chat__new[data-show]`)?.textContent.trim(), replies: document.querySelectorAll(`${F} .chat__thread [data-person]`).length } }, F)
  say(homeBadge === null && there.top === 0 && there.pill === 'Latest' && there.replies === 80, 'AX-14 on the iPhone too: no badge of eighty, and the conversation from its top', JSON.stringify({ homeBadge, ...there }))
  await t.ctx.close()
}

async function phone(browser) {
  let t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still' })
  let p = t.page
  await A.unlock(p)
  // UX-19: counted in words that agree (before anyone has replied, and after one)
  await A.at(p, 'messages', ['c:group'], 'details')
  const foot = () => p.evaluate((F) => [...document.querySelectorAll(`${F} .ios-sheet .ios-section__footer, ${F} .ios-sheet [class*="footer"]`)].map((x) => x.textContent.trim()).find((x) => /replied/.test(x)) ?? null, F)
  const f0 = await foot()
  await p.waitForFunction(() => /^1 of 80/.test([...document.querySelectorAll('.ios-sheet *')].map((x) => (x.children.length ? '' : x.textContent)).find((x) => /of 80/.test(x)) || ''), null, { timeout: 30000 }).catch(() => {})
  const f1 = await foot()
  say(/^(No one has replied yet\.|\d+ of 80 ha(s|ve) replied so far\.)$/.test(f0 || '') && (f1 === null || /^\d+ of 80 ha(s|ve) replied so far\.$/.test(f1)) && !/^1 of 80 have/.test(f1 || '') && !/^1 of 80 have/.test(f0 || ''), 'UX-19 "No one has replied yet." / "1 of 80 has replied so far."', `${f0} -> ${f1}`)
  // Two people under one name are spoken of as two (they are the fifty-fifth to reply: not yet, this early)
  const pair = p.locator(`${F} .msg-person`, { has: p.locator('.ios-cell__title', { hasText: 'Courtne Smith & Filip Diarra' }) })
  await pair.scrollIntoViewIfNeeded()
  await pair.tap()
  await p.waitForTimeout(400)
  const two = await p.locator(`${F} .msg-card__note`).textContent().catch(() => null)
  say(two === 'Courtne Smith & Filip Diarra haven’t replied yet.', 'a pair who have not replied yet are spoken of as the two they are', String(two))
  await p.locator(`${F} .ios-sheet button[aria-label^="Back to"]`).tap()
  await p.waitForTimeout(300)
  const lone = p.locator(`${F} .msg-person`).last()
  await lone.scrollIntoViewIfNeeded()
  await lone.tap()
  await p.waitForTimeout(400)
  const one = await p.locator(`${F} .msg-card__note`).textContent().catch(() => null)
  say(one === 'Maggie hasn’t replied yet.', 'and one person by their first name, as before', String(one))
  // (back to the list of people, for the next)
  await p.locator(`${F} .ios-sheet button[aria-label^="Back to"]`).tap()
  await p.waitForTimeout(300)
  // The card of someone who has replied: under its one row, what the row does, said the way iOS says such things
  await p.locator(`${F} .ios-sheet .msg-person`).first().tap()
  await p.waitForTimeout(700)
  const theirs = await p.evaluate((F) => { const s = document.querySelector(`${F} .ios-sheet`); return { name: s?.querySelector('.msg-card__name')?.textContent ?? '', row: s?.querySelector('.ios-cell')?.textContent ?? null, under: s?.querySelector('.ios-section__footer')?.textContent ?? null } }, F)
  say(theirs.row === 'Show in Testimonials' && theirs.under === `Opens the conversation at ${theirs.name.split(' ')[0]}’s reply.`, 'under Show in Testimonials on a person’s card: "Opens the conversation at Kevin’s reply."', JSON.stringify(theirs))
  await A.at(p, 'messages', ['c:group'])

  // AX-23: one control for Details; the camera is FaceTime
  const head = await p.evaluate((F) => ({ name: document.querySelector(`${F} .msg-head`)?.textContent.replace(/\s+/g, ' ').trim(), cam: document.querySelector(`${F} .ios-bar [aria-label="FaceTime"]`) ? 'FaceTime' : null, twins: document.querySelectorAll(`${F} [aria-label$="details"]`).length }), F)
  say(head.name === 'Testimonials. Details' && head.cam === 'FaceTime' && head.twins === 0, 'AX-23 the name opens Details; the camera is named for what it is', JSON.stringify(head))

  // Paused from the details, the conversation says so at its head; Resume there sets it going again
  const TOP = `${F} .ios-page[data-pos="top"]`
  await A.at(p, 'messages', ['c:group'], 'details')
  await p.locator(`${F} .ios-sheet [role="switch"][aria-label="Pause Replies"]`).tap()
  await p.waitForTimeout(400)
  await A.at(p, 'messages', ['c:group'])
  const held = await p.evaluate((TOP) => { const pill = document.querySelector(`${TOP} .chat__all--paused`); return { shown: pill?.hasAttribute('data-show'), says: pill?.textContent.replace(/\s+/g, ' ').trim(), n: document.querySelectorAll(`${TOP} .chat__thread [data-person]:not([data-typing])`).length } }, TOP)
  await p.locator(`${TOP} .chat__all--paused`).tap()
  const went = await p.waitForFunction(([TOP, n]) => document.querySelectorAll(`${TOP} .chat__thread [data-person]:not([data-typing])`).length > n, [TOP, held.n], { timeout: 15000 }).then(() => true, () => false)
  say(held.shown && /^Replies paused\s?·\s?Resume$/.test(held.says || '') && went && !(await p.locator(`${TOP} .chat__all--paused[data-show]`).count()), 'phone: paused, the head of the conversation says "Replies paused · Resume", and a tap there sets the replies going again', JSON.stringify({ ...held, went }))

  // UX-17: FaceTime answers in character
  const edges = () => p.evaluate(() => [getComputedStyle(document.querySelector('.ph-edge--top')).backgroundColor, getComputedStyle(document.querySelector('.ph-edge--foot')).backgroundColor].join(' | '))
  const clear = await edges()
  await p.locator(`${F} [aria-label="FaceTime"]`).tap()
  await p.waitForTimeout(700)
  const ft = await p.evaluate(() => { const a = document.querySelector('.msg-alert__box'); return { sheet: history.state?.shrug?.sheet, role: a?.getAttribute('role'), title: a?.querySelector('.msg-alert__title')?.textContent, say: a?.querySelector('.msg-alert__say')?.textContent, acts: [...(a?.querySelectorAll('.msg-alert__act') ?? [])].map((x) => x.textContent), focus: document.activeElement?.textContent } })
  say(ft.sheet === 'facetime' && ft.role === 'alertdialog' && ft.title === 'FaceTime Unavailable' && ft.say === 'Testimonials is not available for FaceTime.' && ft.acts.join() === 'OK' && ft.focus === 'OK', 'UX-17 the camera: "FaceTime Unavailable"', JSON.stringify(ft))
  // Its shade reaches the edges of the screen: the strips along the top and the foot are the white page under it (22% of black), not left white
  const shaded = await edges()
  say(clear === 'rgb(255, 255, 255) | rgb(255, 255, 255)' && shaded === 'rgb(199, 199, 199) | rgb(199, 199, 199)', 'an alert’s shade is told to the edges of the screen, as a sheet’s is', `${clear} -> ${shaded}`)
  await p.screenshot({ path: path.join(OUT, 'phone-facetime.png') })
  await p.locator('.msg-alert__act').tap()
  await p.waitForTimeout(700)
  say((await A.state(p)).place.sheet === null && !(await p.locator('.msg-alert').count()), 'UX-17 OK closes it')
  say((await edges()) === clear, 'and the edges are the page’s own again', await edges())
  await A.at(p, 'messages', ['c:drops'])
  await p.locator(`${F} [aria-label="FaceTime"]`).tap()
  await p.waitForTimeout(700)
  say((await p.textContent('.msg-alert__say')) === 'Drops is not available for FaceTime.', 'UX-17 in another conversation it is that one', await p.textContent('.msg-alert__say'))
  await p.goBack(); await p.waitForTimeout(700)
  say(!(await p.locator('.msg-alert:not([data-closing])').count()), 'UX-17 the browser’s Back closes it')

  // UX-2 (as it is now): a message sent in another conversation is delivered too
  await p.fill(`${F} .msg-field__input`, 'congrats')
  await p.locator(`${F} .msg-field__send`).tap()
  await p.waitForTimeout(1300)
  say((await active(p)) === 'input.msg-field__input', 'tb-10 the phone’s send button does not take the caret', await active(p))
  const sent = await p.evaluate((F) => { const rows = [...document.querySelectorAll(`${F} .ios-page[data-pos="top"] .chat__thread > *`)]; const at = rows.findIndex((r) => r.textContent.includes('congrats')); return { yours: !!rows[at]?.querySelector('.ss-bubble[aria-label="You"]'), under: rows[at + 1]?.textContent.trim(), last: at === rows.length - 2, failed: document.querySelectorAll(`${F} .chat-failed, ${F} .chat-undelivered`).length, sheet: history.state?.shrug?.sheet ?? null } }, F)
  say(sent.yours && sent.under === 'Delivered' && sent.last && sent.failed === 0 && sent.sheet === null, 'UX-2 phone: a message sent to anyone is delivered, with nothing to say it did not go', JSON.stringify(sent))
  await p.screenshot({ path: path.join(OUT, 'phone-delivered.png') })

  // MK-12 / tb-6: half a message survives Back and coming in again, and a look at another conversation
  await A.at(p, 'messages', ['c:group'])
  await p.fill(`${F} .msg-field__input`, 'half a mess')
  await p.locator(`${F} .msg-back`).tap()
  await p.waitForTimeout(900)
  await p.locator(`${F} [data-conversation="group"]`).tap()
  await p.waitForTimeout(1000)
  say((await p.inputValue(`${F} .ios-page[data-pos="top"] .msg-field__input`)) === 'half a mess', 'MK-12 half a message is still there after Back and in again', await p.inputValue(`${F} .ios-page[data-pos="top"] .msg-field__input`))
  say((await p.getAttribute(`${F} .ios-page[data-pos="top"] .msg-field__input`, 'dir')) === 'auto', 'MK-17 the phone’s field finds its own direction')
  await p.fill(`${F} .ios-page[data-pos="top"] .msg-field__input`, 'مرحبا')
  await p.locator(`${F} .ios-page[data-pos="top"] .msg-field__send`).tap()
  await p.waitForTimeout(900)
  const rtl = await p.evaluate((F) => { const x = [...document.querySelectorAll(`${F} .ss-bubble[aria-label="You"] .ss-bubble__text`)].pop(); return x ? getComputedStyle(x).direction : null }, F)
  say(rtl === 'rtl', 'MK-17 right-to-left words are laid out right to left', String(rtl))

  // The list: the conversation written in (above) says what was written, and when
  await p.locator(`${F} .msg-back`).tap()
  await p.waitForTimeout(900)
  const footOf = () => p.evaluate((F) => [...document.querySelectorAll(`${F} .ios-page[data-pos="top"] .ios-foot > button`)].map((b) => b.getAttribute('aria-label')).join(), F)
  const atRest = await footOf()
  const listed = await p.evaluate((F) => ({ rows: [...document.querySelectorAll(`${F} .msg-row`)].map((row) => ({ name: row.querySelector('.ss-row__title').textContent.replace(/, unread$/, ''), when: row.querySelector('.ss-row__meta')?.textContent.trim(), said: row.querySelector('.ss-row__preview')?.textContent.trim() })), now: [0, 60_000, 120_000].map((ago) => new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(Date.now() - ago)) }), F)
  // (the phone has the same conversations as the desktop: Testimonials, Drops, and the one Dom added on 3 Dec.
  // Drops was written in a moment ago, above, and so stands over the one that was not)
  say(listed.rows.map((row) => row.name).join(' | ') === 'Testimonials | Drops | What Intelligence Doesn’t Buy', 'phone: the list is the same three conversations, the one written in last standing first of the group chats; Creator Brands and Portfolio are not in it', listed.rows.map((row) => row.name).join(' | '))
  say(listed.rows[1]?.name === 'Drops' && listed.rows[1].said === 'congrats' && listed.now.includes(listed.rows[1].when), 'phone: the row of a conversation written in says what was written, and the time', JSON.stringify(listed))
  // (The phone's list has no search of its own for now: Shrug took it off. Its foot holds the compose button alone)
  say(atRest === 'New message' && (await p.locator(`${F} .ios-search__input`).count()) === 0 && (await p.locator(`${F} .msg-row`).count()) === 3, 'phone: the list has no search field, and its foot holds compose', atRest)

  // MK-13: flicked out of the App Switcher, Messages starts over: nothing is still being looked for
  const cdp = t.cdp
  const swipe = async ([x0, y0], [x1, y1], ms = 160, hold = 0) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] })
    const steps = Math.max(4, Math.round(ms / 16))
    for (let i = 1; i <= steps; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps }] })
      await p.waitForTimeout(ms / steps)
    }
    if (hold) await p.waitForTimeout(hold)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  const b = [t.device.w / 2, t.device.h - 6]
  await p.evaluate(() => document.activeElement?.blur())
  await swipe(b, [b[0], b[1] - 150], 240, 450)
  await p.waitForTimeout(900)
  const card = await p.evaluate(() => { const c = document.querySelector('.sb-slot[data-app="messages"] .sb-card__hit'); if (!c) return null; const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })
  if (card) await swipe(card, [card[0] + 4, card[1] - 330], 80)
  await p.waitForTimeout(1300)
  const quit = await p.evaluate(() => !document.querySelector('.sb-slot[data-app="messages"]'))
  await p.locator('.sb-dock .sb-icon[aria-label^="Messages"]').tap()
  await p.waitForTimeout(1100)
  const after = await p.evaluate((F) => ({ q: document.querySelector(`${F} .ios-search__input`)?.value, rows: document.querySelectorAll(`${F} .msg-row`).length }), F)
  say(quit && after.q === undefined && after.rows === 3, 'MK-13 flicked out of the switcher, Messages comes back whole', JSON.stringify({ quit, ...after }))
  // UX-23 on the phone (as it is now): everyone in, the last reply is the end of the conversation
  await A.at(p, 'messages', ['c:group'], 'details')
  await p.locator(`${F} .ios-sheet .ios-cell`, { hasText: 'Show Every Reply' }).tap()
  await p.waitForTimeout(1500)
  const ended = await p.evaluate((F) => { const thread = document.querySelector(`${F} .ios-page[data-pos="top"] .chat__thread`); return { people: thread.querySelectorAll('[data-person]').length, links: thread.querySelectorAll('.chat-link').length, anyway: /anyway\.|ツ/.test(thread.textContent) } }, F)
  say(ended.people === 80 && ended.links === 0 && !ended.anyway, 'UX-23 phone: the last reply is the end of it; nothing after it leads elsewhere', JSON.stringify(ended))

  say(A.realErrors(t.errors).length === 0, 'phone: no console errors', A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // ---- the + menu and the alert from the keyboard (the iPhone in its frame, on a computer)
  t = await A.open(browser, { device: { w: 700, h: 900, dpr: 1 }, base: BASE, query: 'still' })
  p = t.page
  await A.unlock(p)
  await A.at(p, 'messages', ['c:group'])
  // The + is the browser's own file picker: what is picked waits in the field, and goes into the conversation
  // as a bubble of its own, ahead of the words. (Nothing is sent anywhere: src/apps/chat.ts)
  await p.focus(`${F} .msg-more__button`)
  const asked = await picking(p, () => p.keyboard.press('Enter'))
  await p.waitForTimeout(300)
  const plus = { name: await p.locator(`${F} .msg-more__button`).getAttribute('aria-label'), menus: await p.locator(`${F} [role="menu"]`).count(), many: !!asked && asked.isMultiple() }
  say(!!asked && plus.many && plus.name === 'Add files' && plus.menus === 0, 'the phone’s + in a conversation asks the browser for files, any number of them; no menu of apps opens', JSON.stringify(plus))
  if (asked) {
    await asked.setFiles([{ name: 'deck.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(2048, 1) }, { name: 'dot.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') }])
    await p.waitForTimeout(400)
    const waiting = await p.evaluate((F) => ({ picks: [...document.querySelectorAll(`${F} .msgn-pick`)].map((x) => (x.querySelector('img') ? 'picture' : x.textContent.trim())), ready: !!document.querySelector(`${F} .msg-field__send[data-ready]`), hint: document.querySelector(`${F} .msg-field__input`).placeholder, drops: [...document.querySelectorAll(`${F} .msgn-pick__drop`)].map((x) => x.getAttribute('aria-label')) }), F)
    say(waiting.picks.length === 2 && /^deck\.pdf/.test(waiting.picks[0]) && /2 KB/.test(waiting.picks[0]) && waiting.picks[1] === 'picture' && waiting.ready && waiting.hint === 'Add comment or Send' && waiting.drops.join() === 'Remove deck.pdf,Remove dot.png', 'what was picked waits in the field (a file by its name and size, a picture as itself), each with a way back out, and the message can be sent', JSON.stringify(waiting))
    await p.locator(`${F} .msgn-pick__drop`).first().click()
    await p.waitForTimeout(200)
    const left = await p.locator(`${F} .msgn-pick`).count()
    await p.locator(`${F} .msg-more__button`).focus()
    const again = await picking(p, () => p.keyboard.press('Enter'))
    if (again) await again.setFiles([{ name: 'one-pager.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(300, 1) }])
    await p.waitForTimeout(300)
    const before = await p.locator(`${F} .ss-bubble[data-file]`).count()
    await p.locator(`${F} .msg-field__send[data-ready]`).click()
    await p.waitForTimeout(1200)
    const went = await p.evaluate((F) => ({ files: [...document.querySelectorAll(`${F} .ss-bubble[data-file]`)].map((b) => (b.querySelector('img.chat-pic') ? 'picture' : b.textContent.trim())), waiting: document.querySelectorAll(`${F} .msgn-pick`).length, place: history.state?.shrug?.stacks?.messages?.join(), receipt: [...document.querySelectorAll(`${F} .ss-receipt`)].pop()?.textContent.trim() }), F)
    say(left === 1 && before === 0 && went.files.length === 2 && went.files[0] === 'picture' && /^one-pager\.pdf300 bytes$/.test(went.files[1]) && went.waiting === 0 && went.place === 'c:group' && went.receipt === 'Delivered', 'a file taken back out does not go; the rest go into the conversation, each its own bubble, and the field is empty again', JSON.stringify({ left, before, went }))
    await p.reload()
    await p.waitForTimeout(1200)
    await A.unlock(p).catch(() => {})
    await A.at(p, 'messages', ['c:group'])
    const kept = await p.evaluate((F) => [...document.querySelectorAll(`${F} .ss-bubble[data-file]`)].map((b) => (b.querySelector('img') ? 'picture' : b.textContent.trim())), F)
    say(kept.length === 2 && /^dot\.png/.test(kept[0]) && /^one-pager\.pdf/.test(kept[1]), 'after a reload the files sent are still in the conversation, by their names (a page cannot keep a picture)', JSON.stringify(kept))
  }
  await p.focus(`${F} [aria-label="FaceTime"]`)
  await p.keyboard.press('Enter')
  await p.waitForTimeout(600)
  await p.keyboard.press('Tab')
  const trapped = await p.evaluate(() => !!document.activeElement?.closest('.msg-alert__box'))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(700)
  const backOn = await p.evaluate(() => ({ on: document.activeElement?.getAttribute('aria-label'), sheet: history.state?.shrug?.sheet, place: history.state?.shrug?.stacks?.messages?.join() }))
  say(trapped && backOn.on === 'FaceTime' && backOn.sheet === null && backOn.place === 'c:group', 'UX-17 the alert keeps Tab, closes on Escape alone, and gives the keyboard back', JSON.stringify({ trapped, ...backOn }))
  say(A.realErrors(t.errors).length === 0, 'framed phone: no console errors', A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()
}

async function keep(browser) {
  // ---- RS-17 / MK-7: a reload comes back with what had been said, the visitor's own included, and carries on
  for (const device of ['desktop', 'iphone']) {
    const t = await A.open(browser, { device, base: BASE, query: 'still' })
    const p = t.page
    const root = device === 'desktop' ? W : F
    const field = device === 'desktop' ? `${W} .composer__input` : `${F} .msg-field__input`
    if (device === 'iphone') { await A.unlock(p); await A.at(p, 'messages', ['c:group']) }
    await p.waitForSelector(field, { timeout: 20000 })
    await p.waitForFunction((root) => document.querySelectorAll(`${root} .chat__thread [data-person]:not([data-typing])`).length >= 2, root, { timeout: 40000 })
    await p.fill(field, 'kept across a reload')
    await p.keyboard.press('Enter')
    await p.waitForFunction((root) => document.querySelectorAll(`${root} .chat__thread [data-person]:not([data-typing])`).length >= 3, root, { timeout: 40000 })
    await p.fill(field, 'not sent yet')
    const before = await p.evaluate((root) => [...document.querySelectorAll(`${root} .chat__thread > .ss-bubble-row`)].map((r) => (r.querySelector('.ss-bubble[aria-label="You"]') ? 'mine' : r.querySelector('[data-person]') ? `p${r.querySelector('[data-person]').dataset.person}` : 'shrug')).filter((x) => x !== 'shrug'), root)
    await p.reload({ waitUntil: 'load' })
    await p.waitForSelector(field, { timeout: 20000 })
    await p.waitForTimeout(700)
    const after = await p.evaluate((root) => ({
      order: [...document.querySelectorAll(`${root} .chat__thread > .ss-bubble-row`)].filter((r) => !r.querySelector('[data-typing]')).map((r) => (r.querySelector('.ss-bubble[aria-label="You"]') ? 'mine' : r.querySelector('[data-person]') ? `p${r.querySelector('[data-person]').dataset.person}` : 'shrug')).filter((x) => x !== 'shrug'),
      mine: document.querySelector(`${root} .ss-bubble[aria-label="You"] .ss-bubble__text`)?.textContent,
      line: document.querySelector(`${root} .ss-bubble[aria-label="You"]`)?.closest('.ss-bubble-row')?.nextElementSibling?.textContent.trim(),
      question: [...document.querySelectorAll(`${root} .chat__thread .ss-bubble-row[data-from="me"] .ss-bubble__text`)].slice(0, 2).map((x) => x.textContent).join(' '),
      badge: document.querySelector('.dock__badge, .sb-dock .sb-badge')?.textContent ?? null,
    }), root)
    const kept = before.filter((x) => !/typing/.test(x))
    say(after.question === 'ok be honest. what’s it actually like working with us?' && after.order.slice(0, kept.length - 1).join() === kept.slice(0, kept.length - 1).join() && after.order.length >= 3, `RS-17 ${device}: after a reload the replies that had come in are there, in place`, JSON.stringify({ before, after: after.order }))
    say(after.mine === 'kept across a reload' && after.line === 'Delivered' && after.order.includes('mine'), `MK-7 ${device}: the visitor’s own message is back, where it was`, JSON.stringify(after))
    say((await p.inputValue(field)) === 'not sent yet', `tb-6 ${device}: what was typed and not sent is back too`, await p.inputValue(field))
    say(after.badge === null, `RS-17 ${device}: what had been seen is not new again`, String(after.badge))
    const n = after.order.filter((x) => x !== 'mine').length
    await p.waitForFunction(([root, n]) => document.querySelectorAll(`${root} .chat__thread [data-person]:not([data-typing])`).length > n, [root, n], { timeout: 40000 }).catch(() => {})
    say((await replies(p, root)) > n, `RS-17 ${device}: and the conversation carries on from there`, `${n} -> ${await replies(p, root)}`)
    // Play From the Start still starts over
    if (device === 'desktop') {
      await pick(p, 'view', 'Play From the Start')
      await p.waitForTimeout(900)
      say((await replies(p, root)) === 0, 'RS-17 Play From the Start starts over', String(await replies(p, root)))
      await p.reload({ waitUntil: 'load' })
      await p.waitForSelector(field, { timeout: 20000 })
      await p.waitForTimeout(600)
      say((await replies(p, root)) <= 1, 'RS-17 …and a reload straight after is a fresh start', String(await replies(p, root)))
    }
    say(A.realErrors(t.errors).length === 0, `${device} (reload): no console errors`, A.realErrors(t.errors).join(' | ').slice(0, 300))
    await t.ctx.close()
  }
  // a tab whose storage is refused still works (a sandboxed frame): nothing kept, nothing broken
  const t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  await t.page.addInitScript(() => { Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('denied', 'SecurityError') } }) })
  await t.page.goto(BASE + '?still', { waitUntil: 'load' })
  await t.page.waitForFunction((W) => document.querySelectorAll(`${W} .chat__thread [data-person]`).length >= 1, W, { timeout: 40000 }).catch(() => {})
  say((await t.page.locator(`${W} .chat__thread [data-person]`).count()) >= 1 && A.realErrors(t.errors).length === 0, 'RS-17 with storage refused the conversation still plays, with no error', A.realErrors(t.errors).join(' | ').slice(0, 200))
  await t.ctx.close()
}

// A post's photo (Dom, 8 Dec: "Change Twitter embeds inside Group Chat (like the Sarah one), by adding a photo to make it
// look more like YouTube embeds. Enable adding the photo to Settings"). Sarah Guo's post has Dom's picture for it as
// built (9 Dec: "Add the final image into the Sarah embed so I can see how it looks"), and Settings sets another:
// the card has it large at its head, the card's width, over the words, on the desk and on a phone.
async function photo(browser) {
  const S = '.wf[data-app="admin"]'
  const ITEM = `${S} [data-sets-pane="item"]`
  const KEPT = 'shrug:content.v1'
  const cardOf = (p, root) =>
    p.evaluate((root) => {
      const a = document.querySelector(`${root} .chat__thread [data-line="0"] a.chat-card`)
      const img = a?.querySelector('img.chat-card__photo')
      const r = a?.getBoundingClientRect()
      const i = img?.getBoundingClientRect()
      const head = a?.querySelector('.chat-card__head')?.getBoundingClientRect()
      return a ? { photo: !!img, drawn: img?.naturalWidth ?? 0, src: img?.getAttribute('src')?.slice(0, 11) ?? null, first: a.firstElementChild === img, wide: !!i && Math.abs(i.width - r.width) < 1.5 && Math.abs(i.left - r.left) < 1.5 && Math.abs(i.top - r.top) < 1.5, over: !!i && !!head && i.bottom <= head.top + 0.5, h: i ? Math.round(i.height) : 0, alt: img?.getAttribute('alt') ?? null, text: a.querySelector('.chat-card__text')?.textContent.slice(0, 40) ?? null } : null
    }, root)
  // As built: no photo, and the card as it was
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=messages' })
  let p = t.page
  await p.waitForSelector(`${W} [data-conversation="intelligence"]`, { timeout: 20000 })
  await p.click(`${W} [data-conversation="intelligence"]`); await p.waitForTimeout(900)
  await p.waitForFunction((W) => document.querySelector(`${W} .chat__thread [data-line="0"] img.chat-card__photo`)?.naturalWidth > 0, W, { timeout: 15000 }).catch(() => {})
  const built = await cardOf(p, W)
  say(!!built && built.photo && built.drawn > 0 && built.src === '/rooms/inte' && built.first && built.wide && built.over && built.h > 80 && built.alt === '' && /^One of the most valuable/.test(built.text ?? ''), 'photo: as built, Sarah Guo’s post has Dom’s picture at the head of its card, the card’s whole width, over her name and her words', JSON.stringify(built))
  await p.screenshot({ path: path.join(OUT, 'messages-photo-built.png') })
  await t.ctx.close()
  // The team sets one in Settings, on her message
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.locator('.menubar__login').click()
  await p.locator('.account input[type=email]').fill('team@example.com')
  await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.keyboard.type('4155550161'); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
  await p.keyboard.type('246810'); await p.waitForTimeout(1500)
  await p.keyboard.type('Tess Team')
  await p.locator('.account__go').click(); await p.waitForTimeout(1300)
  await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
  await p.locator('.account__row', { hasText: 'Open Settings' }).click()
  await p.waitForSelector(`${S}[data-open] [data-sets-pane="apps"]`, { timeout: 15000 }); await p.waitForTimeout(600)
  await p.locator(`${S} [data-sets-go="messages"]`).click(); await p.waitForTimeout(600)
  await p.locator(`${S} [data-sets-list="messages.conversations"] [data-sets-item="intelligence"] [data-sets-fold]`).click(); await p.waitForTimeout(600)
  const UNDER = `${S} [data-sets-list="messages.conversations"] [data-sets-under="intelligence"]`
  // (another of her conversation's messages, which is not set as the post, has no Photo to fill)
  await p.locator(`${UNDER} [data-sets-item="intelligence.1"] .sets-item__open`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing="intelligence.1"]`, { timeout: 5000 }); await p.waitForTimeout(250)
  const reply = await p.locator(`${ITEM} [data-sets-field="photo"]`).count()
  // (back to Group Chat’s pane by its row down the side: the item’s own way back leads to the conversation it is in)
  await p.locator(`${S} [data-sets-go="messages"]`).click(); await p.waitForTimeout(600)
  if (!(await p.locator(UNDER).count())) { await p.locator(`${S} [data-sets-list="messages.conversations"] [data-sets-item="intelligence"] [data-sets-fold]`).click(); await p.waitForTimeout(600) }
  await p.locator(`${UNDER} [data-sets-item="intelligence.0"] .sets-item__open`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing="intelligence.0"]`, { timeout: 5000 }); await p.waitForTimeout(250)
  const field = await p.evaluate((ITEM) => { const input = document.querySelector(`${ITEM} [data-sets-field="photo"]`); const row = input?.closest('.sets-field'); return input ? { value: input.value, name: row?.querySelector('label, .sets-field__name')?.textContent.trim() ?? null, choose: row?.querySelector('[data-sets-choose]')?.textContent.trim() ?? null } : null }, ITEM)
  say(reply === 0 && !!field && field.value === '/rooms/intelligence/post.webp' && /^(Choose File…|Replace…)$/.test(field.choose ?? ''), 'photo: in Settings her message, which is set as the post, has a Photo, holding the picture it was built with, and a button to choose another; a reply has none', JSON.stringify({ reply, field }))
  const pic = Buffer.from((await p.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 800, height: 450 }); const g = c.getContext('2d'); g.fillStyle = '#1d3557'; g.fillRect(0, 0, 800, 450); g.fillStyle = '#e63946'; g.fillRect(300, 150, 200, 150); return c.toDataURL('image/png') })).split(',')[1], 'base64')
  await p.locator(`${ITEM} [data-sets-file="photo"]`).setInputFiles({ name: 'sarah.png', mimeType: 'image/png', buffer: pic })
  await p.waitForFunction((ITEM) => /is uploaded/.test(document.querySelector(`${ITEM} [data-sets-upload-said]`)?.textContent ?? ''), ITEM, { timeout: 15000 }).catch(() => {})
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForTimeout(400)
  await p.locator(`${S} [data-sets-unsaved] button`, { hasText: 'Save' }).click(); await p.waitForTimeout(1200)
  const stored = await p.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEPT)
  const sarah = (stored?.saved?.['messages.lines'] ?? []).find((item) => item.id === 'intelligence.0')
  say(!!sarah && /^data:image\//.test(sarah.photo ?? '') && sarah.card === true, 'photo: Save keeps it on her message, in this browser', JSON.stringify({ photo: String(sarah?.photo).slice(0, 20), card: sarah?.card }))
  say(A.realErrors(t.errors).length === 0, 'photo: the team, no console errors', A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()
  // What everybody is shown: the desk, and a phone
  for (const device of ['desktop', 'iphone']) {
    t = await A.open(browser, { device, base: BASE, goto: false })
    await t.ctx.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value) }, [KEPT, JSON.stringify(stored)])
    p = t.page
    let root = W
    if (device === 'desktop') {
      await p.goto(`${BASE}?still&empty&open=messages`, { waitUntil: 'load', timeout: 90000 })
      await p.waitForSelector(`${W} [data-conversation="intelligence"]`, { timeout: 20000 })
      await p.click(`${W} [data-conversation="intelligence"]`); await p.waitForTimeout(900)
    } else {
      await p.goto(`${BASE}?still`, { waitUntil: 'load', timeout: 90000 })
      await A.unlock(p)
      await A.at(p, 'messages', ['c:intelligence'])
      root = F
    }
    await p.waitForFunction((root) => document.querySelector(`${root} .chat__thread [data-line="0"] img.chat-card__photo`)?.naturalWidth > 0, root, { timeout: 15000 }).catch(() => {})
    const card = await cardOf(p, root)
    say(!!card && card.photo && card.drawn > 0 && card.src === 'data:image/' && card.first && card.wide && card.over && card.h > 80 && card.alt === '' && /^One of the most valuable/.test(card.text ?? ''), `photo (${device}): her post’s card has the photo at its head, large, the card’s whole width, over her name and her words`, JSON.stringify(card))
    await p.screenshot({ path: path.join(OUT, `messages-photo-${device}.png`) })
    say(A.realErrors(t.errors).length === 0, `photo (${device}): no console errors`, A.realErrors(t.errors).join(' | ').slice(0, 300))
    await t.ctx.close()
  }
}

;(async () => {
  const browser = await A.launch()
  try {
    if (!ONLY || ONLY === 'desk') await desk(browser)
    if (!ONLY || ONLY === 'phone') await phone(browser)
    if (!ONLY || ONLY === 'keep') await keep(browser)
    if (!ONLY || ONLY === 'photo') await photo(browser)
  } catch (e) {
    failed++
    console.log('FAIL  the run stopped  (' + String(e).split('\n')[0] + ')')
  }
  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'ALL PASS')
  process.exit(failed ? 1 : 0)
})()
