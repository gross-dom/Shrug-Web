// The three apps the phone had none of until Dom's page of 3 Dec ("Add ModRetro, Hall of Fame, YouTube, Mail, Contacts
// on the second page"), each the iPhone app it corresponds to, as a phone in the hand (touch, 393x760): ModRetro, a
// store as the phone's stores are; YouTube, its list and its player; Hall of Fame, X for iPhone. What each holds is
// read here as the app reads it, so that nothing below is a name or a number typed in. Each app's screens are
// looked at with axe as phone-axe.cjs looks at the phone's others.
//   node phone-more.cjs [base url] [only: modretro|youtube|halloffame]
const path = require('path')
const fs = require('fs')
const A = require('./lib.cjs')
const base = process.argv[2] || A.BASE
const only = process.argv[3]
const AXE = (() => {
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', 'axe', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()
const data = (file) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'data', file), 'utf8'))

let failed = 0
const say = (ok, what, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  const open = async (query, opts = {}) => {
    const t = await A.open(browser, { device: { w: 393, h: 760, touch: true }, base, query, ...opts })
    const { page } = t
    await page.waitForSelector('.sb-slot[data-front] .ios-page[data-pos="top"] .ios-screen', { timeout: 20000 })
    await page.waitForTimeout(900)
    const top = page.locator('.sb-slot[data-front] .ios-page[data-pos="top"]')
    const st = () => page.evaluate(() => ({ app: history.state?.shrug?.app ?? null, stack: history.state?.shrug?.app ? history.state.shrug.stacks[history.state.shrug.app] : [], url: location.search }))
    const title = () => top.evaluate((el) => (el.querySelector('.ios-large') ?? el.querySelector('.ios-bar__heading'))?.textContent.trim() ?? null).catch(() => null)
    const tap = async (locator) => {
      await locator.scrollIntoViewIfNeeded()
      const b = await locator.boundingBox()
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
      await page.waitForTimeout(1100)
    }
    /** axe over the phone's screen, as phone-axe.cjs runs it: what it finds, as `rule: where` lines. */
    const axe = async () => {
      if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: AXE })
      return page.evaluate(async () => {
        const r = await window.axe.run(document.querySelector('.ph'), { resultTypes: ['violations'], rules: { region: { enabled: false }, 'page-has-heading-one': { enabled: false }, 'landmark-one-main': { enabled: false } } })
        return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(' / ')}`)
      })
    }
    /** What on the screen on top is smaller than a finger (44 points). */
    const small = async () => (await A.targets(page)).filter((s) => !/ios-bar|sb-|ios-foot__edge/.test(s.sel))
    return { ...t, top, st, title, tap, axe, small }
  }
  const run = async (name, fn) => {
    if (only && only !== name) return
    try {
      await fn()
    } catch (e) {
      say(false, `${name}: the walk-through stopped`, e.message.split('\n')[0].slice(0, 200))
    }
  }

  // ---- ModRetro: a store as the phone's stores are ----
  await run('modretro', async () => {
    const WARES = data('modretro-shop.json')
    const kindOf = (ware) => (ware.kind === 'Chromatic' || ware.kind === 'M64' ? 'Console' : ware.kind)
    const t = await open('still&open=modretro')
    const { page, top, st, title, tap, axe, small, errors } = t
    let s = await st()
    say(s.app === 'modretro' && s.stack.length === 0 && (await title()) === 'Chromatic', 'an address that names ModRetro opens it on a phone, on its shelf, under its name as a large title', JSON.stringify({ ...s, title: await title() }))
    await page.waitForFunction(() => document.querySelectorAll('.sb-slot[data-front] .ios-page[data-pos="top"] .st-card').length > 6, null, { timeout: 15000 }).catch(() => {})
    const cards = await top.locator('.st-card').evaluateAll((els) => els.map((el) => ({ name: el.querySelector('.st-card__name')?.textContent, under: el.querySelector('.st-card__under')?.textContent ?? null, price: !!el.querySelector('.st-card__price'), pic: el.querySelector('.st-card__pic img')?.getAttribute('src') ?? null, tag: el.tagName })))
    const theirs = cards.filter((c) => c.under !== 'Book · From Shrug')
    say(cards.length === WARES.length + 1 && cards[6]?.name === 'Chromatic' && cards[6]?.under === 'Book · From Shrug', 'the shelf has every thing the desk’s has, and Shrug’s book about the Chromatic is the seventh, as on the desk', cards.map((c) => c.name).join(', '))
    say(theirs.every((c, i) => c.name === WARES[i].name && c.under === `${kindOf(WARES[i])} · From ModRetro` && c.pic === WARES[i].picture), 'each of ModRetro’s is a card with its own picture, its name as ModRetro has it, and what kind of thing it is, in the desk’s order', JSON.stringify(theirs.filter((c, i) => !(c.name === WARES[i].name && c.pic === WARES[i].picture)).slice(0, 2)))
    say(cards.every((c) => !c.price && c.tag === 'BUTTON'), 'no card says a price, and the whole card is the way in', JSON.stringify(cards.filter((c) => c.price || c.tag !== 'BUTTON').map((c) => c.name)))
    const more = await top.locator('.mdi-more .ios-cell').evaluateAll((els) => els.map((el) => `${el.tagName} ${el.textContent.trim()} ${el.getAttribute('href') ?? ''} ${el.getAttribute('target') ?? ''}`.trim()))
    say(more.length === 2 && more[0] === 'A Everything else is at modretro.com https://modretro.com _blank' && more[1] === 'BUTTON Visit in the Hall of Fame', 'under the shelf, the rest of ModRetro’s shop (in a tab of its own) and the way to what people say of it in Hall of Fame', more.join(' | '))
    say((await small()).length === 0, 'everything on the shelf to press is a finger’s size', JSON.stringify(await small()))
    const shelfAxe = await axe()
    say(shelfAxe.length === 0, 'axe finds nothing wrong on the shelf', shelfAxe.join(' | '))
    await page.screenshot({ path: path.join(A.OUT, 'more-modretro.png') })

    // A thing of ModRetro's: its own screen, and the one small button out to ModRetro's page
    const m64 = WARES.find((w) => w.handle === 'm64')
    await tap(top.locator('.st-card', { hasText: m64.name }).first())
    s = await st()
    const page1 = await top.evaluate((el) => {
      const go = el.querySelector('.mdi-go__button')
      const r = go?.getBoundingClientRect()
      return { sub: el.querySelector('.ios-large-sub')?.textContent, words: el.querySelector('.pd-words')?.textContent ?? null, pic: el.querySelector('.mdi-pic img')?.getAttribute('src'), alt: el.querySelector('.mdi-pic img')?.getAttribute('alt'), go: go ? { text: go.textContent, href: go.getAttribute('href'), target: go.target, rel: go.rel, h: Math.round(r.height), w: Math.round(r.width), inFoot: !!go.closest('.ios-foot') } : null, price: /\$\d/.test(el.textContent), back: el.querySelector('.ios-bar button')?.getAttribute('aria-label') }
    })
    say(s.stack.join() === 'm:m64' && (await title()) === m64.name && page1.sub === 'Console · From ModRetro', 'a card pressed opens that thing’s own screen over the shelf, under its name, with what it is', JSON.stringify({ stack: s.stack, title: await title(), sub: page1.sub }))
    say(page1.pic === m64.picture && page1.alt === m64.name && page1.words === m64.about && !page1.price, 'it shows its picture, ModRetro’s own words for it, and no price', JSON.stringify({ pic: page1.pic, words: page1.words?.slice(0, 40), price: page1.price }))
    say(!!page1.go && page1.go.text === 'Go to ModRetro (opens in a new tab)' && page1.go.href === m64.url && page1.go.target === '_blank' && /noopener/.test(page1.go.rel) && page1.go.h === 44 && page1.go.w < 240 && !page1.go.inFoot, '“Go to ModRetro” is a small button standing by itself under the words, not a bar at the foot, and opens its page on modretro.com in a tab of its own', JSON.stringify(page1.go))
    say(/at=m64/.test(s.url) && page1.back === 'Back', 'the address names the thing, as the desk’s does, and the bar has the way back', s.url)
    say((await small()).length === 0, 'everything on a thing’s screen to press is a finger’s size', JSON.stringify(await small()))
    const wareAxe = await axe()
    say(wareAxe.length === 0, 'axe finds nothing wrong on a thing’s screen', wareAxe.join(' | '))
    await page.screenshot({ path: path.join(A.OUT, 'more-modretro-thing.png') })
    // It survives a reload, as the phone's other screens do
    await page.reload()
    await page.waitForSelector('.sb-slot[data-front] .ios-page[data-pos="top"] .mdi-go__button', { timeout: 20000 }).catch(() => {})
    s = await st()
    say(s.app === 'modretro' && s.stack.join() === 'm:m64', 'a reload comes back to the same screen', JSON.stringify(s))
    await tap(top.locator('.ios-bar button[aria-label="Back"]'))
    s = await st()
    say(s.stack.length === 0 && (await title()) === 'Chromatic', 'Back is the shelf again', JSON.stringify(s))

    // Shrug's book: the store's own page for it, sold here as Read sells it
    await tap(top.locator('.st-card', { hasText: 'Chromatic' }).filter({ has: page.locator('.st-card__under', { hasText: 'From Shrug' }) }))
    await page.waitForSelector('.sb-slot[data-front] .ios-page[data-pos="top"] .pd-buy__go', { timeout: 15000 }).catch(() => {})
    s = await st()
    const book = await top.evaluate((el) => ({ buy: el.querySelector('.pd-buy__go')?.textContent ?? null, price: el.querySelector('.pd-buy__price b')?.textContent ?? null }))
    say(/^m:/.test(s.stack[0] ?? '') && (await title()) === 'Chromatic' && book.buy === 'Buy' && /^\$\d/.test(book.price ?? ''), 'the book opens on the store’s own page for it, with its price and Buy, as Read has it', JSON.stringify({ stack: s.stack, title: await title(), ...book }))
    await tap(top.locator('.pd-buy__go'))
    const tray = await page.locator('.ios-tray').count()
    say(tray === 1, 'and Buy brings checkout’s tray up over it, as in every store', `${tray} trays`)
    await page.screenshot({ path: path.join(A.OUT, 'more-modretro-book.png') })
    await t.ctx.close()

    // An address on a thing opens there, with the shelf under it; one that names nothing of ModRetro's says so
    const t2 = await open('still&open=modretro&at=tetris')
    s = await t2.st()
    say(s.app === 'modretro' && s.stack.join() === 'm:tetris' && (await t2.title()) === 'Tetris', 'an address that names one of ModRetro’s things opens the phone on its screen', JSON.stringify({ ...s, title: await t2.title() }))
    await t2.tap(t2.top.locator('.ios-bar button[aria-label="Back"]'))
    say((await t2.st()).stack.length === 0 && (await t2.title()) === 'Chromatic', 'with the shelf under it', JSON.stringify(await t2.st()))
    await t2.ctx.close()
    const t3 = await open('still&open=modretro&at=no-such-thing')
    await t3.page.waitForTimeout(1500)
    const none = await t3.top.locator('.st-none').textContent().catch(() => null)
    say(none === 'That is not in Chromatic just now.', 'an address that names nothing of ModRetro’s says so, with the way back to the shelf', none)
    await t3.ctx.close()
    say(A.realErrors(errors).length === 0, 'nothing went wrong on the page', A.realErrors(errors).slice(0, 3).join(' | '))
  })

  // ---- YouTube: the list, and a video in YouTube's own player ----
  await run('youtube', async () => {
    // (the desk's list, read as data/videos.ts writes it: each row's id, title and channel)
    const ROWS = [...fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'data', 'videos.ts'), 'utf8').matchAll(/\{ id: '([^']+)', title: '((?:[^'\\]|\\.)*)', channel: '((?:[^'\\]|\\.)*)' \}/g)].map((m) => ({ id: m[1], title: m[2].replace(/\\'/g, "'"), channel: m[3].replace(/\\'/g, "'") }))
    const t = await open('still&open=youtube')
    const { page, top, st, tap, axe, small, errors } = t
    const frames = () => page.locator('.sb-slot[data-front] iframe').count()
    let s = await st()
    const list = await top.evaluate((el) => ({
      mark: el.querySelector('.ios-bar__title svg')?.getAttribute('aria-label') ?? null,
      heading: el.querySelector('h2')?.textContent ?? null,
      head: el.querySelector('.yti-head')?.innerText.replace(/\s*\n\s*/g, ' / ') ?? null,
      cards: [...el.querySelectorAll('.yti-card')].map((c) => ({ title: c.querySelector('b').textContent, channel: c.querySelector('small').textContent, still: c.querySelector('.yti-still img')?.getAttribute('src') ?? null, w: Math.round(c.querySelector('.yti-still').getBoundingClientRect().width), h: Math.round(c.querySelector('.yti-still').getBoundingClientRect().height) })),
      ground: getComputedStyle(el.querySelector('.ios-screen__scroll')).backgroundColor,
    }))
    say(s.app === 'youtube' && s.stack.length === 0 && list.mark === 'YouTube' && list.heading === 'YouTube', 'an address that names YouTube opens it on a phone, on its list, under YouTube’s own mark', JSON.stringify({ ...s, mark: list.mark }))
    say(list.head === 'Daily Inspiration / Shrug · 22 videos / Play all' && list.ground === 'rgb(15, 15, 15)', 'at the list’s head is the playlist, whose it is, how many, and Play all, on YouTube’s own dark', `${list.head} on ${list.ground}`)
    say(ROWS.length === 22 && list.cards.length === ROWS.length && list.cards.every((c, i) => c.title === ROWS[i].title && c.channel === ROWS[i].channel && c.still === `https://i.ytimg.com/vi/${ROWS[i].id}/hqdefault.jpg`), 'every video of the desk’s is there, in its order, with its title, its channel and YouTube’s own still', JSON.stringify(list.cards.find((c, i) => !(ROWS[i] && c.title === ROWS[i].title))))
    say(list.cards.every((c) => c.w === 393 && Math.abs(c.h - 221) <= 1), 'each still is the screen’s width across, sixteen by nine, as YouTube’s app sets out its feed', JSON.stringify(list.cards[0]))
    say((await frames()) === 0, 'nothing plays, and nothing of YouTube’s player is fetched, until a video is pressed', `${await frames()} players`)
    say((await small()).length === 0, 'everything on the list to press is a finger’s size', JSON.stringify(await small()))
    const listAxe = await axe()
    say(listAxe.length === 0, 'axe finds nothing wrong on the list', listAxe.join(' | '))
    await page.screenshot({ path: path.join(A.OUT, 'more-youtube.png') })

    // A video pressed: its screen, the player at the top, playing
    await tap(top.locator('.yti-card').nth(6))
    s = await st()
    const watch = await top.evaluate((el) => {
      const player = el.querySelector('.yti-player')
      const r = player.getBoundingClientRect()
      return { player: player.querySelector('iframe')?.getAttribute('src') ?? null, framed: player.querySelector('iframe')?.title ?? null, ratio: +(r.width / r.height).toFixed(2), w: Math.round(r.width), title: el.querySelector('h2.yti-title')?.textContent, chan: el.querySelector('.yti-chan')?.innerText.replace(/\s*\n\s*/g, ' / '), acts: [...el.querySelectorAll('.yti-acts > *')].map((a) => `${a.tagName} ${a.textContent.trim()} ${a.getAttribute('href') ?? ''} ${a.getAttribute('target') ?? ''}`.trim()), next: [...el.querySelectorAll('.yti-next .yti-row b')].map((b) => b.textContent), upNext: el.querySelector('.yti-next h3')?.textContent }
    })
    const seventh = ROWS[6]
    say(s.stack.join() === `v:${seventh.id}` && /at=PUv66718DII/.test(s.url), 'a video pressed opens its own screen over the list, and the address names it', JSON.stringify(s))
    say(new RegExp(`^https://www\\.youtube-nocookie\\.com/embed/${seventh.id}\\?autoplay=1&rel=0&playsinline=1&enablejsapi=1&origin=`).test(watch.player ?? '') && watch.framed === `${seventh.title}, in YouTube’s player`, 'it plays in YouTube’s own player, from the address that sets no cookies, with its sound', watch.player)
    say(watch.w === 393 && watch.ratio === 1.78, 'the player is at the top, the screen’s width across and sixteen by nine', JSON.stringify({ w: watch.w, ratio: watch.ratio }))
    say(watch.title === seventh.title && watch.chan === `${seventh.channel[0].toUpperCase()} / ${seventh.channel} / Daily Inspiration · 7 / 22`, 'under it its title, its channel and its place in the list', `${watch.title} | ${watch.chan}`)
    say(watch.acts.join(' | ') === `A Watch on YouTube, opens in a new tab https://www.youtube.com/watch?v=${seventh.id} _blank | BUTTON Share`, 'and Watch on YouTube, in a tab of its own, and Share, as the desk has them', watch.acts.join(' | '))
    say(watch.upNext === 'Up next' && watch.next.join('|') === ROWS.slice(7).map((r) => r.title).join('|'), 'what is up next is the rest of the list, in its order', `${watch.next.length} up next`)
    say((await small()).length === 0, 'everything on a video’s screen to press is a finger’s size', JSON.stringify(await small()))
    const watchAxe = await axe()
    say(watchAxe.length === 0, 'axe finds nothing wrong on a video’s screen', watchAxe.join(' | '))
    await page.screenshot({ path: path.join(A.OUT, 'more-youtube-video.png') })

    // The player says the video may not be played here: the screen says so, as the desk's window does
    const tell = (told) => page.evaluate((told) => { const f = document.querySelector('.sb-slot[data-front] .ios-page[data-pos="top"] .yti-player iframe'); window.dispatchEvent(new MessageEvent('message', { origin: 'https://www.youtube-nocookie.com', source: f.contentWindow, data: JSON.stringify(told) })) }, told)
    await tell({ event: 'initialDelivery', info: {} })
    await tell({ event: 'onStateChange', info: 0 })
    await page.waitForTimeout(1300)
    s = await st()
    const rolled = await top.locator('.yti-player iframe').getAttribute('src').catch(() => null)
    say(s.stack.join() === `v:${ROWS[7].id}` && new RegExp(`/embed/${ROWS[7].id}\\?autoplay=1`).test(rolled ?? ''), 'a video that ends has the next in the list begin, as the desk’s window does', JSON.stringify({ stack: s.stack, rolled }))
    await tell({ event: 'initialDelivery', info: {} })
    await tell({ event: 'onError', info: 150 })
    await page.waitForTimeout(500)
    const refused = await top.locator('.yti-msg').innerText().catch(() => '')
    say(/This one can’t play here\s*Its owner doesn’t allow it on other sites\./.test(refused) && (await top.locator('.yti-acts a', { hasText: 'Watch on YouTube' }).count()) === 1, 'one its owner does not allow on other sites says so, with the way to watch it on YouTube', refused.replace(/\s+/g, ' '))

    // Back, and a video come back to again: its still and YouTube's button, until that is pressed
    await tap(top.locator('.ios-bar button[aria-label="Back"]'))
    s = await st()
    say(s.stack.length === 0 && (await frames()) === 0, 'Back is the list (the video that played on took the place of the one before it, as in YouTube’s app), and nothing plays', JSON.stringify({ ...s, frames: await frames() }))
    await tap(top.locator('.yti-card').nth(6))
    await page.reload()
    await page.waitForSelector('.sb-slot[data-front] .ios-page[data-pos="top"] .yti-player', { timeout: 20000 }).catch(() => {})
    await page.waitForTimeout(900)
    s = await st()
    say(s.app === 'youtube' && s.stack.join() === `v:${seventh.id}` && (await frames()) === 0 && (await top.locator('.yti-start').getAttribute('aria-label')) === `Play ${seventh.title}`, 'a reload comes back to the same video, its still and YouTube’s button showing and nothing playing until that is pressed', JSON.stringify({ ...s, frames: await frames() }))
    await tap(top.locator('.yti-start'))
    say((await frames()) === 1, 'pressed, it plays', `${await frames()} players`)
    // Put away, nothing plays
    await page.evaluate(() => history.back())
    await page.waitForTimeout(1200)
    s = await st()
    say(s.stack.length === 0 && (await frames()) === 0, 'Back to the list takes the player away', JSON.stringify({ ...s, frames: await frames() }))
    await tap(top.locator('.yti-head .yti-pill'))
    s = await st()
    say(s.stack.join() === `v:${ROWS[0].id}` && (await frames()) === 1, 'Play all opens the first, playing', JSON.stringify(s))
    await t.ctx.close()
    say(A.realErrors(errors).length === 0, 'nothing went wrong on the page', A.realErrors(errors).slice(0, 3).join(' | '))

    // On its side the player fits the screen (the full width across, it was taller than the screen, and the whole picture
    // could never be seen at once)
    const side = await open(`still&open=youtube&at=${seventh.id}`, { device: 'iphone-land' })
    const lain = await side.top.evaluate((el) => { const r = el.querySelector('.yti-player').getBoundingClientRect(); const bar = el.querySelector('.ios-bar button').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(innerWidth - r.right), ratio: +(r.width / r.height).toFixed(2), under: Math.round(bar.bottom), screen: innerHeight } })
    say(lain.ratio === 1.78 && lain.top >= lain.under && lain.bottom <= lain.screen && lain.bottom - lain.top > 240 && Math.abs(lain.left - lain.right) <= 1, 'a phone on its side: the whole player is on the screen at once, sixteen by nine, under the bar and in the middle', JSON.stringify(lain))
    await side.ctx.close()
  })

  // ---- Hall of Fame: X for iPhone ----
  await run('halloffame', async () => {
    // What it is made of, read as src/data/halloffame.ts reads it: the Portfolio conversation's posts, then the
    // brands' (each under its brand, ModRetro last with the posts Shrug saved about it), each thing once
    const keyOf = (thing) => thing.id ?? thing.said
    const had = new Set()
    const once = (things) => things.filter((thing) => !had.has(keyOf(thing)) && (had.add(keyOf(thing)), true))
    const first = once(data('halloffame.json'))
    const brands = once(data('halloffame-brands.json'))
    const others = once(data('modretro.json').map((post) => ({ ...post, about: 'ModRetro' })))
    const names = [...new Set(brands.map((thing) => thing.about))].filter((name) => name !== 'ModRetro').concat('ModRetro')
    const KEPT = [...first, ...names.flatMap((name) => [...brands.filter((thing) => thing.about === name), ...(name === 'ModRetro' ? others : [])])]
    const count = new Map()
    for (const thing of KEPT) count.set(thing.about, (count.get(thing.about) ?? 0) + 1)
    const COMPANIES = [...count].map(([name, posts]) => ({ name, posts })).sort((a, b) => b.posts - a.posts || a.name.localeCompare(b.name))
    const slug = (text) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

    const t = await open('still&open=hall-of-fame')
    const { page, top, st, tap, axe, errors } = t
    // (a name, a day, a handle and a link among a post's words are words, as X has them: what is pressed by a finger alone is held to its size)
    const small = async () => (await t.small()).filter((s) => !/mr-name|mr-day|mr-from|^a$|mr-photo/.test(s.sel))
    const posts = () => top.locator('.mr-post').evaluateAll((els) => els.map((el) => el.dataset.post ?? el.dataset.said))
    let s = await st()
    const head = await top.evaluate((el) => ({ mark: !!el.querySelector('.ios-bar__title .hfi-mark svg'), heading: el.querySelector('h2')?.textContent, about: el.querySelector('.hfi-about p')?.textContent, follow: `${el.querySelector('.hfi-about a')?.getAttribute('href')} ${el.querySelector('.hfi-about a')?.target}`, tabs: [...el.querySelectorAll('.hfi-tabs [role="tab"]')].map((b) => `${b.textContent}${b.getAttribute('aria-selected') === 'true' ? '*' : ''}`).join(' | '), companies: el.querySelector('.ios-bar button[aria-label="Companies"]') !== null, tone: el.querySelector('.ios-screen').dataset.tone }))
    say(s.app === 'halloffame' && s.stack.length === 0 && head.mark && head.heading === 'Hall of Fame' && head.tone === 'dark', 'an address that names Hall of Fame opens it on a phone, black, with X’s mark in the bar', JSON.stringify({ ...s, ...head }))
    say(head.about === 'Hall of FameWelcome to the Hall of Fame, celebrating the companies and founders Shrug has backed. A post opens on X, where its replies are.' && head.follow === 'https://x.com/ShrugCap _blank', 'over the posts is what the desk says of them, and the way to follow Shrug on X', head.about)
    say(head.tabs === 'For You* | Portfolio' && head.companies, 'under it are the two tabs, For You showing, and the companies are a button in the bar', head.tabs)
    const all = await posts()
    say(all.length === KEPT.length && new Set(all).size === KEPT.length && all.join() === KEPT.map(keyOf).join(), 'For You is everything, each once (kept still, in the order it is kept in)', `${all.length} of ${KEPT.length}`)
    const looks = await top.locator('.mr-post').first().evaluate((el) => {
      const face = el.querySelector('.mr-row .mr-face').getBoundingClientRect()
      const words = getComputedStyle(el.querySelector('.mr-words'))
      return { face: Math.round(face.width), size: words.fontSize, line: words.lineHeight, name: el.querySelector('a.mr-name')?.getAttribute('href'), target: el.querySelector('a.mr-name')?.target, acts: [...el.querySelectorAll('.mr-acts > *')].map((a) => `${a.dataset.act} ${a.getAttribute('href') ?? a.tagName} ${Math.round(a.getBoundingClientRect().height)}`), ink: getComputedStyle(el.querySelector('.mr-handle')).color }
    })
    say(looks.face === 40 && looks.size === '15px' && looks.line === '20px' && looks.ink === 'rgb(113, 118, 123)', 'a post is at X’s measures for a phone: a picture 40 across, its words at 15 on 20, the handle in X’s grey', JSON.stringify(looks))
    const one = KEPT.find((thing) => thing.id === all[0])
    say(looks.name === `https://x.com/${one.by.handle}` && looks.target === '_blank' && looks.acts.join(' | ') === `reply ${one.url} 44 | repost https://x.com/intent/retweet?tweet_id=${one.id} 44 | like https://x.com/intent/like?tweet_id=${one.id} 44 | share BUTTON 44`, 'its person and the row under it lead where the desk’s do, on X, each mark a finger’s size', looks.acts.join(' | '))
    const by = await A.pressed(page, '.hfi .mr-row > .mr-said > .mr-by > :is(.mr-name, .mr-handle, .mr-day)')
    say(by.length >= 3 && A.fingers(by), 'a post’s name, handle and day, each a link in a line of words 20 tall, take a press 44 tall', JSON.stringify(by))
    say((await small()).length === 0, 'everything else in the feed to press is a finger’s size', JSON.stringify((await small()).slice(0, 3)))
    const feedAxe = await axe()
    say(feedAxe.length === 0, 'axe finds nothing wrong in the feed', feedAxe.join(' | '))
    await page.screenshot({ path: path.join(A.OUT, 'more-hall.png') })
    // A video plays where it is (X's file is answered here by an empty one: no check depends on X)
    await t.ctx.route('https://video.twimg.com/**', (route) => route.fulfill({ status: 200, contentType: 'video/mp4', body: '' }))
    const video = top.locator('.mr-video').first()
    await tap(video)
    say((await top.locator('iframe.mr-frame').count()) === 1, 'a post’s video plays where it is, as on the desk', `${await top.locator('iframe.mr-frame').count()} playing`)

    // Portfolio: the kept order, the brands' each under its name
    await tap(top.locator('.hfi-tabs [role="tab"]', { hasText: 'Portfolio' }))
    const parts = await top.locator('.mr-part__name > span:not(.logo)').allTextContents()
    say(parts.join(', ') === names.join(', ') && (await posts()).join() === KEPT.map(keyOf).join() && (await top.locator('iframe.mr-frame').count()) === 0, 'Portfolio is the kept order, each brand’s under its name, as the desk has it (and the video stopped)', parts.join(', '))
    const portAxe = await axe()
    say(portAxe.length === 0, 'axe finds nothing wrong under Portfolio', portAxe.join(' | '))

    // The companies, in a sheet
    await tap(top.locator('.ios-bar button[aria-label="Companies"]'))
    s = await st()
    const sheet = await page.evaluate(() => {
      const el = document.querySelector('.ios-sheet.hfi-sheet')
      return el && { heads: [...el.querySelectorAll('.ios-section__header')].map((h) => h.textContent), rows: [...el.querySelectorAll('.ios-section')[0].querySelectorAll('.ios-cell')].map((c) => `${c.querySelector('.ios-cell__title').textContent} ${c.querySelector('.ios-cell__subtitle').textContent}${c.querySelector('.hfi-tick') ? ' ✓' : ''}`), voices: [...el.querySelectorAll('.ios-section')[1].querySelectorAll('a.ios-cell')].map((a) => `${a.getAttribute('href')} ${a.target}`) }
    })
    say(s.stack.length === 0 && !!sheet && sheet.heads.join(' | ') === 'Companies | Who’s talking', 'the button brings up the companies, and who is talking, in a sheet', JSON.stringify(sheet?.heads))
    say(sheet?.rows.join(' | ') === [`All ${KEPT.length} posts ✓`, ...COMPANIES.map((c) => `${c.name} ${c.posts} ${c.posts === 1 ? 'post' : 'posts'}`)].join(' | '), 'All at its head, then every company the most spoken of first, each with how many posts, the one showing ticked, as the desk’s list has them', sheet?.rows.slice(0, 4).join(' | '))
    say(sheet?.voices.length === 5 && sheet.voices.every((v) => /^https:\/\/x\.com\/\w+ _blank$/.test(v)), 'who is talking is five people, each a link to their page on X', sheet?.voices.join(' | '))
    const sheetAxe = await axe()
    say(sheetAxe.length === 0, 'axe finds nothing wrong in the sheet', sheetAxe.join(' | '))
    await page.screenshot({ path: path.join(A.OUT, 'more-hall-companies.png') })
    await page.locator('.ios-sheet.hfi-sheet .ios-cell', { hasText: 'ModRetro' }).first().tap()
    await page.waitForTimeout(1200)
    s = await st()
    const mod = COMPANIES.find((c) => c.name === 'ModRetro')
    const company = await top.evaluate((el) => ({ name: el.querySelector('.ios-bar__heading')?.textContent, sub: el.querySelector('.ios-bar__sub')?.textContent, about: !!el.querySelector('.hfi-about'), sheet: !!document.querySelector('.ios-sheet.hfi-sheet') }))
    const theirs = await posts()
    say(s.stack.join() === 'hf:modretro' && /at=modretro/.test(s.url) && !company.sheet && company.name === 'ModRetro' && company.sub === `${mod.posts} posts`, 'a company picked is a screen of its own over everyone’s, its name and how many posts in the bar, and the address names it', JSON.stringify({ ...s, ...company }))
    say(theirs.length === mod.posts && theirs.every((k) => KEPT.find((thing) => keyOf(thing) === k).about === 'ModRetro'), 'its posts are its own, all of them', `${theirs.length} of ${mod.posts}`)
    const coAxe = await axe()
    say(coAxe.length === 0, 'axe finds nothing wrong on a company’s screen', coAxe.join(' | '))
    await page.screenshot({ path: path.join(A.OUT, 'more-hall-company.png') })
    await page.reload()
    await page.waitForSelector('.sb-slot[data-front] .ios-page[data-pos="top"] .mr-post', { timeout: 20000 }).catch(() => {})
    await page.waitForTimeout(900)
    s = await st()
    const tabNow = await top.locator('.hfi-tabs [aria-selected="true"]').textContent()
    say(s.stack.join() === 'hf:modretro' && tabNow === 'Portfolio', 'a reload comes back to the same company, under the same tab', JSON.stringify({ ...s, tab: tabNow }))
    await tap(top.locator('.ios-bar button[aria-label="Back"]'))
    s = await st()
    say(s.stack.length === 0 && (await posts()).length === KEPT.length, 'Back is everyone’s posts again', JSON.stringify(s))
    await t.ctx.close()

    // ModRetro's way to it, and an address that names a company
    const t2 = await open('still&open=modretro')
    await t2.tap(t2.top.locator('.mdi-more .ios-cell', { hasText: 'Visit in the Hall of Fame' }))
    await t2.page.waitForTimeout(600)
    s = await t2.st()
    say(s.app === 'halloffame' && s.stack.join() === 'hf:modretro', 'ModRetro’s “Visit in the Hall of Fame” opens it on ModRetro’s posts, as the desk’s does', JSON.stringify(s))
    await t2.ctx.close()
    const t3 = await open(`still&open=hall-of-fame&at=${slug(COMPANIES[1].name)}`)
    s = await t3.st()
    say(s.stack.join() === `hf:${slug(COMPANIES[1].name)}` && (await t3.top.locator('.ios-bar__heading').textContent()) === COMPANIES[1].name, 'an address that names a company opens the phone on its posts', JSON.stringify(s))
    await t3.ctx.close()
    say(A.realErrors(errors).length === 0, 'nothing went wrong on the page', A.realErrors(errors).slice(0, 3).join(' | '))
  })

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
