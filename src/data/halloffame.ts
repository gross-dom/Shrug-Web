import saved from './halloffame.json'
import savedBrands from './halloffame-brands.json'
import { POSTS as ABOUT_MODRETRO, type Post, type Poster } from './modretro'
import type { Member, Run, Shot } from './rooms'

// Hall of Fame, the window (src/apps/HallOfFame.tsx): what people have said about the companies Shrug has
// backed. It is made of three lists, and `node tools/modretro-tweets.mjs <cache> halloffame` reads the first
// two from X into the files here, with their pictures in public/hall:
//
//   tools/rooms/portfolio.json   the posts about the portfolio's companies, each with the company it is
//                                about: halloffame.json
//   tools/rooms/creators.json    what was said of the brands Shrug has backed creators in: posts on X, and
//                                words that have no post behind them (Said, below): halloffame-brands.json
//   tools/modretro-tweets.txt    the posts about ModRetro that Shrug had saved for ModRetro's own window, which
//                                was a feed of them before it was a shop: modretro.json
//
// The first two were group chats in Messages, Portfolio and Creator Brands, until Dom's note of 1 Dec: "Remove
// Calendar from Hall of Fame, Portfolio (in messages) should replace it, using actual tweets and content from
// the 'Creator Products' group chat to fill". Posts are not texts, so they are here and no longer there. To add
// or take away a post, change its list and run the tool; nothing here is typed in.
//
// (Calendar, the tab that was here, showed what people posted when a Shrug calendar arrived. Those posts are
// the Drops conversation's, in Messages, under "Shrug Calendar 2020" and "Shrug Calendar 2021": their data is
// where it was, in rooms/drops.json, and this window no longer reads it.)

/** A post, and the company it is about. */
export interface Famed extends Post {
  about: string
}

/** Words that have no post behind them: ones Shrug kept as a screenshot (shrug.vc/drops), or that are on a
 * wall of their own (eightsleep.vip/love). They are set out as a post is with what was given, and nothing is
 * made up for what was not: there is no handle, no day and no number under them, and they lead to the page
 * they are from. */
export interface Said {
  /** What it is known by here: it has no number on X. */
  said: string
  about: string
  /** Who said it, and their picture where one was given. */
  by: Member
  text: Run[]
  shots: Shot[]
  /** What it answers, where it is an answer: who that was, and their words. */
  re?: { by: Member; text: string }
  /** The page it is from, as it is written and as an address. */
  from: { name: string; url: string }
}

/** One thing in the feed: a post on X, or words with no post behind them. */
export type Thing = Famed | Said

export const isPost = (thing: Thing): thing is Famed => 'url' in thing

/** What a thing is known by: a post's number, or the name the tool gave the words. */
export const keyOf = (thing: Thing) => (isPost(thing) ? thing.id : thing.said)

/** A part of the kept order: the things under one heading. The first part has none. */
export interface Part {
  name: string | null
  things: Thing[]
}

/** The kept order, which is what the Portfolio tab shows (Dom, 1 Dec). First the posts that were the
 * Portfolio conversation, in that conversation's order. Then what was the Creator Brands conversation, each
 * thing under its brand: the brands in the order they first come up there, and under each its own in the
 * order they were in. ModRetro is the last of them, because the other posts about ModRetro that Shrug has
 * saved follow on under it. Everything is in it once: a post that two lists have is where it first comes. */
export const PARTS: Part[] = (() => {
  const had = new Set<string>()
  const once = (things: Thing[]) => things.filter((thing) => !had.has(keyOf(thing)) && (had.add(keyOf(thing)), true))
  const first: Part = { name: null, things: once(saved as Famed[]) }
  const brands = once(savedBrands as Thing[])
  const others = once(ABOUT_MODRETRO.map((post) => ({ ...post, about: 'ModRetro' })))
  const last = others[0]?.about ?? null
  const names = [...new Set(brands.map((thing) => thing.about))]
  const order = [...names.filter((name) => name !== last), ...(last ? [last] : [])]
  return [first, ...order.map((name) => ({ name, things: [...brands.filter((thing) => thing.about === name), ...(name === last ? others : [])] }))]
})()

/** Everything, once each, in the kept order: "For You" is all of it, in an order of its own each visit. */
export const FAMED: Thing[] = PARTS.flatMap((part) => part.things)

/** The companies they are about, the most spoken of first, with how many posts each has here. */
const companiesNow = () => {
  const count = new Map<string, number>()
  for (const thing of FAMED) count.set(thing.about, (count.get(thing.about) ?? 0) + 1)
  return [...count].map(([name, posts]) => ({ name, posts })).sort((a, b) => b.posts - a.posts || a.name.localeCompare(b.name))
}
export const COMPANIES: { name: string; posts: number }[] = companiesNow()

/** Everyone who posted on X, once each, by how much their posts here were liked. (Words with no post behind
 * them have no handle to lead to and no number to go by, so whoever said them is not among these.) */
const voicesNow = () => {
  const all = new Map<string, Poster & { likes: number }>()
  for (const post of FAMED) {
    if (!isPost(post)) continue
    const had = all.get(post.by.handle)
    all.set(post.by.handle, { ...post.by, likes: (had?.likes ?? 0) + post.likes })
  }
  return [...all.values()].sort((a, b) => b.likes - a.likes)
}
/** Someone listed under "Who's talking" by Shrug's team (src/content/halloffame.ts): their name, their handle on
 * X, and a picture where one was given. */
export interface Voice {
  name: string
  handle: string
  picture: string
}
/** A picture for someone with none: a plain grey figure, as X shows an account with no picture. */
const NO_FACE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#cfd9de"/><circle cx="48" cy="38" r="17" fill="#fff"/><path d="M14 96c2-22 16-34 34-34s32 12 34 34z" fill="#fff"/></svg>')}`
/** Who is listed under "Who's talking", where Shrug's team has said; null: whoever posted, by how much their
 * posts here were liked. */
let voicesSet: Voice[] | null = null
/** Who is listed: as set, each with the picture and the mark of whoever has posted here under that handle (a
 * picture given in Settings is theirs instead); or, where nothing is set, by their posts. */
const voicesShown = (): (Poster & { likes: number })[] => {
  const posted = voicesNow()
  if (!voicesSet) return posted
  const known = new Map(posted.map((voice) => [voice.handle.toLowerCase(), voice]))
  return voicesSet.map((voice) => ({ ...(known.get(voice.handle.toLowerCase()) ?? { handle: voice.handle, picture: NO_FACE, likes: 0 }), name: voice.name, ...(voice.picture ? { picture: voice.picture, square: undefined } : {}) }))
}
export const VOICES: (Poster & { likes: number })[] = voicesNow()
/** Who is listed under "Who's talking", as Shrug's team has set it (null: by their posts again). */
export function drawVoices(next: Voice[] | null) {
  voicesSet = next
  VOICES.splice(0, VOICES.length, ...voicesShown())
  HALL_DRAWN++
}

// ---- As Shrug's team sets it in Settings ----

/** What was the Portfolio conversation: the things under no heading, by what each is known by. */
const IN_FIRST = new Set(PARTS[0]!.things.map(keyOf))

/** How many times the things have been set anew: what is worked out from them once can tell when to work it out again. */
export let HALL_DRAWN = 0

/** The things as Shrug's team has set them in Settings (src/content/halloffame.ts), in their order: the kept
 * order made again from them, in place, and the companies and the voices with it. What was the Portfolio
 * conversation stays under no heading; everything else is under its company's name, the companies in the order
 * they first come. */
export function drawHall(next: Thing[]) {
  const first = next.filter((thing) => IN_FIRST.has(keyOf(thing)))
  const rest = next.filter((thing) => !IN_FIRST.has(keyOf(thing)))
  const names = [...new Set(rest.map((thing) => thing.about))]
  PARTS.splice(0, PARTS.length, { name: null, things: first }, ...names.map((name) => ({ name, things: rest.filter((thing) => thing.about === name) })))
  FAMED.splice(0, FAMED.length, ...PARTS.flatMap((part) => part.things))
  COMPANIES.splice(0, COMPANIES.length, ...companiesNow())
  VOICES.splice(0, VOICES.length, ...voicesShown())
  HALL_DRAWN++
}
