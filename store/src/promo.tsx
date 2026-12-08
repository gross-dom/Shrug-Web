import { useEffect, useId, useRef, useState } from 'react'
import { fmtCents, promoKey, promoTyped, type Promo } from '../shared/rules'
import type { Backend } from './backend'

// "Enter code or referral email" (Dom, 1 Dec), at every checkout: the store's own pages, the phone's tray and
// the order form of 2002 each draw this one field in their own dress. One field takes either: a code of
// Shrug's, or the email of whoever sent them, which works as a code does (Dom, 2 Dec: "We will add the emails
// & codes in Airtable"). Either takes a share off the price. What was entered is read by the store (`promo` in
// backend.ts), and read by it again when the order is placed: the page only shows what it was told.

/** Why what was entered was not taken. */
export const WHY: Record<string, string> = {
  shape: 'Enter a code, or the email of whoever sent you.',
  promo: 'That isn’t a code we know.',
  // (an address that is not one of Shrug's is refused as a code that is not one is, in words of its own: what
  // was typed was an address, and to be told it is no code would not say what is wrong with it)
  address: 'That isn’t a referral email we know.',
  own: 'That’s your own email. Enter the email of whoever sent you.',
  offline: 'No connection. Try again.',
}

export interface Entered {
  /** What is in the field. */
  text: string
  type: (text: string) => void
  /** What the store took it for, once it has: null until then, and once it is removed. */
  promo: Promo | null
  /** What goes with the order: the code or the address, as the store took it. */
  sent: string | undefined
  said: string
  busy: boolean
  apply: () => Promise<void>
  clear: () => void
}

/** A code or a referral email, entered at one checkout. `onChange` is told when one is taken or removed: the
 * price the points are worked out against has changed. `own` is the buyer's own email where the page has it (a
 * visitor's, typed for the receipt), which is nobody's referral. */
export function usePromo(backend: Backend, onChange?: (promo: Promo | null) => void, own = ''): Entered {
  const [text, setText] = useState('')
  const [promo, setPromo] = useState<Promo | null>(null)
  const [said, setSaid] = useState('')
  const [busy, setBusy] = useState(false)
  const apply = async () => {
    if (busy || !text.trim()) return
    const read = promoTyped(text)
    if (!read) return setSaid(WHY.shape!)
    if (read.kind === 'referral' && own.trim() && read.email === own.trim().toLowerCase()) return setSaid(WHY.own!)
    setBusy(true)
    setSaid('')
    const got = await backend.promo(text.trim())
    setBusy(false)
    // (the store says only that it is not one of Shrug's: whether it was a code or an address is how it was typed)
    if ('error' in got) return setSaid(WHY[got.error === 'promo' && read.kind === 'referral' ? 'address' : got.error] ?? 'That could not be checked. Try again.')
    setPromo(got.promo)
    onChange?.(got.promo)
  }
  const clear = () => {
    setPromo(null)
    setText('')
    setSaid('')
    onChange?.(null)
  }
  return { text, type: (next) => (setText(next), setSaid('')), promo, sent: promo ? promoKey(promo) : undefined, said, busy, apply, clear }
}

/** The same, set quietly, under the one line that says what checkout comes to (the store's own checkout: Dom, 2 Dec,
 * "Rework the price / code email display so that it's small and subtile, similar to the $340 · Ships in 2–3 weeks
 * / own display"). A line of text to press, "Add a code or referral email", which opens one small field in its
 * place: Return (or the quiet Apply beside it) applies what is typed, and Escape, or leaving it empty, puts it
 * away again. Once one is taken, the line says what it was and what it took off (`off`, in cents), with a quiet
 * Remove. Every rule about what is taken is the store's, as for the field above: only the look is its own. */
export function QuietPromo({ entered, off }: { entered: Entered; off: number }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const adder = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (open) field.current?.focus()
    // (put away, the keyboard goes back to the line it was opened from)
    else if (wasOpen.current) adder.current?.focus()
    wasOpen.current = open
  }, [open])
  const { promo } = entered
  if (promo)
    return (
      <p className="co-code is-on" role="status" data-promo={promo.kind}>
        <span>
          {promo.kind === 'code' ? 'Code' : 'Referred by'} <b>{promoKey(promo)}</b>
          {off > 0 ? ` · −${fmtCents(off)}` : ` · ${promo.percent}% off`}
        </span>
        <button type="button" className="co-text" aria-label={promo.kind === 'code' ? `Remove the code ${promo.code}` : 'Remove the referral'} onClick={() => (entered.clear(), setOpen(false))}>
          Remove
        </button>
      </p>
    )
  if (!open)
    return (
      <p className="co-code">
        <button type="button" className="co-text co-code__add" ref={adder} onClick={() => setOpen(true)}>
          Add a code or referral email
        </button>
      </p>
    )
  return (
    <div className="co-code is-open">
      <label className="sr" htmlFor={id}>
        Code or referral email
      </label>
      <input
        id={id}
        ref={field}
        name="promo"
        className="co-code__in"
        type="text"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={254}
        placeholder="Code or referral email"
        enterKeyHint="done"
        value={entered.text}
        aria-invalid={entered.said ? true : undefined}
        aria-describedby={entered.said ? `${id}-said` : undefined}
        onChange={(e) => entered.type(e.target.value)}
        onBlur={(e) => !entered.text.trim() && !e.currentTarget.parentElement?.contains(e.relatedTarget as Node | null) && setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            entered.type('')
            setOpen(false)
          }
          if (e.key !== 'Enter') return
          e.preventDefault()
          void entered.apply()
        }}
      />
      <button type="button" className="co-text" disabled={!entered.text.trim() || entered.busy} onClick={() => void entered.apply()}>
        {entered.busy ? 'Checking…' : 'Apply'}
      </button>
      {entered.said && (
        <p className="co-code__said" role="alert" id={`${id}-said`}>
          {entered.said}
        </p>
      )}
    </div>
  )
}

/** The field, and in its place what was taken once something has been: the code, or who sent them, and what
 * it takes off, with the way to take it back. `className` is the dress of whichever checkout it is in. */
export function PromoField({ entered, className = '' }: { entered: Entered; className?: string }) {
  const id = useId()
  const { promo } = entered
  if (promo)
    return (
      <p className={`ui-promo is-on ${className}`.trim()} role="status" data-promo={promo.kind}>
        <span>
          {promo.kind === 'code' ? 'Code' : 'Referred by'} <b>{promoKey(promo)}</b> · {promo.percent}% off
        </span>
        <button type="button" className="ui-promo__go" aria-label={promo.kind === 'code' ? `Remove the code ${promo.code}` : 'Remove the referral'} onClick={entered.clear}>
          Remove
        </button>
      </p>
    )
  return (
    // (not a form of its own: a checkout may be one already, and a form does not go inside another)
    <div className={`ui-promo ${className}`.trim()}>
      <label className="sr sr-only" htmlFor={id}>
        Code or referral email
      </label>
      <input
        id={id}
        name="promo"
        className="ui-promo__in"
        type="text"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={254}
        placeholder="Enter code or referral email"
        value={entered.text}
        aria-invalid={entered.said ? true : undefined}
        aria-describedby={entered.said ? `${id}-said` : undefined}
        onChange={(e) => entered.type(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          void entered.apply()
        }}
      />
      <button type="button" className="ui-promo__go" disabled={!entered.text.trim() || entered.busy} onClick={() => void entered.apply()}>
        {entered.busy ? 'Checking…' : 'Apply'}
      </button>
      {entered.said && (
        <p className="ui-promo__said" role="alert" id={`${id}-said`}>
          {entered.said}
        </p>
      )}
    </div>
  )
}
