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
export async function deliver(to: string, mail: Mail, more: { key?: string; headers?: Record<string, string>; wait?: number } = {}): Promise<boolean> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.resend}`, 'Content-Type': 'application/json', ...(more.key ? { 'Idempotency-Key': more.key } : {}) },
    body: JSON.stringify({ from: env.mailFrom, to: [to], subject: mail.subject, text: mail.text, html: mail.html, ...(more.headers ? { headers: more.headers } : {}) }),
    ...(more.wait ? { signal: AbortSignal.timeout(more.wait) } : {}),
  })
  return res.ok
}

/** The sign-in code: six digits, to the address that asked. */
export const sendCode = (to: string, code: string): Promise<boolean> => deliver(to, codeEmail({ code }))
