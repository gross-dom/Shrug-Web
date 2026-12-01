import { useLayoutEffect, useRef } from 'react'

// The name on a member's card, in the card's window (My VIP's page here, and the phone's My VIP, which draws
// the same card: src/phone/apps/MyVip.tsx).
//
// It stands at the window's foot, clear of the window's line by the room the window itself has from the
// card's edge, at its left, its right and under it (Dom, 1 Dec: "please fix the spacing on this card!"; the
// name sat on the line under it, and its lines on one another). The room is the stylesheet's (.mc-win:
// store/src/styles.css, and src/styles/phone/shop.css for the phone). What is done here is the size: the name
// is set as large as the window holds, up to the card's own size for it, by measuring it there. Its longest
// word is fitted to the window's width, so that a long single name is neither cut off at the line nor broken
// in two, and all its lines to the window's height. (It was sized by counting letters, which a wide letter or
// a long name got wrong.)

/** The largest a name is set, which is what a short one gets; and the least, under which a word is broken instead. */
const MOST = 60
const LEAST = 16

/** What is on a card where a name would be, until its member has given one: two lines, as the card page sets them. */
const NO_NAME = ['Your name', 'here']

export function CardName({ name }: { name: string }) {
  const el = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const b = el.current
    const box = b?.parentElement
    if (!b || !box) return
    const fit = () => {
      // The room there is: the window's width between its sides' room, and its height less the room at its foot and as much again at its head
      const tall = box.clientHeight - 2 * parseFloat(getComputedStyle(box).paddingBottom)
      b.removeAttribute('data-broken')
      let size = MOST
      let fits = false
      for (let tries = 0; tries < 12; tries++) {
        b.style.fontSize = `${size}px`
        // How far over it is: its longest word against the width, its lines together against the height
        const over = Math.max(b.scrollWidth / Math.max(1, b.clientWidth), b.offsetHeight / Math.max(1, tall))
        fits = over <= 1
        if (fits || size <= LEAST) break
        size = Math.max(LEAST, Math.min(size - 1, Math.floor(size / over)))
      }
      // …and then by a half and a quarter of a pixel, as near the window's width as it goes: a whole pixel of type
      // is six or seven pixels along a long name, which left it that much further from the line at its right than
      // from the line at its left
      if (fits && size < MOST) {
        for (const more of [0.5, 0.25]) {
          b.style.fontSize = `${size + more}px`
          if (b.scrollWidth <= b.clientWidth && b.offsetHeight <= tall) size += more
        }
      }
      b.style.fontSize = `${size}px`
      // A word too long for the window even at the least size is broken where the window ends, and not cut off
      if (b.scrollWidth > b.clientWidth) b.setAttribute('data-broken', '')
    }
    fit()
    // The card's own face may arrive after the card is drawn, and is narrower than what stands in for it meanwhile
    const fonts = document.fonts
    fonts?.addEventListener?.('loadingdone', fit)
    return () => fonts?.removeEventListener?.('loadingdone', fit)
  }, [name])
  return name ? (
    <b ref={el}>{name}</b>
  ) : (
    <b ref={el} style={{ whiteSpace: 'nowrap' }}>
      {NO_NAME[0]}
      <br />
      {NO_NAME[1]}
    </b>
  )
}
