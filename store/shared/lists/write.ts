import type { Collection } from '../content.js'

/** Write: Shrug's essays (the desk's src/data/essays.ts). An essay the team adds is a PDF, read in the site (Dom,
 * 8 Dec: "Essays inside Write are going to be PDFs most likely", and "write contains PDFs so this should be a PDF
 * uploader rather than a full editing system"). The one the site was built with, the Manifesto, keeps its body as
 * it was built (src/content/write.ts): what can be changed of it here is its title, who wrote it and its date. */
export const WRITE: Collection[] = [
  {
    id: 'write.essays',
    app: 'write',
    name: 'Essays',
    one: 'essay',
    title: 'title',
    line: 'by',
    most: 30,
    fields: [
      { id: 'title', name: 'Title', kind: 'text', max: 120, required: true },
      { id: 'by', name: 'By', kind: 'text', max: 60, placeholder: 'Niv' },
      { id: 'date', name: 'Date', kind: 'text', max: 10, placeholder: '2026-12-01' },
      { id: 'pdf', name: 'PDF', kind: 'file', max: 400, hint: 'A new essay is listed once it has its PDF.' },
      { id: 'cover', name: 'Cover', kind: 'picture', max: 400, longest: 1280, hint: 'Left empty, the cover is the PDF’s first page.' },
    ],
  },
]
