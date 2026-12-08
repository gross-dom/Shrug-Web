import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Product } from '../../store/shared/rules'
import { Toggle } from '../kit/controls/Toggle'
import { Window } from '../kit/window'
import { knock } from '../os/doors'
import { focusFirst } from '../os/focus'
import { launchApp } from '../os/launch'
import { shop, wantShop } from '../os/shop'
import { useStore } from '../os/store'
import { theme } from '../os/theme'
import { linkOf, onDesk, putOnDesk, shelves, type Shelf, type Wall, type WallLink } from '../os/walls'
import { setWallpaperAuto, wallpaper } from '../os/wallpaper'
import { useThen } from '../os/era'
import { EraNotYet } from './EraNotYet'
import { StoreBack } from './storefront'
import '../styles/desk/wallpapers.css'

// Wallpapers, an app of its own (Dom, 8 Dec: "Can we build wallpapers as a standalone app, instead of being a folder.
// Use the existing design system we have throughout the product (titles/spacing/design), and the sizing of
// 'colourways' we're using within the existing Wallpapers app"). It was a folder on the desk, drawn with the head and
// tiles made for VIP's first window. It is now a window as the stores are (styles/apps.css, .storewin): one bar with
// the window's lights, its name at the head and "Change Each Visit" at the far end; under it every section under a
// title of the stores' one size, and its pictures as tiles the size the colorways were, each with its name under it,
// as Own's Catalog has its pieces. It follows the desk's appearance, white in light and black in dark, as Own does.
//
// A press on a tile opens it as the whole window, the way a picture of Own's Catalog opens (store/src/Slideshow.tsx):
// the picture from edge to edge with the bar over its head, its name and which of how many at the foot's left, a round
// arrow of dark glass at each side, and Escape or the way back to the tiles. "Set as Wallpaper" is in the bar, where
// the switch stands on the tiles' page. And where the picture is of something a store sells, the foot's right has the
// one button that leads there (Dom, the same list: "If an image is linked to a product, there should be a singular CTA
// on the fullscreen page where they can navigate to that product"): what it is linked to is set in Settings, and
// found among what the stores sell (os/walls.ts).
//
// Nothing here is downloaded (Dom, 30 Nov: "Remove download functionality completely"). Each visit shows the next
// colorway (os/wallpaper.ts) until a picture is put on the desk by hand, and the switch sets it going again. The
// sections, their order and their pictures are Shrug's team's to set (Settings → Wallpapers); the order they come in
// is Dom's (2 Dec), and Company Wallpapers is last (os/walls.ts).

const NO_PRODUCTS: Product[] = []
/** A picture smaller than this on its long side is shown whole, on black, and not stretched over the window. */
const COVERS = 1280

/** Whether the desk shows the next wallpaper each visit: a switch at the end of the bar. */
function Auto() {
  const auto = useStore(wallpaper, (s) => s.auto)
  return (
    <button type="button" className="wp-auto" role="switch" aria-checked={auto} onClick={() => setWallpaperAuto(!auto)}>
      <span>Change Each Visit</span>
      <Toggle on={auto} aria-hidden role="presentation" />
    </button>
  )
}

/** Opens the store a wall's product is sold in, on that thing's own page. */
const visit = (link: WallLink) => {
  if (link.at) knock(link.app, link.at)
  launchApp(link.app)
}

/** One wall as the whole window. */
function Show({ wall, shelf, at, of, link, onStep }: { wall: Wall; shelf: Shelf; /** Which of its shelf's it is, from 1. */ at: number; of: number; link: WallLink | null; onStep: (by: -1 | 1) => void }) {
  const box = useRef<HTMLDivElement>(null)
  // Opened, it has the keyboard: the arrows and Escape are heard by the window (below)
  useEffect(() => {
    box.current?.focus({ preventScroll: true })
  }, [])
  const whole = wall.width > 0 && Math.max(wall.width, wall.height) < COVERS
  return (
    <div ref={box} className="wp-show" role="dialog" aria-label={`${wall.title}, from ${shelf.title}. ${at} of ${of}.`} tabIndex={-1}>
      <figure className="wp-show__pic">
        <img key={wall.src} src={wall.src} alt={wall.says} draggable={false} data-whole={whole ? '' : undefined} />
        <button type="button" className="wp-round prev" aria-label="Previous wallpaper" onClick={() => onStep(-1)}>
          <ChevronLeft size={22} strokeWidth={2.2} aria-hidden />
        </button>
        <button type="button" className="wp-round next" aria-label="Next wallpaper" onClick={() => onStep(1)}>
          <ChevronRight size={22} strokeWidth={2.2} aria-hidden />
        </button>
      </figure>
      <div className="wp-show__foot">
        <div className="wp-show__name">
          <h2>{wall.title}</h2>
          <p className="wp-show__count" aria-live="polite">
            {shelf.title} · {at} of {of}
          </p>
        </div>
        {link && (
          <div className="wp-own">
            <p className="wp-own__says">
              <b>{link.name}</b>
              {link.name !== link.store && (
                <>
                  <i aria-hidden="true"> · </i>
                  <span>{link.store}</span>
                </>
              )}
            </p>
            <button type="button" className="wp-go" aria-label={`View ${link.name} in ${link.store}`} onClick={() => visit(link)}>
              View
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export function WallpapersApp() {
  // (in 2002, Change Era, there is no such window: that desk wears its own picture and no other. Asked for
  //  by an address there, it says so)
  return useThen() ? <EraNotYet name="Wallpapers" /> : <WallpapersToday />
}

function WallpapersToday() {
  const desk = useStore(wallpaper, (s) => s)
  const look = useStore(theme, (s) => s.is)
  const products = useStore(shop, (s) => (s.status === 'ready' ? s.products : NO_PRODUCTS))
  /** The wall that is the whole window, by its key; null: the tiles. */
  const [open, setOpen] = useState<string | null>(null)
  const page = useRef<HTMLDivElement>(null)
  /** The tile that was open, to give the keyboard back to. */
  const left = useRef<string | null>(null)
  const heads = useId()

  // (what the stores sell is asked for, so that a picture of one of their things can lead to it)
  useEffect(() => {
    wantShop()
  }, [])

  const all = shelves()
  const flat = all.flatMap((shelf) => shelf.walls.map((wall, n) => ({ wall, shelf, n })))
  const seenAt = open === null ? -1 : flat.findIndex((one) => one.wall.key === open)
  const seen = seenAt < 0 ? null : flat[seenAt]!

  // (a picture taken out in Settings while it was open: back to the tiles)
  useEffect(() => {
    if (open !== null && !seen) setOpen(null)
  }, [open, seen])

  // Back at the tiles: the keyboard is on the tile that was open
  useLayoutEffect(() => {
    if (open !== null) {
      left.current = open
      return
    }
    if (left.current === null) return
    focusFirst(page.current?.querySelector(`[data-wall="${CSS.escape(left.current)}"]`))
    left.current = null
  }, [open])

  /** The arrows go round: on from the last is the first. */
  const step = (by: -1 | 1) => seen && setOpen(flat[(seenAt + by + flat.length) % flat.length]!.wall.key)
  const keys = (e: KeyboardEvent) => {
    if (!seen || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      setOpen(null)
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      step(e.key === 'ArrowRight' ? 1 : -1)
    }
  }
  // (the next picture is fetched while this one is looked at)
  useEffect(() => {
    if (seenAt < 0 || flat.length < 2) return
    new Image().src = flat[(seenAt + 1) % flat.length]!.wall.src
  }, [seenAt]) // eslint-disable-line react-hooks/exhaustive-deps

  const on = seen ? onDesk(seen.wall, desk) : false
  const bar = (
    <div className="storebar">
      {seen ? (
        <StoreBack to="Wallpapers" onBack={() => setOpen(null)} />
      ) : (
        <span className="storebar__name">Wallpapers</span>
      )}
      <span className="storebar__says" />
      <span className="wp-end">
        {seen ? (
          // On the desk already, the button says so and does nothing more
          <button type="button" className="wp-set" data-on={on || undefined} aria-pressed={on} onClick={() => putOnDesk(seen.wall)}>
            {on && <Check size={14} strokeWidth={2.8} aria-hidden />}
            {on ? 'On the Desktop' : 'Set as Wallpaper'}
          </button>
        ) : (
          <Auto />
        )}
      </span>
    </div>
  )

  return (
    // (a wall opened is the whole window, the bar over its picture: styles/apps.css, .storewin[data-show])
    <Window className="app storewin wpwin" data-look={look} data-show={seen ? '' : undefined} lightsSize="large" lead={bar} body={{ className: 'storewin__body wp' }} onKeyDown={keys}>
      <div ref={page} className="wp-page scrolls" hidden={!!seen} tabIndex={seen ? undefined : 0} role="group" aria-label="Wallpapers">
        {all.map((shelf) => (
          <section key={shelf.id} className="wp-shelf" data-section={shelf.id} aria-labelledby={`${heads}-${shelf.id}`}>
            <h2 id={`${heads}-${shelf.id}`} className="wp-head">
              {shelf.title}
            </h2>
            <ul className="wp-grid">
              {shelf.walls.map((wall) => {
                const mine = onDesk(wall, desk)
                return (
                  <li key={wall.key}>
                    <button type="button" className="wp-tile" data-wall={wall.key} data-on={mine || undefined} onClick={() => setOpen(wall.key)}>
                      <span className="wp-tile__pic">
                        <img src={wall.small} alt="" loading="lazy" draggable={false} />
                        {mine && (
                          <span className="wp-tile__on" aria-hidden>
                            <Check size={12} strokeWidth={3.2} />
                            On the Desktop
                          </span>
                        )}
                      </span>
                      <span className="wp-tile__name">
                        {wall.title}
                        <span className="sr-only">
                          , from {shelf.title}
                          {mine ? ', on the desktop now' : ''}. Open it.
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
      {seen && <Show key="show" wall={seen.wall} shelf={seen.shelf} at={seen.n + 1} of={seen.shelf.walls.length} link={linkOf(seen.wall.product, products)} onStep={step} />}
    </Window>
  )
}
