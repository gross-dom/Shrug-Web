// The chair's colors beyond the eight the studio opens on: sixteen more, each made to order. Workspace shows
// them as a grid to pick from (src/apps/Workspace.tsx); the store sells each as a chair of its own (in the
// demo, store/src/demo.ts; for real, a row each in Shrug's Products).
//
// They are Shrug's own: the names, finishes and values are from the Workspace design as redrawn on 25 Nov
// (the "Sixteen more" board of the Shrug.VIP v1 designs, set from the catalog's swatches converted to sRGB;
// where a swatch and the reference photographs disagree, the photographs won). The reference photographs
// are the standard for the paint: a value here is where the match starts. Change one here and everything
// that shows the color follows.

/** How a paint is finished. One paint material, in seven settings (and Matte Leather's, which has no gloss). */
export type Finish = 'matte' | 'gloss' | 'pearl' | 'metallic' | 'shift' | 'holo' | 'uv'

/** A finish, as the catalog words it. */
export const FINISH_WORDS: Record<Finish, string> = {
  matte: 'Matte',
  gloss: 'High gloss',
  pearl: 'Pearl',
  metallic: 'Metallic',
  shift: 'Color-shifting',
  holo: 'Holographic',
  uv: 'Glows under black light',
}

export interface MoreColor {
  /** A short name for it in addresses and files: "neutron-star". */
  id: string
  name: string
  /** As a hex color. For a paint that shifts, the one color it is shown as where there is room for one. */
  color: string
  finish: Finish
  /** A paint that shifts with the angle it is seen from: the colors it moves through, first to last. */
  shift?: string[]
}

/** The eight the studio opens on (Workspace's "Eight priority" board), each to be had now. Each is ONE value
 * here: the studio, the dock's dot, the paint on the chair (src/data/workspace.ts, PAINTS) and what .VIP sets
 * beside a company's brand colours (shared/views.ts) are all drawn from it. Matte Leather is the chair as it
 * comes, in black: it went by Matte Black until the launch list of 27 Nov, and keeps that as its id. */
export const FIRST_COLORS: MoreColor[] = [
  { id: 'matte-black', name: 'Matte Leather', color: '#141414', finish: 'matte' },
  { id: 'scuderia-red', name: 'Scuderia Red', color: '#ff302c', finish: 'gloss' },
  { id: 'solar-orange', name: 'Solar Orange', color: '#ff7900', finish: 'gloss' },
  { id: 'alexandrite', name: 'Alexandrite', color: '#6e5e72', finish: 'shift', shift: ['#1c3146', '#6e5e72', '#b47e62'] },
  { id: 'illusion-blue', name: 'Illusion Blue', color: '#2386f7', finish: 'metallic' },
  { id: 'supersonic', name: 'Supersonic', color: '#ffffff', finish: 'gloss' },
  { id: 'pearl-lavender', name: 'Pearl Lavender', color: '#c4b5ea', finish: 'pearl' },
  { id: 'mantis-green', name: 'Mantis Green', color: '#13c334', finish: 'pearl' },
]

export const MORE_COLORS: MoreColor[] = [
  { id: 'neutron-star', name: 'Neutron Star', color: '#4a52d2', finish: 'shift', shift: ['#051a83', '#4a52d2', '#9375f3'] },
  { id: 'gummi-berry', name: 'Gummi Berry', color: '#724f93', finish: 'shift', shift: ['#49076e', '#724f93', '#a96142'] },
  { id: 'luxury-bronze', name: 'Luxury Bronze', color: '#968677', finish: 'metallic' },
  { id: 'smurf', name: 'Smurf', color: '#56aae3', finish: 'metallic' },
  { id: 'nuclear-pink', name: 'Nuclear Pink', color: '#fa9a9a', finish: 'uv' },
  { id: 'championship-green', name: 'Championship Green', color: '#0b9d6e', finish: 'metallic' },
  { id: 'interstellar-black', name: 'Interstellar Black', color: '#2d3140', finish: 'holo', shift: ['#23242e', '#4f6488', '#6a5690', '#2d3140'] },
  // (Proton Sparkle took Hulk Green's place on 27 Nov, Hulk Green being too near Mantis Green: a paint that goes
  // from maroon to copper, its values taken from the paint in its own photographs)
  { id: 'proton-sparkle', name: 'Proton Sparkle', color: '#9a4c36', finish: 'shift', shift: ['#561d1a', '#9a4c36', '#d07c58'] },
  { id: 'reserve-green', name: 'Reserve Green', color: '#978d47', finish: 'shift', shift: ['#15431d', '#3e7839', '#b98e44', '#f5c077'] },
  { id: 'nuclear-green', name: 'Nuclear Green', color: '#aaf68e', finish: 'uv' },
  { id: 'nuclear-violet', name: 'Nuclear Violet', color: '#e9a6e8', finish: 'uv' },
  // (Dazzling Pink is the magenta of its photographs, which since 27 Nov are the Luxury Pink set: it was a pink-red)
  { id: 'dazzling-pink', name: 'Dazzling Pink', color: '#e434a6', finish: 'metallic' },
  { id: 'palleon-panther', name: 'Palleon Panther', color: '#939f9b', finish: 'shift', shift: ['#9da2aa', '#8fb8b0', '#8fa9c9'] },
  { id: 'giallo-yellow', name: 'Giallo Yellow', color: '#f2c81b', finish: 'gloss' },
  // (Manhattan Blue took Tiffany Blue's place on the launch list of 27 Nov: a pale aqua metallic, its value taken
  // from the paint in its own photographs)
  { id: 'manhattan-blue', name: 'Manhattan Blue', color: '#89becc', finish: 'metallic' },
  { id: 'fractured-love', name: 'Fractured Love', color: '#6e0301', finish: 'metallic' },
]

/** One line about each color: the chair's write-up at checkout, and only there (Dom, 28 Nov: not in the studio).
 * In the demo it is the product's description; in the real store that is Products → Description, which is
 * Shrug's to write. Nineteen are the lines on workspace.vip's page for each (workspace.vip/products/…), as Dom
 * took them on 28 Nov: some whole, some cut to their first sentence, and each under the name the color has here
 * (Mantis Green for Lambo Mantis, Reserve Green for Lambo Reserve, Giallo Yellow for Ferrari Yellow);
 * Supersonic's is the catalog's. The other five (Matte Leather, Scuderia Red, Illusion Blue, Luxury Bronze,
 * Nuclear Pink) are written here, at Dom's asking, the site's own lines for them not being wanted: each says
 * no more than the color's photographs and its finish show. */
export const COLOR_LINES: Record<string, string> = {
  'matte-black': 'Matte Leather is a solid black with a matte finish and a leather seat.',
  'scuderia-red': 'Scuderia Red is a bright racing red with a high gloss finish.',
  'illusion-blue': 'Illusion Blue is a deep electric blue with a fine metallic sparkle and a high gloss finish.',
  'solar-orange': 'Solar Orange is a rich automotive orange with a high-gloss finish.',
  alexandrite: 'Alexandrite is a beautiful, sparkling transparent blue with gold and violet metallic.',
  supersonic: 'Inspired by Boom Supersonic.',
  'pearl-lavender': 'Pearl Lavender is a light transparent lavender that has a silver sparkle with a high gloss finish.',
  'mantis-green': 'Mantis Green is an OEM matched green with a high gloss finish.',
  'neutron-star': 'Neutron Star is a deep blue to violet color-shifting metallic.',
  'gummi-berry': 'Gummi Berry is a deep, burgundy violet, dusted with gold metallic and a high gloss finish.',
  'luxury-bronze': 'Luxury Bronze is a warm bronze metallic with a fine gold flake and a high gloss finish.',
  smurf: 'The Smurf is a sleek sky blue with a subtle color shifting rainbow metallic.',
  'nuclear-pink': 'Nuclear Pink is a soft coral pink that glows when exposed to black light.',
  'championship-green': 'Designed for the 2024 NBA Champions.',
  'interstellar-black': 'Interstellar Black is a deep black color with a vibrant rainbow color shifting effect.',
  'proton-sparkle': 'Proton Sparkle is a fine red to red/gold color shifting metallic with a high gloss finish.',
  'reserve-green': 'Reserve Green is a rich, emerald green dusted with gold metallic and glossy finish.',
  'nuclear-green': 'Nuclear Green is a light lime green with a cool hue that glows when exposed to black light.',
  'nuclear-violet': 'Nuclear Violet is a rich lavender pink that glows when exposed to black light.',
  'dazzling-pink': 'Dazzling Pink is a pink top coat with a fine metallic sparkle and high gloss finish.',
  // (the page's line has no "a" before "silvery": put in here)
  'palleon-panther': 'Palleon Panther is a silvery white vein that shifts to turquoise green and blue in the light.',
  'giallo-yellow': 'Giallo Yellow is an OEM matched Ferrari Giallo Modena with a gloss finish.',
  'manhattan-blue': 'Manhattan Blue is a shiny turquoise blue metallic with a high gloss finish.',
  'fractured-love': 'Fractured Love is a deep blood red metallic with a “fractured”, high-gloss finish.',
}

/** Every colour the chair comes in that the site was built with: the eight, then the sixteen more. */
export const ALL_COLORS: MoreColor[] = [...FIRST_COLORS, ...MORE_COLORS]

/** Names a chair was sold under before its colour had the name it has now. */
const OLD_CHAIR_NAMES: Record<string, string> = {
  'workspace, matte black': 'matte-black',
  'workspace chair': 'matte-black',
  'workspace, ferrari red': 'scuderia-red',
  'workspace chair, ferrari red': 'scuderia-red',
  'workspace, tiffany blue': 'manhattan-blue',
}

/** Which of the colours a chair is, by the name the store sells it under ("Workspace, Scuderia Red"); null for
 * any other. */
export function colorIdOfChair(name: string): string | null {
  const said = name.trim().toLowerCase()
  return ALL_COLORS.find((color) => `workspace, ${color.name.toLowerCase()}` === said)?.id ?? OLD_CHAIR_NAMES[said] ?? null
}

/** The colour a chair is painted, as #rrggbb: its colour's own value, where it is one the site was built with;
 * otherwise what its row says (Products → Colour), for a colour made in Settings. Null for a chair with neither. */
export function colorOfChair(chair: { name: string; colour?: string | null; kept?: string }): string | null {
  // (by the name it is known by: one renamed in Settings is still the chair in its colour. shared/rules.ts, `keptName`)
  const id = colorIdOfChair(chair.kept || chair.name)
  const built = id ? ALL_COLORS.find((color) => color.id === id)?.color : null
  return built ?? (chair.colour && /^#[0-9a-f]{6}$/i.test(chair.colour.trim()) ? chair.colour.trim().toLowerCase() : null)
}

/** Whether a chair, by the name the store sells it under ("Workspace, Neutron Star"), is one of these: made to
 * order, where the eight the studio opens on are to be had now. */
export const madeToOrder = (name: string): boolean => {
  const said = name.trim().toLowerCase()
  return MORE_COLORS.some((color) => said === `workspace, ${color.name.toLowerCase()}`)
}
