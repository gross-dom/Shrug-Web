// ModRetro (Dom, 30 Nov): what people have said about a ModRetro on X, as a feed set out after X's own. On
// today's desk under ModRetro's own logo; every post with who said it, when and what, its pictures, and the
// way to it on X; a video played where it is; the list three ways and a field to search it; and none of it in
// 2002 or on a phone.
//   node modretro.cjs http://127.0.0.1:4273/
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
  const W = '.wf[data-app="modretro"]'
  const POSTS = require('../../src/data/modretro.json')
  /** A number as X writes one: 871, 1.4K, 9K. */
  const short = (n) => (n < 1000 ? String(n) : n < 1e6 ? `${n / 1000 < 100 ? String(Math.floor(n / 100) / 10).replace(/\.0$/, '') : Math.floor(n / 1000)}K` : `${String(Math.floor(n / 1e5) / 10).replace(/\.0$/, '')}M`)

  // ---- on today's desk, and not in the Dock
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForSelector('.desk__item', { timeout: 20000 })
  await p.waitForTimeout(800)
  const desk = await p.evaluate(() => { const item = document.querySelector('[data-desk="modretro"]'); const all = [...document.querySelectorAll('.desk__item')].map((el) => el.textContent.trim()); const pic = item?.querySelector('image'); return { there: !!item, last: all[all.length - 1], logo: pic?.getAttribute('href') ?? null, dock: !!document.querySelector('.dock [data-dock-app="modretro"]'), n: all.length } })
  check('today’s desk has ModRetro on it, after YouTube, under ModRetro’s own logo; it is not in the Dock', desk.there && desk.last === 'ModRetro' && desk.logo === '/logos/large/modretro.webp' && !desk.dock, JSON.stringify(desk))
  await p.locator('[data-desk="modretro"]').dblclick()
  await p.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 })
  await p.waitForTimeout(900)
  const opened = await p.evaluate((W) => ({ dock: !!document.querySelector('.dock [data-dock-app="modretro"]'), name: document.querySelector(W).getAttribute('aria-label') }), W)
  check('opened from its icon, its window is ModRetro; like the desk’s other apps it stays out of the Dock', !opened.dock && opened.name === 'ModRetro', JSON.stringify(opened))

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
  let posts = await feed()
  check('it has every post Shrug saved, in the order they were saved, each with who said it (their picture, their name, their handle) and the day', posts.length === POSTS.length && posts.every((post, i) => post.id === POSTS[i].id && post.name === POSTS[i].by.name && post.handle === `@${POSTS[i].by.handle}` && post.face === POSTS[i].by.picture && /^[A-Z][a-z]{2} \d{1,2}(, \d{4})?$/.test(post.day)), JSON.stringify(posts.slice(0, 2)))
  check('a post’s day leads to the post on X and its picture to the person there, each in a tab of its own', posts.every((post, i) => post.to === POSTS[i].url && /^https:\/\/x\.com\/\w+\/status\/\d+$/.test(post.to) && post.tab === '_blank' && /noopener/.test(post.rel) && post.who === `https://x.com/${POSTS[i].by.handle}`), JSON.stringify(posts.find((post, i) => post.to !== POSTS[i].url) ?? ''))
  const look = await p.evaluate((W) => {
    const w = document.querySelector(W)
    const win = w.querySelector('.ss-window')
    const first = w.querySelector('.mr-post')
    const face = first.querySelector('.mr-face').getBoundingClientRect()
    const words = first.querySelector('.mr-words')
    const feed = w.querySelector('.mr-feed').getBoundingClientRect()
    const tabs = [...w.querySelectorAll('.mr-tabs [role=tab]')]
    const on = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true')
    return {
      ground: getComputedStyle(win).backgroundColor,
      ink: getComputedStyle(words).color,
      size: `${getComputedStyle(words).fontSize}/${getComputedStyle(words).lineHeight}`,
      face: `${Math.round(face.width)}x${Math.round(face.height)} ${getComputedStyle(first.querySelector('.mr-face')).borderRadius}`,
      column: Math.round(feed.width),
      tabs: tabs.map((tab) => tab.textContent.trim()).join(),
      on: on?.textContent.trim() ?? null,
      bar: getComputedStyle(on.querySelector('span'), '::after').backgroundColor,
      badge: getComputedStyle(first.querySelector('.mr-badge')).fill,
      link: getComputedStyle(w.querySelector('.mr-words a')).color,
      logo: w.querySelector('.mr-logo img')?.getAttribute('src') ?? null,
      pictures: [...w.querySelectorAll('.mr-post:nth-child(-n+3) img')].every((img) => img.complete && img.naturalWidth > 0),
    }
  }, W)
  check('it is set out as X’s own page is with its lights out: black, the posts in a column 600 wide, what is said in near-white at 15 on 20, a person’s picture a circle 40 across, their mark blue, links blue; and ModRetro’s own name in the bar where X has its mark', look.ground === 'rgb(0, 0, 0)' && look.ink === 'rgb(231, 233, 234)' && look.size === '15px/20px' && look.face === '40x40 50%' && look.column === 600 && look.badge === 'rgb(29, 155, 240)' && look.link === 'rgb(25, 135, 211)' && look.logo === '/logos/large/modretro.webp' && look.pictures, JSON.stringify(look))
  check('along the column’s head are its tabs, the one being read marked with a blue bar', look.tabs === 'For you,Latest,Videos' && look.on === 'For you' && look.bar === 'rgb(29, 155, 240)', JSON.stringify({ tabs: look.tabs, on: look.on, bar: look.bar }))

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
      mention: [...post(ids.first).querySelectorAll('.mr-words a')].map((a) => `${a.textContent}>${a.href}`)[0] ?? null,
      acts: acts(post(ids.first)),
      four: { n: four.children.length, same: new Set(cells).size === 1, radius: getComputedStyle(four).borderRadius, to: [...four.querySelectorAll('a')].every((a) => a.target === '_blank') },
      quoted: quoted ? { by: quoted.querySelector('.mr-name b').textContent, to: quoted.querySelector('.mr-day').href, border: getComputedStyle(quoted).borderTopWidth } : null,
      above: above ? { by: above.querySelector('.mr-name b').textContent, line: getComputedStyle(above.querySelector('.mr-who'), '::after').width, over: above.getBoundingClientRect().bottom <= reply.querySelector('.mr-row:not(.mr-row--above)').getBoundingClientRect().top + 1 } : null,
      article: article ? { title: article.querySelector('b').textContent, to: article.href, cover: article.querySelector('img')?.naturalWidth > 0 } : null,
      more: [...long.querySelectorAll('.mr-words a')].filter((a) => a.textContent === 'Show more').map((a) => a.href)[0] ?? null,
      videos: w.querySelectorAll('.mr-video').length,
    }
  }, [W, { first: POSTS.find((post) => post.text.some((run) => run.to && run.t.startsWith('@'))).id, four: POSTS.find((post) => post.media.length === 4).id, quoted: POSTS.find((post) => post.quoted).id, reply: POSTS.find((post) => post.above).id, article: POSTS.find((post) => post.article).id, long: POSTS.find((post) => post.more).id }])
  const withMention = POSTS.find((post) => post.text.some((run) => run.to && run.t.startsWith('@')))
  const mention = withMention.text.find((run) => run.to && run.t.startsWith('@'))
  check('a person named in a post is a link to them on X; under a post are how many answered (to the post, where its replies are), X’s own ways to repost and like it with how many have, and a button that copies its link', parts.mention === `${mention.t}>${mention.to}` && parts.acts.join(' | ') === `reply:${short(withMention.replies)}:${withMention.url} | repost::https://x.com/intent/retweet?tweet_id=${withMention.id} | like:${short(withMention.likes)}:https://x.com/intent/like?tweet_id=${withMention.id} | share::button`, JSON.stringify({ mention: parts.mention, acts: parts.acts }))
  check('four photographs are a square of four, alike, inside one rounded frame, each leading to the post', parts.four.n === 4 && parts.four.same && parts.four.radius === '16px' && parts.four.to, JSON.stringify(parts.four))
  const q = POSTS.find((post) => post.quoted)
  const r = POSTS.find((post) => post.above)
  const a = POSTS.find((post) => post.article)
  check('a post that quotes another has it inside, in a frame of its own, leading to that post; one that answers another has it over it, joined by a line; an article has its picture and its title; and one that is longer than is shown says “Show more”, which is on X', parts.quoted?.by === q.quoted.by.name && parts.quoted.to === q.quoted.url && parts.quoted.border === '1px' && parts.above?.by === r.above.by.name && parts.above.line === '2px' && parts.above.over && parts.article?.title === a.article.title && parts.article.to === a.url && parts.article.cover && parts.more === POSTS.find((post) => post.more).url, JSON.stringify({ quoted: parts.quoted, above: parts.above, article: parts.article, more: parts.more }))

  // ---- a press on a post opens it on X; a press on a link in it opens that, and not the post as well
  await p.evaluate(() => { window.__opened = []; window.open = (url) => (window.__opened.push(String(url)), null) })
  await p.locator(`${W} .mr-post`).first().locator('.mr-words').click({ position: { x: 4, y: 4 } })
  const pressed = await p.evaluate(() => window.__opened.splice(0))
  check('a press on a post opens it on X', pressed.length === 1 && pressed[0] === POSTS[0].url, JSON.stringify(pressed))
  await p.evaluate((W) => document.querySelector(`${W} .mr-post .mr-acts [data-act="like"]`).addEventListener('click', (e) => e.preventDefault(), { once: true }), W)
  await p.locator(`${W} .mr-post`).first().locator('.mr-acts [data-act="like"]').click()
  const notTwice = await p.evaluate(() => window.__opened.splice(0))
  check('a press on something of its own in a post (to like it) does not open the post as well', notTwice.length === 0, JSON.stringify(notTwice))
  await t.ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  await p.locator(`${W} .mr-post`).first().locator('.mr-acts [data-act="share"]').click()
  await p.waitForTimeout(250)
  const copied = await p.evaluate(async (W) => ({ says: document.querySelector(`${W} .mr-post .mr-acts [data-act="share"]`).getAttribute('aria-label'), text: await navigator.clipboard.readText().catch(() => null) }), W)
  check('its last button copies the post’s link, and says so', copied.says === 'Link copied' && (copied.text === null || copied.text === POSTS[0].url), JSON.stringify(copied))

  // ---- a video plays where it is, from X's own address, in a frame that does not say where it is asking from
  const asked = []
  await t.ctx.route('https://video.twimg.com/**', (route) => { asked.push({ url: route.request().url(), referer: route.request().headers()['referer'] ?? null }); return route.fulfill({ status: 200, contentType: 'video/mp4', body: '' }) })
  const film = POSTS.find((post) => post.media[0]?.video)
  const still = p.locator(`${W} .mr-post[data-post="${film.id}"] .mr-video`).first()
  const says = await still.getAttribute('aria-label')
  await still.click()
  await p.waitForSelector(`${W} iframe.mr-frame`, { timeout: 8000 })
  await p.waitForTimeout(1200)
  const playing = await p.evaluate((W) => { const f = document.querySelector(`${W} iframe.mr-frame`); const d = f.contentDocument; const v = d?.querySelector('video'); return { frames: document.querySelectorAll(`${W} iframe.mr-frame`).length, in: f.closest('.mr-post').dataset.post, title: f.title, src: v?.getAttribute('src') ?? null, controls: !!v?.controls, policy: d?.querySelector('meta[name=referrer]')?.content ?? null, stills: f.closest('.mr-media').querySelectorAll('.mr-video').length } }, W)
  check('a video’s still says what it is and how long; pressed, the video plays in its place, in the post, with the browser’s own controls, from X’s address', /^Play .+’s video, \d+:\d\d$/.test(says ?? '') && playing.frames === 1 && playing.in === film.id && playing.src === film.media[0].video && /^https:\/\/video\.twimg\.com\//.test(playing.src) && playing.controls && playing.stills === 0 && /Video from/.test(playing.title), JSON.stringify({ says, playing }))
  check('X is asked for the video with no word of where the asking is from (it gives its videos to no other site that says so)', playing.policy === 'no-referrer' && asked.length >= 1 && asked.every((one) => one.referer === null && one.url.split('#')[0] === film.media[0].video), JSON.stringify(asked.slice(0, 2)))
  const second = POSTS.filter((post) => post.media[0]?.video)[1]
  await p.locator(`${W} .mr-post[data-post="${second.id}"] .mr-video`).first().scrollIntoViewIfNeeded()
  await p.locator(`${W} .mr-post[data-post="${second.id}"] .mr-video`).first().click()
  await p.waitForTimeout(600)
  const one = await p.evaluate((W) => [...document.querySelectorAll(`${W} iframe.mr-frame`)].map((f) => f.closest('.mr-post').dataset.post), W)
  check('another played, the first stops: one video at a time', one.length === 1 && one[0] === second.id, one.join())
  await p.locator(`${W} .wf__light[data-kind="min"]`).click()
  await p.waitForTimeout(900)
  const away = await p.evaluate((W) => document.querySelectorAll(`${W} iframe.mr-frame`).length, W)
  check('and put away, its window plays nothing', away === 0, String(away))
  await p.locator('[data-desk="modretro"]').dblclick()
  await p.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 })
  await p.waitForTimeout(900)

  // ---- the list three ways
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'Latest' }).click()
  await p.waitForTimeout(300)
  posts = await feed()
  const byDay = [...POSTS].sort((x, y) => Date.parse(y.at) - Date.parse(x.at)).map((post) => post.id)
  check('Latest is every post, newest first', posts.map((post) => post.id).join() === byDay.join(), posts.slice(0, 3).map((post) => post.day).join())
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'Videos' }).click()
  await p.waitForTimeout(300)
  posts = await feed()
  const films = byDay.filter((id) => POSTS.find((post) => post.id === id).media.some((m) => m.video))
  const filmed = await p.evaluate((W) => [...document.querySelectorAll(`${W} .mr-post`)].every((post) => post.querySelector('.mr-row:not(.mr-row--above) .mr-video')), W)
  check('Videos is the posts with a video, newest first, each with one to play', posts.length === films.length && films.length >= 10 && posts.map((post) => post.id).join() === films.join() && filmed, `${posts.length} of ${films.length}`)
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'For you' }).click()
  await p.waitForTimeout(300)

  // ---- the field searches them
  const word = 'tetris'
  const found = POSTS.filter((post) => [post.by.name, post.by.handle, ...post.text.map((run) => run.t), post.article?.title ?? '', ...(post.quoted ? [post.quoted.by.name, post.quoted.by.handle, ...post.quoted.text.map((run) => run.t)] : [])].join(' ').toLowerCase().includes(word)).map((post) => post.id)
  await p.locator(`${W} .mr-search input`).fill('Tetris')
  await p.waitForTimeout(300)
  posts = await feed()
  check('the field in the bar searches what is said and who said it', found.length >= 2 && found.length < POSTS.length && posts.map((post) => post.id).join() === found.join(), `${posts.length} of ${found.length}`)
  await p.locator(`${W} .mr-search input`).fill('nothing says this')
  await p.waitForTimeout(300)
  const none = await p.evaluate((W) => ({ posts: document.querySelectorAll(`${W} .mr-post`).length, says: document.querySelector(`${W} .mr-none`)?.textContent ?? null }), W)
  check('a search that finds nothing says so', none.posts === 0 && /^No results for “nothing says this”/.test(none.says ?? ''), JSON.stringify(none))
  await p.locator(`${W} .mr-search button[aria-label="Clear"]`).click()
  await p.waitForTimeout(300)
  check('and cleared, they are all back', (await feed()).length === POSTS.length)

  // ---- beside the posts
  const side = await p.evaluate((W) => { const w = document.querySelector(W); const s = w.querySelector('.mr-side'); const box = s.getBoundingClientRect(); const feed = w.querySelector('.mr-feed').getBoundingClientRect(); return { beside: box.left >= feed.right, about: s.querySelector('.mr-about p')?.textContent ?? null, ways: [...s.querySelectorAll('.mr-ways a')].map((a) => `${a.textContent.trim()}>${a.href}>${a.target}`), voices: [...s.querySelectorAll('.mr-voices a')].map((a) => a.href), within: box.bottom <= w.getBoundingClientRect().bottom + 1 } }, W)
  const voices = [...new Map(POSTS.map((post) => [post.by.handle, 0])).keys()].map((handle) => ({ handle, likes: POSTS.filter((post) => post.by.handle === handle).reduce((sum, post) => sum + post.likes, 0) })).sort((x, y) => y.likes - x.likes).slice(0, 6).map((voice) => `https://x.com/${voice.handle}`)
  check('beside them: what this is and how many there are, the way to ModRetro on X and to its own site, and the six people whose posts here were liked most, each a link to them', side.beside && side.within && new RegExp(`^${POSTS.length} posts about ModRetro, saved by Shrug`).test(side.about ?? '') && side.ways.join(' | ') === 'Follow on X>https://x.com/modretro>_blank | modretro.com>https://modretro.com/>_blank' && side.voices.join() === voices.join(), JSON.stringify(side))

  // ---- axe, and nothing wrong
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') }).catch(() => p.addScriptTag({ path: path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js') }))
  const scan = await p.evaluate(async (W) => { const r = await window.axe.run(document.querySelector(W), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`) }, W)
  check('axe finds nothing wrong with the window', scan.length === 0, scan.join(' | '))
  check('nothing went wrong', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- a narrow window has the posts alone
  t = await A.open(browser, { device: { w: 1100, h: 720, dpr: 1 }, base: BASE, query: 'still&empty&open=modretro' })
  p = t.page
  await p.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 })
  await p.waitForTimeout(900)
  const narrow = await p.evaluate((W) => { const w = document.querySelector(W); const feed = w.querySelector('.mr-feed').getBoundingClientRect(); const win = w.getBoundingClientRect(); return { side: getComputedStyle(w.querySelector('.mr-side')).display, win: Math.round(win.width), feed: Math.round(feed.width), middle: Math.abs(feed.left + feed.width / 2 - (win.left + win.width / 2)) < 12, over: w.querySelector('.mr').scrollWidth > w.querySelector('.mr').clientWidth } }, W)
  check('in a window too narrow for both, the posts are alone in its middle and nothing runs off its side', narrow.side === 'none' && narrow.feed <= 600 && narrow.middle && !narrow.over, JSON.stringify(narrow))
  await t.ctx.close()

  // ---- 2002 has none of it
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002' })
  p = t.page
  await p.waitForSelector('.desk__item', { timeout: 20000 })
  await p.waitForTimeout(800)
  const then = await p.evaluate(() => ({ desk: [...document.querySelectorAll('.desk__item')].some((el) => /ModRetro/.test(el.textContent)), dock: !!document.querySelector('.dock [data-dock-app="modretro"]') }))
  check('in 2002 it is not on the desk nor in the Dock', !then.desk && !then.dock, JSON.stringify(then))
  await t.ctx.close()
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&open=modretro' })
  p = t.page
  await p.waitForSelector(`${W}[data-open] .notyet__box`, { timeout: 20000 })
  await p.waitForTimeout(600)
  const notYet = await p.evaluate((W) => ({ says: document.querySelector(`${W} .notyet__box`).textContent.replace(/\s+/g, ' ').trim(), posts: document.querySelectorAll(`${W} .mr-post`).length }), W)
  check('asked for by an address in 2002, it says it is not available then, with the way back to today, and shows no post', /^!?\s*ModRetro is not available in 2002\.\s*To use it, go back to today\.\s*Back to Today$/.test(notYet.says) && notYet.posts === 0, JSON.stringify(notYet))
  await p.locator(`${W} .notyet__box button`).click()
  await p.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 })
  check('and its button puts the desk back to today with ModRetro open', (await p.evaluate((W) => ({ era: document.querySelector('.os').dataset.era ?? null, posts: document.querySelectorAll(`${W} .mr-post`).length }), W)).era === null)
  await t.ctx.close()

  // ---- nor has a phone
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still&open=modretro' })
  p = t.page
  await A.unlock(p)
  await p.waitForTimeout(600)
  const phone = await p.evaluate(() => ({ front: document.querySelector('.sb-slot[data-front]')?.getAttribute('data-app') ?? null, feed: !!document.querySelector('.mr, .mrwin') }))
  check('on a phone there is no ModRetro: an address that names it opens the Home Screen', phone.front === null && !phone.feed, JSON.stringify(phone))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
