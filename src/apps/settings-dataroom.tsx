import { ChevronRight, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { FOLDER_UNNAMED, MOST, sizeOf, type DataroomFile, type DataroomPerson } from '../../store/shared/dataroom'
import type { Level } from '../../store/shared/events'
import { APPS } from '../os/apps'
import { addFile, addPerson, dataroom, folderFor, invitationWords, invitePerson, loadPeople, openRoomFile, removeFile, savePerson, type PersonChange, type PersonOutcome } from '../os/dataroom'
import { formatter } from '../os/dates'
import { AppIcon } from '../os/icons'
import { lookAsPerson, SETTABLE, settings, type AsPerson } from '../os/settings'
import { useStore } from '../os/store'
import { isPdf } from '../os/upload'
import { asking } from './settings-items'

// Dataroom Access in Settings (Dom, 7 Dec: "a new section on the left called 'Dataroom Access' - where we can add
// new desktop experiences that are tailored to the user (and view the desktop as them)").
//
// Two rows in the sidebar: People, everyone on the dataroom's list who is invited or switched off, with a field
// to add someone by their address; and Requests, whoever asked from the dataroom's logged-out screen and is
// waiting, each with Approve and Decline. A person opens into their own pane: their address and name, whether
// they may log in, their invitation, the apps on their desk, their folder (its name, a README and PDFs), and a
// way to look at the desk as they will have it. Every change is sent at once, to Airtable on the real site and
// to this browser in the demo (os/dataroom.ts), as the whitelist's domains are.

/** One of the section's panes: everyone, the requests, or one person. */
export type RoomOpen = { room: 'people' | 'requests' } | { person: string; said?: string; from?: 'people' | 'requests' }

const day = formatter({ month: 'short', day: 'numeric', year: 'numeric' })
/** A date as the server writes it, in words; '' where there is none. */
const dated = (at: string) => {
  const t = at ? Date.parse(at) : NaN
  return Number.isNaN(t) ? '' : day.format(t)
}

const Back = ({ to, back }: { to: string; back: () => void }) => (
  <button type="button" className="sets-back" onClick={back}>
    <ChevronRight size={14} strokeWidth={2.4} aria-hidden style={{ transform: 'scaleX(-1)' }} />
    {to}
  </button>
)

/** While the list is being read, or Airtable did not answer: a row that says so. */
function Reading() {
  const status = useStore(dataroom, (s) => s.status)
  if (status === 'ready') return null
  return (
    <div className="sets-row">
      <span className="sets-row__name" data-sets-room-status={status}>
        {status === 'down' ? 'Airtable did not answer.' : 'Reading the list…'}
      </span>
      {status === 'down' && (
        <button type="button" className="sets-btn" onClick={() => void loadPeople()}>
          Try Again
        </button>
      )}
    </div>
  )
}

/** Everyone invited or switched off, and a field to add someone. */
export function PeoplePane({ open }: { open: (to: RoomOpen) => void }) {
  const status = useStore(dataroom, (s) => s.status)
  const people = useStore(dataroom, (s) => s.people).filter((each) => each.access !== 'Requested')
  const [typed, setTyped] = useState('')
  const [adding, setAdding] = useState(false)
  const [said, setSaid] = useState('')
  useEffect(() => void loadPeople(), [])
  const add = async () => {
    if (!typed.trim() || adding) return
    setAdding(true)
    setSaid('')
    const outcome = await addPerson(typed)
    setAdding(false)
    if (!outcome.ok) return setSaid(outcome.said)
    setTyped('')
    // (already on the list: their row is opened, not made twice)
    if (outcome.there) open({ person: outcome.person.id, said: 'Already on the list.', from: 'people' })
  }
  return (
    <section className="sets-pane" data-sets-pane="people" aria-labelledby="sets-people">
      <h2 id="sets-people" className="sets-h">
        People
      </h2>
      <div className="sets-box">
        {/* (noValidate: an address that is not one is said to be wrong in the site's own line under the field, as every
            other form here says it, and not in the browser's own bubble) */}
        <form
          className="sets-row sets-room-add"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            void add()
          }}
        >
          <input className="sets-input" type="email" aria-label="Email" data-sets-room-add value={typed} placeholder="name@example.com" disabled={adding || status !== 'ready'} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => (setTyped(e.target.value), setSaid(''))} />
          <button type="submit" className="sets-btn sets-btn--go" data-sets-room-add-go disabled={adding || !typed.trim() || status !== 'ready'}>
            {adding ? 'Adding…' : 'Add'}
          </button>
        </form>
      </div>
      {said && (
        <p className="sets-note" role="alert" data-problem>
          {said}
        </p>
      )}
      <div className="sets-items">
        <header className="sets-items__head">
          <h3 className="sets-sub">On the list</h3>
          <span className="sets-items__count" data-sets-count aria-live="polite">
            {status === 'ready' ? people.length : ''}
          </span>
        </header>
        <div className="sets-box" role="list" aria-label="People">
          {people.map((person) => {
            const seen = dated(person.lastSeen)
            const line = [person.name ? person.email : '', seen ? `Last seen ${seen}` : ''].filter(Boolean).join(' · ')
            return (
              <div key={person.id} className="sets-row sets-item" role="listitem" data-sets-person={person.email} data-off={person.access === 'Off' || undefined}>
                <button type="button" className="sets-row__open sets-item__open" aria-label={`${person.name || person.email}: open`} onClick={() => open({ person: person.id, from: 'people' })}>
                  <span className="sets-item__words">
                    <span className="sets-item__title">{person.name || person.email}</span>
                    {line && <span className="sets-item__line">{line}</span>}
                  </span>
                </button>
                <span className="sets-item__says" data-sets-person-access>
                  {person.access}
                </span>
                <ChevronRight className="sets-room-chev" size={14} strokeWidth={2.2} aria-hidden />
              </div>
            )
          })}
          <Reading />
          {status === 'ready' && !people.length && (
            <div className="sets-row">
              <span className="sets-row__name">No one yet.</span>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/** Whoever asked for access and is waiting: Approve or Decline. */
export function RequestsPane({ open }: { open: (to: RoomOpen) => void }) {
  const status = useStore(dataroom, (s) => s.status)
  const waiting = useStore(dataroom, (s) => s.people).filter((each) => each.access === 'Requested')
  const [busy, setBusy] = useState('')
  const [said, setSaid] = useState('')
  useEffect(() => void loadPeople(), [])
  const answer = async (person: DataroomPerson, access: 'Invited' | 'Off') => {
    setBusy(person.id)
    setSaid('')
    const outcome = await savePerson(person.id, { access })
    setBusy('')
    if (!outcome.ok) return setSaid(outcome.said)
    // (approved: their pane opens, where the invitation is sent)
    if (access === 'Invited') open({ person: person.id, said: 'Approved. Now send the invitation.', from: 'requests' })
  }
  return (
    <section className="sets-pane" data-sets-pane="requests" aria-labelledby="sets-requests">
      <h2 id="sets-requests" className="sets-h">
        Requests
      </h2>
      <div className="sets-box" role="list" aria-label="Requests">
        {waiting.map((person) => {
          const asked = dated(person.requested)
          return (
            <div key={person.id} className="sets-row sets-row--tall sets-room-request" role="listitem" data-sets-request={person.email}>
              <span className="sets-item__words">
                <span className="sets-item__title">{person.name || person.email}</span>
                <span className="sets-item__line">{[person.name ? person.email : '', asked ? `Asked ${asked}` : ''].filter(Boolean).join(' · ')}</span>
                {person.note && (
                  <span className="sets-room-note" data-sets-request-note>
                    {person.note}
                  </span>
                )}
              </span>
              <button type="button" className="sets-btn" data-sets-decline disabled={busy !== ''} onClick={() => void answer(person, 'Off')}>
                Decline
              </button>
              <button type="button" className="sets-btn sets-btn--go" data-sets-approve disabled={busy !== ''} onClick={() => void answer(person, 'Invited')}>
                Approve
              </button>
            </div>
          )
        })}
        <Reading />
        {status === 'ready' && !waiting.length && (
          <div className="sets-row">
            <span className="sets-row__name" data-sets-no-requests>
              No requests.
            </span>
          </div>
        )}
      </div>
      {said && (
        <p className="sets-note" role="alert" data-problem>
          {said}
        </p>
      )}
    </section>
  )
}

/** The desk as someone of the list will have it. (Someone of the team on the list is looked at as an LP: the
 * widest a desk can be looked at as.) */
export const asThem = (person: DataroomPerson): AsPerson => ({ email: person.email, name: person.name, level: (person.level === 'team' ? 'lp' : person.level) as Level, hidden: person.hidden, folder: folderFor(person) })

/** Copies words, where the browser lets it. */
async function copy(words: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(words)
    return true
  } catch {
    // (no clipboard to write to: the old way)
    const area = document.createElement('textarea')
    area.value = words
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const done = document.execCommand('copy')
    area.remove()
    return done
  }
}

type Said = { words: string; bad?: boolean }
/** Where something was said: under the box it is of. */
type Where = 'who' | 'invite' | 'apps' | 'folder' | 'files'

/** One person: who they are, whether they may log in, their invitation, their desk and their folder. */
export function PersonPane({ open, back }: { open: { person: string; said?: string; from?: 'people' | 'requests' }; back: () => void }) {
  const stored = useStore(dataroom, (s) => s.people.find((each) => each.id === open.person) ?? null)
  const status = useStore(dataroom, (s) => s.status)
  const mail = useStore(dataroom, (s) => s.mail)
  const url = useStore(dataroom, (s) => s.url)
  const viewing = useStore(settings, (s) => !!stored && s.asPerson?.email === stored.email)
  const label = useId()
  const [draft, setDraft] = useState({ email: stored?.email ?? '', name: stored?.name ?? '', folder: stored?.folder ?? '', readme: stored?.readme ?? '' })
  // (what was saved, here or in Airtable, is what the fields show from then on)
  useEffect(() => {
    if (stored) setDraft({ email: stored.email, name: stored.name, folder: stored.folder, readme: stored.readme })
  }, [stored])
  const [said, setSaid] = useState<Partial<Record<Where, Said>>>(open.said ? { [open.from === 'requests' ? 'invite' : 'who']: { words: open.said } } : {})
  const [busy, setBusy] = useState(false)
  /** PDFs on their way: how many of how many are through, and how far along the one being sent is. */
  const [sending, setSending] = useState<{ done: number; of: number; part: number | null } | null>(null)
  const [dropping, setDropping] = useState(false)
  const chooser = useRef<HTMLInputElement>(null)
  // (opened on its own, or the list is not yet read)
  useEffect(() => {
    if (status === 'idle') void loadPeople()
  }, [status])
  // (it is gone: the list no longer has it)
  useEffect(() => {
    if (status === 'ready' && !stored) back()
  }, [status, stored, back])
  // (the desk being looked at as theirs follows what is changed of them here)
  useEffect(() => {
    if (stored && viewing) lookAsPerson(asThem(stored))
  }, [stored, viewing])
  if (!stored) return null

  const say = (where: Where, words: Said | null) => setSaid((now) => ({ ...now, [where]: words ?? undefined }))
  /** A change, sent at once; what went wrong is said under its box. */
  const send = async (where: Where, change: PersonChange, ok = ''): Promise<PersonOutcome> => {
    setBusy(true)
    say(where, null)
    const outcome = await savePerson(stored.id, change)
    setBusy(false)
    say(where, outcome.ok ? (ok ? { words: ok } : null) : { words: outcome.said, bad: true })
    return outcome
  }
  /** A typed field, sent once it is left (or Enter is pressed), if it changed. */
  const leave = (field: 'email' | 'name' | 'folder' | 'readme') => {
    const where: Where = field === 'email' || field === 'name' ? 'who' : 'folder'
    if (draft[field].trim() === stored[field]) return
    void send(where, { [field]: draft[field] }).then((outcome) => {
      // (refused: the field shows what is kept)
      if (!outcome.ok) setDraft((now) => ({ ...now, [field]: stored[field] }))
    })
  }
  const enter = (field: 'email' | 'name' | 'folder') => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') (e.preventDefault(), leave(field))
  }
  const edit = (change: Partial<typeof draft>) => setDraft((now) => ({ ...now, ...change }))

  const invite = async () => {
    setBusy(true)
    say('invite', null)
    const outcome = await invitePerson(stored.id)
    setBusy(false)
    say('invite', outcome.ok ? { words: 'Sent.' } : { words: outcome.said, bad: true })
  }
  const copyInvitation = async () => say('invite', (await copy(invitationWords(stored, url))) ? { words: 'Copied.' } : { words: 'It could not be copied.', bad: true })

  const tick = (id: string, on: boolean) => void send('apps', { hidden: on ? stored.hidden.filter((each) => each !== id) : [...stored.hidden, id as (typeof stored.hidden)[number]] })

  const add = async (files: File[]) => {
    if (!files.length || sending) return
    const problems: string[] = []
    say('files', null)
    setSending({ done: 0, of: files.length, part: null })
    for (const [n, file] of files.entries()) {
      const outcome = await addFile(stored.id, file, { progress: (part) => setSending((now) => (now ? { ...now, part } : now)) })
      if (!outcome.ok) problems.push(files.length > 1 ? `${file.name}: ${outcome.said}` : outcome.said)
      setSending({ done: n + 1, of: files.length, part: null })
    }
    setSending(null)
    if (problems.length) say('files', { words: problems.join(' '), bad: true })
  }
  const remove = (file: DataroomFile) =>
    asking.set({
      title: `Remove “${file.name}”?`,
      words: 'It is taken out of their folder.',
      go: 'Remove',
      then: () =>
        void (async () => {
          setBusy(true)
          const outcome = await removeFile(stored.id, file.id)
          setBusy(false)
          say('files', outcome.ok ? null : { words: outcome.said, bad: true })
        })(),
    })
  const onDrop = (e: DragEvent) => {
    const files = [...e.dataTransfer.files].filter(isPdf)
    e.preventDefault()
    setDropping(false)
    void add(files)
  }

  const invited = dated(stored.invited)
  const seen = dated(stored.lastSeen)
  const asked = dated(stored.requested)
  const full = stored.files.length >= MOST.files
  const note = (where: Where) =>
    said[where] && (
      <p className="sets-note" role={said[where]!.bad ? 'alert' : 'status'} data-problem={said[where]!.bad || undefined} data-sets-room-said={where}>
        {said[where]!.words}
      </p>
    )
  return (
    <section className="sets-pane" data-sets-pane="person" data-sets-editing={stored.id} aria-labelledby="sets-person">
      <Back to={open.from === 'requests' ? 'Requests' : 'People'} back={back} />
      <h2 id="sets-person" className="sets-h">
        {stored.name || stored.email}
      </h2>
      <div className="sets-box">
        <div className="sets-row sets-field sets-field--typed">
          <span id={`${label}-name`} className="sets-field__name">
            Name
          </span>
          <span className="sets-field__control">
            <input className="sets-input" type="text" aria-labelledby={`${label}-name`} data-sets-field="name" value={draft.name} maxLength={MOST.name} placeholder="Optional" autoComplete="off" onChange={(e) => edit({ name: e.target.value })} onBlur={() => leave('name')} onKeyDown={enter('name')} />
          </span>
        </div>
        <div className="sets-row sets-field sets-field--typed">
          <span id={`${label}-email`} className="sets-field__name">
            Email
          </span>
          <span className="sets-field__control">
            <input className="sets-input" type="email" aria-labelledby={`${label}-email`} data-sets-field="email" value={draft.email} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => edit({ email: e.target.value })} onBlur={() => leave('email')} onKeyDown={enter('email')} />
          </span>
        </div>
        <div className="sets-row sets-field">
          <span className="sets-row__name">Access</span>
          <span className="sets-item__says" data-sets-access-says>
            {stored.access}
          </span>
          <button type="button" className="sets-switch" role="switch" aria-checked={stored.access === 'Invited'} aria-label="Invited" data-sets-field="access" disabled={busy} onClick={() => void send('who', { access: stored.access === 'Invited' ? 'Off' : 'Invited' })}>
            <span className="sets-switch__knob" aria-hidden />
          </button>
        </div>
        {asked && (
          <div className="sets-row sets-field" data-sets-person-fact="asked">
            <span className="sets-row__name">
              Asked
              {stored.note && <span className="sets-field__under">“{stored.note}”</span>}
            </span>
            <span className="sets-item__says">{asked}</span>
          </div>
        )}
        {invited && (
          <div className="sets-row sets-field" data-sets-person-fact="invited">
            <span className="sets-row__name">Invited</span>
            <span className="sets-item__says">{stored.invitedBy ? `${invited} by ${stored.invitedBy}` : invited}</span>
          </div>
        )}
        {seen && (
          <div className="sets-row sets-field" data-sets-person-fact="seen">
            <span className="sets-row__name">Last seen</span>
            <span className="sets-item__says">{seen}</span>
          </div>
        )}
      </div>
      {note('who')}
      <div className="sets-box">
        <div className="sets-row sets-field">
          <span className="sets-row__name">
            Invitation
            {url && <span className="sets-field__under">{url}</span>}
          </span>
          {mail && (
            <button type="button" className="sets-btn" data-sets-invite disabled={busy} onClick={() => void invite()}>
              Email Invitation
            </button>
          )}
          <button type="button" className="sets-btn" data-sets-copy-invite onClick={() => void copyInvitation()}>
            Copy Invitation
          </button>
        </div>
      </div>
      {note('invite')}
      <div className="sets-box">
        <div className="sets-row">
          <span className="sets-row__name">Their desktop</span>
          <button type="button" className={`sets-btn${viewing ? ' sets-btn--go' : ''}`} data-sets-view-as-them={viewing ? 'on' : 'off'} onClick={() => lookAsPerson(viewing ? null : asThem(stored))}>
            {viewing ? 'Stop Viewing' : 'View Desktop as Them'}
          </button>
        </div>
      </div>
      <h3 className="sets-sub sets-prod__sub">Apps on Their Desktop</h3>
      <div className="sets-box" data-sets-room-apps>
        {SETTABLE.map((id) => {
          const on = !stored.hidden.includes(id as (typeof stored.hidden)[number])
          return (
            <div key={id} className="sets-row sets-field">
              <span className="sets-row__icon">
                <AppIcon id={id} />
              </span>
              <span className="sets-row__name">{APPS[id].name}</span>
              <button type="button" className="sets-switch" role="switch" aria-checked={on} aria-label={APPS[id].name} data-sets-room-app={id} disabled={busy} onClick={() => tick(id, !on)}>
                <span className="sets-switch__knob" aria-hidden />
              </button>
            </div>
          )
        })}
      </div>
      {note('apps')}
      <h3 className="sets-sub sets-prod__sub">Their Folder</h3>
      <div className="sets-box">
        <div className="sets-row sets-field sets-field--typed">
          <span id={`${label}-folder`} className="sets-field__name">
            Name
          </span>
          <span className="sets-field__control">
            <input className="sets-input" type="text" aria-labelledby={`${label}-folder`} data-sets-field="folder" value={draft.folder} maxLength={MOST.folder} placeholder={FOLDER_UNNAMED} autoComplete="off" onChange={(e) => edit({ folder: e.target.value })} onBlur={() => leave('folder')} onKeyDown={enter('folder')} />
          </span>
        </div>
        <div className="sets-field--long">
          <span id={`${label}-readme`} className="sets-field__name">
            README
          </span>
          <textarea className="sets-words" aria-labelledby={`${label}-readme`} data-sets-field="readme" value={draft.readme} maxLength={MOST.readme} rows={5} onChange={(e) => edit({ readme: e.target.value })} onBlur={() => leave('readme')} />
        </div>
      </div>
      {note('folder')}
      <section
        className="sets-items sets-room-files"
        data-sets-room-files
        data-dropping={dropping || undefined}
        aria-label="PDFs"
        onDragOver={(e) => {
          if (![...e.dataTransfer.types].includes('Files')) return
          e.preventDefault()
          setDropping(true)
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setDropping(false)}
        onDrop={onDrop}
      >
        <header className="sets-items__head">
          <h3 className="sets-sub">PDFs</h3>
          <span className="sets-items__count" data-sets-count>
            {stored.files.length || ''}
          </span>
        </header>
        <div className="sets-box" role="list" aria-label="PDFs">
          {stored.files.map((file) => (
            <div key={file.id} className="sets-row sets-item" role="listitem" data-sets-room-file={file.name}>
              <button type="button" className="sets-row__open sets-item__open" aria-label={`${file.name}: open`} onClick={() => openRoomFile(file, stored.email)}>
                <span className="sets-item__words">
                  <span className="sets-item__title">{file.name}</span>
                  {sizeOf(file.size) && <span className="sets-item__line">{sizeOf(file.size)}</span>}
                </span>
              </button>
              <button type="button" className="sets-move sets-item__x" aria-label={`Remove “${file.name}”`} data-sets-x disabled={busy} onClick={() => remove(file)}>
                <X size={14} strokeWidth={2.2} aria-hidden />
              </button>
            </div>
          ))}
          {!stored.files.length && (
            <div className="sets-row">
              <span className="sets-row__name">No PDFs.</span>
            </div>
          )}
          <div className="sets-row sets-foot">
            <input ref={chooser} type="file" accept="application/pdf,.pdf" multiple hidden tabIndex={-1} aria-hidden data-sets-file="room" onChange={(e) => (void add([...(e.target.files ?? [])]), (e.target.value = ''))} />
            <button type="button" className="sets-btn" data-sets-add-room-file disabled={!!sending || full} onClick={() => chooser.current?.click()}>
              {sending ? 'Uploading…' : 'Add PDF…'}
            </button>
          </div>
        </div>
        {sending && (
          <div className="sets-items__adding" role="status" data-sets-adding>
            <span className="sets-items__adding-says">{`Uploading ${Math.min(sending.done + 1, sending.of)} of ${sending.of}…`}</span>
            <progress className="sets-field__progress" max={1} value={sending.part ?? undefined} aria-hidden />
          </div>
        )}
        {full && !said.files && <p className="sets-note">{`A folder holds ${MOST.files} PDFs at most.`}</p>}
        {note('files')}
      </section>
    </section>
  )
}
