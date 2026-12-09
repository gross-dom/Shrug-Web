import { Image, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Window } from '../kit/window'
import { doors, knock, shows, useDoor } from '../os/doors'
import { useStore } from '../os/store'
import { theme } from '../os/theme'
import { wm } from '../os/wm'
import { CINEMA, FACE_LOOK, FACES, isFace, PER, perOf, PLAY, zoomOf, type Face } from '../../store/src/desk'
import { Balance, StoreBack, StoreFrame, StoreParts, type FrameHandle } from './storefront'
import { useThen } from '../os/era'
import { EraShop } from './EraShop'

// ArtStore, as a window (it was the VIP Store: design/v1, "VIP Store").
//
// It sells the art, and only the art: each piece in an edition of fifty. What is in the window is the
// store already written (store/), its own pages in a frame (storefront.tsx), on the art's shelf. Books are
// sold in Books and chairs in Workspace, and what is a member's (their card, points, orders and
// address) is in My VIP: nothing of those is here, so the window opens straight on the art.
//
// What the window adds is its bar, where a Mac app keeps such things: one row with the traffic lights, the
// store's name at its head, and the member's balance at the far end, which opens My VIP. (A Mac's unified
// toolbar.)
// (A thing's slideshow, from Catalog, is the whole window, as a picture is on an Apple TV: Dom, 3 Dec, "This should be
// full screen (aka apple tv style). The labels can go over the top of it". The bar is then over the picture's head,
// clear, with the lights and the way back in white: store/src/Slideshow.tsx.)
// (On a piece's page, and at its checkout, the bar's head is the way back, "‹ Own", where the name stands on
// the shelf: Dom, 1 Dec, "Simple back button within all stores". The name was the way back, and nothing said
// so. With points off there is no balance at its end: store/shared/rules.ts.)
//
// On its front the bar's middle has one control of three parts, Cinematic, Gallery and Catalog (Dom, 1 Dec,
// late: "At the top of the 'Own' app in the nav, we should have a centre aligned Cinematic | Gallery |
// Catalog"): the faces the front can show (store/src/desk.ts, FACES; drawn in store/src/App.tsx). It is My
// VIP's control of three parts, the stores' one (storefront.tsx, StoreParts; styles/apps.css, .storeparts: "This
// design system is consistent throughout the product"), in the middle of the window's head. Off the front the
// bar has the way back and no control. A piece opened from a face goes back to that face: the face is the
// window's, and is kept while a piece is looked at. The desk's address says it (`?open=artstore&at=gallery`).
//
// And the window follows the desk's appearance (os/theme.ts): dark as it was drawn, or light, "with a white
// background style" (Dom, the same list). The bar is drawn here (styles/apps.css, .ownwin[data-look]); the
// pages in the frame are told (store/src/desk.ts, Dress), and draw themselves light (store/src/app.css,
// html[data-look='light']).
// Since 8 Dec its front's faces do not follow it: Cinematic and Catalog are black and Gallery white, in either look
// (Dom: "This should not be affected by light/dark modes"; store/src/desk.ts, FACE_LOOK). A piece's page still does.
// At the bar's right, on Cinematic and Catalog, is the zoom of their grids, and on Gallery its play (`Zoom`, below).

/** Asks this store to open on a piece (its door: os/doors.ts): the art on the desk's widget does, and so does
 * an address that names one (`?open=artstore&at=art-2`), which is where a link of the store's pages lands
 * when it is opened in a tab of its own. Asked for a face of its front (`gallery`), it opens on that. */
export const openProduct = (product: string) => knock('store', product)

/** What each face is called in the bar. */
const NAMED: Record<Face, string> = { cinematic: 'Cinematic', gallery: 'Gallery', catalog: 'Catalog' }
/** What the three parts change: the window's body, where the store's pages are. */
const PANEL = 'own-faces-panel'

/** Where the zoom is kept between visits (`Zoom`, below). */
const ZOOM_KEY = 'shrug:own-zoom.v1'
const zoomKept = (): number => {
  try {
    const kept = parseFloat(localStorage.getItem(ZOOM_KEY) ?? '')
    if (Number.isFinite(kept)) return Math.max(0, Math.min(1, kept))
  } catch {
    // (no storage: the zoom it begins at)
  }
  return zoomOf(PER.first)
}

/** The zoom of Own's grids, at the right of its bar on Cinematic and Catalog (Dom, 8 Dec: "Add a Zoom in/out volume
 * bar in Own app on the top right that allows users to scroll out and see multiple products and scroll in to see 2x
 * products (or there abouts) on a row"). It is the Mac Photos app's: a short track with a knob, a small picture at
 * its left end and a larger one at its right. Right is in, two pieces on a row; left is out, eight (store/src/desk.ts,
 * PER). It is the browser's own slider under its dress, so it is dragged, pressed anywhere along its track, and moved
 * by the arrow keys, Page Up and Down, Home and End; it is read out as how many stand on a row. Where it is set is
 * kept for the next visit. Gallery's wall is not a grid (it is hung in two rows that fill the window's height), so
 * there the play button stands in its place. */
// (Since 9 Dec Cinematic has its own, which goes in as far as one piece on a row, the window's full width, and opens
// at three on a row; and it moves without steps: the slider stands anywhere along its track, not at a hundred places, and the
// pieces glide to each place it stands at. Dom: "The zoom in/out on cinematic needs to be more fluid, and should
// start with the images being full width"; store/src/Mosaic.tsx. A pinch over the pieces moves it too.)
function Zoom({ zoom, onZoom, of = PER }: { zoom: number; onZoom: (zoom: number) => void; of?: typeof PER | typeof CINEMA }) {
  const per = Math.round(perOf(zoom, of))
  return (
    <span className="ownzoom">
      <Image size={11} strokeWidth={2} aria-hidden />
      {/* (Catalog's columns are whole numbers, and its slider goes in a hundred steps, as it did) */}
      <input type="range" min={0} max={100} step={of === CINEMA ? 'any' : 1} value={of === CINEMA ? zoom * 100 : Math.round(zoom * 100)} aria-label="Zoom" aria-valuetext={`${per} on a row`} style={{ ['--at' as string]: `${(zoom * 100).toFixed(2)}%` }} onChange={(e) => onZoom(Number(e.currentTarget.value) / 100)} />
      <Image size={15} strokeWidth={1.8} aria-hidden />
    </span>
  )
}

export function StoreApp() {
  // (in 2002, Change Era, it is drawn as that year would have had it)
  return useThen() ? <EraShop room="art" /> : <StoreToday />
}

function StoreToday() {
  const open = useStore(wm, (s) => s.wins.store.open)
  // The frame is made as the window opens, and kept while it is open (closed, it opens again on its front: os/reopen.ts)
  const [made, setMade] = useState(false)
  useEffect(() => {
    if (open) setMade(true)
  }, [open])
  const frame = useRef<FrameHandle>(null)
  const [at, setAt] = useState<string | null>(null)
  /** The face the front shows: Cinematic, as it was, to begin with, or the one an address names. */
  // (a slideshow of Catalog's, `show-<id>`, is Catalog's: store/src/Slideshow.tsx)
  const [face, setFace] = useState<Face>(() => { const asked = doors.get().store.at; return isFace(asked) ? asked : asked?.startsWith('show-') ? 'catalog' : asked === PLAY ? 'gallery' : 'cinematic' })
  const look = useStore(theme, (s) => s.is)
  // (on its front each face has its own ground, whatever the desk's appearance: store/src/desk.ts, FACE_LOOK. A
  // slideshow and Gallery's play are the face they are of. Anything else, a piece's page, follows the desk)
  const ground = at && !at.startsWith('show-') && at !== PLAY ? look : FACE_LOOK[face]
  const [zoom, setZoom] = useState(zoomKept)
  /** Cinematic's zoom: three on a row as it opens, in as far as one, the window's full width (desk.ts, CINEMA). */
  const [cinema, setCinema] = useState(() => zoomOf(CINEMA.first, CINEMA))
  /** A pinch over Cinematic's pieces moves its slider (store/src/Mosaic.tsx). */
  const zoomBy = (by: number) => setCinema((now) => Math.max(0, Math.min(1, now + by)))
  const zoomTo = (to: number) => {
    setZoom(to)
    try {
      localStorage.setItem(ZOOM_KEY, to.toFixed(3))
    } catch {
      // (kept for this visit only)
    }
  }

  // Gallery's play (Dom, 8 Dec: "Add a simple play button on Gallery, that enables full screen playback"): the
  // frame the pages are in is given the whole screen, where the browser gives it (where it does not, the play is the
  // whole window, as a slideshow is), and the pages play the wall itself, going by on its own (Dom, 9 Dec: "Play
  // button in gallery should play the gallery (the screen we're looking at) full screen, rather than the full screen
  // images"; store/src/Wall.tsx, `PlayingWall`). Leaving full screen (Escape does) puts the play away, and putting the
  // play away (Escape, the play's Pause, or the way back) leaves full screen
  const pages = () => document.getElementById(PANEL)?.querySelector('iframe') ?? null
  const play = () => {
    frame.current?.go(PLAY)
    void pages()?.requestFullscreen?.().catch(() => {})
  }
  const playing = useRef(false)
  playing.current = at === PLAY
  useEffect(() => {
    if (at !== PLAY && document.fullscreenElement && document.fullscreenElement === pages()) void document.exitFullscreen?.().catch(() => {})
  }, [at])
  useEffect(() => {
    const left = () => {
      if (!document.fullscreenElement && playing.current) frame.current?.go(null)
    }
    document.addEventListener('fullscreenchange', left)
    return () => document.removeEventListener('fullscreenchange', left)
  }, [])

  // Its door: asked from outside to open on a piece, it does; asked for a face, its front shows that face.
  // (Asked before its pages were fetched, they are fetched at that piece's own address, below)
  useDoor('store', (asked) => {
    if (isFace(asked)) {
      setFace(asked)
      frame.current?.go(null)
    } else {
      if (asked.startsWith('show-')) setFace('catalog')
      if (asked === PLAY) setFace('gallery')
      frame.current?.go(asked)
    }
  })
  // …and what it is showing is said, for the desk's address to follow: a piece, or a face that is not the first
  useEffect(() => shows('store', at ?? (face === 'cinematic' ? null : face)), [at, face])

  const bar = (
    <div className="storebar">
      {at ? (
        <StoreBack to="Own" onBack={() => frame.current?.go(null)} />
      ) : (
        <button type="button" className="storebar__name" aria-label="Own: everything in it" aria-current="page" onClick={() => frame.current?.go(null)}>
          Own
        </button>
      )}
      {at ? (
        <span className="storebar__says" />
      ) : (
        // (the stores' one control of parts, storefront.tsx: the keys, the lit part and its look are its own)
        <StoreParts label="How Own shows its pieces" parts={FACES.map((id) => ({ id, name: NAMED[id] }))} at={face} onPick={setFace} name="own" panel={PANEL} className="own-faces" />
      )}
      {/* (at its right, on the front: the zoom of the grids, or on Gallery its play) */}
      <span className="storebar__end">
        {!at && face === 'cinematic' && <Zoom zoom={cinema} onZoom={setCinema} of={CINEMA} />}
        {!at && face === 'catalog' && <Zoom zoom={zoom} onZoom={zoomTo} />}
        {!at && face === 'gallery' && (
          <button type="button" className="storebar__play" aria-label="Play" onClick={play}>
            <Play size={15} fill="currentColor" strokeWidth={1.5} aria-hidden />
          </button>
        )}
        {/* (while it plays in the window, where the browser gave no full screen, the same button is its Pause) */}
        {at === PLAY && (
          <button type="button" className="storebar__play" aria-label="Pause" onClick={() => frame.current?.go(null)}>
            <Pause size={15} fill="currentColor" strokeWidth={1.5} aria-hidden />
          </button>
        )}
        <Balance />
      </span>
    </div>
  )
  const first = doors.get().store.at
  return (
    // (a slideshow is the whole window, the bar over its picture: styles/apps.css, .storewin[data-show])
    <Window className="app storewin ownwin" data-look={ground} data-show={at?.startsWith('show-') || at === PLAY || undefined} lightsSize="large" lead={bar} body={{ className: 'storewin__body', id: PANEL }}>
      {made && <StoreFrame ref={frame} room="art" title="Own" first={first && !isFace(first) ? `/vip/store/?k=art&p=${encodeURIComponent(first)}` : undefined} dress={{ face, look, per: face === 'cinematic' ? perOf(cinema, CINEMA) : perOf(zoom) }} onZoomBy={face === 'cinematic' && !at ? zoomBy : undefined} onAt={(place) => setAt(place.product)} />}
    </Window>
  )
}
