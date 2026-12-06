import { drawEditions, EDITIONS } from '../data/editions'
import { addressOf, drawPictures, PICTURES, type Pictures } from '../data/netflix'
import type { Adapter, Item } from '../os/content'
import { each, slug } from './ids'

const base = import.meta.env.BASE_URL
/** What each title goes by (editions.ts, `of`), by its id here: only a title there is can be drawn. */
const OF = new Map<string, string>()

/** Netflix: the Library's titles (data/editions.ts, data/netflix.ts). Closed: a title is an edition made in code. */
export const netflix: Adapter = {
  id: 'netflix.titles',
  built: () => {
    const ids = each(EDITIONS.map((edition) => slug(edition.of)))
    ids.forEach((id, i) => OF.set(id, EDITIONS[i]!.of))
    return EDITIONS.map((edition, i): Item => {
      const head = edition.leaves.find((leaf) => leaf.kind === 'title')
      const pictures = PICTURES[edition.of]
      return {
        id: ids[i]!,
        shown: true,
        title: edition.title,
        by: head?.kind === 'title' ? head.by : '',
        note: head?.kind === 'title' ? head.note : '',
        tile: pictures?.tile ? addressOf(pictures.tile, base) : '',
        hero: pictures?.hero ? addressOf(pictures.hero, base) : '',
      }
    })
  },
  draw: (items) => {
    const known = items.filter((item) => OF.has(item.id))
    drawEditions(known.map((item) => ({ of: OF.get(item.id)!, title: String(item.title).trim() || 'Untitled', by: String(item.by), note: String(item.note) })))
    drawPictures(Object.fromEntries(known.filter((item) => item.tile || item.hero).map((item): [string, Pictures] => [OF.get(item.id)!, { tile: String(item.tile), hero: String(item.hero) }])))
  },
}
