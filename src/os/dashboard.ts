import { SOLD, type Layout, type Level, type Sold, type Tracked } from '../../store/shared/events'
import type { Order } from '../../store/shared/rules'
import { demoMembers } from './account'
import { APPS, type AppId } from './apps'
import { shop, soldAs } from './shop'
import { readEvents } from './track'
import { isWaiting, wall, zooms } from './wall'

// The Dashboard's figures (src/apps/Dashboard.tsx; Dom, 1 Dec: "a basic dashboard for tracking all the
// important product bits"): what the events and the orders come to, over today, seven days or thirty.
//
// `summarise` is the whole of the sums: it is handed what there is to count (a `Source`) and hands back what
// the window draws (a `Summary`). It asks nothing of the browser, so the real server can run the very same
// sums over what it keeps and hand the window their answer.
//
// Where a Source comes from is the only thing that differs. In the demo (`demoSource`) it is this browser's
// own: the events it has kept (os/track.ts), the orders in the demo's store, the accounts the demo holds and
// the photos waiting on its wall. Money is counted from the orders themselves and never from an event: an
// order is a record, and an event only a note that one was seen. On the real site the same four come from the
// server: its events, Orders, Members and the wall.

/** What the range switch offers: today (by the hour), or the last seven or thirty days (by the day). */
export type Range = 'today' | 'week' | 'month'
export const RANGES: { id: Range; name: string; days: number }[] = [
  { id: 'today', name: 'Today', days: 1 },
  { id: 'week', name: '7 days', days: 7 },
  { id: 'month', name: '30 days', days: 30 },
]

/** An order, as it is counted: when, what kind of thing, what was paid and with what. Nothing of whose it was. */
export interface Sale {
  at: number
  kind: Sold
  dollars: number
  points: number
  promo: 'none' | 'code' | 'referral'
}

/** What there is to count. */
export interface Source {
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

export interface Summary {
  range: Range
  buckets: Bucket[]
  /** Everything counted in the range. */
  events: number
  visits: { total: number; phone: number; by: Record<Layout, number>[] }
  accounts: { made: number; logins: number; by: number[]; members: Source['members'] }
  /** The apps opened, most first. */
  apps: { app: AppId; name: string; count: number }[]
  store: { rows: Funnel[]; all: Funnel }
  promos: { codes: number; referrals: number }
  survey: { begun: number; sent: number }
  updates: { opened: number; by: number[]; unlocked: number }
  photos: { posted: number; waiting: number }
  /** The newest few, newest first. */
  latest: Tracked[]
}

const HOUR = 3600_000
const dayOf = (at: number) => {
  const day = new Date(at)
  day.setHours(0, 0, 0, 0)
  return day
}
const hourName = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`

/** The range, cut up: the twenty-four hours of today, or the last so many days with today the last of them. */
export function bucketsOf(range: Range, now: number): Bucket[] {
  const today = dayOf(now)
  if (range === 'today') return Array.from({ length: 24 }, (_, h) => ({ from: today.getTime() + h * HOUR, label: h % 6 === 0 ? hourName(h) : '', long: `${hourName(h)} to ${hourName((h + 1) % 24)}` }))
  const days = RANGES.find((r) => r.id === range)!.days
  return Array.from({ length: days }, (_, i) => {
    // (by the calendar, not by twenty-four hours: a day the clocks change is a day all the same)
    const day = new Date(today)
    day.setDate(today.getDate() - (days - 1 - i))
    const long = day.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })
    const label = days <= 7 ? day.toLocaleDateString('en-US', { weekday: 'short' }) : i % 7 === (days - 1) % 7 ? day.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }) : ''
    return { from: day.getTime(), label, long }
  })
}

const LATEST = 6

/** What a Source comes to over a range. */
export function summarise(source: Source, range: Range, now: number): Summary {
  const buckets = bucketsOf(range, now)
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
  const apps = [...opened]
    .filter(([app]) => app in APPS)
    .map(([app, n]) => ({ app: app as AppId, name: APPS[app as AppId].name, count: n }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))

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
    updates: { opened: count('update_opened'), by: series('update_opened'), unlocked: count('book_unlocked') },
    photos: { posted: count('photo_posted'), waiting: source.waiting },
    latest: within.slice(-LATEST).reverse(),
  }
}

// ---- An event, in words

const A: Record<Sold, string> = { chair: 'a chair', art: 'art', book: 'a book', other: 'something' }
const dollars = (n: number) => `$${n.toLocaleString('en-US')}`
const points = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'point' : 'points'}`

/** What an event was, as a line of the list of the latest. */
export function saidOf(event: Tracked): string {
  const p = event.props ?? {}
  const kind = A[(p.kind as Sold) ?? 'other'] ?? 'something'
  switch (event.event) {
    case 'visit':
      return p.era === '2002' ? 'A visit began, in 2002' : 'A visit began'
    case 'app_opened':
      return `Opened ${APPS[p.app as AppId]?.name ?? 'an app'}`
    case 'product_viewed':
      return `Looked at ${kind}`
    case 'checkout_begun':
      return `Began checkout for ${kind}`
    case 'order_placed':
      return `Ordered ${kind}: ${[dollars(Number(p.dollars) || 0), Number(p.points) > 0 ? points(Number(p.points)) : '', p.promo === 'code' ? 'with a code' : p.promo === 'referral' ? 'by a referral' : ''].filter(Boolean).join(', ')}`
    case 'login_begun':
      return 'Began to log in'
    case 'account_made':
      return 'Made an account'
    case 'logged_in':
      return 'Logged in'
    case 'survey_begun':
      return 'Began the investor questions'
    case 'survey_sent':
      return 'Sent the investor questions'
    case 'update_opened':
      return 'Opened an update'
    case 'book_unlocked':
      return `Unlocked a Library book: ${points(Number(p.points) || 0)}`
    case 'photo_posted':
      return `Posted a ${p.what === 'zoom' ? 'Zoom screenshot' : 'photo'}${p.waits ? ', which awaits approval' : ''}`
    case 'wallpaper_set':
      return 'Set a wallpaper'
    case 'era_changed':
      return p.era === '2002' ? 'Changed era to 2002' : 'Came back to today'
    case 'search_made':
      return 'Searched on the phone'
    case 'message_sent':
      return p.via === 'mail' ? 'Sent Shrug a letter from Mail' : 'Sent Shrug a message'
  }
}

export const LEVEL_NAMES: Record<Level, string> = { visitor: 'Visitor', member: 'Member', whitelisted: 'Whitelisted', lp: 'LP' }

// ---- The demo's Source: this browser's own

/** Where the demo's store keeps its orders, everyone's who has used this browser (store/src/demo.ts, STORE). */
const DEMO_STORE = 'shrugdemo.store.v3'

/** The demo store's orders, as sales. What kind each was is the catalogue's to say (os/shop.ts): until it has
 * been read, nothing is counted, and an order of a document (an update asked for, a Library book unlocked) is
 * not a sale. */
function demoSales(): Sale[] {
  const now = shop.get()
  if (now.status !== 'ready') return []
  try {
    const kept = JSON.parse(window.localStorage.getItem(DEMO_STORE) ?? 'null') as { orders?: Partial<Order>[] } | null
    const orders = Array.isArray(kept?.orders) ? kept.orders : []
    return orders.flatMap((order): Sale[] => {
      const product = now.products.find((p) => p.id === order.productId)
      const at = Date.parse(order.placed ?? '')
      if (!product || !Number.isFinite(at) || order.status === 'Refunded') return []
      return [{ at, kind: soldAs(product.kind), dollars: Math.max(0, Math.round(order.paid ?? 0)), points: Math.max(0, Math.round(order.points ?? 0)), promo: !order.promo ? 'none' : /^code\b/i.test(order.promo) ? 'code' : 'referral' }]
    })
  } catch {
    return []
  }
}

/** What this browser has to count. (The wall and the catalogue are read by whoever asks: the Dashboard, as it opens.) */
export function demoSource(): Source {
  return { events: readEvents(), sales: demoSales(), members: demoMembers(), waiting: wall.get().posts.filter(isWaiting).length + zooms.get().shots.filter(isWaiting).length }
}
