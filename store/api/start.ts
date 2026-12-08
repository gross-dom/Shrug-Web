import { F, str } from './_lib/airtable.js'
import { blockedAddress } from './_lib/blocked.js'
import { newCode, RESEND_IN } from './_lib/codes.js'
import { ask, deskOf, entering, seen } from './_lib/dataroom.js'
import { env } from './_lib/env.js'
import { json, read, text } from './_lib/http.js'
import { sendCode } from './_lib/mail.js'
import { answerFor, onTeam, phoneOn, rowOf, wayIn } from './_lib/members.js'
import { sessionCookie } from './_lib/session.js'
import { TEXT_AGAIN_IN, textCode } from './_lib/texts.js'
import { refused, trouble } from './_lib/who.js'
import { endOf } from '../shared/rules.js'

// The first step of signing in: an email address is given, and the answer says what comes next.
//   text    six digits have been texted to the number on their row
//   inbox   six digits have been emailed to the address: to everyone else
// Every address is proved by its inbox before a number is asked of it (Dom, 1 Dec: "On non-whitelisted emails,
// we jump straight to this step. We should still verify their email to prove that they are the person that
// owns that email"). So an address nobody has, one on Shrug's list, one at a domain Shrug has listed and an
// account with no number are all answered alike, with six digits to the inbox, and nothing here reads which
// of them it is: that is api/verify.ts's to say, to whoever gives the six digits back. Nothing is made of an
// address here.
// `by: 'inbox'` asks for the email whatever the row says: for someone whose number is lost or has changed.
// (The answer does say whether an address has a number on file, and where that number ends: it has to, to ask
// the right thing next. It never says who anyone is.)
// An address Shrug has blocked, or one at a blocked domain, is sent nothing and told only that it did not work
// (_lib/blocked.ts).
//
// The test site (TEAM_NO_CODE=1, _lib/env.ts; Dom, 6 Dec: "This is a private site so don't worry about the
// verification step"). There, and nowhere the key is not set, an address that is one of Shrug's team (Members
// → Role has "Team") is logged in here and now, with no code: the answer is `step: 'in'` and who they are, as
// a right code's is (api/verify.ts). Everybody else is asked for their six digits as ever. It is to be taken
// out before the site is anyone else's to reach.
//
// The dataroom (DATAROOM=1, _lib/env.ts; Dom, 7 Dec: "We need the double authentication via the code in order
// to ensure that the right people's who the emails actually belong to are accessing"). There the list is read
// here, and the answer says which of two things an address is (Dom, 8 Dec: "We need the Log In to change to
// Requested access if the email isn't whitelisted"):
//   invited, or one of     it is emailed six digits and nothing else is done: no text, and never the test
//   Shrug's team           site's way in without a code, whatever else is set
//   anyone else            it is sent nothing. It is put on the list as a request, for the team to see
//                          (_lib/dataroom.ts, `ask`), and the answer is `step: 'requested'`
// So whether an address is invited is said here to whoever types it, and a request is taken on an address
// nobody has proved. (Until 8 Dec neither was so: every address was emailed six digits and answered alike, and
// api/verify.ts said which it was only to whoever gave them back.) Nobody is let in by it: that still takes the
// six digits from the inbox.
//
// One exception, here and on the test site alike (NO_CODE_FOR, _lib/env.ts; Dom, 8 Dec: "Just allow [one of the
// team's addresses] so that he can log in using that email (which he owns). He needs to test the product
// alongside me"). An address named there, which is also one of Shrug's team, is logged in here and now with no
// code, as the test site's team is: for the days the code's email cannot reach it. Being named is not enough by
// itself (someone invited who is named is still emailed their six digits), and nothing is marked as proved by it.
export async function POST(request: Request) {
  try {
    const body = await read(request)
    const email = text(body.email, 254).toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'email' }, { status: 400 })
    if (await blockedAddress(email)) return refused()
    // (the dataroom, _lib/dataroom.ts: six digits to the inbox of someone invited, or of the team; anyone else
    // has asked for access by this, and is told so)
    if (env.dataroom) {
      const who = await entering(email)
      if (who.may && who.member && onTeam(who.member) && env.noCodeFor(email)) {
        await seen(who.person)
        const headers = new Headers({ 'Set-Cookie': sessionCookie(str(who.member.fields[F.member.email]).trim().toLowerCase(), 'inbox') })
        return json({ ...(await answerFor(who.member, 'inbox')), ok: true, step: 'in', dataroom: deskOf(who.person) }, { headers })
      }
      if (who.may) return await toInbox(email)
      await ask(email, who.person)
      return json({ ok: true, step: 'requested' })
    }
    const row = await rowOf(email)
    if (row && onTeam(row) && (env.teamNoCode || env.noCodeFor(email))) {
      const headers = new Headers({ 'Set-Cookie': sessionCookie(str(row.fields[F.member.email]).trim().toLowerCase(), 'inbox') })
      return json({ ...(await answerFor(row, 'inbox')), ok: true, step: 'in' }, { headers })
    }
    if (row && body.by !== 'inbox' && wayIn(row) === 'text') {
      const phone = phoneOn(row)!
      const sent = await textCode(phone)
      // Too many asked for: the one already sent may still be good, so the page goes on to the six digits
      if ('error' in sent) return json({ error: sent.error === 'wait' ? 'wait' : 'text', step: 'text', to: endOf(phone) }, { status: sent.error === 'wait' ? 429 : 502 })
      return json({ ok: true, step: 'text', to: endOf(phone), resendIn: TEXT_AGAIN_IN })
    }
    return await toInbox(email)
  } catch (error) {
    return trouble('start', error)
  }
}

/** Six digits, emailed to the address. */
async function toInbox(email: string) {
  const made = await newCode(email)
  if ('wait' in made) return json({ error: 'wait', step: 'inbox', retryIn: made.wait }, { status: 429 })
  // (`mail`: that address cannot be sent to; `send`: nothing can be sent just now, whatever the address)
  const went = await sendCode(email, made.code)
  if (went !== 'sent') return json({ error: went === 'address' ? 'mail' : 'send' }, { status: 502 })
  return json({ ok: true, step: 'inbox', resendIn: RESEND_IN })
}
