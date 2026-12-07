import { ChevronRight, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type DragEvent } from 'react'
import { ANYONE, DOC_GROUPS, docNameIn, docSeenBy, type EditableDoc } from '../../store/shared/documents'
import { PUBLIC } from '../../store/shared/rules'
import { ACCOUNT_DEMO } from '../os/account'
import { APPS } from '../os/apps'
import { addDocument, documents, hideDocument, loadDocuments, replaceFile, saveDocument, type Outcome } from '../os/documents'
import { useStore } from '../os/store'
import { isPdf } from '../os/upload'
import { asking } from './settings-items'

// Updates in Settings: its documents, and who is shown each (Dom, 8 Dec: "there is an uploader inside updates
// with the files + their visibility. People in Airtable should have the following roles. They may have multiple
// roles, so build it in the simplest way possible … The file type is likely to be a document, such as a PDF.").
//
// The box, in Updates' pane, is the documents, a row each, and a button that takes a PDF from the computer (or
// several; or they are dropped on the box). A PDF added is a document at once, named after its file and shown
// to nobody, and its form opens for whoever added it to say who it is for. The form is its name, its file, where
// it is filed, and a switch for each role: a person is shown a document that is ticked for any role they hold
// (Members → Roles in Airtable). What is saved is saved to Airtable, where the documents are (os/documents.ts).

export type DocumentOpen = { document: string; said?: string }

const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((each) => b.includes(each))

/** Updates' documents, a row each, and the way to add one. */
export function DocumentsBox({ open }: { open: (to: DocumentOpen) => void }) {
  const { list, status } = useStore(documents, (s) => s)
  const head = useId()
  const chooser = useRef<HTMLInputElement>(null)
  /** PDFs on their way: how many of how many are through, how far along the one being sent is, and what could not be added. */
  const [adding, setAdding] = useState<{ done: number; of: number; part: number | null; added: number; said: string[] } | null>(null)
  const [dropping, setDropping] = useState(false)
  const busy = !!adding && adding.done < adding.of
  useEffect(() => void loadDocuments(), [])

  const add = async (files: File[]) => {
    if (!files.length || busy) return
    const said: string[] = []
    let added = 0
    let last: EditableDoc | null = null
    setAdding({ done: 0, of: files.length, part: null, added, said })
    for (const [n, file] of files.entries()) {
      const outcome = await addDocument(file, { progress: (part) => setAdding((now) => (now ? { ...now, part } : now)) })
      if (outcome.ok) (added++, (last = outcome.document))
      else said.push(`${file.name}: ${outcome.said}`)
      setAdding({ done: n + 1, of: files.length, part: null, added, said: [...said] })
    }
    // (one added, and nothing to say of it: its form opens, to say who it is for)
    if (files.length === 1 && last) (setAdding(null), open({ document: last.id, said: 'Added. Choose who sees it, then Save.' }))
  }
  const hide = (doc: EditableDoc) =>
    asking.set({
      title: `Remove “${doc.name}” from Updates?`,
      words: 'Nobody is shown it from now on. It stays in Airtable, hidden, and can be shown again here.',
      go: 'Remove',
      then: () => void hideDocument(doc.id, true),
    })
  const onDrop = (e: DragEvent) => {
    const files = [...e.dataTransfer.files].filter(isPdf)
    if (!files.length) return
    e.preventDefault()
    setDropping(false)
    void add(files)
  }

  return (
    <section
      className="sets-items"
      data-sets-documents
      data-dropping={dropping || undefined}
      aria-labelledby={head}
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes('Files')) return
        e.preventDefault()
        setDropping(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setDropping(false)}
      onDrop={onDrop}
    >
      <header className="sets-items__head">
        <h3 id={head} className="sets-sub">
          Documents
        </h3>
        <span className="sets-items__count" data-sets-count aria-live="polite">
          {status === 'ready' ? list.length : ''}
        </span>
      </header>
      <div className="sets-box" role="list" aria-labelledby={head}>
        {list.map((doc) => (
          <div key={doc.id} className="sets-row sets-item" role="listitem" data-sets-document={doc.id} data-hidden={doc.hidden || undefined}>
            <button type="button" className="sets-row__open sets-item__open" aria-label={`${doc.name}: edit`} onClick={() => open({ document: doc.id })}>
              <span className="sets-item__words">
                <span className="sets-item__title">{doc.name}</span>
                <span className="sets-item__line" data-sets-seen-by>
                  {docSeenBy(doc.visibleTo)}
                </span>
              </span>
            </button>
            {!doc.file && <span className="sets-item__says">No file</span>}
            {doc.hidden ? (
              <>
                <span className="sets-item__says">Hidden</span>
                <button type="button" className="sets-btn" data-sets-document-show onClick={() => void hideDocument(doc.id, false)}>
                  Show
                </button>
              </>
            ) : (
              <button type="button" className="sets-move sets-item__x" aria-label={`Remove “${doc.name}”`} data-sets-x onClick={() => hide(doc)}>
                <X size={14} strokeWidth={2.2} aria-hidden />
              </button>
            )}
          </div>
        ))}
        {status !== 'ready' && (
          <div className="sets-row">
            <span className="sets-row__name" data-sets-documents-status={status}>
              {status === 'down' ? 'Airtable did not answer.' : 'Reading the documents…'}
            </span>
            {status === 'down' && (
              <button type="button" className="sets-btn" onClick={() => void loadDocuments()}>
                Try Again
              </button>
            )}
          </div>
        )}
        {status === 'ready' && !list.length && (
          <div className="sets-row">
            <span className="sets-row__name">No documents yet.</span>
          </div>
        )}
        <div className="sets-row sets-foot">
          <input ref={chooser} type="file" accept="application/pdf,.pdf" multiple hidden tabIndex={-1} aria-hidden data-sets-file="document" onChange={(e) => (void add([...(e.target.files ?? [])]), (e.target.value = ''))} />
          <button type="button" className="sets-btn" data-sets-add-document disabled={busy || status !== 'ready'} onClick={() => chooser.current?.click()}>
            Add PDF…
          </button>
        </div>
      </div>
      {adding && (
        <div className="sets-items__adding" role="status" data-sets-adding>
          <span className="sets-items__adding-says">
            {busy ? `Uploading ${adding.done + 1} of ${adding.of}…` : adding.added ? `${adding.added === 1 ? '1 document' : `${adding.added} documents`} added. Open each to choose who sees it.` : 'Nothing was added.'}
          </span>
          {busy && <progress className="sets-field__progress" max={1} value={adding.part ?? undefined} aria-hidden />}
          {adding.said.map((line) => (
            <span key={line} className="sets-field__under" data-problem>
              {line}
            </span>
          ))}
          {!busy && (
            <button type="button" className="sets-btn sets-items__ok" onClick={() => setAdding(null)}>
              OK
            </button>
          )}
        </div>
      )}
      <p className="sets-note">A new document is shown to nobody until you choose who sees it. Who holds each role is set in Airtable (Members → Roles).</p>
    </section>
  )
}

/** One document: its name, its file, where it is filed, and who is shown it. */
export function DocumentPane({ open, back }: { open: DocumentOpen; back: () => void }) {
  const stored = useStore(documents, (s) => s.list.find((doc) => doc.id === open.document) ?? null)
  const roles = useStore(documents, (s) => s.roles)
  const status = useStore(documents, (s) => s.status)
  const [draft, setDraft] = useState({ name: stored?.name ?? '', group: stored?.group ?? DOC_GROUPS[0]!, visibleTo: stored?.visibleTo ?? [] })
  // (what was saved, here or in Airtable, is what the form shows from then on)
  useEffect(() => {
    if (stored) setDraft({ name: stored.name, group: stored.group, visibleTo: stored.visibleTo })
  }, [stored])
  const [said, setSaid] = useState<{ words: string; bad?: boolean } | null>(open.said ? { words: open.said } : null)
  const [saving, setSaving] = useState(false)
  const [sending, setSending] = useState<number | null | false>(false)
  const chooser = useRef<HTMLInputElement>(null)
  const label = useId()
  // (opened on its own, by a reload: the documents are read)
  useEffect(() => {
    if (status === 'idle') void loadDocuments()
  }, [status])
  // (it is gone: the list no longer has it)
  useEffect(() => {
    if (status === 'ready' && !stored) back()
  }, [status, stored, back])
  /** The names it is ticked for that are not roles: what it was ticked for before there were roles ("Shrug 1 LPs"). */
  const older = useMemo(() => (stored?.visibleTo ?? []).filter((name) => name !== PUBLIC && !roles.includes(name)), [stored, roles])
  if (!stored) return null

  const changed = { name: draft.name.trim() !== stored.name, group: draft.group !== stored.group, visibleTo: !same(draft.visibleTo, stored.visibleTo) }
  const changes = Object.values(changed).filter(Boolean).length
  const named = docNameIn(draft.name)
  const say = (outcome: Outcome, words: string) => setSaid(outcome.ok ? { words } : { words: outcome.said, bad: true })
  const save = async () => {
    if (!changes || !named) return
    setSaving(true)
    setSaid(null)
    const outcome = await saveDocument(stored.id, { ...(changed.name ? { name: named } : {}), ...(changed.group ? { group: draft.group } : {}), ...(changed.visibleTo ? { visibleTo: draft.visibleTo } : {}) })
    setSaving(false)
    say(outcome, draft.visibleTo.length ? 'Saved' : 'Saved. Nobody is shown it yet.')
  }
  const replace = async (file: File | undefined) => {
    if (!file) return
    setSending(null)
    setSaid(null)
    const outcome = await replaceFile(stored.id, file, { progress: (part) => setSending(part) })
    setSending(false)
    say(outcome, 'The new file is in place.')
  }
  /** A change to the form: what was last said is put away, so that what is not saved is what it says. */
  const edit = (change: Partial<typeof draft>) => (setDraft((now) => ({ ...now, ...change })), setSaid(null))
  /** (kept in the order the switches are in, whatever order they were switched on in) */
  const tick = (name: string, on: boolean) => {
    const now = on ? [...draft.visibleTo.filter((each) => each !== name), name] : draft.visibleTo.filter((each) => each !== name)
    const order = [...roles, ...older, PUBLIC]
    edit({ visibleTo: [...order.filter((each) => now.includes(each)), ...now.filter((each) => !order.includes(each))] })
  }
  const busy = saving || sending !== false
  const title = draft.name.trim() || 'Untitled'
  const row = (name: string, says: string, under?: string) => (
    <div key={name} className="sets-row sets-field">
      <span className="sets-row__name">
        {says}
        {under && <span className="sets-field__under">{under}</span>}
      </span>
      <button type="button" className="sets-switch" role="switch" aria-checked={draft.visibleTo.includes(name)} aria-label={says} data-sets-role={name} disabled={busy} onClick={() => tick(name, !draft.visibleTo.includes(name))}>
        <span className="sets-switch__knob" aria-hidden />
      </button>
    </div>
  )
  return (
    <section className="sets-pane" data-sets-pane="document" data-sets-editing={stored.id} aria-labelledby="sets-document">
      <button type="button" className="sets-back" onClick={back}>
        <ChevronRight size={14} strokeWidth={2.4} aria-hidden style={{ transform: 'scaleX(-1)' }} />
        {APPS.updates.name}
      </button>
      <h2 id="sets-document" className="sets-h">
        {title}
      </h2>
      <div className="sets-box">
        <div className="sets-row sets-field sets-field--typed">
          <span id={`${label}-name`} className="sets-field__name">
            Name
          </span>
          <span className="sets-field__control">
            <input className="sets-input" type="text" aria-labelledby={`${label}-name`} data-sets-field="name" value={draft.name} disabled={busy} autoComplete="off" onChange={(e) => edit({ name: e.target.value })} />
            {!named && (
              <span className="sets-field__under" data-problem>
                A document needs a name.
              </span>
            )}
          </span>
        </div>
        <div className="sets-row sets-field sets-field--typed">
          <span className="sets-field__name">File</span>
          <span className="sets-field__control">
            <span className="sets-field__line">
              <span className="sets-field__said" data-sets-document-file>
                {stored.file || 'No file yet'}
              </span>
              <input ref={chooser} type="file" accept="application/pdf,.pdf" hidden tabIndex={-1} aria-hidden data-sets-file="replace" onChange={(e) => (void replace(e.target.files?.[0]), (e.target.value = ''))} />
              <button type="button" className="sets-btn" data-sets-choose="file" disabled={busy} onClick={() => chooser.current?.click()}>
                {sending !== false ? 'Uploading…' : stored.file ? 'Replace…' : 'Choose PDF…'}
              </button>
            </span>
            {sending !== false && <progress className="sets-field__progress" max={1} value={sending ?? undefined} aria-hidden />}
          </span>
        </div>
        <div className="sets-row sets-field">
          <span id={`${label}-group`} className="sets-row__name">
            Filed under
          </span>
          <span className="sets-pop">
            <span className="sets-pop__says" aria-hidden>
              {draft.group}
            </span>
            <svg className="sets-pop__arrows" viewBox="0 0 8 12" width="8" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M1.5 4.2 4 1.7l2.5 2.5M1.5 7.8 4 10.3l2.5-2.5" />
            </svg>
            <select aria-labelledby={`${label}-group`} data-sets-field="group" value={draft.group} disabled={busy} onChange={(e) => edit({ group: e.target.value })}>
              {[...DOC_GROUPS, ...(DOC_GROUPS.includes(draft.group) ? [] : [draft.group])].map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </span>
        </div>
      </div>
      <h3 className="sets-sub sets-prod__sub">Who sees it</h3>
      <div className="sets-box" data-sets-roles>
        {roles.map((role) => row(role, role))}
        {older.map((name) => row(name, name, 'From before roles.'))}
        {row(PUBLIC, ANYONE, 'Anyone at all, logged in or not.')}
      </div>
      <p className="sets-note">Shown to whoever holds any role that is on.</p>
      <div className="sets-prod__foot">
        <span className="sets-prod__said" data-sets-document-said={said ? (said.bad ? 'bad' : 'ok') : undefined} role={said?.bad ? 'alert' : 'status'}>
          {said?.words ?? (changes ? (changes === 1 ? '1 change not saved' : `${changes} changes not saved`) : '')}
        </span>
        <button
          type="button"
          className={`sets-btn${stored.hidden ? '' : ' sets-btn--away'}`}
          data-sets-document-hide={stored.hidden ? 'show' : 'hide'}
          disabled={busy}
          onClick={() =>
            stored.hidden
              ? void (async () => (setSaving(true), say(await hideDocument(stored.id, false), 'Shown again'), setSaving(false)))()
              : asking.set({
                  title: `Remove “${title}” from Updates?`,
                  words: 'Nobody is shown it from now on. It stays in Airtable, hidden, and can be shown again here.',
                  go: 'Remove',
                  then: () => void (async () => (setSaving(true), say(await hideDocument(stored.id, true), 'Hidden. It stays in Airtable.'), setSaving(false)))(),
                })
          }
        >
          {stored.hidden ? 'Show in Updates' : 'Remove…'}
        </button>
        <button type="button" className="sets-btn" data-sets-document-discard disabled={busy || !changes} onClick={() => (setDraft({ name: stored.name, group: stored.group, visibleTo: stored.visibleTo }), setSaid(null))}>
          Discard
        </button>
        <button type="button" className="sets-btn sets-btn--go" data-sets-document-save disabled={busy || !changes || !named} onClick={() => void save()}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      {ACCOUNT_DEMO && <p className="sets-note">This is the demo: what you save is kept in this browser, and goes nowhere else.</p>}
    </section>
  )
}
