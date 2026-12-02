// Essays (Dom, 1 Dec: "New app called Write which is the actual mac app 'Pages' to contain Essays"). An essay is
// data: its title, who wrote it, the day it is dated, and its body in the order it is read (headings,
// paragraphs, quotations and pictures). Write (src/apps/Essays.tsx) draws each as a Pages document, on US
// Letter pages, and lists them the way Pages lists documents: the first page of each, its name and its date.
//
// The first is the Shrug Manifesto, "Tech Cultural Infrastructure", by Niv (Dom, 2 Dec: "Add this to Essays";
// data/manifesto.ts has it, word for word). With an essay in the list Write opens on the list, and with none it
// would open on a blank document. To add another, add it to `OWN`; nothing else needs to change.

import { MANIFESTO } from './manifesto'

/** One thing in an essay's body, in the order it is read. */
export type EssayBlock =
  /** A heading over what follows, and a smaller one under it. `over` is the small line in capitals set over a
   * heading, where it has one ("PART I", the name of a section); `line` is a sentence set under a heading (a part's own). */
  | { kind: 'heading'; text: string; over?: string; line?: string }
  | { kind: 'subheading'; text: string; over?: string }
  | { kind: 'paragraph'; text: string }
  /** Somebody's words, set apart; `by` is who said them, where that is said. `label` is the small line in capitals
   * that a quotation pulled out of the essay is set with, where it has one ("THE PREMISE"). */
  | { kind: 'quote'; text: string; by?: string; label?: string }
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

/** Shrug's essays, newest first. */
const OWN: Essay[] = [MANIFESTO]

/** Essays handed to the page before it starts, by whatever holds it: the checks, which hold the list and an
 * essay's pages to what the data says with a sample whose every word is in square brackets. Nothing on the site
 * sets it. */
const HANDED: Essay[] = typeof window !== 'undefined' && Array.isArray((window as { __shrugEssays?: Essay[] }).__shrugEssays) ? (window as { __shrugEssays?: Essay[] }).__shrugEssays! : []

export const ESSAYS: Essay[] = [...OWN, ...HANDED]
