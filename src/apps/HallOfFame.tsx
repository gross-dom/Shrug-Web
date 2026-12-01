import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { Check, Heart, MessageCircle, Play, Repeat2, Search, Share, X } from 'lucide-react'
import { CALENDAR, COMPANIES, FAMED, VOICES, type Leaf } from '../data/halloffame'
import type { Media, Post, Poster, Quoted, Run } from '../data/modretro'
import { COMPANIES as PORTFOLIO } from '../data/portfolio'
import { Window } from '../kit/window'
import { isOn } from '../os/address'
import { LogoDisc } from '../os/icons'
import { useThen } from '../os/era'
import { createStore, useStore } from '../os/store'
import { wm } from '../os/wm'
import { EraNotYet } from './EraNotYet'
import { CompanyLogo } from './portfolio-ui'
import '../styles/desk/hall.css'

// Hall of Fame (Dom, 30 Nov: "Create a new app called 'Hall of Fame', with the Twitter (X) logo. This is an
// experience very similar to what we currently have for the ModRetro app. We have lists of tweets already
// celebrating these companies that are being built as group chat messages so re-use these tweets here. Keep
// For You as a randomised view of all of them. Remove Videos as a tab. Find a simple way to display switchers
// between the different companies that fits into the feed view that Twitter has. Add a tab next to For You
// called Calendar which features all of the tweets inside the Shrug calendar.")
//
// It was ModRetro's window, which is a shop now (apps/ModRetro.tsx): the same page, set out as X's own is with
// its lights out. Black, a column of posts 600 wide between two hairlines with its tabs along the head, and
// beside it what this is, the companies, and who is speaking. A post is as X shows one: the person's picture,
// their name and its mark, their handle and the day; what they said, with the people, tags and pages in it in
// blue; its photographs in X's grids and its video; a post it quotes, or the one it answers; and under it how
// many answered and liked it.
//
// It is a simplified one, and nothing in it is pretend. Everything that looks as if it can be pressed goes
// somewhere real, in a tab of its own: a post to itself on X (where its replies are), a person to their page
// there, a link to its page, and the row under a post to X's own ways to answer, repost and like it. A video
// is the one thing that stays here: it plays where it is, from X's own address.
//
// For You is every post, in an order of its own each visit; the pills under the tabs are the companies, and
// one of them is the posts about that company. Calendar is what people posted when a Shrug calendar arrived:
// those are read from pictures of the posts (data/halloffame.ts), so they have no address on X and lead
// nowhere. The field searches whichever is showing. It is on today's desk only: in 2002 (Change Era) there is
// no such window, and one asked for by an address says so.

type Tab = 'foryou' | 'calendar'
const TABS: { id: Tab; label: string }[] = [
  { id: 'foryou', label: 'For You' },
  { id: 'calendar', label: 'Calendar' },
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
const SAID = new Map(FAMED.map((post) => [post.id, [said(post), post.about, post.quoted ? said(post.quoted) : ''].join(' ').toLowerCase()]))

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

/** X's own mark, on the way to a post there. */
/** A company of the portfolio, by the name a post is filed under: for its logo beside its name (Dom, 2 Dec:
 * "Add logos here to match with 'who's talking'"). */
const BACKED = new Map(PORTFOLIO.map((company) => [company.name.toLowerCase(), company]))

function Mark() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden>
      <path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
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
      <a className="mr-name" href={`https://x.com/${post.by.handle}`} {...out}>
        <b>{post.by.name}</b>
        {post.by.badge && <Badge kind={post.by.badge} />}
      </a>
      <a className="mr-handle" href={`https://x.com/${post.by.handle}`} {...out} tabIndex={-1} aria-hidden>
        @{post.by.handle}
      </a>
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
      <div className="mr-by">
        <Face by={post.by} size={20} />
        <span className="mr-name">
          <b>{post.by.name}</b>
          {post.by.badge && <Badge kind={post.by.badge} />}
        </span>
        <span className="mr-handle">@{post.by.handle}</span>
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

function Card({ post, playing, onPlay }: { post: Post; playing: string | null; onPlay: (key: string | null) => void }) {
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
          <a className="mr-who" href={`https://x.com/${above.by.handle}`} {...out} aria-label={`${above.by.name} on X`}>
            <Face by={above.by} size={40} />
          </a>
          <div className="mr-said">
            <Byline post={above} />
            <Words runs={above.text} more={above.more} url={above.url} />
            <Pictures post={above} playing={playing} onPlay={onPlay} small />
          </div>
        </div>
      )}
      <div className="mr-row" onClick={(e) => toPost(e, post.url)}>
        <a className="mr-who" href={`https://x.com/${post.by.handle}`} {...out} aria-label={`${post.by.name} on X`}>
          <Face by={post.by} size={40} />
        </a>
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

/** A post about one of the Shrug calendars, read from a picture of it: who, what they said and what they
 * showed. It has no address on X, so nothing of it is pressed but its photographs' own size. */
function LeafCard({ leaf }: { leaf: Leaf }) {
  const face = (by: Leaf['by'], size: number) =>
    by.picture ? (
      <img className="mr-face" src={by.picture} alt="" width={size} height={size} loading="lazy" draggable={false} />
    ) : (
      <span className="mr-face mr-face--none" style={{ width: size, height: size }} aria-hidden>
        {by.name.slice(0, 1)}
      </span>
    )
  const words = (runs: Leaf['text']) =>
    runs.length > 0 && (
      <p className="mr-words">
        {runs.map((run, i) =>
          run.m ? (
            <span key={i} className="mr-at">
              {run.t}
            </span>
          ) : (
            run.t
          ),
        )}
      </p>
    )
  const shots = (all: Leaf['shots'], by: string) =>
    all.length > 0 && (
      <div className="mr-media" data-count={Math.min(4, all.length)} style={{ '--ratio': all.length === 1 ? Math.min(Math.max(all[0]!.w / all[0]!.h, 0.75), 3) : 16 / 9 } as CSSProperties}>
        {all.slice(0, 4).map((shot, i) => (
          <span key={i} className="mr-photo">
            <img src={shot.src} alt={shot.alt ?? `Photograph from ${by}’s post`} loading="lazy" draggable={false} />
          </span>
        ))}
      </div>
    )
  return (
    <article className="mr-post mr-post--leaf" data-leaf={leaf.key}>
      <div className="mr-row">
        <span className="mr-who">{face(leaf.by, 40)}</span>
        <div className="mr-said">
          <div className="mr-by">
            <span className="mr-name">
              <b>{leaf.by.name}</b>
            </span>
            <span className="mr-dot" aria-hidden>
              ·
            </span>
            <span className="mr-day">{leaf.of}</span>
          </div>
          {words(leaf.text)}
          {shots(leaf.shots, leaf.by.name)}
          {leaf.re && (
            <div className="mr-inside">
              <div className="mr-by">
                {face(leaf.re.by, 20)}
                <span className="mr-name">
                  <b>{leaf.re.by.name}</b>
                </span>
              </div>
              {words(leaf.re.text)}
              {shots(leaf.re.shots, leaf.re.by.name)}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

/** Which company the window is asked to open on, by another app (ModRetro's "Visit in the Hall of Fame"). */
export const hallDoor = createStore<{ about: string | null; n: number }>({ about: null, n: 0 })
export const openHall = (about: string | null) => hallDoor.set((s) => ({ about, n: s.n + 1 }))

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

export function HallOfFameApp() {
  // (in 2002, Change Era, there is no such thing: it is today's alone)
  return useThen() ? <EraNotYet name="Hall of Fame" /> : <HallToday />
}

function HallToday() {
  const shown = useStore(wm, (s) => s.wins.halloffame.open && !s.wins.halloffame.minimized)
  const [tab, setTab] = useState<Tab>('foryou')
  /** The one company being looked at; none, for all of them. */
  const [about, setAbout] = useState<string | null>(hallDoor.get().about)
  const [query, setQuery] = useState('')
  /** The one video that is playing, by its post and which of the post's it is. */
  const [playing, setPlaying] = useState<string | null>(null)
  // A video plays for as long as its window can be seen: closed or minimized, it stops
  useEffect(() => {
    if (!shown) setPlaying(null)
  }, [shown])
  // Asked for by another app: the posts about that company
  const door = useStore(hallDoor, (s) => s)
  const knocked = useRef(door.n)
  useEffect(() => {
    if (door.n === knocked.current) return
    knocked.current = door.n
    setTab('foryou')
    setAbout(door.about)
    setQuery('')
    document.querySelector('.hfwin .mr')?.scrollTo({ top: 0 })
  }, [door.n, door.about])

  const order = useMemo(() => shuffled(FAMED), [])
  const q = query.trim().toLowerCase()
  const posts = useMemo(() => order.filter((post) => (!about || post.about === about) && (!q || SAID.get(post.id)!.includes(q))), [order, about, q])
  const leaves = useMemo(() => CALENDAR.filter((leaf) => !q || [leaf.by.name, ...leaf.text.map((run) => run.t)].join(' ').toLowerCase().includes(q)), [q])
  const none = tab === 'calendar' ? !leaves.length : !posts.length
  const pick = (name: string | null) => (setAbout(name), setPlaying(null), document.querySelector('.hfwin .mr')?.scrollTo({ top: 0 }))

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
        <div className="mr-feed">
          <div className="mr-tabs" role="tablist" aria-label="Hall of Fame">
            {TABS.map((item) => (
              <button key={item.id} type="button" role="tab" id={`mr-tab-${item.id}`} aria-selected={tab === item.id} aria-controls="mr-posts" onClick={() => (setTab(item.id), setPlaying(null))}>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          {/* The companies, as X sets a row of topics over a feed: a line of pills that is drawn along, the one
              being looked at the lit one, and All at its head (Dom, 30 Nov: "a simple way to display switchers
              between the different companies that fits into the feed view that Twitter has") */}
          {tab === 'foryou' && (
            <div className="mr-chips" role="group" aria-label="Companies">
              <button type="button" aria-pressed={about === null} onClick={() => pick(null)}>
                All
              </button>
              {COMPANIES.map((company) => (
                <button key={company.name} type="button" aria-pressed={about === company.name} onClick={() => pick(company.name)}>
                  {company.name}
                </button>
              ))}
            </div>
          )}
          <div id="mr-posts" role="tabpanel" aria-labelledby={`mr-tab-${tab}`}>
            {tab === 'foryou' && posts.map((post) => <Card key={post.id} post={post} playing={playing} onPlay={setPlaying} />)}
            {tab === 'calendar' && leaves.map((leaf) => <LeafCard key={leaf.key} leaf={leaf} />)}
            {none && (
              <p className="mr-none" role="status">
                <b>No results for “{query.trim()}”</b>
                Try another name or word.
              </p>
            )}
          </div>
        </div>
        <aside className="mr-side" aria-label="About these posts">
          <section className="mr-box mr-about">
            {/* (Shrug's own mark, as it is its face in Messages: the feed is Shrug's, where X's mark stood. Dom, 2 Dec) */}
            <span className="mr-about__mark" aria-hidden>
              <LogoDisc size="100%" />
            </span>
            <h2>Hall of Fame</h2>
            <p>
              {FAMED.length} posts about {COMPANIES.length} companies Shrug has backed. A post opens on X, where its replies are.
            </p>
            <p className="mr-ways">
              <a className="mr-pill" href={SHRUG_ON_X} {...out}>
                Follow Shrug on X
              </a>
            </p>
          </section>
          <section className="mr-box">
            <h2>Companies</h2>
            <ul className="mr-trends">
              {COMPANIES.slice(0, 8).map((company) => (
                <li key={company.name}>
                  <button type="button" aria-pressed={tab === 'foryou' && about === company.name} onClick={() => (setTab('foryou'), pick(company.name))}>
                    {BACKED.has(company.name.toLowerCase()) && <CompanyLogo company={BACKED.get(company.name.toLowerCase())!} size={40} />}
                    <span>
                      <b>{company.name}</b>
                      <span>
                        {company.posts} {company.posts === 1 ? 'post' : 'posts'}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section className="mr-box">
            <h2>Who’s talking</h2>
            <ul className="mr-voices">
              {VOICES.slice(0, 5).map((voice) => (
                <li key={voice.handle}>
                  <a href={`https://x.com/${voice.handle}`} {...out}>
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
      </div>
    </Window>
  )
}
