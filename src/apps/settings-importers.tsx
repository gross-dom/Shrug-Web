import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { addMessages, addPdfExchange, addPost, addTweet, DEMO, EXCHANGES_LIST, importNotion, LINES, messagesIn, POSTS, roomForMessages, withPosts, type Found, type Message, type Said } from '../os/importers'
import type { Value } from '../os/content'
import { createStore, useStore } from '../os/store'
import '../styles/desk/settings-importers.css'

// Settings' importers, as the window has them (os/importers.ts says what each does; Dom, 7 Dec). Each is a button
// beside a list's Add, and a small sheet over the window as the Mac puts one up: one field, and one thing to do.
//   Hall of Fame   "+ Add Tweet…"   a post's link → Add → the post first in the list, opened
//   Mail           "Import PDF…"    a PDF of an email thread chosen → a new exchange and its emails, filled in, opened
//   Messages       "Add Several…"   under a conversation: messages typed or pasted, one to a line as "Name: message"
//                  "+ Add Tweet…"   a post's link → Add → the post at the foot of the conversation, as a message
//                                   from whoever posted it, with their picture, which leads to the post (8 Dec)
//                  "From Notion…"   a published Notion page's link → the messages found, and how many → "Add N
//                                   Messages" (`ImportMessages`); a link to a post on X on the page is read from X
//                                   as "+ Add Tweet…" reads one. All three put them at the foot of that conversation

type Sheet = { kind: 'tweet'; then: (id: string) => void; begun?: Record<string, Value> } | { kind: 'post'; conversation: string } | { kind: 'several'; conversation: string } | { kind: 'notion'; conversation: string } | { kind: 'said'; title: string; words: string }
/** The sheet over the window, if there is one. */
export const importing = createStore<Sheet | null>(null)

/** A sheet over the whole window: Escape and a press outside it put it away; the keys stay inside it. */
function SheetBox({ name, title, children, away, onSubmit }: { name: string; title: string; children: ReactNode; away: () => void; onSubmit?: (e: FormEvent) => void }) {
  const head = useId()
  const box = useRef<HTMLFormElement>(null)
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('input, textarea, [data-sets-sheet-first]')?.focus()
  }, [])
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      away()
    }
    if (e.key === 'Tab') {
      const all = [...(box.current?.querySelectorAll<HTMLElement>('input, textarea, button:not(:disabled)') ?? [])]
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

/** "+ Add Tweet…": the link, and Add. In Hall of Fame the post goes first in Portfolio, and is opened (`then`); in
 * a conversation of Messages it goes at its foot, as a message from whoever posted it. */
function TweetSheet({ then, begun, conversation }: { then?: (id: string) => void; begun?: Record<string, Value>; conversation?: string }) {
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const away = () => importing.set(null)
  const add = async () => {
    if (busy) return
    if (!link.trim()) return setProblem('Paste the post’s link first.')
    setBusy(true)
    setProblem(null)
    const got = conversation ? await addPost(conversation, link) : await addTweet(link, begun)
    setBusy(false)
    if (got.ok) {
      away()
      if ('id' in got && got.id) then?.(got.id)
    } else setProblem(got.problem)
  }
  return (
    <SheetBox name={conversation ? 'post' : 'tweet'} title="Add a Post from X" away={away} onSubmit={() => void add()}>
      <p className="sets-ask__words">{conversation ? 'Paste the post’s link. It is added at the foot of the conversation, as a message from whoever posted it. Then Save.' : 'Paste the post’s link. It is added at the top of Portfolio, filled in: choose its company, then Save.'}</p>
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

/** Messages into a conversation, and what to say where not all of them fitted. */
function put(conversation: string, messages: readonly Said[]) {
  const n = addMessages(conversation, messages)
  if (n < messages.length) importing.set({ kind: 'said', title: 'Not all of them fitted', words: `${n === 1 ? '1 message was' : `${n} messages were`} added of ${messages.length}: Messages is full. Delete some first, then add the rest.` })
  else importing.set(null)
}

/** "Add Several…": messages typed or pasted, one to a line, and how they were read. */
function SeveralSheet({ conversation }: { conversation: string }) {
  const [text, setText] = useState('')
  const found = useMemo(() => messagesIn(text), [text])
  const nameless = found.some((one) => !one.by)
  const away = () => importing.set(null)
  const n = found.length
  return (
    <SheetBox name="several" title="Add Several Messages" away={away} onSubmit={() => n > 0 && !nameless && put(conversation, found)}>
      <p className="sets-ask__words">Type or paste them, one message to a line, each as “Name: message”. A line with no name is the next message from whoever spoke last. “Shrug” is Shrug’s own.</p>
      {/* (Dom, 8 Dec: "Show that Another Name needs to be on a line down in the message box". The box's own grey
          words cannot: Safari sets a placeholder's two lines as one. So the two lines are shown, as lines, over it) */}
      <pre className="sets-sheet__example" aria-label="For example" data-sets-sheet-example>{'Name: what they said\nAnother name: their reply'}</pre>
      <textarea className="sets-words sets-sheet__words" aria-label="The messages, one to a line" placeholder="Name: what they said" spellCheck data-sets-sheet-several value={text} onChange={(e) => setText(e.target.value)} />
      {n > 0 && !nameless && (
        <ol className="sets-sheet__list" data-sets-sheet-found>
          {found.map((one, i) => (
            <li key={i} className="sets-sheet__said">
              <b>{one.by}</b> {one.text}
            </li>
          ))}
        </ol>
      )}
      {nameless && (
        <p className="sets-sheet__problem" role="alert" data-sets-sheet-problem>
          The first line has no name. Begin it with who said it and a colon.
        </p>
      )}
      {n > roomForMessages() && <p className="sets-sheet__note">Messages has room for {roomForMessages()} more.</p>}
      <div className="sets-ask__buttons">
        <button type="button" className="sets-btn" onClick={away}>
          Cancel
        </button>
        <button type="submit" className="sets-btn sets-btn--go" data-sets-sheet-go disabled={!n || nameless}>
          {n === 1 ? 'Add 1 Message' : n ? `Add ${n} Messages` : 'Add Messages'}
        </button>
      </div>
    </SheetBox>
  )
}

/** Whichever sheet is up, over the window (beside Settings' own alert, apps/Settings.tsx). */
export function Importing() {
  const sheet = useStore(importing, (s) => s)
  if (!sheet) return null
  if (sheet.kind === 'tweet') return <TweetSheet then={sheet.then} begun={sheet.begun} />
  if (sheet.kind === 'post') return <TweetSheet conversation={sheet.conversation} />
  const away = () => importing.set(null)
  if (sheet.kind === 'several') return <SeveralSheet conversation={sheet.conversation} />
  if (sheet.kind === 'notion') return <ImportMessages conversation={sheet.conversation} onAdd={(messages) => put(sheet.conversation, messages)} onClose={away} />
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
export function ImportButtons({ id, open, begun }: { id: string; open: (item: string) => void; begun?: Record<string, Value> }) {
  if (id === POSTS)
    return (
      <button type="button" className="sets-btn" data-sets-import="tweet" onClick={() => importing.set({ kind: 'tweet', then: open, begun })}>
        + Add Tweet…
      </button>
    )
  // (messages are added to a conversation: under its own row, where the list is that conversation's)
  if (id === LINES) {
    const conversation = typeof begun?.conversation === 'string' ? begun.conversation : ''
    if (!conversation) return null
    return (
      <>
        <button type="button" className="sets-btn" data-sets-import="several" onClick={() => importing.set({ kind: 'several', conversation })}>
          Add Several…
        </button>
        <button type="button" className="sets-btn" data-sets-import="post" onClick={() => importing.set({ kind: 'post', conversation })}>
          + Add Tweet…
        </button>
        <button type="button" className="sets-btn" data-sets-import="notion" onClick={() => importing.set({ kind: 'notion', conversation })}>
          From Notion…
        </button>
      </>
    )
  }
  if (id === EXCHANGES_LIST) return <PdfButton open={open} />
  // (Notes had "Import PDF…" here until 8 Dec: Dom, "Remove Import PDF")
  return null
}

/** "Import PDF…", in Mail's exchanges (Dom, 8 Dec: "Auto fill via PDF (add functionality and the button)"): a PDF of
 * an email thread chosen from the computer, read here in this browser, and nothing uploaded. A new exchange is
 * filled in from it and opened; a sheet says what could not be read, or what was left out for length. */
function PdfButton({ open }: { open: (item: string) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const [reading, setReading] = useState(false)
  const chosen = async (picked: File | undefined) => {
    if (!picked) return
    setReading(true)
    const got = await addPdfExchange(picked)
    setReading(false)
    if (file.current) file.current.value = ''
    if (!got.ok) return importing.set({ kind: 'said', title: 'That PDF could not be imported', words: got.problem })
    open(got.id)
    const { emails, words } = got.cut
    if (emails || words)
      importing.set({
        kind: 'said',
        title: 'The PDF was longer than Mail holds',
        words: `${emails ? `${emails === 1 ? 'One email' : `${emails.toLocaleString('en-US')} emails`} at the end ${emails === 1 ? 'was' : 'were'} left out. ` : ''}${words ? `About ${words.toLocaleString('en-US')} words were left out in all. ` : ''}Check the exchange, then Save.`,
      })
  }
  return (
    <>
      <button type="button" className="sets-btn" data-sets-import="pdf" disabled={reading} onClick={() => file.current?.click()}>
        {reading ? 'Reading…' : 'Import PDF…'}
      </button>
      <input ref={file} type="file" accept="application/pdf,.pdf" hidden aria-hidden tabIndex={-1} data-sets-import-file onChange={(e) => void chosen(e.target.files?.[0])} />
    </>
  )
}

/** Messages from a Notion page, for whoever lists a conversation's messages (Dom, 7 Dec: "if it's not on iMessage it
 * should be through a Notion page"). A sheet: put it up where Settings' alert is, over the whole window. The page's
 * link, then the messages found on it, who and what, and how many; "Add N messages" hands them to `onAdd`, in the
 * page's order, and `onAdd` puts the sheet away (or says what did not fit). Nothing is added by the sheet itself.
 *
 * A link to a post on X, on a line of its own, is read from X as it is found (Dom, 8 Dec: "Best way to do this is
 * probably copying tweet-by-tweet in Notion"): it becomes a message from whoever posted it, with their picture,
 * which leads to the post. The sheet says how far along it is, a post a second. */
export function ImportMessages({ conversation, onAdd, onClose }: { conversation: string; onAdd: (messages: Said[]) => void; onClose: () => void }) {
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [found, setFound] = useState<(Omit<Found, 'messages'> & { messages: Said[]; missed: number }) | null>(null)
  /** How many of the page's posts have been read from X, of how many. */
  const [reading, setReading] = useState<{ done: number; of: number } | null>(null)
  const find = async () => {
    if (busy) return
    if (found) {
      // (whoever takes them puts the sheet away, or says what did not fit)
      return found.messages.length ? onAdd(found.messages) : onClose()
    }
    if (!link.trim()) return setProblem('Paste the Notion page’s link first.')
    setBusy(true)
    setProblem(null)
    const got = await importNotion(link)
    if (!got.ok) return (setBusy(false), setProblem(got.problem))
    if (!got.messages.length) return (setBusy(false), setProblem('No messages were found on that page. Write each as “Name: message”, one to a line.'))
    const read = await withPosts(conversation, got.messages, (done, of) => setReading(of ? { done, of } : null))
    setReading(null)
    setBusy(false)
    setFound({ title: got.title, passed: got.passed, messages: read.messages, missed: read.missed })
  }
  const n = found?.messages.length ?? 0
  return (
    <SheetBox name="messages" title={found ? (found.title ? `Messages in “${found.title}”` : 'Messages found') : 'Add Messages from Notion'} away={onClose} onSubmit={() => void find()}>
      {!found ? (
        <>
          <p className="sets-ask__words">Paste the link of a Notion page that is published to the web. Write each message as “Name: message”, one to a line. A post on X is its link, on a line of its own.</p>
          <input className="sets-input sets-sheet__field" type="url" inputMode="url" aria-label="The Notion page’s link" placeholder="https://….notion.site/…" autoComplete="off" spellCheck={false} data-sets-sheet-link value={link} onChange={(e) => (setLink(e.target.value), setProblem(null))} />
        </>
      ) : (
        <>
          <p className="sets-ask__words" data-sets-sheet-count>
            {n === 1 ? '1 message' : `${n} messages`}
            {found.passed ? `. ${found.passed === 1 ? 'One thing on the page was' : `${found.passed} things on the page were`} not a message (a picture, say), and ${found.passed === 1 ? 'is' : 'are'} left out.` : '.'}
            {found.missed ? ` X did not answer for ${found.missed === 1 ? 'one post, which is' : `${found.missed} posts, which are`} kept as ${found.missed === 1 ? 'its link' : 'their links'}.` : ''}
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
          {reading ? `Reading post ${Math.min(reading.done + 1, reading.of)} of ${reading.of}…` : busy ? 'Reading…' : found ? (n === 1 ? 'Add 1 Message' : `Add ${n} Messages`) : 'Find Messages'}
        </button>
      </div>
    </SheetBox>
  )
}
