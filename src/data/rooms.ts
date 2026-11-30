import creators from './rooms/creators.json'
import drops from './rooms/drops.json'
import portfolio from './rooms/portfolio.json'

// The other conversations in Shrug's Messages, beside Testimonials: three group chats. Unlike Testimonials,
// which plays, each is all there from the start, to be scrolled through: what people said in public about
// Shrug's drops, about the brands it has backed and about the companies in its portfolio, set out as
// messages. The words are theirs, as they posted them.
//
// Each is written as a script (tools/rooms/<id>.json) that tools/rooms.mjs turns into the file read here,
// with everyone's picture and every photograph under public/rooms. To add a message, take one out or move
// one, change the script and run the tool; nothing here is typed in. Messages follows what is here: the
// desktop's sidebar and the iPhone's list, each conversation, and search.

/** A run of what a message says: plain words, a name that is called out (@someone), or words that lead to a page. */
export interface Run {
  t: string
  /** A name called out, as Messages sets one: in bold. */
  m?: boolean
  to?: string
}

/** Someone in a chat. */
export interface Member {
  name: string
  /** Their picture, 96 across. Without one they have the monogram Messages gives a contact with no photo. */
  picture?: string
}

/** A photograph in a message, or the still of a video that plays in its place. */
export interface Shot {
  src: string
  w: number
  h: number
  alt?: string
  /** A video's file, at the address of whoever published it: it is played from there, and not copied. */
  video?: string
  /** It plays round and round, without sound, as a GIF does. */
  loops?: boolean
  seconds?: number
}

/** The message another one answers: one that is itself in the chat (by where it is), or its sender and its words. */
export type Answered = { line: number } | { by: number; text: string; shot?: string }

export interface Line {
  /** Who said it: their place in the chat's people, or -1 for Shrug itself (blue, on the right). */
  by: number
  text?: Run[]
  shots?: Shot[]
  /** The message it answers, shown over it as Messages shows the message a reply is to. */
  re?: Answered
  /** What it is about, said beside the sender's name: "About Varda". */
  about?: string
  /** A new part of the conversation starts with it: what the part is, and when it was. */
  part?: string
  when?: string
  /** Where it was first said. */
  from?: string
}

export interface Room {
  /** What the conversation is called in an address and in the phone's history (`c:drops`). */
  id: string
  name: string
  /** How long ago its last message was, in minutes: where it sits in the list, and what its row says. */
  ago: number
  people: Member[]
  lines: Line[]
}

const HOUR = 60

const room = (id: string, name: string, ago: number, saved: unknown): Room => ({ id, name, ago, ...(saved as { people: Member[]; lines: Line[] }) })

export const ROOMS: Room[] = [room('drops', 'Drops', 3 * HOUR, drops), room('creators', 'Creator Brands', 20 * HOUR, creators), room('portfolio', 'Portfolio', 44 * HOUR, portfolio)]

/** The chat with this id, or null if there is none. */
export const roomOf = (id: string) => ROOMS.find((one) => one.id === id) ?? null

/** What a message says, as plain words. */
export const wordsOf = (line: Line) => (line.text ?? []).map((run) => run.t).join('')

/** Who sent a message, as a chat names them: Shrug's own are Shrug's. */
export const senderOf = (chat: Room, by: number) => (by < 0 ? 'Shrug' : (chat.people[by]?.name ?? ''))

/** What a conversation's row shows of it: who spoke last and their words, or, where it was pictures, how many. */
export const lastWords = (chat: Room) => {
  const last = chat.lines[chat.lines.length - 1]
  if (!last) return ''
  const words = wordsOf(last).replace(/\s+/g, ' ').trim()
  const first = senderOf(chat, last.by).split(' ')[0]
  const shots = last.shots ?? []
  const kind = shots.some((shot) => shot.video) ? 'Video' : 'Photo'
  return `${first}: ${words || (shots.length > 1 ? `${shots.length} ${kind}s` : kind)}`
}

/** The faces a chat is known by in the list: the first few of its people who have a picture, each once. */
export const facesOf = (chat: Room, most = 3) => {
  const seen = new Set<number>()
  for (const line of chat.lines) {
    if (line.by >= 0 && chat.people[line.by]?.picture) seen.add(line.by)
    if (seen.size >= most) break
  }
  return [...seen].map((at) => chat.people[at]!)
}
