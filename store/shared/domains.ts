import { DOMAIN_ROLES, roleOfDomain } from './rules.js'
import type { ViewOf } from './views.js'

// The whitelist's domains as Settings edits them (Dom, 8 Dec, of .VIP's pane: "This is where changes to
// whitelisted domains/specific views should be made. AKA what @foundersfund.com domains and @ramp.com domains
// are made. This should link to Airtable.").
//
// A whitelisted domain is a row of Airtable's Domains, as it always was: the domain (ramp.com), what its
// people are made (Investor or Founder), whether it is on, and a note for Shrug's own use. What being at one
// means is the rule's (rules.ts, `listedByDomain`): anyone who proves an address at a domain that is on is on
// Shrug's list from then, with the Role its row says. Settings reads the rows and writes to them, and keeps
// nothing of its own.
//
// One address can be whitelisted as a whole domain can (Dom, 9 Dec: "Change to Domain or Email … add functionality
// for specific email addresses"): its row has the whole address where a domain's has the domain (sam@ramp.com,
// in the same column), and it lists that one person, with the Role its row says. Where an address and its
// domain are both listed, the address's own row is the one it goes by (rules.ts, `listingOf`).

/** A whitelisted domain as Settings shows it. */
export interface EditableDomain {
  id: string
  /** A domain as it follows the @, in small letters (ramp.com); or one whole address (sam@ramp.com). */
  domain: string
  /** What its people are made (or, for an address, that one person): Investor, or Founder. */
  role: string
  /** On: its people are whitelisted. Off, the row stays in Airtable and lists nobody. */
  active: boolean
  note: string
  /** What .VIP puts first for its people (shared/views.ts): the company's name, its brand colours, words about
   * it, and the products picked by hand. Left out, it has none. */
  view?: ViewOf
}

/** What a domain's people can be made (rules.ts, DOMAIN_ROLES). */
export const DOMAIN_MADE: readonly string[] = DOMAIN_ROLES

export const MOST_DOMAIN = 100
export const MOST_DOMAIN_NOTE = 300

const bare = (typed: string) => typed.trim().toLowerCase().replace(/^@/, '')

/** A domain as typed ("@Ramp.com", "ramp.com"), in small letters and without its @; or null where it is not one. */
export const domainIn = (typed: unknown): string | null => {
  const domain = typeof typed === 'string' ? bare(typed) : ''
  return domain.length <= MOST_DOMAIN && /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(domain) ? domain : null
}

/** The most an address's name, before its @, can be. */
const MOST_NAME = 64

/** One whole address as typed ("Sam@Ramp.com"), in small letters; or null where it is not one. Its part after
 * the @ is a domain as `domainIn` reads one. */
export const addressIn = (typed: unknown): string | null => {
  const [name, domain, more] = typeof typed === 'string' ? typed.trim().toLowerCase().split('@') : []
  const at = more === undefined && name && name.length <= MOST_NAME && !/\s/.test(name) ? domainIn(domain) : null
  return at ? `${name}@${at}` : null
}

/** What can be whitelisted, as typed: one whole address, or a domain; or null where it is neither. */
export const listedIn = (typed: unknown): string | null => addressIn(typed) ?? domainIn(typed)

/** Whether what is listed is one address (and not a whole domain). */
export const isAddressListed = (listed: string): boolean => bare(listed).includes('@')

/** Whether two are the same domain (or the same address), however each is written. */
export const sameDomain = (a: string, b: string): boolean => bare(a) === bare(b)

/** The mailboxes anyone can have an address at: listing one would whitelist whoever asked for an account
 * there, so none of them can be listed. One address at one can be: it is one person's, and is proved by a
 * code sent to it like any other. */
export const PUBLIC_MAIL: readonly string[] = ['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'yahoo.com', 'ymail.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me', 'protonmail.com', 'pm.me', 'gmx.com', 'mail.com', 'hey.com', 'fastmail.com', 'zoho.com', 'yandex.com', 'qq.com', '163.com']
export const isPublicMail = (domain: string): boolean => PUBLIC_MAIL.includes(bare(domain))

/** What a domain's people are made, as chosen; or null where it is neither. */
export const domainRoleIn = (typed: unknown): string | null => (typeof typed === 'string' && DOMAIN_ROLES.includes(typed) ? typed : null)

/** A note as typed, on one line; or null where it is not text, or too long. */
export const domainNoteIn = (typed: unknown): string | null => {
  if (typeof typed !== 'string') return null
  const note = typed.replace(/\s+/g, ' ').trim()
  return note.length <= MOST_DOMAIN_NOTE ? note : null
}

/** A row's Role as Settings shows it: the one it says, or Investor where it says none (as the rule reads it). */
export const domainRoleOf = (said: string | null | undefined): string => roleOfDomain(said)
