// Settings' importers, in the demo (Dom, 7 Dec; src/apps/settings-importers.tsx, src/os/importers.ts).
//   Hall of Fame   "+ Add Tweet…" ("a +add tweet button that lets the user link to the tweet"): a sheet with one
//                  field for the post's link; what is not a link is said, and nothing is asked; a link adds the post
//                  first in the list, opened, with what the team can set (the company it is filed under, shown or
//                  not) and what they cannot (who posted it, its first words); the post whole is not a field of the
//                  form; it is in the Hall of Fame app at once on this desk, and kept by Save. The demo has no
//                  server, so the sheet says so and any link adds one sample post (the first post on X):
//                  store/tests/importers.mjs holds the server, which reads the post at the link
//   Notes          "Import PDF…" ("Import as PDF button that pre-fills the required information"): a PDF made here
//                  is read in the browser, nothing is uploaded, and a new note is filled in from it: its title as
//                  the question, its paragraphs, its list and its heading in the answer; one longer than a note
//                  holds is cut, and the note and a sheet say so; what is not a PDF is said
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
  check('a link adds the post and opens it: the sheet is gone, the post is new, filed under a company that can be chosen', (await sheet(p)) === null && post.about?.tag === 'select' && post.about.says.length > 0 && /^A new post in Hall of Fame\./.test(await p.locator(`${ITEM} .sets-lede`).textContent()), JSON.stringify(post))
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

  // ---- Notes: "Import PDF…"
  await pane(p, 'notes')
  const notes = await rowIds(p, NOTES)
  const heads = await p.evaluate((NOTES) => [...document.querySelectorAll(`${NOTES} .sets-items__head button`)].map((b) => b.textContent.trim()), NOTES)
  check('Notes’ questions have “Import PDF…” beside Add question', JSON.stringify(heads) === JSON.stringify(['Add question', 'Import PDF…']), JSON.stringify(heads))
  const small = path.join(dir, 'drops.pdf')
  fs.writeFileSync(small, pdfOf([[
    ['How does Shrug pick a drop?', 22, 700],
    ['Every drop starts with a founder we back and a thing', 12, 660],
    ['they would wear themselves.', 12, 645],
    ['Then we make a few hundred, and no more.', 12, 610],
    ['• Socks for Demo Day', 12, 580],
    ['• A calendar of the year', 12, 565],
    ['Who gets one', 17, 530],
    ['Members first, then the list.', 12, 505],
  ]], 'How does Shrug pick a drop?'))
  await p.locator(`${NOTES} [data-sets-import-file]`).setInputFiles(small)
  await p.waitForSelector(`${ITEM}[data-sets-editing]`, { timeout: 20000 }); await p.waitForTimeout(600)
  const note = { question: await field(p, 'question'), answer: await field(p, 'answer') }
  const WANT = 'Every drop starts with a founder we back and a thing they would wear themselves.\n\nThen we make a few hundred, and no more.\n\n- Socks for Demo Day\n- A calendar of the year\n\n*Who gets one*\n\nMembers first, then the list.'
  check('a PDF chosen makes a new note, opened, its question the PDF’s title', note.question?.says === 'How does Shrug pick a drop?' && /^A new question in Notes\./.test(await p.locator(`${ITEM} .sets-lede`).textContent()), JSON.stringify(note.question))
  check('…its answer the PDF’s words: a paragraph’s lines joined, paragraphs apart, a list as a list, a heading as stressed words, the title not said twice', note.answer?.says === WANT, JSON.stringify(note.answer?.says))
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(NOTES, { timeout: 5000 }); await p.waitForTimeout(300)
  const withNote = await rowIds(p, NOTES)
  check('…at the foot of the list, waiting to be saved; and nothing was sent anywhere', withNote.length === notes.length + 1 && JSON.stringify(withNote.slice(0, -1)) === JSON.stringify(notes) && asked.length === 0, JSON.stringify([withNote.length, notes.length, asked]))
  // One longer than a note holds, with no title of its own: its first line is the question
  const line = 'The quick brown fox jumps over the lazy dog and keeps on running well past the fence'
  const long = Array.from({ length: 3 }, () => Array.from({ length: 40 }, (_, i) => [line, 11, 740 - i * 16]))
  long[0][0] = ['A long story', 20, 740]
  fs.writeFileSync(path.join(dir, 'long-one.pdf'), pdfOf(long, null))
  await p.locator(`${NOTES} [data-sets-import-file]`).setInputFiles(path.join(dir, 'long-one.pdf'))
  await p.waitForSelector(SHEET, { timeout: 20000 }); await p.waitForTimeout(500)
  s = await sheet(p)
  const longNote = { question: await field(p, 'question'), answer: await field(p, 'answer') }
  check('a PDF longer than a note holds: the note has its start, as much as fits, and says at its foot what was left out', longNote.question?.says === 'A long story' && longNote.answer?.says.length <= 4000 && /\*The rest of the PDF, about [\d,]+ words, was left out: a note holds 4,000 characters\.\*$/.test(longNote.answer?.says ?? ''), `${longNote.question?.says} / ${longNote.answer?.says.length} / ${longNote.answer?.says.slice(-120)}`)
  check('…and a sheet says so too, in words', s?.title === 'The PDF was longer than a note' && /words at the end were left out/.test(s.words) && s.focus, JSON.stringify(s))
  await p.keyboard.press('Enter'); await p.waitForTimeout(300)
  // Not a PDF
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'plain words')
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(NOTES, { timeout: 5000 })
  await p.locator(`${NOTES} [data-sets-import-file]`).setInputFiles(path.join(dir, 'notes.txt'))
  await p.waitForSelector(SHEET, { timeout: 8000 }); await p.waitForTimeout(300)
  s = await sheet(p)
  check('what is not a PDF is said, and no note is made', s?.title === 'That PDF could not be imported' && s.words === 'That is not a PDF.' && (await rowIds(p, NOTES)).length === notes.length + 2, JSON.stringify(s))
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
