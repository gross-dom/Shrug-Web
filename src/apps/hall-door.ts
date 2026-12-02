import { onClosed } from '../os/reopen'
import { createStore } from '../os/store'

// The way into Hall of Fame from outside it: which company its window is asked to open on (ModRetro's "Visit
// in the Hall of Fame"), and under which tab (a link to one of the two conversations that were in Messages
// and are its Portfolio tab now: src/os/Desktop.tsx). It is kept apart from the window (apps/HallOfFame.tsx),
// which is half of the desktop's own download, so that the page's root can knock without carrying the posts.

export type HallTab = 'foryou' | 'portfolio'

export const hallDoor = createStore<{ about: string | null; tab: HallTab; n: number }>({ about: null, tab: 'foryou', n: 0 })

/** Asks Hall of Fame to show one company's posts (none: everyone's), under For You unless another tab is asked for. */
export const openHall = (about: string | null, tab: HallTab = 'foryou') => hallDoor.set((s) => ({ about, tab, n: s.n + 1 }))

// Closed, it opens again on For You and every company (os/reopen.ts): what it was last asked for is not asked again
onClosed('halloffame', () => hallDoor.set((s) => (s.about === null && s.tab === 'foryou' ? s : { ...s, about: null, tab: 'foryou' })))
