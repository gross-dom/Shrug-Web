import { pieceOf, pieces, type Product } from '../../store/shared/rules'
import { SECTIONS_SET, WALLPAPER_SECTIONS } from '../data/wallpaper-sections'
import { WALLPAPERS } from '../data/wallpapers'
import { APPS } from './apps'
import { pickWallpaper, setWallpaper, type wallpaper } from './wallpaper'

// Wallpapers, as the app sets them out (Dom, 8 Dec: "Can we build wallpapers as a standalone app, instead of being a
// folder"): every picture of every section and the colorways as one kind of thing, a wall, in shelves, in the order
// the window has them. The desk's window (apps/Wallpapers.tsx), the phone's app (phone/apps/Wallpapers.tsx) and what
// the logged-out screen and the screen saver turn through (os/reel.ts) all read this, so that they are one set.

export interface Wall {
  /** What it is called on the desk: `<section>/<picture>`, as a section's picture always was; a colorway's is its own. */
  key: string
  title: string
  /** For someone who is told it and not shown it: its name, and the words printed on it where it has any. */
  says: string
  src: string
  small: string
  /** Its own size; 0 where it was added in Settings and never measured. */
  width: number
  height: number
  /** It has words printed on it. */
  worded: boolean
  /** The thing it is a picture of, by the name its store has it under; null: nothing. */
  product: string | null
  /** A colorway: which of them (the desk moves on through these each visit). null: a section's picture. */
  way: number | null
}

export interface Shelf {
  id: string
  title: string
  walls: Wall[]
}

export const COLORWAYS = 'colorways'
export const COMPANIES = 'company-wallpapers'
/** Dom's order (2 Dec: "Put company wallpapers last in the order. Start with Founders & Quotes, tech history, shrug
 * vault, colorways, company wallpapers"). A section this does not name (a new one) stands before the colorways. */
const ORDER = ['founders-and-quotes', 'tech-history', 'shrug-vault', COLORWAYS, COMPANIES]

/** The shelves, in order. (Worked out when asked: Settings can re-arrange the sections, and make more. Once it has,
 * they stand in Settings' order, with the colorways and the companies' after them.) A section with nothing in it,
 * all of its pictures hidden in Settings, is left out. */
export function shelves(): Shelf[] {
  const colorways: Shelf = {
    id: COLORWAYS,
    title: 'Colorways',
    walls: WALLPAPERS.map((w, way) => ({ key: w.id, title: w.name, says: `${w.name} wallpaper`, src: w.src, small: w.small, width: w.width, height: w.height, worded: false, product: null, way })),
  }
  const made = WALLPAPER_SECTIONS.map(
    (section): Shelf => ({
      id: section.id,
      title: section.title,
      walls: section.pictures.map((p) => ({ key: `${section.id}/${p.id}`, title: p.title, says: p.quote ? `${p.title}: ${p.quote}` : p.title, src: p.src, small: p.small, width: p.width, height: p.height, worded: !!p.quote, product: p.product ?? null, way: null })),
    }),
  )
  const order = SECTIONS_SET ? [...SECTIONS_SET, COLORWAYS, COMPANIES] : ORDER
  const named = order.flatMap((id) => (id === COLORWAYS ? colorways : (made.find((shelf) => shelf.id === id) ?? [])))
  const rest = made.filter((shelf) => !named.includes(shelf))
  const at = named.indexOf(colorways)
  return [...named.slice(0, at), ...rest, ...named.slice(at)].filter((shelf) => shelf.walls.length)
}

type Desk = ReturnType<(typeof wallpaper)['get']>
/** Whether a wall is the one on the desk. */
export const onDesk = (wall: Wall, desk: Desk) => (wall.way === null ? desk.picked?.id === wall.key : !desk.picked && desk.at === wall.way)
/** Puts it on the desk: a colorway as the desk's own, anything else in its place until a colorway is put there again. */
export const putOnDesk = (wall: Wall) => (wall.way === null ? pickWallpaper({ id: wall.key, src: wall.src }) : setWallpaper(wall.way))

// ---- A wall that is a picture of something a store sells (Dom, 8 Dec: "If an image is linked to a product, there
// should be a singular CTA on the fullscreen page where they can navigate to that product") ----

/** The chairs as a whole: Workspace's front, and not one color's page. */
export const WORKSPACE = 'Workspace'

export interface WallLink {
  app: 'store' | 'books' | 'workspace'
  /** The thing's own page there, by the name the store has it under; null: the store's front. */
  at: string | null
  /** As the page says it beside the button: the thing's name, and the store's where that says more. */
  name: string
  store: string
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const LINKED = ['Art', 'Book', 'Chair']
const appOf = (product: Pick<Product, 'kind'>): WallLink['app'] => (product.kind === 'Art' ? 'store' : product.kind === 'Book' ? 'books' : 'workspace')

/** Where a wall's product is, of what the stores sell just now; null where it names nothing, or nothing that is sold
 * (a thing hidden since): the page then has no button. */
export function linkOf(name: string | null | undefined, products: Product[]): WallLink | null {
  if (!name?.trim()) return null
  if (same(name, WORKSPACE)) return { app: 'workspace', at: null, name: WORKSPACE, store: APPS.workspace.name }
  const product = products.find((p) => LINKED.includes(p.kind) && same(pieceOf(p), name))
  if (!product) return null
  const app = appOf(product)
  return { app, at: product.id, name: pieceOf(product), store: APPS[app].name }
}

/** What Settings offers a wallpaper to be linked to: each store's things by name, a piece once however it is made. */
export function linkables(products: Product[]): { store: string; names: string[] }[] {
  const named = (kind: string) => [...new Set(pieces(products).filter((p) => p.kind === kind).map((p) => pieceOf(p)))]
  return [
    { store: APPS.books.name, names: named('Book') },
    { store: APPS.store.name, names: named('Art') },
    { store: APPS.workspace.name, names: [WORKSPACE, ...named('Chair')] },
  ].filter((group) => group.names.length)
}
