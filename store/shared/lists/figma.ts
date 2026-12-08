import type { Collection } from '../content.js'

/** Figma: the documents it shows, each in presentation mode (Dom, 8 Dec: "New app: Figma. Clone Figma presentation
 * mode, with a home button and view that lets the user see multiple documents for viewing"; the desk's
 * src/apps/Figma.tsx and src/data/figma.ts). A document is a name and a PDF, a slide to each of its pages, uploaded
 * here as Netflix's titles are. The one the site was built with, Notable Owners, is Workspace's deck, kept with the
 * site as a picture of each page: it has no PDF, and what can be changed of it is its name. A new one needs its PDF. */
export const FIGMA: Collection[] = [
  {
    id: 'figma.documents',
    app: 'figma',
    name: 'Documents',
    one: 'document',
    title: 'name',
    most: 24,
    note: 'Figma’s home, in its order. A document is a PDF: each of its pages is a slide.',
    fields: [
      { id: 'name', name: 'Name', kind: 'text', max: 60, required: true },
      { id: 'pdf', name: 'PDF', kind: 'file', max: 400, hint: 'Choose the PDF from your computer, or give its address. A document you add needs one; Notable Owners, made by the site, does not.' },
    ],
  },
]
