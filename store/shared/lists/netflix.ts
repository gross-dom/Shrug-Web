import type { Collection } from '../content.js'

/** Netflix: the Library's titles (the desk's src/data/editions.ts and src/data/netflix.ts). A title is one of the
 * reader's editions, whose chapters are made in code from what the site says elsewhere: so nothing can be added
 * here, and what can be changed is what is on its title page, and its pictures. */
export const NETFLIX: Collection[] = [
  {
    id: 'netflix.titles',
    app: 'netflix',
    name: 'Titles',
    one: 'title',
    title: 'title',
    line: 'note',
    most: 12,
    closed: true,
    note: 'The Library, in its order: the row of titles, and the order they are featured in at the head. A new title has to be made in code. The three there are now are stand-ins, and the live site leaves a stand-in out: its Library is empty until the real ones are made. What a title costs, and whether it is for members, is the store’s catalogue’s.',
    fields: [
      { id: 'title', name: 'Name', kind: 'text', max: 60, required: true, hint: 'On its tile, at the head when it is featured, and on its title page in the reader.' },
      { id: 'by', name: 'Made by', kind: 'text', max: 60, placeholder: 'Made by Shrug' },
      { id: 'note', name: 'Line', kind: 'text', max: 160, hint: 'The line under its name, at the head and on its title page.' },
      { id: 'tile', name: 'Tile picture', kind: 'picture', max: 400, hint: 'Sixteen by nine, 640 by 360 is plenty: a picture’s address, a path on this site (/netflix/…) or https://…. There is no upload yet. Left empty, its tile is its name on a colour. Its name is set over it in type: a picture with the name in it would say it twice.' },
      { id: 'hero', name: 'Featured picture', kind: 'picture', max: 400, hint: 'Sixteen by nine, 1920 by 1080: behind it when it is featured and at the head of its More Info. An address, as above. Left empty, it is its colour.' },
    ],
  },
]
