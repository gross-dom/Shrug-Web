import { SAMPLE_DOMAINS } from '../../store/shared/sample'
import { domainRoleOf, type EditableDomain } from '../../store/shared/domains'

// The demo's own whitelist, as Settings changes it (src/os/domains.ts). The demo has no server and no Airtable:
// what is changed or added there is kept in this browser, over the sample domains the demo is built with
// (store/shared/sample.ts), and it is what the demo places an address by (src/os/account.ts, `byDomain`).
//
// It is a file of its own, and asks nothing of the account, so that the account can read it.

export interface DomainEdits {
  /** What was changed of a domain the demo is built with, by its id. */
  changed: Record<string, Partial<Omit<EditableDomain, 'id'>>>
  /** The ones added here. */
  made: EditableDomain[]
}

const KEPT = 'shrug:domains-demo.v1'
const NONE: DomainEdits = { changed: {}, made: [] }

export function readDomainEdits(): DomainEdits {
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEPT) ?? 'null') as DomainEdits | null
    return kept && typeof kept === 'object' && kept.changed && typeof kept.changed === 'object' && Array.isArray(kept.made) ? kept : NONE
  } catch {
    return NONE
  }
}

export function writeDomainEdits(next: DomainEdits) {
  try {
    window.localStorage.setItem(KEPT, JSON.stringify(next))
  } catch {
    // No storage: the change lasts as long as the page does not
  }
}

/** The domains the demo is built with, as Settings shows them. */
const built = (): EditableDomain[] => SAMPLE_DOMAINS.map((listed) => ({ id: `demo-${listed.domain}`, domain: listed.domain, role: domainRoleOf(listed.role), active: true, note: '' }))

/** The demo's whitelist as it stands: the sample domains, each as it was last saved, and the ones added here, by name. */
export function demoDomains(edits: DomainEdits = readDomainEdits()): EditableDomain[] {
  return [...built().map((each) => (edits.changed[each.id] ? { ...each, ...edits.changed[each.id] } : each)), ...edits.made].sort((a, b) => a.domain.localeCompare(b.domain))
}

/** Whether a domain is one the demo is built with (and not one added here). */
export const isBuiltDomain = (id: string): boolean => built().some((each) => each.id === id)
