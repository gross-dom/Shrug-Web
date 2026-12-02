import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { fmtCents, POINTS, postageCents, type Address, type Product } from '../shared/rules'
import { linesOf, partsOf } from '../shared/address'
import type { Asked, Backend, Failed, Placed } from './backend'

// Taking the dollars (Dom, 1 Dec, late: "In all of the product checkout experiences, we are going for the main
// page with Pay with Apple button and pay with card. If the user chooses pay with card we should use a Stripe
// Optimised Checkout Suite (within the product) so that we're relying on their checkout system and also their
// design system. Make this as seamless as possible within the existing interface.")
//
// So every checkout has two pages, in the one place. The first is the two ways and nothing to fill in: Apple
// Pay (for real, Stripe's Express Checkout Element: Apple Pay, or Google Pay or Link where a device has those),
// and under it "Pay with card", a plain button as wide. "Pay with card" turns the same panel to the card step,
// with the page's one back button leading back to the two ways. The card step is Stripe's own, all of it, in
// the order Stripe sets its pieces out: its Link Authentication Element (the email, and their Link account's
// address and card where they have one), its Address Element in shipping mode for a thing that is posted, and
// its Payment Element; then one button of ours that says what it will charge, asleep until Stripe says the
// form is complete. Stripe's pieces are dressed (its Appearance API) from the page they are on, read from the
// page itself as they are made, so that they sit in a dark store or a pale tray as if drawn for it. What its
// Address Element collects is where the order goes: it is `shipping` on the payment, which the store reads
// back when the payment arrives, as it reads Apple Pay's (api/_lib/orders.ts, `settle`).
//
// Three ways it is drawn, by what it is given:
// - a publishable key from the store (`stripeKey`): the live site. Stripe takes the money.
// - none from the store, but one given to the build (VITE_STRIPE_PUBLISHABLE_KEY): the demo, showing Stripe's
//   real card step. Stripe's pieces are made in its deferred mode (an amount and a currency, no payment yet,
//   which needs no server), checked with `elements.submit()` when the button is pressed, and then nothing more:
//   nothing is confirmed and nothing is charged, and the demo's order is placed as the demo places it. (Its
//   Apple Pay stays the demo's stand-in: a wallet's sheet is finished only by a payment a server has begun.)
// - neither: the demo as it is. A stand-in for the card step, the same three parts in the same order drawn
//   with the page's own fields, so that its size, its way back, its button and its finish can be seen.
//
// The order form of 2002 (src/apps/EraOrder.tsx, `ownAddress`) asks for everything itself, and pays by card
// with no step: there it is one button that says what is to be paid.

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
  stripeKey: string
  /** It is posted: the card step asks where it goes. */
  ships?: boolean
  /** The address typed in the stand-in's fields for where it goes ('' until it is a whole one); in 2002, its own field's. */
  shipTo: string
  /** It is posted and there is no address on file. (Apple Pay gives its own, and the first one given is kept.) */
  needsAddress: boolean
  /** The address on file, which Stripe's own fields for where it goes begin with. */
  onFile?: string
  /** A visitor's email, for the receipt and for the account the payment makes. Not given for a member. */
  email?: string
  /** A visitor's name, which that account is under. */
  name?: string
  /** A member's email: the card step's email begins with it. */
  knownEmail?: string
  /** A member's name: Stripe's fields for where it goes begin with it, where there is no address on file. */
  knownName?: string
  /** The card step is open. */
  byCard: boolean
  onCard: () => void
  /** Back to the ways to pay. */
  onOptions: () => void
  /** The stand-in's fields for where it goes, as the page draws its own (address.tsx; the phone's box). */
  address: ReactNode
  /** What the page has to say over the card step's button (a payment that did not go through). */
  note?: ReactNode
  onDone: (placed: Placed) => void
  onError: (said: string) => void
  /** It is drawn on a pale ground (the phone's tray, and 2002's form): Apple Pay's button in black, and the stand-in's fields as the tray draws its own. */
  pale?: boolean
  /** The page asks for the address itself, in a field of its own (the order form of 2002: apps/EraOrder.tsx):
   * one button that says what is to be paid, and pressed with no address typed it says that one is needed. */
  ownAddress?: boolean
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

/** The publishable key the demo is built with, to show Stripe's real card step (see above). Read here and
 * nowhere else. Only a publishable key is taken: anything else given there is not used. */
const REHEARSAL_KEY = (() => {
  const given = ((import.meta as { env?: Record<string, string | undefined> }).env?.VITE_STRIPE_PUBLISHABLE_KEY ?? '').trim()
  return /^pk_(test|live)_[A-Za-z0-9]+$/.test(given) ? given : ''
})()

/** What the demo says once, under the card step's button: in its usual quiet manner, and no more. */
const DEMO_SAYS = 'Demo: nothing is charged. On the live site, card details are taken by Stripe.'

/** A visitor is asked their name and their email over the ways to pay: either way needs both (whose account it
 * is, and where the receipt goes). What is missing is said in the order the page asks for it. */
const visitorWants = (email: string | undefined, name: string | undefined): string => (email === undefined ? '' : !(name ?? '').trim() ? whyNot('name') : !anEmail(email) ? whyNot('email') : '')

/** A field of the page's own, as the page draws its fields: the store's (`ui-in`), or the phone's tray's. */
function Field({ pale, says, more, value, onValue, box }: { pale?: boolean; says: string; more: React.InputHTMLAttributes<HTMLInputElement>; value: string; onValue: (text: string) => void; box?: string }) {
  return (
    <label className={`${pale ? 'co-field' : 'ui-field'}${box ? ` ${box}` : ''}`}>
      <span className={pale ? 'sr-only' : 'sr'}>{says}</span>
      <input className={pale ? undefined : 'ui-in'} placeholder={says} spellCheck={false} value={value} onChange={(e) => onValue(e.target.value)} {...more} />
    </label>
  )
}

/** The two ways, set out on the first page: Apple Pay (`wallet`: Stripe's own button, mounted in it; or the
 * stand-in's), and "Pay with card", as wide. With no wallet on this device, the card is the one way. */
function Ways({ hidden, back, wallet, busy, onWallet, onCard }: { hidden: boolean; back: boolean; wallet: ReactNode; busy: boolean; onWallet?: () => void; onCard: () => void }) {
  return (
    // (`data-back`: come back to from the card step, from the other side)
    <div className="pay-ways" hidden={hidden} data-back={back || undefined}>
      {wallet ?? (
        <button type="button" className="ui-btn" data-busy={busy || undefined} disabled={busy} onClick={onWallet}>
          Pay with Apple Pay
        </button>
      )}
      <button type="button" className="ui-btn sec" disabled={busy} onClick={onCard}>
        Pay with card
      </button>
    </div>
  )
}

/** The card step's button: what it will charge, asleep until the step is complete. */
const PayButton = ({ cents, ready, busy, onPay }: { cents: number; ready: boolean; busy: boolean; onPay: () => void }) => (
  <button type="button" className={`ui-btn pay-go${ready ? '' : ' off'}`} data-busy={busy || undefined} disabled={!ready || busy} onClick={onPay}>
    Pay {fmtCents(cents)}
  </button>
)

/** Opens the card step and, in the same press, puts the keyboard in the first thing it asks that is empty (on a
 * phone the keyboard stays up only for a field focused in the press itself). */
function openStep(onCard: () => void, step: { current: HTMLElement | null }) {
  flushSync(onCard)
  // (an apartment or suite is asked for, not wanted: it is passed over)
  const fields = [...(step.current?.querySelectorAll<HTMLInputElement>('input:not([name="address-line2"]), textarea, select') ?? [])]
  ;(fields.find((field) => !field.value) ?? fields[0])?.focus({ preventScroll: true })
}

// ---- The demo, with no Stripe: stand-ins

/** A card number as it is printed: in fours. */
const inFours = (typed: string) =>
  typed
    .replace(/\D/g, '')
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, '$1 ')
/** An expiry as MM / YY, from whatever digits are typed. */
const asExpiry = (typed: string) => {
  const digits = typed.replace(/\D/g, '').slice(0, 4)
  return digits.length > 2 ? `${digits.slice(0, 2)} / ${digits.slice(2)}` : digits
}
const cardWhole = (card: { number: string; expiry: string; code: string }) => {
  const [month, year] = card.expiry.split(' / ').map(Number)
  return card.number.replace(/\D/g, '').length >= 13 && !!month && month <= 12 && (year ?? 0) >= 0 && /^\d{2}$/.test(card.expiry.split(' / ')[1] ?? '') && /^\d{3,4}$/.test(card.code)
}

function DemoPay({ backend, product, option, count, points, promo, cents, ships, shipTo, needsAddress, email, name, knownEmail, byCard, onCard, address, note, onDone, onError, pale, ownAddress }: Props) {
  const [busy, setBusy] = useState(false)
  const step = useRef<HTMLDivElement>(null)
  // (the card step is drawn the first time it is opened, and kept from then: Back and on again finds it as it was left)
  const [opened, setOpened] = useState(byCard)
  if (byCard && !opened) setOpened(true)
  /** The card step's email: what was given over the ways to pay (a visitor's) or the member's own, until it is changed here. */
  const [mail, setMail] = useState<string | null>(null)
  const mailIs = mail ?? email ?? knownEmail ?? ''
  const [card, setCard] = useState({ number: '', expiry: '', code: '' })
  const visitor = email !== undefined
  const whole = anEmail(mailIs) && (!ships || !!shipTo) && cardWhole(card)

  /** `byCardNow`: it is the card that is paying, from the card step. Otherwise the stand-in for Apple Pay. */
  const pay = async (byCardNow: boolean) => {
    const wants = visitorWants(email, name)
    if (wants) return onError(wants)
    // (2002's form: the address is its own field's, and a card is the one way)
    if (ownAddress && needsAddress && !shipTo) return onError(whyNot('address'))
    setBusy(true)
    onError('')
    // (Apple Pay brings the address saved in it: the demo's stand-in for it says so, and the demo's store
    // makes one up to keep, as the real one keeps Apple Pay's own)
    const placed = await backend.paid('demo', {
      product: product.id,
      option,
      count,
      points,
      promo,
      shipTo: (byCardNow || ownAddress) && shipTo ? shipTo : undefined,
      ...(!byCardNow && !ownAddress ? { wallet: true } : {}),
      ...(visitor ? { email: (byCardNow ? mailIs : email!).trim(), name: (name ?? '').trim() } : {}),
    })
    setBusy(false)
    if ('error' in placed) onError(whyNot(placed.error))
    else onDone(placed)
  }

  if (ownAddress)
    return (
      <button type="button" className="ui-btn" data-busy={busy || undefined} disabled={busy} onClick={() => pay(true)}>
        Pay {fmtCents(cents)}
      </button>
    )
  const open = () => {
    const wants = visitorWants(email, name)
    if (wants) return onError(wants)
    onError('')
    setOpened(true)
    openStep(onCard, step)
  }
  return (
    <>
      <Ways hidden={byCard} back={opened} wallet={null} busy={busy} onWallet={() => pay(false)} onCard={open} />
      {opened && (
        <div className="pay-step" ref={step} hidden={!byCard} data-stand-in>
          <div className="pay-part pay-email">
            <Field pale={pale} says="Email" value={mailIs} onValue={setMail} more={{ type: 'email', name: 'email', inputMode: 'email', autoComplete: 'email', autoCapitalize: 'none', enterKeyHint: 'next' }} />
          </div>
          {ships && <div className="pay-part pay-ship">{address}</div>}
          <div className="pay-part pay-card" role="group" aria-label="Card">
            <Field pale={pale} says="Card number" box="pay-card__number" value={card.number} onValue={(text) => setCard({ ...card, number: inFours(text) })} more={{ name: 'card-number', inputMode: 'numeric', autoComplete: 'off', enterKeyHint: 'next' }} />
            <Field pale={pale} says="MM / YY" box="pay-card__expiry" value={card.expiry} onValue={(text) => setCard({ ...card, expiry: asExpiry(text) })} more={{ name: 'card-expiry', inputMode: 'numeric', autoComplete: 'off', enterKeyHint: 'next', 'aria-label': 'Expiry, month and year' }} />
            <Field pale={pale} says="CVC" box="pay-card__code" value={card.code} onValue={(text) => setCard({ ...card, code: text.replace(/\D/g, '').slice(0, 4) })} more={{ name: 'card-code', inputMode: 'numeric', autoComplete: 'off', enterKeyHint: 'done', 'aria-label': 'Security code' }} />
          </div>
          {note}
          <PayButton cents={cents} ready={whole} busy={busy} onPay={() => pay(true)} />
          <p className="pay-demo">{DEMO_SAYS}</p>
        </div>
      )}
    </>
  )
}

// ---- Stripe

type StripeJs = (key: string) => any
let loading: Promise<StripeJs> | null = null
/** Stripe's own script, fetched from Stripe the first time something is paid for. (Where it cannot be had, the
 * next try fetches it afresh.) */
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

/** A colour as the browser computes it, as red, green, blue and how opaque it is; null for none. */
const rgbaOf = (css: string): [number, number, number, number] | null => {
  const m = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)/.exec(css)
  if (!m) return null
  const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])
  return [Number(m[1]), Number(m[2]), Number(m[3]), a]
}
const hex = ([r, g, b]: number[]) => `#${[r, g, b].map((n) => Math.round(n!).toString(16).padStart(2, '0')).join('')}`
/** One colour laid over another: what is seen (Stripe takes its colours whole, with no see-through). */
const over = (top: [number, number, number, number], under: number[]) => top.slice(0, 3).map((n, i) => n * top[3] + under[i]! * (1 - top[3]))
/** What is seen behind an element: its own ground and those under it, down to the first that is whole. */
function groundOf(el: Element | null): number[] {
  const layers: [number, number, number, number][] = []
  for (let at = el; at; at = at.parentElement) {
    const c = rgbaOf(getComputedStyle(at).backgroundColor)
    if (c && c[3] > 0) layers.push(c)
    if (c && c[3] >= 1) break
  }
  let seen = [255, 255, 255]
  for (const layer of layers.reverse()) seen = over(layer, seen)
  return seen
}
const light = (c: number[]) => (0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!) / 255

/** Stripe's pieces dressed as the page's own fields are (its Appearance API), read from the page as they are
 * made: one of the page's fields, drawn out of sight (`probe`), gives the fields' ground, ink, corners, height
 * and type; the page's ground says whether Stripe starts from its dark dress or its pale one; the page's note
 * gives the colour things that are wrong are said in. So a store that turns light (Own, being given a light
 * look) is followed with nothing more said here. Stripe's labels float in the field, as the page's own say
 * what they are in the field itself. */
function dressOf(probe: HTMLElement | null) {
  const input = probe?.querySelector('input')
  const note = probe?.querySelector('p')
  if (!probe || !input) return { appearance: { theme: 'stripe', labels: 'floating' }, fonts: [] }
  const ground = groundOf(probe.parentElement)
  const field = getComputedStyle(input)
  const fieldGround = rgbaOf(field.backgroundColor)
  const fill = fieldGround ? over(fieldGround, ground) : ground
  const ink = rgbaOf(field.color) ?? [0, 0, 0, 1]
  const placeholder = rgbaOf(getComputedStyle(input, '::placeholder').color) ?? ink
  const danger = rgbaOf(note ? getComputedStyle(note).color : '') ?? [255, 105, 97, 1]
  const dark = light(ground) < 0.5
  const tall = input.offsetHeight || 44
  const size = parseFloat(field.fontSize) || 15
  const radius = field.borderTopLeftRadius || '12px'
  const family = field.fontFamily
  // A face the page loads for itself (Inter, here) is handed to Stripe by its file, where the page says where it is
  const first = family.split(',')[0]!.trim().replace(/^['"]|['"]$/g, '')
  const fonts: { family: string; src: string; weight?: string }[] = []
  try {
    for (const sheet of [...document.styleSheets])
      for (const rule of [...sheet.cssRules])
        if (rule instanceof CSSFontFaceRule && rule.style.getPropertyValue('font-family').replace(/['"]/g, '').trim() === first) {
          const url = /url\(["']?([^"')]+)["']?\)/.exec(rule.style.getPropertyValue('src'))?.[1]
          if (url) fonts.push({ family: first, src: `url(${new URL(url, sheet.href ?? location.href).href})`, weight: rule.style.getPropertyValue('font-weight') || '400' })
        }
  } catch {
    // (a sheet from elsewhere cannot be read: Stripe uses the faces the device has, in the order the page names them)
  }
  const fieldHex = hex(fill)
  const inkHex = hex(over(ink, fill))
  const softHex = hex(over(placeholder, fill))
  const dangerHex = hex(over(danger, ground))
  return {
    fonts: fonts.slice(0, 4),
    appearance: {
      theme: dark ? 'night' : 'stripe',
      labels: 'floating',
      variables: {
        colorPrimary: inkHex,
        colorBackground: fieldHex,
        colorText: inkHex,
        colorTextSecondary: softHex,
        colorTextPlaceholder: softHex,
        colorDanger: dangerHex,
        colorIcon: softHex,
        fontFamily: family,
        fontSizeBase: `${size}px`,
        borderRadius: radius,
        spacingUnit: '4px',
        gridRowSpacing: '8px',
        gridColumnSpacing: '8px',
      },
      rules: {
        // (no second border or box round Stripe's fields: the page's own have none, only their ground)
        '.Input': { border: 'none', boxShadow: 'none', backgroundColor: fieldHex, paddingTop: `${Math.max(8, Math.round((tall - size * 1.3) / 2) - 4)}px`, paddingBottom: `${Math.max(8, Math.round((tall - size * 1.3) / 2) - 4)}px` },
        '.Input:focus': { boxShadow: `inset 0 0 0 2px ${inkHex}`, outline: 'none' },
        '.Input--invalid': { boxShadow: `inset 0 0 0 1.5px ${dangerHex}`, color: inkHex },
        '.Label': { color: softHex },
        '.Error': { color: dangerHex, fontSize: '12.5px' },
        '.Tab, .Block, .PickerItem': { border: 'none', boxShadow: 'none', backgroundColor: fieldHex },
        '.Tab--selected, .PickerItem--selected': { boxShadow: `inset 0 0 0 2px ${inkHex}` },
      },
    },
  }
}

/** Stripe's address, as the store keeps one: a few lines (shared/address.ts). */
const addressOf = (value: { name?: string; address?: Record<string, string | null | undefined> } | null): string => {
  if (!value?.address) return ''
  const a = value.address
  const parts: Address = { name: value.name ?? '', line1: a.line1 ?? '', line2: a.line2 ?? '', city: a.city ?? '', region: a.state ?? '', postcode: a.postal_code ?? '', country: a.country ?? '' }
  return linesOf(parts)
}

function StripePay({ backend, product, option, count, points, promo, cents, stripeKey, rehearsal, ships, shipTo, needsAddress, onFile, email, name, knownEmail, knownName, byCard, onCard, note, onDone, onError, pale, ownAddress }: Props & { rehearsal: boolean }) {
  const probe = useRef<HTMLSpanElement>(null)
  const express = useRef<HTMLDivElement>(null)
  const step = useRef<HTMLDivElement>(null)
  const mailBox = useRef<HTMLDivElement>(null)
  const shipBox = useRef<HTMLDivElement>(null)
  const cardBox = useRef<HTMLDivElement>(null)
  /** Stripe, once its script is here; the wallet's group of pieces, and the card step's. */
  const kit = useRef<{ stripe: any; wallet: any | null; card: any | null; made: any[] } | null>(null)
  /** Stripe's email field, which the keyboard goes to as the step opens. */
  const mailPiece = useRef<any>(null)
  // What changes while the step stands is read as it is when the payment is made
  const now = useRef({ cents, email, name, points, promo, option, count })
  now.current = { cents, email, name, points, promo, option, count }
  /** What Stripe's pieces in the card step hold, as their `change` events say. */
  const held = useRef<{ email: string; address: { name?: string; address?: Record<string, string | null | undefined> } | null }>({ email: '', address: null })
  const [script, setScript] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [tries, setTries] = useState(0)
  /** A wallet this device has (Stripe's button says so once it is ready). The rehearsal has the stand-in's. */
  const [wallet, setWallet] = useState(true)
  const [opened, setOpened] = useState(byCard || !!ownAddress)
  if ((byCard || ownAddress) && !opened) setOpened(true)
  /** Each of the card step's pieces: drawn (`ready`), and filled in as Stripe wants it (`complete`). */
  const none = { email: false, address: !ships, payment: false }
  const [ready, setReady] = useState(none)
  const [complete, setComplete] = useState(none)
  const [busy, setBusy] = useState(false)
  const visitor = email !== undefined

  // Stripe's script, and the wallet's button on the first page
  useEffect(() => {
    let gone = false
    setScript('loading')
    stripeJs()
      .then((Stripe) => {
        if (gone) return
        const stripe = Stripe(stripeKey)
        kit.current = { stripe, wallet: null, card: null, made: [] }
        if (!rehearsal && !ownAddress) {
          const { appearance, fonts } = dressOf(probe.current)
          const group = stripe.elements({ mode: 'payment', amount: now.current.cents, currency: 'usd', appearance, fonts })
          kit.current.wallet = group
          const button = group.create('expressCheckout', {
            buttonType: { applePay: 'plain', googlePay: 'plain' },
            // (black on a pale ground, white on a dark one: the phone's tray is pale, and so is a store's page in the
            // light appearance, which the page's own ground says: dressOf)
            buttonTheme: pale || appearance.theme !== 'night' ? { applePay: 'black', googlePay: 'black' } : { applePay: 'white', googlePay: 'white' },
            // (the store's buttons are small: Dom, 1 Dec, "purchase buttons in a smaller, luxury way". 40 is the
            // least Stripe's own button can be, and "Pay with card" under it is made the same; the tray's are 50)
            buttonHeight: pale ? 50 : 40,
            paymentMethods: { link: 'never' },
          })
          button.on('ready', (event: any) => !gone && setWallet(!!event.availablePaymentMethods && Object.values(event.availablePaymentMethods).some(Boolean)))
          // What the wallet's sheet shows: what it is and the shipping, as lines that come to the amount; and,
          // for a thing that is posted, where it goes, which the wallet gives
          button.on('click', (event: any) => {
            const wants = visitorWants(now.current.email, now.current.name)
            if (wants) {
              onError(wants)
              return
            }
            onError('')
            const postage = postageCents(product)
            const { cents: due, option: opt, count: many } = now.current
            event.resolve({
              lineItems: [{ name: product.name + (opt ? `, ${opt}` : '') + (many > 1 ? ` × ${many}` : ''), amount: due - postage }, ...(postage ? [{ name: 'Shipping', amount: postage }] : [])],
              ...(ships ? { shippingAddressRequired: true, shippingRates: [{ id: 'post', displayName: 'Shipping', amount: 0 }] } : {}),
            })
          })
          button.on('confirm', async (event: any) => {
            const to = event.shippingAddress
            const failed = await take(group, 'wallet', to ? { name: to.name, address: to.address } : undefined)
            if (failed) {
              event.paymentFailed?.({ reason: 'fail' })
              if (!gone) onError(failed)
            }
          })
          button.mount(express.current!)
          kit.current.made.push(button)
        }
        setScript('ready')
      })
      .catch(() => !gone && setScript('failed'))
    return () => {
      gone = true
      for (const element of kit.current?.made ?? []) element.destroy()
      kit.current = null
      mailPiece.current = null
      setReady(none)
      setComplete(none)
    }
  }, [stripeKey, tries, pale, ships, rehearsal, ownAddress]) // eslint-disable-line react-hooks/exhaustive-deps

  // The card step's pieces, the first time it is opened: Stripe's email (Link's), where it goes, and the card
  useEffect(() => {
    const got = kit.current
    if (!opened || script !== 'ready' || !got || got.card) return
    const { appearance, fonts } = dressOf(probe.current)
    const group = got.stripe.elements({ mode: 'payment', amount: now.current.cents, currency: 'usd', appearance, fonts })
    got.card = group
    const mark = (part: keyof typeof none) => ({ ready: () => setReady((was) => ({ ...was, [part]: true })), complete: (is: boolean) => setComplete((was) => (was[part] === is ? was : { ...was, [part]: is })) })
    const pieces: [keyof typeof none, any, HTMLElement | null][] = []
    if (!ownAddress) {
      const mail = group.create('linkAuthentication', { defaultValues: { email: (now.current.email ?? knownEmail ?? '').trim() } })
      mail.on('change', (event: any) => ((held.current.email = event.value?.email ?? ''), mark('email').complete(!!event.complete)))
      mailPiece.current = mail
      pieces.push(['email', mail, mailBox.current])
    } else setComplete((was) => ({ ...was, email: true }))
    if (ships && !ownAddress) {
      const kept = onFile ? partsOf(onFile) : null
      const whose = (kept?.name || now.current.name || knownName || '').trim()
      const to = group.create('address', {
        mode: 'shipping',
        ...(kept || whose ? { defaultValues: { name: whose, ...(kept ? { address: { line1: kept.line1, line2: kept.line2, city: kept.city, state: kept.region, postal_code: kept.postcode, country: kept.country || 'US' } } : {}) } } : {}),
      })
      to.on('change', (event: any) => ((held.current.address = event.value ?? null), mark('address').complete(!!event.complete)))
      pieces.push(['address', to, shipBox.current])
    } else setComplete((was) => ({ ...was, address: true }))
    // (the wallets are the first page's; here it is a card, and whatever else Shrug's account has switched on)
    const card = group.create('payment', { layout: 'tabs', wallets: { applePay: 'never', googlePay: 'never' } })
    card.on('change', (event: any) => mark('payment').complete(!!event.complete))
    pieces.push(['payment', card, cardBox.current])
    for (const [part, piece, box] of pieces) {
      piece.on('ready', mark(part).ready)
      piece.on('loaderror', () => setScript('failed'))
      if (box) piece.mount(box)
      got.made.push(piece)
    }
  }, [opened, script]) // eslint-disable-line react-hooks/exhaustive-deps

  // A code taken or removed changes the amount: Stripe's pieces are told, and keep what is in them
  useEffect(() => {
    kit.current?.wallet?.update({ amount: cents })
    kit.current?.card?.update({ amount: cents })
  }, [cents])

  /** The payment itself: the store says how much (never the page), Stripe takes it, and the store checks with
   * Stripe that it came. Gives back what is to be said where it did not go through, or nothing. */
  const take = async (group: any, how: 'wallet' | 'card', shipping?: unknown): Promise<string | null> => {
    const { stripe } = kit.current!
    const { email: given, name: who, points: pts, promo: code, option: opt, count: many, cents: shown } = now.current
    // (what is wrong in Stripe's own fields is said by Stripe, under the field)
    const { error: unfinished } = await group.submit()
    if (unfinished) return unfinished.type === 'validation_error' ? '' : (unfinished.message ?? whyNot('unpaid'))
    /** Where the receipt goes: for a card, the email in Stripe's own field. */
    const mail = how === 'card' ? held.current.email || given || '' : (given ?? '')
    // The demo with a key: Stripe has looked the card over, and that is all. Nothing is confirmed, nothing is
    // charged, and the demo's order is placed as the demo places it, to where Stripe's fields say it goes
    if (rehearsal) {
      const placed = await backend.paid('demo', { product: product.id, option: opt, count: many, points: pts, promo: code, shipTo: ships ? addressOf(held.current.address) || undefined : undefined, ...(visitor ? { email: mail.trim(), name: (who ?? '').trim() } : {}) })
      if ('error' in placed) return whyNot(placed.error)
      onDone(placed)
      return null
    }
    // A visitor has no account yet: the payment makes it, from their email and where it goes, which the payment
    // carries (Apple Pay's own, or Stripe's fields'), so nothing is kept on file beforehand. 2002's form types its own.
    const asked: Asked = visitor
      ? { product: product.id, option: opt, count: many, points: 0, email: mail.trim(), name: (who ?? '').trim(), promo: code, ...(ownAddress ? { shipTo: shipTo || undefined } : how === 'wallet' ? { wallet: true } : { shipping: ships }) }
      : { product: product.id, option: opt, count: many, points: pts, promo: code, ...(how === 'card' && anEmail(mail) ? { receipt: mail.trim() } : {}) }
    // (2002's form: an address typed there is kept on file first, so that the order is sent to it)
    if (ownAddress && shipTo && !visitor) {
      const kept = await backend.address(shipTo)
      if ('error' in kept) return whyNot(kept.error)
    }
    const started = await backend.pay(asked)
    if ('error' in started) return whyNot(started.error)
    if (!('clientSecret' in started)) return whyNot('server')
    // The price was changed between the page being drawn and now: nothing is taken at a price that was not shown
    if (started.cents !== shown) return whyNot('points')
    // (the Address Element puts where it goes on the payment itself, as `shipping`; Apple Pay's is given here)
    const { error: refused, paymentIntent } = await stripe.confirmPayment({
      elements: group,
      clientSecret: started.clientSecret,
      confirmParams: { return_url: window.location.href, ...(shipping ? { shipping } : {}) },
      redirect: 'if_required',
    })
    // (a card that is refused is said in Stripe's own words: "Your card was declined.")
    if (refused) return refused.message ?? whyNot('unpaid')
    const placed = await backend.paid(paymentIntent?.id ?? started.payment, { product: product.id, option: opt, count: many, points: pts, promo: code })
    if ('error' in placed) return whyNot(placed.error)
    onDone(placed)
    return null
  }

  const payByCard = async () => {
    const got = kit.current
    if (!got?.card) return
    const wants = visitorWants(email, name)
    if (wants) return onError(wants)
    if (ownAddress && needsAddress && !shipTo) return onError(whyNot('address'))
    setBusy(true)
    onError('')
    const failed = await take(got.card, 'card')
    setBusy(false)
    if (failed) onError(failed)
  }
  const open = () => {
    const wants = visitorWants(email, name)
    if (wants) return onError(wants)
    onError('')
    setOpened(true)
    flushSync(onCard)
    // (Stripe's email is the first thing the step asks: the keyboard goes there once it is drawn)
    mailPiece.current?.focus?.()
  }
  const whole = complete.email && complete.address && complete.payment
  const failed = script === 'failed'
  /** Where a piece is still coming: a quiet field-shaped place, as tall as it will be, so that nothing jumps. */
  const waiting = (part: keyof typeof none, rows: number) =>
    !ready[part] &&
    !failed && (
      <span className="pay-wait" aria-hidden="true">
        {Array.from({ length: rows }, (_, n) => (
          <i key={n} />
        ))}
      </span>
    )

  return (
    <>
      {/* (one of the page's own fields and its note, out of sight: what Stripe's pieces are dressed from) */}
      <span className="pay-probe" ref={probe} aria-hidden="true" style={{ position: 'absolute', width: 240, height: 0, overflow: 'hidden', visibility: 'hidden', pointerEvents: 'none' }}>
        <Field pale={pale} says="" value="" onValue={() => {}} more={{ tabIndex: -1, readOnly: true }} />
        {/* (what is wrong is said in the page's red: the store's `--red`, which its light look sets too; the tray's own note's) */}
        <p className={pale ? 'co-said' : 'ui-note'} style={pale ? undefined : { color: 'var(--red)' }}>
          .
        </p>
      </span>
      {!ownAddress && (
        <Ways
          hidden={byCard}
          back={opened}
          busy={busy}
          // (with no wallet on this device Stripe draws none, and the card is the one way)
          wallet={rehearsal ? null : <div ref={express} className="pay-express" hidden={!wallet} />}
          onWallet={rehearsal ? () => void rehearseWallet() : undefined}
          onCard={open}
        />
      )}
      {opened && (
        <div className="pay-step" ref={step} hidden={!byCard && !ownAddress} data-stripe>
          {failed ? (
            <>
              <p className="ui-note pay-failed" role="alert">
                The card form didn’t load. Check your connection and try again.
              </p>
              <button type="button" className="ui-btn sec" onClick={() => setTries((n) => n + 1)}>
                Try again
              </button>
            </>
          ) : (
            <>
              {!ownAddress && (
                <div className="pay-part pay-email" data-waiting={!ready.email || undefined}>
                  {waiting('email', 1)}
                  <div ref={mailBox} />
                </div>
              )}
              {ships && !ownAddress && (
                <div className="pay-part pay-ship" data-waiting={!ready.address || undefined}>
                  {waiting('address', 5)}
                  <div ref={shipBox} />
                </div>
              )}
              <div className="pay-part pay-card" data-waiting={!ready.payment || undefined}>
                {waiting('payment', 3)}
                <div ref={cardBox} />
              </div>
              {note}
              <PayButton cents={cents} ready={whole && script === 'ready'} busy={busy} onPay={() => void payByCard()} />
              {rehearsal && <p className="pay-demo">Demo: nothing is charged. Stripe checks the card, and nothing more.</p>}
            </>
          )}
        </div>
      )}
    </>
  )

  /** The rehearsal's Apple Pay: the demo's stand-in, as with no key (a wallet's sheet is finished only by a
   * payment a server has begun). */
  async function rehearseWallet() {
    const wants = visitorWants(email, name)
    if (wants) return onError(wants)
    setBusy(true)
    onError('')
    const placed = await backend.paid('demo', { product: product.id, option, count, points, promo, wallet: true, ...(visitor ? { email: email!.trim(), name: (name ?? '').trim() } : {}) })
    setBusy(false)
    if ('error' in placed) onError(whyNot(placed.error))
    else onDone(placed)
  }
}

export function Pay(props: Props) {
  const key = props.stripeKey || REHEARSAL_KEY
  return key ? <StripePay {...props} stripeKey={key} rehearsal={!props.stripeKey} /> : <DemoPay {...props} />
}
