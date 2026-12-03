import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, Clapperboard, Play, Share2, TriangleAlert } from 'lucide-react'
import { PLAYLIST, VIDEOS, type Video } from '../../data/videos'
import { YouTubeMark } from '../../apps/youtube-mark'
import { hearPlayer, HOST, keep, kept, LISTENING, playerSrc, type Said } from '../../apps/youtube-player'
import { createStore, useStore } from '../../os/store'
import { launchAt, push, sys } from '../system'
import { NavStack, Screen, useApp, usePageHeadingId } from '../ui'
import { videoView } from './routes'
import '../../styles/phone/youtube.css'

// YouTube, on the phone (Dom, 3 Dec: "Add ModRetro, Hall of Fame, YouTube… on the second page"). On the desk it is
// one playlist, Daily Inspiration, played by YouTube's own player beside its list (apps/YouTube.tsx). Here it is
// YouTube for iPhone: the list as YouTube's app sets out its feed, each video a still the screen's width across with
// its title and its channel under it; and a video opened as YouTube's app opens one, the player at the top, sixteen by
// nine, the title and the channel under it, and what is up next under that. On the black the desk's window is on.
//
// The player is YouTube's own embedded one, from the address that sets no cookies until it plays, as the desk's is.
// Nothing of YouTube's but the stills is fetched until a video is pressed, and nothing plays until it is: the desk's
// window starts by itself, without its sound, as it opens; a phone in the hand does not. A video pressed in the list
// plays as its screen opens, as in YouTube's app; one come back to (a reload, the app put away and brought back) is
// its still and YouTube's red button until that is pressed. Once one has been pressed,
// the list plays on, as the desk's does: a video that ends has the next begin (and Play all begins at the top). A
// video whose owner does not allow it on other sites says so, with the way to watch it on YouTube, and a row with no
// video yet says that, as the desk's window does. The titles and channels are the desk's (data/videos.ts).

const VIDEO = videoView('')

/** YouTube's own dark, which the desk's window is on too (styles/desk/youtube.css). */
const GROUND = '#0f0f0f'

/** What the player has said each video is called, for the rows that have no title of their own: kept for the visit, as the desk keeps it. */
const heard = createStore<Record<string, Said>>(typeof window === 'undefined' ? {} : kept())
const titleOf = (all: Record<string, Said>, video: Video, i: number) => video.title ?? (video.id ? all[video.id]?.title : undefined) ?? `Video ${i + 1}`
const channelOf = (all: Record<string, Said>, video: Video) => video.channel ?? ((video.id ? all[video.id]?.channel : undefined) || PLAYLIST.by)

/** The video that is to start by itself as its screen opens: the one pressed was playing until it ended (or Play all). */
const rolling = createStore<string | null>(null)

/** A video, by its id on YouTube, and its place in the list; a row with no id goes by its number (`#3`). */
const keyOf = (video: Video, i: number) => video.id ?? `#${i + 1}`
const placeOf = (key: string) => VIDEOS.findIndex((video, i) => keyOf(video, i) === key)

/** A video's still, as YouTube serves it, on its own colour until it comes; one with no video yet is its colour. */
function Still({ video, size }: { video: Video; size: 'mq' | 'hq' }) {
  return (
    <span className="yti-still" style={{ background: video.tone }}>
      {video.id && <img src={`https://i.ytimg.com/vi/${video.id}/${size}default.jpg`} alt="" loading="lazy" decoding="async" draggable={false} />}
      {video.length && <small>{video.length}</small>}
    </span>
  )
}

/** The face beside a video's title: the channel's first letter on a disc, as the desk's window draws it (YouTube's own pictures of channels are not fetched). */
const Face = ({ name }: { name: string }) => (
  <span className="yti-face" aria-hidden>
    {name.charAt(0).toUpperCase()}
  </span>
)

function List() {
  const all = useStore(heard, (s) => s)
  // (a video pressed plays, as YouTube's app plays one as it opens it)
  const play = (i: number) => (rolling.set(keyOf(VIDEOS[i]!, i)), push(VIDEO + keyOf(VIDEOS[i]!, i)))
  return (
    <Screen title="YouTube" tone="dark" ground={GROUND} className="yti" center={<YouTubeMark height={20} />}>
      <div className="yti-head">
        <h3>{PLAYLIST.name}</h3>
        <p>
          {PLAYLIST.by} · {VIDEOS.length} videos
        </p>
        {/* (as the desk's list has it at its head: the list from its top, playing) */}
        <button type="button" className="yti-pill yti-pill--white" onClick={() => play(0)}>
          <Play size={15} strokeWidth={0} fill="currentColor" aria-hidden />
          Play all
        </button>
      </div>
      <ol className="yti-feed">
        {VIDEOS.map((video, i) => {
          const title = titleOf(all, video, i)
          const channel = channelOf(all, video)
          return (
            <li key={keyOf(video, i)}>
              <button type="button" className="yti-card" onClick={() => play(i)}>
                <Still video={video} size="hq" />
                <span className="yti-card__under">
                  <Face name={channel} />
                  <span className="yti-card__words">
                    <b>{title}</b>
                    <small>{channel}</small>
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </Screen>
  )
}

/** A video, in YouTube's player at the top of the screen, with its title and channel under it and the rest of the list after it. */
function Watch({ at }: { at: string }) {
  const { active } = useApp()
  const front = useStore(sys, (s) => s.app === 'youtube')
  const all = useStore(heard, (s) => s)
  const i = placeOf(at)
  const video = VIDEOS[i]
  const auto = useStore(rolling, (s) => s === at)
  const [started, setStarted] = useState(auto)
  const [refused, setRefused] = useState(false)
  const [copied, setCopied] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  const headingId = usePageHeadingId()
  // (it started by itself, the list playing on: it is not to start again when it is come back to)
  useEffect(() => {
    if (auto) rolling.set(null)
  }, [auto])
  // Nothing plays where it cannot be seen: the app put away, or another screen over this one, takes the player away
  const shown = active && front
  useEffect(() => {
    if (!shown) setStarted(false)
  }, [shown])
  // YouTube's player is listened to as the desk's window listens to it (apps/youtube-player.ts): a refusal is said,
  // a video that ends has the next begin, and what the player says a video is called is kept
  useEffect(() => {
    if (!started || !video?.id) return
    const id = video.id
    return hearPlayer(() => frame.current, id, {
      refused: () => setRefused(true),
      ended: () => {
        const next = i + 1 < VIDEOS.length ? keyOf(VIDEOS[i + 1]!, i + 1) : null
        if (!next) return
        rolling.set(next)
        launchAt('youtube', [VIDEO + next])
      },
      said: (now) => {
        const was = heard.get()
        if (was[id]?.title === now.title && was[id]?.channel === now.channel) return
        const next = { ...was, [id]: now }
        keep(next)
        heard.set(next)
      },
    })
  }, [started, video?.id, i])

  if (!video)
    return (
      <Screen title="YouTube" tone="dark" ground={GROUND} className="yti">
        <p className="yti-none">That video is not in the list.</p>
      </Screen>
    )
  const title = titleOf(all, video, i)
  const channel = channelOf(all, video)
  const link = video.id ? `https://www.youtube.com/watch?v=${video.id}` : null
  const share = async () => {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // No clipboard here: the link is still under Watch on YouTube
    }
  }
  const next = VIDEOS.map((v, n) => ({ v, n })).slice(i + 1)

  return (
    // (the title is the page's heading, under the player, as YouTube's app has it: the bar says nothing)
    <Screen title={title} tone="dark" ground={GROUND} className="yti yti-watch" center={<span />} ownHeading>
      <div className="yti-player">
        {refused ? (
          <div className="yti-msg" role="status">
            <TriangleAlert size={28} strokeWidth={1.7} aria-hidden />
            <b>This one can’t play here</b>
            Its owner doesn’t allow it on other sites.
          </div>
        ) : video.id && started ? (
          <iframe
            ref={frame}
            src={playerSrc(video.id, false)}
            title={`${title}, in YouTube’s player`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={(e) => e.currentTarget.contentWindow?.postMessage(LISTENING, HOST)}
          />
        ) : video.id ? (
          // Nothing of YouTube's is fetched until the video is asked for: its still, and YouTube's red button
          <button type="button" className="yti-start" aria-label={`Play ${title}`} onClick={() => setStarted(true)}>
            <Still video={video} size="hq" />
            <span className="yti-pbtn" aria-hidden>
              <svg viewBox="0 0 68 48" width="68" height="48">
                <path d="M34 0C50 0 60 .7 63 3.7C67 8 68 16 68 24C68 32 67 40 63 44.3C60 47.3 50 48 34 48C18 48 8 47.3 5 44.3C1 40 0 32 0 24C0 16 1 8 5 3.7C8 .7 18 0 34 0Z" fill="#f03" />
                <path d="M27 14l18 10-18 10z" fill="#fff" />
              </svg>
            </span>
          </button>
        ) : (
          <div className="yti-msg" style={{ background: `linear-gradient(rgba(0, 0, 0, 0.58), rgba(0, 0, 0, 0.58)), ${video.tone}` }}>
            <Clapperboard size={28} strokeWidth={1.7} aria-hidden />
            <b>YouTube’s embedded player</b>
            With its own controls. This video has no link to YouTube yet.
          </div>
        )}
      </div>
      <div className="yti-about">
        <h2 id={headingId} className="yti-title">
          {title}
        </h2>
        <div className="yti-chan">
          <Face name={channel} />
          <span>
            <b>{channel}</b>
            <small>
              {PLAYLIST.name} · {i + 1} / {VIDEOS.length}
            </small>
          </span>
        </div>
        <div className="yti-acts">
          {link ? (
            <a className="yti-pill yti-pill--white" href={link} target="_blank" rel="noopener noreferrer">
              Watch on YouTube
              <ArrowUpRight size={15} strokeWidth={2.2} aria-hidden />
              <span className="sr-only">, opens in a new tab</span>
            </a>
          ) : (
            <span className="yti-pill yti-pill--off">No link yet</span>
          )}
          {link && (
            <button type="button" className="yti-pill" onClick={() => void share()}>
              {copied ? <Check size={17} strokeWidth={1.8} aria-hidden /> : <Share2 size={17} strokeWidth={1.6} aria-hidden />}
              {copied ? 'Link copied' : 'Share'}
            </button>
          )}
        </div>
        {video.why && (
          <p className="yti-why">
            <b>Why it’s here</b>
            {video.why}
          </p>
        )}
      </div>
      {next.length > 0 && (
        <section className="yti-next" aria-labelledby="yti-next">
          <h3 id="yti-next">Up next</h3>
          <ol>
            {next.map(({ v, n }) => (
              <li key={keyOf(v, n)}>
                {/* (a video picked here is opened in its place, playing: Back is the one it was picked from) */}
                <button type="button" className="yti-row" onClick={() => (rolling.set(keyOf(v, n)), push(VIDEO + keyOf(v, n)))}>
                  <Still video={v} size="mq" />
                  <span className="yti-row__words">
                    <b>{titleOf(all, v, n)}</b>
                    <small>{channelOf(all, v)}</small>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
    </Screen>
  )
}

export function YouTubeApp() {
  return <NavStack>{(view) => (view?.startsWith(VIDEO) ? <Watch at={view.slice(VIDEO.length)} /> : <List />)}</NavStack>
}
