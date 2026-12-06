import type { Collection } from '../content.js'

/** Write: Shrug's essays (the desk's src/data/essays.ts), each a Pages document. Its body is typed in a plain form
 * the desk reads into what Write draws (src/content/write.ts), which the hint says. */
export const WRITE: Collection[] = [
  {
    id: 'write.essays',
    app: 'write',
    name: 'Essays',
    one: 'essay',
    title: 'title',
    line: 'by',
    most: 30,
    note: 'Newest first, as Write and My VIP list them. With none, Write opens on a blank document.',
    fields: [
      { id: 'title', name: 'Title', kind: 'text', max: 120, required: true },
      { id: 'subtitle', name: 'Subtitle', kind: 'text', max: 160, hint: 'A line under the title. Left empty, there is none.' },
      { id: 'by', name: 'By', kind: 'text', max: 60, required: true, hint: 'Who wrote it, as the byline says: “by Niv”.' },
      { id: 'date', name: 'Date', kind: 'text', max: 10, placeholder: '2026-12-01', hint: 'The day it is dated, as year-month-day: 2026-12-01. Left empty, the byline has no date.' },
      {
        id: 'body',
        name: 'Body',
        kind: 'long',
        max: 60000,
        hint: 'A blank line between one block and the next. A block is a paragraph unless one of its lines begins “# ” (a heading), “## ” (a smaller heading), “> ” (a quotation) or is a picture: ![what it shows](its address 1400x934), its width by its height as it was made (left out, it is set 3 wide to 2 tall). In a heading’s block, a line above it is the small line in capitals over it, and a line below a “# ” heading is the sentence under it. In a quotation’s block, a line below it that begins “— ” is who said it, and another is the small line in capitals it is set with. In a picture’s block, a line below it is its caption.',
      },
    ],
  },
]
