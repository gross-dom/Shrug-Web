import { MORE_COLORS } from '../shared/colors'
import { finishOf, keptName, pieceOf, type Finish, type Product } from '../shared/rules'
import { NEW_ART } from '../shared/new-art'
import CHAIR_PHOTOS from './chair-photos.json'

// A product's photographs. The ones Shrug has supplied are kept with the pages (store/public/pictures), each
// whole, and are found by the product's name, so that they are the same in the demo and in the real store.
// Each is kept at three sizes: small (760 on its long side: a thumbnail, and a phone's tile), the one a
// product's screen shows (1,800), and, where the original had the pixels for it, a large one (2,400) for big
// and dense screens. The browser is told how wide each file is and how large it will be drawn, and fetches
// the smallest that is sharp there: nothing is shown softer than the screen can show it, and no phone is
// sent a desktop's file. A product with none here shows what its row in Airtable has (Products → Picture),
// and one with nothing there shows a drawing of the sort of thing it is.

export interface Shot {
  /** The photograph, whole, for a product's own screen. */
  full: string
  /** The same, small: the foot, a thumbnail. */
  small: string
  /** Every size there is, as the browser is told of them ("…-s.webp 570w, ….webp 1350w, …-l.webp 1800w"); none for a picture from Airtable. */
  set?: string
  /** How wide it is for its height: 0.75 is upright, 1.5 is wide. Unknown for a picture from Airtable. */
  aspect?: number
  /** Where its subject is, for a tile that shows only part of it (the display crops to 4:5). */
  at?: string
  /** It was made to fill whatever shows it: its subject is in its middle with room all round, so a place of
   * another shape shows the middle of it, edge to edge, where a photograph is shown whole. */
  fills?: boolean
  /** It is a thing on a plain ground (a piece on white): it is shown whole, on a tile painted that same
   * color, so that the ground runs to the tile's edges and nothing dim is set round it. */
  ground?: string
  /** What it shows, where that is known and worth saying: "Solar Orange Workspace chair, from behind". */
  alt?: string
  /** It has a page to itself whatever its shape: it is not put beside another to fill one. */
  alone?: boolean
  /** It is shown whole wherever it is shown large, on a ground made of itself, out of focus: an artwork, in a
   * place that would otherwise cut a photograph to its own shape (a phone's card). */
  soft?: boolean
  /** It is a studio shot, shown whole in a tile wider than it is: what it is like down its left edge and down
   * its right (the color of each at eight heights), which the tile is painted with beside it, so that its
   * studio seems to run on to the tile's edges. */
  sides?: string[][]
  /** What it is a photograph of, where that is one thing in it (a book, in Shrug's photograph of it): the box
   * round that thing, its left, top, right and foot, each as a share of the photograph. A product's own
   * screen fills its tile with such a photograph, edge to edge, about that box, and never cuts into it
   * (`aboutOf`, below). */
  subject?: [left: number, top: number, right: number, foot: number]
}

/** How a photograph with a subject is told to fill its tile (app.css, `.ui-media-pic.about`): how wide it is
 * for its height, how much of it its subject takes each way, and where the subject's middle is. */
export const aboutOf = (shot: Shot): Record<string, string> | undefined => {
  if (!shot.subject || !shot.aspect) return undefined
  const [left, top, right, foot] = shot.subject
  const n = (value: number) => value.toFixed(4)
  return { '--a': n(shot.aspect), '--bw': n(right - left), '--bh': n(foot - top), '--cx': n((left + right) / 2), '--cy': n((top + foot) / 2) }
}

/** What a tile is painted with behind a studio shot shown whole in it: its left half as the shot's left edge
 * is from top to foot, its right half as its right edge is. */
export const sidesOf = (shot: Shot): string | undefined =>
  shot.sides && shot.sides.length === 2 ? shot.sides.map((stops, n) => `linear-gradient(${stops.join(', ')}) ${n ? 'right' : 'left'} / 50.5% 100% no-repeat`).join(', ') : undefined

/** One slide of a chair's gallery, in a landscape window: a landscape photograph, which fills it; two upright
 * ones, side by side, which fill it between them; or one upright one, whole, inside it. */
export interface Slide {
  kind: 'wide' | 'pair' | 'portrait'
  shots: Shot[]
}

// (the desktop's own windows read these too, for a shelf of covers: from there the store's pages are at /vip/store/)
const BASE = import.meta.env.BASE_URL.endsWith('store/') ? import.meta.env.BASE_URL : '/vip/store/'

/** Each photograph kept here, in the order it is shown: how wide its small file is, how wide and tall the
 * one a product's screen shows, and how wide its large one, if it has one. (Written by the script that
 * makes the files: the widths are the files' own.) */
const SIZES: Record<string, number[][]> = {
  'chromatic': [[705, 1670, 1800, 2227], [760, 1800, 1200, 2400], [760, 1800, 1174, 2400], [636, 1507, 1800, 2009], [489, 1159, 1800, 1546], [648, 1535, 1800, 2046]],
  'art-on-acrylic': [[608, 1440, 1800, 1920], [760, 1800, 1012, 2400], [760, 1800, 1013, 2400], [760, 1800, 1183, 2400]],
  // (the five pieces, as Dom supplied them on 26 Nov: each a product shot on white, a close look at it, and
  // the artwork itself, flat and whole. A fourth of Becoming Steve Jobs and of Tesla Flying is each framed, on
  // a shelf, as he supplied them on 1 Dec, evening: assets/art-framed. The close look, each one's second file, is
  // kept and no longer shown: `PIECES`, below)
  'art-america-must-win': [[760, 1254, 1254], [760, 840, 840], [681, 1614, 1800, 2152]],
  'art-becoming-steve-jobs': [[760, 1254, 1254], [760, 800, 800], [608, 1440, 1800, 1920], [760, 1800, 1012, 2400], [720, 1706, 1800, 2275]],
  'art-outatime': [[760, 1254, 1254], [728, 728, 728], [760, 1800, 1012, 2400], [760, 1800, 1447, 2400]],
  'art-return-of-the-jedi': [[760, 1254, 1254], [760, 840, 840], [507, 1200, 1800, 1600]],
  'art-tesla-flying': [[760, 1254, 1254], [760, 784, 784], [760, 1800, 1411, 2400], [760, 1800, 1013, 2400], [760, 1800, 1468, 2400]],
  // (the sixth, as Dom supplied it on 1 Dec: "Main Image", the artwork itself, and "Framed", the piece framed, on
  // a shelf; and a third, of the evening, the piece framed on a plain wall)
  'art-an-extraordinary-life': [[580, 1374, 1800, 1832], [760, 1800, 1013, 2400], [760, 1800, 1012, 2400], [722, 1711, 1800, 2281]],
  // (the twenty-nine that came after the six, as Dom supplied them late on 1 Dec, each its artwork alone: the branch
  // assets/art-new, shared/new-art.ts. Only these web sizes are kept here, not his originals)
  'art-sam-altman': [[760, 1800, 1200, 2400], [760, 908, 747]],
  'art-geek-power': [[507, 1200, 1800, 1600], [651, 1541, 1800]],
  'art-dr-elon': [[760, 1800, 1200, 2400], [760, 905, 747]],
  'art-future-of-war': [[507, 1200, 1800, 1600], [651, 1541, 1800]],
  'art-channeling-mcluhan': [[507, 1200, 1800, 1600], [651, 1541, 1800]],
  'art-walter-wriston': [[507, 1200, 1800, 1600], [651, 1541, 1800]],
  'art-charge': [[507, 1200, 1800, 1600], [651, 1541, 1800]],
  'art-george-gilder': [[507, 1200, 1800, 1600], [651, 1541, 1800]],
  'art-media-company': [[760, 1800, 1200, 2400], [760, 1040, 789]],
  'art-free': [[507, 1200, 1800, 1600], [651, 1541, 1800]],
  'art-steph-curry': [[507, 1200, 1800, 1600], [651, 1541, 1800]],
  'art-michael-jordan': [[507, 1200, 1800, 1600], [637, 834, 995]],
  'art-get-rich-quick': [[507, 1200, 1800, 1600], [651, 1541, 1800]],
  'art-goes-hollywood': [[760, 1800, 1200, 2400], [760, 969, 712]],
  'art-something-s-off': [[581, 1377, 1800, 1835], [698, 1654, 1800]],
  'art-rocket-launch': [[581, 1377, 1800, 1835], [698, 1654, 1800]],
  'art-rocket-woman': [[551, 1305, 1800, 1740], [678, 1605, 1800]],
  'art-boardroom': [[533, 1262, 1800, 1683], [667, 1579, 1800]],
  'art-alex-karp': [[608, 1440, 1800, 1920], [710, 1680, 1800, 2241]],
  'art-populist-capitalist': [[580, 1374, 1800, 1832], [712, 1686, 1800, 2248]],
  'art-tesla-roadster': [[581, 1377, 1800, 1835], [698, 1654, 1800]],
  'art-winning': [[608, 1440, 1800, 1920], [637, 835, 996]],
  'art-pattern-breakers': [[608, 1440, 1800, 1920], [714, 1692, 1800]],
  'art-ronnie-fieg': [[597, 1414, 1800, 1886], [710, 1681, 1800]],
  'art-elon-musk': [[608, 1440, 1800, 1920], [715, 1692, 1800]],
  'art-philanthropists': [[608, 1440, 1800, 1920], [712, 1687, 1800]],
  'art-self-made-women': [[608, 1440, 1800, 1920], [712, 1687, 1800]],
  'art-self-made-americans': [[608, 1440, 1800, 1920], [712, 1687, 1800]],
  'art-ride-of-a-lifetime': [[597, 1414, 1800, 1886], [705, 1671, 1800]],
  'ws-catalog': [[760, 1734, 1220], [760, 1800, 1012, 2400], [760, 1800, 1008, 2400], [760, 1800, 1011, 2400], [690, 1635, 1800, 2180], [598, 1417, 1800, 1889], [507, 1200, 1800, 1600]],
  'shrug-2027': [[608, 1122, 1402], [608, 1122, 1402]],
  // (Build the Future, as Dom supplied it on 1 Dec: its cover on a grey ground, which leads, and four of its spreads.
  // The spreads were exported with plain bars down their sides, which are cut off; the grainiest is kept lighter)
  'build-the-future': [[594, 1408, 1800, 1824], [760, 1800, 1191, 2400], [760, 1800, 1191, 2400], [760, 1800, 1012, 2400], [760, 1800, 1191, 2400]],
  // (the books Shrug likes that are other people's: Shrug's own photograph of each, one apiece, as Dom supplied
  // them on 1 Dec)
  'loved-zero-to-one': [[507, 1200, 1800, 1600], [760, 1800, 1127, 2400]],
  'loved-the-almanack-of-naval-ravikant': [[507, 1200, 1800, 1600]],
  'loved-the-anthology-of-balaji': [[668, 1200, 1366]],
  'loved-read-write-own': [[507, 1200, 1800, 1600], [760, 1800, 1224, 2400]],
  'loved-the-messy-middle': [[507, 1200, 1800, 1600]],
  'loved-secrets-of-sand-hill-road': [[760, 1800, 1414, 2400]],
  'loved-measure-what-matters': [[597, 1414, 1800, 1886]],
  'loved-the-beginning-of-infinity': [[597, 1414, 1800, 1886]],
  'loved-the-everything-store': [[760, 1800, 1200, 2400]],
  'loved-who-is-michael-ovitz': [[507, 1200, 1800, 1600]],
  'loved-runnin-down-a-dream': [[507, 1200, 1800, 1600]],
  'loved-life-at-the-speed-of-play': [[507, 1200, 1800, 1600]],
  'loved-incorruptible': [[507, 1200, 1800, 1600]],
  'loved-breakfast-with-pops': [[507, 1200, 1800, 1600]],
  'loved-what-you-do-is-who-you-are': [[507, 1200, 1800, 1600]],
  'loved-the-hard-thing-about-hard-things': [[760, 1800, 1201, 2400]],
  'loved-pattern-breakers': [[608, 1440, 1800, 1920]],
  'loved-the-power-law': [[608, 1440, 1800, 1920]],
  'loved-return-to-the-little-kingdom': [[608, 1440, 1800, 1920]],
  'loved-jony-ive': [[760, 1800, 1201, 2400]],
  'loved-the-book-of-elon': [[760, 1800, 1186, 2400]],
  'loved-steve-jobs': [[760, 1800, 1126, 2400]],
  'loved-shop-different': [[760, 1800, 1166, 2400]],
  'loved-built-to-grow': [[760, 1800, 1211, 2400], [760, 1800, 1202, 2400]],
  'loved-high-growth-handbook': [[760, 1800, 1127, 2400]],
  'loved-the-singularity-is-near': [[597, 1414, 1800, 1886]],
  'loved-the-score-takes-care-of-itself': [[597, 1414, 1800, 1886]],
  'loved-the-launch-pad': [[760, 1800, 1165, 2400]],
  'loved-the-diversity-myth': [[760, 1800, 1165, 2400]],
  'loved-unicorn-team': [[760, 1800, 1165, 2400]],
  'loved-how-to-create-a-mind': [[760, 1800, 1165, 2400]],
  'loved-cinema-speculation': [[760, 1800, 1165, 2400]],
  'loved-founders-at-work': [[760, 1800, 1165, 2400]],
  'loved-the-1-diary': [[760, 1800, 1165, 2400]],
  'loved-the-book-with-no-pictures': [[760, 1800, 1165, 2400]],
  'loved-girlboss': [[552, 1308, 1800, 1744]],
  'loved-virgil-abloh-figures-of-speech': [[760, 1800, 1165, 2400]],
  'loved-the-lean-startup': [[760, 1800, 1414, 2400]],
  'loved-so-good-they-cant-ignore-you': [[760, 1800, 1426, 2400]],
  'loved-the-creative-act': [[760, 1800, 1636, 2400]],
  'loved-steve-jobs-in-exile': [[760, 1800, 1200, 2400]],
}

const set = (slug: string, at: Record<number, string> = {}): Shot[] =>
  (SIZES[slug] ?? []).map(([small, wide, tall, large], n) => {
    const at1 = `${BASE}pictures/${slug}-${n + 1}`
    return {
      full: `${at1}.webp`,
      small: `${at1}-s.webp`,
      set: [`${at1}-s.webp ${small}w`, `${at1}.webp ${wide}w`, ...(large ? [`${at1}-l.webp ${large}w`] : [])].join(', '),
      aspect: wide! / tall!,
      at: at[n + 1],
    }
  })

/** The photographs that are of the thing itself standing in a studio (Dom's of 8 Dec: the pieces on acrylic, a
 * book's cover), by the name of each one's file, and the color of the backdrop it stands on. Each was cut to the
 * thing and its edges run into that color (`python3 -I tools/store-pictures.py --studio`, which prints its line
 * here), so that a tile painted with it shows the photograph whole and the studio runs on to the tile's edges. */
const STUDIO: Record<string, string> = {
  'art-becoming-steve-jobs-5': '#dcdcde', 'art-outatime-4': '#e4e3e2', 'art-tesla-flying-5': '#e3e1e1', 'art-an-extraordinary-life-4': '#e0e0e0',
  'art-populist-capitalist-2': '#e0e0e0', 'art-alex-karp-2': '#e2e1e1', 'art-pattern-breakers-2': '#e2e1e1', 'art-ronnie-fieg-2': '#e2e1e0',
  'art-elon-musk-2': '#e2e1e1', 'art-philanthropists-2': '#e2e1e0', 'art-self-made-women-2': '#e2e1e0', 'art-self-made-americans-2': '#e2e1e0',
  'art-ride-of-a-lifetime-2': '#e2e1e0', 'art-something-s-off-2': '#e2e1e0', 'art-rocket-launch-2': '#e2e1e0', 'art-rocket-woman-2': '#e2e1e0',
  'art-boardroom-2': '#e2e1e0', 'art-get-rich-quick-2': '#e2e1e0', 'art-tesla-roadster-2': '#e2e1e0', 'art-geek-power-2': '#e2e1e0',
  'art-future-of-war-2': '#e2e1e0', 'art-channeling-mcluhan-2': '#e2e1e0', 'art-walter-wriston-2': '#e2e1e0', 'art-charge-2': '#e2e1e0',
  'art-george-gilder-2': '#e2e1e0', 'art-free-2': '#e2e1e0', 'art-steph-curry-2': '#e2e1e0', 'art-dr-elon-2': '#e3e1e2',
  'art-michael-jordan-2': '#e8e6e7', 'art-media-company-2': '#e3e2e4', 'art-winning-2': '#e9e5e7', 'art-sam-altman-2': '#e2e1e3',
  'art-goes-hollywood-2': '#e4e3e5', 'chromatic-4': '#e0dfe0', 'chromatic-5': '#e2e2e2', 'chromatic-6': '#dddfe0',
  'ws-catalog-5': '#c9c9c8', 'ws-catalog-6': '#cdcdcc',
}

/** A product's photographs in the order they are shown (each by the number in its file's name), a studio one
 * on its ground, and each saying what it shows where that is given. */
const picked = (slug: string, order: number[], shows: Record<number, string> = {}): Shot[] => {
  const files = set(slug)
  return order.flatMap((n): Shot[] => {
    const shot = files[n - 1]
    const ground = STUDIO[`${slug}-${n}`]
    return shot ? [{ ...shot, ...(ground ? { ground } : null), ...(shows[n] ? { alt: shows[n] } : null) }] : []
  })
}

/** How wide a photograph is for its height, where that is known (one from Airtable is taken to be square). */
const shape = (shot: Shot) => shot.aspect ?? 1
/** A tall photograph: one that is shown two to a page. */
const tall = (shot: Shot) => !shot.ground && !shot.fills && !shot.alone && shape(shot) <= 0.82

// ---- The chair's own photography (Shrug's selects of 27 Nov)
//
// Each color has a folder of its own (store/public/pictures/workspace/<color>/), with three sets in it:
//   lead/      the chair on a backdrop of its color, a landscape and an upright (Dom's renders of 27 Nov). The
//              gallery opens on the landscape (the upright is not in it); checkout shows the landscape and
//              nothing else (Dom, 30 Nov), filling its tile and cut to its middle as the page narrows, as
//              ArtStore's pictures made to fill are (`fill`)
//   gallery/   what Workspace shows in its window: slides, each a landscape, a pair of uprights or one upright
//   checkout/  upright studio shots, one to three (they were on the page the chair is bought on, after the
//              lead's two, until 30 Nov: the page has the landscape alone now)
// `python3 -I tools/chair-photos.py <Shrug's folder>` copies them in as they are and writes what there is to
// chair-photos.json, which is all that is read here. (Until 27 Nov a chair's page showed pictures made from
// its model in a white studio: every color has its own photographs now, and those are gone.)

interface Kept {
  /** Its file in the color's folder, without its ending: "gallery/02-pair-left__X". */
  file: string
  w: number
  h: number
  /** How wide its small and its middle copy are (.webp); a photograph too small to need one has none. */
  s?: number
  m?: number
  sides?: string[][]
  view?: string
  /** It fills whatever shows it, cut to its middle (the lead's landscape, at checkout). */
  fill?: boolean
}
/** (`catalog`: a color's own photograph for Workspace's catalogue, put in its folder by hand and listed by
 * `tools/chair-photos.py --again`.) */
const PHOTOS = CHAIR_PHOTOS as Record<string, { name: string; gallery: { kind: string; photos: Kept[] }[]; checkout: Kept[]; catalog?: Kept[] } | undefined>

/** One of them as a picture: the file as Shrug supplied it is its largest size, and is sent only to a screen
 * that can show it. */
const kept = (color: string, name: string, one: Kept): Shot => {
  const at1 = `${BASE}pictures/workspace/${color}/${one.file}`
  const whole = `${at1}.jpg`
  return {
    full: one.m ? `${at1}-m.webp` : whole,
    small: one.s ? `${at1}-s.webp` : one.m ? `${at1}-m.webp` : whole,
    set: [one.s ? `${at1}-s.webp ${one.s}w` : '', one.m ? `${at1}-m.webp ${one.m}w` : '', `${whole} ${one.w}w`].filter(Boolean).join(', '),
    aspect: one.w / one.h,
    ...(one.fill ? { fills: true } : { sides: one.sides }),
    alt: `${name} Workspace chair${one.view ? `, ${one.view}` : ''}`,
    alone: true,
  }
}


/** A color's picture on the page it is bought on: one, the landscape (Dom, 30 Nov: "Remove the portrait second
 * photo from every single colourway in the checkout page within the WS app. So just one image - the landscape
 * one"). That is its lead's landscape, which fills its tile. A color with no lead yet (Dazzling Pink) has the
 * first landscape of its gallery in its place, and one with no landscape at all the first photograph it has.
 * (chair-photos.json still lists the upright and the studio shots, as the tool finds them: they are not shown.) */
const studio = (color: string): Shot[] => {
  const photos = PHOTOS[color]
  if (!photos) return []
  const wide = photos.checkout.find((one) => one.fill) ?? photos.gallery.find((slide) => slide.kind === 'wide')?.photos[0]
  const one = wide ? { ...wide, fill: true } : photos.checkout[0]
  return one ? [kept(color, photos.name, one)] : []
}
/** And the slides of its gallery. */
const slides = (color: string): Slide[] =>
  (PHOTOS[color]?.gallery ?? []).map((slide) => ({ kind: slide.kind === 'pair' ? 'pair' : slide.kind === 'portrait' ? 'portrait' : 'wide', shots: slide.photos.map((one) => kept(color, PHOTOS[color]!.name, one)) }))

/** A chair's picture on the page it is bought on: the landscape, alone (`studio`). A color with no folder yet
 * has none, and is shown the drawing anything without a picture is. */
const chair = (color: string): Shot[] => {
  // (made once for each color: a page that asks twice is given the same pictures, not ones like them)
  const made = MADE.get(color)
  if (made) return made
  const all = studio(color)
  MADE.set(color, all)
  return all
}
const MADE = new Map<string, Shot[]>()
const SLIDES = new Map<string, Slide[]>()

/** The chair's colors, by the names its products go by, in small letters. A color goes by its old names too,
 * in case a row in Airtable still has one: Matte Leather was Matte Black, Scuderia Red was Ferrari Red, and
 * Manhattan Blue took Tiffany Blue's place. */
const CHAIRS: Record<string, string> = {
  'workspace, matte leather': 'matte-black',
  'workspace, matte black': 'matte-black',
  'workspace chair': 'matte-black',
  'workspace, scuderia red': 'scuderia-red',
  'workspace, ferrari red': 'scuderia-red',
  'workspace chair, ferrari red': 'scuderia-red',
  'workspace, solar orange': 'solar-orange',
  'workspace, alexandrite': 'alexandrite',
  'workspace, illusion blue': 'illusion-blue',
  'workspace, supersonic': 'supersonic',
  'workspace, pearl lavender': 'pearl-lavender',
  'workspace, mantis green': 'mantis-green',
  // (and each of the sixteen more)
  ...Object.fromEntries(MORE_COLORS.map((color) => [`workspace, ${color.name.toLowerCase()}`, color.id])),
  'workspace, tiffany blue': 'manhattan-blue',
}

/** Which color a product is the chair in; null for anything that is not a chair. */
const chairOf = (product: Pick<Product, 'name' | 'kept'>): string | null => CHAIRS[keptName(product).trim().toLowerCase()] ?? null

/** The pictures as they are paged through. A tall photograph shares its page with the tall one after it, side
 * by side, so that the two of them fill the page; everything else has a page of its own. */
export function pagesOf(shots: Shot[]): Shot[][] {
  const pages: Shot[][] = []
  for (const shot of shots) {
    const last = pages[pages.length - 1]
    if (tall(shot) && last?.length === 1 && tall(last[0]!)) last.push(shot)
    else pages.push([shot])
  }
  return pages
}

// ---- The art pieces, and the pictures each has at each stop of the slider on its page
//
// A piece's page in Own has a slider with three stops (Dom, 1 Dec, evening: "VIP | Acrylic | Museum… Moving
// from left to right changes all three photos"; Product.tsx): VIP, where the piece is simply shown, and then
// the two ways it is sold. Each stop has its own pictures, declared here, a piece to a line:
//   VIP      the artwork itself, flat and whole (`artwork`), on a ground of its own colours, itself out of
//            focus (Dom, 30 Nov: "Use the coloured backgrounds with the gradient as the primary photo")
//   Acrylic  the piece on acrylic (`acrylic`): Shrug's photograph of it standing in a studio, whole on a tile of
//            that studio's own color (`STUDIO`, above); or, for a piece not yet photographed, the product shot
//            that was made of it, whole on a tile of its own white
//   Museum   the piece framed (`museum`): each a photograph with a page to itself, with what it shows. One of
//            the piece where it stands is shown whole, as it was taken; one of the piece by itself on a plain
//            wall, with wall to spare all round it, fills whatever shows it (`fills`)
// A stop a piece has no photograph for shows the artwork and nothing else: never the piece on acrylic under
// Museum, nor a frame under Acrylic.
//
// No picture of a piece is shown twice, at a stop or from one to the next (Dom, 8 Dec: "Many products, including
// 'Becoming Steve Jobs' show the same image multiple times at different views… Please fix and improve for all
// products, even if that means just showing the product once/twice if we only have the acrylic mockup and the
// full screen image"). Until then the artwork was the last picture of Acrylic and of Museum as well as VIP's own,
// and each of the first five had a "close look" on acrylic, which is the artwork again, cut closer: the same
// picture three times over. Now the artwork is VIP's, the piece on acrylic is Acrylic's and the piece framed is
// Museum's, each once; the close looks are not shown (their files are kept); and where the pictures are gone
// through in one row (a phone's page of a piece, `shotsOf`) it is the artwork, then that way's own, each once.
// Own's slideshow (`showOf` in Slideshow.tsx) has only those that fill a screen, the artwork and the piece
// framed: a studio shot on a plain ground is not in it (Dom, 8 Dec, later). Each picture is named by the number in its file's name, which is the
// order it came in (the five of 26 Nov: the product shot, the close look, the artwork; the sixth, of 1 Dec:
// "Main Image", the artwork, and "Framed"; the framed photographs of the evening of 1 Dec after those). A
// photograph that arrives is made ready with `python3 -I tools/store-pictures.py --from <its number>`, given
// its place at the end of its piece's line in SIZES above, and named on its piece's line here.
//
// Real photographs before made ones (Dom, 8 Dec: "There are bunch of new, real product images… Please replace the
// existing photos where it's a mock-up image being used. We should prioritise real product photography where-ever
// possible. If we don't yet have a real photo, skip this step for the specific product. We should still keep the
// full image example of the product wherever we have it"). Each piece photographed on acrylic shows that
// photograph at Acrylic, in place of the product shot that was made of it (its first file, kept and no longer
// shown): four of the six, and all twenty-nine that came after them, which had only their artwork. The artwork
// is kept as it was, at VIP. Tesla Flying came with two photographs, the same view from nearer and further: the
// one with room all round it is shown, once.
//
// Which pieces lack which (8 Dec). A photograph on acrylic: America Must Win and Return of the Jedi have none
// yet, and keep the product shot made of them. Framed: nothing new; America Must Win, Outatime and Return of the
// Jedi have none; Becoming Steve Jobs and Tesla Flying have one each, on the shelf; An Extraordinary Life has
// two, on the shelf (which leads: it is the photograph the other two have) and on a wall; none of the
// twenty-nine has one.

/** A stop of that slider: VIP, or a way the piece is sold. */
export type Stop = 'VIP' | Finish

interface Piece {
  /** The name Shrug gives it. */
  name: string
  /** The files it is kept in (store/public/pictures/<slug>-<n>.webp). */
  slug: string
  /** Which of them is the artwork itself. */
  artwork: number
  /** Which are of it on acrylic: Shrug's photograph of it in a studio where there is one, and otherwise the
   * product shot made of it on white. (Not the "close look" that came with the first five, their second file: it
   * is the artwork again, cut closer.) */
  acrylic: number[]
  /** Which are of it framed: each with what it shows, as it is said after the piece's name ("framed, on a
   * shelf"), and whether it is one that fills whatever shows it (the piece by itself, with room all round). */
  museum: { file: number; shows: string; fills?: boolean }[]
}
const PIECES: Piece[] = [
  { name: 'America Must Win', slug: 'art-america-must-win', artwork: 3, acrylic: [1], museum: [] },
  { name: 'Becoming Steve Jobs', slug: 'art-becoming-steve-jobs', artwork: 3, acrylic: [5], museum: [{ file: 4, shows: 'framed, on a shelf' }] },
  { name: 'Outatime', slug: 'art-outatime', artwork: 3, acrylic: [4], museum: [] },
  { name: 'Return of the Jedi', slug: 'art-return-of-the-jedi', artwork: 3, acrylic: [1], museum: [] },
  { name: 'Tesla Flying', slug: 'art-tesla-flying', artwork: 3, acrylic: [5], museum: [{ file: 4, shows: 'framed, on a shelf' }] },
  { name: 'An Extraordinary Life', slug: 'art-an-extraordinary-life', artwork: 1, acrylic: [4], museum: [{ file: 2, shows: 'framed, on a shelf' }, { file: 3, shows: 'framed, on a wall', fills: true }] },
  // (the pieces that came after the six, shared/new-art.ts: each its artwork, and since 8 Dec the photograph of
  // it on acrylic, its second file, where it has one in STUDIO; none framed, so Museum shows the artwork, as it
  // does for the three of the six with no photograph of them framed)
  ...Object.values(NEW_ART).map((name): Piece => {
    const slug = `art-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`
    return { name, slug, artwork: 1, acrylic: STUDIO[`${slug}-2`] ? [2] : [], museum: [] }
  }),
]

/** A piece's pictures at each stop, as they are drawn. Each says what it shows. */
const atStops = (piece: Piece): Record<Stop, Shot[]> => {
  const files = set(piece.slug)
  const flat = files[piece.artwork - 1]
  const artwork: Shot[] = flat ? [{ ...flat, alone: true, soft: true, alt: `${piece.name}: the artwork` }] : []
  const acrylic = piece.acrylic.flatMap((n, nth): Shot[] => {
    const shot = files[n - 1]
    if (!shot) return []
    // (a photograph of it in a studio is whole on its studio's own color, whichever it is of them; the first of
    // any other is the product shot made on white, and one after that fills whatever shows it)
    const studio = STUDIO[`${piece.slug}-${n}`]
    const alt = nth === 0 ? `${piece.name}, on acrylic` : `${piece.name}, on acrylic: picture ${nth + 1}`
    return [studio ? { ...shot, ground: studio, alt } : nth === 0 ? { ...shot, ground: '#fdfdfd', alt } : { ...shot, fills: true, alt }]
  })
  const museum = piece.museum.flatMap(({ file, shows, fills }): Shot[] => {
    const shot = files[file - 1]
    if (!shot) return []
    // (one that fills a tile squarer than itself is drawn wider than the tile is: it is never sent as its small
    // copy, which the browser, told only how wide the tile is, would otherwise choose where a screen is not dense)
    return [fills ? { ...shot, fills: true, set: shot.set?.split(', ').slice(1).join(', '), alt: `${piece.name}, ${shows}` } : { ...shot, alone: true, alt: `${piece.name}, ${shows}` }]
  })
  // (each stop has its own and nothing of another's; one with none of its own has the artwork)
  return { VIP: artwork, Acrylic: acrylic.length ? acrylic : artwork, Museum: museum.length ? museum : artwork }
}
/** …of every piece, by its name in small letters. */
const STOPS: Record<string, Record<Stop, Shot[]> | undefined> = Object.fromEntries(PIECES.map((piece) => [piece.name.toLowerCase(), atStops(piece)]))

/** Each of them with a photograph of it as a thing (on acrylic, whole on white, or else framed; the artwork
 * where it has neither) and the artwork itself, flat (which fills whatever it is put in): for a place that
 * shows the art without the catalogue, as the desk's widget does. */
export const ART: { name: string; shot: Shot; flat: Shot }[] = PIECES.flatMap((piece) => {
  const stops = STOPS[piece.name.toLowerCase()]!
  const flat = stops.VIP[0]
  return flat ? [{ name: piece.name, shot: stops.Acrylic.find((shot) => shot.ground) ?? stops.Museum.find((shot) => !shot.soft) ?? flat, flat }] : []
})

/** The books Shrug likes that are other people's (Dom, 1 Dec: "we also want to share theirs"), by their names,
 * and the file each one's photograph is kept in. */
const LOVED: [string, string][] = [
  ['Zero to One', 'loved-zero-to-one'],
  ['The Almanack of Naval Ravikant', 'loved-the-almanack-of-naval-ravikant'],
  ['The Anthology of Balaji', 'loved-the-anthology-of-balaji'],
  ['Read Write Own', 'loved-read-write-own'],
  ['The Messy Middle', 'loved-the-messy-middle'],
  ['Secrets of Sand Hill Road', 'loved-secrets-of-sand-hill-road'],
  ['Measure What Matters', 'loved-measure-what-matters'],
  ['The Beginning of Infinity', 'loved-the-beginning-of-infinity'],
  ['The Everything Store', 'loved-the-everything-store'],
  ['Who Is Michael Ovitz?', 'loved-who-is-michael-ovitz'],
  ['Runnin’ Down a Dream', 'loved-runnin-down-a-dream'],
  ['Life at the Speed of Play', 'loved-life-at-the-speed-of-play'],
  ['Incorruptible', 'loved-incorruptible'],
  // (the twenty-eight of 3 Dec)
  ['Breakfast with Pops', 'loved-breakfast-with-pops'],
  ['What You Do Is Who You Are', 'loved-what-you-do-is-who-you-are'],
  ['The Hard Thing About Hard Things', 'loved-the-hard-thing-about-hard-things'],
  ['Pattern Breakers', 'loved-pattern-breakers'],
  ['The Power Law', 'loved-the-power-law'],
  ['Return to the Little Kingdom', 'loved-return-to-the-little-kingdom'],
  ['Jony Ive', 'loved-jony-ive'],
  ['The Book of Elon', 'loved-the-book-of-elon'],
  ['Steve Jobs', 'loved-steve-jobs'],
  ['Shop Different', 'loved-shop-different'],
  ['Built to Grow', 'loved-built-to-grow'],
  ['High Growth Handbook', 'loved-high-growth-handbook'],
  ['The Singularity Is Near', 'loved-the-singularity-is-near'],
  ['The Score Takes Care of Itself', 'loved-the-score-takes-care-of-itself'],
  ['The Launch Pad', 'loved-the-launch-pad'],
  ['The Diversity Myth', 'loved-the-diversity-myth'],
  ['Unicorn Team', 'loved-unicorn-team'],
  ['How to Create a Mind', 'loved-how-to-create-a-mind'],
  ['Cinema Speculation', 'loved-cinema-speculation'],
  ['Founders at Work', 'loved-founders-at-work'],
  ['The 1% Diary', 'loved-the-1-diary'],
  ['The Book With No Pictures', 'loved-the-book-with-no-pictures'],
  ['#GIRLBOSS', 'loved-girlboss'],
  ['Virgil Abloh: Figures of Speech', 'loved-virgil-abloh-figures-of-speech'],
  ['The Lean Startup', 'loved-the-lean-startup'],
  ['So Good They Can’t Ignore You', 'loved-so-good-they-cant-ignore-you'],
  ['The Creative Act', 'loved-the-creative-act'],
  ['Steve Jobs in Exile', 'loved-steve-jobs-in-exile'],
]

/** Where the book is in each of those photographs: the box round its cover (left, top, right, foot, each a
 * share of the photograph), read off the photographs themselves on 1 Dec. Its page fills its tile with the
 * photograph about its cover (Dom, 1 Dec: "Use a full screen photo for the preview"), and the cover is whole in
 * it whatever shape the tile is. A photograph put in their place needs its own box here. */
const LOVED_AT: Record<string, [number, number, number, number]> = {
  'loved-zero-to-one': [0.25, 0.26, 0.79, 0.79],
  'loved-the-almanack-of-naval-ravikant': [0.27, 0.35, 0.67, 0.75],
  'loved-the-anthology-of-balaji': [0.3, 0.31, 0.72, 0.9],
  'loved-read-write-own': [0.2, 0.2, 0.82, 0.82],
  'loved-the-messy-middle': [0.28, 0.25, 0.8, 0.75],
  'loved-secrets-of-sand-hill-road': [0.33, 0.21, 0.7, 0.86],
  'loved-measure-what-matters': [0.31, 0.31, 0.71, 0.76],
  'loved-the-beginning-of-infinity': [0.25, 0.31, 0.73, 0.88],
  'loved-the-everything-store': [0.38, 0.24, 0.64, 0.83],
  'loved-who-is-michael-ovitz': [0.16, 0.1, 0.86, 0.8],
  'loved-runnin-down-a-dream': [0.35, 0.23, 0.84, 0.73],
  'loved-life-at-the-speed-of-play': [0.23, 0.33, 0.98, 0.78],
  'loved-incorruptible': [0.16, 0.21, 0.8, 0.83],
  // (the twenty-eight of 3 Dec, read off the photographs on 4 Dec)
  'loved-breakfast-with-pops': [0.18, 0.21, 0.87, 0.87],
  'loved-what-you-do-is-who-you-are': [0.18, 0.19, 0.84, 0.84],
  'loved-the-hard-thing-about-hard-things': [0.34, 0.18, 0.65, 0.88],
  'loved-pattern-breakers': [0.25, 0.27, 0.75, 0.85],
  'loved-the-power-law': [0.3, 0.23, 0.73, 0.74],
  'loved-return-to-the-little-kingdom': [0.26, 0.25, 0.75, 0.86],
  // (its cover runs off the foot of its photograph: the box is round its lettering)
  'loved-jony-ive': [0.12, 0.1, 0.71, 0.9],
  'loved-the-book-of-elon': [0.34, 0.19, 0.68, 0.94],
  'loved-steve-jobs': [0.27, 0.11, 0.63, 0.98],
  'loved-shop-different': [0.33, 0.11, 0.69, 0.93],
  'loved-built-to-grow': [0.21, 0.13, 0.57, 0.93],
  // (its cover runs off the head of its photograph)
  'loved-high-growth-handbook': [0.26, 0.05, 0.71, 0.87],
  'loved-the-singularity-is-near': [0.3, 0.33, 0.69, 0.77],
  'loved-the-score-takes-care-of-itself': [0.33, 0.33, 0.68, 0.73],
  'loved-the-launch-pad': [0.38, 0.25, 0.61, 0.76],
  'loved-the-diversity-myth': [0.37, 0.22, 0.63, 0.82],
  'loved-unicorn-team': [0.35, 0.14, 0.66, 0.79],
  'loved-how-to-create-a-mind': [0.36, 0.22, 0.63, 0.8],
  'loved-cinema-speculation': [0.38, 0.26, 0.65, 0.82],
  'loved-founders-at-work': [0.35, 0.16, 0.63, 0.75],
  'loved-the-1-diary': [0.36, 0.19, 0.66, 0.78],
  'loved-the-book-with-no-pictures': [0.34, 0.19, 0.67, 0.8],
  'loved-girlboss': [0.23, 0.35, 0.64, 0.8],
  'loved-virgil-abloh-figures-of-speech': [0.34, 0.16, 0.65, 0.73],
  'loved-the-lean-startup': [0.31, 0.15, 0.68, 0.79],
  'loved-so-good-they-cant-ignore-you': [0.23, 0.38, 0.55, 0.9],
  'loved-the-creative-act': [0.09, 0.1, 0.46, 0.65],
  'loved-steve-jobs-in-exile': [0.3, 0.08, 0.71, 0.91],
  // A book's second photograph has a box of its own, under the name of its file: the stack of Zero to One and
  // the row of Read Write Own that came with the folder of 3 Dec, and Built to Grow's cover close to
  'loved-built-to-grow-2': [0.38, 0.33, 0.68, 0.66],
  'loved-zero-to-one-2': [0.02, 0.4, 0.77, 0.93],
  'loved-read-write-own-2': [0.4, 0.07, 0.82, 0.94],
}

/** By name, in small letters: the name a thing is known by (shared/rules.ts, `keptName`), so that one renamed in
 * Settings keeps its photographs. (The chair, in each of its colors, is found by `chairOf`.) */
const KEPT: Record<string, Shot[]> = {
  // (Chromatic and the WS Catalog lead with Shrug's photographs of the book itself, in a studio: Dom, 8 Dec, "We
  // should prioritise real product photography where-ever possible". Each had a made-up picture of its cover
  // first until then, its first file, which is kept and no longer shown; its spreads follow, as they did)
  chromatic: picked('chromatic', [4, 5, 6, 2, 3], { 4: 'Chromatic: its cover', 5: 'Chromatic: its spine', 6: 'Chromatic: its back cover' }),
  'art on acrylic': set('art-on-acrylic'),
  // (the six pieces are not here: each has its pictures by the way it is made, `STOPS`, above)
  'ws catalog': picked('ws-catalog', [5, 6, 7, 2, 3, 4], { 5: 'WS Catalog: its cover', 6: 'WS Catalog: its spine and cover', 7: 'WS Catalog: its cover, close' }),
  // Its cover is a book in the middle of a plain grey ground, with room all round: a place of another shape shows
  // the middle of it, edge to edge, so the book is as large as the place allows. Its spreads each have a page to themselves
  'build the future': set('build-the-future').map((shot, n) => (n === 0 ? { ...shot, fills: true, alt: 'Build the Future, Collector’s Edition: its cover' } : { ...shot, alone: true, alt: 'A spread from Build the Future' })),
  'shrug 2027': set('shrug-2027'),
  'in plain sight': set('shrug-2027'),
  ...Object.fromEntries(LOVED.map(([name, slug]) => [name.toLowerCase(), set(slug).map((shot, n) => ({ ...shot, subject: LOVED_AT[n ? `${slug}-${n + 1}` : slug] }))])),
}

/** A piece's pictures at each stop, by a product's name ("Outatime", "Outatime, Museum"); nothing, for
 * anything that is not one of the pieces kept here. (The way it is made is read off its name by the store's
 * own rule, shared/rules.ts: a product named as a piece is taken to be one.) */
const stopsOfName = (name: string): Record<Stop, Shot[]> | undefined => STOPS[pieceOf({ kind: 'Art', name }).toLowerCase()]
/** …of a thing, which may say what kind of thing it is. A thing known not to be art is never given a piece's
 * pictures, whatever it is called: “Pattern Breakers” is a piece in Own and, since 3 Dec, a book in Read, and
 * the book's page was showing the piece. (One that does not say its kind is read by its name, as it was.) */
type Named = Pick<Product, 'name' | 'kept'> & { kind?: Product['kind'] }
const stopsFor = (product: Named): Record<Stop, Shot[]> | undefined => (product.kind && product.kind !== 'Art' ? undefined : stopsOfName(keptName(product)))

/** The pictures a piece has at each stop of its page's slider (above): at VIP, and at the way each product of
 * it is made. Null for anything that is not a piece with its pictures here. */
export function stopsOf(product: Named): Record<Stop, Shot[]> | null {
  return stopsFor(product) ?? null
}

/** The picture a thing goes by wherever it is one among others: a shelf, a row along a foot, a thumbnail. It
 * is its first photograph, but for an art piece, which goes by the artwork itself, flat and whole, and never
 * by its photograph as an object on white (Dom, 30 Nov: "Use full image on the view all ArtStore page. No
 * renders out there"). */
export function faceOf(product: Named & Pick<Product, 'picture' | 'pictures'>): Shot | undefined {
  return stopsFor(product)?.VIP[0] ?? shotsOf(product)[0]
}

/** A product's own pictures (Products → Picture), as photographs: the first's small one is Airtable's. */
const airtableShots = (product: Pick<Product, 'picture' | 'pictures'>): Shot[] => {
  const all = product.pictures?.length ? product.pictures : product.picture ? [product.picture] : []
  return all.map((full, n) => ({ full, small: n === 0 && product.picture ? product.picture : full }))
}

/** The file a photograph kept with the site is, at its largest: the one copied into Airtable (`shownOf`). */
const wholeOf = (shot: Shot): string => (shot.set ? shot.set.split(', ').at(-1)!.split(' ')[0]! : shot.full)
/** The name of a file, from where it is: "01__5F4A9686.jpg". */
const fileName = (url: string) => {
  try {
    return decodeURIComponent(url.split(/[?#]/)[0]!.split('/').pop() ?? '').toLowerCase()
  } catch {
    return ''
  }
}

/** Its own pictures, as they are shown: each that is a photograph kept with the site, copied into Airtable (it has
 * that photograph's file name), is drawn as that photograph is, from the site, at its sizes and in its shape; any
 * other is Airtable's own. `kept` is what of the site's photographs it is to be found among: this product's. */
function ownShots(product: Pick<Product, 'picture' | 'pictures' | 'pictureNames'>, kept: Shot[]): Shot[] {
  const byName = new Map(kept.map((shot) => [fileName(wholeOf(shot)), shot]))
  return airtableShots(product).map((shot, n) => byName.get(fileName(product.pictureNames?.[n] ?? '')) ?? byName.get(fileName(shot.full)) ?? shot)
}

/** Every photograph of a product, the first first; empty where it has none. The photographs kept with the site
 * are Shrug's approved ones, and are the ones shown; a product's own pictures in Airtable are shown where it has
 * none of those, and in place of them where its row says so (Products → Use Airtable images, ticked: 7 Dec). Since
 * 8 Dec that is in place of them, and not ahead of them: Settings shows the pictures a product has as they are
 * shown, and the first change made there to one that shows the site's copies them into Airtable, ticks it, and
 * then makes the change, so that what is shown is Airtable's from then on, every picture of it, in its order (Dom,
 * 8 Dec: "show the images the site actually shows", and add, move and delete them). A row's old pictures do not
 * displace them unless it is ticked. A chair is the exception: what it is bought by is the landscape of its colour
 * (`chair`, above: Dom, 30 Nov), which stays; its own pictures are the ones WS shows beside it (`galleryOf`). */
export function shotsOf(product: Named & Pick<Product, 'picture' | 'pictures' | 'ownPictures' | 'pictureNames'>): Shot[] {
  if (!product.ownPictures || !airtableShots(product).length) return builtShots(product)
  const color = chairOf(product)
  const bought = color ? chair(color) : []
  if (bought.length) return bought
  return ownShots(product, builtShots(product))
}

/** The photographs kept with the site that a product shows where its row does not have its own lead (`shotsOf`;
 * for a chair, the ones WS shows beside it, `galleryOf`), in their order, each by where its file is at its largest
 * on the site ("/vip/store/pictures/…") and its small one: what Settings shows of a product until it is changed,
 * and what is copied into Airtable then. Empty for a product the site has none for. */
export function shownOf(product: Named & Pick<Product, 'picture' | 'pictures'>): { path: string; small: string; name: string }[] {
  const color = chairOf(product)
  const shots = color ? (SLIDES.get(color) ?? slides(color)).flatMap((slide) => slide.shots) : stopsFor(product) || KEPT[keptName(product).trim().toLowerCase()] ? builtShots(product) : []
  return shots.map((shot) => ({ path: wholeOf(shot), small: shot.small, name: fileName(wholeOf(shot)) }))
}

function builtShots(product: Named & Pick<Product, 'picture' | 'pictures'>): Shot[] {
  const color = chairOf(product)
  // An art piece is sold two ways, each a product ("America Must Win, Museum"), and each has the pictures of
  // its own way: the artwork first, as a page that shows them in a row opens on it (the phone's), and then the
  // photographs of the piece made that way, each once. Never the other way's: a frame is not shown as the piece
  // on acrylic
  const piece = color ? undefined : stopsFor(product)
  if (piece) {
    const way = piece[finishOf({ kind: 'Art', name: keptName(product) }) ?? 'Acrylic']
    return [...piece.VIP, ...way.filter((shot) => !shot.soft)]
  }
  const ours = color ? chair(color) : KEPT[keptName(product).trim().toLowerCase()]
  if (ours?.length) return ours
  return airtableShots(product)
}

/** Where the chair is across a photograph that is cut to an upright tile (the catalogue's), where that is not
 * its middle: how far across, as the tile is told (`object-position`). */
const CATALOG_AT: Record<string, string> = {
  'matte-black/gallery/01__5F4A9686': '16% 50%',
  'alexandrite/gallery/02__5F4A9806': '10% 50%',
  'mantis-green/gallery/03__5F4A0304-2': '90% 50%',
  'reserve-green/gallery/01__5F4A9658': '20% 50%',
}
/** A color whose catalogue photograph is not the one the rule below would take: the rule's would be of the
 * chair being made, and not of the chair. */
const CATALOG_PICK: Record<string, string> = { 'scuderia-red': 'gallery/03__5F4A3620', 'fractured-love': 'gallery/02__5F4A3165' }

/** The one photograph of a color that Workspace's catalogue shows (Dom, 27 Nov: every colorway, upright, the
 * cinematic ones). It is the color's own catalogue photograph where it has one (`catalog/` in its folder);
 * otherwise the best there is in its gallery for an upright tile: an upright photograph, or else one taken
 * out in the world rather than close up, or else whatever it has. One that is wider than it is tall is cut to
 * the tile about where the chair is. */
export function catalogOf(color: string): Shot | null {
  const has = PHOTOS[color]
  if (!has) return null
  const own = has.catalog?.[0]
  const inGallery = has.gallery.flatMap((slide) => slide.photos)
  const photographs = inGallery.filter((one) => !one.file.startsWith('lead/'))
  const one = own ?? photographs.find((p) => p.file === CATALOG_PICK[color]) ?? photographs.find((p) => p.h > p.w) ?? photographs.find((p) => !/^close-up/.test(p.view ?? '')) ?? photographs[0] ?? inGallery[0] ?? has.checkout[0]
  if (!one) return null
  const shot = kept(color, has.name, one)
  return { ...shot, at: CATALOG_AT[`${color}/${one.file}`] ?? '50% 50%' }
}

/** A chair's gallery, as Workspace shows it in its window, a slide at a time: Shrug's own slides for its
 * color. Empty for a color with no folder yet, and for anything that is not a chair. */
export function galleryOf(product: Pick<Product, 'name' | 'kept' | 'picture' | 'pictures' | 'ownPictures' | 'pictureNames'>): Slide[] {
  const color = chairOf(product)
  const made = color ? (SLIDES.get(color) ?? slides(color)) : []
  if (color) SLIDES.set(color, made)
  // (a chair whose row says its own pictures are the ones shown has them in place of these, in their order: Dom,
  // 8 Dec. Each that is one of these, copied into Airtable from Settings, is that photograph in its shape, so that
  // they are slid through as they were; a landscape fills the window, two uprights one after the other share it,
  // and any other is shown whole)
  if (!product.ownPictures || !airtableShots(product).length) return made
  const own = ownShots(product, made.flatMap((slide) => slide.shots))
  const out: Slide[] = []
  for (let n = 0; n < own.length; n++) {
    const shot = own[n]!
    const next = own[n + 1]
    const upright = (one: Shot | undefined) => !!one?.aspect && one.aspect < 1
    if (shot.aspect && shot.aspect > 1) out.push({ kind: 'wide', shots: [shot] })
    else if (upright(shot) && upright(next) && made.some((slide) => slide.kind === 'pair' && slide.shots.includes(shot))) out.push({ kind: 'pair', shots: [shot, next!] }), n++
    else out.push({ kind: 'portrait', shots: [shot] })
  }
  return out
}

/** What a picture that is waited for is given, on its tile: it comes in as it arrives, over the tile's own ground,
 * and does not drop into place a strip at a time (app.css, img[data-arrives]; Dom, 8 Dec: "Improve loading time
 * and loading state for Own app"). One the browser already has is there at once. */
export const arriving = {
  'data-arrives': '',
  ref: (el: HTMLImageElement | null) => {
    if (el && el.complete && el.naturalWidth && !el.hasAttribute('data-in')) el.setAttribute('data-in', 'had')
  },
  onLoad: (e: { currentTarget: HTMLImageElement }) => {
    if (!e.currentTarget.hasAttribute('data-in')) e.currentTarget.setAttribute('data-in', '')
  },
}

/** How wide a photograph is drawn in the display, for the browser to choose a file by. A tile is 4 by 5 and
 * the picture fills it, so one that is wider than the tile is drawn wider than the tile is. */
export function tileSizes(shot: Shot): string | undefined {
  if (!shot.set || !shot.aspect) return undefined
  // (one shown whole on its own ground is never drawn wider than the tile)
  const over = shot.ground || shot.sides ? 1 : Math.max(1, shot.aspect / 0.8)
  const vw = (share: number) => `${Math.round(share * over)}vw`
  return `(max-width: 739px) ${vw(50)}, (min-width: 1700px) ${vw(25)}, ${vw(33)}`
}

/** And on a product's own screen, where it is shown whole in a tile that is most of the window. */
export function wholeSizes(shot: Shot): string | undefined {
  if (!shot.set || !shot.aspect) return undefined
  // (one that fills its tile is as wide as the tile, or wider where the tile is taller than it; and so is one
  // that fills it about its subject)
  if (shot.fills || shot.subject) return '(max-width: 739px) max(calc(100vw - 40px), 46vh), max(58vw, calc(100vh - 200px))'
  const a = shot.aspect.toFixed(3)
  // (a studio shot is as tall as its tile, which in a window of the desktop is nearly as tall as the window)
  if (shot.sides) return `(max-width: 739px) min(calc(100vw - 40px), calc(60vh * ${a})), min(58vw, calc(100vh * ${a}))`
  return `(max-width: 739px) min(calc(100vw - 40px), calc(46vh * ${a})), min(58vw, calc((100vh - 200px) * ${a}))`
}
