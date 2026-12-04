// Netflix (Dom, 3 Dec: "Create a Netflix app called Netflix that will contain the PDFs. Can use Apple TV styling or
// Netflix (they're very similar)"; and 4 Dec: "Remove the Netflix logo everywhere. Call this app Netflix by word in the
// top left like all the other apps. Remove Documents from this app. Just keep the Library - everything should open
// in-app rather than in a new window"). A window of the desk (src/apps/Netflix.tsx), its icon out on the desk after
// YouTube's, beside it. What is in it is the Library and nothing else: the three editions that were read in Read
// (src/data/editions.ts), each a tile, sixteen by nine, its title on its colour and under it. A tile pressed is read
// in Netflix's own window, with the way back to the row; no other window opens. Nothing of it is Netflix's mark: the
// icon, the bar, the tiles. Here: the icon, the window, the row for a visitor and for an LP, the keyboard, reading,
// less motion, what is counted, 2002, a phone, and axe.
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
            return {
              id: tile.dataset.title,
              title: tile.querySelector('.nf-name').textContent,
              size: `${Math.round(r.width)}x${Math.round(r.height)}`,
              round: getComputedStyle(pic).borderRadius,
              // (nothing drawn in a tile but its title: no picture, and no mark at its corner)
              drawn: pic.querySelectorAll('img, svg').length,
              plain: pic.hasAttribute('data-plain'),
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
  const said = (all) => all.map((row) => `${row.name}: ${row.tiles.map((x) => x.title).join(', ')}`).join(' / ')
  const shut = async (p, app) => {
    await p.evaluate((sel) => document.querySelector(`${sel} button[aria-label^="Close"]`)?.click(), `.wf[data-app="${app}"]`)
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
  // ================= a visitor: the icon, the window, and its row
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
      // (what it is: one red shape, a triangle, on its black tile. The N was three: two stems in a deeper red, #b1060f, and the ribbon)
      play: me?.querySelectorAll('svg path[data-play]').length ?? 0,
      shapes: fills.length,
      fills: [...new Set(fills)].join(' '),
    }
  })
  check('Netflix’s icon is out on the desk, after YouTube’s and beside it, called “Netflix, desktop icon”, drawn, with its name under it; it is not in the Dock', icon.after === 'youtube' && icon.says === 'Netflix, desktop icon' && icon.drawn && icon.name === 'Netflix' && icon.beside && !icon.dock, JSON.stringify(icon))
  check('its icon is not Netflix’s N: a black tile with one red triangle on it, and nothing in the N’s deeper red', icon.play === 1 && icon.shapes === 2 && icon.fills === '#000 #e50914', JSON.stringify(icon))
  await p.locator('[data-desk="netflix"]').dblclick()
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 })
  await p.waitForTimeout(1200)
  const win = await p.evaluate((N) => {
    const w = document.querySelector(N)
    const r = w.getBoundingClientRect()
    const bar = w.querySelector('.ss-window__bar')
    const name = w.querySelector('.nfbar__name')
    const lights = w.querySelector('.wf__lights, .ss-window__lights')?.getBoundingClientRect() ?? null
    const n = name?.getBoundingClientRect() ?? null
    const b = bar.getBoundingClientRect()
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
      // (nothing drawn in the bar but the window's lights; and no mark anywhere in the window)
      drawn: [...bar.querySelectorAll('svg, img')].filter((x) => !x.closest('.wf__lights, .ss-window__lights, [class*="light"]')).length,
      mark: w.querySelectorAll('.nfbar__mark, .nf-plain__n, [role="img"][aria-label="Netflix"]').length,
      presses: [...bar.querySelectorAll('button, a, input, [role=button]')].filter((x) => !x.closest('.wf__lights') && !x.classList.contains('wf__light')).length,
      title: document.title,
      at: location.search,
    }
  }, N)
  check('pressed twice, it opens in front, 1100 by 664 as YouTube’s does, under its name, with its own address', win.size === '1100x664' && (await front(p)) === 'netflix' && /^Netflix/.test(win.title) && /[?&]open=netflix$/.test(win.at), JSON.stringify(win))
  check(
    'it is a near-black, #141414, with white words in the site’s own face; its bar, 60 high as a store’s is, has the app’s name as a word, “Netflix”, at its left after the lights, level with them, in the letters the stores’ names have (17px, bold, #f5f5f7), and nothing to press but the lights',
    win.ground === 'rgb(20, 20, 20)' && win.ink === 'rgb(255, 255, 255)' && win.face === 'Inter Variable' && win.name === 'Netflix' && win.type === '17px 700 rgb(245, 245, 247)' && win.left && win.level && win.bar === 60 && win.presses === 0,
    JSON.stringify(win),
  )
  check('nothing in the window is Netflix’s mark: nothing is drawn in its bar, and no N is anywhere in it', win.drawn === 0 && win.mark === 0, JSON.stringify({ drawn: win.drawn, mark: win.mark }))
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
  let all = await rows(p)
  check('it has one row, Library: what Read’s Library held, Frequently Asked, In Their Words and The Portfolio. There is no Documents and no Updates; the row is named by its heading', said(all) === LIBRARY && all.every((row) => row.named === row.name), said(all))
  const lib = all[0]?.tiles ?? []
  check(
    'each tile is sixteen by nine, 240 by 135, rounded, with its title written under it',
    lib.length === 3 && lib.every((x) => x.size === '240x135' && x.round === '6px' && x.says.startsWith(x.title)),
    JSON.stringify(lib.map((x) => [x.title, x.size, x.round])),
  )
  const tones = await p.evaluate((N) => [...document.querySelectorAll(`${N} [data-title^="library:"] .nf-plain`)].map((el) => (getComputedStyle(el).backgroundImage.match(/rgb\([^)]+\)/) ?? [''])[0]), N)
  check(
    'the tiles are their titles, each on the colour its cover had on Read’s shelf (navy, maroon, green), with nothing else drawn in them; each says to a screen reader where it is in the row and that it opens here',
    lib.every((x) => x.plain && x.drawn === 0) && lib.map((x) => x.id).join() === 'library:frequently-asked,library:in-their-words,library:the-portfolio' && lib[0].says === 'Frequently Asked, 1 of 3. Opens here, to read' && lib[1].says === 'In Their Words, 2 of 3. Opens here, to read' && tones.join() === 'rgb(31, 58, 95),rgb(90, 42, 60),rgb(47, 74, 58)',
    JSON.stringify({ lib: lib.map((x) => [x.id, x.says, x.plain, x.drawn]), tones }),
  )
  // (a row whose things all fit has no chevrons; under the pointer a tile comes forward)
  check('the row fits the window, and has no chevrons', (await p.locator(`${N} .nf-chev:visible`).count()) === 0, String(await p.locator(`${N} .nf-chev:visible`).count()))
  await p.hover(`${N} [data-title="library:in-their-words"]`)
  await p.waitForTimeout(500)
  const lifted = await p.evaluate((N) => {
    const tile = document.querySelector(`${N} [data-title="library:in-their-words"]`)
    const m = new DOMMatrix(getComputedStyle(tile).transform)
    return { scale: Math.round(m.a * 100) / 100, over: getComputedStyle(tile).zIndex }
  }, N)
  check('under the pointer a tile comes forward, a little larger, over its neighbours', lifted.scale === 1.06 && lifted.over === '1', JSON.stringify(lifted))
  await p.mouse.move(5, 5)
  await axe(p, 'Netflix, a visitor')
  // ---- the keyboard: one stop for the row; the arrows along it; Home and End to its ends
  await p.locator(`${N} .nf`).focus()
  await p.keyboard.press('Tab')
  const keys = []
  const on = () => p.evaluate(() => document.activeElement?.dataset.title ?? document.activeElement?.className ?? null)
  keys.push(await on())
  await p.keyboard.press('ArrowRight')
  keys.push(await on())
  await p.keyboard.press('ArrowRight')
  keys.push(await on())
  await p.keyboard.press('ArrowRight')
  keys.push(await on())
  await p.keyboard.press('ArrowLeft')
  keys.push(await on())
  await p.keyboard.press('Home')
  keys.push(await on())
  await p.keyboard.press('End')
  keys.push(await on())
  await p.keyboard.press('ArrowLeft')
  keys.push(await on())
  check(
    'with the keyboard: Tab comes to the row’s first tile; Right goes along it and stops at its end, Left comes back; Home and End go to its ends',
    keys.join(' ') === 'library:frequently-asked library:in-their-words library:the-portfolio library:the-portfolio library:in-their-words library:frequently-asked library:the-portfolio library:in-their-words',
    keys.join(' '),
  )
  // ---- reading (Dom, 4 Dec: "everything should open in-app rather than in a new window"; and, of the lock one of them
  // had in Read, 3 Dec, "Remove this. We're keeping all PDFs public at launch"): a tile pressed is read in the reader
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
  // (the keyboard is on In Their Words: Enter opens it)
  await p.keyboard.press('Enter')
  await p.waitForSelector(`${N} [data-reading] .rd`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  let rd = await reader()
  check(
    'In Their Words, opened by a visitor with Enter on its tile, is read in Netflix’s own window, at its first page: nobody is asked to log in, Preview is not opened and no other window is, and the window is the reader’s black, with the book’s name in its bar and “Netflix” as the way back, where the name was',
    rd.reading && rd.back === 'Back to Netflix' && rd.title === 'In Their Words' && /^In Their Words: page 1( and 2)? of \d+$/.test(rd.page ?? '') && rd.rows === 0 && rd.name === null && rd.ground === 'rgb(0, 0, 0)' && rd.front === 'netflix' && !rd.preview && rd.open === 'netflix' && !rd.login && pages.length === 0,
    JSON.stringify({ rd, pages }),
  )
  await axe(p, 'Netflix, one of the Library’s being read')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(600)
  rd = await reader()
  check('Escape shuts the book: the row is there again, as it was, under the app’s name, and the keyboard is on the tile it was opened from', !rd.reading && rd.rows === 1 && rd.name === 'Netflix' && rd.on === 'library:in-their-words' && rd.front === 'netflix', JSON.stringify(rd))
  // (with the pointer: a tile pressed opens it; the bar's way back shuts it)
  await p.locator(`${N} [data-title="library:the-portfolio"]`).click()
  await p.waitForSelector(`${N} [data-reading] .rd`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  rd = await reader()
  const portfolio = rd.reading && rd.title === 'The Portfolio' && !rd.login && rd.open === 'netflix' && !rd.preview
  await p.locator(`${N} .rd-back`).click()
  await p.waitForTimeout(600)
  rd = await reader()
  check('The Portfolio opens the same way, pressed, with nothing asked and no other window; “Netflix” in its bar leads back to the row, the keyboard on its tile', portfolio && !rd.reading && rd.rows === 1 && rd.on === 'library:the-portfolio', JSON.stringify({ portfolio, rd }))
  // (closed with a book open, the window opens on its row again, as every window opens at its beginning)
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
  rd = await reader()
  check('Frequently Asked opens too, in the window; and closed with a book open, Netflix opens on its row again', third.reading && third.title === 'Frequently Asked' && third.open === 'netflix' && !rd.reading && rd.rows === 1 && rd.front === 'netflix', JSON.stringify({ third: [third.reading, third.title, third.open], rd }))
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

  // ================= an LP: the same row. The Updates folder's documents are not in it (they are in the folder)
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
  await axe(p, 'Netflix, an LP')
  check('nothing went wrong on the way (an LP)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // ================= less motion: nothing moves
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=netflix', reducedMotion: true })
  p = t.page
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 })
  await p.waitForTimeout(1200)
  await p.hover(`${N} [data-title="library:frequently-asked"]`)
  await p.waitForTimeout(400)
  const still = await p.evaluate((N) => {
    const tile = document.querySelector(`${N} [data-title="library:frequently-asked"]`)
    return { transform: getComputedStyle(tile).transform, ease: getComputedStyle(tile).transitionDuration }
  }, N)
  check('with less motion a tile under the pointer does not move or grow, and nothing eases', still.transform === 'none' && still.ease === '0s', JSON.stringify(still))
  await t.ctx.close()

  // ================= 2002: Netflix was not there yet
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&open=netflix' })
  p = t.page
  await p.waitForTimeout(2500)
  const then = await p.evaluate(() => ({ era: document.querySelector('.os')?.dataset.era ?? null, icon: !!document.querySelector('[data-desk="netflix"]'), box: document.querySelector('.wf[data-open] .notyet__box')?.textContent.replace(/\s+/g, ' ').trim() ?? null, rows: document.querySelectorAll('.nf-row').length }))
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
