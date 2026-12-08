import { env } from './env.js'
import type { Mail } from './emails/layout.js'
import { codeEmail } from './emails/write.js'

// Every email the store sends goes through Resend, from here. What each one says is in emails/write.ts, how
// they are all set out is in emails/layout.ts, and when each is sent is in emails/send.ts. The sign-in code
// is the one the store cannot do without, and is sent from here as it always was.

/** Hands one email to Resend, and says whether Resend took it.
 *   key      a name for this one email (an order's, a member's): handed the same name again within a day,
 *            Resend sends nothing more, so that an order made by the page and by Stripe at once is told of once
 *   headers  anything the email carries besides: the way a mail program stops such emails
 *   wait     how long to wait for Resend, in milliseconds, before giving up */
export const deliver = async (to: string, mail: Mail, more: { key?: string; headers?: Record<string, string>; wait?: number } = {}): Promise<boolean> => (await hand(to, mail, more)).ok

const hand = (to: string, mail: Mail, more: { key?: string; headers?: Record<string, string>; wait?: number } = {}) =>
  fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.resend}`, 'Content-Type': 'application/json', ...(more.key ? { 'Idempotency-Key': more.key } : {}) },
    body: JSON.stringify({ from: env.mailFrom, to: [to], subject: mail.subject, text: mail.text, html: mail.html, ...(more.headers ? { headers: more.headers } : {}) }),
    ...(more.wait ? { signal: AbortSignal.timeout(more.wait) } : {}),
  })

/** How a sign-in code went: Resend took it; Resend would not have that address (its 422: it is not an address it
 * can send to); or Resend would not send at all, which is the store's trouble and not the address's (the sender's
 * domain is not verified, so that Resend sends to nobody but its account's own address; the key; Resend itself).
 * The two are said differently (src/os/Account.tsx, SAID): told to check a good address, someone checks it for
 * nothing (Dom, 8 Dec, of a teammate's address refused for the domain: "Is this a bug?"). */
export type Went = 'sent' | 'address' | 'refused'

/** The sign-in code: six digits, to the address that asked. */
export const sendCode = async (to: string, code: string): Promise<Went> => {
  const res = await hand(to, codeEmail({ code }))
  if (res.ok) return 'sent'
  console.error('mail', 'code', res.status, (await res.text().catch(() => '')).replace(/[^\s@<>"]+@[^\s@<>"]+/g, '<address>').slice(0, 300))
  return res.status === 422 ? 'address' : 'refused'
}
