// What is in Netflix (src/apps/Netflix.tsx; Dom, 3 Dec: "Create a Netflix app called Netflix that will contain the
// PDFs… Titles + Landscape display images, click and view in the PDF viewer we already have"): every document the
// site has that opens in Preview, in rows, as Netflix's home has its rows.
//
// This is the one list. A row is a heading and what is in it, in this order; an empty row is not shown. A title is
// what its tile says, its landscape picture, and what opens in Preview when it is pressed:
//   - `one-pager`: the One-pager (src/os/papers.ts, `openOnePager`; public/One-pager.pdf);
//   - `notable-owners`: WS's Notable Owners (src/data/notable-owners.ts);
//   - `file`: a PDF kept in the site, under public/ (`file: 'Some name.pdf'` is public/Some name.pdf);
//   - and a row that is `updates` holds the Updates folder's documents, exactly as the folder shows them to whoever
//     is looking, in its order and by its rules (os/account.ts, `docsOf`): those they may open in Preview, theirs and
//     the one for everyone, and one written for another fund's LPs that they may ask for, which Preview asks for as
//     it does from the folder. One that is only named to them (another fund's, to someone who is not an LP; one still
//     to come) is no document of theirs to open, and is not here. Nothing of a private document is in the page
//     before its owner opens it, so none has a picture: its tile is its title, set on Netflix's dark ground.
//   - and a row that is `library` holds what Read's Library held on the desk until 3 Dec (Dom: "Remove Library from
//     Read and keep this to books only", and, of this app, that it "will contain the PDFs"): the reader's own editions
//     (src/data/editions.ts: Frequently Asked, In Their Words, The Portfolio), in their order. They are not files:
//     each is read a page at a time in the reader there already was (src/apps/Reader.tsx), which opens in Netflix's
//     own window, over its rows, with the way back to them. Each tile is its title on the colour its cover had on
//     the Library's shelf (LIBRARY_TONES), having no picture. They are anyone's to read (Dom, 3 Dec, of the lock one
//     had: "Remove this. We're keeping all PDFs public at launch"); one that the store says is for members
//     (src/os/library.ts) would ask whoever is not logged in to log in, as it did in Read.
//
// TO ADD A PDF: put the file in public/ and its picture in public/netflix/, and add a title to a row below:
//   { id: 'deck', title: 'The Deck', picture: 'netflix/deck.webp', opens: { kind: 'file', file: 'The Deck.pdf' } }
// TO CHANGE A PICTURE: put the new one in public/netflix/ and change its `picture` (one line). A picture is 16 by 9,
// 480 by 270 (the tile is 240 by 135, and this is it at 2x), WebP. With no picture (`picture: null`), the tile is the
// title set on the dark ground. An Updates document's picture, where Dom sends one, goes in UPDATE_PICTURES by the
// document's id in the catalogue.
//
// The two pictures there are now were made from the documents themselves (3 Dec): the One-pager's is the head of its
// first page, as wide as the page, cropped to 16 by 9; Notable Owners' is its first page, which is 16 by 9 already.

export type Opens = { kind: 'one-pager' } | { kind: 'notable-owners' } | { kind: 'file'; file: string }

export interface Title {
  /** What tells one from another, here and in the page (`data-title`). */
  id: string
  /** What its tile says. */
  title: string
  /** Its landscape picture, under public/: 16 by 9, 480 by 270. Null where there is none. */
  picture: string | null
  opens: Opens
}

export interface Row {
  /** Its heading, named for what is in it. */
  name: string
  titles: Title[] | 'updates' | 'library'
}

export const ROWS: Row[] = [
  // (the documents that are anyone's to read, kept with the site)
  {
    name: 'Documents',
    titles: [
      { id: 'one-pager', title: 'One-pager', picture: 'netflix/one-pager.webp', opens: { kind: 'one-pager' } },
      { id: 'notable-owners', title: 'Notable Owners', picture: 'netflix/notable-owners.webp', opens: { kind: 'notable-owners' } },
    ],
  },
  // (the Updates folder's, for whoever may open them)
  { name: 'Updates', titles: 'updates' },
  // (what Read's Library held: the editions that are read on screen)
  { name: 'Library', titles: 'library' },
]

/** The colour of each edition's tile, by its place in the Library: the ones their covers had on Read's shelf. */
export const LIBRARY_TONES = ['#1f3a5f', '#5a2a3c', '#2f4a3a', '#4a3a6a', '#6a4a22']

/** A picture for a document of the Updates folder, by its id in the catalogue, where Dom has sent one. */
export const UPDATE_PICTURES: Record<string, string> = {}
