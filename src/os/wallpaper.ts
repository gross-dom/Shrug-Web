import { companyOf, wallpaperOf } from '../data/company-wallpapers'
import { WALLPAPERS } from '../data/wallpapers'
import { account } from './account'
import { createStore } from './store'
import { track } from './track'
import { wm } from './wm'

// The desktop's wallpaper: which of the wallpapers (src/data/wallpapers.ts) the desk is showing. Each visit
// shows the next one, round and round, from the first, which is the picture the site has always had. A
// reload is the same visit and keeps the wallpaper it had. One put on the desk by hand, in the Wallpapers
// window, stays from visit to visit, until the desk is told to change each visit again. So does a picture
// from one of that window's other sections (src/data/wallpaper-sections.ts), which is on the desk in the
// colorways' place: those are not among the pictures a visit moves on to, so it is kept by its own address.
//
// Which one a visit shows is settled by the page itself before anything is drawn (the script at the head
// of index.html), so that the right picture is asked for at once: this reads what it settled, and keeps
// what changes from then on where that script will find it. The last shown is kept in the browser, for the
// next visit to move on from; the one showing is kept for the tab, for a reload to come back to. Only the
// desktop does any of this: a phone has a wallpaper of its own, and none of these is fetched there.
//
// A company's wallpaper (Dom, 1 Dec: "company wallpapers that we can default to if a user logs in/ signs-up
// with a company email"; src/data/company-wallpapers.ts). Someone who logs in with an address at one of
// those companies is given its wallpaper: it is on their desk in the colorways' place, for as long as they
// are logged in, visit after visit. It is a default and no more. A desk that already wears a wallpaper
// chosen by hand keeps it; anything they choose while it is there takes its place and stays (so does Change
// Each Visit), and it is not put back; and when they log out, a desk still wearing it as given goes back to
// what it was doing, its colorways, one to a visit, from the one it was on. Like the rest of this it is the
// desktop's: logging in on a phone changes nothing there.

/** A picture from one of the Wallpapers window's sections, as the desk keeps it: which it is, and its file. */
export interface Picked {
  id: string
  src: string
}

interface Showing {
  /** Which of WALLPAPERS is on the desk. */
  at: number
  /** The desk shows the next one each visit. */
  auto: boolean
  /** A picture from one of the sections, put on the desk by hand: it is what the desk shows, until a colorway is put there or the desk is told to change each visit. */
  picked: Picked | null
  /** Whoever is logged in is at one of the companies that have a wallpaper, and the desk has met them (there is none of this for anyone else). */
  given?: Given
}

/** A company whose member is logged in at this desk. Its wallpaper is offered once, as they are met, and not again until they have logged out. */
interface Given {
  /** Which company (src/data/company-wallpapers.ts). */
  company: string
  /** Its wallpaper is on the desk because they are logged in, and not because anyone put it there: logging out takes it off again. */
  on: boolean
}

/** A section's picture is a file under this; or one Shrug's team uploaded in Settings, which is in the site's file
 * store (Vercel Blob), or in the demo kept in the browser as a data address (store/shared/uploads.ts). Nothing
 * else is ever taken for one (it is read back from the browser's own keeping, and drawn in a style). The page's
 * first script (index.html) takes the same. */
const SECTIONS = /^(?:\/wallpapers\/sections\/[a-z0-9-]+\/[a-z0-9-]+\.webp|https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/pictures\/[A-Za-z0-9._-]+\.(?:jpg|png|webp|gif)|data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+\/]+=*)$/
const sound = (picked: unknown): Picked | null => {
  const p = picked as Partial<Picked> | null
  return p && typeof p.id === 'string' && typeof p.src === 'string' && SECTIONS.test(p.src) ? { id: p.id, src: p.src } : null
}
/** (and it is only `on` while there is a picture on the desk for it to be) */
const met = (given: unknown, picked: Picked | null): Given | undefined => {
  const g = given as Partial<Given> | null
  return g && typeof g.company === 'string' ? { company: g.company, on: g.on === true && !!picked } : undefined
}

const KEPT = 'shrug:wallpaper'

/** What the page settled on as it loaded, read with care; the first, changing each visit, where it settled nothing. */
function settled(): Showing {
  const was = typeof window === 'undefined' ? null : (window as { __shrugWallpaper?: Partial<Showing> }).__shrugWallpaper
  const at = was && typeof was.at === 'number' && Number.isInteger(was.at) && was.at >= 0 && was.at < WALLPAPERS.length ? was.at : 0
  const picked = sound(was?.picked)
  return { at, auto: was?.auto !== false && !picked, picked, given: met(was?.given, picked) }
}

export const wallpaper = createStore<Showing>(settled())

wallpaper.subscribe(() => {
  const now = JSON.stringify(wallpaper.get())
  try {
    window.sessionStorage.setItem(KEPT, now)
    window.localStorage.setItem(KEPT, now)
  } catch {
    // No storage here (a private window, a page held inside another): the choice lasts the visit
  }
})

/** What is on the desk from here on was put there by hand: if a company's wallpaper was there as given, it is given no longer (and logging out leaves the desk as it is). */
const byHand = (given: Given | undefined): Given | undefined => given && { company: given.company, on: false }

/** A wallpaper put on the desk by hand is counted (os/track.ts), where it changed what the desk wears. */
function put(change: (s: Showing) => Showing) {
  const was = wallpaper.get()
  wallpaper.set(change)
  if (wallpaper.get() !== was) track('wallpaper_set')
}

/** Puts one wallpaper on the desk, to stay: the desk stops changing it each visit. */
export const setWallpaper = (at: number) => put((s) => (at < 0 || at >= WALLPAPERS.length || (s.at === at && !s.auto && !s.picked) ? s : { at, auto: false, picked: null, given: byHand(s.given) }))

/** Puts a picture from one of the sections on the desk, to stay. */
export const pickWallpaper = (picture: Picked) => put((s) => (sound(picture) === null || s.picked?.id === picture.id ? s : { at: s.at, auto: false, picked: { id: picture.id, src: picture.src }, given: byHand(s.given) }))

/** Whether the desk shows the next wallpaper each visit. (Those are the colorways: told to, the desk goes back to them.) */
export const setWallpaperAuto = (auto: boolean) => wallpaper.set((s) => (s.auto === auto ? s : { ...s, auto, picked: auto ? null : s.picked, given: byHand(s.given) }))

/** The next wallpaper, now. (It does not change whether the desk goes on changing each visit.) */
export const nextWallpaper = () => wallpaper.set((s) => ({ ...s, at: s.picked ? s.at : (s.at + 1) % WALLPAPERS.length, picked: null, given: byHand(s.given) }))

/** What the desk is showing: the picture's file, and what it is called among the desk's pictures. */
export const showing = (s: Showing) => (s.picked ? s.picked : { id: WALLPAPERS[s.at]!.id, src: WALLPAPERS[s.at]!.src })

/** Whoever is logged in, as the desk's wallpaper follows them: a member at one of the companies is given its
 * wallpaper, once, unless the desk wears one chosen by hand; logged out, a desk still wearing it as given goes
 * back to its colorways. Asked whenever who is logged in changes, and whenever the page becomes the desktop.
 * (Nothing is done while it is not yet known who is here, or the server cannot say: the desk stays as it is.) */
function follow() {
  if (wm.get().compact) return
  const who = account.get()
  if (who.status !== 'member' && who.status !== 'anon') return
  const company = who.status === 'member' ? companyOf(who.email) : null
  wallpaper.set((s) => {
    if (company) {
      if (s.given?.company === company.id) return s
      // (`auto`: nothing has been chosen by hand. What another company's member was given goes the same way)
      return s.auto || s.given?.on ? { at: s.at, auto: false, picked: wallpaperOf(company), given: { company: company.id, on: true } } : { ...s, given: { company: company.id, on: false } }
    }
    if (!s.given) return s
    return s.given.on ? { at: s.at, auto: true, picked: null } : { at: s.at, auto: s.auto, picked: s.picked }
  })
}
account.subscribe(follow)
// (the windows' store changes with every window moved: only the page turning into the desktop, or out of it, is news here)
let compact = wm.get().compact
wm.subscribe(() => {
  if (wm.get().compact === compact) return
  compact = wm.get().compact
  follow()
})
follow()
