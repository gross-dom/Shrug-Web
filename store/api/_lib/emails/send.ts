import { change, F, list, num, one, str, T, type Row } from '../airtable.js'
import { orderOf } from '../catalogue.js'
import { env } from '../env.js'
import { deliver } from '../mail.js'
import { listed } from '../members.js'
import { POINTS, type Kind, type Order, type Product } from '../../../shared/rules.js'
import type { Mail } from './layout.js'
import { stopLink } from './stop.js'
import { answersEmail, dispatchedEmail, orderEmail, photoEmail, pointsEmail, readyEmail, referralEmail, updateEmail, welcomeEmail, type Thing } from './write.js'

// When each email is sent, and to whom (Dom, 1 Dec: "We need automated emails for the following …"). What
// each says is in write.ts. Each sender here takes what Airtable has (a member's row, an order's row), writes
// the email for it and hands it to Resend.
//
// These are news of something that has already happened: an order that stands, an account that is made. So
// none of them can undo it. A sender never throws and never refuses: it answers whether the email went, and
// whatever went wrong is written to the log. Until email is switched on (Resend's key and a sender set on the
// server) nothing is sent and nothing is said of it.
//
// Three are sent by the store as it is (besides the sign-in code, which ../mail.ts sends): an order's receipt
// (orders.ts), the welcome (api/verify.ts), and word to whoever's email was entered at checkout
// as the code that it was used (orders.ts). The rest are written and held to their words, and wait for
// something to call them: each says here what that is.
//
// Members → No emails is kept to: ticked, a member is sent nothing about points (nobody is, with points off:
// shared/rules.ts), no welcome, and no word of a
// referral or a photo. What is about an order of theirs, and the code they sign in with, they are always
// sent. Each email that the tick stops carries the link that ticks it (stop.ts), at its foot and as the
// heading a mail program reads to offer its own Unsubscribe.

const ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/** How long Resend is waited for, in milliseconds: news that is late is not worth holding a checkout up for. */
const WAIT = 6000

const addressOf = (member: Row) => str(member.fields[F.member.email]).trim()
/** Whether a member has turned these emails off (Members → No emails). */
const quiet = (member: Row) => member.fields[F.member.noEmails] === true

async function told(what: string, to: string, write: () => Mail, more: { key?: string; stops?: boolean } = {}): Promise<boolean> {
  const address = to.trim()
  if (!env.mailOn || !ADDRESS.test(address)) return false
  try {
    // (RFC 8058: a mail program that shows its own Unsubscribe posts to this address, and that is the whole of it)
    const headers = more.stops ? { 'List-Unsubscribe': `<${stopLink(address)}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : undefined
    const went = await deliver(address, write(), { key: more.key, headers, wait: WAIT })
    if (!went) console.error('mail', what, 'Resend did not take it')
    return went
  } catch (error) {
    console.error('mail', what, error)
    return false
  }
}

const KINDS: Kind[] = ['Book', 'Chair', 'Art', 'Document', 'Other']
/** What an order is of, from the product's row; null where the row is gone. */
function thingOf(product: Row | null): Thing {
  if (!product) return null
  const kind = str(product.fields[F.product.kind]) as Kind
  const day = str(product.fields[F.product.shipsOn])
  return { kind: KINDS.includes(kind) ? kind : 'Other', shipsOn: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null }
}

/** An order's row, read into what an email about it is told: the order, what it is of, whose it is and where it goes. */
async function about(orderRow: Row) {
  const productId = list(orderRow.fields[F.order.product])[0] ?? ''
  const product = productId ? await one(T.products, productId) : null
  return { order: orderOf(orderRow, new Map(product ? [[product.id, str(product.fields[F.product.name])]] : [])), thing: thingOf(product), to: str(orderRow.fields[F.order.email]), shipTo: str(orderRow.fields[F.order.shipTo]) }
}

// ---- Sent by the store as it is

/** 1. An order's receipt, once the order stands (orders.ts, `place`). To the address the order is under.
 * A document that is simply theirs to read, or that they have only asked for, is no purchase, and is told of
 * by nothing: one unlocked with points is. */
export function sendOrder(member: Row, order: Order, more: { product: Pick<Product, 'kind' | 'shipsOn'> | null; shipTo?: string; awarded?: number; account?: { points: number } | null }): Promise<boolean> {
  const thing: Thing = more.product ? { kind: more.product.kind, shipsOn: more.product.shipsOn ?? null } : null
  if (thing?.kind === 'Document' && !(order.points > 0)) return Promise.resolve(false)
  return told('order', addressOf(member), () => orderEmail({ order, thing, shipTo: more.shipTo, awarded: more.awarded, account: more.account, site: env.site }), { key: `order-${order.id}` })
}

/** 5. The welcome, once: when someone's account is made by their signing in (api/verify.ts: an inbox proved,
 * and then a number, whose six digits make it; on the list, for an address at a domain Shrug has listed), and
 * the first time someone on Shrug's list gets in (api/verify.ts: as the number finishes their first log-in,
 * whether they proved their address by their inbox or by their personal link). An account made by a payment
 * is welcomed in its receipt instead. */
export function sendWelcome(member: Row): Promise<boolean> {
  if (quiet(member)) return Promise.resolve(false)
  const to = addressOf(member)
  return told('welcome', to, () => welcomeEmail({ listed: listed(member), lp: list(member.fields[F.member.role]).includes('LP'), points: num(member.fields[F.member.points]) ?? 0, site: env.site, stop: stopLink(to) }), { key: `welcome-${member.id}`, stops: true })
}

/** 6. Someone entered a member's address at checkout as who sent them, and their order stands (orders.ts,
 * `place`, beside the receipt: an email address works as a code where Shrug keeps it in Codes). It is told the
 * referrer's own row, so it can only ever go to someone who has an account: an address typed at a checkout,
 * or kept in Codes, is not otherwise one Shrug may write to. `reward` is what they are given for it, as a
 * sentence, if anything (nothing is, yet). `order` is the order's id: the email is handed to Resend under it,
 * so that an order is told of once. */
export function sendReferralUsed(referrer: Row, reward?: string, order?: string): Promise<boolean> {
  if (quiet(referrer)) return Promise.resolve(false)
  const to = addressOf(referrer)
  return told('referral', to, () => referralEmail({ reward, site: env.site, stop: stopLink(to) }), { key: order ? `referral-${order}` : undefined, stops: true })
}

// ---- Written, and waiting for something to call them

/** 3. An order has been sent. Nothing calls this yet: Orders → Status is set to Sent by hand in Airtable, and
 * the store is not told. It wants calling once for the order's row when that happens, with where the parcel
 * can be followed if there is somewhere. */
export async function sendDispatched(orderRow: Row, tracking?: string): Promise<boolean> {
  const { order, thing, to, shipTo } = await about(orderRow)
  return told('dispatched', to, () => dispatchedEmail({ order, thing, shipTo, tracking, site: env.site }), { key: `dispatched-${orderRow.id}` })
}

/** What a member is owed word of, by their row: so many points added, or only a note of where their balance
 * now stands, or nothing. Airtable says of Members → Points, "Raise it and the member is emailed the
 * difference", and of Notified points, "the balance it last emailed about". So the difference is the balance
 * less what was last told of. Where nothing was ever told of (a row Shrug has just made, or any row from
 * before these emails), where the balance has gone down, and where the member has turned these emails off,
 * nothing is emailed: the balance is noted, and the next rise is counted from it. (An order keeps the note in
 * step itself: orders.ts.) */
// (With points off, shared/rules.ts, nobody is owed word of any: nothing is emailed and nothing is noted,
// whatever Members → Points says. Dom, 1 Dec: "Remove points within the product entirely".)
export function pointsOwed(member: Row): { added: number; balance: number } | { note: number } | null {
  if (!POINTS) return null
  const balance = num(member.fields[F.member.points]) ?? 0
  const last = num(member.fields[F.member.notified])
  if (last === balance) return null
  if (last === null || balance < last || quiet(member)) return { note: balance }
  return { added: balance - last, balance }
}

/** 4. Points given. Nothing calls this yet: Points is raised by hand in Airtable, and the store is not told.
 * It wants calling for a member's row after their balance is raised (or for every row, now and then: asked of
 * a row that is owed nothing, it does nothing). The note is written only once the email has gone, so one that
 * fails is tried again the next time. */
export async function sendPoints(member: Row): Promise<'sent' | 'noted' | 'nothing' | 'failed'> {
  const owed = pointsOwed(member)
  if (!owed) return 'nothing'
  if ('note' in owed) {
    await change(T.members, member.id, { [F.member.notified]: owed.note })
    return 'noted'
  }
  const to = addressOf(member)
  const went = await told('points', to, () => pointsEmail({ added: owed.added, reason: str(member.fields[F.member.reason]), balance: owed.balance, site: env.site, stop: stopLink(to) }), { key: `points-${member.id}-${owed.balance}`, stops: true })
  if (!went) return 'failed'
  await change(T.members, member.id, { [F.member.notified]: owed.balance })
  return 'sent'
}

/** A reservation can now be had. Nothing calls this yet: Orders → Status is set to Ready by hand in Airtable. */
export async function sendReady(orderRow: Row): Promise<boolean> {
  const { order, thing, to } = await about(orderRow)
  return told('ready', to, () => readyEmail({ order, thing, site: env.site }), { key: `ready-${orderRow.id}` })
}

/** An update is ready for an LP. Nothing calls this yet: an update is a row added to Products by hand, and
 * nothing remembers which LP has been told of which. `link` is their personal link, where one was made for
 * them (tools/link.mjs). */
export function sendUpdate(member: Row, update: { name: string; forWhom?: string; link?: string }): Promise<boolean> {
  return told('update', addressOf(member), () => updateEmail({ ...update, site: env.site }))
}

/** What someone answered in Accredited Investors Only has reached Shrug. Nothing calls this yet: the answers
 * go to the site's own inbox (api/message.js, in the desktop's folder), which would call it with the address
 * they gave. */
export function sendAnswers(to: string): Promise<boolean> {
  return told('answers', to, () => answersEmail({ site: env.site }))
}

/** A photo posted in Photo Booth has been approved. Nothing calls this yet: Shrug approves one by changing Photos → Status in Airtable (api/wall.ts), and the store is not told when. */
export function sendPhotoApproved(member: Row): Promise<boolean> {
  if (quiet(member)) return Promise.resolve(false)
  const to = addressOf(member)
  return told('photo', to, () => photoEmail({ site: env.site, stop: stopLink(to) }), { stops: true })
}
