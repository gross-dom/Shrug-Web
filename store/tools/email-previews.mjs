// Every email the store sends, drawn with sample data, to look at before any is sent:
//   node tools/email-previews.mjs <folder>            writes each as <name>.html and <name>.txt, and an index.html
//   node tools/email-previews.mjs <folder> --shots    and photographs each (needs Playwright): a mail program's
//                                                     pane on a desktop and a phone, light and dark
// The folder is yours to name, and is best kept out of the repository: what is written there is made from
// api/_lib/emails/write.ts every time, and is not the source of anything. With no folder named, one is made
// in the system's temporary files and its place is printed.
//
// Nothing is sent and nothing is read: no Airtable, no Resend, no settings. Everything in them is a sample and
// says so: Riley Chen, example.com, SV-EXAMPL. The products are named as the demo's catalogue names them, and
// the prices are the demo's.
import { build } from 'esbuild'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const shots = args.includes('--shots')
const out = resolve(args.find((arg) => !arg.startsWith('--')) ?? mkdtempSync(join(tmpdir(), 'shrug-emails-')))
mkdirSync(out, { recursive: true })

const made = mkdtempSync(join(tmpdir(), 'shrug-emails-build-'))
await build({ entryPoints: [resolve(here, '../api/_lib/emails/write.ts')], outfile: join(made, 'write.mjs'), bundle: true, format: 'esm', platform: 'node', logLevel: 'error' })
const write = await import(pathToFileURL(join(made, 'write.mjs')).href)
rmSync(made, { recursive: true, force: true })

// ---- The samples
const site = 'https://shrug-vip.example.com'
const stop = `${site}/api/emails?e=sample`
const home = 'Riley Chen\n1 Example Street\nSan Francisco, CA 94103\nUS'
const order = (more) => ({ reference: 'SV-EXAMPL', status: 'Paid', productName: 'Chromatic', option: '', number: '', points: 0, paid: 45, ...more })

const SAMPLES = [
  ['order-chair', 'An order: a chair, with points used, and the 200 points a chair awards', write.orderEmail({ order: order({ productName: 'Workspace, Matte Leather', points: 5000, paid: 570 }), thing: { kind: 'Chair' }, shipTo: home, awarded: 200, site })],
  ['order-books', 'An order: three of a book', write.orderEmail({ order: order({ option: 'Quantity: 3', paid: 125 }), thing: { kind: 'Book' }, shipTo: home, site })],
  ['order-points', 'An order: a book, paid for with points alone', write.orderEmail({ order: order({ status: 'Points', points: 400, paid: 0 }), thing: { kind: 'Book' }, shipTo: home, site })],
  ['order-art-acrylic', 'An order: an art piece on acrylic, with a code', write.orderEmail({ order: order({ productName: 'America Must Win, Acrylic', paid: 135, promo: 'Code SAMPLE10, 10% off' }), thing: { kind: 'Art' }, shipTo: home, site })],
  // (an email address works as a code does: 10% off its $220 is $198, here as 700 points and $128)
  ['order-art-framed', 'An order: an art piece framed, one of an edition, with a referral email', write.orderEmail({ order: order({ productName: 'America Must Win, Framed Wood', number: '3/10', points: 700, paid: 128, promo: 'Referred by sam.park@example.com, 10% off' }), thing: { kind: 'Art' }, shipTo: home, site })],
  ['order-document', 'An order: a document unlocked with points', write.orderEmail({ order: order({ status: 'Points', productName: 'The Portfolio', points: 20, paid: 0 }), thing: { kind: 'Document' }, site })],
  ['order-preorder-dated', 'An order: a pre-order with a day named', write.orderEmail({ order: order({ status: 'Pre-order', productName: 'Build the Future', paid: 50 }), thing: { kind: 'Book', shipsOn: '2027-02-15' }, shipTo: home, site })],
  ['order-preorder', 'An order: a pre-order with no day named', write.orderEmail({ order: order({ status: 'Pre-order', productName: 'In Plain Sight', points: 200, paid: 40 }), thing: { kind: 'Book' }, shipTo: home, site })],
  ['order-reserved', 'An order: a place reserved, with nothing taken', write.orderEmail({ order: order({ status: 'Pre-order', productName: 'In Plain Sight', paid: 0 }), thing: { kind: 'Book' }, site })],
  ['order-requested', 'An order: something asked for', write.orderEmail({ order: order({ status: 'Requested', productName: 'Workspace, Amethyst', paid: 0 }), thing: { kind: 'Chair' }, site })],
  ['order-review', 'An order: money arrived for one that no longer adds up', write.orderEmail({ order: order({ status: 'Needs review', productName: 'America Must Win, Acrylic', paid: 150 }), thing: { kind: 'Art' }, shipTo: home, site })],
  ['order-new-account', 'An order: a visitor’s, whose payment made their account', write.orderEmail({ order: order({}), thing: { kind: 'Book' }, shipTo: home, account: { points: 200 }, site })],
  ['code', 'The sign-in code', write.codeEmail({ code: '123456' })],
  ['dispatched', 'Sent, with no way to follow it', write.dispatchedEmail({ order: order({ productName: 'Workspace, Matte Leather' }), thing: { kind: 'Chair' }, shipTo: home, site })],
  ['dispatched-tracking', 'Sent, with a link to follow it', write.dispatchedEmail({ order: order({ option: 'Quantity: 3' }), thing: { kind: 'Book' }, shipTo: home, tracking: 'https://tracking.example.com/SAMPLE123', site })],
  ['points', 'Points given, with the reason', write.pointsEmail({ added: 250, reason: 'the intro to Sam Park', balance: 1450, site, stop })],
  ['points-plain', 'Points given, with no reason written', write.pointsEmail({ added: 300, reason: '', balance: 500, site, stop })],
  ['welcome', 'Welcome: someone who made an account', write.welcomeEmail({ points: 200, site, stop })],
  ['welcome-listed', 'Welcome: someone on Shrug’s list', write.welcomeEmail({ listed: true, points: 400, site, stop })],
  ['welcome-lp', 'Welcome: an LP', write.welcomeEmail({ listed: true, lp: true, points: 8400, site, stop })],
  ['referral', 'A referral used, with nothing given for it', write.referralEmail({ site, stop })],
  ['referral-reward', 'A referral used, with a reward', write.referralEmail({ reward: '[What they are given for it goes here, as a sentence.]', site, stop })],
  ['ready', 'A reservation that can now be had', write.readyEmail({ order: order({ status: 'Ready', productName: 'In Plain Sight' }), thing: { kind: 'Book' }, site })],
  ['update', 'An update is ready for an LP', write.updateEmail({ name: 'Update 2', forWhom: 'Shrug 2 LPs', site })],
  ['answers', 'Accredited Investors Only: the answers have reached Shrug', write.answersEmail({ site })],
  ['photo', 'A Photo Booth photo approved', write.photoEmail({ site, stop })],
].map(([name, what, mail], n) => ({ name: `${String(n + 1).padStart(2, '0')}-${name}`, what, mail }))

for (const { name, mail } of SAMPLES) {
  writeFileSync(join(out, `${name}.html`), mail.html)
  writeFileSync(join(out, `${name}.txt`), `Subject: ${mail.subject}\n\n${mail.text}\n`)
}

// ---- Photographs: each as a mail program shows it, on a desktop and on a phone, in the light and in the dark
const SIZES = [
  ['desktop', { width: 760, height: 320 }, 1],
  ['phone', { width: 390, height: 320 }, 2],
]
if (shots) {
  const { chromium } = createRequire(import.meta.url)('playwright')
  mkdirSync(join(out, 'shots'), { recursive: true })
  const browser = await chromium.launch()
  for (const [size, viewport, deviceScaleFactor] of SIZES) {
    for (const colorScheme of ['light', 'dark']) {
      const context = await browser.newContext({ viewport, deviceScaleFactor, colorScheme })
      const page = await context.newPage()
      for (const { name } of SAMPLES) {
        await page.goto(pathToFileURL(join(out, `${name}.html`)).href)
        await page.screenshot({ path: join(out, 'shots', `${name}.${size}.${colorScheme}.png`), fullPage: true })
      }
      await context.close()
    }
  }
  await browser.close()
}

// ---- One page that lists them all
const esc = (said) => String(said).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const preheaderOf = (html) => (/<div style="display:none[^>]*>([^<&]*)/.exec(html)?.[1] ?? '').trim()
const rows = SAMPLES.map(
  ({ name, what, mail }) => `<section>
<h2>${esc(what)}</h2>
<p><b>Subject</b> ${esc(mail.subject)}<br><b>Then</b> ${esc(preheaderOf(mail.html))}</p>
<p><a href="${name}.html">HTML</a> · <a href="${name}.txt">Plain text</a></p>
${shots ? `<p class="shots">${SIZES.flatMap(([size]) => ['light', 'dark'].map((scheme) => `<a href="shots/${name}.${size}.${scheme}.png"><img loading="lazy" alt="${esc(what)}: ${size}, ${scheme}" src="shots/${name}.${size}.${scheme}.png" class="${size}"></a>`)).join('')}</p>` : ''}
</section>`,
).join('\n')
writeFileSync(
  join(out, 'index.html'),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shrug VIP: the emails, with sample data</title>
<style>body{margin:0 auto;max-width:1100px;padding:32px;font:16px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0b0c10;background:#fff}h1{font-size:28px}h2{font-size:18px;margin:0 0 6px}section{padding:22px 0;border-top:1px solid #e3e3e6}p{margin:0 0 8px}.shots{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap}.shots img{border:1px solid #e3e3e6;border-radius:8px;display:block}.shots img.desktop{width:300px}.shots img.phone{width:156px}</style></head><body>
<h1>Shrug VIP: the emails, with sample data</h1>
<p>${SAMPLES.length} emails, each as it would be sent. Everything in them is a sample: nothing here was sent to anyone.</p>
${rows}
</body></html>`,
)
console.log(`${SAMPLES.length} emails written to ${out}${shots ? `, and ${SAMPLES.length * 4} photographs to ${join(out, 'shots')}` : ''}`)
