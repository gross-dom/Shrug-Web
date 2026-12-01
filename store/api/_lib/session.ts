import { createHmac, timingSafeEqual } from 'node:crypto'
import { env } from './env.js'
import { cookie, cookiesOf } from './http.js'
import type { Via } from '../../shared/rules.js'

// Who is signed in. A session is a cookie that says which address signed in, how (a texted code, a code to
// their inbox, or a payment; and their personal link, until 1 Dec, which no longer makes one: api/link.ts)
// and until when, signed with the server's secret so that it cannot be written by anyone else. It holds nothing more: who that address is, and what they have, is read
// from Airtable each time, so taking someone off the list signs them out at once.

const NAME = 'shrug_session'
const DAYS = 60

const sign = (payload: string) => createHmac('sha256', env.secret).update(payload).digest('base64url')

export function sessionCookie(email: string, via: Via = 'inbox'): string {
  const payload = Buffer.from(JSON.stringify({ email, via, until: Date.now() + DAYS * 864e5 })).toString('base64url')
  return cookie(NAME, `${payload}.${sign(payload)}`, DAYS * 86400)
}

export const noSessionCookie = () => cookie(NAME, '', 0)

const VIAS: Via[] = ['text', 'inbox', 'link', 'pay']

/** Who is signed in, and how they got in; or null. (A session from before `via` was kept is one by inbox: every code was emailed then.) */
export function sessionOf(request: Request): { email: string; via: Via } | null {
  const [payload, mark] = (cookiesOf(request)[NAME] ?? '').split('.')
  if (!payload || !mark) return null
  const good = Buffer.from(sign(payload))
  const given = Buffer.from(mark)
  if (good.length !== given.length || !timingSafeEqual(good, given)) return null
  try {
    const said = JSON.parse(Buffer.from(payload, 'base64url').toString())
    if (typeof said.email !== 'string' || typeof said.until !== 'number' || said.until <= Date.now()) return null
    return { email: said.email, via: VIAS.includes(said.via) ? said.via : 'inbox' }
  } catch {
    return null
  }
}

/** The address that is signed in, or null. */
export const signedIn = (request: Request): string | null => sessionOf(request)?.email ?? null

/** A mark made with the server's secret, for anything else that has to be shown to be the server's own (a personal link). */
export const markOf = (what: string): string => sign(what)

// An address that is proved, and nobody logged in yet (Dom, 1 Dec: every address is proved by its inbox before
// a number is asked, and a first log-in is finished by the number). A right code from an inbox, or a personal
// link opened, for an account that has no number (or for an address with no account yet) gives no session: it
// gives this, a cookie that says which address this browser has just proved, how, and until when, fifteen
// minutes on, signed as a session is. It is good for two things and nothing else: texting six digits to a
// number for that address (api/text.ts) and proving them (api/verify.ts), which is what makes the session.
// Nothing is shown or handed over for it, and it is not a session: `sessionOf` does not read it, and a
// session's mark is not this one's (it is made over `proved:` and the payload).
const PROVED = 'shrug_proved'
const PROVED_FOR = 15 * 60
const BYS = ['inbox', 'link'] as const
export type ProvedBy = (typeof BYS)[number]

export function provedCookie(email: string, by: ProvedBy = 'inbox'): string {
  const payload = Buffer.from(JSON.stringify({ email, by, until: Date.now() + PROVED_FOR * 1000 })).toString('base64url')
  return cookie(PROVED, `${payload}.${sign(`proved:${payload}`)}`, PROVED_FOR)
}

export const noProvedCookie = () => cookie(PROVED, '', 0)

/** The address this browser has proved and not yet finished logging in with, and how it was proved; or null. */
export function provedOf(request: Request): { email: string; by: ProvedBy } | null {
  const [payload, mark] = (cookiesOf(request)[PROVED] ?? '').split('.')
  if (!payload || !mark) return null
  const good = Buffer.from(sign(`proved:${payload}`))
  const given = Buffer.from(mark)
  if (good.length !== given.length || !timingSafeEqual(good, given)) return null
  try {
    const said = JSON.parse(Buffer.from(payload, 'base64url').toString())
    if (typeof said.email !== 'string' || typeof said.until !== 'number' || said.until <= Date.now()) return null
    return { email: said.email, by: BYS.includes(said.by) ? said.by : 'inbox' }
  } catch {
    return null
  }
}

// A visitor's payment. Nobody is signed in, so the browser that began it is given a cookie that says which
// payment is its own: only that browser is answered when the payment is made into an order, and only it is
// signed in to the account the payment makes.
const PAY = 'shrug_pay'

export const payCookie = (payment: string) => cookie(PAY, `${payment}.${sign(`pay:${payment}`)}`, 2 * 3600)
export const noPayCookie = () => cookie(PAY, '', 0)

/** Whether this browser is the one that began a payment. */
export function beganPayment(request: Request, payment: string): boolean {
  const [id, mark] = (cookiesOf(request)[PAY] ?? '').split('.')
  if (!id || !mark || id !== payment) return false
  const good = Buffer.from(sign(`pay:${payment}`))
  const given = Buffer.from(mark)
  return good.length === given.length && timingSafeEqual(good, given)
}
