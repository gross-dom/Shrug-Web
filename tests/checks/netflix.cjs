// Netflix (Dom, 3 Dec: "Create a Netflix app called Netflix that will contain the PDFs"; 4 Dec: "Remove the Netflix
// logo everywhere. Call this app Netflix by word in the top left like all the other apps. Remove Documents from this
// app. Just keep the Library - everything should open in-app rather than in a new window"; and 4 Dec, later: "Add the
// Netflix N to the app logo. Change the Netflix app to look exactly like Netflix (including the 'featured' background
// image/carousel, etc). Use placeholder images for each of the books and the background image for now").
// A window of the desk (src/apps/Netflix.tsx), its icon out on the desk after YouTube's, beside it: the N, on black.
// What is in it is the Library and nothing else: the three editions that were read in Read (src/data/editions.ts),
// set out as Netflix sets out its home. A bar over the top of the home with the app's name as a word, Home and My
// List; one title featured at the head, its picture across the window, with Play and More Info, the titles taking
// the place in turn; under it the Library's row of tiles, a picture each with its name on it; a card that comes
// forward under the pointer; More Info, a sheet with a title's chapters; and My List, kept in the visitor's own
// browser. To play is to read, in Netflix's own window; no other window opens. The pictures are stand-ins, the
// site's own files. Here: the icon, the window, the head and its turning, the row, the card, the keyboard, reading,
// More Info, My List, less motion, what is counted, 2002, a phone, and axe.
// (The site is built as a demo: an address beginning "lp" is on the list, and any six digits but 000000 are right.)
//   node netflix.cjs http://127.0.0.1:4303/
const A = require('./lib.cjs')
const path = require('path')
const AXE = (() => {
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', 'axe', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const N = '.wf[data-app="netflix"]'
const P = '.wf[data-app="preview"]'
/** Where the demo keeps what it has counted (src/os/track.ts). */
const KEPT = 'shrug:events.v1'

;(async () => {
  const browser = await A.launch()
  const front = (p) => p.evaluate(() => document.querySelector('.wf[data-active]')?.dataset.app ?? null)
  /** Its rows, as they are shown: each heading, and its tiles' titles, pictures and shapes. */
  const rows = (p) =>
    p.evaluate(
      (N) =>
        [...document.querySelectorAll(`${N} .nf-row`)].map((row) => ({
          name: row.querySelector('h2').textContent,
          named: document.getElementById(row.getAttribute('aria-labelledby'))?.textContent ?? null,
          tiles: [...row.querySelectorAll('.nf-tile')].map((tile) => {
            const pic = tile.querySelector('.nf-pic')
            const r = pic.getBoundingClientRect()
            const img = pic.querySelector('img.nf-img')
            const name = pic.querySelector('.nf-name')
            const n = name?.getBoundingClientRect()
            return {
              id: tile.dataset.title,
              title: name?.textContent ?? null,
              w: Math.round(r.width),
              shape: Math.round((r.width / r.height) * 1000) / 1000,
              // (its picture: one of the site's own files, and drawn)
              pic: img ? new URL(img.currentSrc || img.src).pathname.split('/').slice(-2).join('/') : null,
              ours: !!img && new URL(img.currentSrc || img.src).host === location.host,
              drawn: img?.naturalWidth ?? 0,
              // (its name is set on the picture, inside it)
              on: !!n && n.top >= r.top && n.bottom <= r.bottom + 0.5 && n.left >= r.left && n.right <= r.right,
              says: (() => {
                const c = tile.cloneNode(true)
                c.querySelectorAll('[aria-hidden]').forEach((x) => x.remove())
                return c.textContent.replace(/\s+/g, ' ').trim()
              })(),
            }
          }),
        })),
      N,
    )
  /** The head of the home: what is featured, as it is shown. */
  const bill = (p) =>
    p.evaluate((N) => {
      const w = document.querySelector(N)
      const b = w.querySelector('.nf-bill')
      if (!b) return null
      const r = b.getBoundingClientRect()
      const shown = [...b.querySelectorAll('.nf-bill__pic[data-on] img')]
      const play = b.querySelector('[data-bill-play]')
      const more = b.querySelector('[data-bill-more]')
      const text = (el) => el?.textContent.replace(/\s+/g, ' ').trim() ?? null
      const ink = (el) => `${getComputedStyle(el).color} on ${getComputedStyle(el).backgroundColor}`
      return {
        what: `${b.tagName.toLowerCase()} ${b.getAttribute('aria-roledescription')} ${b.getAttribute('aria-label')}`,
        size: `${Math.round(r.width)}x${Math.round(r.height)}`,
        title: text(b.querySelector('.nf-bill__title')),
        by: text(b.querySelector('.nf-bill__by')),
        note: text(b.querySelector('.nf-bill__note')),
        slide: b.querySelector('.nf-bill__info')?.getAttribute('aria-label') ?? null,
        shown: shown.length,
        pic: shown[0] ? new URL(shown[0].currentSrc || shown[0].src).pathname.split('/').slice(-2).join('/') : null,
        ours: !!shown[0] && new URL(shown[0].currentSrc || shown[0].src).host === location.host,
        drawn: shown[0]?.naturalWidth ?? 0,
        // (its picture is across the whole window, and goes on down behind the row)
        across: !!shown[0] && Math.round(shown[0].getBoundingClientRect().width) === Math.round(r.width) && shown[0].getBoundingClientRect().bottom > r.bottom,
        count: text(b.querySelector('.nf-bill__count')),
        play: play ? ink(play) : null,
        more: more ? ink(more) : null,
        says: `${text(play)} | ${text(more)}`,
        steps: [...b.querySelectorAll('.nf-round')].map((x) => x.getAttribute('aria-label')).join(' | '),
      }
    }, N)
  const said = (all) => all.map((row) => `${row.name}: ${row.tiles.map((x) => x.title).join(', ')}`).join(' / ')
  const shut = async (p, app) => {
    await p.evaluate((sel) => document.querySelector(`${sel} .wf__light[data-kind="close"]`)?.click(), `.wf[data-app="${app}"]`)
    await p.waitForTimeout(500)
  }
  const kept = (p) => p.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]'), KEPT)
  const axe = async (p, name) => {
    await p.addScriptTag({ path: AXE }).catch(() => {})
    const res = await p.evaluate(async (N) => {
      const r = await window.axe.run(document.querySelector(N), { resultTypes: ['violations'] })
      return r.violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ').slice(0, 90) + ' :: ' + (n.any[0]?.message || n.none[0]?.message || '').slice(0, 110)) }))
    }, N)
    check(`axe: ${name}`, res.length === 0, JSON.stringify(res))
  }
  const logInLP = async (p) => {
    await p.locator('.menubar__login').click()
    await p.locator('.account input[type=email]').fill('lp@example.test')
    await p.keyboard.press('Enter')
    await p.waitForTimeout(900)
    await p.keyboard.type('246810')
    await p.waitForTimeout(1500)
    await p.keyboard.type('4155550177')
    await p.keyboard.press('Enter')
    await p.waitForTimeout(900)
    await p.keyboard.type('246810')
    await p.waitForTimeout(1500)
    await p.locator('.account__go').click()
    await p.waitForTimeout(1500)
  }


  const LIBRARY = 'Library: Frequently Asked, In Their Words, The Portfolio'
  /** Where My List is kept, in the visitor's own browser (src/os/mylist.ts). */
  const MINE = 'shrug:netflix.v1'
  const mineKept = (p) => p.evaluate((key) => localStorage.getItem(key), MINE)
  const next = async (p) => {
    await p.locator(`${N} .nf-round[aria-label="Next featured title"]`).click()
    await p.waitForTimeout(1100)
  }
  // ================= a visitor: the icon, the window, and its home
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1600)
  const icon = await p.evaluate(() => {
    const items = [...document.querySelectorAll('.desk .desk__item')]
    const at = items.findIndex((i) => i.dataset.desk === 'netflix')
    const me = items[at]
    const yt = document.querySelector('[data-desk="youtube"]')
    const a = me?.getBoundingClientRect()
    const b = yt?.getBoundingClientRect()
    const fills = [...(me?.querySelectorAll('svg path') ?? [])].filter((x) => !x.closest('clipPath, defs')).map((x) => (x.getAttribute('fill') ?? '').toLowerCase())
    return {
      after: items[at - 1]?.dataset.desk ?? null,
      says: me?.getAttribute('aria-label') ?? null,
      drawn: !!me?.querySelector('svg'),
      name: me?.textContent.trim() ?? null,
      beside: !!a && !!b && (Math.abs(a.left - b.left) < 2 || Math.abs(a.top - b.top) < 2) && Math.hypot(a.left - b.left, a.top - b.top) < 160,
      dock: !!document.querySelector('.dock [data-dock-app="netflix"]'),
      // (what it is: the N, three shapes, the ribbon in Netflix's red over two stems in a deeper one, on its black tile)
      n: me?.querySelectorAll('svg [data-n] path').length ?? 0,
      play: me?.querySelectorAll('svg path[data-play]').length ?? 0,
      shapes: fills.length,
      fills: [...new Set(fills)].join(' '),
    }
  })
  check('Netflix’s icon is out on the desk, after YouTube’s and beside it, called “Netflix, desktop icon”, drawn, with its name under it; it is not in the Dock', icon.after === 'youtube' && icon.says === 'Netflix, desktop icon' && icon.drawn && icon.name === 'Netflix' && icon.beside && !icon.dock, JSON.stringify(icon))
  check('its icon is the N (Dom, 4 Dec: “Add the Netflix N to the app logo”): a black tile with the N on it, its ribbon in #e50914 over two stems in the deeper #b1060f, and no triangle', icon.n === 3 && icon.play === 0 && icon.shapes === 4 && icon.fills === '#000 #b1060f #e50914', JSON.stringify(icon))
  await p.locator('[data-desk="netflix"]').dblclick()
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 })
  await p.waitForTimeout(1200)
  await p.mouse.move(5, 5)
  const look = (p) =>
    p.evaluate((N) => {
      const w = document.querySelector(N)
      const r = w.getBoundingClientRect()
      const bar = w.querySelector('.ss-window__bar')
      const name = w.querySelector('.nfbar__name')
      const lights = w.querySelector('.wf__lights, .ss-window__lights')?.getBoundingClientRect() ?? null
      const n = name?.getBoundingClientRect() ?? null
      const b = bar.getBoundingClientRect()
      const presses = [...bar.querySelectorAll('button, a, input, [role=button]')].filter((x) => !x.closest('.wf__lights') && !x.classList.contains('wf__light'))
      return {
        size: `${Math.round(r.width)}x${Math.round(r.height)}`,
        ground: getComputedStyle(w.querySelector('.ss-window')).backgroundColor,
        ink: getComputedStyle(w.querySelector('.nf-row h2')).color,
        face: getComputedStyle(w.querySelector('.nf-row h2')).fontFamily.split(',')[0].replace(/["']/g, ''),
        name: name?.textContent ?? null,
        type: name ? `${getComputedStyle(name).fontSize} ${getComputedStyle(name).fontWeight} ${getComputedStyle(name).color}` : null,
        // (at the bar's left, after the lights, in the middle of its height)
        left: !!n && n.left - b.left < 140 && (!lights || n.left > lights.right),
        level: !!n && Math.abs(n.top + n.height / 2 - (b.top + b.height / 2)) < 1.5,
        bar: Math.round(b.height),
        // (the bar lies over the top of the home: clear, until the home is scrolled)
        over: getComputedStyle(bar).position === 'absolute' && Math.round(w.querySelector('.nf').getBoundingClientRect().top) === Math.round(b.top),
        solid: w.querySelector('.ss-window').hasAttribute('data-solid'),
        barGround: getComputedStyle(bar).backgroundColor,
        // (nothing drawn in the bar but the window's lights; and no mark anywhere in the window)
        drawn: [...bar.querySelectorAll('svg, img')].filter((x) => !x.closest('.wf__lights, .ss-window__lights, [class*="light"]')).length,
        mark: w.querySelectorAll('.nfbar__mark, .nf-plain__n, [role="img"][aria-label="Netflix"], [data-n]').length,
        presses: presses.map((x) => `${x.textContent.trim()}${x.getAttribute('aria-current') ? '*' : ''}`).join(' | '),
        nav: bar.querySelector('nav')?.getAttribute('aria-label') ?? null,
        view: w.querySelector('.nf').dataset.view,
        title: document.title,
        at: location.search,
      }
    }, N)
  const win = await look(p)
  check('pressed twice, it opens in front, 1100 by 664 as YouTube’s does, under its name, with its own address', win.size === '1100x664' && (await front(p)) === 'netflix' && /^Netflix/.test(win.title) && /[?&]open=netflix$/.test(win.at), JSON.stringify(win))
  check(
    'it is Netflix’s near-black, #141414, with its words in the site’s own face; its bar, 60 high as a store’s is, lies over the top of the home, clear; it has the app’s name as a word, “Netflix”, at its left after the lights, level with them, in the letters the stores’ names have (17px, bold, #f5f5f7), and after it Home, which is where it is, and My List, and nothing else to press',
    win.ground === 'rgb(20, 20, 20)' && win.ink === 'rgb(229, 229, 229)' && win.face === 'Inter Variable' && win.name === 'Netflix' && win.type === '17px 700 rgb(245, 245, 247)' && win.left && win.level && win.bar === 60 && win.over && !win.solid && win.barGround === 'rgba(0, 0, 0, 0)' && win.presses === 'Home* | My List' && win.nav === 'Netflix' && win.view === 'home',
    JSON.stringify(win),
  )
  check('nothing in the window is Netflix’s mark (the N is on the app’s icon alone): nothing is drawn in its bar, and no N is anywhere in it', win.drawn === 0 && win.mark === 0, JSON.stringify({ drawn: win.drawn, mark: win.mark }))
  // (the stores' own names, to hold this one to: Own's is where and how this one is. Own follows the desk's light and
  // dark and Netflix is dark in both, so it is the letters that are held to, and not their ink)
  await p.goto(BASE + '?still&empty&open=artstore', { waitUntil: 'load' })
  await p.waitForSelector('.wf[data-app="store"][data-open] .storebar__name', { timeout: 20000 })
  await p.waitForTimeout(900)
  const own = await p.evaluate(() => {
    const w = document.querySelector('.wf[data-app="store"]')
    const name = w.querySelector('.storebar__name')
    const cs = getComputedStyle(name)
    const range = document.createRange()
    range.selectNodeContents(name)
    const ink = range.getBoundingClientRect()
    const wr = w.getBoundingClientRect()
    return { type: `${cs.fontSize} ${cs.fontWeight} ${cs.letterSpacing} ${cs.fontFamily.split(',')[0]}`, x: Math.round((ink.left - wr.left) * 2) / 2, y: Math.round((ink.top + ink.height / 2 - wr.top) * 2) / 2 }
  })
  await p.goto(BASE + '?still&empty&open=netflix', { waitUntil: 'load' })
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 })
  await p.waitForTimeout(900)
  await p.mouse.move(5, 5)
  const mine = await p.evaluate((N) => {
    const w = document.querySelector(N)
    const name = w.querySelector('.nfbar__name')
    const cs = getComputedStyle(name)
    const range = document.createRange()
    range.selectNodeContents(name)
    const ink = range.getBoundingClientRect()
    const wr = w.getBoundingClientRect()
    return { type: `${cs.fontSize} ${cs.fontWeight} ${cs.letterSpacing} ${cs.fontFamily.split(',')[0]}`, x: Math.round((ink.left - wr.left) * 2) / 2, y: Math.round((ink.top + ink.height / 2 - wr.top) * 2) / 2 }
  }, N)
  check('its name is where and how Own’s is in Own’s bar: the same letters, as far from the window’s left and as far down', mine.type === own.type && Math.abs(mine.x - own.x) <= 1 && Math.abs(mine.y - own.y) <= 1, JSON.stringify({ mine, own }))

  // ---- the head of the home: one title, featured (Dom: "including the 'featured' background image/carousel")
  let head = await bill(p)
  check(
    'at the head of the home one title is featured, a carousel called Featured, two fifths of the window’s width in height (1100 by 440): the first of the Library, Frequently Asked, with who made it, its name, and the line from its title page',
    head?.what === 'section carousel Featured' && head.size === '1100x440' && head.title === 'Frequently Asked' && head.by === 'Made by Shrug' && head.note === 'The questions Shrug is asked, and its answers.' && head.slide === 'Frequently Asked, 1 of 3',
    JSON.stringify(head),
  )
  check(
    'behind it is its picture, one, across the whole window and on down behind the row: a stand-in, the site’s own file (netflix/frequently-asked-hero.webp, 1920 wide), and drawn',
    head?.shown === 1 && head.pic === 'netflix/frequently-asked-hero.webp' && head.ours && head.drawn === 1920 && head.across,
    JSON.stringify(head),
  )
  check(
    'it has Netflix’s two buttons, Play in white with black words and More Info in a gray that lets the picture through, each saying of what; and at its right the two round arrows and which of the three this is, “1 of 3”',
    head?.play === 'rgb(0, 0, 0) on rgb(255, 255, 255)' && head.more === 'rgb(255, 255, 255) on rgba(109, 109, 110, 0.7)' && head.says === 'Play Frequently Asked | More Info about Frequently Asked' && head.steps === 'Previous featured title | Next featured title' && head.count === '1 of 3',
    JSON.stringify(head),
  )
  // (the titles take the place in turn: here by the arrows; by themselves further down, where nothing is held still)
  const turns = []
  for (let i = 0; i < 3; i++) {
    await next(p)
    head = await bill(p)
    turns.push(`${head.title} ${head.count} ${head.pic} ${head.shown}`)
  }
  await p.locator(`${N} .nf-round[aria-label="Previous featured title"]`).click()
  await p.waitForTimeout(1100)
  head = await bill(p)
  turns.push(`${head.title} ${head.count}`)
  await next(p)
  check(
    'the arrow on brings the next title to the head, with its own picture, and after the last the first again; the arrow back from the first goes to the last',
    turns.join(' / ') === 'In Their Words 2 of 3 netflix/in-their-words-hero.webp 1 / The Portfolio 3 of 3 netflix/the-portfolio-hero.webp 1 / Frequently Asked 1 of 3 netflix/frequently-asked-hero.webp 1 / The Portfolio 3 of 3' && (await bill(p)).count === '1 of 3',
    turns.join(' / '),
  )
  await p.mouse.move(5, 5)

  // ---- the row
  let all = await rows(p)
  check('under it is one row, Library: what Read’s Library held, Frequently Asked, In Their Words and The Portfolio. There is no Documents and no Updates, and no My List until something is in it; the row is named by its heading', said(all) === LIBRARY && all.every((row) => row.named === row.name), said(all))
  const lib = all[0]?.tiles ?? []
  check(
    'each tile is sixteen by nine, five to the window’s width as Netflix has them (199 wide), and is its picture, a stand-in that is the site’s own file and is drawn, with its name set on it',
    lib.length === 3 && lib.every((x) => x.w === 199 && Math.abs(x.shape - 16 / 9) < 0.02 && x.ours && x.drawn === 640 && x.on) && lib.map((x) => x.pic).join() === 'netflix/frequently-asked.webp,netflix/in-their-words.webp,netflix/the-portfolio.webp',
    JSON.stringify(lib.map((x) => [x.title, x.w, x.shape, x.pic, x.drawn, x.on])),
  )
  check(
    'each says to a screen reader what it is, where it is in the row and that it opens here',
    lib.map((x) => x.id).join() === 'library:frequently-asked,library:in-their-words,library:the-portfolio' && lib[0].says === 'Frequently Asked, 1 of 3. Opens here, to read' && lib[1].says === 'In Their Words, 2 of 3. Opens here, to read' && lib[2].says === 'The Portfolio, 3 of 3. Opens here, to read',
    JSON.stringify(lib.map((x) => [x.id, x.says])),
  )
  check('the row fits the window, and has no handles at its ends', (await p.locator(`${N} .nf-handle:visible`).count()) === 0, String(await p.locator(`${N} .nf-handle:visible`).count()))
  // ---- under the pointer for a moment, a tile comes forward as Netflix's card
  await p.hover(`${N} [data-title="library:in-their-words"]`)
  await p.waitForSelector(`${N} .nf-pop`, { timeout: 4000 }).catch(() => {})
  await p.waitForTimeout(600)
  const card = await p.evaluate((N) => {
    const el = document.querySelector(`${N} .nf-pop`)
    if (!el) return null
    const w = document.querySelector(`${N} .ss-window`).getBoundingClientRect()
    const r = el.getBoundingClientRect()
    const tile = document.querySelector(`${N} .nf-row [data-title="library:in-their-words"] .nf-pic`).getBoundingClientRect()
    return {
      of: el.dataset.pop,
      wider: Math.round((r.width / tile.width) * 100) / 100,
      // (all of it can be seen: in the window, under its bar)
      within: r.top >= w.top + 60 && r.bottom <= w.bottom && r.left >= w.left && r.right <= w.right,
      over: r.left <= tile.left && r.right >= tile.right && r.top <= tile.top && r.bottom >= tile.bottom,
      presses: [...el.querySelectorAll('button')].map((b) => b.getAttribute('aria-label')).join(' | '),
      meta: [...el.querySelectorAll('.nf-meta span')].map((x) => x.textContent).join(' · '),
      note: el.querySelector('.nf-pop__note')?.textContent ?? null,
      ground: getComputedStyle(el).backgroundColor,
    }
  }, N)
  check(
    'under the pointer for a moment a tile comes forward as a card, half as wide again, over its tile and all of it in the window: its picture, Play in a white round, the way into My List, More, who made it, how many chapters, and its line',
    !!card && card.of === 'library:in-their-words' && card.wider === 1.5 && card.within && card.over && card.presses === 'Play In Their Words | Play In Their Words | Add In Their Words to My List | More about In Their Words' && /^Made by Shrug · \d+ chapters$/.test(card.meta) && card.note === 'What the people Shrug works with have said of it.' && card.ground === 'rgb(24, 24, 24)',
    JSON.stringify(card),
  )
  await p.mouse.move(5, 5)
  await p.waitForTimeout(400)
  check('the pointer gone from it, the card is gone', (await p.locator(`${N} .nf-pop`).count()) === 0, String(await p.locator(`${N} .nf-pop`).count()))
  await axe(p, 'Netflix, a visitor')
  // ---- scrolled, the bar is solid, as Netflix's is
  await p.evaluate((N) => (document.querySelector(`${N} .nf`).scrollTop = 60), N)
  await p.waitForTimeout(800)
  const scrolled = await look(p)
  await p.evaluate((N) => (document.querySelector(`${N} .nf`).scrollTop = 0), N)
  await p.waitForTimeout(800)
  const top = await look(p)
  check('the home scrolled, its bar is solid, the window’s near-black; back at the top it is clear again', scrolled.solid && scrolled.barGround === 'rgb(20, 20, 20)' && !top.solid && top.barGround === 'rgba(0, 0, 0, 0)', JSON.stringify({ scrolled: [scrolled.solid, scrolled.barGround], top: [top.solid, top.barGround] }))
  // ---- the keyboard: the head's buttons, then one stop for the row; the arrows along it; Home and End to its ends
  await p.locator(`${N} .nf`).focus()
  const keys = []
  const on = () =>
    p.evaluate(() => {
      const a = document.activeElement
      return a?.dataset.title ?? (a?.hasAttribute('data-bill-play') ? 'play' : a?.hasAttribute('data-bill-more') ? 'more' : (a?.getAttribute('aria-label') ?? a?.className ?? null))
    })
  for (const key of ['Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End', 'ArrowLeft']) {
    await p.keyboard.press(key)
    keys.push(await on())
  }
  check(
    'with the keyboard: Tab comes to Play, More Info, the two arrows, and then the row’s first tile; Right goes along the row and stops at its end, Left comes back; Home and End go to its ends',
    keys.join(' / ') === 'play / more / Previous featured title / Next featured title / library:frequently-asked / library:in-their-words / library:the-portfolio / library:the-portfolio / library:in-their-words / library:frequently-asked / library:the-portfolio / library:in-their-words',
    keys.join(' / '),
  )
  // ---- reading (Dom, 4 Dec: "everything should open in-app rather than in a new window"; and, of the lock one of them
  // had in Read, 3 Dec, "Remove this. We're keeping all PDFs public at launch"): a title played is read in the reader
  // the three always had, which takes Netflix's own window. No other window opens
  const reader = () =>
    p.evaluate(
      ([N, P]) => {
        const w = document.querySelector(N)
        const win = w.querySelector('.ss-window')
        return {
          reading: win.hasAttribute('data-reading'),
          back: w.querySelector('.rd-back')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
          title: w.querySelector('.rdbar__title')?.textContent ?? null,
          page: w.querySelector('.rd')?.getAttribute('aria-label') ?? null,
          rows: [...w.querySelectorAll('.nf-row')].filter((row) => row.getClientRects().length).length,
          head: [...w.querySelectorAll('.nf-bill')].filter((x) => x.getClientRects().length).length,
          name: w.querySelector('.nfbar__name')?.textContent ?? null,
          ground: getComputedStyle(win).backgroundColor,
          front: document.querySelector('.wf[data-active]')?.dataset.app ?? null,
          preview: !!document.querySelector(`${P}[data-open]`),
          // (the windows that are open: this one, and no other)
          open: [...document.querySelectorAll('.wf[data-open]')].map((x) => x.dataset.app).join(' '),
          login: !!document.querySelector('.account'),
          on: document.activeElement?.dataset.title ?? null,
        }
      },
      [N, P],
    )
  const pages = []
  p.context().on('page', (other) => pages.push(other.url()))
  // (the keyboard is on In Their Words: Enter plays it)
  await p.keyboard.press('Enter')
  await p.waitForSelector(`${N} [data-reading] .rd`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  let rd = await reader()
  check(
    'In Their Words, played by a visitor with Enter on its tile, is read in Netflix’s own window, at its first page: nobody is asked to log in, Preview is not opened and no other window is, and the window is the reader’s black, with the book’s name in its bar and “Netflix” as the way back, where the name was',
    rd.reading && rd.back === 'Back to Netflix' && rd.title === 'In Their Words' && /^In Their Words: page 1( and 2)? of \d+$/.test(rd.page ?? '') && rd.rows === 0 && rd.head === 0 && rd.name === null && rd.ground === 'rgb(0, 0, 0)' && rd.front === 'netflix' && !rd.preview && rd.open === 'netflix' && !rd.login && pages.length === 0,
    JSON.stringify({ rd, pages }),
  )
  await axe(p, 'Netflix, one of the Library’s being read')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(600)
  rd = await reader()
  check('Escape shuts the book: the home is there again, as it was, under the app’s name, and the keyboard is on the tile it was played from', !rd.reading && rd.rows === 1 && rd.head === 1 && rd.name === 'Netflix' && rd.on === 'library:in-their-words' && rd.front === 'netflix', JSON.stringify(rd))
  // (with the pointer: a tile pressed plays it; the bar's way back shuts it)
  await p.locator(`${N} [data-title="library:the-portfolio"]`).click()
  await p.waitForSelector(`${N} [data-reading] .rd`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  rd = await reader()
  const portfolio = rd.reading && rd.title === 'The Portfolio' && !rd.login && rd.open === 'netflix' && !rd.preview
  await p.locator(`${N} .rd-back`).click()
  await p.waitForTimeout(600)
  rd = await reader()
  check('The Portfolio plays the same way, pressed, with nothing asked and no other window; “Netflix” in its bar leads back to the home, the keyboard on its tile', portfolio && !rd.reading && rd.rows === 1 && rd.on === 'library:the-portfolio', JSON.stringify({ portfolio, rd }))
  // (and Play at the head of the home plays what is featured)
  await p.mouse.move(5, 5)
  await p.locator(`${N} [data-bill-play]`).click()
  await p.waitForSelector(`${N} [data-reading] .rd`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  rd = await reader()
  check('Play at the head of the home plays what is featured there, Frequently Asked, in the window', rd.reading && rd.title === 'Frequently Asked' && rd.open === 'netflix' && /page 1/.test(rd.page ?? ''), JSON.stringify(rd))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(600)

  // ---- More Info: Netflix's sheet over the home, with a title's chapters as it lists episodes
  const sheet = () =>
    p.evaluate((N) => {
      const w = document.querySelector(N)
      const el = w.querySelector('.nf-sheet')
      if (!el) return null
      const wr = w.querySelector('.ss-window').getBoundingClientRect()
      const r = el.getBoundingClientRect()
      const light = w.querySelector('.wf__light[data-kind="close"]')
      const lr = light.getBoundingClientRect()
      const at = document.elementFromPoint(lr.left + lr.width / 2, lr.top + lr.height / 2)
      const img = el.querySelector('.nf-sheet__top img')
      const eps = [...el.querySelectorAll('.nf-ep')]
      return {
        what: `${el.getAttribute('role')} ${el.getAttribute('aria-modal')}`,
        named: document.getElementById(el.getAttribute('aria-labelledby'))?.textContent ?? null,
        top: Math.round(r.top - wr.top),
        wide: Math.round(r.width),
        // (the keyboard is in it, and what is under it is shut off)
        in: el.contains(document.activeElement),
        under: w.querySelector('.nf').hasAttribute('inert') && w.querySelector('.nfbar').hasAttribute('inert'),
        // (the window's own lights are over it, and can be pressed)
        lights: at === light || light.contains(at),
        pic: img ? new URL(img.currentSrc || img.src).pathname.split('/').slice(-2).join('/') : null,
        by: el.querySelector('.nf-bill__by')?.textContent ?? null,
        meta: [...el.querySelectorAll('.nf-meta span')].map((x) => x.textContent).join(' · '),
        note: el.querySelector('.nf-sheet__note')?.textContent ?? null,
        presses: [...el.querySelectorAll('.nf-sheet__x, .nf-sheet__lead button')].map((b) => b.getAttribute('aria-label') ?? b.textContent.trim()).join(' | '),
        heading: el.querySelector('.nf-eps h3')?.textContent ?? null,
        eps: eps.length,
        numbers: eps.map((x) => x.querySelector('.nf-ep__n').textContent.trim()).join(''),
        named_all: eps.every((x) => (x.querySelector('b')?.textContent ?? '').length > 0),
        last: eps[eps.length - 1]?.dataset.chapter ?? null,
      }
    }, N)
  await p.locator(`${N} [data-bill-more]`).click()
  await p.waitForSelector(`${N} .nf-sheet`, { timeout: 5000 }).catch(() => {})
  await p.waitForTimeout(700)
  let info = await sheet()
  check(
    'More Info at the head of the home opens a sheet over it, a dialog named for the title, under where the bar is and 850 wide: its large picture, who made it, its name, Play, the way into My List, its line, and a cross',
    !!info && info.what === 'dialog true' && info.named === 'Frequently Asked' && info.top === 60 && info.wide === 850 && info.pic === 'netflix/frequently-asked-hero.webp' && info.by === 'Made by Shrug' && info.note === 'The questions Shrug is asked, and its answers.' && info.presses === 'Close | Play | Add Frequently Asked to My List',
    JSON.stringify(info),
  )
  check(
    'under them are its chapters, as Netflix lists episodes: as many as it says it has, numbered from 1, each with its name',
    !!info && info.heading === 'Chapters' && info.eps >= 2 && info.meta === `Made by Shrug · ${info.eps} chapters` && info.numbers === Array.from({ length: info.eps }, (_, i) => i + 1).join('') && info.named_all,
    JSON.stringify(info),
  )
  check('the keyboard is in the sheet and what is under it is shut off; the window’s own lights are over it and can still be pressed', !!info && info.in && info.under && info.lights, JSON.stringify(info && { in: info.in, under: info.under, lights: info.lights }))
  await axe(p, 'Netflix, More Info')
  // (Tab stays in the sheet, going round it)
  const round = []
  for (let i = 0; i < (info?.eps ?? 0) + 5; i++) {
    await p.keyboard.press('Tab')
    round.push(await p.evaluate((N) => !!document.querySelector(`${N} .nf-sheet`)?.contains(document.activeElement), N))
  }
  check('Tab goes round the sheet and does not leave it', round.length > 5 && round.every(Boolean), JSON.stringify(round))
  // (a chapter plays the title from there)
  const lastChapter = info?.last
  await p.locator(`${N} .nf-ep`).last().click()
  await p.waitForSelector(`${N} [data-reading] .rd`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(1500)
  rd = await reader()
  const opened = await p.evaluate(
    ([N, id]) => {
      const w = document.querySelector(`${N} .ss-window`).getBoundingClientRect()
      const leaf = document.querySelector(`${N} .rd [data-leaf="${CSS.escape(id ?? '')}"]`)
      const r = leaf?.getBoundingClientRect()
      return { found: !!leaf, seen: !!r && r.left >= w.left - 1 && r.left < w.right, sheet: !!document.querySelector(`${N} .nf-sheet`) }
    },
    [N, lastChapter],
  )
  check(
    'a chapter pressed plays the title from that chapter: the last of Frequently Asked’s opens it in the window, the sheet gone, at the page where that chapter begins, which is not its first',
    rd.reading && rd.title === 'Frequently Asked' && !/page 1( and 2)? of/.test(rd.page ?? '') && opened.found && opened.seen && !opened.sheet && rd.open === 'netflix',
    JSON.stringify({ page: rd.page, opened }),
  )
  await p.keyboard.press('Escape')
  await p.waitForTimeout(600)
  rd = await reader()
  check('shut, the home is there again with no sheet, the keyboard on that title’s tile', !rd.reading && rd.rows === 1 && rd.on === 'library:frequently-asked' && (await sheet()) === null, JSON.stringify(rd))
  // (Escape shuts the sheet, and the keyboard goes back to what opened it; a press beside it shuts it too)
  await p.locator(`${N} [data-bill-more]`).click()
  await p.waitForSelector(`${N} .nf-sheet`, { timeout: 5000 }).catch(() => {})
  await p.waitForTimeout(500)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(500)
  const escaped = { sheet: await sheet(), on: await on(), front: await front(p) }
  await p.locator(`${N} [data-bill-more]`).click()
  await p.waitForSelector(`${N} .nf-sheet`, { timeout: 5000 }).catch(() => {})
  await p.waitForTimeout(500)
  const frame = await p.locator(`${N} .ss-window`).boundingBox()
  await p.mouse.click(frame.x + 40, frame.y + 330)
  await p.waitForTimeout(500)
  const beside = await sheet()
  check('Escape shuts the sheet, the window still open and the keyboard back on More Info; a press beside the sheet shuts it too', escaped.sheet === null && escaped.on === 'more' && escaped.front === 'netflix' && beside === null, JSON.stringify({ escaped, beside }))

  // ---- My List: the titles a visitor has put by, kept in their own browser
  await p.locator(`${N} [data-bill-more]`).click()
  await p.waitForSelector(`${N} .nf-sheet`, { timeout: 5000 }).catch(() => {})
  await p.waitForTimeout(500)
  await p.locator(`${N} .nf-sheet [aria-label="Add Frequently Asked to My List"]`).click()
  await p.waitForTimeout(400)
  const added = { says: await p.evaluate((N) => document.querySelector(`${N} .nf-sheet__lead .nf-circ`)?.getAttribute('aria-label') ?? null, N), kept: await mineKept(p) }
  await p.keyboard.press('Escape')
  await p.waitForTimeout(500)
  // (and from a tile's card)
  await p.hover(`${N} .nf-row [data-title="library:the-portfolio"]`)
  await p.waitForSelector(`${N} .nf-pop`, { timeout: 4000 }).catch(() => {})
  await p.waitForTimeout(400)
  await p.locator(`${N} .nf-pop [aria-label="Add The Portfolio to My List"]`).click()
  await p.waitForTimeout(400)
  await p.mouse.move(5, 5)
  await p.waitForTimeout(500)
  all = await rows(p)
  check(
    'the plus on a title puts it in My List, and says so from then on: Frequently Asked from its sheet and The Portfolio from its card. The home has a second row for them, My List, in the order they were added, and they are kept in the visitor’s own browser',
    added.says === 'Remove Frequently Asked from My List' && added.kept === '{"titles":["frequently asked"]}' && said(all) === `${LIBRARY} / My List: Frequently Asked, The Portfolio` && (await mineKept(p)) === '{"titles":["frequently asked","the portfolio"]}',
    JSON.stringify({ added, rows: said(all), kept: await mineKept(p) }),
  )
  await p.locator(`${N} .nfbar__tab`, { hasText: 'My List' }).click()
  await p.waitForTimeout(900)
  await p.mouse.move(5, 5)
  const list = await p.evaluate((N) => {
    const w = document.querySelector(N)
    const page = w.querySelector('.nf-page')
    return {
      heading: page?.querySelector('h2')?.textContent ?? null,
      tiles: [...(page?.querySelectorAll('.nf-tile .nf-name') ?? [])].map((x) => x.textContent).join(', '),
      head: w.querySelectorAll('.nf-bill').length,
      rows: w.querySelectorAll('.nf-row').length,
    }
  }, N)
  const listed = await look(p).catch(() => null)
  const bar2 = await p.evaluate((N) => {
    const w = document.querySelector(N)
    const bar = w.querySelector('.ss-window__bar')
    return { presses: [...bar.querySelectorAll('.nfbar__tab')].map((x) => `${x.textContent.trim()}${x.getAttribute('aria-current') ? '*' : ''}`).join(' | '), solid: w.querySelector('.ss-window').hasAttribute('data-solid'), ground: getComputedStyle(bar).backgroundColor, view: w.querySelector('.nf').dataset.view }
  }, N)
  check(
    'My List in the bar is its own page, under its name, with those two titles as tiles and no head; the bar says that is where it is, and is solid there',
    list.heading === 'My List' && list.tiles === 'Frequently Asked, The Portfolio' && list.head === 0 && list.rows === 0 && bar2.presses === 'Home | My List*' && bar2.solid && bar2.ground === 'rgb(20, 20, 20)' && bar2.view === 'list' && listed === null,
    JSON.stringify({ list, bar2 }),
  )
  await axe(p, 'Netflix, My List')
  await p.locator(`${N} .nf-page [data-title="library:the-portfolio"]`).click()
  await p.waitForSelector(`${N} [data-reading] .rd`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  rd = await reader()
  await p.keyboard.press('Escape')
  await p.waitForTimeout(600)
  const backOn = await p.evaluate((N) => ({ view: document.querySelector(`${N} .nf`).dataset.view, on: document.activeElement?.dataset.title ?? null }), N)
  check('a title pressed there plays in the window as anywhere; shut, it is My List again, the keyboard on its tile', rd.reading && rd.title === 'The Portfolio' && rd.open === 'netflix' && backOn.view === 'list' && backOn.on === 'library:the-portfolio', JSON.stringify({ rd: [rd.reading, rd.title, rd.open], backOn }))
  // (kept: a reload has them still)
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  await p.mouse.move(5, 5)
  all = await rows(p)
  check('after a reload My List has them still, on the home, which is where the window opens', said(all) === `${LIBRARY} / My List: Frequently Asked, The Portfolio`, said(all))
  // (the tick takes a title out again: one from its card on the My List row, one from its sheet)
  await p.hover(`${N} .nf-row:nth-of-type(2) [data-title="library:the-portfolio"]`)
  await p.waitForSelector(`${N} .nf-pop`, { timeout: 4000 }).catch(() => {})
  await p.waitForTimeout(400)
  await p.locator(`${N} .nf-pop [aria-label="Remove The Portfolio from My List"]`).click()
  await p.waitForTimeout(400)
  await p.mouse.move(5, 5)
  await p.waitForTimeout(500)
  const one = said(await rows(p))
  await p.locator(`${N} [data-bill-more]`).click()
  await p.waitForSelector(`${N} .nf-sheet`, { timeout: 5000 }).catch(() => {})
  await p.waitForTimeout(500)
  await p.locator(`${N} .nf-sheet [aria-label="Remove Frequently Asked from My List"]`).click()
  await p.waitForTimeout(400)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(500)
  const none = said(await rows(p))
  await p.locator(`${N} .nfbar__tab`, { hasText: 'My List' }).click()
  await p.waitForTimeout(700)
  const empty = await p.evaluate((N) => document.querySelector(`${N} .nf-page .nf-none`)?.textContent ?? null, N)
  check(
    'the tick takes a title out again, from its card or its sheet: with one out the row has the other, with both out the row is gone, nothing is kept, and My List says it is empty in Netflix’s own words',
    one === `${LIBRARY} / My List: Frequently Asked` && none === LIBRARY && (await mineKept(p)) === '{"titles":[]}' && empty === 'You haven’t added any titles to your list yet.',
    JSON.stringify({ one, none, kept: await mineKept(p), empty }),
  )
  await axe(p, 'Netflix, My List with nothing in it')
  await p.locator(`${N} .nfbar__tab`, { hasText: 'Home' }).click()
  await p.waitForTimeout(700)
  check('Home in the bar leads back to the home', (await look(p)).presses === 'Home* | My List' && (await bill(p))?.count === '1 of 3', JSON.stringify(await bill(p)))

  // ---- closed, it opens at its beginning (os/reopen.ts): with a book open, with the sheet open, with the head turned
  await next(p)
  await p.locator(`${N} [data-title="library:frequently-asked"]`).click()
  await p.waitForSelector(`${N} [data-reading] .rd`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(700)
  const third = await reader()
  let events = await kept(p)
  check(
    'what was opened is counted where the desk counts it: Netflix as an app opened, and Preview not at all, since nothing of Netflix’s opens there',
    events.filter((e) => e.event === 'app_opened' && (e.app ?? e.props?.app) === 'netflix').length >= 1 && events.filter((e) => e.event === 'app_opened' && (e.app ?? e.props?.app) === 'preview').length === 0,
    JSON.stringify(events.map((e) => `${e.event}:${e.app ?? e.props?.app ?? ''}`)),
  )
  await shut(p, 'netflix')
  await p.locator('[data-desk="netflix"]').dblclick()
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  await p.mouse.move(5, 5)
  rd = await reader()
  head = await bill(p)
  check('closed with a book open and the head turned to its second title, Netflix opens on its home again, the first title featured', third.reading && third.title === 'Frequently Asked' && third.open === 'netflix' && !rd.reading && rd.rows === 1 && rd.front === 'netflix' && head?.count === '1 of 3', JSON.stringify({ third: [third.reading, third.title, third.open], rd, head: head?.count }))
  // (and with the sheet open: the window's own red light, pressed where it is, closes it)
  await p.locator(`${N} [data-bill-more]`).click()
  await p.waitForSelector(`${N} .nf-sheet`, { timeout: 5000 }).catch(() => {})
  await p.waitForTimeout(500)
  const closed = await p
    .locator(`${N} .wf__light[data-kind="close"]`)
    .click({ timeout: 4000 })
    .then(() => true)
    .catch(() => false)
  await p.waitForTimeout(600)
  const gone = !(await p.evaluate((N) => !!document.querySelector(`${N}[data-open]`), N))
  await p.locator('[data-desk="netflix"]').dblclick()
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  check('with More Info open the window’s red light, pressed, closes the window; opened again it is the home, with no sheet', closed && gone && (await sheet()) === null && (await reader()).rows === 1, JSON.stringify({ closed, gone }))
  check('through all of it no tab or window of the browser’s was opened either', pages.length === 0, JSON.stringify(pages))
  // ---- reopened, and kept with the desk
  await shut(p, 'netflix')
  for (const word of ['library', 'pdfs']) {
    await p.goto(BASE + `?still&empty&open=${word}`, { waitUntil: 'load' })
    await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 }).catch(() => {})
    await p.waitForTimeout(800)
    check(`asked for by another name, ?open=${word}, it is Netflix that opens, and the address is its own`, (await front(p)) === 'netflix' && /[?&]open=netflix$/.test(await p.evaluate(() => location.search)), await p.evaluate(() => location.search))
  }
  await p.goto(BASE + '?still&empty&open=documents', { waitUntil: 'load' })
  await p.waitForTimeout(1800)
  check('“documents” names it no longer (the documents went from it on 4 Dec): ?open=documents opens nothing of Netflix’s', !(await p.evaluate((N) => !!document.querySelector(`${N}[data-open]`), N)), await p.evaluate(() => location.search))
  await p.goto(BASE + '?still&empty&open=netflix', { waitUntil: 'load' })
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 }).catch(() => {})
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(800)
  check('a reload with it open has it open again, in front', (await front(p)) === 'netflix', String(await front(p)))
  check('nothing went wrong on the way (a visitor)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // ================= by itself: the titles take the head in turn, every eight seconds (nothing here is held still)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'empty&open=netflix' })
  p = t.page
  await p.waitForSelector(`${N}[data-open] .nf-bill`, { timeout: 20000 })
  await p.waitForTimeout(600)
  // (the pointer on it: it waits)
  await p.hover(`${N} .nf-bill__title`)
  await p.waitForTimeout(10000)
  const held = (await bill(p))?.count
  await p.mouse.move(5, 5)
  await p.waitForTimeout(10000)
  const turned = await bill(p)
  // (stepped by hand, it is the visitor's to turn from then on)
  await next(p)
  await p.mouse.move(5, 5)
  await p.waitForTimeout(10000)
  const stopped = (await bill(p))?.count
  check(
    'left alone the head turns to the next title by itself after eight seconds, with its own picture; it waits while the pointer is on it; and once it has been stepped by hand it turns no more by itself',
    held === '1 of 3' && turned?.count === '2 of 3' && turned.title === 'In Their Words' && turned.pic === 'netflix/in-their-words-hero.webp' && turned.shown === 1 && stopped === '3 of 3',
    JSON.stringify({ held, turned: turned && [turned.count, turned.title, turned.pic, turned.shown], stopped }),
  )
  check('nothing went wrong on the way (turning by itself)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // ================= an LP: the same home. The Updates folder's documents are not in it (they are in the folder)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await logInLP(p)
  await p.locator('[data-desk="netflix"]').dblclick()
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 })
  await p.waitForTimeout(1200)
  all = await rows(p)
  check('to an LP it is the same one row, the Library: none of the Updates folder’s documents is in it, theirs or anyone’s', said(all) === LIBRARY, said(all))
  await p.locator(`${N} [data-title="library:in-their-words"]`).click()
  await p.waitForSelector(`${N} [data-reading] .rd`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  const lp = await p.evaluate(([N, P]) => ({ reading: document.querySelector(`${N} .ss-window`).hasAttribute('data-reading'), title: document.querySelector(`${N} .rdbar__title`)?.textContent ?? null, open: [...document.querySelectorAll('.wf[data-open]')].map((x) => x.dataset.app).join(' '), preview: !!document.querySelector(`${P}[data-open]`) }), [N, P])
  check('an LP reads one in the window too, with no other window', lp.reading && lp.title === 'In Their Words' && lp.open === 'netflix' && !lp.preview, JSON.stringify(lp))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(600)
  await p.mouse.move(5, 5)
  await axe(p, 'Netflix, an LP')
  check('nothing went wrong on the way (an LP)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // ================= less motion: nothing turns by itself, and nothing eases
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'empty&open=netflix', reducedMotion: true })
  p = t.page
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 })
  await p.waitForTimeout(600)
  await p.mouse.move(5, 5)
  await p.waitForTimeout(10000)
  const calm = (await bill(p))?.count
  await p.hover(`${N} [data-title="library:frequently-asked"]`)
  await p.waitForSelector(`${N} .nf-pop`, { timeout: 4000 }).catch(() => {})
  await p.waitForTimeout(300)
  const still = await p.evaluate((N) => {
    const pop = document.querySelector(`${N} .nf-pop`)
    const pic = document.querySelector(`${N} .nf-bill__pic`)
    return { card: !!pop, grows: pop ? getComputedStyle(pop).animationName : null, eases: getComputedStyle(pic).transitionDuration, bar: getComputedStyle(document.querySelector(`${N} .ss-window__bar`)).transitionDuration }
  }, N)
  check('with less motion the head does not turn by itself (the arrows are there to turn it); a tile’s card is there at once, without growing, and nothing eases', calm === '1 of 3' && still.card && still.grows === 'none' && still.eases === '0s' && still.bar === '0s', JSON.stringify({ calm, still }))
  await t.ctx.close()

  // ================= 2002: Netflix was not there yet
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&open=netflix' })
  p = t.page
  await p.waitForTimeout(2500)
  const then = await p.evaluate(() => ({ era: document.querySelector('.os')?.dataset.era ?? null, icon: !!document.querySelector('[data-desk="netflix"]'), box: document.querySelector('.wf[data-open] .notyet__box')?.textContent.replace(/\s+/g, ' ').trim() ?? null, rows: document.querySelectorAll('.nf-row, .nf-bill').length }))
  check('in 2002 it is not on the desk, and asked for by its address it says it is not there yet, with nothing of it in the window', then.era === '2002' && !then.icon && /Netflix/.test(then.box ?? '') && then.rows === 0, JSON.stringify(then))
  await t.ctx.close()

  // ================= a phone: it is the desk's alone
  t = await A.open(browser, { device: 'iphone', base: BASE, query: 'open=netflix' })
  p = t.page
  await p.waitForTimeout(2500)
  const phone = await p.evaluate(() => ({ netflix: document.querySelectorAll('.nf, .nfwin').length }))
  check('on a phone, ?open=netflix names nothing: the phone is as it is, with nothing of Netflix, and nothing goes wrong', /^phone/.test(await A.layout(p)) && phone.netflix === 0 && A.realErrors(t.errors).length === 0, JSON.stringify({ phone, errors: A.realErrors(t.errors) }))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})()
