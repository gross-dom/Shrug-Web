// What is in Netflix (src/apps/Netflix.tsx): the Library, and nothing else (Dom, 4 Dec: "Remove Documents from this
// app. Just keep the Library - everything should open in-app rather than in a new window").
//
// The Library is what Read's Library held on the desk until 3 Dec (Dom: "Remove Library from Read and keep this to
// books only", and, of this app, that it "will contain the PDFs"): the reader's own editions (src/data/editions.ts:
// Frequently Asked, In Their Words, The Portfolio), in their order. They are not files: each is read a page at a time
// in the reader there already was (src/apps/Reader.tsx), which opens in Netflix's own window, over its row, with the
// way back to it. Each tile is its title on the colour its cover had on the Library's shelf (LIBRARY_TONES), having no
// picture. They are anyone's to read (Dom, 3 Dec, of the lock one had: "Remove this. We're keeping all PDFs public at
// launch"); one that the store says is for members (src/os/library.ts) would ask whoever is not logged in to log in,
// as it did in Read.
//
// TO ADD SOMETHING TO READ: add an edition to src/data/editions.ts. It is in the row here at once, and opens in this
// window as the others do.
//
// Until 4 Dec it had two more rows, of documents that opened in Preview, in a window of its own: Documents (the
// One-pager and Notable Owners, with a picture each, under public/netflix/) and Updates (the Updates folder's, as the
// folder shows them to whoever is looking). Both went on 4 Dec, with their pictures. The documents themselves are
// where they were: the One-pager in Apps, Notable Owners in Workspace, the updates in the Updates folder.

/** The row's heading. */
export const LIBRARY = 'Library'

/** The colour of each edition's tile, by its place in the Library: the ones their covers had on Read's shelf. */
export const LIBRARY_TONES = ['#1f3a5f', '#5a2a3c', '#2f4a3a', '#4a3a6a', '#6a4a22']
