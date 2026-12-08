import { promoKey, promoTyped } from '../../store/shared/rules'
import { WHY } from '../../store/src/promo'
import { account } from './account'
import { forWhom, giveAddress, giveCode, lookAs, wellFormed } from './forwhom'
import { backend } from './shop'
import { useStore } from './store'

// "Email or Code", at the top right of .VIP's bar on the desk and the phone (Dom, 8 Dec: "Email goes into the top
// right where the card button is, and has the same functionality/design to the log in top right on the desktop. It
// becomes Email or Code"). One field takes either, and nothing here is a rule of its own:
//
// - an email address is who .VIP is viewing as, as "Viewing as" took one (os/forwhom.ts): given, by someone not
//   logged in (`giveAddress`), or looked as, by someone who is (`lookAs`). It proves nothing and logs nobody in.
//   It is asked of the store as a referral email too, as checkout's field asked it, and where the store keeps it as
//   one its share comes off the cart as a code's does;
// - anything else that could be a code is asked of the store as checkout's "Add a code or referral email" asked
//   it (store/src/promo.tsx: the same words where it is not one), and kept for the cart (`giveCode`), which takes it
//   off and sends it with the payment, where the store reads it again.

/** What became of what was typed: taken as an address or as a code, or what is wrong with it. */
export type Given = { as: 'email' | 'code' } | { said: string }

export async function giveEmailOrCode(typed: string): Promise<Given> {
  const text = typed.trim()
  if (!text) return { said: 'Enter an email address or a code.' }
  const me = account.get()
  if (wellFormed(text)) {
    if (me.status === 'member') lookAs(text, me.email)
    else giveAddress(text)
    // (a referral email the store keeps is a code too: its share comes off, and the bar still shows the address)
    const got = await backend.promo(text).catch(() => null)
    if (got && !('error' in got)) giveCode(got.promo, false)
    // (and one given before, by an address that has now been typed over, is not this one's)
    else if (forWhom.get().code?.kind === 'referral') forWhom.set((s) => ({ ...s, code: null }))
    return { as: 'email' }
  }
  const read = promoTyped(text)
  if (!read) return { said: 'That doesn’t look like an email address or a code.' }
  const got = await backend.promo(text).catch(() => ({ error: 'offline' as const }))
  if ('error' in got) return { said: WHY[got.error] ?? 'That could not be checked. Try again.' }
  giveCode(got.promo)
  return { as: 'code' }
}

/** What the bar shows for what was given: the code, where a code was given last, or the address .VIP views as.
 * Nothing, where nothing was given (someone logged in, looking as themselves, has given nothing). */
export function useGiven(): { text: string; email: string | null } | null {
  const me = useStore(account, (s) => (s.status === 'member' ? s.email : null))
  const whom = useStore(forWhom, (s) => s)
  const email = me !== null ? whom.as : whom.email
  if (whom.last === 'code' && whom.code) return { text: promoKey(whom.code), email: null }
  if (email) return { text: email, email }
  if (whom.code) return { text: promoKey(whom.code), email: null }
  return null
}
