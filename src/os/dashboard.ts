import { promoOf, saleOf, type Range, type Sale, type Source, type Sums } from '../../store/shared/dashboard'
import type { Level, Sold, Tracked } from '../../store/shared/events'
import { POINTS, type Order } from '../../store/shared/rules'
import { demoMembers } from './account'
import { APPS, type AppId } from './apps'
import { shop } from './shop'
import { readEvents } from './track'
import { isWaiting, wall, zooms } from './wall'

// The Dashboard's figures, as its window is handed them (src/apps/Dashboard.tsx; Dom, 1 Dec: "a basic
// dashboard for tracking all the important product bits"): what the events and the orders come to, over
// today, seven days or thirty.
//
// The sums themselves are not here. They are `summarise`, in store/shared/dashboard.ts, beside the list of
// what is counted, because two things run them (Dom, 2 Dec): this page, for the demo, and the real site's
// server (store/api/dashboard.ts). It is one piece of code, so a figure cannot come to mean one thing in the
// demo and another on the real site.
//
// What is here is where the figures come from, which is the only thing that differs, and what the desk alone
// can say of them:
//   - In the demo, `demoSource` is this browser's own: the events it has kept (os/track.ts), the orders in the
//     demo's store, the accounts the demo holds and the photos waiting on its wall. The page sums them itself.
//   - On the real site (a build with VITE_ACCOUNT=live), `askFigures` asks the server, which answers Shrug's
//     team and nobody else. It has run the same sums over everyone's events, which it keeps in Postgres, and
//     over Orders, Members and Photos in Airtable. The page draws what comes back, and keeps none of it.
//   - `named` gives each app opened the name the desk has for it, and `saidOf` puts an event into words.

export { RANGES, summarise } from '../../store/shared/dashboard'
export type { Bucket, Funnel, Range, Sale, Source, Sums } from '../../store/shared/dashboard'

const LIVE = import.meta.env.VITE_ACCOUNT === 'live'
/** Whether the figures are the real site's, asked of its server; in the demo they are this browser's own. */
export const FIGURES_LIVE = LIVE

/** The sums, as the window draws them: each app opened has its name. */
export interface Summary extends Omit<Sums, 'apps'> {
  /** The apps opened, most first. */
  apps: { app: AppId; name: string; count: number }[]
}

/** The sums, with each app called what the desk calls it; of two opened as often, the first by name is first. */
export const named = (sums: Sums): Summary => ({
  ...sums,
  apps: sums.apps
    .filter(({ app }) => app in APPS)
    .map(({ app, count }) => ({ app: app as AppId, name: APPS[app as AppId].name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
})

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
      // (with points off, store/shared/rules.ts, an order is said by its dollars, and whatever it carried of points is not)
      return `Ordered ${kind}: ${[dollars(Number(p.dollars) || 0), POINTS && Number(p.points) > 0 ? points(Number(p.points)) : '', p.promo === 'code' ? 'with a code' : p.promo === 'referral' ? 'by a referral' : ''].filter(Boolean).join(', ')}`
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
      // (not a thing that happens with points off, and not read then: store/shared/events.ts)
      return POINTS ? `Unlocked a Library book: ${points(Number(p.points) || 0)}` : 'Opened a Library book'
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
 * been read, nothing is counted. What makes an order a sale is `saleOf` (store/shared/dashboard.ts), which is
 * the rule the real site's server goes by too: an order of a document (an update asked for, a Library book
 * unlocked) is not one, nor is one that was refunded. */
function demoSales(): Sale[] {
  const now = shop.get()
  if (now.status !== 'ready') return []
  try {
    const kept = JSON.parse(window.localStorage.getItem(DEMO_STORE) ?? 'null') as { orders?: Partial<Order>[] } | null
    const orders = Array.isArray(kept?.orders) ? kept.orders : []
    return orders.flatMap((order): Sale[] => {
      // (a document is not among the catalogue's products, so an order of one finds no kind here)
      const sale = saleOf({ ...order, promo: promoOf(order.promo) }, now.products.find((p) => p.id === order.productId)?.kind)
      return sale ? [sale] : []
    })
  } catch {
    return []
  }
}

/** What this browser has to count. (The wall and the catalogue are read by whoever asks: the Dashboard, as it opens.) */
export function demoSource(): Source {
  return { events: readEvents(), sales: demoSales(), members: demoMembers(), waiting: wall.get().posts.filter(isWaiting).length + zooms.get().shots.filter(isWaiting).length }
}

// ---- The real site's figures: asked of its server

/** The real site's figures for a range, summed by its server (store/api/dashboard.ts) from everyone's events
 * and the store's own record; null where they cannot be had (the server does not answer, or does not answer
 * whoever is asking: it answers Shrug's team alone). The server keeps UTC, so it is told the time zone this
 * browser keeps, and cuts the range into this browser's days. */
export async function askFigures(range: Range): Promise<Sums | null> {
  try {
    let zone = ''
    try {
      zone = new Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
    } catch {
      // (a browser that cannot say: the server's own days are used)
    }
    const res = await fetch(`/api/dashboard?range=${range}${zone ? `&zone=${encodeURIComponent(zone)}` : ''}`, { credentials: 'same-origin', cache: 'no-store' })
    if (!res.ok) return null
    const answer = (await res.json().catch(() => null)) as { figures?: Sums } | null
    const figures = answer?.figures
    return figures && figures.range === range && Array.isArray(figures.buckets) && Array.isArray(figures.apps) && Array.isArray(figures.latest) ? figures : null
  } catch {
    return null
  }
}
