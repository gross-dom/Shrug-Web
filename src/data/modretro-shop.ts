import saved from './modretro-shop.json'

// ModRetro, the window (src/apps/ModRetro.tsx): some of what ModRetro sells, as its own shop lists it. The
// names, the descriptions and the pictures are read from modretro.com by tools/modretro-products.mjs (the list
// of which products, and their order, is at the head of that tool), and nothing here is typed in. No price is
// kept: it is ModRetro's to say, on its own page, which is where each of these leads (from a page of its own in
// the window, which says what is here and no more: Dom, 2 Dec). What is said of it is how ModRetro's own
// description of it begins, in its words, unchanged (Dom, 2 Dec: "Add simple product descriptions from ModRetro
// into the product view page").

export interface Ware {
  /** The last part of its address on modretro.com. */
  handle: string
  /** As ModRetro names it. */
  name: string
  /** What kind of thing ModRetro files it under: Chromatic, M64, Game, Controller, Accessory, Headphones. */
  kind: string
  /** How ModRetro's description of it begins: one or two whole sentences, as its page has them. None where its page has none. */
  about?: string
  picture: string
  w: number
  h: number
  /** Its page on modretro.com. */
  url: string
}

export const WARES = saved as Ware[]

/** A ware by its handle, as an address names its page in the window (`?open=modretro&at=m64`); null for anything else. */
export const wareOf = (handle: string | null | undefined): Ware | null => (handle ? (WARES.find((ware) => ware.handle === handle) ?? null) : null)

/** What a ware is, in a word, as its tile says it. */
export const kindOf = (ware: Ware) => (ware.kind === 'Chromatic' || ware.kind === 'M64' ? 'Console' : ware.kind)

export const MODRETRO_SITE = 'https://modretro.com'
