import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { ArrowLeft, Check, Heart, MessageCircle, Play, Repeat2, Search, Share, X } from 'lucide-react'
import { COMPANIES, FAMED, isPost, keyOf, PARTS, VOICES, type Famed, type Said, type Thing } from '../data/halloffame'
import type { Media, Poster, Quoted, Run } from '../data/modretro'
import { COMPANIES as PORTFOLIO, type Company } from '../data/portfolio'
import type { Member } from '../data/rooms'
import { Window } from '../kit/window'
import { isOn } from '../os/address'
import { LogoDisc } from '../os/icons'
import { useThen } from '../os/era'
import { useStore } from '../os/store'
import { wm } from '../os/wm'
import { EraNotYet } from './EraNotYet'
import { hallDoor, type HallTab } from './hall-door'
import { CompanyLogo } from './portfolio-ui'
import '../styles/desk/hall.css'

export { hallDoor, openHall } from './hall-door'

// Hall of Fame (Dom, 30 Nov: "Create a new app called 'Hall of Fame', with the Twitter (X) logo. This is an
// experience very similar to what we currently have for the ModRetro app. We have lists of tweets already
// celebrating these companies that are being built as group chat messages so re-use these tweets here. Keep
// For You as a randomised view of all of them. Remove Videos as a tab. Find a simple way to display switchers
// between the different companies that fits into the feed view that Twitter has. Add a tab next to For You
// called Calendar which features all of the tweets inside the Shrug calendar.")
//
// It was ModRetro's window, which is a shop now (apps/ModRetro.tsx): the same page, set out as X's own is with
// its lights out. Black, a column of posts with its tabs along the head, and beside it, past a hairline, what
// this is, the companies, and who is speaking. (The posts begin at the window's left edge and take all the room
// the column beside leaves: Dom, 2 Dec, "Remove the left line and use that space for the for you/portfolio/tweets
// entirely". They were 600 wide between two hairlines, in the middle of an empty band.) A post is as X shows one: the person's picture,
// their name and its mark, their handle and the day; what they said, with the people, tags and pages in it in
// blue; its photographs in X's grids and its video; a post it quotes, or the one it answers; and under it how
// many answered and liked it.
//
// It is a simplified one, and nothing in it is pretend. Everything that looks as if it can be pressed goes
// somewhere real, in a tab of its own: a post to itself on X (where its replies are), a person to their page
// there, a link to its page, and the row under a post to X's own ways to answer, repost and like it. A video
// is the one thing that stays here: it plays where it is, from X's own address.
//
// Its two tabs hold the same things (Dom, 1 Dec: "Remove Calendar from Hall of Fame, Portfolio (in messages)
// should replace it, using actual tweets and content from the 'Creator Products' group chat to fill"). For You
// is all of them, in an order of its own each visit. Portfolio is all of them in a kept order: the posts that
// were the Portfolio conversation in Messages, as they stood there, and then what was the Creator Brands
// conversation, each thing under its brand's name (data/halloffame.ts, PARTS). Some of the brands' are not
// posts on X: words Shrug kept as a screenshot, or from a wall of their own. Those are set out as a post is
// with what is known of them, say which page they are from, and have nothing under them.
//
// The companies are the list in the column beside, and that list is the one way to narrow the posts to a
// company (Dom, 1 Dec: "Remove top horizontal scroll and keep the right sided Companies list inside Hall of
// Fame — make it clear which one I'm clicked on"): the one chosen is the row with a white tick at its end, and
// the posts' own head says whose they are, with the way back to everyone's. A window too narrow for the
// column has the list behind a button in that head. The field searches whichever tab is showing. It is on
// today's desk only: in 2002 (Change Era) there is no such window, and one asked for by an address says so.

type Tab = HallTab
const TABS: { id: Tab; label: string }[] = [
  { id: 'foryou', label: 'For You' },
  { id: 'portfolio', label: 'Portfolio' },
]

/** Shrug's own page on X: where the window's mark leads. */
const SHRUG_ON_X = 'https://x.com/ShrugCap'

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
function dayOf(at: string) {
  const when = new Date(at)
  if (Number.isNaN(when.getTime())) return ''
  return when.getUTCFullYear() === new Date().getUTCFullYear() ? DAY.format(when) : DAY_YEAR.format(when)
}

/** A video's length: 0:22, 2:48. */
const lengthOf = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** Everything a post says, in plain words: what the field searches. */
const said = (post: Quoted) => [post.by.name, post.by.handle, ...post.text.map((run) => run.t), post.article?.title ?? ''].join(' ').toLowerCase()
const SAID = new Map(FAMED.map((thing) => [keyOf(thing), (isPost(thing) ? [said(thing), thing.about, thing.quoted ? said(thing.quoted) : ''] : [thing.by.name, ...thing.text.map((run) => run.t), thing.about, thing.re?.by.name ?? '', thing.re?.text ?? '']).join(' ').toLowerCase()]))

const out = { target: '_blank', rel: 'noopener noreferrer' } as const

/** The mark after a name: a rosette with a tick in it, drawn here. */
function Badge({ kind }: { kind: NonNullable<Poster['badge']> }) {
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
const BACKED = new Map(PORTFOLIO.map((company) => [company.key.toLowerCase(), company]))
/** A brand that the portfolio lists under its company's name. */
const LISTED_AS: Record<string, string> = { W: 'W Labs' }
/** The company a name here is, as the portfolio has it. One the portfolio does not list (Feastables) is drawn
 * as the portfolio draws a company with no logo: its first letter on a disc. */
const companyOf = (name: string): Company => BACKED.get((LISTED_AS[name] ?? name).toLowerCase()) ?? { key: name, name, vertical: '', url: null, blurb: null, logo: null, logoLarge: null, poster: null, note: null }

/** X's own mark, on the way to a post there. */
function Mark() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden>
      <path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

/** Someone's own page on X, where the data has their handle; null where it has none, and then nothing of them is a link. */
const pageOf = (by: Poster) => (by.handle ? `https://x.com/${by.handle}` : null)

/** What a link to someone's page says to a screen reader after their name, once, as every link here opens in a tab of its own. */
const NEW_TAB = ', on X (opens in a new tab)'

/** Someone's picture before what they said: a link to their page on X, as their name is (Dom, 2 Dec: "profiles
 * should be clickable in Hall of Fame (opening their account in a new window)"). Their name is the one stop for
 * the keyboard and the one a screen reader is told of, so the picture is a second way to the same page for the
 * pointer alone. With no handle it is the picture and no more. */
function Who({ by, size }: { by: Poster; size: number }) {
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
function Named({ by }: { by: Poster }) {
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

function Face({ by, size }: { by: Poster; size: number }) {
  return <img className="mr-face" data-square={by.square || undefined} src={by.picture} alt="" width={size} height={size} loading="lazy" draggable={false} />
}

/** What a post says, its links in blue. */
function Words({ runs, more, url }: { runs: Run[]; more?: boolean; url: string }) {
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
function Video({ media, by, playing, onPlay }: { media: Media; by: Poster; playing: boolean; onPlay: () => void }) {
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
function Pictures({ post, playing, onPlay, small }: { post: Quoted; playing: string | null; onPlay: (key: string | null) => void; small?: boolean }) {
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
function Byline({ post, children }: { post: Quoted; children?: ReactNode }) {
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
function Article({ post }: { post: Quoted }) {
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
function Inside({ post, playing, onPlay }: { post: Quoted; playing: string | null; onPlay: (key: string | null) => void }) {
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
function toPost(e: MouseEvent<HTMLElement>, url: string) {
  if ((e.target as HTMLElement).closest('a, button, iframe, video')) return
  if (window.getSelection()?.toString()) return
  window.open(url, '_blank', 'noopener,noreferrer')
}

function Card({ post, playing, onPlay }: { post: Famed; playing: string | null; onPlay: (key: string | null) => void }) {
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
function SaidCard({ said }: { said: Said }) {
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

/** The posts, put in an order of their own for this visit: "For You" is all of them, shuffled (Dom, 30 Nov:
 * "Keep For You as a randomised view of all of them"). A desk asked to keep still (?still) has them as saved. */
function shuffled<T>(all: T[]): T[] {
  const out = [...all]
  if (isOn('still')) return out
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

const postsOf = (n: number) => `${n} ${n === 1 ? 'post' : 'posts'}`

/** The companies, as a list to choose from: All at its head, then each company that has a post, the most
 * spoken of first, with its logo and how many posts it has. It is the one way to narrow the posts to a
 * company (Dom, 1 Dec), so every company is in it, all of it showing (Dom, 2 Dec: "Remove the scroll inside,
 * just display all of the companies"), and the one chosen is the row with a white tick at its end, the row
 * the list says is current (Dom, 2 Dec: "Remove the white background, just use a white check"). Pressed again, the
 * chosen row gives way to All. From the keyboard the list is one stop, on the chosen row; the arrows go along
 * it, Home and End to its ends, and Return or the space bar chooses. */
function Companies({ about, onPick }: { about: string | null; onPick: (name: string | null) => void }) {
  const onKey = (e: KeyboardEvent<HTMLUListElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    const rows = [...e.currentTarget.querySelectorAll<HTMLElement>('button')]
    const at = rows.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    e.preventDefault()
    rows[e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus()
  }
  const row = (name: string | null, posts: number, logo: ReactNode) => {
    const on = about === name
    return (
      <li key={name ?? ''}>
        <button type="button" aria-current={on ? 'true' : undefined} tabIndex={on ? 0 : -1} data-company={name ?? ''} onClick={() => onPick(on ? null : name)}>
          {logo}
          <span className="mr-trends__name">
            <b>{name ?? 'All'}</b>
            <span>{postsOf(posts)}</span>
          </span>
          {on && <Check className="mr-trends__on" size={18} strokeWidth={2.6} aria-hidden />}
        </button>
      </li>
    )
  }
  return (
    <ul className="mr-trends" onKeyDown={onKey}>
      {/* (All is under Shrug's own mark, as the box over this one is) */}
      {row(
        null,
        FAMED.length,
        <span className="mr-trends__all" aria-hidden>
          <LogoDisc size={40} />
        </span>,
      )}
      {COMPANIES.map((company) => row(company.name, company.posts, <CompanyLogo company={companyOf(company.name)} size={40} />))}
    </ul>
  )
}

export function HallOfFameApp() {
  // (in 2002, Change Era, there is no such thing: it is today's alone)
  return useThen() ? <EraNotYet name="Hall of Fame" /> : <HallToday />
}

function HallToday() {
  const shown = useStore(wm, (s) => s.wins.halloffame.open && !s.wins.halloffame.minimized)
  const [tab, setTab] = useState<Tab>(hallDoor.get().tab)
  /** The one company being looked at; none, for all of them. */
  const [about, setAbout] = useState<string | null>(hallDoor.get().about)
  const [query, setQuery] = useState('')
  /** In a window too narrow for the column beside: the list of companies is showing where the posts are. */
  const [listing, setListing] = useState(false)
  /** The one video that is playing, by its post and which of the post's it is. */
  const [playing, setPlaying] = useState<string | null>(null)
  // A video plays for as long as its window can be seen: closed or minimized, it stops
  useEffect(() => {
    if (!shown) setPlaying(null)
  }, [shown])
  const toTop = () => document.querySelector('.hfwin .mr')?.scrollTo({ top: 0 })
  // The column beside has no scroll of its own: the window has one, and the column goes along with the posts
  // until its foot is in sight, then holds there while the posts go on, as X's own column does (Dom, 2 Dec: "The
  // entire right sided section should scroll with the user as they scroll through the tweets"). It holds by
  // sticking at a top as far above the window's as it is taller than the window (styles/desk/hall.css), so
  // how tall it is is told to the page as it changes
  const side = useRef<HTMLElement>(null)
  useEffect(() => {
    const aside = side.current
    if (!aside) return
    const tell = () => aside.parentElement?.style.setProperty('--hf-side', `${aside.offsetHeight}px`)
    tell()
    const watch = new ResizeObserver(tell)
    watch.observe(aside)
    return () => watch.disconnect()
  }, [])
  // Asked for by another app: the posts about that company, under the tab it names
  const door = useStore(hallDoor, (s) => s)
  const knocked = useRef(door.n)
  useEffect(() => {
    if (door.n === knocked.current) return
    knocked.current = door.n
    setTab(door.tab)
    setAbout(door.about)
    setQuery('')
    setListing(false)
    toTop()
  }, [door.n, door.about, door.tab])

  const order = useMemo(() => shuffled(FAMED), [])
  const q = query.trim().toLowerCase()
  // For You: everything, in this visit's order. Portfolio: the kept order, a part at a time, each of the
  // brands' under its name. With one company chosen the head over the posts says whose they are, so the
  // parts' names stand down
  const parts = useMemo(() => {
    const wanted = (thing: Thing) => (!about || thing.about === about) && (!q || SAID.get(keyOf(thing))!.includes(q))
    const all = tab === 'foryou' ? [{ key: 'all', name: null, things: order.filter(wanted) }] : PARTS.map((part, n) => ({ key: String(n), name: about ? null : part.name, things: part.things.filter(wanted) }))
    return all.filter((part) => part.things.length > 0)
  }, [tab, order, about, q])
  const none = parts.length === 0
  const pick = (name: string | null) => (setAbout(name), setPlaying(null), setListing(false), toTop())
  const chosen = about ? COMPANIES.find((company) => company.name === about) : null
  const card = (thing: Thing) => (isPost(thing) ? <Card key={thing.id} post={thing} playing={playing} onPlay={setPlaying} /> : <SaidCard key={thing.said} said={thing} />)

  const bar = (
    <div className="mr-bar">
      <a className="mr-logo mr-logo--x" href={SHRUG_ON_X} {...out} aria-label="Shrug on X">
        <Mark />
      </a>
      <label className="mr-search">
        <Search size={16} strokeWidth={2} aria-hidden />
        <input type="text" value={query} placeholder="Search" aria-label="Search these posts" spellCheck={false} autoComplete="off" onChange={(e) => setQuery(e.target.value)} />
        {query && (
          <button type="button" aria-label="Clear" onClick={(e) => (setQuery(''), e.currentTarget.parentElement?.querySelector('input')?.focus())}>
            <X size={13} strokeWidth={2.6} aria-hidden />
          </button>
        )}
      </label>
    </div>
  )

  return (
    <Window className="app mrwin hfwin" lightsSize="large" lead={bar} body={{ className: 'mrwin__body' }}>
      <div className="mr scrolls" data-autofocus tabIndex={-1}>
        {/* The column beside comes first for the keyboard, though it is drawn at the right: the companies are the
            way to narrow the posts, and nobody should have to go through every post to reach them */}
        <aside className="mr-side" ref={side} aria-label="About these posts">
          <section className="mr-box mr-about">
            {/* (Shrug's own mark, as it is its face in Messages: the feed is Shrug's, where X's mark stood. Dom, 2 Dec) */}
            <span className="mr-about__mark" aria-hidden>
              <LogoDisc size="100%" />
            </span>
            <h2>Hall of Fame</h2>
            <p>
              {/* (Dom, 2 Dec: "Remove the first sentence in the subtitle below 'Hall of Fame' replace with. Welcome to
                  the Hall of Fame, celebrating the companies and founders Shrug has backed." It said how many posts) */}
              Welcome to the Hall of Fame, celebrating the companies and founders Shrug has backed. A post opens on X, where its replies are.
            </p>
            <p className="mr-ways">
              <a className="mr-pill" href={SHRUG_ON_X} {...out}>
                Follow Shrug on X
              </a>
            </p>
          </section>
          <section className="mr-box mr-firms" aria-labelledby="mr-firms">
            <h2 id="mr-firms">Companies</h2>
            <Companies about={about} onPick={pick} />
          </section>
          <section className="mr-box">
            <h2>Who’s talking</h2>
            <ul className="mr-voices">
              {VOICES.slice(0, 5).map((voice) => (
                <li key={voice.handle}>
                  <a href={`https://x.com/${voice.handle}`} {...out} aria-label={`${voice.name}, @${voice.handle}${NEW_TAB}`}>
                    <Face by={voice} size={40} />
                    <span>
                      <span className="mr-name">
                        <b>{voice.name}</b>
                        {voice.badge && <Badge kind={voice.badge} />}
                      </span>
                      <span className="mr-handle">@{voice.handle}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </aside>
        <div className="mr-feed">
          <div className="mr-tabs" role="tablist" aria-label="Hall of Fame">
            {TABS.map((item) => (
              <button key={item.id} type="button" role="tab" id={`mr-tab-${item.id}`} aria-selected={tab === item.id} aria-controls="mr-posts" onClick={() => (setTab(item.id), setPlaying(null), setListing(false))}>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          {/* Whose posts these are, as X heads a page that is one account's: the way back, the name, and how
              many. It is there once a company is chosen. In a window too narrow for the column beside it is
              always there, and has the way to the list of companies at its end */}
          <div className="mr-head" data-chosen={about ? '' : undefined}>
            {about && (
              <button type="button" className="mr-head__back" aria-label="All companies" title="All companies" onClick={() => pick(null)}>
                <ArrowLeft size={20} strokeWidth={2.2} aria-hidden />
              </button>
            )}
            <div className="mr-head__who" role="status">
              <b>{about ?? 'All companies'}</b>
              <span>{postsOf(chosen?.posts ?? FAMED.length)}</span>
            </div>
            <button type="button" className="mr-head__list" aria-expanded={listing} onClick={() => setListing((on) => !on)}>
              Companies
            </button>
          </div>
          <div id="mr-posts" role="tabpanel" aria-labelledby={`mr-tab-${tab}`}>
            {listing && (
              <div className="mr-pick">
                <Companies about={about} onPick={pick} />
              </div>
            )}
            <div className="mr-things">
              {parts.map((part) => (
                <section key={part.key} className="mr-part" aria-label={part.name ?? undefined}>
                  {part.name && (
                    <h3 className="mr-part__name">
                      <CompanyLogo company={companyOf(part.name)} size={28} />
                      <span>{part.name}</span>
                      <small>{postsOf(part.things.length)}</small>
                    </h3>
                  )}
                  {part.things.map(card)}
                </section>
              ))}
              {none && (
                <p className="mr-none" role="status">
                  <b>No results for “{query.trim()}”</b>
                  Try another name or word.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </Window>
  )
}
