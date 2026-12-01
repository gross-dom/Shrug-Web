import { useId, useState } from 'react'
import { promoTyped, type Promo } from '../shared/rules'
import type { Backend } from './backend'

// "Enter code or referral email" (Dom, 1 Dec), at every checkout: the store's own pages, the phone's tray and
// the order form of 2002 each draw this one field in their own dress. One field takes either: a code of
// Shrug's, which takes a share off the price, or the email of whoever sent them, which is kept with the
// order. What was entered is read by the store (`promo` in backend.ts), and read by it again when the order
// is placed: the page only shows what it was told.

/** Why what was entered was not taken. */
const WHY: Record<string, string> = {
  shape: 'Enter a code, or the email of whoever sent you.',
  promo: 'That isn’t a code we know.',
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

/** A code or a referral, entered at one checkout. `onChange` is told when one is taken or removed: the price
 * the points are worked out against has changed. `own` is the buyer's own email where the page has it (a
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
    if ('error' in got) return setSaid(WHY[got.error] ?? 'That could not be checked. Try again.')
    setPromo(got.promo)
    onChange?.(got.promo)
  }
  const clear = () => {
    setPromo(null)
    setText('')
    setSaid('')
    onChange?.(null)
  }
  return { text, type: (next) => (setText(next), setSaid('')), promo, sent: promo ? (promo.kind === 'code' ? promo.code : promo.email) : undefined, said, busy, apply, clear }
}

/** The field, and in its place what was taken once something has been: a code and what it takes off, or who
 * sent them, with the way to take it back. `className` is the dress of whichever checkout it is in. */
export function PromoField({ entered, className = '' }: { entered: Entered; className?: string }) {
  const id = useId()
  const { promo } = entered
  if (promo)
    return (
      <p className={`ui-promo is-on ${className}`.trim()} role="status" data-promo={promo.kind}>
        <span>
          {promo.kind === 'code' ? (
            <>
              Code <b>{promo.code}</b> · {promo.percent}% off
            </>
          ) : (
            <>
              Referred by <b>{promo.email}</b>
            </>
          )}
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
