// Ids for the things a list holds as the site was built (os/content.ts, `Adapter.built`): made from what a
// thing is, so that it is the same thing in every build, wherever it stands in its list.

/** Words as an id: lower case, its letters and numbers, a hyphen between. */
export const slug = (words: string, most = 48) =>
  words
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, most)
    .replace(/-+$/, '') || 'x'

/** Ids, each its own: one that has been given already has a number after it. */
export function each(ids: string[]): string[] {
  const seen = new Map<string, number>()
  return ids.map((id) => {
    const times = (seen.get(id) ?? 0) + 1
    seen.set(id, times)
    return times === 1 ? id : `${id}-${times}`
  })
}
