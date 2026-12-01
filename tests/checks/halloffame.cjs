// Hall of Fame (Dom, 30 Nov): what people have said on X about the companies Shrug has backed, as a feed set
// out after X's own. It is what ModRetro's window was until then, now for the whole portfolio (ModRetro's is a
// shop: modretro.cjs). On today's desk under X's mark; For You is every post, in an order of its own each
// visit, each with who said it, when and what, its pictures, and the way to it on X; a video played where it
// is; a row of pills that narrows it to one company; Calendar, which is what people posted when a Shrug
// calendar arrived, and leads nowhere; a field to search whichever is showing; and none of it in 2002 or on a
// phone.
//   node halloffame.cjs http://127.0.0.1:4273/
const path = require('path')
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  const W = '.wf[data-app="halloffame"]'
  // What it is made of, read here as the window reads it (src/data/halloffame.ts), so that nothing below is a
  // number typed in: every post once, the portfolio's and then those about ModRetro that Shrug had saved for
  // ModRetro's own window and are not already among them…
  const SAVED = require('../../src/data/halloffame.json')
  const POSTS = [...SAVED, ...require('../../src/data/modretro.json').filter((post) => !SAVED.some((had) => had.id === post.id)).map((post) => ({ ...post, about: 'ModRetro' }))]
  const IDS = POSTS.map((post) => post.id)
  const about = (name) => POSTS.filter((post) => post.about === name).map((post) => post.id)
  // …the companies they are about, the most spoken of first…
  const COMPANIES = [...new Set(POSTS.map((post) => post.about))].map((name) => ({ name, posts: about(name).length })).sort((x, y) => y.posts - x.posts || x.name.localeCompare(y.name))
  // …everyone in it, by how much their posts here were liked…
  const VOICES = [...new Set(POSTS.map((post) => post.by.handle))].map((handle) => ({ handle, likes: POSTS.filter((post) => post.by.handle === handle).reduce((sum, post) => sum + post.likes, 0) })).sort((x, y) => y.likes - x.likes)
  // …and the Shrug calendars: the lines of the Drops group chat that are under "Shrug Calendar …"
  const DROPS = require('../../src/data/rooms/drops.json')
  const CALENDAR = (() => {
    const out = []
    let part = ''
    DROPS.lines.forEach((line, n) => {
      if (line.part) part = line.part
      if (/^Shrug Calendar/.test(part)) out.push({ key: `cal-${n}`, of: part, by: line.by < 0 ? 'Shrug' : (DROPS.people[line.by]?.name ?? 'Shrug'), said: [line.by < 0 ? 'Shrug' : (DROPS.people[line.by]?.name ?? 'Shrug'), ...(line.text ?? []).map((run) => run.t)].join(' ').toLowerCase() })
    })
    return out
  })()
  /** A number as X writes one: 871, 1.4K, 9K. */
  const short = (n) => (n < 1000 ? String(n) : n < 1e6 ? `${n / 1000 < 100 ? String(Math.floor(n / 100) / 10).replace(/\.0$/, '') : Math.floor(n / 1000)}K` : `${String(Math.floor(n / 1e5) / 10).replace(/\.0$/, '')}M`)
  /** Everything a post says, in plain words, with the company it is about: what the field searches. */
  const saidBy = (post) => [post.by.name, post.by.handle, ...post.text.map((run) => run.t), post.article?.title ?? ''].join(' ').toLowerCase()
  const said = (post) => [saidBy(post), post.about, post.quoted ? saidBy(post.quoted) : ''].join(' ').toLowerCase()

  // ---- on today's desk, and not in the Dock
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForSelector('.desk__item', { timeout: 20000 })
  await p.waitForTimeout(800)
  const desk = await p.evaluate(() => { const item = document.querySelector('[data-desk="halloffame"]'); const all = [...document.querySelectorAll('.desk__item')].map((el) => el.dataset.desk); const at = all.indexOf('halloffame'); const marks = [...(item?.querySelectorAll('svg.app-icon path') ?? [])].map((mark) => `${mark.getAttribute('fill')}:${(mark.getAttribute('d') ?? '').slice(0, 24)}`); return { there: !!item, before: all[at - 1] ?? null, name: item?.textContent.trim() ?? null, marks, picture: item?.querySelectorAll('image').length ?? null, dock: !!document.querySelector('.dock [data-dock-app="halloffame"]') } })
  // (X's own mark, white on black, as its app's icon is: "the Twitter (X) logo". Dom, 30 Nov)
  check('today’s desk has Hall of Fame on it, after ModRetro, under X’s mark, white on black; it is not in the Dock', desk.there && desk.before === 'modretro' && desk.name === 'Hall of Fame' && desk.marks.some((mark) => mark.startsWith('#000:')) && desk.marks.includes('#fff:M14.234 10.162 22.977 0h') && desk.picture === 0 && !desk.dock, JSON.stringify(desk))
  await p.locator('[data-desk="halloffame"]').dblclick()
  await p.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 })
  await p.waitForTimeout(900)
  const opened = await p.evaluate((W) => ({ dock: !!document.querySelector('.dock [data-dock-app="halloffame"]'), name: document.querySelector(W).getAttribute('aria-label') }), W)
  check('opened from its icon, its window is Hall of Fame; like the desk’s other apps it stays out of the Dock', !opened.dock && opened.name === 'Hall of Fame', JSON.stringify(opened))

  // ---- the posts
  const feed = () =>
    p.evaluate((W) => {
      const w = document.querySelector(W)
      return [...w.querySelectorAll('.mr-post')].map((post) => {
        const row = post.querySelector('.mr-row:not(.mr-row--above)')
        const day = row.querySelector('.mr-by .mr-day')
        return { id: post.dataset.post, name: row.querySelector('.mr-name b').textContent, handle: row.querySelector('.mr-by .mr-handle').textContent, to: day.href, tab: day.target, rel: day.rel, day: day.textContent, who: row.querySelector('.mr-who').href, face: row.querySelector('.mr-who img').getAttribute('src') }
      })
    }, W)
  const ids = async () => (await feed()).map((post) => post.id)
  let posts = await feed()
  // (a desk asked to keep still has them as they were saved; left to itself it shuffles them, which is held below)
  check('For You has every post there is, once each; on a desk asked to keep still, in the order they were saved; each with who said it (their picture, their name, their handle) and the day', POSTS.length >= 90 && posts.length === POSTS.length && posts.every((post, i) => post.id === POSTS[i].id && post.name === POSTS[i].by.name && post.handle === `@${POSTS[i].by.handle}` && post.face === POSTS[i].by.picture && /^[A-Z][a-z]{2} \d{1,2}(, \d{4})?$/.test(post.day)), JSON.stringify({ shown: posts.length, of: POSTS.length, first: posts.slice(0, 2) }))
  check('a post’s day leads to the post on X and its picture to the person there, each in a tab of its own', posts.every((post, i) => post.to === POSTS[i].url && /^https:\/\/x\.com\/\w+\/status\/\d+$/.test(post.to) && post.tab === '_blank' && /noopener/.test(post.rel) && post.who === `https://x.com/${POSTS[i].by.handle}`), JSON.stringify(posts.find((post, i) => post.to !== POSTS[i].url) ?? ''))
  const look = await p.evaluate((W) => {
    const w = document.querySelector(W)
    const win = w.querySelector('.ss-window')
    const first = w.querySelector('.mr-post')
    const round = w.querySelector('.mr-post .mr-who .mr-face:not([data-square])')
    const face = round.getBoundingClientRect()
    const words = first.querySelector('.mr-words')
    const feed = w.querySelector('.mr-feed').getBoundingClientRect()
    const tabs = [...w.querySelectorAll('.mr-tabs [role=tab]')]
    const on = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true')
    const logo = w.querySelector('.mr-bar .mr-logo')
    return {
      ground: getComputedStyle(win).backgroundColor,
      ink: getComputedStyle(words).color,
      size: `${getComputedStyle(words).fontSize}/${getComputedStyle(words).lineHeight}`,
      face: `${Math.round(face.width)}x${Math.round(face.height)} ${getComputedStyle(round).borderRadius}`,
      column: Math.round(feed.width),
      tabs: tabs.map((tab) => tab.textContent.trim()).join(),
      on: on?.textContent.trim() ?? null,
      bar: getComputedStyle(on.querySelector('span'), '::after').backgroundColor,
      badge: getComputedStyle(w.querySelector('.mr-post .mr-badge[data-kind="blue"]')).fill,
      link: getComputedStyle(w.querySelector('.mr-words a')).color,
      logo: logo ? { to: logo.href, tab: logo.target, rel: logo.rel, says: logo.getAttribute('aria-label'), mark: (logo.querySelector('svg path')?.getAttribute('d') ?? '').slice(0, 14), picture: logo.querySelectorAll('img').length } : null,
      pictures: [...w.querySelectorAll('.mr-post:nth-child(-n+3) img')].every((img) => img.complete && img.naturalWidth > 0),
    }
  }, W)
  check('it is set out as X’s own page is with its lights out: black, the posts in a column 600 wide, what is said in near-white at 15 on 20, a person’s picture a circle 40 across, their mark blue, links blue', look.ground === 'rgb(0, 0, 0)' && look.ink === 'rgb(231, 233, 234)' && look.size === '15px/20px' && look.face === '40x40 50%' && look.column === 600 && look.badge === 'rgb(29, 155, 240)' && look.link === 'rgb(25, 135, 211)' && look.pictures, JSON.stringify(look))
  // (ModRetro's name was in the bar when the window was ModRetro's: it is the whole portfolio's now)
  check('in the bar is X’s own mark, which leads to Shrug on X in a tab of its own, and no company’s name', look.logo?.to === 'https://x.com/ShrugCap' && look.logo.tab === '_blank' && /noopener/.test(look.logo.rel) && look.logo.says === 'Shrug on X' && look.logo.mark === 'M18.244 2.25h3' && look.logo.picture === 0, JSON.stringify(look.logo))
  // ("Remove Videos as a tab … Add a tab next to For You called Calendar": Dom, 30 Nov)
  check('along the column’s head are its tabs, For You and Calendar and no other, the one being read marked with a blue bar', look.tabs === 'For You,Calendar' && look.on === 'For You' && look.bar === 'rgb(29, 155, 240)', JSON.stringify({ tabs: look.tabs, on: look.on, bar: look.bar }))

  // ---- what a post has in it
  await p.locator(`${W} .mr-post[data-post="${POSTS.find((post) => post.article).id}"] .mr-article img`).scrollIntoViewIfNeeded()
  await p.locator(`${W} .mr-post[data-post="${POSTS.find((post) => post.article).id}"] .mr-article img`).evaluate((img) => img.complete || new Promise((done) => { img.addEventListener('load', done, { once: true }); setTimeout(done, 8000) }))
  const parts = await p.evaluate(([W, ids]) => {
    const w = document.querySelector(W)
    const post = (id) => w.querySelector(`.mr-post[data-post="${id}"]`)
    const acts = (el) => [...el.querySelectorAll('.mr-acts > *')].map((a) => `${a.dataset.act}:${a.textContent.trim()}:${a.getAttribute('href') ?? 'button'}`)
    const four = post(ids.four).querySelector('.mr-media')
    const cells = [...four.children].map((c) => { const r = c.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}` })
    const quoted = post(ids.quoted).querySelector('.mr-quoted')
    const reply = post(ids.reply)
    const above = reply.querySelector('.mr-row--above')
    const article = post(ids.article).querySelector('.mr-article')
    const long = post(ids.long)
    return {
      mention: [...post(ids.first).querySelectorAll('.mr-row:not(.mr-row--above) > .mr-said > .mr-words a')].map((a) => `${a.textContent}>${a.href}`),
      acts: acts(post(ids.first)),
      four: { n: four.children.length, same: new Set(cells).size === 1, radius: getComputedStyle(four).borderRadius, to: [...four.querySelectorAll('a')].every((a) => a.target === '_blank') },
      quoted: quoted ? { by: quoted.querySelector('.mr-name b').textContent, to: quoted.querySelector('.mr-day').href, border: getComputedStyle(quoted).borderTopWidth } : null,
      above: above ? { by: above.querySelector('.mr-name b').textContent, line: getComputedStyle(above.querySelector('.mr-who'), '::after').width, over: above.getBoundingClientRect().bottom <= reply.querySelector('.mr-row:not(.mr-row--above)').getBoundingClientRect().top + 1 } : null,
      article: article ? { title: article.querySelector('b').textContent, to: article.href, cover: article.querySelector('img')?.naturalWidth > 0 } : null,
      more: [...long.querySelectorAll('.mr-row:not(.mr-row--above) > .mr-said > .mr-words a')].filter((a) => a.textContent === 'Show more').map((a) => a.href)[0] ?? null,
      videos: w.querySelectorAll('.mr-video').length,
    }
  }, [W, { first: POSTS.find((post) => post.text.some((run) => run.to && run.t.startsWith('@'))).id, four: POSTS.find((post) => post.media.length === 4).id, quoted: POSTS.find((post) => post.quoted).id, reply: POSTS.find((post) => post.above).id, article: POSTS.find((post) => post.article).id, long: POSTS.find((post) => post.more).id }])
  const withMention = POSTS.find((post) => post.text.some((run) => run.to && run.t.startsWith('@')))
  const mention = withMention.text.find((run) => run.to && run.t.startsWith('@'))
  check('a person named in a post is a link to them on X; under a post are how many answered (to the post, where its replies are), X’s own ways to repost and like it with how many have, and a button that copies its link', parts.mention.includes(`${mention.t}>${mention.to}`) && parts.acts.join(' | ') === `reply:${short(withMention.replies)}:${withMention.url} | repost::https://x.com/intent/retweet?tweet_id=${withMention.id} | like:${short(withMention.likes)}:https://x.com/intent/like?tweet_id=${withMention.id} | share::button`, JSON.stringify({ mention: parts.mention, acts: parts.acts }))
  check('four photographs are a square of four, alike, inside one rounded frame, each leading to the post', parts.four.n === 4 && parts.four.same && parts.four.radius === '16px' && parts.four.to, JSON.stringify(parts.four))
  const q = POSTS.find((post) => post.quoted)
  const r = POSTS.find((post) => post.above)
  const a = POSTS.find((post) => post.article)
  check('a post that quotes another has it inside, in a frame of its own, leading to that post; one that answers another has it over it, joined by a line; an article has its picture and its title; and one that is longer than is shown says “Show more”, which is on X', parts.quoted?.by === q.quoted.by.name && parts.quoted.to === q.quoted.url && parts.quoted.border === '1px' && parts.above?.by === r.above.by.name && parts.above.line === '2px' && parts.above.over && parts.article?.title === a.article.title && parts.article.to === a.url && parts.article.cover && parts.more === POSTS.find((post) => post.more).url, JSON.stringify({ quoted: parts.quoted, above: parts.above, article: parts.article, more: parts.more }))

  // ---- a press on a post opens it on X; a press on a link in it opens that, and not the post as well
  // (one that begins in plain words, so that the press is on nothing of its own)
  const plain = POSTS.find((post) => !post.above && post.text[0] && !post.text[0].to && post.text[0].t.trim().length > 20)
  const one = `${W} .mr-post[data-post="${plain.id}"]`
  await p.locator(one).scrollIntoViewIfNeeded()
  await p.evaluate(() => { window.__opened = []; window.open = (url) => (window.__opened.push(String(url)), null) })
  await p.locator(`${one} .mr-words`).first().click({ position: { x: 4, y: 4 } })
  const pressed = await p.evaluate(() => window.__opened.splice(0))
  check('a press on a post opens it on X', pressed.length === 1 && pressed[0] === plain.url, JSON.stringify(pressed))
  await p.evaluate((one) => document.querySelector(`${one} .mr-acts [data-act="like"]`).addEventListener('click', (e) => e.preventDefault(), { once: true }), one)
  await p.locator(`${one} .mr-acts [data-act="like"]`).click()
  const notTwice = await p.evaluate(() => window.__opened.splice(0))
  check('a press on something of its own in a post (to like it) does not open the post as well', notTwice.length === 0, JSON.stringify(notTwice))
  await t.ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  await p.locator(`${one} .mr-acts [data-act="share"]`).click()
  await p.waitForTimeout(250)
  const copied = await p.evaluate(async (one) => ({ says: document.querySelector(`${one} .mr-acts [data-act="share"]`).getAttribute('aria-label'), text: await navigator.clipboard.readText().catch(() => null) }), one)
  check('its last button copies the post’s link, and says so', copied.says === 'Link copied' && (copied.text === null || copied.text === plain.url), JSON.stringify(copied))

  // ---- a video plays where it is, from X's own address, in a frame that does not say where it is asking from
  const asked = []
  await t.ctx.route('https://video.twimg.com/**', (route) => { asked.push({ url: route.request().url(), referer: route.request().headers()['referer'] ?? null }); return route.fulfill({ status: 200, contentType: 'video/mp4', body: '' }) })
  const films = POSTS.filter((post) => post.media[0]?.video)
  const film = films[0]
  const still = p.locator(`${W} .mr-post[data-post="${film.id}"] .mr-video`).first()
  await still.scrollIntoViewIfNeeded()
  const says = await still.getAttribute('aria-label')
  await still.click()
  await p.waitForSelector(`${W} iframe.mr-frame`, { timeout: 8000 })
  await p.waitForTimeout(1200)
  const playing = await p.evaluate((W) => { const f = document.querySelector(`${W} iframe.mr-frame`); const d = f.contentDocument; const v = d?.querySelector('video'); return { frames: document.querySelectorAll(`${W} iframe.mr-frame`).length, in: f.closest('.mr-post').dataset.post, title: f.title, src: v?.getAttribute('src') ?? null, controls: !!v?.controls, policy: d?.querySelector('meta[name=referrer]')?.content ?? null, stills: f.closest('.mr-media').querySelectorAll('.mr-video').length } }, W)
  check('a video’s still says what it is and how long; pressed, the video plays in its place, in the post, with the browser’s own controls, from X’s address', /^Play .+’s video, \d+:\d\d$/.test(says ?? '') && playing.frames === 1 && playing.in === film.id && playing.src === film.media[0].video && /^https:\/\/video\.twimg\.com\//.test(playing.src) && playing.controls && playing.stills === 0 && /Video from/.test(playing.title), JSON.stringify({ says, playing }))
  check('X is asked for the video with no word of where the asking is from (it gives its videos to no other site that says so)', playing.policy === 'no-referrer' && asked.length >= 1 && asked.every((one) => one.referer === null && one.url.split('#')[0] === film.media[0].video), JSON.stringify(asked.slice(0, 2)))
  const second = films[1]
  await p.locator(`${W} .mr-post[data-post="${second.id}"] .mr-video`).first().scrollIntoViewIfNeeded()
  await p.locator(`${W} .mr-post[data-post="${second.id}"] .mr-video`).first().click()
  await p.waitForTimeout(600)
  const oneAtATime = await p.evaluate((W) => [...document.querySelectorAll(`${W} iframe.mr-frame`)].map((f) => f.closest('.mr-post').dataset.post), W)
  check('another played, the first stops: one video at a time', films.length >= 10 && oneAtATime.length === 1 && oneAtATime[0] === second.id, oneAtATime.join())
  await p.locator(`${W} .wf__light[data-kind="min"]`).click()
  await p.waitForTimeout(900)
  const away = await p.evaluate((W) => document.querySelectorAll(`${W} iframe.mr-frame`).length, W)
  check('and put away, its window plays nothing', away === 0, String(away))
  await p.locator('[data-desk="halloffame"]').dblclick()
  await p.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 })
  await p.waitForTimeout(900)

  // ---- the pills: one company at a time
  // ("Find a simple way to display switchers between the different companies that fits into the feed view
  // that Twitter has": Dom, 30 Nov. X sets a row of topics over a feed; these are that row)
  const pills = () => p.evaluate((W) => [...document.querySelectorAll(`${W} .mr-chips button`)].map((pill) => `${pill.textContent.trim()}${pill.getAttribute('aria-pressed') === 'true' ? '*' : ''}`), W)
  const pill = (name) => p.locator(`${W} .mr-chips button`, { hasText: new RegExp(`^${name}$`) })
  check('under the tabs is a row of pills: All, which is pressed to begin with, and then one for each company, the most spoken of first', COMPANIES.length >= 10 && (await pills()).join(' | ') === ['All*', ...COMPANIES.map((company) => company.name)].join(' | '), (await pills()).join(' | '))
  await p.locator(`${W} .mr`).evaluate((el) => (el.scrollTop = 2400))
  await p.waitForTimeout(300)
  const row = await p.evaluate((W) => { const w = document.querySelector(W); const chips = w.querySelector('.mr-chips'); const c = chips.getBoundingClientRect(); const tabs = w.querySelector('.mr-tabs').getBoundingClientRect(); const body = w.querySelector('.mr').getBoundingClientRect(); const feed = w.querySelector('.mr-feed').getBoundingClientRect(); const tops = new Set([...chips.querySelectorAll('button')].map((b) => Math.round(b.getBoundingClientRect().top))); const on = chips.querySelector('[aria-pressed="true"]'); const off = chips.querySelector('[aria-pressed="false"]'); return { scrolled: w.querySelector('.mr').scrollTop, lines: tops.size, along: chips.scrollWidth > chips.clientWidth, wide: Math.round(c.width) <= Math.round(feed.width), underTabs: Math.abs(c.top - tabs.bottom) <= 1, atHead: Math.abs(tabs.top - body.top) <= 1, lit: getComputedStyle(on).backgroundColor, unlit: getComputedStyle(off).backgroundColor } }, W)
  check('the pills are one line in the column, drawn along sideways, and stay at its head under the tabs as the posts are scrolled; the one pressed is the lit one', row.scrolled > 2000 && row.lines === 1 && row.along && row.wide && row.underTabs && row.atHead && row.lit === 'rgb(239, 243, 244)' && row.unlit !== row.lit, JSON.stringify(row))
  const narrowed = []
  for (const company of COMPANIES) {
    await pill(company.name).click()
    await p.waitForTimeout(150)
    const got = await ids()
    const on = (await pills()).filter((name) => name.endsWith('*')).join()
    narrowed.push({ name: company.name, ok: got.join() === about(company.name).join() && got.length === company.posts && got.length > 0 && on === `${company.name}*`, shown: got.length, of: company.posts, on })
  }
  check('pressing one shows only that company’s posts, every one of them, and marks it the one pressed: each company in turn', narrowed.length === COMPANIES.length && narrowed.every((one) => one.ok), JSON.stringify(narrowed.filter((one) => !one.ok)))
  check('between them the companies have every post, each under one company', COMPANIES.reduce((sum, company) => sum + company.posts, 0) === POSTS.length && POSTS.every((post) => typeof post.about === 'string' && post.about.length > 0), String(COMPANIES.reduce((sum, company) => sum + company.posts, 0)))
  await p.locator(`${W} .mr`).evaluate((el) => (el.scrollTop = 900))
  await pill(COMPANIES[0].name).click()
  await p.waitForTimeout(300)
  check('a company picked, its posts begin at their top', (await p.locator(`${W} .mr`).evaluate((el) => el.scrollTop)) === 0 && (await ids()).join() === about(COMPANIES[0].name).join())
  await pill('All').click()
  await p.waitForTimeout(300)
  check('All brings every post back, and is the one pressed again', (await ids()).join() === IDS.join() && (await pills()).filter((name) => name.endsWith('*')).join() === 'All*', `${(await ids()).length} of ${IDS.length}`)

  // ---- Calendar: what people posted when a Shrug calendar arrived
  // (read from pictures of those posts, which Shrug keeps on its Drops pages: a picture of a post has no
  // address on X, so nothing here leads to it)
  const leaves = () => p.evaluate((W) => [...document.querySelectorAll(`${W} #mr-posts .mr-post`)].map((post) => ({ key: post.dataset.leaf ?? null, by: post.querySelector('.mr-by .mr-name b')?.textContent ?? null, of: post.querySelector('.mr-by .mr-day')?.textContent ?? null })), W)
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'Calendar' }).click()
  await p.waitForTimeout(400)
  const cal = await p.evaluate((W) => { const w = document.querySelector(W); const panel = w.querySelector('#mr-posts'); return { on: [...w.querySelectorAll('.mr-tabs [role=tab][aria-selected="true"]')].map((tab) => tab.textContent.trim()).join(), pills: w.querySelectorAll('.mr-chips').length, links: panel.querySelectorAll('a, [href]').length, toX: [...panel.querySelectorAll('*')].filter((el) => /x\.com|twitter\.com/.test(el.getAttribute('href') ?? '')).length, acts: panel.querySelectorAll('.mr-acts, button, iframe').length, named: [...panel.querySelectorAll('.mr-at')].map((at) => at.textContent).slice(0, 2), labelled: panel.getAttribute('aria-labelledby') } }, W)
  let shown = await leaves()
  check('Calendar is the other tab: the posts about the Shrug calendars, each with who said it and which calendar it was, in the order Shrug keeps them', cal.on === 'Calendar' && cal.labelled === 'mr-tab-calendar' && CALENDAR.length >= 20 && shown.length === CALENDAR.length && shown.every((leaf, i) => leaf.key === CALENDAR[i].key && leaf.by === CALENDAR[i].by && leaf.of === CALENDAR[i].of) && new Set(shown.map((leaf) => leaf.of)).size >= 2 && shown.every((leaf) => /^Shrug Calendar \d{4}$/.test(leaf.of)), JSON.stringify({ on: cal.on, shown: shown.length, of: CALENDAR.length, calendars: [...new Set(shown.map((leaf) => leaf.of))] }))
  check('none of them is a link to X, nor to anywhere: no link in them, nothing to answer or like, and a name in one is in blue and is not pressed', cal.links === 0 && cal.toX === 0 && cal.acts === 0 && cal.named.length > 0 && cal.named.every((name) => name.startsWith('@')), JSON.stringify(cal))
  check('the pills are For You’s: Calendar has none', cal.pills === 0, String(cal.pills))
  await p.evaluate(() => { window.__opened = [] })
  await p.locator(`${W} #mr-posts .mr-post .mr-words`).first().click({ position: { x: 4, y: 4 } })
  const nowhere = await p.evaluate(() => window.__opened.splice(0))
  check('a press on one opens nothing', nowhere.length === 0, JSON.stringify(nowhere))
  /** Draws whatever is showing to its foot and back, a screen at a time, so that every picture in it has been asked for; says how many there are and which did not come. */
  const pictures = () =>
    p.locator(`${W} .mr`).evaluate(async (el) => {
      for (let y = 0; y < el.scrollHeight; y += Math.max(200, el.clientHeight - 80)) { el.scrollTop = y; await new Promise((done) => setTimeout(done, 60)) }
      const all = [...el.querySelectorAll('#mr-posts img')]
      await Promise.all(all.map((img) => img.complete || new Promise((done) => { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); setTimeout(done, 10000) })))
      el.scrollTop = 0
      return { n: all.length, missing: all.filter((img) => !(img.complete && img.naturalWidth > 0)).map((img) => img.getAttribute('src')) }
    })
  const calPics = await pictures()
  check('every picture in the calendar’s posts loads: who said it, and what they showed', calPics.n >= CALENDAR.length && calPics.missing.length === 0, JSON.stringify(calPics))
  const calWord = 'retire'
  const calFound = CALENDAR.filter((leaf) => leaf.said.includes(calWord)).map((leaf) => leaf.key)
  await p.locator(`${W} .mr-search input`).fill('Retire')
  await p.waitForTimeout(300)
  shown = await leaves()
  check('the field in the bar searches whichever is showing: here, the calendar’s posts', calFound.length >= 1 && calFound.length < CALENDAR.length && shown.map((leaf) => leaf.key).join() === calFound.join(), `${shown.length} of ${calFound.length}`)
  await p.locator(`${W} .mr-search button[aria-label="Clear"]`).click()
  await p.waitForTimeout(300)
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'For You' }).click()
  await p.waitForTimeout(300)
  check('and For You is as it was left: every post, under All', (await ids()).join() === IDS.join() && (await pills())[0] === 'All*', `${(await ids()).length}`)

  // ---- the field searches them
  const word = 'tetris'
  const found = POSTS.filter((post) => said(post).includes(word)).map((post) => post.id)
  await p.locator(`${W} .mr-search input`).fill('Tetris')
  await p.waitForTimeout(300)
  check('the field in the bar searches what is said and who said it', found.length >= 2 && found.length < POSTS.length && (await ids()).join() === found.join(), `${(await ids()).length} of ${found.length}`)
  const firm = COMPANIES.find((company) => company.posts >= 3 && company.posts <= 8)
  const ofFirm = POSTS.filter((post) => said(post).includes(firm.name.toLowerCase())).map((post) => post.id)
  await p.locator(`${W} .mr-search input`).fill(firm.name)
  await p.waitForTimeout(300)
  check('…and which company a post is about: a company’s name finds every post about it, whether or not the post names it', about(firm.name).every((id) => ofFirm.includes(id)) && (await ids()).join() === ofFirm.join(), `${firm.name}: ${(await ids()).length} of ${ofFirm.length}`)
  // (a word that is said of more than one company, and a company that has it in some of its posts and not all)
  const both = ['space', 'team', 'first', 'game']
    .flatMap((w) => COMPANIES.map((company) => ({ w, name: company.name, every: POSTS.filter((post) => said(post).includes(w)).map((post) => post.id) })))
    .map((one) => ({ ...one, within: one.every.filter((id) => about(one.name).includes(id)) }))
    .find((one) => one.within.length > 0 && one.within.length < one.every.length && one.within.length < about(one.name).length)
  await p.locator(`${W} .mr-search input`).fill(both?.w ?? '')
  await pill(both?.name ?? 'All').click()
  await p.waitForTimeout(300)
  check('with a company picked, it searches that company’s posts and no other’s', !!both && (await ids()).join() === both.within.join(), JSON.stringify({ word: both?.w, company: both?.name, shown: (await ids()).length, of: both?.within.length, everywhere: both?.every.length }))
  await pill('All').click()
  await p.locator(`${W} .mr-search input`).fill('nothing says this')
  await p.waitForTimeout(300)
  const none = await p.evaluate((W) => ({ posts: document.querySelectorAll(`${W} .mr-post`).length, says: document.querySelector(`${W} .mr-none`)?.textContent ?? null }), W)
  check('a search that finds nothing says so', none.posts === 0 && /^No results for “nothing says this”/.test(none.says ?? ''), JSON.stringify(none))
  await p.locator(`${W} .mr-search button[aria-label="Clear"]`).click()
  await p.waitForTimeout(300)
  check('and cleared, they are all back', (await feed()).length === POSTS.length)

  // ---- beside the posts
  const side = await p.evaluate((W) => { const w = document.querySelector(W); const s = w.querySelector('.mr-side'); const box = s.getBoundingClientRect(); const feed = w.querySelector('.mr-feed').getBoundingClientRect(); return { beside: box.left >= feed.right, heads: [...s.querySelectorAll('.mr-box h2')].map((h) => h.textContent.trim()), about: s.querySelector('.mr-about p')?.textContent ?? null, ways: [...s.querySelectorAll('.mr-ways a')].map((a) => `${a.textContent.trim()}>${a.href}>${a.target}`), firms: [...s.querySelectorAll('.mr-trends button')].map((b) => `${b.querySelector('b').textContent}: ${b.querySelector('b + span').textContent.replace(/\s+/g, ' ').trim()}`), logos: [...s.querySelectorAll('.mr-trends button')].map((b) => { const logo = b.querySelector('.logo'); const img = logo?.querySelector('img'); const r = logo?.getBoundingClientRect(); return { src: img?.getAttribute('src') ?? null, drawn: !!img && img.complete && img.naturalWidth > 0, size: r ? Math.round(r.width) : 0, before: !!r && r.right <= b.querySelector('b').getBoundingClientRect().left, round: logo ? getComputedStyle(logo).borderRadius : null } }), faceSize: Math.round(s.querySelector('.mr-voices img, .mr-voices .mr-face')?.getBoundingClientRect().width ?? 0), mark: { disc: !!s.querySelector('.mr-about__mark svg circle'), x: [...s.querySelectorAll('.mr-about__mark svg path')].some((path) => (path.getAttribute('d') ?? '').startsWith('M18.244 2.25')), wide: Math.round(s.querySelector('.mr-about__mark svg')?.getBoundingClientRect().width ?? 0) }, voices: [...s.querySelectorAll('.mr-voices a')].map((a) => `${a.href}>${a.target}`), faces: [...s.querySelectorAll('.mr-voices img')].every((img) => img.complete && img.naturalWidth > 0), within: box.bottom <= w.getBoundingClientRect().bottom + 1, more: s.scrollHeight - s.clientHeight } }, W)
  check('beside them are three boxes, within the window: what this is, the companies, and who is talking', side.beside && side.within && side.heads.join(' | ') === 'Hall of Fame | Companies | Who’s talking', JSON.stringify({ beside: side.beside, within: side.within, heads: side.heads }))
  check('the first says what this is and how many there are, with the way to Shrug on X', new RegExp(`^${POSTS.length} posts about ${COMPANIES.length} companies Shrug has backed\\.`).test(side.about ?? '') && side.ways.join(' | ') === 'Follow Shrug on X>https://x.com/ShrugCap>_blank', JSON.stringify({ about: side.about, ways: side.ways }))
  check('Companies is the eight most spoken of, each with how many posts it has', side.firms.join(' | ') === COMPANIES.slice(0, 8).map((company) => `${company.name}: ${company.posts} ${company.posts === 1 ? 'post' : 'posts'}`).join(' | '), side.firms.join(' | '))
  // (Dom, 2 Dec: “Change this to Shrug logo instead of X one”, and “Add logos here to match with ‘who’s talking’”)
  check('the first box is under Shrug’s own mark, its wordmark on a black disc, where X’s mark stood', side.mark.disc && !side.mark.x && side.mark.wide === 56, JSON.stringify(side.mark))
  check('each company has its logo before its name, drawn, a disc the size a face is under “Who’s talking”', side.logos.length === 8 && side.logos.every((logo) => /^\/logos\/[a-z0-9-]+\.webp$/.test(logo.src ?? '') && logo.drawn && logo.before && logo.round === '50%' && logo.size === 40) && side.faceSize === 40, JSON.stringify({ logos: side.logos, face: side.faceSize }))
  check('Who’s talking is the five people whose posts here were liked most, each with their picture, a link to them on X', side.voices.join() === VOICES.slice(0, 5).map((voice) => `https://x.com/${voice.handle}>_blank`).join() && side.faces, JSON.stringify(side.voices))
  // (the column beside is as tall as the window and no taller: what does not fit in it is drawn up under the wheel)
  if (side.more > 0) {
    const last = p.locator(`${W} .mr-voices a`).last()
    await last.scrollIntoViewIfNeeded()
    await p.waitForTimeout(300)
    const reached = await last.evaluate((el) => { const r = el.getBoundingClientRect(); const w = el.closest('.wf').getBoundingClientRect(); return r.top >= w.top && r.bottom <= w.bottom + 1 })
    check('where the three are taller than the window, the column beside is drawn along by itself to its last name', reached, String(side.more))
    await p.locator(`${W} .mr-side`).evaluate((el) => (el.scrollTop = 0))
  }
  const other = COMPANIES[1]
  await p.locator(`${W} .mr-trends button`, { hasText: other.name }).click()
  await p.waitForTimeout(300)
  const fromSide = { posts: await ids(), pills: (await pills()).filter((name) => name.endsWith('*')).join(), beside: await p.evaluate((W) => [...document.querySelectorAll(`${W} .mr-trends button[aria-pressed="true"]`)].map((b) => b.querySelector('b').textContent).join(), W) }
  check('a company pressed there narrows the posts to it as its pill does, and both are marked', fromSide.posts.join() === about(other.name).join() && fromSide.pills === `${other.name}*` && fromSide.beside === other.name, JSON.stringify({ shown: fromSide.posts.length, pills: fromSide.pills, beside: fromSide.beside }))
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'Calendar' }).click()
  await p.waitForTimeout(300)
  const third = COMPANIES[2]
  await p.locator(`${W} .mr-trends button`, { hasText: third.name }).click()
  await p.waitForTimeout(300)
  const fromCal = { tab: await p.evaluate((W) => document.querySelector(`${W} .mr-tabs [aria-selected="true"]`).textContent.trim(), W), posts: await ids(), pills: (await pills()).filter((name) => name.endsWith('*')).join() }
  check('pressed from Calendar, it goes back to For You for that company’s posts', fromCal.tab === 'For You' && fromCal.posts.join() === about(third.name).join() && fromCal.pills === `${third.name}*`, JSON.stringify({ tab: fromCal.tab, shown: fromCal.posts.length, pills: fromCal.pills }))
  await pill('All').click()
  await p.waitForTimeout(300)

  // ---- from the keyboard
  await p.locator(`${W} .mr-search input`).focus()
  const keyed = []
  for (let i = 0; i < 5; i++) {
    await p.keyboard.press('Tab')
    keyed.push(await p.evaluate(() => { const el = document.activeElement; return `${el.closest('.mr-tabs') ? 'tab' : el.closest('.mr-chips') ? 'pill' : el.closest('.mr-post') ? 'post' : el.tagName.toLowerCase()}:${el.textContent.trim().slice(0, 20)}` }))
  }
  check('Tab goes on from the field to the tabs, and then along the pills in their order', keyed.join(' | ') === ['tab:For You', 'tab:Calendar', 'pill:All', `pill:${COMPANIES[0].name}`, `pill:${COMPANIES[1].name}`].join(' | '), keyed.join(' | '))
  await p.keyboard.press('Enter')
  await p.waitForTimeout(300)
  check('Return on a pill presses it', (await ids()).join() === about(COMPANIES[1].name).join() && (await pills()).filter((name) => name.endsWith('*')).join() === `${COMPANIES[1].name}*`, (await pills()).filter((name) => name.endsWith('*')).join())
  await pill(COMPANIES[COMPANIES.length - 1].name).focus()
  await p.waitForTimeout(300)
  const far = await p.evaluate((W) => { const el = document.activeElement; const r = el.getBoundingClientRect(); const c = document.querySelector(`${W} .mr-chips`).getBoundingClientRect(); return { on: el.textContent.trim(), seen: r.left >= c.left - 1 && r.right <= c.right + 1, ring: getComputedStyle(el).outlineStyle } }, W)
  await p.keyboard.press('Space')
  await p.waitForTimeout(300)
  check('the last pill, reached, is drawn into sight in its row, and the space bar presses it', far.on === COMPANIES[COMPANIES.length - 1].name && far.seen && (await ids()).join() === about(COMPANIES[COMPANIES.length - 1].name).join(), JSON.stringify(far))
  await p.keyboard.press('Tab')
  const first = await p.evaluate(() => { const el = document.activeElement; return { in: el.closest('.mr-post')?.dataset.post ?? null, to: el.getAttribute('href') } })
  const lastFirm = POSTS.find((post) => post.about === COMPANIES[COMPANIES.length - 1].name)
  check('and Tab goes on from the pills into the first post showing: the way to whoever said it', first.in === lastFirm.id && /^https:\/\/x\.com\/\w+$/.test(first.to ?? ''), JSON.stringify(first))
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'Calendar' }).focus()
  await p.keyboard.press('Enter')
  await p.waitForTimeout(300)
  check('Return on a tab turns to it', (await p.evaluate((W) => document.querySelector(`${W} .mr-tabs [aria-selected="true"]`).textContent.trim(), W)) === 'Calendar' && (await leaves()).length === CALENDAR.length)
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'For You' }).click()
  await pill('All').click()
  await p.waitForTimeout(300)

  // ---- every picture, and nothing wrong
  const pics = await pictures()
  check('every picture in every post loads: who said it, what they showed, a video’s still, an article’s cover, and those of a post inside another', pics.n >= POSTS.length * 2 && pics.missing.length === 0, JSON.stringify({ n: pics.n, missing: pics.missing.slice(0, 6) }))
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') }).catch(() => p.addScriptTag({ path: path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js') }))
  const scan = await p.evaluate(async (W) => { const r = await window.axe.run(document.querySelector(W), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`) }, W)
  check('axe finds nothing wrong with the window', scan.length === 0, scan.join(' | '))
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'Calendar' }).click()
  await p.waitForTimeout(300)
  const scanCal = await p.evaluate(async (W) => { const r = await window.axe.run(document.querySelector(W), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`) }, W)
  check('nor with its Calendar', scanCal.length === 0, scanCal.join(' | '))
  check('nothing went wrong', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- left to itself, For You is in an order of its own each visit
  // ("Keep For You as a randomised view of all of them": Dom, 30 Nov)
  const visit = async () => {
    const t = await A.open(browser, { device: 'desktop', base: BASE, query: 'empty&open=halloffame' })
    await t.page.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 })
    await t.page.waitForTimeout(600)
    const order = await t.page.evaluate((W) => [...document.querySelectorAll(`${W} .mr-post`)].map((post) => post.dataset.post), W)
    // (and a company's pill is still only that company's, whatever order they are in)
    await t.page.locator(`${W} .mr-chips button`, { hasText: new RegExp(`^${COMPANIES[1].name}$`) }).click()
    await t.page.waitForTimeout(300)
    const some = await t.page.evaluate((W) => [...document.querySelectorAll(`${W} .mr-post`)].map((post) => post.dataset.post), W)
    await t.ctx.close()
    return { order, some }
  }
  const once = await visit()
  const again = await visit()
  const sorted = (list) => [...list].sort().join()
  check('on a desk not asked to keep still, For You is still every post, once each, and not in the order they were saved', sorted(once.order) === sorted(IDS) && once.order.length === IDS.length && once.order.join() !== IDS.join() && sorted(again.order) === sorted(IDS) && again.order.join() !== IDS.join(), JSON.stringify({ once: once.order.slice(0, 4), saved: IDS.slice(0, 4) }))
  check('…and in another order the next visit', once.order.join() !== again.order.join(), JSON.stringify({ once: once.order.slice(0, 4), again: again.order.slice(0, 4) }))
  check('…and a company’s pill has that company’s posts and no other, in whatever order', sorted(once.some) === sorted(about(COMPANIES[1].name)) && sorted(again.some) === sorted(about(COMPANIES[1].name)), `${once.some.length} and ${again.some.length} of ${COMPANIES[1].posts}`)

  // ---- a narrow window has the posts alone
  t = await A.open(browser, { device: { w: 1100, h: 720, dpr: 1 }, base: BASE, query: 'still&empty&open=halloffame' })
  p = t.page
  await p.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 })
  await p.waitForTimeout(900)
  const narrow = await p.evaluate((W) => { const w = document.querySelector(W); const feed = w.querySelector('.mr-feed').getBoundingClientRect(); const win = w.getBoundingClientRect(); const chips = w.querySelector('.mr-chips').getBoundingClientRect(); return { side: getComputedStyle(w.querySelector('.mr-side')).display, win: Math.round(win.width), feed: Math.round(feed.width), middle: Math.abs(feed.left + feed.width / 2 - (win.left + win.width / 2)) < 12, over: w.querySelector('.mr').scrollWidth > w.querySelector('.mr').clientWidth, pills: w.querySelectorAll('.mr-chips button').length, chips: chips.left >= feed.left - 1 && chips.right <= feed.right + 1 } }, W)
  check('in a window too narrow for both, the posts are alone in its middle, with their tabs and pills over them, and nothing runs off its side', narrow.side === 'none' && narrow.feed <= 600 && narrow.middle && !narrow.over && narrow.pills === COMPANIES.length + 1 && narrow.chips, JSON.stringify(narrow))
  await t.ctx.close()

  // ---- 2002 has none of it
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002' })
  p = t.page
  await p.waitForSelector('.desk__item', { timeout: 20000 })
  await p.waitForTimeout(800)
  const then = await p.evaluate(() => ({ desk: [...document.querySelectorAll('.desk__item')].some((el) => /Hall of Fame/.test(el.textContent) || el.dataset.desk === 'halloffame'), dock: !!document.querySelector('.dock [data-dock-app="halloffame"]') }))
  check('in 2002 it is not on the desk nor in the Dock', !then.desk && !then.dock, JSON.stringify(then))
  await t.ctx.close()
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&open=halloffame' })
  p = t.page
  await p.waitForSelector(`${W}[data-open] .notyet__box`, { timeout: 20000 })
  await p.waitForTimeout(600)
  const notYet = await p.evaluate((W) => ({ says: document.querySelector(`${W} .notyet__box`).textContent.replace(/\s+/g, ' ').trim(), posts: document.querySelectorAll(`${W} .mr-post`).length }), W)
  check('asked for by an address in 2002, it says it is not available then, with the way back to today, and shows no post', /^!?\s*Hall of Fame is not available in 2002\.\s*To use it, go back to today\.\s*Back to Today$/.test(notYet.says) && notYet.posts === 0, JSON.stringify(notYet))
  await p.locator(`${W} .notyet__box button`).click()
  await p.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 })
  const today = await p.evaluate((W) => ({ era: document.querySelector('.os').dataset.era ?? null, posts: document.querySelectorAll(`${W} .mr-post`).length }), W)
  check('and its button puts the desk back to today with Hall of Fame open on its posts', today.era === null && today.posts === POSTS.length, JSON.stringify(today))
  await t.ctx.close()

  // ---- nor has a phone
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still&open=halloffame' })
  p = t.page
  await A.unlock(p)
  await p.waitForTimeout(600)
  const phone = await p.evaluate(() => ({ front: document.querySelector('.sb-slot[data-front]')?.getAttribute('data-app') ?? null, feed: !!document.querySelector('.mr, .mrwin, .hfwin') }))
  check('on a phone there is no Hall of Fame: an address that names it opens the Home Screen', phone.front === null && !phone.feed, JSON.stringify(phone))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
