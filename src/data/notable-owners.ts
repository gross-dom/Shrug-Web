import MADE from './notable-owners.json'

// Workspace's Notable Owners: the document Dom supplied on 1 Dec ("Notable owners button in WS opens the
// Notable owners PDF in a preview style app, rather than the current web-page that shows up"). It is a deck of
// seventy pages, each an owner's words about the chair beside a photograph of it, and it opens in Preview
// (src/os/papers.ts, `notableOwners`; src/apps/Preview.tsx), for anyone: nobody is asked to log in.
//
// The PDF itself is 19 MB of photographs, and is not kept in the site. What is kept is a picture of each of its
// pages at three widths (public/workspace/notable-owners/NN.webp, NN-m.webp, NN-s.webp), made by
// `python3 -I tools/notable-owners.py <the PDF>`, which also writes notable-owners.json beside this file: each
// page's number in the PDF, its size in points, and its words. Preview fetches a page's picture as the page
// comes into view, so opening the document does not fetch seventy of them. There is no file to download, and
// Preview's Download is switched off for it, as it is for any document that has none.
//
// TO LEAVE A PAGE OUT of what a visitor is shown, put its number (as the PDF counts its pages, from 1) in
// "leftOut" in notable-owners.json: `"leftOut": [5, 28]`. That is the one place, and all there is to do. The
// page is then no page of the document: it is not counted, not listed in the sidebar and never fetched; its
// words are not in the site's script; and its three pictures are not in the site that is built, nor served
// while it is being worked on (tools/notable-owners.mjs, which vite.config.ts uses, reads the same list). The
// pictures stay in the repo, so taking the number out again puts the page back.
// (Some pages show a text someone sent with their name on it, a child, or a car's number plate. Dom has seen
// the list and said the document is to be shown as it is: the list is in the report of the work, 1 Dec.)

/** A page of it, as Preview is given it. */
export interface DeckPage {
  /** Its number in the PDF, from 1: what its pictures are named by. */
  n: number
  /** Its size in points, as the PDF has it: 1920 by 1080, but for one page. */
  w: number
  h: number
  /** Its picture at the widest it is kept, the sizes there are (as the browser is told of them), and the small one for the sidebar. */
  src: string
  set: string
  small: string
  /** Its words, for someone who cannot see it. */
  says: string
}

const base = import.meta.env.BASE_URL
const two = (n: number) => String(n).padStart(2, '0')
const LEFT_OUT: readonly number[] = MADE.leftOut

/** The file's name, as Preview's bar has it. */
export const NOTABLE_OWNERS_NAME = 'Notable Owners.pdf'

/** Its pages, in the PDF's order, without any that is left out. */
export const NOTABLE_OWNERS_PAGES: DeckPage[] = MADE.pages
  .filter((page) => !LEFT_OUT.includes(page.n))
  .map((page) => {
    const at = `${base}workspace/notable-owners/${two(page.n)}`
    return { n: page.n, w: page.w, h: page.h, src: `${at}.webp`, set: `${at}-m.webp 800w, ${at}.webp 1600w`, small: `${at}-s.webp`, says: page.says }
  })
