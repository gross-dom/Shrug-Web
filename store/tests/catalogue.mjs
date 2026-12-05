// The demo's catalogue, carried into Airtable (tools/catalogue.mjs), is the demo's catalogue: every row the
// tool writes is read back as the server reads a row of Products (api/_lib/catalogue.ts, productOf) and is the
// thing the demo has, in the demo's order. Run: npm test. It talks to nothing.
import { fieldsOf, parts, rows } from '../tools/catalogue.mjs'

let failed = 0
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`) }

const { CATALOGUE, F, productOf } = await parts()
const P = F.product
const made = await rows()
const demo = CATALOGUE.filter((product) => product.group !== 'Library')

/** What is said of a thing that a row can hold: not its id (Airtable gives a row its own), its pictures (the
 * pages find those by its name) or whether its file is there (a file is put on a row by hand). */
const said = (product) => ({
  name: product.name, kind: product.kind, status: product.status, visibleTo: product.visibleTo, points: product.points ?? null, floor: product.floor ?? null, msrp: product.msrp ?? null,
  link: product.link ?? null, by: product.by ?? null, postage: product.postage ?? null, description: product.description, options: product.options, editionOf: product.editionOf ?? null,
  left: product.left ?? null, limited: !!product.limited, needsAddress: !!product.needsAddress, material: product.material || null, size: product.size || null, shipsIn: product.shipsIn || null,
  shipsOn: product.shipsOn ?? null, collection: product.collection || null, listed: !!product.listed, group: product.group || null,
})
// (Airtable gives back nothing for a column that is empty, and for a number that is null: so a row is read as it would come back)
const back = made.map((row, n) => productOf({ id: `rec${String(n).padStart(14, '0')}`, fields: Object.fromEntries(Object.entries(row.fields).filter(([, value]) => value !== null)) }))

check('every thing the demo sells has a row, and the Library’s two papers have none', made.length === demo.length && demo.length === 144, `${made.length} rows for ${demo.length} things`)
check('every row is read back by the server as a product: none is hidden or nameless', back.every(Boolean), String(back.findIndex((product) => !product)))
const wrong = demo.map((product, n) => [product, back[n]]).filter(([product, read]) => !read || JSON.stringify(said(product)) !== JSON.stringify(said(read)))
check('and each is the thing the demo has: its name, kind, prices, postage, words, button and all', wrong.length === 0, wrong.slice(0, 2).map(([product, read]) => `${JSON.stringify(said(product))} != ${JSON.stringify(read && said(read))}`).join('  ||  '))
const order = [...back].sort((a, b) => a.place - b.place || a.name.localeCompare(b.name)).map((product) => product.name)
check('in the demo’s order, each at a place of its own', order.join('|') === demo.map((product) => product.name).join('|') && new Set(back.map((product) => product.place)).size === back.length)
check('no two rows have one name', new Set(made.map((row) => row.fields[P.name])).size === made.length)
check('a thing that is sold is priced in dollars (VIP price) and has nothing in Points; a document keeps its Points', made.every((row) => (row.fields[P.kind] === 'Document' ? row.fields[P.vipPrice] === undefined && row.fields[P.points] === 0 : row.fields[P.points] === null)) && made.filter((row) => row.fields[P.vipPrice] !== undefined).length === 98)
const chair = made.find((row) => row.fields[P.name] === 'Workspace, Matte Leather')?.fields
check('a chair is $1,000 to a member and $1,200 to anyone else, with its floor and its postage', !!chair && chair[P.vipPrice] === 1000 && chair[P.msrp] === 1200 && chair[P.floor] === 500 && chair[P.postage] === 70 && chair[P.action] === 'Buy', JSON.stringify(chair))
const museum = made.find((row) => row.fields[P.name] === 'America Must Win, Museum')?.fields
check('a piece at Museum is $340, made of what it is sold as, 11 by 17, and ships in two to three weeks', !!museum && museum[P.vipPrice] === 340 && museum[P.material] === 'Museum' && /11/.test(museum[P.size] ?? '') && museum[P.shipsIn] === '2–3 weeks', JSON.stringify(museum))
const kept = made.filter((row) => row.fields[P.collection])
check('the one piece in the Private Collection says so both ways it is made, and is asked for', kept.length === 2 && kept.every((row) => row.fields[P.collection] === '.VIP Private Collection' && row.fields[P.action] === 'Request'), JSON.stringify(kept.map((row) => row.fields[P.name])))
const loved = made.filter((row) => row.fields[P.by])
check('a book that is somebody else’s has who it is by, no price, and its page on Amazon where it has one', loved.length === 41 && loved.every((row) => row.fields[P.vipPrice] === undefined && !row.fields[P.postage]) && loved.filter((row) => row.fields[P.link]).length === 40 && loved.filter((row) => row.fields[P.action] === 'Link').length === 40)
// A row from the days of points still works, and a price in dollars is read before it
const old = productOf({ id: 'recOLD00000000000', fields: { [P.name]: 'Old', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 400 } })
const both = productOf({ id: 'recBOTH0000000000', fields: { [P.name]: 'Both', [P.kind]: 'Book', [P.status]: 'Available', [P.visibleTo]: ['Everyone'], [P.points]: 400, [P.vipPrice]: 55 } })
check('a row with only Points is priced by them; one with a VIP price is priced by that', old?.points === 400 && both?.points === 550)
check('fieldsOf leaves out what a thing has nothing for', !('fldF1M0Pg8zN9rNjX' in fieldsOf(demo[0], 1, F)) && P.msrp === 'fldF1M0Pg8zN9rNjX')

console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
