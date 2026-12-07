import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { addPdfNote, addTweet, DEMO, importNotion, NOTES, POSTS, type Found, type Message } from '../os/importers'
import { createStore, useStore } from '../os/store'
import '../styles/desk/settings-importers.css'

// Settings' importers, as the window has them (os/importers.ts says what each does; Dom, 7 Dec). Each is a button
// beside a list's Add, and a small sheet over the window as the Mac puts one up: one field, and one thing to do.
//   Hall of Fame   "+ Add Tweet…"   a post's link → Add → the post first in the list, opened
//   Notes          "Import PDF…"    a PDF chosen → a new note, filled in from it, opened
//   Messages       `ImportMessages`, a sheet for whoever lists a conversation's messages to put up: a Notion page's
//                  link → the messages found, and how many → "Add N messages", which hands them over

type Sheet = { kind: 'tweet'; then: (id: string) => void } | { kind: 'said'; title: string; words: string }
/** The sheet over the window, if there is one. */
export const importing = createStore<Sheet | null>(null)

/** A sheet over the whole window: Escape and a press outside it put it away; the keys stay inside it. */
function SheetBox({ name, title, children, away, onSubmit }: { name: string; title: string; children: ReactNode; away: () => void; onSubmit?: (e: FormEvent) => void }) {
  const head = useId()
  const box = useRef<HTMLFormElement>(null)
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('input, [data-sets-sheet-first]')?.focus()
  }, [])
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      away()
    }
    if (e.key === 'Tab') {
      const all = [...(box.current?.querySelectorAll<HTMLElement>('input, button:not(:disabled)') ?? [])]
      const at = all.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      all[(at + (e.shiftKey ? all.length - 1 : 1)) % all.length]?.focus()
    }
  }
  return (
    <div className="sets-ask" data-sets-sheet={name} onPointerDown={(e) => e.target === e.currentTarget && away()} onKeyDown={keys}>
      <form ref={box} className="sets-ask__box sets-sheet" role="dialog" aria-modal="true" aria-labelledby={head} onSubmit={(e) => (e.preventDefault(), onSubmit?.(e))} noValidate>
        <h3 id={head} className="sets-ask__title">
          {title}
        </h3>
        {children}
      </form>
    </div>
  )
}

/** "+ Add Tweet…": the link, and Add. */
function TweetSheet({ then }: { then: (id: string) => void }) {
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const away = () => importing.set(null)
  const add = async () => {
    if (busy) return
    if (!link.trim()) return setProblem('Paste the post’s link first.')
    setBusy(true)
    setProblem(null)
    const got = await addTweet(link)
    setBusy(false)
    if (got.ok) {
      away()
      then(got.id)
    } else setProblem(got.problem)
  }
  return (
    <SheetBox name="tweet" title="Add a Post from X" away={away} onSubmit={() => void add()}>
      <p className="sets-ask__words">Paste the post’s link. It is added at the top of Hall of Fame, filled in: choose the company it is filed under, then Save.</p>
      <input className="sets-input sets-sheet__field" type="url" inputMode="url" aria-label="The post’s link on X" placeholder="https://x.com/name/status/…" autoComplete="off" spellCheck={false} data-sets-sheet-link value={link} onChange={(e) => (setLink(e.target.value), setProblem(null))} />
      {problem && (
        <p className="sets-sheet__problem" role="alert" data-sets-sheet-problem>
          {problem}
        </p>
      )}
      {DEMO && (
        <p className="sets-sheet__note" data-sets-sheet-demo>
          On the real site this reads the post at your link from X. This demo has no server, so any post’s link adds the same sample: the first post on X, from 2006.
        </p>
      )}
      <div className="sets-ask__buttons">
        <button type="button" className="sets-btn" onClick={away}>
          Cancel
        </button>
        <button type="submit" className="sets-btn sets-btn--go" data-sets-sheet-go disabled={busy}>
          {busy ? 'Adding…' : 'Add'}
        </button>
      </div>
    </SheetBox>
  )
}

/** Whichever sheet is up, over the window (beside Settings' own alert, apps/Settings.tsx). */
export function Importing() {
  const sheet = useStore(importing, (s) => s)
  if (!sheet) return null
  if (sheet.kind === 'tweet') return <TweetSheet then={sheet.then} />
  const away = () => importing.set(null)
  return (
    <SheetBox name="said" title={sheet.title} away={away} onSubmit={away}>
      <p className="sets-ask__words">{sheet.words}</p>
      <div className="sets-ask__buttons">
        <button type="submit" className="sets-btn sets-btn--go" data-sets-sheet-first>
          OK
        </button>
      </div>
    </SheetBox>
  )
}

/** The buttons beside a list's Add, for the lists that have an importer: none for the rest. */
export function ImportButtons({ id, open }: { id: string; open: (item: string) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)
  if (id === POSTS)
    return (
      <button type="button" className="sets-btn" data-sets-import="tweet" onClick={() => importing.set({ kind: 'tweet', then: open })}>
        + Add Tweet…
      </button>
    )
  if (id !== NOTES) return null
  const chosen = async (picked: File | undefined) => {
    if (!picked) return
    setReading(true)
    const got = await addPdfNote(picked)
    setReading(false)
    if (file.current) file.current.value = ''
    if (!got.ok) return importing.set({ kind: 'said', title: 'That PDF could not be imported', words: got.problem })
    open(got.id)
    if (got.cut) importing.set({ kind: 'said', title: 'The PDF was longer than a note', words: `The start of it is in the new note. About ${got.cut.toLocaleString('en-US')} words at the end were left out, and the note says so at its foot. Check it, then Save.` })
  }
  return (
    <>
      <button type="button" className="sets-btn" data-sets-import="pdf" disabled={reading} onClick={() => file.current?.click()}>
        {reading ? 'Reading…' : 'Import PDF…'}
      </button>
      {/* (the PDF is read here, in this browser: nothing is uploaded) */}
      <input ref={file} type="file" accept="application/pdf,.pdf" hidden aria-hidden tabIndex={-1} data-sets-import-file onChange={(e) => void chosen(e.target.files?.[0])} />
    </>
  )
}

/** Messages from a Notion page, for whoever lists a conversation's messages (Dom, 7 Dec: "if it's not on iMessage it
 * should be through a Notion page"). A sheet: put it up where Settings' alert is, over the whole window. The page's
 * link, then the messages found on it, who and what, and how many; "Add N messages" hands them to `onAdd`, in the
 * page's order, and the sheet is done. Nothing is added by the sheet itself. */
export function ImportMessages({ onAdd, onClose }: { onAdd: (messages: Message[]) => void; onClose: () => void }) {
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [found, setFound] = useState<Found | null>(null)
  const find = async () => {
    if (busy) return
    if (found) {
      if (found.messages.length) onAdd(found.messages)
      return onClose()
    }
    if (!link.trim()) return setProblem('Paste the Notion page’s link first.')
    setBusy(true)
    setProblem(null)
    const got = await importNotion(link)
    setBusy(false)
    if (!got.ok) return setProblem(got.problem)
    if (!got.messages.length) return setProblem('No messages were found on that page. Write each as “Name: message”, one to a line.')
    setFound(got)
  }
  const n = found?.messages.length ?? 0
  return (
    <SheetBox name="messages" title={found ? (found.title ? `Messages in “${found.title}”` : 'Messages found') : 'Add Messages from Notion'} away={onClose} onSubmit={() => void find()}>
      {!found ? (
        <>
          <p className="sets-ask__words">Paste the link of a Notion page that is published to the web. Write each message as “Name: message”, one to a line.</p>
          <input className="sets-input sets-sheet__field" type="url" inputMode="url" aria-label="The Notion page’s link" placeholder="https://….notion.site/…" autoComplete="off" spellCheck={false} data-sets-sheet-link value={link} onChange={(e) => (setLink(e.target.value), setProblem(null))} />
        </>
      ) : (
        <>
          <p className="sets-ask__words" data-sets-sheet-count>
            {n === 1 ? '1 message' : `${n} messages`}
            {found.passed ? `. ${found.passed === 1 ? 'One thing on the page was' : `${found.passed} things on the page were`} not a message (a picture, say), and ${found.passed === 1 ? 'is' : 'are'} left out.` : '.'}
          </p>
          <ol className="sets-sheet__list" data-sets-sheet-found>
            {found.messages.map((one, i) => (
              <li key={i} className="sets-sheet__said">
                <b>{one.me ? 'Shrug' : one.by || 'No name'}</b> {one.text}
              </li>
            ))}
          </ol>
        </>
      )}
      {problem && (
        <p className="sets-sheet__problem" role="alert" data-sets-sheet-problem>
          {problem}
        </p>
      )}
      <div className="sets-ask__buttons">
        <button type="button" className="sets-btn" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="sets-btn sets-btn--go" data-sets-sheet-go disabled={busy}>
          {busy ? 'Reading…' : found ? (n === 1 ? 'Add 1 Message' : `Add ${n} Messages`) : 'Find Messages'}
        </button>
      </div>
    </SheetBox>
  )
}
