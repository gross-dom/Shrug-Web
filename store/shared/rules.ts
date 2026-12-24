// The store's rules, in one place: who sees what, what a thing costs, and how it is got. The server decides
// by these, and the page draws by them, so the two can never tell a member different things. Nothing here
// reads or writes anything: each is a plain answer to a plain question.
//
// How a price works. Everything has a price in dollars, kept in Airtable as points (10 points are $1, so
// 10,000 points is $1,000). A member pays in dollars, and may bring the price down with their points, as
// many or as few as they like. Some things have a floor: however many points are used, at least that much
// is paid in dollars. Postage is added on top. A chair at 10,000 points with a floor of $450 and $70
// postage is $1,070 with no points, and $520 with 5,500 of them, which is the least it can cost.
//
// Points are switched off (Dom, 1 Dec: "Remove points within the product entirely"). The one switch is
// `POINTS`, below, and everything goes by it: with it off nothing spends points, nothing awards them and
// nothing shows them, on the page and on the server alike. A price is still kept as it was (Products →
// Points, ten to the dollar: `priceCents`), and what a member has in Members → Points is left as it is in
// Airtable: it is only that nothing here reads it as something to spend. The machinery is all still here,
// for the day points are wanted again, which is this one word turned to `true`.

/** Whether the store has points at all (Dom, 1 Dec: it does not). Off, a member can put none towards a price
 * (`mostPoints`), buying awards none (`awardFor`), an account begins with none (`STARTING_POINTS`), no
 * document is unlocked with them (`free`, `forMembers`), and no page, receipt or email says the word. The
 * card's own page has no way to ask here: it is told as the site is built (store/build.mjs). */
export const POINTS: boolean = false

/** 10 points are $1. */
export const POINTS_PER_DOLLAR = 10

// Who is asking. There are three kinds of person, and the same rules answer for each:
//   a visitor        nobody signed in. They are shown what is for Everyone, at its price, and no points
//   a standard user  signed in, and not on Shrug's list: a member with no Role. They are given a few points
//                    to begin with, and see what a visitor sees
//   someone listed   a member with a Role (Founder, LP, Investor), and for an LP the funds they are in.
//                    Shrug lists a person, or a whole domain (`listedByDomain`, below)
// Documents are a matter apart: they are what Shrug has written to its LPs, and only an LP is ever shown one
// (but for one that is for anyone, `forAnyone`: it is everybody's to read, logged in or not).

/** What someone who signs in without being on the list is given to begin with: 200 points, which is $20
 * (Niv, 27 Nov: it was 100). Someone who already has a row keeps what they have. With points off, nothing. */
export const STARTING_POINTS = POINTS ? 200 : 0
/** The tier of a member who is not on the list. Their card is the standard one. */
export const STANDARD_TIER = 'standard'
/** What a member's card is printed on: one of three metals, or the standard card's black stock. */
export type Stock = 'silver' | 'gold' | 'black' | 'standard'
/** The stock for a tier: gold, black and standard are themselves, and anything else is silver. */
export const stockOf = (tier: string): Stock => (tier === 'gold' || tier === 'black' || tier === STANDARD_TIER ? tier : 'silver')
/** What a card is called where its member reads it: at its own top right, and beside "Card" in My VIP (Dom, 1
 * Dec: 'Change "Standard" top right to "VIP"', and 'Change to SILVER VIP and GOLD VIP on the gold one'). The
 * standard card is VIP, and a metal one is its metal and VIP; the black one goes by the same rule. It is what
 * is read only: the tier as it is kept (STANDARD_TIER, `stockOf`) is as it was. The card's own page writes the
 * same words for itself (card/index.html, `cardSays`), having no way to ask here. */
export const stockName = (stock: Stock): string => (stock === STANDARD_TIER ? 'VIP' : `${stock[0]!.toUpperCase()}${stock.slice(1)} VIP`)
/** A member's account and their card as the one figure My VIP says them in, under "VIP" (Dom, 3 Dec: "Merge Account
 * + Card, call it VIP"): what they are to Shrug, and their card's metal where it has one ("Member"; "LP · Gold").
 * The word VIP is the tile's own name, and is not said again in it. */
export const vipLine = (roles: readonly string[], stock: Stock): string => [roles.length ? roles.join(' · ') : 'Member', ...(stock === STANDARD_TIER ? [] : [`${stock[0]!.toUpperCase()}${stock.slice(1)}`])].join(' · ')
/** What a member's card prints large at its foot, and the small words over it. With points it is every point
 * they have been awarded. With points off (Dom, 1 Dec) it is what the card already knows that is worth the
 * size: their number ("Member No." over 003), where they have one, and the year they joined where they have
 * none. `at` says which it is, so that the card says it once: a number at the foot is not said again beside
 * the card's name at its top right, nor a year at the foot again in its band. The card's own page writes the
 * same for itself (card/index.html, `footOf`), having no way to ask here. */
export type CardFoot = { at: 'points' | 'number' | 'since' | 'none'; label: string; figure: string }
export const cardFoot = (member: { number?: string | null; since?: number | null }, total: number): CardFoot =>
  POINTS
    ? { at: 'points', label: 'Total points', figure: fmtPoints(total) }
    : member.number
      ? { at: 'number', label: 'Member No.', figure: member.number }
      : member.since
        ? { at: 'since', label: 'Member since', figure: String(member.since) }
        : { at: 'none', label: '', figure: '' }
/** Nobody signed in, as the rules see them: in no group at all. */
export const VISITOR: Pick<Member, 'roles' | 'funds'> = { roles: [], funds: [] }
/** Whether whoever is asking is logged in: anyone but the visitor above. (A standard member is in no group
 * either, so it is by being this very one that a visitor is known: whoever answers for nobody hands it over.) */
export const loggedIn = (member: Pick<Member, 'roles' | 'funds'>): boolean => member !== VISITOR

export const isLP = (member: Pick<Member, 'roles'>): boolean => member.roles.includes('LP')

// Signing in. An email comes first, and says which way someone gets in:
//   a number on file six digits are texted to it, and sign them in
//   otherwise        six digits are emailed (Dom, 1 Dec: every address is proved by its inbox before a number
//                    is asked). For an address nobody has yet, and for an account with no number, that
//                    signs nobody in: a phone number is then asked for and texted six digits, and it is
//                    those that make the account (or give the one that was waiting its number) and sign
//                    them in. Someone on the list always confirms their inbox once before a number counts
//                    for them
// A number belongs to one account: one that another account has is refused, and nobody is signed in.
// See api/start.ts, api/text.ts, api/verify.ts and api/phone.ts.

/** A phone number as it is kept and texted: a plus, the country's code and the number, with nothing between
 * them (+14155550134). A number typed with no country is taken to be an American one. Null: not a number. */
export function phoneOf(typed: unknown): string | null {
  if (typeof typed !== 'string') return null
  const said = typed.trim()
  const digits = said.replace(/\D/g, '')
  const whole = said.startsWith('+') ? digits : said.startsWith('00') ? digits.slice(2) : digits.length === 10 ? `1${digits}` : digits.length === 11 && digits.startsWith('1') ? digits : ''
  return whole.length >= 8 && whole.length <= 15 && !whole.startsWith('0') ? `+${whole}` : null
}

// ---- Whole domains on the list (Dom, 1 Dec: "We do want the ability to whitelist entire email handles
// (...@ramp.com)"). Shrug lists a domain, and an account made with an address at it is on the list from the
// start: it is given a Role, and no fund. Which domains are listed, and the Role each gives, is Shrug's to say
// (the real store reads them from Airtable, Domains: api/_lib/domains.ts; the demo's are samples:
// shared/sample.ts); what being at one means is said here, once, for the demo and the server alike.
//
// An address counts only once it is proved: whoever makes the account is sent six digits at that address
// first, as anyone on the list is, and a phone number counts for them only after. A domain typed is not a
// domain owned.

/** A domain on Shrug's list, and the Role its addresses are given (Dom, 2 Dec: Domains, in Airtable). */
export interface ListedDomain {
  /** The domain (ramp.com); or one whole address (sam@ramp.com), which lists that one person. */
  domain: string
  /** Investor or Founder. Left out, or anything else, it is Investor (`roleOfDomain`). */
  role?: string | null
  /** A share off the member's price that is this domain's own, as a number of percent (10 is 10%), where it
   * has one (Dom, 1 Dec: "Special pricing that's attached to the domain"; `priceFor`, below). None of the
   * demo's sample domains has one, and Domains in Airtable has no column for it yet: left out, a domain's
   * price is the member's. */
  percent?: number | null
}

/** The part of an address after its @, in small letters; nothing where it is not an address. */
export const domainOf = (email: string): string => /^[^\s@]+@([^\s@]+\.[^\s@]+)$/.exec(email.trim().toLowerCase())?.[1] ?? ''

/** The listed domain an address is at, or nothing: at that domain itself (someone@ramp.com for ramp.com). An
 * address at a part of it (someone@mail.ramp.com) or at a name that only ends or begins as it does
 * (someone@notramp.com, someone@ramp.com.example.com) is at none. Capitals do not matter, and a domain may be
 * written with its @ (@ramp.com). A domain listed twice is taken as the first of the two has it.
 *
 * What is listed may be one whole address in place of a domain (Dom, 9 Dec: "add functionality for specific
 * email addresses"): it lists that address and no other, and where an address and its domain are both listed
 * the address's own is what it goes by. */
const listingOf = <D extends ListedDomain>(email: string, domains: readonly D[]): D | undefined => {
  const domain = domainOf(email)
  if (!domain) return undefined
  const address = email.trim().toLowerCase()
  const written = (listed: D) => listed.domain.trim().toLowerCase()
  return domains.find((listed) => written(listed) === address) ?? domains.find((listed) => written(listed).replace(/^@/, '') === domain)
}
/** Whether an address is at one of the listed domains. */
export const atListedDomain = (email: string, domains: readonly ListedDomain[]): boolean => !!listingOf(email, domains)
/** The entry an address goes by, of whatever is listed (its own row before its domain's); or nothing. For what
 * is kept beside a listing: its view of .VIP (shared/views.ts). */
export const listedAt = <D extends ListedDomain>(email: string, domains: readonly D[]): D | undefined => listingOf(email, domains)

/** The Role an account is given for its domain alone, where its domain says no other. It is the least any of
 * the three says of someone: Founder says they started one of Shrug's companies, and LP that they are in a
 * fund, which opens that fund's updates to them. Investor puts them on the list, in the group Investors, and
 * in no fund. */
export const DOMAIN_ROLE = 'Investor'
/** The Roles a domain can give (Dom, 2 Dec: Investor or Founder). A domain makes nobody an LP, who is in a
 * fund and reads its updates, and nobody one of Shrug's team: those are said of a person, on their own row. */
export const DOMAIN_ROLES: readonly string[] = ['Investor', 'Founder']
/** The Role a listed domain gives: the one it says, where that is one a domain can give, and Investor otherwise. */
export const roleOfDomain = (said: string | null | undefined): string => DOMAIN_ROLES.find((role) => role.toLowerCase() === (said ?? '').trim().toLowerCase()) ?? DOMAIN_ROLE

/** What an account at a listed domain begins as: on the list, with the one Role its domain gives and no fund.
 * Null for an address at no listed domain, which begins as any account does (a standard user, with no Role). */
export const listedByDomain = (email: string, domains: readonly ListedDomain[]): Pick<Member, 'roles' | 'funds'> | null => {
  const listing = listingOf(email, domains)
  return listing ? { roles: [roleOfDomain(listing.role)], funds: [] } : null
}

/** What an address's domain brings it, where that domain is on Shrug's list: the domain as it is written
 * (ramp.com), the Role its addresses are given, and the share it takes off the member's price (0 where it has
 * none of its own). */
export interface Listing {
  domain: string
  role: string
  percent: number
}
/** That, for an address; null for one at no listed domain. It is what My VIP says of an address (which domain,
 * and what it brings) and what a price goes by (`priceFor`). It says nothing of whether the address is proved:
 * a domain typed is not a domain owned. */
export const listingFor = (email: string, domains: readonly ListedDomain[]): Listing | null => {
  const listing = listingOf(email, domains)
  const percent = typeof listing?.percent === 'number' && listing.percent > 0 ? Math.min(100, listing.percent) : 0
  return listing ? { domain: domainOf(email), role: roleOfDomain(listing.role), percent } : null
}

// ---- Blocked
//
// An address, or a whole domain, that Shrug has said may have no account (Dom's voice note, 4 Dec; Airtable,
// Blocked): it cannot make one, and cannot sign in to one it has. Who is blocked is Shrug's to say; what being
// blocked means is said here, once.

/** Whether an address is blocked by any of the entries. An entry is an address (sam@example.com), which blocks
 * that address alone, or a domain, written with or without its @ (example.com, @example.com), which blocks
 * every address at it: at that domain itself, as a listed domain is read (`listingOf`), so an address at a
 * part of it or at a name that only ends as it does is not. Capitals and the spaces around an entry do not
 * matter. What is not an address is blocked by nothing: it is refused for what it is. */
export const isBlocked = (email: string, entries: readonly string[]): boolean => {
  const address = email.trim().toLowerCase()
  const domain = domainOf(address)
  if (!domain) return false
  return entries.some((entry) => {
    const said = entry.trim().toLowerCase()
    if (!said) return false
    return said.includes('@') && !said.startsWith('@') ? said === address : said.replace(/^@/, '') === domain
  })
}

/** The end of a number, to say where a code went without saying the number. */
export const endOf = (phone: string): string => phone.slice(-2)

/** An email address with most of its name hidden: j•••••@example.com. */
export const hidden = (email: string): string => email.replace(/^(.)[^@]*/, '$1•••••')

/** A member's picture: one of Shrug's own faces, by its name, or a photo of theirs, by where it is. */
export type Picture = { face: string } | { url: string }

/** What an account still lacks: a phone number to sign in with, and a name and picture of its own. */
export interface Needs {
  phone: boolean
  profile: boolean
}

/** How whoever is signed in proved who they are: a texted code, a code to their inbox, their personal link, or a payment. */
export type Via = 'text' | 'inbox' | 'link' | 'pay'

export interface Member {
  id: string
  name: string
  first: string
  /** Founder, LP, Investor: any of them. */
  roles: string[]
  /** The Shrug funds they are an LP in: "Shrug 1" … */
  funds: string[]
  /** The roles Shrug has given them for documents (Members → Roles: "Shrug II", "Key People" …), as many as
   * apply. A document ticked for any of them is theirs (shared/documents.ts). */
  sees?: string[]
  /** gold, black, standard (not on the list), or anything else for silver: see stockOf. */
  tier: string
  points: number
}

/** As much of a member as says what they are shown. */
export type Seer = Pick<Member, 'roles' | 'funds' | 'sees'>

export type Kind = 'Book' | 'Chair' | 'Art' | 'Document' | 'Other'
export type Status = 'Available' | 'Pre-order' | 'On request'

// The shelves. There is one catalogue, and three places it is sold from, each with its own things and
// nothing of the others': art in ArtStore, books in Books, chairs in Workspace. What a member has (their
// card, points, orders, address) is in none of them: it is My VIP's. A shelf is only which kinds of thing
// a place shows; who may see a thing, what it costs and how it is got are the same rules everywhere.
export type Shelf = 'art' | 'books' | 'chairs'
export const SHELF_KINDS: Record<Shelf, Kind[]> = { art: ['Art'], books: ['Book'], chairs: ['Chair'] }
export const shelfOf = (asked: unknown): Shelf | null => (asked === 'art' || asked === 'books' || asked === 'chairs' ? asked : null)
/** What a shelf holds, of what someone is shown. Asked of no shelf, everything. */
export const onShelf = <P extends Pick<Product, 'kind'>>(products: P[], shelf: Shelf | null): P[] => (shelf ? products.filter((product) => SHELF_KINDS[shelf].includes(product.kind)) : products)

// An art piece is sold two ways, and each way is a product of its own (Dom, 30 Nov: "we default to Acrylic +
// have a toggle switcher to Framed. (Two products)"): on acrylic, and framed. The two go by the piece's name
// with the way after it, "America Must Win, Acrylic" and "America Must Win, Museum" (a piece with no way after
// its name is the one on acrylic). A shelf shows a piece once; its page says which way it is being looked at,
// and is turned to the other there. An order is of the one that was bought, by its whole name.
// (The framed one is "Museum", Dom, 1 Dec, evening: "VIP | Acrylic | Museum". It was "Framed Wood" for a day and
// "Framed" before that, and a row still named "…, Framed Wood" or "…, Framed" is that one too: it is said as
// Museum wherever its way is said.)
export const FINISHES = ['Acrylic', 'Museum'] as const
export type Finish = (typeof FINISHES)[number]
const FINISH = /,\s*(acrylic|museum|framed(?:\s+wood)?)\s*$/i
/** The name a thing is known to the site by, wherever the site knows it by name: its own photographs, a chair's
 * colour, which piece a product of art is and the way it is made. It is the name it had before it was renamed in
 * Settings (`kept`), where it has been; otherwise its name. What it is called on the screen is always its name.
 * (A pass over the site on 24 Dec found that renaming a product in Settings lost it its photographs, and split a
 * piece of art in two: all of these were found by the name it has now.) */
export const keptName = (product: { name: string; kept?: string }): string => product.kept || product.name
type Kept = { kept?: string }
/** Which way an art piece is made, by the name it is known by; null for anything that is not art. */
export const finishOf = (product: Pick<Product, 'kind' | 'name'> & Kept): Finish | null => (product.kind !== 'Art' ? null : /museum|framed/i.test(FINISH.exec(keptName(product))?.[1] ?? '') ? 'Museum' : 'Acrylic')
/** A piece's own name, without the way it is made: "America Must Win". Anything else goes by its name. */
export const pieceOf = (product: Pick<Product, 'kind' | 'name'>): string => (product.kind === 'Art' ? product.name.replace(FINISH, '').trim() : product.name)
/** Which piece a product of art is, whatever either way of it is called now. */
const pieceKept = (product: Pick<Product, 'kind' | 'name'> & Kept) => keptName(product).replace(FINISH, '').trim().toLowerCase()
const samePiece = (a: Pick<Product, 'kind' | 'name'> & Kept, b: Pick<Product, 'kind' | 'name'> & Kept) => a.kind === 'Art' && b.kind === 'Art' && pieceKept(a) === pieceKept(b)
/** The ways a piece is sold, of what someone is shown: the one on acrylic first. Anything that is not art is its own one way. */
export const waysOf = <P extends Pick<Product, 'kind' | 'name'>>(products: P[], product: P): P[] => {
  if (product.kind !== 'Art') return [product]
  const all = products.filter((other) => samePiece(other, product))
  return FINISHES.flatMap((finish) => all.find((one) => finishOf(one) === finish) ?? [])
}
/** What a shelf shows of them: each piece once, as the first way it is sold (on acrylic, where it is); everything else as it is. */
export const pieces = <P extends Pick<Product, 'kind' | 'name'>>(products: P[]): P[] => products.filter((product) => product.kind !== 'Art' || waysOf(products, product)[0] === product)

// Two prices (Dom, 1 Dec: "Leather Black chair is $1,200 logged out, $1,000 logged in and has a minimum cap of
// $500 using points. All of the other chairs are $1,300 logged out, $1,100 logged in"). A thing can have a
// price for someone who is not logged in, its MSRP, and a lower one for a member, which is its price in points
// as every price is (`points`) and what the store calls the VIP price. A visitor is sent it at its MSRP and
// can buy it at that; a member is sent it at theirs, with the MSRP beside it so that the page can say what
// they would have paid. The floor is the member's: it is what points cannot take the price under.

/** A chair with no MSRP has a price for someone logged in and none for anyone else: a visitor is shown the
 * chair, and asked to log in for what it costs. (So it was for every chair until 1 Dec.) */
export const pricedOnlyLoggedIn = (product: Pick<Product, 'kind' | 'msrp'>): boolean => product.kind === 'Chair' && !(product.msrp && product.msrp > 0)
/** A product as a visitor is sent it: at its MSRP, where it has one; with no figures and `priceHidden` where its
 * price is for someone logged in and it has no other; and otherwise whole. The server sends a visitor nothing
 * else, so a member's price is not in a visitor's page. */
// (The one figure under it that someone not logged in may be told is the price a listed domain brings, said
// beside the thing and never as its price to buy at, to an address they gave My VIP: `priceFor`, below.)
export const forVisitor = (product: Product): Product =>
  product.msrp && product.msrp > 0 ? { ...product, points: Math.round(product.msrp * POINTS_PER_DOLLAR), floor: null } : pricedOnlyLoggedIn(product) ? { ...product, points: null, floor: null, postage: null, priceHidden: true } : product
/** Its MSRP in cents, where that is more than it is priced at for whoever is looking: what a member is shown
 * above their own price. Nothing, for a visitor (whose price it is) and for a thing with one price. */
export const msrpOver = (product: Pick<Product, 'points' | 'msrp'>): number => {
  const msrp = Math.max(0, Math.round((product.msrp ?? 0) * 100))
  return msrp > Math.max(0, Math.round(product.points ?? 0)) * (100 / POINTS_PER_DOLLAR) ? msrp : 0
}

// ---- What a thing costs whoever is looking (Dom, 1 Dec: "Special pricing that's attached to the domain").
// One rule, `priceFor`, for every page and for the server: what a thing costs THIS viewer, and what that price
// is called. There are three kinds of viewer, and what each is shown is between the two prices above, which
// are its ceiling and its floor:
//   a visitor            nobody logged in, and no address given. They are shown its MSRP, where it has one (and
//                        nothing, where its price is for someone logged in and it has no other), and told that
//                        a member pays less, and not how much
//   an address given     to My VIP, and not proved (it is not a log-in: a domain typed is not a domain owned).
//                        At a domain that is not on Shrug's list they are a visitor. At one that is, they are
//                        shown the price that domain brings, named for it ("Price for ramp.com"), and it is
//                        not theirs to pay until they have logged in (`logIn`): the store's checkout charges
//                        whoever is really logged in, and never trusts an address that was only typed
//   a member             logged in. The member's price (the VIP price, where the MSRP is over it); and for one
//                        who is on Shrug's list and whose address is at a listed domain, the price for that
//                        domain, by name. Someone Shrug has listed by name, at a domain that is not listed,
//                        pays what any member does; and so does an account at a listed domain that is not on
//                        the list, which is one whose address has not been proved (it was made by paying as a
//                        visitor: `listedByDomain`, above)
// The price a listed domain brings is the member's price, less the domain's own share where it has one
// (`ListedDomain.percent`). No domain has one today (the demo's samples carry none, and Domains in Airtable has
// no column for it), so today a listed domain's price IS the member's price, which is what checkout charges
// once they are logged in. The day a domain is given a share of its own, an order has to be priced by this
// rule too (`forDomain` is the thing at that price: the server's api/_lib/orders.ts and api/pay.ts, and the
// demo's `place` and `pay`, which price a member's order at the member's price).

/** Who is looking, as a price is worked out for them. (`roles`: a member's, as Shrug has given them. One with
 * any is on the list.) */
export type Viewer = { is: 'visitor' } | { is: 'given'; email: string } | { is: 'member'; email: string; roles: readonly string[] }

/** The listed domain that counts for a viewer: the one their address is at, for an address given and for a
 * member who is on the list. Nobody's, for a visitor; and for a member who is not on the list, whose address
 * has not been proved to be theirs. */
export const listingOfViewer = (viewer: Viewer, domains: readonly ListedDomain[]): Listing | null => (viewer.is === 'visitor' || (viewer.is === 'member' && !viewer.roles.length) ? null : listingFor(viewer.email, domains))

/** What a thing costs one viewer. */
export interface Price {
  /** What they are shown as its price, in cents, before postage and before any code. Null where it has none
   * to show them: something sold elsewhere, asked for or reserved, a document, or a thing whose price is for
   * someone logged in. */
  cents: number | null
  /** What it costs without what brings theirs down, in cents, where that is more: its MSRP, or its one price
   * under a domain's own share. It is shown struck through beside theirs. 0 where there is nothing over it. */
  over: number
  /** What their price is called: "Price", "VIP price" (a member's, under an MSRP), "Price for ramp.com". */
  name: string
  /** The listed domain that brings it, where one does. */
  domain: string | null
  /** It is shown to them and is not theirs to pay as they are: logging in is what makes it so. (An address
   * that was typed and not proved, at a listed domain; and anyone not logged in, of a thing priced only for
   * someone who is.) */
  logIn: boolean
  /** Someone logged in pays less than this, and they are told only that. */
  less: boolean
}

/** A thing at the price a listed domain's own share leaves it: the member's price with so much off, by the
 * sums a code's share is taken by (`discounted`). With no share, the thing as it was. */
export const forDomain = <P extends Pick<Product, 'points' | 'floor' | 'postage'>>(product: P, listing: Pick<Listing, 'percent'> | null | undefined): P =>
  listing && listing.percent > 0 ? discounted(product, { kind: 'code', code: '', percent: listing.percent }) : product

/** What a thing costs this viewer. `product` is the thing as the store keeps it (the member's price in its
 * points, its MSRP beside it), and `domains` the domains on Shrug's list. It is the server's to answer (and
 * the demo's stand-in's), since only they hold a member's price: a page has what its viewer was sent. A page
 * may ask it of what a visitor was sent, for a visitor, and of what a member was sent, for that member: the
 * answer is the same as for the thing itself. */
export function priceFor(product: Pick<Product, 'kind' | 'status' | 'points' | 'floor' | 'postage' | 'msrp' | 'link' | 'by' | 'priceHidden'>, viewer: Viewer, domains: readonly ListedDomain[] = []): Price {
  const none: Price = { cents: null, over: 0, name: 'Price', domain: null, logIn: false, less: false }
  // Nothing to price: it is somebody else's (bought somewhere else, or nowhere this store knows), it is asked for
  // or reserved, or it is a document
  if (notOurs(product) || product.kind === 'Document' || wayOf(product) !== 'buy') return none
  // (a thing already sent to a visitor without its figures is still one priced only for someone logged in)
  const hidden = !!product.priceHidden || pricedOnlyLoggedIn(product)
  const msrp = Math.max(0, Math.round((product.msrp ?? 0) * 100))
  const members = priceCents(product)
  /** What someone who is not logged in pays: its MSRP, or its one price; nothing they are told, where it is hidden. */
  const open = hidden ? null : msrp > 0 ? msrp : members
  const listing = listingOfViewer(viewer, domains)
  /** What a member at their domain pays: the member's price, less the domain's own share. */
  const theirs = priceCents(forDomain(product, listing))
  if (viewer.is === 'member') {
    const list = msrp > 0 ? msrp : members
    const over = list > theirs ? list : 0
    const named = listing && over > 0 ? listing.domain : null
    return { cents: theirs, over, name: named ? `Price for ${named}` : over > 0 ? 'VIP price' : 'Price', domain: named, logIn: false, less: false }
  }
  // An address at a listed domain, typed and not proved: the price its domain brings, where that is less than
  // they would pay as they are, to be seen and not paid until they log in
  if (listing && (open === null || theirs < open)) return { cents: theirs, over: open ?? 0, name: `Price for ${listing.domain}`, domain: listing.domain, logIn: true, less: false }
  // A visitor, and an address that brings nothing on this thing: what anyone not logged in pays
  return { ...none, cents: open, logIn: hidden, less: !hidden && msrp > 0 && msrp >= members }
}

export interface Product {
  id: string
  name: string
  kind: Kind
  status: Status
  /** The groups that see it; "Everyone" among them means every member. */
  visibleTo: string[]
  /** Its price, in points (10 to the dollar), or null where it has none yet. */
  points: number | null
  /** The least that is paid in dollars, however many points are used. */
  floor: number | null
  /** What it costs someone who is not logged in, in dollars, where that is more than a member pays (`points` is
   * the member's price). Nothing, where it has one price for everyone. */
  msrp?: number | null
  /** Where it is bought, for something Shrug shows and does not sell (a book it likes: Dom, 1 Dec, "they
   * should have a 'Purchase on Amazon' button that takes them to the Amazon link for the product"): its page
   * elsewhere. Such a thing has no price here and cannot be ordered here. (A book of somebody else's with no
   * such page has none, and no button: `notOurs`.) */
  link?: string | null
  /** Who it is by, for a book that is somebody else's. */
  by?: string | null
  postage: number | null
  description: string
  /** Where its picture is, if it has one: the first of its pictures. */
  picture: string | null
  /** Every picture it has, the first first. A product's own screen pages through them. */
  pictures?: string[]
  /** A Document whose file has been supplied. */
  hasFile: boolean
  /** Choices the buyer picks one of (a chair's colours). */
  options: string[]
  /** For a numbered edition, how many exist. */
  editionOf: number | null
  /** How many remain, or null where there is no limit. */
  left: number | null
  limited: boolean
  needsAddress: boolean
  place: number
  /** For an art piece: what it is made of and how large it is, as its page says them (Dom, 30 Nov: "so that
   * people know the details"). Nothing is said of one that has neither. */
  material?: string
  size?: string
  /** For a pre-order: the day it is sent (YYYY-MM-DD), where Shrug has said. It is written on the product, on
   * its receipt and beside the order in My VIP. */
  shipsOn?: string | null
  /** For something made once it is bought and sent when it is made (an art piece at Museum: Dom, 1 Dec, "Ships
   * in 2-3 weeks on all Museum products"): how long that takes, as the words after "Ships in" ("2–3 weeks").
   * Said where "Available now" would be. It is Products → Ships in, a line of text, and it is what On Demand is
   * (Dom, 8 Dec: "On Demand means 2-3 weeks"): Status Available, and this "2–3 weeks" (shared/products.ts). */
  shipsIn?: string | null
  /** For a chair: its group in WS, Priority or Secondary (Products → Section: Dom, 8 Dec). Nothing where its row
   * says none, and the colour's group is the one the site was built with. */
  section?: string
  /** For a piece that is kept in a collection and not sold (the .VIP Private Collection: shared/collection.ts):
   * the collection's name. Its page says it in place of a price, and asks only to be told of it (Request). */
  collection?: string | null
  /** For a document: every member is shown it in Updates, and those it is not written for may ask for it. */
  listed?: boolean
  /** For a document: the heading it is listed under in Updates. */
  group?: string
  /** When it was added to the store, as a date and time: an update is dated by it. */
  added?: string | null
  /** Sent to a visitor in place of the figures, for something whose price is for someone logged in (a chair). */
  priceHidden?: boolean
  /** For a chair: its paint, as #rrggbb, and how the paint is finished (Products → Colour and Finish: 7 Dec).
   * A chair of one of the colours the site was built with is drawn in that colour whatever these say; a chair
   * of a new colour is drawn in these. */
  colour?: string
  finish?: 'matte' | 'gloss' | 'pearl' | 'metallic' | 'shift' | 'holo' | 'uv'
  /** Its own pictures (Products → Picture) are the ones shown, in their order, in place of the photographs kept
   * with the site (Products → Use Airtable images, ticked: 7 Dec, and since 8 Dec in place of them, not ahead of
   * them: store/src/pictures.ts). Only said of one that has pictures. */
  ownPictures?: boolean
  /** Its pictures' file names, as Airtable has them, one for each of `pictures`: said with `ownPictures`. One
   * that is the name of a photograph kept with the site (copied into Airtable from Settings) is drawn as that
   * photograph is, from the site, at its sizes. */
  pictureNames?: string[]
  /** The name it had before it was renamed in Settings, where it has been (Products → Kept as; in the demo, the
   * name it was built with): what the site still knows it by (`keptName`). Not said of one never renamed. */
  kept?: string
}

/** An update: a document, as one member is shown it. Not for sale, so not in the store.
 *   open       theirs to read
 *   locked     theirs to unlock: it has a price in points, and they have not paid it yet
 *   request    listed to them, but written for others: they may ask
 *   requested  they have asked
 *   soon       listed, with no file yet
 *   closed     listed, and written for others: named, and not theirs to read or to ask for (anyone who is not an LP) */
export type UpdateState = 'open' | 'locked' | 'request' | 'requested' | 'soon' | 'closed'

export interface Update {
  id: string
  name: string
  /** The heading it is under: Funds, SPVs. */
  group: string
  /** Who it was written for, as its second line says it: "Everyone on the list", "Shrug 1 LPs". */
  forWhom: string
  state: UpdateState
  /** What it costs to unlock, in points: nothing for one that is simply theirs to read (and nothing at all with points off). */
  points: number
  /** When it was added, as a date and time, where that is known. */
  date: string | null
  /** A book of the Library that is for someone logged in (`forMembers`): open to a member, and locked to a
   * visitor, for whom logging in is what opens it. */
  members?: boolean
}

export const UPDATE_GROUPS = ['Funds', 'SPVs']

/** The group of a document that is not an update but a book of the Library, read on screen (Read's Library:
 * Dom, 30 Nov, "Some digital books / PDFs are 5,10,20 points"). It is for anyone: free where it has no price,
 * and otherwise unlocked with points by whoever is logged in, as an update with a price is. It is never
 * listed among the updates. */
// (With points off, Dom, 1 Dec: "Some of these are going to be locked behind the log-in flow". A book with a
// price is then for someone logged in, `forMembers`, and nothing is paid for it.)
export const LIBRARY = 'Library'
/** A book of the Library that is for someone logged in, and nobody else: with points off, one that has a
 * price (Products → Points on its row, which was what it cost to unlock). A member reads it; a visitor is
 * asked to log in. One with no price is anyone's, as it was. */
export const forMembers = (product: Pick<Product, 'kind' | 'points'> & { group?: string }): boolean => !POINTS && product.kind === 'Document' && product.group === LIBRARY && Math.round(product.points ?? 0) > 0

/** The group that is everybody, logged in or not: a document ticked for it in Products → Visible to is anyone's
 * to read (Dom, 27 Nov: one update is for everyone). It is a word of its own because "Everyone" on a document
 * means every LP: that box was ticked when everyone on the list was one, and must not by itself put an LP's
 * update in front of the public. */
export const PUBLIC = 'Public'
export const forAnyone = (product: Pick<Product, 'visibleTo'>): boolean => product.visibleTo.includes(PUBLIC)

/** A document as an update for one person, or null where they are not shown it at all. Anyone is shown the
 * ones that are for anyone, and the ones that are listed: an LP may ask for a listed one written for another
 * fund's LPs; to anyone else it is named and closed. */
export function updateOf(member: Seer, product: Product, orders: Pick<Order, 'productId' | 'status'>[]): Update | null {
  if (product.kind !== 'Document') return null
  // A book of the Library: anyone's to see, and theirs to read once it is free or they have unlocked it
  // (or, with points off, once they are logged in, where it is one for members)
  if (product.group === LIBRARY) {
    const members = forMembers(product)
    const open = members ? loggedIn(member) : free(product) || has(orders, product)
    return { id: product.id, name: product.name, group: LIBRARY, forWhom: 'Everyone', state: !product.hasFile ? 'soon' : open ? 'open' : 'locked', points: costOf(product), date: product.added ?? null, ...(members ? { members: true } : {}) }
  }
  const anyones = forAnyone(product)
  const lp = isLP(member)
  // (an LP's update is an LP's only: someone who is not one does not have it for being in a group it names.
  // One ticked for a role they hold is theirs whoever they are: that is what a role is for)
  const theirs = anyones || (lp && canSee(member, product)) || namedFor(member, product)
  if (!theirs && !product.listed) return null
  // Theirs to read once it has a file. One with a price is unlocked first, with points; one written for
  // others is asked for by an LP, and closed to anyone else
  const state: UpdateState = !theirs && !lp ? 'closed' : !product.hasFile ? 'soon' : theirs && (anyones || free(product) || has(orders, product)) ? 'open' : theirs ? 'locked' : has(orders, product) ? 'requested' : 'request'
  return { id: product.id, name: product.name, group: product.group || UPDATE_GROUPS[0]!, forWhom: anyones ? 'Everyone' : product.visibleTo.includes('Everyone') ? 'Everyone on the list' : product.visibleTo.join(', '), state, points: costOf(product), date: product.added ?? null }
}
/** What a document costs to unlock, in points, as an update says it: nothing, with points off. */
const costOf = (product: Pick<Product, 'points'>): number => (POINTS ? Math.max(0, Math.round(product.points ?? 0)) : 0)

/** An address kept on file is a few lines of text: a name, a street, a city. Two lines at least. */
export const onFile = (shipTo: string | null | undefined): shipTo is string => !!shipTo && shipTo.split('\n').filter((line) => line.trim()).length >= 2

export type OrderStatus = 'Paid' | 'Points' | 'Pre-order' | 'Ready' | 'Requested' | 'Needs review' | 'Sent' | 'Refunded'

export interface Order {
  id: string
  reference: string
  status: OrderStatus
  productId: string
  productName: string
  option: string
  /** "2/3" for one of a numbered edition. */
  number: string
  points: number
  paid: number
  placed: string
  /** What was entered at checkout as a code or a referral email, as the order keeps it: "Code VIP10, 10% off",
   * or "Referred by ada@example.com, 10% off" (`promoLine`). An order read back from Airtable says which it
   * was and not how much it took off: Orders keeps the one and has no column for the other. */
  promo?: string
}

export interface Address {
  name: string
  line1: string
  line2: string
  city: string
  region: string
  postcode: string
  country: string
}

/** The groups a member is in, as Products → Visible to names them. */
export function groupsOf(member: Seer): string[] {
  const groups: string[] = []
  if (member.roles.includes('Founder')) groups.push('Founders')
  if (member.roles.includes('LP')) groups.push('LPs')
  if (member.roles.includes('Investor')) groups.push('Investors')
  // "Shrug 1" in Members → Funds is the group "Shrug 1 LPs"
  for (const fund of member.funds) groups.push(`${fund} LPs`)
  // (the roles they hold for documents are groups by their own names: Members → Roles)
  for (const role of member.sees ?? []) if (!groups.includes(role)) groups.push(role)
  return groups
}

/** Whether something is ticked for a role this member holds (Members → Roles; Dom, 8 Dec). The words that mean
 * everybody are not roles, and nobody holds them. */
export const namedFor = (member: Pick<Member, 'sees'>, product: Pick<Product, 'visibleTo'>): boolean =>
  !!member.sees?.length && product.visibleTo.some((role) => role !== 'Everyone' && role !== PUBLIC && member.sees!.includes(role))

/** Whether a member is shown a product. One that nobody is ticked for is shown to nobody. */
export function canSee(member: Seer, product: Pick<Product, 'visibleTo'>): boolean {
  if (product.visibleTo.includes('Everyone') || product.visibleTo.includes(PUBLIC)) return true
  const groups = groupsOf(member)
  return product.visibleTo.some((group) => groups.includes(group))
}

/** Whether a member may be handed a product at all: what they can see, and for a document only if they are an LP.
 * "Everyone" on a document means every LP. It was written when everyone was on the list, and anyone can sign
 * in now, so a box ticked in Airtable cannot by itself put an LP update in front of the public. */
// (the Library's documents are the exception, 30 Nov: reading put out for whoever can see it, some of it for
// points, and not an LP's update. They are still kept to whoever they are ticked for.)
// (and one ticked for a role they hold is theirs, LP or not, 8 Dec: `namedFor`)
export const mayHave = (member: Seer, product: Pick<Product, 'visibleTo' | 'kind'> & { group?: string }): boolean =>
  canSee(member, product) && (product.kind !== 'Document' || isLP(member) || forAnyone(product) || product.group === LIBRARY || namedFor(member, product))

/** The groups a product is kept to, for the label on it: nothing where everyone sees it. */
export const keptTo = (product: Pick<Product, 'visibleTo'>): string[] => (product.visibleTo.includes('Everyone') ? [] : product.visibleTo)

type Priced = Pick<Product, 'points' | 'floor' | 'postage'>

/** The price, in cents, before any points and without postage. */
export const priceCents = (product: Pick<Product, 'points'>): number => Math.max(0, Math.round(product.points ?? 0)) * (100 / POINTS_PER_DOLLAR)
/** The floor, in cents: never more than the price. */
export const floorCents = (product: Priced): number => Math.min(priceCents(product), Math.max(0, Math.round((product.floor ?? 0) * 100)))
export const postageCents = (product: Priced): number => Math.max(0, Math.round((product.postage ?? 0) * 100))

/** The most points a member can put towards it: what they have, or what takes the price down to its floor.
 * With points off, none: so nothing is offered on any page, and an order that asks to use some is refused
 * (`fitPoints`, `refusalOf`). */
export const mostPoints = (member: Pick<Member, 'points'>, product: Priced): number =>
  POINTS ? Math.max(0, Math.min(Math.floor(member.points), Math.floor((priceCents(product) - floorCents(product)) / (100 / POINTS_PER_DOLLAR)))) : 0

/** What is left to pay, in cents, with so many points used: the price less the points, and the postage. */
export const dueCents = (product: Priced, points: number): number => priceCents(product) - points * (100 / POINTS_PER_DOLLAR) + postageCents(product)

// ---- A code, or who sent them (Dom, 1 Dec: "Enter code or referral email", at every checkout). One field
// takes either: a code of Shrug's (VIP10), or the email address of whoever sent them, which works as a code
// does (Dom, 2 Dec: "We will add the emails & codes in Airtable"). Either takes a share off the price: the
// thing is then priced at what is left, so every sum above (the points it will take, its floor, what is left
// to pay) is the sum for the thing at that price, on the page and on the server alike. Which codes and which
// addresses there are, and what each takes off, is Shrug's to say (the real store reads them from Airtable,
// Codes: api/_lib/promos.ts; the demo's are samples: shared/sample.ts). An address that is not one of them is
// refused, as a code that is not one is; and nobody's own address is their code. The page is told by the store
// it asks (`promo` in src/backend.ts), and the store reads what was entered again when the order is placed.

/** One of the codes Shrug keeps: a code, or an email address that works as one, and the share of the price it
 * takes off, as a number of percent (10 is 10%). */
export interface CodeListed {
  code: string
  percent: number
}
/** What was entered, once the store has read it: a code, or the address of whoever sent them, and what it takes off. */
export type Promo = { kind: 'code'; code: string; percent: number } | { kind: 'referral'; email: string; percent: number }
/** Why what was entered is not taken: `promo`, it is not one Shrug keeps; `own`, it is their own address. */
export type PromoRefusal = { error: 'promo' | 'own' }
/** What was typed, by its shape alone: an address is a referral, and anything else that could be a code is one. */
export const promoTyped = (typed: string): { kind: 'code'; code: string } | { kind: 'referral'; email: string } | null => {
  const text = typed.trim()
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) && text.length <= 254) return { kind: 'referral', email: text.toLowerCase() }
  return /^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/.test(text) ? { kind: 'code', code: text.toUpperCase() } : null
}
/** What was entered as it goes with an order, and as a row of Codes is found by: the code, or the address. */
export const promoKey = (promo: Promo): string => (promo.kind === 'code' ? promo.code : promo.email)
/** The one of Shrug's codes that was typed, or nothing. Capitals do not matter. One that takes nothing off
 * (no percent above 0) is as if it were not there. */
export const codeListed = <C extends CodeListed>(typed: string, codes: readonly C[]): C | undefined => {
  const read = promoTyped(typed)
  const key = read ? (read.kind === 'code' ? read.code : read.email).toLowerCase() : ''
  return key ? codes.find((listed) => listed.code.trim().toLowerCase() === key && listed.percent > 0) : undefined
}
/** What was entered, read against the codes there are. Null where nothing was entered. `own` is the buyer's
 * own address (a member's, or the one a visitor typed for their receipt): nobody is their own referral, whether
 * or not their address is one of the codes. */
export const promoOf = (typed: string | null | undefined, codes: readonly CodeListed[], own = ''): Promo | PromoRefusal | null => {
  if (!typed?.trim()) return null
  const read = promoTyped(typed)
  if (!read) return { error: 'promo' }
  if (read.kind === 'referral' && read.email === own.trim().toLowerCase()) return { error: 'own' }
  const listed = codeListed(typed, codes)
  if (!listed) return { error: 'promo' }
  const percent = Math.min(100, listed.percent)
  return read.kind === 'code' ? { kind: 'code', code: read.code, percent } : { kind: 'referral', email: read.email, percent }
}
/** Whether a code comes off it: only something bought has a price to take a share off, and a document (an
 * update, a Library book: unlocked with points, not sold) is not one. */
export const takesPromo = (product: Pick<Product, 'kind' | 'status' | 'points'>): boolean => product.kind !== 'Document' && wayOf(product) === 'buy' && priceCents(product) > 0
/** A thing at the price a code, or a referral email, leaves it: so much of its price off, to the nearest
 * point (ten cents), and its floor no more than that. Nothing entered leaves it as it was. */
export const discounted = <P extends Priced>(product: P, promo: Promo | null | undefined): P => {
  if (!promo || !(promo.percent > 0) || !product.points) return product
  const points = Math.max(0, Math.round(product.points * (1 - Math.min(100, promo.percent) / 100)))
  return { ...product, points, floor: product.floor === null ? null : Math.min(product.floor, points / POINTS_PER_DOLLAR) }
}
/** What a code takes off, in cents. */
export const offByCode = (product: Priced, promo: Promo | null | undefined): number => priceCents(product) - priceCents(discounted(product, promo))
/** What it is called where the sums say what it took off: "Code VIP10", "Referred by ada@example.com". */
export const promoName = (promo: Promo): string => (promo.kind === 'code' ? `Code ${promo.code}` : `Referred by ${promo.email}`)
/** What the order keeps of it: "Code VIP10, 10% off", "Referred by ada@example.com, 10% off". */
export const promoLine = (promo: Promo): string => `${promoName(promo)}, ${promo.percent}% off`
/** That line as a receipt's row, on the page and in the email alike: what the row is called, and what it says
 * ("Code": "VIP10, 10% off"; "Referred by": "ada@example.com, 10% off"). */
export const promoRow = (line: string): [name: string, says: string] => [/^Code /.test(line) ? 'Code' : 'Referred by', line.replace(/^(Code|Referred by) /, '')]

/** The least a card payment can be. Under it, the points are eased off until the payment is this much or nothing. */
export const LEAST_PAYMENT = 50

/** The nearest number of points to the one wanted that can really be used: whole, no more than the most,
 * and never leaving a payment too small to take. */
export function fitPoints(member: Pick<Member, 'points'>, product: Priced, wanted: number): number {
  let points = Math.max(0, Math.min(mostPoints(member, product), Math.round(wanted)))
  const due = dueCents(product, points)
  if (due > 0 && due < LEAST_PAYMENT) points = Math.max(0, points - Math.ceil((LEAST_PAYMENT - due) / (100 / POINTS_PER_DOLLAR)))
  return points
}

// ---- More than one of a thing (Niv, 27 Nov: a quantity on books; Dom, 3 Dec, of an art piece in the cart:
// "Quantity should be editable here"). Anything that is bought outright can be had several at once in one order,
// unless it is one of a numbered edition (each of those is its own piece). A book's own page asks how many
// (`sellsMany`); of anything else the cart does, on its line (`ordersMany`).
// So many of a thing are priced as one thing is, with the price and its floor so many times over: every sum
// above is then the sum for the lot, on the page and on the server alike. Books and pieces are posted together, so
// their postage is charged once; a chair is sent on its own, so each chair's shipping is charged, as it would be
// were they ordered one after another. The order says how many in its option ("Quantity: 3"), which is where
// whoever packs it reads what was chosen.

// How many copies of a book of Shrug's can be had at once, and what each costs when more are had (Dom, 2 Dec: "The
// slider that we have inside ArtStore to choose the type of art piece can function as a quantity slider within the
// books app. Max is enterprise, which changes the button to contact us. Max is 20 books." and "Slider can function
// as the quantity within the books app and the price can go down. Max is enterprise (contact us)"). One table, read
// by the store's pages, the demo and the server alike (`times`, below), so that what a page says a lot costs is what
// is charged for it.
// PLACEHOLDER: Dom has given no numbers for the lower prices. Until he does, the steps in COPY_STEPS are the lead's
// stand-ins, to be put to him: from 5 copies each is 5% less, and from 10 copies 10% less. Change them there, and
// only there.

/** At this many copies a book is for a business, and is asked for rather than bought ("Max is enterprise, which
 * changes the button to contact us. Max is 20 books"): the most in one order is one fewer. */
export const ENTERPRISE = 20
/** PLACEHOLDER (above): from how many copies, how much less each copy is, as a share of its price; the smallest
 * count first. A copy's lower price is kept to the store's ten cents (its prices are in points of ten cents). */
export const COPY_STEPS: readonly { from: number; off: number }[] = [
  { from: 5, off: 0.05 },
  { from: 10, off: 0.1 },
]
/** How much less each copy is, at this many copies: a share of its price (none, below the first step). */
export const offFor = (count: number): number => COPY_STEPS.reduce((off, step) => (count >= step.from ? step.off : off), 0)

/** The most of one thing in one order: a book's copies up to one short of a business's order (ENTERPRISE), and the
 * same of anything else. It was 10 until Dom's slider of 2 Dec. */
export const MOST_AT_ONCE = ENTERPRISE - 1
/** Whether an order can be for several of it: whatever is bought outright and is not one of a numbered edition. */
export const ordersMany = (product: Pick<Product, 'status' | 'points' | 'editionOf'>): boolean => wayOf(product) === 'buy' && !product.editionOf
/** Whether its own page asks how many: a book. (Of anything else that can be had in numbers, the cart asks.) */
export const sellsMany = (product: Pick<Product, 'kind' | 'status' | 'points' | 'editionOf'>): boolean => product.kind === 'Book' && ordersMany(product)
/** How many were asked for, made good: a whole number from one to the most, and one of anything not sold in numbers. */
export const countOf = (product: Pick<Product, 'kind' | 'status' | 'points' | 'editionOf'>, asked: unknown): number =>
  ordersMany(product) && typeof asked === 'number' && Number.isInteger(asked) ? Math.max(1, Math.min(MOST_AT_ONCE, asked)) : 1
/** So many of a thing, priced as one thing is: but so many copies of a book, each at its lower price where the
 * count has one (COPY_STEPS, above; a copy's price kept to whole points), and so many chairs each with its own
 * shipping. */
export const times = <P extends Priced & Partial<Pick<Product, 'kind'>>>(product: P, count: number): P => {
  if (count <= 1) return product
  const off = product.kind === 'Book' ? offFor(count) : 0
  const each = off > 0 && product.points !== null ? Math.round(product.points * (1 - off)) : product.points
  return { ...product, points: (each ?? 0) * count, floor: product.floor === null ? null : product.floor * count, ...(product.kind === 'Chair' && product.postage ? { postage: product.postage * count } : {}) }
}
/** What one copy costs, at this many copies, in cents: its price, or its lower price where the count has one. */
export const eachCents = (product: Pick<Product, 'points' | 'kind'>, count: number): number => priceCents({ points: product.kind === 'Book' && offFor(count) > 0 && product.points !== null ? Math.round(product.points * (1 - offFor(count))) : product.points })
/** What an order's option says where there is more than one: what was chosen, and how many. */
export const manyOf = (option: string, count: number): string => (count > 1 ? [option, `Quantity: ${count}`].filter(Boolean).join(', ') : option)

/** How a product is got.
 *   request  no buying: the member asks, and Shrug writes back
 *   reserve  a pre-order with no price yet: a place is kept, and nothing is taken
 *   buy      dollars, less whatever points are used; with enough points, and no floor or postage, nothing to pay */
/** Points awarded for buying something, by what it is: a chair awards 200. (Nothing else awards any yet:
 * a kind is added here when Shrug says what it is worth.) */
export const AWARDS: Partial<Record<Kind, number>> = { Chair: 200 }
/** What buying this awards. Asking for something, or reserving it, awards nothing; and with points off, nothing does. */
export const awardFor = (product: Pick<Product, 'kind' | 'status' | 'points'>): number => (POINTS && wayOf(product) === 'buy' ? (AWARDS[product.kind] ?? 0) : 0)
/** The points a member has spent: on every order of theirs that was not refunded. */
export const spentPoints = (orders: Pick<Order, 'points' | 'status'>[]): number => orders.reduce((sum, order) => sum + (order.status === 'Refunded' ? 0 : Math.max(0, order.points || 0)), 0)
/** Every point a member has been awarded: what they have now, and what they have spent. It is what their card
 * shows, so that the figure on it only ever goes up. */
export const totalPoints = (member: Pick<Member, 'points'>, orders: Pick<Order, 'points' | 'status'>[]): number => member.points + spentPoints(orders)

export type Way = 'request' | 'reserve' | 'buy'

export function wayOf(product: Pick<Product, 'status' | 'points'>): Way {
  if (product.status === 'On request') return 'request'
  if (product.status === 'Pre-order' && !product.points) return 'reserve'
  return 'buy'
}

/** Whether it is posted, so that somewhere to send it is needed. A document is a download, and a request is only a question. */
export function asksAddress(product: Pick<Product, 'kind' | 'status' | 'points' | 'floor' | 'postage' | 'needsAddress'>): boolean {
  if (product.kind === 'Document' || wayOf(product) !== 'buy') return false
  return product.needsAddress || postageCents(product) > 0
}

export const soldOut = (product: Pick<Product, 'left'>): boolean => product.left !== null && product.left <= 0

/** Whether a thing is somebody else's, which Shrug shows and does not sell (a book it likes: Dom, 1 Dec). Either
 * it has somewhere else it is bought, its Link; or it is a book by somebody named, with no price here and no such
 * page (Dom, 3 Dec: "Check for Amazon links - if they don't exist (like for the Virgil one) you can just avoid
 * adding any button"). Either way it has no price here and cannot be ordered here. Only the first has a way out,
 * which is the one thing still asked of `link` itself: whether there is a button to draw. */
// (a book by somebody named that HAS a price is sold as its row says, as it always was: only one with nothing to
// pay and nowhere to go is read this way, which was "free" before, and never meant)
export function notOurs(product: Pick<Product, 'kind' | 'link' | 'by' | 'points'>): boolean {
  return !!product.link || (product.kind === 'Book' && !!product.by && product.points == null)
}

/** Which of an edition the next one sold is: the 3rd of 10 when 8 remain. Empty for anything not numbered. */
export function numberOf(product: Pick<Product, 'editionOf' | 'left'>): string {
  if (!product.editionOf) return ''
  const left = product.left ?? product.editionOf
  return `${Math.max(1, product.editionOf - left + 1)}/${product.editionOf}`
}

/** A document a member already has is theirs to download, not to get again. */
export const has = (orders: Pick<Order, 'productId' | 'status'>[], product: Pick<Product, 'id'>): boolean =>
  orders.some((order) => order.productId === product.id && order.status !== 'Refunded')

/** A document that costs nothing is anyone's who may see it: there is nothing to buy first. */
// (With points off no document costs anything: a price on one was what it took in points to unlock, and a
// document is not sold for dollars. So an update that had a price is its LPs' to read, as any of theirs is.
// A book of the Library with a price is the one exception, and is asked of first: `forMembers`.)
export const free = (product: Pick<Product, 'kind' | 'status' | 'points' | 'floor' | 'postage'>): boolean => product.kind === 'Document' && wayOf(product) === 'buy' && (!POINTS || priceCents(product) + postageCents(product) === 0)

/** Why an order cannot be placed, or null when it can. The page shows these; the server refuses by them. */
export type Refusal = 'hidden' | 'sold-out' | 'points' | 'option' | 'address' | 'already'

/** What is asked for: the points to use, the choice made, and (where nothing is left to pay, so no payment
 * will give one) where to send it. */
export interface Asking {
  option?: string
  points?: number
  address?: Address | null
  /** The address the member has on file, which does as well. */
  shipTo?: string | null
}

export function refusalOf(member: Member, product: Product, orders: Order[], asked: Asking): Refusal | null {
  // (something that is somebody else's is not the store's to sell: `notOurs`)
  if (!mayHave(member, product) || notOurs(product)) return 'hidden'
  const way = wayOf(product)
  // One request, one reservation and one copy of a document each
  if ((way !== 'buy' || product.kind === 'Document') && has(orders, product)) return 'already'
  // (with points off a document that had a price is nothing to order: it is theirs to read or it is not, and
  // the price on its row was never one in dollars. So none is unlocked, and none is paid for)
  if (!POINTS && product.kind === 'Document' && way === 'buy' && priceCents(product) + postageCents(product) > 0) return 'already'
  if (way === 'request') return null
  if (soldOut(product)) return 'sold-out'
  if (product.options.length && !product.options.includes(asked.option ?? '')) return 'option'
  if (way === 'reserve') return null
  const points = asked.points ?? 0
  if (!Number.isInteger(points) || points !== fitPoints(member, product, points)) return 'points'
  // Something to pay: Apple Pay or the card form gives the address, at the payment
  if (dueCents(product, points) === 0 && asksAddress(product) && !complete(asked.address) && !onFile(asked.shipTo)) return 'address'
  return null
}

export const complete = (address: Address | null | undefined): address is Address =>
  !!address && [address.name, address.line1, address.city, address.postcode, address.country].every((part) => typeof part === 'string' && part.trim().length > 0)

/** An address as it is written on a parcel. */
export const written = (address: Address): string =>
  [address.name, address.line1, address.line2, [address.city, address.region, address.postcode].filter(Boolean).join(', '), address.country]
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')

/** Cents as dollars, for showing: $520, or $39.50. */
export const fmtCents = (cents: number) => fmtDollars(cents / 100)
export const fmtPoints = (points: number) => points.toLocaleString('en-US')
export const fmtDollars = (dollars: number) => (Number.isInteger(dollars) ? `$${dollars.toLocaleString('en-US')}` : `$${dollars.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
