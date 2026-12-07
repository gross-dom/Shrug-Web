import { ESSAYS, type Essay } from '../data/essays'
import type { Adapter, Item } from '../os/content'
import { each, slug } from './ids'

// Write: Shrug's essays (data/essays.ts). An essay the team adds in Settings is a PDF (Dom, 8 Dec: "write contains
// PDFs so this should be a PDF uploader rather than a full editing system"): its title, who wrote it, its date, the
// PDF, and a cover if it is given one (left without, its cover is its first page). The essay the site was built
// with (the Manifesto) has no PDF: it keeps the body it was built with, by its id, and only its title, byline, date
// and cover are the list's. A thing given a PDF is that PDF, whatever it was; a new one whose PDF is not chosen yet
// is not listed.

/** What the site was built with, by id. */
const BUILT = new Map<string, Essay>()

const words = (item: Item, field: string) => String(item[field] ?? '').trim()

export const write: Adapter = {
  id: 'write.essays',
  built: () => {
    const ids = each(ESSAYS.map((essay) => slug(essay.id, 64)))
    return ESSAYS.map((essay, i): Item => {
      BUILT.set(ids[i]!, { ...essay })
      return { id: ids[i]!, shown: true, title: essay.title, by: essay.by, date: essay.date, pdf: essay.pdf ?? '', cover: essay.cover ?? '' }
    })
  },
  draw: (items) =>
    void ESSAYS.splice(
      0,
      ESSAYS.length,
      ...items.flatMap((item): Essay[] => {
        const was = BUILT.get(item.id)
        const pdf = words(item, 'pdf')
        const head = { id: was?.id ?? item.id, title: words(item, 'title') || 'Untitled', by: words(item, 'by'), date: words(item, 'date') }
        const cover = words(item, 'cover') ? { cover: words(item, 'cover') } : {}
        if (pdf) return [{ ...head, body: [], pdf, ...cover }]
        return was && !was.pdf ? [{ ...was, ...head, ...cover }] : []
      }),
    ),
  // (My VIP's Write shelf is made of them)
  also: ['myvip'],
}
