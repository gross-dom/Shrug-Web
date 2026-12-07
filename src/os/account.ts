import { PUBLIC, STARTING_POINTS, endOf, listedByDomain, phoneOf, updateOf, type Needs, type Picture, type Product, type Update, type Via } from '../../store/shared/rules'
import { samplePdf } from '../../store/shared/sample'
import type { EditableDoc } from '../../store/shared/documents'
import { anyFace } from '../../store/shared/faces'
import { accountAt } from '../../store/shared/dashboard'
import type { Level } from '../../store/shared/events'
import { folderOf, lineIn, MOST, wordsIn, type DataroomDesk } from '../../store/shared/dataroom'
import { demoPeople, demoPerson, writeDemoPeople } from './demo-dataroom'
import { withDocEdits } from './demo-documents'
import { demoDomains } from './demo-domains'
import { beginAgain, DATAROOM } from './room'
import { createStore } from './store'
import { levelIs, track } from './track'

// Who is logged in on the desktop, and what is theirs. It is the store's own system (store/): the same
// members, the same way in, and the same rule for who sees what (Products → Visible to in Airtable, against a
// member's Role and Funds). The desktop asks that server, at /api on its own address (vercel.json sends those
// requests on to it), so the answer here and the answer in the store are always the same one.
//
// Logging in, as the server has it (store/README.md, "Signing in"): an email first, and the answer says what
// comes next. An address with a number on file is texted six digits there. Every other address (one nobody
// has, one on the list, one at a listed domain, an account with no number) is sent six digits to its inbox,
// which proves it is theirs (Dom, 1 Dec: "We should still verify their email to prove that they are the person
// that owns that email"). That alone logs nobody in: a first log-in is finished by a phone number, which is
// texted six digits, and it is those that make the account (or give the account that was waiting its number)
// and log them in (Dom, 1 Dec: "I was still considered logged in even though my phone number was registered
// with another account"). A number belongs to one account: one that another account has is refused, and
// nobody is logged in. The first time, a display name is asked for, and the account is given one of Shrug's
// faces for its picture, by chance (Dom, 1 Dec: nobody chooses one as they sign up).
//
// Until that server is live the desktop is built as a demo (anything but VITE_ACCOUNT=live): a stand-in
// here in the browser answers instead, by the same rules. It sends nothing. Any six digits are right and
// 000000 is wrong, for an inbox and for a text alike; an address that begins "lp" is on the list (an LP in
// Shrug 2 and Shrug 4); so is one at a domain the demo has listed (store/shared/sample.ts: on the list, in
// no fund); any other is not. What it knows is kept in this browser, so someone who has logged in is known
// the next time.
//
// So there are four levels of access, and the demo has an address for each (docs/access.md sets out what each
// may open): a visitor, with nobody logged in; a member, which any new address is; someone on Shrug's list,
// which an address at a listed domain is; and an LP, who is on the list and in a fund or two.

const LIVE = import.meta.env.VITE_ACCOUNT === 'live'
export const ACCOUNT_DEMO = !LIVE

/** A document in the Updates folder, as the LP who is logged in is shown it (store/shared/rules.ts, `Update`):
 *   open       theirs to read: it opens in Preview
 *   locked     theirs, at a price in points: the VIP Store is where it is unlocked
 *   request    written for the LPs of another fund: they may ask for it
 *   requested  they have asked
 *   soon       listed, with no file yet
 *   closed     written for a fund's LPs, and shown by name to someone who is not an LP: not theirs to read or ask for */
export interface Doc {
  id: string
  name: string
  /** The heading it is under: Funds, SPVs. */
  group: string
  /** Who it was written for, as its second line has it ("Shrug 4 LPs", "All LPs") and as its tag does ("Shrug 4", "All"). */
  forWhom: string
  tag: string
  /** When it was added, as a date and time; or, in words, when one still to come is expected ("December"). Empty where neither is known. */
  date: string
  state: Update['state']
  /** What it costs to unlock, in points, where it is locked. */
  points: number
  /** It may be saved as well as read. Shrug can switch that off for a document. */
  download: boolean
}

export interface Member {
  first: string
  name: string
  email: string
  points: number
  /** Founder, LP, Investor: any of them, or none for a standard member. */
  roles: string[]
  /** The Shrug funds they are an LP in. */
  funds: string[]
  picture: Picture | null
  /** What their account still lacks: a number to log in with, a name and picture of their own. */
  needs: Needs
  /** How they got in this time. Someone who has just proved their email may add or change a number. */
  via: Via
  docs: Doc[]
  /** On the real site: one of Shrug's team who is an Owner, as the server says (`isOwner`). */
  owner?: boolean
  /** On the real site: the apps that are not there for them, as the server says (os/settings.ts). */
  hidden?: string[]
  /** On the real site: the apps Shrug's team has moved out of Apps or into it, as the server says (os/settings.ts). */
  place?: Record<string, string>
  /** In the dataroom (os/room.ts): what is theirs alone, which is the folder the team has made for them, or none. */
  dataroom?: DataroomDesk
  /** In the demo's dataroom: the apps the team has left off their desk. (The real site's server says them with
   * the rest of what is not there for them, in `hidden`.) */
  off?: string[]
}

/** An address that has been proved to be theirs, by six digits from its inbox or by a personal link, and is not
 * logged in yet: a first log-in is finished by a number (Dom, 1 Dec). It lasts fifteen minutes. */
export interface Proved {
  email: string
  by: 'inbox' | 'link'
}

/** (`docs` on nobody logged in: what anyone is shown of the Updates folder. One update may be for everyone.
 * `proved`: this browser has proved an address and not yet given the number that finishes its log-in.) */
/** (`requested`, in the dataroom: the address this browser has proved has asked for access, and is waiting.) */
export type Account = { status: 'checking' | 'down' } | { status: 'anon'; docs?: Doc[]; proved?: Proved; hidden?: string[]; place?: Record<string, string>; requested?: boolean } | ({ status: 'member' } & Member)

/** The Updates folder's documents as someone is shown them: their own, or, logged out, what anyone is. */
export const docsOf = (who: Account): Doc[] => (who.status === 'member' ? who.docs : who.status === 'anon' ? (who.docs ?? []) : [])

export const account = createStore<Account>({ status: 'checking' })

/** One of Shrug's LPs: the Updates folder is theirs to open. */
export const isLP = (who: Account): boolean => who.status === 'member' && who.roles.includes('LP')

/** Someone's level of access, as docs/access.md has the four: a visitor (nobody logged in), a member, someone
 * on Shrug's list (whitelisted: a member with a Role), an LP. Null while it is not yet known who is here. */
export const levelOf = (who: Account): Level | null => (who.status === 'checking' ? null : who.status !== 'member' ? 'visitor' : who.roles.includes('LP') ? 'lp' : who.roles.length ? 'whitelisted' : 'member')
// What is counted of what people do carries their level, and nothing else of them (os/track.ts): it is told here, whenever it changes
account.subscribe(() => levelIs(levelOf(account.get())))

/** Whether someone is one of Shrug's own team: the Dashboard is theirs to open, and nobody else's
 * (src/apps/Dashboard.tsx; os/wm.ts, TEAM_ONLY). On the real site it is a member Shrug has given the Role
 * "Team" in Airtable (Members → Role; added 2 Dec with Dom's yes), and the server checks the same before it
 * hands any figure over. The demo has no Airtable, so there it is an address that begins "team"
 * (team@example.com), as an address that begins "lp" is the demo's LP. This is the one place the rule is
 * written (Dom, 1 Dec). */
export const isTeam = (who: Account): boolean => who.status === 'member' && (LIVE ? who.roles.includes('Team') : /^team([.+_-][^@]*)?@/i.test(who.email))

/** Whether one of the team is an Owner (Dom, 5 Dec: two roles, and both of the first two are Owners). An Owner
 * may change who sees an app; the rest of the team, the Editors, may not (Settings shows them what is set). On
 * the real site it is what the server says of them, which is their Role in Airtable having "Owner" beside
 * "Team", and the server checks the same before it keeps a save. The demo has no Airtable, so there the team
 * are Owners, but for an address that begins "team.editor" (team.editor@example.com), which is an Editor. */
export const isOwner = (who: Account): boolean => isTeam(who) && who.status === 'member' && (LIVE ? who.owner === true : !/^team[.+_-]editor/i.test(who.email))

// ---- The sheet: let down by Log In itself, or by something locked that needs someone logged in

/** What the sheet was opened for, where something locked opened it: it says so at its head. */
export type Why = 'updates' | 'request' | 'post' | 'price' | 'booth' | 'name' | 'mail' | null

/** An LP has just logged in: when, and how many documents are theirs. The desk says so once (Surface.tsx). */
export const unlocked = createStore<{ at: number; docs: number } | null>(null)
/** How many documents were written for someone's funds and are theirs to read. (The one that is for everyone
 * is not among them: it was anyone's before they logged in.) */
export const fundDocs = (who: Account): number => docsOf(who).filter((doc) => doc.state === 'open' && doc.tag !== 'Everyone').length

/** `says` is a line of the opener's own under the sheet's head, in place of the usual one: what is kept while they log in. */
export const logIn = createStore<{ open: boolean; why: Why; says?: string }>({ open: false, why: null })
export const askLogIn = (why: Why = null, says?: string) => {
  // What has the keyboard as it is asked for, and the window that is in (a row of a list is gone once it is
  // opened, its window is not): where the keyboard is given back if the sheet is put away with Escape
  const had = typeof document !== 'undefined' ? document.activeElement : null
  askedFrom = had instanceof HTMLElement && had !== document.body ? { el: had, win: had.closest<HTMLElement>('.wf') } : null
  logIn.set({ open: true, why, says })
}
let askedFrom: { el: HTMLElement; win: HTMLElement | null } | null = null
/** Where the keyboard goes back to as Log In is put away: what had it, or its window's own place for the keyboard; null for the bar's Log In. */
export function keyboardBack(): HTMLElement | null {
  const had = askedFrom
  askedFrom = null
  return had?.el.isConnected ? had.el : had?.win?.isConnected ? (had.win.querySelector<HTMLElement>('[data-autofocus]') ?? null) : null
}
export const closeLogIn = () => logIn.set((s) => (s.open || s.why ? { open: false, why: null } : s))

// ---- What the server answers

export interface Failed {
  error: string
  /** How long until it can be tried again, in seconds. */
  retryIn?: number
  /** Guesses left at a code. */
  left?: number
  /** A code sent a moment ago is still good: which kind, and (for a text) where the number ends. */
  step?: 'text' | 'inbox'
  to?: string
}
/** What comes after an email: a code texted to the number on file; or, for every other address, a code in its inbox. */
export type Started = { step: 'text'; to: string; resendIn: number } | { step: 'inbox'; resendIn: number } | { step: 'in' }
export type Texted = { ok: true; phone: string; resendIn: number }

type StoreAnswer =
  | { status: 'visitor'; updates?: Update[]; proved?: Proved; hidden?: unknown; place?: unknown; requested?: unknown }
  | { status: 'member'; member: { name: string; first: string; email: string; points: number; roles: string[]; funds: string[]; picture: Picture | null }; needs: Needs; via: Via; updates: Update[]; hidden?: unknown; place?: unknown; owner?: unknown; dataroom?: unknown }
  | { error: string }

/** The store's whole answer as it last came here, when it came, and who it was for (`in:` and their address, or
 * `out:` for nobody): the shelves of the desk's own windows and the store's pages in a frame are first drawn from
 * it (os/shop.ts, `toldFor`), so that neither waits to be told what the desk was told as it opened. Dom, 8 Dec:
 * "Improve loading time and loading state for Own app and anything else with a reasonable loading time." */
let told: { at: number; as: string; answer: unknown } | null = null
export const storeTold = () => told
/** Whether the store is being asked now, for who is logged in: its answer is on its way (`storeTold`). */
let tolds = 0
export const storeBeingTold = () => tolds > 0

async function call<T>(method: string, path: string, body?: unknown): Promise<T | Failed> {
  try {
    const res = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin', cache: 'no-store' })
    const answer = await res.json().catch(() => null)
    return answer && typeof answer === 'object' ? (answer as T) : { error: 'server' }
  } catch {
    return { error: 'offline' }
  }
}

/** The folder holds the same list as the server's updates, which is where it is said what each member is shown. */
/** (a book of the Library is a document too, and is Read's to show, not the Updates folder's: os/library.ts) */
const notReading = (update: Update) => update.group !== 'Library'
const asDocs = (updates: (Update & { download?: boolean })[]): Doc[] =>
  updates.map((update) => {
    const all = update.forWhom === 'Everyone on the list'
    const anyone = update.forWhom === 'Everyone'
    return {
      id: update.id,
      name: update.name,
      group: update.group,
      forWhom: all ? 'All LPs' : update.forWhom,
      // "Shrug 2 LPs, Shrug 4 LPs" is tagged "Shrug 2, Shrug 4"
      tag: all ? 'All' : anyone ? 'Everyone' : update.forWhom.replace(/ LPs\b/g, ''),
      date: update.date ?? '',
      state: update.state,
      points: update.points,
      download: update.download !== false,
    }
  })

// ---- The stand-in, for the demo

const KEPT = 'shrug:account-demo.v2'

interface DemoRow {
  email: string
  listed: boolean
  confirmed: boolean
  phone: string | null
  /** The name Shrug has for someone on the list. */
  shrugName: string
  /** The name they chose. */
  name: string
  picture: Picture | null
  points: number
  roles: string[]
  funds: string[]
}
interface Demo {
  rows: Record<string, DemoRow>
  in: string | null
  via: Via
  /** Wrong guesses since the last code, and until when codes are paused. */
  wrong: number
  pausedUntil: number
  /** The documents each address has asked for. */
  asked?: Record<string, string[]>
  /** The addresses that have had the game's points. */
  won?: Record<string, true>
  /** The balance each address was last set to, where the demo holds one for it (HELD, below). */
  held?: Record<string, number>
  /** The address that has proved its inbox (or come by its link) and not yet given the number that finishes its
   * log-in, and until when that is good. The server's own note of it is a cookie (store/api/_lib/session.ts). */
  proved?: (Proved & { until: number }) | null
}

// The demo's Updates folder (Dom, 30 Nov: "there are Shrug Capital Update 1, 2, 3, 4 and a general,
// non-specific Shrug Capital Update"): five documents. The general one, Shrug Capital Update, is for everyone,
// logged in or not, and is first. Updates 1, 2, 3 and 4 were each written for the LPs of that fund, and are
// locked to everyone else (Update 4 was the one for everyone until 1 Dec). They are dummy files, standing where
// Shrug's own will (a document's name is its row's in Products). Who is shown what is worked out by the
// store's own rule (updateOf, store/shared/rules.ts), as the server works it out, so the demo cannot say
// otherwise: the demo's LP, who is in Shrug 2 and Shrug 4, reads Update 2 and Update 4 and may ask for 1 and
// 3. The store's own demo has the same five, by the same names (store/src/demo.ts, PAPERS).
const dummy = (id: string, name: string, place: number, visibleTo: string[], added: string): Product => ({ id, name, kind: 'Document', status: 'Available', visibleTo, points: 0, floor: null, postage: null, description: '', picture: null, hasFile: true, options: [], editionOf: null, left: null, limited: false, needsAddress: false, place, listed: true, group: 'Funds', added })
const ofFund = (n: number, added: string) => dummy(`update-${n}`, `Update ${n}`, n, [`Shrug ${n} LPs`], added)
const DEMO_UPDATES: Product[] = [dummy('update-capital', 'Shrug Capital Update', 0, [PUBLIC], '2026-11-30T17:00:00Z'), ofFund(1, '2026-08-14T17:00:00Z'), ofFund(2, '2026-09-12T17:00:00Z'), ofFund(3, '2026-10-11T17:00:00Z'), ofFund(4, '2026-11-24T17:00:00Z')]
/** The demo's fuller folder, for an LP, at an address that says ?docs=more: each of the states a document
 * can be in, which the five above do not all show (one read here and not saved, one still to come, one under
 * SPVs). It is there for the checks, which need every state to look at. */
const MORE_DOCS = typeof window !== 'undefined' && /[?&]docs=more\b/.test(window.location.search)
const paper = (id: string, name: string, tag: string, date: string, state: Doc['state'], more: Partial<Doc> = {}): Doc => ({ id, name, group: 'Funds', forWhom: `${tag} LPs`, tag, date, state, points: 0, download: true, ...more })
const FULLER: Doc[] = [
  paper('update-4', 'Shrug 4 update, Q3 2026', 'Shrug 4', '2026-11-14T17:00:00Z', 'open'),
  // (one that Shrug has said is to be read here and not saved)
  paper('update-2', 'Shrug 2 update, Q3 2026', 'Shrug 2', '2026-11-12T17:00:00Z', 'open', { download: false }),
  paper('update-capital', 'Shrug Capital update, 2026', 'All', '2026-11-24T17:00:00Z', 'open'),
  paper('update-3', 'Shrug 3 update, Q3 2026', 'Shrug 3', '2026-11-11T17:00:00Z', 'request'),
  paper('letter-2', 'Shrug 2 annual letter', 'Shrug 2', 'December', 'soon'),
  paper('update-spv', 'SPV update', 'SPV', '2026-10-03T17:00:00Z', 'request', { group: 'SPVs' }),
]
/** The demo's documents as Settings shows them (src/os/documents.ts), before anything was changed there. */
export const demoDocsBuilt = (): EditableDoc[] => DEMO_UPDATES.map((product) => ({ id: product.id, name: product.name, group: product.group ?? 'Funds', visibleTo: product.visibleTo, file: `${product.name}.pdf`, hidden: false, added: product.added ?? null }))
/** The demo's documents as they stand: the five above with what Settings has changed of them in this browser,
 * and the ones added there, first (os/demo-documents.ts). A hidden one is not among them. */
const demoUpdates = (): Product[] =>
  withDocEdits(demoDocsBuilt())
    .filter((doc) => !doc.hidden)
    .map((doc, at) => {
      const built = DEMO_UPDATES.find((product) => product.id === doc.id)
      return { ...(built ?? { ...dummy(doc.id, doc.name, at, doc.visibleTo, doc.added ?? ''), listed: false }), name: doc.name, group: doc.group, visibleTo: doc.visibleTo, place: at }
    })
/** The roles the demo's accounts hold for documents (Members → Roles on the real site): the demo's team is
 * "Admin", and its LP holds the role of each fund they are in. */
const FUND_ROLES: Record<string, string> = { 'Shrug 1': 'Shrug I', 'Shrug 2': 'Shrug II', 'Shrug 3': 'Shrug III', 'Shrug 4': 'Shrug IIII' }
const demoSees = (row: { email: string; funds: string[] }): string[] => [...(/^team([.+_-][^@]*)?@/i.test(row.email) ? ['Admin'] : []), ...row.funds.map((fund) => FUND_ROLES[fund] ?? '').filter(Boolean)]
/** What someone is shown of them: `asked` is the ones they have asked for. */
const demoDocs = (who: { roles: string[]; funds: string[]; sees?: string[] }, asked: string[] = []): Doc[] =>
  MORE_DOCS && who.roles.includes('LP')
    ? FULLER.map((doc) => (doc.state === 'request' && asked.includes(doc.id) ? { ...doc, state: 'requested' as const } : doc))
    : asDocs(demoUpdates().map((product) => updateOf(who, product, asked.map((productId) => ({ productId, status: 'Requested' as const })))).filter((update): update is Update => !!update))
/** How many pages each of the demo's documents has: a stand-in is drawn with that many. */
const DEMO_PAGES: Record<string, number> = MORE_DOCS ? { 'update-4': 4, 'update-2': 6, 'update-capital': 14 } : { 'update-capital': 7, 'update-1': 5, 'update-2': 6, 'update-3': 4, 'update-4': 8 }
/** How long the demo pauses codes for after five wrong guesses: long enough to see, short enough to wait out. */
const DEMO_PAUSE = 30
const DEMO_AGAIN = 20
/** How long an address stays proved while its number is waited for: fifteen minutes, as on the server. */
const PROVED_FOR = 15 * 60 * 1000
/** The address the demo's personal link is for. */
const DEMO_LP = 'lp@example.com'
const lag = (ms: number) => new Promise((done) => setTimeout(done, ms))
/** The demo's LP: an address that begins "lp" (lp@example.com, lp.two@example.com). */
const onList = (email: string) => /^lp([.+_-][^@]*)?@/i.test(email)
/** What an address is on the list as, for being at one of the domains the demo has listed (Dom, 1 Dec: whole
 * domains may be listed); null for any other. The rule is the store's (`listedByDomain`), the list a sample. */
// (…as Settings has last saved it in this browser: os/demo-domains.ts)
const byDomain = (email: string) =>
  listedByDomain(
    email,
    demoDomains().filter((listed) => listed.active),
  )

function demo(): Demo {
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEPT) ?? 'null') as Demo | null
    if (kept && typeof kept === 'object' && kept.rows) return kept
  } catch {
    // No storage, or nothing kept: begin again
  }
  return { rows: {}, in: null, via: 'text', wrong: 0, pausedUntil: 0 }
}
let held: Demo | null = null
function state(): Demo {
  if (held) return held
  const s = (held = demo())
  // A log-in kept from before 1 Dec, when a right code from an inbox logged someone in and a number was asked
  // for after: an account with no number, which no payment made, is not logged in (Dom, 1 Dec: "I was still
  // considered logged in even though my phone number was registered with another account"). It is asked for
  // its inbox and a number the next time, as any first log-in is
  // (the dataroom asks for no number: Dom, 7 Dec, "We don't need the phone number")
  if (s.in && !s.rows[s.in]?.phone && s.via !== 'pay' && !DATAROOM) {
    s.in = null
    keep()
  }
  return s
}
/** The address that is proved and waiting for its number, if that is still good. */
const provedIn = (s: Demo): Proved | null => (s.proved && Date.now() < s.proved.until ? { email: s.proved.email, by: s.proved.by } : null)
function keep() {
  try {
    window.localStorage.setItem(KEPT, JSON.stringify(state()))
  } catch {
    // No storage: logged in for as long as the page is open
  }
  toStore()
}

// The store's pages have a demo of their own (the card's page keeps who is signed in, and the store reads it
// there: store/src/demo.ts). In the VIP Store window they are this site's own pages, so the two demos are
// kept as one: whoever is logged in here is who the store's demo finds signed in, with the same points, and
// what is spent or signed out of there is read back here.
const STORE_DEMO = 'shrugdemo.v1'

function toStore() {
  const s = state()
  const row = s.in ? s.rows[s.in] : null
  const name = row ? row.name || row.shrugName : ''
  const lp = !!row?.roles.includes('LP')
  // (the demo's LP has a card of long standing, with a number. Someone listed for their domain has been a
  // member since they made their account, as anyone has, and has no number until Shrug gives them one)
  const session = row ? { member: { name, first: name.split(/\s+/)[0] ?? '', roles: row.roles, tier: lp ? 'gold' : row.listed ? 'silver' : 'standard', points: row.points, number: lp ? '003' : '', since: lp ? 2021 : 2026 }, seen: row.points, emails: true, email: row.email, ...(row.phone ? { phone: row.phone } : {}) } : null
  try {
    window.localStorage.setItem(STORE_DEMO, JSON.stringify({ pick: lp ? 'lp' : 'standard', session, wrong: 0, bumps: 0, phoned: true }))
  } catch {
    // No storage: the store's demo begins as nobody
  }
}

/** What the store's demo has done since: points spent there are spent here, and signed out there is logged out here. */
function fromStore() {
  const s = state()
  let row = s.in ? s.rows[s.in] : null
  try {
    const theirs = JSON.parse(window.localStorage.getItem(STORE_DEMO) ?? 'null') as { session?: { member?: { points?: number; name?: string }; email?: string; phone?: string } | null } | null
    if (!theirs) return
    // A visitor who has just paid there: the payment made them an account, and they are logged in to it
    if (!row && theirs.session?.member && theirs.session.email) {
      const email = theirs.session.email
      row = s.rows[email] ??= standardRow(email, null)
      // The name they gave at the checkout is the name on the account it made (only then: someone who logs
      // in on the desk is asked for theirs there)
      if (theirs.session.member.name && !row.name) row.name = theirs.session.member.name
      s.in = email
      s.via = 'pay'
    }
    if (!row) return
    if (!theirs.session) s.in = null
    else {
      if (typeof theirs.session.member?.points === 'number') row.points = theirs.session.member.points
      // The number they gave after paying is theirs to log in with (one number, one account: not a number
      // that another account has)
      const number = theirs.session.phone && !row.phone ? phoneOf(theirs.session.phone) : null
      if (number && !numberOf(s, number, row.email)) row.phone = number
    }
    window.localStorage.setItem(KEPT, JSON.stringify(s))
  } catch {
    // Nothing to read back
  }
}
const listedRow = (email: string): DemoRow => ({ email, listed: true, confirmed: false, phone: null, shrugName: 'Jordan Avery', name: '', picture: null, points: 8400, roles: ['LP'], funds: ['Shrug 2', 'Shrug 4'] })
/** An account at a listed domain: on the list from the start, with the Role its domain alone gives it and no
 * fund. Shrug has no name for them, so they are asked theirs, and they begin with what any account does. */
const domainRow = (email: string, as: Pick<DemoRow, 'roles' | 'funds'>): DemoRow => ({ email, listed: true, confirmed: false, phone: null, shrugName: '', name: '', picture: null, points: STARTING_POINTS, roles: as.roles, funds: as.funds })
const standardRow = (email: string, phone: string | null): DemoRow => ({ email, listed: false, confirmed: false, phone, shrugName: '', name: '', picture: null, points: STARTING_POINTS, roles: [], funds: [] })
const textsIn = (row: DemoRow) => !!row.phone && (!row.listed || row.confirmed)
/** The account a number is on, where that is not the account of `email`: a number belongs to one account. */
const numberOf = (s: Demo, number: string, email: string) => Object.values(s.rows).find((other) => other.email !== email && other.phone === number)
/** An account that has just proved its address, where it is not on the list and its domain is: it is on the
 * list from now. (It was made before its address was proved, by paying as a visitor: the address is theirs.) */
function listIfDomain(row: DemoRow) {
  const listed = row.listed ? null : byDomain(row.email)
  if (listed) Object.assign(row, { listed: true, roles: listed.roles, funds: listed.funds })
}

/** How many accounts the demo holds in this browser, at each level: what the Dashboard shows as its members
 * (src/os/dashboard.ts). The real site counts its Members, in Airtable. Only the numbers leave here. */
export function demoMembers(): Record<Exclude<Level, 'visitor'>, number> {
  const count = { member: 0, whitelisted: 0, lp: 0 }
  if (LIVE || typeof window === 'undefined') return count
  for (const row of Object.values(state().rows)) {
    // (someone on the list has an account once they have proved their address; anyone else, as soon as they
    // have a row. The rule is the one the real site's server counts Members by: store/shared/dashboard.ts)
    const at = accountAt({ roles: row.roles, listed: row.listed, proved: row.confirmed })
    if (at) count[at]++
  }
  return count
}

/** A guess at a code, in the demo: 000000 is wrong, five wrong ones pause codes, and anything else is right. */
function demoGuess(code: string): Failed | null {
  const s = state()
  const now = Date.now()
  if (now < s.pausedUntil) return { error: 'locked', retryIn: Math.ceil((s.pausedUntil - now) / 1000) }
  if (code !== '000000') {
    s.wrong = 0
    return null
  }
  s.wrong += 1
  if (s.wrong < 5) return keep(), { error: 'wrong', left: 5 - s.wrong }
  s.wrong = 0
  s.pausedUntil = now + DEMO_PAUSE * 1000
  keep()
  return { error: 'locked', retryIn: DEMO_PAUSE }
}

// A balance Shrug has asked the demo to hold for an account (Dom, 30 Nov: 8,000 points in his own). An
// account in the demo is kept in its visitor's own browser, so nobody can be given points from outside it.
// So the address is known here by a hash of it (no address is written in this file), and the first time the
// demo finds that account logged in, in each browser, its balance is set to the figure. It is set once:
// spent from afterwards, it stays spent. (The real site keeps balances in Members, in Airtable.)
const HELD: Record<string, number> = { '2bxnl6djj6t': 8000 }
const hashOf = (text: string) => {
  let h1 = 0xdeadbeef ^ 0x5c0
  let h2 = 0x41c6ce57 ^ 0x5c0
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}
function hold(s: Demo) {
  const row = s.in ? s.rows[s.in] : null
  if (!row) return
  const total = HELD[hashOf(row.email.trim().toLowerCase())]
  if (total === undefined || s.held?.[row.email] === total) return
  ;(s.held ??= {})[row.email] = total
  row.points = total
  keep()
}

/** In the demo's dataroom: whether an address may be in. It is on the demo's list and invited, or it is one of
 * the demo's team (the rule is the server's: store/api/_lib/dataroom.ts, `mayEnter`). */
const demoMayEnter = (email: string) => /^team([.+_-][^@]*)?@/i.test(email) || demoPerson(email)?.access === 'Invited'

function demoAccount(): Account {
  const s = state()
  hold(s)
  let row = s.in ? s.rows[s.in] : null
  const proved = provedIn(s)
  // The demo's dataroom: someone who is no longer on its list and invited is out, as the server would have them;
  // and nobody who is not in is shown anything
  if (DATAROOM && row && !demoMayEnter(row.email)) {
    s.in = null
    keep()
    row = null
  }
  if (!row && DATAROOM) return { status: 'anon', docs: [], ...(proved ? { proved, ...(demoPerson(proved.email)?.access === 'Requested' ? { requested: true } : {}) } : {}) }
  if (!row) return { status: 'anon', docs: demoDocs({ roles: [], funds: [] }), ...(proved ? { proved } : {}) }
  const name = row.name || row.shrugName
  const person = DATAROOM ? demoPerson(row.email) : null
  return {
    status: 'member',
    first: name.split(/\s+/)[0] ?? '',
    name,
    email: row.email,
    points: row.points,
    roles: row.roles,
    funds: row.funds,
    picture: row.picture,
    // (the dataroom asks nobody for a number)
    needs: { phone: !row.phone && !DATAROOM, profile: !row.name },
    via: s.via,
    docs: demoDocs({ ...row, sees: demoSees(row) }, s.asked?.[row.email] ?? []),
    ...(DATAROOM ? { dataroom: { folder: person ? folderOf(person) : null }, off: person?.hidden ?? [] } : {}),
  }
}

/** What is someone's alone in the dataroom, as the server says it, read with care: their folder, or none. */
function deskIn(said: unknown): DataroomDesk {
  const folder = (said as { folder?: unknown } | null)?.folder as { name?: unknown; readme?: unknown; files?: unknown } | null | undefined
  if (!folder || typeof folder !== 'object') return { folder: null }
  const files = Array.isArray(folder.files) ? folder.files.filter((one): one is { id: string; name: string; size?: unknown } => !!one && typeof one === 'object' && typeof (one as { id?: unknown }).id === 'string' && typeof (one as { name?: unknown }).name === 'string') : []
  return { folder: { name: typeof folder.name === 'string' ? folder.name : '', readme: typeof folder.readme === 'string' ? folder.readme : '', files: files.map((one) => ({ id: one.id, name: one.name, size: typeof one.size === 'number' ? one.size : 0 })) } }
}

// ---- Asking

/** A list of names, read with care. */
const namesIn = (list: unknown): string[] => (Array.isArray(list) ? list.filter((one): one is string => typeof one === 'string') : [])
/** Where apps have been moved to, as the server says it: names to words, and nothing else (os/settings.ts reads it with care). */
const placesIn = (said: unknown): Record<string, string> => (said && typeof said === 'object' && !Array.isArray(said) ? Object.fromEntries(Object.entries(said as Record<string, unknown>).filter((one): one is [string, string] => typeof one[1] === 'string')) : {})

/** Asks who is logged in, and what is theirs. */
export async function refreshAccount(): Promise<Account> {
  let next: Account
  if (!LIVE) {
    fromStore()
    next = demoAccount()
  } else {
    tolds++
    const answer = await call<StoreAnswer>('GET', '/api/store').finally(() => tolds--)
    told = 'error' in answer ? null : { at: Date.now(), as: answer.status === 'member' ? `in:${answer.member.email}` : 'out:', answer }
    next =
      'error' in answer
        ? { status: 'down' }
        : answer.status === 'member'
          ? {
              status: 'member',
              ...answer.member,
              // (the dataroom asks nobody for a number: nothing on its desk is to say one is missing)
              needs: DATAROOM ? { ...answer.needs, phone: false } : answer.needs,
              via: answer.via,
              docs: asDocs((answer.updates ?? []).filter(notReading)),
              hidden: namesIn(answer.hidden),
              place: placesIn(answer.place),
              ...(answer.owner === true ? { owner: true } : {}),
              ...(DATAROOM ? { dataroom: deskIn(answer.dataroom) } : {}),
            }
          : // Nobody logged in: the store calls them a visitor, and shows them its shelves and the updates anyone is shown
            { status: 'anon', docs: asDocs((answer.updates ?? []).filter(notReading)), hidden: namesIn(answer.hidden), place: placesIn(answer.place), ...(answer.proved ? { proved: answer.proved, ...(answer.requested === true ? { requested: true } : {}) } : {}) }
  }
  const was = account.get()
  account.set(next)
  // (counted, os/track.ts: an account that a visitor's payment has just made, and logged them in to)
  if (was.status === 'anon' && next.status === 'member' && next.via === 'pay') track('account_made')
  return next
}

/** The address Log In was last begun with: a new code asked for with the same one is not Log In begun again. */
let begunWith = ''

/** The first step: an email, and what comes next for it. `byInbox` asks for the email whatever their account says: for a number that is lost. */
export async function start(email: string, byInbox = false): Promise<Started | Failed> {
  const answer = await started(email, byInbox)
  // The test site alone (store/api/start.ts, TEAM_NO_CODE): one of Shrug's team is logged in by their address,
  // with no code. The answer said who they are; the desk asks again, as it does after a right code
  if (!('error' in answer) && answer.step === 'in') {
    await refreshAccount()
    track('logged_in')
    begunWith = ''
    return { step: 'in' }
  }
  // (counted, os/track.ts: Log In begun, which is an address given by someone not logged in, and a next step answered)
  const given = email.trim().toLowerCase()
  if (!('error' in answer) && account.get().status !== 'member' && begunWith !== given) {
    begunWith = given
    track('login_begun')
  }
  return answer
}
async function started(email: string, byInbox: boolean): Promise<Started | Failed> {
  if (LIVE) {
    const answer = await call<Started & { ok?: true }>('POST', '/api/start', byInbox ? { email, by: 'inbox' } : { email })
    return answer
  }
  await lag(450)
  email = email.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'email' }
  const s = state()
  if (Date.now() < s.pausedUntil) return { error: 'locked', retryIn: Math.ceil((s.pausedUntil - Date.now()) / 1000) }
  // Every address is proved by its inbox before a number is asked of it (Dom, 1 Dec): only an account with a
  // number on file is texted. Nothing is made of an address here, whoever's it is
  const row = s.rows[email]
  // (the dataroom emails six digits to every address, and texts nobody: store/api/start.ts)
  return row && !byInbox && textsIn(row) && !DATAROOM ? { step: 'text', to: endOf(row.phone!), resendIn: DEMO_AGAIN } : { step: 'inbox', resendIn: DEMO_AGAIN }
}

/** The address that was proved is proved no longer (fifteen minutes on, or never was): nothing here says it is. */
function unproved<T extends Failed>(refused: T): T {
  if (!LIVE && state().proved) {
    state().proved = null
    keep()
  }
  account.set((who) => (who.status === 'anon' && who.proved ? { status: 'anon', docs: who.docs } : who))
  return refused
}

/** The number that finishes a first log-in, for an address that has just been proved: it is texted six digits.
 * (It is texted whoever's it is: whether another account has it is said only once its six digits are right.) */
export async function textTo(email: string, phone: string): Promise<Texted | Failed> {
  if (LIVE) {
    const answer = await call<Texted>('POST', '/api/text', { email, phone })
    return 'error' in answer && answer.error === 'proof' ? unproved(answer) : answer
  }
  await lag(450)
  const number = phoneOf(phone)
  if (!number) return { error: 'phone' }
  const s = state()
  email = email.trim().toLowerCase()
  if (provedIn(s)?.email !== email) return unproved({ error: 'proof' })
  // (an account that has a number is texted there, and nowhere else)
  if (s.rows[email]?.phone) return { error: 'start' }
  return { ok: true, phone: number, resendIn: DEMO_AGAIN }
}

/** The six digits. There are three things they can be (store/api/verify.ts has them in full):
 *   the text to the number on file: right, and they are logged in
 *   the code to an inbox: right, and the address is proved. An account that has a number is logged in by it
 *     (`byInbox`, for a number that is lost). An account with no number, and an address with no account yet, is
 *     not: the answer is `step: 'phone'`, and nobody is logged in until a number has been proved for it
 *   the text to a number given for an address that was proved so (`phone` goes with it): right, and the number
 *     nobody else's, and the account is made (or the one that was waiting is given the number) and they are
 *     logged in. A number that another account has is refused (`taken`), and nobody is logged in. */
export async function verify(asked: { email: string; code: string; phone?: string; byInbox?: boolean }): Promise<{ ok: true } | { step: 'phone' } | { step: 'request' | 'requested' } | Failed> {
  let made = false
  if (LIVE) {
    const answer = await call<{ status?: string; step?: string; made?: boolean }>('POST', '/api/verify', { email: asked.email, code: asked.code, ...(asked.phone ? { phone: asked.phone } : {}), ...(asked.byInbox ? { by: 'inbox' } : {}) })
    if ('error' in answer) return answer.error === 'proof' ? unproved(answer) : answer
    if (answer.step === 'phone') return { step: 'phone' }
    // The dataroom: the address is proved and is not invited. Nobody is logged in; it may ask for access
    // (`requestAccess`), or has and is waiting
    if (answer.step === 'request' || answer.step === 'requested') {
      await refreshAccount()
      return { step: answer.step }
    }
    made = answer.made === true
  } else {
    await lag(550)
    const wrong = demoGuess(asked.code)
    if (wrong) return wrong
    const s = state()
    const email = asked.email.trim().toLowerCase()
    let row = s.rows[email]
    const number = phoneOf(asked.phone)
    if (DATAROOM) {
      // The demo's dataroom, as the server has it (store/api/verify.ts, `intoDataroom`): a right code proves the
      // address, and only then is the list read. Invited, or of the team: their account is found or made, with the
      // name on their invitation where they have none, and they are in, with no number asked for. Anyone else is
      // not logged in: their address is proved, and they may ask for access
      if (!demoMayEnter(email)) {
        s.proved = { email, by: 'inbox', until: Date.now() + PROVED_FOR }
        keep()
        await refreshAccount()
        return { step: demoPerson(email)?.access === 'Requested' ? 'requested' : 'request' }
      }
      made = !row
      row ??= s.rows[email] = onList(email) ? listedRow(email) : standardRow(email, null)
      const called = demoPerson(email)?.name ?? ''
      if (called && !row.name) row.name = called
      row.confirmed = true
      s.proved = null
      s.via = 'inbox'
    } else if (number) {
      // The number that finishes a first log-in. Its address was proved in this browser, a moment ago
      if (provedIn(s)?.email !== email) return unproved({ error: 'proof' })
      // One number, one account (Dom, 1 Dec): a number that another account has is refused, and nobody is
      // logged in, to this address or to that account. The address stays proved, for a different number
      if (numberOf(s, number, email)) return { error: 'taken' }
      if (row?.phone && row.phone !== number) return { error: 'start' }
      // (the demo's LP stands for someone whose account Shrug made: finishing their first log-in makes none)
      made = !row && !onList(email)
      if (!row) {
        const listed = byDomain(email)
        row = s.rows[email] = onList(email) ? listedRow(email) : listed ? domainRow(email, listed) : standardRow(email, null)
      }
      row.phone = number
      row.confirmed = true
      listIfDomain(row)
      s.proved = null
      s.via = 'text'
    } else if (row && !asked.byInbox && textsIn(row)) s.via = 'text'
    else if (!row?.phone) {
      // A right code from an inbox, for an address with no account yet or an account with no number: the
      // address is proved, and that is all. Nothing is made of it, and nobody is logged in
      s.proved = { email, by: 'inbox', until: Date.now() + PROVED_FOR }
      keep()
      return { step: 'phone' }
    } else {
      // A right code from the inbox of an account that has a number (theirs is lost): they are logged in by it
      row.confirmed = true
      listIfDomain(row)
      s.via = 'inbox'
    }
    s.in = row.email
    keep()
  }
  await refreshAccount()
  // (counted, os/track.ts: an account made, where a number finished the first log-in of an address nobody had;
  // a log-in, otherwise. An address that is only proved is neither yet)
  track(made ? 'account_made' : 'logged_in')
  begunWith = ''
  return { ok: true }
}

/** A number for whoever is logged in: asked with the number alone, it is texted six digits. (For an account a
 * payment made, which has none; and for someone who has just got in by their inbox, their number being lost.) */
export async function addPhone(phone: string): Promise<Texted | Failed> {
  if (LIVE) return call<Texted>('POST', '/api/phone', { phone })
  await lag(450)
  const s = state()
  const row = s.in ? s.rows[s.in] : null
  const number = phoneOf(phone)
  if (!row) return { error: 'anon' }
  if (!number) return { error: 'phone' }
  if (!(s.via === 'inbox' || s.via === 'link') && (row.listed || row.phone)) return { error: 'confirm' }
  return { ok: true, phone: number, resendIn: DEMO_AGAIN }
}

/** The six digits texted to it: right, and the number is theirs to log in with. */
export async function provePhone(phone: string, code: string): Promise<{ ok: true } | Failed> {
  if (LIVE) {
    const answer = await call<{ ok?: true }>('POST', '/api/phone', { phone, code })
    if ('error' in answer) return answer
  } else {
    await lag(550)
    const wrong = demoGuess(code)
    if (wrong) return wrong
    const s = state()
    const row = s.in ? s.rows[s.in] : null
    const number = phoneOf(phone)
    if (!row || !number) return { error: 'expired' }
    // (one number, one account: refused, and they stay logged in with the number they had, or none)
    if (numberOf(s, number, row.email)) return { error: 'taken' }
    row.phone = number
    keep()
  }
  await refreshAccount()
  return { ok: true }
}

/** A display name, and a picture: one of Shrug's faces by its name, or a photo as a data: address. A name
 * given with no picture, for an account that has none, brings one of the faces by chance (Dom, 1 Dec: nobody
 * chooses one as they sign up). The server does that itself (store/api/profile.ts), from the same set. */
export async function saveProfile(asked: { name?: string; face?: string; photo?: string }): Promise<{ ok: true } | Failed> {
  if (LIVE) {
    const answer = await call<{ ok?: true }>('POST', '/api/profile', asked)
    if ('error' in answer) return answer
  } else {
    await lag(400)
    const s = state()
    const row = s.in ? s.rows[s.in] : null
    if (!row) return { error: 'anon' }
    if (asked.name !== undefined) {
      const name = asked.name.replace(/\s+/g, ' ').trim().slice(0, 40)
      if (!name) return { error: 'name' }
      row.name = name
    }
    if (asked.face) row.picture = { face: asked.face }
    else if (asked.photo) row.picture = { url: asked.photo }
    else if (asked.name !== undefined && !row.picture) row.picture = { face: anyFace() }
    keep()
  }
  await refreshAccount()
  return { ok: true }
}

/** In the demo, what a personal link does (the address says ?login=link): an LP arrives with their email
 * proved, as six digits from their inbox would prove it, and is asked only for a number. Nobody is logged in
 * by it (Dom, 1 Dec: a first log-in is finished by the number; until then the link logged its LP in at once).
 * It is a way in for an account with no number, and for nothing else. On the real site the server has
 * already done it (api/link.ts). */
export function demoLink() {
  if (LIVE) return
  const s = state()
  if (s.rows[DEMO_LP]?.phone) return
  s.proved = { email: DEMO_LP, by: 'link', until: Date.now() + PROVED_FOR }
  keep()
}

/** What getting to the end of the game on the desk of 2002 is worth to an account (apps/Arcade.tsx, os/era-game.ts). */
export const GAME_POINTS = 300

/** The game got through: its points are added to whoever is logged in, once to an account. `first` says
 * whether this was that once (asked again, nothing more is added). The real site asks its server, which
 * keeps the balance (POST /api/game: it answers `{ ok, first }`, or `{ error }`); the demo adds them to its
 * own row. */
export async function claimGame(): Promise<{ ok: true; first: boolean } | Failed> {
  let first = false
  if (LIVE) {
    const answer = await call<{ ok?: true; first?: boolean }>('POST', '/api/game', {})
    if ('error' in answer) return answer
    first = !!answer.first
  } else {
    await lag(450)
    const s = state()
    const row = s.in ? s.rows[s.in] : null
    if (!row) return { error: 'anon' }
    const won = (s.won ??= {})
    first = !won[row.email]
    if (first) {
      won[row.email] = true
      row.points += GAME_POINTS
      keep()
    }
  }
  await refreshAccount()
  return { ok: true, first }
}

/** In the dataroom: asks for access, for the address this browser has just proved by its six digits (and for no
 * other: the server takes the address from its own note of that, store/api/dataroom.ts). It is put on the list
 * as a request, for Shrug's team to see in Settings → Dataroom Access. */
export async function requestAccess(asked: { name: string; note?: string }): Promise<{ ok: true } | Failed> {
  if (LIVE) {
    const answer = await call<{ ok?: true }>('POST', '/api/dataroom', { op: 'request', name: asked.name, note: asked.note ?? '' })
    if ('error' in answer) return answer.error === 'proof' ? unproved(answer) : answer
  } else {
    await lag(450)
    const proved = provedIn(state())
    if (!proved) return unproved({ error: 'proof' })
    const name = lineIn(asked.name, MOST.name)
    const note = wordsIn(asked.note ?? '', MOST.note)
    const people = demoPeople()
    const there = people.find((one) => one.email === proved.email)
    const now = new Date().toISOString()
    if (!there) writeDemoPeople([...people, { id: `demo-${Date.now().toString(36)}`, email: proved.email, name, access: 'Requested', hidden: [], folder: '', readme: '', files: [], note, invited: '', invitedBy: '', requested: now, lastSeen: '', level: 'member' }])
    else if (there.access !== 'Invited') writeDemoPeople(people.map((one) => (one === there ? { ...one, access: 'Requested', requested: now, name: one.name || name, note: note || one.note } : one)))
  }
  await refreshAccount()
  return { ok: true }
}

/** (`stay`, in the dataroom: an address that was only proved is forgotten, and the logged-out screen begins
 * again where it is. Logged out of the dataroom itself, the page is loaded afresh: see below.) */
export async function logOut(more: { stay?: boolean } = {}) {
  if (LIVE) await call('POST', '/api/signout', {})
  else {
    state().in = null
    // (and an address proved and waiting for its number is forgotten with it, as the server forgets it)
    state().proved = null
    keep()
  }
  // (the card's page keeps the card it last showed, to show it at once: that card was this person's)
  try {
    for (const kept of ['shrug.hint', 'shrug.card', 'shrug.pending']) window.localStorage.removeItem(kept)
  } catch {
    // Nothing kept, nothing to forget
  }
  // (logged out, the Updates folder is as anyone is shown it)
  account.set(LIVE || DATAROOM ? { status: 'anon' } : { status: 'anon', docs: demoDocs({ roles: [], funds: [] }) })
  // The dataroom: whoever logs out leaves nothing of theirs behind on the computer. What this browser kept of the
  // desk (what was published, where things were, what was open) is thrown away, and the page begins again at the
  // logged-out screen with nothing drawn under it. (The demo keeps what it is: its accounts and its list are
  // only ever in the browser.)
  if (DATAROOM && !more.stay) {
    try {
      window.sessionStorage.clear()
      if (LIVE) window.localStorage.clear()
    } catch {
      // Nothing kept, nothing to forget
    }
    beginAgain()
    return
  }
  if (LIVE) void refreshAccount()
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/** What came back when a document was asked for and not handed over:
 *   not-yours  it was written for others (the server says so to an LP it is listed to)
 *   missing    it is not there: no file yet, or moved
 *   anon       nobody is logged in
 *   offline    the request did not get there */
export type NotHere = { error: 'not-yours' | 'missing' | 'anon' | 'offline' }

const samplePages = (doc: Doc) => samplePdf(doc.name, DEMO_PAGES[doc.id] ?? 3)
const bytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0) & 0xff)

/** A document's file, to be read here (Preview). The server hands it over only to someone it is for, and
 * notes that it was opened; nothing of it is in the page until then. */
export async function readDoc(doc: Doc): Promise<Uint8Array | NotHere> {
  const handed = await fileOf(doc)
  // (counted, os/track.ts: an update opened. Which one, and by whom, is the server's own note: Opens, in Airtable)
  if (handed instanceof Uint8Array) track('update_opened')
  return handed
}
async function fileOf(doc: Doc): Promise<Uint8Array | NotHere> {
  if (!LIVE) {
    await lag(500)
    // (one that is for everyone is read by anyone; anything else by someone logged in whom it is for)
    if (account.get().status !== 'member' && doc.state !== 'open') return { error: 'anon' }
    // (the demo's way to see a file that is gone: an address that says ?doc=missing)
    if (/[?&]doc=missing\b/.test(window.location.search)) return { error: 'missing' }
    return doc.state === 'open' ? bytes(samplePages(doc)) : { error: doc.state === 'soon' ? 'missing' : 'not-yours' }
  }
  try {
    const res = await fetch(`/api/file?product=${encodeURIComponent(doc.id)}&view=1`, { credentials: 'same-origin', cache: 'no-store' })
    if (res.ok) return new Uint8Array(await res.arrayBuffer())
    return { error: res.status === 401 ? 'anon' : res.status === 403 ? 'not-yours' : 'missing' }
  } catch {
    return { error: 'offline' }
  }
}

/** Asks Shrug for a document written for the LPs of another fund. Asked once: from then on it says Requested. */
export async function requestDoc(doc: Doc): Promise<true | { error: string }> {
  if (LIVE) {
    const answer = await call<{ ok: true }>('POST', '/api/order', { product: doc.id })
    // (asked already, from another window or another day: that is what they wanted)
    if ('error' in answer && answer.error !== 'already') return answer
  } else {
    await lag(400)
    const s = state()
    if (!s.in) return { error: 'anon' }
    const asked = ((s.asked ??= {})[s.in] ??= [])
    if (!asked.includes(doc.id)) asked.push(doc.id)
    keep()
  }
  await refreshAccount()
  return true
}

/** Downloads a document. The server hands it over only to someone it is for. */
export async function downloadDoc(doc: Doc): Promise<true | { error: string }> {
  if (!doc.download) return { error: 'kept' }
  if (!LIVE) {
    await lag(300)
    save(new Blob([samplePages(doc)], { type: 'application/pdf' }), `${doc.name}.pdf`)
    return true
  }
  try {
    const res = await fetch(`/api/file?product=${encodeURIComponent(doc.id)}`, { credentials: 'same-origin', cache: 'no-store' })
    if (!res.ok) return { error: ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? 'server' }
    save(await res.blob(), /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `${doc.name}.pdf`)
    return true
  } catch {
    return { error: 'offline' }
  }
}
