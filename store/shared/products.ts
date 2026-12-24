import { FINISH_WORDS, madeToOrder, type Finish } from './colors.js'
import type { Kind } from './rules.js'

// The store's products as Settings edits them (Dom, 7 Dec: "WS — Obviously we need chair colours, variations,
// descriptions, pricing, images, variations, etc. This should update the Airtable and visa-versa — the two
// should be linked. Same with Own and Read and VIP."). A product is a row of Airtable's Products, and stays
// one: Settings reads the row, and a save writes to it (api/products.ts), so that a change made in either
// place is the other's. This file says what of a row can be edited, and weighs a value before it is written:
// once, here, for the desk (which draws the form from it, and checks what is typed), for the server (which
// checks it again, whatever it is sent) and for the demo (which keeps its changes in the browser).
//
// Nothing here deletes a product. A product that is not wanted is Hidden (Products → Status), which the
// store reads as not there, and which keeps the row and its orders in Airtable.

/** Which products each app's pane in Settings shows, by Products → Kind: as each app's shelf holds them
 * (shared/rules.ts, SHELF_KINDS). .VIP shows Read's books and Own's art in its own way (src/apps/MyVip.tsx:
 * Read, Own and Write, and Write's essays are not products). */
export const PRODUCT_APPS = {
  workspace: ['Chair'],
  store: ['Art'],
  books: ['Book'],
  myvip: ['Art', 'Book'],
} as const satisfies Record<string, readonly Kind[]>
export type ProductApp = keyof typeof PRODUCT_APPS
export const isProductApp = (app: unknown): app is ProductApp => typeof app === 'string' && Object.prototype.hasOwnProperty.call(PRODUCT_APPS, app)
/** The kinds this door edits at all: a Document (Updates) or anything else is not Settings' to change here. */
export const EDITED_KINDS: readonly Kind[] = ['Chair', 'Art', 'Book']

/** What Status can be set to. Hidden is how a product is taken off the site without being deleted. */
export const STATUSES = ['Available', 'Pre-order', 'On request', 'Hidden'] as const
export type EditStatus = (typeof STATUSES)[number]

// How a product stands, as the form's pop-up offers it (Dom, 8 Dec: "Available means now, On Demand means 2-3
// weeks (write as (On Demand - Ships in 2-3 weeks)", and for Own and Read "except we have the pre-order
// category"). On Demand is not a Status of its own: an older deployment of the site reads the same base, and a
// choice it has never seen would be misread there. It is Status Available with Products → Ships in "2–3 weeks",
// which every store already says where "Available now" would be; Available now is Status Available with Ships in
// empty. So choosing one writes both columns. Hidden is the Hide… and Show buttons', and On request and anything
// else Airtable has are said as they are.

/** What On Demand writes in Ships in: the words after "Ships in". */
export const ON_DEMAND = '2–3 weeks'
/** How a product stands in the pop-up: its value there, and how it is worded. */
export const STANDINGS = { Available: 'Available', 'On Demand': 'On Demand - Ships in 2-3 weeks', 'Pre-order': 'Pre-order' } as const
export type Standing = keyof typeof STANDINGS
/** The standings each kind is offered: a chair is had now or made on demand; a piece or a book can be pre-ordered too. */
export const standingsFor = (kind: Kind): Standing[] => (kind === 'Chair' ? ['Available', 'On Demand'] : ['Available', 'On Demand', 'Pre-order'])

/** The two groups WS's chairs are in (Dom, 8 Dec: "Break out products into Priority 8 and Secondary 16"): the
 * colours the studio opens on, and the more. Kept in Products → Section as the word itself. */
export const GROUPS = ['Priority', 'Secondary'] as const
export type Group = (typeof GROUPS)[number]
export const groupIn = (said: string): Group | null => GROUPS.find((group) => group.toLowerCase() === said.trim().toLowerCase()) ?? null

/** Whether a chair's row says nothing of itself yet that the code has an answer for: no Section, so its group
 * and (where its Ships in is empty) how it stands are what the site was built with (one of the sixteen more
 * colours is made to order). Once a row has a Section, its row says everything. */
const builtIn = (kind: Kind, fields: Pick<ProductFields, 'name' | 'section'>) => kind === 'Chair' && !groupIn(fields.section)
/** What a product's Ships in is, as the stores read it: the row's own, where it has one; for a chair whose row
 * has no Section yet and is one of the sixteen more colours, "2–3 weeks", as the site has always said of them;
 * and otherwise nothing (Available now). */
export const shipsInOf = (kind: Kind, fields: Pick<ProductFields, 'name' | 'section' | 'shipsIn'>): string => fields.shipsIn.trim() || (builtIn(kind, fields) && madeToOrder(fields.name) ? ON_DEMAND : '')
/** How a product stands, as the pop-up shows it: On Demand where it is Available and ships in a while, and
 * otherwise its Status as it is (On request, Hidden or anything else Airtable has is said as it is). */
export const standingOf = (kind: Kind, fields: Pick<ProductFields, 'name' | 'section' | 'shipsIn' | 'status'>): string => (fields.status === 'Available' && shipsInOf(kind, fields) ? 'On Demand' : fields.status)
/** What choosing a standing writes: Status, and Ships in for Available and On Demand. A chair whose row has no
 * Section yet is given the group it is in, so that its row says from then on what the code had said for it. */
export function standingFields(kind: Kind, fields: Pick<ProductFields, 'name' | 'section' | 'shipsIn'>, standing: Standing, group: Group): Partial<ProductFields> {
  const section = builtIn(kind, fields) ? { section: group } : {}
  if (standing === 'Pre-order') return { status: 'Pre-order', ...section }
  return { status: 'Available', shipsIn: standing === 'On Demand' ? ON_DEMAND : '', ...section }
}

/** A picture of a product, as Airtable keeps it in Products → Picture: its own id there, and where it is. */
export interface Picture {
  id: string
  url: string
  /** A smaller one, where Airtable has made it. */
  small: string
  name: string
}

/** What of a row can be edited, each under a name of its own (the server maps each to its column). */
export interface ProductFields {
  name: string
  status: string
  description: string
  /** Dollars, to a member (Products → VIP price). */
  vipPrice: number | null
  /** Dollars, to someone not logged in (Products → MSRP). */
  msrp: number | null
  floor: number | null
  points: number | null
  postage: number | null
  /** The choices a buyer picks one of (Products → Options, kept there as words between commas). */
  options: string[]
  material: string
  size: string
  /** The words after "Ships in", for something that is sent a while after it is bought: On Demand ("2–3 weeks"). */
  shipsIn: string
  /** A day, YYYY-MM-DD, or nothing. */
  shipsOn: string
  editionOf: number | null
  /** How many are in stock (Products → Left; the form's Quantity): empty, no limit. */
  left: number | null
  limited: boolean
  link: string
  by: string
  collection: string
  group: string
  /** Products → Section: for a chair, its group in WS (Priority or Secondary: `GROUPS`). */
  section: string
  /** Products → Use Airtable pictures: the row's own pictures lead, ahead of the photographs kept with the site. */
  usePictures: boolean
  /** Products → Colour, for a chair: its paint, as #rrggbb. */
  colour: string
  /** Products → Finish, for a chair: how its paint is lit (shared/colors.ts, Finish). */
  finish: string
}
export type FieldKey = keyof ProductFields

/** A product as the door hands it over: its row's id, its kind, who sees it (said, not set here), its pictures, and its fields. */
export interface EditableProduct {
  id: string
  kind: Kind
  visibleTo: string[]
  pictures: Picture[]
  fields: ProductFields
  /** The name it had before it was renamed in Settings, where it has been: what the site's own photographs of it
   * are still found by (shared/rules.ts, `keptName`). Not a field of the form: it is kept when the name is changed. */
  kept?: string
}

/** How each field is weighed, and how the form words it. */
type Spec =
  | { kind: 'text'; name: string; max: number; required?: boolean }
  | { kind: 'long'; name: string; max: number }
  | { kind: 'money'; name: string; max: number }
  | { kind: 'count'; name: string; max: number }
  | { kind: 'switch'; name: string }
  | { kind: 'status'; name: string }
  | { kind: 'list'; name: string; max: number; each: number }
  | { kind: 'day'; name: string }
  | { kind: 'link'; name: string; max: number }
  | { kind: 'colour'; name: string }
  | { kind: 'finish'; name: string }

export const FIELDS: Record<FieldKey, Spec> = {
  name: { kind: 'text', name: 'Name', max: 200, required: true },
  status: { kind: 'status', name: 'Status' },
  description: { kind: 'long', name: 'Description', max: 6000 },
  vipPrice: { kind: 'money', name: 'VIP price', max: 1_000_000 },
  msrp: { kind: 'money', name: 'MSRP', max: 1_000_000 },
  floor: { kind: 'money', name: 'Floor', max: 1_000_000 },
  points: { kind: 'count', name: 'Points', max: 100_000_000 },
  postage: { kind: 'money', name: 'Postage', max: 100_000 },
  options: { kind: 'list', name: 'Options', max: 60, each: 80 },
  material: { kind: 'text', name: 'Material', max: 200 },
  size: { kind: 'text', name: 'Size', max: 200 },
  shipsIn: { kind: 'text', name: 'Ships in', max: 200 },
  shipsOn: { kind: 'day', name: 'Ships on' },
  editionOf: { kind: 'count', name: 'Edition of', max: 1_000_000 },
  left: { kind: 'count', name: 'Quantity', max: 1_000_000 },
  limited: { kind: 'switch', name: 'Limited supply' },
  link: { kind: 'link', name: 'Link', max: 600 },
  by: { kind: 'text', name: 'By', max: 200 },
  collection: { kind: 'text', name: 'Collection', max: 200 },
  group: { kind: 'text', name: 'Group', max: 200 },
  section: { kind: 'text', name: 'Section', max: 200 },
  usePictures: { kind: 'switch', name: 'Use Airtable images' },
  colour: { kind: 'colour', name: 'Colour' },
  finish: { kind: 'finish', name: 'Finish' },
}
export const FIELD_KEYS = Object.keys(FIELDS) as FieldKey[]
export const isFieldKey = (key: unknown): key is FieldKey => typeof key === 'string' && Object.prototype.hasOwnProperty.call(FIELDS, key)

/** What only an Owner may change: what a thing costs (the scope's two roles: an Editor changes words, options,
 * pictures and status). Who sees a product (Products → Visible to) is not changed here at all: it is set in Airtable. */
export const OWNERS_ONLY: readonly FieldKey[] = ['vipPrice', 'msrp', 'floor', 'points', 'postage']

/** The fields that are columns Airtable's Products may not have yet (store/README.md, Airtable): until a column
 * is made and named to the server, its field is not shown, and cannot be written. */
export const OPTIONAL = ['usePictures', 'colour', 'finish'] as const satisfies readonly FieldKey[]

/** The finishes a chair can be given, in the order the form lists them, as it words them. */
export const FINISHES = Object.keys(FINISH_WORDS) as Finish[]
/** A finish as it was written in Airtable (its id, or its words, in any capitals); null where it is none. */
export function finishIn(said: string): Finish | null {
  const asked = said.trim().toLowerCase()
  if (!asked) return null
  return FINISHES.find((finish) => finish === asked || FINISH_WORDS[finish].toLowerCase() === asked) ?? null
}
const HEX = /^#[0-9a-f]{6}$/i
/** A colour as it was written in Airtable, as #rrggbb in small letters; null where it is none. */
export const colourIn = (said: string): string | null => {
  const asked = said.trim()
  const short = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(asked)
  const whole = short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : asked.startsWith('#') ? asked : `#${asked}`
  return HEX.test(whole) ? whole.toLowerCase() : null
}

/** One line of words: no line breaks, no runs of spaces, nothing at either end. */
const line = (value: string) => value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
const paragraphs = (value: string) => value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()

/** A field's value as it is written, or what is wrong with it, in words for whoever typed it. */
export function fieldOf<K extends FieldKey>(key: K, raw: unknown): { value: ProductFields[K] } | { problem: string } {
  const spec = FIELDS[key]
  const name = `“${spec.name}”`
  const ok = (value: unknown) => ({ value: value as ProductFields[K] })
  switch (spec.kind) {
    case 'switch':
      return typeof raw === 'boolean' ? ok(raw) : { problem: `${name} is on or off.` }
    case 'money':
    case 'count': {
      if (raw === null || raw === '') return ok(null)
      if (typeof raw !== 'number' || !Number.isFinite(raw)) return { problem: `${name} is a number.` }
      if (raw < 0) return { problem: `${name} can be no less than 0.` }
      if (raw > spec.max) return { problem: `${name} can be no more than ${spec.max.toLocaleString('en-US')}.` }
      if (spec.kind === 'count' && !Number.isInteger(raw)) return { problem: `${name} is a whole number.` }
      // (dollars to the cent)
      return ok(spec.kind === 'money' ? Math.round(raw * 100) / 100 : raw)
    }
    case 'list': {
      if (!Array.isArray(raw) || raw.some((one) => typeof one !== 'string')) return { problem: `${name} is a list of words.` }
      const values = (raw as string[]).map(line).filter(Boolean)
      if (values.length > spec.max) return { problem: `${name} can have ${spec.max}.` }
      // (Airtable keeps them as words between commas: a comma inside one would make it two)
      if (values.some((one) => one.includes(','))) return { problem: `Each of ${name} is words without a comma.` }
      if (values.some((one) => one.length > spec.each)) return { problem: `Each of ${name} can be ${spec.each} characters.` }
      if (new Set(values.map((one) => one.toLowerCase())).size !== values.length) return { problem: `Each of ${name} is said once.` }
      return ok(values)
    }
    default:
  }
  if (typeof raw !== 'string') return { problem: `${name} is words.` }
  if (spec.kind === 'status') return (STATUSES as readonly string[]).includes(raw) ? ok(raw) : { problem: `${name} is one of ${STATUSES.join(', ')}.` }
  const value = spec.kind === 'long' ? paragraphs(raw) : line(raw)
  if (!value) return 'required' in spec && spec.required ? { problem: `${name} is needed.` } : ok('')
  if (spec.kind === 'day') return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? ok(value) : { problem: `${name} is a day: 2027-02-15.` }
  if (spec.kind === 'colour') {
    const colour = colourIn(value)
    return colour ? ok(colour) : { problem: `${name} is a colour as six figures after #: #ff302c.` }
  }
  if (spec.kind === 'finish') {
    const finish = finishIn(value)
    return finish ? ok(finish) : { problem: `${name} is one of ${FINISHES.map((one) => FINISH_WORDS[one]).join(', ')}.` }
  }
  if (value.length > spec.max) return { problem: `${name} is too long: ${value.length} characters, and it can be ${spec.max}.` }
  if (spec.kind === 'link' && !/^https?:\/\/[^\s<>"']+$/i.test(value)) return { problem: `${name} is an address: it begins https://` }
  return ok(value)
}

/** Whether two values of a field are the same: what an edit was made from, against what the row holds now. */
export const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** Fields asked to be written, each weighed: the values as they will be written, or the first that is wrong. */
export function checkFields(raw: unknown): { fields: Partial<ProductFields> } | { problem: string; field?: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { problem: 'Nothing to save.' }
  const fields: Partial<ProductFields> = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isFieldKey(key)) return { problem: 'That cannot be changed here.', field: key }
    const got = fieldOf(key, value)
    if ('problem' in got) return { problem: got.problem, field: key }
    ;(fields as Record<string, unknown>)[key] = got.value
  }
  return { fields }
}

/** What a new product begins with. It is Hidden until somebody shows it. */
export const blankFields = (): ProductFields => ({
  name: '',
  status: 'Hidden',
  description: '',
  vipPrice: null,
  msrp: null,
  floor: null,
  points: null,
  postage: null,
  options: [],
  material: '',
  size: '',
  shipsIn: '',
  shipsOn: '',
  editionOf: null,
  left: null,
  limited: false,
  link: '',
  by: '',
  collection: '',
  group: '',
  section: '',
  usePictures: false,
  colour: '',
  finish: '',
})

/** The most a picture sent to the door may be, as base64: about 3.3 megabytes of file (Airtable takes five,
 * and a request to the site's server can be four and a half). */
export const MOST_PICTURE_BASE64 = 4_400_000
export const PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
/** The most pictures a product keeps. */
export const MOST_PICTURES = 30
/** Where a photograph kept with the site is: what Settings copies into Airtable (store/src/pictures.ts, `shownOf`). */
export const SITE_PICTURE = /^\/vip\/store\/pictures\/[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/
