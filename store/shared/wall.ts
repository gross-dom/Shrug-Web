import type { Picture } from './rules.js'

// The walls: the photos people post from Photo Booth, and the screenshots they add to its Zoom wall. What the
// page (src/os/wall.ts) and the server (api/wall.ts) have to agree on is written here once, so that the two
// cannot come to disagree: what the walls are called, which pictures are taken and how large one may be, how
// many of one member's posts may be waiting at a time, and what the server says of a post.

/** The two walls, as the page and the server name them: Photo Booth's wall of photos, and the Zoom wall. */
export const WALLS = ['booth', 'zoom'] as const
export type WallName = (typeof WALLS)[number]

/** The kinds of picture a wall takes, and how a file of each kind ends. */
export const PICTURE_KINDS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

/** The most a picture may be as it is sent: two million characters of base64, which is 1.5 MB of picture. The
 * whole request is then about 2 MB, well under the 4.5 MB that Vercel lets a request be, and the picture well
 * under the 5 MB that Airtable takes in one upload. (The page sends far less: a JPEG no longer than 1280 on
 * its long side is a few hundred KB.) */
export const PICTURE_MOST = 2_000_000

/** How many of one member's posts may be waiting for Shrug's approval on one wall at a time. One more is
 * refused (`full`) until one of them is approved or removed. Someone on Shrug's list has none waiting: theirs
 * are public at once. */
export const WAITING_MOST = 6

/** A post as the server tells of it. It says whether it is the asker's own, and never whose it is otherwise:
 * no address is in it. */
export interface WallPost {
  id: string
  /** Where the picture is. Airtable's address for it, which stops working after a couple of hours: it is read afresh each time the wall is. */
  src: string
  /** The same picture made small, where Airtable has made one yet: for a strip or a grid of them. */
  thumb?: string
  /** The display name of whoever posted it, as it was when they did. */
  name: string
  /** Their picture, on Photo Booth's wall (the Zoom wall shows none). */
  picture?: Picture | null
  /** When it was posted. */
  at: string
  /** It is the asker's own: theirs to remove, and not theirs to flag. */
  mine: boolean
  /** It is waiting for Shrug's approval: only whoever posted it is told of it at all. */
  waiting: boolean
}

/** A picture as it is sent, a data URL, taken apart: its kind and its base64. Null where it is not one a wall
 * takes: not a data URL, not a JPEG, PNG or WebP, not sound base64, or not the kind of file it says it is
 * (its first bytes are read: a file is not a JPEG for being called one). How long it is, is for whoever asks
 * to judge (PICTURE_MOST). */
export function pictureIn(src: unknown): { type: string; base64: string } | null {
  if (typeof src !== 'string') return null
  const said = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(src)
  if (!said || said[2]!.length % 4 !== 0 || said[2]!.length < 16) return null
  const [, type, base64] = said as unknown as [string, string, string]
  let head: string
  try {
    head = atob(base64.slice(0, 16))
  } catch {
    return null
  }
  const is = {
    'image/jpeg': head.startsWith('\xff\xd8\xff'),
    'image/png': head.startsWith('\x89PNG\r\n\x1a\n'),
    'image/webp': head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP',
  }[type]
  return is ? { type, base64 } : null
}
