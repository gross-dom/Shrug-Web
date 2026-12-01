import { SOLD, soldAs, type Layout, type Level, type Sold, type Tracked } from './events.js'
import { POINTS } from './rules.js'

// The Dashboard's figures (the desktop site's src/apps/Dashboard.tsx; Dom, 1 Dec: "a basic dashboard for
// tracking all the important product bits"): what the events and the orders come to, over today, seven days
// or thirty.
//
// `summarise` is the whole of the sums: it is handed what there is to count (a `Source`) and hands back what
// the window draws (`Sums`). It asks nothing of a browser or of a server, and both run it: the demo in the
// browser, over what that browser has kept (the desktop site's src/os/dashboard.ts, demoSource), and the real
// site on its server, over what it keeps (api/dashboard.ts: the events in Postgres, and Orders, Members and
// Photos in Airtable). So a figure is worked out in one place, and the demo and the real site cannot come to
// count it differently (Dom, 2 Dec).
//
// Money is counted from the orders themselves and never from an event: an order is a record, and an event
// only a note that one was seen. What makes an order a sale (`saleOf`) and an account one of the members
// there are (`accountAt`) is written here too, for the same reason.

/** What the range switch offers: today (by the hour), or the last seven or thirty days (by the day). */
export type Range = 'today' | 'week' | 'month'
export const RANGES: { id: Range; name: string; days: number }[] = [
  { id: 'today', name: 'Today', days: 1 },
  { id: 'week', name: '7 days', days: 7 },
  { id: 'month', name: '30 days', days: 30 },
]

/** An order, as it is counted: when, what kind of thing, what was paid and with what. Nothing of whose it was. */
// (With points off, rules.ts, `points` is none whatever the order's row says: the Dashboard counts money and
// orders, and a Library book unlocked is not counted at all. Dom, 1 Dec.)
export interface Sale {
  at: number
  kind: Sold
  dollars: number
  points: number
  promo: 'none' | 'code' | 'referral'
}

/** What there is to count. */
export interface Source {
  /** Oldest first. */
  events: Tracked[]
  sales: Sale[]
  /** The accounts there are, at each level. */
  members: Record<Exclude<Level, 'visitor'>, number>
  /** Photos and Zoom screenshots waiting for Shrug's approval, now. */
  waiting: number
}

/** A stretch of the range: an hour of today, or a day. */
export interface Bucket {
  from: number
  /** Under its column, where there is room for one: "M", "12 AM", "3". */
  label: string
  /** Said in full: "Monday 30 November", "2 PM to 3 PM". */
  long: string
}

/** One kind of thing sold, through the store: looked at, checkout begun, ordered, and what the orders took. */
export interface Funnel {
  kind: Sold | 'all'
  viewed: number
  checkout: number
  ordered: number
  dollars: number
  points: number
}

/** What a Source comes to over a range. */
export interface Sums {
  range: Range
  buckets: Bucket[]
  /** Everything counted in the range. */
  events: number
  visits: { total: number; phone: number; by: Record<Layout, number>[] }
  accounts: { made: number; logins: number; by: number[]; members: Source['members'] }
  /** The apps opened, by their ids, most first. (What each is called is the desk's to say.) */
  apps: { app: string; count: number }[]
  store: { rows: Funnel[]; all: Funnel }
  promos: { codes: number; referrals: number }
  survey: { begun: number; sent: number }
  updates: { opened: number; by: number[]; unlocked: number }
  photos: { posted: number; waiting: number }
  /** The newest few, newest first. */
  latest: Tracked[]
}

// ---- What is counted of the store's own record

/** What an order says was entered at its checkout, as the order keeps it (rules.ts, Order → promo: "Code
 * VIP10, 10% off", "Referred by ada@example.com"), as it is counted. */
export const promoOf = (kept: string | undefined): Sale['promo'] => (!kept ? 'none' : /^code\b/i.test(kept) ? 'code' : 'referral')

/** An order of the store's as a sale, or null where it is not one. `kind` is what kind of thing was ordered,
 * as Products has it: an order of a document (an update asked for, a Library book unlocked) is not a sale,
 * nor is one of something the store no longer knows, one with no day to it, or one that was refunded. */
export function saleOf(order: { placed?: string; status?: string; paid?: number; points?: number; promo: Sale['promo'] }, kind: string | null | undefined): Sale | null {
  const at = Date.parse(order.placed ?? '')
  if (!kind || kind === 'Document' || !Number.isFinite(at) || order.status === 'Refunded') return null
  return { at, kind: soldAs(kind), dollars: Math.max(0, Math.round(order.paid ?? 0)), points: POINTS ? Math.max(0, Math.round(order.points ?? 0)) : 0, promo: order.promo }
}

/** The level an account is counted at among the members there are now: an LP, someone else on Shrug's list (a
 * member with a Role), or a member. Null for someone Shrug has listed who has not yet proved their address:
 * their row is Shrug's, and they have an account once they have come and proved it. */
export const accountAt = (who: { roles: string[]; listed: boolean; proved: boolean }): Exclude<Level, 'visitor'> | null => (who.listed && !who.proved ? null : who.roles.includes('LP') ? 'lp' : who.roles.length ? 'whitelisted' : 'member')

// ---- The range, cut up

const HOUR = 3600_000
const DAY = 24 * HOUR
const hourName = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`

/** Whose days the range is cut into: where the day a moment is in begins, where the day so many before it
 * does, and what a day is called. */
interface Calendar {
  dayOf(at: number): number
  before(day: number, days: number): number
  say(day: number, how: Intl.DateTimeFormatOptions): string
}

/** The days of whoever is running this: a browser's own, which is what the demo goes by. */
const OWN: Calendar = {
  dayOf: (at) => {
    const day = new Date(at)
    day.setHours(0, 0, 0, 0)
    return day.getTime()
  },
  // (by the calendar, not by twenty-four hours: a day the clocks change is a day all the same. And from its
  // first moment: where the clocks go forward at midnight a day begins at one, and the days before it do not)
  before: (from, days) => {
    const day = new Date(from)
    day.setDate(day.getDate() - days)
    day.setHours(0, 0, 0, 0)
    return day.getTime()
  },
  say: (day, how) => new Date(day).toLocaleDateString('en-US', how),
}

/** The days of a time zone, by its name ("America/Los_Angeles"). The server's own clock is not the clock of
 * whoever is looking (a server keeps UTC), so it is told their zone and cuts the range into their days: the
 * same days their browser would cut it into. */
function calendarIn(zone: string): Calendar {
  const clock = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
  /** What that zone's clocks and calendars say at a moment, written as if they were UTC's. */
  const wall = (at: number) => {
    const said: Record<string, number> = {}
    for (const part of clock.formatToParts(at)) said[part.type] = Number(part.value)
    return Date.UTC(said.year!, said.month! - 1, said.day!, said.hour!, said.minute!, said.second!)
  }
  /** The first moment of a date there, the date written as UTC's midnight. The zone is so far from UTC a day
   * before and a day after (the same distance, but where the clocks change in between); the day begins at
   * the earlier moment those make of it that is on that date there. (Where the clocks go forward at midnight
   * there is no midnight, and the day begins at one.) */
  const begins = (date: number) => {
    const found = [date - DAY, date + DAY].map((near) => date - (wall(near) - near)).filter((moment) => Math.floor(wall(moment) / DAY) * DAY === date)
    return found.length ? Math.min(...found) : date - (wall(date) - date)
  }
  const dateOf = (at: number) => Math.floor(wall(at) / DAY) * DAY
  return {
    dayOf: (at) => begins(dateOf(at)),
    before: (from, days) => begins(dateOf(from) - days * DAY),
    say: (day, how) => new Date(day).toLocaleDateString('en-US', { ...how, timeZone: zone }),
  }
}

/** A time zone's name, if it is one this can keep time by; undefined for anything else. */
export function zoneNamed(name: unknown): string | undefined {
  if (typeof name !== 'string' || !/^[A-Za-z0-9_+\-/]{1,64}$/.test(name)) return undefined
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: name })
    return name
  } catch {
    return undefined
  }
}

/** The range, cut up: the twenty-four hours of today, or the last so many days with today the last of them.
 * `zone` is whose days they are, where that is not whoever is running this (the server is told the zone of
 * whoever is looking). */
export function bucketsOf(range: Range, now: number, zone?: string): Bucket[] {
  const days = zone ? calendarIn(zone) : OWN
  const today = days.dayOf(now)
  if (range === 'today') return Array.from({ length: 24 }, (_, h) => ({ from: today + h * HOUR, label: h % 6 === 0 ? hourName(h) : '', long: `${hourName(h)} to ${hourName((h + 1) % 24)}` }))
  const count = RANGES.find((r) => r.id === range)!.days
  return Array.from({ length: count }, (_, i) => {
    const day = days.before(today, count - 1 - i)
    const long = days.say(day, { weekday: 'long', day: 'numeric', month: 'long' })
    const label = count <= 7 ? days.say(day, { weekday: 'short' }) : i % 7 === (count - 1) % 7 ? days.say(day, { day: 'numeric', month: 'short' }) : ''
    return { from: day, label, long }
  })
}

// ---- The sums

const LATEST = 6

/** What a Source comes to over a range. */
export function summarise(source: Source, range: Range, now: number, zone?: string): Sums {
  const buckets = bucketsOf(range, now, zone)
  const from = buckets[0]!.from
  /** Which stretch a moment is in. */
  const at = (when: number) => {
    let i = buckets.length - 1
    while (i > 0 && buckets[i]!.from > when) i--
    return i
  }
  const within = source.events.filter((event) => event.at >= from && event.at <= now)
  const sales = source.sales.filter((sale) => sale.at >= from && sale.at <= now)
  const count = (name: Tracked['event']) => within.reduce((n, event) => n + (event.event === name ? 1 : 0), 0)
  const series = (name: Tracked['event']) => {
    const by = buckets.map(() => 0)
    for (const event of within) if (event.event === name) by[at(event.at)]!++
    return by
  }

  const visitsBy = buckets.map(() => ({ desktop: 0, phone: 0 }))
  for (const event of within) if (event.event === 'visit') visitsBy[at(event.at)]![event.layout]++
  const visits = within.filter((event) => event.event === 'visit')

  const opened = new Map<string, number>()
  for (const event of within) if (event.event === 'app_opened' && typeof event.props?.app === 'string') opened.set(event.props.app, (opened.get(event.props.app) ?? 0) + 1)
  const apps = [...opened].map(([app, n]) => ({ app, count: n })).sort((a, b) => b.count - a.count || a.app.localeCompare(b.app))

  const funnel = (kind: Sold | 'all'): Funnel => {
    const of = (name: 'product_viewed' | 'checkout_begun') => within.reduce((n, event) => n + (event.event === name && (kind === 'all' || event.props?.kind === kind) ? 1 : 0), 0)
    const sold = sales.filter((sale) => kind === 'all' || sale.kind === kind)
    return { kind, viewed: of('product_viewed'), checkout: of('checkout_begun'), ordered: sold.length, dollars: sold.reduce((sum, sale) => sum + sale.dollars, 0), points: sold.reduce((sum, sale) => sum + sale.points, 0) }
  }
  const rows = SOLD.map(funnel).filter((row) => row.kind !== 'other' || row.viewed + row.checkout + row.ordered > 0)

  return {
    range,
    buckets,
    events: within.length,
    visits: { total: visits.length, phone: visits.filter((event) => event.layout === 'phone').length, by: visitsBy },
    accounts: { made: count('account_made'), logins: count('logged_in'), by: series('account_made'), members: source.members },
    apps,
    store: { rows, all: funnel('all') },
    promos: { codes: sales.filter((sale) => sale.promo === 'code').length, referrals: sales.filter((sale) => sale.promo === 'referral').length },
    survey: { begun: count('survey_begun'), sent: count('survey_sent') },
    updates: { opened: count('update_opened'), by: series('update_opened'), unlocked: POINTS ? count('book_unlocked') : 0 },
    photos: { posted: count('photo_posted'), waiting: source.waiting },
    latest: within.slice(-LATEST).reverse(),
  }
}
