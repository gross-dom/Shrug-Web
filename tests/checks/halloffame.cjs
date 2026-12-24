// Hall of Fame (Dom, 30 Nov): what people have said about the companies Shrug has backed, as a feed set out
// after X's own. It is what ModRetro's window was until then, now for the whole portfolio (ModRetro's is a
// shop: modretro.cjs). On today's desk under X's mark; For You is everything, in an order of its own each
// visit, each post with who said it, when and what, its pictures, and the way to it on X; a video played where
// it is; a field to search whichever tab is showing; and none of it in 2002. (A phone has Hall of Fame as an app
// of its own since 3 Dec: phone-more.cjs.)
//
// And since Dom's notes of 1 Dec: no row of pills ("Remove top horizontal scroll and keep the right sided
// Companies list … make it clear which one I'm clicked on"): the list beside the posts is the one way to narrow
// them to a company, it holds every company, the one chosen is the lit row and the list's current one, and the
// posts' head says whose they are with the way back to everyone's. And Portfolio where Calendar was ("Remove
// Calendar from Hall of Fame, Portfolio (in messages) should replace it, using actual tweets and content from
// the 'Creator Products' group chat to fill"): everything the two conversations held that left Messages, in a
// kept order, the brands' each under its brand, and those of them that have no post behind them set out as a
// post is with what is known and nothing made up.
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
  // number typed in. Three lists, everything in them once, in a kept order: the posts that were the Portfolio
  // conversation; what was the Creator Brands conversation, each thing under its brand, the brands in the order
  // they first come up and ModRetro last; and after ModRetro's the other posts about ModRetro that Shrug had
  // saved for ModRetro's own window…
  const keyOf = (thing) => thing.id ?? thing.said
  const isPost = (thing) => typeof thing.url === 'string'
  const PARTS = (() => {
    const had = new Set()
    const once = (things) => things.filter((thing) => !had.has(keyOf(thing)) && had.add(keyOf(thing)))
    const first = once(require('../../src/data/halloffame.json'))
    const brands = once(require('../../src/data/halloffame-brands.json'))
    const others = once(require('../../src/data/modretro.json').map((post) => ({ ...post, about: 'ModRetro' })))
    const names = [...new Set(brands.map((thing) => thing.about))]
    return [{ name: null, things: first }, ...[...names.filter((name) => name !== 'ModRetro'), 'ModRetro'].map((name) => ({ name, things: [...brands.filter((thing) => thing.about === name), ...(name === 'ModRetro' ? others : [])] }))]
  })()
  const ALL = PARTS.flatMap((part) => part.things)
  const KEYS = ALL.map(keyOf)
  /** The posts on X among them, and the ones that have no post behind them. */
  const POSTS = ALL.filter(isPost)
  const SAIDS = ALL.filter((thing) => !isPost(thing))
  const about = (name) => ALL.filter((thing) => thing.about === name).map(keyOf)
  // …the two lists the conversations were written as, which are its sources now (tools/rooms): what each line became…
  const number = (link) => String(link).match(/(\d{6,})\s*$/)[1]
  const WAS_PORTFOLIO = require('../../tools/rooms/portfolio.json').lines.filter((line) => line.post).map((line) => ({ key: number(line.post), about: line.about }))
  const WAS_BRANDS = require('../../tools/rooms/creators.json').lines.map((line, n) => ({ key: line.post ? number(line.post) : `said-${n}`, about: line.about, post: !!line.post, by: line.by ?? null, text: line.text ?? null, from: line.from ? String(line.from).split(',')[0].trim() : null, shots: (line.shots ?? []).length, re: line.re ?? null }))
  // …the companies they are about, the most spoken of first…
  const COMPANIES = [...new Set(ALL.map((thing) => thing.about))].map((name) => ({ name, posts: about(name).length })).sort((x, y) => y.posts - x.posts || x.name.localeCompare(y.name))
  // …and everyone who posted on X, by how much their posts here were liked
  const VOICES = [...new Set(POSTS.map((post) => post.by.handle))].map((handle) => ({ handle, likes: POSTS.filter((post) => post.by.handle === handle).reduce((sum, post) => sum + post.likes, 0) })).sort((x, y) => y.likes - x.likes)
  /** A number as X writes one: 871, 1.4K, 9K. */
  const short = (n) => (n < 1000 ? String(n) : n < 1e6 ? `${n / 1000 < 100 ? String(Math.floor(n / 100) / 10).replace(/\.0$/, '') : Math.floor(n / 1000)}K` : `${String(Math.floor(n / 1e5) / 10).replace(/\.0$/, '')}M`)
  const posts = (n) => `${n} ${n === 1 ? 'post' : 'posts'}`
  /** Everything a thing says, in plain words, with the company it is about: what the field searches. */
  const saidBy = (post) => [post.by.name, post.by.handle, ...post.text.map((run) => run.t), post.article?.title ?? ''].join(' ').toLowerCase()
  const said = (thing) => (isPost(thing) ? [saidBy(thing), thing.about, thing.quoted ? saidBy(thing.quoted) : ''] : [thing.by.name, ...thing.text.map((run) => run.t), thing.about, thing.re?.by.name ?? '', thing.re?.text ?? '']).join(' ').toLowerCase()

  // ---- on today's desk, and not in the Dock
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForSelector('.desk__item', { timeout: 20000 })
  await p.waitForTimeout(800)
  const desk = await p.evaluate(() => {
    const item = document.querySelector('[data-desk="halloffame"]')
    const at = (id) => { const r = document.querySelector(`[data-desk="${id}"]`)?.getBoundingClientRect(); return r ? { left: Math.round(r.left), top: Math.round(r.top) } : null }
    const marks = [...(item?.querySelectorAll('svg.app-icon path') ?? [])].map((mark) => `${mark.getAttribute('fill')}:${(mark.getAttribute('d') ?? '').slice(0, 24)}`)
    return { there: !!item, at: at('halloffame'), photobooth: at('photobooth'), apps: at('apps'), name: item?.textContent.trim() ?? null, marks, picture: item?.querySelectorAll('image').length ?? null, dock: !!document.querySelector('.dock [data-dock-app="halloffame"]') }
  })
  // (it stands up the left now, right over Apps and under Photo Booth: Dom, 2 Dec; what the column does on a short desk is desk-apps')
  const upTheLeft = !!(desk.at && desk.photobooth && desk.apps) && [desk.photobooth, desk.apps].every((other) => Math.abs(other.left - desk.at.left) <= 1) && desk.photobooth.top < desk.at.top && desk.at.top < desk.apps.top
  // (X's own mark, white on black, as its app's icon is: "the Twitter (X) logo". Dom, 30 Nov)
  check('today’s desk has Hall of Fame on it, up the left between Photo Booth and Apps, under X’s mark, white on black; it is not in the Dock', desk.there && upTheLeft && desk.name === 'Hall of Fame' && desk.marks.some((mark) => mark.startsWith('#000:')) && desk.marks.includes('#fff:M14.234 10.162 22.977 0h') && desk.picture === 0 && !desk.dock, JSON.stringify(desk))
  await p.locator('[data-desk="halloffame"]').dblclick()
  await p.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 })
  await p.waitForTimeout(900)
  const opened = await p.evaluate((W) => ({ dock: !!document.querySelector('.dock [data-dock-app="halloffame"]'), name: document.querySelector(W).getAttribute('aria-label') }), W)
  check('opened from its icon, its window is Hall of Fame; like the desk’s other apps it stays out of the Dock', !opened.dock && opened.name === 'Hall of Fame', JSON.stringify(opened))

  // ---- the posts
  /** Everything showing, in its order: each by what it is known by; a post on X with who said it and where it leads. */
  const feed = () =>
    p.evaluate((W) => {
      const w = document.querySelector(W)
      return [...w.querySelectorAll('#mr-posts .mr-post')].map((post) => {
        const row = post.querySelector('.mr-row:not(.mr-row--above)')
        if (post.dataset.said) return { key: post.dataset.said, said: true }
        const day = row.querySelector('.mr-by .mr-day')
        return { key: post.dataset.post, name: row.querySelector('.mr-name b').textContent, handle: row.querySelector('.mr-by .mr-handle').textContent, to: day.href, tab: day.target, rel: day.rel, day: day.textContent, who: row.querySelector('.mr-who').href, face: row.querySelector('.mr-who img').getAttribute('src') }
      })
    }, W)
  const keys = async () => (await feed()).map((thing) => thing.key)
  let shown = await feed()
  // (a desk asked to keep still has them as they were saved; left to itself it shuffles them, which is held below)
  check('For You has everything there is, once each: on a desk asked to keep still, in the kept order', ALL.length >= 120 && new Set(KEYS).size === ALL.length && shown.length === ALL.length && shown.map((thing) => thing.key).join() === KEYS.join(), JSON.stringify({ shown: shown.length, of: ALL.length, first: shown.slice(0, 2) }))
  const onX = shown.filter((thing) => !thing.said)
  check('each post on X has who said it (their picture, their name, their handle) and the day', POSTS.length >= 100 && onX.length === POSTS.length && onX.every((post, i) => post.key === POSTS[i].id && post.name === POSTS[i].by.name && post.handle === `@${POSTS[i].by.handle}` && post.face === POSTS[i].by.picture && /^[A-Z][a-z]{2} \d{1,2}(, \d{4})?$/.test(post.day)), JSON.stringify({ shown: onX.length, of: POSTS.length }))
  check('a post’s day leads to the post on X and its picture to the person there, each in a tab of its own', onX.every((post, i) => post.to === POSTS[i].url && /^https:\/\/x\.com\/\w+\/status\/\d+$/.test(post.to) && post.tab === '_blank' && /noopener/.test(post.rel) && post.who === `https://x.com/${POSTS[i].by.handle}`), JSON.stringify(onX.find((post, i) => post.to !== POSTS[i].url) ?? ''))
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
      feed: { left: Math.round(feed.left - w.querySelector('.mrwin__body').getBoundingClientRect().left), ruleL: getComputedStyle(w.querySelector('.mr-feed')).borderLeftWidth, ruleR: getComputedStyle(w.querySelector('.mr-feed')).borderRightWidth, gap: Math.round(w.querySelector('.mr-side').getBoundingClientRect().left - feed.right), side: Math.round(w.querySelector('.mr-side').getBoundingClientRect().width), rest: Math.round(w.querySelector('.mrwin__body').getBoundingClientRect().right - w.querySelector('.mr-side').getBoundingClientRect().right), tabs: (() => { const t = w.querySelector('.mr-tabs').getBoundingClientRect(); return Math.round(t.left - feed.left) === 0 && Math.round(t.width) === Math.round(feed.width - 1) })(), postAt: Math.round(w.querySelector('.mr-post .mr-who').getBoundingClientRect().left - feed.left), media: [...w.querySelectorAll('.mr-post .mr-said > .mr-media')].slice(0, 6).every((m) => m.getBoundingClientRect().right <= feed.right - 15 && m.getBoundingClientRect().height <= 512) },
      tabs: tabs.map((tab) => tab.textContent.trim()).join(),
      on: on?.textContent.trim() ?? null,
      bar: getComputedStyle(on.querySelector('span'), '::after').backgroundColor,
      badge: getComputedStyle(w.querySelector('.mr-post .mr-badge[data-kind="blue"]')).fill,
      link: getComputedStyle(w.querySelector('.mr-words a')).color,
      logo: logo ? { to: logo.href, tab: logo.target, rel: logo.rel, says: logo.getAttribute('aria-label'), mark: (logo.querySelector('svg path')?.getAttribute('d') ?? '').slice(0, 14), picture: logo.querySelectorAll('img').length } : null,
      pictures: [...w.querySelectorAll('.mr-post')].slice(0, 3).flatMap((post) => [...post.querySelectorAll('img')]).every((img) => img.complete && img.naturalWidth > 0),
    }
  }, W)
  check('it is set out as X’s own page is with its lights out: black, what is said in near-white at 15 on 20, a person’s picture a circle 40 across, their mark blue, links blue', look.ground === 'rgb(0, 0, 0)' && look.ink === 'rgb(231, 233, 234)' && look.size === '15px/20px' && look.face === '40x40 50%' && look.badge === 'rgb(29, 155, 240)' && look.link === 'rgb(25, 135, 211)' && look.pictures, JSON.stringify(look))
  // (Dom, 2 Dec: "Remove the left line and use that space for the for you/portfolio/tweets entirely". The posts were
  // 600 wide between two hairlines, in the middle of an empty band)
  check('the posts begin at the window’s left edge with no line there, and take all the room the column beside leaves them: their tabs as wide as they are, a post’s picture 16 in, its photographs inside the column; the column beside is 320 wide, past a hairline', look.feed.left === 0 && look.feed.ruleL === '0px' && look.feed.ruleR === '1px' && look.feed.side === 320 && look.feed.gap === 28 && look.feed.rest === 16 && look.column > 600 && look.feed.tabs && look.feed.postAt === 16 && look.feed.media, JSON.stringify({ column: look.column, ...look.feed }))
  // (ModRetro's name was in the bar when the window was ModRetro's: it is the whole portfolio's now)
  check('in the bar is X’s own mark, which leads to Shrug on X in a tab of its own, and no company’s name', look.logo?.to === 'https://x.com/ShrugCap' && look.logo.tab === '_blank' && /noopener/.test(look.logo.rel) && look.logo.says === 'Shrug on X' && look.logo.mark === 'M18.244 2.25h3' && look.logo.picture === 0, JSON.stringify(look.logo))
  // ("Remove Calendar from Hall of Fame, Portfolio (in messages) should replace it": Dom, 1 Dec. It was For You and Calendar)
  check('along the column’s head are its tabs, For You and Portfolio and no other (Calendar is gone), the one being read marked with a blue bar', look.tabs === 'For You,Portfolio' && look.on === 'For You' && look.bar === 'rgb(29, 155, 240)', JSON.stringify({ tabs: look.tabs, on: look.on, bar: look.bar }))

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
  // A long post that is inside another (one it quotes, or answers) is cut by X as any is, with nothing from X to say so:
  // eight of them stopped in the middle of a sentence ("Their size and"). Each says "Show more" now wherever it is
  // shown, as it does by itself; and no post is marked in one place and not in another
  const CUT = ['2118110394367812085', '1945888686203125912', '1999137808167133207', '2057463806373064992', '2015848061571104934', '2085333584705925550', '2044097689885835664', '2108172487704117530']
  const every = POSTS.flatMap((post) => [post, post.quoted, post.above].filter(Boolean))
  const unlike = [...new Set(every.filter((one) => every.some((other) => other.id === one.id && !!other.more !== !!one.more)).map((one) => one.id))]
  const places = await p.evaluate(([W, CUT]) => {
    const w = document.querySelector(W)
    return CUT.map((id) => {
      const inside = [...w.querySelectorAll(`.mr-quoted[data-post="${id}"] > .mr-words`)]
      const over = [...w.querySelectorAll('.mr-row--above')].filter((row) => row.querySelector(`.mr-day[href$="/status/${id}"]`)).map((row) => row.querySelector('.mr-words'))
      return { id, shown: inside.length + over.length, more: [...inside, ...over].filter((words) => { const a = [...words.querySelectorAll('a')].at(-1); return a?.textContent === 'Show more' && a.href.endsWith(`/status/${id}`) }).length }
    })
  }, [W, CUT])
  check('a long post quoted or answered by another, which X cuts in the middle of a sentence, says “Show more” there too, and it leads to that post; and a post is marked so everywhere it is, or nowhere', unlike.length === 0 && CUT.every((id) => every.some((one) => one.id === id && one.more)) && places.every((one) => one.shown > 0 && one.more === one.shown), JSON.stringify({ unlike, places }))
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

  // ---- a profile is a link (Dom, 2 Dec: "profiles should be clickable in Hall of Fame (opening their account in a
  // new window)"): the author's picture, name and handle each open their account on X in a tab of its own, and not
  // the post as well; the name is the one stop for the keyboard and says once that it opens a new tab
  /** The ways to someone's page in a part of a post: each link's address and how it opens, whether the keyboard stops on it, and what it is called. */
  const profileIn = (sel) => p.evaluate((sel) => { const el = document.querySelector(sel); if (!el) return null; const of = (a) => a ? { to: a.href, tab: a.target, rel: a.rel.split(/\s+/).sort().join(' '), stop: a.tabIndex >= 0 && a.getAttribute('aria-hidden') !== 'true', hidden: a.getAttribute('aria-hidden') === 'true', says: a.textContent.replace(/\s+/g, ' ').trim() } : null; const by = el.querySelector(':scope > .mr-by, .mr-said > .mr-by'); return { face: of(el.querySelector('a.mr-who')), name: of(by?.querySelector('a.mr-name')), handle: of(by?.querySelector('a.mr-handle')), stops: [...el.querySelectorAll('a[href^="https://x.com/"]')].filter((a) => !/\/status\/|\/intent\//.test(a.href) && a.tabIndex >= 0 && a.getAttribute('aria-hidden') !== 'true' && !a.closest('.mr-words, .mr-to') && (sel.includes('.mr-quoted') || !a.closest('.mr-quoted'))).length } }, sel)
  const plainRow = `${one} .mr-row:not(.mr-row--above)`
  const prof = await profileIn(plainRow)
  const page = `https://x.com/${plain.by.handle}`
  const outward = (link) => !!link && link.to === page && link.tab === '_blank' && link.rel === 'noopener noreferrer'
  check('a post’s author is a link to their account on X, by their picture, their name and their handle, each opening a tab of its own with no way back', outward(prof?.face) && outward(prof.name) && outward(prof.handle), JSON.stringify(prof))
  check('the name is the one stop for the keyboard and is read as their name, on X, opening a new tab, said once; the picture and the handle are for the pointer alone', !!prof && prof.name.stop && !prof.face.stop && prof.face.hidden && !prof.handle.stop && prof.handle.hidden && prof.name.says.endsWith(', on X (opens in a new tab)') && prof.name.says.split('opens in a new tab').length === 2 && prof.name.says.startsWith(plain.by.name) && prof.stops === 1, JSON.stringify(prof))
  await t.ctx.route('https://x.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>X</title>' }))
  const pressedTo = []
  for (const part of ['a.mr-who', '.mr-by a.mr-name', '.mr-by a.mr-handle']) {
    const went = await A.tabFrom(t.ctx, () => p.locator(`${plainRow} ${part}`).first().click())
    pressedTo.push({ part, to: went?.url ?? null, alone: went?.alone ?? null, post: (await p.evaluate(() => window.__opened.splice(0))).length })
  }
  check('pressed, each of the three opens their account on X in a new tab, and none of them opens the post as well', pressedTo.every((x) => x.to === page && x.alone && x.post === 0), JSON.stringify(pressedTo))
  // (the post a post quotes: its account is a link in the same way)
  const quoting = POSTS.find((post) => post.quoted?.by.handle)
  const inQuote = `${W} .mr-post[data-post="${quoting.id}"] .mr-quoted`
  await p.locator(inQuote).scrollIntoViewIfNeeded()
  const qprof = await profileIn(inQuote)
  const qpage = `https://x.com/${quoting.quoted.by.handle}`
  const qwent = await A.tabFrom(t.ctx, () => p.locator(`${inQuote} a.mr-name`).click())
  const qpost = (await p.evaluate(() => window.__opened.splice(0))).length
  check('the account of a post that another quotes is a link to it too, picture, name and handle, one stop for the keyboard; pressed, it opens that account and not the post', !!qprof && [qprof.face, qprof.name, qprof.handle].every((link) => !!link && link.to === qpage && link.tab === '_blank') && qprof.name.stop && !qprof.face.stop && !qprof.handle.stop && qwent?.url === qpage && qpost === 0, JSON.stringify({ qprof, qwent, qpost }))
  await t.ctx.unroute('https://x.com/**')
  // (words with no post behind them have no handle: nothing of who said them is a link)
  const unhandled = await p.evaluate((W) => [...document.querySelectorAll(`${W} .mr-post--said`)].map((post) => post.querySelectorAll('a.mr-who, a.mr-name, a.mr-handle').length), W)
  check('someone the data has no handle for is no link: their picture and name are only that', unhandled.length > 0 && unhandled.every((n) => n === 0), JSON.stringify(unhandled.slice(0, 5)))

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

  // ---- the companies: the list beside the posts is the one way to narrow them
  // ("Remove top horizontal scroll and keep the right sided Companies list inside Hall of Fame — make it clear
  // which one I'm clicked on": Dom, 1 Dec. Until then a row of pills ran along under the tabs, drawn sideways)
  const L = `${W} .mr-side .mr-trends`
  /** The list's rows, in their order: each by its name and how many posts, the current one starred. */
  const rows = () => p.evaluate((L) => [...document.querySelectorAll(`${L} button`)].map((row) => `${row.querySelector('b').textContent}: ${row.querySelector('b + span').textContent.trim()}${row.getAttribute('aria-current') === 'true' ? '*' : ''}`), L)
  const current = async () => (await rows()).filter((row) => row.endsWith('*')).map((row) => row.replace(/: \d+ posts?\*$/, '')).join()
  const row = (name) => p.locator(`${L} button[data-company="${name}"]`)
  /** What the head over the posts says: nothing, while nobody is chosen in a window wide enough for the list. */
  const head = () => p.evaluate((W) => { const h = document.querySelector(`${W} .mr-head`); const seen = !!h && getComputedStyle(h).display !== 'none'; return seen ? { name: h.querySelector('.mr-head__who b').textContent, n: h.querySelector('.mr-head__who span').textContent, back: h.querySelector('.mr-head__back')?.getAttribute('aria-label') ?? null } : null }, W)
  const gone = await p.evaluate((W) => { const w = document.querySelector(W); const feed = w.querySelector('.mr-feed'); return { pills: w.querySelectorAll('.mr-chips, .mr-chips button').length, pressed: feed.querySelectorAll('[aria-pressed]').length, sideways: [...feed.querySelectorAll('*')].filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth + 1).map((el) => el.className).slice(0, 3), underTabs: w.querySelector('.mr-tabs').nextElementSibling?.className ?? null } }, W)
  check('there is no row of pills: nothing under the tabs to press for a company, and nothing in the column that is drawn along sideways', gone.pills === 0 && gone.pressed === 0 && gone.sideways.length === 0 && (await head()) === null, JSON.stringify(gone))
  check('the Companies list has every company that has a post, the most spoken of first, each with how many posts; All is at its head with how many there are in all, and is the one chosen to begin with', COMPANIES.length >= 20 && (await rows()).join(' | ') === [`All: ${posts(ALL.length)}*`, ...COMPANIES.map((company) => `${company.name}: ${posts(company.posts)}`)].join(' | '), (await rows()).join(' | '))
  check('between them the companies have everything, each thing under one company', COMPANIES.reduce((sum, company) => sum + company.posts, 0) === ALL.length && ALL.every((thing) => typeof thing.about === 'string' && thing.about.length > 0), String(COMPANIES.reduce((sum, company) => sum + company.posts, 0)))
  // (Dom, 2 Dec: "Remove the scroll inside, just display all of the companies. The entire right sided section should
  // scroll with the user as they scroll through the tweets". The list was a box drawn along inside itself)
  const box = await p.evaluate(([W, L]) => { const ul = document.querySelector(L); const side = document.querySelector(`${W} .mr-side`); return { tall: ul.scrollHeight, shows: ul.clientHeight, rows: ul.querySelectorAll('button').length, scrolling: [side, ...side.querySelectorAll('*')].filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY)).map((el) => el.className) } }, [W, L])
  check('the list shows every company, all of it, and nothing in the column beside scrolls by itself', box.rows === COMPANIES.length + 1 && box.tall <= box.shows + 1 && box.scrolling.length === 0, JSON.stringify(box))
  // (the window has one scroll: the column goes along with the posts until its foot is in sight, and holds there)
  const travel = await p.evaluate(async (W) => {
    const mr = document.querySelector(`${W} .mr`)
    const body = document.querySelector(`${W} .mrwin__body`).getBoundingClientRect()
    const side = document.querySelector(`${W} .mr-side`)
    const at = async (y) => { mr.scrollTop = y; await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); const r = side.getBoundingClientRect(); return { top: Math.round(r.top - body.top), foot: Math.round(body.bottom - r.bottom) } }
    const tall = Math.round(side.getBoundingClientRect().height)
    const room = Math.round(body.height)
    const start = await at(0)
    const some = await at(150)
    const far = await at(tall)
    const further = await at(tall + 2000)
    const back = await at(0)
    return { tall, room, start, some, far, further, back, scrolls: mr.scrollHeight > mr.clientHeight }
  }, W)
  check('the window has one scroll, which takes the column beside along with the posts until its foot is in sight, holds it there as the posts go on, and brings it back going up', travel.scrolls && travel.tall > travel.room && travel.start.top === 0 && travel.some.top === -150 && travel.far.foot === 0 && travel.further.foot === 0 && travel.back.top === 0, JSON.stringify(travel))

  // (which one is chosen cannot be missed: its row is the lit one, its name heavier, a tick at its end, and it is the list's current row)
  await row('Hadrian').click()
  await p.waitForTimeout(300)
  await p.mouse.move(0, 0)
  await p.waitForTimeout(300)
  const lit = await p.evaluate((L) => { const on = document.querySelector(`${L} button[aria-current="true"]`); const off = document.querySelector(`${L} button:not([aria-current])`); const s = getComputedStyle(on); const tick = on.querySelector('svg.mr-trends__on'); return { on: on.dataset.company, ground: s.backgroundColor, ink: s.color, weight: getComputedStyle(on.querySelector('b')).fontWeight, tick: on.querySelectorAll('svg.mr-trends__on').length, tickInk: tick ? getComputedStyle(tick).color : null, tickEnd: tick ? Math.round(on.getBoundingClientRect().right - tick.getBoundingClientRect().right) : null, others: { n: document.querySelectorAll(`${L} button[aria-current]`).length, ground: getComputedStyle(off).backgroundColor, ink: getComputedStyle(off).color, weight: getComputedStyle(off.querySelector('b')).fontWeight, tick: document.querySelectorAll(`${L} button:not([aria-current]) svg.mr-trends__on`).length, pressed: document.querySelectorAll(`${L} [aria-pressed]`).length } } }, L)
  // (Dom, 2 Dec: "Remove the white background, just use a white check". It was the lit row, near-white with near-black on it)
  check('the company chosen is marked by a white tick at its row’s end, and is the list’s current row; its row has no ground of its own and is set as the others are; no other row has a tick', lit.on === 'Hadrian' && lit.ground === 'rgba(0, 0, 0, 0)' && lit.ink === lit.others.ink && lit.weight === lit.others.weight && lit.tick === 1 && lit.tickInk === 'rgb(231, 233, 234)' && lit.tickEnd === 16 && lit.others.n === 1 && lit.others.ground === 'rgba(0, 0, 0, 0)' && lit.others.tick === 0 && lit.others.pressed === 0, JSON.stringify(lit))
  const hadrian = await head()
  check('and the posts’ own head says whose they are, with how many, and has the way back to everyone’s', hadrian?.name === 'Hadrian' && hadrian.n === posts(about('Hadrian').length) && hadrian.back === 'All companies' && (await keys()).join() === about('Hadrian').join(), JSON.stringify(hadrian))
  const headAt = await p.evaluate((W) => { const w = document.querySelector(W); const h = w.querySelector('.mr-head').getBoundingClientRect(); const tabs = w.querySelector('.mr-tabs').getBoundingClientRect(); const first = w.querySelector('#mr-posts .mr-post').getBoundingClientRect(); return { underTabs: Math.abs(h.top - tabs.bottom) <= 1, overPosts: h.bottom <= first.top + 1 } }, W)
  check('that head is under the tabs and over the first post', headAt.underTabs && headAt.overPosts, JSON.stringify(headAt))
  const narrowed = []
  for (const company of COMPANIES) {
    await row(company.name).click()
    await p.waitForTimeout(150)
    const got = await keys()
    const on = await current()
    const says = await head()
    narrowed.push({ name: company.name, ok: got.join() === about(company.name).join() && got.length === company.posts && got.length > 0 && on === company.name && says?.name === company.name && says.n === posts(company.posts), shown: got.length, of: company.posts, on, says })
  }
  check('pressing a company shows only what is about it, all of it, marks it the one chosen and names it over the posts: each company in turn', narrowed.length === COMPANIES.length && narrowed.every((one) => one.ok), JSON.stringify(narrowed.filter((one) => !one.ok)))
  await p.locator(`${W} .mr`).evaluate((el) => (el.scrollTop = 900))
  await row(COMPANIES[0].name).click()
  await p.waitForTimeout(300)
  check('a company picked, its posts begin at their top', (await p.locator(`${W} .mr`).evaluate((el) => el.scrollTop)) === 0 && (await keys()).join() === about(COMPANIES[0].name).join())
  // (the ways back to everyone: the arrow in the posts' head, All at the list's head, and the chosen row pressed again)
  await p.locator(`${W} .mr-head__back`).click()
  await p.waitForTimeout(300)
  const byArrow = { keys: (await keys()).join() === KEYS.join(), on: await current(), head: await head() }
  await row(COMPANIES[2].name).click()
  await p.waitForTimeout(200)
  await row('').click()
  await p.waitForTimeout(300)
  const byAll = { keys: (await keys()).join() === KEYS.join(), on: await current(), head: await head() }
  await row(COMPANIES[2].name).click()
  await p.waitForTimeout(200)
  const chosenAgain = await current()
  await row(COMPANIES[2].name).click()
  await p.waitForTimeout(300)
  const byAgain = { keys: (await keys()).join() === KEYS.join(), on: await current(), head: await head() }
  check('the way back to everyone is plain, three ways: the arrow in the posts’ head, All at the head of the list, and the chosen row pressed again. Each brings everything back, with All the one chosen and no head over the posts', byArrow.keys && byArrow.on === 'All' && byArrow.head === null && byAll.keys && byAll.on === 'All' && byAll.head === null && chosenAgain === COMPANIES[2].name && byAgain.keys && byAgain.on === 'All' && byAgain.head === null, JSON.stringify({ byArrow, byAll, chosenAgain, byAgain }))

  // ---- Portfolio: what the two conversations held, in a kept order
  // (they were Portfolio and Creator Brands in Messages until 1 Dec. Their scripts are this tab's sources:
  // tools/rooms/portfolio.json and creators.json)
  /** The parts of what is showing: each by its heading (none for the first) and what is under it. */
  const sections = () => p.evaluate((W) => [...document.querySelectorAll(`${W} #mr-posts .mr-part`)].map((part) => ({ name: part.querySelector('.mr-part__name > span:not(.logo)')?.textContent ?? null, says: part.querySelector('.mr-part__name small')?.textContent ?? null, logo: part.querySelector('.mr-part__name .logo img')?.getAttribute('src') ?? null, keys: [...part.querySelectorAll('.mr-post')].map((post) => post.dataset.post ?? post.dataset.said) })), W)
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'Portfolio' }).click()
  await p.waitForTimeout(400)
  const tab = await p.evaluate((W) => { const w = document.querySelector(W); return { on: [...w.querySelectorAll('.mr-tabs [role=tab][aria-selected="true"]')].map((tab) => tab.textContent.trim()).join(), labelled: w.querySelector('#mr-posts').getAttribute('aria-labelledby'), leaves: w.querySelectorAll('[data-leaf]').length, calendars: (w.querySelector('#mr-posts').textContent.match(/Shrug Calendar \d{4}/g) ?? []).length } }, W)
  let secs = await sections()
  const inOrder = secs.flatMap((part) => part.keys)
  check('Portfolio is the other tab, where Calendar stood, and nothing of the calendars is in it', tab.on === 'Portfolio' && tab.labelled === 'mr-tab-portfolio' && tab.leaves === 0 && tab.calendars === 0, JSON.stringify(tab))
  const held = [...WAS_PORTFOLIO, ...WAS_BRANDS]
  check('it holds everything the two conversations held, the 62 posts of Portfolio and the 30 things of Creator Brands, 92 in all, each once', WAS_PORTFOLIO.length === 62 && WAS_BRANDS.length === 30 && new Set(held.map((line) => line.key)).size === 92 && held.every((line) => inOrder.filter((key) => key === line.key).length === 1), JSON.stringify({ portfolio: WAS_PORTFOLIO.length, brands: WAS_BRANDS.length, missing: held.filter((line) => !inOrder.includes(line.key)).map((line) => line.key) }))
  check('first the Portfolio conversation’s posts, in that conversation’s own order, under no heading', secs[0].name === null && secs[0].keys.join() === WAS_PORTFOLIO.map((line) => line.key).join(), JSON.stringify({ first: secs[0].keys.slice(0, 3), was: WAS_PORTFOLIO.slice(0, 3).map((line) => line.key) }))
  const brandNames = [...new Set(WAS_BRANDS.map((line) => line.about))]
  const underBrands = secs.slice(1)
  check('then the Creator Brands conversation’s, each thing under its brand: a heading for each brand (W, Eight Sleep, Atoms, Feastables, Khloud, ModRetro) that says how many are under it, and under each its own, in the order they stood in', underBrands.map((part) => part.name).join(' | ') === 'W | Eight Sleep | Atoms | Feastables | Khloud | ModRetro' && underBrands.map((part) => part.name).sort().join() === [...brandNames].sort().join() && underBrands.every((part) => part.says === posts(part.keys.length) && WAS_BRANDS.filter((line) => line.about === part.name).map((line) => line.key).join() === part.keys.slice(0, WAS_BRANDS.filter((line) => line.about === part.name).length).join()), JSON.stringify(underBrands.map((part) => `${part.name}: ${part.says}`)))
  // (ModRetro is the last of the brands because the other posts about it that Shrug had saved, for the window
  // that was a feed of them, follow on under it: they were in For You before, and are in both tabs now)
  const tail = underBrands[underBrands.length - 1].keys.slice(WAS_BRANDS.filter((line) => line.about === 'ModRetro').length)
  check('under ModRetro, after the conversation’s own, are the other posts about ModRetro that Shrug has saved; and that is everything: the two tabs hold the same things', tail.length >= 20 && tail.every((key) => about('ModRetro').includes(key) && !held.some((line) => line.key === key)) && inOrder.join() === KEYS.join() && underBrands.every((part) => part.name !== 'ModRetro' || part.keys.length === PARTS.find((one) => one.name === 'ModRetro').things.length), JSON.stringify({ tail: tail.length, all: inOrder.length, of: KEYS.length }))
  // (a brand's logo is the portfolio's own for it; W is W Labs there, the Atoms is the one that makes shoes, and Feastables, which the portfolio does not list, has its letter)
  const logos = Object.fromEntries(underBrands.map((part) => [part.name, part.logo]))
  check('each brand’s heading has the portfolio’s logo for it, where the portfolio has one', logos.W === '/logos/w-labs.webp' && logos['Eight Sleep'] === '/logos/eight-sleep.webp' && logos.Atoms === '/logos/atoms.webp' && logos.Khloud === '/logos/khloud.webp' && logos.ModRetro === '/logos/modretro.webp' && logos.Feastables === null, JSON.stringify(logos))

  // (the brands' posts on X are drawn as every post here is: read from X by the tool that reads the others)
  const brandPosts = WAS_BRANDS.filter((line) => line.post)
  const drawn = await p.evaluate(([W, ids]) => ids.map((id) => { const post = document.querySelector(`${W} .mr-post[data-post="${id}"]`); const row = post?.querySelector('.mr-row:not(.mr-row--above)'); return row ? { id, handle: row.querySelector('.mr-by .mr-handle')?.textContent ?? null, day: row.querySelector('.mr-by .mr-day time')?.getAttribute('datetime') ?? null, to: row.querySelector('.mr-by .mr-day')?.href ?? null, acts: [...row.querySelectorAll('.mr-acts > *')].map((a) => a.dataset.act).join(), face: row.querySelector('.mr-who img')?.getAttribute('src') ?? null } : { id } }), [W, brandPosts.map((line) => line.key)])
  check('the brands’ eleven posts on X are drawn as every post is: who said it and their handle, the day, the way to the post, and how many answered and liked it', brandPosts.length === 11 && drawn.every((post) => { const saved = POSTS.find((one) => one.id === post.id); return saved && post.handle === `@${saved.by.handle}` && post.day === saved.at && post.to === saved.url && post.acts === 'reply,repost,like,share' && /^\/(hall|modretro)\/a-\d+\.jpg$/.test(post.face ?? '') && Number.isInteger(saved.likes) && Number.isInteger(saved.replies) }), JSON.stringify(drawn.filter((post) => !post.handle)))

  // (and the nineteen that are someone's words with no post behind them: a screenshot Shrug kept, or a wall of
  // their own. A post is drawn with what is known, and nothing is made up for what is not)
  const words = await p.evaluate((W) => [...document.querySelectorAll(`${W} #mr-posts .mr-post[data-said]`)].map((post) => {
    const row = post.querySelector('.mr-row:not(.mr-row--above)')
    const from = row.querySelector('.mr-by .mr-from')
    const above = post.querySelector('.mr-row--above')
    return { key: post.dataset.said, by: row.querySelector('.mr-name b').textContent, face: row.querySelector('.mr-who img')?.getAttribute('src') ?? null, letter: row.querySelector('.mr-who .mr-face--none')?.textContent.trim() ?? null, says: row.querySelector('.mr-words')?.textContent ?? '', shots: row.querySelectorAll('.mr-media img').length, from: from ? { says: from.textContent.trim(), to: from.href, tab: from.target, rel: from.rel, named: from.getAttribute('aria-label') } : null, links: [...post.querySelectorAll('a')].map((a) => a.getAttribute('href')), handles: post.querySelectorAll('.mr-handle').length, days: post.querySelectorAll('time').length, numbers: post.querySelectorAll('.mr-acts, .mr-on, button, iframe').length, at: [...row.querySelectorAll('.mr-words .mr-at')].map((at) => at.textContent), re: above ? { by: above.querySelector('.mr-name b').textContent, says: above.querySelector('.mr-words').textContent, over: above.getBoundingClientRect().bottom <= row.getBoundingClientRect().top + 1 } : null, cursor: getComputedStyle(row).cursor }
  }), W)
  const wordless = WAS_BRANDS.filter((line) => !line.post)
  check('the nineteen that have no post behind them are each drawn as a post is with what is known: who said it, their picture (or their first letter, where none was given), their words, and what they showed', wordless.length === 19 && words.length === 19 && SAIDS.length === 19 && wordless.every((line) => { const one = words.find((card) => card.key === line.key); const saved = SAIDS.find((thing) => thing.said === line.key); return one && saved && one.by === line.by && one.says === line.text && one.shots === line.shots && (saved.by.picture ? one.face === saved.by.picture && one.letter === null : one.face === null && one.letter === line.by.slice(0, 1)) }) && words.some((card) => card.letter) && words.some((card) => card.shots === 4), JSON.stringify(words.filter((card) => !wordless.some((line) => line.key === card.key && card.says === line.text)).map((card) => card.key)))
  check('and nothing is made up for what is not known: no handle, no day, no numbers under them, nothing to answer or like, and a name called out in their words is in blue and is not pressed', words.every((card) => card.handles === 0 && card.days === 0 && card.numbers === 0 && card.links.length === 1 && card.cursor !== 'pointer') && words.flatMap((card) => card.at).length >= 10 && words.flatMap((card) => card.at).every((name) => name.startsWith('@')), JSON.stringify(words.filter((card) => card.handles || card.days || card.numbers || card.links.length !== 1).map((card) => card.key)))
  const fromWhere = [...new Set(words.map((card) => card.from?.says))].sort()
  check('each says where it is from, as a link to that page in a tab of its own: shrug.vc/drops for fourteen of them, eightsleep.vip/love for five; and none of Shrug’s own notes of which screenshot is shown', fromWhere.join() === 'eightsleep.vip/love,shrug.vc/drops' && words.every((card) => { const line = wordless.find((one) => one.key === card.key); return card.from?.says === line.from && card.from.to === `https://${line.from}` && card.from.tab === '_blank' && /noopener/.test(card.from.rel) && card.from.named === `From ${line.from}` && card.links[0] === `https://${line.from}` }) && words.filter((card) => card.from.says === 'shrug.vc/drops').length === 14 && words.filter((card) => card.from.says === 'eightsleep.vip/love').length === 5 && !/\.png/.test(words.map((card) => `${card.says} ${card.from.says}`).join(' ')), JSON.stringify(fromWhere))
  check('one that answers another has what it answers over it, with who said that', wordless.filter((line) => line.re).length === 3 && wordless.filter((line) => line.re).every((line) => { const one = words.find((card) => card.key === line.key); return one.re && one.re.by === line.re.by && one.re.says === line.re.text && one.re.over }) && words.filter((card) => card.re).length === 3, JSON.stringify(words.filter((card) => card.re).map((card) => card.re.by)))
  await p.evaluate(() => { window.__opened = [] })
  await p.locator(`${W} #mr-posts .mr-post[data-said] .mr-words`).first().scrollIntoViewIfNeeded()
  await p.locator(`${W} #mr-posts .mr-post[data-said] .mr-row:not(.mr-row--above) .mr-words`).first().click({ position: { x: 4, y: 4 } })
  const nowhere = await p.evaluate(() => window.__opened.splice(0))
  check('a press on one opens nothing: it is not on X to be opened', nowhere.length === 0, JSON.stringify(nowhere))

  // (a company chosen narrows this tab as it does the other, in the kept order; the brands' headings stand down, for the head says whose these are)
  await row('Eight Sleep').click()
  await p.waitForTimeout(300)
  secs = await sections()
  const eight = { keys: secs.flatMap((part) => part.keys), names: secs.map((part) => part.name).filter(Boolean), head: await head(), tab: await p.evaluate((W) => document.querySelector(`${W} .mr-tabs [aria-selected="true"]`).textContent.trim(), W) }
  check('a company chosen narrows Portfolio as it does For You, and stays on Portfolio: Eight Sleep is its posts from both conversations, in the kept order, under one head that names it', eight.tab === 'Portfolio' && eight.keys.join() === about('Eight Sleep').join() && eight.keys.length === 10 && eight.names.length === 0 && eight.head?.name === 'Eight Sleep' && eight.head.n === '10 posts' && (await current()) === 'Eight Sleep', JSON.stringify({ ...eight, keys: eight.keys.length }))
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'For You' }).click()
  await p.waitForTimeout(300)
  check('and the other tab is narrowed to the same company: the choice is the window’s, not a tab’s', (await keys()).join() === about('Eight Sleep').join() && (await current()) === 'Eight Sleep' && (await head())?.name === 'Eight Sleep')
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'Portfolio' }).click()
  await row('').click()
  await p.waitForTimeout(300)

  /** Draws whatever is showing to its foot and back, a screen at a time, so that every picture in it has been asked for; says how many there are and which did not come. */
  const pictures = () =>
    p.locator(`${W} .mr`).evaluate(async (el) => {
      for (let y = 0; y < el.scrollHeight; y += Math.max(200, el.clientHeight - 80)) { el.scrollTop = y; await new Promise((done) => setTimeout(done, 60)) }
      const all = [...el.querySelectorAll('#mr-posts img')]
      await Promise.all(all.map((img) => img.complete || new Promise((done) => { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); setTimeout(done, 10000) })))
      el.scrollTop = 0
      return { n: all.length, missing: all.filter((img) => !(img.complete && img.naturalWidth > 0)).map((img) => img.getAttribute('src')) }
    })
  const pics = await pictures()
  check('every picture in Portfolio loads: who said it, what they showed, a video’s still, an article’s cover, a brand’s logo, and those of a post inside another', pics.n >= ALL.length * 2 && pics.missing.length === 0, JSON.stringify({ n: pics.n, missing: pics.missing.slice(0, 6) }))

  // ---- the field searches whichever tab is showing
  const atoms = ALL.filter((thing) => said(thing).includes('shoe')).map(keyOf)
  await p.locator(`${W} .mr-search input`).fill('Shoe')
  await p.waitForTimeout(300)
  secs = await sections()
  check('the field in the bar searches whichever is showing: in Portfolio, what is found is still in the kept order and under its brand, and words with no post behind them are found by what they say', atoms.length >= 3 && atoms.length < ALL.length && secs.flatMap((part) => part.keys).join() === atoms.join() && atoms.some((key) => key.startsWith('said-')) && secs.some((part) => part.name === 'Atoms'), `${secs.flatMap((part) => part.keys).length} of ${atoms.length}`)
  await p.locator(`${W} .mr-search button[aria-label="Clear"]`).click()
  await p.waitForTimeout(300)
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'For You' }).click()
  await p.waitForTimeout(300)
  check('and For You is as it was left: everything, under All', (await keys()).join() === KEYS.join() && (await current()) === 'All', `${(await keys()).length}`)
  const word = 'tetris'
  const found = ALL.filter((thing) => said(thing).includes(word)).map(keyOf)
  await p.locator(`${W} .mr-search input`).fill('Tetris')
  await p.waitForTimeout(300)
  check('in For You it searches what is said and who said it', found.length >= 2 && found.length < ALL.length && (await keys()).join() === found.join(), `${(await keys()).length} of ${found.length}`)
  const firm = COMPANIES.find((company) => company.posts >= 3 && company.posts <= 8)
  const ofFirm = ALL.filter((thing) => said(thing).includes(firm.name.toLowerCase())).map(keyOf)
  await p.locator(`${W} .mr-search input`).fill(firm.name)
  await p.waitForTimeout(300)
  check('…and which company a post is about: a company’s name finds every post about it, whether or not the post names it', about(firm.name).every((key) => ofFirm.includes(key)) && (await keys()).join() === ofFirm.join(), `${firm.name}: ${(await keys()).length} of ${ofFirm.length}`)
  // (a word that is said of more than one company, and a company that has it in some of its posts and not all)
  const both = ['space', 'team', 'first', 'game']
    .flatMap((w) => COMPANIES.map((company) => ({ w, name: company.name, every: ALL.filter((thing) => said(thing).includes(w)).map(keyOf) })))
    .map((one) => ({ ...one, within: one.every.filter((key) => about(one.name).includes(key)) }))
    .find((one) => one.within.length > 0 && one.within.length < one.every.length && one.within.length < about(one.name).length)
  await p.locator(`${W} .mr-search input`).fill(both?.w ?? '')
  await row(both?.name ?? '').click()
  await p.waitForTimeout(300)
  check('with a company chosen, it searches that company’s posts and no other’s', !!both && (await keys()).join() === both.within.join(), JSON.stringify({ word: both?.w, company: both?.name, shown: (await keys()).length, of: both?.within.length, everywhere: both?.every.length }))
  await row('').click()
  await p.locator(`${W} .mr-search input`).fill('nothing says this')
  await p.waitForTimeout(300)
  const none = await p.evaluate((W) => ({ posts: document.querySelectorAll(`${W} .mr-post`).length, says: document.querySelector(`${W} .mr-none`)?.textContent ?? null }), W)
  check('a search that finds nothing says so', none.posts === 0 && /^No results for “nothing says this”/.test(none.says ?? ''), JSON.stringify(none))
  await p.locator(`${W} .mr-search button[aria-label="Clear"]`).click()
  await p.waitForTimeout(300)
  check('and cleared, they are all back', (await feed()).length === ALL.length)

  // ---- beside the posts
  const side = await p.evaluate((W) => { const w = document.querySelector(W); const s = w.querySelector('.mr-side'); const box = s.getBoundingClientRect(); const feed = w.querySelector('.mr-feed').getBoundingClientRect(); return { beside: box.left >= feed.right, heads: [...s.querySelectorAll('.mr-box h2')].map((h) => h.textContent.trim()), about: s.querySelector('.mr-about p')?.textContent ?? null, ways: [...s.querySelectorAll('.mr-ways a')].map((a) => `${a.textContent.trim()}>${a.href}>${a.target}`), logos: [...s.querySelectorAll('.mr-trends button')].map((b) => { const logo = b.querySelector('.logo, .mr-trends__all'); const img = logo?.querySelector('img'); const r = logo?.getBoundingClientRect(); return { name: b.dataset.company, src: img?.getAttribute('src') ?? null, letter: logo?.hasAttribute('data-empty') ? logo.textContent.trim() : null, shrug: !!logo?.querySelector('svg circle'), drawn: !!img && img.complete && img.naturalWidth > 0, size: r ? Math.round(r.width) : 0, before: !!r && r.right <= b.querySelector('b').getBoundingClientRect().left, round: logo ? getComputedStyle(logo).borderRadius : null } }), faceSize: Math.round(s.querySelector('.mr-voices img, .mr-voices .mr-face')?.getBoundingClientRect().width ?? 0), mark: { disc: !!s.querySelector('.mr-about__mark svg circle'), x: [...s.querySelectorAll('.mr-about__mark svg path')].some((path) => (path.getAttribute('d') ?? '').startsWith('M18.244 2.25')), wide: Math.round(s.querySelector('.mr-about__mark svg')?.getBoundingClientRect().width ?? 0) }, voices: [...s.querySelectorAll('.mr-voices a')].map((a) => `${a.href}>${a.target}`), voicesSay: [...s.querySelectorAll('.mr-voices a')].map((a) => a.getAttribute('aria-label') ?? ''), faces: [...s.querySelectorAll('.mr-voices img')].every((img) => img.complete && img.naturalWidth > 0), } }, W)
  check('beside them are three boxes: what this is, the companies, and who is talking', side.beside && side.heads.join(' | ') === 'Hall of Fame | Companies | Who’s talking', JSON.stringify({ beside: side.beside, heads: side.heads }))
  // (Dom, 2 Dec: "Remove the first sentence in the subtitle below 'Hall of Fame' replace with. Welcome to the Hall of
  // Fame, celebrating the companies and founders Shrug has backed." The first said how many posts there were)
  check('the first welcomes them and says what this is, in two sentences, with the way to Shrug on X', side.about === 'Welcome to the Hall of Fame, celebrating the companies and founders Shrug has backed. A post opens on X, where its replies are.' && side.ways.join(' | ') === 'Follow Shrug on X>https://x.com/ShrugCap>_blank', JSON.stringify({ about: side.about, ways: side.ways }))
  // (Dom, 2 Dec: “Change this to Shrug logo instead of X one”, and “Add logos here to match with ‘who’s talking’”)
  check('the first box is under Shrug’s own mark, its wordmark on a black disc, where X’s mark stood', side.mark.disc && !side.mark.x && side.mark.wide === 56, JSON.stringify(side.mark))
  // (the brands are companies in the list like any other, with the portfolio's logo where it has one. Feastables
  // is not in the portfolio, so it has what the portfolio gives a company with no logo: its letter on a disc)
  const logoOf = Object.fromEntries(side.logos.map((logo) => [logo.name, logo]))
  await p.locator(L).evaluate(async (ul) => { for (const img of ul.querySelectorAll('img')) { img.loading = 'eager'; if (!img.complete) await new Promise((done) => { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); setTimeout(done, 8000) }) } })
  const logosDrawn = await p.evaluate((L) => [...document.querySelectorAll(`${L} img`)].filter((img) => !(img.complete && img.naturalWidth > 0)).map((img) => img.getAttribute('src')), L)
  check('each company has its logo before its name, drawn, a disc the size a face is under “Who’s talking”: the portfolio’s own for it, W’s being W Labs’ and Atoms’ the shoemaker’s; All is under Shrug’s mark; and Feastables, which the portfolio does not list, has its letter', side.logos.length === COMPANIES.length + 1 && side.logos.every((logo) => logo.before && logo.round === '50%' && logo.size === 40) && side.faceSize === 40 && logoOf[''].shrug && COMPANIES.filter((company) => company.name !== 'Feastables').every((company) => /^\/logos\/[a-z0-9-]+\.webp$/.test(logoOf[company.name].src ?? '')) && logosDrawn.length === 0 && logoOf.W.src === '/logos/w-labs.webp' && logoOf.Atoms.src === '/logos/atoms.webp' && logoOf.Feastables.src === null && logoOf.Feastables.letter === 'F', JSON.stringify({ missing: logosDrawn, w: logoOf.W, feastables: logoOf.Feastables }))
  check('Who’s talking is the five people whose posts here were liked most, each with their picture, a link to them on X, read as their name and handle, on X, opening a new tab', side.voices.join() === VOICES.slice(0, 5).map((voice) => `https://x.com/${voice.handle}>_blank`).join() && side.faces && side.voicesSay.join('|') === VOICES.slice(0, 5).map((voice) => `${POSTS.find((post) => post.by.handle === voice.handle).by.name}, @${voice.handle}, on X (opens in a new tab)`).join('|'), JSON.stringify({ voices: side.voices, says: side.voicesSay }))
  // (the column's foot, its last name under Who's talking, is brought into sight by the window's one scroll)
  const last = p.locator(`${W} .mr-voices a`).last()
  await last.scrollIntoViewIfNeeded()
  await p.waitForTimeout(300)
  const reachedLast = await last.evaluate((el) => { const r = el.getBoundingClientRect(); const w = el.closest('.wf').querySelector('.mrwin__body').getBoundingClientRect(); return r.top >= w.top - 1 && r.bottom <= w.bottom + 1 })
  check('the column’s foot, its last name, is brought into sight by the window’s scroll', reachedLast)
  await p.locator(`${W} .mr`).evaluate((el) => (el.scrollTop = 0))

  // ---- from the keyboard
  // (the list is the way to narrow the posts, so it comes before them: nobody goes through every post to reach
  // it. It is one stop, on the row that is chosen; the arrows go along it, and Return or the space bar chooses)
  await p.locator(`${W} .mr-search input`).focus()
  const where = () => p.evaluate(() => { const el = document.activeElement; return `${el.closest('.mr-trends') ? 'company' : el.closest('.mr-voices') ? 'voice' : el.closest('.mr-tabs') ? 'tab' : el.closest('.mr-head') ? 'head' : el.closest('.mr-post') ? 'post' : el.closest('.mr-about') ? 'about' : el.tagName.toLowerCase()}:${(el.dataset.company ?? el.textContent.trim()).slice(0, 20)}` })
  const keyed = []
  for (let i = 0; i < 2; i++) { await p.keyboard.press('Tab'); keyed.push(await where()) }
  check('Tab goes on from the field to the way to Shrug on X, and then into the Companies list, on the row that is chosen', keyed.join(' | ') === 'about:Follow Shrug on X | company:', keyed.join(' | '))
  await p.keyboard.press('ArrowDown'); const down1 = await where()
  await p.keyboard.press('ArrowDown'); const down2 = await where()
  await p.keyboard.press('ArrowUp'); const up = await where()
  const untouched = (await current()) === 'All' && (await keys()).length === ALL.length
  check('the arrows go along the list a row at a time, and choose nothing by passing', down1 === `company:${COMPANIES[0].name}` && down2 === `company:${COMPANIES[1].name}` && up === `company:${COMPANIES[0].name}` && untouched, [down1, down2, up, untouched].join(' | '))
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(300)
  const byReturn = { on: await current(), keys: (await keys()).join() === about(COMPANIES[1].name).join(), head: (await head())?.name, held: await where(), ring: await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle) }
  check('Return on a row chooses it: the posts are that company’s, it is the list’s current row and named over the posts, and the keyboard stays on it with its ring showing', byReturn.on === COMPANIES[1].name && byReturn.keys && byReturn.head === COMPANIES[1].name && byReturn.held === `company:${COMPANIES[1].name}` && byReturn.ring === 'solid', JSON.stringify(byReturn))
  await p.keyboard.press('End')
  await p.waitForTimeout(300)
  const far = await p.evaluate((W) => { const el = document.activeElement; const r = el.getBoundingClientRect(); const b = document.querySelector(`${W} .mrwin__body`).getBoundingClientRect(); return { on: el.dataset.company, seen: r.top >= b.top - 1 && r.bottom <= b.bottom + 1 } }, W)
  await p.keyboard.press('Space')
  await p.waitForTimeout(300)
  const lastFirm = COMPANIES[COMPANIES.length - 1].name
  check('End goes to the last row, which the window’s scroll brings into sight, and the space bar chooses it', far.on === lastFirm && far.seen && (await keys()).join() === about(lastFirm).join() && (await current()) === lastFirm, JSON.stringify(far))
  await p.keyboard.press('Space')
  await p.waitForTimeout(300)
  const toggled = { on: await current(), all: (await keys()).length === ALL.length }
  await p.keyboard.press('Space')
  await p.waitForTimeout(300)
  await p.keyboard.press('Home')
  const home = await where()
  await p.keyboard.press('Enter')
  await p.waitForTimeout(300)
  check('pressed again from the keyboard the chosen row gives way to All; and Home goes to All, which Return chooses', toggled.on === 'All' && toggled.all && home === 'company:' && (await current()) === 'All' && (await keys()).join() === KEYS.join(), JSON.stringify({ toggled, home }))
  // (the list is one stop: from the chosen row, Tab goes on to who is talking, and then to the tabs)
  await row(COMPANIES[1].name).focus()
  await p.keyboard.press('Enter')
  await p.waitForTimeout(300)
  const on = []
  for (let i = 0; i < 9; i++) { await p.keyboard.press('Tab'); on.push(await where()) }
  const firstOf = ALL.find((thing) => thing.about === COMPANIES[1].name)
  check('Tab goes on from the list, as one stop, through who is talking to the tabs, then to the way back in the posts’ head, and into the first post showing', on.slice(0, 5).every((stop) => stop.startsWith('voice:')) && on.slice(5, 8).join(' | ') === 'tab:For You | tab:Portfolio | head:' && on[8].startsWith('post:') && (await p.evaluate(() => document.activeElement.closest('.mr-post')?.dataset.post ?? document.activeElement.closest('.mr-post')?.dataset.said)) === keyOf(firstOf), on.join(' | '))
  await p.locator(`${W} .mr-head__back`).focus()
  await p.keyboard.press('Enter')
  await p.waitForTimeout(300)
  check('Return on the way back in the posts’ head brings everyone’s back', (await current()) === 'All' && (await keys()).length === ALL.length && (await head()) === null)
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'Portfolio' }).focus()
  await p.keyboard.press('Enter')
  await p.waitForTimeout(300)
  check('Return on a tab turns to it', (await p.evaluate((W) => document.querySelector(`${W} .mr-tabs [aria-selected="true"]`).textContent.trim(), W)) === 'Portfolio' && (await sections()).length === PARTS.length)

  // ---- nothing wrong
  const axe = async () => p.evaluate(async (W) => { const r = await window.axe.run(document.querySelector(W), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`) }, W)
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') }).catch(() => p.addScriptTag({ path: path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js') }))
  const scanPortfolio = await axe()
  check('axe finds nothing wrong with the window on Portfolio', scanPortfolio.length === 0, scanPortfolio.join(' | '))
  await row('Atoms').click()
  await p.waitForTimeout(300)
  const scanChosen = await axe()
  check('nor with a company chosen: the lit row, the head over the posts, and words that have no post behind them', scanChosen.length === 0, scanChosen.join(' | '))
  await row('').click()
  await p.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'For You' }).click()
  await p.waitForTimeout(300)
  const scan = await axe()
  check('nor on For You', scan.length === 0, scan.join(' | '))
  check('nothing went wrong', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- left to itself, For You is in an order of its own each visit; Portfolio is in the kept one
  // ("Keep For You as a randomised view of all of them": Dom, 30 Nov)
  const visit = async () => {
    const t = await A.open(browser, { device: 'desktop', base: BASE, query: 'empty&open=halloffame' })
    await t.page.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 })
    await t.page.waitForTimeout(600)
    const showing = () => t.page.evaluate((W) => [...document.querySelectorAll(`${W} #mr-posts .mr-post`)].map((post) => post.dataset.post ?? post.dataset.said), W)
    const order = await showing()
    // (and a company chosen is still only that company's, whatever order they are in)
    await t.page.locator(`${L} button[data-company="${COMPANIES[1].name}"]`).click()
    await t.page.waitForTimeout(300)
    const some = await showing()
    await t.page.locator(`${L} button[data-company=""]`).click()
    await t.page.locator(`${W} .mr-tabs [role=tab]`, { hasText: 'Portfolio' }).click()
    await t.page.waitForTimeout(400)
    const kept = await showing()
    await t.ctx.close()
    return { order, some, kept }
  }
  const once = await visit()
  const again = await visit()
  const sorted = (list) => [...list].sort().join()
  check('on a desk not asked to keep still, For You is still everything, once each, and not in the kept order', sorted(once.order) === sorted(KEYS) && once.order.length === KEYS.length && once.order.join() !== KEYS.join() && sorted(again.order) === sorted(KEYS) && again.order.join() !== KEYS.join(), JSON.stringify({ once: once.order.slice(0, 4), kept: KEYS.slice(0, 4) }))
  check('…and in another order the next visit', once.order.join() !== again.order.join(), JSON.stringify({ once: once.order.slice(0, 4), again: again.order.slice(0, 4) }))
  check('…and a company chosen has that company’s posts and no other, in whatever order', sorted(once.some) === sorted(about(COMPANIES[1].name)) && sorted(again.some) === sorted(about(COMPANIES[1].name)), `${once.some.length} and ${again.some.length} of ${COMPANIES[1].posts}`)
  check('while Portfolio is in the kept order every visit: it is not shuffled', once.kept.join() === KEYS.join() && again.kept.join() === KEYS.join(), JSON.stringify({ once: once.kept.slice(0, 3), again: again.kept.slice(0, 3) }))

  // ---- a link to one of the two conversations that were in Messages opens what they became
  // (`?open=chat&at=portfolio` and `&at=creators` named them. They are this window's Portfolio tab now)
  for (const was of ['portfolio', 'creators']) {
    t = await A.open(browser, { device: 'desktop', base: BASE, query: `still&open=chat&at=${was}` })
    p = t.page
    await p.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 }).catch(() => {})
    await p.waitForTimeout(900)
    const led = await p.evaluate((W) => ({ front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, tab: document.querySelector(`${W} .mr-tabs [aria-selected="true"]`)?.textContent.trim() ?? null, first: document.querySelector(`${W} #mr-posts .mr-post`)?.dataset.post ?? null, messages: !!document.querySelector('.wf[data-app="messages"][data-open]'), address: location.search }), W)
    check(`a link that still names the conversation that was “${was === 'portfolio' ? 'Portfolio' : 'Creator Brands'}” (?open=chat&at=${was}) opens Hall of Fame in front, on Portfolio, where its posts are; and the address says Hall of Fame from then on`, led.front === 'halloffame' && led.tab === 'Portfolio' && led.first === KEYS[0] && /open=hall-of-fame/.test(led.address) && !/at=/.test(led.address) && A.realErrors(t.errors).length === 0, JSON.stringify(led))
    await t.ctx.close()
  }

  // ---- a narrow window has the posts alone, and the companies behind a button in their head
  t = await A.open(browser, { device: { w: 1100, h: 720, dpr: 1 }, base: BASE, query: 'still&empty&open=halloffame' })
  p = t.page
  await p.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 })
  await p.waitForTimeout(900)
  const narrow = await p.evaluate((W) => { const w = document.querySelector(W); const feed = w.querySelector('.mr-feed').getBoundingClientRect(); const win = w.getBoundingClientRect(); const h = w.querySelector('.mr-head'); const list = h.querySelector('.mr-head__list'); return { side: getComputedStyle(w.querySelector('.mr-side')).display, win: Math.round(win.width), feed: Math.round(feed.width), middle: Math.abs(feed.left + feed.width / 2 - (win.left + win.width / 2)) < 12, over: w.querySelector('.mr').scrollWidth > w.querySelector('.mr').clientWidth, pills: w.querySelectorAll('.mr-chips').length, head: getComputedStyle(h).display !== 'none' ? `${h.querySelector('.mr-head__who b').textContent} / ${h.querySelector('.mr-head__who span').textContent}` : null, back: !!h.querySelector('.mr-head__back'), list: getComputedStyle(list).display !== 'none' ? `${list.textContent.trim()}:${list.getAttribute('aria-expanded')}` : null, posts: w.querySelectorAll('#mr-posts .mr-post').length } }, W)
  check('in a window too narrow for both, the posts are alone in its middle with their tabs over them, and nothing runs off its side', narrow.side === 'none' && narrow.feed <= 600 && narrow.middle && !narrow.over && narrow.pills === 0 && narrow.posts === ALL.length, JSON.stringify(narrow))
  check('there the head over the posts is always there: it says these are all companies’ and how many, and has the way to the companies at its end', narrow.head === `All companies / ${posts(ALL.length)}` && !narrow.back && narrow.list === 'Companies:false', JSON.stringify({ head: narrow.head, back: narrow.back, list: narrow.list }))
  await p.locator(`${W} .mr-head__list`).click()
  await p.waitForTimeout(400)
  const picking = await p.evaluate((W) => { const w = document.querySelector(W); const pick = w.querySelector('.mr-pick'); return { open: w.querySelector('.mr-head__list').getAttribute('aria-expanded'), rows: [...(pick?.querySelectorAll('button') ?? [])].map((b) => `${b.querySelector('b').textContent}${b.getAttribute('aria-current') === 'true' ? '*' : ''}`), posts: getComputedStyle(w.querySelector('.mr-things')).display, inColumn: pick ? pick.getBoundingClientRect().left >= w.querySelector('.mr-feed').getBoundingClientRect().left - 1 && pick.getBoundingClientRect().right <= w.querySelector('.mr-feed').getBoundingClientRect().right + 1 : false } }, W)
  check('its button puts the whole list where the posts are: All, which is the one chosen, and every company', picking.open === 'true' && picking.rows.join(' | ') === ['All*', ...COMPANIES.map((company) => company.name)].join(' | ') && picking.posts === 'none' && picking.inColumn, JSON.stringify({ ...picking, rows: picking.rows.length }))
  await p.locator(`${W} .mr-pick button[data-company="Opal"]`).click()
  await p.waitForTimeout(400)
  const picked = await p.evaluate((W) => { const w = document.querySelector(W); const h = w.querySelector('.mr-head'); return { list: w.querySelectorAll('.mr-pick').length, open: h.querySelector('.mr-head__list').getAttribute('aria-expanded'), head: `${h.querySelector('.mr-head__who b').textContent} / ${h.querySelector('.mr-head__who span').textContent}`, back: h.querySelector('.mr-head__back')?.getAttribute('aria-label') ?? null, keys: [...w.querySelectorAll('#mr-posts .mr-post')].map((post) => post.dataset.post ?? post.dataset.said), posts: getComputedStyle(w.querySelector('.mr-things')).display } }, W)
  check('a company chosen from it brings its posts back, named over them with the way back to everyone’s', picked.list === 0 && picked.open === 'false' && picked.head === `Opal / ${posts(about('Opal').length)}` && picked.back === 'All companies' && picked.keys.join() === about('Opal').join() && picked.posts !== 'none', JSON.stringify({ ...picked, keys: picked.keys.length }))
  await p.locator(`${W} .mr-head__back`).click()
  await p.waitForTimeout(300)
  check('and that way back brings everything back', (await p.evaluate((W) => document.querySelectorAll(`${W} #mr-posts .mr-post`).length, W)) === ALL.length)
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') }).catch(() => p.addScriptTag({ path: path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js') }))
  await p.locator(`${W} .mr-head__list`).click()
  await p.waitForTimeout(300)
  const scanNarrow = await p.evaluate(async (W) => { const r = await window.axe.run(document.querySelector(W), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`) }, W)
  check('axe finds nothing wrong with the narrow window, its list showing', scanNarrow.length === 0, scanNarrow.join(' | '))
  check('nothing went wrong (a narrow window)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- in either appearance of the desk, the chosen row's tick is white on the page's black; and at the window's
  // smallest height the column beside can still be read to its foot, by the wheel and by the keyboard
  for (const appearance of ['dark', 'light']) {
    t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
    p = t.page
    await t.ctx.addInitScript((look) => localStorage.setItem('shrug:appearance.v1', look), appearance)
    await p.goto(`${BASE}?still&empty&open=halloffame`, { waitUntil: 'load', timeout: 90000 })
    await p.waitForSelector(`${W}[data-open] .mr-post`, { timeout: 20000 })
    await p.waitForTimeout(900)
    await p.locator(`${L} button[data-company="Opal"]`).click()
    await p.mouse.move(0, 0)
    await p.waitForTimeout(400)
    const tick = await p.evaluate((L) => { const on = document.querySelector(`${L} button[aria-current="true"]`); return { theme: document.querySelector('.os')?.dataset.theme ?? null, on: on.dataset.company, ground: getComputedStyle(on).backgroundColor, page: getComputedStyle(on.closest('.mrwin')).backgroundColor, tick: getComputedStyle(on.querySelector('svg.mr-trends__on')).color } }, L)
    check(`in the desk’s ${appearance} appearance the chosen company has a white tick and no ground of its own, on the page’s black`, tick.theme === appearance && tick.on === 'Opal' && tick.ground === 'rgba(0, 0, 0, 0)' && tick.page === 'rgb(0, 0, 0)' && tick.tick === 'rgb(231, 233, 234)', JSON.stringify(tick))
    if (appearance === 'light') {
      // (its bottom edge drawn up as far as it goes: the window is as short as it can be made)
      const grip = await p.locator(`${W} .wf__grip[data-edge="s"]`).boundingBox()
      await p.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
      await p.mouse.down()
      await p.mouse.move(grip.x + grip.width / 2, grip.y - 900, { steps: 12 })
      await p.mouse.up()
      await p.waitForTimeout(500)
      const small = await p.evaluate((W) => { const w = document.querySelector(W); const body = w.querySelector('.mrwin__body').getBoundingClientRect(); return { h: Math.round(w.getBoundingClientRect().height), body: Math.round(body.height), side: getComputedStyle(w.querySelector('.mr-side')).display } }, W)
      const foot = await p.evaluate(async (W) => { const mr = document.querySelector(`${W} .mr`); mr.scrollTop = mr.scrollHeight; await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); const body = document.querySelector(`${W} .mrwin__body`).getBoundingClientRect(); const last = document.querySelector(`${W} .mr-voices li:last-child a`).getBoundingClientRect(); return last.top >= body.top - 1 && last.bottom <= body.bottom + 1 }, W)
      await p.locator(`${W} .mr`).evaluate((el) => (el.scrollTop = 0))
      await p.locator(`${W} .mr-search input`).focus()
      const stops = []
      for (let i = 0; i < 9; i++) {
        await p.keyboard.press('Tab')
        stops.push(await p.evaluate((W) => { const el = document.activeElement; const r = el.getBoundingClientRect(); const body = document.querySelector(`${W} .mrwin__body`).getBoundingClientRect(); return `${el.closest('.mr-trends') ? 'company' : el.closest('.mr-voices') ? 'voice' : el.closest('.mr-about') ? 'about' : el.closest('.mr-tabs') ? 'tab' : 'other'}:${r.top >= body.top - 1 && r.bottom <= body.bottom + 1 ? 'seen' : 'unseen'}` }, W))
      }
      check('at the window’s smallest height, with the column beside showing, its foot is brought into sight by the window’s scroll, and the keyboard going through it finds each stop in sight', small.h <= 440 && small.side !== 'none' && foot && stops.slice(0, 7).join() === ['about', 'company', 'voice', 'voice', 'voice', 'voice', 'voice'].map((k) => `${k}:seen`).join() && stops[7] === 'tab:seen', JSON.stringify({ small, foot, stops }))
    }
    check(`nothing went wrong (${appearance})`, A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
    await t.ctx.close()
  }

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
  check('and its button puts the desk back to today with Hall of Fame open on its posts', today.era === null && today.posts === ALL.length, JSON.stringify(today))
  await t.ctx.close()
  // (a link to a conversation that is posts here now is, in that year, a link to Messages and no more)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&era=2002&open=chat&at=portfolio' })
  p = t.page
  await p.waitForSelector('.wf[data-app="messages"][data-open]', { timeout: 20000 })
  await p.waitForTimeout(900)
  const thenLink = await p.evaluate((W) => ({ front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, hall: !!document.querySelector(`${W}[data-open]`) }), W)
  check('in 2002 a link that names one of those conversations opens Messages, and no Hall of Fame', thenLink.front === 'messages' && !thenLink.hall, JSON.stringify(thenLink))
  await t.ctx.close()

  // ---- and a phone has its own (Dom, 3 Dec: "Add… Hall of Fame… on the second page"): the address opens the
  // phone's Hall of Fame, which is the phone's own screens and none of this window (phone-more.cjs looks inside it)
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'still&open=halloffame' })
  p = t.page
  await p.waitForSelector('.sb-slot[data-front] .ios-screen', { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(600)
  const phone = await p.evaluate(() => ({ front: document.querySelector('.sb-slot[data-front]')?.getAttribute('data-app') ?? null, window: !!document.querySelector('.mr, .mrwin, .hfwin'), posts: document.querySelectorAll('.sb-slot[data-front] .hfi .mr-post').length }))
  check('on a phone the address opens Hall of Fame, the phone’s own app, with its posts, and nothing of the desk’s window', phone.front === 'halloffame' && !phone.window && phone.posts > 0, JSON.stringify(phone))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
