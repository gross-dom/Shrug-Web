import type { CSSProperties, ImgHTMLAttributes, ReactNode } from 'react'
import type { Order, Product } from '../../../store/shared/rules'
import type { Shop } from '../../../store/src/backend'
import { faceOf } from '../../../store/src/pictures'

// Small things the phone's store screens share: a product's thumbnail, and how an option and an address are said.

/** An option's name without the colour it may carry ("Sand #c8b89a" is Sand). */
export const optionName = (option: string) => option.replace(/\s#[0-9a-f]{3,8}$/i, '').trim()

/** An order by what it was: the thing's name, and which one. (The phone's profile and the desk's My Profile.) */
export const orderName = (order: Order) => `${order.productName}${order.option ? `, ${optionName(order.option)}` : ''}`

/** Where an order stands, as its badge says it. A request for an update that has since been opened to them says Open. */
export function standOf(order: Order, shop: Shop): string {
  const update = shop.updates.some((u) => u.id === order.productId)
  if (order.status === 'Requested') return shop.updates.some((u) => u.id === order.productId && u.state === 'open') ? 'Open' : 'Requested'
  if (update && (order.status === 'Points' || order.status === 'Paid')) return 'Unlocked'
  if (order.status === 'Pre-order' && (order.points || order.paid)) return 'Pre-ordered'
  return ({ Paid: 'Ordered', Points: 'Ordered', Sent: 'Sent', 'Pre-order': 'Reserved', Ready: 'Ready', 'Needs review': 'Being checked', Refunded: 'Refunded' } as Record<string, string>)[order.status] ?? order.status
}

/** An address in a few words: who, and which city. */
export const brief = (shipTo: string) => {
  const lines = shipTo.split('\n').filter((line) => line.trim())
  const city = (lines.length > 2 ? lines[lines.length - 1]! : '').split(',')[0]!.trim()
  return [lines[0], city].filter(Boolean).join(', ')
}

const TONES = ['#1f3a5f', '#5a2a3c', '#2f4a3a', '#4a3a6a', '#6a4a22']
/** What a thing with no photograph is drawn on: a colour by its place among the things of its kind, as the
 * shelf of Books draws a cover (src/apps/Books.tsx), running down into black. */
export const drawnOn = (products: Pick<Product, 'id' | 'kind'>[], product: Pick<Product, 'id' | 'kind'> | null | undefined): string => {
  const n = product ? Math.max(0, products.filter((p) => p.kind === product.kind).findIndex((p) => p.id === product.id)) : 0
  return `linear-gradient(160deg, ${TONES[n % TONES.length]}, #101114)`
}

/** The picture a product goes by (its first photograph; an art piece's artwork), small, in a rounded square;
 * `drawn` is what it is painted with where it has none. */
export function Thumb({ product, size = 52, drawn }: { product: Pick<Product, 'name' | 'picture' | 'pictures'> | null | undefined; size?: number; drawn?: string }) {
  const shot = product ? faceOf(product) : undefined
  return (
    <span className="co-thumb" style={{ width: size, height: size, background: shot ? shot.ground : drawn }}>
      {shot && <img src={shot.small} alt="" decoding="async" draggable={false} data-whole={shot.ground ? '' : undefined} style={shot.at && !shot.ground ? { objectPosition: shot.at } : undefined} />}
    </span>
  )
}

/** A picture that comes up as it arrives (shop.css): it is marked once it has loaded, and one that was
 * already to hand is marked as it is drawn, so that it is simply there. */
/** Whether a ground is a studio's own (a grey, a colour) and not white: #f4f4f4 and paler count as white. */
export const plain = (ground?: string) => {
  const hex = /^#([0-9a-f]{6})$/i.exec(ground ?? '')?.[1]
  return !!hex && Math.min(parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)) < 0xf4
}

/** How a photograph is laid in its card (shop.css). A thing on a plain ground is shown whole: on white it is
 * laid as ink is, so that what is nearly white in it is the card's white; a studio's grey laid so would go
 * darker than the grey round it, so that one stands as it is, on its own grey, which fills the card about it.
 * Any other photograph fills its card, about the point it names. */
export const laid = (shot: { ground?: string; at?: string }): { 'data-whole'?: ''; 'data-plain'?: ''; style?: CSSProperties } => {
  if (!shot.ground) return shot.at ? { style: { objectPosition: shot.at } } : {}
  return plain(shot.ground) ? { 'data-whole': '', 'data-plain': '', style: { background: shot.ground } } : { 'data-whole': '' }
}

export function Pic(props: ImgHTMLAttributes<HTMLImageElement>) {
  return (
    <img
      {...props}
      ref={(el) => {
        if (el?.complete && el.naturalWidth) el.setAttribute('data-in', '')
      }}
      onLoad={(e) => e.currentTarget.setAttribute('data-in', '')}
    />
  )
}

/** One thing on a shelf, as Apple's own store sets one out (Dom, 27 Nov: its listing is the basis for ours):
 * a white card on the gray, its picture in the middle on its own ground, a quiet line where there is
 * something to say of it (how many are left, that it is a pre-order, that it is sold out), its name, and what it
 * costs where a shelf says so. The whole card is the way to its page, and there is no button on it (Dom, 3 Dec, of
 * the phone: "Remove buy buttons from thumbnails of products inside ArtStore. Do the same inside Book Store and
 * remove 'view' buttons too. Same with Read in the Library and anywhere else this button shows on the 'outside'"):
 * the one button is on the thing's own page. `small`: two to a row. */
export function StoreCard({ small, pic, shape, note, tone, name, price, under, more, onOpen }: { small?: boolean; pic: ReactNode; /** How wide its picture is for its height, where the picture is to be shown whole, the card's width across (an art piece's artwork). */ shape?: number; note?: string | null; tone?: string; name: string; price?: string | null; under?: string | null; /** What a screen reader is told after its name: what pressing it does, and which of how many it is. */ more?: string; onOpen: () => void }) {
  return (
    <button type="button" className={`st-card${small ? ' st-card--small' : ''}`} data-flush={shape ? '' : undefined} onClick={onOpen}>
      <span className="st-card__pic" style={shape ? { aspectRatio: String(shape) } : undefined}>
        {pic}
      </span>
      {note && (
        <small className="st-card__note" data-tone={tone}>
          {note}
        </small>
      )}
      <b className="st-card__name">{name}</b>
      {price && <span className="st-card__price">{price}</span>}
      {under && <small className="st-card__under">{under}</small>}
      {more && <span className="sr-only">{more}</span>}
    </button>
  )
}
