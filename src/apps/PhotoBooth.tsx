import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Camera, ChevronLeft, ChevronRight, Flag, Plus, RotateCcw, Share, SquareUserRound, Video, VideoOff, X } from 'lucide-react'
import { Window } from '../kit/window'
import { account, askLogIn, logIn } from '../os/account'
import { formatter } from '../os/dates'
import { Face } from '../os/Face'
import { useStore } from '../os/store'
import { BOOTH_PHOTOS } from '../data/booth'
import { ZOOM_PLACES, ZOOM_SHOTS } from '../data/zoom'
import { addZoom, flag, isWaiting, post, readWall, readZooms, remove, removeZoom, shownTo, wall, zooms, type Post } from '../os/wall'
import { wm } from '../os/wm'
import '../styles/desk/photobooth.css'
import { useThen } from '../os/era'
import { EraNotYet } from './EraNotYet'

// Photo Booth (design/v1, "Photo Booth"), after the Mac's own as Dom's screenshots show it: the picture from
// edge to edge, the strip under it, and one bar with the view's switch, the red shutter and Effects. It is
// for someone logged in (Dom's note after testing): a visitor is shown the door, and the camera is not asked
// for until they are in. Then the camera is asked for, and nothing is saved or posted until its taker
// chooses to. A photo is taken after a count of three (the bar turns red and counts), through one of nine
// effects, one at a time or four to a sheet. The strip is the wall: the latest photos from everyone, each
// with a display name and picture. A photo posted by someone on Shrug's list is on it at once, for everyone.
// Anyone else's waits for Shrug to approve it (Dom, 1 Dec): its taker sees it in the strip beside the others,
// marked "Awaiting approval", and nobody else is shown it until it is approved; the Zoom wall's screenshots
// go the same way (os/wall.ts). A photo on the strip opens large: the camera's button in the bar's middle goes
// back to the camera, Share hands the photo on, its own taker can remove it with the x on its corner in the
// strip (nobody else can), and anyone else logged in can flag it for Shrug to look at: it stays on the wall,
// and whoever flagged it is not shown it again.
//
// Shrug's own pictures are on both walls too, set by its team in Settings and uploaded from their computer (Dom, 7
// Dec: "Photo Booth needs an upload function for both the images on the made screen + the ones behind the Zoom
// icon"; data/booth.ts, data/zoom.ts). On the wall they come first, at the strip's left, in the team's order, with
// the name the team gives under each and no date; what visitors post follows, as it always has, the newest at the
// right. On the Zoom wall they follow the screenshots visitors add, and black squares keep the places of the twelve
// Shrug has not yet put there. Nobody flags or removes one of Shrug's in the booth: the team does, in Settings.

/** What a photo or a screenshot is marked with, for whoever posted it, while it waits for Shrug to approve it. */
const WAITING = 'Awaiting approval'

/** The nine effects, in the order their grid has them: Normal is in the middle. */
const EFFECTS = [
  { id: 'mono', name: 'Mono', filter: 'grayscale(1)' },
  { id: 'sepia', name: 'Sepia', filter: 'sepia(1)' },
  { id: 'cool', name: 'Cool', filter: 'hue-rotate(150deg)' },
  { id: 'pop', name: 'Pop', filter: 'saturate(2.2) contrast(1.15)' },
  { id: 'normal', name: 'Normal', filter: 'none' },
  { id: 'negative', name: 'Negative', filter: 'invert(1)' },
  { id: 'warm', name: 'Warm', filter: 'sepia(.5) saturate(1.8)' },
  { id: 'faded', name: 'Faded', filter: 'contrast(.7) brightness(1.15)' },
  { id: 'night', name: 'Night', filter: 'brightness(.55) hue-rotate(200deg)' },
]

type Stage = 'ask' | 'starting' | 'refused' | 'live' | 'effects' | 'count' | 'review' | 'large' | 'zoom'

/** Zoom's own mark, as its app's icon has it: a camera, the body and the lens beside it. Drawn in one ink, as the
 * booth's other buttons are (Dom, 30 Nov: "a Zoom logo icon (in the same style)"). */
function ZoomMark({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path fill="currentColor" d="M2 8.3A2.3 2.3 0 0 1 4.3 6h7.9a3.5 3.5 0 0 1 3.5 3.5v6.2a2.3 2.3 0 0 1-2.3 2.3H5.5A3.5 3.5 0 0 1 2 14.5z" />
      <path fill="currentColor" d="M17.1 10.4l3.5-2.8c.6-.5 1.4 0 1.4.7v7.4c0 .7-.8 1.2-1.4.7l-3.5-2.8z" />
    </svg>
  )
}

/** A picture someone has chosen, made no larger than a wall needs (1280 on its long side) and kept as a JPEG. */
function shrunk(file: File): Promise<string | null> {
  return new Promise((done) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      done(canvas.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => (URL.revokeObjectURL(url), done(null))
    img.src = url
  })
}

let dayFormat: Intl.DateTimeFormat | undefined
const dayOf = (at: string) => {
  // (one of Shrug's own has no date)
  if (!at || Number.isNaN(Date.parse(at))) return ''
  const parts = (dayFormat ??= formatter({ day: 'numeric', month: 'long', year: 'numeric' })).formatToParts(new Date(at))
  const of = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? ''
  return `${of('month')} ${of('day')}, ${of('year')}`
}

const fileName = () => `Photo Booth ${new Date().toISOString().slice(0, 10)}.jpg`
function save(src: string) {
  const link = Object.assign(document.createElement('a'), { href: src, download: fileName() })
  document.body.append(link)
  link.click()
  link.remove()
}

/** Hands a photo on: the system's own share sheet where there is one, the clipboard where there is not, and
 * failing both a file to keep. It says which it was, so the bar can say so. */
async function share(src: string): Promise<'shared' | 'copied' | 'saved' | 'stopped'> {
  try {
    const blob = await (await fetch(src)).blob()
    const file = new File([blob], fileName(), { type: blob.type || 'image/jpeg' })
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Photo Booth' })
      return 'shared'
    }
    if (navigator.clipboard && 'ClipboardItem' in window) {
      // (a clipboard takes a PNG: the photo is drawn into one)
      const bitmap = await createImageBitmap(blob)
      const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height })
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
      const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
      if (png) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
        return 'copied'
      }
    }
  } catch (e) {
    if ((e as DOMException)?.name === 'AbortError') return 'stopped'
  }
  save(src)
  return 'saved'
}
const SHARED = { shared: null, stopped: null, copied: 'Photo copied. Paste it anywhere.', saved: 'Saved to your downloads.' } as const

export function PhotoBoothApp() {
  // (in 2002, Change Era, it is drawn as that year would have had it)
  return useThen() ? <EraNotYet name="Photo Booth" from={2005} /> : <PhotoBoothToday />
}

function PhotoBoothToday() {
  const shown = useStore(wm, (s) => s.wins.photobooth.open && !s.wins.photobooth.minimized)
  const who = useStore(account, (s) => s)
  const { posts, loaded } = useStore(wall, (s) => s)
  const sheet = useStore(logIn, (s) => s.open)

  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  // (the camera is there for anyone: it is taking a photo that asks them to log in. Dom, 30 Nov: "Photo Booth
  // shows camera on load but to click the camera/take a photo they need to log in")
  const [stage, setStage] = useState<Stage>('ask')
  /** (four to a sheet was the button the Zoom wall's has taken the place of: one photo at a time now) */
  const four = false
  const added = useStore(zooms, (s) => s)
  const picker = useRef<HTMLInputElement>(null)
  const [effect, setEffect] = useState('normal')
  const [count, setCount] = useState(3)
  const [flash, setFlash] = useState(false)
  const [photo, setPhoto] = useState<string | null>(null)
  const [large, setLarge] = useState<string | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  const [said, setSaid] = useState<string | null>(null)
  /** A photo waiting to be posted until its taker has logged in. */
  const waiting = useRef(false)
  const filter = EFFECTS.find((e) => e.id === effect)?.filter ?? 'none'

  useEffect(() => {
    if (shown && !loaded) void readWall()
  }, [shown, loaded])

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
  }, [])
  const start = useCallback(async () => {
    setStage('starting')
    try {
      const got = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false })
      stream.current = got
      setStage('live')
    } catch {
      setStage('refused')
    }
  }, [])

  // Taking a photo, and the Zoom wall, are for someone logged in: whoever logs out keeps the camera, and loses
  // a photo not yet posted and the Zoom wall if it was showing
  const member = who.status === 'member'
  useEffect(() => {
    if (who.status === 'checking' || member) return
    setPhoto(null)
    setStage((s) => (s === 'review' || s === 'zoom' ? (stream.current ? 'live' : 'ask') : s))
  }, [member, who.status])
  useEffect(() => {
    if (stage === 'zoom' && !added.loaded) void readZooms()
  }, [stage, added.loaded])
  /** The Zoom wall: for someone logged in (Dom: "You need an account to view these"). */
  const toZooms = () => (member ? (setLarge(null), setStage('zoom')) : askLogIn('booth'))
  /** A screenshot of their own, chosen with the + at the booth's foot. */
  const choose = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return setSaid('Choose a picture: a screenshot of a Zoom call.')
    const src = await shrunk(file)
    if (!src) return setSaid('That picture couldn’t be read. Try another.')
    const made = await addZoom(src)
    if ('error' in made) return made.error === 'anon' ? askLogIn('booth') : setSaid(made.error === 'full' ? 'There’s no room to keep another here. Remove one of yours first.' : 'That didn’t upload. Try again.')
    setSaid(isWaiting(made) ? 'Added. Only you can see it until Shrug approves it.' : 'Added to the Zoom wall.')
  }

  // The camera is on only while its window can be seen: closed or minimized, it is let go
  useEffect(() => {
    if (shown) return
    stop()
    setStage((s) => (s === 'review' || s === 'large' || s === 'zoom' ? s : 'ask'))
  }, [shown, stop])
  useEffect(() => stop, [stop])

  // The picture is shown as a mirror shows it
  useEffect(() => {
    const el = video.current
    if (!el || !stream.current) return
    if (el.srcObject !== stream.current) el.srcObject = stream.current
    void el.play().catch(() => {})
  }, [stage])

  // Three, two, one; a flash; and the photo
  useEffect(() => {
    if (stage !== 'count') return
    if (count > 0) {
      const timer = setTimeout(() => setCount((c) => c - 1), 1000)
      return () => clearTimeout(timer)
    }
    const el = video.current
    if (!el || !el.videoWidth) return setStage('live')
    // The photo is what was framed: the view shows the middle of the camera's picture, cut to its own
    // shape, and that is the part that is kept
    const view = el.getBoundingClientRect()
    const shape = view.width > 0 && view.height > 0 ? view.width / view.height : el.videoWidth / el.videoHeight
    const sw = Math.round(Math.min(el.videoWidth, el.videoHeight * shape))
    const sh = Math.round(Math.min(el.videoHeight, el.videoWidth / shape))
    const sx = Math.round((el.videoWidth - sw) / 2)
    const sy = Math.round((el.videoHeight - sh) / 2)
    const canvas = document.createElement('canvas')
    canvas.width = sw
    canvas.height = sh
    const ctx = canvas.getContext('2d')
    if (!ctx) return setStage('live')
    /** One frame, as it was seen (mirrored, and through the effect), into a part of the sheet. */
    const take = (x: number, y: number, w: number, h: number) => {
      ctx.save()
      ctx.filter = filter
      ctx.translate(x + w, y)
      ctx.scale(-1, 1)
      ctx.drawImage(el, sx, sy, sw, sh, 0, 0, w, h)
      ctx.restore()
      setFlash(true)
      setTimeout(() => setFlash(false), 220)
    }
    const done = () => {
      setPhoto(canvas.toDataURL('image/jpeg', 0.86))
      setStage('review')
    }
    if (!four) {
      take(0, 0, canvas.width, canvas.height)
      return done()
    }
    // Four to a sheet: one after another, a beat apart, each into its quarter
    const timers: ReturnType<typeof setTimeout>[] = []
    for (let n = 0; n < 4; n++) timers.push(setTimeout(() => (take((n % 2) * (canvas.width / 2), Math.floor(n / 2) * (canvas.height / 2), canvas.width / 2, canvas.height / 2), n === 3 && done()), n * 700))
    return () => timers.forEach(clearTimeout)
  }, [stage, count, filter, four])

  useEffect(() => {
    if (!said) return
    const timer = setTimeout(() => setSaid(null), 3200)
    return () => clearTimeout(timer)
  }, [said])
  useEffect(() => {
    if (!fresh) return
    const timer = setTimeout(() => setFresh(null), 6000)
    return () => clearTimeout(timer)
  }, [fresh])

  const send = useCallback(async () => {
    if (!photo) return
    const made = await post(photo)
    if ('error' in made) {
      if (made.error === 'anon') {
        // Posting needs a name behind it: the menu bar's sheet, and the photo is kept meanwhile
        waiting.current = true
        return askLogIn('post')
      }
      // (`full`, which only the real site says: as many of theirs are waiting for approval as may be at once)
      return setSaid(made.error === 'full' ? 'No more of your photos can wait for approval at once. Remove one of yours first.' : 'That didn’t post. Try again.')
    }
    waiting.current = false
    setPhoto(null)
    setFresh(made.id)
    setSaid(isWaiting(made) ? 'Posted. Only you can see it until Shrug approves it.' : 'Posted. It’s on the wall.')
    setStage(stream.current ? 'live' : 'ask')
  }, [photo])

  // Logged in with a photo waiting: it is posted, as they asked. The sheet put away without logging in: it waits no longer
  useEffect(() => {
    if (!waiting.current) return
    if (who.status === 'member' && !sheet) void send()
    else if (who.status !== 'member' && !sheet) waiting.current = false
  }, [who.status, sheet, send])

  const mine = (p: Post) => !p.ours && who.status === 'member' && p.by === who.email
  // What the strip has: the wall, oldest first, so that the newest is at its right end, where a Mac's booth
  // puts a photo just taken. With what is public are whoever is here's own photos that are still waiting for
  // approval, each in its place among the others; nobody else's waiting photo is here. And a photo is not
  // shown again to someone who has flagged it
  // Shrug's own lead it, in the team's order
  const ours = BOOTH_PHOTOS.map((photo): Post => ({ id: `shrug:${photo.id}`, src: photo.src, name: photo.by, picture: null, by: '', at: '', ours: true, alt: photo.alt }))
  const strip = [...ours, ...posts.filter((p) => shownTo(p, who) && !(who.status === 'member' && p.flags?.includes(who.email))).reverse()]
  /** What whoever is here is shown of the Zoom wall's added screenshots, by the same rule. */
  const shots = added.shots.filter((shot) => shownTo(shot, who))
  /** Whether what whoever is here posts is public at once: they are on Shrug's list. Anyone else's waits. */
  const atOnce = who.status === 'member' && who.roles.length > 0
  const shownLarge = large ? (strip.find((p) => p.id === large) ?? null) : null
  const at = shownLarge ? strip.indexOf(shownLarge) : -1
  // Back to the camera
  const camera = () => (setLarge(null), setStage(stream.current ? 'live' : 'ask'))
  // The photo that was open is not there to be shown any more (one of their own that was waiting, and they have
  // logged out): back to the camera, and not left looking at nothing
  const lost = stage === 'large' && loaded && !shownLarge
  useEffect(() => {
    if (lost) (setLarge(null), setStage(stream.current ? 'live' : 'ask'))
  }, [lost])
  const hand = (src: string) => void share(src).then((how) => SHARED[how] && setSaid(SHARED[how]))
  const open = (p: Post) => (setLarge(p.id), setStage('large'))
  const me = who.status === 'member' ? who.name || who.first : null

  const counting = stage === 'count'
  // The strip is kept at its right end, where the newest is: more photos than fit run off its left, and
  // are reached by scrolling it
  const row = useRef<HTMLOListElement>(null)
  const newest = strip[strip.length - 1]?.id
  useEffect(() => {
    const el = row.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [newest, strip.length, shown])
  /** In the viewer the arrows go to the photo before and after, and Escape goes back to the camera. */
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    if (stage !== 'large' || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Escape') return e.preventDefault(), camera()
    const to = e.key === 'ArrowLeft' ? strip[at - 1] : e.key === 'ArrowRight' ? strip[at + 1] : null
    if (to) e.preventDefault(), setLarge(to.id)
  }
  return (
    <Window className="app pbwin" lightsSize="large" lead={<b className="pb-name">Photo Booth</b>} body={{ className: 'pbwin__body' }}>
      <div className="pb" data-stage={stage} onKeyDown={keys}>
        <div className="pb-view">
          {(stage === 'live' || stage === 'count') && stream.current && <video ref={video} className="pb-cam" style={{ filter }} muted playsInline aria-label="The camera" />}
          {stage === 'effects' && (
            <div className="pb-fx" role="radiogroup" aria-label="Effects">
              {EFFECTS.map((e) => (
                <button key={e.id} type="button" role="radio" aria-checked={effect === e.id} className={effect === e.id ? 'on' : undefined} onClick={() => (setEffect(e.id), setStage('live'))}>
                  <Tile stream={stream.current} filter={e.filter} />
                  <small>{e.name}</small>
                </button>
              ))}
            </div>
          )}
          {stage === 'review' && photo && <img className="pb-photo" src={photo} alt="The photo you took" />}
          {stage === 'large' && shownLarge && (
            <>
              <img className="pb-photo" src={shownLarge.src} alt={shownLarge.ours ? shownLarge.alt || `A photo by ${shownLarge.name}` : `A photo by ${shownLarge.name}`} />
              {at > 0 && (
                <button type="button" className="pb-nav pb-nav--back" aria-label="Previous" onClick={() => setLarge(strip[at - 1]!.id)}>
                  <ChevronLeft size={18} strokeWidth={1.8} aria-hidden />
                </button>
              )}
              {at < strip.length - 1 && (
                <button type="button" className="pb-nav pb-nav--on" aria-label="Next" onClick={() => setLarge(strip[at + 1]!.id)}>
                  <ChevronRight size={18} strokeWidth={1.8} aria-hidden />
                </button>
              )}
              <div className="pb-meta">
                <Face picture={shownLarge.picture} name={shownLarge.name} size={30} />
                <span>
                  <b>{shownLarge.name}</b>
                  {/* (one of their own that is still waiting says so, after its date) */}
                  {!shownLarge.ours && <small>{isWaiting(shownLarge) ? `${dayOf(shownLarge.at)} · ${WAITING}` : dayOf(shownLarge.at)}</small>}
                </span>
              </div>
            </>
          )}
          {flash && <div className="pb-flash" aria-hidden />}
          {/* The Zoom wall: Shrug's own screenshots (places kept for them, until they are supplied), and before
              them the ones people have added. One of whoever is here's own that is still waiting for approval
              is among them, marked; nobody else's waiting one is */}
          {stage === 'zoom' && (
            <div className="pb-zoom" role="region" aria-label="The Zoom wall" tabIndex={0}>
              <ol className="pb-zoom__grid">
                {shots.map((shot) => (
                  <li key={shot.id} data-zoom="added" data-waiting={isWaiting(shot) || undefined}>
                    <img src={shot.thumb ?? shot.src} alt={isWaiting(shot) ? 'A Zoom screenshot you added, awaiting approval' : `A Zoom screenshot added by ${shot.name}`} loading="lazy" draggable={false} />
                    {isWaiting(shot) && (
                      <i className="pb-wait" aria-hidden>
                        {WAITING}
                      </i>
                    )}
                    {who.status === 'member' && shot.by === who.email && (
                      <button type="button" className="pb-th__x" aria-label="Remove this screenshot" onClick={() => void removeZoom(shot.id).then((gone) => gone && setSaid('Removed from the Zoom wall.'))}>
                        <X size={11} strokeWidth={2.6} aria-hidden />
                      </button>
                    )}
                  </li>
                ))}
                {ZOOM_SHOTS.map((shot) => (
                  <li key={shot.id} data-zoom="shrug">
                    <img src={shot.src} alt={shot.alt || 'A Zoom screenshot'} loading="lazy" draggable={false} />
                  </li>
                ))}
                {Array.from({ length: Math.max(0, ZOOM_PLACES - ZOOM_SHOTS.length) }, (_, n) => (
                  <li key={`place-${n}`} data-zoom="blank">
                    <span role="img" aria-label="A place kept for a Zoom screenshot" />
                  </li>
                ))}
              </ol>
            </div>
          )}
          {(stage === 'ask' || stage === 'starting') && (
            <div className="pb-msg">
              <Camera size={40} strokeWidth={1.5} aria-hidden />
              <h2>Photo Booth would like to use your camera</h2>
              <p>Your browser will ask next. Nothing is saved or posted until you choose to.</p>
              <button type="button" className="pb-btn blue pb-btn--tall" aria-disabled={stage === 'starting' || undefined} onClick={() => stage === 'ask' && void start()}>
                {stage === 'starting' ? 'Asking…' : 'Allow Camera'}
              </button>
            </div>
          )}
          {stage === 'refused' && (
            <div className="pb-msg">
              <VideoOff size={40} strokeWidth={1.5} aria-hidden />
              <h2>The camera is off</h2>
              <p>Turn it on for this site in your browser’s settings, then try again. The wall below still works without it.</p>
              <button type="button" className="pb-btn pb-btn--tall" onClick={() => void start()}>
                Try Again
              </button>
            </div>
          )}
          {/* (what posting does, in Dom's words; and, for someone who is not on Shrug's list, when) */}
          {stage === 'review' && me && <span className="pb-line">{atOnce ? 'Posting shares this photo and your name with everyone.' : 'Posting shares this photo and your name with everyone, once Shrug has approved it.'}</span>}
          {said && (
            <span className="pb-toast" role="status">
              {said}
            </span>
          )}
        </div>
        {/* The strip: the wall, at the right of the strip as a Mac's booth keeps its own, the newest at its
            end. It stays where it is through the count, so that the picture does not change shape under
            whoever is posing. The one that is open has an x on its corner, for its taker (and nobody else)
            to remove it. One of whoever is here's own that is still waiting for approval is in it too, a
            little fainter and marked so along its foot, where a photo's name is shown under the pointer */}
        {
          (strip.length ? (
            <ol ref={row} className="pb-strip" aria-label="The wall: latest photos from everyone">
              {strip.map((p) => (
                <li key={p.id} className={`pb-th${large === p.id && stage === 'large' ? ' on' : ''}${fresh === p.id ? ' new' : ''}${isWaiting(p) ? ' waiting' : ''}`}>
                  <button type="button" aria-label={p.ours ? `${p.alt || 'A photo'}, by ${p.name}` : isWaiting(p) ? `Your photo, ${dayOf(p.at)}, awaiting approval: only you can see it` : `A photo by ${p.name}, ${dayOf(p.at)}`} onClick={() => open(p)}>
                    <span>
                      {/* (the photo's small copy, where it has one: the real site's, os/wall.ts) */}
                      <img src={p.thumb ?? p.src} alt="" />
                    </span>
                    {isWaiting(p) ? (
                      <small className="pb-th__wait">{WAITING}</small>
                    ) : (
                      <small>
                        <Face picture={p.picture} name={p.name} size={14} />
                        {p.name}
                      </small>
                    )}
                  </button>
                  {large === p.id && stage === 'large' && mine(p) && (
                    <button type="button" className="pb-th__x" aria-label={isWaiting(p) ? 'Remove this photo' : 'Remove this photo from the wall'} onClick={() => void remove(p.id).then((gone) => gone && (camera(), setSaid(isWaiting(p) ? 'Removed.' : 'Removed from the wall.')))}>
                      <X size={11} strokeWidth={2.6} aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <div className="pb-strip pb-strip--none">{loaded ? 'No photos yet. Take one and be first on the wall.' : ''}</div>
          ))}
        {counting ? (
          // The count: the bar turns red, and counts three, two, one
          <div className="pb-ctl pb-ctl--count" role="status" aria-label={count ? String(count) : 'Taking the photo'}>
            <span className="pb-count" aria-hidden>
              {[3, 2, 1].map((n) => (
                <b key={n} className={count === n ? 'on' : undefined}>
                  {n}
                </b>
              ))}
            </span>
            <button type="button" className="pb-shutter off" aria-label="Cancel" onClick={() => setStage('live')}>
              <Camera size={20} strokeWidth={2} aria-hidden />
            </button>
          </div>
        ) : (
          <div className="pb-ctl">
            <div>
              {(stage === 'live' || stage === 'effects' || stage === 'ask' || stage === 'starting' || stage === 'refused' || stage === 'zoom') && (
                <span className="pb-seg" role="group" aria-label="What to look at">
                  {/* (where the Mac's booth has four to a sheet: Zoom's mark, which opens the Zoom wall) */}
                  <button type="button" aria-label="The Zoom wall" aria-pressed={stage === 'zoom'} onClick={toZooms}>
                    <ZoomMark size={16} />
                  </button>
                  <button type="button" aria-label="One photo" aria-pressed={stage !== 'zoom'} onClick={() => stage === 'zoom' && camera()}>
                    <SquareUserRound size={15} strokeWidth={1.7} aria-hidden />
                  </button>
                  <button type="button" aria-label="A film: not in this booth" aria-disabled="true" title="Films aren’t taken in this booth">
                    <Video size={15} strokeWidth={1.7} aria-hidden />
                  </button>
                </span>
              )}
              {stage === 'review' && (
                <button type="button" className="pb-btn" onClick={() => (setPhoto(null), (waiting.current = false), setStage(stream.current ? 'live' : 'ask'))}>
                  <RotateCcw size={14} strokeWidth={1.8} aria-hidden />
                  Retake
                </button>
              )}
              {/* Someone else's photo can be flagged, for Shrug to look at: it is theirs to remove, not the
                  flagger's, who is simply not shown it again */}
              {stage === 'large' && shownLarge && !mine(shownLarge) && !shownLarge.ours && (
                <button
                  type="button"
                  className="pb-btn"
                  aria-label="Flag this photo as not right for the wall"
                  onClick={() =>
                    void flag(shownLarge.id).then((went) => {
                      if (typeof went === 'object') return askLogIn('booth')
                      if (went) camera(), setSaid('Flagged for Shrug to look at. You won’t be shown it again.')
                    })
                  }
                >
                  <Flag size={14} strokeWidth={1.8} aria-hidden />
                  Flag
                </button>
              )}
            </div>
            {stage === 'review' ? (
              <button type="button" className="pb-btn blue pb-btn--post" onClick={() => void send()}>
                Post to the Wall
              </button>
            ) : (stage === 'large' && shownLarge) || stage === 'zoom' ? (
              // A photo is open, or the Zoom wall is: the camera's button, grey, goes back to the camera
              <button type="button" className="pb-shutter back" aria-label="Back to the camera" onClick={camera}>
                <Camera size={20} strokeWidth={2} aria-hidden />
              </button>
            ) : (
              <button type="button" className={`pb-shutter${stage === 'live' ? '' : ' off'}`} aria-label={stage === 'live' ? (four ? 'Take four photos' : 'Take photo') : 'Take photo, unavailable'} aria-disabled={stage !== 'live' || undefined} onClick={() => stage === 'live' && (member ? (setCount(3), setStage('count')) : askLogIn('booth'))}>
                <Camera size={20} strokeWidth={2} aria-hidden />
              </button>
            )}
            <div>
              {(stage === 'live' || stage === 'effects') && (
                <button type="button" className="pb-btn" aria-pressed={stage === 'effects'} onClick={() => setStage(stage === 'effects' ? 'live' : 'effects')}>
                  Effects
                </button>
              )}
              {stage === 'review' && photo && (
                <button type="button" className="pb-btn pb-share" aria-label="Share this photo" onClick={() => hand(photo)}>
                  <Share size={15} strokeWidth={1.8} aria-hidden />
                </button>
              )}
              {stage === 'large' && shownLarge && (
                <button type="button" className="pb-btn pb-share" aria-label="Share this photo" onClick={() => hand(shownLarge.src)}>
                  <Share size={15} strokeWidth={1.8} aria-hidden />
                </button>
              )}
              {/* The Zoom wall's own button: a screenshot of theirs, chosen from their computer (Dom: "Bottom right
                  (+) for people to upload their own Zoom screenshots") */}
              {stage === 'zoom' && (
                <>
                  <button type="button" className="pb-btn pb-share" aria-label="Add a Zoom screenshot of your own" onClick={() => picker.current?.click()}>
                    <Plus size={16} strokeWidth={2} aria-hidden />
                  </button>
                  <input ref={picker} className="sr-only" type="file" accept="image/*" tabIndex={-1} aria-hidden onChange={(e) => (void choose(e.target.files?.[0]), (e.target.value = ''))} />
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </Window>
  )
}

/** One effect, in the grid of nine: the camera, small, seen through it. */
function Tile({ stream, filter }: { stream: MediaStream | null; filter: string }) {
  const el = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (!el.current || !stream) return
    el.current.srcObject = stream
    void el.current.play().catch(() => {})
  }, [stream])
  return <video ref={el} style={{ filter }} muted playsInline aria-hidden />
}
