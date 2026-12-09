import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { isWebAddress } from '../../store/shared/content'
import { collectionOf, listOf } from './content'
import { MadeIcon } from './icons'
import { createMade, deleteMade, editMade, MADE, madeAsk, madeSheet, type MadeDraft } from './made'
import { useStore } from './store'
import { uploadPicture } from './upload'

// Create App (Dom, 9 Dec: "It should load up a simple modal, where Niv can upload an app icon, give it a name, add in a
// description and a link"), and Edit App, the same sheet filled in: over the desk, in the glass of the Log In sheet and
// the desk's notes, its fields as that sheet's are. The icon is the well at its top left, pressed (or a picture dropped on
// it) to choose a picture from the computer, drawn at once as the icon will be. Create is there once it has a name. The
// keyboard starts in Name and stays in the sheet; Return creates, Escape is Cancel, and either gives the keyboard back
// to what had it. The app is saved for everybody as it is made (os/made.ts).

const EMPTY: MadeDraft = { name: '', icon: '', description: '', link: '' }
/** The icon's field, for how large a picture is kept (store/shared/lists/apps.ts). */
const ICON = collectionOf(MADE)?.fields.find((field) => field.id === 'icon')
const NAME_MOST = collectionOf(MADE)?.fields.find((field) => field.id === 'name')?.max ?? 30

/** A link as typed, as a page's address: one typed without its https:// is given it; anything else that is not a page
 * on the web (`javascript:`, `mailto:`) is no link. Null where it is not one; '' where none was typed. */
export function linkOf(typed: string): string | null {
  const link = typed.trim()
  if (!link) return ''
  if (isWebAddress(link)) return link
  // (no scheme at all, and something that reads as a host: shrug.vc, www.shrug.vc/about)
  if (!/^[a-z][a-z0-9+.-]*:/i.test(link) && /^[^\s/]+\.[^\s/]+/.test(link) && isWebAddress(`https://${link}`)) return `https://${link}`
  return null
}

export function MadeSheet() {
  const open = useStore(madeSheet, (s) => s)
  if (!open) return null
  return <Sheet key={open.id ?? 'new'} editing={open.id} />
}

function Sheet({ editing }: { editing: string | null }) {
  const [draft, setDraft] = useState<MadeDraft>(() => {
    const item = editing ? listOf(MADE).find((one) => one.id === editing) : null
    return item ? { name: String(item.name ?? ''), icon: String(item.icon ?? ''), description: String(item.description ?? ''), link: String(item.link ?? '') } : EMPTY
  })
  /** The app, once it is made (made and not saved, it is changed from then on, not made again). */
  const [id, setId] = useState(editing)
  const [busy, setBusy] = useState<'icon' | 'saving' | null>(null)
  const [said, setSaid] = useState<string | null>(null)
  const [dropping, setDropping] = useState(false)
  const box = useRef<HTMLFormElement>(null)
  const name = useRef<HTMLInputElement>(null)
  const link = useRef<HTMLInputElement>(null)
  const chooser = useRef<HTMLInputElement>(null)
  const head = useId()
  const had = useRef<HTMLElement | null>(null)

  useEffect(() => {
    had.current = document.activeElement as HTMLElement | null
    name.current?.focus()
    return () => {
      const back = had.current
      if (back?.isConnected) setTimeout(() => back.focus({ preventScroll: true }), 0)
    }
  }, [])

  const away = () => madeSheet.set(null)
  const set = (part: Partial<MadeDraft>) => (setSaid(null), setDraft((now) => ({ ...now, ...part })))

  const take = async (file: File | undefined) => {
    if (!file || busy) return
    setSaid(null)
    setBusy('icon')
    const got = await uploadPicture(file, { longest: ICON?.longest ?? 256, clear: ICON?.clear })
    setBusy(null)
    if (!got.ok) return setSaid(got.said)
    set({ icon: got.url })
  }

  const done = async (e?: FormEvent) => {
    e?.preventDefault()
    if (busy || !draft.name.trim()) return
    const address = linkOf(draft.link)
    if (address === null) {
      setSaid('The link is a page’s address on the web: https://…')
      return link.current?.focus()
    }
    const sent = { ...draft, name: draft.name.trim(), link: address }
    setBusy('saving')
    const kept = id ? await editMade(id, sent) : await createMade(sent)
    setBusy(null)
    if (kept.id) setId(kept.id)
    if (kept.ok) away()
    else setSaid(kept.said)
  }

  const keys = (e: KeyboardEvent<HTMLFormElement>) => {
    e.stopPropagation()
    if (e.key === 'Escape') return (e.preventDefault(), away())
    // (the keyboard stays in the sheet: Tab goes round its fields and buttons)
    if (e.key === 'Tab') {
      const stops = [...(box.current?.querySelectorAll<HTMLElement>('input:not([type="file"]), textarea, button:not(:disabled)') ?? [])]
      const at = stops.indexOf(document.activeElement as HTMLElement)
      const to = e.shiftKey ? (at <= 0 ? stops.length - 1 : at - 1) : at === stops.length - 1 ? 0 : at + 1
      e.preventDefault()
      stops[to]?.focus()
    }
  }

  return (
    <div className="made-back" data-made-sheet onContextMenu={(e) => e.preventDefault()}>
      <form ref={box} className="made-sheet" role="dialog" aria-modal="true" aria-labelledby={head} onSubmit={done} onKeyDown={keys} noValidate>
        <h2 id={head} className="account__head">
          {editing ? 'Edit App' : 'Create App'}
        </h2>
        <div className="made-sheet__top">
          <div className="made-sheet__well">
            <span className="account__label">Icon</span>
            <button
              type="button"
              className="made-sheet__icon"
              data-made-icon
              data-dropping={dropping || undefined}
              aria-label={draft.icon ? 'Icon: choose another picture' : 'Icon: choose a picture'}
              disabled={busy !== null}
              onClick={() => chooser.current?.click()}
              onDragOver={(e) => [...e.dataTransfer.types].includes('Files') && (e.preventDefault(), setDropping(true))}
              onDragLeave={() => setDropping(false)}
              onDrop={(e) => (e.preventDefault(), setDropping(false), void take(e.dataTransfer.files[0]))}
            >
              <MadeIcon src={draft.icon} />
            </button>
            <input ref={chooser} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden tabIndex={-1} aria-hidden data-made-file onChange={(e) => (void take(e.target.files?.[0]), (e.target.value = ''))} />
            <button type="button" className="account__link made-sheet__choose" disabled={busy !== null} onClick={() => chooser.current?.click()}>
              {busy === 'icon' ? 'Uploading…' : 'Choose…'}
            </button>
          </div>
          <label className="account__field made-sheet__name">
            <span className="account__label">Name</span>
            <input ref={name} type="text" data-made-field="name" value={draft.name} maxLength={NAME_MOST} autoComplete="off" spellCheck={false} onChange={(e) => set({ name: e.target.value })} />
          </label>
        </div>
        <label className="account__field">
          <span className="account__label">Description</span>
          <textarea data-made-field="description" value={draft.description} rows={4} maxLength={2000} onChange={(e) => set({ description: e.target.value })} />
        </label>
        <label className="account__field">
          <span className="account__label">Link</span>
          <input ref={link} type="url" inputMode="url" data-made-field="link" value={draft.link} placeholder="https://…" autoComplete="off" spellCheck={false} onChange={(e) => set({ link: e.target.value })} />
        </label>
        {said && (
          <p className="account__said" role="alert" data-made-said>
            {said}
          </p>
        )}
        <div className="made-sheet__buttons">
          <button type="button" className="made-sheet__no" data-made-cancel onClick={away}>
            Cancel
          </button>
          <button type="submit" className="account__go made-sheet__go" data-made-go disabled={busy !== null || !draft.name.trim()}>
            {editing ? 'Save' : 'Create'}
          </button>
        </div>
      </form>
    </div>
  )
}

/** Delete App's question (Dom, 11 Dec: "Yes delete app should confirm"): an alert over the desk, with the app's own
 * icon and name. Nothing is deleted until Delete is pressed; Cancel has the keyboard as it opens, and Escape and
 * Return on it leave the app where it is. What could not be saved is said on the desk (`said`). */
export function MadeAsk({ said }: { said: (words: string) => void }) {
  const open = useStore(madeAsk, (s) => s)
  if (!open) return null
  return <Ask key={open.id} id={open.id} said={said} />
}

function Ask({ id, said }: { id: string; said: (words: string) => void }) {
  const item = listOf(MADE).find((one) => one.id === id)
  const box = useRef<HTMLDivElement>(null)
  const no = useRef<HTMLButtonElement>(null)
  const head = useId()
  const words = useId()
  const had = useRef<HTMLElement | null>(null)

  useEffect(() => {
    had.current = document.activeElement as HTMLElement | null
    no.current?.focus()
    return () => {
      const back = had.current
      if (back?.isConnected) setTimeout(() => back.focus({ preventScroll: true }), 0)
    }
  }, [])

  const away = () => madeAsk.set(null)
  // (the app went while the question stood, deleted from somewhere else: there is nothing left to ask)
  useEffect(() => void (!item && away()), [item])
  if (!item) return null

  const yes = () => {
    away()
    void deleteMade(id).then((kept) => !kept.ok && said(kept.said))
  }

  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation()
    if (e.key === 'Escape') return (e.preventDefault(), away())
    if (e.key === 'Tab') {
      const stops = [...(box.current?.querySelectorAll<HTMLElement>('button') ?? [])]
      const at = stops.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      stops[e.shiftKey ? (at <= 0 ? stops.length - 1 : at - 1) : at === stops.length - 1 ? 0 : at + 1]?.focus()
    }
  }

  return (
    <div className="made-back" data-made-ask onContextMenu={(e) => e.preventDefault()} onPointerDown={(e) => e.target === e.currentTarget && away()}>
      <div ref={box} className="made-sheet made-ask" role="alertdialog" aria-modal="true" aria-labelledby={head} aria-describedby={words} onKeyDown={keys}>
        <span className="made-ask__icon" aria-hidden>
          <MadeIcon src={String(item.icon ?? '')} />
        </span>
        <h2 id={head} className="account__head made-ask__head">
          Delete “{String(item.name ?? '').trim() || 'this app'}”?
        </h2>
        <p id={words} className="made-ask__words">
          It comes off the desktop for everyone.
        </p>
        <div className="made-sheet__buttons made-ask__buttons">
          <button ref={no} type="button" className="made-sheet__no" data-made-ask-no onClick={away}>
            Cancel
          </button>
          <button type="button" className="account__go made-sheet__go made-ask__yes" data-made-ask-yes onClick={yes}>
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}
