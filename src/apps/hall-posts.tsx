import { useMemo, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { Check, Heart, MessageCircle, Play, Repeat2, Share } from 'lucide-react'
import type { Famed, Said } from '../data/halloffame'
import type { Media, Poster, Quoted, Run } from '../data/modretro'
import { COMPANIES as PORTFOLIO, PORTFOLIO_DRAWN, type Company } from '../data/portfolio'
import type { Member } from '../data/rooms'

// Hall of Fame's posts, as X sets one out: who said it, what, its pictures and its video, the post it quotes or
// answers, and the row under it (apps/HallOfFame.tsx says what each is and why). They were the desk's window's own
// until the phone had a Hall of Fame too (Dom, 3 Dec: "Add ModRetro, Hall of Fame, YouTube… on the second page"),
// and were lifted here unchanged, so that the two set out the same posts the same way: the desk's styles are
// styles/desk/hall.css, the phone's styles/phone/hall.css.

/** Shrug's own page on X: where the window's mark leads. */
export const SHRUG_ON_X = 'https://x.com/ShrugCap'

/** A number as X writes one: 871, 1.4K, 9K, 1.2M. */
export function short(n: number) {
  if (n < 1000) return String(n)
  const [of, unit] = n < 1_000_000 ? [n / 1000, 'K'] : [n / 1_000_000, 'M']
  return `${of < 100 ? String(Math.floor(of * 10) / 10).replace(/\.0$/, '') : Math.floor(of)}${unit}`
}

/** A day as X writes one: Nov 26 for this year, Jun 1, 2025 for another. */
const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const DAY_YEAR = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const WHOLE = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC', timeZoneName: 'short' })
export function dayOf(at: string) {
  const when = new Date(at)
  if (Number.isNaN(when.getTime())) return ''
  return when.getUTCFullYear() === new Date().getUTCFullYear() ? DAY.format(when) : DAY_YEAR.format(when)
}

/** A video's length: 0:22, 2:48. */
export const lengthOf = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export const out = { target: '_blank', rel: 'noopener noreferrer' } as const

/** The mark after a name: a rosette with a tick in it, drawn here. */
export function Badge({ kind }: { kind: NonNullable<Poster['badge']> }) {
  const says = kind === 'gold' ? 'Verified organization' : kind === 'grey' ? 'Verified government account' : 'Verified account'
  return (
    <svg className="mr-badge" data-kind={kind} viewBox="0 0 24 24" role="img" aria-label={says}>
      <path d={ROSETTE} />
      <path d="M7.4 12.4l3.1 3.1 6.1-6.6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
/** (twelve soft scallops round a circle) */
const ROSETTE = (() => {
  const points: string[] = []
  for (let i = 0; i < 144; i++) {
    const a = (i / 144) * Math.PI * 2
    const r = 10.4 + 1.1 * Math.cos(a * 12)
    points.push(`${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`)
  }
  return `M${points.join('L')}Z`
})()

/** A company of the portfolio, by the name a post is filed under: for its logo beside its name (Dom, 2 Dec:
 * "Add logos here to match with 'who's talking'"). The portfolio is asked by a company's key, which tells two
 * of one name apart (the Atoms that makes shoes is the one keyed by its name). */
let BACKED = new Map(PORTFOLIO.map((company) => [company.key.toLowerCase(), company]))
let backedAt = PORTFOLIO_DRAWN
/** The portfolio by key, as it is now: found again where Settings has made it anew. */
const backed = () => {
  if (backedAt !== PORTFOLIO_DRAWN) {
    BACKED = new Map(PORTFOLIO.map((company) => [company.key.toLowerCase(), company]))
    backedAt = PORTFOLIO_DRAWN
  }
  return BACKED
}
/** A brand that the portfolio lists under its company's name. */
const LISTED_AS: Record<string, string> = { W: 'W Labs' }
/** The company a name here is, as the portfolio has it. One the portfolio does not list (Feastables) is drawn
 * as the portfolio draws a company with no logo: its first letter on a disc. */
export const companyOf = (name: string): Company => backed().get((LISTED_AS[name] ?? name).toLowerCase()) ?? { key: name, name, vertical: '', url: null, blurb: null, logo: null, logoLarge: null, poster: null, note: null }

/** X's own mark, on the way to a post there. */
export function Mark() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden>
      <path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

/** Someone's own page on X, where the data has their handle; null where it has none, and then nothing of them is a link. */
export const pageOf = (by: Poster) => (by.handle ? `https://x.com/${by.handle}` : null)

/** What a link to someone's page says to a screen reader after their name, once, as every link here opens in a tab of its own. */
export const NEW_TAB = ', on X (opens in a new tab)'

/** Someone's picture before what they said: a link to their page on X, as their name is (Dom, 2 Dec: "profiles
 * should be clickable in Hall of Fame (opening their account in a new window)"). Their name is the one stop for
 * the keyboard and the one a screen reader is told of, so the picture is a second way to the same page for the
 * pointer alone. With no handle it is the picture and no more. */
export function Who({ by, size }: { by: Poster; size: number }) {
  const to = pageOf(by)
  return to ? (
    <a className="mr-who" href={to} {...out} tabIndex={-1} aria-hidden>
      <Face by={by} size={size} />
    </a>
  ) : (
    <span className="mr-who">
      <Face by={by} size={size} />
    </span>
  )
}

/** Someone's name and its mark, and their handle after it: the name a link to their page on X, in a tab of its
 * own, and the handle the same link again for the pointer alone. With no handle, their name and nothing to press. */
export function Named({ by }: { by: Poster }) {
  const to = pageOf(by)
  const name = (
    <>
      <b>{by.name}</b>
      {by.badge && <Badge kind={by.badge} />}
    </>
  )
  if (!to) return <span className="mr-name">{name}</span>
  return (
    <>
      <a className="mr-name" href={to} {...out}>
        {name}
        <span className="sr-only">{NEW_TAB}</span>
      </a>
      <a className="mr-handle" href={to} {...out} tabIndex={-1} aria-hidden>
        @{by.handle}
      </a>
    </>
  )
}

export function Face({ by, size }: { by: Poster; size: number }) {
  return <img className="mr-face" data-square={by.square || undefined} src={by.picture} alt="" width={size} height={size} loading="lazy" draggable={false} />
}

/** What a post says, its links in blue. */
export function Words({ runs, more, url }: { runs: Run[]; more?: boolean; url: string }) {
  if (!runs.length) return null
  return (
    <p className="mr-words">
      {runs.map((run, i) =>
        run.to ? (
          <a key={i} href={run.to} {...out}>
            {run.t}
          </a>
        ) : (
          run.t
        ),
      )}
      {more && (
        <>
          {'… '}
          <a href={url} {...out}>
            Show more
          </a>
        </>
      )}
    </p>
  )
}

/** A video: its still with a button to play it, and then the video itself, where it is. */
export function Video({ media, by, playing, onPlay }: { media: Media; by: Poster; playing: boolean; onPlay: () => void }) {
  // The video is X's own file. X gives it only to a page that does not say where it is asking from, so it is
  // played in a frame of its own that says nothing of the kind (the site itself still tells other sites it
  // sent them a visitor). The frame holds the video and nothing else, with the browser's own controls.
  const frame = useMemo(() => {
    const safe = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
    const loop = media.kind === 'gif' ? ' loop muted' : ''
    return `<!doctype html><meta name="referrer" content="no-referrer"><style>html,body{margin:0;height:100%;background:#000;overflow:hidden}video{display:block;width:100%;height:100%;object-fit:contain;outline:none}</style><video src="${safe(media.video ?? '')}" poster="${safe(media.src)}" controls autoplay playsinline${loop}></video>`
  }, [media])
  if (playing) return <iframe className="mr-frame" title={`Video from ${by.name}’s post`} srcDoc={frame} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
  return (
    <button type="button" className="mr-video" aria-label={`Play ${by.name}’s video${media.seconds ? `, ${lengthOf(media.seconds)}` : ''}`} onClick={onPlay}>
      <img src={media.src} alt="" loading="lazy" draggable={false} />
      <span className="mr-play" aria-hidden>
        <Play size={22} fill="currentColor" strokeWidth={0} />
      </span>
      {!!media.seconds && (
        <span className="mr-length" aria-hidden>
          {lengthOf(media.seconds)}
        </span>
      )}
    </button>
  )
}

/** A post's photographs and videos, in X's grids: one whole, two side by side, three as one and two, four as a square. */
export function Pictures({ post, playing, onPlay, small }: { post: Quoted; playing: string | null; onPlay: (key: string | null) => void; small?: boolean }) {
  const shown = post.media.slice(0, 4)
  if (!shown.length) return null
  const one = shown.length === 1 ? shown[0]! : null
  // (one alone keeps its own shape, between a wide strip and a tall page)
  const ratio = one ? Math.min(Math.max(one.w / one.h, small ? 1 : 0.75), 3) : 16 / 9
  return (
    <div className="mr-media" data-count={shown.length} style={{ '--ratio': ratio } as CSSProperties}>
      {shown.map((media, i) => {
        const key = `${post.id}:${i}`
        return media.video && !small ? (
          <Video key={i} media={media} by={post.by} playing={playing === key} onPlay={() => onPlay(key)} />
        ) : (
          <a key={i} className="mr-photo" href={post.url} {...out} aria-label={media.alt ? `Photograph: ${media.alt}. On X` : `${media.video ? 'Video' : 'Photograph'} from ${post.by.name}’s post, on X`}>
            <img src={media.src} alt="" loading="lazy" draggable={false} />
            {media.video && (
              <span className="mr-play" aria-hidden>
                <Play size={small ? 16 : 22} fill="currentColor" strokeWidth={0} />
              </span>
            )}
          </a>
        )
      })}
    </div>
  )
}

/** Who said it: their name and its mark, their handle, and the day, on one line. */
export function Byline({ post, children }: { post: Quoted; children?: ReactNode }) {
  return (
    <div className="mr-by">
      <Named by={post.by} />
      <span className="mr-dot" aria-hidden>
        ·
      </span>
      <a className="mr-day" href={post.url} {...out} title={WHOLE.format(new Date(post.at))} aria-label={`${dayOf(post.at)}: this post on X`}>
        <time dateTime={post.at}>{dayOf(post.at)}</time>
      </a>
      {children}
    </div>
  )
}

/** An article written on X: its picture, its title and how it begins. */
export function Article({ post }: { post: Quoted }) {
  const article = post.article!
  return (
    <a className="mr-article" href={post.url} {...out}>
      {article.cover && <img src={article.cover} alt="" loading="lazy" draggable={false} style={{ aspectRatio: `${article.w ?? 5} / ${article.h ?? 2}` }} />}
      <span>
        <small>Article</small>
        <b>{article.title}</b>
        {article.preview}
      </span>
    </a>
  )
}

/** A post inside another: the one it quotes. */
export function Inside({ post, playing, onPlay }: { post: Quoted; playing: string | null; onPlay: (key: string | null) => void }) {
  return (
    <div className="mr-quoted" data-post={post.id}>
      {/* (the account of the post it quotes is a link to their page too: Dom, 2 Dec) */}
      <div className="mr-by">
        <Who by={post.by} size={20} />
        <Named by={post.by} />
        <span className="mr-dot" aria-hidden>
          ·
        </span>
        <a className="mr-day" href={post.url} {...out} aria-label={`${post.by.name}’s post of ${dayOf(post.at)}, on X`}>
          <time dateTime={post.at}>{dayOf(post.at)}</time>
        </a>
      </div>
      <Words runs={post.text} more={post.more} url={post.url} />
      {post.article && <Article post={post} />}
      <Pictures post={post} playing={playing} onPlay={onPlay} small />
    </div>
  )
}

/** A press on a post that is on nothing of its own (a link, a button, a video) opens the post on X. */
export function toPost(e: MouseEvent<HTMLElement>, url: string) {
  if ((e.target as HTMLElement).closest('a, button, iframe, video')) return
  if (window.getSelection()?.toString()) return
  window.open(url, '_blank', 'noopener,noreferrer')
}

export function Card({ post, playing, onPlay }: { post: Famed; playing: string | null; onPlay: (key: string | null) => void }) {
  const [copied, setCopied] = useState(false)
  const share = async () => {
    try {
      await navigator.clipboard.writeText(post.url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // No clipboard here: the post's own link is on its day
      window.open(post.url, '_blank', 'noopener,noreferrer')
    }
  }
  const above = post.above
  return (
    <article
      className="mr-post"
      data-post={post.id}
      aria-label={`${post.by.name}: ${
        post.text
          .map((run) => run.t)
          .join('')
          .slice(0, 120) ||
        post.article?.title ||
        'a post'
      }`}
    >
      {/* The post it answers, over it, the two joined by a line down from one picture to the other */}
      {above && (
        <div className="mr-row mr-row--above" onClick={(e) => toPost(e, above.url)}>
          <Who by={above.by} size={40} />
          <div className="mr-said">
            <Byline post={above} />
            <Words runs={above.text} more={above.more} url={above.url} />
            <Pictures post={above} playing={playing} onPlay={onPlay} small />
          </div>
        </div>
      )}
      <div className="mr-row" onClick={(e) => toPost(e, post.url)}>
        <Who by={post.by} size={40} />
        <div className="mr-said">
          <Byline post={post}>
            <a className="mr-on" href={post.url} {...out} aria-label="View on X">
              <Mark />
            </a>
          </Byline>
          {post.replyTo && !above && (
            <p className="mr-to">
              Replying to{' '}
              {post.replyTo.map((handle, i) => (
                <span key={handle}>
                  {i > 0 && ' '}
                  <a href={`https://x.com/${handle}`} {...out}>
                    @{handle}
                  </a>
                </span>
              ))}
            </p>
          )}
          <Words runs={post.text} more={post.more} url={post.url} />
          {post.article && <Article post={post} />}
          <Pictures post={post} playing={playing} onPlay={onPlay} />
          {post.quoted && (
            <div onClick={(e) => (e.stopPropagation(), toPost(e, post.quoted!.url))}>
              <Inside post={post.quoted} playing={playing} onPlay={onPlay} />
            </div>
          )}
          <div className="mr-acts">
            <a href={post.url} {...out} data-act="reply" aria-label={`${short(post.replies)} ${post.replies === 1 ? 'reply' : 'replies'}. Read them on X`}>
              <MessageCircle size={17} strokeWidth={1.8} aria-hidden />
              <span>{short(post.replies)}</span>
            </a>
            <a href={`https://x.com/intent/retweet?tweet_id=${post.id}`} {...out} data-act="repost" aria-label="Repost on X">
              <Repeat2 size={19} strokeWidth={1.8} aria-hidden />
            </a>
            <a href={`https://x.com/intent/like?tweet_id=${post.id}`} {...out} data-act="like" aria-label={`${short(post.likes)} ${post.likes === 1 ? 'like' : 'likes'}. Like on X`}>
              <Heart size={17} strokeWidth={1.8} aria-hidden />
              <span>{short(post.likes)}</span>
            </a>
            <button type="button" data-act="share" data-done={copied || undefined} aria-label={copied ? 'Link copied' : 'Copy link to post'} onClick={share}>
              {copied ? <Check size={17} strokeWidth={2.2} aria-hidden /> : <Share size={17} strokeWidth={1.8} aria-hidden />}
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}

/** Words that have no post behind them (data/halloffame.ts, Said): set out as a post is with what is known,
 * and nothing made up for what is not. Who said it and their picture (their first letter, where none was
 * given), the page it is from where a post has its day, which leads to that page; what they said, a name
 * called out in blue; what they showed; and over it what it answers, where it is an answer. There is no
 * handle, no day and no row under it, and a press on it opens nothing: it is not on X to be opened. */
export function SaidCard({ said }: { said: Said }) {
  const face = (by: Member, size: number) =>
    by.picture ? (
      <img className="mr-face" src={by.picture} alt="" width={size} height={size} loading="lazy" draggable={false} />
    ) : (
      <span className="mr-face mr-face--none" style={{ width: size, height: size }} aria-hidden>
        {by.name.slice(0, 1)}
      </span>
    )
  const shown = said.shots.slice(0, 4)
  const one = shown.length === 1 ? shown[0]! : null
  return (
    <article
      className="mr-post mr-post--said"
      data-said={said.said}
      aria-label={`${said.by.name}: ${said.text
        .map((run) => run.t)
        .join('')
        .slice(0, 120)}`}
    >
      {said.re && (
        <div className="mr-row mr-row--above">
          <span className="mr-who">{face(said.re.by, 40)}</span>
          <div className="mr-said">
            <div className="mr-by">
              <span className="mr-name">
                <b>{said.re.by.name}</b>
              </span>
            </div>
            <p className="mr-words">{said.re.text}</p>
          </div>
        </div>
      )}
      <div className="mr-row">
        <span className="mr-who">{face(said.by, 40)}</span>
        <div className="mr-said">
          <div className="mr-by">
            <span className="mr-name">
              <b>{said.by.name}</b>
            </span>
            <span className="mr-dot" aria-hidden>
              ·
            </span>
            <a className="mr-day mr-from" href={said.from.url} {...out} aria-label={`From ${said.from.name}`}>
              {said.from.name}
            </a>
          </div>
          {said.text.length > 0 && (
            <p className="mr-words">
              {said.text.map((run, i) =>
                run.m ? (
                  <span key={i} className="mr-at">
                    {run.t}
                  </span>
                ) : (
                  run.t
                ),
              )}
            </p>
          )}
          {shown.length > 0 && (
            <div className="mr-media" data-count={shown.length} style={{ '--ratio': one ? Math.min(Math.max(one.w / one.h, 0.75), 3) : 16 / 9 } as CSSProperties}>
              {shown.map((shot, i) => (
                <span key={i} className="mr-photo">
                  <img src={shot.src} alt={shot.alt ?? `Photograph from ${said.by.name}’s post`} loading="lazy" draggable={false} />
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

export const postsOf = (n: number) => `${n} ${n === 1 ? 'post' : 'posts'}`
