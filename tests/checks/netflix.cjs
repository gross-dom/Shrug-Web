// Netflix (Dom, 3 Dec: "Create a Netflix app called Netflix that will contain the PDFs. Can use Apple TV styling or
// Netflix (they're very similar). Titles + Landscape display images, click and view in the PDF viewer we already
// have"). A window of the desk (src/apps/Netflix.tsx), its icon out on the desk after YouTube's, beside it. What is in
// it is every document that opens in Preview, from one list (src/data/netflix.ts): the One-pager and Notable Owners,
// anyone's, and the Updates folder's documents, as the folder shows them to whoever is looking. Each is a tile: a
// landscape picture, sixteen by nine, and its title under it. A tile pressed opens its document in Preview, in front,
// with Netflix left behind it. Here: the icon, the window, the rows for a visitor and for an LP, a tile opening the
// right document, the keyboard, the chevrons, less motion, what is counted, 2002, a phone, and axe.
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
            const img = pic.querySelector('img')
            return {
              id: tile.dataset.title,
              title: tile.querySelector('.nf-name').textContent,
              size: `${Math.round(r.width)}x${Math.round(r.height)}`,
              round: getComputedStyle(pic).borderRadius,
              src: img ? img.getAttribute('src').split('/').slice(-2).join('/') : null,
              shown: !!img && img.complete && img.naturalWidth >= 2 * Math.round(r.width) && Math.abs(img.naturalWidth / img.naturalHeight - 16 / 9) < 0.01,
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
  /** What Preview has open, and whether Netflix is still open behind it. */
  const preview = (p) => p.evaluate(([P, N]) => ({ front: document.querySelector('.wf[data-active]')?.dataset.app ?? null, name: document.querySelector(`${P}[data-open] .pvbar__title b`)?.textContent ?? null, behind: !!document.querySelector(`${N}[data-open]`) }), [P, N])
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

  // ================= a visitor: the icon, the window, and its rows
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
    return {
      after: items[at - 1]?.dataset.desk ?? null,
      says: me?.getAttribute('aria-label') ?? null,
      drawn: !!me?.querySelector('svg'),
      name: me?.textContent.trim() ?? null,
      beside: !!a && !!b && (Math.abs(a.left - b.left) < 2 || Math.abs(a.top - b.top) < 2) && Math.hypot(a.left - b.left, a.top - b.top) < 160,
      dock: !!document.querySelector('.dock [data-dock-app="netflix"]'),
    }
  })
  check('Netflix’s icon is out on the desk, after YouTube’s and beside it, called “Netflix, desktop icon”, drawn, with its name under it; it is not in the Dock', icon.after === 'youtube' && icon.says === 'Netflix, desktop icon' && icon.drawn && icon.name === 'Netflix' && icon.beside && !icon.dock, JSON.stringify(icon))
  await p.locator('[data-desk="netflix"]').dblclick()
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 })
  await p.waitForTimeout(1200)
  const win = await p.evaluate((N) => {
    const w = document.querySelector(N)
    const r = w.getBoundingClientRect()
    const bar = w.querySelector('.ss-window__bar')
    const mark = w.querySelector('.nfbar__mark')
    return {
      size: `${Math.round(r.width)}x${Math.round(r.height)}`,
      ground: getComputedStyle(w.querySelector('.ss-window')).backgroundColor,
      ink: getComputedStyle(w.querySelector('.nf-row h2')).color,
      face: getComputedStyle(w.querySelector('.nf-row h2')).fontFamily.split(',')[0].replace(/["']/g, ''),
      mark: mark?.getAttribute('aria-label') ?? null,
      red: [...(mark?.querySelectorAll('path') ?? [])].map((x) => x.getAttribute('fill')).includes('#e50914'),
      presses: [...bar.querySelectorAll('button, a, input, [role=button]')].filter((x) => !x.closest('.wf__lights') && !x.classList.contains('wf__light')).length,
      title: document.title,
      at: location.search,
    }
  }, N)
  check('pressed twice, it opens in front, 1100 by 664 as YouTube’s does, under its name, with its own address', win.size === '1100x664' && (await front(p)) === 'netflix' && /^Netflix/.test(win.title) && /[?&]open=netflix$/.test(win.at), JSON.stringify(win))
  check(
    'it is Netflix’s near-black, #141414, with white words in the site’s own face; its bar has the N, in Netflix’s red, called Netflix, and nothing to press but the lights',
    win.ground === 'rgb(20, 20, 20)' && win.ink === 'rgb(255, 255, 255)' && win.face === 'Inter Variable' && win.mark === 'Netflix' && win.red && win.presses === 0,
    JSON.stringify(win),
  )
  let all = await rows(p)
  check('to a visitor it has three rows: Documents, the One-pager and Notable Owners; Updates, the one for everyone, Shrug Capital Update; and Library, what Read’s Library held, Frequently Asked, In Their Words and The Portfolio. Each row is named by its heading', said(all) === 'Documents: One-pager, Notable Owners / Updates: Shrug Capital Update / Library: Frequently Asked, In Their Words, The Portfolio' && all.every((row) => row.named === row.name), said(all))
  const tiles = all.flatMap((row) => row.tiles)
  check(
    'each tile is a picture sixteen by nine, 240 by 135, rounded, with its title written under it',
    tiles.every((x) => x.size === '240x135' && x.round === '6px' && x.says.startsWith(x.title)),
    JSON.stringify(tiles.map((x) => [x.title, x.size, x.round])),
  )
  check(
    'the One-pager and Notable Owners are pictures of their own pages, at twice the tile’s size and sixteen by nine; the update, a document that is fetched only when it is opened, is a plain dark tile with its title',
    tiles[0].src === 'netflix/one-pager.webp' && tiles[0].shown && tiles[1].src === 'netflix/notable-owners.webp' && tiles[1].shown && tiles[2].src === null && tiles[2].plain,
    JSON.stringify(tiles.map((x) => [x.title, x.src, x.shown, x.plain])),
  )
  check('a tile says to a screen reader where it is in its row and that it opens in Preview', tiles[0].says === 'One-pager, 1 of 2. Opens in Preview' && tiles[2].says === 'Shrug Capital Update, 1 of 1. Opens in Preview', JSON.stringify(tiles.map((x) => x.says)))
  // (a row whose things all fit has no chevrons; under the pointer a tile comes forward)
  check('a row that fits the window has no chevrons', (await p.locator(`${N} .nf-chev:visible`).count()) === 0, String(await p.locator(`${N} .nf-chev:visible`).count()))
  await p.hover(`${N} [data-title="notable-owners"]`)
  await p.waitForTimeout(500)
  const lifted = await p.evaluate((N) => {
    const tile = document.querySelector(`${N} [data-title="notable-owners"]`)
    const m = new DOMMatrix(getComputedStyle(tile).transform)
    return { scale: Math.round(m.a * 100) / 100, over: getComputedStyle(tile).zIndex }
  }, N)
  check('under the pointer a tile comes forward, a little larger, over its neighbours', lifted.scale === 1.06 && lifted.over === '1', JSON.stringify(lifted))
  await axe(p, 'Netflix, a visitor')
  // ---- a tile pressed: its document in Preview, in front, Netflix behind it
  const opened = []
  for (const id of ['one-pager', 'notable-owners', 'update:update-capital']) {
    const sel = `${N} [data-title="${id}"]`
    const from = await p
      .locator(sel)
      .first()
      .evaluate((el) => {
        const r = el.querySelector('.nf-pic').getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      })
    // (Preview's window comes out of the tile: as it begins, it is about the tile's middle. It is looked at on the
    // first frames it is there, from inside the page: looked at once its title was there, a slow run found it grown)
    await p.waitForSelector(`${P}[data-open]`, { state: 'detached', timeout: 5000 }).catch(() => {})
    await p.evaluate((P) => {
      window.__growing = null
      let frames = 0
      const look = () => {
        const el = document.querySelector(`${P}[data-open]`)
        const r = el?.getBoundingClientRect()
        // (the smallest it is seen in its first frames: the frame it begins on)
        if (r && r.width > 0) {
          frames += 1
          if (!window.__growing || r.width < window.__growing.w) window.__growing = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }
        }
        if (frames < 12) requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    }, P)
    await p.locator(sel).first().click()
    await p.waitForSelector(`${P}[data-open] .pvbar__title b`, { timeout: 20000 })
    const growing = (await p.evaluate(() => window.__growing)) ?? { x: 0, y: 0, w: 9999 }
    await p.waitForTimeout(1500)
    opened.push({ id, ...(await preview(p)), from, growing })
    await shut(p, 'preview')
  }
  check('pressed, the One-pager opens in Preview, in front, with Netflix left open behind it', opened[0].name === 'One-pager.pdf' && opened[0].front === 'preview' && opened[0].behind, JSON.stringify(opened[0]))
  check('Notable Owners opens in Preview, in front, with Netflix behind it', opened[1].name === 'Notable Owners.pdf' && opened[1].front === 'preview' && opened[1].behind, JSON.stringify(opened[1]))
  check('Shrug Capital Update opens in Preview, in front, with Netflix behind it', opened[2].name === 'Shrug Capital Update.pdf' && opened[2].front === 'preview' && opened[2].behind, JSON.stringify(opened[2]))
  check(
    'Preview’s window grows out of the tile pressed: as it begins, it is smaller than it will be and nearer the tile than its own middle',
    opened.every((x) => x.growing.w < 600 && Math.hypot(x.growing.x - x.from.x, x.growing.y - x.from.y) < 260),
    JSON.stringify(opened.map((x) => [x.from, x.growing])),
  )
  let events = await kept(p)
  check(
    'what was opened is counted where the desk counts it: Netflix once, as an app opened; Preview as an app opened; the update as an update opened',
    events.filter((e) => e.event === 'app_opened' && (e.app ?? e.props?.app) === 'netflix').length === 1 && events.filter((e) => e.event === 'app_opened' && (e.app ?? e.props?.app) === 'preview').length >= 1 && events.filter((e) => e.event === 'update_opened').length === 1,
    JSON.stringify(events.map((e) => `${e.event}:${e.app ?? e.props?.app ?? ''}`)),
  )
  // ---- the keyboard: one stop for a row; the arrows along it; Tab to the next row; Enter opens
  await p.locator(`${N} .nf`).focus()
  await p.keyboard.press('Tab')
  const keys = []
  const on = () => p.evaluate(() => document.activeElement?.dataset.title ?? document.activeElement?.className ?? null)
  // (a row's one stop is the tile it was last on: Notable Owners, pressed above. Home goes to the row's first)
  keys.push(await on())
  await p.keyboard.press('Home')
  keys.push(await on())
  await p.keyboard.press('ArrowRight')
  keys.push(await on())
  await p.keyboard.press('ArrowRight')
  keys.push(await on())
  await p.keyboard.press('ArrowLeft')
  keys.push(await on())
  await p.keyboard.press('Tab')
  keys.push(await on())
  await p.keyboard.press('Shift+Tab')
  keys.push(await on())
  check(
    'with the keyboard: Tab comes to the tile the row was last on, and Home to its first; Right goes along it and stops at its end, Left comes back; Tab goes to the next row, and Shift+Tab back to the tile that was left',
    keys.join(' ') === 'notable-owners one-pager notable-owners notable-owners one-pager update:update-capital one-pager',
    keys.join(' '),
  )
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('Enter')
  await p.waitForSelector(`${P}[data-open] .pvbar__title b`, { timeout: 20000 })
  await p.waitForTimeout(1200)
  const entered = await preview(p)
  check('Enter on a tile opens its document in Preview, in front', entered.name === 'Notable Owners.pdf' && entered.front === 'preview' && entered.behind, JSON.stringify(entered))
  await shut(p, 'preview')
  // ---- the Library (Dom, 3 Dec: "Remove Library from Read and keep this to books only", and Netflix "will contain the
  // PDFs"; and, of the lock one of them had in Read, "Remove this. We're keeping all PDFs public at launch"): the three
  // that were read in Read are a row here, anyone's to read, in the reader they had, which takes Netflix's own window
  const lib = all[2]?.tiles ?? []
  const tones = await p.evaluate((N) => [...document.querySelectorAll(`${N} [data-title^="library:"] .nf-plain`)].map((el) => (getComputedStyle(el).backgroundImage.match(/rgb\([^)]+\)/) ?? [''])[0]), N)
  check(
    'its Library tiles are their titles, each on the colour its cover had on Read’s shelf (navy, maroon, green), and say that they open here',
    lib.length === 3 && lib.every((x) => x.plain && x.src === null && x.size === '240x135') && lib.map((x) => x.id).join() === 'library:frequently-asked,library:in-their-words,library:the-portfolio' && lib[1].says === 'In Their Words, 2 of 3. Opens here, to read' && tones.join() === 'rgb(31, 58, 95),rgb(90, 42, 60),rgb(47, 74, 58)',
    JSON.stringify({ lib: lib.map((x) => [x.id, x.says, x.plain]), tones }),
  )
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
          mark: !!w.querySelector('.nfbar__mark'),
          ground: getComputedStyle(win).backgroundColor,
          front: document.querySelector('.wf[data-active]')?.dataset.app ?? null,
          preview: !!document.querySelector(`${P}[data-open]`),
          login: !!document.querySelector('.account'),
          on: document.activeElement?.dataset.title ?? null,
        }
      },
      [N, P],
    )
  await p.locator(`${N} [data-title="library:in-their-words"]`).click()
  await p.waitForSelector(`${N} [data-reading] .rd`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  let rd = await reader()
  check(
    'In Their Words, pressed by a visitor, opens to read in Netflix’s own window, at its first page: nobody is asked to log in, Preview is not opened, and the window is the reader’s black, with the book’s name in its bar and “Netflix” as the way back, where the N was',
    rd.reading && rd.back === 'Back to Netflix' && rd.title === 'In Their Words' && /^In Their Words: page 1( and 2)? of \d+$/.test(rd.page ?? '') && rd.rows === 0 && !rd.mark && rd.ground === 'rgb(0, 0, 0)' && rd.front === 'netflix' && !rd.preview && !rd.login,
    JSON.stringify(rd),
  )
  await axe(p, 'Netflix, one of the Library’s being read')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(600)
  rd = await reader()
  check('Escape shuts the book: the rows are there again, as they were, and the keyboard is on the tile it was opened from', !rd.reading && rd.rows === 3 && rd.mark && rd.on === 'library:in-their-words' && rd.front === 'netflix', JSON.stringify(rd))
  // (with the keyboard: Enter on the tile opens it; the bar's way back shuts it)
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('Enter')
  await p.waitForSelector(`${N} [data-reading] .rd`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  rd = await reader()
  const portfolio = rd.reading && rd.title === 'The Portfolio' && !rd.login
  await p.locator(`${N} .rd-back`).click()
  await p.waitForTimeout(600)
  rd = await reader()
  check('The Portfolio opens the same way, by Enter on its tile, with nothing asked; “Netflix” in its bar leads back to the rows, the keyboard on its tile', portfolio && !rd.reading && rd.rows === 3 && rd.on === 'library:the-portfolio', JSON.stringify({ portfolio, rd }))
  // (closed with a book open, the window opens on its rows again, as every window opens at its beginning)
  await p.locator(`${N} [data-title="library:frequently-asked"]`).click()
  await p.waitForSelector(`${N} [data-reading] .rd`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(700)
  const third = await reader()
  await shut(p, 'netflix')
  await p.locator('[data-desk="netflix"]').dblclick()
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(900)
  rd = await reader()
  check('Frequently Asked opens too; and closed with a book open, Netflix opens on its rows again', third.reading && third.title === 'Frequently Asked' && !rd.reading && rd.rows === 3 && rd.front === 'netflix', JSON.stringify({ third: [third.reading, third.title], rd }))
  // ---- reopened, and kept with the desk
  await shut(p, 'netflix')
  await p.goto(BASE + '?still&empty&open=documents', { waitUntil: 'load' })
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(800)
  check('asked for by another name, ?open=documents, it is Netflix that opens, and the address is its own', (await front(p)) === 'netflix' && /[?&]open=netflix$/.test(await p.evaluate(() => location.search)), await p.evaluate(() => location.search))
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(800)
  check('a reload with it open has it open again, in front', (await front(p)) === 'netflix', String(await front(p)))
  check('nothing went wrong on the way (a visitor)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // ================= an LP: theirs, under the folder's headings, in its order
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await logInLP(p)
  await p.locator('[data-desk="netflix"]').dblclick()
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 })
  await p.waitForTimeout(1200)
  all = await rows(p)
  check(
    'to an LP, Updates is theirs and the one for everyone: Shrug Capital Update, then Update 1 to 4, in the folder’s order (one of another fund’s they may ask for there is in it; one closed to them is not)',
    said(all) === 'Documents: One-pager, Notable Owners / Updates: Shrug Capital Update, Update 1, Update 2, Update 3, Update 4 / Library: Frequently Asked, In Their Words, The Portfolio',
    said(all),
  )
  check(
    'each update is a plain dark tile, sixteen by nine, with its title',
    all[1].tiles.every((x) => x.plain && x.size === '240x135'),
    JSON.stringify(all[1].tiles.map((x) => [x.title, x.plain, x.size])),
  )
  // ---- the chevrons: the row runs off the window's right edge, and they bring the rest across
  const rail = () =>
    p.evaluate((N) => {
      const row = document.querySelectorAll(`${N} .nf-row`)[1]
      const line = row.querySelector('.nf-line')
      const on = row.querySelector('.nf-chev--on')
      const back = row.querySelector('.nf-chev--back')
      const r = on.getBoundingClientRect()
      return {
        left: Math.round(line.scrollLeft),
        more: line.scrollWidth > line.clientWidth,
        on: !on.hidden,
        back: !back.hidden,
        round: getComputedStyle(on).borderRadius,
        size: `${Math.round(r.width)}x${Math.round(r.height)}`,
        named: [on.getAttribute('aria-label'), back.getAttribute('aria-label')].join(' / '),
        stops: [on.tabIndex, back.tabIndex].join(' '),
      }
    }, N)
  let r1 = await rail()
  check(
    'Updates runs off the window’s right edge, and has a round chevron at its right, “More of Updates”, and none at its left; the chevrons are for the pointer, out of the Tab order',
    r1.more && r1.on && !r1.back && r1.round === '50%' && r1.size === '40x40' && r1.named === 'More of Updates / Back along Updates' && r1.stops === '-1 -1' && r1.left === 0,
    JSON.stringify(r1),
  )
  await p.locator(`${N} .nf-row >> nth=1`).locator('.nf-chev--on').click()
  await p.waitForTimeout(900)
  const r2 = await rail()
  check('pressed, the row moves across, and the chevron back is there', r2.left > 0 && r2.back, JSON.stringify(r2))
  await p.locator(`${N} .nf-row >> nth=1`).locator('.nf-chev--back').click()
  await p.waitForTimeout(900)
  const r3 = await rail()
  check('and back again, to its beginning', r3.left === 0 && !r3.back && r3.on, JSON.stringify(r3))
  // (and the trackpad: a sideways scroll over the row moves it)
  await p.locator(`${N} .nf-row >> nth=1`).locator('.nf-line').hover()
  await p.mouse.wheel(300, 0)
  await p.waitForTimeout(600)
  const r4 = await rail()
  check('a sideways scroll over the row, as a trackpad gives, moves it too', r4.left > 0, JSON.stringify(r4))
  // (the arrows bring the tile they come to into the window)
  await p.locator(`${N} .nf-row >> nth=1`).locator('.nf-tile').first().focus()
  for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowRight')
  await p.waitForTimeout(800)
  const last = await p.evaluate((N) => {
    const el = document.activeElement
    const line = el.closest('.nf-line').getBoundingClientRect()
    const r = el.getBoundingClientRect()
    return { on: el.dataset.title, whole: r.left >= line.left - 1 && r.right <= line.right + 1 }
  }, N)
  check('the arrows go to the row’s last tile, and bring it whole into the window', last.on === 'update:update-4' && last.whole, JSON.stringify(last))
  await p.keyboard.press('Enter')
  await p.waitForSelector(`${P}[data-open] .pvbar__title b`, { timeout: 20000 })
  await p.waitForTimeout(1500)
  const lp = await preview(p)
  const tag = await p.evaluate((P) => document.querySelector(`${P} .pvbar__private`)?.textContent.trim() ?? null, P)
  check('an update of theirs, opened from its tile, is in Preview in front, as theirs: Private, with Netflix behind it', lp.name === 'Update 4.pdf' && lp.front === 'preview' && lp.behind && tag === 'Private', JSON.stringify({ lp, tag }))
  await shut(p, 'preview')
  await axe(p, 'Netflix, an LP')
  // (logged out, theirs go from it at once)
  await p.locator('.menubar__login').click()
  await p
    .locator('.account .account__row', { hasText: 'Log Out' })
    .click()
    .catch(async () => {
      await p.getByRole('menuitem', { name: 'Log Out' }).click()
    })
  await p.waitForTimeout(1200)
  all = await rows(p)
  check('logged out, theirs are gone from it at once: Updates is the one for everyone again', said(all) === 'Documents: One-pager, Notable Owners / Updates: Shrug Capital Update / Library: Frequently Asked, In Their Words, The Portfolio', said(all))
  check('nothing went wrong on the way (an LP)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | ').slice(0, 300))
  await t.ctx.close()

  // ================= less motion: nothing moves
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=netflix', reducedMotion: true })
  p = t.page
  await p.waitForSelector(`${N}[data-open] .nf-row`, { timeout: 20000 })
  await p.waitForTimeout(1200)
  await p.hover(`${N} [data-title="one-pager"]`)
  await p.waitForTimeout(400)
  const still = await p.evaluate((N) => {
    const tile = document.querySelector(`${N} [data-title="one-pager"]`)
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
