import { filedId, FILED_UNDER } from '../../store/shared/lists/halloffame'
import { drawHall, FAMED, keyOf, type Thing } from '../data/halloffame'
import type { Adapter } from '../os/content'

/** What the site was built with, by id: a thing keeps everything but what it is filed under (its words, its
 * pictures, who posted it and how it was liked are X's, and are never changed here). */
const BUILT = new Map<string, Thing>()
/** Each company a thing can be filed under, by its id among the choices. */
const FILED = new Map(FILED_UNDER.map((name) => [filedId(name), name]))
/** The start of what a thing says, to tell it by in Settings. */
const begins = (thing: Thing) => {
  const words = [...thing.text.map((run) => run.t).join('').replace(/\s+/g, ' ').trim()]
  return words.length > 100 ? `${words.slice(0, 100).join('').trimEnd()}…` : words.join('')
}

/** Hall of Fame: the posts (data/halloffame.ts), by what each is known by (a post's number on X, or the name
 * the tool gave words with no post behind them). Nothing can be added; a post can be hidden, removed,
 * re-arranged and filed under another of the companies. */
export const halloffame: Adapter = {
  id: 'halloffame.posts',
  built: () => {
    for (const thing of FAMED) BUILT.set(keyOf(thing), thing)
    return FAMED.map((thing) => ({ id: keyOf(thing), shown: true, about: filedId(thing.about), by: thing.by.name, words: begins(thing) }))
  },
  draw: (items) =>
    drawHall(
      items.flatMap((item) => {
        const was = BUILT.get(item.id)
        return was ? [{ ...was, about: FILED.get(String(item.about)) ?? was.about }] : []
      }),
    ),
}
