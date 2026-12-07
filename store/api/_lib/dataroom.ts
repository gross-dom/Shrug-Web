import { add, all, change, F, files, lately, str, T, type Fields, type Row } from './airtable.js'
import { blockedAddress } from './blocked.js'
import { env } from './env.js'
import { displayNameOf, onTeam, rowOf, sameAddress } from './members.js'
import { sessionOf } from './session.js'
import { whoseOf } from './settings.js'
import { folderOf, hiddenIn, isAccess, type Access, type DataroomDesk, type DataroomFile, type DataroomPerson } from '../../shared/dataroom.js'

// The dataroom's list, as Airtable has it (the table Dataroom), and what the server makes of it. What the words
// mean is shared/dataroom.ts; what is asked of the list from outside is api/dataroom.ts.
//
// The dataroom is this same server with DATAROOM=1 set (_lib/env.ts), on the deployment that is the dataroom's
// and on no other. There:
//   - nobody is answered anything until they have logged in (`mayAsk`, which api/[name].ts asks before it hands
//     a request on), and whoever is logged in is asked again each time: their place on the list is read from
//     Airtable as they ask, so someone switched Off is out with their next request;
//   - only someone on the list whose Access is Invited, or one of Shrug's team, may log in, and always by six
//     digits from their inbox (api/start.ts, api/verify.ts): no text, no personal link, and never the test
//     site's way in without a code;
//   - an address that is not on the list is told nothing of that until it has proved its inbox. Then it may
//     ask for access (api/dataroom.ts, `request`), which puts it on the list as Requested for the team to see.
//
// The list is also read on the public site's server, by Settings → Dataroom Access alone (the team), which is
// where it is kept: so that the team can set a desk up before anyone is let in to it.

const D = F.dataroom

/** Everyone on the list, read now. Who may log in is never read from what was kept. */
export const listNow = (): Promise<Row[]> => all(T.dataroom)

const addressOf = (row: Row) => str(row.fields[D.email]).trim().toLowerCase()

/** The row on the list for an address, or null. Where a hand has put an address in twice, the one that lets
 * them in is theirs, and otherwise the earliest. */
export function rowIn(rows: Row[], email: string): Row | null {
  const theirs = rows.filter((row) => sameAddress(addressOf(row), email))
  return theirs.find((row) => accessOf(row) === 'Invited') ?? theirs.sort((a, b) => (a.createdTime ?? '').localeCompare(b.createdTime ?? ''))[0] ?? null
}
export const personRow = async (email: string): Promise<Row | null> => rowIn(await listNow(), email)

/** How a row stands. One with nothing said of it does not let anyone in: Access has to say Invited. */
export const accessOf = (row: Row): Access => {
  const said = str(row.fields[D.access])
  return isAccess(said) ? said : 'Off'
}

const filesOf = (row: Row): DataroomFile[] => files(row.fields[D.files]).map((file, at) => ({ id: file.id ?? `at-${at}`, name: file.filename || 'document.pdf', size: typeof file.size === 'number' ? file.size : 0 }))

/** A person on the list, as Settings is shown them. (`member`: their row in Members, where they have logged in
 * before: it says the level their desk is drawn at.) */
export function personOf(row: Row, member: Row | null = null): DataroomPerson {
  const level = whoseOf(member)
  return {
    id: row.id,
    email: addressOf(row),
    name: str(row.fields[D.name]).trim() || (member ? displayNameOf(member) : ''),
    access: accessOf(row),
    hidden: hiddenIn(str(row.fields[D.hidden])),
    folder: str(row.fields[D.folder]).trim(),
    readme: str(row.fields[D.readme]),
    files: filesOf(row),
    note: str(row.fields[D.note]),
    invited: str(row.fields[D.invited]),
    invitedBy: str(row.fields[D.invitedBy]),
    requested: str(row.fields[D.requested]),
    lastSeen: str(row.fields[D.lastSeen]),
    // (someone who has never logged in is a member once they have: that is the desk they will be shown)
    level: level === 'visitor' ? 'member' : level,
  }
}

/** What someone logged in is told is theirs: the folder on their row, or none (one of the team who is not on
 * the list has none). */
export const deskOf = (person: Row | null): DataroomDesk => ({ folder: person ? folderOf(personOf(person)) : null })

/** Whether someone may be in the dataroom: they are on the list and invited, or they are one of Shrug's team. */
export const mayEnter = (member: Row | null, person: Row | null): boolean => (!!member && onTeam(member)) || (!!person && accessOf(person) === 'Invited')

/** Who an address is to the dataroom, read now: their row in Members (null: none), their row on the list
 * (null: none), and whether they may be in. A blocked address may not, whatever the list says (_lib/blocked.ts). */
export async function entering(email: string, known?: { member: Row | null }): Promise<{ member: Row | null; person: Row | null; may: boolean }> {
  const [blocked, member, person] = await Promise.all([blockedAddress(email), known ? known.member : rowOf(email), personRow(email)])
  return { member, person, may: !blocked && mayEnter(member, person) }
}

/** Notes that someone has just been in, on their row of the list. Never in the way: where it cannot be written, it is not. */
export const seen = (person: Row | null): Promise<unknown> => (person ? change(T.dataroom, person.id, { [D.lastSeen]: new Date().toISOString() }).catch(() => {}) : Promise.resolve())
/** And the same, no more often than every ten minutes: for the answer everyone's desk is drawn from. */
const SEEN_EVERY = 10 * 60_000
export const seenLately = (person: Row | null): Promise<unknown> => {
  const last = person ? Date.parse(str(person.fields[D.lastSeen])) : NaN
  return person && !(Date.now() - last < SEEN_EVERY) ? seen(person) : Promise.resolve()
}

// ---- The door every request comes through (api/[name].ts)

/** What anybody may ask of the dataroom's server without being in: the two steps of logging in, who they are
 * (which answers nobody, and nothing else, to anyone who is not in), logging out, the dataroom's own door (which
 * asks who is asking for itself), and what answers only to something a browser cannot make up: a count of what
 * was opened, the link an email carries to stop such emails, and Stripe's own word of a payment. */
const OPEN = new Set(['start', 'verify', 'store', 'signout', 'dataroom', 'event', 'emails', 'stripe'])

/** Whether a request may be handed on. Outside the dataroom, always. In it, only one of the open doors, or
 * a request from someone who is in: logged in, and still on the list and invited (or of the team).
 * (Someone who was in a moment ago is taken to be in still, by what this server read within the last half
 * minute; nobody is refused by that, only by the list as it is now. So a person just let in is not turned away
 * by a server that read the list before they were, and one switched Off is out within the half minute here, and
 * at once on their desk, which api/store.ts answers from the list as it is.) */
export async function mayAsk(request: Request, name: string): Promise<boolean> {
  if (!env.dataroom || OPEN.has(name)) return true
  const session = sessionOf(request)
  if (!session) return false
  try {
    if (await blockedAddress(session.email)) return false
    const [members, people] = await Promise.all([lately(T.members), lately(T.dataroom)])
    const member = members.find((row) => sameAddress(str(row.fields[F.member.email]), session.email)) ?? null
    if (member && mayEnter(member, rowIn(people, session.email))) return true
    const now = await entering(session.email)
    // (logged in means a row in Members: api/verify.ts makes it. Without one, the list alone lets nobody ask)
    return !!now.member && now.may
  } catch (error) {
    console.error('dataroom: door', error)
    return false
  }
}

// ---- Asking for access

/** Puts an address that has proved its inbox on the list as Requested, with the name it gave and what it wrote;
 * or, where it is on the list and not invited, notes that it has asked (again). Someone already invited is left
 * as they are. Answers the row. */
export async function ask(email: string, said: { name: string; note: string }): Promise<Row> {
  const there = await personRow(email)
  const now = new Date().toISOString()
  if (!there) return add(T.dataroom, { [D.email]: email, [D.access]: 'Requested', [D.requested]: now, ...(said.name ? { [D.name]: said.name } : {}), ...(said.note ? { [D.note]: said.note } : {}) })
  if (accessOf(there) === 'Invited') return there
  const fields: Fields = { [D.access]: 'Requested', [D.requested]: now }
  // (the name the team has for them stays; one is taken from them only where there was none)
  if (said.name && !str(there.fields[D.name]).trim()) fields[D.name] = said.name
  if (said.note) fields[D.note] = said.note
  return change(T.dataroom, there.id, fields)
}
