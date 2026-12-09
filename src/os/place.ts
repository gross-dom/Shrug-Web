import { MOVED, ROOMS } from '../data/rooms'
import { ESSAYS } from '../data/essays'
import { FAQS } from '../data/faqs'
import { PEOPLE } from '../data/people'
import { COMPANIES } from '../data/portfolio'
import { SITE } from '../data/site'
import { ALL_PAINTS } from '../data/workspace'
import { bookView, contactsFor, conversationView, essayView, exchangeView, FAQS_FOLDER, hallView, MY_CARD, noteView, pieceView, STUDIO, thingView, videoView, VIP_CART, VIP_SETTINGS, wareView } from '../phone/apps/routes'
import { ALIASES, APP_IDS, type AppId } from './apps'
import { isFace } from '../../store/src/desk'
import { BOOK_CATALOG, CARD_PAGE, CART_PAGE, SETTINGS_PAGE } from './doors'
import { exchangeAt, mail, pickSplit, splitAddress, splitAt } from './mail'

// Where a visitor is, as an address says it: `?open=portfolio&at=varda` is the
// portfolio with Varda open, `?open=faqs&at=4` the fourth question, and
// `?open=chat&at=tony-hawk` the conversation at what Tony Hawk said. The address
// is kept in step with the visitor on both layouts (the iPhone as it moves
// through history, src/phone/system.ts; the desktop as its front window
// changes, src/os/Desktop.tsx), so the link in the address bar, or one passed on
// with Share, opens where they were. Whatever else the address carries
// (`?phone`, `?draft`) is left as it was.
//
// A store's window, or app, is named with the thing of its own it is showing: `?open=artstore&at=art-2` is Own
// on that piece, `?open=books&at=chromatic` Read on that book's page, `?open=workspace&at=chair-scuderia-red`
// Workspace on that chair, `?open=vip&at=card` My VIP on the card's own page. They are the addresses the links
// in the store's own pages carry (store/src/desk.ts, `onDesk`), so that one opened in a tab or a window of
// its own lands here, on the desk or the phone, and not on the store's pages alone (Dom, 1 Dec).
// (A face of a store that is not its front goes by a name of its own: `?open=books&at=all` is Read's Book
// Store on its Catalog. os/doors.ts, BOOK_CATALOG.)
// Write is named with the essay it has open, `?open=write&at=tech-cultural-infrastructure`, on the desk and the
// phone alike (Dom, 3 Dec: an address that names an essay on the desk opens it on the phone).

/** An app, and what is open in it: a company, a question, a conversation. */
export interface Spot {
  app: AppId
  at: string | null
}

/** The name each app goes by in an address. */
const NAMES: Record<AppId, string> = { messages: 'chat', finder: 'portfolio', notes: 'faqs', terminal: 'case-studies', about: 'about', profile: 'profile', wallpapers: 'wallpapers', updates: 'updates', store: 'artstore', preview: 'preview', mail: 'mail', quicktime: 'film', photobooth: 'photo-booth', spotify: 'spotify', youtube: 'youtube', netflix: 'netflix', figma: 'figma', weather: 'weather', workspace: 'workspace', books: 'books', myvip: 'vip', investors: 'investors', portal: 'investor-portal', arcade: 'arcade', trash: 'trash', modretro: 'modretro', bench: 'bench', apps: 'apps', notepad: 'notepad', write: 'write', halloffame: 'hall-of-fame', dashboard: 'dashboard', admin: 'team-settings', folder: 'folder', room: 'my-folder', made: 'made' }

/** A name as an address writes it: "Eight Sleep" is eight-sleep. */
export const slug = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

// ---- What `at` names in each app, and back. Something that names nothing is nothing: the app opens where it would have. ----

export const companyAt = (at: string | null) => (at ? (COMPANIES.find((company) => slug(company.key) === slug(at))?.key ?? null) : null)

/** A question by its number, counted from one as a reader would. */
export const questionAt = (at: string | null) => {
  const index = at && /^\d+$/.test(at) ? Number(at) - 1 : -1
  return index >= 0 && index < FAQS.length ? index : null
}

/** One of the group chats beside Testimonials, by its id. */
export const conversationAt = (at: string | null) => (at && ROOMS.some((room) => room.id === at.toLowerCase()) ? at.toLowerCase() : null)

/** One of the two that were conversations and are posts in the Hall of Fame now (Dom, 1 Dec; data/rooms.ts):
 * a link that still names one (`?open=chat&at=portfolio`) is a link to those posts. */
export const movedAt = (at: string | null) => !!at && MOVED.includes(at.toLowerCase())

/** Someone in the group, by their name as an address writes it (`tony-hawk`): their place in it. A link
 * that names one opens the conversation at what they said. It is a way in and not somewhere the address
 * stays: once there, the visitor is in the conversation, and the address says that. */
export function personAt(at: string | null) {
  if (!at) return null
  const index = PEOPLE.findIndex((person) => slug(person.name) === slug(at))
  return index >= 0 ? index : null
}

export const atPerson = (index: number) => slug(PEOPLE[index]!.name)

/** A chair of Workspace's, by the name the store has it under (`chair-scuderia-red`): its paint. Null for
 * what is no chair's name. */
export const chairAt = (at: string | null) => (at ? (ALL_PAINTS.find((paint) => paint.product === at) ?? null) : null)

export const atCompany = (key: string | null) => (key ? slug(key) : null)
export const atQuestion = (index: number | null) => (index === null ? null : String(index + 1))
export const atConversation = (id: string | null) => (id && id !== 'group' ? id : null)

// ---- The iPhone: its place (the app in front, the screens it is on, a sheet) as a spot, and back ----

interface PhonePlace {
  app: AppId | null
  /** By app: the phone keeps one for each app it has (it has none for About Shrug). */
  stacks: Partial<Record<AppId, string[]>>
  sheet: string | null
}

/** One of Shrug's essays, by its id as an address writes it (data/essays.ts): null where there is no such essay. */
export const essayAt = (at: string | null) => (at && ESSAYS.some((essay) => essay.id === at) ? at : null)

const innermost = (stack: string[], kind: string) => [...stack].reverse().find((view) => view.startsWith(kind))?.slice(kind.length) ?? null

export function spotOfPlace(place: PhonePlace): Spot | null {
  const app = place.app
  if (!app) return null
  const stack = place.stacks[app] ?? []
  // Shrug's own card is what the desktop keeps in About Shrug: the two have one address
  if (app === 'finder' && stack[stack.length - 1] === MY_CARD) return { app: 'about', at: null }
  if (app === 'finder') return { app, at: atCompany(companyAt(innermost(stack, 'co:'))) }
  if (app === 'notes') {
    const note = innermost(stack, 'n:')
    return { app, at: note && /^\d+$/.test(note) && Number(note) < FAQS.length ? atQuestion(Number(note)) : null }
  }
  if (app === 'messages') return { app, at: atConversation(conversationAt(innermost(stack, 'c:'))) }
  // A piece's page in Own, a book's in Read: the thing, by the name the store has it under
  if (app === 'store') return { app, at: innermost(stack, pieceView('')) }
  if (app === 'books') return { app, at: innermost(stack, bookView('')) }
  // .VIP: its checkout, the screen behind its cog, or a thing's page inside it, by the names the desk's .VIP has
  // them under (os/doors.ts)
  if (app === 'myvip') {
    const top = stack[stack.length - 1]
    return { app, at: top === VIP_CART ? CART_PAGE : top === VIP_SETTINGS ? SETTINGS_PAGE : innermost(stack, thingView('')) }
  }
  if (app === 'write') return { app, at: essayAt(innermost(stack, essayView(''))) }
  // (ModRetro on a thing's page, YouTube on a video, Hall of Fame on one company's posts)
  if (app === 'modretro') return { app, at: innermost(stack, wareView('')) }
  if (app === 'youtube') return { app, at: innermost(stack, videoView('')) }
  if (app === 'halloffame') return { app, at: innermost(stack, hallView('')) }
  // Mail, on a conversation; on the list, the split it is on, as the desk's address says them (os/crossing.ts)
  if (app === 'mail') return { app, at: exchangeAt(innermost(stack, exchangeView(''))) ?? splitAddress(mail.get().split) }
  return { app, at: null }
}

/** The screens an app is on at a spot (none given: as the app was left), and the sheet over them. */
export function placeOfSpot(spot: Spot): { stack?: string[]; sheet: string | null } {
  if (spot.app === 'messages') return { stack: [conversationView(conversationAt(spot.at) ?? 'group')], sheet: null }
  if (spot.app === 'finder') {
    const key = companyAt(spot.at)
    return { stack: contactsFor(key), sheet: null }
  }
  if (spot.app === 'notes') {
    const question = questionAt(spot.at)
    return { stack: question === null ? [FAQS_FOLDER] : [FAQS_FOLDER, noteView(question)], sheet: null }
  }
  // A store, on a thing of its own: the piece's page over Own's shelf, the book's over the Book Store, and for
  // a chair the studio (whoever arrives has had its color picked for them: os/Desktop.tsx). My VIP has no
  // screen of its own for the card, and opens as it does
  // (Own's faces, `?open=artstore&at=gallery`, are the desk's window's: the phone's Own has its one shelf, and opens on it)
  if (spot.app === 'store' && spot.at && !isFace(spot.at)) return { stack: [pieceView(spot.at)], sheet: null }
  // (the desk's Book Store has two faces, and an address may name the second, Catalog: a phone's Book Store is
  // one shelf with everything on it, so that is its front: os/doors.ts, BOOK_CATALOG)
  if (spot.app === 'books' && spot.at && spot.at !== BOOK_CATALOG) return { stack: [bookView(spot.at)], sheet: null }
  if (spot.app === 'workspace' && chairAt(spot.at)) return { stack: [STUDIO], sheet: null }
  // .VIP: its cart (`at=cart`, which is its front: the form is not come back to half way through), the screen behind its cog (`at=settings`, and `at=card`, which on the desk is
  // the card's own page behind that one), a thing's page inside it (`at=art-2`), or, for a part of its front
  // (`at=own`), its front
  if (spot.app === 'myvip' && spot.at) return { stack: spot.at === CART_PAGE ? [] : spot.at === SETTINGS_PAGE || spot.at === CARD_PAGE ? [VIP_SETTINGS] : ['read', 'write', 'own'].includes(spot.at) ? [] : [thingView(spot.at)], sheet: null }
  // (Write, on the essay named, over the list of them; one that is not Shrug's opens the list)
  if (spot.app === 'write') return { stack: essayAt(spot.at) ? [essayView(spot.at!)] : [], sheet: null }
  // (each of these says for itself whether what is named is one of its own, and opens on its front where it is
  // not: the lists are not read here, which is in every visit's first download)
  if (spot.app === 'modretro' && spot.at) return { stack: [wareView(spot.at)], sheet: null }
  if (spot.app === 'youtube' && spot.at) return { stack: [videoView(spot.at)], sheet: null }
  if (spot.app === 'halloffame' && spot.at) return { stack: [hallView(slug(spot.at))], sheet: null }
  // (Mail, on the conversation named, over its list; or on the split named, which is kept where the desk keeps it:
  // os/mail.ts. Either is behind its lock until that is opened)
  if (spot.app === 'mail') {
    if (splitAt(spot.at)) pickSplit(splitAt(spot.at)!)
    return { stack: exchangeAt(spot.at) ? [exchangeView(exchangeAt(spot.at)!)] : [], sheet: null }
  }
  return { sheet: null }
}

// ---- The address ----

/** This page has an address of its own to keep in step. One opened from a file, or held in a
 * sandboxed frame, has none it is allowed to change. */
export const addressable = () => typeof window !== 'undefined' && /^https?:$/.test(window.location.protocol)

const appNamed = (name: string) => {
  const id = ALIASES[name.toLowerCase()] ?? name.toLowerCase()
  return (APP_IDS as string[]).includes(id)
}

/** The page's path without a last part that names an app (`/portfolio`): the query says that from now on. */
function root(pathname: string) {
  const parts = pathname.split('/')
  const last = parts.filter(Boolean).pop()
  if (!last || !appNamed(safely(last))) return pathname
  const at = parts.lastIndexOf(last)
  return parts.slice(0, at).join('/') + '/'
}

function safely(text: string) {
  try {
    return decodeURIComponent(text)
  } catch {
    return ''
  }
}

const written = (pairs: [string, string][]) => {
  const text = pairs.map(([key, value]) => (value === '' ? encodeURIComponent(key) : `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)).join('&')
  return text ? `?${text}` : ''
}

const pairsOf = (spot: Spot | null): [string, string][] => (spot ? [['open', NAMES[spot.app]], ...(spot.at ? ([['at', spot.at]] as [string, string][]) : [])] : [])

/** This page's address with the spot in it, and every other switch it carries as it was. */
export function addressOf(spot: Spot | null) {
  const { pathname, search, hash } = window.location
  const others = [...new URLSearchParams(search)].filter(([key]) => !['open', 'at'].includes(key.toLowerCase()))
  // A hash that named an app has been read: the query says it now
  const tail = hash && appNamed(safely(hash.slice(1))) ? '' : hash
  return root(pathname) + written([...others, ...pairsOf(spot)]) + tail
}

/** A link to pass on: the site and the spot, with none of this page's other switches. */
export function linkTo(spot: Spot | null) {
  const site = addressable() ? window.location.origin + root(window.location.pathname) : SITE.url
  return site + written(pairsOf(spot))
}
