import { all, F, num, str, T } from './airtable.js'
import { codeListed, promoOf, promoTyped, type CodeListed, type Promo, type PromoRefusal } from '../../shared/rules.js'

// What is taken under "Enter code or referral email" at checkout (Dom, 1 Dec), as Shrug keeps it in Airtable
// (Dom, 2 Dec: "We will add the emails & codes in Airtable"): the table Codes. A row's Code is a code of
// Shrug's (VIP10) or an email address that works as one, and its Percent off is the share of the price it
// takes. The rule for what a code does is the pages' own (shared/rules.ts); this is only where the codes are.
//
// The table is read each time something is entered, and again when the order is placed and when its payment
// arrives, so a code that Shrug adds, changes or switches off is so at once. The page is never taken at its
// word for what a code is worth.

/** The codes there are now: every row of Codes that is ticked Active and has a Code and a Percent off above
 * 0. (Percent off is read as a number of percent: 10 is 10%.) Any other row is as if it were not there. */
export async function codesNow(): Promise<CodeListed[]> {
  return (await all(T.codes))
    .filter((row) => row.fields[F.code.active] === true)
    .map((row) => ({ code: str(row.fields[F.code.code]).trim(), percent: num(row.fields[F.code.percent]) ?? 0 }))
    .filter((listed) => listed.code && listed.percent > 0)
}

/** A code or a referral email that was entered and is one of Shrug's: what it takes off, and how it stands
 * in Codes, which is how the order keeps it (Orders → Code). */
export interface Taken {
  promo: Promo
  code: string
}

/** What was entered, read against Codes as it is now. Null where nothing was entered; a refusal where it is
 * not one of Shrug's (`promo`), or is the buyer's own address (`own`: a member's, or the one a visitor gave
 * for their receipt). */
export async function promoEntered(typed: unknown, own: string): Promise<Taken | PromoRefusal | null> {
  const said = typeof typed === 'string' ? typed.trim().slice(0, 254) : ''
  if (!said) return null
  const codes = await codesNow()
  const promo = promoOf(said, codes, own)
  if (!promo || 'error' in promo) return promo
  return { promo, code: codeListed(said, codes)!.code }
}

/** What an order keeps of what was entered (Orders → Code, and Referred by where it was an address). For one
 * that is not Shrug's any more by the time its payment arrives, it is what the payment says was entered: the
 * order is then one for Shrug to look at, and that is part of why. */
export function keptOf(taken: Taken | null, typed = ''): { code: string; referredBy: string } {
  if (taken) return { code: taken.code, referredBy: taken.promo.kind === 'referral' ? taken.promo.email : '' }
  const read = promoTyped(typed)
  return { code: typed.trim(), referredBy: read?.kind === 'referral' ? read.email : '' }
}
