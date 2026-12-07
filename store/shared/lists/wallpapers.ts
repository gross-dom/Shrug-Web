import type { Collection } from '../content.js'

/** Wallpapers: Dom's sections, and the pictures in each (the desk's src/data/wallpaper-sections.ts; Dom, 7 Dec:
 * "This should be divided by section and each of the sections should be editable + new ones should be
 * enabled"). Not the colorways, which the desk moves on through each visit and the page's first script also
 * names, nor Company Wallpapers, which are each a company's, by the domains of its people's addresses
 * (src/data/company-wallpapers.ts): those two come after the sections, as they always have. */
export const WALLPAPERS: Collection[] = [
  {
    id: 'wallpapers.sections',
    app: 'wallpapers',
    name: 'Sections',
    one: 'section',
    title: 'title',
    most: 24,
    note: 'The sections down the window, in their order, each with its pictures. Colorways and Company Wallpapers come after them. A section with no picture shown is left out of the window.',
    fields: [{ id: 'title', name: 'Name', kind: 'text', max: 40, required: true }],
  },
  {
    id: 'wallpapers.pictures',
    app: 'wallpapers',
    name: 'Pictures',
    one: 'picture',
    title: 'title',
    line: 'quote',
    most: 150,
    pictures: 'src',
    note: 'Every picture, section by section. Add Pictures… takes several from your computer at once, each named from its file.',
    fields: [
      { id: 'title', name: 'Title', kind: 'text', max: 60, required: true },
      { id: 'section', name: 'Shown in', kind: 'ref', list: 'wallpapers.sections', hint: 'The section it is in.' },
      { id: 'quote', name: 'Words on it', kind: 'text', max: 500, hint: 'The words printed on the picture, if it has any, with who said them in the title: for someone who is told the picture and not shown it.' },
      {
        id: 'src',
        name: 'Picture',
        kind: 'picture',
        max: 400,
        required: true,
        placeholder: '/wallpapers/sections/…/….webp',
        hint: 'The picture as the desk shows it. Choose one from your computer (it is made 2880 across at most, and its small copy and size are filled in), or give its address: a path on this site (/wallpapers/…) or https://….',
        longest: 2880,
        sizes: { width: 'width', height: 'height' },
        smaller: { field: 'small', longest: 640 },
      },
      { id: 'small', name: 'Small picture', kind: 'picture', max: 400, longest: 640, hint: 'The same, 640 across, for the window’s grid. Left empty, the grid shows the picture above.' },
      { id: 'width', name: 'Width', kind: 'number', min: 0, max: 20000, hint: 'The picture’s own size in pixels, which the window says under it. 0: not known, and not said.' },
      { id: 'height', name: 'Height', kind: 'number', min: 0, max: 20000 },
    ],
  },
]
