// Carries the demo's catalogue into Airtable's Products, so that the real store opens with what the demo shows
// (README.md, What the real site needs). It reads what the demo sells (src/demo.ts, CATALOGUE) and writes each
// thing as a row of Products would hold it, by the columns' ids (api/_lib/airtable.ts). It talks to nothing:
// it prints the rows, and they are put into Airtable by whoever holds the base.
//
//   node tools/catalogue.mjs                 every row, as JSON
//   node tools/catalogue.mjs existing.json   the same, split by what is in the base already: `existing.json` is
//                                            { "<a row's name>": "<its id>" }. Rows of the same name are changed
//                                            in place, the rest are made, and what the base has that the demo
//                                            has not is listed to be hidden (Status: Hidden), never removed
//
// tests/catalogue.mjs reads every row back as the server would (api/_lib/catalogue.ts, productOf) and checks
// that it is the thing the demo has.
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

/** The demo's catalogue, the columns' ids and the server's own reading of a row, built to be run here. */
export async function parts() {
  const out = mkdtempSync(join(tmpdir(), 'shrug-catalogue-'))
  try {
    await build({
      stdin: { contents: "export { CATALOGUE } from './src/demo.ts'\nexport { F, T } from './api/_lib/airtable.ts'\nexport { productOf } from './api/_lib/catalogue.ts'\nexport { PUBLIC } from './shared/rules.ts'\n", resolveDir: resolve(here, '..'), loader: 'ts' },
      outfile: join(out, 'parts.mjs'), bundle: true, format: 'esm', platform: 'node', logLevel: 'error',
      define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env': '{}' },
    })
    return await import(pathToFileURL(join(out, 'parts.mjs')).href)
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
}

/** What its button does (Products → Action), which nothing reads yet: it is said here as the store works it out. */
const actionOf = (product) => (product.kind === 'Document' ? null : product.link ? 'Link' : product.collection || product.status === 'On request' ? 'Request' : product.by ? null : product.status === 'Pre-order' ? 'Pre-order' : 'Buy')

/** A thing of the demo's as a row of Products holds it. `place` is where it comes, lowest first. Only what it
 * has is written: a column it has nothing for is left empty, except its Points, which a row made in the days
 * of points may still have and which its price in dollars takes the place of. */
export function fieldsOf(product, place, F) {
  const P = F.product
  const paper = product.kind === 'Document'
  const action = actionOf(product)
  return {
    [P.name]: product.name,
    [P.kind]: product.kind,
    [P.status]: product.status,
    [P.visibleTo]: product.visibleTo,
    [P.place]: place,
    // (a document's price, where it has one, is in points still: shared/rules.ts, forMembers)
    [P.points]: paper ? (product.points ?? null) : null,
    ...(!paper && product.points !== null && !product.link ? { [P.vipPrice]: product.points / 10 } : {}),
    ...(product.msrp ? { [P.msrp]: product.msrp } : {}),
    ...(product.floor !== null ? { [P.floor]: product.floor } : {}),
    ...(product.postage !== null ? { [P.postage]: product.postage } : {}),
    ...(product.description ? { [P.description]: product.description } : {}),
    ...(product.options.length ? { [P.options]: product.options.join(', ') } : {}),
    ...(product.editionOf !== null ? { [P.editionOf]: product.editionOf } : {}),
    ...(product.left !== null ? { [P.left]: product.left } : {}),
    ...(product.limited ? { [P.limited]: true } : {}),
    ...(product.needsAddress ? { [P.needsAddress]: true } : {}),
    ...(product.link ? { [P.link]: product.link } : {}),
    ...(product.by ? { [P.by]: product.by } : {}),
    ...(product.material ? { [P.material]: product.material } : {}),
    ...(product.size ? { [P.size]: product.size } : {}),
    ...(product.shipsIn ? { [P.shipsIn]: product.shipsIn } : {}),
    ...(product.shipsOn ? { [P.shipsOn]: product.shipsOn } : {}),
    ...(product.collection ? { [P.collection]: product.collection } : {}),
    ...(product.listed ? { [P.listed]: true } : {}),
    ...(product.group ? { [P.group]: product.group } : {}),
    ...(action ? { [P.action]: action } : {}),
  }
}

/** Every row, in the demo's order. The Library's two papers are left out: each is there to carry a price for a
 * book in the reader, neither has one, and the real store has no such book yet. */
export async function rows() {
  const { CATALOGUE, F } = await parts()
  return CATALOGUE.filter((product) => product.group !== 'Library').map((product, n) => ({ demo: product.id, fields: fieldsOf(product, n + 1, F) }))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { F } = await parts()
  const all = await rows()
  const existing = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : null
  if (!existing) console.log(JSON.stringify(all.map((row) => row.fields)))
  else {
    const names = new Set(all.map((row) => row.fields[F.product.name]))
    console.log(JSON.stringify({
      change: all.filter((row) => existing[row.fields[F.product.name]]).map((row) => ({ id: existing[row.fields[F.product.name]], fields: row.fields })),
      make: all.filter((row) => !existing[row.fields[F.product.name]]).map((row) => ({ fields: row.fields })),
      hide: Object.entries(existing).filter(([name]) => !names.has(name)).map(([name, id]) => ({ id, name, fields: { [F.product.status]: 'Hidden' } })),
    }))
  }
}
