// What is in Figma (src/apps/Figma.tsx): the documents its home shows, each opened in presentation mode (Dom, 8 Dec:
// "New app: Figma. Clone Figma presentation mode, with a home button and view that lets the user see multiple
// documents for viewing").
//
// A document is a PDF the team has uploaded in Settings, a slide to each of its pages (src/content/figma.ts,
// store/shared/lists/figma.ts), or the one the site was built with: Notable Owners, Workspace's deck of seventy
// sixteen-by-nine pages, which is anyone's to read and is kept with the site as a picture of each page
// (src/data/notable-owners.ts). It was the one landscape deck the site already had in public; Shrug's own deck, "In
// Plain Sight", is the one Dom's pictures show, and is added in Settings as a name and a PDF once Shrug has it.

/** One of the documents, as the home has it. `pdf` is its address; null for Notable Owners, whose pages are pictures. */
export interface FigmaDoc {
  id: string
  name: string
  pdf: string | null
}

/** Notable Owners, by the id it has in Settings. */
export const NOTABLE = 'notable-owners'

/** The documents as the site was built with them. */
export const BUILT_DOCS: FigmaDoc[] = [{ id: NOTABLE, name: 'Notable Owners', pdf: null }]

/** The documents as last set in Settings (src/content/figma.ts): what is on the home, in its order. */
export const DOCS: { now: FigmaDoc[] } = { now: BUILT_DOCS.map((doc) => ({ ...doc })) }

/** The documents as Shrug's team has set them. */
export const drawDocs = (next: FigmaDoc[]) => void (DOCS.now = next)
