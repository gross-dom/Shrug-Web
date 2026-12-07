import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { env } from './_lib/env.js'
import { json, read } from './_lib/http.js'
import { onTeam } from './_lib/members.js'
import { memberAsking } from './_lib/who.js'
import { kindOfPath, UPLOADS } from '../shared/uploads.js'

// Uploads from Settings (the desktop site's src/apps/settings-items.tsx and src/os/upload.ts; Dom, 7 Dec: "or
// even a direct upload from computer", "Photo Booth needs an upload function", "Titles etc should be addable to
// Netflix app and with a title and a PDF upload"). What can be uploaded, and how large, is shared/uploads.ts.
//
// A file does not pass through here: it goes from the team member's browser straight to the site's file store
// (Vercel Blob), whose client asks this door first. One thing is asked here.
//   POST    one of Shrug's team (Members → Role has "Team", read from Airtable as this is asked): leave to put
//           one file in the store, at a path of its kind (pictures/… or files/…), of that kind's types and no
//           larger than its size. The store is told those limits with the leave (a token that lasts a few
//           minutes), and holds the file to them as it comes in; it adds a few random letters to the name, so
//           nothing is written over. What it gives back is the file's public address, which Settings puts in
//           the field: that is all that is saved, by api/content.ts, like any address.
//
// Nothing is asked of the store here: the leave is signed with the store's own token, on this server. The store
// is not told to call back when a file is in (nothing needs to be written down then), so every request here is
// a request for leave, and one that is anything else is refused. A file that is taken out of a list is not
// deleted from the store: History's Put Back has to be able to put it back.
//
// Anyone who is not of the team is refused, and the refusal is the same for all of them, and the same as the
// other doors of the team give. Where no store is linked it says so, and Settings words it.

const refused = () => json({ error: 'forbidden' }, { status: 403 })

/** How long the leave lasts: long enough to start a large PDF on a slow line. */
const LEAVE = 10 * 60 * 1000
/** A file is never changed at its address, so it can be kept by browsers for a year. */
const YEAR = 365 * 24 * 60 * 60

/** What the desk says of what it is sending, before it is sent: its type and its size, so that a file that
 * would be refused is refused in words before the browser has sent any of it. */
const declared = (payload: string | null): { type?: unknown; size?: unknown } => {
  try {
    const said = JSON.parse(payload ?? 'null') as unknown
    return said && typeof said === 'object' ? (said as { type?: unknown; size?: unknown }) : {}
  } catch {
    return {}
  }
}

class Refused extends Error {
  constructor(readonly error: 'kind' | 'large') {
    super(error)
  }
}

export async function POST(request: Request) {
  try {
    const who = await memberAsking(request)
    if ('refuse' in who || !onTeam(who.row)) return refused()
  } catch (error) {
    console.error('upload', error)
    return refused()
  }
  if (!env.blobOn) return json({ error: 'unset' }, { status: 503 })
  const body = (await read(request)) as unknown as HandleUploadBody
  if (body?.type !== 'blob.generate-client-token' || !body.payload || typeof body.payload !== 'object') return json({ error: 'asked' }, { status: 400 })
  try {
    const answer = await handleUpload({
      token: env.blob,
      request,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const kind = kindOfPath(pathname)
        if (!kind) throw new Refused('kind')
        const the = UPLOADS[kind]
        const said = declared(clientPayload)
        if (said.type !== undefined && !(the.types as readonly unknown[]).includes(said.type)) throw new Refused('kind')
        if (said.size !== undefined && !(typeof said.size === 'number' && said.size > 0 && said.size <= the.most)) throw new Refused('large')
        return { allowedContentTypes: [...the.types], maximumSizeInBytes: the.most, addRandomSuffix: true, allowOverwrite: false, cacheControlMaxAge: YEAR, validUntil: Date.now() + LEAVE }
      },
    })
    return json(answer)
  } catch (error) {
    if (error instanceof Refused) return json({ error: error.error, most: { picture: UPLOADS.picture.most, file: UPLOADS.file.most } }, { status: 400 })
    console.error('upload', error)
    return json({ error: 'server' }, { status: 503 })
  }
}
