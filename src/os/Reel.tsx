import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Sky } from '../data/lock-skies'
import { rev } from './content'
import { firstOf, reel, staySeconds, type Slide } from './reel'
import { useStore } from './store'
import type { Wall } from './walls'
import '../styles/reel.css'

// What is behind the logged-out screen (os/Lock.tsx) and the screen saver (os/ScreenSaver.tsx): Dom's moving skies
// and Wallpapers' pictures, one after another (os/reel.ts says which, and in what order; Dom, 8 Dec: "Screensavers
// should take from these images and rotate", and "On logged out, there should be simple arrows on left and right
// (same as on own-catalog) so people can navigate around the photos/videos").
//
// One slide is in front. A picture stays a few seconds; a sky plays through. Then the next is laid over it and
// faded up, and the one under it let go once it is covered: so there are never more than two on the page, and
// never more than one video playing but for the second and a half that one gives way to the next. The one coming
// is not shown until its picture is there (the next is fetched ahead, so that it is), and a picture that cannot
// be had is passed over.
//
// Nothing is ever black while a sky comes. Its first frame, 24 across and blurred, is in the page itself and is
// there at once; the first frame whole is laid over it as soon as it has loaded; and the video over that once it
// is actually playing, which begins on that same frame, so that one gives way to the next unseen.
//
// The arrows go to the one before and the one after, quickly, and it goes on by itself from there. Each visit
// begins on the next sky after the last visit's. Where motion is turned down there are the stills and no video
// at all, nothing of one is fetched, and nothing changes but by the arrows. A video that cannot be played leaves
// its picture as it is, for as long as a picture stays. A hidden tab plays nothing and waits. And once the screen
// is gone (`out`) everything is stopped and the video let go, so that nothing goes on fetching or playing under
// the desk; a screen that has never been up (the screen saver, most visits) has fetched nothing at all.

/** How long one slide takes to fade into the next by itself, in seconds: and so how long before a sky's end it begins. */
const CROSS = 1.5
/** The same, when it was asked for with an arrow. (styles/reel.css has both.) */
const QUICK = 0.35

type Net = { saveData?: boolean; effectiveType?: string }
const net = () => (navigator as Navigator & { connection?: Net }).connection
/** A connection that would be slow to bring the large files. */
const slowNet = () => !!net()?.saveData || /(^|-)(2g|3g)$/.test(net()?.effectiveType ?? '')
/** The smaller videos, for a screen that would not show the larger's detail or a connection that would be slow to bring it. */
// (the 720 is 1280 across: on a screen much wider than that, in its own pixels, it would be seen to be stretched)
const smallScreen = () => slowNet() || Math.max(window.innerWidth, window.innerHeight) * (window.devicePixelRatio || 1) < 1400

const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** A video's sources, WebM first (smaller for the same look) and the MP4 for Safari; or none, which lets it go. */
const put = (video: HTMLVideoElement, sky: Sky | null, smaller: boolean) => {
  video.pause()
  video.replaceChildren()
  video.removeAttribute('src')
  if (sky) {
    const files = smaller ? sky.small : sky.wide
    for (const [src, type] of [[files.webm, 'video/webm'], [files.mp4, 'video/mp4']]) {
      const source = document.createElement('source')
      source.src = src!
      source.type = type!
      video.append(source)
    }
  }
  video.load()
}

/**
 * How much darker a picture is made where the screen's words stand, at the head (the clock) and at the foot (whose
 * screen it is, and its field): nothing for nearly all of them, over which white is read as they are under the shade
 * every slide has (styles/reel.css, .reel__scrim); and for one that is pale there, as much as brings it to where white
 * is read. It is measured once, as the picture loads, from a small copy of the part of it this screen shows. (One kept
 * where the browser will not let it be looked at is left as it is.)
 */
interface Shade {
  head: number
  foot: number
}
/** The contrast of white with the palest quarter of such a part, under which it is pale (some of the words may lie on
 * just that quarter), and what it is then brought to. */
const PALE = 2.9
const READ = 4
/** The two places, as parts of the screen, across and down; and what the shade over every slide leaves of a colour there. */
const HEAD = { x: [0.3, 0.7], y: [0.06, 0.28], left: 0.84 }
const FOOT = { x: [0.36, 0.64], y: [0.78, 1], left: 0.75 }

function shadeFor(img: HTMLImageElement): Shade | null {
  try {
    const w = 48
    const h = Math.max(8, Math.round((w * window.innerHeight) / window.innerWidth))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const on = canvas.getContext('2d')
    if (!on || !img.naturalWidth) return null
    // (as it is on the screen: covering it, from its middle)
    const by = Math.max(w / img.naturalWidth, h / img.naturalHeight)
    on.drawImage(img, (w - img.naturalWidth * by) / 2, (h - img.naturalHeight * by) / 2, img.naturalWidth * by, img.naturalHeight * by)
    const light = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    const need = (part: typeof HEAD) => {
      const [x, y] = [Math.floor(part.x[0]! * w), Math.floor(part.y[0]! * h)]
      const { data } = on.getImageData(x, y, Math.ceil(part.x[1]! * w) - x, Math.ceil(part.y[1]! * h) - y)
      /** The lightness of the part's palest quarter with so much of its colour left. */
      const under = (left: number) => {
        const all: number[] = []
        for (let i = 0; i < data.length; i += 4) all.push(0.2126 * light((data[i]! / 255) * left) + 0.7152 * light((data[i + 1]! / 255) * left) + 0.0722 * light((data[i + 2]! / 255) * left))
        const palest = all.sort((a, b) => b - a).slice(0, Math.ceil(all.length / 4))
        return palest.reduce((sum, one) => sum + one, 0) / palest.length
      }
      const contrast = (dark: number) => 1.05 / (under(part.left * (1 - dark)) + 0.05)
      if (contrast(0) >= PALE) return 0
      let dark = 0
      while (dark < 0.6 && contrast(dark) < READ) dark += 0.02
      return Math.round(dark * 100) / 100
    }
    const shade = { head: need(HEAD), foot: need(FOOT) }
    return shade.head || shade.foot ? shade : null
  } catch {
    return null
  }
}

interface Common {
  id: string
  /** It is the one in front (and not the one being left under it). */
  front: boolean
  /** It is shown: the one in front once its picture has come, and the one under it always. */
  lit: boolean
  quick: boolean
  /** It is in front on a screen that is up, in a tab that is seen, where motion is not turned down: its time runs. */
  run: boolean
  onReady: (id: string) => void
  onDone: (id: string) => void
}

/** A wallpaper: its small file first (640 across, and likely had already), and the whole of it over that. */
function Picture({ wall, slow, onFail, id, front, lit, quick, run, onReady, onDone }: Common & { wall: Wall; /** Only the small file is fetched. */ slow: boolean; onFail: (id: string) => void }) {
  const [got, setGot] = useState<'none' | 'small' | 'whole'>('none')
  const [shade, setShade] = useState<Shade | null>(null)
  const measured = useRef(false)
  /** (before it is shown, by whichever of its files is first) */
  const measure = (img: HTMLImageElement) => {
    if (measured.current) return
    measured.current = true
    setShade(shadeFor(img))
  }
  const lost = useRef(0)
  const whole = !slow || wall.small === wall.src
  const small = wall.small !== wall.src

  useEffect(() => {
    if (front && got !== 'none') onReady(id)
  }, [front, got, id, onReady])

  useEffect(() => {
    if (!run || !lit) return
    const timer = window.setTimeout(() => onDone(id), staySeconds() * 1000)
    return () => clearTimeout(timer)
  }, [run, lit, id, onDone])

  /** Neither file came. */
  const miss = () => {
    if (++lost.current >= (whole ? 1 : 0) + (small ? 1 : 0)) onFail(id)
  }

  return (
    <div className="reel__slide" data-slide={id} data-kind="picture" data-front={front || undefined} data-lit={lit || undefined} data-quick={quick || undefined} data-pale={!!shade || undefined}>
      {small && <img className="reel__pic" src={wall.small} alt="" decoding="async" onLoad={(e) => (measure(e.currentTarget), setGot((was) => (was === 'none' ? 'small' : was)))} onError={miss} />}
      {whole && <img className="reel__pic reel__whole" src={wall.src} alt="" decoding="async" data-on={got === 'whole' || undefined} onLoad={(e) => (measure(e.currentTarget), setGot('whole'))} onError={miss} />}
      {shade && <div className="reel__shade" style={{ '--head': shade.head, '--foot': shade.foot } as CSSProperties} />}
    </div>
  )
}

/** A moving sky. */
function Moving({ sky, moving, smaller, out, halt, alone, id, front, lit, quick, run, onReady, onDone }: Common & { sky: Sky; /** Motion is not turned down. */ moving: boolean; smaller: boolean; out: boolean; /** The screen is gone, or the tab hidden. */ halt: boolean; /** It is the only slide: it plays round. */ alone: boolean }) {
  const [poster, setPoster] = useState(false)
  /** The video is playing and a frame of it is on the screen: it is shown over its first frame. */
  const [rolling, setRolling] = useState(false)
  const [broken, setBroken] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  /** The video has its sources. */
  const loaded = useRef(false)

  useEffect(() => {
    if (front && poster) onReady(id)
  }, [front, poster, id, onReady])

  useEffect(() => {
    const v = video.current
    if (!v || !run || broken) return
    let stopped = false
    let done = false
    const fail = () => {
      setBroken(true)
      setRolling(false)
    }
    if (!loaded.current) {
      put(v, sky, smaller)
      loaded.current = true
      // (every source failing is said by the last of them, not by the video)
      v.lastElementChild?.addEventListener('error', fail, { once: true })
    }
    const end = () => {
      if (done || alone) return
      done = true
      onDone(id)
    }
    /** A frame is on the screen: then, and not when it is merely asked to play, it is shown. */
    const playing = () => {
      const show = () => !stopped && setRolling(true)
      if ('requestVideoFrameCallback' in v) v.requestVideoFrameCallback(show)
      else show()
    }
    const time = () => {
      const length = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : sky.seconds
      if (length - v.currentTime < CROSS) end()
    }
    v.loop = alone
    v.addEventListener('playing', playing)
    v.addEventListener('timeupdate', time)
    v.addEventListener('ended', end)
    v.addEventListener('error', fail)
    // (a pause that came first is no failure: it is played again when it is wanted)
    void v.play().catch((error: DOMException) => error?.name !== 'AbortError' && !stopped && fail())
    return () => {
      stopped = true
      v.removeEventListener('playing', playing)
      v.removeEventListener('timeupdate', time)
      v.removeEventListener('ended', end)
      v.removeEventListener('error', fail)
      // (left as the one under the next, it plays on to its end, a second and a half away, and is not stopped here)
    }
  }, [run, broken, alone, id, onDone, sky, smaller])

  // It cannot be played: its picture stays as long as a picture does
  useEffect(() => {
    if (!run || !broken || !lit || alone) return
    const timer = window.setTimeout(() => onDone(id), staySeconds() * 1000)
    return () => clearTimeout(timer)
  }, [run, broken, lit, alone, id, onDone])

  // A hidden tab plays nothing. A screen that has gone keeps its frame while it fades away (it would be its first
  // frame, a jump, if it were let go now) and lets the video go once it is gone
  useEffect(() => {
    const v = video.current
    if (!v || !halt) return
    v.pause()
    if (!out) return
    const timer = window.setTimeout(() => {
      put(v, null, smaller)
      loaded.current = false
      setRolling(false)
    }, 900)
    return () => clearTimeout(timer)
  }, [halt, out, smaller])

  // Taken off the page, it is let go
  useEffect(() => {
    const v = video.current
    return () => {
      if (v) put(v, null, false)
    }
  }, [])

  return (
    <div className="reel__slide" data-slide={id} data-kind="sky" data-front={front || undefined} data-lit={lit || undefined} data-quick={quick || undefined} style={{ backgroundColor: sky.ink }}>
      <img className="reel__tiny" src={sky.tiny} alt="" />
      {/* (a first frame that will not come is waited for no longer: the blurred one stands for it) */}
      <img className="reel__pic reel__poster" src={sky.poster} alt="" decoding="async" data-on={poster || undefined} onLoad={() => setPoster(true)} onError={() => setPoster(true)} />
      {moving && <video ref={video} className="reel__video" data-on={rolling || undefined} muted playsInline preload="auto" disablePictureInPicture tabIndex={-1} />}
    </div>
  )
}

interface At {
  /** The slide in front, by its key. */
  at: string
  /** The one being left, still drawn under the one coming; null once it is covered. */
  under: string | null
  /** The one in front has its picture, and is shown. */
  ready: boolean
  /** It was asked for with an arrow. */
  quick: boolean
}

/**
 * The reel, for a screen: `view` goes under everything the screen has, and `arrows` after everything, so that
 * the keyboard comes to them last. `out`: the screen is not up (it is lifting off the desk, or was never on).
 */
export function useReel(out: boolean): { view: ReactNode; arrows: ReactNode } {
  // (Settings can change the pictures under a screen that is up: the list is made again, and the slide kept if it is still in it)
  const drawn = useStore(rev, (r) => r.wallpapers ?? 0)
  const [upright] = useState(() => window.innerHeight > window.innerWidth * 1.1)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const slides = useMemo(() => reel(upright), [upright, drawn])
  const [moving] = useState(() => !still())
  const [smaller] = useState(smallScreen)
  const [slow] = useState(slowNet)
  /** It has been up once: until then nothing is drawn, and so nothing fetched. */
  const [begun, setBegun] = useState(!out)
  const [seen, setSeen] = useState(() => !document.hidden)
  const [state, setState] = useState<At>(() => {
    const at = firstOf(slides)
    // (a sky has its first frame in the page: it is there from the start, and is not faded in)
    return { at, under: null, ready: !!slides.find((slide) => slide.key === at)?.sky, quick: false }
  })
  const list = useRef(slides)
  list.current = slides
  const cur = useRef(state.at)
  cur.current = state.at
  /** The way it was last sent: what cannot be had is passed over the same way. */
  const way = useRef<1 | -1>(1)
  /** How many in a row could not be had. */
  const lost = useRef(0)

  useEffect(() => {
    if (!out) setBegun(true)
  }, [out])

  useEffect(() => {
    const look = () => setSeen(!document.hidden)
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])

  const step = useCallback((by: 1 | -1, quick: boolean) => {
    way.current = by
    setState((s) => {
      const all = list.current
      if (all.length < 2) return s
      const i = Math.max(
        0,
        all.findIndex((slide) => slide.key === s.at),
      )
      const at = all[(i + by + all.length) % all.length]!.key
      if (at === s.at) return s
      // What is left under the one coming is what is seen now: the one in front if it has come, and otherwise the
      // one still under it. Sent back to that very one, it is in front again as it stands
      const under = s.ready ? s.at : s.under
      return under === at ? { at, under: null, ready: true, quick } : { at, under, ready: false, quick }
    })
  }, [])

  const onReady = useCallback((id: string) => {
    lost.current = 0
    setState((s) => (s.at === id && !s.ready ? { ...s, ready: true } : s))
  }, [])
  const onDone = useCallback((id: string) => cur.current === id && step(1, false), [step])
  /** A picture that cannot be had is passed over, the way it was going: unless none of them can. */
  const onFail = useCallback((id: string) => cur.current === id && ++lost.current < list.current.length && step(way.current, true), [step])

  // The one under is let go once the one in front has covered it
  useEffect(() => {
    if (!state.ready || !state.under) return
    const at = state.at
    const timer = window.setTimeout(() => setState((s) => (s.at === at && s.under ? { ...s, under: null } : s)), (state.quick ? QUICK : CROSS) * 1000 + 200)
    return () => clearTimeout(timer)
  }, [state.at, state.ready, state.under, state.quick])

  // The slide in front has been taken out of the list under it (Settings): the first one, then
  useEffect(() => {
    if (slides.length && !slides.some((slide) => slide.key === state.at)) setState({ at: slides[0]!.key, under: null, ready: false, quick: true })
  }, [slides, state.at])

  // The next one's picture is fetched ahead: it is what is faded to
  useEffect(() => {
    if (!begun || out || slides.length < 2) return
    const i = slides.findIndex((slide) => slide.key === state.at)
    const next = slides[(Math.max(0, i) + way.current + slides.length) % slides.length]!
    const img = new Image()
    img.decoding = 'async'
    img.src = next.sky ? next.sky.poster : slow ? next.wall.small : next.wall.src
  }, [state.at, begun, out, slides, slow])

  const now = slides.find((slide) => slide.key === state.at) ?? slides[0]
  const under = state.under && state.under !== now?.key ? slides.find((slide) => slide.key === state.under) : undefined
  const halt = out || !seen

  const draw = (slide: Slide | undefined) => {
    if (!slide) return null
    const front = slide === now
    const common: Common = { id: slide.key, front, lit: front ? state.ready : true, quick: state.quick, run: front && !halt && moving, onReady, onDone }
    return slide.sky ? <Moving key={slide.key} sky={slide.sky} moving={moving} smaller={smaller} out={out} halt={halt} alone={slides.length < 2} {...common} /> : <Picture key={slide.key} wall={slide.wall} slow={slow} onFail={onFail} {...common} />
  }

  const view = (
    <div className="reel" aria-hidden data-reel={now?.key ?? ''} data-ready={state.ready || undefined} data-count={slides.length}>
      {begun && draw(under)}
      {begun && draw(now)}
      <div className="reel__scrim" />
    </div>
  )

  const arrows =
    slides.length > 1 ? (
      <>
        <button type="button" className="reel-round prev" aria-label="Previous background" onClick={() => step(-1, true)}>
          <ChevronLeft size={22} strokeWidth={2.2} aria-hidden />
        </button>
        <button type="button" className="reel-round next" aria-label="Next background" onClick={() => step(1, true)}>
          <ChevronRight size={22} strokeWidth={2.2} aria-hidden />
        </button>
      </>
    ) : null

  return { view, arrows }
}

/** Whether there is anything to turn through: without it a screen keeps the sky it had. */
export const hasReel = () => reel(false).length > 0
