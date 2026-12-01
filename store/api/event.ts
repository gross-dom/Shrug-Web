import { json, read } from './_lib/http.js'
import { sessionOf } from './_lib/session.js'
import { trouble } from './_lib/who.js'
import { LEVELS, soundEvent, type EventName, type Level, type Tracked } from '../shared/events.js'

// What people do on the site, as the site's own pages report it (the desktop site's src/os/track.ts; Dom, 1 Dec:
// "How are we tracking people using the product?"): a few events at a time, each one of a short, fixed list
// (shared/events.ts). An event says what was done, when, on which layout and at what level of access, and
// never who did it: there is no place in one for an address, a name or anything typed, and what arrives
// carrying more than the list allows is not taken at all.
//
// It takes them as far as it can without anywhere to keep them: it reads each one with care, says for itself
// what level it was done at, and counts what it took. Then it stops, at the TODO below, because where events
// are kept is Shrug's to choose and has not been chosen. Until it has, nothing that arrives here is kept, and
// the site's Dashboard has no figures of the real site to show.
//
// The level. Who is signed in is read from Airtable on every other request, but that is a read of all of
// Members, which is too much to do for every few events. So the level is the page's own word, held to what
// the session can vouch for: nobody without a session is counted as anything but a visitor, and someone with
// one is a member, or on the list, or an LP, as their page says. (Someone could miscount themselves. They
// could not learn anything by it, or be told apart from anyone else.)
//
// A browser that asks not to be tracked (Do Not Track, the Global Privacy Control) is sent nothing to post by
// the page; should anything arrive from one all the same, it is dropped here.
//
// Anyone can post here, as anyone can load the page. All that is ever taken is a count, so the worst a
// stranger can do is add to one: a limit on how often this path is asked is the firewall's to set, before
// the counts are relied on.

/** The most events one request may bring: the page sends twenty at a time. */
const MOST = 50
/** An event is taken at the time its page says if that is lately and not in the future; otherwise at the time it arrived. */
const LATELY = 24 * 3600_000
const AHEAD = 5 * 60_000

const asksNotToBeTracked = (request: Request) => request.headers.get('dnt') === '1' || request.headers.get('sec-gpc') === '1'

/** The level an event is kept at: a visitor's unless whoever sent it is signed in, and then what their page says of them. */
const levelFor = (signedIn: boolean, said: unknown): Level => (!signedIn ? 'visitor' : LEVELS.includes(said as Level) && said !== 'visitor' ? (said as Level) : 'member')

export async function POST(request: Request) {
  try {
    if (asksNotToBeTracked(request)) return json({ ok: true, counted: 0 })
    const body = await read(request)
    if (!Array.isArray(body.events)) return json({ error: 'events' }, { status: 400 })
    const sent = body.events.slice(0, MOST) as unknown[]
    const signedIn = !!sessionOf(request)
    const now = Date.now()
    const events: Tracked[] = []
    for (const one of sent) {
      const given = one as { at?: unknown; level?: unknown } | null
      if (!given || typeof given !== 'object') continue
      const at = typeof given.at === 'number' && given.at > now - LATELY && given.at < now + AHEAD ? given.at : now
      const sound = soundEvent({ ...given, at }, levelFor(signedIn, given.level))
      if (sound) events.push(sound)
    }
    // What was taken, counted: by what it was, and by the level it was taken at
    const counts: Partial<Record<EventName, number>> = {}
    const levels: Partial<Record<Level, number>> = {}
    for (const event of events) {
      counts[event.event] = (counts[event.event] ?? 0) + 1
      levels[event.level] = (levels[event.level] ?? 0) + 1
    }

    // TODO (Shrug's to decide, and then this is where it goes): KEEP `events`.
    //
    // Each is { event, at, level, layout, props? } and holds nothing personal. Nothing is written anywhere
    // yet: there is no table, database or service for them, and none is to be made without Shrug's yes.
    // The places they could be kept, and what each costs, are set out in the report of 1 Dec that came with
    // this file (an Events table in Airtable; Vercel Web Analytics' custom events; a small Postgres from the
    // Vercel Marketplace; a product-analytics service). Whichever it is:
    //   1. write `events` to it here, in one request for the whole batch;
    //   2. add GET /api/dashboard, for the team alone (the rule for who is of the team is Shrug's to choose
    //      too: the desktop site's src/os/account.ts, isTeam), which hands back what the Dashboard draws: the
    //      same sums the demo runs in the browser (the desktop site's src/os/dashboard.ts, `summarise`), over
    //      these events, Orders and Members;
    //   3. record an order here on the server when it is placed (api/order.ts knows of one at first hand),
    //      and stop the page counting them (the desktop site's src/os/shop.ts, countOrders).
    return json({ ok: true, counted: events.length, dropped: sent.length - events.length, counts, levels })
  } catch (error) {
    return trouble('event', error)
  }
}

export const GET = () => json({ error: 'method' }, { status: 405 })
