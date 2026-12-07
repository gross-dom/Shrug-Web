import { drawListed, PAGES, type Listed } from '../data/pages'
import type { Adapter, Item } from '../os/content'
import { each, slug } from './ids'

// Notepad: its pages (data/pages.ts), in the sidebar's order (Dom, 8 Dec: "I should be able to add Notion URLs here,
// and change their names in the sidebar"). A page the site was built with keeps what it says, by its id: what the
// list has of it is its name and its link. A name as it was built is no name of the team's, so the page goes on
// by its own title, which the daily reading may change; a name changed is what the sidebar calls it. A page given
// a link it was not built with, or added, is read from Notion by that link; a new one with no link is not listed.

/** What the site was built with, by id: each page's own id, its title and its link. */
const BUILT = new Map<string, { id: string; title: string; link: string }>()

const words = (item: Item, field: string) => String(item[field] ?? '').trim()

export const notepad: Adapter = {
  id: 'notepad.pages',
  built: () => {
    const ids = each(PAGES.map((page) => slug(page.id, 64)))
    return PAGES.map((page, i): Item => {
      BUILT.set(ids[i]!, { id: page.id, title: page.title, link: page.link ?? '' })
      return { id: ids[i]!, shown: true, name: page.title, link: page.link ?? '' }
    })
  },
  draw: (items) =>
    drawListed(
      items.flatMap((item): Listed[] => {
        const was = BUILT.get(item.id)
        const name = words(item, 'name')
        const link = words(item, 'link')
        if (was && (!link || link === was.link)) return [{ id: was.id, name: name === was.title ? '' : name, built: true }]
        return link ? [{ id: item.id, name, built: false, link }] : []
      }),
    ),
}
