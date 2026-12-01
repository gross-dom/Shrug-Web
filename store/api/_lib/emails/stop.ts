import { timingSafeEqual } from 'node:crypto'
import { env } from '../env.js'
import { markOf } from '../session.js'

// The way out of the emails that are not strictly about something a member did: the ones about points, the
// welcome, a referral used, a photo approved. Each carries a link at its foot, made for the address it was
// sent to and marked with the server's secret, so that nobody else can make one. Following it ticks Members →
// No emails (api/emails.ts), with no signing in: Airtable says of that column, "Ticked from the link in an
// email's footer". A link does not run out: an email kept for a year can still be stopped from.

const ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** What a link carries for an address: the address, and the mark that shows the server made it. */
export function stopToken(email: string): string {
  const payload = Buffer.from(email.trim().toLowerCase()).toString('base64url')
  return `${payload}.${markOf(`emails:${payload}`)}`
}

/** The link at the foot of an email sent to an address. */
export const stopLink = (email: string): string => `${env.site}/api/emails?e=${stopToken(email)}`

/** The address a link was made for; or null, for one the server did not make. */
export function stopFor(token: string | null | undefined): string | null {
  const [payload, mark] = (token ?? '').split('.')
  if (!payload || !mark) return null
  const good = Buffer.from(markOf(`emails:${payload}`))
  const given = Buffer.from(mark)
  if (good.length !== given.length || !timingSafeEqual(good, given)) return null
  const email = Buffer.from(payload, 'base64url').toString()
  return ADDRESS.test(email) ? email : null
}
