import { blockedAddress } from './_lib/blocked.js'
import { json } from './_lib/http.js'
import { answerFor, rowOf } from './_lib/members.js'
import { noSessionCookie, sessionOf } from './_lib/session.js'
import { trouble } from './_lib/who.js'

// Who is asking: nobody, or a member, with their card. Someone signed in whose row has since been taken out
// of Members, or whose address has been blocked (_lib/blocked.ts), is nobody again, and their session is ended.
export async function GET(request: Request) {
  try {
    const session = sessionOf(request)
    if (!session) return json({ status: 'anon' }, { headers: { 'Set-Cookie': noSessionCookie() } })
    const row = (await blockedAddress(session.email)) ? null : await rowOf(session.email)
    return row ? json(await answerFor(row, session.via)) : json({ status: 'anon' }, { headers: { 'Set-Cookie': noSessionCookie() } })
  } catch (error) {
    return trouble('me', error)
  }
}
