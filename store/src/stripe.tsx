import { useEffect, useRef, useState } from 'react'
import { fmtCents } from '../shared/rules'
import { NO_ADDRESS, linesOf, whole as wholeAddress } from '../shared/address'
import { AddressFields } from './address'
import { payStandIn, standIn } from './demo'
import { tell } from './told'
import type { Address } from '../shared/rules'

// The window "Pay with card" opens (Dom, 2 Dec: "once the user clicks 'pay with card' we should pop open a Stripe
// checkout page… The screen on the right will show a 'Complete on Stripe' page… and wait for completion before
// showing the It's yours payment completed step"). The page that opened it waits (Pay.tsx, `useCardWindow`), and
// is told, in the same browser, once the window is done (told.ts): only which session it was and whether it is
// paid; the order itself is asked of the store by the page that opened the window (`Backend.paid`).
//
// Two pages of the store's own are opened in that window, by its address:
// - `?returned=paid&session_id=…` and `?returned=cancelled`: where Stripe's own page sends the window back (the
//   live site: api/pay.ts makes the session with them). It asks the store whether the session is paid (which
//   makes the order, once), tells the page that opened it, and closes itself.
// - `?checkout=…`: the demo's stand-in for Stripe's page. The demo has no server and no Stripe, so its window is a
//   plain page of the store's, in the store's own look and none of Stripe's: what is being paid for and what it
//   comes to, what Stripe's page would ask (an email; the name and address it goes to, for a thing that is posted),
//   and one button. Pressed, the demo's order is placed with what was given (demo.ts, `payStandIn`), the page that
//   opened it is told, and the window closes.

/** Closes the window, a moment after it has told: a window a script opened can be closed by it. */
const closeSoon = () => setTimeout(() => window.close(), 120)

/** Where Stripe's own page sends the window back. */
function Returned({ paid, session }: { paid: boolean; session: string | null }) {
  const [said, setSaid] = useState('One moment…')
  useEffect(() => {
    let gone = false
    void (async () => {
      let is = false
      if (paid && session) {
        try {
          const res = await fetch(`/api/pay?session=${encodeURIComponent(session)}`, { credentials: 'same-origin', cache: 'no-store' })
          is = !!((await res.json().catch(() => null)) as { paid?: boolean } | null)?.paid
        } catch {
          is = false
        }
      }
      if (gone) return
      tell({ session, paid: is })
      setSaid(is ? 'Paid. You can close this window.' : 'Not paid. You can close this window.')
      closeSoon()
    })()
    return () => {
      gone = true
    }
  }, [paid, session])
  return (
    <main className="up sx">
      <p className="t-words" role="status">
        {said}
      </p>
    </main>
  )
}

/** The demo's stand-in for Stripe's checkout page. */
function StandIn({ session }: { session: string }) {
  const kept = useRef(standIn(session)).current
  const [email, setEmail] = useState(kept?.email ?? '')
  const [to, setTo] = useState<Address>({ ...NO_ADDRESS, name: kept?.name ?? '' })
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState('')
  const [paid, setPaid] = useState(false)
  useEffect(() => {
    document.title = 'Checkout · Shrug VIP'
  }, [])
  if (!kept)
    return (
      <main className="up sx">
        <p className="t-words">This payment can’t be found. Close this window and try again.</p>
      </main>
    )
  const mailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const pay = async () => {
    setShown(true)
    if (!mailOk) return setSaid('Enter your email.')
    if (kept.ships && !wholeAddress(to)) return setSaid('')
    setBusy(true)
    setSaid('')
    const placed = await payStandIn(session, { email: email.trim(), name: kept.ships ? to.name.trim() : '', shipTo: kept.ships ? linesOf(to) : '' })
    setBusy(false)
    if ('error' in placed) return setSaid(placed.error === 'unpaid' ? 'The payment did not go through. Nothing was taken.' : placed.error === 'sold-out' ? 'The last one has just gone. Nothing was taken.' : 'That did not work. Nothing was taken.')
    setPaid(true)
    tell({ session, paid: true })
    closeSoon()
  }
  return (
    <main className="up sx" aria-label="Checkout">
      {/* (its first line says what it is: Dom's page asks for Stripe's own, which the demo has none of) */}
      <p className="sx-demo">This is the demo’s stand-in for Stripe’s checkout page. No card is asked for, and nothing is charged.</p>
      {/* What is being bought, as the store's checkout page drew it: its small picture, its name, and which one it is
          under the name, with what it comes to at the row's right (Dom, 2 Dec: "This should include the image of the
          product at the top, in a similar way to how we have it designed in the current 'checkout' page") */}
      <div className="sx-what ui-item">
        {kept.shown?.picture && (
          <span className="ui-thumb lg">
            <img src={kept.shown.picture} alt="" />
          </span>
        )}
        <div className="sx-names">
          <h1 className="sx-name">{kept.shown?.name ?? kept.what}</h1>
          {kept.shown?.sub && <span className="t-sm t-2">{kept.shown.sub}</span>}
        </div>
        <b className="sx-sum">{fmtCents(kept.cents)}</b>
      </div>
      {paid ? (
        <p className="t-words" role="status">
          Paid. This window will close.
        </p>
      ) : (
        <>
          <label className="ui-field">
            <span className="sr">Email</span>
            <input className="ui-in" type="email" name="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="Email" value={email} aria-invalid={shown && !mailOk ? true : undefined} onChange={(e) => (setEmail(e.target.value), setSaid(''))} />
          </label>
          {kept.ships && <AddressFields value={to} shown={shown} onChange={(next) => (setTo(next), setSaid(''))} />}
          {said && (
            <p className="ui-note" role="alert">
              {said}
            </p>
          )}
          <button type="button" className="ui-btn" data-busy={busy || undefined} disabled={busy} onClick={() => void pay()}>
            Pay {fmtCents(kept.cents)}
          </button>
        </>
      )}
    </main>
  )
}

/** Which of the two pages this window is, by its address; or null, for the store itself. The look it is drawn in
 * is the page's that opened it (the stand-in's `look`). */
export function windowPage(): JSX.Element | null {
  const asked = new URLSearchParams(window.location.search)
  const checkout = asked.get('checkout')
  const returned = asked.get('returned')
  if (checkout) {
    const look = standIn(checkout)?.look ?? asked.get('look')
    if (look === 'light') document.documentElement.setAttribute('data-look', 'light')
    return <StandIn session={checkout} />
  }
  if (returned) return <Returned paid={returned === 'paid'} session={asked.get('session_id')} />
  return null
}
