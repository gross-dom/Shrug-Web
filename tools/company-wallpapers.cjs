// Makes the Company Wallpapers (Dom, 1 Dec): one wallpaper for each company named in
// src/data/company-wallpapers.ts, in the two sizes every picture in the Wallpapers window has, as
// tools/wallpaper.cjs makes the colourways: the desk's (public/wallpapers/sections/company-wallpapers/<id>.webp,
// at most 2880 across) and the window's tile (<id>-small.webp, 640 across). It writes down what it made in
// src/data/company-pictures.ts. Needs Playwright, and Python with Pillow and numpy (tools/wallpaper.py does
// the resizing and the compression).
//
//   node tools/company-wallpapers.cjs                    (draws a stand-in for every company that has no picture of Shrug's yet)
//   node tools/company-wallpapers.cjs path/to/a/folder   (and takes in the pictures Shrug supplies)
//
// A SUPPLIED PICTURE is a file in that folder named for the company's id: ramp.png, openai.jpg,
// founders-fund.png … (PNG, JPEG, WebP or TIFF; 3840 x 2160 is the size to send, sRGB. A wider one is made
// 2880 across, a smaller one is kept at its own size and never enlarged, and one of another shape keeps its
// shape: the desk fills the screen from the picture's middle). It takes the stand-in's place, and from then
// on the company's picture is left alone by this tool unless another file for it is supplied. The supplied
// files themselves are not kept in the repository.
//
// A STAND-IN is what a company has until then. It does not draw or imitate anybody's logo, and nothing is
// fetched for it: it is the company's name, set in the site's own type (the Inter the site ships) in white
// on a plain dark ground. Where this repository already holds the company's own wordmark, it is that file
// instead, set small on the same ground: the marks of Shrug's portfolio in vc/public/companies, each kept
// as its shape alone to be drawn in any one colour (vc/src/marks.ts), named there as the company's id is
// here. Of the first five that is Anduril's. A stand-in is drawn again every time this is run.
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')
const { chromium } = require('playwright')

const ROOT = path.join(__dirname, '..')
const DATA = path.join(ROOT, 'src', 'data', 'company-wallpapers.ts')
const MADE = path.join(ROOT, 'src', 'data', 'company-pictures.ts')
const OUT = path.join(ROOT, 'public', 'wallpapers', 'sections', 'company-wallpapers')
const MARKS = path.join(ROOT, 'vc', 'public', 'companies')
const FACE = path.join(ROOT, 'node_modules', '@fontsource-variable', 'inter', 'files', 'inter-latin-wght-normal.woff2')
const KINDS = ['.png', '.jpg', '.jpeg', '.webp', '.tif', '.tiff']

// The desk's and the tile's, as the colourways have them (tools/wallpaper.cjs)
const DESK = { width: 2880, quality: 86 }
const SMALL = { width: 640, quality: 84 }
// A picture's own size is written down at no more than this on its long side, as the other sections' are
const LARGE = 3840
// A stand-in: the shape of a screen, a plain ground a little off black, and ink a little off white
const SHAPE = { width: 2880, height: 1620 }
const GROUND = '#0b0c10'
const INK = '#f5f5f7'
// A name's type: Inter Semibold, its capitals as tall as the capitals of a wordmark from vc/public/companies drawn at its own size (about 76 of these pixels)
const TYPE = "600 104px 'Inter Variable'"

/** The companies, read from the data file: `{ id: 'ramp', name: 'Ramp', …` */
const companies = [...fs.readFileSync(DATA, 'utf8').matchAll(/\{\s*id:\s*'([a-z0-9-]+)',\s*name:\s*'((?:\\'|[^'])+)'/g)].map((m) => ({ id: m[1], name: m[2].replace(/\\'/g, "'") }))
if (!companies.length) throw new Error('src/data/company-wallpapers.ts names no companies')

/** What was made the last time, by company: which are stand-ins still, and how large each real picture is. */
const before = fs.existsSync(MADE)
  ? Object.fromEntries([...fs.readFileSync(MADE, 'utf8').matchAll(/^\s*'?([a-z0-9-]+)'?:\s*\{\s*width:\s*(\d+),\s*height:\s*(\d+),\s*standIn:\s*(true|false),\s*from:\s*'((?:\\'|[^'])*)'/gm)].map((m) => [m[1], { width: +m[2], height: +m[3], standIn: m[4] === 'true', from: m[5].replace(/\\'/g, "'") }]))
  : {}

const folder = process.argv[2] ? path.resolve(process.argv[2]) : null
if (folder && !fs.existsSync(folder)) throw new Error(`no such folder: ${folder}`)
/** The file supplied for a company, if one was: named for its id, whatever its ending. */
const suppliedFor = (id) => (folder ? fs.readdirSync(folder).find((file) => path.parse(file).name.toLowerCase() === id && KINDS.includes(path.extname(file).toLowerCase())) : undefined)

const said = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const inline = (file, type) => `data:${type};base64,${fs.readFileSync(file).toString('base64')}`

/** A stand-in's page: the company's own wordmark from this repository where there is one, else its name in type. */
function standIn(company) {
  const mark = path.join(MARKS, `${company.id}.webp`)
  const has = fs.existsSync(mark)
  const middle = has
    ? // (the file is the mark's shape alone: it is drawn at its own size, and the one ink is kept wherever the mark is)
      `<canvas id="mark"></canvas><script>const m = new Image(); m.onload = () => { const c = document.getElementById('mark'); c.width = m.naturalWidth; c.height = m.naturalHeight; const pen = c.getContext('2d'); pen.fillStyle = '${INK}'; pen.fillRect(0, 0, c.width, c.height); pen.globalCompositeOperation = 'destination-in'; pen.drawImage(m, 0, 0); document.body.dataset.drawn = '' }; m.src = '${inline(mark, 'image/webp')}'</script>`
    : `<div class="name">${said(company.name)}</div><script>document.fonts.load("${TYPE}").then(() => { document.body.dataset.drawn = '' })</script>`
  return {
    from: has ? `stand-in: ${path.relative(ROOT, mark).split(path.sep).join('/')}, small on a plain ground` : 'stand-in: its name in type on a plain ground',
    html: `<style>
@font-face { font-family: 'Inter Variable'; font-weight: 100 900; src: url(${inline(FACE, 'font/woff2')}) format('woff2'); }
html, body { margin: 0; }
body { display: flex; align-items: center; justify-content: center; width: ${SHAPE.width}px; height: ${SHAPE.height}px; background: ${GROUND}; }
.name { color: ${INK}; font: ${TYPE}; line-height: 1; letter-spacing: -0.022em; white-space: nowrap; -webkit-font-smoothing: antialiased; }
</style>${middle}`,
  }
}

const fit = (from, to, { width, quality }) => {
  const told = execFileSync('python3', [path.join(__dirname, 'wallpaper.py'), 'fit', from, to, String(width), String(quality)], { encoding: 'utf8' })
    .trim()
    .split(' ')
  // "<out> <width> <height> fit <its own width> <its own height>"
  return { was: { width: +told[told.length - 2], height: +told[told.length - 1] } }
}

;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  let browser = null
  const made = {}
  for (const company of companies) {
    const desk = path.join(OUT, `${company.id}.webp`)
    const small = path.join(OUT, `${company.id}-small.webp`)
    const supplied = suppliedFor(company.id)
    const had = before[company.id]
    if (supplied) {
      const { was } = fit(path.join(folder, supplied), desk, DESK)
      fit(path.join(folder, supplied), small, SMALL)
      const scale = Math.min(1, LARGE / Math.max(was.width, was.height))
      made[company.id] = { width: Math.round(was.width * scale), height: Math.round(was.height * scale), standIn: false, from: supplied }
      console.log(`${company.name}: ${supplied} (${was.width} x ${was.height})`)
    } else if (had && !had.standIn && fs.existsSync(desk) && fs.existsSync(small)) {
      made[company.id] = had
      console.log(`${company.name}: kept (${had.from})`)
    } else {
      browser ??= await chromium.launch()
      const page = await (await browser.newContext({ viewport: SHAPE, deviceScaleFactor: 1 })).newPage()
      const { html, from } = standIn(company)
      await page.setContent(html)
      await page.waitForSelector('body[data-drawn]')
      const drawn = path.join(os.tmpdir(), `company-wallpaper-${company.id}.png`)
      await page.screenshot({ path: drawn })
      await page.context().close()
      fit(drawn, desk, DESK)
      fit(drawn, small, SMALL)
      fs.unlinkSync(drawn)
      made[company.id] = { ...SHAPE, standIn: true, from }
      console.log(`${company.name}: ${from}`)
    }
  }
  await browser?.close()
  const lines = [
    '// What tools/company-wallpapers.cjs made for each company of src/data/company-wallpapers.ts: how large its',
    "// wallpaper is (the picture's own size, at most 3840 on its long side), whether it is still a stand-in",
    '// (true until Shrug has supplied the picture), and the file it was made from. Written by that tool: run it',
    '// again when a company is added or a picture is supplied, and do not edit this by hand.',
    '',
    'export const COMPANY_PICTURES: Record<string, { width: number; height: number; standIn: boolean; from: string }> = {',
    ...companies.map((c) => `  ${/^[a-z][a-z0-9]*$/.test(c.id) ? c.id : `'${c.id}'`}: { width: ${made[c.id].width}, height: ${made[c.id].height}, standIn: ${made[c.id].standIn}, from: '${made[c.id].from.replace(/\\/g, '/').replace(/'/g, "\\'")}' },`),
    '}',
    '',
  ]
  fs.writeFileSync(MADE, lines.join('\n'))
  const still = companies.filter((c) => made[c.id].standIn).map((c) => c.name)
  console.log(`wrote src/data/company-pictures.ts (${companies.length} companies${still.length ? `; still stand-ins: ${still.join(', ')}` : ''})`)
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
