import type { Row } from './_lib/airtable.js'
import { save, standing } from './_lib/content.js'
import { json, read } from './_lib/http.js'
import { isOwner, memberOf, onTeam } from './_lib/members.js'
import { notedNow } from './_lib/noted.js'
import { APPS, forget, placedIn, seesIn, settingsNow } from './_lib/settings.js'
import { memberAsking } from './_lib/who.js'
import { AS_IT_COMES, askedOf, comesAt, isMove, withChanges, withMoves } from '../shared/settings.js'

// Settings on the real site (the desktop site's src/apps/Settings.tsx; Dom's voice note of 4 Dec, his
// answers of 5 Dec): what Shrug's team has set, kept for everybody. This is the first of it, and the highest
// level he asked for: who sees each app.
//
// Who is answered. Asking what is set, and its History: a member who is signed in and whom Shrug has given
// the Role "Team" (Members → Role), read from Airtable as this is asked. Saving a change to who sees an app:
// one of the team who is an Owner (Role has "Owner" beside "Team"; Dom, 5 Dec: both of the first two are),
// checked against their row as the save is made, whatever the page was told. Anyone who is not of the team is
// refused, and the refusal is the same for all of them and says nothing, as the Dashboard's is.
//
// What is saved. The changes asked for, each an app that can be set and a choice that is one of the six
// (shared/settings.ts): nothing else can be written by this door, whatever is sent to it. Each says what the
// app was set to when it was changed, and if any of them is no longer so, somebody else has saved since:
// nothing is kept, and the page is told what stands now, so that the second to save sees the other's change
// first. A save that is kept is written into History under whoever made it, in the same statement
// (_lib/content.ts), and what is hidden from whom is everybody's within a minute (_lib/settings.ts).
//
// Where an app's icon is (out on the desktop or in the Dock, or in Apps: shared/settings.ts, Place; Dom, 7 Dec)
// is kept in the same piece, beside who sees it, and saved by the same door in the same way; it is any of the
// team's to change, and everybody's desk is told it (api/store.ts, `place`).
//
// The rules inside an app are not here ("Those should stay, those should not be changeable within this
// settings app"), and nothing this door takes is code.

/** What anyone who is not of the team is told. */
const refused = () => json({ error: 'forbidden' }, { status: 403 })

/** One of the team, asking; or the refusal. */
async function teamAsking(request: Request): Promise<{ row: Row } | { refuse: Response }> {
  try {
    const who = await memberAsking(request)
    if ('refuse' in who || !onTeam(who.row)) return { refuse: refused() }
    return { row: who.row }
  } catch (error) {
    // (who is asking could not be found out: they are not shown to be of the team, and are told what anyone is)
    console.error('settings', error)
    return { refuse: refused() }
  }
}

/** What the window is told of what is set: or, where it cannot be read, that. With it, for History, what has
 * been noted of changes kept elsewhere (the products, which are Airtable's: _lib/noted.ts). */
async function told(owner: boolean, more: Record<string, unknown> = {}, status = 200) {
  const now = await settingsNow()
  // (nowhere to keep it yet, README.md: DATABASE_URL. Nothing is set, and the window says a save has nowhere to go)
  if (!now) return json({ sees: {}, place: {}, history: [], notes: [], owner, kept: false, ...more }, { status })
  return json({ sees: now.sees, place: now.place, history: now.history, notes: await notedNow(), owner, kept: true, ...more }, { status })
}

export async function GET(request: Request) {
  const who = await teamAsking(request)
  if ('refuse' in who) return who.refuse
  try {
    return await told(isOwner(who.row))
  } catch (error) {
    console.error('settings', error)
    return json({ error: 'server' }, { status: 503 })
  }
}

export async function POST(request: Request) {
  const who = await teamAsking(request)
  if ('refuse' in who) return who.refuse
  const owner = isOwner(who.row)
  try {
    const asked = askedOf((await read(request)).changes)
    // Who sees an app is an Owner's to change (the scope's two roles: an Editor changes items and copy). Where
    // an app's icon is, out or in Apps, is any of the team's (Dom, 7 Dec: "Niv and team users should be able to
    // drag/drop apps in and out of this folder at will"). A save that is not a list of changes at all is refused
    // as an Editor's was before there were moves: nothing but a move is theirs to send
    if (!owner && (!asked || asked.some((change) => !isMove(change)))) return json({ error: 'owner' }, { status: 403 })
    if (!asked) return json({ error: 'changes' }, { status: 400 })
    const stands = await standing(APPS)
    if (!stands) return json({ error: 'unkept' }, { status: 503 })
    const sees = seesIn(stands.value)
    const place = placedIn(stands.value)
    // Each change says what it was made from. One that is no longer so was made from what somebody else has
    // since saved over: nothing is kept, and they are shown what stands
    if (asked.some((change) => (isMove(change) ? (place[change.app] ?? comesAt(change.app)) : (sees[change.app] ?? AS_IT_COMES)) !== change.from)) return await told(owner, { error: 'changed' }, 409)
    const member = memberOf(who.row)
    const moved = withMoves(place, asked)
    // (History has it under their name, as their card has it, and their row in Members: never their address.
    // Where nothing has been moved from where it comes, the piece is as it was before there were places)
    const kept = await save(APPS, { sees: withChanges(sees, asked), ...(Object.keys(moved).length ? { place: moved } : {}) }, stands, { by: member.name || 'The team', member: member.id })
    if (kept === null) return json({ error: 'unkept' }, { status: 503 })
    forget()
    // (somebody else's save came between the reading and the writing: theirs stands, and this one is not kept)
    if (kept === 'changed') return await told(owner, { error: 'changed' }, 409)
    return await told(owner, { ok: true })
  } catch (error) {
    console.error('settings', error)
    return json({ error: 'server' }, { status: 503 })
  }
}
