import { BUILT_DOCS, drawDocs, type FigmaDoc } from '../data/figma'
import type { Adapter, Item } from '../os/content'

/** Figma: the documents on its home (data/figma.ts). One the team adds is a name and a PDF, uploaded in Settings; the
 * one the site was built with, Notable Owners, is pictures of its pages, kept with the site. A thing given a PDF is
 * that PDF, whatever it was; one with neither (a new document whose PDF is not chosen yet) is not drawn. */
export const figma: Adapter = {
  id: 'figma.documents',
  built: () => BUILT_DOCS.map((doc): Item => ({ id: doc.id, shown: true, name: doc.name, pdf: doc.pdf ?? '' })),
  draw: (items) =>
    drawDocs(
      items.flatMap((item): FigmaDoc[] => {
        const pdf = String(item.pdf ?? '').trim()
        const name = String(item.name).trim() || 'Untitled'
        if (pdf) return [{ id: item.id, name, pdf }]
        return BUILT_DOCS.some((doc) => doc.id === item.id) ? [{ id: item.id, name, pdf: null }] : []
      }),
    ),
}
