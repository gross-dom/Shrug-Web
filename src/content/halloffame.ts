import { filedId, FILED_UNDER, handleOf, MOST_VOICES } from '../../store/shared/lists/halloffame'
import { beginsWith, type Post } from '../../store/shared/tweet'
import { drawHall, drawVoices, FAMED, keyOf, VOICES, type Famed, type Thing, type Voice } from '../data/halloffame'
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

/** "Who's talking" as the site was built: the five whose posts here were liked the most. */
const BUILT_VOICES: Item[] = VOICES.slice(0, MOST_VOICES).map((voice) => ({ id: `x.${voice.handle.toLowerCase()}`, shown: true, name: voice.name, handle: `@${voice.handle}`, picture: '' }))
/** Whether the list is as it was built: then it goes on following the posts, as it did before it could be set. */
const asBuilt = (items: Item[]) => items.length === BUILT_VOICES.length && items.every((item, i) => (['id', 'name', 'handle', 'picture'] as const).every((field) => item[field] === BUILT_VOICES[i]![field]))
/** Hall of Fame: who is listed under "Who's talking" (Dom, 8 Dec), in this order. Someone who has posted here
 * keeps their picture and the mark after their name (data/halloffame.ts); anyone else has the picture given here. */
export const voices: Adapter = {
  id: 'halloffame.voices',
  built: () => BUILT_VOICES.map((voice) => ({ ...voice })),
  draw: (items) =>
    drawVoices(
      asBuilt(items)
        ? null
        : items.flatMap((item): Voice[] => {
            const handle = handleOf(String(item.handle))
            return handle ? [{ name: String(item.name), handle, picture: String(item.picture) }] : []
          }),
    ),
}
