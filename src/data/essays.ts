// Essays (Dom, 1 Dec: "New app called Write which is the actual mac app 'Pages' to contain Essays"). An essay is
// data: its title, who wrote it, the day it is dated, and its body in the order it is read (headings,
// paragraphs, quotations and pictures). Write (src/apps/Essays.tsx) draws each as a Pages document, on US
// Letter pages, and lists them the way Pages lists documents: the first page of each, its name and its date.
//
// Shrug has supplied none yet, and none is made up: the list is empty, and with nothing in it Write opens on a
// blank document. To add one, add it to `ESSAYS`; nothing else needs to change.

/** One thing in an essay's body, in the order it is read. */
export type EssayBlock =
  /** A heading over what follows, and a smaller one under it. */
  | { kind: 'heading'; text: string }
  | { kind: 'subheading'; text: string }
  | { kind: 'paragraph'; text: string }
  /** Somebody's words, set apart; `by` is who said them, where that is said. */
  | { kind: 'quote'; text: string; by?: string }
  /** A picture: its file, what it shows (for someone who cannot see it), its size as it was made, and a line under it. */
  | { kind: 'picture'; src: string; alt: string; wide: number; tall: number; caption?: string }

export interface Essay {
  /** What an address and the list know it by: lower case, with hyphens. */
  id: string
  title: string
  /** A line under the title, where it has one. */
  subtitle?: string
  /** Who wrote it. */
  by: string
  /** The day it is dated, as `2026-12-01`. */
  date: string
  body: EssayBlock[]
}

/** Shrug's essays, newest first. None has been supplied yet. */
const OWN: Essay[] = []

/** Essays handed to the page before it starts, by whatever holds it: the checks, which hold the list and an
 * essay's pages to what the data says without an essay being shipped, and the pictures taken to show how one
 * will look. Nothing on the site sets it. */
const HANDED: Essay[] = typeof window !== 'undefined' && Array.isArray((window as { __shrugEssays?: Essay[] }).__shrugEssays) ? (window as { __shrugEssays?: Essay[] }).__shrugEssays! : []

export const ESSAYS: Essay[] = [...OWN, ...HANDED]
