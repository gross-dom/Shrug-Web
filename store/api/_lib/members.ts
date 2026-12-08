import { add, all, change, F, files, list, num, remove, str, T, type Row } from './airtable.js'
import { phoneOf, POINTS, STANDARD_TIER, STARTING_POINTS, type Member, type Needs, type Picture, type Via } from '../../shared/rules.js'
import { rolesNow } from '../../shared/documents.js'

// The members, as Airtable has them, and as the card and the store are told of them.

export const sameAddress = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The row in Members for an address, or null: they are not on the list. */
export async function rowOf(email: string): Promise<Row | null> {
  const rows = await all(T.members)
  return rows.find((row) => sameAddress(str(row.fields[F.member.email]), email)) ?? null
}

/** Whether a member is on Shrug's list: someone Shrug has given a Role. Anyone else is a standard user.
 * ("Owner" is not one: it says what one of the team may change, `isOwner`, and on its own it is nothing.) */
export const listed = (row: Row) => list(row.fields[F.member.role]).some((role) => role !== 'Owner')

/** Whether a member is one of Shrug's own team: Shrug has given them the Role "Team" (Members → Role). The
 * Dashboard's figures are theirs alone. */
export const onTeam = (row: Row) => list(row.fields[F.member.role]).includes('Team')

/** Whether one of the team is an Owner: their Role has "Owner" beside "Team" (Dom, 5 Dec: two roles, and both
 * of the first two are Owners). An Owner may change who sees an app, prices, the whitelist, who is blocked and
 * who is on the team; the rest of the team may change items and copy. "Owner" without "Team" is nobody. */
export const isOwner = (row: Row) => onTeam(row) && list(row.fields[F.member.role]).includes('Owner')

/** The phone number on a member's row, as it is texted (+14155550134), or null where there is none. */
export const phoneOn = (row: Row): string | null => phoneOf(str(row.fields[F.member.phone]))

/** The row a phone number is on, or null. A number belongs to one account. */
export async function rowByPhone(phone: string): Promise<Row | null> {
  const rows = await all(T.members)
  return rows.find((row) => phoneOn(row) === phone) ?? null
}

/** Whether a member has proved their email is theirs: by a code sent to it, or by their personal link. */
export const confirmed = (row: Row) => str(row.fields[F.member.confirmed]) !== ''

/** Whether someone on Shrug's list is getting in for the first time: their row has never been looked at
 * (Members → Last seen, which the store writes whenever a member opens their card). Shrug made their row, so
 * this, and not the row's making, is when they sign up, and when they are welcomed (emails/send.ts). */
export const firstTime = (row: Row) => listed(row) && str(row.fields[F.member.lastSeen]) === ''

/** Notes that a member has just proved their email. */
export const confirm = (row: Row): Promise<Row> => change(T.members, row.id, { [F.member.confirmed]: new Date().toISOString() })

/** How someone who has a row gets in. With a number on file, by a text to it. But a number only counts for
 * someone on the list once they have confirmed their email: until then a number on their row may have been
 * put there by whoever made an account with that address before Shrug listed it (by paying as a visitor,
 * which proves no address). Anyone else, and anyone with no number, gets in by a code to their inbox; and,
 * having no number, is not logged in until they have proved one (api/verify.ts). */
export const wayIn = (row: Row): 'text' | 'inbox' => (phoneOn(row) && (!listed(row) || confirmed(row)) ? 'text' : 'inbox')

/** A row for someone who is not on the list: a standard user, with a few points to begin with. They have no
 * Role, so they are in no group, and are shown what is for Everyone and nothing else. They are made by a
 * first log-in finished (an inbox proved, and then a number: `phone`, `proved`) or by a payment (buying as a
 * visitor, which proves neither), never by an address alone.
 * (`role`: for an address at a domain on Shrug's list, which has proved its inbox: api/verify.ts,
 * _lib/domains.ts. Its row is made on the list: the Role its domain gives, no fund, and no Tier, which is the
 * silver card. Everything else is as for anyone: the same points to begin with.)
 * (`proved`: the address has been proved by its inbox, which is noted on the row as Email confirmed.) */
export const welcome = (email: string, more: { phone?: string; shipTo?: string; name?: string; role?: string; proved?: boolean } = {}): Promise<Row> =>
  add(T.members, {
    [F.member.email]: email,
    ...(more.role ? { [F.member.role]: [more.role] } : { [F.member.tier]: STANDARD_TIER[0]!.toUpperCase() + STANDARD_TIER.slice(1) }),
    ...(more.role || more.proved ? { [F.member.confirmed]: new Date().toISOString() } : {}),
    // (with points off, shared/rules.ts, an account begins with none, and there is no reason to give for any)
    [F.member.points]: STARTING_POINTS,
    ...(POINTS ? { [F.member.reason]: 'A welcome from Shrug' } : {}),
    [F.member.since]: String(new Date().getUTCFullYear()),
    ...(more.phone ? { [F.member.phone]: more.phone } : {}),
    ...(more.shipTo ? { [F.member.shipTo]: more.shipTo } : {}),
    // (the name they paid under is the name on their card, until they choose another)
    ...(more.name ? { [F.member.displayName]: more.name } : {}),
  })

/** The row for an address, made if there is none: for a payment by a visitor, which makes their account.
 * The page and Stripe may both come to say the payment arrived, at the same moment, and each would make the
 * row: each makes its own first, and only the earlier of the two is kept. `made` says whether it was made now.
 * (And for an address that has finished its first log-in, `phone` and `proved`, with the `role` its domain
 * gives if Shrug has listed it: asked twice at once, one row.) */
export async function rowFor(email: string, more: { phone?: string; shipTo?: string; name?: string; role?: string; proved?: boolean } = {}): Promise<{ row: Row; made: boolean }> {
  const there = await rowOf(email)
  if (there) return { row: there, made: false }
  const mine = await welcome(email, more)
  const same = (await all(T.members)).filter((row) => sameAddress(str(row.fields[F.member.email]), email)).sort((a, b) => a.id.localeCompare(b.id))
  const first = same[0]
  if (first && first.id !== mine.id) {
    await remove(T.members, mine.id).catch(() => {})
    return { row: first, made: false }
  }
  return { row: mine, made: true }
}

/** A member's picture: one of Shrug's faces (kept as a file named for it, face-3.png) or a photo of theirs. */
export function pictureOf(row: Row): Picture | null {
  const file = files(row.fields[F.member.picture])[0]
  if (!file?.url) return null
  const face = /^(face-[a-z0-9-]+)\./i.exec(file.filename ?? '')
  // Airtable's links to a photo last a couple of hours, which is longer than a page is looked at
  return face ? { face: face[1]!.toLowerCase() } : { url: file.thumbnails?.large?.url ?? file.url! }
}

/** The name a member chose for themselves, or none. */
export const displayNameOf = (row: Row) => str(row.fields[F.member.displayName]).trim()

/** What an account still lacks: a number to sign in with, and a name of its own choosing (asked for once, with a picture). */
export const needsOf = (row: Row): Needs => ({ phone: !phoneOn(row), profile: !displayNameOf(row) })

export function memberOf(row: Row): Member {
  // The name they chose is the one shown; until they choose one, the name Shrug has for them
  const name = displayNameOf(row) || str(row.fields[F.member.name]).trim()
  return {
    id: row.id,
    name,
    first: name.split(/\s+/)[0] ?? '',
    // (Owner says what one of the team may change, `isOwner`: it is not a kind of member, and is not on a card)
    roles: list(row.fields[F.member.role]).filter((role) => role !== 'Owner'),
    funds: list(row.fields[F.member.funds]),
    // (the roles they hold for documents, Members → Roles: shared/documents.ts)
    sees: rolesNow(list(row.fields[F.member.sees])),
    tier: str(row.fields[F.member.tier]).toLowerCase(),
    points: num(row.fields[F.member.points]) ?? 0,
  }
}

/** A member as they are told of themselves: all but the roles they hold for documents (Members → Roles), which
 * are Shrug's names for groups of people, kept on the server, where the rule that reads them is. */
export const shownOf = ({ sees: _sees, ...member }: Member): Omit<Member, 'sees'> => member

/** What the card is told: the member, and what is printed on their card. */
export function cardOf(row: Row) {
  // (the roles they hold for documents are the server's to read and are not told to them: `shownOf`)
  const member = shownOf(memberOf(row))
  const number = num(row.fields[F.member.number])
  const since = parseInt(str(row.fields[F.member.since]), 10)
  return {
    name: member.name,
    first: member.first,
    roles: member.roles,
    funds: member.funds,
    tier: member.tier,
    points: member.points,
    number: number === null ? '' : String(number).padStart(3, '0'),
    since: Number.isFinite(since) ? since : null,
    reason: str(row.fields[F.member.reason]) || null,
    emails: row.fields[F.member.noEmails] !== true,
    email: str(row.fields[F.member.email]),
    shipTo: str(row.fields[F.member.shipTo]).trim(),
    picture: pictureOf(row),
  }
}

/** An address as it is kept on file: a few lines, none of them long, nothing else. */
export const tidied = (shipTo: unknown) =>
  typeof shipTo === 'string'
    ? shipTo
        .split('\n')
        .map((line) => line.trim().slice(0, 120))
        .filter(Boolean)
        .slice(0, 6)
        .join('\n')
    : ''

/** Keeps an address on a member's row, for their next order. */
export const keepAddress = (row: Row, shipTo: string) => change(T.members, row.id, { [F.member.shipTo]: shipTo })

/** The answer to "who am I", for a member: their card, the balance they last saw, what their account still
 * lacks, and how they got in. Looking counts as seeing. */
export async function answerFor(row: Row, via: Via) {
  const seen = num(row.fields[F.member.seenPoints])
  const member = cardOf(row)
  await change(T.members, row.id, { [F.member.seenPoints]: member.points, [F.member.lastSeen]: new Date().toISOString() }).catch(() => {})
  // The card is told what it always was: an address is the store's business, and is not sent to it
  const { shipTo: _shipTo, ...card } = member
  // What they have spent, on every order that was not refunded: the card prints it with their balance, so
  // that the figure on it is every point they have been awarded and only ever goes up
  const spent = await all(T.orders)
    .then((orders) => orders.filter((order) => list(order.fields[F.order.member]).includes(row.id) && str(order.fields[F.order.status]) !== 'Refunded').reduce((sum, order) => sum + Math.max(0, num(order.fields[F.order.points]) ?? 0), 0))
    .catch(() => 0)
  // (an Owner is told that they are one, which is what puts the Owner's parts of Settings in front of them.
  // It opens nothing by being said: every change is checked against their row when it is made)
  return { status: 'member' as const, member: card, spent, seenPoints: seen, needs: needsOf(row), via, ...(isOwner(row) ? { owner: true as const } : {}) }
}
