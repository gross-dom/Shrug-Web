import { appOfKind, NOTE } from '../../store/shared/noted'
import { blankFields, checkFields, isFieldKey, OPTIONAL, OWNERS_ONLY, PRODUCT_APPS, sameValue, type EditableProduct, type FieldKey, type Picture, type ProductApp, type ProductFields } from '../../store/shared/products'
import type { Kind } from '../../store/shared/rules'
import { account, ACCOUNT_DEMO, isOwner } from './account'
import { addNoted, noteHere, type KeptBack } from './noted'
import { savedNow } from './published'
import { loadShop } from './shop'
import { createStore } from './store'

// The store's products, as Settings edits them (src/apps/settings-products.tsx; Dom, 7 Dec: "This should update
// the Airtable and visa-versa — the two should be linked"). On the real site they are rows of Airtable's
// Products, read through the server's door for them (store/api/products.ts) as a pane opens, and a save is
// sent there at once: it is not one of the changes the window keeps until Save (os/content.ts), because its
// home is Airtable, where somebody may change it too. A save says what each field was when it was changed,
// and the server writes nothing where it is no longer so: the pane is then shown what stands.
//
// In the demo there is no server: the products are the demo's own, and what is saved is kept in this browser,
// over them (store/src/product-edits.ts), which is where the demo's store reads them from.
//
// Each change that is kept is in Settings' History as a line (os/noted.ts; Dom, 9 Dec): the server's own line of
// it, which comes with its answer, or in the demo one made here in the same words.

export type OptionalColumns = Record<(typeof OPTIONAL)[number], boolean>

export interface Products {
  /** Every product read, by its id. */
  byId: Record<string, EditableProduct>
  /** Each app's, in their order, once read. */
  of: Partial<Record<ProductApp, string[]>>
  /** How each app's reading stands. */
  status: Partial<Record<ProductApp, 'loading' | 'ready' | 'down'>>
  /** Which of the three columns Products may not have yet it has. */
  columns: OptionalColumns
  owner: boolean
}
const NONE: OptionalColumns = { usePictures: false, colour: false, finish: false }
export const products = createStore<Products>({ byId: {}, of: {}, status: {}, columns: NONE, owner: false })

/** What became of a save: the product as it now stands; or what to say, and (where somebody else changed it first) the product as it stands. */
export type Outcome = { ok: true; product: EditableProduct } | { ok: false; said: string; product?: EditableProduct }

const SAID: Record<string, string> = {
  forbidden: 'You are not signed in as one of the team.',
  owner: 'Only an Owner can change what a product costs.',
  column: 'Airtable’s Products has no column for that yet.',
  gone: 'This product could not be read from Airtable. It may have been deleted there.',
  kind: 'This product is not one Settings can change.',
  changed: 'Someone else changed this product, here or in Airtable, while you were editing it. It is shown as it stands now: make your change again.',
  server: 'Airtable did not answer. Try again in a moment.',
}
const NOT_SAVED = 'That didn’t save. Try again.'

/** Takes products in: each by its id, and, where they are an app's whole list, as that list. */
function takeIn(list: EditableProduct[], app?: ProductApp) {
  products.set((s) => ({ ...s, byId: { ...s.byId, ...Object.fromEntries(list.map((product) => [product.id, product])) }, ...(app ? { of: { ...s.of, [app]: list.map((product) => product.id) }, status: { ...s.status, [app]: 'ready' as const } } : {}) }))
}
/** A product saved or made: put in its place, and in the list of every app that shows its kind (a new one at the end). */
function keep(product: EditableProduct) {
  products.set((s) => {
    const of = { ...s.of }
    for (const app of Object.keys(of) as ProductApp[]) {
      const ids = of[app]!
      if ((PRODUCT_APPS[app] as readonly Kind[]).includes(product.kind) && !ids.includes(product.id)) of[app] = [...ids, product.id]
    }
    return { ...s, byId: { ...s.byId, [product.id]: product }, of }
  })
  // (the desk's own shelves are asked again, so that the change is on them: os/shop.ts)
  void loadShop()
}

// ---- The real site

async function ask(method: 'GET' | 'POST', query = '', body?: unknown): Promise<{ status: number; answer: Record<string, unknown> } | null> {
  try {
    const res = await fetch(`/api/products${query}`, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin', cache: 'no-store' })
    const answer: unknown = await res.json().catch(() => null)
    return { status: res.status, answer: answer && typeof answer === 'object' ? (answer as Record<string, unknown>) : {} }
  } catch {
    return null
  }
}
const isProduct = (value: unknown): value is EditableProduct => !!value && typeof value === 'object' && typeof (value as EditableProduct).id === 'string' && !!(value as EditableProduct).fields

/** What the server answered a save with, as an outcome. */
async function sent(body: Record<string, unknown>): Promise<Outcome> {
  const got = await ask('POST', '', body)
  if (!got) return { ok: false, said: NOT_SAVED }
  const product = isProduct(got.answer.product) ? got.answer.product : undefined
  if (got.status === 200 && product) {
    keep(product)
    // (History's line of it, where it changed anything: os/noted.ts)
    addNoted(got.answer.noted)
    // (kept, in Airtable: Settings says how long until it is everyone's, published.ts)
    savedNow()
    return { ok: true, product }
  }
  // (somebody else's change stands: it is taken in, and the pane shows it)
  if (got.status === 409 && product) products.set((s) => ({ ...s, byId: { ...s.byId, [product.id]: product } }))
  const error = String(got.answer.error ?? '')
  const said = typeof got.answer.problem === 'string' ? got.answer.problem : (SAID[error] ?? NOT_SAVED)
  return { ok: false, said, product }
}

// ---- The demo

let demo: Promise<EditableProduct[]> | null = null
/** The demo's products, as Settings edits them, with what was saved in this browser over them. */
async function demoProducts(): Promise<EditableProduct[]> {
  const [{ CATALOGUE }, edits] = await Promise.all([import('../../store/src/demo'), import('../../store/src/product-edits')])
  const kept = edits.readEdits()
  return edits.ordered(
    [
      // (one renamed here is still known by the name it was built with: store/shared/rules.ts, `keptName`)
      ...CATALOGUE.map(edits.editableOf).map((product) => {
        const had = kept.changed[product.id]
        return had ? { ...product, ...had, ...(had.fields.name !== product.fields.name ? { kept: product.fields.name } : {}) } : product
      }),
      ...kept.made,
    ],
    kept.order,
  )
}

/** A change kept in this browser: as the server would weigh it, and as it would answer. `what` is History's
 * line of it, from the product as it was and as it now is: null where nothing was changed. */
async function keptHere(id: string | null, change: (product: EditableProduct | null) => EditableProduct | string, what: (now: EditableProduct, was: EditableProduct | null) => string | null): Promise<Outcome> {
  const edits = await import('../../store/src/product-edits')
  const kept = edits.readEdits()
  const now = id ? (products.get().byId[id] ?? null) : null
  if (id && !now) return { ok: false, said: SAID.gone! }
  const changed = change(now)
  if (typeof changed === 'string') return { ok: false, said: changed }
  // (renamed, it keeps the name the site knows it by, as the real store's row does in Products → Kept as; given
  // that name back, it is let go of)
  const known = now ? (now.kept ?? now.fields.name) : null
  const { kept: _was, ...plain } = changed
  const next: EditableProduct = known && plain.fields.name !== known ? { ...plain, kept: known } : plain
  const made = kept.made.findIndex((one) => one.id === next.id)
  if (made >= 0) kept.made[made] = next
  else if (!id) kept.made.push(next)
  else kept.changed[next.id] = { fields: next.fields, pictures: next.pictures }
  if (!edits.writeEdits(kept)) return { ok: false, said: 'This browser would not keep it: it may be full.' }
  demo = null
  keep(next)
  const line = what(next, now)
  // (with what it wrote over, so that History can put it back: a product added has nothing to put back)
  const owner = !!now && (Object.keys(next.fields) as FieldKey[]).some((key) => OWNERS_ONLY.includes(key) && !sameValue(now.fields[key], next.fields[key]))
  if (line) noteHere(appOfKind(next.kind), line, now ? { table: 'products', rows: [{ id: now.id, was: { fields: now.fields, pictures: now.pictures } }], ...(owner ? { owner } : {}) } : null)
  return { ok: true, product: next }
}

/** What an Editor may not change, of what they changed; or what is wrong with it. */
function weighed(fields: Partial<ProductFields>): { fields: Partial<ProductFields> } | string {
  const checked = checkFields(fields)
  if ('problem' in checked) return checked.problem
  if (!isOwner(account.get()) && (Object.keys(checked.fields) as FieldKey[]).some((key) => OWNERS_ONLY.includes(key))) return SAID.owner!
  return checked
}

// ---- What the pane asks

/** The demo's Put Back (os/history.ts): each product as it was, and the order as it was, kept again in this
 * browser; and every list of them that has been read, read again. It answers with what it wrote over, so that
 * putting back can itself be put back; or null where none of them is here any more. */
export async function putBackHere(back: KeptBack): Promise<KeptBack | null> {
  const edits = await import('../../store/src/product-edits')
  const kept = edits.readEdits()
  demo = null
  const stands = new Map((await demoProducts()).map((product) => [product.id, product]))
  const over: KeptBack = { table: 'products', rows: [], ...(back.order ? { order: kept.order } : {}), ...(back.owner ? { owner: true } : {}) }
  for (const { id, was } of back.rows) {
    const now = stands.get(id)
    const had = was as Pick<EditableProduct, 'fields' | 'pictures'> | null
    if (!now || !had?.fields || !Array.isArray(had.pictures)) continue
    over.rows.push({ id, was: { fields: now.fields, pictures: now.pictures } })
    const made = kept.made.findIndex((one) => one.id === id)
    if (made >= 0) kept.made[made] = { ...kept.made[made]!, fields: had.fields, pictures: had.pictures }
    else kept.changed[id] = { fields: had.fields, pictures: had.pictures }
  }
  if (!over.rows.length && !back.order) return null
  if (back.order) kept.order = back.order
  if (!edits.writeEdits(kept)) throw new Error('not kept')
  demo = null
  await Promise.all((Object.keys(products.get().of) as ProductApp[]).map(loadProducts))
  void loadShop()
  return over
}

/** Reads an app's products: from the server, or in the demo from the demo's own. */
export async function loadProducts(app: ProductApp): Promise<void> {
  products.set((s) => ({ ...s, status: { ...s.status, [app]: s.of[app] ? 'ready' : 'loading' } }))
  if (ACCOUNT_DEMO) {
    const all = await (demo ??= demoProducts())
    products.set((s) => ({ ...s, columns: { usePictures: true, colour: true, finish: true }, owner: isOwner(account.get()) }))
    return takeIn(
      all.filter((product) => (PRODUCT_APPS[app] as readonly Kind[]).includes(product.kind)),
      app,
    )
  }
  const got = await ask('GET', `?app=${app}`)
  if (!got || got.status !== 200 || !Array.isArray(got.answer.products)) return products.set((s) => ({ ...s, status: { ...s.status, [app]: 'down' } }))
  const columns = got.answer.columns as Partial<OptionalColumns> | undefined
  products.set((s) => ({ ...s, columns: { usePictures: columns?.usePictures === true, colour: columns?.colour === true, finish: columns?.finish === true }, owner: got.answer.owner === true }))
  takeIn((got.answer.products as unknown[]).filter(isProduct), app)
}

/** Saves the fields changed of a product, each with what it was when it was changed. */
export function saveProduct(id: string, fields: Partial<ProductFields>, was: Partial<ProductFields>): Promise<Outcome> {
  if (!ACCOUNT_DEMO) return sent({ op: 'update', id, fields, was })
  return keptHere(
    id,
    (product) => {
      const checked = weighed(fields)
      if (typeof checked === 'string') return checked
      return { ...product!, fields: { ...product!.fields, ...checked.fields } }
    },
    (now, had) => {
      const changes = (Object.keys(now.fields) as FieldKey[]).filter((key) => !sameValue(had!.fields[key], now.fields[key])).map((key) => ({ key, was: had!.fields[key], now: now.fields[key] }))
      return changes.length ? NOTE.changed(now.fields.name, changes) : null
    },
  )
}

/** A new product of one of the kinds an app shows. It begins Hidden. */
export function createProduct(kind: Kind, fields: Partial<ProductFields>): Promise<Outcome> {
  if (!ACCOUNT_DEMO) return sent({ op: 'create', kind, fields })
  return keptHere(
    null,
    () => {
      const checked = weighed(fields)
      if (typeof checked === 'string') return checked
      if (!checked.fields.name) return '“Name” is needed.'
      return { id: `made-${Date.now().toString(36)}`, kind, visibleTo: ['Everyone'], pictures: [], fields: { ...blankFields(), ...checked.fields } }
    },
    (now) => NOTE.made(now.fields.name),
  )
}

/** Hidden: Status is Hidden, and the row is kept in Airtable. Shown: Available. */
export function setHidden(id: string, hidden: boolean, was: string): Promise<Outcome> {
  if (!ACCOUNT_DEMO) return sent({ op: hidden ? 'hide' : 'show', id, was: { status: was } })
  return keptHere(
    id,
    (product) => ({ ...product!, fields: { ...product!.fields, status: hidden ? 'Hidden' : 'Available' } }),
    (now, had) => (had!.fields.status === now.fields.status ? null : hidden ? NOTE.hidden(now.fields.name) : NOTE.shown(now.fields.name)),
  )
}

/** Puts an app's products in an order: every one of them, by id. The stores list them so (Airtable's Place).
 * `fields` is what is written with it of the rows moved into another group: a chair's Section, and its Ships in
 * where its row did not say how it stands (Dom, 8 Dec: "I should be able to move colours between Priority 8 and
 * Secondary 16"). The pane shows the order at once; if it could not be kept, it is put back and why is said. */
export async function orderProducts(app: ProductApp, ids: string[], fields: Record<string, Partial<ProductFields>> = {}): Promise<{ ok: true } | { ok: false; said: string }> {
  const was = products.get().of[app] ?? []
  const had = products.get().byId
  if (ids.length !== was.length || ids.some((id) => !was.includes(id))) return { ok: false, said: NOT_SAVED }
  const changing = Object.keys(fields).filter((id) => had[id])
  if (ids.every((id, i) => id === was[i]) && !changing.length) return { ok: true }
  const withFields = (byId: Record<string, EditableProduct>) => ({ ...byId, ...Object.fromEntries(changing.map((id) => [id, { ...byId[id]!, fields: { ...byId[id]!.fields, ...fields[id] } }])) })
  products.set((s) => ({ ...s, of: { ...s.of, [app]: ids }, byId: withFields(s.byId) }))
  const back = (said: string) => (products.set((s) => ({ ...s, of: { ...s.of, [app]: was }, byId: { ...s.byId, ...Object.fromEntries(changing.map((id) => [id, had[id]!])) } })), { ok: false as const, said })
  if (ACCOUNT_DEMO) {
    const edits = await import('../../store/src/product-edits')
    const kept = edits.readEdits()
    for (const id of changing) {
      const now = products.get().byId[id]!
      const made = kept.made.findIndex((one) => one.id === id)
      if (made >= 0) kept.made[made] = now
      else kept.changed[id] = { fields: now.fields, pictures: now.pictures }
    }
    const order = kept.order
    // (what was in an order already and is not in this list stays ahead of it, as it was)
    if (!edits.writeEdits({ ...kept, order: [...kept.order.filter((id) => !ids.includes(id)), ...ids] })) return back('This browser would not keep it: it may be full.')
    demo = null
    void loadShop()
    noteHere(app, NOTE.ordered(), { table: 'products', rows: changing.map((id) => ({ id, was: { fields: had[id]!.fields, pictures: had[id]!.pictures } })), order })
    return { ok: true }
  }
  const got = await ask('POST', '', { op: 'order', app, ids, ...(changing.length ? { fields: Object.fromEntries(changing.map((id) => [id, fields[id]])) } : {}) })
  const list = got && Array.isArray(got.answer.products) ? (got.answer.products as unknown[]).filter(isProduct) : null
  if (got?.status === 200 && list) {
    takeIn(list, app)
    addNoted(got.answer.noted)
    savedNow()
    void loadShop()
    return { ok: true }
  }
  // (somebody made or removed one meanwhile: the list as it stands is taken in)
  if (got?.status === 409 && list) return (takeIn(list, app), { ok: false, said: 'The products changed in Airtable while you were moving them. They are shown as they stand now: move them again.' })
  return back(got ? (typeof got.answer.problem === 'string' ? got.answer.problem : (SAID[String(got.answer.error ?? '')] ?? NOT_SAVED)) : NOT_SAVED)
}

/** The site's own photographs of a product, as it shows them (store/src/pictures.ts, `shownOf`), copied into
 * Airtable in the order given, and Use Airtable images turned on: the first change Settings makes to a product
 * whose pictures are the site's (Dom, 8 Dec: "show the images the site actually shows"). What it shows is then
 * Airtable's, as it was; and the change is made to that. `shots` is each by where it is on the site, its small
 * one, and its file's name. */
export function adoptPictures(id: string, shots: { path: string; small: string; name: string }[]): Promise<Outcome> {
  if (!ACCOUNT_DEMO) return sent({ op: 'adopt', id, paths: shots.map((shot) => shot.path) })
  return keptHere(
    id,
    (product) =>
      product!.fields.usePictures
        ? SAID.changed!
        : { ...product!, pictures: shots.map((shot, n) => ({ id: `${id}-site-${n}-${Date.now().toString(36)}`, url: shot.path, small: shot.small, name: shot.name })), fields: { ...product!.fields, usePictures: true } },
    (now) => NOTE.picturesChanged(now.fields.name),
  )
}

/** Puts the pictures a product keeps in an order, and lets go of the rest. */
export function setPictures(id: string, keepIds: string[], was: string[]): Promise<Outcome> {
  if (!ACCOUNT_DEMO) return sent({ op: 'pictures', id, keep: keepIds, was })
  return keptHere(
    id,
    (product) => ({ ...product!, pictures: keepIds.map((one) => product!.pictures.find((picture) => picture.id === one)).filter((picture): picture is Picture => !!picture) }),
    (now, had) => (sameValue(now.pictures.map((picture) => picture.id), had!.pictures.map((picture) => picture.id)) ? null : NOTE.pictures(now.fields.name, now.pictures.length < had!.pictures.length)),
  )
}

/** A picture from the computer, added to a product: made a JPEG no more than 2000 pixels on its long side (in
 * the demo, 800, since it is kept in this browser), and sent. */
export async function addPicture(id: string, file: File): Promise<Outcome> {
  if (!file.type.startsWith('image/')) return { ok: false, said: 'That is not a picture.' }
  const made = await jpegOf(file, ACCOUNT_DEMO ? 800 : 2000)
  if (!made) return { ok: false, said: 'That picture could not be read.' }
  if (!ACCOUNT_DEMO) return sent({ op: 'picture', id, file: { name: file.name, type: 'image/jpeg', base64: made.base64 } })
  return keptHere(
    id,
    (product) => ({
      ...product!,
      pictures: [...product!.pictures, { id: `${id}-added-${Date.now().toString(36)}`, url: made.url, small: made.url, name: file.name }],
      fields: { ...product!.fields, usePictures: true },
    }),
    (now) => NOTE.pictureAdded(now.fields.name),
  )
}

/** The most a picture sent is, as base64 (about 2.5 megabytes of JPEG): under what the server takes. */
const MOST_SENT = 3_400_000

/** A picture, drawn again as a JPEG no larger than it has to be. */
async function jpegOf(file: File, longest: number): Promise<{ base64: string; url: string } | null> {
  try {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()
    URL.revokeObjectURL(url)
    const scale = Math.min(1, longest / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const drawing = canvas.getContext('2d')
    if (!drawing) return null
    // (a picture with clear parts is put on white, as a JPEG has no clear)
    drawing.fillStyle = '#fff'
    drawing.fillRect(0, 0, canvas.width, canvas.height)
    drawing.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.86, 0.78, 0.68, 0.56]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality)
      const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
      if (base64.length <= MOST_SENT) return { base64, url: dataUrl }
    }
    return null
  } catch {
    return null
  }
}

/** Whether a field can be shown and saved: an optional one only where Products has its column. */
export const hasField = (key: string, columns: OptionalColumns): boolean => isFieldKey(key) && (!(OPTIONAL as readonly string[]).includes(key) || columns[key as keyof OptionalColumns])
