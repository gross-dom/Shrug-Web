import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Product } from '../../../store/shared/rules'
import { placeOfSpot } from '../../os/place'
import { shop, wantShop } from '../../os/shop'
import { useStore } from '../../os/store'
import { linkOf, shelves, type WallLink } from '../../os/walls'
import { launch, launchAt, push } from '../system'
import { NavStack, Screen, useApp } from '../ui'
import { Pic } from './storebits'
import { wallView } from './routes'
import '../../styles/phone/shop.css'
import '../../styles/phone/wallpapers.css'

// Wallpapers, on the phone (Dom, 8 Dec, of the app Wallpapers became: "This app needs to work on iPhone too"). It is
// the desk's app (apps/Wallpapers.tsx) as the phone's stores are set out (Shop.tsx, Books.tsx): a large title on the
// stores' pale gray, each section under the App Store's bold heading, and its pictures two to a row, each with its
// name under it. The sections, their order and their pictures are the desk's (os/walls.ts).
//
// A picture opens on a screen of its own, black, the picture whole across it as Photos shows one, with its name and
// which of how many under it; a swipe, or the arrows, goes to the next. Where it is a picture of something a store
// sells, there is the one button, which opens that store on that thing (Dom: "If an image is linked to a product,
// there should be a singular CTA on the fullscreen page where they can navigate to that product").
//
// There is nothing here to put on the Home Screen: a phone's wallpaper is its own, and is not one of these.

const WALL = wallView('')
const NO_PRODUCTS: Product[] = []

function Shelves() {
  const all = shelves()
  return (
    <Screen title="Wallpapers" large tone="grouped" className="st wpi">
      {all.map((shelf) => (
        <section key={shelf.id} data-section={shelf.id} aria-labelledby={`wpi-${shelf.id}`}>
          <h2 className="st-sub" id={`wpi-${shelf.id}`}>
            {shelf.title}
          </h2>
          <ol className="st-list st-list--two">
            {shelf.walls.map((wall, n) => (
              <li key={wall.key}>
                <button type="button" className="wpi-tile" data-wall={wall.key} onClick={() => push(WALL + wall.key)}>
                  <span className="wpi-tile__pic">
                    <Pic src={wall.small} alt="" loading="lazy" decoding="async" draggable={false} />
                  </span>
                  <b className="wpi-tile__name">{wall.title}</b>
                  <span className="sr-only">
                    . {n + 1} of {shelf.walls.length}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </Screen>
  )
}

/** Opens the store a wall's product is sold in, on that thing's own page. */
const visit = (link: WallLink) => {
  const stack = link.at ? placeOfSpot({ app: link.app, at: link.at }).stack : undefined
  if (stack) launchAt(link.app, stack)
  else launch(link.app)
}

/** One wall on a screen of its own, and the way to the ones either side of it. */
function Show({ first }: { first: string }) {
  const products = useStore(shop, (s) => (s.status === 'ready' ? s.products : NO_PRODUCTS))
  const flat = shelves().flatMap((shelf) => shelf.walls.map((wall, n) => ({ wall, shelf, n })))
  const [key, setKey] = useState(first)
  const swipe = useRef<number | null>(null)
  const at = flat.findIndex((one) => one.wall.key === key)
  const seen = at < 0 ? null : flat[at]!
  // (the next picture is fetched while this one is looked at)
  useEffect(() => {
    if (at < 0 || flat.length < 2) return
    new Image().src = flat[(at + 1) % flat.length]!.wall.src
  }, [at]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!seen)
    return (
      <Screen title="Wallpapers" tone="grouped" className="st">
        <p className="st-none">That is not in Wallpapers just now.</p>
      </Screen>
    )
  const step = (by: -1 | 1) => setKey(flat[(at + by + flat.length) % flat.length]!.wall.key)
  const link = linkOf(seen.wall.product, products)
  return (
    <Screen title={seen.wall.title} tone="dark" fixed className="wpi-show">
      <div
        className="wpi-stage"
        data-wall={seen.wall.key}
        onTouchStart={(e) => (swipe.current = e.touches[0]!.clientX)}
        onTouchEnd={(e) => {
          const from = swipe.current
          swipe.current = null
          const moved = from === null ? 0 : e.changedTouches[0]!.clientX - from
          if (Math.abs(moved) > 48) step(moved < 0 ? 1 : -1)
        }}
      >
        <Pic key={seen.wall.src} className="wpi-stage__pic" src={seen.wall.src} alt={seen.wall.says} decoding="async" draggable={false} />
      </div>
      <div className="wpi-foot">
        {/* (the arrows stand at either side of which of how many it is, under the picture and never on it: a
            picture with words printed on it runs to the screen's edges, where an arrow would cover them) */}
        <div className="wpi-turn">
          <button type="button" className="wpi-round prev" aria-label="Previous wallpaper" onClick={() => step(-1)}>
            <ChevronLeft size={22} strokeWidth={2.2} aria-hidden />
          </button>
          <p className="wpi-foot__count" aria-live="polite">
            {seen.shelf.title} · {seen.n + 1} of {seen.shelf.walls.length}
          </p>
          <button type="button" className="wpi-round next" aria-label="Next wallpaper" onClick={() => step(1)}>
            <ChevronRight size={22} strokeWidth={2.2} aria-hidden />
          </button>
        </div>
        {link && (
          <div className="wpi-own">
            <p className="wpi-own__says">
              <b>{link.name}</b>
              {link.name !== link.store && <span> · {link.store}</span>}
            </p>
            <button type="button" className="wpi-go" aria-label={`View ${link.name} in ${link.store}`} onClick={() => visit(link)}>
              View
            </button>
          </div>
        )}
      </div>
    </Screen>
  )
}

export function WallpapersApp() {
  const { active } = useApp()
  // (what the stores sell is asked for, so that a picture of one of their things can lead to it)
  useEffect(() => {
    if (active) wantShop()
  }, [active])
  return <NavStack>{(view) => (view?.startsWith(WALL) ? <Show key={view} first={view.slice(WALL.length)} /> : <Shelves />)}</NavStack>
}
