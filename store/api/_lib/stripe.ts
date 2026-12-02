import { createHmac, timingSafeEqual } from 'node:crypto'
import { env } from './env.js'

// Stripe, for the dollars: the floor and the postage. The store asks it for a payment of an exact amount,
// the page takes it by Apple Pay (a card is paid on Stripe's own page: Checkout, below), and the store then asks Stripe
// itself whether the money arrived. Nothing the page says about a payment is taken on trust.

async function ask(method: string, path: string, form?: Record<string, string>): Promise<any> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${env.stripe}`, ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
    body: form ? new URLSearchParams(form).toString() : undefined,
  })
  const body = await res.json().catch(() => null)
  if (!res.ok || !body) throw new Error(`Stripe ${method} ${path}: ${res.status}`)
  return body
}

export interface Intent {
  id: string
  client_secret: string
  status: string
  amount: number
  amount_received: number
  metadata: Record<string, string>
  shipping: { name?: string; address?: { line1?: string; line2?: string; city?: string; state?: string; postal_code?: string; country?: string } } | null
}

/** A payment to be made: so many cents, for one product, by one member; or by a visitor, who has no row yet
 * (`visitor`), with the address they typed (`shipTo`). The account is made from the payment once it arrives.
 * `promo` is the code or referral email the amount was worked out with, where one was entered. */
/** `receipt`: a member's, where the card step's email (Stripe's own field) is another than their account's. */
export function newIntent(cents: number, says: { member: string; email: string; receipt?: string; product: string; option: string; count?: string; points: string; name: string; visitor?: string; buyer?: string; shipTo?: string; promo?: string }): Promise<Intent> {
  // (automatic payment methods: the card step's Payment Element offers whatever Shrug's account has switched
  // on, and it and the intent agree on what that is, as Stripe's deferred mode asks)
  const form: Record<string, string> = {
    amount: String(cents),
    currency: 'usd',
    'automatic_payment_methods[enabled]': 'true',
    description: `Shrug VIP: ${says.name}${says.option ? ` (${says.option})` : ''}`,
    receipt_email: says.receipt ?? says.email,
  }
  for (const [key, value] of Object.entries(says)) if (value !== undefined) form[`metadata[${key}]`] = value
  return ask('POST', 'payment_intents', form)
}

export const intentOf = (id: string): Promise<Intent> => ask('GET', `payment_intents/${encodeURIComponent(id)}`)

// ---- Stripe Checkout (Dom, 2 Dec: "once the user clicks 'pay with card' we should pop open a Stripe checkout
// page"). A card is paid on Stripe's own hosted page, in a window of its own. The store makes a Checkout Session
// for exactly what it has worked out is owed (the same rules, codes and referral emails as a payment), asks
// Stripe's page for the email and, for a thing that is posted, the name and address it goes to, and sends the
// window back to a small page of the store's own (`success_url`, `cancel_url`), which asks the store whether the
// session is paid (api/pay.ts, GET) and tells the page that opened it. The order is made once, from what Stripe
// says was paid and where it ships, by whichever of that and Stripe's webhook comes first (_lib/orders.ts,
// `settle`, which reads a session as it reads a payment: `paymentOf`, below).

/** A Checkout Session, as much of it as the store reads. Where a thing ships is said in
 * `collected_information.shipping_details` by the API since its 2025 versions, and in `shipping_details` before:
 * either is read. */
export interface Session {
  id: string
  url: string | null
  status: string
  payment_status: string
  amount_total: number | null
  metadata: Record<string, string>
  customer_details: { email?: string | null; name?: string | null } | null
  shipping_details?: Intent['shipping']
  collected_information?: { shipping_details?: Intent['shipping'] } | null
}

/** The countries a posted thing can be sent to from Stripe's page: the store's own list of them (shared/address.ts),
 * less the few Stripe's page does not offer to ship to. */
const NOT_ON_STRIPE = new Set(['AS', 'CC', 'CU', 'CX', 'FM', 'HM', 'IR', 'KP', 'MH', 'MP', 'NF', 'PW', 'SD', 'SY', 'UM', 'VI'])

/** A session for so many cents (`cents`, the postage among them: `postage`), for one product, said on the session
 * as a payment says it (`says`, the same metadata `newIntent` writes). `email`: a member's, which Stripe's page
 * begins with (a visitor gives theirs there). `ships`: Stripe's page asks where it goes, in `countries`.
 * `back`: the store's own page the window comes back to (an address of this site). */
export function newSession(cents: number, postage: number, says: Parameters<typeof newIntent>[1], more: { email?: string; ships: boolean; countries: string[]; back: string }): Promise<Session> {
  const form: Record<string, string> = {
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': String(cents - postage),
    'line_items[0][price_data][product_data][name]': `${says.name}${says.option ? ` (${says.option})` : ''}`,
    // ({CHECKOUT_SESSION_ID} is Stripe's own: it puts the session's id there as it sends the window back)
    success_url: `${more.back}?returned=paid&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${more.back}?returned=cancelled`,
  }
  if (more.email) form.customer_email = more.email
  if (postage > 0) {
    form['shipping_options[0][shipping_rate_data][type]'] = 'fixed_amount'
    form['shipping_options[0][shipping_rate_data][display_name]'] = 'Shipping'
    form['shipping_options[0][shipping_rate_data][fixed_amount][amount]'] = String(postage)
    form['shipping_options[0][shipping_rate_data][fixed_amount][currency]'] = 'usd'
  }
  if (more.ships) more.countries.filter((code) => !NOT_ON_STRIPE.has(code)).forEach((code, n) => (form[`shipping_address_collection[allowed_countries][${n}]`] = code))
  // (what it is for is written on the session alone, and not on the payment Stripe makes under it: the store reads
  // the session, and a payment with nothing written on it is no order of the store's when its own word comes)
  for (const [key, value] of Object.entries(says)) if (value !== undefined) form[`metadata[${key}]`] = value
  return ask('POST', 'checkout/sessions', form)
}

export const sessionOf = (id: string): Promise<Session> => ask('GET', `checkout/sessions/${encodeURIComponent(id)}`)

/** Whether an id is a Checkout Session's (Stripe's begin `cs_`): a payment's begin `pi_`. */
export const isSession = (id: string) => /^cs_[A-Za-z0-9_]+$/.test(id)

/** A payment as the store reads one, whether it was made on Stripe's page (a session) or by a wallet (a payment).
 * A session is read as a payment that arrived once it is paid, at what it came to, with its metadata, and with
 * what Stripe's page was given: the email and name (a visitor's, where the store had none) and where it goes. */
export async function paymentOf(id: string): Promise<Intent> {
  if (!isSession(id)) return intentOf(id)
  const session = await sessionOf(id)
  const paid = session.payment_status === 'paid'
  const shipping = session.collected_information?.shipping_details ?? session.shipping_details ?? null
  const metadata = { ...session.metadata }
  if (metadata.visitor === '1' && !metadata.email && session.customer_details?.email) metadata.email = session.customer_details.email.trim().toLowerCase()
  if (!metadata.buyer && session.customer_details?.name) metadata.buyer = session.customer_details.name.trim()
  return { id: session.id, client_secret: '', status: paid ? 'succeeded' : session.status, amount: session.amount_total ?? 0, amount_received: paid ? (session.amount_total ?? 0) : 0, metadata, shipping }
}

/** Whether what arrived at /api/stripe is from Stripe: it signs the time and the body with the shared secret. */
export function fromStripe(raw: string, header: string | null): boolean {
  const secret = env.stripeWebhook
  if (!secret || !header) return false
  const parts = Object.fromEntries(header.split(',').map((part) => part.split('=') as [string, string]))
  const at = Number(parts.t)
  if (!parts.v1 || !Number.isFinite(at) || Math.abs(Date.now() / 1000 - at) > 300) return false
  const good = Buffer.from(createHmac('sha256', secret).update(`${parts.t}.${raw}`).digest('hex'))
  const given = Buffer.from(parts.v1)
  return good.length === given.length && timingSafeEqual(good, given)
}
