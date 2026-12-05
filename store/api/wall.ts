import { all, F, str, T } from './_lib/airtable.js'
import { blockedAddress } from './_lib/blocked.js'
import { json, read } from './_lib/http.js'
import { sameAddress } from './_lib/members.js'
import { sessionOf } from './_lib/session.js'
import { flagged, posted, postId, shown, takenOff, wallNamed } from './_lib/wall.js'
import { memberAsking, trouble } from './_lib/who.js'
import { PICTURE_MOST, pictureIn } from '../shared/wall.js'

// The walls: the photos posted from Photo Booth, and the screenshots added to its Zoom wall (the desktop's
// src/os/wall.ts and src/apps/PhotoBooth.tsx). They are kept in Airtable, in Photos (_lib/wall.ts says how),
// and the rule is the owner's (Dom, 1 Dec): what someone on Shrug's list posts is on the wall at once; what
// anyone else posts waits, shown to them alone, until Shrug approves it by changing its Status in Airtable.
//
//   GET  /api/wall?wall=booth|zoom    the wall as whoever asks is shown it, newest first: every approved post
//                                     but the ones they have flagged, and their own that are still waiting,
//                                     marked so. Photo Booth's wall is anyone's to look at; the Zoom wall is
//                                     for someone with an account (Dom, 30 Nov: "You need an account to view
//                                     these").
//   POST /api/wall { wall, photo }    posts a picture, as the member signed in. `photo` is a data URL: a JPEG,
//                                     PNG or WebP of no more than PICTURE_MOST characters of base64.
//   POST /api/wall { remove: id }     takes their own post off. Nobody takes off anybody else's.
//   POST /api/wall { flag: id }       flags a post that is not their own, for Shrug to look at.
//
// Airtable's address for a picture stops working after a couple of hours, so a wall is read from Airtable
// each time it is asked for, and the answer says it is not to be kept (`no-store`, as every answer here is).

export async function GET(request: Request) {
  try {
    const wall = wallNamed(new URL(request.url).searchParams.get('wall'))
    if (!wall) return json({ error: 'wall' }, { status: 400 })
    if (wall === 'zoom') {
      // For someone with an account: anyone else is asked to sign in, and nothing is read for them
      const who = await memberAsking(request)
      if ('refuse' in who) return who.refuse
      return json({ wall, posts: shown(await all(T.photos), wall, who.row) })
    }
    // Photo Booth's wall is anyone's to look at. Someone signed in is shown their own waiting photos with it;
    // a session whose member is no longer in Members, or has been blocked (_lib/blocked.ts), is shown what a
    // visitor is
    const signedIn = sessionOf(request)
    const session = signedIn && !(await blockedAddress(signedIn.email)) ? signedIn : null
    const [photos, members] = await Promise.all([all(T.photos), all(T.members)])
    const asker = session ? (members.find((member) => sameAddress(str(member.fields[F.member.email]), session.email)) ?? null) : null
    return json({ wall, posts: shown(photos, wall, asker, members) })
  } catch (error) {
    return trouble('wall', error)
  }
}

export async function POST(request: Request) {
  try {
    // Posting, removing and flagging are all for a member signed in: nothing of the request is read for anyone else
    const who = await memberAsking(request)
    if ('refuse' in who) return who.refuse
    const body = await read(request)

    if ('remove' in body) {
      const id = postId(body.remove)
      return id && (await takenOff(who.row, id)) ? json({ ok: true }) : json({ error: 'missing' }, { status: 404 })
    }
    if ('flag' in body) {
      const id = postId(body.flag)
      const went = id ? await flagged(who.row, id) : 'missing'
      return went === 'ok' ? json({ ok: true }) : json({ error: went }, { status: went === 'own' ? 403 : 404 })
    }

    const wall = wallNamed(body.wall)
    if (!wall) return json({ error: 'wall' }, { status: 400 })
    const picture = pictureIn(body.photo)
    if (!picture) return json({ error: 'picture' }, { status: 400 })
    if (picture.base64.length > PICTURE_MOST) return json({ error: 'large' }, { status: 413 })
    const made = await posted(who.row, wall, picture)
    // (`full`: as many of theirs are waiting on this wall as may be. `upload`: Airtable did not take the picture, and nothing was kept)
    if ('error' in made) return json(made, { status: made.error === 'full' ? 409 : 502 })
    return json({ ok: true, post: made })
  } catch (error) {
    return trouble('wall', error)
  }
}
