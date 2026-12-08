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
    note: 'Colorways and Company Wallpapers come after these.',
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
    fields: [
      { id: 'title', name: 'Title', kind: 'text', max: 60, required: true },
      { id: 'section', name: 'Shown in', kind: 'ref', list: 'wallpapers.sections' },
      // (Dom, 8 Dec: "I don't think we need the 'words on it' section unless it's relevant": the form shows it for a picture that has words, and for no other)
      { id: 'quote', name: 'Words on it', kind: 'text', max: 500, quiet: true },
      {
        id: 'src',
        name: 'Picture',
        kind: 'picture',
        max: 400,
        required: true,
        placeholder: '/wallpapers/sections/…/….webp',
        hint: 'Choose one from your computer, or give its address.',
        longest: 2880,
        sizes: { width: 'width', height: 'height' },
        smaller: { field: 'small', longest: 640 },
      },
      { id: 'small', name: 'Small picture', kind: 'picture', max: 400, longest: 640, hint: 'Filled in when a picture is chosen.' },
      { id: 'width', name: 'Width', kind: 'number', min: 0, max: 20000 },
      { id: 'height', name: 'Height', kind: 'number', min: 0, max: 20000 },
      // (Dom, 8 Dec: "If an image is linked to a product, there should be a singular CTA on the fullscreen page where
      // they can navigate to that product". The thing's name, as its store has it; nothing: no button)
      { id: 'product', name: 'Links to', kind: 'text', max: 120, products: true },
    ],
  },
]
