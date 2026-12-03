import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { domainOf } from '../shared/rules'
import { DESK } from './desk'

// The .VIP Private Collection's request (Dom, 1 Dec, late: "Inside 'Own' add: .VIP (dot) Private Collection
// (Request) <- Instead of price/available now/own. For one product so that we can see how it looks. They will
// need to add their email to do this"). The piece in it (shared/collection.ts) is not sold: its page says the
// collection's name where a price and a button were, and Request.
//
// Request needs their email, and only that: it is not a log-in. Someone the desk knows (logged in, or who gave
// My VIP an address this visit: the desk is asked, desk.ts `known`) is asked nothing more and is shown "Request as
// <their address>" to confirm. Anyone else is asked for an address in place, in one field, in the manner of My
// VIP's own pane (the label inside it, a round arrow at its end, Return). Then it says once, plainly, "Thanks. We'll be
// in touch!" (Dom, 3 Dec), and the button rests as "Requested" for the rest of the visit. It reaches Shrug by the site's one way
// of writing to it (desk.ts `ask`: src/phone/apps/outbox.ts and api/message.js, in the desktop's folder). In the
// demo nothing is sent, and the line under it says so, as the demo's own lines do.

/** The pieces requested this visit: their buttons rest as "Requested". */
const requested = new Set<string>()

export type Asking = 'idle' | 'confirm' | 'typing' | 'sending' | 'done'

/** Whether what was typed is an address, by its shape (as My VIP's pane and Log In ask). */
const isAddress = (typed: string) => typed.trim().length <= 254 && !!domainOf(typed.trim())

/** What a request says, where it is not for the Private Collection: what it goes by to Shrug, its subject, its words
 * from whoever asks, and what its button says before it is pressed (a book's twenty or more copies: Product.tsx). */
export interface RequestWords {
  via: string
  subject: string
  text: (email: string) => string
  /** The button, before it is pressed ("Contact us"); "… as <address>" to confirm. */
  idle: string
}

export function useRequest(piece: string, send: ((fields: Record<string, string>) => Promise<'sent' | 'demo' | 'failed'>) | null = DESK?.ask ?? null, knownAs: () => string | null = () => DESK?.known?.() ?? null, words?: RequestWords) {
  const [step, setStep] = useState<Asking>(() => (requested.has(piece) ? 'done' : 'idle'))
  /** Requested on this page just now: the line that says so is shown (once; not on coming back to the piece). */
  const [just, setJust] = useState<'sent' | 'demo' | null>(null)
  const [typed, setTyped] = useState('')
  const [said, setSaid] = useState('')
  const [as, setAs] = useState<string | null>(null)
  /** They are typing an address (and not confirming one the desk knows). */
  const [byField, setByField] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (step === 'typing') field.current?.focus()
  }, [step])

  const go = async (email: string) => {
    setStep('sending')
    setSaid('')
    const answer = send ? await send(words ? { via: words.via, email, from: email, subject: words.subject, text: words.text(email) } : { via: 'private-collection', email, from: email, subject: `.VIP Private Collection: ${piece}`, text: `A request for ${piece}, in the .VIP Private Collection, from ${email}.` }) : 'failed'
    if (answer === 'failed') {
      setStep(byField ? 'typing' : 'confirm')
      setSaid('That didn’t go through. Try again.')
      return
    }
    requested.add(piece)
    setJust(answer)
    setStep('done')
  }
  /** Request, pressed: someone known is asked to confirm; anyone else is asked for an address. */
  const press = () => {
    if (step === 'confirm' && as) return void go(as)
    if (step !== 'idle') return
    const known = knownAs()
    setAs(known)
    setByField(!known)
    setStep(known ? 'confirm' : 'typing')
  }
  /** The address typed, sent with the arrow or Return. */
  const submit = () => {
    if (step !== 'typing') return
    if (!isAddress(typed)) return setSaid(typed.trim() ? 'That isn’t an email address.' : 'Enter your email.')
    setAs(typed.trim().toLowerCase())
    void go(typed.trim().toLowerCase())
  }
  const idle = words?.idle ?? 'Request'
  const button = step === 'done' ? 'Requested' : step === 'confirm' || (step === 'sending' && !byField) ? `${idle} as ${as}` : idle
  return { step, just, typed, said, field, button, byField, press, submit, type: (next: string) => (setTyped(next), setSaid('')) }
}

/** The field an address is typed into, in place, and what it says when what was typed is not one.
 *
 * On a page of the desk it is in the row itself (`inRow`): where the row's words and its button were, at the row's
 * own height, so that the page keeps its place while it is asked and answered (Dom, 3 Dec: "The right sided panel
 * shouldn't move up/down based on selections"). What is wrong with what was typed is then said in the row's one line
 * of notes (AskNote). */
export function AskField({ ask, label = 'Email', inRow = false }: { ask: ReturnType<typeof useRequest>; label?: string; inRow?: boolean }) {
  if (!ask.byField || (ask.step !== 'typing' && ask.step !== 'sending')) return null
  const go = (
    <button type="submit" className="ui-ask__go" aria-label="Request" disabled={!ask.typed.trim() || ask.step === 'sending'}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3 8h9M8.5 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )
  const field = { ref: ask.field, type: 'email', inputMode: 'email', autoComplete: 'email', autoCapitalize: 'none', spellCheck: false, value: ask.typed, 'aria-invalid': !!ask.said || undefined, 'aria-describedby': ask.said ? 'ui-ask-said' : undefined, onChange: (e: ChangeEvent<HTMLInputElement>) => ask.type(e.target.value), disabled: ask.step === 'sending' } as const
  if (inRow)
    return (
      <form className="ui-ask ui-ask--row" onSubmit={(e) => (e.preventDefault(), ask.submit())} noValidate>
        <input {...field} placeholder={label} aria-label={label} />
        {go}
      </form>
    )
  return (
    <form className="ui-ask" onSubmit={(e) => (e.preventDefault(), ask.submit())} noValidate>
      <label className="ui-ask__field">
        <input {...field} placeholder=" " />
        <span>{label}</span>
        {go}
      </label>
      <p className="ui-ask__said" id="ui-ask-said" role="alert">
        {ask.said}
      </p>
    </form>
  )
}

/** What is said once it is requested (Dom, 3 Dec: "Thanks. We'll be in touch!"). */
export const THANKS = 'Thanks. We’ll be in touch!'

/** The row's one line of notes, on a page of the desk: what is wrong with what was typed, or that it did not go; and,
 * once it is requested in the demo, that nothing was sent. Its room is the row's own (app.css, .ui-own--noted), so
 * nothing moves when it has something to say. */
export function AskNote({ ask }: { ask: ReturnType<typeof useRequest> }) {
  return (
    <p className="ui-ask__note">
      <span id="ui-ask-said" role="alert">
        {ask.said}
      </span>
      {!ask.said && ask.just === 'demo' && <span>Demo: nothing was sent.</span>}
    </p>
  )
}

/** What is said once it is requested: plainly, once; and in the demo, that nothing was sent. (Where the page is the
 * store's own on a phone; a page of the desk says it in the row.) */
export function AskDone({ ask }: { ask: ReturnType<typeof useRequest> }) {
  return (
    <>
      <p className="ui-ask__done" role="status">
        {ask.just ? (
          <>
            {THANKS}
            {ask.just === 'demo' && <small>Demo: nothing was sent.</small>}
          </>
        ) : null}
      </p>
      {/* (a request that did not go, from someone who was confirming: said here, since there is no field to say it under) */}
      {ask.said && !ask.byField && (
        <p className="ui-note" role="alert">
          {ask.said}
        </p>
      )}
    </>
  )
}
