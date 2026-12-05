import { blockedAddress } from './_lib/blocked.js'
import { json, read, text } from './_lib/http.js'
import { phoneOn, rowOf } from './_lib/members.js'
import { provedOf } from './_lib/session.js'
import { TEXT_AGAIN_IN, textCode } from './_lib/texts.js'
import { refused, trouble } from './_lib/who.js'
import { phoneOf } from '../shared/rules.js'

// The number that finishes a first log-in: it is texted six digits. Proving them is what logs its address in
// (api/verify.ts), and the number is how they sign in from then on.
//
// Only for an address this browser has just proved (a right code from its inbox, or its personal link: the
// cookie that says so, _lib/session.ts), and only while its account has no number. So a number typed here can
// never be put on an account that has one, nor on anybody's whose inbox the asker cannot read. Asked without
// that, it says only that the address is to be proved (`proof`), whoever's the address is.
//
// The number is texted whoever's it is: whether it is on another account is said only once its six digits
// have come back (api/verify.ts), so that this cannot be used to ask whose number is whose.
export async function POST(request: Request) {
  try {
    const body = await read(request)
    const email = text(body.email, 254).toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'email' }, { status: 400 })
    // (an address blocked since it was proved is texted nothing: _lib/blocked.ts)
    if (await blockedAddress(email)) return refused()
    const phone = phoneOf(body.phone)
    if (!phone) return json({ error: 'phone' }, { status: 400 })
    const proved = provedOf(request)
    if (!proved || proved.email !== email) return json({ error: 'proof' }, { status: 401 })
    // (an account that has a number is texted there and nowhere else: api/start.ts. It is their own account
    // they are told of, having proved its address)
    const row = await rowOf(email)
    if (row && phoneOn(row)) return json({ error: 'start' }, { status: 409 })
    const sent = await textCode(phone)
    if ('error' in sent) return json({ error: sent.error }, { status: sent.error === 'phone' ? 400 : sent.error === 'wait' ? 429 : 502 })
    return json({ ok: true, step: 'text', phone, resendIn: TEXT_AGAIN_IN })
  } catch (error) {
    return trouble('text', error)
  }
}
