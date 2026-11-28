// The desk's wallpaper in 2002 (Change Era, src/os/era.ts): a drawing of our own in the manner of the
// time, a deep blue with long arcs of light crossing it. Nothing of Apple's is in it. It is drawn here as
// an SVG and made into public/wallpapers/era-2002.webp (2880 x 1800) with the grain the other wallpapers
// have, so that its long gradients do not band.   node tools/era/wallpaper-2002.cjs
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')
const { chromium } = require('playwright')

const W = 2880
const H = 1800
const arc = (cx, cy, rx, ry, turn, width, opacity) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${cx} ${cy})" fill="none" stroke="url(#light)" stroke-width="${width}" opacity="${opacity}"/>`
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b3f95"/><stop offset="0.45" stop-color="#2f69b8"/><stop offset="1" stop-color="#6fb2e2"/></linearGradient>
    <radialGradient id="glow" cx="0.78" cy="0.28" r="0.75"><stop offset="0" stop-color="#9fd3f5" stop-opacity="0.75"/><stop offset="0.5" stop-color="#5a9bd8" stop-opacity="0.25"/><stop offset="1" stop-color="#1b3f95" stop-opacity="0"/></radialGradient>
    <linearGradient id="light" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.35" stop-color="#e8f4ff" stop-opacity="0.9"/><stop offset="0.65" stop-color="#cfe6ff" stop-opacity="0.75"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>
    <filter id="softer" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="26"/></filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <g filter="url(#softer)">${arc(1500, 760, 1260, 520, -14, 60, 0.3)}${arc(1900, 1010, 1380, 430, -9, 80, 0.22)}</g>
  <g filter="url(#soft)">${arc(1500, 760, 1260, 520, -14, 7, 0.55)}${arc(1900, 1010, 1380, 430, -9, 6, 0.5)}${arc(1180, 1180, 1500, 380, -21, 4, 0.3)}${arc(2200, 520, 1100, 300, 8, 4, 0.28)}</g>
</svg>`

;(async () => {
  const browser = await chromium.launch()
  const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage()
  await page.setContent(`<style>html,body{margin:0}svg{display:block}</style>${svg}`)
  const drawn = path.join(os.tmpdir(), 'era-2002.png')
  await page.screenshot({ path: drawn })
  await browser.close()
  const out = path.join(__dirname, '..', '..', 'public', 'wallpapers', 'era-2002.webp')
  execFileSync('python3', [path.join(__dirname, '..', 'wallpaper.py'), 'grain', drawn, out, '86'], { stdio: 'inherit' })
  fs.unlinkSync(drawn)
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
