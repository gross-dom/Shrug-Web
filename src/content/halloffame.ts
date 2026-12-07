import { filedId, FILED_UNDER } from '../../store/shared/lists/halloffame'
import { beginsWith, type Post } from '../../store/shared/tweet'
import { drawHall, FAMED, keyOf, type Famed, type Thing } from '../data/halloffame'
import type { Adapter, Item } from '../os/content'

/** What the site was built with, by id: a thing keeps everything but what it is filed under (its words, its
 * pictures, who posted it and how it was liked are X's, and are never changed here). */
const BUILT = new Map<string, Thing>()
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

// Hall of Fame: its categories, and the posts filed under each. They are two lists, and the window is made of
// both: so each is kept here as it was last set, and the window's posts are made again from the two.

/** The two lists as last set; null: as built. */
let categoriesSet: Item[] | null = null
let postsSet: Item[] | null = null
const BUILT_CATEGORIES: Item[] = FILED_UNDER.map((name) => ({ id: filedId(name), shown: true, name }))
const builtPosts = (): Item[] => {
  for (const thing of FAMED) if (!BUILT.has(keyOf(thing))) BUILT.set(keyOf(thing), thing)
  return [...BUILT.values()].map((thing) => ({ id: keyOf(thing), shown: true, about: filedId(thing.about), by: thing.by.name, words: begins(thing), post: '' }))
}
let BUILT_POSTS: Item[] | null = null

function remake() {
  // (a post filed under a category that is hidden, or gone, is not in the window until it is filed again)
  const named = new Map((categoriesSet ?? BUILT_CATEGORIES).map((category) => [category.id, String(category.name)]))
  drawHall(
    (postsSet ?? (BUILT_POSTS ??= builtPosts())).flatMap((item) => {
      const about = named.get(String(item.about))
      if (!about) return []
      const added = addedOf(item.post)
      if (added) return [{ ...added, about } satisfies Famed]
      const was = BUILT.get(item.id)
      return was ? [{ ...was, about }] : []
    }),
  )
}

/** Hall of Fame: the categories, their names and their order here. A new one is in the window once a post is
 * filed under it; the window lists them by how many posts each has. */
export const categories: Adapter = {
  id: 'halloffame.categories',
  built: () => BUILT_CATEGORIES.map((category) => ({ ...category })),
  draw: (items) => {
    categoriesSet = items
    remake()
  },
}

/** Hall of Fame: the posts (data/halloffame.ts), by what each is known by (a post's number on X, or the name
 * the tool gave words with no post behind them). Nothing can be typed in; a post can be added by its link,
 * hidden, removed, re-arranged and filed under another category. */
export const halloffame: Adapter = {
  id: 'halloffame.posts',
  built: () => (BUILT_POSTS ??= builtPosts()).map((post) => ({ ...post })),
  draw: (items) => {
    postsSet = items
    remake()
  },
}
