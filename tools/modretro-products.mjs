// The ModRetro window's shelf (src/apps/ModRetro.tsx): some of what ModRetro sells, as its own shop lists it.
//
//   node tools/modretro-products.mjs                   (the products and their pictures)
//   node tools/modretro-products.mjs --keep-pictures   (the products alone: the pictures already saved are kept)
//   node tools/modretro-products.mjs --keep-pictures --only rayman   (that one product again, the rest as saved)
//
// For each product named below (by the last part of its address on modretro.com, in the order the shelf shows
// them) this reads the product as ModRetro's shop publishes it (modretro.com/products/<name>.json: no account,
// no key) and writes
//   src/data/modretro-shop.json   each product's name as ModRetro gives it, what kind of thing it is, the
//                                 opening of ModRetro's own description of it, its picture, and its page on
//                                 modretro.com, which is where the shelf sends people
//   public/modretro/shop/         each product's first picture, 900 across
// The description kept is how ModRetro's begins, in whole sentences and its own words, unchanged: its first
// sentence, and the next while the two come to no more than about 220 letters (Dom, 2 Dec: "Add simple product
// descriptions from ModRetro into the product view page"). Its markup is taken out and its entities read; a
// heading or a fragment that is not a sentence, before the first sentence, is passed over. A product whose page
// has no description has none kept. No price is kept: a price is ModRetro's to say, on its own page, and would
// go stale here. Run it again to change the shelf or to bring a name, a description or a picture up to date. It
// needs the network; the build does not run it.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SHELF = ['chromatic-tetris-bundle', 'm64', 'm64-pro-controller', 'tetris', 'rayman', 'earthworm-jim', 'croc', 'atari', 'chromatic-case', 'rechargeable-power-core', 'porta-pro']

/** How long a description may come to, in letters, with its second sentence: past it, the first alone is kept. */
const ABOUT = 220

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pictures = join(root, 'public', 'modretro', 'shop')
const keepPictures = process.argv.includes('--keep-pictures')
mkdirSync(pictures, { recursive: true })

const AGENT = 'Mozilla/5.0 (compatible; site-build)'
const get = (url, more = []) => execFileSync('curl', ['-sS', '-f', '-L', '-m', '60', '-A', AGENT, ...more, url], { maxBuffer: 64e6 })
/** A pause between one request and the next, so the shop is asked one thing at a time and unhurried. */
const pause = () => new Promise((done) => setTimeout(done, 1500))

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', trade: '™', reg: '®', copy: '©', eacute: 'é', deg: '°', times: '×' }
/** Text as a page shows it: its entities read, its spaces as one. */
const read = (text) =>
  text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (all, name) => NAMED[name.toLowerCase()] ?? all)
    .replace(/\s+/g, ' ')
    .trim()

/** The opening of a product's description, as above; undefined where there is none. */
export function opening(html) {
  if (!html) return undefined
  // (a block of the page is a paragraph, a heading, an item of a list: each is read apart, so that words of two
  // never run together into one sentence)
  const blocks = html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(p|div|h[1-6]|li|ul|ol|section|table|tr|td|blockquote)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .split(/\n+/)
    .map(read)
    .filter(Boolean)
  const sentences = []
  for (const block of blocks) {
    // (a sentence ends at . ! or ?, with any closing mark after it, before a space and a capital or a figure;
    // but not at a title's or a short word's stop, as in "Mr. Dark" or "vs. Mario")
    const said = block.split(/(?<!\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs|No|Vol|Inc|Ltd|Co|e\.g|i\.e|etc)\.)(?<=[.!?][”’")]*)\s+(?=[“"‘A-Z0-9])/)
    for (const one of said) {
      const whole = /[.!?][”’")]*$/.test(one)
      if (!whole) {
        if (sentences.length) return sentences.join(' ')
        continue
      }
      if (!sentences.length) sentences.push(one)
      else if ([...sentences, one].join(' ').length <= ABOUT) return [...sentences, one].join(' ')
      else return sentences.join(' ')
    }
  }
  return sentences.length ? sentences.join(' ') : undefined
}

// (`--only <name>` reads that one product again and puts it in its place in what was saved, leaving the rest)
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null
if (only && !SHELF.includes(only)) throw new Error(`not on the shelf: ${only}`)
const saved = only ? JSON.parse(readFileSync(join(root, 'src', 'data', 'modretro-shop.json'), 'utf8')) : []

const products = []
for (const handle of SHELF) {
  if (only && handle !== only) {
    products.push(saved.find((one) => one.handle === handle))
    continue
  }
  if (products.length && !only) await pause()
  const { product } = JSON.parse(get(`https://modretro.com/products/${handle}.json`).toString('utf8'))
  const image = product.images?.[0] ?? product.image
  if (!image) throw new Error(`no picture: ${handle}`)
  if (!keepPictures) {
    // (the shop's own address serves the same file as its store of pictures does, at the width asked for)
    const file = new URL(image.src).pathname.split('/').pop()
    await pause()
    writeFileSync(join(pictures, `${handle}.webp`), get(`https://modretro.com/cdn/shop/files/${file}?width=900`, ['-H', 'Accept: image/webp']))
  }
  const about = opening(product.body_html)
  products.push({ handle, name: product.title, kind: product.product_type || 'Game', ...(about ? { about } : {}), picture: `/modretro/shop/${handle}.webp`, w: image.width, h: image.height, url: `https://modretro.com/products/${handle}` })
  console.log(handle, '·', product.title, '·', about ?? '(no description)')
}
writeFileSync(join(root, 'src', 'data', 'modretro-shop.json'), `${JSON.stringify(products, null, 1)}\n`)
console.log(`${products.length} products`)
