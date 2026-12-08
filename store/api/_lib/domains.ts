import { change, F, lately, list, str, T, type Row } from './airtable.js'
import { listed } from './members.js'
import { listedByDomain, STANDARD_TIER, type ListedDomain, type Member } from '../../shared/rules.js'

// Whole domains on Shrug's list (Dom, 1 Dec: "We do want the ability to whitelist entire email handles
// (...@ramp.com)"), as Shrug keeps them in Airtable: the table Domains. A row is a domain (ramp.com) and the
// Role its addresses are given (Investor or Founder; Investor where none is said). What being at one means is
// the pages' own rule (shared/rules.ts, `listedByDomain`); this is only where the domains are, and what the
// server does with an account at one. A row may have one whole address where a domain's has the domain (Dom,
// 9 Dec): it lists that one person, by the same rule.
//
// The table is read when an address has to be placed (someone new signing in, or an account that is not on
// the list proving its inbox), and kept for a moment once read (_lib/airtable.ts, `lately`): a domain that
// Shrug adds or switches off is so within half a minute.

/** The domains listed now: every row of Domains that is ticked Active and has a Domain. */
export async function domainsNow(): Promise<ListedDomain[]> {
  return (
    (await lately(T.domains))
      .filter((row) => row.fields[F.domain.active] === true)
      // (Role is one choice; read as one whether Airtable gives it as a word or as a list of one)
      .map((row) => ({ domain: str(row.fields[F.domain.domain]).trim(), role: str(row.fields[F.domain.role]) || list(row.fields[F.domain.role])[0] || '' }))
      .filter((listed) => listed.domain)
  )
}

/** What an address is on the list as, for its domain alone: the Role, and no fund. Null for any other
 * address (and for one at a part of a listed domain, which is not at it). */
export const byDomain = async (email: string): Promise<Pick<Member, 'roles' | 'funds'> | null> => listedByDomain(email, await domainsNow())

/** An account that has just proved its address is its own (a code to its inbox), where it is not on the list
 * and its domain is: it is on the list from now, with the domain's Role. This is the account that was made
 * before its domain was listed, or before its address was proved (by paying as a visitor), and it is what the
 * demo does with one (src/os/account.ts, `verify`). It keeps its points, its number and its name; its card is
 * no longer the standard one (a Tier that is empty is the silver card: `stockOf`). An account that gets in by
 * a text is left as it is: a number is not an address proved. */
export async function listIfDomain(row: Row): Promise<Row> {
  if (listed(row)) return row
  const as = await byDomain(str(row.fields[F.member.email]))
  if (!as) return row
  const standard = str(row.fields[F.member.tier]).toLowerCase() === STANDARD_TIER
  return change(T.members, row.id, { [F.member.role]: as.roles, ...(standard ? { [F.member.tier]: null } : {}) })
}
