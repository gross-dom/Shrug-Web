import drops from './rooms/drops.json'
import intelligence from './rooms/intelligence.json'

// The other conversation in Shrug's Messages, beside Testimonials: Drops, a group chat. Unlike Testimonials,
// which plays, it is all there from the start, to be scrolled through: what people said in public about
// Shrug's drops, set out as messages. The words are theirs, as they posted them.
//
// (There were two more until Dom's note of 1 Dec, Creator Brands and Portfolio: "Remove Creator Brands and
// Portfolio // Collapse into just one group chat and only use messages that were actually sent to Niv via
// text." What those two held were posts, not texts, and it is in the Hall of Fame now: src/data/halloffame.ts.
// MOVED, below, is where an old link to either leads.)
//
// And a third, since Dom's note of 3 Dec ("New iMessage thread… Show Sarah's tweet as the first message in the
// group chat and … the replies should be embedded as it would be seen in iMessage"): What Intelligence Doesn't
// Buy, after Sarah Guo's post of 2 Dec. Her post is its first message; after it come the answers to it and the
// posts that quote it, each one an answer to hers as Messages shows an answer, in the order of the page Dom
// kept them on (the answers it says to read first lead, and the posts that quote it follow them).
//
// Since Dom's note of 4 Dec ("Change this first message from the full text to the embedded preview of the Tweet. The
// replies should stay as they are! Clicking view will load in external browser x.com. Clicking on the photos inside
// the iMessage app should load their reply within x.com"), her post is shown as a link to it is: a card with her name,
// its first words and View, which opens the post on x.com in a new tab (`link`, below). The answers are as they were.
// And in every conversation the picture beside a message that was a post on X leads to that post there.
//
// A conversation is written as a script (tools/rooms/<id>.json) that tools/rooms.mjs turns into the file read
// here, with everyone's picture and every photograph under public/rooms. To add a message, take one out or
// move one, change the script and run the tool; nothing here is typed in. Messages follows what is here: the
// desktop's sidebar and the iPhone's list, each conversation, and search. A conversation added to ROOMS is in
// all of them.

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
  /** It is shown as Messages shows a link that is sent: a card with who posted it and its first words, that leads to
   * where it was said (`from`). Its words are whole here all the same: what answers it quotes them, and search finds them. */
  link?: boolean
  /** Of one shown as a link: the picture at the head of its card, large, the card's width, as Messages shows a link's
   * picture (Dom, 8 Dec: "Change Twitter embeds inside Group Chat (like the Sarah one), by adding a photo to make it
   * look more like YouTube embeds. Enable adding the photo to Settings"). Set in Settings; none, and the card is as it was. */
  photo?: string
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

export const ROOMS: Room[] = [room('intelligence', 'What Intelligence Doesn’t Buy', 25, intelligence), room('drops', 'Drops', 3 * HOUR, drops)]

/** What the group chat that plays is called (Testimonials: src/apps/chat-ui.tsx draws it, from src/data/people.ts).
 * Settings can name it (src/content/messages.ts). */
export let GROUP_NAME = 'Testimonials'
export const nameGroup = (name: string) => void (GROUP_NAME = name)

/** How many times the conversations have been made anew (Settings can: src/content/messages.ts): what is worked
 * out from them once can tell when to work it out again. */
export let ROOMS_DRAWN = 0
/** The conversations, set: written over ROOMS in place, so that everything that reads it reads these. */
export function drawRooms(next: Room[]) {
  ROOMS.splice(0, ROOMS.length, ...next)
  ROOMS_DRAWN++
}
/** How long ago a conversation was last heard from, by its place in the list (in minutes): the first lately,
 * the next some hours ago, and each after that a day before the one above it. */
export const agoAt = (place: number) => (place === 0 ? 25 : place === 1 ? 3 * HOUR : (place - 1) * 24 * HOUR)

/** The two that are conversations no longer, by the ids a link may still name (`?open=chat&at=portfolio`):
 * their posts are in the Hall of Fame, under its Portfolio tab, and that is where such a link leads on
 * today's desk (src/os/Desktop.tsx). Where there is no Hall of Fame (a phone, 2002) it leads to Messages. */
export const MOVED = ['creators', 'portfolio']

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
