import type { Collection } from '../content.js'

/** Wallpapers: the pictures in Dom's sections (the desk's src/data/wallpaper-sections.ts). Not the colorways,
 * which the desk moves on through each visit and the page's first script also names, nor Company Wallpapers,
 * which are each a company's, by the domains of its people's addresses (src/data/company-wallpapers.ts). */
export const WALLPAPERS: Collection[] = [
  {
    id: 'wallpapers.pictures',
    app: 'wallpapers',
    name: 'Pictures',
    one: 'picture',
    title: 'title',
    line: 'quote',
    most: 150,
    note: 'The pictures of Founders and Quotes, Shrug Vault and Tech History, each section in this order. A section with none shown is left out of the window.',
    fields: [
      { id: 'title', name: 'Title', kind: 'text', max: 60, required: true },
      {
        id: 'section',
        name: 'Section',
        kind: 'choice',
        choices: [
          { id: 'founders-and-quotes', name: 'Founders and Quotes' },
          { id: 'shrug-vault', name: 'Shrug Vault' },
          { id: 'tech-history', name: 'Tech History' },
        ],
      },
      { id: 'quote', name: 'Words on it', kind: 'text', max: 500, hint: 'The words printed on the picture, if it has any, with who said them in the title: for someone who is told the picture and not shown it.' },
      { id: 'src', name: 'Picture', kind: 'picture', max: 400, required: true, placeholder: '/wallpapers/sections/…/….webp', hint: 'The picture as the desk shows it, at most 2880 across: its address, a path on this site (/wallpapers/…) or https://…. There is no upload yet.' },
      { id: 'small', name: 'Small picture', kind: 'picture', max: 400, hint: 'The same, 640 across, for the window’s grid. Left empty, the grid shows the picture above.' },
      { id: 'width', name: 'Width', kind: 'number', min: 0, max: 20000, hint: 'The picture’s own size in pixels, which the window says under it. 0: not known, and not said.' },
      { id: 'height', name: 'Height', kind: 'number', min: 0, max: 20000 },
    ],
  },
]
