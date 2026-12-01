import { add, all, attach, change, F, files, list, one, remove, str, T, type Row } from './airtable.js'
import { displayNameOf, listed, pictureOf, sameAddress } from './members.js'
import { PICTURE_KINDS, WAITING_MOST, WALLS, type WallName, type WallPost } from '../../shared/wall.js'

// The walls, as Airtable keeps them: one row of Photos for each photo posted from Photo Booth and each
// screenshot added to its Zoom wall (Wall says which). A row says who posted it (Email, and Member, which
// links to their row), the display name shown with it (Name), the picture itself (Picture), and where it
// stands (Status):
//
//   Waiting    posted by someone who is not on Shrug's list. Only they are shown it, marked as waiting.
//   Approved   on the wall, for everyone who may look at that wall. What someone on Shrug's list posts is
//              Approved from the start; anyone else's becomes so when Shrug changes its Status in Airtable,
//              where the picture can be seen.
//   Removed    taken off, by whoever posted it or by Shrug. Nobody is shown it again. The row is kept, for
//              Shrug to look back at.
//
// Flagged by is the addresses of the members who have flagged it, one to a line. A flag takes nothing off the
// wall: it is for Shrug to look at, and whoever flagged a photo is not shown it again.
//
// Nothing here hands anyone's address to anyone else: a post is told of by its display name, its picture
// and whether it is the asker's own (shared/wall.ts, WallPost).

const P = F.photo

/** What Airtable calls each wall (Photos → Wall). */
const CALLED: Record<WallName, string> = { booth: 'Photo Booth', zoom: 'Zoom' }
/** Where a post stands (Photos → Status). */
const WAITING = 'Waiting'
const APPROVED = 'Approved'
const REMOVED = 'Removed'

/** A wall by the name the page asks for it by, or null. */
export const wallNamed = (asked: unknown): WallName | null => WALLS.find((wall) => wall === asked) ?? null

/** A row's id, as Airtable writes one: anything else was never a post, and is not asked after. */
export const postId = (asked: unknown): string | null => (typeof asked === 'string' && /^rec[A-Za-z0-9]{14}$/.test(asked) ? asked : null)

const statusOf = (photo: Row) => str(photo.fields[P.status])
const onWall = (photo: Row, wall: WallName) => str(photo.fields[P.wall]) === CALLED[wall]
/** The picture on a row. A row with none is not a post: it is shown to nobody and counts for nothing (one
 * whose upload failed and could not be taken away again; one Shrug has begun by hand). */
const pictureOn = (photo: Row) => files(photo.fields[P.picture])[0] ?? null
const postedAt = (photo: Row) => str(photo.fields[P.posted]) || photo.createdTime || ''

/** Whether a post is this member's own: it has their address, or is linked to their row. */
export function theirs(photo: Row, member: Row): boolean {
  const by = str(photo.fields[P.email]).trim()
  return (by !== '' && sameAddress(by, str(member.fields[F.member.email]))) || list(photo.fields[P.member]).includes(member.id)
}

/** The addresses that have flagged a post (Photos → Flagged by: one to a line). */
const flaggers = (photo: Row) =>
  str(photo.fields[P.flaggedBy])
    .split(/[\s,;]+/)
    .filter(Boolean)
const flaggedBy = (photo: Row, member: Row) => flaggers(photo).some((address) => sameAddress(address, str(member.fields[F.member.email])))

/** Whether there is such a post for whoever asks: one that is on a wall for everyone, or their own that is
 * still waiting. Somebody else's waiting post, a removed one and a row with no picture are, to them, not there. */
const thereFor = (photo: Row, asker: Row | null) => !!pictureOn(photo) && (statusOf(photo) === APPROVED || (statusOf(photo) === WAITING && !!asker && theirs(photo, asker)))

/** A post as the asker is told of it. `poster` is the row of whoever posted it, for their picture: given for Photo Booth's wall, which shows it. */
function told(photo: Row, asker: Row | null, poster?: Row | null): WallPost {
  const file = pictureOn(photo)!
  const thumb = file.thumbnails?.large?.url
  return {
    id: photo.id,
    src: file.url!,
    ...(thumb ? { thumb } : {}),
    name: str(photo.fields[P.name]).trim() || 'Someone',
    ...(poster !== undefined ? { picture: poster ? pictureOf(poster) : null } : {}),
    at: postedAt(photo),
    mine: !!asker && theirs(photo, asker),
    waiting: statusOf(photo) === WAITING,
  }
}

/** A wall as whoever asks is shown it, newest first: every approved post but the ones they have flagged, and
 * their own that are still waiting. `members` is every row of Members, for the picture of whoever posted
 * each: given for Photo Booth's wall. */
export function shown(photos: Row[], wall: WallName, asker: Row | null, members?: Row[]): WallPost[] {
  const rows = new Map((members ?? []).map((member) => [member.id, member]))
  const poster = (photo: Row) => rows.get(list(photo.fields[P.member])[0] ?? '') ?? (members ?? []).find((member) => theirs(photo, member)) ?? null
  return photos
    .filter((photo) => onWall(photo, wall) && thereFor(photo, asker) && !(asker && flaggedBy(photo, asker)))
    .sort((a, b) => postedAt(b).localeCompare(postedAt(a)) || b.id.localeCompare(a.id))
    .map((photo) => told(photo, asker, members ? poster(photo) : undefined))
}

/** Puts a picture on a wall as a member's own. From someone on Shrug's list it is Approved at once; from
 * anyone else it waits, and they may have only so many waiting on a wall (`full`). The row is made first and
 * the picture is then put on it, which is the only order Airtable allows; if the picture does not arrive, the
 * row is taken away again (`upload`), so that no post is left with nothing to show. */
export async function posted(member: Row, wall: WallName, picture: { type: string; base64: string }): Promise<WallPost | { error: 'full' | 'upload' }> {
  const atOnce = listed(member)
  if (!atOnce) {
    const waiting = (await all(T.photos)).filter((photo) => onWall(photo, wall) && statusOf(photo) === WAITING && !!pictureOn(photo) && theirs(photo, member))
    if (waiting.length >= WAITING_MOST) return { error: 'full' }
  }
  const made = await add(T.photos, {
    [P.email]: str(member.fields[F.member.email]),
    // (the name they chose, or the one Shrug has for them: the one shown wherever they are named, and never their address)
    [P.name]: displayNameOf(member) || str(member.fields[F.member.name]).trim() || 'Someone',
    [P.member]: [member.id],
    [P.wall]: CALLED[wall],
    [P.status]: atOnce ? APPROVED : WAITING,
  })
  let kept: Row | null = null
  try {
    await attach(made.id, P.picture, { name: `${wall === 'zoom' ? 'zoom' : 'photo'}.${PICTURE_KINDS[picture.type]}`, type: picture.type, base64: picture.base64 })
    // Read back: Airtable's address for the picture, and that it is there at all
    kept = await one(T.photos, made.id)
    if (kept && !pictureOn(kept)) throw new Error('Airtable took the picture and the row has none')
  } catch (error) {
    console.error('wall: a picture did not arrive', error)
    // Taken away again; and if it cannot be, marked as removed. (Left as it is, it is still shown to nobody: it has no picture.)
    await remove(T.photos, made.id).catch(() => change(T.photos, made.id, { [P.status]: REMOVED }).catch(() => {}))
    return { error: 'upload' }
  }
  // (the picture arrived, and the row could not be read back: it is told of without its address, which the page does not need for what it has just sent)
  return kept ? told(kept, member, wall === 'booth' ? member : undefined) : { id: made.id, src: '', name: str(made.fields[P.name]), ...(wall === 'booth' ? { picture: pictureOf(member) } : {}), at: postedAt(made), mine: true, waiting: !atOnce }
}

/** A member takes their own post off: its Status becomes Removed, and the row is kept. False where there is
 * no such post of theirs (nobody takes off anybody else's, and they are not told whether there is one). */
export async function takenOff(member: Row, id: string): Promise<boolean> {
  const photo = await one(T.photos, id)
  if (!photo || !thereFor(photo, member) || !theirs(photo, member)) return false
  await change(T.photos, photo.id, { [P.status]: REMOVED })
  return true
}

/** A member flags a post that is not their own: their address is added to Flagged by, once, and nothing else
 * of the row is touched. `missing` where there is no such post for them to have seen; `own` where it is theirs. */
export async function flagged(member: Row, id: string): Promise<'ok' | 'missing' | 'own'> {
  const photo = await one(T.photos, id)
  if (!photo || !thereFor(photo, member)) return 'missing'
  if (theirs(photo, member)) return 'own'
  if (!flaggedBy(photo, member)) await change(T.photos, photo.id, { [P.flaggedBy]: [...flaggers(photo), str(member.fields[F.member.email])].join('\n') })
  return 'ok'
}
