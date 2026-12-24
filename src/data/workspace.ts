// Workspace: the chair, and the colors it is painted in (design/v1-workspace, WORKSPACE.md, and Dom's notes
// after testing it). Workspace is where the chair is chosen and bought: the studio is its own, and the
// buying is the store's (a chair in each color is a product there, bought on the store's own page inside
// this window).
//
// Each color is ONE value (store/shared/colors.ts), and everything that shows the color is drawn from it: the cove of the
// studio, the slab on the first screen, the dot in the studio's dock, the Workspace icon in the desktop's
// Dock, and the paint on the chair itself. The values are the Workspace design's as redrawn on 25 Nov (its
// "Eight priority" and "Sixteen more" boards: the catalog's swatches converted to sRGB, and where a swatch
// and the reference photographs disagree, as for Championship Green, the photographs won). Pearl Lavender is
// as it was built: the design has it as a stand-in. Each has a finish, which is how its paint is lit on the
// chair: one paint material in several settings (store/shared/colors.ts). To change one, change it there.
//
// What a chair costs is not here: it is the store's to say (Matte Leather from $1,100, a painted one from
// $1,200), and it is said only to someone logged in. Which colors are in stock is Dom's word of 26 Nov:
// the eight the studio opens on are available now, and the sixteen more are made to order, in two to three
// weeks. Each color's photographs are Shrug's selects of 27 Nov (store/public/pictures/workspace/). Still
// Shrug's to supply: the one line about each color, and the owners who have agreed to be named.
//
// (Illusion Blue is among the eight and Championship Green among the sixteen: Dom swapped the two after his
// fourth round of testing.)
//
// Beyond the eight the studio opens on there are sixteen more, each made to order and each with a name of
// its own (store/shared/colors.ts, which the store reads too: a chair in each is a product there). They are
// picked from a grid, and from then on are a color like any other. (There is no "color of your own" any
// more: every color the chair comes in has a name.)

import { colorIdOfChair, FIRST_COLORS, MORE_COLORS, type Finish } from '../../store/shared/colors'
import { groupIn, type Group } from '../../store/shared/products'

export interface Paint {
  id: string
  name: string
  /** The color. A paint that shifts with the angle it is seen from has the colors it moves through, first to last. */
  color: string
  shift?: string[]
  /** How it is finished: matte (Matte Leather, the chair as it comes), high gloss, pearl, metallic, and the rest. */
  finish: Finish
  /** In stock, or made to order. Either is bought here. */
  stock: 'now' | 'order'
  /** One line about it, said under its name in the studio. None has one: what is written of a color is said at
   * checkout and nowhere else (Dom, 28 Nov; COLOR_LINES in store/shared/colors.ts), so nothing is drawn here. */
  line: string | null
  /** The chair in this color, in the store: what Buy opens. */
  product: string
  /** One of the sixteen more colors, picked from the grid and not from the tray: since 8 Dec, one in the group
   * Secondary (`paintsOf`, below). */
  more?: boolean
  /** A colour made in Settings, which the site was not built with: it has no still of the chair in it (Still.tsx),
   * and is drawn in its paint by the 3D chair alone. */
  made?: boolean
}

/** The chair itself: Dom's model of it, as a .glb the site serves (public/workspace/). The studio stands it
 * on the turntable and paints its material named Paint (src/apps/workspace/stage.ts, which says how a newer
 * file is put in its place). */
export const CHAIR_MODEL: string | null = '/workspace/chair.glb'

// (the eight the studio opens on: their names and values are the store's too, and are kept with the sixteen
// more, store/shared/colors.ts, FIRST_COLORS. Matte Leather is the chair as it comes, in black: it went by Matte
// Black until the launch list of 27 Nov, and keeps that as its id, so that nothing kept under it is lost)
export const PAINTS: Paint[] = FIRST_COLORS.map((c) => ({ id: c.id, name: c.name, color: c.color, ...(c.shift ? { shift: c.shift } : {}), finish: c.finish, stock: 'now', line: null, product: `chair-${c.id}` }))

/** The sixteen more: each made to order, and each a chair of its own in the store. */
export const MORE: Paint[] = MORE_COLORS.map((c) => ({ id: c.id, name: c.name, color: c.color, shift: c.shift, finish: c.finish, stock: 'order', line: null, product: `chair-${c.id}`, more: true }))

/** Every color the chair comes in. */
export const ALL_PAINTS: Paint[] = [...PAINTS, ...MORE]

// ---- A color's chair, in the store
//
// A paint names its chair by the id the demo's store gives it (`chair-scuderia-red`). The real store's chairs
// are rows of Airtable's Products, each with Airtable's own id (rec…), so a chair is found there by the name it
// is sold under, "Workspace, Scuderia Red", as the store's pictures find its photographs (store/src/pictures.ts,
// CHAIRS). Both are looked for, the id first.

/** Which of the colors a chair is, by the name the store sells it under; null for any other. (The names a chair
 * was sold under before its color had the name it has now are read too: store/shared/colors.ts.) */
export const paintIdOf = (name: string): string | null => colorIdOfChair(name)

/** The group a chair is in where its row says none (Products → Section empty): the eight the studio opens on are
 * Priority, and the rest Secondary (Dom, 8 Dec: "Break out products into Priority 8 and Secondary 16"). */
export const builtGroupOf = (name: string): Group => (PAINTS.some((paint) => paint.id === paintIdOf(name)) ? 'Priority' : 'Secondary')

// ---- The colours in the order WS shows them (Dom, 8 Dec: "Break out products into Priority 8 and Secondary 16",
// "I should be able to move chair colours around to change which order they're seen inside the WS app", and "I
// should be able to move colours between Priority 8 and Secondary 16"). The Priority group is the colours the
// studio opens on, and Secondary the more, behind the grid. Each chair's group is its row's (Products → Section),
// and where its row says none, the group above that its colour is in; within a group they are in the store's
// order (Products → Place), which is the order the store's chairs come in. How each is to be had is its row's
// too: one with a Ships in is made on demand (shared/products.ts, ON_DEMAND). Where there is no store to ask (it
// has not answered yet), or it has no chair in a colour (hidden, or not for whoever is looking), that colour is
// where it is above, at the end of its group. A chair of a colour the site was not built with, made in Settings
// with a Colour, is a colour of its own in its group, drawn in that Colour and Finish.

/** A chair of the store's, as much of it as says where its colour is shown. */
export type Chair = { id: string; name: string; kind?: string; section?: string; shipsIn?: string | null; colour?: string; finish?: Finish; /** The name it had before it was renamed in Settings (store/shared/rules.ts, `keptName`). */ kept?: string }

export interface Paints {
  /** The colours the studio opens on, in their order. */
  priority: Paint[]
  /** The more, in their order. */
  secondary: Paint[]
  /** Both, the first first. */
  all: Paint[]
}

const BUILT: Paints = { priority: PAINTS, secondary: MORE, all: ALL_PAINTS }
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/** The colours as WS shows them, from the store's chairs in their order (`products`: the shelf as the store sent
 * it). With none, as the site was built. `lead`: the chairs put first for whoever is looking, by their ids and in
 * their order (their company's colours: store/shared/views.ts; Dom, 23 Dec, "Apply in stores"). They are the first
 * of the colours the studio opens on, whichever group their rows are in. It opens on as many as it always does
 * (Dom, 27 Nov: "only the first 8 colours in the studio on load"; its row is drawn for that many): for each one
 * brought in from the more, the last of the usual ones goes to the head of the more. Nothing is taken away. */
export function paintsOf(products: readonly Chair[] | null | undefined, lead?: readonly string[] | null): Paints {
  const chairs = (products ?? []).filter((product) => (product.kind ?? 'Chair') === 'Chair')
  if (!chairs.length) return BUILT
  const groups: Record<Group, Paint[]> = { Priority: [], Secondary: [] }
  const seen = new Set<string>()
  /** The colour each of the store's chairs is in, by the chair's id. */
  const painted = new Map<string, string>()
  for (const chair of chairs) {
    const built = ALL_PAINTS.find((paint) => paint.product === chair.id) ?? ALL_PAINTS.find((paint) => paint.id === paintIdOf(chair.kept || chair.name))
    const name = chair.name.replace(/^workspace\s*,?\s*/i, '').trim()
    // (a colour of its own: one the site was not built with, with a Colour in its row)
    const made = !built && chair.colour && name ? { id: `made-${slug(name) || chair.id}`, name, color: chair.colour, finish: chair.finish ?? 'gloss', line: null, product: chair.id, made: true } : null
    // (a colour of the site's whose chair has been renamed in Settings is still that colour, with its paint, its
    // chair and its photographs, and goes by the name it was given there: a pass over the site, 24 Dec, found the
    // studio still saying "Solar Orange" of a chair its own page called "Sunset Orange")
    const paint = built ? (chair.kept && name ? { ...built, name } : built) : made
    if (!paint || seen.has(paint.id)) continue
    seen.add(paint.id)
    const group = groupIn(chair.section ?? '') ?? (built && PAINTS.includes(built) ? 'Priority' : 'Secondary')
    groups[group].push({ ...paint, stock: chair.shipsIn ? 'order' : 'now', more: group === 'Secondary' || undefined })
    painted.set(chair.id, paint.id)
  }
  for (const paint of ALL_PAINTS) {
    if (seen.has(paint.id)) continue
    const group = PAINTS.includes(paint) ? 'Priority' : 'Secondary'
    groups[group].push({ ...paint, more: group === 'Secondary' || undefined })
  }
  const led = [...new Set((lead ?? []).flatMap((id) => painted.get(id) ?? []))]
  if (!led.length) return { priority: groups.Priority, secondary: groups.Secondary, all: [...groups.Priority, ...groups.Secondary] }
  const every = [...groups.Priority, ...groups.Secondary]
  const first = led.flatMap((id) => every.find((paint) => paint.id === id) ?? [])
  const ahead = [...first, ...groups.Priority.filter((paint) => !led.includes(paint.id))]
  const opens = groups.Priority.length
  const priority = ahead.slice(0, opens).map((paint) => ({ ...paint, more: undefined }))
  const secondary = [...ahead.slice(opens), ...groups.Secondary.filter((paint) => !led.includes(paint.id))].map((paint) => ({ ...paint, more: true }))
  return { priority, secondary, all: [...priority, ...secondary] }
}

/** The store's chair in a color: by the demo's id, or by its name. */
export function chairIn<P extends { id: string; name: string; kind?: string; kept?: string }>(products: readonly P[], paint: Paint): P | null {
  return products.find((product) => product.id === paint.product) ?? products.find((product) => (product.kind ?? 'Chair') === 'Chair' && paintIdOf(product.kept || product.name) === paint.id) ?? null
}

/** The color a product of the store's is the chair in, by its id (the demo's, or Airtable's); null for anything else. */
export function paintOfProduct(products: readonly { id: string; name: string; kind?: string; kept?: string }[], id: string): Paint | null {
  const named = ALL_PAINTS.find((paint) => paint.product === id)
  if (named) return named
  const product = products.find((one) => one.id === id)
  const paint = product ? paintIdOf(product.kept || product.name) : null
  return paint ? (ALL_PAINTS.find((one) => one.id === paint) ?? null) : null
}

/** The ground the app stands on before a color is picked. */
export const PAPER = '#f3f2ee'

// ---- Words on a color

/** How light a color is, as the contrast of words on it is reckoned (WCAG's relative luminance); `white` is how much white is laid over it first. */
function lightOf(color: string, white = 0) {
  const n = parseInt(color.slice(1), 16)
  const lin = (c: number) => ((c = (c + (255 - c) * white) / 255), c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
}

/** What small words need of the color they are set on, to be read (WCAG AA). */
const READ = 4.5

/** Words set on a color are near-black or white, whichever is read better on it. Between the two is a narrow
 * run of mid-tones on which neither is read well enough (a color typed into Your own can be anything, and
 * the teal it starts on is one of them): there the words are black, which is. */
export function inkOn(color: string): '#141414' | '#fff' | '#000' {
  const light = lightOf(color) + 0.05
  const dark = light / 0.057
  const white = 1.05 / light
  return Math.max(dark, white) < READ ? '#000' : dark >= white ? '#141414' : '#fff'
}

/** The ink a name at the foot of a small slab is set in, and what the slab is painted with, where its paint shifts
 * from one color to another across it (`linear-gradient(135deg, …)`): the name lies over the first two thirds of
 * them, and not over the one color the paint goes by, which for Reserve Green is a pale gold that is nowhere under
 * it (near-black, on its dark green). It is the ink read better at the worst of those; and where white is, and is
 * still not read at the paler end, the foot of the slab is shaded under it. */
export function nameOn(c: { color: string; shift?: string[] }, painted: string): { color: string; background: string } {
  if (!c.shift) return { color: inkOn(c.color), background: painted }
  const under = c.shift.slice(0, Math.floor((c.shift.length - 1) * 0.68) + 1).map((color) => lightOf(color) + 0.05)
  const white = 1.05 / Math.max(...under)
  if (Math.min(...under) / 0.057 >= white) return { color: '#141414', background: painted }
  return { color: '#fff', background: white < READ ? `linear-gradient(to top, rgb(0 0 0 / 0.36), transparent), ${painted}` : painted }
}

/** How much white the chips on a dark color are tinted with (the pill in the bar, a tag, the turntable's note). */
export const CHIP = 0.14

/** Whether the chips on a dark color are shaded and not tinted: white words on a color only just dark enough
 * for them could not be read on a lighter chip, so there the chip is a little darker than its ground. */
export const shadedOn = (color: string) => inkOn(color) === '#fff' && 1.05 / (lightOf(color, CHIP) + 0.05) < READ

// ---- Notable Owners: people who own one, with their words. Only owners who have agreed to be named appear.
// (On the desk, Notable Owners in Workspace's bar is Dom's document now, which opens in Preview: Dom, 1 Dec;
// data/notable-owners.ts. The page of cards these made in the window is gone. They are still read by the line
// under a color's dots in the studio, which names two of them, and by the phone's own Notable Owners screen.)

export interface Owner {
  name: string
  /** Their role, and where. */
  of: string
  words: string
  /** The id of the color their chair is. */
  paint: string
}

/** Templated for now, as the design has them: six cards whose names and words are in [square brackets]. */
export const OWNERS: Owner[] = ['scuderia-red', 'alexandrite', 'solar-orange', 'mantis-green', 'pearl-lavender', 'championship-green'].map((paint) => ({ name: '[Owner name]', of: '[Role, Company]', words: '[Their words about the chair.]', paint }))

// ---- BTS: how a chair is made, as a wall of photographs.
// (Laid out differently from Notable Owners on purpose: that is cards of words; this is a wall of pictures.)

export interface Making {
  id: string
  kind: 'photo' | 'video'
  /** The photograph at its largest, or the film's file. Null until it is supplied. */
  src: string | null
  /** A photograph's sizes, as the browser is told of them ("…-s.webp 507w, …-m.webp 1067w, ….jpg 1600w"). */
  set?: string
  /** For a film: the still it shows before it plays. */
  poster?: string | null
  /** One line under it on the wall. None for a photograph that needs no words. */
  says?: string
  /** What it shows, for someone who cannot see it: said where the picture is named, never drawn. */
  alt?: string
  /** How it sits on the wall. */
  shape: 'wide' | 'tall' | 'square'
  /** How wide it is for its height, where that is known: the wall shows it whole, at its own shape. */
  aspect?: number
  /** The tone that stands where a picture will be, until it is supplied. */
  tone?: string
}

const SHOT = '/vip/store/pictures/'
/** The fourteen are Shrug's own, from the making of the chairs (Dom's folder "BTS of WS Creation", 27 Nov; the
 * files are store/public/pictures/workspace/bts/01…14, each a .jpg of at most 2,400 with two smaller copies).
 * They are in the order a chair is made in: the powder going on, parts hung to cure, the painted frames in a
 * row, a chair finished, and one in use; and so set that the upright ones come two at a time, a phone's wall
 * being two wide with a landscape across both (a few are a place out of the order of their files for that). Each is its size and what it shows, which is said to someone who
 * cannot see it and is not written on the wall: the wall is pictures and nothing else. (Films were asked for
 * here once, and four stand-in tiles for them were on the wall: there are none, and they are gone.) */
const SHOTS: [file: number, w: number, h: number, shows: string][] = [
  [1, 2120, 1414, 'A painter in a white coverall sprays a hanging frame in the booth; a cloud of blue-green powder drifts off it.'],
  [2, 1600, 2400, 'A painter in a white coverall kneels on the booth floor, spraying frames that hang above.'],
  [3, 1600, 2400, 'A painter in a respirator holds a yellow spray gun beside a five-star base hanging in the haze.'],
  [4, 1600, 2400, 'Black and white: a painter in a respirator sprays a row of hanging frames.'],
  [6, 1601, 2400, 'An orange base and frame hang in the booth as powder is sprayed on.'],
  [5, 2120, 1414, 'A painter in a respirator sprays a red five-star base, holding a torch to it.'],
  [7, 1414, 2120, 'Close-up of an orange five-star base with a textured coat; a hand holds a torch to it.'],
  [9, 1601, 2400, 'A red seat frame hangs from a hook in the booth.'],
  [8, 2176, 1378, 'A red frame hangs in the foreground; behind it a painter in a respirator holds a torch, in a green-lit booth.'],
  [10, 1414, 2120, 'A purple-to-orange metallic frame hangs in the booth.'],
  [12, 1414, 2121, 'A closer view of a purple-to-orange metallic frame.'],
  [11, 2120, 1414, 'A row of painted frames in many colors stands on a shelf against a brick wall.'],
  [13, 1600, 2400, 'A finished chair with a white frame and base stands in the booth.'],
  [14, 1600, 2400, 'Someone sits back in the chair at night, feet up, in front of lit office windows.'],
]
export const MAKING: Making[] = SHOTS.map(([n, w, h, shows]) => {
  const file = `${SHOT}workspace/bts/${String(n).padStart(2, '0')}`
  // (its smaller copies are 760 and 1,600 on their long side)
  const copy = (long: number) => Math.round(w >= h ? long : (long * w) / h)
  return { id: `bts-${n}`, kind: 'photo', src: `${file}.jpg`, set: `${file}-s.webp ${copy(760)}w, ${file}-m.webp ${copy(1600)}w, ${file}.jpg ${w}w`, alt: shows, shape: w >= h ? 'wide' : 'tall', aspect: w / h }
})
