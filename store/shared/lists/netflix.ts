import type { Collection } from '../content.js'

/** Netflix: the Library's titles (the desk's src/data/editions.ts and src/data/netflix.ts). A title is a PDF the
 * team has uploaded (Dom, 7 Dec: "Titles etc should be addable to Netflix app and with a title and a PDF
 * upload"), read in the site, in Preview (Dom, 4 Dec: "all read in-app"); or one of the reader's editions, made in
 * code from what the site says elsewhere, of which what can be changed is what is on its title page, and its
 * pictures. A new title has no edition, so it needs its PDF. */
export const NETFLIX: Collection[] = [
  {
    id: 'netflix.titles',
    app: 'netflix',
    name: 'Titles',
    one: 'title',
    title: 'title',
    line: 'note',
    most: 24,
    note: 'The Library, in its order: the row of titles, and the order they are featured in at the head. A title you add is a PDF, read in the site. The three made by the site are stand-ins, and the live site leaves a stand-in out. What a title costs, and whether it is for members, is the store’s catalogue’s.',
    fields: [
      { id: 'title', name: 'Name', kind: 'text', max: 60, required: true, hint: 'On its tile, at the head when it is featured, and on its title page in the reader.' },
      { id: 'by', name: 'Made by', kind: 'text', max: 60, placeholder: 'Made by Shrug' },
      { id: 'note', name: 'Line', kind: 'text', max: 160, hint: 'The line under its name, at the head and on its title page.' },
      { id: 'pdf', name: 'PDF', kind: 'file', max: 400, hint: 'What is read when it is played: choose the PDF from your computer, or give its address. A title you add needs one; the three made by the site do not.' },
      { id: 'tile', name: 'Tile picture', kind: 'picture', max: 400, longest: 1280, hint: 'Sixteen by nine, 640 by 360 is plenty: choose one, or give its address (/netflix/… or https://…). Left empty, its tile is its PDF’s first page, or its name on a colour. Its name is set over it in type: a picture with the name in it would say it twice.' },
      { id: 'hero', name: 'Featured picture', kind: 'picture', max: 400, longest: 1920, hint: 'Sixteen by nine, 1920 by 1080: behind it when it is featured and at the head of its More Info. Left empty, it is the tile’s picture.' },
    ],
  },
]
