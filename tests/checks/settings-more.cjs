// Settings, three things of Dom's list of 8 Dec that the other checks of Settings do not hold:
//
//   YouTube        "I should be able to change the name of the playlist from here": the playlist's name is a
//                  list that is one thing (store/shared/lists/youtube.ts, `single`), a field in YouTube's pane.
//   Hall of Fame   "Add the ability to change 'Who's talking'": the people beside the posts are a list
//                  (halloffame.voices), which follows the posts until it is changed.
//   Group Chat     "Needs to support twitter style uploads like we did for the Sarah Guo conversation", and
//                  "Show that Another Name needs to be on a line down in the message box": a conversation's
//                  messages are added several at once, one to a line, or as a post on X by its link.
//
// Held here, in the demo (what is saved is kept in the browser that saved it): each change is drawn at once in
// the real app beside the window, waits for Save, and is what is kept; a post added by its link is a message
// that leads to the post; nothing is asked of any server.
//   node settings-more.cjs http://127.0.0.1:4306/
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const WIN = (app) => `.wf[data-app="${app}"]`
const W = WIN('admin')
const ITEM = `${W} [data-sets-pane="item"]`
const SHEET = `${W} [data-sets-sheet]`
const ASK = `${W} [data-sets-ask]`
/** Where the demo keeps what was saved (src/os/content.ts). */
const KEPT = 'shrug:content.v1'
const TEAM = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }
/** The post the demo adds for any link (src/os/importers.ts): the first post on X. */
const SAMPLE = 'https://x.com/jack/status/20'

;(async () => {
  const browser = await A.launch()
  const kept = (p) => p.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), KEPT)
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
  const pane = async (p, id) => { await p.locator(`${W} [data-sets-go="${id}"]`).click(); await p.waitForTimeout(500) }
  /** The app the pane is of, opened beside the window; and Settings brought back to the front, as a press on it brings it. */
  const beside = async (p, id) => {
    await p.locator(`${W} [data-sets-pane="${id}"] [data-sets-open]`).click(); await p.waitForTimeout(1500)
    await p.evaluate((W) => document.querySelector(W).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), W); await p.waitForTimeout(300)
  }
  const rows = (p, box) => p.evaluate((box) => [...document.querySelectorAll(`${box} [data-sets-item]`)].map((row) => ({ id: row.dataset.setsItem, title: row.querySelector('.sets-item__title').textContent.trim(), line: row.querySelector('.sets-item__line')?.textContent.trim() ?? '' })), box)
  const unsaved = (p) => p.evaluate((W) => document.querySelector(`${W} [data-sets-unsaved] .sets-unsaved__says`)?.textContent.trim() ?? null, W)
  const save = async (p) => { await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(1300) }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  /** Everything a page asked of anywhere that was not just reading the site's own files. */
  const posted = (p) => {
    const seen = []
    p.on('request', (r) => (r.method() !== 'GET' || /\/api\//.test(new URL(r.url()).pathname)) && seen.push(`${r.method()} ${r.url().slice(0, 90)}`))
    return seen
  }

  // ---- YouTube: the playlist's name
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  let sent = posted(p)
  await logIn(p, TEAM)
  await fromSheet(p)
  await pane(p, 'youtube')
  await beside(p, 'youtube')
  const PLAYLIST = `${W} [data-sets-single="youtube.playlist"]`
  /** What YouTube's own window calls its playlist: its search field is named for it. */
  const called = (p) => p.evaluate((Y) => document.querySelector(`${Y} input[aria-label^="Search "]`)?.getAttribute('aria-label').replace(/^Search /, '') ?? null, WIN('youtube'))
  const single = await p.evaluate((BOX) => ({ head: document.querySelector(`${BOX} .sets-sub`)?.textContent.trim() ?? null, fields: [...document.querySelectorAll(`${BOX} [data-sets-field]`)].map((el) => el.dataset.setsField), name: document.querySelector(`${BOX} [data-sets-field="name"]`)?.value ?? null, rows: document.querySelectorAll(`${BOX} [data-sets-item]`).length, add: document.querySelectorAll(`${BOX} [data-sets-add]`).length }), PLAYLIST)
  const builtName = await called(p)
  check('YouTube’s pane has the playlist as one thing: a box headed Playlist with its Name in it, as YouTube has it, and no rows or Add', single.head === 'Playlist' && same(single.fields, ['name']) && !!single.name && single.name === builtName && single.rows === 0 && single.add === 0, JSON.stringify({ single, builtName }))
  await p.locator(`${PLAYLIST} [data-sets-field="name"]`).fill('Shrug on Film'); await p.waitForTimeout(600)
  check('a new name is what YouTube calls its playlist at once, on this desk, and waits for Save', (await called(p)) === 'Shrug on Film' && /1/.test((await unsaved(p)) ?? '') && !(await kept(p))?.saved?.['youtube.playlist'], JSON.stringify({ called: await called(p), unsaved: await unsaved(p) }))
  await save(p)
  let stored = await kept(p)
  check('Save keeps it', stored?.saved?.['youtube.playlist']?.[0]?.name === 'Shrug on Film', JSON.stringify(stored?.saved?.['youtube.playlist']))
  await p.reload(); await p.waitForTimeout(2500)
  await p.locator('.menubar__login').click().catch(() => {}); await p.waitForTimeout(350)
  await p.locator('.account__row', { hasText: 'Open Settings' }).click(); await p.waitForSelector(`${W}[data-open]`, { timeout: 15000 }); await p.waitForTimeout(900)
  if ((await p.locator(`${W} [data-sets-pane="youtube"]`).count()) === 0) await pane(p, 'youtube')
  const again = await p.evaluate((BOX) => document.querySelector(`${BOX} [data-sets-field="name"]`)?.value ?? null, PLAYLIST)
  check('…and it is the name after a reload', again === 'Shrug on Film', String(again))
  check('YouTube’s playlist: nothing was asked of any server, and no errors on the console', sent.length === 0 && A.wrong(t).length === 0, JSON.stringify({ sent, wrong: A.wrong(t).slice(0, 4) }))
  await t.ctx.close()

  // ---- Hall of Fame: who is talking
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  sent = posted(p)
  await logIn(p, TEAM)
  await fromSheet(p)
  await pane(p, 'halloffame')
  await beside(p, 'halloffame')
  const VOICES = `${W} [data-sets-list="halloffame.voices"]`
  /** Who's talking, as Hall of Fame's own window lists them. */
  const talking = (p) => p.evaluate((H) => [...document.querySelectorAll(`${H} .mr-voices li`)].map((li) => `${li.querySelector('.mr-name b')?.textContent.trim()} @${li.querySelector('.mr-handle')?.textContent.trim().replace(/^@/, '')}`), WIN('halloffame'))
  const builtVoices = await rows(p, VOICES)
  const builtTalking = await talking(p)
  const headOf = await p.evaluate((BOX) => document.querySelector(`${BOX} .sets-sub`)?.textContent.trim() ?? null, VOICES)
  check('Hall of Fame’s pane lists who is talking, as its window does: the five, by name and handle, in its order', headOf === 'Who’s talking' && builtVoices.length === 5 && same(builtVoices.map((row) => `${row.title} @${row.line.replace(/^@/, '')}`), builtTalking), JSON.stringify({ headOf, builtVoices, builtTalking }))
  const names = await p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-pane="halloffame"] .sets-sub`)].map((head) => head.textContent.trim()), W)
  check('its lists are Companies, Portfolio and Who’s talking (Dom, 8 Dec: “Change Posts to Portfolio”, “Change Categories to Companies”)', same(names, ['Companies', 'Portfolio', 'Who’s talking']), JSON.stringify(names))
  await p.locator(`${VOICES} [data-sets-item="${builtVoices[1].id}"] [data-sets-up]`).click(); await p.waitForTimeout(600)
  let now = await talking(p)
  check('one moved up is listed so in Hall of Fame at once', same(now, [builtTalking[1], builtTalking[0], ...builtTalking.slice(2)]), JSON.stringify(now))
  await p.locator(`${VOICES} [data-sets-item="${builtVoices[0].id}"] .sets-item__open`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing]`, { timeout: 5000 }); await p.waitForTimeout(300)
  const voiceForm = await p.evaluate((ITEM) => [...document.querySelectorAll(`${ITEM} [data-sets-field]`)].map((el) => el.dataset.setsField).filter((id) => id !== 'shown'), ITEM)
  await p.locator(`${ITEM} [data-sets-field="name"]`).fill('A New Name'); await p.waitForTimeout(500)
  await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(VOICES, { timeout: 5000 }); await p.waitForTimeout(500)
  now = await talking(p)
  check('a person’s form is their Name, their X handle and a Picture; renamed, they are called so in Hall of Fame', same(voiceForm, ['name', 'handle', 'picture']) && now[1] === `A New Name @${builtTalking[0].split(' @')[1]}`, JSON.stringify({ voiceForm, now }))
  await p.locator(`${VOICES} [data-sets-item="${builtVoices[4].id}"] [data-sets-x]`).click(); await p.waitForTimeout(400)
  if (await p.locator(`${ASK} [data-sets-ask-yes]`).count()) { await p.locator(`${ASK} [data-sets-ask-yes]`).click(); await p.waitForTimeout(500) }
  now = await talking(p)
  check('one deleted is gone from Hall of Fame’s list: four are talking', now.length === 4 && !now.includes(builtTalking[4]), JSON.stringify(now))
  await save(p)
  stored = await kept(p)
  const savedVoices = stored?.saved?.['halloffame.voices'] ?? []
  check('Save keeps the four, in their order, the one renamed under the new name', savedVoices.length === 4 && savedVoices[1]?.name === 'A New Name' && savedVoices[0]?.id === builtVoices[1].id, JSON.stringify(savedVoices.map((item) => [item.id, item.name])))
  check('Who’s talking: nothing was asked of any server, and no errors on the console', sent.length === 0 && A.wrong(t).length === 0, JSON.stringify({ sent, wrong: A.wrong(t).slice(0, 4) }))
  await t.ctx.close()

  // ---- Group Chat: messages into a conversation, several at once and as a post on X
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  // (the sample post's pictures are on X: here they are a picture of this page's own, so that nothing leaves the machine)
  const dot = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')
  await t.ctx.route(/^https:\/\/(pbs|video|abs)\.twimg\.com\//, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: dot }))
  sent = posted(p)
  await logIn(p, TEAM)
  await fromSheet(p)
  await pane(p, 'messages')
  const TALKS = `${W} [data-sets-list="messages.conversations"]`
  const talks = await p.evaluate((BOX) => [...document.querySelectorAll(`${BOX} [data-sets-item]`)].filter((row) => row.querySelector('[data-sets-fold]')).map((row) => ({ id: row.dataset.setsItem, title: row.querySelector('.sets-item__title').textContent.trim() })), TALKS)
  // (Testimonials is the one conversation whose messages are testimonials, a list of their own: the others hold messages)
  const talk = talks.find((one) => one.title !== 'Testimonials')
  check('Group Chat’s pane lists its conversations, each of which opens out to its messages', talks.length > 1 && talks[0].title === 'Testimonials' && !!talk, JSON.stringify(talks))
  await p.locator(`${TALKS} [data-sets-item="${talk.id}"] [data-sets-fold]`).click(); await p.waitForTimeout(600)
  const UNDER = `${TALKS} [data-sets-under="${talk.id}"]`
  const lines = (p) => p.evaluate((UNDER) => [...document.querySelectorAll(`${UNDER} [data-sets-item]`)].map((row) => ({ id: row.dataset.setsItem, title: row.querySelector('.sets-item__title').textContent.trim(), line: row.querySelector('.sets-item__line')?.textContent.trim() ?? '' })), UNDER)
  const before = await lines(p)
  const ways = await p.evaluate((UNDER) => [...document.querySelectorAll(`${UNDER} .sets-items__head button`)].map((b) => b.textContent.trim()), UNDER)
  check('under a conversation are its messages, with the ways to add to it: one, several, a post on X, a Notion page', before.length > 0 && ['Add Several…', '+ Add Tweet…', 'From Notion…'].every((way) => ways.includes(way)) && ways.some((way) => /^Add /.test(way) && way !== 'Add Several…'), JSON.stringify({ n: before.length, ways }))
  // (the last of the four was cut off at the window's edge on a smaller desk, and the pane went sideways. A window keeps
  // the size it was opened at, so the smaller desk is a desk of its own)
  const fitting = (p) => p.evaluate(([W, UNDER]) => {
    const head = document.querySelector(`${UNDER} .sets-items__head`)
    const box = head.getBoundingClientRect()
    const sideways = []
    for (let el = head; el && el !== document.querySelector(W); el = el.parentElement) if (el.scrollWidth > el.clientWidth + 1) sideways.push(`${el.className} ${el.scrollWidth} in ${el.clientWidth}`)
    return { window: Math.round(document.querySelector(W).getBoundingClientRect().width), over: [...head.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.right > box.right + 0.5 || r.left < box.left - 0.5 }).map((b) => b.textContent.trim()), sideways }
  }, [W, UNDER])
  const small = await A.open(browser, { device: 'laptop', base: BASE, query: 'still&empty' })
  await logIn(small.page, TEAM)
  await fromSheet(small.page)
  await pane(small.page, 'messages')
  await small.page.locator(`${TALKS} [data-sets-item="${talk.id}"] [data-sets-fold]`).click(); await small.page.waitForTimeout(600)
  for (const [size, page] of [['1440 by 900', p], ['1280 by 720', small.page]]) {
    const fits = await fitting(page)
    check(`at ${size} the ways to add to it are all within the pane (on a second row, where one is too short), and nothing in the pane scrolls sideways`, fits.over.length === 0 && fits.sideways.length === 0, JSON.stringify(fits))
  }
  await small.ctx.close()

  await p.locator(`${UNDER} [data-sets-import="several"]`).click(); await p.waitForSelector(SHEET, { timeout: 5000 })
  const several = await p.evaluate((SHEET) => ({ title: document.querySelector(`${SHEET} .sets-ask__title`)?.textContent.trim() ?? null, example: document.querySelector(`${SHEET} [data-sets-sheet-example]`)?.textContent ?? null, go: document.querySelector(`${SHEET} [data-sets-sheet-go]`)?.textContent.trim() ?? null, off: document.querySelector(`${SHEET} [data-sets-sheet-go]`)?.disabled ?? null }), SHEET)
  check('Add Several… shows, as two lines, that another name goes on a line of its own (Dom, 8 Dec)', several.title === 'Add Several Messages' && several.example === 'Name: what they said\nAnother name: their reply' && several.off === true, JSON.stringify(several))
  await p.locator(`${SHEET} [data-sets-sheet-several]`).fill('Ada: Is this thing on?\nstill me, a second line\nGrace: It is.'); await p.waitForTimeout(500)
  const read = await p.evaluate((SHEET) => ({ found: [...document.querySelectorAll(`${SHEET} [data-sets-sheet-found] li`)].map((li) => li.textContent.trim()), go: document.querySelector(`${SHEET} [data-sets-sheet-go]`)?.textContent.trim() ?? null }), SHEET)
  check('what is typed is read back as it will be added: a line with no name is the next message from whoever spoke last', same(read.found, ['Ada Is this thing on?', 'Ada still me, a second line', 'Grace It is.']) && read.go === 'Add 3 Messages', JSON.stringify(read))
  await p.locator(`${SHEET} [data-sets-sheet-go]`).click(); await p.waitForTimeout(700)
  let after = await lines(p)
  check('Add puts them at the foot of that conversation, in order, and the sheet is gone', (await p.locator(SHEET).count()) === 0 && after.length === before.length + 3 && same(after.slice(0, before.length).map((row) => row.id), before.map((row) => row.id)) && same(after.slice(-3).map((row) => row.title), ['Ada', 'Ada', 'Grace']), JSON.stringify(after.slice(-3)))

  await p.locator(`${UNDER} [data-sets-import="post"]`).click(); await p.waitForSelector(SHEET, { timeout: 5000 })
  const tweet = await p.evaluate((SHEET) => ({ title: document.querySelector(`${SHEET} .sets-ask__title`)?.textContent.trim() ?? null, demo: document.querySelector(`${SHEET} [data-sets-sheet-demo]`)?.textContent.trim() ?? null }), SHEET)
  await p.locator(`${SHEET} [data-sets-sheet-link]`).fill('https://example.com/not-a-post'); await p.locator(`${SHEET} [data-sets-sheet-go]`).click(); await p.waitForTimeout(500)
  const refused = await p.evaluate((SHEET) => document.querySelector(`${SHEET} [data-sets-sheet-problem]`)?.textContent.trim() ?? null, SHEET)
  check('+ Add Tweet… asks for a post’s link, says plainly what the demo does with it, and refuses what is not one', !!tweet.title && /On the real site this reads the post at your link from X\./.test(tweet.demo ?? '') && /^That is not a link to a post on X\./.test(refused ?? '') && (await lines(p)).length === after.length, JSON.stringify({ tweet, refused }))
  await p.locator(`${SHEET} [data-sets-sheet-link]`).fill(SAMPLE); await p.locator(`${SHEET} [data-sets-sheet-go]`).click()
  await p.waitForFunction((SHEET) => !document.querySelector(SHEET), SHEET, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(600)
  const withPost = await lines(p)
  check('a post’s link adds it as a message at the foot of the conversation: who posted it, and its words', withPost.length === after.length + 1 && withPost.at(-1).title === 'jack' && /just setting up my twttr/.test(withPost.at(-1).line), JSON.stringify(withPost.slice(-1)))
  check('…and they are changes waiting to be saved, kept nowhere yet', /\d/.test((await unsaved(p)) ?? '') && !(await kept(p))?.saved?.['messages.lines'], String(await unsaved(p)))
  await save(p)
  stored = await kept(p)
  const savedLines = (stored?.saved?.['messages.lines'] ?? []).filter((item) => item.conversation === talk.id)
  const last = savedLines.at(-1)
  check('Save keeps them in that conversation: the three typed, then the post, which keeps where it is on X', savedLines.length === before.length + 4 && same(savedLines.slice(-4, -1).map((item) => [item.by, item.words]), [['Ada', 'Is this thing on?'], ['Ada', 'still me, a second line'], ['Grace', 'It is.']]) && last?.by === 'jack' && last?.from === SAMPLE && /just setting up my twttr/.test(last?.words ?? ''), JSON.stringify(savedLines.slice(-4).map((item) => [item.by, item.words, item.from])))

  // (the conversation itself, in Group Chat's own window: the post is a message that leads to the post)
  await beside(p, 'messages')
  // (Settings is in front of it, where `beside` leaves it: the conversation's row is pressed where it is, and not
  // through the window that covers it)
  await p.locator(`${WIN('messages')} [role="option"]`, { hasText: talk.title }).first().evaluate((row) => row.click()); await p.waitForTimeout(1200)
  const inChat = await p.evaluate(({ M, SAMPLE }) => { const win = document.querySelector(M); return { open: !!win, leads: [...(win?.querySelectorAll('a[href]') ?? [])].some((a) => a.getAttribute('href') === SAMPLE), says: /just setting up my twttr/.test(win?.textContent ?? ''), typed: /Is this thing on\?/.test(win?.textContent ?? '') } }, { M: WIN('messages'), SAMPLE })
  check('in Group Chat the conversation has them: the typed messages, and the post as a message that leads to it on X', inChat.open && inChat.typed && inChat.says && inChat.leads, JSON.stringify(inChat))
  check('Group Chat: nothing was asked of any server, and no errors on the console', sent.length === 0 && A.wrong(t).length === 0, JSON.stringify({ sent, wrong: A.wrong(t).slice(0, 4) }))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} FAILED` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error('Error:', error.message)
  process.exit(1)
})
