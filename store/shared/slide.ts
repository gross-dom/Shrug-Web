// The slider on a piece's page in Own, as rules (Dom, 1 Dec, evening: "Use a scrolling bar (acrylic, museum)
// inside the product checkout page, drag the bar like a volume slider… You hit the middle for acrylic, and the
// end at museum. 0-$500 is the rough scale so you hit the $150 early-ish, and the price goes above the slider
// when it 'locks' onto a price point. Buy button appears once they've slid to a price… VIP | Acrylic | Museum.
// Starts on the first image and the slider").
//
// The track is a scale of money, from $0 at its left end to $500 at its right. It has a stop for where it
// starts, VIP, at its left end, where the piece is simply shown and nothing is priced; and a stop for each way
// the piece is sold, standing where its price falls on the scale: on acrylic, $150, is 30% along. The last way
// stands at the far end whatever it costs ("the end at museum"): Museum is $340 (Dom, 1 Dec: src/demo.ts), which
// is not where $340 falls, and the words under the track say "start, early on, end" and no dollars, so they
// are true whatever it costs.
// ("VIP" is a placeholder name of Dom's, for testing: nothing more is built on it than the first stop's word.)
//
// Dragged near a stop the thumb is caught by it, and can be dragged on out of it; let go between two stops it
// settles on the nearer. Between two stops the picture beside the slider crosses from the one stop's to the
// next's, as far as the thumb has travelled between them. Nothing here draws anything or reads anything: each
// is a plain answer to a plain question, which the page draws by (src/slide.tsx, src/Product.tsx).

/** The far end of the track, in dollars. */
export const SCALE_DOLLARS = 500
/** No two stops stand nearer each other than this share of the track: each can be let go of on its own. */
export const APART = 0.12

/** Where each stop stands along the track, from 0, its left end, to 1: VIP first, at 0, and then each way the
 * piece is sold, in their order, given what each costs in cents. A way stands where its price falls on the
 * scale, no nearer the stop before it or the end than `APART`; the last stands at the end. One with no price
 * yet takes an even share of the track. */
export function placesOf(cents: number[]): number[] {
  const places = [0]
  cents.forEach((price, n) => {
    const after = cents.length - 1 - n
    const fair = price > 0 ? price / (SCALE_DOLLARS * 100) : (n + 1) / cents.length
    places.push(after === 0 ? 1 : Math.min(1 - APART * after, Math.max(places[n]! + APART, fair)))
  })
  return places
}

/** The stop that has caught the thumb: the nearest one within `reach` of where it is (a share of the track),
 * or -1 where it is clear of them all. */
export function caughtBy(at: number, places: number[], reach: number): number {
  const near = nearestTo(at, places)
  return near >= 0 && Math.abs(places[near]! - at) <= reach ? near : -1
}

/** The stop nearest where the thumb is: where it settles when it is let go between two. Exactly between two,
 * it is the earlier. */
export function nearestTo(at: number, places: number[]): number {
  let near = -1
  places.forEach((place, n) => {
    if (near < 0 || Math.abs(place - at) < Math.abs(places[near]! - at)) near = n
  })
  return near
}

/** Between which two stops the thumb is, and how far it has travelled from the first of them to the second,
 * from 0 to 1: how far the picture has crossed from the one stop's to the next's. On a stop it has not set out
 * (0), but on the last, which it has arrived at (1). */
export function crossed(at: number, places: number[]): { from: number; to: number; t: number } {
  if (places.length < 2) return { from: 0, to: 0, t: 0 }
  let from = 0
  while (from < places.length - 2 && at >= places[from + 1]!) from++
  const span = places[from + 1]! - places[from]!
  return { from, to: from + 1, t: span > 0 ? Math.min(1, Math.max(0, (at - places[from]!) / span)) : 0 }
}
