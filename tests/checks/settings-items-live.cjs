// What an app shows, edited in Settings, on a live build (VITE_ACCOUNT=live), where a saved list is the
// server's to keep (store/api/content.ts) and not the browser's. The other check of it, settings-items.cjs, is
// of the demo. This one runs the desk as the real site builds it, with a stand-in where the server is: every
// request to /api is answered here, in the check, as the server answers (store/tests/content.mjs holds what
// the server itself does). Nothing leaves the machine.
//
// Held here: every desk asks the server for the saved lists as it opens, and draws them over what the site was
// built with (a visitor's Notes is the saved questions, without what the team has hidden); the lists are kept
// in the browser so that a reload draws them before the server answers; a list nobody has saved is as built;
// the team's window asks for the lists whole and shows what is hidden; a change is drawn at once and sent
// nowhere until Save; Save sends the list whole with the version it was made from, and what the site was built
// with the first time a list is saved; what comes back is what is shown, History with it; a save the server
// did not keep is said plainly (somebody else saved first; a thing that does not fit; nowhere to keep it; no
// answer), and nothing typed is lost by it; and Put Back asks the server what the list held before. And Mail
// (Dom, 8 Dec: "I don't actually see the Mail app"): anyone's, as every exchange the site is built with is
// real; the team's alone while every one the team has saved is a placeholder, and a visitor is never shown a placeholder.
//
// It wants a live build, which `npm run build` does not make:
//   VITE_ACCOUNT=live npx vite build --outDir /tmp/shrug-live --emptyOutDir
//   node tests/checks/serve.cjs /tmp/shrug-live 4307 &
//   node tests/checks/settings-items-live.cjs http://127.0.0.1:4307/
const A = require('./lib.cjs')
const BASE = process.argv[2] || 'http://127.0.0.1:4307/'

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const WIN = (app) => `.wf[data-app="${app}"]`
const W = WIN('admin')
const NOTES = 'notes.questions'
const VIDEOS = 'youtube.videos'
const BOX = (list) => `${W} [data-sets-list="${list}"]`
const ITEM = `${W} [data-sets-pane="item"]`
/** Where the desk keeps the lists it was last told (src/os/content.ts). */
const PUBLISHED = 'shrug:published.v1'

const PEOPLE = {
  owner: { name: 'Olive Owner', email: 'olive@example.com', roles: ['Team'], whose: 'team', owner: true },
  editor: { name: 'Ed Editor', email: 'ed@example.com', roles: ['Team'], whose: 'team' },
  member: { name: 'Morgan Member', email: 'morgan@example.com', roles: [], whose: 'member' },
}

const q = (id, question, answer = '', shown = true) => ({ id, shown, question, answer })
/** What the team has saved of Notes' questions, to begin with: three, one of them not shown. */
// (the stand-in keeps them as they were kept before Notes had categories, with no folder: the desk files each under the first)
const filed = (item) => ({ id: item.id, shown: item.shown, question: item.question, folder: 'questions', answer: item.answer })
const SAVED = [q('one', 'A first question?', 'A first answer.'), q('two', 'A second question?', 'A second answer.'), q('three', 'A question being prepared?', 'Not yet.', false)]

/** The stand-in for the server: who is signed in, the saved lists with their versions, History, and how a save is to be answered. */
function server() {
  const s = {
    who: null,
    lists: {},
    versions: {},
    history: [],
    /** What each save's list held before it, by the save's number. */
    was: {},
    kept: true,
    /** How a save is answered: 'keep' (as the server does), or a refusal to hand back. */
    save: 'keep',
    /** How long the lists' answer to anybody is held back, in ms. */
    slow: 0,
    asked: [],
    made: 0,
    /** Notion's published pages, as the server reads them for Notepad (store/api/notion.ts, `?page=`), by their link. */
    notion: {},
  }
  const shown = () => Object.fromEntries(Object.entries(s.lists).map(([id, items]) => [id, items.filter((item) => item.shown)]))
  const told = (more = {}) => ({ content: s.lists, versions: s.versions, history: s.history, owner: !!PEOPLE[s.who]?.owner, kept: s.kept, ...more })
  s.route = async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const name = url.pathname.split('/').pop()
    const body = request.postData()
    s.asked.push({ method: request.method(), name, query: url.search, body: body ? JSON.parse(body) : undefined })
    const json = (status, answer) => route.fulfill({ status, contentType: 'application/json', headers: { 'cache-control': 'no-store' }, body: JSON.stringify(answer) })
    const one = PEOPLE[s.who]
    if (name === 'store') {
      if (!one) return json(200, { status: 'visitor', products: [], updates: [], stripeKey: '', promos: true, hidden: [] })
      return json(200, { status: 'member', member: { id: 'rec1', name: one.name, first: one.name.split(' ')[0], email: one.email, points: 0, roles: one.roles, funds: [], picture: null }, needs: { phone: false, profile: false }, via: 'text', products: [], updates: [], orders: [], stripeKey: '', promos: true, hidden: [], ...(one.owner ? { owner: true } : {}) })
    }
    if (name === 'settings') return one?.whose === 'team' ? json(200, { sees: {}, history: [], owner: !!one.owner, kept: true }) : json(403, { error: 'forbidden' })
    if (name === 'content') {
      const asked = url.searchParams
      if (request.method() === 'GET' && !asked.has('team') && !asked.has('change')) {
        if (s.slow) await new Promise((done) => setTimeout(done, s.slow))
        return json(200, { content: shown() })
      }
      if (one?.whose !== 'team') return json(403, { error: 'forbidden' })
      if (asked.has('change')) return asked.get('change') in s.was ? json(200, s.was[asked.get('change')]) : json(404, { error: 'gone' })
      if (request.method() === 'GET') return json(200, told())
      const sent = JSON.parse(body)
      if (s.save === 'unkept') return json(503, { error: 'unkept' })
      if (s.save === 'down') return route.abort()
      if (s.save === 'items') return json(400, { error: 'items', problem: '“Question” is needed.', item: sent.items[0]?.id, field: 'question' })
      // (made from a version that no longer stands: nothing is kept, and what stands is handed back)
      if (sent.from !== (s.versions[sent.collection] ?? 0)) return json(409, told({ error: 'changed', collection: sent.collection }))
      const id = String(++s.made)
      s.was[id] = { collection: sent.collection, items: s.lists[sent.collection] ?? sent.base ?? [] }
      s.lists = { ...s.lists, [sent.collection]: sent.items }
      s.versions = { ...s.versions, [sent.collection]: sent.from + 1 }
      s.history = [{ id, at: Date.now(), by: one.name, collection: sent.collection, what: [`Saved by the stand-in (${sent.items.length})`] }, ...s.history]
      return json(200, told({ ok: true, collection: sent.collection }))
    }
    // (a page Notepad lists, read from Notion as the server reads it: one it has, or gone)
    if (name === 'notion' && url.searchParams.has('page')) {
      const page = s.notion[url.searchParams.get('page')]
      return page ? json(200, { page }) : json(404, { error: 'gone' })
    }
    // (events, the walls, and whatever else the desk asks of its server: answered with nothing)
    return json(200, {})
  }
  return s
}

;(async () => {
  const browser = await A.launch()
  /** A browser on the live build, with the stand-in where its server is. */
  const open = async (api, query = 'still&empty') => {
    const t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
    await t.ctx.route('**/api/**', api.route)
    await t.page.goto(`${BASE}?${query}`, { waitUntil: 'load', timeout: 90000 })
    await t.page.waitForTimeout(2000)
    return t
  }
  const reload = async (p, query = 'still&empty', wait = 2000) => { await p.goto(`${BASE}?${query}`, { waitUntil: 'load', timeout: 90000 }); await p.waitForTimeout(wait) }
  const openSettings = async (p, app) => {
    await reload(p, 'still&empty&open=team-settings')
    await p.waitForSelector(`${W}[data-open] [data-sets-pane="apps"]`, { timeout: 15000 }); await p.waitForTimeout(900)
    await p.locator(`${W} [data-sets-go="${app}"]`).click(); await p.waitForTimeout(500)
  }
  const inNotes = (p) => p.evaluate((N) => [...document.querySelectorAll(`${N} .faq-row`)].map((row) => (row.querySelector('.ss-row__title') ?? row).textContent.trim()), WIN('notes'))
  const rows = (p, list) => p.evaluate((BOX) => [...document.querySelectorAll(`${BOX} [data-sets-item]`)].map((row) => ({ id: row.dataset.setsItem, title: row.querySelector('.sets-item__title').textContent.trim(), hidden: row.dataset.hidden !== undefined })), BOX(list))
  const bar = (p) => p.evaluate((W) => { const b = document.querySelector(`${W} [data-sets-unsaved]`); return b ? `${b.querySelector('.sets-unsaved__says').textContent.replace(/\s+/g, ' ').trim()} [${[...b.querySelectorAll('button')].map((x) => x.textContent.trim()).join(' | ')}]` : null }, W)
  const edit = async (p, list, id, field, words) => {
    await p.locator(`${BOX(list)} [data-sets-item="${id}"] .sets-item__open`).click(); await p.waitForSelector(`${ITEM}[data-sets-editing="${id}"]`, { timeout: 5000 })
    await p.locator(`${ITEM} [data-sets-field="${field}"]`).fill(words); await p.waitForTimeout(450)
    await p.locator(`${ITEM} .sets-back`).click(); await p.waitForSelector(BOX(list), { timeout: 5000 }); await p.waitForTimeout(250)
  }
  const save = async (p) => { await p.locator(`${W} [data-sets-save]`).click(); await p.waitForTimeout(1100) }
  const posts = (api) => api.asked.filter((a) => a.name === 'content' && a.method === 'POST')
  const asks = (api) => api.asked.filter((a) => a.name === 'content').map((a) => `${a.method} ${a.query}`)
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  /** (a refusal by the stand-in is a failed request to the browser, and says so on its console: that is the check's doing) */
  const real = (errors) => errors.filter((e) => !/Failed to load resource|requestfailed: .*\/api\/content/.test(e))

  // ======== a visitor
  let api = server()
  api.lists = { [NOTES]: SAVED }
  api.versions = { [NOTES]: 3 }
  let t = await open(api, 'still&empty&open=notes')
  let p = t.page
  let notes = await inNotes(p)
  check('a visitor: Notes is the questions the team has saved, in their order, and not the ones the site was built with', same(notes, ['A first question?', 'A second question?']), JSON.stringify(notes))
  check('…the server was asked for the lists once, as anybody is, and for nothing of the team’s', same(asks(api), ['GET ']), JSON.stringify(asks(api)))
  let kept = await p.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), PUBLISHED)
  check('…and what it said is kept in the browser: the shown ones only', same(Object.keys(kept ?? {}), [NOTES]) && same(kept[NOTES].map((item) => item.id), ['one', 'two']) && !JSON.stringify(kept).includes('being prepared'), JSON.stringify(kept))
  // (the server slow to answer: the desk is drawn from the lists kept)
  api.slow = 4000
  await reload(p, 'still&empty&open=notes', 1500)
  check('a reload, before the server has answered: Notes is drawn as it was last told, not as it was built', same(await inNotes(p), ['A first question?', 'A second question?']), JSON.stringify(await inNotes(p)))
  api.slow = 0
  await p.waitForTimeout(3500)
  // (the team saves, somewhere else: the next load has it)
  api.lists = { [NOTES]: [SAVED[1], q('four', 'A fourth question?', 'Yes.')] }
  await reload(p, 'still&empty&open=notes')
  check('what the team has saved since is the visitor’s Notes at the next load', same(await inNotes(p), ['A second question?', 'A fourth question?']), JSON.stringify(await inNotes(p)))
  api.lists = {}
  await reload(p, 'still&empty&open=notes')
  const built = await inNotes(p)
  check('and with nothing saved, Notes is as the site was built', built.length > 3 && !built.includes('A second question?') && same(await p.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), PUBLISHED), {}), JSON.stringify(built.slice(0, 2)))
  check('a visitor: no errors on the console', real(t.errors).length === 0, real(t.errors).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ======== a member
  api = server()
  api.lists = { [NOTES]: SAVED }
  api.versions = { [NOTES]: 3 }
  api.who = 'member'
  t = await open(api, 'still&empty&open=notes')
  p = t.page
  check('a member: Notes is the saved questions too, and the server is not asked for the team’s part', same(await inNotes(p), ['A first question?', 'A second question?']) && same(asks(api), ['GET ']), JSON.stringify(asks(api)))
  await t.ctx.close()

  // ======== the team
  api = server()
  api.lists = { [NOTES]: SAVED }
  api.versions = { [NOTES]: 3 }
  api.history = [{ id: '7', at: Date.now() - 3600e3, by: 'Ed Editor', collection: NOTES, what: ['Changed “A first question?”', 'Hid “A question being prepared?”'] }]
  api.was = { 7: { collection: NOTES, items: [q('one', 'A first question, as it was?', 'A first answer.'), SAVED[1]] } }
  api.who = 'owner'
  t = await open(api)
  p = t.page
  await openSettings(p, 'notes')
  let list = await rows(p, NOTES)
  check('the team: Settings asks for the lists whole, and Notes’ pane has all three questions, the one being prepared marked Hidden', asks(api).includes('GET ?team=1') && same(list.map((row) => [row.id, row.hidden]), [['one', false], ['two', false], ['three', true]]), JSON.stringify({ asks: asks(api), list }))
  await p.locator(`${W} [data-sets-pane="notes"] [data-sets-open]`).click(); await p.waitForTimeout(1200)
  await p.locator(`${W} .ss-window__heading`).click(); await p.waitForTimeout(300)
  check('…and their own Notes shows what a visitor’s does: the two that are shown', same(await inNotes(p), ['A first question?', 'A second question?']), JSON.stringify(await inNotes(p)))
  await edit(p, NOTES, 'two', 'question', 'A second question, changed?')
  check('a change is drawn in their Notes at once, and sent nowhere', same(await inNotes(p), ['A first question?', 'A second question, changed?']) && posts(api).length === 0 && (await bar(p)) === '1 change not saved [Discard | Save]', JSON.stringify({ notes: await inNotes(p), bar: await bar(p) }))
  await save(p)
  let sent = posts(api)
  check('Save sends the list whole, in its order, with the version it was made from, and nothing else (each note filed under the first category, as one kept before Notes had categories is)', sent.length === 1 && same(Object.keys(sent[0].body).sort(), ['collection', 'from', 'items']) && sent[0].body.collection === NOTES && sent[0].body.from === 3 && same(sent[0].body.items, [SAVED[0], q('two', 'A second question, changed?', 'A second answer.'), SAVED[2]].map(filed)), JSON.stringify(sent.map((a) => a.body)))
  check('…what comes back is what is shown: nothing unsaved, the list as saved, and Notes with it', (await bar(p)) === null && (await rows(p, NOTES))[1].title === 'A second question, changed?' && same(await inNotes(p), ['A first question?', 'A second question, changed?']), JSON.stringify(await rows(p, NOTES)))
  await p.locator(`${W} [data-sets-go="history"]`).click(); await p.waitForTimeout(400)
  let past = await p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-pane="history"] [data-sets-saved]`)].map((row) => `${row.querySelector('.sets-change__what').textContent.trim()} / ${row.querySelector('.sets-change__who').textContent.trim().replace(/ · .*$/, '')}`), W)
  check('History is the server’s: the save just made under who made it, and the one before it', same(past, ['Notes: Saved by the stand-in (3) / Olive Owner', 'Notes: Changed “A first question?”, Hid “A question being prepared?” / Ed Editor']), JSON.stringify(past))

  // ---- Put Back: the server is asked what the list held before that save
  await p.locator(`${W} [data-sets-pane="history"] [data-sets-saved] button`).nth(1).click(); await p.waitForTimeout(900)
  check('Put Back asks the server what the list held before that save, and stages it: not saved until Save', asks(api).includes('GET ?change=7') && /not saved \[Discard \| Save\]$/.test((await bar(p)) ?? '') && posts(api).length === 1, JSON.stringify({ asks: asks(api), bar: await bar(p) }))
  await p.locator(`${W} [data-sets-go="notes"]`).click(); await p.waitForTimeout(400)
  check('…the list is as it was then, in the window and in Notes', same((await rows(p, NOTES)).map((row) => row.title), ['A first question, as it was?', 'A second question?']) && same(await inNotes(p), ['A first question, as it was?', 'A second question?']), JSON.stringify(await rows(p, NOTES)))
  await p.locator(`${W} [data-sets-discard]`).click(); await p.waitForTimeout(600)
  check('…and Discard leaves what stands', same((await rows(p, NOTES)).map((row) => row.title), ['A first question?', 'A second question, changed?', 'A question being prepared?']) && posts(api).length === 1, JSON.stringify(await rows(p, NOTES)))

  // ---- Somebody else saved first
  api.lists = { [NOTES]: [q('one', 'A first question, by someone else?', 'A first answer.'), ...api.lists[NOTES].slice(1)] }
  api.versions = { [NOTES]: 5 }
  await edit(p, NOTES, 'two', 'answer', 'An answer of mine.')
  await save(p)
  let said = await p.evaluate((W) => document.querySelector(`${W} [data-sets-said]`)?.textContent.trim() ?? null, W)
  check('a save made from what no longer stands is not kept, and the window says so plainly', posts(api).length === 2 && posts(api)[1].body.from === 4 && /^Someone else saved this list while you were here\. Yours is still here, not saved/.test(said ?? ''), JSON.stringify({ said, from: posts(api)[1]?.body.from }))
  check('…nothing typed is lost: the change is still in hand', /not saved \[Discard \| Save\]$/.test((await bar(p)) ?? '') && same((await rows(p, NOTES)).map((row) => row.title), ['A first question?', 'A second question, changed?', 'A question being prepared?']), String(await bar(p)))
  await save(p)
  check('…and saved again it is sent from the version that stands, and kept', posts(api).length === 3 && posts(api)[2].body.from === 5 && api.versions[NOTES] === 6 && (await bar(p)) === null && api.lists[NOTES][1].answer === 'An answer of mine.', JSON.stringify({ n: posts(api).length, v: api.versions }))

  // ---- Saves the server does not keep
  await edit(p, NOTES, 'one', 'answer', 'Another answer.')
  for (const [how, says] of [['unkept', /^There is nowhere to keep a change yet\./], ['items', /^Notes: “Question” is needed\./], ['down', /^That didn’t save\. Try again\./]]) {
    api.save = how
    await save(p)
    said = await p.evaluate((W) => document.querySelector(`${W} [data-sets-said]`)?.textContent.trim() ?? null, W)
    check(`a save the server does not keep (${how}) is said plainly, and the change is still in hand`, says.test(said ?? '') && /1 change not saved \[Discard \| Save\]$/.test((await bar(p)) ?? '') && api.versions[NOTES] === 6, JSON.stringify({ said, bar: await bar(p) }))
  }
  api.save = 'keep'
  await save(p)
  check('…and once the server keeps it, it is saved', api.versions[NOTES] === 7 && (await bar(p)) === null && api.lists[NOTES][0].answer === 'Another answer.', JSON.stringify(api.versions))

  // ---- A list nobody has saved yet
  await p.locator(`${W} [data-sets-go="youtube"]`).click(); await p.waitForTimeout(500)
  const videos = await rows(p, VIDEOS)
  check('a list nobody has saved is as the site was built: YouTube’s videos, none hidden', videos.length > 3 && videos.every((row) => !row.hidden) && !(VIDEOS in api.lists), String(videos.length))
  await edit(p, VIDEOS, videos[0].id, 'title', 'A video, renamed')
  const before = posts(api).length
  await save(p)
  sent = posts(api).slice(before)
  check('its first save says what the site was built with, so that History can say what changed and put it back', sent.length === 1 && sent[0].body.collection === VIDEOS && sent[0].body.from === 0 && Array.isArray(sent[0].body.base) && sent[0].body.base.length === videos.length && sent[0].body.base[0].id === videos[0].id && sent[0].body.base[0].title !== 'A video, renamed' && sent[0].body.items[0].title === 'A video, renamed' && sent[0].body.items.length === videos.length, JSON.stringify({ keys: Object.keys(sent[0]?.body ?? {}), from: sent[0]?.body.from }))
  check('…and it is kept: version 1, with nothing unsaved', api.versions[VIDEOS] === 1 && (await bar(p)) === null && (await rows(p, VIDEOS))[0].title === 'A video, renamed', JSON.stringify(api.versions))
  check('the team: no errors on the console', real(t.errors).length === 0, real(t.errors).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ======== Notepad: pages added in Settings by their Notion link, read by the server (Dom, 8 Dec: "I should be able
  // to add Notion URLs here, and change their names in the sidebar")
  const FAQS_LINK = 'https://daisie.notion.site/FAQs-41c7cfa68aec802db557d5dd0cef34af'
  const OURS = 'https://example.notion.site/A-Page-Of-Ours-0123456789abcdef0123456789abcdef'
  const GONE = 'https://example.notion.site/Not-Published-fedcba9876543210fedcba9876543210'
  api = server()
  api.lists = { 'notepad.pages': [{ id: 'faqs', shown: true, name: 'Questions, answered', link: FAQS_LINK }, { id: 'n-ours', shown: true, name: '', link: OURS }, { id: 'n-gone', shown: true, name: 'Not published', link: GONE }, { id: 'memo', shown: true, name: '[Memo]', link: '' }, { id: 'list', shown: false, name: '[List]', link: '' }] }
  api.versions = { 'notepad.pages': 1 }
  api.notion = { [OURS]: { id: 'a-page-of-ours', icon: '📄', title: 'A Page Of Ours', link: OURS, blocks: [{ kind: 'heading', level: 1, text: 'A heading' }, { kind: 'text', text: [{ t: 'Some words, ' }, { t: 'in bold', b: true }] }] } }
  t = await open(api, 'still&empty&open=notepad')
  p = t.page
  const N = WIN('notepad')
  await p.waitForSelector(`${N}[data-open] .pg-row`, { timeout: 15000 }); await p.waitForTimeout(1200)
  const sideNow = await p.evaluate((N) => [...document.querySelectorAll(`${N} .pg-pages .pg-row__name`)].map((el) => el.textContent.trim()), N)
  check('a visitor: Notepad’s sidebar is the pages as the team saved them: renamed, re-ordered, one hidden, and the two added by their link, the one with no name of its own under its title on Notion', same(sideNow, ['Questions, answered', 'A Page Of Ours', 'Not published', '[Memo]']), JSON.stringify(sideNow))
  const openPage = async (name) => { await p.locator(`${N} .pg-row`, { hasText: name }).click(); await p.waitForTimeout(500); return p.evaluate((N) => { const w = document.querySelector(N); return { title: w.querySelector('h1.pg-title')?.textContent.trim() ?? null, icon: w.querySelector('.pg-icon')?.textContent ?? null, heads: [...w.querySelectorAll('.pg-blocks .pg-h')].map((el) => el.textContent.trim()), says: w.querySelector('.pg-blocks')?.textContent.trim() ?? null, bold: [...w.querySelectorAll('.pg-blocks strong')].map((el) => el.textContent), out: w.querySelector('.pg-out')?.getAttribute('href') ?? null } }, N) }
  let pg = await openPage('A Page Of Ours')
  check('…the page added by its link is read from Notion by the server, and drawn as Notepad draws its own: its icon, its title, its heading and its words, with the way to it on Notion', pg.title === 'A Page Of Ours' && pg.icon === '📄' && same(pg.heads, ['A heading']) && same(pg.bold, ['in bold']) && /Some words, in bold/.test(pg.says ?? '') && pg.out === OURS, JSON.stringify(pg))
  pg = await openPage('Not published')
  check('…one Notion has no published page for says so, plainly, under the name it was given', pg.title === 'Not published' && pg.says === 'This page could not be read from Notion.' && pg.out === GONE, JSON.stringify(pg))
  pg = await openPage('Questions, answered')
  check('…a page the site was built with keeps what it says, under the name the team gave it', pg.title === 'Questions, answered' && (pg.says ?? '').length > 200 && pg.out === FAQS_LINK, JSON.stringify({ ...pg, says: pg.says?.slice(0, 60) }))
  await openPage('A Page Of Ours')
  const readAsks = api.asked.filter((a) => a.name === 'notion').map((a) => decodeURIComponent(a.query))
  check('…each added page was asked for once in the visit, by its link, and nothing else was asked of the server for Notepad', same(readAsks.sort(), [`?page=${OURS}`, `?page=${GONE}`].sort()), JSON.stringify(readAsks))
  check('Notepad’s pages: no errors on the console', real(t.errors).filter((e) => !/\/api\/notion/.test(e)).length === 0, real(t.errors).slice(0, 4).join(' | '))
  await t.ctx.close()

  // ======== Mail (Dom, 8 Dec: "I don't actually see the Mail app. Has it gone?"). On the live site Mail is
  // anyone's, since the exchanges it is built with are real. Saved by the team as placeholders alone, it is the
  // team's, placeholders and all; anyone else has it once one is real, and is never shown one that is a placeholder
  const MAILW = WIN('mail')
  const docked = (p) => p.evaluate(() => [...document.querySelectorAll('.dock [data-dock-item]')].map((b) => b.dataset.dockApp))
  const mailOpen = (p) => p.evaluate((M) => !!document.querySelector(`${M}[data-open]`), MAILW)
  const mailRows = (p) => p.evaluate((M) => [...document.querySelectorAll(`${M} .ml-row`)].map((row) => row.id), MAILW)
  api = server()
  t = await open(api, 'still&empty&open=mail')
  p = t.page
  await A.unlockMail(p)
  await p.waitForTimeout(600)
  check('a visitor, with nothing saved: Mail is in the Dock where it always is, and opens on every exchange it was built with, all of them real', (await docked(p)).join(' ').includes('notes mail workspace') && (await mailOpen(p)) && (await mailRows(p)).length === 46, JSON.stringify({ dock: await docked(p), rows: (await mailRows(p)).length }))
  check('a visitor’s Mail, as built: no errors on the console', real(t.errors).length === 0, real(t.errors).slice(0, 4).join(' | '))
  await t.ctx.close()
  const exchange = (id, from, subject) => ({ id, shown: true, subject, from, first: 'Hello.', shelf: 'niv', date: '2026-11-20', topic: '', led: 'Intro', ledTo: '', source: '', sourceLink: '', locked: false, people: `${from}\nNiv, Shrug` })
  const email = (id, of, from, body) => ({ id, shown: true, exchange: of, from, to: 'Niv', at: '2026-11-20 10:00', body })
  const placeholder = { 'mail.exchanges': [exchange('exchange-1', '[Founder 01]', 'Intro: [Founder] and [Investor]')], 'mail.emails': [email('exchange-1.1', 'exchange-1', '[Founder 01]', '[First line of the earlier email.]')] }
  // Every exchange a placeholder, as saved by the team
  api = server()
  api.lists = placeholder
  api.versions = { 'mail.exchanges': 1, 'mail.emails': 1 }
  t = await open(api, 'still&empty&open=mail')
  p = t.page
  await p.waitForTimeout(600)
  check('a visitor, while every exchange is a placeholder: no Mail in the Dock, and an address that opens it does not', !(await docked(p)).includes('mail') && (await docked(p)).includes('notes') && !(await mailOpen(p)), JSON.stringify({ dock: await docked(p), open: await mailOpen(p) }))
  await t.ctx.close()
  api = server()
  api.who = 'owner'
  api.lists = placeholder
  api.versions = { 'mail.exchanges': 1, 'mail.emails': 1 }
  t = await open(api, 'still&empty&open=mail')
  p = t.page
  await A.unlockMail(p)
  await p.waitForTimeout(600)
  check('Shrug’s team: Mail is in the Dock where it always is, and opens on every exchange, though every one is a placeholder', (await docked(p)).join(' ').includes('notes mail workspace') && (await mailOpen(p)) && same(await mailRows(p), ['mail-exchange-1']), JSON.stringify({ dock: await docked(p), rows: await mailRows(p) }))
  check('Shrug’s team’s Mail: no errors on the console', real(t.errors).length === 0, real(t.errors).slice(0, 4).join(' | '))
  await t.ctx.close()
  // One exchange made real, and saved by the team
  api = server()
  api.lists = { 'mail.exchanges': [exchange('a-real-one', 'Sam Example', 'An exchange that is real'), ...placeholder['mail.exchanges']], 'mail.emails': [email('a-real-one.1', 'a-real-one', 'Sam Example', 'A real email.'), ...placeholder['mail.emails']] }
  api.versions = { 'mail.exchanges': 1, 'mail.emails': 1 }
  t = await open(api, 'still&empty&open=mail')
  p = t.page
  await A.unlockMail(p)
  await p.waitForTimeout(600)
  check('a visitor, once an exchange is real: Mail is in the Dock, and opens on the real one alone, never on a placeholder', (await docked(p)).includes('mail') && (await mailOpen(p)) && same(await mailRows(p), ['mail-a-real-one']), JSON.stringify({ dock: await docked(p), rows: await mailRows(p) }))
  check('a visitor’s Mail: no errors on the console', real(t.errors).length === 0, real(t.errors).slice(0, 4).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
