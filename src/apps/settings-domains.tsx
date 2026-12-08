import { ChevronRight } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { DOMAIN_MADE, MOST_DOMAIN_NOTE, domainIn, isAddressListed, listedIn, type EditableDomain } from '../../store/shared/domains'
import { DOMAIN_ROLE } from '../../store/shared/rules'
import { WALLPAPER_COMPANIES } from '../data/company-wallpapers'
import { ACCOUNT_DEMO } from '../os/account'
import { APPS } from '../os/apps'
import { addDomain, domainProblem, domains, loadDomains, saveDomain, type DomainChange, type DomainOutcome } from '../os/domains'
import { useStore } from '../os/store'

// .VIP in Settings: the whitelist's domains (Dom, 8 Dec: "This is where changes to whitelisted domains/specific
// views should be made. AKA what @foundersfund.com domains and @ramp.com domains are made. This should link to
// Airtable.").
//
// The box, in .VIP's pane, is the domains, a row each: the domain, what its people are made, and a switch that
// takes it off the whitelist and puts it back. A row opens its form: the domain, what its people are made
// (Investor or Founder), a note, and the switch. "Add Domain…" is the same form, empty. What is saved is saved
// to Airtable (Domains), where the whitelist is kept (os/domains.ts). An Owner changes it; an Editor reads it.
//
// What is listed is a domain, or one whole address (Dom, 9 Dec, of the form: "Change to Domain or Email (and
// improve spacing below the title) + add functionality for specific email addresses"). An address's row is
// that one person: it says "Investor" where a domain's says "Investors".

/** A domain's form: the row it is for, or 'new' for one to be added. */
export type DomainOpen = { whitelist: string }

/** What a domain's people are made, as its row says it; of one address, what that person is. */
const made = (role: string, one = false) => (one ? role : `${role}s`)

/** The whitelist's domains, a row each, and the way to add one. */
export function DomainsBox({ open }: { open: (to: DomainOpen) => void }) {
  const { list, status, owner } = useStore(domains, (s) => s)
  const head = useId()
  const [busy, setBusy] = useState('')
  const [said, setSaid] = useState('')
  useEffect(() => void loadDomains(), [])
  const turn = async (domain: EditableDomain) => {
    setBusy(domain.id)
    setSaid('')
    const outcome = await saveDomain(domain.id, { active: !domain.active })
    setBusy('')
    if (!outcome.ok) setSaid(outcome.said)
  }
  return (
    <section className="sets-items" data-sets-domains aria-labelledby={head}>
      <header className="sets-items__head">
        <h3 id={head} className="sets-sub">
          Whitelisted domains and emails
        </h3>
        <span className="sets-items__count" data-sets-count aria-live="polite">
          {status === 'ready' ? list.filter((each) => each.active).length : ''}
        </span>
      </header>
      <div className="sets-box" role="list" aria-labelledby={head}>
        {list.map((domain) => (
          <div key={domain.id} className="sets-row sets-item" role="listitem" data-sets-domain={domain.domain} data-off={!domain.active || undefined}>
            <button type="button" className="sets-row__open sets-item__open" aria-label={`${domain.domain}: edit`} onClick={() => open({ whitelist: domain.id })}>
              <span className="sets-item__words">
                <span className="sets-item__title">{domain.domain}</span>
                <span className="sets-item__line" data-sets-domain-made>
                  {made(domain.role, isAddressListed(domain.domain))}
                </span>
              </span>
            </button>
            {!domain.active && <span className="sets-item__says">Off</span>}
            <button type="button" className="sets-switch" role="switch" aria-checked={domain.active} aria-label={`${domain.domain}: whitelisted`} data-sets-domain-on disabled={!owner || busy !== ''} onClick={() => void turn(domain)}>
              <span className="sets-switch__knob" aria-hidden />
            </button>
          </div>
        ))}
        {status !== 'ready' && (
          <div className="sets-row">
            <span className="sets-row__name" data-sets-domains-status={status}>
              {status === 'down' ? 'Airtable did not answer.' : 'Reading the whitelist…'}
            </span>
            {status === 'down' && (
              <button type="button" className="sets-btn" onClick={() => void loadDomains()}>
                Try Again
              </button>
            )}
          </div>
        )}
        {status === 'ready' && !list.length && (
          <div className="sets-row">
            <span className="sets-row__name">Nothing yet.</span>
          </div>
        )}
        <div className="sets-row sets-foot">
          <button type="button" className="sets-btn" data-sets-add-domain disabled={!owner || status !== 'ready'} onClick={() => open({ whitelist: 'new' })}>
            Add Domain or Email…
          </button>
        </div>
      </div>
      {said && (
        <p className="sets-note" role="alert" data-problem>
          {said}
        </p>
      )}
      <p className="sets-note" data-sets-domains-note>
        {owner || status !== 'ready' ? 'Anyone who logs in with an email that is on, or at a domain that is on, is whitelisted. Kept in Airtable (Domains).' : 'Anyone who logs in with an email that is on, or at a domain that is on, is whitelisted. Only an Owner can change these.'}
      </p>
    </section>
  )
}

const BLANK = { domain: '', role: DOMAIN_ROLE, note: '', active: true }

/** One domain, or one address: what it is, what its people are made, a note, and whether it is on. */
export function DomainPane({ open, back }: { open: DomainOpen; back: () => void }) {
  const fresh = open.whitelist === 'new'
  const list = useStore(domains, (s) => s.list)
  const owner = useStore(domains, (s) => s.owner)
  const status = useStore(domains, (s) => s.status)
  const stored = fresh ? null : (list.find((each) => each.id === open.whitelist) ?? null)
  const [draft, setDraft] = useState(stored ? { domain: stored.domain, role: stored.role, note: stored.note, active: stored.active } : BLANK)
  // (what was saved, here or in Airtable, is what the form shows from then on)
  useEffect(() => {
    if (stored) setDraft({ domain: stored.domain, role: stored.role, note: stored.note, active: stored.active })
  }, [stored])
  const [said, setSaid] = useState<{ words: string; bad?: boolean } | null>(null)
  const [saving, setSaving] = useState(false)
  const label = useId()
  // (opened on its own, by a reload: the whitelist is read)
  useEffect(() => {
    if (status === 'idle') void loadDomains()
  }, [status])
  // (it is gone: the list no longer has it)
  useEffect(() => {
    if (!fresh && status === 'ready' && !stored) back()
  }, [fresh, status, stored, back])
  if (!fresh && !stored) return null

  const was = stored ?? BLANK
  const changed = { domain: (listedIn(draft.domain) ?? draft.domain.trim()) !== was.domain, role: draft.role !== was.role, note: draft.note.trim() !== was.note, active: draft.active !== was.active }
  const changes = Object.values(changed).filter(Boolean).length
  /** What is wrong with the domain as it is typed: said once something is typed, and never of one left as it was. */
  const problem = draft.domain.trim() && (fresh || changed.domain) ? domainProblem(draft.domain, list, stored?.id) : null
  const ready = owner && !saving && !problem && !!listedIn(draft.domain) && (fresh || changes > 0)
  const edit = (change: Partial<typeof draft>) => (setDraft((now) => ({ ...now, ...change })), setSaid(null))
  const save = async () => {
    if (!ready) return
    setSaving(true)
    setSaid(null)
    let outcome: DomainOutcome
    if (fresh) outcome = await addDomain(draft.domain, { role: draft.role, note: draft.note.trim() })
    else {
      const change: DomainChange = { ...(changed.domain ? { domain: draft.domain } : {}), ...(changed.role ? { role: draft.role } : {}), ...(changed.note ? { note: draft.note.trim() } : {}), ...(changed.active ? { active: draft.active } : {}) }
      outcome = await saveDomain(stored!.id, change)
    }
    setSaving(false)
    if (!outcome.ok) return setSaid({ words: outcome.said, bad: true })
    if (fresh) return back()
    setSaid({ words: 'Saved' })
  }
  const title = fresh ? 'New Domain or Email' : listedIn(draft.domain) || stored!.domain
  /** One address, as it is typed now (and not a whole domain): the form speaks of one person. */
  const one = isAddressListed(listedIn(draft.domain) ?? '')
  const company = WALLPAPER_COMPANIES.find((each) => each.domains.includes(domainIn((listedIn(draft.domain) ?? '').split('@').pop()) ?? ''))
  const locked = !owner || saving
  return (
    <section className="sets-pane" data-sets-pane="domain" data-sets-editing={stored?.id ?? 'new'} aria-labelledby="sets-domain">
      <button type="button" className="sets-back" onClick={back}>
        <ChevronRight size={14} strokeWidth={2.4} aria-hidden style={{ transform: 'scaleX(-1)' }} />
        {APPS.myvip.name}
      </button>
      <h2 id="sets-domain" className="sets-h">
        {title}
      </h2>
      <div className="sets-box">
        <div className="sets-row sets-field sets-field--typed">
          <span id={`${label}-domain`} className="sets-field__name">
            Domain or Email
          </span>
          <span className="sets-field__control">
            <input className="sets-input" type="text" inputMode="email" aria-labelledby={`${label}-domain`} data-sets-field="domain" value={draft.domain} placeholder="ramp.com or sam@ramp.com" disabled={locked} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => edit({ domain: e.target.value })} />
            {problem && (
              <span className="sets-field__under" data-problem>
                {problem}
              </span>
            )}
          </span>
        </div>
        <div className="sets-row sets-field">
          <span id={`${label}-role`} className="sets-row__name">
            {one ? 'This person is' : 'Its people are'}
          </span>
          <span className="sets-pop">
            <span className="sets-pop__says" aria-hidden>
              {made(draft.role, one)}
            </span>
            <svg className="sets-pop__arrows" viewBox="0 0 8 12" width="8" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M1.5 4.2 4 1.7l2.5 2.5M1.5 7.8 4 10.3l2.5-2.5" />
            </svg>
            <select aria-labelledby={`${label}-role`} data-sets-field="role" value={draft.role} disabled={locked} onChange={(e) => edit({ role: e.target.value })}>
              {DOMAIN_MADE.map((role) => (
                <option key={role} value={role}>
                  {made(role, one)}
                </option>
              ))}
            </select>
          </span>
        </div>
        {!fresh && (
          <div className="sets-row sets-field">
            <span className="sets-row__name">Whitelisted</span>
            <button type="button" className="sets-switch" role="switch" aria-checked={draft.active} aria-label="Whitelisted" data-sets-field="active" disabled={locked} onClick={() => edit({ active: !draft.active })}>
              <span className="sets-switch__knob" aria-hidden />
            </button>
          </div>
        )}
        <div className="sets-row sets-field sets-field--typed">
          <span id={`${label}-note`} className="sets-field__name">
            Note
          </span>
          <span className="sets-field__control">
            <input className="sets-input" type="text" aria-labelledby={`${label}-note`} data-sets-field="note" value={draft.note} maxLength={MOST_DOMAIN_NOTE} placeholder="For the team only" disabled={locked} autoComplete="off" onChange={(e) => edit({ note: e.target.value })} />
          </span>
        </div>
      </div>
      {company && (
        <p className="sets-note" data-sets-domain-wallpaper>
          Their desktop starts on the {company.name} wallpaper.
        </p>
      )}
      <div className="sets-prod__foot">
        <span className="sets-prod__said" data-sets-domain-said={said ? (said.bad ? 'bad' : 'ok') : undefined} role={said?.bad ? 'alert' : 'status'}>
          {said?.words ?? (!owner ? 'Only an Owner can change the whitelist.' : !fresh && changes ? (changes === 1 ? '1 change not saved' : `${changes} changes not saved`) : '')}
        </span>
        {!fresh && (
          <button type="button" className="sets-btn" data-sets-domain-discard disabled={locked || !changes} onClick={() => (setDraft({ domain: was.domain, role: was.role, note: was.note, active: was.active }), setSaid(null))}>
            Discard
          </button>
        )}
        <button type="button" className="sets-btn sets-btn--go" data-sets-domain-save disabled={!ready} onClick={() => void save()}>
          {saving ? 'Saving…' : fresh ? 'Add' : 'Save'}
        </button>
      </div>
      {ACCOUNT_DEMO && <p className="sets-note">This is the demo: what you save is kept in this browser, and goes nowhere else.</p>}
    </section>
  )
}
