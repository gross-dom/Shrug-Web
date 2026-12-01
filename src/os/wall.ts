import type { Picture } from '../../store/shared/rules'
import { account, type Account } from './account'
import { isOn } from './address'
import { createStore } from './store'
import { track } from './track'

// The wall: the photos people have posted from Photo Booth, newest first, each with the display name and
// picture of whoever posted it (design/v1, "Photo Booth"). Anyone can look; posting needs someone logged in;
// a person can remove their own, and Shrug can remove any.
//
// A photo is in one of two states: waiting for Shrug's approval, or public (Dom, 1 Dec: "Photos taken using
// the Photo Booth will show up for them next to the existing photos but won't show for everyone until we've
// checked the image and approved it. If an account is whitelisted, their photos/uploads should automatically
// upload publicly for people to see."). So what someone on Shrug's list posts (a member with a Role: Founder,
// LP, Investor) is public at once. What anyone else posts waits: they see it themselves, among the others and
// marked as waiting, and nobody else is shown it until Shrug has approved it. It is a person at Shrug who
// approves, and nothing else looks at a photo (Dom, 1 Dec: "We no longer need an AI checker for the photo
// booth, because users need to be signed in to take the photo").
// (Before this a photo went straight to the wall, whoever posted it: Dom's fourth round.)
//
// A flag is still what keeps the public wall fit to look at: anyone logged in can flag a photo that is not
// their own. A flag does not take the photo off the wall: nobody but its taker (and Shrug) removes a photo
// (Dom, 26 Nov: "I should obviously not be able to delete other people's photos"). It tells Shrug, who looks
// and removes it or leaves it, and whoever flagged it is not shown it again.
//
// The server for it is not built yet: where the photos are kept is still to be decided (they are too many
// and too large for the store's Airtable base as it stands), and approving is Shrug's to do there. Until it
// is, the site's demo keeps the wall in this browser alone, so that taking, posting, waiting, looking,
// flagging and removing can all be used: nothing leaves the page, and what is posted here is seen here and
// nowhere else ("somebody else" is another account logged in to in the same browser). Shrug's approval has a
// stand-in in the demo, so that both states can be seen: an address that says ?approve (below). A live build
// shows an empty wall and says a post could not be sent.

const LIVE = import.meta.env.VITE_ACCOUNT === 'live'
const KEPT = 'shrug:wall-demo.v1'
/** How many photos the wall keeps in the demo: a browser's storage is small. */
const MOST = 12

/** Where a photo, or a Zoom screenshot, stands: waiting for Shrug to approve it, or public. */
export type State = 'waiting' | 'public'

export interface Post {
  id: string
  /** The photo, as an address a picture can be drawn from. */
  src: string
  name: string
  picture: Picture | null
  /** Who posted it: only they are offered Remove, and only they are shown it while it waits. */
  by: string
  at: string
  /** Waiting for approval, or public. (One kept from before there were two states has none, and is public: it was on the wall.) */
  state?: State
  /** Who has flagged it, for Shrug to look at: it stays on the wall, but they are not shown it again. */
  flags?: string[]
}

/** Whether this is the demo, where the wall is this browser's own. */
export const WALL_IS_DEMO = !LIVE

/** Whether what someone posts is public at once: they are on Shrug's list (a member with a Role). Anyone else's waits for approval. */
const listed = (who: Account) => who.status === 'member' && who.roles.length > 0

/** Whether something is waiting for Shrug's approval. */
export const isWaiting = (item: { state?: State }) => item.state === 'waiting'

/** Whether someone is shown a photo or a screenshot: what is public is shown to everyone, and what is waiting to whoever posted it and nobody else. */
export const shownTo = (item: { by: string; state?: State }, who: Account) => !isWaiting(item) || (who.status === 'member' && item.by === who.email)

// The demo's stand-in for Shrug's approval (which is given on the real server, and is not built): an address
// that says ?approve. Whatever is waiting in this browser, on the wall and on the Zoom wall, is made public as
// each is read (the wall as Photo Booth opens, the Zoom wall as it is shown there), as if Shrug had approved
// every one, and stays so at any address after. It is there for the checks, and for Shrug to see a photo
// go from one state to the other; it is nothing a live build answers to, and nothing in the page leads to it.
// (The same can be done by hand: a photo's `state` in this browser's storage, under the keys here.)
const APPROVES = !LIVE && typeof window !== 'undefined' && isOn('approve')
function approved<Item extends { state?: State }>(items: Item[], keep: (items: Item[]) => void): Item[] {
  if (!APPROVES || !items.some(isWaiting)) return items
  const all = items.map((item) => (isWaiting(item) ? { ...item, state: 'public' as const } : item))
  keep(all)
  return all
}

export const wall = createStore<{ posts: Post[]; loaded: boolean }>({ posts: [], loaded: false })

function kept(): Post[] {
  try {
    const posts = JSON.parse(window.localStorage.getItem(KEPT) ?? '[]') as Post[]
    return Array.isArray(posts) ? posts.filter((p) => p && typeof p.src === 'string') : []
  } catch {
    return []
  }
}
function keep(posts: Post[]) {
  try {
    window.localStorage.setItem(KEPT, JSON.stringify(posts))
  } catch {
    // No room, or no storage: the wall is as long as the page is open
  }
}

/** Asks for the wall as it is now. (All of it, in the demo: who is shown which photo is `shownTo`, as the server will answer for whoever asks.) */
export async function readWall() {
  wall.set({ posts: LIVE ? [] : approved(kept(), keep), loaded: true })
}

/** Posts a photo, as whoever is logged in. Someone on Shrug's list has it on the wall at once; anyone else's waits for approval, where they alone see it. */
export async function post(src: string): Promise<Post | { error: 'anon' | 'unsent' }> {
  const who = account.get()
  if (who.status !== 'member') return { error: 'anon' }
  if (LIVE) return { error: 'unsent' }
  const made: Post = { id: `p${Date.now().toString(36)}`, src, name: who.name || who.first || 'Someone', picture: who.picture, by: who.email, at: new Date().toISOString(), state: listed(who) ? 'public' : 'waiting' }
  const posts = [made, ...wall.get().posts].slice(0, MOST)
  keep(posts)
  wall.set({ posts, loaded: true })
  // (counted, os/track.ts: a photo posted, and whether it waits for approval. Nothing of the photo, or of whose it is)
  track('photo_posted', { what: 'photo', waits: isWaiting(made) })
  return made
}

/** Takes a photo off the wall. Only whoever posted it may (Shrug removes any, from its own side). */
export async function remove(id: string): Promise<boolean> {
  const who = account.get()
  const mine = wall.get().posts.find((p) => p.id === id && who.status === 'member' && p.by === who.email)
  if (!mine || LIVE) return false
  const posts = wall.get().posts.filter((p) => p.id !== id)
  keep(posts)
  wall.set({ posts, loaded: true })
  return true
}

/** Flags a photo, for Shrug to look at. Anyone logged in may, of a photo that is not their own: it stays on
 * the wall for everyone else, and is not shown to them again. */
export async function flag(id: string): Promise<boolean | { error: 'anon' }> {
  const who = account.get()
  if (who.status !== 'member') return { error: 'anon' }
  if (LIVE) return false
  const theirs = wall.get().posts.find((p) => p.id === id && p.by !== who.email && !isWaiting(p))
  if (!theirs) return false
  const posts = wall.get().posts.map((p) => (p.id === id ? { ...p, flags: [...new Set([...(p.flags ?? []), who.email])] } : p))
  keep(posts)
  wall.set({ posts, loaded: true })
  return true
}

// ---- The Zoom wall (Photo Booth's Zoom button: Dom, 30 Nov). Screenshots of calls: Shrug's own, which are a
// list in data/zoom.ts, and the ones people add with the + at the booth's foot. One that is added is in the
// same two states a photo is (Dom, 1 Dec: "their photos/uploads"): public at once from someone on Shrug's
// list, and from anyone else waiting for approval, where they alone see it. In the demo an added one is kept
// in this browser, as a photo is; live, there is nowhere to send one yet, and the booth says so.

const ZOOM_KEPT = 'shrug:zoom-demo.v1'
/** How many added screenshots the demo keeps: a browser's storage is small, and a screenshot is large. */
const ZOOM_MOST = 6

export interface Shot {
  id: string
  src: string
  name: string
  by: string
  at: string
  /** Waiting for approval, or public. (One kept from before there were two states has none, and is public.) */
  state?: State
}

export const zooms = createStore<{ shots: Shot[]; loaded: boolean }>({ shots: [], loaded: false })

function keptZooms(): Shot[] {
  try {
    const shots = JSON.parse(window.localStorage.getItem(ZOOM_KEPT) ?? '[]') as Shot[]
    return Array.isArray(shots) ? shots.filter((shot) => shot && typeof shot.src === 'string') : []
  } catch {
    return []
  }
}
function keepZooms(shots: Shot[]) {
  try {
    window.localStorage.setItem(ZOOM_KEPT, JSON.stringify(shots))
  } catch {
    // (no room: it is as it was on the page all the same)
  }
}

export async function readZooms() {
  zooms.set({ shots: LIVE ? [] : approved(keptZooms(), keepZooms), loaded: true })
}

/** Adds a screenshot, as whoever is logged in: public at once from someone on Shrug's list, waiting for approval from anyone else. */
export async function addZoom(src: string): Promise<Shot | { error: 'anon' | 'unsent' | 'full' }> {
  const who = account.get()
  if (who.status !== 'member') return { error: 'anon' }
  if (LIVE) return { error: 'unsent' }
  const made: Shot = { id: `z${Date.now().toString(36)}`, src, name: who.name || who.first || 'Someone', by: who.email, at: new Date().toISOString(), state: listed(who) ? 'public' : 'waiting' }
  const shots = [made, ...zooms.get().shots].slice(0, ZOOM_MOST)
  try {
    window.localStorage.setItem(ZOOM_KEPT, JSON.stringify(shots))
  } catch {
    return { error: 'full' }
  }
  zooms.set({ shots, loaded: true })
  // (counted, as a photo is)
  track('photo_posted', { what: 'zoom', waits: isWaiting(made) })
  return made
}

/** Takes one of their own off again. */
export async function removeZoom(id: string): Promise<boolean> {
  const who = account.get()
  const mine = zooms.get().shots.find((shot) => shot.id === id && who.status === 'member' && shot.by === who.email)
  if (!mine || LIVE) return false
  const shots = zooms.get().shots.filter((shot) => shot.id !== id)
  keepZooms(shots)
  zooms.set({ shots, loaded: true })
  return true
}
