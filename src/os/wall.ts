import type { Picture } from '../../store/shared/rules'
import { PICTURE_MOST, pictureIn, type WallName, type WallPost } from '../../store/shared/wall'
import { account, refreshAccount, type Account } from './account'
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
// Where the photos are kept. On the real site (a build with VITE_ACCOUNT=live) the walls are the server's
// (store/api/wall.ts), which keeps them in Airtable, in the table Photos (Dom's yes, 2 Dec). A photo is made
// small and sent there; the wall is asked for as whoever is here, and the server answers with what they may
// be shown and no more (what is public, less what they have flagged, and their own that is waiting), saying of
// each post whether it is theirs and never whose anybody else's is; and Shrug approves a photo, or removes
// one, by changing its Status in Airtable, where the picture can be seen. Nothing of a wall is kept in the
// browser there. That half of this file is at its foot ("The real site").
//
// The site's demo, which is what is deployed today, has no server: it keeps the wall in this browser alone,
// so that taking, posting, waiting, looking, flagging and removing can all be used. Nothing leaves the page,
// and what is posted here is seen here and nowhere else ("somebody else" is another account logged in to in
// the same browser). Shrug's approval has a stand-in in the demo, so that both states can be seen: an address
// that says ?approve (below).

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
  /** The same photo made small, where there is one (the real site's, which Airtable makes): for the strip. */
  thumb?: string
  name: string
  picture: Picture | null
  /** Who posted it: only they are offered Remove, and only they are shown it while it waits. (On the real site
   * the server never says whose anybody else's is: this is the address of whoever is here on their own, and
   * empty on everyone else's.) */
  by: string
  at: string
  /** Waiting for approval, or public. (One kept from before there were two states has none, and is public: it was on the wall.) */
  state?: State
  /** Who has flagged it, for Shrug to look at: it stays on the wall, but they are not shown it again. */
  flags?: string[]
  /** One of Shrug's own, set by its team in Settings (data/booth.ts): nobody's to flag or remove from the booth, and
   * with no date. Its words, for someone who cannot see it, are `alt`. */
  ours?: boolean
  alt?: string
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

/** Asks for the wall as it is now. (All of it, in the demo: who is shown which photo is `shownTo`. On the real site the server answers for whoever asks, with what they may be shown.) */
export async function readWall() {
  if (LIVE) return readLive('booth')
  wall.set({ posts: approved(kept(), keep), loaded: true })
}

/** Posts a photo, as whoever is logged in. Someone on Shrug's list has it on the wall at once; anyone else's
 * waits for approval, where they alone see it. (`full`, on the real site: as many of theirs are waiting as may be.) */
export async function post(src: string): Promise<Post | { error: 'anon' | 'unsent' | 'full' }> {
  const who = account.get()
  if (who.status !== 'member') return { error: 'anon' }
  if (LIVE) return sendLive('booth', src)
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
  if (!mine) return false
  if (LIVE) return removeLive('booth', id)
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
  const theirs = wall.get().posts.find((p) => p.id === id && p.by !== who.email && !isWaiting(p))
  if (!theirs) return false
  if (LIVE) return flagLive(id)
  const posts = wall.get().posts.map((p) => (p.id === id ? { ...p, flags: [...new Set([...(p.flags ?? []), who.email])] } : p))
  keep(posts)
  wall.set({ posts, loaded: true })
  return true
}

// ---- The Zoom wall (Photo Booth's Zoom button: Dom, 30 Nov). Screenshots of calls: Shrug's own, which are a
// list in data/zoom.ts, and the ones people add with the + at the booth's foot. One that is added is in the
// same two states a photo is (Dom, 1 Dec: "their photos/uploads"): public at once from someone on Shrug's
// list, and from anyone else waiting for approval, where they alone see it. In the demo an added one is kept
// in this browser, as a photo is; on the real site it is the server's, as a photo is (Photos → Wall says which
// wall a picture is on), and the Zoom wall is told of only to someone logged in.

const ZOOM_KEPT = 'shrug:zoom-demo.v1'
/** How many added screenshots the demo keeps: a browser's storage is small, and a screenshot is large. */
const ZOOM_MOST = 6

export interface Shot {
  id: string
  src: string
  /** The same screenshot made small, where there is one (the real site's): for the grid. */
  thumb?: string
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
  if (LIVE) return readLive('zoom')
  zooms.set({ shots: approved(keptZooms(), keepZooms), loaded: true })
}

/** Adds a screenshot, as whoever is logged in: public at once from someone on Shrug's list, waiting for approval
 * from anyone else. (`full`: in the demo, this browser has no room for it; on the real site, as many of theirs are waiting as may be.) */
export async function addZoom(src: string): Promise<Shot | { error: 'anon' | 'unsent' | 'full' }> {
  const who = account.get()
  if (who.status !== 'member') return { error: 'anon' }
  if (LIVE) return sendLive('zoom', src)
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
  if (!mine) return false
  if (LIVE) return removeLive('zoom', id)
  const shots = zooms.get().shots.filter((shot) => shot.id !== id)
  keepZooms(shots)
  zooms.set({ shots, loaded: true })
  return true
}

// ---- The real site: the walls are the server's (store/api/wall.ts, which keeps them in Airtable). Everything
// from here down is for a live build alone, and none of it is in the demo's: each thing above turns to it only
// where LIVE is set, which is settled as the site is built (as os/track.ts keeps its sending out of the demo).
//
// The server answers for whoever asks: it lists what they may be shown, and says of each post whether it is
// theirs (`mine`) and whether it is waiting, and nothing of whose anybody else's is. So a post of their own is
// given their own address here (`by`), and everyone else's none, and the rest of the site goes on asking what
// it always has: `shownTo`, and whether `by` is whoever is here.

const SERVER = '/api/wall'
/** What a picture is made before it is sent: a JPEG no longer than this on its long side, at this quality (what
 * the booth already makes of a Zoom screenshot someone chooses, which can be a large PNG). A photo from the
 * camera is that already, and is sent as it is. The server takes no more than PICTURE_MOST of one. */
const LONGEST = 1280
const QUALITY = 0.82
/** How long a wall is shown before it is asked for again: the addresses its pictures are at (Airtable's) stop
 * working after a couple of hours, so a page left open asks anew within one. */
const FRESH_FOR = 60 * 60_000

async function ask<Answer>(method: 'GET' | 'POST', query: string, body?: unknown): Promise<Answer | { error: string }> {
  try {
    const res = await fetch(SERVER + query, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin', cache: 'no-store' })
    const answer = (await res.json().catch(() => null)) as Answer | { error: string } | null
    return answer && typeof answer === 'object' ? answer : { error: 'server' }
  } catch {
    return { error: 'offline' }
  }
}

/** The server knows nobody by this browser's session, and the page thought it did (the session has run out, or
 * they are in Members no longer): the page asks again who is here, so that what it offers is what they may do. */
const nobodyNow = () => (account.get().status === 'member' ? refreshAccount().then(() => {}) : Promise.resolve())

/** A post as the server tells of it, as the page keeps one. */
function asPost(told: WallPost): Post {
  const who = account.get()
  return { id: told.id, src: told.src, ...(told.thumb ? { thumb: told.thumb } : {}), name: told.name, picture: told.picture ?? null, by: told.mine && who.status === 'member' ? who.email : '', at: told.at, state: told.waiting ? 'waiting' : 'public' }
}

const put = (which: WallName, posts: Post[], loaded: boolean) => (which === 'booth' ? wall.set({ posts, loaded }) : zooms.set({ shots: posts, loaded }))
/** What a wall has on the page, changed. (Whether it is `loaded` is left as it is.) */
const change = (which: WallName, by: (posts: Post[]) => Post[]) => (which === 'booth' ? wall.set((s) => ({ ...s, posts: by(s.posts) })) : zooms.set((s) => ({ ...s, shots: by(s.shots as Post[]) })))

/** Which asking of each wall is the latest (0: it has not been asked for). An answer to an earlier one is let go: whoever is here has changed since. */
const asked: Record<WallName, number> = { booth: 0, zoom: 0 }
const stale: Partial<Record<WallName, ReturnType<typeof setTimeout>>> = {}

async function readLive(which: WallName) {
  const mine = ++asked[which]
  clearTimeout(stale[which])
  // The Zoom wall is for someone logged in: nobody else is told of it, and there is nothing to ask for
  if (which === 'zoom' && account.get().status !== 'member') return zooms.set((s) => (s.shots.length || s.loaded ? { shots: [], loaded: false } : s))
  const answer = await ask<{ posts: WallPost[] }>('GET', `?wall=${which}`)
  if (mine !== asked[which]) return
  if ('error' in answer || !Array.isArray(answer.posts)) {
    // Not read: what was shown is left, and is not passed off as the wall as it is now. It is asked for again when its window is next opened
    if ('error' in answer && answer.error === 'anon') void nobodyNow()
    return
  }
  put(which, answer.posts.filter((told) => told && typeof told.id === 'string' && typeof told.src === 'string' && told.src !== '').map(asPost), true)
  // (and asked for again before its pictures' addresses stop working: what shows a wall reads it whenever it is not `loaded`)
  stale[which] = setTimeout(() => (which === 'booth' ? wall.set((s) => ({ ...s, loaded: false })) : zooms.set((s) => ({ ...s, loaded: false }))), FRESH_FOR)
}

/** A picture as it is sent: what it was given, if that is already a JPEG small enough; or drawn again as one, no
 * longer than LONGEST on its long side. Null if it cannot be read as a picture. */
function fitted(src: string): Promise<string | null> {
  return new Promise((done) => {
    const img = new Image()
    img.onload = () => {
      const long = Math.max(img.naturalWidth, img.naturalHeight)
      if (!long) return done(null)
      const given = pictureIn(src)
      if (given?.type === 'image/jpeg' && given.base64.length <= PICTURE_MOST && long <= LONGEST) return done(src)
      // (a picture of anything at this size is far under what the server takes; were one not, it is tried again smaller)
      for (const [side, quality] of [
        [LONGEST, QUALITY],
        [LONGEST, 0.6],
        [LONGEST / 2, 0.6],
      ] as const) {
        const scale = Math.min(1, side / long)
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) return done(null)
        // (a JPEG has nothing see-through: what a PNG leaves clear is white, as a page behind it would be)
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        const made = canvas.toDataURL('image/jpeg', quality)
        const sound = pictureIn(made)
        if (sound?.type === 'image/jpeg' && sound.base64.length <= PICTURE_MOST) return done(made)
      }
      done(null)
    }
    img.onerror = () => done(null)
    img.src = src
  })
}

async function sendLive(which: WallName, src: string): Promise<Post | { error: 'anon' | 'unsent' | 'full' }> {
  const photo = await fitted(src)
  if (!photo) return { error: 'unsent' }
  const answer = await ask<{ post?: WallPost }>('POST', '', { wall: which, photo })
  if ('error' in answer || !answer.post || typeof answer.post.id !== 'string') {
    const error = 'error' in answer ? answer.error : 'server'
    if (error === 'anon') await nobodyNow()
    return { error: error === 'anon' || error === 'full' ? error : 'unsent' }
  }
  // What they sent is what is shown, until the wall is next read: it is the same picture, and it is here already
  const made = asPost({ ...answer.post, src: photo, thumb: undefined })
  change(which, (posts) => [made, ...posts.filter((p) => p.id !== made.id)])
  // (counted, as the demo's is: a photo or a screenshot posted, and whether it waits. Nothing of the picture, or of whose it is)
  track('photo_posted', { what: which === 'booth' ? 'photo' : 'zoom', waits: isWaiting(made) })
  return made
}

async function removeLive(which: WallName, id: string): Promise<boolean> {
  const answer = await ask<{ ok: true }>('POST', '', { remove: id })
  if ('error' in answer) {
    if (answer.error === 'anon') void nobodyNow()
    // (`missing`: the server finds no such photo of theirs. It may be off the wall already, taken off from
    // somewhere else or by Shrug: the wall is asked for again, and shows which. Nothing is said to have been removed)
    if (answer.error === 'missing') void readLive(which)
    return false
  }
  change(which, (posts) => posts.filter((p) => p.id !== id))
  return true
}

async function flagLive(id: string): Promise<boolean | { error: 'anon' }> {
  const answer = await ask<{ ok: true }>('POST', '', { flag: id })
  if ('error' in answer) {
    if (answer.error !== 'anon') return false
    await nobodyNow()
    return { error: 'anon' }
  }
  // Whoever flagged it is not shown it again: the server leaves it out for them from now on, and so does the page
  change('booth', (posts) => posts.filter((p) => p.id !== id))
  return true
}

// What someone is shown of a wall is the server's to say, for whoever asks: so when whoever is here changes
// (they log in, or out), a wall that has been asked for is asked for again. (Until the answer comes, `shownTo`
// already keeps a waiting photo from anyone but whoever was told it is theirs.)
if (LIVE) {
  const here = () => {
    const who = account.get()
    return who.status === 'member' ? who.email : ''
  }
  let was = here()
  account.subscribe(() => {
    const now = here()
    if (now === was) return
    was = now
    if (asked.booth) void readLive('booth')
    if (asked.zoom) void readLive('zoom')
  })
}
