import type { Collection } from '../content.js'

/** ModRetro: ModRetro's things on its shelf (the desk's src/data/modretro-shop.ts), in their order. Shrug's own
 * book, the seventh on the shelf, is the catalogue's, and is not here. */
export const MODRETRO: Collection[] = [
  {
    id: 'modretro.products',
    app: 'modretro',
    name: 'Products',
    one: 'product',
    title: 'name',
    line: 'kind',
    most: 40,
    note: 'ModRetro’s things on the shelf, in their order. Shrug’s own book about the Chromatic stands seventh among them whatever is here: it is the catalogue’s.',
    fields: [
      { id: 'name', name: 'Name', kind: 'text', max: 80, required: true, hint: 'As ModRetro names it.' },
      {
        id: 'kind',
        name: 'Kind',
        kind: 'choice',
        // (as ModRetro files them; its tile says "Console" for a Chromatic or an M64)
        choices: [
          { id: 'Game', name: 'Game' },
          { id: 'Chromatic', name: 'Chromatic (a console)' },
          { id: 'M64', name: 'M64 (a console)' },
          { id: 'Controller', name: 'Controller' },
          { id: 'Accessory', name: 'Accessory' },
          { id: 'Headphones', name: 'Headphones' },
        ],
      },
      { id: 'picture', name: 'Picture', kind: 'picture', required: true, placeholder: 'https://…', hint: 'The address of its picture, as ModRetro’s shop has it: the thing alone, with no ground of its own.' },
      { id: 'link', name: 'Link', kind: 'link', required: true, placeholder: 'https://modretro.com/products/…', hint: 'Its page on modretro.com, which “Go to ModRetro” opens.' },
      { id: 'about', name: 'Description', kind: 'long', max: 400, hint: 'How ModRetro’s own description of it begins: a sentence or two, in its words. Left empty, its page has none.' },
    ],
  },
]
