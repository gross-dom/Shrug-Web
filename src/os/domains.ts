import { isAddressListed, isPublicMail, listedIn, sameDomain, type EditableDomain } from '../../store/shared/domains'
import { SAID_OF } from '../../store/shared/noted'
import { DOMAIN_ROLE, hidden } from '../../store/shared/rules'
import { coloursIn, wordsIn, type ViewOf } from '../../store/shared/views'
import { ACCOUNT_DEMO, account, isOwner } from './account'
import { demoDomains, isBuiltDomain, readDomainEdits, writeDomainEdits } from './demo-domains'
import { addNoted, noteHere, type KeptBack } from './noted'
import { savedNow } from './published'
import { retailor } from './shop'
import { createStore } from './store'

// The whitelist's domains, as Settings adds and changes them (src/apps/settings-domains.tsx, in .VIP's pane;
// Dom, 8 Dec: "This is where changes to whitelisted domains/specific views should be made … This should link
// to Airtable."). On the real site they are the rows of Airtable's Domains, read through the server's door for
// them (store/api/domains.ts) as the pane opens, and a change is sent there at once: like a product, a
// domain's home is Airtable, where somebody may change it too, so it is not one of the changes the window
// keeps until Save. What is listed is a domain, or one whole address (Dom, 9 Dec: "Change to Domain or Email
// … add functionality for specific email addresses").
//
// In the demo there is no server: the domains are the demo's own samples, and what is changed or added is kept
// in this browser (os/demo-domains.ts), which is what the demo places an address by.

export interface Domains {
  list: EditableDomain[]
  /** Whether whoever is looking may change them: an Owner may, an Editor reads. */
  owner: boolean
  status: 'idle' | 'loading' | 'ready' | 'down'
}
export const domains = createStore<Domains>({ list: [], owner: false, status: 'idle' })

export type DomainOutcome = { ok: true; domain: EditableDomain } | { ok: false; said: string; id?: string }
export type DomainChange = Partial<Pick<EditableDomain, 'domain' | 'role' | 'active' | 'note' | 'view'>>

const SAID: Record<string, string> = {
  forbidden: 'You are not signed in as one of the team.',
  owner: 'Only an Owner can change the whitelist.',
  gone: 'This could not be read from Airtable. It may have been deleted there.',
  domain: 'Write a domain as it follows the @, like ramp.com, or a whole email address.',
  public: 'That is a public email provider: anyone can have an address there.',
  taken: 'That is on the list already.',
  role: 'Choose Investor or Founder.',
  note: 'That note is too long.',
  company: 'That name is too long.',
  colours: 'Write each colour as a hex code, like #ff302c. Six at most.',
  words: 'That is too many keywords, or one of them is too long.',
  picks: 'One of those products is no longer in the store.',
  view: 'That could not be read.',
  server: 'Airtable did not answer. Try again in a moment.',
}
const NOT_SAVED = 'That didn’t save. Try again.'
const no = (said: string, id?: string): DomainOutcome => ({ ok: false, said, ...(id ? { id } : {}) })

/** A domain saved or made: put in its place in the list, which is kept by name. */
function keep(domain: EditableDomain): DomainOutcome {
  domains.set((s) => ({ ...s, list: [...s.list.filter((each) => each.id !== domain.id), domain].sort((a, b) => a.domain.localeCompare(b.domain)) }))
  // (in the demo the whitelist is this browser's, and what .VIP puts first follows it at once)
  if (ACCOUNT_DEMO) retailor()
  return { ok: true, domain }
}

/** What is wrong with a view as it is typed, in words; or nothing. */
export function viewProblem(typed: { colours: string; words: string }): string | null {
  if (!coloursIn(typed.colours)) return SAID.colours!
  if (!wordsIn(typed.words)) return SAID.words!
  return null
}

/** What is wrong with a domain (or an address) as typed, in words; or nothing. `but` is the row being changed.
 * A mailbox anyone can have an address at cannot be listed whole; one address at one can. */
export function domainProblem(typed: string, list: readonly EditableDomain[], but = ''): string | null {
  const domain = listedIn(typed)
  if (!domain) return SAID.domain!
  if (!isAddressListed(domain) && isPublicMail(domain)) return SAID.public!
  return list.some((each) => each.id !== but && sameDomain(each.domain, domain)) ? SAID.taken! : null
}

// ---- The real site

async function ask(method: 'GET' | 'POST', body?: unknown): Promise<{ status: number; answer: Record<string, unknown> } | null> {
  try {
    const res = await fetch('/api/domains', { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin', cache: 'no-store' })
    const answer: unknown = await res.json().catch(() => null)
    return { status: res.status, answer: answer && typeof answer === 'object' ? (answer as Record<string, unknown>) : {} }
  } catch {
    return null
  }
}
const isDomain = (value: unknown): value is EditableDomain => !!value && typeof value === 'object' && typeof (value as EditableDomain).id === 'string' && typeof (value as EditableDomain).domain === 'string'

async function sent(body: Record<string, unknown>): Promise<DomainOutcome> {
  const got = await ask('POST', body)
  if (!got) return no(NOT_SAVED)
  if (got.status === 200 && isDomain(got.answer.domain)) {
    // (kept, in Airtable: Settings says how long until it is everyone's, published.ts; and .VIP, where it is
    // being looked at as one of that domain's people, is asked again once it is)
    savedNow()
    window.setTimeout(retailor, 31_000)
    addNoted(got.answer.noted)
    return keep(got.answer.domain)
  }
  return no(SAID[String(got.answer.error ?? '')] ?? NOT_SAVED, typeof got.answer.id === 'string' ? got.answer.id : undefined)
}

// ---- The demo

/** How History names what is listed: a domain as it is, an address never whole (shared/rules.ts, `hidden`). */
const nameOf = (listed: string) => (isAddressListed(listed) ? hidden(listed) : listed)

/** History's line of a change to one that was there, in the demo: what of it was changed. */
function saidOf(was: EditableDomain, now: EditableDomain): string | null {
  const name = nameOf(was.domain)
  const parts = [
    ...(now.domain !== was.domain ? [isAddressListed(now.domain) || isAddressListed(was.domain) ? { name: 'Domain or Email' } : { name: 'Domain or Email', was: was.domain, now: now.domain }] : []),
    ...(now.role !== was.role ? [{ name: 'Role', was: was.role, now: now.role }] : []),
    ...(now.note !== was.note ? [{ name: 'Note' }] : []),
    ...(JSON.stringify(now.view ?? null) !== JSON.stringify(was.view ?? null) ? [{ name: 'What .VIP puts first' }] : []),
  ]
  if (now.active !== was.active && !parts.length) return now.active ? SAID_OF.on(name) : SAID_OF.off(name)
  if (now.active !== was.active) parts.push({ name: 'Whitelisted', was: was.active ? 'on' : 'off', now: now.active ? 'on' : 'off' })
  return parts.length ? SAID_OF.changed(name, parts) : null
}

/** The demo's Put Back (os/history.ts): each as it was. It answers with what it wrote over; or null where none of
 * them is here any more. */
export function putBackHere(back: KeptBack): KeptBack | null {
  const edits = readDomainEdits()
  const stands = demoDomains(edits)
  const over: KeptBack = { table: 'domains', rows: [], owner: true }
  for (const { id, was } of back.rows) {
    const now = stands.find((each) => each.id === id)
    const had = was as EditableDomain | null
    if (!now || !had || had.id !== id) continue
    over.rows.push({ id, was: now })
    const { id: _, ...fields } = had
    if (isBuiltDomain(id)) edits.changed = { ...edits.changed, [id]: { ...fields, view: had.view } }
    else edits.made = edits.made.map((each) => (each.id === id ? had : each))
  }
  if (!over.rows.length) return null
  writeDomainEdits(edits)
  domains.set((s) => (s.status === 'idle' ? s : { ...s, list: demoDomains() }))
  retailor()
  return over
}

// ---- Asked of either

/** Reads the whitelist's domains, and whether whoever is looking may change them. */
export async function loadDomains(): Promise<void> {
  domains.set((s) => ({ ...s, status: s.status === 'ready' ? 'ready' : 'loading' }))
  if (ACCOUNT_DEMO) return domains.set(() => ({ list: demoDomains(), owner: isOwner(account.get()), status: 'ready' }))
  const got = await ask('GET')
  const list = got?.status === 200 && Array.isArray(got.answer.domains) ? got.answer.domains.filter(isDomain) : null
  if (!list) return domains.set((s) => ({ ...s, status: s.status === 'ready' ? 'ready' : 'down' }))
  domains.set(() => ({ list, owner: got!.answer.owner === true, status: 'ready' }))
}

/** A domain, or one address, added to the whitelist, on. */
export async function addDomain(typed: string, more: { role?: string; note?: string; view?: ViewOf } = {}): Promise<DomainOutcome> {
  if (!ACCOUNT_DEMO) return sent({ op: 'add', domain: typed, ...more })
  if (!isOwner(account.get())) return no(SAID.owner!)
  const problem = domainProblem(typed, demoDomains())
  if (problem) return no(problem)
  const domain: EditableDomain = { id: `made-${Date.now().toString(36)}`, domain: listedIn(typed)!, role: more.role ?? DOMAIN_ROLE, active: true, note: more.note ?? '', ...(more.view ? { view: more.view } : {}) }
  const edits = readDomainEdits()
  writeDomainEdits({ ...edits, made: [...edits.made, domain] })
  noteHere('myvip', SAID_OF.added(nameOf(domain.domain)))
  return keep(domain)
}

/** A domain's name, what its people are made, whether it is on, or its note. */
export async function saveDomain(id: string, change: DomainChange): Promise<DomainOutcome> {
  if (!ACCOUNT_DEMO) return sent({ op: 'update', id, ...change })
  if (!isOwner(account.get())) return no(SAID.owner!)
  const had = demoDomains().find((each) => each.id === id)
  if (!had) return no(SAID.gone!)
  if (change.domain !== undefined) {
    const problem = domainProblem(change.domain, demoDomains(), id)
    if (problem) return no(problem)
    change = { ...change, domain: listedIn(change.domain)! }
  }
  const edits = readDomainEdits()
  writeDomainEdits(isBuiltDomain(id) ? { ...edits, changed: { ...edits.changed, [id]: { ...edits.changed[id], ...change } } } : { ...edits, made: edits.made.map((each) => (each.id === id ? { ...each, ...change } : each)) })
  const now = { ...had, ...change }
  const line = saidOf(had, now)
  // (with it as it was, so that History can put it back: the whitelist is an Owner's, and so is putting it back)
  if (line) noteHere('myvip', line, { table: 'domains', rows: [{ id, was: had }], owner: true })
  return keep(now)
}
