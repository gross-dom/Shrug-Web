import { all, lately, T } from './_lib/airtable.js'
import { blockedAddress } from './_lib/blocked.js'
import { ordersFor, shelvesFor, shelvesForAVisitor, updatesFor, updatesForAVisitor } from './_lib/catalogue.js'
import { deskOf, entering, personOf, seenLately } from './_lib/dataroom.js'
import { tailoredFor } from './_lib/domains.js'
import { env } from './_lib/env.js'
import { json } from './_lib/http.js'
import { noSessionCookie, provedOf, sessionOf } from './_lib/session.js'
import { cardOf, isOwner, memberOf, needsOf, rowOf, shownOf } from './_lib/members.js'
import { hiddenFor, placedLately } from './_lib/settings.js'
import { trouble } from './_lib/who.js'
import { addressIn } from '../shared/domains.js'
import type { Product } from '../shared/rules.js'

// Everything the pages are drawn from, for whoever is asking. A visitor (nobody signed in) is shown the
// store: what is for Everyone, at its price, and nothing of anybody's; and the updates anyone is shown (the
// ones that are for anyone, to read, and the listed ones by name, closed). A member is shown what is in the
// store for them, the updates they are shown (documents are not for sale and are not among the products: an
// LP's are an LP's alone), what they have ordered, and their card, balance and address.
//
// Either is told that the store takes a code or a referral email at checkout (`promos`: api/promo.ts reads
// one), which is what puts the field for it there.
//
// Either is told which apps are not there for them (`hidden`: what Shrug's team has set in Settings,
// _lib/settings.ts, for someone at their level; and nothing of who each is there for). The desk draws its Dock
// and its icons by it. One of the team who is an Owner is told that too (`owner`), which is what puts the
// Owner's parts of Settings in front of them: it opens nothing by being said (api/settings.ts checks their row).
//
// What the store holds is shown as it was read within the last half minute (_lib/airtable.ts, `lately`): this
// is the page everyone opens, and it is not what anything is bought by (api/pay.ts and api/order.ts read it
// again, then). Who is asking, and what they have ordered, are read now.
// The dataroom (DATAROOM=1, _lib/env.ts and _lib/dataroom.ts; Dom, 7 Dec: "the front end on load will bring up
// that logged out screen"). There, nobody is shown anything until they are in: whoever is not logged in, or is
// and is not (or is no longer) on the list and invited, is answered that the desk is locked and nothing of what
// the site holds; and whoever is in is answered as a member is anywhere, with what is theirs alone besides
// (`dataroom`: their folder) and with the apps the team has left off their desk hidden too.
//
// Either is told what the stores put first for them (`view`; Dom, 9 Dec: "specific views in the VIP app … for the
// whitelisted domains"; and 23 Dec, once .VIP showed no products: "Apply in stores"; shared/views.ts, `shelfFirst`),
// where their address is on the whitelist, by itself or by its domain,
// and its row's view puts anything first: the chairs nearest its brand colours, and the art and the books that
// have to do with it, by their ids. A member is told by the address they are logged in with. A visitor is told
// by the address they gave .VIP, which the page sends in a header (X-Viewing-As: it is an address, and is kept
// out of the request's own address, which is logged): it is not a log-in and proves nothing, and all it changes
// is which things come first. (It is also what one of the team is shown when they look at .VIP as somebody
// else: that is asked as a visitor would ask it.) The dataroom tells nobody who is not in anything, this too.

/** What .VIP puts first for an address, for the answer; nothing said where it is nothing. A whitelist that
 * cannot be read just now leaves the store as it is for everyone: it is no reason to answer nobody. */
const tailoredTo = async (email: string | null, products: readonly Product[]) => {
  if (!email) return {}
  const view = await tailoredFor(email, products).catch((error: unknown) => (console.error('store: view', error), null))
  return view ? { view } : {}
}

/** The apps whose icons Shrug's team has moved from where they come, out of Apps or into it (Settings; Dom,
 * 7 Dec), for the answer: everybody's desk is the same in this, whoever they are. Where none has been, nothing
 * is said of it. */
const moved = async () => {
  const place = await placedLately()
  return Object.keys(place).length ? { place } : {}
}

/** A read begun before it is waited for. Whoever waits for it is told if it fails; begun and never waited for
 * (the answer was made without it), its failing is nobody's and nothing is said of it. */
const begun = <A>(read: Promise<A>): Promise<A> => (read.catch(() => {}), read)

export async function GET(request: Request) {
  try {
    const session = sessionOf(request)
    // What the answer is made of is asked for together, and not one thing after the other (Dom, 8 Dec: "Improve
    // loading time and loading state for Own app"): what the store holds and what is set in Settings, for
    // anybody; and for a browser with a session who is blocked, their row and the orders too. Each was a round
    // trip of its own, begun when the one before it had come back, and a member waited for five of them. The
    // same things are read, as lately as they were: they are only waited for together.
    begun(lately(T.products))
    void placedLately()
    const orderRows = session ? begun(all(T.orders)) : undefined
    const [blocked, found] = session ? await Promise.all([blockedAddress(session.email), rowOf(session.email)]) : [false, null]
    const row = blocked ? null : found
    // Nobody signed in, or someone whose row has been taken out of Members or whose address has been blocked
    // (_lib/blocked.ts): a visitor, with no session.
    // (`proved`: this browser has proved an address and not yet given the number that finishes its log-in,
    // _lib/session.ts. The page is told which address and how, and nothing else of it: it is what lets the
    // sheet ask someone who arrived by their personal link for a number at once. They are a visitor still.)
    const proved = row ? null : provedOf(request)
    const room = env.dataroom ? (row ? await entering(session!.email, { member: row }) : { member: null, person: null, may: false }) : null
    if (room && !room.may) return json({ status: 'visitor', locked: true, products: [], updates: [], hidden: [] }, { headers: { 'Set-Cookie': noSessionCookie() } })
    if (!row) {
      const shelves = await shelvesForAVisitor(lately)
      return json({ status: 'visitor', products: shelves, updates: await updatesForAVisitor(lately), stripeKey: env.stripePublic, promos: true, hidden: await hiddenFor(null), ...(await moved()), ...(proved ? { proved } : {}), ...(await tailoredTo(addressIn(request.headers.get('x-viewing-as')), shelves)) }, { headers: { 'Set-Cookie': noSessionCookie() } })
    }
    if (room) await seenLately(room.person)
    const member = memberOf(row)
    const { products, rows } = await shelvesFor(member, lately)
    const { orders } = await ordersFor(member.id, rows, orderRows)
    const card = cardOf(row)
    const shown = products.filter((product) => product.kind !== 'Document')
    return json({
      status: 'member',
      member: { ...shownOf(member), number: card.number, since: card.since, reason: card.reason, emails: card.emails, email: card.email, shipTo: card.shipTo, picture: card.picture },
      needs: needsOf(row),
      via: session!.via,
      products: shown,
      updates: updatesFor(member, rows, orders),
      orders,
      stripeKey: env.stripePublic,
      promos: true,
      hidden: room?.person ? [...new Set([...(await hiddenFor(row)), ...personOf(room.person).hidden])] : await hiddenFor(row),
      ...(await moved()),
      ...(isOwner(row) ? { owner: true as const } : {}),
      ...(await tailoredTo(session!.email, shown)),
      ...(room ? { dataroom: deskOf(room.person) } : {}),
    })
  } catch (error) {
    return trouble('store', error)
  }
}
