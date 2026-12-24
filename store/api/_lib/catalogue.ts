import { all, F, files, list, num, str, T, type Row } from './airtable.js'
import { colourIn, finishIn, shipsInOf } from '../../shared/products.js'
import { rolesNow } from '../../shared/documents.js'
import { forVisitor, mayHave, POINTS_PER_DOLLAR, promoLine, updateOf, VISITOR, type Kind, type Member, type Order, type OrderStatus, type Product, type Promo, type Seer, type Status, type Update } from '../../shared/rules.js'

// The store's shelves and a member's orders, read from Airtable and put into the shapes the rules work with.

const KINDS: Kind[] = ['Book', 'Chair', 'Art', 'Document', 'Other']

/** A row of Products as a product, or null for one that is hidden or has no name. */
export function productOf(row: Row): Product | null {
  const f = row.fields
  const status = str(f[F.product.status])
  const name = str(f[F.product.name]).trim()
  if (!name || (status !== 'Available' && status !== 'Pre-order' && status !== 'On request')) return null
  const kind = str(f[F.product.kind]) as Kind
  // Airtable's links to a picture last a couple of hours, which is longer than a page is looked at
  const pictured = files(f[F.product.picture])
  // Somewhere else it is bought (Products → Link: Dom, 1 Dec, a book Shrug likes and does not sell, with
  // "Purchase on Amazon" where its button would be). Only a web address is one. Such a thing is shown, and has
  // no price here: whatever figures its row has are not sent, and it cannot be ordered (shared/rules.ts)
  const said = str(f[F.product.link]).trim()
  const link = /^https?:\/\/\S+$/i.test(said) ? said : null
  // What it costs someone who is not logged in, in dollars, where it has such a price (Products → MSRP: Dom, 1
  // Dec, a chair is $1,200 logged out and $1,000 logged in). A visitor is sent it at that, and a member at
  // theirs with this beside it (`forVisitor`, `msrpOver`)
  const msrp = num(f[F.product.msrp])
  // What it costs a member, in dollars (Products → VIP price, 5 Dec): where a row has one, it is the price, and
  // its Points, which said the same thing ten to the dollar, are not read. A row with none goes by its Points
  const vip = num(f[F.product.vipPrice])
  const points = vip !== null && vip >= 0 ? Math.round(vip * POINTS_PER_DOLLAR) : num(f[F.product.points])
  // What a piece is made of, how large it is, how long it takes to be sent once it is bought, and the collection
  // it is kept in, where its row says (5 Dec): each is said on its page, and one that is empty is not sent
  const line = (field: string) => str(f[field]).trim()
  const material = line(F.product.material), size = line(F.product.size), collection = line(F.product.collection)
  // Its group in WS, for a chair (Products → Section: Dom, 8 Dec, "Break out products into Priority 8 and
  // Secondary 16"); and how long it takes to be sent, which is what On Demand is (Status Available, Ships in
  // "2–3 weeks": shared/products.ts). A chair whose row has no Section yet, of the sixteen more colours, is made
  // to order as the site has always said, until its row says otherwise
  const section = line(F.product.section)
  const shipsIn = shipsInOf(KINDS.includes(kind) ? kind : 'Other', { name, section, shipsIn: line(F.product.shipsIn) })
  // Three columns Products may not have yet (_lib/airtable.ts): read where there is one, and empty where there
  // is none. A chair's paint and its finish, which a chair of a new colour is drawn in (7 Dec); and the tick
  // that has the row's own pictures lead, which counts only where it has some
  const optional = (field: string) => (field ? f[field] : undefined)
  const colour = colourIn(str(optional(F.product.colour)))
  const finish = finishIn(str(optional(F.product.finish)))
  const ownPictures = optional(F.product.usePictures) === true && pictured.length > 0
  // (the name it had before it was renamed in Settings, where it has been: what the site still knows it by)
  const kept = str(optional(F.product.keptAs)).trim()
  return {
    id: row.id,
    name,
    kind: KINDS.includes(kind) ? kind : 'Other',
    status: status as Status,
    visibleTo: rolesNow(list(f[F.product.visibleTo])),
    points: link ? null : points,
    floor: link ? null : num(f[F.product.floor]),
    msrp: !link && msrp !== null && msrp > 0 ? msrp : null,
    link,
    // (who it is by, for a book that is somebody else's: Products → By)
    by: str(f[F.product.by]).trim() || null,
    postage: link ? null : num(f[F.product.postage]),
    description: str(f[F.product.description]).trim(),
    // The first, small, is what the display and the foot show; a product's own screen has every one, whole
    picture: pictured[0] ? (pictured[0].thumbnails?.large?.url ?? pictured[0].url ?? null) : null,
    pictures: pictured.map((picture) => picture.url ?? '').filter(Boolean),
    hasFile: files(f[F.product.file]).length > 0,
    options: str(f[F.product.options])
      .split(',')
      .map((option) => option.trim())
      .filter(Boolean),
    editionOf: num(f[F.product.editionOf]),
    left: num(f[F.product.left]),
    limited: f[F.product.limited] === true,
    needsAddress: f[F.product.needsAddress] === true,
    ...(material ? { material } : {}),
    ...(size ? { size } : {}),
    ...(shipsIn ? { shipsIn } : {}),
    ...(collection ? { collection } : {}),
    ...(section ? { section } : {}),
    ...(colour ? { colour } : {}),
    ...(finish ? { finish } : {}),
    ...(ownPictures ? { ownPictures: true, pictureNames: pictured.filter((picture) => picture.url).map((picture) => picture.filename ?? '') } : {}),
    ...(kept && kept !== name ? { kept } : {}),
    // (a pre-order's sending day, where Shrug has named one: Products → Ships on, a date, "2027-02-15")
    shipsOn: /^\d{4}-\d{2}-\d{2}$/.test(str(f[F.product.shipsOn])) ? str(f[F.product.shipsOn]) : null,
    place: num(f[F.product.place]) ?? 9999,
    listed: f[F.product.listed] === true,
    group: str(f[F.product.group]),
    added: row.createdTime ?? null,
  }
}

/** How Products is read. To show the store, as it was read a moment ago will do (_lib/airtable.ts, `lately`:
 * api/store.ts asks that way). To buy from it, it is read now, which is what is done unless another is said:
 * what something costs and whether one is left are never taken from a moment ago. */
type Read = (table: string) => Promise<Row[]>

/** Everything a member is shown, in its order. What they may not see is never sent to them at all. */
export async function shelvesFor(member: Member, read: Read = all): Promise<{ products: Product[]; rows: Row[] }> {
  const rows = await read(T.products)
  const products = rows
    .map(productOf)
    .filter((product): product is Product => !!product && mayHave(member, product))
    .sort((a, b) => a.place - b.place || a.name.localeCompare(b.name))
  return { products, rows }
}

/** What a visitor is shown: everything in the store that is for Everyone, in its order, and no document. */
export async function shelvesForAVisitor(read: Read = all): Promise<Product[]> {
  const rows = await read(T.products)
  return rows
    .map(productOf)
    .filter((product): product is Product => !!product && product.kind !== 'Document' && mayHave(VISITOR, product))
    // (what is priced only for someone logged in, a chair, goes without its figures: they are not in the page)
    .map(forVisitor)
    .sort((a, b) => a.place - b.place || a.name.localeCompare(b.name))
}

/** The updates someone who is not signed in is shown: the documents that are for anyone, and the listed ones, closed. */
export async function updatesForAVisitor(read: Read = all): Promise<Update[]> {
  return updatesFor(VISITOR, await read(T.products), [])
}

/** The updates a member is shown: every document that is theirs, or listed to everyone, in its order. */
export function updatesFor(member: Seer, rows: Row[], orders: Order[]): Update[] {
  return rows
    .map(productOf)
    .filter((product): product is Product => !!product)
    .sort((a, b) => a.place - b.place || a.name.localeCompare(b.name))
    .map((product) => updateOf(member, product, orders))
    .filter((update): update is Update => !!update)
}

/** A row of Orders as an order. `taken` is the code or referral email it was placed with, where whoever asks
 * has just read it (placing it): its line then says what it took off, as the receipt does. Read back later,
 * the line is what the row keeps, Orders → Code and Referred by: which it was, and not how much. */
export function orderOf(row: Row, names: Map<string, string>, taken?: Promo | null): Order {
  const f = row.fields
  const productId = list(f[F.order.product])[0] ?? ''
  const code = str(f[F.order.code]).trim()
  const referredBy = str(f[F.order.referredBy]).trim()
  const promo = taken ? promoLine(taken) : referredBy ? `Referred by ${referredBy}` : code ? `Code ${code}` : ''
  return {
    id: row.id,
    reference: str(f[F.order.reference]),
    status: (str(f[F.order.status]) || 'Points') as OrderStatus,
    productId,
    productName: names.get(productId) ?? '',
    option: str(f[F.order.option]),
    number: str(f[F.order.number]),
    points: num(f[F.order.points]) ?? 0,
    paid: num(f[F.order.paid]) ?? 0,
    placed: str(f[F.order.placed]),
    ...(promo ? { promo } : {}),
  }
}

/** A member's orders, newest first, and every row of Orders (to look a payment up in). */
/** (`read`: the rows of Orders, where whoever asks began reading them already, to wait for them with the rest
 * of what it reads: api/store.ts. Otherwise they are read now.) */
export async function ordersFor(memberId: string, productRows: Row[], read: Promise<Row[]> = all(T.orders)): Promise<{ orders: Order[]; rows: Row[] }> {
  const rows = await read
  const names = new Map(productRows.map((row) => [row.id, str(row.fields[F.product.name])]))
  const orders = rows
    .filter((row) => list(row.fields[F.order.member]).includes(memberId))
    .map((row) => orderOf(row, names))
    .sort((a, b) => b.placed.localeCompare(a.placed))
  return { orders, rows }
}
