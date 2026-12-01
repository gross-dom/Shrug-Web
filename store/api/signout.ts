import { json } from './_lib/http.js'
import { noProvedCookie, noSessionCookie } from './_lib/session.js'

// (and an address proved and waiting for its number is forgotten with it: _lib/session.ts)
export async function POST() {
  const headers = new Headers({ 'Set-Cookie': noSessionCookie() })
  headers.append('Set-Cookie', noProvedCookie())
  return json({ ok: true }, { headers })
}
