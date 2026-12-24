import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { dueCents, finishOf, fmtCents, has, mostPoints, notOurs, pieceOf, POINTS, postageCents, priceCents, soldOut, waysOf, wayOf, type Product } from '../../../store/shared/rules'
import { shotsOf, type Shot } from '../../../store/src/pictures'
import { keptOf, owned, readyOf, shipsOf, shipsWhen } from '../../../store/src/words'
import { account, askLogIn } from '../../os/account'
import { forWhom } from '../../os/forwhom'
import { THANKS, useRequest } from '../../../store/src/collection'
import { postToShrug } from './outbox'
import { looked, useShop } from '../../os/shop'
import { useStore } from '../../os/store'
import { haptic } from '../native'
import { closeSheet, openSheet, sys } from '../system'
import { BackButton, Screen, useApp } from '../ui'
import { addedHere, checkOut } from './Buying'
import { WHOLE } from './routes'
import { drawnOn, optionName, Pic, plain } from './storebits'
import { Wallet } from './Wallet'

// One thing the store sells, as a screen of the phone's own, set out as Apple's store sets one out (Dom,
// 27 Nov: its product page is the basis for ours): its name and what it costs at the head of the page; its
// photographs in a card with rounded corners, on the photograph's own ground so that it sits flush in it,
// the next one showing at the card's side, drawn across with a finger, with dots under it that say which;
// then what it is, in a line or two, what there is to choose of it (a colour), what it is made of and how
// large it is where Shrug has said, and of an edition how many there are and how many are left (never of an
// art piece: Dom, 30 Nov); and, floating at the foot and always in reach, its price and the one button. An art
// piece is sold two ways, each a product: under its name is which, on acrylic to begin with, and the other a
// press away (Dom, 30 Nov: "we default to Acrylic + have a toggle switcher to Framed").
// (The framed one is called Museum: Dom, 1 Dec, evening. On the desk a piece's page has a slider, VIP | Acrylic |
// Museum, where its switch was; this page keeps its switch, and says Museum where it said Framed Wood. Each way
// has its own photographs, after the artwork, which leads either way: the piece on acrylic is not shown as the
// framed one, nor a frame as the piece on acrylic. store/src/pictures.ts.)
// The button brings checkout up over this page (Buying.tsx): nobody leaves the page to buy.
//
// Turned from one way to the other, nothing on the page changes size or place (Dom, 3 Dec: "Size of image + toggles
// shouldn't change when I tap between Acrylic and Museum inside ArtStore, even if there's just one image it should
// fit the frame"): a piece's cards are the page's width across and one height whichever way is shown, the dots'
// line is kept where a way has one photograph, and the switch's two parts are equal, their words one weight. The
// switch is the phone's own capsule of two, its white pane sliding to the way chosen ("Improve design of
// acrylic/museum toggles"). At the foot, the price and how it stands are in the middle of the bar's room, on one
// middle line ("Centre align available now / ships in 2-3 weeks inside the button"). A book that is somebody else's
// has no bar at its foot at all: "Go to Amazon" is a small button under its words ("just be a small button rather
// than being inside a container").
//
// It is the thing and what is said of it, and nothing else (Dom, 30 Nov: "make this page really simple (just
// the product and its description)"): what it costs to send, and how many of it, are checkout's to say and to
// ask, once someone is buying it.

/** The colours a thing comes in, as they are drawn. An option may carry its own ("Sand #c8b89a"); these are known without. */
const COLORS: Record<string, string> = { black: '#1b1c1f', stone: '#b9b2a3', white: '#f4f4f1' }
const colorOf = (option: string): string | null => /\s(#[0-9a-f]{3,8})$/i.exec(option)?.[1] ?? COLORS[optionName(option).toLowerCase()] ?? null

/** A photograph, whole, over the page and on the page's own white, under the bar: the card cuts a photograph
 * to its own shape, and a piece is worth seeing to its edges (Dom, 30 Nov: "This should be on a white
 * background, not black with gradient"). A finger draws the next across here too. The bar's own arrow puts
 * it away (the page tells the bar so), as a press anywhere on it does, or Escape. */
function Whole({ name, shots, at, onClose }: { name: string; shots: Shot[]; at: number; onClose: () => void }) {
  const track = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(at)
  useLayoutEffect(() => {
    const el = track.current
    if (el) el.scrollLeft = at * el.clientWidth
    const before = document.activeElement as HTMLElement | null
    el?.focus({ preventScroll: true })
    return () => before?.focus?.({ preventScroll: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div
      className="pd-whole"
      role="region"
      aria-label={`${name}: its pictures, whole`}
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.stopPropagation(), onClose()
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') track.current?.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * track.current.clientWidth, behavior: 'smooth' })
      }}
    >
      {/* (it can be drawn across with the keyboard too: the arrows) */}
      <div ref={track} className="pd-whole__track" tabIndex={0} role="group" aria-label={`Picture ${seen + 1} of ${shots.length}. Press to close`} onClick={onClose} onScroll={(e) => setSeen(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {shots.map((shot, n) => (
          <div key={shot.full} className="pd-whole__slide" style={plain(shot.ground) ? { background: shot.ground } : undefined}>
            <img src={shot.full} srcSet={shot.set} sizes="100vw" alt={shot.alt ?? (shots.length > 1 ? `${name}: picture ${n + 1} of ${shots.length}` : name)} decoding="async" draggable={false} />
          </div>
        ))}
      </div>
      {shots.length > 1 && (
        <div className="pd-dots pd-dots--over" aria-hidden>
          {shots.map((shot, n) => (
            <i key={shot.full} data-at={n === seen || undefined} />
          ))}
        </div>
      )}
    </div>
  )
}

/** A product's photographs, each in a card, side by side: a finger draws the next across, and it comes to rest. */
function Gallery({ product, name, shots, drawn, steady, onWhole }: { product: Product; /** What it goes by here: an art piece's own name, without the way it is made. */ name: string; shots: Shot[]; drawn: string; /** It is one of the ways a piece is sold, and the page is turned between them: its cards are one size whichever way is shown and however many photographs that way has (below). */ steady?: boolean; onWhole: (n: number) => void }) {
  const track = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(0)
  /** How far it is from one card to the next. */
  const stride = () => {
    const el = track.current
    const first = el?.firstElementChild as HTMLElement | null
    const next = first?.nextElementSibling as HTMLElement | null
    return first && next ? next.offsetLeft - first.offsetLeft : (el?.clientWidth ?? 1)
  }
  const to = (n: number) => track.current?.scrollTo({ left: n * stride(), behavior: 'smooth' })
  // Nothing photographed yet: a book is drawn as its cover, from its title, as the shelf draws it; anything
  // else is its name on the same ground
  if (!shots.length)
    return (
      <div className="pd-gallery" aria-hidden>
        <div className="pd-track" data-one>
          <span className="pd-slide pd-slide--drawn" data-book={product.kind === 'Book' || undefined}>
            <span className="pd-drawn" style={{ background: drawn }}>
              <b>{name}</b>
              {product.kind === 'Book' && <small>{product.by ?? 'Shrug'}</small>}
            </span>
          </span>
        </div>
      </div>
    )
  return (
    <div className="pd-gallery" data-steady={steady || undefined}>
      <div
        ref={track}
        className="pd-track"
        data-one={shots.length === 1 || undefined}
        role="group"
        aria-roledescription="carousel"
        aria-label={shots.length > 1 ? `${name}: picture ${seen + 1} of ${shots.length}` : name}
        onScroll={(e) => setSeen(Math.min(shots.length - 1, Math.round(e.currentTarget.scrollLeft / Math.max(1, stride()))))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') e.preventDefault(), to(Math.min(shots.length - 1, Math.max(0, seen + (e.key === 'ArrowRight' ? 1 : -1))))
        }}
      >
        {shots.map((shot, n) => (
          <button key={shot.full} type="button" className="pd-slide" data-soft={shot.soft ? '' : undefined} style={shot.ground ? { background: shot.ground } : undefined} aria-label={`${shot.alt ?? (shots.length > 1 ? `${name}: picture ${n + 1} of ${shots.length}` : name)}. See it whole`} onClick={() => onWhole(n)}>
            {/* (an artwork is whole in its card, on a ground of its own colours: itself, out of focus, as the desk's store has it) */}
            {shot.soft && <img className="pd-slide__ground" src={shot.small} alt="" aria-hidden decoding="async" draggable={false} />}
            <Pic
              src={shot.full}
              srcSet={shot.set}
              sizes="90vw"
              alt=""
              loading={n === 0 ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              // (a thing on a plain ground is shown whole on that ground, which is the card's; a photograph fills the card)
              data-whole={shot.ground ? '' : undefined}
              data-plain={plain(shot.ground) ? '' : undefined}
              data-over={shot.soft ? '' : undefined}
              style={shot.at && !shot.ground && !shot.soft ? { objectPosition: shot.at } : undefined}
            />
          </button>
        ))}
      </div>
      {/* (where the page is turned between two ways, the dots' line is kept for a way with one photograph, empty:
          nothing under it moves) */}
      {(shots.length > 1 || steady) && (
        <div className="pd-dots" aria-hidden>
          {shots.length > 1 && shots.map((shot, n) => <i key={shot.full} data-at={n === seen || undefined} />)}
        </div>
      )}
    </div>
  )
}

export function ProductPage({ id, back }: { id: string; back: string }) {
  const got = useShop()
  const opened = got?.shop.products.find((p) => p.id === id) ?? null
  // The ways it is sold (an art piece: on acrylic, and framed, which is Museum). The page opens on the one it was
  // opened as, and is turned to the other where it stands: its photographs are then that way's own, from the first
  const ways = opened && got ? waysOf(got.shop.products, opened) : []
  const [chosen, setChosen] = useState<string | null>(null)
  const product = ways.find((way) => way.id === chosen) ?? opened
  const [option, setOption] = useState('')
  /** Which photograph is being looked at whole, over the page; none, as a rule. It is a step in the browser's history
   * (`WHOLE`), so that Safari's swipe from the edge puts the picture away as the bar's arrow does, and not the page.
   * Under a sheet let up over it (checkout) it stays as it was. */
  const { app } = useApp()
  const sheet = useStore(sys, (s) => (s.app === app ? s.sheet : undefined))
  const [whole, setWhole] = useState<number | null>(null)
  const shown = sheet?.startsWith(WHOLE) ? Number(sheet.slice(WHOLE.length)) || 0 : sheet === null ? null : whole
  if (shown !== whole) setWhole(shown)
  // (something that comes one way is that way)
  const only = product && product.options.length === 1 ? product.options[0]! : ''
  useEffect(() => {
    if (only) setOption(only)
  }, [only])
  // (counted, os/shop.ts: this product's page has come onto the screen)
  const showing = product?.id
  useEffect(() => {
    if (showing) looked(showing)
  }, [showing])
  // (a request for a piece of the .VIP Private Collection, below: asked for here, before anything is returned early, as every hook is)
  const ask = useRequest(product ? pieceOf(product) : '', postToShrug, () => {
    const now = account.get()
    return now.status === 'member' ? now.email : forWhom.get().email
  })
  // (what was put in the cart from the tray, below: its button says so until this page is left. Buying.tsx, `addedHere`)
  const addedId = useStore(addedHere, (id) => id)
  useEffect(() => () => addedHere.set(null), [])

  if (!got || !product)
    return (
      <Screen title={back} tone="grouped" className="pd" leading={<BackButton label={back} />}>
        {got ? (
          <p className="st-none">That is not in the store just now.</p>
        ) : (
          <div className="pd-gallery" aria-busy="true" aria-label="Opening">
            <div className="pd-track" data-one>
              <span className="pd-slide pd-slide--wait" />
            </div>
          </div>
        )}
      </Screen>
    )

  const { shop, visiting } = got
  const way = wayOf(product)
  const shots = shotsOf(product)
  const price = priceCents(product)
  const postage = postageCents(product)
  const most = mostPoints({ points: shop.member.points }, product)
  // (what it comes down to with their points, the shipping apart: that is checkout's to add)
  const least = way === 'buy' ? dueCents(product, most) - postage : 0
  const asked = has(shop.orders, product)
  const bought = owned(shop.orders, product)
  const out = soldOut(product) && way !== 'request'
  const kept = keptOf(product)
  const colors = product.options.map(colorOf)
  const label = colors.length > 0 && colors.every(Boolean) ? 'Color' : 'Choice'
  const needsOption = product.options.length > 0 && !option
  const dated = shipsOf(product)

  /** The one button, and what it does. Anything bought, asked for or reserved goes through checkout's tray. */
  /** It is somebody else's, and is bought where its own page is (a book Shrug likes: Dom, 1 Dec, "they should
   * have a 'Purchase on Amazon' button that takes them to the Amazon link for the product"). */
  // (it says where it goes: Dom, 2 Dec, "Called Go to Amazon"; and it is a small button under the book's words, with
  // no bar at the page's foot: Dom, 3 Dec, "just be a small button rather than being inside a container". One with no
  // page on Amazon has no button at all: "if they don't exist (like for the Virgil one) you can just avoid adding any
  // button". store/shared/rules.ts, `notOurs`)
  const elsewhere = notOurs(product)
  const button: { text: string; off?: boolean; act?: () => void } = (() => {
    if (way !== 'buy' && asked) return { text: way === 'request' ? 'Requested' : 'Reserved', off: true }
    if (out) return { text: 'Sold Out', off: true }
    if (bought && product.left === null && !product.editionOf && price === 0) return { text: 'Yours', off: true }
    // A chair's price is for someone logged in: the way to it is the way in
    if (product.priceHidden) return { text: 'Log In to Enquire', act: () => askLogIn('price') }
    // A visitor can buy what is paid for with money (the payment makes their account). Asking, reserving and
    // what costs nothing need someone for the order to belong to
    if (visiting && !(way === 'buy' && price + postage > 0)) return { text: way === 'request' ? 'Log In to Request' : way === 'reserve' ? 'Log In to Reserve' : 'Log In to Claim', act: () => askLogIn(way === 'request' ? 'request' : null) }
    if (needsOption) return { text: label === 'Color' ? 'Choose a Color' : 'Choose One', off: true }
    // (how many of it, for a book, is asked in checkout)
    const go = () => checkOut(product, option, 1)
    if (way === 'request') return { text: 'Request', act: go }
    if (way === 'reserve') return { text: 'Reserve', act: go }
    // (an art piece's button: Dom, 30 Nov, "Own today + on the left 'Price (dot) Available now'"; 1 Dec, late, "The
    // button should be own, rather than own today", as it is on the desk)
    return { text: product.status === 'Pre-order' ? 'Pre-order' : price + postage === 0 ? 'Claim' : product.kind === 'Art' ? 'Own' : 'Buy', act: go }
  })()

  // (put in the cart from the tray, its button says "Added", quieter, until this page is left: Buying.tsx, `addedHere`)
  const putIn = addedId === product.id && !button.off

  /** What one of it costs, as the head of the page says it. */
  const each = elsewhere ? (product.by ? `by ${product.by}` : '') : way === 'request' ? 'On request' : product.priceHidden ? 'Log in for price' : way === 'reserve' ? 'Pre-order' : priceCents(product) === 0 ? 'Free' : fmtCents(priceCents(product))
  /** What it comes to, as the foot says it: a figure, and under it what else there is to know of it. */
  const figure = elsewhere ? '' : way === 'request' ? 'On request' : product.priceHidden ? 'Log in for price' : way === 'reserve' ? '' : price === 0 ? 'Free' : fmtCents(price)
  // (with points off, store/shared/rules.ts, there is nothing under it to say: its price is its price)
  const under = !POINTS || elsewhere || way !== 'buy' || product.priceHidden || out ? '' : most > 0 && price > 0 ? `${fmtCents(least)} with your points` : ''
  // Under its name: what it costs and, where there is something to say of it in a word, that
  const sent = product.status === 'Pre-order' && way === 'buy' ? shipsWhen(product) : null
  const said = elsewhere ? '' : bought ? 'You own this' : out ? 'Sold out' : product.status === 'Pre-order' && way === 'buy' ? (sent ? `Pre-order, ships ${sent}` : 'Pre-order') : ''
  const looking = whole !== null && shots.length > 0
  const name = pieceOf(product)
  /** Beside an art piece's price at the foot: how it stands, in a word or two. */
  const stands = product.kind !== 'Art' || way !== 'buy' ? '' : out ? 'Sold out' : product.status === 'Pre-order' ? (sent ? `Ships ${sent}` : 'Pre-order') : readyOf(product)
  // A piece of the .VIP Private Collection is not sold (store/shared/collection.ts; Dom, 1 Dec, late): the collection is said
  // where its price and how it stands are, its button is Request, and it asks only for an email (store/src/collection.tsx)
  const collected = product.kind === 'Art' && !!product.collection

  return (
    <Screen
      title={name}
      large
      subtitle={collected ? (product.collection ?? '') : [each, said].filter(Boolean).join(' · ')}
      tone="grouped"
      // (a photograph looked at whole is on white, to the screen's every edge, and the bar's arrow puts it away)
      ground={looking ? '#ffffff' : undefined}
      // (an art piece's photographs are square at their corners: Dom, 8 Dec, "Remove rounded edges from Own photos")
      className={product.kind === 'Art' ? 'pd pd--art' : 'pd'}
      leading={looking ? <BackButton label="Back to the page" onClick={() => closeSheet()} /> : <BackButton label={back} />}
      trailing={<Wallet />}
      cover={looking ? <Whole name={name} shots={shots} at={whole} onClose={() => closeSheet()} /> : undefined}
      foot={elsewhere ? undefined : (
        <div className="ios-glass pd-buy" role="region" aria-label={`Buy ${name}`}>
          <span className="pd-buy__price">
            {collected && (
              <b>
                {(product.collection ?? '').split(' ')[0]}
                <i> {(product.collection ?? '').split(' ').slice(1).join(' ')}</i>
              </b>
            )}
            {!collected && figure && (
              <b>
                {figure}
                {stands && <i> · {stands}</i>}
              </b>
            )}
            {under && <small>{under}</small>}
          </span>
          {collected ? (
            <button type="button" className="pd-buy__go pd-buy__go--ask" disabled={ask.step === 'done' || ask.step === 'sending' || ask.step === 'typing'} onClick={() => (haptic(), ask.press())}>
              {ask.button}
            </button>
          ) : (
            <button type="button" className="pd-buy__go" data-added={putIn || undefined} disabled={button.off} onClick={() => (haptic(), button.act?.())}>
              {putIn ? 'Added' : button.text}
            </button>
          )}
        </div>
      )}
    >
      {ways.length > 1 && !collected && (
        // (a capsule of equal parts; the white pane under the way chosen slides to the other, shop.css)
        <div className="pd-ways" role="group" aria-label="How it is made" style={{ ['--ways' as string]: ways.length, ['--at' as string]: Math.max(0, ways.findIndex((way) => way.id === product.id)) }}>
          {ways.map((way) => (
            <button key={way.id} type="button" aria-pressed={way.id === product.id} onClick={() => (haptic(), setChosen(way.id))}>
              {finishOf(way)}
            </button>
          ))}
        </div>
      )}
      {/* (made afresh for each way an art piece is sold: each has its own photographs, and begins at its first) */}
      <Gallery key={product.id} product={product} name={name} shots={shots} drawn={drawnOn(shop.products, opened ?? product)} steady={ways.length > 1 && !collected} onWhole={(n) => openSheet(WHOLE + n)} />
      <div className="pd-info">
        {/* (a request for a piece of the .VIP Private Collection: the address, where nobody is known, and what is said once it is asked for) */}
        {collected && ask.byField && (ask.step === 'typing' || ask.step === 'sending') && (
          <form className="pd-ask" onSubmit={(e) => (e.preventDefault(), ask.submit())} noValidate>
            <input ref={ask.field} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="Email" aria-label="Email" value={ask.typed} aria-invalid={!!ask.said || undefined} disabled={ask.step === 'sending'} onChange={(e) => ask.type(e.target.value)} />
            <button type="submit" aria-label="Request" disabled={!ask.typed.trim() || ask.step === 'sending'}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 8h9M8.5 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </form>
        )}
        {collected && ask.said && <p className="pd-words pd-ask__said" role="alert">{ask.said}</p>}
        {collected && (
          <p className="pd-words" role="status">
            {/* (the store's own words for it, Dom, 3 Dec: "Thanks. We'll be in touch!": store/src/collection.tsx) */}
            {ask.just ? `${THANKS}${ask.just === 'demo' ? ' Demo: nothing was sent.' : ''}` : ''}
          </p>
        )}
        {product.description && <p className="pd-words">{product.description}</p>}
        {product.link && (
          <a className="pd-out" href={product.link} target="_blank" rel="noopener noreferrer" onClick={() => haptic()}>
            Go to Amazon
          </a>
        )}
        {kept && <p className="pd-words">{kept}</p>}
        {product.status === 'Pre-order' && way === 'reserve' && !asked && !bought && <p className="pd-words">Reserve a copy and we’ll let you know when it’s ready.{dated ? ` It ships ${dated}.` : ''}</p>}
        {way !== 'buy' && asked && <p className="pd-words">{way === 'request' ? 'We’ll write to you about it.' : 'We’ll let you know when it’s ready.'} It is kept in .VIP, with your orders.</p>}

        {product.options.length > 0 && (
          <div className="pd-choice">
            <h4 className="pd-label">
              {label}
              {option ? ` - ${optionName(option)}` : ''}
            </h4>
            <div className="pd-swatches" role="group" aria-label={label}>
              {product.options.map((choice) => (
                <button key={choice} type="button" aria-pressed={option === choice} aria-label={optionName(choice)} onClick={() => (haptic(), setOption(choice))}>
                  <span style={{ background: colorOf(choice) ?? '#d2d2d7' }} />
                </button>
              ))}
            </div>
          </div>
        )}

        {(product.material || product.size) && (
          <dl className="pd-facts">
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
        )}

        {product.editionOf && product.kind !== 'Art' && (
          <dl className="pd-figures">
            <div>
              <dt>Edition of</dt>
              <dd>{product.editionOf}</dd>
            </div>
            {product.left !== null && !out && (
              <div>
                <dt>Left</dt>
                <dd>{product.left}</dd>
              </div>
            )}
          </dl>
        )}
      </div>
    </Screen>
  )
}
