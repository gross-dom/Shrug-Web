import { createStore } from './store'

// After a save on the real site: when it was kept, so that Settings can say how long until it is everyone's (Dom,
// 7 Dec: "hitting 'save' should message something like - waiting on a deploy, please cmd+shift+refresh in X seconds
// (counting down)"). Nothing saved in Settings waits on a deploy, or on code: the server keeps a save at once, and
// only holds what it last read for half a minute before it reads again, which is the whole of the wait.

/** How long the server keeps what it last read, in seconds (store/api/_lib: settings.ts and items.ts, KEEP, and
 * airtable.ts for the products). A save is on the site for everyone once that has passed. */
export const WAIT = 30

/** When the server last kept a save from this desk, or null: none since the line was last put away. */
export const published = createStore<{ at: number | null }>({ at: null })

/** The server kept a save just now. */
export const savedNow = () => published.set(() => ({ at: Date.now() }))

/** The line is put away. */
export const heard = () => published.set((s) => (s.at === null ? s : { at: null }))

/** How many seconds are left of the wait, at `now`. */
export const leftOf = (at: number, now: number) => Math.max(0, WAIT - Math.floor((now - at) / 1000))
