import { env } from './env.js'

// The Shrug base in Airtable, which is where everything is kept: the members and their points, what is in
// the store and who may see it, and what has been ordered. Tables and columns are named here by their ids,
// not by what they are called, so that renaming a column in Airtable breaks nothing.

const BASE = 'appEaJzYP0vuEYRjr'

export const T = {
  members: 'tblHhPD5QmC0j3HY4',
  signIns: 'tblxvVY5oQzLfKMJD',
  products: 'tblCKNmIKo1ILyqbA',
  orders: 'tblYKwwbauvFT3IiM',
  opens: 'tblt5ocEIaPmBjxXM',
  // (added 2 Dec, with Dom's yes: what is taken at checkout, whose every address is on the list, and what is posted to the walls)
  codes: 'tbl6Q1JewvKWcqqjK',
  domains: 'tbl8pePQ5RFi9IQ9d',
  photos: 'tblcviWHmXSlD1WRr',
  // (added 5 Dec, with Dom's yes: the addresses and domains that may not have an account)
  blocked: 'tblhMNzhMseWalMC5',
  // (added 7 Dec, for the dataroom Dom asked for: who may log in to it, and the desk each is shown)
  dataroom: 'tbloQwA8pe4sJ34Ph',
} as const

export const F = {
  member: {
    name: 'fldVuApViOxkkG0lI',
    email: 'fld3usOsgsRnPJGg3',
    role: 'fldB9dzDAFmd0M5wq',
    tier: 'fldKoqmDScJFuUt0r',
    points: 'fldsdXeNlPNDTgxaW',
    reason: 'fldtlFpF7p7lv5InE',
    number: 'fld28BN3HW0Qnivlg',
    since: 'fld6H4snGGi55QHnn',
    noEmails: 'fldxAo5UbIeGgOsJH',
    notified: 'fldI3slmIHsmIcf3b',
    seenPoints: 'fldXJxGGsGHydiXtX',
    lastSeen: 'fldw1If6Q1JJxzhFt',
    funds: 'fldkEroVBB9NlXr5s',
    shipTo: 'fldLUYHJH76iYCXFX',
    phone: 'fld5hd6oUjtDdVKZl',
    displayName: 'fldBLn21tUgCQSlfF',
    picture: 'fldVCBtgV8YYXquH8',
    confirmed: 'fldhRhMl8swF5IBB3',
    // (added 5 Dec: a share off the member's price that is this person's own; and a mark of their number that
    // finds them by it without being it, which nothing writes until numbers are kept encrypted)
    percent: 'fldcocX1LXn4StcSF',
    phoneMark: 'fldxDkW9iZTSmieS7',
    // (added 8 Dec: the roles someone holds for documents, as many as apply. Not Role, above, which says what of
    // the site they may open: shared/documents.ts)
    sees: 'fld9H5Qx2zo9UdBZi',
  },
  signIn: { email: 'fld29paPsXRkNu1pL', state: 'fldb64o16mO357J5n' },
  product: {
    name: 'fldBSBqzmoOFede2U',
    kind: 'fldhxMYxvMngaWfbv',
    status: 'fldL6HHHmeXe985BK',
    visibleTo: 'fldxYyQggka0KGY4W',
    points: 'fldPf6D1VW3qyW2C1',
    floor: 'fldPK7CoF5kHGWZHS',
    postage: 'flduA26PYHalayx77',
    description: 'fld9tCyCRHJBxoZ8q',
    picture: 'fldsl3HqNKDE3B0tO',
    file: 'fldTu85O1H11wlJVI',
    /** Removed files (made on 11 Dec): the pictures and PDFs taken off a row in Settings, moved here and not deleted,
     * so that History can put them back (_lib/files.ts). Nothing on the site shows them. */
    removed: 'fld6pOPpfZHgd2m9z',
    options: 'fldbqDeV1dwX2PFb2',
    editionOf: 'fldF4bqNOY59eSXZJ',
    left: 'fldERdEua8IHiQKUO',
    limited: 'fldp2S6k2iRbBFAKn',
    needsAddress: 'fldu3m5SIHPJAIWoT',
    place: 'fld6yXcQRnqjkQc7w',
    listed: 'fldxK7H44CRxDVOTy',
    group: 'fldEo9R1TCFpL8GMz',
    shipsOn: 'fld7WpIP3MThADfH8',
    msrp: 'fldF1M0Pg8zN9rNjX',
    link: 'fld1QbJKqy7JJLfXQ',
    by: 'fldsGdcHuA5SjFHWI',
    // Added 5 Dec, for Settings. The first five are read (_lib/catalogue.ts): the member's price in dollars,
    // where a row has one, in place of its Points; what a piece is made of, how large it is and how long it
    // takes to be sent; and the collection a piece is kept in. The rest are kept for Settings and read by
    // nothing yet: a price for someone on the list, what its button does, its shelf, and its pictures as links.
    vipPrice: 'fldh2sdXSBc98kY3V',
    material: 'fldLR6H7rLAKAysRh',
    size: 'fldkHMM0JtKdhbjlP',
    shipsIn: 'fldBtO3xmepUzHGUj',
    collection: 'fld8q4QBCEb6ZMTyX',
    whitelistedPrice: 'fld8nURKzm3UkNJ9a',
    action: 'fldFElu4naIpJShG3',
    section: 'fldOcdIXtmMECGYYN',
    pictures: 'fldGsfqM1XrGktsDG',
    // Three more, for Settings, made in Airtable's Products on 7 Dec ("Use Airtable pictures", "Colour", "Finish":
    // store/README.md, Airtable). A column whose id is empty here is read as empty everywhere, and Settings
    // neither shows nor writes it: a tick that puts the row's own Picture ahead of the photographs kept with the
    // site; and a chair's paint, as #rrggbb, and how it is finished.
    usePictures: 'fldWJ6ZGfCo5YDC6q' as string,
    colour: 'fldzpqxyUGTAIQLnZ' as string,
    finish: 'fldq9VRkmTZaEnEwL' as string,
    /** Kept as (made on 24 Dec): the name a product had before it was first renamed in Settings, written by
     * api/products.ts and never by hand. The site's own photographs, a chair's colour and the two ways of a piece
     * of art are all found by a product's name; with this they are found by the name it was known by, so that a
     * rename loses none of them (shared/rules.ts, `keptName`). Empty for a product never renamed. */
    keptAs: 'fldVvD1GQPLsoytod' as string,
  },
  order: {
    reference: 'fldgPuTLwX6GcDsk1',
    status: 'fldzLGMnm6z9EmB6i',
    member: 'fldMxdLpFYywZgl7z',
    product: 'fldt0kJOIkV5ocKYw',
    email: 'fld7g4T5eUkKOHDEc',
    option: 'fldxcunYtmCgbeQja',
    number: 'fldxO1zrmqJCc4yRf',
    points: 'fldLyk9hc2krI66LO',
    paid: 'fld1rnhgAzjTVhoy0',
    shipTo: 'fldMrFpndIIs6CK7Q',
    payment: 'fldzCk31hrEH5VB6y',
    placed: 'fldAdydjtlAOXXigA',
    code: 'fld478qC32H4ZXZEN',
    referredBy: 'fldeLPOXmTnE0nnAJ',
  },
  /** Codes: a code of Shrug's, or an email address that works as one, and the share of the price it takes off. */
  code: { code: 'fldxHaMLu73j0kYDP', percent: 'fldpdkLrIdxKdnaSi', active: 'fldzhNN5RHYAPLqjq', note: 'fldaFWLTxwMzRenkF' },
  /** Domains: an email domain whose every address is on Shrug's list, and the Role they are given (Investor where none is said). */
  // (added 9 Dec, for .VIP's tailored views, shared/views.ts: the company's name, its brand colours as hex with
  // commas between them, words about it with commas between them, and the products picked by hand, a link to Products)
  domain: { domain: 'fldmx1qGIBqSHIhxP', role: 'fldNW9Sea7C80QyAx', active: 'fldFDKbsYJh3nGI57', note: 'fldDNFELAVkWgY1kz', percent: 'fldBgxFYtjlVb3ZCQ', company: 'fldvAMOC3jV6ORLQW', colours: 'fldftxRDJefzAT2Qg', words: 'fldwqlMCXbYXqlDt0', picks: 'fld98FtkRM5cHHyUw' },
  /** Blocked: an email address, or a whole domain, that may not make an account or sign in; why, who said so and when. */
  blocked: { entry: 'fldSLpWAqqzePyBQW', reason: 'fldWBfK6rCYGcr1s4', by: 'fld7JhZHmbmvvnQBR', when: 'fldgWm7I1SHjkuFsr' },
  /** Photos: what is posted to Photo Booth's wall or the Zoom wall, and whether Shrug has approved it (Status: Waiting, Approved, Removed). */
  photo: { email: 'fldVhRqND27bYbUNy', picture: 'fldDwfZGS2CbB6bKa', status: 'fldlRpu3cFMlde6V3', wall: 'fld4Q1ShdIeFBawjh', name: 'fldLR7DZ170IBn7lS', member: 'fldu7zuGcuMLizNE3', flaggedBy: 'fldjUWCdVCwoR7yfI', posted: 'fldqW36v54BN3NAgp' },
  open: { what: 'fldazM3kVUOVJQ5SB', member: 'fldqPwDpBWIfvuI07', product: 'fldMkzqavs1XCWnEi', how: 'fldh7hLEDig37xDPa', when: 'fldIagwuxwzIlIwKY' },
  /** Dataroom: a person who may log in to the dataroom (Access: Invited, Requested, Off), the apps that are not on
   * their desk, and the folder that is theirs alone: its name, its README and its PDFs. */
  dataroom: {
    email: 'fldX6xZ5406eGERuT',
    name: 'fldemhtoeRexteDmA',
    access: 'fldwe8uCPvNtGsuMg',
    hidden: 'fldc7RbnPIGhdWQbV',
    folder: 'fldbUgbAus5SaPOGV',
    readme: 'fldyRzArhL5WWhX7h',
    files: 'fldW7klanqJjPaEaD',
    /** Removed files (made on 11 Dec): the PDFs taken out of their folder in Settings, as Products has it. */
    removed: 'fld8D9DzXFhLJGc6W',
    note: 'fld8wwxnyMqMGtUpG',
    invited: 'fld7Ukh2wsBfrZOMa',
    invitedBy: 'fldF8NRZesHYiBBeS',
    requested: 'fldTMqlOm24hEfOh9',
    lastSeen: 'fldUSWvQEX4tkfb0o',
  },
} as const

export type Fields = Record<string, unknown>
export interface Row {
  id: string
  fields: Fields
  /** When the row was added, as Airtable gives it with every row. */
  createdTime?: string
}

/** How long to wait before asking once more, where Airtable has said it was asked too often (429: more than
 * five requests a second for the base). It is asked once more and no more. */
const AGAIN_AFTER = 1100
async function sent(send: () => Promise<Response>): Promise<Response> {
  const res = await send()
  if (res.status !== 429) return res
  await new Promise((done) => setTimeout(done, AGAIN_AFTER))
  return send()
}

async function ask(method: string, table: string, query: string, body?: unknown): Promise<any> {
  const res = await sent(() =>
    fetch(`https://api.airtable.com/v0/${BASE}/${table}${query}`, {
      method,
      headers: { Authorization: `Bearer ${env.airtable}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }),
  )
  if (!res.ok) throw new Error(`Airtable ${method} ${table}: ${res.status}`)
  return res.json()
}

/** Every row of a table. (Airtable hands them over a hundred at a time.) */
export async function all(table: string): Promise<Row[]> {
  const rows: Row[] = []
  let offset = ''
  do {
    const page = await ask('GET', table, `?returnFieldsByFieldId=true&pageSize=100${offset ? `&offset=${encodeURIComponent(offset)}` : ''}`)
    rows.push(...(page.records as Row[]))
    offset = page.offset ?? ''
  } while (offset)
  return rows
}

// ---- Read a moment ago
//
// Airtable answers five requests a second for the whole base, and the site would otherwise ask it afresh for
// every table on every page. What only Shrug changes, by hand or from Settings, and what nothing is taken on
// trust from (who is blocked, which domains are listed, what the store shows) is kept for a moment by the
// server that read it, and handed to whoever asks next. So a change made in Airtable shows within that moment,
// not at once. What has to be true now is never read this way: the members and their points, a sign-in code,
// an order, and what is in stock when something is bought are asked for each time (`all`).

/** How long a table read this way is kept, in seconds: half a minute, unless AIRTABLE_KEEP_SECONDS says
 * another (0 keeps nothing, and every read asks Airtable). */
const keptFor = () => {
  const said = Number(process.env.AIRTABLE_KEEP_SECONDS ?? '')
  return (process.env.AIRTABLE_KEEP_SECONDS ?? '') !== '' && Number.isFinite(said) && said >= 0 ? said * 1000 : 30_000
}
const kept = new Map<string, { at: number; rows: Promise<Row[]> }>()

/** Every row of a table, as this server read it within the last half minute; read now where it has not. Asked
 * for by several at once, it is read once. The rows are for reading: whoever is handed them changes none. */
export function lately(table: string): Promise<Row[]> {
  const had = kept.get(table)
  if (had && Date.now() - had.at < keptFor()) return had.rows
  const rows = all(table)
  kept.set(table, { at: Date.now(), rows })
  // (a read that failed is not kept: the next to ask reads again)
  rows.catch(() => {
    if (kept.get(table)?.rows === rows) kept.delete(table)
  })
  return rows
}

/** What was kept of a table is thrown away: the server has just changed it. */
const stale = (table: string) => void kept.delete(table)

export async function one(table: string, id: string): Promise<Row | null> {
  try {
    return (await ask('GET', table, `/${encodeURIComponent(id)}?returnFieldsByFieldId=true`)) as Row
  } catch {
    return null
  }
}

export async function add(table: string, fields: Fields): Promise<Row> {
  const made = await ask('POST', table, '', { records: [{ fields }], typecast: true, returnFieldsByFieldId: true })
  stale(table)
  return made.records[0] as Row
}

export async function change(table: string, id: string, fields: Fields): Promise<Row> {
  const made = await ask('PATCH', table, '', { records: [{ id, fields }], typecast: true, returnFieldsByFieldId: true })
  stale(table)
  return made.records[0] as Row
}

/** Changes several rows: ten to a request, as Airtable takes them, one request after another. */
export async function changeMany(table: string, records: { id: string; fields: Fields }[]): Promise<Row[]> {
  const made: Row[] = []
  for (let at = 0; at < records.length; at += 10) made.push(...((await ask('PATCH', table, '', { records: records.slice(at, at + 10), typecast: true, returnFieldsByFieldId: true })).records as Row[]))
  if (records.length) stale(table)
  return made
}

/** Puts a file in an attachment column of a row, after whatever is there. (Airtable takes these at an address of their own, five megabytes at most.) */
export async function attach(id: string, field: string, file: { name: string; type: string; base64: string }): Promise<void> {
  const res = await sent(() =>
    fetch(`https://content.airtable.com/v0/${BASE}/${encodeURIComponent(id)}/${field}/uploadAttachment`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.airtable}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contentType: file.type, filename: file.name, file: file.base64 }),
    }),
  )
  if (!res.ok) throw new Error(`Airtable attach ${field}: ${res.status}`)
  // (the row's table is not named here: whatever was kept of any is thrown away)
  kept.clear()
}

export async function remove(table: string, id: string): Promise<void> {
  await ask('DELETE', table, `/${encodeURIComponent(id)}`)
  stale(table)
}

// ---- A column's choices
//
// What a select column offers is not in its rows but in the base's own description of itself, which a token
// reads only where it has been given leave to (the scope schema.bases:read). Where it has, a choice added in
// Airtable is known here; where it has not, whoever asks is told so (null) and uses the list it was built with.

const CHOICES_KEPT = 5 * 60_000
let described: { at: number; tables: Promise<{ id: string; fields: { id: string; options?: { choices?: { name: string }[] } }[] }[] | null> } | null = null

/** The choices of a select column, in Airtable's order; or null where this token may not read them (or Airtable did not answer). */
export async function choicesOf(table: string, field: string): Promise<string[] | null> {
  if (!described || Date.now() - described.at > CHOICES_KEPT) {
    const tables = (async () => {
      try {
        const res = await sent(() => fetch(`https://api.airtable.com/v0/meta/bases/${BASE}/tables`, { headers: { Authorization: `Bearer ${env.airtable}` } }))
        if (!res.ok) return null
        return ((await res.json()) as { tables?: { id: string; fields: { id: string; options?: { choices?: { name: string }[] } }[] }[] }).tables ?? null
      } catch {
        return null
      }
    })()
    described = { at: Date.now(), tables }
  }
  const choices = (await described.tables)?.find((each) => each.id === table)?.fields.find((each) => each.id === field)?.options?.choices
  return choices ? choices.map((choice) => choice.name).filter((name) => typeof name === 'string' && name.trim() !== '') : null
}

export const str = (value: unknown) => (typeof value === 'string' ? value : '')
export const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)
export const list = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [])
/** The files in an attachment column. */
export const files = (value: unknown) =>
  Array.isArray(value) ? (value as { id?: string; url?: string; filename?: string; type?: string; size?: number; thumbnails?: { large?: { url?: string } } }[]).filter((file) => typeof file?.url === 'string') : []
