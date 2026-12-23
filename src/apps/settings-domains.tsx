import { ChevronRight, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { DOMAIN_MADE, MOST_DOMAIN_NOTE, domainIn, isAddressListed, listedIn, type EditableDomain } from '../../store/shared/domains'
import { colorOfChair } from '../../store/shared/colors'
import { DOMAIN_ROLE, pieceOf, pieces, type Product } from '../../store/shared/rules'
import { coloursIn, impliedName, MOST_PICKS, MOST_VIEW_NAME, NO_VIEW, tailor, wordsIn, type ViewOf } from '../../store/shared/views'
import { WALLPAPER_COMPANIES } from '../data/company-wallpapers'
import { ACCOUNT_DEMO } from '../os/account'
import { APPS } from '../os/apps'
import { addDomain, domainProblem, domains, loadDomains, saveDomain, viewProblem, type DomainChange, type DomainOutcome } from '../os/domains'
import { shop, wantShop } from '../os/shop'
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
//
// And its VIEW of the stores (Dom, 9 Dec: "Can you build the capability for specific views in the VIP app to work
// for the whitelisted domains? Loosely there should be some logic to include chairs that match the brand colours,
// artwork that's relevant to the team/members/company, and the same for books both ours and external"; and 23 Dec,
// once .VIP had stopped showing products, of whether that order should be the stores': "Apply in stores"): under
// the form's first box, "Shown First" ("First in .VIP" until then). Three things are typed: the company's name (read from the domain where
// it is left empty), its brand colours as hex, and keywords. Under them is what that puts first for its people,
// as the store's one rule works it out from what the store holds now (store/shared/views.ts, `tailor`): each
// thing with why it is there (its brand colour, a word found, or picked). "Add Product…" picks one by hand, which
// then comes before the rest; an x takes a picked one out again. It is saved with the rest of the form, to the
// same row (Company, Brand colours, Keywords, Shown first).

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

const BLANK = { domain: '', role: DOMAIN_ROLE, note: '', active: true, company: '', colours: '', words: '', picks: [] as string[] }
type Draft = typeof BLANK
/** A whitelisted domain as its form holds it: its view's colours and words each as the one line they are typed on. */
const draftOf = (stored: EditableDomain): Draft => {
  const view = stored.view ?? NO_VIEW
  return { domain: stored.domain, role: stored.role, note: stored.note, active: stored.active, company: view.name, colours: view.colours.join(', '), words: view.words.join(', '), picks: view.picks }
}
/** The view a form holds, read: what cannot be read of it (a colour half typed) is left out until it can. */
const viewIn = (draft: Draft): ViewOf => ({ name: draft.company.replace(/\s+/g, ' ').trim(), colours: coloursIn(draft.colours) ?? [], words: wordsIn(draft.words) ?? [], picks: draft.picks })
const KIND_SAID: Partial<Record<Product['kind'], string>> = { Chair: 'Chair', Art: 'Art', Book: 'Book' }
/** A product as a row names it: a chair by its colour, a piece of art once, by the piece. */
const namedAs = (product: Product) => (product.kind === 'Chair' ? product.name.replace(/^workspace\s*,?\s*/i, '').trim() || product.name : pieceOf(product))

/** One domain, or one address: what it is, what its people are made, a note, and whether it is on. */
export function DomainPane({ open, back }: { open: DomainOpen; back: () => void }) {
  const fresh = open.whitelist === 'new'
  const list = useStore(domains, (s) => s.list)
  const owner = useStore(domains, (s) => s.owner)
  const status = useStore(domains, (s) => s.status)
  const stored = fresh ? null : (list.find((each) => each.id === open.whitelist) ?? null)
  const [draft, setDraft] = useState<Draft>(stored ? draftOf(stored) : BLANK)
  // (what was saved, here or in Airtable, is what the form shows from then on)
  useEffect(() => {
    if (stored) setDraft(draftOf(stored))
  }, [stored])
  // (what the store holds, for what the view puts first: the catalogue as whoever is editing is shown it)
  useEffect(() => wantShop(), [])
  const products = useStore(shop, (s) => (s.status === 'ready' ? s.products : null))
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

  const was = stored ? draftOf(stored) : BLANK
  const view = viewIn(draft)
  const viewWas = viewIn(was)
  const viewChanged = { company: view.name !== viewWas.name, colours: (coloursIn(draft.colours)?.join() ?? draft.colours.trim()) !== viewWas.colours.join(), words: (wordsIn(draft.words)?.join() ?? draft.words.trim()) !== viewWas.words.join(), picks: view.picks.join() !== viewWas.picks.join() }
  const changed = { domain: (listedIn(draft.domain) ?? draft.domain.trim()) !== was.domain, role: draft.role !== was.role, note: draft.note.trim() !== was.note, active: draft.active !== was.active, ...viewChanged }
  const changes = Object.values(changed).filter(Boolean).length
  const viewTouched = Object.values(viewChanged).some(Boolean)
  /** What is wrong with the view as it is typed: a colour that is not one, a keyword that is too long. */
  const viewWrong = viewTouched ? viewProblem({ colours: draft.colours, words: draft.words }) : null
  const coloursWrong = !!viewWrong && !coloursIn(draft.colours)
  /** What is wrong with the domain as it is typed: said once something is typed, and never of one left as it was. */
  const problem = draft.domain.trim() && (fresh || changed.domain) ? domainProblem(draft.domain, list, stored?.id) : null
  const ready = owner && !saving && !problem && !viewWrong && !!listedIn(draft.domain) && (fresh || changes > 0)
  const edit = (change: Partial<typeof draft>) => (setDraft((now) => ({ ...now, ...change })), setSaid(null))
  const save = async () => {
    if (!ready) return
    setSaving(true)
    setSaid(null)
    let outcome: DomainOutcome
    if (fresh) outcome = await addDomain(draft.domain, { role: draft.role, note: draft.note.trim(), ...(viewTouched ? { view } : {}) })
    else {
      // (a view is saved whole: what of it was not changed is sent as it was)
      const change: DomainChange = { ...(changed.domain ? { domain: draft.domain } : {}), ...(changed.role ? { role: draft.role } : {}), ...(changed.note ? { note: draft.note.trim() } : {}), ...(changed.active ? { active: draft.active } : {}), ...(viewTouched ? { view } : {}) }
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
  const wallpaper = WALLPAPER_COMPANIES.find((each) => each.domains.includes(domainIn((listedIn(draft.domain) ?? '').split('@').pop()) ?? ''))
  const locked = !owner || saving
  // What the view puts first, of what the store holds now: by the store's own rule, as its people will be shown it
  const listed = listedIn(draft.domain) ?? ''
  const first = products && listed ? tailor(products, listed, view) : null
  const firstThings = first ? [...first.chairs, ...first.art, ...first.books].flatMap((id) => products!.find((product) => product.id === id) ?? []) : []
  /** Whether a thing is there because it was picked by hand (a piece of art, in any of the ways it is made). */
  const pickedAs = (product: Product) => draft.picks.find((id) => id === product.id || (product.kind === 'Art' && pieceOf(products?.find((other) => other.id === id) ?? { kind: 'Other', name: '' }).toLowerCase() === pieceOf(product).toLowerCase()))
  /** What can still be picked: every chair, piece and book that is not picked already, in the store's order. */
  const pickable = products ? [...products.filter((product) => product.kind === 'Chair'), ...pieces(products.filter((product) => product.kind === 'Art')), ...products.filter((product) => product.kind === 'Book')].filter((product) => !pickedAs(product)) : []
  const company = view.name || impliedName(listed)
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
      {wallpaper && (
        <p className="sets-note" data-sets-domain-wallpaper>
          Their desktop starts on the {wallpaper.name} wallpaper.
        </p>
      )}
      <header className="sets-items__head sets-view__head">
        <h3 id={`${label}-view`} className="sets-sub">
          Shown First
        </h3>
      </header>
      <div className="sets-box" data-sets-view>
        <div className="sets-row sets-field sets-field--typed">
          <span id={`${label}-company`} className="sets-field__name">
            Company
          </span>
          <span className="sets-field__control">
            <input className="sets-input" type="text" aria-labelledby={`${label}-company`} data-sets-field="company" value={draft.company} maxLength={MOST_VIEW_NAME} placeholder={impliedName(listed) || 'Its name'} disabled={locked} autoComplete="off" onChange={(e) => edit({ company: e.target.value })} />
          </span>
        </div>
        <div className="sets-row sets-field sets-field--typed">
          <span id={`${label}-colours`} className="sets-field__name">
            Brand Colours
          </span>
          <span className="sets-field__control">
            <input className="sets-input" type="text" aria-labelledby={`${label}-colours`} data-sets-field="colours" value={draft.colours} placeholder="#000000, #ffffff" disabled={locked} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => edit({ colours: e.target.value })} />
            {view.colours.length > 0 && (
              <span className="sets-view__dots" data-sets-view-colours aria-hidden>
                {view.colours.map((colour) => (
                  <i key={colour} style={{ background: colour }} />
                ))}
              </span>
            )}
            {coloursWrong && (
              <span className="sets-field__under" data-problem>
                {viewWrong}
              </span>
            )}
          </span>
        </div>
        <div className="sets-row sets-field sets-field--typed">
          <span id={`${label}-words`} className="sets-field__name">
            Keywords
          </span>
          <span className="sets-field__control">
            <input className="sets-input" type="text" aria-labelledby={`${label}-words`} data-sets-field="words" value={draft.words} placeholder="People, products, themes" disabled={locked} autoComplete="off" onChange={(e) => edit({ words: e.target.value })} />
            {viewWrong && !coloursWrong && (
              <span className="sets-field__under" data-problem>
                {viewWrong}
              </span>
            )}
          </span>
        </div>
      </div>
      <div className="sets-box sets-view__first" role="list" aria-label={company ? `Shown first for ${company}` : 'Shown first'} data-sets-view-first>
        {firstThings.map((product) => {
          const pick = pickedAs(product)
          const colour = product.kind === 'Chair' ? colorOfChair(product) : null
          return (
            <div key={product.id} className="sets-row sets-item" role="listitem" data-sets-first={product.id} data-kind={product.kind} data-picked={pick ? '' : undefined}>
              {colour && <i className="sets-view__dot" style={{ background: colour }} aria-hidden />}
              <span className="sets-item__words">
                <span className="sets-item__title">{namedAs(product)}</span>
              </span>
              <span className="sets-item__says" data-sets-first-why>
                {KIND_SAID[product.kind] ?? product.kind} · {pick ? 'Picked' : product.kind === 'Chair' ? 'Brand colour' : 'Relevant'}
              </span>
              {pick && (
                <button type="button" className="sets-move sets-item__x" aria-label={`Remove “${namedAs(product)}”`} data-sets-first-x disabled={locked} onClick={() => edit({ picks: draft.picks.filter((id) => id !== pick) })}>
                  <X size={13} strokeWidth={2.4} aria-hidden />
                </button>
              )}
            </div>
          )
        })}
        {!firstThings.length && (
          <div className="sets-row">
            <span className="sets-row__name" data-sets-view-none>
              {products ? 'Nothing yet.' : 'Reading the store…'}
            </span>
          </div>
        )}
        <div className="sets-row sets-foot">
          <span className="sets-pop sets-view__add">
            <span className="sets-pop__says" aria-hidden>
              Add Product…
            </span>
            <select aria-label="Add a product to show first" data-sets-view-add value="" disabled={locked || !pickable.length || draft.picks.length >= MOST_PICKS} onChange={(e) => e.target.value && edit({ picks: [...draft.picks, e.target.value] })}>
              <option value="">Add Product…</option>
              {(['Chair', 'Art', 'Book'] as const).map((kind) => (
                <optgroup key={kind} label={kind === 'Chair' ? 'Chairs' : kind === 'Art' ? 'Art' : 'Books'}>
                  {pickable
                    .filter((product) => product.kind === kind)
                    .map((product) => (
                      <option key={product.id} value={product.id}>
                        {namedAs(product)}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </span>
        </div>
      </div>
      <p className="sets-note" data-sets-view-note>
        {one ? 'This person sees' : 'Its people see'} these first in WS, Own and Read: chairs nearest the brand colours, and art and books that mention the company or a keyword.
      </p>
      <div className="sets-prod__foot">
        <span className="sets-prod__said" data-sets-domain-said={said ? (said.bad ? 'bad' : 'ok') : undefined} role={said?.bad ? 'alert' : 'status'}>
          {said?.words ?? (!owner ? 'Only an Owner can change the whitelist.' : !fresh && changes ? (changes === 1 ? '1 change not saved' : `${changes} changes not saved`) : '')}
        </span>
        {!fresh && (
          <button type="button" className="sets-btn" data-sets-domain-discard disabled={locked || !changes} onClick={() => (setDraft(was), setSaid(null))}>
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
