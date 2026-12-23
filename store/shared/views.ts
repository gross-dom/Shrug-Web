import { colorOfChair } from './colors.js'
import { isPublicMail } from './domains.js'
import { pieceOf, pieces, type Product } from './rules.js'

// .VIP, tailored to a whitelisted domain (Dom, 8 Dec: ".VIP eventual specificity is intended to be completely
// tailored so that different users have differently prioritised products in the store. AKA @anduril addresses
// would see Anduril products first"; and 9 Dec: "Can you build the capability for specific views in the VIP app
// to work for the whitelisted domains? Loosely there should be some logic to include chairs that match the
// brand colours, artwork that's relevant to the team/members/company, and the same for books both ours and
// external.").
//
// What is kept of a whitelisted domain (or of one whitelisted address) for this is its VIEW, beside the rest of
// its row in Airtable's Domains, and edited where the whitelist is, in Settings → .VIP:
//   the company's name      "Founders Fund" (left empty, it is read from the domain: anduril.com is "Anduril")
//   its brand colours       a few, as #rrggbb
//   words about it          its people, what it makes, what it cares for ("Peter Thiel, defence, hardware")
//   products picked by hand in their order
//
// And the logic, which is the one function below (`tailor`), asked by the server as it answers /api/store and by
// the demo and Settings' preview alike:
//   chairs   the colourways nearest each brand colour: the nearest one, where it is near enough to be called a
//            match, and a second where that is very near too. Four at most.
//   art      the pieces whose name, or what is written of them, has the company's name or one of the words
//   books    the same, of Shrug's books and of the ones it loves, with who each is by read too
// Whatever was picked by hand comes first, in its order. What is not matched is not taken away: .VIP shows what
// is tailored first, and everything else after it as it always did.

/** A whitelisted domain's view, as Settings edits it and Airtable keeps it. */
export interface ViewOf {
  /** The company, as it is written: "Founders Fund". Empty, it is read from the domain. */
  name: string
  /** Its brand colours, each #rrggbb in small letters. */
  colours: string[]
  /** Words about it: its people, what it makes, what it cares for. */
  words: string[]
  /** Products picked by hand, by their ids, in their order. */
  picks: string[]
}
export const NO_VIEW: ViewOf = { name: '', colours: [], words: [], picks: [] }

export const MOST_VIEW_NAME = 60
export const MOST_COLOURS = 6
export const MOST_WORDS = 24
export const MOST_WORD = 40
export const MOST_PICKS = 24

/** What the stores put first for someone (WS its chairs, Own its art, Read its books: `shelfFirst`, below), as the
 * store says it with its answer: who it is tailored to, and the ids of the chairs, the art and the books to put
 * first, each in its order. (It was .VIP's until .VIP stopped showing products, 8 Dec.) */
export interface Tailored {
  /** Who it is for: "Anduril". */
  name: string
  chairs: string[]
  art: string[]
  books: string[]
}

// ---- As typed

/** One colour as typed ("#FF302C", "ff302c", "#f3c"), as #rrggbb in small letters; or null. */
export const colourIn = (typed: unknown): string | null => {
  const said = typeof typed === 'string' ? typed.trim().toLowerCase().replace(/^#/, '') : ''
  if (/^[0-9a-f]{6}$/.test(said)) return `#${said}`
  if (/^[0-9a-f]{3}$/.test(said)) return `#${[...said].map((c) => c + c).join('')}`
  return null
}

/** Brand colours as typed: a list, or one line with commas or spaces between them ("#000000, #ffffff"). Each
 * once, in the order given; null where any of them is not a colour, or there are too many. */
export const coloursIn = (typed: unknown): string[] | null => {
  const parts = Array.isArray(typed) ? typed : typeof typed === 'string' ? typed.split(/[\s,;]+/).filter(Boolean) : null
  if (!parts) return null
  const colours: string[] = []
  for (const part of parts) {
    const colour = colourIn(part)
    if (!colour) return null
    if (!colours.includes(colour)) colours.push(colour)
  }
  return colours.length <= MOST_COLOURS ? colours : null
}

/** Words as typed: a list, or lines with commas between them ("Peter Thiel, defence"). Each once, as written;
 * null where one is too long, or there are too many. */
export const wordsIn = (typed: unknown): string[] | null => {
  const parts = Array.isArray(typed) ? typed : typeof typed === 'string' ? typed.split(/[,;\n]+/) : null
  if (!parts) return null
  const words: string[] = []
  for (const part of parts) {
    if (typeof part !== 'string') return null
    const word = part.replace(/\s+/g, ' ').trim()
    if (!word) continue
    if (word.length > MOST_WORD) return null
    if (!words.some((had) => had.toLowerCase() === word.toLowerCase())) words.push(word)
  }
  return words.length <= MOST_WORDS ? words : null
}

/** A company's name as typed, on one line; or null where it is not text, or too long. */
export const viewNameIn = (typed: unknown): string | null => {
  if (typeof typed !== 'string') return null
  const name = typed.replace(/\s+/g, ' ').trim()
  return name.length <= MOST_VIEW_NAME ? name : null
}

/** Picks as given: a list of ids, each once; or null where it is not one, or too long. */
export const picksIn = (typed: unknown): string[] | null => {
  if (!Array.isArray(typed) || typed.length > MOST_PICKS || typed.some((id) => typeof id !== 'string' || !id || id.length > 80)) return null
  return [...new Set(typed as string[])]
}

/** A view as it is kept, read from whatever holds it (a row's fields, what a browser kept): what is not a view's
 * is left out, and nothing is refused. */
export const viewOf = (kept: unknown): ViewOf => {
  const has = kept && typeof kept === 'object' ? (kept as Record<string, unknown>) : {}
  const each = <A>(list: unknown, read: (one: unknown) => A | null): A[] => (Array.isArray(list) ? list.flatMap((one) => read(one) ?? []) : [])
  return {
    name: viewNameIn(has.name) ?? '',
    colours: [...new Set(each(has.colours, colourIn))].slice(0, MOST_COLOURS),
    words: (wordsIn(each(has.words, (word) => (typeof word === 'string' && word.trim().length <= MOST_WORD ? word : null))) ?? []).slice(0, MOST_WORDS),
    picks: [...new Set(each(has.picks, (id) => (typeof id === 'string' && id ? id : null)))].slice(0, MOST_PICKS),
  }
}

/** Whether a view says anything at all. */
export const hasView = (view: ViewOf | null | undefined): boolean => !!view && (!!view.name || view.colours.length > 0 || view.words.length > 0 || view.picks.length > 0)

/** The company a whitelisted domain is, where its view does not say: the domain's own name, with a capital
 * (anduril.com is "Anduril"). Nothing for a mailbox anyone can have an address at (one address at gmail.com is
 * a person, and no company). */
export const impliedName = (listed: string): string => {
  const domain = listed.trim().toLowerCase().replace(/^@/, '').split('@').pop() ?? ''
  if (!domain || isPublicMail(domain)) return ''
  const first = domain.split('.')[0] ?? ''
  return first ? first[0]!.toUpperCase() + first.slice(1) : ''
}
/** Who a view is for, as it is said: the company's name as written, or as read from the domain. */
export const viewName = (listed: string, view: ViewOf): string => view.name || impliedName(listed)

// ---- Colours, set beside one another
//
// How near two colours are is reckoned in Oklab, where equal steps look about equal. Lightness is counted for
// less than hue and strength are: a brand's black is matched by the chair's near-black, and its cream by white,
// before a colour of another hue that happens to be as light.

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const oklab = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16)
  const r = linear(((n >> 16) & 255) / 255)
  const g = linear(((n >> 8) & 255) / 255)
  const b = linear((n & 255) / 255)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
const LIGHTNESS_COUNTS = 0.6
/** How far apart two colours are: 0 for the same, about 1 from black to white at full count. */
export const colourGap = (a: string, b: string): number => {
  const [l1, a1, b1] = oklab(a)
  const [l2, a2, b2] = oklab(b)
  return Math.hypot((l1 - l2) * LIGHTNESS_COUNTS, a1 - a2, b1 - b2)
}
/** The nearest chair to a brand colour is a match within this… */
export const MATCH = 0.13
/** …and a second is taken with it within this. */
export const CLOSE = 0.075
const MOST_CHAIRS = 4

// ---- Words, looked for

const plain = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
/** Whether a text has a word, or a few words together, as words of its own ("art" is not in "start"). */
const says = (text: string, word: string): boolean => !!word && ` ${text} `.includes(` ${word} `)

const MOST_EACH = 8

/** What is put first for a whitelisted domain, of what the store holds for whoever is looking: `products` is the
 * shelves as they are sent (a piece of art may be there in each way it is made: it is taken once), `listed` the
 * domain or address as it is whitelisted, and `view` what is kept of it. Null where there is nothing to put
 * first: nothing picked, no colour near a chair, and no word found. */
export function tailor(products: readonly Pick<Product, 'id' | 'name' | 'kind' | 'description' | 'by' | 'colour'>[], listed: string, view: ViewOf): Tailored | null {
  const name = viewName(listed, view)
  const chairs = products.filter((product) => product.kind === 'Chair')
  const art = pieces(products.filter((product) => product.kind === 'Art'))
  const books = products.filter((product) => product.kind === 'Book')
  /** The one a pick is shown as: itself; or, for a piece of art picked in one of the ways it is made, the piece. */
  const shownAs = (id: string) => {
    const picked = products.find((product) => product.id === id)
    if (!picked) return null
    return picked.kind === 'Art' ? (art.find((piece) => pieceOf(piece).toLowerCase() === pieceOf(picked).toLowerCase()) ?? null) : picked
  }
  const picked = view.picks.flatMap((id) => shownAs(id) ?? [])
  const first = (kind: Product['kind'], matched: string[], most: number) => [...new Set([...picked.filter((product) => product.kind === kind).map((product) => product.id), ...matched.slice(0, most)])]

  // Chairs: for each brand colour in its order, the nearest colourway where it is a match, and the next where
  // that is close too
  const near: string[] = []
  for (const colour of view.colours) {
    const by = chairs
      .flatMap((chair) => {
        const painted = colorOfChair(chair)
        return painted ? [{ id: chair.id, gap: colourGap(colour, painted) }] : []
      })
      .sort((a, b) => a.gap - b.gap)
    if (by[0] && by[0].gap <= MATCH) near.push(by[0].id)
    if (by[1] && by[1].gap <= CLOSE) near.push(by[1].id)
  }

  // Art and books: the company's name and each word, looked for in a thing's name, in who it is by, and in what
  // is written of it. Found in its name counts for most; the more words found, the further up it comes; and
  // things that count the same stay in the store's order
  const words = [...new Set([name, ...view.words].map(plain).filter((word) => word.length > 1))]
  const found = (things: typeof books): string[] =>
    things
      .map((thing, n) => {
        const named = plain(thing.kind === 'Art' ? pieceOf(thing) : thing.name)
        const by = plain(thing.by ?? '')
        const written = plain(thing.description ?? '')
        const counts = words.reduce((sum, word) => sum + (says(named, word) ? 4 : 0) + (says(by, word) ? 3 : 0) + (says(written, word) ? 1 : 0), 0)
        return { id: thing.id, counts, n }
      })
      .filter((thing) => thing.counts > 0)
      .sort((a, b) => b.counts - a.counts || a.n - b.n)
      .map((thing) => thing.id)

  const tailored: Tailored = { name, chairs: first('Chair', [...new Set(near)], MOST_CHAIRS), art: first('Art', found(art), MOST_EACH), books: first('Book', found(books), MOST_EACH) }
  return tailored.chairs.length || tailored.art.length || tailored.books.length ? tailored : null
}

/** A list with what is tailored first, in the order it was tailored, and the rest after it as it was. */
export const firstOf = <P extends { id: string }>(things: readonly P[], ids: readonly string[] | null | undefined): P[] => {
  if (!ids?.length) return [...things]
  const first = ids.flatMap((id) => things.find((thing) => thing.id === id) ?? [])
  return [...first, ...things.filter((thing) => !first.includes(thing))]
}

/** A store's shelf as whoever is looking is shown it (Dom, 23 Dec, of the order a whitelist entry sets: "Apply in
 * stores"): what is tailored to them first, the chairs in WS, the art in Own and the books in Read, and the rest
 * after it as the store sent it. Nothing is taken away, and with no view the shelf is as it was. (A piece of art
 * is tailored by the way it is shown as, `tailor` above, so the piece is what comes first: store/shared/rules.ts,
 * `pieces`.) */
export const shelfFirst = <P extends { id: string }>(products: readonly P[], view: Tailored | null | undefined): P[] => firstOf(products, view ? [...view.chairs, ...view.art, ...view.books] : null)
