import { all, F, list, num, str, T, type Row } from './_lib/airtable.js'
import { blockedAddress } from './_lib/blocked.js'
import { eventsBetween } from './_lib/events.js'
import { json } from './_lib/http.js'
import { confirmed, listed, onTeam, sameAddress } from './_lib/members.js'
import { sessionOf } from './_lib/session.js'
import { accountAt, bucketsOf, RANGES, saleOf, summarise, zoneNamed, type Range, type Sale, type Source } from '../shared/dashboard.js'

// The Dashboard's figures on the real site (the desktop site's src/apps/Dashboard.tsx; Dom, 1 Dec: "How do we
// look at this?"), for Shrug's team and for nobody else.
//
// Who is answered. A member who is signed in and whom Shrug has given the Role "Team" (Members → Role; `onTeam`,
// _lib/members.ts), read from Airtable as this is asked, so taking the Role away shuts it at once. Anyone
// else is refused, and the refusal is the same for all of them and says nothing: not whether there is a
// Dashboard, nor whether they were known, nor why. It is the same if it could not be found out who is asking.
//
// What is answered: what the window draws for a range (today, 7 days, 30 days), and no more. The sums are
// `summarise` (shared/dashboard.ts), the very code the demo runs in the browser over its own events, run here
// over everyone's:
//   - the events in the range, from Postgres (_lib/events.ts);
//   - what the Dashboard takes from the store's own record and never from an event, from Airtable: money and
//     orders from Orders (an order is a record, and an event only a note that one was seen), the members
//     there are at each level from Members, and the photos waiting for approval from Photos.
// So the rows are read and summed here, in code, and nothing is counted in SQL: there is one definition of
// each figure, and it is the one the demo's checks hold. It costs a read of every event in the range each
// time the Dashboard is opened or its range chosen, which is nothing to notice at thousands of events a day
// and wants thinking about again at hundreds of thousands (README.md, "The events store").
//
// The answer is figures: counts, sums, and the last few events, none of which says who did anything. The
// server keeps UTC and whoever is looking does not, so the page says which time zone it keeps (`zone`), and
// "today" and each day of the range are theirs.

/** What anyone who is not of the team is told. */
const refused = () => json({ error: 'forbidden' }, { status: 403 })

/** Whether anything is written in a cell: some words, or a link to a row or more. */
const filled = (value: unknown) => (typeof value === 'string' ? value.trim() !== '' : Array.isArray(value) && value.length > 0)

/** Orders, as sales. What kind of thing each was is its product's to say (Products → Kind), whatever has
 * become of the product since: one that is now Hidden was sold all the same. */
function salesOf(orders: Row[], products: Row[]): Sale[] {
  const kinds = new Map(products.map((row) => [row.id, str(row.fields[F.product.kind]) || 'Other']))
  return orders.flatMap((row): Sale[] => {
    const f = row.fields
    // (an order with a referral is counted as that, whatever was typed to make it; any other with a code, as a code)
    const promo = filled(f[F.order.referredBy]) ? 'referral' : filled(f[F.order.code]) ? 'code' : 'none'
    const sale = saleOf({ placed: str(f[F.order.placed]) || row.createdTime, status: str(f[F.order.status]), paid: num(f[F.order.paid]) ?? 0, points: num(f[F.order.points]) ?? 0, promo }, kinds.get(list(f[F.order.product])[0] ?? ''))
    return sale ? [sale] : []
  })
}

/** The accounts there are at each level, by the Role on each row of Members. */
function membersOf(members: Row[]): Source['members'] {
  const count = { member: 0, whitelisted: 0, lp: 0 }
  for (const row of members) {
    const at = accountAt({ roles: list(row.fields[F.member.role]), listed: listed(row), proved: confirmed(row) })
    if (at) count[at]++
  }
  return count
}

export async function GET(request: Request) {
  let members: Row[]
  try {
    const session = sessionOf(request)
    // (nobody signed in; or an address that has been blocked, which is nobody: _lib/blocked.ts)
    if (!session || (await blockedAddress(session.email))) return refused()
    members = await all(T.members)
    const asking = members.find((row) => sameAddress(str(row.fields[F.member.email]), session.email))
    if (!asking || !onTeam(asking)) return refused()
  } catch (error) {
    // (who is asking could not be found out: they are not shown to be of the team, and are told what anyone is)
    console.error('dashboard', error)
    return refused()
  }
  try {
    const asked = new URL(request.url).searchParams
    const range = RANGES.find((one) => one.id === asked.get('range'))?.id as Range | undefined
    if (!range) return json({ error: 'range' }, { status: 400 })
    const zone = zoneNamed(asked.get('zone'))
    const now = Date.now()
    // (the range begins where the sums will say it does: there is one place that says)
    const from = bucketsOf(range, now, zone)[0]!.from
    const [events, orders, products, photos] = await Promise.all([eventsBetween(from, now), all(T.orders), all(T.products), all(T.photos)])
    // Nowhere to keep events yet (README.md: DATABASE_URL): there are no figures to give, and noughts would be taken for them
    if (!events) return json({ error: 'unkept' }, { status: 503 })
    const waiting = photos.filter((row) => str(row.fields[F.photo.status]) === 'Waiting').length
    return json({ figures: summarise({ events, sales: salesOf(orders, products), members: membersOf(members), waiting }, range, now, zone) })
  } catch (error) {
    // (the database or Airtable did not answer: said plainly to the page, which says the figures cannot be had; in full to the log)
    console.error('dashboard', error)
    return json({ error: 'server' }, { status: 503 })
  }
}
