import { keepEvents } from './_lib/events.js'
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
// It reads each one with care, says for itself what level it was done at, and keeps what it took: a row to an
// event, in a small Postgres of the site's own (_lib/events.ts; Dom, 2 Dec: there, and not in Airtable, so
// that this traffic is never on the base the store depends on). A row is the event and nothing else: nothing
// of the request that brought it is written, no address, no IP, no user agent, no cookie. The Dashboard's
// figures are summed from those rows, for Shrug's team alone (api/dashboard.ts).
//
// Where there is no database yet (DATABASE_URL is not set), or it is down or slow, the events are taken and
// counted and kept nowhere, and the answer is the same but for `kept`. The page is never told a count failed:
// it does not look at the answer, and does not send anything twice (the desktop site's src/os/track.ts).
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

    // Kept: the whole batch in one statement. Each is { event, at, level, layout, props? } and holds nothing
    // personal. (`kept` is how many were: none where there is no database, or it could not be reached.)
    const kept = await keepEvents(events)
    // Still to do, and not here: an order is counted by the page that sees it placed (the desktop site's
    // src/os/shop.ts, countOrders). api/order.ts knows of one at first hand, and is the one to record it;
    // the page's count then goes. (The Dashboard's money and orders do not wait on that: they are read from
    // Orders itself, never from an event.)
    return json({ ok: true, counted: events.length, dropped: sent.length - events.length, counts, levels, kept })
  } catch (error) {
    return trouble('event', error)
  }
}

export const GET = () => json({ error: 'method' }, { status: 405 })
