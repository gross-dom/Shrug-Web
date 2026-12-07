import { change, F, str, T, type Row } from './_lib/airtable.js'
import { blockedAddress } from './_lib/blocked.js'
import { checkCode } from './_lib/codes.js'
import { accessOf, deskOf, entering, seen } from './_lib/dataroom.js'
import { byDomain, listIfDomain } from './_lib/domains.js'
import { env } from './_lib/env.js'
import { json, read, text } from './_lib/http.js'
import { sendWelcome } from './_lib/emails/send.js'
import { answerFor, confirm, displayNameOf, firstTime, phoneOn, rowByPhone, rowFor, rowOf, sameAddress, wayIn } from './_lib/members.js'
import { noProvedCookie, provedCookie, provedOf, sessionCookie } from './_lib/session.js'
import { checkText } from './_lib/texts.js'
import { refused, trouble } from './_lib/who.js'
import { phoneOf, type Via } from '../shared/rules.js'

/** How long a number waits once its guesses are used up, in seconds: as long as a texted code lasts. */
const TEXT_LOCKED_FOR = 10 * 60

/** Signed in: the session's cookie, and the cookie of an address proved and waiting (if there was one) taken away. */
const signedIn = async (row: Row, via: Via, made = false) => {
  const headers = new Headers({ 'Set-Cookie': sessionCookie(str(row.fields[F.member.email]).trim().toLowerCase(), via) })
  headers.append('Set-Cookie', noProvedCookie())
  return json({ ...(await answerFor(row, via)), made }, { headers })
}

// The six digits come back. There are three things they can be, and the first two sign someone in.
//
// 1. The text to the number on file, for an account that has one (see wayIn). A right code signs them in.
//
// 2. The code to an inbox (api/start.ts sends it to every address that has no number on file, and to anyone
//    who asks for it with `by: 'inbox'`). A right code proves the address. What that does depends on the
//    account, and it is only now, to whoever read that inbox, that anything is said of it:
//      it has a number    they are signed in (their number is lost or has changed, and they may now give
//                         another: api/phone.ts), and `Email confirmed` is noted
//      it has no number,  nobody is signed in (Dom, 1 Dec: "I was still considered logged in even though my
//      or there is no     phone number was registered with another account"). The answer is `step: 'phone'`
//      account yet        and a cookie that says this browser has proved this address, good for fifteen
//                         minutes and only for the next two steps (_lib/session.ts, `provedCookie`). Nothing
//                         is written to Members: no row is made, and none is changed.
//
// 3. The text to a number given for an address that has been proved so (api/text.ts): `phone` comes with the
//    code, and the cookie with the request. This finishes a first log-in (`finish`, below).
export async function POST(request: Request) {
  try {
    const body = await read(request)
    const email = text(body.email, 254).toLowerCase()
    const code = text(body.code, 12).replace(/\D/g, '')
    if (!email || code.length !== 6) return json({ error: 'wrong' }, { status: 400 })
    // (blocked since the code was sent, or asking here without having asked for one: no code is read for them,
    // right or wrong, and nobody is signed in. _lib/blocked.ts)
    if (await blockedAddress(email)) return refused()
    if (env.dataroom) return await intoDataroom(email, code)
    const phone = phoneOf(body.phone)
    if (phone) return await finish(request, email, phone, code)
    let row = await rowOf(email)
    if (row && body.by !== 'inbox' && wayIn(row) === 'text') {
      const checked = await checkText(phoneOn(row)!, code)
      if ('error' in checked) return json(checked.error === 'locked' ? { ...checked, retryIn: TEXT_LOCKED_FOR } : checked, { status: 400 })
      return await signedIn(row, 'text')
    }
    const checked = await checkCode(email, code)
    if ('error' in checked) return json(checked, { status: 400 })
    if (!row || !phoneOn(row)) return json({ ok: true, step: 'phone' }, { headers: { 'Set-Cookie': provedCookie(email) } })
    // (someone on the list, in for the first time, whose row had a number before Shrug listed it: this is
    // their sign-up, and they are welcomed)
    const first = firstTime(row)
    row = await confirm(row)
    // (an account that is not on the list, at a domain that is: its address is proved now, and it is on the
    // list from here. It was welcomed when it was made, and is not again. _lib/domains.ts)
    row = await listIfDomain(row)
    if (first) await sendWelcome(row)
    return await signedIn(row, 'inbox')
  } catch (error) {
    return trouble('verify', error)
  }
}

// The dataroom (_lib/dataroom.ts; Dom, 7 Dec). The six digits are the ones emailed (api/start.ts sends no
// others there). Right, they prove the address, and only then is the list read:
//   on the list and invited,   they are logged in. Their account is found, or made now (a standard member, its
//   or one of Shrug's team     email confirmed, with the name the team gave the invitation where they have none
//                              of their own): the dataroom asks for no number (Dom: "We don't need the phone
//                              number, we can ask for the name"). Nobody is welcomed by email for it.
//   anyone else                nobody is logged in. The answer is `step: 'request'` (or 'requested', where they
//                              have asked already and are waiting), and the cookie that says this browser has
//                              proved this address, which is what api/dataroom.ts takes a request for access by.
// So what the list holds is said only to whoever read that inbox, and a request comes only from an address
// that is its sender's.
async function intoDataroom(email: string, code: string) {
  const checked = await checkCode(email, code)
  if ('error' in checked) return json(checked, { status: 400 })
  const who = await entering(email)
  if (!who.may) return json({ ok: true, step: who.person && accessOf(who.person) === 'Requested' ? 'requested' : 'request' }, { headers: { 'Set-Cookie': provedCookie(email) } })
  const called = who.person ? str(who.person.fields[F.dataroom.name]).trim() : ''
  let row = who.member
  let made = false
  if (!row) ({ row, made } = await rowFor(email, { proved: true, ...(called ? { name: called } : {}) }))
  if (!made) {
    row = await change(T.members, row.id, { [F.member.confirmed]: new Date().toISOString(), ...(called && !displayNameOf(row) ? { [F.member.displayName]: called } : {}) })
  }
  await seen(who.person)
  const headers = new Headers({ 'Set-Cookie': sessionCookie(str(row.fields[F.member.email]).trim().toLowerCase(), 'inbox') })
  headers.append('Set-Cookie', noProvedCookie())
  return json({ ...(await answerFor(row, 'inbox')), made, dataroom: deskOf(who.person) }, { headers })
}

// A first log-in is finished by the number (Dom, 1 Dec). The address was proved by its inbox, or by its
// personal link (api/link.ts), in this browser and in the last fifteen minutes: without that cookie, or with
// one for another address, nothing here is done and nothing is said of the address or of the number (`proof`).
//
// The six digits are the ones texted to the number (api/text.ts). Right, and the number is nobody else's:
//   an address nobody had    its account is made, with the number on it and its email confirmed: a standard
//                            member, or, at a domain Shrug has listed (Airtable, Domains), on the list with
//                            the Role its domain gives and no fund. It is their sign-up, and they are welcomed
//                            by email, once (Dom, 1 Dec: "Welcome to Shrug.VIP post sign-up")
//   an account with no       it is given the number, and its email is noted as confirmed. Someone on the
//   number, which was        list, in for the first time, is welcomed then. An account that is not on the
//   waiting for one          list, at a domain that is (made by paying as a visitor), is put on it: its
//                            address is proved (_lib/domains.ts)
// and then they are signed in. The session says it began with a text: the number is what finished it.
//
// One number, one account. A number that is on another account is refused, in those words (`taken`), once its
// six digits are right and not before, so that nobody can ask here whose number is whose; nobody is signed
// in, no row is made or changed, and the address stays proved, to be given a different number. (Until 1 Dec
// a new address that proved a number another account had was signed in to that account.)
async function finish(request: Request, email: string, phone: string, code: string) {
  const proved = provedOf(request)
  if (!proved || proved.email !== email) return json({ error: 'proof' }, { status: 401 })
  const checked = await checkText(phone, code)
  if ('error' in checked) return json(checked.error === 'locked' ? { ...checked, retryIn: TEXT_LOCKED_FOR } : checked, { status: 400 })
  const theirs = await rowByPhone(phone)
  if (theirs && !sameAddress(str(theirs.fields[F.member.email]), email)) return json({ error: 'taken' }, { status: 409 })
  let row = await rowOf(email)
  let made = false
  if (!row) {
    const atDomain = await byDomain(email)
    // (asked twice at once, or made in that moment by a payment as a visitor: one row, and it is gone on with below)
    ;({ row, made } = await rowFor(email, { phone, proved: true, ...(atDomain ? { role: atDomain.roles[0] } : {}) }))
  }
  if (made) {
    await sendWelcome(row)
    return await signedIn(row, 'text', true)
  }
  // (it was given a number while this one was being proved, from another browser: that number is its way in)
  const had = phoneOn(row)
  if (had && had !== phone) return json({ error: 'start' }, { status: 409 })
  const first = firstTime(row)
  row = await change(T.members, row.id, { [F.member.phone]: phone, [F.member.confirmed]: new Date().toISOString() })
  row = await listIfDomain(row)
  if (first) await sendWelcome(row)
  return await signedIn(row, 'text')
}
