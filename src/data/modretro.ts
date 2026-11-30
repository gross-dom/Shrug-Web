import saved from './modretro.json'

// ModRetro, the window (src/apps/ModRetro.tsx): what people have said about a ModRetro on X, saved by Shrug.
// The posts are a list of links (tools/modretro-tweets.txt) that tools/modretro-tweets.mjs reads from X's own
// public feed for embedded posts and writes to modretro.json, with each person's picture and each photograph
// in public/modretro. To add or take away a post, change the list and run the tool; nothing here is typed in.

/** A run of what a post says: plain words, or words that lead somewhere (a person, a tag, a page). */
export interface Run {
  t: string
  to?: string
}

export interface Poster {
  name: string
  handle: string
  /** Their picture, 96 across. */
  picture: string
  /** The mark after their name: blue (verified), gold (a business), grey (a government). */
  badge?: 'blue' | 'gold' | 'grey'
  /** A business's picture is a square with its corners rounded; a person's is a circle. */
  square?: boolean
}

export interface Media {
  kind: 'photo' | 'video' | 'gif'
  /** The photograph, or the still a video shows before it plays. */
  src: string
  /** Its shape: a photograph's own size, a video's as a ratio. */
  w: number
  h: number
  alt?: string
  /** A video's file, at X's own address: it is played from there, and not copied. */
  video?: string
  seconds?: number
}

/** A post as it is shown inside another: one that is quoted, or the one a reply answers. */
export interface Quoted {
  id: string
  url: string
  /** When it was posted, as a date and time. */
  at: string
  by: Poster
  text: Run[]
  /** It is longer than this: the rest is on X. */
  more?: boolean
  /** Who it answers, where it is a reply. */
  replyTo?: string[]
  media: Media[]
  /** An article written on X: its title, how it begins, and its picture. */
  article?: { title: string; preview: string; cover?: string; w?: number; h?: number }
}

export interface Post extends Quoted {
  quoted?: Quoted
  /** The post it answers, shown over it. */
  above?: Quoted
  /** How many liked it and how many answered, when the list was last read from X. */
  likes: number
  replies: number
}

export const POSTS = saved as Post[]

/** ModRetro itself, as the window names it. */
export const MODRETRO = { name: 'ModRetro', handle: 'modretro', picture: '/logos/large/modretro.webp', site: 'https://modretro.com', on: 'https://x.com/modretro' }

/** Everyone in the list, once each, by how much their posts here were liked. */
export const VOICES: (Poster & { likes: number })[] = (() => {
  const all = new Map<string, Poster & { likes: number }>()
  for (const post of POSTS) {
    const had = all.get(post.by.handle)
    all.set(post.by.handle, { ...post.by, likes: (had?.likes ?? 0) + post.likes })
  }
  return [...all.values()].sort((a, b) => b.likes - a.likes)
})()
