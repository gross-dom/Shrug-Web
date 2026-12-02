import { asksAddress, awardFor, countOf, discounted, dueCents, fmtPoints, forVisitor, listingOfViewer, manyOf, mayHave, numberOf, onFile, POINTS, priceFor, promoLine, promoOf, PUBLIC, refusalOf, STARTING_POINTS, takesPromo, times, updateOf, VISITOR, wayOf, type Listing, type Member, type Order, type OrderStatus, type Price, type Promo, type Product, type Update, type Viewer } from '../shared/rules'
import { ART_LINES, ART_SIZE } from '../shared/art'
import { PRIVATE_COLLECTION } from '../shared/collection'
import { NEW_ART } from '../shared/new-art'
import { BOOK_LINES } from '../shared/books'
import { COLOR_LINES, MORE_COLORS } from '../shared/colors'
import { LOVED_LINES } from '../shared/loved'
import { SAMPLE_CODES, SAMPLE_DOMAINS, samplePdf } from '../shared/sample'
import { save, storeBase, type Asked, type Backend, type Failed, type Placed, type Shown, type Who } from './backend'

// A stand-in for the server, for the click-through demo only. It lives in the browser, sends no email, takes
// no money and talks to nothing. It shares the card page's own demo (the same people, the same balance, kept
// in the same place), so points spent here are gone from the card there. The rules it goes by are the
// server's own (shared/rules.ts); only where things are kept is different.

/** The card page's demo keeps who is signed in here (see the stand-in at the foot of card/index.html). */
const CARD = 'shrugdemo.v1'
const STORE = 'shrugdemo.store.v3'

/** One of the people the demo can be viewed as: who they are, in a line, and what the store has of them. With
 * points (shared/rules.ts) the line ends with what they have; with points off it says nothing of them. */
const person = (who: string, member: { name: string; first: string; roles: string[]; tier: string; points: number; number: string; since: number }, funds: string[] = []) => ({ label: POINTS ? `${who}, ${fmtPoints(member.points)} points` : who, member, funds })
export const PEOPLE: Record<string, { label: string; member: { name: string; first: string; roles: string[]; tier: string; points: number; number: string; since: number } | null; funds: string[] }> = {
  founder: person('Founder, silver', { name: 'Sample Member', first: 'Sample', roles: ['Founder'], tier: 'silver', points: 1250, number: '014', since: 2026 }),
  lp: person('LP in Shrug 2 and Shrug 4, gold', { name: 'Sample Member', first: 'Sample', roles: ['LP'], tier: 'gold', points: 8400, number: '003', since: 2021 }, ['Shrug 2', 'Shrug 4']),
  investor: person('Investor, silver', { name: 'Sample Member', first: 'Sample', roles: ['Investor'], tier: 'silver', points: 400, number: '027', since: 2024 }),
  black: person('Investor, black', { name: 'Sample Member', first: 'Sample', roles: ['Investor'], tier: 'black', points: 20000, number: '027', since: 2024 }),
  // Not on the list: a standard member, as the server makes of anyone who signs in. No name until they give one
  standard: person('Standard, not on the list', { name: '', first: '', roles: [], tier: 'standard', points: STARTING_POINTS, number: '', since: 2026 }),
}

/** Things the demo can be made to do, so that every state the store has can be seen. */
export const SCENES: Record<string, string> = {
  normal: 'As it is',
  soldout: 'America Must Win sold out',
  kept: 'America Must Win kept to Shrug 2 LPs',
  empty: 'Nothing in the store',
  down: 'The store does not answer',
  declined: 'A payment that fails',
  lastgone: 'The last one goes as you buy',
  offline: 'No connection as you buy',
}

const item = (id: string, name: string, more: Partial<Product>): Product => ({
  id, name, kind: 'Other', status: 'Available', visibleTo: ['Everyone'], points: null, floor: null, postage: null, description: '', picture: null, pictures: [], hasFile: false, options: [], editionOf: null, left: null, limited: false, needsAddress: false, place: 0, ...more,
})

/** Where each product's one line goes, until Shrug has written them (Products → Description in Airtable). */
const LINE = 'A one-line write-up goes here.'

/** A chair, in one color: a product each (Workspace, Matte Leather), as the store has them. Its write-up is the
 * color's own line (COLOR_LINES, store/shared/colors.ts: every color has one), and never the stand-in the
 * books and the art have. Its prices are Dom's of 1 Dec: Matte Leather is $1,200 to someone who is not logged
 * in and $1,000 to a member, every other color $1,300 and $1,100, and points take none of them under $500.
 * The postage is the sample the demo has always had. */
const chair = (id: string, color: string, dollars: number, msrp: number, more: Partial<Product> = {}) =>
  item(id, `Workspace, ${color}`, { kind: 'Chair', points: dollars * 10, msrp, floor: 500, postage: 70, needsAddress: true, description: COLOR_LINES[id.replace(/^chair-/, '')] ?? '', ...more })
/** A book: posted for $5. */
// (its line is Shrug's own, where it has written one: shared/books.ts, Dom, 1 Dec)
const book = (id: string, name: string, dollars: number, more: Partial<Product> = {}) => item(id, name, { kind: 'Book', points: dollars * 10, postage: 5, needsAddress: true, description: BOOK_LINES[name.toLowerCase()] ?? LINE, ...more })
// Books that are not Shrug's (Dom, 1 Dec: "we want to link out to Amazon links for a handful of the books that
// we've shot that we love… We should prioritise ours at the top, but also share theirs"). Each is a book on
// the shelf after Shrug's own, with who it is by and where it is bought, and no price here: its page has
// "Purchase on Amazon" where a book of Shrug's has its button. The thirteen are the ones Shrug photographed
// (their names are read from the covers in Dom's folder of 1 Dec; a picture is named for its book in
// src/pictures.ts). The way to each is its own page on Amazon, by the number Amazon gives the book
// (amazon.com/dp/…: read off each book's page on 1 Dec, the page its line in shared/loved.ts is from). A book
// with no number yet has a search of Amazon's books for its title and who it is by in its place, which is
// honest about where it leads.
const amazon = (title: string, by: string, dp?: string) => (dp ? `https://www.amazon.com/dp/${dp}` : `https://www.amazon.com/s?k=${encodeURIComponent(`${title} ${by}`)}&i=stripbooks`)
// (what its page says of it under who it is by is its line in shared/loved.ts: Dom, 1 Dec, "use the short
// description of the book found on Amazon". One with no line there has none)
const loved = (id: string, name: string, by: string, dp?: string): Product => item(`loved-${id}`, name, { kind: 'Book', by, link: amazon(name, by, dp), description: LOVED_LINES[id] ?? '' })
const LOVED: Product[] = [
  loved('zero-to-one', 'Zero to One', 'Peter Thiel with Blake Masters', '0804139296'),
  loved('the-almanack-of-naval-ravikant', 'The Almanack of Naval Ravikant', 'Eric Jorgenson', '1544514212'),
  loved('the-anthology-of-balaji', 'The Anthology of Balaji', 'Eric Jorgenson', '1544542917'),
  loved('read-write-own', 'Read Write Own', 'Chris Dixon', '0593731387'),
  loved('the-messy-middle', 'The Messy Middle', 'Scott Belsky', '0735218072'),
  loved('secrets-of-sand-hill-road', 'Secrets of Sand Hill Road', 'Scott Kupor', '059308358X'),
  loved('measure-what-matters', 'Measure What Matters', 'John Doerr', '0525536221'),
  loved('the-beginning-of-infinity', 'The Beginning of Infinity', 'David Deutsch', '0143121359'),
  loved('the-everything-store', 'The Everything Store', 'Brad Stone', '0316219266'),
  loved('who-is-michael-ovitz', 'Who Is Michael Ovitz?', 'Michael Ovitz', '1591845548'),
  loved('runnin-down-a-dream', 'Runnin’ Down a Dream', 'Bill Gurley', '0593799666'),
  loved('life-at-the-speed-of-play', 'Life at the Speed of Play', 'Mark Pincus', '0063352575'),
  loved('incorruptible', 'Incorruptible', 'Eric Ries', 'B0FWZZBPZB'),
]

/** The pieces, by the names Shrug gives them (Dom, 26 Nov; the sixth, 1 Dec: "Call it An Extraordinary Life"). One with no name here would go by its number. */
const SIX = 6
/** …and after them the new pieces, in their order (shared/new-art.ts). */
const PIECES = ['America Must Win', 'Becoming Steve Jobs', 'Outatime', 'Return of the Jedi', 'Tesla Flying', 'An Extraordinary Life', ...Object.values(NEW_ART)]
/** What a piece costs each way it is sold, in dollars: the one place the two prices are kept. On acrylic it is
 * $150. Museum, the framed one, is $340 (Dom, 1 Dec: "Museum costs $340"; it was $220 from 30 Nov until then).
 * The slider on a piece's page runs from $0 to $500 and has Museum at its end whatever it costs (shared/slide.ts),
 * so a price changed here is all that changes. */
const ART_DOLLARS = { Acrylic: 150, Museum: 340 } as const
/** How long a way takes to be sent, where it is made once it is bought: Museum ships in two to three weeks
 * (Dom, 1 Dec, late: "We need to add 'Ships in 2-3 weeks' on all Museum products, where it currently says
 * Available now"). Acrylic is available now. Written with the dash Read's pre-orders have (words.ts, SHIPS_IN). */
const ART_SHIPS: Partial<Record<keyof typeof ART_DOLLARS, string>> = { Museum: '2–3 weeks' }
/** One of the six art pieces, the two ways it is sold, each a product (Dom, 30 Nov): on acrylic, and framed,
 * which is called Museum (Dom, 1 Dec, evening; it is still `art-N-framed`). Neither is numbered or counted down
 * ("Remove 50 of 50 left from ArtStore completely"), and nothing is charged to send one ("Remove shipping from
 * Art pieces"): it is still posted, so an address is asked for. What each is made of is the way it is sold,
 * and each is 11 by 17 inches (Dom, 1 Dec). */
// (The pieces that came after the six, shared/new-art.ts, are sold the same two ways at the same prices, which is
// the lead's reading, to be confirmed with Dom: he named neither. They have no line, "no descriptions", and no
// size is said of them: nothing has said how large they are)
const art = (n: number): Product[] => {
  const name = PIECES[n - 1] ?? `Art No. ${n}`
  const first = n <= SIX
  // (its line says what is in it, and its size is every piece's: Dom, 1 Dec, shared/art.ts. Its line is not on
  // its page in Own any more, "Replace size for description": the phone's own page and 2002's still say it)
  // (the one piece in the .VIP Private Collection, shared/collection.ts, is kept there and not sold)
  const kept = name === PRIVATE_COLLECTION.piece ? { collection: PRIVATE_COLLECTION.name } : {}
  const one = (id: string, finish: keyof typeof ART_DOLLARS) => item(id, `${name}, ${finish}`, { kind: 'Art', points: ART_DOLLARS[finish] * 10, needsAddress: true, description: first ? (ART_LINES[name.toLowerCase()] ?? '') : '', material: finish, ...(first ? { size: ART_SIZE } : {}), shipsIn: ART_SHIPS[finish] ?? null, ...kept })
  return [one(`art-${n}`, 'Acrylic'), one(`art-${n}-framed`, 'Museum')]
}

/** Everything that is sold, as Shrug has it: four books (Books), six art pieces, each two ways (ArtStore), and the chair in
 * each color (Workspace). The photographs are found by name (pictures.ts). The books' prices here are
 * samples: Shrug's own are in Airtable. */
const SHELVES: Product[] = [
  book('chromatic', 'Chromatic', 40),
  // (the two pre-orders are sent in two to three weeks, Dom's word of 26 Nov: neither has a day named, as
  // none has in Shrug's catalogue yet. Where one is, Products → Ships on, the day is what is said)
  book('build-the-future', 'Build the Future', 45, { status: 'Pre-order' }),
  // (What is Shrug? was the third of them until Dom took it out of the Book Store on 1 Dec)
  book('in-plain-sight', 'In Plain Sight', 55, { status: 'Pre-order' }),
  book('catalog', 'WS Catalog', 100),
  // (after Shrug's own: the books it likes, which are bought on Amazon)
  ...LOVED,
  ...PIECES.map((_, n) => n + 1).flatMap(art),
  chair('chair-matte-black', 'Matte Leather', 1000, 1200),
  chair('chair-scuderia-red', 'Scuderia Red', 1100, 1300),
  chair('chair-solar-orange', 'Solar Orange', 1100, 1300),
  chair('chair-alexandrite', 'Alexandrite', 1100, 1300),
  chair('chair-illusion-blue', 'Illusion Blue', 1100, 1300),
  chair('chair-supersonic', 'Supersonic', 1100, 1300),
  chair('chair-pearl-lavender', 'Pearl Lavender', 1100, 1300),
  chair('chair-mantis-green', 'Mantis Green', 1100, 1300),
  // The sixteen more colors (shared/colors.ts): each made to order, at a painted chair's price
  ...MORE_COLORS.map((color) => chair(`chair-${color.id}`, color.name, 1100, 1300)),
].map((product, place) => ({ ...product, place }))

/** A document: free to whoever it is for, unless it is given a price in points (Products → Points on its row). */
const paper = (id: string, name: string, more: Partial<Product>): Product => item(id, name, { kind: 'Document', points: 0, hasFile: true, group: 'Funds', ...more })
/** An update written for the LPs of one fund: theirs to read, named to everyone else, and another fund's LPs may ask for it. */
const ofFund = (n: number) => paper(`update-${n}`, `Update ${n}`, { visibleTo: [`Shrug ${n} LPs`], listed: true })
// The updates (Dom, 30 Nov: "there are Shrug Capital Update 1, 2, 3, 4 and a general, non-specific Shrug
// Capital Update"): the general one, which is anyone's to read, logged in or not, and first; and one for the
// LPs of each of the four funds (Update 4 was for everyone until 1 Dec). They are the same five, by the same
// names, as the desk's own demo has in its Updates folder (src/os/account.ts, DEMO_UPDATES), and who is shown
// what is the same rule's answer in both (shared/rules.ts, updateOf).
const PAPERS: Product[] = [
  paper('update-capital', 'Shrug Capital Update', { visibleTo: [PUBLIC], listed: true }),
  ofFund(1),
  ofFund(2),
  ofFund(3),
  ofFund(4),
  // The Library's books that cost points to open (Dom, 30 Nov: "Some digital books / PDFs are 5,10,20 points"):
  // each is a document in the group Library, by the name its book has in the reader, with what it costs in
  // its Points. These are samples, as the reader's books still are: which book costs what is Shrug's to say.
  // (Frequently Asked has no row, and is free.)
  // (With points off, Dom, 1 Dec, a book with a price here is one for someone logged in, and nothing is paid
  // for it: shared/rules.ts, `forMembers`. So these two are the Library's two books for members.)
  paper('read-in-their-words', 'In Their Words', { group: 'Library', points: 10 }),
  paper('read-the-portfolio', 'The Portfolio', { group: 'Library', points: 20 }),
].map((product, place) => ({ ...product, place: 100 + place }))

interface CardState {
  pick: string
  /** `email` and `phone`: for an account a visitor's payment made, which has an address and, once they give it, a number. */
  session: { member: NonNullable<(typeof PEOPLE)[string]['member']> | null; seen: number | null; emails?: boolean; reason?: string; email?: string; phone?: string } | null
}
interface StoreState {
  /** `who`: the account an order is: its email (or, on the store's own site, where the demo has no emails, whoever it is viewed as). */
  orders: (Order & { who: string })[]
  left: Record<string, number>
  /** The address each account has on file. */
  shipTos: Record<string, string>
  scene: string
}

const read = <T,>(key: string, otherwise: T): T => {
  try {
    return (JSON.parse(window.localStorage.getItem(key) ?? 'null') as T) ?? otherwise
  } catch {
    return otherwise
  }
}
const write = (key: string, value: unknown) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // No storage (a private window): the demo forgets between pages, and that is all
  }
}

const card = () => read<CardState>(CARD, { pick: 'founder', session: null })

// ---- The demo's stand-in for Stripe's checkout page (Dom, 2 Dec: "pop open a Stripe checkout page"). The demo
// has no server and no Stripe: "Pay with card" opens the store's own page in their place (stripe.tsx), which is
// told what is being paid for by the session kept here, places the demo's order with what it was given, and
// keeps that order with the session, for the page that opened it to be handed (`paid`).
const CHECKOUTS = 'shrugdemo.checkout.v1'
/** A session on the stand-in's page: what was asked, what it is and what it comes to, whether it is posted, the
 * member's email and name it begins with (none for a visitor), how the page is drawn, and once it is paid, the order. */
export interface StandIn {
  asked: Asked
  what: string
  cents: number
  ships: boolean
  email: string
  name: string
  look: 'dark' | 'light'
  /** What is bought, as the page that opened the window drew it: its small picture, its name, which one it is. */
  shown?: Shown
  done?: Placed | Failed
}
/** A session on the stand-in's page, as it is kept. */
export const standIn = (session: string): StandIn | null => read<Record<string, StandIn>>(CHECKOUTS, {})[session] ?? null
/** Pays a session on the stand-in's page: the demo's order is placed with what that page was given (the email, and
 * where it goes and whose name it is under, for a thing that is posted), and kept with the session. */
export async function payStandIn(session: string, given: { email: string; name: string; shipTo: string }): Promise<Placed | Failed> {
  const was = standIn(session)
  if (!was) return { error: 'unknown' }
  if (was.done && 'ok' in was.done) return was.done
  const placed = await demo.paid('demo', { ...was.asked, email: given.email, name: given.name, ...(given.shipTo ? { shipTo: given.shipTo } : {}) })
  // (one that did not go through is said on that page, and nothing is kept: it can be tried again there)
  if ('error' in placed) return placed
  const done: Placed = { ...placed, ...(given.shipTo ? { shipTo: given.shipTo } : {}) }
  const all = read<Record<string, StandIn>>(CHECKOUTS, {})
  if (all[session]) all[session]!.done = done
  write(CHECKOUTS, all)
  return done
}
/** An order of a framed piece kept in this browser from before it was called Museum (1 Dec, evening) goes by
 * its name now: "Outatime, Framed Wood" is "Outatime, Museum", in My VIP as on its page. */
const named = <O extends { productId: string; productName: string }>(order: O): O => (/^art-\d+-framed$/.test(order.productId) ? { ...order, productName: order.productName.replace(/,\s*Framed(?:\s+Wood)?\s*$/i, ', Museum') } : order)
const kept = (): StoreState => {
  const state = { orders: [], left: {}, shipTos: {}, scene: 'normal', ...read<Partial<StoreState>>(STORE, {}) }
  return { ...state, orders: state.orders.map(named) }
}
/** Which account is asking: an order and an address are that account's, and nobody else's who has used this browser. */
const accountOf = (state: CardState) => (state.session?.email ?? state.pick).toLowerCase()
const lag = (ms: number) => new Promise((done) => setTimeout(done, ms))

function now(): { state: CardState; member: Member | null } {
  const state = card()
  const who = state.session?.member
  const member = who ? { id: state.pick, name: who.name, first: who.first, roles: who.roles, funds: PEOPLE[state.pick]?.funds ?? [], tier: who.tier, points: who.points } : null
  return { state, member }
}

function shelves(store: StoreState): Product[] {
  if (store.scene === 'empty') return []
  return SHELVES.map((product) => ({
    ...product,
    // (the piece that can be shown sold out is so both ways; nothing else of the art is counted)
    left: /^art-1(-|$)/.test(product.id) && store.scene === 'soldout' ? 0 : product.left === null ? null : (store.left[product.id] ?? product.left),
    visibleTo: /^art-1(-|$)/.test(product.id) && store.scene === 'kept' ? ['Shrug 2 LPs'] : product.visibleTo,
  }))
}
const papers = (store: StoreState) => (store.scene === 'empty' ? [] : PAPERS)
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const reference = () => 'SV-' + Array.from({ length: 6 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('')

// What the demo's store takes under "Enter code or referral email" (Dom, 1 Dec) is a sample (shared/sample.ts:
// the code VIP10, and one address that works as a code, friend@example.com, each for 10% off), so that each
// can be entered and seen to work. Any other code, and any other address, is refused (Dom, 2 Dec: "We will add
// the emails & codes in Airtable", which is where the real store reads them: api/_lib/promos.ts).
/** What was entered, read as the store reads it (shared/rules.ts): a code or an address it knows and what it
 * takes off; why it is not taken; or nothing, where nothing was entered. `own` is the buyer's own address. */
const entered = (typed: string | undefined, own: string): Promo | Failed | null => promoOf(typed, SAMPLE_CODES, own)

/** `visiting`: it was bought by someone who was not logged in (their payment has just made their account), so it
 * is at the price for someone who is not: its MSRP, where it has one. */
function place(asked: Asked, paying: boolean, visiting = false): Placed | Failed {
  const { state, member } = now()
  if (!member || !state.session?.member) return { error: 'anon' }
  const store = kept()
  if (store.scene === 'offline') return { error: 'offline' }
  const me = accountOf(state)
  const mine = store.orders.filter((order) => order.who === me)
  // Apple Pay gives the address saved in it, where the account has none on file: the real store keeps that
  // one (api/_lib/orders.ts). The demo has no Apple Pay to ask, so it keeps a stand-in under their own name
  const fromWallet = asked.wallet && !(asked.shipTo ?? '').trim() && !store.shipTos[me] ? `${member.name.trim() || 'Your name'}\n1 Example St\nSan Francisco, CA 94110` : ''
  const typed = (asked.shipTo ?? '').trim() || fromWallet
  // A code or a referral email entered at checkout, read again here: one that is not Shrug's refuses the order
  const read = entered(asked.promo, state.session.email ?? '')
  if (read && 'error' in read) return read
  const promo = read
  const ask = (product: Product, status: OrderStatus, points: number, cents: number, takes: boolean, count = 1): Placed => {
    const order = { id: `demo-${Date.now()}`, reference: reference(), status, productId: product.id, productName: product.name, option: manyOf(asked.option ?? '', count), number: takes ? numberOf(product) : '', points, paid: cents / 100, placed: new Date().toISOString(), who: me, ...(promo && takesPromo(product) ? { promo: promoLine(promo) } : {}) }
    store.orders.unshift(order)
    if (takes && product.left !== null) store.left[product.id] = product.left - 1
    if (onFile(typed)) store.shipTos[me] = typed
    write(STORE, store)
    // What buying it awards (shared/rules.ts) is added with the order
    const awarded = takes ? awardFor(product) : 0
    state.session!.member!.points += awarded - points
    // Spent points are no news to the card: its "since you last looked" is for points that arrive, as the
    // ones this order awards do
    state.session!.seen = state.session!.member!.points - awarded
    write(CARD, state)
    return { ok: true, order, points: state.session!.member!.points, awarded }
  }
  // An update that is listed to them and written for others: asked for
  const doc = papers(store).find((p) => p.id === asked.product)
  if (doc) {
    const state = updateOf(member, doc, mine)?.state
    if (state === 'request') return ask(doc, 'Requested', 0, 0, false)
    // Theirs to unlock: the points it costs are taken, and it is open to them from then on
    if (state === 'locked') return refusalOf(member, doc, mine, { points: asked.points ?? 0 }) || dueCents(doc, asked.points ?? 0) > 0 ? { error: 'points' } : ask(doc, 'Points', asked.points ?? 0, 0, false)
    return { error: 'already' }
  }
  const stocked = shelves(store).find((p) => p.id === asked.product && mayHave(member, p))
  if (!stocked) return { error: 'hidden' }
  const product = visiting ? forVisitor(stocked) : stocked
  if (store.scene === 'lastgone') return { error: 'sold-out' }
  // (so many of it, for a book: priced as the lot, as the real store prices it)
  // (and at the price a code or a referral email leaves it, where one was entered: only something bought has a
  // price to take it off)
  const count = countOf(product, asked.count)
  const lot = discounted(times(product, count), takesPromo(product) ? promo : null)
  const refusal = refusalOf(member, lot, mine, { ...asked, shipTo: onFile(typed) ? typed : store.shipTos[me] })
  if (refusal) return { error: refusal }
  const way = wayOf(product)
  const points = way === 'buy' ? (asked.points ?? 0) : 0
  const due = way === 'buy' ? dueCents(lot, points) : 0
  if (due > 0 && !paying) return { error: 'pay' }
  if (due > 0 && store.scene === 'declined') return { error: 'unpaid' }
  const status: OrderStatus = way === 'request' ? 'Requested' : way === 'reserve' || product.status === 'Pre-order' ? 'Pre-order' : due > 0 ? 'Paid' : 'Points'
  return ask(product, status, points, due, way === 'buy', count)
}

/** What each thing costs whoever is looking, by the store's one rule for it (shared/rules.ts, `priceFor`), and
 * the listed domain their address is at: said with the store's answer, for My VIP to draw by (Dom, 1 Dec:
 * "Special pricing that's attached to the domain"). The rule is asked of each thing as the store keeps it, so
 * an address at a listed domain is told what its domain brings before it has logged in. The domains are the
 * demo's samples (shared/sample.ts), none of which has a share of its own. Nothing here changes what is sent
 * as `products`, which is what checkout charges by. */
const pricedFor = (viewer: Viewer, stocked: Product[]): { prices: Record<string, Price>; listing: Listing | null } => ({
  prices: Object.fromEntries(stocked.map((product) => [product.id, priceFor(product, viewer, SAMPLE_DOMAINS)])),
  listing: listingOfViewer(viewer, SAMPLE_DOMAINS),
})

export const demo: Backend = {
  async store(given, visiting) {
    await lag(350)
    const { state, member } = now()
    const store = kept()
    if (store.scene === 'down') return { error: 'server' }
    // Nobody signed in (or the card's "not on the list", which the demo has no account for): a visitor
    // (and sent a chair without its figures, as the server sends it: its price is for someone logged in)
    // (and told the updates anyone is shown, as the server tells them, api/store.ts: the one that is for
    // everyone, to read, and the ones for a fund's LPs by name, closed; and what the Library's books cost)
    // (an address they gave My VIP, and have not proved, changes nothing here but what each thing is said to
    // cost them: `pricedFor`)
    // (and so for someone signed in who asks as a visitor would: My VIP's view of the store as another address)
    if (!state.session || !member || visiting) {
      const shown = shelves(store).filter((p) => mayHave(VISITOR, p))
      const typed = (given ?? '').trim().toLowerCase()
      return { status: 'visitor', products: shown.map(forVisitor), updates: papers(store).map((p) => updateOf(VISITOR, p, [])).filter((u): u is Update => !!u), stripeKey: '', promos: true, ...pricedFor(typed ? { is: 'given', email: typed } : { is: 'visitor' }, shown) }
    }
    const me = accountOf(state)
    const orders = store.orders.filter((order) => order.who === me)
    const who: Who = { ...member, number: state.session.member?.number ?? '', since: state.session.member?.since ?? null, reason: state.session.reason ?? null, emails: state.session.emails !== false, email: state.session.email ?? 'sample@example.com', shipTo: store.shipTos[me] ?? '' }
    const shown = shelves(store).filter((p) => mayHave(member, p))
    return {
      status: 'member',
      member: who,
      products: shown,
      updates: papers(store).map((p) => updateOf(member, p, orders)).filter((u): u is Update => !!u),
      orders,
      stripeKey: '',
      promos: true,
      // (the store's own site has no address for whoever it is viewed as: they are a member at no domain)
      ...pricedFor({ is: 'member', email: state.session.email ?? '', roles: member.roles }, shown),
    }
  },
  async promo(typed) {
    await lag(350)
    const read = entered(typed, card().session?.email ?? '')
    if (!read) return { error: 'promo' }
    return 'error' in read ? read : { ok: true, promo: read }
  },
  async order(asked) {
    await lag(600)
    return place(asked, false)
  },
  async pay(asked) {
    await lag(300)
    const { member } = now()
    const stocked = shelves(kept()).find((p) => p.id === asked.product && mayHave(member ?? VISITOR, p))
    if (!stocked) return { error: 'hidden' }
    // (a visitor pays the price for someone who is not logged in, and cannot pay for what they are not shown
    // the price of: api/pay.ts refuses the same)
    const product = member ? stocked : forVisitor(stocked)
    if (product.priceHidden) return { error: 'anon' }
    const promo = entered(asked.promo, card().session?.email ?? asked.email ?? '')
    if (promo && 'error' in promo) return promo
    return { ok: true, demo: true, cents: dueCents(discounted(times(product, countOf(product, asked.count)), takesPromo(product) ? promo : null), member ? (asked.points ?? 0) : 0) }
  },
  async checkout(asked, look, shown) {
    // (what it costs is worked out as a payment's is, and refused as one is: a code it does not know, a thing
    // they may not see)
    const started = await demo.pay(asked)
    if ('error' in started) return started
    const { member, state } = now()
    const product = shelves(kept()).find((p) => p.id === asked.product)!
    const session = `cs_demo_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
    const all = read<Record<string, StandIn>>(CHECKOUTS, {})
    all[session] = { asked, what: product.name + (asked.option ? `, ${asked.option.replace(/\s#[0-9a-f]{3,8}$/i, '')}` : '') + ((asked.count ?? 1) > 1 ? ` × ${asked.count}` : ''), cents: started.cents, ships: asksAddress(product), email: member ? (state.session?.email ?? '') : (asked.email ?? ''), name: member?.name || (asked.name ?? ''), look, shown }
    write(CHECKOUTS, all)
    return { ok: true, url: `${storeBase()}?checkout=${session}&look=${look}`, session, cents: started.cents }
  },
  async paid(payment, asked) {
    // A session on the demo's stand-in for Stripe's page: the order it placed there, once it has (stripe.tsx)
    if (payment.startsWith('cs_demo_')) {
      await lag(200)
      return read<Record<string, StandIn>>(CHECKOUTS, {})[payment]?.done ?? { error: 'unpaid' }
    }
    await lag(900)
    const state = card()
    if (state.session?.member) return place(asked, true)
    // A visitor: the payment makes their account, a standard one, from the email they paid with, and they are
    // signed in to it (api/order.ts does the same). The order is then that account's
    const email = (asked.email ?? '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'email' }
    if (kept().scene === 'declined') return { error: 'unpaid' }
    // (under the name they gave at checkout, which is the name on their card)
    const name = (asked.name ?? '').trim().slice(0, 80)
    write(CARD, { ...state, pick: 'standard', session: { member: { ...PEOPLE.standard!.member!, name, first: name.split(/\s+/)[0] ?? '' }, seen: null, emails: true, email } })
    const placed = place({ ...asked, points: 0 }, true, true)
    if ('error' in placed) {
      write(CARD, state)
      return placed
    }
    return { ...placed, account: 'new', email }
  },
  async phone(phone, code) {
    await lag(500)
    const state = card()
    if (!state.session?.member) return { error: 'anon' }
    const digits = phone.replace(/\D/g, '')
    if (digits.length < 8) return { error: 'phone' }
    if (!code) return { ok: true, phone }
    if (code === '000000') return { error: 'wrong' }
    write(CARD, { ...state, session: { ...state.session, phone } })
    return { ok: true }
  },
  async address(shipTo) {
    await lag(300)
    if (!onFile(shipTo)) return { error: 'address' }
    const tidy = shipTo.split('\n').map((line) => line.trim()).filter(Boolean).join('\n')
    const store = kept()
    store.shipTos[accountOf(card())] = tidy
    write(STORE, store)
    return { ok: true, shipTo: tidy }
  },
  async emails(on) {
    await lag(250)
    const state = card()
    if (state.session) write(CARD, { ...state, session: { ...state.session, emails: on } })
    return { ok: true, emails: on }
  },
  async view(update) {
    await lag(300)
    return URL.createObjectURL(new Blob([samplePdf(update.name)], { type: 'application/pdf' }))
  },
  async download(update) {
    await lag(300)
    save(new Blob([samplePdf(update.name)], { type: 'application/pdf' }), `${update.name}.pdf`)
    return true
  },
  async signout() {
    const state = card()
    state.session = null
    write(CARD, state)
  },
}

// ---- What the demo's own controls do

export const demoPick = () => card().pick
export const demoScene = () => kept().scene
export const demoSetScene = (scene: string) => write(STORE, { ...kept(), scene })
/** Puts one of the sample people in the pack, already opened: the store is theirs at once. */
export function demoSignIn(pick: string) {
  const person = PEOPLE[pick]
  if (!person?.member) return
  write(CARD, { ...card(), pick, session: { member: { ...person.member }, seen: person.member.points, emails: true } })
}
export function demoAddPoints(points: number) {
  const state = card()
  if (!state.session?.member) return
  state.session.member.points += points
  state.session.seen = state.session.member.points
  state.session.reason = 'the demo'
  write(CARD, state)
}
/** Everything as it began: the shelves full, nothing ordered, no address. */
export const demoReset = () => write(STORE, { orders: [], left: {}, shipTos: {}, scene: 'normal' })
