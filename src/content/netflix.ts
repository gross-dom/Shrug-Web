import { drawEditions, EDITIONS } from '../data/editions'
import { addressOf, drawPictures, drawShelf, PICTURES, type Pictures, type Shelved } from '../data/netflix'
import type { Adapter, Item } from '../os/content'
import { each, slug } from './ids'

const base = import.meta.env.BASE_URL
/** What each title goes by (editions.ts, `of`), by its id here: only a title there is can be drawn as an edition. */
const OF = new Map<string, string>()

/** Netflix: the Library's titles (data/editions.ts, data/netflix.ts). One made by the site is an edition, made in
 * code; one the team adds is a PDF, uploaded in Settings, and read in Preview. A thing given a PDF is that PDF,
 * whatever it was; one with neither (a new title whose PDF is not chosen yet) is not drawn. */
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
        pdf: '',
        tile: pictures?.tile ? addressOf(pictures.tile, base) : '',
        hero: pictures?.hero ? addressOf(pictures.hero, base) : '',
      }
    })
  },
  draw: (items) => {
    const pdfOf = (item: Item) => String(item.pdf ?? '').trim()
    /** What a thing goes by in the Library: its edition's name, or its PDF's. */
    const ofOf = (item: Item) => (pdfOf(item) ? `pdf:${item.id}` : (OF.get(item.id) ?? null))
    const known = items.filter((item) => !pdfOf(item) && OF.has(item.id))
    drawEditions(known.map((item) => ({ of: OF.get(item.id)!, title: String(item.title).trim() || 'Untitled', by: String(item.by), note: String(item.note) })))
    drawShelf(items.flatMap((item): Shelved[] => (pdfOf(item) ? [{ of: ofOf(item)!, title: String(item.title).trim() || 'Untitled', by: String(item.by), note: String(item.note), pdf: pdfOf(item) }] : OF.has(item.id) ? [{ edition: OF.get(item.id)! }] : [])))
    drawPictures(Object.fromEntries(items.filter((item) => ofOf(item) && (item.tile || item.hero)).map((item): [string, Pictures] => [ofOf(item)!, { tile: String(item.tile), hero: String(item.hero) }])))
  },
}
