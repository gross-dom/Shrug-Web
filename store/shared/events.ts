import { POINTS } from './rules.js'

// What is recorded of what people do on the site (Dom, 1 Dec: "How are we tracking people using the product?
// What are they doing? How do we look at this?"): a short, fixed list of events, and for each the few things it
// may say. The site records by this list (src/os/track.ts) and the server takes only what is on it
// (api/event.ts), so the two cannot come to disagree, and an event cannot be misspelt: its name and what it
// says are checked as the site is built.
//
// An event says what was done, when, on which layout, and at what level of access. It never says who did it:
// there is no place in it for an email address, a name, a phone number, an address or anything typed. What
// it may say besides is a choice from a short list written here (which app, which kind of product), a yes or
// a no, or a whole number (dollars, rounded; points). `soundEvent` is the one way an event is read, here and
// on the server, and it hands back only what this file names: anything else an event carried is left behind.
//
// With points off (rules.ts, `POINTS`: Dom, 1 Dec, "Remove points within the product entirely") a Library
// book unlocked is no longer a thing that happens, and is not counted: `soundEvent` reads one as nothing, so
// the site does not record it, the server does not keep it, and one kept from before is not among what the
// Dashboard is handed. An order still says the points it used, which is none.

/** The four levels of access (docs/access.md): nobody logged in; logged in; on Shrug's list; an LP. */
export const LEVELS = ['visitor', 'member', 'whitelisted', 'lp'] as const
export type Level = (typeof LEVELS)[number]

/** The desktop, or the iPhone a small screen is given. */
export const LAYOUTS = ['desktop', 'phone'] as const
export type Layout = (typeof LAYOUTS)[number]

/** What the store sells, as it is counted: a chair, art, a book, or anything else. */
export const SOLD = ['chair', 'art', 'book', 'other'] as const
export type Sold = (typeof SOLD)[number]
/** A kind of product, as Products has it (rules.ts, Kind: Chair, Art, Book, Document, Other), as it is counted. */
export const soldAs = (kind: string | undefined): Sold => (kind === 'Chair' ? 'chair' : kind === 'Art' ? 'art' : kind === 'Book' ? 'book' : 'other')

const ERAS = ['now', '2002'] as const
/** Every window the desk has, by its id (src/os/apps.ts, AppId: a new one is added here too, or the site does not build). */
const APPS = ['messages', 'notes', 'terminal', 'finder', 'about', 'wallpapers', 'updates', 'store', 'preview', 'mail', 'quicktime', 'photobooth', 'spotify', 'youtube', 'netflix', 'figma', 'workspace', 'books', 'myvip', 'weather', 'investors', 'portal', 'arcade', 'trash', 'modretro', 'bench', 'apps', 'write', 'notepad', 'halloffame', 'dashboard'] as const

const WHOLE = 'a whole number'
const YES_NO = 'yes or no'
/** The most a number in an event may be: nothing the site sells or gives comes near it. */
const MOST = 1_000_000

/** Each event, and what it may say. */
export const EVENTS = {
  /** A visit begun (a reload is the same visit), and the year the desk was dressed as. */
  visit: { era: ERAS },
  /** An app opened: a window on the desk, an app on the phone. */
  app_opened: { app: APPS },
  /** A product's own page looked at, and then its checkout begun. */
  product_viewed: { kind: SOLD },
  checkout_begun: { kind: SOLD },
  /** An order placed: what kind of thing, the dollars paid (rounded), the points used, and whether a code or a referral was entered. */
  order_placed: { kind: SOLD, dollars: WHOLE, points: WHOLE, promo: ['none', 'code', 'referral'] },
  /** Log In: an address given; then an account made, or an account logged in to. */
  login_begun: {},
  account_made: {},
  logged_in: {},
  /** Accredited Investors Only: its questions begun, and its answers sent. */
  survey_begun: {},
  survey_sent: {},
  /** A document of the Updates folder opened to be read. */
  update_opened: {},
  /** A book of the Library unlocked with points. */
  book_unlocked: { points: WHOLE },
  /** A photo posted to Photo Booth's wall, or a screenshot to its Zoom wall, and whether it waits for Shrug's approval. */
  photo_posted: { what: ['photo', 'zoom'], waits: YES_NO },
  /** A wallpaper put on the desk by hand. */
  wallpaper_set: {},
  /** Change Era: the year the desk was changed to. */
  era_changed: { era: ERAS },
  /** A search made on the phone. (Not what was searched for.) */
  search_made: {},
  /** A message sent to Shrug, and where it was written. (Not what it said.) */
  message_sent: { via: ['messages', 'mail'] },
} as const

export type EventName = keyof typeof EVENTS
/** The events that are read. (With points off a Library book unlocked is not one of them: see the head of this file.) */
export const EVENT_NAMES = (Object.keys(EVENTS) as EventName[]).filter((name) => POINTS || name !== 'book_unlocked')

type Said<S> = S extends readonly (infer Choice)[] ? Choice : S extends typeof WHOLE ? number : boolean
/** What an event says, as it is written where the thing happens. */
export type PropsOf<E extends EventName> = { -readonly [K in keyof (typeof EVENTS)[E]]: Said<(typeof EVENTS)[E][K]> }

/** An event as it is kept. */
export interface Tracked {
  event: EventName
  /** When it happened, in milliseconds since 1970. */
  at: number
  level: Level
  layout: Layout
  props?: Record<string, string | number | boolean>
}

const oneOf = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === 'string' && (list as readonly string[]).includes(value)

/** An event read with care: what was handed over if it is one of the events above, saying only what that
 * event may say, and null if it is anything else. `as` is the level it is kept at where whoever is reading
 * knows that better than whoever wrote it (the server, of a request). */
export function soundEvent(raw: unknown, as?: Level): Tracked | null {
  const given = raw as { event?: unknown; at?: unknown; level?: unknown; layout?: unknown; props?: unknown } | null
  if (!given || typeof given !== 'object' || !oneOf(EVENT_NAMES, given.event)) return null
  const level = as ?? given.level
  if (typeof given.at !== 'number' || !Number.isFinite(given.at) || given.at <= 0 || !oneOf(LEVELS, level) || !oneOf(LAYOUTS, given.layout)) return null
  const may = EVENTS[given.event] as Record<string, readonly string[] | string>
  const said = (given.props && typeof given.props === 'object' ? given.props : {}) as Record<string, unknown>
  const props: Record<string, string | number | boolean> = {}
  for (const [name, takes] of Object.entries(may)) {
    const value = said[name]
    if (takes === WHOLE ? typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MOST : takes === YES_NO ? typeof value === 'boolean' : oneOf(takes as readonly string[], value)) props[name] = value as string | number | boolean
    // (an event that does not say all it should is not one of these)
    else return null
  }
  return { event: given.event, at: Math.round(given.at), level, layout: given.layout, ...(Object.keys(props).length ? { props } : {}) }
}
