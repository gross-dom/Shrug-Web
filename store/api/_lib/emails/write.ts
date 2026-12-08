import { finishOf, fmtCents, fmtPoints, pieceOf, POINTS, promoRow, type Kind, type Order } from '../../../shared/rules.js'
import { mailOf, type Mail, type Piece } from './layout.js'

// The emails the store sends (Dom, 1 Dec: "We need automated emails for the following: 1. Confirmation emails,
// after purchasing a product 2. Code emails, when signing up for an account 3. Confirmation email when a
// product has been dispatched 4. Confirmation email when your account has been given points 5. Welcome to
// Shrug.VIP post sign-up 6. When someone uses your email address code to get $$ off 7. More?").
//
// Each is written here and nowhere else: a function that is told plain things (an order, a number of points,
// where the site is) and answers with the email, its subject, its HTML and its plain text. None of them
// reads Airtable, the clock or the server's settings, and none sends anything: `send.ts` does that. So each
// can be looked at (tools/email-previews.mjs) and held to its words (tests/run.mjs) with nothing behind it.
//
// The words are the site's own wherever it has them: an order's email says what its receipt says on the page
// (store/src/Product.tsx, store/src/words.ts), so that the two can never tell someone different things.
// Nothing is said that the store does not know: no day a parcel arrives, no amount it was not told.
//
// With points off (shared/rules.ts, `POINTS`: Dom, 1 Dec, "Remove points within the product entirely") none of
// them says the word or a figure of them: a receipt says the dollars that were paid, the welcome says nothing
// of a balance, and the email that says points were given is not sent at all (send.ts).

/** What an order is of: the sort of thing, and for a pre-order the day it is sent, where Shrug has named one
 * (Products → Ships on). Null where the catalogue no longer has it. */
export type Thing = { kind: Kind; shipsOn?: string | null } | null

type Ordered = Pick<Order, 'reference' | 'status' | 'productName' | 'option' | 'number' | 'points' | 'paid'> & { promo?: string }

/** Where the site is, without the stroke at its end. */
const at = (site: string, path = '/') => `${String(site ?? '').replace(/\/+$/, '')}${path}`
/** My VIP, where what is a member's is: their card, their points, their orders. */
// (that is the page behind My VIP's cog since 1 Dec, when its window became a store itself: the address names it)
const myVip = (site: string) => at(site, '/?open=vip&at=settings')
/** A number that is one, or nothing: so that a row with a hole in it never prints the hole. */
const sum = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0)
const pointsOf = (n: number) => `${fmtPoints(n)} ${n === 1 ? 'point' : 'points'}`

// ---- The words an order's email shares with its receipt on the page (store/src/words.ts says the same, and
// tests/run.mjs holds the two together).

const DAY = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
/** How long a pre-order takes to be sent, where Shrug has not named a day (Dom, 26 Nov): the words after "Ships". */
export const SHIPS_IN = 'in 2–3 weeks'
/** The day a pre-order is sent, as it is written: "February 15, 2027". Nothing where none is named. */
export function shipsOn(thing: Thing): string | null {
  if (!thing?.shipsOn || !/^\d{4}-\d{2}-\d{2}$/.test(thing.shipsOn)) return null
  const day = new Date(`${thing.shipsOn}T12:00:00Z`)
  return Number.isNaN(day.getTime()) ? null : DAY.format(day)
}
/** "3/5", as the server numbers an edition, said as "No. 3 of 5". */
export const editionOf = (number: string) => (number ? `No. ${number.replace('/', ' of ')}` : '')
/** What an order came to, in words: "$680 + 8,400 points", "$40", "1,000 points", or nothing. (With points
 * off, the dollars alone: "$680", "$40", or nothing.) */
export const paidOf = (order: Pick<Order, 'points' | 'paid'>) => [sum(order.paid) ? fmtCents(Math.round(sum(order.paid) * 100)) : '', POINTS && sum(order.points) ? `${fmtPoints(sum(order.points))} points` : ''].filter(Boolean).join(' + ')
/** What a receipt's Paid row says of an order that took something: what it came to, or Free. (An order from
 * when there were points, which took points and no dollars, was not free: with points off nothing is said.) */
const paidRow = (order: Pick<Order, 'points' | 'paid'>) => paidOf(order) || (!POINTS && sum(order.points) > 0 ? '' : 'Free')

/** What was ordered, as rows: the thing, the way it is made (an art piece), what was chosen, how many, and which of an edition. */
function itemRows(order: Pick<Order, 'productName' | 'option' | 'number'>, thing: Thing): [string, string][] {
  const named = { kind: thing?.kind ?? ('Other' as Kind), name: order.productName ?? '' }
  const finish = finishOf(named)
  // (how many of a book is said at the end of the option, "Stone, Quantity: 3": shared/rules.ts, manyOf)
  const option = String(order.option ?? '')
  const many = /(?:^|,\s*)Quantity:\s*(\d+)\s*$/.exec(option)
  return [
    ['Item', finish ? pieceOf(named) : named.name],
    ['Finish', finish ?? ''],
    ['Option', many ? option.slice(0, many.index).trim() : option.trim()],
    ['Quantity', many ? many[1]! : ''],
    ['Edition', editionOf(String(order.number ?? ''))],
  ]
}

const ORDER_WHY = 'You are getting this because of an order made with this email address at Shrug.VIP.'
const ACCOUNT_WHY = 'You are getting this because you have an account at Shrug.VIP.'
const stopOf = (to: string | undefined) => (to ? { to, what: 'Stop emails like this one' } : undefined)

// ---- 1. An order (Dom: "Confirmation emails, after purchasing a product")

/** Which sort of order it is. They are the page's own five receipts, and one the page has no words for:
 *   bought      paid for, with money, points or both
 *   unlocked    a document, opened with points
 *   preordered  a pre-order that was paid for
 *   reserved    a pre-order with no price yet: a place kept, and nothing taken
 *   requested   something sold on request, asked for
 *   review      money arrived for an order that no longer adds up: Shrug looks at it by hand */
export type OrderSort = 'bought' | 'unlocked' | 'preordered' | 'reserved' | 'requested' | 'review'
export const sortOf = (order: Pick<Order, 'status' | 'points' | 'paid'>, thing: Thing): OrderSort =>
  order.status === 'Needs review' ? 'review' : order.status === 'Requested' ? 'requested' : order.status === 'Pre-order' ? (sum(order.points) || sum(order.paid) ? 'preordered' : 'reserved') : thing?.kind === 'Document' ? 'unlocked' : 'bought'

export interface OrderData {
  order: Ordered
  thing: Thing
  /** Where it is sent, as the order keeps it: a few lines. Nothing for what is not posted. */
  shipTo?: string
  /** The points buying it awarded. */
  awarded?: number
  /** The payment made their account (a visitor's): what is on it to begin with. */
  account?: { points: number } | null
  site: string
}

export function orderEmail({ order, thing, shipTo = '', awarded = 0, account = null, site }: OrderData): Mail {
  const sort = sortOf(order, thing)
  const what = String(order.productName ?? '').trim()
  const day = shipsOn(thing)
  // (a document is read, not posted: where its order's row has the address on file, as the store writes it, that is not where it goes)
  const posted = thing?.kind !== 'Document' && String(shipTo ?? '').trim() !== ''
  const ON_ITS_WAY = 'We’ll email you when it is on its way.'
  // (each is what its receipt says on the page: Product.tsx, `receipt`)
  const said: Record<OrderSort, { subject: string; title: string; lead: string }> = {
    bought: { subject: what ? `${what} is yours` : 'It’s yours', title: 'It’s yours.', lead: posted ? ON_ITS_WAY : '' },
    unlocked: { subject: `Unlocked: ${what || 'your order'}`, title: 'It’s yours.', lead: 'It is open to you from now on.' },
    preordered: { subject: `Pre-ordered: ${what || 'your order'}`, title: 'Pre-ordered.', lead: `It ships ${day ?? SHIPS_IN}. ${ON_ITS_WAY}` },
    reserved: { subject: `Reserved: ${what || 'your order'}`, title: 'Reserved.', lead: day ? `It ships ${day}. ${ON_ITS_WAY}` : 'We’ll let you know when it’s ready.' },
    requested: { subject: `Requested: ${what || 'your order'}`, title: 'Requested.', lead: 'We’ll write to you about it.' },
    // (the page has no receipt of its own for this one. My VIP says of it "Being checked")
    review: { subject: `We have your payment${what ? ` for ${what}` : ''}`, title: 'We have your payment.', lead: 'This order is being checked by us before it goes any further. We’ll write to you about it.' },
  }
  const { subject, title, lead } = said[sort]
  const taken = sort === 'bought' || sort === 'unlocked' || sort === 'preordered' || sort === 'review'
  const promo = String(order.promo ?? '').trim()
  const pieces: Piece[] = [
    { is: 'title', text: title },
    { is: 'words', text: lead },
    {
      is: 'rows',
      rows: [
        ['Reference', order.reference],
        ...itemRows(order, thing),
        ['Paid', taken ? paidRow(order) : ''],
        // (what was entered at checkout, as the order keeps it, "Code VIP10, 10% off" or "Referred by
        // ada@example.com, 10% off", as the row the page's receipt has: shared/rules.ts, `promoRow`)
        promo ? promoRow(promo) : ['Code', ''],
        ['Ships', order.status === 'Pre-order' && day ? day : ''],
        ['Ship to', posted ? shipTo : ''],
      ],
    },
    { is: 'words', text: POINTS && sum(awarded) > 0 ? `You earned ${pointsOf(sum(awarded))} for this purchase.` : '' },
    ...(account
      ? ([
          { is: 'head', text: 'You have an account now.' },
          { is: 'words', text: `It uses this email address${POINTS && sum(account.points) > 0 ? `, and has ${pointsOf(sum(account.points))} on it` : ''}. Log in with it, and this order is waiting in .VIP for you.` },
        ] satisfies Piece[])
      : []),
    { is: 'button', text: 'View in .VIP', to: myVip(site) },
  ]
  return mailOf({ subject, preheader: [`Order ${order.reference}.`, lead].filter(Boolean).join(' '), pieces, why: ORDER_WHY, site: at(site) })
}

// ---- 2. The sign-in code (Dom: "Code emails, when signing up for an account"). Its subject and its first words
// are what they have always been, and its last line is as Dom set it on 8 Dec; how it is set out is the shared one's.

export function codeEmail({ code }: { code: string }): Mail {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`
  return mailOf({
    subject: `${spaced} is your Shrug VIP code`,
    preheader: 'It lasts ten minutes.',
    pieces: [
      { is: 'code', lead: 'Your code is', code: spaced },
      // (Dom, 8 Dec: "If you didn’t ask for a code, please ignore this message.")
      { is: 'words', text: 'It lasts ten minutes. If you didn’t ask for a code, please ignore this message.' },
    ],
  })
}

// ---- 3. Sent (Dom: "Confirmation email when a product has been dispatched")

export interface DispatchedData {
  order: Pick<Order, 'reference' | 'productName' | 'option' | 'number'>
  thing: Thing
  shipTo?: string
  /** Where the parcel can be followed, where whoever sent it has one. Left out, nothing is said of following it. */
  tracking?: string
  site: string
}

export function dispatchedEmail({ order, thing, shipTo = '', tracking, site }: DispatchedData): Mail {
  const what = String(order.productName ?? '').trim()
  return mailOf({
    subject: `On its way: ${what || 'your order'}`,
    preheader: `Order ${order.reference} has been sent.`,
    pieces: [
      { is: 'title', text: 'It’s on its way.' },
      { is: 'words', text: 'Your order has been sent.' },
      { is: 'rows', rows: [['Reference', order.reference], ...itemRows(order, thing), ['Ship to', shipTo]] },
      // (a link that is not one is no button, and the way to My VIP stands in its place)
      /^https?:\/\/\S+$/i.test(String(tracking ?? '').trim()) ? { is: 'button', text: 'Track it', to: String(tracking).trim() } : { is: 'button', text: 'View in .VIP', to: myVip(site) },
    ],
    why: ORDER_WHY,
    site: at(site),
  })
}

// ---- 4. Points (Dom: "Confirmation email when your account has been given points"). With points off it is
// never sent (send.ts, `sendPoints`): it is kept as it was written, for the day they are wanted again.

export interface PointsData {
  /** How many were added. */
  added: number
  /** Members → Reason: it finishes the sentence "+250 for …" ("the intro to Ada"). */
  reason?: string | null
  /** What they have now. */
  balance: number
  site: string
  /** Where these emails are turned off. */
  stop?: string
}

export function pointsEmail({ added, reason, balance, site, stop }: PointsData): Mail {
  const plus = `+${fmtPoints(sum(added))}`
  const why = String(reason ?? '').trim()
  const line = why ? `${plus} for ${why}${/[.!?]$/.test(why) ? '' : '.'}` : `${plus} ${sum(added) === 1 ? 'point' : 'points'}.`
  return mailOf({
    subject: `${plus} ${sum(added) === 1 ? 'point' : 'points'}`,
    preheader: `${line} You have ${pointsOf(sum(balance))}.`,
    pieces: [
      { is: 'title', text: 'You’ve been given points.' },
      { is: 'words', text: line },
      { is: 'rows', rows: [['Your balance', pointsOf(sum(balance))]] },
      { is: 'button', text: 'Open .VIP', to: myVip(site) },
    ],
    why: ACCOUNT_WHY,
    site: at(site),
    stop: stopOf(stop),
  })
}

// ---- 5. Welcome (Dom: "Welcome to Shrug.VIP post sign-up")

export interface WelcomeData {
  /** They are on Shrug's list: a member Shrug has given a Role. It opens differently for them. */
  listed?: boolean
  /** They are an LP, who reads the updates of the funds they are in. */
  lp?: boolean
  /** What their account has on it to begin with. */
  points?: number
  site: string
  stop?: string
}

export function welcomeEmail({ listed = false, lp = false, points = 0, site, stop }: WelcomeData): Mail {
  const opening = listed ? 'You’re on Shrug’s list, and your account is ready.' : 'Your account is made.'
  const pieces: Piece[] = [
    { is: 'title', text: 'Welcome to Shrug.VIP.' },
    { is: 'words', text: opening },
    { is: 'words', text: POINTS && sum(points) > 0 ? `You have ${pointsOf(sum(points))}. Points take dollars off what you buy in the stores: 10 points are $1.` : '' },
    { is: 'words', text: POINTS ? 'Your card, your points and what you order are kept in .VIP, for you to see any time.' : 'Your card and what you order are kept in .VIP, for you to see any time.' },
    { is: 'words', text: lp ? 'Updates written for the funds you are in are in the Updates folder.' : '' },
    { is: 'button', text: 'Open Shrug.VIP', to: at(site) },
  ]
  return mailOf({ subject: 'Welcome to Shrug.VIP', preheader: `${opening} Your card is waiting in .VIP for you.`, pieces, why: ACCOUNT_WHY, site: at(site), stop: stopOf(stop) })
}

// ---- 6. A referral used (Dom: "When someone uses your email address code to get $$ off"). It goes to
// whoever's address was entered at checkout. It never says who entered it, or what they bought: that is
// theirs. What the referrer is given for it, if anything, is Shrug's to say, and is said only when it is told.

export interface ReferralData {
  /** What they are given for it, as a sentence: "200 points have been added to your balance." Left out, nothing is said of a reward. */
  reward?: string
  site: string
  stop?: string
}

export function referralEmail({ reward, site, stop }: ReferralData): Mail {
  const given = String(reward ?? '').trim()
  const pieces: Piece[] = [
    { is: 'title', text: 'Someone you sent just ordered.' },
    { is: 'words', text: 'At checkout they entered your email address as the person who sent them.' },
    { is: 'words', text: given },
    { is: 'button', text: 'Open .VIP', to: myVip(site) },
  ]
  return mailOf({ subject: 'Someone you sent ordered at Shrug.VIP', preheader: 'At checkout they entered your email address as the person who sent them.', pieces, why: ACCOUNT_WHY, site: at(site), stop: stopOf(stop) })
}

// ---- 7. "More?" The ones that needed nothing new decided. (What a visitor's purchase makes them, an account,
// is said in the order's own email, above: one email about one purchase.)

/** A reservation that can now be had (Orders → Status becomes Ready): the page said "We’ll let you know when it’s ready." */
export function readyEmail({ order, thing, site }: { order: Pick<Order, 'reference' | 'productName' | 'option' | 'number'>; thing: Thing; site: string }): Mail {
  const what = String(order.productName ?? '').trim()
  return mailOf({
    subject: `Ready: ${what || 'what you reserved'}`,
    preheader: `Order ${order.reference}. What you reserved can be had now.`,
    pieces: [
      { is: 'title', text: 'It’s ready.' },
      { is: 'words', text: 'What you reserved can be had now.' },
      { is: 'rows', rows: [['Reference', order.reference], ...itemRows(order, thing)] },
      { is: 'button', text: 'View in .VIP', to: myVip(site) },
    ],
    why: ORDER_WHY,
    site: at(site),
  })
}

/** An update is ready for an LP to read: the Updates folder says "We’ll email you when the first one does."
 * `link` is their own way in, where they have one (tools/link.mjs); without it, the folder. */
export function updateEmail({ name, forWhom, link, site }: { name: string; /** Who it was written for, as the folder says it: "Shrug 1 LPs". */ forWhom?: string; link?: string; site: string }): Mail {
  const what = String(name ?? '').trim() || 'An update'
  return mailOf({
    subject: `${what} is ready to read`,
    preheader: 'It is in your Updates folder at Shrug.VIP.',
    pieces: [
      { is: 'title', text: 'A new update.' },
      { is: 'words', text: `${what} is ready to read. It is in your Updates folder at Shrug.VIP.` },
      {
        is: 'rows',
        rows: [
          ['Update', what],
          ['Written for', String(forWhom ?? '')],
        ],
      },
      { is: 'button', text: 'Read it', to: /^https?:\/\/\S+$/i.test(String(link ?? '').trim()) ? String(link).trim() : at(site, '/?open=updates') },
    ],
    why: 'You are getting this because you are an LP in a Shrug fund.',
    site: at(site),
  })
}

/** What was answered in Accredited Investors Only has reached Shrug. Its last page says "Thank you, we’ll be in touch." */
export function answersEmail({ site }: { site: string }): Mail {
  return mailOf({
    subject: 'We have your answers',
    preheader: 'Thank you, we’ll be in touch.',
    pieces: [
      { is: 'title', text: 'Thank you, we’ll be in touch.' },
      { is: 'words', text: 'What you answered in Accredited Investors Only has reached Shrug.' },
      { is: 'button', text: 'Open Shrug.VIP', to: at(site) },
    ],
    why: 'You are getting this because this email address was given in Accredited Investors Only at Shrug.VIP.',
    site: at(site),
  })
}

/** A photo posted in Photo Booth by someone who is not on the list waits for Shrug; this is for when Shrug has approved it. */
export function photoEmail({ site, stop }: { site: string; stop?: string }): Mail {
  return mailOf({
    subject: 'Your photo is on the wall',
    preheader: 'Shrug has approved the photo you posted in Photo Booth.',
    pieces: [
      { is: 'title', text: 'Your photo is on the wall.' },
      { is: 'words', text: 'Shrug has approved the photo you posted in Photo Booth. Everyone can see it now.' },
      { is: 'button', text: 'Open Photo Booth', to: at(site, '/?open=photo-booth') },
    ],
    why: ACCOUNT_WHY,
    site: at(site),
    stop: stopOf(stop),
  })
}

// ---- The dataroom's invitation (Dom, 7 Dec: "send very specific people invitations who are whitelisted in our
// backend"). It is sent when one of Shrug's team presses Email Invitation in Settings → Dataroom Access, to the
// address on that row and to no other. It says how they get in and nothing of what is inside.

export function inviteEmail({ name = '', email, site }: { /** Their name, as the team has it: the first of it greets them. */ name?: string; email: string; site: string }): Mail {
  const first = name.trim().split(/\s+/)[0] ?? ''
  return mailOf({
    subject: 'Your invitation to Shrug’s dataroom',
    preheader: 'Log in with this email address.',
    pieces: [
      { is: 'title', text: first ? `${first}, you’re invited.` : 'You’re invited.' },
      { is: 'words', text: `Shrug has invited you to its dataroom. Log in with ${email}: a six-digit code is emailed to you each time, and that is all you need.` },
      { is: 'button', text: 'Open the Dataroom', to: at(site) },
    ],
    why: 'You are getting this because Shrug invited this email address to its dataroom.',
    site: at(site),
  })
}
