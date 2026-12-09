import { latest, standingAll, type Past } from './content.js'
import { changesIn, itemsIn, KEYS, SAVES, type Item, type Saved } from '../../shared/content.js'
import { collectionOf } from '../../shared/lists/index.js'

// The things each app shows, as Shrug's team has set them in Settings (api/content.ts; what a list is, and
// what can be in one, is shared/content.ts). Each list the team has saved is one piece of content
// (_lib/content.ts) under "items:" and its name: the whole list, in its order. A list nobody has saved is not
// here at all, and the site shows what it was built with.
//
// Everybody's desk reads the saved lists as it opens, so they are read from the database once in half a
// minute and kept in between, as who sees each app is (_lib/settings.ts): a save is everybody's within a
// minute, and a visitor arriving costs the database nothing. Where they cannot be read, what was last read
// stands; and where nothing ever was, nothing is saved and the site is as it was built.

const PREFIX = KEYS.slice(0, -1)

/** What a piece holds, as a list of things: read with care, by the list's own fields. */
const listIn = (key: string, value: unknown): { id: string; items: Item[] } | null => {
  const collection = collectionOf(key.slice(PREFIX.length))
  const items = collection && itemsIn(collection, (value as { items?: unknown } | null)?.items)
  return collection && items ? { id: collection.id, items } : null
}

/** Every saved list, read now, with the version it is. Null where there is no database; it throws where there
 * is one that cannot be read. */
export async function listsNow(): Promise<{ content: Record<string, Item[]>; versions: Record<string, number> } | null> {
  const rows = await standingAll(KEYS)
  if (!rows) return null
  const content: Record<string, Item[]> = {}
  const versions: Record<string, number> = {}
  for (const row of rows) {
    const list = listIn(row.key, row.value)
    if (!list) continue
    content[list.id] = list.items
    versions[list.id] = row.version
  }
  return { content, versions }
}

/** What anybody is shown of a list: the things that are shown, and nothing of the ones being prepared. */
const shownOf = (content: Record<string, Item[]>) => Object.fromEntries(Object.entries(content).map(([id, items]) => [id, items.filter((item) => item.shown)]))

const KEEP = 30_000
let had: { at: number; lists: Promise<Record<string, Item[]>> } | null = null
let last: Record<string, Item[]> = {}

/** The saved lists as anybody is shown them, as they were read within the last half minute. It never throws. */
export function publishedLately(): Promise<Record<string, Item[]>> {
  const now = Date.now()
  if (had && now - had.at < KEEP) return had.lists
  const lists = listsNow()
    .then((stands) => (last = stands ? shownOf(stands.content) : {}))
    .catch((error: unknown) => {
      console.error('content: not read', error)
      return last
    })
  had = { at: now, lists }
  return lists
}

/** What was read is forgotten: this instance has just saved, and the next to ask reads again. */
export const forget = () => void (had = null)

/** History, as the window lists it: the newest saves of any list, each with what it changed. Null where there
 * is no database. */
export async function savesLately(): Promise<Saved[] | null> {
  const past = await latest(KEYS, SAVES)
  return past ? savesOf(past) : null
}

/** Saves of lists as History lists them, each with what it changed. (One of a list this server does not know is
 * left out.) */
export function savesOf(past: (Past & { key: string })[]): Saved[] {
  const saves: Saved[] = []
  for (const one of past) {
    const collection = collectionOf(one.key.slice(PREFIX.length))
    if (!collection) continue
    const was = itemsIn(collection, (one.was as { items?: unknown } | null)?.items) ?? []
    const became = itemsIn(collection, (one.became as { items?: unknown } | null)?.items) ?? []
    saves.push({ id: one.id, at: one.at, by: one.by, collection: collection.id, what: changesIn(collection, was, became) })
  }
  return saves
}

export { listIn }
