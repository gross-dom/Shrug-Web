import { blankFields, ON_DEMAND, shipsInOf, type EditableProduct, type Picture, type ProductFields } from '../shared/products'
import type { Kind, Product, Status } from '../shared/rules'

// The demo's products as Settings has changed them. In the demo there is no Airtable and no server: the
// products are the demo's own (src/demo.ts, CATALOGUE), and what the team changes of them in Settings (the
// desktop site's src/apps/settings-products.tsx) is kept in this browser, over them, and nowhere else. The
// demo's store reads its products through it (`withEdits`), so that a change made in Settings is on the
// demo's shelves, as one saved on the real site is in Airtable and on the real shelves.

const KEY = 'shrugdemo.products.v1'

/** What is kept: each product's fields and pictures as they were last saved, by its id; the ones made here;
 * and the order Settings put them in, as ids (on the real site, Products → Place). */
export interface Edits {
  changed: Record<string, { fields: ProductFields; pictures: Picture[] }>
  made: EditableProduct[]
  order: string[]
}

/** A list in the order Settings left it: what was put in an order first, in that order, and the rest after, as they were. */
export function ordered<T extends { id: string }>(list: T[], order: readonly string[]): T[] {
  if (!order.length) return list
  const at = new Map(order.map((id, i) => [id, i]))
  return list
    .map((one, i) => ({ one, i }))
    .sort((a, b) => (at.get(a.one.id) ?? 1e9) - (at.get(b.one.id) ?? 1e9) || a.i - b.i)
    .map(({ one }) => one)
}

export function readEdits(): Edits {
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<Edits> | null
    return { changed: kept?.changed && typeof kept.changed === 'object' ? kept.changed : {}, made: Array.isArray(kept?.made) ? kept.made : [], order: Array.isArray(kept?.order) ? kept.order.filter((id): id is string => typeof id === 'string') : [] }
  } catch {
    return { changed: {}, made: [], order: [] }
  }
}

/** Keeps them; false where the browser would not (it is full, or private). */
export function writeEdits(edits: Edits): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(edits))
    return true
  } catch {
    return false
  }
}

export const forgetEdits = () => {
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    // (nothing was kept)
  }
}

/** The last of a product bought in the demo: it is made on demand from then on, as the real store's is
 * (store/api/_lib/orders.ts, `takeFromShelf`: Dom, 8 Dec, "When the quantity hits 0, move the product to On
 * Demand"): Quantity let go of, Ships in "2–3 weeks", and a pre-order Available. It is kept as a change of
 * Settings' would be, so that Settings shows it so too. */
export function onDemandNow(product: Product): void {
  const edits = readEdits()
  const made = edits.made.find((one) => one.id === product.id)
  const was = made ?? edits.changed[product.id] ?? editableOf(product)
  const fields: ProductFields = { ...was.fields, left: null, shipsIn: ON_DEMAND, ...(was.fields.status === 'Pre-order' ? { status: 'Available' as Status } : {}) }
  if (made) made.fields = fields
  else edits.changed[product.id] = { fields, pictures: was.pictures }
  writeEdits(edits)
}

/** One of the demo's products as Settings edits it: as it would be as a row of Products (tools/catalogue.mjs
 * carries them there priced in dollars, VIP price, with nothing in Points). */
export function editableOf(product: Product): EditableProduct {
  const fields: ProductFields = {
    ...blankFields(),
    name: product.name,
    status: product.status,
    description: product.description,
    vipPrice: product.points === null ? null : product.points / 10,
    msrp: product.msrp ?? null,
    floor: product.floor,
    postage: product.postage,
    options: [...product.options],
    material: product.material ?? '',
    size: product.size ?? '',
    shipsIn: product.shipsIn ?? '',
    shipsOn: product.shipsOn ?? '',
    editionOf: product.editionOf,
    left: product.left,
    limited: product.limited,
    link: product.link ?? '',
    by: product.by ?? '',
    collection: product.collection ?? '',
    group: product.group ?? '',
    section: product.section ?? '',
    usePictures: !!product.ownPictures,
    colour: product.colour ?? '',
    finish: product.finish ?? '',
  }
  const pictures = (product.pictures?.length ? product.pictures : product.picture ? [product.picture] : []).map((url, n) => ({ id: `${product.id}-picture-${n}`, url, small: url, name: '' }))
  return { id: product.id, kind: product.kind, visibleTo: [...product.visibleTo], pictures, fields }
}

const SHOWN: Status[] = ['Available', 'Pre-order', 'On request']

/** A product as the store has it, with what Settings saved of it; or null where it is Hidden. */
function productOf(base: Product, edit: { fields: ProductFields; pictures: Picture[] }): Product | null {
  const f = edit.fields
  if (!SHOWN.includes(f.status as Status) || !f.name) return null
  const urls = edit.pictures.map((picture) => picture.url).filter(Boolean)
  const link = f.link || null
  return {
    ...base,
    name: f.name,
    // (renamed in Settings, it is still known to the site by the name it was built with: its photographs, a chair's
    // colour, which piece it is. The real store keeps that name in Products → Kept as: store/api/products.ts)
    ...(f.name !== base.name ? { kept: base.kept ?? base.name } : {}),
    status: f.status as Status,
    description: f.description,
    points: link ? null : f.vipPrice === null ? (base.kind === 'Document' ? base.points : null) : Math.round(f.vipPrice * 10),
    msrp: !link && f.msrp ? f.msrp : null,
    floor: link ? null : f.floor,
    postage: link ? null : f.postage,
    link,
    by: f.by || null,
    options: [...f.options],
    material: f.material || undefined,
    size: f.size || undefined,
    shipsIn: shipsInOf(base.kind, f) || null,
    shipsOn: f.shipsOn || null,
    editionOf: f.editionOf,
    left: f.left,
    limited: f.limited,
    collection: f.collection || null,
    group: f.group || base.group,
    section: f.section || undefined,
    picture: urls[0] ?? null,
    pictures: urls,
    pictureNames: f.usePictures && urls.length > 0 ? edit.pictures.filter((picture) => picture.url).map((picture) => picture.name) : undefined,
    colour: f.colour || undefined,
    finish: (f.finish || undefined) as Product['finish'],
    ownPictures: f.usePictures && urls.length > 0 ? true : undefined,
  }
}

/** A product made in Settings, as the store has it. */
const madeProduct = (made: EditableProduct, place: number): Product | null =>
  productOf({ id: made.id, name: made.fields.name, kind: made.kind as Kind, status: 'Available', visibleTo: made.visibleTo, points: null, floor: null, postage: null, description: '', picture: null, pictures: [], hasFile: false, options: [], editionOf: null, left: null, limited: false, needsAddress: true, place }, made)

/** The demo's products as Settings has left them: each changed one as it was saved, a hidden one not there, and
 * the ones made in Settings after the rest. */
export function withEdits(products: Product[]): Product[] {
  const edits = readEdits()
  if (!Object.keys(edits.changed).length && !edits.made.length && !edits.order.length) return products
  const changed = products.map((product) => (edits.changed[product.id] ? productOf(product, edits.changed[product.id]!) : product)).filter((product): product is Product => !!product)
  const made = edits.made.map((one, n) => madeProduct(one, 900 + n)).filter((product): product is Product => !!product)
  return ordered([...changed, ...made], edits.order)
}
