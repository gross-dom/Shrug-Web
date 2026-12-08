import { SKIES, type Sky } from '../data/lock-skies'
import { asked } from './address'
import { COMPANIES, shelves, type Wall } from './walls'

// What the logged-out screen and the screen saver turn through (os/Reel.tsx): Dom's moving skies and Wallpapers'
// pictures, as one list (Dom, 8 Dec, under Wallpapers: "Screensavers should take from these images and rotate"; and
// of the logged-out screen, "so people can navigate around the photos/videos").
//
// A sky, then a few pictures, then the next sky, and so on round: the skies come again until the pictures are all
// out, so that neither is long away. The pictures are every shelf's of the Wallpapers app (os/walls.ts) taken in
// turn, one from each shelf at a time, so that two of a kind do not stand together. Left out are the companies'
// (a wallpaper made for one firm's people is not everyone's), a picture too small to fill a screen without being
// seen to be stretched, and, on an upright screen, one with words printed on it: its sides are cut off there, and
// the words with them.

export type Slide = { key: string; sky: Sky; wall: null } | { key: string; sky: null; wall: Wall }

/** A picture narrower than this is not stretched over a whole screen. (0: added in Settings and never measured, and taken as it is.) */
const WIDE = 1600
/** How many pictures stand between one sky and the next. */
const BETWEEN = 3

/** The pictures the reel has: see above. */
function pictures(upright: boolean): Wall[] {
  const rows = shelves()
    .filter((shelf) => shelf.id !== COMPANIES)
    .map((shelf) => shelf.walls.filter((wall) => (wall.width === 0 || wall.width >= WIDE) && !(upright && wall.worded)))
    .filter((row) => row.length)
  const out: Wall[] = []
  for (let i = 0; rows.some((row) => i < row.length); i++) for (const row of rows) if (i < row.length) out.push(row[i]!)
  return out
}

/** The reel, in order. Each key is its slide's alone: a sky that comes round again is `sky:<id>:1` the second time. */
export function reel(upright: boolean): Slide[] {
  const walls = pictures(upright).map((wall): Slide => ({ key: `wall:${wall.key}`, sky: null, wall }))
  if (!SKIES.length) return walls
  if (!walls.length) return SKIES.map((sky): Slide => ({ key: `sky:${sky.id}:0`, sky, wall: null }))
  const out: Slide[] = []
  // (every sky at least once, however few the pictures)
  const rounds = Math.max(SKIES.length, Math.ceil(walls.length / BETWEEN))
  for (let round = 0; round < rounds; round++) {
    const sky = SKIES[round % SKIES.length]!
    out.push({ key: `sky:${sky.id}:${Math.floor(round / SKIES.length)}`, sky, wall: null })
    out.push(...walls.slice(round * BETWEEN, round * BETWEEN + BETWEEN))
  }
  return out
}

/** What a visit begins on: the sky after the one the last visit began on (kept under the name the skies alone had). */
const KEPT = 'shrug:lock-sky.v1'
let first: number | null = null
/** Read and moved on once a page, however often a screen is drawn. */
function firstSky() {
  if (first !== null) return first
  let last = -1
  try {
    last = Number(window.localStorage.getItem(KEPT) ?? -1)
  } catch {
    // Nothing kept: the first sky
  }
  first = Number.isInteger(last) && last >= 0 ? (last + 1) % SKIES.length : 0
  try {
    window.localStorage.setItem(KEPT, String(first))
  } catch {
    // Not kept: the next visit begins on the first sky again
  }
  return first
}

/** The slide a visit begins on: this visit's sky, or the first picture where there are no skies. */
export function firstOf(slides: Slide[]): string {
  if (!slides.length) return ''
  if (!SKIES.length) return slides[0]!.key
  const key = `sky:${SKIES[firstSky()]!.id}:0`
  return slides.some((slide) => slide.key === key) ? key : slides[0]!.key
}

/** Seconds a picture stays before the next comes. `?reel=2` in the address sets it for that visit, for trying it out. */
export function staySeconds() {
  const seconds = Number(asked('reel') ?? NaN)
  return Number.isFinite(seconds) && seconds >= 1 ? seconds : 8
}
