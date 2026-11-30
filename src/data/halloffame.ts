import saved from './halloffame.json'
import { POSTS as ABOUT_MODRETRO, type Post, type Poster } from './modretro'
import drops from './rooms/drops.json'
import type { Line, Member, Run, Shot } from './rooms'

// Hall of Fame, the window (src/apps/HallOfFame.tsx): what people have said on X about the companies Shrug has
// backed. They are the posts the Portfolio group chat is made of (tools/rooms/portfolio.json, each with the
// company it is about), read from X by `node tools/modretro-tweets.mjs <cache> halloffame` into
// halloffame.json, with their pictures in public/hall; and with them the posts about ModRetro that Shrug had
// saved for ModRetro's own window, which was a feed of them before it was a shop (modretro.json). To add or
// take away a post, change the list and run the tool; nothing here is typed in.

/** A post, and the company it is about. */
export interface Famed extends Post {
  about: string
}

/** Every post, once each: the portfolio's, and then those about ModRetro that are not already among them. */
export const FAMED: Famed[] = (() => {
  const all = saved as Famed[]
  const had = new Set(all.map((post) => post.id))
  return [...all, ...ABOUT_MODRETRO.filter((post) => !had.has(post.id)).map((post) => ({ ...post, about: 'ModRetro' }))]
})()

/** The companies they are about, the most spoken of first, with how many posts each has here. */
export const COMPANIES: { name: string; posts: number }[] = (() => {
  const count = new Map<string, number>()
  for (const post of FAMED) count.set(post.about, (count.get(post.about) ?? 0) + 1)
  return [...count].map(([name, posts]) => ({ name, posts })).sort((a, b) => b.posts - a.posts || a.name.localeCompare(b.name))
})()

/** Everyone in it, once each, by how much their posts here were liked. */
export const VOICES: (Poster & { likes: number })[] = (() => {
  const all = new Map<string, Poster & { likes: number }>()
  for (const post of FAMED) {
    const had = all.get(post.by.handle)
    all.set(post.by.handle, { ...post.by, likes: (had?.likes ?? 0) + post.likes })
  }
  return [...all.values()].sort((a, b) => b.likes - a.likes)
})()

// ---- The Shrug calendars. What people posted when one arrived is in the Drops group chat (rooms/drops.json:
// the parts "Shrug Calendar 2020" and "Shrug Calendar 2021"), read from the pictures of those posts that Shrug
// keeps on its Drops pages. A picture of a post has no address on X and no numbers under it, so here each is
// who said it, what they said and what they showed, and it leads nowhere.

export interface Leaf {
  key: string
  /** Which calendar it was said of. */
  of: string
  /** Who said it; Shrug itself, for its own. */
  by: Member
  own: boolean
  text: Run[]
  shots: Shot[]
  /** The post it answers, where it is an answer: who that was, and what they said. */
  re?: { by: Member; text: Run[]; shots: Shot[] }
}

const SHRUG: Member = { name: 'Shrug' }

export const CALENDAR: Leaf[] = (() => {
  const people = drops.people as Member[]
  const lines = drops.lines as Line[]
  const who = (by: number) => (by < 0 ? SHRUG : (people[by] ?? SHRUG))
  const out: Leaf[] = []
  let part = ''
  lines.forEach((line, n) => {
    if (line.part) part = line.part
    if (!/^Shrug Calendar/.test(part)) return
    const answered = line.re ? ('line' in line.re ? lines[line.re.line] : null) : null
    out.push({
      key: `cal-${n}`,
      of: part,
      by: who(line.by),
      own: line.by < 0,
      text: line.text ?? [],
      shots: line.shots ?? [],
      re: answered ? { by: who(answered.by), text: answered.text ?? [], shots: answered.shots ?? [] } : line.re && 'by' in line.re ? { by: who(line.re.by), text: [{ t: line.re.text }], shots: [] } : undefined,
    })
  })
  return out
})()
