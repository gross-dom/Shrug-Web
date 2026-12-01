import { F, str } from './_lib/airtable.js'
import { checkCode } from './_lib/codes.js'
import { byDomain, listIfDomain } from './_lib/domains.js'
import { json, read, text } from './_lib/http.js'
import { sendWelcome } from './_lib/emails/send.js'
import { answerFor, confirm, firstTime, phoneOn, rowByPhone, rowFor, rowOf, wayIn, welcome } from './_lib/members.js'
import { sessionCookie } from './_lib/session.js'
import { checkText } from './_lib/texts.js'
import { trouble } from './_lib/who.js'
import { phoneOf, type Via } from '../shared/rules.js'

/** How long a number waits once its guesses are used up, in seconds: as long as a texted code lasts. */
const TEXT_LOCKED_FOR = 10 * 60

// The last step: the six digits come back, and a right code signs them in.
//
// Someone new sends their number with it, and the code is the one texted there. That makes their account: a
// row in Members with no Role, a few points to begin with, and the number (a standard user). A number
// belongs to one account, so someone whose number already has one is signed in to that one instead, and no
// second account is made, whatever address they typed.
//
// Someone with a row is checked the way their row says (see wayIn): against the text sent to the number on
// file, or against the code sent to their inbox. A right inbox code confirms their email, which is what lets
// someone on the list add a number and use it from then on.
//
// Someone new at a domain Shrug has listed (Airtable, Domains) is neither: their code is the one emailed to
// them, and a right one makes their account, on the list. And an account that is not on the list, whose
// domain is, is put on it when it proves its inbox (it was made before the domain was listed, or by paying
// as a visitor): the address is theirs. Signing in by a text leaves an account as it is.
export async function POST(request: Request) {
  try {
    const body = await read(request)
    const email = text(body.email, 254).toLowerCase()
    const code = text(body.code, 12).replace(/\D/g, '')
    if (!email || code.length !== 6) return json({ error: 'wrong' }, { status: 400 })
    let row = await rowOf(email)
    let via: Via = 'text'
    let existing = false
    // (an address nobody has yet, at a domain Shrug has listed: api/start.ts sent six digits to its inbox)
    const atDomain = row ? null : await byDomain(email)
    if (!row && atDomain) {
      // The right code proves the address, and that makes their account: a row in Members on the list, with
      // the Role its domain gives and no fund, its email confirmed. A number is asked for after, as of anyone
      // on the list. It is their sign-up, so they are welcomed by email, once. No number makes this account:
      // whatever was sent with the code, it is the inbox's code that is checked
      const checked = await checkCode(email, code)
      if ('error' in checked) return json(checked, { status: 400 })
      const made = await rowFor(email, { role: atDomain.roles[0] })
      // (a row made for it in that moment by something else, a payment as a visitor, is put on the list as
      // any account that proves an address at a listed domain is)
      row = made.made ? made.row : await listIfDomain(made.row)
      via = 'inbox'
      if (made.made) await sendWelcome(row)
    } else if (!row) {
      const phone = phoneOf(body.phone)
      if (!phone) return json({ error: 'expired' }, { status: 400 })
      const checked = await checkText(phone, code)
      if ('error' in checked) return json(checked.error === 'locked' ? { ...checked, retryIn: TEXT_LOCKED_FOR } : checked, { status: 400 })
      const theirs = await rowByPhone(phone)
      // A number on the row of someone on the list who has not confirmed their email does not count yet
      if (theirs && wayIn(theirs) !== 'text') return json({ error: 'taken' }, { status: 409 })
      existing = !!theirs
      row = theirs ?? (await welcome(email, { phone }))
      // Someone new is welcomed by email as well (Dom, 1 Dec: "Welcome to Shrug.VIP post sign-up"). Their
      // account is made whether or not it goes
      if (!theirs) await sendWelcome(row)
    } else if (body.by !== 'inbox' && wayIn(row) === 'text') {
      const checked = await checkText(phoneOn(row)!, code)
      if ('error' in checked) return json(checked.error === 'locked' ? { ...checked, retryIn: TEXT_LOCKED_FOR } : checked, { status: 400 })
    } else {
      const checked = await checkCode(email, code)
      if ('error' in checked) return json(checked, { status: 400 })
      // (someone on the list, in for the first time: this is their sign-up, and they are welcomed too)
      const first = firstTime(row)
      row = await confirm(row)
      // (an account that is not on the list, at a domain that is: its address is proved now, and it is on the
      // list from here. It was welcomed when it was made, and is not again. _lib/domains.ts)
      row = await listIfDomain(row)
      via = 'inbox'
      if (first) await sendWelcome(row)
    }
    const headers = { 'Set-Cookie': sessionCookie(str(row.fields[F.member.email]).trim().toLowerCase(), via) }
    return json({ ...(await answerFor(row, via)), existing }, { headers })
  } catch (error) {
    return trouble('verify', error)
  }
}
