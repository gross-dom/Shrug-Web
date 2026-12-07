import { ArrowLeft, ArrowRight, ChevronRight, Plus, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { FINISH_WORDS } from '../../store/shared/colors'
import { blankFields, FIELDS, FINISHES, fieldOf, OWNERS_ONLY, PRODUCT_APPS, sameValue, STATUSES, type EditableProduct, type FieldKey, type ProductApp, type ProductFields } from '../../store/shared/products'
import type { Kind } from '../../store/shared/rules'
import { paintIdOf, ALL_PAINTS } from '../data/workspace'
import { account, ACCOUNT_DEMO, isOwner } from '../os/account'
import { APPS } from '../os/apps'
import { addPicture, createProduct, hasField, loadProducts, products, saveProduct, setHidden, setPictures, type Outcome } from '../os/products'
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
export type ProductOpen = { product: string; app: ProductApp; kind?: Kind; /** What the form says as it opens: that a new one was made. */ said?: string }

/** One of a kind, in a sentence. */
const ONE: Partial<Record<Kind, string>> = { Chair: 'chair', Art: 'piece', Book: 'book' }
const KEPT_THERE = 'Products are kept in Airtable. A change here is saved there, and a change there shows here.'

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2, minimumFractionDigits: 0 })
/** What is said under a product's name in the list: its price and how it stands. */
const lineOf = (product: EditableProduct) =>
  [product.fields.vipPrice !== null ? money.format(product.fields.vipPrice) : product.fields.link ? 'Bought elsewhere' : '', product.fields.status === 'Hidden' ? '' : product.fields.status, product.fields.options.length ? `${product.fields.options.length} option${product.fields.options.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ')

/** A chair's paint, as the list's little swatch shows it: its own Colour, or the built-in color of its name. */
const paintOf = (product: EditableProduct) => (product.kind !== 'Chair' ? null : product.fields.colour || (ALL_PAINTS.find((paint) => paint.id === paintIdOf(product.fields.name))?.color ?? null))

/** An app's products: a row each, which opens to its form. */
export function ProductsBox({ app, open }: { app: ProductApp; open: (to: ProductOpen) => void }) {
  const status = useStore(products, (s) => s.status[app])
  const ids = useStore(products, (s) => s.of[app]?.join(' ') ?? '')
  const byId = useStore(products, (s) => s.byId)
  const head = useId()
  useEffect(() => void loadProducts(app), [app])
  const list = useMemo(() => (ids ? ids.split(' ').map((id) => byId[id]).filter((one): one is EditableProduct => !!one) : []), [ids, byId])
  const kinds = PRODUCT_APPS[app] as readonly Kind[]
  return (
    <section className="sets-items sets-prods" data-sets-products={app} aria-labelledby={head}>
      <header className="sets-items__head">
        <h3 id={head} className="sets-sub">
          Products
        </h3>
        <span className="sets-items__count" data-sets-count aria-live="polite">
          {status === 'ready' ? list.length : ''}
        </span>
        {kinds.map((kind) => (
          <button key={kind} type="button" className="sets-btn" data-sets-new-product={kind} disabled={status !== 'ready'} onClick={() => open({ product: 'new', app, kind })}>
            New {kinds.length > 1 ? ONE[kind] : 'product'}
          </button>
        ))}
      </header>
      {status === 'ready' ? (
        list.length ? (
          <div className="sets-box" role="list">
            {list.map((product) => {
              const hidden = product.fields.status === 'Hidden' || !['Available', 'Pre-order', 'On request'].includes(product.fields.status)
              const paint = paintOf(product)
              const picture = product.pictures[0]?.small
              return (
                <div key={product.id} className="sets-row sets-row--tall sets-item" role="listitem" data-sets-product={product.id} data-hidden={hidden || undefined}>
                  <span className="sets-prod__face" aria-hidden style={paint && !picture ? { background: paint } : undefined}>
                    {picture && <img src={picture} alt="" loading="lazy" draggable={false} />}
                  </span>
                  <button type="button" className="sets-row__open sets-item__open" onClick={() => open({ product: product.id, app })} aria-label={`${product.fields.name || 'Untitled'}: edit`}>
                    <span className="sets-item__words">
                      <span className="sets-item__title">{product.fields.name || 'Untitled'}</span>
                      <span className="sets-item__line">{lineOf(product)}</span>
                    </span>
                  </button>
                  {hidden && <span className="sets-item__says">Hidden</span>}
                  <ChevronRight className="sets-prod__more" size={14} strokeWidth={2.2} aria-hidden />
                </div>
              )
            })}
          </div>
        ) : (
          <p className="sets-note" role="status">
            Nothing here yet.
          </p>
        )
      ) : (
        <p className="sets-note" role="status" data-sets-products-status={status ?? 'loading'}>
          {status === 'down' ? 'Airtable did not answer. Close this pane and open it again in a moment.' : 'Reading the products from Airtable…'}
        </p>
      )}
      <p className="sets-note" data-sets-kept-there>
        {KEPT_THERE} Hidden products stay in Airtable.{ACCOUNT_DEMO ? ' (In the demo, the demo’s products, and what you save is kept in this browser.)' : ''}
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

/** The fields a form shows for a kind, in its boxes. */
function boxesFor(kind: Kind): { name?: string; keys: FieldKey[] }[] {
  return [
    { keys: ['name', 'status'] },
    { keys: ['description'] },
    { name: 'Price', keys: ['vipPrice', 'msrp', 'floor', 'postage', 'points'] },
    ...(kind === 'Chair' ? [{ name: 'Colour', keys: ['colour', 'finish'] as FieldKey[] }] : []),
    { name: kind === 'Chair' ? 'Variations' : 'Options', keys: ['options'] },
    { name: 'Details', keys: [...(kind === 'Book' ? (['by', 'link'] as FieldKey[]) : []), 'material', 'size', 'shipsIn', 'shipsOn', ...(kind === 'Art' ? (['collection'] as FieldKey[]) : [])] },
    { name: 'Edition', keys: ['editionOf', 'left', 'limited'] },
  ]
}

/** Lines under a field, for whoever fills it in. */
const HINTS: Partial<Record<FieldKey, string>> = {
  vipPrice: 'What a member pays, in dollars.',
  msrp: 'What someone not logged in pays, where that is more.',
  floor: 'The least that is paid in dollars.',
  points: 'Read only where there is no VIP price.',
  colour: 'As six figures after #: #ff302c. A chair of a new colour is drawn in it.',
  link: 'For a book that is bought elsewhere: its page there.',
  shipsIn: 'Said where “Available now” would be: “2–3 weeks”.',
  left: 'Empty: no limit.',
}

/** One field of the form, its name at the left and its control at the right, as settings-items.tsx draws one. */
function FieldRow({ id, value, set, locked, problem }: { id: FieldKey; value: unknown; set: (value: unknown) => void; locked: boolean; problem: string | null }) {
  const spec = FIELDS[id]
  const label = useId()
  const under = (problem || HINTS[id]) && (
    <span className="sets-field__under" data-problem={problem ? true : undefined} role={problem ? 'alert' : undefined}>
      {problem ?? HINTS[id]}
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
    const choices = spec.kind === 'status' ? STATUSES.map((one) => ({ id: one as string, name: one as string })) : [{ id: '', name: 'None' }, ...FINISHES.map((one) => ({ id: one as string, name: FINISH_WORDS[one] }))]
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
  if (spec.kind === 'list') return <OptionsRow id={id} values={(value as string[]) ?? []} set={set} locked={locked} under={under} label={label} />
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
            data-sets-product-field={id}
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

/** A list of words, each a choice a buyer picks one of: a row each, an x to take one away, and a way to add one. */
function OptionsRow({ id, values, set, locked, under, label }: { id: FieldKey; values: string[]; set: (value: unknown) => void; locked: boolean; under: React.ReactNode; label: string }) {
  const last = useRef<HTMLInputElement>(null)
  const [added, setAdded] = useState(0)
  useEffect(() => {
    if (added) last.current?.focus()
  }, [added])
  return (
    <div className="sets-field sets-field--long" data-sets-product-field={id}>
      <span id={label} className="sets-field__name">
        Each a choice the buyer picks one of
      </span>
      {values.length > 0 && (
        <ul className="sets-prod__options" aria-labelledby={label}>
          {values.map((one, n) => (
            <li key={n} className="sets-prod__option">
              <input ref={n === values.length - 1 ? last : undefined} className="sets-input" type="text" aria-label={`Option ${n + 1}`} data-sets-option={n} value={one} disabled={locked} onChange={(e) => set(values.map((was, at) => (at === n ? e.target.value : was)))} />
              <button type="button" className="sets-move sets-item__x" aria-label={`Remove “${one || `option ${n + 1}`}”`} data-sets-option-x={n} disabled={locked} onClick={() => set(values.filter((_, at) => at !== n))}>
                <X size={14} strokeWidth={2.2} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <span>
        <button type="button" className="sets-btn" data-sets-option-add disabled={locked} onClick={() => (set([...values, '']), setAdded((n) => n + 1))}>
          <Plus size={12} strokeWidth={2.4} aria-hidden style={{ marginRight: 4, verticalAlign: -1 }} />
          Add option
        </button>
      </span>
      {under}
    </div>
  )
}

/** A product's pictures: as they lead on its page, each to be moved or let go of, and a way to add one from the computer. */
function PicturesBox({ product, say, toggle }: { product: EditableProduct; say: (outcome: Outcome, saved: string) => void; toggle: React.ReactNode }) {
  const file = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const columns = useStore(products, (s) => s.columns)
  const ids = product.pictures.map((picture) => picture.id)
  const put = async (keep: string[]) => {
    setBusy(true)
    say(await setPictures(product.id, keep, ids), 'Saved')
    setBusy(false)
  }
  const chosen = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]
    e.target.value = ''
    if (!picked) return
    setBusy(true)
    say(await addPicture(product.id, picked), 'Picture added')
    setBusy(false)
  }
  return (
    <>
      <h3 className="sets-sub sets-prod__sub">Pictures</h3>
      <div className="sets-box">
        {product.pictures.length > 0 && (
          <ol className="sets-prod__pictures" aria-label="Its pictures, the first first">
            {product.pictures.map((picture, n) => (
              <li key={picture.id} className="sets-prod__picture" data-sets-picture={n}>
                <img src={picture.small || picture.url} alt={picture.name || `Picture ${n + 1}`} loading="lazy" draggable={false} />
                <span className="sets-prod__picture-moves">
                  <button type="button" className="sets-move" aria-label={`Move picture ${n + 1} earlier`} disabled={busy || n === 0} onClick={() => void put(ids.map((_, at) => (at === n - 1 ? ids[n]! : at === n ? ids[n - 1]! : ids[at]!)))}>
                    <ArrowLeft size={13} strokeWidth={2.2} aria-hidden />
                  </button>
                  <button type="button" className="sets-move" aria-label={`Move picture ${n + 1} later`} disabled={busy || n === ids.length - 1} onClick={() => void put(ids.map((_, at) => (at === n + 1 ? ids[n]! : at === n ? ids[n + 1]! : ids[at]!)))}>
                    <ArrowRight size={13} strokeWidth={2.2} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="sets-move sets-item__x"
                    aria-label={`Remove picture ${n + 1}`}
                    data-sets-picture-x={n}
                    disabled={busy}
                    onClick={() =>
                      asking.set({
                        title: 'Remove this picture?',
                        words: 'It is taken off the product in Airtable at once.',
                        go: 'Remove',
                        then: () => void put(ids.filter((id) => id !== picture.id)),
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
          <span className="sets-row__name">{product.pictures.length ? 'Add another from your computer' : 'No pictures in Airtable yet'}</span>
          <input ref={file} type="file" accept="image/*" hidden aria-label="A picture from your computer" tabIndex={-1} data-sets-picture-file onChange={(e) => void chosen(e)} />
          <button type="button" className="sets-btn" data-sets-picture-add disabled={busy} onClick={() => file.current?.click()}>
            {busy ? 'Sending…' : 'Add Picture…'}
          </button>
        </div>
      </div>
      <p className="sets-note">
        A picture is made a JPEG no larger than 2000 pixels and saved in Airtable at once.
        {columns.usePictures ? ' The photographs kept with the site lead, unless “Use Airtable pictures” is on: adding a picture here turns it on.' : ' The photographs kept with the site lead, where a product has them.'}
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
  const base = useMemo<ProductFields>(() => stored?.fields ?? blankFields(), [stored])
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
      const outcome = await createProduct(kind, { ...fields, status: draft.status })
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
    <section className="sets-pane" data-sets-pane="product" data-sets-editing={isNew ? 'new' : stored!.id} aria-labelledby="sets-product">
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
              {keys.map((key) => (
                <FieldRow key={key} id={key} value={draft[key]} locked={lockedOf(key)} problem={problems[key] ?? null} set={(value) => setDraft((now) => ({ ...now, [key]: value }))} />
              ))}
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
        <button type="button" className="sets-btn sets-btn--go" data-sets-product-save disabled={saving || !changed.length || Object.keys(problems).length > 0 || !draft.name.trim()} onClick={() => void save()}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      {ACCOUNT_DEMO && <p className="sets-note">This is the demo: what you save is kept in this browser, and goes nowhere else.</p>}
    </section>
  )
}
