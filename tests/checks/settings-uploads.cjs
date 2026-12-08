// Settings: uploads from the team member's computer (Dom, 7 Dec: "Wallpapers: ... or even a direct upload from
// computer"; "Photo Booth needs an upload function for both the images on the made screen + the ones behind the
// Zoom icon"; "Titles etc should be addable to Netflix app and with a title and a PDF upload"). The window's part
// is src/apps/settings-items.tsx; the upload itself src/os/upload.ts; the server's door store/api/upload.ts (held
// by store/tests/upload.mjs).
//
// Held here, in the demo, where an upload is kept in the browser that made it: a picture field has Choose File…
// beside its address, which takes a picture from the computer, says it is done, fills the address, and for a
// wallpaper its size and its small copy; what is not a picture is refused in words, in place; Add Pictures… takes
// several at once and adds one thing to each, named from its file; and once saved, an uploaded wallpaper is in
// Wallpapers and goes on the desk, Shrug's own photo leads Photo Booth's wall and its screenshot is on the Zoom
// wall before the black squares, and a Netflix title made of a name and a PDF is in the Library, its tile the
// PDF's first page, and opens in Preview, which draws its page. A visitor is shown what was saved.
//   node settings-uploads.cjs http://127.0.0.1:4360/
const A = require('./lib.cjs')
const path = require('path')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

const WIN = (app) => `.wf[data-app="${app}"]`
const W = WIN('admin')
const ITEM = `${W} [data-sets-pane="item"]`
const LIST = (id) => `${W} [data-sets-list="${id}"]`
const KEPT = 'shrug:content.v1'
const TEAM = { email: 'team@example.com', name: 'Tess Team', phone: '4155550161' }
const AXE = (() => {
  try {
    return require.resolve('axe-core/axe.min.js')
  } catch {
    return path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js')
  }
})()

/** A PDF of one page, made here for the purpose: a dark ground, a light band, and a line of words. */
function aPdf(words) {
  const stream = `0.08 0.1 0.2 rg 0 0 612 792 re f 0.95 0.8 0.3 rg 60 360 492 120 re f BT /F1 36 Tf 0 0 0 rg 90 405 Td (${words}) Tj ET`
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  let out = '%PDF-1.4\n'
  const at = []
  objects.forEach((body, i) => {
    at.push(out.length)
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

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
  const back = async (p) => { await p.locator(`${ITEM} .sets-back`).click(); await p.waitForTimeout(400) }
  const rows = (p, list) => p.evaluate((BOX) => [...document.querySelectorAll(`${BOX} [data-sets-item]`)].map((row) => row.querySelector('.sets-item__title').textContent.trim()), LIST(list))
  const field = (p, id) => p.evaluate(([ITEM, id]) => { const input = document.querySelector(`${ITEM} [data-sets-field="${id}"]`); const row = input?.closest('.sets-field'); return input ? { value: input.value, placeholder: input.placeholder, said: row.querySelector('.sets-field__under')?.textContent.trim() ?? null, wrong: !!row.querySelector('.sets-field__under[data-problem]'), picture: row.querySelector('img.sets-field__picture')?.naturalWidth ?? null, choose: row.querySelector('[data-sets-choose]')?.textContent.trim() ?? null } : null }, [ITEM, id])
  const axe = async (p) => {
    await p.addScriptTag({ path: AXE }).catch(() => {})
    return p.evaluate(async (W) => { const r = await window.axe.run(document.querySelector(W), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((node) => node.target.join(' ')).join(' ; ')}`) }, W)
  }
  /** Pictures, made here by the browser: a PNG of a size and a colour. */
  const png = async (p, w, h, colour) => Buffer.from((await p.evaluate(([w, h, colour]) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); const g = c.getContext('2d'); g.fillStyle = colour; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w / 8, h / 8, w / 3, h / 3); return c.toDataURL('image/png') }, [w, h, colour])).split(',')[1], 'base64')
  const sent = []

  const t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  const p = t.page
  p.on('request', (r) => (r.method() !== 'GET' || /\/api\//.test(new URL(r.url()).pathname)) && !r.url().startsWith('data:') && !r.url().startsWith('blob:') && sent.push(`${r.method()} ${r.url().slice(0, 90)}`))
  await logIn(p, TEAM)
  await fromSheet(p)
  const WIDE = await png(p, 1600, 1000, '#2a5bd7')

  // ---- A wallpaper, one picture from the computer, into its field
  await pane(p, 'wallpapers')
  // (the pictures are listed inside their sections since 7 Dec: the first is opened out, and what follows is in it)
  await p.locator(`${LIST('wallpapers.sections')} [data-sets-item] [data-sets-fold]`).first().click(); await p.waitForSelector(LIST('wallpapers.pictures'), { timeout: 5000 }); await p.waitForTimeout(300)
  const before = await rows(p, 'wallpapers.pictures')
  await p.locator(`${LIST('wallpapers.pictures')} [data-sets-add]`).click(); await p.waitForSelector(ITEM, { timeout: 5000 }); await p.waitForTimeout(300)
  await p.locator(`${ITEM} [data-sets-field="title"]`).fill('Blue Hour'); await p.waitForTimeout(300)
  let src = await field(p, 'src')
  check('a picture’s field has its address and, beside it, Choose File…; the address can still be typed', !!src && src.choose === 'Choose File…' && src.value === '' && (await p.locator(`${ITEM} [data-sets-file="src"]`).getAttribute('accept')) === 'image/jpeg,image/png,image/webp,image/gif', JSON.stringify(src))
  await p.locator(`${ITEM} [data-sets-file="src"]`).setInputFiles({ name: 'Notes.txt', mimeType: 'text/plain', buffer: Buffer.from('Not a picture.') })
  await p.waitForSelector(`${ITEM} [data-sets-upload-said]`, { timeout: 8000 }).catch(() => {})
  src = await field(p, 'src')
  check('what is not a picture is refused in place, in words, and the field is left as it was', !!src && src.wrong && src.said === 'That is not a picture (JPEG, PNG, WebP or GIF).' && src.value === '' && src.picture === null, JSON.stringify(src))
  await p.locator(`${ITEM} [data-sets-file="src"]`).setInputFiles({ name: 'blue-hour.png', mimeType: 'image/png', buffer: WIDE })
  await p.waitForFunction((ITEM) => /is uploaded/.test(document.querySelector(`${ITEM} [data-sets-upload-said]`)?.textContent ?? ''), ITEM, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(400)
  src = await field(p, 'src')
  const small = await field(p, 'small')
  const size = [await p.locator(`${ITEM} [data-sets-field="width"]`).inputValue(), await p.locator(`${ITEM} [data-sets-field="height"]`).inputValue()]
  check('a picture chosen is uploaded and says so, in place; the demo keeps it in this browser, and the field says that and shows the picture', !!src && src.said === 'blue-hour.png is uploaded.' && !src.wrong && src.value === '' && /kept in this browser/.test(src.placeholder) && src.picture > 0, JSON.stringify(src))
  check('…a wallpaper’s size is filled in (the demo’s copy, made no larger than 1200 across), and so is its small copy for the grid', size[0] === '1200' && size[1] === '750' && !!small && /kept in this browser/.test(small.placeholder) && small.picture > 0, JSON.stringify({ size, small }))
  check('the item’s form with its uploads passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))
  await back(p)

  // ---- Add Pictures…, several at once
  const pick = p.locator(`${LIST('wallpapers.pictures')} [data-sets-add-pictures]`)
  check('a list that is mostly pictures has Add Pictures…, beside Add', (await pick.count()) === 1 && (await pick.textContent()).trim() === 'Add Pictures…' && (await p.locator(`${LIST('wallpapers.pictures')} [data-sets-pictures-file]`).getAttribute('multiple')) !== null)
  await p.locator(`${LIST('wallpapers.pictures')} [data-sets-pictures-file]`).setInputFiles([
    { name: 'Golden_Gate.png', mimeType: 'image/png', buffer: await png(p, 900, 600, '#c0392b') },
    { name: 'night-sky.png', mimeType: 'image/png', buffer: await png(p, 600, 900, '#111133') },
  ])
  await p.waitForFunction((BOX) => /added from your computer/.test(document.querySelector(`${BOX} [data-sets-adding]`)?.textContent ?? ''), LIST('wallpapers.pictures'), { timeout: 20000 }).catch(() => {})
  const after = await rows(p, 'wallpapers.pictures')
  const adding = await p.locator(`${LIST('wallpapers.pictures')} [data-sets-adding]`).textContent().catch(() => null)
  check('Add Pictures… takes two at once and adds one to each, at the foot, named from its file', after.length === before.length + 3 && after.slice(-3).join(' | ') === 'Blue Hour | Golden Gate | night sky' && /^2 pictures added from your computer/.test(adding ?? ''), JSON.stringify({ last: after.slice(-3), adding }))
  check('…the list with its uploads passes axe', (await axe(p)).length === 0, (await axe(p)).join(' | '))

  // ---- Photo Booth: a photo for the wall, a screenshot for the Zoom wall
  await pane(p, 'photobooth')
  const lists = await p.evaluate((W) => [...document.querySelectorAll(`${W} [data-sets-pane="photobooth"] [data-sets-list]`)].map((list) => `${list.dataset.setsList}: ${list.querySelectorAll('[data-sets-item]').length}, ${list.querySelectorAll('[data-sets-add-pictures]').length}`), W)
  check('Photo Booth has two lists, its wall and its Zoom wall, each empty as built and each with Add Pictures…', lists.join(' / ') === 'photobooth.wall: 0, 1 / photobooth.zoom: 0, 1', JSON.stringify(lists))
  await p.locator(`${LIST('photobooth.wall')} [data-sets-pictures-file]`).setInputFiles({ name: 'Team offsite.png', mimeType: 'image/png', buffer: await png(p, 1200, 800, '#16a085') })
  await p.waitForFunction((BOX) => /added/.test(document.querySelector(`${BOX} [data-sets-adding]`)?.textContent ?? ''), LIST('photobooth.wall'), { timeout: 15000 }).catch(() => {})
  await p.locator(`${LIST('photobooth.zoom')} [data-sets-pictures-file]`).setInputFiles({ name: 'Founders call.png', mimeType: 'image/png', buffer: await png(p, 1600, 900, '#8e44ad') })
  await p.waitForFunction((BOX) => /added/.test(document.querySelector(`${BOX} [data-sets-adding]`)?.textContent ?? ''), LIST('photobooth.zoom'), { timeout: 15000 }).catch(() => {})
  check('…one picture each, named from its file', (await rows(p, 'photobooth.wall')).join() === 'Team offsite' && (await rows(p, 'photobooth.zoom')).join() === 'Founders call', JSON.stringify([await rows(p, 'photobooth.wall'), await rows(p, 'photobooth.zoom')]))

  // ---- Netflix: a title, a name and a PDF
  await pane(p, 'netflix')
  await p.locator(`${LIST('netflix.titles')} [data-sets-add]`).click(); await p.waitForSelector(ITEM, { timeout: 5000 }); await p.waitForTimeout(300)
  await p.locator(`${ITEM} [data-sets-field="title"]`).fill('Field Notes'); await p.waitForTimeout(300)
  const pdfField = await field(p, 'pdf')
  check('Netflix can be added to: a new title has a PDF field, with Choose PDF…', !!pdfField && pdfField.choose === 'Choose PDF…' && (await p.locator(`${ITEM} [data-sets-file="pdf"]`).getAttribute('accept')) === 'application/pdf,.pdf', JSON.stringify(pdfField))
  await p.locator(`${ITEM} [data-sets-file="pdf"]`).setInputFiles({ name: 'Field Notes.pdf', mimeType: 'application/pdf', buffer: aPdf('Field Notes') })
  await p.waitForFunction((ITEM) => /is uploaded/.test(document.querySelector(`${ITEM} [data-sets-upload-said]`)?.textContent ?? ''), ITEM, { timeout: 15000 }).catch(() => {})
  const pdfNow = await field(p, 'pdf')
  check('…the PDF chosen is uploaded and says so; the demo keeps it in this browser', !!pdfNow && pdfNow.said === 'Field Notes.pdf is uploaded.' && /A PDF from your computer, kept in this browser/.test(pdfNow.placeholder), JSON.stringify(pdfNow))
  await back(p)

  // ---- Save
  await p.locator(`${W} [data-sets-unsaved] button`, { hasText: 'Save' }).click(); await p.waitForTimeout(1200)
  const stored = await kept(p)
  const walls = stored?.saved?.['wallpapers.pictures'] ?? []
  const blue = walls.find((item) => item.title === 'Blue Hour')
  check('Save keeps all four lists, the uploads as data addresses in this browser, and nothing was sent anywhere', !!blue && /^data:image\/(png|jpeg);base64,/.test(blue.src) && /^data:image\//.test(blue.small) && blue.width === 1200 && stored.saved['photobooth.wall']?.length === 1 && stored.saved['photobooth.zoom']?.length === 1 && /^data:application\/pdf;base64,/.test(stored.saved['netflix.titles']?.at(-1)?.pdf ?? '') && sent.length === 0, JSON.stringify({ sent, keys: Object.keys(stored?.saved ?? {}) }))
  check('the team: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))

  // ---- In the apps, as a visitor (and the Zoom wall as one of the team, which it is for: someone logged in)
  const v = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
  await v.ctx.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value) }, [KEPT, JSON.stringify(stored)])
  const q = v.page
  await q.goto(`${BASE}?still&empty&open=wallpapers`, { waitUntil: 'load', timeout: 90000 }); await q.waitForTimeout(2200)
  const tile = await q.evaluate(() => { const b = [...document.querySelectorAll('.wf[data-app="wallpapers"] .wp-tile')].find((el) => el.querySelector('.wp-tile__name')?.firstChild?.textContent.trim() === 'Blue Hour'); const img = b?.querySelector('img'); return b ? { key: b.dataset.wall, section: b.closest('[data-section]')?.dataset.section, src: img.src.slice(0, 22), drawn: img.naturalWidth } : null })
  check('Wallpapers shows the uploaded picture, in the first section, drawn from its small copy', !!tile && tile.section === 'founders-and-quotes' && tile.src.startsWith('data:image/') && tile.drawn > 0, JSON.stringify(tile))
  if (tile) {
    await q.locator(`.wf[data-app="wallpapers"] .wp-tile[data-wall="${tile.key}"]`).click(); await q.waitForTimeout(700)
    // (its name, and which of its section it is, at its foot (the fourteenth of sixteen: the two added by Add Pictures… are after it): Wallpapers says no size since 8 Dec. It was given nothing to
    // lead to, Links to, so it has no button there)
    const foot = await q.evaluate(() => document.querySelector('.wf[data-app="wallpapers"] .wp-show__foot')?.textContent.replace(/\s+/g, ' ').trim() ?? null)
    await q.locator('.wf[data-app="wallpapers"] button.wp-set').click(); await q.waitForTimeout(1500)
    const desk = await q.evaluate(() => { const el = [...document.querySelectorAll('.os__picture[data-wallpaper]')].at(-1); return { id: el?.dataset.wallpaper ?? null, data: /url\(['"]?data:image\//.test(el?.style.getPropertyValue('--picture') ?? '') } })
    check('…open, it is named, of its section; set as the wallpaper, it is on the desk', /^Blue Hour\s*Founders and Quotes · 14 of 16$/.test(foot ?? '') && desk.id === tile.key && desk.data, JSON.stringify({ foot, desk }))
  }
  await q.goto(`${BASE}?still&empty&open=netflix`, { waitUntil: 'load', timeout: 90000 }); await q.waitForTimeout(2200)
  await q.waitForFunction(() => [...document.querySelectorAll('.wf[data-app="netflix"] .nf-tile')].some((t) => t.querySelector('.nf-name')?.textContent === 'Field Notes' && t.querySelector('img[data-cover]')?.naturalWidth > 0), null, { timeout: 30000 }).catch(() => {})
  const title = await q.evaluate(() => { const t = [...document.querySelectorAll('.wf[data-app="netflix"] .nf-row .nf-tile')].find((el) => el.querySelector('.nf-name')?.textContent === 'Field Notes'); const img = t?.querySelector('img'); return t ? { id: t.dataset.title, cover: img?.dataset.cover !== undefined, drawn: img?.naturalWidth ?? 0, src: img?.src.slice(0, 15) ?? null, says: t.querySelector('.sr-only')?.textContent.replace(/\s+/g, ' ').trim() } : null })
  check('Netflix has the new title in its Library, its tile its PDF’s first page, drawn here', !!title && title.cover && title.drawn > 0 && title.src === 'data:image/jpeg' && /Opens in Preview, to read/.test(title.says), JSON.stringify(title))
  if (title) {
    await q.locator(`.wf[data-app="netflix"] .nf-row .nf-tile[data-title="${title.id}"]`).click()
    await q.waitForSelector('.wf[data-app="preview"][data-open] .pv-canvas[data-drawn]', { timeout: 30000 }).catch(() => {})
    const pv = await q.evaluate(() => ({ open: !!document.querySelector('.wf[data-app="preview"][data-open]'), name: document.querySelector('.wf[data-app="preview"] .pvbar__title')?.textContent.trim() ?? null, pages: document.querySelectorAll('.wf[data-app="preview"] .pv-canvas[data-drawn]').length, front: document.querySelector('.wf[data-active]')?.dataset.app ?? null }))
    check('…played, it opens in Preview, in the site, which draws its page', pv.open && pv.pages === 1 && /Field Notes/.test(pv.name ?? '') && pv.front === 'preview', JSON.stringify(pv))
  }
  await q.goto(`${BASE}?still&empty&open=photobooth`, { waitUntil: 'load', timeout: 90000 }); await q.waitForTimeout(2200)
  const strip = await q.evaluate(() => [...document.querySelectorAll('.pb-strip .pb-th')].map((th) => ({ says: th.querySelector('button').getAttribute('aria-label'), data: th.querySelector('img').src.startsWith('data:image/'), drawn: th.querySelector('img').naturalWidth })))
  check('Photo Booth’s wall leads with Shrug’s own photo, named as the team named it', strip.length >= 1 && strip[0].says === 'Team offsite, by Shrug' && strip[0].data && strip[0].drawn > 0, JSON.stringify(strip.slice(0, 2)))
  await q.locator('.pb-strip .pb-th button').first().click(); await q.waitForTimeout(500)
  const large = await q.evaluate(() => ({ alt: document.querySelector('.pb-photo')?.alt ?? null, flag: !!document.querySelector('.pb-ctl button[aria-label^="Flag"]'), x: !!document.querySelector('.pb-th__x') }))
  check('…open, it is said as what it shows, and nobody can flag it or remove it in the booth', large.alt === 'Team offsite' && !large.flag && !large.x, JSON.stringify(large))
  check('a visitor: no errors on the console', A.wrong(v).length === 0, A.wrong(v).slice(0, 4).join(' | '))
  await v.ctx.close()

  await p.goto(`${BASE}?still&empty&open=photobooth`, { waitUntil: 'load', timeout: 90000 }); await p.waitForTimeout(2200)
  await p.locator('.pb-seg button[aria-label="The Zoom wall"]').click(); await p.waitForTimeout(800)
  const zoom = await p.evaluate(() => [...document.querySelectorAll('.pb-zoom li')].map((li) => li.dataset.zoom + (li.querySelector('img') ? `:${li.querySelector('img').alt}` : '')))
  check('the Zoom wall has Shrug’s screenshot, then black squares keeping the places of the eleven it has not', zoom.length === 12 && zoom[0] === 'shrug:Founders call' && zoom.slice(1).every((one) => one === 'blank'), JSON.stringify(zoom))
  check('the team, after: no errors on the console', A.wrong(t).length === 0, A.wrong(t).slice(0, 4).join(' | '))

  await t.ctx.close()
  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
