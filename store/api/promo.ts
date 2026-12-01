import { json, read } from './_lib/http.js'
import { promoEntered } from './_lib/promos.js'
import { sessionOf } from './_lib/session.js'
import { trouble } from './_lib/who.js'

// "Enter code or referral email", at checkout (Dom, 1 Dec): what was typed, read. The answer is what it is
// and what it takes off (a code of Shrug's, or the email address of whoever sent them where Shrug keeps that
// address as one: Airtable, Codes), so that the page can show the sums at that price; or why it is not taken:
//   promo   it is not one Shrug keeps (or is switched off, or takes nothing off), code and address alike
//   own     it is the address of whoever is signed in: nobody is their own referral
// A visitor may ask too (they can buy without an account). Their own address is not known here: the page
// refuses it as they type it for their receipt, and api/pay.ts refuses it again.
//
// This only says what a code is worth now. Nothing is kept, and nothing here is taken on trust later: the
// store reads what was entered again when the order is placed (api/order.ts, api/pay.ts) and when its
// payment arrives (_lib/orders.ts).
export async function POST(request: Request) {
  try {
    const body = await read(request)
    const taken = await promoEntered(body.promo, sessionOf(request)?.email ?? '')
    if (!taken) return json({ error: 'promo' }, { status: 400 })
    if ('error' in taken) return json(taken, { status: 400 })
    return json({ ok: true, promo: taken.promo })
  } catch (error) {
    return trouble('promo', error)
  }
}
