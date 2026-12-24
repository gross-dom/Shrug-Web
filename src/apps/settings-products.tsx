import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ChevronRight, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { FINISH_WORDS } from '../../store/shared/colors'
import { blankFields, FIELDS, FINISHES, fieldOf, GROUPS, groupIn, OWNERS_ONLY, PRODUCT_APPS, sameValue, shipsInOf, STANDINGS, standingFields, standingOf, standingsFor, STATUSES, type EditableProduct, type FieldKey, type ProductApp, type Group, type ProductFields, type Standing } from '../../store/shared/products'
import type { Kind } from '../../store/shared/rules'
import { shownOf } from '../../store/src/pictures'
import { builtGroupOf, paintIdOf, ALL_PAINTS } from '../data/workspace'
import { account, ACCOUNT_DEMO, isOwner } from '../os/account'
import { APPS } from '../os/apps'
import { addPicture, adoptPictures, createProduct, hasField, loadProducts, orderProducts, products, saveProduct, setHidden, setPictures, type Outcome } from '../os/products'
import { useStore } from '../os/store'
import { asking } from './settings-items'

// The products of the four stores, in Settings (Dom, 7 Dec: "WS — Obviously we need chair colours, variations,
// descriptions, pricing, images, variations, etc. This should update the Airtable and visa-versa — the two
// should be linked. Same with Own and Read and VIP."). WS has its chairs, Own its art, Read its books, and .VIP
// both of the last two, as each shows them (store/shared/products.ts, PRODUCT_APPS).
//
// A product is a row of Airtable's Products, and its home stays there: this pane reads the rows as it opens and
// a save is written to Airtable at once (os/products.ts), not kept for the window's Save as an app's lists
// are. So a product's form has a Save of its own, and says when it has saved. Somebody may change the same row
// in Airtable meanwhile: a save made from what is no longer so is not written, and the form shows what stands.
//
// The list is drawn as an app's lists are (settings-items.tsx: the same box, the same rows). A product is never
// deleted from here: it is Hidden, and stays in Airtable.

/** What opens from the list: a product, or a new one of a kind. */
export type ProductOpen = {
  product: string
  app: ProductApp
  kind?: Kind
  /** What the form says as it opens: that a new one was made. */
  said?: string
  /** What a new one begins with besides: a chair made from a group is in that group. */
  fields?: Partial<ProductFields>
  /** A field a new one must be given, and which is ready to be typed in: a Third Party's book is bought elsewhere, at its Link. */
  needs?: 'link'
}

/** One of a kind, in a sentence. */
const ONE: Partial<Record<Kind, string>> = { Chair: 'chair', Art: 'piece', Book: 'book' }
const KEPT_THERE = 'Products are kept in Airtable. A change here is saved there, and a change there shows here.'

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2, minimumFractionDigits: 0 })
/** What is said under a product's name in the list: its price, how it stands, and how many are in stock where that is counted. */
const lineOf = (product: EditableProduct) =>
  [product.fields.vipPrice !== null ? money.format(product.fields.vipPrice) : product.fields.link ? 'Bought elsewhere' : '', product.fields.status === 'Hidden' ? '' : standingOf(product.kind, product.fields), product.fields.left !== null ? `${product.fields.left} in stock` : ''].filter(Boolean).join(' · ')

/** A chair's paint, as the list's little swatch shows it: its own Colour, or the built-in color of its name. */
/** The picture a product has in the list: the one its pages show. That is Airtable's own where there is one
 * and it is the one in use; otherwise the first of the photographs kept with the site, which is what most
 * products have and Airtable does not hold (Dom, 9 Dec, of Read's list: "These images don't load": only
 * Airtable's own were looked for, and the books have none there). A chair without a picture of its own
 * keeps its color. */
function faceOf(product: EditableProduct, paint: string | null): string | undefined {
  const own = product.pictures[0]
  const mine = own ? own.small || own.url : undefined
  if ((product.fields.usePictures && mine) || paint) return mine
  return shownOf({ name: product.fields.name, kept: product.kept, kind: product.kind, picture: null, pictures: [] })[0]?.small ?? mine
}
const paintOf = (product: EditableProduct) => (product.kind !== 'Chair' ? null : product.fields.colour || (ALL_PAINTS.find((paint) => paint.id === paintIdOf(product.kept || product.fields.name))?.color ?? null))

/** Whether a product is off the site: Hidden, or how it stands is nothing the stores show. */
const offSite = (product: EditableProduct) => !['Available', 'Pre-order', 'On request'].includes(product.fields.status)

/** One box of an app's list: its heading, and its rows, in their order. */
interface Box {
  key: string
  name: string
  list: EditableProduct[]
}

/** The group a chair is in: the one its row's Section says, or where it says none, the one the site was built with. */
const groupOf = (product: EditableProduct): Group => groupIn(product.fields.section) ?? builtGroupOf(product.fields.name)
/** A book of somebody else's: one bought elsewhere (its Link), or one by somebody named that has no price here (as
 * the store reads a book, shared/rules.ts, `notOurs`). */
const thirdParty = (product: EditableProduct) => !!product.fields.link || (!!product.fields.by && product.fields.vipPrice === null && product.fields.points === null)

/** The boxes an app's products are listed in. WS has two, Priority and Secondary (Dom, 8 Dec: "Break out products
 * into Priority 8 and Secondary 16"): the colours the studio opens on, and the more. Read has two, Shrug's and
 * Third Party (Dom, 8 Dec: "Read should split categories into Shrug's and Third Party"). Own and .VIP have one. */
function boxesOf(app: ProductApp, list: EditableProduct[]): Box[] {
  if (app === 'workspace') return GROUPS.map((group) => ({ key: group, name: group, list: list.filter((product) => groupOf(product) === group) }))
  if (app === 'books')
    return [
      { key: 'shrugs', name: 'Shrug’s', list: list.filter((product) => !thirdParty(product)) },
      { key: 'third', name: 'Third Party', list: list.filter(thirdParty) },
    ]
  return [{ key: 'all', name: 'Products', list }]
}

/** What moving a chair into another group writes besides its place: the group, in Products → Section; and where
 * its row did not say how it stands (no Section, Ships in empty, one of the sixteen more colours, which the site
 * says are made on demand), that too, so that it stands as it did. */
function regroup(product: EditableProduct, to: Group): Partial<ProductFields> {
  const shipsIn = shipsInOf(product.kind, product.fields)
  return { section: to, ...(shipsIn && !product.fields.shipsIn ? { shipsIn } : {}) }
}

/** An app's products: a row each, which opens to its form. The rows are ticked, dragged into another order and
 * taken off the site as any list's in Settings are (Dom, 7 Dec: the controls "should also be a blanket
 * improvement across each of the apps inside settings"), with two differences that are Airtable's: a row's x
 * hides its product, which is never deleted from here; and an order is saved as it is made (Products → Place),
 * not kept for the window's Save. WS's chairs are in two groups, and Read's books in two (`boxesOf`): a chair is
 * moved from one group into the other by dragging it there, by its arrows past the end of its group, or with
 * the ticked ones by "Move to" (Dom, 8 Dec: "I should be able to move colours between Priority 8 and Secondary
 * 16"), and its group is saved with the order (Products → Section). A book is Shrug's or a Third Party's by
 * what its row says, and is moved only within its box. */
export function ProductsBox({ app, open }: { app: ProductApp; open: (to: ProductOpen) => void }) {
  const status = useStore(products, (s) => s.status[app])
  const ids = useStore(products, (s) => s.of[app]?.join(' ') ?? '')
  const byId = useStore(products, (s) => s.byId)
  const head = useId()
  useEffect(() => void loadProducts(app), [app])
  const list = useMemo(() => (ids ? ids.split(' ').map((id) => byId[id]).filter((one): one is EditableProduct => !!one) : []), [ids, byId])
  const boxes = useMemo(() => boxesOf(app, list), [app, list])
  /** Whether a row can be moved from one box into another: a chair from one group into the other. */
  const crosses = app === 'workspace'
  const kinds = PRODUCT_APPS[app] as readonly Kind[]
  /** The rows that are ticked. */
  const [picked, setPicked] = useState<readonly string[]>([])
  /** The row a run of them is counted from, with Shift held. */
  const from = useRef<string | null>(null)
  /** What is being dragged: one row, or every ticked row when one of them is taken hold of; and the box it is from. */
  const [dragged, setDragged] = useState<{ ids: readonly string[]; box: string } | null>(null)
  /** Where it would land: before the row at this place in a box (the number of its rows: after the last). */
  const [over, setOver] = useState<{ box: string; at: number } | null>(null)
  /** What became of the last thing done to the list: said under its head. */
  const [said, setSaid] = useState<{ words: string; wrong?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  // (what was ticked and is no longer there is not ticked; and they are in the list's order)
  const chosen = useMemo(() => list.filter((product) => picked.includes(product.id)).map((product) => product.id), [list, picked])
  const nameOf = (product: EditableProduct) => product.fields.name || 'Untitled'

  const pick = (box: Box, id: string, shift: boolean) => {
    const a = box.list.findIndex((one) => one.id === from.current)
    const b = box.list.findIndex((one) => one.id === id)
    if (shift && a >= 0 && b >= 0) {
      const run = box.list.slice(Math.min(a, b), Math.max(a, b) + 1).map((one) => one.id)
      setPicked([...new Set([...chosen, ...run])])
      return
    }
    setPicked(chosen.includes(id) ? chosen.filter((one) => one !== id) : [...chosen, id])
    from.current = id
  }
  /** Puts rows before the row at a place in a box as it stands, and saves the order: the boxes' rows one box after
   * another, which is the order the app lists them in. A chair put into the other group has its group saved with it. */
  const move = async (moving: readonly string[], to: string, at: number) => {
    const target = boxes.find((box) => box.key === to)
    if (!target) return
    const going = list.filter((product) => moving.includes(product.id))
    const staying = target.list.filter((product) => !moving.includes(product.id)).map((product) => product.id)
    const before = target.list.slice(0, at).filter((product) => !moving.includes(product.id)).length
    const next = boxes.flatMap((box) => (box.key === to ? [...staying.slice(0, before), ...going.map((product) => product.id), ...staying.slice(before)] : box.list.filter((product) => !moving.includes(product.id)).map((product) => product.id)))
    const fields = crosses ? Object.fromEntries(going.filter((product) => groupOf(product) !== to).map((product) => [product.id, regroup(product, to as Group)])) : {}
    if (next.every((id, i) => id === list[i]?.id) && !Object.keys(fields).length) return
    setBusy(true)
    const done = await orderProducts(app, next, fields)
    setBusy(false)
    const regrouped = Object.keys(fields).length
    setSaid(done.ok ? { words: regrouped ? `${regrouped === 1 ? `“${nameOf(going.find((product) => fields[product.id])!)}” is` : `${regrouped} are`} in ${to} now. The new order is saved.` : 'The new order is saved.' } : { words: done.said, wrong: true })
    if (done.ok && regrouped) setPicked([])
  }
  /** Hides or shows several, one after another, and says how it went. */
  const several = async (those: EditableProduct[], hidden: boolean) => {
    setBusy(true)
    let done = 0
    let wrong = ''
    for (const product of those) {
      const got = await setHidden(product.id, hidden, product.fields.status)
      if (got.ok) done++
      else wrong ||= got.said
    }
    setBusy(false)
    setPicked([])
    const went = those.length === 1 ? `“${nameOf(those[0]!)}” is ${hidden ? 'hidden. It stays in Airtable.' : 'shown on the site.'}` : `${done} ${hidden ? 'hidden. They stay in Airtable.' : 'shown on the site.'}`
    setSaid(wrong ? { words: `${done} of ${those.length} ${hidden ? 'hidden' : 'shown'}. ${wrong}`, wrong: true } : { words: went })
  }
  /** Hiding is asked about first, whether it is one or several. */
  const hide = (those: EditableProduct[]) => {
    if (!those.length) return
    asking.set({
      title: those.length === 1 ? `Hide “${nameOf(those[0]!)}”?` : `Hide ${those.length} products?`,
      words: `${those.length === 1 ? 'It is' : 'They are'} taken off the site at once. Hidden products stay in Airtable, and can be shown again here.`,
      go: 'Hide',
      then: () => void several(those, true),
    })
  }
  const keys = (e: KeyboardEvent) => {
    if (!chosen.length || busy || (e.target as HTMLElement).closest('input, textarea, select')) return
    if (e.key === 'Escape') setPicked([])
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      hide(list.filter((product) => chosen.includes(product.id) && !offSite(product)))
    }
  }
  /** A box: its head, which says what it is and how many it has, and its rows. */
  const drawBox = (box: Box, n: number) => {
    const ticked = box.list.filter((product) => chosen.includes(product.id))
    const other = crosses ? boxes.find((one) => one.key !== box.key) : undefined
    const one = boxes.length > 1
    const boxHead = one ? `${head}-${box.key}` : head
    return (
      <div key={box.key} className={one ? 'sets-items' : undefined} data-sets-group={one ? box.key : undefined} role={one ? 'group' : undefined} aria-labelledby={one ? boxHead : undefined}>
        <header className="sets-items__head" data-picking={ticked.length || undefined}>
          <h3 id={boxHead} className="sets-sub">
            {box.name}
          </h3>
          <span className="sets-items__count" data-sets-count aria-live="polite">
            {status !== 'ready' ? '' : ticked.length ? `${ticked.length} of ${box.list.length} selected` : box.list.length}
          </span>
          {ticked.length > 0 ? (
            <>
              {ticked.length < box.list.length && (
                <button type="button" className="sets-btn" data-sets-all onClick={() => setPicked([...new Set([...chosen, ...box.list.map((product) => product.id)])])}>
                  Select All
                </button>
              )}
              <button type="button" className="sets-btn" data-sets-none onClick={() => setPicked(chosen.filter((id) => !box.list.some((product) => product.id === id)))}>
                Deselect
              </button>
              {other && (
                <button type="button" className="sets-btn" data-sets-move-to={other.key} disabled={busy} onClick={() => void move(ticked.map((product) => product.id), other.key, other.list.length)}>
                  Move to {other.name}
                </button>
              )}
              {ticked.some(offSite) && (
                <button type="button" className="sets-btn" data-sets-show-picked disabled={busy} onClick={() => void several(ticked.filter(offSite), false)}>
                  Show
                </button>
              )}
              {ticked.some((product) => !offSite(product)) && (
                <button type="button" className="sets-btn sets-btn--away" data-sets-hide-picked disabled={busy} onClick={() => hide(ticked.filter((product) => !offSite(product)))}>
                  Hide…
                </button>
              )}
            </>
          ) : (
            kinds.map((kind) => (
              <button
                key={kind}
                type="button"
                className="sets-btn"
                data-sets-new-product={kind}
                disabled={status !== 'ready'}
                // (a new chair is made in the group it is made from; a new book in Third Party is one bought elsewhere, and is asked where first)
                onClick={() => open({ product: 'new', app, kind, ...(app === 'workspace' ? { fields: { section: box.key } } : {}), ...(box.key === 'third' ? { needs: 'link' as const } : {}) })}
              >
                New {kinds.length > 1 ? ONE[kind] : 'product'}
              </button>
            ))
          )}
        </header>
        {status === 'ready' &&
          (box.list.length || (crosses && dragged) ? (
            <div
              className="sets-box"
              role="list"
              aria-busy={busy || undefined}
              data-sets-empty={!box.list.length || undefined}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(null)}
              // (dropped on an empty group, or below its rows: at its end)
              onDragOver={(e) => {
                if (!dragged || box.list.length || (!crosses && dragged.box !== box.key)) return
                e.preventDefault()
                setOver({ box: box.key, at: 0 })
              }}
              onDrop={(e) => {
                if (!dragged || box.list.length) return
                e.preventDefault()
                void move(dragged.ids, box.key, 0)
                setDragged(null)
                setOver(null)
              }}
            >
              {box.list.map((product, i) => {
                const hidden = offSite(product)
                const paint = paintOf(product)
                const picture = faceOf(product, paint)
                const name = nameOf(product)
                const isTicked = chosen.includes(product.id)
                // (the arrows go past the end of a group into the other; a book's stay in its box)
                const up = i > 0 ? () => void move([product.id], box.key, i - 1) : crosses && n > 0 ? () => void move([product.id], boxes[n - 1]!.key, boxes[n - 1]!.list.length) : null
                const down = i < box.list.length - 1 ? () => void move([product.id], box.key, i + 2) : crosses && n < boxes.length - 1 ? () => void move([product.id], boxes[n + 1]!.key, 0) : null
                return (
                  <div
                    key={product.id}
                    className="sets-row sets-row--tall sets-item"
                    role="listitem"
                    data-sets-product={product.id}
                    data-hidden={hidden || undefined}
                    data-picked={isTicked || undefined}
                    data-dragged={dragged?.ids.includes(product.id) || undefined}
                    data-over={!dragged || over?.box !== box.key ? undefined : over.at === i ? 'before' : over.at === i + 1 && i === box.list.length - 1 ? 'after' : undefined}
                    draggable={!busy}
                    onDragStart={(e) => {
                      // (a ticked row takes every ticked row of its box with it; any other goes alone)
                      const moving = isTicked ? ticked.map((one) => one.id) : [product.id]
                      e.dataTransfer.effectAllowed = 'move'
                      e.dataTransfer.setData('text/plain', moving.length > 1 ? `${moving.length} products` : name)
                      setDragged({ ids: moving, box: box.key })
                    }}
                    onDragOver={(e) => {
                      if (!dragged || (!crosses && dragged.box !== box.key)) return
                      e.preventDefault()
                      e.stopPropagation()
                      e.dataTransfer.dropEffect = 'move'
                      const edge = e.currentTarget.getBoundingClientRect()
                      setOver({ box: box.key, at: e.clientY < edge.top + edge.height / 2 ? i : i + 1 })
                    }}
                    onDrop={(e) => {
                      if (!dragged) return
                      e.preventDefault()
                      e.stopPropagation()
                      if (over && over.box === box.key) void move(dragged.ids, box.key, over.at)
                      setDragged(null)
                      setOver(null)
                    }}
                    onDragEnd={() => (setDragged(null), setOver(null))}
                  >
                    <button type="button" className="sets-pick" role="checkbox" aria-checked={isTicked} aria-label={`Select “${name}”`} data-sets-pick onClick={(e) => pick(box, product.id, e.shiftKey)}>
                      {isTicked && <Check size={11} strokeWidth={3.2} aria-hidden />}
                    </button>
                    <span className="sets-prod__face" aria-hidden style={paint && !picture ? { background: paint } : undefined}>
                      {picture && <img src={picture} alt="" loading="lazy" draggable={false} />}
                    </span>
                    <button type="button" className="sets-row__open sets-item__open" onClick={() => open({ product: product.id, app })} aria-label={`${name}: edit`}>
                      <span className="sets-item__words">
                        <span className="sets-item__title">{name}</span>
                        <span className="sets-item__line">{lineOf(product)}</span>
                      </span>
                    </button>
                    {hidden && <span className="sets-item__says">Hidden</span>}
                    <span className="sets-item__moves">
                      <button type="button" className="sets-move" disabled={busy || !up} aria-label={i === 0 && up ? `Move “${name}” to ${boxes[n - 1]!.name}` : `Move “${name}” up`} data-sets-up onClick={() => up?.()}>
                        <ArrowUp size={13} strokeWidth={2.2} aria-hidden />
                      </button>
                      <button type="button" className="sets-move" disabled={busy || !down} aria-label={i === box.list.length - 1 && down ? `Move “${name}” to ${boxes[n + 1]!.name}` : `Move “${name}” down`} data-sets-down onClick={() => down?.()}>
                        <ArrowDown size={13} strokeWidth={2.2} aria-hidden />
                      </button>
                    </span>
                    {/* (a product is not deleted from here: its x takes it off the site, and one that is off it has none) */}
                    {hidden ? (
                      <span className="sets-item__nox" aria-hidden />
                    ) : (
                      <button type="button" className="sets-move sets-item__x" disabled={busy} aria-label={`Hide “${name}”`} data-sets-x onClick={() => hide([product])}>
                        <X size={14} strokeWidth={2.2} aria-hidden />
                      </button>
                    )}
                  </div>
                )
              })}
              {!box.list.length && (
                <p className="sets-note" data-over={over?.box === box.key || undefined}>
                  Drop here to move it to {box.name}.
                </p>
              )}
            </div>
          ) : (
            <p className="sets-note" role="status">
              Nothing here yet.
            </p>
          ))}
      </div>
    )
  }
  return (
    <section className={`sets-prods${boxes.length > 1 && status === 'ready' ? '' : ' sets-items'}`} data-sets-products={app} aria-labelledby={boxes.length > 1 ? undefined : head} aria-label={boxes.length > 1 ? `${APPS[app].name}’s products` : undefined} onKeyDown={keys}>
      {said && (
        <p className="sets-note sets-prods__said" role={said.wrong ? 'alert' : 'status'} data-sets-products-said data-problem={said.wrong || undefined}>
          {said.words}
        </p>
      )}
      {status === 'ready' ? (
        boxes.length > 1 ? (
          boxes.map(drawBox)
        ) : (
          drawBox(boxes[0]!, 0)
        )
      ) : (
        <>
          <header className="sets-items__head">
            <h3 id={head} className="sets-sub">
              Products
            </h3>
          </header>
          <p className="sets-note" role="status" data-sets-products-status={status ?? 'loading'}>
            {status === 'down' ? 'Airtable did not answer. Close this pane and open it again in a moment.' : 'Reading the products from Airtable…'}
          </p>
        </>
      )}
      <p className="sets-note" data-sets-kept-there>
        {KEPT_THERE} Drag a row, or use its arrows, to change the order {app === 'workspace' ? 'WS shows its colours in: Priority are the colours it opens on, and Secondary the more. Drag a colour into the other group, or tick it and Move to, to move it there' : 'the store lists them in'}: it is saved as you do. A row’s x hides its product: hidden products stay in Airtable.
        {ACCOUNT_DEMO ? ' (In the demo, the demo’s products, and what you save is kept in this browser.)' : ''}
      </p>
    </section>
  )
}

/** A field's value as it is saved: a price or a count typed as words ("1,200", "$40") is read as the number it is. */
function numbered(key: FieldKey, value: unknown): unknown {
  const kind = FIELDS[key].kind
  if ((kind !== 'money' && kind !== 'count') || typeof value !== 'string') return value
  const said = value.replace(/[$,\s]/g, '')
  if (said === '') return null
  const n = Number(said)
  return Number.isFinite(n) && /^-?\d*\.?\d+$|^-?\d+\.$/.test(said) ? n : value
}

/** The fields a form shows for a kind, in its boxes. (Dom, 8 Dec, of WS and then of Own and Read "to match":
 * "Remove variations", "Remove "Ships in"… Remove details. Remove Edition. Add Quantity", and "Remove mentions of
 * Points for now". Those columns stay in Airtable, and the stores still read them: they are only not in the
 * form. Ships in is how a product stands, in the Status pop-up: `standingFields`, shared/products.ts.) A book
 * keeps who it is by and where it is bought, which say whether it is Shrug's or a Third Party's. */
function boxesFor(kind: Kind): { name?: string; keys: FieldKey[] }[] {
  return [
    { keys: ['name', 'status', 'left'] },
    { keys: ['description'] },
    { name: 'Price', keys: ['vipPrice', 'msrp', 'floor', 'postage'] },
    ...(kind === 'Chair' ? [{ name: 'Colour', keys: ['colour', 'finish'] as FieldKey[] }] : []),
    ...(kind === 'Book' ? [{ name: 'Author and Link', keys: ['by', 'link'] as FieldKey[] }] : []),
  ]
}

/** Lines under a field, for whoever fills it in. */
const HINTS: Partial<Record<FieldKey, string>> = {
  vipPrice: 'What a member pays, in dollars.',
  msrp: 'What someone not logged in pays, where that is more.',
  // (Dom, 8 Dec, in these words)
  floor: 'The least that is paid in dollars after using points.',
  colour: 'As six figures after #: #ff302c. A chair of a new colour is drawn in it.',
  link: 'For a book that is bought elsewhere: its page there.',
  left: 'How many are in stock. Empty: no limit.',
}

/** One field of the form, its name at the left and its control at the right, as settings-items.tsx draws one. */
function FieldRow({ id, value, set, locked, problem, offered, needed }: { id: FieldKey; value: unknown; set: (value: unknown) => void; locked: boolean; problem: string | null; /** For Status: the standings offered, in place of every Status there is. */ offered?: { id: string; name: string }[]; /** It must be filled in before the form is saved, and says so. */ needed?: string }) {
  const spec = FIELDS[id]
  const label = useId()
  const under = (problem || needed || HINTS[id]) && (
    <span className="sets-field__under" data-problem={problem ? true : undefined} role={problem ? 'alert' : undefined}>
      {problem ?? needed ?? HINTS[id]}
    </span>
  )
  if (spec.kind === 'switch')
    return (
      <div className="sets-row sets-field">
        <span id={label} className="sets-row__name">
          {spec.name}
          {under}
        </span>
        <button type="button" className="sets-switch" role="switch" aria-checked={value === true} aria-labelledby={label} data-sets-product-field={id} disabled={locked} onClick={() => set(value !== true)}>
          <span className="sets-switch__knob" aria-hidden />
        </button>
      </div>
    )
  if (spec.kind === 'status' || spec.kind === 'finish') {
    const choices = spec.kind === 'status' ? (offered ?? STATUSES.map((one) => ({ id: one as string, name: one as string }))) : [{ id: '', name: 'None' }, ...FINISHES.map((one) => ({ id: one as string, name: FINISH_WORDS[one] }))]
    // (a status Airtable has that is not one of these is said as it is, and is not one to choose)
    const said = choices.find((choice) => choice.id === value)?.name ?? String(value || '—')
    return (
      <div className="sets-row sets-field">
        <span id={label} className="sets-row__name">
          {spec.name}
          {under}
        </span>
        <span className="sets-pop" data-locked={locked || undefined}>
          <span className="sets-pop__says" aria-hidden>
            {said}
          </span>
          <svg className="sets-pop__arrows" viewBox="0 0 8 12" width="8" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M1.5 4.2 4 1.7l2.5 2.5M1.5 7.8 4 10.3l2.5-2.5" />
          </svg>
          <select aria-labelledby={label} data-sets-product-field={id} value={String(value ?? '')} disabled={locked} onChange={(e) => set(e.target.value)}>
            {!choices.some((choice) => choice.id === value) && <option value={String(value ?? '')}>{said}</option>}
            {choices.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.name}
              </option>
            ))}
          </select>
        </span>
      </div>
    )
  }
  if (spec.kind === 'long')
    return (
      <div className="sets-field sets-field--long">
        <span id={label} className="sets-field__name">
          {spec.name}
        </span>
        <textarea className="sets-words" aria-labelledby={label} data-sets-product-field={id} value={String(value ?? '')} spellCheck disabled={locked} onChange={(e) => set(e.target.value)} />
        {under}
      </div>
    )
  const number = spec.kind === 'money' || spec.kind === 'count'
  return (
    <div className="sets-row sets-field sets-field--typed">
      <span id={label} className="sets-field__name">
        {spec.name}
      </span>
      <span className="sets-field__control">
        <span className="sets-prod__typed">
          {spec.kind === 'money' && <span className="sets-prod__unit">$</span>}
          {spec.kind === 'colour' && <span className="sets-prod__swatch" aria-hidden style={{ background: /^#[0-9a-f]{6}$/i.test(String(value)) ? String(value) : 'transparent' }} />}
          <input
            className="sets-input"
            type={spec.kind === 'day' ? 'date' : 'text'}
            inputMode={number ? 'decimal' : spec.kind === 'link' ? 'url' : undefined}
            aria-labelledby={label}
            aria-required={needed ? true : undefined}
            data-sets-product-field={id}
            data-needed={needed ? true : undefined}
            value={value === null || value === undefined ? '' : String(value)}
            placeholder={number ? 'None' : spec.kind === 'colour' ? '#rrggbb' : undefined}
            spellCheck={spec.kind === 'text'}
            autoComplete="off"
            disabled={locked}
            // (a number is kept as it is typed, and read as one when it is: `numbered`, above)
            onChange={(e) => set(number && e.target.value.trim() === '' ? null : e.target.value)}
          />
        </span>
        {under}
      </span>
    </div>
  )
}

/** A product's images (Dom, 8 Dec: "Rename Pictures to Images", and "show the images the site actually shows"):
 * the ones its page shows, in their order, each to be moved or let go of, and a way to add one from the computer.
 * Those are Airtable's (Products → Picture) where its row has “Use Airtable images” on, or the site has none of its
 * own for it; otherwise they are the photographs kept with the site (store/src/pictures.ts, `shownOf`; for a chair,
 * the ones WS shows beside it). Those are not Airtable's to change: the first change made to them here copies them
 * into Airtable, in their order, turns “Use Airtable images” on, and then makes the change, so that what the site
 * shows is Airtable's from then on, as it was but for the change (`adoptPictures`, os/products.ts). */
function PicturesBox({ product, say, toggle }: { product: EditableProduct; say: (outcome: Outcome, saved: string) => void; toggle: React.ReactNode }) {
  const file = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const columns = useStore(products, (s) => s.columns)
  /** The site's own, where they are the ones shown: until the first change, which makes them Airtable's. */
  const site = useMemo(() => (product.fields.usePictures && product.pictures.length ? [] : shownOf({ name: product.fields.name, kept: product.kept, kind: product.kind, picture: null, pictures: [] })), [product.fields.usePictures, product.pictures.length, product.fields.name, product.kept, product.kind])
  const theSite = site.length > 0 && columns.usePictures
  const shown: { key: string; small: string; name: string }[] = theSite ? site.map((shot) => ({ key: shot.path, small: shot.small, name: shot.name })) : product.pictures.map((picture) => ({ key: picture.id, small: picture.small || picture.url, name: picture.name }))
  const ids = product.pictures.map((picture) => picture.id)
  const said = (outcome: Outcome, words: string) => say(outcome, theSite && outcome.ok ? `${words}. Its images are kept in Airtable now, and “Use Airtable images” is on.` : words)
  /** Puts the images in this order, of the ones shown by their place: the site's copied into Airtable so, or Airtable's own. */
  const put = async (order: number[]) => {
    setBusy(true)
    if (theSite) said(await adoptPictures(product.id, order.map((n) => site[n]!)), 'Saved')
    else say(await setPictures(product.id, order.map((n) => ids[n]!), ids), 'Saved')
    setBusy(false)
  }
  const chosen = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]
    e.target.value = ''
    if (!picked) return
    setBusy(true)
    // (the site's own, copied into Airtable first: the new one goes after them)
    const first = theSite ? await adoptPictures(product.id, site) : null
    if (first && !first.ok) say(first, '')
    else said(await addPicture(product.id, picked), 'Image added')
    setBusy(false)
  }
  const places = shown.map((_, n) => n)
  return (
    <>
      <h3 className="sets-sub sets-prod__sub">Images</h3>
      <div className="sets-box">
        {shown.length > 0 && (
          <ol className="sets-prod__pictures" aria-label="Its images as the site shows them, the first first" data-sets-pictures={theSite ? 'site' : 'airtable'}>
            {shown.map((picture, n) => (
              <li key={picture.key} className="sets-prod__picture" data-sets-picture={n}>
                <img src={picture.small} alt={picture.name || `Image ${n + 1}`} loading="lazy" draggable={false} />
                <span className="sets-prod__picture-moves">
                  <button type="button" className="sets-move" aria-label={`Move image ${n + 1} earlier`} disabled={busy || n === 0} onClick={() => void put(places.map((at) => (at === n - 1 ? n : at === n ? n - 1 : at)))}>
                    <ArrowLeft size={13} strokeWidth={2.2} aria-hidden />
                  </button>
                  <button type="button" className="sets-move" aria-label={`Move image ${n + 1} later`} disabled={busy || n === shown.length - 1} onClick={() => void put(places.map((at) => (at === n + 1 ? n : at === n ? n + 1 : at)))}>
                    <ArrowRight size={13} strokeWidth={2.2} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="sets-move sets-item__x"
                    aria-label={`Remove image ${n + 1}`}
                    data-sets-picture-x={n}
                    // (the last of the site's own is not taken away: with none in Airtable, the site shows its own again)
                    disabled={busy || (theSite && shown.length === 1)}
                    onClick={() =>
                      asking.set({
                        title: 'Remove this image?',
                        words: theSite ? 'It is taken off the product at once. The site’s images are copied into Airtable first, without it, and “Use Airtable images” is turned on.' : 'It is taken off the product in Airtable at once.',
                        go: 'Remove',
                        then: () => void put(places.filter((at) => at !== n)),
                      })
                    }
                  >
                    <X size={14} strokeWidth={2.2} aria-hidden />
                  </button>
                </span>
              </li>
            ))}
          </ol>
        )}
        {toggle}
        <div className="sets-row">
          <span className="sets-row__name">{shown.length ? 'Add another from your computer' : 'No images yet'}</span>
          <input ref={file} type="file" accept="image/*" hidden aria-label="An image from your computer" tabIndex={-1} data-sets-picture-file onChange={(e) => void chosen(e)} />
          <button type="button" className="sets-btn" data-sets-picture-add disabled={busy} onClick={() => file.current?.click()}>
            {busy ? 'Sending…' : 'Add Image…'}
          </button>
        </div>
      </div>
      <p className="sets-note" data-sets-pictures-note>
        These are the images the site shows, in order. An image added is made a JPEG no larger than 2000 pixels and saved in Airtable at once.
        {theSite
          ? ' They are the photographs kept with the site: the first change made here copies them into Airtable and turns on “Use Airtable images”, so that the site shows Airtable’s from then on.'
          : columns.usePictures
            ? ' With “Use Airtable images” off, the photographs kept with the site are shown, where it has them.'
            : ''}
        {product.kind === 'Chair' ? ' A chair keeps its 3D view and the picture it is bought by whatever is here: these are the ones WS shows beside it.' : ''}
      </p>
    </>
  )
}

/** A product's form: its fields in grouped boxes, a Save of its own, and a way to hide it or show it. A new one is made at its first Save. */
export function ProductPane({ open, back, opened }: { open: ProductOpen; back: () => void; opened: (id: string, said: string) => void }) {
  const isNew = open.product === 'new'
  const stored = useStore(products, (s) => (isNew ? null : (s.byId[open.product] ?? null)))
  const columns = useStore(products, (s) => s.columns)
  const owner = useStore(account, isOwner)
  const kind: Kind = stored?.kind ?? open.kind ?? (PRODUCT_APPS[open.app][0] as Kind)
  // (a new one begins with what it was opened with: a chair made from a group is in that group)
  const base = useMemo<ProductFields>(() => stored?.fields ?? { ...blankFields(), ...open.fields }, [stored]) // eslint-disable-line react-hooks/exhaustive-deps
  /** A new book in Third Party is bought elsewhere: its Link is asked for first, and it is not made without one. */
  const needsLink = isNew && open.needs === 'link'
  const pane = useRef<HTMLElement>(null)
  useEffect(() => {
    if (needsLink) pane.current?.querySelector<HTMLInputElement>('[data-sets-product-field="link"]')?.focus()
  }, [needsLink])
  const [draft, setDraft] = useState<ProductFields>(base)
  // (what was saved, or somebody else's change that came back instead, is what the form shows from then on)
  useEffect(() => setDraft(base), [base])
  const [said, setSaid] = useState<{ words: string; bad?: boolean } | null>(open.said ? { words: open.said } : null)
  const [saving, setSaving] = useState(false)
  // (it is gone: the store no longer has it)
  useEffect(() => {
    if (!isNew && !stored) back()
  }, [isNew, stored, back])
  if (!isNew && !stored) return null

  const changed = (Object.keys(draft) as FieldKey[]).filter((key) => !sameValue(numbered(key, draft[key]), base[key]))
  const problems = Object.fromEntries(changed.map((key) => [key, fieldOf(key, numbered(key, draft[key]))]).filter(([, got]) => typeof got === 'object' && 'problem' in (got as object)).map(([key, got]) => [key, (got as { problem: string }).problem])) as Partial<Record<FieldKey, string>>
  const say = (outcome: Outcome, words: string) => setSaid(outcome.ok ? { words } : { words: outcome.said, bad: true })
  const save = async () => {
    if (!changed.length || Object.keys(problems).length) return
    setSaving(true)
    setSaid(null)
    if (isNew) {
      const fields = Object.fromEntries(changed.map((key) => [key, numbered(key, draft[key])])) as Partial<ProductFields>
      const outcome = await createProduct(kind, { ...open.fields, ...fields, status: draft.status })
      setSaving(false)
      if (outcome.ok) opened(outcome.product.id, outcome.product.fields.status === 'Hidden' ? 'Saved. It is hidden until you show it.' : 'Saved')
      else say(outcome, '')
      return
    }
    const outcome = await saveProduct(stored!.id, Object.fromEntries(changed.map((key) => [key, numbered(key, draft[key])])), Object.fromEntries(changed.map((key) => [key, base[key]])))
    setSaving(false)
    say(outcome, 'Saved')
  }
  const hidden = draft.status === 'Hidden'
  const title = draft.name.trim() || (isNew ? `New ${ONE[kind] ?? 'product'}` : 'Untitled')
  const lockedOf = (key: FieldKey) => saving || (!owner && OWNERS_ONLY.includes(key))
  return (
    <section ref={pane} className="sets-pane" data-sets-pane="product" data-sets-editing={isNew ? 'new' : stored!.id} aria-labelledby="sets-product">
      <button type="button" className="sets-back" onClick={back}>
        <ChevronRight size={14} strokeWidth={2.4} aria-hidden style={{ transform: 'scaleX(-1)' }} />
        {APPS[open.app].name}
      </button>
      <h2 id="sets-product" className="sets-h">
        {title}
      </h2>
      <p className="sets-lede">
        {isNew ? `A new ${ONE[kind] ?? 'product'} in ${APPS[open.app].name}. It is made in Airtable when you save it, hidden until you show it.` : `One ${ONE[kind] ?? 'product'} in ${APPS[open.app].name}.`} {KEPT_THERE}
      </p>
      {boxesFor(kind).map((box) => {
        const keys = box.keys.filter((key) => hasField(key, columns))
        if (!keys.length) return null
        return (
          <div key={box.name ?? keys.join(' ')}>
            {box.name && <h3 className="sets-sub sets-prod__sub">{box.name}</h3>}
            <div className="sets-box">
              {keys.map((key) =>
                key === 'status' ? (
                  // (how it stands: Available, On Demand, and for a piece or a book Pre-order. Each writes Status and Ships in)
                  <FieldRow key={key} id={key} value={standingOf(kind, draft)} offered={standingsFor(kind).map((one) => ({ id: one, name: STANDINGS[one] }))} locked={lockedOf(key)} problem={problems.status ?? problems.shipsIn ?? null} set={(value) => setDraft((now) => (typeof value === 'string' && value in STANDINGS ? { ...now, ...standingFields(kind, now, value as Standing, builtGroupOf(now.name)) } : now))} />
                ) : (
                  <FieldRow key={key} id={key} value={draft[key]} locked={lockedOf(key)} problem={problems[key] ?? null} needed={needsLink && key === 'link' ? 'A Third Party’s book is bought elsewhere: its page there, beginning https://' : undefined} set={(value) => setDraft((now) => ({ ...now, [key]: value }))} />
                ),
              )}
            </div>
            {box.name === 'Price' && !owner && <p className="sets-note">Only an Owner can change what a product costs.</p>}
          </div>
        )
      })}
      <div className="sets-box">
        <div className="sets-row sets-field sets-field--typed">
          <span className="sets-field__name">Who sees it</span>
          <span className="sets-field__control">
            <span className="sets-field__said" data-sets-visible>
              {(stored?.visibleTo ?? ['Everyone']).join(', ') || 'Nobody'}
            </span>
            <span className="sets-field__under">Set in Airtable (Products → Visible to).</span>
          </span>
        </div>
      </div>
      {!isNew && stored && (
        <PicturesBox
          product={stored}
          say={say}
          toggle={hasField('usePictures', columns) && <FieldRow id="usePictures" value={draft.usePictures} locked={saving} problem={null} set={(value) => setDraft((now) => ({ ...now, usePictures: value === true }))} />}
        />
      )}
      <div className="sets-prod__foot">
        <span className="sets-prod__said" data-sets-product-said={said ? (said.bad ? 'bad' : 'ok') : undefined} role={said?.bad ? 'alert' : 'status'}>
          {said?.words ?? (changed.length ? (changed.length === 1 ? '1 change not saved' : `${changed.length} changes not saved`) : '')}
        </span>
        {!isNew && stored && (
          <button
            type="button"
            className={`sets-btn${hidden ? '' : ' sets-btn--away'}`}
            data-sets-product-hide={hidden ? 'show' : 'hide'}
            disabled={saving || changed.includes('status')}
            onClick={() =>
              hidden
                ? void (async () => (setSaving(true), say(await setHidden(stored.id, false, base.status), 'Shown on the site'), setSaving(false)))()
                : asking.set({
                    title: `Hide “${title}”?`,
                    words: 'It is taken off the site at once. Hidden products stay in Airtable, and can be shown again here.',
                    go: 'Hide',
                    then: () => void (async () => (setSaving(true), say(await setHidden(stored.id, true, base.status), 'Hidden. It stays in Airtable.'), setSaving(false)))(),
                  })
            }
          >
            {hidden ? 'Show on the Site' : 'Hide…'}
          </button>
        )}
        <button type="button" className="sets-btn" data-sets-product-discard disabled={saving || !changed.length} onClick={() => (setDraft(base), setSaid(null))}>
          Discard
        </button>
        <button type="button" className="sets-btn sets-btn--go" data-sets-product-save disabled={saving || !changed.length || Object.keys(problems).length > 0 || !draft.name.trim() || (needsLink && !draft.link.trim())} onClick={() => void save()}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      {ACCOUNT_DEMO && <p className="sets-note">This is the demo: what you save is kept in this browser, and goes nowhere else.</p>}
    </section>
  )
}
