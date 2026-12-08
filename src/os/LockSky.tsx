import { useEffect, useRef, useState } from 'react'
import { SKIES, type Sky } from '../data/lock-skies'

// The moving sky behind the dataroom's logged-out screen (os/Lock.tsx), when there are skies to show
// (data/lock-skies.ts; Dom: "Use these moving backgrounds on rotation (they'll need to be optimised to play at
// high quality without long loading times)"). Without them the screen keeps the screen saver's sky.
//
// Nothing is ever black while it comes. The sky's first frame, 24 across and blurred, is in the page itself and
// is there at once; the first frame whole is laid over it as soon as it has loaded; and the video over that once
// it is actually playing, which begins on that same frame, so that one gives way to the next unseen.
//
// Each visit begins on the next sky after the last visit's. While the screen stays up, the next sky's video is
// fetched as the one playing nears its end, and faded in over it as it ends; with one sky, it fades into itself.
// Two videos stand one on the other for that: the one coming in is laid on top and faded up, and the one under
// it is let go once it is covered.
//
// Where motion is turned down there is the first frame and no video at all, and nothing of one is fetched. A
// video that cannot be played leaves the picture under it as it is. A hidden tab plays nothing. And once someone
// is in (`out`: the screen is lifting off the desk) both are stopped and let go, so that nothing goes on
// fetching or playing under the desk.

/** What each visit begins on: the sky after the one the last visit began on. */
const KEPT = 'shrug:lock-sky.v1'
/** Fetch the next sky's video when this many seconds of the one playing are left. */
const AHEAD = 8
/** How long one sky takes to fade into the next, and so how long before the end it begins. */
const CROSS = 1.5

/** The sky this visit begins on: read and moved on once a page, however often the screen is drawn. */
let first: number | null = null
const firstSky = () => {
  if (first !== null) return first
  let last = -1
  try {
    last = Number(window.localStorage.getItem(KEPT) ?? -1)
  } catch {
    // Nothing kept: the first sky
  }
  first = Number.isInteger(last) && last >= 0 ? (last + 1) % SKIES.length : 0
  try {
    window.localStorage.setItem(KEPT, String(first))
  } catch {
    // Not kept: the next visit begins on the first sky again
  }
  return first
}

/** The smaller files, for a screen that would not show the larger's detail or a connection that would be slow to bring it. */
const small = () => {
  const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (net?.saveData || /(^|-)(2g|3g)$/.test(net?.effectiveType ?? '')) return true
  // (the 720 is 1280 across: on a screen much wider than that, in its own pixels, it would be seen to be stretched)
  return Math.max(window.innerWidth, window.innerHeight) * (window.devicePixelRatio || 1) < 1400
}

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
      source.src = src
      source.type = type
      video.append(source)
    }
  }
  video.load()
}

const preload = (sky: Sky) => {
  const img = new Image()
  img.decoding = 'async'
  img.src = sky.poster
}

export function LockSky({ out }: { /** The screen is lifting: stop, and let go of the videos. */ out: boolean }) {
  const [moving] = useState(() => !still())
  /** The sky whose first frame is under the videos: the one playing, once a fade into the next is over. */
  const [shown, setShown] = useState(firstSky)
  const [loaded, setLoaded] = useState('')
  const one = useRef<HTMLVideoElement>(null)
  const two = useRef<HTMLVideoElement>(null)
  /** Each time the screen is up counts one: the video left in front is let go late only if it has not been started again since. */
  const runs = useRef(0)

  // The next sky's first frame is fetched at once: it is what shows if its video does not come
  useEffect(() => {
    if (SKIES.length > 1) preload(SKIES[(shown + 1) % SKIES.length])
  }, [shown])

  useEffect(() => {
    const a = one.current
    const b = two.current
    if (!moving || out || !a || !b) return
    const videos = [a, b]
    runs.current++
    const smaller = small()
    let cur = shown
    /** Which of the two is in front. */
    let front = 0
    /** The one behind has the next sky in it. */
    let readied = false
    /** It has been asked to play, and is faded in once it does. */
    let crossing = false
    /** The one behind could not be played: the one in front plays to its end, and its sky's picture is left. */
    let broken = false
    let stopped = false
    const timers: number[] = []
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms))
    const next = () => (cur + 1) % SKIES.length

    /** A frame is on the screen: then, and not when it is merely asked to play, it may be shown. */
    const painted = (video: HTMLVideoElement, then: () => void) => {
      if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(() => !stopped && then())
      else then()
    }
    const play = (video: HTMLVideoElement) => {
      if (document.hidden) return
      void video.play().catch((error: DOMException) => {
        // (a pause that came first is no failure: it is played again when it is wanted)
        if (error?.name !== 'AbortError') failed(video)
      })
    }
    /** It cannot be played. In front, its picture is uncovered; behind, the one in front is left to end. */
    const failed = (video: HTMLVideoElement) => {
      if (stopped) return
      if (video === videos[front]) {
        video.removeAttribute('data-on')
        video.pause()
      } else {
        broken = true
        crossing = false
      }
    }

    const load = (video: HTMLVideoElement, sky: Sky) => {
      put(video, sky, smaller)
      // (every source failing is said by the last of them, not by the video)
      video.lastElementChild?.addEventListener('error', () => failed(video), { once: true })
    }

    const cross = () => {
      const behind = videos[1 - front]
      crossing = true
      behind.currentTime = 0
      play(behind)
    }
    /** The one behind is playing: laid on top and faded up, and the one under it let go once it is covered. */
    const arrived = (video: HTMLVideoElement) => {
      const was = videos[front]
      video.setAttribute('data-top', '')
      video.setAttribute('data-slow', '')
      video.setAttribute('data-on', '')
      was.removeAttribute('data-top')
      later(() => {
        was.removeAttribute('data-on')
        was.pause()
        video.removeAttribute('data-slow')
        front = 1 - front
        cur = next()
        readied = false
        crossing = false
        setShown(cur)
      }, CROSS * 1000 + 300)
    }

    const listen = (video: HTMLVideoElement) => {
      const playing = () => {
        if (stopped) return
        if (video === videos[front] && !video.hasAttribute('data-on')) painted(video, () => video.setAttribute('data-on', ''))
        else if (video !== videos[front] && crossing && !video.hasAttribute('data-on')) painted(video, () => arrived(video))
      }
      const time = () => {
        if (stopped || video !== videos[front] || crossing) return
        const length = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : SKIES[cur].seconds
        const left = length - video.currentTime
        if (!readied && left < AHEAD) {
          readied = true
          broken = false
          load(videos[1 - front], SKIES[next()])
        }
        if (readied && !broken && left < CROSS) cross()
      }
      // (it came to its end with nothing to fade into: its own first frame, under it, is what is left)
      const ended = () => {
        if (!stopped && video === videos[front] && !crossing) video.removeAttribute('data-on')
      }
      const error = () => failed(video)
      video.addEventListener('playing', playing)
      video.addEventListener('timeupdate', time)
      video.addEventListener('ended', ended)
      video.addEventListener('error', error)
      return () => {
        video.removeEventListener('playing', playing)
        video.removeEventListener('timeupdate', time)
        video.removeEventListener('ended', ended)
        video.removeEventListener('error', error)
      }
    }
    const unlisten = videos.map(listen)

    // A hidden tab plays nothing, and goes on where it was when it is seen again
    const seen = () => {
      if (document.hidden) return videos.forEach((video) => video.pause())
      if (videos[front].hasAttribute('data-on') || videos[front].currentTime === 0) play(videos[front])
      if (crossing) play(videos[1 - front])
    }
    document.addEventListener('visibilitychange', seen)

    load(a, SKIES[cur])
    play(a)

    return () => {
      stopped = true
      timers.forEach(clearTimeout)
      document.removeEventListener('visibilitychange', seen)
      unlisten.forEach((off) => off())
      // Stopped now, and the one behind let go at once. The one in front keeps its frame while the screen fades
      // away (it would be its first frame, a jump, if it were let go now), and is let go once the screen is gone
      videos.forEach((video) => video.pause())
      put(videos[1 - front], null, smaller)
      const last = videos[front]
      const mine = ++runs.current
      window.setTimeout(() => runs.current === mine && put(last, null, smaller), 900)
    }
    // (started once per time the screen is up: `shown` follows it, and is not what starts it)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moving, out])

  const sky = SKIES[shown]
  return (
    <div className="lock-sky" aria-hidden style={{ backgroundColor: sky.ink }}>
      <img className="lock-sky__tiny" src={sky.tiny} alt="" />
      <img className="lock-sky__poster" src={sky.poster} alt="" decoding="async" data-on={loaded === sky.poster || undefined} onLoad={() => setLoaded(sky.poster)} />
      {moving && (
        <>
          <video ref={one} className="lock-sky__video" muted playsInline preload="auto" disablePictureInPicture tabIndex={-1} aria-hidden />
          <video ref={two} className="lock-sky__video" muted playsInline preload="auto" disablePictureInPicture tabIndex={-1} aria-hidden />
        </>
      )}
      <div className="lock-sky__scrim" />
    </div>
  )
}
