import { change, F, lately, list, str, T, type Row } from './airtable.js'
import { listed } from './members.js'
import { listedAt, listedByDomain, STANDARD_TIER, type ListedDomain, type Member, type Product } from '../../shared/rules.js'
import { coloursIn, tailor, viewOf, wordsIn, type Tailored, type ViewOf } from '../../shared/views.js'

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

/** A row's view of .VIP (shared/views.ts), as its columns have it: Company, Brand colours and Keywords are lines
 * of text, with commas between the colours and between the words, and Shown first is a link to Products. A
 * colour that is not one is passed over, as a word that is too long is: what somebody typed into Airtable never
 * stops the rest of the row from being read. */
export const viewOfRow = (row: Row): ViewOf =>
  viewOf({
    name: str(row.fields[F.domain.company]),
    colours: str(row.fields[F.domain.colours]).split(/[\s,;]+/).filter(Boolean),
    words: str(row.fields[F.domain.words]).split(/[,;\n]+/),
    picks: list(row.fields[F.domain.picks]),
  })

/** A view as its row keeps it: the fields to write. An empty line, and no links, where it says nothing. */
export const rowOfView = (view: Partial<ViewOf>): Record<string, unknown> => ({
  ...(view.name !== undefined ? { [F.domain.company]: view.name } : {}),
  ...(view.colours !== undefined ? { [F.domain.colours]: (coloursIn(view.colours) ?? []).join(', ') } : {}),
  ...(view.words !== undefined ? { [F.domain.words]: (wordsIn(view.words) ?? []).join(', ') } : {}),
  ...(view.picks !== undefined ? { [F.domain.picks]: view.picks } : {}),
})

/** What .VIP puts first for an address (Dom, 9 Dec: "specific views in the VIP app … for the whitelisted
 * domains"): by the row the address goes by, its own before its domain's, of the rows that are on, and of the
 * shelves whoever is asking is being sent. Null for an address that is on no row, and where the row's view puts
 * nothing first. It says which things come first, and nothing else of the row: not its words, not its colours. */
export async function tailoredFor(email: string, products: readonly Product[]): Promise<Tailored | null> {
  const rows = (await lately(T.domains)).filter((row) => row.fields[F.domain.active] === true && str(row.fields[F.domain.domain]).trim())
  const at = listedAt(
    email,
    rows.map((row) => ({ domain: str(row.fields[F.domain.domain]).trim(), row })),
  )
  return at ? tailor(products, at.domain, viewOfRow(at.row)) : null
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
