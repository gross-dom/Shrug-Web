import { Window } from '../kit/window'
import { NetflixN } from '../os/icons-v1'
import { useThen } from '../os/era'
import { EraNotYet } from './EraNotYet'
import '../styles/desk/netflix.css'

// Netflix (Dom, 3 Dec: "Create a Netflix app called Netflix that will contain the PDFs. Can use Apple TV styling or
// Netflix (they're very similar). Titles + Landscape display images, click and view in the PDF viewer we already
// have"). Netflix's home, in a window of the desk: its near-black ground, its N at the head, and rows, each a heading
// in white and one line of tiles, sixteen by nine, rounded, a little apart, the line running off the window's right
// edge, with Netflix's round chevrons to bring the rest across (and the trackpad, and the keyboard). A tile is a
// document's landscape picture and its title under it, as Apple TV sets its titles: the pictures are pages, whose own
// words are too small to be read at a tile's size, so the title is always written. Under the pointer a tile comes
// forward as Netflix's do (with reduced motion it does not move).
//
// What is in it is every document the site has that opens in Preview, from the one list in data/netflix.ts: the
// One-pager and Notable Owners, which anyone may read, and the Updates folder's documents, as the folder shows them to
// whoever is looking. A tile pressed opens its document in Preview (apps/Preview.tsx, the one viewer there is), in
// front, its window coming out of the tile; Netflix is left as it was behind it. Pressing another changes Preview's
// document. Nothing new is built for reading. (A document opened is counted where it always is: os/account.ts,
// readDoc, for an update. The window itself is counted as any window is: os/wm.ts.)
//
// The bar has the N and nothing else: Netflix's own has search, profiles and My List, and none of those would do
// anything here. Netflix's words are white on its own ground in the desk's light and dark alike, as YouTube keeps
// YouTube's (os/theme.ts). Its type is the site's own face: Netflix Sans is not the site's to use.

export function NetflixApp() {
  // (in 2002, Change Era, where design is paused, it is not there: asked for by an address, it says so)
  return useThen() ? <EraNotYet name="Netflix" /> : <NetflixToday />
}

function NetflixToday() {
  const bar = (
    <div className="nfbar">
      <span className="nfbar__mark" role="img" aria-label="Netflix">
        <NetflixN size={30} />
      </span>
    </div>
  )
  return (
    <Window className="app nfwin" lightsSize="large" lead={bar} body={{ className: 'nfwin__body' }}>
      <div className="nf" data-autofocus tabIndex={-1}>
        <h1 className="sr-only">Netflix</h1>
      </div>
    </Window>
  )
}
