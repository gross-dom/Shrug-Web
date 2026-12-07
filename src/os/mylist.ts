import { EDITIONS } from '../data/editions'
import { createStore } from './store'

// My List (apps/Netflix.tsx): the titles a visitor has put by there, with the + on a title. It is theirs: kept in
// their own browser, as the rest of what they did is (os/fresh.ts: `?reset` forgets it), and still there when the
// window is closed and opened again (os/reopen.ts puts back a window's place, not what is the visitor's).

const KEPT = 'shrug:netflix.v1'

/** Only titles that are in the Library: one that has gone from it is not listed. (A PDF the team added, "pdf:…", is
 * kept as it is: the Library is drawn after this is read, and Netflix lists only what is in it.) */
const known = (titles: unknown): string[] => (Array.isArray(titles) ? [...new Set(titles.filter((of): of is string => typeof of === 'string' && (/^pdf:[A-Za-z0-9_.:-]+$/.test(of) || EDITIONS.some((edition) => edition.of === of))))] : [])

function kept(): string[] {
  try {
    return known((JSON.parse(window.localStorage.getItem(KEPT) ?? 'null') as { titles?: unknown } | null)?.titles)
  } catch {
    return []
  }
}

/** The titles in My List, by what each edition goes by, in the order they were added. */
export const myList = createStore<{ titles: string[] }>({ titles: typeof window === 'undefined' ? [] : kept() })

/** Puts a title in My List, or takes it out. */
export function toggleMyList(of: string) {
  myList.set((s) => ({ titles: s.titles.includes(of) ? s.titles.filter((one) => one !== of) : known([...s.titles, of]) }))
  try {
    window.localStorage.setItem(KEPT, JSON.stringify({ titles: myList.get().titles }))
  } catch {
    // No storage: kept for as long as the page is open
  }
}
