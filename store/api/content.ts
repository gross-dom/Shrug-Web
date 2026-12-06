import type { Row } from './_lib/airtable.js'
import { save, saveOf, standing } from './_lib/content.js'
import { json, read } from './_lib/http.js'
import { forget, listIn, listsNow, publishedLately, savesLately } from './_lib/items.js'
import { isOwner, memberOf, onTeam } from './_lib/members.js'
import { memberAsking } from './_lib/who.js'
import { checkItems, itemsIn, keyOf, sameItems } from '../shared/content.js'
import { collectionOf } from '../shared/lists/index.js'

// The things each app shows, set in Settings (the desktop site's src/apps/Settings.tsx; Dom's voice note of
// 4 Dec, and his note of 6 Dec: "Niv needs to be able to add/change/delete/re-arrange/and view by tomorrow,
// and have his changes impact the actual website"). What a list is, and what can be in one, is
// shared/content.ts; where it is kept, _lib/content.ts and _lib/items.ts.
//
// Three things are asked here.
//   GET                  anybody: every list the team has saved, as the site shows it (the things that are
//                        shown, in their order). A list nobody has saved is not in it: the site shows what it
//                        was built with. It is what the desk reads as it opens.
//   GET ?team=1          one of Shrug's team (Members → Role has "Team", read from Airtable as this is asked):
//                        the same lists whole, with what is being prepared out of sight, the version each is,
//                        and History. `?change=` and a save's number: what that list held before that save,
//                        for putting it back.
//   POST                 one of Shrug's team, an Editor or an Owner (the scope's two roles: items are an
//                        Editor's to change; who sees an app is an Owner's, api/settings.ts): one list, whole,
//                        as it is to stand, and the version it was made from.
//
// What is saved. A list this server knows (shared/lists), every thing in it weighed against the list's own
// fields, each by its kind and its limit: nothing else can be written by this door, whatever is sent to it,
// and nothing it takes is code. A save made from a version that no longer stands is not kept: whoever made
// it is told what stands now. A save that is kept is in History under whoever made it (their name, and their
// row in Members: never their address), in the same statement, and is everybody's within a minute.
//
// Anyone who is not of the team is refused the team's part, and the refusal is the same for all of them.

const refused = () => json({ error: 'forbidden' }, { status: 403 })

async function teamAsking(request: Request): Promise<{ row: Row } | { refuse: Response }> {
  try {
    const who = await memberAsking(request)
    if ('refuse' in who || !onTeam(who.row)) return { refuse: refused() }
    return { row: who.row }
  } catch (error) {
    console.error('content', error)
    return { refuse: refused() }
  }
}

/** What the team's window is told: or, where there is nowhere to keep anything, that. */
async function told(row: Row, more: Record<string, unknown> = {}, status = 200) {
  const [now, saves] = await Promise.all([listsNow(), savesLately()])
  const owner = isOwner(row)
  if (!now || !saves) return json({ content: {}, versions: {}, history: [], owner, kept: false, ...more }, { status })
  return json({ content: now.content, versions: now.versions, history: saves, owner, kept: true, ...more }, { status })
}

export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams
  if (!asked.has('team') && !asked.has('change')) return json({ content: await publishedLately() })
  const who = await teamAsking(request)
  if ('refuse' in who) return who.refuse
  try {
    if (asked.has('change')) {
      const one = await saveOf(asked.get('change') ?? '')
      const list = one && listIn(one.key, one.was)
      return list ? json({ collection: list.id, items: list.items }) : json({ error: 'gone' }, { status: 404 })
    }
    return await told(who.row)
  } catch (error) {
    console.error('content', error)
    return json({ error: 'server' }, { status: 503 })
  }
}

export async function POST(request: Request) {
  const who = await teamAsking(request)
  if ('refuse' in who) return who.refuse
  try {
    const body = await read(request)
    const collection = collectionOf(body.collection)
    if (!collection) return json({ error: 'collection' }, { status: 400 })
    const checked = checkItems(collection, body.items)
    if ('problem' in checked) return json({ error: 'items', ...checked }, { status: 400 })
    const key = keyOf(collection.id)
    const stands = await standing(key)
    if (!stands) return json({ error: 'unkept' }, { status: 503 })
    // It says which version it was made from. One that no longer stands was made from what somebody else has
    // since saved over: nothing is kept, and they are shown what stands
    if (body.from !== stands.version) return await told(who.row, { error: 'changed', collection: collection.id }, 409)
    // (a list nobody has saved yet was made from what the site was built with, which only the desk knows: it
    // says what that was, so that History can say what this first save changed, and can put it back)
    const from = stands.version === 0 ? { version: 0, value: { items: itemsIn(collection, body.base) ?? [] } } : stands
    const was = itemsIn(collection, (from.value as { items?: unknown } | null)?.items) ?? []
    if (sameItems(was, checked.items)) return await told(who.row, { ok: true, collection: collection.id })
    const member = memberOf(who.row)
    const kept = await save(key, { items: checked.items }, from, { by: member.name || 'The team', member: member.id })
    if (kept === null) return json({ error: 'unkept' }, { status: 503 })
    forget()
    if (kept === 'changed') return await told(who.row, { error: 'changed', collection: collection.id }, 409)
    return await told(who.row, { ok: true, collection: collection.id })
  } catch (error) {
    console.error('content', error)
    return json({ error: 'server' }, { status: 503 })
  }
}
