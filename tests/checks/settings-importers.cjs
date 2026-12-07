// Settings' importers, in the demo (Dom, 7 Dec; src/apps/settings-importers.tsx, src/os/importers.ts).
//   Hall of Fame   "+ Add Tweet…" ("a +add tweet button that lets the user link to the tweet"): a sheet with one
//                  field for the post's link; what is not a link is said, and nothing is asked; a link adds the post
//                  first in the list, opened, with what the team can set (the category it is filed under, shown or
//                  not) and what they cannot (who posted it, its first words); the post whole is not a field of the
//                  form; it is in the Hall of Fame app at once on this desk, and kept by Save. The demo has no
//                  server, so the sheet says so and any link adds one sample post (the first post on X):
//                  store/tests/importers.mjs holds the server, which reads the post at the link
//   Mail           "Import PDF…" (8 Dec: "Auto fill via PDF (add functionality and the button)"): how a thread's
//                  words are read, given lines of them (Outlook's heads, Gmail's printout, none at all; when each was
//                  sent; names kept and addresses left out); then a PDF made here, as Gmail prints a thread, read in
//                  the browser with nothing uploaded: a new exchange filled in and opened, with its emails as Email 1
//                  and Email 2; one longer than an email holds is cut, and a sheet says so; a scan, and what is not a
//                  PDF, are said. (Notes had "Import PDF…" until 8 Dec: Dom, "Remove Import PDF")
//   node settings-importers.cjs http://127.0.0.1:4370/
const A = require('./lib.cjs')
const fs = require('fs')
const os = require('os')
const path = require('path')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const W = '.wf[data-app="admin"]'
const ITEM = `${W} [data-sets-pane="item"]`
const POSTS = `${W} [data-sets-list="halloffame.posts"]`
const NOTES = `${W} [data-sets-list="notes.questions"]`
const EXCHANGES = `${W} [data-sets-list="mail.exchanges"]`
const SHEET = `${W} [data-sets-sheet]`
const TEAM = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }

/** A PDF of Helvetica words, written out here: pages of lines, each with its size and its height on the page. */
function pdfOf(pages, title) {
  // (in the font's own letters, WinAnsi: a bullet is 0x95)
  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/•/g, '\x95')
  const objects = []
  const add = (body) => objects.push(body) && objects.length
  const catalog = add(null)
  const tree = add(null)
  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  const kids = pages.map((lines) => {
    const stream = lines.map(([text, size, y]) => `BT /F1 ${size} Tf 1 0 0 1 72 ${y} Tm (${esc(text)}) Tj ET`).join('\n')
    const contents = add(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`)
    return add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${contents} 0 R >>`)
  })
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${tree} 0 R >>`
  objects[tree - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`
  const info = title ? add(`<< /Title (${esc(title)}) >>`) : null
  let out = '%PDF-1.4\n'
  const at = []
  objects.forEach((body, i) => {
    at.push(Buffer.byteLength(out, 'latin1'))
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = Buffer.byteLength(out, 'latin1')
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R${info ? ` /Info ${info} 0 R` : ''} >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

;(async () => {
  const browser = await A.launch()
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shrug-importers-'))
  const logIn = async (p, who) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account input[type=email]').fill(who.email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(who.phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    if (who.name) await p.keyboard.type(who.name)
    await p.locator('.account__go').click(); await p.waitForTimeout(1300)
  }
  const fromSheet = async (p) => {
    await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
    await p.locator('.account__row', { hasText: 'Open Settings' }).click()
    await p.waitForSelector(`${W}[data-open] [data-sets-pane="apps"]`, { timeout: 15000 })
    await p.waitForTimeout(900)
  }
  const pane = async (p, id) => { await p.locator(`${W} [data-sets-go="${id}"]`).click(); await p.waitForTimeout(400) }
  const rowIds = (p, box) => p.evaluate((box) => [...document.querySelectorAll(`${box} [data-sets-item]`)].map((row) => row.dataset.setsItem), box)
  const field = (p, id) => p.evaluate(({ ITEM, id }) => { const el = document.querySelector(`${ITEM} [data-sets-field="${id}"]`); return el ? { tag: el.tagName.toLowerCase(), fixed: el.hasAttribute('data-sets-fixed'), says: el.tagName === 'SELECT' || el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' ? el.value : el.textContent.trim() } : null }, { ITEM, id })
  const sheet = (p) => p.evaluate((SHEET) => { const el = document.querySelector(SHEET); return el ? { name: el.dataset.setsSheet, title: el.querySelector('.sets-ask__title')?.textContent.trim(), role: el.querySelector('[role="dialog"]')?.getAttribute('aria-modal'), problem: el.querySelector('[data-sets-sheet-problem]')?.textContent.trim() ?? null, demo: el.querySelector('[data-sets-sheet-demo]')?.textContent.trim() ?? null, focus: document.activeElement?.matches('[data-sets-sheet-link], [data-sets-sheet-first]') ?? false, words: el.querySelector('.sets-ask__words')?.textContent.trim() } : null }, SHEET)
  const unsaved = (p) => p.evaluate((W) => document.querySelector(`${W} [data-sets-unsaved] .sets-unsaved__says`)?.textContent.trim() ?? null, W)

  const t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  const p = t.page
  // (the sample post's pictures are on X: here they are a picture of this page's own, so that nothing leaves the machine)
  const dot = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')
  await t.ctx.route(/^https:\/\/(pbs|video|abs)\.twimg\.com\//, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: dot }))
  const asked = []
  p.on('request', (r) => { const url = new URL(r.url()); if (url.pathname.startsWith('/api/') || (r.method() !== 'GET' && url.host === new URL(BASE).host)) asked.push(`${r.method()} ${url.pathname}`) })
  await logIn(p, TEAM)
  await fromSheet(p)

  // ---- Hall of Fame: "+ Add Tweet…"
  await pane(p, 'halloffame')
  const before = await rowIds(p, POSTS)
  const head = await p.evaluate((POSTS) => [...document.querySelectorAll(`${POSTS} .sets-items__head button`)].map((b) => `${b.textContent.trim()}${b.hasAttribute('data-sets-add') ? ' [add]' : ''}`), POSTS)
  check('Hall of Fame’s posts have “+ Add Tweet…” at the head of the list, and no plain Add (a post is not typed in)', before.length > 50 && JSON.stringify(head) === JSON.stringify(['+ Add Tweet…']), JSON.stringify(head))
  await p.locator(`${POSTS} [data-sets-import="tweet"]`).click(); await p.waitForSelector(SHEET, { timeout: 5000 }); await p.waitForTimeout(300)
  let s = await sheet(p)
  check('it puts up a sheet over the window: a title, what to do, one field for the link, where the keys land', s?.name === 'tweet' && s.title === 'Add a Post from X' && s.role === 'true' && s.focus && /^Paste the post’s link\./.test(s.words) && (await p.locator(`${SHEET} input`).count()) === 1, JSON.stringify(s))
  check('…and says plainly that the demo adds a sample, and the real site reads the post at the link', /On the real site this reads the post at your link from X\. This demo has no server/.test(s?.demo ?? ''), s?.demo)
  await p.locator(`${SHEET} [data-sets-sheet-go]`).click(); await p.waitForTimeout(300)
  check('Add with nothing in the field says to paste the link first', (await sheet(p))?.problem === 'Paste the post’s link first.', (await sheet(p))?.problem)
  await p.locator(`${SHEET} [data-sets-sheet-link]`).fill('https://example.com/not/a/post'); await p.keyboard.press('Enter'); await p.waitForTimeout(400)
  s = await sheet(p)
  check('what is not a link to a post on X is said, and nothing is added', /^That is not a link to a post on X\./.test(s?.problem ?? '') && JSON.stringify(await rowIds(p, POSTS)) === JSON.stringify(before), s?.problem)
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  check('Escape puts the sheet away', (await sheet(p)) === null)
  await p.locator(`${POSTS} [data-sets-import="tweet"]`).click(); await p.waitForSelector(SHEET, { timeout: 5000 })
  await p.locator(`${SHEET} [data-sets-sheet-link]`).fill('https://x.com/jack/status/20'); await p.locator(`${SHEET} [data-sets-sheet-go]`).click()
  await p.waitForSelector(`${ITEM}[data-sets-editing="20"]`, { timeout: 8000 }); await p.waitForTimeout(500)
  const post = { about: await field(p, 'about'), by: await field(p, 'by'), words: await field(p, 'words'), data: await field(p, 'post') }
  check('a link adds the post and opens it: the sheet is gone, the post is new, filed under a category that can be chosen', (await sheet(p)) === null && post.about?.tag === 'select' && post.about.says.length > 0 && /^A new post in Hall of Fame\./.test(await p.locator(`${ITEM} .sets-lede`).textContent()), JSON.stringify(post))
  check('…who posted it and how it begins are filled in from it, and are not typed over; the post whole is not a field of the form', post.by?.fixed && post.by.says === 'jack' && post.words?.fixed && post.words.says === 'just setting up my twttr' && post.data === null, JSON.stringify(post))
  await p.locator(`${ITEM} select[data-sets-field="about"]`).selectOption('modretro'); await p.waitForTimeout(500)
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(POSTS, { timeout: 5000 }); await p.waitForTimeout(400)
  const after = await rowIds(p, POSTS)
  check('…it is first in the list, and everything else is as it was', after[0] === '20' && JSON.stringify(after.slice(1)) === JSON.stringify(before), JSON.stringify(after.slice(0, 3)))
  check('…and it is a change waiting to be saved', /1/.test((await unsaved(p)) ?? ''), await unsaved(p))
  await p.locator(`${POSTS} [data-sets-import="tweet"]`).click(); await p.waitForSelector(SHEET, { timeout: 5000 })
  await p.locator(`${SHEET} [data-sets-sheet-link]`).fill('https://twitter.com/jack/status/20'); await p.keyboard.press('Enter'); await p.waitForTimeout(500)
  check('the same post again is not added twice: the sheet says it is there already', (await sheet(p))?.problem === 'That post is in the list already.' && (await rowIds(p, POSTS)).length === after.length, (await sheet(p))?.problem)
  await p.locator(`${SHEET} button`, { hasText: 'Cancel' }).click(); await p.waitForTimeout(300)
  // In the app, at once, on this desk
  await p.locator(`${POSTS} [data-sets-item="20"] .sets-item__open`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing="20"]`, { timeout: 5000 })
  await p.locator(`${ITEM} .sets-btn`, { hasText: 'Open Hall of Fame' }).click(); await p.waitForTimeout(1800)
  const inApp = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="halloffame"]'); return w ? { has: w.textContent.includes('just setting up my twttr'), link: !!w.querySelector('a[href="https://x.com/jack/status/20"]') } : null })
  check('the post is in the Hall of Fame app at once, on this desk, as a post on X, leading to it there', inApp?.has && inApp.link, JSON.stringify(inApp))
  // (Hall of Fame closed again, so that Settings is in front)
  await p.locator('.wf[data-app="halloffame"] .wf__light[data-kind="close"]').click(); await p.waitForTimeout(700)
  await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(900)
  const keptPost = await p.evaluate(() => { const kept = JSON.parse(localStorage.getItem('shrug:content.v1') || 'null'); const one = kept?.saved?.['halloffame.posts']?.[0]; return one ? { id: one.id, about: one.about, post: JSON.parse(one.post || 'null') } : null })
  check('Save keeps it, the post whole, filed where it was set', keptPost?.id === '20' && keptPost.about === 'modretro' && keptPost.post?.url === 'https://x.com/jack/status/20' && keptPost.post?.by?.picture?.startsWith('https://pbs.twimg.com/'), JSON.stringify(keptPost)?.slice(0, 200))
  await pane(p, 'history'); await p.waitForTimeout(300)
  const history = await p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-pane="history"] [data-sets-saved]`)].map((row) => row.querySelector('.sets-change__what').textContent.trim()), W)
  check('…and History says a post was added', history.some((line) => /Added “jack”/.test(line)), JSON.stringify(history))

  // ---- Mail: "Import PDF…" (Dom, 8 Dec: "Auto fill via PDF (add functionality and the button)"). Notes had one
  // until 8 Dec, when Dom asked for it to go ("Remove Import PDF")
  await pane(p, 'notes')
  const noteHeads = await p.evaluate((NOTES) => [...document.querySelectorAll(`${NOTES} .sets-items__head button`)].map((b) => b.textContent.trim()), NOTES)
  check('Notes’ notes have Add note and no Import PDF… (Dom, 8 Dec: "Remove Import PDF")', JSON.stringify(noteHeads) === JSON.stringify(['Add note']), JSON.stringify(noteHeads))
  await pane(p, 'mail')
  const exchanges = await rowIds(p, EXCHANGES)
  const mailHeads = await p.evaluate((EXCHANGES) => [...document.querySelectorAll(`${EXCHANGES} > .sets-items__head button`)].map((b) => b.textContent.trim()), EXCHANGES)
  check('Mail’s exchanges have “Import PDF…” beside New exchange', exchanges.length === 20 && JSON.stringify(mailHeads) === JSON.stringify(['New exchange', 'Import PDF…']), JSON.stringify({ mailHeads, n: exchanges.length }))
  // The reading itself, given lines of words (what a PDF's are read as: a line to each, an empty one where a paragraph ends)
  const read = await p.evaluate(() => {
    const { threadOf, sentOf, namesOf } = window.__shrugMailPdf
    return {
      sent: ['Mon, Nov 16, 2026 at 4:20 PM', '16 November 2026 16:20', '2026-11-16', '11/16/2026 12:05 AM', 'Tuesday, 17th Nov 2026, 9:14', 'yesterday', 'Feb 30, 2026'].map(sentOf),
      names: namesOf('"Sam Example" <sam@example.com>, niv@example.com; Ada <ada@example.com>'),
      // (Outlook's, newest first, each with its head of From, Sent, To and Subject)
      outlook: threadOf(['From: Niv <niv@example.com>', 'Sent: Tuesday, November 17, 2026 8:05 AM', 'To: Sam Example <sam@example.com>', 'Subject: RE: Intro: Sam and Ada', '', 'Thanks, Sam.', '', 'From: Sam Example <sam@example.com>', 'Sent: Monday, November 16, 2026 4:20 PM', 'To: niv@example.com', 'Subject: Intro: Sam and Ada', '', 'Niv, meet Ada.', 'She is raising.', '', 'Write to her at ada@example.com, today.']),
      // (Gmail's printed thread: its name and its count, the subject, then each email's head as a name, an address and the day)
      gmail: threadOf(['Gmail Tess Team <team@example.com>', 'Intro: Sam and Ada', '2 messages', 'Sam Example <sam@example.com> Mon, Nov 16, 2026 at 4:20 PM', 'To: Niv <niv@example.com>', '', 'Niv, meet Ada.', '', 'Niv <niv@example.com> Tue, Nov 17, 2026 at 8:05 AM', 'To: Sam Example <sam@example.com>', 'Cc: Ada Example <ada@example.com>', '', 'Thanks, Sam.', 'On Mon, Nov 16, 2026 at 4:20 PM Sam Example <sam@example.com> wrote:', '> Niv, meet Ada.', '[Quoted text hidden]']),
      // (no head at all: one email, and its first line, short as a heading is, the subject)
      none: threadOf(['A note on the round', '', 'We are raising.', 'More words here.'], '', 'round.pdf'),
      plain: threadOf(['', 'Just words, with no heading that could be one because this line goes on and on and on and on and on and on and on and on and on and on and on.'], 'Untitled', 'a_thread.pdf'),
    }
  })
  const one = (email) => `${email.from} > ${email.to} @ ${email.at}: ${email.body}`
  check('when an email was sent is read as it is printed, in the ways Gmail and Outlook print it, as Mail’s list has it; a day that is no day is no day', JSON.stringify(read.sent) === JSON.stringify(['2026-11-16 16:20', '2026-11-16 16:20', '2026-11-16', '2026-11-16 00:05', '2026-11-17 09:14', '', '']), JSON.stringify(read.sent))
  check('names are kept and addresses are left out, and one that is only an address is left out whole', JSON.stringify(read.names) === JSON.stringify(['Sam Example', 'Ada']), JSON.stringify(read.names))
  check('an Outlook thread, newest first: an email to each head, oldest first; who from, to whom (an address alone: nobody) and when; paragraphs kept, lines joined, addresses gone from the words', JSON.stringify(read.outlook.emails.map(one)) === JSON.stringify(['Sam Example >  @ 2026-11-16 16:20: Niv, meet Ada. She is raising.\n\nWrite to her at, today.', 'Niv > Sam Example @ 2026-11-17 08:05: Thanks, Sam.']), JSON.stringify(read.outlook.emails.map(one)))
  check('…its subject the first email’s, and who was in it the names found, once each', read.outlook.subject === 'Intro: Sam and Ada' && JSON.stringify(read.outlook.people) === JSON.stringify(['Sam Example', 'Niv']) && read.outlook.cut.emails === 0 && read.outlook.cut.words === 0, JSON.stringify(read.outlook))
  check('a Gmail printout: Gmail’s own lines are not anyone’s words, the subject is its heading, each email is found by its name-address-day line, and what a reply quotes is left out', JSON.stringify(read.gmail.emails.map(one)) === JSON.stringify(['Sam Example > Niv @ 2026-11-16 16:20: Niv, meet Ada.', 'Niv > Sam Example @ 2026-11-17 08:05: Thanks, Sam.']) && read.gmail.subject === 'Intro: Sam and Ada' && JSON.stringify(read.gmail.people) === JSON.stringify(['Sam Example', 'Niv', 'Ada Example']), JSON.stringify(read.gmail))
  check('with no head anywhere, the whole text is Email 1, its first line the subject where it is short enough to be one (else the PDF’s title, else the file’s name)', read.none.emails.length === 1 && read.none.subject === 'A note on the round' && one(read.none.emails[0]) === ' >  @ : We are raising. More words here.' && read.plain.emails.length === 1 && read.plain.subject === 'a thread', JSON.stringify([read.none, read.plain.subject]))
  // From a PDF made here, as Gmail prints a thread: nothing is uploaded
  const thread = path.join(dir, 'intro.pdf')
  fs.writeFileSync(thread, pdfOf([[
    ['Gmail                                      Tess Team <team@example.com>', 10, 760],
    ['Intro: Sam and Ada', 16, 730],
    ['2 messages', 10, 712],
    ['Sam Example <sam@example.com>          Mon, Nov 16, 2026 at 4:20 PM', 10, 690],
    ['To: Niv <niv@example.com>', 10, 676],
    ['Niv, meet Ada. She is raising for her second', 11, 650],
    ['company, and I think you would get on.', 11, 636],
    ['Her deck is attached.', 11, 610],
    ['Niv <niv@example.com>          Tue, Nov 17, 2026 at 8:05 AM', 10, 580],
    ['To: Sam Example <sam@example.com>', 10, 566],
    ['Cc: Ada Example <ada@example.com>', 10, 552],
    ['Thanks, Sam. Ada, lovely to meet you.', 11, 526],
    ['On Mon, Nov 16, 2026 at 4:20 PM Sam Example <sam@example.com> wrote:', 10, 500],
    ['> Niv, meet Ada.', 10, 486],
  ]], 'Gmail - Intro: Sam and Ada'))
  await p.locator(`${EXCHANGES} [data-sets-import-file]`).setInputFiles(thread)
  await p.waitForSelector(`${ITEM}[data-sets-editing]`, { timeout: 20000 }); await p.waitForTimeout(600)
  const made = await p.evaluate((ITEM) => ({ id: document.querySelector(ITEM).dataset.setsEditing, h: document.querySelector(`${ITEM} h2`).textContent.trim(), ...Object.fromEntries([...document.querySelectorAll(`${ITEM} [data-sets-field]`)].filter((el) => !el.closest('[data-sets-list]')).map((el) => [el.dataset.setsField, el.value ?? el.textContent])), emails: [...document.querySelectorAll(`${ITEM} [data-sets-list="mail.emails"] [data-sets-item]`)].map((row) => `${row.querySelector('.sets-item__title').textContent.trim()} / ${row.querySelector('.sets-item__line')?.textContent.trim() ?? ''}`) }), ITEM)
  check('a PDF of a thread chosen makes a new exchange, opened: its subject, who the newest email is from, its first line and its day, under Niv’s Emails', /^A new exchange in Mail\./.test(await p.locator(`${ITEM} .sets-lede`).textContent()) && made.h === 'Intro: Sam and Ada' && made.subject === 'Intro: Sam and Ada' && made.from === 'Niv' && made.first === 'Thanks, Sam. Ada, lovely to meet you.' && made.date === '2026-11-17' && made.shelf === 'niv', JSON.stringify(made))
  check('…who was in it, a name to a line, for the team to say where each is from; and no address anywhere', made.people === 'Sam Example\nNiv\nAda Example' && !/@/.test(JSON.stringify(made)), JSON.stringify(made.people))
  check('…and its emails, Email 1 and Email 2, oldest first, each with who it is from', JSON.stringify(made.emails) === JSON.stringify(['Email 1 / Sam Example', 'Email 2 / Niv']), JSON.stringify(made.emails))
  await p.locator(`${ITEM} [data-sets-list="mail.emails"] [data-sets-item] .sets-item__open`).first().click(); await p.waitForTimeout(500)
  const first = await p.evaluate((ITEM) => ({ h: document.querySelector(`${ITEM} h2`).textContent.trim(), ...Object.fromEntries([...document.querySelectorAll(`${ITEM} [data-sets-field]`)].map((el) => [el.dataset.setsField, el.value ?? el.textContent])) }), ITEM)
  check('…Email 1 is the first email: from, to, when, and its two paragraphs, a paragraph’s lines joined', first.h === 'Email 1' && first.exchange === made.id && first.from === 'Sam Example' && first.to === 'Niv' && first.at === '2026-11-16 16:20' && first.body === 'Niv, meet Ada. She is raising for her second company, and I think you would get on.\n\nHer deck is attached.', JSON.stringify(first))
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForTimeout(300)
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(EXCHANGES, { timeout: 5000 }); await p.waitForTimeout(300)
  const withOne = await rowIds(p, EXCHANGES)
  check('…first in the list, waiting to be saved; and nothing was sent anywhere', withOne.length === 21 && withOne[0] === made.id && JSON.stringify(withOne.slice(1)) === JSON.stringify(exchanges) && asked.length === 0, JSON.stringify([withOne.length, asked]))
  // One longer than an email holds, with no head: one email, as much as fits, and a sheet says what was left out
  const line = 'The quick brown fox jumps over the lazy dog and keeps on running well past the fence'
  const long = Array.from({ length: 3 }, () => Array.from({ length: 40 }, (_, i) => [line, 11, 740 - i * 16]))
  long[0][0] = ['A long story', 20, 740]
  fs.writeFileSync(path.join(dir, 'long-one.pdf'), pdfOf(long, null))
  await p.locator(`${EXCHANGES} [data-sets-import-file]`).setInputFiles(path.join(dir, 'long-one.pdf'))
  await p.waitForSelector(SHEET, { timeout: 20000 }); await p.waitForTimeout(500)
  s = await sheet(p)
  const longOne = await p.evaluate((ITEM) => ({ subject: document.querySelector(`${ITEM} [data-sets-field="subject"]`)?.value, emails: document.querySelectorAll(`${ITEM} [data-sets-list="mail.emails"] [data-sets-item]`).length }), ITEM)
  check('a PDF longer than an email holds: the exchange is made, with as much as fits, and a sheet says plainly what was left out', longOne.subject === 'A long story' && longOne.emails === 1 && s?.title === 'The PDF was longer than Mail holds' && /^About [\d,]+ words were left out in all\. Check the exchange, then Save\.$/.test(s.words) && s.focus, JSON.stringify({ longOne, s }))
  await p.keyboard.press('Enter'); await p.waitForTimeout(300)
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(EXCHANGES, { timeout: 5000 })
  // A scan: pages with no words on them
  fs.writeFileSync(path.join(dir, 'scan.pdf'), pdfOf([[], []], 'Scan'))
  await p.locator(`${EXCHANGES} [data-sets-import-file]`).setInputFiles(path.join(dir, 'scan.pdf'))
  await p.waitForSelector(SHEET, { timeout: 20000 }); await p.waitForTimeout(300)
  s = await sheet(p)
  check('a PDF with no words in it (a scan) is said to be, and no exchange is made', s?.title === 'That PDF could not be imported' && /^That PDF has no words to read: it may be pictures of pages, a scan\./.test(s.words) && (await rowIds(p, EXCHANGES)).length === 22, JSON.stringify(s))
  await p.keyboard.press('Escape'); await p.waitForTimeout(200)
  // Not a PDF
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'plain words')
  await p.locator(`${EXCHANGES} [data-sets-import-file]`).setInputFiles(path.join(dir, 'notes.txt'))
  await p.waitForSelector(SHEET, { timeout: 8000 }); await p.waitForTimeout(300)
  s = await sheet(p)
  check('what is not a PDF is said, and no exchange is made', s?.title === 'That PDF could not be imported' && s.words === 'That is not a PDF.' && (await rowIds(p, EXCHANGES)).length === 22, JSON.stringify(s))
  await p.keyboard.press('Escape'); await p.waitForTimeout(200)

  check('no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))
  await t.ctx.close()
  await browser.close()
  fs.rmSync(dir, { recursive: true, force: true })
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
