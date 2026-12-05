import { F, lately, str, T } from './airtable.js'
import { isBlocked } from '../../shared/rules.js'

// The addresses and domains that may have no account, as Shrug keeps them in Airtable: the table Blocked. A
// row is an address or a whole domain (Email or domain), with why, who said so and when beside it for Shrug's
// own reading. What being blocked means is the pages' own rule (shared/rules.ts, `isBlocked`); this is only
// where the entries are.
//
// A blocked address cannot make an account or sign in, and is signed out wherever it is signed in: every way
// in asks here first (api/start.ts, api/verify.ts, api/text.ts, api/link.ts, and api/pay.ts for a visitor,
// whose payment would make an account), and so does everything that goes by a session (_lib/who.ts). They are
// told only that it did not work (`refused`, which the page says as it says anything it has no words for).
// Taking the row out of Blocked lets them in again.
//
// The table is kept for a moment once read (_lib/airtable.ts, `lately`), so a block, or its lifting, is so
// within half a minute and not at once.

/** The entries now: every row of Blocked that has one. */
export async function blockedNow(): Promise<string[]> {
  return (await lately(T.blocked)).map((row) => str(row.fields[F.blocked.entry]).trim()).filter(Boolean)
}

/** Whether an address is blocked: itself, or its whole domain. */
export const blockedAddress = async (email: string): Promise<boolean> => isBlocked(email, await blockedNow())
