import { useEffect, useRef, useState } from 'react'
import { fmtCents, POINTS, postageCents, type Product } from '../shared/rules'
import type { Asked, Backend, Placed } from './backend'
import { storeBase } from './backend'
import { addToCart } from './cart'

// Taking the dollars. Since Dom's third list of 2 Dec ("Commerce should now happen exclusively in the VIP app…
// clicking 'Own' or 'Buy' adds it to cart within the VIP app… a simple, reskinned version of Stripe checkout"),
// the one place a desk's page pays is the cart (Cart.tsx), which is the checkout: its summary, Apple Pay first, and
// then the card's form in Stripe's own order. What is here is what the cart and the two other places that still
// pay (the phone's tray, src/phone/apps/Buying.tsx, and 2002's order form, src/apps/EraOrder.tsx) share:
//
// - Apple's own Apple Pay button (`<apple-pay-button>`, from Apple's apple-pay-sdk.js, fetched only once something
//   can be paid for), type "plain", white on a dark page and black on a pale one, inside a button of ours
//   (`ApplePay`, below: why the wrapper is the button is said there). Where Apple's script cannot be had, a button
//   of the same shape and colour says "Apple Pay" in type, with no mark drawn. On the live site pressing it shows
//   the wallet's sheet by Stripe (a payment request on Apple Pay alone, `useWallet`), with the payment begun by
//   the store, at the store's price; on a device with no Apple Pay it is not shown. In the demo it is the demo's
//   stand-in for a wallet: "Paying with Apple Pay…" for about a second, and the order is placed as the wallet would
//   place it (`WALLET`).
// - Stripe's own script, fetched from Stripe the first time it is wanted (`stripeJs`), and Stripe's pieces dressed
//   as the page's own fields are (`dressOf`, its Appearance API): the live cart's card form is Stripe's.
// - What is said when it does not go through (`whyNot`): plain words, and no more (Dom, 2 Dec: "Remove 'Nothing
//   was taken.' after 'The payment wasn’t completed.'").
//
// The phone's tray and 2002's form keep their two ways (`Pay`, below). Their "Pay with card" puts the thing in the
// cart and opens the cart: on the phone, .VIP's own checkout, a screen of the app (`onCard`; src/phone/apps/MyVip.tsx,
// which draws the cart itself, with no frame); for 2002, the cart's page in a tab of its own, where the card is
// taken as on the desk; 2002's one button,
// which asks the address itself, places the demo's order at once, as it always did.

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
  /** It is posted: the wallet's sheet asks where it goes. */
  ships?: boolean
  /** Nobody is logged in: the payment makes their account, from the email it is given. */
  visiting?: boolean
  /** A visitor's email and name, which the page asks itself (the phone's tray, 2002's form). */
  email?: string
  name?: string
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
  /** Where the page has its own way to the cart, what "Pay with card" does once the thing is in it, in place of
   * opening the cart's page in a tab of its own (the phone: .VIP's own checkout, in the app. Dom, 3 Dec: "Pay with
   * card should open the VIP checkout and host checkout there"). */
  onCard?: () => void
  /** What that button says, where the page has its own words for it (the phone's tray: "Add to Cart", since Dom's
   * notes of 8 Dec, "If you add something to your cart from anywhere, a notification button pops up on the VIP app
   * icon instead of opening the app"). */
  cardSays?: string
}

const WHY: Record<string, string> = {
  offline: 'No connection. Try again.',
  // (the sum the store works out is not the one the page showed. With points it is their balance that has
  // moved; with points off, shared/rules.ts, it can only be the price)
  points: POINTS ? 'Your points have changed since this was opened. Go back and open it again.' : 'The price has changed since this was opened. Go back and open it again.',
  'sold-out': 'The last one has just gone.',
  unpaid: 'The payment wasn’t completed.',
  already: 'You already have this.',
  address: 'Add where to send it first.',
  email: 'Add your email for the receipt first.',
  name: 'Add your name first.',
  // (what was entered was taken when it was applied, and is not one of Shrug's now that the order is placed)
  promo: 'That code or referral email isn’t one we know. Remove it and try again.',
  own: 'A referral is someone else’s email. Remove it and try again.',
  // (a cart with something in it that cannot be had now: Cart.tsx marks the line)
  hidden: 'Something in your cart isn’t available now. Remove it and try again.',
  anon: 'Something in your cart is for members. Log in, or remove it, and try again.',
  option: 'Something in your cart isn’t available now. Remove it and try again.',
  cart: 'Your cart can’t be paid for as it is. Remove something and try again.',
  // (.VIP's cart has its Apple Pay button whatever the browser: one with no Apple Pay is told so when it is pressed)
  wallet: 'Apple Pay isn’t available in this browser. Use Check Out, or open this page in Safari.',
}
const anEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim())
/** What is said when a payment or an order did not go through: plain words, and no more (nothing is said of what was or was not taken). */
export const whyNot = (error: string) => WHY[error] ?? 'The payment wasn’t completed.'

/** A visitor is asked their name and their email over the ways to pay, where the page asks them itself: a wallet
 * needs both (whose account it is, and where the receipt goes). What is missing is said in the order the page
 * asks for it. */
const visitorWants = (email: string | undefined, name: string | undefined): string => (email === undefined ? '' : !(name ?? '').trim() ? whyNot('name') : !anEmail(email) ? whyNot('email') : '')

/** What the demo's stand-in for a wallet gives, where the page has no email of its own: the demo's sample member's
 * name and address (demo.ts), as Apple Pay would give the buyer's own. */
export const WALLET = { email: 'sample@example.com', name: 'Sample Member' }

// ---- The page it is on: dark or pale

/** Whether the page the buttons are on is dark: the store's own look (dark, unless the desk is light:
 * html[data-look='light']), or the colour it is drawn in (a chair's: html[data-tint]). A pale tray is pale. It is
 * followed as it changes (the desk turned light or dark while the cart is open). */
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
 * define it within a few seconds. (Where it could not be had, the next page that pays asks again.) */
export const appleButton = () =>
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

/** Whether this browser has Apple Pay at all (Safari, and what is built on WebKit): only there does Apple's element
 * draw anything. Elsewhere (Chrome) Apple's script hides its own element, and the mark on it is an image only
 * Safari has, so that what was left was an empty capsule, or nothing (Dom, 9 Dec: "The check out with apple button
 * is missing currently"). */
export const hasApplePay = () => typeof window !== 'undefined' && 'ApplePaySession' in window

/** Apple's logo, as Apple's own button sets it before "Pay". */
export const AppleMark = ({ size = 15 }: { size?: number }) => (
  <svg className="pay-apple__logo" width={Math.round(size * 0.814)} height={size} viewBox="0 0 814 1000" aria-hidden="true" focusable="false">
    <path
      fill="currentColor"
      d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z"
    />
  </svg>
)

/** Apple Pay: Apple's own button, type "plain" (Apple's mark alone: Dom, 2 Dec, "The simple 'plain' option here
 * will work for the apple pay button"), where the browser has Apple Pay and Apple's script is had; anywhere else
 * (Chrome, or where Apple's script cannot be had) the same button drawn here, in its shape and colours, with Apple's
 * logo and "Pay" ("Check out with  Pay" for .VIP's cart), so that it is always there beside the card's button.
 * Until Apple's script has answered, the button's room is kept, in its colour.
 *
 * The button a press and the keyboard reach is a wrapper of ours round Apple's element, and never the element:
 * in Chrome Apple's script sets `hidden`, `disabled` and `aria-hidden` on the element, takes it out of the tab
 * order, and stops a click's propagation at it, so a listener that waits for the click to bubble (React's
 * `onClick`) never hears it. So the wrapper is the button (`role="button"`, in the tab order, named "Pay with
 * Apple Pay", its own focus ring), Apple's element inside it takes no pointer (app.css: a press lands on the
 * wrapper itself), and the press is heard in the capture phase, on the way down, before anything inside can stop
 * it; Enter and Space on the wrapper press it too. */
export function ApplePay({ dark, busy, onPress, kind = 'plain' }: { dark: boolean; busy: boolean; onPress: () => void; /** Apple's type of button: its mark alone, or "Check out with Apple Pay" (.VIP's cart: Dom, 8 Dec, "Check Out with Apple Pay and Check Out buttons"). */ kind?: 'plain' | 'check-out' }) {
  const [is, setIs] = useState<'coming' | 'apple' | 'drawn'>(() => (!hasApplePay() ? 'drawn' : typeof customElements !== 'undefined' && customElements.get('apple-pay-button') ? 'apple' : 'coming'))
  const wrap = useRef<HTMLSpanElement>(null)
  /** Apple's element: inert, so that nothing inside it (Apple's own button, in its shadow root) can be reached by the
   * keyboard or read twice; the wrapper is the one button. */
  const mark = useRef<HTMLElement>(null)
  useEffect(() => {
    mark.current?.setAttribute('inert', '')
  }, [is])
  const now = useRef({ busy, onPress, is })
  now.current = { busy, onPress, is }
  useEffect(() => {
    if (!hasApplePay()) return
    let gone = false
    void appleButton().then((ok) => !gone && setIs(ok ? 'apple' : 'drawn'))
    return () => {
      gone = true
    }
  }, [])
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const press = (e: Event) => {
      e.preventDefault()
      e.stopPropagation()
      const { busy: waiting, is: shown, onPress: act } = now.current
      if (!waiting && shown !== 'coming') act()
    }
    const keys = (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && press(e)
    el.addEventListener('click', press, true)
    el.addEventListener('keydown', keys)
    return () => {
      el.removeEventListener('click', press, true)
      el.removeEventListener('keydown', keys)
    }
  }, [])
  // (black wherever it stands: Dom, 9 Dec, "Pay with Apple should be black, and may need an outline on dark mode".
  // Until then it was white on a dark page and black on a pale one, Apple's own rule for its button's style. On a
  // dark page it has a hairline round it, so that its shape is seen on the black: app.css, `data-on`)
  const style = 'black'
  const off = busy || is === 'coming'
  return (
    <span ref={wrap} className="pay-apple" role="button" tabIndex={0} aria-label={kind === 'check-out' ? 'Check Out with Apple Pay' : 'Pay with Apple Pay'} aria-disabled={off || undefined} data-style={style} data-on={dark ? 'dark' : 'light'} data-is={is} data-kind={kind} data-busy={busy || undefined}>
      {is === 'apple' ? <apple-pay-button ref={mark} class="pay-apple__mark" buttonstyle={style} type={kind} locale="en-US" aria-hidden="true" tabIndex={-1} /> : is === 'drawn' ? (
        // (its words are drawn, as Apple draws its own button’s, and are not read twice: the label says them)
        <span className="pay-apple__drawn" aria-hidden="true" data-with={kind === 'check-out' || undefined}>
          <AppleMark size={kind === 'check-out' ? 16 : 17} />
        </span>
      ) : null}
    </span>
  )
}

/** The demo's Apple Pay, while its "wallet" takes the order: a quiet line in the buttons' place, as long as a
 * wallet's sheet would take. Nothing of Apple's sheet is drawn. */
export const PayingWithApple = () => (
  <p className="pay-paying" role="status">
    <span className="pay-spin" aria-hidden="true" />
    Paying with Apple Pay…
  </p>
)

// ---- Stripe

type StripeJs = (key: string) => any
let loading: Promise<StripeJs> | null = null
/** Stripe's own script, fetched from Stripe the first time it is wanted. (Where it cannot be had, the next try
 * fetches it afresh.) */
export const stripeJs = () =>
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

/** How far apart two grounds are to the eye, from 0 (the same) to 1 (black on white). */
const apart = (a: number[], b: number[]) => Math.abs(light(a) - light(b))

/** Stripe's pieces dressed as the page's own fields are (its Appearance API), read from the page as they are
 * made: one of the page's fields, drawn out of sight in the box the page draws its fields in (`probe`), gives the
 * fields' ground, ink, corners, height and type; the page's ground says whether Stripe starts from its dark dress
 * or its pale one; the page's note gives the colour things that are wrong are said in. So the cart, light or dark,
 * is followed with nothing more said here. Stripe's labels sit over its fields, as the cart's own labels do
 * (`labels: 'above'`).
 *
 * The ground and the corners are read from the field and from the boxes round it, the nearest that has one: the
 * cart's fields are clear and square, and it is their group that is filled and rounded, so a field read by itself
 * gave Stripe the page's own ground and no corners: boxes that could not be seen (Dom, 8 Dec: "The boxes here
 * aren't easily viewed on light mode"). And a field is never left with nothing to see it by: where its ground is
 * all but the page's, it is given a quiet edge. */
export function dressOf(probe: HTMLElement | null) {
  const input = probe?.querySelector('input')
  const note = probe?.querySelector('p')
  if (!probe || !input) return { appearance: { theme: 'stripe', labels: 'above' }, fonts: [] }
  const ground = groundOf(probe.parentElement)
  const field = getComputedStyle(input)
  let fieldGround: [number, number, number, number] | null = null
  let corners = ''
  for (let at: Element | null = input; at && at !== probe; at = at.parentElement) {
    const drawn = getComputedStyle(at)
    const its = rgbaOf(drawn.backgroundColor)
    if (!fieldGround && its && its[3] > 0) fieldGround = its
    if (!corners && parseFloat(drawn.borderTopLeftRadius) > 0) corners = drawn.borderTopLeftRadius
  }
  const fill = fieldGround ? over(fieldGround, ground) : ground
  const ink = rgbaOf(field.color) ?? [0, 0, 0, 1]
  const placeholder = rgbaOf(getComputedStyle(input, '::placeholder').color) ?? ink
  const danger = rgbaOf(note ? getComputedStyle(note).color : '') ?? [255, 105, 97, 1]
  const dark = light(ground) < 0.5
  const tall = input.offsetHeight || 44
  const size = parseFloat(field.fontSize) || 15
  const radius = corners || '12px'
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
  // (a ground that is all but the page's is not a box anyone can see: an edge, a little of the ink over the ground)
  const edge = apart(fill, ground) < 0.04 ? `inset 0 0 0 1px ${hex(over([ink[0], ink[1], ink[2], 0.22], ground))}` : 'none'
  return {
    fonts: fonts.slice(0, 4),
    appearance: {
      theme: dark ? 'night' : 'stripe',
      labels: 'above',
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
        gridRowSpacing: '12px',
        // (fields side by side, the card's date and its code, are each a box now: the same room between them
        // as between one row and the next, where with no ground of their own they had run together)
        gridColumnSpacing: '12px',
      },
      rules: {
        // (no second border or box round Stripe's fields: the page's own have none, only their ground)
        '.Input': { border: 'none', boxShadow: edge, backgroundColor: fieldHex, paddingTop: `${Math.max(8, Math.round((tall - size * 1.3) / 2) - 4)}px`, paddingBottom: `${Math.max(8, Math.round((tall - size * 1.3) / 2) - 4)}px` },
        '.Input:focus': { boxShadow: `inset 0 0 0 2px ${inkHex}`, outline: 'none' },
        '.Input--invalid': { boxShadow: `inset 0 0 0 1.5px ${dangerHex}`, color: inkHex },
        '.Label': { color: softHex, fontSize: '13px' },
        '.Error': { color: dangerHex, fontSize: '12.5px' },
        '.Tab, .Block, .PickerItem': { border: 'none', boxShadow: edge, backgroundColor: fieldHex },
        '.Tab--selected, .PickerItem--selected': { boxShadow: `inset 0 0 0 2px ${inkHex}` },
      },
    },
  }
}

/** What a wallet's sheet is for: its sum, its lines, whether it asks the payer's name and email (a visitor's) and
 * where it goes (a posted thing), and what the store is asked to begin, with what the sheet gave. */
export interface Wallet {
  cents: number
  items: { label: string; amount: number }[]
  visiting: boolean
  ships: boolean
  /** What the store is asked for, given what the sheet gave: the payer's email and name, where they were asked. */
  asked: (payer: { email: string; name: string } | null) => Asked
  onDone: (placed: Placed) => void
  onError: (said: string) => void
}

/** The live site's Apple Pay: a payment request of Stripe's on Apple Pay alone, made as the page is drawn, and
 * shown by Apple's button (Stripe: "use your own button"; the button is Apple's). `can` is whether this device has
 * Apple Pay (null until Stripe has said). The payment is begun by the store, at the store's price, once the sheet
 * has a card; what the sheet gives (the payer's email and name, where it goes) goes with it. */
export function useWallet(stripeKey: string, backend: Backend, wallet: Wallet) {
  const [can, setCan] = useState<boolean | null>(stripeKey ? null : false)
  const request = useRef<any>(null)
  const now = useRef(wallet)
  now.current = wallet
  useEffect(() => {
    if (!stripeKey) return
    let gone = false
    stripeJs()
      .then((Stripe) => {
        if (gone) return
        const stripe = Stripe(stripeKey)
        const w = now.current
        const pr = stripe.paymentRequest({
          country: 'US',
          currency: 'usd',
          total: { label: 'Shrug', amount: w.cents },
          displayItems: w.items,
          requestPayerEmail: w.visiting,
          requestPayerName: w.visiting,
          requestShipping: w.ships,
          ...(w.ships ? { shippingOptions: [{ id: 'post', label: 'Shipping', detail: '', amount: 0 }] } : {}),
          disableWallets: ['googlePay', 'link', 'browserCard'],
        })
        pr.on('paymentmethod', async (ev: any) => {
          const q = now.current
          const asked = q.asked(q.visiting ? { email: (ev.payerEmail ?? '').trim(), name: (ev.payerName ?? '').trim() } : null)
          const started = await backend.pay({ ...asked, wallet: true })
          if ('error' in started || !('clientSecret' in started)) return ev.complete('fail'), q.onError(whyNot('error' in started ? started.error : 'server'))
          // (the price was changed between the page being drawn and now: nothing is taken at a price that was not shown)
          if (started.cents !== q.cents) return ev.complete('fail'), q.onError(whyNot('points'))
          const to = ev.shippingAddress
          const shipping = to ? { name: to.recipient ?? '', address: { line1: to.addressLine?.[0] ?? '', line2: to.addressLine?.[1] ?? '', city: to.city ?? '', state: to.region ?? '', postal_code: to.postalCode ?? '', country: to.country ?? '' } } : undefined
          const first = await stripe.confirmCardPayment(started.clientSecret, { payment_method: ev.paymentMethod.id, ...(shipping ? { shipping } : {}) }, { handleActions: false })
          if (first.error) return ev.complete('fail'), q.onError(whyNot('unpaid'))
          ev.complete('success')
          let intent = first.paymentIntent
          // (a bank that asks for more is asked by Stripe, after the sheet)
          if (intent?.status === 'requires_action') {
            const more = await stripe.confirmCardPayment(started.clientSecret)
            if (more.error) return q.onError(whyNot('unpaid'))
            intent = more.paymentIntent
          }
          const placed = await backend.paid(intent?.id ?? started.payment, asked)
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
  }, [stripeKey, wallet.ships, wallet.visiting]) // eslint-disable-line react-hooks/exhaustive-deps
  // (the sum changes, a line taken out or one more of it: the sheet is told, while it is not showing)
  useEffect(() => {
    const w = now.current
    try {
      request.current?.update({ total: { label: 'Shrug', amount: w.cents }, displayItems: w.items })
    } catch {
      // (it is showing: what it shows was begun with, and the store checks the sum again before anything is taken)
    }
  }, [wallet.cents]) // eslint-disable-line react-hooks/exhaustive-deps
  /** Shows the wallet's sheet: in the press itself, as Apple asks. */
  const show = () => request.current?.show()
  return { can, show }
}

/** The cart's page, as an address of these pages: `?s=cart`, where the store is served. */
export const cartPage = () => `${storeBase()}?s=cart`

// ---- The two ways to pay, where a page still pays for one thing itself: the phone's tray, and 2002's order form

export function Pay(props: Props) {
  const { backend, product, option, count, points, promo, cents, stripeKey, visiting, email, name, onDone, onError, pale, ownAddress, shipTo, needsAddress } = props
  const dark = useDark(pale)
  const [busy, setBusy] = useState(false)
  // (the demo's: Apple Pay is its stand-in)
  const demo = !stripeKey
  /** What is asked of the store, for either way. */
  const asked = (): Asked => ({ product: product.id, option, count, points, promo, ...(visiting && email !== undefined ? { email: email.trim(), name: (name ?? '').trim() } : {}), ...(ownAddress && shipTo ? { shipTo } : {}) })
  const postage = postageCents(product)
  const label = product.name + (option ? `, ${option.replace(/\s#[0-9a-f]{3,8}$/i, '')}` : '') + (count > 1 ? ` × ${count}` : '')
  const wallet = useWallet(stripeKey, backend, {
    cents,
    items: [{ label, amount: cents - postage }, ...(postage ? [{ label: 'Shipping', amount: postage }] : [])],
    visiting: !!visiting,
    ships: !!props.ships,
    asked: (payer) => ({ ...asked(), ...(payer ? payer : {}) }),
    onDone,
    onError,
  })

  /** Apple Pay. In the demo, the stand-in's order; on the live site, the wallet's sheet. */
  const byWallet = async () => {
    const wants = visiting ? visitorWants(email, name) : ''
    if (wants) return onError(wants)
    if (!demo) return wallet.show()
    setBusy(true)
    onError('')
    // (Apple Pay brings the address saved in it: the demo's store makes one up to keep, as the real one keeps Apple
    // Pay's own. It takes about a second, as a wallet's sheet would)
    const [placed] = await Promise.all([backend.paid('demo', { ...asked(), wallet: true, ...(visiting && email === undefined ? WALLET : {}) }), new Promise((done) => setTimeout(done, 1100))])
    setBusy(false)
    if ('error' in placed) onError(whyNot(placed.error))
    else onDone(placed)
  }
  /** "Pay with card": the thing goes in the cart, and the cart (the checkout: Cart.tsx) opens: where the page has
   * its own way to it, that (`onCard`: the phone's .VIP); otherwise the cart's page in a tab of its own, in the press
   * itself, where the card is taken as it is on the desk. */
  const byCard = () => {
    onError('')
    addToCart({ product: product.id, option: option || undefined, count })
    if (props.onCard) return props.onCard()
    window.open(cartPage(), '_blank', 'noopener')
  }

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
    return (
      <button type="button" className="ui-btn" data-busy={busy || undefined} disabled={busy} onClick={() => void pay()}>
        Pay {fmtCents(cents)}
      </button>
    )
  }

  // (on the live site, a device with no Apple Pay has no Apple Pay button: the card is the one way)
  const withWallet = demo || wallet.can !== false
  return busy && demo ? (
    <PayingWithApple />
  ) : (
    <div className="pay-ways" data-one={!withWallet || undefined}>
      {withWallet && <ApplePay dark={dark} busy={busy || wallet.can === null} onPress={() => void byWallet()} />}
      <button type="button" className="ui-btn sec pay-by-card" disabled={busy} onClick={byCard}>
        {props.cardSays ?? 'Pay with card'}
      </button>
    </div>
  )
}
