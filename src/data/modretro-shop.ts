import saved from './modretro-shop.json'

// ModRetro, the window (src/apps/ModRetro.tsx): some of what ModRetro sells, as its own shop lists it. The
// names and pictures are read from modretro.com by tools/modretro-products.mjs (the list of which products,
// and their order, is at the head of that tool), and nothing here is typed in. No price is kept: it is
// ModRetro's to say, on its own page, which is where each of these leads.

export interface Ware {
  /** The last part of its address on modretro.com. */
  handle: string
  /** As ModRetro names it. */
  name: string
  /** What kind of thing ModRetro files it under: Chromatic, M64, Game, Controller, Accessory, Headphones. */
  kind: string
  picture: string
  w: number
  h: number
  /** Its page on modretro.com. */
  url: string
}

export const WARES = saved as Ware[]

/** What a ware is, in a word, as its tile says it. */
export const kindOf = (ware: Ware) => (ware.kind === 'Chromatic' || ware.kind === 'M64' ? 'Console' : ware.kind)

export const MODRETRO_SITE = 'https://modretro.com'
