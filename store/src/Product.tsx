import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { asksAddress, discounted, dueCents, finishOf, fitPoints, fmtCents, fmtPoints, has, MOST_AT_ONCE, mostPoints, msrpOver, numberOf, onFile, pieces, POINTS, postageCents, priceCents, promoName, promoRow, sellsMany, soldOut, times, waysOf, wayOf, type Address, type Order, type Product, type Promo } from '../shared/rules'
import { linesOf, NO_ADDRESS, partsOf, whole as wholeAddress } from '../shared/address'
import { crossed, placesOf } from '../shared/slide'
import { madeToOrder } from '../shared/colors'
import { AddressFields } from './address'
import { CARD, type Backend, type Placed, type Shop } from './backend'
import { Points, PointsMark } from './brand'
import { DESK } from './desk'
import { KindIcon, Left, Right, Tick } from './icons'
import { appleButton, Missed, Pay, useCardWindow, useDark, Waiting, whyNot } from './Pay'
import { aboutOf, faceOf, pagesOf, shotsOf, sidesOf, stopsOf, tileSizes, wholeSizes, type Shot } from './pictures'

import { linkTo, nameIn, ownTab, SOLO, titleOf } from './room'
import { Slide, type Slid } from './slide'
import { AskDone, AskField, useRequest } from './collection'
import { badgeOf, editionOf, keptOf, offCents, owned, pointsOf, readyOf, shipsOf, shipsWhen, shortOf } from './words'

// One product to a screen: its pictures, then what it is and what it costs this member. The arrows on the
// picture (and the arrow keys, and a finger drawn across it) page through that product's own pictures; the
// foot is the way to another product. Checkout and the receipt take the panel's place; the picture stays.
// Everything that is bought goes through the same checkout, whether points cover it or not: what it is,
// the one sum it comes to, and the ways to finish: the quick one first (Apple Pay, which brings its own
// address and asks for nothing), and under it where it goes and the card. The address is asked for only if
// there is none on file, a field for each part of it (address.tsx). The sums are the store's rules
// (shared/rules.ts).
//
// With points off (shared/rules.ts, `POINTS`: Dom, 1 Dec, "Remove points within the product entirely") there
// is no row of points and no slider on a thing's page or at its checkout, no button says a number of them,
// and a receipt says neither points spent nor points given. The sum at checkout is "Total" and what is paid,
// with its one quiet line of what it is made of. Everything below that speaks of points is as it was, behind
// that one switch: the most that can be used is none (`mostPoints`), so none is.
//
// An art piece's page is set out its own way (Dom, 1 Dec, evening: "Use a scrolling bar (acrylic, museum)
// inside the product checkout page, drag the bar like a volume slider. Moving from left to right changes all
// three photos… the price goes above the slider when it 'locks' onto a price point. Buy button appears once
// they've slid to a price. Replace size for description. Remove description. Keep the photo switchers. Only
// when you hover over it do the arrows appear. VIP | Acrylic | Museum. Starts on the first image and the
// slider"). Under its name is its size and nothing else. Under that is a slider with a stop for where it
// starts, VIP, and one for each way the piece is sold (slide.tsx; where each stands is shared/slide.ts). The
// page opens at VIP, on the artwork itself, with no price and no button. On a way's stop the page is that
// way's: its price is over the thumb, the button under the slider leads to its checkout, and the pictures
// beside the slider are that stop's own (pictures.ts, `stopsOf`). Between two stops nothing is priced and
// nothing can be bought, and the picture crosses from the one stop's to the next's as far as the thumb has
// travelled. (The rows for what it is made of and its size, which were here until then, are gone.)
// On 2 Dec Dom had two things back: the line that says what is in the piece, over its size ("Re-add the
// description for this product"), and the switch between its two ways, over the slider, saying Acrylic | Museum
// ("Re-add the acrylic/Framed Wood toggle"), which moves the thumb and is moved by it. The slider is narrower
// than the column, with its price-and-Own row exactly as wide ("Reduce the width of the scroller… bring the Own
// button in line with it": app.css, .ui-slide).

export type Go = (to: { view: 'store' } | { view: 'product'; id: string } | { view: 'yours' }) => void

/** No code or referral email: none is entered at checkout any more (Dom, 2 Dec). */
const NO_CODE: { promo: Promo | null; sent: string | undefined } = { promo: null, sent: undefined }

/** The colours a thing comes in, as they are drawn. An option may carry its own ("Sand #c8b89a"); these are known without. */
const COLORS: Record<string, string> = { black: '#1b1c1f', stone: '#b9b2a3', white: '#f4f4f1' }
function swatchOf(option: string): { name: string; color: string | null } {
  const hex = /\s(#[0-9a-f]{3,8})$/i.exec(option)
  const name = hex ? option.slice(0, hex.index).trim() : option
  const known = COLORS[name.toLowerCase()]
  return { name, color: hex?.[1] ?? known ?? (typeof CSS !== 'undefined' && CSS.supports('color', name.toLowerCase()) ? name.toLowerCase() : null) }
}

/** The picture a product goes by (its first photograph; an art piece's artwork, flat: pictures.ts, `faceOf`),
 * filling whatever it is put in: small for a thumbnail, and for a tile in the display (`tile`) whichever of
 * its sizes is sharp there. Until it has one, a drawing of the sort of thing it is. */
export function Picture({ product, size, tile }: { product: Product; size: number; tile?: boolean }) {
  const shot = faceOf(product)
  return shot ? (
    // (a thing on a plain ground is shown whole in a tile, on that ground: a tile is taller than the picture, and
    // would otherwise cut the sides off a wide piece)
    <img src={tile ? shot.full : shot.small} srcSet={tile ? shot.set : undefined} sizes={tile ? tileSizes(shot) : undefined} alt="" decoding="async" loading="lazy" style={tile && (shot.ground || shot.sides) ? { objectFit: 'contain', background: shot.ground ?? sidesOf(shot) } : shot.at ? { objectPosition: shot.at } : undefined} />
  ) : (
    <span className="t-3">
      <KindIcon kind={product.kind} size={size} width={size > 40 ? 1.1 : size > 22 ? 1.2 : 1.6} />
    </span>
  )
}

/** A price beside a name, in dollars: "$150", "Free", or nothing for something with no price yet. Something
 * that is only ever asked for has no price to say, and says how it is had instead. A chair's price is for
 * someone logged in: a visitor is told so in its place. */
export function Price({ product }: { product: Product; size?: number }) {
  const points = pointsOf(product)
  if (wayOf(product) === 'request') return <span className="t-3">On request</span>
  if (product.priceHidden) return <span className="t-3">Log in for price</span>
  return points === null ? null : points === 0 ? <>Free</> : <>{fmtCents(priceCents(product))}</>
}

/** What an order came to: what was paid, in dollars, and the points that were used besides. */
// (with points off, the dollars alone: an order from when there were points says nothing of them)
export function Paid({ order, size = 15 }: { order: Pick<Order, 'points' | 'paid'>; size?: number }) {
  const points = POINTS ? order.points : 0
  if (!points && !order.paid) return null
  return (
    <span className="pts-sum">
      {order.paid > 0 && <span>{fmtCents(Math.round(order.paid * 100))}</span>}
      {points > 0 && order.paid > 0 && <span> + </span>}
      {points > 0 && <Points n={points} size={size} />}
    </span>
  )
}
/** Whether an order took something that can be said: dollars, or (where there are points) points. */
export const tookOf = (order: Pick<Order, 'points' | 'paid'>): boolean => !!order.paid || (POINTS && !!order.points)

/** An address as a few lines. */
export const Lines = ({ text }: { text: string }) => (
  <>
    {text.split('\n').map((line, n) => (
      <span key={n}>
        {n > 0 && <br />}
        {line}
      </span>
    ))}
  </>
)

/** Where it is going, when there is an address on file: the address in a line, with the way to change it
 * there and then (Dom, 1 Dec: the final purchase screen "can be simplified". It was a card of its own, at the
 * head of checkout, and its way to change the address led off to My VIP). */
function ShipTo({ shipTo, onChange }: { shipTo: string; onChange: () => void }) {
  const lines = shipTo
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  return (
    <p className="co-to">
      <span>
        <span className="t-2">Ship to</span>{' '}
        {/* (each of its lines is kept together where the line turns: "San Francisco, CA 94110" is not broken before its ZIP) */}
        {lines.map((line, n) => [
          <i key={n}>
            {line}
            {n < lines.length - 1 ? ',' : ''}
          </i>,
          ' ',
        ])}
      </span>
      {/* (said in full to a reader: there are other things at a checkout that could be changed) */}
      <button type="button" className="co-text" aria-label="Change the shipping address" onClick={onChange}>
        Change
      </button>
    </p>
  )
}

/** After a visitor has paid: their payment made them an account, under the email they checked out with.
 * They are told so and asked for a phone number, for news of the order (and it is how they log in from then
 * on: it is texted six digits, and the six digits make it theirs). A number or a code that cannot be one is
 * said to be so where it was typed. With the number added they are taken to My VIP, where the order is;
 * what is left here says so, for when they come back to this window. */
function NewAccount({ backend, email, onLater, onYours }: { backend: Backend; email: string; onLater: () => void; onYours: () => void }) {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'phone' | 'code' | 'done'>('phone')
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState('')
  const WHY: Record<string, string> = { phone: 'That doesn’t look like a phone number. Include the area code.', wrong: 'That code isn’t right. Try again.', taken: 'That number is on another account. Use a different number, or log in with that account’s email.', locked: 'Too many tries. Try again in a few minutes.', expired: 'That code has run out. Send a new one.', wait: 'One was sent a moment ago. Give it a minute.' }
  /** What is wrong with what was typed, before anything is asked of the server; nothing, if it could be right. */
  const wrong = (): string => {
    if (step === 'phone') {
      if (/[a-z]/i.test(phone)) return 'A phone number is digits only.'
      const digits = phone.replace(/\D/g, '')
      if (digits.length < 10) return 'That number is too short. Include the area code.'
      if (digits.length > 15) return 'That number is too long.'
      return ''
    }
    return /^\d{6}$/.test(code) ? '' : 'The code is six digits.'
  }
  const ask = async (given?: string) => {
    const before = wrong()
    if (before) return setSaid(before)
    setBusy(true)
    setSaid('')
    const answer = await backend.phone(phone, given)
    setBusy(false)
    if ('error' in answer) return setSaid(WHY[answer.error] ?? 'That didn’t work. Try again.')
    if (!given) return setStep('code')
    setStep('done')
    // The desk shows who is logged in: it is told there is someone now. And they are taken straight to
    // My VIP, where their order is: nothing more is said here first
    DESK?.changed()
    onYours()
  }
  if (step === 'done')
    return (
      <>
        <div className="ui-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 className="t-h2">You’re all set.</h2>
          <p className="t-sm t-2">Order updates will come to that number. Open .VIP to track this order.</p>
        </div>
        <button type="button" className="ui-btn" onClick={onYours}>
          Open .VIP
        </button>
      </>
    )
  return (
    <>
      <div className="ui-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 className="t-h2">You have an account now.</h2>
        {/* (Dom, 2 Dec: "It uses the email you just checked out with. Please add your phone number for order updates." → the second sentence alone) */}
        <p className="t-sm t-2">Please add your phone number for order updates.</p>
        {step === 'phone' ? (
          <input className="ui-in" type="tel" inputMode="tel" autoComplete="tel" placeholder="+1 (___) ___ ____" aria-label="Phone number" aria-invalid={!!said || undefined} value={phone} onChange={(e) => (setPhone(e.target.value), setSaid(''))} onKeyDown={(e) => e.key === 'Enter' && !busy && void ask()} />
        ) : (
          <input className="ui-in" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="The six digits we texted" aria-label="Six-digit code" aria-invalid={!!said || undefined} value={code} onChange={(e) => (setCode(e.target.value.slice(0, 6)), setSaid(''))} onKeyDown={(e) => e.key === 'Enter' && !busy && void ask(code)} />
        )}
        {said && (
          <p className="ui-note" role="alert">
            {said}
          </p>
        )}
        <button type="button" className="ui-btn" data-busy={busy || undefined} disabled={busy || (step === 'phone' ? !phone.trim() : !code.trim())} onClick={() => ask(step === 'code' ? code : undefined)}>
          {step === 'phone' ? 'Text Me a Code' : 'Confirm'}
        </button>
      </div>
      <button type="button" className="ui-link quiet ui-other" onClick={onLater}>
        Not now
      </button>
      {email && (
        <p className="t-sm t-3" style={{ textAlign: 'center' }}>
          Your receipt is on its way to {email} either way.
        </p>
      )}
    </>
  )
}

/** Where the row of everything along the foot was scrolled to. A product's page is made afresh for each product
 * (App keys it by product), so the row would start again from its left each time one of it is picked; it is
 * kept where it was instead, as a shelf is when one browses along it (Dom, 27 Nov). */
let railAt = 0
/** How far in from an end of that row it fades, where the row goes on beyond that end (app.css, .ui-rail ol). */
const RAIL_FADE = 32
/** Says on the row which of its ends it goes on beyond, for it to fade there. A row longer than its room is cut
 * by the room's edge, and a thing cut there looked like a thing with something missing: on the last piece's
 * page the first one's picture was off the row's left edge with its name still in sight, which read as a
 * picture that had not come (the lead, 1 Dec). Faded, it reads as the row going on. */
const railEnds = (row: HTMLElement) => {
  row.toggleAttribute('data-more-before', row.scrollLeft > 1)
  row.toggleAttribute('data-more-after', row.scrollLeft < row.scrollWidth - row.clientWidth - 1)
}

export function ProductView({ shop, visiting, product, phone, backend, go, onPlaced }: { shop: Shop; /** Nobody is signed in: everything is shown, and the button is the way to the card. */ visiting?: boolean; product: Product; phone: boolean; backend: Backend; go: Go; onPlaced: (placed: Placed) => void }) {
  // The row along the foot, where it was: and moved only as far as shows the one now open, where that is off it
  const rail = useRef<HTMLOListElement>(null)
  useLayoutEffect(() => {
    const row = rail.current
    if (!row) return
    row.scrollLeft = railAt
    const on = row.querySelector<HTMLElement>('a[aria-current]')
    if (on) {
      const box = row.getBoundingClientRect()
      const it = on.getBoundingClientRect()
      // (it stands clear of where the row fades, at an end the row goes on beyond: the one open is never faded)
      const before = box.left + (on.parentElement?.previousElementSibling ? RAIL_FADE : 0) - it.left
      const after = it.right - (box.right - (on.parentElement?.nextElementSibling ? RAIL_FADE : 0))
      if (before > 0) row.scrollLeft -= before + 8
      else if (after > 0) row.scrollLeft += after + 8
    }
    railAt = row.scrollLeft
    railEnds(row)
  }, [product.id])
  // (a window made wider or narrower has more of the row in it, or less)
  useEffect(() => {
    const sized = () => rail.current && railEnds(rail.current)
    window.addEventListener('resize', sized)
    return () => window.removeEventListener('resize', sized)
  }, [])
  // The ways it is sold (an art piece: on acrylic, and framed, each a product), and everything else there is,
  // each piece once
  const ways = waysOf(shop.products, product)
  const all = pieces(shop.products)
  const at = all.findIndex((p) => p.id === (ways[0] ?? product).id)
  const way = wayOf(product)
  /** An art piece: its page has the slider, and is set out about it. */
  const art = product.kind === 'Art'
  /** A piece of the .VIP Private Collection (shared/collection.ts): not sold. Its page has no slider, there being no
   * price to slide to, and says the collection where the price, how it stands and the button were, with Request
   * (collection.tsx). Its pictures and their switchers, its name and its size are as any piece's. */
  const collected = art && !!product.collection
  // ---- An art piece's slider: its stops, where the thumb is, and which stop's pictures are showing
  /** Its stops, from the left: VIP, where it starts and nothing is sold, and then each way the piece is sold,
   * where its price falls on the track (shared/slide.ts). Each has its own pictures (pictures.ts); a piece
   * with none kept there (one whose pictures are its row's own) shows what its way has. */
  const places = art ? placesOf(ways.map((one) => priceCents(one))) : []
  const kept = art ? stopsOf(product) : null
  const stops: { label: string; at: number; way: Product | null; shots: Shot[] }[] = art
    ? [{ label: 'VIP', at: 0, way: null, shots: kept?.VIP ?? shotsOf(ways[0] ?? product).slice(0, 1) }, ...ways.map((one, n) => ({ label: finishOf(one) ?? one.name, at: places[n + 1]!, way: one, shots: (finishOf(one) && kept?.[finishOf(one)!]) || shotsOf(one) }))]
    : []
  /** The stop a product of the piece is: the first way's address is the piece's own, where its page starts, VIP. */
  const stopOf = (id: string) => (id === ways[0]?.id ? 0 : Math.max(0, stops.findIndex((stop) => stop.way?.id === id)))
  /** Where the thumb is. It starts at the left end ("Starts on the first image and the slider"), but for a
   * page opened at the address of another way of the piece ("…, Museum"), which starts on that way's stop. */
  const [slid, setSlid] = useState<Slid>(() => ({ stop: collected ? 0 : stopOf(product.id), at: 0, held: false }))
  /** The stop the thumb is on; none, while it is between two. */
  const on = !art || slid.stop === null ? null : Math.min(slid.stop, stops.length - 1)
  /** The stop it was last on: its pictures are the ones that are paged through. */
  const [home, setHome] = useState(() => (collected ? 0 : stopOf(product.id)))
  const shots = art ? (stops[Math.min(home, stops.length - 1)]?.shots ?? []) : shotsOf(product)
  /** Its pictures as they are paged through: one to a page, but for two tall photographs, which share one.
   * (An art piece's are each on a page of their own.) */
  const pages = art ? shots.map((shot) => [shot]) : pagesOf(shots)
  // What the member has to spend. It stays as it was once something is bought here, so that the receipt's
  // sums are the ones that were paid; until then it follows what they have now (below)
  const [balance, setBalance] = useState(shop.member.points)
  /** How many of it: a book can be bought several at once (shared/rules.ts), and the sums are then the lot's. */
  const [count, setCount] = useState(1)
  const many = sellsMany(product)
  /** So many of it, at its own price. */
  const whole = times(product, many ? count : 1)
  // (a code or a referral email is entered nowhere any more: Dom, 2 Dec, "Fine to kill the add a code thingy
  // entirely". The store's rules, its server and their tests keep codes and referral emails, for the day they are
  // wanted again, and so does promo.tsx; only the control and what it passed along are gone from here)
  const entered = NO_CODE
  const lot = discounted(whole, entered.promo)
  const most = mostPoints({ points: balance }, lot)
  const [option, setOption] = useState(product.options.length === 1 ? product.options[0]! : '')
  // To begin with every point it will take is used: that is its best price, and the member can ease them off
  const [wanted, setWanted] = useState(most)
  const [mode, setMode] = useState<'product' | 'checkout'>('product')
  /** The row under a piece's slider (or a book's words) is the two ways to pay, which "Own" turned it into, in place
   * (Dom, 2 Dec: "after I click 'own' that space animates simply into the two buttons above, using a simple sliding
   * motion… removing the 'checkout' step in the process"). */
  const [paying, setPaying] = useState(false)
  /** The two ways have been drawn in the row (the first time it was turned): they are kept, out of sight, from then. */
  const [armed, setArmed] = useState(false)
  const [done, setDone] = useState<Placed | null>(null)
  /** Where a finished order went, where it was given (Stripe's page, the demo's stand-in for it), or typed here (with points alone). */
  const [sentTo, setSentTo] = useState('')
  /** Where it goes, a part at a time (address.tsx): asked for where there is no address on file, or where the
   * one on file is being changed. It begins as theirs: under their own name. */
  const [parts, setParts] = useState<Address>(() => ({ ...NO_ADDRESS, name: shop.member.name }))
  /** The address on file is being changed, at checkout: its parts are in the fields, to be put right. */
  const [changing, setChanging] = useState(false)
  /** Everything that is wrong with the address is said (a button that needs one was pressed), and not only
   * what has been typed and left. */
  const [pressed, setPressed] = useState(false)
  const fields = useRef<HTMLFormElement>(null)
  /** The address has been given a name of its own: it no longer follows the member's. */
  const ownName = useRef(false)
  /** A visitor whose payment made them an account has put off giving it a phone number. */
  const [later, setLater] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  /** Which of its pictures is on show. */
  const [seen, setSeen] = useState(0)
  const swipe = useRef<number | null>(null)
  /** The card's window (Pay.tsx: Dom, 2 Dec, "pop open a Stripe checkout page"): while it is open, checkout's
   * column is the page that waits for it, "Complete on Stripe", and its heading's arrow is Cancel. */
  const dark = useDark()
  const card = useCardWindow(backend, (placed) => finish(placed), (said) => setError(said), dark)

  // Someone who logs in while they are looking at this, or spends points in another of the desk's stores,
  // is shown their own sums: every point they have now, to begin with
  useEffect(() => {
    if (done || busy || shop.member.points === balance) return
    setBalance(shop.member.points)
    setWanted(mostPoints({ points: shop.member.points }, lot))
  }, [shop.member.points]) // eslint-disable-line react-hooks/exhaustive-deps
  // Turned to the other way it is sold (the page is kept): its own sums, from the start, every point it will
  // take to begin with
  const shown = useRef(product.id)
  useEffect(() => {
    if (shown.current === product.id) return
    shown.current = product.id
    setWanted(mostPoints({ points: balance }, product))
    setOption(product.options.length === 1 ? product.options[0]! : '')
    setMode('product')
    setPaying(false)
    setArmed(false)
    setError('')
    // …and where it was turned from outside the page (the desk's own address, a link along the foot), and not
    // by the slider, the slider goes to where that way is: its own stop, or for the first way, whose address
    // is the piece's own, the start
    const want = stopOf(product.id)
    if (art && !collected && !slid.held && (want === 0 ? on === null || on > 1 : on !== want)) {
      setSlid({ stop: want, at: 0, held: false })
      setHome(want)
      setSeen(0)
    }
  }, [product.id]) // eslint-disable-line react-hooks/exhaustive-deps
  /** The slider, moved: the thumb is where it was put. On a stop the pictures are that stop's, from its first,
   * and the page is turned to the way that stop sells (at VIP, to the first of them, which is the piece's own
   * address): its price, its button and its checkout are that way's. */
  const slide = (next: Slid) => {
    setSlid(next)
    if (next.stop === null) return
    if (next.stop !== home) {
      setHome(next.stop)
      setSeen(0)
    }
    const turned = stops[next.stop]?.way ?? ways[0]
    if (turned && turned.id !== product.id) go({ view: 'product', id: turned.id })
  }
  /** Another number of them: every point the lot will take is used, to begin with, as it is for one. */
  const howMany = (n: number) => {
    const next = Math.max(1, Math.min(MOST_AT_ONCE, n))
    setCount(next)
    setWanted(mostPoints({ points: balance }, times(product, next)))
  }

  // Checkout opens at its head: what it comes to, the field for a code and the quick way to pay are what is
  // shown first, and they fit (until 1 Dec the column was taken to its foot, where the ways to pay were). Only
  // something said over the ways to pay (a payment that did not go through) is brought into sight, where the
  // column is taller than its room and has been scrolled past it
  useEffect(() => {
    if (mode !== 'checkout' || !error) return
    const now = requestAnimationFrame(() => document.querySelector('.ui-col[aria-label="Checkout"] > .ui-note, .up-sheet > .ui-note')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
    return () => cancelAnimationFrame(now)
  }, [mode, error])
  // Whoever logs in while they are looking at this: the parcel is under their name to begin with, as it is
  // for anyone who was logged in when they came (until the address is given a name of its own)
  useEffect(() => {
    if (!ownName.current && shop.member.name) setParts((was) => (was.name === shop.member.name ? was : { ...was, name: shop.member.name }))
  }, [shop.member.name])
  // The address on file, opened to be changed: the keyboard goes to the first of its fields
  useEffect(() => {
    if (changing) fields.current?.querySelector<HTMLElement>('input')?.focus()
  }, [changing])
  /** The fields for an address are under the quick way to pay, and with them checkout can be taller than the
   * room a window gives it. When the keyboard comes to one of them the column is taken to its foot, so that the
   * button under them, which takes the card, is in sight while the address is typed: it is the head of
   * checkout, which they have read, that is scrolled away (Dom, 30 Nov: the button was under the window's
   * foot). It is done at each field, and not only the first: the browser brings a field it puts the keyboard
   * in into sight by itself, and where that is the last of them it stops short of the button. Not where the
   * room is so short that the field itself would go under the heading that stays at the column's head. */
  const toFoot = (field: HTMLElement) => {
    const col = document.querySelector<HTMLElement>('.ui-col[aria-label="Checkout"], .up-sheet')
    if (!col) return
    const foot = col.scrollHeight - col.clientHeight
    if (foot <= 1 || col.scrollTop >= foot - 1) return
    const head = col.querySelector<HTMLElement>('.co-head')?.offsetHeight ?? 0
    const top = field.getBoundingClientRect().top - col.getBoundingClientRect().top + col.scrollTop
    if (top - foot < head + 4) return
    col.scrollTo({ top: foot, behavior: 'smooth' })
    // (Typing into a field has the browser bring its caret into sight, which stops the column where it is if
    // it is still on its way. So it is looked at again once it has had time to arrive, and put at its foot.)
    clearTimeout(settling.current)
    settling.current = setTimeout(() => {
      if (fields.current?.contains(document.activeElement) && col.scrollTop < col.scrollHeight - col.clientHeight - 1) col.scrollTo({ top: col.scrollHeight })
    }, 400)
  }
  const settling = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(settling.current), [])

  const points = way === 'buy' ? fitPoints({ points: balance }, lot, wanted) : 0
  const price = priceCents(lot)
  /** Its price before a code or a referral email, and what that takes off it. */
  const list = priceCents(whole)
  const codeOff = list - price
  /** What it costs someone who is not logged in, where that is more than this member is paying. */
  const msrp = way === 'buy' ? msrpOver(whole) : 0
  /** A chair: its page and its checkout are set out its own way (Dom, 1 Dec). */
  const chair = product.kind === 'Chair'
  /** A book of Shrug's (not one somebody else sells): on the desk its page is set out as a piece's is, its price and
   * how it stands in Own's row with the plain white button (Dom, 2 Dec: "refine to just show pre-order / title /
   * description / and then show $60 (.) Ships in 2-3 weeks (pre-order) and use the same styling as in the ArtStore") */
  const shelfBook = product.kind === 'Book' && !product.link
  /** Its row turns into the two ways to pay where it is: a piece's, a book's or a chair's, on the desk's layout. */
  const inPlace = !phone && (art || shelfBook || chair)
  const postage = postageCents(lot)
  const due = way === 'buy' ? dueCents(lot, points) : 0
  const asked = has(shop.orders, product)
  const bought = owned(shop.orders, product)
  const out = soldOut(product) && way !== 'request'
  const ships = asksAddress(product)
  // It is posted, and there is nowhere on file to post it: an address is wanted before a card is taken or points alone are used
  const needsAddress = ships && !onFile(shop.member.shipTo)
  /** Its fields are open: there is no address on file, or the one there is is being changed. (Only where nothing is
   * left to pay: a card's is asked on Stripe's page, and a wallet gives its own) */
  const asking = ships && (needsAddress || changing)
  /** What they hold, once it is an address, as it is kept on file and sent with the order: a few lines
   * (shared/address.ts). Nothing, until it is one. */
  const typed = asking && wholeAddress(parts) ? linesOf(parts) : ''
  /** Before a card is taken, or points alone are used: the address, where one is being asked for. What is
   * wrong with it is said under its fields, and the keyboard is put in the first of them that is wrong. */
  const addressGood = () => {
    if (!asking || wholeAddress(parts)) return true
    setPressed(true)
    requestAnimationFrame(() => fields.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    return false
  }
  const number = way === 'buy' && !out ? numberOf(product) : ''
  const needsOption = product.options.length > 0 && !option
  // Wherever points can be used the member says how many, on the product and again at checkout: all of
  // them to begin with, and fewer if they would sooner keep some and pay the rest by card
  const choosing = way === 'buy' && most > 0 && price > 0
  // At checkout the sums follow the slider at once; the way to pay is set up for the figure it comes to rest on
  const [settled, setSettled] = useState(points)
  useEffect(() => {
    const rest = setTimeout(() => setSettled(points), 350)
    return () => clearTimeout(rest)
  }, [points])
  const settledDue = way === 'buy' ? dueCents(lot, settled) : 0
  const badge = badgeOf(product, shop.orders)
  const colors = product.options.map(swatchOf)
  const label = colors.length > 0 && colors.every((c) => c.color) ? 'Color' : 'Choice'
  const neighbour = (by: number) => all[(at + by + all.length) % all.length]!
  // (every link here carries where it lands in a tab or a window of its own, which in a window of the desk is
  // the desk itself, open on that thing: room.ts, `linkTo`. A plain press is answered here, as it always was)
  const to = (p: Product) => ({ href: linkTo({ view: 'product', id: p.id }), onClick: (e: React.MouseEvent) => ownTab(e) || (e.preventDefault(), go({ view: 'product', id: p.id })) })
  /** The way to the front, as a link has it. */
  const toStore = { href: linkTo({ view: 'store' }), onClick: (e: React.MouseEvent) => ownTab(e) || (e.preventDefault(), go({ view: 'store' })) }
  // (it stops at the first picture and at the last: there is no arrow back from the first, which could be
  // taken for the way back to the shelf, nor one on from the last)
  const turn = (by: number) => setSeen((n) => Math.min(pages.length - 1, Math.max(0, n + by)))

  // The arrow keys page through this product's pictures; Escape leaves checkout, or puts the two ways to pay back
  // into the row they came out of
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      // (while the card's window is open, Escape is Cancel, as the heading's arrow is)
      if (e.key === 'Escape' && card.at !== 'pay' && !e.defaultPrevented) return toWays()
      if ((e.target as HTMLElement).closest?.('input, textarea, select, iframe, [role="slider"]') || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape' && paying) return unPay()
      if (e.key === 'Escape' && mode === 'checkout') setMode('product')
      else if (pages.length > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) turn(e.key === 'ArrowRight' ? 1 : -1)
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [mode, card.at, paying, pages.length]) // eslint-disable-line react-hooks/exhaustive-deps
  // The slider moved, or the switch pressed (what is being bought is another way of it, or nothing): the row is its own again
  useEffect(() => setPaying(false), [on])
  // (the window come back from without paying, or closed: the keyboard is on "Pay with card" again, where it was)
  const cardWas = useRef(card.at)
  useEffect(() => {
    if (cardWas.current !== 'pay' && card.at === 'pay' && paying) requestAnimationFrame(() => document.querySelector<HTMLElement>('.ui-own__pay .pay-by-card')?.focus({ preventScroll: true }))
    cardWas.current = card.at
  }, [card.at]) // eslint-disable-line react-hooks/exhaustive-deps

  // The next picture is fetched while this one is looked at, so that turning to it is at once
  useEffect(() => {
    if (pages.length > 1) for (const next of pages[(seen + 1) % pages.length] ?? []) new Image().src = next.full
  }, [seen, home, product.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const finish = (placed: Placed) => {
    setSentTo(placed.shipTo && onFile(placed.shipTo) ? placed.shipTo : onFile(typed) && due <= 0 ? typed : '')
    setDone(placed)
    setMode('product')
    setError('')
    onPlaced(placed)
  }
  const order = async () => {
    setBusy(true)
    setError('')
    const placed = await backend.order({ product: product.id, option, count: many ? count : 1, points, promo: entered.sent, shipTo: onFile(typed) ? typed : undefined })
    setBusy(false)
    if ('error' in placed) setError(whyNot(placed.error))
    else finish(placed)
  }

  // ---- The parts, as the screens have them

  /** What it comes to, in dollars: the price, less what the points take off, and the postage. */
  const total = price + postage === 0 ? 'Free' : fmtCents(due)

  const sums = (withRange: boolean, full: boolean) => (
    <dl className="ui-card rows">
      {/* A book can be bought several at once: how many is chosen here, on its page, and said again at checkout */}
      {many && way === 'buy' && !out && !done && (
        <div className="qty">
          <dt>Quantity</dt>
          <dd>
            {mode === 'product' ? (
              <span className="ui-qty" role="group" aria-label="Quantity">
                <button type="button" aria-label="One fewer" disabled={count <= 1} onClick={() => howMany(count - 1)}>
                  −
                </button>
                <output aria-live="polite">{count}</output>
                <button type="button" aria-label="One more" disabled={count >= MOST_AT_ONCE} onClick={() => howMany(count + 1)}>
                  +
                </button>
              </span>
            ) : (
              count
            )}
          </dd>
        </div>
      )}
      {/* A member's price is the VIP price, and over it is what it costs someone who is not logged in (Dom, 1
          Dec: "Add MSRP above to show the price that they would have been paying if they were logged out") */}
      {msrp > 0 && (
        <div className="msrp">
          <dt>MSRP</dt>
          <dd>
            <s>{fmtCents(msrp)}</s>
          </dd>
        </div>
      )}
      <div>
        <dt>
          {msrp > 0 ? 'VIP price' : 'Price'}
          {many && count > 1 && <span className="t-3"> · {count} × {fmtCents(priceCents(product))}</span>}
        </dt>
        <dd>{list === 0 ? 'Free' : fmtCents(list)}</dd>
      </div>
      {/* (a code, or a referral email, that was entered at checkout: what it is, and what it takes off) */}
      {way === 'buy' && codeOff > 0 && entered.promo && (
        <div className="code">
          <dt>
            {promoName(entered.promo)} <span className="t-3">· {entered.promo.percent}% off</span>
          </dt>
          <dd>−{fmtCents(codeOff)}</dd>
        </div>
      )}
      {POINTS && way === 'buy' && price > 0 && most > 0 && (
        <div className="pts">
          <dt>
            <Points n={points} /> <span className="t-3">of your {fmtPoints(balance)}</span>
          </dt>
          <dd>{points > 0 ? `−${fmtCents(offCents(points))}` : fmtCents(0)}</dd>
        </div>
      )}
      {POINTS && withRange && choosing && (
        <div className="range">
          {/* A list of sums has a name and a figure on every row: this row's are the slider's own */}
          <dt className="sr">Points to use</dt>
          <dd>
            <input
              type="range"
              className="ui-range"
              min={0}
              max={most}
              step={most % 10 === 0 ? 10 : 1}
              value={points}
              style={{ ['--at' as string]: `${most ? (points / most) * 100 : 0}%` }}
              aria-label={`Points to use, up to ${fmtPoints(most)}`}
              aria-valuetext={`${fmtPoints(points)} points, ${fmtCents(offCents(points))} off, ${fmtCents(due)} to pay`}
              onChange={(e) => setWanted(Number(e.target.value))}
            />
          </dd>
        </div>
      )}
      {full && way === 'buy' && postage > 0 && (
        <div>
          <dt>Shipping</dt>
          <dd>{fmtCents(postage)}</dd>
        </div>
      )}
      {/* (on its own page a thing with nothing to add to its price and nothing taken off it has no total to say: it is its price) */}
      {full && way === 'buy' && price + postage > 0 && (mode === 'checkout' || postage > 0 || points > 0) && (
        <div className="total">
          <dt>Total</dt>
          <dd>{total}</dd>
        </div>
      )}
    </dl>
  )

  // At checkout the rows are one line (Dom, 1 Dec: "this can be simplified on the final purchase screen. Total
  // price using X points = price"): what is to be paid, and with how many points. What that is made of is
  // still to be read before anyone pays, since shipping is charged: one quiet line under it, the price (a
  // member's is the VIP price; what it costs someone logged out is on the thing's own page), what a code took
  // off it, and the shipping. Nothing, where the sum is the price and no more.
  // (Dom, 2 Dec: "small and subtile, similar to the $340 · Ships in 2–3 weeks / own display from the previous
  // screen". The sum is that line, at checkout's head; this, quieter, under it, where there is more to it than
  // its price: a code taken is said by the control for codes, under both, with what it took off)
  const madeOf = [
    `${msrp > 0 ? 'VIP price' : 'Price'} ${list === 0 ? 'Free' : fmtCents(list)}${many && count > 1 ? ` (${count} × ${fmtCents(priceCents(product))})` : ''}`,
    way === 'buy' && postage > 0 ? `Shipping ${fmtCents(postage)}` : '',
  ].filter(Boolean)
  // The points they are using, theirs to ease off: said, with the slider close under it (Dom, 1 Dec: "tighten
  // this a little to save space"). With points off (shared/rules.ts) there is none
  const tally = POINTS && choosing && (
    <div className="ui-card co-sum">
      {(
        <div className="co-pts">
          <p className="co-pts__says">
            <span>
              <Points n={points} /> <span className="t-3">of your {fmtPoints(balance)}</span>
            </span>
            <b>{points > 0 ? `−${fmtCents(offCents(points))}` : fmtCents(0)}</b>
          </p>
          <input
            type="range"
            className="ui-range"
            min={0}
            max={most}
            step={most % 10 === 0 ? 10 : 1}
            value={points}
            style={{ ['--at' as string]: `${most ? (points / most) * 100 : 0}%` }}
            aria-label={`Points to use, up to ${fmtPoints(most)}`}
            aria-valuetext={`${fmtPoints(points)} points, ${fmtCents(offCents(points))} off, ${fmtCents(due)} to pay`}
            onChange={(e) => setWanted(Number(e.target.value))}
          />
        </div>
      )}
    </div>
  )

  const swatches = product.options.length > 0 && (
    <div className="ui-field">
      <span className="t-sm t-2">
        {label} · <b>{option ? swatchOf(option).name : 'Choose one'}</b>
      </span>
      <div className="ui-swatches" role="group" aria-label={label}>
        {product.options.map((choice) => {
          const { name, color } = swatchOf(choice)
          return (
            <button key={choice} type="button" className="ui-sw" aria-pressed={option === choice} aria-label={name} title={name} disabled={mode === 'checkout'} onClick={() => setOption(choice)}>
              <span style={{ background: color ?? 'var(--surface-3)' }} />
            </button>
          )
        })}
      </div>
    </div>
  )

  // An art piece: its slider (Dom, 1 Dec, evening), where the switch between the two ways was (Dom, 30 Nov: "we
  // default to Acrylic + have a toggle switcher to Framed"). Each way is still its own product, at its own
  // price: on a way's stop the page is turned to it. The price over the thumb is the stop's own way's
  const slider = art && !collected && stops.length > 1 && (
    <Slide name="How it is made" stops={stops.map((stop) => ({ label: stop.label, at: stop.at, price: stop.way && wayOf(stop.way) === 'buy' && !stop.way.priceHidden ? (priceCents(stop.way) === 0 ? 'Free' : fmtCents(priceCents(stop.way))) : '' }))} slid={{ ...slid, stop: on }} onSlide={slide} />
  )
  // …and over it, the switch between the ways it is sold, back where it stood before the slider came (Dom, 2 Dec:
  // "Re-add the acrylic/Framed Wood toggle (switching Framed Wood for Museum)"): Acrylic | Museum, Apple's small
  // segmented control. It and the slider are one control seen twice: a press on a way takes the thumb to that
  // way's stop, as if it had been slid there, and the way the thumb is on is the one lit here. At VIP, and
  // between two stops, neither is. (Each keeps its own role and name; neither speaks for the other.)
  const finishes = art && !collected && stops.length > 2 && (
    <div className="ui-ways" role="group" aria-label="Acrylic or Museum">
      {stops.map((stop, n) =>
        n === 0 ? null : (
          <button key={stop.label} type="button" aria-pressed={on === n} disabled={mode === 'checkout'} onClick={() => on !== n && slide({ stop: n, at: stop.at, held: false })}>
            {stop.label}
          </button>
        ),
      )}
    </div>
  )
  /** What it is made of and how large it is, where Shrug has said (Dom, 30 Nov: "so that people know the details"). */
  // (not of an art piece: its size is under its name, and which way it is made is the slider's to say)
  const details = !art && (product.material || product.size) && (
    <dl className="ui-facts">
      {product.material && (
        <div>
          <dt>Material</dt>
          <dd>{product.material}</dd>
        </div>
      )}
      {product.size && (
        <div>
          <dt>Size</dt>
          <dd>{product.size}</dd>
        </div>
      )}
    </dl>
  )

  /** The one white button, and what it does. Anything bought goes on to checkout; asking and reserving are one press. */
  // On the desk's pages, a piece's row, a book's and a chair's turn into the two ways to pay where they are (Dom, 2
  // Dec); on a phone's page (the store's own site, narrow) the button still brings checkout up in its sheet
  const checkOut = () => {
    setError('')
    setPressed(false)
    card.cancel()
    if (!inPlace) return setMode('checkout')
    // (the two ways are drawn, out of sight, the first time; and turned to a frame later, so that they slide in)
    flushSync(() => setArmed(true))
    requestAnimationFrame(() => {
      flushSync(() => setPaying(true))
      // (the keyboard goes to the first of the two)
      document.querySelector<HTMLElement>('.ui-own__pay .pay-apple, .ui-own__pay .pay-by-card')?.focus({ preventScroll: true })
    })
  }
  /** Escape: the two ways go back into the row they came out of, with the keyboard on its button again. */
  const unPay = () => {
    setPaying(false)
    setError('')
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.ui-own__face .ui-btn')?.focus({ preventScroll: true }))
  }
  /** Cancel, while the card's window is open: it is closed, and the two ways are there again, with the keyboard
   * on "Pay with card", where it was. The sum is as it was. */
  const toWays = () => {
    card.cancel()
    setError('')
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.ui-col.co .pay-by-card, .up-sheet .pay-by-card, .ui-own__pay .pay-by-card')?.focus())
  }
  const button = (() => {
    if (way !== 'buy' && asked) return { text: way === 'request' ? 'Requested' : 'Reserved', off: true }
    if (out) return { text: 'Sold out', off: true }
    if (bought && product.left === null && !product.editionOf && price === 0) return { text: 'Yours', off: true }
    // A visitor can buy what is paid for with money: the payment makes their account. Asking, reserving and
    // what costs nothing need someone for the order to belong to, so those are the way in instead
    // (in a window of the desk, the desk's Log In, which says what it was opened for)
    // A chair's price is for someone logged in: the way to it is the way in
    if (product.priceHidden) return DESK ? { text: 'Log in to enquire', act: () => DESK!.logIn('price') } : { text: 'Sign in to see the price', act: () => window.location.assign(`${CARD}?signin=store`) }
    if (visiting && !(way === 'buy' && due > 0)) {
      const what = way === 'request' ? 'request' : way === 'reserve' ? 'reserve' : 'claim'
      return DESK ? { text: `Log in to ${what}`, act: () => DESK!.logIn(way === 'request' ? 'request' : 'store') } : { text: `Sign in to ${what}`, act: () => window.location.assign(`${CARD}?signin=store`) }
    }
    if (needsOption) return { text: label === 'Color' ? 'Choose a color' : 'Choose one', off: true }
    if (way === 'request') return { text: 'Request', act: order }
    if (way === 'reserve') return { text: 'Reserve', act: order }
    const verb = product.status === 'Pre-order' ? 'Pre-order' : 'Buy'
    // An art piece's button says what pressing it leads to and no figure (Dom, 30 Nov: "Own today + on the left
    // 'Price (dot) Available now'"; 1 Dec, late: "The button should be own, rather than own today")
    if (product.kind === 'Art') return { text: verb === 'Buy' ? 'Own' : verb, act: checkOut }
    // A chair's is small too, beside what it comes to (Dom, 1 Dec: "Make the checkout button small to match with
    // the checkout button in the ArtStore")
    if (chair) return { text: verb, act: checkOut }
    // A book of Shrug's, on the desk, says its word alone, as Own's does: what it comes to is beside it (Dom, 2 Dec)
    if (inPlace && due > 0) return { text: verb, act: checkOut }
    // In dollars, as everything is: what is left to pay once the points they are using have come off
    if (due > 0) return { text: `${verb} for ${fmtCents(due)}`, act: checkOut }
    return { text: POINTS && points > 0 ? `${verb} with ${fmtPoints(points)} points` : price + postage === 0 ? `${verb === 'Buy' ? 'Claim' : verb} for free` : `${verb} for ${fmtCents(0)}`, act: checkOut }
  })()
  /** It is somebody else's, and is bought where its own page is (a book Shrug likes: Dom, 1 Dec). */
  const elsewhere = !!product.link
  // (its way there is the plain white button Own's is, at that button's size, and says where it goes: Dom, 2 Dec,
  // "Grey Purchase on Amazon needs to be a better looking colour (white). Called Go to Amazon. Smaller button".
  // app.css, .ui-btn.out)
  const press = elsewhere ? (
    <a className="ui-btn plain out" href={product.link!} target="_blank" rel="noopener noreferrer">
      Go to Amazon
      <span className="sr"> (opens in a new tab)</span>
    </a>
  ) : (
    // (an art piece's is the plain white button the desk has elsewhere, WS's Learn More: app.css, .ui-btn.plain. Dom, 1 Dec, late)
    <button type="button" className={`ui-btn${art || (shelfBook && !phone) ? ' plain' : ''}${button.off ? ' off' : ''}`} data-busy={busy || undefined} disabled={button.off || busy} onClick={button.act}>
      {button.text}
    </button>
  )
  const caption = elsewhere ? '' : way !== 'buy' && asked ? `${way === 'request' ? 'We’ll write to you about it.' : 'We’ll let you know when it’s ready.'} It is kept in .VIP for you.` : ''
  // A pre-order says when it is sent, where Shrug has said. One with a price is paid for now, so it is not
  // "reserved"; one with none yet is only kept for them
  // (one that is paid for now says when it is sent: the day Shrug has named, or in two to three weeks. One only
  // kept for them, with no price yet, says a day only if there is one)
  const sent = shipsWhen(product)
  const dated = shipsOf(product)
  const preorder = product.status === 'Pre-order' && !elsewhere && !asked && !bought && (
    <p className="t-words">{way === 'reserve' ? `Reserve a copy and we’ll let you know when it’s ready.${dated ? ` It ships ${dated}.` : ''}` : sent ? `Ships ${sent}.` : 'We’ll email you when it ships.'}</p>
  )
  const said = error && (
    <p className="ui-note" role="alert">
      {error}
    </p>
  )

  // A chair: what it comes to and how it stands, in one quiet line, with the button beside it. (The points a
  // member would put towards it are checkout's to ask, as the address is.)
  // (a color made to order says so, as the studio they came from has just said it: "Made to Order · 2–3 weeks")
  // (a piece at Museum is made once it is bought, and says when it is sent where the rest say "Available now":
  // Dom, 1 Dec, late, "Ships in 2-3 weeks". words.ts, `readyOf`)
  const stands = out ? 'Sold out' : bought ? 'You own this' : product.status === 'Pre-order' ? (sent ? `Ships ${sent}` : 'Pre-order') : chair && madeToOrder(product.name) ? 'Made to Order · 2–3 weeks' : readyOf(product)
  /** An art piece can be bought where the slider is: on the stop of a way it is sold, once the page is that
   * way's. At VIP, and between two stops, nothing is priced and there is no button ("Buy button appears once
   * they've slid to a price"). */
  const sells = art && on !== null && on > 0 && stops[on]?.way?.id === product.id
  /** Its price, as the line beside its button says it. */
  // (a book's is what will be paid, the book and the postage together, as the sums it had said in all: Dom's "$60",
  // $55 and $5)
  const figure = way === 'buy' && !product.priceHidden ? (shelfBook || chair ? total : price === 0 ? 'Free' : fmtCents(priceCents(product))) : ''
  /** The row can turn into the two ways to pay: on the desk, where its button leads on to paying for it. */
  const paysHere = inPlace && button.act === checkOut && due > 0 && settledDue > 0
  // (Apple's script is had as soon as the page can be paid for, so that Apple's button is ready when the row turns)
  useEffect(() => {
    if (paysHere) void appleButton()
  }, [paysHere])
  /** What is being bought, as checkout drew it: the card's window draws it at its head (stripe.tsx). */
  const asShown = { picture: faceOf(product)?.small, name: titleOf(product), sub: [finishOf(product) ?? '', option ? swatchOf(option).name : '', editionOf(number)].filter(Boolean).join(' · ') }
  /** A piece's row, or a book's, with what it turns into: the two ways to pay (Pay.tsx), in the same place. */
  const turnRow = (show: boolean, slid = true) => (
    <div className={`ui-own${slid ? ' ui-own--slid' : ''} ui-own--turns`} data-paying={(paying && paysHere) || undefined}>
      {show && (
        <Turn
          paying={paying && paysHere}
          face={
            <>
              <p className="ui-own__says">
                {figure && <b>{figure}</b>}
                {figure && <i aria-hidden="true"> · </i>}
                <span>{stands}</span>
              </p>
              {press}
            </>
          }
          pay={
            paysHere && armed && (
              <Pay backend={backend} product={product} option={option} count={many ? count : 1} points={settled} promo={entered.sent} cents={settledDue} stripeKey={shop.stripeKey} ships={ships} visiting={visiting} card={card} shown={asShown} row onDone={finish} onError={setError} />
            )
          }
        />
      )}
    </div>
  )
  const own = art ? (
    // An art piece's row is under its slider: its price and how it stands, set as the line was before the
    // slider ("$150 · Available now": Dom, 1 Dec, late, "keep the price and available now styling next to the
    // newly coloured simple white button"), and the button beside it. (The price is over the thumb as well, as
    // Dom asked of the slider.) The row's room is kept while it is empty, so that the slider does not move
    // under the hand that is dragging it when the button comes and goes. Pressed, it is the two ways to pay
    turnRow(sells)
  ) : shelfBook ? (
    turnRow(true)
  ) : (
    // (a chair's line says what it comes to, with the points they are using and the shipping, which the sums over it
    // set out; across its column, as it always was. Dom, 2 Dec, of the chair: "It's just the second page (checkout)
    // that's being removed": its "Buy" turns the row as Own does)
    chair && turnRow(true, false)
  )
  // A piece of the .VIP Private Collection: in place of its price, how it stands and Own, the collection's name,
  // set as that line is (".VIP" firm, the rest quiet), and Request, the same plain white button (collection.tsx)
  const ask = useRequest(titleOf(product))
  const [mark, ...named] = (product.collection ?? '').split(' ')
  const keptPress = (
    <button type="button" className={`ui-btn plain${ask.step === 'done' ? ' off' : ''}`} data-busy={ask.step === 'sending' || undefined} disabled={ask.step === 'done' || ask.step === 'sending'} onClick={ask.press}>
      {ask.button}
    </button>
  )
  const keptRow = (
    <>
      <div className="ui-own ui-own--kept">
        <p className="ui-own__says">
          <b>{mark}</b> <span>{named.join(' ')}</span>
        </p>
        {ask.step === 'typing' ? null : keptPress}
      </div>
      <AskField ask={ask} />
      <AskDone ask={ask} />
    </>
  )
  /** For a visitor looking at something a member pays less for: the way to that price. */
  const vip = visiting && way === 'buy' && !!product.msrp && !product.priceHidden && !done && (
    <p className="ui-vip">
      Members pay less.{' '}
      <button type="button" className="ui-link" onClick={() => (DESK ? DESK.logIn('vip') : window.location.assign(`${CARD}?signin=store`))}>
        Log in for the VIP price
      </button>
    </p>
  )

  /** What is said under a thing's name: the line that says what it is (of a book that is somebody else's, a
   * paragraph to read: Dom, 1 Dec, "use the short description of the book found on Amazon"; shared/loved.ts).
   * Under an art piece's it is its line, where the catalogue has one, and then its size (Dom, 2 Dec: "Re-add the
   * description for this product. (Some products are going to have descriptions)", with his example, "Celebrating
   * Steve on a scatter of photographs, washed in deep blue with a flash of red. 11 × 17 inches"; from 1 Dec,
   * evening, until then it was the size alone). Nothing, where it has neither. */
  const about = art ? (
    product.description || product.size ? (
      <>
        {product.description && <p className="t-words ui-said">{product.description}</p>}
        {product.size && <p className="t-words ui-size">{product.size}</p>}
      </>
    ) : null
  ) : product.description ? (
    <p className={elsewhere ? 'ui-about' : shelfBook && !phone ? 't-words ui-said' : 't-words'}>{product.description}</p>
  ) : null

  const page = pages[seen] ?? null
  const shot = page?.[0] ?? null
  /** Which of all its pictures one is, counted from one. */
  const nth = (one: Shot) => shots.indexOf(one) + 1
  // (a photograph that says what it shows is described by that: "Solar Orange Workspace chair, from behind")
  const altOf = (one: Shot) => one.alt ?? (shots.length > 1 ? `${product.name}: picture ${nth(one)} of ${shots.length}` : product.name)
  /** One picture, as its tile shows it. */
  const pictured = (one: Shot, alt: string) => (
    <>
      {/* A photograph is shown whole, and the same picture, out of focus, fills the tile behind it: a tall
          one and a wide one sit alike. A picture made to fill its place (a chair in its studio) fills it */}
      {/* (a studio shot is whole on a tile painted as its own two sides are: the studio runs on to the tile's edges) */}
      {one.ground || one.sides ? <span className="ui-media-ground" style={{ background: one.ground ?? sidesOf(one) }} aria-hidden="true" /> : !one.fills && <img className="ui-media-bg" src={one.small} alt="" aria-hidden="true" />}
      {/* (a photograph of one thing, a book Shrug likes in Shrug's own photograph of it, fills the tile about
          that thing, edge to edge, with the thing whole: Dom, 1 Dec, "Use a full screen photo for the preview") */}
      <img className={`ui-media-pic${one.fills ? ' fills' : one.sides ? ' whole' : one.subject ? ' about' : ''}`} key={one.full} src={one.full} srcSet={one.set} sizes={wholeSizes(one)} alt={alt} decoding="async" style={aboutOf(one)} />
    </>
  )
  /** Where it has no picture: a drawing of the sort of thing it is. */
  const drawn = (
    <span className="t-3">
      <KindIcon kind={product.kind} size={phone ? 40 : 64} width={1.1} />
    </span>
  )
  /** The way from one of its pictures to the next: the arrows at the picture's sides, and the dots at its foot. */
  const turns = pages.length > 1 && (
    <>
      {seen > 0 && (
        <button type="button" className="ui-round prev" aria-label="Previous picture" onClick={() => turn(-1)}>
          <Left />
        </button>
      )}
      {seen < pages.length - 1 && (
        <button type="button" className="ui-round next" aria-label="Next picture" onClick={() => turn(1)}>
          <Right />
        </button>
      )}
      {/* (said as pictures where each has a page of its own, as most have; as pages where two share one) */}
      <ol className="ui-dots" aria-label={pages.length === shots.length ? `Picture ${seen + 1} of ${shots.length}` : `Page ${seen + 1} of ${pages.length} of its ${shots.length} pictures`}>
        {pages.map((s, n) => (
          <li key={s[0]!.full}>
            <button type="button" className={n === seen ? 'at' : undefined} aria-label={s.length > 1 ? `Pictures ${nth(s[0]!)} and ${nth(s[1]!)}` : `Picture ${nth(s[0]!)}`} aria-current={n === seen ? 'true' : undefined} onClick={() => setSeen(n)} />
          </li>
        ))}
      </ol>
    </>
  )
  // An art piece's pictures go with its slider ("Moving from left to right changes all three photos"). Each
  // stop's picture is a layer of the tile, one over another in the stops' order, each covering the tile: the
  // stop the thumb is on, or has passed, is whole, and the one it is travelling to is as far in as the thumb
  // has travelled towards it (shared/slide.ts, `crossed`). So between two stops the picture crosses from the
  // one stop's to the next's with the thumb, and settles when it locks. A stop shows the picture it was left
  // on while it is the one being paged through, and its first otherwise. (All are there from the start, so
  // that each has arrived before it is crossed to.) Someone who has asked for less motion is shown no
  // crossing: the picture is the last stop's until the thumb is on another.
  const calm = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const across = art ? crossed(on !== null ? stops[on]!.at : slid.at, stops.map((stop) => stop.at)) : null
  /** How much of a stop's picture is seen, from none of it (0) to all of it (1). */
  const litOf = (n: number): number => (!across ? 0 : calm ? (n <= (on ?? home) ? 1 : 0) : n <= across.from ? 1 : n === across.to ? across.t : 0)
  /** The stop whose picture is the one being looked at: the topmost that is at least half in. */
  const top = stops.reduce((best, _, n) => (litOf(n) >= 0.5 ? n : best), 0)
  const media =
    art && stops.length > 1 ? (
      <>
        {stops.map((stop, n) => {
          const one = stop.shots[n === home ? Math.min(seen, stop.shots.length - 1) : 0]
          return (
            <div key={stop.label} className="ui-media-layer" data-stop={stop.label} data-on={n === on || undefined} style={{ opacity: litOf(n) }} aria-hidden={n !== top || undefined}>
              {one ? pictured(one, one.alt ?? titleOf(product)) : drawn}
            </div>
          )
        })}
        {/* (the arrows and the dots are a stop's own: they are there while the thumb is on it) */}
        {on !== null && turns}
      </>
    ) : (
      <>
        {page && shot ? (
          page.length > 1 ? (
            // Two tall photographs share the page, side by side, and fill it between them
            <div className="ui-media-pair">
              {page.map((one) => (
                <img key={one.full} src={one.full} srcSet={one.set} sizes="(max-width: 739px) 50vw, 30vw" alt={altOf(one)} decoding="async" />
              ))}
            </div>
          ) : (
            pictured(shot, altOf(shot))
          )
        ) : (
          drawn
        )}
        {turns}
      </>
    )

  const receipt = done && (
    <>
      <span className="ui-check">
        <Tick />
      </span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: phone ? 6 : 8 }}>
        <h1 className="t-title">{done.order.status === 'Requested' ? 'Requested.' : done.order.status === 'Pre-order' ? (done.order.points || done.order.paid ? 'Pre-ordered.' : 'Reserved.') : 'It’s yours.'}</h1>
        <p className="t-words">{done.order.status === 'Requested' ? 'We’ll write to you about it.' : done.order.status === 'Pre-order' ? ((done.order.paid || done.order.points ? sent : dated) ? `It ships ${done.order.paid || done.order.points ? sent : dated}. We’ll email you when it is on its way.` : 'We’ll let you know when it’s ready.') : 'We’ll email you when it is on its way.'}</p>
      </div>
      <dl className="ui-card rows">
        <div>
          <dt>Reference</dt>
          <dd>{done.order.reference}</dd>
        </div>
        <div>
          <dt>Item</dt>
          <dd>
            {nameIn({ name: done.order.productName })}
            {done.order.option ? `, ${swatchOf(done.order.option).name}` : ''}
          </dd>
        </div>
        {done.order.number && (
          <div>
            <dt>Edition</dt>
            <dd>{editionOf(done.order.number)}</dd>
          </div>
        )}
        {way === 'buy' && (
          <div>
            <dt>Paid</dt>
            <dd>{tookOf(done.order) ? <Paid order={done.order} /> : 'Free'}</dd>
          </div>
        )}
        {done.order.promo && (
          <div className="promo">
            <dt>{promoRow(done.order.promo)[0]}</dt>
            <dd>{promoRow(done.order.promo)[1]}</dd>
          </div>
        )}
        {ships && (onFile(sentTo) || onFile(shop.member.shipTo)) && (
          <div>
            <dt>Ship to</dt>
            <dd>{brief(onFile(sentTo) ? sentTo : shop.member.shipTo)}</dd>
          </div>
        )}
      </dl>
      {POINTS && (done.awarded ?? 0) > 0 && (
        <p className="ui-earned" role="status">
          <PointsMark size={16} />
          You earned {fmtPoints(done.awarded!)} points for this purchase.
        </p>
      )}
    </>
  )
  const after =
    done?.account === 'new' && !later ? (
      // A visitor's payment made them an account: they are told so, and asked for the number they will log in with
      <NewAccount backend={backend} email={done.email ?? ''} onLater={() => setLater(true)} onYours={() => go({ view: 'yours' })} />
    ) : (
      // (no buttons under a receipt: Dom, 2 Dec, "Please remove both buttons". The window's own back button is the
      // way back, and the order is in .VIP. On its own site, with no window round it, the store's bar is)
      done?.account === 'theirs' && <p className="t-sm t-2">That email already has an account, so this order is kept with it. Log in and open .VIP to see it.</p>
    )

  // Checkout: the same whether points cover it or not, and the same for everything that is bought (Dom, 1
  // Dec: the final purchase screen, simpler; 2 Dec, one page with nothing to fill in). What it is; the one sum it
  // comes to, in a quiet line, with what it is made of under it and the way to add a code; then the two ways
  // to pay, side by side (Pay.tsx). Where it goes is asked by whichever way pays: a wallet gives its own, and
  // Stripe's page asks. With nothing left to pay, where it goes (the address on file, in a line with the way to
  // change it, or the fields for one) and one button that places the order.
  const where = !ships ? null : asking ? (
    <AddressFields
      value={parts}
      box={fields}
      shown={pressed}
      onEnter={toFoot}
      onChange={(next) => {
        if (next.name !== parts.name) ownName.current = true
        setParts(next)
        setError('')
      }}
      // (back to the address on file, and to the way to change it, where the keyboard was)
      onCancel={changing ? () => (setChanging(false), setPressed(false), setError(''), requestAnimationFrame(() => document.querySelector<HTMLElement>('.co-to .co-text')?.focus())) : undefined}
    />
  ) : (
    <ShipTo shipTo={shop.member.shipTo} onChange={() => (setParts(partsOf(shop.member.shipTo)), setPressed(false), setError(''), setChanging(true))} />
  )
  /** The card's window is open: checkout's column is the page that waits for it (Pay.tsx, `Waiting`). */
  const waiting = card.at !== 'pay'
  // (a chair's checkout: Dom, 1 Dec, "We don't need a reminder of the product at the top of the checkout area on
  // the WS chair checkout page")
  const checkout = (
    <>
      {!chair && !waiting && (
        <div className="ui-item">
          <span className="ui-thumb lg">
            <Picture product={product} size={20} />
          </span>
          <div>
            <b>{titleOf(product)}</b>
            {/* (which way an art piece is made, which color, and which of the edition: nothing, where there is none of them) */}
            {(finishOf(product) || option || number) && <span className="t-sm t-2">{[finishOf(product) ?? '', option ? swatchOf(option).name : '', editionOf(number)].filter(Boolean).join(' · ')}</span>}
          </div>
        </div>
      )}
      {/* (nothing to fill in: Dom, 2 Dec, "Remove your name and email for the receipt on this page. We can ask in
          the next step". Stripe's page asks them, and a wallet gives them) */}
      {!waiting && tally}
      {/* What it comes to, in one quiet line, as a piece's own page says its price ("$340 · Ships in 2–3 weeks"),
          with what it is made of under it where there is more to it than its price */}
      {!waiting && way === 'buy' && (
        <div className="co-line">
          <p className="ui-own__says">
            <b>{total}</b>
            <i aria-hidden="true"> · </i>
            <span>{stands}</span>
          </p>
          {(madeOf.length > 1 || msrp > 0 || (POINTS && points > 0) || (many && count > 1)) && <p className="co-made">{madeOf.join(' · ')}</p>}
        </div>
      )}
      {!waiting && said}
      {due > 0 ? (
        settledDue > 0 ? (
          <div className="ui-pay" data-moving={settled !== points || undefined}>
            <Pay
              backend={backend}
              product={product}
              option={option}
              count={many ? count : 1}
              points={settled}
              promo={entered.sent}
              cents={settledDue}
              stripeKey={shop.stripeKey}
              ships={ships}
              visiting={visiting}
              // (the window's waiting is this column's: its heading and its arrow back are checkout's own, above)
              card={card}
              shown={asShown}
              onDone={finish}
              onError={setError}
            />
          </div>
        ) : (
          <button type="button" className="ui-btn off" disabled>
            Pay {fmtCents(due)}
          </button>
        )
      ) : (
        <>
          {/* Points alone give no address: it goes to the one on file, or to the one typed here */}
          {where}
          <button type="button" className="ui-btn" data-busy={busy || undefined} disabled={busy} onClick={() => addressGood() && order()}>
            Confirm order
          </button>
        </>
      )}
    </>
  )

  if (phone)
    return (
      <>
        <main className="up-body" style={done ? { gap: 16, paddingTop: 28 } : undefined}>
          {done ? (
            receipt
          ) : (
            <>
              <figure
                className={`up-media${art ? ' art' : ''}`}
                data-held={slid.held || undefined}
                onTouchStart={(e) => (swipe.current = e.touches[0]!.clientX)}
                onTouchEnd={(e) => {
                  const from = swipe.current
                  swipe.current = null
                  const moved = from === null ? 0 : e.changedTouches[0]!.clientX - from
                  // A finger drawn across the picture turns to the next one, or the one before
                  if (pages.length > 1 && Math.abs(moved) > 48) turn(moved < 0 ? 1 : -1)
                }}
              >
                {media}
              </figure>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {((badge && !bought && !art) || keptOf(product)) && (
                  <div className="ui-meta">
                    {badge && !bought && !art && <span className={`ui-badge${badge.tone ? ` ${badge.tone}` : ''}`}>{badge.text}</span>}
                    {keptOf(product) && <span className="ui-badge">{keptOf(product)}</span>}
                  </div>
                )}
                <h1 className="t-title">{titleOf(product)}</h1>
                {product.by && <p className="t-words ui-by">by {product.by}</p>}
                {about}
              </div>
              {finishes}
              {slider}
              {details}
              {!art && preorder}
              {swatches}
              {!art && !elsewhere && way !== 'reserve' && !product.priceHidden && sums(true, true)}
              {/* (how an art piece stands, on a stop that sells it: its price is over the slider's thumb. The
                  line's room is kept while there is nothing to say) */}
              {collected && (
                <>
                  <p className="ui-own__says">
                    <b>{mark}</b> <span>{named.join(' ')}</span>
                  </p>
                  <AskField ask={ask} />
                  <AskDone ask={ask} />
                </>
              )}
              {art && !collected && (
                <p className="ui-own__says ui-own__says--slid">
                  {sells && figure && <b>{figure}</b>}
                  {sells && figure && <i aria-hidden="true"> · </i>}
                  {sells && <span>{stands}</span>}
                </p>
              )}
              {caption && <p className="t-sm t-3">{caption}</p>}
              {mode === 'product' && said}
            </>
          )}
        </main>
        <div className="up-dock" role="region" aria-label={done ? 'What next' : titleOf(product)}>
          {done ? (
            after
          ) : (
            <>
              {/* (an art piece's button is there once the slider is on a way it is sold: its room is kept meanwhile) */}
              {collected ? keptPress : art && !sells ? <span className="up-dock__room" /> : press}
              <div className="up-pager">
                {all.length > 1 ? (
                  <span className="up-step">
                    <a className="ui-round sm" aria-label={`Previous: ${neighbour(-1).name}`} {...to(neighbour(-1))}>
                      <Left size={16} />
                    </a>
                    <span>
                      {at + 1} of {all.length}
                    </span>
                    <a className="ui-round sm" aria-label={`Next: ${neighbour(1).name}`} {...to(neighbour(1))}>
                      <Right size={16} />
                    </a>
                  </span>
                ) : (
                  <span />
                )}
                <a className="ui-link" {...toStore}>
                  View all
                  <Right size={16} />
                </a>
              </div>
            </>
          )}
        </div>
        {mode === 'checkout' && !done && (
          <>
            <div className="up-veil" onClick={() => setMode('product')} />
            <section className="up-sheet" aria-label="Checkout" data-step={waiting ? 'waiting' : 'ways'}>
              {waiting ? (
                <div className="co-head">
                  <button type="button" className="ui-round sm" aria-label="Cancel, and back to checkout" onClick={toWays}>
                    <Left size={16} />
                  </button>
                  <h1 className="t-h2">Complete on Stripe</h1>
                </div>
              ) : (
                <h1 className="t-h2">Checkout</h1>
              )}
              {checkout}
            </section>
          </>
        )}
      </>
    )

  return (
    <>
      <main className="ui-main">
        <figure className={`ui-media${art ? ' art' : ''}`} data-held={slid.held || undefined}>
          {media}
        </figure>
        {done ? (
          // (it runs to its foot in the smallest window, clear of the row along the window's foot: app.css, .ui-col.co-done)
          <section className="ui-col co-done" aria-label="Receipt" key="receipt">
            {receipt}
            {after}
          </section>
        ) : mode === 'checkout' ? (
          <section className="ui-col co" aria-label="Checkout" key="checkout" data-step={waiting ? 'waiting' : 'ways'}>
            {/* Its heading, with the way back to the thing beside it, stays at the head of the column whatever
                the column has in it: where the room is too short for all of checkout it is the rest that is
                scrolled, under the heading, and never the heading that is cut off (Dom, 30 Nov) */}
            {/* (while the card's window is open the one way back is Cancel: it closes the window, and checkout is
                the two ways to pay again. Dom, 2 Dec, "a 'Complete on Stripe' page… and wait for completion") */}
            <div className="co-head">
              {waiting ? (
                <button type="button" className="ui-round sm" aria-label="Cancel, and back to checkout" onClick={toWays}>
                  <Left size={16} />
                </button>
              ) : (
                <a className="ui-round sm" href={linkTo({ view: 'product', id: product.id })} aria-label={`Back to ${titleOf(product)}`} onClick={(e) => ownTab(e) || (e.preventDefault(), setMode('product'))}>
                  <Left size={16} />
                </a>
              )}
              <h1 className="t-title">{waiting ? 'Complete on Stripe' : 'Checkout'}</h1>
            </div>
            {checkout}
          </section>
        ) : waiting ? (
          // "Pay with card" pressed in a product's row: the column waits on the card's window, as checkout's did,
          // and Cancel (or the window closed) is the product's page again, with the two ways in its row
          <section className="ui-col co" aria-label="Complete on Stripe" key="waiting" data-step="waiting">
            <div className="co-head">
              <button type="button" className="ui-round sm" aria-label={`Cancel, and back to ${titleOf(product)}`} onClick={toWays}>
                <Left size={16} />
              </button>
              <h1 className="t-title">Complete on Stripe</h1>
            </div>
            <Waiting card={card} />
          </section>
        ) : (
          <section className="ui-col" aria-label={titleOf(product)} key="product">
            {((badge && !bought && !art) || keptOf(product)) && (
              <div className="ui-meta">
                {badge && !bought && !art && <span className={`ui-badge${badge.tone ? ` ${badge.tone}` : ''}`}>{badge.text}</span>}
                {keptOf(product) && <span className="ui-badge">{keptOf(product)}</span>}
              </div>
            )}
            <div className="ui-name">
              <h1 className="t-title">{titleOf(product)}</h1>
              {product.by && <p className="t-words ui-by">by {product.by}</p>}
              {about}
            </div>
            {finishes}
            {slider}
            {/* (a book of Shrug's is its tag, its name, its words and its row, and nothing else: Dom, 2 Dec. Its
                sums, how many of it and when it is sent are in the row now; a reservation keeps the line that says
                what reserving it does) */}
            {!shelfBook && details}
            {!art && (!shelfBook || way === 'reserve') && preorder}
            {swatches}
            {!art && !shelfBook && !elsewhere && way !== 'reserve' && !product.priceHidden && sums(true, true)}
            {said}
            {vip}
            {collected ? keptRow : art || chair || shelfBook ? own : press}
            {/* (the card's window closed without paying: said quietly, under the two ways) */}
            {paying && paysHere && card.missed && <Missed />}
            {caption && <p className="t-sm t-3">{caption}</p>}
          </section>
        )}
      </main>
      {/* (in a window that shows this one thing of the room's, there is no row of the room's other things) */}
      {!SOLO && (
      <nav className="ui-rail" aria-label="Everything in the store">
        <ol ref={rail} onScroll={(e) => ((railAt = e.currentTarget.scrollLeft), railEnds(e.currentTarget))}>
          {all.map((p, n) => {
            // (an art piece is theirs if either way it is sold is)
            const theirs = waysOf(shop.products, p).some((one) => owned(shop.orders, one))
            return (
              <li key={p.id}>
                <a aria-current={n === at ? 'true' : undefined} {...to(p)}>
                  <span className="ui-thumb">
                    <Picture product={p} size={20} />
                  </span>
                  {/* (its name, and whether it is theirs or to be ordered ahead: its price is on its own page. Dom, 27 Nov) */}
                  <span>
                    {shortOf(p)}
                    {(theirs || pointsOf(p) === null) && <small>{theirs ? 'You own this' : 'Pre-order'}</small>}
                  </span>
                </a>
              </li>
            )
          })}
        </ol>
        <a className="ui-link" {...toStore}>
          View all
          <Right size={16} />
        </a>
      </nav>
      )}
    </>
  )
}

/** An address in a few words, for a receipt: who, and which city. */
/** A row's two faces, one over the other in the same place: what it says with its button (`face`), and the two
 * ways to pay (`pay`), which it turns into with one short slide, the one out as the other comes in (app.css,
 * .ui-own--turns). The face that is not showing can be neither reached nor read (`inert`). */
function Turn({ paying, face, pay }: { paying: boolean; face: ReactNode; pay: ReactNode }) {
  const front = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    front.current?.toggleAttribute('inert', paying)
    back.current?.toggleAttribute('inert', !paying)
  }, [paying, !!pay])
  return (
    <>
      <div className="ui-own__face" ref={front}>
        {face}
      </div>
      {pay && (
        <div className="ui-own__pay ui-pay" ref={back}>
          {pay}
        </div>
      )}
    </>
  )
}

const brief = (shipTo: string) => {
  const lines = shipTo.split('\n').filter((line) => line.trim())
  const city = (lines.length > 2 ? lines[lines.length - 1]! : '').split(',')[0]!.trim()
  return [lines[0], city].filter(Boolean).join(', ')
}
