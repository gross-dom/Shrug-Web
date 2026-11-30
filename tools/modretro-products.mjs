// The ModRetro window's shelf (src/apps/ModRetro.tsx): some of what ModRetro sells, as its own shop lists it.
//
//   node tools/modretro-products.mjs
//
// For each product named below (by the last part of its address on modretro.com, in the order the shelf shows
// them) this reads the product as ModRetro's shop publishes it (modretro.com/products/<name>.json: no account,
// no key) and writes
//   src/data/modretro-shop.json   each product's name as ModRetro gives it, what kind of thing it is, its
//                                 picture, and its page on modretro.com, which is where the shelf sends people
//   public/modretro/shop/         each product's first picture, 900 across
// No price is kept: a price is ModRetro's to say, on its own page, and would go stale here. Run it again to
// change the shelf or to bring a name or a picture up to date. It needs the network; the build does not run it.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SHELF = ['chromatic-tetris-bundle', 'm64', 'm64-pro-controller', 'tetris', 'rayman', 'earthworm-jim', 'croc', 'atari', 'chromatic-case', 'rechargeable-power-core', 'porta-pro']

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pictures = join(root, 'public', 'modretro', 'shop')
mkdirSync(pictures, { recursive: true })

const AGENT = 'Mozilla/5.0 (compatible; site-build)'
const get = (url, more = []) => execFileSync('curl', ['-sS', '-f', '-L', '-m', '60', '-A', AGENT, ...more, url], { maxBuffer: 64e6 })

const products = []
for (const handle of SHELF) {
  const { product } = JSON.parse(get(`https://modretro.com/products/${handle}.json`).toString('utf8'))
  const image = product.images?.[0] ?? product.image
  if (!image) throw new Error(`no picture: ${handle}`)
  // (the shop's own address serves the same file as its store of pictures does, at the width asked for)
  const file = new URL(image.src).pathname.split('/').pop()
  writeFileSync(join(pictures, `${handle}.webp`), get(`https://modretro.com/cdn/shop/files/${file}?width=900`, ['-H', 'Accept: image/webp']))
  products.push({ handle, name: product.title, kind: product.product_type || 'Game', picture: `/modretro/shop/${handle}.webp`, w: image.width, h: image.height, url: `https://modretro.com/products/${handle}` })
  console.log(handle, '·', product.title)
}
writeFileSync(join(root, 'src', 'data', 'modretro-shop.json'), `${JSON.stringify(products, null, 1)}\n`)
console.log(`${products.length} products`)
