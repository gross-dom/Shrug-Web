import { useEffect, useRef, useState } from 'react'
import { fmtCents, POINTS, postageCents, type Product } from '../shared/rules'
import type { Asked, Backend, Placed } from './backend'
import { CHANNEL, type Told } from './told'

// Taking the dollars (Dom, 2 Dec: "Pay with Apple Pay / Pay with card should be on one line, and we should be
// using Apple Design system for the Pay with apple pay button… Obviously use dark/light mode where relevant";
// and "once the user clicks 'pay with card' we should pop open a Stripe checkout page. The screen on the right
// will show a 'Complete on Stripe' page (like when a 3DS verification is happening) and wait for completion
// before showing the It's yours payment completed step").
//
// So checkout is one page, with nothing to fill in, and its two ways to pay on one line, as wide and as tall as
// each other, with the same corners: Apple Pay at the left, "Pay with card" at the right.
//
// - Apple Pay is Apple's own button (`<apple-pay-button>`, from Apple's apple-pay-sdk.js, fetched only once a
//   checkout is drawn), as Apple's guidelines ask: never a drawing of the mark. It is black on a pale page and
//   white on a dark one, type "pay", in US English, as tall as the button beside it, to Apple's least size and
//   with its corners. Where Apple's script cannot be had (offline, blocked, a browser it does not serve), a
//   button of the same shape and colour says "Pay with Apple Pay" in type, with no mark drawn. On the live site
//   pressing it shows the wallet's sheet by Stripe (a payment request on Apple Pay alone, and the payment
//   begun by the store, api/pay.ts); on a device with no Apple Pay it is not shown, and the card is the one way.
//   In the demo it is the demo's stand-in for a wallet (a wallet's sheet is finished only by a payment a server
//   has begun): the order is placed as the wallet would place it.
// - "Pay with card" opens a window, in the press itself (so that no browser stops it), where Stripe's own
//   checkout page takes the card (a Checkout Session the store makes: api/pay.ts), and the column waits on a
//   page of its own, "Complete on Stripe" (`useCardWindow`, `Waiting`), until the window says it is done
//   (stripe.tsx). In the demo the window is the store's own stand-in for Stripe's page.
//
// The order form of 2002 (src/apps/EraOrder.tsx, `ownAddress`) asks for everything itself: there it is one
// button that says what is to be paid, which in the demo places the order, and on the live site opens the same
// window. (The card step that was here, with Stripe's Elements in place, is gone: Stripe's script is fetched
// now only for the live site's Apple Pay.)

interface Props {
  backend: Backend
  product: Product
  option: string
  /** How many of it (a book can be bought several at once): one, for anything else. */
  count: number
  points: number
  /** A code or a referral email that was entered and accepted: it goes with the order, and the store reads it again. */
  promo?: string
  /** What is to be paid, in cents. The server works it out again for itself; this is only what is shown. */
  cents: number
  /** The live site's publishable key, for its Apple Pay (Stripe's payment request). None in the demo. */
  stripeKey: string
  /** It is posted: the wallet's sheet, and Stripe's page, ask where it goes. */
  ships?: boolean
  /** Nobody is logged in: the payment makes their account, from the email it is given. */
  visiting?: boolean
  /** A visitor's email and name, where the page asks them itself (the phone's tray, 2002's form). Not given on
   * the desk's checkout, which asks nothing: Stripe's page asks them, and a wallet gives them. */
  email?: string
  name?: string
  /** The page's own handle on the card's window, where the page draws the waiting itself (its heading and its way
   * back are the page's). Without one, the waiting is drawn here, with a heading of its own. */
  card?: CardWindow
  onDone: (placed: Placed) => void
  onError: (said: string) => void
  /** It is drawn on a pale ground (the phone's tray, and 2002's form): Apple Pay's button in black. */
  pale?: boolean
  /** The page asks for the address itself, in a field of its own (the order form of 2002: apps/EraOrder.tsx): one
   * button that says what is to be paid, and pressed with no address typed it says that one is needed. */
  ownAddress?: boolean
  /** That field's address, once it is one. */
  shipTo?: string
  needsAddress?: boolean
}

const WHY: Record<string, string> = {
  offline: 'No connection. Nothing was taken.',
  // (the sum the store works out is not the one the page showed. With points it is their balance that has
  // moved; with points off, shared/rules.ts, it can only be the price)
  points: POINTS ? 'Your points have changed since this was opened. Go back and open it again.' : 'The price has changed since this was opened. Go back and open it again.',
  'sold-out': 'The last one has just gone.',
  unpaid: 'The payment did not go through. Nothing was taken.',
  already: 'You already have this.',
  address: 'Add where to send it first.',
  email: 'Add your email for the receipt first.',
  name: 'Add your name first.',
  // (what was entered was taken when it was applied, and is not one of Shrug's now that the order is placed)
  promo: 'That code or referral email isn’t one we know. Remove it and try again. Nothing was taken.',
  own: 'A referral is someone else’s email. Remove it and try again. Nothing was taken.',
}
const anEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim())
export const whyNot = (error: string) => WHY[error] ?? 'That did not work. Nothing was taken.'

/** A visitor is asked their name and their email over the ways to pay, where the page asks them itself: a wallet
 * needs both (whose account it is, and where the receipt goes). What is missing is said in the order the page
 * asks for it. */
const visitorWants = (email: string | undefined, name: string | undefined): string => (email === undefined ? '' : !(name ?? '').trim() ? whyNot('name') : !anEmail(email) ? whyNot('email') : '')

/** What the demo's stand-in for a wallet gives, for a visitor on a page that asks nothing (the desk's checkout):
 * the demo's sample member's name and address (demo.ts), as Apple Pay would give the buyer's own. */
const WALLET = { email: 'sample@example.com', name: 'Sample Member' }

// ---- The page it is on: dark or pale

/** Whether the page the buttons are on is dark: the store's own look (dark, unless the desk is light:
 * html[data-look='light']), or the colour it is drawn in (a chair's: html[data-tint]). A pale tray is pale. It is
 * followed as it changes (the desk turned light or dark while checkout is open). */
export function useDark(pale?: boolean): boolean {
  const read = () => {
    if (pale || typeof document === 'undefined') return false
    const root = document.documentElement
    const tint = root.getAttribute('data-tint')
    return tint ? tint === 'dark' : root.getAttribute('data-look') !== 'light'
  }
  const [dark, setDark] = useState(read)
  useEffect(() => {
    if (pale) return
    const watch = new MutationObserver(() => setDark(read()))
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-look', 'data-tint'] })
    setDark(read())
    return () => watch.disconnect()
  }, [pale]) // eslint-disable-line react-hooks/exhaustive-deps
  return dark
}

// ---- Apple's button

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      'apple-pay-button': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & { class?: string; buttonstyle?: string; type?: string; locale?: string }
    }
  }
}

/** Apple's script for its button (Apple: "Displaying Apple Pay buttons using JavaScript"). */
export const APPLE_SDK = 'https://applepay.cdn-apple.com/jsapi/1.latest/apple-pay-sdk.js'
let apple: Promise<boolean> | null = null
/** Apple's button, once Apple's script has defined it: true; false where the script cannot be had, or does not
 * define it within a few seconds. (Where it could not be had, the next checkout asks again.) */
const appleButton = () =>
  (apple ??= new Promise<boolean>((resolve) => {
    if (typeof customElements === 'undefined') return resolve(false)
    if (customElements.get('apple-pay-button')) return resolve(true)
    const script = Object.assign(document.createElement('script'), { src: APPLE_SDK, async: true })
    const late = setTimeout(() => resolve(false), 5000)
    script.onload = () => void customElements.whenDefined('apple-pay-button').then(() => (clearTimeout(late), resolve(true)))
    script.onerror = () => {
      clearTimeout(late)
      apple = null
      script.remove()
      resolve(false)
    }
    document.head.append(script)
  }))

/** Apple Pay: Apple's own button, or, where it cannot be had, one of its shape and colour in words. Until Apple's
 * script has answered, the button's room is kept, in its colour, with nothing in it. */
function ApplePay({ dark, busy, onPress }: { dark: boolean; busy: boolean; onPress: () => void }) {
  const [is, setIs] = useState<'coming' | 'apple' | 'words'>(() => (typeof customElements !== 'undefined' && customElements.get('apple-pay-button') ? 'apple' : 'coming'))
  useEffect(() => {
    let gone = false
    void appleButton().then((ok) => !gone && setIs(ok ? 'apple' : 'words'))
    return () => {
      gone = true
    }
  }, [])
  // (white on a dark page, black on a pale one: Apple's own rule for its button's style)
  const style = dark ? 'white' : 'black'
  if (is === 'apple') return <apple-pay-button class="pay-apple" buttonstyle={style} type="pay" locale="en-US" data-style={style} aria-disabled={busy || undefined} onClick={busy ? undefined : onPress} />
  return (
    <button type="button" className="pay-apple pay-apple--words" data-style={style} data-busy={busy || undefined} disabled={busy || is === 'coming'} aria-label={is === 'coming' ? 'Pay with Apple Pay' : undefined} onClick={onPress}>
      {is === 'words' ? 'Pay with Apple Pay' : ''}
    </button>
  )
}

// ---- Stripe, for the live site's Apple Pay

type StripeJs = (key: string) => any
let loading: Promise<StripeJs> | null = null
/** Stripe's own script, fetched from Stripe the first time it is wanted. (Where it cannot be had, the next try
 * fetches it afresh.) */
const stripeJs = () =>
  (loading ??= new Promise<StripeJs>((resolve, reject) => {
    const script = Object.assign(document.createElement('script'), { src: 'https://js.stripe.com/v3/', async: true })
    script.onload = () => ((window as any).Stripe ? resolve((window as any).Stripe) : reject(new Error('Stripe')))
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new Error('Stripe'))
    }
    document.head.append(script)
  }))

/** The live site's Apple Pay: a payment request of Stripe's on Apple Pay alone, made as checkout is drawn, and
 * shown by Apple's button (Stripe: "use your own button"; the button is Apple's). `can` is whether this device has
 * Apple Pay (null until Stripe has said). The payment is begun by the store, at the store's price, once the sheet
 * has a card; what the sheet gives (the payer's email and name, where it goes) goes with it. */
function useWallet(props: Props, stripeKey: string) {
  const [can, setCan] = useState<boolean | null>(stripeKey ? null : false)
  const request = useRef<any>(null)
  const now = useRef(props)
  now.current = props
  const label = (p: Props) => p.product.name + (p.option ? `, ${p.option.replace(/\s#[0-9a-f]{3,8}$/i, '')}` : '') + (p.count > 1 ? ` × ${p.count}` : '')
  useEffect(() => {
    if (!stripeKey) return
    let gone = false
    stripeJs()
      .then((Stripe) => {
        if (gone) return
        const stripe = Stripe(stripeKey)
        const p = now.current
        const postage = postageCents(p.product)
        const pr = stripe.paymentRequest({
          country: 'US',
          currency: 'usd',
          total: { label: 'Shrug', amount: p.cents },
          displayItems: [{ label: label(p), amount: p.cents - postage }, ...(postage ? [{ label: 'Shipping', amount: postage }] : [])],
          requestPayerEmail: !!p.visiting,
          requestPayerName: !!p.visiting,
          requestShipping: !!p.ships,
          ...(p.ships ? { shippingOptions: [{ id: 'post', label: 'Shipping', detail: '', amount: 0 }] } : {}),
          disableWallets: ['googlePay', 'link', 'browserCard'],
        })
        pr.on('paymentmethod', async (ev: any) => {
          const q = now.current
          const started = await q.backend.pay({ product: q.product.id, option: q.option, count: q.count, points: q.points, promo: q.promo, ...(q.visiting ? { email: (ev.payerEmail ?? '').trim(), name: (ev.payerName ?? '').trim(), wallet: true } : {}) })
          if ('error' in started || !('clientSecret' in started)) return ev.complete('fail'), q.onError(whyNot('error' in started ? started.error : 'server'))
          // (the price was changed between the page being drawn and now: nothing is taken at a price that was not shown)
          if (started.cents !== q.cents) return ev.complete('fail'), q.onError(whyNot('points'))
          const to = ev.shippingAddress
          const shipping = to ? { name: to.recipient ?? '', address: { line1: to.addressLine?.[0] ?? '', line2: to.addressLine?.[1] ?? '', city: to.city ?? '', state: to.region ?? '', postal_code: to.postalCode ?? '', country: to.country ?? '' } } : undefined
          const first = await stripe.confirmCardPayment(started.clientSecret, { payment_method: ev.paymentMethod.id, ...(shipping ? { shipping } : {}) }, { handleActions: false })
          if (first.error) return ev.complete('fail'), q.onError(first.error.message ?? whyNot('unpaid'))
          ev.complete('success')
          let intent = first.paymentIntent
          // (a bank that asks for more is asked by Stripe, after the sheet)
          if (intent?.status === 'requires_action') {
            const more = await stripe.confirmCardPayment(started.clientSecret)
            if (more.error) return q.onError(more.error.message ?? whyNot('unpaid'))
            intent = more.paymentIntent
          }
          const placed = await q.backend.paid(intent?.id ?? started.payment, { product: q.product.id, option: q.option, count: q.count, points: q.points, promo: q.promo })
          if ('error' in placed) q.onError(whyNot(placed.error))
          else q.onDone(placed)
        })
        void pr.canMakePayment().then((has: any) => !gone && setCan(!!has?.applePay))
        request.current = pr
      })
      .catch(() => !gone && setCan(false))
    return () => {
      gone = true
      request.current = null
    }
  }, [stripeKey, props.ships, props.visiting]) // eslint-disable-line react-hooks/exhaustive-deps
  // (a code taken or removed changes the sum: the sheet is told, while it is not showing)
  useEffect(() => {
    const p = now.current
    const postage = postageCents(p.product)
    try {
      request.current?.update({ total: { label: 'Shrug', amount: p.cents }, displayItems: [{ label: label(p), amount: p.cents - postage }, ...(postage ? [{ label: 'Shipping', amount: postage }] : [])] })
    } catch {
      // (it is showing: what it shows was begun with, and the store checks the sum again before anything is taken)
    }
  }, [props.cents]) // eslint-disable-line react-hooks/exhaustive-deps
  /** Shows the wallet's sheet: in the press itself, as Apple asks. */
  const show = () => request.current?.show()
  return { can, show }
}

// ---- The card's window

/** How the card's payment stands: the two ways to pay (`pay`), waiting on the window (`waiting`), or waiting on
 * a window the browser would not open (`blocked`). `missed`: the window was closed, or left by Stripe's own way
 * back, without paying. */
export interface CardWindow {
  at: 'pay' | 'waiting' | 'blocked'
  missed: boolean
  /** Opens the window, in the press, and begins the payment on Stripe's page. */
  open: (asked: Asked) => void
  /** "Open the window again": brings it forward, or opens it afresh where it was closed or never opened. */
  again: () => void
  /** "Cancel": closes the window and goes back to the two ways. */
  cancel: () => void
}

/** The window's name: a second press brings the same one forward. */
const NAME = 'shrug-stripe'
/** About 500 by 760, in the middle of the screen. */
const features = () => {
  const s = window.screen as Screen & { availLeft?: number; availTop?: number }
  const w = 500
  const h = 760
  const left = Math.max(0, Math.round((s.availLeft ?? 0) + (s.availWidth - w) / 2))
  const top = Math.max(0, Math.round((s.availTop ?? 0) + (s.availHeight - h) / 2))
  return `popup=yes,width=${w},height=${h},left=${left},top=${top}`
}
/** What an empty window says while Stripe's page is asked for. */
function waitIn(win: Window, dark: boolean) {
  try {
    win.document.title = 'Checkout'
    const body = win.document.body
    body.style.cssText = `margin:0;height:100vh;display:grid;place-items:center;font:400 15px/1.4 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:${dark ? '#0c0c0d' : '#fff'};color:${dark ? '#a1a1a8' : '#6e6e73'}`
    body.textContent = 'One moment…'
  } catch {
    // (it is on Stripe's page already, which is not this site's to write in)
  }
}

/** The card's window, and the waiting for it. `look`: how the page that opens it is drawn. */
export function useCardWindow(backend: Backend, onDone: (placed: Placed) => void, onError: (said: string) => void, dark: boolean): CardWindow {
  const [at, setAt] = useState<CardWindow['at']>('pay')
  const [missed, setMissed] = useState(false)
  const win = useRef<Window | null>(null)
  const url = useRef('')
  const session = useRef('')
  const asked = useRef<Asked>({ product: '' })
  const asking = useRef(false)
  const live = useRef(true)
  const told = useRef({ onDone, onError })
  told.current = { onDone, onError }
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])

  /** Back to the two ways, saying (quietly) where the window went without paying. */
  const back = (wasMissed: boolean) => {
    session.current = ''
    url.current = ''
    setAt('pay')
    setMissed(wasMissed)
  }
  /** The store is asked for the session's order: paid, it is the receipt; not, the window was left without paying.
   * Asked once at a time; and only for the session that is being waited on. */
  const check = async (said: 'paid' | 'closed') => {
    const id = session.current
    if (!id || asking.current) return
    asking.current = true
    const placed = await backend.paid(id, asked.current)
    asking.current = false
    if (!live.current || session.current !== id) return
    if (!('error' in placed)) {
      session.current = ''
      url.current = ''
      if (win.current && !win.current.closed) win.current.close()
      win.current = null
      setAt('pay')
      setMissed(false)
      return told.current.onDone(placed)
    }
    // (Stripe said it was paid, and the store cannot say so: what the store says is said. Closed without paying, quietly)
    if (said === 'paid' && placed.error !== 'unpaid') {
      back(false)
      return told.current.onError(whyNot(placed.error))
    }
    if (said === 'closed' || (win.current?.closed ?? true)) back(true)
  }

  // What the window says, by the channel and by a message to this page (this site's alone)
  useEffect(() => {
    const heard = (said: Told | undefined) => {
      if (said?.kind !== 'shrug:pay' || !session.current) return
      if (said.session && said.session !== session.current) return
      if (said.paid) void check('paid')
      // (Stripe's own way back, or a payment that did not go through: the store is asked all the same)
      else void check('closed')
    }
    let channel: BroadcastChannel | null = null
    try {
      channel = new BroadcastChannel(CHANNEL)
      channel.onmessage = (e) => heard(e.data)
    } catch {
      channel = null
    }
    const message = (e: MessageEvent) => e.origin === window.location.origin && heard(e.data)
    window.addEventListener('message', message)
    // A window closed by whoever is paying, with or without paying: the store is asked which
    const watch = setInterval(() => {
      if (session.current && win.current?.closed) void check('closed')
    }, 400)
    return () => {
      channel?.close()
      window.removeEventListener('message', message)
      clearInterval(watch)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /** Begins the payment on Stripe's page, and sends the window there. */
  const begin = async (wanted: Asked) => {
    const started = await backend.checkout(wanted, dark ? 'dark' : 'light')
    if (!live.current) return
    if ('error' in started) {
      if (win.current && !win.current.closed) win.current.close()
      win.current = null
      back(false)
      return told.current.onError(whyNot(started.error))
    }
    session.current = started.session
    url.current = started.url
    if (win.current && !win.current.closed) win.current.location.replace(started.url)
  }
  const open = (wanted: Asked) => {
    told.current.onError('')
    setMissed(false)
    asked.current = wanted
    session.current = ''
    url.current = ''
    // (opened at once, in the press, with nothing in it: a browser stops a window opened after an answer has been waited for)
    const opened = window.open('', NAME, features())
    win.current = opened
    if (opened) waitIn(opened, dark)
    setAt(opened ? 'waiting' : 'blocked')
    void begin(wanted)
  }
  const again = () => {
    if (win.current && !win.current.closed) return win.current.focus()
    const opened = window.open(url.current || '', NAME, features())
    win.current = opened
    if (opened && !url.current) waitIn(opened, dark)
    setAt(opened ? 'waiting' : 'blocked')
  }
  const cancel = () => {
    if (win.current && !win.current.closed) win.current.close()
    win.current = null
    back(false)
  }
  return { at, missed, open, again, cancel }
}

/** The column while the window is open: what to do there, a quiet spinner, and the two ways out. Its heading is
 * the page's ("Complete on Stripe"), or, where `titled`, its own. */
export function Waiting({ card, titled }: { card: CardWindow; titled?: boolean }) {
  return (
    <div className="pay-waiting" data-at={card.at}>
      {titled && <h2 className="t-h2">Complete on Stripe</h2>}
      {card.at === 'blocked' ? (
        <>
          <p className="t-words" role="status">
            Your browser didn’t open the window to pay in.
          </p>
          <button type="button" className="ui-btn" onClick={card.again}>
            Open the window
          </button>
        </>
      ) : (
        <>
          <p className="t-words" role="status">
            Finish paying in the window that opened. This page moves on once you have.
          </p>
          <span className="pay-spin" aria-hidden="true" />
          <button type="button" className="ui-btn sec" onClick={card.again}>
            Open the window again
          </button>
        </>
      )}
      <button type="button" className="ui-link quiet pay-cancel" onClick={card.cancel}>
        Cancel
      </button>
    </div>
  )
}

// ---- The two ways to pay

export function Pay(props: Props) {
  const { backend, product, option, count, points, promo, cents, stripeKey, visiting, email, name, onDone, onError, pale, ownAddress, shipTo, needsAddress } = props
  const dark = useDark(pale)
  const own = useCardWindow(backend, onDone, onError, dark)
  const card = props.card ?? own
  const wallet = useWallet(props, stripeKey)
  const [busy, setBusy] = useState(false)
  // (the demo's: Apple Pay is its stand-in, and the card's window is its stand-in for Stripe's page)
  const demo = !stripeKey
  // Back from the waiting, however (Cancel, the arrow, the window closed), the keyboard is on "Pay with card",
  // where it was when the window was opened
  const cardButton = useRef<HTMLButtonElement>(null)
  const was = useRef(card.at)
  useEffect(() => {
    if (was.current !== 'pay' && card.at === 'pay') cardButton.current?.focus({ preventScroll: true })
    was.current = card.at
  }, [card.at])

  /** What is asked of the store, for either way. */
  const asked = (): Asked => ({ product: product.id, option, count, points, promo, ...(visiting && email !== undefined ? { email: email.trim(), name: (name ?? '').trim() } : {}), ...(ownAddress && shipTo ? { shipTo } : {}) })

  /** Apple Pay. In the demo, the stand-in's order; on the live site, the wallet's sheet. */
  const byWallet = async () => {
    const wants = visiting ? visitorWants(email, name) : ''
    if (wants) return onError(wants)
    if (!demo) return wallet.show()
    setBusy(true)
    onError('')
    // (Apple Pay brings the address saved in it: the demo's store makes one up to keep, as the real one keeps Apple Pay's own)
    const placed = await backend.paid('demo', { ...asked(), wallet: true, ...(visiting && email === undefined ? WALLET : {}) })
    setBusy(false)
    if ('error' in placed) onError(whyNot(placed.error))
    else onDone(placed)
  }
  /** "Pay with card": the window, opened in the press. */
  const byCard = () => card.open(asked())

  if (ownAddress) {
    // 2002's form: one button, which in the demo places the order with the address typed there
    const pay = async () => {
      const wants = visiting ? visitorWants(email, name) : ''
      if (wants) return onError(wants)
      if (needsAddress && !shipTo) return onError(whyNot('address'))
      if (!demo) return byCard()
      setBusy(true)
      onError('')
      const placed = await backend.paid('demo', asked())
      setBusy(false)
      if ('error' in placed) onError(whyNot(placed.error))
      else onDone(placed)
    }
    return card.at !== 'pay' ? (
      <Waiting card={card} titled />
    ) : (
      <button type="button" className="ui-btn" data-busy={busy || undefined} disabled={busy} onClick={() => void pay()}>
        Pay {fmtCents(cents)}
      </button>
    )
  }

  if (card.at !== 'pay') return <Waiting card={card} titled={!props.card} />
  // (on the live site, a device with no Apple Pay has no Apple Pay button: the card is the one way)
  const withWallet = demo || wallet.can !== false
  return (
    <>
      {card.missed && (
        <p className="pay-missed" role="status">
          The payment wasn’t completed. Nothing was taken.
        </p>
      )}
      <div className="pay-ways" data-one={!withWallet || undefined}>
        {withWallet && <ApplePay dark={dark} busy={busy || wallet.can === null} onPress={() => void byWallet()} />}
        <button type="button" className="ui-btn sec pay-by-card" ref={cardButton} disabled={busy} onClick={byCard}>
          Pay with card
        </button>
      </div>
    </>
  )
}
