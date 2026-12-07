import { filedId, FILED_UNDER } from '../../store/shared/lists/halloffame'
import { beginsWith, type Post } from '../../store/shared/tweet'
import { drawHall, FAMED, keyOf, type Famed, type Thing } from '../data/halloffame'
import type { Adapter } from '../os/content'

/** What the site was built with, by id: a thing keeps everything but what it is filed under (its words, its
 * pictures, who posted it and how it was liked are X's, and are never changed here). */
const BUILT = new Map<string, Thing>()
/** Each company a thing can be filed under, by its id among the choices. */
const FILED = new Map(FILED_UNDER.map((name) => [filedId(name), name]))
/** The start of what a thing says, to tell it by in Settings. */
const begins = (thing: Thing) => beginsWith(thing.text)

/** A post added in Settings by its link (“+ Add Tweet…”, src/apps/settings-importers.tsx): kept whole in the
 * thing, as X set it out when it was added. */
const addedOf = (raw: unknown): Post | null => {
  if (typeof raw !== 'string' || !raw) return null
  try {
    return JSON.parse(raw) as Post
  } catch {
    return null
  }
}

/** Hall of Fame: the posts (data/halloffame.ts), by what each is known by (a post's number on X, or the name
 * the tool gave words with no post behind them). Nothing can be typed in; a post can be added by its link,
 * hidden, removed, re-arranged and filed under another of the companies. */
export const halloffame: Adapter = {
  id: 'halloffame.posts',
  built: () => {
    for (const thing of FAMED) BUILT.set(keyOf(thing), thing)
    return FAMED.map((thing) => ({ id: keyOf(thing), shown: true, about: filedId(thing.about), by: thing.by.name, words: begins(thing), post: '' }))
  },
  draw: (items) =>
    drawHall(
      items.flatMap((item) => {
        const added = addedOf(item.post)
        if (added) return [{ ...added, about: FILED.get(String(item.about)) ?? FILED_UNDER[0]! } satisfies Famed]
        const was = BUILT.get(item.id)
        return was ? [{ ...was, about: FILED.get(String(item.about)) ?? was.about }] : []
      }),
    ),
}
