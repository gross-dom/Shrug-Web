// What is in Netflix (src/apps/Netflix.tsx): the Library, and nothing else (Dom, 4 Dec: "Remove Documents from this
// app. Just keep the Library - everything should open in-app rather than in a new window"), set out as Netflix sets
// out its home (Dom, 4 Dec, later: "Change the Netflix app to look exactly like Netflix (including the 'featured'
// background image/carousel, etc). Use placeholder images for each of the books and the background image for now").
//
// The Library is what Read's Library held on the desk until 3 Dec (Dom: "Remove Library from Read and keep this to
// books only", and, of this app, that it "will contain the PDFs"): the reader's own editions (src/data/editions.ts:
// Frequently Asked, In Their Words, The Portfolio), in their order. They are not files: each is read a page at a time
// in the reader there already was (src/apps/Reader.tsx), which opens in Netflix's own window, over its home, with the
// way back to it. They are anyone's to read (Dom, 3 Dec, of the lock one had: "Remove this. We're keeping all PDFs
// public at launch"); one that the store says is for members (src/os/library.ts) would ask whoever is not logged in
// to log in, as it did in Read.
//
// What the home says of a title is the title's own: its name, who made it and the line under its name are the ones
// on its title page (editions.ts), and its chapters are its chapters. Nothing is written for it here.
//
// TO ADD SOMETHING TO READ: add an edition to src/data/editions.ts. It is in the Library row here at once, is
// featured in its turn at the head of the home, and opens in this window as the others do. Give it pictures below;
// until it has them its tile and its place at the head are its name on a colour (LIBRARY_TONES).
//
// THE PICTURES ARE STAND-INS (Dom: "placeholder images … for now"). Each title has two, both sixteen by nine, under
// public/netflix/: the one on its tile (640 by 360 is plenty) and the large one behind it when it is featured and at
// the head of its More Info (1920 by 1080). The six there now were drawn by a script from numbers alone (far hills
// under a light, in each title's colour): nothing photographed, nobody's work. TO CHANGE ONE: put the new picture in
// public/netflix/ and change its line below. A title's name is set over its picture in type, at the lower left: a
// picture with the name already in it would say it twice.
//
// Until 4 Dec it had two more rows, of documents that opened in Preview, in a window of its own: Documents (the
// One-pager and Notable Owners) and Updates (the Updates folder's). Both went on 4 Dec. The documents themselves are
// where they were: the One-pager in Apps, Notable Owners in Workspace, the updates in the Updates folder.

/** The row's heading. */
export const LIBRARY = 'Library'

/** The titles a visitor has put by (src/os/mylist.ts): its row, its page, and its place in the bar. */
export const MY_LIST = 'My List'

/** How long a title is featured at the head of the home before the next takes its place, in milliseconds. */
export const FEATURED_FOR = 8000

/** A title's pictures, as files under public/: the one on its tile, and the large one behind it when it is featured. */
export interface Pictures {
  tile: string
  hero: string
}

/** Each title's pictures, by what its edition goes by (editions.ts, `of`). STAND-INS, every one: see above. */
export const PICTURES: Record<string, Pictures> = {
  'frequently asked': { tile: 'netflix/frequently-asked.webp', hero: 'netflix/frequently-asked-hero.webp' },
  'in their words': { tile: 'netflix/in-their-words.webp', hero: 'netflix/in-their-words-hero.webp' },
  'the portfolio': { tile: 'netflix/the-portfolio.webp', hero: 'netflix/the-portfolio-hero.webp' },
}

/** The colour of a title with no picture, by its place in the Library: the ones their covers had on Read's shelf. */
export const LIBRARY_TONES = ['#1f3a5f', '#5a2a3c', '#2f4a3a', '#4a3a6a', '#6a4a22']

/** A picture's address, as a page asks for it: one of the files above (under public/, after the site's base), or
 * an address set in Settings as it stands (a path on this site, https://…, or the demo's upload, kept in the browser). */
export const addressOf = (src: string, base: string) => (/^(?:https?:|data:|blob:|\/)/i.test(src) ? src : `${base}${src}`)

/** The titles' pictures as Shrug's team has set them in Settings (src/content/netflix.ts): written over the ones
 * above, in place. A title left out of `next` has none, and is set on its colour. */
export function drawPictures(next: Record<string, Pictures>) {
  for (const of of Object.keys(PICTURES)) delete PICTURES[of]
  Object.assign(PICTURES, next)
}

/** A title that is a PDF Shrug's team has uploaded in Settings (Dom, 7 Dec: "Titles etc should be addable to Netflix
 * app and with a title and a PDF upload"): it has no chapters of its own, and is read in Preview, in the site (Dom,
 * 4 Dec: "all read in-app"). Its tile, where it is given no picture, is its PDF's first page. `of` is what it goes
 * by, as an edition's is: "pdf:" and its id in Settings. */
export interface PaperTitle {
  of: string
  title: string
  by: string
  note: string
  /** The PDF's address: in the site's file store, or (the demo's) kept in the browser. */
  pdf: string
}

/** One place in the Library: an edition (editions.ts), by what it goes by; or a PDF. */
export type Shelved = { edition: string } | PaperTitle

/** The Library as last set in Settings (src/content/netflix.ts): what is in it, in its order. null: the editions, as
 * built. A live build leaves a stand-in edition out wherever it is named here (editions.ts); a PDF is never a
 * stand-in, so a Library the team has added to is not empty there. */
export const SHELF: { now: Shelved[] | null } = { now: null }

/** The Library as Shrug's team has set it. */
export const drawShelf = (next: Shelved[]) => void (SHELF.now = next)
