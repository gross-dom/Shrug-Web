// What Shrug's team edits in Settings, below who sees an app (shared/settings.ts): the things an app shows.
// Dom's voice note of 4 Dec, and his note of 6 Dec: "Niv needs to be able to add/change/delete/re-arrange/and
// view by tomorrow, and have his changes impact the actual website".
//
// An app's things are kept as lists. A list (a `Collection`) has a name, the app it belongs to, and the fields
// each of its things (an `Item`) has: every field has a kind and a limit, and nothing can be saved that is
// outside them, so that nothing set in Settings can break an app's format ("None of this should break the
// format of any of the apps"). It is written once, here, for the desk (which draws the form from it, and
// checks what is typed) and for the server (which checks it again, whatever it is sent, before keeping it).
//
// What a list holds to begin with is what the site was built with: the desk reads its own data for that
// (src/content), and nothing is kept anywhere until the team first saves a change. From then on the whole
// list, in its order, is one piece of content (api/_lib/content.ts) with every version it has had.
//
// Layout is not here, and neither are the rules inside an app, nor anything that is code: a field is words,
// a number, a choice, a switch, the address of a picture, a page or a file (a PDF), or which of another
// list's things this one is filed under.
//
// A list inside a list (Dom, 7 Dec: a vertical and its companies, a conversation and its messages, a
// category and its notes) is two lists: the sections, and the things, each of which has a field of the kind
// `ref` that holds the id of the section it is in. Each list is still saved on its own, so the server, which
// weighs one list at a time, can only ask that a `ref` looks like an id: a thing whose section is gone, or
// hidden, is not drawn by its app (src/content), and Settings shows it apart, to be filed again.
//
// A picture or a file can be uploaded from the team member's computer as well as given as an address (Dom, 7
// Dec: "or even a direct upload from computer"): the upload is kept in the site's file store, and what the
// field holds is still its address (shared/uploads.ts; the desk's src/os/upload.ts). The demo, which has no
// server, keeps an upload in the browser instead, as a data address: only the desk's own copy of these rules
// takes one (`keepInBrowser`), and the server never does.

export type Kind = 'text' | 'long' | 'link' | 'picture' | 'file' | 'choice' | 'number' | 'switch' | 'ref' | DataKind

export interface Field {
  id: string
  /** As the form words it. */
  name: string
  kind: Kind
  /** Words, a link or a picture: the most characters. A number: the most it can be. */
  max?: number
  /** A number: the least it can be. */
  min?: number
  /** It cannot be left empty. */
  required?: boolean
  /** A choice: what can be chosen, in the order the control lists them. */
  choices?: readonly { id: string; name: string }[]
  /** A link that has to be one of a kind (`KINDS_OF_LINK`): a video on YouTube, say. */
  of?: LinkOf
  /** A ref: the list whose things this one is filed under, by its id ("finder.verticals"): a list of the same app. */
  list?: string
  /** A ref: what being filed under nothing is called, where the app has a place for that ("No heading").
   * Without it, a thing filed under nothing is not on the site until it is filed. */
  none?: string
  /** A line under the field, for whoever fills it in. */
  hint?: string
  /** What the empty field shows. */
  placeholder?: string
  /** The form shows it only where it holds something: a field few things have, kept for those that do (the
   * words printed on a wallpaper; Dom, 8 Dec: "I don't think we need the 'words on it' section unless it's relevant").
   * Or, given another field's id, only where that field holds something (a message that was a post on X: whether
   * it is shown as one). */
  quiet?: boolean | string
  /** The form shows it only where another field of the thing is so, or where it holds something: a field for one
   * kind of thing alone (where a Hall of Fame email was made public; Dom, 8 Dec: "Simplify"). */
  when?: { field: string; is: Value }
  /** What a new thing begins with here, where an empty field would be no use to begin from (a number, a choice). */
  start?: Value
  /** Words that are the name of something a store sells, or nothing: the form offers the stores' things to
   * choose from, and "None" (a wallpaper that is a picture of a book, a piece or a chair: lists/wallpapers.ts). */
  products?: boolean
  /** It is here to tell the thing by, and is not set in Settings: the form shows it as plain words. (Only for a
   * list that cannot be added to: a new thing would have no way to be given it.) */
  fixed?: boolean
  /** A picture uploaded here: the most pixels on its long side, as it is kept (it is never made larger). */
  longest?: number
  /** A picture uploaded here keeps what is clear in it (a PNG or a WebP stays one): otherwise it is a JPEG. */
  clear?: boolean
  /** A picture uploaded here: the number fields its size in pixels is written into. */
  sizes?: { width: string; height: string }
  /** A picture uploaded here: another picture field, given a smaller copy of it (the small one a grid shows). */
  smaller?: { field: string; longest: number }
  /** Data (`'data'`): how what it holds is weighed, and made again from only what it may have. */
  check?: DataCheck
}

// ---- Data: a field that is not a field of the form (Settings' importers, 7 Dec)
// What an importer fills in whole, and the form does not show: a post read from X, in Hall of Fame (Dom, 7 Dec:
// "a +add tweet button that lets the user link to the tweet"). It is kept as JSON words in the thing, so that the
// list is still one saved list that History can put back, and it is weighed by the field's own `check` (its
// shape, its sizes, where its pictures are) here and again on the server, and no larger than its `max`
// (characters of JSON; DATA_MOST where it does not say). Left empty, the thing is as the app was built with it.
export type DataKind = 'data'
export type DataCheck = (raw: unknown) => { value: unknown } | { problem: string }
const DATA_MOST = 16_000
function dataOf(field: Field, raw: unknown): { value: Value } | { problem: string } {
  const name = `“${field.name}”`
  if (raw === '' || raw === undefined) return field.required ? { problem: `${name} is needed.` } : { value: '' }
  if (typeof raw !== 'string') return { problem: `${name} is not as it was made.` }
  const most = field.max ?? DATA_MOST
  if (raw.length > most) return { problem: `${name} is too large to keep.` }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { problem: `${name} is not as it was made.` }
  }
  const got = field.check ? field.check(parsed) : { problem: `${name} cannot be weighed.` }
  if ('problem' in got) return got
  const value = JSON.stringify(got.value)
  return value.length > most ? { problem: `${name} is too large to keep.` } : { value }
}

export interface Collection {
  /** Its name in the content store, and to the desk: "notes.questions". */
  id: string
  /** The desk's id for the app it belongs to (src/os/apps.ts). */
  app: string
  /** As Settings words it: "Questions". */
  name: string
  /** One of them, in a sentence: "question". */
  one: string
  /** Several of them, in a sentence, where that is not its name: "emails" (its name is "Email Contents"). */
  many?: string
  fields: readonly Field[]
  /** The field a row in the list is named by. */
  title: string
  /** And the field under it, if any. */
  line?: string
  /** The most it can hold. */
  most: number
  /** The fewest that can be shown: an app that cannot be drawn with none says 1. */
  least?: number
  /** Nothing can be added to it (each needs something Settings cannot yet take): what is there can be
   * changed, hidden, removed and re-arranged. */
  closed?: boolean
  /** A sentence for the top of its box. */
  note?: string
  /** Its things are filed under another list's (a `ref` field), and are also listed all together, because
   * their order all together is one the app shows (every company, in Shrug's order). */
  apart?: boolean
  /** The whole list is the things of one section of another list's: the testimonials, which are the
   * conversation called Testimonials. Settings lists it under that section's row. */
  under?: { list: string; item: string }
  /** A list that is mostly pictures: its picture field, which "Add Pictures…" fills, one new thing to each
   * picture chosen, named from its file. */
  pictures?: string
  /** The list is one thing, and always one: something of the app's own that is set once (what its playlist is
   * called, whether Mail asks for its password; Dom, 8 Dec: "we should just have a single answer that's
   * editable"). Settings draws its fields in the app's pane as a box of their own, with no row to open, add,
   * hide or delete. It says `most: 1`, `least: 1` and `closed` as well, so that nothing else can make it more. */
  single?: boolean
  /** Its things are called by their place among the things filed under the same section, as they stand: "Email 1",
   * "Email 2" (Dom, 8 Dec: "Break this out into individual emails … Email 1, 2, 3 etc."). `title` is then what
   * a thing is called where its place is not known. */
  numbered?: boolean
}

export type Value = string | number | boolean
/** One thing in a list: its id, which never changes; whether the site shows it; and its fields. */
export type Item = { id: string; shown: boolean } & Record<string, Value>

/** The field by which a list's things are filed under another list's, if it has one: the first of the kind. */
export const refOf = (collection: Collection): Field | null => collection.fields.find((field) => field.kind === 'ref' && !!field.list) ?? null

/** A video's id on YouTube, from any of the addresses YouTube gives for it; or null. */
export function youtubeId(address: string): string | null {
  const found = /^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/i.exec(address.trim())
  return found ? found[1]! : null
}

/** What is on Spotify at an address: an episode, a playlist, a show, an album or a track, and its id; or null. */
export function spotifyOf(address: string): { kind: 'episode' | 'playlist' | 'show' | 'album' | 'track'; id: string } | null {
  const found = /^https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(episode|playlist|show|album|track)\/([A-Za-z0-9]{10,40})(?:[?#/].*)?$/i.exec(address.trim())
  return found ? { kind: found[1]!.toLowerCase() as 'episode', id: found[2]! } : null
}

/** A Notion page's address, as it is published to the web: https, on notion.site or notion.so, ending in the page's
 * 32-letter number (Notepad's pages, shared/lists/notepad.ts). Nothing else is asked of Notion's host. */
export function isNotionPage(address: string): boolean {
  let url: URL
  try {
    url = new URL(address.trim())
  } catch {
    return false
  }
  return url.protocol === 'https:' && !url.port && !url.username && /^(?:[a-z0-9-]+\.)*notion\.(?:site|so)$/i.test(url.hostname) && /[0-9a-f]{32}$/i.test(url.pathname)
}

/** A page on the web: an address that begins http:// or https://, read as the browser reads one. Nothing else (no
 * `javascript:`, no `mailto:`, no path on this site). */
export function isWebAddress(address: string): boolean {
  let url: URL
  try {
    url = new URL(address.trim())
  } catch {
    return false
  }
  return (url.protocol === 'https:' || url.protocol === 'http:') && !!url.hostname && !url.username && !url.password
}

/** The kinds a link can be made to be, and how the form says so. */
export const KINDS_OF_LINK = {
  web: { is: isWebAddress, says: 'is a page’s address on the web: https://…' },
  notion: { is: isNotionPage, says: 'is a page’s address on Notion, published to the web: https://….notion.site/…' },
  youtube: { is: (address: string) => !!youtubeId(address), says: 'is a video’s address on YouTube: https://www.youtube.com/watch?v=…' },
  spotify: { is: (address: string) => !!spotifyOf(address), says: 'is an address on Spotify: https://open.spotify.com/…' },
  'spotify-episode': { is: (address: string) => spotifyOf(address)?.kind === 'episode', says: 'is an episode’s address on Spotify: https://open.spotify.com/episode/…' },
  'spotify-playlist': { is: (address: string) => spotifyOf(address)?.kind === 'playlist', says: 'is a playlist’s address on Spotify: https://open.spotify.com/playlist/…' },
} as const
export type LinkOf = keyof typeof KINDS_OF_LINK

/** Limits that hold where a field does not say. */
const MOST = { text: 200, long: 6000, link: 600, picture: 600, file: 600 } as const
/** The most a whole list may come to, as JSON. */
export const MOST_BYTES = 400_000

const ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/
export const isItemId = (id: unknown): id is string => typeof id === 'string' && ID.test(id)

/** An address a field can hold: a page on the web, or a path on this site. Nothing that runs. */
const ADDRESS = /^(https?:\/\/[^\s<>"']+|\/[^\s<>"']*|mailto:[^\s<>"']+)$/i
export const isAddress = (value: string) => ADDRESS.test(value) && !/^\/\//.test(value)

/** The demo's uploads, kept in the browser that made them: a picture, or a PDF, as a data address; or a PDF too
 * large for that, as an address that lasts until the page is closed. Taken only where `keepInBrowser` has been
 * said, which is the demo's desk alone. */
const IN_BROWSER = { picture: /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/, file: /^(?:data:application\/pdf;base64,[A-Za-z0-9+/]+=*|blob:https?:\/\/[^\s<>"']+)$/ } as const
/** The most characters a data address can be: about 220 KB, so that a list stays inside what a browser keeps. */
export const MOST_IN_BROWSER = 300_000
let browserKeeps = false
/** The demo's desk: uploads are kept in this browser, and a field takes the address they are kept at. */
export const keepInBrowser = () => void (browserKeeps = true)
/** Whether a field's value is an upload kept in the browser (the demo's). */
export const inBrowser = (value: unknown) => typeof value === 'string' && /^(?:data|blob):/.test(value)

/** One line of words, as it is kept: no line breaks, no runs of spaces, nothing at either end. */
const line = (value: string) => value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
/** Paragraphs, as they are kept: one kind of line break, no other control characters, nothing at either end. */
const paragraphs = (value: string) => value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()

/** What an empty field holds. */
export const emptyOf = (field: Field): Value => field.start ?? (field.kind === 'switch' ? false : field.kind === 'number' ? (field.min ?? 0) : field.kind === 'choice' ? (field.choices?.[0]?.id ?? '') : '')

/** A new thing for a list, with nothing in it yet. */
export function newItem(collection: Collection, id: string): Item {
  const item: Item = { id, shown: true }
  for (const field of collection.fields) item[field.id] = emptyOf(field)
  return item
}

/** A field's value as it is kept, or what is wrong with it, in words for whoever typed it. */
function fieldOf(field: Field, raw: unknown): { value: Value } | { problem: string } {
  const name = `“${field.name}”`
  if (field.kind === 'data') return dataOf(field, raw)
  if (field.kind === 'switch') return typeof raw === 'boolean' ? { value: raw } : { problem: `${name} is on or off.` }
  if (field.kind === 'number') {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return { problem: `${name} is a number.` }
    if (field.min !== undefined && raw < field.min) return { problem: `${name} can be no less than ${field.min}.` }
    if (field.max !== undefined && raw > field.max) return { problem: `${name} can be no more than ${field.max}.` }
    return { value: raw }
  }
  if (typeof raw !== 'string') return { problem: `${name} is words.` }
  // (which of another list's things: its id, or nothing. Whether there is such a thing is that list's to say)
  if (field.kind === 'ref') return raw === '' ? (field.required ? { problem: `${name} is needed.` } : { value: '' }) : isItemId(raw) ? { value: raw } : { problem: `${name} is one of its choices.` }
  if (field.kind === 'choice') return field.choices?.some((choice) => choice.id === raw) ? { value: raw } : { problem: `${name} is one of its choices.` }
  const value = field.kind === 'long' ? paragraphs(raw) : line(raw)
  if (!value) return field.required ? { problem: `${name} is needed.` } : { value }
  if ((field.kind === 'picture' || field.kind === 'file') && browserKeeps && IN_BROWSER[field.kind].test(value))
    return value.length > MOST_IN_BROWSER ? { problem: `${name} is too large to keep in this browser.` } : { value }
  const most = field.max ?? MOST[field.kind]
  if (value.length > most) return { problem: `${name} is too long: ${value.length} characters, and it can be ${most}.` }
  if ((field.kind === 'link' || field.kind === 'picture' || field.kind === 'file') && !isAddress(value)) return { problem: `${name} is an address: it begins https://` }
  if (field.kind === 'link' && field.of && !KINDS_OF_LINK[field.of].is(value)) return { problem: `${name} ${KINDS_OF_LINK[field.of].says}` }
  return { value }
}

/** What is wrong with what a field holds, for the form to say under it as it is typed; or null. (A field that
 * is needed and still empty is not said to be wrong until the list is saved.) */
export function fieldProblem(field: Field, raw: unknown): string | null {
  const got = fieldOf({ ...field, required: false }, raw)
  return 'problem' in got ? got.problem : null
}

export type Checked = { items: Item[] } | { problem: string; item?: string; field?: string }

/** A list as it would be kept, or what is wrong with it. Everything is weighed: how many, each id, each field
 * against its kind and its limit. What a thing has that is not one of its fields is left out. */
export function checkItems(collection: Collection, raw: unknown): Checked {
  if (!Array.isArray(raw)) return { problem: 'That is not a list.' }
  if (raw.length > collection.most) return { problem: `${collection.name} can hold ${collection.most}.` }
  const items: Item[] = []
  const seen = new Set<string>()
  for (const one of raw as unknown[]) {
    if (!one || typeof one !== 'object' || Array.isArray(one)) return { problem: 'That is not a list of things.' }
    const from = one as Record<string, unknown>
    if (!isItemId(from.id) || seen.has(from.id)) return { problem: 'Each thing needs an id of its own.' }
    seen.add(from.id)
    if (typeof from.shown !== 'boolean') return { problem: 'Each thing is shown or not.', item: from.id }
    const item: Item = { id: from.id, shown: from.shown }
    for (const field of collection.fields) {
      // (a thing kept before its list had sections says nothing of which it is in: it is in the one a new thing begins in)
      const got = fieldOf(field, field.kind === 'ref' && from[field.id] === undefined ? emptyOf(field) : from[field.id])
      if ('problem' in got) return { problem: got.problem, item: from.id, field: field.id }
      item[field.id] = got.value
    }
    items.push(item)
  }
  const least = collection.least ?? 0
  if (items.filter((item) => item.shown).length < least) return { problem: least === 1 ? `${collection.name} needs at least one ${collection.one} shown.` : `${collection.name} needs at least ${least} shown.` }
  if (JSON.stringify(items).length > MOST_BYTES) return { problem: `${collection.name} has grown too large to keep.` }
  return { items }
}

/** A list that was kept, read with care: it may have been kept by another version of the site. A thing with no
 * id is left out; a field that is not what its kind wants is as an empty one. Null where it is no list. */
export function itemsIn(collection: Collection, raw: unknown): Item[] | null {
  if (!Array.isArray(raw)) return null
  const items: Item[] = []
  const seen = new Set<string>()
  for (const one of raw as unknown[]) {
    if (!one || typeof one !== 'object' || Array.isArray(one)) continue
    const from = one as Record<string, unknown>
    if (!isItemId(from.id) || seen.has(from.id) || items.length >= collection.most) continue
    seen.add(from.id)
    const item: Item = { id: from.id, shown: from.shown !== false }
    for (const field of collection.fields) {
      const got = fieldOf({ ...field, required: false }, from[field.id])
      item[field.id] = 'problem' in got ? emptyOf(field) : got.value
    }
    items.push(item)
  }
  return items
}

/** What a thing is called in a sentence: its title, or what it is where it has none yet. A list that is one thing
 * is called by its name; a numbered one's thing, given the list it is in, by its place among its section's. */
export function titleOf(collection: Collection, item: Item, among?: readonly Item[]): string {
  if (collection.single) return collection.name
  if (collection.numbered && among) {
    const ref = refOf(collection)
    const place = among.filter((one) => !ref || one[ref.id] === item[ref.id]).findIndex((one) => one.id === item.id)
    if (place >= 0) return `${collection.one.charAt(0).toUpperCase()}${collection.one.slice(1)} ${place + 1}`
  }
  return String(item[collection.title] ?? '').trim() || `New ${collection.one}`
}

/** Whether the form shows a field of a thing: not one that is `quiet`, or for another kind of thing (`when`), and
 * holds nothing yet. (One quiet by another field's id is shown where that field holds something.) */
export const inForm = (field: Field, item: Item) => {
  const holds = item[field.id] !== undefined && item[field.id] !== emptyOf(field)
  if (field.when && item[field.when.field] !== field.when.is) return holds
  if (!field.quiet) return true
  if (typeof field.quiet !== 'string') return holds
  const by = item[field.quiet]
  return by !== '' && by !== false && by !== undefined
}

const same = (a: Item, b: Item, fields: readonly Field[]) => fields.every((field) => a[field.id] === b[field.id])

/** What changed between two versions of a list, as History words it, one line to each thing: added, removed,
 * changed, hidden, shown; and whether what was in both is in another order. */
export function changesIn(collection: Collection, before: readonly Item[], after: readonly Item[]): string[] {
  const was = new Map(before.map((item) => [item.id, item]))
  const is = new Map(after.map((item) => [item.id, item]))
  const said: string[] = []
  // (a numbered thing is said by its place, and the line under it: “Email 2” (Niv))
  const named = (item: Item, among: readonly Item[]) => {
    const title = titleOf(collection, item, among)
    const line = collection.numbered && collection.line ? String(item[collection.line] ?? '').trim() : ''
    return line ? `“${title}” (${line})` : `“${title}”`
  }
  for (const item of after) {
    const old = was.get(item.id)
    const title = named(item, after)
    if (!old) said.push(`Added ${title}`)
    else if (!same(old, item, collection.fields)) said.push(`Changed ${title}`)
    else if (old.shown !== item.shown) said.push(`${item.shown ? 'Showed' : 'Hid'} ${title}`)
  }
  for (const item of before) if (!is.has(item.id)) said.push(`Removed ${named(item, before)}`)
  const kept = (list: readonly Item[], other: Map<string, Item>) => list.filter((item) => other.has(item.id)).map((item) => item.id).join(' ')
  if (kept(before, is) !== kept(after, was)) said.push('Re-arranged')
  return said
}

/** Whether two versions of a list are the same. */
export const sameItems = (a: readonly Item[], b: readonly Item[]) => JSON.stringify(a) === JSON.stringify(b)

/** One save of a list, as History lists it. */
export interface Saved {
  id: string
  at: number
  /** Who saved it: their name. */
  by: string
  collection: string
  /** What changed, one line to each thing. */
  what: string[]
}

/** How many saves History shows: the newest. */
export const SAVES = 60

/** The name a list is kept under in the content store. */
export const keyOf = (id: string) => `items:${id}`
export const KEYS = 'items:%'
